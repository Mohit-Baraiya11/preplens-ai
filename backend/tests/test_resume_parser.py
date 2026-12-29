import asyncio
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from fastapi import HTTPException
from langchain_core.exceptions import OutputParserException

from app.services.resume_parser import ResumeProfileData, parse_resume_profile


def test_resume_analysis_requires_groq():
    with patch(
        "app.services.resume_parser.get_settings",
        return_value=SimpleNamespace(groq_configured=False),
    ), pytest.raises(HTTPException) as error:
        asyncio.run(parse_resume_profile("Built a Python project", "genai-engineer", "internship"))

    assert error.value.status_code == 503


def test_resume_analysis_does_not_add_keyword_matches():
    groq_result = {
        "summary": "Built an API.",
        "detected_skills": ["FastAPI"],
        "projects": ["API project"],
        "education": "",
    }
    llm = MagicMock()
    llm.with_structured_output.return_value.ainvoke = AsyncMock(
        return_value=ResumeProfileData.model_validate(groq_result)
    )
    settings = SimpleNamespace(
        groq_configured=True, groq_api_key="test-key", groq_model_list=["openai/gpt-oss-20b"]
    )
    with patch("app.services.resume_parser.get_settings", return_value=settings), patch(
        "app.services.resume_parser.ChatGroq", return_value=llm
    ):
        profile = asyncio.run(
            parse_resume_profile("Built a Python and FastAPI project", "genai-engineer", "internship")
        )

    assert profile["detected_skills"] == ["FastAPI"]
    assert profile["projects"] == ["API project"]
    assert profile["parser_source"] == "openai/gpt-oss-20b"
    llm.with_structured_output.assert_called_once_with(ResumeProfileData, method="json_mode")


def test_resume_analysis_rejects_unusable_groq_response():
    llm = MagicMock()
    llm.with_structured_output.return_value.ainvoke = AsyncMock(
        side_effect=OutputParserException("Incomplete response")
    )
    settings = SimpleNamespace(groq_configured=True, groq_api_key="test-key", groq_model_list=["test-model"])
    with patch("app.services.resume_parser.get_settings", return_value=settings), patch(
        "app.services.resume_parser.ChatGroq", return_value=llm
    ):
        with pytest.raises(HTTPException) as error:
            asyncio.run(parse_resume_profile("Built a Python project", "genai-engineer", "internship"))

    assert error.value.status_code == 503
