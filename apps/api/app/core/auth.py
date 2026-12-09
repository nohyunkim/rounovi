"""Supabase access-token verification for asymmetric signing keys."""

from __future__ import annotations

import threading
import time
from uuid import UUID

import httpx
import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jwt import PyJWK
from jwt.exceptions import PyJWTError

from app.core.config import get_settings

_bearer = HTTPBearer(auto_error=False)
_ALLOWED_ALGORITHMS = {"ES256", "RS256"}
_JWKS_TTL_SECONDS = 600
_jwks_lock = threading.Lock()
_jwks_cache: dict[str, tuple[float, dict[str, dict]]] = {}


def _unauthorized() -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Valid Supabase access token required",
        headers={"WWW-Authenticate": "Bearer"},
    )


def _fetch_jwks(supabase_url: str, *, force: bool = False) -> dict[str, dict]:
    now = time.monotonic()
    with _jwks_lock:
        cached = _jwks_cache.get(supabase_url)
        if not force and cached and cached[0] > now:
            return cached[1]
        response = httpx.get(
            f"{supabase_url.rstrip('/')}/auth/v1/.well-known/jwks.json",
            timeout=httpx.Timeout(5.0, connect=2.0),
        )
        response.raise_for_status()
        payload = response.json()
        keys = payload.get("keys") if isinstance(payload, dict) else None
        if not isinstance(keys, list):
            raise ValueError("Invalid JWKS document")
        by_id = {
            item["kid"]: item
            for item in keys
            if isinstance(item, dict)
            and isinstance(item.get("kid"), str)
            and item.get("alg") in _ALLOWED_ALGORITHMS
            and item.get("use", "sig") == "sig"
        }
        _jwks_cache[supabase_url] = (now + _JWKS_TTL_SECONDS, by_id)
        return by_id


def verify_access_token(token: str) -> UUID:
    settings = get_settings()
    if not settings.supabase_url:
        raise _unauthorized()
    try:
        header = jwt.get_unverified_header(token)
        algorithm = header.get("alg")
        key_id = header.get("kid")
        # Only select a key from the configured project's JWKS. HS256 and any
        # algorithm supplied by an untrusted token header are never accepted.
        if algorithm not in _ALLOWED_ALGORITHMS or not isinstance(key_id, str):
            raise PyJWTError("Unsupported signing algorithm")
        keys = _fetch_jwks(settings.supabase_url)
        jwk = keys.get(key_id)
        if jwk is None:
            keys = _fetch_jwks(settings.supabase_url, force=True)
            jwk = keys.get(key_id)
        if jwk is None or jwk.get("alg") != algorithm:
            raise PyJWTError("Signing key not found")
        signing_key = PyJWK.from_dict(jwk, algorithm=algorithm).key
        issuer = f"{settings.supabase_url.rstrip('/')}/auth/v1"
        claims = jwt.decode(
            token,
            signing_key,
            algorithms=[algorithm],
            issuer=issuer,
            audience="authenticated",
            options={"require": ["exp", "iss", "aud", "sub"]},
        )
        return UUID(claims["sub"])
    except (PyJWTError, ValueError, KeyError, TypeError, httpx.HTTPError):
        raise _unauthorized() from None


def get_current_user_id(
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer),
) -> UUID:
    if not credentials or credentials.scheme.lower() != "bearer":
        raise _unauthorized()
    return verify_access_token(credentials.credentials)
