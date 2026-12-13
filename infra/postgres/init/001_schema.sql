-- CityPulse transactional schema (runs once, on first start of an empty volume).
-- passes: timed tickets. scans: accepted gate entries. outbox: events for CDC (Debezium outbox router).

CREATE TABLE IF NOT EXISTS passes (
    id             uuid PRIMARY KEY,
    holder_id      uuid        NOT NULL,              -- random device id, no PII
    attraction_id  text        NOT NULL,
    slot_start     timestamptz NOT NULL,
    slot_end       timestamptz NOT NULL,
    status         text        NOT NULL DEFAULT 'booked'
                   CHECK (status IN ('booked', 'used', 'cancelled')),
    payment_ref    text        NOT NULL,              -- 'DEMO-…' : demo payment, no money moves
    amount_paise   integer     NOT NULL DEFAULT 0 CHECK (amount_paise >= 0),
    created_at     timestamptz NOT NULL DEFAULT now(),
    used_at        timestamptz,
    CHECK (slot_end > slot_start)
);
CREATE INDEX IF NOT EXISTS passes_holder_idx ON passes (holder_id);

CREATE TABLE IF NOT EXISTS scans (
    id             uuid PRIMARY KEY,
    pass_id        uuid        NOT NULL REFERENCES passes (id),
    attraction_id  text        NOT NULL,
    gate_id        text        NOT NULL,
    scanned_at     timestamptz NOT NULL DEFAULT now(),
    simulated      boolean     NOT NULL DEFAULT false,
    -- where the entry came from (docs/contracts/gate-scan.v1.json); simulated = (source = 'simulated')
    source         text        NOT NULL DEFAULT 'gate_scan'
                   CONSTRAINT scans_source_check
                   CHECK (source IN ('simulated', 'gate_scan', 'partner_api', 'visitor_report'))
);
-- Belt and braces for single use: at most one accepted scan per pass.
CREATE UNIQUE INDEX IF NOT EXISTS scans_one_per_pass ON scans (pass_id);
CREATE INDEX IF NOT EXISTS scans_source_idx ON scans (source);
CREATE INDEX IF NOT EXISTS scans_attraction_time_idx ON scans (attraction_id, scanned_at);

-- Column names follow the Debezium Outbox Event Router defaults (verified in Debezium 3.7 docs).
CREATE TABLE IF NOT EXISTS outbox (
    id             uuid         PRIMARY KEY,           -- becomes eventId (idempotency key)
    aggregatetype  varchar(255) NOT NULL,              -- routes to topic ('gate.scans')
    aggregateid    varchar(255) NOT NULL,              -- attraction id -> message key -> partition
    type           varchar(255) NOT NULL,              -- 'GateScanAccepted'
    payload        jsonb        NOT NULL,
    created_at     timestamptz  NOT NULL DEFAULT now()
);
