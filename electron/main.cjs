"use strict";

const path = require("path");
const { pathToFileURL } = require("url");
const { app, BrowserWindow, Menu, dialog, ipcMain, session, shell } = require("electron");
const serverAddress = require("./server-address.cjs");
const { startGateway } = require("./gateway.cjs");
const { startNextServer } = require("./next-server.cjs");

const APP_TITLE = "Uttirna DigiLabs Student";
const SETUP_PAGE = path.join(__dirname, "setup.html");
const NEXT_DIR = app.isPackaged
  ? path.join(process.resourcesPath, "student-ui")
  : path.join(__dirname, "..", ".next-desktop", "standalone");

let apiUrl = null;
let gateway = null;
let nextServer = null;
let mainWindow = null;
let setupWindow = null;

const isAppUrl = (url) => {
  try {
    return new URL(url).origin === gateway?.origin;
  } catch {
    return false;
  }
};

function openInBrowser(url) {
  if (/^https?:\/\//i.test(url)) shell.openExternal(url);
}

function fatal(message) {
  dialog.showErrorBox(APP_TITLE, `${message}\n\nPlease close the app and open it again.`);
  app.quit();
}

// The student pages need the microphone, full screen and nothing else.
function configurePermissions() {
  const allowed = (permission, origin, wantsVideo) =>
    isAppUrl(origin) &&
    (permission === "fullscreen" ||
      permission === "clipboard-sanitized-write" ||
      (permission === "media" && !wantsVideo));

  session.defaultSession.setPermissionRequestHandler((contents, permission, callback, details) => {
    const wantsVideo = Boolean(details.mediaTypes?.includes("video"));
    callback(allowed(permission, details.requestingUrl, wantsVideo));
  });
  session.defaultSession.setPermissionCheckHandler((contents, permission, origin, details) =>
    allowed(permission, origin, details.mediaType === "video"),
  );
}

// Links that open a new tab on the website: files from the college server open
// in a window of their own, anything else opens in the default browser.
function configureLinks(contents) {
  contents.setWindowOpenHandler(({ url }) => {
    if (isAppUrl(url) || url.startsWith(`blob:${gateway?.origin}`)) {
      return {
        action: "allow",
        overrideBrowserWindowOptions: {
          title: APP_TITLE,
          autoHideMenuBar: true,
          // plugins: Chromium's built-in PDF viewer
          webPreferences: { plugins: true, sandbox: true, contextIsolation: true, nodeIntegration: false },
        },
      };
    }
    openInBrowser(url);
    return { action: "deny" };
  });

  contents.on("will-navigate", (event) => {
    if (event.url === pathToFileURL(SETUP_PAGE).href || isAppUrl(event.url)) return;
    event.preventDefault();
    openInBrowser(event.url);
  });
}

// A Word/Excel file downloads instead of displaying, which would leave its new
// window blank.
function configureDownloads() {
  session.defaultSession.on("will-download", (event, item, contents) => {
    const window = contents && BrowserWindow.fromWebContents(contents);
    if (!window || window === mainWindow || contents.getURL()) return;
    window.hide();
    item.once("done", () => {
      if (!window.isDestroyed()) window.close();
    });
  });
}

function createMainWindow() {
  mainWindow = new BrowserWindow({
    title: APP_TITLE,
    width: 1366,
    height: 768,
    minWidth: 1024,
    minHeight: 640,
    show: false,
    autoHideMenuBar: true,
    backgroundColor: "#f8fafc",
    webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false },
  });
  mainWindow.once("ready-to-show", () => {
    mainWindow.maximize();
    mainWindow.show();
  });
  mainWindow.on("closed", () => {
    mainWindow = null;
  });
  mainWindow.loadURL(`${gateway.origin}/student-login`);
}

function openSetup() {
  if (setupWindow) {
    setupWindow.focus();
    return;
  }
  setupWindow = new BrowserWindow({
    title: APP_TITLE,
    width: 520,
    height: 520,
    resizable: false,
    maximizable: false,
    fullscreenable: false,
    autoHideMenuBar: true,
    parent: mainWindow || undefined,
    modal: Boolean(mainWindow),
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  setupWindow.on("closed", () => {
    setupWindow = null;
  });
  setupWindow.loadFile(SETUP_PAGE);
}

function registerSetupHandlers() {
  const fromSetup = (event) => setupWindow && event.sender === setupWindow.webContents;

  ipcMain.handle("setup:get-address", (event) => (fromSetup(event) ? apiUrl : null));
  ipcMain.handle("setup:save-address", async (event, input) => {
    if (!fromSetup(event)) return { ok: false, message: "Not allowed." };
    try {
      const nextUrl = serverAddress.normalizeAddress(input);
      await serverAddress.test(nextUrl);
      serverAddress.save(nextUrl);

      const changed = nextUrl !== apiUrl;
      apiUrl = nextUrl;

      // A login from one college server means nothing to another.
      if (changed) await session.defaultSession.clearStorageData();
      if (!mainWindow) createMainWindow();
      else if (changed) mainWindow.loadURL(`${gateway.origin}/student-login`);

      setImmediate(() => setupWindow?.close());
      return { ok: true };
    } catch (error) {
      return { ok: false, message: error.message };
    }
  });
}

function createMenu() {
  Menu.setApplicationMenu(
    Menu.buildFromTemplate([
      {
        label: "App",
        submenu: [
          { label: "College Server Address…", click: openSetup },
          { type: "separator" },
          { role: "quit" },
        ],
      },
      { role: "editMenu" },
      {
        label: "View",
        submenu: [
          { role: "reload" },
          { type: "separator" },
          { role: "resetZoom" },
          { role: "zoomIn" },
          { role: "zoomOut" },
          { type: "separator" },
          { role: "togglefullscreen" },
          ...(app.isPackaged ? [] : [{ role: "toggleDevTools" }]),
        ],
      },
    ]),
  );
}

async function start() {
  apiUrl = serverAddress.load();
  registerSetupHandlers();
  configurePermissions();
  configureDownloads();
  createMenu();

  nextServer = await startNextServer(NEXT_DIR, () => fatal("The app stopped unexpectedly."));
  gateway = await startGateway({ nextPort: nextServer.port, getApiUrl: () => apiUrl });

  if (apiUrl) createMainWindow();
  else openSetup();
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.setAppUserModelId("in.uttirna.digilabs.student");
  app.on("web-contents-created", (event, contents) => configureLinks(contents));
  app.on("second-instance", () => {
    const window = mainWindow || setupWindow;
    if (!window) return;
    if (window.isMinimized()) window.restore();
    window.focus();
  });
  app.on("window-all-closed", () => app.quit());
  app.on("will-quit", () => {
    gateway?.close();
    nextServer?.stop();
  });
  app.whenReady().then(start).catch((error) => {
    console.error(error);
    fatal("The app could not start.");
  });
}
