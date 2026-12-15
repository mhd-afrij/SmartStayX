"""Server-side identity verification for SmartStayX chatbot."""
import logging
import os

import requests

logger = logging.getLogger("smartstayx.auth")


class AuthenticationError(PermissionError):
    """Raised when a Bearer token is invalid or cannot be verified."""


class AuthServiceUnavailableError(AuthenticationError):
    """Raised when the Express auth endpoint is unreachable in local dev."""


def is_production():
    return (
        os.getenv("FLASK_ENV", "").lower() == "production"
        or os.getenv("NODE_ENV", "").lower() == "production"
    )


def verify_bearer_token(token):
    """Verify Clerk Bearer JWT via Express `/api/user` and return canonical user_id."""
    clean = str(token or "").strip()
    if not clean:
        return None

    base_url = os.getenv("EXPRESS_API_BASE_URL", "http://127.0.0.1:3000").rstrip("/")
    try:
        resp = requests.get(
            f"{base_url}/api/user",
            headers={"Authorization": f"Bearer {clean}", "Accept": "application/json"},
            timeout=5.0,
        )
    except requests.RequestException as exc:
        logger.warning("Token verification service unreachable: %s", type(exc).__name__)
        raise AuthServiceUnavailableError("Unable to verify authentication token.") from exc

    if resp.status_code in (401, 403):
        raise AuthenticationError("Invalid or expired authentication token.")
    if resp.status_code == 404:
        raise AuthServiceUnavailableError("Auth endpoint not available on configured EXPRESS_API_BASE_URL.")
    if resp.status_code >= 400:
        raise AuthenticationError("Authentication verification failed.")

    data = resp.json() if resp.content else {}
    user = data.get("user") or data.get("data") or {}
    uid = user.get("_id") or user.get("id") or user.get("clerkId")
    if not uid:
        raise AuthenticationError("Verified token missing user identity.")
    return str(uid)


def resolve_request_identity(req, body=None):
    """Resolve (user_id, auth_token) safely without trusting spoofable headers in production."""
    auth_header = req.headers.get("Authorization", "")
    if auth_header.startswith("Bearer "):
        token = auth_header[7:].strip()
        if not token:
            raise AuthenticationError("Empty Bearer token.")
        try:
            uid = verify_bearer_token(token)
            return uid, token
        except AuthServiceUnavailableError:
            if not is_production():
                logger.warning("Express auth verification unavailable in dev; continuing as guest")
                return None, None
            raise

    # Never allow unverified X-User-Id or body.user_id spoofing in production
    if not is_production() and os.getenv("ALLOW_UNVERIFIED_USER_ID", "false").lower() == "true":
        dev_uid = req.headers.get("X-User-Id") or (body or {}).get("user_id") or req.args.get("user_id")
        return (str(dev_uid).strip() or None), None

    return None, None
