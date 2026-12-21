"""RAG knowledge retrieval with optional MongoDB backing and in-memory fallback."""

from __future__ import annotations

import hashlib
import math
import re
from typing import Any

from app.config.settings import get_settings

EMBEDDING_DIMS = 64

_DEFAULT_DOCS: tuple[dict[str, str], ...] = (
    {
        "doc_id": "policy_checkin",
        "hotel_id": "global",
        "category": "policy",
        "title": "Check-in & Check-out Policy",
        "content": (
            "Standard check-in starts at 14:00 and check-out is by 12:00 noon. "
            "Early check-in and late check-out depend on room availability."
        ),
    },
    {
        "doc_id": "policy_cancellation",
        "hotel_id": "global",
        "category": "policy",
        "title": "Cancellation & Refund Policy",
        "content": (
            "Free cancellation is available up to 48 hours before check-in for standard rates. "
            "Cancellations within 48 hours may incur a one-night fee depending on the property."
        ),
    },
    {
        "doc_id": "policy_pricing",
        "hotel_id": "global",
        "category": "pricing",
        "title": "Dynamic Pricing & Payment",
        "content": (
            "Room rates reflect seasonal demand and occupancy. Final verified totals are calculated "
            "for exact dates and guest counts, and bookings are confirmed only after checkout."
        ),
    },
)


def clean_text(text: str) -> str:
    return re.sub(r"\s+", " ", str(text or "")).strip()


def chunk_text(text: str, chunk_size: int = 350, overlap: int = 50) -> list[str]:
    cleaned = clean_text(text)
    if not cleaned:
        return []
    if len(cleaned) <= chunk_size:
        return [cleaned]
    chunks: list[str] = []
    start = 0
    while start < len(cleaned):
        end = min(len(cleaned), start + chunk_size)
        chunks.append(cleaned[start:end].strip())
        if end >= len(cleaned):
            break
        start = max(start + 1, end - overlap)
    return chunks


def _tokenize(text: str) -> list[str]:
    return re.findall(r"[a-z0-9\u0b80-\u0bff]+", clean_text(text).lower())


def compute_embedding(text: str, dims: int = EMBEDDING_DIMS) -> list[float]:
    vec = [0.0] * dims
    tokens = _tokenize(text)
    if not tokens:
        return vec
    for tok in tokens:
        digest = hashlib.sha256(tok.encode("utf-8")).digest()
        idx = int.from_bytes(digest[:2], "little") % dims
        sign = 1.0 if (digest[2] & 1) == 0 else -1.0
        vec[idx] += sign
    norm = math.sqrt(sum(v * v for v in vec)) or 1.0
    return [v / norm for v in vec]


def cosine_similarity(vec_a: list[float], vec_b: list[float]) -> float:
    return sum(a * b for a, b in zip(vec_a, vec_b))


def _default_chunks() -> list[dict[str, Any]]:
    rows: list[dict[str, Any]] = []
    for doc in _DEFAULT_DOCS:
        for idx, chunk in enumerate(chunk_text(doc["content"])):
            rows.append(
                {
                    "doc_id": doc["doc_id"],
                    "hotel_id": doc["hotel_id"],
                    "category": doc["category"],
                    "title": doc["title"],
                    "chunk_index": idx,
                    "text": chunk,
                    "embedding": compute_embedding(chunk),
                    "active": True,
                }
            )
    return rows


def _load_mongo_chunks(hotel_id: str | None = None) -> list[dict[str, Any]] | None:
    uri = get_settings().mongodb_uri.strip()
    if not uri:
        return None
    try:
        from pymongo import MongoClient

        client = MongoClient(uri, serverSelectionTimeoutMS=2000, connectTimeoutMS=2000)
        db = client[get_settings().chatbot_db_name]
        allowed_hotels = ["global", hotel_id] if hotel_id else ["global"]
        cursor = db["rag_chunks"].find({"active": {"$ne": False}, "hotel_id": {"$in": allowed_hotels}})
        docs = list(cursor)
        client.close()
        return docs if docs else None
    except Exception:
        return None


def retrieve_knowledge(
    query: str,
    *,
    hotel_id: str | None = None,
    top_k: int | None = None,
    chunks: list[dict[str, Any]] | None = None,
) -> list[dict[str, Any]]:
    """Rank active knowledge chunks by token overlap + cosine similarity with hotel scoping."""
    cleaned_query = clean_text(query)
    if not cleaned_query:
        return []

    k = top_k or get_settings().rag_top_k
    pool = chunks if chunks is not None else (_load_mongo_chunks(hotel_id) or _default_chunks())
    allowed_hotels = {"global", hotel_id} if hotel_id else {"global"}
    q_tokens = set(_tokenize(cleaned_query))
    q_vec = compute_embedding(cleaned_query)

    scored: list[tuple[float, dict[str, Any]]] = []
    for row in pool:
        if row.get("active") is False:
            continue
        row_hotel = str(row.get("hotel_id") or "global")
        if row_hotel not in allowed_hotels:
            continue
        text = str(row.get("text") or "")
        row_tokens = set(_tokenize(text))
        overlap = len(q_tokens & row_tokens) / max(len(q_tokens), 1)
        emb = row.get("embedding") or compute_embedding(text)
        sim = cosine_similarity(q_vec, emb)
        score = 0.65 * overlap + 0.35 * max(sim, 0.0)
        if score > 0.05:
            scored.append((score, {**row, "score": round(score, 4)}))

    scored.sort(key=lambda item: item[0], reverse=True)
    return [item[1] for item in scored[:k]]


def format_rag_context(chunks: list[dict[str, Any]]) -> list[dict[str, Any]]:
    return [
        {
            "title": str(c.get("title") or ""),
            "category": str(c.get("category") or "policy"),
            "hotelId": str(c.get("hotel_id") or "global"),
            "excerpt": str(c.get("text") or ""),
            "score": c.get("score", 0.0),
        }
        for c in chunks
    ]
