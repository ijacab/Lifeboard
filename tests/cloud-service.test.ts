import { beforeEach, describe, expect, it } from "vitest";
import { handle } from "../neighbourhood/src/service";
import { MemoryStore } from "../neighbourhood/src/memory";
import { CHUNK, CLOSE, Home, type HomeSocket, type HomeState } from "../neighbourhood/src/home";
import { b64, random } from "../neighbourhood/src/seal";
import { CLOUD_LIMITS, homeCode, type Homes } from "../neighbourhood/src/cloud";
import { applyOp, type HubMessage, type Op } from "../src/data/protocol";
import { load } from "../src/data/reducer";

const BASE = "https://hood.example";
const DATA_KEY = b64(random(32));
const T0 = 1_765_300_000_000;

/** A key as the app would send in place of a password (any 32 bytes, as far as the service knows). */
const key = () => b64(random(32));

class FakeSocket implements HomeSocket {
  sent: HubMessage[] = [];
  closed?: { code?: number; reason?: string };
  send(text: string) {
    this.sent.push(JSON.parse(text));
  }
  close(code?: number, reason?: string) {
    this.closed = { code, reason };
  }
}

/** A Durable Object's surroundings, in memory. */
function fakeState(id: string, storage = new Map<string, unknown>()) {
  const sockets: { ws: FakeSocket; tags: string[] }[] = [];
  let ready: Promise<unknown> = Promise.resolve();
  const ctx: HomeState & { ready: () => Promise<unknown>; sockets: typeof sockets; data: Map<string, unknown> } = {
    id: { toString: () => id },
    data: storage,
    sockets,
    ready: () => ready,
    storage: {
      async get<T>(keys: string[]) {
        return new Map(keys.filter((k) => storage.has(k)).map((k) => [k, structuredClone(storage.get(k)) as T]));
      },
      async put(entries: Record<string, unknown>) {
        for (const [k, v] of Object.entries(entries)) storage.set(k, structuredClone(v));
      },
      async delete(keys: string[]) {
        let n = 0;
        for (const k of keys) n += storage.delete(k) ? 1 : 0;
        return n;
      },
      async deleteAll() {
        storage.clear();
      },
    },
    blockConcurrencyWhile<T>(f: () => Promise<T>) {
      const p = f();
      ready = p.catch((e) => e);
      return p;
    },
    acceptWebSocket(ws: HomeSocket, tags: string[] = []) {
      sockets.push({ ws: ws as FakeSocket, tags });
    },
    getWebSockets(tag?: string) {
      return sockets.filter((s) => !s.ws.closed && (tag === undefined || s.tags.includes(tag))).map((s) => s.ws);
    },
  };
  return ctx;
}

/** Every home's Durable Object, made on first use, as the Worker's namespace would. */
class FakeHomes implements Homes {
  homes = new Map<string, { home: Home; ctx: ReturnType<typeof fakeState> }>();
  syncs: { home: string; session: string | null }[] = [];
  get(home: string) {
    let h = this.homes.get(home);
    if (!h) {
      const ctx = fakeState(`id-${home}`);
      h = { home: new Home(ctx, { DATA_KEY }), ctx };
      this.homes.set(home, h);
    }
    return h;
  }
  async fetch(home: string, req: Request) {
    const h = this.get(home);
    await h.ctx.ready();
    // a WebSocket's 101 can't be made outside Workers: note who connected, and connect a fake
    if (new URL(req.url).pathname === "/sync") {
      const session = req.headers.get("x-session");
      this.syncs.push({ home, session });
      h.ctx.acceptWebSocket(new FakeSocket(), [session ?? ""]);
      return new Response("upgraded");
    }
    return h.home.fetch(req);
  }
}

let store: MemoryStore;
let homes: FakeHomes;
let now: number;
let ip: string;

const call = async (path: string, opts: { method?: string; token?: string; body?: unknown; headers?: Record<string, string> } = {}) => {
  const res = await handle(
    new Request(BASE + path, {
      method: opts.method ?? (opts.body === undefined ? "GET" : "POST"),
      headers: { "cf-connecting-ip": ip, ...(opts.token ? { authorization: `Bearer ${opts.token}` } : {}), ...opts.headers },
      body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
    }),
    store,
    now,
    { dataKey: DATA_KEY, homes },
  );
  return { status: res.status, body: (await res.json().catch(() => null)) as Record<string, unknown> & { error?: string } };
};

const signUp = async (email: string, k = key(), invite?: string) => {
  const r = await call("/cloud/signup", { body: { email, key: k, device: "Android phone", invite } });
  expect(r.status).toBe(200);
  return { ...(r.body as { token: string; home: string; email: string; session: string }), key: k };
};

beforeEach(() => {
  store = new MemoryStore();
  homes = new FakeHomes();
  now = T0;
  ip = "203.0.113.7";
});

describe("accounts", () => {
  it("are off without the data key", async () => {
    const res = await handle(new Request(`${BASE}/cloud/me`), store, now, {});
    expect(res.status).toBe(503);
  });

  it("sign up, then sign in on another device with the same password", async () => {
    const a = await signUp(" Sam@Example.com ");
    expect(a.email).toBe("sam@example.com");
    expect(a.token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    const again = await call("/cloud/signin", { body: { email: "sam@example.com", key: a.key, device: "Windows computer" } });
    expect(again.status).toBe(200);
    expect(again.body.home).toBe(a.home);
    expect(again.body.token).not.toBe(a.token);
    const me = await call("/cloud/me", { token: a.token });
    expect(me.body).toMatchObject({ email: "sam@example.com", home: a.home, people: 1 });
    expect((me.body.sessions as { name: string; current: boolean }[]).map((s) => [s.name, s.current]).sort()).toEqual([
      ["Android phone", true],
      ["Windows computer", false],
    ]);
  });

  it("keeps no email address, password key or token in the clear", async () => {
    const a = await signUp("sam@example.com");
    const kept = JSON.stringify([...store.accounts.values(), ...store.sessions.values()]);
    expect(kept).not.toContain("sam@example.com");
    expect(kept).not.toContain(a.key);
    expect(kept).not.toContain(a.token);
  });

  it("says the same thing for a wrong password and an unknown email", async () => {
    const a = await signUp("sam@example.com");
    const wrong = await call("/cloud/signin", { body: { email: "sam@example.com", key: key() } });
    const nobody = await call("/cloud/signin", { body: { email: "kim@example.com", key: a.key } });
    expect(wrong.status).toBe(401);
    expect(nobody.status).toBe(401);
    expect(wrong.body.error).toBe(nobody.body.error);
  });

  it("refuses a second account for the same email, and bad input", async () => {
    await signUp("sam@example.com");
    expect((await call("/cloud/signup", { body: { email: "SAM@example.com", key: key() } })).status).toBe(409);
    expect((await call("/cloud/signup", { body: { email: "not an email", key: key() } })).status).toBe(400);
    expect((await call("/cloud/signup", { body: { email: "kim@example.com", key: "short" } })).status).toBe(400);
  });

  it("stops guessing at one account's password", async () => {
    await signUp("sam@example.com");
    for (let i = 0; i < CLOUD_LIMITS.signinsPerAccount; i++) {
      ip = `198.51.100.${i}`;
      expect((await call("/cloud/signin", { body: { email: "sam@example.com", key: key() } })).status).toBe(401);
    }
    ip = "198.51.100.200";
    expect((await call("/cloud/signin", { body: { email: "sam@example.com", key: key() } })).status).toBe(429);
    now += 16 * 60_000;
    expect((await call("/cloud/signin", { body: { email: "sam@example.com", key: key() } })).status).toBe(401);
  });

  it("connects a signed-in device to its own home only, with its token as a subprotocol", async () => {
    const a = await signUp("sam@example.com");
    const ok = await call("/cloud/sync", { headers: { upgrade: "websocket", "sec-websocket-protocol": `lifeboard, ${a.token}` } });
    expect(ok.status).toBe(200);
    expect(homes.syncs).toEqual([{ home: a.home, session: a.session }]);
    const bad = await handle(new Request(`${BASE}/cloud/sync`, { headers: { upgrade: "websocket", "sec-websocket-protocol": `lifeboard, ${key()}` } }), store, now, { dataKey: DATA_KEY, homes });
    expect(bad.status).toBe(401);
    expect(homes.syncs).toHaveLength(1);
  });

  it("signing out ends the session and closes its connection", async () => {
    const a = await signUp("sam@example.com");
    const b = (await call("/cloud/signin", { body: { email: "sam@example.com", key: a.key } })).body as { token: string; session: string };
    await call("/cloud/sync", { headers: { upgrade: "websocket", "sec-websocket-protocol": `lifeboard, ${a.token}` } });
    await call("/cloud/sync", { headers: { upgrade: "websocket", "sec-websocket-protocol": `lifeboard, ${b.token}` } });
    expect((await call("/cloud/signout", { token: a.token, body: {} })).status).toBe(200);
    expect((await call("/cloud/me", { token: a.token })).status).toBe(401);
    const socks = homes.get(a.home).ctx.sockets;
    expect(socks.find((s) => s.tags[0] === a.session)!.ws.closed?.code).toBe(CLOSE.signedOut);
    expect(socks.find((s) => s.tags[0] === b.session)!.ws.closed).toBeUndefined();
    // and from the other device, sign this one out remotely
    const c = (await call("/cloud/signin", { body: { email: "sam@example.com", key: a.key } })).body as { token: string; session: string };
    expect((await call(`/cloud/sessions/${c.session}`, { token: b.token, method: "DELETE" })).status).toBe(200);
    expect((await call("/cloud/me", { token: c.token })).status).toBe(401);
  });

  it("changing the password signs every other device out", async () => {
    const a = await signUp("sam@example.com");
    const b = (await call("/cloud/signin", { body: { email: "sam@example.com", key: a.key } })).body as { token: string };
    const next = key();
    expect((await call("/cloud/password", { token: a.token, body: { key: key(), newKey: next } })).status).toBe(403);
    const r = await call("/cloud/password", { token: a.token, body: { key: a.key, newKey: next } });
    expect(r.body).toMatchObject({ ok: true, signedOut: 1 });
    expect((await call("/cloud/me", { token: a.token })).status).toBe(200);
    expect((await call("/cloud/me", { token: b.token })).status).toBe(401);
    expect((await call("/cloud/signin", { body: { email: "sam@example.com", key: a.key } })).status).toBe(401);
    expect((await call("/cloud/signin", { body: { email: "sam@example.com", key: next } })).status).toBe(200);
  });

  it("shares a home by invite, and lets someone leave it", async () => {
    const sam = await signUp("sam@example.com");
    const kim = await signUp("kim@example.com");
    expect(kim.home).not.toBe(sam.home);
    homes.get(kim.home); // kim's own home exists, empty
    const inv = await call("/cloud/invite", { token: sam.token, body: {} });
    expect(inv.body.code).toMatch(/^[2-9A-Z]{4}-[2-9A-Z]{4}$/);
    expect(inv.body.until).toBe(now + CLOUD_LIMITS.inviteMs);
    // the code itself isn't kept
    expect(JSON.stringify([...store.invites.keys()])).not.toContain(String(inv.body.code).replace("-", ""));

    expect((await call("/cloud/join", { token: kim.token, body: { code: "ZZZZ-ZZZZ" } })).status).toBe(404);
    const joined = await call("/cloud/join", { token: kim.token, body: { code: `https://x/#home=${inv.body.code}` } });
    expect(joined.body).toEqual({ home: sam.home, people: 2 });
    expect((await call("/cloud/me", { token: kim.token })).body.home).toBe(sam.home);

    const left = await call("/cloud/leave", { token: kim.token, body: {} });
    expect(left.body.people).toBe(1);
    expect(left.body.home).not.toBe(sam.home);
    expect((await call("/cloud/leave", { token: sam.token, body: {} })).status).toBe(409);
  });

  it("joins a home straight from an invite when signing up, until the invite runs out", async () => {
    const sam = await signUp("sam@example.com");
    const code = (await call("/cloud/invite", { token: sam.token, body: {} })).body.code as string;
    const kim = await signUp("kim@example.com", key(), code);
    expect(kim.home).toBe(sam.home);
    now += CLOUD_LIMITS.inviteMs + 1;
    expect((await call("/cloud/signup", { body: { email: "lee@example.com", key: key(), invite: code } })).status).toBe(404);
  });

  it("deleting the last account in a home deletes the home's lists", async () => {
    const sam = await signUp("sam@example.com");
    const h = homes.get(sam.home);
    const ws = new FakeSocket();
    h.ctx.acceptWebSocket(ws, [sam.session]);
    await h.home.webSocketMessage(ws, JSON.stringify({ t: "op", op: { id: "o1", at: now, action: { type: "shop/add", id: "s1", name: "Milk", aisle: "dairy", now } } }));
    expect(h.ctx.data.size).toBeGreaterThan(0);
    expect((await call("/cloud/delete", { token: sam.token, body: { key: key() } })).status).toBe(403);
    expect((await call("/cloud/delete", { token: sam.token, body: { key: sam.key } })).status).toBe(200);
    expect(h.ctx.data.size).toBe(0);
    expect(store.accounts.size).toBe(0);
    expect(store.sessions.size).toBe(0);
    expect((await call("/cloud/signin", { body: { email: "sam@example.com", key: sam.key } })).status).toBe(401);
  });

  it("reads invite codes however they're typed", () => {
    expect(homeCode("k7qx 9mzp")).toBe("K7QX9MZP");
    expect(homeCode("https://ijacab.github.io/Lifeboard/#home=K7QX-9MZP")).toBe("K7QX9MZP");
    expect(homeCode("K7QX-9MZ")).toBe("");
    expect(homeCode("K7QX-9MZ1")).toBe("");
  });
});

describe("a home's Durable Object", () => {
  const op = (id: string, action: Op["action"], at = T0): Op => ({ id, at, action });
  const msg = (o: Op) => JSON.stringify({ t: "op", op: o });

  it("answers hello with the whole state, and passes each change to every device", async () => {
    const ctx = fakeState("home-1");
    const home = new Home(ctx, { DATA_KEY });
    await ctx.ready();
    const phone = new FakeSocket();
    const desk = new FakeSocket();
    ctx.acceptWebSocket(phone, ["s1"]);
    ctx.acceptWebSocket(desk, ["s2"]);
    await home.webSocketMessage(phone, JSON.stringify({ t: "hello" }));
    expect(phone.sent[0]).toMatchObject({ t: "state", rev: 0 });
    await home.webSocketMessage(phone, msg(op("a", { type: "shop/add", id: "s1", name: "Oat milk", aisle: "dairy", now: T0 })));
    expect(desk.sent).toEqual([{ t: "op", rev: 1, op: op("a", { type: "shop/add", id: "s1", name: "Oat milk", aisle: "dairy", now: T0 }) }]);
    expect(phone.sent[1]).toMatchObject({ t: "op", rev: 1 });
    // the same change again is acknowledged, not applied twice
    await home.webSocketMessage(desk, msg(op("a", { type: "shop/add", id: "s1", name: "Oat milk", aisle: "dairy", now: T0 })));
    expect(desk.sent[1]).toEqual({ t: "ack", id: "a", rev: 1 });
    // nonsense is ignored
    await home.webSocketMessage(desk, "{not json");
    await home.webSocketMessage(desk, JSON.stringify({ t: "op", op: { id: 5 } }));
    expect(desk.sent).toHaveLength(2);
  });

  it("keeps its lists encrypted, and reads them back after waking", async () => {
    const data = new Map<string, unknown>();
    const ctx = fakeState("home-2", data);
    const home = new Home(ctx, { DATA_KEY });
    await ctx.ready();
    const ws = new FakeSocket();
    ctx.acceptWebSocket(ws, ["s"]);
    await home.webSocketMessage(ws, msg(op("a", { type: "task/add", id: "t1", title: "Renew the passport", now: T0 })));
    const stored = [...data.values()].map((v) => (v instanceof Uint8Array ? new TextDecoder().decode(v) : JSON.stringify(v))).join("");
    expect(stored).not.toContain("passport");

    const woken = fakeState("home-2", data);
    const again = new Home(woken, { DATA_KEY });
    await woken.ready();
    const ws2 = new FakeSocket();
    woken.acceptWebSocket(ws2, ["s"]);
    await again.webSocketMessage(ws2, JSON.stringify({ t: "hello" }));
    const snap = ws2.sent[0] as Extract<HubMessage, { t: "state" }>;
    expect(snap.rev).toBe(1);
    expect(snap.state.tasks.map((t) => t.title)).toEqual(["Renew the passport"]);
    expect(snap.recent).toEqual(["a"]);

    // without the right key, or moved to another home, it can't be read
    const wrongKey = fakeState("home-2", data);
    new Home(wrongKey, { DATA_KEY: b64(random(32)) });
    expect(await wrongKey.ready()).toBeInstanceOf(Error);
    const moved = fakeState("home-3", data);
    new Home(moved, { DATA_KEY });
    expect(await moved.ready()).toBeInstanceOf(Error);
  });

  it("saves a big home in pieces, and tidies up when it shrinks", async () => {
    const data = new Map<string, unknown>();
    const ctx = fakeState("home-4", data);
    const home = new Home(ctx, { DATA_KEY });
    await ctx.ready();
    const ws = new FakeSocket();
    ctx.acceptWebSocket(ws, ["s"]);
    const big = load(null);
    // incompressible titles, so the save is a few pieces long
    big.tasks = Array.from({ length: 2500 }, (_, i) => ({ id: `t${i}`, title: b64(random(60)), done: false, createdAt: T0 }));
    await home.webSocketMessage(ws, msg(op("big", { type: "state/replace", state: big })));
    const pieces = (data.get("meta") as { chunks: number }).chunks;
    expect(pieces).toBeGreaterThan(1);
    for (const [k, v] of data) if (k !== "meta") expect((v as Uint8Array).length).toBeLessThanOrEqual(CHUNK);

    const woken = fakeState("home-4", data);
    const again = new Home(woken, { DATA_KEY });
    await woken.ready();
    const ws2 = new FakeSocket();
    woken.acceptWebSocket(ws2, ["s"]);
    await again.webSocketMessage(ws2, JSON.stringify({ t: "hello" }));
    expect((ws2.sent[0] as Extract<HubMessage, { t: "state" }>).state.tasks).toHaveLength(2500);

    await again.webSocketMessage(ws2, msg(op("small", { type: "state/replace", state: load(null) })));
    expect((data.get("meta") as { chunks: number }).chunks).toBe(1);
    expect([...data.keys()].sort()).toEqual(["c0", "meta"]);
  });
});

describe("a change lands on the day it was made, wherever it's applied", () => {
  it("ticks a daily task done at 7am in Melbourne on Melbourne's day, on a UTC machine too", () => {
    // 20:00 UTC on 9 December is 7am on 10 December in Melbourne (UTC+11)
    const at = Date.UTC(2026, 11, 9, 20);
    let s = load(null);
    s = applyOp(s, { id: "a", at, tz: 660, action: { type: "task/add", id: "t", title: "Water the plants", repeat: { kind: "daily", every: 1 }, due: "2026-12-10", now: at } });
    s = applyOp(s, { id: "b", at, tz: 660, action: { type: "task/toggle", id: "t", now: at } });
    expect(s.tasks[0].due).toBe("2026-12-11");
    expect(s.game.ledger.at(-1)).toMatchObject({ why: "task", day: "2026-12-10" });
    // the same in New York (UTC-5): still the 9th there
    let ny = load(null);
    ny = applyOp(ny, { id: "a", at, tz: -300, action: { type: "task/add", id: "t", title: "Water the plants", repeat: { kind: "daily", every: 1 }, due: "2026-12-09", now: at } });
    ny = applyOp(ny, { id: "b", at, tz: -300, action: { type: "task/toggle", id: "t", now: at } });
    expect(ny.tasks[0].due).toBe("2026-12-10");
  });
});
