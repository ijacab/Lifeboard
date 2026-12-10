import { describe, expect, it } from "vitest";
import { HubCore } from "../server/core";
import { SyncEngine } from "../src/data/sync";
import { initialState, type Action } from "../src/data/reducer";
import type { HubMessage } from "../src/data/protocol";

/** A hub and devices wired together by hand, so the test decides what arrives when. */
function household() {
  const hub = new HubCore();
  const devices: { engine: SyncEngine; inbox: HubMessage[]; online: boolean }[] = [];
  const device = () => {
    const d = { engine: undefined as unknown as SyncEngine, inbox: [] as HubMessage[], online: true };
    d.engine = new SyncEngine({ state: initialState }, (msg) => {
      if (!d.online) return;
      if (msg.t === "hello") d.inbox.push(hub.snapshot());
      else {
        const done = hub.apply(msg.op);
        if (!done) d.inbox.push({ t: "ack", id: msg.op.id, rev: hub.rev });
        else for (const other of devices) if (other.online) other.inbox.push({ t: "op", ...done });
      }
    });
    devices.push(d);
    return d;
  };
  /** Deliver everything waiting, until nothing is left. */
  const settle = () => {
    for (let moved = true; moved; ) {
      moved = false;
      for (const d of devices) {
        while (d.inbox.length) {
          d.engine.receive(d.inbox.shift()!);
          moved = true;
        }
      }
    }
  };
  return { hub, device, settle };
}

let n = 0;
const add = (title: string): Action => ({ type: "task/add", id: `t${++n}`, title, now: 1_765_000_000_000 + n });
const titles = (e: SyncEngine) => e.view.tasks.map((t) => t.title);

describe("sync", () => {
  it("shows a change at once, then everywhere", () => {
    const h = household();
    const phone = h.device();
    const hall = h.device();
    phone.engine.opened();
    hall.engine.opened();
    h.settle();
    phone.engine.dispatch({ id: "a", at: Date.now(), action: add("Bins out") });
    // the phone shows it before the hub has answered
    expect(titles(phone.engine)).toEqual(["Bins out"]);
    h.settle();
    expect(titles(hall.engine)).toEqual(["Bins out"]);
    expect(phone.engine.pending).toHaveLength(0);
    expect(phone.engine.view).toEqual(h.hub.state);
  });

  it("puts changes from two places in the same order everywhere", () => {
    const h = household();
    const phone = h.device();
    const hall = h.device();
    phone.engine.opened();
    hall.engine.opened();
    h.settle();
    hall.engine.dispatch({ id: "b", at: Date.now(), action: add("Call Mum") });
    phone.engine.dispatch({ id: "a", at: Date.now(), action: add("Bins out") });
    h.settle();
    expect(titles(phone.engine)).toEqual(titles(hall.engine));
    expect(phone.engine.view).toEqual(h.hub.state);
    expect(hall.engine.view).toEqual(h.hub.state);
  });

  it("holds changes made offline and sends them when it's back", () => {
    const h = household();
    const phone = h.device();
    const hall = h.device();
    phone.engine.opened();
    hall.engine.opened();
    h.settle();
    phone.online = false;
    phone.engine.closed();
    phone.engine.dispatch({ id: "a", at: Date.now(), action: add("Milk") });
    hall.engine.dispatch({ id: "b", at: Date.now(), action: add("Bins out") });
    h.settle();
    expect(titles(phone.engine)).toEqual(["Milk"]);
    expect(titles(hall.engine)).toEqual(["Bins out"]);
    phone.online = true;
    phone.engine.opened();
    h.settle();
    expect(titles(phone.engine)).toEqual(["Bins out", "Milk"]);
    expect(titles(hall.engine)).toEqual(["Bins out", "Milk"]);
    expect(phone.engine.pending).toHaveLength(0);
  });

  it("asks for everything again when it has missed a change", () => {
    const h = household();
    const phone = h.device();
    const hall = h.device();
    phone.engine.opened();
    hall.engine.opened();
    h.settle();
    hall.engine.dispatch({ id: "a", at: Date.now(), action: add("One") });
    phone.inbox.length = 0; // lost on the way
    hall.engine.dispatch({ id: "b", at: Date.now(), action: add("Two") });
    h.settle();
    expect(titles(phone.engine)).toEqual(["One", "Two"]);
  });

  it("doesn't apply a change twice when it was sent just before the connection dropped", () => {
    const h = household();
    const phone = h.device();
    phone.engine.opened();
    h.settle();
    phone.engine.dispatch({ id: "a", at: Date.now(), action: add("Bins out") });
    // the hub got it, but its answer never arrived
    phone.inbox.length = 0;
    phone.engine.closed();
    phone.engine.opened();
    h.settle();
    expect(titles(phone.engine)).toEqual(["Bins out"]);
    expect(h.hub.state.tasks).toHaveLength(1);
    expect(phone.engine.pending).toHaveLength(0);
  });

  it("ticks the same way on every device, whenever it arrives", () => {
    const h = household();
    const phone = h.device();
    const hall = h.device();
    phone.engine.opened();
    hall.engine.opened();
    h.settle();
    phone.engine.dispatch({ id: "a", at: Date.now(), action: add("Bins out") });
    h.settle();
    const id = phone.engine.view.tasks[0].id;
    // ticking the last task notes when everything was done: the time comes with the change
    phone.engine.dispatch({ id: "b", at: 1_765_100_000_000, action: { type: "task/delete", id } });
    h.settle();
    expect(hall.engine.view.clearSince).toBe(phone.engine.view.clearSince);
    expect(h.hub.state.clearSince).toBe(1_765_100_000_000);
  });
});
