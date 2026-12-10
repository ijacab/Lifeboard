/**
 * What the Android app's own code is, as one short hash, and which website build this is.
 *
 * The Android app takes website changes by itself (src/update.ts), but anything native (the
 * Android project, the Capacitor config and plugins, the background runner, which Android loads
 * from the APK itself) only arrives with a new APK. Both builds bake this hash in; when the
 * website's differs from the app's, the app asks to be updated.
 */
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const NATIVE = ["android", "capacitor.config.ts", "public/runners"];

/** The native files and the versions of the native plugins, hashed. "unknown" outside a git checkout. */
export function nativeHash(root = ROOT) {
  let files;
  try {
    files = execFileSync("git", ["ls-files", "-z", ...NATIVE], { cwd: root, encoding: "utf8" }).split("\0").filter(Boolean).sort();
  } catch {
    return "unknown";
  }
  const h = createHash("sha256");
  for (const f of files) {
    h.update(f).update("\0");
    try {
      h.update(readFileSync(join(root, f)));
    } catch {
      h.update("(gone)");
    }
    h.update("\0");
  }
  // the plugins' own native code comes from npm, at the versions the lockfile pins
  const lock = JSON.parse(readFileSync(join(root, "package-lock.json"), "utf8"));
  const plugins = Object.entries(lock.packages ?? {})
    .filter(([k]) => /^node_modules\/@(capacitor|capgo)\//.test(k))
    .map(([k, v]) => `${k}@${v.version}`)
    .sort();
  h.update(plugins.join("\n"));
  return h.digest("hex").slice(0, 16);
}

/** This build of the website: the commit it was built from. */
export function webVersion(root = ROOT) {
  if (process.env.GITHUB_SHA) return process.env.GITHUB_SHA.slice(0, 12);
  try {
    return execFileSync("git", ["rev-parse", "--short=12", "HEAD"], { cwd: root, encoding: "utf8" }).trim();
  } catch {
    return "dev";
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) console.log(nativeHash());
