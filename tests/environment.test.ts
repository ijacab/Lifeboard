import { describe, expect, it } from "vitest";
import { darkness, lampsAuto, phaseAt } from "../src/data/daylight";
import { ambience, readOverrides } from "../src/data/environment";
import { localToEpoch, parseForecast, wmoToSky, toUnit, compass } from "../src/data/weather";
import { catSpot } from "../src/scene/catSpot";
import { buildGlance, loadLevel } from "../src/scene/glance";
import { initialState } from "../src/data/reducer";

const H = 60 * 60 * 1000;

describe("daylight", () => {
  const rise = Date.UTC(2026, 11, 8, 7);
  const set = Date.UTC(2026, 11, 8, 18);
  it("walks through the phases", () => {
    expect(phaseAt(rise - 2 * H, rise, set)).toBe("night");
    expect(phaseAt(rise, rise, set)).toBe("dawn");
    expect(phaseAt(rise + 4 * H, rise, set)).toBe("day");
    expect(phaseAt(set - H, rise, set)).toBe("golden");
    expect(phaseAt(set, rise, set)).toBe("dusk");
    expect(phaseAt(set + 2 * H, rise, set)).toBe("night");
  });

  it("turns lamps on in the dark and on wet days", () => {
    expect(lampsAuto("day", "clear")).toBe(false);
    expect(lampsAuto("day", "rain")).toBe(true);
    expect(lampsAuto("night", "clear")).toBe(true);
    expect(darkness("night", "storm")).toBeLessThanOrEqual(0.9);
  });
});

describe("weather parsing", () => {
  it("maps WMO codes", () => {
    expect(wmoToSky(0)).toBe("clear");
    expect(wmoToSky(45)).toBe("fog");
    expect(wmoToSky(63)).toBe("rain");
    expect(wmoToSky(81)).toBe("rain");
    expect(wmoToSky(73)).toBe("snow");
    expect(wmoToSky(96)).toBe("storm");
  });

  it("converts local times with the offset", () => {
    expect(localToEpoch("2026-12-08T10:00", 3600)).toBe(Date.UTC(2026, 11, 8, 9));
  });

  it("reads a forecast", () => {
    const json = {
      timezone: "Europe/Isle_of_Man",
      utc_offset_seconds: 0,
      current: { temperature_2m: 6, apparent_temperature: 3, relative_humidity_2m: 80, weather_code: 61, wind_speed_10m: 20, wind_direction_10m: 270 },
      hourly: { time: ["2026-12-08T09:00", "2026-12-08T10:00"], temperature_2m: [5, 6], weather_code: [3, 61], precipitation_probability: [10, null] },
      daily: {
        time: ["2026-12-08"],
        weather_code: [61],
        temperature_2m_max: [8],
        temperature_2m_min: [2],
        sunrise: ["2026-12-08T08:20"],
        sunset: ["2026-12-08T15:50"],
        precipitation_probability_max: [70],
      },
    };
    const w = parseForecast(json, 54.2, -4.5, undefined, Date.UTC(2026, 11, 8, 9, 30));
    expect(w.placeName).toBe("Isle of Man");
    expect(w.now.sky).toBe("rain");
    expect(w.hours).toHaveLength(2);
    expect(w.hours[1].rainChance).toBe(0);
    expect(w.days[0].sunset).toBe(Date.UTC(2026, 11, 8, 15, 50));
  });

  it("converts units and directions", () => {
    expect(toUnit(0, "f")).toBe(32);
    expect(toUnit(21.4, "c")).toBe(21);
    expect(compass(270)).toBe("west");
    expect(compass(-45)).toBe("north-west");
  });
});

describe("overrides and the cat", () => {
  it("only accepts known skies and well-formed times", () => {
    expect(readOverrides("?weather=snow&time=21:30")).toEqual({ sky: "snow", time: "21:30" });
    expect(readOverrides("?weather=lava&time=9pm")).toEqual({ sky: undefined, time: undefined });
    expect(readOverrides("?day=2026-12-13").day).toBe("2026-12-13");
    expect(readOverrides("?day=sunday").day).toBeUndefined();
    const sunday = ambience(new Date(2026, 11, 9, 8), undefined, { day: "2026-12-13", time: "18:30" }).now;
    expect([sunday.getDay(), sunday.getHours()]).toEqual([0, 18]);
  });

  it("sends the cat to the sofa in the evening and the rain, and to bed late at night", () => {
    const now = new Date(2026, 11, 8, 12);
    expect(catSpot(ambience(now, undefined, { time: "20:30", sky: "clear" })).room).toBe("hearth");
    expect(catSpot(ambience(now, undefined, { time: "23:00", sky: "clear" })).room).toBe("bedroom");
    expect(catSpot(ambience(now, undefined, { time: "03:00", sky: "rain" })).room).toBe("bedroom");
    expect(catSpot(ambience(now, undefined, { time: "13:00", sky: "rain" })).room).toBe("hearth");
    expect(catSpot(ambience(now, undefined, { time: "08:00", sky: "clear" })).room).toBe("kitchen");
  });

  it("keeps the cat on what the flat has: the mattress before the bed, a cushion before the sofa", () => {
    const now = new Date(2026, 11, 8, 12);
    // every room built, nothing in them
    const R = { "room-bedroom": 1, "room-kitchen": 1, "room-hearth": 1, "room-attic": 1 };
    const late = ambience(now, undefined, { time: "23:00", sky: "clear" });
    const evening = ambience(now, undefined, { time: "20:30", sky: "clear" });
    expect(catSpot(late, R).at[2]).toBeLessThan(catSpot(late).at[2]);
    expect(catSpot(late, R).room).toBe("bedroom");
    expect(catSpot(evening, R).at[2]).toBeLessThan(0.3);
    expect(catSpot(evening, { ...R, sofa: 1 })).toEqual(catSpot(evening));
    // the dining bench is the dining set's second step
    const morning = ambience(now, undefined, { time: "08:00", sky: "clear" });
    expect(catSpot(morning, { ...R, dining: 1 }).at[2]).toBeLessThan(0.1);
    expect(catSpot(morning, { ...R, dining: 2 })).toEqual(catSpot(morning));
  });

  it("keeps the cat in rooms that are built: bedtime on the study's mattress before there's a bedroom", () => {
    const now = new Date(2026, 11, 8, 12);
    for (const time of ["03:00", "08:00", "13:00", "17:30", "20:30", "23:00"])
      for (const sky of ["clear", "rain"] as const) expect(catSpot(ambience(now, undefined, { time, sky }), {}).room).toBe("study");
    const late = catSpot(ambience(now, undefined, { time: "23:00", sky: "clear" }), {});
    expect(late.pose).toBe("sleep");
    expect(late.at[2]).toBeGreaterThan(catSpot(ambience(now, undefined, { time: "13:00", sky: "clear" }), {}).at[2]);
    expect(catSpot(ambience(now, undefined, { time: "08:00", sky: "clear" }), { "room-kitchen": 1 }).room).toBe("kitchen");
  });

  it("turns how much is waiting into clutter levels", () => {
    expect([0, 1, 2, 3, 5, 6, 9, 10, 30].map(loadLevel)).toEqual([0, 1, 1, 2, 2, 3, 3, 4, 4]);
  });

  it("builds the glance", () => {
    const amb = ambience(new Date(2026, 11, 8, 14, 5), undefined, {});
    const state = {
      ...initialState,
      tasks: [
        { id: "a", title: "a", done: false, createdAt: 1 },
        { id: "b", title: "b", done: true, createdAt: 1 },
      ],
      events: [{ id: "e", title: "Dentist", date: "2026-12-08", start: "15:30" }],
    };
    const g = buildGlance(state, amb);
    expect(g.openTasks).toBe(1);
    expect(g.nextEvent).toEqual({ when: "Today · 15:30", title: "Dentist" });
    expect(g.clock).toEqual({ h: 14, m: 5 });
    expect(g.temp).toBeUndefined();
    expect(g.later).toEqual([]);
  });

  it("lists the two plans after the next, within a week", () => {
    const amb = ambience(new Date(2026, 11, 8, 14, 5), undefined, {});
    const state = {
      ...initialState,
      events: [
        { id: "far", title: "Holiday", date: "2026-12-20" },
        { id: "b", title: "Dinner", date: "2026-12-08", start: "19:30" },
        { id: "gone", title: "Coffee", date: "2026-12-08", start: "09:00" },
        { id: "a", title: "Dentist", date: "2026-12-08", start: "15:30" },
        { id: "c", title: "Team meeting", date: "2026-12-09", start: "14:00" },
        { id: "d", title: "Gym", date: "2026-12-10", start: "07:00" },
      ],
    };
    const g = buildGlance(state, amb);
    expect(g.nextEvent?.title).toBe("Dentist");
    expect(g.later).toEqual([
      { when: "Today · 19:30", title: "Dinner" },
      { when: "Tomorrow · 14:00", title: "Team meeting" },
    ]);
    const lone = buildGlance({ ...state, events: [state.events[3], state.events[0]] }, amb);
    // a fortnight off isn't "later" on a glance
    expect(lone.later).toEqual([]);
  });
});
