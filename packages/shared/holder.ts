/**
 * Anonymous visitor identity (SPEC §5): a random UUID created on first launch and sent as
 * X-Holder-Id. No name, email or phone. Stored in localStorage on web.
 *
 * Approximation: on native we keep it in memory only (no storage package installed), so a
 * native app restart starts a new holder. Documented in DECISIONS.
 */

const KEY = 'citypulse.holderId';
let memory: string | null = null;

function storage(): Storage | null {
  try {
    return typeof globalThis.localStorage !== 'undefined' ? globalThis.localStorage : null;
  } catch {
    return null; // e.g. storage blocked by the browser
  }
}

function randomUuid(): string {
  const c = globalThis.crypto as Crypto | undefined;
  if (c?.randomUUID) return c.randomUUID();
  const bytes = new Uint8Array(16);
  if (c?.getRandomValues) c.getRandomValues(bytes);
  else for (let i = 0; i < 16; i++) bytes[i] = Math.floor(Math.random() * 256); // last resort
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const h = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

export function getHolderId(): string {
  const s = storage();
  const existing = s?.getItem(KEY) ?? memory;
  if (existing) return existing;
  const id = randomUuid();
  memory = id;
  s?.setItem(KEY, id);
  return id;
}

/**
 * Start fresh on this device: forget the random id. Passes bought with the old id stay on the
 * server (no personal data) but no longer show here. The next request creates a new id.
 */
export function resetHolderId(): void {
  memory = null;
  try {
    storage()?.removeItem(KEY);
  } catch {
    /* storage blocked: memory reset is enough for this session */
  }
}
