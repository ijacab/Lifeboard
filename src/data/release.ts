/**
 * Which website build is published, and what an app that's running an older one should do. Kept
 * free of the Capacitor plugins, so it can be tested.
 */

/** download/web.json, written by scripts/web-release.mjs on each deploy. */
export interface WebRelease {
  version: string;
  /** The Android app code this build was made with (scripts/native-hash.mjs). */
  nativeHash: string;
  built?: string;
  files: { file_name: string; file_hash: string }[];
}

export type UpdateDecision =
  /** Up to date, or nothing can be done from here. */
  | { kind: "none" }
  /** A newer website build that this app can take by itself. */
  | { kind: "web"; version: string }
  /** The app's own code has moved on: it needs the new APK. */
  | { kind: "app" };

export function decideUpdate(release: WebRelease | null | undefined, installed: { webVersion: string; nativeHash: string | undefined }): UpdateDecision {
  if (!release || typeof release.version !== "string" || !Array.isArray(release.files)) return { kind: "none" };
  // the app doesn't know its own code (it's never run its built-in copy since this was added): don't guess
  if (installed.nativeHash && installed.nativeHash !== "unknown" && release.nativeHash !== "unknown" && release.nativeHash !== installed.nativeHash) return { kind: "app" };
  if (release.version !== installed.webVersion && release.files.some((f) => f.file_name === "index.html")) return { kind: "web", version: release.version };
  return { kind: "none" };
}

/** Where a file of the release is fetched from: the website itself. */
export function fileUrl(base: string, name: string): string {
  return `${base.endsWith("/") ? base : `${base}/`}${name.split("/").map(encodeURIComponent).join("/")}`;
}
