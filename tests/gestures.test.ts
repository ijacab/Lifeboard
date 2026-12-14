import { describe, expect, it } from "vitest";
import { GIFT_CAP, initialState, load, reducer, save } from "../src/data/reducer";
import { levelOf } from "../src/data/catalogue";
import { GIFT_COST, STICKER_MS, doorStickers, gestureText, isGestureKind, unseen, type Gesture } from "../src/data/gestures";
import { publicFlat } from "../src/data/neighbourhood";
import { publicGlance, buildGlance } from "../src/scene/glance";
import { giftSpots, plantLook } from "../src/scene/gifts";
import { ambience } from "../src/data/environment";
import type { AppState } from "../src/data/types";

const NOW = Date.UTC(2026, 11, 14, 10);
const state = (over: Partial<AppState> = {}): AppState => ({ ...initialState, ...over });

describe("paying for a gift", () => {
  it("spends the points with a ledger line that isn't earned, and doesn't touch the level", () => {
    const before = state();
    const after = reducer(before, { type: "gift/pay", ref: "give:1", to: "Sam", now: NOW });
    expect(after.game.points).toBe(before.game.points - GIFT_COST);
    expect(after.game.lifetime).toBe(before.game.lifetime);
    expect(levelOf(after.game.lifetime).level.n).toBe(levelOf(before.game.lifetime).level.n);
    const line = after.game.ledger.at(-1)!;
    expect(line).toMatchObject({ why: "give", pts: -GIFT_COST, ref: "give:1", note: "Plant for Sam" });
  });

  it("does nothing without the points, or when the same payment is replayed", () => {
    const poor = state({ game: { ...initialState.game, points: GIFT_COST - 1 } });
    expect(reducer(poor, { type: "gift/pay", ref: "r", to: "Sam", now: NOW })).toBe(poor);
    const paid = reducer(state(), { type: "gift/pay", ref: "r", to: "Sam", now: NOW });
    expect(reducer(paid, { type: "gift/pay", ref: "r", to: "Sam", now: NOW })).toBe(paid);
  });

  it("is given back by its own action, line and all, and only once", () => {
    const before = state();
    const paid = reducer(before, { type: "gift/pay", ref: "r", to: "Sam", now: NOW });
    const back = reducer(paid, { type: "gift/refund", ref: "r" });
    expect(back.game).toEqual(before.game);
    expect(reducer(back, { type: "gift/refund", ref: "r" })).toBe(back);
  });

  it("is the same wherever it is applied", () => {
    const a = reducer(state(), { type: "gift/pay", ref: "r", to: "Sam", now: NOW }, 1);
    const b = reducer(state(), { type: "gift/pay", ref: "r", to: "Sam", now: NOW }, 999);
    expect(a).toEqual(b);
  });
});

describe("receiving a gift", () => {
  it("adds it once, by the gesture's id", () => {
    const one = reducer(state(), { type: "gift/received", id: "g1", from: "Sam", at: NOW });
    expect(one.gifts).toEqual([{ id: "g1", from: "Sam", kind: "plant", at: NOW }]);
    expect(reducer(one, { type: "gift/received", id: "g1", from: "Sam", at: NOW })).toBe(one);
  });

  it("keeps the newest few", () => {
    let s = state();
    for (let i = 0; i < GIFT_CAP + 3; i++) s = reducer(s, { type: "gift/received", id: `g${i}`, from: "Sam", at: NOW + i });
    expect(s.gifts).toHaveLength(GIFT_CAP);
    expect(s.gifts[0].id).toBe("g3");
    // an old one arriving late doesn't push out newer ones
    expect(reducer(s, { type: "gift/received", id: "old", from: "Sam", at: 5 }).gifts.map((g) => g.id)).not.toContain("old");
  });

  it("survives saving, and older saves load without any", () => {
    const s = reducer(state(), { type: "gift/received", id: "g1", from: "Sam", at: NOW });
    expect(load(save(s)).gifts).toEqual(s.gifts);
    const old = JSON.parse(save(state()));
    delete old.gifts;
    expect(load(JSON.stringify(old)).gifts).toEqual([]);
    expect(load(JSON.stringify({ ...old, gifts: "nonsense" })).gifts).toEqual([]);
    expect(load(JSON.stringify({ ...old, gifts: [{ id: 3 }, { id: "ok", from: "S", kind: "plant", at: 1 }] })).gifts).toHaveLength(1);
  });
});

describe("what's shown", () => {
  const g = (id: string, kind: Gesture["kind"], at: number, name = "Sam"): Gesture => ({ id, from: "f", name, kind, at });

  it("says each gesture in words", () => {
    expect(gestureText(g("1", "wave", 1))).toBe("Sam waved \u{1F44B}");
    expect(gestureText(g("2", "sticker:star", 1))).toBe("Sam left a ⭐ on your door");
    expect(gestureText(g("3", "gift:plant", 1))).toBe("Sam gave you a plant \u{1F33F}");
    expect(gestureText(g("4", "wave", 1, ""))).toBe("A neighbour waved \u{1F44B}");
  });

  it("puts the last three days' stickers on the door, newest first, a few at most", () => {
    const list = [
      g("a", "sticker:heart", NOW - 1000),
      g("b", "sticker:sun", NOW - 3000),
      g("old", "sticker:cat", NOW - STICKER_MS - 1),
      g("w", "wave", NOW),
      g("p", "gift:plant", NOW),
      g("c", "sticker:nice", NOW - 2000),
    ];
    expect(doorStickers(list, NOW)).toEqual(["heart", "nice", "sun"]);
    expect(doorStickers(list, NOW, 2)).toEqual(["heart", "nice"]);
  });

  it("tells of each gesture once", () => {
    const got = [g("2", "wave", 20), g("1", "wave", 10)];
    expect(unseen(got, []).map((x) => x.id)).toEqual(["1", "2"]);
    expect(unseen(got, ["1"]).map((x) => x.id)).toEqual(["2"]);
    expect(unseen(got, ["1", "2"])).toEqual([]);
  });

  it("knows the kinds", () => {
    expect(isGestureKind("sticker:cat")).toBe(true);
    expect(isGestureKind("sticker:dog")).toBe(false);
  });
});

describe("the scene", () => {
  const amb = ambience(new Date(NOW), undefined, {});
  const mine = state({ gifts: [{ id: "g1", from: "Sam", kind: "plant", at: NOW }] });

  it("shows gifts and stickers at home, and neither in a neighbour's flat", () => {
    const home = buildGlance(mine, amb, undefined, false, undefined, ["heart", "star"]);
    expect(home.gifts).toEqual([{ id: "g1", from: "Sam" }]);
    expect(home.stickers).toEqual(["heart", "star"]);
    const theirs = publicGlance({}, home);
    expect(theirs.gifts).toBeUndefined();
    expect(theirs.stickers).toBeUndefined();
  });

  it("never sends gifts or points to the service", () => {
    const sent = JSON.stringify(publicFlat(mine));
    expect(sent).not.toMatch(/Sam|gift|points|g1/);
  });

  it("has spots for gifts that don't depend on rooms being built, and look different", () => {
    expect(giftSpots({}).length).toBeGreaterThan(0);
    expect(giftSpots({}).every((s) => s.room === "study")).toBe(true);
    const everything = giftSpots({ ...Object.fromEntries(["bedroom-rug"].map((k) => [k, 1])) });
    expect(everything.length).toBeGreaterThan(0);
    const looks = new Set(Array.from({ length: 12 }, (_, i) => JSON.stringify(plantLook(`gift-${i}`))));
    expect(looks.size).toBeGreaterThan(2);
    expect(plantLook("same")).toEqual(plantLook("same"));
  });
});
