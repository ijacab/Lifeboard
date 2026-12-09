import { reducer, type Action } from "./reducer";
import type { AppState } from "./types";
import type { HubMessage, Op } from "./protocol";

/**
 * Keeps this device's view of the state in step with the home hub's.
 *
 * Changes made here show at once: they're applied to the last state the hub confirmed and held
 * as pending until the hub sends them back (to every device, in the order it applied them).
 * The view is always the confirmed state with the pending changes on top, so a change from the
 * phone and one from the hallway screen land in the same order everywhere. If a change from the
 * hub is missed (its number skips one), the device asks for the whole state again.
 */
export class SyncEngine {
  confirmed: AppState;
  rev: number;
  pending: Op[];
  view: AppState;
  /** Whether the hub has answered since the connection opened; until then, changes wait. */
  private ready = false;

  constructor(
    start: { state: AppState; rev?: number; pending?: Op[] },
    private readonly out: (msg: { t: "hello" } | { t: "op"; op: Op }) => void,
  ) {
    this.confirmed = start.state;
    this.rev = start.rev ?? -1;
    this.pending = start.pending ?? [];
    this.view = this.replay();
  }

  private replay(): AppState {
    return this.pending.reduce((s, op) => reducer(s, op.action, op.at), this.confirmed);
  }

  /** A change made on this device. */
  dispatch(action: Action, id: string, at = Date.now()): AppState {
    const op: Op = { id, at, action };
    this.pending.push(op);
    this.view = reducer(this.view, action, at);
    if (this.ready) this.out({ t: "op", op });
    return this.view;
  }

  /** The connection to the hub opened: ask for its state; pending changes follow once it's here. */
  opened() {
    this.ready = false;
    this.out({ t: "hello" });
  }

  closed() {
    this.ready = false;
  }

  /** Something from the hub. Returns whether the view changed. */
  receive(msg: HubMessage): boolean {
    if (msg.t === "state") {
      const recent = new Set(msg.recent);
      this.confirmed = msg.state;
      this.rev = msg.rev;
      // changes the hub already has (sent before a dropped connection) mustn't be applied twice
      this.pending = this.pending.filter((op) => !recent.has(op.id));
      this.view = this.replay();
      this.ready = true;
      for (const op of this.pending) this.out({ t: "op", op });
      return true;
    }
    if (msg.t === "op") {
      if (msg.rev <= this.rev) return false;
      if (msg.rev !== this.rev + 1) {
        // missed one: start again from the hub's whole state
        this.opened();
        return false;
      }
      this.confirmed = reducer(this.confirmed, msg.op.action, msg.op.at);
      this.rev = msg.rev;
      const mine = this.pending.findIndex((op) => op.id === msg.op.id);
      if (mine >= 0) this.pending.splice(mine, 1);
      // with nothing pending the view is exactly the hub's; otherwise replay what's still on its way
      this.view = this.pending.length ? this.replay() : this.confirmed;
      return true;
    }
    if (msg.t === "ack") {
      const mine = this.pending.findIndex((op) => op.id === msg.id);
      if (mine >= 0) this.pending.splice(mine, 1);
      if (msg.rev > this.rev) this.opened();
      else this.view = this.replay();
      return true;
    }
    return false;
  }
}
