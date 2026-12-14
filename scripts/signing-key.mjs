/**
 * The Android app's signing key, for the build (.github/workflows/android.yml).
 *
 * It's kept in a Cloudflare D1 database of its own, "lifeboard-build", which no Worker is bound
 * to: only the Cloudflare token in the repository's secrets can read it. The first build makes the
 * key (keytool, random password) and stores it; every build after uses that one, so each APK
 * installs over the last. Two builds at once can't make two keys: the first one stored wins and
 * both read it back.
 *
 * Writes the keystore to $RUNNER_TEMP and its details to $GITHUB_ENV for Gradle, with the password
 * masked in the logs. Without the Cloudflare secrets in a fork or a local run it does nothing, and
 * the build uses the debug key (whose password is public). In the upstream repository's own
 * Actions runs it fails closed instead: without the secrets the site would publish an APK signed
 * with the public debug key. With the secrets but failing, it fails the build too: an APK signed
 * with another key couldn't update anyone's app.
 */
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { appendFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const TOKEN = process.env.CLOUDFLARE_API_TOKEN;
const ACCOUNT = process.env.CLOUDFLARE_ACCOUNT_ID;
const DB = "lifeboard-build";
const NAME = "android-release";
const API = `https://api.cloudflare.com/client/v4/accounts/${ACCOUNT}/d1/database`;

async function cf(path, init = {}) {
  const res = await fetch(`${API}${path}`, { ...init, headers: { authorization: `Bearer ${TOKEN}`, "content-type": "application/json" } });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || body.success === false) throw new Error(`Cloudflare said ${res.status}: ${JSON.stringify(body.errors ?? body).slice(0, 300)}`);
  return body.result;
}

async function database() {
  const found = (await cf(`?name=${DB}`)).find((d) => d.name === DB);
  if (found) return found.uuid;
  try {
    return (await cf("", { method: "POST", body: JSON.stringify({ name: DB }) })).uuid;
  } catch {
    // made by another build just now
    return (await cf(`?name=${DB}`)).find((d) => d.name === DB).uuid;
  }
}

async function query(db, sql, params = []) {
  const result = await cf(`/${db}/query`, { method: "POST", body: JSON.stringify({ sql, params }) });
  return result[0]?.results ?? [];
}

function makeKey() {
  const dir = mkdtempSync(join(tmpdir(), "lifeboard-key-"));
  const file = join(dir, "key.p12");
  const pass = randomBytes(24).toString("base64url");
  execFileSync("keytool", ["-genkeypair", "-noprompt", "-storetype", "PKCS12", "-keystore", file, "-alias", "lifeboard", "-keyalg", "RSA", "-keysize", "4096", "-validity", "36500", "-dname", "CN=Lifeboard", "-storepass", pass, "-keypass", pass], { stdio: "ignore" });
  const keystore = readFileSync(file).toString("base64");
  rmSync(dir, { recursive: true, force: true });
  return { keystore, pass };
}

if (!TOKEN || !ACCOUNT) {
  if (process.env.GITHUB_ACTIONS === "true" && (process.env.GITHUB_REPOSITORY ?? "").toLowerCase() === "ijacab/lifeboard") {
    console.error("::error::The Cloudflare secrets (CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID) are missing. They must be available to the `production` environment, or this build would be signed with the public debug key. Stopping.");
    process.exit(1);
  }
  console.log("No Cloudflare secrets: signing with the debug key.");
  process.exit(0);
}

const db = await database();
await query(db, "CREATE TABLE IF NOT EXISTS keys (name TEXT PRIMARY KEY, keystore TEXT NOT NULL, password TEXT NOT NULL, alias TEXT NOT NULL, created_at INTEGER NOT NULL)");
let [row] = await query(db, "SELECT keystore, password, alias FROM keys WHERE name = ?", [NAME]);
if (!row) {
  const made = makeKey();
  await query(db, "INSERT OR IGNORE INTO keys (name, keystore, password, alias, created_at) VALUES (?, ?, ?, ?, ?)", [NAME, made.keystore, made.pass, "lifeboard", Date.now()]);
  [row] = await query(db, "SELECT keystore, password, alias FROM keys WHERE name = ?", [NAME]);
  console.log("Made the app's signing key and stored it.");
} else console.log("Using the app's signing key.");
if (!row) throw new Error("The signing key couldn't be read back.");

console.log(`::add-mask::${row.password}`);
const file = join(process.env.RUNNER_TEMP ?? tmpdir(), "lifeboard-release.p12");
writeFileSync(file, Buffer.from(row.keystore, "base64"), { mode: 0o600 });
const env = process.env.GITHUB_ENV;
if (!env) throw new Error("GITHUB_ENV isn't set: run this in GitHub Actions.");
appendFileSync(env, `LIFEBOARD_KEYSTORE=${file}\nLIFEBOARD_KEY_PASSWORD=${row.password}\nLIFEBOARD_KEY_ALIAS=${row.alias}\n`);
