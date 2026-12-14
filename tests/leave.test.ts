import { describe, expect, it } from "vitest";
import { leaveFor, nextTimedToday, plainTitle, travelFromTitle } from "../src/data/leave";
import { parseCommand } from "../src/data/commands";
import type { CalEvent } from "../src/data/types";
import type { Weather } from "../src/data/weather";

const H = 3600e3;
const D = (h: number, m = 0) => new Date(2026, 11, 14, h, m);
const ev = (o: Partial<CalEvent> = {}): CalEvent => ({ id: "e", title: "Dentist", date: "2026-12-14", start: "15:00", ...o });
const s24 = { clock: "24" as const };
const s12 = { clock: "12" as const };

/** Hourly forecast for the day from 08:00, 12 hours, with chosen rain, temperature and UV. */
function wx(o: { rain?: number; temp?: number; uv?: number } = {}): Weather {
  const hours = Array.from({ length: 12 }, (_, i) => ({
    at: D(8).getTime() + i * H,
    temp: o.temp ?? 22,
    sky: "partly" as const,
    rainChance: o.rain ?? 0,
    uv: o.uv ?? 0,
  }));
  return { fetchedAt: 0, placeName: "M", lat: 0, lon: 0, now: { temp: 20, feels: 20, sky: "partly", humidity: 50, wind: 5, windDir: 0 }, hours, days: [] };
}

describe("leave by: when", () => {
  it("leaves 30 minutes before by default", () => {
    const n = leaveFor(ev(), undefined, D(13), s24)!;
    expect(n.leaveAt).toBe(D(14, 30).getTime());
    expect(n.text).toBe("Leave by 14:30 for Dentist");
    expect(n.stage).toBe("ahead");
  });
  it("uses the household's time to get there", () => {
    expect(leaveFor(ev(), undefined, D(13), { clock: "24", travel: 45 })!.text).toBe("Leave by 14:15 for Dentist");
  });
  it("lets the title or the event override it", () => {
    expect(leaveFor(ev({ title: "Dentist (20 min)" }), undefined, D(13), s24)!.text).toBe("Leave by 14:40 for Dentist");
    expect(leaveFor(ev({ travel: 10 }), undefined, D(13), { clock: "24", travel: 60 })!.text).toBe("Leave by 14:50 for Dentist");
  });
  it("says nothing for an event more than four hours off, all day, another day or already started", () => {
    expect(leaveFor(ev(), undefined, D(10, 30), s24)).toBeUndefined();
    expect(leaveFor(ev({ start: undefined }), undefined, D(13), s24)).toBeUndefined();
    expect(leaveFor(ev({ date: "2026-12-15" }), undefined, D(13), s24)).toBeUndefined();
    expect(leaveFor(ev(), undefined, D(15, 5), s24)).toBeUndefined();
  });
  it("includes an event exactly four hours away", () => {
    expect(leaveFor(ev(), undefined, D(11), s24)).toBeDefined();
  });
});

describe("leave by: stages", () => {
  it("turns into a heads-up ten minutes before leaving", () => {
    expect(leaveFor(ev(), undefined, D(14, 19), s24)!.stage).toBe("ahead");
    const n = leaveFor(ev(), undefined, D(14, 20), s24)!;
    expect(n.stage).toBe("soon");
    expect(n.text).toBe("Time to go: Dentist at 15:00");
  });
  it("says leave now once the time has passed, until it starts", () => {
    const n = leaveFor(ev(), undefined, D(14, 40), s24)!;
    expect(n.stage).toBe("go");
    expect(n.text).toBe("Leave now for Dentist");
    expect(leaveFor(ev(), undefined, D(15, 0), s24)).toBeUndefined();
  });
});

describe("leave by: what to take", () => {
  const now = D(13);
  it("takes an umbrella at 40% or more while out", () => {
    expect(leaveFor(ev(), wx({ rain: 40 }), now, s24)!.take).toEqual(["an umbrella"]);
    expect(leaveFor(ev(), wx({ rain: 39 }), now, s24)!.take).toEqual([]);
  });
  it("only counts rain in the hours out", () => {
    const w = wx();
    // rain at 20:00 is long after the visit; rain at 15:00 is during it
    w.hours[12 - 1].rainChance = 90;
    expect(leaveFor(ev(), w, now, s24)!.take).toEqual([]);
    w.hours[7].rainChance = 90;
    expect(leaveFor(ev(), w, now, s24)!.take).toEqual(["an umbrella"]);
  });
  it("includes the hour after the event ends", () => {
    const w = wx();
    w.hours[8].rainChance = 80; // 16:00 to 17:00
    expect(leaveFor(ev({ end: "15:30" }), w, now, s24)!.take).toEqual(["an umbrella"]);
    expect(leaveFor(ev({ end: "15:30" }), wx(), now, s24)!.take).toEqual([]);
  });
  it("takes sunscreen and a hat when the UV is 3 or more", () => {
    const n = leaveFor(ev(), wx({ uv: 6 }), now, s24)!;
    expect(n.take).toEqual(["sunscreen", "a hat"]);
    expect(n.text).toBe("Leave by 14:30 for Dentist · take sunscreen and a hat");
    expect(leaveFor(ev(), wx({ uv: 2 }), now, s24)!.take).toEqual([]);
  });
  it("takes a jacket below 14 degrees", () => {
    expect(leaveFor(ev(), wx({ temp: 13 }), now, s24)!.take).toEqual(["a jacket"]);
    expect(leaveFor(ev(), wx({ temp: 14 }), now, s24)!.take).toEqual([]);
  });
  it("lists everything in a sentence", () => {
    expect(leaveFor(ev(), wx({ rain: 70, temp: 10, uv: 4 }), now, s24)!.text).toBe(
      "Leave by 14:30 for Dentist · take an umbrella, sunscreen, a hat and a jacket",
    );
  });
  it("gives no advice without a forecast, or one that doesn't reach the time", () => {
    expect(leaveFor(ev(), undefined, now, s24)!.text).toBe("Leave by 14:30 for Dentist");
    const old = wx({ rain: 90 });
    old.hours = old.hours.map((h) => ({ ...h, at: h.at - 24 * H }));
    expect(leaveFor(ev(), old, now, s24)!.take).toEqual([]);
  });
  it("still says to take things when it's time to leave", () => {
    expect(leaveFor(ev(), wx({ rain: 90 }), D(14, 40), s24)!.text).toBe("Leave now for Dentist · take an umbrella");
  });
});

describe("leave by: wording", () => {
  it("follows the clock setting", () => {
    expect(leaveFor(ev(), undefined, D(13), s12)!.text).toBe("Leave by 2:30pm for Dentist");
    expect(leaveFor(ev(), undefined, D(14, 25), s12)!.text).toBe("Time to go: Dentist at 3pm");
  });
});

describe("travel notes", () => {
  it("reads and hides a note in the title", () => {
    expect(travelFromTitle("Dentist (20 min)")).toBe(20);
    expect(travelFromTitle("Dentist (5 minutes)")).toBe(5);
    expect(travelFromTitle("Dentist")).toBeUndefined();
    expect(plainTitle("Dentist (20 min)")).toBe("Dentist");
  });
  it("picks the soonest timed plan still to start today", () => {
    const list = [ev({ id: "a", start: "09:00" }), ev({ id: "b", start: "18:00" }), ev({ id: "c", start: "16:00" }), ev({ id: "d", start: undefined })];
    expect(nextTimedToday(list, D(13))!.id).toBe("c");
    expect(nextTimedToday(list, D(19))).toBeUndefined();
  });
});

describe("saying how far away", () => {
  const now = new Date(2026, 11, 9, 10, 0);
  it("keeps the travel time out of the title", () => {
    expect(parseCommand("dentist at 3, 20 minutes away", now)).toEqual({ kind: "event", title: "Dentist", date: "2026-12-09", start: "15:00", travel: 20 });
    expect(parseCommand("Dentist tomorrow at 3pm, 15 min away", now)).toMatchObject({ kind: "event", title: "Dentist", date: "2026-12-10", start: "15:00", travel: 15 });
  });
  it("is unchanged without it", () => {
    expect(parseCommand("dentist at 3", now)).toEqual({ kind: "event", title: "Dentist", date: "2026-12-09", start: "15:00" });
  });
});
