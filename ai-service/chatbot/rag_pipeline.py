"""RAG Knowledge Base: ingestion, chunking, embeddings, retrieval, and evaluation."""
import hashlib
import logging
import math
import re
import time
from datetime import datetime, timezone

from pymongo.errors import PyMongoError

from db import DatabaseError, get_chatbot_db
from hotel_data import HOTEL, RECOMMENDATIONS

logger = logging.getLogger("smartstayx.rag")

VALID_CATEGORIES = {
    "policies",
    "cancellation",
    "check_in_out",
    "facilities",
    "faq",
    "local_attraction",
    "hotel_description",
    "travel_guidance",
}

EMBEDDING_DIMS = 64
_WHITESPACE_RE = re.compile(r"\s+")
_WORD_RE = re.compile(r"[\w\u0B80-\u0BFF]+", re.UNICODE)
_CHUNKS_CACHE = {"db_id": None, "items": None, "expires": 0.0}


def clean_text(text):
    """Normalize whitespace and strip non-printable control characters."""
    raw = str(text or "")
    cleaned = "".join(ch for ch in raw if ch in ("\n", "\t") or ord(ch) >= 32)
    return _WHITESPACE_RE.sub(" ", cleaned).strip()


def chunk_text(text, chunk_size=350, overlap=50):
    """Split text into overlapping character chunks without cutting words mid-token."""
    cleaned = clean_text(text)
    if not cleaned:
        return []
    if len(cleaned) <= chunk_size:
        return [cleaned]

    chunks = []
    start = 0
    step = max(1, chunk_size - overlap)
    while start < len(cleaned):
        end = min(len(cleaned), start + chunk_size)
        if end < len(cleaned):
            space = cleaned.rfind(" ", start, end)
            if space > start + (chunk_size // 2):
                end = space
        piece = cleaned[start:end].strip()
        if piece:
            chunks.append(piece)
        if end >= len(cleaned):
            break
        start = max(start + step, end - overlap)
    return chunks


def _tokenize(text):
    tokens = [t.lower() for t in _WORD_RE.findall(clean_text(text)) if len(t) >= 2]
    # Add character trigrams for robust Tamil/English morphological matching
    grams = []
    for tok in tokens:
        grams.append(tok)
        if len(tok) >= 4:
            for i in range(len(tok) - 2):
                grams.append(tok[i : i + 3])
    return grams


def compute_embedding(text, dims=EMBEDDING_DIMS):
    """Compute a deterministic L2-normalized feature-hashing vector (no external API needed)."""
    vec = [0.0] * dims
    tokens = _tokenize(text)
    if not tokens:
        return vec
    for tok in tokens:
        digest = hashlib.blake2b(tok.encode("utf-8"), digest_size=8).digest()
        idx = int.from_bytes(digest[:4], "big") % dims
        sign = 1.0 if (digest[4] & 1) == 0 else -1.0
        vec[idx] += sign
    norm = math.sqrt(sum(v * v for v in vec))
    if norm > 0:
        vec = [round(v / norm, 6) for v in vec]
    return vec


def cosine_similarity(vec_a, vec_b):
    if not vec_a or not vec_b or len(vec_a) != len(vec_b):
        return 0.0
    return sum(a * b for a, b in zip(vec_a, vec_b))


def ingest_document(
    *,
    doc_id,
    title,
    content,
    category,
    hotel_id="global",
    language="en",
    source="smartstayx_kb",
    chunk_size=350,
    overlap=50,
    is_active=True,
):
    """Clean, chunk, embed, and store a knowledge document in `chatbot_knowledge_chunks`."""
    if category not in VALID_CATEGORIES:
        raise ValueError(f"Unsupported category '{category}'. Must be one of {sorted(VALID_CATEGORIES)}")
    clean_doc_id = clean_text(doc_id)[:128]
    if not clean_doc_id:
        raise ValueError("doc_id is required")
    clean_title = clean_text(title)[:200]
    clean_hid = clean_text(hotel_id or "global")[:64] or "global"
    clean_lang = clean_text(language or "en")[:16] or "en"
    clean_source = clean_text(source or "smartstayx_kb")[:128]

    chunks = chunk_text(content, chunk_size=chunk_size, overlap=overlap)
    if not chunks:
        return 0

    now = datetime.now(timezone.utc)
    records = []
    for idx, chunk in enumerate(chunks):
        embed_input = f"{clean_title} {category} {chunk}"
        records.append({
            "doc_id": clean_doc_id,
            "chunk_index": idx,
            "hotel_id": clean_hid,
            "title": clean_title,
            "category": category,
            "content": chunk,
            "language": clean_lang,
            "source": clean_source,
            "is_active": bool(is_active),
            "updated_at": now,
            "embedding": compute_embedding(embed_input),
        })

    try:
        col = get_chatbot_db()["chatbot_knowledge_chunks"]
        # Re-index cleanly: replace any previous chunks for this doc_id
        col.delete_many({"doc_id": clean_doc_id})
        col.insert_many(records)
        _CHUNKS_CACHE["expires"] = 0.0
        return len(records)
    except PyMongoError as exc:
        logger.error("Failed ingest_document (%s): %s", clean_doc_id, type(exc).__name__)
        raise DatabaseError("Failed to ingest knowledge document") from exc


def seed_default_knowledge():
    """Ingest SmartStayX default policies, facilities, and recommendations if empty."""
    col = get_chatbot_db()["chatbot_knowledge_chunks"]
    if col.estimated_document_count() > 0:
        return 0

    total = 0
    total += ingest_document(
        doc_id="brand-check-in-out",
        title="SmartStayX Standard Check-in and Check-out",
        content=(
            f"Standard check-in time is {HOTEL['check_in_time']} and check-out time is "
            f"{HOTEL['check_out_time']}. Early check-in or late check-out requests are subject to availability."
        ),
        category="check_in_out",
        hotel_id="global",
        language="en",
        source="hotel_data:HOTEL",
    )
    total += ingest_document(
        doc_id="brand-policies",
        title="SmartStayX Booking and Cancellation Policies",
        content=" ".join(HOTEL["policies"]),
        category="cancellation",
        hotel_id="global",
        language="en",
        source="hotel_data:HOTEL.policies",
    )
    total += ingest_document(
        doc_id="brand-facilities",
        title="SmartStayX Partner Facilities",
        content=" ".join(HOTEL["facilities"]),
        category="facilities",
        hotel_id="global",
        language="en",
        source="hotel_data:HOTEL.facilities",
    )
    for idx, rec in enumerate(RECOMMENDATIONS, start=1):
        cat = "local_attraction" if rec["category"] in ("attraction", "activity") else "travel_guidance"
        total += ingest_document(
            doc_id=f"brand-rec-{idx}",
            title=rec["name"],
            content=f"{rec['name']}: {rec['info']} ({rec['tags']})",
            category=cat,
            hotel_id="global",
            language="en",
            source=f"hotel_data:RECOMMENDATIONS[{idx - 1}]",
        )
    return total


def retrieve_knowledge(
    query,
    *,
    hotel_id=None,
    category=None,
    language=None,
    top_k=3,
    min_score=0.20,
    include_global=True,
):
    """Retrieve top-K relevant knowledge chunks with strict hotel isolation and source citations."""
    clean_q = clean_text(query)
    if not clean_q:
        return []

    q_vec = compute_embedding(clean_q)
    q_words = {t for t in _WORD_RE.findall(clean_q.lower()) if len(t) >= 2}

    mongo_filter = {"is_active": True}
    if category and category in VALID_CATEGORIES:
        mongo_filter["category"] = category
    if language:
        mongo_filter["language"] = clean_text(language)[:16]

    if hotel_id:
        allowed_hotels = [hotel_id, "global"] if include_global else [hotel_id]
        mongo_filter["hotel_id"] = {"$in": allowed_hotels}

    try:
        cdb = get_chatbot_db()
        now_m = time.monotonic()
        db_id = id(cdb)
        if _CHUNKS_CACHE["items"] is not None and _CHUNKS_CACHE["db_id"] == db_id and now_m < _CHUNKS_CACHE["expires"]:
            all_active = _CHUNKS_CACHE["items"]
        else:
            all_active = list(cdb["chatbot_knowledge_chunks"].find({"is_active": True}, {"_id": 0}))
            _CHUNKS_CACHE["db_id"] = db_id
            _CHUNKS_CACHE["items"] = all_active
            _CHUNKS_CACHE["expires"] = now_m + 60.0

        candidates = [
            d for d in all_active
            if (not category or category not in VALID_CATEGORIES or d.get("category") == category)
            and (not language or d.get("language") == clean_text(language)[:16])
            and (not hotel_id or d.get("hotel_id") in allowed_hotels)
        ]
    except PyMongoError as exc:
        logger.error("RAG retrieval failed: %s", type(exc).__name__)
        raise DatabaseError("Knowledge retrieval failed") from exc

    scored = []
    for doc in candidates:
        sem_score = cosine_similarity(q_vec, doc.get("embedding") or [])
        doc_text = f"{doc.get('title', '')} {doc.get('content', '')}".lower()
        doc_words = {t for t in _WORD_RE.findall(doc_text) if len(t) >= 2}
        lex_score = (len(q_words & doc_words) / len(q_words)) if q_words else 0.0
        # Hybrid score: 65% semantic vector similarity + 35% lexical overlap
        score = round((0.65 * max(0.0, sem_score)) + (0.35 * lex_score), 4)
        if score < float(min_score):
            continue
        # Slight boost for hotel-specific match over global fallback
        hotel_boost = 0.05 if (hotel_id and doc.get("hotel_id") == hotel_id) else 0.0
        scored.append((score + hotel_boost, score, doc))

    scored.sort(key=lambda item: item[0], reverse=True)
    results = []
    for _, raw_score, doc in scored[: max(1, int(top_k))]:
        results.append({
            "doc_id": doc["doc_id"],
            "title": doc["title"],
            "category": doc["category"],
            "hotel_id": doc["hotel_id"],
            "language": doc["language"],
            "source": doc["source"],
            "content": doc["content"],
            "score": raw_score,
        })
    return results


def format_rag_context(chunks):
    """Format retrieved chunks into grounded evidence with source citations."""
    if not chunks:
        return "No matching knowledge base evidence found."
    lines = []
    for c in chunks:
        lines.append(
            f"- [{c['title']} | source={c['source']} | hotel={c['hotel_id']} | score={c['score']}]: {c['content']}"
        )
    return "\n".join(lines)
