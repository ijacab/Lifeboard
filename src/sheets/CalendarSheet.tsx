import { useState, type FormEvent } from "react";
import { newId, useAppState, useDispatch } from "../data/store";
import type { CalEvent } from "../data/types";
import { addDays, dayKey, formatTime, fromDayKey, minutesOf, relativeDay } from "../data/dates";
import { byTime, eventsOn, localSource, nextEvent, whenLabel } from "../data/calendarSource";
import { ChevronIcon, PencilIcon, TrashIcon } from "./icons";
import { TimeField } from "./TimeField";
import { useToast } from "../Toast";

/** Monday-first weeks covering the whole month. */
export function monthGrid(year: number, month: number): Date[] {
  const first = new Date(year, month, 1);
  const start = addDays(first, -((first.getDay() + 6) % 7));
  const last = new Date(year, month + 1, 0);
  const days: Date[] = [];
  for (let d = start; d <= last || days.length % 7 !== 0; d = addDays(d, 1)) days.push(d);
  return days;
}

function EventForm({ initial, onDone }: { initial: CalEvent; onDone: () => void }) {
  const dispatch = useDispatch();
  const { settings } = useAppState();
  const isNew = !initial.title;
  const [title, setTitle] = useState(initial.title);
  const [date, setDate] = useState(initial.date);
  const [allDay, setAllDay] = useState(!initial.start);
  const [start, setStart] = useState(initial.start ?? "09:00");
  const [end, setEnd] = useState(initial.end ?? "");
  const badEnd = !allDay && end !== "" && minutesOf(end) <= minutesOf(start);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !date || badEnd) return;
    const event: CalEvent = { id: initial.id, title: title.trim(), date, ...(initial.travel ? { travel: initial.travel } : {}) };
    if (!allDay) {
      event.start = start;
      if (end) event.end = end;
    }
    dispatch({ type: isNew ? "event/add" : "event/edit", event });
    onDone();
  };

  return (
    <form className="event-form" onSubmit={submit} onKeyDown={(e) => e.key === "Escape" && (e.stopPropagation(), onDone())}>
      <label>
        <span>What</span>
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Dinner with Sam" autoFocus required />
      </label>
      <div className="form-row">
        <label>
          <span>Day</span>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
        </label>
        <label className="check">
          <input type="checkbox" checked={allDay} onChange={(e) => setAllDay(e.target.checked)} />
          <span>All day</span>
        </label>
      </div>
      {!allDay && (
        <div className="form-row">
          <TimeField label="From" value={start} onChange={(v) => setStart(v || "09:00")} clock={settings.clock} />
          <TimeField label="Until" value={end} onChange={setEnd} clock={settings.clock} optional invalid={badEnd} />
        </div>
      )}
      {badEnd && <p className="error">The end time needs to be after the start.</p>}
      <div className="form-row">
        <button type="submit" className="btn" disabled={!title.trim() || badEnd}>
          {isNew ? "Add to calendar" : "Save"}
        </button>
        <button type="button" className="btn ghost" onClick={onDone}>
          Cancel
        </button>
      </div>
    </form>
  );
}

export function CalendarSheet({ now }: { now: Date }) {
  const { events, settings } = useAppState();
  const dispatch = useDispatch();
  const toast = useToast();
  const today = dayKey(now);
  const [selected, setSelected] = useState(today);
  const [cursor, setCursor] = useState(() => ({ y: now.getFullYear(), m: now.getMonth() }));
  const [editing, setEditing] = useState<CalEvent | null>(null);

  const sources = [localSource(events)];
  const dayEvents = eventsOn(sources, selected);
  const busy = new Set(events.map((e) => e.date));
  const next = nextEvent(events, today, now.getHours() * 60 + now.getMinutes());
  const upcoming = events.filter((e) => e.date > selected).sort(byTime).slice(0, 4);
  const monthName = new Date(cursor.y, cursor.m, 1).toLocaleDateString(undefined, { month: "long", year: "numeric" });
  const weekdays = monthGrid(2024, 0).slice(0, 7).map((d) => d.toLocaleDateString(undefined, { weekday: "narrow" }));
  const time = (e: CalEvent) => (e.start ? formatTime(e.start, settings.clock) + (e.end ? `–${formatTime(e.end, settings.clock)}` : "") : "All day");

  const move = (n: number) =>
    setCursor((c) => {
      const d = new Date(c.y, c.m + n, 1);
      return { y: d.getFullYear(), m: d.getMonth() };
    });

  return (
    <>
      {next && (
        <p className="next-up">
          <span className="kicker">Next up</span>
          <strong>{next.title}</strong>
          <span className="muted">{whenLabel(next, now, settings.clock)}</span>
        </p>
      )}
      <div className="month">
        <div className="month-head">
          <button type="button" className="icon-btn" onClick={() => move(-1)} aria-label="Previous month">
            <ChevronIcon dir="left" />
          </button>
          <h3 aria-live="polite">{monthName}</h3>
          <button type="button" className="icon-btn" onClick={() => move(1)} aria-label="Next month">
            <ChevronIcon dir="right" />
          </button>
        </div>
        <div className="month-grid" role="grid" aria-label={monthName}>
          {weekdays.map((w, i) => (
            <span key={i} className="wd" aria-hidden="true">
              {w}
            </span>
          ))}
          {monthGrid(cursor.y, cursor.m).map((d) => {
            const k = dayKey(d);
            const cls = ["day", d.getMonth() !== cursor.m && "out", k === today && "today", k === selected && "sel", busy.has(k) && "busy"].filter(Boolean).join(" ");
            return (
              <button
                key={k}
                type="button"
                className={cls}
                aria-pressed={k === selected}
                aria-label={d.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" }) + (busy.has(k) ? ", has plans" : "")}
                onClick={() => {
                  setSelected(k);
                  setEditing(null);
                }}
              >
                {d.getDate()}
              </button>
            );
          })}
        </div>
        {(cursor.y !== now.getFullYear() || cursor.m !== now.getMonth() || selected !== today) && (
          <button
            type="button"
            className="btn small ghost"
            onClick={() => {
              setCursor({ y: now.getFullYear(), m: now.getMonth() });
              setSelected(today);
            }}
          >
            Back to today
          </button>
        )}
      </div>

      <section className="group">
        <h3>
          {relativeDay(selected, now) === "Today" ? "Today" : fromDayKey(selected).toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })}
          {!editing && (
            <button type="button" className="btn small push" onClick={() => setEditing({ id: newId(), title: "", date: selected })}>
              Add plan
            </button>
          )}
        </h3>
        {editing && !events.some((e) => e.id === editing.id) && <EventForm initial={editing} onDone={() => setEditing(null)} />}
        {dayEvents.length === 0 && !editing && <p className="empty">Nothing planned.</p>}
        <ul className="events">
          {dayEvents.map((e) =>
            editing?.id === e.id ? (
              <li key={e.id}>
                <EventForm initial={e} onDone={() => setEditing(null)} />
              </li>
            ) : (
              <li key={e.id} className="event">
                <span className="when">{time(e)}</span>
                <span className="what">{e.title}</span>
                <button type="button" className="icon-btn small" aria-label={`Edit “${e.title}”`} onClick={() => setEditing(e)}>
                  <PencilIcon />
                </button>
                <button type="button" className="icon-btn small" aria-label={`Delete “${e.title}”`} onClick={() => {
                    dispatch({ type: "event/delete", id: e.id });
                    toast({ text: `Deleted “${e.title}”`, undo: () => dispatch({ type: "event/add", event: e }) });
                  }}
                >
                  <TrashIcon />
                </button>
              </li>
            ),
          )}
        </ul>
      </section>

      {upcoming.length > 0 && (
        <section className="group">
          <h3>After that</h3>
          <ul className="events">
            {upcoming.map((e) => (
              <li key={e.id} className="event">
                <button
                  type="button"
                  className="linklike"
                  onClick={() => {
                    const d = fromDayKey(e.date);
                    setCursor({ y: d.getFullYear(), m: d.getMonth() });
                    setSelected(e.date);
                    setEditing(null);
                  }}
                >
                  <span className="what stacked">
                    <strong>{e.title}</strong>
                    <span className="muted small">{whenLabel(e, now, settings.clock)}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
