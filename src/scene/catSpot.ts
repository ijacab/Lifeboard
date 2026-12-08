import type { Ambience } from "../data/environment";
import type { P3 } from "../iso/projection";
import type { CatPose } from "./Cat";
import { UZ } from "./geometry";

export type CatRoom = "kitchen" | "hearth" | "nook" | "study";

export interface CatSpot {
  room: CatRoom;
  at: P3;
  pose: CatPose;
}

const SPOTS = {
  pouf: { room: "hearth", at: [7.3, 2.75, 0.2], pose: "sleep" },
  chair: { room: "kitchen", at: [1.4, 2.9, 1.14], pose: "sit" },
  bench: { room: "nook", at: [11.3, -4.0, UZ + 0.87], pose: "sit" },
  benchNap: { room: "nook", at: [11.5, -4.0, UZ + 0.87], pose: "sleep" },
  beanbag: { room: "study", at: [8.95, -2.3, UZ + 0.95], pose: "sleep" },
} satisfies Record<string, CatSpot>;

const WET = ["drizzle", "rain", "storm", "snow", "fog"];

/** Where the cat is, from the time of day and the weather. Pure, so the cat never jitters between renders. */
export function catSpot(amb: Ambience): CatSpot {
  const hour = amb.now.getHours();
  const warm = amb.temp === undefined || amb.temp >= 12;
  if (amb.phase === "night") return SPOTS.pouf;
  if (WET.includes(amb.sky)) return SPOTS.pouf;
  if (hour < 11) return SPOTS.chair;
  if ((amb.phase === "golden" || amb.phase === "dusk") && warm) return SPOTS.bench;
  if (amb.sky === "clear" && warm && hour < 16) return SPOTS.benchNap;
  if (amb.phase === "dusk") return SPOTS.pouf;
  return SPOTS.beanbag;
}
