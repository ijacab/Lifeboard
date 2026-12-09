import { useCallback } from "react";
import { useAppState, useDispatch } from "./data/store";
import { dayKey, relativeDay } from "./data/dates";
import { nextDue } from "./data/repeat";
import { useToast } from "./Toast";
import type { Task } from "./data/types";

/**
 * Ticking and deleting tasks, with a note to undo. A repeating task moves on to its next day
 * rather than finishing, so the note says where it went.
 */
export function useTaskActions(): { tick: (id: string) => void; remove: (id: string) => void } {
  const { tasks } = useAppState();
  const dispatch = useDispatch();
  const toast = useToast();

  const tick = useCallback(
    (id: string) => {
      const task = tasks.find((t) => t.id === id);
      if (!task) return;
      const now = Date.now();
      dispatch({ type: "task/toggle", id, now });
      if (task.repeat && !task.done) {
        const today = new Date(now);
        const t = dayKey(today);
        const next = nextDue(task.repeat, task.due && task.due > t ? task.due : t, task.due ?? t);
        const when = relativeDay(next, today);
        toast({ text: `Done. “${task.title}” is back ${when === "Tomorrow" ? "tomorrow" : `on ${when}`}`, undo: () => dispatch({ type: "task/restore", task }) });
      }
    },
    [tasks, dispatch, toast],
  );

  const remove = useCallback(
    (id: string) => {
      const task: Task | undefined = tasks.find((t) => t.id === id);
      if (!task) return;
      dispatch({ type: "task/delete", id });
      toast({ text: `Deleted “${task.title}”`, undo: () => dispatch({ type: "task/restore", task }) });
    },
    [tasks, dispatch, toast],
  );

  return { tick, remove };
}
