import { CircleCheck, CircleHelp, Clock, TriangleAlert } from 'lucide-react-native';
import { View } from 'react-native';
import { useTheme } from '../theme';
import { crowd, crowdStyle, type CrowdLevel } from '../tokens/crowd';
import { radius, space } from '../tokens/layout';
import { Txt } from './Txt';

export const CROWD_ICONS = {
  'circle-check': CircleCheck,
  clock: Clock,
  'triangle-alert': TriangleAlert,
  'circle-help': CircleHelp,
} as const;

/** Colour + icon + word. Never colour alone. `null` = no recent data (neutral grey). */
export function CrowdBadge({ level, size = 'md', word }: { level: CrowdLevel | null; size?: 'sm' | 'md'; /** override the word (same colour + icon) */ word?: string }) {
  const { name } = useTheme();
  const c = crowdStyle(level);
  const b = c.badge[name];
  const Icon = CROWD_ICONS[c.icon];
  return (
    <View
      accessible
      accessibilityLabel={word ?? c.a11yLabel}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        alignSelf: 'flex-start',
        gap: space[1.5],
        paddingHorizontal: size === 'sm' ? space[2.5] : space[3],
        paddingVertical: size === 'sm' ? 3 : space[1.5],
        borderRadius: radius.full,
        borderWidth: 1,
        backgroundColor: b.bg,
        borderColor: b.border,
      }}
    >
      <Icon size={size === 'sm' ? 13 : 15} color={b.text} aria-hidden />
      <Txt variant="small" color={b.text} style={{ fontWeight: '600' }}>
        {word ?? c.word}
      </Txt>
    </View>
  );
}

/** Solid dot with the level icon, for pins and legends. */
export function CrowdDot({ level, size = 16 }: { level: CrowdLevel | null; size?: number }) {
  const { name } = useTheme();
  const c = crowdStyle(level);
  const f = c.fill[name];
  const Icon = CROWD_ICONS[c.icon];
  return (
    <View
      aria-hidden
      style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: f.solid, alignItems: 'center', justifyContent: 'center' }}
    >
      {size >= 14 && <Icon size={Math.round(size * 0.62)} color={f.on} />}
    </View>
  );
}

/** Legend: Low / Moderate / High / Unknown, each with colour, icon and word. */
export function CrowdLegend({ compact = false }: { compact?: boolean }) {
  const { colors } = useTheme();
  const levels: (CrowdLevel | null)[] = ['green', 'amber', 'red', null];
  return (
    <View accessibilityLabel="Crowd legend" style={{ flexDirection: compact ? 'column' : 'row', flexWrap: 'wrap', gap: compact ? space[1.5] : space[3] }}>
      {levels.map((l) => (
        <View key={l ?? 'none'} style={{ flexDirection: 'row', alignItems: 'center', gap: space[1.5] }}>
          <CrowdDot level={l} size={16} />
          <Txt variant="small" color={colors.textMuted}>
            {crowdStyle(l).short}
          </Txt>
        </View>
      ))}
    </View>
  );
}

/** Glance status: a coloured dot and one word (Quiet, Busy, Packed). Nothing when there's no level. */
export function StatusWord({ level, suffix = '' }: { level: CrowdLevel | null; suffix?: string }) {
  const { name } = useTheme();
  if (!level) return null;
  const c = crowd[level];
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }} accessible accessibilityLabel={`${c.word}${suffix}`}>
      <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: c.fill[name].solid }} />
      <Txt variant="small" color={c.badge[name].text}>
        {c.word}
        {suffix}
      </Txt>
    </View>
  );
}
