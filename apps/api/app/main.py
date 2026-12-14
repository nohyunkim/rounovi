import logging

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware

from app.api.v1.router import api_router
from app.core.config import get_settings
from app.services.tour_api import TourApiError

settings = get_settings()
logger = logging.getLogger(__name__)


class UnhandledErrorMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        try:
            return await call_next(request)
        except Exception as error:
            # Exception messages can contain upstream URLs with credentials.
            logger.error(
                "Unhandled API failure on %s %s (%s)",
                request.method,
                request.url.path,
                type(error).__name__,
            )
            return JSONResponse(
                status_code=500,
                content={"code": "internal_error", "detail": "Service is temporarily unavailable"},
            )

app = FastAPI(title=settings.app_name, version="0.1.0")
# Catch unexpected failures inside CORS so browsers receive the real 500 status.
app.add_middleware(UnhandledErrorMiddleware)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_origins,
    allow_credentials=False,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)
app.include_router(api_router)


@app.exception_handler(TourApiError)
async def tour_api_error_handler(_request, error: TourApiError) -> JSONResponse:
    status_code = {
        "not_configured": 503,
        "quota": 429,
        "timeout": 504,
        "invalid_response": 502,
        "upstream": 502,
    }.get(error.kind, 502)
    return JSONResponse(
        status_code=status_code,
        content={"code": error.kind, "detail": "Tourism data is temporarily unavailable"},
    )
