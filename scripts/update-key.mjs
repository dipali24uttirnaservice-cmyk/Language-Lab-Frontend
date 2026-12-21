// Creates the key pair that proves an update comes from us. Run once, ever:
// apps already installed only accept updates signed with the matching key.
import { generateKeyPairSync } from "node:crypto";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const privateKeyFile =
  process.env.DESKTOP_UPDATE_KEY_FILE ||
  path.join(homedir(), ".uttirna-digilabs", "desktop-update-private-key.pem");
export const publicKeyFile = path.join(import.meta.dirname, "..", "electron", "update-public-key.txt");

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (existsSync(privateKeyFile) || existsSync(publicKeyFile)) {
    console.error("An update key already exists. Replacing it would lock out every installed app.");
    process.exit(1);
  }
  const { publicKey, privateKey } = generateKeyPairSync("ed25519");
  mkdirSync(path.dirname(privateKeyFile), { recursive: true, mode: 0o700 });
  writeFileSync(privateKeyFile, privateKey.export({ type: "pkcs8", format: "pem" }), { mode: 0o600, flag: "wx" });
  writeFileSync(publicKeyFile, publicKey.export({ type: "spki", format: "pem" }), { flag: "wx" });
  console.log(`Private key: ${privateKeyFile}\nBack it up somewhere safe and never commit or share it.`);
}
