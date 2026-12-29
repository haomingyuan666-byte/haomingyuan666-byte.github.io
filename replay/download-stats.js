"use strict";

(() => {
  if (navigator.globalPrivacyControl || navigator.doNotTrack === "1" || !crypto.randomUUID) return;
  const endpoint = "https://replaylab-accounts-prod.haomingyuan666.workers.dev/v1/download-events";
  const send = (kind, id) => void fetch(endpoint, {
    method: "POST", credentials: "omit", keepalive: true,
    headers: {"Content-Type": "application/json"}, body: JSON.stringify({kind, id}),
  }).catch(() => {});
  const date = new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10);
  const key = "replaylab-download-visitor";
  let id = crypto.randomUUID();
  try {
    const previous = JSON.parse(localStorage.getItem(key));
    if (previous?.date === date && /^[a-f0-9-]{36}$/.test(previous.id)) id = previous.id;
    else localStorage.setItem(key, JSON.stringify({date, id}));
  } catch {}
  send("visit", id);
  for (const link of document.querySelectorAll("[data-download-kind]")) {
    const track = () => send(link.dataset.downloadKind, crypto.randomUUID());
    link.addEventListener("click", track);
    link.addEventListener("auxclick", event => { if (event.button === 1) track(); });
  }
})();
