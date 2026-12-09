import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig(({ command }) => ({
  // relative, so one build works on GitHub Pages, from the home hub and inside the Android app
  base: command === "build" ? "./" : "/",
  plugins: [react()],
  test: { environment: "node" },
}));
