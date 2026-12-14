import { charParts } from './chars.js';
import { charDef } from './drip.js';
import { meshSDF, macroNormals } from './sdf.js';

// Passo della griglia nel gioco rispetto alla vetrina dei personaggi: più è grande, meno triangoli.
// Livello 0 (vicino e in corsa) circa 85.000 triangoli a personaggio; livello 1 solo per chi è
// lontano (oltre 14 metri), con la griglia un po' più larga: a quella distanza non si vede.
const RES = { head: 1.5, torso: 2.0, armU: 2.0, armF: 2.0, armFR: 2.0, armFLsrc: 2.0, shin: 1.8 }, FAR = 1.45;
// Livello 2, il primo piano del protagonista (negozio, scenetta): griglia più fitta, costruita solo per lui.
const HI = { head: 1.0, torso: 1.3, armU: 1.3, armF: 1.3, armFR: 1.3, armFLsrc: 1.3, shin: 1.2 };

const PARTS = new Map();
function partsOf(id) {
  let p = PARTS.get(id);
  if (!p) {
    const sp = charDef(id);
    if (!sp) throw new Error('Personaggio sconosciuto: ' + id);
    p = charParts(sp); p.sp = sp;
    PARTS.set(id, p);
  }
  return p;
}
export const partNames = (id) => partsOf(id).map((p) => p[0]);

// Una parte del personaggio come array grezzi (posizioni, normali, colori, indici; per il busto anche i pesi)
export function meshPart(id, name, level = 0) {
  const parts = partsOf(id), sp = parts.sp;
  const [, F, P, lo, hi, h] = parts.find((p) => p[0] === name);
  const own = (sp.res && sp.res[name]) || RES[name] || 2;
  const k = level === 1 ? FAR * (RES[name] || 2) : level === 2 ? Math.min(HI[name] || 1.3, own) : own;
  // da vicino i confini tra i colori si tagliano netti (vedi sdf.js), più precisi nel primo piano; da lontano non serve
  const m = meshSDF(F, P, lo, hi, h * k, 1, level === 1 ? 0 : level === 2 ? 4 : 3);
  // normali larghe per la luce di contorno: lisciate su un paio di centimetri, a ogni livello di dettaglio
  m.M = macroNormals(m.P, m.I, Math.max(2, Math.min(12, Math.round(4 * (own / k) ** 2))));
  // normali e colori a 16 bit (un terzo di memoria in meno, nessuna differenza a vederli)
  const n = m.P.length / 3, N = new Int16Array(n * 3), Cc = new Uint16Array(n * 3);
  for (let i = 0; i < n * 3; i++) { N[i] = Math.round(m.N[i] * 32767); Cc[i] = Math.round(Math.min(1, Math.max(0, m.C[i])) * 65535); }
  m.N = N; m.C = Cc;
  if (name === 'torso') {
    // pelle del busto: indice 0 busto, 1 coscia sinistra, 2 coscia destra (pesi a 8 bit)
    const W = new Uint8Array(n * 4);
    for (let i = 0; i < n; i++) {
      const w = parts.skin(m.P[3 * i], m.P[3 * i + 1], m.P[3 * i + 2]);
      const a = Math.round(w[0] * 255), b = Math.round(w[1] * 255);
      W[4 * i] = a; W[4 * i + 1] = b; W[4 * i + 2] = Math.max(0, 255 - a - b);
    }
    m.W = W;
  }
  return m;
}
