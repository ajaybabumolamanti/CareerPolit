import os
from contextlib import asynccontextmanager
from datetime import datetime, timedelta, timezone

from apscheduler.schedulers.background import BackgroundScheduler
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.v1.router import api_router
from app.core.config import get_settings
from app.core.database import Base, SessionLocal, engine, ensure_schema_migrations
from app.core.logging import logger
from app.core.rate_limit import rate_limit_middleware
from app.models import *  # noqa: F401, F403
from app.seed.bootstrap import seed_reference_data
from app.services.job_aggregator import ensure_initial_jobs_seeded, run_job_aggregation

settings = get_settings()
scheduler = BackgroundScheduler()


def _scheduled_aggregation_job():
    db = SessionLocal()
    try:
        logger.info("Running scheduled daily job aggregation...")
        run_job_aggregation(db)
    except Exception as exc:
        logger.error("Scheduled aggregation error: %s", exc)
    finally:
        db.close()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    Base.metadata.create_all(bind=engine)
    ensure_schema_migrations()
    db = SessionLocal()
    try:
        seed_reference_data(db)
        ensure_initial_jobs_seeded(db)
    finally:
        db.close()

    is_serverless = bool(os.environ.get("VERCEL"))
    if settings.ENABLE_SCHEDULER and not is_serverless and not scheduler.running:
        from app.models.notification import AggregationLog

        stale_or_empty = True
        db_check = SessionLocal()
        try:
            latest_log = (
                db_check.query(AggregationLog)
                .order_by(AggregationLog.finished_at.desc())
                .first()
            )
            if latest_log and latest_log.finished_at:
                finished = latest_log.finished_at
                if finished.tzinfo is None:
                    finished = finished.replace(tzinfo=timezone.utc)
                cutoff = datetime.now(timezone.utc) - timedelta(hours=settings.JOB_AGGREGATION_INTERVAL_HOURS)
                stale_or_empty = finished < cutoff
        finally:
            db_check.close()

        scheduler.add_job(
            _scheduled_aggregation_job,
            "interval",
            hours=settings.JOB_AGGREGATION_INTERVAL_HOURS,
            next_run_time=datetime.now(timezone.utc) if stale_or_empty else None,
            id="daily_job_aggregation",
            replace_existing=True,
        )
        scheduler.start()
        logger.info(
            "APScheduler started (interval=%sh, immediate_catchup=%s).",
            settings.JOB_AGGREGATION_INTERVAL_HOURS,
            stale_or_empty,
        )

    yield

    if scheduler.running:
        scheduler.shutdown(wait=False)


app = FastAPI(
    title="JobSphere AI API",
    version="1.0.0",
    description="AI-Powered Global Career Intelligence and Placement Preparation Platform",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_origin_regex=r"https://.*\.vercel\.app",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["X-Total-Count"],
)
app.middleware("http")(rate_limit_middleware)

app.include_router(api_router)


@app.get("/")
def root():
    return {"service": settings.APP_NAME, "status": "running", "docs": "/docs", "health": "/health"}


@app.get("/health")
def health_check():
    from app.core.database import DATABASE_URL

    return {
        "status": "ok",
        "service": settings.APP_NAME,
        "env": settings.APP_ENV,
        "database_backend": "postgresql" if "postgres" in DATABASE_URL else "sqlite",
    }

