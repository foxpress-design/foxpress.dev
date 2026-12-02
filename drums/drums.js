// The Drum machine: a port of the Spaceless techno groovebox (TechnoEngine.ts and TechnoPanel.tsx). iPhone app only.
// This file is ONE function called at once. The sound engine, the eight songs and their pure rules (window.DRUMS), then the page (#drums).
(() => {
  if (!native) return;

  // ---- Numbers to tune on the phone ----
  const START_VOL = 0.8;   // the Volume slider's first position (the page's own gain, after a song's level)
  const STOP_WHEN_HIDDEN = true;   // the app leaving the front (lock, home screen) stops the sound: iOS freezes the page and would leave a stuck note
  const SAVE_MS = 500;   // a change is written to storage this long after the last one
  const CONFIRM_MS = 3000;   // how long Replace? and Sure? wait for their second tap
  const TV_LEAD_MS = 0;   // shifts the TV picture against the sound: negative draws earlier, positive later
  const TV_PUSH_MS = 150;   // an edit reaches the TV at most this often (one trailing send, so the last change always lands)
  const TV_POLL = 5000;   // while playing, how often the page asks whether Screen Mirroring has just come on

  const VOICES = ["kick", "hihat", "bass", "lead"];
  const pat = s => Array.from({ length: 16 }, (_, i) => s[i] === "x");
  const NUM_KEYS = ["bpm", "masterVol", "swing", "kickDecay", "kickPitch", "hihatDecay", "hihatTone", "bassCutoff", "bassResonance", "bassDecay", "leadCutoff", "leadResonance", "leadDecay", "leadDetune"];
  const copyParams = p => Object.fromEntries(Object.entries(p).map(([k, v]) => [k, Array.isArray(v) ? [...v] : v]));

  // [key, label, min, max, step, unit]
  const KNOBS = {
    kick: [["kickPitch", "Pitch", 80, 250, 1, "Hz"], ["kickDecay", "Decay", 0.05, 0.5, 0.01, "s"]],
    hihat: [["hihatTone", "Tone", 3000, 12000, 100, "Hz"], ["hihatDecay", "Decay", 0.02, 0.2, 0.005, "s"]],
    bass: [["bassCutoff", "Cutoff", 80, 2000, 10, "Hz"], ["bassResonance", "Resonance", 0.5, 20, 0.5, ""], ["bassDecay", "Decay", 0.05, 0.5, 0.01, "s"]],
    lead: [["leadCutoff", "Cutoff", 200, 4000, 20, "Hz"], ["leadResonance", "Resonance", 0.5, 20, 0.5, ""], ["leadDecay", "Decay", 0.05, 0.6, 0.01, "s"], ["leadDetune", "Detune", 0, 20, 0.5, "Hz"]],
    all: [["bpm", "Tempo", 120, 160, 1, ""], ["swing", "Swing", 0, 1, 0.01, ""], ["masterVol", "Level", 0, 1, 0.01, ""]],
  };
  const KNOB_OF = Object.fromEntries(Object.values(KNOBS).flat().map(r => [r[0], r]));

  const DEFAULTS = {
    bpm: 130, masterVol: 0.7, swing: 0,
    kickPattern: pat("x...x...x...x..."), hihatPattern: pat("x.x.x.x.x.x.x.x."), bassPattern: pat("x..x..x...x.x..."), leadPattern: pat("x.......x......."),
    kickDecay: 0.15, kickPitch: 150, hihatDecay: 0.05, hihatTone: 7000, bassCutoff: 400, bassResonance: 5, bassDecay: 0.2, leadCutoff: 1200, leadResonance: 8, leadDecay: 0.3, leadDetune: 5,
  };

  // The eight factory songs, copied value for value from TechnoPanel.tsx; songPrint() proves it.
  const SONG_DATA = [   // name, then parts of [label, repeat, [14 numbers in NUM_KEYS order, then the kick, hat, bass and lead patterns]]
    ["ORBITAL", [
      ["INTRO", 16, [130, 0.7, 0, 0.15, 140, 0.05, 8000, 400, 5, 0.15, 1200, 8, 0.2, 3, "x...x...x...x...", "......x.......x.", "................", "................"]],
      ["BUILD", 16, [130, 0.7, 0, 0.15, 150, 0.05, 7000, 600, 5, 0.18, 1200, 8, 0.25, 4, "x...x...x...x...", "x.x.x.x.x.x.x.x.", "x..x..x.....x...", "................"]],
      ["PEAK", 32, [130, 0.7, 0, 0.15, 160, 0.05, 6500, 800, 6, 0.25, 1600, 8, 0.35, 8, "x...x...x...x...", "x.x.x.x.x.x.x.x.", "x..x..x...x.x...", "x.......x......."]],
      ["BREAK", 8, [130, 0.7, 0, 0.15, 120, 0.05, 5500, 300, 5, 0.3, 800, 8, 0.4, 12, "................", "x.x.x.x.x.x.x.x.", "x.....x.....x...", "x.......x......."]],
      ["DROP", 32, [130, 0.75, 0, 0.15, 170, 0.05, 7500, 900, 7, 0.22, 1800, 10, 0.35, 10, "x...x...x...x...", "x.x.x.xxx.x.x.xx", "x..x..x...x.x..x", "x.....x.x.....x."]],
    ]],
    ["ACID TRIP", [
      ["LOW", 16, [133, 0.7, 0.15, 0.15, 130, 0.06, 8000, 300, 12, 0.15, 800, 16, 0.2, 2, "x...x...x...x...", "x.x.x.x.x.x.x.x.", "x..x....x..x....", "................"]],
      ["RISE", 16, [133, 0.7, 0.15, 0.15, 145, 0.06, 6500, 600, 15, 0.2, 1200, 16, 0.25, 5, "x...x...x...x...", "x.x.x.x.x.x.xxx.", "x..x.x..x..x..x.", "......x........."]],
      ["SQUELCH", 32, [133, 0.7, 0.15, 0.15, 155, 0.06, 5500, 1000, 18, 0.28, 2000, 18, 0.35, 10, "x...x...x...x...", "x.x.x.x.x.x.xxx.", "x..x.x..x..x..x.", "x.x...x.x..x.x.."]],
      ["DIP", 8, [133, 0.65, 0.15, 0.2, 110, 0.06, 7000, 500, 10, 0.18, 1400, 14, 0.4, 15, "x.......x.......", "x.x.x.x.x.x.x.x.", "x.....x.....x...", "........x......."]],
      ["PEAK", 32, [133, 0.75, 0.15, 0.12, 165, 0.05, 5000, 1200, 18, 0.3, 2500, 16, 0.35, 12, "x...x...x...x...", "xxx.x.xxxxx.x.xx", "x.xx.x..x.xx..x.", "x.x...x.x..x.x.."]],
    ]],
    ["WAREHOUSE", [
      ["STOMP", 16, [140, 0.75, 0, 0.35, 200, 0.08, 5000, 300, 3, 0.15, 600, 5, 0.2, 3, "x..x..x.x..x..x.", "....x.......x...", "................", "................"]],
      ["GRIND", 16, [140, 0.75, 0, 0.35, 210, 0.08, 5500, 400, 4, 0.18, 600, 5, 0.2, 3, "x..x..x.x..x..x.", "x...x...x...x...", "xx......xx......", "................"]],
      ["ASSAULT", 32, [140, 0.8, 0, 0.3, 220, 0.06, 6000, 500, 5, 0.22, 800, 6, 0.3, 6, "x..x..x.x..x..x.", "x.x.x.x.x.x.x.x.", "xx....x.xx....x.", "....x.......x..."]],
      ["SPACE", 8, [140, 0.6, 0, 0.35, 100, 0.15, 4000, 200, 3, 0.35, 2000, 8, 0.5, 18, "................", "....x.......x...", "x...............", "........x......."]],
      ["CRUSH", 32, [140, 0.85, 0, 0.25, 240, 0.05, 7000, 700, 6, 0.2, 1000, 7, 0.25, 8, "x.x.x..xx.x.x..x", "xxxxxxxxxxxxxxxx", "xx.x..x.xx.x..x.", "x...x...x...x..."]],
    ]],
    ["MINIMAL", [
      ["PULSE", 16, [124, 0.7, 0.12, 0.25, 120, 0.03, 9000, 250, 8, 0.12, 800, 12, 0.2, 2, "x.......x.......", "................", "................", "................"]],
      ["TICK", 16, [124, 0.7, 0.12, 0.25, 125, 0.03, 10000, 250, 8, 0.12, 800, 12, 0.2, 2, "x.......x.......", "..x...x...x...x.", "................", "................"]],
      ["GROOVE", 32, [124, 0.7, 0.12, 0.25, 130, 0.03, 9500, 300, 8, 0.18, 800, 12, 0.2, 3, "x.......x.......", "..x...x...x...x.", "x......x....x...", "................"]],
      ["SHIFT", 16, [124, 0.7, 0.12, 0.25, 135, 0.03, 8500, 350, 8, 0.2, 800, 12, 0.25, 4, "x.......x.....x.", "..x...x...x...x.", "...x....x......x", "................"]],
      ["FLOAT", 32, [124, 0.7, 0.12, 0.25, 125, 0.03, 9000, 300, 8, 0.15, 1000, 12, 0.35, 7, "x.......x.......", "..x...x...x...x.", "x......x....x...", "........x......."]],
    ]],
    ["RAVE", [
      ["CHARGE", 16, [145, 0.8, 0, 0.1, 180, 0.05, 8000, 800, 10, 0.15, 1500, 14, 0.2, 3, "x...x...x...x...", "..x...x...x...x.", "x.....x.....x...", "................"]],
      ["BUILD", 16, [145, 0.8, 0, 0.1, 190, 0.05, 6500, 1000, 12, 0.2, 2000, 14, 0.25, 6, "x...x...x...x...", "..x...x...x...x.", "x.xx..x.x.xx..x.", "........x......."]],
      ["RELEASE", 32, [145, 0.85, 0, 0.1, 200, 0.05, 6000, 1200, 12, 0.25, 2500, 14, 0.3, 10, "x...x...x...x...", "x.x.x.x.x.x.x.x.", "x.xx..x.x.xx..x.", "x...x.....x..x.."]],
      ["BREAK", 8, [145, 0.7, 0, 0.1, 100, 0.05, 5000, 600, 8, 0.3, 1800, 12, 0.45, 15, "................", "x.x.x.x.x.x.x.x.", "x.....x.....x...", "x.......x......."]],
      ["SURGE", 32, [145, 0.85, 0, 0.1, 220, 0.04, 7000, 1400, 14, 0.22, 2800, 16, 0.3, 12, "x...x...x...x...", "xxx.x.xxxxx.x.xx", "x.xx.xx.x.xx.xx.", "x...x.....x..x.."]],
    ]],
    ["DRIFT", [
      ["HAZE", 24, [120, 0.5, 0.3, 0.4, 90, 0.15, 4000, 200, 4, 0.35, 3000, 6, 0.5, 15, "x...............", "................", "................", "........x......."]],
      ["EMERGE", 16, [120, 0.5, 0.3, 0.4, 100, 0.15, 4500, 250, 5, 0.3, 2500, 6, 0.45, 12, "x...............", "....x.......x...", "x..............x", "........x......."]],
      ["FLOAT", 32, [120, 0.55, 0.3, 0.4, 110, 0.12, 5000, 300, 5, 0.28, 2800, 7, 0.4, 10, "x.......x.......", "....x.......x...", "x..............x", "........x......."]],
      ["SUBMERGE", 16, [120, 0.45, 0.3, 0.4, 85, 0.15, 3500, 180, 3, 0.4, 2000, 5, 0.55, 18, "x...............", "....x...........", "................", "........x......."]],
    ]],
    ["BREAK", [
      ["STUTTER", 16, [135, 0.7, 0.2, 0.18, 160, 0.04, 9000, 500, 7, 0.15, 1000, 10, 0.2, 3, "x.....x...x.....", "................", "................", "................"]],
      ["SWING", 16, [135, 0.7, 0.2, 0.18, 155, 0.04, 8000, 500, 7, 0.15, 1000, 10, 0.2, 3, "x.....x...x.....", "..x.x..x..x.x.x.", "................", "................"]],
      ["LOCK", 24, [135, 0.7, 0.2, 0.18, 150, 0.04, 7500, 600, 8, 0.2, 1000, 10, 0.25, 5, "x.....x...x.....", "..x.x..x..x.x.x.", "x.....x..x....x.", "................"]],
      ["SNAP", 16, [135, 0.7, 0.2, 0.18, 170, 0.04, 7000, 700, 9, 0.22, 1200, 12, 0.3, 8, "x.....x...x.....", "..x.x..x..x.x.x.", "x.....x..x....x.", "...x.......x...."]],
      ["TUMBLE", 24, [135, 0.7, 0.25, 0.15, 145, 0.04, 6500, 600, 8, 0.25, 1100, 11, 0.3, 10, "x....x....x....x", "x.x..x.xx..x.x..", "..x....x..x....x", "...x.......x...."]],
    ]],
    ["PULSE", [
      ["SEED", 16, [136, 0.7, 0, 0.15, 140, 0.04, 8000, 400, 5, 0.15, 1000, 8, 0.2, 3, "x...x...x...x...", "................", "................", "................"]],
      ["GROW", 16, [136, 0.7, 0, 0.15, 150, 0.04, 7500, 500, 6, 0.18, 1200, 8, 0.25, 4, "x...x...x...x...", "..x...x...x...x.", "x.....x.....x...", "................"]],
      ["BLOOM", 32, [136, 0.75, 0, 0.15, 165, 0.04, 6500, 700, 7, 0.25, 1600, 10, 0.35, 8, "x...x...x...x...", "x.x.x.x.x.x.x.x.", "x..x..x.x..x..x.", "x.......x......."]],
      ["SHED", 16, [136, 0.7, 0, 0.15, 135, 0.04, 7500, 500, 6, 0.18, 1200, 8, 0.25, 4, "x...x...x...x...", "x.x.x.x.x.x.x.x.", "x.....x.........", "................"]],
      ["REGROW", 32, [136, 0.75, 0, 0.12, 175, 0.04, 6000, 800, 8, 0.28, 1800, 11, 0.35, 10, "x...x...x...x...", "x.x.x.xxx.x.x.xx", "x..x.xx.x..x.xx.", "x.....x.x.....x."]],
    ]],
  ];
  const SONGS = SONG_DATA.map(([name, slots]) => ({ name, slots: slots.map(([label, repeat, v]) => ({ label, repeat,
    params: { ...Object.fromEntries(NUM_KEYS.map((k, i) => [k, v[i]])), ...Object.fromEntries(VOICES.map((n, i) => [n + "Pattern", pat(v[14 + i])])) } })) }));

  const PRINT_KEYS = ["bpm","masterVol","swing","kickPattern","hihatPattern","bassPattern","leadPattern","kickDecay","kickPitch","hihatDecay","hihatTone","bassCutoff","bassResonance","bassDecay","leadCutoff","leadResonance","leadDecay","leadDetune"];
  function songPrint(songs) {
    const text = songs.map(s => s.name + "\n" + s.slots.map(sl => sl.label + ":" + sl.repeat + ":" + PRINT_KEYS.map(k => Array.isArray(sl.params[k]) ? sl.params[k].map(b => b ? "x" : ".").join("") : String(sl.params[k])).join(",")).join("\n")).join("\n\n");
    let h = 0x811c9dc5;
    for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
    return text.length + ":" + h.toString(16);
  }

  // A sixteenth is a quarter of a beat; swing stretches the odd steps and shortens the even ones by the same amount.
  const stepSeconds = (bpm, swing, step) => 60 / bpm / 4 * (step % 2 === 1 ? 1 + swing * 0.5 : 1 - swing * 0.5);

  // What happens at a bar line: a queued part wins, otherwise the bar is counted and the part moves on when its repeats are used up.
  function nextChain({ index, counter, repeats, queued, length }) {
    if (length <= 1) return { index, counter, queued, changed: false };
    if (queued !== null && queued !== index) return { index: queued, counter: 0, queued: null, changed: true };
    const n = counter + 1;
    if (n >= (repeats[index] ?? 1)) return { index: (index + 1) % length, counter: 0, queued: null, changed: true };
    return { index, counter: n, queued: null, changed: false };
  }

  // Anything read back from storage goes through here: patterns of 16, numbers that are finite and inside their knob's range.
  function cleanParams(x) {
    if (!x || typeof x !== "object" || Array.isArray(x)) return null;
    const out = {};
    for (const [k, d] of Object.entries(DEFAULTS)) {
      if (Array.isArray(d)) out[k] = Array.isArray(x[k]) && x[k].length === 16 ? x[k].map(Boolean) : [...d];
      else { const [, , lo, hi] = KNOB_OF[k]; out[k] = typeof x[k] === "number" && Number.isFinite(x[k]) ? Math.min(hi, Math.max(lo, x[k])) : d; }
    }
    return out;
  }
  const parse = text => { try { return JSON.parse(text); } catch { return null; } };
  function readState(text) {
    const o = parse(text);
    if (!o || typeof o !== "object") return { params: copyParams(DEFAULTS), voice: "kick", song: null, part: 0, whole: false, vol: START_VOL };
    const song = Number.isInteger(o.song) && o.song >= 0 && o.song < SONGS.length ? o.song : null;
    const part = song !== null && Number.isInteger(o.part) && o.part >= 0 && o.part < SONGS[song].slots.length ? o.part : 0;
    return { params: cleanParams(o.params) ?? copyParams(DEFAULTS), voice: VOICES.includes(o.voice) ? o.voice : "kick", song, part, whole: song !== null && o.whole !== false,
      vol: typeof o.vol === "number" && Number.isFinite(o.vol) ? Math.min(1, Math.max(0, o.vol)) : START_VOL };
  }
  function readSlots(text) {
    const a = parse(text);
    return Array.from({ length: 8 }, (_, i) => { const p = Array.isArray(a) && a[i] && typeof a[i] === "object" ? cleanParams(a[i].params) : null; return p ? { params: p } : null; });
  }

  // A new random beat: patterns by chance per voice, every knob but the level anywhere in its range and on its step.
  function randomize(params, rnd) {
    const out = copyParams(params), chance = { kick: 0.25, hihat: 0.5, bass: 0.3, lead: 0.15 };
    for (const v of VOICES) out[v + "Pattern"] = Array.from({ length: 16 }, () => rnd() < chance[v]);
    for (const [k, , lo, hi, st] of Object.values(KNOBS).flat()) if (k !== "masterVol") out[k] = +Math.min(hi, Math.max(lo, Math.round((lo + rnd() * (hi - lo)) / st) * st)).toFixed(6);
    return out;
  }

  // ---- The engine: WebAudio, no samples. newCtx() makes the audio context; nothing is made before arm(). ----
  const BASS_NOTES = [73.42, 87.31, 98.00, 110.00, 130.81];   // D2, F2, G2, A2, C3
  const LEAD_NOTES = [293.66, 349.23, 392.00, 440.00, 523.25, 587.33];   // D4 to D5
  function makeEngine(newCtx) {
    const E = { params: copyParams(DEFAULTS), playing: false, step: -1, ctx: null, volume: 1, chain: [], chainMode: false, chainIndex: 0, queued: null, onStep: null };
    let master = null, vol = null, noise = null, bassF = null, leadF = null, timer = null, next = 0, counter = 0, repeats = [];
    const ramp = (p, v, secs) => { const n = E.ctx.currentTime; p.cancelScheduledValues(n); p.setValueAtTime(p.value, n); p.linearRampToValueAtTime(v, n + secs); };
    const filter = (c, f, q) => { const n = c.createBiquadFilter(); n.type = "lowpass"; n.frequency.value = f; n.Q.value = q; n.connect(master); return n; };

    E.arm = () => {
      if (!E.ctx) {
        const c = E.ctx = newCtx();
        vol = c.createGain(); vol.gain.value = E.volume; vol.connect(c.destination);
        master = c.createGain(); master.gain.value = E.params.masterVol; master.connect(vol);
        const len = c.sampleRate * 2, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
        noise = buf;
        bassF = filter(c, E.params.bassCutoff, E.params.bassResonance);   // kept for the engine's life: a knob moved while stopped still lands
        leadF = filter(c, E.params.leadCutoff, E.params.leadResonance);
      }
      if (E.ctx.state !== "running") try { Promise.resolve(E.ctx.resume()).catch(() => {}); } catch { }   // WebKit also says "interrupted"; an offline context refuses
    };
    E.start = () => {
      if (E.playing) return;
      E.arm(); E.playing = true; E.step = -1; next = E.ctx.currentTime + 0.05;
      timer = setInterval(() => E.schedule(), 25);
    };
    E.stop = () => { clearInterval(timer); timer = null; E.playing = false; E.step = -1; };
    E.schedule = () => {   // one pass of the lookahead loop: everything that starts in the next 100 ms
      const c = E.ctx; if (!c || !E.playing) return;
      if (next < c.currentTime - 0.2) next = c.currentTime + 0.05;   // a stall (lock, background, debugger) skips ahead: the steps it missed are not played as one burst
      while (next < c.currentTime + 0.1) {
        const prev = E.step; E.step = (E.step + 1) % 16;
        if (E.chainMode && prev >= 0 && E.step === 0) {
          const r = nextChain({ index: E.chainIndex, counter, repeats, queued: E.queued, length: E.chain.length });
          E.chainIndex = r.index; counter = r.counter; E.queued = r.queued;
          if (r.changed) E.load(E.chain[r.index]);
        }
        E.playStep(E.step, next);
        if (E.onStep) try { E.onStep(E.step, next); } catch { }   // the page's TV picture: a throw must never stop `next` moving on
        next += stepSeconds(E.params.bpm, E.params.swing, E.step);
      }
    };
    E.playStep = (step, time) => {
      const c = E.ctx, p = E.params;
      if (p.kickPattern[step]) {
        const o = c.createOscillator(); o.type = "sine"; o.frequency.setValueAtTime(p.kickPitch, time); o.frequency.exponentialRampToValueAtTime(40, time + 0.03);
        const g = c.createGain(); g.gain.setValueAtTime(0.8, time); g.gain.exponentialRampToValueAtTime(0.001, time + p.kickDecay);
        o.connect(g); g.connect(master); o.start(time); o.stop(time + p.kickDecay + 0.01);
      }
      if (p.hihatPattern[step]) {
        const s = c.createBufferSource(); s.buffer = noise;
        const hp = c.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = p.hihatTone;
        const g = c.createGain(); g.gain.setValueAtTime(0.3, time); g.gain.exponentialRampToValueAtTime(0.001, time + p.hihatDecay);
        s.connect(hp); hp.connect(g); g.connect(master); s.start(time); s.stop(time + p.hihatDecay + 0.01);
      }
      if (p.bassPattern[step]) {
        const o = c.createOscillator(); o.type = "sawtooth"; o.frequency.value = BASS_NOTES[Math.floor(step / 4) % BASS_NOTES.length];
        const g = c.createGain(); g.gain.setValueAtTime(0.4, time); g.gain.exponentialRampToValueAtTime(0.001, time + p.bassDecay);
        o.connect(g); g.connect(bassF); o.start(time); o.stop(time + p.bassDecay + 0.01);
      }
      if (p.leadPattern[step]) {
        const f = LEAD_NOTES[Math.floor(step / 2) % LEAD_NOTES.length], g = c.createGain();   // a detuned saw pair
        g.gain.setValueAtTime(0.15, time); g.gain.exponentialRampToValueAtTime(0.001, time + p.leadDecay); g.connect(leadF);
        for (const hz of [f, f + p.leadDetune]) { const o = c.createOscillator(); o.type = "sawtooth"; o.frequency.value = hz; o.connect(g); o.start(time); o.stop(time + p.leadDecay + 0.01); }
      }
    };
    E.set = (key, v) => {   // store it, and when armed (playing or not) move the node
      E.params[key] = v; if (!E.ctx) return;
      const to = { masterVol: [master.gain, 0.3], bassCutoff: [bassF.frequency, 0.1], bassResonance: [bassF.Q, 0.1], leadCutoff: [leadF.frequency, 0.1], leadResonance: [leadF.Q, 0.1] }[key];
      if (to) ramp(to[0], v, to[1]);
    };
    E.setVolume = v => { E.volume = v; if (E.ctx) ramp(vol.gain, v, 0.3); };
    E.toggle = (voice, i) => { const a = E.params[voice + "Pattern"]; a[i] = !a[i]; };
    E.load = params => { for (const [k, v] of Object.entries(params)) { if (Array.isArray(v)) E.params[k] = [...v]; else E.set(k, v); } };
    E.snapshot = () => copyParams(E.params);
    E.setChain = (slots, reps) => { E.chain = slots.map(copyParams); repeats = [...reps]; E.chainIndex = 0; counter = 0; };
    E.chainOn = on => { E.chainMode = on; E.queued = null; if (on && E.chain.length) { E.chainIndex = 0; counter = 0; E.load(E.chain[0]); } };
    E.clearChain = () => { E.chain = []; E.chainIndex = 0; E.chainMode = false; repeats = []; counter = 0; E.queued = null; };
    E.queue = i => { E.queued = i; };
    E.loadSlot = i => { if (i < 0 || i >= E.chain.length) return; E.chainIndex = i; counter = 0; E.load(E.chain[i]); };   // also makes it the current part (the source left the index alone)
    return E;
  }

  // Renders `bars` bars of `params` offline (nothing is played) and gives the largest sample.
  async function renderPeak(params, bars = 2) {
    const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext, secs = bars * 16 * 60 / params.bpm / 4 + 2;
    const off = new OAC(1, Math.ceil(secs * 44100), 44100), e = makeEngine(() => off);
    e.load(params); e.arm();
    let t = 0.01;
    for (let i = 0; i < bars * 16; i++) { e.playStep(i % 16, t); t += stepSeconds(params.bpm, params.swing, i % 16); }
    const d = (await off.startRendering()).getChannelData(0);
    let peak = 0; for (let i = 0; i < d.length; i++) peak = Math.max(peak, Math.abs(d[i]));
    return peak;
  }

  const engine = makeEngine(() => {
    try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch { }   // sound that ignores the ringer switch
    return new (window.AudioContext || window.webkitAudioContext)();
  });

  window.DRUMS = { makeEngine, engine, SONGS, KNOBS, DEFAULTS, VOICES, START_VOL, stepSeconds, pat, nextChain, cleanParams, readState, readSlots, randomize, songPrint, renderPeak };

  // ---- The page (#drums) ----
  const E = engine, LABEL = { kick: "Kick", hihat: "Hat", bass: "Bass", lead: "Lead" };
  const keep = (k, v) => { try { localStorage.setItem(k, v); } catch { /* storage is off: the beat lasts until the page closes */ } };
  const kept = k => { try { return localStorage.getItem(k); } catch { return null; } };
  let voice = "kick", song = null, slots = Array(8).fill(null), saveTimer = 0, tvWas = false, tvOn = false, tvTrail = 0, tvAt = 0, tvTimer = 0, frame = 0, shown = { step: -1, part: -1 };
  const tvSteps = new Set(), tvGate = makeThrottle(TV_PUSH_MS), armed = new Map();   // tvSteps: ids of the step timers still waiting   // a button waiting for its second tap, and the timer that gives it up
  const knobRows = Object.values(KNOBS).flat();

  $("detail").insertAdjacentHTML("afterend", `<main id="drums" hidden>
    <header><a class="btn plain" href="#play">&lsaquo; Play</a></header>
    <h1>Drum machine</h1>
    <section id="drums-top">
      <div class="d-btns"><button id="drums-play" aria-pressed="false">Play</button><button id="drums-random">Randomize</button></div>
      ${ctl("Volume", [0, 1, START_VOL, 0.01], 'id="drums-vol"')}
    </section>
    <section id="drums-seq">
      <div id="drums-rows">${VOICES.map(v => `<button class="vrow" data-voice="${v}" aria-pressed="false"><b>${LABEL[v]}</b><span class="cells">${"<i></i>".repeat(16)}</span></button>`).join("")}</div>
      <div id="drums-pads">${[0, 8].map(r => `<div class="drow">${Array.from({ length: 8 }, (_, k) => `<button class="pad" data-step="${r + k}" data-g="${Math.floor((r + k) / 4)}" aria-pressed="false" aria-label="Step ${r + k + 1}">${r + k + 1}</button>`).join("")}</div>`).join("")}</div>
      <div id="drums-voice" class="sliders"></div>
      <div id="drums-all" class="sliders">${KNOBS.all.filter(r => r[0] !== "masterVol").map(([k, l, lo, hi, st, u]) => ctl(l, [lo, hi, E.params[k], st, u], `data-dk="${k}"`)).join("")}</div>
    </section>
    <section class="list" id="drums-songbox">
      <h2>Songs</h2>
      <div class="item"><select id="drums-song" aria-label="Song">${SONGS.map((s, i) => `<option value="${i}">${esc(s.name)}</option>`).join("")}</select><button id="drums-song-load">Load</button></div>
      <label class="item" id="drums-whole-row" hidden>Play the whole song <span class="switch"><input type="checkbox" id="drums-whole"><i></i></span></label>
      <div id="drums-parts" hidden></div>
    </section>
    <section class="list" id="drums-mine">
      <h2>My beats</h2>
      <div class="item"><select id="drums-slot" aria-label="My beats">${Array.from({ length: 8 }, (_, i) => `<option value="${i}">${i + 1}</option>`).join("")}</select><button id="drums-save">Save</button><button id="drums-load">Load</button><button id="drums-clear">Clear</button></div>
    </section>
    <button class="danger" id="drums-reset">Reset</button>
    <p class="hint" id="drums-tv" role="status" hidden>On the TV: the tracks, live</p>
  </main>`);
  const rowEl = Object.fromEntries(VOICES.map(v => [v, document.querySelector(`#drums .vrow[data-voice="${v}"]`)]));
  const cellEl = Object.fromEntries(VOICES.map(v => [v, [...rowEl[v].querySelectorAll("i")]]));
  const padEl = [...document.querySelectorAll("#drums .pad")];
  syncAll($("drums"));

  function persist() { clearTimeout(saveTimer); keep("drums", JSON.stringify({ v: 1, params: E.snapshot(), voice, song, part: E.chainIndex, whole: E.chainMode, vol: E.volume })); }
  const save = () => { clearTimeout(saveTimer); saveTimer = setTimeout(persist, SAVE_MS); };
  const saveSlots = () => keep("drumSlots", JSON.stringify(slots));

  // Two taps for a risky button: the first changes its words for CONFIRM_MS, the second does it.
  function twice(btn, word, idle, fn) {
    if (!armed.has(btn)) { btn.textContent = word; armed.set(btn, setTimeout(() => disarm(btn, idle), CONFIRM_MS)); return; }
    disarm(btn, idle); fn();
  }
  function disarm(btn, idle) { clearTimeout(armed.get(btn)); armed.delete(btn); btn.textContent = idle; }

  // Painting. Each paint* sets the page from the engine's state and touches nothing else.
  function paintPads() {
    const a = E.params[voice + "Pattern"];
    padEl.forEach((p, i) => p.setAttribute("aria-pressed", String(!!a[i])));
    VOICES.forEach(v => cellEl[v].forEach((c, i) => c.classList.toggle("on", !!E.params[v + "Pattern"][i])));
    VOICES.forEach(v => rowEl[v].setAttribute("aria-pressed", String(v === voice)));
  }
  function buildVoice() { $("drums-voice").innerHTML = KNOBS[voice].map(([k, l, lo, hi, st, u]) => ctl(l, [lo, hi, E.params[k], st, u], `data-dk="${k}"`)).join(""); syncAll($("drums-voice")); }
  function fillSliders() {   // in place, so a finger on a slider is not lost
    document.querySelectorAll("#drums [data-dk]").forEach(inp => { const r = knobRows.find(x => x[0] === inp.dataset.dk); if (r && inp.value !== String(E.params[r[0]])) { inp.value = E.params[r[0]]; sync(inp); } });
  }
  function paintParts() {
    const has = song !== null;
    $("drums-whole-row").hidden = !has; $("drums-parts").hidden = !has; $("drums-whole").checked = E.chainMode;
    $("drums-parts").innerHTML = has ? SONGS[song].slots.map((s, i) => `<button data-part="${i}"${i === E.chainIndex ? ' aria-current="true"' : ""}${E.queued === i ? " data-q" : ""}><b>${esc(s.label)}</b><small>x${s.repeat}</small></button>`).join("") : "";
  }
  function paintSlots() { Array.from($("drums-slot").options).forEach((o, i) => { o.textContent = (i + 1) + (slots[i] ? ": saved" : ""); }); }
  function paintPlay() { const b = $("drums-play"); b.setAttribute("aria-pressed", String(E.playing)); b.textContent = E.playing ? "Stop" : "Play"; }
  function paintLight() {
    document.querySelectorAll("#drums .at").forEach(e => e.classList.remove("at"));
    shown.step = E.step;
    if (E.step < 0) return;
    VOICES.forEach(v => cellEl[v][E.step].classList.add("at")); padEl[E.step].classList.add("at");
  }
  function paintAll() { paintPads(); fillSliders(); paintParts(); paintSlots(); paintPlay(); shown.part = E.chainIndex; paintLight(); }

  // The running light: one animation frame loop while the page is open and the engine plays; the page is touched only when the step or the part changes.
  function loop() {
    frame = 0;
    if (!E.playing || $("drums").hidden) return;
    if (song !== null && E.chainIndex !== shown.part) { paintAll(); save(); }
    else if (E.step !== shown.step) paintLight();
    frame = requestAnimationFrame(loop);
  }
  const startLoop = () => { if (!frame && E.playing) frame = requestAnimationFrame(loop); };

  // The TV: with Screen Mirroring on, the drums page (drums-tv.html) is shown on it and fed through one route, /drums/tv. It is shown only when Play is pressed, when a song is loaded
  // while playing, and when mirroring has just come on (every poll would otherwise bring back a deck the person picked afterwards). Every failure is swallowed: the sound never waits for the TV.
  const tvState = () => ({ play: E.playing, bpm: E.params.bpm, song: song === null ? "" : SONGS[song].name, parts: song === null ? [] : SONGS[song].slots.map(s => s.label), part: E.chainIndex,
    rows: VOICES.map(v => E.params[v + "Pattern"].map(b => b ? "x" : ".").join("")) });   // no step: E.step runs up to 100 ms ahead of what sounds
  function tvSeen(a) {   // every answer says whether a screen is connected and whether it shows the drums
    tvWas = !!a?.connected; tvOn = !!a?.showing;
    $("drums-tv").hidden = !tvOn;
  }
  function tvPost(body) {   // never awaited by a caller; a rejection or a throw is swallowed
    try { return Promise.resolve(api("/drums/tv", body)).then(tvSeen, () => {}); } catch { return Promise.resolve(); }
  }
  const tvPush = () => { if (tvOn) tvPost(tvState()); };
  const tvEdit = () => { if (!tvOn) return; if (!tvGate(tvPush)) { clearTimeout(tvTrail); tvTrail = setTimeout(tvPush, TV_PUSH_MS); } };
  async function tvCheck(force) {
    if (!force && tvAt && Date.now() - tvAt < 15000) return;   // a call that never answered must not stop the next ones for ever
    tvAt = Date.now();
    try {
      const was = tvWas;
      await tvPost({});
      if (tvWas && (force || !was)) await tvPost({ show: true, ...tvState(), step: -1 });
    } catch { /* nothing to show */ }
    finally { tvAt = 0; }
  }
  E.onStep = (step, time) => {
    if (!tvOn) return;
    const id = setTimeout(() => { tvSteps.delete(id); if (tvOn) tvPost(step === 0 ? { ...tvState(), step } : { step }); }, Math.max(0, (time - E.ctx.currentTime) * 1000 + TV_LEAD_MS));
    tvSteps.add(id);
  };
  const awake = on => { try { api("/drums/awake", { on }).catch(() => {}); } catch { /* no bridge: nothing to keep awake */ } };   // the app keeps the screen on while this is true; never awaited, it lapses on its own
  function stopAll() {
    E.stop(); clearInterval(tvTimer); tvTimer = 0;
    tvSteps.forEach(clearTimeout); tvSteps.clear(); clearTimeout(tvTrail);
    if (tvOn) tvPost({ play: false, step: -1 });
    awake(false); paintPlay(); paintLight(); persist();
  }

  function loadSong(i) {
    song = i; const s = SONGS[i];
    E.setChain(s.slots.map(x => x.params), s.slots.map(x => x.repeat)); E.chainOn(true);
    paintAll(); save(); tvEdit();
    if (E.playing) tvCheck(true);
  }
  const noSteps = () => ({ kickPattern: Array(16).fill(false), hihatPattern: Array(16).fill(false), bassPattern: Array(16).fill(false), leadPattern: Array(16).fill(false) });

  // One listener for every tap on the page.
  $("drums").addEventListener("click", e => {
    const t = e.target, pad = t.closest(".pad"), row = t.closest(".vrow"), part = t.closest("[data-part]");
    if (pad) {
      const i = +pad.dataset.step; E.toggle(voice, i); const on = E.params[voice + "Pattern"][i];
      pad.setAttribute("aria-pressed", String(on)); cellEl[voice][i].classList.toggle("on", on); haptic("tick"); save(); tvEdit();
    } else if (row) { voice = row.dataset.voice; paintPads(); buildVoice(); save(); }
    else if (part) {
      const i = +part.dataset.part;
      if (E.playing && E.chainMode && i !== E.chainIndex) E.queue(i); else { E.queue(null); E.loadSlot(i); }
      paintAll(); save(); tvEdit();
    }
  });
  $("drums-play").onclick = () => {
    if (E.playing) { stopAll(); return; }
    E.start();   // inside the tap: that is what unlocks the sound
    paintPlay(); paintLight(); startLoop();
    tvCheck(true); awake(true);
    clearInterval(tvTimer); tvTimer = setInterval(() => { awake(true); tvCheck(false); }, TV_POLL);
  };
  $("drums-random").onclick = () => { E.load(randomize(E.snapshot(), Math.random)); paintAll(); save(); tvEdit(); };
  $("drums-vol").addEventListener("input", e => { E.setVolume(+e.target.value); save(); });
  $("drums").addEventListener("input", e => { const k = e.target.dataset?.dk; if (k) { E.set(k, +e.target.value); save(); if (k === "bpm") tvEdit(); } });
  $("drums-song-load").onclick = () => loadSong(+$("drums-song").value);
  $("drums-whole").onchange = e => {
    if (e.target.checked) { const cur = E.chainIndex; E.chainOn(true); E.loadSlot(cur); } else E.chainOn(false);
    paintAll(); save(); tvEdit();
  };
  $("drums-slot").onchange = () => disarm($("drums-save"), "Save");
  $("drums-save").onclick = () => {
    const i = +$("drums-slot").value, put = () => { slots[i] = { params: E.snapshot() }; saveSlots(); paintSlots(); };
    if (slots[i]) twice($("drums-save"), "Replace?", "Save", put); else put();
  };
  $("drums-load").onclick = () => {
    const s = slots[+$("drums-slot").value]; if (!s) return;
    E.clearChain(); song = null; E.load(s.params); paintAll(); save(); tvEdit();
  };
  $("drums-clear").onclick = () => { disarm($("drums-save"), "Save"); slots[+$("drums-slot").value] = null; saveSlots(); paintSlots(); };
  $("drums-reset").onclick = () => twice($("drums-reset"), "Sure?", "Reset", () => {
    E.clearChain(); song = null; E.load({ ...DEFAULTS, ...noSteps() }); paintAll(); save(); tvEdit();   // Volume is the person's own and stays
  });

  // Read both storage keys again and set the page from them.
  function restore() {
    const st = readState(kept("drums")); slots = readSlots(kept("drumSlots"));
    voice = st.voice; song = st.song;
    if (song !== null) { const s = SONGS[song]; E.setChain(s.slots.map(x => x.params), s.slots.map(x => x.repeat)); E.chainOn(st.whole); E.loadSlot(st.part); $("drums-song").value = String(song); }
    else E.clearChain();
    E.load(st.params); E.setVolume(st.vol);
    $("drums-vol").value = st.vol; sync($("drums-vol"));
    buildVoice(); paintAll();
  }
  function open() { paintAll(); startLoop(); }
  // The engine plays on while you move around the app; it stops only when the app leaves the front.
  const away = () => { if (STOP_WHEN_HIDDEN && E.playing) stopAll(); else persist(); };
  document.addEventListener("visibilitychange", () => { if (document.hidden) away(); });
  addEventListener("pagehide", away);
  (window.EXTRA ??= {}).drums = open;
  TAB_OF.drums = "home";
  restore();
  window.DRUMS.restore = restore;
  if (["drums", "play"].includes(location.hash.slice(1).split("/")[0])) route();   // load() may have routed before this file arrived, and Play must redraw to show its card
})();
