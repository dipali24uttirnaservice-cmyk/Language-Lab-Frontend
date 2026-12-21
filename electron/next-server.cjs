"use strict";

// Runs the bundled Next.js standalone server in its own process.
const http = require("http");
const net = require("net");
const path = require("path");
const { utilityProcess } = require("electron");

const STARTUP_TIMEOUT_MS = 60_000;

function freePort() {
  return new Promise((resolve, reject) => {
    const probe = net.createServer();
    probe.once("error", reject);
    probe.listen(0, "127.0.0.1", () => {
      const { port } = probe.address();
      probe.close(() => resolve(port));
    });
  });
}

function responds(port) {
  return new Promise((resolve) => {
    const request = http.get({ host: "127.0.0.1", port, path: "/student-login", timeout: 5000 }, (response) => {
      response.resume();
      resolve(response.statusCode === 200);
    });
    request.on("timeout", () => request.destroy());
    request.on("error", () => resolve(false));
  });
}

async function startNextServer(serverDir, onUnexpectedExit) {
  const port = await freePort();
  const child = utilityProcess.fork(path.join(serverDir, "server.js"), [], {
    cwd: serverDir,
    serviceName: "Uttirna DigiLabs UI",
    stdio: "inherit",
    env: {
      ...process.env,
      NODE_ENV: "production",
      NEXT_TELEMETRY_DISABLED: "1",
      HOSTNAME: "127.0.0.1",
      PORT: String(port),
    },
  });

  let state = "starting";
  child.once("exit", () => {
    const wasRunning = state === "running";
    state = "exited";
    if (wasRunning) onUnexpectedExit();
  });

  const deadline = Date.now() + STARTUP_TIMEOUT_MS;
  while (!(await responds(port))) {
    if (state === "exited" || Date.now() > deadline) {
      child.kill();
      throw new Error("The app's internal server did not start.");
    }
    await new Promise((resolve) => setTimeout(resolve, 150));
  }
  state = "running";

  return {
    port,
    stop: () => {
      state = "stopping";
      child.kill();
    },
  };
}

module.exports = { startNextServer };
