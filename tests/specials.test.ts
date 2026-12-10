import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { dealText, foundIn, isMatch, specialsQuery, words, type SpecialsAnswer } from "../src/data/specials";
import { initialState, load, reducer, WATCH_CAP } from "../src/data/reducer";
import { runnerWatch } from "../src/notify";
import type { Special } from "../neighbourhood/src/specials";
import type { WatchItem } from "../src/data/types";

const item = (id: string, name: string, over: Partial<Special> = {}): Special => ({ id, name, size: null, price: 3.5, was: 4.75, save: 1.25, offer: null, url: null, ...over });
const watched = (term: string, over: Partial<WatchItem> = {}): WatchItem => ({ id: `w-${term}`, term, addedAt: 1, ...over });

describe("isMatch", () => {
  it("finds the two things asked for", () => {
    expect(isMatch("rokeby protein smoothies", "Rokeby Farms Protein Smoothie Chocolate")).toBe(true);
    expect(isMatch("gym bod choc dip stick ice creams", "Gym Bod Choc Dipped Sticks 4 Pack")).toBe(true);
    expect(isMatch("gym bod choc dip stick ice creams", "Gym Bod Ice Cream Sticks Choc Dipped 4 Pack 360mL")).toBe(true);
  });

  it("doesn't take one shared word for a match", () => {
    expect(isMatch("rokeby protein smoothies", "Rokeby Farms Whole Milk 1L")).toBe(false);
    expect(isMatch("rokeby protein smoothies", "Up & Go Protein Energize Choc")).toBe(false);
    expect(isMatch("gym bod choc dip stick ice creams", "Peters Drumstick Choc 4 Pack")).toBe(false);
  });

  it("tells this week's real Coles products apart", () => {
    // what Coles's search gave for the two watched things on 9 December 2026
    const sticks = "gym bod choc dip stick ice creams";
    expect(isMatch(sticks, "Gym Bod Caramel Protein Choc Dipped Sticks 4 Pack")).toBe(true);
    expect(isMatch(sticks, "Gym Bod Pistachio Choc Top Protein Ice Cream Tub")).toBe(false);
    expect(isMatch(sticks, "Gym Bod Cookies & Cream Choc Top Protein Ice Cream")).toBe(false);
    expect(isMatch(sticks, "Gym Bod Protein Powder Choc Pudding")).toBe(false);
    const smoothies = "rokeby protein smoothies";
    for (const flavour of ["Dutch Chocolate", "Double Espresso", "Strawberry", "Vanilla Wafer", "Banana Honey Cinnamon", "Choc Honeycomb"])
      expect(isMatch(smoothies, `Rokeby Protein Smoothie ${flavour}`)).toBe(true);
  });

  it("doesn't need the words for what kind of thing it is", () => {
    expect(isMatch("ice cream", "Peters Original Vanilla Ice Cream")).toBe(true);
    expect(isMatch("magnum ice creams", "Magnum Classic 4 Pack")).toBe(true);
  });

  it("takes a single word on its own", () => {
    expect(isMatch("tim tams", "Arnott's Tim Tam Original")).toBe(true);
    expect(isMatch("lindt", "Lindt Excellence 70% Cocoa")).toBe(true);
    expect(isMatch("lindt", "Cadbury Dairy Milk")).toBe(false);
  });

  it("ignores sizes and filler words", () => {
    expect(words("Gym Bod Choc-Dipped Sticks 4 Pack 360mL")).toEqual(["gym", "bod", "choc", "dipped", "sticks"]);
    expect(words("Coles Full Cream Milk 3L")).toEqual(["full", "cream", "milk"]);
  });
});

describe("foundIn", () => {
  const answer: SpecialsAnswer = {
    week: "2026-12-09",
    checked: "2026-12-09",
    postcode: "3000",
    terms: [
      { term: "rokeby protein smoothies", items: [item("1", "Rokeby Farms Protein Smoothie Chocolate"), item("2", "Rokeby Farms Whole Milk")] },
      { term: "gym bod choc dip stick ice creams", items: [] },
    ],
  };

  it("keeps what matches each watched thing, and only those on special", () => {
    const got = foundIn([watched("Rokeby  Protein Smoothies"), watched("gym bod choc dip stick ice creams")], answer);
    expect(got).toHaveLength(1);
    expect(got[0].items.map((i) => i.id)).toEqual(["1"]);
  });

  it("leaves out products marked Not this", () => {
    expect(foundIn([watched("rokeby protein smoothies", { not: ["1"] })], answer)).toEqual([]);
  });

  it("is empty with no answer yet", () => {
    expect(foundIn([watched("milk")], null)).toEqual([]);
  });
});

describe("dealText", () => {
  it("prefers Coles's own words, then the saving", () => {
    expect(dealText(item("1", "x", { offer: "1/2 Price" }))).toBe("1/2 Price");
    expect(dealText(item("1", "x", { offer: "2 for $9.40" }))).toBe("2 for $9.40");
    expect(dealText(item("1", "x"))).toBe("Save $1.25");
    expect(dealText(item("1", "x", { save: null }))).toBe("Was $4.75");
  });
});

describe("specialsQuery", () => {
  it("sends the postcode and each word, cleaned as the service cleans them", () => {
    const q = new URLSearchParams(specialsQuery([watched("Rokeby Protein Smoothies!"), watched("Gym Bod")], "3121"));
    expect(q.get("postcode")).toBe("3121");
    expect(q.getAll("q")).toEqual(["rokeby protein smoothies", "gym bod"]);
  });
});

describe("the watch list", () => {
  const add = (s: typeof initialState, term: string, id = term, now = 1) => reducer(s, { type: "watch/add", id, term, now });

  it("adds, skips repeats and blanks, and stops at the cap", () => {
    let s = add(initialState, "  Rokeby   protein smoothies ");
    expect(s.watch.map((w) => w.term)).toEqual(["Rokeby protein smoothies"]);
    s = add(s, "rokeby protein smoothies", "again");
    s = add(s, " ! ", "blank");
    expect(s.watch).toHaveLength(1);
    for (let i = 0; i < 20; i++) s = add(s, `thing ${i}`);
    expect(s.watch).toHaveLength(WATCH_CAP);
  });

  it("removes, puts back, and remembers what isn't it", () => {
    let s = add(initialState, "milk", "a", 1);
    s = add(s, "bread", "b", 2);
    const milk = s.watch[0];
    s = reducer(s, { type: "watch/remove", id: "a" });
    expect(s.watch.map((w) => w.id)).toEqual(["b"]);
    s = reducer(s, { type: "watch/restore", item: milk });
    expect(s.watch.map((w) => w.id)).toEqual(["a", "b"]);
    s = reducer(s, { type: "watch/not", id: "a", product: "123" });
    s = reducer(s, { type: "watch/not", id: "a", product: "123" });
    expect(s.watch[0].not).toEqual(["123"]);
  });

  it("starts empty, near Melbourne's CBD, and survives a reload", () => {
    expect(load(null).watch).toEqual([]);
    expect(load(null).settings.colesPostcode).toBe("3000");
    const old = JSON.stringify({ ...initialState, watch: undefined, settings: { ...initialState.settings, colesPostcode: undefined } });
    expect(load(old).watch).toEqual([]);
    expect(load(old).settings.colesPostcode).toBe("3000");
    const s = add(initialState, "milk");
    expect(load(JSON.stringify(s)).watch).toEqual(s.watch);
  });
});

describe("the background runner", () => {
  // public/runners/specials.js runs in Capacitor's own small engine; here with stand-ins for its APIs
  const src = readFileSync(new URL("../public/runners/specials.js", import.meta.url), "utf8");
  type Handler = (resolve: () => void, reject: (e: unknown) => void, args?: unknown) => void;

  function runner(answer: unknown) {
    const handlers: Record<string, Handler> = {};
    const kv = new Map<string, string>();
    const shown: { title: string; body: string }[][] = [];
    const asked: string[] = [];
    const auth: string[] = [];
    const api = new Function(
      "addEventListener",
      "CapacitorKV",
      "CapacitorNotifications",
      "fetch",
      `${src}\nreturn { isMatch: isMatch };`,
    )(
      (name: string, h: Handler) => (handlers[name] = h),
      { get: (k: string) => ({ value: kv.get(k) ?? "" }), set: (k: string, v: string) => kv.set(k, v) },
      { schedule: (n: { title: string; body: string }[]) => shown.push(n) },
      async (url: string, init?: { headers?: Record<string, string> }) => {
        asked.push(url);
        auth.push(init?.headers?.Authorization ?? "");
        return { ok: true, json: async () => answer };
      },
    ) as { isMatch: (a: string, b: string) => boolean };
    const fire = (name: string, args?: unknown) => new Promise<void>((resolve, reject) => handlers[name](resolve, reject, args));
    return { api, fire, shown, asked, auth };
  }

  const answer: SpecialsAnswer = {
    week: "2026-12-09",
    checked: "2026-12-09",
    postcode: "3000",
    terms: [{ term: "rokeby protein smoothies", items: [item("1", "Rokeby Farms Protein Smoothie Chocolate", { size: "425mL" }), item("2", "Rokeby Farms Whole Milk")] }],
  };

  it("matches as the app does", () => {
    const { api } = runner(answer);
    const cases: [string, string][] = [
      ["rokeby protein smoothies", "Rokeby Farms Protein Smoothie Chocolate"],
      ["rokeby protein smoothies", "Rokeby Farms Whole Milk 1L"],
      ["gym bod choc dip stick ice creams", "Gym Bod Choc Dipped Sticks 4 Pack"],
      ["gym bod choc dip stick ice creams", "Peters Drumstick Choc 4 Pack"],
      ["tim tams", "Arnott's Tim Tam Original"],
      ["gym bod choc dip stick ice creams", "Gym Bod Caramel Protein Choc Dipped Sticks 4 Pack"],
      ["gym bod choc dip stick ice creams", "Gym Bod Pistachio Choc Top Protein Ice Cream Tub"],
      ["ice cream", "Peters Original Vanilla Ice Cream"],
      ["lindt", "Cadbury Dairy Milk"],
      ["crème brûlée", "Creme Brulee Dessert 2 Pack"],
    ];
    for (const [a, b] of cases) expect(api.isMatch(a, b), `${a} / ${b}`).toBe(isMatch(a, b));
  });

  it("tells of each new find once, and not of what the app has already shown", async () => {
    const r = runner(answer);
    await r.fire("checkSpecials");
    expect(r.asked).toEqual([]);
    const watch = [watched("Rokeby protein smoothies")];
    // without the admin's sign-in there's nothing to ask
    await r.fire("setWatch", runnerWatch(watch, "3000", "https://hood.test", null, []));
    await r.fire("checkSpecials");
    expect(r.asked).toEqual([]);
    await r.fire("setWatch", runnerWatch(watch, "3000", "https://hood.test", null, [], "tok"));
    await r.fire("checkSpecials");
    expect(r.asked).toEqual(["https://hood.test/specials?postcode=3000&q=rokeby+protein+smoothies"]);
    expect(r.auth).toEqual(["Bearer tok"]);
    expect(r.shown).toHaveLength(1);
    expect(r.shown[0][0].title).toBe("On special at Coles");
    expect(r.shown[0][0].body).toBe("Rokeby Farms Protein Smoothie Chocolate 425mL: $3.50, save $1.25");
    await r.fire("checkSpecials");
    expect(r.shown).toHaveLength(1);

    const seen = runner(answer);
    await seen.fire("setWatch", runnerWatch(watch, "3000", "https://hood.test", answer, foundIn(watch, answer), "tok"));
    await seen.fire("checkSpecials");
    expect(seen.shown).toHaveLength(0);
  });
});
