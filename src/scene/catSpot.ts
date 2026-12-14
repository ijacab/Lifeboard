import type { Ambience } from "../data/environment";
import type { P3 } from "../iso/projection";
import type { CatPose } from "./Cat";
import { FULL, homeOf, roomBuilt, type Owned } from "../data/catalogue";
import { FUTON, UZ } from "./geometry";
import type { AvatarSpot } from "./avatarSpot";
import { seeded } from "./seeded";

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

/** Where the cat goes instead when the furniture it likes isn't bought yet: a cushion, the floor, the mattress. */
const BARE = {
  pouf: { room: "hearth", at: [7.9, 2.6, 0.16], pose: "sleep" },
  chair: { room: "kitchen", at: [2.2, 6.3, 0.02], pose: "sit" },
  bench: { room: "attic", at: [11.3, -2.35, UZ + 0.02], pose: "sit" },
  benchNap: { room: "attic", at: [11.5, -2.35, UZ + 0.02], pose: "sleep" },
  beanbag: { room: "study", at: [5.8, -2.05, UZ + 0.02], pose: "sleep" },
  bed: { room: "bedroom", at: [2.75, -2.4, UZ + 0.46], pose: "sleep" },
} satisfies Record<keyof typeof SPOTS, CatSpot>;

/** Curled up on the mattress on the study floor, before there's a bedroom. */
const MATTRESS: CatSpot = { room: "study", at: [FUTON.x0 + 1.5, (FUTON.y0 + FUTON.y1) / 2, UZ + 0.3], pose: "sleep" };

/** Which upgrade each spot needs (the dining bench is the second tier of the dining set). */
const NEEDS: Record<keyof typeof SPOTS, [string, number]> = {
  pouf: ["sofa", 1],
  chair: ["dining", 2],
  bench: ["terrace-bench", 1],
  benchNap: ["terrace-bench", 1],
  beanbag: ["reading-nook", 1],
  bed: ["bed", 1],
};

/** A repeatable number for this hour of this date, the same on every device. */
function hourSeed(now: Date, salt: number): number {
  const day = now.getFullYear() * 400 + now.getMonth() * 32 + now.getDate();
  return seeded(day * 24 + now.getHours(), salt);
}

/** About one hour in three, the cat curls up beside you when you're relaxing. */
export function curlsUpBeside(now: Date): boolean {
  return hourSeed(now, 3) < 1 / 3;
}

/** About two nights in three, the cat sleeps at the foot of the bed (the night counts from the evening). */
export function sleepsOnBed(now: Date): boolean {
  const evening = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (now.getHours() < 12 ? 1 : 0));
  return seeded(evening.getFullYear() * 400 + evening.getMonth() * 32 + evening.getDate(), 5) < 2 / 3;
}

/**
 * The spot next to where you're relaxing: on the sofa beside you, by your cushion, or by the
 * nook, at your height. Null when you aren't sitting about.
 */
export function besideYou(me: AvatarSpot): CatSpot | null {
  if (me.pose !== "sit") return null;
  const [x, y, z] = me.at;
  if (me.room === "hearth") return { room: "hearth", at: [x - 1.05, y + 0.2, z], pose: "sleep" };
  // the reading nook's beanbag is where the cat already likes; bare floor leaves room on the left
  if (z > UZ + 0.1) return { room: "study", at: [x + 0.25, y + 0.5, z], pose: "sleep" };
  return { room: "study", at: [x - 0.75, y + 0.3, z], pose: "sleep" };
}

/**
 * Where the cat is, from the time of day, the weather and the furniture you own. Pure, so the cat
 * never jitters between renders. Given where you are (`me`), the cat sometimes keeps you company:
 * curled up beside you when you're relaxing, and on only some nights at the foot of your bed.
 */
export function catSpot(amb: Ambience, owned: Owned = FULL, me?: AvatarSpot | null): CatSpot {
  const home = homeOf(owned);
  if (me && curlsUpBeside(amb.now)) {
    const next = besideYou(me);
    if (next) return next;
  }
  let key = pick(amb);
  if (me && key === "bed" && me.pose === "sleep" && !sleepsOnBed(amb.now)) key = "pouf";
  // only rooms that are built: bedtime on the study's mattress, anything else in the study
  if (!roomBuilt(owned, SPOTS[key].room)) {
    if (key === "bed") return MATTRESS;
    key = "beanbag";
  }
  const [id, tier] = NEEDS[key];
  return home.tier(id) >= tier ? SPOTS[key] : BARE[key];
}

function pick(amb: Ambience): keyof typeof SPOTS {
  const hour = amb.now.getHours();
  const warm = amb.temp === undefined || amb.temp >= 12;
  if (amb.phase === "night") return hour >= 22 || hour < 6 ? "bed" : "pouf";
  if (WET.includes(amb.sky)) return "pouf";
  if (hour < 11) return "chair";
  if ((amb.phase === "golden" || amb.phase === "dusk") && warm) return "bench";
  if (amb.sky === "clear" && warm && hour < 16) return "benchNap";
  if (amb.phase === "dusk") return "pouf";
  return "beanbag";
}
