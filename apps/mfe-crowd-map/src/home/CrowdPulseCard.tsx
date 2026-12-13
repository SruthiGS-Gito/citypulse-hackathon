import { Activity, ArrowRight, Clock, Lightbulb, LogIn, Zap } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import {
  ago,
  Button,
  CrowdBadge,
  crowdStyle,
  GlassCard,
  radius,
  RingGauge,
  SimulatedChip,
  space,
  Txt,
  useNow,
  useTheme,
  type Attraction,
  type RushResult,
  type Suggestion,
} from '@citypulse/shared';
import { levelOf } from '../map/SchematicMap';

const CONFIDENCE = { high: 1, medium: 0.66, low: 0.33 } as const;

export type RunRush = (attractionId: string, count: number) => Promise<RushResult>;

/** How sure we are (the reading's confidence): high / medium / low as a bar, with the word. */
export function ConfidenceBar({ value }: { value: 'high' | 'medium' | 'low' | null }) {
  const { colors } = useTheme();
  return (
    <View style={{ gap: space[1.5] }} accessible accessibilityLabel={`How sure we are: ${value ?? 'unknown'}`}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Txt variant="small" tone="subtle">
          How sure we are
        </Txt>
        <Txt variant="small" style={{ textTransform: 'capitalize', fontWeight: '600' }}>
          {value ?? '—'}
        </Txt>
      </View>
      <View style={{ height: 6, borderRadius: radius.full, backgroundColor: colors.track, overflow: 'hidden' }}>
        <View style={{ height: '100%', width: `${(value ? CONFIDENCE[value] : 0) * 100}%`, backgroundColor: colors.accent }} />
      </View>
    </View>
  );
}

/**
 * CrowdPulse: the live reading for one place, straight from the worker's Redis hash via the
 * BFF. With no recent data: grey "No recent data" ring and, when the shell provides a gate
 * key, a button that sends a labelled simulated rush through the real scan path.
 */
export function CrowdPulseCard({
  attraction,
  stale,
  nearby,
  nearbyState,
  onOpen,
  onRunRush,
}: {
  attraction: Attraction;
  stale: boolean;
  nearby?: Suggestion;
  nearbyState: 'loading' | 'error' | 'ready';
  onOpen: (id: string) => void;
  onRunRush?: RunRush;
}) {
  const { colors, name } = useTheme();
  const now = useNow(1000);
  const c = attraction.crowd;
  const level = levelOf(attraction);
  const hasData = level !== null;
  const pct = hasData ? (c.percent ?? 0) : null;
  const style = crowdStyle(level);

  return (
    <GlassCard style={{ gap: space[4], flex: 1 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space[2] }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2.5] }}>
          <Activity size={22} color={colors.accent} aria-hidden />
          <Txt variant="h3">CrowdPulse</Txt>
        </View>
        <View style={{ paddingHorizontal: space[2.5], paddingVertical: 3, borderRadius: radius.full, backgroundColor: stale ? colors.dangerSurface : colors.accentSoft }}>
          <Txt variant="caption" color={stale ? colors.danger : colors.accent}>
            {stale ? 'Connection lost' : '● Live'}
          </Txt>
        </View>
      </View>

      <View
        accessible
        accessibilityLabel={hasData ? `${style.word}, ${pct!.toFixed(1)} percent of capacity, at ${attraction.name}` : `No recent data at ${attraction.name}`}
        style={{ flexDirection: 'row', alignItems: 'center', gap: space[5] }}
      >
        <RingGauge percent={pct} level={level} size={128} stroke={13}>
          {hasData ? (
            <Txt variant="h2" style={{ fontSize: 28 }}>{`${pct!.toFixed(0)}%`}</Txt>
          ) : (
            <Txt variant="caption" tone="muted" style={{ textAlign: 'center' }}>
              No recent{'\n'}data
            </Txt>
          )}
        </RingGauge>
        <View style={{ flex: 1, minWidth: 0, gap: space[1.5] }}>
          <Txt variant="display" color={style.badge[name].text} style={{ fontSize: 28, lineHeight: 32 }}>
            {style.word}
          </Txt>
          <Txt variant="bodyStrong" tone="muted" numberOfLines={2}>
            at {attraction.name}
          </Txt>
          <CrowdBadge level={level} size="sm" />
        </View>
      </View>

      {hasData ? (
        <>
          <ConfidenceBar value={c.confidence} />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }}>
            <Fact
              icon={<Clock size={16} color={stale ? colors.danger : colors.accent} />}
              label={stale ? 'Last update' : 'Last updated'}
              value={c.updatedAt ? ago(c.updatedAt, now) : '—'}
              danger={stale}
            />
            <Fact icon={<LogIn size={16} color={colors.accent} />} label="Based on" value={`${c.occupancy ?? 0} recent entries`} />
          </View>
        </>
      ) : (
        <RushPrompt attraction={attraction} onRunRush={onRunRush} />
      )}

      <NearbyRow originName={attraction.name} nearby={nearby} state={nearbyState} onOpen={onOpen} hasData={hasData} />
      <SimulatedChip freshness="Source: simulated gate scans" />
    </GlassCard>
  );
}

function Fact({ icon, label, value, danger }: { icon: ReactNode; label: string; value: string; danger?: boolean }) {
  const { colors } = useTheme();
  return (
    <View
      accessible
      accessibilityLabel={`${label}: ${value}`}
      style={{ flexGrow: 1, flexBasis: 140, flexDirection: 'row', alignItems: 'center', gap: space[2.5], padding: space[3], borderRadius: radius.lg, backgroundColor: colors.surfaceMuted }}
    >
      <View aria-hidden>{icon}</View>
      <View>
        <Txt variant="small" tone="subtle">
          {label}
        </Txt>
        <Txt variant="bodyStrong" tone={danger ? 'danger' : 'default'}>
          {value}
        </Txt>
      </View>
    </View>
  );
}

function RushPrompt({ attraction, onRunRush }: { attraction: Attraction; onRunRush?: RunRush }) {
  const { colors } = useTheme();
  const [state, setState] = useState<{ kind: 'idle' } | { kind: 'busy' } | { kind: 'done'; n: number } | { kind: 'error'; msg: string }>({ kind: 'idle' });
  // Enough entries to cross the 60 % "Moderate" line (SPEC §8), capped by the endpoint's limit.
  const count = Math.min(200, Math.max(1, Math.ceil(attraction.capacity * 0.65)));
  const run = async () => {
    if (!onRunRush) return;
    setState({ kind: 'busy' });
    try {
      const res = await onRunRush(attraction.id, count);
      setState({ kind: 'done', n: res.admitted });
    } catch (e) {
      setState({ kind: 'error', msg: (e as Error).message || 'Rush failed' });
    }
  };
  return (
    <View style={{ gap: space[2] }}>
      <Txt variant="small" tone="subtle">
        No scans in the last 45 minutes, so no level is shown.
      </Txt>
      {onRunRush ? (
        <Button
          kind="neutral"
          label={`Run simulated rush (${count} entries)`}
          icon={<Zap size={16} color={colors.text} />}
          loading={state.kind === 'busy'}
          onPress={run}
          style={{ alignSelf: 'flex-start' }}
        />
      ) : (
        <Txt variant="small" tone="subtle">
          Set EXPO_PUBLIC_DEMO_GATE_KEY in apps/shell/.env.local to enable the simulated rush button.
        </Txt>
      )}
      {state.kind === 'done' && (
        <Txt variant="small" tone="muted" accessibilityLiveRegion="polite">
          Sent {state.n} simulated entries. The level appears within a few seconds.
        </Txt>
      )}
      {state.kind === 'error' && (
        <Txt variant="small" tone="danger" accessibilityLiveRegion="polite">
          {state.msg}
        </Txt>
      )}
    </View>
  );
}

export function NearbyRow({
  originName,
  nearby,
  state,
  onOpen,
  hasData,
}: {
  originName: string;
  nearby?: Suggestion;
  state: 'loading' | 'error' | 'ready';
  onOpen: (id: string) => void;
  hasData: boolean;
}) {
  const { colors } = useTheme();
  const box = {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: space[3],
    padding: space[3],
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.glassBorder,
    backgroundColor: colors.surfaceMuted,
  };
  const bulb = <Lightbulb size={20} color={colors.cta} aria-hidden />;
  if (!nearby) {
    const msg = !hasData
      ? 'Quieter suggestions appear once there is crowd data.'
      : state === 'loading'
        ? 'Finding a quieter place nearby…'
        : state === 'error'
          ? "Couldn't load suggestions right now."
          : `Nothing quieter within 5 km of ${originName} right now.`;
    return (
      <View style={box}>
        {bulb}
        <Txt variant="small" tone="muted" style={{ flex: 1 }}>
          {msg}
        </Txt>
      </View>
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Consider visiting nearby: ${nearby.name}, ${crowdStyle(nearby.level).word}, ${nearby.distanceKm.toFixed(1)} kilometres. Open details.`}
      onPress={() => onOpen(nearby.id)}
      style={({ pressed }) => ({ ...box, borderColor: pressed ? colors.accent : colors.glassBorder })}
    >
      {bulb}
      <View style={{ flex: 1, gap: 4 }}>
        <Txt variant="small" tone="subtle">
          Consider visiting nearby · {nearby.distanceKm.toFixed(1)} km
        </Txt>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space[2] }}>
          <Txt variant="bodyStrong">{nearby.name}</Txt>
          <CrowdBadge level={nearby.level} size="sm" />
        </View>
      </View>
      <ArrowRight size={18} color={colors.textMuted} aria-hidden />
    </Pressable>
  );
}
