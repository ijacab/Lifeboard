import type { CapacitorConfig } from "@capacitor/cli";

/**
 * The Android app: the same build as the web app, in a WebView, synced through an account or a
 * hub at home. It takes each new website build by itself (src/update.ts).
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
    // website updates without a new APK: src/update.ts fetches only the changed files, straight
    // from the website, and switches to them when the app is next in the background. Capgo's own
    // service is never used: no update checks, channels or statistics go to it.
    CapacitorUpdater: {
      autoUpdate: false,
      updateUrl: "",
      channelUrl: "",
      statsUrl: "",
      httpsOnly: true,
      resetWhenUpdate: true,
      autoDeletePrevious: true,
      autoDeleteFailed: true,
      appReadyTimeout: 15000,
      shakeMenu: false,
    },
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
