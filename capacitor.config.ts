import type { CapacitorConfig } from "@capacitor/cli";

/**
 * The Android app: the same build as the web app, in a WebView, talking to the hub at home.
 * Served as http://localhost inside the app, so it may reach a hub on the home network over plain
 * http (lifeboard.local:8080) as well as over Tailscale's https.
 */
const config: CapacitorConfig = {
  appId: "app.lifeboard",
  appName: "Lifeboard",
  webDir: "dist",
  server: { androidScheme: "http" },
  android: { backgroundColor: "#1f2240" },
  plugins: {
    // Coles specials for the watch list, checked every six hours or so while the app is closed
    // (Android decides exactly when). The runner is public/runners/specials.js; see src/notify.ts.
    BackgroundRunner: {
      label: "app.lifeboard.specials",
      src: "runners/specials.js",
      event: "checkSpecials",
      repeat: true,
      interval: 360,
      autoStart: true,
    },
  },
};

export default config;
