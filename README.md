# CityPulse

**Built for Brief #08: City Museum Pass, Crowd Meter & Audio Walk App** (Agentic AI & Skills Hackathon, solo entry).

CityPulse is a web app (Expo / React Native Web) for visitors to Thiruvananthapuram's museums,
palaces and gardens. It shows how busy each place is right now (Quiet / Busy / Packed), suggests a
quieter place nearby, sells a timed entry pass with a signed, single-use QR code, and plays a short
read-aloud audio walk. Crowd levels come from gate scans: an accepted scan is written to Postgres
with an outbox row, Debezium (CDC) streams it through Redpanda, a worker updates occupancy in Redis,
and the app picks up the new level within a few seconds (it polls every 3 s; there is no push).

> **Crowd data is simulated.** Scans come from the built-in simulator or the demo staff scanner.
> Most coordinates and all capacities are illustrative. Details: `docs/SOURCES.md`, `docs/DATA-SOURCES.md`.

## The 10 scored items: where to find them

| # | Item | Where |
|---|---|---|
| 1 | Cross-platform UI (Expo / RN Web) | `apps/shell` (Expo Router shell: icon rail on laptop, bottom tabs on phone); `packages/shared` (tokens, UI). Checked at 390, 768 and 1440 px |
| 2 | Three MFEs behind a BFF | `apps/mfe-wallet` (Pass), `apps/mfe-crowd-map` (Home, Explore, CrowdPulse), `apps/mfe-audio-guide` (Audio). MFEs import only `@citypulse/shared`; the shell composes them |
| 3 | BFF REST API | `bff/app/main.py` (FastAPI, `/api/v1/...`); live API docs at http://localhost:4000/docs |
| 4 | Redis cache | Cache-aside for content in `bff/app/content.py` (`X-Cache: HIT/MISS` header); Redis also holds occupancy, rate-limit buckets and visitor reports |
| 5 | Postgres + MongoDB | Postgres: passes, scans, outbox (`bff/app/tickets.py`, `infra/postgres/`). MongoDB: attractions and audio stops (`bff/app/content.py`, `bff/app/seed_mongo.py`) |
| 6 | Event streaming + CDC on gate scans | Debezium outbox connector `infra/debezium/outbox-connector.json` → Redpanda → `services/occupancy-worker` (sliding window, hysteresis, idempotent per event) |
| 7 | Code review + security scans in CI | `.github/workflows/ci.yml`: ruff, pytest, typecheck, web build, pip-audit, npm audit, Bandit, gitleaks, promtool; CodeQL only while the repo is public. Seeded demo issue: `ci-demo/` and `docs/CI-DEMO.md` |
| 8 | Logging, metrics, alert | JSON logs with request ids (`bff/app/obs.py`), Prometheus `/metrics` (`bff/app/metrics.py`), alert rules `ScanLatencyP95High` and `NoCrowdData` in `infra/prometheus/alerts.yml`, what to do: `docs/RUNBOOK.md` |
| 9 | Scaling strategy (slides) | **Not in the repo yet.** `docs/slides/` holds only a README; notes so far in `docs/ARCHITECTURE.md` and `docs/ROADMAP.md` |
| 10 | Legacy Java/SOAP reconciliation (slides) | **Not in the repo yet.** Scope is recorded in `docs/DECISIONS.md` (nightly reconciliation of daily entry counts) |

Architecture on one page: `docs/ARCHITECTURE.md`. Every decision in plain words: `docs/DECISIONS.md`.

## How to start it

From the repo root, one terminal each. One-time setup: `.env` needs `QR_SIGNING_SECRET` and
`GATE_API_KEY` (32+ characters) plus the database passwords, and `apps/shell/.env.local` needs
`EXPO_PUBLIC_DEMO_GATE_KEY` (the same value as `GATE_API_KEY`). Templates: `.env.example`,
`apps/shell/.env.example`.

```bash
# 1. Infrastructure: Postgres, MongoDB, Redis, Redpanda, Debezium Connect, Prometheus
docker compose --env-file .env -f infra/docker-compose.yml up -d
#    first run only (fresh volumes): register CDC and seed Mongo
curl -X POST -H "Content-Type: application/json" --data @infra/debezium/outbox-connector.json http://127.0.0.1:8083/connectors
cd bff && ../hackathon-env/Scripts/python -m app.seed_mongo && cd ..

# 2. BFF (http://localhost:4000)
cd bff && ../hackathon-env/Scripts/python -m uvicorn app.main:app --reload --port 4000

# 3. Occupancy worker (Redpanda -> Redis)
cd services/occupancy-worker && ../../hackathon-env/Scripts/python -m worker.main

# 4. App (http://localhost:8081)
cd apps/shell && npx expo start --web
```

**Demo click path** (the demo tools are in the profile menu, top right):
1. **Profile menu → Run demo scenario.** Within a few seconds some places turn Quiet, Busy or
   Packed (simulated entries through the real scan → Postgres → CDC → Redpanda → worker → Redis path).
2. **Explore:** tap a pin; the card offers Listen (audio walk), Directions and Book pass.
3. **Pass:** search for a place, pick a time, **Demo payment**. A real, refreshing QR code appears.
4. **Profile menu → Staff scanner:** tap the booked pass under **Use a booked pass**. A green
   **Accepted** shows the latency and the crowd meter moves. A pasted fake code shows a red **Rejected**.
5. **Profile menu → System Intelligence:** pipeline timing, cache HIT/MISS, alert states.
   **Reset demo** clears the simulated crowd state.

## What is simulated

- All crowd levels in the demo: simulated scans (simulator, demo scenario, rush) and the demo
  staff scanner. Simulated entries are flagged `simulated` end to end, and the app shows a
  "Demo data" chip.
- "Earlier today" uses simulated history; "+1 h to +3 h" is a simple projection from that history,
  not a forecasting model.
- Payment is a demo button: ₹0, no card details.
- Audio is read aloud by the device's own voice from draft scripts (not recordings, not yet reviewed).
- Visitor crowd reports are real input but are shown separately and expire after 45 minutes.

## What is not built

- Admin console, sign-up / accounts (everyone is a guest with a random device id)
- A real forecasting model; opening hours and events data
- Native phone builds (the code is Expo, but only the web build is tested)
- Real deployment (everything runs on one machine)
- The slides for items 9 and 10
- `services/scan-simulator` and `services/outbox-relay` are README stubs: the simulator lives in
  the BFF (`bff/app/sources/simulator.py`, `bff/app/demo.py`), and real CDC made the relay fallback unnecessary
- Malayalam audio (shown as "Coming soon"); camera QR scanning is untested (needs a browser with BarcodeDetector)

## Layout
| Path | What |
|---|---|
| `apps/shell` | Expo app shell (Expo Router). Hosts the MFEs |
| `apps/mfe-crowd-map` | Crowd & Map MFE (Home, Explore, CrowdPulse) |
| `apps/mfe-wallet` | Wallet MFE (Pass) |
| `apps/mfe-audio-guide` | Audio Guide MFE |
| `packages/shared` | Design tokens, theme, BFF client, UI primitives |
| `bff` | Python FastAPI Backend-for-Frontend |
| `services/occupancy-worker` | Python worker: Redpanda -> Redis occupancy |
| `infra` | docker-compose, Debezium connector, Postgres migrations, Prometheus rules |
| `docs` | SPEC, ARCHITECTURE, DECISIONS, DESIGN, SOURCES, DATA-SOURCES, RUNBOOK, PROGRESS |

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
