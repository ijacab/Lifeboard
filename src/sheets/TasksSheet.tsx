import { useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { newId, useAppState, useDispatch } from "../data/store";
import type { Repeat, Task } from "../data/types";
import { addDays, dayKey, fromDayKey, relativeDay } from "../data/dates";
import { describeRepeat, ordinal } from "../data/repeat";
import { CalendarIcon, PencilIcon, PlusIcon, RepeatIcon, TrashIcon } from "./icons";
import { useTaskActions } from "../useTaskActions";

/** Quick due-date chips: Today, Tomorrow, or any day from the date picker. Tapping the chosen chip clears it. */
function DuePicker({
  value,
  onChange,
  today,
  idPrefix,
  children,
}: {
  value: string;
  onChange: (v: string) => void;
  today: Date;
  idPrefix: string;
  children?: ReactNode;
}) {
  const picker = useRef<HTMLInputElement>(null);
  const t = dayKey(today);
  const tm = dayKey(addDays(today, 1));
  const other = value !== "" && value !== t && value !== tm;
  const chip = (key: string, label: string) => (
    <button type="button" className="due-chip" aria-pressed={value === key} onClick={() => onChange(value === key ? "" : key)}>
      {label}
    </button>
  );
  const pick = () => {
    const el = picker.current;
    if (!el) return;
    try {
      el.showPicker();
    } catch {
      el.focus();
      el.click();
    }
  };
  return (
    <div className="due-picker">
      <span className="due-group" role="group" aria-label="Due">
      {chip(t, "Today")}
      {chip(tm, "Tomorrow")}
      <span className="due-other">
        <button type="button" className="due-chip" aria-pressed={other} onClick={other ? () => onChange("") : pick}>
          <CalendarIcon />
          {other ? relativeDay(value, today) : "Pick a day"}
        </button>
        <input
          ref={picker}
          id={`${idPrefix}-date`}
          type="date"
          tabIndex={-1}
          aria-label="Due date"
          value={value}
          min={t}
          onChange={(e) => onChange(e.target.value)}
        />
      </span>
      </span>
      {children}
    </div>
  );
}

type Preset = "never" | "daily" | "weekdays" | "weekly" | "fortnightly" | "monthly";
const PRESETS: { id: Preset; label: string }[] = [
  { id: "never", label: "Doesn’t repeat" },
  { id: "daily", label: "Every day" },
  { id: "weekdays", label: "Weekdays" },
  { id: "weekly", label: "Every week" },
  { id: "fortnightly", label: "Every 2 weeks" },
  { id: "monthly", label: "Every month" },
];
// Monday first, as the week is lived
const WEEK = [1, 2, 3, 4, 5, 6, 0];
const DAY_LETTER = ["S", "M", "T", "W", "T", "F", "S"];
const DAY_NAME = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function presetOf(r: Repeat | undefined): Preset {
  if (!r) return "never";
  if (r.kind === "daily") return "daily";
  if (r.kind === "monthly") return "monthly";
  const days = r.days ?? [];
  if (r.every >= 2) return "fortnightly";
  return days.length === 5 && [1, 2, 3, 4, 5].every((d) => days.includes(d)) ? "weekdays" : "weekly";
}

/**
 * A "Repeat" chip beside the due chips. It opens a small panel: a handful of everyday rules, and
 * for weekly ones the days of the week. `anchor` is the day the rule counts from (the due date, or
 * today), so "Every week" starts on its weekday and "Every month" on its date.
 */
function RepeatPicker({ value, onChange, anchor }: { value: Repeat | undefined; onChange: (r: Repeat | undefined) => void; anchor: string }) {
  const [open, setOpen] = useState(false);
  const panel = useId();
  const preset = presetOf(value);
  const anchorDay = fromDayKey(anchor).getDay();
  const days = value?.kind === "weekly" && value.days?.length ? value.days : [anchorDay];

  const choose = (p: Preset) => {
    const keep = presetOf(value) === "weekly" || presetOf(value) === "fortnightly" ? days : [anchorDay];
    const next: Record<Preset, Repeat | undefined> = {
      never: undefined,
      daily: { kind: "daily", every: 1 },
      weekdays: { kind: "weekly", every: 1, days: [1, 2, 3, 4, 5] },
      weekly: { kind: "weekly", every: 1, days: keep.length === 5 && presetOf(value) === "weekdays" ? [anchorDay] : keep },
      fortnightly: { kind: "weekly", every: 2, days: keep.length > 1 ? [anchorDay] : keep },
      monthly: { kind: "monthly", every: 1 },
    };
    onChange(next[p]);
    if (p === "never" || p === "daily" || p === "weekdays" || p === "monthly") setOpen(false);
  };
  const toggleDay = (d: number) => {
    if (value?.kind !== "weekly") return;
    const has = days.includes(d);
    if (has && days.length === 1) return; // a weekly rule needs a day
    onChange({ ...value, days: has ? days.filter((x) => x !== d) : [...days, d].sort() });
  };

  return (
    <>
      <button
        type="button"
        className="due-chip repeat-chip"
        aria-pressed={!!value}
        aria-expanded={open}
        aria-controls={panel}
        onClick={() => setOpen((o) => !o)}
      >
        <RepeatIcon />
        {value ? describeRepeat(value, anchor) : "Repeat"}
      </button>
      {open && (
        <div className="repeat-panel" id={panel}>
          <div className="repeat-options" role="radiogroup" aria-label="Repeat">
            {PRESETS.map((p) => (
              <button key={p.id} type="button" role="radio" aria-checked={preset === p.id} className="repeat-option" onClick={() => choose(p.id)}>
                {p.label}
                {p.id === "monthly" && <span className="muted"> on the {ordinal(fromDayKey(anchor).getDate())}</span>}
              </button>
            ))}
          </div>
          {(preset === "weekly" || preset === "fortnightly") && (
            <div className="repeat-days" role="group" aria-label="On these days">
              {WEEK.map((d) => (
                <button key={d} type="button" className="repeat-day" aria-pressed={days.includes(d)} aria-label={DAY_NAME[d]} onClick={() => toggleDay(d)}>
                  {DAY_LETTER[d]}
                </button>
              ))}
            </div>
          )}
          <button type="button" className="btn small ghost repeat-done" onClick={() => setOpen(false)}>
            Done
          </button>
        </div>
      )}
    </>
  );
}

function TaskRow({ task, today, onCompleted }: { task: Task; today: Date; onCompleted: () => void }) {
  const dispatch = useDispatch();
  const { tick, remove } = useTaskActions();
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(task.title);
  const [due, setDue] = useState(task.due ?? "");
  const [repeat, setRepeat] = useState<Repeat | undefined>(task.repeat);
  const overdue = !task.done && task.due !== undefined && task.due < dayKey(today);

  const save = (e: FormEvent) => {
    e.preventDefault();
    dispatch({ type: "task/edit", id: task.id, title, due: due || null, repeat: repeat ?? null });
    setEditing(false);
  };

  if (editing) {
    return (
      <li className="task editing">
        <form onSubmit={save} className="row-form">
          <input aria-label="Task" value={title} onChange={(e) => setTitle(e.target.value)} autoFocus onKeyDown={(e) => e.key === "Escape" && (e.stopPropagation(), setEditing(false))} />
          <div className="row-form-foot">
            <DuePicker value={due} onChange={setDue} today={today} idPrefix={`edit-${task.id}`}>
              <RepeatPicker value={repeat} onChange={setRepeat} anchor={due || dayKey(today)} />
            </DuePicker>
            <span className="push" />
            <button type="button" className="btn small ghost" onClick={() => setEditing(false)}>
              Cancel
            </button>
            <button type="submit" className="btn small" disabled={!title.trim()}>
              Save
            </button>
          </div>
        </form>
      </li>
    );
  }

  return (
    <li className={`task${task.done ? " done" : ""}`}>
      <label>
        <input
          type="checkbox"
          className="tick"
          checked={task.done}
          onChange={() => {
            if (!task.done) onCompleted();
            tick(task.id);
          }}
        />
        <span className="task-text">
          <span className="task-title">{task.title}</span>
          {/* under "Today" the heading already says when */}
          {!task.done && ((task.due && task.due !== dayKey(today)) || task.repeat) && (
            <span className="task-meta">
              {task.due && task.due !== dayKey(today) && <span className={`chip${overdue ? " warn" : ""}`}>{relativeDay(task.due, today)}</span>}
              {task.repeat && (
                <span className="chip repeat">
                  <RepeatIcon size={12} />
                  {describeRepeat(task.repeat, task.due)}
                </span>
              )}
            </span>
          )}
        </span>
      </label>
      <button
        type="button"
        className="icon-btn small"
        aria-label={`Edit “${task.title}”`}
        onClick={() => {
          setTitle(task.title);
          setDue(task.due ?? "");
          setRepeat(task.repeat);
          setEditing(true);
        }}
      >
        <PencilIcon />
      </button>
      <button type="button" className="icon-btn small" aria-label={`Delete “${task.title}”`} onClick={() => remove(task.id)}>
        <TrashIcon />
      </button>
    </li>
  );
}

function Group({ title, tasks, today, onCompleted }: { title: string; tasks: Task[]; today: Date; onCompleted: () => void }) {
  if (tasks.length === 0) return null;
  return (
    <section className="group">
      <h3>
        {title} <span className="count">{tasks.length}</span>
      </h3>
      <ul className="tasks">
        {tasks.map((t) => (
          <TaskRow key={t.id} task={t} today={today} onCompleted={onCompleted} />
        ))}
      </ul>
    </section>
  );
}

export function TasksSheet({ now, onCompleted, onWeek }: { now: Date; onCompleted: () => void; onWeek?: () => void }) {
  const { tasks } = useAppState();
  const dispatch = useDispatch();
  const [title, setTitle] = useState("");
  const [engaged, setEngaged] = useState(false);
  const [due, setDue] = useState("");
  const [repeat, setRepeat] = useState<Repeat | undefined>();
  const today = dayKey(now);

  const open = tasks.filter((t) => !t.done);
  const byDue = (a: Task, b: Task) => (a.due! < b.due! ? -1 : a.due! > b.due! ? 1 : a.createdAt - b.createdAt);
  const overdue = open.filter((t) => t.due && t.due < today).sort(byDue);
  const dueToday = open.filter((t) => t.due === today).sort((a, b) => a.createdAt - b.createdAt);
  const upcoming = open.filter((t) => t.due && t.due > today).sort(byDue);
  const someday = open.filter((t) => !t.due).sort((a, b) => a.createdAt - b.createdAt);
  const done = tasks.filter((t) => t.done).sort((a, b) => (b.doneAt ?? 0) - (a.doneAt ?? 0));

  const add = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    dispatch({ type: "task/add", title, due: due || undefined, repeat, now: Date.now(), id: newId() });
    setTitle("");
    setDue("");
    setRepeat(undefined);
  };

  return (
    <>
      {/* on a phone the day chips wait until you start a task, so the list starts higher; once shown they stay */}
      <form className={`add-form composer${engaged || title || due || repeat ? " is-open" : ""}`} onSubmit={add} onFocus={() => setEngaged(true)}>
        <div className="composer-line">
          <label className="sr-only" htmlFor="new-task">
            New task
          </label>
          <input id="new-task" placeholder="Add a task…" value={title} onChange={(e) => setTitle(e.target.value)} autoComplete="off" enterKeyHint="done" />
          <button type="submit" className="btn add" disabled={!title.trim()}>
            <PlusIcon />
            Add
          </button>
        </div>
        <DuePicker value={due} onChange={setDue} today={now} idPrefix="new-task">
          <RepeatPicker value={repeat} onChange={setRepeat} anchor={due || today} />
        </DuePicker>
      </form>

      {onWeek && (
        <button type="button" className="week-link" onClick={onWeek}>
          <span>This week</span>
          <span className="muted small">A look back at what got done →</span>
        </button>
      )}
      {open.length === 0 && (
        <p className="empty">{done.length ? "Everything’s done. The cat approves." : "Nothing on the board yet. Add the first thing on your mind."}</p>
      )}
      <Group title="Overdue" tasks={overdue} today={now} onCompleted={onCompleted} />
      <Group title="Today" tasks={dueToday} today={now} onCompleted={onCompleted} />
      <Group title="Coming up" tasks={upcoming} today={now} onCompleted={onCompleted} />
      <Group title="Whenever" tasks={someday} today={now} onCompleted={onCompleted} />
      {done.length > 0 && (
        <section className="group">
          <h3>
            Done <span className="count">{done.length}</span>
            <button type="button" className="btn small ghost push" onClick={() => dispatch({ type: "task/clearDone" })}>
              Clear done
            </button>
          </h3>
          <ul className="tasks">
            {done.slice(0, 30).map((t) => (
              <TaskRow key={t.id} task={t} today={now} onCompleted={onCompleted} />
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
