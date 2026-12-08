import * as THREE from 'three';
import { TEX, FACADE, facadeTextures } from './textures.js';

export const MAT = { facade: {}, groundFloor: {} };

export function initMaterials() {
  const L = (o) => new THREE.MeshLambertMaterial(o);
  MAT.prop = L({ vertexColors: true });
  MAT.char = L({ vertexColors: true });
  MAT.glow = new THREE.MeshBasicMaterial({ vertexColors: true });
  for (const k of Object.keys(FACADE)) {
    const t = facadeTextures(k);
    MAT.facade[k] = L({ map: t.upper });
    MAT.groundFloor[k] = L({ map: t.ground });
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
  MAT.coin = L({ color: 0xffc62e, emissive: 0x6a4700 });
  MAT.shield = new THREE.MeshBasicMaterial({ color: 0xffcf5a, transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending });
  MAT.skyline = new THREE.MeshBasicMaterial({ map: TEX.skyline, transparent: true, depthWrite: false, fog: false, color: 0x9fb0c4, opacity: 0.75, side: THREE.BackSide });
}
