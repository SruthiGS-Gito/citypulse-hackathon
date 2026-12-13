/**
 * Style/theme tags (docs/SOURCES.md, "Style / theme tags"). The BFF sends only tags that cite a
 * source; the app never adds its own.
 */
import type { Attraction, PlaceTag } from './types';

const KIND_ORDER: Record<PlaceTag['kind'], number> = { style: 0, type: 1, setting: 2 };

export const tagsOf = (a: Attraction): PlaceTag[] => a.tags ?? [];

export const hasTag = (a: Attraction, label: string | null) => !label || tagsOf(a).some((t) => t.label === label);

/** Every tag used by these places, with how many places carry it: styles first, then types, then settings. */
export function allTags(items: Attraction[]): { label: string; kind: PlaceTag['kind']; count: number }[] {
  const m = new Map<string, { label: string; kind: PlaceTag['kind']; count: number }>();
  for (const a of items)
    for (const t of tagsOf(a)) {
      const e = m.get(t.label) ?? { label: t.label, kind: t.kind, count: 0 };
      e.count += 1;
      m.set(t.label, e);
    }
  return [...m.values()].sort((x, y) => KIND_ORDER[x.kind] - KIND_ORDER[y.kind] || y.count - x.count || x.label.localeCompare(y.label));
}

/** Search: name, category or any tag label contains the query (case-insensitive). */
export function matchesQuery(a: Attraction, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return a.name.toLowerCase().includes(q) || a.category.toLowerCase().includes(q) || tagsOf(a).some((t) => t.label.toLowerCase().includes(q));
}
