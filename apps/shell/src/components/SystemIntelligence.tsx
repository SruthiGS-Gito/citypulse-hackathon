import { Activity, BellRing, CircleCheck, CircleX, Clock, Cpu, Gauge, Lightbulb, Play, RotateCcw, ScanLine, TriangleAlert, WifiOff } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import {
  api,
  ApiError,
  Button,
  crowd,
  CrowdDot,
  crowdStyle,
  ErrorState,
  GlassCard,
  liveOf,
  LiveChip,
  LoadingSkeleton,
  radius,
  SimulatedChip,
  space,
  Txt,
  useBreakpoint,
  usePolling,
  useTheme,
  type Attraction,
  type CrowdLevel,
  type SystemMetrics,
} from '@citypulse/shared';
import { CacheDemoCard, PipelineCard, SlowGateCard } from './ProofCards';

const levelOf = (a: Attraction): CrowdLevel | null => (a.crowd.status === 'NO_RECENT_DATA' ? null : a.crowd.level);
/** Same thresholds as the worker's rising edges (SPEC §8), applied to the mean. */
const levelForPct = (p: number): CrowdLevel => (p >= 85 ? 'red' : p >= 60 ? 'amber' : 'green');

const REASON_TEXT: Record<string, string> = {
  ALREADY_USED: 'already used',
  TOKEN_EXPIRED: 'expired code',
  TOKEN_TAMPERED: 'tampered code',
  TOKEN_MALFORMED: 'unreadable code',
  WRONG_VENUE: 'wrong venue',
  OUTSIDE_SLOT: 'outside slot',
  PASS_NOT_FOUND: 'unknown pass',
  PASS_CANCELLED: 'cancelled pass',
};

/** Insights written from the numbers on screen; nothing here is a prediction. */
export function insightsFrom(m: SystemMetrics | null, places: Attraction[]): string[] {
  const out: string[] = [];
  const withData = places.filter((a) => levelOf(a) !== null && a.crowd.percent !== null);
  if (withData.length) {
    const sorted = [...withData].sort((a, b) => (b.crowd.percent ?? 0) - (a.crowd.percent ?? 0));
    const top = sorted[0];
    out.push(`Busiest now: ${top.name} at ${top.crowd.percent!.toFixed(0)}% (${crowdStyle(levelOf(top)).short}).`);
    if (sorted.length > 1) {
      const low = sorted[sorted.length - 1];
      out.push(`Quietest with data: ${low.name} at ${low.crowd.percent!.toFixed(0)}%.`);
    }
  }
  const none = places.length - withData.length;
  if (none > 0) out.push(`${none} of ${places.length} places have no scans in the last 45 minutes, so they show no level.`);
  if (m?.scans) {
    const s = m.scans;
    if (s.latency.p95 !== null) out.push(`Scan check p95: ${s.latency.p95.toFixed(0)} ms server time over the last ${s.latency.samples} real scans.`);
    const reasons = Object.entries(s.byReason).sort((a, b) => b[1] - a[1]);
    if (reasons.length) out.push(`Most common rejection: ${REASON_TEXT[reasons[0][0]] ?? reasons[0][0]} (${reasons[0][1]}).`);
    if (s.total > 0) out.push(`${Math.round((s.simulatedAccepted / s.total) * 100)}% of counted scans came from the simulator.`);
  }
  if (m?.stored) out.push(`Postgres holds ${m.stored.total} scan rows (${m.stored.simulated} simulated).`);
  if (out.length === 0) out.push('No scans yet. Run a simulated rush from Home or the Gate Scanner to see numbers here.');
  return out;
}

export function SystemIntelligence() {
  const { colors, name } = useTheme();
  const { isWide, isLaptop } = useBreakpoint();
  const metrics = usePolling((s) => api.systemMetrics(s), 5000, []);
  const places = usePolling((s) => api.attractions(s), 5000, []);

  if (metrics.status === 'loading' || places.status === 'loading') return <LoadingSkeleton blocks={[120, 260]} />;
  if (places.status === 'error')
    return <ErrorState title="Can't reach the BFF" message="System numbers come from the running BFF." onRetry={places.reload} />;
  const m = metrics.status === 'success' ? metrics.data : null;
  const all = places.data;
  const withData = all.filter((a) => levelOf(a) !== null && a.crowd.percent !== null);
  const avg = withData.length ? withData.reduce((t, a) => t + (a.crowd.percent ?? 0), 0) / withData.length : null;
  const s = m?.scans;
  const dash = '—';

  const tiles: { icon: ReactNode; label: string; value: string; sub?: string }[] = [
    { icon: <ScanLine size={18} color={colors.accent} />, label: 'Total validations', value: s ? String(s.total) : dash, sub: 'since Redis started' },
    { icon: <CircleCheck size={18} color={colors.accent} />, label: 'Accepted', value: s ? String(s.accepted) : dash, sub: s ? `${s.simulatedAccepted} simulated` : undefined },
    { icon: <CircleX size={18} color={colors.danger} />, label: 'Rejected', value: s ? String(s.rejected) : dash, sub: s && s.total ? `${Math.round((s.rejected / s.total) * 100)}% of all` : undefined },
    {
      icon: <Gauge size={18} color={colors.accent} />,
      label: 'Average crowd level',
      value: avg !== null ? `${avg.toFixed(0)}%` : dash,
      sub: avg !== null ? `${crowdStyle(levelForPct(avg)).short} · mean of ${withData.length} places` : 'no places with data',
    },
    { icon: <Activity size={18} color={colors.accent} />, label: 'Scan latency p95', value: s?.latency.p95 != null ? `${s.latency.p95.toFixed(0)} ms` : dash, sub: s ? `${s.latency.samples} real scans` : undefined },
  ];

  return (
    <ScrollView contentContainerStyle={{ padding: isLaptop ? 0 : space[4], paddingBottom: space[12], gap: space[5] }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: space[3] }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[3] }}>
          <Cpu size={30} color={colors.demo} aria-hidden />
          <View>
            <Txt variant="display" accessibilityRole="header">
              System Intelligence
            </Txt>
            <Txt tone="muted">Demo tool: live counters from the BFF, Redis and Postgres</Txt>
          </View>
        </View>
        <LiveChip live={liveOf(metrics.status === 'success' ? metrics : places)} label="Live" />
      </View>
      <DemoControls onDone={() => { metrics.reload(); places.reload(); }} />
      <AlertsCard />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[5] }}>
        <PipelineCard m={m} />
        <CacheDemoCard m={m} onDone={metrics.reload} />
        <SlowGateCard m={m} onDone={metrics.reload} />
      </View>
      {metrics.status === 'error' && (
        <Txt tone="danger">Metrics endpoint unavailable (is DEMO_TOOLS on?). Crowd panels below still work.</Txt>
      )}

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[3] }}>
        {tiles.map((t) => (
          <GlassCard key={t.label} style={{ flexGrow: 1, flexBasis: isLaptop ? 170 : 150, gap: space[1.5] }} accessible accessibilityLabel={`${t.label}: ${t.value}${t.sub ? `, ${t.sub}` : ''}`}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }}>
              <View aria-hidden>{t.icon}</View>
              <Txt variant="small" tone="subtle">
                {t.label}
              </Txt>
            </View>
            <Txt variant="display" style={{ fontSize: 30, lineHeight: 36 }}>
              {t.value}
            </Txt>
            {t.sub && (
              <Txt variant="caption" tone="subtle">
                {t.sub}
              </Txt>
            )}
          </GlassCard>
        ))}
      </View>

      <View style={{ flexDirection: isWide ? 'row' : 'column', gap: space[5], alignItems: 'flex-start' }}>
        <GlassCard style={{ flex: isWide ? 7 : undefined, width: isWide ? undefined : '100%', gap: space[3] }}>
          <Txt variant="h3">Crowd heat by attraction</Txt>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }}>
            {[...all]
              .sort((a, b) => (b.crowd.percent ?? -1) - (a.crowd.percent ?? -1))
              .map((a) => {
                const l = levelOf(a);
                const c = crowdStyle(l);
                return (
                  <View
                    key={a.id}
                    accessible
                    accessibilityLabel={`${a.name}: ${c.word}${l && a.crowd.percent !== null ? `, ${a.crowd.percent.toFixed(0)} percent` : ''}`}
                    style={{ flexGrow: 1, flexBasis: 150, minHeight: 72, padding: space[3], gap: space[1.5], borderRadius: radius.lg, backgroundColor: c.badge[name].bg, borderWidth: 1, borderColor: c.badge[name].border }}
                  >
                    <Txt variant="small" numberOfLines={1} style={{ fontWeight: '600' }}>
                      {a.name}
                    </Txt>
                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                        <CrowdDot level={l} size={14} />
                        <Txt variant="caption" tone="muted">
                          {c.short}
                        </Txt>
                      </View>
                      <Txt variant="bodyStrong">{l && a.crowd.percent !== null ? `${a.crowd.percent.toFixed(0)}%` : '—'}</Txt>
                    </View>
                  </View>
                );
              })}
          </View>
          <SimulatedChip freshness="Levels from simulated gate scans" />
        </GlassCard>

        <GlassCard style={{ flex: isWide ? 5 : undefined, width: isWide ? undefined : '100%', gap: space[3] }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }}>
            <Lightbulb size={18} color={colors.cta} aria-hidden />
            <Txt variant="h3">Insights</Txt>
          </View>
          {insightsFrom(m, all).map((t) => (
            <View key={t} style={{ flexDirection: 'row', gap: space[2], alignItems: 'flex-start' }}>
              <Txt color={colors.accent}>•</Txt>
              <Txt style={{ flex: 1 }}>{t}</Txt>
            </View>
          ))}
          {s && Object.keys(s.byReason).length > 0 && (
            <View style={{ gap: space[1.5], paddingTop: space[2], borderTopWidth: 1, borderTopColor: colors.glassBorder }}>
              <Txt variant="small" tone="subtle">
                Rejections by reason
              </Txt>
              {Object.entries(s.byReason).sort((a, b) => b[1] - a[1]).map(([code, n]) => (
                <View key={code} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Txt variant="small">{code}</Txt>
                  <Txt variant="small" style={{ fontWeight: '700' }}>
                    {n}
                  </Txt>
                </View>
              ))}
            </View>
          )}
          <Txt variant="caption" tone="subtle">
            {m?.note ?? 'Metrics unavailable.'}
          </Txt>
        </GlassCard>
      </View>
    </ScrollView>
  );
}

/** Demo gate key from the git-ignored apps/shell/.env.local (same value as the BFF's GATE_API_KEY). */
const GATE_KEY = process.env.EXPO_PUBLIC_DEMO_GATE_KEY ?? '';

/** Reset (two taps) and a fixed scenario. Both go through the BFF with the demo gate key. */
function DemoControls({ onDone }: { onDone: () => void }) {
  const { colors } = useTheme();
  const [busy, setBusy] = useState<'reset' | 'scenario' | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const fail = (e: unknown) =>
    setMsg({ ok: false, text: e instanceof ApiError ? `${e.code}: ${e.message}` : "Can't reach the BFF." });

  const reset = async () => {
    if (!confirm) {
      setConfirm(true);
      setMsg(null);
      return;
    }
    setBusy('reset');
    setConfirm(false);
    try {
      const r = await api.demoReset(GATE_KEY);
      setMsg({ ok: true, text: `Reset: ${r.deletedKeys} Redis keys cleared. Every place now shows no recent data. ${r.note}` });
      onDone();
    } catch (e) {
      fail(e);
    } finally {
      setBusy(null);
    }
  };
  const scenario = async () => {
    setBusy('scenario');
    setConfirm(false);
    try {
      const r = await api.demoScenario(GATE_KEY);
      const parts = r.places.map((p) => `${p.attractionId} → ${crowdStyle(p.target).short} (${p.admitted} entries)`);
      setMsg({ ok: true, text: `Scenario seeded (simulated): ${parts.join(', ')}. Levels appear within a few seconds via CDC.` });
      onDone();
    } catch (e) {
      fail(e);
    } finally {
      setBusy(null);
    }
  };

  return (
    <GlassCard style={{ gap: space[3] }}>
      <Txt variant="h3">Demo controls</Txt>
      {!GATE_KEY ? (
        <Txt tone="muted">Set EXPO_PUBLIC_DEMO_GATE_KEY in apps/shell/.env.local to enable these buttons.</Txt>
      ) : (
        <>
          <Txt variant="small" tone="muted">
            Reset clears Redis crowd levels, windows, history and counters (Postgres rows are kept). The scenario resets,
            then sends simulated entries so 4 places read Low, Moderate and High; the rest stay at no recent data.
          </Txt>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }}>
            <Button
              kind="neutral"
              label={confirm ? 'Tap again to confirm reset' : 'Reset demo'}
              icon={<RotateCcw size={16} color={colors.text} />}
              onPress={reset}
              loading={busy === 'reset'}
              disabled={busy !== null}
            />
            {confirm && <Button kind="neutral" label="Cancel" onPress={() => setConfirm(false)} />}
            <Button
              kind="neutral"
              label="Run demo scenario"
              icon={<Play size={16} color={colors.text} />}
              onPress={scenario}
              loading={busy === 'scenario'}
              disabled={busy !== null}
            />
          </View>
        </>
      )}
      {msg && (
        <Txt accessibilityLiveRegion="polite" tone={msg.ok ? 'muted' : 'danger'} variant="small">
          {msg.text}
        </Txt>
      )}
      <SimulatedChip freshness="All demo entries are flagged simulated" />
    </GlassCard>
  );
}

const ALERT_TEXT: Record<string, string> = {
  ScanLatencyP95High: 'Scan p95 latency over 150 ms for 1 minute',
  NoCrowdData: 'No crowd data from any attraction for 10 minutes',
};

/** Live alert rule state from Prometheus (through the BFF). Colour + icon + word. */
function AlertsCard() {
  const { colors, name } = useTheme();
  const alerts = usePolling((s) => api.systemAlerts(s), 10_000, []);
  const tone = {
    firing: { word: 'Firing', Icon: TriangleAlert, b: crowd.red.badge[name] },
    pending: { word: 'Pending', Icon: Clock, b: crowd.amber.badge[name] },
    inactive: { word: 'OK', Icon: CircleCheck, b: crowd.green.badge[name] },
  } as const;
  return (
    <GlassCard style={{ gap: space[3] }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }}>
        <BellRing size={18} color={colors.accent} aria-hidden />
        <Txt variant="h3">Alerts</Txt>
        <Txt variant="small" tone="subtle">
          from Prometheus, every 10 s
        </Txt>
      </View>
      {alerts.status === 'loading' && <LoadingSkeleton blocks={[44, 44]} />}
      {alerts.status === 'error' && <Txt tone="danger">Can't reach the BFF alerts endpoint.</Txt>}
      {alerts.status === 'success' && alerts.data.prometheus === 'unreachable' && (
        <View style={{ flexDirection: 'row', gap: space[2], alignItems: 'center' }}>
          <WifiOff size={16} color={colors.danger} aria-hidden />
          <Txt tone="danger">Prometheus is not reachable, so alert state is unknown. Start it with docker compose (service prometheus).</Txt>
        </View>
      )}
      {alerts.status === 'success' &&
        alerts.data.alerts.map((a) => {
          const t = tone[a.state];
          return (
            <View
              key={a.name}
              accessible
              accessibilityLabel={`${a.name}: ${t.word}. ${ALERT_TEXT[a.name] ?? a.summary}`}
              style={{ flexDirection: 'row', alignItems: 'center', gap: space[3], flexWrap: 'wrap' }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: space[2.5], paddingVertical: 4, borderRadius: 999, backgroundColor: t.b.bg, borderWidth: 1, borderColor: t.b.border, minWidth: 92 }}>
                <t.Icon size={14} color={t.b.text} aria-hidden />
                <Txt variant="small" color={t.b.text} style={{ fontWeight: '700' }}>
                  {t.word}
                </Txt>
              </View>
              <View style={{ flex: 1, minWidth: 200 }}>
                <Txt variant="bodyStrong">{a.name}</Txt>
                <Txt variant="small" tone="muted">
                  {ALERT_TEXT[a.name] ?? a.summary}
                  {a.activeSince ? ` · active since ${new Date(a.activeSince).toLocaleTimeString()}` : ''}
                  {a.value ? ` · value ${Number(a.value).toPrecision(3)}` : ''}
                </Txt>
              </View>
            </View>
          );
        })}
    </GlassCard>
  );
}
