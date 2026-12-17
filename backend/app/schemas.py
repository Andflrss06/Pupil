from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, Field


class TraitOptionOut(BaseModel):
    """Public trait option returned by GET /api/traits (never includes prompt fragments)."""

    id: str
    label: str
    conflicts: list[str]
    featured: bool = False


class TraitCategoryOut(BaseModel):
    """Trait category with selection bounds and translated options."""

    id: str
    label: str
    min: int
    max: int
    options: list[TraitOptionOut]


class TraitsResponse(BaseModel):
    """Response shape for GET /api/traits."""

    categories: list[TraitCategoryOut]
    max_total: int


class MaterialUploadOut(BaseModel):
    """Response body for POST /api/materials."""

    id: UUID
    filename: str
    kind: str
    status: str
    char_count: int
    error_code: str | None = None


class TranscribeOut(BaseModel):
    """Response body for POST /api/transcribe."""

    text: str


class SessionMaterialOut(BaseModel):
    """Public material summary attached to a session (never exposes raw text)."""

    id: UUID
    filename: str
    kind: str
    used: bool


class MaterialDigestLLMOut(BaseModel):
    """Structured JSON digest returned by Gemini for topic-filtered study materials."""

    relevant: bool
    relevant_file_ids: list[str] = Field(default_factory=list)
    key_concepts: list[str] = Field(default_factory=list)
    notes: str = ""


class SessionCreate(BaseModel):
    """Request body for POST /api/sessions."""

    topic_title: str = Field(min_length=2, max_length=120)
    source_text: str | None = None
    language: str = "en"
    trait_ids: list[str]
    material_ids: list[UUID] = Field(default_factory=list)


class SessionCreateOut(BaseModel):
    """Response body for POST /api/sessions and POST /api/sessions/{id}/restart."""

    id: UUID
    device_id: UUID
    topic_title: str
    source_text: str | None
    source_kind: str
    language: str
    trait_ids: list[str]
    status: str
    turn_count: int
    created_at: datetime
    finished_at: datetime | None
    first_message: str
    materials: list[SessionMaterialOut] = Field(default_factory=list)
    materials_ignored: int = 0


class MessageCreate(BaseModel):
    """Request body for POST /api/sessions/{id}/messages."""

    content: str = Field(min_length=1)


class FinishRequest(BaseModel):
    """Optional body for POST /api/sessions/{id}/finish.

    ``language`` is the language the user has chosen in the UI when finishing;
    feedback text is generated in it. Omit it to fall back to the session language.
    """

    language: str | None = None


class EvaluationTranslateRequest(BaseModel):
    """Request body for POST /api/sessions/{id}/evaluation/translate."""

    language: str


class MessageReplyOut(BaseModel):
    """Response body for POST /api/sessions/{id}/messages (the student's reply)."""

    id: UUID
    session_id: UUID
    role: str
    content: str
    created_at: datetime
    turn_count: int


class MessageOut(BaseModel):
    """Serialized message inside GET /api/sessions/{id}."""

    id: UUID
    session_id: UUID
    role: str
    content: str
    created_at: datetime


class EvaluationLLMOut(BaseModel):
    """Structured JSON schema requested from Gemini and validated with Pydantic."""

    score_total: int = Field(ge=0, le=100)
    score_clarity: int = Field(ge=0, le=100)
    score_accuracy: int = Field(ge=0, le=100)
    score_analogies: int = Field(ge=0, le=100)
    score_adaptation: int = Field(ge=0, le=100)
    strengths: list[str]
    gaps: list[str]
    summary: str
    suggested_next: str | None = None


class EvaluationTextLLMOut(BaseModel):
    """Translated prose fields only; scores stay unchanged on the Evaluation row."""

    strengths: list[str]
    gaps: list[str]
    summary: str
    suggested_next: str | None = None


class EvaluationOut(BaseModel):
    """Public evaluation response returned by finish and session detail."""

    id: UUID
    session_id: UUID
    score_total: int
    score_clarity: int
    score_accuracy: int
    score_analogies: int
    score_adaptation: int
    strengths: list[str]
    gaps: list[str]
    summary: str
    suggested_next: str | None
    created_at: datetime
    evaluated_with_fallback: bool = False
    language: str = "en"


class SessionListItemOut(BaseModel):
    """Summary item returned by GET /api/sessions."""

    id: UUID
    device_id: UUID
    topic_title: str
    source_kind: str
    language: str
    trait_ids: list[str]
    status: str
    turn_count: int
    created_at: datetime
    finished_at: datetime | None
    score_total: int | None = None
    materials_count: int = 0


class SessionDetailOut(BaseModel):
    """Full session with messages and optional evaluation for GET /api/sessions/{id}."""

    id: UUID
    device_id: UUID
    topic_title: str
    source_text: str | None
    source_kind: str
    language: str
    trait_ids: list[str]
    status: str
    turn_count: int
    created_at: datetime
    finished_at: datetime | None
    messages: list[MessageOut]
    evaluation: EvaluationOut | None = None
    materials: list[SessionMaterialOut] = Field(default_factory=list)


class ScoreOverTimeItem(BaseModel):
    """Single data point in GET /api/progress score_over_time."""

    date: str
    score: int
    topic: str


class RecurringGapItem(BaseModel):
    """Aggregated knowledge gap count in GET /api/progress."""

    gap: str
    count: int


class WeakTopicItem(BaseModel):
    """Topic average score in GET /api/progress weak_topics."""

    topic: str
    avg_score: int


class ProgressResponse(BaseModel):
    """Response shape for GET /api/progress (CONTEXT.md section 7)."""

    sessions_count: int
    average_score: int
    score_over_time: list[ScoreOverTimeItem]
    recurring_gaps: list[RecurringGapItem]
    score_by_trait_category: dict[str, dict[str, int]]
    weak_topics: list[WeakTopicItem]
    open_exam_errors: int
