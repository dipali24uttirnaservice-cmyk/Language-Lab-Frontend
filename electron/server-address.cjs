"use strict";

// Where this PC's college server lives. Asked for once, on first launch.
const fs = require("fs");
const http = require("http");
const https = require("https");
const path = require("path");
const tls = require("tls");
const { app } = require("electron");

const DEFAULT_BACKEND_PORT = "5000";

// Per-user file first, then one shared by every Windows account on the PC, so
// a lab machine only has to be set up once.
function configFiles() {
  const files = [path.join(app.getPath("userData"), "server.json")];
  if (process.env.ProgramData) {
    files.push(path.join(process.env.ProgramData, "Uttirna DigiLabs Student", "server.json"));
  }
  return files;
}

// "192.168.1.10" -> "http://192.168.1.10:5000/api". An address typed with
// http:// or https:// keeps its own port (or that scheme's default).
function normalizeAddress(input) {
  const text = String(input || "").trim().replace(/\/+$/, "");
  if (!text) throw new Error("Enter the college server address.");

  const hasScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(text);
  let url;
  try {
    url = new URL(hasScheme ? text : `http://${text}`);
  } catch {
    throw new Error("That address is not valid. Example: 192.168.1.10");
  }
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) {
    throw new Error("That address is not valid. Example: 192.168.1.10");
  }
  if (!hasScheme && !url.port) url.port = DEFAULT_BACKEND_PORT;

  const basePath = url.pathname === "/" ? "/api" : url.pathname;
  return `${url.origin}${basePath}`;
}

function load() {
  for (const file of configFiles()) {
    try {
      return normalizeAddress(JSON.parse(fs.readFileSync(file, "utf8")).apiUrl);
    } catch {
      // missing or unreadable: try the next location
    }
  }
  return null;
}

function save(apiUrl) {
  const [userFile, ...sharedFiles] = configFiles();
  const json = JSON.stringify({ apiUrl }, null, 2);
  fs.mkdirSync(path.dirname(userFile), { recursive: true });
  fs.writeFileSync(userFile, json);

  for (const file of sharedFiles) {
    try {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, json);
    } catch (error) {
      console.warn("Could not save the shared server address:", error.message);
    }
  }
}

// Node ignores the Windows certificate store by default, so a college using a
// locally issued HTTPS certificate would be rejected without this.
let trustedCertificates;
function requestOptions(url) {
  if (url.protocol !== "https:") return {};
  if (!trustedCertificates) {
    trustedCertificates = [...tls.rootCertificates];
    try {
      trustedCertificates.push(...tls.getCACertificates("system"));
    } catch (error) {
      console.warn("Could not read system certificates:", error.message);
    }
  }
  return { ca: trustedCertificates };
}

const clientFor = (url) => (url.protocol === "https:" ? https : http);

// Uses the same public endpoint the student login page calls.
function test(apiUrl) {
  return new Promise((resolve, reject) => {
    const url = new URL(`${apiUrl}/institute/public`);
    const request = clientFor(url).get(url, { ...requestOptions(url), timeout: 8000 }, (response) => {
      let body = "";
      response.setEncoding("utf8");
      response.on("data", (chunk) => {
        body += chunk;
        if (body.length > 5_000_000) request.destroy(new Error("Unexpected response"));
      });
      response.on("end", () => {
        try {
          if (response.statusCode !== 200) throw new Error();
          if (!Array.isArray(JSON.parse(body).data)) throw new Error();
          resolve();
        } catch {
          reject(new Error("Something answered at that address, but it is not the Language Lab server."));
        }
      });
    });
    request.on("timeout", () => request.destroy(new Error("timeout")));
    request.on("error", (error) => {
      const certificateProblem = /CERT|SELF_SIGNED|ALTNAME|UNABLE_TO/.test(error.code || "");
      reject(
        new Error(
          certificateProblem
            ? "The server's HTTPS certificate is not trusted on this PC."
            : "Could not reach the server. Check the address and the network connection.",
        ),
      );
    });
  });
}

module.exports = { load, save, test, normalizeAddress, clientFor, requestOptions };
