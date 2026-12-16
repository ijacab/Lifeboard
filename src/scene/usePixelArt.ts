/**
 * The flat as pixel art. The scene is still drawn as SVG, as always (so every tap area, the camera
 * and the text work as they did), but its picture is hidden and shown instead through a canvas:
 * a snapshot of the SVG at screen size, turned into pixel art in a worker (pixelate.ts) and scaled
 * back up with hard edges. Text stays as live SVG on top, so the clock and notes stay readable, and so does anything marked
 * `.pixel-live` (a moment's animation: it would be missed between snapshots).
 *
 * A new snapshot is taken when what's drawn changes (about once a minute) and when the camera
 * settles; while it glides, the last ones are moved and scaled to follow (see usePixelArt). If anything about it fails
 * the flat simply stays smooth.
 */
import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import type { Rect } from "../iso/projection";
import { pixelSizeOf, type PixelOptions, type PixelResult } from "./pixelate";
import { TOPS, SKINS, HAIRS } from "../data/look";

/** Kept in every palette: the avatars' colours (so a small one keeps its clothes) and their ink. */
const KEEP = [...TOPS.slice(0, 4), ...SKINS.slice(1, 4), HAIRS[0], "#2C2433", "#E58FA3"];

/** What the SVG shows of `view` in a box this size, as preserveAspectRatio="xMidYMid meet" lays it out. */
export function shownRegion(view: Rect, w: number, h: number): Rect & { s: number } {
  const s = Math.min(w / view.w, h / view.h);
  const rw = w / s, rh = h / s;
  return { x: view.x - (rw - view.w) / 2, y: view.y - (rh - view.h) / 2, w: rw, h: rh, s };
}

/** Moves and scales a snapshot of `from` so it lines up with the scene now showing `to`. */
export function follow(from: Rect & { s: number }, to: Rect & { s: number }): string {
  const k = to.s;
  return `translate(${(from.x - to.x) * k}px, ${(from.y - to.y) * k}px) scale(${k / from.s})`;
}

/** Styles that draw the scene, gathered from the page's style sheets (the picture can't see them). */
function sceneCss(root: SVGSVGElement): string {
  const out: string[] = [];
  for (const sheet of Array.from(document.styleSheets)) {
    let rules: CSSRuleList;
    try {
      rules = sheet.cssRules;
    } catch {
      continue;
    }
    for (const rule of Array.from(rules)) {
      if (!(rule instanceof CSSStyleRule)) continue;
      const sel = rule.selectorText;
      if (/:hover|:focus|:active|\.hit|lamp-hit|cat-hit|is-pixel|neighbour-hit|pixel-live/.test(sel)) continue;
      try {
        if (root.matches(sel) || root.querySelector(sel)) out.push(rule.cssText);
      } catch {
        // a selector this browser can't test: leave it out
      }
    }
  }
  const vars: string[] = [];
  const cs = getComputedStyle(document.documentElement);
  for (let i = 0; i < cs.length; i++) {
    const p = cs[i];
    if (p.startsWith("--")) vars.push(`${p}:${cs.getPropertyValue(p)}`);
  }
  return (
    `svg{${vars.join(";")}}` +
    out.join("\n") +
    // a still picture: no animation, and the smoke that fades in and out shows faintly
    "*{animation:none!important;transition:none!important}.smoke circle{opacity:.35}"
  );
}

let cssCache: { key: string; css: string } | null = null;

/** The SVG's picture of `region`, at `w`×`h`, as pixels. Text and tap areas are left out. */
async function snapshot(svg: SVGSVGElement, world: SVGGElement, region: Rect, w: number, h: number): Promise<ImageData> {
  const NS = "http://www.w3.org/2000/svg";
  const root = document.createElementNS(NS, "svg");
  root.setAttribute("xmlns", NS);
  root.setAttribute("viewBox", `${region.x} ${region.y} ${region.w} ${region.h}`);
  root.setAttribute("width", String(w));
  root.setAttribute("height", String(h));
  root.setAttribute("preserveAspectRatio", "none");
  root.setAttribute("class", svg.getAttribute("class")!.replace(/\b(is-pixel|has-open)\b/g, ""));
  const clone = world.cloneNode(true) as SVGGElement;
  clone.querySelectorAll("text, title, .cat-heart, .lightning, .neighbour-hit, .pixel-live").forEach((n) => n.remove());
  root.appendChild(clone);
  // the styles only change with which classes are drawn, so they're worked out once per set
  const classes = new Set<string>();
  root.querySelectorAll("[class]").forEach((n) => n.getAttribute("class")!.split(/\s+/).forEach((c) => classes.add(c)));
  const key = [root.getAttribute("class"), ...[...classes].sort()].join(" ");
  if (cssCache?.key !== key) cssCache = { key, css: sceneCss(root) };
  const style = document.createElementNS(NS, "style");
  style.textContent = cssCache.css;
  root.insertBefore(style, root.firstChild);

  const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(root)], { type: "image/svg+xml" }));
  try {
    const img = new Image();
    img.decoding = "async";
    img.src = url;
    await img.decode();
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const cx = c.getContext("2d", { willReadFrequently: true })!;
    cx.drawImage(img, 0, 0, w, h);
    return cx.getImageData(0, 0, w, h);
  } finally {
    URL.revokeObjectURL(url);
  }
}

type Shot = Rect & { s: number };

/** How much more than the screen the picture of the whole flat covers, each side, so a drag finds it drawn. */
export const MARGIN = 0.25;

/** Whether two views are the same, give or take a hair. */
export function sameView(a: Rect, b: Rect): boolean {
  const e = Math.max(a.w, b.w) * 0.005;
  return Math.abs(a.x - b.x) < e && Math.abs(a.y - b.y) < e && Math.abs(a.w - b.w) < e && Math.abs(a.h - b.h) < e;
}

/**
 * The region to draw for `view` on a w×h screen with art pixels `f` big, `margin` more each side:
 * whole art pixels, enough to cover it (the last row and column run off the edge).
 */
export function shotFor(view: Rect, w: number, h: number, f: number, margin = 0): { region: Shot; W: number; H: number } {
  const shown = shownRegion(view, w, h);
  const sw = Math.ceil((w * (1 + 2 * margin)) / f), sh = Math.ceil((h * (1 + 2 * margin)) / f);
  const W = sw * f, H = sh * f;
  return { region: { x: shown.x - shown.w * margin, y: shown.y - shown.h * margin, w: W / shown.s, h: H / shown.s, s: shown.s }, W, H };
}

/**
 * Pixel art for the scene in `svg` (its drawing in `world`), shown in two canvases. `base` holds the
 * whole flat as the overview (`home`) shows it, with some room around it; `canvas` holds a closer
 * picture of wherever the camera has come to rest when that isn't the overview (a room, or where
 * you've dragged to), over the base. So as the camera moves, there's always a picture under it:
 * pulling back out of a room, the base fills in everything round the room's picture.
 *
 * Returns whether a picture is up (so the SVG's own can be hidden), `glide`, for the camera to call
 * as it moves, and `redraw`, which draws a new picture now (not after the usual pause) and says
 * when it's up. `version` changes whenever something drawn changes; `view` is where the camera is headed.
 */
export function usePixelArt({
  on,
  svg,
  world,
  canvas,
  base,
  size,
  view,
  home,
  version,
  lowPower,
  pixelSize,
}: {
  on: boolean;
  svg: RefObject<SVGSVGElement | null>;
  world: RefObject<SVGGElement | null>;
  canvas: RefObject<HTMLCanvasElement | null>;
  base: RefObject<HTMLCanvasElement | null>;
  size: { w: number; h: number } | null;
  view: Rect | null;
  home: Rect | null;
  version: string;
  lowPower: boolean;
  /** Screen pixels per art pixel, 1 to 4; left out, DEFAULT_PIXEL_SIZE. */
  pixelSize?: number;
}): { ready: boolean; glide: (r: Rect) => void; redraw: () => Promise<void> } {
  const [ready, setReady] = useState(false);
  const shot = useRef<Shot | null>(null);
  const baseShot = useRef<Shot | null>(null);
  const baseKey = useRef("");
  const worker = useRef<Worker | null>(null);
  const palette = useRef<number[][] | undefined>(undefined);
  const busy = useRef(false);
  const again = useRef(false);
  const failed = useRef(false);
  const jobs = useRef(0);
  const sizeRef = useRef(size);
  sizeRef.current = size;
  const viewRef = useRef(view);
  viewRef.current = view;
  const homeRef = useRef(home);
  homeRef.current = home;
  const versionRef = useRef(version);
  versionRef.current = version;

  const glide = useCallback((r: Rect) => {
    const sz = sizeRef.current;
    if (!sz) return;
    const to = shownRegion(r, sz.w, sz.h);
    if (canvas.current && shot.current) canvas.current.style.transform = follow(shot.current, to);
    if (base.current && baseShot.current) base.current.style.transform = follow(baseShot.current, to);
  }, [canvas, base]);

  /** Draws `region` (W×H screen pixels) as pixel art into `c`. */
  const paint = useCallback(async (c: HTMLCanvasElement, region: Shot, W: number, H: number, f: number) => {
    const image = await snapshot(svg.current!, world.current!, region, W, H);
    if (!worker.current) worker.current = new Worker(new URL("./pixelWorker.ts", import.meta.url), { type: "module" });
    const id = ++jobs.current;
    const options: PixelOptions = { factor: f, colours: 32, sat: 1.15, outline: 0.4, keep: KEEP, seed: palette.current, rounds: palette.current ? (lowPower ? 2 : 4) : lowPower ? 6 : 10 };
    const result = await new Promise<PixelResult>((resolve, reject) => {
      const w = worker.current!;
      w.onmessage = (e: MessageEvent<PixelResult & { id: number; error?: string }>) => {
        if (e.data.id !== id) return;
        if (e.data.error) reject(new Error(e.data.error));
        else resolve(e.data);
      };
      w.onerror = (e) => reject(e);
      w.postMessage({ id, data: image.data, w: W, h: H, options }, [image.data.buffer]);
    });
    palette.current = result.palette;
    c.width = result.sw;
    c.height = result.sh;
    c.getContext("2d")!.putImageData(new ImageData(new Uint8ClampedArray(result.out), result.sw, result.sh), 0, 0);
    c.style.width = `${W}px`;
    c.style.height = `${H}px`;
  }, [svg, world, lowPower]);

  // `force`: draw what's on screen again even if nothing seems to have changed (a reaction hid the avatar)
  const take = useCallback(async (force = false) => {
    if (failed.current || !on) return;
    if (busy.current) {
      again.current = true;
      return;
    }
    const s = svg.current, g = world.current, c = canvas.current, b = base.current, sz = sizeRef.current, v = viewRef.current;
    if (!s || !g || !c || !b || !sz || !v || sz.w < 8 || sz.h < 8 || document.hidden) return;
    busy.current = true;
    try {
      const f = pixelSizeOf(pixelSize);
      const h = homeRef.current ?? v;
      const atHome = sameView(v, h);
      const key = `${versionRef.current}|${f}|${sz.w}x${sz.h}|${h.x},${h.y},${h.w},${h.h}`;
      // the close picture first, when the camera is somewhere else: it's what's on screen
      if (!atHome) {
        const { region, W, H } = shotFor(v, sz.w, sz.h, f);
        await paint(c, region, W, H, f);
        shot.current = region;
        c.style.visibility = "visible";
        setReady(true);
      }
      if (baseKey.current !== key || (atHome && force)) {
        const { region, W, H } = shotFor(h, sz.w, sz.h, f, lowPower ? 0.1 : MARGIN);
        await paint(b, region, W, H, f);
        baseShot.current = region;
        baseKey.current = key;
        setReady(true);
      }
      // at the overview the base is the picture, so the close one would only be in the way
      if (atHome) {
        shot.current = null;
        c.style.visibility = "hidden";
      }
      // the camera may have moved on while these were drawn
      glide(viewRef.current ?? v);
    } catch (e) {
      // the smooth flat it is
      console.warn("Pixel art is off: couldn't draw it.", e);
      failed.current = true;
      setReady(false);
    } finally {
      busy.current = false;
      if (again.current) {
        again.current = false;
        void take(force);
      }
    }
  }, [on, svg, world, canvas, base, lowPower, pixelSize, paint, glide]);

  const takeRef = useRef(take);
  takeRef.current = take;
  const redraw = useCallback(async () => {
    // a picture already being drawn may predate the change, so let it finish first
    while (busy.current) await new Promise((r) => setTimeout(r, 30));
    await takeRef.current(true);
  }, []);

  // a new picture once the scene has changed and the camera has come to rest
  const key = `${version}|${pixelSizeOf(pixelSize)}|${size?.w}x${size?.h}|${view ? `${view.x},${view.y},${view.w},${view.h}` : ""}|${home ? `${home.x},${home.y},${home.w},${home.h}` : ""}`;
  useEffect(() => {
    if (!on) {
      setReady(false);
      return;
    }
    const t = window.setTimeout(() => void take(), 700);
    return () => window.clearTimeout(t);
  }, [on, key, take]);

  // and when the page comes back into view (nothing is drawn while it's hidden)
  useEffect(() => {
    const vis = () => document.visibilityState === "visible" && void take();
    document.addEventListener("visibilitychange", vis);
    return () => document.removeEventListener("visibilitychange", vis);
  }, [take]);

  useEffect(() => () => worker.current?.terminate(), []);

  return { ready: ready && on, glide, redraw };
}
