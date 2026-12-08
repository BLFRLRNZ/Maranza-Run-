// Zone di Milano: aspetto, luce e ostacoli tipici
export const ZONES = {
  centro: {
    label: 'Centro · Duomo',
    facades: ['ocra', 'crema', 'rosso', 'grigio', 'mattone'],
    floors: [3, 6], ground: 'pave', side: 'buildings', segs: [3, 5], tram: true,
    env: { top: 0x2f7fe0, hor: 0xcfe3f6, fog: 0xd5e1ec, near: 45, far: 210, hemiSky: 0xd2e2ff, hemiGround: 0x9c8a72, hemi: 1.75, sun: 0xfff0d2, sunI: 3.0 , glow: 0.18 },
  },
  navigli: {
    label: 'Navigli',
    facades: ['giallo', 'arancio', 'rosa', 'verde'],
    floors: [2, 4], ground: 'lastre', side: 'canal', segs: [3, 4], tram: false,
    env: { top: 0x4766d2, hor: 0xffc08c, fog: 0xf0c39e, near: 38, far: 195, hemiSky: 0xffdcc2, hemiGround: 0x7a6050, hemi: 1.75, sun: 0xffc47f, sunI: 3.1 , glow: 0.85 },
  },
  metro: {
    label: 'Metro M1',
    facades: ['grigio'],
    floors: [1, 1], ground: 'terrazzo', side: 'tunnel', segs: [2, 3], tram: false,
    env: { top: 0x1a1816, hor: 0x1a1816, fog: 0x1c1a18, near: 14, far: 95, hemiSky: 0xf2eadf, hemiGround: 0x3a332c, hemi: 1.7, sun: 0xfff1dc, sunI: 0.5 , glow: 1.0 },
  },
  moderno: {
    label: 'Porta Nuova',
    facades: ['vetro', 'vetro2', 'scuro', 'pannelli'],
    floors: [7, 15], ground: 'lastre', side: 'buildings', segs: [3, 5], tram: false,
    env: { top: 0x2a84ec, hor: 0xd0e6fa, fog: 0xcde0f2, near: 48, far: 225, hemiSky: 0xdbe8ff, hemiGround: 0x6a7682, hemi: 1.75, sun: 0xfffaf0, sunI: 2.95 , glow: 0.3 },
  },
};
export const ZONE_ORDER = ['centro', 'navigli', 'metro', 'moderno'];
export const FOG_EVENT = { fog: 0xd7dada, near: 3, far: 38 , glow: 0.7 };
