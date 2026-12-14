import { beforeEach, describe, expect, it } from "vitest";
import { handle } from "../neighbourhood/src/service";
import { MemoryStore } from "../neighbourhood/src/memory";
import { CHUNK, CLOSE, Home, type HomeSocket, type HomeState, type HomeTools } from "../neighbourhood/src/home";
import { cleanSub, newAlert, nextCheck, sendPush, vapidFrom, type Alert, type PushSub, type Vapid } from "../neighbourhood/src/push";
import { generateKeyPairSync, webcrypto } from "node:crypto";
import type { SpecialsAnswer } from "../src/data/specialsMatch";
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
  const alarm: { at: number | null } = { at: null };
  const ctx: HomeState & { ready: () => Promise<unknown>; sockets: typeof sockets; data: Map<string, unknown>; alarm: typeof alarm } = {
    id: { toString: () => id },
    alarm,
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
      async getAlarm() {
        return alarm.at;
      },
      async setAlarm(at: number) {
        alarm.at = at;
      },
      async deleteAlarm() {
        alarm.at = null;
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
  tools: HomeTools = {};
  get(home: string) {
    let h = this.homes.get(home);
    if (!h) {
      const ctx = fakeState(`id-${home}`);
      h = { home: new Home(ctx, { DATA_KEY }, this.tools), ctx };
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
let vapid: Vapid | undefined;
let adminEmails: string[] | undefined;

const call = async (path: string, opts: { method?: string; token?: string; body?: unknown; headers?: Record<string, string> } = {}) => {
  const res = await handle(
    new Request(BASE + path, {
      method: opts.method ?? (opts.body === undefined ? "GET" : "POST"),
      headers: { "cf-connecting-ip": ip, ...(opts.token ? { authorization: `Bearer ${opts.token}` } : {}), ...opts.headers },
      body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
    }),
    store,
    now,
    { dataKey: DATA_KEY, homes, vapid, adminEmails },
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
  vapid = undefined;
  adminEmails = undefined;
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

  it("lets anyone in a home cancel its invites", async () => {
    const sam = await signUp("sam@example.com");
    const kim = await signUp("kim@example.com");
    const code = (await call("/cloud/invite", { token: sam.token, body: {} })).body.code as string;
    expect((await call("/cloud/invite/revoke", { body: {} })).status).toBe(401);
    expect((await call("/cloud/invite/revoke", { token: sam.token, body: {} })).body).toEqual({ ok: true });
    expect(store.invites.size).toBe(0);
    expect((await call("/cloud/join", { token: kim.token, body: { code } })).status).toBe(404);
    expect((await call("/cloud/signup", { body: { email: "lee@example.com", key: key(), invite: code } })).status).toBe(404);
  });

  it("lists who is in a home, and lets one member remove another", async () => {
    const sam = await signUp("sam@example.com");
    const kim = await signUp("kim@example.com");
    const lee = await signUp("lee@example.com");
    const code = (await call("/cloud/invite", { token: sam.token, body: {} })).body.code as string;
    await call("/cloud/join", { token: kim.token, body: { code } });
    expect((await call("/cloud/members")).status).toBe(401);
    const list = await call("/cloud/members", { token: sam.token });
    expect(list.body.members).toEqual([
      { id: expect.any(String), email: "sam@example.com", created: now, you: true },
      { id: expect.any(String), email: "kim@example.com", created: now, you: false },
    ]);
    const kimId = (list.body.members as { id: string; email: string }[])[1].id;
    const samId = (list.body.members as { id: string }[])[0].id;
    // someone else's home, yourself, and nobody at all
    const leeId = [...store.accounts.values()].find((a) => a.home === lee.home)!.id;
    expect((await call(`/cloud/members/${leeId}/remove`, { token: sam.token, body: {} })).status).toBe(404);
    expect((await call(`/cloud/members/${samId}/remove`, { token: sam.token, body: {} })).status).toBe(400);
    expect((await call(`/cloud/members/nobody/remove`, { token: sam.token, body: {} })).status).toBe(404);
    expect((await call(`/cloud/members/${kimId}/remove`, { body: {} })).status).toBe(401);

    // kim has a quick-add key and a live connection in sam's home
    const made = await call("/cloud/quick/keys", { token: kim.token, body: { name: "Kim's widget", zone: "Australia/Melbourne" } });
    expect(made.status).toBe(200);
    const ws = new FakeSocket();
    homes.get(sam.home).ctx.acceptWebSocket(ws, [kim.session]);

    const gone = await call(`/cloud/members/${kimId}/remove`, { token: sam.token, body: {} });
    expect(gone.body).toEqual({ people: 1 });
    const kimNow = await call("/cloud/me", { token: kim.token });
    expect(kimNow.body.home).not.toBe(sam.home);
    expect(kimNow.body.people).toBe(1);
    expect(ws.closed?.code).toBe(CLOSE.moved);
    expect((await call("/cloud/quick/keys", { token: sam.token })).body.keys).toEqual([]);
    // the old link doesn't bring them back
    expect(store.invites.size).toBe(0);
    expect((await call("/cloud/join", { token: kim.token, body: { code } })).status).toBe(404);
    // and they can no longer remove anyone from sam's home
    expect((await call(`/cloud/members/${samId}/remove`, { token: kim.token, body: {} })).status).toBe(404);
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

/** A VAPID key as the deploy makes one (neighbourhood.yml). */
function makeVapid(): Vapid {
  const jwk = generateKeyPairSync("ec", { namedCurve: "P-256" }).privateKey.export({ format: "jwk" });
  const pub = Buffer.concat([Buffer.from([4]), Buffer.from(jwk.x!, "base64url"), Buffer.from(jwk.y!, "base64url")]).toString("base64url");
  return vapidFrom(JSON.stringify({ publicKey: pub, privateKey: jwk.d }), "https://example.github.io/Lifeboard/")!;
}

/** A browser's subscription, with real keys. */
async function browserSub(endpoint = `https://fcm.googleapis.com/fcm/send/${b64(random(12))}`): Promise<PushSub> {
  const pair = (await webcrypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"])) as CryptoKeyPair;
  const raw = Buffer.from(await webcrypto.subtle.exportKey("raw", pair.publicKey)).toString("base64url");
  return { endpoint, keys: { p256dh: raw, auth: Buffer.from(random(16)).toString("base64url") } };
}

const special = (id: string, name: string, price = 3, was = 5) => ({ id, name, size: null, price, was, save: was - price, offer: null, url: null });

describe("phone alerts", () => {
  // Wednesday 10 December 2025, 6:20am in Melbourne: just after the specials changed
  const WED = Date.UTC(2025, 11, 9, 19, 20);

  it("only keeps subscriptions from the browsers' push services", () => {
    expect(cleanSub({ endpoint: "https://fcm.googleapis.com/fcm/send/abc", keys: { p256dh: "BAbc", auth: "xyz" } })).not.toBeNull();
    expect(cleanSub({ endpoint: "https://web.push.apple.com/QAbc", keys: { p256dh: "BAbc", auth: "xyz" } })).not.toBeNull();
    expect(cleanSub({ endpoint: "https://evil.example/hook", keys: { p256dh: "BAbc", auth: "xyz" } })).toBeNull();
    expect(cleanSub({ endpoint: "http://fcm.googleapis.com/x", keys: { p256dh: "BAbc", auth: "xyz" } })).toBeNull();
    expect(cleanSub({ endpoint: "https://fcm.googleapis.com:8443/x", keys: { p256dh: "BAbc", auth: "xyz" } })).toBeNull();
    expect(cleanSub({ endpoint: "https://fcm.googleapis.com.evil.example/x", keys: { p256dh: "BAbc", auth: "xyz" } })).toBeNull();
    expect(cleanSub({ endpoint: "https://fcm.googleapis.com/x", keys: { p256dh: "<script>", auth: "xyz" } })).toBeNull();
  });

  it("checks again just after the specials change: 6:15am Melbourne time, Wednesday and Saturday", () => {
    const fmt = (t: number) => new Intl.DateTimeFormat("en-AU", { timeZone: "Australia/Melbourne", weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(t);
    const a = nextCheck(WED);
    expect(fmt(a)).toBe("Sat 06:15");
    expect(fmt(nextCheck(a))).toBe("Wed 06:15");
    // from just before Wednesday's change, it's that morning
    expect(fmt(nextCheck(Date.UTC(2025, 11, 9, 18, 0)))).toBe("Wed 06:15");
  });

  it("says what's new on the watch list, and not what it's told of already", () => {
    const watch = [{ id: "w", term: "gym bod choc dip stick ice creams", addedAt: 0 }];
    const answer: SpecialsAnswer = { week: "2025-12-10", checked: "2025-12-10", postcode: "3000", terms: [{ term: "gym bod choc dip stick ice creams", items: [special("1", "Gym Bod Choc Dipped Sticks"), special("2", "Bulla Choc Top Tub")] }] };
    const first = newAlert(watch, answer, [])!;
    expect(first.keys).toEqual(["2025-12-10:1"]);
    expect(first.alert).toMatchObject({ title: "On special at Coles", tag: "specials-2025-12-10", url: "./#shopping" });
    expect(first.alert.body).toContain("Gym Bod Choc Dipped Sticks: $3.00");
    expect(newAlert(watch, answer, first.keys)).toBeNull();
  });

  it("signs and encrypts each alert for the device's push service", async () => {
    const v = makeVapid();
    const sub = await browserSub();
    let sent: { url: string; init: RequestInit } | undefined;
    const status = await sendPush(sub, { title: "On special at Coles", body: "Milk", tag: "t", url: "./" }, v, async (url, init) => {
      sent = { url: String(url), init: init! };
      return new Response(null, { status: 201 });
    });
    expect(status).toBe(201);
    expect(sent!.url).toBe(sub.endpoint);
    const h = sent!.init.headers as Record<string, string>;
    expect(h["content-encoding"]).toBe("aes128gcm");
    expect(h.authorization).toMatch(/^vapid t=[\w-]+\.[\w-]+\.[\w-]+, k=/);
    const claims = JSON.parse(Buffer.from(h.authorization.split(/[ .,]/)[2], "base64url").toString());
    expect(claims).toMatchObject({ aud: "https://fcm.googleapis.com", sub: "https://example.github.io/Lifeboard/" });
    // the message itself isn't readable on the way
    expect(Buffer.from(sent!.init.body as Uint8Array).toString()).not.toContain("Milk");
  });

  it("keeps a signed-in device's subscription in its home, encrypted, and alerts it once per new special", async () => {
    vapid = makeVapid();
    adminEmails = ["sam@example.com"];
    expect((await call("/cloud/push/key")).body).toEqual({ key: vapid.publicKey });
    const looked: { terms: string[]; postcode: string }[] = [];
    let items = [special("1", "Rokeby Farms Protein Smoothie Chocolate")];
    const pushed: { endpoint: string; alert: Alert }[] = [];
    let answerWith = 201;
    homes.tools = {
      now: () => now,
      lookup: async (terms, postcode) => {
        looked.push({ terms, postcode });
        return { week: "2025-12-10", checked: "2025-12-10", postcode, terms: terms.map((term) => ({ term, items })) };
      },
      push: async (sub, alert) => {
        pushed.push({ endpoint: sub.endpoint, alert });
        return answerWith;
      },
    };
    now = WED;
    const me = await signUp("sam@example.com");
    const h = homes.get(me.home);
    // the watch list, as the app would send it
    const ws = new FakeSocket();
    h.ctx.acceptWebSocket(ws, [me.session]);
    await h.home.webSocketMessage(ws, JSON.stringify({ t: "op", op: { id: "w1", at: now, action: { type: "watch/add", id: "w", term: "Rokeby protein smoothies", now } } }));

    expect((await call("/cloud/push", { token: me.token, body: { subscription: { endpoint: "https://evil.example/x", keys: { p256dh: "B", auth: "a" } } } })).status).toBe(400);
    const sub = await browserSub();
    expect((await call("/cloud/push", { token: me.token, body: { subscription: sub } })).status).toBe(200);
    expect((await call("/cloud/push", { body: { subscription: sub } })).status).toBe(401);
    const stored = [...h.ctx.data.values()].map((v) => (v instanceof Uint8Array ? Buffer.from(v).toString("latin1") : JSON.stringify(v))).join("");
    expect(stored).not.toContain("fcm.googleapis");
    expect(h.ctx.alarm.at).toBe(nextCheck(WED));

    // the alarm: one alert, and none for the same special next time
    await h.home.alarm();
    expect(looked).toEqual([{ terms: ["rokeby protein smoothies"], postcode: "3000" }]);
    expect(pushed).toHaveLength(1);
    expect(pushed[0].endpoint).toBe(sub.endpoint);
    expect(pushed[0].alert.body).toContain("Rokeby Farms Protein Smoothie Chocolate");
    expect(h.ctx.alarm.at).toBe(nextCheck(WED));
    await h.home.alarm();
    expect(pushed).toHaveLength(1);
    items = [...items, special("2", "Rokeby Farms Protein Smoothie Vanilla")];
    await h.home.alarm();
    expect(pushed).toHaveLength(2);
    expect(pushed[1].alert.body).toContain("Vanilla");
    expect(pushed[1].alert.body).not.toContain("Chocolate");

    // a device that's gone is dropped, and with nobody left there's no alarm
    items = [...items, special("3", "Rokeby Farms Protein Smoothie Banana")];
    answerWith = 410;
    await h.home.alarm();
    expect(pushed).toHaveLength(3);
    expect(h.ctx.alarm.at).toBeNull();
    expect(h.ctx.data.has("alerts")).toBe(false);
  });

  it("stops alerting a device when it switches them off or signs out", async () => {
    vapid = makeVapid();
    adminEmails = ["kim@example.com"];
    homes.tools = { now: () => now };
    const me = await signUp("kim@example.com");
    const h = homes.get(me.home);
    expect((await call("/cloud/push", { token: me.token, body: { subscription: await browserSub() } })).status).toBe(200);
    expect(h.ctx.data.has("alerts")).toBe(true);
    expect((await call("/cloud/push", { token: me.token, method: "DELETE" })).status).toBe(200);
    expect(h.ctx.data.has("alerts")).toBe(false);
    expect(h.ctx.alarm.at).toBeNull();

    expect((await call("/cloud/push", { token: me.token, body: { subscription: await browserSub() } })).status).toBe(200);
    expect((await call("/cloud/signout", { token: me.token, body: {} })).status).toBe(200);
    expect(h.ctx.data.has("alerts")).toBe(false);
  });

  it("is off without the service's key", async () => {
    const me = await signUp("lee@example.com");
    expect((await call("/cloud/push/key")).status).toBe(503);
    expect((await call("/cloud/push", { token: me.token, body: { subscription: await browserSub() } })).status).toBe(503);
  });
});

describe("the admin", () => {
  it("is the account whose email is ADMIN_EMAIL, and only that one", async () => {
    adminEmails = [" Sam@Example.com "];
    const sam = await signUp("sam@example.com");
    const kim = await signUp("kim@example.com");
    expect((sam as unknown as { admin: boolean }).admin).toBe(true);
    expect((kim as unknown as { admin: boolean }).admin).toBe(false);
    expect((await call("/cloud/me", { token: sam.token })).body.admin).toBe(true);
    expect((await call("/cloud/me", { token: kim.token })).body.admin).toBe(false);
    const again = await call("/cloud/signin", { body: { email: "SAM@example.com", key: sam.key } });
    expect(again.body.admin).toBe(true);
    // nobody is, until it's set
    adminEmails = undefined;
    expect((await call("/cloud/me", { token: sam.token })).body.admin).toBe(false);
  });

  it("is the only one who can have alerts", async () => {
    vapid = makeVapid();
    adminEmails = ["sam@example.com"];
    const kim = await signUp("kim@example.com");
    expect((await call("/cloud/push", { token: kim.token, body: { subscription: await browserSub() } })).status).toBe(403);
  });
});

describe("quick add from a phone", () => {
  /** What a Shortcut or the widget sends: the key as a bearer token, and the sentence. */
  const say = async (k: string, text: string, opts: { json?: boolean; form?: boolean; keyInBody?: boolean } = {}) => {
    const headers: Record<string, string> = { "cf-connecting-ip": ip };
    if (!opts.keyInBody) headers.authorization = `Bearer ${k}`;
    if (opts.json) headers.accept = "application/json";
    let body: string;
    if (opts.form) {
      headers["content-type"] = "application/x-www-form-urlencoded";
      body = new URLSearchParams({ text, ...(opts.keyInBody ? { key: k } : {}) }).toString();
    } else {
      headers["content-type"] = "application/json";
      body = JSON.stringify({ text, ...(opts.keyInBody ? { key: k } : {}) });
    }
    const res = await handle(new Request(`${BASE}/cloud/quick`, { method: "POST", headers, body }), store, now, { dataKey: DATA_KEY, homes });
    return { status: res.status, type: res.headers.get("content-type") ?? "", text: await res.text() };
  };
  const makeKey = async (token: string, name = "iPhone Shortcut", zone = "Australia/Melbourne") => {
    const r = await call("/cloud/quick/keys", { token, body: { name, zone } });
    expect(r.status).toBe(200);
    return r.body as { id: string; key: string };
  };
  const stateOf = (home: string) => homes.get(home).home["core"].state;

  beforeEach(() => {
    homes.tools = { now: () => now };
  });

  it("adds what was said to the home, tells its devices, and says what it did", async () => {
    const sam = await signUp("sam@example.com");
    const { key: k } = await makeKey(sam.token);
    expect(k.startsWith(`${sam.home}.`)).toBe(true);
    // a device that's open sees it straight away
    const desk = new FakeSocket();
    homes.get(sam.home).ctx.acceptWebSocket(desk, ["s"]);

    const r = await say(k, "add milk and eggs");
    expect(r).toMatchObject({ status: 200, text: "Added milk and eggs to the shopping list" });
    expect(r.type).toContain("text/plain");
    expect(stateOf(sam.home).shopping.map((i: { name: string }) => i.name)).toEqual(["milk", "eggs"]);
    expect(desk.sent.filter((m) => m.t === "op")).toHaveLength(2);

    // in the phone's zone: at T0 it's already the 10th in Melbourne
    await say(k, "remind me to call Mum tomorrow");
    expect(stateOf(sam.home).tasks.find((t: { title: string }) => t.title === "Call Mum")?.due).toBe("2025-12-11");
  });

  it("takes JSON, a form, or the key in the body, and answers in JSON when asked", async () => {
    const sam = await signUp("sam@example.com");
    const { key: k } = await makeKey(sam.token);
    expect(JSON.parse((await say(k, "add bread", { json: true })).text)).toEqual({ said: "Added bread to the shopping list", ok: true });
    expect((await say(k, "add jam", { form: true })).text).toBe("Added jam to the shopping list");
    expect((await say(k, "add butter", { keyInBody: true })).text).toBe("Added butter to the shopping list");
    expect((await say(k, "add tea", { form: true, keyInBody: true })).text).toBe("Added tea to the shopping list");
    const unsure = JSON.parse((await say(k, "how is the cat", { json: true })).text);
    expect(unsure.ok).toBe(false);
  });

  it("can take back the last thing it did, once, for a while", async () => {
    const sam = await signUp("sam@example.com");
    const { key: k } = await makeKey(sam.token);
    await say(k, "add milk");
    expect((await say(k, "undo that")).text).toBe("Took that back: added milk to the shopping list");
    expect(stateOf(sam.home).shopping).toEqual([]);
    expect((await say(k, "undo")).text).toBe("There's nothing to take back.");
    await say(k, "add milk");
    now += 16 * 60_000;
    expect((await say(k, "undo")).text).toBe("There's nothing to take back.");
    expect(stateOf(sam.home).shopping).toHaveLength(1);
  });

  it("refuses a wrong, removed or malformed key, and lists keys without their secrets", async () => {
    const sam = await signUp("sam@example.com");
    const { id, key: k } = await makeKey(sam.token);
    expect((await say(`${sam.home}.${"x".repeat(43)}`, "add milk")).status).toBe(401);
    expect((await say("nonsense", "add milk")).status).toBe(401);
    expect((await say(k, "")).status).toBe(400);

    const listed = await call("/cloud/quick/keys", { token: sam.token });
    expect(listed.body.keys).toEqual([{ id, name: "iPhone Shortcut", zone: "Australia/Melbourne", created: now, used: undefined }].map(({ used, ...rest }) => rest));
    expect(JSON.stringify(listed.body)).not.toContain(k.split(".")[1]);
    // nothing about the keys is kept in the clear
    expect(JSON.stringify([...homes.get(sam.home).ctx.data.values()].map((v) => (v instanceof Uint8Array ? [...v] : v)))).not.toContain("iPhone");

    expect((await call(`/cloud/quick/keys/${id}`, { token: sam.token, method: "DELETE" })).status).toBe(200);
    const gone = await say(k, "add milk");
    expect(gone.status).toBe(401);
    expect(gone.text).toMatch(/Make a new one/);
    // keys are made only for a signed-in account, with a real time zone
    expect((await call("/cloud/quick/keys", { body: { name: "x", zone: "Australia/Melbourne" } })).status).toBe(401);
    expect((await call("/cloud/quick/keys", { token: sam.token, body: { name: "x", zone: "Nowhere/Land" } })).status).toBe(400);
  });

  it("stops working for someone who leaves the home or deletes their account", async () => {
    const sam = await signUp("sam@example.com");
    const kim = await signUp("kim@example.com");
    const inv = await call("/cloud/invite", { token: sam.token, body: {} });
    await call("/cloud/join", { token: kim.token, body: { code: inv.body.code } });
    const kims = await makeKey(kim.token, "Kim's widget");
    const sams = await makeKey(sam.token);
    expect((await say(kims.key, "add milk")).status).toBe(200);
    await call("/cloud/leave", { token: kim.token, body: {} });
    expect((await say(kims.key, "add milk")).status).toBe(401);
    // Sam's still works
    expect((await say(sams.key, "add eggs")).status).toBe(200);
    await call("/cloud/delete", { token: sam.token, body: { key: sam.key } });
    expect((await say(sams.key, "add eggs")).status).toBe(401);
  });

  it("slows down a flood", async () => {
    const sam = await signUp("sam@example.com");
    const { key: k } = await makeKey(sam.token);
    for (let i = 0; i < CLOUD_LIMITS.quickPerAddress; i++) expect((await say(k, `what's on today`)).status).toBe(200);
    expect((await say(k, "add milk")).status).toBe(429);
    now += 61_000;
    expect((await say(k, "add milk")).status).toBe(200);
  });
});
