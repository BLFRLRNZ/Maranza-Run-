import * as THREE from 'three';
import { M, PRIM, lathe, capsuleLo } from './geo.js';
import { MAT } from './materials.js';
import { fBox, fQuad, fMat, building, sideFrame, P, strip, Buckets } from './city.js';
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
// Modello costruito una volta sola e messo in scena con una matrice (niente ricostruzione a ogni tratto).
// Riferimento locale F0: a lungo la facciata = x, d verso l'interno = -z, y in alto.
const F0 = { ox: 0, oz: 0, ux: 1, uz: 0, ix: 0, iz: -1 };
const fb = (b, a0, a1, d0, d1, y0, y1, faces) => fBox(b, F0, a0, a1, d0, d1, y0, y1, faces);
const WALL = 2.0;                                   // spessore della facciata (strombature profonde)
const MARBLE = '#fbf5ee', MARBLE2 = '#efe5da', SHADOW = '#cdbfb1', BRONZE = '#5f4c34', GLASS = '#3c4b59';
let LATHES_D = null;
function duomoLathes() {
  if (LATHES_D) return LATHES_D;
  LATHES_D = {
    // statua: tunica larga in basso, spalle, collo (alta 1,16; la testa è una sfera)
    statue: lathe([[0, 0], [0.27, 0], [0.3, 0.06], [0.25, 0.3], [0.19, 0.62], [0.22, 0.84], [0.27, 0.98], [0.22, 1.06], [0.08, 1.1], [0.07, 1.16], [0, 1.16]], 8),
    // guglia: fusto ottagonale con capitello, ago con due anelli di foglie, pomo in cima (alta 1)
    spire: lathe([[0, 0], [0.5, 0], [0.5, 0.08], [0.42, 0.1], [0.42, 0.28], [0.54, 0.31], [0.5, 0.35], [0.34, 0.36], [0.27, 0.54], [0.33, 0.555], [0.25, 0.575], [0.15, 0.78], [0.2, 0.795], [0.13, 0.815], [0.04, 0.975], [0, 1]], 8),
    // pinnacolo piccolo per i bordi dei tetti e delle falde
    pin: lathe([[0, 0], [0.5, 0], [0.5, 0.22], [0.36, 0.26], [0.28, 0.4], [0.32, 0.42], [0.07, 0.95], [0, 1]], 6),
    oct: new THREE.CylinderGeometry(1, 1, 1, 8),
  };
  return LATHES_D;
}
function statue(b, a, d, y, k = 1, col = '#fffdf8') {
  const L = duomoLathes();
  b.color(col); b.add(L.statue, M(a, y, -d, 0, 0, 0, k, k, k));
  b.add(k < 0.9 ? PRIM.sphXs : PRIM.sphLo, M(a, y + 1.29 * k, -d, 0, 0, 0, 0.16 * k));
  // braccia raccolte sul petto (solo le statue grandi, quelle piccole in cima alle guglie sono troppo lontane)
  if (k >= 0.9) for (const sx of [-1, 1]) b.add(capsuleLo(0.065 * k, 0.42 * k), M(a + sx * 0.2 * k, y + 0.8 * k, -d + 0.07 * k, 0.35, 0, -sx * 0.5));
}
function guglia(b, a, d, y, h, r, k = 0.8) {
  b.color('#f8f2ea'); b.add(duomoLathes().spire, M(a, y, -d, 0, Math.PI / 8, 0, r * 2, h, r * 2));
  statue(b, a, d, y + h - 0.05, k);
}
function pin(b, a, d, y, h = 1.6, r = 0.22) {
  b.color('#f6efe6'); b.add(duomoLathes().pin, M(a, y, -d, 0, 0, 0, r * 2, h, r * 2));
}
// sagoma ad arco ribassato (frontone curvo)
function segShape(w, h) {
  const s = new THREE.Shape(), R = (w * w / 4 + h * h) / (2 * h), cy = h - R, t = Math.asin(w / 2 / R);
  s.moveTo(-w / 2, 0); s.absarc(0, cy, R, Math.PI / 2 - t, Math.PI / 2 + t, false); s.lineTo(-w / 2, 0);
  // absarc va da destra a sinistra passando per l'alto: chiudo dal punto sinistro
  return s;
}
function triShape(w, h) { const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h); s.lineTo(-w / 2, 0); return s; }
const ext = (shape, depth, seg = 8) => new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: seg });
// frontone in rilievo (triangolare o curvo) largo w, alto h, con il timpano più scuro
function pediment(b, a, y, w, h, kind, depth = 0.6) {
  const sh = kind === 'seg' ? segShape(w, h) : triShape(w, h);
  b.color('#f7f0e7'); b.add(ext(sh, depth, 10), M(a, y, -0.02));
  const inner = kind === 'seg' ? segShape(w - 0.9, h - 0.38) : triShape(w - 1.0, h - 0.4);
  b.color('#ddd1c3'); b.add(new THREE.ShapeGeometry(inner, 10), M(a, y + 0.22, depth - 0.015));
  // cornice sotto il frontone
  b.color('#fbf6ef'); fb(b, a - w / 2 - 0.05, a + w / 2 + 0.05, -depth - 0.12, 0.2, y - 0.3, y, 'front top bottom left right');
}
// portale barocco: apertura (aw × ah dalla soglia y0), cornice con colonne o lesene, trabeazione, frontone
function portal(b, a, aw, ah, cols, pedKind, pedW, pedH) {
  const y0 = 0.6, top = y0 + ah;
  // stipiti e architrave
  b.color('#f3ebe1');
  fb(b, a - aw / 2 - 0.38, a - aw / 2, -0.22, 0.05, y0, top, 'front left right');
  fb(b, a + aw / 2, a + aw / 2 + 0.38, -0.22, 0.05, y0, top, 'front left right');
  fb(b, a - aw / 2 - 0.38, a + aw / 2 + 0.38, -0.22, 0.05, top, top + 0.4, 'front top bottom left right');
  const half = aw / 2 + 0.38;
  if (cols) {
    // colonne binate con base e capitello
    for (const sx of [-1, 1]) for (const k of [0.45, 1.25]) {
      const x = a + sx * (half + k);
      b.color('#f7f1e8'); b.add(PRIM.cyl, M(x, y0 + 0.35 + (top + 0.5 - y0 - 0.35) / 2, 0.5, 0, 0, 0, 0.3, top + 0.5 - y0 - 0.35, 0.3));
      b.color('#efe6db'); b.add(PRIM.box, M(x, y0 + 0.18, 0.5, 0, 0, 0, 0.78, 0.36, 0.78)); b.add(PRIM.box, M(x, top + 0.62, 0.5, 0, 0, 0, 0.78, 0.26, 0.78));
    }
    const ew = half + 1.75;
    b.color('#faf4ec'); fb(b, a - ew, a + ew, -0.95, 0.1, top + 0.75, top + 1.55, 'front top bottom left right');
    b.color('#e8dccf'); fb(b, a - ew + 0.2, a + ew - 0.2, -0.97, -0.9, top + 1.0, top + 1.3, 'front');
    pediment(b, a, top + 1.55, pedW, pedH, pedKind, 0.85);
  } else {
    // lesene piatte ai lati
    for (const sx of [-1, 1]) { b.color('#f6efe6'); fb(b, a + sx * (half + 0.05) - 0.24, a + sx * (half + 0.05) + 0.24, -0.42, 0.05, y0, top + 0.5, 'front left right'); }
    b.color('#faf4ec'); fb(b, a - half - 0.4, a + half + 0.4, -0.6, 0.1, top + 0.4, top + 0.95, 'front top bottom left right');
    pediment(b, a, top + 0.95, pedW, pedH, pedKind, 0.55);
  }
  // porta di bronzo a formelle, arretrata nella strombatura
  const dz = 1.15;
  b.color(BRONZE); b.quad([a - aw / 2, y0, -dz], [a + aw / 2, y0, -dz], [a + aw / 2, top, -dz], [a - aw / 2, top, -dz], [0, 0, 1]);
  const cols2 = aw > 3 ? 3 : 2, rows = Math.round(ah / 1.3);
  for (const leaf of [-1, 1]) for (let i = 0; i < cols2; i++) for (let j = 0; j < rows; j++) {
    const lw = aw / 2, cw = lw / cols2, rh = (ah - 0.3) / rows;
    const x0 = a + (leaf < 0 ? -lw : 0) + i * cw + 0.12, y1 = y0 + 0.15 + j * rh + 0.12;
    b.color(j === rows - 1 ? '#7a6444' : '#6c5739'); b.box(x0, y1, -dz, x0 + cw - 0.24, y1 + rh - 0.24, -dz + 0.07, 'pz px nx py ny');
  }
  b.color('#3d3020'); b.box(a - 0.03, y0, -dz, a + 0.03, top, -dz + 0.09, 'pz px nx');
}
// finestra barocca rettangolare con cornice e frontoncino
function winBaroque(b, a, w, y0, h, pedKind) {
  b.color('#f3ebe1');
  fb(b, a - w / 2 - 0.3, a - w / 2, -0.18, 0.05, y0 - 0.3, y0 + h, 'front left right');
  fb(b, a + w / 2, a + w / 2 + 0.3, -0.18, 0.05, y0 - 0.3, y0 + h, 'front left right');
  fb(b, a - w / 2 - 0.45, a + w / 2 + 0.45, -0.3, 0.05, y0 - 0.55, y0 - 0.3, 'front top bottom left right');
  fb(b, a - w / 2 - 0.3, a + w / 2 + 0.3, -0.18, 0.05, y0 + h, y0 + h + 0.3, 'front top bottom left right');
  pediment(b, a, y0 + h + 0.45, w + 1.0, pedKind === 'seg' ? 0.6 : 0.75, pedKind, 0.45);
  glassPane(b, a, w, y0, h, false);
}
// vetrata gotica: cornice a sesto acuto in rilievo, vetro scuro arretrato, montanti e rosone
function winGothic(b, a, w, y0, h, mull) {
  // cornice con il davanzale sotto: il foro parte 0,25 più in alto della base
  const outer = pointedShape(w + 0.8, h + 0.55);
  outer.holes.push(new THREE.Path(pointedShape(w, h).getPoints(12).map((v) => new THREE.Vector2(v.x, v.y + 0.25))));
  b.color('#f7f0e7'); b.add(ext(outer, 0.45, 12), M(a, y0 - 0.25, -0.05));
  glassPane(b, a, w, y0, h, true);
  // montanti e archetti interni, rosone in alto
  const dz = 1.0, n = mull;
  b.color('#efe6da');
  for (let i = 1; i < n; i++) { const x = a - w / 2 + (w * i) / n; b.box(x - 0.07, y0, -dz, x + 0.07, y0 + h * 0.66, -dz + 0.18, 'pz px nx'); }
  b.box(a - w / 2, y0 + h * 0.66 - 0.08, -dz, a + w / 2, y0 + h * 0.66 + 0.08, -dz + 0.18, 'pz py ny');
  const rr = Math.min(w * 0.3, h * 0.12);
  b.add(PRIM.torus, M(a, y0 + h * 0.66 + rr + 0.35, -dz + 0.1, 0, 0, 0, rr, rr, 1.4));
  for (let i = 0; i < n; i++) {
    const x = a - w / 2 + (w * (i + 0.5)) / n, sw = w / n - 0.14;
    const arc = pointedShape(sw, Math.min(1.2, sw * 1.1)); arc.holes.push(pointedShape(sw - 0.2, Math.min(1.2, sw * 1.1) - 0.12));
    b.add(new THREE.ShapeGeometry(arc, 6), M(x, y0 + h * 0.66 - Math.min(1.2, sw * 1.1) - 0.08, -dz + 0.19));
  }
}
function glassPane(b, a, w, y0, h, pointed) {
  const g = pointed ? new THREE.ShapeGeometry(pointedShape(w + 0.1, h + 0.08), 12) : new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(-w / 2 - 0.05, 0), new THREE.Vector2(w / 2 + 0.05, 0), new THREE.Vector2(w / 2 + 0.05, h), new THREE.Vector2(-w / 2 - 0.05, h)]));
  // vetro: più chiaro in alto (riflette il cielo)
  g.userData.shade = (x, y) => 0.75 + 0.6 * Math.min(1, Math.max(0, y / h));
  b.color(GLASS); b.add(g, M(a, y0, -1.05));
}
// contrafforte: ordini che si restringono, cornici, nicchie con statue; sopra il tetto pinnacolo e guglia con statua
function pier(b, a, w, prot, yTop, spH) {
  b.color(MARBLE2); fb(b, a - w / 2 - 0.22, a + w / 2 + 0.22, -prot - 0.28, 0.2, 0.6, 1.9, 'front top left right');
  b.color('#fbf6ef'); fb(b, a - w / 2 - 0.3, a + w / 2 + 0.3, -prot - 0.36, 0.2, 1.9, 2.15, 'front top bottom left right');
  const tiers = Math.max(3, Math.round((yTop - 2.15) / 5.4)), th = (yTop - 2.15) / tiers;
  for (let t = 0; t < tiers; t++) {
    const y0 = 2.15 + t * th, y1 = y0 + th, sh = t * 0.06, d0 = -prot + t * 0.1;
    const a0 = a - w / 2 + sh, a1 = a + w / 2 - sh;
    b.color(MARBLE); fb(b, a0, a1, d0, 0.2, y0, y1, 'front left right');
    // spigoli smussati: due listelli chiari sugli angoli
    b.color('#fffaf4'); for (const x of [a0, a1]) fb(b, x - 0.08, x + 0.08, d0 - 0.08, d0 + 0.3, y0, y1, 'front left right');
    b.color('#fbf6ef'); fb(b, a0 - 0.13, a1 + 0.13, d0 - 0.16, 0.2, y1 - 0.3, y1, 'front top bottom left right');
    // nicchia a sesto acuto con mensola, statua e baldacchino
    const nw = Math.min(1.1, (a1 - a0) * 0.55), nh = Math.min(2.7, th - 1.6), ny = y0 + 0.75;
    b.color(SHADOW); b.add(new THREE.ShapeGeometry(pointedShape(nw, nh), 6), M(a, ny, -d0 + 0.012));
    b.color('#efe6da'); fb(b, a - 0.32, a + 0.32, d0 - 0.4, d0, ny - 0.22, ny, 'front top bottom left right');
    statue(b, a, d0 - 0.2, ny, Math.min(1, nh / 2.2));
    b.color('#ece3d7'); b.add(PRIM.cone4, M(a, ny + nh + 0.36, -(d0 - 0.22), 0, Math.PI / 4, 0, 0.4, 0.75, 0.34));
  }
  // pinnacolo: fusto più stretto con quattro guglie piccole agli angoli e la guglia grande al centro
  const pw = w * 0.74, pd0 = -prot + tiers * 0.1 + 0.15, pd1 = 0.6, ph = 3.0;
  b.color(MARBLE); fb(b, a - pw / 2, a + pw / 2, pd0, pd1, yTop, yTop + ph, 'front left right back');
  b.color(SHADOW); for (let k = 0; k < 2; k++) { const x = a - pw / 4 + (k * pw) / 2; b.add(new THREE.ShapeGeometry(pointedShape(pw * 0.3, ph * 0.62), 6), M(x, yTop + 0.5, -pd0 + 0.012)); }
  b.color('#fbf6ef'); fb(b, a - pw / 2 - 0.12, a + pw / 2 + 0.12, pd0 - 0.12, pd1 + 0.12, yTop + ph - 0.25, yTop + ph, 'front top bottom left right back');
  for (const sx of [-1, 1]) for (const dd of [pd0, pd1]) pin(b, a + sx * (pw / 2 - 0.05), dd + (dd === pd0 ? 0.05 : -0.05), yTop + ph, 1.9, 0.2);
  guglia(b, a, (pd0 + pd1) / 2, yTop + ph, spH, pw * 0.42, 0.85);
}
// falda decorata della facciata: listello di coronamento e pinnacoli in fila
function crest(b, a0, y0, a1, y1) {
  const len = Math.hypot(a1 - a0, y1 - y0), ang = Math.atan2(y1 - y0, a1 - a0);
  b.color('#fbf6ef'); b.add(PRIM.box, M((a0 + a1) / 2, (y0 + y1) / 2 + 0.12, -WALL / 2 + 0.15, 0, 0, ang, len + 0.2, 0.32, WALL + 0.5));
  const n = Math.max(2, Math.round(len / 1.25));
  for (let i = 0; i < n; i++) { const k = (i + 0.5) / n; pin(b, a0 + (a1 - a0) * k, -0.05, y0 + (y1 - y0) * k + 0.2, 1.5, 0.19); }
}

function buildDuomo() {
  const B = new Buckets();
  const b = B.get(MAT.duomo);
  // ---- facciata: muro "a capanna" con le aperture vere (strombature profonde) ----
  // la facciata è divisa in campate (i tagli stanno dietro i contrafforti e dietro la fascia orizzontale):
  // triangoli piccoli, che il mondo curvo non può "ribaltare" aprendo fessure
  const topL = (x) => { const ax = Math.abs(x); if (ax >= 15.9) return 24.0; if (ax >= 10.2) return 24.0 + ((15.9 - ax) / 5.7) * 1.6; if (ax >= 4.7) return 27.0 + ((10.2 - ax) / 5.5) * 2.6; return 30.6 + ((4.7 - ax) / 4.7) * 6.9; };
  const rect = (a, w, y0, h) => { const p = new THREE.Path(); p.moveTo(a - w / 2, y0); p.lineTo(a + w / 2, y0); p.lineTo(a + w / 2, y0 + h); p.lineTo(a - w / 2, y0 + h); p.lineTo(a - w / 2, y0); return p; };
  const ptd = (a, w, y0, h) => new THREE.Path(pointedShape(w, h).getPoints(10).map((v) => new THREE.Vector2(v.x + a, v.y + y0)));
  const PORT = [[0, 3.8, 7.4, true, 'tri', 8.6, 1.7], [-7.45, 2.2, 5.2, false, 'seg', 4.4, 1.0], [7.45, 2.2, 5.2, false, 'seg', 4.4, 1.0], [-13.05, 2.0, 4.8, false, 'tri', 3.9, 1.1], [13.05, 2.0, 4.8, false, 'tri', 3.9, 1.1]];
  const WINB = [[0, 2.6, 11.9, 2.7, 'seg'], [-7.45, 1.5, 9.4, 2.6, 'tri'], [7.45, 1.5, 9.4, 2.6, 'tri'], [-13.05, 1.4, 8.9, 2.4, 'seg'], [13.05, 1.4, 8.9, 2.4, 'seg']];
  const WING = [[0, 4.4, 17.6, 10.6, 4], [-7.45, 2.5, 17.2, 7.6, 2], [7.45, 2.5, 17.2, 7.6, 2], [-13.05, 2.2, 16.9, 5.9, 2], [13.05, 2.2, 16.9, 5.9, 2]];
  const HOLES = [...PORT.map(([a, w, h]) => [a, 0.6, rect(a, w, 0.6, h)]), ...WINB.map(([a, w, y0, h]) => [a, y0, rect(a, w, y0, h)]), ...WING.map(([a, w, y0, h]) => [a, y0, ptd(a, w, y0, h)])];
  const EDGES = [-17, -15.9, -10.2, -4.7, 4.7, 10.2, 15.9, 17], YS = 16.0;
  for (let i = 0; i < EDGES.length - 1; i++) {
    const x0 = EDGES[i], x1 = EDGES[i + 1], yl = topL(x0 + 1e-4), yr = topL(x1 - 1e-4);
    const bay = HOLES.filter(([a]) => a > x0 && a < x1);
    for (const [ya, yb] of bay.length ? [[0, YS], [YS, null]] : [[0, null]]) {
      const s = new THREE.Shape();
      s.moveTo(x0, ya); s.lineTo(x1, ya);
      if (yb !== null) { s.lineTo(x1, yb); s.lineTo(x0, yb); } else { s.lineTo(x1, yr); if (x0 < 0 && x1 > 0) s.lineTo(0, 37.5); s.lineTo(x0, yl); }
      s.lineTo(x0, ya);
      for (const [, y0, p] of bay) if (y0 >= ya && (yb === null || y0 < yb)) s.holes.push(p);
      const wall = scaleUV(ext(s, WALL, 10), 1 / 8, 1 / 8);
      // strombature e davanzali lisci (con il disegno degli archetti sembrerebbero ringhiere)
      const n = wall.attributes.normal, uv = wall.attributes.uv;
      for (let k = 0; k < n.count; k++) if (Math.abs(n.getZ(k)) < 0.5) uv.setXY(k, PLAIN[0], PLAIN[1]);
      // davanti: appena più scuro in basso; nelle strombature sempre più in ombra verso l'interno
      wall.userData.shade = (x, y, z) => (z > WALL - 0.01 ? 0.92 + 0.08 * Math.min(1, y / 12) : z < 0.01 ? 0.6 : 0.42 + 0.43 * Math.pow(z / WALL, 1.4));
      b.color('#ffffff'); b.add(wall, M(0, 0, -WALL));
    }
  }
  b.uvFix = PLAIN;
  // zoccolo e fasce orizzontali (passano dietro i contrafforti)
  b.color('#e7ddd1');
  const gaps = PORT.map(([a, w]) => [a - w / 2 - 0.38, a + w / 2 + 0.38]).sort((p, q) => p[0] - q[0]);
  let x0 = -17;
  for (const [g0, g1] of gaps) { fb(b, x0, g0, -0.3, 0.05, 0.6, 1.5, 'front top left right'); x0 = g1; }
  fb(b, x0, 17, -0.3, 0.05, 0.6, 1.5, 'front top left right');
  b.color('#fbf6ef'); fb(b, -17, 17, -0.42, 0.05, 15.8, 16.25, 'front top bottom left right');
  // portali, finestre barocche, vetrate gotiche
  for (const [a, w, h, cols, kind, pw, ph] of PORT) portal(b, a, w, h, cols, kind, pw, ph);
  for (const [a, w, y0, h, kind] of WINB) winBaroque(b, a, w, y0, h, kind);
  for (const [a, w, y0, h, n] of WING) winGothic(b, a, w, y0, h, n);
  // falde a pinnacoli e statua in cima al timpano
  for (const sx of [-1, 1]) { crest(b, sx * 15.9, 24.0, sx * 10.2, 25.6); crest(b, sx * 10.2, 27.0, sx * 4.7, 29.6); crest(b, sx * 4.7, 30.6, 0.35 * sx, 37.1); }
  b.color('#f1e8dd'); fb(b, -0.55, 0.55, -0.2, 1.2, 37.2, 38.0, 'front top left right');
  statue(b, 0, 0.45, 38.0, 1.25);
  // ---- i sei contrafforti con le guglie ----
  for (const sx of [-1, 1]) {
    pier(b, sx * 15.9, 2.2, 1.6, 25.0, 7.0);
    pier(b, sx * 10.2, 1.9, 1.5, 28.4, 8.4);
    pier(b, sx * 4.7, 2.1, 1.8, 31.6, 10.2);
  }
  // ---- dietro la facciata: navate a terrazza, la "foresta" di guglie, il tiburio con la Madonnina ----
  const DB = 12;
  b.color(MARBLE2);
  for (const sx of [-1, 1]) {
    const o0 = sx < 0 ? -16.8 : 10.2, o1 = sx < 0 ? -10.2 : 16.8, i0 = sx < 0 ? -10.2 : 4.7, i1 = sx < 0 ? -4.7 : 10.2;
    fb(b, o0, o1, WALL, DB, 0, 24, 'top' + (sx < 0 ? ' left' : ' right'));
    fb(b, i0, i1, WALL, DB, 0, 27, 'top');
    // fianco: vetrate gotiche scure tra i contrafforti
    for (const d of [4.6, 9.2]) {
      b.color(SHADOW); b.add(new THREE.ShapeGeometry(pointedShape(2.4, 9), 8), new THREE.Matrix4().makeRotationY(sx * Math.PI / 2).setPosition(sx * 16.82, 7, -d));
      b.color(GLASS); b.add(new THREE.ShapeGeometry(pointedShape(1.8, 8.2), 8), new THREE.Matrix4().makeRotationY(sx * Math.PI / 2).setPosition(sx * 16.84, 7.3, -d));
    }
    b.color(MARBLE2);
    for (const d of [WALL + 1.3, 7, DB - 0.6]) {
      fb(b, sx * 16.8 - 0.7, sx * 16.8 + 0.7, d - 0.7, d + 0.7, 0, 24.6, 'top left right front back');
      guglia(b, sx * 16.8, d, 24.6, 6.4, 0.42, 0.7);
      guglia(b, sx * 10.2, d, 27, 7.2, 0.42, 0.7);
      guglia(b, sx * 4.7, d + 0.4, 31, 7.8, 0.44, 0.75);
    }
    // pinnacoli lungo i bordi delle terrazze
    for (let d = WALL + 2.8; d < DB; d += 1.6) { pin(b, sx * 16.6, d, 24, 1.4, 0.16); pin(b, sx * 10.4, d, 27, 1.4, 0.16); }
  }
  // navata centrale con il tetto a capanna
  b.color(MARBLE2); fb(b, -4.7, 4.7, WALL, DB, 0, 31, 'top');
  b.color('#e9e0d4');
  b.quad([-4.7, 31, -DB], [-4.7, 31, -WALL], [0, 33.4, -WALL], [0, 33.4, -DB], [-0.46, 0.89, 0]);
  b.quad([4.7, 31, -WALL], [4.7, 31, -DB], [0, 33.4, -DB], [0, 33.4, -WALL], [0.46, 0.89, 0]);
  // tiburio ottagonale, lanterna e guglia maggiore
  const L = duomoLathes(), td = 8.4;
  b.color(MARBLE); b.add(L.oct, M(0, 35.5, -td, 0, Math.PI / 8, 0, 4.0, 9, 4.0));
  for (let k = 0; k < 8; k++) {
    const an = (k / 8) * Math.PI * 2, c = Math.cos(an), s = Math.sin(an), r = 4.0 * Math.cos(Math.PI / 8) + 0.02;
    const m = new THREE.Matrix4().makeRotationY(Math.PI / 2 - an).setPosition(c * r, 33.2, -td + s * r);
    b.color(GLASS); b.add(new THREE.ShapeGeometry(pointedShape(1.5, 4.4), 6), m);
    const ka = an + Math.PI / 8;
    guglia(b, Math.cos(ka) * 4.3, td - Math.sin(ka) * 4.3, 40.2, 5.4, 0.36, 0.6);
  }
  b.color('#fbf6ef'); b.add(L.oct, M(0, 40.2, -td, 0, Math.PI / 8, 0, 4.35, 0.5, 4.35));
  b.color(MARBLE); b.add(L.oct, M(0, 43.4, -td, 0, Math.PI / 8, 0, 2.6, 6, 2.6));
  for (let k = 0; k < 8; k++) {
    const an = (k / 8) * Math.PI * 2, r = 2.6 * Math.cos(Math.PI / 8) + 0.02;
    b.color(SHADOW); b.add(new THREE.ShapeGeometry(pointedShape(0.9, 3.2), 6), new THREE.Matrix4().makeRotationY(Math.PI / 2 - an).setPosition(Math.cos(an) * r, 41.6, -td + Math.sin(an) * r));
  }
  b.color('#fbf6ef'); b.add(L.oct, M(0, 46.5, -td, 0, Math.PI / 8, 0, 2.9, 0.4, 2.9));
  b.color(MARBLE); b.add(L.oct, M(0, 48.6, -td, 0, Math.PI / 8, 0, 1.6, 4, 1.6));
  b.color('#f8f2ea'); b.add(L.spire, M(0, 50.4, -td, 0, Math.PI / 8, 0, 2.6, 10.8, 2.6));
  // la Madonnina dorata in cima
  const gl = B.get(MAT.glow);
  const ym = 61.15;
  gl.color('#ffd24a'); gl.add(L.statue, M(0, ym, -td, 0, 0, 0, 1.45, 1.45, 1.45));
  gl.add(PRIM.sphLo, M(0, ym + 1.28 * 1.45, -td, 0, 0, 0, 0.2));
  gl.color('#ffe27a'); gl.add(PRIM.cylLo, M(0.34, ym + 1.65, -td + 0.12, 0, 0, -0.12, 0.035, 2.6, 0.035));
  B.halo(0, ym + 1.1, -td, 5, '#ffd98a');
  b.uvFix = null;
  const parts = [];
  for (const [mat, bb] of B.m) if (bb.empty) continue; else {
    const g = bb.build();
    if (mat === MAT.duomo) {
      // il cielo illumina molto le superfici in piano: cornici e davanzali verrebbero bianchi abbaglianti e azzurrini;
      // sotto, la luce del suolo le farebbe marroni
      const n = g.attributes.normal, c = g.attributes.color;
      for (let i = 0; i < n.count; i++) {
        const ny = n.getY(i);
        if (ny > 0.4) { const k = 1 - 0.32 * ny; c.setXYZ(i, c.getX(i) * k, c.getY(i) * k * 0.97, c.getZ(i) * k * 0.92); }
        else if (ny < -0.4) { const k = 1 - 0.2 * ny; c.setXYZ(i, c.getX(i) * k, c.getY(i) * k, c.getZ(i) * k * 1.04); }
      }
    }
    parts.push([g, mat]);
  }
  return { parts, halos: B.halos.slice() };
}
let DUOMO = null;
const _hv = new THREE.Vector3();
export function duomo(B, F) {
  if (!DUOMO) DUOMO = buildDuomo();
  const mx = fMat(F, 0, 0, 0);
  B.place(DUOMO.parts, mx);
  for (let i = 0; i < DUOMO.halos.length; i += 7) {
    const h = DUOMO.halos; _hv.set(h[i], h[i + 1], h[i + 2]).applyMatrix4(mx);
    B.halos.push(_hv.x, _hv.y, _hv.z, h[i + 3], h[i + 4], h[i + 5], h[i + 6]);
  }
}
// sagrato: tre gradini di marmo davanti alla facciata (solo in piazza: in fondo a una via ingombrerebbero l'incrocio)
function sagrato(B, F) {
  const b = B.get(MAT.duomo); b.uvFix = PLAIN;
  for (let k = 3; k >= 1; k--) {
    const front = -2.4 - 0.6 * (3 - k);
    b.color(k === 3 ? '#efe7dd' : k === 2 ? '#e8dfd4' : '#e1d7cb');
    fBox(b, F, -18, 18, front, 0.5, 0, 0.2 * k, 'front top left right');
  }
  b.uvFix = null;
}

// ---------- Castello Sforzesco (Torre del Filarete) ----------
// Modello unico messo in scena con una matrice: la torre del Filarete al centro, le cortine con i merli
// a coda di rondine sopra i beccatelli, i due torrioni tondi di pietra agli angoli
let CASTELLO = null, MERLO = null, DRUM = null;
function merloGeo() {
  if (!MERLO) {
    const s = new THREE.Shape();
    s.moveTo(-0.42, 0); s.lineTo(0.42, 0); s.lineTo(0.42, 1.3); s.lineTo(0, 0.86); s.lineTo(-0.42, 1.3); s.lineTo(-0.42, 0);
    MERLO = new THREE.ExtrudeGeometry(s, { depth: 0.5, bevelEnabled: false });
    MERLO.translate(0, 0, -0.25);
  }
  return MERLO;
}
const BRICK = '#a9573c', STONE = '#ddd1bb';
// parapetto su beccatelli lungo la facciata (da a0 ad a1, muro in d, mensole sotto la quota y)
function battlement(br, pr, a0, a1, d, y, out = 0.55) {
  pr.color('#3a2820'); fb(pr, a0, a1, d - 0.03, d, y - 1.0, y, 'front');
  pr.color(STONE); for (let a = a0 + 0.3; a < a1 - 0.15; a += 0.85) fb(pr, a - 0.15, a + 0.15, d - out, d, y - 1.0, y, 'front bottom left right');
  fb(br, a0, a1, d - out, d + 0.3, y, y + 0.9, 'front bottom top left right', [0, 0, (a1 - a0) / 4, 0.9 / 4]);
  pr.color(BRICK); for (let a = a0 + 0.5; a < a1 - 0.3; a += 1.22) pr.add(merloGeo(), M(a, y + 0.9, -(d - out + 0.27)));
}
// torrione tondo: scarpa, fusto a corsi di pietra, toro a metà, beccatelli, parapetto e merli in giro
function torrione(pr, x, z, r, h) {
  if (!DRUM) DRUM = new THREE.CylinderGeometry(1, 1, 1, 30, 1, true);
  pr.color('#c9bda7'); pr.add(lathe([[r + 0.5, 0], [r, 3.0]], 30), M(x, 0, z));
  for (let y = 3, k = 0; y < h - 1; y += 1.5, k++) { pr.color(k % 2 ? '#d6cab4' : '#cdc1ab'); pr.add(DRUM, M(x, y + 0.75, z, 0, 0, 0, r, 1.5, r)); }
  pr.color('#e6dcc8'); pr.add(lathe([[r, 8.6], [r + 0.22, 8.75], [r + 0.22, 9.05], [r, 9.2]], 30), M(x, 0, z));
  pr.color('#3a2820'); pr.add(DRUM, M(x, h - 0.5, z, 0, 0, 0, r + 0.02, 1.0, r + 0.02));
  pr.color(STONE);
  const n = Math.round((2 * Math.PI * r) / 0.85);
  for (let i = 0; i < n; i++) { const an = (i / n) * Math.PI * 2, c = Math.cos(an), s = Math.sin(an); pr.add(PRIM.box, M(x + c * (r + 0.27), h - 0.5, z + s * (r + 0.27), 0, -an, 0, 0.55, 1.0, 0.3)); }
  pr.color(BRICK);
  pr.add(DRUM, M(x, h + 0.45, z, 0, 0, 0, r + 0.55, 0.9, r + 0.55));
  pr.add(lathe([[r + 0.55, 0], [r + 0.2, 0]], 30), M(x, h + 0.9, z));
  pr.add(lathe([[r + 0.02, 0], [r + 0.55, 0]], 30), M(x, h, z));
  const nm = Math.round((2 * Math.PI * (r + 0.3)) / 1.25);
  for (let i = 0; i < nm; i++) { const an = (i / nm) * Math.PI * 2, c = Math.cos(an), s = Math.sin(an); pr.add(merloGeo(), M(x + c * (r + 0.3), h + 0.9, z + s * (r + 0.3), 0, Math.atan2(c, s), 0)); }
  // feritoie
  pr.color('#2a2522');
  for (const an of [-0.5, 0.5]) for (const y of [6, 12.5]) pr.add(PRIM.box, M(x + Math.sin(an) * (r + 0.01), y, z + Math.cos(an) * (r + 0.01), 0, an, 0, 0.18, 1.4, 0.05));
}
function buildCastello() {
  const B = new Buckets();
  const br = B.get(MAT.brick), pr = B.get(MAT.prop);
  const wallH = 15;
  // cortine
  for (const [a0, a1] of [[-FOOT, -4.6], [4.6, FOOT]]) {
    fb(br, a0, a1, 0, D, 0, wallH, 'front left right', [0, 0, (a1 - a0) / 4, wallH / 4]);
    battlement(br, pr, a0, a1, 0, wallH);
    pr.color('#2a2522'); for (let a = a0 + 2; a < a1 - 1; a += 4.5) fb(pr, a, a + 0.25, -0.02, 0, 6, 8.2, 'front');
  }
  for (const sx of [-1, 1]) torrione(pr, sx * 12.9, -0.9, 3.3, 19);
  // torre del Filarete: primo ordine con il portale, l'orologio e la nicchia con il santo
  fb(br, -4.6, 4.6, -1.3, 7, 0, 25.6, 'front left right', [0, 0, 9.2 / 4, 25.6 / 4]);
  pr.color('#d8ccb6'); for (const sx of [-1, 1]) for (let y = 0.4; y < 24; y += 1.6) fb(pr, sx > 0 ? 4.1 : -4.7, sx > 0 ? 4.7 : -4.1, -1.38, -1.2, y, y + 0.8, 'front left right top bottom');
  battlement(br, pr, -4.9, 4.9, -1.3, 25.6);
  pr.color('#2b2420'); pr.add(new THREE.ShapeGeometry(archShape(3.6, 7.2), 10), M(0, 0, 1.33));
  pr.color('#e8dcc6'); pr.add(new THREE.ShapeGeometry(archShape(4.6, 8.0), 10), M(0, 0, 1.32));
  pr.color('#efe6d4'); fb(pr, -1.9, 1.9, -1.55, -1.3, 9.0, 14.6, 'front top bottom left right');
  pr.color('#b9ab94'); pr.add(new THREE.ShapeGeometry(archShape(1.5, 3.6), 8), M(0, 9.9, 1.56));
  statue(pr, 0, -1.75, 10.1, 1.6, '#f4efe4');
  // orologio a sole: quadrante blu, raggi dorati, lancette
  const oz = 1.36;
  pr.color('#2c4f8c'); pr.add(PRIM.cyl, M(0, 19.6, oz, Math.PI / 2, 0, 0, 1.3, 0.06, 1.3));
  pr.color('#d8a93c'); pr.add(PRIM.torus, M(0, 19.6, oz + 0.04, 0, 0, 0, 1.33, 1.33, 1.2));
  for (let i = 0; i < 16; i++) { const an = (i / 16) * Math.PI * 2; pr.add(PRIM.box, M(Math.cos(an) * 1.75, 19.6 + Math.sin(an) * 1.75, oz - 0.02, 0, 0, an, i % 2 ? 0.5 : 0.8, 0.13, 0.05)); }
  pr.add(PRIM.cyl, M(0, 19.6, oz + 0.05, Math.PI / 2, 0, 0, 0.32, 0.05, 0.32));
  pr.add(PRIM.box, M(0, 20.0, oz + 0.1, 0, 0, 0, 0.09, 0.85, 0.04)); pr.add(PRIM.box, M(0.3, 19.6, oz + 0.12, 0, 0, 0, 0.6, 0.09, 0.04));
  // secondo ordine con le bifore e il suo coronamento
  fb(br, -3.4, 3.4, -0.6, 6, 26.5, 33.4, 'front left right', [0, 0, 6.8 / 4, 6.9 / 4]);
  for (const a of [-1.8, 0, 1.8]) {
    pr.color('#e8dcc6'); pr.add(new THREE.ShapeGeometry(archShape(1.25, 3.5), 8), M(a, 28.9, 0.62));
    pr.color('#2e2a28'); pr.add(new THREE.ShapeGeometry(archShape(0.9, 3.2), 8), M(a, 29.0, 0.63));
  }
  battlement(br, pr, -3.6, 3.6, -0.6, 33.4, 0.45);
  // lanterna di pietra con la cupola di piombo
  const L = duomoLathes();
  pr.color('#e3d8c3'); pr.add(L.oct, M(0, 36.4, -2.6, 0, Math.PI / 8, 0, 2.2, 4.2, 2.2));
  for (let k = 0; k < 8; k++) {
    const an = (k / 8) * Math.PI * 2, rr = 2.2 * Math.cos(Math.PI / 8) + 0.02;
    pr.color('#2e2a28'); pr.add(new THREE.ShapeGeometry(archShape(0.8, 2.2), 6), new THREE.Matrix4().makeRotationY(Math.PI / 2 - an).setPosition(Math.cos(an) * rr, 35.3, -2.6 + Math.sin(an) * rr));
  }
  pr.color('#efe6d4'); pr.add(L.oct, M(0, 38.6, -2.6, 0, Math.PI / 8, 0, 2.45, 0.35, 2.45));
  pr.color('#7f8c8c'); pr.add(PRIM.hemi, M(0, 38.75, -2.6, 0, 0, 0, 2.3, 1.9, 2.3));
  pr.color('#e3d8c3'); pr.add(PRIM.cylLo, M(0, 41.0, -2.6, 0, 0, 0, 0.45, 0.9, 0.45));
  pr.color('#d8a93c'); pr.add(PRIM.sphLo, M(0, 41.65, -2.6, 0, 0, 0, 0.28)); pr.add(PRIM.cone, M(0, 42.5, -2.6, 0, 0, 0, 0.12, 1.4, 0.12));
  const parts = [];
  for (const [mat, bb] of B.m) if (!bb.empty) parts.push([bb.build(), mat]);
  return { parts };
}
export function castello(B, F) {
  if (!CASTELLO) CASTELLO = buildCastello();
  B.place(CASTELLO.parts, fMat(F, 0, 0, 0));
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
  const dF = { ox: 0, oz: 66, ux: -1, uz: 0, ix: 0, iz: 1 };
  duomo(B, dF); sagrato(B, dF);
}
