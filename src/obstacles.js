import * as THREE from 'three';
import { M, PRIM } from './geo.js';
import { MAT } from './materials.js';
import { SIGN, signUV } from './textures.js';
import { LANE_W, HW, CURB } from './config.js';
import { rand, pick, chance, weighted } from './util.js';
import { makeRig, POOL, poseDance, poseFilm, poseIdle, poseFall, poseAngry, poseKnifeReady, poseLeap, poseStab, poseGuard, poseSalute, poseClap, poseShock, makeKnife, makeSelfieStick, makePigeon, updatePigeon, flyPigeon, makeShadow, scooterGeo, poseThiefRide, poseGrab, poseFlung, poseKO, resetPose } from './characters.js';
import { Buckets, METRO_H, stopSign } from './city.js';
import { playClip } from './mocap.js';
import { buildTram } from './tram.js';

// Ostacoli: geometrie modello create una volta e riusate
export const LX = (l) => l * LANE_W;
const TPL = {};
function tpl(name, fn) {
  if (!TPL[name]) {
    const B = new Buckets(); fn(B);
    TPL[name] = [];
    for (const [mat, b] of B.m) if (!b.empty) TPL[name].push([b.build(), mat]);
  }
  return TPL[name];
}
function inst(parts) {
  const g = new THREE.Group();
  for (const [geo, mat] of parts) { const m = new THREE.Mesh(geo, mat); if (mat.transparent) m.renderOrder = 2; g.add(m); }
  return g;
}
const greens = ['#4f7d3a', '#5e8c40', '#3f6b33', '#6c9a4a'];

// ---------- Modelli ----------
const scooterParts = (col) => tpl('scooter' + col, (B) => {
  const b = B.get(MAT.prop);
  b.color('#2a2a2a'); b.add(PRIM.box, M(0, 0.08, 0, 0, 0, 0, 0.95, 0.07, 0.18));
  b.color(col); b.add(PRIM.box, M(0.05, 0.13, 0, 0, 0, 0, 0.82, 0.035, 0.17));
  b.color('#3a3a3a'); b.add(PRIM.cyl, M(-0.62, 0.17, 0.04, 0, 0, Math.PI / 2 - 0.12, 0.03, 0.95, 0.03));
  b.color(col); b.add(PRIM.box, M(-1.08, 0.24, 0.04, 0, 0, 0, 0.09, 0.09, 0.55));
  b.color('#111111'); for (const x of [0.47, -0.5]) b.add(PRIM.cyl, M(x, 0.12, -0.1, Math.PI / 2, 0, 0, 0.12, 0.07, 0.12));
  b.color('#f2f2f2'); b.add(PRIM.box, M(-0.98, 0.3, 0.04, 0, 0, 0, 0.05, 0.05, 0.12));
});
const transennaParts = () => tpl('transenna', (B) => {
  const b = B.get(MAT.prop);
  for (let k = 0; k < 6; k++) { b.color(k % 2 ? '#f2f2f2' : '#d42a20'); b.add(PRIM.box, M(-0.875 + k * 0.35, 0.74, 0, 0, 0, 0, 0.35, 0.36, 0.06)); }
  b.color('#d42a20'); b.add(PRIM.box, M(0, 0.97, 0, 0, 0, 0, 2.1, 0.08, 0.08)); b.add(PRIM.box, M(0, 0.5, 0, 0, 0, 0, 2.1, 0.06, 0.06));
  b.color('#e8e8e8'); for (const x of [-0.95, 0.95]) { b.add(PRIM.box, M(x, 0.5, 0, 0, 0, 0, 0.08, 1.0, 0.08)); b.add(PRIM.box, M(x, 0.04, 0, 0, 0, 0, 0.12, 0.08, 0.75)); }
});
const cantiereParts = (n) => tpl('cantiere' + n, (B) => {
  const w = n * LANE_W - 0.1, x0 = -w / 2, x1 = w / 2, z0 = -3.2, z1 = 0;
  const f = B.get(MAT.fence);
  f.quad([x0, 0.12, z1], [x1, 0.12, z1], [x1, 2.15, z1], [x0, 2.15, z1], [0, 0, 1], [0, 0, w / 1.2, 1.6]);
  f.quad([x1, 0.12, z1], [x1, 0.12, z0], [x1, 2.15, z0], [x1, 2.15, z1], [1, 0, 0], [0, 0, 3.2 / 1.2, 1.6]);
  f.quad([x0, 0.12, z0], [x0, 0.12, z1], [x0, 2.15, z1], [x0, 2.15, z0], [-1, 0, 0], [0, 0, 3.2 / 1.2, 1.6]);
  f.quad([x1, 0.12, z0], [x0, 0.12, z0], [x0, 2.15, z0], [x1, 2.15, z0], [0, 0, -1], [0, 0, w / 1.2, 1.6]);
  const p = B.get(MAT.prop);
  p.color('#9a9a96'); for (const x of [x0, x1]) for (const z of [z0, z1, (z0 + z1) / 2]) p.add(PRIM.box, M(x, 0.1, z, 0, 0, 0, 0.28, 0.2, 0.6));
  p.color('#d9d9d6'); for (const x of [x0, x1]) for (const z of [z0, z1]) p.add(PRIM.box, M(x, 1.12, z, 0, 0, 0, 0.05, 2.05, 0.05));
  const nk = Math.floor(w / 0.4);
  for (let k = 0; k < nk; k++) { p.color(k % 2 ? '#f2f2f2' : '#d42a20'); p.add(PRIM.box, M(x0 + 0.2 + k * 0.4, 0.45, z1 + 0.05, 0, 0, 0, 0.4, 0.3, 0.04)); }
  p.color('#6b4c33'); p.add(PRIM.ico0, M(-w * 0.15, 0.25, -1.6, 0, 0.5, 0, w * 0.3, 0.95, 1.1));
  if (n === 2) {
    p.color('#f2b600'); p.add(PRIM.box, M(0.6, 1.0, -1.9, 0, 0.3, 0, 1.6, 0.8, 1.3));
    p.add(PRIM.box, M(0.25, 1.85, -1.75, 0, 0.3, 0, 0.85, 0.95, 0.85));
    p.color('#2a3036'); p.add(PRIM.box, M(0.25, 1.95, -1.33, 0, 0.3, 0, 0.7, 0.55, 0.02));
    p.color('#222'); p.add(PRIM.box, M(0.6, 0.45, -1.9, 0, 0.3, 0, 1.8, 0.4, 1.6));
    p.color('#f2b600'); p.add(PRIM.box, M(1.5, 2.6, -1.4, 0, 0.3, -0.9, 0.22, 2.1, 0.22)); p.add(PRIM.box, M(2.15, 3.2, -1.15, 0, 0.3, 0.6, 0.18, 1.4, 0.18));
    p.color('#3a3a3a'); p.add(PRIM.box, M(2.5, 2.55, -1.0, 0, 0.3, 0.3, 0.5, 0.4, 0.55));
  } else {
    p.color('#ff6f1a'); for (const x of [x0 + 0.3, 0, x1 - 0.3]) p.add(PRIM.cone, M(x, 0.35, 0.45, 0, 0, 0, 0.18, 0.7, 0.18));
  }
  const g = B.get(MAT.glow); g.color('#ffa31a'); g.add(PRIM.sphLo, M(x0 + 0.1, 2.25, z1, 0, 0, 0, 0.1)); g.add(PRIM.sphLo, M(x1 - 0.1, 2.25, z1, 0, 0, 0, 0.1));
});
const ponteggioParts = (n) => tpl('pont' + n, (B) => {
  const hw = (n * LANE_W) / 2;
  const p = B.get(MAT.prop);
  p.color('#b8bcc0');
  for (const x of [-hw - 0.05, hw + 0.05]) for (const z of [-0.55, 0.55]) p.add(PRIM.cylLo, M(x, 1.8, z, 0, 0, 0, 0.045, 3.6, 0.045));
  for (const y of [1.3, 2.62, 3.45]) for (const z of [-0.55, 0.55]) p.add(PRIM.cylLo, M(0, y, z, 0, 0, Math.PI / 2, 0.04, 2 * hw + 0.1, 0.04));
  for (const x of [-hw - 0.05, hw + 0.05]) for (const y of [0.3, 1.3, 2.62]) p.add(PRIM.cylLo, M(x, y, 0, Math.PI / 2, 0, 0, 0.04, 1.1, 0.04));
  p.color('#9b7b55'); p.add(PRIM.box, M(0, 2.72, 0, 0, 0, 0, 2 * hw + 0.2, 0.12, 1.3));
  p.color('#3d6b4a'); p.box(-hw, 2.8, 0.5, hw, 3.7, 0.56, 'pz');
  B.get(MAT.signs).quad([-hw, 1.3, 0.6], [hw, 1.3, 0.6], [hw, 2.6, 0.6], [-hw, 2.6, 0.6], [0, 0, 1], signUV(SIGN.LAVORI));
  B.get(MAT.glow).color('#ffa31a').add(PRIM.sphLo, M(-hw + 0.2, 2.7, 0.62, 0, 0, 0, 0.09));
});
const scavoParts = () => tpl('scavo', (B) => {
  const d = B.get(MAT.dirt), L = 3.6, x0 = -CURB, x1 = CURB, dp = 1.6;
  d.quad([x0, -dp, -L], [x1, -dp, -L], [x1, 0, -L], [x0, 0, -L], [0, 0, 1], [0, 0, 4, 0.8]);
  d.quad([x1, -dp, 0], [x0, -dp, 0], [x0, 0, 0], [x1, 0, 0], [0, 0, -1], [0, 0, 4, 0.8]);
  d.quad([x1, -dp, -L], [x1, -dp, 0], [x1, 0, 0], [x1, 0, -L], [-1, 0, 0], [0, 0, 1.8, 0.8]);
  d.quad([x0, -dp, 0], [x0, -dp, -L], [x0, 0, -L], [x0, 0, 0], [1, 0, 0], [0, 0, 1.8, 0.8]);
  d.quad([x0, -dp, 0], [x1, -dp, 0], [x1, -dp, -L], [x0, -dp, -L], [0, 1, 0], [0, 0, 4, 1.8]);
  const p = B.get(MAT.prop);
  p.color('#2f6fb3'); p.add(PRIM.cylLo, M(0, -1.35, -1.2, 0, 0, Math.PI / 2, 0.16, 2 * CURB, 0.16));
  p.color('#e8c21e'); p.add(PRIM.cylLo, M(0, -1.4, -2.5, 0, 0, Math.PI / 2, 0.12, 2 * CURB, 0.12));
  for (const sx of [-1, 1]) {
    const x = sx * (CURB + 0.3);
    for (let k = 0; k < 6; k++) { p.color(k % 2 ? '#f2f2f2' : '#d42a20'); p.add(PRIM.box, M(x, 0.85, 0.3 - k * 0.72 - 0.36, 0, 0, 0, 0.05, 0.3, 0.72)); }
    p.color('#e8e8e8'); for (const z of [0.3, -L - 0.3]) p.add(PRIM.box, M(x, 0.55, z, 0, 0, 0, 0.07, 1.1, 0.07));
    p.color('#ff6f1a'); for (const z of [0.5, -L - 0.5]) p.add(PRIM.cone, M(sx * (CURB - 0.25), 0.35, z, 0, 0, 0, 0.18, 0.7, 0.18));
  }
});
const concaParts = () => tpl('conca', (B) => {
  const L = 4.0, wy = -1.25, x0 = -HW, x1 = HW;
  B.get(MAT.water).quad([x0, wy, 0], [x1, wy, 0], [x1, wy, -L], [x0, wy, -L], [0, 1, 0], [0, 0, 2 * HW / 4, 1]);
  const p = B.get(MAT.prop);
  p.color('#a89a84');
  p.quad([x0, wy - 0.3, -L], [x1, wy - 0.3, -L], [x1, 0.14, -L], [x0, 0.14, -L], [0, 0, 1]);
  p.quad([x1, wy - 0.3, 0], [x0, wy - 0.3, 0], [x0, 0.14, 0], [x1, 0.14, 0], [0, 0, -1]);
  p.quad([x1, wy - 0.3, -L], [x1, wy - 0.3, 0], [x1, 0.14, 0], [x1, 0.14, -L], [-1, 0, 0]);
  p.quad([x0, wy - 0.3, 0], [x0, wy - 0.3, -L], [x0, 0.14, -L], [x0, 0.14, 0], [1, 0, 0]);
  p.color('#d8cdb8'); p.box(x0, 0.0, -0.25, x1, 0.16, 0.0, 'py pz'); p.box(x0, 0.0, -L, x1, 0.16, -L + 0.25, 'py pz');
  p.color('#5e4128');
  for (const sx of [-1, 1]) { p.add(PRIM.box, M(sx * (HW - 0.4), wy + 0.6, -L / 2, 0, 0, 0, 0.3, 1.5, L - 0.2)); p.add(PRIM.box, M(sx * (HW + 1.2), 0.75, -L / 2 + 1.6, 0, 0, 0, 2.6, 0.18, 0.18)); }
});
const tramParts = () => tpl('tram', buildTram);
// ombrellone da bar: otto spicchi a colori alterni, falde con la punta, pomolo in cima
function umbrella(p, y, r, c1, c2, n = 8) {
  const top = y + 0.5, mid = 0.52, ym = y + 0.3;
  const P = (k, rr, yy) => { const an = (k / n) * Math.PI * 2 + Math.PI / n; return [Math.cos(an) * rr, yy, Math.sin(an) * rr]; };
  for (let k = 0; k < n; k++) {
    const a = P(k, r, y), b = P(k + 1, r, y), ma = P(k, r * mid, ym), mb = P(k + 1, r * mid, ym), pk = P(k + 0.5, r * 1.02, y - 0.2);
    const pos = [0, top, 0, ...mb, ...ma, ...ma, ...mb, ...b, ...a, ...a, ...b, ...[b[0], y - 0.12, b[2]], ...[a[0], y - 0.12, a[2]], ...pk];
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex([0, 1, 2, 3, 4, 5, 3, 5, 6, 7, 8, 9, 7, 9, 10, 10, 9, 11]);
    g.computeVertexNormals();
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(12 * 2), 2));
    p.color(k % 2 ? c2 : c1); p.add(g);
  }
  p.color('#e8e2d4'); p.add(PRIM.sphLo, M(0, top + 0.06, 0, 0, 0, 0, 0.08));
}
const dehorsParts = (v) => tpl('dehors' + v, (B) => {
  const p = B.get(MAT.prop);
  const umb = ['#c62f2f', '#2f6b45', '#e9e2d3', '#2b4f87'][v];
  const chair = ['#b8956a', '#2f4f3f', '#c9c2b5', '#7a3b2a'][v];
  for (const z of [-0.95, 0.95]) {
    p.color('#2b2b2b'); p.add(PRIM.cylLo, M(0, 0.38, z, 0, 0, 0, 0.04, 0.72, 0.04)); p.add(PRIM.cylLo, M(0, 0.02, z, 0, 0, 0, 0.25, 0.04, 0.25));
    p.color('#f2efe9'); p.add(PRIM.cyl, M(0, 0.75, z, 0, 0, 0, 0.45, 0.04, 0.45));
    p.color('#ffffff'); p.add(PRIM.cylLo, M(0.12, 0.82, z + 0.1, 0, 0, 0, 0.05, 0.08, 0.05)); p.add(PRIM.cylLo, M(-0.15, 0.82, z - 0.08, 0, 0, 0, 0.05, 0.08, 0.05));
    for (const sx of [-1, 1]) {
      p.color(chair); p.add(PRIM.box, M(sx * 0.75, 0.45, z, 0, 0, 0, 0.42, 0.05, 0.42)); p.add(PRIM.box, M(sx * 0.95, 0.7, z, 0, 0, 0, 0.05, 0.45, 0.42));
      for (const dz of [-0.17, 0.17]) for (const dx of [-0.17, 0.17]) p.add(PRIM.box, M(sx * 0.75 + dx, 0.22, z + dz, 0, 0, 0, 0.03, 0.45, 0.03));
    }
  }
  p.color('#d9d4c8'); p.add(PRIM.cylLo, M(0, 1.25, 0, 0, 0, 0, 0.04, 2.5, 0.04));
  umbrella(p, 2.32, 1.8, umb, v === 2 ? '#c9b48a' : '#f4efe4');
  p.color('#3b5a35'); for (const z of [-1.85, 1.85]) { p.add(PRIM.box, M(0, 0.25, z, 0, 0, 0, 1.8, 0.5, 0.35)); p.color(pick(greens)); p.add(PRIM.ico0, M(0, 0.65, z, 0, 0, 0, 0.8, 0.35, 0.3)); p.color('#3b5a35'); }
});
const fiorieraParts = () => tpl('fioriera', (B) => {
  const p = B.get(MAT.prop);
  p.color('#b9b6ae'); p.add(PRIM.box, M(0, 0.42, 0, 0, 0, 0, 1.8, 0.84, 2.0));
  for (let k = 0; k < 5; k++) { p.color(pick(greens)); p.add(PRIM.ico0, M(rand(-0.6, 0.6), 0.95, rand(-0.7, 0.7), 0, rand(0, 3), 0, rand(0.3, 0.45))); }
});
const biciParts = () => tpl('bici', (B) => {
  const p = B.get(MAT.prop);
  for (const z of [-0.6, 0, 0.6]) {
    p.color('#1d1d1d'); for (const x of [-0.52, 0.52]) p.add(PRIM.ring, M(x, 0.36, z, 0, 0, 0, 0.33, 0.33, 0.4));
    p.color(pick(['#c62f2f', '#2b4f87', '#e9e2d3', '#2f6b45', '#e8b923']));
    p.add(PRIM.box, M(0, 0.56, z, 0, 0, 0.2, 0.75, 0.04, 0.04)); p.add(PRIM.box, M(-0.25, 0.45, z, 0, 0, 1.1, 0.5, 0.04, 0.04)); p.add(PRIM.box, M(0.3, 0.48, z, 0, 0, -1.0, 0.45, 0.04, 0.04));
    p.color('#2a2a2a'); p.add(PRIM.box, M(-0.15, 0.83, z, 0, 0, 0, 0.22, 0.05, 0.09)); p.add(PRIM.box, M(0.5, 0.88, z, 0, 0, 0, 0.05, 0.05, 0.45));
  }
  p.color('#777b80'); p.add(PRIM.box, M(0, 0.5, 0, 0, 0, 0, 0.05, 0.05, 1.6));
});
const saracinescaParts = () => tpl('saracinesca', (B) => {
  const p = B.get(MAT.prop), x0 = -HW, x1 = HW;
  for (let y = 1.32, k = 0; y < METRO_H; y += 0.16, k++) { p.color(k % 2 ? '#8d9196' : '#777b80'); p.box(x0, y, -0.05, x1, y + 0.16, 0.05, 'pz nz'); }
  p.color('#ffd21f'); p.box(x0, 1.18, -0.08, x1, 1.32, 0.08, 'pz nz ny py');
  p.color('#1a1a1a'); for (let x = x0 + 0.2; x < x1; x += 0.55) p.add(PRIM.box, M(x, 1.25, 0.085, 0, 0, 0.7, 0.1, 0.16, 0.01));
});
const lavoriMParts = () => tpl('lavoriM', (B) => {
  const p = B.get(MAT.prop);
  p.color('#c9a46b'); p.box(-1.1, 0, -0.05, 1.1, 2.35, 0.05, 'pz nz py px nx');
  B.get(MAT.signs).quad([-1.08, 0.9, 0.07], [1.08, 0.9, 0.07], [1.08, 1.5, 0.07], [-1.08, 1.5, 0.07], [0, 0, 1], signUV(SIGN.LAVORI));
  p.color('#2a2a2a'); for (const x of [-0.9, 0.9]) p.add(PRIM.box, M(x, 0.06, 0, 0, 0, 0, 0.15, 0.12, 0.8));
  B.get(MAT.glow).color('#ffa31a').add(PRIM.sphLo, M(0, 2.45, 0.05, 0, 0, 0, 0.1));
});
const tripodParts = () => tpl('tripod', (B) => {
  const p = B.get(MAT.prop);
  p.color('#1d1d1d'); for (let k = 0; k < 3; k++) { const a = (k / 3) * Math.PI * 2; p.add(PRIM.box, M(Math.cos(a) * 0.2, 0.6, Math.sin(a) * 0.2, Math.sin(a) * 0.3, 0, -Math.cos(a) * 0.3, 0.025, 1.25, 0.025)); }
  p.add(PRIM.box, M(0, 1.35, 0, 0, 0, 0, 0.03, 0.4, 0.03)); p.add(PRIM.box, M(0, 1.58, 0, 0, 0, 0, 0.09, 0.16, 0.015));
  B.get(MAT.glow).color('#fffaf0').add(PRIM.torus, M(0, 1.58, 0, 0, 0, 0, 0.28, 0.28, 0.6));
});
const suitcaseParts = () => tpl('suitcase', (B) => {
  const p = B.get(MAT.prop);
  p.color(pick(['#1f3b68', '#8c2f2f', '#2d2d2d'])); p.add(PRIM.box, M(0, 0.36, 0, 0, 0, 0, 0.42, 0.62, 0.26));
  p.color('#1a1a1a'); p.add(PRIM.box, M(0, 0.85, 0.08, 0, 0, 0, 0.3, 0.04, 0.03)); for (const x of [-0.14, 0.14]) p.add(PRIM.box, M(x, 0.75, 0.08, 0, 0, 0, 0.02, 0.22, 0.02));
});
// postazione dei soldati: gazebo con telo mimetico, balza con lo stemma, tavolino con radio e thermos,
// bandierina sull'angolo verso il centro della strada (side: da che parte della via sta il gazebo)
const presidioParts = (side) => tpl('presidio' + side, (B) => {
  const p = B.get(MAT.prop), cm = B.get(MAT.camo), em = B.get(MAT.emblem);
  const E = 1.12, H = 2.2, L = 1.04;
  p.color('#3b4330');
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    p.add(PRIM.cylLo, M(sx * L, H / 2, sz * L, 0, 0, 0, 0.032, H, 0.032));
    p.add(PRIM.cylLo, M(sx * L, 0.02, sz * L, 0, 0, 0, 0.09, 0.04, 0.09));
  }
  p.box(-L, H - 0.06, L - 0.02, L, H, L + 0.02, 'ny pz nz'); p.box(-L, H - 0.06, -L - 0.02, L, H, -L + 0.02, 'ny pz nz');
  p.box(-L - 0.02, H - 0.06, -L, -L + 0.02, H, L, 'ny px nx'); p.box(L - 0.02, H - 0.06, -L, L + 0.02, H, L, 'ny px nx');
  // telo a piramide
  cm.add(PRIM.cone4, M(0, H + 0.3, 0, 0, Math.PI / 4, 0, E * Math.SQRT2, 0.6, E * Math.SQRT2));
  // balza con lo stemma sui quattro lati
  const V0 = H - 0.3, V1 = H + 0.005;
  em.quad([-E, V0, E], [E, V0, E], [E, V1, E], [-E, V1, E], [0, 0, 1], [0, 0, 1, 1]);
  em.quad([E, V0, -E], [-E, V0, -E], [-E, V1, -E], [E, V1, -E], [0, 0, -1], [0, 0, 1, 1]);
  em.quad([E, V0, E], [E, V0, -E], [E, V1, -E], [E, V1, E], [1, 0, 0], [0, 0, 1, 1]);
  em.quad([-E, V0, -E], [-E, V0, E], [-E, V1, E], [-E, V1, -E], [-1, 0, 0], [0, 0, 1, 1]);
  // tavolino pieghevole in fondo, con radio da campo e thermos
  p.color('#7b7b6a'); p.box(-0.55, 0.72, -0.86, 0.55, 0.76, -0.36, 'py ny pz nz px nx');
  p.color('#34342f'); for (const sx of [-0.5, 0.5]) for (const sz of [-0.8, -0.42]) p.add(PRIM.cylLo, M(sx, 0.36, sz, 0, 0, 0, 0.017, 0.72, 0.017));
  p.color('#4b5334'); p.add(PRIM.rbox, M(-0.22, 0.86, -0.62, 0, 0.25, 0, 0.32, 0.2, 0.18));
  p.color('#1e1e1e'); p.add(PRIM.cylLo, M(-0.33, 1.12, -0.64, 0, 0, 0.12, 0.008, 0.34, 0.008)); p.add(PRIM.sphXs, M(-0.13, 0.9, -0.52, 0, 0, 0, 0.025));
  p.color('#9aa1a6'); p.add(PRIM.cyl, M(0.26, 0.89, -0.56, 0, 0, 0, 0.05, 0.25, 0.05));
  p.color('#2a2a2a'); p.add(PRIM.cylLo, M(0.26, 1.03, -0.56, 0, 0, 0, 0.056, 0.04, 0.056));
  // bandierina tricolore su un'asta all'angolo in fondo, dal lato del centro strada
  const fx = -side * L;
  p.color('#3b4330'); p.add(PRIM.cylLo, M(fx, H + 0.55, -L, 0, 0, 0, 0.016, 1.1, 0.016)); p.add(PRIM.sphXs, M(fx, H + 1.12, -L, 0, 0, 0, 0.03));
  [['#1f8a4c', 0], ['#f4f2ea', 1], ['#cf2a3a', 2]].forEach(([col, k]) => {
    p.color(col);
    const a = fx - side * (0.02 + k * 0.15), b = a - side * 0.15;
    p.box(Math.min(a, b), H + 0.78, -L - 0.006, Math.max(a, b), H + 1.06, -L + 0.006, 'pz nz py ny px nx');
  });
});

// ---------- Costruttori ----------
const SCOOTER_COLS = ['#19b3a6', '#f26b1d', '#7b5cff', '#e23b4a'];
function base(kind, s, extra) { return Object.assign({ kind, s, boxes: [], hit: false, passed: false, mesh: null }, extra); }
function laneBox(l0, l1, s0, s1, y0, y1, soft) { return { x0: LX(l0) - 1.05, x1: LX(l1) + 1.05, s0, s1, y0, y1, soft }; }

export function mkScooter(s, lane) {
  const ob = base('scooter', s, { soft: true, low: true });
  ob.mesh = inst(scooterParts(pick(SCOOTER_COLS)));
  ob.mesh.position.set(LX(lane), 0, -s); ob.mesh.rotation.y = rand(-0.35, 0.35);
  ob.boxes.push({ x0: LX(lane) - 0.85, x1: LX(lane) + 0.85, s0: s - 0.4, s1: s + 0.4, y0: 0, y1: 0.45, soft: true });
  return ob;
}
export function mkTransenna(s, lanes) {
  const ob = base('transenna', s, { soft: true, low: true });
  ob.mesh = new THREE.Group();
  for (const l of lanes) { const u = inst(transennaParts()); u.position.set(LX(l), 0, 0); ob.mesh.add(u); }
  ob.mesh.position.z = -s;
  ob.boxes.push(laneBox(Math.min(...lanes), Math.max(...lanes), s - 0.25, s + 0.25, 0, 1.0, true));
  return ob;
}
export function mkCantiere(s, l0, n) {
  const ob = base('cantiere', s, { hard: true });
  ob.mesh = inst(cantiereParts(n));
  ob.mesh.position.set((LX(l0) + LX(l0 + n - 1)) / 2, 0, -s);
  ob.boxes.push(laneBox(l0, l0 + n - 1, s - 0.25, s + 3.2, 0, 2.3, false));
  return ob;
}
export function mkPonteggio(s, l0, n) {
  const ob = base('ponteggio', s, { hard: true, high: true });
  ob.mesh = inst(ponteggioParts(n));
  ob.mesh.position.set((LX(l0) + LX(l0 + n - 1)) / 2, 0, -s);
  ob.boxes.push({ x0: LX(l0) - 1.15, x1: LX(l0 + n - 1) + 1.15, s0: s - 0.5, s1: s + 0.5, y0: 1.25, y1: 2.75, soft: false });
  return ob;
}
export function mkScavo(s) {
  const ob = base('scavo', s, { gap: true });
  ob.mesh = inst(scavoParts()); ob.mesh.position.z = -s;
  ob.boxes.push({ gap: true, s0: s + 0.2, s1: s + 3.4, x0: -9, x1: 9, y0: -9, y1: 0 });
  ob.hole = { s0: s, s1: s + 3.6, full: false };
  return ob;
}
export function mkConca(s) {
  const ob = base('conca', s, { gap: true, water: true });
  ob.mesh = inst(concaParts()); ob.mesh.position.z = -s;
  ob.boxes.push({ gap: true, s0: s + 0.2, s1: s + 3.8, x0: -9, x1: 9, y0: -9, y1: 0 });
  ob.hole = { s0: s, s1: s + 4.0, full: true };
  return ob;
}
const fermataParts = () => tpl('fermata', (B) => stopSign(B, 0, 0));
// Edicola verde sul marciapiede (lato strada verso -x, centrata nell'origine, lunga 2.6 m lungo la via)
const EDI = { w: 1.3, len: 2.6, h: 2.3 };
const edicolaParts = () => tpl('edicola', (B) => {
  const p = B.get(MAT.prop), { w, len, h } = EDI;
  p.color('#2f5a3a'); p.add(PRIM.box, M(0, h / 2, 0, 0, 0, 0, w, h, len));
  p.color('#24452d'); p.add(PRIM.box, M(0, h + 0.1, 0, 0, 0, 0, w + 0.32, 0.2, len + 0.36));
  p.color('#e9e3d1'); p.add(PRIM.box, M(-w / 2 - 0.02, 0.85, 0, 0, 0, 0, 0.12, 0.08, len - 0.2));
  // riviste e giornali esposti sul lato verso la strada
  const cols = ['#e8487f', '#ffd21f', '#19c3b0', '#ee7d22', '#f4f1ea', '#2b4f87', '#c62f2f', '#8cc63f'];
  const x = -w / 2 - 0.012;
  for (let row = 0; row < 3; row++) for (let c = 0; c < 4; c++) {
    const y0 = 0.95 + row * 0.38, z0 = -1.1 + c * 0.56;
    p.color(cols[(row * 5 + c * 3) % cols.length]);
    p.quad([x, y0, z0], [x, y0, z0 + 0.46], [x, y0 + 0.32, z0 + 0.46], [x, y0 + 0.32, z0], [-1, 0, 0]);
  }
  const sg = B.get(MAT.signs), u = signUV(SIGN.EDICOLA), y0 = 1.83, y1 = 2.15, z = len / 2 + 0.012;
  sg.quad([-0.6, y0, z], [0.6, y0, z], [0.6, y1, z], [-0.6, y1, z], [0, 0, 1], u);
  sg.quad([0.6, y0, -z], [-0.6, y0, -z], [-0.6, y1, -z], [0.6, y1, -z], [0, 0, -1], u);
});
// Agguato: un maranza aspetta dietro l'edicola, sbuca col coltello e salta nella corsia di chi arriva.
// Fasi (secondi dal via): 0-0.32 esce di lato, 0.32-0.74 salto nella corsia, poi affondi. La corsia lontana resta sempre libera.
export const AGG = { trig: 1.5, out: 0.32, land: 0.74 };
export function mkAgguato(s, side) {
  const ob = base('agguato', s, { side, tau: -1, target: null, done: false, sLand: s + 1.6 });
  ob.mesh = new THREE.Group();
  const k = inst(edicolaParts());
  k.position.set(side * (CURB + 0.78), 0, -(s + EDI.len / 2));
  if (side < 0) k.rotation.y = Math.PI;
  ob.mesh.add(k);
  const r = makeRig(pick(POOL.lama));
  const kn = makeKnife(); kn.position.y = r.fistDY || 0; r.elR.add(kn); ob.knife = kn;
  r.root.add(makeShadow(0.9));
  ob.rigs = [r];
  ob.hideX = side * (CURB + 0.85); ob.hideS = s + EDI.len + 0.55;
  r.root.position.set(ob.hideX, 0, -ob.hideS); r.root.rotation.y = Math.PI;
  ob.mesh.add(r.root);
  ob.boxes.push({ x0: 0, x1: 0, s0: -999, s1: -999, y0: 0, y1: 1.9, soft: false });
  ob.clear = { side, s0: s - 1.5, s1: s + EDI.len + 2 };
  return ob;
}
export function mkTram(s, moving) {
  const ob = base('tram', s, { hard: true, moving, active: false, sc: s + 6.5 });
  ob.mesh = inst(tramParts()); ob.mesh.position.set(0, 0, -ob.sc);
  ob.boxes.push({ x0: -1.25, x1: 1.25, s0: s, s1: s + 13, y0: 0, y1: 3.4, soft: false });
  if (!moving) {
    // tram fermo alla fermata: palina sul marciapiede accanto al muso
    const g = new THREE.Group(); g.add(ob.mesh);
    const f = inst(fermataParts()); f.position.set((chance(0.5) ? 1 : -1) * (CURB + 0.4), 0, -(s + 1.2)); g.add(f);
    ob.tramMesh = ob.mesh; ob.mesh = g;
  }
  return ob;
}
// Il tram parte nascosto nella galleria in fondo alla via (muso in sT0) e incrocia il giocatore in sMeet
export function tramFromTunnel(ob, sT0) {
  ob.sMeet = ob.s;
  const travel = sT0 - ob.sMeet;
  ob.lead = Math.min(7.5, Math.max(3.5, travel / 10.5));
  ob.s = sT0; ob.sc = sT0 + 6.5;
  ob.mesh.position.z = -ob.sc;
  const b = ob.boxes[0]; b.s0 = sT0; b.s1 = sT0 + 13;
}
export function mkTiktoker(s, lane, dir) {
  const ob = base('tiktok', s, { soft: true, lane, photo: true });
  const sp = pick(POOL.tiktok), r = makeRig(sp);
  r.root.rotation.y = dir > 0 ? -Math.PI / 2 : Math.PI / 2;
  const st = makeSelfieStick(dir > 0 ? 1 : -1, sp.phone); st.position.y = r.fistDY || 0; r.elR.add(st);
  r.root.add(makeShadow(0.9));
  ob.rigs = [r];
  ob.mesh = new THREE.Group(); ob.mesh.add(r.root); ob.mesh.position.set(LX(lane), 0, -s);
  ob.boxes.push({ x0: LX(lane) - 0.5, x1: LX(lane) + 0.5, s0: s - 0.35, s1: s + 0.35, y0: 0, y1: 1.85, soft: true });
  const a = LX(lane) + dir * 0.45, b = LX(lane) + dir * 2.45;
  ob.boxes.push({ x0: Math.min(a, b), x1: Math.max(a, b), s0: s - 0.3, s1: s + 0.3, y0: 1.12, y1: 1.55, soft: true });
  return ob;
}
export function mkBalletto(s) {
  const ob = base('balletto', s, { soft: true, phase: rand(0, 2.8), xG: -1.15 });
  ob.mesh = new THREE.Group(); ob.rigs = [];
  const grp = new THREE.Group(); ob.mesh.add(grp); ob.grp = grp;
  const crew = [...POOL.tiktok].sort(() => Math.random() - 0.5);
  [-1.55, 0, 1.55].forEach((dx, i) => {
    const r = makeRig(crew[i % crew.length]); r.root.rotation.y = Math.PI; r.root.position.x = dx; r.style = i % 3;
    r.root.add(makeShadow(0.9)); grp.add(r.root); ob.rigs.push(r);
  });
  const tp = inst(tripodParts()); const side = chance(0.5) ? 1 : -1;
  tp.position.set(side * 4.5, 0.14, 2.8); tp.rotation.y = side * 0.5; ob.mesh.add(tp);
  ob.mesh.position.z = -s;
  ob.boxes.push({ x0: -3.2, x1: 0.95, s0: s - 0.55, s1: s + 0.55, y0: 0, y1: 1.85, soft: true });
  return ob;
}
export function mkDehors(s, lane) {
  const ob = base('dehors', s, { soft: true });
  ob.mesh = inst(dehorsParts(Math.floor(Math.random() * 4)));
  ob.mesh.position.set(LX(lane), 0, -s);
  ob.boxes.push({ x0: LX(lane) - 1.05, x1: LX(lane) + 1.05, s0: s - 1.9, s1: s + 1.9, y0: 0, y1: 2.7, soft: true });
  return ob;
}
export function mkFioriera(s, lane) {
  const ob = base('fioriera', s, { soft: true, low: true });
  ob.mesh = inst(fiorieraParts()); ob.mesh.position.set(LX(lane), 0, -s);
  ob.boxes.push({ x0: LX(lane) - 0.9, x1: LX(lane) + 0.9, s0: s - 1.0, s1: s + 1.0, y0: 0, y1: 0.92, soft: true });
  return ob;
}
export function mkBici(s, lane) {
  const ob = base('bici', s, { soft: true, low: true });
  ob.mesh = inst(biciParts()); ob.mesh.position.set(LX(lane), 0, -s);
  ob.boxes.push({ x0: LX(lane) - 0.85, x1: LX(lane) + 0.85, s0: s - 0.9, s1: s + 0.9, y0: 0, y1: 0.98, soft: true });
  return ob;
}
export function mkViaggiatore(s, lane) {
  const ob = base('viaggiatore', s, { soft: true });
  const r = makeRig(pick(POOL.travel)); r.root.rotation.y = Math.PI + rand(-0.6, 0.6); r.root.add(makeShadow(0.9));
  const sc = inst(suitcaseParts()); sc.position.set(0.45, 0, 0.1);
  ob.rigs = [r]; ob.mesh = new THREE.Group(); ob.mesh.add(r.root); ob.mesh.add(sc);
  ob.mesh.position.set(LX(lane), 0, -s);
  ob.boxes.push({ x0: LX(lane) - 0.75, x1: LX(lane) + 0.8, s0: s - 0.4, s1: s + 0.4, y0: 0, y1: 1.85, soft: true });
  return ob;
}
// postazione dei soldati su una corsia laterale: due soldati davanti al gazebo, rivolti verso chi arriva
export function mkPresidio(s, lane) {
  const side = lane > 0 ? 1 : -1;
  const ob = base('presidio', s, { soft: true, lane, side });
  ob.mesh = new THREE.Group(); ob.mesh.add(inst(presidioParts(side)));
  const pool = POOL.soldier, i0 = Math.floor(Math.random() * pool.length);
  const a = makeRig(pool[i0]), b = makeRig(pool[(i0 + 1) % pool.length]);
  a.root.position.set(-side * 0.45, 0, 1.0); a.root.rotation.y = Math.PI - side * 0.45;
  b.root.position.set(side * 0.5, 0, 0.7); b.root.rotation.y = Math.PI - side * 0.2;
  for (const r of [a, b]) { r.root.add(makeShadow(0.9)); ob.mesh.add(r.root); poseGuard(r, 0); }
  ob.rigs = [a, b]; ob.speaker = a;
  ob.mesh.position.set(LX(lane), 0, -s);
  ob.boxes.push({ x0: LX(lane) - 1.08, x1: LX(lane) + 1.08, s0: s - 1.35, s1: s + 1.15, y0: 0, y1: 2.6, soft: true });
  return ob;
}
export function mkSaracinesca(s) {
  const ob = base('saracinesca', s, { hard: true, high: true });
  ob.mesh = inst(saracinescaParts()); ob.mesh.position.z = -s;
  ob.boxes.push({ x0: -HW, x1: HW, s0: s - 0.3, s1: s + 0.3, y0: 1.2, y1: 6, soft: false });
  return ob;
}
export function mkLavoriM(s, lanes) {
  const ob = base('lavori', s, { hard: true });
  ob.mesh = new THREE.Group();
  for (const l of lanes) { const u = inst(lavoriMParts()); u.position.x = LX(l); ob.mesh.add(u); }
  ob.mesh.position.z = -s;
  ob.boxes.push(laneBox(Math.min(...lanes), Math.max(...lanes), s - 0.2, s + 0.2, 0, 2.4, false));
  return ob;
}
export function mkPiccioni(s, lanes) {
  const ob = base('piccioni', s, { birds: [], flown: false });
  ob.mesh = new THREE.Group(); ob.mesh.position.z = -s;
  const lo = Math.min(...lanes), hi = Math.max(...lanes);
  const n = 5 + Math.floor(Math.random() * 4);
  for (let i = 0; i < n; i++) {
    const p = makePigeon();
    p.root.position.set(rand(LX(lo) - 0.9, LX(hi) + 0.9), 0, rand(-1.2, 1.2));
    p.root.rotation.y = rand(0, Math.PI * 2);
    ob.mesh.add(p.root); ob.birds.push(p);
  }
  ob.trigger = { x0: LX(lo) - 1.1, x1: LX(hi) + 1.1, s0: s - 1.4, s1: s + 1.4 };
  return ob;
}

// ---------- Aggiornamento per fotogramma ----------
const BEAT = 2.8;
export function updateObstacle(ob, dt, t, ctx) {
  if (ob.knock) {
    const k = ob.knock; k.t += dt;
    if (k.t < 1.2) {
      ob.mesh.position.x += k.vx * dt; ob.mesh.position.y += k.vy * dt; ob.mesh.position.z += k.vz * dt; k.vy -= 18 * dt;
      ob.mesh.rotation.x += k.spin * dt; ob.mesh.rotation.z += k.spin * 0.6 * dt;
      if (ob.mesh.position.y < 0 && k.vy < 0) { ob.mesh.position.y = 0; k.vy = 0; k.vx *= 0.5; k.vz *= 0.5; k.spin *= 0.5; }
    }
  }
  if (ob.kind === 'tiktok' && !ob.knock) poseFilm(ob.rigs[0], t + ob.s);
  // chi aspetta sta in piedi come una persona vera (movimento registrato), ognuno col suo tempo
  else if (ob.kind === 'viaggiatore' && !ob.knocked) playClip(ob.rigs[0], 'idle', t + ob.s, (Math.floor(ob.s) & 1) === 1);
  else if (ob.kind === 'balletto') {
    const ph = (t + ob.phase) % BEAT;
    let k;
    if (ph < 1.15) k = 0; else if (ph < 1.4) k = (ph - 1.15) / 0.25; else if (ph < 2.55) k = 1; else k = 1 - (ph - 2.55) / 0.25;
    k = k * k * (3 - 2 * k);
    ob.xG = -1.15 + 2.3 * k;
    ob.grp.position.x = ob.xG;
    const b = ob.boxes[0]; b.x0 = ob.xG - 2.05; b.x1 = ob.xG + 2.05;
    for (const r of ob.rigs) { if (ob.knocked) poseFall(r, 0.5); else poseDance(r, t + ob.phase, r.style); }
  } else if (ob.kind === 'tram' && ob.moving) {
    if (!ob.active && ctx.ahead != null) {
      // parte quando, alla velocità attuale, arriverà nel punto d'incontro insieme al giocatore
      const dist = ctx.ahead + ob.sMeet, v = Math.max(1, ctx.v);
      if (dist <= v * ob.lead) { ob.active = true; ob.vt = Math.min(16, Math.max(4, (ob.s - ob.sMeet) / Math.max(0.6, dist / v))); }
    }
    if (ob.active && !ob.announced && ctx.sameSeg && ob.s > ctx.ps && ob.s - ctx.ps < 110) { ob.announced = true; ctx.events.push({ type: 'tram', ob }); }
    if (ob.active) {
      const v = ob.vt * dt;
      ob.sc -= v; ob.s -= v;
      ob.mesh.position.z = -ob.sc;
      const b = ob.boxes[0]; b.s0 -= v; b.s1 -= v;
      if (ob.sc < -40) { ob.active = false; ob.moving = false; ob.mesh.visible = false; b.s0 = b.s1 = -999; }
    }
  } else if (ob.kind === 'agguato') {
    const r = ob.rigs[0], R = r.root;
    if (ob.steal) { thiefRide(ob, r, R, dt, t, ctx); return; }
    if (ob.rob) { thiefRun(ob, r, R, dt, t, ctx); return; }
    if (ob.strike) { thiefFly(ob, r, R, dt, t, ctx); return; }
    if (ob.knocked) { poseFall(r, 0.5); return; }
    if (ob.tau < 0) {
      playClip(r, 'idle', t + ob.s, (Math.floor(ob.s) & 1) === 1);
      // scatta solo nella via in cui si trova il giocatore, quando gli mancano ~1.5 s per arrivargli addosso
      if (ctx.sameSeg && ob.sLand - ctx.ps <= Math.max(1, ctx.v) * AGG.trig && ob.sLand - ctx.ps > 2) {
        ob.tau = 0; ctx.events.push({ type: 'agguato', ob });
      }
      return;
    }
    ob.tau += dt;
    const tau = ob.tau, peekX = ob.side * (CURB - 0.15);
    if (tau < AGG.out) {
      const k = tau / AGG.out, e = k * k * (3 - 2 * k);
      R.position.set(ob.hideX + (peekX - ob.hideX) * e, 0, -ob.hideS);
      R.rotation.y = Math.PI - ob.side * 0.5 * e;
      poseKnifeReady(r, t);
    } else if (tau < AGG.land) {
      if (ob.target === null) {
        // punta la corsia del giocatore in quel momento, ma non oltre il centro
        const pl = Math.max(-1, Math.min(1, Math.round(ctx.px / LANE_W)));
        ob.target = pl === -ob.side ? 0 : pl;
      }
      const k = (tau - AGG.out) / (AGG.land - AGG.out), e = k * k * (3 - 2 * k);
      R.position.set(peekX + (LX(ob.target) - peekX) * e, Math.sin(Math.PI * k) * 0.55, -(ob.hideS + (ob.sLand - ob.hideS) * e));
      R.rotation.y = Math.PI - ob.side * 0.5 * (1 - e);
      poseLeap(r);
    } else {
      const x = LX(ob.target);
      R.position.set(x, 0, -ob.sLand); R.rotation.y = Math.PI;
      const b = ob.boxes[0];
      if (!ob.done) { b.x0 = x - 0.55; b.x1 = x + 0.55; b.s0 = ob.sLand - 0.6; b.s1 = ob.sLand + 0.45; }
      if (!ob.done && ctx.sameSeg && ctx.ps > ob.sLand + 1.4) { ob.done = true; b.s0 = b.s1 = -999; if (!ob.hit) ctx.events.push({ type: 'agguatoOk', ob }); }
      if (ob.done) { R.rotation.y = 0; poseAngry(r, t); } else poseStab(r, t);
    }
  } else if (ob.kind === 'presidio') {
    const [a, b] = ob.rigs, d = ob.s - ctx.ps;
    // parlano quando il giocatore arriva nella loro via (circa un secondo e mezzo prima di passargli accanto)
    if (!ob.spoke && ctx.sameSeg && d > 2 && d < Math.max(24, ctx.v * 1.7)) { ob.spoke = true; ctx.events.push({ type: 'soldati', ob }); }
    if (ob.knocked) { ob.kT += dt; if (ob.kT < 1.6) { poseShock(a, t); poseShock(b, t); return; } }
    if (ob.spoke && ctx.sameSeg && d > -4) { poseClap(a, t + ob.s); poseSalute(b, t); }
    else { playClip(a, 'idle', t + ob.s); playClip(b, 'idle', t + ob.s + 2.3, true); }
  } else if (ob.kind === 'piccioni') {
    for (const p of ob.birds) updatePigeon(p, dt);
    if (!ob.flown && ctx.sameSeg && ob.s - ctx.ps < 10 && ob.s - ctx.ps > -2) {
      ob.flown = true;
      for (const p of ob.birds) flyPigeon(p, (p.root.position.x - ctx.px) * 0.4, -1.6);
      ctx.events.push({ type: 'pigeons', ob });
    }
    if (ob.flown) for (const p of ob.birds) if (p.life > 3) p.root.visible = false;
  }
}
// ---------- Il maranza col coltello dopo che l'hai investito ----------
const sstep01 = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
// sparisce lontano (o prima del fondo della via): la nebbia e la curvatura del mondo lo nascondono già
const goneFar = (s, ctx) => s - ctx.ps > 58 || (ctx.len && s > ctx.len - 3);
// ti ha fatto cadere: il tuo monopattino scivola fino a lui, ci salta sopra e ti supera
function thiefRide(ob, r, R, dt, t, ctx) {
  if (!ob.st) {
    const sc = new THREE.Mesh(scooterGeo(), MAT.prop); sc.castShadow = true; ob.mesh.add(sc);
    // l'urto lo butta di lato (nella corsia accanto, o sul marciapiede): così non ti copre mentre ti superano
    const x0 = R.position.x, tx = Math.abs(x0) < 0.4 ? ob.side * LANE_W : x0 + Math.sign(x0) * 1.5;
    ob.st = { t: 0, s: ob.sLand, x0, x: tx, v: 0, sc, s0: Math.min(ctx.ps, ob.sLand - 0.6) };
  }
  const S = ob.st; S.t += dt;
  if (S.gone) return;
  const k = S.t;
  if (k < 0.3) {
    // barcolla di lato; il monopattino, libero, gli scivola tra i piedi
    const e = sstep01(k / 0.3);
    R.position.set(S.x0 + (S.x - S.x0) * e, Math.sin(Math.PI * e) * 0.15, -(S.s + 0.6 * e)); R.rotation.set(0, Math.PI - ob.side * 0.6 * e, 0);
    poseGrab(r, 0.3); r.torso.rotation.set(0.3 * e, 0, -ob.side * 0.3 * Math.sin(Math.PI * e)); r.head.rotation.x = 0.35 * e;
    S.sc.position.set(S.x0 + (S.x - S.x0) * e, 0, -(S.s0 + (S.s + 0.6 - S.s0) * e)); S.sc.rotation.set(0, ob.side * 0.5 * Math.sin(Math.PI * e), 0);
  } else if (k < 0.56) {
    // ci salta sopra girandosi in avanti
    const e = sstep01((k - 0.3) / 0.26);
    R.position.set(S.x, Math.sin(Math.PI * e) * 0.42 + 0.17 * e, -(S.s + 0.6)); R.rotation.set(0, (Math.PI - ob.side * 0.6) * (1 - e), 0);
    poseLeap(r);
    S.sc.position.set(S.x, 0, -(S.s + 0.6)); S.sc.rotation.set(0, 0, 0);
  } else {
    // via: accelera, ti supera e ti saluta col coltello in mano
    if (!S.v) { S.v = 3; S.s += 0.6; }
    S.v = Math.min(ctx.v + 9, S.v + dt * 16);
    S.s += S.v * dt;
    R.position.set(S.x, 0.17, -S.s); R.rotation.set(0, 0, 0);
    poseThiefRide(r, t);
    S.sc.position.set(S.x, 0, -S.s);
    if (goneFar(S.s, ctx)) { S.gone = true; R.visible = false; S.sc.visible = false; }
  }
}
// ti ha svuotato le tasche: arraffa le monete scansandosi di lato mentre passi, poi scappa lungo il marciapiede
// più veloce di te (ti supera e lo vedi andare via col pugno pieno)
function thiefRun(ob, r, R, dt, t, ctx) {
  if (!ob.rb) {
    const x0 = R.position.x, xs = Math.max(-CURB + 0.4, Math.min(CURB - 0.4, x0 + ob.side * 1.3));
    ob.rb = { t: 0, s: ob.sLand, x0, xs, x: xs, v: 0, yaw: Math.PI };
  }
  const S = ob.rb; S.t += dt;
  if (S.gone) return;
  if (S.t < 0.4) {
    const e = sstep01(S.t / 0.25);
    R.position.set(S.x0 + (S.xs - S.x0) * e, 0, -S.s); R.rotation.set(0, Math.PI + ob.side * 0.5 * e, 0);
    poseGrab(r, sstep01(S.t / 0.1) * (1 - 0.4 * sstep01((S.t - 0.25) / 0.15)));
    return;
  }
  const k = S.t - 0.4, tx = ob.side * (CURB - 0.15);
  if (!S.v) S.v = Math.max(6, ctx.v * 0.8);
  S.v = Math.min(ctx.v + 5, S.v + dt * 20);
  S.s += S.v * dt;
  S.x += (tx - S.x) * (1 - Math.exp(-dt * 3));
  // si gira (da te alla strada davanti) e corre
  S.yaw += (Math.atan2(-(tx - S.x) * 0.3, 1) - S.yaw) * (1 - Math.exp(-dt * 10));
  R.position.set(S.x, 0, -S.s); R.rotation.set(0, S.yaw, 0);
  playClip(r, 'run', t * 1.2 + k);
  // il pugno con le monete in alto
  r.shR.rotation.set(2.75, 0, 0.3); r.elR.rotation.x = 0.35;
  if (goneFar(S.s, ctx)) { S.gone = true; R.visible = false; }
}
// in salto col monopattino lo stendi: vola all'indietro facendo un giro, cade sul marciapiede e scivola
// (in main.js tutto questo si vede al rallentatore, con la telecamera che ti gira intorno)
const G_FLY = 28, C_H = 0.9, LIE_H = 0.2;
function thiefFly(ob, r, R, dt, t, ctx) {
  if (!ob.sk) {
    const side = Math.abs(R.position.x) > 0.4 ? Math.sign(R.position.x) : ob.side;
    const vy = 4.6, tl = (vy + Math.sqrt(vy * vy + 2 * G_FLY * (C_H - LIE_H))) / G_FLY;
    const x0 = R.position.x, tx = side * (CURB + 0.85);
    ob.sk = { t: 0, x: x0, h: C_H, s: ob.sLand, vx: (tx - x0) / tl, vy, vs: Math.max(9, ctx.v * 0.82), rot: 0, wr: -(Math.PI * 2 + 1.5) / tl };
    // il coltello gli scappa di mano e vola per conto suo
    if (ob.knife) {
      ob.knife.removeFromParent(); ob.mesh.add(ob.knife);
      ob.kn = { x: x0, y: 1.3, s: ob.sLand, vx: -side * 1.6, vy: 6.5, vs: ob.sk.vs * 1.15, a: 0 };
    }
  }
  const K = ob.sk; K.t += dt;
  if (!K.landed) {
    K.vy -= G_FLY * dt; K.h += K.vy * dt; K.x += K.vx * dt; K.s += K.vs * dt; K.rot += K.wr * dt;
    if (K.h <= LIE_H && K.vy < 0) { K.landed = true; ctx.events.push({ type: 'strikeLand', ob, x: K.x, s: K.s }); }
    // perno al centro del corpo: la rotazione (attorno all'asse x del mondo) non lo fa girare intorno ai piedi
    R.rotation.set(K.rot, Math.PI, 0);
    R.position.set(K.x, K.h - C_H * Math.cos(K.rot), -K.s - C_H * Math.sin(K.rot));
    poseFlung(r, t);
  } else {
    K.vs = Math.max(0, K.vs - 16 * dt); K.s += K.vs * dt; K.vx *= Math.exp(-dt * 5); K.x += K.vx * dt * 0.25;
    // steso sulla schiena: i piedi stanno indietro rispetto al centro del corpo (la testa va avanti)
    R.rotation.set(0, Math.PI, 0); R.position.set(K.x, 0, -(K.s - 0.75));
    poseKO(r, t);
  }
  const kn = ob.kn;
  if (kn && !kn.done) {
    kn.vy -= G_FLY * dt; kn.y += kn.vy * dt; kn.x += kn.vx * dt; kn.s += kn.vs * dt; kn.a += dt * 17;
    if (kn.y <= 0.04 && kn.vy < 0) { kn.y = 0.04; kn.done = true; kn.a = Math.PI / 2; }
    ob.knife.position.set(kn.x, kn.y, -kn.s); ob.knife.rotation.set(kn.a, 0.6, kn.done ? Math.PI / 2 : 0);
  } else if (kn) { kn.vs = Math.max(0, kn.vs - 20 * dt); kn.s += kn.vs * dt; ob.knife.position.z = -kn.s; }
}
export function knock(ob, speed) {
  // i soldati non volano via: fanno un salto per lo spavento
  if (ob.kind === 'presidio') { ob.knocked = true; ob.kT = 0; return; }
  if (ob.kind === 'tiktok' || ob.kind === 'viaggiatore' || ob.kind === 'balletto' || ob.kind === 'agguato') {
    ob.knocked = true;
    for (const r of ob.rigs) poseFall(r, 0.5);
    return;
  }
  if (ob.hard) return;
  ob.knock = { t: 0, vx: rand(-2, 2), vy: 4 + rand(0, 2), vz: -(speed * 0.6 + 3), spin: rand(-8, 8) };
}

// ---------- Righe di ostacoli ----------
export const PATTERNS = {
  centro: [['scooter', 3], ['scooter2', 2], ['transenna', 2], ['cantiere', 2], ['ponteggio', 2], ['scavo', 1.4], ['tram', 2.2], ['tiktok', 2], ['balletto', 1.2], ['dehors', 1.5], ['piccioni', 1.3], ['combo', 2], ['agguato', 1.4], ['presidio', 1.6]],
  navigli: [['dehors', 3], ['bici', 2], ['tiktok', 2], ['balletto', 1.3], ['conca', 2], ['scooter', 1.4], ['transenna', 1], ['combo', 1.6], ['ponteggio', 1], ['agguato', 1.2], ['presidio', 1]],
  metro: [['viaggiatore', 3], ['saracinesca', 2], ['lavori', 2], ['tiktok', 1.5], ['transenna', 1.5], ['combo', 1.2], ['balletto', 0.6]],
  moderno: [['scooter', 2], ['scooter2', 2], ['fioriera', 2], ['tiktok', 2.5], ['balletto', 1.5], ['cantiere', 1.5], ['ponteggio', 1.5], ['scavo', 1], ['combo', 2], ['agguato', 1.4], ['presidio', 1.5]],
  galleria: [['tiktok', 3], ['balletto', 2], ['dehors', 2.2], ['piccioni', 1.6], ['scooter', 1.4], ['transenna', 1], ['combo', 1.5]],
};
const L3 = [-1, 0, 1];
const others = (l) => L3.filter((x) => x !== l);

function single(zone, s, lane, diff) {
  if (zone === 'galleria') zone = 'centro';
  const softs = { centro: ['scooter', 'tiktok', 'dehors'], navigli: ['bici', 'dehors', 'tiktok', 'scooter'], metro: ['viaggiatore', 'tiktok'], moderno: ['scooter', 'fioriera', 'tiktok'] }[zone];
  const hards = { centro: ['cantiere'], navigli: ['cantiere'], metro: ['lavori'], moderno: ['cantiere'] }[zone];
  let k = chance(0.35 + diff * 0.3) ? pick(hards) : pick(softs);
  if (k === 'dehors' && lane === 0) k = 'scooter';
  if (k === 'tiktok') return mkTiktoker(s, lane, lane === 0 ? (chance(0.5) ? 1 : -1) : -lane);
  if (k === 'scooter') return mkScooter(s, lane);
  if (k === 'dehors') return mkDehors(s, lane);
  if (k === 'bici') return mkBici(s, lane);
  if (k === 'viaggiatore') return mkViaggiatore(s, lane);
  if (k === 'fioriera') return mkFioriera(s, lane);
  if (k === 'lavori') return mkLavoriM(s, [lane]);
  return mkCantiere(s, lane, 1);
}

// Crea una riga: ostacoli, buche, corsie libere, lunghezza
export function makeRow(zone, s, diff, prevCenterUntil, opt = {}) {
  let kind = weighted(PATTERNS[zone]);
  // niente agguati a inizio partita o subito dopo una curva (servono metri per vederlo arrivare)
  if (kind === 'agguato' && (diff < 0.03 || s < 60)) kind = 'tiktok';
  const row = { obs: [], len: 1, free: [-1, 0, 1], jump: false, slide: false, kind };
  const lane = pick(L3);
  switch (kind) {
    case 'scooter': row.obs.push(mkScooter(s, lane)); row.free = others(lane); row.arcLane = lane; break;
    case 'scooter2': { const fl = pick(L3); for (const l of others(fl)) row.obs.push(mkScooter(s + (l === lane ? 0 : 0.6), l)); row.free = [fl]; row.len = 1.6; row.arcLane = pick(others(fl)); break; }
    case 'transenna': {
      const n = diff > 0.25 && chance(0.55) ? 3 : chance(0.5) ? 2 : 1;
      const lanes = n === 3 ? L3 : n === 2 ? (chance(0.5) ? [-1, 0] : [0, 1]) : [lane];
      row.obs.push(mkTransenna(s, lanes)); row.free = L3.filter((l) => !lanes.includes(l)); row.arcLane = lanes[0]; row.jump = n === 3; break;
    }
    case 'cantiere': {
      const n = chance(0.45) ? 2 : 1; const l0 = n === 2 ? (chance(0.5) ? -1 : 0) : lane;
      row.obs.push(mkCantiere(s, l0, n)); row.free = L3.filter((l) => l < l0 || l > l0 + n - 1); row.len = 3.5; break;
    }
    case 'ponteggio': {
      const n = diff > 0.2 && chance(0.6) ? 3 : 2; const l0 = n === 3 ? -1 : (chance(0.5) ? -1 : 0);
      row.obs.push(mkPonteggio(s, l0, n)); row.free = L3.filter((l) => l < l0 || l > l0 + n - 1); row.slide = n === 3; row.len = 1; break;
    }
    case 'scavo': { const o = mkScavo(s); row.obs.push(o); row.hole = o.hole; row.free = []; row.jump = true; row.len = 3.6; row.arcLane = pick(L3); row.arcMid = s + 1.8; break; }
    case 'conca': { const o = mkConca(s); row.obs.push(o); row.hole = o.hole; row.free = []; row.jump = true; row.len = 4; row.arcLane = pick(L3); row.arcMid = s + 2; break; }
    case 'tram': {
      const moving = opt.tramMove !== false && s > prevCenterUntil + 50 && chance(0.6);
      row.obs.push(mkTram(s, moving)); row.free = [-1, 1]; row.len = 13; row.tram = true;
      if (!moving && diff > 0.35 && chance(0.4)) { const sl = pick([-1, 1]); row.obs.push(mkScooter(s + 6, sl)); row.free = [-sl]; }
      break;
    }
    case 'tiktok': row.obs.push(mkTiktoker(s, lane, lane === 0 ? (chance(0.5) ? 1 : -1) : -lane)); row.free = others(lane); break;
    case 'agguato': {
      const side = opt.buildSide || (chance(0.5) ? 1 : -1);
      row.obs.push(mkAgguato(s, side)); row.free = [-side]; row.len = 3.4; row.dance = true;
      break;
    }
    case 'balletto': row.obs.push(mkBalletto(s)); row.free = []; row.len = 1.2; row.dance = true; break;
    case 'dehors': { const l = chance(0.5) ? -1 : 1; row.obs.push(mkDehors(s, l)); row.free = others(l); row.len = 3.8; break; }
    case 'presidio': { const l = chance(0.5) ? -1 : 1; row.obs.push(mkPresidio(s, l)); row.free = others(l); row.len = 3; break; }
    case 'piccioni': { const lanes = chance(0.5) ? [lane] : (chance(0.5) ? [-1, 0] : [0, 1]); row.obs.push(mkPiccioni(s, lanes)); row.free = L3; row.len = 2.4; break; }
    case 'bici': row.obs.push(mkBici(s, lane)); row.free = others(lane); row.arcLane = lane; row.len = 1.8; break;
    case 'fioriera': { row.obs.push(mkFioriera(s, lane)); row.free = others(lane); row.arcLane = lane; row.len = 2; if (diff > 0.3 && chance(0.5)) { const l2 = pick(others(lane)); row.obs.push(mkFioriera(s, l2)); row.free = L3.filter((l) => l !== lane && l !== l2); } break; }
    case 'viaggiatore': { row.obs.push(mkViaggiatore(s, lane)); row.free = others(lane); if (diff > 0.2 && chance(0.5)) { const l2 = pick(others(lane)); row.obs.push(mkViaggiatore(s + 1.5, l2)); row.free = L3.filter((l) => l !== lane && l !== l2); row.len = 2.5; } break; }
    case 'saracinesca': row.obs.push(mkSaracinesca(s)); row.free = []; row.slide = true; break;
    case 'lavori': { const n = chance(0.4) ? 2 : 1; const lanes = n === 2 ? (chance(0.5) ? [-1, 0] : [0, 1]) : [lane]; row.obs.push(mkLavoriM(s, lanes)); row.free = L3.filter((l) => !lanes.includes(l)); break; }
    default: {
      row.kind = 'combo';
      const fl = pick(L3);
      const [a, b] = others(fl);
      row.obs.push(single(zone, s, a, diff)); row.obs.push(single(zone, s + rand(0, 1.5), b, diff));
      row.free = [fl]; row.len = 4;
      break;
    }
  }
  row.center = row.obs.some((o) => o.boxes.some((b) => b.x0 < 0.4 && b.x1 > -0.4)) || row.dance;
  return row;
}
