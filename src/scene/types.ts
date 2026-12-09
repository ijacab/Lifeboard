import type { ReactNode } from "react";
import type { Ambience } from "../data/environment";
import type { LightEnv } from "./lighting";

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
  temp?: string;
  /** Fraction of the thermometer filled, 0..1 */
  tempLevel: number;
  clock: { h: number; m: number };
  /** Still to buy: how many, and their names in the order they were added. */
  shopping: { count: number; names: string[] };
  /** Today's Korean word. */
  korean: { ko: string; rom: string; en: string };
}

export interface RoomProps {
  amb: Ambience;
  /** Sky light and every lamp that is on. */
  env: LightEnv;
  lit: boolean;
  glance: Glance;
  cat: ReactNode;
}
