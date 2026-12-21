"use strict";

// One local address (127.0.0.1) for the window to load:
//   /api/*           -> the college server
//   everything else  -> the bundled Next.js server
//
// This keeps the student pages unchanged: the server address can be set per
// PC, the backend needs no CORS setup, and because the page itself comes from
// 127.0.0.1 the microphone works without HTTPS on the LAN.
const http = require("http");
const { clientFor, requestOptions } = require("./server-address.cjs");

const PREFERRED_PORT = 47615;

// Only the student panel ships as a desktop app.
const NON_STUDENT_PATHS = [/^\/$/, /^\/login(\/|$)/, /^\/config(\/|$)/, /^\/institute-dashboard(\/|$)/];

const HOP_BY_HOP = [
  "connection",
  "keep-alive",
  "proxy-authenticate",
  "proxy-authorization",
  "proxy-connection",
  "te",
  "trailer",
  "transfer-encoding",
  "upgrade",
];

function withoutHeaders(headers, names) {
  const result = { ...headers };
  for (const name of names) delete result[name];
  return result;
}

function forward(req, res, url, options, { dropRequestHeaders = [], dropResponseHeaders = [] } = {}) {
  const upstream = clientFor(url).request(
    url,
    {
      ...options,
      method: req.method,
      headers: { ...withoutHeaders(req.headers, [...HOP_BY_HOP, ...dropRequestHeaders]), ...options.headers },
    },
    (upstreamResponse) => {
      res.writeHead(
        upstreamResponse.statusCode,
        withoutHeaders(upstreamResponse.headers, [...HOP_BY_HOP, ...dropResponseHeaders]),
      );
      upstreamResponse.on("error", () => res.destroy());
      upstreamResponse.pipe(res);
    },
  );

  // Dropping the connection (rather than sending a 502 page) makes the app
  // show the same "Connection Error" popup the website shows.
  upstream.on("error", () => res.destroy());
  res.on("close", () => upstream.destroy());
  req.pipe(upstream);
}

function listen(server, port) {
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, "127.0.0.1", () => {
      server.off("error", reject);
      resolve(server.address().port);
    });
  });
}

async function startGateway({ nextPort, getApiUrl }) {
  let port;

  const server = http.createServer((req, res) => {
    // Only answer to our own address, so no website can reach the college
    // server through this port.
    if (req.headers.host !== `127.0.0.1:${port}`) {
      res.writeHead(403).end();
      return;
    }

    const { pathname, search } = new URL(req.url, "http://127.0.0.1");

    if (pathname.startsWith("/api/")) {
      const apiUrl = getApiUrl();
      if (!apiUrl) {
        res.destroy();
        return;
      }
      const url = new URL(apiUrl + pathname.slice("/api".length) + search);
      forward(req, res, url, requestOptions(url), {
        // The website calls the backend cross-origin without cookies; match it.
        dropRequestHeaders: ["host", "cookie", "origin", "referer"],
        dropResponseHeaders: ["set-cookie"],
      });
      return;
    }

    if (NON_STUDENT_PATHS.some((pattern) => pattern.test(pathname))) {
      res.writeHead(307, { Location: "/student-login", "Cache-Control": "no-store" }).end();
      return;
    }

    forward(req, res, new URL(req.url, `http://127.0.0.1:${nextPort}`), {});
  });
  server.requestTimeout = 0; // large uploads on slow lab networks

  try {
    port = await listen(server, PREFERRED_PORT);
  } catch {
    port = await listen(server, 0);
  }

  return { origin: `http://127.0.0.1:${port}`, close: () => server.close() };
}

module.exports = { startGateway };
