import { describe, expect, it } from "vitest";
import { WORDS, recentWords, reviewDeck, wordOfDay } from "../src/data/korean";

describe("the word list", () => {
  it("has a year's worth of unique words", () => {
    expect(WORDS.length).toBeGreaterThanOrEqual(365);
    expect(new Set(WORDS.map((w) => w.ko)).size).toBe(WORDS.length);
  });
  it("is complete and in Hangul", () => {
    for (const w of WORDS) {
      expect(w.ko, w.ko).toMatch(/[가-힣]/);
      expect(w.rom, w.ko).toMatch(/^[a-z' -]+$/);
      expect(w.en.length, w.ko).toBeGreaterThan(1);
      expect(w.pos, w.ko).toBeTruthy();
      expect(w.ex.ko, w.ko).toMatch(/[가-힣]/);
      expect(w.ex.en.length, w.ko).toBeGreaterThan(3);
    }
  });
  it("uses each word (or its stem) in its example", () => {
    // irregular verbs whose first syllable changes when conjugated (걷다 → 걸어요, 덥다 → 더워요…)
    const irregular = new Set(["걷다", "덥다", "굽다", "춥다", "쉽다", "맵다", "쓰다", "썰다", "다르다", "이르다"]);
    const first = (ko: string) => ko.replace(/다$/, "").split(" ")[0].slice(0, 1);
    for (const w of WORDS) if (!irregular.has(w.ko)) expect(w.ex.ko, w.ko).toContain(first(w.ko));
  });
});

describe("wordOfDay", () => {
  const d = new Date(2026, 11, 9);
  it("is the same word all day, and changes the next day", () => {
    expect(wordOfDay(new Date(2026, 11, 9, 7)).ko).toBe(wordOfDay(new Date(2026, 11, 9, 23)).ko);
    expect(wordOfDay(d).ko).not.toBe(wordOfDay(new Date(2026, 11, 10)).ko);
  });
  it("doesn't repeat within a year", () => {
    const seen = new Set<string>();
    for (let i = 0; i < 365; i++) seen.add(wordOfDay(new Date(2026, 0, 1 + i)).ko);
    expect(seen.size).toBe(365);
  });
  it("skips words you know", () => {
    const today = wordOfDay(d);
    const next = wordOfDay(d, { [today.ko]: "known" });
    expect(next.ko).not.toBe(today.ko);
    expect(wordOfDay(d, { [today.ko]: "learning" }).ko).toBe(today.ko);
  });
});

describe("recent words and review", () => {
  const d = new Date(2026, 11, 9);
  it("lists the last fortnight, newest first", () => {
    const r = recentWords(d, 14);
    expect(r).toHaveLength(14);
    expect(r[0]).toMatchObject({ date: "2026-12-09", word: wordOfDay(d) });
    expect(r[1].date).toBe("2026-12-08");
  });
  it("reviews past words, shakiest first, leaving out today's and known ones", () => {
    const past = recentWords(d, 5).map((r) => r.word.ko);
    const deck = reviewDeck(d, { marks: { [past[2]]: "known" }, box: { [past[1]]: 4, [past[3]]: 1 } }, 3);
    expect(deck.map((w) => w.ko)).not.toContain(past[0]);
    expect(deck.map((w) => w.ko)).not.toContain(past[2]);
    expect(deck[0].ko).not.toBe(past[1]);
  });
});
