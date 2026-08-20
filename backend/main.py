import json
import logging
import os

from dotenv import load_dotenv
from fastapi import Depends, FastAPI, HTTPException, Query, Request, UploadFile, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import ValidationError
from sqlalchemy.orm import Session

from auth import create_access_token, get_current_user, hash_password, verify_password
from concept_service import extract_concepts, get_concept_connections, get_teacher_graph, store_concepts_and_link
from database import Base, engine, get_db
from document_service import DocumentProcessingError, process_pdf
from gemini_service import (
    GeminiAuthError,
    GeminiRateLimitError,
    GeminiResponseError,
    GeminiServiceError,
    GeminiTimeoutError,
    embed_texts,
    generate_structured_response,
)
from models import Concept, Document, GeneratedContent, User
from rate_limit import rate_limited_user
from prompts import (
    ACTIVITY_SCHEMA,
    ADAPT_SCHEMA,
    FLASHCARD_SCHEMA,
    LESSON_PLAN_SCHEMA,
    MINDMAP_SCHEMA,
    QUIZ_SCHEMA,
    SIMPLIFY_SCHEMA,
    TEST_RESPONSE_SCHEMA,
    build_activity_prompt,
    build_adapt_prompt,
    build_flashcard_prompt,
    build_lesson_prompt,
    build_mindmap_prompt,
    build_quiz_prompt,
    build_simplify_prompt,
    build_test_prompt,
    build_youtube_search_url,
)
from retrieval import retrieve_relevant_chunks
from vector_store import add_chunks, get_teacher_chunks
from schemas import (
    ActivityRequest,
    ActivityResponse,
    AdaptRequest,
    AdaptResponse,
    AITestRequest,
    AITestResponse,
    AuthResponse,
    DocumentOut,
    FlashcardRequest,
    FlashcardResponse,
    HistoryItem,
    HistoryResponse,
    KnowledgeGraphResponse,
    LessonPlanRequest,
    LessonPlanResponse,
    LoginRequest,
    MindMapRequest,
    MindMapResponse,
    QuizRequest,
    QuizResponse,
    SearchResponse,
    SignupRequest,
    SimplifyRequest,
    SimplifyResponse,
    SourceDetail,
    UserOut,
    VideoSuggestion,
)

load_dotenv(override=True)

Base.metadata.create_all(bind=engine)

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("edupilot")

app = FastAPI(title="EduPilot AI", version="0.1.0")


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception):
    # Full detail goes to the server log only — the client never sees a stack trace.
    logger.exception("Unhandled error on %s %s", request.method, request.url.path)
    return JSONResponse(status_code=500, content={"detail": "Internal server error. Please try again."})

# Vite dev server defaults. Add more origins here if your port differs.
ALLOWED_ORIGINS = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health():
    return {
        "status": "ok",
        "service": "EduPilot AI",
        "gemini_key_loaded": bool(os.getenv("GEMINI_API_KEY")),
    }


@app.post("/api/auth/signup", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
def signup(payload: SignupRequest, db: Session = Depends(get_db)):
    existing = db.query(User).filter(User.email == payload.email).first()
    if existing:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Email already registered")

    user = User(
        name=payload.name,
        email=payload.email,
        password_hash=hash_password(payload.password),
        institution=payload.institution,
        subject=payload.subject,
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    token = create_access_token(user.id)
    return AuthResponse(token=token, user=UserOut.model_validate(user))


@app.post("/api/auth/login", response_model=AuthResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == payload.email).first()
    if user is None or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or password")

    token = create_access_token(user.id)
    return AuthResponse(token=token, user=UserOut.model_validate(user))


@app.get("/api/auth/me", response_model=UserOut)
def me(current_user: User = Depends(get_current_user)):
    return UserOut.model_validate(current_user)


@app.post("/api/documents/upload", response_model=DocumentOut, status_code=status.HTTP_201_CREATED)
async def upload_document(
    file: UploadFile,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if file.content_type != "application/pdf" and not file.filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Only PDF files are supported")

    content = await file.read()
    if not content:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Uploaded file is empty")

    try:
        result = process_pdf(file.filename, content)
    except DocumentProcessingError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

    document = Document(
        teacher_id=current_user.id,
        filename=file.filename,
        file_type="pdf",
        page_count=result["page_count"],
    )
    db.add(document)
    db.commit()
    db.refresh(document)

    chunks = result["chunks"]

    # Embed all chunks in one batched call. If this fails (rate limit, network, bad
    # key), don't fail the whole upload — store chunks with no embedding, and
    # retrieval.py falls back to BM25-only for them.
    embeddings: list[list[float]] | None = None
    try:
        embeddings = embed_texts(chunks) if chunks else []
    except GeminiServiceError as exc:
        logger.warning("Embedding failed for document %s, falling back to BM25-only: %s", document.id, exc)

    add_chunks(
        document_id=document.id,
        teacher_id=current_user.id,
        filename=document.filename,
        chunks=chunks,
        embeddings=embeddings,
    )

    # Cross-document knowledge graph: one extra Gemini pass to pull out this
    # document's key concepts + how they relate to each other, then link them to
    # matching concepts from the teacher's other documents. Best-effort, same as
    # embeddings above — a failure here doesn't fail the upload, it just means this
    # document won't appear in the knowledge graph yet.
    concept_count = 0
    try:
        # Reconstruct enough of the cleaned document text from its chunks (process_pdf
        # doesn't hand back the raw cleaned text separately) — extract_concepts only
        # reads the first MAX_EXTRACTION_CHARS anyway, so a little chunk-overlap
        # duplication here doesn't matter.
        document_text = "\n\n".join(chunks)
        extraction = extract_concepts(document_text)
        store_concepts_and_link(db, teacher_id=current_user.id, document_id=document.id, extraction=extraction)
        concept_count = len(extraction.get("concepts") or [])
    except GeminiServiceError as exc:
        logger.warning("Concept extraction failed for document %s: %s", document.id, exc)

    return DocumentOut(
        id=document.id,
        filename=document.filename,
        file_type=document.file_type,
        page_count=document.page_count,
        upload_date=document.upload_date,
        chunk_count=len(chunks),
        concept_count=concept_count,
    )


@app.get("/api/documents", response_model=list[DocumentOut])
def list_documents(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    documents = (
        db.query(Document)
        .filter(Document.teacher_id == current_user.id)
        .order_by(Document.upload_date.desc())
        .all()
    )

    # Chunk counts live in Chroma now (single source of truth for chunk content),
    # not in SQLite — count per document_id from the teacher's chunk pool.
    chunk_counts: dict[int, int] = {}
    for chunk in get_teacher_chunks(current_user.id):
        doc_id = chunk["document_id"]
        chunk_counts[doc_id] = chunk_counts.get(doc_id, 0) + 1

    concept_counts: dict[int, int] = {}
    for row in db.query(Concept.document_id).filter(Concept.teacher_id == current_user.id).all():
        concept_counts[row.document_id] = concept_counts.get(row.document_id, 0) + 1

    return [
        DocumentOut(
            id=doc.id,
            filename=doc.filename,
            file_type=doc.file_type,
            page_count=doc.page_count,
            upload_date=doc.upload_date,
            chunk_count=chunk_counts.get(doc.id, 0),
            concept_count=concept_counts.get(doc.id, 0),
        )
        for doc in documents
    ]


@app.get("/api/documents/search", response_model=SearchResponse)
def search_documents(
    q: str = Query(min_length=1, max_length=300),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    results = retrieve_relevant_chunks(db, teacher_id=current_user.id, query=q)
    return SearchResponse(results=results)


@app.get("/api/knowledge-graph", response_model=KnowledgeGraphResponse)
def knowledge_graph(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """The cross-document concept graph: every concept extracted from every uploaded
    document, plus how they relate — both within a document (prerequisite/builds_on/
    related, extracted by Gemini) and across documents (same_concept, linked by name
    match, no extra Gemini call)."""
    graph = get_teacher_graph(db, teacher_id=current_user.id)
    return KnowledgeGraphResponse(**graph)


def _unique_filenames(chunks: list[dict]) -> list[str]:
    seen = []
    for chunk in chunks:
        if chunk["filename"] not in seen:
            seen.append(chunk["filename"])
    return seen


def _source_details(chunks: list[dict]) -> list[SourceDetail]:
    """Collapses per-chunk retrieval scores down to one explainable entry per source
    file: the best-scoring chunk from that file decides the headline numbers, and
    matched terms are unioned across all of that file's retrieved chunks. This is the
    'why was this source pulled in' breakdown surfaced in the UI — built entirely
    from scores retrieval.py already computes, nothing new is calculated here."""
    best_by_file: dict[str, dict] = {}
    for chunk in chunks:
        filename = chunk["filename"]
        existing = best_by_file.get(filename)
        if existing is None or chunk["score"] > existing["score"]:
            best_by_file[filename] = chunk
        else:
            existing["matched_terms"] = list(
                dict.fromkeys(existing["matched_terms"] + chunk["matched_terms"])
            )[:8]

    details = [
        SourceDetail(
            filename=filename,
            score=c["score"],
            bm25_score=c.get("bm25_score"),
            semantic_score=c.get("semantic_score"),
            matched_terms=c.get("matched_terms", []),
        )
        for filename, c in best_by_file.items()
    ]
    details.sort(key=lambda d: d.score, reverse=True)
    return details


def _video_suggestions(raw: list[dict] | None) -> list[VideoSuggestion]:
    """Turns Gemini's {title, search_query} suggestions into real YouTube search
    links — no YouTube API key needed."""
    if not raw:
        return []
    suggestions = []
    for item in raw:
        query = (item.get("search_query") or item.get("title") or "").strip()
        title = (item.get("title") or query).strip()
        if not query:
            continue
        suggestions.append(
            VideoSuggestion(title=title, search_query=query, url=build_youtube_search_url(query))
        )
    return suggestions[:4]


def _call_gemini(prompt: str, response_schema: dict) -> dict:
    try:
        return generate_structured_response(prompt, response_schema)
    except GeminiAuthError as exc:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail=str(exc)) from exc
    except GeminiRateLimitError as exc:
        raise HTTPException(status_code=status.HTTP_429_TOO_MANY_REQUESTS, detail=str(exc)) from exc
    except GeminiTimeoutError as exc:
        raise HTTPException(status_code=status.HTTP_504_GATEWAY_TIMEOUT, detail=str(exc)) from exc
    except (GeminiResponseError, GeminiServiceError) as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc


def _call_gemini_with_retry(prompt: str, response_schema: dict) -> dict:
    """
    Same as _call_gemini, but retries exactly once if Gemini returns malformed JSON.
    Auth/rate-limit/timeout errors are never retried (to respect rate limits) — only a bad
    JSON payload gets a single second attempt before giving up.
    """
    try:
        return generate_structured_response(prompt, response_schema)
    except GeminiAuthError as exc:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail=str(exc)) from exc
    except GeminiRateLimitError as exc:
        raise HTTPException(status_code=status.HTTP_429_TOO_MANY_REQUESTS, detail=str(exc)) from exc
    except GeminiTimeoutError as exc:
        raise HTTPException(status_code=status.HTTP_504_GATEWAY_TIMEOUT, detail=str(exc)) from exc
    except GeminiResponseError:
        pass  # malformed JSON — fall through to a single retry below
    except GeminiServiceError as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc

    try:
        return generate_structured_response(prompt, response_schema)
    except GeminiAuthError as exc:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail=str(exc)) from exc
    except GeminiRateLimitError as exc:
        raise HTTPException(status_code=status.HTTP_429_TOO_MANY_REQUESTS, detail=str(exc)) from exc
    except GeminiTimeoutError as exc:
        raise HTTPException(status_code=status.HTTP_504_GATEWAY_TIMEOUT, detail=str(exc)) from exc
    except (GeminiResponseError, GeminiServiceError):
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="The AI service is temporarily unavailable. Please try again.",
        )


@app.post("/api/ai/test", response_model=AITestResponse)
def ai_test(
    payload: AITestRequest,
    current_user: User = Depends(rate_limited_user),
):
    prompt = build_test_prompt(payload.prompt)
    data = _call_gemini(prompt, TEST_RESPONSE_SCHEMA)
    return AITestResponse(answer=data.get("answer", ""))


@app.post("/api/ai/lesson", response_model=LessonPlanResponse)
def generate_lesson_plan(
    payload: LessonPlanRequest,
    current_user: User = Depends(rate_limited_user),
    db: Session = Depends(get_db),
):
    # Teacher request -> retrieve_relevant_chunks() -> curriculum-grounded prompt -> gemini_service.py
    query = f"{payload.topic} {payload.learning_objective}"
    chunks = retrieve_relevant_chunks(db, teacher_id=current_user.id, query=query, top_k=5)

    prompt = build_lesson_prompt(
        topic=payload.topic,
        grade=payload.grade,
        duration=payload.duration,
        difficulty=payload.difficulty,
        learning_objective=payload.learning_objective,
        context_chunks=chunks,
    )
    data = _call_gemini(prompt, LESSON_PLAN_SCHEMA)

    # Don't trust the model's own citation list — overwrite with the filenames we actually
    # retrieved, so "sources" always reflects real grounding rather than a hallucinated guess.
    data["sources"] = _unique_filenames(chunks)
    data["source_details"] = _source_details(chunks)
    data["video_suggestions"] = _video_suggestions(data.get("video_suggestions"))
    data["concept_connections"] = get_concept_connections(db, teacher_id=current_user.id, topic=payload.topic)

    try:
        lesson_plan = LessonPlanResponse(**data)
    except ValidationError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Gemini returned a response that didn't match the expected schema: {exc}",
        ) from exc

    db.add(
        GeneratedContent(
            teacher_id=current_user.id,
            document_id=None,
            content_type="lesson_plan",
            topic=payload.topic,
            content=lesson_plan.model_dump_json(),
        )
    )
    db.commit()

    return lesson_plan


@app.post("/api/ai/quiz", response_model=QuizResponse)
def generate_quiz(
    payload: QuizRequest,
    current_user: User = Depends(rate_limited_user),
    db: Session = Depends(get_db),
):
    chunks = retrieve_relevant_chunks(db, teacher_id=current_user.id, query=payload.topic, top_k=5)

    prompt = build_quiz_prompt(
        topic=payload.topic,
        grade=payload.grade,
        number_of_questions=payload.number_of_questions,
        difficulty=payload.difficulty,
        question_types=payload.question_types,
        context_chunks=chunks,
    )
    data = _call_gemini(prompt, QUIZ_SCHEMA)
    data["sources"] = _unique_filenames(chunks)
    data["source_details"] = _source_details(chunks)

    try:
        quiz = QuizResponse(**data)
    except ValidationError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Gemini returned a response that didn't match the expected schema: {exc}",
        ) from exc

    db.add(
        GeneratedContent(
            teacher_id=current_user.id,
            document_id=None,
            content_type="quiz",
            topic=payload.topic,
            content=quiz.model_dump_json(),
        )
    )
    db.commit()

    return quiz


@app.post("/api/ai/simplify", response_model=SimplifyResponse)
def simplify_topic(
    payload: SimplifyRequest,
    current_user: User = Depends(rate_limited_user),
    db: Session = Depends(get_db),
):
    chunks = retrieve_relevant_chunks(db, teacher_id=current_user.id, query=payload.topic, top_k=5)

    prompt = build_simplify_prompt(
        topic=payload.topic,
        text=payload.text,
        level=payload.level,
        context_chunks=chunks,
    )
    data = _call_gemini(prompt, SIMPLIFY_SCHEMA)
    data["sources"] = _unique_filenames(chunks)
    data["source_details"] = _source_details(chunks)
    data["video_suggestions"] = _video_suggestions(data.get("video_suggestions"))

    try:
        simplified = SimplifyResponse(**data)
    except ValidationError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Gemini returned a response that didn't match the expected schema: {exc}",
        ) from exc

    db.add(
        GeneratedContent(
            teacher_id=current_user.id,
            document_id=None,
            content_type="simplification",
            topic=payload.topic,
            content=simplified.model_dump_json(),
        )
    )
    db.commit()

    return simplified


@app.post("/api/ai/activity", response_model=ActivityResponse)
def generate_activity(
    payload: ActivityRequest,
    current_user: User = Depends(rate_limited_user),
    db: Session = Depends(get_db),
):
    chunks = retrieve_relevant_chunks(db, teacher_id=current_user.id, query=payload.topic, top_k=5)

    prompt = build_activity_prompt(
        topic=payload.topic,
        grade=payload.grade,
        class_size=payload.class_size,
        duration=payload.duration,
        available_materials=payload.available_materials,
        context_chunks=chunks,
    )
    data = _call_gemini(prompt, ACTIVITY_SCHEMA)
    data["sources"] = _unique_filenames(chunks)
    data["source_details"] = _source_details(chunks)

    try:
        activity = ActivityResponse(**data)
    except ValidationError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Gemini returned a response that didn't match the expected schema: {exc}",
        ) from exc

    db.add(
        GeneratedContent(
            teacher_id=current_user.id,
            document_id=None,
            content_type="activity",
            topic=payload.topic,
            content=activity.model_dump_json(),
        )
    )
    db.commit()

    return activity


@app.post("/api/ai/adapt", response_model=AdaptResponse)
def adapt_content(
    payload: AdaptRequest,
    current_user: User = Depends(rate_limited_user),
    db: Session = Depends(get_db),
):
    # Adapts content the teacher already has in hand — no retrieval, since the grounding
    # context is already baked into the content being adapted.
    prompt = build_adapt_prompt(content=payload.content, instruction=payload.instruction)
    data = _call_gemini(prompt, ADAPT_SCHEMA)

    try:
        adapted = AdaptResponse(**data)
    except ValidationError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Gemini returned a response that didn't match the expected schema: {exc}",
        ) from exc

    db.add(
        GeneratedContent(
            teacher_id=current_user.id,
            document_id=None,
            content_type="adaptation",
            topic=payload.instruction,
            content=adapted.model_dump_json(),
        )
    )
    db.commit()

    return adapted


@app.get("/api/history", response_model=HistoryResponse)
def get_history(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    records = (
        db.query(GeneratedContent)
        .filter(GeneratedContent.teacher_id == current_user.id)
        .order_by(GeneratedContent.created_at.desc())
        .all()
    )

    items = []
    for record in records:
        source_document = None
        try:
            parsed = json.loads(record.content)
            sources = parsed.get("sources") if isinstance(parsed, dict) else None
            if sources:
                source_document = ", ".join(sources)
        except json.JSONDecodeError:
            pass

        items.append(
            HistoryItem(
                id=record.id,
                content_type=record.content_type,
                topic=record.topic,
                source_document=source_document,
                created_at=record.created_at,
                content=record.content,
            )
        )

    return HistoryResponse(items=items)


@app.post("/api/ai/mindmap", response_model=MindMapResponse)
def generate_mindmap(
    payload: MindMapRequest,
    current_user: User = Depends(rate_limited_user),
    db: Session = Depends(get_db),
):
    if not payload.topic.strip():
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Topic is required.")

    query = f"{payload.topic} {payload.focus or ''}".strip()
    chunks = retrieve_relevant_chunks(db, teacher_id=current_user.id, query=query, top_k=5)

    prompt = build_mindmap_prompt(
        topic=payload.topic,
        grade=payload.grade,
        focus=payload.focus,
        context_chunks=chunks,
    )
    data = _call_gemini_with_retry(prompt, MINDMAP_SCHEMA)
    data["sources"] = _unique_filenames(chunks)
    data["source_details"] = _source_details(chunks)

    try:
        mindmap = MindMapResponse(**data)
    except ValidationError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Gemini returned a response that didn't match the expected schema: {exc}",
        ) from exc

    db.add(
        GeneratedContent(
            teacher_id=current_user.id,
            document_id=None,
            content_type="mindmap",
            topic=payload.topic,
            content=mindmap.model_dump_json(),
        )
    )
    db.commit()

    return mindmap


@app.post("/api/ai/flashcards", response_model=FlashcardResponse)
def generate_flashcards(
    payload: FlashcardRequest,
    current_user: User = Depends(rate_limited_user),
    db: Session = Depends(get_db),
):
    if not payload.topic.strip():
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Topic is required.")
    if payload.count < 1 or payload.count > 30:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Number of cards must be between 1 and 30.",
        )

    chunks = retrieve_relevant_chunks(db, teacher_id=current_user.id, query=payload.topic, top_k=5)

    prompt = build_flashcard_prompt(
        topic=payload.topic,
        grade=payload.grade,
        count=payload.count,
        difficulty=payload.difficulty,
        context_chunks=chunks,
    )
    data = _call_gemini_with_retry(prompt, FLASHCARD_SCHEMA)
    data["sources"] = _unique_filenames(chunks)
    data["source_details"] = _source_details(chunks)

    try:
        flashcards = FlashcardResponse(**data)
    except ValidationError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Gemini returned a response that didn't match the expected schema: {exc}",
        ) from exc

    db.add(
        GeneratedContent(
            teacher_id=current_user.id,
            document_id=None,
            content_type="flashcards",
            topic=payload.topic,
            content=flashcards.model_dump_json(),
        )
    )
    db.commit()

    return flashcards
