import * as THREE from 'three';
import { M, PRIM } from './geo.js';
import { MAT } from './materials.js';
import { fBox, fQuad, fMat, building, sideFrame, P, strip } from './city.js';
import { HW, D, FOOT } from './config.js';
import { rand, randInt, pick } from './util.js';

// Monumenti di Milano costruiti con forme semplici
const PLAIN = [2 / 256, 2 / 256];

function scaleUV(g, su, sv) {
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv);
  return g;
}
function archShape(w, h) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h - w / 2);
  s.absarc(0, h - w / 2, w / 2, 0, Math.PI, false);
  s.lineTo(-w / 2, 0);
  return s;
}
function pointedShape(w, h) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h - w * 0.75);
  s.quadraticCurveTo(w / 2, h - w * 0.2, 0, h);
  s.quadraticCurveTo(-w / 2, h - w * 0.2, -w / 2, h - w * 0.75);
  s.lineTo(-w / 2, 0);
  return s;
}

// ---------- Duomo ----------
function duomoTop(a) {
  const x = Math.abs(a);
  if (x >= 12.5) return 25;
  if (x >= 6) return 29 + ((12.5 - x) / 6.5) * 3;
  return 32 + ((6 - x) / 6) * 7;
}
function spire(b, F, a, d, y, k = 1) {
  const p = P(F, a, d, 0);
  b.color('#f6f1e8'); b.add(PRIM.cylLo, M(p[0], y + 1.4 * k, p[2], 0, 0, 0, 0.32 * k, 2.8 * k, 0.32 * k));
  b.add(PRIM.cone, M(p[0], y + 2.8 * k + 1.9 * k, p[2], 0, 0, 0, 0.42 * k, 3.8 * k, 0.42 * k));
  b.color('#ece5d9'); b.add(PRIM.sphLo, M(p[0], y + 2.8 * k + 3.9 * k, p[2], 0, 0, 0, 0.17 * k));
}
export function duomo(B, F) {
  const b = B.get(MAT.duomo);
  b.color('#ffffff'); b.uvFix = null;
  const sh = new THREE.Shape();
  const pts = [[-17, 0], [17, 0], [17, 25], [12.5, 25], [12.5, 29], [6, 32], [0, 39], [-6, 32], [-12.5, 29], [-12.5, 25], [-17, 25]];
  sh.moveTo(pts[0][0], pts[0][1]); for (const p of pts.slice(1)) sh.lineTo(p[0], p[1]); sh.lineTo(pts[0][0], pts[0][1]);
  b.add(scaleUV(new THREE.ExtrudeGeometry(sh, { depth: 3, bevelEnabled: false }), 1 / 8, 1 / 8), fMat(F, 0, 3, 0));
  b.uvFix = PLAIN;
  for (const a of [-15.6, -10.4, -5.4, 5.4, 10.4, 15.6]) {
    const h = duomoTop(a) + 4.5;
    b.color('#f3ede4'); fBox(b, F, a - 0.75, a + 0.75, -1.1, 0.5, 0, h, 'front left right top');
    b.color('#e6ddd0'); for (let y = 6; y < h - 2; y += 7) fBox(b, F, a - 0.85, a + 0.85, -1.25, -1.0, y, y + 0.5, 'front top bottom left right');
    spire(b, F, a, -0.35, h, 1.05);
  }
  const dark = '#3b312a', frame = '#faf6ef';
  for (const [a, w, h] of [[0, 4.4, 9.8], [-8, 2.7, 7], [8, 2.7, 7], [-13.2, 2.2, 6.2], [13.2, 2.2, 6.2]]) {
    b.color(frame); b.add(new THREE.ShapeGeometry(archShape(w + 1.2, h + 0.8), 10), fMat(F, a, -0.03, 0));
    b.color(dark); b.add(new THREE.ShapeGeometry(archShape(w, h), 10), fMat(F, a, -0.06, 0));
  }
  for (const [a, w, h, y] of [[0, 3.4, 8, 12], [-8, 2.1, 5.6, 10], [8, 2.1, 5.6, 10], [-13.2, 1.7, 4.6, 9.5], [13.2, 1.7, 4.6, 9.5]]) {
    b.color(frame); b.add(new THREE.ShapeGeometry(pointedShape(w + 0.8, h + 0.7), 8), fMat(F, a, -0.03, y - 0.35));
    b.color('#56636f'); b.add(new THREE.ShapeGeometry(pointedShape(w, h), 8), fMat(F, a, -0.06, y));
  }
  b.color('#e9e1d5'); fBox(b, F, -17, 17, -0.4, 0, 10.6, 11.0, 'front top bottom');
  for (let a = -12; a <= 12; a += 1.5) { if (Math.abs(a) < 0.6) continue; spire(b, F, a, 1.5, duomoTop(a) - 0.3, 0.42); }
  for (const d of [6, 10]) for (let a = -15; a <= 15; a += 3) spire(b, F, a + rand(-0.4, 0.4), d, 24 + rand(0, 6) + (Math.abs(a) < 7 ? 6 : 0), 0.85);
  b.color('#d9cfc1'); fBox(b, F, -16, 16, 3, D, 0, 26, 'top left right');
  const tp = P(F, 0, 9, 0);
  b.color('#efe8de'); b.add(PRIM.cylLo, M(tp[0], 36.5, tp[2], 0, Math.PI / 8, 0, 4.2, 9, 4.2));
  b.add(PRIM.cylLo, M(tp[0], 45, tp[2], 0, 0, 0, 2.2, 8, 2.2));
  b.add(PRIM.cone, M(tp[0], 55.5, tp[2], 0, 0, 0, 1.5, 13, 1.5));
  for (let k = 0; k < 8; k++) { const an = (k / 8) * Math.PI * 2; const q = [tp[0] + Math.cos(an) * 4.3, tp[2] + Math.sin(an) * 4.3]; b.add(PRIM.cone, M(q[0], 43, q[1], 0, 0, 0, 0.35, 4, 0.35)); }
  const g = B.get(MAT.glow);
  g.color('#ffcf3a');
  g.add(PRIM.cylLo, M(tp[0], 62.6, tp[2], 0, 0, 0, 0.32, 1.4, 0.32));
  g.add(PRIM.sphLo, M(tp[0], 63.6, tp[2], 0, 0, 0, 0.3));
  g.add(PRIM.box, M(tp[0], 63.1, tp[2], 0, 0, 0, 1.1, 0.12, 0.12));
  b.uvFix = null;
}

// ---------- Castello Sforzesco (Torre del Filarete) ----------
export function castello(B, F) {
  const br = B.get(MAT.brick), pr = B.get(MAT.prop);
  const wallH = 15;
  for (const [a0, a1] of [[-FOOT, -4.6], [4.6, FOOT]]) {
    fBox(br, F, a0, a1, 0, D, 0, wallH, 'front left right', [0, 0, (a1 - a0) / 4, wallH / 4]);
    pr.color('#a5583e');
    for (let a = a0 + 0.4; a < a1 - 0.6; a += 1.7) fBox(pr, F, a, a + 0.95, 0, 0.9, wallH, wallH + 1.25, 'front top left right');
    pr.color('#2a2522'); for (let a = a0 + 2; a < a1 - 1; a += 4.5) fBox(pr, F, a, a + 0.25, -0.02, 0, 6, 8.2, 'front');
  }
  fBox(br, F, -4.6, 4.6, -1.3, 7, 0, 27, 'front left right', [0, 0, 9.2 / 4, 27 / 4]);
  pr.color('#ece3d3'); fBox(pr, F, -4.8, 4.8, -1.55, 7, 26.6, 27.4, 'front bottom top left right');
  pr.color('#a5583e'); for (let a = -4.4; a < 4.2; a += 1.4) fBox(pr, F, a, a + 0.8, -1.5, -0.7, 27.4, 28.6, 'front top left right');
  fBox(br, F, -3.4, 3.4, -0.6, 6, 27.4, 34, 'front left right', [0, 0, 6.8 / 4, 6.6 / 4]);
  pr.color('#ece3d3'); fBox(pr, F, -3.6, 3.6, -0.85, 6, 33.6, 34.3, 'front bottom top left right');
  pr.color('#2e2a28'); for (const a of [-1.8, 0, 1.8]) fBox(pr, F, a - 0.45, a + 0.45, -0.62, 0, 29.2, 32.2, 'front');
  pr.color('#d9cdb8'); fBox(pr, F, -2.2, 2.2, 0.2, 4.6, 34.3, 38.5, 'front left right');
  const tp = P(F, 0, 2.4, 0);
  pr.color('#7f8a8a'); pr.add(PRIM.hemi, M(tp[0], 38.5, tp[2], 0, 0, 0, 2.4, 1.8, 2.4));
  pr.color('#caa85a'); pr.add(PRIM.cone, M(tp[0], 41.6, tp[2], 0, 0, 0, 0.25, 2.6, 0.25));
  const cp = P(F, 0, -1.33, 0);
  pr.color('#f5f0e4'); pr.add(PRIM.cyl, M(cp[0], 20.5, cp[2], Math.PI / 2, 0, 0, 1.4, 0.08, 1.4));
  pr.color('#1c1c1c');
  pr.add(PRIM.box, M(cp[0] - F.ix * 0.06, 20.9, cp[2] - F.iz * 0.06, 0, F.ix !== 0 ? Math.PI / 2 : 0, 0, 0.1, 0.9, 0.05));
  pr.add(PRIM.box, M(cp[0] - F.ix * 0.06 + F.ux * 0.3, 20.5, cp[2] - F.iz * 0.06 + F.uz * 0.3, 0, F.ix !== 0 ? Math.PI / 2 : 0, 0, 0.65, 0.1, 0.05));
  pr.color('#2b2420'); pr.add(new THREE.ShapeGeometry(archShape(3.6, 7.2), 10), fMat(F, 0, -1.32, 0));
  pr.color('#e8dcc6'); pr.add(new THREE.ShapeGeometry(archShape(4.6, 8.0), 10), fMat(F, 0, -1.31, 0));
}

// ---------- Galleria Vittorio Emanuele II (tratto coperto) ----------
export function galleria(B, sA, sB) {
  const outer = new THREE.Shape();
  outer.moveTo(-FOOT, -0.4); outer.lineTo(FOOT, -0.4); outer.lineTo(FOOT, 27); outer.lineTo(-FOOT, 27); outer.lineTo(-FOOT, -0.4);
  const hole = new THREE.Path();
  hole.moveTo(-HW, 0); hole.lineTo(HW, 0); hole.lineTo(HW, 18); hole.absarc(0, 18, HW, 0, Math.PI, false); hole.lineTo(-HW, 0);
  outer.holes.push(hole);
  const gm = B.get(MAT.galleria);
  const T = 1.6;
  const ag = () => scaleUV(new THREE.ExtrudeGeometry(outer, { depth: T, bevelEnabled: false, curveSegments: 14 }), 1 / 6, 1 / 18);
  gm.add(ag(), M(0, 0, -sA - T));
  gm.add(ag(), M(0, 0, -sB));
  const a = sA + T, c = sB - T, len = c - a;
  gm.quad([HW, 0, -c], [HW, 0, -a], [HW, 18, -a], [HW, 18, -c], [-1, 0, 0], [0, 0, len / 6, 1]);
  gm.quad([-HW, 0, -a], [-HW, 0, -c], [-HW, 18, -c], [-HW, 18, -a], [1, 0, 0], [0, 0, len / 6, 1]);
  const vg = new THREE.CylinderGeometry(HW, HW, len, 22, Math.max(1, Math.ceil(len / 8)), true, Math.PI / 2, Math.PI);
  scaleUV(vg, (Math.PI * HW) / 2.6, len / 2.6);
  B.get(MAT.vault).add(vg, M(0, 18, -(a + c) / 2, Math.PI / 2, 0, 0));
  const pr = B.get(MAT.prop);
  pr.color('#3a3a36');
  for (let s = a + 2; s < c; s += 4.5) pr.add(PRIM.halfRing, M(0, 18, -s, 0, 0, 0, HW, HW, 6));
  pr.box(-0.08, 18 + HW - 0.08, -c, 0.08, 18 + HW + 0.05, -a, 'ny px nx');
  const gl = B.get(MAT.glow);
  for (let s = a + 10; s < c - 5; s += 18) {
    pr.color('#2b2b2b'); pr.add(PRIM.cylLo, M(0, 15, -s, 0, 0, 0, 0.02, 6, 0.02));
    pr.color('#c9a04a'); pr.add(PRIM.torus, M(0, 11.9, -s, Math.PI / 2, 0, 0, 1.0, 1.0, 1.0));
    gl.color('#fff0c4'); for (let k = 0; k < 6; k++) { const an = (k / 6) * Math.PI * 2; gl.add(PRIM.sphLo, M(Math.cos(an), 12.1, -s + Math.sin(an), 0, 0, 0, 0.14)); }
  }
}

// ---------- Torri moderne ----------
function tower(B, F, a0, a1, d0, d1, h, style) {
  const m = B.get(MAT.facade[style]);
  const w = a1 - a0, dep = d1 - d0;
  fBox(m, F, a0, a1, d0, d1, 0, h, 'front', [0, 0, w / 6.8, h / 7.2]);
  fBox(m, F, a0, a1, d0, d1, 0, h, 'left right', [0, 0, dep / 6.8, h / 7.2]);
}
export function boscoVerticale(B, F) {
  const pr = B.get(MAT.prop);
  const greens = ['#3f7a35', '#5b8f3f', '#2f6a37', '#7aa64a', '#4c8a52'];
  for (const [a0, a1, h] of [[2, 16, 76], [21, 33, 58]]) {
    tower(B, F, a0, a1, 0.8, 11, h, 'scuro');
    for (let y = 6; y < h - 1; y += 3.6) {
      pr.color('#d8d6d0'); fBox(pr, F, a0 - 1.1, a1 + 1.1, -0.6, 11, y, y + 0.3, 'front bottom top left right');
      for (let a = a0 - 0.6; a < a1 + 0.6; a += rand(1.2, 2.6)) {
        const p = P(F, a, -0.2, 0);
        pr.color(pick(greens)); pr.add(PRIM.ico0, M(p[0], y + 0.3 + rand(0.2, 0.6), p[2], rand(0, 3), rand(0, 3), 0, rand(0.45, 1.05)));
      }
      for (const a of [a0 - 0.6, a1 + 0.6]) for (let d = 2; d < 10; d += rand(2, 3.5)) {
        const p = P(F, a, d, 0);
        pr.color(pick(greens)); pr.add(PRIM.ico0, M(p[0], y + 0.6, p[2], 0, rand(0, 3), 0, rand(0.4, 0.9)));
      }
    }
    pr.color(pick(greens)); const tp = P(F, (a0 + a1) / 2, 5, 0);
    pr.add(PRIM.ico, M(tp[0], h + 1, tp[2], 0, 0, 0, (a1 - a0) / 3, 1.5, 3));
  }
}
export function unicredit(B, F) {
  tower(B, F, 3, 25, 0.5, 11.5, 116, 'vetro');
  tower(B, F, 8, 20, 2, 10, 128, 'vetro');
  const pr = B.get(MAT.prop);
  const tp = P(F, 14, 6, 0);
  pr.color('#c9d3dc'); pr.add(PRIM.cylLo, M(tp[0], 128 + 26, tp[2], 0, 0, 0, 0.6, 52, 0.6));
  pr.add(PRIM.cone, M(tp[0], 128 + 56, tp[2], 0, 0, 0, 0.5, 8, 0.5));
  B.get(MAT.glow).color('#ff3b30').add(PRIM.sphLo, M(tp[0], 128 + 60.5, tp[2], 0, 0, 0, 0.6));
  pr.color('#e6e9ec'); fBox(pr, F, 0, 28, -0.2, 12, 0, 7, 'front left right');
  pr.color('#2f3d4b'); fBox(pr, F, 0.5, 27.5, -0.25, 12, 1, 6, 'front');
}
export function hadid(B, F) {
  const g = new THREE.BoxGeometry(14, 96, 10, 1, 24, 1);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i), x = p.getX(i), z = p.getZ(i);
    const an = ((y + 48) / 96) * 0.75;
    p.setXYZ(i, x * Math.cos(an) - z * Math.sin(an), y, x * Math.sin(an) + z * Math.cos(an));
  }
  g.computeVertexNormals();
  scaleUV(g, 2, 13.3);
  B.get(MAT.facade.vetro2).add(g, fMat(F, 10, 6, 48));
  const pr = B.get(MAT.prop); pr.color('#dfe4e8'); fBox(pr, F, 1, 19, -0.2, 11, 0, 5, 'front left right');
}

// ---------- Piazza del Duomo (partenza) ----------
export function startPiazza(B) {
  const sw = B.get(MAT.lastre);
  strip(sw, -19, 19, -66, -12, 0, 4);
  const z = (s) => -s;
  const fillP = (side, s0, s1) => {
    let s = s0;
    while (s1 - s > 0.5) {
      let w = rand(10, 15); if (s1 - s - w < 6) w = s1 - s;
      const { F } = sideFrame(side, s, s + w, 19);
      building(B, F, w, side > 0 ? 'crema' : pick(['crema', 'grigio']), randInt(4, 5), { signs: true });
      s += w;
    }
  };
  fillP(-1, -64, -12);
  fillP(1, -64, -44);
  fillP(1, -26, -12);
  // arco della Galleria sul lato della piazza
  const gF = { ox: 19, oz: 26, ux: 0, uz: 1, ix: 1, iz: 0 };
  const sh = new THREE.Shape();
  sh.moveTo(-9, -0.4); sh.lineTo(9, -0.4); sh.lineTo(9, 28); sh.lineTo(-9, 28); sh.lineTo(-9, -0.4);
  const hole = new THREE.Path(); hole.moveTo(-4.5, 0); hole.lineTo(4.5, 0); hole.lineTo(4.5, 15); hole.absarc(0, 15, 4.5, 0, Math.PI, false); hole.lineTo(-4.5, 0);
  sh.holes.push(hole);
  const gm = B.get(MAT.galleria);
  gm.add(scaleUV(new THREE.ExtrudeGeometry(sh, { depth: 2, bevelEnabled: false, curveSegments: 12 }), 1 / 6, 1 / 18), fMat(gF, 9, 2, 0));
  const pr = B.get(MAT.prop);
  pr.color('#2b2620'); fQuad(pr, gF, 0, 18, 2.2, 0, 22);
  const gl = B.get(MAT.glow);
  for (const [x, s] of [[-12, -20], [12, -20], [-12, -46], [12, -46]]) {
    pr.color('#2a2a2a'); pr.add(PRIM.cylLo, M(x, 2.5, z(s), 0, 0, 0, 0.12, 5, 0.12));
    pr.add(PRIM.box, M(x, 4.9, z(s), 0, 0, 0, 1.4, 0.08, 0.08));
    gl.color('#fff1c9'); for (const dx of [-0.7, 0, 0.7]) gl.add(PRIM.sphLo, M(x + dx, 5.25, z(s), 0, 0, 0, 0.24));
  }
  duomo(B, { ox: 0, oz: 66, ux: -1, uz: 0, ix: 0, iz: 1 });
}
