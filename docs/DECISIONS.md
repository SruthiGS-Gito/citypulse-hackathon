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

**Later (13 Dec): how the open items in this table were settled.** The table above is the
original 12 Dec plan and is left as written. QR library: `react-qr-code@2.2.0` (see the QR entry
below). Audio: no audio files or player library; the device's own speech voice reads the script
(Web Speech API), with a timed read-along when no voice exists. Offline: the walk text is kept in
the browser's localStorage (web only); no downloaded audio and no service worker. Live updates
are polled every 3 s, not pushed over SSE.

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

## D25: Home redesign (layout from ChatGPT mockups, our own content)
- Layout only was taken from two ChatGPT mockups (docs/design/*.png, git-ignored). None of their photos, ratings, reviews, visitor photos or chat robot were used.
- Home now has: an illustrated hero ("Discover Thiruvananthapuram at the right time"), an SVG map with the 12 places, a CrowdPulse card, a "Consider nearby" suggestion within 5 km, and four tiles (Pass, Audio walk, Plan my visit, Explore). "Plan my visit" opens a new /plan route that reuses PlanMyTime.
- The map draws no tiles and makes no network calls. Distances from the Museum compound are square-rooted, then overlapping pins are pushed apart, so the panel says "Approximate positions, not to scale". Pins are grey when there is no recent data. Each pin has a colour, an icon and a screen-reader word, and the callout and legend show the word.
- "Recent entries (45 min)" is the worker's sliding-window count, and the CrowdPulse percent is that count ÷ capacity.
- Photos: the hero is an original illustration until openly licensed Commons photos are approved. No hotlinking.

## D26: Home matched to the desktop mockup layout
- Hero: a bundled Commons photo (Napier Museum or Kanakakkunnu Palace, switching each day) under a dark gradient. It has a local search box that filters the attraction list already loaded (no network call) and a "CityPulse Live, updated Xs ago" chip. The chip uses the real time of the last successful poll and turns red when a poll fails.
- Map: callouts showing the name and crowd badge (colour, icon, word) on 3 places: the one you tapped, the busiest, and the quieter suggestion, then the next busiest. Other places are small dots, with a legend, 4 zoom steps and a "View full map" link to Explore. To fill the panel, x and y may stretch differently (at most 2× apart), so the 5 km ring is drawn as an ellipse. The panel still says "Approximate positions, not to scale".
- CrowdPulse shows a ring in the crowd colour, the level word and percent, a confidence bar (high/medium/low = full/two-thirds/one-third), last updated, "based on N recent entries" (the 45-min window count) and a "Consider visiting nearby" row. With no data it shows a grey dashed ring and a "Run simulated rush" button. The button sends enough entries for 65% of capacity, so the level reads "Busy", capped at 200. It calls the existing /demo/rush endpoint. The gate key stays in the shell (.env.local); the MFE only gets a callback.
- When no place has data, the featured place is the one nearest the Museum compound instead of an arbitrary one.
- The sidebar has a "Your next stop" card (your next booked pass and its live level), and Demo tools are folded away. The app now starts in the dark theme; the toggle still switches to light.
- Checked with headless Chrome at 1440×900: the hero, map and CrowdPulse all fit above the fold.

## D27: Full visual redesign (dark glass design system), 12 Dec 2026

**What.** All screens rebuilt on one token set (`packages/shared/tokens`): navy-to-indigo background, translucent glass cards (white 7%, 1px white 12% border, 20px radius, blur on web), cyan accent, dark by default with light mode kept. One sans-serif font: Inter (`@expo-google-fonts/inter@0.4.3`, MIT code, OFL-1.1 font). Fraunces and Plus Jakarta Sans were removed. The layout follows the three mockups in `docs/design/` (git-ignored); their photos, ratings, reviews, robot chat and visitor photos were not copied.

**Crowd words.** The API still says green/amber/red. The UI now says "Low crowd", "Moderate" and "High crowd", and "No recent data" (short: Unknown) in grey. Every badge keeps colour, icon and word. Map dots show colour and icon; their word is in the callouts, the legend and the screen-reader label.

**New screens.** Home (hero, Top Picks, map, CrowdPulse card), Explore (full map, filters, callout card), Attraction detail (Overview / Crowd trend / Nearby), CrowdPulse (ring gauge, trend chart, recent entries), CityPass (ticket card), Audio Walk, System Intelligence, Settings, More. AI chat, Contribute photo and My Journey are left out on purpose, with no links to them.

**New data behind them (all real, nothing invented).**
- The worker stores crowd samples in `crowd:hist:{id}` (Redis sorted set): one on every change, otherwise at most one a minute, kept for 3 hours. `GET /api/v1/attractions/{id}/history` returns the last hour plus the 10 most recent entry times (no event ids). The trend is "increasing" or "decreasing" when the level moved 5 points or more over 15 minutes, otherwise "steady"; it needs 2 samples spread over at least 5 minutes.
- The BFF counts validations in `metrics:scans` (total, accepted, rejected, per reason) and keeps the last 500 server-side check times in `metrics:scan_ms`. `GET /api/v1/system/metrics` (demo tools only) returns those, a nearest-rank p95, and the scan row counts from Postgres. The counters reset when Redis is wiped.

**Honest approximations.**
- Walk time = straight-line distance × 1.3 (detour) at 4.5 km/h. Over 5 km shows "Day trip" (D13).
- Opening hours are shown as "not verified yet" until they are checked on official sites.
- The Audio Walk has no recorded audio: Play runs a timed read-along at ~150 words a minute, and the screen says so. "Text saved offline" means the walk JSON is kept in the browser's localStorage and used when the server can't be reached; it is web-only for now.
- The System Intelligence insights are sentences built from the numbers on the screen, not predictions.
- Photos: only the two approved Wikimedia Commons photos, credited (docs/SOURCES.md); everything else uses a gradient placeholder.

## D28: UX and accessibility pass, 13 Dec 2026

- **No dark patterns:** no countdown pressure, streaks, scarcity or guilt wording (copy searched). The one notice is calm, dismissible and true.
- **One primary action per screen, same place:** the shared `PrimaryAction` sits full width at the bottom on phone (thumb reach) and bottom-right on laptop. Home: "Show my QR" when a booked pass exists (one tap to the QR), otherwise "Book a timed pass". Attraction detail: "Book timed entry" (pre-selects the place on CityPass). CityPass keeps its payment button at the end of the booking form, which now comes before Benefits on phone. Audio's Play is the primary there. The Home demo button ("Run simulated rush") was demoted to a neutral style.
- **Tap targets ≥ 44 px:** map pins got a 44 px hit area around the visible dot; zoom buttons, clear/close, "Copy token", "Show as table", tabs, tiles and language chips were raised to 44. `hitSlop` is not used, because React Native Web ignores it.
- **Focus:** a 3 px focus ring (`focusRing` token) on every focusable control on web, including the search fields.
- **Text labels on icons:** Back, Close, Dismiss, Play/Pause/Previous/Next, Zoom and the theme toggle now show words. The clear-search "×" keeps an accessible name only.
- **Contrast (WCAG AA), both themes:** 113 token pairs computed (translucent colours composited over their real surface). The 9 that failed were fixed: light textMuted/textSubtle one step darker, light accent cyan-800, light demo amber-800, and crowd fill colours now per theme (`fill.light` / `fill.dark`), so dots and rings reach 3:1 and their icons are readable. Hero text on photos is only approximated (photo plus navy scrim).
- **"Quieter slot opened nearby" (Home):** shown only when (1) a place is Moderate or High now, (2) another place within 5 km is Low now and not a day trip, and (3) that place's stored history shows Moderate or High within the last 30 minutes. The rule is `quieterDrop()` in `packages/shared/quieter.ts`.

## D29: Labelled map, demo reset and scenario, consistent demo screens, 13 Dec 2026

- **Explore map:** every pin is labelled with its name and crowd word, next to the coloured dot with its icon. Moderate, High and the selected place get the larger callout; the rest get a compact label placed greedily (10 candidate spots, crowded pins first). Pins are larger (24 px, 34 px for highlighted ones). The dashed 5 km oval was removed. The audio walk is drawn as a dotted line through its stops and listed in the legend. On phone the Museum-compound cluster can still overlap at zoom 1; zooming in separates it.
- **Gate Scanner** now uses glass cards and theme tokens (accepted results use the theme's Low-crowd badge colours), so it follows dark and light like every other screen. System Intelligence already did.
- **Reset demo** (`POST /api/v1/demo/reset`, gate key, demo tools only, rate-limited): deletes `crowd:*`, `occupancy:*` and `metrics:*` from Redis with SCAN. It keeps `seen:*` (dedupe, so replays still count once), the rate-limit buckets and every Postgres row. The UI asks for a second tap.
- **Run demo scenario** (`POST /api/v1/demo/scenario`): resets, then admits simulated entries through the real scan path (and so CDC): Napier Museum 90 % (High), Sree Chitra Art Gallery 70 % (Moderate), Keralam Museum 25 % and Kuthiramalika 30 % (Low). Every other place stays at no recent data. The shares sit at least 3 points clear of the thresholds. All entries are flagged simulated.
- **Tests:** reset is tested on Redis DB 15, never DB 0. Endpoint tests use content with only the test venue, so they cannot change live data. (An earlier draft of that test used the full content and ran the real scenario once against the live stack; that is how the mistake was found.) The scan rate-limit test now sends 60 requests instead of 25: at ~20 ms a request the 10/s refill kept up with 25, so the test was timing-dependent. The limiter itself was fine.
- **Screenshots** now go to a scratch folder outside the repo; the script refuses an output path inside it. `docs/design/screens/` and `docs/design/cdp-prof-*/` stay git-ignored.

## D30: CI, security scans, Prometheus metrics and alerts, 13 Dec 2026

- **CI** (`.github/workflows/ci.yml`, on push and pull_request). Action tags checked to exist: checkout, setup-python and setup-node @v7, codeql-action @v4. Jobs: ruff and pytest for BFF and worker (Postgres and Redis service containers, so integration tests run), typecheck and web build, pip-audit plus `npm audit --audit-level=high`, Bandit, CodeQL, gitleaks, and promtool rule tests.
  - pip-audit has no severity threshold, so any known vulnerability fails, which is stricter than "high". On 2026-12-13: pip-audit clean; npm audit had 7 moderate and 0 high (passes).
- **CodeQL licence:** the CodeQL CLI terms cover public repos (or private ones in organisations with GitHub Advanced Security). Our repo is private and personal, so the CodeQL job runs only while the repo is public. **Bandit** (Apache-2.0, PyCQA) always runs and carries the seeded-issue demo.
- **gitleaks:** `gitleaks-action` v2+ is not MIT; it needs a licence key for organisations and sends repo name and owner to a licence service. CI instead runs the MIT gitleaks release binary, SHA-256-verified. A local run on 2026-12-13 found no leaks in git history; working-tree hits were only in git-ignored files (venv, `.env`, `.env.local`).
- **Seeded issue:** `ci-demo/seeded_issue.py` (SQL string concatenation, Bandit B608 / CodeQL py/sql-injection). It is never imported: the folder name isn't importable and the module raises on import. Demo steps are in `docs/CI-DEMO.md`.
- **Bandit on our code:** it flagged the new `urlopen` in the alerts endpoint (B310). The function now rejects non-http(s) URLs itself; the URL comes from settings only. Marked `# nosec B310` with that reason.
- **Metrics:** `GET /metrics` is Prometheus text format, written by hand (no new dependency). Values come from Redis, so all BFF processes agree:
  - `citypulse_scan_latency_seconds` histogram (real scans; 0.15 s is a bucket edge, so the 150 ms alert is exact)
  - `citypulse_scans_total{result,reason}`, plus a separate `citypulse_simulated_entries_total`
  - `citypulse_cache_requests_total{cache=crowd|content,result=hit|miss}`. A crowd hit is a fresh value; a miss is absent or stale. Scrapes don't count.
  - `citypulse_crowd_data_age_seconds{attraction}`, `citypulse_crowd_newest_data_age_seconds` (+Inf if none), `citypulse_attractions_with_crowd_data`
  - Counts only, no personal data. Demo reset clears these counters, which Prometheus treats as a counter reset.
- **Prometheus** (`prom/prometheus:v3.17.0`, Apache-2.0) in compose, scraping the host BFF via `host.docker.internal`. Alert rules:
  - `ScanLatencyP95High`: p95 over 5 min > 150 ms, for 1 m.
  - `NoCrowdData`: no attraction with recent data, for 10 m. Uses `for: 10m` on the current value rather than the newest-age gauge, so a fresh reset doesn't fire at once.
  - Both are unit-tested with `promtool test rules` (`infra/prometheus/alerts_test.yml`), locally and in CI.
- **System Intelligence** shows each rule's live state (OK / Pending / Firing, with colour, icon and word) from Prometheus, via `GET /api/v1/system/alerts`. It says "unreachable" honestly when Prometheus is down.

## D31: Proof features (cache, alert, pipeline), native bundles, layout fixes, 13 Dec 2026

- **Cache proof:** `X-Cache` and `X-Response-Ms` headers on the attraction endpoints. CORS exposes them so the browser can read them.
  - On `/attractions` and `/attractions/{id}`, X-Cache is the content cache: HIT from Redis, MISS read from MongoDB, BYPASS in file mode.
  - On `/history`, X-Cache is HIT when a fresh crowd value is in Redis and MISS when there is no recent data.
  - The *Run cache demo* button evicts the content cache (`POST /api/v1/demo/cache/evict`, gate key), then reads twice: a real MISS, then a HIT. Hit ratios come from the `metrics:cache` counters.
- **Alert proof:** `POST /api/v1/demo/slow-gate {on}` (demo tools + gate key) sets `demo:slow_gate`, which expires after 15 min, so a forgotten switch turns itself off.
  - While it is set, every scan validation sleeps 200 ms inside the timed section, so the real latency histogram shows it.
  - Simulated entries now record their validation time in a separate `source="simulated"` histogram series. Gate scans are `source="gate"`.
  - The p95 alert sums both, so *Send 40 simulated scans* can push p95 past 150 ms and the alert goes Pending, then Firing. *Restore* deletes the switch, and Reset demo deletes it too.
- **Pipeline proof:** for each counted event the worker writes `processed_at` on `crowd:{aid}` and pushes `{ms, sim, t}` to `metrics:pipeline_ms` (last 200 events). `ms` is processedAt − scannedAt, which is real BFF and worker timestamps on one machine, so there's no clock skew. System Intelligence shows the last value, median and p95. **The worker must be restarted** to pick this up.
- **Cross-platform:** `npx expo export --platform android` and `--platform ios` both pass and produce Hermes bytecode bundles (5.6 MB each). No APK/IPA was built and nothing ran on a device: these are JavaScript bundles only.
- **Layout:**
  - The primary action is inline (its own right-aligned row under the content) on laptop and floating only on phone, so it no longer covers Home content on laptop.
  - Map labels whose best spot would still overlap are left out. A "N names hidden … zoom in or tap a pin" note appears instead. Those pins keep colour and icon, and the word is in the tap card and screen-reader label.
  - Labels also avoid the zoom controls and the legend.
- **Docs:** `docs/ARCHITECTURE.md` covers the hero flow, four decisions with rejected options, and known limits.

## D32: Parent-first Home, 13 Dec 2026

- **Layout:** Home now has a greeting, "Where should we go right now?", one large card, three place cards and a 4-pin map preview with "Open map", then the tiles and one "Simulated data" chip. The other screens are unchanged, except that the CrowdPulse screen gains the legend and the level thresholds.
- **The big card:**
  - It recommends the quietest place with live data that is walkable (within 5 km, not a day trip, not flagged `UNVERIFIED_CLOSED`).
  - The seed data has no opening hours, so **no place carries that flag today**. The filter is ready for when one does.
  - Under the card, "Skip for now" names the busiest Busy or Packed place.
- **Words on Home only:** Quiet, Busy and Packed, with the usual colour and icon. No percent, confidence or timestamps.
  - The queue sentence is a general expectation from the level ("Expect a short queue"), **not a measured wait**. We have no queue data, so Home shows no minutes.
- **No live data:** the card becomes "A good place to start" with "Usually quieter before 11 AM", marked as a general tip, not live data. The place cards show walk time only.
  - "See how it works" runs the existing simulated scenario (shown only when the demo key is set).
- **Primary action:** "Get timed entry" opens the pass screen for that place. It is inside the card on laptop and floats at the bottom on phone. When a pass is booked, a "Show my QR" chip sits next to the greeting (one tap).
- Old Home pieces (HeroBanner, CrowdPulseCard, LivePulseStrip, MapPanel, SearchResults) are no longer used; they were not deleted.

## D33: Real tile map, verified coordinates, Directions, read-aloud audio, calm light theme, time selector, 13 Dec 2026

- **Map (web):** Explore and the Home preview use Leaflet 1.9.4 (BSD-2-Clause) with OpenStreetMap
  tiles. We follow the OSM tile policy: HTTPS tile URL, visible "© OpenStreetMap contributors"
  attribution with a "Report a map issue" link, normal browser Referer, no prefetching or offline
  tile download. react-leaflet was rejected: its v5 licence (Hippocratic-2.1) is not open source.
  The phone app keeps the drawn schematic map (no native map library installed).
- **Coordinates:** 10 places were checked against Wikipedia / OpenStreetMap (sources S17–S26 in
  `docs/SOURCES.md`). Only verified places are drawn on the map. Kuthiramalika and Priyadarshini
  Planetarium are listed under the map as "Location not verified".
- **Directions:** opens Google Maps with the place *name* plus "Thiruvananthapuram"
  (`google.com/maps/dir/?api=1&destination=…`, the documented Maps URLs format), so Google finds the
  place itself rather than trusting our coordinates.
- **Audio:** the browser's built-in speech (SpeechSynthesis) reads each stop sentence by sentence;
  the current sentence is highlighted. If the browser has no speech, a timer at 2.5 words/second
  moves the highlight instead. Voice quality varies by device and the screen says so.
- **Light theme:** off-white background, white cards, dark grey text, one blue accent; crowd colours
  only on badges and pins. A script checked 102 text/background pairs in both themes against WCAG AA:
  0 failures.
- **Time selector (Now, +1 h, +2 h, +3 h, Earlier today):** "Earlier today" shows each place's busiest
  hour so far, counted from stored scans (no estimate). +1..3 h is a simple forecast: timed passes
  already booked for then, plus the usual number of entries at that time on earlier days (or today's
  average if no earlier day exists). It is labelled "Predicted from simulated history" with a one-line
  "why". Rejected: a statistical model; there is too little (and only simulated) history to fit one.

## D34: Pluggable data sources, event contract, dead-letter topic, purge tool, 13 Dec 2026

(Requested as "D26"; D26 was already used, so this is D34.)

- **Contract:** `docs/contracts/gate-scan.v1.json` (JSON Schema) defines the gate.scans event:
  `schemaVersion`, `id`, `attractionId`, `occurredAt`, `source` (simulated / gate_scan / partner_api /
  visitor_report), optional `gateId` and `requestId`. No pass or holder id.
- **Worker** validates every event (jsonschema 4.26.0, MIT). An event that breaks the contract is not
  counted: it goes to topic `gate.scans.dlq` with a reason (SCHEMA, NOT_JSON, KEY_MISMATCH, …) and is
  counted in Redis, exposed as `citypulse_dlq_events_total`.
- **Database:** `scans.source` column. Migration `infra/postgres/migrations/002_scan_source.sql`
  backfilled the live data (1,400 simulated rows → 'simulated', 1 gate scan → 'gate_scan'). The old
  `simulated` column is kept and kept in step, for compatibility.
- **Label from source:** the worker stores which sources are in each place's window; the app shows
  "Simulated data" when `GET /api/v1/sources` says a simulated source is enabled, or when a value's
  sources include `simulated`. While unknown (loading, offline) the label stays: honest by default.
- **Adapters:** `bff/app/sources/`: one interface, the simulator (today's demo, moved behind it) and two
  placeholders whose docstrings state the contract they must meet. `CROWD_SOURCES` (default
  `simulator`) chooses; with the simulator off, demo rush answers 409 SOURCE_DISABLED.
- **Purge:** `tools/purge_simulated.py` is a dry run unless `--yes`. Kept on purpose: passes, real gate
  scans, dedupe markers, and events already in Kafka. Steps to go live: `docs/DATA-SOURCES.md`.
- **Breaking change:** events in the old shape (eventId / scannedAt / simulated) now go to the DLQ.
  The running worker must be restarted together with the BFF.

## D35: Pre-commit, Dependabot, PR template, CODEOWNERS, correlation id, runbook, roadmap, 13 Dec 2026

- **Pre-commit 4.7.0 (MIT):** ruff-check v0.17.7 and gitleaks v8.30.1 on every commit, once
  `pre-commit install` is run (README). Both passed on the whole repo; the hook was not installed
  for you, because you do the commits.
- **Dependabot:** weekly PRs for pip (bff, worker, CI tools), npm (Expo packages grouped so the SDK
  moves together) and GitHub Actions.
- **PR template** (what changed, how tested, risk) and **CODEOWNERS** (one owner).
- **Correlation id:** the BFF makes a fresh `X-Request-Id` for every request (a client-sent value is
  ignored so nobody can forge ids into our logs), returns it in the header, writes it into the scan's
  outbox event (`requestId`), and the worker logs it. Logs from both are one JSON object per line.
- **Docs:** `docs/RUNBOOK.md` (both alerts: meaning, checks, fixes), `docs/ROADMAP.md`
  (Must / Should / Later and a Definition of Done).

## D36: Report crowd (visitor reports), 13 Dec 2026
- **What a visitor sends:** one word, Quiet / Busy / Packed, for one place. That's all. No photo is
  taken, uploaded or stored (this replaces the photo idea in D19 and `docs/plans/crowd-reports.md`;
  no camera or people-counting model is installed). No location, no free text, no client time:
  the request model forbids extra fields, so a photo, coordinates or a timestamp get 422 and nothing is kept.
- **Time:** the server's clock when the report arrives. **Expiry:** 45 minutes; older reports are
  never returned. Empty state: "No recent visitor reports".
- **Stored (Redis, one sorted set per place, key expires 45 min after the last report):** random
  report id, word, level, server time, `source = "visitor_report"`. **Not** the device id.
- **Rate limits:** token bucket per client IP (5, then 1 a minute) and one report per visitor per
  place per 30 minutes. That second key is an HMAC-SHA256 of device id + place, so it can't be
  turned back into the device id; it expires after 30 minutes.
- **Not mixed into the crowd level (honest scope):** the app shows "Visitors say: Busy, 3 reports"
  next to the gate-scan level. Fusing reports into the level (bounded, decaying, D19) is future work;
  the `visitor_report` source adapter stays a placeholder. Fraud: limits reduce it, they don't stop it.
- Endpoints: `POST` / `GET /api/v1/attractions/{id}/crowd-reports`. Tests: `bff/tests/test_reports.py`
  (no Docker needed).

## D37: Photo galleries, taste browsing by verified tags, lazy images, 13 Dec 2026
- **Photos:** 32 Commons candidates for 11 places are listed in `docs/SOURCES.md` ("Photo candidates"). We read
  their metadata through the Commons API, but **nothing is downloaded** until the user approves. Sree Chitra Art
  Gallery has no open-licence photo, so it keeps an illustration. Approved photos will go in
  `apps/shell/assets/photos` (≤1600 px, JPEG/WebP) and in `apps/shell/src/photos.ts`, cover photo first. Never hotlinked.
- **Gallery** (`packages/shared/ui/Gallery.tsx`): fixed-ratio box, swipe (touch) or arrow buttons (44 px),
  dots, thumbnails on the place page, and a fullscreen viewer (whole photo, ←/→/Esc, focus on Close). The
  viewer always shows the credit "Author, Licence, Wikimedia Commons", linked. Places with no photo show a
  labelled illustration and no credit. On a card, the gallery sits next to the card's "open" button, not
  inside it, so controls are never nested.
- **Lazy loading:** on web, `CoverPhoto.web.tsx` renders `<img loading="lazy" decoding="async" alt>` with
  object-fit (it reads React Native Web's internal asset registry; if that ever changes, the build fails
  loudly). Native keeps RN `Image`. Every card image now sits in a fixed-ratio box (16:9, 4:3 or 1:1).
- **Tags:** 1–3 per place in `data/attractions.json` (`label`, `kind`, `source`). Each one cites a row in
  SOURCES.md with a verbatim quote. A test checks that every tag's source is listed and that the label
  appears in the tag table. "Indoor/outdoor" was left out: no source says it. Home has "Browse by style"
  (tiles + chips + matching places), Explore has style chips, and all three searches also match tags.
  `tags` defaults to `[]`, so older Mongo documents or cache entries still load. **Re-run `app.seed_mongo`** to copy tags into Mongo.

## D38: Malayalam audio walk (machine translated, needs review), 13 Dec 2026

**What:** The audio player's gear menu has a Language choice: English or Malayalam (Hindi is not
offered). Only the audio walk changes language; the rest of the app stays English.

- **Text:** the four stop scripts were machine translated from the existing English scripts, with
  no new facts. Each is stored beside the English text in `data/walks.json` (and the Mongo
  `audio_stops` copy) with `textStatus: "MACHINE_TRANSLATED"` and
  `reviewNote: "machine translated, needs review"`. **No person has reviewed them.** A test checks
  that every number in an English script also appears in its Malayalam version.
- **Server:** the BFF now serves a language whose text is `HUMAN_REVIEWED` or `MACHINE_TRANSLATED`,
  and keeps the status in the reply so the app can label it. Anything else still falls back to
  English with `fallbackFrom` set.
- **Voice:** the browser speech API with `lang = ml-IN`, using an ml-IN voice if the device has one.
  If it has none, the subtitles still show and advance on a timer, and the player says "Malayalam
  voice not available on this device". We never read Malayalam text with an English voice.
- **Checked on the demo laptop (Windows 11, Chrome):** 21 voices, **none for Malayalam**. Windows
  has Microsoft Heera and Ravi (English, India) and Zira (English, US). So on this laptop the demo
  shows Malayalam subtitles only.
- **Font:** Malayalam text uses the stack Noto Sans Malayalam, Nirmala UI, Kartika, Manjari,
  Rachana, sans-serif. Noto Sans Malayalam is **not bundled yet**: that needs the package
  `@expo-google-fonts/noto-sans-malayalam@0.4.2` (MIT and OFL-1.1, checked with `npm view`), which
  is waiting for approval to install. Until then Windows uses its own Nirmala UI, which displays
  correctly.
