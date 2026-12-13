import { beforeEach, describe, expect, it } from "vitest";
import { cleanName, cleanOwned, handle, LIMITS, normaliseCode } from "../neighbourhood/src/service";
import { MemoryStore } from "../neighbourhood/src/memory";

const BASE = "https://hood.test";
const A = { id: "flat-aaaaaaaaaaaaaaaa", secret: "a".repeat(43) };
const B = { id: "flat-bbbbbbbbbbbbbbbb", secret: "b".repeat(43) };

let store: MemoryStore;
let now: number;
let ip: string;

async function call(method: string, path: string, body?: unknown, secret?: string) {
  const headers: Record<string, string> = { "cf-connecting-ip": ip };
  if (secret) headers.authorization = `Bearer ${secret}`;
  if (body !== undefined) headers["content-type"] = "application/json";
  const res = await handle(new Request(BASE + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) }), store, now);
  return { status: res.status, body: (await res.json().catch(() => null)) as any, headers: res.headers };
}

const share = (f: typeof A, body: unknown = { name: "Mine", owned: { "bedroom-rug": 1 }, level: 2 }) => call("PUT", `/flats/${f.id}`, body, f.secret);
const create = (f: typeof A, name = "Test street") => call("POST", "/hoods", { name, flat: f.id }, f.secret);
const join = (f: typeof A, code: string) => call("POST", `/hoods/${code}/join`, { flat: f.id }, f.secret);
const leave = (f: typeof A, code: string) => call("POST", `/hoods/${code}/leave`, { flat: f.id }, f.secret);

beforeEach(() => {
  store = new MemoryStore();
  now = Date.UTC(2026, 11, 9, 10);
  ip = "1.2.3.4";
});

describe("flats", () => {
  it("are created by their first share, and then only changed with their secret", async () => {
    expect((await share(A)).status).toBe(200);
    expect((await call("PUT", `/flats/${A.id}`, { name: "Stolen" }, B.secret)).status).toBe(403);
    expect((await call("PUT", `/flats/${A.id}`, { name: "Stolen" })).status).toBe(401);
    expect((await share(A, { name: "Renamed", owned: {}, level: 1 })).body.name).toBe("Renamed");
  });

  it("keep only the public bits, whatever is sent", async () => {
    const res = await share(A, {
      name: "Sam's place",
      owned: { "bedroom-rug": 1, sofa: 99, "not-a-thing": 1, bed: "x" },
      level: 3,
      tasks: [{ title: "SECRET" }],
      shopping: ["milk"],
      place: "Melbourne",
    });
    expect(res.body).toEqual({ id: A.id, name: "Sam's place", owned: { "bedroom-rug": 1, sofa: expect.any(Number) }, level: 3, updated: "2026-12-09" });
    expect(res.body.owned.sofa).toBeLessThan(99);
    const saved = JSON.stringify(store.flats.get(A.id));
    expect(saved).not.toMatch(/SECRET|milk|Melbourne/);
  });

  it("keep an avatar's look only when every part of it is one of the app's", async () => {
    const look = { skin: 2, hair: 1, style: 3, top: 4 };
    expect((await share(A, { name: "", owned: {}, level: 1, look })).body.look).toEqual(look);
    expect((await share(A, { name: "", owned: {}, level: 1, look: { ...look, top: 99 } })).body.look).toBeUndefined();
    expect((await share(A, { name: "", owned: {}, level: 1, look: { ...look, extra: "SECRET" } })).body.look).toEqual(look);
    expect(JSON.stringify(store.flats.get(A.id))).not.toMatch(/SECRET/);
  });

  it("can be deleted, which takes them out of every neighbourhood", async () => {
    await share(A);
    await share(B);
    const code = (await create(A)).body.code;
    await join(B, code);
    expect((await call("DELETE", `/flats/${B.id}`, undefined, A.secret)).status).toBe(403);
    expect((await call("DELETE", `/flats/${B.id}`, undefined, B.secret)).status).toBe(200);
    expect((await call("GET", `/hoods/${code}`)).body.flats.map((f: any) => f.id)).toEqual([A.id]);
  });
});

describe("neighbourhoods", () => {
  it("are made with a code, and seen by whoever has it", async () => {
    await share(A);
    const made = await create(A, "Rose St");
    expect(made.status).toBe(200);
    expect(made.body.code).toMatch(/^[2-9A-Z]{4}-[2-9A-Z]{4}$/);
    const seen = await call("GET", `/hoods/${made.body.code.toLowerCase().replace("-", " ")}`);
    expect(seen.body).toMatchObject({ name: "Rose St", flats: [{ id: A.id, name: "Mine" }] });
    // no secrets, ever
    expect(JSON.stringify(seen.body)).not.toMatch(/secret|aaaaaaaaaaaaaaaaaaaaaaaa/i);
  });

  it("can be joined, and a flat can be in several", async () => {
    await share(A);
    await share(B);
    const one = (await create(A, "One")).body.code;
    const two = (await create(A, "Two")).body.code;
    expect((await join(B, one)).body.flats).toHaveLength(2);
    expect((await join(B, two)).body.flats).toHaveLength(2);
    expect(await store.hoodsOf(B.id)).toHaveLength(2);
    // joining twice changes nothing
    expect((await join(B, one)).body.flats).toHaveLength(2);
  });

  it("can't be joined for someone else", async () => {
    await share(A);
    await share(B);
    const code = (await create(A)).body.code;
    expect((await call("POST", `/hoods/${code}/join`, { flat: B.id }, A.secret)).status).toBe(403);
  });

  it("forget a flat that leaves its last one, and vanish when empty", async () => {
    await share(A);
    await share(B);
    const one = (await create(A, "One")).body.code;
    const two = (await create(B, "Two")).body.code;
    await join(B, one);
    await leave(B, one);
    expect(store.flats.has(B.id)).toBe(true); // still in Two
    await leave(B, two);
    expect(store.flats.has(B.id)).toBe(false);
    expect((await call("GET", `/hoods/${two}`)).status).toBe(404);
    expect((await call("GET", `/hoods/${one}`)).body.flats).toHaveLength(1);
  });

  it("have limits", async () => {
    await share(A);
    for (let i = 0; i < LIMITS.hoodsPerFlat; i++) expect((await create(A, `H${i}`)).status).toBe(200);
    expect((await create(A, "One too many")).status).toBe(409);
  });

  it("slow down whoever guesses codes", async () => {
    let last = 0;
    for (let i = 0; i <= LIMITS.misses; i++) last = (await call("GET", "/hoods/ZZZZ-ZZZZ")).status;
    expect(last).toBe(429);
    ip = "5.6.7.8";
    expect((await call("GET", "/hoods/ZZZZ-ZZZZ")).status).toBe(404);
  });
});

describe("the service", () => {
  it("answers any origin, since it uses no cookies", async () => {
    const res = await handle(new Request(`${BASE}/hoods`, { method: "OPTIONS" }), store, now);
    expect(res.status).toBe(204);
    expect(res.headers.get("access-control-allow-origin")).toBe("*");
  });

  it("cleans names", () => {
    expect(cleanName("  Sam's\u0000 place  https://spam.example now ")).toBe("Sam's place now");
    expect(cleanName("x".repeat(80))).toHaveLength(LIMITS.name);
    expect(cleanName(42)).toBe("");
  });

  it("reads codes however they're typed", () => {
    expect(normaliseCode("k7qx 9mzp")).toBe("K7QX9MZP");
    expect(normaliseCode("K7QX-9MZP")).toBe("K7QX9MZP");
    expect(normaliseCode("K7QX-9MZ0")).toBe(""); // 0 isn't used: it looks like O
  });

  it("keeps only upgrades the app has", () => {
    expect(cleanOwned({ "bedroom-rug": 1, nonsense: 3, sofa: 0, bed: 1.5 })).toEqual({ "bedroom-rug": 1 });
  });
});
