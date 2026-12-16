import io
from docx import Document


def _register_and_login(client, email="teststudent@example.com"):
    reg = client.post(
        "/api/v1/auth/register",
        json={
            "email": email,
            "password": "StrongPassword123!",
            "full_name": "Priya Nair",
            "phone": "+91-9988776655",
            "degree": "B.Tech",
            "branch": "Computer Science",
            "college_name": "IIIT Hyderabad",
            "graduation_year": 2026,
            "technical_skills": ["Python", "SQL", "Machine Learning", "FastAPI"],
            "preferred_roles": ["AI Engineer", "Software Engineer"],
            "preferred_locations": ["Hyderabad", "Remote"],
            "experience_level": "Fresher",
        },
    )
    assert reg.status_code == 201, reg.text
    data = reg.json()
    return data["access_token"], data.get("dev_verification_token")


def _login_admin(client):
    res = client.post(
        "/api/v1/auth/login",
        json={"email": "admin@jobsphere.ai", "password": "Admin@JobSphere2026"},
    )
    assert res.status_code == 200, res.text
    return res.json()["access_token"]


def test_health_and_auth_lifecycle(client):
    assert client.get("/health").status_code == 200

    token, verify_tok = _register_and_login(client, "lifecycle@example.com")
    assert verify_tok

    ver = client.post("/api/v1/auth/verify-email", json={"token": verify_tok})
    assert ver.status_code == 200
    assert ver.json()["is_verified"] is True

    me = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me.status_code == 200
    assert me.json()["profile"]["college_name"] == "IIIT Hyderabad"

    # Forgot + Reset password
    fp = client.post("/api/v1/auth/forgot-password", json={"email": "lifecycle@example.com"})
    assert fp.status_code == 200
    reset_tok = fp.json()["dev_reset_token"]
    assert reset_tok

    rp = client.post(
        "/api/v1/auth/reset-password",
        json={"token": reset_tok, "new_password": "NewStrongPassword99!"},
    )
    assert rp.status_code == 200

    relogin = client.post(
        "/api/v1/auth/login",
        json={"email": "lifecycle@example.com", "password": "NewStrongPassword99!"},
    )
    assert relogin.status_code == 200


def test_admin_manual_job_fraud_detection_and_matching(client):
    admin_tok = _login_admin(client)
    student_tok, _ = _register_and_login(client, "matcher@example.com")

    # 1. Legitimate verified job added by admin
    good_job = client.post(
        "/api/v1/admin/jobs/manual",
        headers={"Authorization": f"Bearer {admin_tok}"},
        json={
            "company_name": "Microsoft",
            "title": "AI Engineer Intern",
            "description": "Build Python, Machine Learning, SQL, and REST APIs microservices on Azure.",
            "required_skills": ["Python", "Machine Learning", "SQL", "REST APIs"],
            "experience_level": "Fresher / Entry Level",
            "job_type": "internship",
            "internship_category": "AI/ML",
            "is_paid": True,
            "duration": "6 months",
            "location": "Hyderabad",
            "is_remote": False,
            "official_url": "https://careers.microsoft.com/us/en/job/12345",
        },
    )
    assert good_job.status_code == 201, good_job.text
    job_id = good_job.json()["id"]
    assert good_job.json()["verification_status"] == "verified"

    # 2. Suspicious posting triggers fraud flag for manual review
    sus_job = client.post(
        "/api/v1/admin/jobs/manual",
        headers={"Authorization": f"Bearer {admin_tok}"},
        json={
            "company_name": "Unknown Recruiting",
            "title": "Remote Data Entry",
            "description": "Guaranteed placement without interview! Pay a registration fee via WhatsApp only.",
            "official_url": "http://bit.ly/fake-job-test",
        },
    )
    assert sus_job.status_code == 201
    assert sus_job.json()["verification_status"] == "flagged"
    assert sus_job.json()["is_approved"] is False
    assert sus_job.json()["fraud_score"] >= 0.45

    # 3. AI Job Match for student
    match_res = client.get(
        f"/api/v1/jobs/{job_id}/match",
        headers={"Authorization": f"Bearer {student_tok}"},
    )
    assert match_res.status_code == 200
    mdata = match_res.json()
    assert mdata["match_score"] > 60
    assert "Python" in mdata["matching_skills"]
    assert "REST APIs" in mdata["missing_skills"]

    # 4. Recommended internships endpoint
    rec = client.get(
        "/api/v1/internships/recommended",
        headers={"Authorization": f"Bearer {student_tok}"},
    )
    assert rec.status_code == 200
    assert len(rec.json()) >= 1
    assert "why_recommended" in rec.json()[0]


def test_resume_upload_analyze_accept_reject_and_pdf_export(client):
    student_tok, _ = _register_and_login(client, "resumetest@example.com")
    headers = {"Authorization": f"Bearer {student_tok}"}

    # Create a real in-memory DOCX resume
    doc = Document()
    doc.add_paragraph("Priya Nair")
    doc.add_paragraph("Education")
    doc.add_paragraph("B.Tech Computer Science, IIIT Hyderabad, 2026")
    doc.add_paragraph("Skills")
    doc.add_paragraph("Python, SQL, FastAPI, Git")
    doc.add_paragraph("Projects")
    doc.add_paragraph("Built a web app with REST APIs.")
    buf = io.BytesIO()
    doc.save(buf)
    buf.seek(0)

    up = client.post(
        "/api/v1/resumes/upload",
        headers=headers,
        files={"file": ("priya_resume.docx", buf.getvalue(), "application/vnd.openxmlformats-officedocument.wordprocessingml.document")},
    )
    assert up.status_code == 201, up.text
    orig_id = up.json()["id"]

    # Analyze
    ana = client.post(f"/api/v1/resumes/{orig_id}/analyze", headers=headers)
    assert ana.status_code == 200, ana.text
    analysis_id = ana.json()["id"]
    assert len(ana.json()["issues"]) >= 1

    # Reject changes -> preserves original version count (1)
    rej = client.post(
        f"/api/v1/resumes/{orig_id}/decision",
        headers=headers,
        json={"analysis_id": analysis_id, "decision": "reject"},
    )
    assert rej.status_code == 200
    assert rej.json()["status"] == "rejected"
    assert len(client.get("/api/v1/resumes", headers=headers).json()) == 1

    # Re-analyze and Accept changes -> creates new version v2 while keeping v1 intact
    ana2 = client.post(f"/api/v1/resumes/{orig_id}/analyze", headers=headers)
    acc = client.post(
        f"/api/v1/resumes/{orig_id}/decision",
        headers=headers,
        json={"analysis_id": ana2.json()["id"], "decision": "accept", "template_name": "modern_tech"},
    )
    assert acc.status_code == 200
    assert acc.json()["status"] == "accepted"
    new_id = acc.json()["resume"]["id"]
    assert new_id != orig_id
    assert len(client.get("/api/v1/resumes", headers=headers).json()) == 2

    # Download generated PDF
    pdf_res = client.get(f"/api/v1/resumes/{new_id}/download", headers=headers)
    assert pdf_res.status_code == 200
    assert pdf_res.content[:4] == b"%PDF"


def test_mock_interview_placement_coding_career_and_tracker(client):
    student_tok, _ = _register_and_login(client, "fullflow@example.com")
    admin_tok = _login_admin(client)
    headers = {"Authorization": f"Bearer {student_tok}"}

    # 1. Mock Interview
    iv = client.post(
        "/api/v1/interviews/start",
        headers=headers,
        json={"category": "Technical", "company_name": "TCS", "mode": "text", "question_count": 3},
    )
    assert iv.status_code == 201
    iv_id = iv.json()["id"]
    ans = client.post(
        f"/api/v1/interviews/{iv_id}/answer",
        headers=headers,
        json={
            "question_index": 0,
            "answer_text": "First, processes have isolated memory spaces whereas threads share heap memory. Because context switching threads is lighter, I choose threads for shared I/O state and multiprocessing for CPU-bound Python workloads.",
        },
    )
    assert ans.status_code == 200
    comp = client.post(f"/api/v1/interviews/{iv_id}/complete", headers=headers)
    assert comp.status_code == 200
    assert comp.json()["status"] == "completed"
    assert comp.json()["total_score"] > 50

    # 2. Admin customizes company rounds + Student runs Placement Round 1
    comp_detail = client.get("/api/v1/companies/tcs").json()
    upd_rounds = client.put(
        f"/api/v1/admin/companies/{comp_detail['id']}/rounds",
        headers={"Authorization": f"Bearer {admin_tok}"},
        json={
            "rounds": [
                {"round_number": 1, "round_type": "aptitude", "title": "TCS NQT Aptitude", "duration_minutes": 30, "question_count": 3, "description": "Quant & Logic"},
                {"round_number": 2, "round_type": "technical_interview", "title": "TCS Technical Panel", "duration_minutes": 25, "question_count": 2, "description": "Core CS"},
            ]
        },
    )
    assert upd_rounds.status_code == 200

    p_start = client.post(
        "/api/v1/placement/start",
        headers=headers,
        json={"company_slug": "tcs", "mode": "full_simulation"},
    )
    assert p_start.status_code == 201
    attempt_id = p_start.json()["attempt"]["id"]
    qs = p_start.json()["questions"]
    responses = [{"question_id": q["id"], "answer": q["correct_answer"]} for q in qs]
    p_sub = client.post(
        f"/api/v1/placement/attempts/{attempt_id}/submit-round",
        headers=headers,
        json={"round_number": 1, "responses": responses},
    )
    assert p_sub.status_code == 200
    assert p_sub.json()["submitted_round"]["score"] == 100.0
    assert p_sub.json()["next_round_config"]["round_number"] == 2

    # 3. Coding Arena SQL Challenge (safe in-memory SQLite sandbox)
    sql_sub = client.post(
        "/api/v1/coding/submit",
        headers=headers,
        json={
            "challenge_slug": "sql-top-salaries",
            "language": "sql",
            "source_code": "SELECT name, salary FROM employees WHERE department = 'Engineering' ORDER BY salary DESC;",
        },
    )
    assert sql_sub.status_code == 201
    assert sql_sub.json()["status"] == "accepted"

    # 4. Career Assistant, Skill Gap, Roadmap & Application Tracker
    chat = client.post("/api/v1/career/chat", headers=headers, json={"message": "How should I prepare for TCS?"})
    assert chat.status_code == 200
    assert "TCS" in chat.json()["reply"]

    rm = client.post("/api/v1/career/roadmap/generate", headers=headers, json={"target_role": "AI Engineer"})
    assert rm.status_code == 201
    rm_id = rm.json()["id"]
    first_m = rm.json()["milestones"][0]["id"]
    tog = client.patch(f"/api/v1/career/roadmap/{rm_id}/milestones/{first_m}", headers=headers)
    assert tog.status_code == 200
    assert tog.json()["progress_pct"] > 0

    app_create = client.post(
        "/api/v1/applications",
        headers=headers,
        json={"company_name": "TCS", "role_title": "Systems Engineer", "status": "Applied"},
    )
    assert app_create.status_code == 201

    dash = client.get("/api/v1/dashboard/summary", headers=headers)
    assert dash.status_code == 200
    assert dash.json()["metrics"]["coding_challenges_solved"] >= 1
    assert dash.json()["metrics"]["applications_count"] >= 1


def test_google_auth_config_and_token_exchange(client, monkeypatch):
    cfg = client.get("/api/v1/auth/google/config")
    assert cfg.status_code == 200
    assert "enabled" in cfg.json()

    from app.services import auth_service

    monkeypatch.setattr(auth_service.settings, "GOOGLE_CLIENT_ID", "test-google-client-id")

    class FakeResp:
        def __init__(self, status_code, payload):
            self.status_code = status_code
            self._payload = payload

        def json(self):
            return self._payload

    def fake_httpx_get(url, params=None, headers=None, timeout=10.0):
        if "oauth2.googleapis.com/tokeninfo" in url:
            return FakeResp(
                200,
                {
                    "aud": "test-google-client-id",
                    "sub": "google-sub-123",
                    "email": "googleuser@example.com",
                    "email_verified": True,
                    "name": "Google Student",
                },
            )
        if "oauth2/v3/tokeninfo" in url:
            return FakeResp(200, {"aud": "test-google-client-id", "azp": "test-google-client-id"})
        if "oauth2/v3/userinfo" in url:
            return FakeResp(
                200,
                {
                    "sub": "google-sub-123",
                    "email": "googleuser@example.com",
                    "email_verified": True,
                    "name": "Google Student",
                },
            )
        return FakeResp(404, {})

    monkeypatch.setattr(auth_service.httpx, "get", fake_httpx_get)

    res_id = client.post("/api/v1/auth/google", json={"id_token": "fake-valid-id-token-123"})
    assert res_id.status_code == 200, res_id.text
    assert res_id.json()["user"]["email"] == "googleuser@example.com"
    assert res_id.json()["user"]["is_verified"] is True

    res_acc = client.post("/api/v1/auth/google", json={"access_token": "fake-valid-access-token-123"})
    assert res_acc.status_code == 200, res_acc.text
    assert res_acc.json()["user"]["email"] == "googleuser@example.com"

