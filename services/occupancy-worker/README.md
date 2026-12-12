# occupancy-worker

Consumes `gate.scans` from Redpanda (published by Debezium from the Postgres outbox) and keeps
per-attraction crowd levels in Redis: 45-minute sliding window, hysteresis thresholds,
dedupe by eventId. Ignores `test-attraction` events.

- Run: `../../hackathon-env/Scripts/python -m worker.main` (needs the docker stack up; reads `../../.env`)
- Check: `../../hackathon-env/Scripts/python -m ruff check . && ../../hackathon-env/Scripts/python -m pytest`
