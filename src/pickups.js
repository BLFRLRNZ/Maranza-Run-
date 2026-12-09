import * as THREE from 'three';
import { MAT, bend } from './materials.js';
import { M, PRIM } from './geo.js';
import { SIGN, signUV } from './textures.js';
import { FWD } from './config.js';
import { Buckets } from './city.js';

// Monete con un'unica InstancedMesh
const CAP = 900;
export class Coins {
  constructor(scene) {
    this.popped = [];
    // moneta con bordo rialzato e spigoli morbidi (profilo al tornio)
    const prof = [[0, -0.03], [0.21, -0.03], [0.25, -0.055], [0.315, -0.048], [0.346, 0], [0.315, 0.048], [0.25, 0.055], [0.21, 0.03], [0, 0.03]];
    const geo = new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 20);
    geo.rotateX(Math.PI / 2);
    this.mesh = new THREE.InstancedMesh(geo, MAT.coin, CAP);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.zero = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < CAP; i++) this.mesh.setMatrixAt(i, this.zero);
    this.mesh.count = 0;
    this.free = [];
    for (let i = CAP - 1; i >= 0; i--) this.free.push(i);
    this.list = [];
    this.dead = 0;
    scene.add(this.mesh);
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._p = new THREE.Vector3(); this._s = new THREE.Vector3(1, 1, 1); this._sk = new THREE.Vector3(); this._y = new THREE.Vector3(0, 1, 0);
  }
  add(seg, s, x, y) {
    if (!this.free.length) return;
    const slot = this.free.pop();
    const f = FWD[seg.dir], r = FWD[(seg.dir + 1) & 3];
    const c = { seg, s, x, y, slot, wx: seg.ox + f[0] * s + r[0] * x, wz: seg.oz + f[1] * s + r[1] * x, wy: y + (seg.baseY || 0), state: 0, ph: (s * 0.37) % 6.28 };
    this.list.push(c);
    seg.coins.push(c);
  }
  kill(c) {
    if (c.slot >= 0) { this.mesh.setMatrixAt(c.slot, this.zero); this.free.push(c.slot); c.slot = -1; }
    c.state = 2; this.dead++;
  }
  releaseSeg(seg) { for (const c of seg.coins) if (c.state !== 2) this.kill(c); seg.coins.length = 0; }
  clear() { for (const c of this.list) if (c.state !== 2) this.kill(c); this.list = []; this.dead = 0; this.mesh.count = 0; this.mesh.instanceMatrix.needsUpdate = true; }
  // restituisce il numero di monete raccolte in questo fotogramma
  // cam: posizione della telecamera; le monete che le passano proprio davanti (nel giro al rallentatore) si rimpiccioliscono
  update(t, dt, pl, magnet, cam = null) {
    let got = 0;
    const px = pl.wx, pz = pl.wz, py = (pl.gy || 0) + pl.y + 0.9;
    for (const c of this.list) {
      if (c.state === 2) continue;
      if (c.state === 0) {
        if (c.seg === pl.seg && Math.abs(c.s - pl.s) < 0.95 && Math.abs(c.x - pl.x) < 0.95 && Math.abs(c.y - (pl.y + (pl.sliding ? 0.45 : 0.9))) < 1.05) { this.popped.push(c.wx, c.wy, c.wz); this.kill(c); got++; continue; }
        if (magnet) {
          const dx = c.wx - px, dz = c.wz - pz;
          if (dx * dx + dz * dz < 81) c.state = 1;
        }
      }
      if (c.state === 1) {
        const k = 1 - Math.exp(-dt * 12);
        c.wx += (px - c.wx) * k; c.wz += (pz - c.wz) * k; c.wy += (py - c.wy) * k;
        const dx = c.wx - px, dz = c.wz - pz, dy = c.wy - py;
        if (dx * dx + dz * dz + dy * dy < 0.5) { this.popped.push(c.wx, c.wy, c.wz); this.kill(c); got++; continue; }
      }
      this._q.setFromAxisAngle(this._y, t * 3.2 + c.ph);
      this._p.set(c.wx, c.wy + Math.sin(t * 2.5 + c.ph) * 0.06, c.wz);
      let sc = this._s;
      if (cam) {
        const d = this._p.distanceTo(cam);
        if (d < 1.6) { const k = Math.min(1, Math.max(0, (d - 0.6) / 1.0)); sc = this._sk.copy(this._s).multiplyScalar(Math.max(1e-3, k * k * (3 - 2 * k))); }
      }
      this._m.compose(this._p, this._q, sc);
      this.mesh.setMatrixAt(c.slot, this._m);
    }
    // si disegnano solo le istanze fino all'ultima occupata
    let top = -1;
    for (const c of this.list) if (c.state !== 2 && c.slot > top) top = c.slot;
    this.mesh.count = top + 1;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.dead > 200) { this.list = this.list.filter((c) => c.state !== 2); this.dead = 0; }
    return got;
  }
}

// Bonus: monopattino (turbo), panettone (scudo), abbonamento (calamita)
export const POWER = {
  turbo: { label: 'TURBO MONOPATTINO', dur: 6, color: '#19c3b0' },
  scudo: { label: 'SCUDO PANETTONE', dur: 22, color: '#f2b23a' },
  magnete: { label: 'ABBONAMENTO CALAMITA', dur: 10, color: '#e23b4a' },
  virale: { label: 'VIRALE ×2', dur: 8, color: '#ff4fa0' },
};
// Potenziamenti da comprare con le monete: ogni livello allunga la durata del bonus
export const UPGRADES = [
  { key: 'turbo', name: 'Turbo monopattino', icon: '🛴', step: 1.2 },
  { key: 'scudo', name: 'Scudo panettone', icon: '🛡️', step: 5 },
  { key: 'magnete', name: 'Abbonamento calamita', icon: '🧲', step: 2.5 },
  { key: 'virale', name: 'Virale ×2', icon: '📱', step: 2 },
];
export const UP_MAX = 5;
export const UP_PRICES = [300, 750, 1500, 3000, 6000];
export function powerDur(key, up) {
  const u = UPGRADES.find((x) => x.key === key);
  return POWER[key].dur + (u ? u.step * Math.min(UP_MAX, (up && up[key]) || 0) : 0);
}
const PARTS = {};
function parts(type) {
  if (PARTS[type]) return PARTS[type];
  const B = new Buckets();
  const p = B.get(MAT.prop);
  if (type === 'turbo') {
    p.color('#19c3b0'); p.add(PRIM.box, M(0, 0.0, 0, 0, 0, 0, 0.18, 0.06, 0.8));
    p.color('#222222'); for (const z of [-0.36, 0.36]) p.add(PRIM.cyl, M(0, -0.05, z, 0, 0, Math.PI / 2, 0.09, 0.06, 0.09));
    p.color('#3a3a3a'); p.add(PRIM.cyl, M(0, 0.45, -0.36, 0.12, 0, 0, 0.025, 0.9, 0.025));
    p.color('#19c3b0'); p.add(PRIM.box, M(0, 0.9, -0.42, 0, 0, 0, 0.5, 0.06, 0.06));
  } else if (type === 'scudo') {
    p.color('#c98a3c'); p.add(PRIM.cyl, M(0, 0, 0, 0, 0, 0, 0.34, 0.34, 0.34));
    p.color('#dba356'); p.add(PRIM.hemi, M(0, 0.17, 0, 0, 0, 0, 0.36, 0.3, 0.36));
    p.color('#3b2416'); for (let k = 0; k < 9; k++) { const a = k * 2.4; p.add(PRIM.sphLo, M(Math.cos(a) * 0.22, 0.28 + (k % 3) * 0.03, Math.sin(a) * 0.22, 0, 0, 0, 0.035)); }
    p.color('#f3f0ea'); p.add(PRIM.cyl, M(0, -0.06, 0, 0, 0, 0, 0.355, 0.22, 0.355));
    p.color('#3b6fb6'); p.add(PRIM.cyl, M(0, -0.06, 0, 0, 0, 0, 0.36, 0.04, 0.36));
  } else {
    const s = B.get(MAT.signs);
    const uv = signUV(SIGN.CARD);
    s.quad([-0.42, -0.13, 0.021], [0.42, -0.13, 0.021], [0.42, 0.13, 0.021], [-0.42, 0.13, 0.021], [0, 0, 1], uv);
    s.quad([0.42, -0.13, -0.021], [-0.42, -0.13, -0.021], [-0.42, 0.13, -0.021], [0.42, 0.13, -0.021], [0, 0, -1], uv);
    p.color('#ffffff'); p.box(-0.43, -0.14, -0.02, 0.43, 0.14, 0.02, 'px nx py ny');
  }
  PARTS[type] = [];
  for (const [mat, b] of B.m) if (!b.empty) PARTS[type].push([b.build(), mat]);
  return PARTS[type];
}
export function makePowerMesh(type) {
  const g = new THREE.Group();
  const item = new THREE.Group();
  for (const [geo, mat] of parts(type)) item.add(new THREE.Mesh(geo, mat));
  if (type === 'magnete') item.scale.setScalar(1.6);
  g.add(item);
  const sp = new THREE.Sprite(bend(MAT.glowSprite.clone()));
  sp.material.color.set(POWER[type].color);
  sp.scale.set(1.9, 1.9, 1.9); sp.position.y = 0.1;
  g.add(sp);
  g.userData.item = item;
  return g;
}
