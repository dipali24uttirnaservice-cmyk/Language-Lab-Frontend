"use strict";

// Used by the server address window only; the student pages get no preload.
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("setup", {
  getState: () => ipcRenderer.invoke("setup:get-state"),
  retry: () => ipcRenderer.invoke("setup:retry"),
  saveAddress: (address) => ipcRenderer.invoke("setup:save-address", address),
});
