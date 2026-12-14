/**
 * Adding to Lifeboard from a phone without opening it: an iPhone Shortcut ("Hey Siri, Lifeboard")
 * or the Android home-screen widget sends the sentence it heard, and the service works it out
 * here, the same way the app's voice panel does (commands.ts, outcome.ts), against the home's
 * state, then applies the changes as ordinary changes so every device sees them at once.
 *
 * The service runs in UTC, but "tomorrow" and "Friday at 3" mean the phone's days and hours, so
 * the sentence is read in the zone the phone gave when its key was made.
 */
import type { Action } from "./reducer";
import type { AppState } from "./types";
import type { Op } from "./protocol";
import { parseCommand } from "./commands";
import { outcome } from "../voice/outcome";

/** At most this much of what was heard is read. */
export const QUICK_MAX = 300;

/** "Undo", "undo that", "cancel that", "take that back", "scratch that". */
const UNDO_RE = /^(?:(?:hey |ok |okay )?lifeboard,? )?(?:please )?(?:undo|cancel|scratch|take (?:it|that) back|never ?mind)(?: (?:it|that|the last (?:one|thing)))?(?: please)?[.!]?$/i;

export const isUndo = (said: string) => UNDO_RE.test(said.trim());

/** Whether a time zone name (from the phone) is one this runtime knows. */
export function zoneOk(zone: unknown): zone is string {
  if (typeof zone !== "string" || zone.length > 64 || !/^[A-Za-z0-9_+\-/]+$/.test(zone)) return false;
  try {
    new Intl.DateTimeFormat("en", { timeZone: zone });
    return true;
  } catch {
    return false;
  }
}

/** The wall clock in `zone` at `ms`, as its parts. */
function wallParts(ms: number, zone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: zone,
    hourCycle: "h23",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    second: "numeric",
  }).formatToParts(new Date(ms));
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? 0);
  return { y: get("year"), mo: get("month"), d: get("day"), h: get("hour") % 24, mi: get("minute"), s: get("second") };
}

/** Minutes east of UTC in `zone` at `ms` (what a change's `tz` holds). */
export function zoneOffset(ms: number, zone: string): number {
  const p = wallParts(ms, zone);
  return Math.round((Date.UTC(p.y, p.mo - 1, p.d, p.h, p.mi, p.s) - Math.floor(ms / 1000) * 1000) / 60_000);
}

/**
 * A Date whose local fields (getHours, getDay…) read as the wall clock in `zone` at `ms`, in
 * whatever zone this code runs: what parseCommand and outcome expect of "now".
 */
export function wallClock(ms: number, zone: string): Date {
  const p = wallParts(ms, zone);
  return new Date(p.y, p.mo - 1, p.d, p.h, p.mi, p.s);
}

export interface QuickResult {
  /** The changes to apply, in order. */
  ops: Op[];
  /** One sentence to say back. */
  said: string;
  ok: boolean;
  /** What would take it back, for "undo". */
  undo?: Action[];
}

/** Work out what a sentence asks for and the changes that do it. Pure, apart from `newId`. */
export function quickAdd(state: AppState, heard: string, ms: number, zone: string, newId: () => string): QuickResult {
  const text = heard.replace(/\s+/g, " ").trim().slice(0, QUICK_MAX);
  if (!text) return { ops: [], said: "I didn't catch anything.", ok: false };
  const wall = wallClock(ms, zone);
  const cmd = parseCommand(text, wall);
  const o = outcome(cmd, { state, now: wall, newId });
  // the actions carry the wall clock's moment as "now"; changes happen at the real one
  const real = (a: Action): Action => ("now" in a && a.now === wall.getTime() ? ({ ...a, now: ms } as Action) : a);
  const tz = zoneOffset(ms, zone);
  return {
    ops: o.actions.map((a) => ({ id: newId(), at: ms, tz, action: real(a) })),
    said: cmd.kind === "unknown" ? `${o.said}. Try “add milk” or “dentist on Friday at 3”.` : o.said,
    ok: o.ok,
    undo: o.undo?.map(real),
  };
}

/** The changes that take back the last quick add, as changes made now. */
export function quickUndo(undo: Action[], ms: number, zone: string, newId: () => string): Op[] {
  const tz = zoneOffset(ms, zone);
  return undo.map((action) => ({ id: newId(), at: ms, tz, action }));
}
