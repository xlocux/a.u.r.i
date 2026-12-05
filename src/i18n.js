"use strict";
// Strings of the main process (tray menu, native dialogs, chat errors). The window has its own table in renderer/i18n.js.
// English is the default; the window tells us the language (settings.lang).
const { store } = require("./settings");

const M = {
  en: {
    "tray.chat": "Chat", "tray.settings": "Settings", "tray.showhide": "Show / hide Auri", "tray.move": "Move Auri",
    "tray.br": "Bottom right", "tray.bl": "Bottom left", "tray.tr": "Top right", "tray.tl": "Top left",
    "tray.monitor": "Monitor", "tray.login": "Log in to DeepSeek", "tray.newconv": "New conversation",
    "tray.autostart": "Start with Windows", "tray.quit": "Quit",
    "mon.label": "Monitor {n} ({w}×{h})", "mon.primary": " – primary",
    "chat.notConnected": "Not connected to DeepSeek: log in first.",
    "approve.title": "Approve gag scripts?", "approve.msg": "New or changed gag scripts from {repo} ({ref})",
    "approve.detail": "{list}\n\nGag scripts run inside Auri's window. They cannot use the network or touch your files, but they control what Auri shows and does on your screen. Approve only code you trust.",
    "stt.title": "Download the voice-recognition engine?", "stt.msg": "Auri will download whisper.cpp (official release) and a speech model (about {mb} MB), checked against a fixed checksum. Speech is recognized on this PC; audio is never sent anywhere.", "stt.yes": "Download", "stt.no": "Cancel",
    "approve.new": "new", "approve.changed": "changed",
    "approve.review": "Review on website", "approve.yes": "Approve and apply", "approve.no": "Not now",
    "repo.title": "Change the content repo?", "repo.msg": "Auri will download gags and phrases from {repo} ({ref}).",
    "repo.detail": "Gag scripts still need your approval before they run.", "repo.yes": "Change", "repo.no": "Cancel",
    "repo.cancelled": "Cancelled."
  },
  it: {
    "tray.chat": "Chat", "tray.settings": "Impostazioni", "tray.showhide": "Mostra / nascondi Auri", "tray.move": "Sposta Auri",
    "tray.br": "In basso a destra", "tray.bl": "In basso a sinistra", "tray.tr": "In alto a destra", "tray.tl": "In alto a sinistra",
    "tray.monitor": "Monitor", "tray.login": "Login DeepSeek", "tray.newconv": "Nuova conversazione",
    "tray.autostart": "Avvia con Windows", "tray.quit": "Esci",
    "mon.label": "Monitor {n} ({w}×{h})", "mon.primary": " – principale",
    "chat.notConnected": "Non sei collegata a DeepSeek: fai prima il login.",
    "approve.title": "Approvare le gag?", "approve.msg": "Gag nuove o modificate da {repo} ({ref})",
    "approve.detail": "{list}\n\nLe gag sono script eseguiti nella finestra di Auri. Non possono usare la rete né toccare i tuoi file, ma controllano ciò che Auri mostra e fa sullo schermo. Approva solo codice di cui ti fidi.",
    "stt.title": "Scaricare il motore di riconoscimento vocale?", "stt.msg": "Auri scaricherà whisper.cpp (release ufficiale) e un modello vocale (circa {mb} MB), verificati con un checksum fisso. Il parlato viene riconosciuto su questo PC; l'audio non viene mai inviato altrove.", "stt.yes": "Scarica", "stt.no": "Annulla",
    "approve.new": "nuova", "approve.changed": "modificata",
    "approve.review": "Controlla sul sito", "approve.yes": "Approva e applica", "approve.no": "Non ora",
    "repo.title": "Cambiare il repo dei contenuti?", "repo.msg": "Auri scaricherà gag e frasi da {repo} ({ref}).",
    "repo.detail": "Le gag chiederanno comunque la tua approvazione prima di partire.", "repo.yes": "Cambia", "repo.no": "Annulla",
    "repo.cancelled": "Annullato."
  }
};

const lang = () => (store.getAiSettings().lang === "it" ? "it" : "en");

function t(key, vars = {}) {
  let s = M[lang()][key] ?? M.en[key] ?? key;
  for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, String(v));
  return s;
}

module.exports = { t, lang };
