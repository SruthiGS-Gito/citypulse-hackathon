/**
 * Gradient placeholder for places without an approved photo (D27: only the two credited
 * Commons photos or gradients). A category icon sits on a navy-to-hue gradient. Decorative.
 */
import { Building2, Castle, Landmark, Palette, Telescope, Trees, Waves } from 'lucide-react-native';
import { View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useTheme } from '../theme';

const KIND: Record<string, { Icon: typeof Landmark; hue: string }> = {
  museum: { Icon: Landmark, hue: '#6366F1' },
  'science museum': { Icon: Telescope, hue: '#0EA5E9' },
  planetarium: { Icon: Telescope, hue: '#8B5CF6' },
  'art gallery': { Icon: Palette, hue: '#EC4899' },
  'palace museum': { Icon: Castle, hue: '#F59E0B' },
  'palace grounds': { Icon: Castle, hue: '#10B981' },
  beach: { Icon: Waves, hue: '#06B6D4' },
  zoo: { Icon: Trees, hue: '#22C55E' },
  'tourist village': { Icon: Trees, hue: '#14B8A6' },
};

/** `label`: give one when the illustration stands in for a photo, so it has alt text; omit when decorative. */
export function Illustration({ category, height = 160, label }: { category: string; height?: number | '100%'; label?: string }) {
  const k = KIND[category] ?? { Icon: Building2, hue: '#6366F1' };
  const { name } = useTheme();
  const light = name === 'light';
  const id = `ph-neutral-${name}`;
  const iconSize = typeof height === 'number' ? Math.max(16, Math.min(56, height * 0.32)) : 48;
  return (
    <View
      style={{ height, width: '100%' }}
      {...(label
        ? { role: 'img' as const, accessibilityLabel: label }
        : { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const, 'aria-hidden': true })}
    >
      <Svg width="100%" height="100%" preserveAspectRatio="none" style={{ position: 'absolute' }}>
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            {/* calm neutral in both themes: no category colour, so no pink or purple blocks */}
            <Stop offset="0" stopColor={light ? '#F3F4F6' : '#111A2E'} />
            <Stop offset="1" stopColor={light ? '#E2E8F0' : '#1E293B'} />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <k.Icon size={iconSize} color={light ? '#64748B' : '#94A3B8'} />
      </View>
    </View>
  );
}
