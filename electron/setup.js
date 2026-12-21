"use strict";

const address = document.getElementById("address");
const button = document.getElementById("save");
const message = document.getElementById("message");

window.setup.getAddress().then((current) => {
  if (current) address.value = current;
});

document.getElementById("form").addEventListener("submit", async (event) => {
  event.preventDefault();
  button.disabled = true;
  button.textContent = "Connecting…";
  message.textContent = "";

  // On success the main process opens the app and closes this window.
  const result = await window.setup.saveAddress(address.value);
  if (!result.ok) {
    message.textContent = result.message;
    button.disabled = false;
    button.textContent = "Connect";
  }
});
