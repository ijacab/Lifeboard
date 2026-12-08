import type { Rect } from "../iso/projection";

export interface Size {
  w: number;
  h: number;
}

/** Wide screens get a side sheet on the right; narrow ones a sheet from the bottom. */
export const WIDE = 860;

export function sheetSize(vp: Size): { side: "right" | "bottom"; size: number } {
  if (vp.w >= WIDE) return { side: "right", size: Math.min(440, Math.round(vp.w * 0.42)) };
  return { side: "bottom", size: Math.round(vp.h * 0.6) };
}

/** Room kept clear for the title chip at the top and the room buttons at the bottom. */
export const CHROME = { top: 64, bottom: 72 };

/** The part of the viewport, in px, that neither a sheet nor the chrome covers. */
export function visibleArea(vp: Size, sheetOpen: boolean): Rect {
  const top = CHROME.top;
  if (!sheetOpen) return { x: 0, y: top, w: vp.w, h: Math.max(1, vp.h - top - CHROME.bottom) };
  const s = sheetSize(vp);
  return s.side === "right"
    ? { x: 0, y: top, w: vp.w - s.size, h: Math.max(1, vp.h - top - CHROME.bottom) }
    : { x: 0, y: top, w: vp.w, h: Math.max(1, vp.h - s.size - top - CHROME.bottom + 8) };
}

/** Grow a rect about its centre. */
export function inflate(r: Rect, k: number): Rect {
  const dw = r.w * (k - 1);
  const dh = r.h * (k - 1);
  return { x: r.x - dw / 2, y: r.y - dh / 2, w: r.w + dw, h: r.h + dh };
}

/**
 * A viewBox with the viewport's aspect ratio that shows `frame` (world units) centred
 * inside `area` (px), with `pad` px to spare on every side.
 */
export function fitView(frame: Rect, vp: Size, area: Rect, pad = 24): Rect {
  const aw = Math.max(1, area.w - 2 * pad);
  const ah = Math.max(1, area.h - 2 * pad);
  const s = Math.min(aw / frame.w, ah / frame.h);
  const cx = frame.x + frame.w / 2;
  const cy = frame.y + frame.h / 2;
  const acx = area.x + area.w / 2;
  const acy = area.y + area.h / 2;
  return { x: cx - acx / s, y: cy - acy / s, w: vp.w / s, h: vp.h / s };
}

export function lerpRect(a: Rect, b: Rect, t: number): Rect {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, w: a.w + (b.w - a.w) * t, h: a.h + (b.h - a.h) * t };
}

export function easeInOut(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export function viewBoxString(r: Rect): string {
  return `${r.x.toFixed(3)} ${r.y.toFixed(3)} ${r.w.toFixed(3)} ${r.h.toFixed(3)}`;
}
