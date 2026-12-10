import { useEffect, useState, type FormEvent } from "react";
import { useSync, useTick } from "../data/store";
import { forgetDevice, listDevices, startPairing, type PairedDevice } from "../data/hub";

function ago(ms: number): string {
  const min = Math.round((Date.now() - ms) / 60e3);
  if (min < 2) return "just now";
  if (min < 60) return `${min} minutes ago`;
  const h = Math.round(min / 60);
  if (h < 36) return `${h} ${h === 1 ? "hour" : "hours"} ago`;
  return `${Math.round(h / 24)} days ago`;
}

/** On the hub's own screen: show a code for a phone, and the devices already paired. */
function PairPhones({ base }: { base: string }) {
  const [code, setCode] = useState<{ code: string; until: number } | null>(null);
  const [devices, setDevices] = useState<PairedDevice[]>([]);
  useTick(code ? 1000 : 30000);
  const refresh = () => void listDevices(base).then(setDevices);
  useEffect(refresh, [base]);
  // once the code is used it vanishes from the hub; check for the new phone while it's showing
  useEffect(() => {
    if (!code) return;
    const t = setInterval(refresh, 2000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code]);
  useEffect(() => {
    if (code && devices.length) {
      const newest = Math.max(...devices.map((d) => d.createdAt));
      if (newest > code.until - 10 * 60e3) setCode(null);
    }
  }, [devices, code]);
  const left = code ? Math.max(0, Math.round((code.until - Date.now()) / 1000)) : 0;
  if (code && left === 0) setCode(null);

  return (
    <>
      {code ? (
        <div className="pair-code" role="status">
          <p className="muted small">On the phone, open this hub’s address and enter</p>
          <p className="pair-digits" aria-label={`Pairing code ${code.code.split("").join(" ")}`}>
            {code.code.slice(0, 3)} {code.code.slice(3)}
          </p>
          <p className="muted small">
            Works once, for {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")} more.
          </p>
          <button type="button" className="btn small ghost" onClick={() => setCode(null)}>
            Hide the code
          </button>
        </div>
      ) : (
        <button type="button" className="btn" onClick={() => void startPairing(base).then((c) => c && setCode(c))}>
          Pair a phone
        </button>
      )}
      {devices.length > 0 && (
        <ul className="paired">
          {devices.map((d) => (
            <li key={d.id}>
              <span>
                {d.name}
                <span className="muted small"> · {d.lastSeen ? `seen ${ago(d.lastSeen)}` : `paired ${ago(d.createdAt)}`}</span>
              </span>
              <button
                type="button"
                className="chip-btn"
                onClick={() => {
                  if (confirm(`Forget ${d.name}? It will need a new code to sync again.`)) void forgetDevice(base, d.id).then(refresh);
                }}
              >
                Forget
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

/** Settings → Phones and other screens: whether this device shares the household's lists, and how. */
export function SyncSettings() {
  const { status, leaveHub, connectTo, findHub } = useSync();
  const [address, setAddress] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  // signed in, the account section says how this device is shared
  if (status.mode === "cloud") return null;

  const connect = async (e: FormEvent) => {
    e.preventDefault();
    if (!address.trim()) return;
    setBusy(true);
    setError((await connectTo(address)) ?? "");
    setBusy(false);
  };

  return (
    <section className="group">
      <h3>Phones and other screens</h3>
      {status.mode === "hub" && (
        <>
          <p className="sync-line">
            <span className={`sync-dot${status.online ? " on" : ""}`} aria-hidden="true" />
            {status.online
              ? `Shared through the home hub${status.name ? ` (${status.name})` : ""}.`
              : status.pending
                ? `Can’t reach the home hub. ${status.pending} ${status.pending === 1 ? "change" : "changes"} will be sent when it’s back.`
                : "Can’t reach the home hub right now; showing the last copy."}
          </p>
          {status.local ? (
            <PairPhones base={status.base} />
          ) : (
            <button
              type="button"
              className="btn small ghost"
              onClick={() => {
                if (confirm("Stop sharing on this device? It keeps a copy of everything as it is now.")) leaveHub();
              }}
            >
              Stop sharing on this device
            </button>
          )}
        </>
      )}
      {status.mode === "checking" && <p className="muted small">Looking for the home hub…</p>}
      {status.mode === "unpaired" && <p className="muted small">This device isn’t paired with the hub yet.</p>}
      {status.mode === "local" && (
        <>
          <p className="muted small">Everything is kept in this browser only. Run the home hub on the hallway screen’s computer to share one set of lists with your phone (see the README), then open its address here or enter it below.</p>
          <form className="add-form" onSubmit={connect}>
            <label className="sr-only" htmlFor="hub-address">
              Hub address
            </label>
            <input id="hub-address" value={address} onChange={(e) => setAddress(e.target.value)} placeholder="lifeboard.local:8080" autoCapitalize="none" autoCorrect="off" spellCheck={false} inputMode="url" />
            <button type="submit" className="btn" disabled={busy}>
              Connect
            </button>
          </form>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <button type="button" className="btn small ghost" onClick={findHub}>
            Look for a hub here again
          </button>
        </>
      )}
    </section>
  );
}
