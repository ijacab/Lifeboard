import { useCallback, useRef } from "react";
import { useAdmin, useAppState, useDispatch, newId } from "../data/store";
import { parseCommand } from "../data/commands";
import type { Weather } from "../data/weather";
import { useToast } from "../Toast";
import { outcome, type Outcome } from "./outcome";

/**
 * Do what a sentence says, as the voice panel would, and say so in a toast (with Undo): for one
 * that arrives from outside the panel, like the Android widget's when it couldn't send it itself.
 */
export function useSentence(weather?: Weather): (text: string) => Outcome {
  const state = useAppState();
  const dispatch = useDispatch();
  const toast = useToast();
  const admin = useAdmin();
  const latest = useRef({ state, weather, admin });
  latest.current = { state, weather, admin };
  return useCallback(
    (text: string) => {
      const { state, weather, admin } = latest.current;
      const now = new Date();
      const o = outcome(parseCommand(text, now), { state, now, weather, newId, admin });
      o.actions.forEach(dispatch);
      toast({ text: o.said, undo: o.ok && o.undo ? () => o.undo!.forEach(dispatch) : undefined });
      return o;
    },
    [dispatch, toast],
  );
}
