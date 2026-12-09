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
};

export default config;
