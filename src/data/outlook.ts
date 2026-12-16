import type { HourSlot, Sky, Weather } from "./weather";
import { isNightAt, toUnit } from "./weather";
import { addDays, dayKey, formatTime, hhmmOf } from "./dates";

export type PartName = "Morning" | "Afternoon" | "Evening" | "Overnight";

/** One part of the day ahead, as the glance card and the weather sheet show it. */
export interface DayPart {
  name: PartName;
  tomorrow: boolean;
  /** °C: the high for daytime parts, the low overnight, the middle in the evening. */
  temp: number;
  sky: Sky;
  rainChance: number;
  night: boolean;
}

const PARTS: { name: PartName; from: number; to: number }[] = [
  { name: "Morning", from: 6, to: 12 },
  { name: "Afternoon", from: 12, to: 18 },
  { name: "Evening", from: 18, to: 22 },
  { name: "Overnight", from: 22, to: 30 },
];

const SEVERITY: Sky[] = ["clear", "partly", "cloudy", "fog", "drizzle", "rain", "snow", "storm"];
const WET: Sky[] = ["drizzle", "rain", "snow", "storm"];
const HOUR = 3600e3;

/** Which part of the day an hour of the clock falls in, counting small hours as overnight. */
function partIndex(h: number): number {
  if (h >= 6 && h < 12) return 0;
  if (h >= 12 && h < 18) return 1;
  if (h >= 18 && h < 22) return 2;
  return 3;
}

/** The sky that sums up some hours: wet weather if rain is likely in any of them, otherwise the commonest. */
function summarySky(hours: HourSlot[]): Sky {
  const wet = hours.filter((h) => WET.includes(h.sky) && h.rainChance >= 40);
  if (wet.length) return wet.reduce((a, b) => (SEVERITY.indexOf(b.sky) > SEVERITY.indexOf(a.sky) ? b : a)).sky;
  const count = new Map<Sky, number>();
  for (const h of hours) count.set(h.sky, (count.get(h.sky) ?? 0) + 1);
  return [...count.entries()].sort((a, b) => b[1] - a[1] || SEVERITY.indexOf(b[0]) - SEVERITY.indexOf(a[0]))[0][0];
}

/** The next four parts of the day, starting with the one we're in. */
export function dayAhead(w: Weather, now: Date): DayPart[] {
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);
  const t0 = startOfToday.getTime();
  // overnight runs past midnight; before 6 am we're still in last night's
  let day = now.getHours() < 6 ? -1 : 0;
  let p = partIndex(now.getHours());
  const out: DayPart[] = [];
  for (let n = 0; n < 4; n++) {
    const part = PARTS[p];
    const from = t0 + day * 24 * HOUR + part.from * HOUR;
    const to = t0 + day * 24 * HOUR + part.to * HOUR;
    const hours = w.hours.filter((h) => h.at >= Math.max(from, now.getTime() - HOUR) && h.at < to);
    if (hours.length) {
      const temps = hours.map((h) => h.temp);
      const temp = part.name === "Overnight" ? Math.min(...temps) : part.name === "Evening" ? temps[Math.floor(temps.length / 2)] : Math.max(...temps);
      out.push({
        name: part.name,
        tomorrow: day > 0,
        temp,
        sky: summarySky(hours),
        rainChance: Math.max(...hours.map((h) => h.rainChance)),
        // by the forecast's own sunset: a summer evening in Melbourne is light until nine
        night: w.days.length ? isNightAt(w, (Math.max(from, now.getTime()) + to) / 2) : part.name !== "Morning" && part.name !== "Afternoon",
      });
    }
    p++;
    if (p === 4) {
      p = 0;
      day++;
    }
  }
  return out;
}

/** A short name for a part of the day ahead: "Evening", "Tomorrow am". */
export function partLabel(p: DayPart): string {
  if (!p.tomorrow) return p.name;
  return p.name === "Morning" ? "Tomorrow am" : p.name === "Afternoon" ? "Tomorrow pm" : p.name === "Evening" ? "Tomorrow eve" : "Tomorrow";
}

/**
 * One plain sentence about the hours ahead, by rules: a cool change if one is coming, when rain
 * starts or eases, and where the temperature is heading. "Warming to 26° by 3pm, showers likely
 * from 6pm." Empty if there's too little forecast to say anything.
 */

export function outlook(w: Weather, now: Date, unit: "c" | "f", clock: "12" | "24"): string {
  const hours = w.hours.filter((h) => h.at >= now.getTime() - HOUR / 2).slice(0, 18);
  if (hours.length < 3) return "";
  const at = (h: HourSlot) => formatTime(hhmmOf(new Date(h.at)), clock);
  const deg = (c: number) => `${toUnit(c, unit)}°`;
  const clauses: string[] = [];

  // a cool change: a sudden drop, 6° or more inside two hours, from a warm start (an evening's
  // ordinary cooling is slower than that)
  let change: string | undefined;
  let changeAt: number | undefined;
  for (let i = 0; i < hours.length && !change; i++) {
    for (let j = i + 1; j <= i + 2 && j < hours.length; j++) {
      if (hours[i].temp >= 25 && hours[i].temp - hours[j].temp >= 6) {
        const low = Math.min(...hours.slice(j, j + 4).map((h) => h.temp));
        change = `cool change around ${at(hours[j])}: ${deg(hours[i].temp)} down to ${deg(low)}`;
        changeAt = hours[j].at;
        break;
      }
    }
  }

  // rain: when it starts, when it eases, or whether it's set in
  const rainy = (h: HourSlot) => h.rainChance >= 50;
  const next12 = hours.slice(0, 12);
  const wetWord = next12.some((h) => h.sky === "storm") ? "storms" : next12.some((h) => h.sky === "snow") ? "snow" : "showers";
  let rain: string | undefined;
  if (rainy(hours[0])) {
    const share = next12.filter(rainy).length / next12.length;
    const dry = next12.find((h) => !rainy(h));
    rain = share >= 0.7 || !dry ? `${wetWord === "showers" ? "rain" : wetWord} on and off all day` : `${wetWord === "showers" ? "rain" : wetWord} easing by ${at(dry)}`;
  } else {
    const first = next12.find(rainy);
    if (first) rain = `${wetWord} likely from ${at(first)}`;
    else {
      const best = next12.reduce((a, b) => (b.rainChance > a.rainChance ? b : a));
      if (best.rainChance >= 30) rain = `a chance of a shower around ${at(best)}`;
    }
  }

  // temperature: where it's heading in the next stretch
  let trend: string | undefined;
  if (!change) {
    const t0 = hours[0].temp;
    const evening = new Date(now);
    evening.setHours(20, 0, 0, 0);
    const daytime = hours.filter((h) => h.at <= evening.getTime());
    const peak = daytime.length ? daytime.reduce((a, b) => (b.temp > a.temp ? b : a)) : undefined;
    const trough = hours.slice(0, 12).reduce((a, b) => (b.temp < a.temp ? b : a));
    const late = now.getHours() >= 17 || now.getHours() < 5;
    // after dark, the useful thing is tonight's low and what tomorrow brings
    const next = late ? w.days.find((d) => d.date === dayKey(addDays(now, now.getHours() >= 17 ? 1 : 0))) : undefined;
    if (late && next) {
      const night = t0 - trough.temp >= 3 ? `down to ${deg(trough.temp)} overnight` : `around ${deg(t0)} tonight`;
      trend = `${night}, then ${deg(next.max)}${next.max >= 35 ? " and hot" : ""} ${now.getHours() >= 17 ? "tomorrow" : "today"}`;
    } else if (peak && peak.temp >= 35) trend = `hot, ${deg(peak.temp)} by ${at(peak)}`;
    else if (peak && peak.temp - t0 >= 3 && peak !== hours[0]) trend = `warming to ${deg(peak.temp)} by ${at(peak)}`;
    else if (t0 - trough.temp >= 3) trend = `${now.getHours() >= 17 || now.getHours() < 5 ? "down to" : "cooling to"} ${deg(trough.temp)} ${now.getHours() >= 17 || now.getHours() < 5 ? "overnight" : `by ${at(trough)}`}`;
    else trend = `staying around ${deg(t0)}`;
  }

  // showers that arrive with a cool change are part of it
  if (change && rain && changeAt !== undefined) {
    const first = next12.find(rainy);
    if (first && Math.abs(first.at - changeAt) <= HOUR) {
      change = change.replace("cool change around", "cool change with " + wetWord + " around");
      rain = undefined;
    }
  }
  if (change) clauses.push(change);
  if (trend) clauses.push(trend);
  if (rain) clauses.push(rain);
  const text = clauses.slice(0, 2).join(", ");
  return text ? text.charAt(0).toUpperCase() + text.slice(1) + "." : "";
}

/** UV index in words, as the Bureau of Meteorology bands it. */
export function uvWord(uv: number): string {
  const r = Math.round(uv);
  if (r <= 2) return "low";
  if (r <= 5) return "moderate";
  if (r <= 7) return "high";
  if (r <= 10) return "very high";
  return "extreme";
}

export type UvBand = "low" | "moderate" | "high" | "very-high" | "extreme";

/** The Bureau's band for a UV index, as a class name for its colour. */
export function uvBand(uv: number): UvBand {
  return uvWord(uv).replace(" ", "-") as UvBand;
}

/** A day's UV: its peak, and when it's 3 or more, the window when sun protection is recommended. */
export interface SunWindow {
  peak: number;
  /** Epoch ms, to the nearest ten minutes. Absent when the UV stays under 3 or hourly UV is missing. */
  from?: number;
  to?: number;
}

/**
 * SunSmart's sun protection times for a day: from when the UV index first reaches 3 until it last
 * drops below it. The hourly forecast is coarse, so the crossings are found between hours, as
 * ARPANSA's own times are, and rounded to ten minutes.
 */
export function sunProtection(w: Weather, key: string): SunWindow | undefined {
  const hours = w.hours.filter((h) => h.uv !== undefined && dayKey(new Date(h.at)) === key);
  const daily = w.days.find((d) => d.date === key)?.uvMax;
  const peak = Math.max(daily ?? 0, ...hours.map((h) => h.uv!));
  if (daily === undefined && !hours.length) return undefined;
  const out: SunWindow = { peak };
  const first = hours.findIndex((h) => h.uv! >= 3);
  if (first < 0) return out;
  const last = hours.length - 1 - [...hours].reverse().findIndex((h) => h.uv! >= 3);
  const ten = 10 * 60e3;
  // where the forecast's hours start or stop inside the window, that end of it isn't known
  const cross = (a: HourSlot | undefined, b: HourSlot) => {
    if (!a) return undefined;
    const f = (3 - a.uv!) / (b.uv! - a.uv!);
    return Math.round((a.at + Math.min(1, Math.max(0, f)) * (b.at - a.at)) / ten) * ten;
  };
  out.from = cross(hours[first - 1], hours[first]);
  out.to = cross(hours[last + 1], hours[last]);
  return out;
}

/**
 * The window in words for a moment: "Sun protection 9:40am–5:10pm", "Sun protection until 5:10pm"
 * once it's begun, "No sun protection needed" on a low day. Undefined once it's over, or when
 * the forecast doesn't say.
 */
export function sunWindowText(sun: SunWindow, now: number, time: (ms: number) => string): string | undefined {
  if (Math.round(sun.peak) < 3) return "No sun protection needed";
  const { from, to } = sun;
  if (to !== undefined && now >= to) return undefined;
  if (from !== undefined && now < from) return to !== undefined ? `Sun protection ${time(from)}–${time(to)}` : `Sun protection from ${time(from)}`;
  if (to !== undefined) return `Sun protection until ${time(to)}`;
  return from !== undefined ? "Sun protection now" : undefined;
}

/**
 * The UV index at `now`: the forecast's hourly figures, read between the hours, or the reading the
 * forecast came with when it's fresh and the hours don't say. Undefined when neither does.
 */
export function uvNow(w: Weather, now: number): number | undefined {
  const fresh = w.now.uv !== undefined && Math.abs(now - w.fetchedAt) < 30 * 60e3;
  const hours = w.hours.filter((h) => h.uv !== undefined);
  const i = hours.findIndex((h) => h.at > now);
  if (i > 0) {
    const a = hours[i - 1], b = hours[i];
    if (b.at - a.at <= 2 * 3600e3) return Math.max(0, a.uv! + ((b.uv! - a.uv!) * (now - a.at)) / (b.at - a.at));
  }
  if (fresh) return w.now.uv;
  // just before the first hour or just after the last
  const near = hours.find((h) => Math.abs(h.at - now) <= 3600e3);
  return near?.uv;
}
