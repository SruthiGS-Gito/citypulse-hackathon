/**
 * The place the visitor last opened (place page). Kept in memory and sessionStorage only, never
 * sent anywhere. The Audio screen uses it for its first card.
 */
const KEY = 'citypulse.recentPlace';
let mem: string | null = null;

const store = (): Storage | null => {
  try {
    return typeof window !== 'undefined' && window.sessionStorage ? window.sessionStorage : null;
  } catch {
    return null;
  }
};

export function setRecentPlace(id: string) {
  mem = id;
  try {
    store()?.setItem(KEY, id);
  } catch {
    /* ignore */
  }
}

export function getRecentPlace(): string | null {
  if (mem) return mem;
  try {
    return store()?.getItem(KEY) ?? null;
  } catch {
    return null;
  }
}
