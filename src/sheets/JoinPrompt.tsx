import { useEffect, useRef, useState } from "react";
import { useAppState, useDispatch } from "../data/store";
import { codeFrom, flatName, hoodApi, HoodError, serviceUrl, type Hood } from "../data/neighbourhood";
import { useToast } from "../Toast";
import { useEnterHood } from "./Neighbours";

type Step = { at: "loading" } | { at: "ready"; hood: Hood } | { at: "already"; name: string } | { at: "missing" } | { at: "off" } | { at: "error" };

/**
 * Following an invite link (`#join=<code>`): which neighbourhood it is and who's in it, the name
 * this flat will go by, and one button to join. No account: the flat's own key is made on joining.
 */
export function JoinPrompt({ code, onClose }: { code: string; onClose: (joined: boolean) => void }) {
  const state = useAppState();
  const dispatch = useDispatch();
  const toast = useToast();
  const enterHood = useEnterHood();
  const mine = state.neighbourhood;
  const [step, setStep] = useState<Step>({ at: "loading" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const first = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const already = mine.hoods.find((h) => codeFrom(h.code) === codeFrom(code));
    if (already) return setStep({ at: "already", name: already.name });
    if (!serviceUrl()) return setStep({ at: "off" });
    let live = true;
    hoodApi
      .get(code)
      .then((hood) => live && setStep({ at: "ready", hood }))
      .catch((e) => live && setStep(e instanceof HoodError && e.status === 404 ? { at: "missing" } : { at: "error" }));
    return () => {
      live = false;
    };
    // the invite is looked up once; joining changes `mine` but shouldn't look it up again
  }, [code]);

  useEffect(() => {
    if (step.at !== "loading") first.current?.focus();
  }, [step.at]);

  // Escape is "not now"; other keys stay with the card (a room's number shouldn't open a sheet behind it)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        notNow();
      } else if (!(e.target instanceof HTMLInputElement)) e.stopPropagation();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  });

  const notNow = () => {
    dispatch({ type: "hood/nudged" });
    onClose(false);
  };

  const join = async () => {
    setBusy(true);
    setError("");
    try {
      const hood = await enterHood("join", code);
      toast({ text: `You're in ${hood.name}` });
      onClose(true);
    } catch (e) {
      setError(e instanceof HoodError ? e.message : "That didn't work. Try again soon.");
      setBusy(false);
    }
  };

  let body;
  if (step.at === "loading") body = <p className="muted">Looking up the invite…</p>;
  else if (step.at === "ready") {
    const flats = step.hood.flats;
    const names = flats.slice(0, 3).map(flatName);
    const more = flats.length - names.length;
    body = (
      <>
        <p>
          {flats.length === 0 ? "Nobody's in it yet." : `${names.join(", ")}${more > 0 ? ` and ${more} more` : ""} ${flats.length === 1 ? "is" : "are"} in it.`} Join and your flat stands in the city behind theirs, and theirs behind yours.
        </p>
        <label className="hood-name">
          <span>Your flat's name</span>
          <input type="text" value={mine.name} maxLength={40} placeholder="A neighbour" autoComplete="off" onChange={(e) => dispatch({ type: "hood/name", name: e.target.value })} />
        </label>
        <p className="muted small">They see your flat's name, its rooms and furniture, and its level. Never your to-dos, plans, shopping or anything else. No account needed.</p>
        {error && <p className="error">{error}</p>}
        <div className="join-actions">
          <button type="button" className="btn" ref={first} disabled={busy} onClick={join}>
            {busy ? "Joining…" : "Join"}
          </button>
          <button type="button" className="btn ghost" onClick={notNow}>
            Not now
          </button>
        </div>
      </>
    );
  } else {
    const say = {
      already: step.at === "already" ? `You're already in ${step.name}.` : "",
      missing: "That invite doesn't work any more. Ask for a new one.",
      off: "Neighbourhoods aren't switched on for this copy of Lifeboard.",
      error: "Couldn't look up the invite just now. Try the link again soon.",
    }[step.at];
    body = (
      <>
        <p>{say}</p>
        <div className="join-actions">
          <button type="button" className="btn" ref={first} onClick={() => onClose(false)}>
            OK
          </button>
        </div>
      </>
    );
  }

  return (
    <div className="join-backdrop" onClick={notNow}>
      <div className="join-card" role="dialog" aria-modal="true" aria-labelledby="join-title" onClick={(e) => e.stopPropagation()}>
        <p className="kicker">Neighbours</p>
        <h2 id="join-title">{step.at === "ready" ? `Join ${step.hood.name}?` : "An invite"}</h2>
        {body}
      </div>
    </div>
  );
}

/**
 * Shown once to a flat in no neighbourhood: what neighbourhoods are, and a way in. Either button
 * puts it away for good.
 */
export function HoodNudge({ onOpen }: { onOpen: () => void }) {
  const dispatch = useDispatch();
  return (
    <aside className="hood-nudge" aria-label="Neighbours">
      <p>
        <strong>Neighbours</strong>
        <span>See friends' flats in the city behind yours. Start a street, or join one with a friend's invite.</span>
      </p>
      <div className="join-actions">
        <button
          type="button"
          className="btn small"
          onClick={() => {
            dispatch({ type: "hood/nudged" });
            onOpen();
          }}
        >
          Find neighbours
        </button>
        <button type="button" className="btn small ghost" onClick={() => dispatch({ type: "hood/nudged" })}>
          Not now
        </button>
      </div>
    </aside>
  );
}
