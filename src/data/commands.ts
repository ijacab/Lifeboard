import type { Repeat } from "./types";
import { addDays, dayKey } from "./dates";
import { aisleFor, splitItems } from "./aisles";

/**
 * What a spoken (or typed) sentence asks for. Worked out by plain rules, on the device, with no
 * model behind it: "add milk and eggs", "dentist on Friday at 3", "bins out every Tuesday",
 * "tick off the dentist", "what's on today".
 */
export type Command =
  | { kind: "task"; title: string; due?: string; repeat?: Repeat }
  | { kind: "event"; title: string; date: string; start?: string; end?: string; travel?: number }
  | { kind: "shop"; items: { name: string; qty?: string }[] }
  | { kind: "tick"; what: string }
  | { kind: "ask"; about: "today" | "tomorrow" | "weather" | "uv" | "word" | "points" | "shopping" | "week" }
  | { kind: "unknown"; heard: string };

/** Things to try saying, shown when a sentence isn't understood. */
export const EXAMPLES = [
  "Add milk and eggs",
  "Dentist on Friday at 3pm",
  "Put the bins out every Tuesday",
  "Remind me to call Mum tomorrow",
  "Tick off the dentist",
  "What's on today?",
  "What's the UV?",
  "How was my week?",
];

const DAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
const DAY_RE = "(sun|mon|tues?|wed(?:nes)?|thu(?:rs?)?|fri|sat(?:ur)?)(?:day)?s?";
const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
const MONTH_RE = "(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";
const NUM: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, a: 1, an: 1, other: 2 };

const dayIndex = (w: string) => DAYS.findIndex((d) => d.startsWith(w.slice(0, 3)));
const monthIndex = (w: string) => MONTHS.findIndex((m) => m.startsWith(w.slice(0, 3)));
const num = (w: string) => (/^\d+$/.test(w) ? Number(w) : NUM[w]);

/** Lower case, words only, without the polite bits around a request. */
const HOURS = ["one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
const HOUR_RE = `(${HOURS.join("|")})`;

/** Undo the ways speech-to-text writes things the rules below don't expect. */
function asHeard(text: string): string {
  return (
    text
      // "to-morrow", "to morrow", "to-day", "to-night"
      .replace(/\bto(?:-| (?=morrow\b))(morrow|day|night)\b/g, "to$1")
      // "3 p m", "3 p.m", "three p m" → "3pm"
      .replace(new RegExp(`\\b(\\d{1,2}(?::\\d\\d)?|${HOUR_RE.slice(1, -1)}) ?([ap])\\.? ?m\\b`, "g"), "$1$2m")
      // "three pm", "at three", "three o'clock" → digits
      .replace(new RegExp(`\\b${HOUR_RE}(?=[ap]m\\b| o'clock\\b)`, "g"), (w) => String(HOURS.indexOf(w) + 1))
      .replace(new RegExp(`\\bat ${HOUR_RE}\\b(?! (?:of|days?|weeks?|months?|hours?|minutes?)\\b)`, "g"), (_, w: string) => `at ${HOURS.indexOf(w) + 1}`)
      // "to-do", "to-dos": speech-to-text's spelling of "todo"
      .replace(/\bto-dos?\b/g, "todo")
      // "u v", "u.v"
      .replace(/\bu\.? ?v\b/g, "uv")
  );
}

function tidy(text: string): string {
  return asHeard(
    text
      .toLowerCase()
      .replace(/[’']/g, "'")
      .replace(/[^a-z0-9:'/ ,.-]+/g, " ")
      .replace(/[.!?]+(\s|$)/g, " ")
      .replace(/\s*,\s*/g, ", ")
      .replace(/\s+/g, " ")
      .replace(/^[ ,]+|[ ,]+$/g, ""),
  )
    .replace(/^(?:(?:hey |ok |okay )?lifeboard,? )/, "")
    .replace(/^(?:please |can you |could you |would you |will you )+/, "")
    .replace(/ please$/, "")
    .trim();
}

/** Take a pattern out of the sentence, returning what it matched. */
function take(s: { text: string }, re: RegExp): RegExpMatchArray | null {
  const m = s.text.match(re);
  if (m) s.text = (s.text.slice(0, m.index) + " " + s.text.slice(m.index! + m[0].length)).replace(/\s+/g, " ").trim();
  return m;
}

/** "every Tuesday", "weekdays", "every other week", "monthly", "every 3 days". */
function takeRepeat(s: { text: string }): Repeat | undefined {
  let m = take(s, /\b(?:every ?day|daily|each day)\b/);
  if (m) return { kind: "daily", every: 1 };
  m = take(s, /\b(?:every )?week ?days\b|\bevery weekday\b|\bmonday to friday\b/);
  if (m) return { kind: "weekly", every: 1, days: [1, 2, 3, 4, 5] };
  m = take(s, /\b(?:every )?weekends?\b/);
  if (m && /every|weekends/.test(m[0])) return { kind: "weekly", every: 1, days: [0, 6] };
  if (m) s.text = `${s.text} ${m[0]}`.trim(); // "this weekend" isn't a repeat; put it back
  m = take(s, new RegExp(`\\b(?:every|each|on) (?:(other|second|2nd) )?((?:${DAY_RE})(?:(?:,| and|,? &) ${DAY_RE})*)\\b`));
  if (m && (/^(every|each)/.test(m[0]) || /s$/.test(m[2].split(/,| and | & /)[0].trim()))) {
    const days = m[2]
      .split(/,| and | & /)
      .map((w) => dayIndex(w.trim()))
      .filter((d) => d >= 0);
    return { kind: "weekly", every: m[1] ? 2 : 1, days: [...new Set(days)].sort() };
  }
  if (m) s.text = `${s.text} ${m[0]}`.trim();
  m = take(s, /\b(?:every (other|second|2nd) week|fortnightly|every fortnight)\b/);
  if (m) return { kind: "weekly", every: 2 };
  m = take(s, /\b(?:every week|weekly|each week|once a week)\b/);
  if (m) return { kind: "weekly", every: 1 };
  m = take(s, /\b(?:every month|monthly|each month|once a month)\b/);
  if (m) return { kind: "monthly", every: 1 };
  m = take(s, /\bevery (\d+|two|three|four|five|six) (day|week|month)s\b/);
  if (m) return { kind: m[2] === "day" ? "daily" : m[2] === "week" ? "weekly" : "monthly", every: num(m[1]) };
  return undefined;
}

/** A day, from "today" and "next Friday" to "the 14th" and "14 December". */
function takeDate(s: { text: string }, now: Date): string | undefined {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let m = take(s, /\b(?:today|tonight|this (?:morning|afternoon|evening))\b/);
  if (m) return dayKey(today);
  m = take(s, /\b(?:the )?day after tomorrow\b/);
  if (m) return dayKey(addDays(today, 2));
  m = take(s, /\b(?:tomorrow|tmrw)(?: (?:morning|afternoon|evening|night))?\b/);
  if (m) return dayKey(addDays(today, 1));
  m = take(s, /\bin (\d+|a|an|one|two|three|four|five|six|seven|ten) (day|week)s?\b/);
  if (m) return dayKey(addDays(today, num(m[1]) * (m[2] === "week" ? 7 : 1)));
  m = take(s, /\bnext week\b/);
  if (m) return dayKey(addDays(today, 7 - ((today.getDay() + 6) % 7))); // the Monday after this one
  m = take(s, /\b(?:this |on )?weekend\b/);
  if (m) return dayKey(addDays(today, (6 - today.getDay() + 7) % 7));
  m = take(s, new RegExp(`\\b(?:(?:on|by|this|next|for) )?(next |this )?${DAY_RE}\\b`));
  if (m) {
    const word = m[0].trim().split(" ").at(-1)!;
    const d = dayIndex(word);
    // the coming one; said on that same day, it means a week today
    const ahead = (d - today.getDay() + 7) % 7 || 7;
    return dayKey(addDays(today, ahead));
  }
  // "14 December", "December 14th", "the 14th of December", "on the 14th", "14/12"
  m = take(s, new RegExp(`\\b(?:on )?(?:the )?(\\d{1,2})(?:st|nd|rd|th)? (?:of )?${MONTH_RE}\\b`));
  if (m) return dated(today, Number(m[1]), monthIndex(m[2]));
  m = take(s, new RegExp(`\\b(?:on )?${MONTH_RE} (?:the )?(\\d{1,2})(?:st|nd|rd|th)?\\b`));
  if (m) return dated(today, Number(m[2]), monthIndex(m[1]));
  m = take(s, /\b(?:on )?(?:the )?(\d{1,2})(?:st|nd|rd|th)\b/);
  if (m) {
    const n = Number(m[1]);
    const month = n >= today.getDate() ? today.getMonth() : today.getMonth() + 1;
    return dated(today, n, month);
  }
  m = take(s, /\b(?:on )?(\d{1,2})\/(\d{1,2})\b/);
  if (m) return dated(today, Number(m[1]), Number(m[2]) - 1);
  return undefined;
}

/** Day and month, this year or, if that's gone, next year. Day first, as in Australia. */
function dated(today: Date, day: number, month: number): string | undefined {
  if (day < 1 || day > 31 || month < 0) return undefined;
  let d = new Date(today.getFullYear(), month, day);
  if (d < today) d = new Date(today.getFullYear() + 1, month, day);
  return dayKey(d);
}

/** "at 7pm", "at half past 6", "at 19:30", "at noon", "from 7 to 9". Returns HH:MM. */
function takeTimes(s: { text: string }, hint: string): { start?: string; end?: string } {
  const evening = /\b(?:tonight|evening|night|dinner|drinks)\b/.test(hint);
  const morning = /\b(?:morning|breakfast)\b/.test(hint);
  const T = "(\\d{1,2})(?:[:.](\\d{2}))?(?: ?(am|pm|a\\.m\\.?|p\\.m\\.?))?";
  const hhmm = (h: string, mm: string | undefined, ap: string | undefined, other?: string): string | undefined => {
    let hour = Number(h);
    const min = mm ? Number(mm) : 0;
    if (hour > 23 || min > 59) return undefined;
    const p = (ap ?? other ?? "").replace(/\./g, "");
    if (p === "pm" && hour < 12) hour += 12;
    else if (p === "am" && hour === 12) hour = 0;
    else if (!p && hour >= 1 && hour <= 11) {
      // no am or pm: the likelier one for a plan
      if (evening || (!morning && hour <= 6)) hour += 12;
    }
    return `${String(hour).padStart(2, "0")}:${String(min).padStart(2, "0")}`;
  };
  let m = take(s, /\b(?:at )?(noon|midday|midnight)\b/);
  if (m) return { start: m[1] === "midnight" ? "00:00" : "12:00" };
  m = take(s, /\b(?:at )?(half|quarter) (past|to) (\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)(?: ?(am|pm))?\b/);
  if (m) {
    const h = num(m[3]);
    const mins = m[1] === "half" ? 30 : 15;
    const t = m[2] === "past" ? h * 60 + mins : h * 60 - mins;
    return { start: hhmm(String(Math.floor(t / 60)), String(t % 60).padStart(2, "0"), m[4]) };
  }
  m = take(s, new RegExp(`\\b(?:from )?${T} ?(?:to|till|until|-) ?${T}\\b`));
  if (m && (m[3] || m[6] || m[2] || m[5] || /from/.test(m[0]))) {
    const start = hhmm(m[1], m[2], m[3], m[6]);
    let end = hhmm(m[4], m[5], m[6]);
    if (start && end && end < start && !m[6]) end = hhmm(String(Number(m[4]) + 12), m[5], undefined);
    return { start, end };
  }
  if (m) s.text = `${s.text} ${m[0]}`.trim();
  m = take(s, new RegExp(`\\bat ${T}\\b`)) ?? take(s, /\b(\d{1,2})(?:[:.](\d{2}))? ?(am|pm|a\.m\.?|p\.m\.?)(?=\s|$)/) ?? take(s, /\b(\d{1,2})[:.](\d{2})\b/);
  if (m) return { start: hhmm(m[1], m[2], m[3]) };
  return {};
}

const QUESTIONS: [RegExp, Extract<Command, { kind: "ask" }>["about"]][] = [
  [/\bweek(?:ly)? review\b|\bweek in review\b|\b(?:how|what) (?:was|is|did|has|'?s) (?:my|the|our|this) week\b|\bhow (?:did|has) (?:my|the|our|this) week (?:go|gone|been)\b|\bhow'?s? (?:my|the|our|this) week going\b/, "week"],
  [/\b(?:uv|sunscreen|sun ?smart|sun protection)\b/, "uv"],
  [/\b(?:weather|rain(?:ing)?|temperature|how (?:hot|cold|warm)|umbrella|forecast)\b/, "weather"],
  [/\b(?:word of the day|korean word|today's word|the word today)\b/, "word"],
  [/\b(?:points|stars|my score|how many points)\b/, "points"],
  // before "today", whose "what's on" would catch "what's on the shopping list"
  [/\bwhat do (?:we|i) need(?: to buy)?\b|\bshopping list\b|\bwhat'?s? on the list\b/, "shopping"],
  [/\b(?:on|planned|happening|do i have|to do) tomorrow\b|\btomorrow's plans?\b/, "tomorrow"],
  [/\bwhat'?s? (?:is )?on\b|\bwhat do i (?:have|need to do)\b|\bmy day\b|\bwhat'?s? (?:is )?(?:left|planned|happening)\b|\bto ?do list\b/, "today"],
];

/** Understand one sentence. `now` sets what "today" and "Friday" mean. */
export function parseCommand(said: string, now: Date): Command {
  const text = tidy(said);
  if (!text) return { kind: "unknown", heard: said.trim() };
  const asking =
    /^(?:what|what's|whats|how|is it|do i|do we|tell me|read|show)\b/.test(text) ||
    /\?\s*$/.test(said.trim()) ||
    // "weekly review" on its own is a request, not a task
    /^(?:(?:my|the|our) )?(?:weekly review|week in review|week review)$/.test(text);

  if (asking) {
    for (const [re, about] of QUESTIONS) if (re.test(text)) return { kind: "ask", about };
  }

  // shopping
  let m =
    text.match(/^(?:add|put|stick|throw) (.+?) (?:to|on|onto|in) (?:the |my |our )?(?:shopping(?: list)?|list|groceries|grocery list)$/) ??
    text.match(/^(?:we(?:'re| are)|i(?:'m| am)) (?:out of|low on|running low on|almost out of|nearly out of) (.+)$/) ??
    text.match(/^(?:we|i) need(?: to buy| to get)? (?:some |more )?(.+)$/) ??
    text.match(/^(?:buy|get|pick up|grab) (?:some |more )?(.+)$/) ??
    text.match(/^shopping(?: list)?:? (.+)$/) ??
    text.match(/^(?:add|put) (.+?) (?:to )?(?:the )?shopping$/);
  if (m && !/\b(?:remind|task|appointment|event)\b/.test(m[1])) {
    const items = splitItems(m[1].replace(/\b(?:some|more)\b /g, ""));
    if (items.length) return { kind: "shop", items };
  }

  // ticking off
  m =
    text.match(/^(?:tick|check|cross|mark) off (?:the )?(.+)$/) ??
    text.match(/^(?:tick|check|cross) (?:the )?(.+?) off$/) ??
    // "take off" is how "tick off" is often misheard, and a fair way to say it anyway
    text.match(/^take off (?:the )?(.+)$/) ??
    text.match(/^take (?:the )?(.+?) off(?: (?:the|my|our) (?:shopping )?list)?$/) ??
    text.match(/^mark (?:the )?(.+?) (?:as )?(?:done|finished|complete(?:d)?)$/) ??
    text.match(/^(?:i(?:'ve| have)? )?(?:done|did|finished|completed) (?:the )?(.+)$/) ??
    text.match(/^(?:the )?(.+?) is (?:done|finished|sorted)$/) ??
    text.match(/^(?:i(?:'ve| have)? )?got (?:the )?(.+)$/);
  if (m) return { kind: "tick", what: m[1].trim() };

  if (asking) return { kind: "unknown", heard: said.trim() };

  // a task or a plan, with its day, time and repeat
  const s = { text };
  const forceTask = take(s, /^(?:remind me to|remind me|i need to|i have to|i've got to|i must|don't forget to|add (?:an? )?(?:new )?(?:task|to ?do|reminder)(?: item)?(?: (?:to|for|that))?|add (?:to|on|onto) (?:my |the )?(?:to ?do(?: list)?|tasks?(?: list)?)|new (?:task|to ?do|reminder)(?: item)?(?: to)?|todo|to do|task|reminder(?: to)?)\b:? ?/);
  const forceEvent = take(s, /^(?:add (?:an? )?(?:event|appointment|plan)(?: for)?|new (?:event|appointment)|schedule|book in|put in the calendar)\b:? ?/);
  const added = take(s, /^(?:add|create) /);
  take(s, / (?:to|on|in|onto) (?:my |the )?(?:to ?do(?: list)?|list|tasks|calendar|diary|schedule)\b/);
  const repeat = takeRepeat(s);
  const hint = text;
  // "dentist at 3, 20 minutes away": how long it takes to get there
  const away = take(s, /,? ?\b(?:it'?s |about |around )?(\d{1,3}) ?(?:min(?:ute)?s?) (?:away|to get there|travel|drive|walk)\b,?/);
  const travel = away && Number(away[1]) > 0 ? Number(away[1]) : undefined;
  const date = takeDate(s, now);
  const time = takeTimes(s, hint);
  // a time on a day that's already passed today: it's tomorrow's
  let day = date;
  if (!day && time.start) {
    const nowHm = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
    day = dayKey(time.start < nowHm ? addDays(now, 1) : now);
  }
  const title = s.text
    .replace(/^(?:to |for |about |that )/, "")
    .replace(/ (?:on|at|by|for|from|in|this|next|the)$/, "")
    .replace(/ (?:on|at|by|for|from|in|this|next|the)$/, "")
    .trim();
  if (!title) return { kind: "unknown", heard: said.trim() };
  // "add milk and eggs": plainly groceries, with nothing to say when
  if (added && !forceTask && !forceEvent && !repeat && !date && !time.start) {
    const items = splitItems(title);
    if (items.length && items.every((i) => aisleFor(i.name) !== "other")) return { kind: "shop", items };
  }
  const cased = asSaid(title, said);
  const Title = cased.charAt(0).toUpperCase() + cased.slice(1);

  const eventish = !forceTask && !repeat && (forceEvent || time.start || /\b(?:appointment|meeting|dinner|lunch|drinks|party|class|session|flight|booking|reservation|catch up|birthday)\b/.test(title));
  if (eventish && (day || forceEvent)) return { kind: "event", title: Title, date: day ?? dayKey(now), ...(time.start ? { start: time.start } : {}), ...(time.end ? { end: time.end } : {}), ...(travel ? { travel } : {}) };
  return { kind: "task", title: Title, ...(date ? { due: date } : day && forceTask ? { due: day } : {}), ...(repeat ? { repeat } : {}) };
}

/** The words as they were said or typed, capitals and all ("Mum", "Priya"), where they can be found. */
function asSaid(title: string, said: string): string {
  const words = title.split(/[^a-z0-9']+/).filter(Boolean);
  if (!words.length) return title;
  const re = new RegExp(words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/'/g, "['’]")).join("[^A-Za-z0-9'’]+"), "i");
  const m = said.match(re);
  return m ? m[0].replace(/’/g, "'") : title;
}

/** How well a spoken name matches a task or an item: the share of its words that line up. */
export function matchScore(said: string, name: string): number {
  const words = (t: string) =>
    t
      .toLowerCase()
      .replace(/[^a-z0-9 ]+/g, " ")
      .split(" ")
      .filter((w) => w.length > 1 && !["the", "my", "to", "a", "an", "of", "and", "for", "off"].includes(w))
      .map((w) => w.replace(/(?:ing|es|s)$/, ""));
  const a = words(said);
  const b = words(name);
  if (!a.length || !b.length) return 0;
  const hit = a.filter((w) => b.some((x) => x === w || (w.length > 3 && (x.startsWith(w) || w.startsWith(x))))).length;
  return hit / Math.max(a.length, Math.min(b.length, a.length + 1));
}

/** The best of `options` for what was said, if it's a fair match. */
export function bestMatch<T>(said: string, options: T[], name: (t: T) => string): T | undefined {
  let best: T | undefined;
  let score = 0;
  for (const o of options) {
    const sc = matchScore(said, name(o));
    if (sc > score) [best, score] = [o, sc];
  }
  return score >= 0.5 ? best : undefined;
}
