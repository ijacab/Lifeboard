/**
 * Writes dist/download/web.json: which website build this is, which Android app it needs, and
 * every file of it with its SHA-256. The Android app fetches only the files whose hash it doesn't
 * already have (from the APK, or an earlier update), straight from the website.
 *
 *   node scripts/web-release.mjs [dist]
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { nativeHash, webVersion } from "./native-hash.mjs";

/** Not part of the app: the download page and its APK, the hub's speech model, the website's service worker. */
const SKIP = [/^download\//, /^models\//, /^sw\.js$/, /^workbox-[^/]+\.js$/];

export function release(dist) {
  const files = [];
  const walk = (dir) => {
    for (const name of readdirSync(dir).sort()) {
      const path = join(dir, name);
      const rel = relative(dist, path).split(sep).join("/");
      if (statSync(path).isDirectory()) walk(path);
      else if (!SKIP.some((re) => re.test(rel))) files.push({ file_name: rel, file_hash: createHash("sha256").update(readFileSync(path)).digest("hex") });
    }
  };
  walk(dist);
  return { version: webVersion(), nativeHash: nativeHash(), built: new Date().toISOString(), apk: publishedApk(dist), files };
}

/** The APK on the site beside this build (download/apk.json, written by deploy.yml), or null if there isn't one. */
function publishedApk(dist) {
  const file = join(dist, "download", "apk.json");
  if (!existsSync(file) || !existsSync(join(dist, "download", "lifeboard.apk"))) return null;
  try {
    const a = JSON.parse(readFileSync(file, "utf8"));
    return a.nativeHash ? { version: a.version ?? "", nativeHash: a.nativeHash } : null;
  } catch {
    return null;
  }
}

if (process.argv[1]?.endsWith("web-release.mjs")) {
  const dist = process.argv[2] ?? "dist";
  const r = release(dist);
  if (!r.files.some((f) => f.file_name === "index.html")) throw new Error(`no index.html in ${dist}`);
  mkdirSync(join(dist, "download"), { recursive: true });
  writeFileSync(join(dist, "download", "web.json"), JSON.stringify(r));
  console.log(`web.json: ${r.version}, needs app ${r.nativeHash}, ${r.files.length} files`);
}
