# SPEC — CityPulse

Built for Brief #08: City Museum Pass, Crowd Meter & Audio Walk App.

Status: **draft v0.1** (2026-12-12). Items marked **[UNSURE]** still need a check against official docs before we build them.

## 1. User and pain point

**Primary user:** A city tourist on a phone, often on patchy mobile data, with 1–2 days and a list of landmarks.

**Pain:** They lose hours in ticket and entry queues at the famous landmarks while good museums ten minutes away sit half empty. They can't see how busy a place is before they walk there.

**Promise:** One pass in your phone wallet. You can see how busy each place is right now (green/amber/red). If your target is red, the app points you to a quieter place nearby. One walking loop with audio stops works offline.

**Secondary users:** Gate staff or turnstiles, which scan QR codes, and city operators, who watch crowd levels and alerts.

## 2. Demo scope (thin slice)

| In | Out (cut first if time is short) |
|---|---|
| 1 city, ~6 attractions (seed data, labelled demo) | Payments (tickets are free "reservations") |
| Timed slots + book ticket + rotating QR | Real user accounts / login (anonymous device holder id) |
| Gate scan endpoint + scan simulator | Multi-language |
| Live crowd colours + quieter nearby suggestions | Real maps SDK (simple list + static/OSM map if time allows) |
| 1 offline walking loop, ~4 audio stops | Exit scanning hardware |

## 3. Hero flow

```
[Gate / Simulator] --POST /api/v1/gate/scan--> [BFF]
   BFF: verify token signature + expiry + slot window   (rate-limited per gate)
   BFF -> Postgres, ONE transaction:
        UPDATE tickets SET used_at=now() WHERE id=$1 AND used_at IS NULL   (single-use)
        INSERT INTO gate_scans (...)
        INSERT INTO outbox (...)                                           (event)
   COMMIT
[Postgres WAL] --Debezium CDC (outbox event router)--> [Redpanda topic gate.scans, key = attractionId]
   (fallback: outbox-relay poller, if Debezium misses the 60-min timebox)
[occupancy-worker] consumes gate.scans (FIFO per attraction partition)
   -> Redis ZADD occupancy:{attractionId} score=scannedAt member=eventId   (idempotent)
   -> trim window, compute ratio, apply hysteresis -> level
   -> if level changed or every N s: PUBLISH crowd.updates {...}
[BFF] subscribed to Redis crowd.updates -> pushes Server-Sent Event to clients
[App] Crowd & Map MFE changes colour (green -> amber -> red)
```

## 4. Architecture

- **App shell** (Expo + React Native Web) hosts three MFEs: **Wallet**, **Crowd & Map**, **Audio Guide**.
  - Each MFE is its own workspace package with its own BFF route prefix. They share only `packages/shared` (types, API client, design tokens).
  - **[UNSURE]** Runtime module federation with Expo/Metro. If it's not reliable, we compose the MFEs at build time from independent packages and **document this honestly** as an approximation.
- **BFF** (Python + FastAPI, decision D5): REST API, Pydantic input validation, SSE push, Redis cache, rate limiting, `/metrics`.
- **Services** (Python): `occupancy-worker` (consumer), `scan-simulator` (labelled simulated traffic through the public API), `outbox-relay` (CDC fallback only).
- **Seed data:** `data/attractions.json` has 12 Thiruvananthapuram attractions. Names are verified (`docs/SOURCES.md`), 11 of 12 coordinates and every capacity are ILLUSTRATIVE, and every crowd value is SIMULATED. **No places of worship:** no tickets, crowd data or claims about them (D8). Mongo replaces the file in a later step.
- **Data:**
  - **Postgres:** transactional data. Slots, tickets, gate_scans, outbox. Uses `wal_level=logical` for CDC.
  - **MongoDB:** content. Attractions (name, description, geo point with `2dsphere` index for "nearby", capacity, dwell minutes) and walking loops with audio stops.
  - **Redis:** occupancy sliding windows, current level (hysteresis state), token buckets, attraction-list cache (TTL 30 s), pub/sub for live updates.
  - **Redpanda:** Kafka-compatible broker.

## 5. API contracts (BFF, base `/api/v1`)

All JSON. Errors use `{ "error": { "code": "STRING", "message": "human readable" } }`. Every input is validated server-side with a schema. IDs are UUIDs except attraction slugs.

Visitor identity: the app creates a random `holderId` (UUID) on first launch and sends it as the `X-Holder-Id` header. No name, email or phone is collected. **Demo approximation**, documented.

| Method & path | Purpose | Request | Response 2xx |
|---|---|---|---|
| `GET /attractions` | List with live level (**built**: content from Mongo via Redis cache-aside, crowd from worker's Redis hash) | — | `[{ id, name, category, location, locationStatus, capacity, capacityStatus, dwellMinutes, description, descriptionStatus, crowd:{level\|null, occupancy, percent, status: LIVE\|SIMULATED\|NO_RECENT_DATA, updatedAt, confidence}, ratio, interest, dayTrip, sources }]` |
| `GET /attractions/:id` | Detail | — | `{ id, name, description, capacity, dwellMinutes, level, ratio }` |
| `GET /attractions/:id/suggestions` | Quieter nearby places (**built**) | `?radiusKm=5` (max 5) | `[{ id, name, category, level, distanceKm }]`: only levels better than the target, within 5 km, never day-trip items; sorted by level then distance. Day-trip origin → `[]` |
| `GET /plan` | "Plan my time" calm route (**built**) | `?hours=1..6&interests=Museums\|Heritage\|Outdoors` (repeatable) | `{ hours, interests, stops:[{order,id,name,level,legKm}], totalKm, note }`: every leg ≤ 5 km from the previous stop, no day-trip items |
| `GET /attractions/:id/slots` | Bookable slots | `?date=YYYY-MM-DD` | `[{ slotId, start, end, remaining }]` |
| `POST /passes` | Buy pass, demo payment (**built**) | header `X-Holder-Id`; `{ attractionId, slotStart }` (on the hour, IST) | `201 { passId, attractionId, slotStart, slotEnd, status, payment:{ref:"DEMO-…", amountPaise:0}, qr:{token, expiresAt} }` |
| `GET /passes` | My passes (**built**) | header `X-Holder-Id` | `[{ passId, ..., status: booked\|used\|cancelled }]` |
| `GET /passes/:id/qr` | Fresh QR token (**built**) | header `X-Holder-Id` | `{ token, expiresAt }` (TTL 60 s; the app refreshes every 30 s) |
| `POST /scans` | Validate + admit (**built**) | header `X-Gate-Key`; `{ token, gateId, attractionId, simulated }` | `200 { result:"admitted" }`, or a reason code: 422 `TOKEN_MALFORMED` / `TOKEN_TAMPERED` / `TOKEN_EXPIRED` / `WRONG_VENUE` / `OUTSIDE_SLOT`, 409 `ALREADY_USED` / `PASS_CANCELLED`, 404 `PASS_NOT_FOUND`, 401 `GATE_UNAUTHORIZED`, 429 `RATE_LIMITED` |
| `GET /crowd` | Snapshot of all levels | — | `[{ attractionId, level, occupancy, capacity, ratio, updatedAt, simulated }]` |
| `GET /crowd/stream` | Live push (SSE) | — | `event: crowd.level` with the same shape as one `/crowd` item |
| `GET /walks/:id` | Walking loop with audio stops (**built**, from Mongo) | `?lang=en\|ml\|hi` | `{ id, lang, stops:[{ order, attractionId, title, script, textStatus, lang, fallbackFrom, audioUrl, location }], version }` |
| `GET /healthz` | Liveness | — | `{ status:"ok" }` |
| `GET /metrics` | Prometheus | — | text exposition |

**Live push on native:** SSE works on web. **[UNSURE]** Whether React Native native needs an SSE polyfill. Fallback is polling `GET /crowd` every 5 s.

## 6. QR token and security

- Token = compact signed token (HMAC-SHA256, secret from env). Claims: `tid` (ticket id), `aid` (attraction), `ss`/`se` (slot start/end), `iat`, `exp` (iat + 60 s), `jti`.
- Gate accepts only if: the signature is valid, it hasn't expired, `now` is within `[slotStart − 15 min, slotEnd]`, and the ticket is unused (the atomic `UPDATE ... WHERE used_at IS NULL` in the scan transaction is the single source of truth).
- Rotating 60 s tokens make a screenshot useless. **Trade-off:** a fully offline phone can't refresh. For the demo, the wallet caches the last token and shows an "offline: QR may expire" banner. Documented.
- `POST /scans` is rate-limited with a **token bucket in Redis** (atomic Lua) keyed by `gateId` (capacity 20, refill 10/s) and by client IP (40, 20/s). `POST /passes` too: per holder (5, 1 per 5 s) and per IP (20, 1/s). The simulator stays under this; a burst test shows a 429.
- Tokens are never logged. The logger redacts `token`, `authorization`, `x-gate-key`.
- Crowd data and scan events hold no ticket id or holder id, only attraction, gate, time.

## 7. Event schema

**Outbox table (Postgres)** — shaped for the Debezium Outbox Event Router **[UNSURE: confirm exact column names in current Debezium docs]**:

| column | type | note |
|---|---|---|
| `id` | uuid PK | becomes `eventId`, used for idempotency |
| `aggregatetype` | text | `attraction` → routes to topic `gate.scans` |
| `aggregateid` | text | attraction id → **message key → partition** (FIFO per attraction) |
| `type` | text | `GateScanAccepted` |
| `payload` | jsonb | below |
| `created_at` | timestamptz | |

**Topic `gate.scans`** — key `attractionId`, value:
```json
{
  "eventId": "uuid",
  "eventType": "GateScanAccepted",
  "version": 1,
  "attractionId": "city-history-museum",
  "gateId": "gate-a",
  "scannedAt": "2026-12-12T10:15:00Z",
  "simulated": true
}
```

**Redis pub/sub `crowd.updates`** (worker → BFF), same shape as a `/crowd` item.

**Idempotency:** the worker uses `ZADD occupancy:{aid} <scannedAtMs> <eventId>`. A redelivered event overwrites the same member, so occupancy never double-counts. The partition key gives FIFO per attraction. Order across attractions is not needed.

## 8. Crowd model and thresholds

- **Occupancy (sliding window):** visitors still assumed inside = accepted entry scans in the last `dwellMinutes` (per attraction, default 45). `ZREMRANGEBYSCORE` drops older entries, then `ZCARD` gives the count.
  **Approximation:** we have no exit scans, so we estimate dwell time. Documented.
- **Ratio** = occupancy / capacity.
- **Levels with hysteresis.** A place has to cross a higher line to go up than to come back down, so the colour doesn't flicker:

| Transition | Rule |
|---|---|
| green → amber | ratio ≥ 0.60 |
| amber → green | ratio < 0.50 |
| amber → red | ratio ≥ 0.85 |
| red → amber | ratio < 0.75 |
| green → red (jump) | ratio ≥ 0.85 |

- Last level stored in Redis `level:{aid}`. The worker publishes when the level changes, plus a heartbeat every 10 s for ratio updates.
- Every crowd payload has `simulated: true|false`, and the UI shows a "Simulated data" badge.

## 8b. Requirements added from the official brief (#08) and handbook

| From | Requirement | How we cover it | Priority |
|---|---|---|---|
| Brief | Cache **opening hours** + live crowd counts | Redis caches the attraction list, including an `openingHours` field once we have verified values (ILLUSTRATIVE until then) | Must |
| Brief | Relational DB for pass purchases, entry scans, **partner payouts** | Postgres `tickets`, `gate_scans`; `partner_payouts` as a simple daily per-attraction count × illustrative rate (one table + one query) | Should (cut if short) |
| Brief | NoSQL for **audio guide scripts, visitor tips, route pins** | Mongo collections `walks` (route pins + audio scripts) and `tips` | Must (tips: Should) |
| Brief | Event streaming should also **alert pass holders when time slots open** | Second consumer on the same event stream: when a slot's remaining capacity goes from 0 to >0 (cancellation/expiry), push a "slot open" notification over SSE to holders on a waitlist | Should, and a strong demo point for item 6 |
| Brief | Security scans on **QR ticket validation endpoints** | CI adds a DAST step (e.g. OWASP ZAP API scan against `/api/v1/gate/scan`) **[UNSURE: verify action/version]** | Must for item 7 |
| Brief | Monitor **ticket-scan latency at busy gates** | Histogram `gate_scan_duration_seconds{attraction}` + alert on p95 > 500 ms | Must for item 8 |
| Brief | Legacy: reconcile **daily museum entry counts** with on-prem Java/SOAP tourism board server | Slides: nightly job compares our per-attraction daily counts with the SOAP service's, through an adapter; mismatches raise an alert | Slides |
| Handbook | Item 9 needs **peak-hour auto-scaling, max-load handling, multi-region HA** | Slides must cover all four explicitly | Slides |
| Handbook | Item 8 says "real-time analytics" | Grafana (or the app's own operator view) showing live scans/min and levels | Should |
| Handbook | Deliverables: PPT + screen-recorded voice walkthrough (slides first, then live demo explaining what happens behind the scenes) + GitHub repo, uploaded to cloud storage with a shared link | Plan the last 90 minutes for recording | Must |
| Handbook | Event runs Nov 12, 9:00 AM – **Nov 13, 5:00 PM**; any change after that = disqualification | Hard stop. **[UNSURE]** The system clock says 2026-12-12, which doesn't match; confirm the real deadline date | Must |

## 8c. Live crowd reports from visitors (rules, D19; design in docs/plans/crowd-reports.md)

A **second input** to the same crowd pipeline. Gate scans stay. Status: planned, not built.

- **Capture:** photos only from the live in-app camera. No gallery uploads, no social-media scraping or posting. Report time = **server receive time**, never file or post time.
- **Location:** the phone's location is checked against the attraction (geofence); too far means rejected. Precise location is **never logged or stored**; only pass/fail is recorded.
- **Privacy:** the server counts people and stores only `{attraction_id, count, estimated_level, timestamp, confidence, anonymous report_id}` (+ `simulated` flag, pending approval). The image is **deleted immediately after counting**. No images or faces are stored, logged or sent to third parties.
- **Freshness:** reports expire after **45 minutes** and weigh less as they age. With no recent reports the UI says **"No recent reports"**. Old data is never shown as live.
- **Honesty:** one photo is one angle, so a count is a **soft signal**. It's compared with a per-place baseline, and several recent reports are combined. The UI shows confidence (low / medium / high) and the number of reports, and labels simulated vs real.
- **Abuse limits:** per-user rate limit, outliers dropped, no repeats within a short window. This **reduces fraud but does not remove it**.
- **Fusion:** combined with gate scans into **one crowd level** using the **same hysteresis** (§8).
- **Pipeline:** report → BFF (count, delete image, Postgres row + outbox) → event `crowd.reports` → worker → Redis crowd level → app.

## 9. Observability (item 8)

- Structured JSON logs (Python `logging` with a JSON formatter, or `structlog` **[UNSURE: pick + verify]**) with request id, and tokens redacted.
- Prometheus metrics: `http_request_duration_seconds`, `gate_scan_duration_seconds{attraction}`, `gate_scans_total{result}`, `rate_limited_total`, `events_consumed_total`, `consumer_lag_seconds`, `crowd_level{attraction}`.
- Alert rules (Prometheus): `AttractionRedTooLong` (red > 5 min), `ScanRejectRateHigh`, `ConsumerStalled` (no events for 2 min while scans are arriving).

## 10. CI (item 7) — GitHub Actions
Lint + typecheck + tests, CodeQL, dependency audit, secret scan, container scan. **[UNSURE]** Exact tool choice (e.g. gitleaks, Trivy, Semgrep). We'll verify the actions exist and pin them by version when we build CI.

## 11. Slides (items 9, 10)
- **Scaling:** partitions per attraction, stateless BFF horizontal scale, Redis cluster, read replicas, CDN for audio, backpressure.
- **Legacy Java/SOAP reconciliation:** an anti-corruption adapter maps the legacy ticketing SOAP service to our events, with nightly reconciliation of counts and mismatch reports. Java isn't installed locally, so this is slides plus a mock WSDL/sample only, unless we decide otherwise.
