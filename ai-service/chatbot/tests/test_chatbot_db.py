"""Automated tests for SmartStayX_Chatbot MongoDB persistence, security, and agent integration."""
import os
import sys
import unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path
from unittest.mock import patch

from pymongo.errors import PyMongoError

CHATBOT_DIR = Path(__file__).resolve().parent.parent
if str(CHATBOT_DIR) not in sys.path:
    sys.path.insert(0, str(CHATBOT_DIR))

import agent  # noqa: E402
import chat_store  # noqa: E402
import db  # noqa: E402


class FakeCursor:
    def __init__(self, docs, projection=None):
        self._docs = list(docs)
        self._projection = projection

    def sort(self, field, direction):
        reverse = direction == -1
        self._docs.sort(key=lambda d: d.get(field) or datetime.min.replace(tzinfo=timezone.utc), reverse=reverse)
        return self

    def skip(self, count):
        self._docs = self._docs[count:]
        return self

    def limit(self, count):
        self._docs = self._docs[:count]
        return self

    def __iter__(self):
        for d in self._docs:
            out = dict(d)
            if self._projection and self._projection.get("_id") == 0:
                out.pop("_id", None)
            yield out


class FakeCollection:
    def __init__(self, name):
        self.name = name
        self.docs = []
        self.indexes = {}
        self._next_id = 1

    def _matches(self, doc, query):
        for k, v in query.items():
            val = doc.get(k)
            if isinstance(v, dict):
                if "$in" in v and val not in v["$in"]:
                    return False
                if "$ne" in v and val == v["$ne"]:
                    return False
            elif val != v:
                return False
        return True

    def find_one(self, query, projection=None):
        for d in self.docs:
            if self._matches(d, query):
                out = dict(d)
                if projection and projection.get("_id") == 0:
                    out.pop("_id", None)
                return out
        return None

    def find(self, query=None, projection=None):
        query = query or {}
        matched = [dict(d) for d in self.docs if self._matches(d, query)]
        return FakeCursor(matched, projection)

    def insert_one(self, doc):
        copy = dict(doc)
        copy.setdefault("_id", self._next_id)
        self._next_id += 1
        self.docs.append(copy)
        return type("InsertRes", (), {"inserted_id": copy["_id"]})()

    def insert_many(self, docs):
        for d in docs:
            self.insert_one(d)

    def update_one(self, query, update):
        for d in self.docs:
            if self._matches(d, query):
                if "$set" in update:
                    for k, v in update["$set"].items():
                        d[k] = v
                if "$inc" in update:
                    for k, v in update["$inc"].items():
                        d[k] = d.get(k, 0) + v
                return

    def create_index(self, keys, name=None, **kwargs):
        idx_name = name or "_".join(f"{k}_{d}" for k, d in keys) if isinstance(keys, list) else str(keys)
        self.indexes[idx_name] = {"keys": keys, **kwargs}
        return idx_name

    def drop_index(self, name):
        self.indexes.pop(name, None)

    def index_information(self):
        return dict(self.indexes)

    def estimated_document_count(self):
        return len(self.docs)


class FakeDatabase:
    def __init__(self, name):
        self.name = name
        self.collections = {}

    def __getitem__(self, name):
        if name not in self.collections:
            self.collections[name] = FakeCollection(name)
        return self.collections[name]


class FakeClient:
    def __init__(self):
        self.dbs = {}

    def __getitem__(self, name):
        if name not in self.dbs:
            self.dbs[name] = FakeDatabase(name)
        return self.dbs[name]

    def close(self):
        pass


class ChatbotMongoTests(unittest.TestCase):
    def setUp(self):
        self.fake_client = FakeClient()
        db._client = self.fake_client
        self.env_patch = patch.dict(
            os.environ,
            {
                "MONGODB_URI": "mongodb://localhost:27017/SmartStayX",
                "MONGODB_DB_NAME": "SmartStayX",
                "CHATBOT_DB_NAME": "SmartStayX_Chatbot",
                "CHAT_SESSION_TTL_DAYS": "30",
                "CHAT_MESSAGE_RETENTION_DAYS": "90",
            },
        )
        self.env_patch.start()
        db.init_db()

    def tearDown(self):
        self.env_patch.stop()
        db._client = None

    def test_single_client_and_six_collections_initialized(self):
        self.assertIs(db.get_client(), self.fake_client)
        main_db = db.get_db()
        chat_db = db.get_chatbot_db()
        self.assertEqual(main_db.name, "SmartStayX")
        self.assertEqual(chat_db.name, "SmartStayX_Chatbot")

        expected = {
            "chatbot_sessions",
            "chatbot_messages",
            "chatbot_faqs",
            "chatbot_recommendations",
            "chatbot_knowledge",
            "chatbot_analytics",
        }
        self.assertTrue(expected.issubset(set(chat_db.collections.keys())))
        self.assertIn("expires_at_ttl", chat_db["chatbot_sessions"].index_information())
        self.assertIn("expires_at_ttl", chat_db["chatbot_messages"].index_information())
        self.assertGreater(chat_db["chatbot_knowledge"].estimated_document_count(), 0)
        self.assertGreater(chat_db["chatbot_recommendations"].estimated_document_count(), 0)
        self.assertGreater(chat_db["chatbot_faqs"].estimated_document_count(), 0)

    def test_authenticated_session_creation_and_retrieval(self):
        sess = chat_store.get_or_create_session("sess-auth-1", user_id="user_123")
        self.assertEqual(sess["session_id"], "sess-auth-1")
        self.assertEqual(sess["user_id"], "user_123")
        self.assertFalse(sess["is_anonymous"])
        self.assertEqual(sess["status"], "active")

        fetched = chat_store.get_session("sess-auth-1", user_id="user_123")
        self.assertIsNotNone(fetched)
        self.assertEqual(fetched["user_id"], "user_123")

    def test_anonymous_session_support(self):
        sess = chat_store.get_or_create_session("sess-anon-1")
        self.assertTrue(sess["is_anonymous"])
        self.assertIsNone(sess["user_id"])

        chat_store.save_message("sess-anon-1", "user", "Hello", user_id=None)
        hist = chat_store.get_history("sess-anon-1", user_id=None)
        self.assertEqual(len(hist), 1)
        self.assertEqual(hist[0]["content"], "Hello")

    def test_user_isolation_blocks_cross_user_access(self):
        chat_store.get_or_create_session("sess-private", user_id="user_A")
        chat_store.save_message("sess-private", "user", "My booking ref is SX123", user_id="user_A")

        with self.assertRaises(PermissionError):
            chat_store.get_session("sess-private", user_id="user_B")

        with self.assertRaises(PermissionError):
            chat_store.get_history("sess-private", user_id="user_B")

        with self.assertRaises(PermissionError):
            chat_store.get_history("sess-private", user_id=None)

        chat_store.get_or_create_session("sess-anon-only", user_id=None)
        with self.assertRaises(PermissionError):
            chat_store.get_session("sess-anon-only", user_id="user_A")

    def test_message_persistence_pagination_and_restoration(self):
        for i in range(5):
            role = "user" if i % 2 == 0 else "assistant"
            chat_store.save_message(
                "sess-hist",
                role,
                f"Message {i}",
                user_id="user_1",
                language="ta",
                metadata={"api_key": "SECRET_SHOULD_STRIP", "source": "web"},
            )

        page1 = chat_store.get_history("sess-hist", user_id="user_1", limit=2, skip=0)
        page2 = chat_store.get_history("sess-hist", user_id="user_1", limit=2, skip=2)
        self.assertEqual([m["content"] for m in page1], ["Message 0", "Message 1"])
        self.assertEqual([m["content"] for m in page2], ["Message 2", "Message 3"])
        self.assertNotIn("api_key", page1[0]["metadata"])
        self.assertEqual(page1[0]["metadata"]["source"], "web")
        self.assertEqual(page1[0]["language"], "ta")

        restored = chat_store.restore_conversation("sess-hist", user_id="user_1", limit=3)
        self.assertEqual(restored[0]["role"], "user")
        self.assertEqual(restored[-1]["content"], "Message 4")

    def test_session_expiration(self):
        chat_store.get_or_create_session("sess-exp", user_id="user_1")
        cdb = db.get_chatbot_db()
        cdb["chatbot_sessions"].update_one(
            {"session_id": "sess-exp"},
            {"$set": {"expires_at": datetime.now(timezone.utc) - timedelta(minutes=5)}},
        )
        with self.assertRaises(chat_store.SessionExpiredError):
            chat_store.get_session("sess-exp", user_id="user_1")

        chat_store.get_or_create_session("sess-exp-2", user_id="user_1")
        self.assertTrue(chat_store.expire_session("sess-exp-2", user_id="user_1"))
        with self.assertRaises(chat_store.SessionExpiredError):
            chat_store.get_history("sess-exp-2", user_id="user_1")

    def test_agent_persists_and_restores_conversation(self):
        with patch.object(agent, "call_llm", return_value={"content": "Welcome to SmartStayX!"}):
            reply = agent.chat("sess-agent", "Hi there", user_id="user_99", language="en")
        self.assertEqual(reply, "Welcome to SmartStayX!")

        restored = chat_store.restore_conversation("sess-agent", user_id="user_99")
        self.assertEqual(len(restored), 2)
        self.assertEqual(restored[0], {"role": "user", "content": "Hi there"})
        self.assertEqual(restored[1], {"role": "assistant", "content": "Welcome to SmartStayX!"})

    def test_mongodb_connection_failure_raises_database_error(self):
        class BrokenCollection:
            def find_one(self, *args, **kwargs):
                raise PyMongoError("connection refused")

        class BrokenDB:
            def __getitem__(self, _name):
                return BrokenCollection()

        with patch.object(chat_store, "get_chatbot_db", return_value=BrokenDB()):
            with self.assertRaises(db.DatabaseError):
                chat_store.get_or_create_session("sess-fail", user_id="user_1")

        db.reset_client()
        with patch.dict(os.environ, {"MONGODB_URI": ""}, clear=False):
            with patch.object(db.Path, "exists", return_value=False):
                with self.assertRaises(db.DatabaseError):
                    db.get_client()


if __name__ == "__main__":
    unittest.main()
