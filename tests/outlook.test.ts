import { describe, expect, it } from "vitest";
import { dayAhead, outlook, uvWord } from "../src/data/outlook";
import type { HourSlot, Sky, Weather } from "../src/data/weather";

const H = 3600e3;
/** A forecast starting at `start` with one temperature (and optionally a rain chance and sky) per hour. */
function forecast(start: Date, temps: number[], rain: number[] = [], sky: Sky[] = []): Weather {
  const hours: HourSlot[] = temps.map((t, i) => ({ at: start.getTime() + i * H, temp: t, sky: sky[i] ?? (rain[i] >= 50 ? "rain" : "partly"), rainChance: rain[i] ?? 0 }));
  return { fetchedAt: 0, placeName: "Melbourne", lat: -37.8, lon: 145, now: { temp: temps[0], feels: temps[0], sky: "partly", humidity: 60, wind: 10, windDir: 180 }, hours, days: [] };
}
const at = (h: number) => new Date(2026, 11, 9, h, 0);

describe("outlook", () => {
  it("calls a Melbourne cool change", () => {
    const w = forecast(at(13), [31, 32, 33, 32, 24, 22, 21, 20, 19, 19, 18, 18]);
    expect(outlook(w, at(13), "c", "12")).toBe("Cool change around 5pm: 33° down to 20°.");
  });

  it("says when showers start", () => {
    const w = forecast(at(9), [16, 18, 20, 22, 24, 25, 26, 25, 23, 21, 19, 18], [0, 0, 5, 10, 20, 30, 40, 60, 70, 60, 30, 10]);
    expect(outlook(w, at(9), "c", "12")).toBe("Warming to 26° by 3pm, showers likely from 4pm.");
  });

  it("knows rain that has set in for the day", () => {
    const w = forecast(at(8), Array(12).fill(14), Array(12).fill(80));
    expect(outlook(w, at(8), "c", "24")).toBe("Staying around 14°, rain on and off all day.");
  });

  it("warns of heat", () => {
    const w = forecast(at(10), [30, 32, 34, 36, 38, 39, 39, 37, 35, 33, 31, 30]);
    expect(outlook(w, at(10), "c", "24")).toBe("Hot, 39° by 15:00.");
  });

  it("says how cold it gets overnight", () => {
    const w = forecast(at(19), [18, 17, 16, 15, 14, 13, 12, 11, 10, 10, 9, 9]);
    expect(outlook(w, at(19), "c", "24")).toBe("Down to 9° overnight.");
  });

  it("uses the chosen unit", () => {
    const w = forecast(at(19), [18, 17, 16, 15, 14, 13, 12, 11, 10, 10, 9, 9]);
    expect(outlook(w, at(19), "f", "24")).toBe("Down to 48° overnight.");
  });
});

describe("dayAhead", () => {
  it("starts with the part we're in and runs on into tomorrow", () => {
    const w = forecast(at(13), Array.from({ length: 30 }, (_, i) => 20 + Math.sin(i / 4) * 5), Array.from({ length: 30 }, (_, i) => (i > 6 && i < 9 ? 60 : 0)));
    const parts = dayAhead(w, at(13));
    expect(parts.map((p) => p.name)).toEqual(["Afternoon", "Evening", "Overnight", "Morning"]);
    expect(parts.map((p) => p.tomorrow)).toEqual([false, false, false, true]);
    expect(parts[1].rainChance).toBe(60);
    expect(parts[1].sky).toBe("rain");
  });

  it("counts the small hours as overnight", () => {
    const w = forecast(at(2), Array(30).fill(10));
    expect(dayAhead(w, at(2))[0]).toMatchObject({ name: "Overnight", tomorrow: false });
    expect(dayAhead(w, at(2))[1]).toMatchObject({ name: "Morning", tomorrow: false });
  });
});

describe("uvWord", () => {
  it("bands like the weather bureau", () => {
    expect([1, 4, 7, 9, 12].map(uvWord)).toEqual(["low", "moderate", "high", "very high", "extreme"]);
  });
});

describe("outlook, together", () => {
  it("folds showers into the cool change they come with", () => {
    const w = forecast(at(13), [31, 32, 33, 32, 24, 22, 21, 20, 19, 19, 18, 18], [0, 0, 10, 20, 70, 70, 60, 30, 10, 0, 0, 0]);
    expect(outlook(w, at(13), "c", "24")).toBe("Cool change with showers around 17:00: 33° down to 20°.");
  });
});

describe("outlook, after dark", () => {
  const withTomorrow = (w: Weather, max: number): Weather => {
    const t = new Date(w.hours[0].at);
    t.setDate(t.getDate() + 1);
    const date = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;
    return { ...w, days: [{ date, max, min: 12, sky: "clear", rainChance: 0, sunrise: 0, sunset: 0 }] };
  };
  it("looks ahead to tomorrow in the evening", () => {
    const w = withTomorrow(forecast(at(21), Array(12).fill(17)), 31);
    expect(outlook(w, at(21), "c", "24")).toBe("Around 17° tonight, then 31° tomorrow.");
  });
  it("gives the overnight low and a hot tomorrow", () => {
    const w = withTomorrow(forecast(at(19), [24, 22, 20, 19, 18, 17, 16, 16, 15, 15, 15, 15]), 38);
    expect(outlook(w, at(19), "c", "24")).toBe("Down to 15° overnight, then 38° and hot tomorrow.");
  });
});
