import os

import chromadb

# Persisted to disk so vectors survive a backend restart, same spirit as edupilot.db.
CHROMA_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "chroma_data")

_client: chromadb.ClientAPI | None = None

COLLECTION_NAME = "document_chunks"


def _get_client() -> chromadb.ClientAPI:
    global _client
    if _client is None:
        os.makedirs(CHROMA_DIR, exist_ok=True)
        _client = chromadb.PersistentClient(
            path=CHROMA_DIR,
            settings=chromadb.Settings(anonymized_telemetry=False),
        )
    return _client


def _get_collection():
    # No embedding_function: we always pass our own Gemini-generated vectors explicitly,
    # so Chroma never tries to embed anything itself.
    return _get_client().get_or_create_collection(name=COLLECTION_NAME)


def add_chunks(
    document_id: int,
    teacher_id: int,
    filename: str,
    chunks: list[str],
    embeddings: list[list[float]] | None = None,
) -> None:
    """
    Store chunk text + (optional) embeddings + metadata, all in Chroma — this is the
    single source of truth for chunk content, there is no parallel copy in SQLite.

    embeddings may be shorter than chunks (or None) if the embed call partially/fully
    failed; Chroma requires an embedding per document, so chunks with no vector are
    given a zero-vector placeholder and flagged via metadata so retrieval.py can skip
    them for the semantic half of the hybrid search and fall back to BM25 only.
    """
    if not chunks:
        return

    collection = _get_collection()
    ids = [f"{document_id}:{i}" for i in range(len(chunks))]
    metadatas = []
    vectors = []

    embed_dim = None
    if embeddings:
        for vec in embeddings:
            if vec:
                embed_dim = len(vec)
                break

    for i, chunk in enumerate(chunks):
        vec = embeddings[i] if embeddings and i < len(embeddings) else None
        has_embedding = bool(vec)
        if not has_embedding:
            vec = [0.0] * (embed_dim or 1)  # placeholder, never used for scoring
        vectors.append(vec)
        metadatas.append(
            {
                "document_id": document_id,
                "teacher_id": teacher_id,
                "filename": filename,
                "chunk_index": i,
                "has_embedding": has_embedding,
            }
        )

    collection.add(ids=ids, documents=chunks, embeddings=vectors, metadatas=metadatas)


def delete_document(document_id: int) -> None:
    """Remove all chunks for a document — the single delete call that keeps text and
    vectors in sync, since they live in the same store."""
    collection = _get_collection()
    collection.delete(where={"document_id": document_id})


def get_teacher_chunks(teacher_id: int) -> list[dict]:
    """All chunks for one teacher, with text + embedding + metadata. Used as the shared
    candidate pool for both the BM25 and semantic halves of hybrid search."""
    collection = _get_collection()
    result = collection.get(
        where={"teacher_id": teacher_id},
        include=["documents", "embeddings", "metadatas"],
    )

    chunks = []
    ids = result.get("ids") or []
    documents = result.get("documents") or []
    embeddings = result.get("embeddings")
    metadatas = result.get("metadatas") or []

    for i in range(len(ids)):
        meta = metadatas[i] or {}
        embedding = None
        if embeddings is not None and len(embeddings) > i and meta.get("has_embedding"):
            embedding = list(embeddings[i])
        chunks.append(
            {
                "id": ids[i],
                "content": documents[i],
                "embedding": embedding,
                "document_id": meta.get("document_id"),
                "filename": meta.get("filename"),
                "chunk_index": meta.get("chunk_index"),
            }
        )
    return chunks
