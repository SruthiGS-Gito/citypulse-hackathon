# Roadmap

Status as of 13 Dec 2026. "Done" means it passes the Definition of Done below.

## Must (done)

- Timed QR pass: demo payment, signed short-lived single-use token, boarding-pass card (D23)
- Gate scan: distinct reason codes, scan + outbox in one transaction, rate limits (D23)
- Hero flow: Postgres → Debezium CDC → Redpanda → worker → Redis → app polls (D21, D22)
- Live crowd levels: 45-min sliding window, hysteresis, freshness, "No recent data" (D24)
- Three modules (Wallet, Crowd & Map, Audio Guide) behind one BFF; web + phone layouts
- Postgres + MongoDB + Redis cache-aside with X-Cache proof (D31)
- CI: tests, typecheck, web build, pip-audit, npm audit, Bandit, CodeQL (public), gitleaks (D30)
- Metrics, two alerts, alert state in the app, runbook (D30, D31)
- Event contract `gate-scan.v1` with dead-letter topic; pluggable sources; purge tool (D34)
- Correlation id from HTTP request to worker log; pre-commit hooks; Dependabot (D35)

## Should (next)

- **Forecast**: today's +1..3 h is booked passes + simple history average, labelled "Predicted
  from simulated history". Next: weekday/holiday patterns, error bars, back-testing against real days.
- **Status layer**: opening hours and closures from a verified source (an `openStatus` field exists;
  nothing sets it yet), so "Best right now" never suggests a closed place.
- **TTS**: today the browser's voice reads the script ("Voice depends on your device"). Next:
  recorded or server-generated audio, offline download, Malayalam.
- Per-slot capacity limits on booking; verify the two unverified locations.

## Later

- **Real feeds**: venue gate scanners and partner APIs through the `partner_api` adapter
  (docs/DATA-SOURCES.md), then purge the simulated data.
- **Native builds**: Android/iOS bundles export today; build, sign and test on devices (EAS).
- **Multi-region**: Redpanda/Kafka partitions per city, read replicas for Postgres, Redis per
  region, the BFF stateless behind a load balancer (see scaling slides).
- Push updates instead of 3-second polling (Redis pub/sub `crowd.updates` already exists).

## Definition of Done

A change is done when all of these hold:

- [ ] Works end to end in the running app, at phone (390 px) and laptop (1440 px) widths
- [ ] Loading, error, empty and offline states exist for any new screen or data
- [ ] Every crowd status shows colour, icon and word; simulated data is labelled
- [ ] Contrast meets WCAG AA in light and dark; tap targets at least 44 px; labels on icons
- [ ] Server validates every input; SQL is parameterised; no tokens, secrets or PII in logs
- [ ] Tests cover the new behaviour; `ruff`, `pytest` and `tsc` pass; CI is green
- [ ] New packages: existence and licence checked, exact version pinned
- [ ] Anything approximated or simulated is documented; a plain-language entry in `docs/DECISIONS.md`
- [ ] No places of worship in the data
