"use strict";
const fs = require("node:fs");
const path = require("node:path");
const { dataDir } = require("./paths");

// Same two methods the DeepSeek client expects from A.U.R.A's store. Plain JSON on disk.
// shortcut: token stored in clear text in %APPDATA%, move to Windows DPAPI (safeStorage) if shared machine.
const file = () => path.join(dataDir(), "settings.json");

function getAiSettings() {
  try { return JSON.parse(fs.readFileSync(file(), "utf8")); } catch { return {}; }
}

function saveAiSettings(settings) {
  fs.mkdirSync(dataDir(), { recursive: true });
  fs.writeFileSync(file(), JSON.stringify(settings, null, 2));
}

module.exports = { store: { getAiSettings, saveAiSettings } };
