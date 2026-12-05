"use strict";
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("auri", {
  send: (prompt) => ipcRenderer.invoke("chat:send", prompt),
  reset: () => ipcRenderer.invoke("chat:reset"),
  login: () => ipcRenderer.invoke("login:start"),
  loginStatus: () => ipcRenderer.invoke("login:status"),
  contentGet: () => ipcRenderer.invoke("content:get"),
  contentSet: (repo, ref) => ipcRenderer.invoke("content:set", repo, ref),
  autostartGet: () => ipcRenderer.invoke("autostart:get"),
  autostartSet: (on) => ipcRenderer.invoke("autostart:set", on),
  hotkeyGet: () => ipcRenderer.invoke("hotkey:get"),
  hotkeySet: (acc) => ipcRenderer.invoke("hotkey:set", acc),
  onSettings: (cb) => ipcRenderer.on("ui:settings", cb),
  displaysGet: () => ipcRenderer.invoke("displays:get"),
  displaysSet: (id) => ipcRenderer.invoke("displays:set", id),
  setHit: (on) => ipcRenderer.send("ui:hit", on),
  onFocus: (cb) => ipcRenderer.on("desktop:focus", (_e, f) => cb(f)),
  onContentUpdated: (cb) => ipcRenderer.on("content:updated", cb),
  onToggle: (cb) => ipcRenderer.on("ui:toggle", cb),
  onCorner: (cb) => ipcRenderer.on("ui:corner", (_e, c) => cb(c))
});
