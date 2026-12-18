import os
from typing import Generator

from sqlalchemy import create_engine, event, inspect, text
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.core.config import get_settings

settings = get_settings()


def _normalize_database_url(url: str) -> str:
    if url.startswith("postgres://"):
        return "postgresql+psycopg://" + url[len("postgres://") :]
    if url.startswith("postgresql://"):
        return "postgresql+psycopg://" + url[len("postgresql://") :]
    if os.environ.get("VERCEL") and url.startswith("sqlite:///./"):
        # Vercel's deployment directory is read-only; /tmp is writable
        return "sqlite:////tmp/jobsphere.db"
    return url


DATABASE_URL = _normalize_database_url(settings.DATABASE_URL)

connect_args = {}
if DATABASE_URL.startswith("sqlite"):
    connect_args = {"check_same_thread": False}

engine = create_engine(
    DATABASE_URL,
    connect_args=connect_args,
    pool_pre_ping=True,
    future=True,
)

if DATABASE_URL.startswith("sqlite"):
    @event.listens_for(engine, "connect")
    def _set_sqlite_pragma(dbapi_connection, _connection_record):
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine, class_=Session)


class Base(DeclarativeBase):
    pass


def ensure_schema_migrations() -> None:
    """Safely add new columns and indexes to existing databases without dropping data."""
    inspector = inspect(engine)
    if "jobs" not in inspector.get_table_names():
        return
    existing_cols = {c["name"] for c in inspector.get_columns("jobs")}
    is_sqlite = DATABASE_URL.startswith("sqlite")
    bool_true = "1" if is_sqlite else "TRUE"

    additions = {
        "url_hash": "VARCHAR(64)",
        "company_logo_url": "VARCHAR(500)",
        "state": "VARCHAR(120)",
        "city": "VARCHAR(120)",
        "work_mode": "VARCHAR(24) NOT NULL DEFAULT 'onsite'",
        "job_category": "VARCHAR(80)",
        "is_active": f"BOOLEAN NOT NULL DEFAULT {bool_true}",
        "updated_at": "TIMESTAMP",
    }
    with engine.begin() as conn:
        for col, ddl in additions.items():
            if col not in existing_cols:
                conn.execute(text(f"ALTER TABLE jobs ADD COLUMN {col} {ddl}"))
        if "updated_at" not in existing_cols:
            conn.execute(text("UPDATE jobs SET updated_at = created_at WHERE updated_at IS NULL"))
        conn.execute(text("CREATE INDEX IF NOT EXISTS ix_jobs_url_hash ON jobs (url_hash)"))
        conn.execute(text("CREATE INDEX IF NOT EXISTS ix_jobs_active_type ON jobs (is_active, job_type)"))
        conn.execute(text("CREATE INDEX IF NOT EXISTS ix_jobs_state_city ON jobs (state, city)"))
        conn.execute(text("CREATE INDEX IF NOT EXISTS ix_jobs_work_mode ON jobs (work_mode)"))
        conn.execute(text("CREATE INDEX IF NOT EXISTS ix_jobs_category ON jobs (job_category)"))


def get_db() -> Generator[Session, None, None]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

