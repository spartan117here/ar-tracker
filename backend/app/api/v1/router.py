from fastapi import APIRouter

from app.api.v1.endpoints import ar_requests, auth, branches, dashboard, health, pending, sync

api_router = APIRouter()
api_router.include_router(health.router)
api_router.include_router(auth.router)
api_router.include_router(dashboard.router)
api_router.include_router(ar_requests.router)
api_router.include_router(pending.router)
api_router.include_router(branches.router)
api_router.include_router(sync.router)
