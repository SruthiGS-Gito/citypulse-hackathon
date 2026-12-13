# CityPulse

A city-pass app for Thiruvananthapuram: timed QR entry, live green/amber/red crowd levels, quieter places nearby, and an offline audio walk.

**Built for Brief #08: City Museum Pass, Crowd Meter & Audio Walk App** (Agentic AI & Skills Hackathon).

> Crowd values are **SIMULATED**. Most coordinates and all capacities are **ILLUSTRATIVE**. See `docs/SOURCES.md`.

## Layout
| Path | What |
|---|---|
| `apps/shell` | Expo app (web + iOS + Android, Expo Router). Hosts the MFEs; sidebar on laptop, bottom tabs on phone |
| `apps/mfe-crowd-map` | Crowd & Map MFE (Home, Explore) |
| `apps/mfe-wallet` | Wallet MFE (Pass) |
| `apps/mfe-audio-guide` | Audio Guide MFE |
| `packages/shared` | Design tokens, theme, BFF client, UI primitives |
| `bff` | Python FastAPI Backend-for-Frontend |
| `services` | Python workers (occupancy worker, scan simulator, outbox relay) |
| `infra` | docker-compose (Postgres, MongoDB, Redis, Redpanda) |
| `docs` | SPEC, DESIGN, DECISIONS, SOURCES |

## How to run the demo

All data in the demo is simulated and labelled as such. From the repo root, one terminal each:

```bash
# 1. Infrastructure: Postgres, MongoDB, Redis, Redpanda, Debezium Connect, Prometheus
docker compose --env-file .env -f infra/docker-compose.yml up -d
# first run only (fresh volumes): register CDC and seed Mongo
curl -X POST -H "Content-Type: application/json" --data @infra/debezium/outbox-connector.json http://127.0.0.1:8083/connectors
cd bff && ../hackathon-env/Scripts/python -m app.seed_mongo && cd ..

# 2. BFF (http://localhost:4000, Prometheus metrics at /metrics)
cd bff && ../hackathon-env/Scripts/python -m uvicorn app.main:app --reload --port 4000

# 3. Occupancy worker (Redpanda -> Redis)
cd services/occupancy-worker && ../../hackathon-env/Scripts/python -m worker.main

# 4. App (http://localhost:8081)
cd apps/shell && npx expo start --web
```

One-time: `.env` needs `QR_SIGNING_SECRET` and `GATE_API_KEY` (32+ characters), and
`apps/shell/.env.local` needs `EXPO_PUBLIC_DEMO_GATE_KEY` (the same value as `GATE_API_KEY`).
Templates: `.env.example`, `apps/shell/.env.example`.

**Click path:**
1. **Demo tools → System Intelligence → Run demo scenario.** Within a few seconds four places
   turn Low, Moderate and High (simulated entries through the real scan → Postgres → CDC →
   Redpanda → worker → Redis path); the rest stay "No recent data". The Alerts card shows the
   Prometheus rules (OK / Pending / Firing).
2. **Explore:** every pin shows its name and crowd word; the dotted line is the audio walk.
3. **CityPass:** pick a place and the current slot, **Demo payment**, and a real QR appears.
4. **Demo tools → Gate Scanner:** pick that pass, **Scan ticket** shows Accepted with its latency;
   scan again for `ALREADY_USED`. The live meter moves.
5. **Home:** the CrowdPulse card and map reflect the change; **Show my QR** is one tap away.
6. **Reset demo** (System Intelligence, tap twice) clears Redis crowd state for a clean start.

**Proofs on System Intelligence** (demo, all labelled):
- **Pipeline time:** scan accepted → crowd level updated, from real timestamps.
- **Cache demo:** cold MISS vs warm HIT timing, plus hit ratios. `curl -i http://localhost:4000/api/v1/attractions` shows `X-Cache` and `X-Response-Ms`.
- **Slow gate:** turn it on, then *Send 40 simulated scans*. The p95 alert goes Pending, then Firing about a minute later. *Restore* turns it off.

Monitoring: Prometheus at http://127.0.0.1:9090 (alert rules in `infra/prometheus/alerts.yml`).
Architecture in one page: `docs/ARCHITECTURE.md`.
CI security-scan demo: `docs/CI-DEMO.md`.

## Run locally (no Docker needed yet)

**1. BFF** (terminal 1, from repo root, with the `hackathon-env` venv):
```bash
cd bff
../hackathon-env/Scripts/python -m uvicorn app.main:app --reload --port 4000
```
Check: http://localhost:4000/health and API docs at http://localhost:4000/docs

**2. App in the browser** (terminal 2, from repo root):
```bash
cd apps/shell
npx expo start --web
```
Opens http://localhost:8081. Resize the window below 768 px to see the phone layout (bottom tabs).
To point the app at another BFF: `EXPO_PUBLIC_BFF_URL=http://<host>:4000 npx expo start --web`.

## Checks
```bash
cd bff && ../hackathon-env/Scripts/python -m ruff check . && ../hackathon-env/Scripts/python -m pytest -q
cd services/occupancy-worker && ../../hackathon-env/Scripts/python -m ruff check . && ../../hackathon-env/Scripts/python -m pytest -q
cd apps/shell && npx tsc --noEmit
```
CI (`.github/workflows/ci.yml`) runs these plus the web build, pip-audit, npm audit, Bandit,
CodeQL (only while the repo is public), gitleaks and promtool rule tests.

### Pre-commit hooks (once per clone)
Ruff and gitleaks run on every `git commit` (config: `.pre-commit-config.yaml`, pinned versions):
```bash
hackathon-env/Scripts/pip install -r requirements-ci.txt   # pre-commit 4.7.0
hackathon-env/Scripts/pre-commit install                   # adds the git hook
hackathon-env/Scripts/pre-commit run --all-files           # optional: check everything now
```
The first run downloads the hook tools (gitleaks is built with Go, so it takes a few minutes).

More docs: `docs/RUNBOOK.md` (what to do when an alert fires), `docs/DATA-SOURCES.md`
(swapping simulated data for real), `docs/ROADMAP.md`.
