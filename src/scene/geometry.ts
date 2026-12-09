import { boxCorners, bounds, hull, iso, type P2, type P3, type Rect } from "../iso/projection";
import type { RoomId, SheetRoom } from "../data/types";

/**
 * A duplex at the top of a tower. The upper floor sits one room-depth behind and above the lower
 * one, so neither hides the other in an isometric view. The two halves of each floor differ: the
 * kitchen's dining bay pushes out past the living room, and the study's roof rises toward the sky
 * terrace while the bedroom beside it stays low. The tower carries on down below them, and the
 * city spreads out behind.
 */
export const W = 10; // width along x
export const GD = 5.5; // ground storey depth (y 0..GD)
export const UD = 5; // upper storey depth (y -UD..0)
export const GH = 4.2; // ground wall height
export const SLAB = 0.4;
export const UZ = GH + SLAB; // upper floor level
export const CEIL = UZ + 4.2; // upper ceiling, where the study's roof starts to rise
export const WALL = 0.35; // wall thickness
export const KITCHEN_X = 5.2; // kitchen | living split
export const LOFT_X = 4.6; // bedroom | study split
export const LEDGE_X = 14.5; // far edge of the sky terrace beside the upper floor
/** The bedroom's flat ceiling, lower than the study's. */
export const BED_CEIL = CEIL - 0.7;
/** How far the study's monopitch roof climbs from the bedroom side to the terrace side. */
export const RISE = 1.9;
/** Top of the wall at the back of the sky terrace: lower than the study, so the roofline steps down again. */
export const TERRACE_TOP = UZ + 3.2;
/** Height of the study's ceiling at x, rising from LOFT_X to W. */
export function studyTop(x: number): number {
  return CEIL + (RISE * (x - LOFT_X)) / (W - LOFT_X);
}
/** Where the study's roof starts: over the step down to the bedroom, or over its own wall when there's no bedroom yet. */
export function studyRoofFrom(bedroom: boolean): number {
  return bedroom ? LOFT_X - 0.14 : LOFT_X - WALL - 0.03;
}
/** The foot of the aerial, on the bedroom's flat roof (built or not, the roof is there). */
export function mastBase(): P3 {
  return [0.75, -UD - 0.12, BED_CEIL + SLAB + 0.1];
}
/** Where the mattress lies on the study floor until there's a bedroom: along the front. */
export const FUTON = { x0: 4.8, x1: 7.0, y0: -1.42, y1: -0.12 };
/** The kitchen's glass dining bay, pushed out in front of the lower floor. */
export const BAY = { x1: 3.5, d: 1.5 };
/** The tower's footprint: the flat, its terraces, and everything below them. */
export const TOWER = { x0: -WALL, x1: LEDGE_X + 0.3, y0: -UD - WALL, y1: GD + 0.3 };

export const PAL = {
  indigo: "#26305A",
  sage: "#9DB5A0",
  walnut: "#7A5038",
  honey: "#FFC86B",
  lilac: "#DDD3E6",
  plum: "#3A2638",
  slate: "#5B6478",
  // supporting materials, all pulled from the core six
  oak: "#A77A55",
  pine: "#C49A6C",
  plaster: "#E6DDE9",
  stone: "#9A93A3",
  brick: "#9C5F55",
  moss: "#6F8F5B",
  soil: "#6B4E3D",
  iron: "#3F3A4A",
  rose: "#C98A9A",
  teal: "#5F8C8A",
  cream: "#F2E6C9",
  linen: "#E9DFCF",
  washi: "#F3EBDB",
  // the apartment
  white: "#EEE8E0",
  lightOak: "#CFA77A",
  ash: "#B9946B",
  concrete: "#B3AEAB",
  charcoal: "#3B3A42",
  indigo2: "#3E5578",
  matcha: "#8FA36A",
  terracotta: "#C07A5A",
  glass: "#9FC3D1",
};

export interface RoomDef {
  id: SheetRoom;
  name: string;
  /** Points whose screen hull is the clickable area. */
  hullPts: P3[];
  /** Where the camera frames the room. */
  frame: P3[];
  lamp: P3;
  key: string;
}

const groundBox = (x0: number, x1: number) => boxCorners(x0, 0, 0, x1, GD, GH);

export const ROOMS: RoomDef[] = [
  {
    id: "study",
    name: "Study",
    // starts a little in from the glass, so the bedroom seen behind it stays the bedroom's to tap
    hullPts: boxCorners(LOFT_X + 0.3, -UD, UZ, W, 0, CEIL),
    frame: boxCorners(LOFT_X, -UD, UZ, W, 0, CEIL + RISE),
    lamp: [5.35, -4.35, UZ + 2.2],
    key: "1",
  },
  {
    id: "kitchen",
    name: "Kitchen",
    hullPts: [...groundBox(0, KITCHEN_X), ...boxCorners(0, GD, 0, BAY.x1, GD + BAY.d, GH)],
    frame: boxCorners(0, 0, 0, KITCHEN_X, GD + BAY.d, GH + 0.4),
    lamp: [1.85, 5.15, 2.75],
    key: "2",
  },
  {
    id: "attic",
    name: "Terrace",
    hullPts: boxCorners(W, -UD, UZ, TOWER.x1, 0, UZ + 2.6),
    frame: boxCorners(W - 0.4, -UD, UZ, TOWER.x1, 0, UZ + 3.0),
    lamp: [13.85, -1.95, UZ + 0.95],
    key: "3",
  },
  {
    id: "hearth",
    name: "Living room",
    hullPts: groundBox(KITCHEN_X, W),
    frame: boxCorners(KITCHEN_X, 0, 0, W, GD, GH + 0.4),
    lamp: [9.55, 1.75, 1.45],
    key: "4",
  },
  {
    id: "bedroom",
    name: "Bedroom",
    hullPts: boxCorners(-WALL, -UD, UZ, LOFT_X, 0, BED_CEIL),
    frame: boxCorners(-WALL, -UD, UZ, LOFT_X, 0, BED_CEIL + 0.3),
    lamp: [4.07, -4.58, UZ + 1.2],
    key: "5",
  },
];

export function roomHull(r: RoomDef): P2[] {
  return hull(r.hullPts.map(iso));
}

export function roomFrame(r: RoomDef): Rect {
  return bounds(r.frame.map(iso));
}

/** The whole scene: the flat with sky and city around it. */
export const SCENE: Rect = { x: -7, y: -13.2, w: 25, h: 21.8 };
/** The whole flat, roof and mast included: the overview beside the glance panel and on tall screens. */
export const FLAT: Rect = { x: -6.7, y: -12.8, w: 24.4, h: 21.4 };

/** Room round the owned rooms in the overview: a little at the sides, the roof above, some tower below. */
const MARGIN = { side: 0.6, top: 1.3, bottom: 1.0 };

/**
 * What the overview frames: the rooms you own (and `also`, a room being shopped for), so one room
 * fills the view and it widens as the flat grows. With every room owned it is the whole flat as
 * it always was: `SCENE` on wide screens, `FLAT` beside the glance panel and on tall ones.
 */
export function overviewFrame(built: Record<RoomId, boolean>, wide: boolean, also?: RoomId): Rect {
  const rooms = ROOMS.filter((r) => built[r.id] || r.id === also);
  if (rooms.length === ROOMS.length) return wide ? SCENE : FLAT;
  // the rooms' own outlines (the camera frames reach well above the roof)
  const b = bounds(rooms.flatMap((r) => r.hullPts).map(iso));
  return { x: b.x - MARGIN.side, y: b.y - MARGIN.top, w: b.w + 2 * MARGIN.side, h: b.h + MARGIN.top + MARGIN.bottom };
}
