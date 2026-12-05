"use strict";
// First, cheap line of defense for gag packs downloaded from a content repo. This is NOT a sandbox (a regex can always be
// dodged): the real barriers are enforced by the main process (no network from the page, CSP, navigation lock, bridge
// capability, user approval of code changes). The scan rejects the obvious: network, eval, dynamic import, storage, navigation,
// anything that touches Electron or Node. Pack authors get a clear message instead of a silent failure.
const sha256 = (text) => require("node:crypto").createHash("sha256").update(text).digest("hex");

const RULES = [
  [/\beval\b|\bnew\s+Function\b|\bFunction\s*\(|\bsetTimeout\s*\(\s*["'`]|\bsetInterval\s*\(\s*["'`]/, "runs strings as code (eval/Function/setTimeout string)"],
  [/\bimport\s*(\/\*[\s\S]*?\*\/\s*)*\(|\bimportScripts\b|\brequire\s*\(/, "loads other code (import()/importScripts/require)"],
  [/\bfetch\b|\bXMLHttpRequest\b|\bWebSocket\b|\bEventSource\b|\bsendBeacon\b|\bRTCPeerConnection\b|\bWebTransport\b/, "network access"],
  [/\bWorker\b|\bSharedWorker\b|\bserviceWorker\b|\bBroadcastChannel\b/, "workers / cross-context channels"],
  [/\bwindow\s*\.\s*auri\b|\bauri\s*\.|\bipcRenderer\b|\bAuriBridge\b|\bprocess\s*\.|\bchild_process\b|\bglobalThis\s*\.\s*(auri|process)\b/, "touches Auri's bridge, Electron or Node"],
  [/\blocalStorage\b|\bsessionStorage\b|\bindexedDB\b|\bdocument\s*\.\s*cookie\b|\bcaches\b|\bnavigator\s*\.\s*(clipboard|geolocation|mediaDevices|serviceWorker|credentials)\b/, "storage, cookies, clipboard or device access"],
  [/\blocation\b|\bwindow\s*\.\s*open\b|\bdocument\s*\.\s*write\b|\bhistory\s*\.\s*(push|replace)State\b|\b(?:window|self|globalThis)\s*\.\s*(?:top|parent|opener|frames)\b/, "navigation / escaping the page"],
  [/\bdocument\s*\.\s*(createElement\s*\(\s*["'`](script|iframe|object|embed|link|meta|base|form)|domain)\b|<\s*(script|iframe|object|embed|link|meta|base|form)\b/i, "injects script/iframe/object/form elements"],
  [/\bjavascript\s*:|\bdata\s*:\s*text\/html|\bon(error|load|click)\s*=/i, "inline script vectors"],
  [/\[\s*["'`](eval|fetch|Function|constructor|auri|localStorage)["'`]\s*\]|\bconstructor\s*\.\s*constructor\b|\b__proto__\b|\bReflect\s*\.\s*(get|apply|construct)\b|\bProxy\b/, "indirect access tricks (bracket/prototype/Reflect)"],
  [/\batob\b|\bfromCharCode\b|\\x[0-9a-fA-F]{2}|\\u[0-9a-fA-F]{4}/, "obfuscation (atob / charCode / escapes)"]
];

// Returns a list of human-readable problems; empty = passed.
function scanPack(source) {
  const text = String(source);
  const problems = RULES.filter(([re]) => re.test(text)).map(([, why]) => why);
  if (text.length > 400 * 1024) problems.push("file too large");
  return problems;
}

module.exports = { scanPack, sha256 };
