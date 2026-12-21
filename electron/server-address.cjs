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

const INVALID = "Invalid address. Example: 192.168.1.10 or lab.college.com";

// The API addresses to try for what was typed, in order:
//   https://lab.college.com -> https://lab.college.com/api
//   http://192.168.1.10     -> port 5000 (the backend's own), then port 80
//   any address with a port -> exactly that port
function candidateUrls(input) {
  const text = String(input || "").trim().replace(/\/+$/, "");
  const match = /^(https?):\/\/(.+)$/i.exec(text);
  if (!match) throw new Error("Enter the server IP address or domain.");

  let url;
  try {
    url = new URL(text);
  } catch {
    throw new Error(INVALID);
  }
  if (url.username || url.password || url.search || url.hash) throw new Error(INVALID);

  const toApiUrl = () => `${url.origin}${url.pathname === "/" ? "/api" : url.pathname}`;
  const urls = [toApiUrl()];
  const hasPort = /^[^/]*:\d+(\/|$)/.test(match[2]);
  if (url.protocol === "http:" && !hasPort) {
    url.port = DEFAULT_BACKEND_PORT;
    urls.unshift(toApiUrl());
  }
  return urls;
}

// Resolves with the API address that answered.
async function find(input) {
  const urls = candidateUrls(input);
  const results = await Promise.allSettled(urls.map(test));
  const working = results.findIndex((result) => result.status === "fulfilled");
  if (working !== -1) return urls[working];
  // Prefer the reason from a server that answered over "not available".
  const reasons = results.map((result) => result.reason);
  throw reasons.find((reason) => reason.answered) || reasons[0];
}

function load() {
  for (const file of configFiles()) {
    try {
      const { apiUrl } = JSON.parse(fs.readFileSync(file, "utf8"));
      if (/^https?:$/.test(new URL(apiUrl).protocol)) return apiUrl;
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

const failure = (message, answered) => Object.assign(new Error(message), { answered });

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
        const { statusCode, headers } = response;
        if (url.protocol === "http:" && statusCode >= 300 && statusCode < 400 && /^https:/i.test(headers.location)) {
          reject(failure("This server uses HTTPS. Select HTTPS and try again.", true));
          return;
        }
        try {
          if (statusCode !== 200) throw new Error();
          if (!Array.isArray(JSON.parse(body).data)) throw new Error();
          resolve();
        } catch {
          reject(failure("No Uttirna AI Server found at this address.", true));
        }
      });
    });
    request.on("timeout", () => request.destroy(new Error("timeout")));
    request.on("error", (error) => {
      const code = error.code || "";
      if (/CERT|SELF_SIGNED|ALTNAME|UNABLE_TO/.test(code)) {
        reject(failure("Uttirna AI Server's security certificate is not trusted on this PC.", true));
      } else if (/SSL_WRONG_VERSION|SSL_PACKET_LENGTH|EPROTO/.test(code)) {
        reject(failure("This server does not use HTTPS. Select HTTP and try again.", true));
      } else {
        reject(failure("Uttirna AI Server is not available. Check the address and network.", false));
      }
    });
  });
}

module.exports = { load, save, test, find, clientFor, requestOptions };
