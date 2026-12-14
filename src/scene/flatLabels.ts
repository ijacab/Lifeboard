import type { Home } from "../data/catalogue";
import { FIXED, flatWord, type FlatWord } from "../data/flatWords";
import { iso, type P3, type Rect } from "../iso/projection";
import { CATALOGUE } from "../data/catalogue";
import type { RoomId } from "../data/types";
import { BAY, GD, LOFT_X, UZ } from "./geometry";

/**
 * Where each word's tag floats: a point just above the thing, in world units, read off where the
 * room components draw it. Listed most useful first: when tags would overlap on screen, the one
 * earlier in this list wins, so a bed beats the nightstand beside it and rugs and rooms come last.
 */
const ANCHORS: { id: string; at: P3 }[] = [
  // the big pieces
  { id: "bed", at: [2.3, -3.4, UZ + 0.95] },
  { id: "sofa", at: [7.6, 2.3, 1.5] },
  { id: "plain-desk", at: [6.05, -4.5, UZ + 1.6] },
  { id: "bookcase", at: [8.3, -4.7, UZ + 3.4] },
  { id: "dining", at: [1.9, 4.6, 1.75] },
  { id: "folding-table", at: [1.8, 4.75, 1.55] },
  { id: "wardrobe", at: [0.3, -0.85, UZ + 3.1] },
  { id: "fridge", at: [4.15, 0.4, 4.1] },
  { id: "lounge-chair", at: [8.35, -2.45, UZ + 1.4] },
  { id: "sideboard", at: [6.1, 0.35, 1.15] },
  { id: "low-table", at: [7.7, 4.1, 0.75] },
  { id: "terrace-bench", at: [11.45, -2.45, UZ + 1.1] },
  { id: "desk-chair", at: [5.4, -3.95, UZ + 1.5] },
  { id: "reading-nook", at: [5.9, -2.3, UZ + 0.95] },
  { id: "foot-bench", at: [2.3, -1.45, UZ + 0.8] },
  { id: "nightstands", at: [3.9, -4.7, UZ + 0.85] },
  // plants, lamps and the rest
  { id: "monstera", at: [5.75, 4.95, 2.4] },
  { id: "rubber-plant", at: [9.5, -4.6, UZ + 2.75] },
  { id: "bamboo", at: [13.5, -4.7, UZ + 3.2] },
  { id: "snake-plant", at: [0.45, 6.55, 1.8] },
  { id: "fern", at: [4.15, -0.45, UZ + 1.45] },
  { id: "stone-lantern", at: [13.85, -1.95, UZ + 1.6] },
  { id: "gravel-garden", at: [13.6, -1.5, UZ + 0.4] },
  { id: "paper-lamp", at: [9.3, 1.5, 2.3] },
  { id: "pendant", at: [1.85, 5.15, 2.9] },
  { id: "bedside-lamp", at: [4.0, -4.6, UZ + 1.45] },
  { id: "curtain", at: [0.1, 6.4, 4.1] },
  { id: "floor-cushions", at: [6.0, 4.15, 0.45] },
  { id: "table-things", at: [2.35, 5.15, 2.0] },
  { id: "bud-vase", at: [0.7, -4.58, UZ + 1.0] },
  { id: "watering-can", at: [11.75, -0.55, UZ + 0.75] },
  // the things the rooms always have
  { id: "pinboard", at: [6.0, -5.0, UZ + 3.9] },
  { id: "counter", at: [1.5, 0.4, 2.1] },
  { id: "clock", at: [6.15, 0.0, 4.0] },
  { id: "window", at: [0.0, 3.0, 3.6] },
  { id: "stairs", at: [8.4, 0.4, 3.0] },
  { id: "door", at: [LOFT_X, -2.5, UZ + 3.1] },
  { id: "thermometer", at: [11.55, -5.5, UZ + 3.5] },
  { id: "aircon", at: [10.2, -5.4, UZ + 1.3] },
  { id: "laundry", at: [13.7, -3.55, UZ + 2.7] },
  // rugs and the rooms themselves
  { id: "bedroom-rug", at: [1.4, -3.0, UZ + 0.3] },
  { id: "study-rug", at: [6.9, -2.1, UZ + 0.3] },
  { id: "living-rug", at: [7.7, 3.8, 0.3] },
  { id: "runner", at: [2.5, 1.95, 0.3] },
  { id: "room-study", at: [8.0, -1.0, UZ + 2.2] },
  { id: "room-bedroom", at: [2.0, -1.0, UZ + 2.0] },
  { id: "room-hearth", at: [8.5, GD - 0.8, 2.6] },
  { id: "room-kitchen", at: [2.5, GD + BAY.d - 0.6, 2.6] },
  { id: "room-attic", at: [12.5, -1.0, UZ + 1.8] },
];

/** The room each fixed thing is in, and whether a room is built (the study always is). */
const FIXED_ROOM = new Map(FIXED.map((f) => [f.id, f.room]));

/** Whether this thing is in the flat now: bought, or one the rooms come with once they're built. */
function present(id: string, home: Home): boolean {
  const room = FIXED_ROOM.get(id);
  if (id === "cat") return true;
  if (id === "door") return home.has("room-bedroom"); // the glass doors are the bedroom's
  if (room) return room === "study" || home.has(`room-${room}`);
  if (id === "room-study") return true;
  // the folding table is swapped for the oak table when it's bought
  if (id === "folding-table") return home.has(id) && !home.has("dining");
  return home.has(id);
}

export interface Tag {
  id: string;
  word: FlatWord;
  /** The anchor on screen, in the scene's own units (the drawing's user units). */
  at: [number, number];
}

const ROOM_OF = new Map<string, RoomId>([...CATALOGUE.map((u) => [u.id, u.room] as const), ...FIXED.map((f) => [f.id, f.room] as const)]);

/** The room a tag is in: the room itself for a room's own tag, none for the cat. */
export function roomOfTag(id: string): RoomId | undefined {
  return id.startsWith("room-") ? (id.slice(5) as RoomId) : ROOM_OF.get(id);
}

/**
 * Every tag the flat could show, most useful first, with the cat's tag where it is now. With a
 * room `focus`ed (zoomed into), that room's things come first, whatever is beside it.
 */
export function tagsFor(home: Home, cat?: P3, focus?: RoomId | null): Tag[] {
  const out: Tag[] = [];
  const add = (id: string, at: P3) => {
    const word = flatWord(id);
    if (word && present(id, home)) out.push({ id, word, at: iso(at) as [number, number] });
  };
  // the cat comes after the big furniture but before the small things
  const catAt: P3 | undefined = cat && [cat[0], cat[1], cat[2] + 0.45];
  for (const a of ANCHORS) {
    if (a.id === "desk-chair" && catAt) add("cat", catAt);
    add(a.id, a.at);
  }
  if (!focus) return out;
  // `sort` is stable, so each group keeps its order
  return out.sort((a, b) => Number(roomOfTag(b.id) === focus) - Number(roomOfTag(a.id) === focus));
}

export interface TagBox {
  /** Centre of the tag's bottom edge on screen (the pointer's tip), in px. */
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Sizes in px for the tag at a given look: Hangul line over English line. */
export interface TagSize {
  ko: number;
  en: number;
}

/** A rough width of text in px: Hangul and wide characters are about a full em, Latin about half. */
export function textWidth(text: string, px: number): number {
  let w = 0;
  for (const ch of text) w += /[ᄀ-ᇿ㄰-㆏가-힣]/.test(ch) ? px * 1.0 : px * 0.56;
  return w;
}

/** The tag's size in px: the wider of its two lines plus padding. */
export function tagBox(word: FlatWord, size: TagSize): { w: number; h: number } {
  const w = Math.max(textWidth(word.ko, size.ko), textWidth(word.en, size.en)) + 10;
  return { w: Math.ceil(w), h: Math.ceil(size.ko * 1.2 + size.en * 1.25 + 7) };
}

/** How tall the pointer under the tag is, in px. */
export const POINTER = 5;

/**
 * Which tags to show: walks them in order and keeps one if it lies inside `area` and doesn't
 * touch one already kept (greedy, in screen px). `scale` is px per drawing unit, and `view`
 * the viewBox, so the anchor's place on screen is known.
 */
export function placeTags(tags: Tag[], view: Rect, scale: number, offset: [number, number], area: Rect, size: TagSize, gap = 3): { tag: Tag; box: TagBox }[] {
  const kept: { tag: Tag; box: TagBox }[] = [];
  const taken: { l: number; t: number; r: number; b: number }[] = [];
  for (const tag of tags) {
    const { w, h } = tagBox(tag.word, size);
    const x = (tag.at[0] - view.x) * scale + offset[0];
    const y = (tag.at[1] - view.y) * scale + offset[1];
    // the tag stands on its pointer above the anchor
    const r = { l: x - w / 2, t: y - POINTER - h, r: x + w / 2, b: y };
    if (r.l < area.x || r.r > area.x + area.w || r.t < area.y || r.b > area.y + area.h) continue;
    if (taken.some((o) => r.l < o.r + gap && r.r + gap > o.l && r.t < o.b + gap && r.b + gap > o.t)) continue;
    taken.push(r);
    kept.push({ tag, box: { x, y, w, h } });
  }
  return kept;
}
