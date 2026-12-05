"use strict";
// UI strings. English is the default; Italian is selectable in Settings > General > Language.
// Add a language: add a block here, an <option> in index.html, a block in src/i18n.js (tray/chat), and quotes.<lang>.json in auri-content.
(function initI18n() {
  const D = {
    en: {
      "chat.ph": "Message Auri…", "chat.drag": "⠿ drag to move · corner to resize", "chat.title": "Chat", "set.title": "Settings", "set.heading": "Auri settings", "set.close": "Close (Esc)",
      "login.btn": "Log in to DeepSeek",
      "mic.title": "Talk to Auri (voice conversation)", "mic.head": "Voice conversation", "mic.note": "Talk to Auri hands-free: speech is recognized on this PC (whisper.cpp, one-time download) and she answers aloud. The microphone is used only while the 🎙 button is on.",
      "mic.install": "Download", "mic.installed": "installed", "mic.ready": "Ready.", "mic.downloading": "Downloading", "mic.need": "Download a speech model first (Settings > Voice).", "mic.denied": "Microphone unavailable.", "mic.on": "Listening… just talk.", "mic.off": "Voice conversation off.",
      "tab.general": "General", "tab.voice": "Voice", "tab.content": "Content", "tab.keys": "Shortcuts & actions",
      "g.char": "Character", "lvl.0": "Silent", "lvl.1": "Quiet", "lvl.2": "Balanced", "lvl.3": "Chatty", "lvl.4": "Psychopathic",
      "g.pos": "Screen position", "c.tl": "Top left", "c.tr": "Top right", "c.bl": "Bottom left", "c.br": "Bottom right",
      "g.mon": "Monitor", "g.monNote": "Auri lives on one monitor at a time: pick the one you work on.",
      "g.beh": "Behavior", "g.autostart": "Start with Windows", "g.autostartDev": "(from source: starts this project with Electron)",
      "g.react": "Comment on the programs I use", "g.lang": "Language",
      "ct.title": "Gags & phrases repo", "ct.note": "Auri downloads gags and phrases from here at startup and every 6 hours. Fork <b>xlocux/auri-content</b> to customize them.",
      "ct.ph": "user/repo  or  gitlab:group/repo", "ct.ref": "tag or commit", "ct.save": "Save and update now", "ct.downloading": "Downloading…",
      "ct.warn": "Gags are scripts that run inside Auri (no network, no file access, and you approve every new or changed script). Still, only use repos you trust, ideally pinned to a tag or commit.",
      "ct.auto": "Auto-approve gag updates from the official repo (off = ask every time)",
      "k.hot": "Global shortcut", "k.hotPh": "Control+Alt+A", "k.hotBtn": "Set", "k.hotNote": "Opens the chat from any program. Format: Control+Alt+A, Shift+F9…",
      "k.usage": "How to use Auri",
      "k.r1a": "Global shortcut", "k.r1b": "opens the chat",
      "k.r2a": "Double-click Auri", "k.r2b": "plays a gag right away",
      "k.r3a": "Click Auri repeatedly", "k.r3b": "the 4th click in a row throws a tantrum",
      "k.r4a": "Drag Auri", "k.r4b": "she fights back (elastic, slippery, heavy, bites)",
      "k.r5a": "Tray icon", "k.r5b": "chat, settings, move Auri, DeepSeek login, new conversation, quit",
      "k.r6a": "Esc", "k.r6b": "closes this window",
      "k.r7a": "Ctrl+Alt+Shift+Q", "k.r7b": "quits Auri",
      "k.r8a": "🎙 button", "k.r8b": "voice conversation: just talk, she answers aloud",
      "k.fn": "Actions", "k.reset": "New conversation", "k.login": "Log in to DeepSeek", "k.run": "Play gag", "k.rand": "Random",
      "m.loginOpen": "Opening the browser: log in to DeepSeek and I'll take it from there.",
      "m.hotOk": "Done.", "m.hotBad": "Invalid shortcut, or already used by another program.",
      "m.hotNone": "No shortcut is active: the default one is taken by another program, pick another.",
      "m.reset": "Conversation cleared.",
      "hello": "Hi, I'm Auri.", "quips": ["Hey, I'm here.", "Want to chat?", "Ask me anything."]
    },
    it: {
      "chat.ph": "Scrivi ad Auri…", "chat.drag": "⠿ trascina per spostare · angolo per ridimensionare", "chat.title": "Chat", "set.title": "Impostazioni", "set.heading": "Impostazioni di Auri", "set.close": "Chiudi (Esc)",
      "login.btn": "Login DeepSeek",
      "mic.title": "Parla con Auri (conversazione vocale)", "mic.head": "Conversazione vocale", "mic.note": "Parla con Auri a mani libere: il parlato viene riconosciuto su questo PC (whisper.cpp, download una tantum) e lei risponde a voce. Il microfono è attivo solo mentre il pulsante 🎙 è acceso.",
      "mic.install": "Scarica", "mic.installed": "installato", "mic.ready": "Pronto.", "mic.downloading": "Scarico", "mic.need": "Scarica prima un modello vocale (Impostazioni > Voce).", "mic.denied": "Microfono non disponibile.", "mic.on": "Ti ascolto… parla pure.", "mic.off": "Conversazione vocale spenta.",
      "tab.general": "Generale", "tab.voice": "Voce", "tab.content": "Contenuti", "tab.keys": "Scorciatoie e funzioni",
      "g.char": "Carattere", "lvl.0": "Silenziosa", "lvl.1": "Tranquilla", "lvl.2": "Equilibrata", "lvl.3": "Chiacchierona", "lvl.4": "Psicopatica",
      "g.pos": "Posizione sullo schermo", "c.tl": "In alto a sinistra", "c.tr": "In alto a destra", "c.bl": "In basso a sinistra", "c.br": "In basso a destra",
      "g.mon": "Monitor", "g.monNote": "Auri sta su un monitor alla volta: scegli quello su cui lavori.",
      "g.beh": "Comportamento", "g.autostart": "Avvia con Windows", "g.autostartDev": "(da sorgente: avvia questo progetto con Electron)",
      "g.react": "Commenta i programmi che uso", "g.lang": "Lingua",
      "ct.title": "Repo di gag e frasi", "ct.note": "Auri scarica gag e frasi da qui all'avvio e ogni 6 ore. Fai il fork di <b>xlocux/auri-content</b> per personalizzarle.",
      "ct.ph": "utente/repo  o  gitlab:gruppo/repo", "ct.ref": "tag o commit", "ct.save": "Salva e aggiorna ora", "ct.downloading": "Scarico…",
      "ct.warn": "Le gag sono script eseguiti in Auri (niente rete, niente accesso ai file, e approvi ogni script nuovo o modificato). Usa comunque solo repo di cui ti fidi, meglio con un tag o commit fisso.",
      "ct.auto": "Approva in automatico gli aggiornamenti delle gag dal repo ufficiale (spento = chiede ogni volta)",
      "k.hot": "Scorciatoia globale", "k.hotPh": "Control+Alt+A", "k.hotBtn": "Imposta", "k.hotNote": "Apre la chat da qualsiasi programma. Formato: Control+Alt+A, Shift+F9…",
      "k.usage": "Come si usa Auri",
      "k.r1a": "Scorciatoia globale", "k.r1b": "apre la chat",
      "k.r2a": "Doppio click su Auri", "k.r2b": "lancia una gag subito",
      "k.r3a": "Click ripetuti su Auri", "k.r3b": "al quarto di fila fa una scenata",
      "k.r4a": "Trascina Auri", "k.r4b": "si ribella (elastico, scivolosa, pesante, morde)",
      "k.r5a": "Icona nella tray", "k.r5b": "chat, impostazioni, sposta Auri, login DeepSeek, nuova conversazione, esci",
      "k.r6a": "Esc", "k.r6b": "chiude questa finestra",
      "k.r7a": "Ctrl+Alt+Shift+Q", "k.r7b": "chiude Auri",
      "k.r8a": "Pulsante 🎙", "k.r8b": "conversazione vocale: parla, lei risponde a voce",
      "k.fn": "Funzioni", "k.reset": "Nuova conversazione", "k.login": "Login DeepSeek", "k.run": "Lancia gag", "k.rand": "A caso",
      "m.loginOpen": "Apro il browser: accedi a DeepSeek, il resto lo faccio io.",
      "m.hotOk": "Fatto.", "m.hotBad": "Scorciatoia non valida o già in uso.",
      "m.hotNone": "Nessuna scorciatoia attiva: quella predefinita è occupata da un altro programma, scegline una.",
      "m.reset": "Conversazione azzerata.",
      "hello": "Ciao, sono Auri.", "quips": ["Ehi, sono qui.", "Vuoi fare due chiacchiere?", "Chiedimi pure qualcosa."]
    }
  };

  const lang = () => (localStorage.getItem("auri.lang") === "it" ? "it" : "en");
  const t = (key) => (D[lang()] && D[lang()][key]) ?? D.en[key] ?? key;

  function apply() {
    document.documentElement.lang = lang();
    for (const el of document.querySelectorAll("[data-i18n]")) el.textContent = t(el.dataset.i18n);
    for (const el of document.querySelectorAll("[data-i18n-html]")) el.innerHTML = t(el.dataset.i18nHtml); // our own strings only
    for (const el of document.querySelectorAll("[data-i18n-ph]")) el.placeholder = t(el.dataset.i18nPh);
    for (const el of document.querySelectorAll("[data-i18n-title]")) el.title = t(el.dataset.i18nTitle);
  }

  function set(next) {
    localStorage.setItem("auri.lang", next === "it" ? "it" : "en");
    window.dispatchEvent(new CustomEvent("auri:lang")); // app.js tells the main process (tray menu language)
    setTimeout(() => location.reload(), 150); // phrases and gags are loaded per language at startup
  }

  window.AuriI18n = { t, lang, apply, set };
  document.addEventListener("DOMContentLoaded", apply);
})();
