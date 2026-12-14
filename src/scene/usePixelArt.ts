/**
 * The flat as pixel art. The scene is still drawn as SVG, as always (so every tap area, the camera
 * and the text work as they did), but its picture is hidden and shown instead through a canvas:
 * a snapshot of the SVG at screen size, turned into pixel art in a worker (pixelate.ts) and scaled
 * back up with hard edges. Text stays as live SVG on top, so the clock and notes stay readable, and so does anything marked
 * `.pixel-live` (a moment's animation: it would be missed between snapshots).
 *
 * A new snapshot is taken when what's drawn changes (about once a minute) and when the camera
 * settles; while it glides, the last one is moved and scaled to follow. If anything about it fails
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

/**
 * Pixel art for the scene in `svg` (its drawing in `world`), shown in `canvas`. Returns whether a
 * picture is up (so the SVG's own can be hidden), `glide`, for the camera to call as it moves, and
 * `redraw`, which draws a new picture now (not after the usual pause) and says when it's up.
 * `version` changes whenever something drawn changes; `view` is where the camera is headed.
 */
export function usePixelArt({
  on,
  svg,
  world,
  canvas,
  size,
  view,
  version,
  lowPower,
  pixelSize,
}: {
  on: boolean;
  svg: RefObject<SVGSVGElement | null>;
  world: RefObject<SVGGElement | null>;
  canvas: RefObject<HTMLCanvasElement | null>;
  size: { w: number; h: number } | null;
  view: Rect | null;
  version: string;
  lowPower: boolean;
  /** Screen pixels per art pixel, 1 to 4; left out, DEFAULT_PIXEL_SIZE. */
  pixelSize?: number;
}): { ready: boolean; glide: (r: Rect) => void; redraw: () => Promise<void> } {
  const [ready, setReady] = useState(false);
  const shot = useRef<Shot | null>(null);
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

  const glide = useCallback((r: Rect) => {
    const c = canvas.current, sz = sizeRef.current;
    if (!c || !shot.current || !sz) return;
    c.style.transform = follow(shot.current, shownRegion(r, sz.w, sz.h));
  }, [canvas]);

  const take = useCallback(async () => {
    if (failed.current || !on) return;
    if (busy.current) {
      again.current = true;
      return;
    }
    const s = svg.current, g = world.current, c = canvas.current, sz = sizeRef.current, v = viewRef.current;
    if (!s || !g || !c || !sz || !v || sz.w < 8 || sz.h < 8 || document.hidden) return;
    busy.current = true;
    try {
      const f = pixelSizeOf(pixelSize);
      // whole art pixels, enough to cover the screen (the last row and column run off the edge)
      const sw = Math.ceil(sz.w / f), sh = Math.ceil(sz.h / f);
      const W = sw * f, H = sh * f;
      const shown = shownRegion(v, sz.w, sz.h);
      const region: Shot = { x: shown.x, y: shown.y, w: W / shown.s, h: H / shown.s, s: shown.s };
      const image = await snapshot(s, g, region, W, H);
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
      shot.current = region;
      // the camera may have moved on while this was drawn
      c.style.transform = follow(region, shownRegion(viewRef.current ?? v, sz.w, sz.h));
      setReady(true);
    } catch (e) {
      // the smooth flat it is
      console.warn("Pixel art is off: couldn't draw it.", e);
      failed.current = true;
      setReady(false);
    } finally {
      busy.current = false;
      if (again.current) {
        again.current = false;
        void take();
      }
    }
  }, [on, svg, world, canvas, lowPower, pixelSize]);

  const takeRef = useRef(take);
  takeRef.current = take;
  const redraw = useCallback(async () => {
    // a picture already being drawn may predate the change, so let it finish first
    while (busy.current) await new Promise((r) => setTimeout(r, 30));
    await takeRef.current();
  }, []);

  // a new picture once the scene has changed and the camera has come to rest
  const key = `${version}|${pixelSizeOf(pixelSize)}|${size?.w}x${size?.h}|${view ? `${view.x},${view.y},${view.w},${view.h}` : ""}`;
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
