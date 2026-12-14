import { describe, expect, it } from "vitest";
import { CATALOGUE, FULL, ROOM_ITEM } from "../src/data/catalogue";
import { FIXED, FLAT_WORDS, flatWord, ownedWordIds } from "../src/data/flatWords";
import { answerRound, buildRound, COMES_BACK_AFTER, currentQuestion, roundDone, roundScore, seededShuffle, startRound } from "../src/data/flatQuiz";
import { homeOf } from "../src/data/catalogue";
import type { Size } from "../src/scene/camera";
import { placeTags, roomOfTag, tagsFor, textWidth } from "../src/scene/flatLabels";

describe("the flat's word list", () => {
  it("has a word for every catalogue item, and for each room", () => {
    for (const u of CATALOGUE) expect(flatWord(u.id), u.id).toBeTruthy();
    expect(flatWord("room-study")).toBeTruthy();
    for (const id of Object.values(ROOM_ITEM)) if (id) expect(flatWord(id), id).toBeTruthy();
  });
  it("has no empty fields, Hangul in ko and plain letters in roman", () => {
    for (const [id, w] of Object.entries(FLAT_WORDS)) {
      expect(w.ko, id).toMatch(/^[가-힣 ]+$/);
      expect(w.roman, id).toMatch(/^[a-z' -]+$/);
      expect(w.en.trim().length, id).toBeGreaterThan(1);
    }
  });
  it("covers the fixed things too", () => {
    for (const f of FIXED) expect(flatWord(f.id)).toBe(f.word);
    expect(flatWord("cat")?.ko).toBe("고양이");
  });
  it("lists what a flat has: a bare one has the study's things, a full one has all", () => {
    const bare = ownedWordIds({});
    expect(bare).toContain("room-study");
    expect(bare).toContain("pinboard");
    expect(bare).not.toContain("fridge");
    const full = ownedWordIds(FULL);
    for (const u of CATALOGUE) expect(full).toContain(u.id);
    expect(full).toContain("fridge");
    expect(new Set(full).size).toBe(full.length);
  });
});

describe("the flat quiz", () => {
  const ids = ownedWordIds(FULL);
  it("builds the same round from the same seed, and a different one from another", () => {
    expect(buildRound(ids, 5)).toEqual(buildRound(ids, 5));
    expect(buildRound(ids, 5).map((q) => q.id)).not.toEqual(buildRound(ids, 6).map((q) => q.id));
  });
  it("asks about owned things only, each with four different choices including the answer", () => {
    const own = ["bed", "sofa", "fridge", "cat", "plain-desk"];
    for (const mode of ["ko-en", "en-ko", "mixed"] as const) {
      const round = buildRound(own, 3, { mode });
      expect(round).toHaveLength(5);
      for (const q of round) {
        expect(own).toContain(q.id);
        expect(q.options).toHaveLength(4);
        expect(new Set(q.options).size).toBe(4);
        expect(q.options).toContain(q.answer);
        expect(q.answer).toBe(q.dir === "ko-en" ? FLAT_WORDS[q.id].en : FLAT_WORDS[q.id].ko);
      }
    }
  });
  it("pads choices from the whole list when the flat has few things", () => {
    const [q] = buildRound(["room-study"], 1);
    expect(q.options).toHaveLength(4);
  });
  it("shuffles without losing or repeating anything", () => {
    const xs = [1, 2, 3, 4, 5, 6];
    expect([...seededShuffle(xs, 9)].sort()).toEqual(xs);
    expect(xs).toEqual([1, 2, 3, 4, 5, 6]);
  });
  it("brings wrong answers back later and scores the ones right first time", () => {
    let s = startRound(buildRound(ids, 2, { size: 6 }));
    const first = currentQuestion(s)!;
    const wrong = first.options.find((o) => o !== first.answer)!;
    let r = answerRound(s, wrong);
    expect(r.correct).toBe(false);
    s = r.state;
    expect(s.queue).toHaveLength(6);
    expect(s.queue.indexOf(0)).toBe(COMES_BACK_AFTER);
    let guard = 0;
    while (!roundDone(s) && guard++ < 50) s = answerRound(s, currentQuestion(s)!.answer).state;
    expect(roundDone(s)).toBe(true);
    expect(roundScore(s)).toEqual({ right: 5, total: 6 });
    expect(s.answered).toBe(7);
  });
  it("puts a miss at the end when few are left", () => {
    let s = startRound(buildRound(ids, 2, { size: 2 }));
    const q = currentQuestion(s)!;
    s = answerRound(s, q.options.find((o) => o !== q.answer)!).state;
    expect(s.queue).toEqual([1, 0]);
  });
});

describe("tags over the flat", () => {
  const tags = (owned: Record<string, number>) => tagsFor(homeOf(owned));
  it("labels the study's pinboard in a bare flat, and nothing from unbuilt rooms", () => {
    const ids = tags({}).map((t) => t.id);
    expect(ids).toContain("pinboard");
    expect(ids).toContain("room-study");
    expect(ids).not.toContain("fridge");
    expect(ids).not.toContain("bed");
  });
  it("labels each thing owned, once, and the oak table instead of the folding one", () => {
    const ids = tags({ ...FULL }).map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toContain("sofa");
    expect(ids).not.toContain("folding-table");
    expect(tags({ "room-kitchen": 1, "folding-table": 1 }).map((t) => t.id)).toContain("folding-table");
  });
  it("puts the room you're in first", () => {
    const first = tagsFor(homeOf({ ...FULL }), undefined, "kitchen")[0].id;
    expect(roomOfTag(first)).toBe("kitchen");
    expect(tagsFor(homeOf({ ...FULL }), undefined, "attic").slice(0, 3).every((t) => roomOfTag(t.id) === "attic")).toBe(true);
  });
  it("sizes Hangul wider than Latin", () => {
    expect(textWidth("소파", 10)).toBeGreaterThan(textWidth("so", 10));
  });
  const view = { x: -7, y: -13, w: 25, h: 22 };
  const size = { w: 1000, h: 880 } satisfies Size;
  const area = { x: 0, y: 0, w: 1000, h: 880 };
  const text = { ko: 13, en: 9 };
  it("keeps tags from overlapping, the earlier ones winning", () => {
    const all = tags({ ...FULL });
    const placed = placeTags(all, view, 40, [0, 0], area, text);
    expect(placed.length).toBeGreaterThan(5);
    for (const a of placed) for (const b of placed) {
      if (a === b) continue;
      const apart = a.box.x + a.box.w / 2 <= b.box.x - b.box.w / 2 || b.box.x + b.box.w / 2 <= a.box.x - a.box.w / 2 || a.box.y <= b.box.y - b.box.h - 5 || b.box.y <= a.box.y - a.box.h - 5;
      expect(apart).toBe(true);
    }
    // zoomed out there is less room
    const small = placeTags(all, view, 14, [0, 0], area, text);
    expect(small.length).toBeLessThan(placed.length);
    // the first tag, if it fits at all, is always kept
    expect(small[0]?.tag.id).toBe(all[0].id);
  });
  it("drops tags outside the visible area", () => {
    const left = placeTags(tags({ ...FULL }), view, 40, [0, 0], { x: 0, y: 0, w: 1, h: 1 }, text);
    expect(left).toHaveLength(0);
    expect(size.w).toBe(1000);
  });
});
