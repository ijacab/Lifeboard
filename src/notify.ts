/**
 * Phone notifications for Coles specials, in the Android app. The checking is done by a small
 * background runner (public/runners/specials.js) that Android wakes every few hours, even with
 * the app closed; this keeps it told what to look for, and what's already been seen here.
 * In a browser there's nothing to do: the specials show in the app.
 */
import { useEffect, useRef } from "react";
import { Capacitor } from "@capacitor/core";
import { cleanTerm } from "../neighbourhood/src/specials";
import { serviceUrl } from "./data/neighbourhood";
import { specialsQuery, type Found, type SpecialsAnswer } from "./data/specials";
import type { WatchItem } from "./data/types";

/** As in capacitor.config.ts. */
export const RUNNER = "app.lifeboard.specials";
const ASKED_KEY = "lifeboard:notify-asked";

/** What the runner is given: where to ask, as whom (the admin's sign-in), what for, and the finds already shown in the app. */
export function runnerWatch(watch: WatchItem[], postcode: string, url: string, answer: SpecialsAnswer | null, found: Found[], token = "") {
  return {
    url,
    token,
    query: watch.length ? specialsQuery(watch, postcode) : "",
    watch: watch.map((w) => ({ q: cleanTerm(w.term), term: w.term, not: w.not ?? [] })),
    seen: answer ? found.flatMap((f) => f.items.map((i) => `${answer.week}:${i.id}`)) : [],
  };
}

export function useSpecialAlerts(specials: { found: Found[]; answer: SpecialsAnswer | null }, watch: WatchItem[], postcode: string, token?: string) {
  const native = Capacitor.isNativePlatform();
  // nobody but the admin has a watch list to check: the runner is told it's empty
  const details = native ? runnerWatch(token ? watch : [], postcode, serviceUrl(), specials.answer, specials.found, token) : null;
  const key = JSON.stringify(details);
  const sent = useRef("");

  useEffect(() => {
    if (!details || key === sent.current || !details.url) return;
    // only what's on screen counts as seen
    if (document.visibilityState !== "visible") return;
    sent.current = key;
    void (async () => {
      const { BackgroundRunner } = await import("@capacitor/background-runner");
      if (details.watch.length && !localStorage.getItem(ASKED_KEY)) {
        localStorage.setItem(ASKED_KEY, "1");
        await BackgroundRunner.requestPermissions({ apis: ["notifications"] }).catch(() => undefined);
      }
      // the runner's answer doesn't always come back while the app is open; it's done its work by then
      void BackgroundRunner.dispatchEvent({ label: RUNNER, event: "setWatch", details }).catch(() => undefined);
    })();
  }, [key]);
}
