import { beforeEach, describe, expect, it } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { handle, LIMITS, type Store } from "../neighbourhood/src/service";
import { MemoryStore } from "../neighbourhood/src/memory";
import { D1Store, type D1Database } from "../neighbourhood/src/d1";
import { GESTURE_KINDS } from "../src/data/gestures";

const BASE = "https://hood.test";
const A = { id: "flat-aaaaaaaaaaaaaaaa", secret: "a".repeat(43) };
const B = { id: "flat-bbbbbbbbbbbbbbbb", secret: "b".repeat(43) };
const C = { id: "flat-cccccccccccccccc", secret: "c".repeat(43) };
const DAY = 86_400_000;

/** D1's calls, answered by an in-memory SQLite with the real migrations, so the D1 store runs as it would. */
function fakeD1(): D1Database {
  const db = new DatabaseSync(":memory:");
  const dir = new URL("../neighbourhood/migrations/", import.meta.url);
  for (const f of readdirSync(dir).sort()) db.exec(readFileSync(new URL(f, dir), "utf8"));
  const statement = (sql: string, args: unknown[] = []): any => ({
    bind: (...values: unknown[]) => statement(sql, values),
    first: async () => (db.prepare(sql).get(...(args as any[])) as any) ?? null,
    all: async () => ({ results: db.prepare(sql).all(...(args as any[])) as any[] }),
    run: async () => void db.prepare(sql).run(...(args as any[])),
  });
  return { prepare: (sql) => statement(sql), batch: async (list: any[]) => void (await Promise.all(list.map((s) => s.run()))) };
}

const stores: [string, () => Store][] = [
  ["the memory store", () => new MemoryStore()],
  ["the D1 store", () => new D1Store(fakeD1())],
];

describe.each(stores)("gestures, in %s", (_name, make) => {
  let store: Store;
  let now: number;

  async function call(method: string, path: string, body?: unknown, secret?: string, since?: number) {
    const headers: Record<string, string> = { "cf-connecting-ip": "1.2.3.4" };
    if (secret) headers.authorization = `Bearer ${secret}`;
    const res = await handle(new Request(BASE + path + (since === undefined ? "" : `?since=${since}`), { method, headers, body: body === undefined ? undefined : JSON.stringify(body) }), store, now);
    return { status: res.status, body: (await res.json().catch(() => null)) as any };
  }
  const share = (f: typeof A, name = "Flat") => call("PUT", `/flats/${f.id}`, { name, owned: {}, level: 1 }, f.secret);
  const create = (f: typeof A) => call("POST", "/hoods", { name: "St", flat: f.id }, f.secret);
  const join = (f: typeof A, code: string) => call("POST", `/hoods/${code}/join`, { flat: f.id }, f.secret);
  const leave = (f: typeof A, code: string) => call("POST", `/hoods/${code}/leave`, { flat: f.id }, f.secret);
  const send = (from: typeof A, to: typeof A, kind: unknown, extra: object = {}) => call("POST", `/flats/${to.id}/gestures`, { flat: from.id, kind, ...extra }, from.secret);
  const inbox = (me: typeof A, since?: number) => call("GET", `/flats/${me.id}/gestures`, undefined, me.secret, since);

  let code: string;
  beforeEach(async () => {
    store = make();
    now = Date.UTC(2026, 11, 9, 10);
    await share(A, "Alex");
    await share(B, "Sam");
    await share(C, "Out of town");
    code = (await create(A)).body.code;
    await join(B, code);
  });

  it("go from one neighbour to another, and only the recipient can read them", async () => {
    const sent = await send(A, B, "sticker:star");
    expect(sent.status).toBe(200);
    expect(sent.body).toMatchObject({ kind: "sticker:star", at: now });
    const got = await inbox(B);
    expect(got.body.gestures).toEqual([{ id: sent.body.id, from: A.id, name: "Alex", kind: "sticker:star", at: now }]);
    expect((await inbox(A)).body.gestures).toEqual([]);
    expect((await call("GET", `/flats/${B.id}/gestures`, undefined, A.secret)).status).toBe(403);
    expect((await call("GET", `/flats/${B.id}/gestures`)).status).toBe(403);
  });

  it("need the sender's own secret", async () => {
    expect((await call("POST", `/flats/${B.id}/gestures`, { flat: A.id, kind: "wave" }, B.secret)).status).toBe(403);
    expect((await call("POST", `/flats/${B.id}/gestures`, { flat: A.id, kind: "wave" })).status).toBe(403);
  });

  it("accept each kind on the list and nothing else", async () => {
    expect(GESTURE_KINDS).toEqual(["wave", "sticker:heart", "sticker:star", "sticker:flower", "sticker:sun", "sticker:cat", "sticker:nice", "gift:plant"]);
    for (const kind of ["wave", "sticker:heart", "gift:plant"]) {
      now += 2 * DAY;
      expect((await send(A, B, kind)).status).toBe(200);
    }
    for (const bad of ["hello", "sticker:skull", "sticker:", "gift:car", "", 4, null, { a: 1 }]) expect((await send(A, B, bad)).status).toBe(400);
  });

  it("are only between neighbours who share a neighbourhood", async () => {
    expect((await send(A, C, "wave")).status).toBe(403);
    expect((await send(C, A, "wave")).status).toBe(403);
    expect((await send(A, A, "wave")).status).toBe(400);
    expect((await call("POST", "/flats/flat-doesnotexist0000/gestures", { flat: A.id, kind: "wave" }, A.secret)).status).toBe(403);
    // sharing any one neighbourhood is enough
    const other = (await create(C)).body.code;
    await join(A, other);
    expect((await send(A, C, "wave")).status).toBe(200);
  });

  it("ignore anything sent besides the kind, and keep nothing else", async () => {
    const sent = await send(A, B, "wave", { text: "SECRET message", note: "hi", name: "Mallory", at: 1, tasks: ["milk"] });
    expect(sent.status).toBe(200);
    expect(Object.keys(sent.body).sort()).toEqual(["at", "id", "kind"]);
    const got = (await inbox(B)).body.gestures[0];
    expect(Object.keys(got).sort()).toEqual(["at", "from", "id", "kind", "name"]);
    expect(got).toMatchObject({ name: "Alex", at: now });
    const kept = JSON.stringify(await store.gesturesTo(B.id, 0, 10));
    expect(kept).not.toMatch(/SECRET|Mallory|milk|"hi"/);
  });

  it("are limited to 3 a day from one neighbour to another", async () => {
    for (let i = 0; i < LIMITS.gestures.perPair; i++) expect((await send(A, B, "wave")).status).toBe(200);
    expect((await send(A, B, "wave")).status).toBe(429);
    // not for someone else, nor the other way round
    expect((await send(B, A, "wave")).status).toBe(200);
    // a day later, they can again
    now += DAY + 1000;
    expect((await send(A, B, "wave")).status).toBe(200);
  });

  it("allow one gift a day for each neighbour", async () => {
    expect((await send(A, B, "gift:plant")).status).toBe(200);
    const again = await send(A, B, "gift:plant");
    expect(again.status).toBe(429);
    expect(again.body.error).toMatch(/gift/i);
    expect((await send(A, B, "wave")).status).toBe(200);
    now += DAY + 1000;
    expect((await send(A, B, "gift:plant")).status).toBe(200);
  });

  it("are limited to 30 a day from one flat, to all its neighbours", async () => {
    // fill the day with many neighbours: each can be sent 3
    const flats = [];
    for (let i = 0; i < 11; i++) {
      const f = { id: `flat-n${String(i).padStart(14, "0")}`, secret: String(i).padStart(2, "0").repeat(22) };
      await share(f, `N${i}`);
      await join(f, code);
      flats.push(f);
    }
    let sent = 0;
    for (const f of flats) for (let k = 0; k < LIMITS.gestures.perPair; k++) if ((await send(A, f, "wave")).status === 200) sent++;
    expect(sent).toBe(LIMITS.gestures.perDay);
    const over = await send(A, B, "wave");
    expect(over.status).toBe(429);
    expect(over.body.error).toMatch(/today/);
    now += DAY + 1000;
    expect((await send(A, B, "wave")).status).toBe(200);
  });

  it("give the newest 50 since a time, with the sender's current name", async () => {
    await send(A, B, "wave");
    now += 1000;
    await share(A, "Alexandra");
    await send(A, B, "sticker:cat");
    const all = (await inbox(B)).body.gestures;
    expect(all.map((g: any) => g.kind)).toEqual(["sticker:cat", "wave"]);
    expect(all[1].name).toBe("Alexandra");
    expect((await inbox(B, now)).body.gestures.map((g: any) => g.kind)).toEqual(["sticker:cat"]);
    // 50 at most
    for (let i = 0; i < 60; i++) await store.addGesture({ id: `g${i}`, from: A.id, to: B.id, kind: "wave", at: now + 1 + i });
    expect((await inbox(B)).body.gestures).toHaveLength(LIMITS.gestures.shown);
  });

  it("are dropped after 14 days, even when asked for", async () => {
    await send(A, B, "wave");
    now += 13 * DAY;
    expect((await inbox(B, 0)).body.gestures).toHaveLength(1);
    now += 2 * DAY;
    expect((await inbox(B, 0)).body.gestures).toEqual([]);
    expect(await store.gesturesTo(B.id, 0, 10)).toEqual([]);
  });

  it("go with a flat that leaves its last neighbourhood, both ways", async () => {
    await send(A, B, "wave");
    await send(B, A, "sticker:sun");
    await leave(B, code);
    expect(await store.getFlat(B.id)).toBeNull();
    expect(await store.gesturesTo(A.id, 0, 10)).toEqual([]);
    expect(await store.gesturesTo(B.id, 0, 10)).toEqual([]);
    expect(await store.gesturesFrom(A.id, 0)).toEqual([]);
  });

  it("go with a flat that is deleted, both ways", async () => {
    await send(A, B, "wave");
    await send(B, A, "wave");
    expect((await call("DELETE", `/flats/${A.id}`, undefined, A.secret)).status).toBe(200);
    expect(await store.gesturesTo(B.id, 0, 10)).toEqual([]);
    expect(await store.gesturesFrom(B.id, 0)).toEqual([]);
  });

  it("stay when a flat leaves one neighbourhood but is in another", async () => {
    const two = (await create(B)).body.code;
    await send(A, B, "wave");
    await leave(B, two);
    expect(await store.gesturesTo(B.id, 0, 10)).toHaveLength(1);
  });
});
