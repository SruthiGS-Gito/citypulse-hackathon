import type { ReactNode } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Stop } from 'react-native-svg';
import { useTheme } from '../theme';
import { crowdStyle, type CrowdLevel } from '../tokens/crowd';

/**
 * Ring gauge in the crowd colour. `percent` null = no data: dashed grey ring, no fill.
 * Decorative: callers give the accessible text.
 */
export function RingGauge({
  percent,
  level,
  size = 120,
  stroke = 12,
  children,
}: {
  percent: number | null;
  level: CrowdLevel | null;
  size?: number;
  stroke?: number;
  children?: ReactNode;
}) {
  const { colors, name } = useTheme();
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const c = crowdStyle(level).fill[name];
  const id = `ring-${level ?? 'none'}-${size}-${name}`;
  const has = percent !== null && level !== null;
  const arc = has && percent > 0;
  return (
    <View style={{ width: size, height: size }} aria-hidden>
      <Svg width={size} height={size}>
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={c.solid} stopOpacity="0.75" />
            <Stop offset="1" stopColor={c.solid} stopOpacity="1" />
          </LinearGradient>
        </Defs>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={colors.track} strokeWidth={stroke} fill="none" />
        {arc ? (
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            stroke={`url(#${id})`}
            strokeWidth={stroke}
            fill="none"
            strokeLinecap="round"
            strokeDasharray={`${(Math.max(1.5, Math.min(100, percent!)) / 100) * circ} ${circ}`}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        ) : has ? null : (
          <Circle cx={size / 2} cy={size / 2} r={r} stroke={c.solid} strokeWidth={2} strokeDasharray="4 6" fill="none" />
        )}
      </Svg>
      <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }}>
        {children}
      </View>
    </View>
  );
}
