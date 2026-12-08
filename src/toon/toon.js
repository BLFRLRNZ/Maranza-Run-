import * as THREE from 'three';
import { MAT, DEPTH, bend } from '../materials.js';
import { CHARS, EYE } from './chars.js';
import { partNames, meshPart } from './build.js';

/* global __TOON_WORKER__ */
// Personaggi scolpiti (Rider, Studente, Bauscia, Sciura, i tre maranza e quelli col coltello).
// Le mesh si costruiscono all'avvio, in parallelo nei worker; se i worker non si possono usare,
// qui sul thread principale a piccoli passi. Ogni personaggio ha due livelli di dettaglio:
// 0 da vicino e 1 da lontano (oltre LOD_FAR metri dalla telecamera, per esempio in corsa).
// Lo scheletro ha gli stessi nomi dei personaggi del gioco, così pose e animazioni restano quelle di characters.js.
const SPEC = new Map(CHARS.map((c) => [c.id, c]));

// ---------- Costruzione delle geometrie ----------
const LOD_FAR = 5.0;
const DONE = new Map(); // 'id:livello' -> geometrie pronte
const LOAD = new Map(); // 'id:livello' -> { promise, resolve, parts, left, prio }
const QUEUE = []; // parti in attesa: { id, level, kk, name, prio, n, local }
const keyOf = (id, level) => id + ':' + level;
let workers = null, free = [], seq = 0, local = false, localBusy = false;

function startWorkers() {
  workers = [];
  let src = null;
  try { src = __TOON_WORKER__; } catch (e) { src = null; }
  if (!src || typeof Worker === 'undefined' || typeof Blob === 'undefined' || typeof URL === 'undefined') { local = true; return; }
  try {
    const url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' }));
    const n = Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 4) - 1));
    for (let i = 0; i < n; i++) {
      const w = new Worker(url);
      w.job = null;
      w.onmessage = (e) => workerDone(w, e.data);
      w.onerror = (e) => { if (e && e.preventDefault) e.preventDefault(); dropWorker(w); };
      workers.push(w); free.push(w);
    }
  } catch (e) {
    for (const w of workers) { try { w.terminate(); } catch (e2) { /* niente */ } }
    workers = []; free = []; local = true;
  }
}
function dropWorker(w) {
  const i = workers.indexOf(w); if (i >= 0) workers.splice(i, 1);
  const j = free.indexOf(w); if (j >= 0) free.splice(j, 1);
  try { w.terminate(); } catch (e) { /* niente */ }
  if (w.job) { QUEUE.push(w.job); w.job = null; }
  if (!workers.length) local = true;
  pump();
}
function workerDone(w, d) {
  const job = w.job;
  w.job = null; free.push(w);
  if (job && job.n === d.job) {
    if (d.err) { job.local = true; QUEUE.push(job); } // riprova qui
    else partDone(job, d.m);
  }
  pump();
}
function take(ok) {
  let bi = -1;
  for (let i = 0; i < QUEUE.length; i++) {
    const j = QUEUE[i];
    if (!ok(j)) continue;
    if (bi < 0 || j.prio < QUEUE[bi].prio || (j.prio === QUEUE[bi].prio && j.n < QUEUE[bi].n)) bi = i;
  }
  return bi < 0 ? null : QUEUE.splice(bi, 1)[0];
}
function pump() {
  if (!workers) startWorkers();
  while (free.length) {
    const job = take((j) => !j.local);
    if (!job) break;
    const w = free.pop();
    w.job = job;
    w.postMessage({ job: job.n, id: job.id, name: job.name, level: job.level });
  }
  if (!localBusy && QUEUE.some((j) => local || j.local)) { localBusy = true; setTimeout(runLocal, 0); }
}
function runLocal() {
  localBusy = false;
  const job = take((j) => local || j.local);
  if (job) {
    let m = null;
    try { m = meshPart(job.id, job.name, job.level); } catch (e) { console.error('Personaggio', job.id, job.name, e); }
    partDone(job, m);
  }
  pump();
}
function partDone(job, m) {
  const L = LOAD.get(job.kk);
  if (!L) return;
  L.parts[job.name] = m;
  if (--L.left > 0) return;
  const G = makeGeos(L.parts);
  DONE.set(job.kk, G); LOAD.delete(job.kk);
  L.resolve(G);
}
// avvia (o anticipa) la costruzione di un personaggio a un livello di dettaglio; prio più bassa = prima
export function toonLoad(id, prio = 1, level = 0) {
  const kk = keyOf(id, level);
  const G = DONE.get(kk);
  if (G) return Promise.resolve(G);
  let L = LOAD.get(kk);
  if (L) {
    if (prio < L.prio) { L.prio = prio; for (const j of QUEUE) if (j.kk === kk) j.prio = prio; }
    return L.promise;
  }
  L = { parts: {}, prio };
  L.promise = new Promise((res) => { L.resolve = res; });
  const names = partNames(id);
  L.left = names.length;
  LOAD.set(kk, L);
  for (const name of names) QUEUE.push({ id, level, kk, name, prio, n: ++seq, local: false });
  pump();
  return L.promise;
}
export const toonPreload = (ids, prio = 1, level = 0) => Promise.all(ids.map((id) => toonLoad(id, prio, level)));

function geo(m) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(m.P, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(m.N, 3));
  g.setAttribute('color', new THREE.BufferAttribute(m.C, 3));
  g.setIndex(new THREE.BufferAttribute(m.I, 1));
  if (m.W) {
    // pelle del busto: 0 = busto, 1 = coscia sinistra, 2 = coscia destra
    const n = m.P.length / 3, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      si[4 * i + 1] = 1; si[4 * i + 2] = 2;
      sw[4 * i] = m.W[3 * i]; sw[4 * i + 1] = m.W[3 * i + 1]; sw[4 * i + 2] = m.W[3 * i + 2];
    }
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
    g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
  }
  g.computeBoundingSphere();
  return g;
}
// arti sinistri: specchio di quelli destri
function mirrorX(g) {
  const m = g.clone();
  const p = m.attributes.position, n = m.attributes.normal;
  for (let i = 0; i < p.count; i++) { p.setX(i, -p.getX(i)); n.setX(i, -n.getX(i)); }
  const ix = m.index.array;
  for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; }
  m.computeBoundingSphere();
  return m;
}
function makeGeos(parts) {
  const G = {};
  for (const [k, m] of Object.entries(parts)) if (m) G[k] = geo(m);
  for (const k of ['armU', 'armF', 'shin']) if (G[k]) { if (!G[k + 'R']) G[k + 'R'] = G[k]; G[k + 'L'] = mirrorX(G[k]); }
  if (G.armFLsrc) G.armFL = mirrorX(G.armFLsrc);
  return G;
}

// ---------- Occhi e occhiali ----------
const EYES = new Map();
let EYE_GEO = null;
function eyeMat(iris) {
  let m = EYES.get(iris);
  if (m) return m;
  const W = 256, H = 128, cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const g = cv.getContext('2d');
  g.fillStyle = '#fbfbf8'; g.fillRect(0, 0, W, H);
  const cx = W * 0.75, cy = H * 0.5, r = H * 0.19;
  const gr = g.createRadialGradient(cx, cy, r * 0.2, cx, cy, r);
  gr.addColorStop(0, '#8a5a2c'); gr.addColorStop(0.75, iris); gr.addColorStop(1, '#2a180a');
  g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#0b0807'; g.beginPath(); g.arc(cx, cy, r * 0.45, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#ffffff'; g.beginPath(); g.arc(cx - r * 0.38, cy - r * 0.38, r * 0.22, 0, Math.PI * 2); g.fill();
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  m = bend(new THREE.MeshPhongMaterial({ map: t, shininess: 80, specular: 0x555555 }), true);
  m.userData = { cast: false, receive: true };
  EYES.set(iris, m);
  return m;
}
const GLASS = new Map();
function glasses(kind) {
  const g = new THREE.Group();
  let k = GLASS.get(kind);
  if (!k) {
    const fc = kind === 'tonde' ? 0x2a1c14 : kind === 'diva' ? 0xd9b45a : 0x111114;
    const frame = bend(new THREE.MeshPhongMaterial({ color: fc, shininess: kind === 'diva' ? 90 : 40, specular: kind === 'diva' ? 0x8a6a2a : 0x333333 }), true);
    // gli occhiali tondi dello studente non hanno lenti scure
    const lens = kind === 'tonde' ? null : bend(new THREE.MeshPhongMaterial({ color: kind === 'diva' ? 0x3a1f12 : 0x0d0d10, shininess: 100, specular: 0x777777 }), true);
    frame.userData = { cast: false, receive: true };
    if (lens) lens.userData = { cast: false, receive: true };
    const R = kind === 'diva' ? 0.05 : 0.04, tube = kind === 'tonde' ? 0.0042 : 0.0058;
    k = {
      frame, lens, R,
      ring: new THREE.TorusGeometry(R, tube, 8, 28), disc: new THREE.CircleGeometry(R, 28),
      arm: new THREE.BoxGeometry(0.005, 0.007, 0.15), hinge: new THREE.BoxGeometry(0.03, 0.008, 0.006),
      bridge: new THREE.TorusGeometry(0.012, kind === 'tonde' ? 0.0035 : 0.005, 6, 12, Math.PI),
    };
    GLASS.set(kind, k);
  }
  const zf = EYE.z - EYE.r - 0.015, sq = kind === 'sole';
  const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.receiveShadow = true; g.add(m); return m; };
  for (const s of [-1, 1]) {
    const x = s * (kind === 'diva' ? 0.058 : EYE.x);
    const ring = add(k.ring, k.frame, x, EYE.y, zf);
    if (sq) ring.scale.set(1.12, 0.84, 1);
    if (k.lens) { const l = add(k.disc, k.lens, x, EYE.y, zf - 0.001); l.rotation.y = Math.PI; if (sq) l.scale.set(1.12, 0.84, 1); }
    add(k.arm, k.frame, s * 0.148, EYE.y + 0.004, zf + 0.075).rotation.y = s * 0.12;
    add(k.hinge, k.frame, s * (Math.abs(x) + k.R + 0.006), EYE.y + 0.004, zf + 0.004);
  }
  add(k.bridge, k.frame, 0, EYE.y + 0.002, zf);
  return g;
}

// ---------- Scheletro ----------
// Le gambe dei nuovi personaggi sono più corte (bacino a 0,79 invece di 0,92):
// l'altezza del bacino scritta dalle pose del gioco viene scalata nella matrice.
const HIP_K = 0.79 / 0.92;
const _hp = new THREE.Vector3();
class Hips extends THREE.Group {
  updateMatrix() {
    _hp.copy(this.position); _hp.y *= HIP_K;
    this.matrix.compose(_hp, this.quaternion, this.scale);
    this.matrixWorldNeedsUpdate = true;
  }
}
const I4 = new THREE.Matrix4();
const INV_L = new THREE.Matrix4().makeTranslation(0.095, 0, 0), INV_R = new THREE.Matrix4().makeTranslation(-0.095, 0, 0);
const SLOTS = [['head', 'headS'], ['torso', 'hips'], ['armUL', 'shL'], ['armFL', 'elL'], ['armUR', 'shR'], ['armFR', 'elR'], ['shinL', 'knL'], ['shinR', 'knR']];
function addEyes(r, cs) {
  if (r.eyes) return;
  r.eyes = true;
  if (!EYE_GEO) EYE_GEO = new THREE.SphereGeometry(EYE.r, 20, 14);
  const em = eyeMat(cs.id === 'riccio' || cs.id === 'lama2' ? '#3d2414' : '#5a3818');
  for (const s of [-1, 1]) {
    const e = new THREE.Mesh(EYE_GEO, em);
    e.position.set(s * EYE.x, EYE.y, EYE.z); e.rotation.y = s * 0.12; e.receiveShadow = true;
    r.headS.add(e);
  }
  if (cs.glasses) r.headS.add(glasses(cs.glasses));
}
// aggiunge un livello di dettaglio a tutte le parti del personaggio
function attach(r, G, level, cs) {
  if (r.levels[level]) return;
  r.levels[level] = true;
  addEyes(r, cs);
  for (const [k] of SLOTS) {
    const geo = G[k];
    if (!geo) continue;
    // busto con la pelle: il torace segue il busto, l'orlo dei vestiti e le cosce seguono le gambe
    const m = k === 'torso' ? new THREE.SkinnedMesh(geo, MAT.char) : new THREE.Mesh(geo, MAT.char);
    m.castShadow = true; m.receiveShadow = true; m.customDepthMaterial = DEPTH;
    if (k === 'torso') { m.frustumCulled = false; m.bind(r.skeleton, I4); }
    r.lod[k].addLevel(m, level ? LOD_FAR : 0, 0.08);
  }
}
export function makeToonRig(sp) {
  const cs = SPEC.get(sp.toon);
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const hips = new Hips(); hips.position.y = 0.92; body.add(hips);
  const torso = new THREE.Bone(); hips.add(torso);
  const head = new THREE.Group(); head.position.y = 0.7; torso.add(head);
  const headS = new THREE.Group(); headS.scale.setScalar(1.28); head.add(headS);
  const arm = (x) => { const sh = new THREE.Group(); sh.position.set(x, 0.46, 0); torso.add(sh); const el = new THREE.Group(); el.position.y = -0.24; sh.add(el); return [sh, el]; };
  const leg = (x) => { const hp = new THREE.Bone(); hp.position.set(x, 0, 0); hips.add(hp); const kn = new THREE.Group(); kn.position.y = -0.36; hp.add(kn); return [hp, kn]; };
  const [shL, elL] = arm(-0.215), [shR, elR] = arm(0.215), [hipL, knL] = leg(-0.095), [hipR, knR] = leg(0.095);
  const r = {
    root, body, hips, torso, head, headS, shL, shR, elL, elR, hipL, hipR, knL, knR, spec: sp, ph: Math.random() * 6,
    toon: sp.toon, lod: {}, levels: [false, false],
    skeleton: new THREE.Skeleton([torso, hipL, hipR], [I4.clone(), INV_L.clone(), INV_R.clone()]),
    handDY: 0.035, // oggetti in mano (telefono): la mano è un po' più in alto che nei vecchi personaggi
    fistDY: 0.055, // coltello nel pugno chiuso
    bubbleDY: 0.24, // fumetti più in alto: la testa è più grande
    dirt: [0, -0.304, -0.105, -0.12], // la terra sulla punta della TN dopo il pestone
    logo: [0, -0.02, -0.0305], // insegna Sfamo sul cubo del rider
  };
  for (const [k, parent] of SLOTS) { const l = new THREE.LOD(); r[parent].add(l); r.lod[k] = l; }
  // prima il livello da lontano (si costruisce in un attimo), poi quello da vicino
  for (const level of [1, 0]) {
    const G = DONE.get(keyOf(sp.toon, level));
    if (G) attach(r, G, level, cs);
    else toonLoad(sp.toon, level ? 0 : 0.5, level).then((g) => attach(r, g, level, cs));
  }
  return r;
}
