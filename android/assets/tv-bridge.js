"use strict";
// Fire TV glue for Auri: character level, a speechSynthesis built on Android's TextToSpeech (via window.AuriTTS),
// and voice on by default. Loaded before avatar-voice.js, which looks for window.speechSynthesis.
(function () {
  const level = localStorage.getItem("auri.level");
  document.documentElement.dataset.avatarVoice = level === null ? "4" : level;   // 4 = psychopathic
  if (localStorage.getItem("aura.speech") === null) localStorage.setItem("aura.speech", JSON.stringify({ on: true, engine: "browser", voice: "auto", volume: 1 }));
  if (!window.AuriTTS) return;
  const pending = new Map();
  let nextId = 1, busy = 0;
  function SpeechSynthesisUtterance(text) { this.text = String(text || ""); this.rate = 1; this.pitch = 1; this.volume = 1; this.lang = "en-US"; this.voice = null; }
  const voices = [{ name: "Android TTS", lang: "en-US", default: true, localService: true, voiceURI: "android" }];
  window.SpeechSynthesisUtterance = SpeechSynthesisUtterance;
  window.speechSynthesis = {
    getVoices: () => voices,
    speak(u) { const id = nextId++; pending.set(id, u); busy++; AuriTTS.speak(id, u.text, u.rate, u.pitch, u.volume); },
    cancel() { AuriTTS.stop(); pending.forEach((u) => u.onerror && u.onerror({ error: "canceled" })); pending.clear(); busy = 0; },
    get speaking() { return busy > 0; }, get pending() { return false; }, paused: false, pause() {}, resume() {}, onvoiceschanged: null,
    addEventListener() {}, removeEventListener() {}
  };
  window.__tts = (ev, id) => {
    const u = pending.get(id);
    if (!u) return;
    if (ev === "start") u.onstart && u.onstart({});
    else { pending.delete(id); busy = Math.max(0, busy - 1); (ev === "end" ? u.onend : u.onerror) && (ev === "end" ? u.onend({}) : u.onerror({ error: ev })); }
  };
})();
