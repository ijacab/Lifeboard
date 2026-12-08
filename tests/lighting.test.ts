import { describe, expect, it } from "vitest";
import { exposeLight, fromLinear, lit, rolloff, toLinear } from "../src/data/color";
import { ambientFor, direct, faceFill, irradiance, LAMP_WARM, type Light } from "../src/scene/lighting";
import { UZ } from "../src/scene/geometry";

const lamp: Light = { at: [2, 2, 3], color: LAMP_WARM, power: 8, kind: "shade" };
const lum = (hex: string) => toLinear(hex).reduce((a, b) => a + b, 0);

describe("linear colour", () => {
  it("round-trips sRGB", () => {
    for (const hex of ["#000000", "#ffffff", "#9db5a0", "#26305a", "#ffc86b"]) expect(fromLinear(toLinear(hex))).toBe(hex);
  });

  it("leaves colours alone in plain daylight", () => {
    for (const hex of ["#e6ddE9".toLowerCase(), "#7a5038", "#ffffff"]) expect(lit(hex, [1, 1, 1])).toBe(hex);
  });

  it("only ever brightens as light grows", () => {
    let prev = -1;
    for (let e = 0; e <= 6; e += 0.25) {
      const v = lum(lit("#c98a9a", [e, e, e]));
      expect(v).toBeGreaterThanOrEqual(prev);
      prev = v;
    }
    expect(rolloff([0.5, 0.2, 0.1])).toEqual([0.5, 0.2, 0.1]);
    expect(exposeLight([0.9, 0.8, 0.7])).toEqual([0.9, 0.8, 0.7]);
  });

  it("keeps a darker colour darker under the same strong light", () => {
    const L: [number, number, number] = [3, 2.1, 1.2];
    expect(lum(lit("#c9bfa8", L))).toBeLessThan(lum(lit("#f2e6c9", L)));
  });
});

describe("lamps", () => {
  it("fall off with distance", () => {
    const near = direct(lamp, [2, 2, 0], [0, 0, 1]);
    const far = direct(lamp, [5, 5, 0], [0, 0, 1]);
    expect(near).toBeGreaterThan(far * 3);
  });

  it("do not light a surface facing away, or the other storey", () => {
    expect(direct(lamp, [2, 2, 4], [0, 0, 1])).toBe(0);
    expect(direct(lamp, [2, 0, 2], [0, -1, 0])).toBe(0);
    expect(direct(lamp, [2, 2, UZ], [0, 0, 1])).toBe(0);
  });

  it("send more light down than up", () => {
    expect(direct(lamp, [2, 2, 1], [0, 0, 1])).toBeGreaterThan(direct({ ...lamp, at: [2, 2, -1] }, [2, 2, 1], [0, 0, -1]));
  });

  it("darken toward night, and warm the light", () => {
    const day = ambientFor("day", "clear");
    const night = ambientFor("night", "clear");
    expect(night[0]).toBeLessThan(day[0] * 0.2);
    const E = irradiance({ ambient: night, lights: [lamp] }, [2, 2, 0], [0, 0, 1]);
    expect(E[0]).toBeGreaterThan(E[2]);
  });
});

describe("faces", () => {
  const env = { ambient: ambientFor("night", "clear"), lights: [lamp] };

  it("give a big floor a gradient that fades from under the lamp", () => {
    const f = faceFill(env, "#a77a55", [[0, 0, 0], [5, 0, 0], [5, 5, 0], [0, 5, 0]]);
    expect(f.gradient).toBeDefined();
    const stops = f.gradient!.stops.map((s) => lum(s.color));
    for (let i = 1; i < stops.length; i++) expect(stops[i]).toBeLessThanOrEqual(stops[i - 1] + 1e-9);
    expect(f.gradient!.cx).toBeCloseTo(2);
    expect(f.gradient!.cy).toBeCloseTo(2);
  });

  it("keep one colour when no lamp reaches", () => {
    const f = faceFill({ ambient: env.ambient, lights: [] }, "#a77a55", [[0, 0, 0], [5, 0, 0], [5, 5, 0], [0, 5, 0]]);
    expect(f.gradient).toBeUndefined();
  });
});
