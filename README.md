Drive link: https://drive.google.com/drive/folders/1Ybj1vfxG4GJ00uAChTyLySy3OYMA1sAT

Slides: [docs/slides/deck.pdf](docs/slides/deck.pdf)

# CityPulse

CityPulse is a city-pass app for Thiruvananthapuram (Hackathon Brief #08). Visitors book a timed, signed QR pass, see how busy 12 places are (Quiet, Busy, Packed), get quieter places within 5 km, and take an audio walk. A gate scan is saved to Postgres with an outbox row in one transaction, Debezium CDC streams it through Redpanda, a worker updates the crowd level in Redis, and the app shows the new level within seconds.

| # | Scored item | Where |
|---|---|---|
| 1 | Cross-platform UI | `apps/shell` (Expo + React Native Web) |
| 2 | Three MFEs behind a BFF | `apps/mfe-wallet`, `apps/mfe-crowd-map`, `apps/mfe-audio-guide`, shared kit `packages/shared` |
| 3 | BFF REST API | `bff/app/main.py` (FastAPI, `/api/v1/*`) |
| 4 | Redis cache | `bff/app/main.py` (content cache, `X-Cache` header) |
| 5 | Postgres + MongoDB | `infra/postgres/migrations`, `bff/app/content.py`, `bff/app/seed_mongo.py` |
| 6 | Event streaming + CDC | `infra/debezium/outbox-connector.json` → Redpanda → `services/occupancy-worker` |
| 7 | Code review + security scans | `.github/workflows/ci.yml` (ruff, pytest, Bandit, pip-audit, gitleaks) |
| 8 | Logging, metrics, alerts | `bff/app/prom.py`, `infra/prometheus/alerts.yml`, `docs/RUNBOOK.md` |
| 9 | Scaling strategy | slide 34 of `docs/slides/deck.pdf` |
| 10 | Legacy Java/SOAP reconciliation | slide 35 of `docs/slides/deck.pdf` |

## Screenshots:

<img width="1920" height="1080" alt="image" src="https://github.com/user-attachments/assets/a800e37c-d426-4635-a418-88c9f0508674" />
<img width="1920" height="1080" alt="image" src="https://github.com/user-attachments/assets/0181755c-8c1d-4846-a10a-88dbc3370875" />
<img width="1920" height="1080" alt="image" src="https://github.com/user-attachments/assets/6bd2183f-7f47-42a9-b4c4-1012fdaa8c4b" />
<img width="1920" height="1080" alt="image" src="https://github.com/user-attachments/assets/3fd869a0-18e5-4adf-80ad-7e8c3451d89b" />
<img width="1920" height="1080" alt="image" src="https://github.com/user-attachments/assets/0d04367c-8c1f-481e-886b-0bc22cb0da4e" />



## Start it (four terminals, from the repo root)

```bash
docker compose --env-file .env -f infra/docker-compose.yml up -d
cd bff && ../hackathon-env/Scripts/python -m uvicorn app.main:app --reload --port 4000
cd services/occupancy-worker && ../../hackathon-env/Scripts/python -m worker.main
cd apps/shell && npx expo start --web
```

First run on fresh volumes only, after Docker is up:

```bash
curl -X POST -H "Content-Type: application/json" --data @infra/debezium/outbox-connector.json http://127.0.0.1:8083/connectors
cd bff && ../hackathon-env/Scripts/python -m app.seed_mongo
```

Crowd data is simulated (scan simulator and demo scenario) and labelled "Demo data" in the app.

**Not built:** sign-in and admin console · LLM agent · photo people-counting · events and opening hours · Malayalam audio · native device runs · real deployment.
