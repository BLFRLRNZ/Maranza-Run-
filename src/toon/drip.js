// Drip Store: capi e accessori per i protagonisti. Ogni capo cambia una parte della scheda del personaggio
// (chars.js); un personaggio vestito ha un nome come "rider~cap-nero~tuta-gialla" e si costruisce come gli
// altri, rifacendo solo le parti che i capi toccano (parts). Niente three.js: gira anche nei worker.
import { CHARS } from './chars.js';

export const DRIP_CATS = [
  { key: 'cap', name: 'Cappellini', icon: '🧢' },
  { key: 'glasses', name: 'Occhiali', icon: '🕶️' },
  { key: 'chain', name: 'Catene', icon: '📿' },
  { key: 'bag', name: 'Borselli', icon: '👝' },
  { key: 'tuta', name: 'Tute', icon: '👕' },
  { key: 'shoe', name: 'Scarpe', icon: '👟' },
];

const ARMS_LEGS = ['torso', 'armU', 'armF', 'armFR', 'armFLsrc', 'shin'];
const cap = (color, back, under = '#16151b') => ({ cap: { color, under, back } });
// tuta da strada: giacca col collo alto e pantaloni uguali, con le due righe
const tuta = (c, s) => ({ top: 'tuta', tuta: c, stripe: s, stripes: 'due', collar: 'alto', legs: 'tuta', pants: c, zip: undefined, band: undefined });
const wave = (upper, wv, mid, air, sole) => ({ shoe: { style: 'tn', upper, wave: wv, mid, air, sole, lace: upper } });

// color: colore del riquadro nel negozio
export const DRIP = [
  { id: 'cap-nero', cat: 'cap', name: 'Cappellino nero', price: 100, color: '#1c1c20', parts: ['head'], set: cap('#1c1c20', false, '#2c2c30') },
  { id: 'cap-bianco', cat: 'cap', name: 'Cappellino bianco girato', price: 300, color: '#f3f3f1', parts: ['head'], set: cap('#f3f3f1', true, '#2b2b2b') },
  { id: 'cap-rosso', cat: 'cap', name: 'Cappellino rosso', price: 300, color: '#d3202f', parts: ['head'], set: cap('#d3202f', false, '#26302b') },
  { id: 'cap-giallo', cat: 'cap', name: 'Cappellino giallo', price: 450, color: '#ffd84a', parts: ['head'], set: cap('#ffd84a', false) },
  { id: 'cap-rosa', cat: 'cap', name: 'Cappellino rosa girato', price: 450, color: '#ff4fa0', parts: ['head'], set: cap('#ff4fa0', true) },
  // gli occhiali sono pezzi a parte (toon.js): non c'è niente da ricostruire
  { id: 'occhiali-sole', cat: 'glasses', name: 'Occhiali da sole', price: 300, color: '#2a2a30', parts: [], set: { glasses: 'sole' } },
  { id: 'occhiali-tondi', cat: 'glasses', name: 'Occhiali tondi', price: 100, color: '#c9a45c', parts: [], set: { glasses: 'tonde' } },
  { id: 'occhiali-diva', cat: 'glasses', name: 'Occhiali da diva', price: 800, color: '#ff4fa0', parts: [], set: { glasses: 'diva' } },
  { id: 'catena-oro', cat: 'chain', name: "Catena d'oro", price: 1500, color: '#f2bf3c', parts: ['torso'], set: { chain: 'oro' } },
  { id: 'catena-argento', cat: 'chain', name: "Catena d'argento", price: 450, color: '#d6dbe2', parts: ['torso'], set: { chain: 'argento' } },
  { id: 'borsello', cat: 'bag', name: 'Borsello a tracolla', price: 400, color: '#1a1a1d', parts: ['torso'], set: { bag: 'borsello' } },
  { id: 'marsupio', cat: 'bag', name: 'Marsupio', price: 350, color: '#2b2d33', parts: ['torso'], set: { bag: 'marsupio' } },
  { id: 'tuta-nera', cat: 'tuta', name: 'Tuta nera', price: 800, color: '#1f2026', parts: ARMS_LEGS, set: tuta('#1f2026', '#f2f2f2') },
  { id: 'tuta-bianca', cat: 'tuta', name: 'Tuta bianca', price: 800, color: '#ececec', parts: ARMS_LEGS, set: tuta('#ececec', '#17171a') },
  { id: 'tuta-rossa', cat: 'tuta', name: 'Tuta rossa', price: 900, color: '#b3202c', parts: ARMS_LEGS, set: tuta('#b3202c', '#f2f2f2') },
  { id: 'tuta-gialla', cat: 'tuta', name: 'Tuta gialla', price: 2500, color: '#ffd23f', parts: ARMS_LEGS, set: tuta('#ffd23f', '#16151b') },
  { id: 'tuta-rosa', cat: 'tuta', name: 'Tuta rosa', price: 2500, color: '#ff4fa0', parts: ARMS_LEGS, set: tuta('#ff4fa0', '#16151b') },
  { id: 'onde-bianche', cat: 'shoe', name: 'Sneakers a onde bianche', price: 700, color: '#f5f5f5', parts: ['shin'], set: wave('#f5f5f5', '#1c1e25', '#ffffff', '#86ccff', '#2b2c31') },
  { id: 'onde-nere', cat: 'shoe', name: 'Sneakers a onde nere', price: 700, color: '#202127', parts: ['shin'], set: wave('#202127', '#f2f2f2', '#f4f4f4', '#b98cff', '#17171b') },
  { id: 'onde-gialle', cat: 'shoe', name: 'Sneakers a onde gialle', price: 1800, color: '#ffd84a', parts: ['shin'], set: wave('#f7f7f7', '#16151b', '#ffd84a', '#ff9ccc', '#16151b') },
  { id: 'runner-rosse', cat: 'shoe', name: 'Runner rosse', price: 600, color: '#e2482d', parts: ['shin'], set: { shoe: { style: 'runner', upper: '#e2482d', wave: '#f3f3f3', mid: '#f3f3f3', air: '#f3f3f3', sole: '#262626', lace: '#f3f3f3' } } },
];
export const dripItem = (id) => BY.get(id);
const BY = new Map(DRIP.map((d) => [d.id, d]));
const BASE = new Map(CHARS.map((c) => [c.id, c]));
const DEFS = new Map();

// scheda del personaggio: quella di base o, per uno vestito, quella di base con sopra i capi
export function charDef(id) {
  let d = DEFS.get(id) || BASE.get(id);
  if (d) return d;
  const [base, ...items] = String(id).split('~');
  const b = BASE.get(base);
  if (!b) return null;
  d = { ...b, id };
  for (const it of items) { const x = BY.get(it); if (x) Object.assign(d, x.set); }
  DEFS.set(id, d);
  return d;
}
// nome del personaggio vestito: i capi in un ordine fisso, così lo stesso vestito ha sempre lo stesso nome
export function dripId(base, wear) {
  const ids = DRIP_CATS.map((c) => wear && wear[c.key]).filter((x) => x && BY.has(x));
  return ids.length ? base + '~' + ids.join('~') : base;
}
// le parti da rifare per un personaggio vestito (le altre sono quelle del personaggio di base)
export function dripParts(id) {
  const [base, ...items] = String(id).split('~'), b = BASE.get(base), out = new Set();
  for (const it of items) {
    const x = BY.get(it);
    if (!x) continue;
    for (const p of x.parts) out.add(p);
    // col cappuccio tirato su (il Fattone) il cappuccio è nella testa: se cambia la felpa, si rifà anche lei
    if (b && b.hoodUp && x.set.top) out.add('head');
  }
  return out;
}
