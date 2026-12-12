"""QR token: signature, expiry, tamper detection. No services needed."""

import base64
import json

import pytest

from app import qr

SECRET = b"k" * 32
NOW = 1_800_000_000


def _token(**kw):
    args = dict(pass_id="p1", attraction_id="napier-museum", slot_start=NOW, slot_end=NOW + 3600)
    args.update(kw)
    return qr.sign(SECRET, ttl_seconds=60, now=NOW, **args)[0]


def test_round_trip():
    claims = qr.verify(SECRET, _token(), now=NOW + 10)
    assert (claims.pid, claims.aid, claims.exp) == ("p1", "napier-museum", NOW + 60)


def test_each_token_has_a_unique_id():
    a = qr.verify(SECRET, _token(), now=NOW)
    b = qr.verify(SECRET, _token(), now=NOW)
    assert a.jti != b.jti


def test_tampered_claims_are_rejected():
    prefix, body, sig = _token().split(".")
    data = json.loads(base64.urlsafe_b64decode(body + "=" * (-len(body) % 4)))
    data["aid"] = "thiruvananthapuram-zoo"  # try to move the pass to another venue
    forged = base64.urlsafe_b64encode(json.dumps(data).encode()).rstrip(b"=").decode()
    with pytest.raises(qr.TokenError) as e:
        qr.verify(SECRET, f"{prefix}.{forged}.{sig}", now=NOW)
    assert e.value.code == "TOKEN_TAMPERED"


def test_flipped_signature_is_rejected():
    token = _token()
    flipped = token[:-2] + ("A" if token[-2] != "A" else "B") + token[-1]
    with pytest.raises(qr.TokenError) as e:
        qr.verify(SECRET, flipped, now=NOW)
    assert e.value.code == "TOKEN_TAMPERED"


def test_wrong_secret_is_rejected():
    with pytest.raises(qr.TokenError) as e:
        qr.verify(b"other" * 8, _token(), now=NOW)
    assert e.value.code == "TOKEN_TAMPERED"


def test_expired_token_is_rejected():
    token = _token()
    with pytest.raises(qr.TokenError) as e:
        qr.verify(SECRET, token, now=NOW + 60)
    assert e.value.code == "TOKEN_EXPIRED"


@pytest.mark.parametrize("bad", ["", "abc", "v2.a.b", "v1.a", "v1.a.b.c", "v1.!!.@@", "x" * 2000])
def test_malformed_tokens(bad):
    with pytest.raises(qr.TokenError) as e:
        qr.verify(SECRET, bad, now=NOW)
    assert e.value.code in ("TOKEN_MALFORMED", "TOKEN_TAMPERED")
