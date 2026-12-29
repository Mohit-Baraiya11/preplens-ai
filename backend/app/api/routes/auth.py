from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import create_access_token, get_current_user, hash_password, verify_password
from app.models.db_models import User
from app.schemas.api_schemas import (
    AuthResponse,
    LoginRequest,
    RegisterRequest,
    UpdateProfileRequest,
    UserResponse,
)
from app.services.competency_matrix import get_experience_level, get_role
from app.services.resume_parser import parse_resume_profile, read_and_extract_resume

router = APIRouter(prefix="/api/auth", tags=["auth"])


def serialize_user(user: User) -> UserResponse:
    return UserResponse(
        id=user.id,
        full_name=user.full_name,
        email=user.email,
        default_role_id=user.default_role_id,
        default_experience_level=user.default_experience_level,
        has_saved_resume=bool(user.saved_resume_text),
        saved_resume_filename=user.saved_resume_filename,
        saved_resume_parsed=user.saved_resume_parsed_json,
        saved_resume_updated_at=user.saved_resume_updated_at,
        created_at=user.created_at,
    )


@router.post("/register", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest, db: Session = Depends(get_db)):
    email = payload.email.strip().lower()
    existing = db.query(User).filter(User.email == email).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists. Try signing in instead.",
        )

    user = User(
        full_name=payload.full_name.strip(),
        email=email,
        password_hash=hash_password(payload.password),
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    token = create_access_token(user.id, user.email)
    return AuthResponse(access_token=token, user=serialize_user(user))


@router.post("/login", response_model=AuthResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    email = payload.email.strip().lower()
    user = db.query(User).filter(User.email == email).first()
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )

    token = create_access_token(user.id, user.email)
    return AuthResponse(access_token=token, user=serialize_user(user))


@router.get("/me", response_model=UserResponse)
def me(current_user: User = Depends(get_current_user)):
    return serialize_user(current_user)


@router.put("/profile", response_model=UserResponse)
def update_profile(
    payload: UpdateProfileRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    new_email = payload.email.strip().lower()
    if new_email != current_user.email:
        conflict = db.query(User).filter(User.email == new_email, User.id != current_user.id).first()
        if conflict:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="That email address is already used by another account.",
            )

    current_user.full_name = payload.full_name.strip()
    current_user.email = new_email

    if payload.default_role_id:
        current_user.default_role_id = get_role(payload.default_role_id)["id"]
    if payload.default_experience_level:
        current_user.default_experience_level = get_experience_level(
            payload.default_experience_level
        )["id"]

    db.commit()
    db.refresh(current_user)
    return serialize_user(current_user)


@router.post("/resume", response_model=UserResponse)
async def upload_or_replace_resume(
    resume: UploadFile = File(...),
    role_id: Optional[str] = Form(None),
    experience_level: Optional[str] = Form(None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Upload or replace the user's saved resume (parsed in memory, stored in DB)."""
    filename, text = await read_and_extract_resume(resume)
    target_role = get_role(role_id or current_user.default_role_id or "genai-engineer")["id"]
    target_level = get_experience_level(
        experience_level or current_user.default_experience_level or "internship"
    )["id"]

    parsed = await parse_resume_profile(text, target_role, target_level)

    current_user.saved_resume_filename = filename
    current_user.saved_resume_text = text
    current_user.saved_resume_parsed_json = parsed
    current_user.saved_resume_updated_at = datetime.now(timezone.utc)
    if role_id:
        current_user.default_role_id = target_role
    if experience_level:
        current_user.default_experience_level = target_level

    db.commit()
    db.refresh(current_user)
    return serialize_user(current_user)


@router.delete("/resume", response_model=UserResponse)
def delete_saved_resume(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    current_user.saved_resume_filename = None
    current_user.saved_resume_text = None
    current_user.saved_resume_parsed_json = None
    current_user.saved_resume_updated_at = None
    db.commit()
    db.refresh(current_user)
    return serialize_user(current_user)
