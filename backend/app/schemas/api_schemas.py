from datetime import datetime
from typing import Any, Dict, List, Optional

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator


class RegisterRequest(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=120)
    email: EmailStr
    password: str = Field(..., min_length=6, max_length=128)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=1, max_length=128)


class UpdateProfileRequest(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=120)
    email: EmailStr
    default_role_id: Optional[str] = Field(default=None, max_length=64)
    default_experience_level: Optional[str] = Field(default=None, max_length=40)


class UserResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    full_name: str
    email: EmailStr
    default_role_id: Optional[str] = None
    default_experience_level: Optional[str] = None
    has_saved_resume: bool = False
    saved_resume_filename: Optional[str] = None
    saved_resume_parsed: Optional[Dict[str, Any]] = None
    saved_resume_updated_at: Optional[datetime] = None
    created_at: datetime


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse


class TranscriptTurn(BaseModel):
    role: str  # "assistant" | "user"
    content: str
    timestamp: Optional[str] = None


class ChatTurnRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=4000)


class ChatTurnResponse(BaseModel):
    reply: str
    transcript: List[Dict[str, Any]]
    question_index: int
    total_questions: int
    suggested_wrap_up: bool = False
    model_used: str = "fallback"


class CompleteInterviewRequest(BaseModel):
    duration_seconds: int = Field(default=0, ge=0, le=7200)
    transcript: Optional[List[TranscriptTurn]] = None
    raw_transcript_text: Optional[str] = Field(default=None, max_length=50000)


class MissingSkillItem(BaseModel):
    skill: str
    priority: str  # "High" | "Medium" | "Low"
    reason: str
    recommendation: str


class EvidenceQuote(BaseModel):
    topic: str
    quote: str
    assessment: str
    impact: str  # "positive" | "needs_work"


class StudyPlanItem(BaseModel):
    week: str
    focus: str
    actions: List[str]

    @field_validator("week", mode="before")
    @classmethod
    def format_week(cls, value):
        return f"Week {value}" if isinstance(value, int) else value


class EvaluationReportResponse(BaseModel):
    id: str
    interview_id: str
    is_demo_preview: bool = False
    overall_score: int
    readiness_level: str
    summary: str
    dimensions: Dict[str, Any] = {}
    matched_skills: List[str] = []
    weak_skills: List[str] = []
    missing_skills: List[Dict[str, Any]] = []
    evidence_quotes: List[Dict[str, Any]] = []
    strengths: List[str] = []
    improvements: List[str] = []
    study_plan: List[Dict[str, Any]] = []
    llm_model_used: str = ""
    latency_ms: int = 0
    created_at: datetime


class InterviewSummaryItem(BaseModel):
    id: str
    candidate_name: str
    role_id: str
    role_title: str
    experience_level: str
    status: str
    mode: str
    is_demo: bool
    duration_seconds: int
    overall_score: Optional[int] = None
    readiness_level: Optional[str] = None
    missing_skills_count: int = 0
    created_at: datetime
    completed_at: Optional[datetime] = None


class InterviewDetailResponse(BaseModel):
    id: str
    candidate_name: str
    role_id: str
    role_title: str
    experience_level: str
    experience_label: str
    is_demo: bool
    status: str
    mode: str
    mode_notice: Optional[str] = None
    resume_filename: Optional[str] = None
    parsed_resume: Optional[Dict[str, Any]] = None
    interview_plan: Dict[str, Any] = {}
    greeting: str = ""
    bey_agent_id: Optional[str] = None
    bey_embed_url: Optional[str] = None
    duration_seconds: int = 0
    max_duration_seconds: int = 900
    transcript: List[Dict[str, Any]] = []
    created_at: datetime
    completed_at: Optional[datetime] = None
    report: Optional[EvaluationReportResponse] = None
