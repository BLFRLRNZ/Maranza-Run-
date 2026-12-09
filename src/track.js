import * as THREE from 'three';
import { HW, D, FOOT, CURB, FWD, yawOf, turnDir, AHEAD, LANE_W, SPEED_START, SPEED_MAX, ACCEL, STAIR_RUN, STAIR_HALL } from './config.js';
import { ZONES, ZONE_ORDER, METRO_Y, STATIONS } from './zones.js';
import { Buckets, sidewalks, strip, cutRanges, cableLamps, lampione, tramRails, bufferStop, stopSign, fillSide, canalSide, tunnel, metroDecor, metroPortal, metroBack, stairsDown, stairsUp, junctionEnd, tree, bench, sideFrame, NAVIGLI_SIGNS } from './city.js';
import { duomo, castello, galleria, boscoVerticale, unicredit, hadid, startPiazza } from './landmarks.js';
import { makeRow, updateObstacle, mkPiccioni, tramFromTunnel, LX } from './obstacles.js';
import { makePowerMesh } from './pickups.js';
import { MAT, shadowize } from './materials.js';
import { SIGN } from './textures.js';
import { M, PRIM } from './geo.js';
import { rand, randInt, pick, chance, clamp, weighted } from './util.js';

// Percorso infinito fatto di tratti dritti uniti da incroci
export class Track {
  constructor(scene, coins) {
    this.scene = scene;
    this.coins = coins;
    this.segs = [];
    this.pending = [];
    this.flags = new Map();
  }
  reset() {
    for (const s of [...this.segs]) this.disposeSeg(s);
    this.segs = []; this.pending = []; this.id = 0; this.flags.clear(); this.loops = 0;
    this.nextPowerAt = rand(260, 340);
    const root = this.create(null, null);
    this.build(root);
    this.current = root;
    return root;
  }
  zoneFlags(seg) { let f = this.flags.get(seg.zoneKey); if (!f) { f = {}; this.flags.set(seg.zoneKey, f); } return f; }

  boxFor(seg, len) {
    const s0 = seg.parent ? HW + D : -82, s1 = len + HW + D, x = seg.parent ? FOOT : 32;
    const f = FWD[seg.dir], r = FWD[(seg.dir + 1) & 3];
    const pts = [[s0, -x], [s0, x], [s1, -x], [s1, x]].map(([s, xx]) => [seg.ox + f[0] * s + r[0] * xx, seg.oz + f[1] * s + r[1] * xx]);
    const e = 0.1;
    return { x0: Math.min(...pts.map((p) => p[0])) + e, x1: Math.max(...pts.map((p) => p[0])) - e, z0: Math.min(...pts.map((p) => p[1])) + e, z1: Math.max(...pts.map((p) => p[1])) - e };
  }
  overlaps(box, ignore) {
    for (const o of this.segs) {
      if (o === ignore || o.disposed || !o.box) continue;
      const b = o.box;
      if (box.x0 < b.x1 && box.x1 > b.x0 && box.z0 < b.z1 && box.z1 > b.z0) return true;
    }
    return false;
  }
  create(parent, turn) {
    const seg = { id: ++this.id, parent, turn, children: {}, coins: [], obs: [], powerups: [], owned: [], built: false, chosen: null, disposed: false, kids: false };
    if (!parent) { seg.dir = 0; seg.ox = 0; seg.oz = 0; seg.genStart = 0; }
    else {
      seg.dir = turnDir(parent.dir, turn);
      const f = FWD[parent.dir];
      seg.ox = parent.ox + f[0] * parent.len; seg.oz = parent.oz + f[1] * parent.len;
      seg.genStart = parent.genStart + parent.len;
    }
    if (!parent) { seg.zone = 'centro'; seg.zoneCount = 1; seg.zoneLen = randInt(5, 6); seg.zoneKey = 'z' + seg.id; seg.zoneStart = true; }
    else if (parent.zoneCount >= parent.zoneLen) {
      const i = ZONE_ORDER.indexOf(parent.zone);
      seg.zone = ZONE_ORDER[(i + 1) % ZONE_ORDER.length];
      if (seg.zone === 'centro') this.loops++;
      seg.zoneCount = 1; seg.zoneLen = randInt(...ZONES[seg.zone].segs); seg.zoneKey = 'z' + seg.id; seg.zoneStart = true;
    } else { seg.zone = parent.zone; seg.zoneCount = parent.zoneCount + 1; seg.zoneLen = parent.zoneLen; seg.zoneKey = parent.zoneKey; }
    const Z = ZONES[seg.zone];
    const fl = this.zoneFlags(seg);
    // la metro è sotto la strada; ogni tratto di metro è una fermata della M2
    seg.baseY = seg.zone === 'metro' ? METRO_Y : 0;
    seg.station = seg.zone === 'metro' ? STATIONS[Math.min(STATIONS.length - 1, seg.zoneCount - 1)] : null;
    seg.variant = Z.side;
    // in centro la Galleria c'è sempre, a metà zona
    // (anche tutte e due le strade di un incrocio a T: una sola delle due verrà percorsa)
    if (seg.zone === 'centro' && parent && seg.zoneCount === 3) seg.variant = 'galleria';
    seg.canal = chance(0.5) ? 1 : -1;
    seg.sStart = parent ? HW : -66;
    let want;
    if (!parent) want = 170;
    else if (seg.variant === 'galleria') want = 96;
    else if (seg.variant === 'tunnel') want = rand(80, 110);
    else want = rand(85, 140);
    if (parent && seg.variant !== 'galleria') want += clamp(seg.genStart / 110, 0, 35);
    seg.len = want;
    if (parent) {
      for (const L of [want, want * 0.8, 75]) { seg.len = L; if (!this.overlaps(this.boxFor(seg, L), parent)) break; }
    }
    seg.box = this.boxFor(seg, seg.len);
    seg.diff = clamp((seg.genStart - 120) / 3300, 0, 1);
    seg.type = this.decideJunction(seg);
    // l'ultima via prima della metro finisce dritta con le scale che scendono; l'ultima fermata con quelle che salgono.
    // Se dritto non c'è spazio, la zona dura una via in più e ci si riprova.
    seg.stairs = null;
    if (parent && seg.zoneCount >= seg.zoneLen) {
      const nextZone = ZONE_ORDER[(ZONE_ORDER.indexOf(seg.zone) + 1) % ZONE_ORDER.length];
      if (nextZone === 'metro' || seg.zone === 'metro') {
        if (this.straightOk(seg)) { seg.type = 'S'; seg.stairs = seg.zone === 'metro' ? 'up' : 'down'; }
        else seg.zoneLen++;
      }
    }
    // nebbia: al massimo una volta per zona e mai in metro (quando arriva dura un bel po', vedi main.js)
    seg.fog = !!parent && seg.variant !== 'tunnel' && seg.genStart > 700 && !fl.fog && chance(0.09);
    if (seg.fog) fl.fog = true;
    this.segs.push(seg);
    return seg;
  }
  straightOk(seg) {
    const f = FWD[seg.dir], ex = seg.ox + f[0] * seg.len, ez = seg.oz + f[1] * seg.len;
    return !this.overlaps(this.boxFor({ parent: seg, dir: seg.dir, ox: ex, oz: ez }, 90), seg);
  }
  decideJunction(seg) {
    const f = FWD[seg.dir];
    const ex = seg.ox + f[0] * seg.len, ez = seg.oz + f[1] * seg.len;
    const ok = {};
    for (const t of ['L', 'R']) {
      const fake = { parent: seg, dir: turnDir(seg.dir, t), ox: ex, oz: ez };
      ok[t] = !this.overlaps(this.boxFor(fake, 80), seg);
    }
    if (ok.L && ok.R) return weighted([['T', seg.parent ? 0.32 : 0.0], ['L', 0.34], ['R', 0.34]]);
    if (ok.L) return 'L';
    if (ok.R) return 'R';
    return pick(['L', 'R']);
  }
  makeChildren(seg) {
    if (seg.kids) return;
    seg.kids = true;
    const ts = seg.type === 'T' ? ['L', 'R'] : [seg.type];
    for (const t of ts) seg.children[t] = this.create(seg, t);
  }
  next(seg) {
    if (seg.type === 'T') return seg.chosen ? seg.children[seg.chosen] : null;
    return seg.children[seg.type] || null;
  }
  // tiene pronto il percorso davanti al giocatore (al massimo `budget` tratti costruiti per chiamata)
  ensure(pseg, ps, budget = 1) {
    let seg = pseg, dist = seg.len - ps, work = 0;
    for (let guard = 0; guard < 12; guard++) {
      if (!seg.built) { if (work >= budget) return; this.build(seg); work++; }
      if (dist > AHEAD) return;
      this.makeChildren(seg);
      const nx = this.next(seg);
      if (!nx) {
        for (const k of Object.values(seg.children)) if (!k.built) { if (work >= budget) return; this.build(k); work++; }
        return;
      }
      seg = nx; dist += seg.len;
    }
  }
  choose(seg, t) {
    seg.chosen = t;
    const c = seg.children[t];
    const later = performance.now() + 1600;
    for (const o of this.segs) {
      if (o.disposed || o === seg || this.isDesc(o, c)) continue;
      if (!this.pending.some((p) => p.seg === o)) this.pending.push({ seg: o, at: later });
    }
  }
  isDesc(o, anc) { let p = o; while (p) { if (p === anc) return true; p = p.parent; } return false; }
  update(dt, t, pl, events) {
    const now = performance.now();
    if (this.pending.length) {
      this.pending = this.pending.filter((p) => { if (p.seg.disposed) return false; if (now >= p.at && p.seg !== pl.seg) { this.disposeSeg(p.seg); return false; } return true; });
    }
    const pv = pl.speed * (pl.turbo > 0 ? 1.5 : 1);
    for (const seg of this.segs) {
      if (!seg.built || seg.disposed) continue;
      const same = seg === pl.seg;
      if (!same && seg !== pl.seg.parent && seg.parent !== pl.seg && (!seg.parent || seg.parent.parent !== pl.seg)) continue;
      // distanza lungo il percorso dal giocatore all'inizio (s = 0) di questo tratto; null se è alle spalle
      const ahead = same ? -pl.s : seg.parent === pl.seg ? pl.seg.len - pl.s : seg.parent && seg.parent.parent === pl.seg ? pl.seg.len - pl.s + seg.parent.len : null;
      const ctx = { sameSeg: same, ps: pl.s, px: pl.x, events, ahead, v: pv, len: seg.len };
      for (const ob of seg.obs) updateObstacle(ob, dt, t, ctx);
      if (seg.decor) updateObstacle(seg.decor, dt, t, { sameSeg: false, ps: pl.s, px: pl.x, events: [] });
      for (const p of seg.powerups) if (!p.taken) { const it = p.mesh.userData.item; it.rotation.y += dt * 2.2; p.mesh.position.y = 1.05 + Math.sin(t * 3 + p.s) * 0.12; }
    }
  }
  disposeSeg(seg) {
    if (seg.disposed) return;
    seg.disposed = true;
    if (seg.group) { this.scene.remove(seg.group); }
    for (const g of seg.owned) g.dispose();
    for (const p of seg.powerups) p.mesh.traverse((o) => { if (o.isSprite) o.material.dispose(); });
    this.coins.releaseSeg(seg);
    const i = this.segs.indexOf(seg); if (i >= 0) this.segs.splice(i, 1);
  }

  // ---------- costruzione di un tratto ----------
  build(seg) {
    seg.built = true;
    const Z = ZONES[seg.zone];
    const fl = this.zoneFlags(seg);
    this.makeChildren(seg);
    const B = new Buckets();
    const g = new THREE.Group();
    g.position.set(seg.ox, seg.baseY, seg.oz); g.rotation.y = yawOf(seg.dir);
    g.updateMatrix(); g.matrixAutoUpdate = false;
    seg.group = g;
    const L = seg.len, sA = seg.sStart;
    const tun = seg.variant === 'tunnel';
    const gal = seg.variant === 'galleria';
    // monumento in fondo alla via (deciso prima degli ostacoli: senza galleria del tram i tram restano fermi)
    let lm = null;
    if (seg.zone === 'centro' && !tun && seg.parent) {
      if (!fl.castello && seg.zoneCount >= 2 && chance(0.5)) { fl.castello = true; lm = castello; }
      else if (this.loops > 0 && !fl.duomo && chance(0.35)) { fl.duomo = true; lm = duomo; }
    }
    seg.rails = seg.zone === 'centro' && !gal && !tun;
    seg.tramEnd = seg.rails && !lm;
    const holes = [];
    this.genRows(seg, holes);
    const ptun = seg.parent && seg.parent.variant === 'tunnel';
    // si arriva in metro dalle scale / si esce dalla metro: il tratto comincia subito, senza incrocio
    const arrive = tun && !!seg.parent && seg.parent.stairs === 'down';
    const fromMetro = !tun && !!seg.parent && seg.parent.stairs === 'up';
    const down = seg.stairs === 'down', up = seg.stairs === 'up';
    const sideS = !seg.parent ? -12 : fromMetro ? -HW - 12 : ptun ? HW : HW + D;
    // con le scale in fondo: marciapiedi e arredi finiscono prima, i palazzi ai lati arrivano fino in fondo
    const sideE = down ? L - STAIR_RUN - 0.6 : L - HW;
    const bldE = down ? L + HW : sideE;
    if (down) holes.push({ s0: L - STAIR_RUN, s1: L + HW + 1 });
    // pavimento
    const gm = MAT[Z.ground];
    const gb = B.get(gm);
    if (tun) {
      const tS = arrive ? -HW : ptun ? HW : HW + D;
      for (const [a, c] of cutRanges(arrive ? -HW : sA, up ? L + HW : L + HW, holes)) strip(gb, -HW, HW, a, c, 0, 2);
      if (arrive) metroBack(B, -HW);
      else if (!ptun && seg.parent) metroPortal(B, tS);
      const stairA = L - STAIR_RUN;
      tunnel(B, tS, up ? stairA - STAIR_HALL : sideE, tS, up ? stairA - STAIR_HALL : L + HW);
      // all'ultima fermata niente cartelli appesi vicino all'atrio: davanti alle scale si vede USCITA
      metroDecor(B, tS, up ? stairA - 2 : sideE, seg.station, up ? stairA - STAIR_HALL - 24 : sideE - 6);
      if (up) stairsUp(B, L);
    } else if (gal) {
      const pv = B.get(MAT.pave);
      for (const [a, c] of cutRanges(sA, sideS, holes)) strip(pv, -CURB, CURB, a, c);
      sidewalks(B, sA, sideS, holes);
      strip(B.get(MAT.mosaic), -HW, HW, sideS, sideE, 0, 4);
      strip(pv, -HW, HW, L - HW, L + HW);
      galleria(B, sideS, sideE);
    } else {
      const startS = !seg.parent ? -12 : fromMetro ? -HW - 12 : sA;
      for (const [a, c] of cutRanges(startS, down ? L - STAIR_RUN : sideE, holes)) strip(gb, -CURB, CURB, a, c);
      if (!down) strip(gb, -HW, HW, L - HW, L + HW);
      const canalMask = seg.variant === 'canal' ? (seg.canal > 0 ? [true, true] : [true, true]) : [true, true];
      sidewalks(B, startS, down ? L - STAIR_RUN : sideE, holes, canalMask);
    }
    // lati
    if (seg.variant === 'buildings') {
      if (seg.zone === 'moderno') this.modernSides(B, seg, Z, fl, sideS, bldE);
      else { fillSide(B, 1, sideS, bldE, Z); fillSide(B, -1, sideS, bldE, Z); }
    } else if (seg.variant === 'canal') {
      // con le scale in fondo il canale finisce contro un isolato
      canalSide(B, seg.canal, sideS, sideE, Z);
      if (down) fillSide(B, seg.canal, sideE, bldE, Z, { signSet: NAVIGLI_SIGNS });
      fillSide(B, -seg.canal, sideS, bldE, Z, { signSet: NAVIGLI_SIGNS });
    }
    // incrocio (con le gallerie del tram: in fondo alla via e, se la via dopo la curva ha le rotaie, nel palazzo di fianco)
    const kid = seg.type !== 'T' ? seg.children[seg.type] : null;
    const kidRails = !!kid && kid.zone === 'centro' && kid.variant === 'buildings';
    junctionEnd(B, seg, Z, lm, { end: seg.tramEnd, side: kidRails });
    if (down) stairsDown(B, L, STATIONS[0]);
    // arredo (lasciando libero il marciapiede intorno alle edicole degli agguati)
    const pr = B.get(MAT.prop);
    const clears = seg.obs.filter((o) => o.clear).map((o) => o.clear);
    const freeAt = (side, s) => !clears.some((c) => c.side === side && s > c.s0 - 1 && s < c.s1 + 1);
    if (seg.zone === 'centro' && !gal) {
      cableLamps(B, seg.parent ? sideS : 14, sideE, 24, true);
      // le rotaie arrivano dalla galleria nel palazzo all'incrocio (o dal capolinea in piazza)
      // e finiscono nella galleria in fondo alla via (o a un capolinea davanti al monumento)
      tramRails(B, seg.parent ? -HW : -12, seg.tramEnd ? L + HW : L - HW - 0.6, holes);
      if (!seg.parent) { bufferStop(B, -12, 1); stopSign(B, -(CURB + 0.4), -10.5, SIGN.CAPOLINEA); }
      if (!seg.tramEnd) { bufferStop(B, L - HW - 0.6, -1); stopSign(B, CURB + 0.4, L - HW - 2.5, SIGN.CAPOLINEA); }
      for (let s = sideS + 6; s < sideE - 6; s += rand(14, 26)) for (const side of [-1, 1]) if (chance(0.4) && freeAt(side, s)) {
        pr.color('#d3cfc6'); pr.add(PRIM.cyl, M(side * (CURB + 0.45), 0.4, -s, 0, 0, 0, 0.36, 0.5, 0.36)); pr.add(PRIM.hemi, M(side * (CURB + 0.45), 0.65, -s, 0, 0, 0, 0.36, 0.3, 0.36));
      }
    } else if (seg.zone === 'navigli') {
      // lampioni in ghisa dal lato dei palazzi (quelli dell'alzaia li mette canalSide, tra gli alberi)
      for (let s = sideS + 12; s < sideE - 5; s += 22) {
        const side = -seg.canal;
        if (freeAt(side, s)) lampione(B, side * (CURB + 0.5), s);
      }
    } else if (seg.zone === 'moderno') {
      for (let s = sideS + 7; s < sideE - 5; s += rand(13, 18)) for (const side of [-1, 1]) {
        if (!freeAt(side, s)) continue;
        pr.color('#cfd2d4'); pr.add(PRIM.box, M(side * (CURB + 0.75), 0.35, -s, 0, 0, 0, 1.1, 0.7, 1.1));
        tree(pr, side * (CURB + 0.75), s, rand(4.5, 6), 0.75);
      }
      const gl = B.get(MAT.glow);
      for (let s = sideS + 12; s < sideE - 4; s += 22) for (const side of [-1, 1]) {
        if (!freeAt(side, s)) continue;
        pr.color('#3a3f44'); pr.add(PRIM.cylLo, M(side * (CURB + 0.2), 3, -s, 0, 0, 0, 0.06, 6, 0.06));
        gl.color('#f4f8ff'); gl.add(PRIM.box, M(side * (CURB - 0.15), 6, -s, 0, 0, 0, 0.8, 0.08, 0.25)); B.halo(side * (CURB - 0.15), 5.9, -s, 2.6, '#eef4ff');
      }
    }
    if (!seg.parent) {
      startPiazza(B);
      const pg = mkPiccioni(-11, [-1, 0, 1]);
      seg.decor = pg; g.add(pg.mesh);
    }
    for (const ob of seg.obs) g.add(ob.mesh);
    for (const p of seg.powerups) g.add(p.mesh);
    B.flush(g, seg.owned);
    shadowize(g);
    this.scene.add(g);
  }
  modernSides(B, seg, Z, fl, s0, s1) {
    const L = [];
    if (!fl.bosco) L.push(['bosco', 36, boscoVerticale]);
    if (!fl.unicredit) L.push(['unicredit', 28, unicredit]);
    if (!fl.hadid) L.push(['hadid', 20, hadid]);
    const side = chance(0.5) ? 1 : -1;
    let placed = null;
    if (L.length && chance(0.75)) {
      const [key, w, fn] = pick(L);
      if (s1 - s0 > w + 16) {
        const a = rand(s0 + 6, s1 - w - 6);
        fl[key] = true;
        placed = { a, w };
        fillSide(B, side, s0, a, Z);
        const { F } = sideFrame(side, a, a + w);
        fn(B, F);
        fillSide(B, side, a + w, s1, Z);
      }
    }
    if (!placed) fillSide(B, side, s0, s1, Z);
    fillSide(B, -side, s0, s1, Z);
  }
  genRows(seg, holes) {
    const L = seg.len;
    const zone = seg.variant === 'galleria' ? 'galleria' : seg.zone;
    // in fondo alle scale si riappare mentre lo schermo torna visibile: i primi ostacoli un po' più in là
    let s = !seg.parent ? 62 : seg.parent.stairs ? 42 + rand(0, 6) : HW + D + 6 + rand(0, 6);
    const endS = L - HW - 16;
    let prevCenter = -999;
    const rows = [];
    while (s < endS) {
      const est = seg.genStart + s;
      const v = Math.min(SPEED_MAX, Math.sqrt(SPEED_START * SPEED_START + 2 * ACCEL * est));
      // un tram in movimento esce dalla galleria in fondo: solo verso la fine della via, e dopo di lui la via resta libera
      let row = makeRow(zone, s, seg.diff, prevCenter, { tramMove: !!seg.tramEnd && s >= endS - 62, buildSide: seg.variant === 'canal' ? -seg.canal : 0 });
      if (s + row.len > endS) break;
      rows.push({ s, row });
      for (const o of row.obs) seg.obs.push(o);
      const mt = row.tram && row.obs[0].moving ? row.obs[0] : null;
      if (mt) { tramFromTunnel(mt, L + HW + 0.4); break; }
      if (row.hole) holes.push(row.hole);
      if (row.center) prevCenter = s + row.len;
      const gap = Math.max(v * 0.9, 30 - seg.diff * 12) + rand(0, 9) + (row.tram ? 6 : 0);
      row.gap = gap;
      s += row.len + gap;
    }
    // monete e bonus tra una riga e l'altra
    for (let i = 0; i < rows.length; i++) {
      const { s: rs, row } = rows[i];
      const nxt = rows[i + 1];
      const a = rs + row.len + 2.5, b = nxt ? nxt.s - 3 : Math.min(endS + 6, L - HW - 6);
      if (row.arcLane !== undefined) {
        const mid = row.arcMid ?? rs + row.len / 2;
        for (let k = -3; k <= 3; k++) this.coins.add(seg, mid + k * 1.55, LX(row.arcLane), 0.9 + 1.3 * (1 - (k / 3.6) ** 2));
      }
      if (b - a < 6) continue;
      const lanes = nxt && nxt.row.free.length ? nxt.row.free : [-1, 0, 1];
      const lane = pick(lanes);
      if (seg.genStart + a > this.nextPowerAt && b - a > 10) {
        this.nextPowerAt = seg.genStart + a + rand(330, 460);
        const type = weighted([['turbo', 0.36], ['scudo', 0.3], ['magnete', 0.34]]);
        const sp = (a + b) / 2;
        const mesh = makePowerMesh(type);
        mesh.position.set(LX(lane), 1.05, -sp);
        seg.powerups.push({ type, s: sp, x: LX(lane), mesh, taken: false });
        continue;
      }
      if (chance(0.82)) {
        const n = Math.min(10, Math.floor((b - a) / 2.2));
        for (let k = 0; k < n; k++) this.coins.add(seg, a + k * 2.2, LX(lane), 0.9);
      }
    }
    if (!seg.parent) {
      for (let k = 0; k < 8; k++) this.coins.add(seg, 20 + k * 2.4, 0, 0.9);
      for (let k = 0; k < 6; k++) this.coins.add(seg, 44 + k * 2.4, LX(k < 3 ? 0 : 1), 0.9);
    }
  }
}
