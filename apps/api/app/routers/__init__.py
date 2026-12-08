"""FastAPI HTTP routers for SceleFlow API."""

from app.routers.assignments import router as assignments_router
from app.routers.auth import router as auth_router
from app.routers.courses import router as courses_router
from app.routers.curriculum import router as curriculum_router
from app.routers.lms import router as lms_router

__all__ = [
    "assignments_router",
    "auth_router",
    "courses_router",
    "curriculum_router",
    "lms_router",
]
