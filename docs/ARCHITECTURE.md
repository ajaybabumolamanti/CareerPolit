# JobSphere AI — System Architecture & Engineering Blueprint

> **ONE PLATFORM. EVERY OPPORTUNITY. YOUR CAREER STARTS HERE.**

## 1. Folder Structure

```text
CareerPilot/
├── docs/
│   └── ARCHITECTURE.md          # Full schema, API map, external integrations, deployment guide
├── docker-compose.yml           # PostgreSQL 16, Redis 7, Piston code sandbox, FastAPI, Next.js
├── backend/
│   ├── pyproject.toml           # Python 3.12 dependencies managed via uv
│   ├── .env.example             # Backend environment variables template
│   ├── alembic.ini              # Alembic migration config
│   └── app/
│       ├── main.py              # FastAPI entry point, lifespan scheduler, CORS, rate limiter
│       ├── core/                # config, database, security (JWT + Argon2), logging, rate_limit
│       ├── models/              # SQLAlchemy 2.0 ORM models (18 tables)
│       ├── schemas/             # Pydantic v2 request/response schemas
│       ├── services/            # Business logic, AI engine, aggregator, resume PDF, sandbox client
│       ├── api/v1/              # Versioned REST API routers
│       └── seed/                # Verified company metadata, coding challenges, roadmaps, attributed Q-bank
│   └── tests/                   # Pytest integration & unit tests
└── frontend/
    ├── package.json             # Next.js 16, React 19, TypeScript, Tailwind CSS, Three.js, Framer Motion, GSAP
    ├── .env.local.example       # Frontend environment variables template
    └── src/
        ├── app/                 # App Router pages (landing, auth, dashboard, jobs, internships, resume, etc.)
        ├── components/          # 3D HeroCanvas, AppShell, glass cards, interactive charts, modals
        └── lib/                 # Typed API client, auth context, utilities
```

## 2. Database Schema (PostgreSQL / SQLAlchemy 2.0)

1. **`users`**: `id`, `email` (unique), `password_hash`, `role` (`student` | `admin`), `is_verified`, `verification_token`, `reset_token`, `reset_token_expires_at`, `google_sub`, `is_active`, `created_at`, `updated_at`.
2. **`student_profiles`**: `id`, `user_id` (FK -> users), `full_name`, `phone`, `degree`, `branch`, `college_name`, `graduation_year`, `technical_skills` (JSON), `preferred_roles` (JSON), `preferred_locations` (JSON), `experience_level`, `target_career`, `bio`, `linkedin_url`, `github_url`, `notification_prefs` (JSON).
3. **`companies`**: `id`, `name`, `slug`, `industry`, `headquarters`, `overview`, `careers_url`, `api_source`, `eligibility_criteria` (JSON), `recruitment_process` (JSON), `required_skills` (JSON), `internship_programs` (JSON), `interview_experiences` (JSON), `logo_color`, `created_at`.
4. **`jobs`**: `id`, `external_id`, `dedup_hash` (unique), `company_id` (FK nullable), `company_name`, `title`, `description`, `required_skills` (JSON), `education_qualification`, `experience_level`, `experience_years`, `salary_or_stipend`, `location`, `is_remote`, `job_type` (`full_time` | `part_time` | `internship` | `contract`), `internship_category`, `duration`, `deadline`, `official_url`, `source_platform`, `posted_at`, `last_verified_at`, `verification_status` (`verified` | `unverified` | `expired` | `flagged`), `fraud_score`, `fraud_flags` (JSON), `is_approved`, `created_at`.
5. **`resumes`**: `id`, `user_id`, `version_number`, `title`, `original_filename`, `file_type`, `raw_text`, `parsed_data` (JSON), `template_name`, `is_active`, `parent_resume_id`, `created_at`.
6. **`resume_analyses`**: `id`, `resume_id`, `user_id`, `overall_score`, `ats_score`, `skills_score`, `project_score`, `experience_score`, `education_analysis` (JSON), `extracted_skills` (JSON), `missing_keywords` (JSON), `issues` (JSON list of `{id, section, problem, suggestion, priority}`), `status` (`pending_review` | `accepted` | `rejected`), `created_at`.
7. **`job_matches`**: `id`, `user_id`, `job_id`, `match_score`, `matching_skills` (JSON), `missing_skills` (JSON), `explanation`, `recommendations` (JSON), `computed_at`.
8. **`mock_interviews`**: `id`, `user_id`, `category`, `company_name`, `mode` (`text` | `voice`), `status` (`in_progress` | `completed`), `questions` (JSON), `answers` (JSON), `total_score`, `communication_score`, `technical_score`, `clarity_score`, `report` (JSON), `created_at`, `completed_at`.
9. **`company_round_configs`**: `id`, `company_id`, `rounds` (JSON ordered list of `{round_number, round_type, title, duration_minutes, question_count, description}`), `updated_by`, `updated_at`.
10. **`placement_attempts`**: `id`, `user_id`, `company_id` (nullable), `mode` (`single_round` | `full_simulation`), `current_round`, `round_results` (JSON), `overall_score`, `status`, `started_at`, `completed_at`.
11. **`question_bank`**: `id`, `company_id` (nullable), `year` (2022..2026 nullable), `round_type`, `topic`, `difficulty`, `question_text`, `options` (JSON), `correct_answer`, `explanation`, `source_tier` (`official_sample` | `verified_historical` | `community_reported`), `source_attribution`, `is_verified`, `created_at`.
12. **`coding_challenges`**: `id`, `slug`, `title`, `difficulty`, `topic`, `description`, `constraints`, `supported_languages` (JSON), `starter_code` (JSON), `sample_tests` (JSON), `hidden_tests` (JSON), `sql_schema` (text nullable).
13. **`coding_submissions`**: `id`, `user_id`, `challenge_id`, `language`, `source_code`, `status`, `passed_count`, `total_count`, `runtime_ms`, `stdout`, `stderr`, `is_timed`, `created_at`.
14. **`career_roadmaps`**: `id`, `user_id`, `target_role`, `current_skills` (JSON), `missing_skills` (JSON), `milestones` (JSON), `progress_pct`, `updated_at`.
15. **`career_chat_messages`**: `id`, `user_id`, `session_id`, `role` (`user` | `assistant`), `content`, `created_at`.
16. **`applications`**: `id`, `user_id`, `job_id` (nullable), `company_name`, `role_title`, `job_url`, `status`, `applied_date`, `interview_date`, `reminder_at`, `notes`, `updated_at`.
17. **`notifications`**: `id`, `user_id`, `category`, `title`, `message`, `link`, `is_read`, `email_sent`, `created_at`.
18. **`aggregation_logs`** & **`activity_logs`**: `id`, `source_name`, `status`, `jobs_fetched`, `jobs_added`, `jobs_updated`, `jobs_expired`, `jobs_flagged`, `error_message`, `started_at`, `finished_at`.

## 3. Backend REST API Endpoints (`/api/v1`)

- **Auth & Profile**: `POST /auth/register`, `POST /auth/login`, `POST /auth/google`, `POST /auth/verify-email`, `POST /auth/forgot-password`, `POST /auth/reset-password`, `GET /auth/me`, `PUT /auth/profile`
- **Dashboard**: `GET /dashboard/summary`
- **Jobs & Aggregation**: `GET /jobs`, `GET /jobs/{id}`, `GET /jobs/{id}/match`, `POST /jobs/{id}/verify-link`, `POST /jobs/{id}/report`
- **Internships**: `GET /internships`, `GET /internships/recommended`
- **Resume AI**: `POST /resumes/upload`, `GET /resumes`, `GET /resumes/{id}`, `POST /resumes/{id}/analyze`, `POST /resumes/{id}/decision` (Accept/Reject changes), `PUT /resumes/{id}`, `GET /resumes/{id}/download`
- **Mock Interviews**: `POST /interviews/start`, `POST /interviews/{id}/answer`, `POST /interviews/{id}/complete`, `GET /interviews`, `GET /interviews/{id}`
- **Placement Prep**: `GET /placement/rounds`, `POST /placement/start`, `POST /placement/attempts/{id}/submit-round`, `GET /placement/attempts`
- **Companies & Q-Bank**: `GET /companies`, `GET /companies/{slug}`, `GET /companies/{slug}/questions`, `POST /companies/{slug}/practice-test`
- **Coding Arena**: `GET /coding/challenges`, `GET /coding/challenges/{slug}`, `POST /coding/execute`, `POST /coding/submit`, `GET /coding/leaderboard`, `GET /coding/progress`
- **Career AI & Roadmaps**: `POST /career/chat`, `GET /career/chat/history`, `POST /career/skill-gap`, `GET /career/roadmap`, `POST /career/roadmap/generate`, `PATCH /career/roadmap/milestones/{milestone_id}`
- **Applications**: `GET /applications`, `POST /applications`, `PATCH /applications/{id}`, `DELETE /applications/{id}`
- **Notifications**: `GET /notifications`, `PATCH /notifications/{id}/read`, `POST /notifications/read-all`, `PUT /notifications/preferences`
- **Admin**: `GET /admin/analytics`, `GET /admin/users`, `PATCH /admin/users/{id}`, `GET /admin/jobs/review`, `PATCH /admin/jobs/{id}/moderate`, `POST /admin/jobs/manual`, `POST /admin/aggregator/run`, `GET /admin/aggregator/logs`, `PUT /admin/companies/{id}/rounds`, `POST /admin/questions`, `GET /admin/api-status`

## 4. External API & Environment Requirements

| Integration | Purpose | Env Variable | Fallback Behavior if Unset |
|---|---|---|---|
| **PostgreSQL** | Primary production relational DB | `DATABASE_URL` | Local SQLite `jobsphere.db` for zero-config local testing |
| **LLM API (OpenAI / Gemini OpenAI-compat)** | Resume deep critique, mock interview grading, career chat | `LLM_API_KEY`, `LLM_BASE_URL`, `LLM_MODEL` | Structured deterministic NLP/rubric engine (clearly labeled) |
| **Google OAuth2** | Google Sign-In verification | `GOOGLE_CLIENT_ID` | Standard email/password auth active; Google button shows setup status |
| **Public Job APIs** | Remotive, Arbeitnow, The Muse, Greenhouse/Lever public feeds | Built-in HTTPS connectors (optional `ADZUNA_APP_ID` / `ADZUNA_APP_KEY`) | Uses public no-key feeds + marks unavailable feeds in admin API status |
| **Code Execution Sandbox** | Isolated multi-language compilation/execution | `CODE_EXECUTION_API_URL` (e.g., Piston or Judge0 CE) | Safe read-only SQLite sandbox for SQL; clear sandbox-required status for compiled languages if unreachable |
| **SMTP Email** | Verification, password reset, deadline emails | `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD` | Logs/exposes verification token in dev mode only when `APP_ENV=development` |

