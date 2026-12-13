import { ArrowRight, Info, X } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import {
  api,
  crowdStyle,
  GlassCard,
  haversineKm,
  quieterDrop,
  space,
  Txt,
  useTheme,
  type Attraction,
  type CrowdLevel,
} from '@citypulse/shared';
import { levelOf } from '../map/SchematicMap';

const LOOKBACK_MS = 30 * 60_000;
const MAX_KM = 5; // D13

export interface QuieterSlot {
  place: Attraction;
  from: CrowdLevel;
  droppedAt: number;
  busy: Attraction;
  km: number;
}

/**
 * Real-data rule, all of it must hold:
 *  - `busy` is Moderate or High right now;
 *  - `place` is Low right now, within 5 km of it, and not a day trip;
 *  - the worker's stored history for `place` shows a higher level within the last 30 min.
 * Returns null otherwise, so the notice only exists while it is true.
 */
export function findCandidates(items: Attraction[]): { place: Attraction; busy: Attraction; km: number }[] {
  const busy = items.filter((a) => {
    const l = levelOf(a);
    return l === 'amber' || l === 'red';
  });
  const out: { place: Attraction; busy: Attraction; km: number }[] = [];
  for (const a of items) {
    if (levelOf(a) !== 'green' || a.dayTrip) continue;
    let best: { busy: Attraction; km: number } | null = null;
    for (const b of busy) {
      const km = haversineKm(a.location, b.location);
      if (km <= MAX_KM && (!best || km < best.km)) best = { busy: b, km };
    }
    if (best) out.push({ place: a, ...best });
  }
  return out.sort((x, y) => x.km - y.km).slice(0, 3);
}

export function useQuieterSlot(items: Attraction[] | undefined): QuieterSlot | null {
  const [found, setFound] = useState<QuieterSlot | null>(null);
  const key = (items ?? []).map((a) => `${a.id}:${levelOf(a) ?? '-'}`).join('|');
  useEffect(() => {
    const cands = findCandidates(items ?? []);
    if (cands.length === 0) {
      setFound(null);
      return;
    }
    const ctrl = new AbortController();
    (async () => {
      for (const c of cands) {
        try {
          const h = await api.history(c.place.id, ctrl.signal);
          const drop = quieterDrop(h.samples, Date.now(), LOOKBACK_MS);
          if (!drop) continue;
          setFound({ place: c.place, busy: c.busy, km: c.km, from: drop.from, droppedAt: drop.at });
          return;
        } catch {
          /* history unavailable: show nothing rather than guess */
        }
      }
      setFound(null);
    })();
    return () => ctrl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return found;
}

/** Calm, dismissible notice. No countdown, no urgency words. */
export function QuieterNotice({ slot, onOpen }: { slot: QuieterSlot; onOpen: (id: string) => void }) {
  const { colors } = useTheme();
  const [hidden, setHidden] = useState<string | null>(null);
  const id = `${slot.place.id}@${slot.droppedAt}`;
  if (hidden === id) return null;
  const mins = Math.max(1, Math.round((Date.now() - slot.droppedAt) / 60_000));
  return (
    <GlassCard style={{ flexDirection: 'row', gap: space[3], alignItems: 'flex-start', borderColor: colors.accent }} accessibilityRole="summary">
      <Info size={20} color={colors.accent} aria-hidden style={{ marginTop: 2 }} />
      <View style={{ flex: 1, gap: space[1] }}>
        <Txt variant="bodyStrong">Quieter slot opened nearby</Txt>
        <Txt tone="muted">
          {slot.place.name} went from {crowdStyle(slot.from).short} to Low about {mins} min ago. It is {slot.km.toFixed(1)} km from{' '}
          {slot.busy.name}, which is {crowdStyle(levelOf(slot.busy)).short} now.
        </Txt>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space[4] }}>
          <Pressable
            accessibilityRole="link"
            accessibilityLabel={`View ${slot.place.name}`}
            onPress={() => onOpen(slot.place.id)}
            style={{ flexDirection: 'row', alignItems: 'center', gap: space[1], minHeight: 44, alignSelf: 'flex-start' }}
          >
            <Txt variant="bodyStrong" color={colors.accent}>
              View {slot.place.name}
            </Txt>
            <ArrowRight size={16} color={colors.accent} aria-hidden />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Dismiss notice"
            onPress={() => setHidden(id)}
            style={{ flexDirection: 'row', alignItems: 'center', gap: space[1], minHeight: 44, paddingHorizontal: space[2] }}
          >
            <X size={16} color={colors.textMuted} aria-hidden />
            <Txt variant="bodyStrong" tone="muted">
              Dismiss
            </Txt>
          </Pressable>
        </View>
        <Txt variant="caption" tone="subtle">
          From stored crowd readings (simulated gate scans).
        </Txt>
      </View>
    </GlassCard>
  );
}
