import type { ReactNode } from "react";
import type { Ambience } from "../data/environment";

/** Facts the scene shows at a glance. */
export interface Glance {
  openTasks: number;
  todayLabel: { month: string; day: string; weekday: string };
  nextEvent?: { when: string; title: string };
  temp?: string;
  /** Fraction of the thermometer filled, 0..1 */
  tempLevel: number;
  clock: { h: number; m: number };
}

export interface RoomProps {
  amb: Ambience;
  lit: boolean;
  glance: Glance;
  cat: ReactNode;
}
