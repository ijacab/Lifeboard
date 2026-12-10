import { load } from "../src/data/reducer";
import type { AppState } from "../src/data/types";
import { applyOp, type HubMessage, type Op } from "../src/data/protocol";

/** How many recent change ids the hub remembers, to spot one sent twice. */
const REMEMBER = 2000;
/** How many of those a device is told about when it connects. */
const TELL = 300;

export interface Saved {
  rev: number;
  state: AppState;
  recent: string[];
}

/**
 * The household's one copy of the state. Every change goes through the same reducer the app
 * uses, in the order the hub receives them; `rev` counts them so a device can tell when it has
 * missed one.
 */
export class HubCore {
  rev: number;
  state: AppState;
  private recent: string[];
  private seen: Set<string>;

  constructor(saved?: Saved, today = new Date()) {
    this.rev = saved?.rev ?? 0;
    // through load() so an older save gets anything added since
    this.state = load(saved ? JSON.stringify(saved.state) : null, today);
    this.recent = saved?.recent.slice(-REMEMBER) ?? [];
    this.seen = new Set(this.recent);
  }

  /** Apply a change. Undefined if it had already been applied. */
  apply(op: Op): { rev: number; op: Op } | undefined {
    if (this.seen.has(op.id)) return undefined;
    this.state = applyOp(this.state, op);
    this.rev++;
    this.recent.push(op.id);
    this.seen.add(op.id);
    if (this.recent.length > REMEMBER) this.seen.delete(this.recent.shift()!);
    return { rev: this.rev, op };
  }

  snapshot(): Extract<HubMessage, { t: "state" }> {
    return { t: "state", rev: this.rev, state: this.state, recent: this.recent.slice(-TELL) };
  }

  saved(): Saved {
    return { rev: this.rev, state: this.state, recent: this.recent };
  }
}

/** A change from a device, checked enough that a bad one can't break the household's state. */
export function isOp(x: unknown): x is Op {
  if (!x || typeof x !== "object") return false;
  const o = x as Record<string, unknown>;
  return typeof o.id === "string" && o.id.length > 0 && o.id.length <= 100 && typeof o.at === "number" && Number.isFinite(o.at) && (o.tz === undefined || typeof o.tz === "number") && !!o.action && typeof o.action === "object" && typeof (o.action as { type?: unknown }).type === "string";
}
