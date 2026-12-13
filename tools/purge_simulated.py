"""Delete simulated crowd data before going live. DRY RUN unless you pass --yes.

    hackathon-env/Scripts/python tools/purge_simulated.py          # counts only
    hackathon-env/Scripts/python tools/purge_simulated.py --yes    # deletes

Uses the BFF's settings (.env) for Postgres and Redis. What it removes and keeps:
see bff/app/purge.py.
"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "bff"))

from app.clients import pg_conn, redis_client
from app.purge import purge


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="Remove source='simulated' crowd data.")
    ap.add_argument("--yes", action="store_true", help="really delete (default: dry run)")
    args = ap.parse_args(argv)
    with pg_conn() as conn:
        summary = purge(conn, redis_client(), yes=args.yes)
    print("\n".join(summary.lines()))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
