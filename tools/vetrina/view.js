// Vetrina dei personaggi scolpiti: li mostra da vicino (davanti, dietro, di lato, faccia, mani, scarpe)
// per controllarli mentre si costruiscono. Si apre tools/vetrina/vetrina.html (creato da build.mjs).
import * as THREE from 'three';
import { initPrims } from '../../src/geo.js';
import { initTextures } from '../../src/textures.js';
import { initMaterials, CURVE, RIMMIX } from '../../src/materials.js';
window.RIMMIX = RIMMIX;
import { makeToonRig, toonLoad, releaseRig, SHADOW_LAYER } from '../../src/toon/toon.js';
import * as CH from '../../src/characters.js';
import { sampleClip, applyClip, CLIP } from '../../src/mocap.js';

initPrims(); initTextures(); initMaterials();
CURVE.value = 0;
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace(
  'vec3 CustomToneMapping( vec3 color ) { return color; }',
  `vec3 CustomToneMapping( vec3 color ) {
  float l = dot( color, vec3( 0.2126, 0.7152, 0.0722 ) );
  color = max( mix( vec3( l ), color, 1.2 ), 0.0 );
  return NeutralToneMapping( color );
}`);
const TW = 400, TH = 500, COLS = 4, ROWS = 2;
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(TW * COLS, TH * ROWS);
renderer.toneMapping = THREE.CustomToneMapping;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.setScissorTest(true);
document.body.style.margin = '0';
document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xd9d2c6);
const hemi = new THREE.HemisphereLight(0xfff4e4, 0x7a6c5e, 2.1);
const sun = new THREE.DirectionalLight(0xffecd0, 2.3);
sun.position.set(-1.4, 4, -2.2); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -2, right: 2, top: 2.5, bottom: -0.5, near: 0.5, far: 10 });
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
sun.shadow.camera.layers.enable(SHADOW_LAYER);
scene.add(hemi, sun);
const ground = new THREE.Mesh(new THREE.CircleGeometry(3, 48), new THREE.MeshLambertMaterial({ color: 0xbdb5a8 }));
ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
const cam = new THREE.PerspectiveCamera(30, TW / TH, 0.05, 50);
let rig = null;
const _v = new Float32Array(28);
function pose(r, kind, t) {
  if (kind === 'run') { applyClip(r, sampleClip('run', (t % 1) * CLIP.run.dur, _v)); }
  else if (kind === 'walkphone') CH.poseWalk(r, t * 6, true);
  else if (kind === 'idle') CH.poseIdle(r, t);
  else CH.resetPose(r);
  if (r.spec.selfie && CH.poseSelfie && kind !== 'walkphone' && kind !== 'still') CH.poseSelfie(r, t, 1);
  if (r.spec.chill && CH.poseChill && (kind === 'run' || kind === 'idle')) CH.poseChill(r, window.chillT !== undefined ? window.chillT : t, 1, kind);
  if (window.tune) { const [a, b, c, e] = window.tune; r.shR.rotation.set(a, b, c); r.elR.rotation.x = e; }
}
// più pose della stessa figura, una per riquadro: tunes = [[sx, sy, sz, gomito], ...]
window.shootTunes = async (id, tunes, view = 'front', kind = 'run', t = 0.25) => {
  await toonLoad(id, 0, 0);
  if (rig) scene.remove(rig.root);
  rig = makeToonRig({ toon: id, selfie: true }, { ankles: true });
  scene.add(rig.root);
  rig.root.traverse((o) => { if (o.isMesh) { o.castShadow = !o.userData.noCast; o.receiveShadow = !o.userData.shadowOnly; } });
  await new Promise((r) => setTimeout(r, 50));
  tunes.forEach((tu, i) => {
    window.tune = tu; pose(rig, kind, t); rig.root.updateMatrixWorld(true);
    const v = Array.isArray(view) ? view[i % view.length] : view;
    const [px, py, pz, tx, ty, tz, fov] = VIEWS[v] || v;
    const c = i % COLS, rr = Math.floor(i / COLS);
    cam.fov = fov; cam.aspect = TW / TH; cam.updateProjectionMatrix();
    cam.position.set(px, py, pz); cam.lookAt(tx, ty, tz);
    renderer.setViewport(c * TW, (ROWS - 1 - rr) * TH, TW, TH); renderer.setScissor(c * TW, (ROWS - 1 - rr) * TH, TW, TH);
    renderer.render(scene, cam);
  });
  window.tune = null;
  return true;
};
// viste: [px, py, pz, tx, ty, tz, fov]
const VIEWS = {
  front: [0, 1.05, -4.6, 0, 0.98, 0, 30], back: [0, 1.05, 4.6, 0, 0.98, 0, 30], q3: [-2.6, 1.3, -3.6, 0, 0.98, 0, 30], side: [4.6, 1.05, 0, 0, 0.98, 0, 30],
  game: [0, 3.0, 4.9, 0, 0.9, -2, 52], face: [0, 1.66, -1.05, 0, 1.64, 0, 22], mouth: [0, 1.515, -0.72, 0, 1.515, 0, 14], mouth3: [-0.42, 1.52, -0.6, 0, 1.515, -0.1, 16], face3: [-0.75, 1.68, -0.8, 0, 1.64, 0, 22], hair: [1.05, 1.6, 0.25, 0, 1.55, 0.05, 30],
  handL: [-0.55, 0.8, -0.7, -0.3, 0.78, -0.05, 26], handR: [0.55, 1.3, -0.9, 0.25, 1.25, -0.2, 30], shoes: [0.65, 0.25, -0.85, 0.06, 0.1, 0, 24], torso: [0, 1.15, -1.5, 0, 1.1, 0, 26],
};
// hi: col primo piano del protagonista (quello che si vede nel negozio e nella scenetta)
window.shoot = async (id, views, kind = 'idle', t = 0.3, hi = false) => {
  await toonLoad(id, 0, 0);
  if (rig) { scene.remove(rig.root); releaseRig(rig); }
  rig = makeToonRig({ toon: id, selfie: id === 'baddie', chill: String(id).split('~')[0] === 'fattone' }, { ankles: true, closeUp: hi });
  scene.add(rig.root);
  // un personaggio vestito si costruisce solo quando c'è chi lo usa: si aspetta il dettaglio da vicino
  for (let i = 0; i < 900 && !(rig.levels[0] && rig.levels[1] && (!hi || rig.levels[2])); i++) await new Promise((r) => setTimeout(r, 50));
  window.tris = 0; rig.root.traverse((o) => { if (o.isMesh && !o.userData.shadowOnly && o.parent && o.parent.isLOD && o.parent.levels[0].object === o) window.tris += o.geometry.index.count / 3; });
  rig.root.traverse((o) => { if (o.isMesh) { o.castShadow = !o.userData.noCast; o.receiveShadow = !o.userData.shadowOnly; } });
  await new Promise((r) => setTimeout(r, 50));
  pose(rig, kind, t);
  rig.root.updateMatrixWorld(true);
  views.forEach((v, i) => {
    const [px, py, pz, tx, ty, tz, fov] = VIEWS[v] || v;
    const c = i % COLS, rr = Math.floor(i / COLS);
    cam.fov = fov; cam.aspect = TW / TH; cam.updateProjectionMatrix();
    cam.position.set(px, py, pz); cam.lookAt(tx, ty, tz);
    renderer.setViewport(c * TW, (ROWS - 1 - rr) * TH, TW, TH); renderer.setScissor(c * TW, (ROWS - 1 - rr) * TH, TW, TH);
    renderer.render(scene, cam);
  });
  return true;
};
// per le prove: il personaggio in vetrina e la funzione che lo ridisegna
window.rigNow = () => rig;
window.ready = true;
