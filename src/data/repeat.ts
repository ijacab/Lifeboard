import type { Repeat } from "./types";
import { addDays, dayKey, fromDayKey } from "./dates";

const WEEKDAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const WEEKDAY_LONG = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** Monday of the week a date falls in, as a day count, so weeks can be compared. */
function weekIndex(d: Date): number {
  const monday = addDays(d, -((d.getDay() + 6) % 7));
  return Math.round(Date.UTC(monday.getFullYear(), monday.getMonth(), monday.getDate()) / 86400000 / 7);
}

function daysInMonth(y: number, m: number): number {
  return new Date(y, m + 1, 0).getDate();
}

/**
 * The first day a repeating task falls on strictly after `after` (YYYY-MM-DD). `anchor` is a day the
 * pattern is known to land on, usually the task's current due date: it fixes which week of an
 * "every 2 weeks" pattern counts, and which day of the month a monthly one keeps.
 */
export function nextDue(repeat: Repeat, after: string, anchor: string = after): string {
  const every = Math.max(1, Math.round(repeat.every || 1));
  const a = fromDayKey(anchor);
  const base = fromDayKey(after);
  switch (repeat.kind) {
    case "daily": {
      // step from the anchor in whole periods until past the base
      const gap = Math.round((Date.UTC(base.getFullYear(), base.getMonth(), base.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / 86400000);
      if (gap < 0) return anchor;
      return dayKey(addDays(a, (Math.floor(gap / every) + 1) * every));
    }
    case "weekly": {
      const days = repeat.days && repeat.days.length ? repeat.days : [a.getDay()];
      const aw = weekIndex(a);
      for (let i = 1; i <= 7 * every + 7; i++) {
        const d = addDays(base, i);
        const w = weekIndex(d) - aw;
        if (days.includes(d.getDay()) && ((w % every) + every) % every === 0) return dayKey(d);
      }
      return dayKey(addDays(base, 7));
    }
    case "monthly": {
      const dom = a.getDate();
      let y = a.getFullYear();
      let m = a.getMonth();
      // never more than a few hundred steps, even for an anchor far in the past
      for (let guard = 0; guard < 2400; guard++) {
        const d = new Date(y, m, Math.min(dom, daysInMonth(y, m)));
        if (dayKey(d) > after) return dayKey(d);
        m += every;
        y += Math.floor(m / 12);
        m %= 12;
      }
      return dayKey(addDays(base, 30));
    }
  }
}

/** "Every day", "Weekdays", "Every Mon", "Every 2 weeks on Fri", "Monthly on the 14th". */
export function describeRepeat(repeat: Repeat, anchor?: string): string {
  const every = Math.max(1, repeat.every || 1);
  switch (repeat.kind) {
    case "daily":
      return every === 1 ? "Every day" : `Every ${every} days`;
    case "weekly": {
      const days = repeat.days && repeat.days.length ? [...repeat.days].sort() : anchor ? [fromDayKey(anchor).getDay()] : [];
      if (every === 1 && days.length === 5 && [1, 2, 3, 4, 5].every((d) => days.includes(d))) return "Weekdays";
      if (every === 1 && days.length === 2 && days.includes(0) && days.includes(6)) return "Weekends";
      if (every === 1 && days.length === 7) return "Every day";
      // Monday first reads more naturally
      const names = [...days].sort((x, y) => ((x + 6) % 7) - ((y + 6) % 7)).map((d) => WEEKDAY_SHORT[d]);
      const on = names.length === 1 ? (every === 1 ? WEEKDAY_LONG[days[0]] : WEEKDAY_SHORT[days[0]]) : names.join(", ");
      if (!on) return every === 1 ? "Every week" : `Every ${every} weeks`;
      return every === 1 ? `Every ${on}` : `Every ${every} weeks on ${on}`;
    }
    case "monthly": {
      const dom = anchor ? fromDayKey(anchor).getDate() : undefined;
      const when = dom ? ` on the ${ordinal(dom)}` : "";
      return every === 1 ? `Monthly${when}` : `Every ${every} months${when}`;
    }
  }
}

export function ordinal(n: number): string {
  const s = n % 100 >= 11 && n % 100 <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th");
  return `${n}${s}`;
}
