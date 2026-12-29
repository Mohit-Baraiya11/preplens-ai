import asyncio
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock, patch

import httpx

from app.services.beyond_presence import create_managed_agent
from app.services.interview_engine import InterviewPlanData, build_interview_plan, generate_interviewer_reply


def test_interview_plan_calls_groq_directly():
    llm = MagicMock()
    llm.with_structured_output.return_value.ainvoke = AsyncMock(return_value=InterviewPlanData.model_validate({
        "focus_areas": ["FastAPI"],
        "questions": ["How did you design your API?"],
        "difficulty_guidance": "Ask about fundamentals.",
    }))
    settings = SimpleNamespace(groq_configured=True, groq_api_key="test-key", groq_model_list=["test-model"])
    with patch("app.services.interview_engine.get_settings", return_value=settings), patch(
        "app.services.interview_engine.ChatGroq", return_value=llm
    ):
        plan = asyncio.run(build_interview_plan(
            candidate_name="Alex", role_id="backend-python", experience_level="internship",
            parsed_resume={"detected_skills": ["FastAPI"], "projects": ["Task API"]},
        ))

    assert plan["planner_source"] == "test-model"
    assert plan["questions"] == ["How did you design your API?"]
    llm.with_structured_output.assert_called_once_with(InterviewPlanData, method="json_mode")


def test_chat_reply_calls_groq_directly_with_history():
    llm = MagicMock()
    llm.ainvoke = AsyncMock(return_value=SimpleNamespace(content="What did you test?"))
    settings = SimpleNamespace(groq_configured=True, groq_api_key="test-key", groq_model_list=["test-model"])
    with patch("app.services.interview_engine.get_settings", return_value=settings), patch(
        "app.services.interview_engine.ChatGroq", return_value=llm
    ):
        reply, _, _, model = asyncio.run(generate_interviewer_reply(
            system_prompt="Ask about the resume",
            transcript=[
                {"role": "assistant", "content": "Tell me about your API"},
                {"role": "user", "content": "I built it with FastAPI"},
            ],
            planned_questions=["How did you design it?", "How did you test it?"],
        ))

    assert (reply, model) == ("What did you test?", "test-model")
    assert llm.ainvoke.await_args.args[0][:3] == [
        ("system", "Ask about the resume"),
        ("assistant", "Tell me about your API"),
        ("human", "I built it with FastAPI"),
    ]


def test_beyond_presence_retries_with_minimal_payload():
    responses = [
        httpx.Response(422, text="extra fields rejected"),
        httpx.Response(201, json={"id": "agent-123"}),
    ]
    client = MagicMock()
    client.__aenter__ = AsyncMock(return_value=client)
    client.__aexit__ = AsyncMock(return_value=None)
    client.post = AsyncMock(side_effect=responses)
    settings = SimpleNamespace(
        beyond_presence_configured=True,
        bey_base_url="https://api.bey.dev",
        bey_avatar_id="avatar-123",
        bey_api_key="test-key",
    )

    with patch("app.services.beyond_presence.get_settings", return_value=settings), patch(
        "app.services.beyond_presence.httpx.AsyncClient", return_value=client
    ):
        result = asyncio.run(create_managed_agent(name="Interview", system_prompt="Ask questions", greeting="Hello"))

    assert result["agent_id"] == "agent-123"
    assert result["embed_url"] == "https://bey.chat/agent-123"
    assert client.post.await_count == 2
    assert "name" in client.post.await_args_list[0].kwargs["json"]
    assert "name" not in client.post.await_args_list[1].kwargs["json"]
