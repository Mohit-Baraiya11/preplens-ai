from fastapi import APIRouter

from app.core.config import get_settings
from app.services.competency_matrix import EXPERIENCE_LEVELS, ROLES

router = APIRouter(prefix="/api/meta", tags=["meta"])


@router.get("/health")
def health():
    settings = get_settings()
    return {
        "status": "ok",
        "app": settings.app_name,
        "database": "postgresql",
    }


@router.get("/config-status")
def config_status():
    settings = get_settings()
    return {
        "beyond_presence_configured": settings.beyond_presence_configured,
        "groq_configured": settings.groq_configured,
        "database_kind": "postgresql",
        "demo_max_seconds": settings.demo_max_seconds,
        "full_interview_max_seconds": settings.full_interview_max_seconds,
    }


@router.get("/roles")
def list_roles_and_levels():
    return {
        "roles": [
            {
                "id": r["id"],
                "title": r["title"],
                "category": r["category"],
                "tagline": r["tagline"],
                "core_skills": r["core_skills"],
                "standard_skills": r["standard_skills"],
                "advanced_skills": r["advanced_skills"],
            }
            for r in ROLES
        ],
        "experience_levels": [
            {
                "id": lvl["id"],
                "label": lvl["label"],
                "short_label": lvl["short_label"],
                "description": lvl["description"],
            }
            for lvl in EXPERIENCE_LEVELS
        ],
    }
