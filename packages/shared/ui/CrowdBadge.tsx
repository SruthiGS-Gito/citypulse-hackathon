import { CircleCheck, Clock, TriangleAlert } from 'lucide-react-native';
import { View } from 'react-native';
import { useTheme } from '../theme';
import { palette } from '../tokens/colors';
import { crowd, type CrowdLevel } from '../tokens/crowd';
import { radius, space } from '../tokens/layout';
import { Txt } from './Txt';

const ICONS = { 'circle-check': CircleCheck, clock: Clock, 'triangle-alert': TriangleAlert } as const;

/** Shown when the server has no recent crowd data: neutral, never a guessed colour. */
const NO_DATA = {
  word: 'No recent data',
  icon: 'clock' as const,
  a11yLabel: 'Crowd level: no recent data',
  badge: {
    light: { bg: palette.stone[100], text: palette.stone[800], border: palette.stone[300] },
    dark: { bg: palette.stone[800], text: palette.stone[200], border: palette.stone[600] },
  },
};

/** Colour + icon + word. Never colour alone. */
export function CrowdBadge({ level, size = 'md' }: { level: CrowdLevel | null; size?: 'sm' | 'md' }) {
  const { name } = useTheme();
  const c = level ? crowd[level] : NO_DATA;
  const b = c.badge[name];
  const Icon = ICONS[c.icon];
  const iconSize = size === 'sm' ? 14 : 16;
  return (
    <View
      accessible
      accessibilityLabel={c.a11yLabel}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        alignSelf: 'flex-start',
        gap: space[1.5],
        paddingHorizontal: size === 'sm' ? space[2.5] : space[3],
        paddingVertical: size === 'sm' ? space[1] : space[1.5],
        borderRadius: radius.full,
        borderWidth: 1,
        backgroundColor: b.bg,
        borderColor: b.border,
      }}
    >
      <Icon size={iconSize} color={b.text} aria-hidden />
      <Txt variant="small" color={b.text} style={{ fontWeight: '600' }}>
        {c.word}
      </Txt>
    </View>
  );
}
