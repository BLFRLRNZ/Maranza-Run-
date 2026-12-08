// Costanti di gioco (unità: metri, secondi)
export const LANE_W = 2.3;          // distanza tra le corsie
export const HW = 5.4;              // metà larghezza della via (filo delle facciate)
export const CURB = 3.9;            // bordo carreggiata / inizio marciapiede
export const D = 12;                // profondità degli isolati ai lati
export const FOOT = HW + D;         // ingombro laterale di un tratto
export const SPEED_START = 12.5;
export const SPEED_MAX = 28;
export const ACCEL = 0.085;
export const GRAVITY = 32;
export const JUMP_V = 10.4;
export const SLIDE_TIME = 0.72;
export const PH = 1.72;             // altezza giocatore in piedi
export const PH_SLIDE = 0.8;        // altezza in scivolata
export const PW = 0.42;             // metà larghezza giocatore
export const PD = 0.38;             // metà profondità giocatore
export const AHEAD = 240;           // metri di percorso da tenere pronti davanti
export const CHASE_FAR = 11.5;
export const CHASE_NEAR = 2.9;
export const THREAT_TIME = 6.5;

// direzioni: 0 = nord (-z), 1 = est (+x), 2 = sud (+z), 3 = ovest (-x)
export const FWD = [[0, -1], [1, 0], [0, 1], [-1, 0]];
export const yawOf = (d) => -d * Math.PI / 2;
export const turnDir = (d, t) => (t === 'S' ? d : t === 'R' ? (d + 1) & 3 : (d + 3) & 3);
// scale della metro alla fine di un tratto: lunghe STAIR_RUN metri, scendono (o salgono) di STAIR_H
export const STAIR_RUN = 9, STAIR_H = 4.2;
// prima delle scale che salgono la metro si alza in un atrio: la telecamera dietro di te non buca il soffitto
export const STAIR_HALL = 8;
export function stairOff(seg, s) {
  if (!seg || !seg.stairs) return 0;
  const k = Math.min(1, Math.max(0, (s - (seg.len - STAIR_RUN)) / STAIR_RUN)) * STAIR_H;
  return seg.stairs === 'down' ? -k : k;
}
