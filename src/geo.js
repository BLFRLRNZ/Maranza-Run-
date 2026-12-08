import * as THREE from 'three';

const _v = new THREE.Vector3(), _n = new THREE.Vector3(), _nm = new THREE.Matrix3(), _c = new THREE.Color();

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
  // a,b,c,d = basso-sx, basso-dx, alto-dx, alto-sx visti dal lato della normale
  quad(a, b, c, d, n, uv) {
    const base = this.vc;
    this.p.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2], d[0], d[1], d[2]);
    for (let k = 0; k < 4; k++) this.n.push(n[0], n[1], n[2]);
    if (uv) this.u.push(uv[0], uv[1], uv[2], uv[1], uv[2], uv[3], uv[0], uv[3]);
    else if (this.uvFix) for (let k = 0; k < 4; k++) this.u.push(this.uvFix[0], this.uvFix[1]);
    else this.u.push(0, 0, 1, 0, 1, 1, 0, 1);
    if (this.hasColor) for (let k = 0; k < 4; k++) this.c.push(this.col[0], this.col[1], this.col[2]);
    this.i.push(base, base + 1, base + 2, base, base + 2, base + 3);
    this.vc += 4;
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
  add(geo, matrix) {
    const pos = geo.attributes.position, nor = geo.attributes.normal, uv = geo.attributes.uv;
    const base = this.vc;
    if (matrix) _nm.getNormalMatrix(matrix);
    for (let k = 0; k < pos.count; k++) {
      _v.fromBufferAttribute(pos, k);
      if (matrix) _v.applyMatrix4(matrix);
      this.p.push(_v.x, _v.y, _v.z);
      _n.fromBufferAttribute(nor, k);
      if (matrix) _n.applyMatrix3(_nm).normalize();
      this.n.push(_n.x, _n.y, _n.z);
      if (this.uvFix) this.u.push(this.uvFix[0], this.uvFix[1]);
      else if (uv) this.u.push(uv.getX(k), uv.getY(k));
      else this.u.push(0, 0);
      if (this.hasColor) this.c.push(this.col[0], this.col[1], this.col[2]);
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
  PRIM.sph = new THREE.SphereGeometry(1, 12, 9);
  PRIM.sphLo = new THREE.SphereGeometry(1, 7, 5);
  PRIM.cyl = new THREE.CylinderGeometry(1, 1, 1, 10);
  PRIM.cylLo = new THREE.CylinderGeometry(1, 1, 1, 6);
  PRIM.cone = new THREE.ConeGeometry(1, 1, 8);
  PRIM.cone4 = new THREE.ConeGeometry(1, 1, 4);
  PRIM.ico = new THREE.IcosahedronGeometry(1, 1);
  PRIM.ico0 = new THREE.IcosahedronGeometry(1, 0);
  PRIM.hemi = new THREE.SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2);
  PRIM.torus = new THREE.TorusGeometry(1, 0.12, 6, 18);
  PRIM.ring = new THREE.TorusGeometry(1, 0.06, 6, 24);
  PRIM.halfRing = new THREE.TorusGeometry(1, 0.012, 4, 20, Math.PI);
}

const CAPS = new Map();
export function capsule(r, h) {
  const k = r + '_' + h;
  let g = CAPS.get(k);
  if (!g) { g = new THREE.CapsuleGeometry(r, h, 4, 10); CAPS.set(k, g); }
  return g;
}
