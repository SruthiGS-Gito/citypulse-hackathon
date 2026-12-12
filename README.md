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
cd apps/shell && npx tsc --noEmit
```
