"use strict";

// Updates travel over plain HTTP on the college LAN, so latest.yml carries an
// Ed25519 signature. The private key stays with whoever builds the app; the
// app only holds the public key. See scripts/sign-update.mjs.
const crypto = require("crypto");

// Everything that decides which installer gets run.
const signedContent = ({ version, files }) =>
  Buffer.from(JSON.stringify([version, files.map(({ url, sha512 }) => [url, sha512])]));

const sign = (info, privateKeyPem) =>
  crypto.sign(null, signedContent(info), privateKeyPem).toString("base64");

function isGenuine(info, publicKeyPem) {
  try {
    return (
      info.files.length > 0 &&
      info.files.every((file) => typeof file.url === "string" && typeof file.sha512 === "string") &&
      // Only used by web installers, and not covered by the signature.
      !info.packages &&
      crypto.verify(null, signedContent(info), publicKeyPem, Buffer.from(info.signature, "base64"))
    );
  } catch {
    return false;
  }
}

module.exports = { sign, isGenuine };
