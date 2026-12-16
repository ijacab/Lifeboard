/**
 * Looking round the flat by hand: drag with a finger or the mouse to move, pinch or use the wheel
 * (or a trackpad pinch) to zoom. The camera is the SVG's viewBox, so all of this is sums on rects.
 * The helpers here are pure, so they can be tested; useLookAround wires them to the pointer.
 */
import { useEffect, useRef, type RefObject } from "react";
import type { Rect } from "../iso/projection";
import { shownRegion } from "./usePixelArt";

/** How far in and out you can zoom, against the overview's width. */
export const ZOOM = { in: 0.3, out: 1.6 };
/** A finger has to move this far (px) before it's a drag rather than a tap. */
export const SLOP = 8;
/** After this long left alone, the camera goes back to where it would be. */
export const IDLE_MS = 90_000;

export interface Pt {
  x: number;
  y: number;
}

/** `view` moved so the picture follows a finger that moved by `dx`,`dy` screen px. */
export function panView(view: Rect, dx: number, dy: number, w: number, h: number): Rect {
  const s = shownRegion(view, w, h).s;
  return { ...view, x: view.x - dx / s, y: view.y - dy / s };
}

/**
 * `view` zoomed by `k` (more than 1 zooms out) so the world point under screen point `from` ends up
 * under `to`: a pinch's midpoint, or the mouse for the wheel (where `from` and `to` are the same).
 */
export function zoomView(view: Rect, k: number, from: Pt, to: Pt, w: number, h: number): Rect {
  const s0 = shownRegion(view, w, h);
  const px = s0.x + from.x / s0.s, py = s0.y + from.y / s0.s;
  const nw = view.w * k, nh = view.h * k;
  const s1 = s0.s / k;
  const sx = px - to.x / s1, sy = py - to.y / s1;
  return { x: sx + (w / s1 - nw) / 2, y: sy + (h / s1 - nh) / 2, w: nw, h: nh };
}

/** `view` kept within reach of `home` (the overview): not too far in or out, and its centre over the flat. */
export function clampView(view: Rect, home: Rect): Rect {
  const k = Math.min(ZOOM.out * home.w, Math.max(ZOOM.in * home.w, view.w)) / view.w;
  const w = view.w * k, h = view.h * k;
  let cx = view.x + view.w / 2, cy = view.y + view.h / 2;
  // the centre may go as far as the overview's edge, and a little past it when zoomed out
  const slack = Math.max(0, (w - home.w) / 2);
  cx = Math.min(home.x + home.w + slack, Math.max(home.x - slack, cx));
  cy = Math.min(home.y + home.h + slack, Math.max(home.y - slack, cy));
  return { x: cx - w / 2, y: cy - h / 2, w, h };
}

/**
 * Drag, pinch and wheel on `el`. `now()` gives the camera's view, `home()` the overview it is
 * kept near; `move` puts the camera somewhere straight away (as it's dragged), `done` is told
 * where it came to rest, and `reset` is called once it's been left alone a while. A drag swallows
 * the click that would end it, so moving round never opens a room by accident.
 */
export function useLookAround(
  el: RefObject<HTMLElement | null>,
  { now, home, move, done, reset, begin }: {
    now: () => Rect | null;
    home: () => Rect | null;
    move: (r: Rect) => void;
    done: (r: Rect) => void;
    reset: () => void;
    /** A hand is on the camera: stop any glide. */
    begin: () => void;
  },
) {
  const cb = useRef({ now, home, move, done, reset, begin });
  cb.current = { now, home, move, done, reset, begin };

  useEffect(() => {
    const node = el.current;
    if (!node) return;
    const pts = new Map<number, Pt>();
    // where the gesture started: the pointers then, and the camera then
    let start: { view: Rect; a: Pt; b?: Pt } | null = null;
    let moved = false;
    let swallow = false;
    let idle = 0;
    let wheelEnd = 0;

    const local = (e: { clientX: number; clientY: number }): Pt => {
      const r = node.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    const size = () => ({ w: node.clientWidth, h: node.clientHeight });
    const rest = () => {
      window.clearTimeout(idle);
      idle = window.setTimeout(() => cb.current.reset(), IDLE_MS);
    };
    const restart = () => {
      const v = cb.current.now();
      const [a, b] = [...pts.values()];
      start = v && a ? { view: v, a, b } : null;
    };
    const put = (r: Rect) => {
      const h = cb.current.home();
      cb.current.move(h ? clampView(r, h) : r);
    };

    const down = (e: PointerEvent) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      pts.set(e.pointerId, local(e));
      if (pts.size === 1) moved = false;
      if (pts.size > 2) return;
      restart();
    };
    const drag = (e: PointerEvent) => {
      if (!pts.has(e.pointerId) || !start) return;
      pts.set(e.pointerId, local(e));
      const { w, h } = size();
      const [a, b] = [...pts.values()];
      if (pts.size === 1 || !start.b || !b) {
        const dx = a.x - start.a.x, dy = a.y - start.a.y;
        if (!moved && Math.hypot(dx, dy) < SLOP) return;
        if (!moved) {
          moved = true;
          cb.current.begin();
          try {
            node.setPointerCapture(e.pointerId);
          } catch {
            // not every browser lets go of it cleanly; the drag works without it
          }
        }
        put(panView(start.view, dx, dy, w, h));
      } else {
        const d0 = Math.hypot(start.a.x - start.b.x, start.a.y - start.b.y);
        const d1 = Math.hypot(a.x - b.x, a.y - b.y);
        if (d0 < 1 || d1 < 1) return;
        if (!moved) {
          moved = true;
          cb.current.begin();
        }
        const m0 = { x: (start.a.x + start.b.x) / 2, y: (start.a.y + start.b.y) / 2 };
        const m1 = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
        put(zoomView(start.view, d0 / d1, m0, m1, w, h));
      }
    };
    const up = (e: PointerEvent) => {
      if (!pts.delete(e.pointerId)) return;
      if (pts.size > 0) {
        // one finger lifted from a pinch: carry on as a drag from here
        restart();
        return;
      }
      start = null;
      if (moved) {
        swallow = true;
        window.setTimeout(() => (swallow = false), 0);
        const v = cb.current.now();
        if (v) cb.current.done(v);
        rest();
      }
    };
    const click = (e: MouseEvent) => {
      if (!swallow) return;
      swallow = false;
      e.stopPropagation();
      e.preventDefault();
    };
    const wheel = (e: WheelEvent) => {
      const v = cb.current.now();
      if (!v) return;
      e.preventDefault();
      cb.current.begin();
      const { w, h } = size();
      const p = local(e);
      // a mouse wheel's notches and a trackpad's pinch (which comes as a wheel with ctrl) both zoom
      const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
      const k = Math.exp(Math.max(-60, Math.min(60, dy)) * (e.ctrlKey ? 0.01 : 0.0025));
      put(zoomView(v, k, p, p, w, h));
      window.clearTimeout(wheelEnd);
      wheelEnd = window.setTimeout(() => {
        const r = cb.current.now();
        if (r) cb.current.done(r);
        rest();
      }, 200);
    };

    node.addEventListener("pointerdown", down);
    node.addEventListener("pointermove", drag);
    node.addEventListener("pointerup", up);
    node.addEventListener("pointercancel", up);
    node.addEventListener("click", click, true);
    node.addEventListener("wheel", wheel, { passive: false });
    return () => {
      node.removeEventListener("pointerdown", down);
      node.removeEventListener("pointermove", drag);
      node.removeEventListener("pointerup", up);
      node.removeEventListener("pointercancel", up);
      node.removeEventListener("click", click, true);
      node.removeEventListener("wheel", wheel);
      window.clearTimeout(idle);
      window.clearTimeout(wheelEnd);
    };
  }, [el]);
}
