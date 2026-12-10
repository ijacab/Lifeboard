import { useEffect, useRef, useState } from "react";
import { useToast } from "./Toast";
import { applyUpdate, installApp, startUpdates, useUpdates } from "./update";

/**
 * Says when a newer Lifeboard is ready: a note when the website's newest build has arrived (it's
 * switched to by itself the next time the app is put away), and, in the Android app, a card when
 * the app itself needs updating.
 */
export function UpdateNotices({ hold }: { hold: boolean }) {
  const u = useUpdates();
  const toast = useToast();
  const told = useRef(false);
  const [later, setLater] = useState(false);
  useEffect(startUpdates, []);
  useEffect(() => {
    if (!u.ready || told.current) return;
    told.current = true;
    toast({ text: "A new version of Lifeboard is ready", action: { label: "Restart", run: applyUpdate } });
  }, [u.ready, toast]);
  if (!u.appOutdated || later || hold) return null;
  return <AppUpdateCard onLater={() => setLater(true)} />;
}

export function AppUpdateCard({ onLater }: { onLater?: () => void }) {
  const u = useUpdates();
  const [error, setError] = useState("");
  const busy = u.installing !== undefined;
  return (
    <aside className="hood-nudge update-card" aria-label="App update">
      <p>
        <strong>A new version of the app</strong>
        <span>{busy ? (u.installing! >= 0 ? `Downloading… ${u.installing}%` : "Downloading…") : "This update changes the app itself, so it needs installing. Your lists stay as they are."}</span>
      </p>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <div className="join-actions">
        <button
          type="button"
          className="btn small"
          disabled={busy}
          onClick={async () => {
            setError("");
            setError((await installApp()) ?? "");
          }}
        >
          Update
        </button>
        {onLater && (
          <button type="button" className="btn small ghost" onClick={onLater}>
            Later
          </button>
        )}
      </div>
    </aside>
  );
}
