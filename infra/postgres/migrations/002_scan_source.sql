-- 002: where each scan came from (contract gate-scan.v1, field "source"). Safe to run twice.
-- For volumes created before 2026-12-13. Fresh volumes get the same column from init/001_schema.sql.
-- Run:  docker compose --env-file .env -f infra/docker-compose.yml exec -T postgres \
--         sh -c 'psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB"' < infra/postgres/migrations/002_scan_source.sql
BEGIN;
ALTER TABLE scans ADD COLUMN IF NOT EXISTS source text;
-- Backfill: every existing simulated row is 'simulated'; anything else came through a gate.
UPDATE scans SET source = CASE WHEN simulated THEN 'simulated' ELSE 'gate_scan' END WHERE source IS NULL;
ALTER TABLE scans ALTER COLUMN source SET DEFAULT 'gate_scan';
ALTER TABLE scans ALTER COLUMN source SET NOT NULL;
ALTER TABLE scans DROP CONSTRAINT IF EXISTS scans_source_check;
ALTER TABLE scans ADD CONSTRAINT scans_source_check
    CHECK (source IN ('simulated', 'gate_scan', 'partner_api', 'visitor_report'));
CREATE INDEX IF NOT EXISTS scans_source_idx ON scans (source);
CREATE INDEX IF NOT EXISTS scans_attraction_time_idx ON scans (attraction_id, scanned_at);
COMMIT;
