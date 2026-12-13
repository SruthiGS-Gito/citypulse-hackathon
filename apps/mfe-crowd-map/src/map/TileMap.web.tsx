/**
 * Real tile map for the web build: Leaflet (BSD-2-Clause) + OpenStreetMap tiles.
 *
 * OSM tile usage policy (operations.osmfoundation.org/policies/tiles, read 2026-12-13):
 * HTTPS tile URL only; attribution "© OpenStreetMap contributors" clearly visible on the map;
 * browsers send their own User-Agent and Referer (we set no restrictive referrer policy);
 * only tiles for the current viewport (no prefetch, no offline download). Low-traffic demo.
 *
 * Only places with a VERIFIED coordinate are passed in (see docs/SOURCES.md S17-S26).
 */
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { LocateFixed, Minus, Plus } from 'lucide-react-native';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { crowdRank, crowdStyle, radius, space, Txt, useTheme, type Attraction, type CrowdLevel } from '@citypulse/shared';
import { levelOf } from './SchematicMap';
import { shortName } from './schematic';

export interface TileMapProps {
  items: Attraction[];
  selectedId?: string;
  onPinPress: (id: string) => void;
  /** override the crowd word on pins (Home uses Quiet / Busy / Packed) */
  wordFor?: (level: CrowdLevel | null) => string;
  /** zoom / fit buttons and drag/zoom gestures (off for the Home preview) */
  interactive?: boolean;
  /** attraction ids in walking order, drawn as a dotted line */
  route?: string[];
  controlsSide?: 'left' | 'right';
  /** floating UI over the map (search, cards) */
  overlay?: ReactNode;
}

const TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a> · <a href="https://www.openstreetmap.org/fixthemap" target="_blank" rel="noopener">Report a map issue</a>';

// lucide icon bodies (ISC licence), drawn inline so each pin has colour + icon + word
const ICON_SVG: Record<string, string> = {
  'circle-check': '<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',
  clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
  'triangle-alert': '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
  'circle-help': '<circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><path d="M12 17h.01"/>',
};
const svg = (name: string, color: string, size: number) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON_SVG[name]}</svg>`;
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export function TileMap({ items, selectedId, onPinPress, wordFor, interactive = true, route, controlsSide = 'right', overlay }: TileMapProps) {
  const { colors, name } = useTheme();
  const host = useRef<View>(null);
  const map = useRef<L.Map | null>(null);
  const layer = useRef<L.LayerGroup | null>(null);
  const fitted = useRef(false);
  const onPress = useRef(onPinPress);
  onPress.current = onPinPress;
  const itemsRef = useRef(items);
  itemsRef.current = items;

  // create the map once
  useEffect(() => {
    const el = host.current as unknown as HTMLElement | null;
    if (!el || map.current) return;
    const m = L.map(el, {
      zoomControl: false,
      attributionControl: true,
      dragging: interactive,
      scrollWheelZoom: interactive,
      doubleClickZoom: interactive,
      touchZoom: interactive, // pinch-zoom on phones
      boxZoom: interactive,
      keyboard: interactive,
      zoomSnap: 0.25,
      zoomAnimation: true,
      minZoom: 10,
      maxZoom: 18,
    });
    // Leaflet focuses the map on press; inside our scroll area that focus scrolls the page a little,
    // the pin moves under the pointer and Leaflet treats the tap as a drag (no click). Focus first,
    // without scrolling, so the tap stays a tap.
    const focusNoScroll = () => {
      if (interactive && document.activeElement !== el && !el.contains(document.activeElement)) el.focus({ preventScroll: true });
    };
    el.addEventListener('pointerdown', focusNoScroll, true);
    el.addEventListener('mousedown', focusNoScroll, true);
    L.tileLayer(TILE_URL, { maxZoom: 19, attribution: ATTRIBUTION, crossOrigin: false }).addTo(m);
    m.attributionControl.setPrefix(false);
    m.setView([8.5089, 76.9551], 13);
    layer.current = L.layerGroup().addTo(m);
    map.current = m;
    const relabel = () => declutter(m);
    m.on('zoomend moveend', relabel);
    const ro = new ResizeObserver(() => m.invalidateSize());
    ro.observe(el);
    return () => {
      ro.disconnect();
      el.removeEventListener('pointerdown', focusNoScroll, true);
      el.removeEventListener('mousedown', focusNoScroll, true);
      m.remove();
      map.current = null;
    };
  }, [interactive]);

  // markers: rebuilt when data, selection, theme or zoom change (zoom re-clusters)
  const [zoom, setZoom] = useState(13);
  useEffect(() => {
    const m = map.current;
    if (!m) return;
    const z = () => setZoom(m.getZoom());
    m.on('zoomend', z);
    return () => {
      m.off('zoomend', z);
    };
  }, []);

  useEffect(() => {
    const m = map.current;
    const g = layer.current;
    if (!m || !g) return;
    g.clearLayers();
    // first view: walkable places only (day trips like Koyikkal would zoom the city out)
    const near = items.filter((a) => !a.dayTrip);
    const pts = (near.length ? near : items).map((a) => [a.location.lat, a.location.lng] as [number, number]);
    if (!fitted.current && pts.length) {
      m.fitBounds(L.latLngBounds(pts), { ...clearOfControls(controlsSide), maxZoom: 15, animate: false });
      fitted.current = true;
    }
    if (route && route.length > 1) {
      const byId = new Map(items.map((a) => [a.id, a]));
      const line = route.map((id) => byId.get(id)).filter((a): a is Attraction => !!a).map((a) => [a.location.lat, a.location.lng] as [number, number]);
      if (line.length > 1) L.polyline(line, { color: colors.accent, weight: 4, dashArray: '1 9', lineCap: 'round', interactive: false }).addTo(g);
    }
    const highZoom = m.getZoom() >= LABEL_ZOOM;
    const groups = interactive ? cluster(m, items, selectedId) : items.map((a) => [a]);
    groups.forEach((grp) => {
      if (grp.length > 1) {
        // cluster: count bubble; tap zooms in until the pins separate
        const lat = grp.reduce((t, a) => t + a.location.lat, 0) / grp.length;
        const lng = grp.reduce((t, a) => t + a.location.lng, 0) / grp.length;
        const names = grp.map((a) => a.name).join(', ');
        const html = `<div class="cp-pin"><span class="cp-cluster" style="background:${colors.surface};border-color:${colors.text};color:${colors.text}">${grp.length}</span></div>`;
        const mk = L.marker([lat, lng], {
          icon: L.divIcon({ html, className: 'cp-icon', iconSize: [0, 0], iconAnchor: [0, 0] }),
          keyboard: interactive,
          title: `${grp.length} places: ${names}. Zoom in`,
          alt: `${grp.length} places: ${names}. Zoom in`,
          zIndexOffset: 500,
        });
        mk.on('click', () => {
          const b = L.latLngBounds(grp.map((a) => [a.location.lat, a.location.lng] as [number, number]));
          m.flyToBounds(b, { padding: [80, 80], maxZoom: Math.min(18, m.getZoom() + 3), duration: 0.4 });
        });
        mk.addTo(g);
        return;
      }
      const a = grp[0];
      const level = levelOf(a);
      const c = crowdStyle(level);
      const word = wordFor?.(level) ?? c.word;
      const sel = a.id === selectedId;
      const fill = c.fill[name];
      const badge = c.badge[name];
      const prio = sel ? 9 : level ? crowdRank[level] : 0;
      const showLabel = sel || highZoom || !interactive;
      const html = `
        <div class="cp-pin${sel ? ' cp-sel' : ''}${showLabel ? ' cp-show' : ''}" data-prio="${prio}">
          <span class="cp-dot" style="background:${fill.solid};border-color:${sel ? colors.accent : colors.surface}">${level ? svg(c.icon, fill.on, sel ? 16 : 14) : ''}</span>
          <span class="cp-label" style="background:${colors.surface};border-color:${sel ? colors.accent : colors.border};color:${colors.text}">
            <b>${esc(shortName(a.name))}</b>
            ${word ? `<span class="cp-word" style="color:${badge.text}">${esc(word)}</span>` : ''}
          </span>
        </div>`;
      const icon = L.divIcon({ html, className: 'cp-icon', iconSize: [0, 0], iconAnchor: [0, 0] });
      const mk = L.marker([a.location.lat, a.location.lng], {
        icon,
        keyboard: interactive,
        title: `${a.name}: ${c.word}`,
        alt: `${a.name}: ${c.word}`,
        riseOnHover: true,
        zIndexOffset: prio * 100,
      });
      mk.on('click', () => onPress.current(a.id));
      mk.addTo(g);
    });
    requestAnimationFrame(() => declutter(m));
  }, [items, selectedId, name, colors, wordFor, route, interactive, zoom]);

  // pan to a selected place if it is off-screen
  useEffect(() => {
    const m = map.current;
    const a = itemsRef.current.find((x) => x.id === selectedId);
    if (m && a && !m.getBounds().pad(-0.15).contains([a.location.lat, a.location.lng])) m.panTo([a.location.lat, a.location.lng]);
    // only when the selection changes: data refreshes (every few seconds) must not pull the map back
  }, [selectedId]);

  const fit = () => {
    const m = map.current;
    if (m && items.length) m.flyToBounds(L.latLngBounds(items.map((a) => [a.location.lat, a.location.lng] as [number, number])), { ...clearOfControls(controlsSide), maxZoom: 15, duration: 0.6 });
  };

  return (
    <View style={{ flex: 1, minHeight: 200, borderRadius: radius.xl, overflow: 'hidden', backgroundColor: colors.mapLand }}>
      <style>{CSS(name === 'dark')}</style>
      <View ref={host} style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }} />
      {interactive && (
        <View style={{ position: 'absolute', [controlsSide]: space[3], top: space[3], gap: space[1.5], alignItems: 'center', zIndex: 500 }}>
          <MapButton label="Zoom in" onPress={() => map.current?.zoomIn(1)}>
            <Plus size={18} color={colors.text} />
          </MapButton>
          <MapButton label="Zoom out" onPress={() => map.current?.zoomOut(1)}>
            <Minus size={18} color={colors.text} />
          </MapButton>
          <MapButton label="Fit all places" onPress={fit} wide>
            <LocateFixed size={16} color={colors.text} />
            <Txt variant="caption">Fit</Txt>
          </MapButton>
        </View>
      )}
      <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, zIndex: 600 }}>
        {overlay}
      </View>
    </View>
  );
}

function MapButton({ label, onPress, children, wide }: { label: string; onPress: () => void; children: ReactNode; wide?: boolean }) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => ({
        minWidth: 44,
        height: 44,
        paddingHorizontal: wide ? space[2] : 0,
        flexDirection: 'row',
        gap: 4,
        borderRadius: radius.md,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: pressed ? colors.glass : colors.glassStrong,
        borderWidth: 1,
        borderColor: colors.glassBorder,
      })}
    >
      {children}
    </Pressable>
  );
}

/** Fit padding that keeps every pin clear of the zoom / Fit buttons (about 72 px wide) and the attribution. */
function clearOfControls(side: 'left' | 'right'): { paddingTopLeft: [number, number]; paddingBottomRight: [number, number] } {
  return side === 'right' ? { paddingTopLeft: [40, 40], paddingBottomRight: [96, 48] } : { paddingTopLeft: [96, 40], paddingBottomRight: [40, 48] };
}

/** Names show on hover, on the selected pin, and from this zoom on. */
const LABEL_ZOOM = 16;
/** Pins closer than this (px) are grouped; from CLUSTER_OFF_ZOOM on nothing is grouped. */
const CLUSTER_PX = 44;
const CLUSTER_OFF_ZOOM = 17;

/** Greedy pixel clustering at the current zoom. The selected place is never hidden in a group. */
function cluster(m: L.Map, items: Attraction[], selectedId?: string): Attraction[][] {
  if (m.getZoom() >= CLUSTER_OFF_ZOOM) return items.map((a) => [a]);
  const groups: { p: L.Point; items: Attraction[] }[] = [];
  const sel = items.filter((a) => a.id === selectedId);
  for (const a of items) {
    if (a.id === selectedId) continue;
    const p = m.latLngToLayerPoint([a.location.lat, a.location.lng]);
    const near = groups.find((g) => g.p.distanceTo(p) < CLUSTER_PX);
    if (near) near.items.push(a);
    else groups.push({ p, items: [a] });
  }
  return [...groups.map((g) => g.items), ...sel.map((a) => [a])];
}

/** Hide labels that would overlap a higher-priority one (selected > High > Moderate > Low > none). */
function declutter(m: L.Map) {
  const root = m.getContainer();
  const pins = Array.from(root.querySelectorAll<HTMLElement>('.cp-pin'));
  pins.forEach((p) => p.classList.remove('cp-hide'));
  const order = pins.sort((a, b) => Number(b.dataset.prio) - Number(a.dataset.prio));
  const placed: DOMRect[] = [];
  for (const p of order) {
    const label = p.querySelector<HTMLElement>('.cp-label');
    if (!label || !p.classList.contains('cp-show')) continue;
    const r = label.getBoundingClientRect();
    const hit = placed.some((q) => r.left < q.right + 2 && r.right > q.left - 2 && r.top < q.bottom + 2 && r.bottom > q.top - 2);
    if (hit && !p.classList.contains('cp-sel')) p.classList.add('cp-hide');
    else placed.push(r);
  }
}

const CSS = (dark: boolean) => `
.leaflet-container { font-family: Inter_500Medium, Inter, system-ui, sans-serif; background: transparent; }
.leaflet-tile-pane { ${dark ? 'filter: brightness(0.72) contrast(1.05) saturate(0.85);' : ''} }
.leaflet-control-attribution { font-size: 12px; background: rgba(255,255,255,0.92) !important; color: #1F2937; padding: 2px 8px; }
.leaflet-control-attribution a { color: #1D4ED8; }
.cp-icon { background: none; border: none; }
.cp-pin { position: relative; }
/* Only the dot is clickable; a 44 px invisible ring around it makes it easy to hit. */
.cp-dot { position: absolute; left: -14px; top: -14px; width: 28px; height: 28px; border-radius: 50%; border: 2px solid; display: flex; align-items: center; justify-content: center; box-shadow: 0 1px 4px rgba(0,0,0,0.35); cursor: pointer; }
.cp-dot::before { content: ''; position: absolute; left: -10px; top: -10px; right: -10px; bottom: -10px; border-radius: 50%; }
.cp-sel .cp-dot { left: -18px; top: -18px; width: 36px; height: 36px; border-width: 3px; }
.cp-cluster { position: absolute; left: -20px; top: -20px; width: 40px; height: 40px; border-radius: 50%; border: 2px solid; display: flex; align-items: center; justify-content: center; font-weight: 700; font-size: 14px; box-shadow: 0 2px 6px rgba(0,0,0,0.35); cursor: pointer; }
/* Labels never take clicks, so they can't cover another pin. */
.cp-label { pointer-events: none; position: absolute; left: 20px; top: -18px; white-space: nowrap; display: none; flex-direction: column; gap: 1px; padding: 4px 8px; border-radius: 8px; border: 1px solid; font-size: 12px; line-height: 16px; box-shadow: 0 1px 4px rgba(0,0,0,0.25); }
.cp-show .cp-label, .leaflet-marker-icon:hover .cp-label, .leaflet-marker-icon:focus-visible .cp-label { display: flex; }
.cp-sel .cp-label { left: 24px; }
.cp-word { font-weight: 600; }
.cp-hide:not(:hover) .cp-label { display: none; }
.leaflet-marker-icon:focus-visible .cp-dot, .leaflet-marker-icon:focus-visible .cp-cluster { outline: 3px solid ${dark ? '#67E8F9' : '#1D4ED8'}; outline-offset: 2px; }
`;
