import { Radio } from 'lucide-react-native';
import { View } from 'react-native';
import { useTheme } from '../theme';
import { crowd } from '../tokens/crowd';
import { radius, space } from '../tokens/layout';
import type { CrowdState } from '../types';
import { ago, useNow } from '../usePolling';
import { CrowdBadge } from './CrowdBadge';
import { SimulatedChip } from './SimulatedChip';
import { Txt } from './Txt';

/** Hysteresis lines from SPEC §8, drawn on the bar so the colour change is explainable. */
const MARKS = [0.6, 0.85];

/**
 * Live crowd meter: level (colour + icon + word), percent bar, when it was computed, how much
 * to trust it, and whether it came from simulated scans. Never shows a stale value as live.
 */
export function CrowdMeter({
  state,
  capacity,
  compact = false,
  stale = false,
}: {
  state: CrowdState;
  capacity: number;
  compact?: boolean;
  /** true when the latest poll failed and this is the last good answer */
  stale?: boolean;
}) {
  const { colors, name } = useTheme();
  const now = useNow(1000);
  const pct = state.percent ?? 0;
  const fill = state.level ? crowd[state.level].fill[name].solid : colors.borderStrong;
  const hasData = state.status !== 'NO_RECENT_DATA' && state.level !== null;

  const summary = hasData
    ? `${pct.toFixed(1)}% of capacity, ${state.occupancy} of ${capacity}. Updated ${ago(state.updatedAt ?? now, now)}. Confidence ${state.confidence ?? 'unknown'}.`
    : 'No recent crowd data.';

  return (
    <View accessible accessibilityLabel={`Live crowd meter. ${summary}`} style={{ gap: compact ? space[1.5] : space[2.5] }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space[2], flexWrap: 'wrap' }}>
        <CrowdBadge level={hasData ? state.level : null} size={compact ? 'sm' : 'md'} />
        <Txt variant={compact ? 'bodyStrong' : 'h3'}>{hasData ? `${pct.toFixed(1)}%` : '—'}</Txt>
      </View>

      <View
        aria-hidden
        style={{ height: compact ? 6 : 10, borderRadius: radius.full, backgroundColor: colors.surfaceMuted, overflow: 'hidden' }}
      >
        <View style={{ width: `${Math.min(100, hasData ? pct : 0)}%`, height: '100%', backgroundColor: fill }} />
        {!compact &&
          MARKS.map((m) => (
            <View
              key={m}
              style={{ position: 'absolute', left: `${m * 100}%`, top: 0, bottom: 0, width: 2, backgroundColor: colors.background }}
            />
          ))}
      </View>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space[2] }}>
        {hasData ? (
          <>
            <Radio size={12} color={stale ? colors.danger : colors.textSubtle} aria-hidden />
            <Txt variant="small" tone={stale ? 'danger' : 'subtle'}>
              {stale ? 'Connection lost · last update ' : 'Updated '}
              {ago(state.updatedAt ?? now, now)} · {state.occupancy}/{capacity} inside (est.) · confidence{' '}
              {state.confidence ?? '—'}
            </Txt>
          </>
        ) : (
          <Txt variant="small" tone="subtle">
            No scans in the last 45 minutes, so no level is shown.
          </Txt>
        )}
      </View>
      {state.status === 'SIMULATED' && <SimulatedChip freshness="From simulated gate scans" />}
    </View>
  );
}
