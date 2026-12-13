/**
 * Time slots and IST formatting. Slots are 1 hour, starting on the hour, in Indian Standard
 * Time (UTC+05:30, no daylight saving), matching the BFF (bff/app/tickets.py).
 * We format by hand instead of Intl timeZone, which isn't reliable on every JS engine.
 */

const IST_OFFSET_MS = (5 * 60 + 30) * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;

export interface Slot {
  /** ISO string with +05:30 offset, as the BFF expects */
  start: string;
  label: string;
  isCurrent: boolean;
}

const pad = (n: number) => String(n).padStart(2, '0');

/** "14:00" in IST for an ISO string or epoch ms. */
export function istTime(value: string | number): string {
  const d = new Date((typeof value === 'string' ? Date.parse(value) : value) + IST_OFFSET_MS);
  return `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
}

/** "Sat 12 Dec" in IST. */
export function istDay(value: string | number): string {
  const d = new Date((typeof value === 'string' ? Date.parse(value) : value) + IST_OFFSET_MS);
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${days[d.getUTCDay()]} ${d.getUTCDate()} ${months[d.getUTCMonth()]}`;
}

/** The current slot (if more than 5 minutes remain) plus the next ones, `count` in total. */
export function upcomingSlots(count: number, now = Date.now()): Slot[] {
  const istNow = now + IST_OFFSET_MS;
  let startIst = Math.floor(istNow / HOUR_MS) * HOUR_MS;
  if (startIst + HOUR_MS - istNow < 5 * 60 * 1000) startIst += HOUR_MS;
  return Array.from({ length: count }, (_, i) => {
    const st = startIst + i * HOUR_MS;
    const s = new Date(st);
    const e = new Date(startIst + (i + 1) * HOUR_MS);
    const iso =
      `${s.getUTCFullYear()}-${pad(s.getUTCMonth() + 1)}-${pad(s.getUTCDate())}` +
      `T${pad(s.getUTCHours())}:00:00+05:30`;
    return {
      start: iso,
      label: `${pad(s.getUTCHours())}:00–${pad(e.getUTCHours())}:00`,
      isCurrent: st <= istNow && istNow < st + HOUR_MS,
    };
  });
}
