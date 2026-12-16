import { forwardRef, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import type { Glance as Facts } from "./scene/types";
import { GLANCE_TASKS } from "./scene/glance";
import { SKY_WORDS, toUnit, type Sky, type Weather } from "./data/weather";
import { ClearIcon } from "./ClearIcon";
import { dayAhead, outlook, partLabel, sunProtection, sunWindowText, uvBand, uvNow, uvWord } from "./data/outlook";
import { addDays, dayKey, formatTime, hhmmOf } from "./data/dates";
import { BagIcon, RepeatIcon, SkyIcon, TagIcon } from "./sheets/icons";
import { Say, useKoreanVoice } from "./sheets/Say";
import { Star } from "./sheets/HomeSheet";
import { MicIcon } from "./voice/VoicePanel";
import { ListIcon } from "./sheets/icons";

/** How long a ticked row stays, struck through, before it leaves the list. A second tap in that time undoes it. */
const LEAVE_MS = 900;

interface Props {
  time: string;
  facts: Facts;
  sky: Sky;
  night: boolean;
  weather?: Weather;
  now: Date;
  unit: "c" | "f";
  clock: "12" | "24";
  onTick: (id: string) => void;
  onCheer: () => void;
  onMore: () => void;
  onShopping: () => void;
  /** Watched-for things on special at Coles this week, by name. */
  onSale?: string[];
  /** Today's Korean word: its meaning shown, or kept back until tapped. */
  meaning: "show" | "tap";
  /** A speaker button beside the word (only where the device has a Korean voice). */
  koreanAudio: boolean;
  onKorean: () => void;
  /** Open "Your flat", where the points are spent. */
  onHome: () => void;
  /** Open the voice panel. */
  onVoice: () => void;
  /** Swap the house for the plain list view. */
  onView?: () => void;
  /** The hallway display's wide card: two columns, more tasks, and the shopping list written out. */
  wide?: boolean;
  /** Out of touch with the hub or account for a while: what's shown is the last copy. */
  stale?: boolean;
}

/** On the wide card there's room for more of the list. */
const WIDE_TASKS = 8;

/**
 * The glance panel: the time, the date, the weather, the next plan and the tasks most worth doing,
 * on a paper card large enough to read from a few steps away and to tick things off with a finger.
 */
export const Glance = forwardRef<HTMLElement, Props>(function Glance({ time, facts, sky, night, weather, now, unit, clock, onTick, onCheer, onMore, onShopping, onSale = [], meaning, koreanAudio, onKorean, onHome, onVoice, onView, wide = false, stale = false }, ref) {
  const voice = useKoreanVoice();
  const { todayLabel: d, nextEvent, tasks, temp } = facts;
  const [leaving, setLeaving] = useState<Record<string, number>>({});
  const timers = useRef(leaving);
  timers.current = leaving;
  // the latest handler, for ticks still pending when the card goes away
  const latestTick = useRef(onTick);
  latestTick.current = onTick;

  // a ticked task is only marked done once its row has gone; whatever is still pending is done on the way out
  useEffect(
    () => () => {
      for (const [id, t] of Object.entries(timers.current)) {
        window.clearTimeout(t);
        latestTick.current(id);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const tick = (id: string) => {
    const pending = leaving[id];
    if (pending) {
      window.clearTimeout(pending);
      setLeaving(({ [id]: _, ...rest }) => rest);
      return;
    }
    onCheer();
    const t = window.setTimeout(() => {
      setLeaving(({ [id]: _, ...rest }) => rest);
      latestTick.current(id);
    }, LEAVE_MS);
    setLeaving((l) => ({ ...l, [id]: t }));
  };

  // as many rows as the card has room for, so "N more" always tells the truth
  const card = useRef<HTMLElement | null>(null);
  const most = wide ? WIDE_TASKS : GLANCE_TASKS;
  const [fit, setFit] = useState(most);
  useEffect(() => {
    const grow = () => setFit(most);
    window.addEventListener("resize", grow);
    return () => window.removeEventListener("resize", grow);
  }, [most]);
  useLayoutEffect(() => setFit(most), [tasks.length, most, facts.shopping.count]);
  useLayoutEffect(() => {
    const el = card.current;
    if (el && fit > 1 && el.scrollHeight > el.clientHeight + 1) setFit(fit - 1);
  });
  // "1 more" would take the same room as the task itself, so show it instead
  const shown = tasks.length === fit + 1 && fit === most ? tasks : tasks.slice(0, fit);
  const more = tasks.length - shown.length;
  const month = d.month.charAt(0) + d.month.slice(1).toLowerCase();

  return (
    <section
      ref={(el) => {
        card.current = el;
        if (typeof ref === "function") ref(el);
        else if (ref) ref.current = el;
      }}
      className={`glance${wide ? " is-wide" : ""}`}
      aria-label="At a glance"
    >
      <div className="glance-head">
        <div className="glance-top">
          <p className="glance-time">
            <time>{time}</time>
          </p>
          {facts.korean && (
            <div className="glance-ko-box">
              {koreanAudio && <Say text={facts.korean.ko} voice={voice} label={`Say ${facts.korean.ko}`} className="glance-say" size={18} />}
              <KoreanWord word={facts.korean} meaning={meaning} onOpen={onKorean} />
            </div>
          )}
        </div>
        <p className="glance-date">
          {d.weekday}, {d.day} {month}
        </p>
        {weather ? (
          <GlanceWeather w={weather} sky={sky} night={night} now={now} unit={unit} clock={clock} />
        ) : (
          temp && (
            <p className="glance-weather">
              <SkyIcon sky={sky} size={30} night={night} />
              <span className="glance-temp">{temp}</span>
              <span className="glance-sky">{SKY_WORDS[sky]}</span>
            </p>
          )
        )}
        <div className="glance-next">
          <p className="glance-label">Next</p>
          {facts.leave && (
            <p className={`glance-leave is-${facts.leave.stage}`} role={facts.leave.stage === "ahead" ? undefined : "status"}>
              {facts.leave.text}
            </p>
          )}
          {nextEvent ? (
            <p className="glance-event">
              <span className="glance-event-title">{nextEvent.title}</span>
              <span className="glance-event-when">{nextEvent.when}</span>
            </p>
          ) : (
            <p className="glance-event quiet">
              <ClearIcon kind="plans" size={24} />
            </p>
          )}
          {wide && facts.later && facts.later.length > 0 && (
            <ul className="glance-later" aria-label="After that">
              {facts.later.map((e, i) => (
                <li key={i}>
                  <span className="glance-later-title">{e.title}</span>
                  <span className="glance-later-when">{e.when}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="glance-todo">
        <p className="glance-label">
          To do{tasks.length > 0 && <span className="glance-count">{tasks.length}</span>}
          {facts.clear && (
            <span className="glance-allclear" role="status">
              <span className="glance-allclear-tick" aria-hidden="true" />
              <span className="sr-only">All clear</span>
              <span className="glance-allclear-since">
                {facts.clearSince && ` since ${facts.clearSince}`}
                {facts.streak > 1 && ` · ${facts.streak} days running`}
              </span>
            </span>
          )}
        </p>
        {shown.length === 0 ? (
          <p className="glance-clear">
            <ClearIcon kind="tasks" size={30} label={facts.clear ? "All clear" : "Nothing to do"} />
          </p>
        ) : (
          <ul className="glance-tasks">
            {shown.map((t) => {
              const gone = t.id in leaving;
              return (
                <li key={t.id} className={gone ? "is-leaving" : undefined}>
                  <button type="button" className="glance-tick" role="checkbox" aria-checked={gone} onClick={() => tick(t.id)}>
                    <span className="tick-ring" aria-hidden="true" />
                    <span className="glance-task-title">
                      {t.title}
                      {t.repeat && (
                        <span className="glance-repeat" title={t.repeat}>
                          <RepeatIcon />
                          <span className="sr-only">, repeats {t.repeat.toLowerCase()}</span>
                        </span>
                      )}
                    </span>
                  </button>
                  {t.due && <span className={`glance-due ${t.tone}`}>{t.due}</span>}
                </li>
              );
            })}
          </ul>
        )}
        {wide && facts.shopping.count > 0 && (
          <button type="button" className="glance-list" onClick={onShopping} aria-label={`Shopping list, ${facts.shopping.count} to buy: ${facts.shopping.names.join(", ")}`}>
            <span className="glance-label">
              Shopping<span className="glance-count">{facts.shopping.count}</span>
            </span>
            <span className="glance-list-names">{facts.shopping.names.join(" · ")}</span>
          </button>
        )}
        {
          <div className="glance-foot">
            {stale && (
              <span className="glance-stale" role="status">
                Offline · last copy
              </span>
            )}
            {more > 0 && (
              <button type="button" className="glance-more" onClick={onMore}>
                {/* one flex item, so the space before "in the study" survives */}
                <span>
                  {more} more<span className="glance-more-where"> in the study</span>
                </span>
              </button>
            )}
            {onSale.length > 0 && (
              <button type="button" className="glance-sale" onClick={onShopping} aria-label={`On special at Coles: ${onSale.join(", ")}`}>
                <TagIcon />
                <span className="glance-sale-count">{onSale.length}</span>
                <span className="glance-sale-word"> on special</span>
              </button>
            )}
            {!wide && facts.shopping.count > 0 && <ShopPill names={facts.shopping.names} beside={more + onSale.length} onOpen={onShopping} />}
            <button type="button" className="glance-mic" onClick={onVoice} aria-label="Voice: say or type a command">
              <MicIcon size={18} />
            </button>
            {onView && (
              <button type="button" className="glance-view" onClick={onView} aria-label="List view" title="List view (V)">
                <ListIcon size={18} />
              </button>
            )}
            <PointsPill points={facts.points} onOpen={onHome} />
          </div>
        }
      </div>
    </section>
  );
});

/**
 * Today's Korean word, tucked beside the clock so it costs the card no height (the romanisation
 * waits on the Korean sheet). Tapping it shows the meaning when that's kept
 * back; otherwise (or after) it opens the bedroom's Korean sheet.
 */
function KoreanWord({ word, meaning, onOpen }: { word: NonNullable<Facts["korean"]>; meaning: "show" | "tap"; onOpen: () => void }) {
  const [revealed, setRevealed] = useState<string | null>(null);
  const shown = meaning === "show" || revealed === word.ko;
  const syllables = [...word.ko.replace(/\s/g, "")].length;
  return (
    <button
      type="button"
      className="glance-ko"
      title={word.rom}
      onClick={() => (shown ? onOpen() : setRevealed(word.ko))}
      aria-label={`Today's Korean word: ${word.ko}, ${word.rom}${shown ? `, ${word.en}` : ". Tap for the meaning"}`}
    >
      <span className="glance-ko-label" aria-hidden="true">
        오늘의 단어
      </span>
      <span className={`glance-ko-word${syllables > 4 ? " long" : ""}`} lang="ko" aria-hidden="true">
        {word.ko}
      </span>
      <span className={`glance-ko-en${shown ? "" : " hidden"}`} aria-hidden="true">
        {shown ? word.en : "tap for meaning"}
      </span>
    </button>
  );
}

/**
 * The weather, enough to dress by: now and how it feels, today's range, humidity, rain and UV,
 * the parts of the day ahead, and one plain sentence about what's coming.
 */
export function GlanceWeather({ w, sky, night, now, unit, clock }: { w: Weather; sky: Sky; night: boolean; now: Date; unit: "c" | "f"; clock: "12" | "24" }) {
  const u = (c: number) => `${toUnit(c, unit)}°`;
  const today = w.days[0];
  const parts = dayAhead(w, now);
  const said = outlook(w, now, unit, clock);
  const sun = cardUv(w, now, night);
  const uv = night ? undefined : uvNow(w, now.getTime());
  const uvR = uv === undefined ? undefined : Math.round(uv);
  const time = (ms: number) => formatTime(hhmmOf(new Date(ms)), clock);
  // the card has no room for the all-clear on a low day; the badge says it
  const sunText = sun && Math.round(sun.peak) >= 3 ? sunWindowText(sun, sun.day === "now" ? now.getTime() : 0, time) : undefined;
  return (
    <div className="glance-wx">
      <p className="glance-weather">
        <SkyIcon sky={sky} size={34} night={night} />
        <span className="glance-temp">{u(w.now.temp)}</span>
        <span className="glance-wx-words">
          <span className="glance-sky">
            {SKY_WORDS[sky]}
            {uvR !== undefined ? (
              // compact screens drop the stats row, so the badge rides on the sky line there
              <span className={`uv-badge uv-${uvBand(uvR)} uv-inline`}>
                UV {uvR}
                <span className="uv-when"> now</span>
              </span>
            ) : (
              sun && (
                <span className={`uv-badge uv-${uvBand(sun.peak)} uv-inline`}>
                  UV {Math.round(sun.peak)}
                  {sun.day === "tomorrow" && <span className="uv-when"> tmrw</span>}
                </span>
              )
            )}
          </span>
          <span className="glance-feels">
            Feels {u(w.now.feels)}
            {today && (
              <>
                {" "}
                · <span className="hl-long">High {u(today.max)} · Low {u(today.min)}</span>
                <span className="hl-short">
                  {u(today.max)} / {u(today.min)}
                </span>
              </>
            )}
          </span>
        </span>
      </p>
      <p className="glance-stats">
        {uvR !== undefined ? (
          <>
            {/* by day, the reading now, and the day's peak when it's still to come */}
            <span className={`uv-badge uv-${uvBand(uvR)}`}>
              UV {uvR} now · {cap(uvWord(uvR))}
            </span>
            {sun?.day === "now" && Math.round(sun.peak) > uvR && <span className="glance-uv-peak">Peak {Math.round(sun.peak)}</span>}
            {sunText && <span className="glance-sun">{sunText}</span>}
          </>
        ) : (
          sun && (
            <>
              <span className={`uv-badge uv-${uvBand(sun.peak)}`}>
                UV {sun.day === "now" ? "peak " : ""}
                {Math.round(sun.peak)} · {cap(uvWord(sun.peak))}
                {sun.day === "tomorrow" ? " tomorrow" : sun.day === "later" ? " today" : ""}
              </span>
              {sunText && <span className="glance-sun">{sunText}</span>}
            </>
          )
        )}
        <span className="glance-hum">Humidity {Math.round(w.now.humidity)}%</span>
      </p>
      {parts.length > 1 && (
        <ol className="glance-parts" aria-label="The day ahead">
          {parts.map((p) => (
            <li key={`${p.name}${p.tomorrow}`}>
              <span className="glance-part-name">{partLabel(p)}</span>
              <SkyIcon sky={p.sky} size={24} night={p.night} />
              <span className="glance-part-temp">{u(p.temp)}</span>
              {p.rainChance >= 20 && <span className="glance-part-rain">{p.rainChance}%</span>}
            </li>
          ))}
        </ol>
      )}
      {said && <p className="glance-outlook">{said}</p>}
    </div>
  );
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * Which day's UV the card talks about: today's while it still matters, otherwise the next
 * day's ("UV 10 tomorrow" at dinner, "UV 9 today" before dawn). Undefined with no UV in the forecast.
 */
function cardUv(w: Weather, now: Date, night: boolean) {
  const t = now.getTime();
  const todayKey = dayKey(now);
  const today = sunProtection(w, todayKey);
  if (!night && today) {
    // once the sun's protection window has closed, today's peak is old news
    if (today.to === undefined || t < today.to) return { ...today, day: "now" as const };
  }
  const beforeDawn = now.getHours() < 12;
  const key = beforeDawn ? todayKey : dayKey(addDays(now, 1));
  const next = sunProtection(w, key);
  if (!next) return undefined;
  return { ...next, day: beforeDawn ? ("later" as const) : ("tomorrow" as const) };
}

/** The points, in the card's corner. When they go up, the gain floats up from it for a moment. */
function PointsPill({ points, onOpen }: { points: number; onOpen: () => void }) {
  const last = useRef(points);
  const [gain, setGain] = useState<{ n: number; key: number } | null>(null);
  useEffect(() => {
    const d = points - last.current;
    last.current = points;
    if (d <= 0) return;
    setGain({ n: d, key: Date.now() });
    const t = window.setTimeout(() => setGain(null), 1600);
    return () => window.clearTimeout(t);
  }, [points]);
  return (
    <button type="button" className="glance-pts" onClick={onOpen} aria-label={`Your flat: ${points} points`}>
      <Star size={15} />
      <span className="glance-pts-n">{points}</span>
      {gain && (
        <span key={gain.key} className="pts-float" aria-hidden="true">
          +{gain.n}
        </span>
      )}
    </button>
  );
}

/** Most names the shopping pill tries; fewer when they don't fit. */
const SHOP_NAMES = 2;

/**
 * The shopping list in the card's footer: the count, then as many whole names as fit and "+N"
 * for the rest. A name is never cut in half; if none fits, just the count.
 */
function ShopPill({ names, beside, onOpen }: { names: string[]; beside: number; onOpen: () => void }) {
  const box = useRef<HTMLSpanElement>(null);
  const [fit, setFit] = useState(SHOP_NAMES);
  const shown = Math.min(fit, names.length);
  // what else shares the footer changes how much room there is
  const key = `${beside}\n${names.join("\n")}`;

  // start again from the most names when the list, its neighbours or the footer's width change
  useEffect(() => setFit(SHOP_NAMES), [key]);
  useEffect(() => {
    const foot = box.current?.closest(".glance-foot");
    if (!foot || typeof ResizeObserver === "undefined") return;
    let w = foot.clientWidth;
    const ro = new ResizeObserver(() => {
      if (foot.clientWidth !== w) {
        w = foot.clientWidth;
        setFit(SHOP_NAMES);
      }
    });
    ro.observe(foot);
    return () => ro.disconnect();
  }, []);
  // then drop a name at a time until what's left fits, checking again whenever the box is squeezed (fonts arriving, say)
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const check = () => {
      if (el.scrollWidth > el.clientWidth + 1) setFit(shown - 1);
    };
    check();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(check);
    ro.observe(el);
    return () => ro.disconnect();
  }, [shown, key]);

  const rest = names.length - shown;
  return (
    <button type="button" className="glance-shop" onClick={onOpen} aria-label={`Shopping list, ${names.length} to buy: ${names.join(", ")}`}>
      <BagIcon />
      <span className="glance-shop-count">{names.length}</span>
      {shown > 0 && (
        <span ref={box} className="glance-shop-names">
          {names.slice(0, shown).join(", ")}
          {rest > 0 && <span className="glance-shop-rest"> +{rest}</span>}
        </span>
      )}
    </button>
  );
}

/**
 * A phone's glance: no room for the hallway card, so the day in four lines under the top bar:
 * the weather and what's coming, the next plan, what's due, and the shopping. Each opens its room.
 */
export const PhoneToday = forwardRef<HTMLElement, {
  facts: Facts;
  sky: Sky;
  night: boolean;
  weather?: Weather;
  now: Date;
  unit: "c" | "f";
  clock: "12" | "24";
  onWeather: () => void;
  onCalendar: () => void;
  onTasks: () => void;
  onShopping: () => void;
  /** Today's Korean word (the admin's alone), its meaning shown or kept back as on the hallway card. */
  meaning: "show" | "tap";
  onKorean: () => void;
  /** Something to say before the day itself (the weekly look back, on Sunday evening). */
  top?: ReactNode;
}>(function PhoneToday({ facts, sky, night, weather: w, now, unit, clock, onWeather, onCalendar, onTasks, onShopping, meaning, onKorean, top }, ref) {
  const u = (c: number) => `${toUnit(c, unit)}°`;
  const sun = w ? cardUv(w, now, night) : undefined;
  const uv = w && !night ? uvNow(w, now.getTime()) : undefined;
  const uvR = uv === undefined ? undefined : Math.round(uv);
  const said = w ? outlook(w, now, unit, clock) : "";
  const today = w?.days[0];
  const open = facts.tasks.length;
  // overdue counts as today: it's still to do today
  const dueToday = facts.tasks.filter((t) => t.tone === "overdue" || t.tone === "today").length;
  return (
    <section ref={ref} className="daycard" aria-label="Today">
      {top}
      <button type="button" className="daycard-wx" onClick={onWeather} aria-label="Weather">
        <SkyIcon sky={sky} size={30} night={night} />
        <span className="daycard-temp">{w ? u(w.now.temp) : (facts.temp ?? "–")}</span>
        <span className="daycard-wx-words">
          <span className="daycard-sky">
            {SKY_WORDS[sky]}
            {today && <span className="daycard-range"> · {u(today.max)} / {u(today.min)}</span>}
          </span>
          {said && <span className="daycard-outlook">{said}</span>}
        </span>
        {uvR !== undefined ? (
          <span className={`uv-badge uv-${uvBand(uvR)} daycard-uv`}>
            UV {uvR}
            <span className="uv-when"> now</span>
          </span>
        ) : sun && Math.round(sun.peak) >= 3 && (
          <span className={`uv-badge uv-${uvBand(sun.peak)} daycard-uv`}>
            UV {Math.round(sun.peak)}
            {sun.day === "tomorrow" && <span className="uv-when"> tmrw</span>}
          </span>
        )}
      </button>
      <button type="button" className="daycard-row" onClick={onCalendar}>
        <span className="daycard-key">Next</span>
        {facts.leave ? (
          <span className={`daycard-val daycard-leave is-${facts.leave.stage}`}>{facts.leave.text}</span>
        ) : facts.nextEvent ? (
          <span className="daycard-val">
            <strong>{facts.nextEvent.title}</strong> <span className="daycard-soft">· {facts.nextEvent.when}</span>
          </span>
        ) : (
          <span className="daycard-val daycard-soft">
            <ClearIcon kind="plans" size={20} />
          </span>
        )}
      </button>
      <div className="daycard-pair">
        <button type="button" className="daycard-row" onClick={onTasks}>
          <span className="daycard-key">To do</span>
          <span className="daycard-val">
            {open === 0 ? (
              <ClearIcon kind="tasks" size={20} />
            ) : dueToday > 0 ? (
              <>
                <strong>{dueToday} today</strong>
                {open > dueToday && <span className="daycard-soft"> · {open} in all</span>}
              </>
            ) : (
              <strong>{open} waiting</strong>
            )}
          </span>
        </button>
        <button type="button" className="daycard-row" onClick={onShopping}>
          <span className="daycard-key">Shopping</span>
          <span className="daycard-val">
            {facts.shopping.count > 0 ? <strong>{facts.shopping.count} to buy</strong> : <ClearIcon kind="shopping" size={20} />}
          </span>
        </button>
      </div>
      {facts.korean && (
        <button type="button" className="daycard-row" onClick={onKorean}>
          <span className="daycard-key">Korean</span>
          <span className="daycard-val">
            <strong lang="ko" className="daycard-ko">
              {facts.korean.ko}
            </strong>
            {meaning === "show" && <span className="daycard-soft"> · {facts.korean.en}</span>}
          </span>
        </button>
      )}
    </section>
  );
});
