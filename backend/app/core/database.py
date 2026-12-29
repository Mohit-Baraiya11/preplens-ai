from typing import Generator

from sqlalchemy import create_engine, inspect, text
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.core.config import get_settings

engine = create_engine(
    get_settings().database_url,
    pool_pre_ping=True,
    pool_recycle=300,
    pool_size=5,
    max_overflow=10,
)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


class Base(DeclarativeBase):
    pass


def get_db() -> Generator[Session, None, None]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def _ensure_user_profile_columns() -> None:
    """Add profile/resume columns to existing PostgreSQL databases without data loss."""
    inspector = inspect(engine)
    if "users" not in inspector.get_table_names():
        return
    existing = {col["name"] for col in inspector.get_columns("users")}
    desired = {
        "default_role_id": "VARCHAR(64)",
        "default_experience_level": "VARCHAR(40)",
        "saved_resume_filename": "VARCHAR(255)",
        "saved_resume_text": "TEXT",
        "saved_resume_parsed_json": "JSON",
        "saved_resume_updated_at": "TIMESTAMPTZ",
    }
    with engine.begin() as conn:
        for col_name, col_type in desired.items():
            if col_name not in existing:
                conn.execute(text(f"ALTER TABLE users ADD COLUMN {col_name} {col_type}"))


def init_db() -> None:
    from app.models import db_models  # noqa: F401

    Base.metadata.create_all(bind=engine)
    _ensure_user_profile_columns()
