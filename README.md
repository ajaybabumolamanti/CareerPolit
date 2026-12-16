# JobSphere AI

**ONE PLATFORM. EVERY OPPORTUNITY. YOUR CAREER STARTS HERE.**

JobSphere AI is a full-stack AI-powered global career intelligence and placement preparation platform built with **Next.js (TypeScript, Tailwind CSS, Three.js, React Three Fiber, Framer Motion, GSAP)**, **Python FastAPI**, and **PostgreSQL / SQLAlchemy 2.0**.

## Quick Start (Local Development)

### 1. Start the Backend (FastAPI + APScheduler)
```powershell
cd backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```
Backend API docs: `http://127.0.0.1:8000/docs`

### 2. Start the Frontend (Next.js)
```powershell
cd frontend
npm run dev
```
Frontend URL: `http://localhost:3000`

### 3. Production Stack (PostgreSQL + Redis + Backend + Frontend)
```powershell
docker compose up --build
```

## Seeded Local Evaluation Accounts
- **Student**: `student@jobsphere.ai` / `Student@JobSphere2026`
- **Admin**: `admin@jobsphere.ai` / `Admin@JobSphere2026`

## Environment & External APIs
Configure `backend/.env` (see [backend/.env.example](file:///C:/Users/M%20AJAY%20BABU/Desktop/CareerPilot/backend/.env.example)) and `frontend/.env.local`:
- `DATABASE_URL`: PostgreSQL connection string (`postgresql+psycopg://...`). Defaults to local SQLite (`sqlite:///./jobsphere.db`) in dev.
- `LLM_API_KEY`, `LLM_BASE_URL`, `LLM_MODEL`: OpenAI-compatible LLM endpoint for AI Resume critique, Mock Interview grading, and Career Assistant chat. Falls back to a deterministic NLP/rubric engine when unset.
- `GOOGLE_CLIENT_ID` & `NEXT_PUBLIC_GOOGLE_CLIENT_ID`: Required for Google OAuth2 sign-in verification.
- `CODE_EXECUTION_API_URL`: Isolated Piston/Judge0 execution endpoint (`https://emkc.org/api/v2/piston` or self-hosted container). Untrusted code is never executed on the main FastAPI server.
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`: Optional SMTP email alerts & verification links.

## Running Backend Tests
```powershell
cd backend
.\.venv\Scripts\python.exe -m pytest -v
```

## Architecture Reference
See [ARCHITECTURE.md](file:///C:/Users/M%20AJAY%20BABU/Desktop/CareerPilot/docs/ARCHITECTURE.md) for the full folder layout, 18-table relational database schema, and REST API map.

