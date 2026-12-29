import time
from collections import defaultdict
from datetime import datetime, timezone
from typing import Dict, List, Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, Request, UploadFile, status
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.database import get_db
from app.core.security import get_current_user, get_optional_user
from app.models.db_models import EvaluationReport, InterviewSession, User
from app.schemas.api_schemas import (
    ChatTurnRequest,
    ChatTurnResponse,
    CompleteInterviewRequest,
    EvaluationReportResponse,
    InterviewDetailResponse,
    InterviewSummaryItem,
)
from app.services.beyond_presence import (
    create_managed_agent,
    fetch_latest_transcript_for_agent,
)
from app.services.competency_matrix import get_experience_level, get_role
from app.services.evaluator import evaluate_interview, parse_raw_transcript
from app.services.interview_engine import build_interview_plan, generate_interviewer_reply
from app.services.resume_parser import parse_resume_profile, read_and_extract_resume

router = APIRouter(prefix="/api/interviews", tags=["interviews"])

# Lightweight in-memory demo rate limiter (protects Beyond Presence credits on public demo)
_demo_hits: Dict[str, List[float]] = defaultdict(list)


def _check_demo_rate_limit(request: Request) -> None:
    settings = get_settings()
    limit = settings.demo_rate_limit_per_hour
    if limit <= 0:
        return
    ip = (
        request.headers.get("x-forwarded-for", "").split(",")[0].strip()
        or (request.client.host if request.client else "unknown")
    )
    now = time.time()
    window = 3600.0
    _demo_hits[ip] = [ts for ts in _demo_hits[ip] if now - ts < window]
    if len(_demo_hits[ip]) >= limit:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Demo interview limit reached for this hour. Sign in for unlimited full interviews with resume analysis!",
        )
    _demo_hits[ip].append(now)


def _serialize_report(report: EvaluationReport, is_demo_preview: bool) -> EvaluationReportResponse:
    if is_demo_preview:
        return EvaluationReportResponse(
            id=report.id,
            interview_id=report.interview_id,
            is_demo_preview=True,
            overall_score=report.overall_score,
            readiness_level=report.readiness_level,
            summary="Sign in or create a free account to unlock your full rubric breakdown, missing skills matrix, exact transcript evidence, study plan, and attempt history.",
            dimensions={},
            matched_skills=report.matched_skills_json[:2] if report.matched_skills_json else [],
            weak_skills=[],
            missing_skills=[],
            evidence_quotes=[],
            strengths=[],
            improvements=[],
            study_plan=[],
            llm_model_used=report.llm_model_used,
            latency_ms=report.latency_ms,
            created_at=report.created_at,
        )

    return EvaluationReportResponse(
        id=report.id,
        interview_id=report.interview_id,
        is_demo_preview=False,
        overall_score=report.overall_score,
        readiness_level=report.readiness_level,
        summary=report.summary,
        dimensions=report.dimensions_json or {},
        matched_skills=report.matched_skills_json or [],
        weak_skills=report.weak_skills_json or [],
        missing_skills=report.missing_skills_json or [],
        evidence_quotes=report.evidence_quotes_json or [],
        strengths=report.strengths_json or [],
        improvements=report.improvements_json or [],
        study_plan=report.study_plan_json or [],
        llm_model_used=report.llm_model_used,
        latency_ms=report.latency_ms,
        created_at=report.created_at,
    )


def _serialize_interview(session: InterviewSession, *, include_full_report: bool = False) -> InterviewDetailResponse:
    level = get_experience_level(session.experience_level)
    report_obj = None
    if session.report:
        is_preview = session.is_demo and not include_full_report
        report_obj = _serialize_report(session.report, is_demo_preview=is_preview)

    return InterviewDetailResponse(
        id=session.id,
        candidate_name=session.candidate_name,
        role_id=session.role_id,
        role_title=session.role_title,
        experience_level=session.experience_level,
        experience_label=level["label"],
        is_demo=session.is_demo,
        status=session.status,
        mode=session.mode,
        mode_notice=session.mode_notice,
        resume_filename=session.resume_filename,
        parsed_resume=session.parsed_resume_json,
        interview_plan=session.interview_plan_json or {},
        greeting=session.greeting,
        bey_agent_id=session.bey_agent_id,
        bey_embed_url=session.bey_embed_url,
        duration_seconds=session.duration_seconds,
        max_duration_seconds=session.max_duration_seconds,
        transcript=session.transcript_json or [],
        created_at=session.created_at,
        completed_at=session.completed_at,
        report=report_obj,
    )


async def _create_session(
    *,
    db: Session,
    user: Optional[User],
    candidate_name: str,
    role_id: str,
    experience_level: str,
    resume_filename: Optional[str],
    resume_text: str,
    preparsed_resume: Optional[Dict] = None,
    interview_mode: str,
    is_demo: bool,
) -> InterviewSession:
    settings = get_settings()
    role = get_role(role_id)
    level = get_experience_level(experience_level)
    clean_name = candidate_name.strip()[:120]
    if len(clean_name) < 2:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Please enter your name (at least 2 characters).",
        )

    if preparsed_resume and resume_text:
        parsed_resume = preparsed_resume
    elif resume_text:
        parsed_resume = await parse_resume_profile(resume_text, role["id"], level["id"])
    else:
        parsed_resume = {
            "summary": "Quick demo session." if is_demo else "No resume uploaded; questions tailored to role and level.",
            "detected_skills": [],
            "projects": [],
            "education": "",
            "parser_source": "none",
        }

    plan = await build_interview_plan(
        candidate_name=clean_name,
        role_id=role["id"],
        experience_level=level["id"],
        parsed_resume=parsed_resume,
        is_demo=is_demo,
    )

    max_seconds = settings.demo_max_seconds if is_demo else settings.full_interview_max_seconds
    requested = (interview_mode or "auto").lower()

    actual_mode = "simulation"
    mode_notice: Optional[str] = None
    bey_agent_id: Optional[str] = None
    bey_embed_url: Optional[str] = None

    should_try_bey = requested in ("auto", "beyond_presence")
    if should_try_bey:
        if settings.beyond_presence_configured:
            bey_res = await create_managed_agent(
                name=f"PrepLens - {role['title']} ({clean_name})",
                system_prompt=plan["system_prompt"],
                greeting=plan["greeting"],
                max_session_length_minutes=max(1, max_seconds // 60),
            )
            if bey_res["ok"]:
                actual_mode = "beyond_presence"
                bey_agent_id = bey_res["agent_id"]
                bey_embed_url = bey_res["embed_url"]
            else:
                actual_mode = "simulation"
                mode_notice = (
                    f"Beyond Presence could not start a live avatar session ({bey_res['error']}). "
                    "Switched automatically to Interactive Voice/Text Practice Mode so you can keep interviewing."
                )
        else:
            actual_mode = "simulation"
            if requested == "beyond_presence":
                mode_notice = (
                    "Beyond Presence API key/Avatar ID isn't configured yet in backend/.env. "
                    "Running Interactive Voice/Text Practice Mode (powered by Groq when configured)."
                )
            else:
                mode_notice = (
                    "Running Interactive Practice Mode (add BEY_API_KEY and BEY_AVATAR_ID in backend/.env "
                    "to switch automatically to the Beyond Presence live video avatar)."
                )

    initial_transcript = [
        {
            "role": "assistant",
            "content": plan["greeting"],
            "timestamp": datetime.now(timezone.utc).isoformat(),
        }
    ]

    session = InterviewSession(
        user_id=user.id if user else None,
        is_demo=is_demo,
        candidate_name=clean_name,
        role_id=role["id"],
        role_title=role["title"],
        experience_level=level["id"],
        resume_filename=resume_filename,
        resume_text=resume_text or None,
        parsed_resume_json=parsed_resume,
        interview_plan_json={
            "focus_areas": plan["focus_areas"],
            "questions": plan["questions"],
            "difficulty_guidance": plan["difficulty_guidance"],
            "planner_source": plan["planner_source"],
        },
        system_prompt=plan["system_prompt"],
        greeting=plan["greeting"],
        mode=actual_mode,
        mode_notice=mode_notice,
        bey_agent_id=bey_agent_id,
        bey_embed_url=bey_embed_url,
        status="in_progress",
        max_duration_seconds=max_seconds,
        transcript_json=initial_transcript,
    )
    db.add(session)
    db.commit()
    db.refresh(session)
    return session


@router.post("/demo", response_model=InterviewDetailResponse, status_code=status.HTTP_201_CREATED)
async def create_demo_interview(
    request: Request,
    candidate_name: str = Form(...),
    role_id: str = Form("genai-engineer"),
    experience_level: str = Form("beginner"),
    interview_mode: str = Form("auto"),
    resume: Optional[UploadFile] = File(None),
    db: Session = Depends(get_db),
):
    """Unauthenticated 3-minute demo interview (rate-limited, optional resume upload)."""
    _check_demo_rate_limit(request)
    resume_filename: Optional[str] = None
    resume_text = ""
    if resume and resume.filename:
        resume_filename, resume_text = await read_and_extract_resume(resume)

    session = await _create_session(
        db=db,
        user=None,
        candidate_name=candidate_name,
        role_id=role_id,
        experience_level=experience_level,
        resume_filename=resume_filename,
        resume_text=resume_text,
        interview_mode=interview_mode,
        is_demo=True,
    )
    return _serialize_interview(session)


@router.post("/setup", response_model=InterviewDetailResponse, status_code=status.HTTP_201_CREATED)
async def create_full_interview(
    candidate_name: str = Form(...),
    role_id: str = Form("genai-engineer"),
    experience_level: str = Form("internship"),
    interview_mode: str = Form("auto"),
    use_saved_resume: bool = Form(True),
    save_to_profile: bool = Form(True),
    resume: Optional[UploadFile] = File(None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Authenticated interview with automatic saved-profile & resume reuse.
    Uploading a new file replaces the user's saved resume (when save_to_profile=True).
    """
    role = get_role(role_id)
    level = get_experience_level(experience_level)

    resume_filename: Optional[str] = None
    resume_text = ""
    preparsed_resume: Optional[Dict] = None
    uploaded_new = False

    if resume and resume.filename:
        resume_filename, resume_text = await read_and_extract_resume(resume)
        preparsed_resume = await parse_resume_profile(resume_text, role["id"], level["id"])
        uploaded_new = True
    elif use_saved_resume and current_user.saved_resume_text:
        resume_filename = current_user.saved_resume_filename
        resume_text = current_user.saved_resume_text
        preparsed_resume = current_user.saved_resume_parsed_json
        if not preparsed_resume or preparsed_resume.get("parser_source") in (
            None, "", "none", "deterministic-fallback", "fallback-no-key", "fallback-error"
        ):
            preparsed_resume = await parse_resume_profile(resume_text, role["id"], level["id"])
            if save_to_profile:
                current_user.saved_resume_parsed_json = preparsed_resume

    if save_to_profile:
        current_user.default_role_id = role["id"]
        current_user.default_experience_level = level["id"]
        clean_name = candidate_name.strip()[:120]
        if len(clean_name) >= 2:
            current_user.full_name = clean_name
        if uploaded_new:
            current_user.saved_resume_filename = resume_filename
            current_user.saved_resume_text = resume_text
            current_user.saved_resume_parsed_json = preparsed_resume
            current_user.saved_resume_updated_at = datetime.now(timezone.utc)
        db.commit()
        db.refresh(current_user)

    session = await _create_session(
        db=db,
        user=current_user,
        candidate_name=candidate_name,
        role_id=role["id"],
        experience_level=level["id"],
        resume_filename=resume_filename,
        resume_text=resume_text,
        preparsed_resume=preparsed_resume,
        interview_mode=interview_mode,
        is_demo=False,
    )
    return _serialize_interview(session, include_full_report=True)


@router.get("", response_model=List[InterviewSummaryItem])
def list_my_interviews(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    sessions = (
        db.query(InterviewSession)
        .filter(InterviewSession.user_id == current_user.id)
        .order_by(InterviewSession.created_at.desc())
        .limit(100)
        .all()
    )
    return [
        InterviewSummaryItem(
            id=s.id,
            candidate_name=s.candidate_name,
            role_id=s.role_id,
            role_title=s.role_title,
            experience_level=s.experience_level,
            status=s.status,
            mode=s.mode,
            is_demo=s.is_demo,
            duration_seconds=s.duration_seconds,
            overall_score=s.report.overall_score if s.report else None,
            readiness_level=s.report.readiness_level if s.report else None,
            missing_skills_count=len(s.report.missing_skills_json or []) if s.report else 0,
            created_at=s.created_at,
            completed_at=s.completed_at,
        )
        for s in sessions
    ]


def _get_authorized_session(
    interview_id: str,
    db: Session,
    user: Optional[User],
) -> InterviewSession:
    session = db.query(InterviewSession).filter(InterviewSession.id == interview_id).first()
    if not session:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Interview session not found.")
    if not session.is_demo:
        if not user or session.user_id != user.id:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="You do not have access to this interview.")
    return session


@router.get("/{interview_id}", response_model=InterviewDetailResponse)
def get_interview(
    interview_id: str,
    user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    session = _get_authorized_session(interview_id, db, user)
    include_full = bool(user) and not session.is_demo
    return _serialize_interview(session, include_full_report=include_full)


@router.post("/{interview_id}/chat", response_model=ChatTurnResponse)
async def send_chat_turn(
    interview_id: str,
    payload: ChatTurnRequest,
    user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    session = _get_authorized_session(interview_id, db, user)
    if session.status == "completed":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This interview is already completed.",
        )

    transcript = list(session.transcript_json or [])
    transcript.append(
        {
            "role": "user",
            "content": payload.message.strip(),
            "timestamp": datetime.now(timezone.utc).isoformat(),
        }
    )

    planned_questions = (session.interview_plan_json or {}).get("questions") or []
    reply, q_idx, wrap_up, model_used = await generate_interviewer_reply(
        system_prompt=session.system_prompt,
        transcript=transcript,
        planned_questions=planned_questions,
    )

    transcript.append(
        {
            "role": "assistant",
            "content": reply,
            "timestamp": datetime.now(timezone.utc).isoformat(),
        }
    )
    session.transcript_json = transcript
    db.commit()

    return ChatTurnResponse(
        reply=reply,
        transcript=transcript,
        question_index=q_idx,
        total_questions=max(1, len(planned_questions)),
        suggested_wrap_up=wrap_up,
        model_used=model_used,
    )


@router.post("/{interview_id}/complete", response_model=EvaluationReportResponse)
async def complete_interview(
    interview_id: str,
    payload: CompleteInterviewRequest,
    user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    session = _get_authorized_session(interview_id, db, user)

    if session.report:
        return _serialize_report(session.report, is_demo_preview=session.is_demo)

    transcript = list(session.transcript_json or [])

    # Prefer explicit client transcript or raw pasted text if provided
    if payload.transcript:
        transcript = [t.model_dump() for t in payload.transcript if t.content.strip()]
    elif payload.raw_transcript_text and payload.raw_transcript_text.strip():
        parsed_raw = parse_raw_transcript(payload.raw_transcript_text)
        if parsed_raw:
            transcript = parsed_raw

    # If using Beyond Presence live avatar and no user turns yet, attempt API transcript sync
    user_turn_count = sum(1 for t in transcript if t.get("role") == "user")
    if session.mode == "beyond_presence" and session.bey_agent_id and user_turn_count == 0:
        conv_id, bey_transcript = await fetch_latest_transcript_for_agent(session.bey_agent_id)
        if conv_id:
            session.bey_conversation_id = conv_id
        if bey_transcript:
            transcript = bey_transcript

    eval_data = await evaluate_interview(
        role_id=session.role_id,
        experience_level=session.experience_level,
        parsed_resume=session.parsed_resume_json,
        transcript=transcript,
    )

    session.transcript_json = transcript
    session.duration_seconds = min(payload.duration_seconds, session.max_duration_seconds + 300)
    session.status = "completed"
    session.completed_at = datetime.now(timezone.utc)

    report = EvaluationReport(
        interview_id=session.id,
        user_id=session.user_id,
        overall_score=eval_data["overall_score"],
        readiness_level=eval_data["readiness_level"],
        summary=eval_data["summary"],
        dimensions_json=eval_data["dimensions"],
        matched_skills_json=eval_data["matched_skills"],
        weak_skills_json=eval_data["weak_skills"],
        missing_skills_json=eval_data["missing_skills"],
        evidence_quotes_json=eval_data["evidence_quotes"],
        strengths_json=eval_data["strengths"],
        improvements_json=eval_data["improvements"],
        study_plan_json=eval_data["study_plan"],
        llm_model_used=eval_data["llm_model_used"],
        latency_ms=eval_data["latency_ms"],
    )
    db.add(report)
    db.commit()
    db.refresh(report)

    return _serialize_report(report, is_demo_preview=session.is_demo)


@router.delete("/{interview_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_interview(
    interview_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    session = _get_authorized_session(interview_id, db, current_user)
    db.delete(session)
    db.commit()
    return None
