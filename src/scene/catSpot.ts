import type { Ambience } from "../data/environment";
import type { P3 } from "../iso/projection";
import type { CatPose } from "./Cat";
import { UZ } from "./geometry";

export type CatRoom = "kitchen" | "hearth" | "attic" | "study" | "bedroom";

export interface CatSpot {
  room: CatRoom;
  at: P3;
  pose: CatPose;
}

const SPOTS = {
  // the sofa cushion, the dining bench, the terrace bench, the study's floor cushion, the bed
  pouf: { room: "hearth", at: [7.15, 2.95, 0.68], pose: "sleep" },
  chair: { room: "kitchen", at: [2.2, 6.3, 0.82], pose: "sit" },
  bench: { room: "attic", at: [11.3, -2.35, UZ + 0.85], pose: "sit" },
  benchNap: { room: "attic", at: [11.5, -2.35, UZ + 0.85], pose: "sleep" },
  beanbag: { room: "study", at: [5.8, -2.05, UZ + 0.26], pose: "sleep" },
  // curled up at the foot of the bed, late at night
  bed: { room: "bedroom", at: [2.75, -2.4, UZ + 0.78], pose: "sleep" },
} satisfies Record<string, CatSpot>;

const WET = ["drizzle", "rain", "storm", "snow", "fog"];

/** Where the cat is, from the time of day and the weather. Pure, so the cat never jitters between renders. */
export function catSpot(amb: Ambience): CatSpot {
  const hour = amb.now.getHours();
  const warm = amb.temp === undefined || amb.temp >= 12;
  if (amb.phase === "night") return hour >= 22 || hour < 6 ? SPOTS.bed : SPOTS.pouf;
  if (WET.includes(amb.sky)) return SPOTS.pouf;
  if (hour < 11) return SPOTS.chair;
  if ((amb.phase === "golden" || amb.phase === "dusk") && warm) return SPOTS.bench;
  if (amb.sky === "clear" && warm && hour < 16) return SPOTS.benchNap;
  if (amb.phase === "dusk") return SPOTS.pouf;
  return SPOTS.beanbag;
}
