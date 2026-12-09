from datetime import datetime, timedelta, timezone
from uuid import uuid4

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import ec, rsa
from fastapi import HTTPException
from fastapi.testclient import TestClient

from app.core import auth
from app.core.config import get_settings
from app.main import app


@pytest.fixture
def signing_setup(monkeypatch):
    url = "https://rounovi-test.supabase.co"
    monkeypatch.setenv("SUPABASE_URL", url)
    get_settings.cache_clear()
    private_key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    jwk = jwt.algorithms.RSAAlgorithm.to_jwk(private_key.public_key(), as_dict=True)
    jwk.update({"kid": "test-key", "alg": "RS256", "use": "sig"})
    monkeypatch.setattr(auth, "_fetch_jwks", lambda _url, force=False: {"test-key": jwk})
    yield url, private_key
    get_settings.cache_clear()


def make_token(url, private_key, *, sub=None, exp=None, issuer=None, audience="authenticated"):
    return jwt.encode(
        {
            "sub": str(sub or uuid4()),
            "iss": issuer or f"{url}/auth/v1",
            "aud": audience,
            "exp": exp or datetime.now(timezone.utc) + timedelta(minutes=5),
            "iat": datetime.now(timezone.utc),
        },
        private_key,
        algorithm="RS256",
        headers={"kid": "test-key"},
    )


def test_valid_supabase_access_token_returns_only_verified_uuid(signing_setup):
    url, private_key = signing_setup
    user_id = uuid4()
    assert auth.verify_access_token(make_token(url, private_key, sub=user_id)) == user_id


def test_supabase_es256_signing_key_is_verified(monkeypatch):
    url = "https://rounovi-test.supabase.co"
    monkeypatch.setenv("SUPABASE_URL", url)
    get_settings.cache_clear()
    private_key = ec.generate_private_key(ec.SECP256R1())
    jwk = jwt.algorithms.ECAlgorithm.to_jwk(private_key.public_key(), as_dict=True)
    jwk.update({"kid": "ec-key", "alg": "ES256", "use": "sig"})
    monkeypatch.setattr(auth, "_fetch_jwks", lambda _url, force=False: {"ec-key": jwk})
    user_id = uuid4()
    token = jwt.encode(
        {
            "sub": str(user_id),
            "iss": f"{url}/auth/v1",
            "aud": "authenticated",
            "exp": datetime.now(timezone.utc) + timedelta(minutes=5),
        },
        private_key,
        algorithm="ES256",
        headers={"kid": "ec-key"},
    )
    assert auth.verify_access_token(token) == user_id
    get_settings.cache_clear()


def test_forged_signature_is_rejected(signing_setup):
    url, private_key = signing_setup
    token = make_token(url, private_key)
    forged = token[:-1] + ("a" if token[-1] != "a" else "b")
    with pytest.raises(HTTPException) as error:
        auth.verify_access_token(forged)
    assert error.value.status_code == 401


@pytest.mark.parametrize(
    "claims",
    [
        {"exp": datetime.now(timezone.utc) - timedelta(minutes=5)},
        {"issuer": "https://attacker.example/auth/v1"},
        {"audience": "service_role"},
    ],
)
def test_expired_wrong_issuer_or_audience_is_rejected(signing_setup, claims):
    url, private_key = signing_setup
    with pytest.raises(HTTPException) as error:
        auth.verify_access_token(make_token(url, private_key, **claims))
    assert error.value.status_code == 401


def test_legacy_hs256_is_rejected(signing_setup):
    url, _ = signing_setup
    token = jwt.encode(
        {"sub": str(uuid4()), "iss": f"{url}/auth/v1", "aud": "authenticated",
         "exp": datetime.now(timezone.utc) + timedelta(minutes=5)},
        "test-signing-key-that-is-not-a-secret-123456",
        algorithm="HS256",
    )
    with pytest.raises(HTTPException) as error:
        auth.verify_access_token(token)
    assert error.value.status_code == 401


def test_favorites_endpoint_requires_authentication(monkeypatch):
    monkeypatch.delenv("SUPABASE_URL", raising=False)
    get_settings.cache_clear()
    response = TestClient(app).get("/api/v1/me/favorites")
    get_settings.cache_clear()
    assert response.status_code == 401
