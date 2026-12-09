import { lit, type RGB } from "../data/color";
import { darkness, type Phase } from "../data/daylight";
import type { Sky } from "../data/weather";
import { planeMatrix, type P3 } from "../iso/projection";
import { UZ } from "./geometry";

/**
 * A small lighting model. Colours are surface albedos; light is linear RGB where [1, 1, 1] is plain
 * daylight. Each surface is lit from where it actually is: sky light everywhere, plus each lamp,
 * falling off with distance and with the angle the surface turns away from it.
 */

export type LightKind = "shade" | "desk" | "omni";

export interface Light {
  at: P3;
  color: RGB;
  power: number;
  /** shade: a lampshade that throws most light down. desk: a tight downward pool. omni: a bare flame or lantern. */
  kind: LightKind;
}

export interface LightEnv {
  ambient: RGB;
  lights: Light[];
  /** On a slow device: only the largest, most visibly lit faces get a gradient. */
  lowPower?: boolean;
}

/** About 2700 K, a household bulb behind a fabric shade. */
export const LAMP_WARM: RGB = [1.0, 0.7, 0.4];
export const FIRE_GLOW: RGB = [1.0, 0.45, 0.15];

const SOFT = 0.25; // softens the light right beside a bulb (the size of the shade)
const BOUNCE = 0.014; // how much of a lamp comes back off the walls as warm fill

const SKY: Record<Phase, RGB> = {
  day: [1, 1, 1],
  golden: [1.0, 0.86, 0.66],
  dawn: [0.9, 0.82, 0.95],
  dusk: [0.72, 0.66, 0.95],
  night: [0.55, 0.65, 1.0],
};
const OVERCAST: RGB = [0.85, 0.9, 1.0];
const GREY: Sky[] = ["cloudy", "fog", "drizzle", "rain", "snow", "storm"];

/** Sky light: its colour from the time of day and the weather, its strength from how dark it is. */
export function ambientFor(phase: Phase, sky: Sky): RGB {
  const strength = Math.max(0.085, 1 - darkness(phase, sky) * 1.15);
  const base = SKY[phase];
  const c = GREY.includes(sky) ? (base.map((v, i) => v + (OVERCAST[i] - v) * 0.5) as RGB) : base;
  return c.map((v) => v * strength) as RGB;
}

/** The ground storey and the upper storey are separated by a floor; light does not pass between them. */
export function storeyOf(p: P3): "ground" | "upper" {
  return p[2] >= UZ - 0.05 ? "upper" : "ground";
}

function norm(n: P3): P3 {
  const l = Math.hypot(n[0], n[1], n[2]) || 1;
  return [n[0] / l, n[1] / l, n[2] / l];
}

/** Direct light from one lamp reaching point p on a surface facing n (scalar, multiply by the lamp's colour). */
export function direct(L: Light, p: P3, n?: P3, sameStorey = storeyOf(p) === storeyOf(L.at)): number {
  if (!sameStorey) return 0;
  const dx = L.at[0] - p[0];
  const dy = L.at[1] - p[1];
  const dz = L.at[2] - p[2];
  const d2 = dx * dx + dy * dy + dz * dz;
  const d = Math.sqrt(d2) || 1e-6;
  let cos = 0.7;
  if (n) {
    const u = norm(n);
    cos = (u[0] * dx + u[1] * dy + u[2] * dz) / d;
    if (cos <= 0) return 0;
  }
  const down = Math.max(0, dz / d);
  const dir = L.kind === "shade" ? 0.35 + 0.65 * down : L.kind === "desk" ? 0.15 + 0.85 * down : 1;
  return (L.power * dir * cos) / (d2 + SOFT);
}

/** Light that has bounced around the room: soft, warm, and without direction. */
export function bounce(L: Light, p: P3): number {
  if (storeyOf(p) !== storeyOf(L.at)) return 0;
  const d2 = (L.at[0] - p[0]) ** 2 + (L.at[1] - p[1]) ** 2 + (L.at[2] - p[2]) ** 2;
  return (L.power * BOUNCE) / (1 + d2 / 16);
}

/** All light arriving at p. `skipDirect` leaves one lamp's direct light out (a gradient adds it back). */
export function irradiance(env: LightEnv, p: P3, n?: P3, skipDirect?: Light): RGB {
  const out: RGB = [env.ambient[0], env.ambient[1], env.ambient[2]];
  for (const L of env.lights) {
    const k = (L === skipDirect ? 0 : direct(L, p, n)) + bounce(L, p);
    out[0] += L.color[0] * k;
    out[1] += L.color[1] * k;
    out[2] += L.color[2] * k;
  }
  return out;
}

/* ---------- faces ---------- */

const AXES = ["x", "y", "z"] as const;
type Axis = (typeof AXES)[number];

export interface GradientSpec {
  cx: number;
  cy: number;
  r: number;
  transform: string;
  stops: { offset: number; color: string }[];
}

export interface FaceFill {
  fill: string;
  gradient?: GradientSpec;
}

/** Plane-local coordinates, matching planeMatrix() in iso/projection.ts. */
function local(axis: Axis, p: P3): [number, number] {
  if (axis === "z") return [p[0], p[1]];
  if (axis === "y") return [p[0], -p[2]];
  return [-p[1], -p[2]];
}

const STOPS = [0, 0.07, 0.16, 0.28, 0.42, 0.6, 0.8, 1];

/**
 * How to fill a flat face. Every face the viewer sees faces +x, +y or +z. On such a plane a point
 * light falls off evenly around the spot nearest the lamp, so a large face gets an in-plane radial
 * gradient centred there, sampled from the real falloff. Small or evenly lit faces get one colour.
 */
export function faceFill(env: LightEnv, hex: string, pts: P3[]): FaceFill {
  const c: P3 = [0, 1, 2].map((i) => pts.reduce((s, p) => s + p[i], 0) / pts.length) as unknown as P3;
  const ai = [0, 1, 2].find((i) => pts.every((p) => Math.abs(p[i] - pts[0][i]) < 1e-6));
  if (ai === undefined) return { fill: lit(hex, irradiance(env, c)) };
  const axis = AXES[ai];
  const n: P3 = [ai === 0 ? 1 : 0, ai === 1 ? 1 : 0, ai === 2 ? 1 : 0];
  const full = irradiance(env, c, n);
  const flat = { fill: lit(hex, full) };

  // The lamp that matters most to this face.
  const storey = storeyOf(c);
  let primary: Light | undefined;
  let best = 0;
  for (const L of env.lights) {
    if (storeyOf(L.at) !== storey) continue;
    const h = L.at[ai] - pts[0][ai];
    if (h <= 0.05) continue;
    const foot = [...L.at] as [number, number, number];
    foot[ai] = pts[0][ai];
    const k = Math.max(direct(L, c, n, true), direct(L, foot, n, true));
    if (k > best) {
      best = k;
      primary = L;
    }
  }
  if (!primary || best < 0.02) return flat;

  // Slivers and small parts (rails, lids, edges) show no falloff across themselves.
  const loc = pts.map((p) => local(axis, p));
  let area = 0;
  for (let i = 0; i < loc.length; i++) {
    const [ax, ay] = loc[i];
    const [bx, by] = loc[(i + 1) % loc.length];
    area += ax * by - bx * ay;
  }
  if (Math.abs(area) / 2 < (env.lowPower ? 0.5 : 0.12)) return flat;

  const L = primary;
  const plane = pts[0][ai];
  const h = L.at[ai] - plane;
  const foot = [...L.at] as [number, number, number];
  foot[ai] = plane;
  // On a wall the brightest spot sits a little below the lamp, since the shade sends light down.
  if (ai !== 2 && L.kind !== "omni") foot[2] -= 0.25 * h;
  const f2 = local(axis, foot);
  const R = Math.max(...pts.map((p) => Math.hypot(local(axis, p)[0] - f2[0], local(axis, p)[1] - f2[1])));
  if (R < (env.lowPower ? 1.2 : 0.6)) return flat; // too small for the falloff across it to show

  // Sample outward from the bright spot: across the floor toward the face's middle, sideways on a wall.
  let u: P3;
  if (ai === 2) {
    const dx = c[0] - foot[0];
    const dy = c[1] - foot[1];
    const l = Math.hypot(dx, dy);
    u = l > 1e-3 ? [dx / l, dy / l, 0] : [1, 0, 0];
  } else u = ai === 0 ? [0, -1, 0] : [1, 0, 0];

  const base = irradiance(env, c, n, L);
  const at = (t: number): string => {
    const p: P3 = [foot[0] + u[0] * t * R, foot[1] + u[1] * t * R, foot[2] + u[2] * t * R];
    const k = direct(L, p, n, true);
    return lit(hex, [base[0] + L.color[0] * k, base[1] + L.color[1] * k, base[2] + L.color[2] * k]);
  };
  const stops = STOPS.map((t) => ({ offset: t, color: at(t) }));
  // Only worth a gradient if the change is visible across the part of the face that exists.
  const near = Math.min(...pts.map((p) => Math.hypot(local(axis, p)[0] - f2[0], local(axis, p)[1] - f2[1])));
  const sum = (hexc: string) => {
    const v = hexc.slice(1).match(/../g)!.map((x) => parseInt(x, 16));
    return v[0] + v[1] + v[2];
  };
  if (Math.abs(sum(at(Math.min(1, near / R))) - sum(stops[stops.length - 1].color)) < (env.lowPower ? 40 : 18)) return flat;

  const origin: P3 = [ai === 0 ? plane : 0, ai === 1 ? plane : 0, ai === 2 ? plane : 0];
  return { fill: flat.fill, gradient: { cx: f2[0], cy: f2[1], r: R, transform: planeMatrix(axis, origin), stops } };
}

/* ---------- the context primitives read ---------- */

export interface Lighting {
  /** The colour at this lighting's anchor point: what older call sites without a position get. */
  tint: (hex: string) => string;
  /** The colour of a surface at p, facing n (or facing roughly toward the viewer when n is omitted). */
  at: (p: P3, n?: P3) => (hex: string) => string;
  face: (hex: string, pts: P3[]) => FaceFill;
  /** The same light, anchored somewhere else. */
  anchored: (p: P3, n?: P3) => Lighting;
  env: LightEnv | null;
}

const identity = (hex: string) => hex;

export const UNLIT: Lighting = {
  tint: identity,
  at: () => identity,
  face: (hex) => ({ fill: hex }),
  anchored: () => UNLIT,
  env: null,
};

export function makeLighting(env: LightEnv, anchor: P3, n?: P3): Lighting {
  const at = (p: P3, nn?: P3) => {
    const E = irradiance(env, p, nn);
    return (hex: string) => lit(hex, E);
  };
  return {
    tint: at(anchor, n),
    at,
    face: (hex, pts) => faceFill(env, hex, pts),
    anchored: (p, nn) => makeLighting(env, p, nn),
    env,
  };
}
