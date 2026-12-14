import type { Task } from "../data/types";

/** What the avatar does: a hop for a tick, a celebration when the list clears, a puff of z's when asleep. */
export type ReactionKind = "hop" | "celebrate" | "puff";

export interface Reaction {
  /** A new one each time, so the same kind twice in a row still replays. */
  id: number;
  kind: ReactionKind;
}

/** How long each plays, in ms (the overlay's CSS runs to the same lengths). */
export const REACTION_MS: Record<ReactionKind, number> = { hop: 1100, celebrate: 3200, puff: 1900 };

/**
 * A tick only counts if it happened a moment ago: a change that arrives from another device (or
 * the first load) carries an older time, and shouldn't make the avatar jump.
 */
export const FRESH_MS = 8000;

/** When each task was last ticked (a repeating task keeps `lastDoneAt`, a one-off `doneAt`). */
export function doneStamps(tasks: Pick<Task, "id" | "doneAt" | "lastDoneAt">[]): Map<string, number> {
  const out = new Map<string, number>();
  for (const t of tasks) {
    const at = Math.max(t.doneAt ?? 0, t.lastDoneAt ?? 0);
    if (at > 0) out.set(t.id, at);
  }
  return out;
}

/**
 * Whether a task was ticked just now: some task's stamp is newer than before and recent. `before`
 * is null on the first look (the state as loaded), which never counts; undoing a tick lowers or
 * removes a stamp, which doesn't either.
 */
export function ticked(before: Map<string, number> | null, tasks: Pick<Task, "id" | "doneAt" | "lastDoneAt">[], now: number): boolean {
  if (!before) return false;
  for (const [id, at] of doneStamps(tasks)) if (at > (before.get(id) ?? 0) && now - at < FRESH_MS) return true;
  return false;
}

/**
 * Whether the list has just become clear: it wasn't (`before` undefined) and is now (`since` is
 * when). `before` is null on the first look, which never counts.
 */
export function cleared(before: number | undefined | null, since: number | undefined, now: number): boolean {
  return before === undefined && since !== undefined && now - since < FRESH_MS;
}

/** What to do about it: the bigger moment wins; asleep, only a puff of z's. */
export function reactionFor(tick: boolean, clear: boolean, sleeping: boolean): ReactionKind | null {
  if (!tick && !clear) return null;
  if (sleeping) return "puff";
  return clear ? "celebrate" : "hop";
}
