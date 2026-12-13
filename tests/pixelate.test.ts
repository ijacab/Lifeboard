import { describe, expect, it } from "vitest";
import { DEFAULT_PIXEL_SIZE, pixelate, pixelSizeOf } from "../src/scene/pixelate";
import { follow, shownRegion } from "../src/scene/usePixelArt";

/** A w×h picture from a function giving each pixel's [r,g,b,a]. */
function picture(w: number, h: number, at: (x: number, y: number) => number[]) {
  const d = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) d.set(at(x, y), (y * w + x) * 4);
  return d;
}

const colours = (out: Uint8ClampedArray) => {
  const s = new Set<string>();
  for (let i = 0; i < out.length; i += 4) if (out[i + 3]) s.add(`${out[i]},${out[i + 1]},${out[i + 2]}`);
  return s;
};

describe("pixelate", () => {
  const w = 64, h = 48;
  const gradient = picture(w, h, (x, y) => [x * 4, y * 5, 255 - x * 3, 255]);

  it("makes one art pixel of each block", () => {
    const r = pixelate(gradient, w, h, { factor: 4 });
    expect([r.sw, r.sh]).toEqual([16, 12]);
    expect(r.out.length).toBe(16 * 12 * 4);
  });

  it("keeps to the palette, plus the colours it must keep", () => {
    const r = pixelate(gradient, w, h, { factor: 2, colours: 8, outline: 0, keep: ["#ff00ff"] });
    expect(r.palette).toHaveLength(8);
    expect(colours(r.out).size).toBeLessThanOrEqual(9);
  });

  it("keeps a small colour the palette alone would lose", () => {
    // dark and light halves, and one magenta art pixel in the middle
    const pic = picture(w, h, (x, y) =>
      x >= 30 && x < 32 && y >= 20 && y < 22 ? [255, 0, 255, 255] : x < w / 2 ? [30, 30, 30, 255] : [230, 230, 230, 255],
    );
    const without = pixelate(pic, w, h, { factor: 2, colours: 2, outline: 0 });
    const kept = pixelate(pic, w, h, { factor: 2, colours: 2, outline: 0, keep: ["#ff00ff"] });
    expect(colours(without.out).has("255,0,255")).toBe(false);
    expect(colours(kept.out).has("255,0,255")).toBe(true);
  });

  it("gives the same picture for the same input", () => {
    const a = pixelate(gradient, w, h, { factor: 2 });
    const b = pixelate(gradient, w, h, { factor: 2 });
    expect(Array.from(a.out)).toEqual(Array.from(b.out));
    // and starting from last time's palette changes nothing when the picture hasn't changed
    const c = pixelate(gradient, w, h, { factor: 2, seed: a.palette });
    expect(c.palette.length).toBe(a.palette.length);
  });

  it("darkens the darker side where two colours meet", () => {
    // left half dark blue, right half pale yellow
    const pic = picture(w, h, (x) => (x < w / 2 ? [40, 60, 140, 255] : [250, 240, 180, 255]));
    const plain = pixelate(pic, w, h, { factor: 2, colours: 2, outline: 0 });
    const lined = pixelate(pic, w, h, { factor: 2, colours: 2, outline: 0.4 });
    const px = (r: typeof plain, x: number, y: number) => Array.from(r.out.slice((y * r.sw + x) * 4, (y * r.sw + x) * 4 + 3));
    const edge = plain.sw / 2 - 1;
    expect(px(lined, edge, 5)[2]).toBeLessThan(px(plain, edge, 5)[2]); // the dark side's edge, darker
    expect(px(lined, edge + 1, 5)).toEqual(px(plain, edge + 1, 5)); // the pale side, untouched
    expect(px(lined, 2, 5)).toEqual(px(plain, 2, 5)); // away from the edge, untouched
  });

  it("leaves see-through parts see-through", () => {
    const pic = picture(w, h, (x) => (x < w / 2 ? [0, 0, 0, 0] : [200, 100, 50, 255]));
    const r = pixelate(pic, w, h, { factor: 4 });
    expect(r.out[3]).toBe(0);
    expect(r.out[(r.sw - 1) * 4 + 3]).toBe(255);
  });

  it("uses the chosen pixel size, a whole number from 1 to 4, or 2", () => {
    expect(pixelSizeOf()).toBe(DEFAULT_PIXEL_SIZE);
    expect(DEFAULT_PIXEL_SIZE).toBe(2);
    expect(pixelSizeOf(3)).toBe(3);
    expect(pixelSizeOf(0)).toBe(1);
    expect(pixelSizeOf(9)).toBe(4);
    expect(pixelSizeOf(2.4)).toBe(2);
    expect(pixelSizeOf(NaN)).toBe(2);
  });
});

describe("pixel layer placement", () => {
  it("finds what a meet-scaled SVG shows", () => {
    // a 100×50 view in a 400×400 box: scaled ×4, with 37.5 view units above and below
    const r = shownRegion({ x: 0, y: 0, w: 100, h: 50 }, 400, 400);
    expect(r).toEqual({ x: 0, y: -25, w: 100, h: 100, s: 4 });
  });

  it("leaves a snapshot alone while the camera stays put", () => {
    const r = shownRegion({ x: 10, y: 20, w: 100, h: 50 }, 400, 200);
    expect(follow(r, r)).toBe("translate(0px, 0px) scale(1)");
  });

  it("moves and scales a snapshot to follow the camera", () => {
    const from = shownRegion({ x: 0, y: 0, w: 100, h: 100 }, 400, 400); // ×4
    const to = shownRegion({ x: 25, y: 25, w: 50, h: 50 }, 400, 400); // zoomed in ×8
    // the snapshot's corner (0,0) is now 25 units up-left of the view, at ×8: -200px; and twice as big
    expect(follow(from, to)).toBe("translate(-200px, -200px) scale(2)");
  });
});
