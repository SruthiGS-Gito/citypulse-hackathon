import { Minus, Plus } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { Pressable, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, Defs, Path, RadialGradient, Rect, Stop, Text as SvgText } from 'react-native-svg';
import {
  CROWD_ICONS,
  CrowdBadge,
  CrowdLegend,
  crowdStyle,
  glassBlur,
  radius,
  space,
  Txt,
  useTheme,
  type Attraction,
  type CrowdLevel,
} from '@citypulse/shared';
import { layoutPins, shortName, type Point } from './schematic';

const BIG = 34;
const DOT = 24;
const HIT = 44; // minimum tap target; the visible dot sits centred inside it
const BOX = { w: 172, h: 56 };
export const ZOOMS = [1, 1.5, 2.25, 3.4];

export function levelOf(a: Attraction): CrowdLevel | null {
  return a.crowd.status === 'NO_RECENT_DATA' ? null : a.crowd.level;
}

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}
const overlap = (a: Box, b: Box) =>
  Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) *
  Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));

/** Greedy label placement: try above / below / right / left, keep the spot that overlaps least. */
export function placeCallouts(pins: Point[], width: number, height: number): Box[] {
  const placed: Box[] = [];
  const pinBoxes = pins.map((p) => ({ x: p.x - BIG / 2, y: p.y - BIG / 2, w: BIG, h: BIG }));
  for (const p of pins) {
    const gap = BIG / 2 + 6;
    const options: Box[] = [
      { x: p.x - BOX.w / 2, y: p.y - gap - BOX.h, ...BOX },
      { x: p.x + gap, y: p.y - BOX.h / 2, ...BOX },
      { x: p.x - BOX.w / 2, y: p.y + gap, ...BOX },
      { x: p.x - gap - BOX.w, y: p.y - BOX.h / 2, ...BOX },
    ].map((r) => ({
      ...r,
      x: Math.min(width - r.w - 4, Math.max(4, r.x)),
      y: Math.min(height - r.h - 4, Math.max(4, r.y)),
    }));
    let best = options[0];
    let bestScore = Infinity;
    for (const r of options) {
      const score = [...placed, ...pinBoxes].reduce((s, o) => s + overlap(r, o), 0);
      if (score < bestScore) {
        bestScore = score;
        best = r;
      }
    }
    placed.push(best);
  }
  return placed;
}

/** Rough text width for Inter at 11-12 px, enough to size a label box. */
const textW = (t: string) => Math.ceil(t.length * 6.4);
const LABEL_H = 36;

/**
 * Greedy placement for the small name + crowd-word labels: right, left, below, above each
 * pin; keeps the spot with the least overlap with callouts, pins and earlier labels.
 */
/**
 * Place a name + crowd-word label next to each pin, crowded pins first. A label whose best
 * spot still overlaps other labels, pins or controls by more than `maxOverlap` px² is left
 * out (null): on a small screen at low zoom not every name fits, and overlapping labels are
 * unreadable. The pin keeps its colour and icon; tapping it shows the full card.
 */
export function placeLabels(
  points: Point[],
  widths: number[],
  width: number,
  height: number,
  obstacles: Box[],
  maxOverlap = 24,
): (Box | null)[] {
  const placed: Box[] = [];
  const out: (Box | null)[] = new Array(points.length).fill(null);
  const crowdedness = (p: Point) => points.filter((q) => Math.hypot(q.x - p.x, q.y - p.y) < 80).length;
  const order = points.map((_, i) => i).sort((a, b) => crowdedness(points[b]) - crowdedness(points[a]));
  order.forEach((i) => {
    const p = points[i];
    const w = widths[i];
    const gap = DOT / 2 + 4;
    const far = gap + 26;
    const options: Box[] = [
      { x: p.x + gap, y: p.y - LABEL_H / 2, w, h: LABEL_H },
      { x: p.x - gap - w, y: p.y - LABEL_H / 2, w, h: LABEL_H },
      { x: p.x - w / 2, y: p.y + gap, w, h: LABEL_H },
      { x: p.x - w / 2, y: p.y - gap - LABEL_H, w, h: LABEL_H },
      { x: p.x + gap, y: p.y + gap - 6, w, h: LABEL_H },
      { x: p.x - gap - w, y: p.y + gap - 6, w, h: LABEL_H },
      { x: p.x + gap, y: p.y - gap - LABEL_H + 6, w, h: LABEL_H },
      { x: p.x - gap - w, y: p.y - gap - LABEL_H + 6, w, h: LABEL_H },
      { x: p.x - w / 2, y: p.y + far, w, h: LABEL_H },
      { x: p.x - w / 2, y: p.y - far - LABEL_H, w, h: LABEL_H },
    ].map((r) => ({ ...r, x: Math.min(width - r.w - 4, Math.max(4, r.x)), y: Math.min(height - r.h - 4, Math.max(4, r.y)) }));
    let best = options[0];
    let bestScore = Infinity;
    for (const r of options) {
      const score = [...obstacles, ...placed].reduce((sum, o) => sum + overlap(r, o), 0);
      if (score < bestScore) {
        bestScore = score;
        best = r;
      }
    }
    if (bestScore > maxOverlap) return;
    placed.push(best);
    out[i] = best;
  });
  return out;
}

/**
 * Stylised SVG city map: no tiles, no network. Pins are coloured by live crowd level with the
 * level icon (grey + "?" when no recent data). Callouts (name + badge with colour, icon, word)
 * on `calloutIds`. Positions are schematic (see schematic.ts); callers show the note.
 */
export function SchematicMap({
  items,
  calloutIds,
  selectedId,
  onPinPress,
  onCalloutPress,
  zoomSide = 'left',
  legend = false,
  overlay,
  rounded = true,
  labelAll = false,
  route,
  controls = true,
  wordFor,
}: {
  items: Attraction[];
  calloutIds: string[];
  selectedId?: string;
  onPinPress: (id: string) => void;
  onCalloutPress: (id: string) => void;
  zoomSide?: 'left' | 'right';
  /** legend floating bottom-left */
  legend?: boolean;
  /** extra floating content (e.g. a selected-place card) */
  overlay?: ReactNode;
  rounded?: boolean;
  /** give every pin without a callout a small label: name + crowd word */
  labelAll?: boolean;
  /** attraction ids in walking order, drawn as a dotted line (the audio walk) */
  route?: { ids: string[]; label: string };
  /** zoom buttons (off for small previews) */
  controls?: boolean;
  /** replace the crowd word on labels and callouts (Home uses Quiet / Busy / Packed) */
  wordFor?: (level: CrowdLevel | null) => string;
}) {
  const { colors, name } = useTheme();
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [zi, setZi] = useState(0);
  const onLayout = (e: LayoutChangeEvent) =>
    setSize({ w: Math.round(e.nativeEvent.layout.width), h: Math.round(e.nativeEvent.layout.height) });
  const { w: width, h: height } = size;
  const z = ZOOMS[zi];

  const raw = width > 0 && height > 0 ? layoutPins(items, width * z, height * z, { minGap: 30 }) : null;
  const dx = (width - width * z) / 2;
  const dy = (height - height * z) / 2;
  const pins: Record<string, Point> = {};
  if (raw) for (const [id, p] of Object.entries(raw.pins)) pins[id] = { x: p.x + dx, y: p.y + dy };
  const inView = (p?: Point): p is Point => !!p && p.x >= 6 && p.x <= width - 6 && p.y >= 6 && p.y <= height - 6;

  const byId = new Map(items.map((a) => [a.id, a]));
  const callouts = calloutIds.filter((id) => byId.has(id) && inView(pins[id])).slice(0, labelAll ? 6 : 4);
  const boxes = raw ? placeCallouts(callouts.map((id) => pins[id]), width, height) : [];
  const labelIds = labelAll ? items.filter((a) => !callouts.includes(a.id) && inView(pins[a.id])).map((a) => a.id) : [];
  const wordOf = (a: Attraction) => wordFor?.(levelOf(a)) ?? crowdStyle(levelOf(a)).short;
  const labelText = (a: Attraction) => ({ name: shortName(a.name), word: wordOf(a) });
  const labelBoxes = raw
    ? placeLabels(
        labelIds.map((id) => pins[id]),
        labelIds.map((id) => {
          const t = labelText(byId.get(id)!);
          return Math.max(textW(t.name), t.word ? textW(t.word) + 16 : 0) + 16;
        }),
        width,
        height,
        [
          ...boxes,
          ...Object.values(pins).map((p) => ({ x: p.x - DOT / 2, y: p.y - DOT / 2, w: DOT, h: DOT })),
          // zoom controls and legend sit on top of the map: keep labels out from under them
          ...(controls ? [{ x: zoomSide === 'left' ? 0 : width - 64, y: 0, w: 64, h: 150 }] : []),
          ...(legend ? [{ x: 0, y: height - 150, w: 190, h: 150 }] : []),
          // bottom-right corner is kept free for the "names hidden" hint on narrow maps
          ...(controls && width < 600 ? [{ x: width - 200, y: height - 64, w: 200, h: 64 }] : []),
        ],
        controls ? 24 : 400,
      )
    : [];
  const hiddenLabels = labelBoxes.filter((b) => b === null).length;
  const routePts = route ? route.ids.map((id) => pins[id]).filter((p): p is Point => !!p) : [];
  const routeD = routePts.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

  let seaPath = '';
  const veli = pins['veli-tourist-village'];
  const shan = pins['shanghumukham-beach'];
  if (raw && veli && shan) {
    const off = 22 * z;
    const topX = veli.x - off + veli.y * 0.25;
    const botX = shan.x - off - (height - shan.y) * 0.35;
    seaPath = `M-10,-10 L${topX},-10 Q${veli.x - off},${veli.y} ${(veli.x + shan.x) / 2 - off},${(veli.y + shan.y) / 2} T${botX},${height + 10} L-10,${height + 10} Z`;
  }
  const origin = raw ? { x: raw.origin.x + dx, y: raw.origin.y + dy } : { x: 0, y: 0 };
  const rx = raw ? Math.sqrt(5) * raw.scaleX : 0;
  const ry = raw ? Math.sqrt(5) * raw.scaleY : 0;

  return (
    <View
      onLayout={onLayout}
      style={{ flex: 1, minHeight: 200, borderRadius: rounded ? radius.xl : 0, overflow: 'hidden', backgroundColor: colors.mapLand }}
    >
      {raw && (
        <>
          <Svg width={width} height={height} aria-hidden>
            <Defs>
              <RadialGradient id="map-glow" cx={origin.x} cy={origin.y} r={Math.max(rx, ry) * 1.4} gradientUnits="userSpaceOnUse">
                <Stop offset="0" stopColor={colors.accent} stopOpacity="0.14" />
                <Stop offset="1" stopColor={colors.accent} stopOpacity="0" />
              </RadialGradient>
            </Defs>
            <Rect x={0} y={0} width={width} height={height} fill={colors.mapLand} />
            {Array.from({ length: Math.ceil(width / 44) + 1 }, (_, i) => (
              <Path key={`v${i}`} d={`M${i * 44},0 L${i * 44},${height}`} stroke={colors.mapGrid} strokeWidth={1} />
            ))}
            {Array.from({ length: Math.ceil(height / 44) + 1 }, (_, i) => (
              <Path key={`h${i}`} d={`M0,${i * 44} L${width},${i * 44}`} stroke={colors.mapGrid} strokeWidth={1} />
            ))}
            <Rect x={0} y={0} width={width} height={height} fill="url(#map-glow)" />
            {seaPath !== '' && <Path d={seaPath} fill={colors.mapSea} />}
            {seaPath !== '' && (
              <SvgText x={14} y={height - 14} fontSize={11} fill={colors.textSubtle}>
                Arabian Sea
              </SvgText>
            )}
            {routePts.length > 1 && (
              <>
                <Path d={routeD} stroke={colors.accent} strokeWidth={3} strokeDasharray="1 7" strokeLinecap="round" strokeLinejoin="round" fill="none" />
                {routePts.map((p, i) => (
                  <Circle key={`rs${i}`} cx={p.x} cy={p.y} r={DOT / 2 + 5} stroke={colors.accent} strokeOpacity={0.6} strokeWidth={1.5} fill="none" />
                ))}
              </>
            )}
          </Svg>

          {items.map((a) => {
            const p = pins[a.id];
            if (!inView(p) || callouts.includes(a.id)) return null;
            const level = levelOf(a);
            const c = crowdStyle(level);
            const sel = a.id === selectedId;
            const s = sel ? BIG : DOT;
            const Icon = CROWD_ICONS[c.icon];
            return (
              <Pressable
                key={a.id}
                accessibilityRole="button"
                accessibilityLabel={`${a.name}: ${c.word}. Show details card.`}
                accessibilityState={{ selected: sel }}
                onPress={() => onPinPress(a.id)}
                style={{ position: 'absolute', left: p.x - HIT / 2, top: p.y - HIT / 2, width: HIT, height: HIT, borderRadius: HIT / 2, alignItems: 'center', justifyContent: 'center' }}
              >
                <View
                  style={{
                    width: s,
                    height: s,
                    borderRadius: s / 2,
                    backgroundColor: c.fill[name].solid,
                    borderWidth: 2,
                    borderColor: sel ? colors.accent : colors.text,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Icon size={sel ? 15 : 10} color={c.fill[name].on} aria-hidden />
                </View>
              </Pressable>
            );
          })}

          {labelIds.map((id, i) => {
            const a = byId.get(id)!;
            const b = labelBoxes[i];
            if (!b) return null;
            const t = labelText(a);
            const c = crowdStyle(levelOf(a));
            const Icon = CROWD_ICONS[c.icon];
            return (
              <Pressable
                key={`lbl-${id}`}
                accessibilityRole="button"
                accessibilityLabel={`${a.name}: ${c.word}. Show details card.`}
                onPress={() => onPinPress(id)}
                style={{
                  position: 'absolute',
                  left: b.x,
                  top: b.y,
                  width: b.w,
                  minHeight: LABEL_H,
                  paddingHorizontal: 8,
                  justifyContent: 'center',
                  borderRadius: radius.md,
                  backgroundColor: colors.glassStrong,
                  borderWidth: 1,
                  borderColor: colors.glassBorder,
                }}
              >
                <Txt variant="caption" numberOfLines={1} style={{ fontSize: 11, lineHeight: 14, fontWeight: '700' }}>
                  {t.name}
                </Txt>
                {t.word !== '' && (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                    <Icon size={10} color={c.badge[name].text} aria-hidden />
                    <Txt variant="caption" color={c.badge[name].text} style={{ fontSize: 11, lineHeight: 14 }}>
                      {t.word}
                    </Txt>
                  </View>
                )}
              </Pressable>
            );
          })}


          {callouts.map((id, i) => {
            const a = byId.get(id)!;
            const p = pins[id];
            const b = boxes[i];
            const level = levelOf(a);
            const c = crowdStyle(level);
            const Icon = CROWD_ICONS[c.icon];
            return (
              <View key={id} pointerEvents="box-none" style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`${a.name} pin: ${c.word}`}
                  onPress={() => onPinPress(id)}
                  style={{ position: 'absolute', left: p.x - HIT / 2, top: p.y - HIT / 2, width: HIT, height: HIT, borderRadius: HIT / 2, alignItems: 'center', justifyContent: 'center' }}
                >
                  <View
                    style={{
                      width: BIG,
                      height: BIG,
                      borderRadius: BIG / 2,
                      backgroundColor: c.fill[name].solid,
                      borderWidth: 2,
                      borderColor: id === selectedId ? colors.accent : colors.text,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Icon size={15} color={c.fill[name].on} aria-hidden />
                  </View>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`${a.name}: ${wordFor ? wordOf(a) : c.word}. Open details.`}
                  onPress={() => onCalloutPress(id)}
                  style={({ pressed }) => [
                    {
                      position: 'absolute',
                      left: b.x,
                      top: b.y,
                      width: b.w,
                      height: b.h,
                      justifyContent: 'center',
                      gap: 4,
                      paddingHorizontal: space[3],
                      borderRadius: radius.lg,
                      backgroundColor: colors.glassStrong,
                      borderWidth: 1,
                      borderColor: c.fill[name].solid,
                      opacity: pressed ? 0.85 : 1,
                    },
                    glassBlur(10),
                  ]}
                >
                  <Txt variant="caption" numberOfLines={1} style={{ fontSize: 12 }}>
                    {shortName(a.name)}
                  </Txt>
                  <CrowdBadge level={level} size="sm" word={wordFor ? wordOf(a) : undefined} />
                </Pressable>
              </View>
            );
          })}

          {controls && hiddenLabels > 0 && (
            <View
              accessibilityLiveRegion="polite"
              style={{
                position: 'absolute',
                bottom: space[3],
                right: space[3],
                maxWidth: legend ? Math.max(150, width - 190) : Math.max(160, width - 96),
                paddingHorizontal: space[2.5],
                paddingVertical: space[1],
                borderRadius: radius.md,
                backgroundColor: colors.glassStrong,
                borderWidth: 1,
                borderColor: colors.glassBorder,
              }}
            >
              <Txt variant="caption" tone="muted">
                {hiddenLabels} {hiddenLabels === 1 ? 'name' : 'names'} hidden so labels don't overlap. Zoom in or tap a pin.
              </Txt>
            </View>
          )}

          {controls && (
          <View style={{ position: 'absolute', [zoomSide]: space[3], top: space[3], gap: space[1.5], alignItems: 'center' }}>
            <Txt variant="caption" tone="muted" aria-hidden>
              Zoom
            </Txt>
            <ZoomButton label="Zoom in" disabled={zi === ZOOMS.length - 1} onPress={() => setZi((v) => Math.min(ZOOMS.length - 1, v + 1))}>
              <Plus size={18} color={colors.text} />
            </ZoomButton>
            <ZoomButton label="Zoom out" disabled={zi === 0} onPress={() => setZi((v) => Math.max(0, v - 1))}>
              <Minus size={18} color={colors.text} />
            </ZoomButton>
          </View>
          )}

          {legend && (
            <View
              style={[
                {
                  position: 'absolute',
                  left: space[3],
                  bottom: space[3],
                  padding: space[3],
                  gap: space[1.5],
                  borderRadius: radius.lg,
                  backgroundColor: colors.glassStrong,
                  borderWidth: 1,
                  borderColor: colors.glassBorder,
                },
                glassBlur(10),
              ]}
            >
              <CrowdLegend compact />
              {route && routePts.length > 1 && (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }}>
                  <Svg width={16} height={6} aria-hidden>
                    <Path d="M2,3 L14,3" stroke={colors.accent} strokeWidth={3} strokeDasharray="1 5" strokeLinecap="round" />
                  </Svg>
                  <Txt variant="small">{route.label}</Txt>
                </View>
              )}
              <Txt variant="caption" tone="subtle">
                Approximate positions
              </Txt>
            </View>
          )}
          {overlay}
        </>
      )}
    </View>
  );
}

function ZoomButton({ label, disabled, onPress, children }: { label: string; disabled: boolean; onPress: () => void; children: ReactNode }) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[
        {
          width: HIT,
          height: HIT,
          borderRadius: radius.md,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: colors.glassStrong,
          borderWidth: 1,
          borderColor: colors.glassBorder,
          opacity: disabled ? 0.4 : 1,
        },
        glassBlur(10),
      ]}
    >
      {children}
    </Pressable>
  );
}
