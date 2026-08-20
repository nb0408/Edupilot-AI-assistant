import json
import os

from google import genai
from google.genai import errors as genai_errors
from google.genai import types

GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite")
# Pinned explicitly: if this ever changes, previously-stored vectors become
# incomparable to newly-embedded queries, so callers should re-embed on model change.
GEMINI_EMBEDDING_MODEL = os.getenv("GEMINI_EMBEDDING_MODEL", "gemini-embedding-001")
REQUEST_TIMEOUT_MS = 30_000

_client: genai.Client | None = None


class GeminiServiceError(Exception):
    """Base error for anything that goes wrong talking to Gemini."""


class GeminiAuthError(GeminiServiceError):
    pass


class GeminiRateLimitError(GeminiServiceError):
    pass


class GeminiTimeoutError(GeminiServiceError):
    pass


class GeminiResponseError(GeminiServiceError):
    """Gemini answered, but the payload wasn't usable (e.g. not valid JSON)."""


def _get_client() -> genai.Client:
    global _client
    if _client is not None:
        return _client

    api_key = os.getenv("GEMINI_API_KEY")
    if not api_key:
        raise GeminiAuthError("GEMINI_API_KEY is not set in the environment")

    # The SDK holds the key in memory for the process; it is never logged or returned to callers.
    _client = genai.Client(
        api_key=api_key,
        http_options=types.HttpOptions(timeout=REQUEST_TIMEOUT_MS),
    )
    return _client


def generate_structured_response(prompt: str, response_schema: dict) -> dict:
    """
    Single reusable entry point for every AI feature in the app.

    AI feature -> prompt (prompts.py) -> this function -> Gemini API -> validated JSON (dict)

    Always ask for JSON back, validated against response_schema, so callers get a plain dict
    instead of parsing free text themselves.
    """
    client = _get_client()

    try:
        response = client.models.generate_content(
            model=GEMINI_MODEL,
            contents=prompt,
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                response_schema=response_schema,
            ),
        )
    except genai_errors.ClientError as exc:
        message = str(exc)
        if exc.code in (401, 403) or "API_KEY_INVALID" in message or "API key not valid" in message:
            raise GeminiAuthError("Gemini rejected the API key") from exc
        if exc.code == 429:
            raise GeminiRateLimitError("Gemini rate limit exceeded, try again shortly") from exc
        raise GeminiServiceError(f"Gemini request failed: {exc}") from exc
    except genai_errors.ServerError as exc:
        raise GeminiServiceError(f"Gemini server error: {exc}") from exc
    except TimeoutError as exc:
        raise GeminiTimeoutError("Gemini request timed out") from exc
    except Exception as exc:  # network hiccups, SDK-internal timeouts, etc.
        raise GeminiServiceError(f"Unexpected error calling Gemini: {exc}") from exc

    text = getattr(response, "text", None)
    if not text:
        raise GeminiResponseError("Gemini returned an empty response")

    try:
        return json.loads(text)
    except json.JSONDecodeError as exc:
        raise GeminiResponseError(f"Gemini returned malformed JSON: {exc}") from exc


def embed_texts(texts: list[str], task_type: str = "RETRIEVAL_DOCUMENT") -> list[list[float]]:
    """
    Embed a batch of texts in a single API call. Used both at upload time (chunks,
    task_type=RETRIEVAL_DOCUMENT) and at query time (single query, task_type=RETRIEVAL_QUERY).

    Raises GeminiServiceError subclasses on failure — callers decide whether a failed
    embed should hard-fail (query time) or be swallowed with a fallback (upload time).
    """
    if not texts:
        return []

    client = _get_client()

    try:
        response = client.models.embed_content(
            model=GEMINI_EMBEDDING_MODEL,
            contents=texts,
            config=types.EmbedContentConfig(task_type=task_type),
        )
    except genai_errors.ClientError as exc:
        message = str(exc)
        if exc.code in (401, 403) or "API_KEY_INVALID" in message or "API key not valid" in message:
            raise GeminiAuthError("Gemini rejected the API key") from exc
        if exc.code == 429:
            raise GeminiRateLimitError("Gemini rate limit exceeded, try again shortly") from exc
        raise GeminiServiceError(f"Gemini embedding request failed: {exc}") from exc
    except genai_errors.ServerError as exc:
        raise GeminiServiceError(f"Gemini server error: {exc}") from exc
    except TimeoutError as exc:
        raise GeminiTimeoutError("Gemini embedding request timed out") from exc
    except Exception as exc:
        raise GeminiServiceError(f"Unexpected error calling Gemini embeddings: {exc}") from exc

    embeddings = getattr(response, "embeddings", None)
    if not embeddings:
        raise GeminiResponseError("Gemini returned no embeddings")

    return [e.values for e in embeddings]


def embed_query(text: str) -> list[float]:
    """Embed a single search query. Separate task_type from document embedding —
    Gemini's embedding model is asymmetric (query vs document vectors differ)."""
    vectors = embed_texts([text], task_type="RETRIEVAL_QUERY")
    return vectors[0] if vectors else []
