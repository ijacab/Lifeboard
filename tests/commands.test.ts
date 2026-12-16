import { describe, expect, it } from "vitest";
import { bestMatch, parseCommand } from "../src/data/commands";

// Wednesday 9 December 2026, 10:00
const now = new Date(2026, 11, 9, 10, 0);
const p = (t: string) => parseCommand(t, now);

describe("shopping", () => {
  it("adds one or several things", () => {
    expect(p("Add milk and eggs")).toEqual({ kind: "shop", items: [{ name: "milk" }, { name: "eggs" }] });
    expect(p("add 2 litres of milk to the shopping list")).toEqual({ kind: "shop", items: [{ name: "milk", qty: "2 L" }] });
    expect(p("put bread, bananas and coffee on the list")).toEqual({ kind: "shop", items: [{ name: "bread" }, { name: "bananas" }, { name: "coffee" }] });
  });
  it("hears running out", () => {
    expect(p("We're out of bread")).toEqual({ kind: "shop", items: [{ name: "bread" }] });
    expect(p("we need some more toilet paper")).toEqual({ kind: "shop", items: [{ name: "toilet paper" }] });
    expect(p("Buy gochujang")).toEqual({ kind: "shop", items: [{ name: "gochujang" }] });
  });
});

describe("tasks", () => {
  it("keeps a plain task plain", () => {
    expect(p("Fix the wobbly shelf")).toEqual({ kind: "task", title: "Fix the wobbly shelf" });
    expect(p("add a task to fix the wobbly shelf")).toEqual({ kind: "task", title: "Fix the wobbly shelf" });
  });
  it("gives it a day", () => {
    expect(p("Remind me to call Mum tomorrow")).toEqual({ kind: "task", title: "Call Mum", due: "2026-12-10" });
    expect(p("pay the electricity bill on Friday")).toEqual({ kind: "task", title: "Pay the electricity bill", due: "2026-12-11" });
    expect(p("return library books next monday")).toEqual({ kind: "task", title: "Return library books", due: "2026-12-14" });
    expect(p("renew the passport by the 20th")).toEqual({ kind: "task", title: "Renew the passport", due: "2026-12-20" });
    expect(p("book flights on 3 January")).toEqual({ kind: "task", title: "Book flights", due: "2027-01-03" });
    expect(p("clean the oven in 3 days")).toEqual({ kind: "task", title: "Clean the oven", due: "2026-12-12" });
    expect(p("water the plants on Wednesday")).toEqual({ kind: "task", title: "Water the plants", due: "2026-12-16" });
  });
  it("makes it repeat", () => {
    expect(p("Put the bins out every Tuesday")).toEqual({ kind: "task", title: "Put the bins out", repeat: { kind: "weekly", every: 1, days: [2] } });
    expect(p("water the plants every monday and thursday")).toEqual({ kind: "task", title: "Water the plants", repeat: { kind: "weekly", every: 1, days: [1, 4] } });
    expect(p("take vitamins every day")).toEqual({ kind: "task", title: "Take vitamins", repeat: { kind: "daily", every: 1 } });
    expect(p("stand-up notes on weekdays")).toEqual({ kind: "task", title: "Stand-up notes", repeat: { kind: "weekly", every: 1, days: [1, 2, 3, 4, 5] } });
    expect(p("change the sheets fortnightly")).toEqual({ kind: "task", title: "Change the sheets", repeat: { kind: "weekly", every: 2 } });
    expect(p("pay rent monthly")).toEqual({ kind: "task", title: "Pay rent", repeat: { kind: "monthly", every: 1 } });
    expect(p("vacuum every 3 days")).toEqual({ kind: "task", title: "Vacuum", repeat: { kind: "daily", every: 3 } });
    expect(p("yoga every other saturday")).toEqual({ kind: "task", title: "Yoga", repeat: { kind: "weekly", every: 2, days: [6] } });
  });
});

describe("plans", () => {
  it("turns a time into a plan on the calendar", () => {
    expect(p("Dentist on Friday at 3pm")).toEqual({ kind: "event", title: "Dentist", date: "2026-12-11", start: "15:00" });
    expect(p("dinner with Priya tonight at 7:30")).toEqual({ kind: "event", title: "Dinner with Priya", date: "2026-12-09", start: "19:30" });
    expect(p("yoga tomorrow at 8 in the morning")).toMatchObject({ kind: "event", date: "2026-12-10", start: "08:00" });
    expect(p("team meeting on the 14th from 2 to 3")).toEqual({ kind: "event", title: "Team meeting", date: "2026-12-14", start: "14:00", end: "15:00" });
    expect(p("coffee with Sam at half past 9")).toMatchObject({ kind: "event", date: "2026-12-10", start: "09:30" });
    expect(p("lunch at noon")).toEqual({ kind: "event", title: "Lunch", date: "2026-12-09", start: "12:00" });
    expect(p("call the bank at 3")).toEqual({ kind: "event", title: "Call the bank", date: "2026-12-09", start: "15:00" });
  });
  it("needs no time when it says what it is", () => {
    expect(p("doctor's appointment on Monday")).toEqual({ kind: "event", title: "Doctor's appointment", date: "2026-12-14" });
    expect(p("add an event Sam's birthday on 18 December")).toEqual({ kind: "event", title: "Sam's birthday", date: "2026-12-18" });
  });
});

describe("ticking off", () => {
  it("names the thing", () => {
    expect(p("Tick off the dentist")).toEqual({ kind: "tick", what: "dentist" });
    expect(p("mark pay the bill as done")).toEqual({ kind: "tick", what: "pay the bill" });
    expect(p("I've done the washing")).toEqual({ kind: "tick", what: "washing" });
    expect(p("got the milk")).toEqual({ kind: "tick", what: "milk" });
    expect(p("the laundry is done")).toEqual({ kind: "tick", what: "laundry" });
  });
  it("finds the closest task", () => {
    const tasks = ["Book the dentist", "Pay the electricity bill", "Call Mum about Sunday lunch"];
    expect(bestMatch("dentist", tasks, (t) => t)).toBe("Book the dentist");
    expect(bestMatch("electricity", tasks, (t) => t)).toBe("Pay the electricity bill");
    expect(bestMatch("calling mum", tasks, (t) => t)).toBe("Call Mum about Sunday lunch");
    expect(bestMatch("walk the dog", tasks, (t) => t)).toBeUndefined();
  });
});

describe("questions", () => {
  it("answers what it can", () => {
    expect(p("What's on today?")).toEqual({ kind: "ask", about: "today" });
    expect(p("what do I have tomorrow")).toEqual({ kind: "ask", about: "tomorrow" });
    expect(p("What's the weather like")).toEqual({ kind: "ask", about: "weather" });
    expect(p("what's the UV")).toEqual({ kind: "ask", about: "uv" });
    expect(p("do I need sunscreen")).toEqual({ kind: "ask", about: "uv" });
    expect(p("what's the word of the day")).toEqual({ kind: "ask", about: "word" });
    expect(p("how many points do I have")).toEqual({ kind: "ask", about: "points" });
    expect(p("how was my week")).toEqual({ kind: "ask", about: "week" });
    expect(p("How was my week?")).toEqual({ kind: "ask", about: "week" });
    expect(p("weekly review")).toEqual({ kind: "ask", about: "week" });
    expect(p("show me the week in review")).toEqual({ kind: "ask", about: "week" });
    expect(p("how's this week going")).toEqual({ kind: "ask", about: "week" });
    // a chore that repeats weekly is still a task
    expect(p("water the plants weekly")).toMatchObject({ kind: "task" });
    expect(p("what do we need")).toEqual({ kind: "ask", about: "shopping" });
    expect(p("what's on the shopping list?")).toEqual({ kind: "ask", about: "shopping" });
  });
  it("says so when it doesn't follow", () => {
    expect(p("what is the meaning of life")).toEqual({ kind: "unknown", heard: "what is the meaning of life" });
    expect(p("   ")).toMatchObject({ kind: "unknown" });
  });
  it("ignores the polite bits", () => {
    expect(p("Hey Lifeboard, please add milk")).toEqual({ kind: "shop", items: [{ name: "milk" }] });
    expect(p("can you remind me to call Mum tomorrow please")).toEqual({ kind: "task", title: "Call Mum", due: "2026-12-10" });
  });
});

describe("as speech-to-text writes it", () => {
  it("reads times written out or spaced", () => {
    const dentist = { kind: "event", title: "Dentist", date: "2026-12-11", start: "15:00" };
    expect(p("Dentist on Friday at three p M..")).toEqual(dentist);
    expect(p("Dentist on Friday at 3 p.m.")).toEqual(dentist);
    expect(p("call at 4 p m")).toMatchObject({ kind: "event", start: "16:00" });
    expect(p("lunch at one")).toMatchObject({ kind: "event", start: "13:00" });
  });

  it("joins words it split", () => {
    expect(p("Remind me to call Mum to-morrow")).toEqual({ kind: "task", title: "Call Mum", due: "2026-12-10" });
    expect(p("What's the U V")).toEqual({ kind: "ask", about: "uv" });
  });

  it("takes things off as well as ticking them off", () => {
    expect(p("Take off the dentist,")).toEqual({ kind: "tick", what: "dentist" });
    expect(p("take the milk off the list")).toEqual({ kind: "tick", what: "milk" });
  });

  it("leaves ordinary sentences alone", () => {
    expect(p("take the washing off the line")).toEqual({ kind: "task", title: "Take the washing off the line" });
    expect(p("meet at one of the cafes")).toEqual({ kind: "task", title: "Meet at one of the cafes" });
    expect(p("go to the night market")).toEqual({ kind: "task", title: "Go to the night market" });
  });
});

describe("saying it's a to-do", () => {
  // speech-to-text writes "to-do"; the words asking for it never end up in the title
  it.each([
    ["Add a to-do to go to Chemist Warehouse at lunch tomorrow.", "Go to Chemist Warehouse at lunch"],
    ["Add to-do go to Chemist Warehouse at lunch tomorrow", "Go to Chemist Warehouse at lunch"],
    ["add a to do to go to Chemist Warehouse at lunch tomorrow", "Go to Chemist Warehouse at lunch"],
  ])("%s", (said, title) => {
    expect(p(said)).toEqual({ kind: "task", title, due: "2026-12-10" });
  });

  it.each([
    ["Add a to-do item to buy a present", "Buy a present"],
    ["Add to my to-do list call Mum", "Call Mum"],
    ["Add a reminder to call the bank", "Call the bank"],
    ["New to-do: book the car service", "Book the car service"],
  ])("%s", (said, title) => {
    expect(p(said)).toMatchObject({ kind: "task", title });
  });
});
