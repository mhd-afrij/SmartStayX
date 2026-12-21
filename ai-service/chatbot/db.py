"""MongoDB connection manager and index/seed initialization for SmartStayX."""
import logging
import os
from pathlib import Path

from dotenv import dotenv_values
from pymongo import ASCENDING, DESCENDING, MongoClient
from pymongo.errors import PyMongoError

from hotel_data import HOTEL, RECOMMENDATIONS

logger = logging.getLogger("smartstayx.db")

_client = None


class DatabaseError(RuntimeError):
    """Raised when MongoDB configuration or connectivity fails."""


def _get_mongo_uri():
    uri = os.getenv("MONGODB_URI")
    if uri:
        return uri
    here = Path(__file__).resolve().parent
    for base in (here.parent, here.parent.parent):
        backend_env = base / "backend" / ".env"
        if backend_env.exists():
            uri = dotenv_values(backend_env).get("MONGODB_URI")
            if uri:
                return uri
    if not uri:
        raise DatabaseError("MONGODB_URI is not set in hotel-chatbot/.env or backend/.env")
    return uri


def _get_int_env(name, default):
    raw = os.getenv(name)
    if raw is None or raw.strip() == "":
        return default
    try:
        val = int(raw)
        return max(0, val)
    except ValueError:
        logger.warning("Invalid integer for %s; using default %d", name, default)
        return default


def get_client():
    """Return the shared MongoClient singleton without creating duplicate connections."""
    global _client
    if _client is None:
        uri = _get_mongo_uri()
        _client = MongoClient(uri, serverSelectionTimeoutMS=5000)
    return _client


def reset_client():
    """Close and clear the cached MongoClient (primarily for testing)."""
    global _client
    if _client is not None:
        try:
            _client.close()
        except Exception:
            pass
        _client = None


def get_db():
    """Return the main SmartStayX database (hotels, rooms, bookings)."""
    db_name = os.getenv("MONGODB_DB_NAME", "SmartStayX").strip() or "SmartStayX"
    return get_client()[db_name]


def get_chatbot_db():
    """Return the dedicated SmartStayX_Chatbot database using the shared MongoClient."""
    db_name = os.getenv("CHATBOT_DB_NAME", "SmartStayX_Chatbot").strip() or "SmartStayX_Chatbot"
    return get_client()[db_name]


def _ensure_ttl_index(collection, field, ttl_days):
    """Create a TTL index on `field` when ttl_days > 0; drop conflicting TTL if disabled."""
    index_name = f"{field}_ttl"
    existing = collection.index_information()
    if ttl_days > 0:
        if index_name not in existing:
            collection.create_index([(field, ASCENDING)], name=index_name, expireAfterSeconds=0)
    elif index_name in existing:
        collection.drop_index(index_name)


def _seed_chatbot_collections(cdb):
    """Seed knowledge, recommendations, and FAQs only if empty (idempotent)."""
    if cdb["chatbot_knowledge"].estimated_document_count() == 0:
        cdb["chatbot_knowledge"].insert_one({
            "key": "brand_config",
            "type": "brand_config",
            "is_active": True,
            "data": HOTEL,
        })

    if cdb["chatbot_recommendations"].estimated_document_count() == 0:
        docs = []
        for idx, rec in enumerate(RECOMMENDATIONS, start=1):
            slug = f"{rec['category']}-{idx}"
            docs.append({
                "slug": slug,
                "category": rec["category"],
                "name": rec["name"],
                "tags": rec["tags"],
                "info": rec["info"],
                "is_active": True,
            })
        if docs:
            cdb["chatbot_recommendations"].insert_many(docs)

    if cdb["chatbot_faqs"].estimated_document_count() == 0:
        faq_docs = []
        for idx, policy in enumerate(HOTEL.get("policies", []), start=1):
            faq_docs.append({
                "slug": f"policy-{idx}",
                "category": "policy",
                "question": f"SmartStayX Policy #{idx}",
                "answer": policy,
                "tags": "policy rules check-in check-out cancellation",
                "is_active": True,
            })
        if faq_docs:
            cdb["chatbot_faqs"].insert_many(faq_docs)


def init_db():
    """Ensure MongoDB indexes exist for SmartStayX and SmartStayX_Chatbot collections."""
    try:
        main_db = get_db()
        main_db["chatbot_bookings"].create_index(
            [("room_id", ASCENDING), ("status", ASCENDING), ("check_in", ASCENDING), ("check_out", ASCENDING)]
        )
        main_db["chatbot_bookings"].create_index(
            [("room_type", ASCENDING), ("status", ASCENDING), ("check_in", ASCENDING), ("check_out", ASCENDING)]
        )
        main_db["chatbot_service_requests"].create_index("booking_ref")

        cdb = get_chatbot_db()

        # 1. chatbot_sessions
        cdb["chatbot_sessions"].create_index([("session_id", ASCENDING)], unique=True)
        cdb["chatbot_sessions"].create_index([("user_id", ASCENDING), ("updated_at", DESCENDING)])
        cdb["chatbot_sessions"].create_index([("status", ASCENDING)])
        session_ttl_days = _get_int_env("CHAT_SESSION_TTL_DAYS", 30)
        _ensure_ttl_index(cdb["chatbot_sessions"], "expires_at", session_ttl_days)

        # 2. chatbot_messages
        cdb["chatbot_messages"].create_index([("session_id", ASCENDING), ("timestamp", ASCENDING)])
        cdb["chatbot_messages"].create_index([("user_id", ASCENDING), ("timestamp", DESCENDING)])
        msg_retention_days = _get_int_env("CHAT_MESSAGE_RETENTION_DAYS", 90)
        _ensure_ttl_index(cdb["chatbot_messages"], "expires_at", msg_retention_days)

        # 3. chatbot_faqs
        cdb["chatbot_faqs"].create_index([("slug", ASCENDING)], unique=True)
        cdb["chatbot_faqs"].create_index([("category", ASCENDING), ("is_active", ASCENDING)])

        # 4. chatbot_recommendations
        cdb["chatbot_recommendations"].create_index([("slug", ASCENDING)], unique=True)
        cdb["chatbot_recommendations"].create_index([("category", ASCENDING), ("is_active", ASCENDING)])

        # 5. chatbot_knowledge
        cdb["chatbot_knowledge"].create_index([("key", ASCENDING)], unique=True)
        cdb["chatbot_knowledge"].create_index([("type", ASCENDING), ("is_active", ASCENDING)])

        # 6. chatbot_analytics
        cdb["chatbot_analytics"].create_index([("event_type", ASCENDING), ("timestamp", DESCENDING)])
        cdb["chatbot_analytics"].create_index([("session_id", ASCENDING), ("timestamp", DESCENDING)])

        # 7. chatbot_knowledge_chunks (RAG)
        cdb["chatbot_knowledge_chunks"].create_index([("doc_id", ASCENDING), ("chunk_index", ASCENDING)], unique=True)
        cdb["chatbot_knowledge_chunks"].create_index([("hotel_id", ASCENDING), ("category", ASCENDING), ("language", ASCENDING)])
        cdb["chatbot_knowledge_chunks"].create_index([("updated_at", DESCENDING)])

        _seed_chatbot_collections(cdb)
    except PyMongoError as exc:
        logger.error("MongoDB initialization failed: %s", type(exc).__name__)
        raise DatabaseError("Unable to initialize MongoDB chatbot database") from exc


def is_connected():
    """Return True if the shared MongoClient is initialized and responds to ping."""
    if _client is None:
        return False
    try:
        _client.admin.command("ping")
        return True
    except PyMongoError:
        return False
