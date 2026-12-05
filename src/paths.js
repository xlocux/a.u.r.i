"use strict";
const path = require("node:path");
const os = require("node:os");

// Lazy so tests can set AURI_DATA before first use.
function dataDir() {
  return process.env.AURI_DATA || path.join(process.env.APPDATA || path.join(os.homedir(), "AppData", "Roaming"), "auri");
}
module.exports = { dataDir };
