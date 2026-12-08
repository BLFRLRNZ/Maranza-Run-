// Zone di Milano: aspetto, luce e ostacoli tipici
export const ZONES = {
  centro: {
    label: 'Centro · Duomo',
    facades: ['ocra', 'crema', 'rosso', 'grigio', 'mattone'],
    floors: [3, 6], ground: 'pave', side: 'buildings', segs: [3, 5], tram: true,
    env: { top: 0x5a8fd6, hor: 0xe9e0d0, fog: 0xdcd4c7, near: 40, far: 195, hemiSky: 0xfff4e4, hemiGround: 0x7a6c5e, hemi: 2.1, sun: 0xffecd0, sunI: 2.3 },
  },
  navigli: {
    label: 'Navigli',
    facades: ['giallo', 'arancio', 'rosa', 'verde'],
    floors: [2, 4], ground: 'lastre', side: 'canal', segs: [3, 4], tram: false,
    env: { top: 0x5a6db3, hor: 0xf5b27c, fog: 0xe6b893, near: 34, far: 185, hemiSky: 0xffdcbc, hemiGround: 0x6c5848, hemi: 2.0, sun: 0xffbd84, sunI: 2.6 },
  },
  metro: {
    label: 'Metro M1',
    facades: ['grigio'],
    floors: [1, 1], ground: 'terrazzo', side: 'tunnel', segs: [2, 3], tram: false,
    env: { top: 0x1a1816, hor: 0x1a1816, fog: 0x1c1a18, near: 14, far: 95, hemiSky: 0xf2eadf, hemiGround: 0x3a332c, hemi: 1.7, sun: 0xfff1dc, sunI: 0.5 },
  },
  moderno: {
    label: 'Porta Nuova',
    facades: ['vetro', 'vetro2', 'scuro', 'pannelli'],
    floors: [7, 15], ground: 'lastre', side: 'buildings', segs: [3, 5], tram: false,
    env: { top: 0x3f86e0, hor: 0xd5e6f4, fog: 0xd2e1ee, near: 44, far: 215, hemiSky: 0xf4f8ff, hemiGround: 0x5c6670, hemi: 2.1, sun: 0xffffff, sunI: 2.4 },
  },
};
export const ZONE_ORDER = ['centro', 'navigli', 'metro', 'moderno'];
export const FOG_EVENT = { fog: 0xd7dada, near: 3, far: 38 };
