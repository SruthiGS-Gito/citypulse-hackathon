import { CircleCheck, CircleX, ScanLine, Users } from 'lucide-react-native';
import { useState } from 'react';
import { TextInput, View } from 'react-native';
import {
  api,
  ApiError,
  Button,
  crowd,
  GlassCard,
  Chip,
  CrowdMeter,
  ErrorState,
  istTime,
  LoadingSkeleton,
  radius,
  space,
  Txt,
  usePolling,
  useRequest,
  useTheme,
} from '@citypulse/shared';

/**
 * Demo gate key, from apps/shell/.env.local (git-ignored; see apps/shell/.env.example).
 * Honest caveat: EXPO_PUBLIC_* values are compiled into this demo build. A real gate device
 * would hold its own key; the visitor app would never contain it.
 */
const GATE_KEY = process.env.EXPO_PUBLIC_DEMO_GATE_KEY ?? '';
const GATE_ID = 'demo-gate-1';
const UP_AMBER = 0.6; // SPEC §8: green -> amber at 60 %

interface LogEntry {
  at: number;
  ok: boolean;
  code: string;
  message: string;
  roundTripMs: number;
  serverMs?: number;
  simulated: boolean;
}

const REASON_TEXT: Record<string, string> = {
  TOKEN_MALFORMED: 'Not a CityPulse code',
  TOKEN_TAMPERED: 'Signature invalid: code was altered',
  TOKEN_EXPIRED: 'Code expired: ask the visitor to refresh',
  WRONG_VENUE: 'Pass is for a different attraction',
  OUTSIDE_SLOT: 'Outside the pass time slot',
  ALREADY_USED: 'Pass already used',
  PASS_CANCELLED: 'Pass cancelled',
  PASS_NOT_FOUND: 'Unknown pass',
  GATE_UNAUTHORIZED: 'Gate key rejected (check apps/shell/.env.local)',
  RATE_LIMITED: 'Too many scans: rate limit hit',
  NETWORK: "Can't reach the CityPulse server",
};

export function GateScanner() {
  const { colors, name } = useTheme();
  const attractions = useRequest((s) => api.attractions(s), []);
  const [venue, setVenue] = useState('sree-chitra-art-gallery');
  const live = usePolling((s) => api.attraction(venue, s), 3000, [venue]);
  const passes = usePolling((s) => api.myPasses(s), 5000, []);
  const [token, setToken] = useState('');
  const [busy, setBusy] = useState<'scan' | 'rush' | 'pick' | null>(null);
  const [log, setLog] = useState<LogEntry[]>([]);

  const add = (e: LogEntry) => setLog((l) => [e, ...l].slice(0, 8));
  const names = new Map(attractions.status === 'success' ? attractions.data.map((a) => [a.id, a.name]) : []);
  const bookable = passes.status === 'success' ? passes.data.filter((p) => p.status === 'booked') : [];

  if (!GATE_KEY) {
    return (
      <ErrorState
        title="Gate key not configured"
        message={
          'Create apps/shell/.env.local (git-ignored) with EXPO_PUBLIC_DEMO_GATE_KEY set to the same value as ' +
          'GATE_API_KEY in the repo .env, then restart "npx expo start --web".'
        }
      />
    );
  }

  const pick = async (passId: string) => {
    setBusy('pick');
    try {
      setToken((await api.qr(passId)).token);
    } catch (e) {
      const code = e instanceof ApiError ? e.code : 'NETWORK';
      add({ at: Date.now(), ok: false, code, message: REASON_TEXT[code] ?? 'Could not load the pass code', roundTripMs: 0, simulated: false });
    } finally {
      setBusy(null);
    }
  };

  const scan = async () => {
    setBusy('scan');
    const t0 = performance.now();
    try {
      const r = await api.scan({ token: token.trim(), gateId: GATE_ID, attractionId: venue, simulated: false }, GATE_KEY);
      add({ at: Date.now(), ok: true, code: 'ADMITTED', message: `Admitted to ${names.get(r.attractionId) ?? r.attractionId}`, roundTripMs: performance.now() - t0, serverMs: r.serverMs, simulated: false });
      setToken('');
      live.reload();
      passes.reload();
    } catch (e) {
      const code = e instanceof ApiError ? e.code : 'NETWORK';
      add({ at: Date.now(), ok: false, code, message: REASON_TEXT[code] ?? (e as Error).message, roundTripMs: performance.now() - t0, simulated: false });
    } finally {
      setBusy(null);
    }
  };

  const capacity = live.status === 'success' ? live.data.capacity : 0;
  const occupancy = live.status === 'success' ? (live.data.crowd.occupancy ?? 0) : 0;
  const toJustBelowAmber = Math.max(1, Math.min(200, Math.ceil(UP_AMBER * capacity) - 1 - occupancy));

  const rush = async (count: number) => {
    setBusy('rush');
    const t0 = performance.now();
    try {
      const r = await api.rush({ attractionId: venue, count, gateId: 'sim-gate' }, GATE_KEY);
      add({ at: Date.now(), ok: true, code: 'SIMULATED_RUSH', message: `${r.admitted} simulated entries admitted`, roundTripMs: performance.now() - t0, serverMs: r.serverMs, simulated: true });
      live.reload();
    } catch (e) {
      const code = e instanceof ApiError ? e.code : 'NETWORK';
      add({ at: Date.now(), ok: false, code, message: REASON_TEXT[code] ?? (e as Error).message, roundTripMs: performance.now() - t0, simulated: true });
    } finally {
      setBusy(null);
    }
  };

  const ok = crowd.green.badge[name];
  return (
    <View style={{ gap: space[6], maxWidth: 960, width: '100%', alignSelf: 'center' }}>
      <View>
        <Txt variant="eyebrow" color={colors.demo}>
          Demo tools
        </Txt>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[3], marginTop: space[1] }}>
          <ScanLine size={30} color={colors.demo} aria-hidden />
          <Txt variant="display" accessibilityRole="header">
            Gate Scanner
          </Txt>
        </View>
        <Txt tone="muted">
          Calls the real POST /api/v1/scans. Accepted scans go Postgres → CDC → Redpanda → worker → Redis, and the meter
          below updates within a few seconds.
        </Txt>
      </View>

      <GlassCard style={{ gap: space[3] }}>
        <Txt variant="bodyStrong" nativeID="venue-label">
          This gate belongs to
        </Txt>
        {attractions.status === 'loading' && <LoadingSkeleton blocks={[44]} />}
        {attractions.status === 'success' && (
          <View accessibilityLabelledBy="venue-label" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }}>
            {attractions.data.map((a) => (
              <Chip key={a.id} label={a.name} selected={a.id === venue} onPress={() => setVenue(a.id)} />
            ))}
          </View>
        )}
      </GlassCard>

      <GlassCard style={{ gap: space[3] }}>
        <Txt variant="h3">Live crowd · {names.get(venue) ?? venue}</Txt>
        <Txt variant="small" tone="subtle">
          Polls the BFF every 3 s. Lines on the bar: amber at 60 %, red at 85 % (it drops back only below 50 % / 75 %).
        </Txt>
        {live.status === 'loading' && <LoadingSkeleton blocks={[80]} />}
        {live.status === 'error' && <Txt tone="danger">Can't load the crowd level.</Txt>}
        {live.status === 'success' && <CrowdMeter state={live.data.crowd} capacity={live.data.capacity} stale={live.stale} />}
      </GlassCard>

      <GlassCard style={{ gap: space[4] }}>
        <Txt variant="h3">Scan a ticket</Txt>
        {bookable.length > 0 && (
          <View style={{ gap: space[2] }}>
            <Txt variant="small" tone="muted">
              Passes booked in this browser (fetches a fresh code):
            </Txt>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }}>
              {bookable.map((p) => (
                <Chip key={p.passId} label={`${names.get(p.attractionId) ?? p.attractionId} · ${istTime(p.slotStart)}`} selected={false} onPress={() => pick(p.passId)} />
              ))}
            </View>
          </View>
        )}
        <Txt variant="small" tone="muted" nativeID="token-label">
          Pass code (paste, or pick above)
        </Txt>
        <TextInput
          accessibilityLabelledBy="token-label"
          accessibilityLabel="Pass code"
          value={token}
          onChangeText={setToken}
          autoCapitalize="none"
          autoCorrect={false}
          multiline
          placeholder="v1.…"
          placeholderTextColor={colors.textSubtle}
          style={{
            minHeight: 72,
            borderWidth: 1,
            borderColor: colors.borderStrong,
            borderRadius: radius.lg,
            padding: space[3],
            color: colors.text,
            backgroundColor: colors.surfaceMuted,
            fontFamily: 'monospace',
            fontSize: 12,
          }}
        />
        <Button
          label="Scan ticket"
          icon={<ScanLine size={18} color={colors.onPrimary} />}
          onPress={scan}
          loading={busy === 'scan'}
          disabled={!token.trim() || busy !== null}
        />
      </GlassCard>

      <GlassCard style={{ gap: space[3] }}>
        <Txt variant="h3">Simulate rush</Txt>
        <Txt variant="small" tone="muted">
          Creates demo passes and admits them through the same sign → verify → one-transaction scan path. Every entry is
          flagged simulated, and the meter says so.
        </Txt>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }}>
          <Button
            kind="neutral"
            label={`Rush to just below amber (+${toJustBelowAmber} simulated)`}
            icon={<Users size={16} color={colors.text} />}
            onPress={() => rush(toJustBelowAmber)}
            loading={busy === 'rush'}
            disabled={busy !== null || live.status !== 'success'}
          />
          <Button kind="neutral" label="+10 simulated" onPress={() => rush(10)} disabled={busy !== null} />
        </View>
      </GlassCard>

      <View style={{ gap: space[2] }} accessibilityLiveRegion="polite">
        <Txt variant="h3">Results</Txt>
        {log.length === 0 && (
          <Txt tone="muted">No scans yet.</Txt>
        )}
        {log.map((e) => (
          <View
            key={e.at}
            style={{
              flexDirection: 'row',
              gap: space[3],
              alignItems: 'center',
              padding: space[3],
              borderRadius: radius.xl,
              borderWidth: 1,
              borderColor: e.ok ? ok.border : colors.danger,
              backgroundColor: e.ok ? ok.bg : colors.dangerSurface,
            }}
          >
            {e.ok ? <CircleCheck size={22} color={ok.text} aria-hidden /> : <CircleX size={22} color={colors.danger} aria-hidden />}
            <View style={{ flex: 1, gap: 2 }}>
              <Txt variant="bodyStrong" color={e.ok ? ok.text : colors.danger}>
                {e.ok ? 'Accepted' : 'Rejected'} · {e.code}
                {e.simulated ? ' · simulated' : ''}
              </Txt>
              <Txt variant="small" color={e.ok ? ok.text : colors.text}>
                {e.message}
              </Txt>
            </View>
            <Txt variant="small" color={e.ok ? ok.text : colors.text}>
              {Math.round(e.roundTripMs)} ms{e.serverMs !== undefined ? ` (server ${e.serverMs} ms)` : ''}
            </Txt>
          </View>
        ))}
      </View>
    </View>
  );
}
