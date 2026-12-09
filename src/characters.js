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

export function makeRig(sp) {
  return makeToonRig(sp);
}

const JOINTS = ['torso', 'head', 'shL', 'shR', 'elL', 'elR', 'hipL', 'hipR', 'knL', 'knR'];
export function resetPose(r) {
  for (const k of JOINTS) r[k].rotation.set(0, 0, 0);
  r.body.rotation.set(0, 0, 0); r.body.position.set(0, 0, 0);
  r.hips.position.set(0, 0.92, 0); r.hips.rotation.set(0, 0, 0);
}
// Corsa: in alto quando le gambe sono aperte (fase di volo), in basso quando il piede è sotto il corpo.
// Bacino e spalle girano in senso opposto, la testa resta ferma, gli avambracci seguono con un po' di ritardo.
export function poseRun(r, ph, k = 1) {
  const s = Math.sin(ph), c = Math.cos(ph), s2 = s * s, e = Math.sin(ph - 0.45);
  // il ginocchio della gamba che torna avanti si piega di più subito dopo la spinta
  const kc = Math.cos(ph + 0.35), bL = Math.pow(Math.max(0, kc), 1.4), bR = Math.pow(Math.max(0, -kc), 1.4);
  r.body.rotation.set(0, 0, 0); r.body.position.set(0, 0, 0);
  r.hips.position.set(0, 0.885 + 0.06 * s2 * k, 0);
  r.hips.rotation.set(0, -s * 0.1 * k, c * 0.045 * k);
  r.hipL.rotation.set(s * 0.85 * k + 0.05, 0, 0); r.hipR.rotation.set(-s * 0.85 * k + 0.05, 0, 0);
  r.knL.rotation.set(-(0.2 + 1.25 * bL) * k, 0, 0); r.knR.rotation.set(-(0.2 + 1.25 * bR) * k, 0, 0);
  r.torso.rotation.set(-(0.17 + 0.04 * s2) * k, s * 0.16 * k, -c * 0.03 * k);
  r.head.rotation.set((0.15 + 0.03 * s2) * k, -s * 0.11 * k, c * 0.025 * k);
  r.shL.rotation.set(-s * 0.8 * k + 0.08, 0, -0.12 + 0.07 * Math.max(0, -s)); r.shR.rotation.set(s * 0.8 * k + 0.08, 0, 0.12 - 0.07 * Math.max(0, s));
  r.elL.rotation.set((1.35 - 0.32 * e) * k, 0, 0); r.elR.rotation.set((1.35 + 0.32 * e) * k, 0, 0);
}
// Salto continuo: p va da 0 (stacco) a 1 (atterraggio) e la posa scorre tra cinque momenti senza scatti.
// Le braccia non si fermano mai: oltre alla traiettoria fanno un piccolo giro, come per tenersi in aria.
// lead = 1 se stacca la gamba destra (la posa viene specchiata).
const JUMP_K = [
  //  hipL   knL    hipR   knR    shLx  shLz   elL   shRx   shRz  elR   torso  head
  [0.9, -1.0, -0.38, -0.28, 1.5, -0.2, 0.8, -0.55, 0.22, 0.55, -0.24, 0.2],
  [1.15, -1.5, -0.05, -0.95, 2.3, -0.55, 0.5, 1.1, 0.6, 0.8, -0.12, 0.13],
  [1.2, -1.75, 0.55, -1.6, 1.9, -0.95, 0.7, 1.75, 1.0, 0.7, -0.05, 0.06],
  [0.85, -1.05, 0.35, -0.75, 1.05, -1.05, 0.85, 0.95, 1.05, 0.85, -0.1, 0.1],
  [0.45, -0.38, 0.08, -0.28, 0.55, -0.6, 0.9, 0.6, 0.6, 0.9, -0.22, 0.17],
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
  const k = jumpKeys(p), m = lead ? -1 : 1;
  const L = lead ? 'R' : 'L', R = lead ? 'L' : 'R';
  const w = Math.sin(t * 9.5), w2 = Math.cos(t * 9.5);
  r.body.rotation.set(0, 0, 0); r.body.position.set(0, 0, 0);
  r.hips.position.set(0, 0.92, 0); r.hips.rotation.set(0, -0.08 * m, 0);
  r['hip' + L].rotation.set(k[0], 0, -0.04 * m); r['kn' + L].rotation.set(k[1], 0, 0);
  r['hip' + R].rotation.set(k[2], 0, 0.05 * m); r['kn' + R].rotation.set(k[3], 0, 0);
  r['sh' + L].rotation.set(k[4] + w * 0.16, 0, (k[5] - w2 * 0.06) * m); r['el' + L].rotation.set(k[6] + w2 * 0.12, 0, 0);
  r['sh' + R].rotation.set(k[7] - w * 0.16, 0, (k[8] + w2 * 0.06) * m); r['el' + R].rotation.set(k[9] - w2 * 0.12, 0, 0);
  r.torso.rotation.set(k[10], 0.1 * m, Math.sin(t * 5) * 0.035);
  r.head.rotation.set(k[11], -0.06 * m, 0);
}
// vecchia firma: salita o discesa
export function poseJump(r, up) { poseJumpArc(r, up ? 0.3 : 0.7, 0); }
// Scivolata: q va da 0 a 1. Si abbassa, struscia la mano sinistra per terra, la destra tiene l'equilibrio,
// e verso la fine si raddrizza un po' per rialzarsi.
export function poseSlide(r, t, q = 0.5) {
  const dip = Math.sin(Math.PI * Math.min(1, q * 1.15));
  r.body.rotation.set(0.9 + 0.14 * dip, 0, Math.sin(t * 31) * 0.012); r.body.position.set(0, 0.1, 0.3);
  r.hips.position.set(0, 0.92, 0); r.hips.rotation.set(0, 0, 0);
  r.hipL.rotation.set(0.6 + 0.05 * dip, 0, -0.04); r.knL.rotation.set(-0.12, 0, 0);
  r.hipR.rotation.set(0.32, 0, 0.06); r.knR.rotation.set(-0.55 - 0.15 * dip, 0, 0);
  r.torso.rotation.set(-0.38 - 0.06 * dip, Math.sin(t * 4.5) * 0.04, 0); r.head.rotation.set(-0.42 + 0.04 * dip, 0, 0);
  r.shL.rotation.set(-0.5 + Math.sin(t * 22) * 0.04, 0, -0.7 + Math.sin(t * 17) * 0.05); r.elL.rotation.set(0.3, 0, 0);
  r.shR.rotation.set(0.95 + Math.sin(t * 5.5) * 0.18, 0, 0.45 + Math.sin(t * 4.2) * 0.1); r.elR.rotation.set(0.6 + Math.sin(t * 5.5 + 1) * 0.15, 0, 0);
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
  r.torso.rotation.x = Math.sin(t * 1.7) * 0.025;
  r.head.rotation.set(Math.sin(t * 0.9) * 0.05, Math.sin(t * 0.6) * 0.25, 0);
  r.shL.rotation.set(0.05, 0, -0.09); r.shR.rotation.set(0.05, 0, 0.09);
  r.elL.rotation.x = 0.18; r.elR.rotation.x = 0.18;
}
// soldati: di guardia, saluto militare, applauso
export function poseGuard(r, t) {
  resetPose(r);
  r.hipL.rotation.z = -0.06; r.hipR.rotation.z = 0.06;
  r.torso.rotation.x = Math.sin(t * 1.3) * 0.015;
  r.head.rotation.set(0, Math.sin(t * 0.5) * 0.35, 0);
  r.shL.rotation.set(-0.1, 0, -0.08); r.shR.rotation.set(-0.1, 0, 0.08);
  r.elL.rotation.x = 0.3; r.elR.rotation.x = 0.3;
}
export function poseSalute(r, t) {
  resetPose(r);
  r.hipL.rotation.z = -0.03; r.hipR.rotation.z = 0.03;
  r.head.rotation.set(-0.04, 0, 0);
  r.shR.rotation.set(1.825, 0.436, 0.176); r.elR.rotation.x = 1.7;
  r.shL.rotation.set(0.02, 0, -0.06); r.elL.rotation.x = 0.06;
}
export function poseClap(r, t) {
  resetPose(r);
  const k = Math.abs(Math.sin(t * 8));
  r.torso.rotation.x = 0.04;
  r.head.rotation.set(0.08, Math.sin(t * 2) * 0.12, 0);
  r.shL.rotation.set(1.05, 0, 0.3 + 0.22 * k); r.shR.rotation.set(1.05, 0, -0.3 - 0.22 * k);
  r.elL.rotation.x = 1.25; r.elR.rotation.x = 1.25;
}
export function poseAngry(r, t) {
  resetPose(r);
  r.torso.rotation.set(-0.12, Math.sin(t * 3) * 0.1, 0);
  r.head.rotation.set(0.05, Math.sin(t * 8) * 0.18, 0);
  r.shL.rotation.set(0.5 + Math.sin(t * 6) * 0.2, 0, -0.75); r.shR.rotation.set(0.5 - Math.sin(t * 6) * 0.2, 0, 0.75);
  r.elL.rotation.x = 1.7; r.elR.rotation.x = 1.7;
  r.hipL.rotation.z = -0.08; r.hipR.rotation.z = 0.08;
}
export function posePoint(r, t) {
  resetPose(r);
  r.torso.rotation.set(-0.2, 0.15, 0);
  r.head.rotation.set(-0.3, 0.1, 0);
  r.shR.rotation.set(1.0 + Math.sin(t * 7) * 0.12, 0, 0.12); r.elR.rotation.x = 0.05;
  r.shL.rotation.set(0.25, 0, -0.55); r.elL.rotation.x = 1.8;
  r.hipR.rotation.x = 0.25; r.knR.rotation.x = -0.1;
}
export function poseScared(r, t) {
  resetPose(r);
  r.torso.rotation.set(0.12, 0, 0);
  r.head.rotation.set(-0.05, Math.sin(t * 5) * 0.08, 0);
  r.shL.rotation.set(1.8, 0, -0.5); r.shR.rotation.set(1.8, 0, 0.5);
  r.elL.rotation.x = 1.6; r.elR.rotation.x = 1.6;
  r.knL.rotation.x = -0.2; r.knR.rotation.x = -0.2; r.hipL.rotation.x = 0.1; r.hipR.rotation.x = 0.1;
  r.hips.position.y = 0.9;
}
export function poseStumble(r, t) {
  r.torso.rotation.x = -0.55;
  r.head.rotation.x = 0.4;
  r.shL.rotation.set(1.6 + Math.sin(t * 28) * 0.5, 0, -0.9); r.shR.rotation.set(1.6 - Math.sin(t * 28) * 0.5, 0, 0.9);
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
    const w = this.t * this.t * (3 - 2 * this.t);
    capturePose(r, this.live);
    for (let i = 0; i < POSE_LEN; i++) this.live[i] = this.from[i] + (this.live[i] - this.from[i]) * w;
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
export function poseFilm(r, t) {
  resetPose(r);
  r.shR.rotation.set(1.45, 0, 0.1); r.elR.rotation.x = 0.08;
  r.shL.rotation.set(0.9 + Math.sin(t * 3.2) * 0.35, 0, -0.45); r.elL.rotation.x = 1.3;
  r.head.rotation.set(0.05, Math.sin(t * 1.3) * 0.1, Math.sin(t * 2.6) * 0.08);
  r.torso.rotation.z = Math.sin(t * 2.6) * 0.06;
  r.hips.rotation.z = Math.sin(t * 2.6) * 0.05;
  r.hipL.rotation.z = -0.06; r.hipR.rotation.z = 0.06;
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
// camminata: più alto quando il piede passa sotto il corpo, bacino che ondeggia, testa china sul telefono
export function poseWalk(r, ph, phone, k = 1) {
  resetPose(r);
  const s = Math.sin(ph), c = Math.cos(ph), s2 = s * s;
  const kc = Math.cos(ph + 0.25), bL = Math.pow(Math.max(0, kc), 1.6), bR = Math.pow(Math.max(0, -kc), 1.6);
  r.hips.position.y = 0.9 + 0.022 * (1 - s2) * k;
  r.hips.rotation.set(0, -s * 0.09 * k, c * 0.035 * k);
  r.hipL.rotation.set(s * 0.42 * k, 0, -0.02); r.hipR.rotation.set(-s * 0.42 * k, 0, 0.02);
  r.knL.rotation.x = -(0.05 + 0.62 * bL) * k; r.knR.rotation.x = -(0.05 + 0.62 * bR) * k;
  r.torso.rotation.set(-0.03, s * 0.07 * k, -c * 0.025 * k);
  r.shR.rotation.set(s * 0.38 * k + 0.04, 0, 0.1); r.elR.rotation.x = 0.25 + 0.18 * Math.max(0, s) * k;
  if (phone) {
    r.shL.rotation.set(0.6, -0.5, 0); r.elL.rotation.x = 1.5 + Math.sin(ph * 3.1) * 0.03;
    r.head.rotation.set(-0.42 + c * 0.03, 0.08, 0);
  } else {
    r.shL.rotation.set(-s * 0.38 * k + 0.04, 0, -0.1); r.elL.rotation.x = 0.25 + 0.18 * Math.max(0, -s) * k;
    r.head.rotation.set(0.02 - c * 0.02, -s * 0.05, 0);
  }
}
// in piedi a scrivere col telefono: peso che passa da una gamba all'altra, pollici che battono
export function posePhoneIdle(r, t) {
  resetPose(r);
  const w = Math.sin(t * 0.45), b = Math.sin(t * 1.7), ty = Math.sin(t * 0.9) > -0.2 ? 1 : 0;
  r.hips.rotation.z = w * 0.035;
  r.hipL.rotation.z = -0.03 - w * 0.035; r.hipR.rotation.z = 0.03 - w * 0.035;
  r.knL.rotation.x = -0.05 - Math.max(0, w) * 0.12; r.knR.rotation.x = -0.05 - Math.max(0, -w) * 0.12;
  r.torso.rotation.set(-0.04 + b * 0.012, 0.04, -w * 0.03);
  r.shL.rotation.set(0.6, -0.5, 0); r.elL.rotation.x = 1.5 + Math.sin(t * 7.3) * 0.025 * ty;
  r.shR.rotation.set(0.5, 0.45, 0.05); r.elR.rotation.x = 1.6 + Math.sin(t * 9.1 + 1) * 0.04 * ty;
  r.head.rotation.set(-0.45 + Math.sin(t * 0.8) * 0.03, 0.08 + Math.sin(t * 0.5) * 0.06, w * 0.03);
}
// dopo il pestone: il piede resta sulla scarpa, poi lo guarda (look 0..1) e lo tira su piano (lift 0..1)
export function poseAfterStomp(r, t, look, lift) {
  poseWalk(r, Math.PI * 1.5, true);
  const up = Math.sin(Math.PI * Math.min(1, lift)), back = Math.min(1, lift);
  r.hipR.rotation.x = 0.42 * (1 - back) + 0.5 * up; r.knR.rotation.x = -0.18 - 1.0 * up;
  r.hipL.rotation.x = -0.42 * (1 - back); r.knL.rotation.x = -0.1;
  r.hips.position.y = 0.92 - 0.02 * back;
  r.torso.rotation.x = -0.03 - 0.12 * look;
  r.head.rotation.set(-0.42 - 0.35 * look, 0.08 - 0.12 * look, 0);
  r.shL.rotation.x = 0.6 - 0.25 * look; r.elL.rotation.x = 1.5 - 0.3 * look;
  r.shR.rotation.set(0.1 + 0.25 * up, 0, 0.2 + 0.25 * up); r.elR.rotation.x = 0.35;
}
// alza lo sguardo dalla scarpa, colpevole: spalle su, telefono abbassato
export function poseGuilty(r, t) {
  resetPose(r);
  r.torso.rotation.set(0.04, 0, 0);
  r.head.rotation.set(-0.12 + Math.sin(t * 1.6) * 0.02, 0, 0.08);
  r.shL.rotation.set(0.35, -0.3, -0.05); r.elL.rotation.x = 1.15;
  r.shR.rotation.set(0.2, 0, 0.12); r.elR.rotation.x = 0.4;
  r.hipL.rotation.z = -0.04; r.hipR.rotation.z = 0.04;
}
// "ops": si gratta la nuca con la destra, testa piegata, telefono giù
export function poseOops(r, t) {
  resetPose(r);
  const g = Math.sin(t * 11);
  r.shR.rotation.set(2.6, 0, 0.6 + g * 0.06); r.elR.rotation.x = 2.7 + g * 0.08;
  r.shL.rotation.set(0.25, -0.2, -0.08); r.elL.rotation.x = 0.9;
  r.head.rotation.set(-0.12, 0.05, 0.24 + Math.sin(t * 3) * 0.04);
  r.torso.rotation.set(0.03, 0, 0.06);
  r.hips.position.y = 0.9; r.hipR.rotation.z = 0.05; r.knL.rotation.x = -0.12;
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
}
// il maranza mostra le TN nuove: piede avanti sul tallone che ruota, mano sul fianco, indica le scarpe
export function poseShowOff(r, t, foot = 0.5) {
  resetPose(r);
  const tw = Math.sin(t * 2.2), bob = Math.sin(t * 4.4);
  r.hipL.rotation.set(foot, tw * 0.28, -0.05); r.knL.rotation.x = -0.05;
  r.hipR.rotation.x = -0.06; r.knR.rotation.x = -0.14 - bob * 0.04;
  r.hips.position.y = 0.895 + bob * 0.006;
  r.torso.rotation.set(0.1, 0.06, 0);
  r.head.rotation.set(-0.58, tw * 0.1, 0);
  HIP_HAND(r.shL, r.elL, 1);
  r.shR.rotation.set(0.62 + Math.sin(t * 2.6) * 0.12, 0, 0.2); r.elR.rotation.x = 0.12;
}
// gli amici ammirano le scarpe: chini, una mano sul mento e l'altro braccio sotto, e annuiscono
export function poseAdmire(r, t) {
  resetPose(r);
  r.torso.rotation.set(-0.16, 0, 0);
  r.head.rotation.set(-0.38 + Math.sin(t * 2.4) * 0.07, Math.sin(t * 0.8) * 0.1, 0);
  r.shR.rotation.set(0.9, -0.5, 0.3); r.elR.rotation.x = 2.6;
  r.shL.rotation.set(0.6, -0.5, 0); r.elL.rotation.x = 1.5;
  r.hipL.rotation.z = -0.07; r.hipR.rotation.z = 0.07; r.knL.rotation.x = -0.08;
}
// impietrito: si tira indietro, braccia aperte e basse, occhi sulla scarpa sporca
export function poseShock(r, t, k = 1) {
  resetPose(r);
  r.hipL.rotation.x = 0.5 * k; r.knL.rotation.x = -0.04;
  r.hipR.rotation.x = 0.05; r.knR.rotation.x = -0.22;
  r.hips.position.y = 0.88;
  r.torso.rotation.set(0.16, 0, 0);
  r.head.rotation.set(-0.62, 0, 0);
  r.shL.rotation.set(0.35, 0, -0.95); r.shR.rotation.set(0.35, 0, 0.95);
  r.elL.rotation.x = 0.45; r.elR.rotation.x = 0.45;
}
// gli amici restano a bocca aperta: mani sulla faccia, un passo indietro
export function poseGasp(r, t) {
  resetPose(r);
  r.torso.rotation.set(0.14, Math.sin(t * 3) * 0.05, 0);
  r.head.rotation.set(-0.3, Math.sin(t * 5) * 0.12, 0);
  r.shL.rotation.set(0.9, 0.5, -0.3); r.elL.rotation.x = 2.6;
  r.shR.rotation.set(0.9, -0.5, 0.3); r.elR.rotation.x = 2.6;
  r.hipL.rotation.x = -0.12; r.knL.rotation.x = -0.15; r.hipR.rotation.x = 0.08; r.knR.rotation.x = -0.1;
}
export const poseHandsHead = poseGasp;
// rabbia: salta sul posto coi pugni, urla verso chi gli ha pestato le scarpe
export function poseRage(r, t) {
  resetPose(r);
  const b = Math.abs(Math.sin(t * 9));
  r.hips.position.y = 0.92 + b * 0.04;
  r.torso.rotation.set(-0.15, Math.sin(t * 5) * 0.12, 0);
  r.head.rotation.set(0.06, Math.sin(t * 7) * 0.15, 0);
  r.shL.rotation.set(2.35 + Math.sin(t * 14) * 0.22, 0, -0.6); r.elL.rotation.x = 0.55 + Math.sin(t * 14) * 0.15;
  r.shR.rotation.set(1.55, 0, 0.1); r.elR.rotation.x = 0.05;
  r.hipL.rotation.x = b * 0.25; r.knL.rotation.x = -b * 0.45;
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
