import { useEffect, useId, useRef, type ReactNode } from "react";
import { CloseIcon } from "./icons";

/** The panel that slides in beside (or below) a room. It does not trap focus: the apartment stays usable. */
export function Sheet({ title, kicker, onClose, children }: { title: string; kicker: string; onClose: () => void; children: ReactNode }) {
  const id = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
  }, [title]);
  return (
    <aside className="sheet" role="dialog" aria-modal="false" aria-labelledby={id}>
      <header className="sheet-head">
        <div>
          <p className="kicker">{kicker}</p>
          <h2 id={id} ref={heading} tabIndex={-1}>
            {title}
          </h2>
        </div>
        <button type="button" className="icon-btn" onClick={onClose} aria-label="Close" title="Close (Esc)">
          <CloseIcon />
        </button>
      </header>
      <div className="sheet-body">{children}</div>
    </aside>
  );
}
