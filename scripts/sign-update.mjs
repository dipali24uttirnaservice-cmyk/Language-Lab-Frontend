// Signs latest.yml and collects the files to put on the server, after
// electron-builder has run.
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { load } from "js-yaml";
import signature from "../electron/update-signature.cjs";
import { privateKeyFile, publicKeyFile } from "./update-key.mjs";

const dist = path.join(import.meta.dirname, "..", "dist-desktop");
const upload = path.join(dist, "desktop-updates");

if (!existsSync(privateKeyFile)) {
  console.error(`Update signing key not found: ${privateKeyFile}\nCopy it from your backup.`);
  process.exit(1);
}

const manifest = readFileSync(path.join(dist, "latest.yml"), "utf8");
const info = load(manifest);
info.signature = signature.sign(info, readFileSync(privateKeyFile, "utf8"));
if (!signature.isGenuine(info, readFileSync(publicKeyFile, "utf8"))) {
  console.error("The signing key does not match electron/update-public-key.txt.");
  process.exit(1);
}

rmSync(upload, { recursive: true, force: true });
mkdirSync(upload);
for (const { url } of info.files) {
  for (const name of [url, `${url}.blockmap`]) copyFileSync(path.join(dist, name), path.join(upload, name));
}
writeFileSync(path.join(upload, "latest.yml"), `${manifest.trimEnd()}\nsignature: ${info.signature}\n`);

console.log(`Version ${info.version} is ready. Copy the files in ${upload} to the server, latest.yml last.`);
