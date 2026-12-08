import * as THREE from 'three';
import { TEX, FACADE, facadeTextures } from './textures.js';

export const MAT = { facade: {}, groundFloor: {} };

// Mondo curvo (alla Subway Surfers): le cose lontane scendono sotto l'orizzonte.
// Lo spostamento si calcola nello spazio del mondo rispetto alla camera principale (CAMPOS):
// così vale in ogni direzione, dopo le curve, ed è identico anche nel passaggio delle ombre.
export const CURVE = { value: 0.0011 };
export const CAMPOS = { value: new THREE.Vector3() };
const BEND = `
{
  vec4 bw = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
    bw = instanceMatrix * bw;
  #endif
  bw = modelMatrix * bw;
  vec2 bd = bw.xz - uCamPos.xz;
  bw.y -= uCurve * dot(bd, bd);
  mvPosition = viewMatrix * bw;
  gl_Position = projectionMatrix * mvPosition;
}`;
// la posizione nel mondo usata per leggere la mappa d'ombra va piegata allo stesso modo
const BEND_WP = `
#if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0
{ vec2 bd2 = worldPosition.xz - uCamPos.xz; worldPosition.y -= uCurve * dot(bd2, bd2); }
#endif`;
const BEND_SPRITE = `
{
  vec2 bd = modelMatrix[3].xz - uCamPos.xz;
  mvPosition.xyz -= (viewMatrix * vec4(0.0, uCurve * dot(bd, bd), 0.0, 0.0)).xyz;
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
    sh.uniforms.uCurve = CURVE; sh.uniforms.uCamPos = CAMPOS;
    sh.vertexShader = 'uniform float uCurve;\nuniform vec3 uCamPos;\n' + sh.vertexShader;
    if (m.isSpriteMaterial) sh.vertexShader = sh.vertexShader.replace('gl_Position = projectionMatrix * mvPosition;', 'gl_Position = projectionMatrix * mvPosition;' + BEND_SPRITE);
    else {
      sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>' + BEND);
      sh.vertexShader = sh.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>' + BEND_WP);
    }
    if (rim) sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', RIM);
  };
  m.customProgramCacheKey = () => (rim ? 'bend2-rim' : 'bend2');
  return m;
}
// ---- Ombre ----
// materiale di profondità piegato come il mondo, usato da tutto ciò che fa ombra
export const DEPTH = bend(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }));
const flag = (m, cast, receive, both = false) => { m.userData.cast = cast; m.userData.receive = receive; if (both) m.shadowSide = THREE.DoubleSide; };
// applica a un oggetto (e ai figli) le regole d'ombra dei loro materiali
export function shadowize(obj) {
  obj.traverse((o) => {
    if (!o.isMesh) return;
    const u = o.material.userData || {};
    o.castShadow = !!u.cast; o.receiveShadow = !!u.receive;
    if (o.castShadow) o.customDepthMaterial = DEPTH;
  });
  return obj;
}

export function initMaterials() {
  const L = (o) => new THREE.MeshLambertMaterial(o);
  MAT.prop = L({ vertexColors: true });
  MAT.char = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 24, specular: 0x2a2a2a });
  MAT.charCamo = new THREE.MeshPhongMaterial({ vertexColors: true, map: TEX.camoCloth, shininess: 16, specular: 0x1c1c1c });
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
  MAT.graffiti = L({ map: TEX.graffiti, alphaTest: 0.45, alphaToCoverage: true });
  // aloni delle luci: punti additivi con la dimensione per punto (attributo hsize)
  MAT.halo = new THREE.PointsMaterial({ map: TEX.glow, size: 1, sizeAttenuation: true, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.2 });
  // cartelli delle fermate (illuminati) e il buio in fondo alle scale della metro
  MAT.station = new THREE.MeshBasicMaterial({ map: TEX.stations });
  MAT.stationWall = L({ map: TEX.stations });
  MAT.void = new THREE.MeshBasicMaterial({ color: 0x000000 });
  // gazebo dei soldati: telo mimetico e balza con lo stemma
  MAT.camo = L({ map: TEX.camo });
  MAT.emblem = L({ map: TEX.emblem, side: THREE.DoubleSide });
  // scia luminosa del monopattino: nastro additivo con trasparenza per vertice
  MAT.trail = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false });
  MAT.skyline = new THREE.MeshBasicMaterial({ map: TEX.skyline, transparent: true, depthWrite: false, fog: false, color: 0x9fb0c4, opacity: 0.75, side: THREE.BackSide });
  // chi fa ombra e chi la riceve: i palazzi fanno ombra sulla strada, i pavimenti la ricevono soltanto
  for (const k of ['prop', 'char', 'charCamo', 'brick', 'galleria', 'duomo', 'tramSide', 'tramFront', 'metroWall']) if (MAT[k]) flag(MAT[k], true, true, k === 'brick' || k === 'galleria' || k === 'duomo' || k === 'metroWall');
  for (const f of [...Object.values(MAT.facade), ...Object.values(MAT.groundFloor)]) flag(f, true, true, true);
  for (const k of ['pave', 'lastre', 'sidewalk', 'terrazzo', 'mosaic', 'dirt', 'water', 'fence', 'rail', 'signs', 'graffiti', 'stationWall']) if (MAT[k]) flag(MAT[k], false, true);
  if (MAT.metroCeil) flag(MAT.metroCeil, true, false, true);
  flag(MAT.camo, true, true, true); flag(MAT.emblem, true, true, true);
  // tutto il mondo si curva, tranne lo skyline sullo sfondo
  for (const [k, m] of Object.entries(MAT)) {
    if (k === 'skyline') continue;
    if (k === 'halo') {
      bend(m);
      const ob = m.onBeforeCompile;
      m.onBeforeCompile = (sh) => { ob(sh); sh.vertexShader = sh.vertexShader.replace('uniform float size;', 'uniform float size;\nattribute float hsize;').replace('gl_PointSize = size;', 'gl_PointSize = size * hsize;'); };
      m.customProgramCacheKey = () => 'bend2-halo';
      continue;
    }
    if (k === 'facade' || k === 'groundFloor') { for (const f of Object.values(m)) bend(f); continue; }
    bend(m, k === 'char' || k === 'charCamo' || k === 'coin');
  }
}
