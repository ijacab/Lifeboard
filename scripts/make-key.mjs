/**
 * Prints a new key for the neighbourhood service, for `wrangler secret put` (see
 * .github/workflows/neighbourhood.yml). Never run by hand: a key that's printed is a key that's out.
 *
 *   DATA_KEY: 32 random bytes, base64. Encrypts what accounts keep.
 *   VAPID_KEY: a P-256 key pair, {"publicKey", "privateKey"} in base64url. Signs phone alerts.
 */
import { generateKeyPairSync, randomBytes } from "node:crypto";

const name = process.argv[2];
if (name === "DATA_KEY") process.stdout.write(randomBytes(32).toString("base64"));
else if (name === "VAPID_KEY") {
  const jwk = generateKeyPairSync("ec", { namedCurve: "P-256" }).privateKey.export({ format: "jwk" });
  const publicKey = Buffer.concat([Buffer.from([4]), Buffer.from(jwk.x, "base64url"), Buffer.from(jwk.y, "base64url")]).toString("base64url");
  process.stdout.write(JSON.stringify({ publicKey, privateKey: jwk.d }));
} else {
  console.error("Which key? DATA_KEY or VAPID_KEY");
  process.exit(1);
}
