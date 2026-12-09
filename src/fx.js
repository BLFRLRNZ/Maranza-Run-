import * as THREE from 'three';
import { GeoBuilder, PRIM } from './geo.js';
import { MAT, shadowize } from './materials.js';
import { rand } from './util.js';

// Effetti in corsa: sbuffi di polvere (atterraggi, scivolate, cambi corsia, inciampi), scintille delle
// monete, scia luminosa del monopattino e righe di velocità.
// Polvere e scintille ereditano parte della velocità del giocatore: così restano vicino ai piedi
// invece di sfrecciare contro la telecamera.
const ND = 80, NS = 96, NL = 30, NT = 48;
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _e = new THREE.Euler(), _c = new THREE.Color();
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);

// righe di velocità: tratti sottili che partono dal punto di fuga e schizzano verso i bordi.
// Vivono nello spazio della telecamera (figli della camera), disegnati sopra a tutto.
class SpeedLines {
  constructor(camera) {
    this.cam = camera;
    const g = new THREE.BufferGeometry();
    this.pos = new Float32Array(NL * 12); this.col = new Float32Array(NL * 16);
    const idx = [];
    for (let i = 0; i < NL; i++) { const b = i * 4; idx.push(b, b + 1, b + 2, b + 2, b + 1, b + 3); }
    g.setIndex(idx);
    this.pa = new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage);
    this.ca = new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', this.pa); g.setAttribute('color', this.ca);
    this.mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false, side: THREE.DoubleSide }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 1000; this.mesh.visible = false;
    camera.add(this.mesh);
    this.s = Array.from({ length: NL }, () => this.spawn({}, true));
    this.k = 0; this.vx = 0; this.vy = 0.2;
  }
  spawn(s, first = false) {
    s.a = rand(0, Math.PI * 2); s.t = first ? Math.random() : 0; s.life = rand(0.2, 0.34); s.len = rand(0.24, 0.5); s.w = rand(2.8, 5); s.b = rand(0.55, 1);
    return s;
  }
  // target: intensità 0..1; (vx, vy): punto di fuga in NDC; W, H: misure dello schermo in pixel
  update(dt, target, vx, vy, W, H, r, g, b) {
    this.k += (target - this.k) * (1 - Math.exp(-dt * (target > this.k ? 4 : 7)));
    if (this.k < 0.01) { this.mesh.visible = false; return; }
    this.mesh.visible = true;
    const kv = 1 - Math.exp(-dt * 6);
    this.vx += (vx - this.vx) * kv; this.vy += (vy - this.vy) * kv;
    const th = Math.tan(THREE.MathUtils.degToRad(this.cam.fov) / 2), sx = th * this.cam.aspect, sy = th;
    const P = this.pos, C = this.col;
    for (let i = 0; i < NL; i++) {
      const s = this.s[i];
      s.t += dt / s.life;
      if (s.t >= 1) this.spawn(s);
      const ca = Math.cos(s.a), sa = Math.sin(s.a);
      const r1 = 0.5 + s.t * 1.0, r0 = r1 - s.len;
      // perpendicolare calcolata in pixel e riportata in NDC: spessore costante sullo schermo
      let qx = ca * W, qy = sa * H; const ql = Math.hypot(qx, qy) || 1; qx /= ql; qy /= ql;
      const nx = -qy * s.w / W, ny = qx * s.w / H;
      const ix = this.vx + ca * r0, iy = this.vy + sa * r0, ox = this.vx + ca * r1, oy = this.vy + sa * r1;
      const o = i * 12;
      P[o] = (ix - nx * 0.2) * sx; P[o + 1] = (iy - ny * 0.2) * sy; P[o + 2] = -1;
      P[o + 3] = (ix + nx * 0.2) * sx; P[o + 4] = (iy + ny * 0.2) * sy; P[o + 5] = -1;
      P[o + 6] = (ox - nx) * sx; P[o + 7] = (oy - ny) * sy; P[o + 8] = -1;
      P[o + 9] = (ox + nx) * sx; P[o + 10] = (oy + ny) * sy; P[o + 11] = -1;
      const A = this.k * 0.72 * s.b * Math.sin(Math.PI * s.t), c = i * 16;
      for (let v = 0; v < 4; v++) { C[c + v * 4] = r; C[c + v * 4 + 1] = g; C[c + v * 4 + 2] = b; C[c + v * 4 + 3] = v < 2 ? 0 : A; }
    }
    this.pa.needsUpdate = true; this.ca.needsUpdate = true;
  }
}

// scia del monopattino: un nastro luminoso steso sulla strada che segue il percorso (anche in curva)
class Trail {
  constructor(scene) {
    const g = new THREE.BufferGeometry();
    this.pos = new Float32Array(NT * 6); this.col = new Float32Array(NT * 8);
    const idx = [];
    for (let i = 0; i < NT - 1; i++) { const b = i * 2; idx.push(b, b + 1, b + 2, b + 2, b + 1, b + 3); }
    g.setIndex(idx);
    this.pa = new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage);
    this.ca = new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', this.pa); g.setAttribute('color', this.ca);
    this.mesh = new THREE.Mesh(g, MAT.trail);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 4; this.mesh.visible = false;
    scene.add(this.mesh);
    this.pts = []; // { x, y, z, t } dal più vecchio al più recente
  }
  push(x, y, z, t) {
    const last = this.pts[this.pts.length - 1];
    if (last && (x - last.x) ** 2 + (z - last.z) ** 2 < 0.0025) { last.t = t; return; }
    this.pts.push({ x, y, z, t });
    if (this.pts.length > NT) this.pts.shift();
  }
  update(t, maxAge = 0.24, width = 0.3) {
    while (this.pts.length && t - this.pts[0].t > maxAge) this.pts.shift();
    const n = this.pts.length;
    if (n < 2) { this.mesh.visible = false; return; }
    this.mesh.visible = true;
    const P = this.pos, C = this.col;
    for (let i = 0; i < n; i++) {
      const a = this.pts[Math.max(0, i - 1)], b = this.pts[Math.min(n - 1, i + 1)], p = this.pts[i];
      let dx = b.x - a.x, dz = b.z - a.z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
      const u = Math.min(1, (t - p.t) / maxAge), w = width * (0.35 + 0.65 * (1 - u)) * 0.5;
      const o = i * 6;
      P[o] = p.x - dz * w; P[o + 1] = p.y; P[o + 2] = p.z + dx * w;
      P[o + 3] = p.x + dz * w; P[o + 4] = p.y; P[o + 5] = p.z - dx * w;
      const A = (1 - u) * (1 - u) * 0.7, c = i * 8;
      C[c] = C[c + 4] = 0.15; C[c + 1] = C[c + 5] = 1; C[c + 2] = C[c + 6] = 0.86; C[c + 3] = C[c + 7] = A;
    }
    this.mesh.geometry.setDrawRange(0, (n - 1) * 6);
    this.pa.needsUpdate = true; this.ca.needsUpdate = true;
  }
  clear() { this.pts.length = 0; this.mesh.visible = false; }
}

// monete che volano da te alla mano del maranza col coltello (la rapina): archi che finiscono nel suo pugno
const _tg = new THREE.Vector3();
class CoinFly {
  constructor(scene) {
    const g = new THREE.CylinderGeometry(0.13, 0.13, 0.03, 16); g.rotateX(Math.PI / 2);
    this.pool = [];
    for (let i = 0; i < 18; i++) { const m = new THREE.Mesh(g, MAT.coin); m.visible = false; m.frustumCulled = false; scene.add(m); this.pool.push({ m, on: false }); }
    this.target = null;
  }
  start(from, target, n) {
    this.target = target;
    this.pool.forEach((c, i) => {
      c.on = i < n; c.m.visible = false;
      if (!c.on) return;
      c.t = -i * 0.035; c.dur = 0.4 + rand(0, 0.14);
      c.p0 = (c.p0 || new THREE.Vector3()).set(from.x + rand(-0.25, 0.25), from.y + rand(0, 0.5), from.z + rand(-0.25, 0.25));
      c.lift = rand(0.7, 1.6); c.spin = rand(0, 6);
    });
  }
  update(dt, arrive) {
    if (!this.target) return;
    this.target.getWorldPosition(_tg);
    let live = 0;
    for (const c of this.pool) {
      if (!c.on) continue;
      live++; c.t += dt;
      if (c.t < 0) continue;
      const u = Math.min(1, c.t / c.dur), e = u * u * (3 - 2 * u);
      c.m.position.lerpVectors(c.p0, _tg, e); c.m.position.y += Math.sin(Math.PI * u) * c.lift;
      c.m.rotation.set(c.spin + c.t * 14, c.t * 9, 0); c.m.visible = true;
      if (u >= 1) { c.on = false; c.m.visible = false; arrive(c.m.position); }
    }
    if (!live) this.target = null;
  }
  clear() { for (const c of this.pool) { c.on = false; c.m.visible = false; } this.target = null; }
}

export class FX {
  constructor(scene, camera) {
    const gd = new GeoBuilder({ colors: true }); gd.color('#ffffff'); gd.add(PRIM.ico0, null, (x, y) => 0.82 + 0.22 * (y * 0.5 + 0.5));
    this.dust = new THREE.InstancedMesh(gd.build(), MAT.prop, ND);
    const gs = new GeoBuilder({ colors: true }); gs.color('#ffffff'); gs.add(new THREE.OctahedronGeometry(1, 0));
    this.spark = new THREE.InstancedMesh(gs.build(), MAT.glow, NS);
    for (const im of [this.dust, this.spark]) {
      im.frustumCulled = false; im.visible = false;
      for (let i = 0; i < im.count; i++) { im.setMatrixAt(i, ZERO); im.setColorAt(i, _c.set('#ffffff')); }
      scene.add(im);
    }
    shadowize(this.dust); this.dust.castShadow = false;
    this.pd = Array.from({ length: ND }, () => ({ t: 1, life: 0 }));
    this.ps = Array.from({ length: NS }, () => ({ t: 1, life: 0 }));
    this.id = 0; this.is = 0; this.nd = 0; this.ns = 0;
    this.cx = 0; this.cz = 0;
    this.lines = new SpeedLines(camera);
    this.trail = new Trail(scene);
    this.coins = new CoinFly(scene);
  }
  // velocità del giocatore: le particelle nuove ne ereditano una parte
  carry(vx, vz) { this.cx = vx; this.cz = vz; }
  // nuvoletta di polvere: n sbuffi intorno a (x, y, z) che si gonfiano, rallentano e si sgonfiano
  puff(x, y, z, n = 5, spread = 0.5, size = 0.16, col = '#e8e1d2', up = 0.6, carry = 0.85) {
    for (let k = 0; k < n; k++) {
      const p = this.pd[this.id], i = this.id; this.id = (this.id + 1) % ND;
      const a = rand(0, Math.PI * 2), v = rand(0.6, 1.4) * spread * 2.2, kc = carry * rand(0.85, 1.05);
      Object.assign(p, { x: x + Math.cos(a) * spread * 0.35, y: y + rand(0, 0.1), z: z + Math.sin(a) * spread * 0.35, vx: Math.cos(a) * v, vy: rand(0.3, 1) * up, vz: Math.sin(a) * v, cx: this.cx * kc, cz: this.cz * kc, t: 0, life: rand(0.3, 0.5), s: size * rand(0.75, 1.25) });
      this.dust.setColorAt(i, _c.set(col));
    }
    this.dust.instanceColor.needsUpdate = true;
    this.nd = ND; this.dust.visible = true;
  }
  // scintille: piccoli diamanti che schizzano via ruotando
  sparks(x, y, z, n = 6, col = '#ffe066', speed = 3, size = 0.09, carry = 0.95) {
    for (let k = 0; k < n; k++) {
      const p = this.ps[this.is], i = this.is; this.is = (this.is + 1) % NS;
      const a = rand(0, Math.PI * 2), e = rand(0.2, 1.2), v = speed * rand(0.6, 1.2);
      Object.assign(p, { x, y, z, vx: Math.cos(a) * Math.cos(e) * v, vy: Math.sin(e) * v, vz: Math.sin(a) * Math.cos(e) * v, cx: this.cx * carry, cz: this.cz * carry, t: 0, life: rand(0.3, 0.5), s: size * rand(0.7, 1.3), r: rand(0, 6) });
      this.spark.setColorAt(i, _c.set(k % 3 === 0 ? '#ffffff' : col));
    }
    this.spark.instanceColor.needsUpdate = true;
    this.ns = NS; this.spark.visible = true;
  }
  update(dt, t) {
    if (this.nd) {
      let live = 0;
      const kd = Math.exp(-dt * 4), kc = Math.exp(-dt * 1.6), ky = Math.exp(-dt * 2);
      for (let i = 0; i < ND; i++) {
        const p = this.pd[i];
        if (p.t >= p.life) { if (p.life) { this.dust.setMatrixAt(i, ZERO); p.life = 0; } continue; }
        live++;
        p.t += dt;
        const u = Math.min(1, p.t / p.life);
        p.x += (p.vx + p.cx) * dt; p.y += p.vy * dt; p.z += (p.vz + p.cz) * dt;
        p.vx *= kd; p.vz *= kd; p.vy *= ky; p.cx *= kc; p.cz *= kc;
        const sc = p.s * (0.5 + 1.0 * Math.sqrt(u)) * (u > 0.55 ? 1 - (u - 0.55) / 0.45 : 1);
        this.dust.setMatrixAt(i, _m.compose(_p.set(p.x, p.y, p.z), _q.identity(), _s.set(sc, sc * 0.8, sc)));
      }
      this.dust.instanceMatrix.needsUpdate = true;
      if (!live) { this.nd = 0; this.dust.visible = false; }
    }
    if (this.ns) {
      let live = 0;
      const kc = Math.exp(-dt * 0.8);
      for (let i = 0; i < NS; i++) {
        const p = this.ps[i];
        if (p.t >= p.life) { if (p.life) { this.spark.setMatrixAt(i, ZERO); p.life = 0; } continue; }
        live++;
        p.t += dt;
        const u = Math.min(1, p.t / p.life);
        p.x += (p.vx + p.cx) * dt; p.y += p.vy * dt; p.z += (p.vz + p.cz) * dt; p.vy -= 9 * dt; p.cx *= kc; p.cz *= kc;
        const sc = p.s * (1 - u);
        _q.setFromEuler(_e.set(p.r + p.t * 9, p.r * 2 + p.t * 7, 0));
        this.spark.setMatrixAt(i, _m.compose(_p.set(p.x, p.y, p.z), _q, _s.set(sc, sc * 1.6, sc)));
      }
      this.spark.instanceMatrix.needsUpdate = true;
      if (!live) { this.ns = 0; this.spark.visible = false; }
    }
    this.trail.update(t);
    this.coins.update(dt, (p) => this.sparks(p.x, p.y, p.z, 2, '#ffe066', 2));
  }
  clear() {
    for (const p of this.pd) p.t = p.life = 1;
    for (const p of this.ps) p.t = p.life = 1;
    for (let i = 0; i < ND; i++) this.dust.setMatrixAt(i, ZERO);
    for (let i = 0; i < NS; i++) this.spark.setMatrixAt(i, ZERO);
    this.dust.instanceMatrix.needsUpdate = this.spark.instanceMatrix.needsUpdate = true;
    this.dust.visible = this.spark.visible = false; this.nd = this.ns = 0;
    this.trail.clear();
    this.coins.clear();
  }
}
