import { View } from 'react-native';
import { useTheme } from '../theme';
import { palette } from '../tokens/colors';
import { radius, space } from '../tokens/layout';
import { ago, useNow } from '../usePolling';
import { glassBlur } from './Glass';
import { Txt } from './Txt';

export type LiveStatus = { kind: 'loading' } | { kind: 'error' } | { kind: 'ok'; fetchedAt: number; stale: boolean };

/** "CityPulse Live, updated 3 s ago": driven by the real time of the last successful poll. */
export function LiveChip({ live, label = 'CityPulse Live' }: { live: LiveStatus; label?: string }) {
  const { colors } = useTheme();
  const now = useNow(1000);
  const ok = live.kind === 'ok' && !live.stale;
  const dot = ok ? palette.emerald[400] : live.kind === 'loading' ? palette.slate[400] : palette.rose[400];
  const text =
    live.kind === 'loading'
      ? 'Connecting…'
      : live.kind === 'error'
        ? 'Offline: server not reachable'
        : live.stale
          ? `Connection lost, last update ${ago(live.fetchedAt, now)}`
          : `${label}, updated ${ago(live.fetchedAt, now)}`;
  return (
    <View
      accessible
      accessibilityLabel={text}
      style={[
        {
          flexDirection: 'row',
          alignItems: 'center',
          alignSelf: 'flex-start',
          gap: space[2],
          paddingHorizontal: space[3],
          paddingVertical: space[1.5],
          borderRadius: radius.full,
          backgroundColor: colors.glassStrong,
          borderWidth: 1,
          borderColor: colors.glassBorder,
        },
        glassBlur(10),
      ]}
    >
      <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: dot }} />
      <Txt variant="small" style={{ fontWeight: '600' }}>
        {text}
      </Txt>
    </View>
  );
}

export const liveOf = (s: { status: 'loading' | 'error' | 'success'; fetchedAt?: number; stale?: boolean }): LiveStatus =>
  s.status === 'success' ? { kind: 'ok', fetchedAt: s.fetchedAt ?? Date.now(), stale: !!s.stale } : { kind: s.status };
