"use strict";
const { contextBridge, ipcRenderer } = require("electron");

// The page gets ONE function, claim(), that hands the API to the first caller only. Auri's own script (a module that
// runs before any downloaded gag) claims it and keeps it in a closure; code that arrives later gets null.
// This is a second line of defense: the main process also checks that IPC comes from our own page, blocks all
// network except our local server, and asks the user before any new gag script runs (see main.js, docs/SECURITY.md).
const invoke = (ch) => (...a) => ipcRenderer.invoke(ch, ...a);
const on = (ch) => (cb) => ipcRenderer.on(ch, (_e, ...a) => cb(...a));
const api = {
  send: invoke("chat:send"), reset: invoke("chat:reset"), login: invoke("login:start"), loginStatus: invoke("login:status"),
  contentGet: invoke("content:get"), contentSet: invoke("content:set"), contentSetAuto: invoke("content:setAuto"),
  autostartGet: invoke("autostart:get"), autostartSet: invoke("autostart:set"),
  hotkeyGet: invoke("hotkey:get"), hotkeySet: invoke("hotkey:set"),
  displaysGet: invoke("displays:get"), displaysSet: invoke("displays:set"), langSet: invoke("lang:set"),
  sttStatus: invoke("stt:status"), sttInstall: invoke("stt:install"), sttMic: invoke("stt:mic"), sttTranscribe: invoke("stt:transcribe"),
  setHit: (hit) => ipcRenderer.send("ui:hit", Boolean(hit)),
  onFocus: on("desktop:focus"), onContentUpdated: on("content:updated"), onToggle: on("ui:toggle"),
  onCorner: on("ui:corner"), onSettings: on("ui:settings"), onSttProgress: on("stt:progress")
};
let claimed = false;
contextBridge.exposeInMainWorld("auri", { claim() { if (claimed) return null; claimed = true; return api; } });
