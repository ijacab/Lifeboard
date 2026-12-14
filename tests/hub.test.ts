import { mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { request } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import WebSocket from "ws";
import { HubCore } from "../server/core";
import { Disk } from "../server/disk";
import { startHub, type Hub } from "../server/hub";
import type { HubMessage, Op } from "../src/data/protocol";
import type { Action } from "../src/data/reducer";

const add = (id: string, title: string): Op => ({ id: `op-${id}`, at: 1_765_000_000_000, action: { type: "task/add", id, title, now: 1_765_000_000_000 } });
const dirs: string[] = [];
const tmp = () => {
  const d = mkdtempSync(join(tmpdir(), "lifeboard-hub-"));
  dirs.push(d);
  return d;
};
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

describe("hub core", () => {
  it("applies changes in order and counts them", () => {
    const core = new HubCore();
    expect(core.apply(add("a", "Bins out"))?.rev).toBe(1);
    expect(core.apply(add("b", "Call Mum"))?.rev).toBe(2);
    expect(core.state.tasks.map((t) => t.title)).toEqual(["Bins out", "Call Mum"]);
  });

  it("applies a change sent twice only once", () => {
    const core = new HubCore();
    core.apply(add("a", "Bins out"));
    expect(core.apply(add("a", "Bins out"))).toBeUndefined();
    expect(core.state.tasks).toHaveLength(1);
    expect(core.snapshot().recent).toEqual(["op-a"]);
  });

  it("picks up where it left off", () => {
    const core = new HubCore();
    core.apply(add("a", "Bins out"));
    const again = new HubCore(JSON.parse(JSON.stringify(core.saved())));
    expect(again.rev).toBe(1);
    expect(again.apply(add("a", "Bins out"))).toBeUndefined();
    expect(again.state.tasks[0].title).toBe("Bins out");
  });

  it("starts a household's older flat over as one room, once, keeping its points", () => {
    const core = new HubCore();
    const saved = JSON.parse(JSON.stringify(core.saved()));
    saved.state.game = { points: 40, lifetime: 500, owned: { sofa: 1, "room-kitchen": 1 }, ledger: [] };
    const moved = new HubCore(saved);
    expect(moved.state.game).toMatchObject({ points: 140, lifetime: 500, owned: {}, start: 2 });
    const again = new HubCore(JSON.parse(JSON.stringify(moved.saved())));
    expect(again.state.game).toEqual(moved.state.game);
  });
});

describe("hub files", () => {
  it("keeps a week of daily backups", () => {
    const disk = new Disk(tmp());
    const core = new HubCore();
    for (let d = 1; d <= 10; d++) disk.writeState(core.saved(), `2026-12-${String(d).padStart(2, "0")}`);
    expect(disk.backups()).toHaveLength(7);
    expect(disk.backups().at(-1)).toBe("state-2026-12-10.json");
  });

  it("falls back to the last backup if the state file is damaged", () => {
    const dir = tmp();
    const disk = new Disk(dir);
    const core = new HubCore();
    core.apply(add("a", "Bins out"));
    disk.writeState(core.saved(), "2026-12-08");
    disk.writeState(core.saved(), "2026-12-09");
    writeFileSync(join(dir, "state.json"), "{ half a file");
    expect(disk.readState()?.state.tasks[0].title).toBe("Bins out");
    expect(readdirSync(dir).some((f) => f.startsWith("state.json.damaged"))).toBe(true);
  });
});

describe("hub server", () => {
  let hub: Hub | undefined;
  afterEach(async () => {
    await hub?.close();
    hub = undefined;
  });
  const url = (p: string) => `http://127.0.0.1:${hub!.port}${p}`;
  // a phone comes through Tailscale Serve: the same machine, but forwarded
  const away = { "x-forwarded-for": "100.64.0.7" };

  // fetch won't let a test set Host, so raw requests go through node:http
  const raw = (method: string, path: string, headers: Record<string, string> = {}) =>
    new Promise<{ status: number; body: string }>((ok, fail) => {
      const r = request({ host: "127.0.0.1", port: hub!.port, method, path, headers }, (res) => {
        let body = "";
        res.on("data", (c) => (body += c));
        res.on("end", () => ok({ status: res.statusCode ?? 0, body }));
      });
      r.on("error", fail);
      r.end();
    });

  function connect(headers: Record<string, string> = {}, token?: string, protocols?: string[]) {
    const ws = new WebSocket(`ws://127.0.0.1:${hub!.port}/api/sync${token && !protocols ? `?token=${token}` : ""}`, protocols, { headers });
    const got: HubMessage[] = [];
    const waiting: ((m: HubMessage) => void)[] = [];
    ws.on("message", (d) => {
      const m = JSON.parse(String(d)) as HubMessage;
      const w = waiting.shift();
      if (w) w(m);
      else got.push(m);
    });
    const next = () => new Promise<HubMessage>((ok) => (got.length ? ok(got.shift()!) : waiting.push(ok)));
    const opened = new Promise<void>((ok, fail) => {
      ws.on("open", () => ok());
      ws.on("unexpected-response", (_req, res) => fail(new Error(String(res.statusCode))));
      ws.on("error", fail);
    });
    const send = (m: unknown) => ws.send(JSON.stringify(m));
    return { ws, next, opened, send };
  }

  it("shares each change with every connected screen", async () => {
    hub = await startHub({ dir: tmp(), port: 0, host: "127.0.0.1" });
    const a = connect();
    const b = connect();
    await Promise.all([a.opened, b.opened]);
    a.send({ t: "hello" });
    expect(await a.next()).toMatchObject({ t: "state", rev: 0 });
    a.send({ t: "op", op: add("a", "Bins out") });
    expect(await a.next()).toMatchObject({ t: "op", rev: 1, op: { id: "op-a" } });
    expect(await b.next()).toMatchObject({ t: "op", rev: 1, op: { id: "op-a" } });
    // sent again after a dropped connection: told it's done, nobody else bothered
    a.send({ t: "op", op: add("a", "Bins out") });
    expect(await a.next()).toEqual({ t: "ack", id: "op-a", rev: 1 });
    a.ws.close();
    b.ws.close();
  });

  it("keeps the state across a restart", async () => {
    const dir = tmp();
    hub = await startHub({ dir, port: 0, host: "127.0.0.1" });
    const a = connect();
    await a.opened;
    a.send({ t: "op", op: add("a", "Bins out") });
    await a.next();
    a.ws.close();
    await hub.close();
    hub = await startHub({ dir, port: 0, host: "127.0.0.1" });
    const res = await fetch(url("/api/state"));
    expect(await res.json()).toMatchObject({ rev: 1, state: { tasks: [{ title: "Bins out" }] } });
  });

  it("lets a phone in only once it's paired", async () => {
    hub = await startHub({ dir: tmp(), port: 0, host: "127.0.0.1", name: "hallway" });
    expect(await (await fetch(url("/api/hub"))).json()).toEqual({ hub: true, name: "hallway", local: true, allowed: true });
    expect(await (await fetch(url("/api/hub"), { headers: away })).json()).toMatchObject({ local: false, allowed: false });
    expect((await fetch(url("/api/state"), { headers: away })).status).toBe(401);
    await expect(connect(away).opened).rejects.toThrow("401");
    // only the hub's own screen can show a code
    expect((await fetch(url("/api/pair/start"), { method: "POST", headers: away })).status).toBe(403);
    const { code } = await (await fetch(url("/api/pair/start"), { method: "POST" })).json();
    expect(code).toMatch(/^\d{6}$/);
    const wrong = String((Number(code) + 1) % 1e6).padStart(6, "0");
    expect((await fetch(url("/api/pair"), { method: "POST", headers: away, body: JSON.stringify({ code: wrong }) })).status).toBe(403);
    const paired = await (await fetch(url("/api/pair"), { method: "POST", headers: away, body: JSON.stringify({ code, name: "Android phone" }) })).json();
    expect(paired.token).toBeTruthy();
    // a code works once
    expect((await fetch(url("/api/pair"), { method: "POST", headers: away, body: JSON.stringify({ code }) })).status).toBe(410);
    expect((await fetch(url("/api/state"), { headers: { ...away, authorization: `Bearer ${paired.token}` } })).status).toBe(200);
    const phone = connect(away, paired.token);
    await phone.opened;
    const devices = await (await fetch(url("/api/devices"))).json();
    expect(devices.map((d: { name: string }) => d.name)).toEqual(["Android phone"]);
    // forgotten on the hallway screen: the phone is cut off
    const closed = new Promise<number>((ok) => phone.ws.on("close", (c) => ok(c)));
    await fetch(url(`/api/devices/${devices[0].id}`), { method: "DELETE" });
    expect(await closed).toBe(4001);
    expect((await fetch(url("/api/state"), { headers: { ...away, authorization: `Bearer ${paired.token}` } })).status).toBe(401);
  });

  it("gives up a code after five wrong guesses", async () => {
    hub = await startHub({ dir: tmp(), port: 0, host: "127.0.0.1" });
    const { code } = await (await fetch(url("/api/pair/start"), { method: "POST" })).json();
    for (let i = 1; i <= 5; i++) await fetch(url("/api/pair"), { method: "POST", headers: away, body: JSON.stringify({ code: String((Number(code) + i) % 1e6).padStart(6, "0") }) });
    expect((await fetch(url("/api/pair"), { method: "POST", headers: away, body: JSON.stringify({ code }) })).status).toBe(410);
  });

  it("ignores a change it can't read", async () => {
    hub = await startHub({ dir: tmp(), port: 0, host: "127.0.0.1" });
    const a = connect();
    await a.opened;
    a.send({ t: "op", op: { id: "x" } });
    a.send("not json at all");
    a.send({ t: "op", op: { id: "y", at: 1, action: { type: "made/up" } as unknown as Action } });
    a.send({ t: "hello" });
    let m = await a.next();
    while (m.t !== "state") m = await a.next();
    expect(m.rev).toBe(0);
    expect(m.state.tasks).toEqual([]);
    a.ws.close();
  });

  it("answers a malformed path with 400 and keeps running", async () => {
    hub = await startHub({ dir: tmp(), port: 0, host: "127.0.0.1" });
    expect((await raw("GET", "/%E0%A4%A")).status).toBe(400);
    expect((await raw("GET", "/%")).status).toBe(400);
    expect((await fetch(url("/api/hub"))).status).toBe(200);
  });

  describe("local trust", () => {
    const start = () => startHub({ dir: tmp(), port: 0, host: "127.0.0.1", name: "hallway" });
    const hostOk = () => `localhost:${hub!.port}`;

    it("trusts plain loopback with Host localhost and no Origin, or a matching Origin", async () => {
      hub = await start();
      expect((await raw("GET", "/api/state", { host: hostOk() })).status).toBe(200);
      expect((await raw("GET", "/api/state", { host: hostOk(), origin: `http://localhost:${hub.port}` })).status).toBe(200);
      expect((await raw("GET", "/api/state", { host: `[::1]:${hub.port}` })).status).toBe(200);
      expect((await raw("POST", "/api/pair/start", { host: hostOk() })).status).toBe(200);
      const ok = connect({ host: hostOk() });
      await ok.opened;
      ok.ws.close();
      const withOrigin = connect({ host: hostOk(), origin: `http://localhost:${hub.port}` });
      await withOrigin.opened;
      withOrigin.ws.close();
      // a connection with no subprotocol at all (the kiosk) works
      const plain = connect();
      await plain.opened;
      plain.ws.close();
    });

    it("gives a web page's request on this machine no local trust", async () => {
      hub = await start();
      const evil = { host: hostOk(), origin: "https://evil.example" };
      expect(JSON.parse((await raw("GET", "/api/hub", evil)).body)).toMatchObject({ local: false, allowed: false });
      expect((await raw("GET", "/api/state", evil)).status).toBe(401);
      expect((await raw("POST", "/api/pair/start", evil)).status).toBe(403);
      expect((await raw("GET", "/api/devices", evil)).status).toBe(403);
      await expect(connect(evil).opened).rejects.toThrow("401");
    });

    it("gives a rebound foreign Host no local trust", async () => {
      hub = await start();
      const rebound = { host: `evil.example:${hub.port}` };
      expect(JSON.parse((await raw("GET", "/api/hub", rebound)).body)).toMatchObject({ local: false, allowed: false });
      expect((await raw("GET", "/api/state", rebound)).status).toBe(401);
      expect((await raw("POST", "/api/pair/start", rebound)).status).toBe(403);
      await expect(connect(rebound).opened).rejects.toThrow("401");
      // a matching Origin on a foreign Host doesn't help
      const same = { host: `evil.example:${hub.port}`, origin: `http://evil.example:${hub.port}` };
      expect((await raw("GET", "/api/state", same)).status).toBe(401);
    });

    it("lets a paired token in from any origin, by header or subprotocol", async () => {
      hub = await start();
      const { code } = await (await fetch(url("/api/pair/start"), { method: "POST" })).json();
      const paired = await (await fetch(url("/api/pair"), { method: "POST", headers: away, body: JSON.stringify({ code }) })).json();
      const evil = { host: hostOk(), origin: "https://evil.example" };
      expect((await raw("GET", "/api/state", { ...evil, authorization: `Bearer ${paired.token}` })).status).toBe(200);
      const phone = connect(evil, paired.token, ["lifeboard", paired.token]);
      await phone.opened;
      // the server picks "lifeboard" and never echoes the token back
      expect(phone.ws.protocol).toBe("lifeboard");
      phone.send({ t: "hello" });
      expect(await phone.next()).toMatchObject({ t: "state" });
      phone.ws.close();
      // an older app still sends ?token=
      const old = connect(evil, paired.token);
      await old.opened;
      old.ws.close();
      // a wrong token in the subprotocol is refused
      await expect(connect(away, undefined, ["lifeboard", "nope"]).opened).rejects.toThrow("401");
    });
  });
});
