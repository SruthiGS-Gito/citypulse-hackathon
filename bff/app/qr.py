"""Short-lived signed QR tokens (SPEC §6).

Format:  v1.<base64url(json claims)>.<base64url(HMAC-SHA256(secret, "v1." + claims_part))>

Claims: pid (pass id), aid (attraction), ss / se (slot start / end, epoch seconds),
iat, exp (iat + TTL), jti (unique id per token).

The signature is checked with hmac.compare_digest (constant time) BEFORE the claims are
parsed, so tampered input never reaches the JSON parser. Single use is NOT enforced here:
the database transaction in scans.py is the source of truth for that.

Never log a token. Errors carry only a reason code.
"""

from __future__ import annotations

import base64
import hashlib
import hmac
import json
import time
import uuid
from dataclasses import dataclass

PREFIX = "v1"
MAX_TOKEN_LEN = 1024


class TokenError(Exception):
    """Raised with a reason code: TOKEN_MALFORMED, TOKEN_TAMPERED or TOKEN_EXPIRED."""

    def __init__(self, code: str):
        super().__init__(code)
        self.code = code


@dataclass(frozen=True)
class Claims:
    pid: str
    aid: str
    ss: int
    se: int
    iat: int
    exp: int
    jti: str


def _b64e(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode("ascii")


def _b64d(text: str) -> bytes:
    return base64.urlsafe_b64decode(text + "=" * (-len(text) % 4))


def _sig(secret: bytes, signing_input: str) -> bytes:
    return hmac.new(secret, signing_input.encode("ascii"), hashlib.sha256).digest()


def sign(
    secret: bytes,
    *,
    pass_id: str,
    attraction_id: str,
    slot_start: int,
    slot_end: int,
    ttl_seconds: int = 60,
    now: int | None = None,
) -> tuple[str, int]:
    """Return (token, exp)."""
    iat = int(time.time()) if now is None else now
    claims = {
        "pid": pass_id,
        "aid": attraction_id,
        "ss": slot_start,
        "se": slot_end,
        "iat": iat,
        "exp": iat + ttl_seconds,
        "jti": uuid.uuid4().hex,
    }
    body = _b64e(json.dumps(claims, separators=(",", ":"), sort_keys=True).encode())
    signing_input = f"{PREFIX}.{body}"
    return f"{signing_input}.{_b64e(_sig(secret, signing_input))}", claims["exp"]


def verify(secret: bytes, token: str, *, now: int | None = None) -> Claims:
    """Check format, signature (constant time), then expiry. Raise TokenError on failure."""
    if not isinstance(token, str) or len(token) > MAX_TOKEN_LEN:
        raise TokenError("TOKEN_MALFORMED")
    parts = token.split(".")
    if len(parts) != 3 or parts[0] != PREFIX:
        raise TokenError("TOKEN_MALFORMED")
    try:
        given_sig = _b64d(parts[2])
    except (ValueError, TypeError):
        raise TokenError("TOKEN_MALFORMED") from None

    expected = _sig(secret, f"{parts[0]}.{parts[1]}")
    if not hmac.compare_digest(given_sig, expected):
        raise TokenError("TOKEN_TAMPERED")

    try:
        data = json.loads(_b64d(parts[1]))
        claims = Claims(
            pid=str(data["pid"]),
            aid=str(data["aid"]),
            ss=int(data["ss"]),
            se=int(data["se"]),
            iat=int(data["iat"]),
            exp=int(data["exp"]),
            jti=str(data["jti"]),
        )
    except (ValueError, KeyError, TypeError):
        # Signed by us but unreadable: treat as malformed (should never happen).
        raise TokenError("TOKEN_MALFORMED") from None

    current = int(time.time()) if now is None else now
    if current >= claims.exp:
        raise TokenError("TOKEN_EXPIRED")
    return claims
