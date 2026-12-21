"""Shared Express backend HTTP client with connection pooling and safe GET retries."""
import logging
import os
import time

import requests
from requests.adapters import HTTPAdapter

logger = logging.getLogger("smartstayx.backend_client")

_ORIG_REQUESTS_REQUEST = requests.request
_SESSION = None


def _get_session():
    global _SESSION
    if _SESSION is None:
        session = requests.Session()
        adapter = HTTPAdapter(pool_connections=16, pool_maxsize=32)
        session.mount("http://", adapter)
        session.mount("https://", adapter)
        _SESSION = session
    return _SESSION


def close_http_session():
    """Close pooled HTTP connections during graceful shutdown."""
    global _SESSION
    if _SESSION is not None:
        try:
            _SESSION.close()
        except Exception:
            pass
        _SESSION = None


def get_api_base_url():
    return os.getenv("EXPRESS_API_BASE_URL", "http://127.0.0.1:3000").rstrip("/")


def get_api_timeout():
    return float(os.getenv("EXPRESS_API_TIMEOUT", "10"))


def err(code, message, details=None):
    payload = {"ok": False, "error": {"code": code, "message": message}}
    if details is not None:
        payload["error"]["details"] = details
    return payload


def ok(data):
    return {"ok": True, "data": data}


def api_request(
    method,
    path,
    *,
    params=None,
    json_body=None,
    auth_token=None,
    headers=None,
    timeout=None,
):
    """Call Express backend API with pooling, safe GET retries, and uniform error mapping.

    Never retries non-idempotent methods (POST/PUT/PATCH/DELETE).
    Handles both HTTP 4xx/5xx errors and Express HTTP 200 `{success: false, message}` responses.
    """
    upper_method = method.upper()
    url = f"{get_api_base_url()}{path}"
    req_headers = {"Accept": "application/json"}
    if headers:
        req_headers.update(headers)
    if auth_token:
        req_headers["Authorization"] = f"Bearer {auth_token}"

    effective_timeout = float(timeout if timeout is not None else get_api_timeout())
    max_attempts = 2 if upper_method == "GET" else 1
    requester = _get_session().request if requests.request is _ORIG_REQUESTS_REQUEST else requests.request

    resp = None
    for attempt in range(max_attempts):
        try:
            resp = requester(
                method=upper_method,
                url=url,
                params=params,
                json=json_body,
                headers=req_headers,
                timeout=effective_timeout,
            )
            if upper_method == "GET" and resp.status_code in (502, 503, 504) and attempt + 1 < max_attempts:
                time.sleep(0.15)
                continue
            break
        except requests.Timeout:
            if upper_method == "GET" and attempt + 1 < max_attempts:
                time.sleep(0.15)
                continue
            logger.warning("Express API timeout on %s %s", upper_method, path)
            return None, err("API_TIMEOUT", "Backend service timed out. Please try again.")
        except requests.RequestException as exc:
            if upper_method == "GET" and attempt + 1 < max_attempts:
                time.sleep(0.15)
                continue
            logger.warning("Express API connection error on %s %s: %s", upper_method, path, type(exc).__name__)
            return None, err("API_UNAVAILABLE", "Backend service is currently unavailable.")

    try:
        data = resp.json()
    except ValueError:
        data = {}

    if resp.status_code in (401, 403):
        return None, err("UNAUTHORIZED", data.get("message") or "Authentication or authorization failed.")
    if resp.status_code == 404:
        return None, err("NOT_FOUND", data.get("message") or "Requested resource was not found.")
    if resp.status_code == 409:
        return None, err("CONFLICT", data.get("message") or "Resource conflict; please retry.")
    if resp.status_code == 429:
        return None, err("RATE_LIMITED", data.get("message") or "Too many requests. Please wait.")
    if resp.status_code >= 400:
        return None, err("BACKEND_ERROR", data.get("message") or f"Request rejected (HTTP {resp.status_code}).")

    # Express `protect` and several controllers return HTTP 200 with `{success: false, message}`
    if isinstance(data, dict) and data.get("success") is False:
        msg = str(data.get("message") or "Request failed.")
        lower = msg.lower()
        if "not authenticated" in lower or "not authorized" in lower or "unauthorized" in lower or "forbidden" in lower:
            return None, err("UNAUTHORIZED", msg)
        if "not found" in lower:
            return None, err("NOT_FOUND", msg)
        if "not available" in lower or "already booked" in lower:
            return None, err("UNAVAILABLE", msg)
        return None, err("BACKEND_ERROR", msg)

    return data, None
