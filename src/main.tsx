import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/shantell-sans";
import "@fontsource/atkinson-hyperlegible-next/400.css";
import "@fontsource/atkinson-hyperlegible-next/700.css";
import "./styles.css";
import { App } from "./App";
import { StoreProvider } from "./data/store";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <StoreProvider>
      <App />
    </StoreProvider>
  </StrictMode>,
);
