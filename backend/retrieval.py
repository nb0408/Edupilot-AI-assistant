import math
import re
from collections import Counter

from gemini_service import GeminiServiceError, embed_query
from vector_store import get_teacher_chunks

WORD_RE = re.compile(r"[a-z0-9]+")

# BM25 constants (standard defaults from the Okapi BM25 literature).
BM25_K1 = 1.5
BM25_B = 0.75

# Weighting for the hybrid blend. Tunable; semantic weighted slightly higher since it
# handles paraphrase/meaning, which is the more common failure mode of pure keyword
# search for this app's use case (teachers asking conceptual questions).
SEMANTIC_WEIGHT = 0.6
BM25_WEIGHT = 0.4


def tokenize(text: str) -> list[str]:
    return WORD_RE.findall(text.lower())


def _bm25_scores(query_terms: list[str], chunks: list[dict]) -> dict[str, float]:
    """Okapi BM25 over the given chunks. Returns {chunk_id: score}."""
    if not chunks:
        return {}

    doc_term_counts = [Counter(tokenize(c["content"])) for c in chunks]
    doc_lengths = [sum(counts.values()) for counts in doc_term_counts]
    avg_doc_length = (sum(doc_lengths) / len(doc_lengths)) if doc_lengths else 1
    avg_doc_length = avg_doc_length or 1

    num_docs = len(chunks)
    unique_terms = set(query_terms)

    doc_freq = {
        term: sum(1 for counts in doc_term_counts if counts[term] > 0) for term in unique_terms
    }

    scores: dict[str, float] = {}
    for chunk, counts, doc_len in zip(chunks, doc_term_counts, doc_lengths):
        score = 0.0
        for term in unique_terms:
            df = doc_freq[term]
            if df == 0:
                continue
            tf = counts[term]
            idf = math.log((num_docs - df + 0.5) / (df + 0.5) + 1)
            denom = tf + BM25_K1 * (1 - BM25_B + BM25_B * (doc_len / avg_doc_length))
            score += idf * (tf * (BM25_K1 + 1)) / (denom or 1)
        scores[chunk["id"]] = score

    return scores


def _cosine_similarity(a: list[float], b: list[float]) -> float:
    if not a or not b or len(a) != len(b):
        return 0.0
    dot = sum(x * y for x, y in zip(a, b))
    norm_a = math.sqrt(sum(x * x for x in a))
    norm_b = math.sqrt(sum(y * y for y in b))
    if norm_a == 0 or norm_b == 0:
        return 0.0
    return dot / (norm_a * norm_b)


def _semantic_scores(query_vector: list[float], chunks: list[dict]) -> dict[str, float]:
    """Cosine similarity against each chunk's stored embedding. Chunks with no
    embedding (embed call failed at upload time) are skipped here entirely — they
    fall back to BM25-only via the blend step below."""
    if not query_vector:
        return {}
    scores = {}
    for chunk in chunks:
        if chunk["embedding"]:
            scores[chunk["id"]] = _cosine_similarity(query_vector, chunk["embedding"])
    return scores


def _normalize(scores: dict[str, float]) -> dict[str, float]:
    """Min-max normalize to [0, 1] so BM25 (unbounded) and cosine (already [-1, 1],
    but effectively [0, 1] for text) combine on comparable scales."""
    if not scores:
        return {}
    values = scores.values()
    lo, hi = min(values), max(values)
    if hi == lo:
        return {k: (1.0 if hi > 0 else 0.0) for k in scores}
    return {k: (v - lo) / (hi - lo) for k, v in scores.items()}


def _matched_terms(query_terms: list[str], chunk_content: str) -> list[str]:
    """Which query terms literally appear in this chunk — the human-readable half of
    'why was this pulled' (the semantic half is the cosine score itself)."""
    chunk_terms = set(tokenize(chunk_content))
    # Preserve query order, dedupe, cap so the UI chip list doesn't get out of hand.
    seen = []
    for term in query_terms:
        if term in chunk_terms and term not in seen:
            seen.append(term)
    return seen[:8]


def retrieve_relevant_chunks(db, teacher_id: int, query: str, top_k: int = 5) -> list[dict]:
    """
    Hybrid retrieval: BM25 (lexical, exact terms/acronyms/numbers) blended with
    Gemini-embedding cosine similarity (semantic, paraphrase/meaning). Reads chunk
    text + embeddings from Chroma (single source of truth — see vector_store.py).

    Both component scores (BM25 and semantic) are kept on the returned dicts instead
    of being discarded after blending, along with which query terms literally matched
    the chunk — this is what powers the "why was this source retrieved" explanation
    in the UI, and it's free: the numbers already exist, they just weren't returned
    before.

    `db` is accepted but unused; kept so call sites don't need to change while chunk
    storage lives fully in Chroma now instead of SQLite.
    """
    query_terms = tokenize(query)
    if not query_terms:
        return []

    chunks = get_teacher_chunks(teacher_id)
    if not chunks:
        return []

    bm25_raw = _bm25_scores(query_terms, chunks)

    try:
        query_vector = embed_query(query)
    except GeminiServiceError:
        # Query embedding failed (rate limit, network, etc.) — degrade gracefully to
        # BM25-only rather than failing the whole search.
        query_vector = []

    semantic_raw = _semantic_scores(query_vector, chunks) if query_vector else {}

    bm25_norm = _normalize(bm25_raw)
    semantic_norm = _normalize(semantic_raw)

    scored = []
    for chunk in chunks:
        cid = chunk["id"]
        bm25_score = bm25_norm.get(cid, 0.0)
        semantic_score = semantic_norm.get(cid)

        if semantic_score is None:
            # No embedding for this chunk (or query embed failed entirely) — BM25 only.
            blended = bm25_score
            semantic_display = None
        else:
            blended = SEMANTIC_WEIGHT * semantic_score + BM25_WEIGHT * bm25_score
            semantic_display = round(semantic_score, 4)

        if blended > 0:
            scored.append(
                {
                    "filename": chunk["filename"],
                    "chunk": chunk["content"],
                    "score": round(blended, 4),
                    "bm25_score": round(bm25_score, 4),
                    "semantic_score": semantic_display,
                    "matched_terms": _matched_terms(query_terms, chunk["content"]),
                }
            )

    scored.sort(key=lambda item: item["score"], reverse=True)
    return scored[:top_k]
