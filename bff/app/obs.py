"""Request correlation and structured logs.

Every HTTP request gets an X-Request-Id (32 hex chars, generated here; a client-supplied value
is ignored so ids can't be forged into our logs). The id is kept in a context variable, added
to every `citypulse.*` log line (JSON, one object per line), returned in the response header,
and written into the scan's outbox event (`requestId`), so the worker's log for that event
carries the same id.
"""

from __future__ import annotations

import json
import logging
import re
import uuid
from contextvars import ContextVar
from datetime import UTC, datetime

request_id: ContextVar[str | None] = ContextVar("request_id", default=None)

_TOKEN_RE = re.compile(r"v1\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}")


def new_request_id() -> str:
    return uuid.uuid4().hex


class RedactTokens(logging.Filter):
    """Belt and braces: we never pass tokens to the logger, but redact any that slip in."""

    def filter(self, record: logging.LogRecord) -> bool:
        msg = record.getMessage()
        if _TOKEN_RE.search(msg):
            record.msg, record.args = _TOKEN_RE.sub("[REDACTED_TOKEN]", msg), ()
        return True


class JsonFormatter(logging.Formatter):
    def format(self, record: logging.LogRecord) -> str:
        out = {
            "ts": datetime.fromtimestamp(record.created, UTC).isoformat(timespec="milliseconds"),
            "level": record.levelname,
            "logger": record.name,
            "msg": record.getMessage(),
            "requestId": getattr(record, "requestId", None) or request_id.get(),
        }
        if record.exc_info:
            out["exc"] = self.formatException(record.exc_info)
        return json.dumps(out, ensure_ascii=False)


def configure_logging(logger_name: str = "citypulse") -> logging.Logger:
    """JSON lines for our own loggers; idempotent (safe under uvicorn --reload)."""
    root = logging.getLogger(logger_name)
    if not any(getattr(h, "_citypulse", False) for h in root.handlers):
        h = logging.StreamHandler()
        h._citypulse = True  # type: ignore[attr-defined]
        h.setFormatter(JsonFormatter())
        h.addFilter(RedactTokens())
        root.addHandler(h)
        root.setLevel(logging.INFO)
        root.propagate = False
    return root
