import type { Task } from "./types";

/**
 * What still needs doing now: open tasks that are undated or due today or earlier. Anything only
 * due later doesn't stop the flat from being all clear today.
 */
export function openNow(tasks: Task[], today: string): Task[] {
  return tasks.filter((t) => !t.done && (!t.due || t.due <= today));
}

/**
 * How many days in a row, up to today, the board was all clear at some point. A day counts if it
 * was logged in `clearDays`, or if it fell inside a clear spell that is still running.
 */
export function clearStreak(clearDays: string[], clearSince: number | undefined, clearNow: boolean, today: Date): number {
  const days = new Set(clearDays);
  const key = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  if (clearNow && clearSince !== undefined) {
    const d = new Date(clearSince);
    d.setHours(12, 0, 0, 0);
    for (let i = 0; i < 400 && key(d) <= key(today); i++, d.setDate(d.getDate() + 1)) days.add(key(d));
  }
  if (clearNow) days.add(key(today));
  const d = new Date(today);
  d.setHours(12, 0, 0, 0);
  // a streak that ran to yesterday still stands until today is over
  if (!days.has(key(d))) d.setDate(d.getDate() - 1);
  let n = 0;
  while (days.has(key(d)) && n < 400) {
    n++;
    d.setDate(d.getDate() - 1);
  }
  return n;
}
