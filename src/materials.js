import * as THREE from 'three';
import { TEX, FACADE, facadeTextures } from './textures.js';

export const MAT = { facade: {}, groundFloor: {} };

// Mondo curvo (alla Subway Surfers): le cose lontane scendono sotto l'orizzonte.
// Lo spostamento è calcolato rispetto alla camera, quindi vale in ogni direzione e dopo le curve.
export const CURVE = { value: 0.0011 };
const BEND = `
{
  vec3 upV = (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz;
  float hy = dot(mvPosition.xyz, upV);
  float d2 = max(dot(mvPosition.xyz, mvPosition.xyz) - hy * hy, 0.0);
  mvPosition.xyz -= upV * (uCurve * d2);
  gl_Position = projectionMatrix * mvPosition;
}`;
// bordo luminoso morbido per i personaggi (stacca la sagoma dallo sfondo, effetto "cartone")
const RIM = `
{
  float rimF = 1.0 - max(dot(normalize(normal), normalize(vViewPosition)), 0.0);
  outgoingLight += vec3(1.0, 0.94, 0.84) * pow(rimF, 2.8) * 0.42;
}
#include <opaque_fragment>`;
export function bend(m, rim = false) {
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uCurve = CURVE;
    sh.vertexShader = 'uniform float uCurve;\n' + sh.vertexShader;
    if (m.isSpriteMaterial) sh.vertexShader = sh.vertexShader.replace('gl_Position = projectionMatrix * mvPosition;', 'gl_Position = projectionMatrix * mvPosition;' + BEND);
    else sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>' + BEND);
    if (rim) sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', RIM);
  };
  m.customProgramCacheKey = () => (rim ? 'bend-rim' : 'bend');
  return m;
}

export function initMaterials() {
  const L = (o) => new THREE.MeshLambertMaterial(o);
  MAT.prop = L({ vertexColors: true });
  MAT.char = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 24, specular: 0x2a2a2a });
  MAT.glow = new THREE.MeshBasicMaterial({ vertexColors: true });
  for (const k of Object.keys(FACADE)) {
    const t = facadeTextures(k);
    MAT.facade[k] = L({ map: t.upper, vertexColors: true });
    MAT.groundFloor[k] = L({ map: t.ground, vertexColors: true });
  }
  MAT.pave = L({ map: TEX.pave });
  MAT.lastre = L({ map: TEX.lastre });
  MAT.sidewalk = L({ map: TEX.sidewalk });
  MAT.terrazzo = L({ map: TEX.terrazzo });
  MAT.mosaic = L({ map: TEX.mosaic });
  MAT.water = L({ map: TEX.water });
  MAT.dirt = L({ map: TEX.dirt });
  MAT.brick = L({ map: TEX.brick });
  MAT.metroWall = L({ map: TEX.metroWall });
  MAT.metroCeil = new THREE.MeshBasicMaterial({ map: TEX.metroCeil, color: 0x8a8a8a });
  MAT.galleria = L({ map: TEX.galleria });
  MAT.duomo = L({ map: TEX.duomo, vertexColors: true });
  MAT.fence = L({ map: TEX.fence, alphaTest: 0.5, side: THREE.DoubleSide });
  MAT.rail = L({ map: TEX.railing, alphaTest: 0.5, side: THREE.DoubleSide });
  MAT.vault = L({ map: TEX.vault, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  MAT.signs = L({ map: TEX.signs });
  MAT.signsLit = new THREE.MeshBasicMaterial({ map: TEX.signs });
  MAT.tramSide = L({ map: TEX.tramSide });
  MAT.tramFront = L({ map: TEX.tramFront });
  MAT.shadow = new THREE.MeshBasicMaterial({ map: TEX.blob, transparent: true, depthWrite: false });
  MAT.glowSprite = new THREE.SpriteMaterial({ map: TEX.glow, color: 0xffd86b, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  MAT.coin = new THREE.MeshPhongMaterial({ color: 0xffc21f, emissive: 0x6a4200, specular: 0xfff2b8, shininess: 70 });
  MAT.shield = new THREE.MeshBasicMaterial({ color: 0xffcf5a, transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending });
  MAT.skyline = new THREE.MeshBasicMaterial({ map: TEX.skyline, transparent: true, depthWrite: false, fog: false, color: 0x9fb0c4, opacity: 0.75, side: THREE.BackSide });
  // tutto il mondo si curva, tranne lo skyline sullo sfondo
  for (const [k, m] of Object.entries(MAT)) {
    if (k === 'skyline') continue;
    if (k === 'facade' || k === 'groundFloor') { for (const f of Object.values(m)) bend(f); continue; }
    bend(m, k === 'char' || k === 'coin');
  }
}
