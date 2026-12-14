import { describe, expect, it } from "vitest";
import { cleared, doneStamps, FRESH_MS, reactionFor, ticked } from "../src/scene/reactions";
import { avatarSpot } from "../src/scene/avatarSpot";
import { besideYou, catSpot, curlsUpBeside, sleepsOnBed } from "../src/scene/catSpot";
import { ambience } from "../src/data/environment";
import { FULL } from "../src/data/catalogue";

const NOW = 1_800_000_000_000;
const open = { id: "a" };
const done = (at: number) => ({ id: "a", doneAt: at });

describe("noticing a tick", () => {
  it("counts a task newly done a moment ago", () => {
    expect(ticked(doneStamps([open]), [done(NOW - 500)], NOW)).toBe(true);
  });
  it("ignores the first look, undoing, and changes that arrive late", () => {
    expect(ticked(null, [done(NOW - 500)], NOW)).toBe(false);
    expect(ticked(doneStamps([done(NOW - 500)]), [open], NOW)).toBe(false);
    expect(ticked(doneStamps([open]), [done(NOW - FRESH_MS - 1)], NOW)).toBe(false);
    expect(ticked(doneStamps([done(NOW - 500)]), [done(NOW - 500)], NOW)).toBe(false);
  });
  it("counts a repeating task's tick (it stays open but gets a new lastDoneAt)", () => {
    expect(ticked(doneStamps([{ id: "a", lastDoneAt: NOW - 90000 }]), [{ id: "a", lastDoneAt: NOW - 100 }], NOW)).toBe(true);
  });
});

describe("noticing all clear", () => {
  it("fires on the way into clear, only when fresh", () => {
    expect(cleared(undefined, NOW - 100, NOW)).toBe(true);
    expect(cleared(null, NOW - 100, NOW)).toBe(false);
    expect(cleared(NOW - 100, NOW - 100, NOW)).toBe(false);
    expect(cleared(undefined, NOW - FRESH_MS - 1, NOW)).toBe(false);
    expect(cleared(undefined, undefined, NOW)).toBe(false);
  });
  it("picks the reaction: celebrate beats hop, sleeping gives a puff", () => {
    expect(reactionFor(false, false, false)).toBeNull();
    expect(reactionFor(true, false, false)).toBe("hop");
    expect(reactionFor(true, true, false)).toBe("celebrate");
    expect(reactionFor(true, true, true)).toBe("puff");
  });
});

const at = (h: number, d = 14) => ambience(new Date(2026, 11, d, h, 0), undefined, {});
const calm = { load: 0 as const, tasks: [] };

describe("the cat keeping you company", () => {
  it("curls up beside you about one hour in three, the same for everyone", () => {
    let n = 0, total = 0;
    for (let d = 1; d <= 28; d++) for (let h = 7; h < 23; h++, total++) if (curlsUpBeside(new Date(2026, 5, d, h))) n++;
    expect(n / total).toBeGreaterThan(0.25);
    expect(n / total).toBeLessThan(0.42);
    expect(curlsUpBeside(new Date(2026, 5, 3, 10))).toBe(curlsUpBeside(new Date(2026, 5, 3, 10, 40)));
  });
  it("sits next to you on the sofa, at your height", () => {
    const me = avatarSpot(at(16), calm, FULL);
    const spot = besideYou(me)!;
    expect(spot.room).toBe("hearth");
    expect(Math.abs(spot.at[0] - me.at[0])).toBeLessThan(1.5);
    expect(spot.at[2]).toBe(me.at[2]);
  });
  it("stays in rooms that exist, with or without the sofa", () => {
    const me = avatarSpot(at(16), calm, {});
    expect(me.room).toBe("study");
    expect(besideYou(me)!.room).toBe("study");
  });
  it("isn't beside you at the desk or asleep", () => {
    expect(besideYou(avatarSpot(at(16), { load: 3, tasks: [] }, FULL))).toBeNull();
    expect(besideYou(avatarSpot(at(1), calm, FULL))).toBeNull();
  });
  it("uses the beside spot only in those hours", () => {
    let beside = 0;
    for (let h = 7; h < 23; h++) {
      const a = at(h, 20);
      const me = avatarSpot(a, calm, FULL);
      const spot = catSpot(a, FULL, me);
      if (curlsUpBeside(a.now)) {
        expect(spot).toEqual(besideYou(me));
        beside++;
      } else expect(spot).toEqual(catSpot(a, FULL));
    }
    expect(beside).toBeGreaterThan(0);
  });
  it("sleeps on the bed only some nights, and always as before without a me", () => {
    const nights = [...Array(30)].map((_, i) => sleepsOnBed(new Date(2026, 10, 1 + i, 1)));
    expect(nights.some(Boolean)).toBe(true);
    expect(nights.some((x) => !x)).toBe(true);
    for (let i = 0; i < 30; i++) {
      const a = ambience(new Date(2026, 10, 1 + i, 1), undefined, {});
      expect(catSpot(a, FULL).room).toBe("bedroom");
      expect(catSpot(a, FULL, avatarSpot(a, calm, FULL)).room).toBe(sleepsOnBed(a.now) ? "bedroom" : "hearth");
    }
  });
});
