import asyncio
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from fastapi import HTTPException
from langchain_core.exceptions import OutputParserException

from app.services.evaluator import EvaluationData, evaluate_interview


REPORT = {
    "overall_score": 76,
    "summary": "Clear explanation with room for deeper tradeoffs.",
    "dimensions": {
        "technical_depth": {"score": 75, "feedback": "Good API detail."},
        "problem_solving": {"score": 78, "feedback": "Explained the approach."},
        "communication": {"score": 80, "feedback": "Clear answer."},
        "role_readiness": {"score": 70, "feedback": "Needs more practice."},
    },
    "matched_skills": ["FastAPI"],
    "weak_skills": [],
    "missing_skills": [{
        "skill": "Testing", "priority": "Medium", "reason": "Not discussed",
        "recommendation": "Add tests to a project",
    }],
    "evidence_quotes": [{
        "topic": "API design", "quote": "I built an API", "assessment": "Relevant example",
        "impact": "positive",
    }],
    "strengths": ["Explained an API project"],
    "improvements": ["Discuss testing"],
    "study_plan": [{"week": "Week 1", "focus": "Testing", "actions": ["Write API tests"]}],
}


def test_evaluator_sends_resume_and_transcript_to_groq():
    llm = MagicMock()
    llm.with_structured_output.return_value.ainvoke = AsyncMock(
        return_value=EvaluationData.model_validate(REPORT)
    )
    settings = SimpleNamespace(groq_configured=True, groq_api_key="test-key", groq_model_list=["openai/gpt-oss-20b"])
    with patch("app.services.evaluator.get_settings", return_value=settings), patch(
        "app.services.evaluator.ChatGroq", return_value=llm
    ):
        result = asyncio.run(evaluate_interview(
            role_id="backend-python",
            experience_level="internship",
            parsed_resume={"summary": "Built an API", "detected_skills": ["FastAPI"]},
            transcript=[{"role": "user", "content": "I built an API"}],
        ))

    prompt = llm.with_structured_output.return_value.ainvoke.await_args.args[0][1][1]
    assert "I built an API" in prompt
    assert "FastAPI" in prompt
    assert result["overall_score"] == 76
    assert result["readiness_level"] == "Interview Ready"
    assert result["dimensions"]["technical_depth"]["label"] == "Technical Depth"
    assert result["llm_model_used"] == "openai/gpt-oss-20b"


def test_evaluator_rejects_unusable_groq_report():
    llm = MagicMock()
    llm.with_structured_output.return_value.ainvoke = AsyncMock(
        side_effect=OutputParserException("Incomplete report")
    )
    settings = SimpleNamespace(groq_configured=True, groq_api_key="test-key", groq_model_list=["test-model"])
    with patch("app.services.evaluator.get_settings", return_value=settings), patch(
        "app.services.evaluator.ChatGroq", return_value=llm
    ):
        with pytest.raises(HTTPException) as error:
            asyncio.run(evaluate_interview(
                role_id="backend-python",
                experience_level="internship",
                parsed_resume=None,
                transcript=[{"role": "user", "content": "I built an API"}],
            ))
    assert error.value.status_code == 503


def test_evaluator_accepts_numeric_study_plan_weeks():
    response = {**REPORT, "study_plan": [{"week": 1, "focus": "Testing", "actions": ["Write tests"]}]}
    llm = MagicMock()
    llm.with_structured_output.return_value.ainvoke = AsyncMock(
        return_value=EvaluationData.model_validate(response)
    )
    settings = SimpleNamespace(groq_configured=True, groq_api_key="test-key", groq_model_list=["test-model"])
    with patch("app.services.evaluator.get_settings", return_value=settings), patch(
        "app.services.evaluator.ChatGroq", return_value=llm
    ):
        result = asyncio.run(evaluate_interview(
            role_id="backend-python",
            experience_level="internship",
            parsed_resume=None,
            transcript=[{"role": "user", "content": "I built an API"}],
        ))
    assert result["study_plan"][0]["week"] == "Week 1"


def test_evaluator_requires_an_answer():
    with pytest.raises(HTTPException) as error:
        asyncio.run(evaluate_interview(
            role_id="backend-python",
            experience_level="internship",
            parsed_resume=None,
            transcript=[{"role": "assistant", "content": "Tell me about your project"}],
        ))
    assert error.value.status_code == 400
