import { describe, expect, it } from "vitest";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { decideUpdate, fileUrl, type WebRelease } from "../src/data/release";
import { nativeHash } from "../scripts/native-hash.mjs";
import { release } from "../scripts/web-release.mjs";

const web = (over: Partial<WebRelease> = {}): WebRelease => ({
  version: "bbb",
  nativeHash: "n1",
  apk: { version: "2026.12.10.0100", nativeHash: over.nativeHash ?? "n1" },
  files: [{ file_name: "index.html", file_hash: "00" }],
  ...over,
});

describe("decideUpdate", () => {
  it("does nothing when the app runs the published build", () => {
    expect(decideUpdate(web({ version: "aaa" }), { webVersion: "aaa", nativeHash: "n1" })).toEqual({ kind: "none" });
  });
  it("takes a newer website build when the app's code is the same", () => {
    expect(decideUpdate(web(), { webVersion: "aaa", nativeHash: "n1" })).toEqual({ kind: "web", version: "bbb" });
  });
  it("asks for the new app when the app's code has changed", () => {
    expect(decideUpdate(web({ nativeHash: "n2" }), { webVersion: "aaa", nativeHash: "n1" })).toEqual({ kind: "app" });
    // even if the website part is already current
    expect(decideUpdate(web({ version: "aaa", nativeHash: "n2" }), { webVersion: "aaa", nativeHash: "n1" })).toEqual({ kind: "app" });
  });
  it("only asks for the new app once it's on the site, and meanwhile takes nothing", () => {
    // the app didn't build this time: the APK there is the last one
    expect(decideUpdate(web({ nativeHash: "n2", apk: { version: "old", nativeHash: "n1" } }), { webVersion: "aaa", nativeHash: "n1" })).toEqual({ kind: "none" });
    expect(decideUpdate(web({ nativeHash: "n2", apk: null }), { webVersion: "aaa", nativeHash: "n1" })).toEqual({ kind: "none" });
    expect(decideUpdate(web({ nativeHash: "n2", apk: undefined }), { webVersion: "aaa", nativeHash: "n1" })).toEqual({ kind: "none" });
  });
  it("doesn't guess when the app doesn't know its own code", () => {
    expect(decideUpdate(web({ nativeHash: "n2" }), { webVersion: "aaa", nativeHash: undefined })).toEqual({ kind: "web", version: "bbb" });
    expect(decideUpdate(web({ nativeHash: "unknown" }), { webVersion: "aaa", nativeHash: "n1" })).toEqual({ kind: "web", version: "bbb" });
  });
  it("ignores a broken or empty release", () => {
    expect(decideUpdate(null, { webVersion: "aaa", nativeHash: "n1" })).toEqual({ kind: "none" });
    expect(decideUpdate({ version: "bbb" } as WebRelease, { webVersion: "aaa", nativeHash: "n1" })).toEqual({ kind: "none" });
    expect(decideUpdate(web({ files: [{ file_name: "a.js", file_hash: "1" }] }), { webVersion: "aaa", nativeHash: "n1" })).toEqual({ kind: "none" });
  });
});

describe("fileUrl", () => {
  it("joins the site and a file, escaping each part", () => {
    expect(fileUrl("https://x.github.io/Lifeboard/", "assets/a b.js")).toBe("https://x.github.io/Lifeboard/assets/a%20b.js");
    expect(fileUrl("https://x.github.io/Lifeboard", "index.html")).toBe("https://x.github.io/Lifeboard/index.html");
  });
});

function repo() {
  const dir = mkdtempSync(join(tmpdir(), "lifeboard-native-"));
  const git = (...a: string[]) => execFileSync("git", a, { cwd: dir, stdio: "ignore" });
  git("init", "-q");
  mkdirSync(join(dir, "android"));
  mkdirSync(join(dir, "src"));
  writeFileSync(join(dir, "android", "Main.java"), "class Main {}");
  writeFileSync(join(dir, "capacitor.config.ts"), "export default {}");
  writeFileSync(join(dir, "src", "App.tsx"), "app");
  writeFileSync(join(dir, "package-lock.json"), JSON.stringify({ packages: { "node_modules/@capacitor/core": { version: "8.0.0" }, "node_modules/react": { version: "19.0.0" } } }));
  git("add", "-A");
  return dir;
}

describe("nativeHash", () => {
  it("is stable, and changes with the app's native code but not the website's", () => {
    const dir = repo();
    const first = nativeHash(dir);
    expect(first).toMatch(/^[0-9a-f]{16}$/);
    expect(nativeHash(dir)).toBe(first);
    writeFileSync(join(dir, "src", "App.tsx"), "app 2");
    expect(nativeHash(dir)).toBe(first);
    writeFileSync(join(dir, "package-lock.json"), JSON.stringify({ packages: { "node_modules/@capacitor/core": { version: "8.0.0" }, "node_modules/react": { version: "19.1.0" } } }));
    expect(nativeHash(dir)).toBe(first);
    writeFileSync(join(dir, "android", "Main.java"), "class Main { int x; }");
    const second = nativeHash(dir);
    expect(second).not.toBe(first);
    writeFileSync(join(dir, "package-lock.json"), JSON.stringify({ packages: { "node_modules/@capacitor/core": { version: "8.0.1" } } }));
    expect(nativeHash(dir)).not.toBe(second);
  });
});

describe("web release", () => {
  it("lists the app's files with their hashes, leaving out the download page, models and service worker", () => {
    const dist = mkdtempSync(join(tmpdir(), "lifeboard-dist-"));
    for (const d of ["assets", "download", "models"]) mkdirSync(join(dist, d));
    writeFileSync(join(dist, "index.html"), "<html>");
    writeFileSync(join(dist, "assets", "app.js"), "js");
    writeFileSync(join(dist, "download", "lifeboard.apk"), "apk");
    writeFileSync(join(dist, "models", "speech.bin"), "model");
    writeFileSync(join(dist, "sw.js"), "sw");
    writeFileSync(join(dist, "workbox-123.js"), "wb");
    let r = release(dist);
    expect(r.files.map((f) => f.file_name)).toEqual(["assets/app.js", "index.html"]);
    expect(r.apk).toBeNull();
    // with the APK beside it, which app code it carries
    writeFileSync(join(dist, "download", "apk.json"), JSON.stringify({ version: "2026.12.10.0100", nativeHash: "abc123" }));
    r = release(dist);
    expect(r.apk).toEqual({ version: "2026.12.10.0100", nativeHash: "abc123" });
    expect(r.files[0].file_hash).toBe("16cedf80ade01c62bdd1ae931d0492330c0b62bf294c08c095ce2fab21a9298d");
  });
});
