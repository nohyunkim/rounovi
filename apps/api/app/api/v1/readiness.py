from typing import Literal

from fastapi import APIRouter, HTTPException, status
from pydantic import BaseModel
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from app.db.session import DatabaseNotConfigured, get_engine

router = APIRouter(tags=["health"])


class ReadinessResponse(BaseModel):
    status: Literal["ready"]


@router.get("/ready", response_model=ReadinessResponse)
def get_readiness() -> ReadinessResponse:
    """Checks that PostgreSQL can answer a minimal query."""
    try:
        with get_engine().connect() as connection:
            connection.execute(text("SELECT 1"))
    except (DatabaseNotConfigured, SQLAlchemyError, ValueError) as error:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database unavailable",
        ) from error
    return ReadinessResponse(status="ready")
