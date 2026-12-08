// Musica trap e suoni generati con Web Audio: niente file esterni
const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);
const CHORDS = [[57, 60, 64], [53, 57, 60], [50, 53, 57], [52, 56, 59]];

export class Sound {
  constructor() { this.ctx = null; this.on = true; this.playing = false; this.prox = 0; this.lastCoin = 0; }
  init() {
    if (this.ctx) { this.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try { this.ctx = new AC(); } catch (e) { this.ctx = null; return; }
    const c = this.ctx;
    this.master = c.createGain(); this.master.gain.value = this.on ? 0.9 : 0; this.master.connect(c.destination);
    this.comp = c.createDynamicsCompressor(); this.comp.threshold.value = -14; this.comp.ratio.value = 4; this.comp.connect(this.master);
    this.music = c.createGain(); this.music.gain.value = 0.25;
    this.filter = c.createBiquadFilter(); this.filter.type = 'lowpass'; this.filter.frequency.value = 900; this.filter.Q.value = 0.8;
    this.music.connect(this.filter); this.filter.connect(this.comp);
    this.sfx = c.createGain(); this.sfx.gain.value = 0.75; this.sfx.connect(this.comp);
    const len = c.sampleRate;
    this.noise = c.createBuffer(1, len, c.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.shaper = c.createWaveShaper();
    const curve = new Float32Array(256);
    for (let i = 0; i < 256; i++) { const x = (i / 128) - 1; curve[i] = Math.tanh(x * 2.2); }
    this.shaper.curve = curve; this.shaper.connect(this.music);
    this.step = 0; this.nextT = c.currentTime + 0.1; this.bpm = 140;
    this.timer = setInterval(() => this.schedule(), 30);
    this.resume();
  }
  resume() { if (this.ctx && this.ctx.state !== 'running') this.ctx.resume().catch(() => {}); }
  setOn(on) {
    this.on = on;
    if (this.master) this.master.gain.setTargetAtTime(on ? 0.9 : 0, this.ctx.currentTime, 0.05);
  }
  startMusic() { if (!this.ctx) return; if (!this.playing) { this.playing = true; this.nextT = Math.max(this.nextT, this.ctx.currentTime + 0.05); } }
  stopMusic() { this.playing = false; }
  // vicinanza dei maranza: 0 lontani, 1 addosso
  setProx(p) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.music.gain.setTargetAtTime(0.16 + 0.5 * p, t, 0.25);
    this.filter.frequency.setTargetAtTime(700 + 9000 * Math.pow(p, 1.4), t, 0.25);
  }
  schedule() {
    if (!this.ctx || !this.playing) return;
    const c = this.ctx;
    const dur = 60 / this.bpm / 4;
    if (this.nextT < c.currentTime - 0.2) this.nextT = c.currentTime + 0.02;
    while (this.nextT < c.currentTime + 0.14) {
      this.playStep(this.step, this.nextT, dur);
      this.nextT += dur; this.step = (this.step + 1) % 64;
    }
  }
  playStep(st, t, dur) {
    const bar = Math.floor(st / 16), s = st % 16, ch = CHORDS[bar];
    if (s === 0 || s === 7 || s === 10 || (bar === 3 && s === 14)) this.b808(t, midi(ch[0] - 24), s === 0 ? 0.95 : 0.7);
    if (s === 0 || s === 10) this.kick(t);
    if (s === 8) this.clap(t);
    if ((bar === 1 || bar === 3) && s >= 12) { this.hat(t, 0.2); this.hat(t + dur / 2, 0.14); }
    else if (s % 2 === 0) this.hat(t, s % 4 === 0 ? 0.22 : 0.15);
    else if (Math.random() < 0.2) this.hat(t, 0.08);
    if (s % 2 === 0) {
      const pat = [0, 2, 1, 2, 0, 2, 1, 2][s >> 1];
      if (s % 4 !== 2 || bar % 2 === 1) this.bell(t, midi(ch[pat] + 12), 0.1);
    }
    if (s === 0 && bar === 0) this.pad(t, ch, dur * 64);
  }
  env(g, t, a, peak, dec) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec); }
  b808(t, f, v) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(f * 2.4, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.07);
    this.env(g, t, 0.005, v, 0.85);
    o.connect(g); g.connect(this.shaper); o.start(t); o.stop(t + 1);
  }
  kick(t) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
    this.env(g, t, 0.002, 0.7, 0.16);
    o.connect(g); g.connect(this.music); o.start(t); o.stop(t + 0.2);
  }
  noiseHit(t, type, freq, q, v, dec, dest) {
    const c = this.ctx, src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    src.buffer = this.noise; f.type = type; f.frequency.value = freq; f.Q.value = q;
    this.env(g, t, 0.002, v, dec);
    src.connect(f); f.connect(g); g.connect(dest || this.music);
    src.start(t, Math.random() * 0.5); src.stop(t + dec + 0.05);
  }
  clap(t) { for (let k = 0; k < 3; k++) this.noiseHit(t + k * 0.011, 'bandpass', 1300, 1.2, 0.55, 0.12); }
  hat(t, v) { this.noiseHit(t, 'highpass', 8200, 0.7, v, 0.035); }
  bell(t, f, v) {
    const c = this.ctx, g = c.createGain();
    this.env(g, t, 0.004, v, 0.45);
    for (const [m, a] of [[1, 1], [2.01, 0.4], [3.98, 0.15]]) {
      const o = c.createOscillator(), og = c.createGain(); og.gain.value = a;
      o.type = 'sine'; o.frequency.value = f * m; o.connect(og); og.connect(g); o.start(t); o.stop(t + 0.5);
    }
    g.connect(this.music);
  }
  pad(t, ch, len) {
    const c = this.ctx, g = c.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.05, t + 0.8); g.gain.linearRampToValueAtTime(0.0001, t + len);
    for (const n of ch) { const o = c.createOscillator(); o.type = 'triangle'; o.frequency.value = midi(n); o.detune.value = (Math.random() - 0.5) * 12; o.connect(g); o.start(t); o.stop(t + len); }
    g.connect(this.music);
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
  smash() { if (!this.ctx) return; this.noiseHit(this.ctx.currentTime, 'bandpass', 900, 0.8, 0.45, 0.15, this.sfx); }
}
