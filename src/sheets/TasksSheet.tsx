import { useState, type FormEvent } from "react";
import { newId, useAppState, useDispatch } from "../data/store";
import type { Task } from "../data/types";
import { dayKey, relativeDay } from "../data/dates";
import { PencilIcon, TrashIcon } from "./icons";

function TaskRow({ task, today, onCompleted }: { task: Task; today: Date; onCompleted: () => void }) {
  const dispatch = useDispatch();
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
          <input aria-label="Due date" type="date" value={due} onChange={(e) => setDue(e.target.value)} />
          <button type="submit" className="btn small">
            Save
          </button>
          <button type="button" className="btn small ghost" onClick={() => setEditing(false)}>
            Cancel
          </button>
        </form>
      </li>
    );
  }

  return (
    <li className={`task${task.done ? " done" : ""}`}>
      <label>
        <input
          type="checkbox"
          checked={task.done}
          onChange={() => {
            if (!task.done) onCompleted();
            dispatch({ type: "task/toggle", id: task.id, now: Date.now() });
          }}
        />
        <span className="task-title">{task.title}</span>
      </label>
      {task.due && <span className={`chip${overdue ? " warn" : ""}`}>{relativeDay(task.due, today)}</span>}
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
      <button type="button" className="icon-btn small" aria-label={`Delete “${task.title}”`} onClick={() => dispatch({ type: "task/delete", id: task.id })}>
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
      <form className="add-form" onSubmit={add}>
        <label className="sr-only" htmlFor="new-task">
          New task
        </label>
        <input id="new-task" placeholder="Add a task…" value={title} onChange={(e) => setTitle(e.target.value)} autoComplete="off" />
        <label className="sr-only" htmlFor="new-task-due">
          Due date (optional)
        </label>
        <input id="new-task-due" type="date" value={due} onChange={(e) => setDue(e.target.value)} title="Due date (optional)" />
        <button type="submit" className="btn" disabled={!title.trim()}>
          Add
        </button>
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
