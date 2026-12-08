import * as THREE from 'three';
import { PRIM } from './geo.js';
import { rand } from './util.js';

// Nuvole da cartone: grappoli di sfere bianche col fondo piatto e azzurrino, lontanissime.
// Seguono la camera (non si raggiungono mai) e girano piano intorno all'orizzonte. Un solo disegno.
export function makeClouds(scene) {
  const pos = [], col = [], idx = [];
  const src = PRIM.ico, sp = src.attributes.position, si = src.index;
  const m = new THREE.Matrix4(), v = new THREE.Vector3(), top = new THREE.Color('#ffffff'), bot = new THREE.Color('#c4d6ea'), c = new THREE.Color();
  const N = 15;
  for (let k = 0; k < N; k++) {
    const a = (k / N) * Math.PI * 2 + rand(-0.18, 0.18), R = rand(470, 640), S = rand(26, 46);
    const cx = Math.cos(a) * R, cz = Math.sin(a) * R, base = rand(150, 250) + (R - 470) * 0.15;
    const np = 5 + Math.floor(Math.random() * 4);
    for (let p = 0; p < np; p++) {
      const t = np === 1 ? 0 : p / (np - 1) - 0.5, mid = 1 - Math.abs(t) * 1.3;
      const r = S * (0.55 + 0.45 * mid) * rand(0.85, 1.15);
      // ogni nuvola è allungata lungo la tangente al cerchio, così si vede di lato
      const tx = -Math.sin(a), tz = Math.cos(a);
      const ox = cx + tx * t * S * 2.6 + rand(-0.2, 0.2) * S, oz = cz + tz * t * S * 2.6 + rand(-0.2, 0.2) * S;
      const oy = base + r * 0.55 + mid * S * 0.25;
      m.compose(v.set(ox, oy, oz), new THREE.Quaternion(), new THREE.Vector3(r, r * 0.82, r));
      const b0 = pos.length / 3;
      for (let i = 0; i < sp.count; i++) {
        v.fromBufferAttribute(sp, i).applyMatrix4(m);
        if (v.y < base) v.y = base + (v.y - base) * 0.12;
        pos.push(v.x, v.y, v.z);
        const h = Math.max(0, Math.min(1, (v.y - base) / (S * 1.1)));
        c.copy(bot).lerp(top, Math.pow(h, 0.7)); col.push(c.r, c.g, c.b);
      }
      for (let i = 0; i < si.count; i++) idx.push(b0 + si.getX(i));
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
  const mesh = new THREE.Mesh(g, mat);
  mesh.frustumCulled = false; mesh.renderOrder = -1;
  scene.add(mesh);
  return {
    mesh, mat,
    update(cam, t) { mesh.position.set(cam.x, 0, cam.z); mesh.rotation.y = t * 0.0035; },
  };
}
