/**
 * Demo-tool proof cards for System Intelligence: cache (cold vs warm), alert (slow gate) and
 * pipeline (scan accepted -> crowd level updated). All numbers come from the BFF / Redis.
 */
import { Database, Snail, Timer, Zap } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import {
  api,
  ApiError,
  Button,
  GlassCard,
  SimulatedChip,
  space,
  Txt,
  useTheme,
  type SystemMetrics,
  type TimedRead,
} from '@citypulse/shared';

const GATE_KEY = process.env.EXPO_PUBLIC_DEMO_GATE_KEY ?? '';
const SLOW_SCAN_VENUE = 'napier-museum';
const SLOW_SCAN_COUNT = 40;

const errText = (e: unknown) => (e instanceof ApiError ? `${e.code}: ${e.message}` : "Can't reach the BFF.");
const fmtMs = (ms: number | null | undefined) =>
  ms == null ? '—' : ms >= 1000 ? `${(ms / 1000).toFixed(1)} s` : `${Math.round(ms)} ms`;
const pct = (r: number | null | undefined) => (r == null ? 'no reads yet' : `${Math.round(r * 100)}%`);

function Header({ icon, title, sub }: { icon: React.ReactNode; title: string; sub: string }) {
  return (
    <View style={{ gap: 2 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }}>
        <View aria-hidden>{icon}</View>
        <Txt variant="h3">{title}</Txt>
      </View>
      <Txt variant="small" tone="subtle">
        {sub}
      </Txt>
    </View>
  );
}

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <View accessible accessibilityLabel={`${label}: ${value}${sub ? `, ${sub}` : ''}`} style={{ flexGrow: 1, flexBasis: 110, gap: 2 }}>
      <Txt variant="caption" tone="subtle">
        {label}
      </Txt>
      <Txt variant="h2">{value}</Txt>
      {sub && (
        <Txt variant="caption" tone="subtle">
          {sub}
        </Txt>
      )}
    </View>
  );
}

const card = { flexGrow: 1, flexBasis: 320, gap: space[3] } as const;

/** Evict the content cache, read twice: the first read is a real MISS (MongoDB), the second a HIT (Redis). */
export function CacheDemoCard({ m, onDone }: { m: SystemMetrics | null; onDone: () => void }) {
  const { colors } = useTheme();
  const [busy, setBusy] = useState(false);
  const [runs, setRuns] = useState<{ cold: TimedRead; warm: TimedRead } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const run = async () => {
    setBusy(true);
    setErr(null);
    try {
      await api.demoCacheEvict(GATE_KEY);
      const cold = await api.timedAttractions();
      const warm = await api.timedAttractions();
      setRuns({ cold, warm });
      onDone();
    } catch (e) {
      setErr(errText(e));
    } finally {
      setBusy(false);
    }
  };
  const content = m?.cache?.content;
  const crowdC = m?.cache?.crowd;
  return (
    <GlassCard style={card}>
      <Header icon={<Database size={18} color={colors.accent} />} title="Cache demo" sub="GET /api/v1/attractions, cold then warm (X-Cache, X-Response-Ms)" />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[3] }}>
        <Stat label={`Cold · ${runs?.cold.cache ?? 'MISS'}`} value={fmtMs(runs?.cold.serverMs)} sub={runs ? `${runs.cold.roundTripMs} ms round trip` : 'not run yet'} />
        <Stat label={`Warm · ${runs?.warm.cache ?? 'HIT'}`} value={fmtMs(runs?.warm.serverMs)} sub={runs ? `${runs.warm.roundTripMs} ms round trip` : 'not run yet'} />
      </View>
      <Txt variant="small" tone="muted">
        Hit ratio since reset: content {pct(content?.ratio)}
        {content ? ` (${content.hit} hit / ${content.miss} miss)` : ''} · crowd {pct(crowdC?.ratio)}
        {crowdC ? ` (${crowdC.hit} fresh / ${crowdC.miss} no recent data)` : ''}
      </Txt>
      {GATE_KEY ? (
        <Button kind="neutral" label="Run cache demo" icon={<Zap size={16} color={colors.text} />} onPress={run} loading={busy} disabled={busy} />
      ) : (
        <Txt tone="muted">Needs EXPO_PUBLIC_DEMO_GATE_KEY in apps/shell/.env.local.</Txt>
      )}
      {err && (
        <Txt tone="danger" variant="small" accessibilityLiveRegion="polite">
          {err}
        </Txt>
      )}
    </GlassCard>
  );
}

/** Demo only: +200 ms per scan validation so the p95 alert can be shown firing. */
export function SlowGateCard({ m, onDone }: { m: SystemMetrics | null; onDone: () => void }) {
  const { colors } = useTheme();
  const [busy, setBusy] = useState<'on' | 'off' | 'scans' | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const left = m?.slowGateSecondsLeft ?? null;
  const on = left !== null;
  const act = async (what: 'on' | 'off' | 'scans') => {
    setBusy(what);
    setMsg(null);
    try {
      if (what === 'scans') {
        const r = await api.rush({ attractionId: SLOW_SCAN_VENUE, count: SLOW_SCAN_COUNT, gateId: 'sim-slow-gate' }, GATE_KEY);
        setMsg({ ok: true, text: `${r.admitted} simulated scans at Napier Museum took ${fmtMs(r.serverMs)}. Prometheus scrapes every 10 s; the alert goes Pending, then Firing after 1 minute.` });
      } else {
        const r = await api.demoSlowGate(GATE_KEY, what === 'on');
        setMsg({ ok: true, text: r.on ? `Slow gate on: +${r.delayMs} ms per validation, switches itself off in 15 min.` : 'Restored: normal scan speed. The alert clears once slow scans leave the 5-minute window.' });
      }
      onDone();
    } catch (e) {
      setMsg({ ok: false, text: errText(e) });
    } finally {
      setBusy(null);
    }
  };
  return (
    <GlassCard style={card}>
      <Header icon={<Snail size={18} color={colors.demo} />} title="Alert demo: slow gate" sub="Demo only. Adds 200 ms to every scan validation." />
      <Txt variant="bodyStrong" color={on ? colors.demo : colors.textMuted}>
        {on ? `Slow gate ON · ${Math.ceil(left / 60)} min left` : 'Slow gate off (normal speed)'}
      </Txt>
      {GATE_KEY ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }}>
          {on ? (
            <Button kind="neutral" label="Restore" onPress={() => act('off')} loading={busy === 'off'} disabled={busy !== null} />
          ) : (
            <Button kind="neutral" label="Turn slow gate on" onPress={() => act('on')} loading={busy === 'on'} disabled={busy !== null} />
          )}
          <Button
            kind="neutral"
            label={`Send ${SLOW_SCAN_COUNT} simulated scans`}
            onPress={() => act('scans')}
            loading={busy === 'scans'}
            disabled={busy !== null || !on}
          />
        </View>
      ) : (
        <Txt tone="muted">Needs EXPO_PUBLIC_DEMO_GATE_KEY in apps/shell/.env.local.</Txt>
      )}
      {msg && (
        <Txt tone={msg.ok ? 'muted' : 'danger'} variant="small" accessibilityLiveRegion="polite">
          {msg.text}
        </Txt>
      )}
      <SimulatedChip inline freshness="Demo switch · scans are simulated" />
    </GlassCard>
  );
}

/** Scan accepted (scannedAt in the outbox event) -> crowd level written (worker processedAt). */
export function PipelineCard({ m }: { m: SystemMetrics | null }) {
  const { colors } = useTheme();
  const p = m?.pipeline;
  const ago = p?.lastAt ? Math.max(0, Math.round((Date.now() - p.lastAt) / 1000)) : null;
  return (
    <GlassCard style={card}>
      <Header icon={<Timer size={18} color={colors.accent} />} title="Pipeline time" sub="Scan accepted → Postgres → CDC → Redpanda → worker → Redis" />
      {!p || p.samples === 0 ? (
        <Txt tone="muted">No events processed since the last reset. Run the demo scenario or scan a ticket.</Txt>
      ) : (
        <>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[3] }}>
            <Stat label="Last event" value={fmtMs(p.lastMs)} sub={ago !== null ? `${ago} s ago` : undefined} />
            <Stat label="Median" value={fmtMs(p.p50)} />
            <Stat label="p95" value={fmtMs(p.p95)} sub={`${p.samples} events`} />
          </View>
          <Txt variant="caption" tone="subtle">
            From real timestamps: scannedAt (BFF) to processedAt (worker). Bursts queue in the broker, so p95 rises during a rush.
            {p.simulatedShare != null ? ` ${Math.round(p.simulatedShare * 100)}% of these events are simulated.` : ''}
          </Txt>
        </>
      )}
    </GlassCard>
  );
}
