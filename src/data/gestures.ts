/**
 * Small neighbour gestures: a wave, a sticker on the door, a gift plant. Fixed choices only, so
 * there is no text to moderate and nothing private to leak; the service (and the app) share this
 * list. Only a gesture's kind and the two flat ids ever go to the service.
 */

export const STICKERS = ["heart", "star", "flower", "sun", "cat", "nice"] as const;
export type Sticker = (typeof STICKERS)[number];

export type GestureKind = "wave" | `sticker:${Sticker}` | "gift:plant";

export const GESTURE_KINDS: GestureKind[] = ["wave", ...STICKERS.map((s): GestureKind => `sticker:${s}`), "gift:plant"];

export const isGestureKind = (v: unknown): v is GestureKind => typeof v === "string" && (GESTURE_KINDS as string[]).includes(v);

/** What a gift plant costs the giver. */
export const GIFT_COST = 30;

/** Stickers are shown on the door this long; the service keeps gestures a little longer. */
export const STICKER_DAYS = 3;
export const STICKER_MS = STICKER_DAYS * 86_400_000;

/** A gesture as the recipient is given it. */
export interface Gesture {
  id: string;
  /** The sender's flat id. */
  from: string;
  /** The sender's current public name (blank when none). */
  name: string;
  kind: GestureKind;
  at: number;
}

/** The emoji each sticker stands for, in toasts and the picker. */
export const STICKER_EMOJI: Record<Sticker, string> = { heart: "❤️", star: "⭐", flower: "\u{1F338}", sun: "☀️", cat: "\u{1F431}", nice: "\u{1F642}" };

export const STICKER_LABEL: Record<Sticker, string> = { heart: "heart", star: "star", flower: "flower", sun: "sun", cat: "cat", nice: "nice" };

/** "Sam waved 👋", "Sam left a ⭐ on your door", "Sam gave you a plant 🌿". */
export function gestureText(g: Pick<Gesture, "kind" | "name">): string {
  const who = g.name.trim() || "A neighbour";
  if (g.kind === "wave") return `${who} waved \u{1F44B}`;
  if (g.kind === "gift:plant") return `${who} gave you a plant \u{1F33F}`;
  const s = g.kind.slice("sticker:".length) as Sticker;
  return `${who} left a ${STICKER_EMOJI[s] ?? "⭐"} on your door`;
}

/** The stickers still on the door, newest first, a few at most. */
export const DOOR_STICKERS = 4;
export function doorStickers(gestures: Gesture[], now: number, max = DOOR_STICKERS): Sticker[] {
  return gestures
    .filter((g) => g.kind.startsWith("sticker:") && now - g.at < STICKER_MS && g.at <= now + 60_000)
    .sort((a, b) => b.at - a.at)
    .slice(0, max)
    .map((g) => g.kind.slice("sticker:".length) as Sticker);
}

const SEEN_KEY = "lifeboard:gestures-seen";
const SEEN_CAP = 200;

/** Gesture ids this device has already told its owner about. */
export function readSeen(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(SEEN_KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}

export function writeSeen(ids: string[]) {
  try {
    localStorage.setItem(SEEN_KEY, JSON.stringify(ids.slice(-SEEN_CAP)));
  } catch {
    // full storage: a toast may show twice, which is harmless
  }
}

/** Of what just arrived, what this device hasn't seen yet, oldest first. */
export const unseen = (got: Gesture[], seen: string[]): Gesture[] => {
  const had = new Set(seen);
  return got.filter((g) => !had.has(g.id)).sort((a, b) => a.at - b.at);
};
