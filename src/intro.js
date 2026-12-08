import { poseWalk, posePhoneIdle, poseShowOff, poseAdmire, poseShock, poseHandsHead, poseRage, poseOops, poseScared, poseAngry, makeDirt, flyPigeon, smoothRig, resetSmooth } from './characters.js';
import { lerp, clamp, lerpAngle } from './util.js';

// Scenetta iniziale: il pestone sulle TN nuove
export const HERO0 = -6.4, STOMP_S = -2.32, WALK_V = 1.5;
export const T_STOMP = (STOMP_S - HERO0) / WALK_V;
const OMEGA = (Math.PI * 1.5 + Math.PI * 4) / T_STOMP;
export const T_B = 2.15, T_C = 3.55, T_SHOUT = 4.2, T_OOPS = 5.1, T_M3 = 5.55, T_END = 6.4;
const LEAD = { x: 0.7, z: 1.85 }, M2 = { x: 1.8, z: 2.85 }, M3 = { x: 1.35, z: 1.12 };
const HERO_Z = -STOMP_S, HERO_X = 0.12;
const face = (fx, fz, tx, tz) => Math.atan2(-(tx - fx), -(tz - fz));
const ease = (x) => x * x * (3 - 2 * x);
const setPose = (c, p, l, fov) => { c.px = p[0]; c.py = p[1]; c.pz = p[2]; c.lx = l[0]; c.ly = l[1]; c.lz = l[2]; c.fov = fov; return c; };
const mixPose = (c, a, b, k) => { for (const key of ['px', 'py', 'pz', 'lx', 'ly', 'lz', 'fov']) c[key] = lerp(a[key], b[key], k); return c; };

export function menuCam(port, t, out) {
  const sw = Math.sin(t * 0.25) * 0.35;
  if (port) return setPose(out, [1.45 + sw, 2.8, -7.0], [0.5, 2.0, 8.5], 70);
  return setPose(out, [2.4 + sw, 2.0, -5.0], [0.3, 2.5, 8.0], 56);
}
function shotA(port, out) {
  if (port) return setPose(out, [1.55, 1.85, -3.4], [0.3, 1.15, 3.6], 66);
  return setPose(out, [2.0, 1.6, -3.0], [0.3, 1.2, 3.8], 52);
}
// primo piano sulla scarpa, con una lenta carrellata
function shotB(t, port, out) {
  const k = clamp((t - T_B) / (T_C - T_B), 0, 1);
  return setPose(out, [lerp(0.66, 0.52, k), lerp(0.62, 0.56, k), lerp(0.3, 0.5, k)], [0.2, 0.14, 1.95], port ? 58 : 44);
}
// campo largo sul gruppo che si arrabbia
function shotC(t, port, out) {
  const k = ease(clamp((t - T_C) / (T_END - T_C), 0, 1));
  return setPose(out, [lerp(-1.3, -1.05, k), lerp(1.6, 1.5, k), lerp(-3.2, -2.5, k)], [0.85, 1.2, 2.1], port ? 64 : 50);
}

export class Intro {
  constructor(o) {
    Object.assign(this, o);
    this.t = 0; this.active = false; this.ev = {};
    this.cam = { px: 0, py: 2, pz: -5, lx: 0, ly: 2, lz: 5, fov: 60 };
    this._a = { ...this.cam }; this._b = { ...this.cam }; this._c = { ...this.cam };
    this.startCam = { ...this.cam };
    this.shake = 0; this.hy = 0;
  }
  // da chiamare dopo aver ricostruito il mondo
  setup() {
    const r = this.chase.rigs[0];
    this.dirt = makeDirt(); this.dirt.position.set(0, -0.383, -0.05); this.dirt.visible = false;
    if (r.dirt) { this.dirt.position.set(r.dirt[0], r.dirt[1], r.dirt[2]); this.dirt.rotation.x = r.dirt[3]; }
    r.knL.add(this.dirt);
    this.player.phone(true);
    this.active = false; this.t = 0; this.ev = {};
    this.smoothReset();
    this.pose(0, 0, 0);
  }
  smoothReset() { resetSmooth(this.player.rig); for (const r of this.chase.rigs) resetSmooth(r); this.hy = 0; }
  // cam0: dove si trova la camera adesso, così la scena parte senza scatti
  start(full, cam0) {
    this.t = full ? 0 : T_B; this.active = true; this.ev = {};
    if (cam0) Object.assign(this.startCam, cam0); else menuCam(true, 0, this.startCam);
    if (!full) this.smoothReset();
  }
  skip() { if (this.active && this.t < T_END) this.t = T_END; }
  finish() {
    if (this.dirt) this.dirt.visible = true;
    const d = this.seg0 && this.seg0.decor;
    if (d && !d.flown) { d.flown = true; for (const p of d.birds) flyPigeon(p, (Math.random() - 0.5) * 2, 1.5); }
    this.player.phone(false);
  }
  idle(T, port, dt = 0) { this.pose(0, T, dt); menuCam(port, T, this.cam); }
  update(dt, T, port, fx) {
    // rallentatore intorno al pestone, che entra ed esce dolcemente
    const kin = clamp((this.t - (T_STOMP - 0.4)) / 0.3, 0, 1), kout = clamp((T_STOMP + 0.6 - this.t) / 0.35, 0, 1);
    const prev = this.t;
    this.t += dt * (1 - 0.7 * ease(Math.min(kin, kout)));
    const t = this.t;
    const hit = (k, at) => prev < at && t >= at && !this.ev[k] && (this.ev[k] = true);
    if (t < T_STOMP) { const a = Math.floor((OMEGA * prev) / Math.PI), b = Math.floor((OMEGA * t) / Math.PI); if (b > a) fx('step'); }
    if (hit('stomp', T_STOMP)) { this.dirt.visible = true; this.shake = 0.12; fx('stomp'); }
    if (hit('scratch', T_STOMP + 0.32)) fx('scratch');
    if (hit('shout', T_SHOUT)) { this.shake = 0.18; fx('shout'); const d = this.seg0 && this.seg0.decor; if (d && !d.flown) { d.flown = true; for (const p of d.birds) flyPigeon(p, (Math.random() - 0.5) * 2, 1.5); } }
    if (hit('oops', T_OOPS)) fx('oops');
    if (hit('m3', T_M3)) fx('m3');
    this.pose(t, T, dt);
    this.camera(t, port, dt);
    return t >= T_END;
  }
  pose(t, T, dt = 0) {
    const pl = this.player, rigs = this.chase.rigs;
    let hs, hy = 0, yaw = 0;
    const yawLead = face(HERO_X, HERO_Z, LEAD.x, LEAD.z);
    if (!this.active && t === 0) { hs = HERO0; posePhoneIdle(pl.rig, T); }
    else if (t < T_STOMP) { hs = HERO0 + WALK_V * t; poseWalk(pl.rig, OMEGA * t, true); }
    else {
      hs = STOMP_S;
      if (t < T_C) {
        poseWalk(pl.rig, Math.PI * 1.5, true); hy = 0.06; pl.rig.knR.rotation.x = -0.18;
        if (t > T_STOMP + 0.35) pl.rig.head.rotation.set(0.75, -0.1, 0);
      } else if (t < T_OOPS) { posePhoneIdle(pl.rig, T); pl.rig.head.rotation.set(0.15, -0.75, 0); }
      else if (t < T_OOPS + 0.7) { poseOops(pl.rig, T); yaw = lerpAngle(0, yawLead, ease(clamp((t - T_OOPS) / 0.3, 0, 1))); }
      else { poseScared(pl.rig, T); yaw = lerpAngle(yawLead, 0, ease(clamp((t - T_OOPS - 0.7) / 0.45, 0, 1))); }
    }
    const a = dt > 0 ? 1 - Math.exp(-dt * 14) : 1;
    this.hy += (hy - this.hy) * a;
    smoothRig(pl.rig, a);
    pl.stage(hs, HERO_X, this.hy, yaw);
    // il maranza con le TN nuove
    const L = rigs[0];
    let ly = Math.PI / 2;
    const toHero = (x, z) => face(x, z, HERO_X, HERO_Z);
    if (t < T_STOMP) poseShowOff(L, T, 0.5);
    else if (t < T_C + 0.25) poseShock(L, T, 1);
    else if (t < T_SHOUT) {
      const k = ease(clamp((t - T_C - 0.25) / (T_SHOUT - T_C - 0.25), 0, 1));
      poseShock(L, T, 1 - k); L.head.rotation.x = lerp(0.6, -0.1, k);
      ly = lerpAngle(Math.PI / 2, toHero(LEAD.x, LEAD.z), k);
    } else { poseRage(L, T); ly = toHero(LEAD.x, LEAD.z); }
    smoothRig(L, a);
    // il tremito di rabbia va aggiunto dopo l'ammorbidimento, se no sparisce
    if (t >= T_STOMP && t < T_C + 0.25) L.torso.rotation.z += Math.sin(T * 40) * 0.025;
    this.chase.stage(0, LEAD.x, LEAD.z, ly, t >= T_SHOUT ? Math.abs(Math.sin(T * 9)) * 0.06 : 0);
    // i suoi amici
    [[1, M2], [2, M3]].forEach(([i, m]) => {
      const r = rigs[i];
      let yw = face(m.x, m.z, LEAD.x, LEAD.z), y = 0;
      if (t < T_STOMP) poseAdmire(r, T + i);
      else if (t < T_SHOUT) poseHandsHead(r, T + i);
      else { poseAngry(r, T + i * 0.7); yw = lerpAngle(yw, toHero(m.x, m.z), ease(clamp((t - T_SHOUT) / 0.4, 0, 1))); y = Math.abs(Math.sin((T + i) * 8)) * 0.05; }
      smoothRig(r, a);
      this.chase.stage(i, m.x, m.z, yw, y);
    });
  }
  // la camera non salta mai: dal menu scivola sulla camminata, entra in primo piano sulla scarpa e poi si allarga sul gruppo
  camera(t, port, dt) {
    const c = this.cam;
    const t1 = T_B - 0.42, t2 = T_B + 0.12, t3 = T_C, t4 = T_C + 0.55;
    if (t < t1) mixPose(c, this.startCam, shotA(port, this._a), ease(clamp(t / t1, 0, 1)));
    else if (t < t2) mixPose(c, shotA(port, this._a), shotB(t, port, this._b), ease((t - t1) / (t2 - t1)));
    else if (t < t3) shotB(t, port, c);
    else if (t < t4) mixPose(c, shotB(t, port, this._b), shotC(t, port, this._c), ease((t - t3) / (t4 - t3)));
    else shotC(t, port, c);
    if (this.shake > 0) { c.px += (Math.random() - 0.5) * this.shake; c.py += (Math.random() - 0.5) * this.shake; this.shake = Math.max(0, this.shake - dt * 0.5); }
  }
}
