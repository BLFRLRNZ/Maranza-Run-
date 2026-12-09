// Piedi dei personaggi con le caviglie (protagonista e maranza): appoggio sul terreno, sulla scarpa di
// un altro (il pestone) e una piccola IK della gamba. Tutto in coordinate del mondo: prima di usarle le
// matrici del personaggio devono essere aggiornate (root.updateWorldMatrix(true, true)).
import * as THREE from 'three';
import { ANK, legW, legPoint } from './toon/toon.js';

const FEET = new WeakMap();
// punti della suola (sotto) e della tomaia (sopra) di uno stinco, in coordinate dello stinco a riposo
export function footData(r, s) {
  const lod = r.lod && r.lod['shin' + s];
  if (!lod || !lod.levels.length || !r['an' + s]) return null;
  const lv = lod.levels.find((l) => l.distance === 0) || lod.levels[0];
  const geo = lv.object.geometry;
  let F = FEET.get(geo);
  if (F) return F;
  const P = geo.attributes.position, N = geo.attributes.normal, bot = [], top = [];
  for (let i = 0; i < P.count; i++) {
    const y = P.getY(i), z = P.getZ(i), ny = N.getY(i);
    if (y < -0.39 && ny < -0.2) bot.push(i);
    else if (y > -0.415 && y < -0.27 && z < -0.02 && ny > 0.25) top.push(i);
  }
  const take = (ids, max) => {
    const st = Math.max(1, Math.ceil(ids.length / max)), out = [];
    for (let k = 0; k < ids.length; k += st) {
      const i = ids[k], p = new THREE.Vector3(P.getX(i), P.getY(i), P.getZ(i));
      out.push({ p, d: p.clone().sub(ANK), w: legW(p.y, p.z, [0, 0, 0]) });
    }
    return out;
  };
  F = { bot: take(bot, 140), top: take(top, 700) };
  FEET.set(geo, F);
  return F;
}

// punto più basso della suola con la caviglia ad angolo g (lo stinco resta com'è): la caviglia ruota
// attorno all'asse x dello stinco, quindi l'altezza di ogni punto è a·cos g + b·sin g + costante
function lowAt(F, e, g) {
  const c = Math.cos(g), sn = Math.sin(g);
  const py = e[1] * ANK.x + e[5] * ANK.y + e[9] * ANK.z + e[13];
  let lo = Infinity;
  for (const b of F.bot) {
    const d = b.d, y = py + e[1] * d.x + c * (e[5] * d.y + e[9] * d.z) + sn * (e[9] * d.y - e[5] * d.z);
    if (y < lo) lo = y;
  }
  return lo;
}
export function footLow(r, s) {
  const F = footData(r, s);
  return F ? lowAt(F, r['kn' + s].matrixWorld.elements, r['an' + s].rotation.x) : 0;
}
// la caviglia più vicina a g0 che tiene la scarpa fuori dal terreno (se nessuna ci riesce, quella che ci entra meno)
export function ankleFit(r, s, g0 = 0, lim = 0.75) {
  const F = footData(r, s);
  if (!F) return g0;
  const e = r['kn' + s].matrixWorld.elements;
  if (lowAt(F, e, g0) >= 0) return g0;
  let best = g0, bl = -Infinity;
  for (let k = 1; k <= 60; k++) {
    for (const sg of [1, -1]) {
      const g = g0 + sg * k * 0.0125;
      if (Math.abs(g) > lim) continue;
      const lo = lowAt(F, e, g);
      if (lo >= 0) return g;
      if (lo > bl) { bl = lo; best = g; }
    }
  }
  return best;
}
// la caviglia che porta la scarpa a toccare terra girando nel verso dir (-1: punta in giù)
export function ankleTouch(r, s, g0 = 0, dir = -1, lim = 0.95) {
  const F = footData(r, s);
  if (!F) return g0;
  const e = r['kn' + s].matrixWorld.elements;
  if (lowAt(F, e, g0) <= 0) return g0;
  for (let g = g0 + dir * 0.02; Math.abs(g) <= lim; g += dir * 0.02) {
    if (lowAt(F, e, g) > 0) continue;
    let lo = g - dir * 0.02, hi = g;
    for (let i = 0; i < 14; i++) { const m = (lo + hi) / 2; if (lowAt(F, e, m) <= 0) hi = m; else lo = m; }
    return lo;
  }
  return g0 + dir * lim;
}
// angolo della caviglia che dà alla suola la pendenza b nel mondo (b > 0: punta in su)
export function anklePitch(r, s, b = 0) {
  const e = r['kn' + s].matrixWorld.elements;
  return Math.atan2(e[9], e[5]) + b;
}
// direzione della scarpa nel mondo (angolo attorno a y)
export function footYaw(r, s) {
  const e = r['kn' + s].matrixWorld.elements;
  return Math.atan2(e[8], e[10]);
}

// ---- IK della gamba: anca (avanti/indietro e di lato) e ginocchio portano il perno della caviglia sul bersaglio ----
const _a = new THREE.Vector3(), _J = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
function det3(m) {
  return m[0] * (m[4] * m[8] - m[5] * m[7]) - m[1] * (m[3] * m[8] - m[5] * m[6]) + m[2] * (m[3] * m[7] - m[4] * m[6]);
}
export function legIK(r, s, target, iters = 8) {
  const hip = r['hip' + s], kn = r['kn' + s], an = r['an' + s];
  if (!an) return;
  const R = [hip.rotation, hip.rotation, kn.rotation], K = ['x', 'z', 'x'];
  const ev = (out) => { hip.updateWorldMatrix(false, true); return out.setFromMatrixPosition(an.matrixWorld); };
  const A = new Array(9), g = [0, 0, 0], M = new Array(9);
  for (let it = 0; it < iters; it++) {
    ev(_a);
    const ex = target.x - _a.x, ey = target.y - _a.y, ez = target.z - _a.z;
    if (ex * ex + ey * ey + ez * ez < 1e-8) break;
    for (let j = 0; j < 3; j++) { const v = R[j][K[j]]; R[j][K[j]] = v + 1e-3; ev(_J[j]).sub(_a).multiplyScalar(1e3); R[j][K[j]] = v; }
    // (JᵀJ + λI) δ = Jᵀe, risolto con Cramer
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) A[3 * i + j] = _J[i].dot(_J[j]) + (i === j ? 2e-4 : 0);
      g[i] = _J[i].x * ex + _J[i].y * ey + _J[i].z * ez;
    }
    const D = det3(A);
    if (Math.abs(D) < 1e-14) break;
    for (let c = 0; c < 3; c++) {
      for (let k = 0; k < 9; k++) M[k] = k % 3 === c ? g[(k / 3) | 0] : A[k];
      const d = det3(M) / D;
      R[c][K[c]] += Math.max(-0.35, Math.min(0.35, d));
    }
    kn.rotation.x = Math.min(-0.02, kn.rotation.x);
    hip.rotation.z = Math.max(-0.4, Math.min(0.4, hip.rotation.z));
  }
  hip.updateWorldMatrix(false, true);
}

// ---- la tomaia di un'altra scarpa come griglia di altezze (celle da 8 mm) ----
const CELL = 0.008, _p = new THREE.Vector3(), _w = new THREE.Vector3();
const key = (i, j) => i * 8192 + j;
export function topSurface(r, s, S = new Map()) {
  S.clear();
  const F = footData(r, s), sk = r['skel' + s];
  if (!F || !sk) return S;
  for (const t of F.top) {
    legPoint(sk, t.w, t.p, _p);
    const k = key(Math.round(_p.x / CELL), Math.round(_p.z / CELL)), v = S.get(k);
    if (v === undefined || _p.y > v) S.set(k, _p.y);
  }
  return S;
}
export function topAt(S, x, z) {
  const i = Math.round(x / CELL), j = Math.round(z / CELL);
  let m = -Infinity;
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const v = S.get(key(i + a, j + b)); if (v !== undefined && v > m) m = v; }
  return m;
}
// pendenza della tomaia S di traverso a una scarpa girata di yaw, attorno a (x, z): la scarpa si inclina di lato per appoggiarsi
export function sideSlope(S, x, z, yaw, w = 0.04, lim = 0.35) {
  const lx = Math.cos(yaw) * w, lz = -Math.sin(yaw) * w;
  const a = topAt(S, x + lx, z + lz), b = topAt(S, x - lx, z - lz);
  if (!isFinite(a) || !isFinite(b)) return 0;
  return Math.max(-lim, Math.min(lim, Math.atan2(a - b, 2 * w)));
}
// la scarpa (lato s) si posa con il punto 'anchor' della suola sopra (ax, az), girata di yaw e inclinata di lato di
// roll: scende finché tocca il terreno o la tomaia S, con la pendenza che la fa scendere di più (il peso passa dalla
// caviglia). Scrive in out il perno della caviglia e ritorna la pendenza (positiva: punta in su).
// pref, k: la caviglia preferisce la pendenza pref (costo k·(b - pref)² in metri di altezza del perno)
export function restFoot(r, s, ax, az, yaw, S, anchor, out, roll = 0, b0 = -0.6, b1 = 0.45, pref = 0, k = 0) {
  const F = footData(r, s);
  if (!F) return 0;
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cr = Math.cos(roll), sr = Math.sin(roll);
  let best = null;
  for (let b = b0; b <= b1 + 1e-9; b += 0.01) {
    const c = Math.cos(b), sn = Math.sin(b);
    const wv = (vx, vy, vz, o) => {
      const x1 = vx * cr - vy * sr, y1 = vx * sr + vy * cr, y2 = y1 * c - vz * sn, z2 = y1 * sn + vz * c;
      return o.set(x1 * cy + z2 * sy, y2, -x1 * sy + z2 * cy);
    };
    let lift = -Infinity;
    for (const q of F.bot) {
      wv(q.p.x - anchor.x, q.p.y - anchor.y, q.p.z - anchor.z, _p);
      const need = Math.max(0, topAt(S, ax + _p.x, az + _p.z)) - _p.y;
      if (need > lift) lift = need;
    }
    wv(ANK.x - anchor.x, ANK.y - anchor.y, ANK.z - anchor.z, _w);
    const h = lift + _w.y, cost = h + k * (b - pref) * (b - pref);
    if (!best || cost < best.cost - 1e-6) best = { h, cost, b, x: ax + _w.x, z: az + _w.z };
  }
  out.set(best.x, best.h, best.z);
  return best.b;
}
// quanto la suola (con le ossa attuali) entra nel terreno o nella tomaia S: > 0 se entra
export function soleOverlap(r, s, S) {
  const F = footData(r, s), sk = r['skel' + s];
  if (!F || !sk) return 0;
  let worst = -Infinity;
  for (const q of F.bot) {
    legPoint(sk, q.w, q.p, _p);
    const d = Math.max(0, S ? topAt(S, _p.x, _p.z) : 0) - _p.y;
    if (d > worst) worst = d;
  }
  return worst;
}

// piede dietro mentre il corpo avanza: la punta resta su toe (mondo) e il tallone si alza quanto serve perché la gamba
// ci arrivi. Ritorna la pendenza della scarpa e scrive in out il perno della caviglia.
const _h = new THREE.Vector3();
export function toePivot(r, s, toe, toeLocal, yaw, b0, out, reach = 0.69) {
  r['hip' + s].getWorldPosition(_h);
  const cy = Math.cos(yaw), sy = Math.sin(yaw), vy = ANK.y - toeLocal.y, vz = ANK.z - toeLocal.z;
  let b = b0;
  for (let k = 0; k < 60; k++, b -= 0.02) {
    const c = Math.cos(b), sn = Math.sin(b), y1 = vy * c - vz * sn, z1 = vy * sn + vz * c;
    out.set(toe.x + z1 * sy, toe.y + y1, toe.z + z1 * cy);
    if (out.distanceTo(_h) <= reach) break;
  }
  return b;
}
