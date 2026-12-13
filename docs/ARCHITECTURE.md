# CityPulse architecture

One page on how a gate scan becomes a colour on the screen, why it is built this way, and
what it does not do. Every decision is logged in more detail in `docs/DECISIONS.md`.

## Parts

| Part | Tech | Job |
|---|---|---|
| App | Expo + React Native Web, TypeScript | One app for web and phone. Three modules (Wallet, Crowd & Map, Audio Guide) composed by a shell |
| BFF | Python 3.12, FastAPI | The only API the app talks to: passes, scans, crowd, content, demo tools, `/metrics` |
| Postgres | 17 | Passes, scans and the outbox: anything that must stay correct under concurrent scans |
| Debezium Connect | 3.7 | Reads committed outbox rows from the Postgres write-ahead log (CDC) |
| Redpanda | 26.3 | Event broker (Kafka protocol), topic `gate.scans`, keyed by attraction id |
| Occupancy worker | Python | Consumes `gate.scans`, keeps per-attraction windows and levels in Redis |
| Redis | 8.6 | Occupancy windows, current levels, history, caches, rate-limit buckets, counters |
| MongoDB | 8.0 | Attraction descriptions and audio-walk content |
| Prometheus | 3.17 | Scrapes the BFF's `/metrics`, evaluates two alert rules |

## The hero flow, step by step

1. **Book.** The visitor picks a place and a time slot and taps *Demo payment* (no real payment, no
   personal data). The BFF stores the pass in Postgres and returns a QR code: a short-lived token
   signed with HMAC (pass id, attraction, slot, expiry, unique id).
2. **Scan.** The gate (or the Gate Scanner demo screen) sends the token to `POST /api/v1/scans`
   with its gate key. The BFF rate-limits (token bucket), then checks the signature in constant time,
   the expiry, the venue and the slot. Each failure has its own reason code (for example
   `TOKEN_TAMPERED`, `OUTSIDE_SLOT`, `ALREADY_USED`).
3. **One transaction.** On success the BFF writes the scan row **and** an outbox row in a single
   Postgres transaction. A unique index on the pass makes a second scan fail, even when two gates
   scan at the same moment. The token is never logged.
4. **CDC.** Debezium sees the committed outbox row in the write-ahead log and publishes it to
   Redpanda topic `gate.scans`, keyed by attraction id. All scans for one place stay in order
   on one partition (FIFO per attraction).
5. **Worker.**
   - The occupancy worker skips duplicates with Redis `SET NX` on the event id, so each scan counts once.
   - It adds the entry to a 45-minute sliding window (sorted set) and computes occupancy ÷ capacity.
   - It applies hysteresis: up to Moderate at 60 %, back to Low below 50 %; up to High at 85 %, back below 75 %.
   - It writes level, percent, confidence, `updated_at` and `processed_at` to Redis, and stores the
     end-to-end time from *scan accepted* to *level updated*.
6. **Read.** The app polls the BFF every 3 seconds. The BFF reads levels from Redis and content
   through a cache (Redis in front of MongoDB, `X-Cache: HIT/MISS`). A place with no recent scans
   shows **No recent data** rather than an old value.
7. **See it.**
   - The badge changes colour, icon and word: Low, Moderate, High, or Unknown.
   - Home suggests a quieter place within 5 km.
   - System Intelligence shows the pipeline time, cache hit ratio and alert states.

## Four key decisions

| Decision | Chosen | Rejected, and why |
|---|---|---|
| Getting scans to the broker | **Transactional outbox + Debezium CDC.** The scan and its event commit together, so we never admit someone without an event, or send an event for a failed scan. | *BFF writes to Postgres, then publishes to the broker* (dual write): a crash between the two loses or invents events. *Outbox relay poller*: works, but polls the table. Kept as the documented fallback, not needed (D22). |
| Single-use tickets | **Enforced in Postgres**, inside the scan transaction (unique index, conditional update). | *Redis `SETNX` as the lock*: fast, but separate from the scan row and not durable, so a restart or a split write could let a ticket in twice. |
| Crowd level | **Sliding window in Redis + hysteresis + idempotent consumer.** | *Plain counter* (`INCR` on entry): there are no exit scans, so it would only grow, and duplicates would double-count. *Single threshold*: the colour flickers when a place hovers around 60 %. |
| Three modules | **Build-time composition**: three workspace packages that import only `@citypulse/shared`; the shell routes and passes callbacks. | *Runtime module federation* (remote bundles loaded at run time): not reliably supported on Expo / React Native native, and adds deployment parts that a demo doesn't need. |

## Known limits

- **The three modules are bounded modules, not separately deployed micro-frontends.** They
  are separate packages with enforced import rules, built into one app bundle.
- **Crowd data is simulated.** Scans come from the demo tools and the Gate Scanner screen, and every
  crowd badge says so. There are no real gates or visitors.
- **Occupancy is an estimate.** With no exit scans, "inside" means *entered in the last 45
  minutes*.
- **Redpanda is Kafka-compatible, not Apache Kafka.** Same protocol and client library, a
  different server.
- **No native app builds were tested.** `expo export --platform android` and `--platform ios` produce
  JavaScript bundles. No APK/IPA was built and nothing ran on a phone. The phone layout was checked in
  a narrow browser window.
- **Live updates are polled every 3 s, not pushed.** This is simpler and works the same on web and
  native. It costs a little latency and some extra requests.
- **Map positions are schematic** ("Approximate positions"), and there are no map tiles.
- **Single node for everything.** The scaling strategy is in the slides; nothing here is replicated.
- **Security scanning:** CodeQL runs only while the repo is public (licence). Bandit, pip-audit,
  npm audit and gitleaks always run.
- **`/metrics` has no authentication.** It is meant to be reachable only from localhost and
  Prometheus. The *slow gate* switch is demo-only and switches itself off after 15 minutes.
