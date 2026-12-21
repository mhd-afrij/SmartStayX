"""Shared Express backend HTTP client for SmartStayX MCP tools."""
import logging
import os
import requests

logger = logging.getLogger("smartstayx.backend_client")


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
    """Call Express backend API with timeout, sanitized headers, and uniform error mapping.

    Handles both HTTP 4xx/5xx errors and Express HTTP 200 `{success: false, message}` responses.
    """
    url = f"{get_api_base_url()}{path}"
    req_headers = {"Accept": "application/json"}
    if headers:
        req_headers.update(headers)
    if auth_token:
        req_headers["Authorization"] = f"Bearer {auth_token}"

    effective_timeout = float(timeout if timeout is not None else get_api_timeout())
    try:
        resp = requests.request(
            method=method.upper(),
            url=url,
            params=params,
            json=json_body,
            headers=req_headers,
            timeout=effective_timeout,
        )
    except requests.Timeout:
        logger.warning("Express API timeout on %s %s", method, path)
        return None, err("API_TIMEOUT", "Backend service timed out. Please try again.")
    except requests.RequestException as exc:
        logger.warning("Express API connection error on %s %s: %s", method, path, type(exc).__name__)
        return None, err("API_UNAVAILABLE", "Backend service is currently unavailable.")

    try:
        data = resp.json()
    except ValueError:
        data = {}

    if resp.status_code in (401, 403):
        return None, err("UNAUTHORIZED", data.get("message") or "Authentication or authorization failed.")
    if resp.status_code == 404:
        return None, err("NOT_FOUND", data.get("message") or "Requested resource was not found.")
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
