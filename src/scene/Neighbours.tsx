import { memo, type KeyboardEvent } from "react";
import type { Ambience } from "../data/environment";
import { flatName, type NeighbourFlat } from "../data/neighbourhood";
import type { RoomId } from "../data/types";
import type { Rect } from "../iso/projection";
import { LightCtx } from "../iso/primitives";
import type { Reserve, Size } from "./camera";
import { Flat } from "./Flat";
import { makeLighting } from "./lighting";
import { lightEnvs } from "./Scene";
import { builtRooms } from "../data/catalogue";
import { TowerBody } from "./Tower";
import type { Glance } from "./types";

/** Where a friend's flat stands: its own origin at (x, y), drawn at scale s; its name tag `tag` high. Screen units. */
export interface Slot {
  x: number;
  y: number;
  s: number;
  tag: number;
}

/** The flat's outline at full size, roof and mast included (as Scene's FLAT frame). */
const BOUNDS: Rect = { x: -6.7, y: -12.8, w: 24.4, h: 21.4 };
/** Our flat's left edge: friends stand in the city to the left of it. */
const OURS_LEFT = -6.4;
/** The nearest friend is at most this big next to ours. */
const BIGGEST = 0.34;
/** Name tags are this many pixels high, whatever the zoom. */
const TAG_PX = 22;
/** Smallest a friend's flat is drawn, in pixels across: the nearest one, then any further off (room for their name tags). */
const MIN_PX = [70, 120];

/** What a slot covers on screen, tag included. */
export function slotRect({ x, y, s, tag }: Slot): Rect {
  return { x: x + BOUNDS.x * s, y: y + BOUNDS.y * s - tag * 1.3, w: BOUNDS.w * s, h: BOUNDS.h * s + tag * 1.3 };
}

const round = (v: number) => Math.round(v * 100) / 100;

/**
 * Friends' flats, placed in the city to the left of ours: in the overview's open space beside
 * our building, below the glance panel and above the room buttons, the nearest biggest and the
 * rest each further off. As many as show at least half of themselves, up to `most`; none on a
 * phone, where our building fills the width.
 */
export function placeNeighbours(view: Rect, size: Size, reserve: Reserve | null | undefined, most: number): Slot[] {
  const k = view.w / size.w; // screen units per pixel
  const left = view.x + 6 * k;
  const right = OURS_LEFT;
  const beside = !!reserve && reserve.right < size.w * 0.55;
  const top = Math.max(view.y + (beside ? reserve.bottom + 14 : 64) * k, -9);
  // under the glance panel the room buttons are off to the right, so the city is clear to the bottom
  const bottom = view.y + view.h - (beside ? 10 : 76) * k;
  const tag = TAG_PX * k;
  const s0 = Math.min(BIGGEST, (bottom - top - tag * 1.3) / BOUNDS.h, (right - left) / BOUNDS.w);
  if (s0 < 0.1) return [];
  // the nearest stands on the city floor, halfway down any room to spare
  const floor = Math.min(bottom, top + tag * 1.3 + BOUNDS.h * s0 + (bottom - top - tag * 1.3 - BOUNDS.h * s0) * 0.6);
  const out: Slot[] = [];
  let edge = right; // where the next one's right side goes
  for (let i = 0; i < most; i++) {
    const s = s0 * Math.pow(0.78, i);
    const w = BOUNDS.w * s;
    if (edge - w * 0.5 < left || w / k < MIN_PX[Math.min(i, 1)]) break;
    // further off sits higher, nearer the horizon
    const foot = floor - i * 5.6 * s0;
    out.push({ x: round(edge - (BOUNDS.x + BOUNDS.w) * s), y: round(foot - (BOUNDS.y + BOUNDS.h) * s), s: round(s), tag: round(tag) });
    edge -= w + 2.4 * s0;
  }
  return out;
}

interface Props {
  flat: NeighbourFlat;
  slot: Slot;
  amb: Ambience;
  glance: Glance;
  lit: Record<RoomId, boolean>;
  /** Only redraws when this changes: the flat, where it stands, the light, the hour. */
  sig: string;
  onVisit: (id: string) => void;
}

/** A friend's building in the city: their tower and flat, small, with a name tag to tap. */
export const Neighbour = memo(
  function Neighbour({ flat, slot, amb, glance, lit, onVisit }: Props) {
    const { x, y, s, tag } = slot;
    const { inside, outside } = lightEnvs(amb, lit, true, builtRooms(flat.owned));
    const ext = makeLighting(outside, [5, 3, 0]);
    const name = flatName(flat);
    const r = slotRect(slot);
    const font = tag * 0.6;
    const fits = Math.max(6, Math.floor((r.w + tag * 0.9) / (font * 0.58)));
    const shown = name.length > fits ? `${name.slice(0, fits - 1).trimEnd()}…` : name;
    const tagW = Math.min(r.w + tag * 2, shown.length * font * 0.58 + tag * 1.1);
    const tagX = x + 5.5 * s;
    const tagY = y + BOUNDS.y * s - tag * 0.75;
    const visit = () => onVisit(flat.id);
    const key = (e: KeyboardEvent) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        visit();
      }
    };
    return (
      <g className="neighbour">
        <g transform={`translate(${x} ${y}) scale(${s})`}>
          <LightCtx.Provider value={ext}>
            <TowerBody amb={amb} built={builtRooms(flat.owned)} />
          </LightCtx.Provider>
          <Flat amb={amb} glance={glance} lit={lit} env={inside} ext={ext} catIn={() => null} />
        </g>
        <rect
          className="neighbour-hit"
          x={r.x}
          y={r.y}
          width={r.w}
          height={r.h}
          role="button"
          tabIndex={0}
          aria-label={`Visit ${name}`}
          onClick={(e) => {
            e.stopPropagation();
            visit();
          }}
          onKeyDown={key}
        >
          <title>{`Visit ${name}`}</title>
        </rect>
        <g className="neighbour-tag" aria-hidden="true">
          <rect x={tagX - tagW / 2} y={tagY - tag / 2} width={tagW} height={tag} rx={tag / 2} />
          <text x={tagX} y={tagY} fontSize={font} dominantBaseline="central" textAnchor="middle">
            {shown}
          </text>
        </g>
      </g>
    );
  },
  (a, b) => a.sig === b.sig && a.onVisit === b.onVisit,
);
