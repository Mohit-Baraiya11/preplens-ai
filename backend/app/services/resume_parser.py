import io
import re
from typing import Any, Dict

import groq
from docx import Document
from fastapi import HTTPException, UploadFile, status
from langchain_groq import ChatGroq
from langchain_core.exceptions import OutputParserException
from pydantic import BaseModel, ValidationError
from pypdf import PdfReader

from app.core.config import get_settings
from app.services.competency_matrix import get_all_role_skills

ALLOWED_EXTENSIONS = {".pdf", ".docx", ".txt"}


class ResumeProfileData(BaseModel):
    summary: str
    detected_skills: list[str]
    projects: list[str]
    education: str


def extract_text_from_bytes(filename: str, content: bytes) -> str:
    lower_name = (filename or "").lower()
    if lower_name.endswith(".pdf"):
        try:
            reader = PdfReader(io.BytesIO(content))
            pages = [page.extract_text() or "" for page in reader.pages[:10]]
            text = "\n".join(pages)
        except Exception as exc:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Could not read PDF file: {exc}",
            )
    elif lower_name.endswith(".docx"):
        try:
            doc = Document(io.BytesIO(content))
            paragraphs = [p.text for p in doc.paragraphs if p.text.strip()]
            table_cells = [
                cell.text.strip()
                for table in doc.tables
                for row in table.rows
                for cell in row.cells
                if cell.text.strip()
            ]
            text = "\n".join(paragraphs + table_cells)
        except Exception as exc:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Could not read DOCX file: {exc}",
            )
    elif lower_name.endswith(".txt"):
        text = content.decode("utf-8", errors="ignore")
    else:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unsupported resume format. Please upload a PDF, DOCX, or TXT file.",
        )

    cleaned = re.sub(r"[ \t]+", " ", text)
    cleaned = re.sub(r"\n{3,}", "\n\n", cleaned).strip()
    return cleaned[:15000]


async def read_and_extract_resume(upload: UploadFile) -> tuple[str, str]:
    """Read uploaded resume strictly in memory (zero disk writes — safe for Render)."""
    settings = get_settings()
    filename = upload.filename or "resume.pdf"
    if not any(filename.lower().endswith(ext) for ext in ALLOWED_EXTENSIONS):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unsupported file type. Upload a PDF, DOCX, or TXT resume.",
        )

    max_bytes = settings.max_resume_size_mb * 1024 * 1024
    raw = await upload.read(max_bytes + 1)
    if len(raw) > max_bytes:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Resume exceeds {settings.max_resume_size_mb} MB limit.",
        )
    if not raw:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded resume file is empty.",
        )

    text = extract_text_from_bytes(filename, raw)
    if len(text) < 20:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Could not extract readable text from the resume. Try a text-based PDF or DOCX.",
        )
    return filename, text


async def parse_resume_profile(resume_text: str, role_id: str, experience_level: str) -> Dict[str, Any]:
    if not resume_text:
        return {
            "summary": "No resume uploaded. Interview tailored to target role and experience level.",
            "detected_skills": [],
            "projects": [],
            "education": "",
            "parser_source": "none",
        }

    settings = get_settings()
    if not settings.groq_configured:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Groq is required to analyze a resume. Configure GROQ_API_KEY and try again.",
        )

    role_skills = get_all_role_skills(role_id)

    system_prompt = (
        "You are an expert technical recruiter extracting structured resume facts. "
        "Respond strictly with a valid JSON object using these keys:\n"
        '{"summary": string (max 2 sentences), "detected_skills": [string], '
        '"projects": [string] (up to 4 concise project titles/highlights), '
        '"education": string}'
    )
    user_prompt = (
        f"Target role: {role_id}\nExperience level: {experience_level}\n"
        f"Known role competency terms to look for: {', '.join(role_skills)}\n\n"
        f"Resume excerpt:\n{resume_text[:3200]}"
    )

    for model_name in settings.groq_model_list:
        try:
            llm = ChatGroq(
                model=model_name, api_key=settings.groq_api_key.strip(),
                temperature=0.25, max_tokens=600, timeout=25, max_retries=1,
            )
            parsed = await llm.with_structured_output(
                ResumeProfileData, method="json_mode"
            ).ainvoke([("system", system_prompt), ("human", user_prompt)])
            return {
                "summary": parsed.summary[:400],
                "detected_skills": list(dict.fromkeys(s.strip() for s in parsed.detected_skills if s.strip()))[:20],
                "projects": [p.strip()[:180] for p in parsed.projects if p.strip()][:4],
                "education": parsed.education[:200],
                "parser_source": model_name,
            }
        except (groq.APIError, OutputParserException, ValidationError):
            continue

    raise HTTPException(
        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        detail="Groq could not analyze this resume. Please try again later.",
    )
