import os

os.environ["DATABASE_URL"] = "sqlite:///./test_jobsphere.db"
os.environ["ENABLE_SCHEDULER"] = "false"
os.environ["SKIP_INITIAL_JOB_SEED"] = "true"
os.environ["APP_ENV"] = "development"

import pytest
from fastapi.testclient import TestClient

from app.core.database import Base, SessionLocal, engine
from app.main import app
from app.seed.bootstrap import seed_reference_data


@pytest.fixture(scope="session", autouse=True)
def setup_test_db():
    if os.path.exists("test_jobsphere.db"):
        os.remove("test_jobsphere.db")
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_reference_data(db)
    finally:
        db.close()
    yield
    engine.dispose()
    if os.path.exists("test_jobsphere.db"):
        os.remove("test_jobsphere.db")


@pytest.fixture()
def client():
    with TestClient(app) as c:
        yield c

