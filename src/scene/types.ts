import type { ReactNode } from "react";
import type { Ambience } from "../data/environment";
import type { LightEnv } from "./lighting";
import type { LeaveNudge } from "../data/leave";
import type { Owned } from "../data/catalogue";
import type { Sticker } from "../data/gestures";

/** Facts the scene shows at a glance. */
/** One open task as the glance panel and the pinboard show it. */
export interface GlanceTask {
  id: string;
  title: string;
  /** "Today", "Tomorrow", "Thu 12 Dec"…; missing when it has no date. */
  due?: string;
  tone: "overdue" | "today" | "soon" | "none";
  /** "Every Monday", "Weekdays"…; missing when it doesn't repeat. */
  repeat?: string;
}

export interface Glance {
  openTasks: number;
  /** The open tasks most worth seeing, overdue first, then today, then by date, then undated. */
  tasks: GlanceTask[];
  todayLabel: { month: string; day: string; weekday: string };
  nextEvent?: { when: string; title: string };
  /** The "leave by" line for the next timed plan today, when it's close enough to matter. */
  leave?: LeaveNudge;
  /** The two plans after that, within the coming week (the hallway's wide card lists them). */
  later?: { when: string; title: string }[];
  temp?: string;
  /** Fraction of the thermometer filled, 0..1 */
  tempLevel: number;
  clock: { h: number; m: number };
  /** Still to buy: how many, and their names in the order they were added. */
  shopping: { count: number; names: string[] };
  /** Today's Korean word. */
  korean: { ko: string; rom: string; en: string } | null;
  /** What the flat has been given, upgrade by upgrade. */
  home: Owned;
  /** How much is waiting to be done, 0 (nothing) to 4 (a lot), shown as clutter. */
  load: 0 | 1 | 2 | 3 | 4;
  /** Everything due is done. */
  clear: boolean;
  /** Days in a row the list has been cleared. */
  streak: number;
  /** When the list was cleared, as the card says it ("since 14:20"). */
  clearSince?: string;
  points: number;
  /** Plants neighbours have given, for this flat only (never a neighbour's view of it). */
  gifts?: { id: string; from: string }[];
  /** Stickers on the door from the last few days, newest first (also this flat only). */
  stickers?: Sticker[];
}

export interface RoomProps {
  amb: Ambience;
  /** Sky light and every lamp that is on. */
  env: LightEnv;
  lit: boolean;
  glance: Glance;
  cat: ReactNode;
  /** People in this room: at the desk (behind the chair's back), with the cat, or at the front (a visitor). */
  people?: People;
}

export interface People {
  desk?: ReactNode;
  main?: ReactNode;
  front?: ReactNode;
}
