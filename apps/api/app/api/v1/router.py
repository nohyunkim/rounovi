from fastapi import APIRouter

from app.api.v1.catalog import router as catalog_router
from app.api.v1.favorites import router as favorites_router
from app.api.v1.health import router as health_router
from app.api.v1.readiness import router as readiness_router
from app.api.v1.sharing import owner_router as sharing_owner_router
from app.api.v1.sharing import public_router as sharing_public_router
from app.api.v1.trips import router as trips_router

api_router = APIRouter(prefix="/api/v1")
api_router.include_router(health_router)
api_router.include_router(readiness_router)
api_router.include_router(catalog_router)
api_router.include_router(favorites_router)
api_router.include_router(trips_router)
api_router.include_router(sharing_owner_router)
api_router.include_router(sharing_public_router)
