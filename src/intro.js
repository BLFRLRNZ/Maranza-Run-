import { poseReady, poseChill, makeDirt, flyPigeon, Blend, nz } from './characters.js';
import { CLIP, playClip } from './mocap.js';
import * as THREE from 'three';
import { makeShoeDirt, legPoint, legW } from './toon/toon.js';
import { ankleFit, ankleTouch, anklePitch, footLow, footYaw, legIK, topSurface, sideSlope, restFoot, soleOverlap, toePivot } from './feet.js';
const HK = 0.79 / 0.92;   // i personaggi sono un po' più bassi della scala delle clip
const mixRot = (o, x, y, z, w) => o.set(o.x + (x - o.x) * w, o.y + (y - o.y) * w, o.z + (z - o.z) * w);
// telefono: la sinistra lo tiene davanti al petto, la destra scrive (se both), la testa è china sullo schermo.
// T: il tempo, per chi al posto del telefono ha le patatine (il Fattone le mangia mentre cammina)
function phoneHold(r, w, both, T = 0) {
  if (r.spec && r.spec.chips) { poseChill(r, T, 1, 'idle'); return; }
  if (r.spec && r.spec.phoneR) {
    // telefono nella destra (la Baddie): lo tiene davanti al petto, la sinistra con la borsetta aiuta a scrivere
    mixRot(r.shR.rotation, 0.6, 0.5, 0, w); r.elR.rotation.x += (0.75 - r.elR.rotation.x) * w;
    if (both) { mixRot(r.shL.rotation, 0.5, -0.45, -0.05, w); r.elL.rotation.x += (1.6 - r.elL.rotation.x) * w; }
    mixRot(r.head.rotation, -0.45, -0.06, 0, w);
    return;
  }
  mixRot(r.shL.rotation, 0.6, -0.5, 0, w); r.elL.rotation.x += (1.5 - r.elL.rotation.x) * w;
  if (both) { mixRot(r.shR.rotation, 0.5, 0.45, 0.05, w); r.elR.rotation.x += (1.6 - r.elR.rotation.x) * w; }
  mixRot(r.head.rotation, -0.45, 0.06, 0, w);
}
// il maranza mette avanti il piede sinistro per far vedere le scarpe, girandolo piano, e lo guarda
function footShow(r, w, T, look = true, twAmt = 1) {
  if (w <= 0) return;
  const tw = look ? nz(T * 0.55) * 0.28 * twAmt : 0;
  mixRot(r.hipL.rotation, 0.5, tw, -0.05, w); r.knL.rotation.x += (-0.05 - r.knL.rotation.x) * w;
  mixRot(r.hipR.rotation, -0.06, 0, 0.02, w); r.knR.rotation.x += (-0.16 - r.knR.rotation.x) * w;
  r.hips.position.y += (0.895 - r.hips.position.y) * w;
  mixRot(r.hips.rotation, 0, 0, 0, w * 0.7);
  if (look) mixRot(r.head.rotation, -0.5, tw * 0.25, 0, w * 0.8);
}
import { lerp, clamp, lerpAngle } from './util.js';

// Scenetta iniziale: il pestone sulle TN nuove
export const HERO0 = -6.4, STOMP_S = -2.32, WALK_V = 1.5;
export const T_STOMP = (STOMP_S - HERO0) / WALK_V;
// la camminata parte piano (RAMP secondi) e la fase dei passi segue la strada fatta, così i piedi non scivolano
// e il piede destro arriva sulla scarpa proprio al pestone
const RAMP = 0.45;
const walkF = (t) => (t >= RAMP ? t - RAMP / 2 : RAMP * ((t / RAMP) ** 3 - (t / RAMP) ** 4 / 2));
const walkK = (t) => walkF(Math.min(t, T_STOMP)) / walkF(T_STOMP);
export const T_B = 2.15, T_C = 3.55, T_SHOUT = 4.2, T_OOPS = 5.1, T_M3 = 5.55, T_D = 5.9, T_END = 6.9;
const LEAD = { x: 0.7, z: 1.85 }, M2 = { x: 1.8, z: 2.85 }, M3 = { x: 1.35, z: 1.12 };
const HERO_Z = -STOMP_S, HERO_X = 0.12;
const face = (fx, fz, tx, tz) => Math.atan2(-(tx - fx), -(tz - fz));
const ease = (x) => x * x * (3 - 2 * x);
const backOut = (x) => 1 + 2.70158 * (x - 1) ** 3 + 1.70158 * (x - 1) ** 2;
// pestone: il centro del tallone del protagonista va sul centro della punta della TN del Capo (coordinate dello stinco)
// pestone: il centro della suola del protagonista (MID) va sopra la punta della TN del Capo (TOEBOX), verso la fine
// della punta, dove la tomaia è bassa e si schiaccia (coordinate dello stinco)
const MID = new THREE.Vector3(0, -0.43, -0.07);
const TOEBOX = new THREE.Vector3(0, -0.36, -0.235), TOEBOX_W = legW(-0.36, -0.235);
const _S = new Map(), _c = new THREE.Vector3(), _t = new THREE.Vector3(), _p0 = new THREE.Vector3(), _p1 = new THREE.Vector3(), _p2 = new THREE.Vector3();
// punta della suola (dove il piede dietro fa perno)
const TOE_PT = new THREE.Vector3(0, -0.43, -0.2), TOE_W = legW(-0.43, -0.2);
// la punta schiacciata che torna su con un piccolo rimbalzo (x: secondi da quando il tallone si alza)
// alza un personaggio di -low (low < 0: quanto una scarpa resta sotto il terreno)
const raise = (root, low) => { if (low < 0) { root.position.y -= low; root.updateWorldMatrix(true, true); } };
// col peso sul piede il protagonista avanza un poco sopra la TN, poi torna indietro mentre alza il piede
const SHIFT = 0.05;
const shiftW = (st) => ease(clamp((st + 0.04) / 0.2, 0, 1)) * (1 - ease(clamp((st - 0.5) / 0.33, 0, 1)));
const springBack = (x) => (1 - ease(clamp(x / 0.1, 0, 1))) - 0.3 * Math.exp(-x * 9) * Math.sin(x * 26);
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
    // il fango del pestone: segue la forma della punta della TN sinistra del Capo
    this.dirt = r.toon ? makeShoeDirt(r) : makeDirt();
    this.dirt.visible = false;
    if (!r.toon) { this.dirt.position.set(0, -0.383, -0.05); r.knL.add(this.dirt); }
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
    // in corsa le caviglie restano dritte
    for (const r of [this.player.rig, ...this.chase.rigs]) for (const s of ['L', 'R']) { if (r['an' + s]) r['an' + s].rotation.x = 0; if (r['to' + s]) r['to' + s].scale.set(1, 1, 1); }
    const d = this.seg0 && this.seg0.decor;
    if (d && !d.flown) { d.flown = true; for (const p of d.birds) flyPigeon(p, (Math.random() - 0.5) * 2, 1.5); }
    this.player.phone(false);
  }
  idle(T, port, dt = 0) {
    this.shopK = clamp((this.shopK || 0) + (this.shopOn ? dt : -dt) * 2.5, 0, 1);
    this.lastT = T; this.pose(0, T, dt); menuCam(port, T, this.cam);
  }
  update(dt, T, port, fx) {
    // rallentatore intorno al pestone, che entra ed esce dolcemente
    const kin = clamp((this.t - (T_STOMP - 0.4)) / 0.3, 0, 1), kout = clamp((T_STOMP + 0.6 - this.t) / 0.35, 0, 1);
    const prev = this.t;
    this.t += dt * (1 - 0.7 * ease(Math.min(kin, kout)));
    const t = this.t;
    const hit = (k, at) => prev < at && t >= at && !this.ev[k] && (this.ev[k] = true);
    if (t < T_STOMP) { const cyc = (x) => (STOMP_S - HERO0) * (walkK(x) - 1) / (CLIP.walk.stride * HK); if (Math.floor(2 * cyc(t)) > Math.floor(2 * cyc(prev))) fx('step'); }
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
    let hs, hy = 0, yaw = 0, ox = 0, oz = 0;
    const yawLead = face(HERO_X, HERO_Z, LEAD.x, LEAD.z);
    const k01 = (a, b) => ease(clamp((t - a) / (b - a), 0, 1));
    const toHero = (x, z) => face(x, z, HERO_X, HERO_Z);
    // ---- il protagonista: movimenti registrati, col telefono in mano ----
    const A = hr.anim, W = CLIP.walk;
    if (!this.active && t === 0) {
      // nel negozio mette via il telefono e guarda avanti, così si vede bene cosa indossa
      hs = HERO0; A.go(hr, 'idle', 0.3); playClip(hr, 'idle', T); phoneHold(hr, 1 - ease(this.shopK), true, T);
      hr.head.rotation.x += 0.06 * ease(this.shopK);
    }
    else if (t < T_STOMP) {
      const k = walkK(t);
      hs = HERO0 + (STOMP_S - HERO0) * k;
      // la camminata segue la strada fatta (niente piedi che scivolano) e il destro appoggia sulla scarpa al pestone
      A.go(hr, 'walk', 0.4); playClip(hr, 'walk', (W.contact + (STOMP_S - HERO0) * (k - 1) / (W.stride * HK)) * W.dur);
      phoneHold(hr, 1, false, t + 2.0);
    } else {
      hs = STOMP_S + (t < T_C && this.active ? SHIFT * shiftW(t - T_STOMP) : 0);
      const lift = k01(T_STOMP + 0.5, T_STOMP + 1.0);
      if (t < T_C) {
        A.go(hr, 'stomp', 0.08); playClip(hr, 'walk', W.contact * W.dur); phoneHold(hr, 1, false, t + 2.0);
        // guarda giù (prima la testa, poi il busto); il piede sulla TN e poi su piano lo fa feet()
        const look = k01(T_STOMP + 0.12, T_STOMP + 0.5);
        hr.head.rotation.x -= 0.32 * look; hr.torso.rotation.x -= 0.1 * k01(T_STOMP + 0.2, T_STOMP + 0.6);
        hr.hipL.rotation.x = lerp(hr.hipL.rotation.x, 0, lift);
      } else if (t < T_OOPS) {
        A.go(hr, 'guilty', 0.45); playClip(hr, 'idle', T + 2.2);
        // gira la testa verso il maranza e, quando urla, sussulta
        hr.head.rotation.y -= 0.6 * k01(T_C, T_C + 0.6);
        const fl = t - T_SHOUT;
        if (fl > 0) { const b = Math.exp(-fl * 3) * Math.min(1, fl / 0.08); hr.torso.rotation.x += 0.12 * b; hr.head.rotation.x += 0.08 * b; hr.shL.rotation.z -= 0.2 * b; hr.shR.rotation.z += 0.2 * b; }
      } else if (t < T_OOPS + 0.9) {
        A.go(hr, 'oops', 0.3); const v = playClip(hr, 'shrug', t - T_OOPS + 0.1); ox = v[26]; oz = v[27];
        yaw = lerpAngle(0, yawLead, k01(T_OOPS, T_OOPS + 0.35));
      } else if (t < T_END - 0.55) {
        A.go(hr, 'scared', 0.3); const v = playClip(hr, 'scared', t - T_OOPS - 0.9 + 0.2); ox = v[26] * 0.6; oz = v[27] * 0.6;
        yaw = lerpAngle(yawLead, 0, k01(T_OOPS + 0.9, T_OOPS + 1.4));
      } else { A.go(hr, 'ready', 0.35); poseReady(hr, T, 1); }
    }
    A.end(hr, dt);
    const a = dt > 0 ? 1 - Math.exp(-dt * 14) : 1;
    this.hy += (hy - this.hy) * a;
    // lo spostamento della clip (un passo indietro, ecc.) torna a zero prima di partire
    this.hox = lerp(this.hox || 0, ox, a); this.hoz = lerp(this.hoz || 0, oz, a);
    pl.stage(hs - (this.hoz * Math.cos(yaw) - this.hox * Math.sin(yaw)), HERO_X + this.hox * Math.cos(yaw) + this.hoz * Math.sin(yaw), this.hy, yaw);
    // ---- il maranza con le TN nuove ----
    const L = rigs[0], AL = L.anim;
    let ly = Math.PI / 2, lox = 0, loz = 0;
    if (t < T_STOMP) {
      // si vanta con gli amici gesticolando; ogni tanto mette avanti il piede per far vedere le scarpe
      AL.go(L, 'brag', 0.3); playClip(L, 'brag', T);
      if (!this.active) footShow(L, footCycle(T), T);
      else footShow(L, lerp(this.foot0 ?? 1, 1, ease(clamp(t / 0.6, 0, 1))), T, true, 1 - ease(clamp((t - T_STOMP + 0.9) / 0.6, 0, 1)));
    } else if (t < T_SHOUT) {
      // il pestone: si dispera con le mani in testa, prima fissando la scarpa sporca, poi si gira verso di lui
      AL.go(L, 'upset', 0.15); const v = playClip(L, 'upset', t - T_STOMP + 0.1), pin = k01(T_STOMP + 0.6, T_STOMP + 0.95); lox = v[26] * 0.5 * pin; loz = v[27] * 0.5 * pin;
      // il piede resta sotto quello del protagonista finché lui non lo toglie, poi lo ritira
      footShow(L, 1 - k01(T_STOMP + 0.95, T_STOMP + 1.35), T, false);
      const lk = 1 - k01(T_STOMP + 0.5, T_STOMP + 1.1);
      L.head.rotation.x = lerp(L.head.rotation.x, -0.6, lk);
      ly = lerpAngle(Math.PI / 2, toHero(LEAD.x, LEAD.z), k01(T_C, T_SHOUT));
    } else {
      // gli urla contro gesticolando
      AL.go(L, 'quarrel', 0.3); const v = playClip(L, 'quarrel', t - T_SHOUT); lox = v[26] * 0.5; loz = v[27] * 0.5;
      ly = toHero(LEAD.x, LEAD.z);
    }
    AL.end(L, dt);
    this.lox = lerp(this.lox || 0, clamp(lox, -0.25, 0.25), a); this.loz = lerp(this.loz || 0, clamp(loz, -0.25, 0.25), a);
    this.chase.stage(0, LEAD.x + this.lox * Math.cos(ly) + this.loz * Math.sin(ly), LEAD.z - this.lox * Math.sin(ly) + this.loz * Math.cos(ly), ly, 0);
    // ---- i suoi amici ----
    [[1, M2], [2, M3]].forEach(([i, m]) => {
      const r = rigs[i], B = r.anim, mir = i === 2;
      let yw = face(m.x, m.z, LEAD.x, LEAD.z);
      if (t < T_STOMP) {
        // guardano le scarpe nuove
        B.go(r, 'look', 0.3); playClip(r, 'idle', T + 1.7 * i, mir);
        const h = r.head.rotation; h.set(lerp(h.x, -0.4, 0.7), lerp(h.y, 0, 0.5), h.z);
      } else if (t < T_SHOUT) {
        // sobbalzano all'indietro
        B.go(r, 'gasp', 0.12); playClip(r, 'scared', t - T_STOMP - 0.06 * i + 0.25, mir);
      } else {
        // si girano verso di lui e litigano anche loro
        yw = lerpAngle(yw, toHero(m.x, m.z), k01(T_SHOUT, T_SHOUT + 0.5));
        B.go(r, 'argue', 0.35); playClip(r, 'argue', t - T_SHOUT + 1.0 + 1.9 * i, mir);
      }
      B.end(r, dt);
      this.chase.stage(i, m.x, m.z, yw, 0);
    });
    this.feet(t);
  }
  // caviglie: le scarpe appoggiano sui sampietrini (niente punte dentro il terreno) e il pestone vero:
  // il Capo posa la TN sulla punta, il tallone del protagonista ci arriva sopra e la schiaccia, poi si alza
  // e la punta torna su con un rimbalzo
  feet(t) {
    const hr = this.player.rig, rigs = this.chase.rigs, L = rigs[0];
    if (!hr.anR || !L.anL) return;
    this.player.group.updateWorldMatrix(true, true);
    for (const r of rigs) r.root.updateWorldMatrix(true, true);
    const st = t - T_STOMP, act = this.active && st > -0.7 && st < T_C - T_STOMP;
    // ---- il Capo ----
    // il destro appoggia per bene; se nemmeno così ci sta sopra il terreno, tutto il corpo sale di quel poco
    L.anR.rotation.x = ankleFit(L, 'R');
    raise(L.root, Math.min(0, footLow(L, 'R')));
    let gL = act ? 0 : ankleFit(L, 'L'), sq = 0;
    if (act) {
      const down = ease(clamp((st + 0.62) / 0.42, 0, 1)), up = clamp((st - 0.72) / 0.3, 0, 1);
      gL = ankleTouch(L, 'L', 0, -1) * down * (1 - backOut(up));
      sq = st < 0 ? 0 : st < 0.58 ? ease(Math.min(1, st / 0.06)) : springBack(st - 0.58);
    }
    // la punta si schiaccia sotto il peso (e si allarga un poco), poi torna su con un rimbalzo
    L.anL.rotation.x = gL; L.toL.scale.set(1 + 0.18 * sq, 1 - 0.62 * sq, 1 + 0.05 * sq);
    L.knL.updateWorldMatrix(false, true);
    for (const r of rigs.slice(1)) {
      for (const s of ['L', 'R']) r['an' + s].rotation.x = ankleFit(r, s);
      raise(r.root, Math.min(0, footLow(r, 'L'), footLow(r, 'R')));
    }
    // ---- il protagonista ----
    hr.anL.rotation.x = ankleFit(hr, 'L');
    const sw = act ? shiftW(st) : 0;
    if (sw > 0) {
      // il sinistro resta dov'era mentre il corpo avanza: la punta ferma, il tallone si alza
      const bL = -anklePitch(hr, 'L', 0) + hr.anL.rotation.x;
      hr.knL.updateWorldMatrix(false, true);
      legPoint(hr.skelL, TOE_W, TOE_PT, _p2); _p2.z += SHIFT * sw;
      const b2 = toePivot(hr, 'L', _p2, TOE_PT, footYaw(hr, 'L'), bL, _p1);
      legIK(hr, 'L', _p1, 8);
      hr.anL.rotation.x = anklePitch(hr, 'L', b2);
      hr.knL.updateWorldMatrix(false, true);
      const lo = footLow(hr, 'L');
      if (lo < 0) { _p1.y -= lo; legIK(hr, 'L', _p1, 4); hr.anL.rotation.x = anklePitch(hr, 'L', b2); }
    }
    const kIn = act ? ease(clamp((st + 0.34) / 0.32, 0, 1)) : 0;
    hr.anR.rotation.z = 0;
    if (kIn <= 0) {
      hr.anR.rotation.x = ankleFit(hr, 'R');
      if (sw <= 0) raise(hr.root, Math.min(0, footLow(hr, 'L'), footLow(hr, 'R')));
      return;
    }
    const hip = hr.hipR.rotation, kn = hr.knR.rotation, g0 = ankleFit(hr, 'R');
    // dove porta il piede la camminata registrata (perno della caviglia e pendenza della scarpa)
    _p0.setFromMatrixPosition(hr.anR.matrixWorld);
    const bClip = -anklePitch(hr, 'R', 0) + g0, yaw = footYaw(hr, 'R');
    // la scarpa sopra la punta della TN (schiacciata o no): scende finché tocca la tomaia o il terreno e si inclina
    // un poco di lato come la tomaia
    topSurface(L, 'L', _S);
    legPoint(L.skelL, TOEBOX_W, TOEBOX, _c);
    const ax = _c.x, az = _c.z, roll = sideSlope(_S, ax, az, yaw, 0.04, 0.15);
    // la caviglia resta morbida ma non molle: preferisce stare dritta rispetto allo stinco della posa finale,
    // quindi prima una prova per sapere come starà lo stinco, poi la posa vera
    const c0 = [hip.x, hip.z, kn.x];
    let bRest = restFoot(hr, 'R', ax, az, yaw, _S, MID, _t, roll, -0.5, 0.5, bClip, 0.4);
    legIK(hr, 'R', _t, 8);
    bRest = restFoot(hr, 'R', ax, az, yaw, _S, MID, _t, roll, -0.5, 0.5, -anklePitch(hr, 'R', 0), 0.4);
    hip.x = c0[0]; hip.z = c0[1]; kn.x = c0[2]; hr.hipR.updateWorldMatrix(false, true);
    let b, rho;
    const u = clamp((st - 0.5) / (T_C - T_STOMP - 0.5), 0, 1);
    if (u <= 0) {
      // ci arriva dall'alto, passando dalla camminata alla posa sulla scarpa
      _t.y += 0.08 * (1 - ease(clamp((st + 0.34) / 0.34, 0, 1)));
      _t.lerpVectors(_p0, _t, kIn);
      b = lerp(bClip, bRest, kIn); rho = roll * kIn;
    } else {
      // poi lo tira su (prima in alto, poi indietro) e lo rimette giù sotto di sé, con la scarpa dritta
      const hx = hip.x, kx = kn.x;
      hip.x = 0; kn.x = -0.05; hr.hipR.updateWorldMatrix(false, true); _p1.setFromMatrixPosition(hr.anR.matrixWorld);
      hip.x = hx; kn.x = kx;
      const h = ease(clamp((u - 0.12) / 0.88, 0, 1)), lv = ease(Math.min(1, u / 0.45));
      _t.set(lerp(_t.x, _p1.x, h), lerp(_t.y, _p1.y, h) + 0.14 * Math.sin(Math.PI * Math.min(1, u * 1.12)), lerp(_t.z, _p1.z, h));
      b = lerp(bRest, 0, lv); rho = roll * (1 - lv);
    }
    for (let pass = 0; pass < 3; pass++) {
      legIK(hr, 'R', _t, pass ? 4 : 8);
      hr.anR.rotation.set(anklePitch(hr, 'R', b), 0, rho);
      // controllo: se la suola entra ancora nella tomaia o nel terreno, su di quel tanto
      hr.knR.updateWorldMatrix(false, true);
      const over = soleOverlap(hr, 'R', _S);
      if (over <= 0.001) break;
      _t.y += over + 0.001;
    }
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
