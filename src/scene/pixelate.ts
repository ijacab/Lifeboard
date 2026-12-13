/**
 * Turns a picture of the flat into pixel art ("style A"): each block of `factor`×`factor` pixels
 * becomes one, a little more saturated; the colours are cut down to a palette taken from the
 * picture itself (k-means), plus a few that must always survive (the avatars'); and where two
 * colours meet with a clear step in brightness, the darker side gets a soft dark outline.
 *
 * Pure and synchronous: it runs in a worker (pixelWorker.ts) and in the tests.
 */

export interface PixelOptions {
  /** Screen pixels per art pixel, each way. */
  factor: number;
  /** How many colours the palette learns from the picture. */
  colours?: number;
  /** Saturation boost. */
  sat?: number;
  /** How dark the outlines are, 0..1. */
  outline?: number;
  /** Colours added to the palette whatever the picture holds, as #rrggbb. */
  keep?: readonly string[];
  /** Last time's palette: k-means starts from it, so colours don't flicker between pictures. */
  seed?: number[][];
  /** k-means rounds. */
  rounds?: number;
}

export interface PixelResult {
  /** RGBA, `sw`×`sh`. */
  out: Uint8ClampedArray;
  sw: number;
  sh: number;
  /** The learned palette (without the kept colours), for next time's seed. */
  palette: number[][];
}

const STEP = 38;
/** At most this many pixels teach the palette. */
const TRAIN = 40000;

export function pixelate(data: Uint8ClampedArray, w: number, h: number, o: PixelOptions): PixelResult {
  const f = Math.max(1, Math.floor(o.factor));
  const k = o.colours ?? 32;
  const sat = o.sat ?? 1.15;
  const outline = o.outline ?? 0.4;
  const rounds = o.rounds ?? (o.seed ? 4 : 10);
  const sw = Math.floor(w / f);
  const sh = Math.floor(h / f);
  const N = sw * sh;
  const small = new Float32Array(N * 3);
  const alpha = new Uint8Array(N);
  const n = f * f;
  for (let y = 0; y < sh; y++)
    for (let x = 0; x < sw; x++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let dy = 0; dy < f; dy++) {
        let i = ((y * f + dy) * w + x * f) * 4;
        for (let dx = 0; dx < f; dx++, i += 4) {
          const al = data[i + 3];
          r += data[i] * al;
          g += data[i + 1] * al;
          b += data[i + 2] * al;
          a += al;
        }
      }
      const j = y * sw + x;
      alpha[j] = a / n > 127 ? 255 : 0;
      if (!a) continue;
      let R = r / a, G = g / a, B = b / a;
      const m = (R + G + B) / 3;
      R = m + (R - m) * sat;
      G = m + (G - m) * sat;
      B = m + (B - m) * sat;
      small[j * 3] = R < 0 ? 0 : R > 255 ? 255 : R;
      small[j * 3 + 1] = G < 0 ? 0 : G > 255 ? 255 : G;
      small[j * 3 + 2] = B < 0 ? 0 : B > 255 ? 255 : B;
    }

  // the palette: last time's, or k-means++ from a deterministic start
  const opaque: number[] = [];
  for (let i = 0; i < N; i++) if (alpha[i]) opaque.push(i);
  // the palette is learned from an even sample, so a fine picture costs no more to learn from
  const stride = Math.max(1, Math.ceil(opaque.length / TRAIN));
  const train = stride === 1 ? opaque : opaque.filter((_, q) => q % stride === 0);
  let pal: number[][] = o.seed && o.seed.length === k ? o.seed.map((c) => [...c]) : [];
  if (!pal.length && train.length) {
    let s = 7;
    const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    const first = train[0];
    pal.push([small[first * 3], small[first * 3 + 1], small[first * 3 + 2]]);
    const d2 = new Float32Array(train.length).fill(1e12);
    while (pal.length < k) {
      const c = pal[pal.length - 1];
      let sum = 0;
      for (let q = 0; q < train.length; q++) {
        const i = train[q] * 3;
        const dr = small[i] - c[0], dg = small[i + 1] - c[1], db = small[i + 2] - c[2];
        const d = dr * dr + dg * dg + db * db;
        if (d < d2[q]) d2[q] = d;
        sum += d2[q];
      }
      let t = rnd() * sum;
      let pick = train[0];
      for (let q = 0; q < train.length; q++) {
        t -= d2[q];
        if (t <= 0) {
          pick = train[q];
          break;
        }
      }
      pal.push([small[pick * 3], small[pick * 3 + 1], small[pick * 3 + 2]]);
    }
  }
  const idx = new Uint16Array(N);
  const near = (p: number[][], r: number, g: number, b: number) => {
    let best = 0, bd = Infinity;
    for (let c = 0; c < p.length; c++) {
      const q = p[c];
      const dr = r - q[0], dg = g - q[1], db = b - q[2];
      const d = dr * dr * 0.3 + dg * dg * 0.59 + db * db * 0.11;
      if (d < bd) {
        bd = d;
        best = c;
      }
    }
    return best;
  };
  for (let it = 0; it < rounds && pal.length; it++) {
    const acc = pal.map(() => [0, 0, 0, 0]);
    for (const i of train) {
      const c = near(pal, small[i * 3], small[i * 3 + 1], small[i * 3 + 2]);
      const a = acc[c];
      a[0] += small[i * 3];
      a[1] += small[i * 3 + 1];
      a[2] += small[i * 3 + 2];
      a[3]++;
    }
    pal = pal.map((c, i) => (acc[i][3] ? [acc[i][0] / acc[i][3], acc[i][1] / acc[i][3], acc[i][2] / acc[i][3]] : c));
  }
  const learned = pal.map((c) => c.map((v) => Math.round(v * 10) / 10));
  const full = [...pal, ...(o.keep ?? []).map((hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)))];

  const out = new Uint8ClampedArray(N * 4);
  for (const i of opaque) {
    const c = near(full, small[i * 3], small[i * 3 + 1], small[i * 3 + 2]);
    idx[i] = c;
    out[i * 4] = full[c][0];
    out[i * 4 + 1] = full[c][1];
    out[i * 4 + 2] = full[c][2];
    out[i * 4 + 3] = 255;
  }

  // outlines: where two colours meet with a clear step in brightness, darken the darker side
  if (outline > 0) {
    const lum = (i: number) => out[i * 4] * 0.3 + out[i * 4 + 1] * 0.59 + out[i * 4 + 2] * 0.11;
    const dark = new Uint8Array(N);
    for (let y = 0; y < sh; y++)
      for (let x = 0; x < sw; x++) {
        const i = y * sw + x;
        if (!alpha[i]) continue;
        for (const j of [x + 1 < sw ? i + 1 : -1, y + 1 < sh ? i + sw : -1]) {
          if (j < 0 || !alpha[j] || idx[i] === idx[j]) continue;
          const a = lum(i), b = lum(j);
          if (Math.abs(a - b) < STEP) continue;
          dark[a < b ? i : j] = 1;
        }
      }
    for (let i = 0; i < N; i++)
      if (dark[i]) for (let c = 0; c < 3; c++) out[i * 4 + c] = out[i * 4 + c] * (1 - outline) + 30 * outline;
  }
  return { out, sw, sh, palette: learned };
}

/** Screen pixels per art pixel unless Settings says otherwise: fine enough to make out the furniture. */
export const DEFAULT_PIXEL_SIZE = 2;

/** Screen pixels per art pixel for a chosen size: a whole number from 1 (finest) to 4 (chunkiest). */
export function pixelSizeOf(chosen?: number): number {
  return chosen === undefined || !Number.isFinite(chosen) ? DEFAULT_PIXEL_SIZE : Math.max(1, Math.min(4, Math.round(chosen)));
}
