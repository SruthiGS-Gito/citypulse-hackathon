"""The gate.scans event contract (docs/contracts/gate-scan.v1.json), for tests and tools."""

from __future__ import annotations

import json
from functools import lru_cache

from app.config import REPO_ROOT

CONTRACT_PATH = REPO_ROOT / "docs" / "contracts" / "gate-scan.v1.json"


@lru_cache
def gate_scan_v1() -> dict:
    return json.loads(CONTRACT_PATH.read_text(encoding="utf-8"))
