import type { Owned } from "../data/catalogue";
import { builtRooms } from "../data/catalogue";
import type { RoomId } from "../data/types";
import type { P3 } from "../iso/projection";
import { PAL, UZ } from "./geometry";
import type { PlantKind } from "./furniture";

/** A gifted plant, as the scene needs it: who from (shown only on hover or tap, and only at home). */
export interface GiftThing {
  id: string;
  from: string;
}

/**
 * Where gifted plants can stand, in the order they fill, each in a free corner of a room
 * (checked with everything bought, `?flat=full`). The study is always there; the others only once
 * built, so a flat that is just the study still shows its gifts.
 */
const SPOTS: { room: RoomId; at: P3; needs?: RoomId }[] = [
  { room: "study", at: [9.55, -0.5, 0] },
  { room: "study", at: [7.6, -0.5, 0] },
  { room: "study", at: [5.0, -0.55, 0], needs: "bedroom" },
  { room: "attic", at: [10.9, -1.0, 0] },
  { room: "hearth", at: [9.6, 3.0, 0] },
];

/** Floor height of each room that can hold a gifted plant. */
export const GIFT_FLOOR: Partial<Record<RoomId, number>> = { study: UZ, attic: UZ, hearth: 0 };

/** What a gifted plant says on hover or tap: at home only, never in the flat friends see. */
export const giftLabel = (from: string) => (from.trim() ? `A plant from ${from.trim()}` : "A plant from a neighbour");

/** The spots a flat with these upgrades has free; the floor's height is filled in by the room. */
export function giftSpots(owned: Owned): { room: RoomId; at: P3 }[] {
  const built = builtRooms(owned);
  return SPOTS.filter((s) => built[s.room] && (!s.needs || built[s.needs])).map(({ room, at }) => ({ room, at }));
}

/** Which gifts stand where: the newest ones that fit, the oldest first, so one arriving later doesn't move the rest (until there are too many). */
export function placeGifts(gifts: GiftThing[], owned: Owned): { gift: GiftThing; room: RoomId; at: P3 }[] {
  const spots = giftSpots(owned);
  const shown = spots.length ? gifts.slice(-spots.length) : [];
  return shown.map((gift, i) => ({ gift, ...spots[i] }));
}

const KINDS: PlantKind[] = ["fern", "snake", "rubber", "bonsai", "maple", "monstera"];
const POTS = [PAL.terracotta, PAL.white, PAL.charcoal, PAL.indigo2, PAL.honey, PAL.sage];

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** A gifted plant's look, from its id: one of a few plants, in one of a few pots. */
export function plantLook(id: string): { kind: PlantKind; pot: string; scale: number } {
  const h = hash(id);
  const kind = KINDS[h % KINDS.length];
  const scale = kind === "monstera" ? 0.42 : kind === "snake" ? 0.55 : kind === "maple" ? 0.5 : 0.52;
  return { kind, pot: POTS[(h >>> 8) % POTS.length], scale };
}
