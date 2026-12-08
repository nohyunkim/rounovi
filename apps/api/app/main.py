from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api.v1.router import api_router
from app.core.config import get_settings
from app.services.tour_api import TourApiError

settings = get_settings()

app = FastAPI(title=settings.app_name, version="0.1.0")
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
