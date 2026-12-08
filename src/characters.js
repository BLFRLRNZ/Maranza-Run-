import * as THREE from 'three';
import { GeoBuilder, M, PRIM, capsule } from './geo.js';
import { MAT } from './materials.js';
import { pick, randInt, chance } from './util.js';

// Personaggi costruiti con forme semplici e colori per vertice
const SKIN = ['#f3cfae', '#e5b083', '#c98c5a', '#9a6238', '#6e4226', '#f6dcc4'];
const GEO = new Map();
let SHADOW_GEO = null;

function part(fn) { const g = new GeoBuilder({ colors: true }); fn(g); return g.build(); }

function buildGeos(sp) {
  const skin = SKIN[sp.skin ?? 0];
  const top = sp.top, sleeve = sp.sleeve ?? top, pants = sp.pants;
  const bulk = sp.coat ? 1.25 : 1;
  const G = {};
  G.torso = part((g) => {
    g.color(top); g.add(capsule(0.16, 0.24), M(0, 0.3, 0, 0, 0, 0, 1.15 * bulk, 1, 0.72 * bulk));
    if (sp.coat) g.add(capsule(0.17, 0.18), M(0, 0.02, 0, 0, 0, 0, 1.3, 1, 1.0));
    g.color(pants); g.add(PRIM.sph, M(0, 0.03, 0, 0, 0, 0, 0.165, 0.1, 0.125));
    g.color(skin); g.add(PRIM.cyl, M(0, 0.62, 0, 0, 0, 0, 0.05, 0.14, 0.05));
    if (sp.zip) { g.color(sp.zip); g.add(PRIM.box, M(0, 0.3, -0.117 * bulk, 0, 0, 0, 0.014, 0.44, 0.01)); }
    if (sp.stripeTop) { g.color(sp.stripeTop); for (const sx of [-1, 1]) g.add(PRIM.box, M(sx * 0.182 * bulk, 0.32, 0, 0, 0, 0, 0.012, 0.4, 0.05)); }
    if (sp.vest) { g.color(sp.vest); for (const yy of [0.22, 0.36]) g.add(PRIM.box, M(0, yy, 0, 0, 0, 0, 0.37, 0.028, 0.235)); }
    if (sp.shirt) { g.color(sp.shirt); g.add(PRIM.box, M(0, 0.47, -0.113, 0.12, 0, 0, 0.1, 0.17, 0.012)); }
    if (sp.tie) { g.color(sp.tie); g.add(PRIM.box, M(0, 0.37, -0.122, 0.1, 0, 0, 0.036, 0.27, 0.012)); }
    if (sp.borsello) {
      g.color(sp.borsello);
      g.add(PRIM.box, M(0, 0.33, -0.124, 0, 0, 0.72, 0.026, 0.62, 0.014));
      g.add(PRIM.box, M(0, 0.33, 0.124, 0, 0, -0.72, 0.026, 0.62, 0.014));
      g.add(PRIM.box, M(-0.125, 0.13, -0.13, 0, 0, 0, 0.17, 0.13, 0.06));
      g.color('#c4c4c4'); g.add(PRIM.box, M(-0.125, 0.165, -0.162, 0, 0, 0, 0.13, 0.012, 0.006));
    }
    if (sp.chain) { g.color('#e8c14a'); g.add(PRIM.torus, M(0, 0.53, -0.055, 1.2, 0, 0, 0.085, 0.085, 0.085)); }
    if (sp.backpack === 'cube') {
      g.color(sp.bpColor); g.add(PRIM.box, M(0, 0.37, 0.29, 0, 0, 0, 0.44, 0.44, 0.38));
      g.color('#262626'); for (const sx of [-1, 1]) g.add(PRIM.box, M(sx * 0.11, 0.36, 0, 0, 0, 0, 0.035, 0.46, 0.25));
    }
    if (sp.backpack === 'bag') {
      g.color(sp.bpColor); g.add(capsule(0.13, 0.16), M(0, 0.32, 0.17, 0, 0, 0, 1.15, 1, 0.75));
      g.color('#262626'); for (const sx of [-1, 1]) g.add(PRIM.box, M(sx * 0.1, 0.38, 0, 0, 0, 0, 0.03, 0.4, 0.25));
    }
    if (sp.pearls) {
      g.color('#f6f2ea');
      for (let k = 0; k < 11; k++) { const a = -1.25 + k * 0.25; g.add(PRIM.sphLo, M(Math.sin(a) * 0.105, 0.53 - (1.25 - Math.abs(a)) * 0.035, -Math.cos(a) * 0.085, 0, 0, 0, 0.019)); }
    }
    if (sp.hood) { g.color(top); g.add(PRIM.sph, M(0, 0.55, 0.09, 0, 0, 0, 0.16, 0.08, 0.11)); }
  });
  G.head = part((g) => {
    g.color(skin); g.add(PRIM.sph, M(0, 0, 0, 0, 0, 0, 0.12, 0.132, 0.125));
    g.add(PRIM.sphLo, M(0, -0.02, -0.123, 0, 0, 0, 0.022, 0.028, 0.022));
    for (const sx of [-1, 1]) g.add(PRIM.sphLo, M(sx * 0.12, 0, 0, 0, 0, 0, 0.022, 0.036, 0.022));
    g.color('#161616'); for (const sx of [-1, 1]) g.add(PRIM.sphLo, M(sx * 0.043, 0.018, -0.11, 0, 0, 0, 0.016, 0.021, 0.01));
    if (sp.brows) { g.color('#1a1410'); for (const sx of [-1, 1]) g.add(PRIM.box, M(sx * 0.045, 0.052, -0.115, 0, 0, sx * -0.38, 0.05, 0.013, 0.01)); }
    g.color('#9c4a42'); g.add(PRIM.box, M(0, -0.07, -0.112, 0, 0, 0, 0.042, 0.009, 0.006));
    const hs = sp.hairStyle ?? 'short';
    g.color(sp.hair ?? '#2a1c12');
    if (hs !== 'none') {
      if (hs === 'fade') g.add(PRIM.hemi, M(0, 0.012, 0.006, 0, 0, 0, 0.125, 0.12, 0.129));
      else g.add(PRIM.hemi, M(0, 0.0, 0.008, 0, 0, 0, 0.129, 0.142, 0.133));
      if (hs === 'bun') g.add(PRIM.sph, M(0, 0.15, 0.035, 0, 0, 0, 0.075));
      if (hs === 'long') g.add(capsule(0.1, 0.16), M(0, -0.08, 0.06, 0, 0, 0, 1.25, 1, 0.6));
      if (hs === 'slick') g.add(PRIM.box, M(0, 0.07, 0.02, 0, 0, 0, 0.235, 0.09, 0.225));
      if (hs === 'puff') g.add(PRIM.sph, M(0, 0.06, 0.02, 0, 0, 0, 0.158, 0.13, 0.158));
    }
    if (sp.cap) {
      g.color(sp.cap); g.add(PRIM.hemi, M(0, 0.03, 0, 0, 0, 0, 0.137, 0.115, 0.139));
      g.add(PRIM.box, M(0, 0.04, sp.capBack ? 0.165 : -0.165, 0, 0, 0, 0.2, 0.016, 0.13));
    }
    if (sp.glasses === 'sun') { g.color('#0f0f10'); g.add(PRIM.box, M(0, 0.022, -0.118, 0, 0, 0, 0.215, 0.05, 0.022)); }
    if (sp.glasses === 'thin') {
      g.color('#1a1a1a'); g.add(PRIM.box, M(0, 0.042, -0.121, 0, 0, 0, 0.2, 0.012, 0.012));
      g.color('#7d8a94'); for (const sx of [-1, 1]) g.add(PRIM.box, M(sx * 0.045, 0.018, -0.121, 0, 0, 0, 0.062, 0.046, 0.006));
    }
  });
  const armU = (side) => part((g) => {
    g.color(sleeve); g.add(capsule(0.056, 0.19), M(0, -0.13, 0, 0, 0, 0, bulk, 1, bulk));
    if (sp.stripeTop) { g.color(sp.stripeTop); g.add(PRIM.box, M(side * 0.057 * bulk, -0.13, 0, 0, 0, 0, 0.01, 0.26, 0.03)); }
  });
  const armF = (side) => part((g) => {
    g.color(sp.sleeve2 ?? sleeve); g.add(capsule(0.049, 0.17), M(0, -0.12, 0, 0, 0, 0, bulk * 0.95, 1, bulk * 0.95));
    if (sp.stripeTop) { g.color(sp.stripeTop); g.add(PRIM.box, M(side * 0.05 * bulk, -0.12, 0, 0, 0, 0, 0.01, 0.22, 0.03)); }
    g.color(skin); g.add(PRIM.sph, M(0, -0.27, 0, 0, 0, 0, 0.05, 0.056, 0.045));
    if (side > 0 && sp.phone) { g.color('#141414'); g.add(PRIM.box, M(0, -0.31, -0.045, 0, 0, 0, 0.075, 0.15, 0.012)); }
    if (side > 0 && sp.briefcase) {
      g.color(sp.briefcase); g.add(PRIM.box, M(0, -0.47, 0, 0, 0, 0, 0.1, 0.3, 0.42));
      g.color('#d8b25a'); g.add(PRIM.box, M(0, -0.33, 0, 0, 0, 0, 0.11, 0.03, 0.12));
    }
    if (side < 0 && sp.handbag) {
      g.color(sp.handbag); g.add(PRIM.box, M(0, -0.14, 0.02, 0, 0, 0, 0.1, 0.18, 0.26));
      g.color('#d8b25a'); g.add(PRIM.box, M(0, -0.04, 0.02, 0, 0, 0, 0.105, 0.02, 0.1));
    }
  });
  const thigh = (side) => part((g) => {
    const t = sp.coat ? 0.85 : 1;
    g.color(pants); g.add(capsule(0.083, 0.28), M(0, -0.21, 0, 0, 0, 0, t, 1, t));
    if (sp.stripePants) { g.color(sp.stripePants); g.add(PRIM.box, M(side * 0.084, -0.21, 0, 0, 0, 0, 0.01, 0.4, 0.03)); }
  });
  const shin = (side) => part((g) => {
    const t = sp.thinLegs ? 0.75 : 1;
    g.color(sp.legs ?? pants); g.add(capsule(0.068, 0.3), M(0, -0.2, 0, 0, 0, 0, t, 1, t));
    if (sp.stripePants) { g.color(sp.stripePants); g.add(PRIM.box, M(side * 0.069, -0.2, 0, 0, 0, 0, 0.01, 0.36, 0.03)); }
    if (sp.heels) {
      g.color(sp.shoes); g.add(PRIM.box, M(0, -0.44, -0.06, 0.18, 0, 0, 0.085, 0.06, 0.2));
      g.add(PRIM.box, M(0, -0.465, 0.045, 0, 0, 0, 0.03, 0.08, 0.03));
    } else {
      const ch = !!sp.chunky;
      g.color(sp.sole ?? '#222'); g.add(PRIM.box, M(0, -0.475, -0.04, 0, 0, 0, ch ? 0.15 : 0.13, 0.05, ch ? 0.31 : 0.28));
      g.color(sp.shoes ?? '#eee'); g.add(PRIM.box, M(0, -0.425, -0.035, 0, 0, 0, ch ? 0.14 : 0.12, ch ? 0.08 : 0.07, ch ? 0.28 : 0.25));
      if (sp.shoeAccent) {
        g.color(sp.shoeAccent);
        for (const k of [0, 1]) g.add(PRIM.box, M(side * 0.071, -0.43 + k * 0.022, -0.04, 0, 0, 0, 0.006, 0.009, 0.2 - k * 0.04));
        g.add(PRIM.box, M(0, -0.41, 0.1, 0, 0, 0, 0.1, 0.03, 0.03));
      }
    }
  });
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
  const mk = (geo) => new THREE.Mesh(geo, MAT.char);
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
  { id: 'studente', name: 'Lo Studente', price: 500, desc: 'Felpa, zaino e una tesi da finire.',
    spec: { skin: 0, hair: '#5b3a22', hairStyle: 'puff', top: '#33457a', pants: '#cbb78c', shoes: '#ffffff', sole: '#d4d4d4', backpack: 'bag', bpColor: '#3a7d5c', glasses: 'thin', hood: true } },
  { id: 'bauscia', name: 'Il Bauscia', price: 1500, desc: 'Giacca, cravatta e ventiquattrore.',
    spec: { skin: 5, hair: '#1e1a17', hairStyle: 'slick', top: '#1f2638', shirt: '#ffffff', tie: '#c0262d', pants: '#1f2638', shoes: '#1a1410', sole: '#0d0d0d', glasses: 'sun', briefcase: '#6b4524' } },
  { id: 'sciura', name: 'La Sciura', price: 3000, desc: 'Pelliccia, perle e zero paura.',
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
// gruppi limitati di varianti per non creare geometrie all'infinito
export const POOL = { maranza: [], tiktok: [], travel: [] };
export function initPools() {
  for (let i = 0; i < 7; i++) POOL.maranza.push(newMaranza());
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
      g.color('#4b4f57'); g.add(PRIM.box, M(0, 0.17, 0.17, -0.2, 0, 0, 0.08, 0.015, 0.12));
      g.color('#d27a7f'); for (const sx of [-1, 1]) g.add(PRIM.cylLo, M(sx * 0.03, 0.045, 0, 0, 0, 0, 0.008, 0.09, 0.008));
    }),
    wingL: part((g) => { g.color('#7d838d'); g.add(PRIM.box, M(-0.1, 0, 0.02, 0, 0, 0, 0.2, 0.014, 0.15)); g.color('#3e424a'); g.add(PRIM.box, M(-0.17, 0, 0.05, 0, 0, 0, 0.07, 0.016, 0.1)); }),
    wingR: part((g) => { g.color('#7d838d'); g.add(PRIM.box, M(0.1, 0, 0.02, 0, 0, 0, 0.2, 0.014, 0.15)); g.color('#3e424a'); g.add(PRIM.box, M(0.17, 0, 0.05, 0, 0, 0, 0.07, 0.016, 0.1)); }),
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
export function makePhone() {
  if (!PHONE) PHONE = part((g) => { g.color('#141414'); g.add(PRIM.box, M(0, -0.31, -0.045, 0, 0, 0, 0.075, 0.15, 0.012)); g.color('#7fd3ff'); g.add(PRIM.box, M(0, -0.31, -0.052, 0, 0, 0, 0.062, 0.13, 0.004)); });
  return new THREE.Mesh(PHONE, MAT.char);
}
