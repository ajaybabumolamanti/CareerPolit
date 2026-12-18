from datetime import datetime, timedelta, timezone

from app.core.database import SessionLocal
from app.models.job import Job
from app.services import job_aggregator
from app.services.job_classifier import (
    classify_job,
    compute_url_hash,
    normalize_application_url,
    parse_india_location,
)
from tests.test_platform import _login_admin, _register_and_login


def test_strict_job_and_internship_classification():
    # Regression test: 'Internal' and 'International' must NEVER be misclassified as internships
    internal_role = classify_job(
        "Manager, Internal Audit & Controls",
        "Manage internal financial controls and international compliance.",
    )
    assert internal_role["job_type"] == "full_time"
    assert internal_role["internship_category"] is None

    intl_role = classify_job(
        "Senior Product Manager - International",
        "Lead international expansion and platform growth.",
    )
    assert intl_role["job_type"] == "full_time"

    rag_intern = classify_job(
        "Generative AI & RAG Development Intern",
        "Build LLM agent pipelines using LangGraph, Python, and vector databases.",
    )
    assert rag_intern["job_type"] == "internship"
    assert rag_intern["internship_category"] == "RAG Development"
    assert rag_intern["experience_level"] == "Fresher / Entry Level"

    fs_intern = classify_job(
        "Full Stack Development Intern",
        "Work with React, Next.js, TypeScript, and FastAPI.",
    )
    assert fs_intern["job_type"] == "internship"
    assert fs_intern["internship_category"] == "Full Stack Development"


def test_india_location_parsing():
    blr = parse_india_location("Bangalore, Karnataka, India")
    assert blr["city"] == "Bengaluru"
    assert blr["state"] == "Karnataka"
    assert blr["work_mode"] == "onsite"

    hyd_hybrid = parse_india_location("Hybrid - Hyderabad, Telangana")
    assert hyd_hybrid["city"] == "Hyderabad"
    assert hyd_hybrid["state"] == "Telangana"
    assert hyd_hybrid["work_mode"] == "hybrid"
    assert hyd_hybrid["is_remote"] is False

    rem_in = parse_india_location("Remote - India", is_remote_hint=True)
    assert rem_in["work_mode"] == "remote"
    assert rem_in["is_remote"] is True
    assert rem_in["state"] == "Pan-India / Remote"


def test_url_normalization_dedup_and_expiry(client):
    u1 = normalize_application_url("https://boards.greenhouse.io/acme/jobs/123/?utm_source=linkedin&gh_src=abc")
    u2 = normalize_application_url("https://boards.greenhouse.io/acme/jobs/123")
    assert u1 == u2
    assert compute_url_hash(u1) == compute_url_hash(u2)

    db = SessionLocal()
    try:
        item1 = job_aggregator._build_job_item(
            external_id="test:1",
            company_name="Sarvam AI",
            title="LLM Engineering Intern",
            description="Build LLM inference and Python pipelines in Bengaluru.",
            raw_location="Bengaluru, Karnataka",
            official_url="https://jobs.sarvam.ai/intern-1?utm_source=feed",
            source_platform="Test Feed",
            salary_or_stipend="INR 45,000/month",
        )
        assert job_aggregator._upsert_external_job(db, item1) == "added"
        db.commit()

        # Same URL with different tracking param and slight title change -> must update, NOT duplicate
        item2 = job_aggregator._build_job_item(
            external_id="test:1b",
            company_name="Sarvam AI",
            title="LLM Engineering Intern (Summer)",
            description="Build LLM inference, RAG, and Python pipelines in Bengaluru.",
            raw_location="Bengaluru, Karnataka",
            official_url="https://jobs.sarvam.ai/intern-1?ref=unstop",
            source_platform="Test Feed",
            salary_or_stipend="INR 50,000/month",
        )
        assert job_aggregator._upsert_external_job(db, item2) == "updated"
        db.commit()

        matches = db.query(Job).filter(Job.url_hash == compute_url_hash("https://jobs.sarvam.ai/intern-1")).all()
        assert len(matches) == 1
        assert matches[0].salary_or_stipend == "INR 50,000/month"

        # Expired deadline test
        past_item = job_aggregator._build_job_item(
            external_id="test:expired",
            company_name="Razorpay",
            title="Backend Developer",
            description="Java and Spring Boot microservices in Bengaluru.",
            raw_location="Bengaluru, India",
            official_url="https://razorpay.com/jobs/expired-1",
            source_platform="Test Feed",
            deadline=datetime.now(timezone.utc) - timedelta(days=2),
        )
        job_aggregator._upsert_external_job(db, past_item)
        db.commit()
        expired_cnt = job_aggregator.expire_outdated_jobs(db, verify_batch_size=0)
        assert expired_cnt >= 1
        exp_row = db.query(Job).filter(Job.external_id == "test:expired").first()
        assert exp_row is not None
        assert exp_row.verification_status == "expired"
        assert exp_row.is_active is False
    finally:
        db.close()


def test_advanced_filters_meta_and_dashboard_stats(client):
    admin_tok = _login_admin(client)
    student_tok, _ = _register_and_login(client, "filtertester@example.com")

    # Add a Pune Hybrid Python job via Admin API
    res = client.post(
        "/api/v1/admin/jobs/manual",
        headers={"Authorization": f"Bearer {admin_tok}"},
        json={
            "company_name": "Druva",
            "title": "Python Cloud Backend Engineer",
            "description": "Develop Python, FastAPI, AWS, and Kubernetes services.",
            "required_skills": ["Python", "FastAPI", "AWS", "Kubernetes"],
            "experience_level": "Fresher / Entry Level",
            "job_type": "full_time",
            "salary_or_stipend": "INR 14-18 LPA",
            "location": "Hybrid - Pune, Maharashtra",
            "is_remote": False,
            "official_url": "https://www.druva.com/careers/python-cloud-pune",
        },
    )
    assert res.status_code == 201, res.text

    # Filter by state, city, work_mode, skill
    r_state = client.get("/api/v1/jobs?state=Maharashtra&work_mode=hybrid&skill=Kubernetes")
    assert r_state.status_code == 200
    assert r_state.headers.get("X-Total-Count") is not None
    titles = [j["title"] for j in r_state.json()]
    assert "Python Cloud Backend Engineer" in titles

    # Meta endpoint returns real states & categories
    meta = client.get("/api/v1/jobs/meta")
    assert meta.status_code == 200
    mdata = meta.json()
    assert mdata["total_active_jobs"] >= 1
    assert any(s["name"] == "Maharashtra" for s in mdata["states"])

    # Dashboard summary reflects real DB stats
    dash = client.get("/api/v1/dashboard/summary", headers={"Authorization": f"Bearer {student_tok}"})
    assert dash.status_code == 200
    ddata = dash.json()
    assert ddata["metrics"]["total_active_opportunities"] >= 1
    assert "opportunities_by_location" in ddata
    assert "opportunities_by_category" in ddata
    assert "recently_updated_listings" in ddata

    # Scheduler status endpoint reports 6-hour interval
    sched = client.get("/api/v1/jobs/scheduler-status")
    assert sched.status_code == 200
    assert sched.json()["interval_hours"] == 6

