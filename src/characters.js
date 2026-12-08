import * as THREE from 'three';
import { GeoBuilder, M, PRIM, capsule, capsuleMid, capsuleLo, limb, lathe, headGeo, faceZ } from './geo.js';
import { MAT } from './materials.js';
import { pick, randInt, chance } from './util.js';

// Personaggi costruiti con forme semplici e colori per vertice
const SKIN = ['#f3cfae', '#e5b083', '#c98c5a', '#9a6238', '#6e4226', '#f6dcc4', '#a8714a'];
const GEO = new Map();
let SHADOW_GEO = null;

function part(fn, fix = null) { const g = new GeoBuilder({ colors: true }); g.uvFix = fix; fn(g); return g.build(); }
// mimetica dei soldati: la stoffa usa la texture mimetica (MAT.charCamo); tutto il resto punta all'angolo bianco
// della texture, così pelle, anfibi e basco tengono i loro colori. Le UV della stoffa stanno sotto quell'angolo.
const CAMO_WHITE = [0.06, 0.95];
const CLOTH = new Map();
function clothGeo(geo) {
  let c = CLOTH.get(geo);
  if (!c) { c = geo.clone(); const uv = c.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) * 0.8); CLOTH.set(geo, c); }
  return c;
}

const _uq = new THREE.Quaternion(), _uy = new THREE.Vector3(0, 1, 0), _ud = new THREE.Vector3();
// bastoncino morbido tra due punti (cuciture, cinghie, righe della tuta)
function rod(g, a, b, r, sx = 1, sz = 1) {
  _ud.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const len = _ud.length(); _ud.normalize();
  _uq.setFromUnitVectors(_uy, _ud);
  const m = new THREE.Matrix4().compose(new THREE.Vector3((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), _uq, new THREE.Vector3(sx, 1, sz));
  g.add(capsuleLo(r, Math.max(0.002, Math.round(len * 1000) / 1000)), m);
}
// profilo del busto: [raggio, y]
const TORSO = [[0, 0.02], [0.13, 0.04], [0.15, 0.1], [0.152, 0.2], [0.168, 0.3], [0.182, 0.4], [0.186, 0.46], [0.172, 0.52], [0.14, 0.575], [0.095, 0.605], [0.055, 0.622], [0, 0.628]];
function torsoR(y) {
  for (let i = 1; i < TORSO.length; i++) {
    const [r0, y0] = TORSO[i - 1], [r1, y1] = TORSO[i];
    if (y <= y1) { const t = (y - y0) / Math.max(1e-6, y1 - y0); return r0 + (r1 - r0) * Math.max(0, Math.min(1, t)); }
  }
  return 0;
}
const SX = 1.18, SZ = 0.74;
function buildGeos(sp) {
  const camo = !!sp.camo, fix = camo ? CAMO_WHITE : null;
  // stoffa: con la mimetica usa le UV vere (schiacciate sotto l'angolo bianco), altrimenti come sempre
  const C = (g, geo, m) => { if (!camo) { g.add(geo, m); return; } g.uvFix = null; g.add(clothGeo(geo), m); g.uvFix = fix; };
  const skin = SKIN[sp.skin ?? 0];
  const top = sp.top, sleeve = sp.sleeve ?? top, pants = sp.pants;
  const bulk = sp.coat ? 1.22 : 1;
  const zF = (y, k = 0.006) => SZ * bulk * torsoR(y) + k;
  const xS = (y, k = 0.006) => SX * bulk * torsoR(y) + k;
  // punto sulla superficie del busto (davanti o dietro) a una data x
  const onFront = (x, y, back = false) => { const xs = xS(y, 0), t = Math.min(0.97, Math.abs(x) / Math.max(0.01, xs)); const z = zF(y, 0) * Math.sqrt(1 - t * t) + 0.012; return [x, y, back ? z : -z]; };
  const G = {};
  G.torso = part((g) => {
    g.color(top);
    C(g, lathe(TORSO, 20), M(0, 0, 0, 0, 0, 0, SX * bulk, 1, SZ * bulk));
    if (sp.coat) g.add(lathe([[0, -0.36], [0.235, -0.35], [0.215, -0.2], [0.2, -0.05], [0.19, 0.1], [0, 0.12]], 26), M(0, 0, 0, 0, 0, 0, 1.15, 1, 0.92));
    g.color(pants);
    C(g, lathe([[0, -0.11], [0.12, -0.105], [0.172, -0.06], [0.186, 0.01], [0.172, 0.09], [0, 0.1]], 20), M(0, 0, 0, 0, 0, 0, 1.07, 1, 0.8));
    g.color(skin); g.add(PRIM.cyl, M(0, 0.64, 0.005, 0, 0, 0, 0.052, 0.12, 0.05));
    if (sp.zip) { g.color(sp.zip); const ys = [0.06, 0.16, 0.26, 0.36, 0.46, 0.55]; for (let i = 1; i < ys.length; i++) rod(g, onFront(0, ys[i - 1]), onFront(0, ys[i]), 0.006, 1, 0.6); }
    if (sp.stripeTop) {
      g.color(sp.stripeTop);
      const ys = [0.08, 0.2, 0.32, 0.44, 0.53];
      for (const sx of [-1, 1]) for (let i = 1; i < ys.length; i++) rod(g, [sx * xS(ys[i - 1], 0.004), ys[i - 1], 0], [sx * xS(ys[i], 0.004), ys[i], 0], 0.01, 0.5, 2.2);
    }
    if (sp.vest) {
      g.color(sp.vest);
      for (const yy of [0.22, 0.36]) g.add(PRIM.torus, M(0, yy, 0, Math.PI / 2, 0, 0, xS(yy, 0.004), zF(yy, 0.004), 0.16));
    }
    if (sp.shirt) { g.color(sp.shirt); g.add(PRIM.sph, M(0, 0.5, -zF(0.5, -0.004), 0.3, 0, 0, 0.055, 0.075, 0.012)); }
    if (sp.tie) { g.color(sp.tie); rod(g, onFront(0, 0.55), onFront(0, 0.42), 0.016, 1, 0.45); rod(g, onFront(0, 0.42), onFront(0, 0.27), 0.022, 1, 0.4); }
    if (sp.borsello) {
      g.color(sp.borsello);
      const pts = [[0.15, 0.56], [0.08, 0.45], [0, 0.35], [-0.07, 0.25], [-0.12, 0.16]].map(([x, y]) => onFront(x, y));
      for (let i = 1; i < pts.length; i++) rod(g, pts[i - 1], pts[i], 0.012, 1.6, 0.6);
      const bk = [[0.15, 0.56], [0.06, 0.42], [-0.05, 0.28], [-0.13, 0.18]].map(([x, y]) => onFront(x, y, true));
      for (let i = 1; i < bk.length; i++) rod(g, bk[i - 1], bk[i], 0.012, 1.6, 0.6);
      const bp = onFront(-0.12, 0.12);
      g.add(PRIM.rbox, M(bp[0], bp[1], bp[2] - 0.025, 0, 0.15, 0, 0.18, 0.13, 0.065));
      g.color('#c4c4c4'); rod(g, [bp[0] - 0.06, bp[1] + 0.03, bp[2] - 0.06], [bp[0] + 0.06, bp[1] + 0.03, bp[2] - 0.055], 0.004);
    }
    if (sp.chain) { g.color('#f0c23a'); g.add(PRIM.torus, M(0, 0.6, 0.0, 1.15, 0, 0, 0.13, 0.13, 0.11)); }
    if (sp.backpack === 'cube') {
      g.color(sp.bpColor); g.add(PRIM.rbox, M(0, 0.37, 0.29, 0, 0, 0, 0.44, 0.44, 0.38));
      g.color('#262626'); for (const sx of [-1, 1]) { rod(g, [sx * 0.1, 0.25, -zF(0.25)], [sx * 0.1, 0.55, -zF(0.55)], 0.016, 1.5, 0.6); rod(g, [sx * 0.1, 0.55, -zF(0.55)], [sx * 0.1, 0.6, 0.1], 0.016, 1.5, 0.6); }
    }
    if (sp.backpack === 'bag') {
      g.color(sp.bpColor); g.add(capsule(0.13, 0.16), M(0, 0.32, 0.17, 0, 0, 0, 1.15, 1, 0.75));
      g.color('#262626'); for (const sx of [-1, 1]) { rod(g, [sx * 0.1, 0.22, -zF(0.22)], [sx * 0.1, 0.55, -zF(0.55)], 0.014, 1.5, 0.6); rod(g, [sx * 0.1, 0.55, -zF(0.55)], [sx * 0.1, 0.6, 0.08], 0.014, 1.5, 0.6); }
    }
    if (sp.pearls) {
      g.color('#f6f2ea');
      for (let k = 0; k < 13; k++) { const a = -1.3 + k * 0.217; g.add(PRIM.sphLo, M(Math.sin(a) * 0.1, 0.545 - (1.3 - Math.abs(a)) * 0.03, -Math.cos(a) * 0.082, 0, 0, 0, 0.017)); }
    }
    if (sp.hood) { g.color(top); g.add(PRIM.sph, M(0, 0.56, 0.095, 0.3, 0, 0, 0.16, 0.075, 0.1)); }
    if (sp.pockets) {
      g.color(sp.pocket ?? top);
      for (const sx of [-1, 1]) { const q = onFront(sx * 0.075, 0.42); g.add(PRIM.rbox, M(q[0], q[1], q[2] + 0.004, 0, 0, 0, 0.075, 0.075, 0.022)); g.add(PRIM.rbox, M(q[0], q[1] + 0.035, q[2] - 0.006, 0, 0, 0, 0.08, 0.022, 0.024)); }
    }
    if (sp.belt) {
      g.color(sp.belt); g.add(PRIM.torus, M(0, 0.072, 0, Math.PI / 2, 0, 0, 0.192, 0.146, 0.3));
      g.color('#b9a35a'); g.add(PRIM.rbox, M(0, 0.072, -0.152, 0, 0, 0, 0.055, 0.04, 0.014));
    }
  }, fix);
  G.head = part((g) => {
    g.color(skin);
    g.add(headGeo());
    g.add(PRIM.sphLo, M(0, -0.03, faceZ(0, -0.03) + 0.005, 0.2, 0, 0, 0.019, 0.019, 0.018));
    for (const sx of [-1, 1]) g.add(PRIM.sphXs, M(sx * 0.117, -0.008, 0.008, 0, 0, 0, 0.018, 0.034, 0.026));
    // occhi grandi da cartone
    g.color('#ffffff'); for (const sx of [-1, 1]) g.add(PRIM.sph, M(sx * 0.044, 0.014, -0.1, 0, sx * 0.3, 0, 0.031, 0.036, 0.02));
    g.color('#2a1a10'); for (const sx of [-1, 1]) g.add(PRIM.sphXs, M(sx * 0.042, 0.008, -0.116, 0, sx * 0.3, 0, 0.018, 0.022, 0.008));
    g.color('#ffffff'); for (const sx of [-1, 1]) g.add(PRIM.sphXs, M(sx * 0.042 + 0.007, 0.016, -0.1225, 0, 0, 0, 0.0055));
    g.color(sp.brows ? '#17110c' : (sp.hair ?? '#2a1c12'));
    for (const sx of [-1, 1]) {
      const B = (x, y) => [sx * x, y, faceZ(x, y) - 0.002];
      if (sp.brows) { rod(g, B(0.019, 0.045), B(0.045, 0.054), 0.0085, 1, 0.6); rod(g, B(0.045, 0.054), B(0.068, 0.061), 0.0085, 1, 0.6); }
      else { rod(g, B(0.022, 0.053), B(0.046, 0.059), 0.0065, 1, 0.6); rod(g, B(0.046, 0.059), B(0.068, 0.054), 0.0065, 1, 0.6); }
    }
    g.color('#6b2a22');
    const mouth = sp.brows ? [[-0.024, -0.081], [0, -0.082], [0.02, -0.078], [0.031, -0.071]] : [[-0.027, -0.071], [-0.014, -0.08], [0, -0.083], [0.014, -0.08], [0.027, -0.071]];
    const Mp = ([x, y]) => [x, y, faceZ(x, y) + 0.0025];
    for (let i = 1; i < mouth.length; i++) rod(g, Mp(mouth[i - 1]), Mp(mouth[i]), 0.0055, 1, 0.7);
    const hs = sp.hairStyle ?? 'short';
    g.color(sp.hair ?? '#2a1c12');
    if (hs !== 'none') {
      if (hs === 'fade') g.add(PRIM.cap, M(0, 0.014, 0.006, 0.5, 0, 0, 0.124, 0.138, 0.131));
      else if (hs === 'ricci') {
        // lati e nuca rasati (velo scuro aderente) con la riga fatta col rasoio
        g.color(sp.fade ?? '#3b2c22'); g.add(PRIM.cap, M(0, 0.014, 0.006, 0.5, 0, 0, 0.1255, 0.139, 0.132));
        g.color(skin); for (const sx of [-1, 1]) rod(g, [sx * 0.125, 0.03, 0.014], [sx * 0.117, 0.047, 0.068], 0.0042);
        // sopra: un ciuffo di riccioli
        g.color(sp.hair ?? '#17100b'); g.add(PRIM.sph, M(0, 0.088, -0.004, 0, 0, 0, 0.1, 0.062, 0.106));
        const N = 26;
        for (let i = 0; i < N; i++) {
          const th = Math.acos(1 - ((i + 0.5) / N) * (1 - Math.cos(0.95))), ph = i * 2.39996;
          const dx = Math.sin(th) * Math.cos(ph), dy = Math.cos(th), dz = Math.sin(th) * Math.sin(ph);
          const r = 0.03 + 0.012 * (((i * 7919) % 10) / 10);
          g.color(i % 3 ? (sp.hair ?? '#17100b') : '#2a1c13');
          g.add(PRIM.sphLo, M(dx * 0.112, 0.017 + dy * 0.138, dz * 0.118 - 0.006, 0, ph, 0, r, r * 0.9, r * 1.05));
        }
        // qualche riccio che cade sulla fronte
        g.color(sp.hair ?? '#17100b');
        for (const [x, y] of [[-0.034, 0.083], [0.008, 0.09], [0.046, 0.079]]) g.add(PRIM.sphLo, M(x, y, faceZ(x, y) - 0.006, 0, 0, 0, 0.027));
      }
      else if (hs === 'puff') { g.add(PRIM.cap, M(0, 0.012, 0.006, 0.42, 0, 0, 0.127, 0.142, 0.133)); g.add(PRIM.sph, M(0, 0.075, 0.02, 0, 0, 0, 0.16, 0.12, 0.155)); }
      else {
        g.add(PRIM.cap, M(0, 0.012, 0.006, 0.42, 0, 0, 0.127, 0.142, 0.133));
        g.add(PRIM.sph, M(0.02, 0.098, -0.066, 0.35, 0, -0.2, 0.095, 0.036, 0.055));
      }
      if (hs === 'bun') g.add(PRIM.sph, M(0, 0.158, 0.035, 0, 0, 0, 0.074));
      if (hs === 'long') g.add(capsule(0.095, 0.17), M(0, -0.09, 0.065, 0, 0, 0, 1.25, 1, 0.55));
      if (hs === 'slick') g.add(PRIM.sph, M(0, 0.105, -0.04, 0.1, 0, 0, 0.105, 0.05, 0.09));
    }
    if (sp.cap) {
      g.color(sp.cap); g.add(PRIM.cap, M(0, 0.05, 0.004, 0.3, 0, 0, 0.133, 0.13, 0.138));
      const back = sp.capBack ? Math.PI : 0;
      const vz = sp.capBack ? 0.098 : -0.098;
      g.add(PRIM.halfDisc, M(0, 0.077, vz, sp.capBack ? -0.06 : 0.06, back, 0, 0.114, 0.013, 0.118));
      g.add(PRIM.sphXs, M(0, 0.175, 0.042, 0, 0, 0, 0.014));
    }
    if (sp.beret) {
      g.color(sp.beret);
      g.add(PRIM.sph, M(0.02, 0.122, 0.012, -0.08, 0, -0.26, 0.138, 0.052, 0.136));
      g.add(PRIM.torus, M(0, 0.08, 0.004, Math.PI / 2, 0, 0, 0.104, 0.108, 0.16));
      g.color('#d9b54b'); g.add(PRIM.sphLo, M(-0.056, 0.098, -0.112, 0.25, -0.45, 0, 0.022, 0.026, 0.008));
    }
    if (sp.glasses === 'sun') {
      g.color('#0f0f10');
      for (const sx of [-1, 1]) g.add(PRIM.sphLo, M(sx * 0.045, 0.014, -0.122, 0, sx * 0.3, 0, 0.038, 0.03, 0.012));
      rod(g, [-0.012, 0.024, -0.127], [0.012, 0.024, -0.127], 0.0045);
    }
    if (sp.glasses === 'thin') {
      g.color('#1a1a1a');
      for (const sx of [-1, 1]) g.add(PRIM.ring, M(sx * 0.044, 0.012, -0.123, 0, sx * 0.3, 0, 0.038, 0.042, 0.25));
      rod(g, [-0.008, 0.016, -0.126], [0.008, 0.016, -0.126], 0.0035);
    }
  }, fix);
  // proporzioni da cartone: testa grande
  G.head.scale(1.35, 1.35, 1.35).translate(0, 0.038, 0);
  const armU = (side) => part((g) => {
    g.color(sleeve);
    C(g, PRIM.sphLo, M(0, -0.012, 0, 0, 0, 0, 0.068 * bulk, 0.07, 0.066 * bulk));
    C(g, limb(0.062 * bulk, 0.05 * bulk, 0.27, 0.12));
    if (sp.stripeTop) { g.color(sp.stripeTop); rod(g, [side * 0.066 * bulk, -0.01, 0], [side * 0.054 * bulk, -0.27, 0], 0.009, 0.5, 2.2); }
  }, fix);
  const armF = (side) => part((g) => {
    g.color(sp.sleeve2 ?? sleeve);
    C(g, limb(0.051 * bulk, 0.04 * bulk, 0.25, 0.12));
    if (sp.stripeTop) { g.color(sp.stripeTop); rod(g, [side * 0.052 * bulk, -0.01, 0], [side * 0.042 * bulk, -0.24, 0], 0.008, 0.5, 2.2); }
    g.color(skin);
    g.add(PRIM.sphLo, M(0, -0.302, -0.004, 0, 0, 0, 0.05, 0.064, 0.037));
    g.add(PRIM.sphXs, M(-side * 0.04, -0.285, -0.026, 0, 0, side * 0.5, 0.018, 0.032, 0.018));
    if (side > 0 && sp.phone) { g.color('#141414'); g.add(PRIM.rbox, M(0, -0.31, -0.05, 0, 0, 0, 0.075, 0.15, 0.012)); }
    if (side > 0 && sp.briefcase) {
      g.color(sp.briefcase); g.add(PRIM.rbox, M(0, -0.48, 0, 0, 0, 0, 0.1, 0.3, 0.42));
      g.color('#d8b25a'); g.add(PRIM.torus, M(0, -0.32, 0, 0, Math.PI / 2, 0, 0.05, 0.035, 0.12));
    }
    if (side < 0 && sp.handbag) {
      g.color(sp.handbag); g.add(PRIM.rbox, M(0, -0.15, 0.02, 0, 0, 0, 0.1, 0.18, 0.26));
      g.color('#d8b25a'); g.add(PRIM.torus, M(0, -0.04, 0.02, 0, Math.PI / 2, 0, 0.07, 0.05, 0.12));
    }
  }, fix);
  const thigh = (side) => part((g) => {
    const t = sp.coat ? 0.88 : 1;
    g.color(pants); C(g, limb(0.092 * t, 0.068 * t, 0.42, 0.1));
    if (sp.stripePants) { g.color(sp.stripePants); rod(g, [side * 0.094 * t, -0.02, 0], [side * 0.072 * t, -0.42, 0], 0.009, 0.5, 2.2); }
  }, fix);
  const shin = (side) => part((g) => {
    const t = sp.thinLegs ? 0.75 : 1;
    g.color(sp.legs ?? pants); C(g, limb(0.068 * t, 0.048 * t, 0.37, 0.2));
    if (sp.boots) { g.color(sp.shoes); g.add(PRIM.cylLo, M(0, -0.33, -0.005, 0, 0, 0, 0.058, 0.13, 0.06)); g.add(PRIM.torus, M(0, -0.268, -0.005, Math.PI / 2, 0, 0, 0.058, 0.06, 0.12)); }
    if (sp.stripePants) { g.color(sp.stripePants); rod(g, [side * 0.072 * t, -0.01, 0], [side * 0.052 * t, -0.36, 0], 0.008, 0.5, 2.2); }
    if (sp.heels) {
      g.color(sp.shoes);
      g.add(PRIM.sph, M(0, -0.445, -0.05, 0.28, 0, 0, 0.044, 0.04, 0.105));
      g.add(PRIM.cylLo, M(0, -0.462, 0.045, 0, 0, 0, 0.012, 0.075, 0.012));
    } else {
      const ch = !!sp.chunky, w = ch ? 0.08 : 0.07;
      g.color(sp.shoes ?? '#eee');
      g.add(PRIM.sph, M(0, -0.43, -0.048, 0, 0, 0, w, 0.058, 0.152));
      g.add(PRIM.sphLo, M(0, -0.4, 0.03, 0, 0, 0, w * 0.92, 0.055, 0.08));
      g.add(PRIM.sphLo, M(0, -0.392, -0.02, 0, 0, 0, w * 0.7, 0.04, 0.07));
      g.color(sp.sole ?? '#222');
      // suola a "pillola": arrotondata in punta e sul tallone, come l'impronta della scarpa
      g.add(capsuleMid(w + 0.003, 0.17), M(0, -0.48, -0.05, Math.PI / 2, 0, 0, 1, 1, ch ? 0.33 : 0.27));
      if (sp.shoeAccent) {
        g.color(sp.shoeAccent);
        for (const k of [0, 1]) {
          const y = -0.44 + k * 0.024;
          rod(g, [side * (w - 0.004), y, 0.07], [side * (w + 0.001), y - 0.004, -0.02], 0.0065);
          rod(g, [side * (w + 0.001), y - 0.004, -0.02], [side * (w - 0.01), y + 0.002, -0.11], 0.0065);
        }
        g.add(PRIM.sphXs, M(0, -0.405, 0.104, 0, 0, 0, 0.04, 0.024, 0.014));
      }
    }
  }, fix);
  G.armUL = armU(-1); G.armUR = armU(1); G.armFL = armF(-1); G.armFR = armF(1);
  G.thighL = thigh(-1); G.thighR = thigh(1); G.shinL = shin(-1); G.shinR = shin(1);
  return G;
}

export function makeShadow(size = 0.95) {
  if (!SHADOW_GEO) SHADOW_GEO = new THREE.PlaneGeometry(1, 1);
  const m = new THREE.Mesh(SHADOW_GEO, MAT.shadow);
  m.rotation.x = -Math.PI / 2;
  m.scale.set(size, size, size);
  m.renderOrder = 1;
  return m;
}

export function makeRig(sp) {
  const key = JSON.stringify(sp);
  let G = GEO.get(key);
  if (!G) { G = buildGeos(sp); GEO.set(key, G); }
  const mat = sp.camo ? MAT.charCamo : MAT.char;
  const mk = (geo) => new THREE.Mesh(geo, mat);
  const root = new THREE.Group();
  const body = new THREE.Group(); root.add(body);
  const hips = new THREE.Group(); hips.position.y = 0.92; body.add(hips);
  const torso = new THREE.Group(); hips.add(torso); torso.add(mk(G.torso));
  const head = new THREE.Group(); head.position.y = 0.76; torso.add(head); head.add(mk(G.head));
  const sw = sp.coat ? 0.25 : 0.215;
  const shL = new THREE.Group(); shL.position.set(-sw, 0.5, 0); torso.add(shL); shL.add(mk(G.armUL));
  const elL = new THREE.Group(); elL.position.y = -0.27; shL.add(elL); elL.add(mk(G.armFL));
  const shR = new THREE.Group(); shR.position.set(sw, 0.5, 0); torso.add(shR); shR.add(mk(G.armUR));
  const elR = new THREE.Group(); elR.position.y = -0.27; shR.add(elR); elR.add(mk(G.armFR));
  const hipL = new THREE.Group(); hipL.position.set(-0.095, 0, 0); hips.add(hipL); hipL.add(mk(G.thighL));
  const knL = new THREE.Group(); knL.position.y = -0.42; hipL.add(knL); knL.add(mk(G.shinL));
  const hipR = new THREE.Group(); hipR.position.set(0.095, 0, 0); hips.add(hipR); hipR.add(mk(G.thighR));
  const knR = new THREE.Group(); knR.position.y = -0.42; hipR.add(knR); knR.add(mk(G.shinR));
  return { root, body, hips, torso, head, shL, shR, elL, elR, hipL, hipR, knL, knR, spec: sp, ph: Math.random() * 6 };
}

const JOINTS = ['torso', 'head', 'shL', 'shR', 'elL', 'elR', 'hipL', 'hipR', 'knL', 'knR'];
export function resetPose(r) {
  for (const k of JOINTS) r[k].rotation.set(0, 0, 0);
  r.body.rotation.set(0, 0, 0); r.body.position.set(0, 0, 0);
  r.hips.position.set(0, 0.92, 0); r.hips.rotation.set(0, 0, 0);
}
export function poseRun(r, ph, k = 1) {
  const s = Math.sin(ph), c = Math.cos(ph);
  r.body.rotation.set(0, 0, 0); r.body.position.set(0, 0, 0);
  r.hips.rotation.set(0, 0, 0);
  r.hips.position.y = 0.9 + Math.abs(c) * 0.055 * k;
  r.hipL.rotation.set(s * 0.85 * k, 0, 0); r.hipR.rotation.set(-s * 0.85 * k, 0, 0);
  r.knL.rotation.set(-(0.25 + 1.15 * Math.max(0, c)) * k, 0, 0);
  r.knR.rotation.set(-(0.25 + 1.15 * Math.max(0, -c)) * k, 0, 0);
  r.torso.rotation.set(-0.18 * k, s * 0.14 * k, 0);
  r.head.rotation.set(0.15 * k, -s * 0.1 * k, 0);
  r.shL.rotation.set(-s * 0.8 * k, 0, -0.1); r.shR.rotation.set(s * 0.8 * k, 0, 0.1);
  r.elL.rotation.set(0.2 + 1.1 * k, 0, 0); r.elR.rotation.set(0.2 + 1.1 * k, 0, 0);
}
export function poseJump(r, up) {
  r.body.rotation.set(0, 0, 0); r.body.position.set(0, 0, 0);
  r.hips.position.y = 0.92; r.hips.rotation.set(0, 0, 0);
  r.hipL.rotation.set(1.0, 0, 0); r.knL.rotation.set(-1.45, 0, 0);
  r.hipR.rotation.set(-0.3, 0, 0); r.knR.rotation.set(-0.7, 0, 0);
  r.torso.rotation.set(-0.12, 0, 0); r.head.rotation.set(0.08, 0, 0);
  r.shL.rotation.set(up ? 2.5 : 1.7, 0, -0.35); r.shR.rotation.set(up ? -0.6 : 0.5, 0, 0.55);
  r.elL.rotation.set(0.4, 0, 0); r.elR.rotation.set(0.9, 0, 0);
}
export function poseSlide(r, t) {
  r.body.rotation.set(1.02, 0, 0); r.body.position.set(0, 0.1, 0.3);
  r.hips.position.y = 0.92; r.hips.rotation.set(0, 0, 0);
  r.hipL.rotation.set(0.6, 0, 0); r.knL.rotation.set(-0.12, 0, 0);
  r.hipR.rotation.set(0.32, 0, 0); r.knR.rotation.set(-0.55, 0, 0);
  r.torso.rotation.set(-0.38, 0, 0); r.head.rotation.set(-0.42, 0, 0);
  r.shL.rotation.set(-0.5, 0, -0.7 + Math.sin(t * 20) * 0.05); r.shR.rotation.set(0.9, 0, 0.45);
  r.elL.rotation.set(0.3, 0, 0); r.elR.rotation.set(0.6, 0, 0);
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
  r.head.rotation.set(0.35, 0.1, 0);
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
export const HEROES = [
  { id: 'rider', name: 'Il Rider', price: 0, desc: 'Consegna anche mentre scappa.',
    spec: { skin: 2, hair: '#20160f', hairStyle: 'short', top: '#e2482d', vest: '#d9dde0', zip: '#9d2a19', pants: '#272b34', shoes: '#f3f3f3', sole: '#262626', cap: '#262626', backpack: 'cube', bpColor: '#e2482d' } },
  { id: 'studente', name: 'Lo Studente', price: 2500, desc: 'Felpa, zaino e una tesi da finire.',
    spec: { skin: 0, hair: '#5b3a22', hairStyle: 'puff', top: '#33457a', pants: '#cbb78c', shoes: '#ffffff', sole: '#d4d4d4', backpack: 'bag', bpColor: '#3a7d5c', glasses: 'thin', hood: true } },
  { id: 'bauscia', name: 'Il Bauscia', price: 7500, desc: 'Giacca, cravatta e ventiquattrore.',
    spec: { skin: 5, hair: '#1e1a17', hairStyle: 'slick', top: '#1f2638', shirt: '#ffffff', tie: '#c0262d', pants: '#1f2638', shoes: '#1a1410', sole: '#0d0d0d', glasses: 'sun', briefcase: '#6b4524' } },
  { id: 'sciura', name: 'La Sciura', price: 15000, desc: 'Pelliccia, perle e zero paura.',
    spec: { skin: 5, hair: '#e6cf92', hairStyle: 'bun', top: '#7b5a3d', coat: true, pants: '#7b5a3d', legs: '#1b1b1b', thinLegs: true, heels: true, shoes: '#141414', pearls: true, glasses: 'sun', handbag: '#8e1f2d' } },
];

const TUTE = ['#17171a', '#5f636b', '#eaeaea', '#1d2843', '#9c2329', '#2c3a2e', '#3b2a4f'];
function newMaranza() {
  const t = pick(TUTE), light = t === '#eaeaea';
  const st = light ? '#17171a' : '#f2f2f2';
  return {
    skin: randInt(0, 5), hair: '#18120d', hairStyle: 'fade', top: t, zip: st, stripeTop: st, pants: t, stripePants: st,
    shoes: '#f7f7f7', sole: pick(['#17171a', '#2a62c9', '#c62828', '#8f8f8f', '#e8b923']), shoeAccent: pick(['#17171a', '#2a62c9', '#c62828']), chunky: true,
    cap: chance(0.82) ? pick(['#151515', '#f2f2f2', '#9c2329', '#1d2843']) : null, capBack: chance(0.35),
    borsello: pick(['#151515', '#262626', '#3c3226']), chain: chance(0.6), brows: true,
  };
}
// il maranza riccio: ricci sopra, lati rasati, e come intercalare "Zebbi"
function newRiccio() {
  return {
    skin: 6, hair: '#17100b', hairStyle: 'ricci', top: '#1d2238', zip: '#f2f2f2', stripeTop: '#f2f2f2', pants: '#1d2238', stripePants: '#f2f2f2',
    shoes: '#f7f7f7', sole: '#e8b923', shoeAccent: '#17171a', chunky: true, cap: null,
    borsello: '#151515', chain: true, brows: true, voice: 'zebbi',
  };
}
function newTiktoker() {
  const top = pick(['#ff5fa2', '#ffd23f', '#b28dff', '#5fe0c3', '#ff8a3d', '#ffffff']);
  return {
    skin: randInt(0, 5), hair: pick(['#f2b8d4', '#18120d', '#e6cf92', '#7b3fa0', '#c2462f']), hairStyle: pick(['long', 'bun', 'puff', 'short']),
    top, pants: pick(['#2a2f45', '#e9e4f2', '#151515', '#7aa3d6']), shoes: '#ffffff', sole: '#ffffff', phone: true,
  };
}
function newTraveller() {
  return {
    skin: randInt(0, 5), hair: pick(['#18120d', '#5b3a22', '#e6cf92', '#9a9a9a']), hairStyle: pick(['short', 'long', 'bun']),
    top: pick(['#c8b48a', '#5d6670', '#8a3b3b', '#2f4f6f']), pants: pick(['#2a2f45', '#3a3a3a', '#6b5a48']), shoes: '#3a2a20', sole: '#1a1a1a',
    coat: chance(0.4), glasses: chance(0.3) ? 'thin' : null,
  };
}
// soldati della postazione: mimetica, basco, anfibi, cinturone
function newSoldier(i) {
  return {
    skin: [1, 4, 0][i % 3], hair: '#17110c', hairStyle: 'fade', top: '#ffffff', pants: '#ffffff', pocket: '#5c673b',
    shoes: '#1d1b18', sole: '#0e0e0e', boots: true, camo: true, beret: '#161616', belt: '#2f2c23', pockets: true, brows: i === 1,
  };
}
// gruppi limitati di varianti per non creare geometrie all'infinito
export const POOL = { maranza: [], tiktok: [], travel: [], riccio: null, soldier: [] };
export function initPools() {
  for (let i = 0; i < 3; i++) POOL.soldier.push(newSoldier(i));
  for (let i = 0; i < 7; i++) POOL.maranza.push(newMaranza());
  POOL.riccio = newRiccio();
  for (let i = 0; i < 8; i++) POOL.tiktok.push(newTiktoker());
  for (let i = 0; i < 5; i++) POOL.travel.push(newTraveller());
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
export function poseWalk(r, ph, phone) {
  resetPose(r);
  const s = Math.sin(ph), c = Math.cos(ph);
  r.hips.position.y = 0.915 + Math.abs(c) * 0.018;
  r.hipL.rotation.x = s * 0.42; r.hipR.rotation.x = -s * 0.42;
  r.knL.rotation.x = -(0.06 + 0.5 * Math.max(0, c)); r.knR.rotation.x = -(0.06 + 0.5 * Math.max(0, -c));
  r.torso.rotation.set(0.03, s * 0.05, 0);
  r.shR.rotation.set(s * 0.35, 0, 0.08); r.elR.rotation.x = 0.25;
  if (phone) { r.shL.rotation.set(0.55, 0, -0.1); r.elL.rotation.x = 1.6; r.head.rotation.set(0.45, 0.12, 0); }
  else { r.shL.rotation.set(-s * 0.35, 0, -0.08); r.elL.rotation.x = 0.25; r.head.rotation.set(0.05, 0, 0); }
}
export function posePhoneIdle(r, t) {
  resetPose(r);
  r.shL.rotation.set(0.55, 0, -0.1); r.elL.rotation.x = 1.6 + Math.sin(t * 1.3) * 0.05;
  r.shR.rotation.set(0.05, 0, 0.1); r.elR.rotation.x = 0.2;
  r.head.rotation.set(0.45, 0.12, 0); r.torso.rotation.x = 0.03 + Math.sin(t * 1.7) * 0.015;
  r.hipR.rotation.z = 0.04; r.hipL.rotation.z = -0.02;
}
export function poseShowOff(r, t, foot = 0.5) {
  resetPose(r);
  r.hipL.rotation.x = foot; r.knL.rotation.x = -0.04;
  r.hipR.rotation.x = -0.08; r.knR.rotation.x = -0.12;
  r.hips.position.y = 0.9;
  r.torso.rotation.set(0.1, 0, 0);
  r.head.rotation.set(0.55, Math.sin(t * 1.1) * 0.12, 0);
  r.shL.rotation.set(0.15, 0, -0.55); r.elL.rotation.x = 1.9;
  r.shR.rotation.set(0.85 + Math.sin(t * 2.6) * 0.18, 0, 0.18); r.elR.rotation.x = 0.35;
}
export function poseAdmire(r, t) {
  resetPose(r);
  r.head.rotation.set(0.5, Math.sin(t * 0.8) * 0.1, 0);
  r.torso.rotation.x = 0.12;
  r.shL.rotation.set(0.75, 0, -0.25); r.elL.rotation.x = 2.0;
  r.shR.rotation.set(0.75, 0, 0.25); r.elR.rotation.x = 2.0;
  r.hipL.rotation.z = -0.07; r.hipR.rotation.z = 0.07;
}
export function poseShock(r, t, k = 1) {
  resetPose(r);
  r.hipL.rotation.x = 0.5 * k; r.knL.rotation.x = -0.04;
  r.hips.position.y = 0.88;
  r.torso.rotation.set(0.18, 0, 0);
  r.head.rotation.set(0.6, 0, 0);
  r.shL.rotation.set(0.5, 0, -1.15); r.shR.rotation.set(0.5, 0, 1.15);
  r.elL.rotation.x = 0.35; r.elR.rotation.x = 0.35;
}
export function poseHandsHead(r, t) {
  resetPose(r);
  r.shL.rotation.set(2.75, 0, -0.55); r.shR.rotation.set(2.75, 0, 0.55);
  r.elL.rotation.x = 2.2; r.elR.rotation.x = 2.2;
  r.head.rotation.set(0.35 + Math.sin(t * 6) * 0.05, Math.sin(t * 4) * 0.2, 0);
  r.torso.rotation.x = -0.05;
}
export function poseRage(r, t) {
  resetPose(r);
  const b = Math.abs(Math.sin(t * 9));
  r.hips.position.y = 0.92 + b * 0.04;
  r.torso.rotation.set(-0.15, Math.sin(t * 5) * 0.12, 0);
  r.head.rotation.set(-0.1, Math.sin(t * 7) * 0.15, 0);
  r.shL.rotation.set(2.5 + Math.sin(t * 14) * 0.25, 0, -0.45); r.elL.rotation.x = 1.1;
  r.shR.rotation.set(1.55, 0, 0.1); r.elR.rotation.x = 0.05;
  r.hipL.rotation.x = b * 0.25; r.knL.rotation.x = -b * 0.45;
}
export function poseOops(r, t) {
  resetPose(r);
  r.shR.rotation.set(2.6, 0, 0.75); r.elR.rotation.x = 2.3;
  r.shL.rotation.set(0.4, 0, -0.35); r.elL.rotation.x = 1.2;
  r.head.rotation.set(0.12, 0, 0.22 + Math.sin(t * 3) * 0.04);
  r.torso.rotation.set(0.05, 0, 0.06);
  r.hips.position.y = 0.9;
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
export function makePhone() {
  if (!PHONE) PHONE = part((g) => { g.color('#141414'); g.add(PRIM.rbox, M(0, -0.31, -0.045, 0, 0, 0, 0.075, 0.15, 0.012)); g.color('#7fd3ff'); g.add(PRIM.rbox, M(0, -0.31, -0.0525, 0, 0, 0, 0.062, 0.13, 0.004)); });
  return new THREE.Mesh(PHONE, MAT.char);
}
