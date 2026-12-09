import * as THREE from 'three';
import { M, PRIM, capsuleLo } from './geo.js';
import { MAT, bend } from './materials.js';
import { mkTex, SIGN, signUV } from './textures.js';

// Tram da cartone: carrozzeria a saponetta (angoli e tetto tondi), fari tondi, pantografo.
// Ingombro come il vecchio tram a scatola: 2,3 × 13 m, tetto a 3,3 m.

// ---------- Forma ----------
// pianta: rettangolo con gli angoli molto tondi; profilo: fianchi dritti, appena rientranti in alto, tetto bombato
const A = 1.15, BL = 6.5, RC = 0.95;
const Y0 = 0.36, BELT = 1.36, ROOF = 3.28, RB = 0.26, RR = 0.5, TH = 0.07, YR = ROOF - RR;
// lunghezze d'arco sul mezzo contorno, da metà del retro a metà del muso (lato destro)
const QA = RC * Math.PI / 2, S1 = A - RC, S2 = S1 + QA, S3 = S2 + 2 * (BL - RC), S4 = S3 + QA, SH = S4 + (A - RC);
// la carrozzeria è "srotolata" sulla texture: u segue il contorno (più spazio a muso e retro, che si vedono da vicino),
// v segue l'altezza
const UB = 0.14, UF = 0.72;
function tramU(s) {
  if (s <= S2) return (s / S2) * UB;
  if (s <= S3) return UB + ((s - S2) / (S3 - S2)) * (UF - UB);
  return UF + ((s - S3) / (SH - S3)) * (1 - UF);
}
const vOf = (y) => (y - Y0) / (ROOF - Y0);
// punto del contorno in pianta (lato destro) alla lunghezza d'arco s, con la normale verso l'esterno
function planAt(s) {
  if (s <= S1) return { x: s, z: -BL, nx: 0, nz: -1 };
  if (s <= S2) { const t = -Math.PI / 2 + (s - S1) / RC; return { x: A - RC + RC * Math.cos(t), z: -BL + RC + RC * Math.sin(t), nx: Math.cos(t), nz: Math.sin(t) }; }
  if (s <= S3) return { x: A, z: -BL + RC + (s - S2), nx: 1, nz: 0 };
  if (s <= S4) { const t = (s - S3) / RC; return { x: A - RC + RC * Math.cos(t), z: BL - RC + RC * Math.sin(t), nx: Math.cos(t), nz: Math.sin(t) }; }
  return { x: SH - s, z: BL, nx: 0, nz: 1 };
}
// campioni lungo il mezzo contorno: fitti sugli angoli, circa uno al metro sul fianco (il mondo curvo piega i vertici)
function planSamples() {
  const out = [0];
  for (let i = 0; i <= 10; i++) out.push(S1 + (QA * i) / 10);
  for (let i = 1; i < 12; i++) out.push(S2 + ((S3 - S2) * i) / 12);
  for (let i = 0; i <= 10; i++) out.push(S3 + (QA * i) / 10);
  out.push(SH);
  return out;
}
// profilo [rientro, altezza] dal fondo al tetto
function profile() {
  const P = [];
  for (let i = 0; i <= 5; i++) { const t = (i / 5) * Math.PI / 2; P.push([RB - RB * Math.sin(t), Y0 + RB - RB * Math.cos(t)]); }
  P.push([0, 0.86], [0, BELT]);
  for (let i = 1; i <= 4; i++) { const k = i / 4; P.push([TH * k * k, BELT + (YR - BELT) * k]); }
  for (let i = 1; i <= 8; i++) { const t = (i / 8) * Math.PI / 2; P.push([TH + RR - RR * Math.cos(t), YR + RR * Math.sin(t)]); }
  return P;
}
// rientro del profilo all'altezza y (per appoggiare i pezzi sulla carrozzeria)
function insetAt(y) {
  if (y <= BELT) return 0;
  if (y <= YR) { const k = (y - BELT) / (YR - BELT); return TH * k * k; }
  const d = Math.min(RR, y - YR);
  return TH + RR - Math.sqrt(RR * RR - d * d);
}

// ---------- Texture ----------
const OR = '#f7931e', ORL = '#ffb347', CREAM = '#fff1d2', SKIRT = '#4b4541', ROOFC = '#dcd8cf', OUT = '#1d2328';
function rrect(x, X, Y, W, H, r) {
  x.beginPath();
  x.moveTo(X + r, Y); x.arcTo(X + W, Y, X + W, Y + H, r); x.arcTo(X + W, Y + H, X, Y + H, r);
  x.arcTo(X, Y + H, X, Y, r); x.arcTo(X, Y, X + W, Y, r); x.closePath();
}
function paintTram() {
  const W = 2048, H = 256, c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d');
  const X = (s) => tramU(s) * W, Yp = (y) => (1 - vOf(y)) * H;
  const zS = (z) => S2 + (z + BL - RC);           // lunghezza d'arco di un punto del fianco
  // carrozzeria arancione con una luce morbida sotto la fascia
  const g = x.createLinearGradient(0, Yp(2.9), 0, Yp(0.8));
  g.addColorStop(0, '#f08a17'); g.addColorStop(0.62, OR); g.addColorStop(0.8, ORL); g.addColorStop(1, '#ec8416');
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  // tetto chiaro con il filo crema sulla curva
  x.fillStyle = ROOFC; x.fillRect(0, 0, W, Yp(3.02));
  x.fillStyle = CREAM; x.fillRect(0, Yp(3.02), W, Yp(2.97) - Yp(3.02));
  // fascia crema e gonna scura in basso
  x.fillStyle = CREAM; x.fillRect(0, Yp(1.44), W, Yp(1.3) - Yp(1.44));
  x.fillStyle = 'rgba(120,60,10,0.35)'; x.fillRect(0, Yp(1.3), W, 2);
  x.fillStyle = SKIRT; x.fillRect(0, Yp(0.78), W, H - Yp(0.78));
  x.fillStyle = '#6a625b'; x.fillRect(0, Yp(0.8), W, Yp(0.76) - Yp(0.8));
  const glass = (X0, Y0p, Wp, Hp, r, kind) => {
    rrect(x, X0, Y0p, Wp, Hp, r);
    const gg = x.createLinearGradient(0, Y0p, 0, Y0p + Hp);
    if (kind === 'front') { gg.addColorStop(0, '#9fc3da'); gg.addColorStop(0.55, '#4b6b84'); gg.addColorStop(1, '#22313d'); }
    else { gg.addColorStop(0, '#6f8fa8'); gg.addColorStop(1, '#24323e'); }
    x.save(); x.fillStyle = gg; x.fill(); x.clip();
    // passeggeri (sagome scure) e riflessi in diagonale
    if (kind === 'side') {
      x.fillStyle = 'rgba(20,28,36,0.55)';
      for (let k = 0; k < 2; k++) if (Math.random() < 0.7) {
        const px = X0 + Wp * (0.22 + 0.56 * Math.random()), py = Y0p + Hp * (0.5 + 0.1 * Math.random());
        x.beginPath(); x.arc(px, py, Hp * 0.14, 0, Math.PI * 2); x.fill();
        rrect(x, px - Hp * 0.24, py + Hp * 0.15, Hp * 0.48, Hp * 0.6, Hp * 0.18); x.fill();
      }
    }
    x.fillStyle = 'rgba(255,255,255,0.22)';
    for (const [o, w] of [[0.15, 0.13], [0.36, 0.05]]) {
      x.beginPath(); x.moveTo(X0 + Wp * o, Y0p + Hp); x.lineTo(X0 + Wp * (o + w), Y0p + Hp); x.lineTo(X0 + Wp * (o + w) + Hp * 0.7, Y0p); x.lineTo(X0 + Wp * o + Hp * 0.7, Y0p); x.closePath(); x.fill();
    }
    x.restore();
    rrect(x, X0, Y0p, Wp, Hp, r); x.lineWidth = 3; x.strokeStyle = OUT; x.stroke();
  };
  const win = (s0, s1, y0, y1, kind = 'side', r = 0.12) => {
    const X0 = X(s0), X1 = X(s1), py0 = Yp(y1), py1 = Yp(y0);
    glass(X0, py0, X1 - X0, py1 - py0, Math.min((X1 - X0) / 2, (py1 - py0) / 2, r * (H / (ROOF - Y0))), kind);
  };
  // fianco: finestrini e due porte doppie
  for (const [z0, z1] of [[-5.32, -3.62], [-1.8, 0.05], [0.2, 2.05], [3.86, 5.42]]) win(zS(z0), zS(z1), 1.52, 2.52);
  for (const zc of [-2.7, 2.95]) {
    const s0 = zS(zc - 0.72), s1 = zS(zc + 0.72), py0 = Yp(2.64), py1 = Yp(Y0 + 0.13);
    rrect(x, X(s0), py0, X(s1) - X(s0), py1 - py0, 10);
    x.fillStyle = '#e57f14'; x.fill(); x.lineWidth = 3; x.strokeStyle = OUT; x.stroke();
    for (const [a, b] of [[s0, (s0 + s1) / 2], [(s0 + s1) / 2, s1]]) {
      const m = (b - a) * 0.13;
      win(a + m, b - m, 0.98, 2.5, 'door', 0.1);
      win(a + m, b - m, 0.6, 0.86, 'door', 0.06);
    }
    x.fillStyle = OUT; x.fillRect(X((s0 + s1) / 2) - 1.5, py0, 3, py1 - py0);
    // pulsante di apertura
    x.fillStyle = '#3ccf6e'; x.beginPath(); x.arc(X(s1) + 14, Yp(1.22), 6, 0, Math.PI * 2); x.fill();
    x.lineWidth = 2; x.strokeStyle = OUT; x.stroke();
  }
  // lunotto e parabrezza panoramico che girano sugli angoli (al centro non c'è bordo: proseguono a specchio)
  { const X1 = X(1.1), py0 = Yp(2.6), py1 = Yp(1.52); glass(-60, py0, X1 + 60, py1 - py0, 22, 'side'); }
  { const X0 = X(S3 + 0.3), py0 = Yp(2.78), py1 = Yp(1.45); glass(X0, py0, W + 80 - X0, py1 - py0, 30, 'front'); }
  // filo scuro tra carrozzeria e tetto per staccare le forme
  x.fillStyle = 'rgba(60,30,5,0.35)'; x.fillRect(0, Yp(2.97), W, 2);
  return mkTex(c, { repeat: false });
}
let MAT_TRAM = null;
function tramMat() {
  if (!MAT_TRAM) {
    MAT_TRAM = bend(new THREE.MeshLambertMaterial({ map: paintTram(), vertexColors: true }));
    MAT_TRAM.userData.cast = true; MAT_TRAM.userData.receive = true;
  }
  return MAT_TRAM;
}

// ---------- Carrozzeria ----------
function bodyGeo() {
  // anello completo: lato destro dal retro al muso, poi il sinistro (a specchio) dal muso al retro
  const half = planSamples().map((s) => ({ ...planAt(s), s }));
  const ring = half.slice();
  for (let i = half.length - 2; i >= 1; i--) { const p = half[i]; ring.push({ ...p, x: -p.x, nx: -p.nx }); }
  const prof = profile();
  const pn = prof.map((p, j) => {
    const a = prof[Math.max(0, j - 1)], b = prof[Math.min(prof.length - 1, j + 1)];
    const dr = -(b[0] - a[0]), dy = b[1] - a[1], l = Math.hypot(dr, dy) || 1;
    return [dy / l, -dr / l];
  });
  const pos = [], nor = [], uv = [], idx = [];
  const NR = ring.length, NP = prof.length;
  for (let i = 0; i <= NR; i++) {
    const r = ring[i % NR];
    for (let j = 0; j < NP; j++) {
      const [o, y] = prof[j], [nr, ny] = pn[j];
      pos.push(r.x - r.nx * o, y, r.z - r.nz * o);
      nor.push(r.nx * nr, ny, r.nz * nr);
      uv.push(tramU(r.s), vOf(y));
    }
  }
  for (let i = 0; i < NR; i++) for (let j = 0; j < NP - 1; j++) {
    const a = i * NP + j, b = (i + 1) * NP + j, cc = b + 1, d = a + 1;
    idx.push(a, d, cc, a, cc, b);
  }
  // tetto: ventaglio dal centro
  const top = pos.length / 3, [oT, yT] = prof[NP - 1];
  pos.push(0, yT, 0); nor.push(0, 1, 0); uv.push(0.5, 1);
  for (let i = 0; i < NR; i++) { const r = ring[i]; pos.push(r.x - r.nx * oT, yT, r.z - r.nz * oT); nor.push(0, 1, 0); uv.push(tramU(r.s), 1); }
  for (let i = 0; i < NR; i++) idx.push(top, top + 1 + ((i + 1) % NR), top + 1 + i);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  // un po' più scuro in basso (ombra morbida sotto la cintura)
  g.userData.shade = (px, py) => 0.78 + 0.22 * Math.min(1, Math.max(0, (py - Y0) / 0.9));
  return g;
}
// listello tondo che segue il contorno (paraurti, profilo della fascia): mezzo cilindro di raggio r all'altezza yc
function stripGeo(sA, sB, yc, r, out = 0) {
  const n = Math.max(2, Math.ceil((sB - sA) / 0.25));
  const pts = [];
  for (let i = 0; i <= n; i++) pts.push(sA + ((sB - sA) * i) / n);
  const ring = pts.map((s) => ({ ...planAt(s), o: insetAt(yc) }));
  // lato sinistro a specchio
  const left = ring.map((p) => ({ ...p, x: -p.x, nx: -p.nx }));
  const pos = [], nor = [], idx = [];
  const NK = 6;
  const sweep = (line, flip) => {
    const base = pos.length / 3;
    for (const p of line) for (let k = 0; k <= NK; k++) {
      const f = -Math.PI / 2 + (k / NK) * Math.PI, c = Math.cos(f), sn = Math.sin(f);
      const ox = p.x - p.nx * p.o, oz = p.z - p.nz * p.o;
      pos.push(ox + p.nx * (out + r * c), yc + r * sn, oz + p.nz * (out + r * c));
      nor.push(p.nx * c, sn, p.nz * c);
    }
    for (let i = 0; i < line.length - 1; i++) for (let k = 0; k < NK; k++) {
      const a = base + i * (NK + 1) + k, b = a + NK + 1;
      if (!flip) idx.push(a, a + 1, b + 1, a, b + 1, b); else idx.push(a, b + 1, a + 1, a, b, b + 1);
    }
  };
  sweep(ring, false); sweep(left, true);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
  g.setIndex(idx);
  return g;
}

// ---------- Pezzi ----------
const _q = new THREE.Quaternion(), _u = new THREE.Vector3(0, 1, 0), _d = new THREE.Vector3(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
// matrice che allinea l'asse y di una primitiva alla direzione (dx,dy,dz)
function along(px, py, pz, dx, dy, dz, sx, sy, sz = sx) {
  _d.set(dx, dy, dz).normalize(); _q.setFromUnitVectors(_u, _d);
  return new THREE.Matrix4().compose(_p.set(px, py, pz), _q, _s.set(sx, sy, sz));
}
// tubo tra due punti
function tube(b, p, q, r) {
  const dx = q[0] - p[0], dy = q[1] - p[1], dz = q[2] - p[2], L = Math.hypot(dx, dy, dz);
  b.add(capsuleLo(r, L), along((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2, dx, dy, dz, 1, 1, 1));
}
// punto del muso (front=1) o del retro (front=-1) alla x data, all'altezza y, con la normale
function nosePoint(xv, y, front) {
  const t = Math.acos(Math.min(1, Math.max(0, (Math.abs(xv) - (A - RC)) / RC)));
  const o = insetAt(y);
  const nx = Math.cos(t) * Math.sign(xv), nz = Math.sin(t) * front;
  const px = Math.sign(xv) * (A - RC + RC * Math.cos(t)), pz = front * (BL - RC + RC * Math.sin(t));
  return { x: px - nx * o, y, z: pz - nz * o, nx, nz };
}

export function buildTram(B) {
  B.get(tramMat()).color('#ffffff').add(bodyGeo());
  const pr = B.get(MAT.prop), gl = B.get(MAT.glow);
  // telaio sotto la cassa, carrelli e ruote che spuntano sotto la gonna
  pr.color('#24221f'); pr.box(-0.98, 0.14, -5.7, 0.98, Y0 + 0.12, 5.7, 'px nx pz nz');
  for (const zb of [-3.9, 3.9]) {
    pr.color('#34312d'); pr.add(PRIM.box, M(0, 0.33, zb, 0, 0, 0, 1.86, 0.2, 2.3));
    for (const za of [-0.75, 0.75]) for (const sx of [-1, 1]) {
      const wz = zb + za, wx = sx * 0.88;
      pr.color('#2a2827'); pr.add(PRIM.cylLo, M(wx, 0.31, wz, 0, 0, Math.PI / 2, 0.31, 0.13, 0.31));
      pr.color('#8f8a84'); pr.add(PRIM.cylLo, M(wx + sx * 0.012, 0.31, wz, 0, 0, Math.PI / 2, 0.17, 0.13, 0.17));
      pr.color('#d5d0c8'); pr.add(PRIM.cylLo, M(wx + sx * 0.025, 0.31, wz, 0, 0, Math.PI / 2, 0.065, 0.13, 0.065));
    }
  }
  // paraurti tondi davanti e dietro, listello in rilievo sulla fascia crema
  pr.color('#2e2c2a'); pr.add(stripGeo(S3 - 0.15, SH, 0.52, 0.09, 0.02)); pr.add(stripGeo(0, S2 + 0.15, 0.52, 0.09, 0.02));
  pr.color('#fff4da'); pr.add(stripGeo(0, SH, 1.37, 0.035, 0));
  // fari tondi (occhioni) e luci posteriori
  for (const sx of [-1, 1]) {
    const f = nosePoint(sx * 0.6, 0.98, 1);
    pr.color('#262626'); pr.add(PRIM.cyl, along(f.x + f.nx * 0.01, f.y, f.z + f.nz * 0.01, f.nx, 0, f.nz, 0.25, 0.06, 0.25));
    pr.color('#eeeeee'); pr.add(PRIM.cyl, along(f.x + f.nx * 0.04, f.y, f.z + f.nz * 0.04, f.nx, 0, f.nz, 0.2, 0.06, 0.2));
    gl.color('#fff7d6'); gl.add(PRIM.sph, along(f.x + f.nx * 0.07, f.y, f.z + f.nz * 0.07, f.nx, 0, f.nz, 0.155, 0.06, 0.155));
    gl.color('#ffffff'); gl.add(PRIM.sphLo, M(f.x + f.nx * 0.12 - sx * 0.04, f.y + 0.06, f.z + f.nz * 0.12, 0, 0, 0, 0.04));
    const r = nosePoint(sx * 0.62, 0.98, -1);
    pr.color('#262626'); pr.add(PRIM.cyl, along(r.x + r.nx * 0.01, r.y, r.z + r.nz * 0.01, r.nx, 0, r.nz, 0.18, 0.06, 0.18));
    gl.color('#ff3b30'); gl.add(PRIM.sph, along(r.x + r.nx * 0.05, r.y, r.z + r.nz * 0.05, r.nx, 0, r.nz, 0.13, 0.05, 0.13));
    // lucine di ingombro in alto
    const t = nosePoint(sx * 0.8, 2.86, 1);
    gl.color('#ffd27a'); gl.add(PRIM.sphLo, M(t.x + t.nx * 0.03, t.y, t.z + t.nz * 0.03, 0, 0, 0, 0.06));
    // specchietti (orecchie) sugli angoli davanti
    const e = nosePoint(sx * 1.08, 2.2, 1);
    pr.color('#2b2b2b'); tube(pr, [e.x, e.y, e.z], [sx * 1.27, 2.3, e.z + 0.26], 0.035);
    pr.add(PRIM.box, M(sx * 1.31, 2.24, e.z + 0.3, 0, sx * 0.35, 0, 0.07, 0.34, 0.2));
  }
  // indicatore di linea sopra il parabrezza
  const dp = nosePoint(0, 2.98, 1);
  pr.color('#1b1b1b'); pr.add(PRIM.box, M(0, 2.98, dp.z - 0.02, 0, 0, 0, 1.18, 0.32, 0.2));
  const u = signUV(SIGN.LINEA), zf = dp.z + 0.085;
  B.get(MAT.signsLit).quad([-0.52, 2.86, zf], [0.52, 2.86, zf], [0.52, 3.1, zf], [-0.52, 3.1, zf], [0, 0, 1], u);
  // tergicristallo
  const w = nosePoint(0, 1.6, 1);
  pr.color('#202020'); tube(pr, [-0.05, 1.56, w.z + 0.03], [0.32, 2.1, w.z + 0.01], 0.022);
  // tetto: casse dei condizionatori e pantografo
  pr.color('#dcd8cf'); pr.add(PRIM.box, M(0, ROOF + 0.14, -3.4, 0, 0, 0, 1.2, 0.3, 2.6));
  pr.color('#d2cec5'); pr.add(PRIM.box, M(0, ROOF + 0.11, 3.35, 0, 0, 0, 0.98, 0.24, 1.7));
  pr.color('#bfb8aa'); for (const ix of [-1, 1]) for (const iz of [-1, 1]) pr.add(PRIM.cylLo, M(ix * 0.36, ROOF + 0.07, iz * 0.38, 0, 0, 0, 0.055, 0.14, 0.055));
  pr.color('#3b3b3b'); pr.add(PRIM.box, M(0, ROOF + 0.17, 0, 0, 0, 0, 0.95, 0.07, 1.0));
  const yb = ROOF + 0.2, K = [0, yb + 0.55, 0.62], HD = [0, yb + 1.05, -0.38];
  pr.color('#3f3f3f');
  tube(pr, [-0.18, yb, -0.5], [0, K[1], K[2]], 0.045); tube(pr, [0.18, yb, -0.5], [0, K[1], K[2]], 0.045);
  tube(pr, [0, K[1], K[2]], [-0.32, HD[1], HD[2]], 0.035); tube(pr, [0, K[1], K[2]], [0.32, HD[1], HD[2]], 0.035);
  tube(pr, [0, yb + 0.06, -0.2], [0, K[1] - 0.1, K[2] - 0.12], 0.02);
  pr.color('#262626'); pr.add(capsuleLo(0.05, 1.3), M(0, HD[1], HD[2], 0, 0, Math.PI / 2));
  pr.color('#c7793c'); pr.add(PRIM.box, M(0, HD[1] + 0.045, HD[2], 0, 0, 0, 1.1, 0.03, 0.07));
  pr.color('#262626'); for (const sx of [-1, 1]) tube(pr, [sx * 0.68, HD[1], HD[2]], [sx * 0.9, HD[1] - 0.16, HD[2]], 0.03);
}
