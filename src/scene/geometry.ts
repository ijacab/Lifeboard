import { boxCorners, bounds, hull, iso, type P2, type P3, type Rect } from "../iso/projection";
import type { SheetRoom } from "../data/types";

/**
 * A three-storey flat at the top of a tower. Each floor sits one room-depth behind and above the
 * one below it, so none hides another in an isometric view. The tower carries on down below
 * them, and the city spreads out behind.
 */
export const W = 10; // width along x
export const GD = 5.5; // ground storey depth (y 0..GD)
export const UD = 5; // upper storey depth (y -UD..0)
export const GH = 4.2; // ground wall height
export const SLAB = 0.4;
export const UZ = GH + SLAB; // upper floor level
export const CEIL = UZ + 4.2; // upper ceiling
export const WALL = 0.35; // wall thickness
export const KITCHEN_X = 5.2; // kitchen | living split
export const LOFT_X = 4.6; // balcony | study split
export const LEDGE_X = 14.5; // far edge of the sky terrace beside the upper floor
export const TD = 5; // top storey depth (y -UD-TD..-UD)
export const TY = -UD - TD; // back wall of the top storey
export const TZ = CEIL + SLAB; // top floor level
export const TCEIL = TZ + 4.0; // top ceiling
export const BATH_X = 3.8; // bath | bedroom split
/** The tower's footprint: the flat, its terraces, and everything below them. */
export const TOWER = { x0: -WALL, x1: LEDGE_X + 0.3, y0: TY - WALL, y1: GD + 0.3 };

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
    hullPts: boxCorners(LOFT_X, -UD, UZ, W, 0, CEIL),
    frame: boxCorners(LOFT_X, -UD, UZ, W, 0, CEIL + 0.3),
    lamp: [5.35, -4.35, UZ + 2.2],
    key: "1",
  },
  {
    id: "kitchen",
    name: "Kitchen",
    hullPts: groundBox(0, KITCHEN_X),
    frame: boxCorners(0, 0, 0, KITCHEN_X, GD, GH + 0.4),
    lamp: [1.95, 3.0, 2.75],
    key: "2",
  },
  {
    id: "attic",
    name: "Balcony",
    hullPts: boxCorners(0, -UD, UZ, LOFT_X, 0, CEIL),
    frame: boxCorners(0, -UD, UZ, LOFT_X, 0, CEIL + 0.3),
    lamp: [3.85, -0.8, UZ + 0.45],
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
    hullPts: boxCorners(0, TY, TZ, W, -UD, TCEIL),
    frame: boxCorners(0, TY, TZ, W, -UD, TCEIL + 0.3),
    lamp: [8.82, -9.6, TZ + 1.2],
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
export const SCENE: Rect = { x: -6, y: -19.6, w: 25.5, h: 28 };
