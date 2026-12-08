import { boxCorners, bounds, hull, iso, type P2, type P3, type Rect } from "../iso/projection";
import type { SheetRoom } from "../data/types";

/**
 * The cottage is built into a hillside. The ground storey sits in front; the upper storey sits one
 * room-depth behind and above it, so neither hides the other in an isometric view.
 */
export const W = 10; // width along x
export const GD = 5.5; // ground storey depth (y 0..GD)
export const UD = 5; // upper storey depth (y -UD..0)
export const GH = 4.2; // ground wall height
export const SLAB = 0.4;
export const UZ = GH + SLAB; // upper floor level
export const EAVE = UZ + 4.8;
export const RIDGE = EAVE + 2.8;
export const RIDGE_Y = -UD / 2;
export const WALL = 0.35; // wall thickness
export const LAWN = -0.35;
export const KITCHEN_X = 5.2; // kitchen | hearth split
export const LOFT_X = 4.6; // loft | study split
export const LEDGE_X = 13; // garden ledge beside the upper storey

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
    hullPts: boxCorners(LOFT_X, -UD, UZ, W, 0, EAVE),
    frame: boxCorners(LOFT_X, -UD, UZ, W, 0, EAVE + 0.5),
    lamp: [5.55, -4.45, UZ + 2.35],
    key: "1",
  },
  {
    id: "kitchen",
    name: "Kitchen",
    hullPts: groundBox(0, KITCHEN_X),
    frame: boxCorners(0, 0, 0, KITCHEN_X, GD, GH + 0.4),
    lamp: [2.9, 2.6, GH - 0.9],
    key: "2",
  },
  {
    id: "attic",
    name: "Attic",
    hullPts: [...boxCorners(0, -UD, UZ, LOFT_X, 0, EAVE), [0, RIDGE_Y, RIDGE], [LOFT_X, RIDGE_Y, RIDGE]],
    frame: [...boxCorners(0, -UD, UZ, LOFT_X, 0, EAVE), [0, RIDGE_Y, RIDGE + 0.6]],
    lamp: [2.4, -2.2, RIDGE - 2.2],
    key: "3",
  },
  {
    id: "hearth",
    name: "Hearth",
    hullPts: groundBox(KITCHEN_X, W),
    frame: boxCorners(KITCHEN_X, 0, 0, W, GD, GH + 0.4),
    lamp: [9.49, 1.59, 3.05],
    key: "4",
  },
];

export function roomHull(r: RoomDef): P2[] {
  return hull(r.hullPts.map(iso));
}

export function roomFrame(r: RoomDef): Rect {
  return bounds(r.frame.map(iso));
}

/** The whole scene, with room for garden and sky around the cottage. */
export const SCENE: Rect = { x: -10.5, y: -16.5, w: 29, h: 29 };
