import { useEffect, useRef, useState } from "react";
import { useAdmin, useAppState, useDispatch, newId } from "../data/store";
import { EXAMPLES, parseCommand } from "../data/commands";
import type { Weather } from "../data/weather";
import { useToast } from "../Toast";
import { CloseIcon } from "../sheets/icons";
import { outcome, type Outcome } from "./outcome";
import { findRecognizer, type Listening, type Recognizer } from "./recognize";

export function MicIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" />
    </svg>
  );
}

/** Read an answer aloud, only with a voice that lives on this device. */
function speak(text: string) {
  const synth = window.speechSynthesis;
  if (!synth) return;
  const voice = synth.getVoices().find((v) => v.localService && v.lang.startsWith("en-AU")) ?? synth.getVoices().find((v) => v.localService && v.lang.startsWith("en"));
  if (!voice) return;
  synth.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.voice = voice;
  u.lang = voice.lang;
  synth.speak(u);
}

type Phase = "idle" | "listening" | "thinking";

/**
 * Say (or type) what you want: a task, a plan, some shopping, something done, or a question. The
 * sentence is understood by rules on this device; changes happen at once, go to every device
 * through the hub, and can be undone from the note that follows.
 */
export function VoicePanel({ onClose, weather, now }: { onClose: () => void; weather?: Weather; now: Date }) {
  const state = useAppState();
  const dispatch = useDispatch();
  const toast = useToast();
  const [rec, setRec] = useState<Recognizer | null | undefined>(undefined);
  const [phase, setPhase] = useState<Phase>("idle");
  const [level, setLevel] = useState(0);
  const [heard, setHeard] = useState("");
  const [result, setResult] = useState<Outcome | null>(null);
  const [typed, setTyped] = useState("");
  const [error, setError] = useState("");
  const listening = useRef<Listening | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const admin = useAdmin();
  const latest = useRef({ state, weather, now, admin });
  latest.current = { state, weather, now, admin };

  const act = (text: string) => {
    setHeard(text);
    const { state, weather, admin } = latest.current;
    const o = outcome(parseCommand(text, new Date()), { state, now: new Date(), weather, newId, admin });
    setResult(o);
    o.actions.forEach(dispatch);
    if (o.answer) speak(o.said);
    else if (o.ok) {
      toast({ text: o.said, undo: o.undo ? () => o.undo!.forEach(dispatch) : undefined });
      window.setTimeout(onClose, 900);
    }
  };

  const start = (r: Recognizer) => {
    setError("");
    setResult(null);
    setHeard("");
    setPhase("listening");
    const l = r.listen(setLevel, () => setPhase("thinking"));
    listening.current = l;
    l.done
      .then((text) => {
        if (listening.current !== l) return;
        listening.current = null;
        setPhase("idle");
        setLevel(0);
        if (text.trim()) act(text);
        else setError("Didn't hear anything. Try again, a little closer.");
      })
      .catch((e: unknown) => {
        // the panel says something plain; the console keeps the detail for whoever's debugging
        console.warn("Voice:", e);
        listening.current = null;
        setPhase("idle");
        setLevel(0);
        const name = e instanceof Error ? e.name : "";
        const code = (e as { code?: string })?.code ?? name;
        setError(
          code === "NotAllowedError"
            ? "The microphone isn't allowed here. Type instead, or allow it in settings."
            : code === "LanguageMissing"
              ? "Download English for offline speech in Android's settings (search “offline speech”), then try again."
              : "Couldn't listen just now. Type instead?",
        );
      });
  };

  // find a way to listen, and start straight away if there is one
  useEffect(() => {
    let live = true;
    void findRecognizer().then((r) => {
      if (!live) return;
      setRec(r);
      if (r) {
        r.warm?.();
        start(r);
      } else input.current?.focus();
    });
    return () => {
      live = false;
      listening.current?.cancel();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const mic = () => {
    if (phase === "listening") listening.current?.stop();
    else if (phase === "idle" && rec) start(rec);
  };

  const status =
    phase === "listening" ? "Listening…" : phase === "thinking" ? "Working it out…" : rec === undefined ? "Getting ready…" : rec ? "Tap to talk" : "Type a command";

  return (
    <div className="voice" role="dialog" aria-label="Voice" aria-modal="false">
      <div className="voice-head">
        <p className="voice-status" aria-live="polite">
          {status}
        </p>
        <button type="button" className="icon-btn small" onClick={onClose} aria-label="Close">
          <CloseIcon />
        </button>
      </div>
      {rec && (
        <button
          type="button"
          className={`voice-mic is-${phase}`}
          onClick={mic}
          disabled={phase === "thinking"}
          aria-label={phase === "listening" ? "Stop listening" : "Start listening"}
          style={{ ["--level" as string]: level.toFixed(2) }}
        >
          <MicIcon size={30} />
        </button>
      )}
      {heard && (
        <p className="voice-heard">
          <span className="muted small">Heard</span> “{heard}”
        </p>
      )}
      {result && <p className={`voice-said${result.ok ? "" : " is-miss"}`}>{result.said}</p>}
      {error && <p className="voice-said is-miss">{error}</p>}
      {(result && !result.ok) || (rec === null && !result) ? (
        <div className="voice-examples">
          <p className="muted small">{rec === null ? "There's no speech model on this screen yet, so type it. Things you can say:" : "Things you can say:"}</p>
          <ul>
            {EXAMPLES.map((e) => (
              <li key={e}>
                <button
                  type="button"
                  onClick={() => {
                    setTyped(e);
                    input.current?.focus();
                  }}
                >
                  {e}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      <form
        className="voice-type"
        onSubmit={(e) => {
          e.preventDefault();
          if (!typed.trim()) return;
          listening.current?.cancel();
          listening.current = null;
          setPhase("idle");
          act(typed);
          setTyped("");
        }}
      >
        <label className="sr-only" htmlFor="voice-typed">
          Type a command
        </label>
        <input id="voice-typed" ref={input} value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="Or type it: “add milk and eggs”" autoComplete="off" enterKeyHint="go" />
        <button type="submit" className="btn small">
          Go
        </button>
      </form>
    </div>
  );
}
