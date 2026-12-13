import type { Ambience } from "../data/environment";
import { homeOf, roomBuilt, type Owned } from "../data/catalogue";
import type { P3 } from "../iso/projection";
import { FUTON, UD, UZ } from "./geometry";
import type { Glance } from "./types";

export type AvatarPose = "desk" | "sit" | "sleep" | "stand";
export type AvatarRoom = "study" | "hearth" | "bedroom";

export interface AvatarSpot {
  room: AvatarRoom;
  at: P3;
  pose: AvatarPose;
  /** Drawn between the desk and the chair, so the chair's back is in front. */
  slot: "desk" | "main";
}

/** The bed's head end (see Bedroom): on the left pillow. */
const BED_Y0 = -UD + 0.05;

/** Busy: a few things due today or overdue, or a lot coming up in the next couple of days. */
export function isBusy(glance: Pick<Glance, "load" | "tasks">): boolean {
  return glance.load >= 2 || glance.tasks.filter((t) => t.tone !== "none").length >= 5;
}

/** Asleep from 11pm until 7am. */
export function asleep(now: Date): boolean {
  const h = now.getHours();
  return h >= 23 || h < 7;
}

/**
 * Where you are in the flat and what you're doing: asleep at night, at the desk when there's a lot
 * on, otherwise curled up on the sofa. Only rooms and furniture you've bought; pure, so the avatar
 * never jumps about between renders.
 */
export function avatarSpot(amb: Pick<Ambience, "now">, glance: Pick<Glance, "load" | "tasks">, owned: Owned, busy = isBusy(glance)): AvatarSpot {
  const home = homeOf(owned);
  if (asleep(amb.now)) {
    if (roomBuilt(owned, "bedroom")) {
      const frame = home.has("bed");
      return { room: "bedroom", at: [1.72, BED_Y0 + 0.52, UZ + (frame ? 0.84 : 0.52)], pose: "sleep", slot: "main" };
    }
    return { room: "study", at: [FUTON.x0 + 0.34, (FUTON.y0 + FUTON.y1) / 2, UZ + 0.38], pose: "sleep", slot: "main" };
  }
  if (busy) {
    if (!home.has("plain-desk")) return { room: "study", at: [6.1, -3.3, UZ + 0.02], pose: "desk", slot: "main" };
    return home.has("desk-chair")
      ? { room: "study", at: [5.825, -3.5, UZ + 1.1], pose: "desk", slot: "desk" }
      : { room: "study", at: [5.85, -3.5, UZ + 0.67], pose: "desk", slot: "main" };
  }
  if (roomBuilt(owned, "hearth")) {
    if (home.has("sofa")) return { room: "hearth", at: [8.1, 2.75, 0.68], pose: "sit", slot: "main" };
    if (home.has("floor-cushions")) return { room: "hearth", at: [7.95, 2.65, 0.16], pose: "sit", slot: "main" };
    return { room: "hearth", at: [7.9, 2.6, 0.02], pose: "sit", slot: "main" };
  }
  if (home.has("reading-nook")) return { room: "study", at: [5.6, -2.55, UZ + 0.26], pose: "sit", slot: "main" };
  return { room: "study", at: [6.4, -2.6, UZ + 0.02], pose: "sit", slot: "main" };
}

/** Where a visiting neighbour stands: in the living room if there is one, else in the study. */
export function visitorSpot(owned: Owned): { room: AvatarRoom; at: P3 } {
  return roomBuilt(owned, "hearth") ? { room: "hearth", at: [9.6, 3.9, 0] } : { room: "study", at: [7.7, -0.75, UZ] };
}
