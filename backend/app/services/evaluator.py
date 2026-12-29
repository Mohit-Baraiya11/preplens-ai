import json
import re
import time
from typing import Any

import groq
from fastapi import HTTPException, status
from langchain_groq import ChatGroq
from langchain_core.exceptions import OutputParserException
from pydantic import BaseModel, Field, ValidationError

from app.core.config import get_settings
from app.schemas.api_schemas import EvidenceQuote, MissingSkillItem, StudyPlanItem
from app.services.competency_matrix import get_expected_skills, get_experience_level, get_role


class DimensionData(BaseModel):
    score: int = Field(ge=0, le=100)
    feedback: str


class DimensionsData(BaseModel):
    technical_depth: DimensionData
    problem_solving: DimensionData
    communication: DimensionData
    role_readiness: DimensionData


class EvaluationData(BaseModel):
    overall_score: int = Field(ge=0, le=100)
    summary: str = Field(min_length=1)
    dimensions: DimensionsData
    matched_skills: list[str]
    weak_skills: list[str]
    missing_skills: list[MissingSkillItem]
    evidence_quotes: list[EvidenceQuote]
    strengths: list[str]
    improvements: list[str]
    study_plan: list[StudyPlanItem]


def parse_raw_transcript(raw_text: str) -> list[dict[str, str]]:
    """Turn pasted 'Candidate: ...' lines into interview messages."""
    turns = []
    for line in (raw_text or "").splitlines():
        line = line.strip()
        if not line:
            continue
        match = re.match(r"^(Interviewer|Alex|AI|Assistant|Candidate|User|Me)\s*[:\-]\s*(.+)$", line, re.I)
        if match:
            speaker = match.group(1).lower()
            role = "assistant" if speaker in ("interviewer", "alex", "ai", "assistant") else "user"
            content = match.group(2).strip()
        else:
            role, content = "user", line
        turns.append({"role": role, "content": content})
    return turns


async def evaluate_interview(
    *,
    role_id: str,
    experience_level: str,
    parsed_resume: dict[str, Any] | None,
    transcript: list[dict[str, Any]],
) -> dict[str, Any]:
    """Ask Groq to score the interview and validate its report for the UI."""
    candidate_answers = [
        str(turn.get("content", "")).strip()
        for turn in transcript
        if turn.get("role") == "user" and str(turn.get("content", "")).strip()
    ]
    if not candidate_answers:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Answer at least one interview question before requesting a report.",
        )

    role = get_role(role_id)
    level = get_experience_level(experience_level)
    resume = parsed_resume or {}
    resume_context = {
        "summary": resume.get("summary", ""),
        "skills": resume.get("detected_skills", []),
        "projects": resume.get("projects", []),
    }
    transcript_text = "\n".join(
        f"{'Candidate' if turn.get('role') == 'user' else 'Interviewer'}: {turn.get('content', '')}"
        for turn in transcript
        if str(turn.get("content", "")).strip()
    )

    system_prompt = (
        "You are a technical interviewer evaluating a mock interview. "
        "Score the candidate's answers for the target role and experience level. "
        "Use the resume for context, but award credit only for skills demonstrated in answers. "
        "Give low scores when answers have little evidence. Quote only exact candidate words. "
        "Return one JSON object with these keys: "
        "overall_score (integer 0-100), summary (string), "
        "dimensions (technical_depth, problem_solving, communication, role_readiness; "
        "each has score 0-100 and feedback), "
        "matched_skills (string array), weak_skills (string array), "
        "missing_skills (array of objects with skill, priority, reason, recommendation), "
        "evidence_quotes (array of objects with topic, quote, assessment, impact), "
        "strengths (string array), improvements (string array), "
        "study_plan (array of objects with week as a string like 'Week 1', "
        "focus as a string, and actions as a string array). "
        "Priority must be High, Medium, or Low; impact must be positive or needs_work. "
        "Include every key, using empty arrays when appropriate."
    )
    user_prompt = (
        f"Target role: {role['title']}\n"
        f"Experience level: {level['label']}\n"
        f"Expected skills: {', '.join(get_expected_skills(role_id, experience_level))}\n"
        f"Resume context: {json.dumps(resume_context, ensure_ascii=False)}\n"
        f"Interview transcript:\n{transcript_text[:4200]}"
    )

    report = None
    model_used = ""
    started = time.perf_counter()
    settings = get_settings()
    if settings.groq_configured:
        for model_name in settings.groq_model_list:
            try:
                llm = ChatGroq(
                    model=model_name, api_key=settings.groq_api_key.strip(),
                    temperature=0.2, max_tokens=2400, timeout=25, max_retries=1,
                )
                report = await llm.with_structured_output(
                    EvaluationData, method="json_mode"
                ).ainvoke([("system", system_prompt), ("human", user_prompt)])
                model_used = model_name
                break
            except (groq.APIError, OutputParserException, ValidationError):
                continue

    if report is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Groq could not generate a complete evaluation report. Please try again.",
        )

    data = report.model_dump()
    for key, label in (
        ("technical_depth", "Technical Depth"),
        ("problem_solving", "Problem Solving"),
        ("communication", "Communication"),
        ("role_readiness", "Role Readiness"),
    ):
        data["dimensions"][key]["label"] = label

    score = report.overall_score
    data["readiness_level"] = (
        "Strong Fit" if score >= 85 else
        "Interview Ready" if score >= 70 else
        "Developing" if score >= 52 else "Foundational"
    )
    data["llm_model_used"] = model_used
    data["latency_ms"] = int((time.perf_counter() - started) * 1000)
    return data
