/** Local date as YYYY-MM-DD. */
export function dayKey(d: Date): string {
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}

/**
 * When set, the day a moment falls on is worked out in this offset (minutes east of UTC) instead
 * of this machine's own zone: a change made in Melbourne lands on Melbourne's day, even when it's
 * applied by the cloud service, which runs on UTC.
 */
let zoneOffset: number | undefined;

/** Run `f` with days worked out at `offset` minutes east of UTC (undefined: this machine's zone). */
export function inZone<T>(offset: number | undefined, f: () => T): T {
  const was = zoneOffset;
  zoneOffset = typeof offset === "number" && Number.isFinite(offset) && Math.abs(offset) <= 16 * 60 ? offset : undefined;
  try {
    return f();
  } finally {
    zoneOffset = was;
  }
}

/** The day, YYYY-MM-DD, that a moment falls on: locally, or in the zone `inZone` set. */
export function dayOf(ms: number): string {
  if (zoneOffset === undefined) return dayKey(new Date(ms));
  const d = new Date(ms + zoneOffset * 60_000);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
}

/** This device's offset from UTC at a moment, in minutes east (Melbourne in summer: 660). */
export const zoneAt = (ms: number) => -new Date(ms).getTimezoneOffset();

export function fromDayKey(key: string): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(d: Date, n: number): Date {
  const out = new Date(d);
  out.setDate(out.getDate() + n);
  return out;
}

/** Minutes since midnight for "HH:MM". */
export function minutesOf(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

export function formatTime(hhmm: string, clock: "12" | "24"): string {
  if (clock === "24") return hhmm;
  const [h, m] = hhmm.split(":").map(Number);
  const suffix = h < 12 ? "am" : "pm";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return m === 0 ? `${h12}${suffix}` : `${h12}:${String(m).padStart(2, "0")}${suffix}`;
}

export function hhmmOf(d: Date): string {
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

/** "Today", "Tomorrow", "Yesterday", or a short weekday + date. */
export function relativeDay(key: string, today: Date): string {
  const t = dayKey(today);
  if (key === t) return "Today";
  if (key === dayKey(addDays(today, 1))) return "Tomorrow";
  if (key === dayKey(addDays(today, -1))) return "Yesterday";
  const d = fromDayKey(key);
  return d.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });
}
