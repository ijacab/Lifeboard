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
