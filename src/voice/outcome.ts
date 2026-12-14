import type { Action } from "../data/reducer";
import type { AppState, CalEvent } from "../data/types";
import { bestMatch, type Command } from "../data/commands";
import { aisleFor } from "../data/aisles";
import { addDays, dayKey, formatTime, hhmmOf, relativeDay } from "../data/dates";
import { describeRepeat } from "../data/repeat";
import { openNow } from "../data/tasks";
import { byTime } from "../data/calendarSource";
import { SKY_WORDS, toUnit, type Weather } from "../data/weather";
import { sunProtection, sunWindowText, uvWord } from "../data/outlook";
import { wordOfDay } from "../data/korean";
import { levelOf } from "../data/catalogue";
import { reviewDay, weekReview, weekSentence } from "../data/review";

/** What a command does: the changes to make, what to say back, and how to take it back. */
export interface Outcome {
  actions: Action[];
  /** One plain sentence, shown and (for questions) read aloud. */
  said: string;
  undo?: Action[];
  /** Understood and done (or answered). */
  ok: boolean;
  /** A question was answered: nothing changed. */
  answer?: boolean;
}

export interface Context {
  state: AppState;
  now: Date;
  weather?: Weather;
  newId: () => string;
  /** Signed in as the admin: the Korean word is theirs alone. */
  admin?: boolean;
}

const quote = (t: string) => `“${t}”`;
const list = (xs: string[]) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`);

function dayWords(key: string, now: Date): string {
  const r = relativeDay(key, now);
  return r === "Today" || r === "Tomorrow" ? r.toLowerCase() : `on ${r}`;
}

function plans(events: CalEvent[], day: string, clock: "12" | "24"): string[] {
  return events
    .filter((e) => e.date === day)
    .sort(byTime)
    .map((e) => (e.start ? `${e.title} at ${formatTime(e.start, clock)}` : e.title));
}

/** Turn an understood sentence into changes and a reply. Pure: the caller dispatches. */
export function outcome(cmd: Command, ctx: Context): Outcome {
  const { state, now } = ctx;
  const at = now.getTime();
  const { clock, unit } = state.settings;
  const today = dayKey(now);

  switch (cmd.kind) {
    case "task": {
      const id = ctx.newId();
      const when = cmd.repeat ? `, ${describeRepeat(cmd.repeat, cmd.due).toLowerCase()}` : cmd.due ? ` for ${dayWords(cmd.due, now).replace(/^on /, "")}` : "";
      return {
        actions: [{ type: "task/add", title: cmd.title, due: cmd.due, repeat: cmd.repeat, now: at, id }],
        undo: [{ type: "task/delete", id }],
        said: `Added ${quote(cmd.title)}${when}`,
        ok: true,
      };
    }
    case "event": {
      const event: CalEvent = { id: ctx.newId(), title: cmd.title, date: cmd.date, ...(cmd.start ? { start: cmd.start } : {}), ...(cmd.end ? { end: cmd.end } : {}), ...(cmd.travel ? { travel: cmd.travel } : {}) };
      const time = cmd.start ? ` at ${formatTime(cmd.start, clock)}` : "";
      return {
        actions: [{ type: "event/add", event }],
        undo: [{ type: "event/delete", id: event.id }],
        said: `${quote(cmd.title)} ${dayWords(cmd.date, now)}${time}`,
        ok: true,
      };
    }
    case "shop": {
      const actions: Action[] = [];
      const undo: Action[] = [];
      for (const item of cmd.items) {
        const was = state.shopping.find((i) => i.name.toLowerCase() === item.name.toLowerCase());
        const id = ctx.newId();
        actions.push({ type: "shop/add", id, name: item.name, qty: item.qty, aisle: aisleFor(item.name), now: at });
        undo.push(was ? { type: "shop/restore", item: was } : { type: "shop/delete", id });
      }
      return { actions, undo, said: `Added ${list(cmd.items.map((i) => (i.qty ? `${i.qty} ${i.name}` : i.name)))} to the shopping list`, ok: true };
    }
    case "tick": {
      const task = bestMatch(cmd.what, state.tasks.filter((t) => !t.done), (t) => t.title);
      if (task) {
        return {
          actions: [{ type: "task/toggle", id: task.id, now: at }],
          undo: [{ type: "task/restore", task }],
          said: `Ticked off ${quote(task.title)}`,
          ok: true,
        };
      }
      const item = bestMatch(cmd.what, state.shopping.filter((i) => !i.got), (i) => i.name);
      if (item) return { actions: [{ type: "shop/toggle", id: item.id }], undo: [{ type: "shop/toggle", id: item.id }], said: `Got the ${item.name}`, ok: true };
      return { actions: [], said: `Nothing on the list sounds like ${quote(cmd.what)}`, ok: false };
    }
    case "ask":
      return { actions: [], said: answer(cmd.about), ok: true, answer: true };
    case "unknown":
      return { actions: [], said: cmd.heard ? `Not sure what to do with ${quote(cmd.heard)}` : "Didn't catch that", ok: false };
  }

  function answer(about: Extract<Command, { kind: "ask" }>["about"]): string {
    const w = ctx.weather;
    const u = (c: number) => `${toUnit(c, unit)}°`;
    switch (about) {
      case "today":
      case "tomorrow": {
        const day = about === "today" ? today : dayKey(addDays(now, 1));
        const tasks = about === "today" ? openNow(state.tasks, today) : state.tasks.filter((t) => !t.done && t.due === day);
        const on = plans(state.events, day, clock);
        const parts: string[] = [];
        if (on.length) parts.push(`${about === "today" ? "Today" : "Tomorrow"}: ${list(on)}.`);
        if (tasks.length) parts.push(`${tasks.length} to do${tasks.length <= 3 ? `: ${list(tasks.map((t) => t.title))}` : `, starting with ${list(tasks.slice(0, 2).map((t) => t.title))}`}.`);
        return parts.join(" ") || (about === "today" ? "Nothing planned and nothing due today." : "Nothing planned for tomorrow yet.");
      }
      case "weather": {
        if (!w) return "No weather yet.";
        const d = w.days[0];
        const rain = d && d.rainChance >= 30 ? ` ${d.rainChance}% chance of rain.` : "";
        return `${u(w.now.temp)} and ${SKY_WORDS[w.now.sky].toLowerCase()}, feels like ${u(w.now.feels)}.${d ? ` High ${u(d.max)}, low ${u(d.min)}.` : ""}${rain}`;
      }
      case "uv": {
        if (!w) return "No weather yet.";
        const sun = sunProtection(w, today);
        if (!sun || sun.peak < 3) return `UV peaks at ${Math.round(sun?.peak ?? w.days[0]?.uvMax ?? 0)} today: no sun protection needed.`;
        const window = sunWindowText(sun, at, (ms) => formatTime(hhmmOf(new Date(ms)), clock));
        return `UV ${Math.round(sun.peak)}, ${uvWord(sun.peak).toLowerCase()}.${window ? ` ${window}.` : ""}`;
      }
      case "word": {
        if (!ctx.admin) return "I don't know that one.";
        const word = wordOfDay(now, state.korean.marks, state.korean.start);
        return `Today's word is ${word.ko}, ${word.rom}: ${word.en}.`;
      }
      case "points": {
        const { level } = levelOf(state.game.lifetime);
        return `${state.game.points} points to spend. Level ${level.n}, ${level.name}.`;
      }
      case "week":
        // early Monday still means the week just gone (the card's rule too)
        return weekSentence(weekReview(state, at, reviewDay(now)));
      case "shopping": {
        const left = state.shopping.filter((i) => !i.got).map((i) => i.name);
        return left.length ? `${left.length} on the list: ${list(left.slice(0, 6))}${left.length > 6 ? " and more" : ""}.` : "The shopping list is empty.";
      }
    }
  }
}
