from datetime import datetime

from pydantic import BaseModel, EmailStr, Field

# Shared bounds for free-text fields sent to Gemini — reject empty/whitespace-only
# input before it costs an API call, and cap length so a pasted essay doesn't
# silently balloon token usage/cost.
_TOPIC = Field(min_length=1, max_length=300)
_SHORT_TEXT = Field(min_length=1, max_length=300)
_LONG_TEXT = Field(min_length=1, max_length=20_000)


class SignupRequest(BaseModel):
    name: str
    email: EmailStr
    password: str
    institution: str | None = None
    subject: str | None = None


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class UserOut(BaseModel):
    id: int
    name: str
    email: EmailStr
    institution: str | None = None
    subject: str | None = None
    created_at: datetime

    class Config:
        from_attributes = True


class AuthResponse(BaseModel):
    token: str
    user: UserOut


class DocumentOut(BaseModel):
    id: int
    filename: str
    file_type: str
    page_count: int | None = None
    upload_date: datetime
    chunk_count: int
    concept_count: int = 0

    class Config:
        from_attributes = True


class SearchResultItem(BaseModel):
    filename: str
    chunk: str
    score: float
    bm25_score: float | None = None
    semantic_score: float | None = None
    matched_terms: list[str] = []


class SearchResponse(BaseModel):
    results: list[SearchResultItem]


class SourceDetail(BaseModel):
    """Explainable-retrieval summary for one source document: why it was pulled in,
    not just that it was. Built from the raw per-chunk BM25/semantic scores that
    retrieval.py now returns instead of discarding after blending."""

    filename: str
    score: float
    bm25_score: float | None = None
    semantic_score: float | None = None
    matched_terms: list[str] = []


class VideoSuggestion(BaseModel):
    """A suggested YouTube search for supplementary material — we don't call the
    YouTube API (no key required), we ask Gemini for a good title + search query and
    build a real, working YouTube search URL from it server-side."""

    title: str
    search_query: str
    url: str


class ConceptNode(BaseModel):
    id: int
    name: str
    description: str | None = None
    document_id: int
    filename: str | None = None


class ConceptEdge(BaseModel):
    source: int
    target: int
    type: str
    cross_document: bool


class KnowledgeGraphResponse(BaseModel):
    nodes: list[ConceptNode]
    edges: list[ConceptEdge]


class ConceptConnection(BaseModel):
    concept: str
    related_concept: str
    relation_type: str
    source_document: str | None = None
    target_document: str | None = None


class AITestRequest(BaseModel):
    prompt: str = _LONG_TEXT


class AITestResponse(BaseModel):
    answer: str


class LessonPlanRequest(BaseModel):
    topic: str = _TOPIC
    grade: str = _SHORT_TEXT
    duration: int = Field(gt=0, le=300)
    difficulty: str = _SHORT_TEXT
    learning_objective: str = _LONG_TEXT


class LessonFlowStep(BaseModel):
    step: str
    duration_minutes: int
    description: str


class LessonPlanResponse(BaseModel):
    title: str
    learning_objectives: list[str]
    prerequisites: list[str]
    materials: list[str]
    lesson_flow: list[LessonFlowStep]
    key_concepts: list[str]
    assessment: list[str]
    homework: str
    teacher_notes: str
    sources: list[str]
    source_details: list[SourceDetail] = []
    concept_connections: list[ConceptConnection] = []
    video_suggestions: list[VideoSuggestion] = []


class QuizRequest(BaseModel):
    topic: str = _TOPIC
    grade: str = _SHORT_TEXT
    number_of_questions: int = Field(gt=0, le=50)
    difficulty: str = _SHORT_TEXT
    question_types: list[str] = Field(min_length=1)


class QuizQuestion(BaseModel):
    type: str
    question: str
    options: list[str]
    answer: str
    explanation: str
    difficulty: str


class QuizResponse(BaseModel):
    title: str
    questions: list[QuizQuestion]
    sources: list[str]
    source_details: list[SourceDetail] = []


class SimplifyRequest(BaseModel):
    topic: str = _TOPIC
    text: str = _LONG_TEXT
    level: str = _SHORT_TEXT


class SimplifyResponse(BaseModel):
    simple_explanation: str
    analogy: str
    example: str
    key_takeaways: list[str]
    quick_check: str
    sources: list[str]
    source_details: list[SourceDetail] = []
    video_suggestions: list[VideoSuggestion] = []


class ActivityRequest(BaseModel):
    topic: str = _TOPIC
    grade: str = _SHORT_TEXT
    class_size: int = Field(gt=0, le=500)
    duration: int = Field(gt=0, le=300)
    available_materials: list[str] = []


class ActivityResponse(BaseModel):
    title: str
    objective: str
    materials: list[str]
    preparation: list[str]
    steps: list[str]
    teacher_role: str
    student_role: str
    learning_outcome: str
    assessment: str
    sources: list[str]
    source_details: list[SourceDetail] = []


class AdaptRequest(BaseModel):
    content: str = _LONG_TEXT
    instruction: str = _SHORT_TEXT


class AdaptResponse(BaseModel):
    adapted_content: str


class MindMapRequest(BaseModel):
    topic: str = _TOPIC
    grade: str = _SHORT_TEXT
    focus: str | None = None


class MindMapChild(BaseModel):
    title: str
    children: list[str] = []


class MindMapBranch(BaseModel):
    title: str
    color: str
    children: list[MindMapChild]


class MindMapResponse(BaseModel):
    title: str
    central_topic: str
    branches: list[MindMapBranch]
    key_takeaways: list[str]
    sources: list[str]
    source_details: list[SourceDetail] = []


class FlashcardRequest(BaseModel):
    topic: str = _TOPIC
    grade: str = _SHORT_TEXT
    count: int = Field(gt=0, le=100)
    difficulty: str = _SHORT_TEXT


class Flashcard(BaseModel):
    question: str
    answer: str
    hint: str
    difficulty: str


class FlashcardResponse(BaseModel):
    topic: str
    flashcards: list[Flashcard]
    sources: list[str]
    source_details: list[SourceDetail] = []


class HistoryItem(BaseModel):
    id: int
    content_type: str
    topic: str | None = None
    source_document: str | None = None
    created_at: datetime
    content: str


class HistoryResponse(BaseModel):
    items: list[HistoryItem]

