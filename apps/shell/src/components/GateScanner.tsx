import { CircleCheck, CircleX, ScanLine, Ticket, Users } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import {
  api,
  ApiError,
  Button,
  crowd,
  CrowdMeter,
  Disclosure,
  ErrorState,
  InfoButton,
  istTime,
  LoadingSkeleton,
  radius,
  Segmented,
  space,
  Txt,
  useBreakpoint,
  usePolling,
  useRequest,
  useTheme,
} from '@citypulse/shared';
import { cameraScanSupported, Viewfinder } from './Viewfinder';

/** Short display name for the gate selector (same rule as the crowd screens). */
const shortName = (n: string) =>
  n
    .replace(/^Thiruvananthapuram /, '')
    .replace(' Museum of History and Heritage', ' Museum')
    .replace(' Science and Technology Museum', ' Science Museum')
    .replace(' Palace Museum', ' Palace');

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

interface Result extends LogEntry {
  place: string;
}

export function GateScanner() {
  const { colors, name } = useTheme();
  const { isLaptop } = useBreakpoint();
  const attractions = useRequest((s) => api.attractions(s), []);
  const [venue, setVenue] = useState('napier-museum');
  const live = usePolling((s) => api.attraction(venue, s), 3000, [venue]);
  const passes = usePolling((s) => api.myPasses(s), 5000, []);
  const [token, setToken] = useState('');
  const [busy, setBusy] = useState<'scan' | 'rush' | null>(null);
  const [log, setLog] = useState<Result[]>([]);
  const lastCamera = useRef<{ raw: string; at: number }>({ raw: '', at: 0 });

  const names = new Map(attractions.status === 'success' ? attractions.data.map((a) => [a.id, a.name]) : []);
  const bookable = passes.status === 'success' ? passes.data.filter((p) => p.status === 'booked' && Date.parse(p.slotEnd) > Date.now()) : [];
  const add = (e: Result) => setLog((l) => [e, ...l].slice(0, 6));

  if (!GATE_KEY) {
    return (
      <ErrorState
        title="Gate key not configured"
        message={'Create apps/shell/.env.local (git-ignored) with EXPO_PUBLIC_DEMO_GATE_KEY set to the same value as GATE_API_KEY in the repo .env, then restart "npx expo start --web".'}
      />
    );
  }

  /** Send one code to the real scan endpoint for the given gate. */
  const scan = async (raw: string, gateVenue = venue) => {
    const t = raw.trim();
    if (!t) return;
    setBusy('scan');
    const place = names.get(gateVenue) ?? gateVenue;
    const t0 = performance.now();
    try {
      const r = await api.scan({ token: t, gateId: GATE_ID, attractionId: gateVenue, simulated: false }, GATE_KEY);
      add({ at: Date.now(), ok: true, code: 'ADMITTED', message: `Admitted to ${names.get(r.attractionId) ?? r.attractionId}`, roundTripMs: performance.now() - t0, serverMs: r.serverMs, simulated: false, place });
      setToken('');
      live.reload();
      passes.reload();
    } catch (e) {
      const code = e instanceof ApiError ? e.code : 'NETWORK';
      add({ at: Date.now(), ok: false, code, message: REASON_TEXT[code] ?? (e as Error).message, roundTripMs: performance.now() - t0, simulated: false, place });
    } finally {
      setBusy(null);
    }
  };

  /** One tap: fetch the booked pass's current code and scan it at that pass's own gate. */
  const scanBooked = async (passId: string, attractionId: string) => {
    setVenue(attractionId);
    setBusy('scan');
    try {
      const { token: t } = await api.qr(passId);
      await scan(t, attractionId);
    } catch (e) {
      const code = e instanceof ApiError ? e.code : 'NETWORK';
      add({ at: Date.now(), ok: false, code, message: REASON_TEXT[code] ?? 'Could not load the pass code', roundTripMs: 0, simulated: false, place: names.get(attractionId) ?? attractionId });
      setBusy(null);
    }
  };

  /** Camera: ignore the same code seen again within 3 s, and anything while a scan is running. */
  const onCamera = (raw: string) => {
    const now = Date.now();
    if (busy || (raw === lastCamera.current.raw && now - lastCamera.current.at < 3000)) return;
    lastCamera.current = { raw, at: now };
    void scan(raw);
  };

  const capacity = live.status === 'success' ? live.data.capacity : 0;
  const occupancy = live.status === 'success' ? (live.data.crowd.occupancy ?? 0) : 0;
  const toJustBelowAmber = Math.max(1, Math.min(200, Math.ceil(UP_AMBER * capacity) - 1 - occupancy));
  const rush = async (count: number) => {
    setBusy('rush');
    const t0 = performance.now();
    try {
      const r = await api.rush({ attractionId: venue, count, gateId: 'sim-gate' }, GATE_KEY);
      add({ at: Date.now(), ok: true, code: 'SIMULATED_RUSH', message: `${r.admitted} simulated entries admitted`, roundTripMs: performance.now() - t0, serverMs: r.serverMs, simulated: true, place: names.get(venue) ?? venue });
      live.reload();
    } catch (e) {
      const code = e instanceof ApiError ? e.code : 'NETWORK';
      add({ at: Date.now(), ok: false, code, message: REASON_TEXT[code] ?? (e as Error).message, roundTripMs: performance.now() - t0, simulated: true, place: names.get(venue) ?? venue });
    } finally {
      setBusy(null);
    }
  };

  const ok = crowd.green.badge[name];
  const last = log[0];
  const card = { gap: space[4], padding: space[6], borderRadius: radius.card, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface } as const;

  const input = (
    <View style={card}>
      <Txt variant="h3" accessibilityRole="header">
        Scan a pass
      </Txt>
      {cameraScanSupported() ? (
        <Viewfinder onCode={onCamera} paused={busy !== null} />
      ) : (
        <Txt variant="small" tone="muted">
          This browser can&apos;t read QR codes from the camera. Use a booked pass below, or paste a code.
        </Txt>
      )}

      <View style={{ gap: space[2] }}>
        <Txt variant="h4" nativeID="booked-label">
          Use a booked pass
        </Txt>
        {passes.status === 'loading' && <LoadingSkeleton blocks={[44]} />}
        {passes.status === 'success' && bookable.length === 0 && (
          <Txt variant="small" tone="muted">
            No booked passes in this browser. Book one on the Pass page first.
          </Txt>
        )}
        <View accessibilityLabelledBy="booked-label" style={{ gap: space[2] }}>
          {bookable.slice(0, 5).map((p) => (
            <Pressable
              key={p.passId}
              accessibilityRole="button"
              accessibilityLabel={`Scan pass for ${names.get(p.attractionId) ?? p.attractionId}, ${istTime(p.slotStart)}`}
              disabled={busy !== null}
              onPress={() => scanBooked(p.passId, p.attractionId)}
              style={(st) => ({
                minHeight: 52,
                flexDirection: 'row',
                alignItems: 'center',
                gap: space[3],
                paddingHorizontal: space[4],
                borderRadius: radius.control,
                borderWidth: 1,
                borderColor: colors.border,
                backgroundColor: (st as { hovered?: boolean }).hovered ? colors.surfaceMuted : 'transparent',
                opacity: busy ? 0.6 : 1,
              })}
            >
              <Ticket size={18} color={colors.accent} aria-hidden />
              <Txt variant="bodyStrong" numberOfLines={1} style={{ flex: 1 }}>
                {names.get(p.attractionId) ?? p.attractionId}
              </Txt>
              <Txt variant="small" tone="muted">
                {istTime(p.slotStart)}
              </Txt>
              <ScanLine size={18} color={colors.textMuted} aria-hidden />
            </Pressable>
          ))}
        </View>
      </View>

      <Disclosure title="Paste a code" hint="For a code copied from the Pass page">
        <View style={{ gap: space[3] }}>
          <TextInput
            accessibilityLabel="Pass code"
            value={token}
            onChangeText={setToken}
            autoCapitalize="none"
            autoCorrect={false}
            multiline
            placeholder="v1.…"
            placeholderTextColor={colors.textSubtle}
            style={{ minHeight: 72, borderWidth: 1, borderColor: colors.borderStrong, borderRadius: radius.control, padding: space[3], color: colors.text, backgroundColor: colors.surfaceMuted, fontFamily: 'monospace', fontSize: 12 }}
          />
          <Button label="Scan code" icon={<ScanLine size={18} color={colors.onPrimary} />} onPress={() => scan(token)} loading={busy === 'scan'} disabled={!token.trim() || busy !== null} />
        </View>
      </Disclosure>
    </View>
  );

  const output = (
    <View style={{ gap: space[4] }}>
      <View
        accessibilityLiveRegion="assertive"
        accessibilityLabel={last ? `${last.ok ? 'Accepted' : 'Rejected'}: ${last.message}` : 'Waiting for a scan'}
        style={{
          minHeight: 200,
          padding: space[6],
          borderRadius: radius.card,
          alignItems: 'center',
          justifyContent: 'center',
          gap: space[2],
          borderWidth: 2,
          borderColor: !last ? colors.border : last.ok ? ok.border : colors.danger,
          backgroundColor: !last ? colors.surface : last.ok ? ok.bg : colors.dangerSurface,
        }}
      >
        {busy === 'scan' ? (
          <Txt variant="h3" tone="muted">
            Checking…
          </Txt>
        ) : !last ? (
          <>
            <ScanLine size={40} color={colors.textSubtle} aria-hidden />
            <Txt variant="h3" tone="muted">
              Waiting for a scan
            </Txt>
          </>
        ) : (
          <>
            {last.ok ? <CircleCheck size={56} color={ok.text} aria-hidden /> : <CircleX size={56} color={colors.danger} aria-hidden />}
            <Txt variant="display" color={last.ok ? ok.text : colors.danger}>
              {last.ok ? 'Accepted' : 'Rejected'}
            </Txt>
            <Txt variant="bodyStrong" color={last.ok ? ok.text : colors.text} style={{ textAlign: 'center' }}>
              {last.message}
              {last.simulated ? ' (simulated)' : ''}
            </Txt>
            <Txt variant="small" color={last.ok ? ok.text : colors.text}>
              {Math.round(last.roundTripMs)} ms round trip{last.serverMs !== undefined ? ` · server ${last.serverMs} ms` : ''}
            </Txt>
          </>
        )}
      </View>

      <View style={card}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space[2] }}>
          <Txt variant="h3" accessibilityRole="header" numberOfLines={1} style={{ flexShrink: 1 }}>
            Crowd at {names.get(venue) ?? venue}
          </Txt>
          <InfoButton label="How the meter updates" align="right">
            <Txt variant="small">
              An accepted scan writes the entry and an outbox row in one Postgres transaction. Change data capture sends it through Redpanda to the occupancy worker, which updates Redis. This page polls every 3 seconds.
            </Txt>
            <Txt variant="small">Amber from 60 %, red from 85 %; it drops back only below 50 % and 75 %.</Txt>
          </InfoButton>
        </View>
        {live.status === 'loading' && <LoadingSkeleton blocks={[80]} />}
        {live.status === 'error' && <Txt tone="danger">Can&apos;t load the crowd level.</Txt>}
        {live.status === 'success' && <CrowdMeter state={live.data.crowd} capacity={live.data.capacity} stale={live.stale} />}
      </View>

      {log.length > 1 && (
        <View style={{ gap: space[2] }}>
          <Txt variant="h4">Earlier scans</Txt>
          {log.slice(1).map((e) => (
            <View key={e.at} style={{ flexDirection: 'row', alignItems: 'center', gap: space[2], minHeight: 36 }}>
              {e.ok ? <CircleCheck size={16} color={ok.text} aria-hidden /> : <CircleX size={16} color={colors.danger} aria-hidden />}
              <Txt variant="small" style={{ flex: 1 }} numberOfLines={1}>
                {e.ok ? 'Accepted' : 'Rejected'} · {e.message}
                {e.simulated ? ' (simulated)' : ''}
              </Txt>
              <Txt variant="small" tone="muted">
                {Math.round(e.roundTripMs)} ms
              </Txt>
            </View>
          ))}
        </View>
      )}
    </View>
  );

  return (
    <View style={{ gap: space[6] }}>
      <View style={{ gap: space[1] }}>
        <Txt variant="eyebrow" color={colors.demo}>
          Demo tool
        </Txt>
        <Txt variant="display" accessibilityRole="header" aria-level={1}>
          Staff scanner
        </Txt>
      </View>

      <View style={{ gap: space[2] }}>
        <Txt variant="h4" nativeID="venue-label">
          This gate is at
        </Txt>
        {attractions.status === 'loading' && <LoadingSkeleton blocks={[44]} />}
        {attractions.status === 'success' && (
          <Segmented label="Gate location" scroll segmentWidth={200} segments={attractions.data.map((a) => ({ value: a.id, label: shortName(a.name), a11y: a.name }))} value={venue} onChange={setVenue} />
        )}
      </View>

      <View style={{ flexDirection: isLaptop ? 'row' : 'column', gap: space[6], alignItems: 'flex-start' }}>
        <View style={{ flex: isLaptop ? 1 : undefined, width: isLaptop ? undefined : '100%', minWidth: 0 }}>{input}</View>
        <View style={{ flex: isLaptop ? 1 : undefined, width: isLaptop ? undefined : '100%', minWidth: 0 }}>{output}</View>
      </View>

      <Disclosure title="Simulate a rush" hint="Adds simulated entries through the same scan path">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }}>
          <Button kind="neutral" label={`To just below amber (+${toJustBelowAmber} simulated)`} icon={<Users size={16} color={colors.text} />} onPress={() => rush(toJustBelowAmber)} loading={busy === 'rush'} disabled={busy !== null || live.status !== 'success'} />
          <Button kind="neutral" label="+10 simulated" onPress={() => rush(10)} disabled={busy !== null} />
        </View>
      </Disclosure>
    </View>
  );
}
