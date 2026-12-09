import { defineConfig } from "vitest/config";
import { defaultClientConditions } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({ command }) => ({
  // relative, so one build works on GitHub Pages, from the home hub and inside the Android app
  base: command === "build" ? "./" : "/",
  plugins: [react()],
  // the speech runtime's WebAssembly (26 MB) stays out of the build: `npm run models` puts it
  // beside the model on the hub, so the web build and the Android app don't carry it
  resolve: { conditions: ["onnxruntime-web-use-extern-wasm", ...defaultClientConditions] },
  test: { environment: "node" },
}));
