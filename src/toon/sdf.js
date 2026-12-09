// Piccolo kit per "scolpire" con le funzioni di distanza (SDF) e trasformarle in mesh.
export const sqrt = Math.sqrt, abs = Math.abs, max = Math.max, min = Math.min, sin = Math.sin, cos = Math.cos;
export const T = { id: 0, xa: null };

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
export function meshSDF(F, paint, lo, hi, h, ao = 1) {
  const R = 4, hc = h * R;
  const cx = Math.ceil((hi[0] - lo[0]) / hc), cy = Math.ceil((hi[1] - lo[1]) / hc), cz = Math.ceil((hi[2] - lo[2]) / hc);
  const nx = cx * R + 1, ny = cy * R + 1, nz = cz * R + 1, sxy = nx * ny;
  const x0 = lo[0], y0 = lo[1], z0 = lo[2];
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
    T.xa = null;
    const col = paint(px, py, pz, gx, gy, gz, T.id);
    if (T.xa) {
      // maschera e colore (radice del valore lineare: più precisione negli scuri), con l'occlusione già applicata
      if (!E) E = new Uint8Array(nv * 12);
      const A = T.xa, o = 12 * n;
      for (let q = 0; q < 12; q++) E[o + q] = Math.round(255 * clamp01(q % 4 === 0 ? A[q] : Math.sqrt(A[q] * occ)));
    }
    P[3 * n] = px; P[3 * n + 1] = py; P[3 * n + 2] = pz;
    N[3 * n] = gx; N[3 * n + 1] = gy; N[3 * n + 2] = gz;
    C[3 * n] = col[0] * occ; C[3 * n + 1] = col[1] * occ; C[3 * n + 2] = col[2] * occ;
  }
  return { P, N, C, E, I: nv < 65536 ? Uint16Array.from(idx) : Uint32Array.from(idx) };
}
