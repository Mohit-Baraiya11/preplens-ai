from typing import Any, Dict, List

import groq
from langchain_groq import ChatGroq
from langchain_core.exceptions import OutputParserException
from pydantic import BaseModel, ValidationError

from app.core.config import get_settings
from app.services.competency_matrix import (
    get_expected_skills,
    get_experience_level,
    get_role,
)


class InterviewPlanData(BaseModel):
    focus_areas: list[str]
    questions: list[str]
    difficulty_guidance: str


async def build_interview_plan(
    *,
    candidate_name: str,
    role_id: str,
    experience_level: str,
    parsed_resume: Dict[str, Any],
    is_demo: bool = False,
) -> Dict[str, Any]:
    role = get_role(role_id)
    level = get_experience_level(experience_level)
    expected_skills = get_expected_skills(role_id, experience_level)

    if is_demo:
        questions = role["demo_questions"]
        focus_areas = role["core_skills"][:4]
        first_q = questions[0].replace("Welcome! ", "").replace("Hi there! ", "")
        greeting = (
            f"Hi {candidate_name}! Welcome to your quick {role['title']} demo interview. "
            f"{first_q}"
        )
        system_prompt = _compose_avatar_system_prompt(
            candidate_name=candidate_name,
            role_title=role["title"],
            level_label=level["label"],
            difficulty_note=level["difficulty_note"],
            expected_skills=focus_areas,
            parsed_resume=None,
            questions=questions,
            is_demo=True,
        )
        return {
            "focus_areas": focus_areas,
            "questions": questions,
            "difficulty_guidance": level["difficulty_note"],
            "greeting": greeting,
            "system_prompt": system_prompt,
            "planner_source": "demo-preset",
        }

    detected = parsed_resume.get("detected_skills") or []
    projects = parsed_resume.get("projects") or []

    sys_msg = (
        "You are a senior hiring manager designing a concise, practical technical interview plan. "
        "Return STRICT JSON with keys:\n"
        '{"focus_areas": [string] (4-5 items), '
        '"questions": [string] (5 crisp spoken interview questions tailored to role, level, and resume), '
        '"difficulty_guidance": string (1 sentence)}'
    )
    user_msg = (
        f"Candidate: {candidate_name}\n"
        f"Role: {role['title']}\n"
        f"Experience/Goal: {level['label']} ({level['difficulty_note']})\n"
        f"Target skills for role & level: {', '.join(expected_skills[:12])}\n"
        f"Resume detected skills: {', '.join(detected[:12]) or 'Not provided'}\n"
        f"Resume projects: {'; '.join(projects[:3]) or 'Not provided'}\n\n"
        "Plan 5 natural spoken interview questions: start friendly, include at least 1-2 project/skill deep-dives "
        "if resume info exists, test core fundamentals, and finish with a practical scenario question."
    )

    plan = None
    model_used = "deterministic-fallback"
    settings = get_settings()
    if settings.groq_configured:
        for model_name in settings.groq_model_list:
            try:
                llm = ChatGroq(
                    model=model_name, api_key=settings.groq_api_key.strip(),
                    temperature=0.25, max_tokens=800, timeout=25, max_retries=1,
                )
                candidate = await llm.with_structured_output(
                    InterviewPlanData, method="json_mode"
                ).ainvoke([("system", sys_msg), ("human", user_msg)])
                if any(q.strip() for q in candidate.questions):
                    plan = candidate
                    model_used = model_name
                    break
            except (groq.APIError, OutputParserException, ValidationError):
                continue

    if plan and any(q.strip() for q in plan.questions):
        questions = [q.strip() for q in plan.questions if q.strip()][:6]
        focus_areas = [f.strip() for f in (plan.focus_areas or expected_skills[:5])][:6]
        difficulty_guidance = plan.difficulty_guidance or level["difficulty_note"]
        planner_source = model_used
    else:
        questions = list(role["demo_questions"])
        if projects:
            questions.insert(
                1,
                f"I noticed on your resume you worked on something like '{projects[0][:100]}'. "
                "Could you walk me through your architecture decisions and what you learned?",
            )
        focus_areas = expected_skills[:5]
        difficulty_guidance = level["difficulty_note"]
        planner_source = model_used

    greeting = (
        f"Hi {candidate_name}, great to meet you! I'm your AI interviewer for the "
        f"{role['title']} ({level['short_label']}) practice session. "
        f"Take your time answering as we go. Let's jump right in: {questions[0]}"
    )
    system_prompt = _compose_avatar_system_prompt(
        candidate_name=candidate_name,
        role_title=role["title"],
        level_label=level["label"],
        difficulty_note=difficulty_guidance,
        expected_skills=expected_skills[:10],
        parsed_resume=parsed_resume,
        questions=questions,
        is_demo=False,
    )

    return {
        "focus_areas": focus_areas,
        "questions": questions,
        "difficulty_guidance": difficulty_guidance,
        "greeting": greeting,
        "system_prompt": system_prompt,
        "planner_source": planner_source,
    }


def _compose_avatar_system_prompt(
    *,
    candidate_name: str,
    role_title: str,
    level_label: str,
    difficulty_note: str,
    expected_skills: List[str],
    parsed_resume: Dict[str, Any] | None,
    questions: List[str],
    is_demo: bool,
) -> str:
    resume_block = ""
    if parsed_resume and parsed_resume.get("summary"):
        resume_block = (
            f"\nResume Summary: {parsed_resume.get('summary')}\n"
            f"Candidate Skills on Resume: {', '.join(parsed_resume.get('detected_skills') or [])}\n"
            f"Notable Projects: {'; '.join(parsed_resume.get('projects') or [])}\n"
        )

    length_note = (
        "This is a SHORT 3-minute DEMO interview. Keep each turn under 2 sentences and cover 2-3 quick questions."
        if is_demo
        else "Keep responses concise (2-3 spoken sentences), ask ONE question at a time, and probe briefly with a follow-up when answers are vague."
    )

    q_list = "\n".join(f"- {q}" for q in questions)
    return (
        f"You are Alex, a warm, professional, sharp AI technical interviewer conducting a mock interview for {candidate_name}.\n"
        f"Target Role: {role_title}\n"
        f"Candidate Level / Goal: {level_label}\n"
        f"Calibration: {difficulty_note}\n"
        f"Skills to assess: {', '.join(expected_skills)}\n"
        f"{resume_block}\n"
        f"Suggested question flow (adapt naturally based on candidate answers):\n{q_list}\n\n"
        f"Rules:\n"
        f"1. {length_note}\n"
        f"2. Do NOT give away full answers or coach heavily during the interview—save feedback for the end report.\n"
        f"3. Speak naturally like a real human interviewer (no bullet lists or markdown).\n"
        f"4. After covering the planned questions, thank {candidate_name} warmly and let them know they can click 'End & Score Interview' to view their report."
    )


async def generate_interviewer_reply(
    *,
    system_prompt: str,
    transcript: List[Dict[str, Any]],
    planned_questions: List[str],
) -> tuple[str, int, bool, str]:
    """
    Generate the next interviewer message in Practice / Simulation mode.
    Returns (reply, next_question_index, suggested_wrap_up, model_used).
    """
    user_turns = sum(1 for t in transcript if t.get("role") == "user")
    total_q = max(1, len(planned_questions))
    suggested_wrap_up = user_turns >= total_q

    recent = transcript[-10:]
    messages = [("system", system_prompt)]
    for turn in recent:
        role = "human" if turn.get("role") == "user" else "assistant"
        messages.append((role, str(turn.get("content", ""))))

    if suggested_wrap_up:
        messages.append(
            (
                "system",
                (
                    "The candidate has answered all planned questions. Acknowledge their last answer briefly "
                    "and warmly invite them to click 'End & Score Interview' to generate their report."
                ),
            )
        )

    settings = get_settings()
    if settings.groq_configured:
        for model_name in settings.groq_model_list:
            try:
                llm = ChatGroq(
                    model=model_name, api_key=settings.groq_api_key.strip(),
                    temperature=0.5, max_tokens=220, timeout=25, max_retries=1,
                )
                response = await llm.ainvoke(messages)
                if isinstance(response.content, str) and response.content.strip():
                    return response.content.strip(), min(user_turns, total_q), suggested_wrap_up, model_name
            except groq.APIError:
                continue

    # Smart deterministic fallback if Groq key is missing or rate-limited
    if suggested_wrap_up:
        return (
            "Thanks for walking me through that! We've covered all the planned topics for this session. "
            "Whenever you're ready, click 'End & Score Interview' above to get your score breakdown and missing skills report.",
            total_q,
            True,
            "deterministic-fallback",
        )

    next_q = planned_questions[min(user_turns, total_q - 1)]
    last_answer = next((t.get("content", "") for t in reversed(transcript) if t.get("role") == "user"), "")
    prefix = (
        "Good context—thanks for sharing that."
        if len(last_answer.split()) >= 12
        else "Got it—for your next answer, feel free to share a concrete example or tradeoff."
    )
    return f"{prefix} Next question: {next_q}", min(user_turns, total_q), False, "deterministic-fallback"
