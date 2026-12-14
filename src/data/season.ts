/**
 * Seasonal decorations: which occasion the flat is dressed for on a given day. Pure and by date
 * only (the scene's clock decides the day, so `?time=` previews work); the drawing is in
 * `scene/seasonal.tsx`.
 */

export type Occasion = "christmas" | "newyear" | "seollal" | "chuseok" | "halloween";

export const OCCASIONS: Occasion[] = ["christmas", "newyear", "seollal", "chuseok", "halloween"];

export interface Season {
  /** What is on, in no particular order. Christmas and New Year overlap on 31 Dec and 1 Jan. */
  on: Occasion[];
  /** A dusting of snow on the roof ledges: Christmas in the northern hemisphere only. */
  snow: boolean;
}

/** Lunar New Year (Seollal) and Chuseok, by year: they move, so they're listed, not worked out. */
export const SEOLLAL: Record<number, string> = {
  2025: "2025-01-29",
  2026: "2026-02-17",
  2027: "2027-02-06",
  2028: "2028-01-26",
  2029: "2029-02-13",
  2030: "2030-02-03",
  2031: "2031-01-23",
  2032: "2032-02-11",
  2033: "2033-01-31",
  2034: "2034-02-19",
  2035: "2035-02-08",
};

export const CHUSEOK: Record<number, string> = {
  2025: "2025-10-06",
  2026: "2026-09-25",
  2027: "2027-09-15",
  2028: "2028-10-03",
  2029: "2029-09-22",
  2030: "2030-09-12",
  2031: "2031-10-01",
  2032: "2032-09-19",
  2033: "2033-09-08",
  2034: "2034-09-27",
  2035: "2035-09-16",
};

/** `day` (YYYY-MM-DD) moved by `n` days, as YYYY-MM-DD. Done in UTC so no clock change gets in the way. */
function shift(day: string, n: number): string {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

/** The holiday itself and the day either side, for the year `day` falls in (and the one after, for a new year's Seollal in January). */
function aroundHoliday(day: string, table: Record<number, string>): boolean {
  const y = Number(day.slice(0, 4));
  return [y, y + 1, y - 1].some((k) => {
    const d = table[k];
    return d !== undefined && day >= shift(d, -1) && day <= shift(d, 1);
  });
}

/** Which occasions are on at `day` ("YYYY-MM-DD"), and whether it snows where `south` says. */
export function seasonOn(day: string, south: boolean): Season {
  const md = day.slice(5);
  const on: Occasion[] = [];
  if (md >= "12-01" || md <= "01-06") on.push("christmas");
  if (md === "12-31" || md === "01-01") on.push("newyear");
  if (aroundHoliday(day, SEOLLAL)) on.push("seollal");
  if (aroundHoliday(day, CHUSEOK)) on.push("chuseok");
  if (md >= "10-24" && md <= "10-31") on.push("halloween");
  return { on, snow: !south && on.includes("christmas") };
}

/** The occasion a `?season=` preview names, or undefined when it names none ("none" is its own answer). */
export function readSeasonOverride(search: string): Occasion | "none" | undefined {
  const v = new URLSearchParams(search).get("season");
  if (v === "none") return "none";
  return OCCASIONS.find((o) => o === v);
}

/** The flat's season now: the preview's if there is one, nothing if switched off, otherwise by the date. */
export function seasonFor(day: string, opts: { enabled: boolean; lat?: number; preview?: Occasion | "none" }): Season {
  const south = (opts.lat ?? -37.8) < 0;
  if (opts.preview === "none") return { on: [], snow: false };
  if (opts.preview) return { on: [opts.preview], snow: !south && opts.preview === "christmas" };
  return opts.enabled ? seasonOn(day, south) : { on: [], snow: false };
}

/** Whether fireworks are in the sky: after dark on the 31st and in the small hours of the 1st. */
export function fireworksNow(day: string, hour: number): boolean {
  const md = day.slice(5);
  return (md === "12-31" && hour >= 17) || (md === "01-01" && hour < 6);
}

/** A stable text form, for keys that decide when the drawing is redone. */
export function seasonKey(s: Season, fireworks: boolean): string {
  return `${s.on.join("+")}${s.snow ? "~snow" : ""}${fireworks ? "!fw" : ""}`;
}
