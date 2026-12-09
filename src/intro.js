import { poseWalk, posePhoneIdle, poseShowOff, poseAdmire, poseShock, poseGasp, poseRage, poseOops, poseScared, poseAngry, posePoint, poseAfterStomp, poseGuilty, poseReady, makeDirt, flyPigeon, Blend } from './characters.js';
import { lerp, clamp, lerpAngle } from './util.js';

// Scenetta iniziale: il pestone sulle TN nuove
export const HERO0 = -6.4, STOMP_S = -2.32, WALK_V = 1.5;
export const T_STOMP = (STOMP_S - HERO0) / WALK_V;
// la camminata parte piano (RAMP secondi) e la fase dei passi segue la strada fatta, così i piedi non scivolano
// e il piede destro arriva sulla scarpa proprio al pestone
const RAMP = 0.45, PH_END = Math.PI * 5.5;
const walkF = (t) => (t >= RAMP ? t - RAMP / 2 : RAMP * ((t / RAMP) ** 3 - (t / RAMP) ** 4 / 2));
const walkK = (t) => walkF(Math.min(t, T_STOMP)) / walkF(T_STOMP);
export const T_B = 2.15, T_C = 3.55, T_SHOUT = 4.2, T_OOPS = 5.1, T_M3 = 5.55, T_D = 5.9, T_END = 6.9;
const LEAD = { x: 0.7, z: 1.85 }, M2 = { x: 1.8, z: 2.85 }, M3 = { x: 1.35, z: 1.12 };
const HERO_Z = -STOMP_S, HERO_X = 0.12;
const face = (fx, fz, tx, tz) => Math.atan2(-(tx - fx), -(tz - fz));
const ease = (x) => x * x * (3 - 2 * x);
// in menu il maranza ogni tanto alza il piede per far vedere le TN nuove, poi lo rimette giù
const footCycle = (T) => { const c = ((T % 7) + 7) % 7; return c < 0.6 ? ease(c / 0.6) : c < 3.8 ? 1 : c < 4.4 ? 1 - ease((c - 3.8) / 0.6) : 0; };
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
  const k = ease(clamp((t - T_C) / (T_D - T_C), 0, 1));
  return setPose(out, [lerp(-1.3, -1.05, k), lerp(1.6, 1.5, k), lerp(-3.2, -2.5, k)], [0.85, 1.2, 2.1], port ? 64 : 50);
}
// ultima inquadratura: la camera gira intorno al protagonista (dal lato libero della via, senza
// passare in mezzo ai maranza né dentro i palazzi) e finisce dietro di lui, come durante la corsa
function shotD(t, port, out) {
  const u = ease(clamp((t - T_D) / (T_END - T_D), 0, 1));
  const back = port ? 6.9 : 6.2, up = port ? 4.2 : 3.15, ahead = port ? 7 : 9, lookUp = port ? 0.7 : 1.45;
  const cx = HERO_X, cz = HERO_Z, c0x = -1.05 - cx, c0z = -2.5 - cz;
  const a0 = Math.atan2(c0x, c0z), a1 = Math.atan2(-0.1, back), r0 = Math.hypot(c0x, c0z);
  const a = lerp(a0, a1 + (a1 < a0 ? Math.PI * 2 : 0), u), rad = lerp(r0, back, u) - 2.0 * Math.sin(Math.PI * u);
  // guarda il gruppo, poi lui mentre gli gira intorno, e alla fine la strada davanti
  const g = 1 - ease(clamp(u / 0.35, 0, 1)), f = ease(clamp((u - 0.55) / 0.45, 0, 1));
  const lx = cx + (0.85 - cx) * g + (0 - cx) * f, ly = 1.05 + (1.2 - 1.05) * g + (lookUp - 1.05) * f, lz = cz + (2.1 - cz) * g - ahead * f;
  return setPose(out, [cx + Math.sin(a) * rad, lerp(1.5, up, u), cz + Math.cos(a) * rad], [lx, ly, lz], lerp(port ? 64 : 50, port ? 76 : 60, u));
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
  smoothReset() { for (const r of [this.player.rig, ...this.chase.rigs]) { r.anim = r.anim || new Blend(); r.anim.reset(); } this.hy = 0; }
  // cam0: dove si trova la camera adesso, così la scena parte senza scatti
  start(full, cam0) {
    this.t = full ? 0 : T_B; this.active = true; this.ev = {}; this.foot0 = footCycle(this.lastT || 0);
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
  idle(T, port, dt = 0) { this.lastT = T; this.pose(0, T, dt); menuCam(port, T, this.cam); }
  update(dt, T, port, fx) {
    // rallentatore intorno al pestone, che entra ed esce dolcemente
    const kin = clamp((this.t - (T_STOMP - 0.4)) / 0.3, 0, 1), kout = clamp((T_STOMP + 0.6 - this.t) / 0.35, 0, 1);
    const prev = this.t;
    this.t += dt * (1 - 0.7 * ease(Math.min(kin, kout)));
    const t = this.t;
    const hit = (k, at) => prev < at && t >= at && !this.ev[k] && (this.ev[k] = true);
    if (t < T_STOMP) { const a = Math.floor((PH_END * walkK(prev)) / Math.PI), b = Math.floor((PH_END * walkK(t)) / Math.PI); if (b > a) fx('step'); }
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
    const pl = this.player, rigs = this.chase.rigs, hr = pl.rig;
    for (const r of [hr, ...rigs]) if (!r.anim) r.anim = new Blend();
    let hs, hy = 0, yaw = 0;
    const yawLead = face(HERO_X, HERO_Z, LEAD.x, LEAD.z);
    const k01 = (a, b) => ease(clamp((t - a) / (b - a), 0, 1));
    // il protagonista
    const A = hr.anim;
    if (!this.active && t === 0) { hs = HERO0; A.go(hr, 'idle', 0.3); posePhoneIdle(hr, T); }
    else if (t < T_STOMP) {
      const k = walkK(t);
      hs = HERO0 + (STOMP_S - HERO0) * k;
      A.go(hr, 'walk', 0.35); poseWalk(hr, PH_END * k, true, Math.min(1, 0.45 + t / RAMP));
    } else {
      hs = STOMP_S;
      const lift = k01(T_STOMP + 0.5, T_STOMP + 1.0);
      if (t < T_C) { A.go(hr, 'stomp', 0.1); poseAfterStomp(hr, T, k01(T_STOMP + 0.12, T_STOMP + 0.45), lift); hy = 0.06 * (1 - lift); }
      else if (t < T_OOPS) {
        A.go(hr, 'guilty', 0.4); poseGuilty(hr, T);
        // gira la testa verso il maranza e, quando urla, sobbalza
        hr.head.rotation.y -= 0.65 * k01(T_C, T_C + 0.5);
        const fl = t - T_SHOUT;
        if (fl > 0) { const b = Math.exp(-fl * 3) * Math.min(1, fl / 0.08); hr.torso.rotation.x += 0.12 * b; hr.head.rotation.x += 0.08 * b; hr.shL.rotation.z -= 0.2 * b; hr.shR.rotation.z += 0.2 * b; }
      } else if (t < T_OOPS + 0.7) { A.go(hr, 'oops', 0.25); poseOops(hr, t - T_OOPS); yaw = lerpAngle(0, yawLead, k01(T_OOPS, T_OOPS + 0.3)); }
      else if (t < T_END - 0.55) { A.go(hr, 'scared', 0.22); poseScared(hr, T); yaw = lerpAngle(yawLead, 0, k01(T_OOPS + 0.7, T_OOPS + 1.15)); }
      else { A.go(hr, 'ready', 0.3); poseReady(hr, T, 1); }
    }
    A.end(hr, dt);
    const a = dt > 0 ? 1 - Math.exp(-dt * 14) : 1;
    this.hy += (hy - this.hy) * a;
    pl.stage(hs, HERO_X, this.hy, yaw);
    // il maranza con le TN nuove
    const L = rigs[0], AL = L.anim;
    let ly = Math.PI / 2;
    const toHero = (x, z) => face(x, z, HERO_X, HERO_Z);
    if (t < T_STOMP) {
      AL.go(L, 'show', 0.3);
      if (!this.active) poseShowOff(L, T, footCycle(T), 1);
      else poseShowOff(L, T, lerp(this.foot0 ?? 1, 1, ease(clamp(t / 0.6, 0, 1))), 1 - ease(clamp((t - T_STOMP + 0.9) / 0.6, 0, 1)));
    }
    else if (t < T_SHOUT) {
      AL.go(L, 'shock', 0.12);
      const k = k01(T_C + 0.25, T_SHOUT);
      poseShock(L, T, 1 - k, t - T_STOMP);
      // prima fissa la scarpa sporca, poi alza piano gli occhi verso chi l'ha pestata
      L.head.rotation.x = lerp(-0.62, 0.02, k);
      ly = lerpAngle(Math.PI / 2, toHero(LEAD.x, LEAD.z), k);
    } else { AL.go(L, 'rage', 0.18); poseRage(L, t - T_SHOUT); ly = toHero(LEAD.x, LEAD.z); }
    AL.end(L, dt);
    const stp = t >= T_SHOUT ? 0.1 * ease(clamp((t - T_SHOUT) / 0.35, 0, 1)) : 0;
    this.chase.stage(0, LEAD.x - Math.sin(ly) * stp, LEAD.z - Math.cos(ly) * stp, ly, 0);
    // i suoi amici
    [[1, M2], [2, M3]].forEach(([i, m]) => {
      const r = rigs[i], B = r.anim;
      let yw = face(m.x, m.z, LEAD.x, LEAD.z), y = 0;
      if (t < T_STOMP) { B.go(r, 'admire', 0.3); poseAdmire(r, T + i); }
      else if (t < T_SHOUT) {
        B.go(r, 'gasp', 0.15); poseGasp(r, T + i, t - T_STOMP - 0.06 * i);
      } else {
        yw = lerpAngle(yw, toHero(m.x, m.z), k01(T_SHOUT, T_SHOUT + 0.4));
        if (i === 2 && t > T_M3 - 0.05 && t < T_M3 + 0.8) { B.go(r, 'point', 0.18); posePoint(r, T + i); r.head.rotation.x = 0.02; }
        else { B.go(r, 'angry', 0.3); poseAngry(r, T + i * 0.7); }
      }
      B.end(r, dt);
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
    else if (t < T_D) shotC(t, port, c);
    else shotD(t, port, c);
    if (this.shake > 0) { c.px += (Math.random() - 0.5) * this.shake; c.py += (Math.random() - 0.5) * this.shake; this.shake = Math.max(0, this.shake - dt * 0.5); }
  }
}
