import uuid
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from sqlalchemy import Boolean, DateTime, ForeignKey, Integer, JSON, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


def _uuid() -> str:
    return str(uuid.uuid4())


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    full_name: Mapped[str] = mapped_column(String(120), nullable=False)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True, nullable=False)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)

    # Saved interview defaults & reusable resume (in-memory parsed, zero disk files)
    default_role_id: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    default_experience_level: Mapped[Optional[str]] = mapped_column(String(40), nullable=True)
    saved_resume_filename: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    saved_resume_text: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    saved_resume_parsed_json: Mapped[Optional[Dict[str, Any]]] = mapped_column(JSON, nullable=True)
    saved_resume_updated_at: Mapped[Optional[datetime]] = mapped_column(
        DateTime(timezone=True), nullable=True
    )

    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)

    interviews: Mapped[List["InterviewSession"]] = relationship(
        "InterviewSession", back_populates="user", cascade="all, delete-orphan"
    )


class InterviewSession(Base):
    __tablename__ = "interviews"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    user_id: Mapped[Optional[str]] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=True, index=True
    )
    is_demo: Mapped[bool] = mapped_column(Boolean, default=False, index=True)
    candidate_name: Mapped[str] = mapped_column(String(120), nullable=False)
    role_id: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    role_title: Mapped[str] = mapped_column(String(120), nullable=False)
    experience_level: Mapped[str] = mapped_column(String(40), nullable=False)

    # In-memory parsed resume text & structured summary (no disk files required)
    resume_filename: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    resume_text: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    parsed_resume_json: Mapped[Optional[Dict[str, Any]]] = mapped_column(JSON, nullable=True)

    interview_plan_json: Mapped[Dict[str, Any]] = mapped_column(JSON, default=dict)
    system_prompt: Mapped[str] = mapped_column(Text, default="")
    greeting: Mapped[str] = mapped_column(Text, default="")

    mode: Mapped[str] = mapped_column(String(40), default="simulation")  # beyond_presence | simulation
    mode_notice: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    bey_agent_id: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)
    bey_conversation_id: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)
    bey_embed_url: Mapped[Optional[str]] = mapped_column(String(512), nullable=True)

    status: Mapped[str] = mapped_column(String(32), default="in_progress")  # in_progress | completed
    duration_seconds: Mapped[int] = mapped_column(Integer, default=0)
    max_duration_seconds: Mapped[int] = mapped_column(Integer, default=900)
    transcript_json: Mapped[List[Dict[str, Any]]] = mapped_column(JSON, default=list)

    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, index=True)
    completed_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)

    user: Mapped[Optional["User"]] = relationship("User", back_populates="interviews")
    report: Mapped[Optional["EvaluationReport"]] = relationship(
        "EvaluationReport",
        back_populates="interview",
        uselist=False,
        cascade="all, delete-orphan",
    )


class EvaluationReport(Base):
    __tablename__ = "evaluation_reports"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    interview_id: Mapped[str] = mapped_column(
        String(36),
        ForeignKey("interviews.id", ondelete="CASCADE"),
        unique=True,
        nullable=False,
        index=True,
    )
    user_id: Mapped[Optional[str]] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=True, index=True
    )

    overall_score: Mapped[int] = mapped_column(Integer, nullable=False)
    readiness_level: Mapped[str] = mapped_column(String(64), nullable=False)
    summary: Mapped[str] = mapped_column(Text, default="")

    dimensions_json: Mapped[Dict[str, Any]] = mapped_column(JSON, default=dict)
    matched_skills_json: Mapped[List[str]] = mapped_column(JSON, default=list)
    weak_skills_json: Mapped[List[str]] = mapped_column(JSON, default=list)
    missing_skills_json: Mapped[List[Dict[str, Any]]] = mapped_column(JSON, default=list)
    evidence_quotes_json: Mapped[List[Dict[str, Any]]] = mapped_column(JSON, default=list)
    strengths_json: Mapped[List[str]] = mapped_column(JSON, default=list)
    improvements_json: Mapped[List[str]] = mapped_column(JSON, default=list)
    study_plan_json: Mapped[List[Dict[str, Any]]] = mapped_column(JSON, default=list)

    llm_model_used: Mapped[str] = mapped_column(String(120), nullable=False)
    latency_ms: Mapped[int] = mapped_column(Integer, default=0)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)

    interview: Mapped["InterviewSession"] = relationship("InterviewSession", back_populates="report")
