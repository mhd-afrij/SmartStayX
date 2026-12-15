"""Tests and evaluation metrics for SmartStayX RAG Knowledge Base."""
import os
import sys
import time
import unittest
from pathlib import Path
from unittest.mock import patch

CHATBOT_DIR = Path(__file__).resolve().parent.parent
if str(CHATBOT_DIR) not in sys.path:
    sys.path.insert(0, str(CHATBOT_DIR))

import agent  # noqa: E402
import db  # noqa: E402
import rag_pipeline  # noqa: E402
from test_chatbot_db import FakeClient  # noqa: E402


# Add delete_many support to FakeCollection for re-indexing tests
def _patch_fake_collection():
    from test_chatbot_db import FakeCollection
    if not hasattr(FakeCollection, "delete_many"):
        def delete_many(self, query):
            before = len(self.docs)
            self.docs = [d for d in self.docs if not self._matches(d, query)]
            return type("DelRes", (), {"deleted_count": before - len(self.docs)})()
        FakeCollection.delete_many = delete_many


_patch_fake_collection()


class RAGPipelineTests(unittest.TestCase):
    def setUp(self):
        self.fake_client = FakeClient()
        db._client = self.fake_client
        self.env_patch = patch.dict(
            os.environ,
            {
                "MONGODB_URI": "mongodb://localhost:27017/SmartStayX",
                "MONGODB_DB_NAME": "SmartStayX",
                "CHATBOT_DB_NAME": "SmartStayX_Chatbot",
            },
        )
        self.env_patch.start()
        db.init_db()
        rag_pipeline.seed_default_knowledge()

        # Ingest hotel-specific and Tamil knowledge documents
        rag_pipeline.ingest_document(
            doc_id="colombo-cancel",
            title="Colombo Bay Cancellation Policy",
            content="Colombo Bay Hotel allows free cancellation up to 48 hours before check-in.",
            category="cancellation",
            hotel_id="hotel_colombo",
            language="en",
            source="colombo_bay_policy.pdf",
        )
        rag_pipeline.ingest_document(
            doc_id="galle-cancel",
            title="Galle Fort Villa Cancellation Policy",
            content="Galle Fort Villa requires 7 days notice for free cancellation; otherwise 50% fee applies.",
            category="cancellation",
            hotel_id="hotel_galle",
            language="en",
            source="galle_villa_policy.pdf",
        )
        rag_pipeline.ingest_document(
            doc_id="colombo-facilities-ta",
            title="கொழும்பு ஹோட்டல் வசதிகள்",
            content="கொழும்பு பே ஹோட்டலில் நீச்சல் குளம், இலவச வைஃபை மற்றும் ஸ்பா வசதிகள் உள்ளன.",
            category="facilities",
            hotel_id="hotel_colombo",
            language="ta",
            source="colombo_ta_guide.md",
        )
        rag_pipeline.ingest_document(
            doc_id="outdated-policy",
            title="Old 2022 Policy",
            content="Legacy non-refundable policy from 2022.",
            category="policies",
            hotel_id="hotel_colombo",
            language="en",
            source="legacy.pdf",
            is_active=False,
        )

    def tearDown(self):
        self.env_patch.stop()
        db._client = None

    def test_correct_hotel_knowledge_and_wrong_hotel_isolation(self):
        res = rag_pipeline.retrieve_knowledge(
            "What is the cancellation policy?",
            hotel_id="hotel_colombo",
            category="cancellation",
            top_k=3,
        )
        doc_ids = [r["doc_id"] for r in res]
        self.assertIn("colombo-cancel", doc_ids)
        self.assertNotIn("galle-cancel", doc_ids)

    def test_missing_documents_and_irrelevant_queries(self):
        missing = rag_pipeline.retrieve_knowledge(
            "helicopter landing pad fee",
            hotel_id="hotel_nonexistent",
            include_global=False,
            min_score=0.35,
        )
        self.assertEqual(missing, [])

        irrelevant = rag_pipeline.retrieve_knowledge(
            "quantum mechanics rocket propulsion equations",
            min_score=0.35,
        )
        self.assertEqual(irrelevant, [])

    def test_outdated_policies_excluded_and_reindexing_replaces_old_chunks(self):
        res = rag_pipeline.retrieve_knowledge("Legacy non-refundable policy 2022", hotel_id="hotel_colombo")
        self.assertNotIn("outdated-policy", [r["doc_id"] for r in res])

        # Re-index colombo-cancel with updated text
        rag_pipeline.ingest_document(
            doc_id="colombo-cancel",
            title="Colombo Bay Updated Cancellation Policy",
            content="Colombo Bay Hotel now offers 72 hours free cancellation.",
            category="cancellation",
            hotel_id="hotel_colombo",
            language="en",
            source="colombo_bay_policy_v2.pdf",
        )
        updated = rag_pipeline.retrieve_knowledge("72 hours free cancellation", hotel_id="hotel_colombo")
        self.assertEqual(updated[0]["source"], "colombo_bay_policy_v2.pdf")
        self.assertIn("72 hours", updated[0]["content"])

    def test_tamil_and_english_queries_and_agent_grounding(self):
        ta_res = rag_pipeline.retrieve_knowledge(
            "கொழும்பு ஹோட்டல் நீச்சல் குளம்",
            hotel_id="hotel_colombo",
            language="ta",
            top_k=2,
        )
        self.assertGreater(len(ta_res), 0)
        self.assertEqual(ta_res[0]["doc_id"], "colombo-facilities-ta")

        with patch.object(agent, "get_available_tools", return_value=([], False)), \
             patch.object(agent, "call_llm", return_value={"content": "Free cancellation up to 72 hours (colombo_bay_policy_v2.pdf)."}) as mock_llm:
            reply = agent.chat(
                "sess-rag-1",
                "What is the cancellation policy for Colombo Bay?",
                user_id="u1",
                hotel_id="hotel_colombo",
            )
        self.assertIn("72 hours", reply)
        sys_msg = mock_llm.call_args[0][0][0]["content"]
        self.assertIn("RETRIEVED KNOWLEDGE EVIDENCE", sys_msg)
        self.assertIn("Colombo Bay Cancellation Policy", sys_msg)
        self.assertIn("colombo_bay_policy.pdf", sys_msg)

    def test_rag_evaluation_dataset_metrics(self):
        eval_dataset = [
            {"query": "Colombo Bay cancellation policy", "hotel_id": "hotel_colombo", "expected": {"colombo-cancel"}},
            {"query": "Galle Fort Villa cancellation notice", "hotel_id": "hotel_galle", "expected": {"galle-cancel"}},
            {"query": "check-in and check-out times", "hotel_id": "global", "expected": {"brand-check-in-out"}},
            {"query": "கொழும்பு ஹோட்டல் நீச்சல் குளம்", "hotel_id": "hotel_colombo", "expected": {"colombo-facilities-ta"}},
        ]
        k = 3
        precisions, recalls, latencies_ms = [], [], []
        for item in eval_dataset:
            t0 = time.perf_counter()
            hits = rag_pipeline.retrieve_knowledge(item["query"], hotel_id=item["hotel_id"], top_k=k, min_score=0.15)
            latencies_ms.append((time.perf_counter() - t0) * 1000.0)
            retrieved_ids = {h["doc_id"] for h in hits}
            expected_ids = item["expected"]
            tp = len(retrieved_ids & expected_ids)
            precisions.append(tp / max(1, len(retrieved_ids)))
            recalls.append(tp / len(expected_ids))

        avg_recall = sum(recalls) / len(recalls)
        avg_latency = sum(latencies_ms) / len(latencies_ms)
        self.assertGreaterEqual(avg_recall, 0.75)
        self.assertLess(avg_latency, 200.0)


if __name__ == "__main__":
    unittest.main()
