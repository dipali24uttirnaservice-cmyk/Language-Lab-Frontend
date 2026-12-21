"use strict";

// Used by the server address window only; the student pages get no preload.
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("setup", {
  getAddress: () => ipcRenderer.invoke("setup:get-address"),
  saveAddress: (address) => ipcRenderer.invoke("setup:save-address", address),
});
