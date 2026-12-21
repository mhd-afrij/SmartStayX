"""The web server. Run:  python app.py"""
import atexit
import logging
import os
import time
from collections import defaultdict, deque

from dotenv import load_dotenv

load_dotenv()

from flask import Flask, jsonify, request, send_from_directory  # noqa: E402

import agent  # noqa: E402
from auth import AuthenticationError, is_production, resolve_request_identity  # noqa: E402
from chat_store import SessionExpiredError, get_history, sanitize_text  # noqa: E402
from db import DatabaseError, init_db, is_connected  # noqa: E402
from services.backend_client import api_request, close_http_session  # noqa: E402
from smartstayx_mcp.security import rate_limiter  # noqa: E402
from smartstayx_mcp.security.rate_limit import ping_redis  # noqa: E402
from smartstayx_mcp.server import registry as mcp_registry, validate_environment  # noqa: E402

logging.basicConfig(level=os.getenv("LOG_LEVEL", "INFO"))
logger = logging.getLogger("smartstayx.app")

validate_environment()
app = Flask(__name__, static_folder="static", static_url_path="/static")
init_db()
atexit.register(close_http_session)

_DEFAULT_ORIGINS = "http://localhost:5173" if is_production() else "*"
ALLOWED_ORIGINS = [
    o.strip()
    for o in (os.getenv("ALLOWED_ORIGINS") or os.getenv("ALLOWED_ORIGIN") or _DEFAULT_ORIGINS).split(",")
    if o.strip()
]
HITS = defaultdict(deque)          # ip -> recent request times (protects your free quota)
MAX_PER_MINUTE = 15


@app.after_request
def cors(resp):
    origin = request.headers.get("Origin", "")
    if "*" in ALLOWED_ORIGINS:
        resp.headers["Access-Control-Allow-Origin"] = "*"
    elif origin in ALLOWED_ORIGINS:
        resp.headers["Access-Control-Allow-Origin"] = origin
        resp.headers["Vary"] = "Origin"
    resp.headers["Access-Control-Allow-Headers"] = "Content-Type, Authorization"
    resp.headers["Access-Control-Allow-Methods"] = "GET, POST, OPTIONS"
    return resp


@app.get("/")
def home():
    return send_from_directory("static", "demo.html")


@app.get("/health")
def health():
    _, backend_err = api_request("GET", "/health", timeout=2.0)
    return {
        "ok": True,
        "service": "smartstayx-chatbot",
        "mongodb": is_connected(),
        "redis": ping_redis(),
        "express_backend": backend_err is None,
        "mcp_tools": len(mcp_registry.tools),
    }


@app.get("/chat/history")
def chat_history():
    session_id = request.args.get("session_id", "")
    try:
        user_id, _ = resolve_request_identity(request)
        limit = int(request.args.get("limit", 30))
        skip = int(request.args.get("skip", 0))
        messages = get_history(session_id, user_id=user_id, limit=limit, skip=skip)
        for m in messages:
            if m.get("timestamp") is not None:
                m["timestamp"] = m["timestamp"].isoformat()
            if m.get("expires_at") is not None:
                m["expires_at"] = m["expires_at"].isoformat()
        return jsonify(session_id=session_id, messages=messages)
    except AuthenticationError as exc:
        return jsonify(error=str(exc)), 401
    except ValueError as exc:
        return jsonify(error=str(exc)), 400
    except PermissionError:
        return jsonify(error="Forbidden: session belongs to another user."), 403
    except SessionExpiredError:
        return jsonify(error="Session has expired."), 410
    except DatabaseError:
        return jsonify(error="Database temporarily unavailable."), 503


@app.route("/chat", methods=["POST", "OPTIONS"])
def chat():
    if request.method == "OPTIONS":
        return ("", 204)
    ip = request.headers.get("X-Forwarded-For", request.remote_addr or "?").split(",")[0].strip()
    now, q = time.time(), HITS[ip]
    while q and now - q[0] > 60:
        q.popleft()
    if len(q) >= MAX_PER_MINUTE:
        return jsonify(reply="Too many messages. Please wait a minute."), 429
    q.append(now)

    data = request.get_json(silent=True) or {}
    text = sanitize_text(data.get("message", ""), max_len=500)
    session_id = str(data.get("session_id", ""))[:64] or ip
    language = sanitize_text(data.get("language", "en"), max_len=16) or "en"
    if not text:
        return jsonify(reply="Please type a message."), 400

    try:
        user_id, auth_token = resolve_request_identity(request, body=data)
        reply = agent.chat(session_id, text, user_id=user_id, language=language, auth_token=auth_token)
        return jsonify(reply=reply, session_id=session_id)
    except AuthenticationError as exc:
        return jsonify(reply=str(exc)), 401
    except ValueError as exc:
        return jsonify(reply=str(exc)), 400
    except PermissionError:
        return jsonify(reply="Forbidden: session belongs to another user."), 403
    except SessionExpiredError:
        return jsonify(reply="Your chat session has expired. Please start a new session."), 410
    except DatabaseError:
        logger.error("Chat failed due to database error")
        return jsonify(reply="Service temporarily unavailable. Please try again shortly."), 503


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=int(os.getenv("PORT", 8000)), debug=False)
