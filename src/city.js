import * as THREE from 'three';
import { M, PRIM, GeoBuilder } from './geo.js';
import { MAT } from './materials.js';
import { FACADE, SIGN, signUV, shade, graffUV, GRAFF_N, stationUV } from './textures.js';
import { HW, CURB, D, FOOT, STAIR_RUN, STAIR_H, STAIR_HALL } from './config.js';
import { STATIONS } from './zones.js';
import { rand, randInt, pick, chance } from './util.js';

// Raccoglie le geometrie per materiale e crea una mesh per materiale
const _hc = new THREE.Color();
export class Buckets {
  constructor() { this.m = new Map(); this.halos = []; this.placed = []; }
  // modello già pronto (geometrie condivise, costruite una volta e mai liberate) messo in scena con una matrice
  place(parts, matrix) { this.placed.push([parts, matrix]); }
  // alone luminoso intorno a una luce (visibile soprattutto la sera e in metro)
  halo(x, y, z, size, hex = '#ffd9a0') { _hc.set(hex); this.halos.push(x, y, z, size, _hc.r, _hc.g, _hc.b); }
  get(mat) {
    let b = this.m.get(mat);
    if (!b) { b = new GeoBuilder({ colors: !!mat.vertexColors }); this.m.set(mat, b); }
    return b;
  }
  flush(group, owned) {
    if (this.halos.length) {
      const n = this.halos.length / 7, p = new Float32Array(n * 3), c = new Float32Array(n * 3), sz = new Float32Array(n);
      for (let i = 0; i < n; i++) { const o = i * 7; p.set(this.halos.slice(o, o + 3), i * 3); sz[i] = this.halos[o + 3]; c.set(this.halos.slice(o + 4, o + 7), i * 3); }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('hsize', new THREE.BufferAttribute(sz, 1));
      owned.push(g);
      const pts = new THREE.Points(g, MAT.halo); pts.matrixAutoUpdate = false; pts.renderOrder = 3; pts.frustumCulled = false;
      group.add(pts);
      this.halos = [];
    }
    for (const [parts, mx] of this.placed) for (const [geo, mat] of parts) {
      const mesh = new THREE.Mesh(geo, mat);
      mesh.matrix.copy(mx); mesh.matrixAutoUpdate = false;
      if (mat.transparent) mesh.renderOrder = 2;
      group.add(mesh);
    }
    this.placed = [];
    for (const [mat, b] of this.m) {
      if (b.empty) continue;
      const geo = b.build();
      owned.push(geo);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.matrixAutoUpdate = false;
      if (mat.transparent) mesh.renderOrder = 2;
      group.add(mesh);
    }
    this.m.clear();
  }
}

// ---- Sistema di riferimento di una facciata ----
// P(a, d, y): a lungo la facciata (destra di chi guarda), d verso l'interno, y in alto
export const P = (F, a, d, y) => [F.ox + F.ux * a + F.ix * d, y, F.oz + F.uz * a + F.iz * d];
const nI = (F) => [-F.ix, 0, -F.iz];
export function fQuad(b, F, a0, a1, d, y0, y1, uv) { b.quad(P(F, a0, d, y0), P(F, a1, d, y0), P(F, a1, d, y1), P(F, a0, d, y1), nI(F), uv); }
// come fQuad, con una sfumatura verticale del colore (ombra morbida alla base)
export function fQuadG(b, F, a0, a1, d, y0, y1, uv, g0, g1) { b.quadG(P(F, a0, d, y0), P(F, a1, d, y0), P(F, a1, d, y1), P(F, a0, d, y1), nI(F), uv, g0, g1); }
export function fBox(b, F, a0, a1, d0, d1, y0, y1, faces = 'front back top bottom left right', uv) {
  if (faces.includes('front')) b.quad(P(F, a0, d0, y0), P(F, a1, d0, y0), P(F, a1, d0, y1), P(F, a0, d0, y1), nI(F), uv);
  if (faces.includes('back')) b.quad(P(F, a1, d1, y0), P(F, a0, d1, y0), P(F, a0, d1, y1), P(F, a1, d1, y1), [F.ix, 0, F.iz], uv);
  if (faces.includes('top')) b.quad(P(F, a0, d0, y1), P(F, a1, d0, y1), P(F, a1, d1, y1), P(F, a0, d1, y1), [0, 1, 0], uv);
  if (faces.includes('bottom')) b.quad(P(F, a0, d1, y0), P(F, a1, d1, y0), P(F, a1, d0, y0), P(F, a0, d0, y0), [0, -1, 0], uv);
  if (faces.includes('left')) b.quad(P(F, a0, d1, y0), P(F, a0, d0, y0), P(F, a0, d0, y1), P(F, a0, d1, y1), [-F.ux, 0, -F.uz], uv);
  if (faces.includes('right')) b.quad(P(F, a1, d0, y0), P(F, a1, d1, y0), P(F, a1, d1, y1), P(F, a1, d0, y1), [F.ux, 0, F.uz], uv);
}
// matrice: x -> lungo la facciata, y -> su, z -> verso la strada
export function fMat(F, a = 0, d = 0, y = 0, rotY = 0) {
  const m = new THREE.Matrix4();
  m.set(F.ux, 0, -F.ix, F.ox + F.ux * a + F.ix * d,
    0, 1, 0, y,
    F.uz, 0, -F.iz, F.oz + F.uz * a + F.iz * d,
    0, 0, 0, 1);
  if (rotY) m.multiply(new THREE.Matrix4().makeRotationY(rotY));
  return m;
}
export function sideFrame(side, s0, s1, front = HW) {
  if (side > 0) return { F: { ox: front, oz: -s1, ux: 0, uz: 1, ix: 1, iz: 0 }, w: s1 - s0 };
  return { F: { ox: -front, oz: -s0, ux: 0, uz: -1, ix: -1, iz: 0 }, w: s1 - s0 };
}
export const aheadFrame = (L, xa) => ({ ox: xa, oz: -(L + HW), ux: 1, uz: 0, ix: 0, iz: -1 });
export const behindFrame = (sBack, xa) => ({ ox: xa, oz: -sBack, ux: -1, uz: 0, ix: 0, iz: 1 });

export const SHOP_SIGNS = [SIGN.BAR, SIGN.PANETTERIA, SIGN.FARMACIA, SIGN.TABACCHI, SIGN.PIZZERIA, SIGN.GELATERIA, SIGN.OTTICA, SIGN.LIBRERIA, SIGN.ALIMENTARI, SIGN.CAFFE, SIGN.PASTICCERIA, SIGN.EDICOLA, SIGN.PARRUCCHIERE];
export const NAVIGLI_SIGNS = [SIGN.OSTERIA, SIGN.TRATTORIA, SIGN.VINI, SIGN.BAR, SIGN.PIZZERIA, SIGN.GELATERIA, SIGN.CAFFE];
const AWN = [SIGN.AWN_R, SIGN.AWN_G, SIGN.AWN_B, SIGN.AWN_Y];

// ---- Palazzo ----
export function building(B, F, w, styleName, floors, opt = {}) {
  const st = FACADE[styleName];
  const gH = st.groundH ?? 4.5, fH = st.floorH ?? 3.3;
  const h = gH + floors * fH;
  const dep = opt.depth ?? D;
  const bays = Math.max(1, Math.round(w / 3.4));
  const uR = bays / 2;
  const up = B.get(MAT.facade[styleName]), gr = B.get(MAT.groundFloor[styleName]);
  fQuadG(gr, F, 0, w, 0, 0, gH, [0, 0, uR, 1], 0.66, 1.0);
  fQuadG(up, F, 0, w, 0, gH, h, [0, 0, uR, floors / 2], 1.0, 1.1);
  if (!opt.noEnds) {
    const dR = Math.max(0.5, dep / 6.8);
    fBox(gr, F, 0, w, 0, dep, 0, gH, 'left right', [0, 0, dR, 1]);
    fBox(up, F, 0, w, 0, dep, gH, h, 'left right', [0, 0, dR, floors / 2]);
  }
  const pr = B.get(MAT.prop);
  const glass = st.kind === 'glass' || st.kind === 'panels';
  // zona libera (per esempio davanti al portale del tram): niente balconi, insegne o pensiline
  const cl = opt.clear;
  const free = (a0, a1, y = 0) => !cl || y > cl[2] || a1 < cl[0] || a0 > cl[1];
  if (!glass) {
    pr.color(st.cornice);
    fBox(pr, F, 0, w, -0.5, 0.02, h - 0.38, h + 0.16, 'front bottom left right');
    if (st.band || floors > 3) fBox(pr, F, 0, w, -0.14, 0.02, gH - 0.1, gH + 0.14, 'front bottom top');
  } else {
    pr.color('#34404c'); fBox(pr, F, 0, w, -0.06, 0.02, h - 0.02, h + 0.8, 'front left right');
    if (opt.canopy !== false && w > 6) {
      pr.color('#e3e6e8');
      const parts = cl ? [[0.5, cl[0] - 0.3], [cl[1] + 0.3, w - 0.5]] : [[0.5, w - 0.5]];
      for (const [c0, c1] of parts) if (c1 - c0 > 1.5) fBox(pr, F, c0, c1, -1.9, 0, 4.6, 4.82, 'front bottom top left right');
    }
  }
  // rilievi: davanzali e cornici delle finestre (allineati alle finestre dipinte), che col sole fanno ombra
  if (!glass) {
    const tall = st.kind === 'balcony' || st.kind === 'ringhiera';
    const bw = w / bays, hw = (20 / 128) * bw;
    pr.color(shade(st.cornice, 0.04));
    for (let f = 0; f < floors; f++) {
      const y0 = gH + f * fH, yb = y0 + (tall ? 0.17 : 0.25) * fH, yt = y0 + (tall ? 0.83 : 0.766) * fH;
      for (let i = 0; i < bays; i++) {
        const ac = (i + 0.5) * bw;
        if (!free(ac - hw - 0.3, ac + hw + 0.3, yb)) continue;
        if (!tall) fBox(pr, F, ac - hw - 0.2, ac + hw + 0.2, -0.17, 0.02, yb - 0.14, yb - 0.03, 'front top bottom left right');
        fBox(pr, F, ac - hw - 0.14, ac + hw + 0.14, -0.12, 0.02, yt + 0.07, yt + 0.19, 'front top bottom left right');
      }
    }
  } else if (st.kind === 'glass') {
    // lamelle verticali sulle torri di vetro
    pr.color('#cfd6dc');
    const bw = w / bays;
    for (let k = 1; k < bays * 2; k++) { const a = k * bw / 2; fBox(pr, F, a - 0.05, a + 0.05, -0.26, 0.02, gH, h - 0.1, 'front left right'); }
  }
  // tetto chiuso (il mondo curvo fa vedere i tetti in lontananza), comignoli, antenne e sopraelevazioni
  pr.color(glass ? '#59616a' : '#8c6a58');
  fBox(pr, F, 0.01, w - 0.01, glass ? 0.02 : -0.5, dep - 0.02, h + 0.1, h + 0.16, 'top');
  const top = h + 0.16, roofD = Math.max(2.2, Math.min(dep - 1, 6));
  if (!glass) {
    if (w > 8 && Math.random() < 0.3) {
      pr.color(shade(st.wall, -0.06)); fBox(pr, F, w * 0.25, w * 0.72, 2.2, roofD + 2, top, top + 2.6, 'front top left right');
      pr.color(st.cornice); fBox(pr, F, w * 0.25 - 0.15, w * 0.72 + 0.15, 2.05, roofD + 2.15, top + 2.6, top + 2.8, 'front top left right');
    }
    const nc = 1 + Math.floor(Math.random() * 3);
    for (let k = 0; k < nc; k++) {
      const a = rand(0.7, w - 0.7), d = rand(0.9, roofD), hc = rand(0.8, 1.4);
      pr.color(pick(['#9a6a52', '#b88a6e', '#7d6a60']));
      pr.add(PRIM.box, fMat(F, a, d, top + hc / 2).multiply(M(0, 0, 0, 0, 0, 0, 0.5, hc, 0.5)));
      pr.color('#5b4a42'); pr.add(PRIM.box, fMat(F, a, d, top + hc + 0.06).multiply(M(0, 0, 0, 0, 0, 0, 0.66, 0.12, 0.66)));
    }
    if (Math.random() < 0.45) {
      const a = rand(1, w - 1), d = rand(1, roofD);
      pr.color('#3a3a3a'); pr.add(PRIM.cylLo, fMat(F, a, d, top + 0.9).multiply(M(0, 0, 0, 0, 0, 0, 0.025, 1.8, 0.025)));
      for (const yy of [1.25, 1.6]) pr.add(PRIM.cylLo, fMat(F, a, d, top + yy).multiply(M(0, 0, 0, 0, 0, Math.PI / 2, 0.015, yy === 1.25 ? 1.0 : 0.7, 0.015)));
    }
  } else {
    pr.color('#8d969e');
    for (let k = 0; k < 2; k++) pr.add(PRIM.box, fMat(F, rand(1.5, w - 1.5), rand(1.5, roofD), top + 0.45).multiply(M(0, 0, 0, 0, 0, 0, rand(1.2, 2.2), 0.9, rand(1, 1.6))));
    pr.color('#3a3a3a'); pr.add(PRIM.cylLo, fMat(F, rand(1, w - 1), rand(1, roofD), top + 1.6).multiply(M(0, 0, 0, 0, 0, 0, 0.04, 3.2, 0.04)));
  }
  // graffiti al piano terra
  if (!glass && opt.graffiti !== false && Math.random() < 0.55) {
    const gb = B.get(MAT.graffiti);
    for (let k = Math.random() < 0.3 ? 2 : 1; k > 0; k--) {
      const gw = rand(2.3, 3.1), a0 = rand(0.3, Math.max(0.35, w - gw - 0.3)), y0 = rand(0.15, 0.55);
      if (!free(a0, a0 + gw)) continue;
      fQuad(gb, F, a0, a0 + gw, -0.03, y0, y0 + gw / 2, graffUV(randInt(0, GRAFF_N - 1)));
    }
  }
  if (st.kind === 'balcony') {
    const rail = B.get(MAT.rail);
    for (let f = 0; f < floors; f++) for (let i = 0; i < bays; i++) {
      if (Math.random() < 0.3) continue;
      const ac = (i + 0.5) * (w / bays), y = gH + f * fH + 0.42;
      if (!free(ac - 0.95, ac + 0.95, y)) continue;
      pr.color(st.frame); fBox(pr, F, ac - 0.95, ac + 0.95, -0.65, 0, y - 0.14, y, 'front bottom top left right');
      fQuad(rail, F, ac - 0.95, ac + 0.95, -0.63, y, y + 0.95, [0, 0, 3, 1]);
      fBox(rail, F, ac - 0.95, ac + 0.95, -0.63, 0, y, y + 0.95, 'left right', [0, 0, 1, 1]);
      // vasi con le piante
      if (Math.random() < 0.55) for (const da of [-0.62, 0.6]) {
        if (Math.random() < 0.35) continue;
        const p = P(F, ac + da, -0.3, 0);
        pr.color('#b5553a'); pr.add(PRIM.box, M(p[0], y + 0.12, p[2], 0, 0, 0, 0.26, 0.24, 0.26));
        pr.color(pick(['#4f8a3a', '#3f7a35', '#6aa04a'])); pr.add(PRIM.ico0, M(p[0], y + 0.42, p[2], 0, 0, 0, 0.24, 0.22, 0.24));
        if (Math.random() < 0.6) { pr.color(pick(['#e8487f', '#ffd21f', '#ff6a13', '#f4f1ea'])); for (let q = 0; q < 3; q++) pr.add(PRIM.sphLo, M(p[0] + rand(-0.12, 0.12), y + 0.55 + rand(0, 0.08), p[2] + rand(-0.12, 0.12), 0, 0, 0, 0.05)); }
      }
    }
  }
  if (st.kind === 'ringhiera') {
    const rail = B.get(MAT.rail);
    for (let f = 0; f < floors; f++) {
      const y = gH + f * fH + 0.3;
      pr.color('#d9d2c2'); fBox(pr, F, 0, w, -1.0, 0, y - 0.15, y, 'front bottom top left right');
      fQuad(rail, F, 0, w, -0.98, y, y + 1.0, [0, 0, w / 0.6, 1]);
      pr.color('#2a2a2a'); for (let a = 1; a < w; a += 2.4) fBox(pr, F, a - 0.04, a + 0.04, -0.95, 0, y - 0.55, y - 0.15, 'front left right');
      if (chance(0.5)) { pr.color(pick(['#d1495b', '#edae49', '#66a182', '#f4f1de'])); for (let a = 0.8; a < w - 0.5; a += rand(1.5, 3)) pr.add(PRIM.ico0, M(P(F, a, -0.75, 0)[0], y + 0.25, P(F, a, -0.75, 0)[2], 0, 0, 0, 0.28)); }
    }
  }
  if (opt.signs && (st.ground === 'shop' || st.ground === 'osteria' || st.ground === 'arch')) {
    const sb = B.get(MAT.signs);
    const sy0 = gH >= 4.5 ? 3.66 : 3.32, sy1 = sy0 + 0.58;
    for (let i = 0; i < bays; i++) {
      if (Math.random() < 0.45) continue;
      const ac = (i + 0.5) * (w / bays);
      if (!free(ac - 1.6, ac + 1.6)) continue;
      const id = pick(opt.signSet ?? SHOP_SIGNS);
      fQuad(sb, F, ac - 1.25, ac + 1.25, -0.05, sy0, sy1, signUV(id));
      if (id === SIGN.FARMACIA) {
        const gl = B.get(MAT.glow); gl.color('#22d47c');
        fBox(gl, F, ac + 1.45, ac + 1.56, -0.62, -0.38, 4.5, 5.2);
        fBox(gl, F, ac + 1.45, ac + 1.56, -0.85, -0.15, 4.73, 4.97);
      }
      if (Math.random() < 0.5) {
        const aw = signUV(pick(AWN));
        const ay = sy0 - 0.22;
        const nx = -0.433 * F.ix, nz = -0.433 * F.iz;
        sb.quad(P(F, ac - 1.3, -1.25, ay - 0.6), P(F, ac + 1.3, -1.25, ay - 0.6), P(F, ac + 1.3, 0, ay), P(F, ac - 1.3, 0, ay), [nx, 0.902, nz], aw);
        fQuad(sb, F, ac - 1.3, ac + 1.3, -1.25, ay - 0.85, ay - 0.6, aw);
      }
    }
  }
  return h;
}

// Riempie un tratto [s0, s1] di palazzi su un lato
export function fillSide(B, side, s0, s1, zone, opt = {}) {
  let s = s0;
  const front = opt.front ?? HW;
  while (s1 - s > 0.5) {
    let w = rand(opt.minW ?? 9, opt.maxW ?? 17);
    if (s1 - s - w < 6) w = s1 - s;
    if (opt.special && opt.special(s, w) === true) { s += w; continue; }
    const { F } = sideFrame(side, s, s + w, front);
    const fl = randInt(zone.floors[0], zone.floors[1]);
    building(B, F, w, pick(zone.facades), fl, { depth: opt.depth, signs: opt.signs !== false, signSet: opt.signSet });
    s += w;
  }
}

// ---- Pavimenti ----
export function cutRanges(a, b, holes) {
  const out = [];
  let cur = a;
  const hs = holes.filter((h) => h.s1 > a && h.s0 < b).sort((p, q) => p.s0 - q.s0);
  for (const h of hs) { if (h.s0 > cur) out.push([cur, h.s0]); cur = Math.max(cur, h.s1); }
  if (cur < b) out.push([cur, b]);
  return out;
}
export function strip(b, x0, x1, sA, sB, y = 0, tile = 4) {
  b.quad([x0, y, -sA], [x1, y, -sA], [x1, y, -sB], [x0, y, -sB], [0, 1, 0], [x0 / tile, sA / tile, x1 / tile, sB / tile]);
}
export function sidewalks(B, sA, sB, holes, mask = [true, true]) {
  const sw = B.get(MAT.sidewalk), pr = B.get(MAT.prop);
  pr.color('#a39d93');
  for (const [a, c] of cutRanges(sA, sB, holes.filter((h) => h.full))) {
    if (mask[1]) { strip(sw, CURB, HW, a, c, 0.14, 2); pr.quad([CURB, 0, -c], [CURB, 0, -a], [CURB, 0.14, -a], [CURB, 0.14, -c], [-1, 0, 0]); }
    if (mask[0]) { strip(sw, -HW, -CURB, a, c, 0.14, 2); pr.quad([-CURB, 0, -a], [-CURB, 0, -c], [-CURB, 0.14, -c], [-CURB, 0.14, -a], [1, 0, 0]); }
  }
}
export function cableLamps(B, sA, sB, spacing, catenary = false) {
  const pr = B.get(MAT.prop), gl = B.get(MAT.glow);
  const h = 8.4;
  for (let s = sA + spacing * 0.5; s < sB - 2; s += spacing) {
    pr.color('#2b2b2b');
    pr.box(-HW, h - 0.02, -s - 0.02, HW, h + 0.02, -s + 0.02, 'py ny pz nz');
    pr.add(PRIM.cylLo, M(0, h - 0.25, -s, 0, 0, 0, 0.03, 0.5, 0.03));
    pr.color('#3a3d40'); pr.add(PRIM.cone, M(0, h - 0.55, -s, 0, 0, 0, 0.42, 0.28, 0.42));
    gl.color('#ffe2a0'); gl.add(PRIM.sphLo, M(0, h - 0.72, -s, 0, 0, 0, 0.17)); B.halo(0, h - 0.75, -s, 2.6);
    if (catenary) { pr.color('#2b2b2b'); pr.add(PRIM.cylLo, M(0, 7.2, -s, 0, 0, 0, 0.015, 2.4, 0.015)); }
  }
  if (catenary) { pr.color('#303030'); pr.box(-0.02, 6.0, -sB, 0.02, 6.04, -sA, 'ny pz nz px nx'); }
}
export function tramRails(B, sA, sB, holes) {
  const pr = B.get(MAT.prop);
  for (const [a, c] of cutRanges(sA, sB, holes)) for (const x of [-0.72, 0.72]) {
    pr.color('#9aa0a6'); pr.box(x - 0.045, 0.0, -c, x + 0.045, 0.02, -a, 'py');
    pr.color('#2e2c2a'); pr.box(x + 0.045, 0.0, -c, x + 0.09, 0.008, -a, 'py');
  }
}
// ---- Galleria del tram ----
// Portale in pietra con l'imbocco buio, appoggiato alla facciata F e centrato in aC (lungo la facciata).
// Le rotaie ci entrano e i tram ne escono.
export const PORTAL = { w: 3.2, h: 6.3, ow: 2.05, oh: 3.6, depth: 1.4, clearTop: 8.2 };
let PORTAL_GEO = null, PORTAL_DARK = null;
function portalGeos() {
  if (PORTAL_GEO) return;
  const { w, h, ow, oh, depth } = PORTAL;
  const sh = new THREE.Shape();
  sh.moveTo(-w, 0); sh.lineTo(-ow, 0); sh.lineTo(-ow, oh);
  sh.absarc(0, oh, ow, Math.PI, 0, true);
  sh.lineTo(ow, 0); sh.lineTo(w, 0); sh.lineTo(w, h); sh.lineTo(-w, h); sh.lineTo(-w, 0);
  PORTAL_GEO = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: true, bevelThickness: 0.14, bevelSize: 0.14, bevelSegments: 3, curveSegments: 22 });
  const zMax = depth + 0.14, r2 = (ow + 0.25) ** 2;
  const inOpening = (x, y) => Math.abs(x) < ow + 0.25 && (y < oh || x * x + (y - oh) ** 2 < r2);
  // davanti chiaro, dentro l'imbocco sempre più buio verso il fondo
  PORTAL_GEO.userData.shade = (x, y, z) => {
    if (z > zMax - 0.02) return 1 + 0.05 * (y / h);
    const k = Math.max(0, Math.min(1, (z + 0.14) / (zMax + 0.14)));
    return inOpening(x, y) ? 0.2 + 0.8 * Math.pow(k, 1.7) : 0.62 + 0.38 * k;
  };
  const hole = new THREE.Shape();
  hole.moveTo(-ow, -0.2); hole.lineTo(ow, -0.2); hole.lineTo(ow, oh);
  hole.absarc(0, oh, ow, 0, Math.PI, false);
  hole.lineTo(-ow, -0.2);
  PORTAL_DARK = new THREE.ShapeGeometry(hole, 22);
}
const _pv = new THREE.Vector3();
export function tramPortal(B, F, aC) {
  portalGeos();
  const { w, h, ow, oh, depth } = PORTAL;
  const Mx = fMat(F, aC, 0, 0);
  const L = (m) => Mx.clone().multiply(m);
  const tp = (x, y, z) => _pv.set(x, y, z).applyMatrix4(Mx).toArray();
  const nz = [-F.ix, 0, -F.iz];
  const pr = B.get(MAT.prop), gl = B.get(MAT.glow);
  pr.color('#cbbfa9'); pr.add(PORTAL_GEO, Mx);
  gl.color('#06070a'); gl.add(PORTAL_DARK, L(M(0, 0, 0.22)));
  // chiave dell'arco, fasce e zoccolo
  pr.color('#a99c86'); pr.add(PRIM.box, L(M(0, oh + ow + 0.08, depth + 0.2, 0, 0, 0, 0.62, 0.8, 0.34)));
  pr.color('#b4a790'); pr.add(PRIM.box, L(M(0, h - 0.05, depth * 0.5 + 0.05, 0, 0, 0, 2 * w + 0.5, 0.3, depth + 0.6)));
  for (const sx of [-1, 1]) { pr.color('#9e927d'); pr.add(PRIM.box, L(M(sx * (w + ow) / 2, 0.35, depth + 0.12, 0, 0, 0, w - ow - 0.1, 0.7, 0.3))); }
  // insegna TRAM sopra l'arco
  pr.color('#2a2a2a'); pr.add(PRIM.box, L(M(0, h + 0.62, 0.55, 0, 0, 0, 3.1, 0.95, 0.34)));
  const u = signUV(SIGN.TRAM);
  B.get(MAT.signsLit).quad(tp(-1.38, h + 0.25, 0.73), tp(1.38, h + 0.25, 0.73), tp(1.38, h + 0.94, 0.73), tp(-1.38, h + 0.94, 0.73), nz, u);
  // semaforo del tram (barra bianca verticale = via libera) e lanterna
  pr.color('#1d1d1d'); pr.add(PRIM.box, L(M(ow + 0.6, 3.05, depth + 0.34, 0, 0, 0, 0.42, 0.8, 0.22)));
  gl.color('#fff3c4'); gl.add(PRIM.box, L(M(ow + 0.6, 3.05, depth + 0.46, 0, 0, 0, 0.08, 0.46, 0.03)));
  gl.color('#ff9a1f'); gl.add(PRIM.sphLo, L(M(ow + 0.6, 3.6, depth + 0.42, 0, 0, 0, 0.08)));
  pr.color('#2a2a2a'); pr.add(PRIM.box, L(M(-ow - 0.6, 4.35, depth + 0.3, 0, 0, 0, 0.1, 0.1, 0.5)));
  gl.color('#ffe2a0'); gl.add(PRIM.sph, L(M(-ow - 0.6, 4.1, depth + 0.5, 0, 0, 0, 0.17)));
  { const q = tp(-ow - 0.6, 4.1, depth + 0.5); B.halo(q[0], q[1], q[2], 2.2); }
  const a = signUV(SIGN.ATTENTI);
  B.get(MAT.signs).quad(tp(-w + 0.1, 1.6, depth + 0.15), tp(-ow - 0.1, 1.6, depth + 0.15), tp(-ow - 0.1, 1.86, depth + 0.15), tp(-w + 0.1, 1.86, depth + 0.15), nz, a);
}
// Respingente di fine binario (capolinea). viewFrom: +1 se lo si guarda da s più grandi, -1 da s più piccoli
export function bufferStop(B, s, viewFrom) {
  const pr = B.get(MAT.prop), gl = B.get(MAT.glow), z = -s, f = -viewFrom;
  pr.color('#3a3a3a');
  for (const x of [-0.72, 0.72]) { pr.add(PRIM.box, M(x, 0.42, z, 0, 0, 0, 0.18, 0.84, 0.34)); pr.add(PRIM.box, M(x, 0.3, z - f * 0.45, -f * 0.7, 0, 0, 0.12, 0.7, 0.12)); }
  const W = 2.1, n = 6;
  for (let i = 0; i < n; i++) {
    pr.color(i % 2 ? '#f4f1ea' : '#d8261c');
    const x0 = -W / 2 + (i * W) / n;
    pr.box(x0, 0.6, z + f * 0.17 - 0.11, x0 + W / n, 0.94, z + f * 0.17 + 0.11, 'px nx py ny pz nz');
  }
  gl.color('#ff2a2a'); gl.add(PRIM.sph, M(0, 1.1, z + f * 0.05, 0, 0, 0, 0.13)); B.halo(0, 1.1, z + f * 0.05, 1.4, '#ff4a3a');
  pr.color('#2a2a2a'); pr.add(PRIM.cylLo, M(0, 1.0, z, 0, 0, 0, 0.04, 0.16, 0.04));
}
// Palina della fermata con il cartello (si vede da entrambi i lati)
export function stopSign(B, x, s, id = SIGN.FERMATA) {
  const pr = B.get(MAT.prop), sg = B.get(MAT.signs), z = -s;
  pr.color('#3a3a3a'); pr.add(PRIM.cylLo, M(x, 1.4, z, 0, 0, 0, 0.05, 2.8, 0.05));
  pr.color('#1d1d1d'); pr.add(PRIM.box, M(x, 2.55, z, 0, 0, 0, 1.26, 0.38, 0.06));
  const u = signUV(id), hw = 0.6, y0 = 2.39, y1 = 2.71;
  sg.quad([x - hw, y0, z + 0.035], [x + hw, y0, z + 0.035], [x + hw, y1, z + 0.035], [x - hw, y1, z + 0.035], [0, 0, 1], u);
  sg.quad([x + hw, y0, z - 0.035], [x - hw, y0, z - 0.035], [x - hw, y1, z - 0.035], [x + hw, y1, z - 0.035], [0, 0, -1], u);
}
export function tree(b, x, s, h = 5.5, k = 1) {
  b.color('#5a4330'); b.add(PRIM.cylLo, M(x, h * 0.32, -s, 0, 0, 0, 0.13 * k, h * 0.64, 0.13 * k));
  const greens = ['#4f7d3a', '#5e8c40', '#3f6b33', '#6c9a4a'];
  b.color(pick(greens)); b.add(PRIM.ico, M(x, h * 0.72, -s, 0, rand(0, 3), 0, 1.6 * k, 1.35 * k, 1.6 * k));
  b.color(pick(greens)); b.add(PRIM.ico, M(x + rand(-0.6, 0.6), h * 0.9, -s + rand(-0.5, 0.5), 0, rand(0, 3), 0, 1.1 * k));
}
export function bench(b, x, s, rot) {
  b.color('#5b4632'); b.add(PRIM.box, M(x, 0.48, -s, 0, rot, 0, 1.6, 0.08, 0.45));
  b.add(PRIM.box, M(x + Math.sin(rot) * 0.2, 0.75, -s + Math.cos(rot) * 0.2, 0.2, rot, 0, 1.6, 0.3, 0.06));
  b.color('#2b2b2b'); for (const k of [-0.65, 0.65]) b.add(PRIM.box, M(x + Math.cos(rot) * k, 0.24, -s - Math.sin(rot) * k, 0, rot, 0, 0.08, 0.48, 0.4));
}

// lampione in ghisa con lanterna (Navigli): zoccolo, fusto con anelli, lanterna esagonale con montanti e tettuccio
let LANTERN = null, LANTERN_ROOF = null;
const _lq = new THREE.Quaternion(), _le = new THREE.Euler(0, 0, 0, 'YXZ'), _lp = new THREE.Vector3(), _ls = new THREE.Vector3();
export function lampione(B, x, s) {
  if (!LANTERN) {
    LANTERN = new THREE.CylinderGeometry(1, 0.7, 1, 6);
    LANTERN.userData.shade = (px, py) => 1.1 - 0.3 * (py + 0.5);
    LANTERN_ROOF = new THREE.ConeGeometry(1, 1, 6);
  }
  const pr = B.get(MAT.prop), gl = B.get(MAT.glow), z = -s;
  const iron = '#27302b', iron2 = '#3a463f';
  pr.color(iron);
  pr.add(PRIM.cyl, M(x, 0.16, z, 0, 0, 0, 0.2, 0.32, 0.2));
  pr.add(PRIM.trunk, M(x, 0.62, z, 0, 0, 0, 0.15, 0.6, 0.15));
  pr.color(iron2); pr.add(PRIM.cylLo, M(x, 0.95, z, 0, 0, 0, 0.115, 0.07, 0.115));
  pr.color(iron); pr.add(PRIM.cylLo, M(x, 2.45, z, 0, 0, 0, 0.062, 2.9, 0.062));
  pr.color(iron2); pr.add(PRIM.cylLo, M(x, 2.25, z, 0, 0, 0, 0.088, 0.06, 0.088));
  pr.add(PRIM.cylLo, M(x, 3.9, z, 0, 0, 0, 0.11, 0.08, 0.11));
  pr.color(iron); pr.add(PRIM.cone, M(x, 4.03, z, Math.PI, 0, 0, 0.165, 0.18, 0.165));
  // lanterna accesa
  const R = 0.23, y0 = 4.12, H = 0.46;
  gl.color('#ffe2a6'); gl.add(LANTERN, M(x, y0 + H / 2, z, 0, 0, 0, R * 0.97, H, R * 0.97));
  // montanti inclinati come i fianchi della lanterna
  pr.color(iron);
  const phi = Math.atan2(R * 0.3, H), len = Math.hypot(R * 0.3, H);
  for (let k = 0; k < 6; k++) {
    const th = k * Math.PI / 3;
    _le.set(phi, th, 0); _lq.setFromEuler(_le);
    pr.add(PRIM.box, new THREE.Matrix4().compose(_lp.set(x + Math.sin(th) * R * 0.85, y0 + H / 2, z + Math.cos(th) * R * 0.85), _lq, _ls.set(0.026, len, 0.026)));
  }
  pr.add(PRIM.cylLo, M(x, y0 + 0.01, z, 0, 0, 0, R * 0.74, 0.04, R * 0.74));
  pr.add(PRIM.cylLo, M(x, y0 + H + 0.015, z, 0, 0, 0, R * 1.06, 0.045, R * 1.06));
  pr.add(LANTERN_ROOF, M(x, y0 + H + 0.15, z, 0, 0, 0, R * 1.32, 0.25, R * 1.32));
  pr.add(PRIM.sphXs, M(x, y0 + H + 0.31, z, 0, 0, 0, 0.045));
  B.halo(x, y0 + H / 2, z, 3.0);
}

// ---- Naviglio ----
export function canalSide(B, side, sA, sB, zone) {
  const e = HW, far = HW + 7, wy = -1.25;
  const x0 = Math.min(side * e, side * far), x1 = Math.max(side * e, side * far);
  B.get(MAT.water).quad([x0, wy, -sA], [x1, wy, -sA], [x1, wy, -sB], [x0, wy, -sB], [0, 1, 0], [x0 / 4, sA / 4, x1 / 4, sB / 4]);
  const pr = B.get(MAT.prop);
  pr.color('#a89a84');
  if (side > 0) {
    pr.quad([e, wy - 0.3, -sA], [e, wy - 0.3, -sB], [e, 0.14, -sB], [e, 0.14, -sA], [1, 0, 0]);
    pr.quad([far, wy - 0.3, -sB], [far, wy - 0.3, -sA], [far, 0.14, -sA], [far, 0.14, -sB], [-1, 0, 0]);
  } else {
    pr.quad([-e, wy - 0.3, -sB], [-e, wy - 0.3, -sA], [-e, 0.14, -sA], [-e, 0.14, -sB], [-1, 0, 0]);
    pr.quad([-far, wy - 0.3, -sA], [-far, wy - 0.3, -sB], [-far, 0.14, -sB], [-far, 0.14, -sA], [1, 0, 0]);
  }
  pr.color('#9b8e78');
  pr.quad([x0, wy - 0.3, -sB], [x1, wy - 0.3, -sB], [x1, 0.14, -sB], [x0, 0.14, -sB], [0, 0, 1]);
  const sw = B.get(MAT.sidewalk);
  if (side > 0) strip(sw, far, far + 1.4, sA, sB, 0.14, 2); else strip(sw, -far - 1.4, -far, sA, sB, 0.14, 2);
  const rail = B.get(MAT.rail);
  const xr = side * (e - 0.06);
  rail.quad([xr, 0.14, -sB], [xr, 0.14, -sA], [xr, 1.12, -sA], [xr, 1.12, -sB], [-side, 0, 0], [0, 0, (sB - sA) / 0.6, 1]);
  const { F } = sideFrame(side, sA, sB, far + 1.4);
  let s = sA;
  while (sB - s > 0.5) {
    let w = rand(7, 13); if (sB - s - w < 5) w = sB - s;
    const fr = side > 0 ? { ox: far + 1.4, oz: -(s + w), ux: 0, uz: 1, ix: 1, iz: 0 } : { ox: -(far + 1.4), oz: -s, ux: 0, uz: -1, ix: -1, iz: 0 };
    building(B, fr, w, pick(zone.facades), randInt(zone.floors[0], zone.floors[1]), { depth: FOOT - far - 1.4, signs: true, signSet: NAVIGLI_SIGNS });
    s += w;
  }
  const tb = B.get(MAT.prop), trees = [];
  for (let t = sA + rand(3, 8); t < sB - 3; t += rand(10, 15)) { tree(tb, side * 4.65, t, rand(5, 6.5), 0.9); trees.push(t); }
  // lampioni sull'alzaia, nel filare, a metà tra un albero e l'altro (circa uno ogni due alberi)
  const stops = [sA, ...trees, sB];
  let lastLamp = -1e9;
  for (let i = 1; i < stops.length; i++) {
    const m = (stops[i - 1] + stops[i]) / 2;
    if (stops[i] - stops[i - 1] >= 7 && m - lastLamp >= 18 && m > sA + 3 && m < sB - 3) { lampione(B, side * 4.65, m); lastLamp = m; }
  }
  for (let t = sA + rand(20, 40); t < sB - 10; t += rand(45, 65)) {
    pr.color('#7c8288');
    pr.box(x0, -0.05, -t - 1.2, x1, 0.22, -t + 1.2, 'py ny pz nz');
    rail.quad([x0, 0.22, -t + 1.15], [x1, 0.22, -t + 1.15], [x1, 1.15, -t + 1.15], [x0, 1.15, -t + 1.15], [0, 0, 1], [0, 0, 7 / 0.6, 1]);
    rail.quad([x1, 0.22, -t - 1.15], [x0, 0.22, -t - 1.15], [x0, 1.15, -t - 1.15], [x1, 1.15, -t - 1.15], [0, 0, -1], [0, 0, 7 / 0.6, 1]);
  }
  for (let t = sA + rand(10, 30); t < sB - 8; t += rand(30, 60)) {
    const bx = side * (far - 1.2);
    pr.color(pick(['#7a4b2a', '#2f5d7c', '#8c2f2f', '#e9e4d8']));
    pr.box(bx - 0.9, wy - 0.2, -t - 3.2, bx + 0.9, wy + 0.45, -t + 3.2, 'py pz nz px nx');
    pr.color('#efe9dc'); pr.box(bx - 0.6, wy + 0.45, -t - 1.2, bx + 0.6, wy + 1.15, -t + 1.4, 'py pz nz px nx');
  }
}

// ---- Metro ----
export const METRO_H = 5.2;
export function tunnel(B, sA, sB, cA, cB, mask = [true, true]) {
  const H = METRO_H;
  const w = B.get(MAT.metroWall);
  const uv = [0, 0, (sB - sA) / 4, 1];
  if (sB > sA) {
    if (mask[1]) w.quad([HW, 0, -sB], [HW, 0, -sA], [HW, H, -sA], [HW, H, -sB], [-1, 0, 0], uv);
    if (mask[0]) w.quad([-HW, 0, -sA], [-HW, 0, -sB], [-HW, H, -sB], [-HW, H, -sA], [1, 0, 0], uv);
  }
  B.get(MAT.metroCeil).quad([HW, H, -cA], [-HW, H, -cA], [-HW, H, -cB], [HW, H, -cB], [0, -1, 0], [0, 0, HW, (cB - cA) / 2]);
  const gl = B.get(MAT.glow); gl.color('#fff4d6');
  for (let s = cA + 3; s < cB - 1.5; s += 6) for (const x of [-1.9, 1.9]) { gl.box(x - 0.13, H - 0.07, -s - 1.4, x + 0.13, H - 0.01, -s + 1.4, 'ny pz nz px nx'); B.halo(x, H - 0.15, -s, 2.4, '#fff1d0'); }
}
export function metroDecor(B, sA, sB, station, signEnd = sB - 6) {
  const sb = B.get(MAT.signs), sl = B.get(MAT.signsLit), pr = B.get(MAT.prop);
  // la fermata: fascia verde lungo le due pareti con il nome ripetuto, e cartelli appesi al soffitto
  const si = STATIONS.indexOf(station);
  if (si >= 0) {
    const row = stationUV(si), sm = B.get(MAT.station), sw = B.get(MAT.stationWall), y0 = 1.722, y1 = 2.258, xr = HW - 0.02;
    const band = (s, e, uv) => {
      sw.quad([xr, y0, -e], [xr, y0, -s], [xr, y1, -s], [xr, y1, -e], [-1, 0, 0], uv);
      sw.quad([-xr, y0, -s], [-xr, y0, -e], [-xr, y1, -e], [-xr, y1, -s], [1, 0, 0], uv);
    };
    let s = sA + 0.5;
    for (; s + 12 <= sB - 0.5; s += 12) band(s, s + 12, row);
    if (sB - 0.5 - s > 0.3) band(s, sB - 0.5, [0.005, row[1], 0.06, row[3]]);
    // appesi sotto il soffitto, sopra la telecamera (che in metro resta bassa, vedi runCam)
    for (let h = sA + 12; h < signEnd; h += 30) {
      sm.quad([-1.8, 4.5, -h], [1.8, 4.5, -h], [1.8, 4.95, -h], [-1.8, 4.95, -h], [0, 0, 1], [0.25, row[1], 0.75, row[3]]);
      pr.color('#1d1d1d'); pr.box(-1.86, 4.44, -h - 0.07, 1.86, 5.01, -h - 0.01, 'py ny nz px nx');
      for (const hx of [-1.2, 1.2]) pr.box(hx - 0.015, 5.01, -h - 0.05, hx + 0.015, METRO_H, -h - 0.02, 'pz nz px nx');
    }
  }
  let k = 0;
  for (let s = sA + 5; s < sB - 4; s += 9) {
    const side = k++ % 2 ? 1 : -1;
    const x = side * (HW - 0.03);
    pr.color('#202020');
    pr.box(Math.min(x, x - side * 0.04), 0.55, -s - 1.55, Math.max(x, x - side * 0.04), 1.65, -s + 1.55, side > 0 ? 'nx' : 'px');
    const uvp = signUV(pick([SIGN.P1, SIGN.P2, SIGN.P3, SIGN.P4]));
    const xp = side * (HW - 0.07);
    if (side > 0) sb.quad([xp, 0.62, -s - 1.45], [xp, 0.62, -s + 1.45], [xp, 1.58, -s + 1.45], [xp, 1.58, -s - 1.45], [-1, 0, 0], uvp);
    else sb.quad([xp, 0.62, -s + 1.45], [xp, 0.62, -s - 1.45], [xp, 1.58, -s - 1.45], [xp, 1.58, -s + 1.45], [1, 0, 0], uvp);
    if (k % 3 === 0) bench(pr, side * (HW - 0.45), s + 4, side > 0 ? -Math.PI / 2 : Math.PI / 2);
    // graffiti tra un manifesto e l'altro
    if (Math.random() < 0.6) {
      const gb = B.get(MAT.graffiti), u = graffUV(randInt(0, GRAFF_N - 1)), xg = side * (HW - 0.05), s0 = s + 2.2, s1 = s + 5.0, y0 = rand(2.4, 2.8), y1 = y0 + 1.4;
      if (side > 0) gb.quad([xg, y0, -s0], [xg, y0, -s1], [xg, y1, -s1], [xg, y1, -s0], [-1, 0, 0], u);
      else gb.quad([xg, y0, -s1], [xg, y0, -s0], [xg, y1, -s0], [xg, y1, -s1], [1, 0, 0], u);
    }
  }
}
// fondo della prima stazione (dietro di te, quando arrivi giù dalle scale)
export function metroBack(B, s) {
  const H = METRO_H;
  B.get(MAT.metroWall).quad([HW, 0, -s], [-HW, 0, -s], [-HW, H, -s], [HW, H, -s], [0, 0, -1], [0, 0, 2 * HW / 4, 1]);
}
// scale in fondo all'ultima via prima della metro: larghe quanto la strada, scendono sotto l'isolato.
// Sopra l'ingresso, a cavallo della via, il cartello con il nome della fermata.
export function stairsDown(B, L, station) {
  const a = L - STAIR_RUN, n = 18, W = HW - 0.35, end = L + HW - 0.15, yb = -STAIR_H - 0.35;
  const st = B.get(MAT.prop), wall = B.get(MAT.metroWall);
  for (let k = 0; k < n; k++) {
    const s0 = a + (k * STAIR_RUN) / n, s1 = a + ((k + 1) * STAIR_RUN) / n, y = -((k + 1) * STAIR_H) / n;
    st.color(k % 2 ? '#a9a59d' : '#b9b5ad');
    st.box(-W, y - 0.3, -s1, W, y, -s0, 'py');
  }
  // pianerottolo in fondo, coperto dal marciapiede davanti all'isolato, e il buio oltre
  st.color('#6e6a63'); st.box(-W, yb, -end, W, -STAIR_H, -L, 'py');
  st.color('#5e5b55'); st.box(-HW, -0.4, -end, HW, 0, -(L - 0.8), 'ny py pz');
  B.get(MAT.void).quad([-W, yb, -end + 0.02], [W, yb, -end + 0.02], [W, 0, -end + 0.02], [-W, 0, -end + 0.02], [0, 0, 1]);
  // pareti piastrellate del pozzo e bordi in granito a livello della strada
  const uv = [0, 0, (end - a) / 4, (STAIR_H + 0.35) / METRO_H];
  wall.quad([W, yb, -end], [W, yb, -a], [W, 0, -a], [W, 0, -end], [-1, 0, 0], uv);
  wall.quad([-W, yb, -a], [-W, yb, -end], [-W, 0, -end], [-W, 0, -a], [1, 0, 0], uv);
  st.color('#cfcac0');
  st.box(W, -0.15, -end, HW + 0.02, 0.05, -a, 'py pz px nx'); st.box(-HW - 0.02, -0.15, -end, -W, 0.05, -a, 'py pz px nx');
  st.box(-HW, -0.15, -a - 0.12, HW, 0.03, -a + 0.02, 'py pz');
  // ringhiere lungo i due lati
  st.color('#2f3136');
  for (const x of [-(W + 0.12), W + 0.12]) {
    for (let s = a; s <= L - 0.8; s += 1.5) st.add(PRIM.cylLo, M(x, 0.55, -s, 0, 0, 0, 0.028, 1.0, 0.028));
    st.box(x - 0.03, 1.02, -(L - 0.8), x + 0.03, 1.08, -a, 'py ny px nx');
  }
  // portale con il nome della fermata (si passa sotto) e il totem della metro sul marciapiede
  const row = stationUV(Math.max(0, STATIONS.indexOf(station)));
  const zp = -(a - 0.4), px = HW - 0.12;
  st.color('#24262a');
  for (const x of [-px, px]) st.add(PRIM.cylLo, M(x, 2.05, zp, 0, 0, 0, 0.08, 4.1, 0.08));
  st.box(-px - 0.1, 3.86, zp - 0.07, px + 0.1, 4.04, zp + 0.07, 'py ny pz nz px nx');
  st.box(-3.25, 3.1, zp - 0.04, 3.25, 3.86, zp + 0.05, 'py ny pz nz px nx');
  B.get(MAT.station).quad([-3.15, 3.17, zp + 0.06], [3.15, 3.17, zp + 0.06], [3.15, 3.8, zp + 0.06], [-3.15, 3.8, zp + 0.06], [0, 0, 1], [0.21, row[1], 0.79, row[3]]);
  // il totem con la M rossa sul marciapiede di destra
  const m = signUV(SIGN.METRO), cx = (m[0] + m[2]) / 2, hw = (m[2] - m[0]) * 0.13, xt = CURB + 0.8, zt = -(a - 2.5);
  st.color('#2a2c30'); st.add(PRIM.cylLo, M(xt, 1.4, zt, 0, 0, 0, 0.06, 2.8, 0.06));
  st.box(xt - 0.35, 2.7, zt - 0.06, xt + 0.35, 3.4, zt + 0.04, 'py ny nz px nx pz');
  B.get(MAT.signsLit).quad([xt - 0.32, 2.73, zt + 0.045], [xt + 0.32, 2.73, zt + 0.045], [xt + 0.32, 3.37, zt + 0.045], [xt - 0.32, 3.37, zt + 0.045], [0, 0, 1], [cx - hw, m[1], cx + hw, m[3]]);
}
// scale che salgono in fondo all'ultima fermata: soffitto più alto, luci e in cima la luce del giorno
export function stairsUp(B, L) {
  const a = L - STAIR_RUN, h0 = a - STAIR_HALL, n = 18, end = L + HW, H = METRO_H, T = STAIR_H, top = H + T, W = HW - 0.05;
  const st = B.get(MAT.prop), wall = B.get(MAT.metroWall), gl = B.get(MAT.glow);
  for (let k = 0; k < n; k++) {
    const s0 = a + (k * STAIR_RUN) / n, s1 = a + ((k + 1) * STAIR_RUN) / n, y = ((k + 1) * T) / n;
    st.color(k % 2 ? '#a9a59d' : '#b9b5ad');
    st.box(-W, y - T / n, -s1, W, y, -s0, 'py pz');
  }
  st.color('#8a867e'); st.box(-W, T - 0.3, -end, W, T, -L, 'py');
  // pareti dell'atrio: sotto come il tunnel, sopra solo piastrelle (la parte alta della texture, un po' allungata)
  const ur = (end - h0) / 4, lo = [0, 0, ur, 1], hi = [0, 0.45, ur, 0.99];
  wall.quad([HW, 0, -end], [HW, 0, -h0], [HW, H, -h0], [HW, H, -end], [-1, 0, 0], lo);
  wall.quad([-HW, 0, -h0], [-HW, 0, -end], [-HW, H, -end], [-HW, H, -h0], [1, 0, 0], lo);
  wall.quad([HW, H, -end], [HW, H, -h0], [HW, top, -h0], [HW, top, -end], [-1, 0, 0], hi);
  wall.quad([-HW, H, -h0], [-HW, H, -end], [-HW, top, -end], [-HW, top, -h0], [1, 0, 0], hi);
  wall.quad([-HW, H, -h0], [HW, H, -h0], [HW, top, -h0], [-HW, top, -h0], [0, 0, 1], [0, 0.45, 2 * HW / 4, 0.99]);
  B.get(MAT.metroCeil).quad([HW, top, -h0], [-HW, top, -h0], [-HW, top, -end], [HW, top, -end], [0, -1, 0], [0, 0, HW, (end - h0) / 2]);
  // in fondo: muro in basso e, sopra il pianerottolo, l'uscita piena di luce
  st.color('#8f8b84'); st.box(-HW, 0, -end - 0.2, HW, T, -end, 'pz');
  gl.color('#fffdf2'); gl.quad([-HW, T, -end + 0.02], [HW, T, -end + 0.02], [HW, top, -end + 0.02], [-HW, top, -end + 0.02], [0, 0, 1]);
  for (let s = h0 + 3; s < end - 1; s += 5) { gl.color('#fff4d6'); gl.box(-0.15, top - 0.07, -s - 1.2, 0.15, top - 0.01, -s + 1.2, 'ny'); B.halo(0, top - 0.2, -s, 2.4, '#fff1d0'); }
  // cartello USCITA appeso sotto il bordo dell'atrio
  const zs = -h0 + 0.1;
  st.color('#1d1d1d'); st.box(-1.68, H - 0.76, zs - 0.07, 1.68, H - 0.06, zs, 'py ny pz nz px nx');
  B.get(MAT.signsLit).quad([-1.6, H - 0.71, zs + 0.01], [1.6, H - 0.71, zs + 0.01], [1.6, H - 0.11, zs + 0.01], [-1.6, H - 0.11, zs + 0.01], [0, 0, 1], signUV(SIGN.USCITA));
}
export function metroPortal(B, s) {
  const pr = B.get(MAT.prop);
  pr.color('#4a4a4d');
  pr.box(HW - 0.05, 0, -s - 1.2, HW + 1.3, 7.2, -s + 0.15, 'pz nx px');
  pr.box(-HW - 1.3, 0, -s - 1.2, -HW + 0.05, 7.2, -s + 0.15, 'pz nx px');
  pr.box(-HW - 1.3, METRO_H, -s - 1.2, HW + 1.3, 7.2, -s + 0.15, 'pz ny py');
  const m = signUV(SIGN.METRO); const cx = (m[0] + m[2]) / 2, hw = (m[2] - m[0]) * 0.13;
  B.get(MAT.signsLit).quad([-0.75, 5.45, -s + 0.17], [0.75, 5.45, -s + 0.17], [0.75, 6.95, -s + 0.17], [-0.75, 6.95, -s + 0.17], [0, 0, 1], [cx - hw, m[1], cx + hw, m[3]]);
}

// ---- Fine del tratto: incrocio chiuso dai palazzi ----
export function junctionEnd(B, seg, zone, landmark, tram = {}) {
  const L = seg.len;
  if (zone.side === 'tunnel') {
    if (seg.type === 'S') return; // in fondo ci sono le scale che salgono (stairsUp)
    const w = B.get(MAT.metroWall), H = METRO_H;
    w.quad([-HW, 0, -(L + HW)], [HW, 0, -(L + HW)], [HW, H, -(L + HW)], [-HW, H, -(L + HW)], [0, 0, 1], [0, 0, 2 * HW / 4, 1]);
    if (seg.type === 'L') tunnel(B, L - HW, L + HW, 0, 0, [false, true]);
    if (seg.type === 'R') tunnel(B, L - HW, L + HW, 0, 0, [true, false]);
    const pr = B.get(MAT.prop); pr.color('#3d3d40');
    const sl = B.get(MAT.signsLit);
    for (const side of [-1, 1]) {
      if ((side < 0 && seg.type === 'R') || (side > 0 && seg.type === 'L')) continue;
      pr.box(side > 0 ? HW - 0.3 : -HW - 0.3, H - 0.6, -(L + HW), side > 0 ? HW + 0.3 : -HW + 0.3, H, -(L - HW), 'ny px nx pz nz');
      const u = signUV(SIGN.USCITA);
      const xs = side * (HW - 0.32);
      if (side > 0) sl.quad([xs, H - 1.25, -(L + 1.6)], [xs, H - 1.25, -(L - 1.6)], [xs, H - 0.65, -(L - 1.6)], [xs, H - 0.65, -(L + 1.6)], [-1, 0, 0], u);
      else sl.quad([xs, H - 1.25, -(L - 1.6)], [xs, H - 1.25, -(L + 1.6)], [xs, H - 0.65, -(L + 1.6)], [xs, H - 0.65, -(L - 1.6)], [1, 0, 0], u);
    }
    return;
  }
  const pc = PORTAL.w + 0.45;
  if (landmark) landmark(B, aheadFrame(L, 0));
  else {
    let xa = -FOOT;
    while (FOOT - xa > 0.5) {
      let w = rand(9, 16); if (FOOT - xa - w < 6) w = FOOT - xa;
      const clear = tram.end ? [-pc - xa, pc - xa, PORTAL.clearTop] : null;
      building(B, aheadFrame(L, xa), w, pick(zone.facades), randInt(zone.floors[0], zone.floors[1]) + 1, { signs: true, signSet: zone.side === 'canal' ? NAVIGLI_SIGNS : SHOP_SIGNS, clear });
      xa += w;
    }
    if (tram.end) tramPortal(B, aheadFrame(L, 0), 0);
  }
  const closed = seg.type === 'L' ? 1 : seg.type === 'R' ? -1 : 0;
  if (closed) {
    const { F, w } = sideFrame(closed, L - HW, L + HW);
    building(B, F, w, pick(zone.facades), randInt(zone.floors[0], zone.floors[1]), { signs: true, clear: tram.side ? [w / 2 - pc, w / 2 + pc, PORTAL.clearTop] : null });
    if (tram.side) tramPortal(B, F, w / 2);
  }
}
