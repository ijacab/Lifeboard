import { Component, useEffect, type ReactNode } from "react";

interface Props {
  children: ReactNode;
  /** What to show instead when something inside fails to draw. */
  fallback: (retry: () => void) => ReactNode;
  /** A new value starts afresh: another room's sheet, say. */
  resetKey?: unknown;
}

/**
 * Keeps one part's mistake from blanking the whole screen: a sheet that can't draw says so and
 * the flat around it carries on. Most of all for the hallway display, which nobody may be near to
 * reload.
 */
export class Crash extends Component<Props, { failed: boolean; key: unknown }> {
  state = { failed: false, key: this.props.resetKey };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  static getDerivedStateFromProps(props: Props, state: { failed: boolean; key: unknown }) {
    return props.resetKey === state.key ? null : { failed: false, key: props.resetKey };
  }

  componentDidCatch(error: unknown) {
    console.error(error);
  }

  render() {
    return this.state.failed ? this.props.fallback(() => this.setState({ failed: false })) : this.props.children;
  }
}

const TRIES_KEY = "lifeboard:crash-reloads";
/** Minutes before each unasked reload: a fault that comes back every time shouldn't flash the screen all night. */
const BACKOFF = [1, 5, 15];
/** Whether this page load has ended on the crash screen. */
let crashed = false;

/**
 * The whole app failed: offer a reload, and do it unasked after a while (the hallway display has
 * nobody to tap it), waiting longer each time it fails again. Dark at night, not a glaring page.
 */
export function CrashScreen() {
  crashed = true;
  const tries = Number(sessionStorage.getItem(TRIES_KEY) ?? 0);
  const minutes = BACKOFF[Math.min(tries, BACKOFF.length - 1)];
  const hour = new Date().getHours();
  const night = hour >= 21 || hour < 7;
  useEffect(() => {
    const t = window.setTimeout(() => {
      sessionStorage.setItem(TRIES_KEY, String(tries + 1));
      location.reload();
    }, minutes * 60_000);
    return () => window.clearTimeout(t);
  }, [tries, minutes]);
  return (
    <div className={`crash-screen${night ? " is-night" : ""}`} role="alert">
      <p>Something went wrong drawing the flat.</p>
      <button type="button" className="btn" onClick={() => location.reload()}>
        Reload
      </button>
      <p className="muted small">It will reload by itself in {minutes === 1 ? "a minute" : `${minutes} minutes`}.</p>
    </div>
  );
}

/** Once the app has drawn and stayed up a while, a later crash starts the waiting over. */
export function crashRecovered() {
  window.setTimeout(() => {
    if (!crashed) sessionStorage.removeItem(TRIES_KEY);
  }, 10 * 60_000);
}
