# Data sources: swapping simulated for real (D34)

Today every crowd number comes from the **simulator**: throwaway passes admitted through the real
gate path, each event marked `source: "simulated"`. The app's "Simulated data" label is derived from
that field, so it disappears by itself once no simulated source is enabled and no simulated entries
remain in a place's 45-minute window.

Every source writes through the same path: `tickets.admit` → one Postgres transaction (scan row with
`source`, outbox row) → Debezium → `gate.scans` → worker → Redis. Every event must match
[`contracts/gate-scan.v1.json`](contracts/gate-scan.v1.json). The worker validates each one and sends
anything that doesn't match to `gate.scans.dlq` with a reason (metric `citypulse_dlq_events_total`).

| Source (`CROWD_SOURCES` name) | Event `source` | State |
|---|---|---|
| `simulator` | `simulated` | Working (demo rush, scenario) |
| real gates (`POST /api/v1/scans`, `simulated: false`) | `gate_scan` | Working; always on, no switch needed |
| `partner_api` | `partner_api` | Placeholder: contract in `bff/app/sources/partner_api.py` |
| `visitor_report` | `visitor_report` | Placeholder: contract in `bff/app/sources/visitor_report.py` |

## Five steps

1. **Build the adapter.** Fill in `ingest()` in `bff/app/sources/partner_api.py` (or add a new
   module and register it in `bff/app/sources/__init__.py`). Meet the docstring's contract:
   authenticated, rate-limited, validated server-side, aggregate counts only, stable event ids so a
   resent batch is deduped, and every entry written via `tickets.admit` with your `source`.
2. **Prove the contract.** Add tests that your events validate against `gate-scan.v1.json`
   (see `bff/tests/test_scans_integration.py`) and that a resent batch counts once. Run
   `ruff` and `pytest` in `bff/` and `services/occupancy-worker/`.
3. **Switch the config.** In `.env` set `CROWD_SOURCES=partner_api` (drop `simulator`), restart the
   BFF. Check `GET /api/v1/sources`: `simulatedActive` is `false`; demo rush now answers
   409 `SOURCE_DISABLED`.
4. **Purge simulated data.** `hackathon-env/Scripts/python tools/purge_simulated.py` shows what would
   go (dry run). Then add `--yes`. Scans and outbox rows with `source='simulated'` and the simulated
   Redis entries are deleted; passes, real gate scans and dedupe markers are kept.
5. **Watch it go live.** Within one worker tick (10 s) places show `LIVE` with `sources` not
   containing `simulated`, and the "Simulated data" chip disappears. Keep an eye on
   `citypulse_dlq_events_total` and the two alerts in `docs/RUNBOOK.md`.

## Limits (honest)

- Events already published to Kafka are not deleted by the purge; the worker's 45-minute window
  ages them out.
- Capacities are still ILLUSTRATIVE (D16); real percentages need real capacities too.
