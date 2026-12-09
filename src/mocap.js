// Movimenti registrati (motion capture) adattati alla rig: lettura delle clip, specchio, applicazione ai giunti.
// I dati sono in mocap-data.js (generato); ogni fotogramma ha 28 valori:
// torso xyz, testa xyz, spalla sx xyz, spalla dx xyz, gomito sx, gomito dx, anca sx xyz, anca dx xyz,
// ginocchio sx, ginocchio dx, bacino xyz, altezza bacino, spostamento del bacino x e z.
import { MOCAP } from './mocap-data.js';

const N = MOCAP.n, FPS = MOCAP.fps;
const CL = {};
for (const [k, c] of Object.entries(MOCAP.clips)) {
  const bin = atob(c.d), n = bin.length >> 1, data = new Float32Array(n);
  for (let i = 0; i < n; i++) data[i] = (((bin.charCodeAt(2 * i) | (bin.charCodeAt(2 * i + 1) << 8)) << 16) >> 16) * MOCAP.scale;
  CL[k] = { loop: !!c.loop, frames: c.f, dur: c.f / FPS, data, contact: c.contact || 0, stride: c.stride || 0, off: c.off || 0, land: c.land || 0 };
}
export const CLIP = CL;

// valori del fotogramma al tempo t (secondi); le clip in loop ricominciano, le altre si fermano sull'ultimo
export function sampleClip(name, t, out = new Float32Array(N), mirror = false) {
  const c = CL[name], n = c.frames;
  let x = t * FPS;
  if (c.loop) { x %= n; if (x < 0) x += n; } else x = Math.min(Math.max(x, 0), n - 1);
  const i = Math.floor(x), u = x - i, j = c.loop ? (i + 1) % n : Math.min(i + 1, n - 1);
  const A = c.data, a = i * N, b = j * N;
  for (let k = 0; k < N; k++) out[k] = A[a + k] + (A[b + k] - A[a + k]) * u;
  if (mirror) mirrorClip(out);
  return out;
}
// specchio destra/sinistra: si scambiano gli arti e si invertono le rotazioni attorno a y e z
const SWAP = [[6, 9], [7, 10], [8, 11], [12, 13], [14, 17], [15, 18], [16, 19], [20, 21]];
const NEG = [1, 2, 4, 5, 7, 8, 10, 11, 15, 16, 18, 19, 23, 24, 26];
export function mirrorClip(v) {
  for (const [a, b] of SWAP) { const t = v[a]; v[a] = v[b]; v[b] = t; }
  for (const k of NEG) v[k] = -v[k];
  return v;
}
export function applyClip(r, v) {
  r.body.rotation.set(0, 0, 0); r.body.position.set(0, 0, 0);
  r.torso.rotation.set(v[0], v[1], v[2]); r.head.rotation.set(v[3], v[4], v[5]);
  r.shL.rotation.set(v[6], v[7], v[8]); r.shR.rotation.set(v[9], v[10], v[11]);
  r.elL.rotation.set(v[12], 0, 0); r.elR.rotation.set(v[13], 0, 0);
  r.hipL.rotation.set(v[14], v[15], v[16]); r.hipR.rotation.set(v[17], v[18], v[19]);
  r.knL.rotation.set(v[20], 0, 0); r.knR.rotation.set(v[21], 0, 0);
  r.hips.rotation.set(v[22], v[23], v[24]); r.hips.position.set(0, v[25], 0);
}
const _v = new Float32Array(N);
// comodità: campiona e applica in un colpo; ritorna i valori (per lo spostamento del bacino)
export function playClip(r, name, t, mirror = false) {
  sampleClip(name, t, _v, mirror); applyClip(r, _v); return _v;
}
// punto del ciclo (0..1) la cui posa somiglia di più a v: per riprendere a correre dopo un salto senza scatti
const _w = new Float32Array(N);
export function bestPhase(name, v, mirror = false) {
  const c = CL[name]; let best = 0, bd = Infinity;
  for (let f = 0; f < c.frames; f++) {
    sampleClip(name, f / FPS, _w, mirror); let d = 0;
    for (let k = 6; k < 22; k++) d += (_w[k] - v[k]) ** 2;
    if (d < bd) { bd = d; best = f / c.frames; }
  }
  return best;
}
