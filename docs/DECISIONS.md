# Decisions Log

Plain-language record of what was decided and why. Newest entries at the bottom.

---

## Project rules (adopted 2026-12-12, before any setup)

These rules apply to all work. They are copied into `CLAUDE.md` too.

- **Scope:** Not too complex, not too simple. Build a thin end-to-end slice that touches all 10 scoring items. If time runs short, cut extra features before cutting any rubric item.
- **No hallucination:** Check that every package exists (`npm view` / `pip index versions`) before installing it. Pin exact versions. Read official docs when unsure. Say "unsure" rather than guess.
- **Security:**
  - Never read, print or commit `.env` or secrets.
  - Database queries are always parameterised (no string-built SQL).
  - The server validates every input; the client is never trusted.
  - A QR code is a short-lived signed token. It works once, and only for its booked time slot.
  - The ticket validation endpoint is rate-limited.
  - Crowd data holds no personal information, only counts.
  - Tokens are never written to logs.
- **Honesty:** Simulated data is labelled as simulated. Anything approximated is written down.
- **Responsive & accessible:** Works at phone and desktop widths. Form labels, good contrast, and clear loading / error / empty / offline states.
- **Fundamentals we will show:** sliding-window occupancy, FIFO ordering per attraction (partition key), idempotent consumers, token-bucket rate limiting, hysteresis on crowd thresholds.
- **Process:** Small steps, each one tested. Every decision gets a plain-language entry here. Ask before installing anything, deleting anything, or running `git commit` / `git push`.
- **CDC timebox:** Real CDC with Debezium gets at most 60 minutes. If it is not working by then, fall back to an outbox relay (a small poller that reads the outbox table and publishes to the broker), and say so honestly.
- **Time:** Work 9am–5pm only. No commits after 5pm on the final day.

---

## D1 — Environment check (2026-12-12)

What we found on the machine, checked directly rather than assumed:
- Node v24.11.1, npm 11.6.4, git 2.49.0, Python 3.12.10: present.
- **Docker: not installed** (no `docker` command, no Docker Desktop files). WSL 2 is available, which Docker Desktop on Windows needs.
- **Java: not installed.** That's fine because item 10 (legacy Java/SOAP) is slides only.
- A Python virtual env `hackathon-env/` already existed and was already git-ignored. We left it alone.

## D2 — Image versions (2026-12-12)

We pinned exact image tags and confirmed each exists on Docker Hub: `postgres:17.12-alpine`, `mongo:8.0.40`, `redis:8.6.10-alpine`, `redpandadata/redpanda:v26.3.2`.
- **Why Postgres 17 and not 18/19:** CDC with Debezium depends on Postgres version support. 17 is the safer bet. *Unsure* whether current Debezium supports 18/19; we'll check the Debezium docs at the CDC step.
- Debezium images moved off Docker Hub after 3.0 (to quay.io). We'll verify the registry at the CDC step.

## D3 — Architecture choices in SPEC.md (2026-12-12)

- **Postgres** holds anything that must be correct under concurrency: slots, tickets, scans, and the outbox. The scan, the "ticket used" flag and the event are written in **one transaction**, so we can never admit someone without emitting the event, or emit an event for a failed scan (the "transactional outbox" pattern).
- **MongoDB** holds content: attraction descriptions, geo points, walking loops. Its geo index answers "what's nearby" in one query. That gives Mongo a real job in the app, not just a box ticked.
- **Redis** holds fast-changing numbers: occupancy windows, current colour, rate-limit buckets, a short cache, and pub/sub for live updates.
- **Redpanda** is the event broker. It speaks the Kafka protocol but runs as one small container, with no ZooKeeper.
- **Partition key = attraction id.** All scans for one attraction go through one partition in order (FIFO per attraction), while different attractions are processed in parallel.
- **Idempotent consumer:** each event's id is the member of a Redis sorted set. If the same event arrives twice, it overwrites itself instead of counting twice.
- **Sliding window occupancy:** "people inside" = entry scans in the last *dwell* minutes. **Approximation:** we have no exit scans, so dwell time is an estimate. This is documented in SPEC §8.
- **Hysteresis:** the colour goes up at a higher threshold than it comes down (e.g. amber at 60%, back to green only below 50%), so it doesn't flicker when the count hovers near a line.
- **QR:** a signed token that lasts 60 s and refreshes every 30 s. The real single-use guarantee is a database `UPDATE ... WHERE used_at IS NULL` inside the scan transaction. Only one scan can win.
- **Rate limit:** a token bucket (a bucket of N tokens that refills at a steady rate; each request takes one) stored in Redis, per gate, on the scan endpoint.
- **Live push:** Server-Sent Events, which are simpler than WebSockets since data only flows server→app. *Unsure* about SSE on React Native native; polling every 5 s is the fallback.
- **MFEs:** three separate workspace packages, each with its own BFF route prefix. *Unsure* whether runtime module federation works with Expo. If not, we compose them at build time and say so.

## D4 — Scaffold (2026-12-12)

- Monorepo layout: `apps/` (shell + 3 MFEs), `packages/shared`, `bff/`, `services/` (worker, simulator, outbox-relay fallback), `infra/`, `docs/`, `.github/workflows/`. Each folder has a one-line README until real code lands.
- Root `package.json` declares npm workspaces only. **Nothing installed yet.**
- `infra/docker-compose.yml`: Postgres (with `wal_level=logical` for CDC), MongoDB, Redis (password-protected), Redpanda. Ports bind to `127.0.0.1` only. Passwords come from `.env` and compose refuses to start if they're missing. Healthchecks on all four.
- `.env.example` holds placeholders only. `.gitignore` blocks `.env`, keys, node_modules and build output.
- The compose file has not been machine-validated yet (no Docker, no PyYAML). We'll run `docker compose config` once Docker is installed.

## D5 — Backend in Python + FastAPI, not Node (2026-12-12)

- **Decision:** The BFF and all workers (occupancy worker, scan simulator, outbox relay) are written in Python with FastAPI for REST. The frontend stays Expo / React Native Web.
- **Why, in plain words:** One backend language means less switching, one set of tools (pytest, ruff) and one dependency file style. Python suits the workers (consumers, simulators, data scripts) and anything agent-related we add. FastAPI gives typed request validation (Pydantic) and auto-generated API docs at `/docs` for free, which helps item 3.
- **Effect:** Root `package.json` workspaces now cover only the frontend (`apps/*`, `packages/*`). Backend dependencies go in pinned `requirements.txt` files, checked with `pip index versions` before install.

## D6 — What the official brief and handbook added (2026-12-12)

We read the organiser brief (photo) and handbook (PDF). Both are git-ignored, since they're not for the public repo. Full table in SPEC §8b. Main additions:
- **Alert pass holders when a time slot opens:** a second use of the event stream, and an easy, visible win for item 6.
- **Partner payouts** in the relational DB, **visitor tips** in NoSQL, **opening hours** in the cache.
- **Security scans specifically on the QR validation endpoint** (an API scan in CI) and **scan latency monitoring at busy gates** (a latency histogram + alert).
- **Slides must cover:** peak-hour auto-scaling, max-load handling, multi-region high availability, and nightly reconciliation of daily entry counts with the Java/SOAP tourism board server.
- **Deliverables:** PPT, a screen recording with voice (slides first, then live demo explaining what happens behind the scenes), the GitHub repo, and everything uploaded to cloud storage with a shared link.
- **Deadline:** the handbook says Nov 12 9:00 AM – Nov 13 5:00 PM, and any change after that means disqualification. The computer's date is 2026-12-12, which doesn't match. *Unsure* which is right, so the user should confirm.

## D7 — Seed data for Thiruvananthapuram (2026-12-12)

- 12 real attractions. We checked that each name exists by web search (`docs/SOURCES.md`).
- **Honesty labels in the data:** only 2 coordinates come from a cited source (`VERIFIED_APPROX`); the other 10 are rough estimates (`ILLUSTRATIVE`). All capacities are invented (`ILLUSTRATIVE`). All crowd values are `SIMULATED`.
- No history, opening hours or prices are stated. Sources disagreed on some of these, and the demo doesn't need them.
- The BFF validates this file with strict Pydantic models, so a typo or missing label fails loudly instead of slipping through. A test also checks that every crowd value says SIMULATED.

## D8 — No places of worship; temple replaced (2026-12-12)

- **Decision:** Sree Padmanabhaswamy Temple is removed from the demo data entirely. The app issues **no tickets and shows no crowd data for any place of worship**, and makes no claims about them.
- **Why:** A place of worship has its own entry rules. Ticketing it or rating how "busy" it is would overstep, and we can't verify anything we'd say.
- **Replacement:** Koyikkal Palace (palace museum, Nedumangad, ~18 km out). Its name is confirmed by Kerala Tourism, Wikipedia and Incredible India. Its coordinate is an estimate (ILLUSTRATIVE). The Natural History Museum was considered but skipped because one source said it was closed for renovation.
- **Effect on D7:** only **1 of 12** coordinates is now sourced (Shanghumukham Beach). The other 11 stay ILLUSTRATIVE for now, by user decision.
- **Guard:** a pytest check fails if any attraction's category is a place-of-worship type.

## D9 — Deadline: CONFIRM CUTOFF (open, 2026-12-12)

- The printed brief says submissions close **Nov 13, 5:00 PM**, but the computer date is Dec 12. The user is asking the organiser.
- **Until confirmed: treat the cutoff as 5:00 PM tomorrow.** No commits or file changes after that.
- [ ] **Confirm cutoff with organiser**, then update this entry and CLAUDE.md.

## D10 — httpx2 warning ignored for now (2026-12-12)

- pytest prints: "Using `httpx` with `starlette.testclient` is deprecated; install `httpx2` instead." It's only a warning. Tests pass with the pinned `httpx==0.29.0`.
- **Rule:** don't install anything named `httpx2` until we've checked on PyPI that it exists **and who publishes it**. A look-alike package name is a common supply-chain trick (typosquatting). Not checked yet.

## D11 — Design reference: what's fake and must become real code (2026-12-12)

`docs/design/gemini-reference.jsx` is a visual reference only. We extracted its design values into `packages/shared/tokens/` and wrote the screen map and unverified-claims list in `docs/DESIGN.md`. **No code or data copied.** Everything below is faked in the prototype and must come from real code (or be cut):

| Prototype fake | How it's faked | Real source in our build |
|---|---|---|
| **QR code** | Random grid drawn from a string. Not a real, scannable QR. Countdown is cosmetic. | `GET /tickets/:id/qr` → HMAC-signed 60 s token, rendered by a QR library (TBD, verify first) |
| **Ticket states** (valid/used/expired/wrong slot/offline) | A preview toggle | Ticket status from Postgres + gate scan result codes. A reviewer preview toggle may stay, labelled DEMO |
| **Booking** | Random pass id, "₹150 demo payment", visitor name | `POST /tickets` (free reservation, no name, holderId only) |
| **Time slots** | Hardcoded list | `GET /attractions/:id/slots` (Postgres) |
| **Gate scans** | Browser decides accept/reject; fixed time "11:23 AM"; random ids | `POST /gate/scan` → one Postgres transaction (scan + used flag + outbox) |
| **Scan latency** | `Math.random()` 29–53 ms; burst hardcoded to 142 ms | `gate_scan_duration_seconds` histogram from the BFF |
| **Cache stats** | HIT/MISS tied to accept/reject; hit-rate strings invented | Redis cache hit/miss counters exposed on `/metrics` |
| **Crowd values** (occupancy %, wait minutes, trend) | Hardcoded; +9 % per scan, +28 % per burst; thresholds 45/75 with no hysteresis | Worker: sliding window in Redis + hysteresis (up 60/85, down 50/75), pushed over SSE. **Wait minutes and trend aren't in our model:** trend can come from the ratio change; wait time is dropped or labelled ILLUSTRATIVE |
| **Alerts** | Strings set in the browser | Prometheus alert rules, surfaced through the BFF |
| **"Updated 10:42 AM", date/time** | Static text | `updatedAt` from the crowd payload; device clock |
| **Audio** | No audio files; a sine-wave chime; fake progress timer; transcript highlight by proportion | Real audio files (recorded or TTS, labelled), real player (library TBD, verify first), real position |
| **Offline** | A toggle that only flips UI state; "3 of 4 saved" and route download are `setTimeout` | Network detection + cached walk JSON + downloaded audio (mechanism TBD: service worker on web / file system on native, *unsure*, check docs) |
| **Map** | SVG with x/y percentages, not geography | Our coordinates (ILLUSTRATIVE) projected onto a simple map |
| **"Plan my time"** | Client-side sort | **Cut first.** Extra feature, not a rubric item |
| **Entry history, "5 Open"** | Hardcoded | Tickets from `GET /tickets`; count from data |
| **Loading/empty/error previews** | Reviewer toggle | Real fetch states. A labelled DEMO toggle may stay for the recording |

**Also from the reference, rejected:** visitor names (PII), the temple featured card and audio stop (D8), and the price.

## D12 — Design tokens and font packages (2026-12-12)

- Tokens are plain TypeScript values in `packages/shared/tokens/` (colours incl. dark mode, crowd mapping, typography, spacing, radii, breakpoints). There's no Tailwind dependency; the reference's Tailwind colours are written out as hex (Tailwind v3 values).
- Crowd words: **Quiet / Busy / Very busy** map to API levels green / amber / red. Each always has colour + icon + word.
- Font packages verified on npm, **not installed yet**: `@expo-google-fonts/fraunces@0.4.3` and `@expo-google-fonts/plus-jakarta-sans@0.4.2` (both published from Expo's official `expo/google-fonts` repo), plus `expo-font@58.0.12`. Font keys in the tokens match those packages' real exports.
- Icons: `lucide-react-native@1.90.0` exists (needs `react-native-svg`, 15.16.2 exists). *Unsure* of exact icon component names in that version, so we'll check at install time.

## D13 — 5 km rule and day trips (2026-12-12)

- **Rule:** "quieter nearby" suggestions and walking routes only include attractions **within 5 km of the current one** (for a route, each leg is within 5 km of the previous stop).
- **Day trips:** a place with **no other attraction within 5 km** is a day-trip item. It never appears in suggestions or routes and gets its own "Day trip" section on Home. Today that's only Koyikkal Palace (~11 km straight-line from the nearest other place). It's computed from coordinates rather than hardcoded, so adding places keeps it correct.
- **Where it lives:** the BFF (`bff/app/geo.py`, `/suggestions`, `/plan`), so web and mobile follow the same rule. Tests in `bff/tests/test_distance_rules.py` check every attraction's suggestions, every plan length, that Koyikkal is the only day trip, and that `radiusKm` above 5 is rejected.
- **Honesty:** distances are straight-line (haversine) between ILLUSTRATIVE coordinates. Real walking distance is longer. The UI says "approx." / "straight-line".

## D14 — Name: CityPulse (2026-12-12)

The app is called **CityPulse**. The README says it's built for Brief #08: City Museum Pass, Crowd Meter & Audio Walk App. The name lives in `packages/shared/tokens/brand.ts`.

## D15 — Expo shell, MFE composition, versions (2026-12-12)

- **Node check:** Expo SDK 58 (`expo@58.1.3`) declares `node: ^22.13.0 || ^24.3.0 || ...`. Our Node v24.11.1 is supported, so no conflict.
- **Scaffold:** official `blank-typescript@sdk-58` template + Expo Router, added following the router "manual installation" doc (checked 2026-12-12). Routes in `apps/shell/src/app/`. Typed routes not enabled yet (optional).
- **All JS versions pinned exactly** in `apps/shell/package.json`. `npx expo install --check` says they match SDK 58.
- **How the MFEs work (plain words):** each module is its own package (`@citypulse/mfe-crowd-map`, `-wallet`, `-audio-guide`). Each depends only on `@citypulse/shared` and never imports another module or the router. The shell decides what goes where. Example: Home comes from Crowd & Map, and the shell drops Wallet's "Active pass" card into it through a slot. This is **build-time composition** (one app bundle), not runtime-loaded remote modules (SPEC §4 approximation).
- **Layout:** ≥ 768 px is a sidebar (visitor group + "Demo tools" group with DEMO tags); below that, a top bar with demo buttons and a 4-tab bottom bar. A light/dark toggle starts from the device setting.
- **Honest UI choices:** no visitor name in the greeting (no PII). The pass card shows "No pass yet", since the tickets API doesn't exist. Every crowd number has a "Simulated data · Seed snapshot, not live" chip. No wait times, hours or walk times are shown (unverified). Images are original illustrated placeholders by category.
- **CORS:** the BFF allows only `http://localhost:8081` / `127.0.0.1:8081` (configurable with `CORS_ORIGINS`), GET only. Tested: other origins get no CORS header.
- **Verified:** `tsc --noEmit` clean; `expo export --platform web` builds; BFF 10 tests pass; ruff clean. **Not yet verified:** visual check in a real browser or on a phone.

## D16 — npm audit: 3 moderate, not fixed (2026-12-12)

- `css-what` (via `react-native-svg` → `lucide-react-native`), with no fix available. `minimatch` (dev tooling), where the only "fix" offered is `npm audit fix --force`, which would **downgrade Expo to 52**, a breaking change.
- **Decision:** don't force-fix. Risk is low: we don't parse untrusted CSS selectors, and minimatch is build-time only. Re-check in CI (item 7), where this shows up as a visible, documented finding.

## D17 — npm audit, production deps only (2026-12-12)

- `npm audit --omit=dev` still lists both issues (7 "moderate" entries = 2 root causes plus the packages that depend on them), because `expo` and `react-native-svg` are runtime dependencies.
- **Do they reach shipped code? No, based on the import graph:**
  - `css-what` → `css-select` → `react-native-svg`: only imported by `react-native-svg`'s **CSS entry** (`react-native-svg/css`, `SvgCss`/`LocalSvg`). Its main entry (`src/index.ts` → `ReactNativeSVG`) doesn't import it, and our code never imports the CSS entry (checked by grep).
  - `minimatch` → `@expo/fingerprint`: a build/CLI tool reached via the separate `expo/fingerprint` entry, not the app runtime.
  - The minified web bundle contains none of these module names. That's weak evidence alone, since minifiers strip names, so the import graph is the main argument.
- **Decision:** no downgrade of Expo. Re-check in CI. If we ever import `react-native-svg/css`, revisit.

## D18 — Template Claude settings removed (2026-12-12)

The Expo template added `apps/shell/.claude/settings.json`, which enabled a third-party Claude Code plugin (`expo@claude-plugins-official`). Removed at the user's request. We don't enable plugins without reading what they do. `apps/shell/.claude/` is now git-ignored.

> Numbering note: the user referred to "D12" (crowd reports) and "D13" (multilingual audio), but D12/D13 were already used (design tokens; 5 km rule). These are logged as **D19** and **D20**.

## D19 — Live crowd reports from visitors: rules (planned, 2026-12-12)

A second input to the crowd pipeline, alongside gate scans. Full rules in SPEC §8c; options and research in `docs/plans/crowd-reports.md`. In plain words:
- Photos only from the live camera, never the gallery or social media. Time = when our server received it.
- We check you're near the place, then throw your location away. Only "near / not near" is kept, never logged precisely.
- The server counts people and **deletes the photo immediately**. We keep only: place, count, estimated level, time, confidence, a random report id (+ a simulated flag, pending approval). No faces or images are stored, logged or shared.
- Reports fade over 45 minutes, then expire. If none are recent, the app says "No recent reports". Old data is never shown as live.
- One photo is one angle, so it's a soft signal: we compare it with a per-place baseline, combine several reports, and show confidence and how many reports there are.
- Rate limits, outlier removal and duplicate blocking **reduce** fraud. They don't eliminate it, and the docs say so.
- Reports and gate scans become **one** crowd level with the same hysteresis.
- **Open decisions for the user:** model choice (YOLO = AGPL, LWCC weights = dataset terms, both flagged); adding the `simulated` field; downloading Open Images annotations for sample images.

## D20 — Multilingual audio (en, ml, optional hi): plan (2026-12-12)

Options, Mongo shape, fonts and the 4 English scripts are in `docs/plans/audio-multilingual.md`. Key points: audio is pre-generated as files (works offline) and labelled as a synthetic voice; Meta MMS-TTS is flagged as non-commercial (CC-BY-NC); Amazon Polly showed no Malayalam. **Machine translation is never shown as verified**: each language carries a `textStatus`, and unreviewed text falls back to English. Scripts use only facts in `docs/SOURCES.md` (S4–S6, S14–S16); conflicting dates are left out.

## D21 — Debezium service, logical WAL, schema (2026-12-12)

- **Debezium Connect** (`quay.io/debezium/connect:3.7.1.Final`) was added to `infra/docker-compose.yml` as the `connect` service. Debezium 3.7 is tested with Postgres 14–18, so this settles the "unsure" in D2: Postgres 17 is supported. It starts only after Postgres and Redpanda are healthy, and its REST API binds to `127.0.0.1:8083`.
- **Secrets:** the database login reaches Connect as environment variables (`PG_USER`, `PG_PASSWORD`, `PG_DB`), and the connector config refers to them as `${env:...}` through Kafka's `EnvVarConfigProvider`. So the password never appears in the connector JSON, the REST API or git.
- **Logical WAL:** Postgres runs with `wal_level=logical` (and 4 replication slots / WAL senders). Debezium reads committed changes from the write-ahead log through a replication slot, so it never needs to poll tables. **Risk:** while Connect is stopped, the slot keeps old WAL, so disk use grows. That's fine for a demo. In production we'd watch slot lag.
- **Schema** (`infra/postgres/init/001_schema.sql`, runs once on a fresh volume): `passes` (timed tickets, random holder id, no PII, demo payment ref), `scans` (accepted entries, a unique index allowing one scan per pass, and a `simulated` flag), and `outbox` (column names match Debezium's Outbox Event Router defaults). The scan row and outbox row are written in one transaction.
- **Incident:** the first `connect` start failed with "unable to find user kafka". The image had been pulled while C: was full. We deleted and re-pulled it (same digest), checked `id kafka` → uid 1001, and it then started healthy. So the first copy's layers were damaged on disk. The image itself was fine.

## D22 — Real CDC works; timebox used ~1 minute (2026-12-12)

- **CDC timebox started 14:48:48** (when `connect` turned healthy). Limit 60 min, with a stop-and-review point at 45 min. **Working at 14:49:40**, so no fallback is needed. The outbox relay stays unbuilt unless real CDC breaks later.
- Connector config: `infra/debezium/outbox-connector.json`. It uses Postgres's built-in `pgoutput` plugin (no extra install) and a publication limited to `public.outbox`, and the Outbox Event Router sends each row to the topic named in `aggregatetype` (`gate.scans`).
- **Message shape:** key = `aggregateid` (attraction id) → same partition → FIFO per attraction. Value = the JSON payload. Headers: `id`/`eventId` (the outbox row id, used by the consumer for idempotency) and `eventType`.
- **Verified:** inserted one test outbox row (`aggregateid = test-attraction`, payload `{"test": true, "simulated": true, "gateId": "cdc-smoke-test"}`) and read it back from `gate.scans` with `rpk topic consume`. **This test event is still in the topic and the outbox table.** The occupancy worker must ignore `test-attraction`, or we wipe the volumes before the demo.

## D23 — Slice 2: passes, scans, worker, live crowd, Mongo content (2026-12-12)

**No new packages installed.** Everything needed (psycopg 3.3.10, redis 8.2.0, pymongo 4.20.3, pydantic-settings 2.16.4, confluent-kafka 2.16.2) was already in `hackathon-env` at the latest PyPI version. Now pinned in `bff/requirements.txt` and `services/occupancy-worker/requirements.txt`. We skipped `psycopg-pool` and open one Postgres connection per request instead. That's fine at demo scale, and a pool goes in the scaling slides.

- **Paths:** `POST /api/v1/passes` and `POST /api/v1/scans` replace SPEC's `/tickets` and `/gate/scan`. Also built: `GET /passes`, `GET /passes/:id/qr` (refresh) and `GET /walks/:id`. SPEC §5 is updated.
- **QR token:** `v1.<claims>.<HMAC-SHA256>`. Claims: pass id, attraction, slot start/end, issued, expiry (60 s), unique `jti`. The signature is checked with `hmac.compare_digest` (constant time) *before* the claims are read. The key is `QR_SIGNING_SECRET`. The BFF refuses to issue or check tokens (503) if that key or `GATE_API_KEY` is shorter than 32 characters.
- **Slots:** 1-hour slots, on the hour, in IST (fixed UTC+05:30, so no tzdata needed). Booking runs from the current slot up to 7 days ahead. Entry is allowed from 15 minutes before the start until the end. **Not built:** a per-slot capacity limit (cut for time).
- **Demo payment:** `payment_ref = DEMO-<random>`, amount 0. No money moves, and the API says so.
- **Scan reason codes:** `TOKEN_MALFORMED`, `TOKEN_TAMPERED`, `TOKEN_EXPIRED`, `WRONG_VENUE`, `OUTSIDE_SLOT`, `ALREADY_USED`, `PASS_CANCELLED`, `PASS_NOT_FOUND`, `GATE_UNAUTHORIZED`, `RATE_LIMITED`.
- **Single use under concurrency:** `UPDATE passes SET status='used' WHERE id=… AND status='booked'` row-locks the pass. A second scan waits, then updates 0 rows and gets `ALREADY_USED`. The unique index on `scans(pass_id)` is a second guard. The scan row and outbox row are in the same transaction. Tested with 8 threads scanning one pass: exactly 1 admitted.
- **Rate limits:** a token bucket in one Redis Lua script, using Redis's own clock. Scans: per IP (checked before the gate key, to slow key guessing) and per gate. Passes: per IP and per holder. If Redis is down, these endpoints answer 503 instead of running unlimited (fail closed).
- **Never log tokens:** the code never passes tokens to the logger. A log filter also redacts anything shaped like a token. Validation errors never echo the request body.
- **Worker** (`services/occupancy-worker`): consumer group `occupancy-worker`, and it commits the offset only *after* Redis is updated. The dedupe marker (`SET seen:{eventId} NX`) and the `ZADD` run in **one** Lua script, so a crash can't leave an event marked seen but not counted. 45-minute sliding window. Hysteresis exactly as SPEC §8, plus red→green if the ratio drops below 0.50. Every 10 s it recomputes, so the window slides even with no scans. `test-attraction` events (CDC smoke test, pytest) are skipped. Kafka client forced to IPv4 (`localhost` tried `::1` first, which cost about 2 s).
- **Confidence** (a heuristic, labelled as such): high if the last scan was within 5 min, medium within 15 min, otherwise low.
- **No stale values:** the API shows `NO_RECENT_DATA` (level `null`) when there's no crowd hash, the worker hasn't updated it for 2 minutes, or the last scan is older than 45 minutes. The seed file's static crowd values are **no longer served**. Crowd is `SIMULATED` when any scan in the window came from the simulator. Suggestions skip places with no data. The frontend's badge shows a neutral "No recent data" state.
- **Cache-aside:** attraction *content* is cached in Redis (`cache:attractions:v1`, 60 s TTL), read from Mongo on a miss, and the seed script deletes that key after writing. Live crowd numbers are not cached; they come straight from the worker's hashes.
- **Mongo:** collections `attractions` (2dsphere index) and `audio_stops` (unique `walkId+order`, 2dsphere). Seed with `cd bff && python -m app.seed_mongo` (re-runnable). **Descriptions are placeholders** (`descriptionStatus: PLACEHOLDER`). We have no sourced descriptions, and we won't invent them. Audio stops are the 4 sourced English scripts from `docs/plans/audio-multilingual.md`, now in `data/walks.json` (`SOURCED_DRAFT`, no audio files yet). Malayalam is `MISSING`, so the API falls back to English and says so.
- **Tests:** the BFF has 48 tests and the worker 27. Integration tests use the running containers, and use `test-attraction` plus unique Redis prefixes so real data is never touched. They skip with a reason if the stack is down. CI will need service containers for them.
- **End-to-end check (15:06):** one simulated pass for Sree Chitra Art Gallery → scan → Debezium → Redpanda → worker → Redis → `GET /attractions` showed green, 0.8 %, `SIMULATED`. That simulated entry stays in the window until about 15:51.

## D24 — Slice 3: visible hero flow (2026-12-12)

- **Docker stack recreated.** At the start of this slice the containers and named volumes were gone (not removed by us). With the user's OK we ran `compose up`, re-registered the Debezium connector (`infra/debezium/outbox-connector.json`) and re-seeded Mongo. **Remember:** after any `down -v`, both steps must be repeated (commands are in README).
- **QR library: `react-qr-code@2.2.0`** (MIT; its one dependency `qrcode-generator@2.0.4` is MIT too). It works on web and native through the `react-native-svg` we already had, and it only uses that package's main entry, never the `/css` entry from D17. The alternative, `react-native-qrcode-svg`, pulls in `text-encoding`, which npm marks as unmaintained. `npm audit --omit=dev` still shows the same 7 moderate entries as D17, none new. Installed with user approval and pinned in `apps/shell/package.json`; the Wallet MFE lists it as a peer dependency.
- **Pass screen (Wallet MFE):** pick an attraction and a 1-hour IST slot, press "Demo payment" (₹0, no card details), and you get a boarding-pass card with a **real scannable QR of the signed token**. The token is refreshed every 30 s (it lives 60 s), with countdowns for both. States: valid, used, expired, cancelled, plus an offline banner that keeps the last token. "Used" shows up through the 5 s pass-list poll, or when a refresh returns `ALREADY_USED`.
- **Anonymous holder id:** a random UUID kept in `localStorage` on web. **Approximation:** on native it lives in memory only (no storage package installed), so restarting the native app starts a new holder.
- **Gate Scanner (shell demo tool):** pick the gate's venue, pick a pass booked in this browser (it fetches a fresh token) or paste one, then "Scan ticket". It shows accepted or rejected with the reason code, the round-trip time and the server's own time (`serverMs`). The gate key comes from `apps/shell/.env.local` (git-ignored, template in `apps/shell/.env.example`). **Caveat, stated in the code:** `EXPO_PUBLIC_*` values are compiled into the demo web bundle. A real gate device would keep its own key, and the visitor app would never contain it.
- **Simulate rush:** a single browser can't create ~70 single-use passes (pass buying is rate-limited at 5 per holder), so we added `POST /api/v1/demo/rush` (gate key required, own rate limit of 5 then 1 per 10 s, `count` 1–200, switch off with `DEMO_TOOLS=false`). It creates throwaway passes and admits each one through the **same** sign → verify → venue/slot check → one-transaction scan + outbox path, with `simulated=true`. The button "Rush to just below amber" works out how many entries reach 59 %, so one real scan then tips the place to amber.
- **Live crowd meter** (shared `CrowdMeter`): level (colour + icon + word), a percent bar with the 60 % / 85 % lines, "updated N s ago", estimated occupancy/capacity, confidence, a Simulated label when relevant, "No recent data" when the BFF says so, and "Connection lost" when a poll fails (the last value is kept but marked). Home and the Scanner poll every 3 s (shared `usePolling`). Home now has a "Live crowd now" list too.
- **Verified (end-to-end run):** Kuthiramalika (capacity 150): 89 simulated entries → 59.3 % green. One real scan (39 ms round trip, 31 ms in the BFF) → 60.0 % amber, seen 0.5 s later. Re-scanning the same token gave `ALREADY_USED`. The web bundle builds (`expo export`). **Not verified by us:** clicking through in a browser. That's the user's first demo run.
- Not built (as instructed): Explore, Audio, live photo reports.
