import { shadowize } from './materials.js';
import * as THREE from 'three';
import { CHASE_FAR, CHASE_NEAR, JUMP_V, GRAVITY } from './config.js';
import { makeRig, POOL, poseAngry, posePoint, poseIdle, poseDance, makeShadow, landImpact, Blend } from './characters.js';
import { CLIP, sampleClip, applyClip, bestPhase } from './mocap.js';
const RUNS = ['run2', 'run', 'run2'];
const _cv = new Float32Array(28), _ca = new Float32Array(28), _cb = new Float32Array(28);
import { damp, pick } from './util.js';

// I maranza seguono la scia del giocatore
const OFFS = [[0, 0], [-0.45, -0.95], [-0.2, 0.95]];
// dall'altezza del salto (e se sta salendo o scendendo) al punto del salto, da 0 a 1
const AIR_T = (2 * JUMP_V) / GRAVITY;
function jumpP(j, up) {
  const d = Math.sqrt(Math.max(0, JUMP_V * JUMP_V - 2 * GRAVITY * j));
  return Math.min(1, (up ? JUMP_V - d : JUMP_V + d) / GRAVITY / AIR_T);
}
export class Chase {
  constructor(scene) {
    this.scene = scene;
    this.rigs = []; this.shadows = [];
    this.trail = [];
    this.gap = CHASE_NEAR;
    this.build();
  }
  build() {
    for (const r of this.rigs) this.scene.remove(r.root);
    for (const s of this.shadows) this.scene.remove(s);
    this.rigs = []; this.shadows = [];
    // il Capo (quello delle TN), il DJ con la cassa e il Riccio
    const specs = POOL.crew;
    this.voices = specs.map((sp) => sp.voice || null);
    for (const sp of specs) {
      const r = makeRig(sp, { ankles: true }); shadowize(r.root); this.scene.add(r.root); this.rigs.push(r);
      r.anim = new Blend(); r.jPrev = 0; r.landT = 9; r.rp = this.rigs.length * 0.31; r.jm = false;
      const sh = makeShadow(0.95); this.scene.add(sh); this.shadows.push(sh);
    }
  }
  reset() { this.trail = []; this.gap = CHASE_NEAR + 0.4; this.closing = false; this.blend = 0; this.hidden = false; }
  stage(i, x, z, yaw, y = 0) {
    const r = this.rigs[i];
    r.root.position.set(x, y, z); r.root.rotation.y = yaw; r.root.visible = true;
    this.shadows[i].position.set(x, y + 0.035, z); this.shadows[i].visible = true;
  }
  startBlend() {
    this.from = this.rigs.map((r) => r.root.position.clone());
    this.blend = 0.7;
    // la posa della scenetta scivola nella corsa
    for (const r of this.rigs) { r.anim.key = 'intro'; r.jPrev = 0; r.landT = 9; }
  }
  push(pl) {
    const last = this.trail[this.trail.length - 1];
    // y = altezza nel mondo (terreno, scale e metro comprese, più il salto)
    if (!last || pl.dist - last.d > 0.2) this.trail.push({ d: pl.dist, x: pl.wx, y: (pl.gy || 0) + Math.max(0, pl.y), j: Math.max(0, pl.y), z: pl.wz, yaw: pl.yaw });
    if (this.trail.length > 700) this.trail.splice(0, 200);
  }
  sample(d, out) {
    const tr = this.trail;
    if (!tr.length) return null;
    if (d <= tr[0].d) {
      const p = tr[0], k = p.d - d;
      out.x = p.x + Math.sin(p.yaw) * k; out.z = p.z + Math.cos(p.yaw) * k; out.y = p.y; out.j = p.j; out.yaw = p.yaw;
      return out;
    }
    let lo = 0, hi = tr.length - 1;
    if (d >= tr[hi].d) { const p = tr[hi]; out.x = p.x; out.z = p.z; out.y = p.y; out.j = p.j; out.yaw = p.yaw; return out; }
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (tr[m].d < d) lo = m; else hi = m; }
    const a = tr[lo], b = tr[hi], t = (d - a.d) / Math.max(1e-6, b.d - a.d);
    out.x = a.x + (b.x - a.x) * t; out.z = a.z + (b.z - a.z) * t; out.y = a.y + (b.y - a.y) * t; out.j = a.j + (b.j - a.j) * t;
    let dy = b.yaw - a.yaw; if (dy > Math.PI) dy -= Math.PI * 2; if (dy < -Math.PI) dy += Math.PI * 2;
    out.yaw = a.yaw + dy * t;
    return out;
  }
  // in posa davanti al Duomo, prima della partenza
  idle(pl, t) {
    const fx = -Math.sin(pl.yaw), fz = -Math.cos(pl.yaw), rx = Math.cos(pl.yaw), rz = -Math.sin(pl.yaw);
    const spots = [[-3.2, 0.2], [-4.6, -1.3], [-4.9, 1.4]];
    this.rigs.forEach((r, i) => {
      const [b, l] = spots[i];
      r.root.position.set(pl.wx + fx * b + rx * l, pl.gy || 0, pl.wz + fz * b + rz * l);
      r.root.rotation.y = pl.yaw + (i === 0 ? 0 : i === 1 ? 0.35 : -0.35);
      if (i === 0) posePoint(r, t); else if (i === 1) poseAngry(r, t + 1); else poseIdle(r, t + 2);
      this.shadows[i].position.set(r.root.position.x, r.root.position.y + 0.035, r.root.position.z);
    });
  }
  update(dt, t, pl, speed) {
    this.push(pl);
    let target = pl.threat > 0 ? CHASE_NEAR : CHASE_FAR;
    if (this.closing) target = 0.9;
    this.gap = damp(this.gap, target, this.closing ? 4 : pl.threat > 0 ? 3.2 : 0.55, dt);
    const tmp = { x: 0, y: 0, z: 0, j: 0, yaw: 0 };
    if (this.blend > 0) this.blend = Math.max(0, this.blend - dt);
    this.rigs.forEach((r, i) => {
      const p = this.sample(pl.dist - this.gap - OFFS[i][0], tmp);
      if (!p) return;
      const rx = Math.cos(p.yaw), rz = -Math.sin(p.yaw);
      const lat = OFFS[i][1] * (this.closing ? 1.3 : 1);
      r.root.position.set(p.x + rx * lat, p.y, p.z + rz * lat);
      if (this.blend > 0) { let k = 1 - this.blend / 0.7; k = k * k * (3 - 2 * k); r.root.position.lerpVectors(this.from[i], r.root.position, k); }
      r.root.rotation.y = p.yaw;
      r.root.visible = !this.hidden && (this.gap < CHASE_FAR - 1.5 || this.closing);
      // corrono e saltano con movimenti registrati; ognuno ha la sua corsa e il suo passo
      const A = r.anim, j = p.j || 0, up = j >= r.jPrev; r.jPrev = j;
      const run = RUNS[i % RUNS.length], mir = i === 2;
      if (this.closing && this.gap < 1.4) { A.go(r, 'angry', 0.25); applyClip(r, sampleClip('argue', t + i * 1.7, _cv, i === 1)); }
      else if (j > 0.05) {
        const J = CLIP.jump;
        if (A.key !== 'air') {
          const v = sampleClip(run, r.rp * CLIP[run].dur, _cv, mir), a = sampleClip('jump', J.off, _ca), b = sampleClip('jump', J.off, _cb, true);
          let da = 0, db = 0; for (let k = 6; k < 22; k++) { da += (a[k] - v[k]) ** 2; db += (b[k] - v[k]) ** 2; }
          r.jm = db < da;
        }
        A.go(r, 'air', 0.1); applyClip(r, sampleClip('jump', J.off + jumpP(j, up) * (J.land - J.off), _cv, r.jm));
      } else {
        if (A.key === 'air') { r.landT = 0; const J = CLIP.jump; r.rp = bestPhase(run, sampleClip('jump', J.land, _cv, r.jm), mir); }
        A.go(r, 'run', A.key === 'intro' ? 0.45 : A.key === 'air' ? 0.15 : 0.2);
        r.rp = (r.rp + dt * (Math.min(speed, 22) * 0.6 + 2) * (1 + 0.04 * i) / (Math.PI * 2)) % 1;
        applyClip(r, sampleClip(run, r.rp * CLIP[run].dur, _cv, mir));
      }
      A.end(r, dt);
      r.landT += dt;
      if (r.landT < 0.26 && A.key === 'run') landImpact(r, Math.min(1, r.landT / 0.035) * (1 - r.landT / 0.26) ** 2);
      this.shadows[i].position.set(r.root.position.x, (pl.gy || 0) + 0.035, r.root.position.z);
      this.shadows[i].visible = r.root.visible;
    });
  }
  // dopo le botte: in piedi intorno al giocatore steso, uno lo indica e gli altri ballano
  surround(pl, t) {
    const fx = -Math.sin(pl.yaw), fz = -Math.cos(pl.yaw), rx = Math.cos(pl.yaw), rz = -Math.sin(pl.yaw);
    const spots = [[-2.6, 0.25], [-1.45, -1.5], [-1.2, 1.55]];
    this.rigs.forEach((r, i) => {
      const [b, l] = spots[i];
      const x = pl.wx + fx * b + rx * l, z = pl.wz + fz * b + rz * l;
      r.root.position.set(x, pl.gy || 0, z);
      const cx = pl.wx - fx * 1.0, cz = pl.wz - fz * 1.0;
      r.root.rotation.y = Math.atan2(-(cx - x), -(cz - z)) + (i ? 0 : 0.25);
      r.root.visible = true;
      if (i === 0) posePoint(r, t); else poseDance(r, t + i * 0.37, i - 1);
      this.shadows[i].position.set(x, (pl.gy || 0) + 0.035, z); this.shadows[i].visible = true;
    });
  }
  headPos(out, i = 0) {
    const r = this.rigs[i];
    r.head.getWorldPosition(out); out.y += 0.35 + (r.bubbleDY || 0);
    return out;
  }
}
