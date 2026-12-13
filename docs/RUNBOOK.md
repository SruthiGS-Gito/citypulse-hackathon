# Runbook: CityPulse alerts

Two alerts, defined in `infra/prometheus/alerts.yml` and tested in `alerts_test.yml`. Their state
shows on **System Intelligence** (demo tools) and at http://localhost:9090/alerts.

Every BFF response carries an `X-Request-Id`, and every log line (BFF and worker) is one JSON object
with a `requestId`. For one scan, the same id appears in the BFF's "scan admitted" line, in the
outbox event, and in the worker's "scan counted" line, so `grep <id>` follows it end to end.

---

## ScanLatencyP95High: slow scans

**What it means.** For at least 1 minute, 95 % of ticket checks at the gate took longer than
150 ms (`citypulse_scan_latency_seconds`, both real and simulated scans). Visitors wait at the gate.

**How to check.**
1. System Intelligence → "Scan latency p95" tile and the Slow-gate card. If "Slow gate" is on, this
   is the demo (it adds 200 ms on purpose) and the alert is expected.
2. `curl -s localhost:4000/metrics | grep citypulse_scan_latency` – which source (`gate` or
   `simulated`) is slow?
3. BFF logs: look for `scan rejected`/`scan admitted` lines with long gaps, or errors.
4. Postgres: `docker compose --env-file .env -f infra/docker-compose.yml ps postgres` (healthy?),
   then look for lock waits: `SELECT count(*) FROM pg_stat_activity WHERE wait_event_type = 'Lock';`

**How to fix.**
- Demo slow gate on → press **Restore** (or wait: it turns itself off after 15 minutes).
- Postgres unhealthy or slow → restart it (`docker compose ... restart postgres`); the BFF
  reconnects per request.
- One gate hammering → the token-bucket limit (429s) protects the rest; check the gate key in use.
- The alert clears by itself 1 minute after p95 drops back under 150 ms.

---

## NoCrowdData: no crowd data for 10 minutes

**What it means.** For 10 minutes no attraction has had fresh crowd data
(`citypulse_attractions_with_crowd_data == 0`). The app shows "No recent data" everywhere, so
visitors get no crowd guidance. Usually the pipeline is broken somewhere between the scan and Redis;
at quiet times (night) it can also simply mean nobody entered.

**How to check, in pipeline order.**
1. Are scans arriving? `SELECT max(scanned_at) FROM scans;` If old, no gates are scanning (or the
   simulator is off: `GET /api/v1/sources`).
2. Is Debezium running? `curl -s localhost:8083/connectors/citypulse-outbox/status` → connector and
   task `RUNNING`.
3. Is the worker running and reading? Its log prints a JSON line per counted scan and
   `worker started`. Check `citypulse_dlq_events_total`: if it climbs, events are being rejected by
   the contract (see `docs/contracts/gate-scan.v1.json`); read them with
   `docker compose ... exec redpanda rpk topic consume gate.scans.dlq -n 5`.
4. Redis: `docker compose ... exec redis redis-cli --no-auth-warning -a "$REDIS_PASSWORD" keys 'crowd:*'`
   (run in a shell where the variable is set; never paste the password into chat or logs).

**How to fix.**
- Debezium task FAILED → `curl -X POST localhost:8083/connectors/citypulse-outbox/restart?includeTasks=true`.
  After `docker compose down -v`, re-register: see README "How to run the demo".
- Worker stopped → start it again (`python -m worker.main` in `services/occupancy-worker`). It resumes
  from its committed offset; dedupe stops double counting.
- Events in the DLQ → fix the producer so it matches the contract; dead-lettered events are not
  replayed automatically.
- Nobody scanning (night, demo idle) → expected; for a demo, run the simulated scenario.

---

Other signals worth watching (no alert yet): cache hit ratio (`citypulse_cache_requests_total`), data age (`citypulse_crowd_data_age_seconds`), pipeline time
scan → Redis (System Intelligence "Pipeline" card), and `citypulse_dlq_events_total`.
