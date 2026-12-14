import { useEffect, useRef, useState } from "react";
import type { Task } from "./data/types";
import { cleared, doneStamps, REACTION_MS, reactionFor, ticked, type Reaction } from "./scene/reactions";

/**
 * The avatar's reaction to what you just did: watches the tasks and the all-clear stamp, so a tick
 * from anywhere (the sheet, the card, voice) is seen in one place. Null when nothing's playing.
 */
export function useReaction(tasks: Task[], clearSince: number | undefined, sleeping: boolean): Reaction | null {
  const stamps = useRef<Map<string, number> | null>(null);
  const since = useRef<number | undefined | null>(null);
  const count = useRef(0);
  const timer = useRef<number | undefined>(undefined);
  const [reaction, setReaction] = useState<Reaction | null>(null);

  useEffect(() => {
    const now = Date.now();
    const kind = reactionFor(ticked(stamps.current, tasks, now), cleared(since.current, clearSince, now), sleeping);
    stamps.current = doneStamps(tasks);
    since.current = clearSince;
    if (!kind) return;
    setReaction({ id: ++count.current, kind });
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setReaction(null), REACTION_MS[kind]);
  }, [tasks, clearSince, sleeping]);

  useEffect(() => () => window.clearTimeout(timer.current), []);
  return reaction;
}
