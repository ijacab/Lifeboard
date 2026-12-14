import { describe, expect, it } from "vitest";
import { aheadLine, details, headline, mondayOf, reviewDay, reviewDue, weekReview, weekSentence } from "../src/data/review";
import { initialState, reducer, type Action } from "../src/data/reducer";
import { inZone } from "../src/data/dates";
import type { AppState, LedgerEntry } from "../src/data/types";

const at = (y: number, m: number, d: number, h = 10, min = 0) => new Date(y, m - 1, d, h, min).getTime();
let n = 0;
const empty: AppState = { ...initialState, game: { ...initialState.game, ledger: [{ at: at(2026, 10, 1), day: "2026-10-01", pts: 100, why: "gift", ref: "gift:1" }] } };

/** Add a task and tick it, the way the app does. */
function tick(s: AppState, title: string, when: number, extra: Partial<Action & { type: "task/add" }> = {}): AppState {
  const id = `t${++n}`;
  const added = reducer(s, { type: "task/add", title, now: when - 10 * 60e3, id, ...extra } as Action);
  return reducer(added, { type: "task/toggle", id, now: when });
}

// Wednesday 9 December 2026: the week is Mon 7 to Sun 13
const wed = at(2026, 12, 9, 18);

describe("weekReview", () => {
  it("an empty week says so kindly and has nothing to compare", () => {
    const r = weekReview(empty, wed);
    expect(r).toMatchObject({ monday: "2026-12-07", sunday: "2026-12-13", done: 0, points: 0, clearDays: 0, inProgress: true, busiest: false });
    expect(r.last).toBeDefined(); // the book goes back to October: last week was empty too
    expect(r.last).toMatchObject({ done: 0, compare: "same" });
    expect(headline(r)).toBe("A quiet start to the week.");
    expect(details(r)).toEqual([]);
    expect(weekSentence(r)).toBe("Nothing ticked off yet this week, but it's early.");
    expect(aheadLine(r, () => "")).toBe("");
  });

  it("counts what was done this week, with points and the best day", () => {
    let s = empty;
    s = tick(s, "Book the dentist", at(2026, 12, 7, 9));
    s = tick(s, "Pay the bill", at(2026, 12, 8, 9));
    s = tick(s, "Call Mum", at(2026, 12, 8, 12));
    s = tick(s, "Tidy desk", at(2026, 12, 8, 13));
    s = tick(s, "Before the week", at(2026, 12, 6, 13)); // Sunday of last week
    const r = weekReview(s, wed);
    expect(r.done).toBe(4);
    expect(r.best).toEqual({ day: "2026-12-08", done: 3 });
    expect(r.points).toBe(4 * 15 + (s.game.ledger.filter((e) => e.why === "clear" && e.day >= "2026-12-07").length * 20));
    expect(r.notable).toHaveLength(4);
    expect(r.last).toMatchObject({ done: 0, compare: "more" });
    // nothing earlier on record but an empty month: that's the busiest
    expect(headline(r)).toBe("You got 4 things done: your busiest week in a month.");
    expect(weekSentence(r)).toContain("4 things done so far this week");
    expect(weekSentence(r)).toContain("best on Tuesday");
  });

  it("lists at most five notable things, the best earners first, without repeats", () => {
    let s = empty;
    for (let i = 0; i < 7; i++) s = tick(s, `Job ${i}`, at(2026, 12, 7 + (i % 3), 9 + i));
    s = tick(s, "Job 1", at(2026, 12, 9, 8));
    const r = weekReview(s, wed);
    expect(r.done).toBe(8);
    expect(r.notable).toHaveLength(5);
    expect(new Set(r.notable.map((x) => x.toLowerCase())).size).toBe(5);
  });

  it("knows about done tasks the book never saw (older saves)", () => {
    const s: AppState = { ...empty, tasks: [{ id: "x", title: "Old tick", done: true, doneAt: at(2026, 12, 8), createdAt: 0 }] };
    expect(weekReview(s, wed).done).toBe(1);
    // and doesn't count one twice when the book has it
    const t = tick(empty, "Once", at(2026, 12, 8));
    expect(weekReview(t, wed).done).toBe(1);
  });

  it("an unticked task doesn't count", () => {
    let s = tick(empty, "Oops", at(2026, 12, 8));
    s = reducer(s, { type: "task/toggle", id: s.tasks[0].id, now: at(2026, 12, 8, 11) });
    expect(weekReview(s, wed).done).toBe(0);
  });

  it("counts all-clear days and the streak", () => {
    const s: AppState = { ...empty, clearDays: ["2026-12-05", "2026-12-06", "2026-12-07", "2026-12-08"] };
    const r = weekReview(s, wed);
    expect(r.clearDays).toBe(2);
    expect(r.streak).toBe(4);
    expect(details(r)).toContain("2 all-clear days, 4 running.");
    // a spell still running counts up to today
    const running: AppState = { ...empty, clearDays: ["2026-12-07"], clearSince: at(2026, 12, 8, 9) };
    expect(weekReview(running, wed).clearDays).toBe(3);
  });

  it("repeating chores: kept on time, and a gentle word for one that slipped", () => {
    let s = empty;
    const daily = { repeat: { kind: "daily", every: 1 } as const };
    s = tick(s, "Bins", at(2026, 12, 7, 8), { ...daily, due: "2026-12-07" });
    s = tick(s, "Dishes", at(2026, 12, 7, 20), { ...daily, due: "2026-12-07" });
    s = tick(s, "Dishes", at(2026, 12, 8, 20), { ...daily, due: "2026-12-07" }); // new task, but late
    const r = weekReview(s, wed);
    expect(r.chores.kept).toBe(2);
    // Bins came round again for Tuesday and wasn't ticked: overdue by Wednesday evening
    expect(r.chores.slipped).toEqual(["Dishes", "Bins"]);
    expect(details(r).join(" ")).toContain("2 chores kept up on time. Dishes slipped and so did one more.");
    const calm = weekReview(s, at(2026, 12, 8, 9));
    expect(calm.chores.slipped).toEqual(["Dishes"]);
    expect(details(calm).join(" ")).toContain("Dishes slipped once.");
    // overdue ones count as slipped too, never as a shout
    const overdue: AppState = { ...empty, tasks: [{ id: "o", title: "Plants", done: false, due: "2026-12-08", createdAt: 0, repeat: { kind: "weekly", every: 1 } }] };
    expect(weekReview(overdue, wed).chores).toEqual({ kept: 0, slipped: ["Plants"] });
    expect(details(weekReview(overdue, wed))).toEqual([]);
  });

  it("compares with the same days of last week, and says nothing when the book doesn't reach back", () => {
    let s = empty;
    for (let i = 0; i < 3; i++) s = tick(s, `Last ${i}`, at(2026, 11, 30 + i, 9)); // Mon-Wed last week
    s = tick(s, "Late last week", at(2026, 12, 5, 9)); // Saturday: not in Mon-Wed
    s = tick(s, "This", at(2026, 12, 7, 9));
    s = tick(s, "That", at(2026, 12, 8, 9));
    expect(weekReview(s, wed).last).toEqual({ done: 3, compare: "fewer" });
    expect(headline(weekReview(s, wed))).toBe("You got 2 things done so far.");
    expect(details(weekReview(s, wed))).toContain("A gentler week than last: that's allowed.");
    // the whole week, once it's over
    expect(weekReview(s, at(2026, 12, 13, 22))).toMatchObject({ done: 2, last: { done: 4, compare: "fewer" }, inProgress: false });
    // a flat whose book starts mid-week can't say
    const young: AppState = { ...s, game: { ...s.game, ledger: s.game.ledger.filter((e) => e.day >= "2026-12-03") } };
    expect(weekReview(young, wed).last).toBeUndefined();
    expect(headline(weekReview(young, wed))).toBe("You got 2 things done so far.");
    // a full book that has dropped its oldest lines
    const trimmed: AppState = { ...s, game: { ...s.game, ledger: s.game.ledger.slice(2) } };
    expect(weekReview(trimmed, wed).last).toBeUndefined();
  });

  it("more than last week, and the busiest of a month", () => {
    let s = empty;
    s = tick(s, "Old", at(2026, 11, 20, 9));
    s = tick(s, "Older", at(2026, 12, 1, 9));
    for (let i = 0; i < 3; i++) s = tick(s, `New ${i}`, at(2026, 12, 7 + i, 9));
    const r = weekReview(s, wed);
    expect(r.last).toEqual({ done: 1, compare: "more" });
    expect(r.busiest).toBe(true);
    expect(headline(r)).toBe("You got 3 things done: your busiest week in a month.");
    // a bigger week three weeks back stops that
    const s2 = ["a", "b", "c", "d"].reduce((acc, t, i) => tick(acc, t, at(2026, 11, 17 + (i % 2), 9 + i)), s);
    expect(weekReview(s2, wed).busiest).toBe(false);
    expect(headline(weekReview(s2, wed))).toBe("You got 3 things done, more than last week.");
  });

  it("the same as last week", () => {
    let s = tick(empty, "A", at(2026, 12, 1));
    s = tick(s, "B", at(2026, 12, 7));
    expect(weekReview(s, wed).last).toEqual({ done: 1, compare: "same" });
    expect(headline(weekReview(s, wed))).toBe("You got 1 thing done, just as many as last week.");
  });

  it("looks ahead at next week", () => {
    const s: AppState = {
      ...empty,
      events: [
        { id: "1", title: "Dentist", date: "2026-12-16", start: "15:00" },
        { id: "2", title: "Brunch", date: "2026-12-15", start: "10:30" },
        { id: "3", title: "Market", date: "2026-12-15" },
        { id: "4", title: "Too far", date: "2026-12-21" },
        { id: "5", title: "This week", date: "2026-12-12" },
      ],
    };
    const r = weekReview(s, wed);
    expect(r.ahead.events).toBe(3);
    expect(r.ahead.first?.title).toBe("Market");
    expect(aheadLine(r, (e) => `on ${e.date}`)).toBe("Next week: 3 plans, first Market on 2026-12-15.");
  });

  it("a week spanning the month end", () => {
    // Monday 28 December 2026 to Sunday 3 January 2027
    let s = empty;
    s = tick(s, "Dec", at(2026, 12, 29, 9));
    s = tick(s, "Dec again", at(2026, 12, 31, 23, 59));
    s = tick(s, "Jan", at(2027, 1, 1, 0, 1));
    s = tick(s, "Jan 3", at(2027, 1, 3, 20));
    s = tick(s, "Next week", at(2027, 1, 4, 9));
    const r = weekReview(s, at(2027, 1, 2, 12));
    expect(r).toMatchObject({ monday: "2026-12-28", sunday: "2027-01-03", done: 3, inProgress: true });
    expect(weekReview(s, at(2027, 1, 3, 23, 59)).done).toBe(4);
    expect(weekReview(s, at(2027, 1, 4, 0, 1)).done).toBe(1);
    const events: AppState = { ...s, events: [{ id: "e", title: "Back to work", date: "2027-01-04", start: "09:00" }] };
    expect(weekReview(events, at(2027, 1, 2)).ahead.first?.title).toBe("Back to work");
    expect(mondayOf("2027-01-03")).toBe("2026-12-28");
    expect(mondayOf("2026-12-28")).toBe("2026-12-28");
  });

  it("Sunday 23:59 belongs to the week, Monday 00:01 to the next", () => {
    const s = tick(empty, "Sunday job", at(2026, 12, 13, 23, 58));
    const sun = weekReview(s, at(2026, 12, 13, 23, 59));
    expect(sun).toMatchObject({ done: 1, monday: "2026-12-07", inProgress: false });
    const mon = weekReview(s, at(2026, 12, 14, 0, 1));
    expect(mon).toMatchObject({ done: 0, monday: "2026-12-14" });
    // but the card at that moment still looks back at the week that ended
    expect(reviewDay(new Date(2026, 11, 14, 0, 1))).toBe("2026-12-13");
    expect(weekReview(s, at(2026, 12, 14, 0, 1), reviewDay(new Date(2026, 11, 14, 0, 1)))).toMatchObject({ done: 1, monday: "2026-12-07" });
    expect(reviewDay(new Date(2026, 11, 14, 13))).toBe("2026-12-14");
  });

  it("works out days in the household's zone, wherever the code runs", () => {
    // 07:30 Monday in Melbourne (UTC+11) is Sunday 20:30 UTC
    const monMelb = Date.UTC(2026, 11, 13, 20, 30);
    const sunMelb = Date.UTC(2026, 11, 13, 12, 0); // 23:00 Sunday in Melbourne
    const s = inZone(660, () => tick(empty, "Late Sunday", sunMelb));
    expect(inZone(660, () => weekReview(s, sunMelb))).toMatchObject({ done: 1, monday: "2026-12-07" });
    expect(inZone(660, () => weekReview(s, monMelb))).toMatchObject({ done: 0, monday: "2026-12-14" });
    // an hour west of Greenwich the same moment is still Sunday evening
    expect(inZone(-60, () => weekReview(s, monMelb)).monday).toBe("2026-12-07");
  });

  it("ignores purchases and gifts", () => {
    const entries: LedgerEntry[] = [{ at: wed, day: "2026-12-09", pts: -50, why: "buy", ref: "buy:x", item: "x" }];
    const s: AppState = { ...empty, game: { ...empty.game, ledger: [...empty.game.ledger, ...entries] } };
    expect(weekReview(s, wed)).toMatchObject({ done: 0, points: 0 });
  });
});

describe("when the card shows", () => {
  it("from Sunday 17:00 until Monday 12:00", () => {
    expect(reviewDue(new Date(2026, 11, 13, 16, 59))).toBe(false);
    expect(reviewDue(new Date(2026, 11, 13, 17, 0))).toBe(true);
    expect(reviewDue(new Date(2026, 11, 13, 23, 59))).toBe(true);
    expect(reviewDue(new Date(2026, 11, 14, 0, 1))).toBe(true);
    expect(reviewDue(new Date(2026, 11, 14, 11, 59))).toBe(true);
    expect(reviewDue(new Date(2026, 11, 14, 12, 0))).toBe(false);
    expect(reviewDue(new Date(2026, 11, 9, 18))).toBe(false);
  });
});
