import os
import uuid
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.engine import make_url

test_database_url = os.environ.get("TEST_DATABASE_URL", "").strip()
if not test_database_url:
    pytest.skip("Set TEST_DATABASE_URL to a separate PostgreSQL test database", allow_module_level=True)

app_env = Path(__file__).resolve().parents[1] / ".env"
if app_env.exists():
    configured_url = next(
        (line.split("=", 1)[1].strip().strip('"').strip("'")
         for line in app_env.read_text().splitlines() if line.startswith("DATABASE_URL=")),
        "",
    )
    def database_target(url):
        parsed = make_url(url.replace("postgres://", "postgresql://", 1))
        host = (parsed.host or "").replace("-pooler.", ".")
        return host, parsed.database

    if configured_url and database_target(test_database_url) == database_target(configured_url):
        raise RuntimeError("TEST_DATABASE_URL must not be the app's configured database")

os.environ["DATABASE_URL"] = test_database_url
os.environ["JWT_SECRET"] = "test-secret-key-for-pytest"
os.environ["BEY_API_KEY"] = ""
os.environ["BEY_AVATAR_ID"] = ""
os.environ["GROQ_API_KEY"] = ""

from app.core.database import init_db  # noqa: E402
from app.main import app  # noqa: E402
from app.services.resume_parser import ResumeProfileData  # noqa: E402

init_db()
client = TestClient(app)

EVALUATION = {
    "overall_score": 72,
    "summary": "Good project example with room for more detail.",
    "dimensions": {
        key: {"score": 72, "feedback": "Relevant answer."}
        for key in ("technical_depth", "problem_solving", "communication", "role_readiness")
    },
    "matched_skills": ["Python"],
    "weak_skills": [],
    "missing_skills": [{
        "skill": "Testing", "priority": "Medium", "reason": "Not discussed",
        "recommendation": "Practice testing",
    }],
    "evidence_quotes": [],
    "strengths": ["Shared a project example"],
    "improvements": ["Discuss tradeoffs"],
    "study_plan": [{"week": "Week 1", "focus": "Testing", "actions": ["Write a test"]}],
    "readiness_level": "Interview Ready",
    "llm_model_used": "test-model",
    "latency_ms": 50,
}


def test_health_and_meta():
    r = client.get("/api/meta/health")
    assert r.status_code == 200
    assert r.json()["status"] == "ok"

    roles_resp = client.get("/api/meta/roles")
    assert roles_resp.status_code == 200
    role_ids = [item["id"] for item in roles_resp.json()["roles"]]
    assert "genai-engineer" in role_ids
    assert "ai-engineer" in role_ids


def test_demo_interview_end_to_end():
    setup = client.post(
        "/api/interviews/demo",
        data={
            "candidate_name": "Alex Demo",
            "role_id": "genai-engineer",
            "experience_level": "beginner",
            "interview_mode": "auto",
        },
    )
    assert setup.status_code == 201
    session = setup.json()
    assert session["is_demo"] is True
    assert session["max_duration_seconds"] == 180
    sid = session["id"]

    turn = client.post(
        f"/api/interviews/{sid}/chat",
        json={"message": "RAG stands for Retrieval Augmented Generation. We use embeddings and a vector database to ground LLM answers."},
    )
    assert turn.status_code == 200
    assert "reply" in turn.json()

    with patch("app.api.routes.interviews.evaluate_interview", new_callable=AsyncMock) as groq_eval:
        groq_eval.return_value = EVALUATION
        done = client.post(f"/api/interviews/{sid}/complete", json={"duration_seconds": 95})
    assert done.status_code == 200
    report = done.json()
    assert report["is_demo_preview"] is True
    assert 0 <= report["overall_score"] <= 100
    # Demo preview hides full missing skills breakdown until login
    assert report["missing_skills"] == []


def test_auth_resume_interview_and_history():
    email = f"jane-{uuid.uuid4().hex}@example.com"
    reg = client.post(
        "/api/auth/register",
        json={"full_name": "Jane Doe", "email": email, "password": "securepassword123"},
    )
    assert reg.status_code == 201
    token = reg.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    resume_bytes = b"Jane Doe\nBuilt a RAG chatbot using Python, FastAPI, LangChain, and ChromaDB embeddings.\nSkills: Python, FastAPI, Git, SQL"
    resume_llm = MagicMock()
    resume_llm.with_structured_output.return_value.ainvoke = AsyncMock(return_value=ResumeProfileData.model_validate({
        "summary": "Jane built a RAG chatbot.",
        "detected_skills": ["Python", "FastAPI", "RAG"],
        "projects": ["RAG chatbot"],
        "education": "",
    }))
    with patch(
        "app.services.resume_parser.get_settings",
        return_value=SimpleNamespace(
            groq_configured=True, groq_api_key="test-key",
            groq_model_list=["openai/gpt-oss-20b"], max_resume_size_mb=5,
        ),
    ), patch("app.services.resume_parser.ChatGroq", return_value=resume_llm):
        setup = client.post(
            "/api/interviews/setup",
            headers=headers,
            data={
                "candidate_name": "Jane Doe",
                "role_id": "genai-engineer",
                "experience_level": "internship",
                "interview_mode": "simulation",
            },
            files={"resume": ("jane_resume.txt", resume_bytes, "text/plain")},
        )
    assert setup.status_code == 201
    session = setup.json()
    assert session["is_demo"] is False
    assert "Python" in session["parsed_resume"]["detected_skills"]
    sid = session["id"]

    turn = client.post(
        f"/api/interviews/{sid}/chat",
        headers=headers,
        json={"message": "I built a RAG pipeline using FastAPI and vector databases with chunking and prompt engineering to reduce hallucinations."},
    )
    assert turn.status_code == 200

    with patch("app.api.routes.interviews.evaluate_interview", new_callable=AsyncMock) as groq_eval:
        groq_eval.return_value = EVALUATION
        done = client.post(
            f"/api/interviews/{sid}/complete",
            headers=headers,
            json={"duration_seconds": 210},
        )
    assert done.status_code == 200
    report = done.json()
    assert report["is_demo_preview"] is False
    assert len(report["dimensions"]) == 4
    assert len(report["missing_skills"]) >= 1

    history = client.get("/api/interviews", headers=headers)
    assert history.status_code == 200
    items = history.json()
    assert len(items) == 1
    assert items[0]["overall_score"] == report["overall_score"]
