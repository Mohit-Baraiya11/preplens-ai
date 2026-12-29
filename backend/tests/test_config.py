import pytest
from pydantic import ValidationError

from app.core.config import Settings


def test_database_url_is_required(monkeypatch):
    monkeypatch.delenv("DATABASE_URL", raising=False)
    with pytest.raises(ValidationError):
        Settings(_env_file=None)


def test_non_postgresql_url_is_rejected():
    with pytest.raises(ValidationError, match="PostgreSQL"):
        Settings(_env_file=None, database_url="mysql://localhost/app")


def test_postgres_url_is_normalized():
    settings = Settings(_env_file=None, database_url="postgres://user:pass@localhost/app")
    assert settings.database_url == "postgresql://user:pass@localhost/app"
