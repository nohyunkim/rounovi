from typing import Literal

from fastapi import APIRouter
from pydantic import BaseModel

router = APIRouter(tags=["health"])


class HealthResponse(BaseModel):
    status: Literal["ok"]
    service: str


@router.get("/health", response_model=HealthResponse)
def get_health() -> HealthResponse:
    """Checks only that the API process can serve requests."""
    return HealthResponse(status="ok", service="rounovi-api")
