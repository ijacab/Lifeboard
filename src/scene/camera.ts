import type { Rect } from "../iso/projection";

export interface Size {
  w: number;
  h: number;
}

/** Wide screens, a portrait tablet included, get a side sheet on the right; phones a sheet from the bottom. */
export const WIDE = 760;

export function sheetSize(vp: Size): { side: "right" | "bottom"; size: number } {
  // keep in step with .sheet's width in styles.css
  if (vp.w >= WIDE) return { side: "right", size: Math.min(440, Math.max(380, Math.round(vp.w * 0.42))) };
  // a phone's sheet reaches up to just under the top bar (PHONE_SHEET_TOP in styles.css)
  return { side: "bottom", size: vp.h - PHONE_SHEET_TOP };
}

/** Where a phone's sheet starts, in px from the top: just under the top bar. Keep in step with styles.css. */
export const PHONE_SHEET_TOP = 62;

/** Room kept clear for the title chip at the top and the room buttons at the bottom. */
export const CHROME = { top: 64, bottom: 72 };

/** Where the glance panel ends, in px: its right edge and its bottom edge. */
export interface Reserve {
  right: number;
  bottom: number;
}

/** Gap kept between the glance panel and the building. */
const RESERVE_GAP = 8;

/**
 * The part of the viewport, in px, that neither a sheet nor the chrome covers. With the glance
 * panel up (`reserve`), the building goes beside it when it's a column and below it when it's a band.
 */
export function visibleArea(vp: Size, sheetOpen: boolean, reserve?: Reserve | null): Rect {
  const top = CHROME.top;
  if (!sheetOpen && reserve) {
    // beside the card or below it, whichever leaves the building more room
    const x = reserve.right + RESERVE_GAP;
    const beside: Rect = { x, y: 16, w: Math.max(1, vp.w - x), h: Math.max(1, vp.h - 16 - CHROME.bottom) };
    const y = reserve.bottom + RESERVE_GAP;
    const below: Rect = { x: 0, y, w: vp.w, h: Math.max(1, vp.h - y - CHROME.bottom) };
    return roomFor(beside) >= roomFor(below) ? beside : below;
  }
  if (!sheetOpen) return { x: 0, y: top, w: vp.w, h: Math.max(1, vp.h - top - CHROME.bottom) };
  const s = sheetSize(vp);
  return s.side === "right"
    ? { x: 0, y: top, w: vp.w - s.size, h: Math.max(1, vp.h - top - CHROME.bottom) }
    : { x: 0, y: top, w: vp.w, h: Math.max(1, vp.h - s.size - top - CHROME.bottom + 8) };
}

/** How big a building fits in an area: its shorter side counts most, as the flat is roughly square. */
function roomFor(r: Rect): number {
  return Math.min(r.w, r.h * 1.2);
}

/** Grow a rect about its centre. */
export function inflate(r: Rect, k: number): Rect {
  const dw = r.w * (k - 1);
  const dh = r.h * (k - 1);
  return { x: r.x - dw / 2, y: r.y - dh / 2, w: r.w + dw, h: r.h + dh };
}

/**
 * A viewBox with the viewport's aspect ratio that shows `frame` (world units) centred
 * inside `area` (px), with `pad` px to spare on every side. Where the frame is shorter than the
 * area, `align` says where it sits: 0 at the top, 0.5 in the middle, 1 at the bottom.
 */
export function fitView(frame: Rect, vp: Size, area: Rect, pad = 24, align = 0.5): Rect {
  const aw = Math.max(1, area.w - 2 * pad);
  const ah = Math.max(1, area.h - 2 * pad);
  const s = Math.min(aw / frame.w, ah / frame.h);
  const cx = frame.x + frame.w / 2;
  const cy = frame.y + frame.h / 2;
  const acx = area.x + area.w / 2;
  const spare = Math.max(0, ah - frame.h * s);
  const acy = area.y + pad + (frame.h * s) / 2 + spare * align;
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
