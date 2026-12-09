import { useRef, useState, type FormEvent } from "react";
import { newId, useAppState, useDispatch } from "../data/store";
import type { Task } from "../data/types";
import { addDays, dayKey, relativeDay } from "../data/dates";
import { CalendarIcon, PencilIcon, PlusIcon, TrashIcon } from "./icons";
import { useTaskActions } from "../useTaskActions";

/** Quick due-date chips: Today, Tomorrow, or any day from the date picker. Tapping the chosen chip clears it. */
function DuePicker({ value, onChange, today, idPrefix }: { value: string; onChange: (v: string) => void; today: Date; idPrefix: string }) {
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
    <div className="due-picker" role="group" aria-label="Due">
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
    </div>
  );
}

function TaskRow({ task, today, onCompleted }: { task: Task; today: Date; onCompleted: () => void }) {
  const dispatch = useDispatch();
  const { tick, remove } = useTaskActions();
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(task.title);
  const [due, setDue] = useState(task.due ?? "");
  const overdue = !task.done && task.due !== undefined && task.due < dayKey(today);

  const save = (e: FormEvent) => {
    e.preventDefault();
    dispatch({ type: "task/edit", id: task.id, title, due: due || null });
    setEditing(false);
  };

  if (editing) {
    return (
      <li className="task editing">
        <form onSubmit={save} className="row-form">
          <input aria-label="Task" value={title} onChange={(e) => setTitle(e.target.value)} autoFocus onKeyDown={(e) => e.key === "Escape" && (e.stopPropagation(), setEditing(false))} />
          <div className="row-form-foot">
            <DuePicker value={due} onChange={setDue} today={today} idPrefix={`edit-${task.id}`} />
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
          {task.due && !task.done && task.due !== dayKey(today) && <span className={`chip${overdue ? " warn" : ""}`}>{relativeDay(task.due, today)}</span>}
        </span>
      </label>
      <button
        type="button"
        className="icon-btn small"
        aria-label={`Edit “${task.title}”`}
        onClick={() => {
          setTitle(task.title);
          setDue(task.due ?? "");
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

export function TasksSheet({ now, onCompleted }: { now: Date; onCompleted: () => void }) {
  const { tasks } = useAppState();
  const dispatch = useDispatch();
  const [title, setTitle] = useState("");
  const [due, setDue] = useState("");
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
    dispatch({ type: "task/add", title, due: due || undefined, now: Date.now(), id: newId() });
    setTitle("");
    setDue("");
  };

  return (
    <>
      <form className="add-form composer" onSubmit={add}>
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
        <DuePicker value={due} onChange={setDue} today={now} idPrefix="new-task" />
      </form>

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
