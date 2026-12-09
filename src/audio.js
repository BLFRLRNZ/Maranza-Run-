// Musica trap e suoni generati con Web Audio: niente file esterni
const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);
const CHORDS = [[57, 60, 64], [53, 57, 60], [50, 53, 57], [52, 56, 59]];
// ---- base drill: do# minore armonico, stesso tempo della trap, 8 battute ----
const D_CHORDS = [[61, 64, 68], [57, 61, 64], [54, 57, 61], [56, 60, 63]]; // Do#m  La  Fa#m  Sol#
const D_ROOT = [37, 33, 30, 32];                                           // 808: Do#2 La1 Fa#1 Sol#1
// melodia del pianoforte scuro: [passo, nota] per ognuna delle 8 battute (arpeggi con la sensibile Si#)
const D_MEL = [
  [[0, 68], [3, 73], [6, 76], [10, 75], [12, 73]],
  [[0, 76], [3, 73], [6, 69], [10, 68], [12, 69]],
  [[0, 66], [3, 69], [6, 73], [10, 71], [12, 69]],
  [[0, 68], [3, 72], [6, 75], [10, 72], [12, 68]],
  [[0, 68], [3, 73], [6, 76], [10, 75], [12, 73]],
  [[0, 76], [3, 73], [6, 69], [10, 71], [12, 73]],
  [[0, 69], [3, 73], [6, 78], [10, 76], [12, 73]],
  [[0, 72], [3, 75], [6, 80], [10, 78], [12, 75], [14, 72]],
];

// ---- campioni della batteria, sintetizzati una volta sola all'avvio ----
const rnd = () => Math.random() * 2 - 1;
// filtro biquad (formule RBJ) applicato direttamente all'array
function biquad(d, type, f, q, sr) {
  const w = 2 * Math.PI * f / sr, cs = Math.cos(w), al = Math.sin(w) / (2 * q), a0 = 1 + al, a1 = -2 * cs, a2 = 1 - al;
  let b0, b1, b2;
  if (type === 'hp') { b0 = (1 + cs) / 2; b1 = -(1 + cs); b2 = b0; }
  else if (type === 'bp') { b0 = al; b1 = 0; b2 = -al; }
  else { b0 = (1 - cs) / 2; b1 = 1 - cs; b2 = b0; }
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < d.length; i++) {
    const x = d[i], y = (b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0;
    x2 = x1; x1 = x; y2 = y1; y1 = y; d[i] = y;
  }
  return d;
}
function norm(d) { let m = 0; for (let i = 0; i < d.length; i++) m = Math.max(m, Math.abs(d[i])); if (m > 0) for (let i = 0; i < d.length; i++) d[i] /= m; return d; }
function toBuffer(c, d) { const b = c.createBuffer(1, d.length, c.sampleRate); b.getChannelData(0).set(d); return b; }
// cassa: colpo corto e pieno con un "click" in testa (il rimbombo lungo lo fa l'808)
function makeKick(c) {
  const sr = c.sampleRate, n = Math.floor(sr * 0.25), d = new Float32Array(n), click = new Float32Array(n);
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    ph += 2 * Math.PI * (52 + 115 * Math.exp(-t / 0.024)) / sr;
    d[i] = Math.sin(ph) * Math.min(1, t / 0.001) * Math.exp(-t / 0.034);
    click[i] = rnd() * Math.exp(-t / 0.0015);
  }
  biquad(click, 'hp', 2600, 0.7, sr);
  for (let i = 0; i < n; i++) d[i] = Math.tanh((d[i] + click[i] * 0.4) * 1.6);
  return toBuffer(c, norm(d));
}
// clap: quattro schiocchi ravvicinati, una coda breve e un filo di corpo
function makeClap(c) {
  const sr = c.sampleRate, n = Math.floor(sr * 0.4), d = new Float32Array(n);
  const hits = [0, 0.0095, 0.0205, 0.032];
  for (let i = 0; i < n; i++) {
    const t = i / sr; let e = 0;
    for (let k = 0; k < 4; k++) { const u = t - hits[k]; if (u >= 0) e = Math.max(e, k === 3 ? Math.exp(-u / 0.05) : 0.85 * Math.exp(-u / 0.0042)); }
    d[i] = rnd() * e;
  }
  const body = biquad(Float32Array.from(d), 'bp', 1250, 0.95, sr), snap = biquad(Float32Array.from(d), 'hp', 3400, 0.7, sr);
  for (let i = 0; i < n; i++) { const t = i / sr; d[i] = body[i] + snap[i] * 0.3 + Math.sin(2 * Math.PI * 195 * t) * Math.exp(-t / 0.03) * 0.06; }
  return toBuffer(c, norm(d));
}
// rullante della drill: schiocco secco e acuto, con un po' di corpo che cala di tono
function makeSnare(c) {
  const sr = c.sampleRate, n = Math.floor(sr * 0.3), d = new Float32Array(n), body = new Float32Array(n);
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    d[i] = rnd() * Math.exp(-t / 0.042);
    ph += 2 * Math.PI * (180 + 80 * Math.exp(-t / 0.012)) / sr;
    body[i] = Math.sin(ph) * Math.exp(-t / 0.05);
  }
  const crack = biquad(Float32Array.from(d), 'bp', 2700, 0.8, sr), air = biquad(Float32Array.from(d), 'hp', 6500, 0.7, sr);
  for (let i = 0; i < n; i++) d[i] = crack[i] + air[i] * 0.35 + body[i] * 0.4;
  return toBuffer(c, norm(d));
}
// charleston chiuso alla 808: sei onde quadre stonate tra loro e un filo di fruscio, filtrati in alto
function makeHat(c) {
  const sr = c.sampleRate, n = Math.floor(sr * 0.08), d = new Float32Array(n);
  const fr = [205.3, 304.4, 369.6, 522.7, 540, 800], ph = fr.map(() => Math.random());
  for (let i = 0; i < n; i++) {
    const t = i / sr; let s = 0;
    for (let k = 0; k < 6; k++) s += (ph[k] + t * fr[k]) % 1 < 0.5 ? 1 : -1;
    d[i] = (s / 6) * 0.65 + rnd() * 0.35;
  }
  biquad(d, 'bp', Math.min(10000, sr * 0.4), 0.8, sr); biquad(d, 'hp', 7000, 0.7, sr);
  for (let i = 0; i < n; i++) { const t = i / sr; d[i] *= Math.min(1, t / 0.0005) * Math.exp(-t / 0.013); }
  return toBuffer(c, norm(d));
}
// risposta all'impulso del riverbero: una coda stereo che si scurisce mentre si spegne
function makeIR(c, secs = 1.3) {
  const sr = c.sampleRate, n = Math.floor(sr * secs), b = c.createBuffer(2, n, sr);
  for (let ch = 0; ch < 2; ch++) {
    const d = b.getChannelData(ch); let lp = 0;
    for (let i = 0; i < n; i++) {
      const t = i / n;
      lp += (rnd() - lp) * (0.62 - 0.55 * t);
      d[i] = lp * Math.pow(1 - t, 2.6) * Math.min(1, i / (sr * 0.008));
    }
  }
  return b;
}

export class Sound {
  constructor() { this.ctx = null; this.on = true; this.playing = false; this.prox = -1; this.lastCoin = 0; this.mode = 'mix'; this.track = 'trap'; this.loops = 0; this.runId = null; }
  init() {
    if (this.ctx) { this.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try { this.ctx = new AC(); } catch (e) { this.ctx = null; return; }
    const c = this.ctx;
    this.master = c.createGain(); this.master.gain.value = this.on ? 0.9 : 0; this.master.connect(c.destination);
    // limitatore finale: niente distorsione quando musica ed effetti si sommano
    this.limit = c.createDynamicsCompressor();
    this.limit.threshold.value = -2; this.limit.knee.value = 0; this.limit.ratio.value = 20; this.limit.attack.value = 0.002; this.limit.release.value = 0.1;
    this.limit.connect(this.master);
    this.comp = c.createDynamicsCompressor(); this.comp.threshold.value = -14; this.comp.ratio.value = 4; this.comp.connect(this.limit);
    this.music = c.createGain(); this.music.gain.value = 0.25;
    this.filter = c.createBiquadFilter(); this.filter.type = 'lowpass'; this.filter.frequency.value = 900; this.filter.Q.value = 0.8;
    this.music.connect(this.filter); this.filter.connect(this.comp);
    this.sfx = c.createGain(); this.sfx.gain.value = 0.75; this.sfx.connect(this.comp);
    const len = c.sampleRate;
    this.noise = c.createBuffer(1, len, c.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.step = 0; this.nextT = c.currentTime + 0.1; this.bpm = 140;
    this.buildMix();
    this.timer = setInterval(() => this.schedule(), 30);
    this.resume();
  }
  // il "mixer" della base: gruppi di strumenti, riverbero, eco e pompa del sidechain
  buildMix() {
    const c = this.ctx;
    const G = (v, to) => { const g = c.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
    const F = (type, f, q, to) => { const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; if (to) b.connect(to); return b; };
    this.mix = G(1, this.music);
    // pad, eco e riverbero si abbassano un attimo a ogni cassa ("pompano" col ritmo)
    this.duck = G(1, this.mix);
    // riverbero: la base suona in una strada, non in una scatola
    this.verbOut = G(0.55, this.duck);
    const verb = c.createConvolver(); verb.buffer = makeIR(c); verb.connect(this.verbOut);
    this.verbIn = F('highpass', 280, 0.7, F('lowpass', 7500, 0.7, verb));
    // eco a ping-pong (un ottavo puntato) per la campanella: rimbalza tra sinistra e destra
    const mg = c.createChannelMerger(2);
    this.dlyOut = G(0.55, this.duck); mg.connect(this.dlyOut); mg.connect(G(0.25, this.verbIn));
    const dl = c.createDelay(1), dr = c.createDelay(1);
    dl.delayTime.value = dr.delayTime.value = 3 * 60 / this.bpm / 4;
    this.dlyIn = F('highpass', 350, 0.7, dl);
    dl.connect(mg, 0, 0); dl.connect(dr); dr.connect(mg, 0, 1);
    dr.connect(F('lowpass', 2600, 0.6, G(0.34, dl)));
    // 808: il sub pulito sotto e una copia saturata e filtrata, che si sente anche dalle casse del telefono
    this.bass = G(1);
    this.bass.connect(F('lowpass', 150, 0.7, G(0.92, this.mix)));
    this.shaper = c.createWaveShaper();
    const curve = new Float32Array(1024);
    for (let i = 0; i < 1024; i++) curve[i] = Math.tanh(((i / 512) - 1) * 2.6);
    this.shaper.curve = curve; this.shaper.oversample = '2x';
    this.bass.connect(this.shaper);
    this.shaper.connect(F('highpass', 105, 0.7, F('lowpass', 1700, 0.6, G(0.55, this.mix))));
    // batteria
    this.kickBuf = makeKick(c); this.clapBuf = makeClap(c); this.hatBuf = makeHat(c); this.snareBuf = makeSnare(c);
    this.snareBus = G(1, this.mix); this.snareBus.connect(G(0.28, this.verbIn));
    this.kickBus = G(1, this.mix);
    this.clapBus = G(1, this.mix); this.clapBus.connect(G(0.3, this.verbIn));
    this.hatBus = G(1); this.hatBus.connect(this.panner(0.2, this.mix)); this.hatBus.connect(G(0.05, this.verbIn));
    // campanella (melodia) e pad
    this.bellBus = G(1, this.mix); this.bellBus.connect(G(0.3, this.dlyIn)); this.bellBus.connect(G(0.22, this.verbIn));
    this.padBus = G(1, this.duck); this.padBus.connect(G(0.35, this.verbIn));
    this.last808 = null;
  }
  panner(p, to) {
    const c = this.ctx, n = c.createStereoPanner ? c.createStereoPanner() : c.createGain();
    if (n.pan) n.pan.value = p;
    n.connect(to); return n;
  }
  resume() { if (this.ctx && this.ctx.state !== 'running') this.ctx.resume().catch(() => {}); }
  setOn(on) {
    this.on = on;
    if (this.master) this.master.gain.setTargetAtTime(on ? 0.9 : 0, this.ctx.currentTime, 0.05);
  }
  startMusic() { if (!this.ctx) return; if (!this.playing) { this.playing = true; this.nextT = Math.max(this.nextT, this.ctx.currentTime + 0.05); } }
  // quale base: 'trap', 'drill' o 'mix' (si alternano a ogni corsa e circa ogni minuto)
  setMode(m) {
    this.mode = m === 'trap' || m === 'drill' ? m : 'mix';
    if (this.mode !== 'mix' && this.mode !== this.track) { this.track = this.mode; this.step = 0; this.loops = 0; }
  }
  // inizio di una corsa nuova: con 'mix' si cambia base, e si riparte dall'inizio del giro
  newRun(id) {
    if (id === this.runId) return;
    this.runId = id;
    this.track = this.mode === 'mix' ? (this.track === 'trap' ? 'drill' : 'trap') : this.mode;
    this.step = 0; this.loops = 0;
  }
  loopLen() { return this.track === 'drill' ? 128 : 64; }
  stopMusic() { this.playing = false; }
  // vicinanza dei maranza: 0 lontani (musica ovattata e con più eco), 1 addosso
  setProx(p) {
    if (!this.ctx || Math.abs(p - this.prox) < 0.004) return;
    this.prox = p;
    const t = this.ctx.currentTime;
    this.music.gain.setTargetAtTime(0.14 + 0.52 * p, t, 0.25);
    this.filter.frequency.setTargetAtTime(700 + 15000 * Math.pow(p, 1.4), t, 0.25);
    this.verbOut.gain.setTargetAtTime(0.68 - 0.3 * p, t, 0.25);
  }
  schedule() {
    if (!this.ctx || !this.playing) return;
    const c = this.ctx;
    const dur = 60 / this.bpm / 4;
    if (this.nextT < c.currentTime - 0.2) this.nextT = c.currentTime + 0.02;
    while (this.nextT < c.currentTime + 0.2) {
      // con 'mix' si passa all'altra base dopo circa un minuto, sempre all'inizio di un giro
      if (this.step === 0 && this.mode === 'mix' && this.loops >= (this.track === 'drill' ? 4 : 8)) { this.track = this.track === 'trap' ? 'drill' : 'trap'; this.loops = 0; }
      this.playStep(this.step, this.nextT, dur);
      this.nextT += dur; this.step = (this.step + 1) % this.loopLen();
      if (this.step === 0) this.loops++;
    }
  }
  playStep(st, t, dur) { if (this.track === 'drill') this.playDrill(st, t, dur); else this.playTrap(st, t, dur); }
  playTrap(st, t, dur) {
    const bar = Math.floor(st / 16), s = st % 16, ch = CHORDS[bar];
    if (s === 0 || s === 7 || s === 10 || (bar === 3 && s === 14)) this.b808(t, midi(ch[0] - 24), s === 0 ? 0.95 : 0.7);
    if (s === 0 || s === 10) this.kick(t);
    if (s === 8) this.clap(t);
    if ((bar === 1 || bar === 3) && s >= 12) { const k = 0.8 + 0.1 * (s - 12); this.hat(t, 0.2 * k); this.hat(t + dur / 2, 0.14 * k); }
    else if (s % 2 === 0) this.hat(t, s % 4 === 0 ? 0.22 : 0.15);
    else if (Math.random() < 0.2) this.hat(t, 0.08);
    if (s % 2 === 0) {
      const pat = [0, 2, 1, 2, 0, 2, 1, 2][s >> 1];
      if (s % 4 !== 2 || bar % 2 === 1) this.bell(t, midi(ch[pat] + 12), 0.1);
    }
    // il pad segue l'accordo di ogni battuta
    if (s === 0) this.pad(t, ch, dur * 16);
  }
  playDrill(st, t, dur) {
    const bar = Math.floor(st / 16), s = st % 16, ci = bar % 4, root = midi(D_ROOT[ci]);
    // 808 sul ritmo 3-3-4-2 e, a fine battuta, la scivolata in su (di quinta nelle battute pari, d'ottava nelle dispari)
    if (s === 0 || s === 3 || s === 6 || s === 10) this.d808(t, root, s === 0 ? 0.42 : 0.35, (s === 6 ? 4 : s === 10 ? 2 : 3) * dur);
    if (s === 12) this.d808(t, root * Math.pow(2, (bar % 2 ? 12 : 7) / 12), 0.35, 4 * dur, true);
    // cassa insieme ai primi colpi di 808
    if (s === 0 || (s === 6 && bar % 2 === 0)) this.kick(t);
    // rullante sul terzo tempo; a fine frase quello in ritardo, tipico della drill, e un colpetto fantasma
    if (s === 8) this.snare(t, 0.62);
    if ((bar === 3 || bar === 7) && s === 14) this.snare(t, 0.5);
    if ((bar === 1 || bar === 5) && s === 11) this.snare(t, 0.2);
    // charleston "saltellanti" (3-3-2-2-2-2-2) con una terzina a fine battuta in quelle dispari
    const odd = bar % 2 === 1;
    if (odd && s === 12) { for (let k = 0; k < 3; k++) this.hat(t + (k * dur * 2) / 3, 0.23 + 0.06 * k, 1.08); }
    else if (odd && s === 13) { /* coperto dalla terzina */ }
    else if (s === 0 || s === 3 || s === 6 || s === 8 || s === 10 || s === 12 || s === 14) this.hat(t, s === 0 || s === 8 ? 0.38 : 0.28, 1.08);
    else if (Math.random() < 0.12) this.hat(t, 0.13, 1.08);
    // pianoforte scuro e coro
    for (const [ms, n] of D_MEL[bar]) if (ms === s) this.keys(t, midi(n), 0.12);
    if (s === 0) this.choir(t, D_CHORDS[ci], dur * 16);
  }
  env(g, t, a, peak, dec) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec); }
  // campione già pronto (cassa, clap, charleston)
  one(buf, t, v, dest, rate = 1) {
    const c = this.ctx, s = c.createBufferSource(), g = c.createGain();
    s.buffer = buf; s.playbackRate.value = rate; g.gain.value = v;
    s.connect(g); g.connect(dest); s.start(t);
  }
  // 808 monofonico: ogni nota spegne quella prima, così i bassi non si impastano
  b808(t, f, v) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain(), ch = c.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(f * 2.4, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.07);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.005);
    g.gain.setValueAtTime(v, t + 0.06); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.92);
    if (this.last808) { const p = this.last808.gain; p.setValueAtTime(1, t - 0.008); p.linearRampToValueAtTime(0, t + 0.004); }
    this.last808 = ch;
    o.connect(g); g.connect(ch); ch.connect(this.bass); o.start(t); o.stop(t + 1);
  }
  kick(t) {
    this.one(this.kickBuf, t, 0.8, this.kickBus);
    const g = this.duck.gain; g.setTargetAtTime(0.55, t, 0.004); g.setTargetAtTime(1, t + 0.07, 0.09);
  }
  noiseHit(t, type, freq, q, v, dec, dest) {
    const c = this.ctx, src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    src.buffer = this.noise; f.type = type; f.frequency.value = freq; f.Q.value = q;
    this.env(g, t, 0.002, v, dec);
    src.connect(f); f.connect(g); g.connect(dest || this.music);
    src.start(t, Math.random() * 0.5); src.stop(t + dec + 0.05);
  }
  clap(t) { this.one(this.clapBuf, t, 0.55, this.clapBus); }
  hat(t, v, rate = 1) { this.one(this.hatBuf, t, v * 0.62, this.hatBus, rate * (0.97 + Math.random() * 0.06)); }
  snare(t, v) { this.one(this.snareBuf, t, v, this.snareBus); }
  // 808 della drill: note lunghe che possono scivolare (glide) verso la nota dopo senza ripartire
  d808(t, f, v, len, glide) {
    const c = this.ctx, L = this.dLast;
    if (glide && L && L.end > t - 0.03) {
      L.o.frequency.cancelScheduledValues(t); L.o.frequency.setValueAtTime(L.f, t); L.o.frequency.exponentialRampToValueAtTime(f, t + 0.09);
      L.g.gain.cancelScheduledValues(t); L.g.gain.setValueAtTime(L.v * 0.7, t);
      L.g.gain.exponentialRampToValueAtTime(L.v * 0.55, t + len - 0.03); L.g.gain.exponentialRampToValueAtTime(0.0001, t + len + 0.12);
      L.f = f; L.end = t + len;
      return;
    }
    const o = c.createOscillator(), g = c.createGain(), ch = c.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(f * 2, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.045);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.005);
    g.gain.exponentialRampToValueAtTime(v * 0.65, t + len - 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + len + 0.12);
    if (this.last808) { const p = this.last808.gain; p.setValueAtTime(1, t - 0.008); p.linearRampToValueAtTime(0, t + 0.004); }
    this.last808 = ch; this.dLast = { o, g, f, v, end: t + len };
    o.connect(g); g.connect(ch); ch.connect(this.bass); o.start(t); o.stop(t + len + 2.5);
  }
  // pianoforte scuro della drill: triangoli appena scordati e un'armonica che si spegne presto; il filtro si chiude dopo il colpo
  keys(t, f, v) {
    const c = this.ctx, out = c.createGain(), lp = c.createBiquadFilter();
    lp.type = 'lowpass'; lp.Q.value = 0.5;
    lp.frequency.setValueAtTime(4200, t); lp.frequency.setTargetAtTime(1300, t + 0.01, 0.18);
    out.gain.value = v; lp.connect(out); out.connect(this.bellBus);
    for (const [type, m, a, tau, det] of [['triangle', 1, 0.7, 0.35, -5], ['triangle', 1, 0.7, 0.35, 5], ['sine', 2, 0.3, 0.16, 0]]) {
      const o = c.createOscillator(), g = c.createGain();
      o.type = type; o.frequency.value = f * m; o.detune.value = det;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(a, t + 0.004); g.gain.setTargetAtTime(0, t + 0.004, tau);
      o.connect(g); g.connect(lp); o.start(t); o.stop(t + 0.01 + tau * 7);
    }
  }
  // coro cupo: seghe scordate, un'ottava sotto, filtrate come una "o" cantata; entra piano e si apre in stereo
  choir(t, ch, len) {
    const c = this.ctx, g = c.createGain(), f1 = c.createBiquadFilter(), f2 = c.createBiquadFilter(), end = t + len + 0.4;
    f1.type = f2.type = 'bandpass'; f1.frequency.value = 480; f1.Q.value = 3.5; f2.frequency.value = 900; f2.Q.value = 5;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.12, t + 0.5); g.gain.linearRampToValueAtTime(0.09, t + len); g.gain.linearRampToValueAtTime(0.0001, end);
    f1.connect(g); f2.connect(g); g.connect(this.padBus);
    const L = this.panner(-0.5, f1), R = this.panner(0.5, f1); L.connect(f2); R.connect(f2);
    for (const n of ch) for (const [side, dt] of [[L, -9], [R, 9]]) {
      const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = midi(n - 12); o.detune.value = dt + (Math.random() - 0.5) * 6;
      o.connect(side); o.start(t); o.stop(end + 0.05);
    }
  }
  // campanella: le parziali acute si spengono prima, la fondamentale è doppia e appena scordata (effetto coro)
  bell(t, f, v) {
    const c = this.ctx, out = c.createGain(); out.gain.value = v * 1.6; out.connect(this.bellBus);
    for (const [m, a, tau, det] of [[1, 0.55, 0.11, -3], [1, 0.55, 0.11, 3], [2.01, 0.4, 0.065, 0], [3.98, 0.17, 0.035, 0], [7.9, 0.07, 0.01, 0]]) {
      const o = c.createOscillator(), g = c.createGain();
      o.type = 'sine'; o.frequency.value = f * m; o.detune.value = det;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(a, t + 0.003); g.gain.setTargetAtTime(0, t + 0.003, tau);
      o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.01 + tau * 8);
    }
  }
  // pad: due seghe scordate per nota, aperte a destra e sinistra, filtrate e morbide
  pad(t, ch, len) {
    const c = this.ctx, g = c.createGain(), lp = c.createBiquadFilter(), end = t + len + 0.3;
    lp.type = 'lowpass'; lp.Q.value = 0.6;
    lp.frequency.setValueAtTime(700, t); lp.frequency.linearRampToValueAtTime(1500, t + len * 0.5); lp.frequency.linearRampToValueAtTime(1000, t + len);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.04, t + 0.35); g.gain.linearRampToValueAtTime(0.028, t + len); g.gain.linearRampToValueAtTime(0.0001, end);
    lp.connect(g); g.connect(this.padBus);
    const L = this.panner(-0.55, lp), R = this.panner(0.55, lp);
    for (const n of ch) for (const [side, dt] of [[L, -7], [R, 7]]) {
      const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = midi(n); o.detune.value = dt + (Math.random() - 0.5) * 4;
      o.connect(side); o.start(t); o.stop(end + 0.05);
    }
  }
  // ---- effetti ----
  tone(f0, f1, dur, type = 'sine', v = 0.3, delay = 0) {
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    this.env(g, t, 0.004, v, dur);
    o.connect(g); g.connect(this.sfx); o.start(t); o.stop(t + dur + 0.05);
  }
  whoosh(f0, f1, dur, v = 0.25) {
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime, src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    src.buffer = this.noise; f.type = 'bandpass'; f.Q.value = 1.2;
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    this.env(g, t, 0.01, v, dur);
    src.connect(f); f.connect(g); g.connect(this.sfx); src.start(t); src.stop(t + dur + 0.05);
  }
  coin() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime; if (now - this.lastCoin < 0.045) return; this.lastCoin = now;
    this.tone(1320, 1320, 0.06, 'square', 0.07); this.tone(1980, 1980, 0.1, 'square', 0.06, 0.05);
  }
  jump() { this.whoosh(500, 2200, 0.2, 0.22); }
  slide() { this.whoosh(1800, 300, 0.32, 0.22); }
  lane() { this.whoosh(900, 1500, 0.1, 0.1); }
  turn() { this.whoosh(700, 2400, 0.22, 0.2); }
  stumble() { this.tone(160, 60, 0.2, 'sine', 0.5); this.whoosh(400, 150, 0.2, 0.25); }
  crash() { if (!this.ctx) return; this.tone(120, 40, 0.5, 'sawtooth', 0.35); this.noiseHit(this.ctx.currentTime, 'lowpass', 900, 0.5, 0.7, 0.45, this.sfx); }
  splash() { if (!this.ctx) return; this.noiseHit(this.ctx.currentTime, 'lowpass', 1400, 0.4, 0.6, 0.7, this.sfx); this.tone(300, 80, 0.4, 'sine', 0.2); }
  power() { [0, 4, 7, 12].forEach((n, i) => this.tone(midi(72 + n), midi(72 + n), 0.12, 'triangle', 0.18, i * 0.06)); }
  shield() { this.tone(900, 300, 0.25, 'triangle', 0.25); this.whoosh(3000, 800, 0.3, 0.2); }
  viral() { [0, 7, 12, 16, 19].forEach((n, i) => this.tone(midi(79 + n), midi(79 + n), 0.09, 'sine', 0.15, i * 0.045)); }
  tram() { for (const d of [0, 0.32]) { this.tone(1046, 1046, 0.5, 'sine', 0.22, d); this.tone(2093, 2093, 0.4, 'sine', 0.1, d); this.tone(3135, 3135, 0.25, 'sine', 0.05, d); } }
  pigeons() { if (!this.ctx) return; const t = this.ctx.currentTime; for (let k = 0; k < 9; k++) this.noiseHit(t + k * 0.05 + Math.random() * 0.02, 'bandpass', 1700 + Math.random() * 900, 1.5, 0.3, 0.04, this.sfx); }
  click() { this.tone(660, 880, 0.05, 'triangle', 0.15); }
  caught() { [0, -3, -7].forEach((n, i) => this.tone(midi(60 + n), midi(60 + n), 0.3, 'sawtooth', 0.12, i * 0.16)); }
  // pestone sulla scarpa: un tonfo secco
  stomp() { if (!this.ctx) return; const t = this.ctx.currentTime; this.noiseHit(t, 'lowpass', 380, 0.7, 0.6, 0.14, this.sfx); this.tone(140, 55, 0.16, 'sine', 0.55); }
  // il "bip" della censura (sopra la parolaccia)
  bleep(delay = 0) {
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain();
    o.type = 'sine'; o.frequency.value = 1000;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.2, t + 0.012);
    g.gain.setValueAtTime(0.2, t + 0.36); g.gain.linearRampToValueAtTime(0.0001, t + 0.38);
    o.connect(g); g.connect(this.sfx); o.start(t); o.stop(t + 0.42);
  }
  // botte della rissa
  punch() { if (!this.ctx) return; const t = this.ctx.currentTime; this.noiseHit(t, 'lowpass', 900 + Math.random() * 600, 0.7, 0.55, 0.08, this.sfx); this.tone(170 + Math.random() * 50, 55, 0.11, 'sine', 0.5); }
  bonk() { this.tone(900, 380, 0.13, 'square', 0.09); this.tone(1800, 760, 0.1, 'sine', 0.05); this.punch(); }
  dust() { this.whoosh(1800, 260, 0.45, 0.32); this.punch(); }
  scratch() { this.tone(1500, 80, 0.38, 'sawtooth', 0.12); this.whoosh(3200, 180, 0.38, 0.32); }
  footstep() { if (!this.ctx) return; this.noiseHit(this.ctx.currentTime, 'lowpass', 280, 0.6, 0.14, 0.07, this.sfx); }
  // coltello che scatta: fruscio metallico e un "ehi!" ruvido
  knife() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.noiseHit(t, 'highpass', 5200, 0.7, 0.4, 0.22, this.sfx);
    this.tone(2500, 3600, 0.3, 'sine', 0.12); this.tone(5200, 6400, 0.26, 'sine', 0.05);
    this.tone(330, 230, 0.2, 'sawtooth', 0.12, 0.05); this.tone(495, 345, 0.18, 'square', 0.05, 0.05);
  }
  // rapina: le monete che se ne vanno (arpeggio che scende)
  robbed() { [12, 7, 4, 0, -5].forEach((n, i) => this.tone(midi(84 + n), midi(84 + n) * 0.97, 0.09, 'triangle', 0.16, i * 0.05)); this.whoosh(2400, 600, 0.3, 0.18); }
  // rallentatore: un tonfo profondo che scende, e alla fine un risucchio che sale
  slowIn() { this.tone(220, 45, 0.9, 'sine', 0.45); this.whoosh(1600, 120, 0.8, 0.3); }
  slowOut() { this.whoosh(150, 2200, 0.45, 0.26); }
  smash() { if (!this.ctx) return; this.noiseHit(this.ctx.currentTime, 'bandpass', 900, 0.8, 0.45, 0.15, this.sfx); }
}
