import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const _v = new THREE.Vector3(), _n = new THREE.Vector3(), _nm = new THREE.Matrix3(), _c = new THREE.Color();
const STEP = 8;
const hlen = (p, q) => Math.hypot(q[0] - p[0], q[2] - p[2]);

// Accumula quadrilateri e geometrie in un'unica BufferGeometry (una sola chiamata di disegno)
export class GeoBuilder {
  constructor(opts = {}) {
    this.hasColor = !!opts.colors;
    this.p = []; this.n = []; this.u = []; this.c = []; this.i = [];
    this.vc = 0;
    this.col = [1, 1, 1];
    this.uvFix = null;
  }
  color(hex) { _c.set(hex); this.col = [_c.r, _c.g, _c.b]; return this; }
  get empty() { return this.vc === 0; }
  // a,b,c,d = basso-sx, basso-dx, alto-dx, alto-sx visti dal lato della normale.
  // I quadrilateri lunghi in orizzontale vengono suddivisi: il mondo curvo piega i vertici,
  // e un pezzo troppo lungo affonderebbe nel mezzo.
  quad(a, b, c, d, n, uv) { this.quadG(a, b, c, d, n, uv, 1, 1); }
  // come quad, ma con il colore che sfuma dal basso (g0) all'alto (g1)
  quadG(a, b, c, d, n, uv, g0, g1) {
    const nu = Math.max(1, Math.ceil(Math.max(hlen(a, b), hlen(d, c)) / STEP));
    const nv = Math.max(1, Math.ceil(Math.max(hlen(a, d), hlen(b, c)) / STEP));
    const base = this.vc, c0 = this.col;
    const u0 = uv ? uv[0] : 0, v0 = uv ? uv[1] : 0, u1 = uv ? uv[2] : 1, v1 = uv ? uv[3] : 1;
    for (let j = 0; j <= nv; j++) {
      const fv = j / nv, g = g0 + (g1 - g0) * fv;
      for (let i = 0; i <= nu; i++) {
        const fu = i / nu;
        for (let k = 0; k < 3; k++) {
          const lo = a[k] + (b[k] - a[k]) * fu, hi = d[k] + (c[k] - d[k]) * fu;
          this.p.push(lo + (hi - lo) * fv);
        }
        this.n.push(n[0], n[1], n[2]);
        if (!uv && this.uvFix) this.u.push(this.uvFix[0], this.uvFix[1]);
        else this.u.push(u0 + (u1 - u0) * fu, v0 + (v1 - v0) * fv);
        if (this.hasColor) this.c.push(c0[0] * g, c0[1] * g, c0[2] * g);
      }
    }
    const row = nu + 1;
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const q = base + j * row + i;
      this.i.push(q, q + 1, q + row + 1, q, q + row + 1, q + row);
    }
    this.vc += row * (nv + 1);
  }
  // scatola allineata agli assi; uvf(faccia, du, dv) -> [u0, v0, u1, v1]
  box(x0, y0, z0, x1, y1, z1, faces = 'px nx py ny pz nz', uvf = null) {
    const U = (f, du, dv) => (uvf ? uvf(f, du, dv) : null);
    if (faces.includes('px')) this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], U('px', z1 - z0, y1 - y0));
    if (faces.includes('nx')) this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], U('nx', z1 - z0, y1 - y0));
    if (faces.includes('py')) this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0], U('py', x1 - x0, z1 - z0));
    if (faces.includes('ny')) this.quad([x1, y0, z1], [x0, y0, z1], [x0, y0, z0], [x1, y0, z0], [0, -1, 0], U('ny', x1 - x0, z1 - z0));
    if (faces.includes('pz')) this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], U('pz', x1 - x0, y1 - y0));
    if (faces.includes('nz')) this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], U('nz', x1 - x0, y1 - y0));
  }
  // shade(x, y, z) facoltativo: moltiplica il colore in base alla posizione locale del vertice
  add(geo, matrix, shade) {
    // le scatole dei piccoli oggetti diventano smussate (raggio vero, non deformato dalla scala)
    if (geo === PRIM.box && matrix && this.round !== false) {
      matrix.decompose(_p2, _q2, _s2);
      const mn = Math.min(_s2.x, _s2.y, _s2.z), mx = Math.max(_s2.x, _s2.y, _s2.z);
      if (mn >= 0.035 && mx <= 3.2 && _s2.x > 0 && _s2.y > 0 && _s2.z > 0) {
        geo = roundedBox(_s2.x, _s2.y, _s2.z);
        matrix = _m2.compose(_p2, _q2, _one);
      }
    }
    if (!shade && geo.userData.shade) shade = geo.userData.shade;
    const pos = geo.attributes.position, nor = geo.attributes.normal, uv = geo.attributes.uv;
    const base = this.vc;
    if (matrix) _nm.getNormalMatrix(matrix);
    for (let k = 0; k < pos.count; k++) {
      _v.fromBufferAttribute(pos, k);
      const f = shade ? shade(_v.x, _v.y, _v.z) : 1;
      if (matrix) _v.applyMatrix4(matrix);
      this.p.push(_v.x, _v.y, _v.z);
      _n.fromBufferAttribute(nor, k);
      if (matrix) _n.applyMatrix3(_nm).normalize();
      this.n.push(_n.x, _n.y, _n.z);
      if (this.uvFix) this.u.push(this.uvFix[0], this.uvFix[1]);
      else if (uv) this.u.push(uv.getX(k), uv.getY(k));
      else this.u.push(0, 0);
      if (this.hasColor) this.c.push(this.col[0] * f, this.col[1] * f, this.col[2] * f);
    }
    if (geo.index) { const ix = geo.index; for (let k = 0; k < ix.count; k++) this.i.push(base + ix.getX(k)); }
    else for (let k = 0; k < pos.count; k++) this.i.push(base + k);
    this.vc += pos.count;
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    if (this.hasColor) g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setIndex(this.vc > 65000 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1));
    g.computeBoundingSphere();
    return g;
  }
}

const _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _p = new THREE.Vector3();
const _p2 = new THREE.Vector3(), _q2 = new THREE.Quaternion(), _s2 = new THREE.Vector3(), _one = new THREE.Vector3(1, 1, 1), _m2 = new THREE.Matrix4();
const RBOX = new Map();
function roundedBox(w, h, d) {
  const q = (v) => Math.round(v * 100) / 100;
  w = q(w); h = q(h); d = q(d);
  const k = w + '_' + h + '_' + d;
  let g = RBOX.get(k);
  if (!g) {
    const r = Math.min(0.12, 0.3 * Math.min(w, h, d));
    g = new RoundedBoxGeometry(w, h, d, Math.max(w, h, d) > 1.5 ? 2 : 1, r);
    RBOX.set(k, g);
  }
  return g;
}
export function M(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
  _e.set(rx, ry, rz);
  _q.setFromEuler(_e);
  _s.set(sx, sy, sz);
  _p.set(x, y, z);
  return new THREE.Matrix4().compose(_p, _q, _s);
}

export const PRIM = {};
export function initPrims() {
  PRIM.box = new THREE.BoxGeometry(1, 1, 1);
  PRIM.rbox = new RoundedBoxGeometry(1, 1, 1, 2, 0.18);
  PRIM.sphHi = new THREE.SphereGeometry(1, 26, 18);
  PRIM.sph = new THREE.SphereGeometry(1, 16, 12);
  PRIM.sphLo = new THREE.SphereGeometry(1, 10, 7);
  PRIM.sphXs = new THREE.SphereGeometry(1, 7, 5);
  PRIM.cyl = new THREE.CylinderGeometry(1, 1, 1, 18);
  PRIM.cylLo = new THREE.CylinderGeometry(1, 1, 1, 10);
  PRIM.cone = new THREE.ConeGeometry(1, 1, 16);
  PRIM.halfDisc = new THREE.CylinderGeometry(1, 1, 1, 20, 1, false, Math.PI / 2, Math.PI);
  PRIM.blob = blobGeo(3, 0.1, 1);
  PRIM.blob2 = blobGeo(2, 0.13, 7);
  PRIM.cone4 = new THREE.ConeGeometry(1, 1, 4);
  // chiome e cespugli: palle morbide e un po' irregolari, più scure sotto
  const leafShade = (x, y) => 0.7 + 0.36 * Math.max(0, Math.min(1, y * 0.5 + 0.5));
  PRIM.ico = blobGeo(2, 0.09, 1.3); PRIM.ico.userData.shade = leafShade;
  PRIM.ico0 = blobGeo(1, 0.07, 4.1); PRIM.ico0.userData.shade = leafShade;
  PRIM.hemi = new THREE.SphereGeometry(1, 22, 10, 0, Math.PI * 2, 0, Math.PI / 2);
  PRIM.cap = new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.56);
  PRIM.trunk = new THREE.CylinderGeometry(0.75, 1, 1, 10);
  PRIM.torus = new THREE.TorusGeometry(1, 0.12, 6, 20);
  PRIM.ring = new THREE.TorusGeometry(1, 0.06, 8, 32);
  PRIM.halfRing = new THREE.TorusGeometry(1, 0.012, 4, 20, Math.PI);
}

// sfera liscia un po' irregolare: chiome degli alberi, cespugli
function blobGeo(detail, amp, seed) {
  let g = new THREE.IcosahedronGeometry(1, detail);
  g.deleteAttribute('normal'); g.deleteAttribute('uv');
  g = mergeVertices(g);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const n = 1 + amp * (Math.sin(x * 3.1 + seed) * Math.cos(y * 2.7 + seed * 0.7) + Math.sin(z * 3.7 - seed) * 0.6);
    p.setXYZ(i, x * n, y * n, z * n);
  }
  g.computeVertexNormals();
  const uv = new Float32Array(p.count * 2);
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}
// testa da cartone in un unico pezzo: cranio rotondo, guance piene e mento in avanti, senza giunture
const HS = { x: 0.118, yUp: 0.132, yLo: 0.142, z: 0.124, jaw: 0.028, cheek: 0.05, y0: 0.005 };
const cheekK = (yu) => Math.exp(-(((yu + 0.3) / 0.4) ** 2));
const jawK = (yu, zu) => { const low = Math.max(0, -yu), front = Math.max(0, -zu); return front * low * (1 - low * 0.5); };
let HEAD = null;
export function headGeo() {
  if (HEAD) return HEAD;
  let g = new THREE.SphereGeometry(1, 28, 20);
  g.deleteAttribute('normal'); g.deleteAttribute('uv');
  g = mergeVertices(g);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    p.setXYZ(i, x * HS.x * (1 + HS.cheek * cheekK(y)), y * (y < 0 ? HS.yLo : HS.yUp) + HS.y0, z * HS.z - HS.jaw * jawK(y, z));
  }
  g.computeVertexNormals();
  HEAD = g;
  return g;
}
// z della superficie davanti alla faccia nel punto (x, y): serve per appoggiare occhi, bocca e sopracciglia
export function faceZ(x, y) {
  const yu = Math.max(-0.99, Math.min(0.99, (y - HS.y0) / (y < HS.y0 ? HS.yLo : HS.yUp)));
  const xu = x / (HS.x * (1 + HS.cheek * cheekK(yu)));
  const zu = -Math.sqrt(Math.max(0, 1 - xu * xu - yu * yu));
  return zu * HS.z - HS.jaw * jawK(yu, zu);
}
// arto morbido: profilo ruotato (tornio), più largo in alto, con le estremità arrotondate
const LATHES = new Map();
export function limb(r0, r1, L, bulge = 0.1, seg = 12) {
  const key = [r0, r1, L, bulge, seg].join('_');
  let g = LATHES.get(key);
  if (g) return g;
  const pts = [];
  const capN = 3, sideN = 6;
  for (let i = 0; i <= capN; i++) { const a = (Math.PI / 2) * (i / capN); pts.push(new THREE.Vector2(Math.cos(a) * r1, -L - Math.sin(a) * r1 * 0.85)); }
  pts.reverse();
  for (let i = sideN - 1; i >= 1; i--) { const t = i / sideN; pts.push(new THREE.Vector2(r0 + (r1 - r0) * t + Math.sin(t * Math.PI) * bulge * (r0 + r1) * 0.5, -t * L)); }
  for (let i = 0; i <= capN; i++) { const a = (Math.PI / 2) * (i / capN); pts.push(new THREE.Vector2(Math.cos(a) * r0, Math.sin(a) * r0 * 0.85)); }
  g = new THREE.LatheGeometry(pts, seg);
  LATHES.set(key, g);
  return g;
}
// profilo generico al tornio (punti [raggio, y] dal basso verso l'alto)
export function lathe(points, seg = 22) {
  const key = 'L' + seg + JSON.stringify(points);
  let g = LATHES.get(key);
  if (!g) { g = new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), seg); LATHES.set(key, g); }
  return g;
}
const CAPS = new Map();
// capsula leggera per dettagli sottili (righe, cinghie, sopracciglia)
export function capsuleMid(r, h) {
  const k = 'mid' + r + '_' + h;
  let g = CAPS.get(k);
  if (!g) { g = new THREE.CapsuleGeometry(r, h, 4, 12); CAPS.set(k, g); }
  return g;
}
export function capsuleLo(r, h) {
  const k = 'lo' + r + '_' + h;
  let g = CAPS.get(k);
  if (!g) { g = new THREE.CapsuleGeometry(r, h, 2, 7); CAPS.set(k, g); }
  return g;
}
export function capsule(r, h) {
  const k = r + '_' + h;
  let g = CAPS.get(k);
  if (!g) { g = new THREE.CapsuleGeometry(r, h, 6, 16); CAPS.set(k, g); }
  return g;
}
