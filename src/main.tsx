import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/figtree";
import "@fontsource/kalam/400.css";
import "@fontsource/kalam/700.css";
// Korean: both faces come in small slices by character, so only the glyphs a word needs are fetched
import "@fontsource/noto-sans-kr/400.css";
import "@fontsource/noto-sans-kr/700.css";
import "@fontsource/gowun-batang/700.css";
import "./styles.css";
import { App } from "./App";
import { Crash, CrashScreen, crashRecovered } from "./Crash";
import { ConnectScreen, PairScreen } from "./PairScreen";
import { AccountOverlays } from "./sheets/Account";
import { StoreProvider } from "./data/store";
import { ToastProvider } from "./Toast";

/**
 * Fonts load only when something uses them, so the scene's lettering would first appear in a
 * fallback face and then jump. Ask for them up front and wait a moment for them (never long:
 * the hallway display must come up even offline).
 */
function fontsReady(): Promise<unknown> {
  if (typeof document === "undefined" || !document.fonts) return Promise.resolve();
  const faces = ['400 16px "Figtree Variable"', '700 16px "Figtree Variable"', "400 16px Kalam", "700 16px Kalam"];
  return Promise.race([Promise.all(faces.map((f) => document.fonts.load(f))), new Promise((r) => setTimeout(r, 1200))]);
}

fontsReady().finally(() => {
  crashRecovered();
  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <Crash fallback={() => <CrashScreen />}>
        <StoreProvider>
          <ToastProvider>
            <App />
            <PairScreen />
            <ConnectScreen force={new URLSearchParams(location.search).has("app")} />
            <AccountOverlays />
          </ToastProvider>
        </StoreProvider>
      </Crash>
    </StrictMode>,
  );
});
