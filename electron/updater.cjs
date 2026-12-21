"use strict";

// Looks for a newer version in the college server's media folder, downloads it
// in the background and installs it when the app is closed.
const fs = require("fs");
const path = require("path");
const { dialog } = require("electron");
// Bundled from node_modules by scripts/build-desktop.mjs.
const { autoUpdater } = require("./vendor/electron-updater.cjs");
const { isGenuine } = require("./update-signature.cjs");

const UPDATE_PATH = "/api/media/desktop-updates";
const PUBLIC_KEY = fs.readFileSync(path.join(__dirname, "update-public-key.txt"), "utf8");

// `origin` is the local gateway, which forwards to the college server in use.
// `canOfferRestart` says whether a restart now would interrupt the student.
function createUpdater({ origin, getWindow, canOfferRestart }) {
  let checking = false;

  autoUpdater.logger = console;
  // Nothing is downloaded until the signature has been checked.
  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.setFeedURL({
    provider: "generic",
    url: origin + UPDATE_PATH,
    useMultipleRangeRequest: false,
  });
  // A missing folder or an unreachable server must never bother the student.
  autoUpdater.on("error", (error) => console.warn("Update:", error.message));

  async function offerRestart(version) {
    const window = getWindow();
    if (!window || !canOfferRestart()) return;
    const { response } = await dialog.showMessageBox(window, {
      type: "info",
      title: "Update ready",
      message: `Version ${version} is ready to install.`,
      detail: "Restart now, or it will be installed when you close the app.",
      buttons: ["Restart now", "Later"],
      defaultId: 0,
      cancelId: 1,
      noLink: true,
    });
    if (response === 0) autoUpdater.quitAndInstall(true, true);
  }

  async function check() {
    if (checking) return;
    checking = true;
    try {
      const result = await autoUpdater.checkForUpdates();
      if (!result?.isUpdateAvailable) return;
      if (!isGenuine(result.updateInfo, PUBLIC_KEY)) {
        console.warn("Update ignored: its signature is not valid.");
        return;
      }
      // Also checks the installer against the signed SHA-512.
      await autoUpdater.downloadUpdate();
      await offerRestart(result.updateInfo.version);
    } catch (error) {
      console.warn("Update check failed:", error.message);
    } finally {
      checking = false;
    }
  }

  return { check };
}

module.exports = { createUpdater };
