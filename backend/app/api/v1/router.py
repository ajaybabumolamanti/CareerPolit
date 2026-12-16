from fastapi import APIRouter

from app.api.v1 import (
    admin,
    applications,
    auth,
    career,
    coding,
    companies,
    dashboard,
    interviews,
    jobs,
    notifications,
    placement,
    resumes,
)

api_router = APIRouter(prefix="/api/v1")

api_router.include_router(auth.router)
api_router.include_router(dashboard.router)
api_router.include_router(jobs.router)
api_router.include_router(resumes.router)
api_router.include_router(interviews.router)
api_router.include_router(placement.router)
api_router.include_router(companies.router)
api_router.include_router(coding.router)
api_router.include_router(career.router)
api_router.include_router(applications.router)
api_router.include_router(notifications.router)
api_router.include_router(admin.router)

