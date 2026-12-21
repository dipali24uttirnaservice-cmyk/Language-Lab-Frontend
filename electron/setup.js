"use strict";

const RETRY_EVERY_MS = 5000;

const byId = (id) => document.getElementById(id);
const offline = byId("offline");
const form = byId("form");
const scheme = byId("scheme");
const address = byId("address");
const save = byId("save");
const message = byId("message");
const status = byId("status");

let retryTimer = null;

// A full link typed or pasted in the box ("https://lab.college.com") moves its
// first part to the drop-down.
function splitScheme() {
  const match = /^\s*(https?):\/\/(.*)$/i.exec(address.value);
  if (!match) return;
  scheme.value = match[1].toLowerCase();
  address.value = match[2];
}

// On success the main process opens the app and closes this window.
async function retry() {
  clearTimeout(retryTimer);
  byId("retry").disabled = true;
  status.textContent = "Connecting…";
  const ok = await window.setup.retry();
  if (ok || offline.hidden) return;

  byId("retry").disabled = false;
  status.textContent = "Reconnecting automatically…";
  clearTimeout(retryTimer);
  retryTimer = setTimeout(retry, RETRY_EVERY_MS);
}

async function show() {
  const state = await window.setup.getState();
  const isOffline = location.hash === "#offline";

  clearTimeout(retryTimer);
  offline.hidden = !isOffline;
  form.hidden = isOffline;
  byId("cancel").hidden = !state.canCancel;
  message.textContent = "";

  if (isOffline) {
    byId("current").textContent = new URL(state.address).host;
    retry();
  } else {
    address.value = (state.address || "").replace(/\/api$/, "");
    splitScheme();
    address.focus();
    address.select();
  }
}

byId("retry").addEventListener("click", retry);
byId("change").addEventListener("click", () => {
  location.hash = "change";
});
byId("cancel").addEventListener("click", () => window.close());

address.addEventListener("input", splitScheme);

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  save.disabled = true;
  save.textContent = "Connecting…";
  message.textContent = "";

  const result = await window.setup.saveAddress(address.value.trim() && `${scheme.value}://${address.value.trim()}`);
  if (!result.ok) {
    message.textContent = result.message;
    save.disabled = false;
    save.textContent = "Connect";
  }
});

window.addEventListener("hashchange", show);
show();
