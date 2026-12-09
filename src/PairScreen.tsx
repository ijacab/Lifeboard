import { useState, type FormEvent } from "react";
import { useSync } from "./data/store";

/**
 * Shown on a phone (or any other device) that reaches the hub but hasn't paired: the hub keeps
 * the household's lists to itself until someone enters the code from the hallway screen.
 */
export function PairScreen() {
  const { status, pairWith, leaveHub } = useSync();
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  if (status.mode !== "unpaired") return null;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError((await pairWith(code)) ?? "");
    setBusy(false);
  };

  return (
    <div className="pair-screen" role="dialog" aria-modal="true" aria-labelledby="pair-h">
      <form className="pair-card" onSubmit={submit}>
        <p className="kicker">Lifeboard</p>
        <h2 id="pair-h">Pair with {status.name}</h2>
        <p className="muted">
          On the hallway screen, open Settings (the living room) and choose <strong>Pair a phone</strong>. Enter the six digits it shows.
        </p>
        <label className="sr-only" htmlFor="pair-code">
          Pairing code
        </label>
        <input
          id="pair-code"
          className="pair-input"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9 ]*"
          maxLength={7}
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/[^\d ]/g, ""))}
          placeholder="000 000"
          autoFocus
        />
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <button type="submit" className="btn" disabled={busy || code.replace(/\D/g, "").length !== 6}>
          Pair
        </button>
        <button type="button" className="btn small ghost" onClick={leaveHub}>
          Use this device on its own instead
        </button>
      </form>
    </div>
  );
}

/** Running as the Android app (or any shell that isn't served by the hub). */
export const isApp = () => typeof window !== "undefined" && !!window.Capacitor?.isNativePlatform?.();

/**
 * The Android app's first screen: it isn't served by the hub, so it asks where the hub is. Then
 * the pairing screen above takes over. It can also be used on its own.
 */
export function ConnectScreen({ force = false }: { force?: boolean }) {
  const { status, chosen, connectTo, leaveHub } = useSync();
  const [address, setAddress] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  if (!(force || isApp()) || chosen || status.mode !== "local") return null;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError((await connectTo(address)) ?? "");
    setBusy(false);
  };

  return (
    <div className="pair-screen" role="dialog" aria-modal="true" aria-labelledby="connect-h">
      <form className="pair-card" onSubmit={submit}>
        <p className="kicker">Lifeboard</p>
        <h2 id="connect-h">Where's your hub?</h2>
        <p className="muted">
          The address of the screen at home that runs the hub: at home, something like <strong>lifeboard.local:8080</strong>; from anywhere, its Tailscale address, like{" "}
          <strong>https://lifeboard.your-tailnet.ts.net</strong>.
        </p>
        <label className="sr-only" htmlFor="hub-address">
          Hub address
        </label>
        <input
          id="hub-address"
          className="pair-input address"
          inputMode="url"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          placeholder="lifeboard.local:8080"
          autoFocus
        />
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <button type="submit" className="btn" disabled={busy || !address.trim()}>
          {busy ? "Looking…" : "Connect"}
        </button>
        <button type="button" className="btn small ghost" onClick={leaveHub}>
          Use this phone on its own
        </button>
      </form>
    </div>
  );
}
