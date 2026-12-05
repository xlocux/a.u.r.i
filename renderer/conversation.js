// Hands-free voice conversation: mic → local whisper (main process) → chat → Auri answers aloud.
// Half-duplex: the mic is ignored while she speaks, so she never hears herself. The microphone permission exists only
// while this is on (main.js: micArmed) and only for our own page.
const RATE = 16000, FRAME = 4096;
const START_RMS = 0.02, END_RMS = 0.012, END_SILENCE_MS = 900, MIN_MS = 400, MAX_MS = 30000, TAIL_MS = 700;

export function createConversation({ bridge, onText, setState }) {
  let ctx, stream, node, on = false, mutedUntil = 0;
  let pre = [], buf = [], speaking = false, lastVoice = 0, startedAt = 0;

  const speakingNow = () => Boolean(window.AuraSpeech?.isBusy?.()) || speechSynthesis.speaking;
  const rms = (a) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * a[i]; return Math.sqrt(s / a.length); };

  function pcm16(chunks) {
    const n = chunks.reduce((s, c) => s + c.length, 0), out = new Int16Array(n);
    let o = 0;
    for (const c of chunks) for (let i = 0; i < c.length; i++) out[o++] = Math.max(-1, Math.min(1, c[i])) * 32767;
    return new Uint8Array(out.buffer);
  }

  async function flush() {
    const chunks = buf; buf = []; speaking = false;
    if (!chunks.length || Date.now() - startedAt < MIN_MS) return;
    setState("think");
    const r = await bridge.sttTranscribe(pcm16(chunks));
    if (on) setState("listen");
    if (r.ok && r.text) onText(r.text);
  }

  function onAudio(e) {
    const a = new Float32Array(e.inputBuffer.getChannelData(0)); // copy: the browser reuses the buffer
    const now = Date.now();
    if (speakingNow() || now < mutedUntil) { // she is talking, or the echo of it is still fading
      mutedUntil = Math.max(mutedUntil, now + (speakingNow() ? TAIL_MS : 0)); pre = []; buf = []; speaking = false; return;
    }
    const level = rms(a);
    if (!speaking) {
      pre.push(a); if (pre.length > 3) pre.shift();
      if (level > START_RMS) { speaking = true; startedAt = now; lastVoice = now; buf = [...pre]; pre = []; setState("hear"); }
      return;
    }
    buf.push(a);
    if (level > END_RMS) lastVoice = now;
    if (now - lastVoice > END_SILENCE_MS || now - startedAt > MAX_MS) flush();
  }

  async function start() {
    if (on) return true;
    await bridge.sttMic(true);
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, channelCount: 1 } });
    } catch { await bridge.sttMic(false); return false; }
    ctx = new AudioContext({ sampleRate: RATE });
    node = ctx.createScriptProcessor(FRAME, 1, 1);
    node.onaudioprocess = onAudio;
    const src = ctx.createMediaStreamSource(stream);
    const mute = ctx.createGain(); mute.gain.value = 0; // the processor must be connected to run, but must not be heard
    src.connect(node); node.connect(mute); mute.connect(ctx.destination);
    on = true; setState("listen");
    return true;
  }

  async function stop() {
    on = false; speaking = false; buf = []; pre = [];
    node?.disconnect(); stream?.getTracks().forEach((t) => t.stop()); await ctx?.close().catch(() => {});
    node = stream = ctx = null;
    await bridge.sttMic(false);
    setState("off");
  }

  return { start, stop, isOn: () => on, mute: (ms) => { mutedUntil = Date.now() + ms; } };
}
