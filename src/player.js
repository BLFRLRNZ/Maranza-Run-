import * as THREE from 'three';
import { LANE_W, HW, SPEED_START, SPEED_MAX, ACCEL, GRAVITY, JUMP_V, SLIDE_TIME, PH, PH_SLIDE, PW, PD, FWD, yawOf, THREAT_TIME, stairOff } from './config.js';
import { makeRig, makeShadow, poseSelfie, poseChill, poseSlide, poseStumble, poseFall, poseIdle, poseRide, poseScared, resetPose, makePhone, poseKO, landImpact, Blend, capturePose, applyPose, mixPose, POSE_LEN, scooterGeo, poseTumble, groundGap } from './characters.js';
import { knock } from './obstacles.js';
import { releaseRig } from './toon/toon.js';
import { MAT, shadowize } from './materials.js';
import { SIGN, signUV } from './textures.js';
import { GeoBuilder, M, PRIM } from './geo.js';
import { damp, lerpAngle, clamp } from './util.js';
import { CLIP, sampleClip, applyClip, bestPhase } from './mocap.js';

const _sa = new Float32Array(POSE_LEN), _sb = new Float32Array(POSE_LEN);
const _ra = new Float32Array(28), _rb = new Float32Array(28), _rc = new Float32Array(28);
// durata della dissolvenza quando si torna a correre, a seconda di dove si arriva
const TO_RUN = { air: 0.15, slide: 0.24, ride: 0.25, intro: 0.4, tumble: 0.3 };
// capitombolo quando il maranza col coltello ti ruba il monopattino
export const TUMBLE = 1.2;
const sst = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
const tumbleK = (u) => (u < 0.12 ? 0.55 - 2 * u : u < 0.6 ? 0.31 + 0.1 * ((u - 0.12) / 0.48) : 0.41 + 0.59 * ((u - 0.6) / 0.4) ** 1.5);

export class Player {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group(); scene.add(this.group);
    this.shadow = makeShadow(1.05); scene.add(this.shadow);
    this.bubble = new THREE.Mesh(new THREE.SphereGeometry(1.15, 20, 14), MAT.shield);
    this.bubble.position.y = 0.95; this.bubble.visible = false; this.group.add(this.bubble);
    this.scooter = new THREE.Mesh(scooterGeo(), MAT.prop); this.scooter.visible = false; this.group.add(this.scooter);
    this.rig = null;
    this.phoneMesh = shadowize(makePhone());
    this.anim = new Blend();
    this.phoneOn = false;
  }
  phone(on) {
    this.phoneOn = on;
    if (this.phoneMesh.parent) this.phoneMesh.parent.remove(this.phoneMesh);
    // chi ha già il telefono suo in mano (la Baddie) non ne prende un altro; il Fattone ha le patatine
    if (on && this.rig && !this.rig.spec.phoneR && !this.rig.spec.chips) { this.phoneMesh.position.y = this.rig.handDY || 0; this.rig.elL.add(this.phoneMesh); }
  }
  // posizione libera usata dalla scenetta iniziale
  stage(s, x, y, yaw) {
    this.s = s; this.x = x; this.y = y; this.yaw = yaw;
    this.computeWorld();
    this.group.position.set(this.wx, y, this.wz);
    this.group.rotation.set(0, yaw, 0);
    this.rig.root.position.y = 0; this.rig.root.visible = true;
    this.scooter.visible = false; this.bubble.visible = false;
    this.shadow.position.set(this.wx, 0.04, this.wz); this.shadow.visible = true; this.shadow.scale.setScalar(1.05);
  }
  beginRun(s) {
    this.s = s; this.x = 0; this.y = 0; this.vy = 0; this.lane = 0; this.prevLane = 0; this.yaw = 0;
    this.prevS = s; this.prevX = 0; this.dist = 0; this.clean = 0;
    this.phone(false);
    this.anim.key = 'intro';
  }
  setHero(spec) {
    // un modello chiesto prima e non ancora arrivato non serve più: la sua costruzione si ferma
    if (this.nextRig && this.nextRig !== this.rig) releaseRig(this.nextRig);
    const r = makeRig(spec, { ankles: true, prio: -2, closeUp: true });
    this.nextRig = r;
    // il nuovo modello (un altro personaggio o un capo provato nel negozio) entra quando è pronto,
    // così non sparisce mentre si costruisce; quello vecchio libera la memoria se era un vestito
    const swap = () => {
      if (this.nextRig !== r) { releaseRig(r); return; }
      this.nextRig = null;
      if (this.rig) { this.group.remove(this.rig.root); releaseRig(this.rig); }
      this.rig = r;
      this.group.add(r.root);
      this.dressRig(spec);
    };
    if (!this.rig || r.levels[0] || r.levels[1]) swap(); else r.ready.then(swap);
  }
  dressRig(spec) {
    if (this.phoneOn) this.phone(true);
    if (spec.backpack === 'cube') {
      if (!Player.logoGeo) {
        const g = new GeoBuilder();
        const uv = signUV(SIGN.SFAMO);
        g.quad([-0.15, 0.332, 0.483], [0.15, 0.332, 0.483], [0.15, 0.407, 0.483], [-0.15, 0.407, 0.483], [0, 0, 1], uv);
        Player.logoGeo = g.build();
      }
      const logo = new THREE.Mesh(Player.logoGeo, MAT.signs);
      if (this.rig.logo) logo.position.fromArray(this.rig.logo);
      this.rig.torso.add(shadowize(logo));
    }
  }
  reset(seg) {
    this.seg = seg; this.s = 0; this.x = 0; this.y = 0; this.vy = 0; this.lane = 0; this.prevLane = 0;
    this.speed = SPEED_START; this.slowT = 0; this.dist = 0;
    this.slide = 0; this.air = false; this.falling = false; this.fallGap = null; this.fallT = 0; this.fallAir = false; this.slideQueued = false; this.pendingTurn = null;
    this.yaw = yawOf(seg.dir); this.alive = true; this.dead = null; this.deadT = 0;
    this.stumbleT = 0; this.threat = 0; this.tumbleT = 0; this.threatAfter = false;
    this.turbo = 0; this.shieldT = 0; this.magnet = 0; this.grace = 0;
    this.ph = 0; this.rp = 0; this.jMirror = false; this.prevS = 0; this.prevX = 0; this.clean = 0;
    this.locked = false; this.hidden = false; this.ko = false;
    this.anim.reset(); this.jp = 0; this.airT = 0; this.jLead = 0; this.landT = 9;
    this.computeWorld();
  }
  computeWorld() {
    const f = FWD[this.seg.dir], r = FWD[(this.seg.dir + 1) & 3];
    this.wx = this.seg.ox + f[0] * this.s + r[0] * this.x;
    this.wz = this.seg.oz + f[1] * this.s + r[1] * this.x;
    // altezza del terreno nel mondo: la metro è più in basso, sulle scale si scende o si sale
    this.gy = (this.seg.baseY || 0) + stairOff(this.seg, this.s);
  }
  get sliding() { return this.slide > 0; }
  act(a, game) {
    if (!this.alive || this.locked) return;
    if (a === 'left' || a === 'right') {
      const t = a === 'left' ? 'L' : 'R';
      const seg = this.seg, toJ = seg.len - this.s;
      const can = seg.type === 'T' || seg.type === t;
      const win = Math.max(14, this.speed * 0.9);
      if (can && toJ < win && toJ > -HW + 0.8) { this.pendingTurn = t; if (toJ <= 1.0) this.doTurn(game); return; }
      const nl = clamp(this.lane + (t === 'L' ? -1 : 1), -1, 1);
      if (nl !== this.lane) { this.prevLane = this.lane; this.lane = nl; game.ev('lane'); }
    } else if (this.tumbleT > 0) {
      return;
    } else if (a === 'up') {
      if (!this.air && !this.falling) { this.vy = JUMP_V; this.air = true; this.slide = 0; this.takeoff(); game.ev('jump'); }
      // salto "in extremis": appena messo il piede nella buca si può ancora saltare, per un istante
      else if (this.falling && !this.fallAir && this.fallT < 0.12 && this.y > -0.3) {
        this.falling = false; this.fallGap = null; this.vy = JUMP_V; this.air = true; this.slide = 0; this.takeoff(); game.ev('jump');
      }
    } else if (a === 'down') {
      if (this.air) { this.vy = Math.min(this.vy, -17); this.slideQueued = true; }
      else if (!this.falling) { this.slide = SLIDE_TIME; game.ev('slide'); }
    }
  }
  // stacca la gamba che è già davanti; all'atterraggio la corsa riparte da quella
  // stacco: la clip del salto (registrata) parte specchiata o no, a seconda di quale gamba è avanti nella corsa
  takeoff() {
    this.airT = 0;
    const run = sampleClip('run', this.rp * CLIP.run.dur, _ra), J = CLIP.jump;
    const a = sampleClip('jump', J.off, _rb), b = sampleClip('jump', J.off, _rc, true);
    let da = 0, db = 0; for (let k = 6; k < 22; k++) { da += (a[k] - run[k]) ** 2; db += (b[k] - run[k]) ** 2; }
    this.jMirror = db < da;
  }
  // atterraggio: la corsa riparte dal punto del ciclo più simile alla posa con cui tocca terra
  landed() {
    this.landT = 0;
    const J = CLIP.jump, v = sampleClip('jump', J.land, _ra, this.jMirror);
    this.rp = bestPhase('run', v);
  }
  gapAt(seg, s) {
    for (const ob of seg.obs) if (ob.gap) { const b = ob.boxes[0]; if (s > b.s0 && s < b.s1) return ob; }
    return null;
  }
  update(dt, game) {
    if (!this.alive) { this.updateDead(dt); return; }
    for (const k of ['turbo', 'shieldT', 'magnet', 'grace', 'slowT', 'stumbleT', 'tumbleT']) if (this[k] > 0) this[k] = Math.max(0, this[k] - dt);
    if (this.threat > 0) this.threat = Math.max(0, this.threat - dt);
    if (this.threatAfter && this.tumbleT <= 0) { this.threatAfter = false; this.threat = THREAT_TIME; }
    this.speed = Math.min(SPEED_MAX, this.speed + ACCEL * dt);
    let v = this.speed * (this.turbo > 0 ? 1.5 : 1);
    if (this.slowT > 0) v *= 0.75;
    if (this.tumbleT > 0) v *= tumbleK(1 - this.tumbleT / TUMBLE);
    this.v = v;
    const ds = v * dt;
    this.prevS = this.s; this.prevX = this.x;
    this.s += ds; this.dist += ds; this.clean += ds;
    this.x = damp(this.x, this.lane * LANE_W, 13, dt);
    if (this.slide > 0) this.slide = Math.max(0, this.slide - dt);
    const gap = this.turbo > 0 || this.tumbleT > 0 ? null : this.gapAt(this.seg, this.s);
    if (this.falling) {
      // dalla buca non si esce in avanti: la parete in fondo ferma la corsa e si cade fino in fondo
      this.fallT += dt;
      this.vy -= GRAVITY * dt; this.y += this.vy * dt;
      const fg = this.fallGap, edge = fg.boxes[0].s1 - 0.3;
      if (this.s > edge) {
        if (this.fallAir && this.y > -0.35) {
          // salto appena corto: ti aggrappi al bordo, risali e inciampi
          const out = fg.boxes[0].s1 + 0.05; this.dist += out - this.s; this.s = out;
          this.falling = false; this.fallGap = null; this.air = false; this.y = 0; this.vy = 0; this.slideQueued = false;
          game.ev('land');
          this.stumble(game, fg);
          if (!this.alive) return;
        } else { const over = this.s - edge; this.s = edge; this.dist -= over; this.clean -= over; }
      }
      if (this.falling && this.y < -1.1) { this.die(fg.water ? 'conca' : 'scavo', game); return; }
    } else if (this.air || gap) {
      this.vy -= GRAVITY * dt; this.y += this.vy * dt;
      if (gap && this.y < 0) {
        // si comincia a cadere nella buca (ricordando se si era in salto o si è entrati correndo)
        this.falling = true; this.fallGap = gap; this.fallT = 0; this.fallAir = this.air;
        if (this.y < -1.1) { this.die(gap.water ? 'conca' : 'scavo', game); return; }
      } else if (!gap && this.y <= 0) {
        this.y = 0; this.vy = 0;
        if (this.air) { this.air = false; this.landed(); game.ev('land'); if (this.slideQueued) { this.slideQueued = false; this.slide = SLIDE_TIME; game.ev('slide'); } }
      }
    }
    const seg = this.seg, toJ = seg.len - this.s;
    if (this.turbo > 0 && !this.pendingTurn && toJ < 4 && seg.type !== 'S') this.pendingTurn = seg.type === 'T' ? (Math.random() < 0.5 ? 'L' : 'R') : seg.type;
    if (seg.type === 'S' && toJ <= 0) { this.goStraight(game); }
    else if (this.pendingTurn && toJ <= 1.0) { this.doTurn(game); }
    else if (this.s > seg.len + HW - 1.2) { this.s = seg.len + HW - 1.2; this.die('muro', game); return; }
    this.collide(game);
  }
  // in fondo alle scale della metro si prosegue dritti nel tratto dopo
  goStraight(game) {
    const seg = this.seg;
    game.track.makeChildren(seg);
    const c = seg.children.S;
    if (!c) return;
    if (!c.built) game.track.build(c);
    game.track.choose(seg, 'S');
    const ns = this.s - seg.len;
    this.seg = c; this.s = ns; this.prevS = ns; this.pendingTurn = null;
    this.computeWorld();
    game.onEnterSeg(c);
  }
  doTurn(game) {
    const t = this.pendingTurn; this.pendingTurn = null;
    const seg = this.seg;
    game.track.makeChildren(seg);
    const c = seg.children[t];
    if (!c) return;
    if (!c.built) game.track.build(c);
    const ds = this.s - seg.len;
    let ns, nx;
    if (t === 'R') { ns = this.x; nx = -ds; } else { ns = -this.x; nx = ds; }
    game.track.choose(seg, t);
    this.seg = c; this.s = ns; this.x = nx; this.lane = 0; this.prevLane = 0;
    this.prevS = ns; this.prevX = nx;
    game.onEnterSeg(c);
    game.ev('turn');
  }
  collide(game) {
    const seg = this.seg, s = this.s, x = this.x, y = this.y;
    const top = y + (this.slide > 0 ? PH_SLIDE : PH);
    for (const ob of seg.obs) {
      if (ob.kind === 'piccioni') {
        const tr = ob.trigger;
        if (!ob.fx && ob.flown && s > tr.s0 && s < tr.s1 && x > tr.x0 && x < tr.x1 && y < 1.6) { ob.fx = true; game.ev('feathers'); }
        continue;
      }
      if (ob.gap || (ob.hit && !ob.hard) || ob.knock) continue;
      for (const b of ob.boxes) {
        if (b.s1 < s - PD || b.s0 > s + PD) continue;
        if (b.x1 < x - PW || b.x0 > x + PW) continue;
        if (b.y1 < y + 0.03 || b.y0 > top) continue;
        const wasS = b.s1 >= this.prevS - PD && b.s0 <= this.prevS + PD;
        const wasX = !(b.x1 < this.prevX - PW || b.x0 > this.prevX + PW);
        this.hit(ob, b, wasS && !wasX, game);
        return;
      }
    }
  }
  hit(ob, b, side, game) {
    if (ob.kind === 'agguato') { this.ambush(ob, game); return; }
    // durante il capitombolo non ti fai male (e non lampeggi)
    if (this.tumbleT > 0) { if (!ob.hard && !ob.hit) { ob.hit = true; knock(ob, this.speed); } return; }
    if (this.turbo > 0 || this.grace > 0) {
      if (!ob.hard && !ob.hit) { ob.hit = true; knock(ob, this.speed); game.ev('smash', ob); }
      return;
    }
    if (side) {
      this.lane = this.prevLane;
      this.x = damp(this.x, this.lane * LANE_W, 30, 0.016);
      if (this.shieldT > 0) { this.useShield(game); return; }
      this.stumble(game, ob); this.grace = 0.35;
      return;
    }
    if (b.soft) {
      ob.hit = true; knock(ob, this.speed);
      if (this.shieldT > 0) { this.useShield(game); return; }
      this.stumble(game, ob);
      return;
    }
    if (this.shieldT > 0) { this.useShield(game); this.grace = 1.1; return; }
    this.die(ob.kind, game);
  }
  // Il maranza col coltello:
  // - in monopattino e in salto lo stendi (rallentatore e giro di telecamera, in main.js);
  // - in monopattino a terra fai un capitombolo e lui scappa col tuo monopattino;
  // - a piedi ti ruba tutte le monete della corsa e inciampi (i maranza ti raggiungono).
  // Il panettone ti protegge, come sempre.
  ambush(ob, game) {
    if (ob.hit) return;
    ob.hit = true;
    if (this.turbo > 0 && (this.air || this.y > 0.25)) {
      ob.strike = true; this.turbo += 1.2;
      game.ev('strike', ob);
      return;
    }
    if (this.shieldT > 0) { this.useShield(game); knock(ob, this.speed); return; }
    if (this.turbo > 0) {
      ob.steal = true; this.turbo = 0; this.tumbleT = TUMBLE; this.clean = 0; this.slide = 0;
      game.ev('stolen', ob);
      if (this.threat > 0) { this.die('presi', game); return; }
      // i maranza arrivano quando ti rialzi (prima si vede lui che scappa col monopattino)
      this.threatAfter = true;
      return;
    }
    if (this.grace > 0) { knock(ob, this.speed); game.ev('smash', ob); return; }
    ob.rob = true;
    game.ev('robbed', ob);
    this.stumble(game, ob);
    this.slowT = 1.4;
  }
  useShield(game) { this.shieldT = 0; this.grace = Math.max(this.grace, 0.8); game.ev('shield'); }
  stumble(game, ob) {
    this.stumbleT = 0.45; this.slowT = 0.9; this.clean = 0;
    if (this.threat > 0) { this.die('presi', game); return; }
    this.threat = THREAT_TIME;
    game.ev('stumble', ob);
  }
  die(kind, game) {
    if (!this.alive) return;
    this.alive = false; this.dead = kind; this.deadT = 0; this.slide = 0;
    this.deadVy = kind === 'scavo' || kind === 'conca' ? this.vy : 0;
    game.onDeath(kind);
  }
  updateDead(dt) {
    this.deadT += dt;
    if (this.dead === 'scavo' || this.dead === 'conca') {
      if (this.y > -2.2) { this.deadVy -= GRAVITY * dt; this.y = Math.max(-2.2, this.y + this.deadVy * dt); }
      this.s += Math.max(0, 4 - this.deadT * 8) * dt;
    } else if (this.dead !== 'presi') {
      const k = Math.max(0, 1 - this.deadT * 3);
      this.s -= 5 * k * dt;
      this.y = Math.max(0, this.y - 6 * dt);
    }
  }
  visual(dt, t) {
    this.computeWorld();
    this.yaw = lerpAngle(this.yaw, yawOf(this.seg.dir), 1 - Math.exp(-dt * 14));
    this.group.position.set(this.wx, this.gy + this.y, this.wz);
    this.group.rotation.set(0, this.yaw, this.alive ? -(this.lane * LANE_W - this.x) * 0.06 : 0);
    const r = this.rig, A = this.anim;
    this.scooter.visible = this.turbo > 0 && this.alive;
    this.landT += dt;
    if (!this.alive) {
      A.go(r, this.ko ? 'ko' : 'dead:' + this.dead, 0.15);
      if (this.ko) poseKO(r, t);
      else if (this.dead === 'presi') poseScared(r, t);
      else if (this.dead === 'scavo' || this.dead === 'conca') { resetPose(r); r.shL.rotation.set(2.8, 0, -0.5); r.shR.rotation.set(2.8, 0, 0.5); r.hipL.rotation.x = 0.5; r.knL.rotation.x = -0.8; }
      else poseFall(r, this.deadT);
      A.end(r, dt);
    } else if (this.turbo > 0) { A.go(r, 'ride', 0.2); poseRide(r, t); A.end(r, dt); r.root.position.y = 0.17; }
    else if (this.tumbleT > 0) {
      const u = 1 - this.tumbleT / TUMBLE;
      r.root.position.y = 0; A.go(r, 'tumble', 0.06); poseTumble(r, u); A.end(r, dt);
      // mentre rotola resta appoggiato a terra: né sotto né sospeso
      const w = sst(0.11, 0.16, u) * (1 - sst(0.55, 0.62, u));
      if (w > 0) r.root.position.y = -groundGap(r) * w;
    }
    else {
      r.root.position.y = 0;
      if (this.slide > 0) { A.go(r, 'slide', 0.12); poseSlide(r, t, 1 - this.slide / SLIDE_TIME); }
      else if (this.air || this.falling) {
        // p segue la velocità verticale: 0 allo stacco, 0.5 in cima, 1 all'atterraggio
        const target = clamp((JUMP_V - this.vy) / (2 * JUMP_V), 0, 1.2);
        this.jp = A.key === 'air' ? damp(this.jp, target, 16, dt) : target;
        this.airT += dt;
        // salto registrato: la parte in volo della clip segue la parabola del gioco
        const J = CLIP.jump;
        A.go(r, 'air', 0.1); applyClip(r, sampleClip('jump', J.off + Math.min(this.jp, 1.15) * (J.land - J.off), _ra, this.jMirror));
      } else {
        A.go(r, 'run', TO_RUN[A.key] || 0.2);
        // corsa registrata, più veloce quando corre più forte
        this.rp = (this.rp + dt * (Math.min(this.speed, 22) * 0.6 + 2) / (Math.PI * 2)) % 1;
        applyClip(r, sampleClip('run', this.rp * CLIP.run.dur, _ra));
      }
      // quando cambia corsia gira un po' il corpo e la testa da quella parte
      const dx = this.lane * LANE_W - this.x;
      r.body.rotation.y -= dx * 0.07; r.head.rotation.y -= dx * 0.05;
      // la Baddie si filma anche mentre corre, salta e scivola
      if (r.spec.selfie) poseSelfie(r, t, this.slide > 0 ? 0.85 : 1);
      // il Fattone corre con calma olimpica, e ogni tanto si mangia una patatina
      if (r.spec.chill) poseChill(r, t, 1, this.slide > 0 ? 'slide' : this.air || this.falling ? 'air' : 'run');
      // l'inciampo entra ed esce morbido sopra la posa
      if (this.stumbleT > 0) {
        const w = Math.sqrt(Math.max(0, Math.sin(Math.PI * (1 - this.stumbleT / 0.45))));
        capturePose(r, _sa); poseStumble(r, 1 - this.stumbleT / 0.45); capturePose(r, _sb); applyPose(r, mixPose(_sa, _sb, w));
      }
      A.end(r, dt);
      // atterraggio: si somma dopo la dissolvenza, così si sente tutto il peso
      if (this.landT < 0.26 && !this.air && this.slide <= 0) landImpact(r, Math.min(1, this.landT / 0.035) * (1 - this.landT / 0.26) ** 2);
    }
    if (this.alive && this.turbo <= 0 && this.tumbleT <= 0) r.root.position.y = 0;
    const hk = clamp(1 - Math.max(0, this.y) / 4, 0.35, 1);
    this.shadow.position.set(this.wx, (this.gy || 0) + 0.04, this.wz);
    this.shadow.scale.setScalar(1.05 * hk);
    this.shadow.visible = this.y > -0.2 && !this.hidden;
    this.bubble.visible = this.shieldT > 0 && this.alive;
    if (this.bubble.visible) { const p = 1 + Math.sin(t * 6) * 0.04; this.bubble.scale.setScalar(p); this.bubble.material.opacity = this.shieldT < 3 ? (Math.sin(t * 18) > 0 ? 0.26 : 0.08) : 0.22; }
    r.root.visible = !this.hidden && !(this.grace > 0 && this.alive && this.turbo <= 0 && this.tumbleT <= 0 && Math.sin(t * 40) > 0.3);
  }
  idle(t) {
    this.computeWorld();
    this.group.position.set(this.wx, 0, this.wz);
    this.group.rotation.set(0, this.yaw, 0);
    this.scooter.visible = false; this.bubble.visible = false;
    poseIdle(this.rig, t);
    this.rig.root.position.y = 0; this.rig.root.visible = true;
    this.shadow.position.set(this.wx, 0.04, this.wz); this.shadow.visible = true; this.shadow.scale.setScalar(1.05);
  }
}
