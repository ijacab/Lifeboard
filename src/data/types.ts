import type { Look } from "./look";
export type RoomId = "attic" | "study" | "kitchen" | "hearth" | "bedroom";

/** Rooms that open a sheet: all of them. */
export type SheetRoom = RoomId;

/** How a task comes back once it's done. Weekly tasks may name weekdays (0 Sunday … 6 Saturday). */
export interface Repeat {
  kind: "daily" | "weekly" | "monthly";
  /** Every 1, 2, 3… days, weeks or months. */
  every: number;
  days?: number[];
}

export interface Task {
  id: string;
  title: string;
  done: boolean;
  /** Local date, YYYY-MM-DD */
  due?: string;
  createdAt: number;
  doneAt?: number;
  repeat?: Repeat;
  /** For a repeating task: when it was last done. */
  lastDoneAt?: number;
  /** For a repeating task: how many times in a row it's been done on time. */
  streak?: number;
  /** The points its last tick brought, so undoing the tick can take exactly those back. */
  earnRef?: string;
}

/** One line in the points book: something earned, or something bought. */
export interface LedgerEntry {
  at: number;
  /** Local date, for the daily limit. */
  day: string;
  /** Negative for a purchase. */
  pts: number;
  why: "task" | "clear" | "buy" | "gift" | "give";
  /** Lines with the same ref came from one tick or one purchase, and go back together. */
  ref: string;
  task?: string;
  item?: string;
  note?: string;
}

/** Points to spend on the flat, and what's been bought. */
export interface Game {
  points: number;
  /** Every point ever earned; sets the level. */
  lifetime: number;
  /** Steps owned of each upgrade. */
  owned: Record<string, number>;
  ledger: LedgerEntry[];
  /** Set once the flat runs on the one-room start (2): an older save is started over when it loads. */
  start?: number;
}

export type Aisle = "produce" | "bakery" | "dairy" | "meat" | "pantry" | "frozen" | "drinks" | "household" | "other";

export interface ShopItem {
  id: string;
  name: string;
  /** As written: "2", "x12", "500 g". */
  qty?: string;
  aisle: Aisle;
  /** In the trolley. */
  got: boolean;
  addedAt: number;
}

/** What's been bought before, for the "usuals". */
export interface ShopHistory {
  name: string;
  count: number;
  last: number;
}

/** Korean study: words marked by hand, and each reviewed word's Leitner box (1 to 5). */
export interface KoreanProgress {
  marks: Record<string, "known" | "learning">;
  box: Record<string, number>;
  /** The day (YYYY-MM-DD) the words began: the commonest come first from here. */
  start?: string;
}

export interface CalEvent {
  id: string;
  title: string;
  /** Local date, YYYY-MM-DD */
  date: string;
  /** HH:MM, empty means all day */
  start?: string;
  end?: string;
  /** Minutes to get there, when it differs from the household's usual ("dentist, 20 minutes away"). */
  travel?: number;
}

export interface Place {
  name: string;
  detail?: string;
  lat: number;
  lon: number;
}

export interface Settings {
  unit: "c" | "f";
  clock: "12" | "24";
  /** A chosen town. When missing, Melbourne, unless `followLocation` asks for the browser's location. */
  place?: Place;
  followLocation?: boolean;
  /** Hallway display: big glance info, controls that hide when idle, drift and night dimming. */
  kiosk: boolean;
  /** Quiet hours for the hallway display, "HH:MM". Dimmed from `dimFrom` until `dimTo`. */
  dimFrom: string;
  dimTo: string;
  /** Voice commands, recognised on this device. */
  voice: boolean;
  /** The Korean word's meaning: shown, or hidden until tapped. */
  /** Usual minutes to get to a plan, for the "leave by" line; unset, 30. */
  travel?: number;
  koreanMeaning: "show" | "tap";
  /** A speaker button beside the word on the hallway card. */
  koreanCardAudio: boolean;
  /** Read today's word aloud when the Korean sheet opens. */
  koreanAutoSay: boolean;
  /** Where Coles specials are looked up: the nearest Coles to this postcode. */
  colesPostcode: string;
  /** Your avatar: how it looks (neighbours see it too). Unset: the default look. */
  look?: Look;
  /** The flat drawn as pixel art (the default) or smooth. This screen's own, like `kiosk`. */
  pixel?: boolean;
  /** Screen pixels per art pixel, 1 (most detail) to 4 (chunkiest); unset, 2. */
  pixelSize?: number;
  /** Dress the flat for Christmas, New Year, Seollal, Chuseok and Halloween. The household's; unset, on. */
  seasonal?: boolean;

  /** Korean tags (Hangul, with the English under it) on the things in the flat. This screen's own; unset: off. */
  flatLabels?: boolean;
  /** The flat drawn as a house, or a plain list of everything instead. This screen's own; unset: the house. */
  view?: "house" | "list";
  /** Light or dark pages, or whichever the device itself is set to. This screen's own; unset: light. */
  theme?: "light" | "dark" | "system";
}

/** A lamp the user switched by hand. It holds until the automatic state changes. */
export interface LampOverride {
  on: boolean;
  autoWas: boolean;
}

export interface AppState {
  version: 3;
  tasks: Task[];
  events: CalEvent[];
  settings: Settings;
  lamps: Partial<Record<RoomId, LampOverride>>;
  shopping: ShopItem[];
  shopHistory: ShopHistory[];
  korean: KoreanProgress;
  /** When the to-do list last became empty; unset while anything is left. */
  clearSince?: number;
  /** The days (YYYY-MM-DD) on which everything got done, newest last, for the streak. */
  clearDays: string[];
  game: Game;
  /** Sharing the flat (never anything else) with friends' neighbourhoods. */
  neighbourhood: Neighbourhood;
  /** Things to look out for in Coles's specials. */
  watch: WatchItem[];
  /** What neighbours have given this flat (only plants so far), oldest first and capped. */
  gifts: Gift[];
}

/** A gift from a neighbour: the gesture's id (so it's added once), their name when it came, what it is, and when. */
export interface Gift {
  id: string;
  from: string;
  kind: "plant";
  at: number;
}

/** Something to look out for on special, as it was typed: "rokeby protein smoothies". */
export interface WatchItem {
  id: string;
  term: string;
  addedAt: number;
  /** Coles products that turned up for it but aren't it ("Not this"). */
  not?: string[];
}

/**
 * This household's flat as friends see it. The id and secret are made the first time it's
 * shared; the secret only lets this household change its own flat's public snapshot.
 */
export interface Neighbourhood {
  flatId?: string;
  secret?: string;
  /** The flat's name as others see it; blank shows as "A neighbour". */
  name: string;
  /** The neighbourhoods it's in, as their invite codes. */
  hoods: { code: string; name: string }[];
  /** The one-time "find your neighbours" card has been seen to (acted on or put away). */
  nudged?: boolean;
}
