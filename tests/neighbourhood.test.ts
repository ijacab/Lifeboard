import { describe, expect, it } from "vitest";
import { initialState, load, reducer, save } from "../src/data/reducer";
import { neighbourFlats, newIdentity, publicFlat, type Hood, codeFrom, inviteLink, joinFromHash, publicAppUrl } from "../src/data/neighbourhood";
import type { AppState } from "../src/data/types";

const busy: AppState = {
  ...initialState,
  tasks: [{ id: "t1", title: "SECRET-TASK", done: false, createdAt: 1 } as AppState["tasks"][number]],
  events: [{ id: "e1", title: "SECRET-PLAN", date: "2026-12-10" }],
  shopping: [{ id: "s1", name: "SECRET-SHOP", aisle: "dairy", got: false, addedAt: 1 } as AppState["shopping"][number]],
  settings: { ...initialState.settings, place: { name: "SECRET-TOWN", lat: 1, lon: 2 } as AppState["settings"]["place"] },
  game: { points: 40, lifetime: 320, owned: { "bedroom-rug": 1, bed: 2 }, ledger: [{ at: 1, pts: 15, why: "SECRET-WHY", day: "2026-12-09", ref: "r" } as unknown as AppState["game"]["ledger"][number]] },
  neighbourhood: { flatId: "f-x", secret: "SECRET-KEY", name: "  Sam's place ", hoods: [{ code: "AAAA-BBBB", name: "Rose St" }] },
};

describe("what friends see", () => {
  it("is the flat's name, its furniture, its level and its avatar's look, and nothing else", () => {
    const p = publicFlat(busy);
    expect(p).toEqual({ name: "Sam's place", owned: { "bedroom-rug": 1, bed: 2 }, level: 3, look: { skin: 1, hair: 0, style: 0, top: 0 } });
    expect(Object.keys(p).sort()).toEqual(["level", "look", "name", "owned"]);
    expect(JSON.stringify(p)).not.toMatch(/SECRET/);
  });

  it("shares the look you chose", () => {
    const look = { skin: 3, hair: 2, style: 1, top: 5 };
    expect(publicFlat({ ...busy, settings: { ...busy.settings, look } }).look).toEqual(look);
  });

  it("lists each neighbour once, without this flat, latest first", () => {
    const f = (id: string, updated: string) => ({ id, name: id, owned: {}, level: 1, updated });
    const hoods: Hood[] = [
      { code: "A", name: "A", flats: [f("me", "2026-12-09"), f("old", "2026-11-01"), f("new", "2026-12-08")] },
      { code: "B", name: "B", flats: [f("new", "2026-12-08"), f("mid", "2026-12-01")] },
    ];
    expect(neighbourFlats(hoods, "me").map((x) => x.id)).toEqual(["new", "mid", "old"]);
  });

  it("makes ids and secrets the service accepts", () => {
    const a = newIdentity();
    expect(a.flatId).toMatch(/^[A-Za-z0-9_-]{16,64}$/);
    expect(a.secret.length).toBeGreaterThanOrEqual(32);
    expect(newIdentity().secret).not.toBe(a.secret);
  });
});

describe("neighbourhood state", () => {
  it("keeps the first identity made, even if a second device makes one too", () => {
    let s = reducer(initialState, { type: "hood/identity", flatId: "f-first", secret: "one" }, 0);
    s = reducer(s, { type: "hood/identity", flatId: "f-second", secret: "two" }, 0);
    expect(s.neighbourhood).toMatchObject({ flatId: "f-first", secret: "one" });
  });

  it("joins, renames and leaves", () => {
    let s = reducer(initialState, { type: "hood/joined", code: "AAAA-BBBB", name: "Rose St" }, 0);
    s = reducer(s, { type: "hood/joined", code: "CCCC-DDDD", name: "Work" }, 0);
    s = reducer(s, { type: "hood/joined", code: "AAAA-BBBB", name: "Rose Street" }, 0);
    s = reducer(s, { type: "hood/name", name: "x".repeat(60) }, 0);
    expect(s.neighbourhood.hoods.map((h) => h.name)).toEqual(["Work", "Rose Street"]);
    expect(s.neighbourhood.name).toHaveLength(40);
    s = reducer(s, { type: "hood/left", code: "CCCC-DDDD" }, 0);
    expect(s.neighbourhood.hoods.map((h) => h.code)).toEqual(["AAAA-BBBB"]);
  });

  it("starts empty for data saved before neighbourhoods, and survives a save", () => {
    const { neighbourhood: _drop, ...before } = initialState;
    expect(load(JSON.stringify(before)).neighbourhood).toEqual({ name: "", hoods: [] });
    expect(load(save(busy)).neighbourhood).toEqual(busy.neighbourhood);
  });
});

describe("?hood= for trying a service out", () => {
  it("only points at this machine outside development", async () => {
    const { testServiceOk } = await import("../src/data/neighbourhood");
    expect(testServiceOk("http://localhost:8787", false)).toBe(true);
    expect(testServiceOk("http://127.0.0.1:8787/", false)).toBe(true);
    expect(testServiceOk("https://evil.example", false)).toBe(false);
    expect(testServiceOk("javascript:alert(1)", true)).toBe(false);
    expect(testServiceOk("not a url", true)).toBe(false);
    expect(testServiceOk("https://lifeboard-neighbourhood.you.workers.dev", true)).toBe(true);
  });
});

describe("invite links", () => {
  const web = { protocol: "https:", hostname: "friend.github.io", origin: "https://friend.github.io", pathname: "/Lifeboard/" };

  it("opens the app straight into joining, at the public address", () => {
    expect(inviteLink("k7qm2xpa", "https://ijacab.github.io/Lifeboard/")).toBe("https://ijacab.github.io/Lifeboard/#join=K7QM-2XPA");
    expect(publicAppUrl(web, "https://ijacab.github.io/Lifeboard")).toBe("https://ijacab.github.io/Lifeboard/");
    expect(publicAppUrl(web, "")).toBe("https://friend.github.io/Lifeboard/");
  });

  it("isn't made for an address a friend can't reach", () => {
    for (const hostname of ["localhost", "192.168.1.20", "hub.local", "hub.tail1234.ts.net"])
      expect(publicAppUrl({ ...web, hostname, origin: `https://${hostname}` }, "")).toBe("");
    expect(publicAppUrl({ ...web, protocol: "capacitor:" }, "")).toBe("");
    expect(inviteLink("K7QM-2XPA", "")).toBeNull();
  });

  it("reads the code from a link, a pasted link, or a code however it was typed", () => {
    expect(joinFromHash("#join=K7QM-2XPA")).toBe("K7QM-2XPA");
    expect(joinFromHash("#join=k7qm2xpa")).toBe("K7QM-2XPA");
    expect(joinFromHash("#home")).toBeNull();
    expect(joinFromHash("#join=<script>")).toBeNull();
    expect(codeFrom("Join my Lifeboard neighbourhood \"Our street\": https://x.github.io/Lifeboard/#join=K7QM-2XPA")).toBe("K7QM-2XPA");
    expect(codeFrom(" k7qm 2xpa ")).toBe("K7QM-2XPA");
  });
});

describe("the one-time nudge", () => {
  it("stays put away once seen to, through a reload", () => {
    const seen = reducer(initialState, { type: "hood/nudged" });
    expect(seen.neighbourhood.nudged).toBe(true);
    expect(load(save(seen), new Date()).neighbourhood.nudged).toBe(true);
    expect(load(save(initialState), new Date()).neighbourhood.nudged).toBeUndefined();
  });
});
