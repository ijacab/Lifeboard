import { useEffect, useState } from "react";
import { useSync } from "../data/store";
import { cloudApi, cloudOn, quickUrl, type QuickKeyInfo } from "../data/cloud";
import { quickAddNative } from "../quickAdd";
import { ago } from "./Account";

type WidgetStatus = Awaited<ReturnType<NonNullable<ReturnType<typeof quickAddNative>>["status"]>>;

/** A button that copies `text` and says so. */
function Copy({ text, label }: { text: string; label: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className="chip-btn"
      onClick={() => {
        void navigator.clipboard?.writeText(text).then(() => {
          setDone(true);
          window.setTimeout(() => setDone(false), 2000);
        });
      }}
    >
      {done ? "Copied" : label}
    </button>
  );
}

/**
 * Part of Settings: adding to Lifeboard from a phone without opening it. Siri, through an iPhone
 * Shortcut with a quick-add key of its own, and the Android app's home-screen widget, whose key
 * the app looks after (src/quickAdd.ts). Both need an account; the widget works without one by
 * opening the app.
 */
export function QuickAddSettings() {
  const { status, account } = useSync();
  const c = status.mode === "cloud" ? account() : undefined;
  const token = c?.token;
  const native = quickAddNative();
  const [keys, setKeys] = useState<QuickKeyInfo[] | null>(null);
  const [widget, setWidget] = useState<WidgetStatus | null>(null);
  const [made, setMade] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const refresh = () => {
    if (token)
      void cloudApi.quickKeys(token).then(
        (r) => setKeys(r.keys),
        () => undefined,
      );
    void native?.status().then(setWidget, () => undefined);
  };
  useEffect(() => {
    refresh();
    // the widget may be added to the home screen while this is open
    const t = window.setInterval(() => void native?.status().then(setWidget, () => undefined), 5000);
    return () => window.clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  if (!cloudOn()) return null;

  const setUpSiri = async () => {
    if (!token) return;
    setBusy(true);
    setError("");
    try {
      const k = await cloudApi.newQuickKey(token, "iPhone Shortcut");
      setMade(k.key);
      refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "That didn't work.");
    } finally {
      setBusy(false);
    }
  };

  const remove = async (k: QuickKeyInfo) => {
    if (!token || !confirm(`Stop ${k.name} adding to Lifeboard?`)) return;
    await cloudApi.dropQuickKey(token, k.id).catch(() => undefined);
    // the widget's own: it gets a new one next time the app opens, so forget this one now
    if (widget?.id === k.id) await native?.clear().catch(() => undefined);
    refresh();
  };

  return (
    <section className="group quick-add">
      <h3>Add from your phone</h3>
      <p className="muted small">
        Say “add milk and eggs”, “remind me to call Mum tomorrow” or “dentist on Friday at 3” without opening Lifeboard, and it’s on everyone’s lists. “Undo that” takes it back; “what’s on today?” answers.
      </p>

      {!token && (
        <p className="muted small">
          Sign in to an account (above) to switch it on.
          {native && " Until then, the Android widget opens Lifeboard to add what you said."}
        </p>
      )}

      {native && (
        <>
          <h4>Home-screen widget</h4>
          {widget?.widgets ? (
            <p className="small">
              <span className="sync-dot on" aria-hidden="true" /> On your home screen{widget.configured ? ". Tap it and say what to add." : "; it opens Lifeboard to add what you say."}
            </p>
          ) : (
            <>
              <p className="muted small">A “Add to Lifeboard” button for your home screen: tap it, say what to add, and it’s done.</p>
              {widget?.canPin ? (
                <button type="button" className="btn small" onClick={() => void native.pinWidget().then(() => window.setTimeout(refresh, 1500))}>
                  Put it on the home screen
                </button>
              ) : (
                <p className="muted small">Long-press an empty spot on your home screen, tap Widgets, and find Lifeboard.</p>
              )}
            </>
          )}
          <p className="muted small">Or long-press the Lifeboard icon and choose Add by voice.</p>
        </>
      )}

      {token && !native && (
        <>
          <h4>Siri on iPhone</h4>
          {!made ? (
            <>
              <p className="muted small">A Shortcut named “Lifeboard”: say “Hey Siri, Lifeboard”, then what to add. It takes a couple of minutes to set up, best done on the iPhone itself.</p>
              <button type="button" className="btn small" disabled={busy} onClick={setUpSiri}>
                {busy ? "Making a key…" : "Set up Siri"}
              </button>
            </>
          ) : (
            <div className="quick-steps">
              <p className="small">
                This key lets the Shortcut add to your lists. It’s shown only now, so keep this open until it’s pasted. <Copy text={`Bearer ${made}`} label="Copy the key" />
              </p>
              <ol className="small">
                <li>
                  Open the <strong>Shortcuts</strong> app, tap <strong>+</strong>, and name the shortcut <strong>Lifeboard</strong> (it’s what you’ll say to Siri).
                </li>
                <li>
                  Add the action <strong>Dictate Text</strong>.
                </li>
                <li>
                  Add <strong>Get Contents of URL</strong> and paste this address: <Copy text={quickUrl()} label="Copy the address" />
                  <br />
                  Tap the arrow to show more: <strong>Method</strong> POST. Under <strong>Headers</strong>, add one named <strong>Authorization</strong> and paste the key as its value. <strong>Request Body</strong> JSON: add a Text field named <strong>text</strong>, and set its value to <strong>Dictated Text</strong>.
                </li>
                <li>
                  Add <strong>Speak Text</strong>, so Siri says what was done (or <strong>Show Notification</strong> to see it).
                </li>
                <li>
                  Say <strong>“Hey Siri, Lifeboard”</strong>, then “add milk”. You can also put it on the Action button, Back Tap (Settings, Accessibility, Touch) or a Lock Screen widget.
                </li>
              </ol>
              <button type="button" className="btn small ghost" onClick={() => setMade(null)}>
                Done
              </button>
            </div>
          )}
        </>
      )}

      {token && keys && keys.length > 0 && (
        <>
          <h4>Phones that can add</h4>
          <ul className="paired">
            {keys.map((k) => (
              <li key={k.id}>
                <span>
                  {k.name}
                  {widget?.id === k.id && <span className="muted small"> · this phone</span>}
                  <span className="muted small"> · {k.used ? `used ${ago(k.used)}` : `made ${ago(k.created)}`}</span>
                </span>
                <button type="button" className="chip-btn" onClick={() => void remove(k)}>
                  Remove
                </button>
              </li>
            ))}
          </ul>
        </>
      )}

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
