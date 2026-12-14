import { configDefaults, defineConfig } from "vitest/config";
import { defaultClientConditions } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";
import { nativeHash, webVersion } from "./scripts/native-hash.mjs";

export default defineConfig(({ command }) => ({
  // relative, so one build works on GitHub Pages, from the home hub and inside the Android app
  base: command === "build" ? "./" : "/",
  define: {
    // which website build this is, and which Android app code it was built with (src/update.ts)
    "import.meta.env.VITE_WEB_VERSION": JSON.stringify(command === "build" ? webVersion() : "dev"),
    "import.meta.env.VITE_NATIVE_HASH": JSON.stringify(command === "build" ? nativeHash() : "dev"),
  },
  plugins: [
    react(),
    // the home-screen app (iPhone, and computers): works offline, and takes each new deploy by
    // itself (src/pwa.ts registers it, outside the Android app). Push notifications: public/push-sw.js.
    VitePWA({
      strategies: "generateSW",
      injectRegister: false,
      manifest: false,
      workbox: {
        // the app and the Latin faces; the Korean faces come in many slices, cached as they're used
        globPatterns: ["**/*.{js,css,html,svg,png,webmanifest}", "assets/figtree*.woff2", "assets/kalam*.woff2"],
        globIgnores: ["download/**", "models/**", "runners/**", "push-sw.js"],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        navigateFallback: "index.html",
        // the hub's API and the download page are never the app
        navigateFallbackDenylist: [/\/api\//, /\/download\//],
        cleanupOutdatedCaches: true,
        importScripts: ["push-sw.js"],
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.pathname.includes("/assets/") && url.pathname.endsWith(".woff2"),
            handler: "CacheFirst",
            options: { cacheName: "lifeboard-fonts", expiration: { maxEntries: 400 } },
          },
        ],
      },
    }),
  ],
  // the speech runtime's WebAssembly (26 MB) stays out of the build: `npm run models` puts it
  // beside the model on the hub, so the web build and the Android app don't carry it
  resolve: { conditions: ["onnxruntime-web-use-extern-wasm", ...defaultClientConditions] },
  // .claude/ holds working copies of the repo (worktrees): their tests aren't these
  test: { environment: "node", exclude: [...configDefaults.exclude, ".claude/**"] },
}));
