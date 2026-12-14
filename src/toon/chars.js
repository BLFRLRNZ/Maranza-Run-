import { T, U, S, smin, smax, sph, ell, cap, rbox, rcylY, torusY, seg2, extrude, sstep, clamp01, lin, mix, abs, max, min, sin, cos, sqrt } from './sdf.js';

// Personaggi "scolpiti" con le funzioni di distanza (SDF): tutti condividono lo stesso corpo e cambiano
// vestiti, faccia, capelli, scarpe e accessori. Il codice non usa three.js, così gira anche in un worker.
// Davanti al personaggio = -z (come nel gioco).
export const CHARS = [
  {
    id: 'rider', group: 'giocatori', name: 'Il Rider', tag: 'Consegna anche mentre scappa.',
    skin: '#c98c5a', hair: '#20160f', hairStyle: 'fade', cap: { color: '#262626', under: '#3a3a3a', back: false, logo: '#e2482d' },
    face: 'sorriso', top: 'rider', tuta: '#e2482d', zip: '#9d2a19', band: '#d9dde0', collar: 'alto', legs: 'cargo', pants: '#272b34',
    back: 'cubo', backColor: '#e2482d', handR: 'aperta',
    shoe: { style: 'runner', upper: '#f3f3f3', wave: '#e2482d', mid: '#e8e8e8', air: '#e8e8e8', sole: '#262626', lace: '#f3f3f3' },
  },
  {
    id: 'studente', group: 'giocatori', name: 'Lo Studente', tag: 'Felpa, zaino e una tesi da finire.',
    skin: '#f3cfae', hair: '#5b3a22', hairStyle: 'ciuffo', cap: null, glasses: 'tonde',
    face: 'stanco', top: 'felpa', tuta: '#33457a', collar: 'cappuccio', legs: 'chino', pants: '#cbb78c',
    back: 'zaino', backColor: '#3a7d5c', handR: 'aperta',
    shoe: { style: 'tela', upper: '#f7f5ee', wave: '#c62f2f', mid: '#ffffff', air: '#ffffff', sole: '#2b2b2b', lace: '#ffffff' },
  },
  {
    id: 'bauscia', group: 'giocatori', name: 'Il Bauscia', tag: 'Giacca, cravatta e ventiquattrore.',
    skin: '#f6dcc4', hair: '#1e1a17', hairStyle: 'gel', cap: null, glasses: 'sole',
    face: 'sbruffone', top: 'giacca', tuta: '#1f2638', shirt: '#ffffff', tie: '#c0262d', legs: 'completo', pants: '#1f2638',
    handR: 'valigetta', caseColor: '#6b4524', watch: true,
    shoe: { style: 'classica', upper: '#2a1a10', wave: '#2a1a10', mid: '#2a1a10', air: '#2a1a10', sole: '#0d0d0d', lace: '#140c07' },
  },
  {
    id: 'sciura', group: 'giocatori', name: 'La Sciura', tag: 'Pelliccia, perle e zero paura.',
    skin: '#f6dcc4', hair: '#e6cf92', hairStyle: 'chignon', cap: null, glasses: 'diva', earrings: true,
    face: 'rossetto', top: 'pelliccia', tuta: '#7b5a3d', legs: 'collant', pants: '#26262b', pearls: true,
    handL: 'borsa', bagColor: '#8e1f2d',
    shoe: { style: 'tacco', upper: '#121214', wave: '#121214', mid: '#121214', air: '#121214', sole: '#121214', lace: '#121214' },
  },
  // la Baddie: coda tirata e lunghissima, ciglia finte e eyeliner, labbra col contorno, maxi cerchi,
  // top corto a costine, cargo nero, zeppe bianche, unghie lunghe rosa, mini borsa e telefono sempre in mano
  {
    id: 'baddie', group: 'giocatori', name: 'La Baddie', tag: 'Ciglia finte, unghie lunghe e il telefono sempre in mano.',
    skin: '#c4917a', hair: '#141011', brow: '#1a1210', hairStyle: 'codaLunga', scrunchie: '#e9b949', cap: null, earrings: 'maxi',
    face: 'baddie', top: 'crop', tuta: '#f5f1ec', legs: 'cargo', pants: '#1b1b1f', chain: 'oro', nails: '#ff4f9a', bracelet: true,
    handL: 'borsa', bagColor: '#ff5fa2', bagSize: 0.75, handR: 'telefono', phone: '#ff6fae',
    res: { head: 1.2, torso: 1.6, armFR: 1.1, armFLsrc: 1.2 },
    shoe: { style: 'zeppa', upper: '#fbfbfb', wave: '#ff8fbf', mid: '#ffffff', air: '#ffffff', sole: '#f3cfe0', lace: '#fbfbfb' },
  },
  // il Fattone: felpona XXL tie-dye col cappuccio tirato su e i ciuffi che escono sulla fronte, palpebre a mezz'asta,
  // sorriso beato e barba incolta, tuta grigia larga, calzini bianchi a righe nelle ciabatte, busta di patatine in mano
  {
    id: 'fattone', group: 'giocatori', name: 'Il Fattone', tag: 'Felpa XXL, ciabatte coi calzini e patatine: corre, ma con calma.',
    skin: '#e3b08a', hair: '#6b4a2e', hairStyle: 'cappuccio', hoodUp: true, cap: null,
    face: 'fattone', top: 'felpona', tuta: '#9b6bff', dye: ['#ff5fa2', '#ffb13d', '#ffe14d', '#5fd68f', '#4fc8ee', '#9b6bff'], collar: 'cappuccio',
    legs: 'jogger', pants: '#8f9198', socks: ['#2f6fd6', '#e2482d'], handR: 'patatine', chip: true,
    chips: { bag: '#ffcf33', band: '#e8332b', logo: '#ffffff' },
    res: { head: 1.3, torso: 1.9, armFR: 1.55 },
    shoe: { style: 'ciabatta', upper: '#1d1d22', wave: '#f2f2f2', mid: '#2a2a30', air: '#2a2a30', sole: '#121215', lace: '#1d1d22' },
  },
  {
    id: 'capo', group: 'maranza', name: 'Il Capo', tag: 'Le TN nuove di zecca. Guai a chi gliele pesta.',
    skin: '#d49a6c', hair: '#1b130e', hairStyle: 'fade', cap: { color: '#d3202f', under: '#26302b', back: false },
    face: 'duro', top: 'tuta', tuta: '#25272e', stripe: '#f1f1f1', stripes: 'due', collar: 'alto', chain: 'oro', bag: 'borsello', handR: 'aperta',
    res: { shin: 1.0 },
    shoe: { style: 'tn', upper: '#f5f5f5', wave: '#1c1e25', mid: '#ffffff', air: '#86ccff', sole: '#2b2c31', lace: '#f2f2f2' },
  },
  {
    id: 'dj', group: 'maranza', name: 'Il DJ', tag: 'Senza la sua cassa non esce di casa.',
    skin: '#e3b089', hair: '#2a1c12', hairStyle: 'fade', cap: { color: '#f2f2f0', under: '#2b2b2b', back: true },
    face: 'ghigno', top: 'tuta', tuta: '#80868f', stripe: '#1b1c20', stripes: 'due', collar: 'cappuccio', chain: 'argento', bag: null, handR: 'cassa',
    speaker: { body: '#ff6a1a', dark: '#1d1e22', led: '#55f0ff' },
    shoe: { style: 'tn', upper: '#202127', wave: '#f2f2f2', mid: '#f4f4f4', air: '#b98cff', sole: '#17171b', lace: '#202127' },
  },
  {
    id: 'riccio', group: 'maranza', name: 'Il Riccio', tag: 'Il ciuffo di ricci non si tocca.',
    skin: '#a8714a', hair: '#17100b', hairStyle: 'ricci', cap: null,
    face: 'parla', top: 'tuta', tuta: '#1d2238', stripe: '#f2f2f2', stripes: 'una', collar: 'alto', chain: 'oro', bag: 'marsupio', handR: 'aperta',
    shoe: { style: 'tn', upper: '#f7f7f7', wave: '#17171a', mid: '#e8b923', air: '#fff1bf', sole: '#17171a', lace: '#f7f7f7' },
  },
  // i maranza col coltello dietro le edicole: stesso stampo, tute diverse, pugno chiuso
  {
    id: 'lama1', group: 'lama', name: 'Maranza col coltello',
    skin: '#c98c5a', hair: '#1b130e', hairStyle: 'fade', cap: { color: '#151515', under: '#2b2b2b', back: false },
    face: 'ghigno', top: 'tuta', tuta: '#9c2329', stripe: '#f2f2f2', stripes: 'due', collar: 'cappuccio', chain: 'oro', bag: 'borsello', handR: 'pugno',
    shoe: { style: 'tn', upper: '#f5f5f5', wave: '#9c2329', mid: '#ffffff', air: '#ffb3b3', sole: '#17171a', lace: '#f2f2f2' },
  },
  {
    id: 'lama2', group: 'lama', name: 'Maranza col coltello',
    skin: '#9a6238', hair: '#17100b', hairStyle: 'fade', cap: { color: '#1d2843', under: '#2b2b2b', back: true },
    face: 'duro', top: 'tuta', tuta: '#e6e6e6', stripe: '#17171a', stripes: 'una', collar: 'alto', chain: 'argento', bag: null, handR: 'pugno',
    shoe: { style: 'tn', upper: '#17171a', wave: '#f2f2f2', mid: '#f4f4f4', air: '#86ccff', sole: '#17171a', lace: '#17171a' },
  },
  // tiktoker con l'asta per i selfie (gli stessi fanno anche i balletti)
  {
    id: 'tiktok1', group: 'tiktok', name: 'Tiktoker',
    skin: '#f3cfae', hair: '#f4b6cf', brow: '#7a5038', hairStyle: 'coda', cap: null, earrings: 'cerchi', iris: '#3f6f9a',
    face: 'sorriso', top: 'felpa', tuta: '#ff5fa2', collar: 'cappuccio', legs: 'jeans', pants: '#a9c8e8', handR: 'pugno',
    shoe: { style: 'runner', upper: '#fafafa', wave: '#ff5fa2', mid: '#ffffff', air: '#ffffff', sole: '#e3e3e3', lace: '#fafafa' },
  },
  {
    id: 'tiktok2', group: 'tiktok', name: 'Tiktoker',
    skin: '#c98c5a', hair: '#efe3c2', brow: '#4a3020', hairStyle: 'ciuffo', cap: null,
    face: 'ghigno', top: 'maglia', tuta: '#ffd23f', print: { kind: 'faccina', color: '#1a1a1a' }, legs: 'cargo', pants: '#202126', chain: 'argento', handR: 'pugno',
    shoe: { style: 'tn', upper: '#f5f5f5', wave: '#1c1e25', mid: '#ffffff', air: '#ffd23f', sole: '#1c1e25', lace: '#f2f2f2' },
  },
  {
    id: 'tiktok3', group: 'tiktok', name: 'Tiktoker',
    skin: '#e5b083', hair: '#2a1c12', hairStyle: 'codini', cap: null, earrings: 'cerchi',
    face: 'parla', top: 'tuta', tuta: '#b28dff', stripe: '#ffffff', stripes: 'due', collar: 'alto', handR: 'pugno',
    shoe: { style: 'runner', upper: '#ffffff', wave: '#b28dff', mid: '#f4f4f4', air: '#ffffff', sole: '#d9d0f5', lace: '#ffffff' },
  },
  {
    id: 'tiktok4', group: 'tiktok', name: 'Tiktoker',
    skin: '#9a6238', hair: '#1c120c', hairStyle: 'lunghi', cap: null, earrings: 'cerchi', iris: '#3d2414',
    face: 'sorriso', top: 'maglia', tuta: '#5fe0c3', print: { kind: 'cuore', color: '#ff5fa2' }, legs: 'jeans', pants: '#2a3550', handR: 'pugno',
    shoe: { style: 'tela', upper: '#ffffff', wave: '#ffffff', mid: '#ffffff', air: '#ffffff', sole: '#2b2b2b', lace: '#ffffff' },
  },
  // passanti con il trolley
  {
    id: 'passante1', group: 'passanti', name: 'Passante',
    skin: '#f6dcc4', hair: '#a9a9a9', hairStyle: 'gel', cap: null, glasses: 'tonde', iris: '#4b6a5a',
    face: 'stanco', top: 'cappotto', tuta: '#c8b48a', scarf: '#7a2430', legs: 'completo', pants: '#4a4f57',
    shoe: { style: 'classica', upper: '#4a2e1c', wave: '#4a2e1c', mid: '#4a2e1c', air: '#4a2e1c', sole: '#141414', lace: '#2a1a10' },
  },
  {
    id: 'passante2', group: 'passanti', name: 'Passante',
    skin: '#e5b083', hair: '#5b3a22', hairStyle: 'lunghi', cap: null, earrings: true,
    face: 'rossetto', top: 'giacca', tuta: '#8a6a4a', shirt: '#f4efe6', tie: null, legs: 'jeans', pants: '#2a3550',
    shoe: { style: 'tela', upper: '#f7f5ee', wave: '#f7f5ee', mid: '#ffffff', air: '#ffffff', sole: '#c9c2b5', lace: '#ffffff' },
  },
  {
    id: 'passante3', group: 'passanti', name: 'Turista',
    skin: '#f2c3a6', hair: '#c9a27a', hairStyle: 'fade', cap: { color: '#efe6d2', under: '#8a7a5a', back: false, logo: '#2f7f86' }, iris: '#3f6f9a',
    face: 'sorriso', top: 'maglia', tuta: '#2f7f86', print: { kind: 'stella', color: '#ffd23f' }, legs: 'cargo', pants: '#c8b48a',
    back: 'zaino', backColor: '#c0392b', camera: true,
    shoe: { style: 'runner', upper: '#e9e4da', wave: '#2f7f86', mid: '#f4f4f4', air: '#f4f4f4', sole: '#3a3a3a', lace: '#e9e4da' },
  },
  // soldati della postazione: mimetica, basco e anfibi
  {
    id: 'soldato1', group: 'soldati', name: 'Soldato',
    skin: '#e5b083', hair: '#17110c', hairStyle: 'fade', cap: { kind: 'basco', color: '#161616', badge: '#d9b54b' },
    face: 'duro', top: 'mimetica', tuta: '#5d6b3a', collar: 'camicia', legs: 'mimetica', pants: '#5d6b3a',
    shoe: { style: 'anfibio', upper: '#1d1b18', wave: '#1d1b18', mid: '#1d1b18', air: '#1d1b18', sole: '#0e0e0e', lace: '#141311' },
  },
  {
    id: 'soldato2', group: 'soldati', name: 'Soldato',
    skin: '#6e4226', hair: '#120c08', hairStyle: 'fade', cap: { kind: 'basco', color: '#161616', badge: '#d9b54b' }, iris: '#3d2414',
    face: 'sorriso', top: 'mimetica', tuta: '#5d6b3a', collar: 'camicia', legs: 'mimetica', pants: '#5d6b3a',
    shoe: { style: 'anfibio', upper: '#1d1b18', wave: '#1d1b18', mid: '#1d1b18', air: '#1d1b18', sole: '#0e0e0e', lace: '#141311' },
  },
  {
    id: 'soldato3', group: 'soldati', name: 'Soldato',
    skin: '#f3cfae', hair: '#4a3020', hairStyle: 'fade', cap: { kind: 'basco', color: '#161616', badge: '#d9b54b' }, baffi: true,
    face: 'stanco', top: 'mimetica', tuta: '#5d6b3a', collar: 'camicia', legs: 'mimetica', pants: '#5d6b3a',
    shoe: { style: 'anfibio', upper: '#1d1b18', wave: '#1d1b18', mid: '#1d1b18', air: '#1d1b18', sole: '#0e0e0e', lace: '#141311' },
  },
];

const ID = {
  skin: 1, ear: 2, lid: 3, brow: 4, mouth: 5, cap: 6, brim: 7, teeth: 8, hairTop: 9, jacket: 10, pants: 11, cuff: 12, collar: 13, gold: 14, strap: 15, bag: 16, metal: 17, neck: 18, hand: 19, sock: 20,
  outsole: 21, midsole: 22, upper: 23, lace: 24, hood: 26, cord: 27, spk: 28, spkDark: 29, spkStrap: 30, lips: 31, pearl: 32, pack: 33, pstrap: 34, pocket: 35, shirt: 36, tie: 37, lapel: 38, fur: 39,
  blouse: 40, ankle: 41, sockDark: 42, toecap: 43, leather: 44, case: 45, caseMetal: 46, hbag: 47, watch: 48, roll: 49, foot: 50,
  scrunchie: 51, hoop: 52, baffi: 53, badge: 54, belt: 55, buckle: 56, scarf: 57, camBody: 58, lens: 59, button: 60,
  nail: 61, phone: 62, screen: 63, bagChain: 64, chips: 65, chipsSeam: 66, chip: 67,
};
const EX = 0.052, EY = 0.105, EZ = -0.118, ER = 0.034;
export const EYE = { x: EX, y: EY, z: EZ, r: ER };
// copertura di una forma dipinta: d = distanza dal suo bordo (negativa dentro), w = metà della sfumatura.
// Quando la mesh taglia i colori (T.hard) i bordi stretti diventano netti, nel punto di mezzo, e si
// annota quanto è lontano il bordo: serve a trovare anche le righe più sottili di una maglia.
const cov = (d, w) => {
  if (T.hard && w < 0.0055) { const ad = d < 0 ? -d : d; if (ad < T.near) T.near = ad; return d < 0 ? 1 : 0; }
  return 1 - sstep(-w, w, d);
};
// come cov, per le sfumature strette scritte con sstep: 0 sotto a, 1 sopra b; span = quanto valgono in metri
// a e b (per sapere quanto è lontano il bordo)
const edge = (a, b, v, span = abs(b - a)) => {
  if (T.hard) { const mid = (a + b) / 2, ad = abs(v - mid) * span / (abs(b - a) || 1); if (ad < T.near) T.near = ad; return (b > a ? v > mid : v < mid) ? 1 : 0; }
  return sstep(a, b, v);
};
const fold = (v, a, b, amp, f) => { if (v < a || v > b) return 0; const t = (v - a) / (b - a); return amp * sin((v - a) * f) * sin(Math.PI * t); };
const fur = (x, y, z) => sin(x * 83 + 1.7 * sin(y * 47)) * sin(y * 71 + 1.3 * sin(z * 53)) * sin(z * 89 + 1.1 * sin(x * 61));
// rilievo della pelliccia: sbuffi larghi e bassi. Fitti e alti (com'erano) la mesh non li reggeva: venivano a
// grumi, con i riflessi a puntini, e dove due pezzi si incontrano (gomito, spalla) si incastravano a dentini
const puff = (x, y, z) => fur(x * 0.6, y * 0.6, z * 0.6);
const BLACK = [0, 0, 0], WHITE = [1, 1, 1];

// ricci: un ammasso di riccioli sparsi sulla calotta (distribuzione a spirale)
const CURLS = [];
{
  const N = 46;
  for (let i = 0; i < N; i++) {
    const th = Math.acos(1 - ((i + 0.5) / N) * (1 - Math.cos(1.05))), ph = i * 2.39996;
    const dx = Math.sin(th) * Math.cos(ph), dy = Math.cos(th), dz = Math.sin(th) * Math.sin(ph);
    const r = 0.031 + 0.016 * (((i * 7919) % 10) / 10);
    CURLS.push([dx * 0.142, 0.135 + dy * 0.158, 0.005 + dz * 0.15, r]);
  }
  for (const [x, y] of [[-0.05, 0.215], [0.0, 0.228], [0.048, 0.212], [-0.088, 0.2], [0.09, 0.198]]) CURLS.push([x, y, -0.125 + Math.abs(x) * 0.35, 0.027]);
}
// coda lunga della Baddie: [x, y, z, raggio] dal fermacoda in cima giù fino alle scapole
const PONY = [[0, 0.284, 0.075, 0.036], [0, 0.302, 0.14, 0.046], [0, 0.25, 0.196, 0.052], [0, 0.13, 0.214, 0.05], [0, 0.01, 0.2, 0.043], [0, -0.09, 0.176, 0.032], [0.004, -0.165, 0.158, 0.012]];
// ciuffo spettinato dello studente
const TUFTS = [[-0.06, 0.272, -0.088, 0.05], [0.0, 0.29, -0.097, 0.054], [0.064, 0.268, -0.082, 0.048], [0.1, 0.222, -0.065, 0.04], [-0.102, 0.232, -0.062, 0.042], [0.0, 0.312, -0.01, 0.06], [-0.07, 0.3, 0.05, 0.05], [0.07, 0.298, 0.04, 0.05]];
// ciuffi del Fattone che escono dal cappuccio sulla fronte: [da x, y, z, a x, y, z, raggio, raggio]
const FRINGE = [
  [-0.052, 0.214, -0.13, -0.066, 0.172, -0.136, 0.011, 0.005], [0.012, 0.212, -0.135, 0.024, 0.166, -0.14, 0.011, 0.005],
  [0.064, 0.206, -0.122, 0.082, 0.17, -0.122, 0.01, 0.0045],
];

export function charParts(sp) {
  const C = {
    skin: lin(sp.skin), hair: lin(sp.hair), brow: lin(sp.brow || sp.hair), tuta: lin(sp.tuta), stripe: lin(sp.stripe || '#ffffff'), lip: lin('#4a1d16'), teeth: lin('#f6f2ea'),
    gold: lin(sp.chain === 'argento' ? '#d6dbe2' : '#f2bf3c'), goldDark: lin(sp.chain === 'argento' ? '#9aa1ab' : '#c98f1e'), strap: lin('#151517'), bag: lin('#1a1a1d'), metal: lin('#cfd3d8'), sock: lin('#fafafa'),
    cap: lin(sp.cap ? sp.cap.color : '#000'), under: lin(sp.cap ? sp.cap.under : '#000'), logo: lin(sp.cap && sp.cap.logo ? sp.cap.logo : '#fff'),
    upper: lin(sp.shoe.upper), wave: lin(sp.shoe.wave), mid: lin(sp.shoe.mid), air: lin(sp.shoe.air), sole: lin(sp.shoe.sole), lace: lin(sp.shoe.lace),
    camo1: lin('#5d6b3a'), camo2: lin('#3a4426'), camo3: lin('#a89a6c'), cord: lin('#f0f0f0'),
    spk: lin(sp.speaker ? sp.speaker.body : '#000'), spkDark: lin(sp.speaker ? sp.speaker.dark : '#000'), led: lin(sp.speaker ? sp.speaker.led : '#fff'),
    pants: lin(sp.pants || sp.tuta), zip: lin(sp.zip || '#cfd3d8'), band: lin(sp.band || '#d9dde0'), pack: lin(sp.backColor || '#000'), pstrap: lin('#2b2d33'),
    shirt: lin(sp.shirt || '#ffffff'), tie: lin(sp.tie || '#c0262d'), blouse: lin('#efe5d3'), pearl: lin('#f7f1e6'), lipstick: lin('#c41e3a'),
    case: lin(sp.caseColor || '#6b4524'), hbag: lin(sp.bagColor || '#8e1f2d'), brass: lin('#d9b45a'), darkSock: lin('#1a1a1f'),
    print: lin(sp.print ? sp.print.color : '#000'), hoop: lin('#f2bf3c'), badge: lin(sp.cap && sp.cap.badge ? sp.cap.badge : '#d9b54b'), scarf: lin(sp.scarf || '#7a2430'),
    vgreen: lin('#5d6b3a'), vbrown: lin('#6e5032'), vdark: lin('#262b1c'), vsand: lin('#a39466'), belt: lin('#2b2a22'), scrunchie: lin(sp.scrunchie || '#f7f3ea'),
    nail: lin(sp.nails || '#ff4f9a'), phone: lin(sp.phone || '#ff6fae'), screen: lin('#bfe3ff'), screenDark: lin('#1a2a4a'),
    lipNude: lin('#a85a5c'), lipLiner: lin('#5a2826'), liner: lin('#0d0a0a'), shadowEye: lin('#8a5a4a'), bronze: lin('#9a5a3a'), glow: lin('#ffd9c4'),
    dye: (sp.dye || [sp.tuta]).map(lin), sockA: lin(sp.socks ? sp.socks[0] : '#2f6fd6'), sockB: lin(sp.socks ? sp.socks[1] : '#e2482d'),
    chips: lin(sp.chips ? sp.chips.bag : '#ffcf33'), chipsBand: lin(sp.chips ? sp.chips.band : '#e8332b'), chipsLogo: lin(sp.chips ? sp.chips.logo : '#ffffff'), chip: lin('#f2c14e'),
  };
  const back = sp.cap && sp.cap.back, face = sp.face, hs = sp.hairStyle, top = sp.top, legs = sp.legs || 'tuta', shoeStyle = sp.shoe.style;
  const xxl = top === 'felpona'; // felpa oversize che arriva sotto il sedere, con le spalle cadenti
  const hoodUp = !!sp.hoodUp; // cappuccio tirato su: fa parte della testa
  const tutaLike = top === 'tuta' || top === 'rider' || top === 'felpa' || top === 'maglia' || top === 'mimetica' || xxl;
  const bare = top === 'crop'; // braccia nude (top senza maniche)
  const coatLike = top === 'pelliccia' || top === 'cappotto';
  const beret = sp.cap && sp.cap.kind === 'basco';

  // ---------------- Testa ----------------
  const lidLine = (ex, ey, x) => {
    switch (face) {
      case 'duro': return ey - 0.004 - 0.14 * ex;
      case 'ghigno': return ey - 0.009 + 0.05 * ex;
      case 'parla': return ey - 0.006 - (x > 0 ? 0.004 : -0.002);
      case 'sorriso': return ey - 0.012 + 0.03 * ex;
      case 'stanco': return ey + 0.004 + 0.03 * ex;
      case 'rossetto': return ey - 0.011 + 0.02 * ex;
      case 'baddie': return ey - 0.0105 + 0.06 * ex;
      // palpebre pesanti a mezz'asta, un filo più giù verso l'esterno
      case 'fattone': return ey + 0.0075 + 0.035 * ex;
      default: return ey - 0.006 - 0.05 * ex;
    }
  };
  // bocca del Fattone: bordo di sopra quasi dritto, di sotto a U, gli angoli che salgono
  const grinTop = (x) => 0.0235 + 2.2 * x * x + 0.05 * x, grinBot = (x) => -0.0045 + 11.5 * x * x - 0.04 * x;
  const lowLine = (ex, ey) => (face === 'ghigno' || face === 'sorriso' ? ey + 0.016 + 0.03 * ex : face === 'baddie' ? ey + 0.019 - 0.07 * ex : face === 'fattone' ? ey + 0.0175 + 0.02 * ex : ey + 0.021 + 0.05 * ex);
  function brows(x, y, z) {
    const X = abs(x);
    const two = (a, b, c, r1, r2, r3) => min(cap(X, y, z, a[0], a[1], a[2], b[0], b[1], b[2], r1, r2), cap(X, y, z, b[0], b[1], b[2], c[0], c[1], c[2], r2, r3));
    switch (face) {
      case 'duro': return cap(X, y, z, 0.021, 0.147, -0.141, 0.084, 0.165, -0.109, 0.0125, 0.0085);
      case 'ghigno': return two([0.019, 0.156, -0.14], [0.05, 0.168, -0.132], [0.088, 0.16, -0.106], 0.0095, 0.0095, 0.0068);
      case 'sorriso': return two([0.02, 0.153, -0.141], [0.052, 0.166, -0.133], [0.088, 0.158, -0.106], 0.0095, 0.0092, 0.0066);
      case 'stanco': return two([0.02, 0.166, -0.141], [0.052, 0.163, -0.133], [0.088, 0.15, -0.106], 0.009, 0.0088, 0.0064);
      case 'rossetto': return two([0.022, 0.158, -0.141], [0.055, 0.173, -0.131], [0.09, 0.162, -0.104], 0.0068, 0.0062, 0.0046);
      // sopracciglia scolpite: piene all'attacco, arco alto, coda sottile
      case 'baddie': return two([0.02, 0.156, -0.141], [0.062, 0.178, -0.129], [0.096, 0.161, -0.1], 0.0102, 0.009, 0.005);
      // alte e rilassate, un po' arruffate: l'aria di chi si stupisce di tutto
      case 'fattone': return two([0.019, 0.173, -0.14], [0.054, 0.184, -0.13], [0.09, 0.168, -0.103], 0.0098, 0.0094, 0.0064);
      default: {
        // uno su (scettico) e uno giù
        const up = x > 0 ? 0.016 : 0;
        return two([0.02, 0.15 + up * 0.6, -0.141], [0.052, 0.163 + up, -0.133], [0.088, 0.157 + up * 0.7, -0.106], 0.0105, 0.0098, 0.007);
      }
    }
  }
  // Bocche a linea (duro, sbruffone, sorriso, stanco): scolpite, così sottili, venivano a tacche; ora sulla
  // pelle c'è solo un solco morbido e la riga è dipinta lungo questo percorso: [x, y, metà dello spessore]
  const MOUTH = face === 'duro' ? [[-0.046, 0.021, 0.0014], [-0.028, 0.0155, 0.0022], [-0.01, 0.012, 0.0025], [0.011, 0.013, 0.0025], [0.032, 0.016, 0.0023], [0.052, 0.031, 0.0012]]
    : face === 'sbruffone' ? [[-0.046, 0.017, 0.0014], [-0.028, 0.0135, 0.0022], [-0.01, 0.012, 0.0025], [0.011, 0.0145, 0.0025], [0.032, 0.02, 0.0023], [0.052, 0.039, 0.0012]]
      : face === 'sorriso' ? [-0.043, -0.031, -0.016, 0, 0.016, 0.031, 0.043].map((mx) => [mx, 0.0105 + 8.4 * mx * mx, 0.0024 - 0.026 * abs(mx)])
        : face === 'stanco' ? [[-0.025, 0.016, 0.0014], [-0.008, 0.0148, 0.0019], [0.009, 0.0138, 0.0019], [0.026, 0.013, 0.0014]] : null;
  const mouthLine = (x, y) => { let m = 1; for (let i = 1; i < MOUTH.length; i++) m = min(m, seg2(x, y, MOUTH[i - 1][0], MOUTH[i - 1][1], MOUTH[i][0], MOUTH[i][1], MOUTH[i - 1][2], MOUTH[i][2])); return m; };
  // solco morbido dove passa la bocca (m = distanza dal tubo che prima la scavava)
  const dent = (d, m) => d + 0.003 * (1 - sstep(-0.003, 0.007, m));
  let lastSkin = 1, lastHair = 1;
  // Con un cappellino in testa (quelli del Drip Store, su qualunque pettinatura) i capelli restano sotto:
  // dentro la calotta del cappellino, qualche millimetro più in dentro, così non la bucano. Sotto la fascia
  // restano in vista, schiacciati come sotto un cappello vero. Code e codini lunghi escono lo stesso da dietro.
  const capFit = !!sp.cap && !(sp.cap.kind === 'basco') && !sp.hoodUp;
  const underCap = (hm, x, y, z) => {
    if (!capFit) return hm;
    const zz = sp.cap.back ? -(z - 0.005) + 0.005 : z;
    const c = smin(ell(x, y - 0.135, zz - 0.005, 0.156, 0.164, 0.167), ell(x, y - 0.19, zz + 0.03, 0.14, 0.12, 0.125), 0.03);
    return smax(hm, c + 0.0065, 0.006);
  };
  function head(x, y, z) {
    const X = abs(x);
    T.id = ID.skin;
    let d = ell(x, y - 0.135, z - 0.005, 0.142, 0.15, 0.152);
    d = smin(d, ell(x, y - 0.062, z + 0.012, 0.122, 0.105, 0.128), 0.06);
    d = smin(d, ell(x, y - 0.004, z + 0.07, 0.058, 0.04, 0.05), 0.04);
    d = smin(d, ell(X - 0.072, y - 0.052, z + 0.088, 0.05, 0.04, 0.04), 0.04);
    if (X > 0.09) {
      let e = ell(X - 0.14, y - 0.09, z - 0.015, 0.022, 0.038, 0.03);
      e = smax(e, -ell(X - 0.157, y - 0.088, z - 0.012, 0.011, 0.022, 0.016), 0.01);
      d = U(d, e, 0.015, ID.ear);
      if (sp.earrings === 'cerchi') { const q = sqrt((y - 0.03) * (y - 0.03) + (z - 0.014) * (z - 0.014)) - 0.021; d = U(d, sqrt(q * q + (X - 0.15) * (X - 0.15)) - 0.0056, 0.002, ID.hoop); }
      else if (sp.earrings === 'maxi') { const q = sqrt((y - 0.011) * (y - 0.011) + (z - 0.016) * (z - 0.016)) - 0.036; d = U(d, sqrt(q * q + (X - 0.153) * (X - 0.153)) - 0.0062, 0.002, ID.hoop); }
      else if (sp.earrings) d = U(d, sph(X - 0.146, y - 0.046, z - 0.012, 0.0095), 0.002, ID.pearl);
    }
    d = U(d, ell(x, y - 0.062, z + 0.15, 0.024, 0.03, 0.027), 0.02, ID.skin);
    d = U(d, ell(X - 0.017, y - 0.048, z + 0.142, 0.012, 0.011, 0.012), 0.012, ID.skin);
    // occhi: sede e palpebre; l'inclinazione della palpebra fa l'espressione
    const ex = X - EX, ey = y - EY, ez = z - EZ;
    if (abs(ex) < 0.08 && abs(ey) < 0.08) {
      d = S(d, sph(ex, ey, ez + 0.003, ER + 0.0025), 0.01, ID.skin);
      let lid = max(sph(ex, ey, ez, ER + 0.0055), -lidLine(ex, ey, x));
      lid = smax(lid, ez - 0.01, 0.01);
      let low = max(sph(ex, ey, ez, ER + 0.004), lowLine(ex, ey));
      low = smax(low, ez - 0.008, 0.01);
      d = U(d, min(lid, low), 0.005, ID.lid);
    }
    d = U(d, brows(x, y, z), 0.006, ID.brow);
    // bocca
    if (face === 'duro' || face === 'sbruffone') {
      const k = face === 'duro' ? 0 : 1;
      const m1 = cap(x, y, z, -0.046, 0.021 - 0.004 * k, -0.117, -0.01, 0.012, -0.128, 0.0052, 0.006);
      const m2 = cap(x, y, z, -0.01, 0.012, -0.128, 0.032, 0.016 + 0.004 * k, -0.125, 0.006, 0.0058);
      const m3 = cap(x, y, z, 0.032, 0.016 + 0.004 * k, -0.125, 0.052, 0.031 + 0.008 * k, -0.113, 0.0058, 0.004);
      d = dent(d, min(m1, min(m2, m3)));
      d = U(d, ell(x - 0.006, y + 0.006, z + 0.122, 0.03, 0.01, 0.01), 0.01, ID.skin);
    } else if (face === 'ghigno') {
      // sorriso aperto con i denti di sopra (dipinti sul fondo della bocca, come la lingua: scolpiti, così
      // sottili, venivano a tacche)
      let m = ell(x, y - 0.018, z + 0.128, 0.05, 0.028, 0.03);
      m = max(m, y - 0.026 - 4 * x * x);
      d = S(d, m, 0.006, ID.mouth);
      d = U(d, ell(x, y + 0.01, z + 0.12, 0.034, 0.009, 0.01), 0.01, ID.skin);
    } else if (face === 'fattone') {
      // sorrisone beato a mezzaluna: sopra dritto coi denti, sotto tondo; gli angoli salgono verso le guance
      // (denti e lingua sono dipinti sul fondo della bocca: scolpiti, così piccoli, verrebbero seghettati)
      const m = max(max(y - grinTop(x), grinBot(x) - y) * 0.85, ell(x, y - 0.012, z + 0.132, 0.062, 0.04, 0.024));
      d = S(d, m, 0.004, ID.mouth);
      d = U(d, ell(x, y + 0.0125, z + 0.1205, 0.032, 0.0082, 0.0095), 0.01, ID.skin);
    } else if (face === 'parla') {
      d = S(d, ell(x + 0.006, y - 0.014, z + 0.13, 0.024, 0.016, 0.022), 0.006, ID.mouth);
      d = U(d, ell(x + 0.006, y + 0.006, z + 0.121, 0.026, 0.009, 0.01), 0.01, ID.skin);
    } else if (face === 'sorriso') {
      const p = [[-0.043, 0.026, -0.118], [-0.016, 0.011, -0.128], [0.016, 0.011, -0.128], [0.043, 0.026, -0.118]];
      let m = 1;
      for (let i = 1; i < p.length; i++) m = min(m, cap(x, y, z, p[i - 1][0], p[i - 1][1], p[i - 1][2], p[i][0], p[i][1], p[i][2], 0.0046, 0.0046));
      d = dent(d, m);
      d = U(d, ell(x, y + 0.003, z + 0.123, 0.026, 0.008, 0.009), 0.01, ID.skin);
    } else if (face === 'stanco') {
      d = dent(d, cap(x, y, z, -0.025, 0.016, -0.127, 0.026, 0.013, -0.127, 0.0042, 0.0042));
      d = U(d, ell(x, y + 0.002, z + 0.123, 0.022, 0.007, 0.008), 0.01, ID.skin);
    } else if (face === 'rossetto') {
      // labbra col rossetto, sorriso chiuso
      // (abbastanza avanti da uscire dal raccordo del naso, se no il labbro di sopra resta sotto la pelle;
      // la riga della bocca chiusa è dipinta: scavata, così sottile, veniva a tacche)
      let up = ell(x, y - 0.0238, z + 0.1338, 0.0305, 0.0082, 0.0112);
      up = smin(up, ell(abs(x) - 0.0092, y - 0.0282, z + 0.1345, 0.0115, 0.0052, 0.008), 0.005);
      // tra le due labbra, un filo più indietro, il rosso scuro della bocca chiusa (se no ai lati si vede la pelle)
      d = U(d, ell(x, y - 0.0166, z + 0.1308, 0.0292, 0.006, 0.0095), 0.003, ID.mouth);
      d = U(d, up, 0.005, ID.lips);
      d = U(d, ell(x, y - 0.0082, z + 0.1326, 0.0278, 0.0102, 0.012), 0.005, ID.lips);
    } else if (face === 'baddie') {
      // labbra piene col contorno (l'arco di Cupido sopra), chiuse in un mezzo sorriso sicuro di sé
      // (abbastanza avanti da uscire dal raccordo del naso, se no il labbro di sopra resta sotto la pelle)
      let up = ell(x, y - 0.0262, z + 0.1352, 0.0335, 0.0112, 0.0122);
      up = smin(up, ell(abs(x) - 0.0105, y - 0.032, z + 0.136, 0.0135, 0.0064, 0.0088), 0.006);
      d = U(d, up, 0.005, ID.lips);
      d = U(d, ell(x, y - 0.0068, z + 0.1338, 0.0315, 0.0138, 0.0135), 0.005, ID.lips);
    }
    // baffi
    if (sp.baffi && z < -0.1 && abs(y - 0.03) < 0.03) {
      const bx = X - 0.022, by = y - 0.031 + 0.25 * bx * bx * 40;
      d = U(d, ell(bx, by, z + 0.137, 0.03, 0.0105, 0.012), 0.008, ID.baffi);
    }
    // capelli
    lastSkin = d; lastHair = 1;
    if (hs === 'ricci' && y > 0.06) {
      let hm = ell(x, y - 0.172, z - 0.005, 0.144, 0.132, 0.158);
      for (const [cx, cy, cz, r] of CURLS) { const dd = sph(x - cx, y - cy, z - cz, r); if (dd < 0.05) hm = smin(hm, dd, 0.008); }
      hm = smax(hm, -(y - 0.118 + 0.02 * sstep(0.05, 0.15, z) - 0.085 * sstep(-0.03, -0.12, z)), 0.02);
      hm = underCap(hm, x, y, z);
      lastHair = hm; d = U(d, hm, 0.006, ID.hairTop);
    } else if (hs === 'ciuffo' && y > 0.01) {
      let hm = ell(x, y - 0.155, z, 0.153, 0.162, 0.166);
      hm = smax(hm, -(y - (0.075 + 0.13 * sstep(-0.02, -0.12, z) - 0.06 * sstep(0.03, 0.14, z))), 0.025);
      for (const [cx, cy, cz, r] of TUFTS) hm = smin(hm, sph(x - cx, y - cy, z - cz, r), 0.03);
      hm += 0.003 * sin(Math.atan2(x, z) * 14 + y * 20);
      hm = underCap(hm, x, y, z);
      lastHair = hm; d = U(d, hm, 0.008, ID.hairTop);
    } else if (hs === 'gel' && y > 0.01) {
      let hm = ell(x, y - 0.15, z - 0.008, 0.149, 0.158, 0.163);
      hm = smin(hm, ell(x, y - 0.262, z + 0.075, 0.105, 0.048, 0.065), 0.04);
      hm = smax(hm, -(y - (0.1 + 0.115 * sstep(-0.02, -0.12, z) - 0.07 * sstep(0.03, 0.14, z))), 0.02);
      if (y > 0.16) hm += 0.0022 * sin(x * 150);
      hm = underCap(hm, x, y, z);
      lastHair = hm; d = U(d, hm, 0.006, ID.hairTop);
    } else if ((hs === 'coda' || hs === 'codini' || hs === 'lunghi') && y > (hs === 'lunghi' ? -0.13 : -0.02)) {
      // calotta con la riga in mezzo; poi coda alta, due codini o capelli lunghi fino alle spalle
      let hm = ell(x, y - 0.155, z - 0.008, 0.149, 0.158, 0.162);
      hm = smax(hm, -(y - (0.085 + 0.148 * sstep(-0.02, -0.12, z) - 0.03 * sstep(0.03, 0.14, z))), 0.025);
      hm = underCap(hm, x, y, z);
      if (hs === 'coda') {
        hm = smin(hm, cap(x, y, z, 0, 0.265, 0.115, 0, 0.215, 0.2, 0.048, 0.05), 0.03);
        hm = smin(hm, cap(x, y, z, 0, 0.215, 0.2, 0.004, 0.09, 0.225, 0.05, 0.036), 0.03);
        hm = smin(hm, cap(x, y, z, 0.004, 0.09, 0.225, 0.012, 0.0, 0.205, 0.036, 0.012), 0.02);
        lastHair = hm + 0.0022 * sin(x * 140 + z * 30); d = U(d, lastHair, 0.008, ID.hairTop);
        d = U(d, torusY(x, (y - 0.258) * 0.51 - (z - 0.13) * 0.86, (z - 0.13) * 0.51 + (y - 0.258) * 0.86, 0.05, 0.014), 0.004, ID.scrunchie);
      } else if (hs === 'codini') {
        for (const s2 of [-1, 1]) hm = smin(hm, sph(x - s2 * 0.094, y - 0.292, z - 0.022, 0.068), 0.03);
        hm = underCap(hm, x, y, z);
        lastHair = hm; d = U(d, hm, 0.008, ID.hairTop);
      } else {
        // dietro e ai lati scendono fino alle spalle; davanti la faccia resta libera
        let lh = smax(ell(x, y - 0.06, z - 0.045, 0.172, 0.205, 0.158), -(z + 0.042), 0.025);
        lh = smax(lh, -(y + 0.118), 0.03);
        hm = smin(hm, lh, 0.03);
        lastHair = hm + 0.0024 * sin(Math.atan2(x, z - 0.02) * 26); d = U(d, lastHair, 0.008, ID.hairTop);
      }
    } else if (hs === 'codaLunga' && y > -0.25) {
      // tirati indietro col gel (niente riga), coda altissima che scende lunga dietro la schiena
      let hm = ell(x, y - 0.152, z - 0.006, 0.1475, 0.1565, 0.1595);
      hm = smax(hm, -(y - (0.088 + 0.152 * sstep(-0.02, -0.12, z) - 0.034 * sstep(0.03, 0.14, z))), 0.022);
      hm = underCap(hm, x, y, z);
      for (let i = 1; i < PONY.length; i++) { const a = PONY[i - 1], b = PONY[i]; hm = smin(hm, cap(x, y, z, a[0], a[1], a[2], b[0], b[1], b[2], a[3], b[3]), i === 1 ? 0.03 : 0.012); }
      lastHair = hm + 0.0014 * sin(x * 230 + 3 * sin(y * 24)); d = U(d, lastHair, 0.006, ID.hairTop);
      { const cy = y - 0.293, cz = z - 0.112; d = U(d, torusY(x, cy * 0.30 + cz * 0.954, -cy * 0.954 + cz * 0.30, 0.039, 0.0105), 0.003, ID.scrunchie); }
    } else if (hs === 'cappuccio' && y > 0.0) {
      // sotto il cappuccio: capelli spettinati che scendono sulla fronte con la frangia sfilacciata
      let hm = ell(x, y - 0.148, z - 0.004, 0.147, 0.155, 0.159);
      const edge = 0.196 + 0.005 * sin(x * 58 + 1) + 0.0025 * sin(x * 141 + 2) + 0.028 * sstep(0.06, 0.12, abs(x));
      hm = smax(hm, -(y - (0.09 + (edge - 0.09) * sstep(-0.02, -0.12, z) - 0.05 * sstep(0.03, 0.14, z))), 0.014);
      if (z < -0.04 && y > 0.13) for (const f of FRINGE) hm = smin(hm, cap(x, y, z, f[0], f[1], f[2], f[3], f[4], f[5], f[6], f[7]), 0.01);
      hm += 0.0022 * sin(Math.atan2(x, z) * 16 + y * 30);
      lastHair = hm; d = U(d, hm, 0.006, ID.hairTop);
    } else if (hs === 'chignon' && y > 0.01) {
      let hm = ell(x, y - 0.16, z - 0.01, 0.153, 0.163, 0.168);
      hm = smax(hm, -(y - (0.085 + 0.125 * sstep(-0.02, -0.12, z) - 0.03 * sstep(0.03, 0.14, z))), 0.025);
      hm = smin(hm, sph(x, y - 0.278, z - 0.112, 0.074), 0.03);
      hm += 0.0026 * sin(Math.atan2(x, z - 0.01) * 22);
      hm = underCap(hm, x, y, z);
      lastHair = hm; d = U(d, hm, 0.008, ID.hairTop);
    }
    // basco del soldato: fascia intorno alla testa e cupola morbida tirata sul lato destro, fregio a sinistra
    if (beret && y > 0.1) {
      const yb = 0.176 - 0.1 * z;
      let ber = smax(ell(x, y - 0.135, z - 0.005, 0.156, 0.164, 0.167), -(y - yb), 0.008);
      ber = smin(ber, rcylY(x - 0.04, y - 0.25 + 0.2 * x, z - 0.006, 0.172, -0.034, 0.034, 0.031), 0.05);
      d = U(d, ber, 0.004, ID.cap);
      d = U(d, max(abs(y - yb - 0.004) - 0.011, ell(x, y - 0.135, z - 0.005, 0.163, 0.171, 0.174)), 0.003, ID.brim);
      d = U(d, ell(x + 0.064, y - 0.218, z + 0.137, 0.018, 0.022, 0.009), 0.002, ID.badge);
    }
    // cappuccio tirato su: un guscio morbido intorno alla testa, aperto sulla faccia, che scende a coprire il collo
    if (hoodUp) {
      const ho = hoodOut(x, y, z);
      if (ho < 0.05) {
        // vuoto solo davanti, dove si vede dentro dall'apertura; dietro è pieno (niente superfici nascoste)
        let hd = max(ho, -max(ho + 0.017, z - 0.035));
        hd = smax(hd, -hoodOpen(x, y, z), 0.007);
        // orlo arrotolato intorno alla faccia
        if (z < 0.02) hd = smin(hd, max(sqrt(hoodEll(x, y) ** 2 + (ho + 0.0085) ** 2) - 0.0105, z - 0.0), 0.006);
        d = U(d, hd, 0.004, ID.hood);
      }
    }
    // cappellino (anche girato all'indietro); col cappuccio su, più grande e appoggiato sopra
    if (sp.cap && !beret) { const k = hoodUp ? 1.18 : 1; d = capSDF(d / k, x / k, y / k, z / k) * k; }
    return d;
  }
  // cappuccio: forma esterna, ellisse dell'apertura (nel piano della faccia) e il taglio davanti
  function hoodOut(x, y, z) {
    // calotta morbida intorno alla testa, un filo a punta dietro in alto; sotto si stringe sul collo
    let h = ell(x, y - 0.138, z - 0.02, 0.168, 0.174, 0.177);
    h = smin(h, ell(x, y - 0.19, z - 0.09, 0.09, 0.09, 0.09), 0.04);
    h = smin(h, cap(x, y, z, 0, 0.0, 0.028, 0, -0.1, 0.032, 0.13, 0.11), 0.07);
    return smax(h, -(y + 0.125), 0.02);
  }
  const hoodEll = (x, y) => (sqrt((x / 0.128) ** 2 + ((y - 0.092) / 0.162) ** 2) - 1) * 0.128;
  const hoodOpen = (x, y, z) => max(hoodEll(x, y), z - 0.0);
  function capSDF(d, x, y, z) {
    {
      const zz = back ? -(z - 0.005) + 0.005 : z;
      let crown = ell(x, y - 0.135, zz - 0.005, 0.156, 0.164, 0.167);
      crown = smin(crown, ell(x, y - 0.19, zz + 0.03, 0.14, 0.12, 0.125), 0.03);
      const band = back ? y - (0.14 + 0.207 * (zz + 0.14)) : y - (0.178 - 0.2 * (zz + 0.14));
      crown = smax(crown, -band, 0.008);
      if (back) {
        crown = smax(crown, -ell(x, y - 0.205, z + 0.145, 0.05, 0.034, 0.07), 0.008);
        crown = min(crown, cap(x, y, z, -0.05, 0.207, -0.15, 0.05, 0.207, -0.15, 0.0075));
      }
      d = U(d, crown, 0.004, ID.cap);
      d = U(d, sph(x, y - 0.302, z - 0.004, 0.012), 0.004, ID.cap);
      const by = back ? y - (0.135 - 0.6 * x * x + 0.25 * (zz + 0.14)) : y - (0.171 - 0.6 * x * x + 0.22 * (zz + 0.14));
      const brim = extrude(max((sqrt(x * x / 0.0164 + (zz + 0.14) * (zz + 0.14) / 0.0121) - 1) * 0.11, zz + 0.125), by, -0.0078, 0.0078, 0.006);
      d = U(d, brim, 0.004, ID.brim);
    }
    return d;
  }
  function paintHead(x, y, z, nx, ny, nz, id) {
    if ((id === ID.hairTop || id === ID.skin) && lastHair < 0.02 && abs(lastSkin - lastHair) < 0.006) {
      // attaccatura dei capelli: sfumata da lontano, netta quando la mesh taglia i colori
      const k = edge(-0.0045, 0.0045, lastSkin - lastHair, 0.0045);
      return mix(paintHeadId(x, y, z, nx, ny, nz, ID.skin), paintHeadId(x, y, z, nx, ny, nz, ID.hairTop), k);
    }
    return paintHeadId(x, y, z, nx, ny, nz, id);
  }
  function paintHeadId(x, y, z, nx, ny, nz, id) {
    if (id === ID.hood) {
      // tie-dye a spirale con il centro dietro la testa; dentro il cappuccio la stoffa è in ombra,
      // in mezzo passa la cucitura dalla fronte alla nuca
      let col = xxl ? spiral(-x, y - 0.15, 1.15) : C.tuta;
      if (hoodOut(x, y, z) < -0.009) col = mix(col, BLACK, 0.5);
      else if (z > -0.2 && y > 0.0) col = mix(col, mix(col, BLACK, 0.4), cov(abs(x) - 0.0016, 0.0014) * sstep(-0.12, -0.05, z + 0.4 * (0.3 - y)));
      return col;
    }
    if (id === ID.hoop) return C.hoop;
    if (id === ID.baffi) return mix(C.hair, BLACK, 0.15);
    if (id === ID.scrunchie) return C.scrunchie;
    if (id === ID.badge) return mix(C.badge, WHITE, 0.25 * Math.pow(max(0, -nz), 4));
    if (beret && id === ID.cap) return mix(C.cap, WHITE, 0.05 * (0.5 + 0.5 * sin(x * 90 + z * 70)));
    if (beret && id === ID.brim) return mix(C.cap, lin('#3a2a1c'), 0.5);
    if (id === ID.cap) {
      const zc = back ? -(z - 0.004) : z - 0.004;
      const a = Math.atan2(x, zc), rr = sqrt(x * x + zc * zc);
      const sd = Math.abs(Math.asin(Math.max(-1, Math.min(1, sin(a * 3))))) / 3 * rr - 0.0022;
      let col = mix(C.cap, mix(C.cap, BLACK, 0.4), cov(sd, 0.0025) * sstep(0.17, 0.23, y));
      if (sp.cap.logo && z < -0.1) { const lr = sqrt(x * x + (y - 0.238) * (y - 0.238)); col = mix(col, C.logo, cov(lr - 0.026, 0.003)); col = mix(col, WHITE, cov(abs(lr - 0.012) - 0.0035, 0.002)); }
      return col;
    }
    if (id === ID.brim) return ny < 0 ? C.under : C.cap;
    if (id === ID.hairTop) {
      if (hs === 'gel') return mix(C.hair, WHITE, 0.16 * Math.pow(max(0, sin(x * 150)), 6) + 0.06 * sstep(0.25, 0.3, y));
      if (hs === 'chignon') return mix(C.hair, mix(C.hair, BLACK, 0.35), 0.5 + 0.5 * sin(Math.atan2(x, z - 0.01) * 22 + 1.2));
      if (hs === 'ciuffo') return mix(mix(C.hair, BLACK, 0.18 * (0.5 + 0.5 * sin(Math.atan2(x, z) * 14 + y * 20))), WHITE, 0.08 * sstep(0.25, 0.32, y));
      if (hs === 'cappuccio') return mix(mix(C.hair, BLACK, 0.25 * (0.5 + 0.5 * sin(x * 160 + 2 * sin(y * 60)))), WHITE, 0.12 * Math.pow(max(0, -nz * 0.6 + ny * 0.5), 4));
      if (hs === 'codaLunga') {
        // nero lucido: sulla testa pettinati all'indietro, lungo la coda le ciocche, e la luce che ci scivola sopra
        const pony = z > 0.13 || y > 0.27;
        const st = pony ? sin(x * 300 + z * 40 + 2 * sin(y * 22)) : sin(x * 210 + 1.6 * sin(z * 24));
        let col = mix(C.hair, mix(C.hair, BLACK, 0.6), 0.5 + 0.5 * st);
        col = mix(col, mix(C.hair, WHITE, 0.36), 0.7 * Math.pow(max(0, ny * 0.75 - nz * 0.25 + 0.05 * st), 4));
        return col;
      }
      if (hs === 'coda' || hs === 'codini' || hs === 'lunghi') {
        // ciocche e riflessi, con la riga in mezzo sulla fronte
        let col = mix(C.hair, mix(C.hair, BLACK, 0.3), 0.5 + 0.5 * sin(x * 120 + 0.6 * sin(y * 40)));
        col = mix(col, mix(C.hair, WHITE, 0.3), 0.35 * Math.pow(max(0, ny), 6));
        if (z < -0.02 && y > 0.2) col = mix(col, mix(C.hair, BLACK, 0.45), cov(abs(x) - 0.0035, 0.003));
        return col;
      }
      return mix(C.hair, mix(C.hair, WHITE, 0.1), sstep(0.2, 0.32, y) * 0.6);
    }
    if (id === ID.mouth && face === 'fattone') {
      // denti di sopra (una fascia bianca sotto il labbro) e la lingua sul fondo
      const tp = grinTop(x), bt = grinBot(x);
      let col = mix(lin('#3a1412'), lin('#b8505a'), sstep(bt + 0.011, bt + 0.004, y));
      return mix(col, mix(C.teeth, lin('#d8d0c4'), sstep(tp - 0.004, tp - 0.009, y)), sstep(tp - 0.0105, tp - 0.0085, y));
    }
    if (id === ID.mouth && face === 'ghigno') {
      // denti di sopra: una fascia chiara sotto il labbro, che segue la piega del sorriso; sotto, la lingua
      const tp = 0.026 + 4 * x * x;
      const col = mix(C.lip, lin('#a8454e'), sstep(0.004, -0.004, y) * 0.8);
      return mix(col, mix(C.teeth, lin('#d8d0c4'), sstep(tp - 0.004, tp - 0.011, y)), cov(max(tp - 0.0125 - y, abs(x) - 0.041), 0.0015));
    }
    if (id === ID.mouth && face === 'parla') {
      // bocca che parla: un accenno di denti in alto e la lingua in fondo
      const col = mix(C.lip, lin('#a8454e'), sstep(0.012, 0.004, y) * 0.8);
      return mix(col, C.teeth, cov(max(0.0225 - y, abs(x + 0.006) - 0.017), 0.0015));
    }
    if (id === ID.mouth) return face === 'rossetto' ? mix(C.lipstick, BLACK, 0.5) : face === 'baddie' ? lin('#3b1715') : C.lip;
    if (id === ID.lips && face === 'baddie') {
      // nude rosato col contorno più scuro, e il lucidalabbra che brilla sul labbro di sotto
      const upper = y > 0.0168;
      const q = upper ? (x / 0.0335) ** 2 + ((y - 0.0262) / 0.0108) ** 2 : (x / 0.0315) ** 2 + ((y - 0.0068) / 0.0138) ** 2;
      let col = mix(C.lipNude, C.lipLiner, 0.75 * sstep(0.6, 0.95, q));
      // bordo che sfuma nella pelle e la riga della bocca chiusa, un filo all'insù a destra (mezzo sorriso)
      col = mix(col, C.skin, sstep(1.0, 1.25, q) * 0.7);
      col = mix(col, lin('#3b1715'), cov(abs(y - (0.0172 + 0.05 * x + 0.9 * x * x)) - 0.0012, 0.0011) * (1 - sstep(0.03, 0.036, abs(x))));
      // lucidalabbra: un punto di luce sul davanti del labbro di sotto (non sul bordo, se no sembrano denti)
      if (!upper) col = mix(col, mix(C.lipNude, WHITE, 0.5), 0.55 * Math.pow(max(0, -nz * 0.92 + ny * 0.25), 14) * (1 - sstep(0.008, 0.02, abs(x))) * sstep(0.013, 0.007, y) * sstep(-0.006, 0.0, y));
      return col;
    }
    if (id === ID.lips && face === 'rossetto') {
      // rossetto, la riga della bocca chiusa (un filo all'insù) e un riflesso sul labbro di sotto
      let col = mix(C.lipstick, mix(C.lipstick, BLACK, 0.55), cov(abs(y - (0.0166 + 1.5 * x * x)) - 0.0011, 0.001) * (1 - sstep(0.026, 0.031, abs(x))));
      if (y < 0.012) col = mix(col, mix(C.lipstick, WHITE, 0.45), 0.5 * Math.pow(max(0, -nz * 0.92 + ny * 0.25), 14) * (1 - sstep(0.006, 0.018, abs(x))));
      return col;
    }
    if (id === ID.lips) return face === 'fattone' ? lin('#c0545e') : C.lipstick;
    if (id === ID.teeth) return C.teeth;
    if (id === ID.pearl) return C.pearl;
    if ((id === ID.brow || id === ID.skin || id === ID.lid) && y > 0.12 && y < 0.2 && z < -0.08)
      return mix(skinBase(x, y, z, id === ID.brow ? ID.skin : id), C.brow, cov(brows(x, y, z) - 0.002, 0.0032));
    return skinBase(x, y, z, id);
  }
  // codina dell'eyeliner: parte dall'angolo esterno dell'occhio e sale verso la tempia
  const wing = (ex, ey, z) => (z > -0.07 || ex < 0.012 ? 0 : cov(seg2(ex, ey, 0.016, 0.0068, 0.046, 0.0205, 0.0055, 0.0014), 0.0018));
  function skinBase(x, y, z, id) {
    if (id === ID.lid) {
      const ex = abs(x) - EX, ey = y - EY;
      const lash = face === 'rossetto' ? 0.011 : face === 'baddie' ? 0.0168 : 0.008;
      const k = cov(lidLine(ex, ey, x) - lash, 0.003) * sstep(-0.01, 0.0, ey) * sstep(EZ - 0.006, EZ - 0.016, z);
      if (face === 'baddie') {
        // ombretto bronzo sulla palpebra, poi la riga nera dell'eyeliner con le ciglia
        const col = mix(C.skin, C.shadowEye, 0.6 * sstep(-0.012, 0.006, ey) * sstep(EZ + 0.01, EZ - 0.01, z));
        return mix(col, C.liner, max(k, wing(ex, ey, z)));
      }
      return mix(C.skin, mix(C.hair, BLACK, face === 'rossetto' ? 0.7 : 0), k);
    }
    if (id === ID.skin) {
      let col = C.skin;
      if (MOUTH && z < -0.09 && y > -0.01 && y < 0.06) { const k = cov(mouthLine(x, y), 0.0016); if (k > 0) return mix(col, C.lip, k); }
      // sfumatura rasata ai lati e dietro (e sotto la chiusura del cappellino)
      const fadeK = hs === 'fade' ? (beret ? 0.7 : 0.85) : hs === 'ricci' ? 0.78 : hs === 'chignon' || hs === 'coda' || hs === 'codini' || hs === 'lunghi' || hs === 'cappuccio' ? 0 : 0.45;
      if (fadeK > 0) {
        const hy = (hs === 'fade' ? 0.055 : 0.035) - 0.08 * sstep(-0.05, 0.12, z);
        let t = sstep(hy, hy + 0.1, y) * sstep(-0.088, -0.062, z);
        if (back && y > 0.186 && abs(x) < 0.062 && z < -0.08) t = max(t, 0.9 / fadeK);
        // intorno all'orecchio la rasatura è più chiara (sfumata: un riquadro netto si vedrebbe)
        t *= 1 - 0.7 * sstep(0.122, 0.138, abs(x)) * sstep(0.025, 0.05, y) * sstep(0.145, 0.12, y) * sstep(-0.045, -0.02, z) * sstep(0.075, 0.05, z);
        col = mix(col, C.hair, Math.min(1, t * fadeK));
      }
      if (hs === 'ricci' && x < -0.1) col = mix(col, C.skin, cov(abs(y - (0.122 + 0.3 * (z - 0.01))) - 0.003, 0.002) * sstep(-0.04, -0.02, z) * (1 - sstep(0.06, 0.08, z)));
      // occhiaie dello studente, fard della sciura
      if (face === 'stanco') { const ex = abs(x) - EX, ey = y - EY; col = mix(col, mix(col, [0.35, 0.25, 0.4], 0.5), cov(sqrt(ex * ex * 0.6 + (ey + 0.036) * (ey + 0.036) * 4) - 0.022, 0.01) * (z < -0.08 ? 1 : 0)); }
      if (face === 'rossetto') { const cx = abs(x) - 0.072, cy = y - 0.05; col = mix(col, mix(col, [0.95, 0.35, 0.4], 0.45), cov(sqrt(cx * cx + cy * cy) - 0.026, 0.016) * (z < -0.06 ? 1 : 0)); }
      if (face === 'fattone' && z < -0.02) {
        // occhiaie leggere e barba incolta di qualche giorno: mascella, mento (più fitta sul pizzetto) e sopra il labbro
        const ex = abs(x) - EX, ey = y - EY, X = abs(x);
        col = mix(col, mix(col, [0.42, 0.27, 0.36], 0.4), cov(sqrt(ex * ex * 0.6 + (ey + 0.035) * (ey + 0.035) * 4) - 0.02, 0.01));
        let b = sstep(0.004, -0.01, y + 0.006 - 0.75 * max(0, X - 0.05));
        b = max(b, 0.6 * sstep(0.004, 0.0, X - 0.04) * sstep(0.027, 0.032, y) * sstep(0.05, 0.045, y));
        b *= 1 - sstep(-0.012, -0.006, y) * sstep(0.036, 0.03, X);
        if (b > 0) {
          const sp1 = 0.5 + 0.5 * sin(x * 690 + 3 * sin(y * 510)) * sin(y * 640 + 3 * sin(z * 580));
          const goat = sstep(0.02, 0.011, X) * sstep(-0.036, -0.024, y) * sstep(-0.006, -0.013, y);
          col = mix(col, mix(C.hair, C.skin, 0.3), b * (0.16 + 0.2 * sp1) + goat * 0.4);
        }
      }
      if (face === 'baddie' && z < -0.05) {
        // trucco: codina dell'eyeliner, bronzer sotto lo zigomo, illuminante sopra e il neo vicino al labbro
        const ex = abs(x) - EX, ey = y - EY;
        const bx = abs(x) - 0.086, by = y - 0.036;
        col = mix(col, mix(col, C.bronze, 0.45), 0.7 * cov(sqrt(bx * bx * 0.6 + by * by * 3.2) - 0.016, 0.016));
        const hx = abs(x) - 0.072, hy = y - 0.068;
        col = mix(col, mix(col, C.glow, 0.55), 0.7 * cov(sqrt(hx * hx + hy * hy * 2.4) - 0.012, 0.012));
        col = mix(col, C.liner, wing(ex, ey, z));
        col = mix(col, lin('#2a1510'), cov(sqrt((x - 0.043) ** 2 + (y - 0.046) ** 2) - 0.0042, 0.0016));
      }
      return col;
    }
    return C.skin;
  }

  // ---------------- Busto ----------------
  // righe della tuta sul fianco di maniche e gambe: f = angolo intorno all'arto (0 = verso fuori), R = il suo
  // raggio (le distanze passate a cov sono in metri: così, da vicino, i bordi delle righe vengono netti)
  const stripeCov = (f, R) => {
    if (!sp.stripes) return 0;
    if (sp.stripes === 'una') return cov(abs(f) * R - 0.012, 0.004);
    return max(cov(max(0.045 - f, f - 0.185) * R, 0.004), cov(max(-0.185 - f, f + 0.045) * R, 0.004));
  };
  // le stesse righe sui fianchi del busto: lì si misurano lungo il fianco (az = distanza dalla linea di mezzo)
  const stripeSide = (az) => (!sp.stripes ? 0 : sp.stripes === 'una' ? cov(az - 0.0066, 0.0022) : cov(max(0.0042 - az, az - 0.017), 0.0022));
  function jacket(x, y, z, P) {
    const X = abs(x);
    let b = cap(x, y, z / 0.7, 0, 0.03, 0, 0, 0.39, 0.014, 0.184, 0.2) * 0.7;
    b = smin(b, P - 0.02, 0.025);
    b = smax(b, -(y - 0.006), 0.03);
    b = smin(b, ell(X - 0.155, y - 0.46, z, 0.085, 0.07, 0.09), 0.06);
    { const t = 1 - sstep(0.01, 0.16, y); b += t * 0.0032 * sin(Math.atan2(x, z) * 9 + 0.6 * sin(y * 30)); }
    b += fold(y, 0.2, 0.36, 0.0022, 48) * (z < 0 ? 0.8 + 0.2 * sin(x * 31) : 0.3);
    return b;
  }
  // felpona XXL: larga, lunga fin sotto il sedere, con le spalle cadenti e la stoffa in più che fa pieghe
  function felpona(x, y, z, P) {
    const X = abs(x);
    let b = cap(x, y, z / 0.74, 0, -0.05, 0, 0, 0.385, 0.014, 0.21, 0.214) * 0.74;
    b = smin(b, P - 0.025, 0.03);
    b = smax(b, -(y + 0.045), 0.03);
    b = smin(b, ell(X - 0.172, y - 0.445, z, 0.1, 0.078, 0.102), 0.07);
    { const t = 1 - sstep(-0.03, 0.15, y); b += t * 0.0045 * sin(Math.atan2(x, z) * 8 + 0.7 * sin(y * 25)); }
    b += fold(y, 0.12, 0.36, 0.003, 40) * (z < 0 ? 0.8 + 0.2 * sin(x * 27) : 0.5);
    return b;
  }
  // elastico in fondo alla felpona: un tubo morbido intorno ai fianchi, un filo più stretto della felpa
  const pocketW = (y) => 0.142 - 0.24 * (y - 0.012);
  // borselli e marsupi sopra la felpona stanno un po' più avanti
  const BZ = xxl ? 0.026 : 0;
  const bandX = (x, y, z) => smax(cap(x, y, z / 0.74, 0, -0.2, 0, 0, 0.2, 0.012, 0.2, 0.2) * 0.74, abs(y + 0.075) - 0.032, 0.008);
  // col cappuccio tirato su, intorno al collo resta la stoffa del cappuccio (sotto quella della testa)
  function hoodNeck(x, y, z) {
    let h = cap(x, y, z, 0, 0.47, 0.03, 0, 0.6, 0.045, 0.158, 0.134);
    h = smax(h, y - 0.625, 0.02);
    return smax(h, -cap(x, y, z, 0, 0.45, 0.012, 0, 0.8, 0.014, 0.066), 0.01);
  }
  // ---------------- Tie-dye ----------------
  // a spirale: i colori girano intorno a un centro (sul petto, tra le scapole, dietro il cappuccio),
  // con i bordi sfrangiati e qualche striatura chiara dove la stoffa piegata non ha preso il colore
  function dyeCol(s, g) {
    const n = C.dye.length, f = ((s % n) + n) % n, i = Math.floor(f), t = f - i;
    const col = mix(C.dye[i], C.dye[(i + 1) % n], sstep(0.6, 1.0, t));
    T.soft = true;
    return mix(col, mix(col, WHITE, 0.6), g);
  }
  function spiral(u, v, k = 1) {
    const r = sqrt(u * u + v * v), th = Math.atan2(v, u), n = C.dye.length;
    const s = (th / (2 * Math.PI)) * n + r * 11 * k + 0.3 * sin(r * 55 * k + th * 4) + 0.1 * sin(u * 130 + v * 85);
    // (striature larghe e leggere: sottili come un capello, la mesh le spezzava in trattini)
    const g = 0.3 * Math.pow(max(0, sin(th * 11 + r * 26 + 0.9 * sin(r * 70))), 5) * sstep(0.02, 0.07, r);
    return dyeCol(s, g);
  }
  const dyeTorso = (x, y, z) => (z < 0 ? spiral(x, y - 0.27) : spiral(-x, y - 0.3));
  const SUIT_IN = 0.008; // quanto è incavata la scollatura della giacca
  function suit(x, y, z, P) {
    const X = abs(x);
    let b = cap(x, y, z / 0.68, 0, -0.05, 0, 0, 0.39, 0.014, 0.176, 0.2) * 0.68;
    b = smin(b, cap(x, y, z / 0.7, 0, -0.09, 0, 0, 0.12, 0.008, 0.208, 0.172) * 0.7, 0.05);
    b = smin(b, P - 0.022, 0.025);
    b = smax(b, -(y + 0.115), 0.015);
    return smin(b, ell(X - 0.165, y - 0.468, z, 0.088, 0.055, 0.095), 0.05);
  }
  function coatB(x, y, z) {
    const X = abs(x);
    let b = cap(x, y, z / 0.78, 0, -0.28, 0, 0, 0.4, 0.012, 0.245, 0.205) * 0.78;
    b = smax(b, -(y + 0.335), 0.03);
    return smin(b, ell(X - 0.16, y - 0.46, z, 0.1, 0.075, 0.1), 0.06);
  }
  // (il pelo si spiana verso le spalle, dove si incontra con le maniche)
  const coat = (x, y, z) => coatB(x, y, z) + (top === 'pelliccia' ? 0.0038 * puff(x, y, z) * sstep(0.05, 0.11, Math.hypot(abs(x) - 0.2, y - 0.45)) : fold(y, -0.3, 0.1, 0.0025, 30) * (0.6 + 0.4 * sin(Math.atan2(x, z) * 7)));
  // colore della pelliccia: chiazze morbide e striature lunghe, nel verso del pelo
  const furCol = (x, y, z) => {
    const f = fur(x * 1.7, y * 0.8, z * 1.7), g = fur(x * 0.7 + 3, y * 0.7, z * 0.7 + 1);
    T.soft = true;
    return mix(mix(C.tuta, BLACK, 0.3), mix(C.tuta, [1, 0.92, 0.8], 0.28), clamp01(0.5 + 0.42 * f + 0.22 * g));
  };
  // corpo (pelle) della Baddie: torace, vita stretta, spalle tonde e un accenno di seno
  function bodyF(x, y, z) {
    const X = abs(x);
    let b = ell(x, y - 0.34, z - 0.008, 0.168, 0.2, 0.118);
    b = smin(b, ell(x, y - 0.115, z - 0.004, 0.136, 0.17, 0.097), 0.08);
    b = smin(b, ell(X - 0.152, y - 0.462, z - 0.004, 0.066, 0.055, 0.068), 0.06);
    b = smin(b, ell(X - 0.054, y - 0.335, z + 0.07, 0.06, 0.056, 0.05), 0.045);
    return b;
  }
  const BELLY_Z = (() => { let a = -0.25, b = 0; for (let i = 0; i < 30; i++) { const m = (a + b) / 2; if (bodyF(0, 0.105, m) > 0) a = m; else b = m; } return (a + b) / 2; })();
  // davanti della giacca (per bottoni e accessori appoggiati sopra)
  const jacketFront = (y) => -0.7 * (0.184 + 0.016 * (y - 0.03) / 0.36);
  const coatFront = (y) => -0.78 * (0.245 - 0.04 * (y + 0.28) / 0.68);
  // mimetica vegetata: macchie verdi, marroni, sabbia e quasi nere
  const camoAt = (x, y, z) => {
    const a = sin(x * 41 + 1.4 * sin(y * 29 + z * 19)) + sin(y * 37 + 1.2 * sin(z * 33 + x * 17)) + sin(z * 43 + 1.3 * sin(x * 27 - y * 23));
    const b = sin(x * 59 - y * 47 + 1.6 * sin(z * 41)) + sin(y * 53 + z * 49 + 1.5 * sin(x * 37));
    let col = C.vgreen;
    col = mix(col, C.vbrown, sstep(0.55, 0.8, a));
    col = mix(col, C.vsand, sstep(-1.1, -1.35, a));
    return mix(col, C.vdark, sstep(0.9, 1.15, b));
  };
  // stampa sul petto della maglietta: cuore, stella o faccina
  function printCov(x, y) {
    const k = sp.print.kind, u = x, v = y - 0.365;
    if (k === 'cuore') { const a = u / 0.046, b = v / 0.046 + 0.1; const f = Math.pow(a * a + b * b - 1, 3) - a * a * b * b * b; return sstep(0.03, -0.03, f); }
    const r = sqrt(u * u + v * v), th = Math.atan2(u, v);
    if (k === 'stella') return cov(r - 0.052 * (0.6 + 0.4 * cos(5 * th)), 0.003);
    let c = cov(abs(r - 0.05) - 0.0055, 0.0025);
    for (const s2 of [-1, 1]) c = max(c, cov(sqrt((u - s2 * 0.018) ** 2 + (v - 0.014) ** 2) - 0.008, 0.0025));
    return max(c, cov(abs(r - 0.028) - 0.005, 0.0025) * sstep(0.0, -0.01, v));
  }
  // i colletti stringono il collo (raggio 0,052): una fessura di pochi millimetri veniva seghettata
  const NECK_IN = 0.0495;
  function collar(x, y, z) {
    let c = cap(x, y, z, 0, 0.5, 0.0, 0, 0.66, 0.012, 0.078, 0.071);
    c = smax(c, y - 0.635, 0.012);
    return smax(c, -cap(x, y, z, 0, 0.45, 0.012, 0, 0.8, 0.014, NECK_IN), 0.006);
  }
  // cappuccio abbassato: bordo morbido intorno al collo e il "sacco" appoggiato sulla schiena
  const HC = cos(-0.42), HSN = sin(-0.42);
  function hood(x, y, z) {
    const dy = y - 0.585, dz = z - 0.025, ly = dy * HC + dz * HSN, lz = -dy * HSN + dz * HC;
    const q = sqrt(x * x / 1.15 + lz * lz) - 0.088;
    let h = sqrt(q * q + ly * ly) - 0.03;
    return smin(h, ell(x, y - 0.52, z - 0.135, 0.135, 0.105, 0.05), 0.04);
  }
  // collo di pelo della pelliccia (senza gli sbuffi): un rotolo sulle spalle, aperto davanti
  function furCollar(x, y, z) {
    const dy = y - 0.555, dz = z - 0.02, ly = dy * HC + dz * HSN, lz = -dy * HSN + dz * HC, q = sqrt(x * x / 1.3 + lz * lz) - 0.125;
    return smax(sqrt(q * q + ly * ly) - 0.052, -(z + 0.06), 0.04);
  }
  const shell = (s, t = 0.0045) => abs(s - t) - t;
  // fascia piatta appoggiata sul corpo (tracolle, cinghie): u = distanza dal bordo della fascia (negativa dentro),
  // s = distanza dalla superficie. Il rilievo sale in pendenza dal bordo: uno scalino dritto, alto meno di una
  // maglia della mesh, veniva seghettato; il bordo netto lo dà il colore
  const band = (u, s, h) => s - h * sstep(0, -0.009, u);
  // forma dei pantaloni (bacino + cosce, nella stessa mesh del busto): i capi di sopra ci si appoggiano sopra
  const HX = 0.095, LEGGAP = 0.003;
  function pantsP(x, y, z) {
    const bx = rbox(x, y + 0.02, z, 0.16, 0.065, 0.1, 0.055);
    if (y > 0.16) return bx;
    // le due cosce non si toccano mai: tra le ginocchia resta una fessura di qualche millimetro. Dove le pieghe
    // della stoffa le facevano toccare, la mesh le saldava e, a gambe aperte, tra le ginocchia si tendeva una barra
    return smin(bx, min(smax(thighBase(x - HX, y, z), LEGGAP - x, 0.004), smax(thighBase(-(x + HX), y, z), LEGGAP + x, 0.004)), 0.03);
  }
  // elastico in fondo alla maglia: segue fianchi e cosce, sempre un po' fuori
  const bandD = (x, y, z, P) => smax(P - 0.01, abs(y + 0.019) - 0.031, 0.008);
  // ---------------- Catenina ----------------
  // Il filo della catena è una linea appoggiata sul busto: davanti scende a "U" sul petto, ai lati sale verso il
  // collo e gli gira dietro (o si infila sotto il cappuccio, la sciarpa, il collo di pelo). Si traccia una volta
  // sola, camminando sull'incrocio tra la superficie d'appoggio (sup, sollevata di lift) e il "foglio" che fissa
  // l'altezza (Y); poi la catena è un tubo tondo intorno a quella linea. Prima era una fascia definita solo da
  // x e y: sulle spalle, dove la stoffa è in piano, si allargava in due "ali" e ai lati del collo finiva nel vuoto.
  const neckF = (x, y, z) => cap(x, y, z, 0, 0.53, 0.012, 0, 0.77, 0.02, 0.052, 0.05);
  let CHAIN, CAMSTRAP, PEARL;
  // kind: 0 catenina, 1 cinghia della macchina fotografica, 2 giro di perle
  function neckPath(kind) {
    const camera = kind === 1, pearls = kind === 2;
    const big = sp.bag === 'marsupio' ? 1.25 : 1, rad = pearls ? 0.0118 : camera ? 0.0075 : 0.0078 * big, lift = pearls ? 0.0085 : camera ? 0.0028 : 0.0034 * big;
    // dove appoggia (sup), cosa la copre (cover), fondo della "U" (yF), quanto è stretta (k), altezza dietro il collo
    // (yR) e a che distanza dal centro arriva al collo (xn)
    let sup, cover = null, yF = 0.47, k = 17, yR = 0.6, yStop = 9, xn = 0.08;
    const body = (x, y, z) => { const P = pantsP(x, y, z); return xxl ? felpona(x, y, z, P) : jacket(x, y, z, P); };
    if (tutaLike) {
      if (hoodUp) { sup = (x, y, z) => smin(body(x, y, z), hoodNeck(x, y, z), 0.02); yR = 0.7; yStop = 0.614; }
      else if (sp.collar === 'alto') { sup = (x, y, z) => smin(body(x, y, z), collar(x, y, z), 0.02); yF = 0.488; yR = 0.589; xn = 0.082; }
      else if (sp.collar === 'camicia') { sup = (x, y, z) => smin(body(x, y, z), rcylY(x, y, z, 0.07, 0.575, 0.645, 0.009), 0.005); k = 22; yR = 0.602; xn = 0.076; }
      else if (top === 'maglia') { sup = (x, y, z) => min(smin(body(x, y, z), torusY(x, y - 0.578 - 0.06 * z, z - 0.012, 0.064, 0.0115), 0.01), neckF(x, y, z)); k = 34; yR = 0.603; xn = 0.06; }
      else { sup = (x, y, z) => min(body(x, y, z), neckF(x, y, z)); cover = hood; }
    } else if (top === 'giacca') {
      sup = (x, y, z) => smin(suit(x, y, z, pantsP(x, y, z)), rcylY(x, y, z, 0.064, 0.582, 0.655, 0.008), 0.004); k = 27; yR = 0.606; xn = 0.069;
    } else if (top === 'cappotto') {
      sup = (x, y, z) => min(coat(x, y, z), neckF(x, y, z));
      cover = (x, y, z) => { const dy = y - 0.565, dz = z - 0.015, ly = dy * HC + dz * HSN, lz = -dy * HSN + dz * HC, q = sqrt(x * x / 1.2 + lz * lz) - 0.088; return sqrt(q * q + ly * ly) - 0.036; };
    } else if (top === 'pelliccia') {
      sup = (x, y, z) => smin(coatB(x, y, z) - 0.003, collar(x, y, z), 0.015);
      cover = furCollar;
      // (l'altezza dietro è quella a cui il dolcevita esce dalla pelliccia: più in basso il filo girerebbe largo sulle spalle)
      yF = 0.44; yR = 0.615; xn = 0.08; k = 27;
      if (pearls) { yF = 0.492; k = 19; }
    } else {
      sup = (x, y, z) => smin(bodyF(x, y, z), neckF(x, y, z), 0.035); k = 34; yR = 0.6; xn = 0.056;
    }
    // la cinghia della macchina fotografica parte dai lati della macchina (x0), quasi dritta fino al collo
    let x0 = 0;
    if (camera) { x0 = 0.042; k = (min(yR, 0.61) - 0.325) / (xn * xn - x0 * x0); yF = 0.325 - k * x0 * x0; }
    // il foglio: una "U" (parabola) vista di fronte che, arrivata all'altezza del collo, resta in piano e gli gira dietro
    const Y = (x, z) => { const zb = 1.2 * max(0, z - 0.012); return smin(yF + k * (x * x + zb * zb), yR, 0.014); };
    const E = 2e-4, g = [0, 0, 0], h = [0, 0, 0];
    const G1 = (x, y, z) => sup(x, y, z) - lift, G2 = (x, y, z) => y - Y(x, z);
    const grad = (F, x, y, z, o) => { o[0] = (F(x + E, y, z) - F(x - E, y, z)) / (2 * E); o[1] = (F(x, y + E, z) - F(x, y - E, z)) / (2 * E); o[2] = (F(x, y, z + E) - F(x, y, z - E)) / (2 * E); };
    // riporta un punto sull'incrocio delle due superfici (qualche passo di Newton)
    const snap = (q) => {
      for (let i = 0; i < 5; i++) {
        const a = G1(q[0], q[1], q[2]), b = G2(q[0], q[1], q[2]);
        if (abs(a) + abs(b) < 2e-5) break;
        grad(G1, q[0], q[1], q[2], g); grad(G2, q[0], q[1], q[2], h);
        const gg = g[0] * g[0] + g[1] * g[1] + g[2] * g[2], hh = h[0] * h[0] + h[1] * h[1] + h[2] * h[2], gh = g[0] * h[0] + g[1] * h[1] + g[2] * h[2];
        const det = gg * hh - gh * gh;
        if (!(det > 1e-9)) break;
        const u = (-a * hh + b * gh) / det, v = (-b * gg + a * gh) / det;
        for (let j = 0; j < 3; j++) q[j] += u * g[j] + v * h[j];
      }
    };
    // si parte dal fondo della "U", in mezzo al petto (o dal lato della macchina fotografica), e si cammina verso destra
    let z0 = -0.4, z1 = 0.012;
    const yS = Y(x0, -0.1);
    for (let i = 0; i < 40; i++) { const m = (z0 + z1) / 2; if (G1(x0, yS, m) > 0) z0 = m; else z1 = m; }
    const q = [x0, yS, z0], pts = [[q[0], q[1], q[2]]], t = x0 ? [0.1, 1, 0] : [1, 0, 0], STEP = 0.006;
    let closed = false;
    for (let n = 0; n < 150; n++) {
      grad(G1, q[0], q[1], q[2], g); grad(G2, q[0], q[1], q[2], h);
      let cx = g[1] * h[2] - g[2] * h[1], cy = g[2] * h[0] - g[0] * h[2], cz = g[0] * h[1] - g[1] * h[0];
      const cl = Math.hypot(cx, cy, cz);
      if (!(cl > 1e-9)) break;
      const sg = (cx * t[0] + cy * t[1] + cz * t[2] < 0 ? -1 : 1) / cl;
      t[0] = cx * sg; t[1] = cy * sg; t[2] = cz * sg;
      for (let j = 0; j < 3; j++) q[j] += t[j] * STEP;
      snap(q);
      if (!(abs(q[0]) < 0.3 && abs(q[2]) < 0.3 && q[1] > 0.3 && q[1] < 0.8)) break;
      if (q[0] <= 0 && n > 4) { const a = pts[pts.length - 1], f = a[0] / (a[0] - q[0]); pts.push([0, a[1] + (q[1] - a[1]) * f, a[2] + (q[2] - a[2]) * f]); closed = true; break; }
      pts.push([q[0], q[1], q[2]]);
      // sparita sotto il cappuccio (o la sciarpa, o il pelo): si ferma lì sotto, ben nascosta
      if (q[1] > yStop || (cover && cover(q[0], q[1], q[2]) < -0.013)) break;
    }
    // segmenti (metà destra: l'altra è allo specchio) con la lunghezza percorsa, per le maglie
    const n = pts.length - 1, seg = new Float64Array(n * 8), lo = [9, 9, 9], hi = [-9, -9, -9];
    let len = 0;
    for (let i = 0; i < n; i++) {
      const a = pts[i], b = pts[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l2 = dx * dx + dy * dy + dz * dz;
      seg.set([a[0], a[1], a[2], dx, dy, dz, 1 / max(l2, 1e-12), len], i * 8);
      len += sqrt(l2);
    }
    for (const a of pts) for (let j = 0; j < 3; j++) { lo[j] = min(lo[j], a[j]); hi[j] = max(hi[j], a[j]); }
    const pad = rad + 0.012;
    // perle: una ogni 21 millimetri lungo il filo, a partire da quella in mezzo
    let beads = null;
    if (pearls) {
      beads = [];
      for (let sAt = 0, i = 0; sAt < len && i < n; sAt += 0.0212) {
        while (i < n - 1 && seg[(i + 1) * 8 + 7] <= sAt) i++;
        const o = i * 8, u = (sAt - seg[o + 7]) * sqrt(seg[o + 6]);
        beads.push(seg[o] + seg[o + 3] * u, seg[o + 1] + seg[o + 4] * u, seg[o + 2] + seg[o + 5] * u);
      }
    }
    // gruppi di 8 segmenti con la loro sfera: chi è lontano da un gruppo non ne guarda i segmenti
    const grp = [];
    for (let i = 0; i < n; i += 8) {
      const j = min(n, i + 8), a = pts[i], b = pts[j], cx = (a[0] + b[0]) / 2, cy = (a[1] + b[1]) / 2, cz = (a[2] + b[2]) / 2;
      let r = 0;
      for (let m = i; m <= j; m++) r = max(r, Math.hypot(pts[m][0] - cx, pts[m][1] - cy, pts[m][2] - cz));
      grp.push(cx, cy, cz, r);
    }
    return { seg, n, grp, rad, lift, len, closed, beads, lo: lo.map((v) => v - pad), hi: hi.map((v) => v + pad), s: 0 };
  }
  // distanza dalle perle infilate sul filo
  function beadD(x, y, z, c) {
    const X = abs(x), b = c.beads;
    let best = 1e9;
    for (let i = 0; i < b.length; i += 3) { const dx = X - b[i], dy = y - b[i + 1], dz = z - b[i + 2], d2 = dx * dx + dy * dy + dz * dz; if (d2 < best) best = d2; }
    return sqrt(best) - c.rad;
  }
  // distanza dal filo della catena (e, in CHAIN.s, a che punto del filo siamo)
  function chainD(x, y, z, c = CHAIN) {
    const X = abs(x), sg = c.seg, gp = c.grp;
    let best = 1e9, bs = 0;
    for (let k = 0, i0 = 0; k < gp.length; k += 4, i0 += 8) {
      const gx = X - gp[k], gy = y - gp[k + 1], gz = z - gp[k + 2], far = sqrt(gx * gx + gy * gy + gz * gz) - gp[k + 3];
      if (far > 0 && far * far > best) continue;
      for (let i = i0, o = i0 * 8, e = min(c.n, i0 + 8); i < e; i++, o += 8) {
        const px = X - sg[o], py = y - sg[o + 1], pz = z - sg[o + 2], dx = sg[o + 3], dy = sg[o + 4], dz = sg[o + 5];
        let u = (px * dx + py * dy + pz * dz) * sg[o + 6];
        u = u < 0 ? 0 : u > 1 ? 1 : u;
        const ex = px - dx * u, ey = py - dy * u, ez = pz - dz * u, d2 = ex * ex + ey * ey + ez * ez;
        if (d2 < best) { best = d2; bs = sg[o + 7] + u * sqrt(dx * dx + dy * dy + dz * dz); }
      }
    }
    c.s = x < 0 ? -bs : bs;
    return sqrt(best) - c.rad;
  }
  function torso(x, y, z) {
    const X = abs(x);
    T.id = ID.pants;
    const P = pantsP(x, y, z);
    let d = P, surf, under;
    if ((legs === 'cargo' || legs === 'mimetica') && y < -0.04 && y > -0.28) for (const s of [1, -1]) {
      const lx = s * x - HX;
      if (lx > 0.03) d = U(d, max(max(abs(y + 0.16) - 0.07, abs(z - 0.006) - 0.052), shell(thighBase(lx, y, z), 0.005)), 0.002, ID.pocket);
    }
    if (tutaLike) {
      d = U(d, xxl ? bandX(x, y, z) : bandD(x, y, z, P), 0.004, ID.collar);
      const jb = xxl ? felpona(x, y, z, P) : jacket(x, y, z, P);
      d = U(d, jb, 0.006, ID.jacket);
      surf = jb;
      if (hoodUp) {
        // cappuccio su: intorno al collo la sua stoffa, e i cordini che escono da sotto e pendono sul petto
        const hn = hoodNeck(x, y, z); d = U(d, hn, 0.02, ID.hood); surf = min(jb, hn);
        if (z < -0.08 && y > 0.36) {
          for (const s of [-1, 1]) d = U(d, cap(x, y, z, s * 0.045, 0.565, -0.14, s * 0.051, 0.418, -0.166, 0.0088, 0.0088), 0.004, ID.cord);
          for (const s of [-1, 1]) d = U(d, cap(x, y, z, s * 0.051, 0.422, -0.166, s * 0.052, 0.392, -0.169, 0.011, 0.011), 0.003, ID.metal);
        }
      } else if (sp.collar === 'alto') { const cl = collar(x, y, z); d = U(d, cl, 0.02, ID.collar); surf = min(jb, cl); }
      else if (sp.collar === 'camicia') {
        let sc = rcylY(x, y, z, 0.07, 0.575, 0.645, 0.009);
        sc = smax(sc, -cap(x, y, z, 0, 0.5, 0.012, 0, 0.8, 0.014, NECK_IN), 0.004);
        for (const s2 of [-1, 1]) sc = smin(sc, cap(x, y, z, s2 * 0.016, 0.6, -0.063, s2 * 0.062, 0.54, -0.083, 0.013), 0.007);
        d = U(d, sc, 0.005, ID.collar);
      } else if (top === 'maglia') {
        d = U(d, torusY(x, y - 0.578 - 0.06 * z, z - 0.012, 0.064, 0.0115), 0.01, ID.collar);
      } else {
        const hd = hood(x, y, z); d = U(d, hd, 0.012, ID.hood); surf = min(jb, hd); under = jb;
        for (const s of [-1, 1]) d = U(d, cap(x, y, z, s * 0.04, 0.55, -0.078, s * 0.044, 0.432, -0.146, 0.0085, 0.0085), 0.004, ID.cord);
        for (const s of [-1, 1]) d = U(d, cap(x, y, z, s * 0.044, 0.436, -0.146, s * 0.045, 0.406, -0.15, 0.0108, 0.0108), 0.003, ID.metal);
      }
      if (sp.collar === 'alto' && !hoodUp) d = U(d, rbox(x, y - 0.598, z + 0.079, 0.0065, 0.016, 0.0042, 0.003), 0.002, ID.metal);
      if (top === 'mimetica' && z < 0) {
        for (const by of [0.49, 0.39, 0.29, 0.19, 0.09]) d = U(d, sph(x, y - by, z - jacketFront(by) + 0.002, 0.0085), 0.002, ID.button);
        if (y > 0.26 && y < 0.47 && X > 0.03 && X < 0.145) {
          d = U(d, max(max(abs(X - 0.088) - 0.05, abs(y - 0.355) - 0.06), shell(jb, 0.0042)), 0.002, ID.pocket);
          d = U(d, max(max(abs(X - 0.088) - 0.054, abs(y - 0.408) - 0.017), shell(jb, 0.0068)), 0.002, ID.pocket);
          d = U(d, sph(X - 0.088, y - 0.4, z - jacketFront(0.4) + 0.009, 0.0065), 0.002, ID.button);
        }
        if (y < 0.03) d = U(d, rbox(x, y + 0.019, z + 0.114, 0.03, 0.024, 0.006, 0.005), 0.003, ID.buckle);
      }
      // tasca a marsupio della felpa (in quella XXL più grande e più giù)
      if (top === 'felpa' && z < -0.02 && y > 0.03 && y < 0.24) {
        const hw = 0.122 - 0.26 * (y - 0.055);
        d = U(d, max(max(X - hw, max(0.055 - y, y - 0.215)), shell(jb)), 0.002, ID.pocket);
      }
      if (xxl && z < -0.02 && y > -0.01 && y < 0.23) d = U(d, max(max(X - pocketW(y), max(0.012 - y, y - 0.205)), shell(jb, 0.005)), 0.002, ID.pocket);
    } else if (top === 'giacca') {
      const jb = suit(x, y, z, P);
      const V = X - 0.22 * (y - 0.24), open = max(V, -(y - 0.24));
      // scollatura: un incavo basso con i bordi morbidi (profondo e a pareti dritte veniva seghettato)
      d = U(d, smax(jb, -smax(max(open, z), -jb - SUIT_IN, 0.003), 0.003), 0.004, ID.jacket);
      surf = jb;
      if (z < 0 && y > 0.25 && y < 0.64) {
        // revers ai lati della scollatura, con la tacca
        let w = 0.034 * sstep(0.27, 0.5, y) * (1 - sstep(0.6, 0.64, y));
        w *= 1 - 0.7 * sstep(0.01, 0.002, abs(y - 0.515));
        if (w > 0.002) d = U(d, max(max(abs(V - w / 2) - w / 2, shell(jb, 0.0028)), 0.25 - y), 0.003, ID.lapel);
        if (sp.tie) {
          // cravatta: nodo e pala con la punta
          d = U(d, rbox(x, y - 0.592, z + 0.07, 0.016, 0.017, 0.012, 0.008), 0.003, ID.tie);
          const tw = 0.016 + 0.05 * (0.575 - y);
          d = U(d, max(max(X - tw, abs(jb + SUIT_IN - 0.003) - 0.003), max(y - 0.578, 0.255 + 0.9 * X - y)), 0.002, ID.tie);
          // pochette
          d = U(d, rbox(x + 0.105, y - 0.418, z + 0.116, 0.018, 0.011, 0.006, 0.004), 0.002, ID.tie);
        }
      }
      // colletto della camicia con le punte
      let sc = rcylY(x, y, z, 0.064, 0.582, 0.655, 0.008);
      sc = smax(sc, -cap(x, y, z, 0, 0.5, 0.012, 0, 0.8, 0.014, NECK_IN), 0.004);
      for (const s of [-1, 1]) sc = smin(sc, cap(x, y, z, s * 0.012, 0.602, -0.058, s * 0.05, 0.55, -0.071, 0.0105, 0.004), 0.006);
      d = U(d, sc, 0.004, ID.shirt);
      for (const by of [0.205, 0.125]) { const r = 0.176 + 0.024 * (by + 0.05) / 0.44; d = U(d, sph(x, y - by, z + 0.68 * r - 0.001, 0.0095), 0.002, ID.metal); }
    } else if (top === 'cappotto') {
      const cb = coat(x, y, z);
      d = U(d, cb, 0, ID.jacket);
      surf = cb;
      if (z < 0) for (const s2 of [-1, 1]) for (const by of [0.13, 0.24, 0.35]) d = U(d, sph(x - s2 * 0.056, y - by, z - coatFront(by) + 0.003, 0.0105), 0.002, ID.button);
      d = U(d, max(abs(y - 0.06) - 0.021, shell(cb, 0.006)), 0.003, ID.belt);
      if (z < 0) d = U(d, rbox(x, y - 0.06, z - coatFront(0.06) + 0.01, 0.032, 0.029, 0.007, 0.006), 0.003, ID.buckle);
      // sciarpa intorno al collo, con un capo che scende davanti
      const dy = y - 0.565, dz = z - 0.015, ly = dy * HC + dz * HSN, lz = -dy * HSN + dz * HC;
      const q = sqrt(x * x / 1.2 + lz * lz) - 0.088;
      d = U(d, sqrt(q * q + ly * ly) - 0.036, 0.02, ID.scarf);
      d = U(d, rbox(x + 0.052, y - 0.39, z - coatFront(0.39) + 0.012, 0.033, 0.13, 0.009, 0.007), 0.01, ID.scarf);
    } else if (top === 'pelliccia') {
      const cb0 = coatB(x, y, z), cb = cb0 + 0.0038 * puff(x, y, z) * sstep(0.05, 0.11, Math.hypot(X - 0.2, y - 0.45));
      d = U(d, cb, 0, ID.fur);
      surf = cb;
      // dolcevita crema (il confine col pelo lo decide la pelliccia liscia: con gli sbuffi veniva a gocce)
      const tn = collar(x, y, z);
      if (tn < cb0) T.id = ID.blouse;
      d = smin(d, tn, 0.015);
      // collo di pelo sulle spalle, aperto davanti
      const fc = furCollar(x, y, z) + 0.0045 * puff(x * 1.4, y * 1.4, z * 1.4);
      d = U(d, fc, 0.03, ID.fur);
      // giro di perle: appoggiato sul petto, sale ai lati del dolcevita e sparisce sotto il collo di pelo
      if (sp.pearls) {
        const c = PEARL || (PEARL = neckPath(2));
        if (X < c.hi[0] && y > c.lo[1] && y < c.hi[1] && z > c.lo[2] && z < c.hi[2] && d < c.rad + c.lift + 0.006) d = U(d, beadD(x, y, z, c), 0.0015, ID.pearl);
      }
    } else if (top === 'crop') {
      // pelle (pancia scoperta, spalle nude) e sopra il top corto a costine con le spalline larghe
      const bb = bodyF(x, y, z);
      d = U(d, bb, 0.035, ID.neck);
      surf = bb;
      if (z < -0.05 && abs(y - 0.105) < 0.03 && X < 0.03) d = S(d, sph(x, y - 0.105, z - BELLY_Z + 0.004, 0.0064), 0.004);
      // scollo a U davanti, più alto dietro; sopra lo scollo restano solo le spalline; spalle e ascelle scoperte
      const nk = 0.425 + 3.2 * x * x + (0.07 - 1.2 * x * x) * sstep(-0.04, 0.05, z);
      let tp = smax(bb - 0.0062, -(y - 0.17), 0.004);
      tp = smax(tp, min(y - nk, abs(X - 0.088) - 0.024), 0.004);
      tp = smax(tp, min(X - 0.128, y - 0.37), 0.006);
      d = U(d, tp, 0.003, ID.jacket);
      d = U(d, max(bb - 0.0068, abs(y - 0.178) - 0.009), 0.003, ID.cuff);
      // cintura sottile sui fianchi del cargo, con la fibbia dorata
      d = U(d, max(P - 0.004, abs(y - 0.03) - 0.0135), 0.002, ID.belt);
      if (z < 0) d = U(d, rbox(x, y - 0.03, z + 0.104, 0.019, 0.0145, 0.005, 0.004), 0.002, ID.buckle);
    }
    d = U(d, cap(x, y, z, 0, 0.53, 0.012, 0, 0.77, 0.02, 0.052, 0.05), 0, ID.neck);
    // catenina: un tubo tondo intorno al suo filo (chainPath)
    if (sp.chain) {
      const c = CHAIN || (CHAIN = neckPath(false));
      if (X < c.hi[0] && y > c.lo[1] && y < c.hi[1] && z > c.lo[2] && z < c.hi[2] && d < c.rad + c.lift + 0.006) d = U(d, chainD(x, y, z), 0.0015, ID.gold);
    }
    // macchina fotografica al collo (turista): la cinghia gira dietro il collo, come la catena
    if (sp.camera) {
      const c = CAMSTRAP || (CAMSTRAP = neckPath(true));
      if (X < c.hi[0] && y > c.lo[1] && y < c.hi[1] && z > c.lo[2] && z < c.hi[2] && d < c.rad + c.lift + 0.006) d = U(d, chainD(x, y, z, c), 0.0015, ID.strap);
    }
    if (sp.camera && z < 0 && abs(x) < 0.13 && y > 0.22 && y < 0.64) {
      const zc = jacketFront(0.29) - 0.027;
      d = U(d, rbox(x, y - 0.29, z - zc, 0.058, 0.036, 0.024, 0.009), 0.004, ID.camBody);
      d = U(d, cap(x, y, z, 0.008, 0.286, zc - 0.015, 0.008, 0.286, zc - 0.05, 0.021, 0.019), 0.004, ID.lens);
    }
    // tracolla: dalla spalla destra al fianco sinistro
    if (sp.bag) {
      const pl = 0.823 * (x - 0.12) - 0.568 * (y - 0.52);
      const u = abs(pl) - (sp.bag === 'marsupio' ? 0.012 : 0.016);
      if (u < 0 && surf < 0.03) d = U(d, band(u, surf, 0.006), 0, ID.strap);
    }
    if (sp.bag === 'borsello') {
      const bx = x + 0.112, bz = z + 0.128 + BZ, ca = cos(0.38), sa = sin(0.38);
      const lx = bx * ca - bz * sa, lz = bx * sa + bz * ca;
      if (abs(lx) < 0.12 && abs(y - 0.18) < 0.1) d = U(d, rbox(lx, y - 0.18, lz, 0.078, 0.054, 0.029, 0.019), 0.004, ID.bag);
    }
    if (sp.bag === 'marsupio' && z < 0 && y > 0.12 && y < 0.52) d = U(d, cap(x, y, (z + 0.145 + BZ) / 0.62, 0.052, 0.418, 0, -0.088, 0.215, 0, 0.05, 0.053) * 0.62, 0.006, ID.bag);
    // zaini: cubo da consegne o zaino da scuola, con le cinghie sulle spalle
    if (sp.back === 'cubo' && z > 0.05) d = U(d, rbox(x, y - 0.335, z - 0.29, 0.2, 0.2, 0.16, 0.035), 0.006, ID.pack);
    if (sp.back === 'zaino' && z > 0.04) {
      let bp = rbox(x, y - 0.3, z - 0.205, 0.148, 0.18, 0.072, 0.06);
      bp = smin(bp, rbox(x, y - 0.235, z - 0.272, 0.108, 0.09, 0.028, 0.026), 0.012);
      d = U(d, bp, 0.006, ID.pack);
    }
    if (sp.back && z < 0.16 && y > 0.18) {
      const sx = sp.back === 'cubo' ? 0.1 : 0.085;
      // (le cinghie dello zaino passano sotto il cappuccio abbassato, non sopra)
      const u = max(abs(X - sx) - 0.021, 0.2 - y), ss = under === undefined ? surf : under;
      if (u < 0 && ss < 0.03) d = U(d, band(u, ss, 0.0065), 0, ID.pstrap);
      if (sp.back === 'cubo' && z < 0) { const v = max(abs(y - 0.4) - 0.0095, X - sx); if (v < 0 && ss < 0.03) d = U(d, band(v, ss, 0.0085), 0, ID.pstrap); }
    }
    return d;
  }
  function paintTorso(x, y, z, nx, ny, nz, id) {
    const hem = id === ID.pants || (id === ID.pocket && y < -0.03) || id === ID.collar || id === ID.fur || id === ID.jacket;
    if (y < 0.07 && hem) {
      const dr = thighBase(x - HX, y, z), dl = thighBase(-(x + HX), y, z), right = dr < dl;
      const lx = right ? x - HX : -(x + HX), lnx = right ? nx : -nx;
      let pc = y < -0.02 ? paintLeg(lx, y, z, lnx, ny, nz, id === ID.pocket ? ID.pocket : ID.pants, 'thigh') : C.pants;
      if (y > -0.02 && y < 0.02) pc = mix(C.pants, pc, sstep(0.02, -0.02, y));
      // chi sta sopra decide il colore, con un bordo morbido (niente scalini tra i vertici)
      const P = pantsP(x, y, z), w = 0.0035;
      if (tutaLike) {
        const B = xxl ? bandX(x, y, z) : bandD(x, y, z, P), J = xxl ? felpona(x, y, z, P) : jacket(x, y, z, P);
        const col = mix(pc, paintTorsoTop(x, y, z, nx, ny, nz, ID.collar), edge(-w, w, P - B, w));
        return mix(col, paintTorsoTop(x, y, z, nx, ny, nz, ID.jacket), edge(-w, w, min(P, B) - J, w));
      }
      if (top === 'giacca') return mix(pc, paintTorsoTop(x, y, z, nx, ny, nz, ID.jacket), edge(-w, w, P - suit(x, y, z, P), w));
      if (coatLike) return mix(pc, paintTorsoTop(x, y, z, nx, ny, nz, top === 'pelliccia' ? ID.fur : ID.jacket), edge(-w, w, P - coat(x, y, z), w));
      return pc;
    }
    return paintTorsoTop(x, y, z, nx, ny, nz, id);
  }
  function paintTorsoTop(x, y, z, nx, ny, nz, id) {
    const X = abs(x);
    if (id === ID.neck) return C.skin;
    if (xxl && (id === ID.jacket || id === ID.pocket || id === ID.hood || id === ID.collar || id === ID.cuff)) {
      // felpona tie-dye: spirale sul petto e sulla schiena; elastico e polsini a costine un po' più scuri
      let col = dyeTorso(x, y, z);
      if (id === ID.collar || id === ID.cuff) col = mix(col, BLACK, 0.1 + 0.05 * (1 + sin(Math.atan2(z, x) * 80)));
      if (id === ID.pocket) col = mix(col, mix(col, BLACK, 0.4), cov(abs(X - pocketW(y)) - 0.0035, 0.003) * sstep(0.06, 0.09, y));
      if (id === ID.hood) col = mix(col, BLACK, 0.1);
      return col;
    }
    if (top === 'crop') {
      if (id === ID.jacket || id === ID.cuff) {
        // costine verticali tutto intorno; l'orlo in fondo un filo più scuro
        const a = Math.atan2(x, z), rib = 0.5 + 0.5 * sin(a * 95);
        return id === ID.cuff ? mix(C.tuta, BLACK, 0.07 + 0.05 * rib) : mix(C.tuta, mix(C.tuta, BLACK, 0.1), rib);
      }
      if (id === ID.belt) return mix(lin('#141416'), WHITE, 0.06 * Math.pow(max(0, -nz), 4));
      if (id === ID.buckle) return mix(C.gold, WHITE, 0.3 * Math.pow(max(0, -nz), 6));
    }
    if (id === ID.button) return top === 'mimetica' ? lin('#2d2f24') : mix(C.tuta, BLACK, 0.55);
    if (id === ID.buckle) return top === 'mimetica' ? lin('#8f8f80') : mix(C.tuta, BLACK, 0.25);
    if (id === ID.belt) return mix(C.tuta, BLACK, 0.12);
    if (id === ID.scarf) return mix(C.scarf, BLACK, 0.12 * (0.5 + 0.5 * sin(y * 260 + x * 40)));
    if (id === ID.camBody) return mix(lin('#1d1d20'), lin('#9a9aa0'), cov(abs(y - 0.318) - 0.006, 0.003));
    if (id === ID.lens) return mix(lin('#0d0d10'), lin('#b9bcc2'), cov(abs(sqrt((x - 0.008) ** 2 + (y - 0.286) ** 2) - 0.017) - 0.003, 0.002));
    if (top === 'mimetica' && (id === ID.jacket || id === ID.pocket || id === ID.cuff || (id === ID.collar && y > 0.03))) {
      let col = camoAt(x, y, z);
      if (id === ID.pocket) col = mix(col, mix(col, BLACK, 0.45), cov(abs(y - 0.392) - 0.002, 0.002));
      if (id === ID.jacket && z < 0 && y > 0.04 && y < 0.55) col = mix(col, mix(col, BLACK, 0.4), cov(abs(X - 0.016) - 0.0018, 0.0016));
      return col;
    }
    if (top === 'mimetica' && id === ID.collar) {
      // cinturone di tela con le cuciture
      return mix(C.belt, mix(C.belt, WHITE, 0.15), cov(abs(abs(y + 0.019) - 0.019) - 0.0015, 0.0015));
    }
    if (top === 'maglia' && id === ID.jacket) {
      let col = mix(C.tuta, BLACK, 0.03 * (0.5 + 0.5 * sin(x * 210 + y * 30)));
      if (sp.print && z < -0.05 && y > 0.29 && y < 0.44 && X < 0.08) col = mix(col, C.print, printCov(x, y));
      return col;
    }
    if (top === 'maglia' && id === ID.collar) return mix(C.tuta, BLACK, 0.1 + 0.05 * (1 + sin(Math.atan2(z, x) * 60)));
    if (top === 'cappotto' && id === ID.jacket) {
      let col = mix(C.tuta, BLACK, 0.04 * (0.5 + 0.5 * sin((x + y) * 240)));
      // abbottonatura doppiopetto: il bordo del lembo sopra
      if (z < 0 && y > -0.33 && y < 0.45) col = mix(col, mix(C.tuta, BLACK, 0.35), cov(abs(x - 0.092) - 0.0022, 0.002));
      return col;
    }
    if (id === ID.gold) {
      // le maglie: una chiara e una più scura, a bordi netti lungo il filo
      const c = CHAIN || (CHAIN = neckPath(false));
      chainD(x, y, z);
      const L = 0.0135 * (sp.bag === 'marsupio' ? 1.25 : 1), f = abs(c.s) / L + 0.5, i = Math.floor(f), u = f - i, e = min(u, 1 - u) * L;
      return mix(C.gold, C.goldDark, cov(i & 1 ? -e : e, 0.0012));
    }
    if (id === ID.metal) return top === 'giacca' ? mix(C.tuta, BLACK, 0.5) : C.metal;
    if (id === ID.strap) return sp.bag === 'marsupio' ? lin('#202020') : C.strap;
    if (id === ID.cord) return C.cord;
    if (id === ID.pstrap) return C.pstrap;
    if (id === ID.pearl) return C.pearl;
    if (id === ID.blouse) return mix(C.blouse, BLACK, 0.05 * (1 + sin(Math.atan2(z, x) * 50)));
    if (id === ID.shirt) return C.shirt;
    if (id === ID.tie) return mix(C.tie, mix(C.tie, BLACK, 0.3), cov(abs(sin((x + y) * 160)) - 0.25, 0.2) * 0.6);
    if (id === ID.lapel) return mix(C.tuta, WHITE, 0.04);
    if (id === ID.fur) return furCol(x, y, z);
    if (id === ID.pack) {
      let col = C.pack;
      if (sp.back === 'cubo') {
        col = mix(col, mix(col, BLACK, 0.45), cov(abs(y - 0.47) - 0.003, 0.0025));
        col = mix(col, C.band, cov(abs(y - 0.23) - 0.015, 0.003));
      } else {
        col = mix(col, mix(col, BLACK, 0.35), cov(abs(y - 0.43) - 0.003, 0.0025) * (nz > 0.2 ? 1 : 0));
        if (z > 0.27) col = mix(col, mix(col, BLACK, 0.12), 1);
      }
      return col;
    }
    if (id === ID.bag) {
      if (sp.bag === 'marsupio') {
        const v = sin(x * 95 + 2 * sin(y * 70)) + sin(y * 80 + z * 60) + 0.8 * sin(z * 110 - x * 50);
        let col = v > 0.9 ? C.camo3 : v > -0.4 ? C.camo1 : C.camo2;
        const ridge = -0.823 * nx + 0.568 * ny;
        return mix(col, C.gold, cov(abs(ridge - 0.82) - 0.09, 0.05));
      }
      const bx = x + 0.112, bz = z + 0.128 + BZ, ca = cos(0.38), sa = sin(0.38);
      const lx = bx * ca - bz * sa, lz = bx * sa + bz * ca, ly = y - 0.18;
      let col = C.bag;
      if (lz < -0.02) col = mix(col, C.metal, cov(max(abs(lx) - 0.022, abs(ly + 0.004) - 0.009), 0.0025));
      if (ly > 0.03) col = mix(col, mix(C.metal, C.bag, 0.4), cov(abs(lz) - 0.004, 0.0025));
      return col;
    }
    if (id === ID.pants) return C.pants;
    const c = C.tuta;
    if (top === 'giacca' && id === ID.jacket) {
      // dentro la scollatura c'è la camicia: sul fondo dell'incavo (il bordo resta della giacca)
      if (z < 0 && y > 0.22 && X - 0.22 * (y - 0.24) < 0.012) { const k = cov(suit(x, y, z, pantsP(x, y, z)) + SUIT_IN * 0.55, 0.0015); if (k > 0) return mix(c, C.shirt, k); }
      let col = c;
      if (z < 0 && y < 0.05 && y > -0.08) col = mix(col, mix(c, BLACK, 0.35), cov(abs(y - 0.02) - 0.0025, 0.002) * cov(abs(X - 0.11) - 0.05, 0.003));
      return col;
    }
    if (id === ID.jacket || id === ID.collar || id === ID.hood || id === ID.pocket) {
      let col = c;
      const zipTop = top === 'felpa' ? -1 : sp.collar === 'alto' ? 0.7 : 0.55;
      if (nz < -0.45 && y > -0.05 && y < zipTop) { col = mix(col, mix(c, BLACK, 0.4), cov(X - 0.0062, 0.0025)); col = mix(col, top === 'rider' ? C.zip : C.metal, cov(X - 0.0032, 0.0022)); }
      if (id === ID.jacket && y > 0.0 && y < 0.43 && ny < 0.6 && abs(nx) > 0.5) col = mix(col, C.stripe, stripeSide(abs(z - 0.014 * (y - 0.03) / 0.36)));
      if (top === 'rider' && id === ID.jacket) col = mix(col, C.band, max(cov(abs(y - 0.262) - 0.015, 0.003), cov(abs(y - 0.35) - 0.015, 0.003)));
      if (id === ID.collar && y > 0.3 && top === 'tuta') col = mix(col, C.stripe, 0.85 * edge(0.618, 0.626, y, 0.008));
      if (id === ID.collar && y < 0.03) col = mix(col, BLACK, 0.03 * (1 + sin(Math.atan2(z, x) * 70)));
      if (id === ID.hood) col = mix(col, BLACK, 0.06);
      if (id === ID.pocket) { const hw = 0.122 - 0.26 * (y - 0.055); col = mix(col, mix(c, BLACK, 0.35), cov(abs(X - hw) - 0.004, 0.003) * sstep(0.1, 0.13, y)); }
      return col;
    }
    if (id === ID.cuff) return mix(c, BLACK, 0.12 + 0.06 * (1 + sin(Math.atan2(z, x) * 40)));
    return c;
  }

  // ---------------- Braccia (lato destro; il sinistro è specchiato) ----------------
  // (la posizione intorno all'arto, non la direzione della superficie: sulle pieghe le righe venivano a pezzi)
  const stripeAt = (x, z, ny, w = 1) => (ny > 0.75 || x < 0.012 ? 0 : stripeCov(Math.atan2(z, x) * w, 0.07));
  function armU(x, y, z) {
    if (bare) {
      // braccio nudo con la spalla tonda
      T.id = ID.hand;
      return smin(cap(x, y, z, 0, -0.01, 0, 0, -0.235, 0, 0.053, 0.045), sph(x + 0.014, y + 0.012, z, 0.057), 0.035);
    }
    if (coatLike) {
      T.id = top === 'pelliccia' ? ID.fur : ID.jacket;
      let d = cap(x, y, z, 0, -0.01, 0, 0, -0.235, 0, 0.088, 0.08);
      d = smin(d, sph(x + 0.018, y + 0.012, z, 0.082), 0.035);
      return top === 'pelliccia' ? d + 0.0038 * puff(x, y, z) * sstep(-0.01, -0.07, y) * sstep(-0.235, -0.175, y) : d + fold(y, -0.24, -0.12, 0.0025, 60) * (z < 0 ? 1 : 0.4);
    }
    if (top === 'maglia') {
      // manica corta con l'orlo, poi il braccio nudo fino al gomito
      T.id = ID.jacket;
      let sl = cap(x, y, z, 0, -0.01, 0, 0, -0.1, 0, 0.074, 0.071);
      sl = smin(sl, sph(x + 0.016, y + 0.012, z, 0.072), 0.035);
      sl = smax(sl, -(y + 0.118 - 0.02 * x / 0.07), 0.012);
      return U(sl, cap(x, y, z, 0, -0.04, 0, 0, -0.24, 0, 0.05, 0.044), 0.006, ID.hand);
    }
    T.id = ID.jacket;
    if (top === 'giacca') { const d = cap(x, y, z, 0, -0.01, 0, 0, -0.235, 0, 0.075, 0.066); return smin(d, sph(x + 0.012, y + 0.006, z, 0.074), 0.03); }
    if (xxl) {
      // manica larga della felpona: la cucitura della spalla cade sul braccio, la stoffa fa pieghe al gomito
      let d = cap(x, y, z, 0, -0.01, 0, 0, -0.235, 0, 0.088, 0.08);
      d = smin(d, sph(x + 0.02, y + 0.016, z, 0.085), 0.04);
      return d + fold(y, -0.26, -0.1, 0.0036, 58) * (z < 0 ? 1 : 0.45) * (0.75 + 0.25 * sin(x * 50));
    }
    let d = cap(x, y, z, 0, -0.01, 0, 0, -0.235, 0, 0.076, 0.065);
    d = smin(d, sph(x + 0.016, y + 0.012, z, 0.072), 0.035);
    return d + fold(y, -0.25, -0.15, 0.003, 70) * (z < 0 ? 1 : 0.35) * (0.75 + 0.25 * sin(x * 60));
  }
  function paintArm(x, y, z, nx, ny, nz, id, part) {
    if (id === ID.hand) return C.skin;
    if (id === ID.chip) return mix(C.chip, lin('#b8732a'), 0.5 * Math.pow(max(0, sin(x * 900) * sin(z * 820 + 1)), 3) + 0.25 * sstep(0.0, 0.004, abs(ny) - 0.9));
    if (id === ID.chips || id === ID.chipsSeam) return paintChips(x, y, z, nx, ny, nz, id);
    if (xxl && (id === ID.jacket || id === ID.cuff)) {
      // maniche in tie-dye: la spirale continua a righe oblique; polsini a costine un po' più scuri
      const a = Math.atan2(z, x), n = C.dye.length;
      const s2 = (part === 'U' ? 0 : 2.6) - y * 13 + (a / (2 * Math.PI)) * n + 0.3 * sin(y * 50 + a * 3);
      const col = dyeCol(s2, 0.28 * Math.pow(max(0, sin(a * 7 + y * 40)), 5));
      return id === ID.cuff ? mix(col, BLACK, 0.1 + 0.05 * (1 + sin(a * 36))) : col;
    }
    if (id === ID.nail) return mix(C.nail, WHITE, 0.45 * Math.pow(max(0, nx * 0.7 + ny * 0.3), 6));
    if (id === ID.phone) {
      // cover rosa; sul retro (verso +z del telefono) le due fotocamere scure in alto
      const [px, py] = phoneP(x, y, z), pnz = -ny * PHS + nz * PHC;
      let col = mix(C.phone, WHITE, 0.15 * Math.pow(max(0, ny), 4));
      if (pnz > 0.7) for (const cy of [-0.03, -0.05]) col = mix(col, lin('#17171c'), cov(sqrt((px + 0.016) ** 2 + (py + 0.06 - cy) ** 2) - 0.0072, 0.0016));
      return col;
    }
    if (id === ID.screen) { const py = phoneP(x, y, z)[1]; return mix(C.screenDark, C.screen, 0.55 + 0.45 * sstep(-0.1, 0.04, py)); }
    if (id === ID.bagChain) return mix(C.gold, WHITE, 0.25 * (0.5 + 0.5 * sin((y + z) * 420)));
    if (top === 'mimetica' && (id === ID.jacket || id === ID.cuff)) {
      let col = camoAt(x * 1.3, y * 1.3, z * 1.3);
      // bandierina tricolore sulla spalla
      if (part === 'U' && nx > 0.5 && y < -0.035 && y > -0.1 && abs(z) < 0.034) col = z < -0.011 ? lin('#1f8a4c') : z < 0.011 ? lin('#f4f2ea') : lin('#cf2a3a');
      return col;
    }
    if (top === 'maglia' && id === ID.jacket) return mix(C.tuta, BLACK, 0.03 * (0.5 + 0.5 * sin(x * 210 + y * 30)));
    if (top === 'cappotto' && id === ID.jacket) return mix(C.tuta, BLACK, 0.04 * (0.5 + 0.5 * sin((x + y) * 240)));
    if (id === ID.cuff) return mix(C.tuta, BLACK, 0.12 + 0.06 * (1 + sin(Math.atan2(z, x) * 36)));
    if (id === ID.shirt) return C.shirt;
    if (id === ID.watch) return y < -0.178 + 0.0 && nx > 0.6 && abs(z) < 0.012 ? lin('#f4f0e6') : C.gold;
    if (id === ID.fur) return furCol(x, y, z);
    if (id === ID.spk) {
      const col = mix(C.spk, mix(C.spk, BLACK, 0.18), 0.5 + 0.5 * sin(z * 260) * sin((y + 0.43) * 260));
      return mix(col, C.spkDark, sstep(-0.47, -0.475, y));
    }
    if (id === ID.spkDark) { const rr = sqrt(x * x + (y + 0.43) * (y + 0.43)); return mix(C.spkDark, C.led, cov(abs(rr - 0.046) - 0.0035, 0.002) * (abs(z) > 0.1 ? 1 : 0)); }
    if (id === ID.spkStrap) return C.spkDark;
    if (id === ID.case) {
      // cuoio con il bordo cucito più scuro
      const lx = x + 0.006, ly = y + 0.49, edge = max(abs(ly) - 0.105, abs(z) - 0.155);
      return mix(C.case, mix(C.case, BLACK, 0.4), cov(abs(edge) - 0.004, 0.003));
    }
    if (id === ID.caseMetal) return C.brass;
    if (id === ID.leather) return mix(C.case, BLACK, 0.3);
    if (id === ID.hbag && sp.bagSize) {
      // trapuntata a rombi, come le borse firmate (senza logo)
      const s = sp.bagSize, ly = y + 0.07, lz = z - 0.262 * s;
      const qd = max(cov(abs(sin((ly + lz) * 92)) - 0.1, 0.07), cov(abs(sin((ly - lz) * 92)) - 0.1, 0.07));
      return mix(mix(C.hbag, WHITE, 0.12 * Math.pow(max(0, ny), 3)), mix(C.hbag, BLACK, 0.25), qd * 0.8);
    }
    if (id === ID.hbag) {
      let col = C.hbag;
      if (z > 0.2 && z < 0.24 && x > 0.03) col = mix(col, mix(C.hbag, BLACK, 0.3), 0.6);
      return mix(col, C.brass, cov(sqrt(x * x * 0 + (y + 0.07) * (y + 0.07) + (z - 0.215) * (z - 0.215)) - 0.009, 0.003) * (x > 0.03 ? 1 : 0));
    }
    let col = C.tuta;
    if (top === 'rider') col = mix(col, C.band, cov(abs(y + 0.12) - 0.014, 0.003) * (y > -0.3 ? 1 : 0));
    if (top === 'giacca' && y < -0.11 && y > -0.152 && nx > 0.5) for (const bz of [-0.012, 0.004, 0.02]) col = mix(col, mix(C.tuta, BLACK, 0.5), cov(sqrt((y + 0.135) ** 2 + (z - bz) ** 2) - 0.004, 0.002));
    return mix(col, C.stripe, stripeAt(x, z, ny));
  }
  // mano da cartone (origine al polso): palmo verso il corpo, pollice in avanti
  const FING = [[-0.028, 0.0094, 0.048], [-0.0095, 0.0106, 0.056], [0.0095, 0.0104, 0.054], [0.027, 0.0094, 0.046]];
  function hand(x, y, z) {
    let hd = cap(x, y, z, 0, 0.005, 0, -0.002, -0.05, -0.004, 0.03, 0.033);
    hd = smin(hd, rbox(x + 0.004, y + 0.092, z + 0.004, 0.019, 0.045, 0.041, 0.017), 0.012);
    for (const [fz, fr, fl] of FING) hd = smin(hd, cap(x, y, z, -0.004, -0.122, fz, -0.013, -0.122 - fl, fz * 0.95, fr, fr * 0.92), 0.007);
    return smin(hd, cap(x, y, z, -0.011, -0.062, -0.031, -0.024, -0.109, -0.053, 0.012, 0.0105), 0.01);
  }
  // pugno chiuso su una maniglia
  function fist(x, y, z) {
    let hd = cap(x, y, z, 0, 0.005, 0, -0.002, -0.05, -0.004, 0.03, 0.033);
    hd = smin(hd, rbox(x + 0.006, y + 0.088, z + 0.004, 0.026, 0.044, 0.043, 0.022), 0.012);
    for (const fz of [-0.027, -0.009, 0.009, 0.027]) hd = smin(hd, sph(x + 0.024, y + 0.112, z - fz, 0.0125), 0.008);
    return smin(hd, cap(x, y, z, -0.016, -0.06, -0.036, -0.03, -0.098, -0.026, 0.012, 0.0105), 0.01);
  }
  const HS = 1.32;
  // unghie lunghe a mandorla sul dorso delle dita (coordinate della mano; il dorso della destra guarda verso +x)
  function nails(x, y, z) {
    let n = 1;
    for (const [fz, fr, fl] of FING) {
      const ax = -0.004, ay = -0.122, bx = -0.013, by = -0.122 - fl, bz = fz * 0.95;
      const dx = bx - ax, dy = by - ay, dz = bz - fz, L = sqrt(dx * dx + dy * dy + dz * dz), ux = dx / L, uy = dy / L, uz = dz / L;
      const sx = bx - ux * fl * 0.3 + fr * 0.6, sy = by - uy * fl * 0.3, sz = bz - uz * fl * 0.3;
      const ex = bx + ux * 0.024 + fr * 0.25, ey = by + uy * 0.024, ez = bz + uz * 0.024;
      const cx = (sx + ex) / 2, k = 2.2;
      n = min(n, cap(cx + (x - cx) * k, y, z, cx + (sx - cx) * k, sy, sz, cx + (ex - cx) * k, ey, ez, fr * 0.82 * k, 0.0024 * k) / k);
    }
    return n;
  }
  function sleeve(x, y, z, watch = false, bangle = false) {
    if (bare) {
      // avambraccio nudo; a sinistra il bracciale rigido d'oro
      T.id = ID.hand;
      let d = cap(x, y, z, 0, 0.012, 0, 0, -0.16, -0.004, 0.045, 0.035);
      if (bangle) d = U(d, sqrt((sqrt(x * x + z * z) - 0.0405) ** 2 + (y + 0.146) ** 2) - 0.0058, 0.002, ID.watch);
      return d;
    }
    if (top === 'giacca') {
      let d = cap(x, y, z, 0, 0.005, 0, 0, -0.14, -0.004, 0.064, 0.06);
      d = smax(d, -(y + 0.152), 0.012);
      let sc = rcylY(x, y, z, 0.047, -0.172, -0.142, 0.008);
      d = U(d, sc, 0.004, ID.shirt);
      if (watch) { d = U(d, sqrt((sqrt(x * x + z * z) - 0.036) ** 2 + (y + 0.186) ** 2) - 0.0075, 0.003, ID.watch); d = U(d, rbox(x - 0.04, y + 0.186, z, 0.006, 0.013, 0.013, 0.005), 0.002, ID.watch); }
      return d;
    }
    if (top === 'pelliccia') {
      T.id = ID.fur;
      let d = cap(x, y, z, 0, 0.005, 0, 0, -0.13, -0.004, 0.08, 0.086);
      d = smax(d, -(y + 0.14), 0.02) + 0.0038 * puff(x, y + 0.3, z) * sstep(0.005, -0.05, y);
      return U(d, rcylY(x, y, z, 0.07, -0.178, -0.122, 0.022) + 0.0045 * puff(x * 1.4, y * 1.4, z * 1.4), 0.012, ID.fur);
    }
    if (top === 'cappotto') {
      let d = cap(x, y, z, 0, 0.005, 0, 0, -0.14, -0.004, 0.074, 0.07);
      d = smax(d, -(y + 0.155), 0.012);
      return U(d, rcylY(x, y, z, 0.068, -0.165, -0.13, 0.01), 0.006, ID.cuff);
    }
    if (top === 'maglia') { T.id = ID.hand; return cap(x, y, z, 0, 0.012, 0, 0, -0.16, -0.004, 0.045, 0.036); }
    if (xxl) {
      // manica lunga e larga, arricciata sul polso; il polsino a costine copre mezza mano
      let d = cap(x, y, z, 0, 0.005, 0, 0, -0.15, -0.004, 0.074, 0.07);
      d = smax(d, -(y + 0.163), 0.02);
      d += 0.0042 * sin(y * 95 + 1.5 * sin(Math.atan2(z, x) * 3)) * sstep(-0.04, -0.1, y);
      return U(d, rcylY(x, y, z, 0.054, -0.205, -0.15, 0.013), 0.01, ID.cuff);
    }
    let d = cap(x, y, z, 0, 0.005, 0, 0, -0.13, -0.004, 0.061, 0.066);
    d = smax(d, -(y + 0.15), 0.02);
    d += fold(y, -0.14, -0.03, 0.0026, 62) * (z < 0 ? 1 : 0.5) * (0.75 + 0.25 * sin(x * 55 + 1));
    return U(d, rcylY(x, y, z, 0.049, -0.183, -0.131, 0.012), 0.008, ID.cuff);
  }
  function armF(x, y, z) {
    T.id = top === 'pelliccia' ? ID.fur : ID.jacket;
    let d = U(sleeve(x, y, z, !!sp.watch, !!sp.bracelet), hand(x / HS, (y + 0.168) / HS, z / HS) * HS, 0.004, ID.hand);
    if (sp.nails) d = U(d, nails(x / HS, (y + 0.168) / HS, z / HS) * HS, 0.0015, ID.nail);
    if (sp.chip && y < -0.24) d = U(d, chipD(x / HS, (y + 0.168) / HS, z / HS) * HS, 0.002, ID.chip);
    return d;
  }
  // una patatina ondulata tenuta tra pollice e indice (coordinate della mano)
  function chipD(x, y, z) {
    const cx = x + 0.02, cy = y + 0.121, cz = z + 0.09;
    const w = cy - 0.005 * sin(cx * 140 + 0.6) * sin(cz * 100 + 1.1) - 0.15 * cz;
    return smax(abs(w) - 0.0032, sqrt(cx * cx + cz * cz) - 0.029, 0.002);
  }
  // avambraccio destro con la busta di patatine stretta per la saldatura di sopra; la busta è girata un po'
  // verso dietro, così si vede anche dalla telecamera del gioco. chipsP: [spessore, altezza, larghezza]
  const CH_A = 0.62, CHC = cos(CH_A), CHS = sin(CH_A);
  const chipsP = (x, y, z) => { const ax = x + 0.01; return [ax * CHC - z * CHS, y + 0.455, ax * CHS + z * CHC]; };
  function armFchips(x, y, z) {
    T.id = ID.jacket;
    let d = U(sleeve(x, y, z), fist(x / HS, (y + 0.168) / HS, z / HS) * HS, 0.004, ID.hand);
    if (y < -0.27) {
      const [u, v, w] = chipsP(x, y, z);
      // busta gonfia come un cuscino, che si stringe sulle due saldature zigrinate
      let pb = ell(u, v, w, 0.041, 0.132, 0.095);
      pb = smax(pb, abs(v) - 0.117, 0.006);
      pb = smax(pb, abs(w) - 0.08, 0.008);
      d = U(d, pb, 0.004, ID.chips);
      d = U(d, min(rbox(u, v - 0.135, w, 0.006, 0.021, 0.081, 0.004), rbox(u, v + 0.131, w, 0.006, 0.016, 0.081, 0.004)), 0.012, ID.chipsSeam);
    }
    return d;
  }
  // avambraccio destro col telefono stretto in mano, col polso piegato all'indietro: quando alza il braccio
  // per il selfie lo schermo guarda la sua faccia. phoneP: coordinate del telefono (in fondo al pugno, schermo verso -z)
  const PH_A = 1.17, PHC = cos(PH_A), PHS = sin(PH_A);
  const phoneP = (x, y, z) => { const gy = y + 0.29, gz = z + 0.004; return [x + 0.006, gy * PHC + gz * PHS + 0.06, -gy * PHS + gz * PHC]; };
  function armFphone(x, y, z) {
    T.id = ID.hand;
    let d = U(sleeve(x, y, z), fist(x / HS, (y + 0.168) / HS, z / HS) * HS, 0.004, ID.hand);
    if (y < -0.2) {
      const [px, py, pz] = phoneP(x, y, z);
      d = U(d, rbox(px, py, pz, 0.037, 0.079, 0.0068, 0.0062), 0.002, ID.phone);
      d = U(d, rbox(px, py + 0.002, pz + 0.0062, 0.0315, 0.071, 0.0016, 0.004), 0.001, ID.screen);
    }
    return d;
  }
  // avambraccio destro con la cassa Bluetooth appesa alla maniglia
  function armFspk(x, y, z) {
    T.id = ID.jacket;
    let d = U(sleeve(x, y, z), fist(x / HS, (y + 0.168) / HS, z / HS) * HS, 0.004, ID.hand);
    if (y < -0.26) {
      const st = min(cap(x, y, z, -0.012, -0.31, -0.012, -0.004, -0.37, -0.095, 0.0075), cap(x, y, z, -0.012, -0.31, 0.012, -0.004, -0.37, 0.095, 0.0075));
      d = U(d, st, 0.004, ID.spkStrap);
      const cy = y + 0.43, cx = x + 0.004, rr = sqrt(cx * cx + cy * cy);
      const body = sqrt(max(rr - 0.06 + 0.02, 0) ** 2 + max(abs(z) - 0.125 + 0.02, 0) ** 2) + min(max(rr - 0.06 + 0.02, abs(z) - 0.125 + 0.02), 0) - 0.02;
      d = U(d, body, 0.003, ID.spk);
      d = U(d, sqrt((rr - 0.056) ** 2 + (abs(z) - 0.112) ** 2) - 0.0085, 0.004, ID.spkDark);
      d = S(d, max(rr - 0.043, -(abs(z) - 0.118)), 0.004, ID.spkDark);
      d = U(d, max(rr - 0.026, abs(z) - 0.121), 0.006, ID.spkDark);
      for (const bz of [-0.03, 0, 0.03]) d = U(d, sph(cx, cy - 0.058, z - bz, 0.0075), 0.003, ID.spkDark);
    }
    return d;
  }
  // avambraccio destro col pugno chiuso (ci si mette in mano il coltello)
  function armFfist(x, y, z) {
    T.id = ID.jacket;
    return U(sleeve(x, y, z), fist(x / HS, (y + 0.168) / HS, z / HS) * HS, 0.004, ID.hand);
  }
  // avambraccio destro con la ventiquattrore
  function armFcase(x, y, z) {
    T.id = ID.jacket;
    let d = U(sleeve(x, y, z), fist(x / HS, (y + 0.168) / HS, z / HS) * HS, 0.004, ID.hand);
    if (y < -0.27) {
      const hd = min(min(cap(x, y, z, -0.01, -0.318, -0.034, -0.006, -0.37, -0.042, 0.0078), cap(x, y, z, -0.01, -0.318, 0.034, -0.006, -0.37, 0.042, 0.0078)), cap(x, y, z, -0.01, -0.318, -0.034, -0.01, -0.318, 0.034, 0.0078));
      d = U(d, hd, 0.004, ID.leather);
      d = U(d, rbox(x + 0.006, y + 0.49, z, 0.042, 0.12, 0.165, 0.02), 0.003, ID.case);
      for (const bz of [-0.085, 0.085]) d = U(d, rbox(x - 0.038, y + 0.405, z - bz, 0.006, 0.012, 0.016, 0.004), 0.002, ID.caseMetal);
    }
    return d;
  }
  // avambraccio con la borsetta appesa (pensato per il lato destro, poi specchiato a sinistra)
  function armFbag(x, y, z) {
    let d = armF(x, y, z);
    // manico ad anello intorno all'avambraccio e la borsa che pende (con il gomito piegato);
    // la mini borsa della Baddie ha la catenella d'oro e la chiusura dorata
    const s = sp.bagSize || 1, mini = !!sp.bagSize;
    const hy = y + 0.07, hz = z - 0.105 * s, q = sqrt(hy * hy + hz * hz) - 0.118 * s;
    d = U(d, sqrt(q * q + x * x) - (mini ? 0.0058 : 0.0075), 0.003, mini ? ID.bagChain : ID.hbag);
    d = U(d, rbox(x, y + 0.07, z - 0.262 * s, 0.042 * s, 0.095 * s, 0.07 * s, 0.024 * s), 0.004, ID.hbag);
    if (mini) for (const sx of [-1, 1]) d = U(d, rbox(x - sx * 0.042 * s, y + 0.05, z - 0.262 * s, 0.004, 0.012, 0.016, 0.004), 0.002, ID.bagChain);
    return d;
  }

  // busta di patatine: gialla con le fasce rosse, l'ovale bianco con la "scritta" e le patatine disegnate;
  // saldature argentate a zigrinatura e riflessi da busta di alluminio
  function paintChips(x, y, z, nx, ny, nz, id) {
    const [u, v, w] = chipsP(x, y, z), nu = nx * CHC - nz * CHS;
    if (id === ID.chipsSeam) return mix(mix(C.chips, WHITE, 0.3), mix(C.chips, BLACK, 0.12), 0.5 + 0.5 * sin(w * 330));
    let col = C.chips;
    col = mix(col, C.chipsBand, cov(abs(v - 0.088) - 0.011, 0.002));
    col = mix(col, C.chipsBand, cov(abs(v + 0.097 - 0.006 * sin(w * 45)) - 0.012, 0.002));
    // ovale bianco bordato di rosso, con quattro lettere rosse (finte) dentro
    const o = sqrt((w / 0.061) ** 2 + ((v - 0.03) / 0.037) ** 2);
    col = mix(col, C.chipsBand, cov(o - 1.0, 0.05));
    col = mix(col, C.chipsLogo, cov(o - 0.84, 0.05));
    if (o < 0.84) for (const lw of [-0.034, -0.0115, 0.0115, 0.034]) col = mix(col, C.chipsBand, cov(rbox(w - lw, v - 0.03, 0, 0.0075, 0.0135, 1, 0.003), 0.0015));
    // due patatine disegnate sotto il logo
    for (const [cw, cv, r] of [[-0.026, -0.045, 0.024], [0.022, -0.052, 0.021]]) {
      const q = sqrt((w - cw) ** 2 + (v - cv) ** 2) - r * (1 + 0.08 * sin(Math.atan2(v - cv, w - cw) * 6));
      col = mix(col, mix(C.chip, lin('#b8732a'), 0.25), cov(q, 0.0025));
      col = mix(col, lin('#b8732a'), cov(abs(q + 0.003) - 0.0012, 0.001) * 0.6);
    }
    // alluminio lucido: un riflesso sul lato gonfio
    return mix(col, WHITE, 0.35 * Math.pow(max(0, abs(nu) * 0.7 + ny * 0.5), 10) + 0.1 * Math.pow(max(0, ny), 4));
  }

  // ---------------- Gambe ----------------
  function thighBase(x, y, z) {
    // in alto la coscia è un po' più stretta di lato: i fianchi restano sotto la maglia
    const sq = 1 + 0.15 * sstep(-0.24, 0.0, y);
    return thighCore(x * sq, y, z) / sq;
  }
  function thighCore(x, y, z) {
    if (legs === 'completo') return cap(x, y, z, 0.004, 0.0, 0, 0, -0.355, 0.004, 0.09, 0.085);
    if (legs === 'collant') return cap(x, y, z, 0.004, 0.0, 0, 0, -0.355, 0.004, 0.075, 0.058);
    if (legs === 'chino' || legs === 'jeans') return cap(x, y, z, 0.004, 0.0, 0, 0, -0.355, 0.004, 0.093, 0.088) + fold(y, -0.37, -0.26, 0.0022, 60) * (z < 0 ? 1 : 0.3);
    let d = cap(x, y, z, 0.004, 0.0, 0, 0, -0.355, 0.004, 0.094, 0.086);
    { const t = sstep(-0.05, -0.3, y) * (1 - sstep(-0.3, -0.36, y)); d += t * 0.0028 * sin(Math.atan2(z, -x) * 5 + y * 26) * (x < 0.02 ? 1 : 0.3); }
    d += fold(y, -0.37, -0.25, 0.0032, 58) * (z < 0 ? 1 : 0.3) * (0.7 + 0.3 * sin(x * 40));
    return d + fold(y, -0.2, -0.06, 0.0018, 40) * (x > 0 ? 1 : 0.4);
  }
  function thigh(x, y, z) {
    T.id = ID.pants;
    let d = thighBase(x, y, z);
    if ((legs === 'cargo' || legs === 'mimetica') && x > 0.03 && y < -0.04 && y > -0.28) d = U(d, max(max(abs(y + 0.16) - 0.07, abs(z - 0.006) - 0.052), shell(d, 0.005)), 0.002, ID.pocket);
    return d;
  }
  const SSZ = { tn: 1.15, runner: 1.12, tela: 1.1, classica: 1.12, tacco: 1.0, anfibio: 1.1, zeppa: 1.1, ciabatta: 1.1 }, GND = 0.43, SS = SSZ[shoeStyle] || 1.15;
  function paintLeg(x, y, z, nx, ny, nz, id, part) {
    if (id === ID.cuff) return mix(C.pants, BLACK, 0.12 + 0.06 * (1 + sin(Math.atan2(z, x) * 40)));
    if (id === ID.sock && sp.socks && part === 'shin' && y > -0.33) {
      // calzino da tennis: due righe colorate sotto l'elastico della tuta, e le costine
      let col = mix(C.sock, lin('#d9dce1'), 0.3 * (0.5 + 0.5 * sin(Math.atan2(z, x) * 44)));
      col = mix(col, C.sockA, cov(abs(y + 0.259) - 0.0052, 0.0015));
      return mix(col, C.sockB, cov(abs(y + 0.277) - 0.0052, 0.0015));
    }
    if (id === ID.roll) return mix(C.pants, BLACK, 0.06);
    if (id === ID.ankle) return C.skin;
    if (id === ID.sockDark) return C.darkSock;
    if (id === ID.foot) return C.pants;
    if (legs === 'mimetica' && (id === ID.pants || id === ID.pocket)) {
      let col = camoAt(x * 1.2 + (part === 'shin' ? 3.1 : 0), y * 1.2, z * 1.2);
      if (id === ID.pocket) col = mix(col, mix(col, BLACK, 0.45), cov(abs(y + 0.105) - 0.002, 0.002));
      return col;
    }
    if (id === ID.pocket) return mix(C.pants, BLACK, cov(abs(y + 0.105) - 0.003, 0.0025) * 0.5);
    if (legs === 'jeans' && id === ID.pants) {
      // denim: diagonale del tessuto, schiarito davanti, cucitura arancio sul fianco
      let col = mix(C.pants, mix(C.pants, BLACK, 0.25), 0.5 + 0.5 * sin((x + y + z) * 420));
      col = mix(col, mix(C.pants, WHITE, 0.32), 0.45 * Math.pow(max(0, -nz), 3) * (part === 'thigh' ? sstep(-0.05, -0.2, y) * (1 - sstep(-0.3, -0.36, y)) : sstep(-0.02, 0.02, y) * 0.6));
      return mix(col, lin('#c98a3a'), cov(abs(Math.atan2(z, x)) - 0.04, 0.02) * 0.7);
    }
    if (id === ID.pants) {
      let col = C.pants;
      if (legs === 'jogger') col = mix(col, mix(C.pants, WHITE, 0.2), 0.5 + 0.5 * sin(x * 700 + 2 * sin(y * 530)) * sin(z * 610 + 2 * sin(x * 480)));
      if (legs === 'completo' && nz < -0.75) col = mix(col, WHITE, 0.12 * cov(abs(x - 0.0) - 0.003, 0.0025));
      if (legs === 'cargo' && part === 'shin' && sp.band) col = mix(col, C.band, cov(abs(y + 0.115) - 0.013, 0.003));
      if (legs === 'collant') col = mix(col, WHITE, 0.08 * Math.pow(max(0, -nz), 6));
      return mix(col, C.stripe, legs === 'tuta' ? stripeAt(x, z, ny, 1.2) : 0);
    }
    return paintShoe(x / SS, (y + GND) / SS, z / SS, nx, ny, nz, id);
  }
  const KC = cos(0.3), KS = sin(0.3), TC = cos(0.35), TS = sin(0.35);
  function shoeTN(x, sy, z) {
    const run = shoeStyle === 'runner';
    const fp = min(seg2(x, z, 0, 0.032, 0, -0.12, 0.052, 0.062), seg2(x, z, 0, -0.12, 0, -0.178, 0.062, 0.05));
    T.id = ID.outsole;
    let d = extrude(fp + 0.002, sy, 0.0, 0.014, 0.004);
    const top = (run ? 0.04 : 0.048) - (run ? 0.009 : 0.013) * (1 - sstep(-0.17, 0.03, z));
    d = U(d, extrude(fp, sy, 0.011, top, 0.009), 0.003, ID.midsole);
    let up = ell(x, sy - 0.048, z + 0.152, 0.051, 0.034, 0.068);
    up = smin(up, ell(x, sy - 0.062, z + 0.06, 0.056, 0.05, 0.095), 0.03);
    up = smin(up, ell(x, sy - 0.07, z - 0.03, 0.052, 0.062, 0.058), 0.03);
    { const dy = sy - 0.121, dz = z - 0.012, ly = dy * KC - dz * KS, lz = dy * KS + dz * KC; const q = sqrt(x * x + lz * lz) - 0.041; up = smin(up, sqrt(q * q + ly * ly) - 0.017, 0.015); }
    up = smax(up, -cap(x, sy, z, 0, 0.078, 0.012, 0, 0.21, 0.012, 0.035), 0.01);
    { const dy = sy - 0.113, dz = z + 0.041, ly = dy * TC + dz * TS, lz = -dy * TS + dz * TC; up = smin(up, rbox(x, ly, lz, 0.027, 0.03, 0.007, 0.006), 0.01); }
    up = smin(up, rbox(x, sy - 0.127, z - 0.059, 0.011, 0.022, 0.006, 0.005), 0.006);
    d = U(d, up, 0.006, ID.upper);
    const L = [[-0.124, 0.1], [-0.102, 0.107], [-0.08, 0.111], [-0.058, 0.114]];
    let lc = 1;
    for (const [lz, ly] of L) lc = min(lc, min(cap(x, sy, z, -0.026, ly - 0.007, lz + 0.002, 0, ly, lz, 0.0056), cap(x, sy, z, 0, ly, lz, 0.026, ly - 0.007, lz + 0.002, 0.0056)));
    return U(d, lc, 0, ID.lace);
  }
  // scarpa di tela bassa
  function shoeTela(x, sy, z) {
    const fp = min(seg2(x, z, 0, 0.03, 0, -0.12, 0.047, 0.055), seg2(x, z, 0, -0.12, 0, -0.175, 0.055, 0.046));
    T.id = ID.midsole;
    let d = extrude(fp + 0.002, sy, 0.0, 0.027, 0.005);
    d = U(d, max(ell(x, sy - 0.03, z + 0.15, 0.05, 0.032, 0.05), -(z + 0.108)), 0.006, ID.toecap);
    let up = ell(x, sy - 0.04, z + 0.14, 0.047, 0.03, 0.062);
    up = smin(up, ell(x, sy - 0.05, z + 0.055, 0.051, 0.042, 0.09), 0.025);
    up = smin(up, ell(x, sy - 0.055, z - 0.028, 0.048, 0.047, 0.05), 0.025);
    up = smax(up, -cap(x, sy, z, 0, 0.06, 0.008, 0, 0.2, 0.008, 0.033), 0.008);
    up = smax(up, sy - 0.094, 0.01);
    { const dy = sy - 0.09, dz = z + 0.035, ly = dy * TC + dz * TS, lz = -dy * TS + dz * TC; up = smin(up, rbox(x, ly, lz, 0.024, 0.022, 0.006, 0.005), 0.008); }
    d = U(d, up, 0.004, ID.upper);
    let lc = 1;
    for (const [lz, ly] of [[-0.11, 0.074], [-0.09, 0.08], [-0.07, 0.085], [-0.05, 0.089]]) lc = min(lc, cap(x, sy, z, -0.024, ly - 0.006, lz + 0.002, 0.024, ly - 0.006, lz + 0.002, 0.0052));
    return U(d, lc, 0, ID.lace);
  }
  // stringata di cuoio
  function shoeClassica(x, sy, z) {
    const fp = min(seg2(x, z, 0, 0.03, 0, -0.12, 0.043, 0.05), seg2(x, z, 0, -0.12, 0, -0.2, 0.05, 0.026));
    T.id = ID.outsole;
    let d = extrude(fp + 0.0015, sy, 0.0, 0.012, 0.003);
    d = U(d, extrude(max(fp, -(z - 0.002)), sy, 0.0, 0.026, 0.004), 0.002, ID.outsole);
    let up = ell(x, sy - 0.03, z + 0.148, 0.045, 0.026, 0.072);
    up = smin(up, ell(x, sy - 0.045, z + 0.055, 0.049, 0.04, 0.095), 0.03);
    up = smin(up, ell(x, sy - 0.052, z - 0.03, 0.046, 0.048, 0.05), 0.03);
    up = smax(up, -cap(x, sy, z, 0, 0.068, 0.01, 0, 0.2, 0.01, 0.033), 0.008);
    up = smax(up, sy - 0.088, 0.01);
    d = U(d, max(up, 0.01 - sy), 0.004, ID.leather);
    let lc = 1;
    for (const [lz, ly] of [[-0.085, 0.075], [-0.067, 0.08], [-0.05, 0.084]]) lc = min(lc, cap(x, sy, z, -0.016, ly - 0.004, lz, 0.016, ly - 0.004, lz, 0.0042));
    return U(d, lc, 0, ID.lace);
  }
  // décolleté col tacco a spillo; la pianta è inclinata (tallone alto)
  function shoeTacco(x, sy, z) {
    const hgt = 0.072 * sstep(-0.085, 0.025, z);
    const fp = min(seg2(x, z, 0, 0.028, 0, -0.1, 0.034, 0.045), seg2(x, z, 0, -0.1, 0, -0.192, 0.045, 0.01));
    T.id = ID.foot;
    // piede (collant) dentro la scarpa
    let foot = cap(x, sy, z, 0, 0.14, 0.012, 0, 0.085, 0.0, 0.036, 0.034);
    foot = smin(foot, cap(x, sy, z, 0, 0.085, 0.0, 0, 0.035, -0.09, 0.034, 0.03), 0.02);
    foot = smin(foot, cap(x, sy, z, 0, 0.035, -0.09, 0, 0.018, -0.16, 0.03, 0.017), 0.02);
    let d = foot;
    d = U(d, extrude(fp + 0.001, sy - hgt, 0.0, 0.009, 0.003), 0.003, ID.outsole);
    d = U(d, cap(x, sy, z, 0, 0.0, 0.047, 0, hgt + 0.004, 0.034, 0.0095, 0.014), 0.004, ID.outsole);
    let up = smax(foot - 0.006, sy - (hgt + 0.03 + 0.032 * sstep(-0.06, -0.15, z)), 0.006);
    up = smax(up, -(sy - hgt - 0.004), 0.004);
    d = U(d, up, 0.003, ID.upper);
    return d;
  }
  // anfibio: suola a carro armato, gambale alto con i lacci a scala e il bordo imbottito
  function shoeBoot(x, sy, z) {
    const fp = min(seg2(x, z, 0, 0.036, 0, -0.12, 0.05, 0.058), seg2(x, z, 0, -0.12, 0, -0.182, 0.058, 0.044));
    T.id = ID.outsole;
    let d = extrude(fp + 0.003, sy, 0.0, 0.03, 0.006);
    if (sy < 0.012) d += 0.003 * max(0, sin(z * 160));
    let up = ell(x, sy - 0.05, z + 0.138, 0.05, 0.035, 0.064);
    up = smin(up, ell(x, sy - 0.066, z + 0.05, 0.054, 0.052, 0.092), 0.03);
    up = smin(up, cap(x, sy, z, 0, 0.04, 0.012, 0, 0.19, 0.01, 0.052, 0.048), 0.035);
    up = smax(up, sy - 0.205, 0.008);
    d = U(d, up, 0.004, ID.upper);
    d = U(d, torusY(x, sy - 0.198, z - 0.01, 0.046, 0.0095), 0.004, ID.upper);
    let lc = 1;
    for (let k = 0; k < 7; k++) {
      const ly = 0.078 + k * 0.019, lz = k < 2 ? -0.086 + k * 0.02 : -0.04;
      lc = min(lc, cap(x, sy, z, -0.021, ly, lz, 0.021, ly, lz, 0.0042));
    }
    return U(d, lc, 0, ID.lace);
  }
  // sneaker con la zeppa: suola alta e bombata, tomaia da runner alzata sopra, riga rosa sul fianco
  function shoeZeppa(x, sy, z) {
    const o = 0.024, u = sy - o;
    const fp = min(seg2(x, z, 0, 0.034, 0, -0.12, 0.055, 0.065), seg2(x, z, 0, -0.12, 0, -0.18, 0.065, 0.053));
    T.id = ID.outsole;
    let d = extrude(fp + 0.003, sy, 0.0, 0.016, 0.005);
    d = U(d, extrude(fp + 0.0015, sy, 0.012, 0.066 - 0.012 * (1 - sstep(-0.17, 0.03, z)), 0.012), 0.003, ID.midsole);
    let up = ell(x, u - 0.048, z + 0.152, 0.051, 0.034, 0.068);
    up = smin(up, ell(x, u - 0.062, z + 0.06, 0.056, 0.05, 0.095), 0.03);
    up = smin(up, ell(x, u - 0.07, z - 0.03, 0.052, 0.062, 0.058), 0.03);
    { const dy = u - 0.121, dz = z - 0.012, ly = dy * KC - dz * KS, lz = dy * KS + dz * KC; const q = sqrt(x * x + lz * lz) - 0.041; up = smin(up, sqrt(q * q + ly * ly) - 0.017, 0.015); }
    up = smax(up, -cap(x, u, z, 0, 0.078, 0.012, 0, 0.21, 0.012, 0.035), 0.01);
    { const dy = u - 0.113, dz = z + 0.041, ly = dy * TC + dz * TS, lz = -dy * TS + dz * TC; up = smin(up, rbox(x, ly, lz, 0.027, 0.03, 0.007, 0.006), 0.01); }
    d = U(d, up, 0.006, ID.upper);
    let lc = 1;
    for (const [lz, ly] of [[-0.124, 0.1], [-0.102, 0.107], [-0.08, 0.111], [-0.058, 0.114]]) lc = min(lc, min(cap(x, u, z, -0.026, ly - 0.007, lz + 0.002, 0, ly, lz, 0.0056), cap(x, u, z, 0, ly, lz, 0.026, ly - 0.007, lz + 0.002, 0.0056)));
    return U(d, lc, 0, ID.lace);
  }
  // ciabatta col piede nel calzino: suola spessa e una fascia larga sul collo del piede
  function shoeCiabatta(x, sy, z) {
    const fp = min(seg2(x, z, 0, 0.036, 0, -0.12, 0.056, 0.066), seg2(x, z, 0, -0.12, 0, -0.185, 0.066, 0.054));
    T.id = ID.outsole;
    let d = extrude(fp + 0.002, sy, 0.0, 0.012, 0.004);
    d = U(d, extrude(fp, sy, 0.008, 0.031 - 0.006 * (1 - sstep(-0.17, 0.0, z)), 0.007), 0.003, ID.midsole);
    let ft = ell(x, sy - 0.047, z + 0.162, 0.046, 0.024, 0.062);
    ft = smin(ft, ell(x, sy - 0.055, z + 0.07, 0.05, 0.034, 0.095), 0.03);
    ft = smin(ft, ell(x, sy - 0.063, z - 0.012, 0.045, 0.046, 0.055), 0.03);
    ft = smin(ft, cap(x, sy, z, 0, 0.06, 0.004, 0, 0.13, 0.008, 0.039, 0.038), 0.03);
    ft = smax(ft, -(sy - 0.027), 0.006);
    d = U(d, ft, 0.004, ID.sock);
    const st = max(abs(ft - 0.0072) - 0.0078, abs(z + 0.088) - 0.047);
    return U(d, max(st, 0.018 - sy), 0.003, ID.upper);
  }
  const SHOE = { tn: shoeTN, runner: shoeTN, tela: shoeTela, classica: shoeClassica, tacco: shoeTacco, anfibio: shoeBoot, zeppa: shoeZeppa, ciabatta: shoeCiabatta };
  function paintShoe(x, sy, z, nx, ny, nz, id) {
    if (shoeStyle === 'ciabatta') {
      if (id === ID.outsole) return C.sole;
      if (id === ID.midsole) return mix(C.mid, mix(C.mid, WHITE, 0.2), cov(abs(sy - 0.021) - 0.0014, 0.0012) * (ny < 0.5 ? 1 : 0));
      if (id === ID.sock) return mix(C.sock, lin('#c9ccd2'), 0.25 * Math.pow(max(0, -ny), 2) + 0.08 * (0.5 + 0.5 * sin(x * 300)));
      // fascia nera col logo bianco: un'onda inventata che attraversa il collo del piede
      const col = mix(C.upper, WHITE, 0.1 * Math.pow(max(0, ny), 6));
      return mix(col, C.wave, cov(abs(z + 0.088 - 0.012 * sin(x * 55)) - 0.0072, 0.0025) * sstep(0.2, 0.45, ny));
    }
    if (shoeStyle === 'tela') {
      if (id === ID.midsole) return mix(C.mid, C.sole, cov(abs(sy - 0.016) - 0.0026, 0.002));
      if (id === ID.toecap) return mix(C.mid, mix(C.mid, BLACK, 0.08), 0.5 + 0.5 * sin(x * 320));
      if (id === ID.lace) return C.lace;
      if (id === ID.upper) return mix(C.upper, C.wave, cov(max(abs(sy - 0.05) - 0.016, -(z - 0.055)), 0.003));
      return C.upper;
    }
    if (shoeStyle === 'classica') {
      if (id === ID.outsole) return C.sole;
      if (id === ID.lace) return mix(C.lace, WHITE, 0.05);
      let col = mix(C.upper, mix(C.upper, WHITE, 0.25), Math.pow(max(0, ny), 8));
      return mix(col, mix(C.upper, BLACK, 0.4), cov(abs(z + 0.118) - 0.0025, 0.002) * (ny > 0.3 ? 1 : 0));
    }
    if (shoeStyle === 'anfibio') {
      if (id === ID.outsole) return C.sole;
      if (id === ID.lace) return C.lace;
      return mix(C.upper, mix(C.upper, WHITE, 0.22), Math.pow(max(0, ny), 8) * 0.8 + 0.08 * Math.pow(max(0, -nz), 6));
    }
    if (shoeStyle === 'zeppa') {
      if (id === ID.outsole) return C.sole;
      if (id === ID.lace) return C.lace;
      if (id === ID.midsole) return mix(mix(C.mid, BLACK, 0.04 * (0.5 + 0.5 * sin(z * 140))), C.wave, cov(abs(sy - 0.036) - 0.0024, 0.0016) * 0.85);
      if (id === ID.upper) {
        // tallone rosa e un filo di luce sulla punta
        const u = sy - 0.024;
        const col = mix(C.upper, C.wave, sstep(0.035, 0.05, z) * sstep(0.06, 0.075, u));
        return mix(col, WHITE, 0.2 * Math.pow(max(0, ny), 6));
      }
      return C.upper;
    }
    if (shoeStyle === 'tacco') {
      if (id === ID.foot) return C.pants;
      return mix(C.upper, mix(C.upper, WHITE, 0.3), Math.pow(max(0, ny), 10));
    }
    // TN: righe ondulate e finestre dell'aria le disegna lo shader dei personaggi, nitide a ogni distanza
    // (qui solo le maschere: tomaia e intersuola, con i loro colori)
    if (shoeStyle === 'tn') T.xa = [id === ID.upper ? 1 : 0, C.wave[0], C.wave[1], C.wave[2], id === ID.midsole ? 1 : 0, C.air[0], C.air[1], C.air[2], id === ID.outsole ? 1 : 0, C.mid[0], C.mid[1], C.mid[2]];
    if (id === ID.outsole) return C.sole;
    if (id === ID.lace) return C.lace;
    if (id === ID.sock) return C.sock;
    if (id === ID.midsole) {
      if (shoeStyle === 'tn') return C.mid;
      if (shoeStyle === 'runner') return C.mid;
      let k = 0;
      if (abs(nx) > 0.3) for (const [a, b] of [[0.045, 0.0], [-0.006, -0.03], [-0.07, -0.098], [-0.11, -0.142]]) k = max(k, cov(seg2(z, sy, a, 0.03, b, 0.029, 0.0085, 0.0085), 0.0022));
      return mix(C.mid, C.air, k * sstep(0.3, 0.5, abs(nx)));
    }
    if (id === ID.upper) {
      let col = C.upper;
      col = mix(col, C.wave, sstep(0.045, 0.055, z) * sstep(0.095, 0.105, sy));
      if (shoeStyle === 'runner') {
        // riga curva sul fianco
        const k = cov(abs(sy - (0.045 + 0.32 * (z + 0.03) + 0.0 * z)) - 0.0075, 0.0025) * sstep(-0.1, -0.08, z) * (1 - sstep(0.04, 0.06, z));
        return mix(col, C.wave, k * sstep(0.25, 0.45, abs(nx)));
      }
      if (shoeStyle !== 'tn' && z > -0.14 && sy > 0.03) {
        const w = 0.0055 * sin(z * 60 + 1.2);
        let k = 0;
        for (let j = 0; j < 3; j++) k = max(k, cov(abs(sy - (0.056 + 0.02 * j + w + 0.16 * (z + 0.02))) - 0.0052, 0.0022));
        col = mix(col, C.wave, k * sstep(0.2, 0.4, abs(nx)) * sstep(-0.14, -0.12, z));
      }
      return col;
    }
    return C.upper;
  }
  function shin(x, y, z) {
    T.id = ID.pants;
    let d;
    if (legs === 'tuta' || legs === 'cargo') {
      d = cap(x, y, z, 0, 0.0, 0.004, 0, -0.2, 0, 0.086, 0.067);
      d += fold(y, -0.15, -0.04, 0.0026, 64) * (z < 0 ? 1 : 0.4) * (0.7 + 0.3 * sin(x * 45));
      d = smin(d, sqrt((sqrt(x * x + z * z) - 0.063) ** 2 + (y + 0.165 + 0.05 * x) ** 2) - 0.0135, 0.018);
      d = smin(d, sqrt((sqrt(x * x + z * z) - 0.061) ** 2 + (y + 0.2 - 0.04 * z) ** 2) - 0.0135, 0.014);
      d = smax(d, -(y + 0.222), 0.015);
      d = U(d, rcylY(x, y, z, 0.05, -0.268, -0.216, 0.012), 0.006, ID.cuff);
      // calzino (con le zeppe il bordo della scarpa arriva sotto il polsino: niente calzino)
      if (shoeStyle !== 'zeppa') d = U(d, cap(x, y, z, 0, -0.24, 0.006, 0, -0.34, 0.011, 0.041, 0.043), 0.004, ID.sock);
    } else if (legs === 'jogger') {
      // pantalone della tuta largo, con l'elastico tirato su a metà polpaccio: sotto, il calzino bianco a righe
      d = cap(x, y, z, 0, 0.0, 0.004, 0, -0.17, 0, 0.084, 0.08);
      d += fold(y, -0.19, -0.02, 0.0034, 56) * (z < 0 ? 1 : 0.5) * (0.7 + 0.3 * sin(x * 45));
      d = smin(d, sqrt((sqrt(x * x + z * z) - 0.066) ** 2 + (y + 0.176) ** 2) - 0.02, 0.02);
      d = smax(d, -(y + 0.196), 0.012);
      d = U(d, rcylY(x, y, z, 0.052, -0.245, -0.188, 0.013), 0.006, ID.cuff);
      d = U(d, cap(x, y, z, 0, -0.22, 0.006, 0, -0.34, 0.011, 0.0425, 0.041), 0.004, ID.sock);
    } else if (legs === 'chino') {
      d = cap(x, y, z, 0, 0.0, 0.004, 0, -0.225, 0.002, 0.088, 0.08) + fold(y, -0.2, -0.05, 0.002, 50) * (z < 0 ? 1 : 0.4);
      d = smax(d, -(y + 0.232), 0.01);
      d = U(d, rcylY(x, y, z, 0.084, -0.262, -0.226, 0.011), 0.004, ID.roll);
      d = U(d, cap(x, y, z, 0, -0.24, 0.006, 0, -0.35, 0.011, 0.035, 0.037), 0.004, ID.ankle);
    } else if (legs === 'mimetica') {
      d = cap(x, y, z, 0, 0.0, 0.004, 0, -0.19, 0, 0.086, 0.074);
      d += fold(y, -0.17, -0.04, 0.0026, 64) * (z < 0 ? 1 : 0.4) * (0.7 + 0.3 * sin(x * 45));
      d = smin(d, sqrt((sqrt(x * x + z * z) - 0.064) ** 2 + (y + 0.2) ** 2) - 0.017, 0.016);
      d = smax(d, -(y + 0.222), 0.01);
    } else if (legs === 'jeans') {
      d = cap(x, y, z, 0, 0.0, 0.004, 0, -0.3, 0.004, 0.086, 0.08) + fold(y, -0.33, -0.22, 0.0024, 55) * (z < 0 ? 1 : 0.4);
      d = smax(d, -(y + 0.352 + 0.03 * sstep(0.03, -0.07, z)), 0.008);
      d = U(d, cap(x, y, z, 0, -0.3, 0.006, 0, -0.38, 0.01, 0.036, 0.038), 0.004, ID.sockDark);
    } else if (legs === 'completo') {
      d = cap(x, y, z, 0, 0.0, 0.004, 0, -0.3, 0.004, 0.085, 0.078);
      d = smax(d, -(y + 0.34 + 0.035 * sstep(0.03, -0.07, z)), 0.008);
      d = U(d, cap(x, y, z, 0, -0.3, 0.006, 0, -0.38, 0.01, 0.036, 0.038), 0.004, ID.sockDark);
    } else {
      d = cap(x, y, z, 0, 0.0, 0.004, 0, -0.1, 0.01, 0.058, 0.061);
      d = smin(d, cap(x, y, z, 0, -0.1, 0.01, 0, -0.29, 0.008, 0.061, 0.036), 0.04);
    }
    const id0 = T.id, s = SHOE[shoeStyle](x / SS, (y + GND) / SS, z / SS) * SS;
    if (s < d) d = s; else T.id = id0;
    return d;
  }

  const bigBack = sp.back === 'cubo' ? 0.48 : sp.back ? 0.33 : 0.24;
  const wide = coatLike ? 0.32 : xxl ? 0.3 : 0.27;
  const sx = sp.cap && hoodUp ? 0.24 : hoodUp ? 0.21 : 0.19;
  const parts = [
    ['head', head, paintHead, [-sx, hoodUp ? -0.16 : hs === 'lunghi' ? -0.16 : hs === 'codaLunga' ? -0.25 : -0.07, sp.cap && hoodUp ? -0.32 : -0.27], [beret ? 0.25 : sx, sp.cap && hoodUp ? 0.4 : 0.37, hs === 'codaLunga' ? 0.3 : 0.28], 0.0048],
    ['torso', torso, paintTorso, [-max(wide, 0.23), -0.46, -0.25], [max(wide, 0.23), 0.78, bigBack], 0.0068],
    ['armU', armU, (x, y, z, a, b, c, id) => paintArm(x, y, z, a, b, c, id, 'U'), xxl ? [-0.12, -0.32, -0.12] : [-0.11, -0.32, -0.11], xxl ? [0.12, 0.12, 0.12] : [0.11, 0.11, 0.11], 0.0062],
    ['armF', armF, paintArm, [-0.11, -0.45, sp.chip ? -0.16 : -0.12], [0.11, 0.08, 0.11], 0.0052],
    ['shin', shin, (x, y, z, a, b, c, id) => paintLeg(x, y, z, a, b, c, id, 'shin'), [legs === 'jogger' ? -0.1 : -0.085, -0.44, -0.28], [legs === 'jogger' ? 0.1 : 0.085, 0.09, 0.11], 0.0047],
  ];
  if (sp.handR === 'patatine') parts.push(['armFR', armFchips, paintArm, [-0.11, -0.62, -0.13], [0.11, 0.08, 0.13], 0.0052]);
  if (sp.handR === 'cassa') parts.push(['armFR', armFspk, paintArm, [-0.1, -0.52, -0.16], [0.1, 0.08, 0.16], 0.0052]);
  if (sp.handR === 'valigetta') parts.push(['armFR', armFcase, paintArm, [-0.1, -0.64, -0.2], [0.1, 0.08, 0.2], 0.0052]);
  if (sp.handR === 'pugno') parts.push(['armFR', armFfist, paintArm, [-0.1, -0.45, -0.12], [0.1, 0.08, 0.12], 0.0052]);
  if (sp.handR === 'telefono') parts.push(['armFR', armFphone, paintArm, [-0.1, -0.5, -0.22], [0.1, 0.08, 0.12], 0.0052]);
  if (sp.handL === 'borsa') parts.push(['armFLsrc', armFbag, paintArm, [-0.11, -0.45, -0.12], [0.11, 0.08, 0.36], 0.0052]);
  // pesi della "pelle" del busto: le cosce seguono il loro osso, l'orlo dei vestiti sfuma verso le gambe
  const [y0, y1, cc] = coatLike ? [0.1, -0.3, 0.09] : top === 'giacca' ? [0.06, -0.1, 0.05] : xxl ? [0.05, -0.14, 0.08] : [0.04, -0.06, 0.05];
  parts.skin = (x, y, z) => {
    const dr = thighBase(x - HX, y, z), dl = thighBase(-(x + HX), y, z), onLeg = min(dr, dl) < 0.005 && y < 0.0;
    const t = max(sstep(y0, y1, y), onLeg ? sstep(0.0, -0.06, y) : 0);
    const side = onLeg && y < -0.03 ? (x > 0 ? 1 : 0) : sstep(-cc, cc, x);
    return [1 - t, t * (1 - side), t * side];
  };
  return parts;
}
