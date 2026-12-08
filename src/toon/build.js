import { CHARS, charParts } from './chars.js';
import { meshSDF } from './sdf.js';

// Passo della griglia nel gioco rispetto alla vetrina dei personaggi: più è grande, meno triangoli.
// Livello 0 (da vicino: scenetta, negozio, rissa) circa 60.000 triangoli a personaggio;
// livello 1 (da lontano: in corsa, nel menu) un quarto, con la griglia larga il doppio.
const RES = { head: 1.8, torso: 2.4, armU: 2.4, armF: 2.4, armFR: 2.4, armFLsrc: 2.4, shin: 2.2 };

const PARTS = new Map();
function partsOf(id) {
  let p = PARTS.get(id);
  if (!p) {
    const sp = CHARS.find((c) => c.id === id);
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
  const k = level ? 2 * (RES[name] || 2.4) : (sp.res && sp.res[name]) || RES[name] || 2.4;
  const m = meshSDF(F, P, lo, hi, h * k);
  if (name === 'torso') {
    const n = m.P.length / 3, W = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const w = parts.skin(m.P[3 * i], m.P[3 * i + 1], m.P[3 * i + 2]);
      W[3 * i] = w[0]; W[3 * i + 1] = w[1]; W[3 * i + 2] = w[2];
    }
    m.W = W;
  }
  return m;
}
