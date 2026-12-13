import { useState } from 'react';
import { Platform, Pressable, View, type GestureResponderEvent, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Rect, Stop, Text as SvgText } from 'react-native-svg';
import { crowdStyle, istTime, radius, space, Txt, useTheme, type CrowdSample } from '@citypulse/shared';

const PAD = { l: 36, r: 12, t: 12, b: 24 };
const THRESHOLDS = [
  { v: 60, label: 'Moderate 60%' },
  { v: 85, label: 'High 85%' },
];

/**
 * Crowd percent over the last `minutes`: one series (no legend), 2 px accent line with a soft
 * area, recessive grid, the hysteresis lines labelled, a hover/scrub tooltip, and a table view.
 * Only stored samples are drawn; nothing is interpolated beyond the straight line between them.
 */
export function TrendChart({
  samples,
  now,
  minutes = 60,
  height = 200,
}: {
  samples: CrowdSample[];
  now: number;
  minutes?: number;
  height?: number;
}) {
  const { colors } = useTheme();
  const [w, setW] = useState(0);
  const [hover, setHover] = useState<number | null>(null);
  const [table, setTable] = useState(false);
  const onLayout = (e: LayoutChangeEvent) => setW(Math.round(e.nativeEvent.layout.width));

  const t0 = now - minutes * 60_000;
  const pts = samples.filter((s) => s.t >= t0).sort((a, b) => a.t - b.t);
  const yMax = Math.max(100, ...pts.map((p) => p.percent));
  const plotW = Math.max(1, w - PAD.l - PAD.r);
  const plotH = height - PAD.t - PAD.b;
  const x = (t: number) => PAD.l + ((t - t0) / (now - t0)) * plotW;
  const y = (v: number) => PAD.t + (1 - v / yMax) * plotH;

  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${x(p.t).toFixed(1)},${y(p.percent).toFixed(1)}`).join(' ');
  const area = pts.length ? `${line} L${x(pts[pts.length - 1].t)},${y(0)} L${x(pts[0].t)},${y(0)} Z` : '';
  const last = pts[pts.length - 1];

  const nearest = (px: number) => {
    if (!pts.length) return null;
    let best = 0;
    for (let i = 1; i < pts.length; i++) if (Math.abs(x(pts[i].t) - px) < Math.abs(x(pts[best].t) - px)) best = i;
    return best;
  };
  const scrub = (e: GestureResponderEvent) => setHover(nearest(e.nativeEvent.locationX));
  const webHover =
    Platform.OS === 'web'
      ? ({
          onMouseMove: (e: { nativeEvent: { offsetX: number } }) => setHover(nearest(e.nativeEvent.offsetX)),
          onMouseLeave: () => setHover(null),
        } as object)
      : {};

  const summary = pts.length
    ? `Crowd trend, last ${minutes} minutes: ${pts.length} stored readings, from ${pts[0].percent.toFixed(0)}% to ${last.percent.toFixed(0)}%.`
    : 'No stored readings in this period.';
  const h = hover !== null ? pts[hover] : null;

  if (pts.length < 2) {
    return (
      <View
        style={{ height, alignItems: 'center', justifyContent: 'center', borderRadius: radius.lg, borderWidth: 1, borderColor: colors.glassBorder, borderStyle: 'dashed', padding: space[4] }}
      >
        <Txt tone="muted" style={{ textAlign: 'center' }}>
          {pts.length === 0 ? 'No stored readings in the last hour.' : 'Only one stored reading so far.'} A trend line needs at least two.
        </Txt>
      </View>
    );
  }

  return (
    <View style={{ gap: space[2] }}>
      <View
        onLayout={onLayout}
        accessible
        accessibilityLabel={summary}
        style={{ height }}
        onStartShouldSetResponder={() => true}
        onResponderGrant={scrub}
        onResponderMove={scrub}
        onResponderRelease={() => setHover(null)}
        {...webHover}
      >
        {w > 0 && (
          <Svg width={w} height={height} pointerEvents="none">
            <Defs>
              <LinearGradient id="trend-area" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={colors.accent} stopOpacity="0.28" />
                <Stop offset="1" stopColor={colors.accent} stopOpacity="0" />
              </LinearGradient>
            </Defs>
            {[0, 25, 50, 75, 100].map((v) => (
              <Line key={v} x1={PAD.l} x2={w - PAD.r} y1={y(v)} y2={y(v)} stroke={colors.mapGrid} strokeWidth={1} />
            ))}
            {[0, 50, 100].map((v) => (
              <SvgText key={v} x={PAD.l - 6} y={y(v) + 4} fontSize={10} fill={colors.textSubtle} textAnchor="end">
                {v}%
              </SvgText>
            ))}
            {THRESHOLDS.map((th) => (
              <Line key={th.v} x1={PAD.l} x2={w - PAD.r} y1={y(th.v)} y2={y(th.v)} stroke={colors.textSubtle} strokeWidth={1} strokeDasharray="4 4" />
            ))}
            {THRESHOLDS.map((th) => (
              <SvgText key={`l${th.v}`} x={w - PAD.r} y={y(th.v) - 4} fontSize={10} fill={colors.textSubtle} textAnchor="end">
                {th.label}
              </SvgText>
            ))}
            {[minutes, minutes / 2, 0].map((m) => (
              <SvgText key={m} x={x(now - m * 60_000)} y={height - 6} fontSize={10} fill={colors.textSubtle} textAnchor={m === minutes ? 'start' : m === 0 ? 'end' : 'middle'}>
                {m === 0 ? 'now' : `-${m} min`}
              </SvgText>
            ))}
            <Path d={area} fill="url(#trend-area)" />
            <Path d={line} stroke={colors.accent} strokeWidth={2} fill="none" strokeLinejoin="round" strokeLinecap="round" />
            <Circle cx={x(last.t)} cy={y(last.percent)} r={5} fill={colors.accent} stroke={colors.surface} strokeWidth={2} />
            {h && (
              <>
                <Line x1={x(h.t)} x2={x(h.t)} y1={PAD.t} y2={y(0)} stroke={colors.textMuted} strokeWidth={1} />
                <Circle cx={x(h.t)} cy={y(h.percent)} r={5} fill={colors.accent} stroke={colors.surface} strokeWidth={2} />
              </>
            )}
          </Svg>
        )}
        {h && w > 0 && (
          <View
            pointerEvents="none"
            style={{
              position: 'absolute',
              top: 4,
              left: Math.min(w - 150, Math.max(PAD.l, x(h.t) - 75)),
              width: 150,
              padding: space[2],
              borderRadius: radius.md,
              backgroundColor: colors.glassStrong,
              borderWidth: 1,
              borderColor: colors.glassBorder,
            }}
          >
            <Txt variant="caption" tone="subtle">
              {istTime(h.t)} IST
            </Txt>
            <Txt variant="bodyStrong">
              {h.percent.toFixed(1)}% · {crowdStyle(h.level).short}
            </Txt>
            <Txt variant="caption" tone="subtle">
              {h.occupancy} entries in window
            </Txt>
          </View>
        )}
      </View>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: table }} onPress={() => setTable((v) => !v)} style={{ minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' }}>
        <Txt variant="small" color={colors.accent}>
          {table ? 'Hide table' : 'Show as table'}
        </Txt>
      </Pressable>
      {table && (
        <View accessibilityLabel="Crowd readings table" style={{ gap: 2 }}>
          {[...pts].reverse().slice(0, 15).map((p) => (
            <View key={p.t} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 3, borderBottomWidth: 1, borderBottomColor: colors.glassBorder }}>
              <Txt variant="small" tone="muted">
                {istTime(p.t)}
              </Txt>
              <Txt variant="small">
                {p.percent.toFixed(1)}% · {crowdStyle(p.level).short} · {p.occupancy} entries
              </Txt>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

export const TREND_TEXT = {
  increasing: 'Increasing',
  steady: 'Steady',
  decreasing: 'Decreasing',
  not_enough_data: 'Not enough data yet',
} as const;
