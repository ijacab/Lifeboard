import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

export interface ToastMessage {
  text: string;
  /** Offers an Undo button that runs this. */
  undo?: () => void;
  /** Offers a button that does something else ("Restart"). */
  action?: { label: string; run: () => void };
}

const ToastCtx = createContext<(m: ToastMessage) => void>(() => {});

/** How long a note stays up. Long enough to reach Undo from across the hall. */
const SHOW_MS = 6000;

/**
 * One quiet note at a time above the room buttons: what just happened, and a way to undo it.
 * A new note replaces the last one.
 */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [msg, setMsg] = useState<(ToastMessage & { key: number }) | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const hold = useRef(false);

  const dismiss = useCallback(() => {
    window.clearTimeout(timer.current);
    setMsg(null);
  }, []);
  const arm = useCallback(() => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => !hold.current && setMsg(null), SHOW_MS);
  }, []);
  const show = useCallback(
    (m: ToastMessage) => {
      setMsg({ ...m, key: Date.now() });
      arm();
    },
    [arm],
  );
  useEffect(() => () => window.clearTimeout(timer.current), []);
  // drawn inside the app, so it sits with the room buttons and follows the layout
  const [host, setHost] = useState<Element | null>(null);
  useEffect(() => setHost(document.querySelector(".app")), []);

  const slot = (
    <div className="toast-slot" role="status" aria-live="polite">
      {msg && (
        <div
          key={msg.key}
          className="toast"
          onPointerEnter={() => (hold.current = true)}
          onPointerLeave={() => {
            hold.current = false;
            arm();
          }}
        >
          <span>{msg.text}</span>
          {msg.action && (
            <button
              type="button"
              className="toast-undo"
              onClick={() => {
                msg.action?.run();
                dismiss();
              }}
            >
              {msg.action.label}
            </button>
          )}
          {msg.undo && (
            <button
              type="button"
              className="toast-undo"
              onClick={() => {
                msg.undo?.();
                dismiss();
              }}
            >
              Undo
            </button>
          )}
        </div>
      )}
    </div>
  );

  return (
    <ToastCtx.Provider value={show}>
      {children}
      {host && createPortal(slot, host)}
    </ToastCtx.Provider>
  );
}

export function useToast(): (m: ToastMessage) => void {
  return useContext(ToastCtx);
}
