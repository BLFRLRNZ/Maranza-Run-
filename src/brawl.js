import * as THREE from 'three';
import { GeoBuilder, M, PRIM, capsule, capsuleMid } from './geo.js';
import { MAT } from './materials.js';
import { rand } from './util.js';

// La nuvola di botte da cartone animato: quando i maranza ti prendono spariscono tutti in un polverone
// da cui spuntano pugni, calci con le TN e stelline. Poi la nuvola si dirada e resti steso a terra.
export const FIGHT = 2.6, CLEAR = 0.45;
const backOut = (x) => { const c = 1.9; return 1 + (c + 1) * (x - 1) ** 3 + c * (x - 1) ** 2; };
const part = (fn) => { const g = new GeoBuilder({ colors: true }); fn(g); return g.build(); };
let GEO = null;
function geos() {
  if (GEO) return GEO;
  const puff = part((g) => { g.color('#f7f4ee'); g.add(PRIM.ico, null, (x, y) => 0.78 + 0.27 * (y * 0.5 + 0.5)); });
  const sh = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 0.45 : 1;
    if (i) sh.lineTo(Math.cos(a) * r, Math.sin(a) * r); else sh.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  sh.closePath();
  const sg = new THREE.ExtrudeGeometry(sh, { depth: 0.22, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.08, bevelSegments: 2 });
  sg.translate(0, 0, -0.11);
  const star = part((g) => { g.color('#ffd21f'); g.add(sg); });
  const skin = '#c98d64';
  // braccio col pugno (spunta lungo +y)
  const fist = (sleeve, stripe) => part((g) => {
    g.color(sleeve); g.add(capsule(0.072, 0.34), M(0, 0.17, 0));
    g.color(stripe); g.add(capsule(0.013, 0.32), M(0.07, 0.17, 0));
    g.color(skin); g.add(PRIM.sph, M(0, 0.5, 0, 0, 0, 0, 0.105, 0.11, 0.1)); g.add(PRIM.sphLo, M(0.075, 0.46, -0.055, 0, 0, 0.6, 0.036, 0.05, 0.036));
  });
  // gamba con la TN: la suola guarda verso fuori
  const kick = (pants, stripe, sole) => part((g) => {
    g.color(pants); g.add(capsule(0.082, 0.32), M(0, 0.16, 0));
    g.color(stripe); g.add(capsule(0.013, 0.3), M(0.08, 0.16, 0));
    g.color('#f4f4f4'); g.add(PRIM.sph, M(0, 0.48, -0.06, 0, 0, 0, 0.09, 0.08, 0.18));
    g.color(sole); g.add(capsuleMid(0.092, 0.2), M(0, 0.555, -0.06, Math.PI / 2, 0, 0, 1, 1, 0.32));
  });
  GEO = {
    puff, star,
    limbs: [fist('#1d1d1f', '#ffffff'), kick('#1d1d1f', '#ffffff', '#ffd21f'), fist('#c62f2f', '#ffffff'), kick('#ececec', '#1d1d1f', '#d8261c'), fist('#ececec', '#1d1d1f'), kick('#c62f2f', '#ffffff', '#111111'), fist('#2b4f87', '#ffffff')],
  };
  return GEO;
}
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0), _v = new THREE.Vector3();
const NP = 16, ND = 8;

export class Brawl {
  constructor(scene) {
    const G = geos();
    this.state = 'idle';
    this.group = new THREE.Group(); this.group.visible = false; scene.add(this.group);
    this.cloud = new THREE.Group(); this.group.add(this.cloud);
    this.puffs = new THREE.InstancedMesh(G.puff, MAT.char, NP); this.puffs.frustumCulled = false; this.cloud.add(this.puffs);
    this.dust = new THREE.InstancedMesh(G.puff, MAT.char, ND); this.dust.frustumCulled = false; this.group.add(this.dust);
    this.limbs = G.limbs.map((g) => { const m = new THREE.Mesh(g, MAT.char); m.visible = false; this.cloud.add(m); return { m, t: 0, dur: 0.25, wait: 0, dir: new THREE.Vector3() }; });
    this.stars = [];
    for (let i = 0; i < 5; i++) { const m = new THREE.Mesh(G.star, MAT.char); this.group.add(m); this.stars.push(m); }
    // sbuffi disposti su un ellissoide (spirale aurea) più qualcuno al centro
    this.pd = [];
    for (let i = 0; i < NP; i++) {
      const inner = i >= NP - 3;
      const y = 1 - (2 * (i + 0.5)) / (NP - 3), r = Math.sqrt(Math.max(0, 1 - y * y)), ph = i * 2.39996;
      const p = inner ? new THREE.Vector3(rand(-0.3, 0.3), 0.95 + rand(-0.2, 0.2), rand(-0.2, 0.2)) : new THREE.Vector3(Math.cos(ph) * r * 0.98, 0.98 + y * 0.6, Math.sin(ph) * r * 0.82);
      this.pd.push({ p, s: inner ? 0.62 : rand(0.4, 0.56), w: rand(7, 11), f: rand(0, 6.3) });
    }
    this.dd = Array.from({ length: ND }, () => ({ t: rand(0, 0.6), dur: 0.6, a: 0, v: 0 }));
  }
  get active() { return this.state !== 'idle'; }
  start(x, z, yaw, y = 0) {
    this.group.position.set(x, y, z); this.group.rotation.y = yaw;
    this.group.visible = true; this.cloud.visible = true; this.dust.visible = true;
    this.state = 'fight'; this.t = 0;
    this.limbs.forEach((L, i) => { L.wait = 0.12 + i * 0.07; L.m.visible = false; });
    for (const s of this.stars) s.visible = true;
  }
  stop() { this.state = 'idle'; this.group.visible = false; }
  // head: posizione (mondo) della testa del giocatore, per le stelline dopo la rissa
  update(dt, T, head) {
    if (this.state === 'idle') return null;
    this.t += dt;
    const t = this.t;
    let ev = null;
    if (this.state === 'fight' || this.state === 'clear') {
      const fight = this.state === 'fight';
      const k = fight ? 0 : Math.min(1, (t - FIGHT) / CLEAR);
      const pop = backOut(Math.min(1, t / 0.22));
      this.cloud.position.set(Math.sin(t * 23) * 0.07, Math.abs(Math.sin(t * 7.5)) * 0.1, Math.cos(t * 19) * 0.06);
      this.cloud.rotation.y = Math.sin(t * 2.1) * 0.25;
      this.cloud.scale.setScalar(pop * (1 + Math.sin(t * 31) * 0.04) * (1 + k * 0.5));
      for (let i = 0; i < NP; i++) {
        const d = this.pd[i];
        _p.copy(d.p); _p.x += Math.sin(T * 5 + d.f) * 0.05; _p.y += Math.cos(T * 6 + d.f) * 0.05;
        _s.setScalar(d.s * (1 + 0.15 * Math.sin(T * d.w + d.f)) * (1 - k));
        this.puffs.setMatrixAt(i, _m.compose(_p, _q.identity(), _s));
      }
      this.puffs.instanceMatrix.needsUpdate = true;
      // pugni e calci che spuntano dalla nuvola
      for (const L of this.limbs) {
        if (!fight) { L.m.visible = false; continue; }
        if (L.wait > 0) {
          L.wait -= dt; L.m.visible = false;
          if (L.wait <= 0) {
            const a = rand(0, Math.PI * 2), e = rand(-0.55, 0.75);
            L.dir.set(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)).normalize();
            L.t = 0; L.dur = rand(0.2, 0.3); L.spin = rand(0, Math.PI * 2); ev = 'hit';
          }
          continue;
        }
        L.t += dt;
        const u = L.t / L.dur;
        if (u >= 1) { L.m.visible = false; L.wait = rand(0.04, 0.3); continue; }
        const ext = Math.sin(Math.PI * Math.min(1, u * 1.25));
        L.m.visible = true;
        L.m.position.set(0, 0.98, 0).addScaledVector(L.dir, 0.45 + 0.55 * ext);
        L.m.quaternion.setFromUnitVectors(_up, L.dir).multiply(_q.setFromAxisAngle(_up, L.spin));
        L.m.scale.setScalar(0.55 + 0.55 * ext);
      }
      // stelline che girano sopra la nuvola
      this.stars.forEach((m, i) => {
        const a = T * 3.2 + (i * Math.PI * 2) / 5;
        m.position.set(Math.cos(a) * 1.0, 2.05 + Math.sin(T * 5 + i) * 0.12, Math.sin(a) * 0.75);
        m.rotation.set(0, -a + T * 4, Math.sin(T * 3 + i) * 0.4);
        m.scale.setScalar(0.14 * (1 - k));
      });
      // polvere che schizza via rasoterra
      for (let i = 0; i < ND; i++) {
        const d = this.dd[i];
        d.t += dt;
        if (d.t > d.dur) { d.t = 0; d.dur = rand(0.35, 0.6); d.a = rand(0, Math.PI * 2); d.v = rand(1.6, 2.8); }
        const u = d.t / d.dur, r = 0.7 + d.v * u;
        _p.set(Math.cos(d.a) * r, 0.12 + u * 0.25, Math.sin(d.a) * r);
        _s.setScalar((fight ? 0.22 : 0.22 * (1 - k)) * (1 - u) + 0.001);
        this.dust.setMatrixAt(i, _m.compose(_p, _q.identity(), _s));
      }
      this.dust.instanceMatrix.needsUpdate = true;
      if (fight && t >= FIGHT) { this.state = 'clear'; ev = 'clear'; }
      if (!fight && k >= 1) { this.cloud.visible = false; this.dust.visible = false; this.state = 'after'; ev = 'cleared'; }
    } else if (this.state === 'after' && head) {
      // stelline che girano sopra la testa del malcapitato
      this.group.worldToLocal(_v.copy(head));
      this.stars.forEach((m, i) => {
        const a = T * 4 + (i * Math.PI * 2) / 5;
        m.position.set(_v.x + Math.cos(a) * 0.34, _v.y + 0.3 + Math.sin(T * 6 + i) * 0.04, _v.z + Math.sin(a) * 0.34);
        m.rotation.set(0, -a, 0);
        m.scale.setScalar(0.07);
      });
    }
    return ev;
  }
}
