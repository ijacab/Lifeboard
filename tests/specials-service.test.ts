import { beforeEach, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { handle, LIMITS } from "../neighbourhood/src/service";
import { MemoryStore } from "../neighbourhood/src/memory";
import { b64, random } from "../neighbourhood/src/seal";
import { checkSlot, cleanTerm, REEF_SEARCH, specialsIn } from "../neighbourhood/src/specials";

// a real answer from ReefAPI's Coles search for "milk", trimmed of fields this doesn't read
const MILK = JSON.parse(readFileSync(new URL("./fixtures/reef-coles-search-milk.json", import.meta.url), "utf8"));

/** Melbourne time, AEDT (UTC+11) in December. */
const mel = (y: number, mo: number, d: number, h: number) => Date.UTC(y, mo - 1, d, h - 11);

describe("checkSlot", () => {
  it("starts a check at 6am Melbourne time on Wednesday and on Saturday", () => {
    // Wednesday 9 December 2026
    expect(checkSlot(mel(2026, 12, 9, 7))).toEqual({ week: "2026-12-09", slot: "2026-12-09" });
    expect(checkSlot(mel(2026, 12, 9, 5))).toEqual({ week: "2026-12-02", slot: "2026-12-05" });
    expect(checkSlot(mel(2026, 12, 11, 20))).toEqual({ week: "2026-12-09", slot: "2026-12-09" });
    expect(checkSlot(mel(2026, 12, 12, 6))).toEqual({ week: "2026-12-09", slot: "2026-12-12" });
    expect(checkSlot(mel(2026, 12, 15, 23))).toEqual({ week: "2026-12-09", slot: "2026-12-12" });
    expect(checkSlot(mel(2026, 12, 16, 6))).toEqual({ week: "2026-12-16", slot: "2026-12-16" });
  });

  it("follows Melbourne's clock through daylight saving", () => {
    // Wednesday 1 July 2026, AEST (UTC+10): 6am is 20:00 UTC the day before
    expect(checkSlot(Date.UTC(2026, 5, 30, 20, 30)).slot).toBe("2026-07-01");
    expect(checkSlot(Date.UTC(2026, 5, 30, 19, 30)).slot).toBe("2026-06-27");
  });
});

describe("cleanTerm", () => {
  it("keeps plain words, in lower case", () => {
    expect(cleanTerm("  Rokeby   Protein Smoothies ")).toBe("rokeby protein smoothies");
    expect(cleanTerm("Gym Bod choc-dip sticks <script>")).toBe("gym bod choc-dip sticks script");
    expect(cleanTerm("x")).toBe("");
    expect(cleanTerm(42)).toBe("");
    expect(cleanTerm("a".repeat(100))).toHaveLength(60);
  });
});

describe("specialsIn", () => {
  it("keeps only what's on special, with its prices", () => {
    const got = specialsIn(MILK);
    expect(got.map((s) => s.id)).toEqual(["7292254", "1902454", "4950894"]);
    expect(got[0]).toEqual({
      id: "7292254",
      name: "Vitasoy Uht Oat Milk",
      size: "1L",
      price: 2.5,
      was: 3.3,
      save: 0.8,
      offer: null,
      url: "https://www.coles.com.au/product/vitasoy-uht-oat-milk-1l-7292254",
    });
  });

  it("counts half price and multi-buy, and skips paid placements", () => {
    const row = (over: object) => ({ product_id: "1", title: "Thing", price: 2, ...over });
    const got = specialsIn({
      data: {
        results: [row({ product_id: "1", half_price: true }), row({ product_id: "2", multi_buy_offer: "2 for $5", price_description: "2 for $5" }), row({ product_id: "3", promotion_type: "special", sponsored: true }), row({ product_id: "4", promotion_type: "everyday" })],
      },
    });
    expect(got.map((s) => [s.id, s.offer])).toEqual([
      ["1", "1/2 Price"],
      ["2", "2 for $5"],
    ]);
  });

  it("needs something to show for a special, not just Coles's flag", () => {
    const row = (over: object) => ({ product_id: "1", title: "Rokeby Protein Smoothie Dutch Chocolate", price: 5, promotion_type: "special", ...over });
    const got = specialsIn({
      data: {
        results: [
          row({ product_id: "bare" }),
          row({ product_id: "multi", multi_buy: { min_quantity: 2, unit_price: 4 } }),
          row({ product_id: "dearer", multi_buy: { min_quantity: 2, unit_price: 5 } }),
          row({ product_id: "said", multi_buy_offer: "3 for $12" }),
        ],
      },
    });
    expect(got.map((s) => [s.id, s.offer, s.save])).toEqual([
      ["multi", "2 for $8.00", 1],
      ["said", "3 for $12", 1],
    ]);
  });

  it("won't pass on links that aren't Coles's", () => {
    const got = specialsIn({ data: { results: [{ product_id: "1", title: "T", price: 1, half_price: true, url: "https://evil.example/x" }] } });
    expect(got[0].url).toBeNull();
  });

  it("throws on an answer with no results", () => {
    expect(() => specialsIn({ ok: true })).toThrow();
  });
});

describe("GET /specials", () => {
  let store: MemoryStore;
  let now: number;
  let sent: { url: string; body: any; key: string | null }[];
  let answer: () => Response;

  const fakeFetch = (async (url: string, init: RequestInit) => {
    sent.push({ url, body: JSON.parse(String(init.body)), key: new Headers(init.headers).get("x-api-key") });
    return answer();
  }) as unknown as typeof fetch;

  // specials are the admin's: asked for with the admin's sign-in
  const DATA_KEY = b64(random(32));
  const accounts = { dataKey: DATA_KEY, adminEmails: ["Boss@Example.com"], homes: { fetch: async () => new Response(null, { status: 204 }) } };
  let admin: string;
  const signUp = async (email: string) => {
    const res = await handle(new Request("https://hood.test/cloud/signup", { method: "POST", body: JSON.stringify({ email, key: b64(random(32)) }) }), store, now, accounts);
    return ((await res.json()) as { token: string; admin: boolean });
  };

  const get = async (query: string, deps: { reefKey?: string } = { reefKey: "k-123" }, ip = "1.2.3.4", token: string | null = admin) => {
    const headers: Record<string, string> = { "cf-connecting-ip": ip, ...(token ? { authorization: `Bearer ${token}` } : {}) };
    const res = await handle(new Request(`https://hood.test/specials?${query}`, { headers }), store, now, { ...accounts, ...deps, fetch: fakeFetch });
    return { status: res.status, body: (await res.json()) as any, headers: res.headers };
  };

  beforeEach(async () => {
    store = new MemoryStore();
    now = mel(2026, 12, 9, 12);
    sent = [];
    answer = () => new Response(JSON.stringify(MILK), { status: 200 });
    const boss = await signUp("boss@example.com");
    expect(boss.admin).toBe(true);
    admin = boss.token;
  });

  it("is only for the admin, signed in", async () => {
    expect((await get("postcode=3000&q=milk", undefined, "1.2.3.4", null)).status).toBe(403);
    const other = await signUp("friend@example.com");
    expect(other.admin).toBe(false);
    expect((await get("postcode=3000&q=milk", undefined, "1.2.3.4", other.token)).status).toBe(403);
    expect((await get("postcode=3000&q=milk", undefined, "1.2.3.4", b64(random(32)))).status).toBe(403);
    expect(sent).toHaveLength(0);
    expect((await get("postcode=3000&q=milk")).status).toBe(200);
  });

  it("is off without a ReefAPI key", async () => {
    expect((await get("postcode=3000&q=milk", {})).status).toBe(503);
    expect(sent).toHaveLength(0);
  });

  it("searches each word near the postcode, and sends nothing else", async () => {
    const r = await get("postcode=3000&q=Milk&q=oat%20milk&q=milk");
    expect(r.status).toBe(200);
    expect(r.headers.get("access-control-allow-origin")).toBe("*");
    expect(r.body.week).toBe("2026-12-09");
    expect(r.body.terms.map((t: any) => t.term)).toEqual(["milk", "oat milk"]);
    expect(r.body.terms[0].items).toHaveLength(3);
    expect(sent.map((s) => s.url)).toEqual([REEF_SEARCH, REEF_SEARCH]);
    expect(sent.map((s) => s.body)).toEqual([
      { query: "milk", postcode: "3000" },
      { query: "oat milk", postcode: "3000" },
    ]);
    expect(sent.every((s) => s.key === "k-123")).toBe(true);
  });

  it("keeps an answer until the next check, for everyone", async () => {
    await get("postcode=3000&q=milk");
    now = mel(2026, 12, 11, 12);
    await get("postcode=3000&q=milk", undefined, "5.6.7.8");
    expect(sent).toHaveLength(1);
    now = mel(2026, 12, 12, 7);
    await get("postcode=3000&q=milk");
    expect(sent).toHaveLength(2);
  });

  it("keeps nothing that says who asked or what in plain words", async () => {
    await get("postcode=3000&q=rokeby%20protein%20smoothies");
    const keys = [...store.searches.keys()];
    expect(keys).toHaveLength(1);
    expect(keys[0]).toMatch(/^[0-9a-f]{64}$/);
  });

  it("falls back to the last answer when Coles can't be checked", async () => {
    await get("postcode=3000&q=milk");
    now = mel(2026, 12, 12, 7);
    answer = () => new Response("{}", { status: 502 });
    const r = await get("postcode=3000&q=milk&q=bread");
    expect(r.status).toBe(200);
    expect(r.body.terms[0]).toMatchObject({ term: "milk", stale: true });
    expect(r.body.terms[0].items).toHaveLength(3);
    expect(r.body.terms[1]).toMatchObject({ term: "bread", items: [] });
    expect(r.body.terms[1].error).toBeTruthy();
  });

  it("caps fresh searches, from one address and in all", async () => {
    for (let i = 0; i < LIMITS.searchesPerAddress + 2; i++) await get(`postcode=3000&q=thing${i}`);
    expect(sent).toHaveLength(LIMITS.searchesPerAddress);
    let ip = 0;
    for (let i = 0; i < LIMITS.searchesPerDay; i++) await get(`postcode=3000&q=other${i}`, undefined, `9.9.9.${ip++ % 250}`);
    expect(sent).toHaveLength(LIMITS.searchesPerDay);
  });

  it("checks what it's asked", async () => {
    expect((await get("postcode=300&q=milk")).status).toBe(400);
    expect((await get("postcode=3000")).status).toBe(400);
    expect((await get(`postcode=3000&${Array.from({ length: 11 }, (_, i) => `q=thing${i}`).join("&")}`)).status).toBe(400);
  });
});
