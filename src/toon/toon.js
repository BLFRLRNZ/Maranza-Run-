import * as THREE from 'three';
import { MAT, DEPTH, bend } from '../materials.js';
import { EYE } from './chars.js';
import { charDef, dripParts } from './drip.js';
import { partNames, meshPart } from './build.js';

/* global __TOON_WORKER__ */
// Personaggi scolpiti (Rider, Studente, Bauscia, Sciura, i tre maranza e quelli col coltello).
// Le mesh si costruiscono all'avvio, in parallelo nei worker; se i worker non si possono usare,
// qui sul thread principale a piccoli passi. Ogni personaggio ha due livelli di dettaglio:
// 0 da vicino e in corsa, 1 solo per chi è lontano (oltre LOD_FAR metri dalla telecamera).
// Il protagonista ne ha un terzo, il 2: il primo piano, più fitto, che si vede quando la telecamera gli sta
// addosso (negozio, scenetta); si costruisce per ultimo e solo per il personaggio in uso.
// L'ombra non la fanno queste mesh ma una copia leggera (la geometria del livello 1) su un piano a parte
// (SHADOW_LAYER, che vede solo la telecamera delle ombre): la mappa delle ombre ha texel di qualche centimetro,
// il dettaglio lì non si vedrebbe, e così ogni personaggio si disegna una volta sola al massimo dettaglio.
// Lo scheletro ha gli stessi nomi dei personaggi del gioco, così pose e animazioni restano quelle di characters.js.

// ---------- Costruzione delle geometrie ----------
const LOD_FAR = 14, LOD_HI = 6;
export const SHADOW_LAYER = 1;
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
  const L = job.L;
  if (!L || L.dead) return;
  L.parts[job.name] = m;
  if (--L.left > 0) return;
  finish(L, job.kk);
}
// si può buttare quello che nessun personaggio in gioco usa: i vestiti (provati e lasciati nel negozio)
// e il primo piano di chiunque
const spare = (L) => (L.drip || L.level === 2) && !(USE.get(L.id) > 0);
function finish(L, kk) {
  const G = makeGeos(L.parts, L.base);
  if (LOAD.get(kk) === L) LOAD.delete(kk);
  if (spare(L)) { dropGeos(G); L.resolve(null); return; }
  DONE.set(kk, G);
  L.resolve(G);
}
// lascia perdere una costruzione che non serve più: le parti ancora in coda non si fanno
function cancel(kk) {
  const L = LOAD.get(kk);
  if (!L || !spare(L)) return;
  L.dead = true;
  LOAD.delete(kk);
  for (let i = QUEUE.length - 1; i >= 0; i--) if (QUEUE[i].L === L) QUEUE.splice(i, 1);
  L.resolve(null);
}
// avvia (o anticipa) la costruzione di un personaggio a un livello di dettaglio; prio più bassa = prima
export function toonLoad(id, prio = 1, level = 0) {
  const kk = keyOf(id, level);
  const G = DONE.get(kk);
  if (G) return Promise.resolve(G);
  let L = LOAD.get(kk);
  if (L) {
    if (prio < L.prio) { L.prio = prio; for (const j of QUEUE) if (j.L === L) j.prio = prio; }
    return L.promise;
  }
  L = { parts: {}, prio, id, level, base: null, drip: id.includes('~'), dead: false };
  L.promise = new Promise((res) => { L.resolve = res; });
  LOAD.set(kk, L);
  const queue = (names) => {
    L.left = names.length;
    if (!names.length) { finish(L, kk); return; }
    for (const name of names) QUEUE.push({ id, level, kk, name, prio: L.prio, n: ++seq, local: false, L });
    pump();
  };
  if (L.drip) {
    // personaggio vestito: prima quello di base, poi solo le parti che i capi cambiano
    const dirty = dripParts(id);
    toonLoad(baseOf(id), prio, level).then((GB) => {
      if (L.dead) return;
      // la base non c'è più (era un primo piano lasciato a metà): niente da fare neanche qui
      if (!GB) { L.dead = true; if (LOAD.get(kk) === L) LOAD.delete(kk); L.resolve(null); return; }
      L.base = GB; queue(partNames(id).filter((n) => dirty.has(n)));
    });
  } else queue(partNames(id));
  return L.promise;
}
const baseOf = (id) => (id.includes('~') ? id.slice(0, id.indexOf('~')) : id);
// quanti personaggi in gioco usano ogni modello (un personaggio vestito conta anche per quello di base, di cui
// riusa le parti): quello che nessuno usa più libera la memoria, i vestiti del tutto e gli altri il primo piano
const USE = new Map();
const use = (id, d) => { USE.set(id, (USE.get(id) || 0) + d); if (id.includes('~')) { const b = baseOf(id); USE.set(b, (USE.get(b) || 0) + d); } };
function dropGeos(G) { for (const k of G.own || []) G[k].dispose(); }
function tidy(id) {
  if (USE.get(id) > 0) return;
  for (const level of id.includes('~') ? [0, 1, 2] : [2]) {
    const kk = keyOf(id, level), G = DONE.get(kk);
    if (G) { dropGeos(G); DONE.delete(kk); }
    cancel(kk);
  }
}
export function releaseRig(r) {
  if (!r || r.released) return;
  r.released = true;
  // chi aspettava che fosse pronto non resta appeso
  if (r._ready) { const f = r._ready; r._ready = null; f(); }
  use(r.toon, -1);
  tidy(r.toon);
  if (r.toon.includes('~')) tidy(baseOf(r.toon));
}
// per le prove: quante parti aspettano, quali personaggi si stanno costruendo, quanti worker
export const toonStats = () => ({ variants: [...DONE.keys()].filter((k) => k.includes('~')).join(' '), hi: [...DONE.keys()].filter((k) => k.endsWith(':2')).join(' '), queue: QUEUE.length, prios: QUEUE.slice(0, 40).map((j) => j.id + ':' + j.name + ':' + j.level + ':' + j.prio).join(' '), load: [...LOAD.keys()].join(' '), workers: workers ? workers.length : 0, busy: workers ? workers.filter((w) => w.job).map((w) => w.job.id + ':' + w.job.name + ':' + w.job.level).join(' ') : '', local });
export const toonPreload = (ids, prio = 1, level = 0) => Promise.all(ids.map((id) => toonLoad(id, prio, level)));

function geo(m) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(m.P, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(m.N, 3, true));
  g.setAttribute('color', new THREE.BufferAttribute(m.C, 3, true));
  g.setIndex(new THREE.BufferAttribute(m.I, 1));
  if (m.M) g.setAttribute('rimN', new THREE.BufferAttribute(m.M, 3, true));
  if (m.E) {
    // righe delle TN: maschera della tomaia + colore delle righe, maschera dell'intersuola + colore dell'aria,
    // maschera della suola + colore dell'intersuola
    const ib = new THREE.InterleavedBuffer(m.E, 12);
    g.setAttribute('shoeA', new THREE.InterleavedBufferAttribute(ib, 4, 0, true));
    g.setAttribute('shoeB', new THREE.InterleavedBufferAttribute(ib, 4, 4, true));
    g.setAttribute('shoeC', new THREE.InterleavedBufferAttribute(ib, 4, 8, true));
  }
  if (m.W) {
    // pelle del busto: 0 = busto, 1 = coscia sinistra, 2 = coscia destra
    const n = m.P.length / 3, si = new Uint8Array(n * 4);
    for (let i = 0; i < n; i++) { si[4 * i + 1] = 1; si[4 * i + 2] = 2; }
    g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(m.W, 4, true));
  }
  g.computeBoundingSphere();
  return g;
}
// arti sinistri: specchio di quelli destri
function mirrorX(g) {
  const m = g.clone();
  const p = m.attributes.position, n = m.attributes.normal, r = m.attributes.rimN;
  for (let i = 0; i < p.count; i++) { p.setX(i, -p.getX(i)); n.setX(i, -n.getX(i)); if (r) r.setX(i, -r.getX(i)); }
  const ix = m.index.array;
  for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; }
  m.computeBoundingSphere();
  return m;
}
// base: per un personaggio vestito, le geometrie del personaggio di base (si rifanno solo le parti in parts);
// own: le geometrie fatte qui, le sole da liberare
function makeGeos(parts, base = null) {
  const G = base ? { ...base } : {}, own = [];
  for (const [k, m] of Object.entries(parts)) if (m) { G[k] = geo(m); own.push(k); }
  for (const k of ['armU', 'armF', 'shin']) {
    if (!parts[k]) continue;
    if (!parts[k + 'R'] && (!base || base[k + 'R'] === base[k])) G[k + 'R'] = G[k];
    G[k + 'L'] = mirrorX(G[k]); own.push(k + 'L');
  }
  if (parts.armFLsrc) { G.armFL = mirrorX(G.armFLsrc); own.push('armFL'); }
  G.own = own;
  return G;
}

// ---------- Occhi e occhiali ----------
const EYES = new Map();
let EYE_GEO = null;
// shade: dietro le lenti scure l'occhio resta in ombra (se no, di lato, spunta un pezzo di bianco)
function eyeMat(iris, shade = false) {
  const key = iris + (shade ? '|ombra' : '');
  let m = EYES.get(key);
  if (m) return m;
  if (shade) {
    m = bend(eyeMat(iris).clone(), true);
    m.color.setRGB(0.1, 0.085, 0.08); m.specular.setHex(0x222222);
    m.userData = { cast: false, receive: true };
    EYES.set(key, m);
    return m;
  }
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
  EYES.set(key, m);
  return m;
}
const GLASS = new Map();
// noArms: niente stanghette (col cappuccio tirato su sono sotto la stoffa e bucherebbero i lati)
function glasses(kind, noArms = false) {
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
  // le lenti scure stanno un po' più vicine alla faccia: di lato si vede meno dietro
  const zf = EYE.z - EYE.r - (kind === 'tonde' ? 0.015 : 0.011), sq = kind === 'sole';
  const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.receiveShadow = true; g.add(m); return m; };
  for (const s of [-1, 1]) {
    const x = s * (kind === 'diva' ? 0.058 : EYE.x);
    const ring = add(k.ring, k.frame, x, EYE.y, zf);
    if (sq) ring.scale.set(1.12, 0.84, 1);
    if (k.lens) { const l = add(k.disc, k.lens, x, EYE.y, zf - 0.001); l.rotation.y = Math.PI; if (sq) l.scale.set(1.12, 0.84, 1); }
    if (noArms) continue;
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

// ---------- Caviglie ----------
// Solo per chi le usa (il protagonista e i tre maranza): lo stinco diventa una mesh con la pelle,
// con tre ossa: ginocchio, caviglia (la scarpa si piega in su e in giù) e punta (la tomaia si può schiacciare).
// Coordinate dello stinco: la suola è a y = -0,43, ANK è il perno della caviglia, TOE la base della punta, sulla suola.
export const ANK = new THREE.Vector3(0, -0.34, 0.015), TOE = new THREE.Vector3(0, -0.43, -0.19);
const sm01 = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// pesi delle tre ossa per un punto dello stinco: sopra il bordo della scarpa il ginocchio, sotto la caviglia,
// davanti la punta
export function legW(y, z, out = [0, 0, 0]) {
  const f = sm01(-0.27, -0.325, y), t = sm01(-0.06, -0.135, z);
  out[0] = 1 - f; out[1] = f * (1 - t); out[2] = f * t;
  return out;
}
function skinLeg(g) {
  if (g.attributes.skinWeight) return g;
  const P = g.attributes.position, n = P.count, si = new Uint8Array(n * 4), sw = new Float32Array(n * 4), w = [0, 0, 0];
  for (let i = 0; i < n; i++) {
    legW(P.getY(i), P.getZ(i), w);
    si[4 * i + 1] = 1; si[4 * i + 2] = 2;
    sw[4 * i] = w[0]; sw[4 * i + 1] = w[1]; sw[4 * i + 2] = w[2];
  }
  g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  return g;
}
function legSkinned(geo, skel, mat) {
  const m = new THREE.SkinnedMesh(skinLeg(geo), mat);
  m.bind(skel, I4);
  // la scarpa piegata o schiacciata resta dentro questa sfera
  const s = geo.boundingSphere.clone(); s.radius += 0.12; m.boundingSphere = s;
  return m;
}
// posizione nel mondo di un punto dello stinco (coordinate a riposo) con i pesi w, come la disegna la pelle
const _m = new THREE.Matrix4(), _q = new THREE.Vector3();
export function legPoint(skel, w, p, out) {
  out.set(0, 0, 0);
  for (let i = 0; i < 3; i++) {
    if (w[i] <= 0) continue;
    _m.multiplyMatrices(skel.bones[i].matrixWorld, skel.boneInverses[i]);
    out.addScaledVector(_q.copy(p).applyMatrix4(_m), w[i]);
  }
  return out;
}
const SLOTS = [['head', 'headS'], ['torso', 'hips'], ['armUL', 'shL'], ['armFL', 'elL'], ['armUR', 'shR'], ['armFR', 'elR'], ['shinL', 'knL'], ['shinR', 'knR']];
function addEyes(r, cs) {
  if (r.eyes) return;
  r.eyes = true;
  if (!EYE_GEO) EYE_GEO = new THREE.SphereGeometry(EYE.r, 20, 14);
  const em = eyeMat(cs.id === 'riccio' || cs.id === 'lama2' ? '#3d2414' : '#5a3818', cs.glasses === 'sole' || cs.glasses === 'diva');
  for (const s of [-1, 1]) {
    const e = new THREE.Mesh(EYE_GEO, em);
    e.position.set(s * EYE.x, EYE.y, EYE.z); e.rotation.y = s * 0.12; e.receiveShadow = true;
    r.headS.add(e);
  }
  if (cs.glasses) r.headS.add(glasses(cs.glasses, !!cs.hoodUp));
}
// la mesh di una parte: busto con la pelle (il torace segue il busto, l'orlo dei vestiti e le cosce seguono
// le gambe), stinchi con la pelle solo per chi ha le caviglie
function partMesh(r, k, geo) {
  const skel = (k === 'shinL' || k === 'shinR') && r['skel' + k[4]];
  const m = k === 'torso' ? new THREE.SkinnedMesh(geo, MAT.char) : skel ? legSkinned(geo, skel, MAT.char) : new THREE.Mesh(geo, MAT.char);
  m.customDepthMaterial = DEPTH;
  if (k === 'torso') { m.frustumCulled = false; m.bind(r.skeleton, I4); }
  return m;
}
// aggiunge un livello di dettaglio a tutte le parti del personaggio
function attach(r, G, level, cs) {
  if (!G || r.levels[level] || r.released) return;
  r.levels[level] = true;
  if (r._ready) { const f = r._ready; r._ready = null; Promise.resolve().then(f); }
  addEyes(r, cs);
  for (const [k, parent] of SLOTS) {
    const geo = G[k];
    if (!geo) continue;
    // queste mesh si vedono e ricevono l'ombra; a farla è la copia leggera qui sotto
    const m = partMesh(r, k, geo);
    m.castShadow = false; m.receiveShadow = true; m.userData.noCast = true;
    const lod = r.lod[k];
    if (level === 2) {
      // il primo piano prende il posto più vicino: il livello normale comincia da LOD_HI
      for (const lv of lod.levels) if (lv.distance === 0) lv.distance = LOD_HI;
      lod.addLevel(m, 0, 0.08);
    } else lod.addLevel(m, level ? LOD_FAR : r.levels[2] ? LOD_HI : 0, 0.08);
    if (level === 1) {
      const sh = partMesh(r, k, geo);
      sh.castShadow = true; sh.receiveShadow = false; sh.userData.shadowOnly = true;
      sh.layers.set(SHADOW_LAYER);
      r[parent].add(sh);
    }
  }
}
// opts.ankles: caviglie e punta delle scarpe mobili (protagonista e maranza che inseguono);
// opts.prio: priorità della costruzione (più bassa = prima: il protagonista, che nel negozio prova i capi, passa avanti);
// opts.closeUp: anche il primo piano (livello 2), per chi viene inquadrato da vicino
export function makeToonRig(sp, opts = {}) {
  const cs = charDef(sp.toon);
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
    toon: sp.toon, lod: {}, levels: [false, false], ready: null, _ready: null,
    skeleton: new THREE.Skeleton([torso, hipL, hipR], [I4.clone(), INV_L.clone(), INV_R.clone()]),
    handDY: 0.035, // oggetti in mano (telefono): la mano è un po' più in alto che nei vecchi personaggi
    fistDY: 0.055, // coltello nel pugno chiuso
    bubbleDY: 0.24, // fumetti più in alto: la testa è più grande
    dirt: [0, -0.304, -0.105, -0.12], // la terra sulla punta della TN dopo il pestone
    logo: [0, -0.02, -0.0305], // insegna Sfamo sul cubo del rider
  };
  if (opts.ankles) {
    for (const s of ['L', 'R']) {
      const kn = r['kn' + s], an = new THREE.Bone(), to = new THREE.Bone();
      an.position.copy(ANK); kn.add(an); to.position.copy(TOE).sub(ANK); an.add(to);
      r['an' + s] = an; r['to' + s] = to;
      r['skel' + s] = new THREE.Skeleton([kn, an, to], [new THREE.Matrix4(), new THREE.Matrix4().makeTranslation(-ANK.x, -ANK.y, -ANK.z), new THREE.Matrix4().makeTranslation(-TOE.x, -TOE.y, -TOE.z)]);
    }
  }
  for (const [k, parent] of SLOTS) { const l = new THREE.LOD(); r[parent].add(l); r.lod[k] = l; }
  use(sp.toon, 1);
  r.ready = new Promise((res) => { r._ready = res; });
  // prima il livello da lontano (si costruisce in un attimo), poi quello da vicino; il primo piano per ultimo,
  // dopo i modelli che servono subito a tutti (priorità 1,5: vedi l'avvio in main.js)
  for (const level of opts.closeUp ? [1, 0, 2] : [1, 0]) {
    const G = DONE.get(keyOf(sp.toon, level));
    if (G) attach(r, G, level, cs);
    else toonLoad(sp.toon, level === 2 ? 1.5 : (level ? 0 : 0.5) + (opts.prio || 0), level).then((g) => attach(r, g, level, cs));
  }
  return r;
}

// ---------- Terra sulla TN pestata ----------
// Impronta di fango della suola del protagonista sulla punta della scarpa sinistra del Capo: un decal che
// segue la forma della scarpa (i triangoli della punta visti dall'alto, con una texture disegnata qui),
// più qualche grumo di terra in rilievo. Costruita una volta per personaggio, appesa alla mesh vicina.
const DIRT = new Map();
const DX0 = -0.085, DX1 = 0.085, DZ0 = -0.27, DZ1 = -0.02;
function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
function dirtTexture() {
  // a sinistra l'impronta vista dall'alto (x, z), a destra il fango schiacciato fuori sui fianchi (z, distanza dal bordo)
  const S = 512, cv = document.createElement('canvas'); cv.width = 2 * S; cv.height = S;
  const g = cv.getContext('2d'), R = rng(7);
  const X = (x) => ((x - DX0) / (DX1 - DX0)) * S, Y = (z) => (1 - (z - DZ0) / (DZ1 - DZ0)) * S;
  const ppm = S / (DX1 - DX0);
  const ring = (rx, ry, k, jag) => {
    g.beginPath();
    for (let i = 0; i <= 72; i++) {
      const a = (i / 72) * Math.PI * 2, wob = 1 + jag * (0.07 * Math.sin(a * 5 + k) + 0.05 * Math.sin(a * 11 + 2 * k) + 0.06 * (R() - 0.5));
      const px = Math.cos(a) * rx * wob, py = Math.sin(a) * ry * wob * (Math.sin(a) > 0 ? 1 : 0.92);
      if (i) g.lineTo(px, py); else g.moveTo(px, py);
    }
  };
  g.save();
  g.translate(X(0.004), Y(-0.15)); g.rotate(0.28);
  const L = 0.16 * ppm, Wd = 0.092 * ppm;
  // alone di polvere chiara, poi il fango (più scuro e pieno al centro)
  for (const [k, col, al] of [[1.25, '#9a8670', 0.32], [1.08, '#6a5442', 0.82], [0.99, '#4a3a2b', 0.95], [0.7, '#382a1e', 0.5]]) { g.fillStyle = col; g.globalAlpha = al; ring((Wd / 2) * k, (L / 2) * k, k * 3, 1); g.fill(); }
  g.globalAlpha = 1;
  // battistrada a spina di pesce: barrette scure in rilievo e solchi di fango più chiaro
  g.save(); ring(Wd * 0.44, L * 0.46, 1, 0.3); g.clip();
  const step = 0.0088 * ppm;
  for (let y = -L * 0.6, n = 0; y < L * 0.6; y += step, n++) {
    g.fillStyle = '#26190f'; g.globalAlpha = 0.88;
    g.beginPath(); g.moveTo(-Wd * 0.6, y); g.lineTo(0, y - step * 0.55); g.lineTo(Wd * 0.6, y); g.lineTo(Wd * 0.6, y + step * 0.44); g.lineTo(0, y - step * 0.11); g.lineTo(-Wd * 0.6, y + step * 0.44); g.closePath(); g.fill();
    g.fillStyle = '#8d7860'; g.globalAlpha = 0.5;
    g.beginPath(); g.moveTo(-Wd * 0.6, y + step * 0.5); g.lineTo(0, y - step * 0.05); g.lineTo(Wd * 0.6, y + step * 0.5); g.lineTo(Wd * 0.6, y + step * 0.6); g.lineTo(0, y + step * 0.05); g.lineTo(-Wd * 0.6, y + step * 0.6); g.closePath(); g.fill();
  }
  // il tacchetto tondo al centro della pianta
  g.globalAlpha = 0.8; g.strokeStyle = '#21160d'; g.lineWidth = 0.003 * ppm; g.beginPath(); g.arc(0, -L * 0.12, 0.016 * ppm, 0, Math.PI * 2); g.stroke();
  g.restore();
  g.strokeStyle = '#20150c'; g.lineWidth = 0.0035 * ppm; g.globalAlpha = 0.75; ring(Wd * 0.43, L * 0.45, 1, 0.25); g.stroke(); g.globalAlpha = 1;
  // strisciate dove il piede ha girato, schizzi e luccichii del fango umido
  for (let k = 0; k < 7; k++) {
    const sx = (R() - 0.5) * Wd * 0.9, sy = L * (0.25 + R() * 0.3) * (R() < 0.5 ? -1 : 1);
    g.strokeStyle = R() < 0.5 ? '#5a412b' : '#3a2819'; g.globalAlpha = 0.35 + R() * 0.3; g.lineWidth = (0.002 + R() * 0.004) * ppm; g.lineCap = 'round';
    g.beginPath(); g.moveTo(sx, sy); g.quadraticCurveTo(sx + (R() - 0.5) * 30, sy + Math.sign(sy) * 40, sx + (R() - 0.5) * 60, sy + Math.sign(sy) * (60 + R() * 40)); g.stroke();
  }
  for (let k = 0; k < 80; k++) {
    const a = R() * Math.PI * 2, d = 0.55 + R() * 0.6, r = (0.0007 + R() * 0.0024) * ppm;
    g.fillStyle = R() < 0.6 ? '#4a3524' : '#7b5d40'; g.globalAlpha = 0.55 + R() * 0.4;
    g.beginPath(); g.ellipse(Math.cos(a) * Wd * d * 0.6, Math.sin(a) * L * d * 0.6, r, r * (0.6 + R() * 0.6), R() * 3, 0, Math.PI * 2); g.fill();
  }
  for (let k = 0; k < 16; k++) {
    g.fillStyle = '#fff3dc'; g.globalAlpha = 0.16 + R() * 0.2;
    g.beginPath(); g.ellipse((R() - 0.5) * Wd * 0.7, (R() - 0.5) * L * 0.7, (0.001 + R() * 0.002) * ppm, (0.0006 + R() * 0.001) * ppm, R() * 3, 0, Math.PI * 2); g.fill();
  }
  g.restore();
  // fianchi: fango spremuto fuori dal bordo (u lungo la scarpa, v = distanza sotto il bordo) con qualche goccia
  g.save(); g.translate(S, 0);
  const U = (z) => ((z - DZ0) / (DZ1 - DZ0)) * S, V = (d) => (d / SIDE_D) * S;
  for (let k = 0; k < 26; k++) {
    const z = -0.23 + R() * 0.15, w = (0.006 + R() * 0.016) * ppm, h = V(0.004 + R() * 0.012);
    g.fillStyle = R() < 0.55 ? '#4a3a2b' : '#64503e'; g.globalAlpha = 0.75 + R() * 0.2;
    g.beginPath(); g.ellipse(U(z), V(0.002), w, h, 0, 0, Math.PI * 2); g.fill();
    if (R() < 0.45) {
      // goccia che cola
      const dl = V(0.008 + R() * 0.014), dw = w * (0.18 + R() * 0.15);
      g.fillRect(U(z) - dw / 2, V(0.002), dw, dl); g.beginPath(); g.arc(U(z), V(0.002) + dl, dw * 0.75, 0, Math.PI * 2); g.fill();
    }
  }
  for (let k = 0; k < 40; k++) { g.fillStyle = '#4a3524'; g.globalAlpha = 0.5 + R() * 0.4; g.beginPath(); g.arc(U(-0.24 + R() * 0.19), V(0.003 + R() * 0.02), (0.0006 + R() * 0.0016) * ppm, 0, Math.PI * 2); g.fill(); }
  g.restore();
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
const SIDE_D = 0.04;
function dirtDecal(src) {
  const P = src.attributes.position, N = src.attributes.normal, I = src.index;
  // altezza del bordo della tomaia lungo la scarpa: il punto più alto vicino alla linea di mezzo
  const BIN = 0.006, top = new Map();
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i);
    if (Math.abs(x) > 0.025 || y > -0.27 || z < DZ0 || z > DZ1) continue;
    const b = Math.round(z / BIN); top.set(b, Math.max(top.get(b) ?? -9, y));
  }
  const edge = (z) => { const b = Math.round(z / BIN); return top.get(b) ?? top.get(b - 1) ?? top.get(b + 1) ?? -0.31; };
  const pos = [], nor = [], uv = [], v = [0, 0, 0];
  const push = (i, u, w) => {
    const nx = N.getX(i), ny = N.getY(i), nz = N.getZ(i), o = 0.0011;
    pos.push(P.getX(i) + nx * o, P.getY(i) + ny * o, P.getZ(i) + nz * o); nor.push(nx, ny, nz); uv.push(u, w);
  };
  for (let t = 0; t < I.count; t += 3) {
    let topOk = true, sideOk = true;
    for (let q = 0; q < 3; q++) {
      const i = I.getX(t + q); v[q] = i;
      const x = P.getX(i), y = P.getY(i), z = P.getZ(i), ny = N.getY(i), nx = Math.abs(N.getX(i));
      const inZ = z > DZ0 && z < DZ1;
      topOk = topOk && inZ && x > DX0 && x < DX1 && y > -0.398 && y < -0.27 && ny > 0.12;
      const d = edge(z) - y;
      sideOk = sideOk && inZ && z > -0.245 && z < -0.07 && nx > 0.3 && ny <= 0.12 && d > -0.004 && d < SIDE_D;
    }
    // sopra: impronta (metà sinistra della texture); sui fianchi: fango spremuto (metà destra)
    if (topOk) for (const i of v) push(i, 0.5 * (P.getX(i) - DX0) / (DX1 - DX0), (P.getZ(i) - DZ0) / (DZ1 - DZ0));
    else if (sideOk) for (const i of v) push(i, 0.5 + 0.5 * (P.getZ(i) - DZ0) / (DZ1 - DZ0), 1 - Math.max(0, edge(P.getZ(i)) - P.getY(i)) / SIDE_D);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeBoundingSphere();
  return g;
}
// grumi di terra appoggiati sulla scarpa, vicino al centro dell'impronta (una sola geometria)
function dirtClumps(decal) {
  const P = decal.attributes.position, N = decal.attributes.normal, R = rng(11);
  const pick = [];
  for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i); if (Math.abs(x - 0.004) < 0.035 && Math.abs(z + 0.15) < 0.055) pick.push(i); }
  if (!pick.length) return null;
  const ico = new THREE.IcosahedronGeometry(1, 1), src = ico.index ? ico.toNonIndexed() : ico;
  const p = src.attributes.position;
  for (let i = 0; i < p.count; i++) { const k = 0.8 + 0.4 * Math.sin(p.getX(i) * 7.1 + p.getY(i) * 3.3) * Math.cos(p.getZ(i) * 5.7); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); }
  src.computeVertexNormals();
  const n = src.attributes.normal, pos = [], nor = [], o = new THREE.Object3D(), N3 = new THREE.Matrix3(), v = new THREE.Vector3();
  for (let k = 0; k < 9; k++) {
    const i = pick[Math.floor(R() * pick.length)];
    const s = k === 0 ? 0.011 : 0.0028 + R() * 0.0045;
    o.position.set(P.getX(i), P.getY(i), P.getZ(i));
    o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(N.getX(i), N.getY(i), N.getZ(i)));
    o.scale.set(s * (1 + R() * 0.5), s * (k === 0 ? 0.32 : 0.6), s * (1 + R() * 0.5));
    o.rotateY(R() * 6); o.updateMatrix(); N3.getNormalMatrix(o.matrix);
    for (let j = 0; j < p.count; j++) {
      v.fromBufferAttribute(p, j).applyMatrix4(o.matrix); pos.push(v.x, v.y, v.z);
      v.fromBufferAttribute(n, j).applyMatrix3(N3).normalize(); nor.push(v.x, v.y, v.z);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.computeBoundingSphere();
  const mat = bend(new THREE.MeshPhongMaterial({ color: 0x4a3423, shininess: 30, specular: 0x2a2018 }), true);
  mat.userData = { cast: false, receive: true };
  return { geo: g, mat };
}
export function makeShoeDirt(r) {
  const g = new THREE.Group();
  const build = () => {
    const lv = r.lod.shinL && r.lod.shinL.levels.find((l) => l.distance === 0);
    if (!lv || g.parent) return !!g.parent;
    let D = DIRT.get(r.toon);
    if (!D) {
      const geo = dirtDecal(lv.object.geometry);
      const mat = bend(new THREE.MeshPhongMaterial({ map: dirtTexture(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, shininess: 22, specular: 0x241c14 }), true);
      mat.userData = { cast: false, receive: true };
      D = { geo, mat, clumps: dirtClumps(geo) };
      DIRT.set(r.toon, D);
    }
    // con le caviglie il fango segue la scarpa che si piega e si schiaccia
    const mk = (geo, mat) => (r.skelL ? legSkinned(geo, r.skelL, mat) : new THREE.Mesh(geo, mat));
    const m = mk(D.geo, D.mat); m.renderOrder = 3; m.receiveShadow = true;
    g.add(m);
    if (D.clumps) { const c = mk(D.clumps.geo, D.clumps.mat); c.receiveShadow = true; g.add(c); }
    lv.object.add(g);
    return true;
  };
  if (!build()) toonLoad(r.toon, 0.5, 0).then(build);
  return g;
}
