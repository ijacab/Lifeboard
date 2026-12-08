export type RGB = [number, number, number];

function parse(hex: string): [number, number, number] {
  let h = hex.replace("#", "");
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number];
}

function toHex(rgb: number[]): string {
  return "#" + rgb.map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, "0")).join("");
}

/** Linear blend of two hex colors. t = 0 gives a, t = 1 gives b. */
export function mix(a: string, b: string, t: number): string {
  const A = parse(a);
  const B = parse(b);
  return toHex(A.map((v, i) => v + (B[i] - v) * t));
}

export function shade(hex: string, amount: number): string {
  return amount >= 0 ? mix(hex, "#ffffff", amount) : mix(hex, "#1a1424", -amount);
}

/* ---------- light, in linear colour ---------- */

function srgbToLinear(v: number): number {
  const c = v / 255;
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

function linearToSrgb(v: number): number {
  const c = v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055;
  return c * 255;
}

export function toLinear(hex: string): RGB {
  return parse(hex).map(srgbToLinear) as RGB;
}

export function fromLinear(rgb: RGB): string {
  return toHex(rgb.map((v) => linearToSrgb(Math.max(0, v))));
}

/**
 * Highlights past full brightness spill into the other channels and run toward white,
 * the way a photo of a lamp-lit wall does, instead of clipping into a flat colour.
 * Below 1 nothing changes, so a surface in plain daylight keeps its own colour.
 */
export function rolloff(c: RGB): RGB {
  const over = c.reduce((s, v) => s + Math.max(0, v - 1), 0);
  const spill = over * 0.35;
  return c.map((v) => Math.min(1, Math.min(v, 1) + spill)) as RGB;
}

/**
 * Strong light is compressed before it reaches a surface, keeping its hue, so a lamp's hot spot
 * brightens smoothly toward a limit instead of blowing out. Up to 1 (daylight) nothing changes,
 * and a darker colour always stays darker than a lighter one beside it under the same light.
 */
export function exposeLight(light: RGB): RGB {
  const m = Math.max(light[0], light[1], light[2]);
  if (m <= 1) return light;
  const over = m - 1;
  const k = (1 + over / (1 + over / 0.7)) / m;
  return [light[0] * k, light[1] * k, light[2] * k];
}

const cache = new Map<string, string>();

/** A surface colour (its albedo) under a given light. A light of [1, 1, 1] returns the colour unchanged. */
export function lit(hex: string, light: RGB): string {
  const key = `${hex}|${light[0].toFixed(3)}|${light[1].toFixed(3)}|${light[2].toFixed(3)}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const a = toLinear(hex);
  light = exposeLight(light);
  const out = fromLinear(rolloff([a[0] * light[0], a[1] * light[1], a[2] * light[2]]));
  if (cache.size > 40000) cache.clear();
  cache.set(key, out);
  return out;
}
