// Piccolo kit per "scolpire" con le funzioni di distanza (SDF) e trasformarle in mesh.
export const sqrt = Math.sqrt, abs = Math.abs, max = Math.max, min = Math.min, sin = Math.sin, cos = Math.cos;
// T.id: il pezzo che ha "vinto" nell'ultima unione; T.xa: dati in più lasciati da paint;
// T.hard / T.near: colori netti e distanza dal confine di colore più vicino (vedi il taglio dei colori, in fondo)
export const T = { id: 0, xa: null, hard: false, near: Infinity, soft: false };

export function smin(a, b, k) { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * 0.25; }
export function smax(a, b, k) { const h = max(k - abs(a - b), 0) / k; return max(a, b) + h * h * k * 0.25; }
// unione / sottrazione che ricordano quale pezzo "vince" (serve per colorare)
export function U(d, c, k, id) { if (c < d) T.id = id; return k > 0 ? smin(d, c, k) : min(d, c); }
export function S(d, c, k, id) { if (-c > d && id !== undefined) T.id = id; return k > 0 ? smax(d, -c, k) : max(d, -c); }

export function sph(x, y, z, r) { return sqrt(x * x + y * y + z * z) - r; }
export function ell(x, y, z, a, b, c) {
  x /= a; y /= b; z /= c;
  const k0 = sqrt(x * x + y * y + z * z), k1 = sqrt(x * x / (a * a) + y * y / (b * b) + z * z / (c * c));
  return k1 > 1e-9 ? k0 * (k0 - 1) / k1 : -min(a, b, c);
}
// capsula (anche rastremata) tra a e b
export function cap(px, py, pz, ax, ay, az, bx, by, bz, r1, r2 = r1) {
  const bax = bx - ax, bay = by - ay, baz = bz - az, pax = px - ax, pay = py - ay, paz = pz - az;
  let t = (pax * bax + pay * bay + paz * baz) / (bax * bax + bay * bay + baz * baz);
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const dx = pax - bax * t, dy = pay - bay * t, dz = paz - baz * t;
  return sqrt(dx * dx + dy * dy + dz * dz) - (r1 + (r2 - r1) * t);
}
// scatola con gli spigoli arrotondati (semi-lati hx,hy,hz, raggio r)
export function rbox(x, y, z, hx, hy, hz, r) {
  const qx = abs(x) - hx + r, qy = abs(y) - hy + r, qz = abs(z) - hz + r;
  const ox = max(qx, 0), oy = max(qy, 0), oz = max(qz, 0);
  return sqrt(ox * ox + oy * oy + oz * oz) + min(max(qx, max(qy, qz)), 0) - r;
}
// anello orizzontale (asse y) di raggio R e spessore r
export function torusY(x, y, z, R, r) { const q = sqrt(x * x + z * z) - R; return sqrt(q * q + y * y) - r; }
// cilindro verticale con bordi arrotondati, fra y0 e y1
export function rcylY(x, y, z, rad, y0, y1, rr) {
  const dr = sqrt(x * x + z * z) - rad + rr, dy = abs(y - (y0 + y1) / 2) - (y1 - y0) / 2 + rr;
  return sqrt(max(dr, 0) ** 2 + max(dy, 0) ** 2) + min(max(dr, dy), 0) - rr;
}
// distanza 2D da un segmento rastremato
export function seg2(px, py, ax, ay, bx, by, r1, r2) {
  const bax = bx - ax, bay = by - ay, pax = px - ax, pay = py - ay;
  let t = (pax * bax + pay * bay) / (bax * bax + bay * bay);
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const dx = pax - bax * t, dy = pay - bay * t;
  return sqrt(dx * dx + dy * dy) - (r1 + (r2 - r1) * t);
}
// estrude una forma 2D (distanza d2) fra y0 e y1 con bordi arrotondati
export function extrude(d2, y, y0, y1, rr) {
  const dx = d2 + rr, dy = abs(y - (y0 + y1) / 2) - (y1 - y0) / 2 + rr;
  return sqrt(max(dx, 0) ** 2 + max(dy, 0) ** 2) + min(max(dx, dy), 0) - rr;
}
export const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const sstep = (a, b, v) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };

// colore esadecimale (sRGB) -> rgb lineare, come i colori del resto del gioco
const s2l = (c) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
export function lin(hex) {
  const v = typeof hex === 'number' ? hex : parseInt(String(hex).replace('#', ''), 16);
  return [s2l(((v >> 16) & 255) / 255), s2l(((v >> 8) & 255) / 255), s2l((v & 255) / 255)];
}
export function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }

const EI = [0, 1, 0, 2, 0, 4, 1, 3, 1, 5, 2, 3, 2, 6, 3, 7, 4, 5, 4, 6, 5, 7, 6, 7];
// Surface nets su griglia fine valutata solo vicino alla superficie.
// paint(x,y,z,nx,ny,nz,id) -> [r,g,b] lineari
export function meshSDF(F, paint, lo, hi, h, ao = 1, cut = false) {
  const R = 4, hc = h * R;
  // la griglia è allineata al piano di mezzo (x = 0 cade su un piano di campioni): le forme simmetriche vengono
  // simmetriche, e due pezzi separati da una fessura sottile lungo quel piano (le cosce) restano separati
  const x0 = Math.floor(lo[0] / h) * h, y0 = lo[1], z0 = lo[2];
  const cx = Math.ceil((hi[0] - x0) / hc), cy = Math.ceil((hi[1] - lo[1]) / hc), cz = Math.ceil((hi[2] - lo[2]) / hc);
  const nx = cx * R + 1, ny = cy * R + 1, nz = cz * R + 1, sxy = nx * ny;
  const V = new Float32Array(nx * ny * nz).fill(NaN);
  const lim = hc * 0.866 * 1.35, near = [];
  for (let k = 0; k < cz; k++) for (let j = 0; j < cy; j++) for (let i = 0; i < cx; i++)
    if (abs(F(x0 + (i + 0.5) * hc, y0 + (j + 0.5) * hc, z0 + (k + 0.5) * hc)) < lim) near.push(i, j, k);
  const nc = near.length / 3;
  for (let c = 0; c < nc; c++) {
    const bi = near[3 * c] * R, bj = near[3 * c + 1] * R, bk = near[3 * c + 2] * R;
    for (let k = bk; k <= bk + R; k++) for (let j = bj; j <= bj + R; j++) {
      const row = nx * j + sxy * k;
      for (let i = bi; i <= bi + R; i++) { const q = i + row; if (V[q] !== V[q]) V[q] = F(x0 + i * h, y0 + j * h, z0 + k * h); }
    }
  }
  const pos = [], cells = [], map = new Map(), cv = new Float32Array(8);
  const key = (i, j, k) => i + (nx - 1) * (j + (ny - 1) * k);
  for (let c = 0; c < nc; c++) {
    const bi = near[3 * c] * R, bj = near[3 * c + 1] * R, bk = near[3 * c + 2] * R;
    for (let k = bk; k < bk + R; k++) for (let j = bj; j < bj + R; j++) for (let i = bi; i < bi + R; i++) {
      let m = 0;
      for (let n = 0; n < 8; n++) { const v = V[(i + (n & 1)) + nx * (j + ((n >> 1) & 1)) + sxy * (k + ((n >> 2) & 1))]; cv[n] = v; if (v < 0) m |= 1 << n; }
      if (m === 0 || m === 255) continue;
      let ax = 0, ay = 0, az = 0, cnt = 0;
      for (let e = 0; e < 24; e += 2) {
        const a = EI[e], b = EI[e + 1];
        if (((m >> a) & 1) !== ((m >> b) & 1)) {
          const t = cv[a] / (cv[a] - cv[b]);
          ax += (a & 1) + t * ((b & 1) - (a & 1)); ay += ((a >> 1) & 1) + t * (((b >> 1) & 1) - ((a >> 1) & 1)); az += ((a >> 2) & 1) + t * (((b >> 2) & 1) - ((a >> 2) & 1)); cnt++;
        }
      }
      map.set(key(i, j, k), pos.length / 3); cells.push(i, j, k);
      pos.push(x0 + (i + ax / cnt) * h, y0 + (j + ay / cnt) * h, z0 + (k + az / cnt) * h);
    }
  }
  const idx = [], cid = (i, j, k) => map.get(key(i, j, k));
  const quad = (a, b, c, d, flip) => { if (a === undefined || b === undefined || c === undefined || d === undefined) return; if (flip) idx.push(a, c, b, a, d, c); else idx.push(a, b, c, a, c, d); };
  const ncl = cells.length / 3;
  for (let c = 0; c < ncl; c++) {
    const i = cells[3 * c], j = cells[3 * c + 1], k = cells[3 * c + 2], s0 = V[i + nx * j + sxy * k] < 0;
    if (j > 0 && k > 0 && (V[i + 1 + nx * j + sxy * k] < 0) !== s0) quad(cid(i, j - 1, k - 1), cid(i, j, k - 1), cid(i, j, k), cid(i, j - 1, k), !s0);
    if (i > 0 && k > 0 && (V[i + nx * (j + 1) + sxy * k] < 0) !== s0) quad(cid(i - 1, j, k - 1), cid(i - 1, j, k), cid(i, j, k), cid(i, j, k - 1), !s0);
    if (i > 0 && j > 0 && (V[i + nx * j + sxy * (k + 1)] < 0) !== s0) quad(cid(i - 1, j - 1, k), cid(i, j - 1, k), cid(i, j, k), cid(i - 1, j, k), !s0);
  }
  const nv = pos.length / 3, P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), C = new Float32Array(nv * 3);
  // dati in più per vertice (righe delle scarpe disegnate nello shader): paint li lascia in T.xa
  let E = null;
  // per il taglio dei colori: colore senza ombra e ombra di ogni vertice
  const RAW = cut ? new Float32Array(nv * 3) : null, OCC = cut ? new Float32Array(nv) : null, NEAR = cut ? new Float32Array(nv) : null;
  // paint può dire che lì il colore è solo sfumato (tie-dye, pelliccia: T.soft): niente confini da cercare
  const SOFT = cut ? new Uint8Array(nv) : null;
  const e = h * 0.5;
  for (let n = 0; n < nv; n++) {
    let px = pos[3 * n], py = pos[3 * n + 1], pz = pos[3 * n + 2];
    const a = F(px + e, py - e, pz - e), b = F(px - e, py - e, pz + e), c = F(px - e, py + e, pz - e), d = F(px + e, py + e, pz + e);
    let gx = a - b - c + d, gy = -a - b + c + d, gz = -a + b - c + d;
    const gl = sqrt(gx * gx + gy * gy + gz * gz) || 1; gx /= gl; gy /= gl; gz /= gl;
    const s = max(-h, min(h, (a + b + c + d) * 0.25));
    px -= gx * s; py -= gy * s; pz -= gz * s;
    let o = 0, w = 1;
    for (let k = 1; k <= 3; k++) { const hh = (0.006 + 0.01 * k * k) * ao; o += w * (hh - F(px + gx * hh, py + gy * hh, pz + gz * hh)) / ao; w *= 0.55; }
    const occ = max(0.45, min(1, 1 - 2.2 * o));
    F(px, py, pz);
    T.xa = null; T.hard = !!cut; T.near = Infinity; T.soft = false;
    const col = paint(px, py, pz, gx, gy, gz, T.id);
    T.hard = false;
    if (SOFT && T.soft) SOFT[n] = 1;
    if (T.xa) {
      // maschera e colore (radice del valore lineare: più precisione negli scuri), con l'occlusione già applicata
      if (!E) E = new Uint8Array(nv * 12);
      const A = T.xa, o = 12 * n;
      packXA(A, occ, E, o);
    }
    if (RAW) { RAW[3 * n] = col[0]; RAW[3 * n + 1] = col[1]; RAW[3 * n + 2] = col[2]; OCC[n] = occ; NEAR[n] = T.near; }
    P[3 * n] = px; P[3 * n + 1] = py; P[3 * n + 2] = pz;
    N[3 * n] = gx; N[3 * n + 1] = gy; N[3 * n + 2] = gz;
    C[3 * n] = col[0] * occ; C[3 * n + 1] = col[1] * occ; C[3 * n + 2] = col[2] * occ;
  }
  if (cut) return cutColors(F, paint, { P, N, C, E, RAW, OCC, NEAR, SOFT, idx }, h, cut === true ? 4 : cut);
  return { P, N, C, E, I: nv < 65536 ? Uint16Array.from(idx) : Uint32Array.from(idx) };
}
// Normali "larghe" per la luce di contorno: quelle delle facce, lisciate tra vertici vicini (iters giri).
// La luce di contorno schiarisce dove la superficie è di taglio rispetto a chi guarda: fatta con le normali
// vere, ogni piega, maglia di catena o ciuffo di pelo prendeva un bordino chiaro e la superficie sembrava
// sgranata; con queste segue solo la sagoma. I vertici doppi dei tagli di colore (stessa posizione) contano
// come uno. Restituisce tre byte con segno per vertice.
export function macroNormals(P, I, iters = 4) {
  const nv = P.length / 3, nt = I.length / 3, id = new Int32Array(nv), map = new Map();
  let nw = 0;
  for (let i = 0; i < nv; i++) {
    const key = Math.round(P[3 * i] * 5e4) + 65536 + (Math.round(P[3 * i + 1] * 5e4) + 65536) * 131072 + (Math.round(P[3 * i + 2] * 5e4) + 65536) * 17179869184;
    let w = map.get(key);
    if (w === undefined) { w = nw++; map.set(key, w); }
    id[i] = w;
  }
  let A = new Float32Array(nw * 3), B = new Float32Array(nw * 3);
  for (let t = 0; t < nt; t++) {
    const a = I[3 * t], b = I[3 * t + 1], c = I[3 * t + 2];
    const ux = P[3 * b] - P[3 * a], uy = P[3 * b + 1] - P[3 * a + 1], uz = P[3 * b + 2] - P[3 * a + 2];
    const vx = P[3 * c] - P[3 * a], vy = P[3 * c + 1] - P[3 * a + 1], vz = P[3 * c + 2] - P[3 * a + 2];
    const fx = uy * vz - uz * vy, fy = uz * vx - ux * vz, fz = ux * vy - uy * vx;
    for (const v of [a, b, c]) { const o = 3 * id[v]; A[o] += fx; A[o + 1] += fy; A[o + 2] += fz; }
  }
  const unit = (X) => { for (let i = 0; i < nw; i++) { const o = 3 * i, l = sqrt(X[o] * X[o] + X[o + 1] * X[o + 1] + X[o + 2] * X[o + 2]) || 1; X[o] /= l; X[o + 1] /= l; X[o + 2] /= l; } };
  unit(A);
  for (let it = 0; it < iters; it++) {
    B.set(A);
    for (let t = 0; t < nt; t++) {
      const a = 3 * id[I[3 * t]], b = 3 * id[I[3 * t + 1]], c = 3 * id[I[3 * t + 2]];
      if (a === b || b === c || a === c) continue;
      for (let k = 0; k < 3; k++) { const na = A[a + k], nb = A[b + k], nc = A[c + k]; B[a + k] += nb + nc; B[b + k] += na + nc; B[c + k] += na + nb; }
    }
    unit(B);
    const s = A; A = B; B = s;
  }
  const M = new Int8Array(nv * 3);
  for (let i = 0; i < nv; i++) { const o = 3 * id[i]; M[3 * i] = Math.round(A[o] * 127); M[3 * i + 1] = Math.round(A[o + 1] * 127); M[3 * i + 2] = Math.round(A[o + 2] * 127); }
  return M;
}
function packXA(A, occ, E, o) { for (let q = 0; q < 12; q++) E[o + q] = Math.round(255 * clamp01(q % 4 === 0 ? A[q] : Math.sqrt(A[q] * occ))); }

// ---------- Taglio dei colori ----------
// I colori stanno sui vertici: dove due colori si toccano (bordo di un cappellino, una riga, una cinghia,
// un sopracciglio) il confine seguirebbe la griglia, a scalini. Qui ogni spigolo che attraversa un confine
// viene tagliato nel punto esatto in cui il colore cambia, e i triangoli vicini si dividono lungo il confine:
// da una parte un colore, dall'altra l'altro. Mentre si taglia, paint lavora "a colori netti" (T.hard: le
// sfumature strette diventano un gradino nel punto di mezzo) e dice quanto è lontano il confine più vicino
// (T.near): così si trovano anche le righe più sottili di una maglia, che passano tra due vertici dello
// stesso colore. Le sfumature larghe (guance, ombre) restano morbide e non si toccano.
const TAU = 0.09;   // differenza minima tra due colori (radice del valore lineare) per cercare un confine
const TAU_NEAR = 0.025; // la stessa, per gli spigoli che paint ha detto vicini a un confine
const JUMP = 0.6;   // quanta parte del cambio di colore deve stare in un sedicesimo di spigolo perché sia un confine
function cutColors(F, paint, m, h, STEPS = 4) {
  const { P, N, C, RAW, OCC, NEAR, SOFT, idx } = m;
  const E = m.E;
  const nv = P.length / 3;
  const xP = [], xN = [], xC = [], xE = [];
  let hasE = !!E, nx = 0;
  const S = { c: [0, 0, 0], xa: null, near: Infinity };
  // colore in un punto dello spigolo a-b (riportato sulla superficie)
  const sample = (a, b, t) => {
    const a3 = 3 * a, b3 = 3 * b;
    let x = P[a3] + (P[b3] - P[a3]) * t, y = P[a3 + 1] + (P[b3 + 1] - P[a3 + 1]) * t, z = P[a3 + 2] + (P[b3 + 2] - P[a3 + 2]) * t;
    let gx = N[a3] + (N[b3] - N[a3]) * t, gy = N[a3 + 1] + (N[b3 + 1] - N[a3 + 1]) * t, gz = N[a3 + 2] + (N[b3 + 2] - N[a3 + 2]) * t;
    const gl = sqrt(gx * gx + gy * gy + gz * gz) || 1; gx /= gl; gy /= gl; gz /= gl;
    let d = F(x, y, z);
    if (abs(d) > h * 0.12) { d = max(-h, min(h, d)); x -= gx * d; y -= gy * d; z -= gz * d; F(x, y, z); }
    T.xa = null; T.hard = true; T.near = Infinity;
    const col = paint(x, y, z, gx, gy, gz, T.id);
    T.hard = false;
    S.c[0] = col[0]; S.c[1] = col[1]; S.c[2] = col[2];
    S.xa = T.xa ? Array.from(T.xa) : null;
    S.near = T.near;
  };
  const rawOf = (v) => [RAW[3 * v], RAW[3 * v + 1], RAW[3 * v + 2]];
  const gdist = (c, d) => sqrt((sqrt(max(0, c[0])) - sqrt(max(0, d[0]))) ** 2 + (sqrt(max(0, c[1])) - sqrt(max(0, d[1]))) ** 2 + (sqrt(max(0, c[2])) - sqrt(max(0, d[2]))) ** 2);
  const pm = [0, 0, 0], nm = [0, 0, 0];
  const addV = (p, n, c, occ, xa, eFrom) => {
    xP.push(p[0], p[1], p[2]); xN.push(n[0], n[1], n[2]); xC.push(c[0] * occ, c[1] * occ, c[2] * occ);
    // righe delle scarpe: dal campione, oppure quelle del vertice di quel lato
    if (xa) { hasE = true; xE.push({ xa, occ }); } else xE.push(eFrom);
    return nv + nx++;
  };
  // cerca tra t0 e t1 (dove i colori sono c0 e c1) il punto in cui il colore cambia; se cambia di colpo
  // crea le due copie del vertice del taglio e restituisce [copia dal lato di a, copia dal lato di b]
  const bisect = (a, b, t0, t1, c0, c1, e0, e1, x0, x1) => {
    const g0 = [sqrt(max(0, c0[0])), sqrt(max(0, c0[1])), sqrt(max(0, c0[2]))];
    const D = [sqrt(max(0, c1[0])) - g0[0], sqrt(max(0, c1[1])) - g0[1], sqrt(max(0, c1[2])) - g0[2]], DD = D[0] * D[0] + D[1] * D[1] + D[2] * D[2];
    if (DD < 1e-9) return null;
    const sOf = (c) => ((sqrt(max(0, c[0])) - g0[0]) * D[0] + (sqrt(max(0, c[1])) - g0[1]) * D[1] + (sqrt(max(0, c[2])) - g0[2]) * D[2]) / DD;
    let s0 = 0, s1 = 1;
    for (let it = 0; it < 4; it++) {
      // con meno passi (STEPS) ci si ferma prima solo se è già chiaro che è un confine netto, o che non lo è
      if (it === STEPS && (s1 - s0 > 0.9 || s1 - s0 < 0.45)) break;
      const tm = (t0 + t1) * 0.5;
      sample(a, b, tm);
      const sm = sOf(S.c);
      if (it === 0 && sm > 0.3 && sm < 0.7) {
        // a metà strada il colore è a metà tra i due: quasi sempre una sfumatura. Un secondo assaggio a un
        // quarto lo conferma, e si lascia perdere senza finire la ricerca
        const r0 = sqrt(max(0, S.c[0])) - g0[0] - sm * D[0], r1 = sqrt(max(0, S.c[1])) - g0[1] - sm * D[1], r2 = sqrt(max(0, S.c[2])) - g0[2] - sm * D[2];
        if (r0 * r0 + r1 * r1 + r2 * r2 < 0.04 * DD) {
          const cm = [S.c[0], S.c[1], S.c[2]], xm = S.xa;
          sample(a, b, (t0 + tm) * 0.5);
          const sq = sOf(S.c);
          if (sq > 0.08 && sq < 0.45) return null;
          S.c[0] = cm[0]; S.c[1] = cm[1]; S.c[2] = cm[2]; S.xa = xm;
        }
      }
      if (sm < 0.5) { t0 = tm; s0 = sm; c0 = [S.c[0], S.c[1], S.c[2]]; x0 = S.xa; e0 = null; } else { t1 = tm; s1 = sm; c1 = [S.c[0], S.c[1], S.c[2]]; x1 = S.xa; e1 = null; }
    }
    // una sfumatura morbida non è un confine
    if (s1 - s0 < JUMP) return null;
    const tm = (t0 + t1) * 0.5, a3 = 3 * a, b3 = 3 * b;
    const x = P[a3] + (P[b3] - P[a3]) * tm, y = P[a3 + 1] + (P[b3 + 1] - P[a3 + 1]) * tm, z = P[a3 + 2] + (P[b3 + 2] - P[a3 + 2]) * tm;
    let gx = N[a3] + (N[b3] - N[a3]) * tm, gy = N[a3 + 1] + (N[b3 + 1] - N[a3 + 1]) * tm, gz = N[a3 + 2] + (N[b3 + 2] - N[a3 + 2]) * tm;
    const gl = sqrt(gx * gx + gy * gy + gz * gz) || 1; gx /= gl; gy /= gl; gz /= gl;
    const d = max(-h, min(h, F(x, y, z)));
    pm[0] = x - gx * d; pm[1] = y - gy * d; pm[2] = z - gz * d; nm[0] = gx; nm[1] = gy; nm[2] = gz;
    const occ = OCC[a] + (OCC[b] - OCC[a]) * tm;
    return [addV(pm, nm, c0, occ, x0, e0), addV(pm, nm, c1, occ, x1, e1)];
  };
  const edges = new Map();
  // spigolo a < b: null se non va tagliato, altrimenti i tagli in ordine da a verso b
  const edgeCuts = (a, b) => {
    const key = a * nv + b;
    let r = edges.get(key);
    if (r !== undefined) return r;
    r = null;
    const a3 = 3 * a, b3 = 3 * b;
    const L = sqrt((P[b3] - P[a3]) ** 2 + (P[b3 + 1] - P[a3 + 1]) ** 2 + (P[b3 + 2] - P[a3 + 2]) ** 2) || 1e-6;
    const close = NEAR[a] + NEAR[b] < L;
    const ca = rawOf(a), cb = rawOf(b), dd = gdist(ca, cb);
    if (dd > (close ? TAU_NEAR : TAU)) {
      // (due vertici "solo sfumati" senza confini vicini: è una sfumatura, non c'è niente da tagliare)
      const c = !close && SOFT[a] && SOFT[b] ? null : bisect(a, b, 0, 1, ca, cb, a, b, null, null);
      if (c) r = [c];
    } else if (close) {
      // due vertici dello stesso colore con un confine lì vicino: in mezzo può passare una riga sottile.
      // Si avanza lungo lo spigolo a passi lunghi quanto la distanza dal confine (non lo si può saltare)
      const tEnd = 1 - NEAR[b] / L + 0.02;
      let tm = NEAR[a] / L + 0.02, hit = false;
      // quasi sempre lo spigolo corre solo di fianco a un confine: a metà strada il colore è lo stesso e il
      // confine è lontano quanto ci si aspetta (la media dei due capi). Allora non c'è nessuna riga in mezzo
      sample(a, b, 0.5);
      if (gdist(S.c, ca) > TAU_NEAR && gdist(S.c, cb) > TAU_NEAR) { hit = true; tm = 0.5; }
      else if (S.near >= 0.45 * (NEAR[a] + NEAR[b])) tm = 2;
      for (let k = 0; k < 6 && tm < tEnd && !hit; k++) {
        tm = max(0.06, min(0.94, tm));
        sample(a, b, tm);
        if (gdist(S.c, ca) > TAU_NEAR && gdist(S.c, cb) > TAU_NEAR) { hit = true; break; }
        tm += max(S.near / L, 0.09);
      }
      if (hit) {
        const cm = [S.c[0], S.c[1], S.c[2]], xm = S.xa;
        const c1 = bisect(a, b, 0, tm, ca, cm, a, null, null, xm), c2 = c1 && bisect(a, b, tm, 1, cm, cb, null, b, xm, null);
        if (c1 && c2) r = [c1, c2];
      }
    }
    edges.set(key, r);
    return r;
  };
  // i tagli dello spigolo v->w nell'ordine in cui si incontrano andando da v a w: [copia verso v, copia verso w]
  const cutsOf = (v, w) => {
    if (v < w) return edgeCuts(v, w);
    const r = edgeCuts(w, v);
    if (!r) return null;
    return r.length === 1 ? [[r[0][1], r[0][0]]] : [[r[1][1], r[1][0]], [r[0][1], r[0][0]]];
  };
  const out = [];
  const pos = (i, o) => { if (i < nv) { o[0] = P[3 * i]; o[1] = P[3 * i + 1]; o[2] = P[3 * i + 2]; } else { const k = 3 * (i - nv); o[0] = xP[k]; o[1] = xP[k + 1]; o[2] = xP[k + 2]; } return o; };
  const nor = (i, o) => { if (i < nv) { o[0] = N[3 * i]; o[1] = N[3 * i + 1]; o[2] = N[3 * i + 2]; } else { const k = 3 * (i - nv); o[0] = xN[k]; o[1] = xN[k + 1]; o[2] = xN[k + 2]; } return o; };
  const colr = (i, o) => { if (i < nv) { o[0] = C[3 * i]; o[1] = C[3 * i + 1]; o[2] = C[3 * i + 2]; } else { const k = 3 * (i - nv); o[0] = xC[k]; o[1] = xC[k + 1]; o[2] = xC[k + 2]; } return o; };
  const q1 = [0, 0, 0], q2 = [0, 0, 0], q3 = [0, 0, 0], q4 = [0, 0, 0];
  const d2 = (i, j) => { pos(i, q1); pos(j, q2); return (q1[0] - q2[0]) ** 2 + (q1[1] - q2[1]) ** 2 + (q1[2] - q2[2]) ** 2; };
  const tri = (i, j, k) => { out.push(i, j, k); };
  const quad = (p, q, r, s) => { if (d2(p, r) <= d2(q, s)) out.push(p, q, r, p, r, s); else out.push(p, q, s, q, r, s); };
  // un vertice in più dentro il triangolo, col colore a metà tra quelli di u e v (già ombreggiati)
  const inner = (g, gn, u, v) => {
    colr(u, q3); colr(v, q4);
    xP.push(g[0], g[1], g[2]); xN.push(gn[0], gn[1], gn[2]); xC.push((q3[0] + q4[0]) / 2, (q3[1] + q4[1]) / 2, (q3[2] + q4[2]) / 2); xE.push(u);
    return nv + nx++;
  };
  const cen = [0, 0, 0], cn = [0, 0, 0];
  // (1,1,2): il vertice opposto allo spigolo tagliato due volte ha lo stesso colore del pezzo in mezzo a quei due tagli?
  const sameSide = (ab, bc, ca, na, nb, nc) => {
    const two = na === 2 ? ab : nb === 2 ? bc : ca, one = na === 2 ? bc : nb === 2 ? ca : ab;
    // one = lo spigolo che parte dal capo finale di "two": la sua copia lontana guarda il vertice opposto
    colr(two[0][1], q3); colr(one[0][1], q4);
    return abs(q3[0] - q4[0]) + abs(q3[1] - q4[1]) + abs(q3[2] - q4[2]) < 0.12;
  };
  for (let t = 0; t < idx.length; t += 3) {
    let A = idx[t], B = idx[t + 1], Cv = idx[t + 2];
    let ab = cutsOf(A, B), bc = cutsOf(B, Cv), ca = cutsOf(Cv, A);
    let na = ab ? ab.length : 0, nb = bc ? bc.length : 0, nc = ca ? ca.length : 0;
    const n = na + nb + nc;
    if (n === 0) { out.push(A, B, Cv); continue; }
    const rot = () => { const v = A; A = B; B = Cv; Cv = v; const c = ab; ab = bc; bc = ca; ca = c; const k = na; na = nb; nb = nc; nc = k; };
    if (n === 1) {
      while (na !== 1) rot();
      tri(A, ab[0][0], Cv); tri(ab[0][1], B, Cv);
    } else if (n === 2 && nb + nc + na === 2 && (na === 1 || nb === 1 || nc === 1)) {
      // un confine che attraversa il triangolo: A resta da solo dalla sua parte
      while (nb !== 0) rot();
      tri(A, ab[0][0], ca[0][1]);
      quad(ab[0][1], B, Cv, ca[0][0]);
    } else if (n === 2) {
      // una riga (o una punta) che entra ed esce dallo stesso spigolo: un cuneo
      while (na !== 2) rot();
      const c1 = ab[0], c2 = ab[1];
      pos(c1[0], q1); pos(c2[0], q2); pos(Cv, q3);
      const mx = (q1[0] + q2[0]) / 2, my = (q1[1] + q2[1]) / 2, mz = (q1[2] + q2[2]) / 2;
      let dx = q3[0] - mx, dy = q3[1] - my, dz = q3[2] - mz;
      const dl = sqrt(dx * dx + dy * dy + dz * dz) || 1e-6, dep = min(0.6 * dl, 0.5 * sqrt((q1[0] - q2[0]) ** 2 + (q1[1] - q2[1]) ** 2 + (q1[2] - q2[2]) ** 2) + 0.15 * dl);
      cen[0] = mx + dx / dl * dep; cen[1] = my + dy / dl * dep; cen[2] = mz + dz / dl * dep;
      nor(c1[0], cn);
      const gL = inner(cen, cn, c1[1], c2[0]), gB = inner(cen, cn, c1[0], c2[1]);
      tri(c1[1], c2[0], gL);
      tri(gB, c2[1], B); tri(gB, B, Cv); tri(gB, Cv, A); tri(gB, A, c1[0]);
    } else if (n === 3 && na === 1 && nb === 1 && nc === 1) {
      // tre colori che si incontrano: un punto in mezzo, con una copia per ciascuno
      pos(ab[0][0], q1); pos(bc[0][0], q2); pos(ca[0][0], q3);
      cen[0] = (q1[0] + q2[0] + q3[0]) / 3; cen[1] = (q1[1] + q2[1] + q3[1]) / 3; cen[2] = (q1[2] + q2[2] + q3[2]) / 3;
      nor(ab[0][0], q1); nor(bc[0][0], q2); nor(ca[0][0], q3);
      let gx = q1[0] + q2[0] + q3[0], gy = q1[1] + q2[1] + q3[1], gz = q1[2] + q2[2] + q3[2];
      const gl = sqrt(gx * gx + gy * gy + gz * gz) || 1; cn[0] = gx / gl; cn[1] = gy / gl; cn[2] = gz / gl;
      const gA = inner(cen, cn, ab[0][0], ca[0][1]), gB = inner(cen, cn, bc[0][0], ab[0][1]), gC = inner(cen, cn, ca[0][0], bc[0][1]);
      tri(A, ab[0][0], gA); tri(A, gA, ca[0][1]); tri(B, bc[0][0], gB); tri(B, gB, ab[0][1]); tri(Cv, ca[0][0], gC); tri(Cv, gC, bc[0][1]);
    } else if (n === 4 && (na === 0 || nb === 0 || nc === 0) && na !== 1 && nb !== 1 && nc !== 1) {
      // una riga sottile che attraversa il triangolo: l'angolo A, la striscia, il resto
      while (nb !== 0) rot();
      const c1 = ab[0], c2 = ab[1], e1 = ca[0], e2 = ca[1];
      tri(A, c1[0], e2[1]);
      quad(c1[1], c2[0], e1[1], e2[0]);
      quad(c2[1], B, Cv, e1[0]);
    } else if (n === 4 && na >= 1 && nb >= 1 && nc >= 1 && sameSide(ab, bc, ca, na, nb, nc)) {
      // un vertice dentro una riga sottile che esce dallo spigolo di fronte: la riga va dal vertice a quello spigolo
      while (nb !== 2) rot();
      const c = ab[0], e = ca[0], f1 = bc[0], f2 = bc[1];
      tri(A, c[0], f1[1]); tri(A, f1[1], f2[0]); tri(A, f2[0], e[1]);
      tri(c[1], B, f1[0]); tri(f2[1], Cv, e[0]);
    } else {
      // casi rari: a spicchi dal centro del triangolo
      pos(A, q1); pos(B, q2); pos(Cv, q3);
      cen[0] = (q1[0] + q2[0] + q3[0]) / 3; cen[1] = (q1[1] + q2[1] + q3[1]) / 3; cen[2] = (q1[2] + q2[2] + q3[2]) / 3;
      nor(A, q1); nor(B, q2); nor(Cv, q3);
      let gx = q1[0] + q2[0] + q3[0], gy = q1[1] + q2[1] + q3[1], gz = q1[2] + q2[2] + q3[2];
      const gl = sqrt(gx * gx + gy * gy + gz * gz) || 1; cn[0] = gx / gl; cn[1] = gy / gl; cn[2] = gz / gl;
      // giro del bordo: per ogni punto [indice visto arrivando, indice visto ripartendo]
      const ring = [[A, A]];
      if (ab) for (const c of ab) ring.push(c);
      ring.push([B, B]);
      if (bc) for (const c of bc) ring.push(c);
      ring.push([Cv, Cv]);
      if (ca) for (const c of ca) ring.push(c);
      for (let i = 0; i < ring.length; i++) {
        const u = ring[i][1], v = ring[(i + 1) % ring.length][0];
        tri(u, v, inner(cen, cn, u, v));
      }
    }
  }
  if (!nx) return { P, N, C, E, I: nv < 65536 ? Uint16Array.from(idx) : Uint32Array.from(idx) };
  const tot = nv + nx, P2 = new Float32Array(tot * 3), N2 = new Float32Array(tot * 3), C2 = new Float32Array(tot * 3);
  P2.set(P); N2.set(N); C2.set(C); P2.set(xP, nv * 3); N2.set(xN, nv * 3); C2.set(xC, nv * 3);
  let E2 = null;
  if (hasE) {
    E2 = new Uint8Array(tot * 12);
    if (E) E2.set(E);
    for (let i = 0; i < nx; i++) {
      const v = xE[i], o = 12 * (nv + i);
      if (v === null || v === undefined) continue;
      if (typeof v === 'number') { const src = 12 * v; for (let q = 0; q < 12; q++) E2[o + q] = E2[src + q]; } else packXA(v.xa, v.occ, E2, o);
    }
  }
  return { P: P2, N: N2, C: C2, E: E2, I: tot < 65536 ? Uint16Array.from(out) : Uint32Array.from(out) };
}
