import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Crash } from "../Crash";
import { CloseIcon } from "./icons";

/** The panel that slides in beside (or below) a room. It does not trap focus: the apartment stays usable. */
export function Sheet({ title, kicker, onClose, children }: { title: string; kicker: string; onClose: () => void; children: ReactNode }) {
  const id = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  // a soft shadow under the header once the content scrolls beneath it
  const [scrolled, setScrolled] = useState(false);
  // a new room's sheet takes focus; switching tabs within one doesn't
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
  }, [kicker]);
  return (
    <aside className="sheet" role="dialog" aria-modal="false" aria-labelledby={id}>
      <header className={`sheet-head${scrolled ? " is-scrolled" : ""}`}>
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
      <div className="sheet-body" onScroll={(e) => setScrolled(e.currentTarget.scrollTop > 2)}>
        <Crash
          resetKey={kicker + title}
          fallback={(retry) => (
            <div className="sheet-failed" role="alert">
              <p>This couldn’t be shown just now.</p>
              <button type="button" className="btn small" onClick={retry}>
                Try again
              </button>
            </div>
          )}
        >
          {children}
        </Crash>
      </div>
    </aside>
  );
}
