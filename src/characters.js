import * as THREE from 'three';
import { GeoBuilder, M, PRIM, capsule } from './geo.js';
import { MAT } from './materials.js';
import { makeToonRig } from './toon/toon.js';

// Tutti i personaggi sono scolpiti (src/toon); qui restano pose, animazioni, piccioni e oggetti in mano
let SHADOW_GEO = null;
function part(fn) { const g = new GeoBuilder({ colors: true }); fn(g); return g.build(); }

export function makeShadow(size = 0.95) {
  if (!SHADOW_GEO) SHADOW_GEO = new THREE.PlaneGeometry(1, 1);
  const m = new THREE.Mesh(SHADOW_GEO, MAT.shadow);
  m.rotation.x = -Math.PI / 2;
  m.scale.set(size, size, size);
  m.renderOrder = 1;
  return m;
}

export function makeRig(sp, opts) {
  return makeToonRig(sp, opts);
}

const JOINTS = ['torso', 'head', 'shL', 'shR', 'elL', 'elR', 'hipL', 'hipR', 'knL', 'knR'];

// ---- strumenti per movimenti naturali ----
// rumore morbido che non si ripete mai (i movimenti a seno puro sembrano da robot)
function hash1(i) { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
export function nz(t) { const i = Math.floor(t), f = t - i, u = f * f * f * (f * (f * 6 - 15) + 10); return (hash1(i) + (hash1(i + 1) - hash1(i)) * u) * 2 - 1; }
const sstep = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
// arriva a 1 con un piccolo rimbalzo, come un gesto fatto di slancio
export function snap(x, k = 1) { if (x <= 0) return 0; if (x >= 1.2) return 1; return 1 - Math.exp(-9 * x / k) * (Math.cos(11 * x / k) + 0.8 * Math.sin(11 * x / k)); }
// curva ciclica (10 campioni su un passo completo) letta con Catmull-Rom
function cyc(tab, f) {
  const n = tab.length, x = (((f % 1) + 1) % 1) * n, i = Math.floor(x), u = x - i;
  const a = tab[(i + n - 1) % n], b = tab[i], c = tab[(i + 1) % n], d = tab[(i + 2) % n];
  return 0.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u * u * u);
}
// chi sta fermo non è mai fermo: respira, sposta il peso da una gamba all'altra, muove un po' la testa
export function alive(r, t, seed = 0, k = 1) {
  const br = Math.sin(t * 1.5 + seed * 2.3);
  r.torso.rotation.x += br * 0.012 * k;
  r.shL.rotation.z -= br * 0.012 * k; r.shR.rotation.z += br * 0.012 * k;
  const w = nz(t * 0.21 + seed * 7.3);
  r.hips.rotation.z += w * 0.035 * k; r.hipL.rotation.z -= w * 0.035 * k; r.hipR.rotation.z -= w * 0.035 * k;
  r.knL.rotation.x -= Math.max(0, w) * 0.12 * k; r.knR.rotation.x -= Math.max(0, -w) * 0.12 * k;
  r.torso.rotation.z -= w * 0.02 * k;
  r.head.rotation.x += nz(t * 0.33 + seed * 3.1) * 0.05 * k; r.head.rotation.y += nz(t * 0.26 + seed * 5.7) * 0.12 * k;
}
const D = Math.PI / 180;
// curve delle articolazioni prese dall'andatura umana (gamba destra, 0 = appoggio del tallone)
const RUN_HIP = [30, 22, 10, -3, -12, -8, 8, 26, 42, 40].map((v) => v * D * 1.1);
const RUN_KNEE = [22, 38, 34, 24, 20, 50, 85, 100, 78, 40].map((v) => v * D * 1.1);
const WALK_HIP = [25, 22, 14, 5, -5, -12, -8, 8, 20, 26].map((v) => v * D);
const WALK_KNEE = [5, 16, 14, 8, 5, 12, 38, 58, 35, 10].map((v) => v * D);
export function resetPose(r) {
  for (const k of JOINTS) r[k].rotation.set(0, 0, 0);
  r.body.rotation.set(0, 0, 0); r.body.position.set(0, 0, 0);
  r.hips.position.set(0, 0.92, 0); r.hips.rotation.set(0, 0, 0);
}
// Corsa: curve vere di anca e ginocchio, il bacino ruota con la gamba che va avanti e le spalle al contrario,
// la testa resta ferma; il corpo è più basso a metà appoggio e più alto in volo. Ogni passo è un po' diverso.
export function poseRun(r, ph, k = 1) {
  const f = ph / (Math.PI * 2), v = 1 + 0.06 * nz(f * 0.9 + (r.seed || 0));
  const hR = cyc(RUN_HIP, f) * k * v, hL = cyc(RUN_HIP, f + 0.5) * k * v;
  const pel = (hR - hL) * 0.16, bob = Math.cos(Math.PI * 4 * (f - 0.12)), side = Math.cos(Math.PI * 2 * (f - 0.12));
  r.body.rotation.set(0, 0, 0); r.body.position.set(0, 0, 0);
  r.hips.position.set(0, 0.89 - 0.028 * bob * k, 0);
  r.hips.rotation.set(0, pel, 0.045 * side * k);
  r.hipR.rotation.set(hR, 0, 0); r.hipL.rotation.set(hL, 0, 0);
  r.knR.rotation.set(-cyc(RUN_KNEE, f) * k, 0, 0); r.knL.rotation.set(-cyc(RUN_KNEE, f + 0.5) * k, 0, 0);
  r.torso.rotation.set(-(0.2 + 0.025 * bob) * k, -pel * 1.6, -0.02 * side * k);
  r.head.rotation.set((0.19 + 0.02 * bob) * k, pel * 0.6, 0);
  // braccia piegate: la sinistra va avanti con la gamba destra; avanti si piegano di più
  const aL = Math.cos(Math.PI * 2 * (f - 0.8)) * v, aR = -aL, a2 = 0.1 * Math.cos(Math.PI * 4 * (f - 0.8));
  r.shL.rotation.set((0.05 + 0.6 * aL + a2) * k, 0, -0.1 + 0.05 * Math.max(0, aL)); r.elL.rotation.set((1.45 + 0.22 * aL) * k, 0, 0);
  r.shR.rotation.set((0.05 + 0.6 * aR + a2) * k, 0, 0.1 - 0.05 * Math.max(0, aR)); r.elR.rotation.set((1.45 + 0.22 * aR) * k, 0, 0);
}
// quale gamba è davanti (0 = sinistra) e da che punto della corsa si riparte atterrando su quella
export function runLead(ph) { const f = ph / (Math.PI * 2); return cyc(RUN_HIP, f + 0.5) > cyc(RUN_HIP, f) ? 0 : 1; }
export const runLand = (lead) => (lead ? 0 : Math.PI);
// Salto continuo: p va da 0 (stacco) a 1 (atterraggio) e la posa scorre tra cinque momenti senza scatti.
// Le braccia seguono la parabola con un attimo di ritardo (quella dietro di più), senza gesti a ripetizione.
// lead = 1 se stacca la gamba destra (la posa viene specchiata).
const JUMP_K = [
  //  hipL   knL    hipR   knR    shLx  shLz   elL   shRx   shRz  elR   torso  head
  [0.9, -1.0, -0.38, -0.28, 1.4, -0.2, 0.8, -0.5, 0.22, 0.55, -0.24, 0.2],
  [1.15, -1.5, -0.05, -0.95, 1.95, -0.45, 0.6, 0.9, 0.55, 0.8, -0.12, 0.13],
  [1.2, -1.75, 0.55, -1.6, 1.5, -0.8, 0.75, 1.3, 0.85, 0.75, -0.05, 0.06],
  [0.85, -1.05, 0.35, -0.75, 0.95, -0.95, 0.85, 0.85, 1.0, 0.85, -0.1, 0.1],
  [0.45, -0.38, 0.08, -0.28, 0.5, -0.6, 0.9, 0.55, 0.6, 0.9, -0.22, 0.17],
];
const _jk = new Float32Array(12);
function jumpKeys(p) {
  const n = JUMP_K.length - 1, f = Math.min(Math.max(p, 0), 1) * n, i = Math.min(n - 1, Math.floor(f)), u = f - i;
  const a = JUMP_K[Math.max(0, i - 1)], b = JUMP_K[i], c = JUMP_K[i + 1], d = JUMP_K[Math.min(n, i + 2)];
  const u2 = u * u, u3 = u2 * u;
  for (let j = 0; j < 12; j++) _jk[j] = 0.5 * (2 * b[j] + (c[j] - a[j]) * u + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * u2 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * u3);
  return _jk;
}
export function poseJumpArc(r, p, t, lead = 0) {
  // gambe e busto seguono il salto; le braccia arrivano con un attimo di ritardo, quella dietro ancora di più
  const kl = jumpKeys(p).slice(), ka = jumpKeys(p - 0.06).slice(), kb = jumpKeys(p - 0.11);
  const m = lead ? -1 : 1, L = lead ? 'R' : 'L', R = lead ? 'L' : 'R', n = nz(t * 2.2 + 3) * 0.05;
  r.body.rotation.set(0, 0, 0); r.body.position.set(0, 0, 0);
  r.hips.position.set(0, 0.92, 0); r.hips.rotation.set(0, -0.08 * m, 0);
  r['hip' + L].rotation.set(kl[0], 0, -0.04 * m); r['kn' + L].rotation.set(kl[1], 0, 0);
  r['hip' + R].rotation.set(kl[2], 0, 0.05 * m); r['kn' + R].rotation.set(kl[3], 0, 0);
  r['sh' + L].rotation.set(ka[4] + n, 0, ka[5] * m); r['el' + L].rotation.set(ka[6], 0, 0);
  r['sh' + R].rotation.set(kb[7] - n, 0, kb[8] * m); r['el' + R].rotation.set(kb[9], 0, 0);
  r.torso.rotation.set(kl[10], 0.1 * m, nz(t * 1.7) * 0.03);
  r.head.rotation.set(kl[11], -0.06 * m, 0);
}
// vecchia firma: salita o discesa
export function poseJump(r, up) { poseJumpArc(r, up ? 0.3 : 0.7, 0); }
// Scivolata: q va da 0 a 1. Si abbassa, la mano sinistra struscia per terra, la destra tiene l'equilibrio,
// e verso la fine si raddrizza un po' per rialzarsi.
export function poseSlide(r, t, q = 0.5) {
  const dip = Math.sin(Math.PI * Math.min(1, q * 1.15)), n1 = nz(t * 3.1), n2 = nz(t * 2.3 + 9);
  r.body.rotation.set(0.9 + 0.14 * dip, 0, n1 * 0.015); r.body.position.set(0, 0.1, 0.3);
  r.hips.position.set(0, 0.92, 0); r.hips.rotation.set(0, 0, 0);
  r.hipL.rotation.set(0.6 + 0.05 * dip, 0, -0.04); r.knL.rotation.set(-0.12, 0, 0);
  r.hipR.rotation.set(0.32, 0, 0.06); r.knR.rotation.set(-0.55 - 0.15 * dip, 0, 0);
  r.torso.rotation.set(-0.38 - 0.06 * dip, n2 * 0.04, 0); r.head.rotation.set(-0.42 + 0.04 * dip, n1 * 0.05, 0);
  r.shL.rotation.set(-0.5 + n1 * 0.04, 0, -0.7 + n2 * 0.04); r.elL.rotation.set(0.3, 0, 0);
  r.shR.rotation.set(0.95 + n2 * 0.08, 0, 0.45 + n1 * 0.06); r.elR.rotation.set(0.6 + n1 * 0.06, 0, 0);
}
// atterraggio: per un attimo le gambe ammortizzano e le braccia si aprono (e: 0..1, si somma alla posa)
export function landImpact(r, e) {
  if (e <= 0) return;
  r.hips.position.y -= 0.065 * e;
  r.hipL.rotation.x += 0.26 * e; r.hipR.rotation.x += 0.26 * e;
  r.knL.rotation.x -= 0.46 * e; r.knR.rotation.x -= 0.46 * e;
  r.torso.rotation.x -= 0.16 * e; r.head.rotation.x += 0.1 * e;
  r.shL.rotation.z -= 0.25 * e; r.shR.rotation.z += 0.25 * e;
  r.elL.rotation.x += 0.15 * e; r.elR.rotation.x += 0.15 * e;
}
export function poseIdle(r, t) {
  resetPose(r);
  r.shL.rotation.set(0.05, 0, -0.09); r.shR.rotation.set(0.05, 0, 0.09);
  r.elL.rotation.x = 0.2; r.elR.rotation.x = 0.16;
  alive(r, t, 0, 1);
}
// soldati: di guardia, saluto militare, applauso
export function poseGuard(r, t) {
  resetPose(r);
  r.hipL.rotation.z = -0.06; r.hipR.rotation.z = 0.06;
  r.shL.rotation.set(-0.1, 0, -0.08); r.shR.rotation.set(-0.1, 0, 0.08);
  r.elL.rotation.x = 0.3; r.elR.rotation.x = 0.3;
  alive(r, t, 1.3, 0.6);
  r.head.rotation.y += nz(t * 0.17 + 4) * 0.35;
}
export function poseSalute(r, t) {
  resetPose(r);
  r.hipL.rotation.z = -0.03; r.hipR.rotation.z = 0.03;
  r.head.rotation.set(-0.04, 0, 0);
  r.shR.rotation.set(1.825, 0.436, 0.176); r.elR.rotation.x = 1.7;
  r.shL.rotation.set(0.02, 0, -0.06); r.elL.rotation.x = 0.06;
  alive(r, t, 2.2, 0.3);
}
export function poseClap(r, t) {
  resetPose(r);
  const k = Math.abs(Math.sin(t * 8));
  r.torso.rotation.x = 0.04;
  r.head.rotation.set(0.08, Math.sin(t * 2) * 0.12, 0);
  r.shL.rotation.set(1.05, 0, 0.3 + 0.22 * k); r.shR.rotation.set(1.05, 0, -0.3 - 0.22 * k);
  r.elL.rotation.x = 1.25; r.elR.rotation.x = 1.25;
}
// arrabbiato: piegato in avanti, pugni chiusi, spalle alte; ogni tanto stringe il pugno o scatta col braccio
export function poseAngry(r, t) {
  resetPose(r);
  const n = nz(t * 0.7), g = Math.max(0, nz(t * 0.5 + 7));
  r.torso.rotation.set(-0.14 + nz(t * 0.45 + 3) * 0.03, n * 0.12, 0);
  r.head.rotation.set(0.04 + nz(t * 0.9 + 1) * 0.04, -n * 0.08 + nz(t * 0.6 + 5) * 0.1, 0);
  r.shL.rotation.set(0.5 + g * 0.35, 0, -0.55); r.shR.rotation.set(0.45 + g * 0.15, 0, 0.55);
  r.elL.rotation.x = 1.6; r.elR.rotation.x = 1.7 - g * 0.3;
  r.hipL.rotation.z = -0.08; r.hipR.rotation.z = 0.08;
  alive(r, t, 2.1, 0.7);
}
export function posePoint(r, t) {
  resetPose(r);
  r.torso.rotation.set(-0.2, 0.15, 0);
  r.head.rotation.set(-0.3, 0.1, 0);
  r.shR.rotation.set(1.0 + nz(t * 1.3) * 0.06, 0, 0.12); r.elR.rotation.x = 0.05;
  r.shL.rotation.set(0.25, 0, -0.55); r.elL.rotation.x = 1.8;
  r.hipR.rotation.x = 0.25; r.knR.rotation.x = -0.1;
  alive(r, t, 3.3, 0.5);
}
export function poseScared(r, t) {
  resetPose(r);
  const tr = nz(t * 9) * 0.03;
  r.torso.rotation.set(0.12, 0, 0);
  r.head.rotation.set(-0.05, nz(t * 1.1) * 0.15, 0);
  r.shL.rotation.set(1.8 + tr, 0, -0.5); r.shR.rotation.set(1.8 - tr, 0, 0.5);
  r.elL.rotation.x = 1.6; r.elR.rotation.x = 1.6;
  r.knL.rotation.x = -0.2; r.knR.rotation.x = -0.2; r.hipL.rotation.x = 0.1; r.hipR.rotation.x = 0.1;
  r.hips.position.y = 0.9;
  alive(r, t, 4.1, 0.4);
}
// inciampo: u va da 0 a 1. Il busto va avanti e le braccia scattano avanti per riprendere l'equilibrio
export function poseStumble(r, u) {
  const a = Math.sin(Math.PI * Math.min(1, u * 1.5));
  r.torso.rotation.x = -0.55; r.head.rotation.x = 0.45;
  r.shL.rotation.set(1.1 + 0.65 * a, 0, -0.6 - 0.35 * a); r.shR.rotation.set(0.8 + 0.85 * a, 0, 0.75 + 0.25 * a);
  r.elL.rotation.x = 0.5; r.elR.rotation.x = 0.75;
}
// Ammorbidisce i cambi di posa: ogni giunto insegue la posa appena calcolata (a = 1 - e^(-dt*velocità)).
// La memoria sta sulla rig; resetSmooth la azzera (la posa successiva viene presa così com'è).
export function smoothRig(r, a) {
  let m = r._sm;
  if (!m) { m = r._sm = new Float32Array(JOINTS.length * 3 + 12); a = 1; }
  let i = 0;
  const sm = (o) => {
    const x = m[i] + (o.x - m[i]) * a, y = m[i + 1] + (o.y - m[i + 1]) * a, z = m[i + 2] + (o.z - m[i + 2]) * a;
    m[i] = x; m[i + 1] = y; m[i + 2] = z; o.set(x, y, z); i += 3;
  };
  for (const k of JOINTS) sm(r[k].rotation);
  sm(r.body.rotation); sm(r.body.position); sm(r.hips.position); sm(r.hips.rotation);
}
export function resetSmooth(r) { r._sm = null; }
// Pose come array di numeri, per mescolarle: giunti, corpo e bacino.
export const POSE_LEN = JOINTS.length * 3 + 12;
export function capturePose(r, b) {
  let i = 0;
  for (const k of JOINTS) { const o = r[k].rotation; b[i++] = o.x; b[i++] = o.y; b[i++] = o.z; }
  for (const o of [r.body.rotation, r.body.position, r.hips.position, r.hips.rotation]) { b[i++] = o.x; b[i++] = o.y; b[i++] = o.z; }
  return b;
}
export function applyPose(r, b) {
  let i = 0;
  for (const k of JOINTS) { r[k].rotation.set(b[i], b[i + 1], b[i + 2]); i += 3; }
  for (const o of [r.body.rotation, r.body.position, r.hips.position, r.hips.rotation]) { o.set(b[i], b[i + 1], b[i + 2]); i += 3; }
}
// ritardo di ogni parte nelle dissolvenze (in frazioni della durata): così il corpo non si muove tutto insieme
const LAG = new Float32Array(POSE_LEN);
{
  const d = { torso: 0.04, head: 0, shL: 0.12, shR: 0.12, elL: 0.2, elR: 0.2, hipL: 0.07, hipR: 0.07, knL: 0.09, knR: 0.09 };
  JOINTS.forEach((k, j) => LAG.fill(d[k], j * 3, j * 3 + 3));
  LAG.fill(0.05, JOINTS.length * 3, POSE_LEN);
}
export function mixPose(a, b, w) { for (let i = 0; i < POSE_LEN; i++) a[i] += (b[i] - a[i]) * w; return a; }
// Dissolvenza tra stati (corsa, salto, scivolata...): quando lo stato cambia si fotografa la posa
// che si vede in quel momento e si scivola verso la posa nuova, che intanto continua ad animarsi.
// Uso: go(r, 'stato', durata) prima di scrivere la posa, end(r, dt) dopo.
export class Blend {
  constructor() { this.key = null; this.from = new Float32Array(POSE_LEN); this.live = new Float32Array(POSE_LEN); this.t = 1; this.dur = 0; }
  go(r, key, dur) {
    if (key === this.key) return;
    const first = this.key === null;
    this.key = key;
    if (first || dur <= 0) { this.t = 1; return; }
    // se si cambia stato a metà di una dissolvenza si riparte da quello che si vede adesso
    capturePose(r, this.from); this.t = 0; this.dur = dur;
  }
  end(r, dt) {
    if (this.t >= 1) return;
    this.t = Math.min(1, this.t + dt / this.dur);
    const u = this.t * 1.25;
    capturePose(r, this.live);
    for (let i = 0; i < POSE_LEN; i++) { const x = Math.min(1, Math.max(0, u - LAG[i])); this.live[i] = this.from[i] + (this.live[i] - this.from[i]) * x * x * (3 - 2 * x); }
    applyPose(r, this.live);
  }
  reset() { this.key = null; this.t = 1; }
}
// steso a terra sulla schiena, braccia e gambe larghe: dopo le botte
export function poseKO(r, t) {
  resetPose(r);
  r.body.rotation.set(1.5, 0, 0); r.body.position.set(0, 0.16, 0);
  r.head.rotation.set(-0.25, Math.sin(t * 2.2) * 0.35, 0.2);
  r.shL.rotation.set(1.2, 0, -1.25); r.shR.rotation.set(1.3, 0, 1.2);
  r.elL.rotation.x = 0.5; r.elR.rotation.x = 0.35;
  r.hipL.rotation.set(0.15, 0, -0.35); r.hipR.rotation.set(0.45, 0, 0.3); r.knR.rotation.x = -0.9;
}
export function poseFall(r, t) {
  resetPose(r);
  const k = Math.min(1, t * 2.5);
  r.body.rotation.set(-1.45 * k, 0, 0); r.body.position.set(0, 0.12 * k, -0.55 * k);
  r.shL.rotation.set(2.6, 0, -0.6); r.shR.rotation.set(2.4, 0, 0.7);
  r.hipL.rotation.x = 0.3; r.knL.rotation.x = -0.6; r.hipR.rotation.x = -0.2;
}
export function poseDance(r, t, style) {
  resetPose(r);
  const b = t * Math.PI * 2 * (128 / 60) / 2;
  const s = Math.sin(b), a = Math.abs(Math.sin(b));
  if (style === 0) {
    r.hips.position.y = 0.92 - a * 0.07;
    r.hipL.rotation.x = 0.15 + a * 0.2; r.hipR.rotation.x = 0.15 + a * 0.2;
    r.knL.rotation.x = -0.3 - a * 0.4; r.knR.rotation.x = -0.3 - a * 0.4;
    r.shL.rotation.set(2.7 + s * 0.25, 0, -0.35 - s * 0.35); r.shR.rotation.set(2.7 - s * 0.25, 0, 0.35 - s * 0.35);
    r.elL.rotation.x = 0.35; r.elR.rotation.x = 0.35;
    r.torso.rotation.z = Math.sin(b / 2) * 0.16; r.head.rotation.z = s * 0.12;
  } else if (style === 1) {
    r.hips.rotation.z = Math.sin(b / 2) * 0.12;
    r.torso.rotation.set(0, Math.sin(b / 2) * 0.45, -Math.sin(b / 2) * 0.1);
    r.shR.rotation.set(1.5, 0, 0.3 + s * 0.35); r.elR.rotation.x = 0.2;
    r.shL.rotation.set(0.4, 0, -0.3 - a * 0.4); r.elL.rotation.x = 1.6;
    r.knL.rotation.x = -0.2 - a * 0.3; r.hipL.rotation.x = 0.1 + a * 0.15;
    r.head.rotation.y = -Math.sin(b / 2) * 0.3;
  } else {
    r.hipL.rotation.x = s * 0.45; r.hipR.rotation.x = -s * 0.45;
    r.knL.rotation.x = -0.35 - Math.max(0, s) * 0.5; r.knR.rotation.x = -0.35 - Math.max(0, -s) * 0.5;
    r.shL.rotation.set(1.3, 0, -0.3 + s * 0.7); r.shR.rotation.set(1.3, 0, 0.3 + s * 0.7);
    r.elL.rotation.x = 0.7; r.elR.rotation.x = 0.7;
    r.hips.position.y = 0.9 - a * 0.05; r.torso.rotation.y = s * 0.2;
  }
}
// la Baddie si filma mentre corre: braccio destro alzato davanti, il telefono girato verso la faccia;
// la testa si mette in posa per la camera. w: quanto prende il posto della posa sotto (0..1)
export function poseSelfie(r, t, w = 1) {
  if (w <= 0) return;
  const b = nz(t * 0.9) * 0.04, k = (a, v) => a + (v - a) * w;
  // braccio teso in alto davanti a lei, un po' in fuori: il telefono (col polso piegato) guarda la sua faccia,
  // e da dietro si vede alto sopra la spalla destra con lo schermo acceso
  r.shR.rotation.set(k(r.shR.rotation.x, 2.05 + b), k(r.shR.rotation.y, 0.15), k(r.shR.rotation.z, 0.34 + b * 0.5));
  r.elR.rotation.x = k(r.elR.rotation.x, 0.52 + nz(t * 1.3 + 4) * 0.06);
  r.head.rotation.x += (-0.08 + nz(t * 0.5 + 2) * 0.04) * w;
  r.head.rotation.y += (-0.16 + nz(t * 0.4 + 7) * 0.05) * w;
  r.head.rotation.z += 0.06 * w;
}
// il Fattone corre con calma olimpica: busto dritto, passo corto, braccia molli (la destra tiene giù la busta
// di patatine), testa che ciondola piano; ogni tanto si porta una patatina alla bocca con la sinistra.
// mode: 'run' (sopra la corsa registrata), 'air' e 'slide' (solo testa, busta e patatina), 'idle' (fermo)
export const chillEat = (t) => { const c = (t + 2.2) % 4.8; return c < 0.32 ? sm(0, 1, c / 0.32) : c < 1.3 ? 1 : c < 1.7 ? 1 - sm(0, 1, (c - 1.3) / 0.4) : 0; };
export function poseChill(r, t, w = 1, mode = 'run') {
  if (w <= 0) return;
  if (mode === 'run') {
    // braccia basse e molli: oscillano la metà, i gomiti quasi dritti (la busta pende, non sventola)
    const sL = (r.shL.rotation.x + 0.3) * 0.55, sR = (r.shR.rotation.x + 0.42) * 0.5;
    r.shL.rotation.x += (sL - r.shL.rotation.x) * w; r.shR.rotation.x += (sR - r.shR.rotation.x) * w;
    r.elL.rotation.x += (0.55 + 0.45 * Math.max(0, sL) - r.elL.rotation.x) * w;
    r.elR.rotation.x += (0.28 + 0.35 * Math.max(0, sR) - r.elR.rotation.x) * w;
    r.shL.rotation.z -= 0.06 * w; r.shR.rotation.z += 0.12 * w;
    // passo corto e busto dritto
    for (const k of ['hipL', 'hipR']) r[k].rotation.x *= 1 - 0.18 * w;
    r.torso.rotation.x += 0.09 * w;
  } else if (mode !== 'idle') {
    r.elR.rotation.x += (Math.min(r.elR.rotation.x, 0.7) - r.elR.rotation.x) * w;
  }
  r.head.rotation.z += (0.1 + 0.06 * Math.sin(t * 1.3)) * w;
  r.head.rotation.x += (-0.04 + 0.04 * Math.sin(t * 0.85 + 1)) * w;
  // la patatina: gomito su e mano alla bocca, la testa le va incontro
  const k = chillEat(t) * w;
  if (k > 0) {
    const o = r.shL.rotation;
    o.set(o.x + (1.35 - o.x) * k, o.y + (-0.4 - o.y) * k, o.z + (0.4 - o.z) * k);
    r.elL.rotation.x += (1.45 - r.elL.rotation.x) * k;
    r.head.rotation.x += 0.05 * k; r.head.rotation.z -= 0.07 * k; r.head.rotation.y -= 0.08 * k;
  }
}
export function poseFilm(r, t) {
  resetPose(r);
  r.shR.rotation.set(1.45, 0, 0.1); r.elR.rotation.x = 0.08;
  r.shL.rotation.set(0.9 + Math.sin(t * 3.2) * 0.35, 0, -0.45); r.elL.rotation.x = 1.3;
  r.head.rotation.set(0.05, Math.sin(t * 1.3) * 0.1, Math.sin(t * 2.6) * 0.08);
  r.torso.rotation.z = Math.sin(t * 2.6) * 0.06;
  r.hips.rotation.z = Math.sin(t * 2.6) * 0.05;
  r.hipL.rotation.z = -0.06; r.hipR.rotation.z = 0.06;
}
// monopattino (lo stesso per te e per il maranza che te lo ruba)
let SCOOTER = null;
export function scooterGeo() {
  if (SCOOTER) return SCOOTER;
  const g = new GeoBuilder({ colors: true });
  g.color('#19c3b0'); g.add(PRIM.box, M(0, 0.13, 0, 0, 0, 0, 0.2, 0.07, 1.0));
  g.color('#1b1b1b'); for (const z of [-0.45, 0.45]) g.add(PRIM.cyl, M(0, 0.1, z, 0, 0, Math.PI / 2, 0.1, 0.08, 0.1));
  g.color('#3a3a3a'); g.add(PRIM.cyl, M(0, 0.62, -0.5, 0.12, 0, 0, 0.03, 1.0, 0.03));
  g.color('#19c3b0'); g.add(PRIM.box, M(0, 1.12, -0.56, 0, 0, 0, 0.55, 0.05, 0.05));
  g.color('#fff6c8'); g.add(PRIM.box, M(0, 0.95, -0.6, 0, 0, 0, 0.12, 0.08, 0.04));
  SCOOTER = g.build();
  return SCOOTER;
}
// Capitombolo: u da 0 a 1 (circa 1,2 s). Volo in avanti, capriola raccolta, accosciato, di nuovo in piedi.
// La rotazione della capriola è sul corpo (r.body), con il perno al centro della "palla".
const sm = (a, b, v) => { const x = Math.min(1, Math.max(0, (v - a) / (b - a))); return x * x * (3 - 2 * x); };
const lerp3 = (a, b, k) => a + (b - a) * k;
// altezza del bacino (nella scala delle pose) con le suole a terra, date le pieghe di anca e ginocchio
const TL1 = 0.36, TL2 = 0.43, THK = 0.79 / 0.92;
const plantH = (a, k) => (TL1 * Math.cos(a) + TL2 * Math.cos(a + k) + 0.015) / THK;
// pose chiave del capitombolo: in piedi, tuffo, palla, accosciato, di nuovo in piedi
const TUMBLE_KEYS = {
  st0: { hip: 0.1, kn: -0.15, tor: -0.15, head: 0.05, sh: 0.4, el: 0.5, spr: -0.2 },
  dive: { hip: -0.35, kn: -0.5, tor: -0.45, head: 0.4, sh: 2.4, el: 0.25, spr: -0.35 },
  ball: { hip: 2.2, kn: -2.5, tor: -1.0, head: -0.7, sh: 1.15, el: 1.95, spr: -0.12 },
  land: { hip: 1.85, kn: -2.3, tor: -0.55, head: 0.15, sh: 1.25, el: 0.45, spr: -0.55 },
  st1: { hip: 0.12, kn: -0.2, tor: -0.18, head: 0.05, sh: 0.45, el: 0.6, spr: -0.18 },
};
const _tk = { hip: 0, kn: 0, tor: 0, head: 0, sh: 0, el: 0, spr: 0 };
export function poseTumble(r, u) {
  resetPose(r);
  const a1 = sm(0, 0.1, u), a2 = sm(0.08, 0.17, u), a3 = sm(0.44, 0.58, u), a4 = sm(0.64, 0.98, u);
  const K = TUMBLE_KEYS;
  for (const k in _tk) _tk[k] = lerp3(lerp3(lerp3(lerp3(K.st0[k], K.dive[k], a1), K.ball[k], a2), K.land[k], a3), K.st1[k], a4);
  // capriola: il tuffo inclina il corpo, poi un giro intero che finisce prima di toccare terra coi piedi
  const ang = u < 0.1 ? 0.9 * a1 : u < 0.52 ? 0.9 + (Math.PI * 2 - 0.9) * sm(0.1, 0.52, u) : 0;
  // perno: al centro della palla; nella seconda metà del giro rotola sulla schiena, più bassa
  const cy = lerp3(0.85, 0.45, a2) - 0.19 * sm(Math.PI * 0.95, Math.PI * 1.6, ang);
  r.body.rotation.x = -ang;
  r.body.position.set(0, cy * (1 - Math.cos(ang)), cy * Math.sin(ang));
  // bacino: al centro della palla durante il giro, poi con i piedi piantati mentre si rialza
  const rollY = lerp3(lerp3(0.92, 0.84, a1), 0.5, a2);
  r.hips.position.y = lerp3(rollY, plantH(_tk.hip, _tk.kn), a3);
  r.hipL.rotation.x = _tk.hip + 0.06; r.hipR.rotation.x = _tk.hip - 0.06;
  r.knL.rotation.x = _tk.kn; r.knR.rotation.x = _tk.kn;
  r.torso.rotation.x = _tk.tor; r.head.rotation.x = _tk.head;
  r.shL.rotation.set(_tk.sh, 0, _tk.spr); r.shR.rotation.set(_tk.sh, 0, -_tk.spr);
  r.elL.rotation.x = _tk.el; r.elR.rotation.x = _tk.el;
}
// quanto sta sopra (positivo) o sotto (negativo) il terreno il punto più basso del corpo, rispetto ai piedi della rig:
// testa, petto, schiena (zaini), bacino, ginocchia, suole e mani come sfere. Serve al capitombolo per rotolare a terra.
const GAP_PTS = [['head', 0, 0.17, 0, 0.17], ['torso', 0, 0.3, 0.02, 0.2], ['torso', 0, 0.3, 0.2, 0.13], ['hips', 0, 0, 0, 0.13],
  ['knL', 0, 0, 0, 0.07], ['knR', 0, 0, 0, 0.07], ['knL', 0, -0.38, -0.04, 0.06], ['knR', 0, -0.38, -0.04, 0.06], ['elL', 0, -0.25, 0, 0.05], ['elR', 0, -0.25, 0, 0.05]];
const _gp = new THREE.Vector3(), _gr = new THREE.Vector3();
export function groundGap(r) {
  r.root.parent.updateMatrixWorld(true);
  r.root.getWorldPosition(_gr);
  let lo = Infinity;
  for (const [k, x, y, z, rad] of GAP_PTS) { _gp.set(x, y, z); r[k].localToWorld(_gp); lo = Math.min(lo, _gp.y - rad - _gr.y); }
  return lo;
}
// il maranza scappa sul tuo monopattino: si gira a guardarti e sventola il coltello
export function poseThiefRide(r, t) {
  poseRide(r, t);
  r.torso.rotation.y = 0.55; r.head.rotation.set(0.15, 1.05, 0.1);
  r.shR.rotation.set(2.75 + Math.sin(t * 9) * 0.25, 0, 0.35); r.elR.rotation.x = 0.35 + Math.sin(t * 9) * 0.2;
}
// arraffa: si sporge con le braccia avanti, mani aperte
export function poseGrab(r, k) {
  resetPose(r);
  r.hips.position.y = 0.86;
  r.torso.rotation.x = -0.35 * k; r.head.rotation.x = 0.1;
  r.shL.rotation.set(1.5 * k + 0.3, 0, -0.25); r.shR.rotation.set(1.55 * k + 0.3, 0, 0.25);
  r.elL.rotation.x = 0.35; r.elR.rotation.x = 0.35;
  r.hipL.rotation.x = 0.35 * k; r.knL.rotation.x = -0.45 * k; r.hipR.rotation.x = -0.2 * k; r.knR.rotation.x = -0.2;
}
// volo all'indietro dopo il colpo: braccia e gambe all'aria
export function poseFlung(r, t) {
  resetPose(r);
  r.hips.position.y = 0.9;
  r.torso.rotation.x = 0.35; r.head.rotation.set(0.55, Math.sin(t * 11) * 0.2, 0);
  r.shL.rotation.set(2.4 + Math.sin(t * 13) * 0.4, 0, -1.0); r.shR.rotation.set(2.2 + Math.cos(t * 12) * 0.4, 0, 1.1);
  r.elL.rotation.x = 0.5; r.elR.rotation.x = 0.7;
  r.hipL.rotation.set(0.9 + Math.sin(t * 10) * 0.35, 0, -0.25); r.knL.rotation.x = -1.2;
  r.hipR.rotation.set(0.4 + Math.cos(t * 9) * 0.35, 0, 0.3); r.knR.rotation.x = -0.6;
}
export function poseRide(r, t) {
  resetPose(r);
  r.hips.position.y = 0.86;
  r.hipL.rotation.x = 0.25; r.knL.rotation.x = -0.35; r.hipR.rotation.x = -0.15; r.knR.rotation.x = -0.2;
  r.torso.rotation.set(-0.15, 0, Math.sin(t * 2) * 0.03);
  r.shL.rotation.set(1.1, 0, -0.1); r.shR.rotation.set(1.1, 0, 0.1);
  r.elL.rotation.x = 0.4; r.elR.rotation.x = 0.4;
  r.head.rotation.x = 0.12;
}

// --------- Specifiche dei personaggi ---------
// toon: il personaggio scolpito in src/toon/chars.js; gli altri colori servono ai campioni del negozio
export const HEROES = [
  { id: 'rider', name: 'Il Rider', price: 0, desc: 'Consegna anche mentre scappa.',
    spec: { toon: 'rider', skin: 2, hair: '#20160f', hairStyle: 'short', top: '#e2482d', vest: '#d9dde0', zip: '#9d2a19', pants: '#272b34', shoes: '#f3f3f3', sole: '#262626', cap: '#262626', backpack: 'cube', bpColor: '#e2482d' } },
  { id: 'studente', name: 'Lo Studente', price: 2500, desc: 'Felpa, zaino e una tesi da finire.',
    spec: { toon: 'studente', skin: 0, hair: '#5b3a22', hairStyle: 'puff', top: '#33457a', pants: '#cbb78c', shoes: '#ffffff', sole: '#d4d4d4', backpack: 'bag', bpColor: '#3a7d5c', glasses: 'thin', hood: true } },
  { id: 'bauscia', name: 'Il Bauscia', price: 7500, desc: 'Giacca, cravatta e ventiquattrore.',
    spec: { toon: 'bauscia', skin: 5, hair: '#1e1a17', hairStyle: 'slick', top: '#1f2638', shirt: '#ffffff', tie: '#c0262d', pants: '#1f2638', shoes: '#1a1410', sole: '#0d0d0d', glasses: 'sun', briefcase: '#6b4524' } },
  { id: 'sciura', name: 'La Sciura', price: 15000, desc: 'Pelliccia, perle e zero paura.',
    spec: { toon: 'sciura', skin: 5, hair: '#e6cf92', hairStyle: 'bun', top: '#7b5a3d', coat: true, pants: '#7b5a3d', legs: '#1b1b1b', thinLegs: true, heels: true, shoes: '#141414', pearls: true, glasses: 'sun', handbag: '#8e1f2d' } },
  // selfie: corre filmandosi col telefono nella destra (phoneR: il telefono è suo, scolpito nella mano destra)
  { id: 'baddie', name: 'La Baddie', price: 20000, desc: 'Ciglia finte, unghie lunghe e il telefono sempre in mano.',
    spec: { toon: 'baddie', hair: '#141011', top: '#f5f1ec', pants: '#1b1b1f', handbag: '#ff5fa2', shoes: '#fbfbfb', selfie: true, phoneR: true } },
  // chill: corre con calma olimpica e ogni tanto mangia una patatina (poseChill); chips: la busta nella destra
  // (il telefono della scenetta lo tiene solo nella sinistra). top: il riquadro del negozio fa vedere il tie-dye
  { id: 'fattone', name: 'Il Fattone', price: 25000, desc: 'Felpa XXL, ciabatte coi calzini e patatine: corre, ma con calma.',
    spec: { toon: 'fattone', hair: '#6b4a2e', top: 'conic-gradient(#ff5fa2, #ffb13d, #ffe14d, #5fd68f, #4fc8ee, #9b6bff, #ff5fa2)', pants: '#8f9198', handbag: '#ffcf33', chill: true, chips: true } },
];

// gruppi limitati di varianti per non creare geometrie all'infinito
export const POOL = { crew: [], lama: [], tiktok: [], travel: [], soldier: [] };
export function initPools() {
  // i tre maranza della scenetta che poi ti inseguono (il primo è quello con le TN nuove) e quelli col coltello
  POOL.crew = [{ toon: 'capo' }, { toon: 'dj' }, { toon: 'riccio', voice: 'zebbi' }];
  POOL.lama = [{ toon: 'lama1' }, { toon: 'lama2' }];
  // tiktoker (phone: colore della cover del telefono in cima all'asta), passanti col trolley, soldati della postazione
  POOL.tiktok = [{ toon: 'tiktok1', phone: '#b28dff' }, { toon: 'tiktok2', phone: '#ff3b30' }, { toon: 'tiktok3', phone: '#5fe0c3' }, { toon: 'tiktok4', phone: '#ff8a3d' }];
  POOL.travel = [{ toon: 'passante1' }, { toon: 'passante2' }, { toon: 'passante3' }];
  POOL.soldier = [{ toon: 'soldato1' }, { toon: 'soldato2' }, { toon: 'soldato3' }];
}

// --------- Piccioni ---------
let PIG = null;
function pigeonGeos() {
  if (PIG) return PIG;
  PIG = {
    body: part((g) => {
      g.color('#8e939d'); g.add(PRIM.sph, M(0, 0.16, 0, 0, 0, 0, 0.09, 0.085, 0.15));
      g.color('#7d8591'); g.add(PRIM.sph, M(0, 0.19, -0.09, 0, 0, 0, 0.075, 0.07, 0.07));
      g.color('#5a8a7c'); g.add(PRIM.sph, M(0, 0.24, -0.11, 0, 0, 0, 0.055, 0.06, 0.055));
      g.color('#6e7480'); g.add(PRIM.sph, M(0, 0.29, -0.13, 0, 0, 0, 0.048));
      g.color('#3a3a3a'); g.add(PRIM.cone, M(0, 0.285, -0.185, -Math.PI / 2, 0, 0, 0.013, 0.05, 0.013));
      g.color('#d6762f'); for (const sx of [-1, 1]) g.add(PRIM.sphLo, M(sx * 0.035, 0.3, -0.15, 0, 0, 0, 0.01));
      g.color('#4b4f57'); g.add(PRIM.sph, M(0, 0.165, 0.18, -0.25, 0, 0, 0.05, 0.012, 0.09));
      g.color('#d27a7f'); for (const sx of [-1, 1]) g.add(PRIM.cylLo, M(sx * 0.03, 0.045, 0, 0, 0, 0, 0.008, 0.09, 0.008));
    }),
    wingL: part((g) => { g.color('#7d838d'); g.add(PRIM.sph, M(-0.1, 0, 0.03, 0, 0, 0, 0.11, 0.012, 0.085)); g.color('#3e424a'); g.add(PRIM.sph, M(-0.16, 0, 0.07, 0, 0, 0, 0.05, 0.013, 0.05)); }),
    wingR: part((g) => { g.color('#7d838d'); g.add(PRIM.sph, M(0.1, 0, 0.03, 0, 0, 0, 0.11, 0.012, 0.085)); g.color('#3e424a'); g.add(PRIM.sph, M(0.16, 0, 0.07, 0, 0, 0, 0.05, 0.013, 0.05)); }),
  };
  return PIG;
}
export function makePigeon() {
  const G = pigeonGeos();
  const root = new THREE.Group();
  const body = new THREE.Mesh(G.body, MAT.char); root.add(body);
  const wl = new THREE.Group(); wl.position.set(-0.07, 0.2, -0.01); wl.add(new THREE.Mesh(G.wingL, MAT.char)); root.add(wl);
  const wr = new THREE.Group(); wr.position.set(0.07, 0.2, -0.01); wr.add(new THREE.Mesh(G.wingR, MAT.char)); root.add(wr);
  wl.rotation.z = 0.15; wr.rotation.z = -0.15;
  return { root, body, wl, wr, vel: new THREE.Vector3(), flying: false, t: Math.random() * 10, life: 0 };
}
export function updatePigeon(p, dt) {
  p.t += dt;
  if (!p.flying) {
    const peck = Math.max(0, Math.sin(p.t * 3.1)) ** 6;
    p.body.rotation.x = peck * 0.5;
    p.body.position.z = -peck * 0.03;
    return;
  }
  p.life += dt;
  const f = Math.sin(p.t * 26) * 1.1;
  p.wl.rotation.z = f; p.wr.rotation.z = -f;
  p.vel.y -= 1.2 * dt;
  p.root.position.addScaledVector(p.vel, dt);
  p.root.rotation.y = Math.atan2(-p.vel.x, -p.vel.z);
  p.body.rotation.x = -0.4;
}
export function flyPigeon(p, dirX, dirZ) {
  p.flying = true; p.life = 0;
  p.vel.set(dirX * (1.5 + Math.random() * 2.5) + (Math.random() - 0.5) * 3, 3.5 + Math.random() * 2.5, dirZ * (1.5 + Math.random() * 2.5) + (Math.random() - 0.5) * 3);
}

// --------- Pose della scenetta iniziale ---------
// (testa: x negativo = guarda in basso; spalla con y = π: l'avambraccio va dietro, mano sul fianco)
const HIP_HAND = (sh, el, side) => { sh.rotation.set(0.15, Math.PI, 0.75 * side); el.rotation.x = 2.0; };
// camminata con le curve vere dell'andatura: il piede destro appoggia quando ph vale 1.5π (+ 2π·n);
// col telefono la sinistra lo tiene davanti al petto e la testa resta china sullo schermo
export function poseWalk(r, ph, phone, k = 1) {
  resetPose(r);
  const f = ph / (Math.PI * 2) + 0.25, hR = cyc(WALK_HIP, f) * k, hL = cyc(WALK_HIP, f + 0.5) * k;
  const pel = (hR - hL) * 0.14, side = Math.cos(Math.PI * 2 * (f - 0.25));
  r.hips.position.y = 0.905 + 0.016 * Math.cos(Math.PI * 4 * (f - 0.25)) * k;
  r.hips.rotation.set(0, pel, 0.03 * side * k);
  r.hipR.rotation.x = hR; r.hipL.rotation.x = hL;
  r.knR.rotation.x = -cyc(WALK_KNEE, f) * k; r.knL.rotation.x = -cyc(WALK_KNEE, f + 0.5) * k;
  r.torso.rotation.set(-0.03, -pel * 1.4, -0.015 * side * k);
  const aR = Math.cos(Math.PI * 2 * (f - 0.4)), aL = -aR;
  r.shR.rotation.set(0.05 + 0.26 * aR * k, 0, 0.1); r.elR.rotation.x = 0.22 + 0.12 * Math.max(0, aR) * k;
  if (phone) {
    r.shL.rotation.set(0.6, -0.5, 0); r.elL.rotation.x = 1.5 + nz(ph * 1.3) * 0.02;
    r.head.rotation.set(-0.42 + nz(ph * 0.4) * 0.03, 0.08 + pel * 0.4, 0);
  } else {
    r.shL.rotation.set(0.05 + 0.26 * aL * k, 0, -0.1); r.elL.rotation.x = 0.22 + 0.12 * Math.max(0, aL) * k;
    r.head.rotation.set(0.02, pel * 0.4, 0);
  }
}
// in piedi a scrivere col telefono: scrive a tratti, ogni tanto alza gli occhi, sposta il peso
export function posePhoneIdle(r, t) {
  resetPose(r);
  const typ = Math.max(0, nz(t * 0.6 + 2));
  r.shL.rotation.set(0.6, -0.5, 0); r.elL.rotation.x = 1.5 + nz(t * 6) * 0.02 * typ;
  r.shR.rotation.set(0.5, 0.45, 0.05); r.elR.rotation.x = 1.6 + nz(t * 7 + 3) * 0.04 * typ;
  r.torso.rotation.set(-0.05, 0.04, 0);
  r.head.rotation.set(-0.45, 0.08, 0);
  alive(r, t, 0.7, 0.8);
  r.head.rotation.x += Math.max(0, nz(t * 0.21 + 11) - 0.35) / 0.65 * 0.35;
}
// dopo il pestone: il piede resta sulla scarpa, poi lo guarda (look 0..1) e lo tira su piano (lift 0..1)
export function poseAfterStomp(r, t, look, lift) {
  poseWalk(r, Math.PI * 1.5, true);
  const up = Math.sin(Math.PI * Math.min(1, lift)), back = Math.min(1, lift);
  r.hipR.rotation.x = 0.44 * (1 - back) + 0.5 * up; r.knR.rotation.x = -0.09 * (1 - back) - 1.0 * up;
  r.hipL.rotation.x = -0.2 * (1 - back); r.knL.rotation.x = -0.1;
  r.hips.position.y = 0.92 - 0.02 * back;
  // prima la testa, poi il busto
  r.torso.rotation.x = -0.03 - 0.12 * sstep(look * 1.3 - 0.3);
  r.head.rotation.set(-0.42 - 0.35 * sstep(look * 1.3), 0.08 - 0.12 * look, 0);
  r.shL.rotation.x = 0.6 - 0.25 * look; r.elL.rotation.x = 1.5 - 0.3 * look;
  r.shR.rotation.set(0.1 + 0.25 * up, 0, 0.2 + 0.25 * up); r.elR.rotation.x = 0.35;
}
// alza lo sguardo dalla scarpa, colpevole: spalle su, telefono abbassato
export function poseGuilty(r, t) {
  resetPose(r);
  r.torso.rotation.set(0.04, 0, 0);
  r.head.rotation.set(-0.12, 0, 0.08);
  r.shL.rotation.set(0.35, -0.3, -0.05); r.elL.rotation.x = 1.15;
  r.shR.rotation.set(0.2, 0, 0.12); r.elR.rotation.x = 0.4;
  r.hipL.rotation.z = -0.04; r.hipR.rotation.z = 0.04;
  alive(r, t, 5.2, 0.6);
}
// "ops": porta la mano alla nuca e si gratta due volte, testa piegata, telefono giù (ts: secondi dall'inizio)
export function poseOops(r, ts) {
  resetPose(r);
  const g = Math.sin(ts * 8) * sstep((ts - 0.15) / 0.15) * (1 - sstep((ts - 0.75) / 0.2));
  r.shR.rotation.set(2.6, 0, 0.6 + g * 0.05); r.elR.rotation.x = 2.7 + g * 0.07;
  r.shL.rotation.set(0.25, -0.2, -0.08); r.elL.rotation.x = 0.9;
  r.head.rotation.set(-0.12, 0.05, 0.24 * snap(ts / 0.5));
  r.torso.rotation.set(0.03, 0, 0.06);
  r.hips.position.y = 0.9; r.hipR.rotation.z = 0.05; r.knL.rotation.x = -0.12;
  alive(r, ts, 6.1, 0.5);
}
// pronto a scattare: si abbassa e carica le braccia (k 0..1)
export function poseReady(r, t, k = 1) {
  resetPose(r);
  r.hips.position.y = 0.92 - 0.09 * k;
  r.hipL.rotation.x = 0.5 * k; r.knL.rotation.x = -0.75 * k;
  r.hipR.rotation.x = -0.15 * k; r.knR.rotation.x = -0.45 * k;
  r.torso.rotation.set(-0.42 * k, 0.12 * k, 0); r.head.rotation.set(0.38 * k, -0.1 * k, 0);
  r.shL.rotation.set(-0.55 * k, 0, -0.15); r.elL.rotation.x = 1.0 * k + 0.2;
  r.shR.rotation.set(0.95 * k, 0, 0.15); r.elR.rotation.x = 1.4 * k + 0.2;
  r.torso.rotation.x += Math.sin(t * 2.4) * 0.015;
}
// il maranza col piede avanti (foot 0..1) che gira piano la scarpa per farla vedere, mano sul fianco
export function poseShowOff(r, t, foot = 1, tw = 1) {
  resetPose(r);
  const twist = nz(t * 0.55) * 0.32 * tw;
  r.hipL.rotation.set(0.5 * foot, twist * foot, -0.05); r.knL.rotation.x = -0.05 - 0.1 * (1 - foot);
  r.hipR.rotation.x = -0.06 * foot; r.knR.rotation.x = -0.04 - 0.12 * foot;
  r.hips.position.y = 0.92 - 0.025 * foot;
  r.torso.rotation.set(0.1 * foot - 0.02, 0.06, 0);
  r.head.rotation.set(-0.08 - 0.5 * foot, twist * 0.25 * foot, 0);
  HIP_HAND(r.shL, r.elL, 1);
  r.shR.rotation.set(0.15 + 0.47 * foot + nz(t * 0.8 + 2) * 0.06, 0, 0.2); r.elR.rotation.x = 0.12 + 0.3 * (1 - foot);
  alive(r, t, 1.7, 0.5 + 0.5 * (1 - foot));
}
// gli amici guardano le scarpe: chini, mano sul mento e l'altro braccio sotto; ogni tanto annuiscono
export function poseAdmire(r, t) {
  resetPose(r);
  const nod = Math.max(0, nz(t * 0.9 + 5));
  r.torso.rotation.set(-0.16, 0, 0);
  r.head.rotation.set(-0.36 - nod * 0.14, nz(t * 0.3 + 1) * 0.12, 0);
  r.shR.rotation.set(0.9, -0.5, 0.3); r.elR.rotation.x = 2.6;
  r.shL.rotation.set(0.6, -0.5, 0); r.elL.rotation.x = 1.5;
  r.hipL.rotation.z = -0.07; r.hipR.rotation.z = 0.07; r.knL.rotation.x = -0.08;
  alive(r, t, 2.9, 0.6);
}
// impietrito: sobbalza indietro di colpo e resta lì, braccia aperte e basse, occhi sulla scarpa (ts: secondi dal pestone)
export function poseShock(r, t, k = 1, ts = 2) {
  resetPose(r);
  const o = snap(ts / 0.9);
  r.hipL.rotation.x = 0.5 * k; r.knL.rotation.x = -0.04;
  r.hipR.rotation.x = 0.05; r.knR.rotation.x = -0.22;
  r.hips.position.y = 0.88;
  r.torso.rotation.set(0.18 * o, 0, nz(t * 5) * 0.012 * o);
  r.head.rotation.set(-0.62, 0, 0);
  r.shL.rotation.set(0.35 * o, 0, -0.95 * o); r.shR.rotation.set(0.35 * o, 0, 0.95 * o);
  r.elL.rotation.x = 0.45; r.elR.rotation.x = 0.45;
}
// gli amici restano a bocca aperta: mani sulla faccia di scatto, un passo indietro, scuotono piano la testa
export function poseGasp(r, t, ts = 2) {
  resetPose(r);
  const o = snap(ts / 0.8);
  r.torso.rotation.set(0.14 * o, nz(t * 0.7) * 0.05, 0);
  r.head.rotation.set(-0.3, nz(t * 1.1 + 4) * 0.16, 0);
  r.shL.rotation.set(0.9 * o, 0.5, -0.3); r.elL.rotation.x = 2.6 * o;
  r.shR.rotation.set(0.9 * o, -0.5, 0.3); r.elR.rotation.x = 2.6 * o;
  r.hipL.rotation.x = -0.12 * o; r.knL.rotation.x = -0.15 * o; r.hipR.rotation.x = 0.08 * o; r.knR.rotation.x = -0.1;
}
export const poseHandsHead = poseGasp;
// la sfuriata (ts: secondi da quando urla): fa un passo verso di lui, lo indica con slancio e allarga l'altro braccio,
// poi resta così, piegato in avanti, e dopo un po' abbassa le braccia e stringe i pugni
export function poseRage(r, ts) {
  resetPose(r);
  const st = sstep(ts / 0.35), pt = snap((ts - 0.08) / 0.7), op = snap((ts - 0.18) / 0.8), dn = sstep((ts - 1.6) / 0.5);
  r.hipL.rotation.x = 0.42 * st - 0.1 * Math.sin(Math.PI * Math.min(1, ts / 0.35)); r.knL.rotation.x = -0.55 * Math.sin(Math.PI * Math.min(1, ts / 0.35)) - 0.06;
  r.hipR.rotation.x = -0.22 * st; r.knR.rotation.x = -0.12;
  r.hips.position.y = 0.92 - 0.04 * st;
  r.torso.rotation.set(-0.15 * st, -0.18 * pt * (1 - dn), 0);
  r.head.rotation.set(0.1 * pt, 0.12 * pt * (1 - dn), 0);
  r.shR.rotation.set(0.2 + 1.1 * pt * (1 - dn) + 0.35 * dn + nz(ts * 3) * 0.04, 0, 0.1 + 0.3 * pt * (1 - dn) + 0.45 * dn); r.elR.rotation.x = 0.08 + 0.3 * pt * (1 - dn) + 1.5 * dn;
  r.shL.rotation.set(0.1 + 0.45 * op * (1 - dn) + 0.5 * dn, 0, -0.2 - 0.75 * op * (1 - dn) - 0.35 * dn); r.elL.rotation.x = 0.5 + 1.1 * dn;
  alive(r, ts, 7.7, 0.4 + 0.4 * dn);
}
let DIRT = null, PHONE = null;
export function makeDirt() {
  if (!DIRT) DIRT = part((g) => {
    g.color('#3a2c22'); g.add(PRIM.sph, M(0, 0, 0, 0, 0, 0, 0.07, 0.014, 0.125));
    g.color('#241a14'); for (let k = 0; k < 6; k++) g.add(PRIM.sphLo, M(-0.045 + (k % 3) * 0.045, 0.008, -0.07 + Math.floor(k / 3) * 0.09, 0, 0, 0, 0.018, 0.008, 0.016));
  });
  return new THREE.Mesh(DIRT, MAT.char);
}
// coltello a serramanico stretto nel pugno destro: lama lungo l'avambraccio, oltre la mano
let KNIFE = null;
export function makeKnife() {
  if (!KNIFE) KNIFE = part((g) => {
    g.color('#1f1f1f'); g.add(capsule(0.02, 0.12), M(0, -0.33, -0.006));
    g.color('#8d8d8d'); g.add(PRIM.box, M(0, -0.398, -0.006, 0, 0, 0, 0.078, 0.016, 0.036));
    g.color('#f2f6fa'); g.add(PRIM.cone, M(0, -0.555, -0.006, Math.PI, 0, 0, 0.036, 0.3, 0.01));
  });
  return new THREE.Mesh(KNIFE, MAT.char);
}
// Pose del maranza col coltello
export function poseKnifeReady(r, t) {
  resetPose(r);
  const b = Math.sin(t * 9) * 0.03;
  r.hips.position.y = 0.86 + b;
  r.hipL.rotation.set(0.35, 0, -0.08); r.knL.rotation.set(-0.5, 0, 0);
  r.hipR.rotation.set(-0.15, 0, 0.08); r.knR.rotation.set(-0.35, 0, 0);
  r.torso.rotation.set(-0.22, 0.25, 0); r.head.rotation.set(0.12, -0.25, 0);
  r.shR.rotation.set(2.5, 0, 0.35); r.elR.rotation.set(0.9 + b * 3, 0, 0);
  r.shL.rotation.set(0.55, 0, -0.45); r.elL.rotation.set(1.3, 0, 0);
}
export function poseLeap(r) {
  resetPose(r);
  r.hipL.rotation.set(1.1, 0, 0); r.knL.rotation.set(-1.5, 0, 0);
  r.hipR.rotation.set(-0.45, 0, 0); r.knR.rotation.set(-0.9, 0, 0);
  r.torso.rotation.set(-0.25, 0, 0); r.head.rotation.set(0.15, 0, 0);
  r.shR.rotation.set(2.7, 0, 0.25); r.elR.rotation.set(0.7, 0, 0);
  r.shL.rotation.set(1.0, 0, -0.8); r.elL.rotation.set(0.6, 0, 0);
}
// affondi ripetuti verso chi arriva: spinta veloce, ritorno più lento
export function poseStab(r, t) {
  resetPose(r);
  const ph = (t * 3.2) % 1, k = ph < 0.35 ? ph / 0.35 : 1 - (ph - 0.35) / 0.65, e = k * k * (3 - 2 * k);
  r.hips.position.y = 0.84;
  r.hipL.rotation.set(0.75, 0, -0.05); r.knL.rotation.set(-0.7, 0, 0);
  r.hipR.rotation.set(-0.55, 0, 0.05); r.knR.rotation.set(-0.25, 0, 0);
  r.torso.rotation.set(-0.3 - 0.15 * e, -0.3 + 0.35 * e, 0); r.head.rotation.set(0.22, 0.2 - 0.3 * e, 0);
  r.shR.rotation.set(2.6 - 1.4 * e, 0, 0.2 - 0.1 * e); r.elR.rotation.set(0.8 - 0.6 * e, 0, 0);
  r.shL.rotation.set(-0.4, 0, -0.5); r.elL.rotation.set(1.2, 0, 0);
}
// asta per i selfie dei tiktoker, tenuta nel pugno destro: in cima il telefono in verticale,
// con le fotocamere e la luce rossa verso chi arriva (dir: da che parte guarda il tiktoker)
const STICKS = new Map();
export function makeSelfieStick(dir = 1, color = '#b28dff') {
  const key = dir + color;
  let geo = STICKS.get(key);
  if (!geo) {
    geo = part((g) => {
      g.color('#1e1e20'); g.add(PRIM.cylLo, M(0, -0.31, -0.004, 0, 0, 0, 0.017, 0.11, 0.017));
      g.color('#4a4c52'); g.add(PRIM.cylLo, M(0, -1.15, -0.004, 0, 0, 0, 0.0085, 1.6, 0.0085));
      g.color('#1e1e20'); g.add(PRIM.rbox, M(0, -1.962, -0.004, 0, 0, 0, 0.032, 0.05, 0.055));
      g.color(color); g.add(PRIM.rbox, M(0, -2.04, -0.004, 0, 0, 0, 0.02, 0.1, 0.2));
      g.color('#111114'); g.add(PRIM.rbox, M(dir * 0.0105, -2.012, -0.06, 0, 0, 0, 0.007, 0.042, 0.06));
      g.color('#ff3b30'); g.add(PRIM.sphXs, M(dir * 0.013, -2.065, -0.075, 0, 0, 0, 0.0065));
      g.color('#8fdcff'); g.add(PRIM.box, M(-dir * 0.0102, -2.04, -0.004, 0, 0, 0, 0.002, 0.088, 0.184));
    });
    STICKS.set(key, geo);
  }
  return new THREE.Mesh(geo, MAT.char);
}
export function makePhone() {
  if (!PHONE) PHONE = part((g) => { g.color('#141414'); g.add(PRIM.rbox, M(0, -0.31, -0.045, 0, 0, 0, 0.075, 0.15, 0.012)); g.color('#7fd3ff'); g.add(PRIM.rbox, M(0, -0.31, -0.0525, 0, 0, 0, 0.062, 0.13, 0.004)); });
  return new THREE.Mesh(PHONE, MAT.char);
}
