import * as THREE from 'three';
import { initPrims } from './geo.js';
import { initTextures, setAniso, TEX } from './textures.js';
import { initMaterials, MAT, CURVE, CAMPOS, shadowize } from './materials.js';
import { initPools, HEROES, POOL, flyPigeon } from './characters.js';
import { Track } from './track.js';
import { PATTERNS, mkAgguato, AGG, LX } from './obstacles.js';
import { Coins, POWER, UPGRADES, UP_MAX, UP_PRICES, powerDur } from './pickups.js';
import { t, tf, setLang, detectLang, getLang } from './i18n.js';
import { Player } from './player.js';
import { Chase } from './chase.js';
import { Sound } from './audio.js';
import { Save } from './save.js';
import { Missions } from './missions.js';
import { ZONES, FOG_EVENT } from './zones.js';
import { FWD, LANE_W, HW, THREAT_TIME, CHASE_FAR, CHASE_NEAR, STAIR_H, stairOff, PD, PW, GRAVITY } from './config.js';
import { clamp, lerp, lerpAngle, pick } from './util.js';
import { UI } from './ui.js';
import { Intro, STOMP_S } from './intro.js';
import { Brawl, FIGHT, CLEAR } from './brawl.js';
import { makeClouds } from './sky.js';
import { FX } from './fx.js';
import * as LINES from './lines.js';
import { toonPreload, toonStats, SHADOW_LAYER } from './toon/toon.js';
import { DRIP, DRIP_CATS, dripId, dripItem } from './toon/drip.js';

const DEBUG = location.hash === '#debug';

// ---------- Avvio del motore grafico ----------
const canvas = document.getElementById('c');
const DPR_MAX = Math.min(window.devicePixelRatio || 1, 2);
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
} catch (e) {
  document.getElementById('loading').textContent = 'Questo dispositivo non riesce a mostrare la grafica 3D (WebGL non disponibile).';
  throw e;
}
// si parte nitidi; se il telefono fatica la risoluzione scende da sola
let dpr = DPR_MAX;
renderer.setPixelRatio(dpr);
// colori vivi da cartone (un po' più saturi) senza bruciare le zone molto illuminate
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace(
  'vec3 CustomToneMapping( vec3 color ) { return color; }',
  `vec3 CustomToneMapping( vec3 color ) {
  float l = dot( color, vec3( 0.2126, 0.7152, 0.0722 ) );
  color = max( mix( vec3( l ), color, 1.2 ), 0.0 );
  return NeutralToneMapping( color );
}`);
renderer.toneMapping = THREE.CustomToneMapping;
renderer.toneMappingExposure = 1.0;
setAniso(Math.min(8, renderer.capabilities.getMaxAnisotropy()));
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(65, 1, 0.1, 1500);

initPrims(); initTextures(); initMaterials(); initPools();

// cielo
const skyMat = new THREE.ShaderMaterial({
  uniforms: { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3(-0.5, 0.42, 0.35).normalize() }, sunCol: { value: new THREE.Color(0xfff0d0) }, sunK: { value: 1 } },
  vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: 'uniform vec3 top; uniform vec3 hor; uniform vec3 sunDir; uniform vec3 sunCol; uniform float sunK; varying vec3 vP; void main(){ float h = clamp(vP.y, 0.0, 1.0); vec3 c = mix(hor, top, pow(h, 0.5)); float s = max(dot(normalize(vP), sunDir), 0.0); c += sunCol * (pow(s, 90.0) * 0.9 + pow(s, 7.0) * 0.12) * sunK; gl_FragColor = vec4(c, 1.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}',
  side: THREE.BackSide, depthWrite: false,
});
const sky = new THREE.Mesh(new THREE.SphereGeometry(1100, 24, 12), skyMat);
sky.renderOrder = -2; sky.frustumCulled = false;
scene.add(sky);
const skylineGeo = new THREE.CylinderGeometry(720, 720, 200, 48, 1, true);
{ const uv = skylineGeo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * 3); }
const skyline = new THREE.Mesh(skylineGeo, MAT.skyline);
skyline.renderOrder = -1; skyline.frustumCulled = false;
scene.add(skyline);
scene.fog = new THREE.Fog(0xdcd4c7, 40, 195);
const clouds = makeClouds(scene);
const hemi = new THREE.HemisphereLight(0xfff4e4, 0x7a6c5e, 2.1);
const sun = new THREE.DirectionalLight(0xffecd0, 2.3);
sun.position.set(-0.5, 1, 0.35);
scene.add(hemi, sun, sun.target);
// ombre vere del sole: la mappa segue la zona inquadrata e si sposta a passi di un texel (niente sfarfallio)
const SUN_DIR = new THREE.Vector3(-0.22, 1, 0.15).normalize();
const SH = 46;
let shadowsOn = true, shadowSize = 2048;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
sun.castShadow = true;
sun.shadow.mapSize.set(shadowSize, shadowSize);
Object.assign(sun.shadow.camera, { left: -SH, right: SH, top: SH, bottom: -SH, near: 20, far: 260 });
sun.shadow.camera.updateProjectionMatrix();
sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.05; sun.shadow.radius = 2.2;
sun.shadow.intensity = 0.72;
// i personaggi fanno ombra con una copia leggera che sta su un piano a parte (vedi toon.js)
sun.shadow.camera.layers.enable(SHADOW_LAYER);
const SH_R = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), SUN_DIR).normalize(), SH_U = new THREE.Vector3().crossVectors(SUN_DIR, SH_R);
const _f = new THREE.Vector3(), _d = new THREE.Vector3();
function placeSun() {
  camera.getWorldDirection(_d); _d.y = 0; if (_d.lengthSq() < 1e-6) _d.set(0, 0, -1); _d.normalize();
  _f.copy(camera.position).addScaledVector(_d, 28); _f.y = 0;
  const tx = (2 * SH) / shadowSize;
  const a = _f.dot(SH_R), b = _f.dot(SH_U);
  _f.addScaledVector(SH_R, Math.round(a / tx) * tx - a).addScaledVector(SH_U, Math.round(b / tx) * tx - b);
  sun.target.position.copy(_f); sun.position.copy(_f).addScaledVector(SUN_DIR, 130);
  sun.target.updateMatrixWorld();
}
function setShadows(on, size = shadowSize) {
  shadowsOn = on; sun.castShadow = on;
  MAT.shadow.visible = !on;
  if (size !== shadowSize) { shadowSize = size; sun.shadow.mapSize.set(size, size); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } }
}
MAT.shadow.visible = false;

// ---------- Mondo ----------
Save.load();
const heroOf = (id) => HEROES.find((h) => h.id === id) || HEROES[0];
// i capi del Drip Store indossati da un personaggio
const wearOf = (id) => (Save.data.drip && Save.data.drip.wear[id]) || {};
// scheda di un personaggio con il suo drip (o con quello passato, per le prove nel negozio)
const heroSpec = (id, wear = wearOf(id)) => { const h = heroOf(id); return { ...h.spec, toon: dripId(h.spec.toon, wear) }; };
// personaggi scolpiti: prima quelli che servono subito (il tuo personaggio e i tre maranza della scenetta),
// nel dettaglio da lontano che si costruisce in un attimo; poi i dettagli da vicino, quelli col coltello
// e gli altri protagonisti del negozio
const toonFirst = [heroSpec(Save.data.sel).toon, 'capo', 'dj', 'riccio'];
const toonBoot = toonPreload(toonFirst, 0, 1);
toonPreload(toonFirst, 1, 0);
// poi la gente per strada (tiktoker, passanti, soldati) e i maranza col coltello
const toonStreet = ['lama1', 'lama2', ...[...POOL.tiktok, ...POOL.travel, ...POOL.soldier].map((sp) => sp.toon)];
toonPreload(toonStreet, 2, 1);
for (const level of [1, 0]) toonPreload(HEROES.map((h) => h.spec.toon), 3, level);
toonPreload(toonStreet, 4, 0);
setLang(Save.data.lang || detectLang());
const snd = new Sound();
snd.setMode(Save.data.music || 'mix');
let runSeq = 0; // numero della corsa: a ogni corsa nuova la base può cambiare
snd.on = Save.data.audio !== false;
const missions = new Missions(Save);
const coins = new Coins(scene);
const track = new Track(scene, coins);
const player = new Player(scene);
const chase = new Chase(scene);
const intro = new Intro({ player, chase });
player.setHero(heroSpec(Save.data.sel));
shadowize(player.group); for (const r of chase.rigs) shadowize(r.root);

const env = { top: new THREE.Color(), hor: new THREE.Color(), fog: new THREE.Color(), hs: new THREE.Color(), hg: new THREE.Color(), sun: new THREE.Color(), near: 40, far: 195, hemi: 2, sunI: 2, metro: 0, glow: 0.2 };
const _w = new THREE.Color(0xffffff);
const _c = new THREE.Color();
let envZone = 'centro';
let fogEvent = 0;
// dissolvenza delle scale della metro (al buio scendendo, alla luce salendo)
let fadeOut = 0, fadeCol = '#000';
function stepEnv(dt, instant) {
  const z = ZONES[envZone].env;
  const k = instant ? 1 : 1 - Math.exp(-dt * 1.7);
  const L = (c, hex) => c.lerp(_c.set(hex), k);
  L(env.top, z.top); L(env.hor, z.hor); L(env.hs, z.hemiSky); L(env.hg, z.hemiGround); L(env.sun, z.sun);
  const fe = fogEvent > 0 && envZone !== 'metro';
  L(env.fog, fe ? FOG_EVENT.fog : z.fog);
  env.near = lerp(env.near, fe ? FOG_EVENT.near : z.near, k);
  env.far = lerp(env.far, fe ? FOG_EVENT.far : z.far, k);
  env.hemi = lerp(env.hemi, z.hemi, k); env.sunI = lerp(env.sunI, z.sunI, k);
  env.metro = lerp(env.metro, envZone === 'metro' ? 1 : 0, k);
  skyMat.uniforms.top.value.copy(env.top).lerp(env.fog, fe ? 0.85 : 0);
  skyMat.uniforms.hor.value.copy(env.hor).lerp(env.fog, fe ? 0.95 : 0.25);
  skyMat.uniforms.sunK.value = 1 - env.metro;
  scene.fog.color.copy(env.fog); scene.fog.near = env.near; scene.fog.far = env.far;
  hemi.color.copy(env.hs); hemi.groundColor.copy(env.hg); hemi.intensity = env.hemi;
  sun.color.copy(env.sun); sun.intensity = env.sunI;
  MAT.skyline.color.copy(env.hor).multiplyScalar(0.78).lerp(env.top, 0.15);
  MAT.skyline.opacity = (1 - env.metro) * (fe ? 0.1 : 0.7);
  // nuvole tinte dal colore dell'orizzonte (rosate al tramonto, grigie nella nebbia); aloni più forti col buio
  clouds.mat.color.copy(env.hor).lerp(_w, 0.62).lerp(env.fog, fe ? 0.85 : 0);
  clouds.mesh.visible = env.metro < 0.6;
  env.glow = lerp(env.glow, fe ? FOG_EVENT.glow : (z.glow ?? 0.2), k);
  MAT.halo.opacity = env.glow;
}

// ---------- Stato della partita ----------
let state = 'loading';
let T = 0, camBlend = 1, deathT = 0, deathKind = null, blendSrc = null, bubbleWho = 0;
let runCoins = 0, viral = 0, doneThisRun = [], lastZone = null, quip = '';
let shakeAmt = 0, bubbleNext = 0, tutT = 0;
const DEATH = {
  presi: 'Ti hanno pestato!', muro: 'Hai sbattuto contro un palazzo!', scavo: 'Sei finito nello scavo!', conca: 'Sei finito nel Naviglio!',
  tram: 'Hai preso in pieno il tram!', cantiere: 'Ti sei schiantato nel cantiere!', ponteggio: 'Hai preso il ponteggio in testa!',
  saracinesca: 'Hai preso la saracinesca in testa!', lavori: 'Hai sbattuto contro i lavori!',
  agguato: 'Il maranza col coltello ti ha beccato!',
};
// battute (in lines.js): ogni gruppo è un mazzo mescolato, così non si ripetono di continuo
const { deck } = LINES;
const say = {
  shout: deck(LINES.SHOUT), oops: deck(LINES.OOPS), m3: deck(LINES.M3), m3z: deck(LINES.M3_ZEBBI),
  chase: deck(LINES.CHASE), capo: deck(LINES.CAPO), dj: deck(LINES.DJ), zebbi: deck(LINES.ZEBBI),
  you: deck(LINES.YOU_ESCAPE), esc: deck(LINES.ESCAPE), zebbiEsc: deck(LINES.ZEBBI_ESCAPE),
  qCapo: deck(LINES.QUIPS_CAPO), qDj: deck(LINES.QUIPS_DJ), qZebbi: deck(LINES.QUIPS_ZEBBI),
  ambush: deck(LINES.AMBUSH), soldier: deck(LINES.SOLDIER.slice(1)), soldierOops: deck(LINES.SOLDIER_OOPS),
  tiktok: deck(LINES.TIKTOK_OOPS), balletto: deck(LINES.BALLETTO_OOPS), viaggiatore: deck(LINES.PASSANTE_OOPS),
  thiefScooter: deck(LINES.THIEF_SCOOTER), thiefCoins: deck(LINES.THIEF_COINS), thiefBroke: deck(LINES.THIEF_BROKE), strike: deck(LINES.STRIKE),
};
// chi parla: 0 il Capo (quello delle TN), 1 il DJ con la cassa, 2 il Riccio che dice Zebbi
const voiceOf = (i) => chase.voices[i] || (i === 1 ? 'dj' : 'capo');
function chaseLine(i) {
  const v = voiceOf(i);
  if (v === 'zebbi') return say.zebbi();
  return Math.random() < 0.55 ? (v === 'dj' ? say.dj() : say.capo()) : say.chase();
}
let ambush = null;
// i soldati della postazione pensano che tu e i maranza stiate facendo jogging: la prima volta dicono sempre la stessa
let soldier = null, soldierN = 0;
function soldierSay(ob, line, dur) { soldier = ob; UI.bubble(t(line), dur, 'bubble4'); }
// posizione a schermo di un punto del mondo curvo (le cose lontane scendono sotto l'orizzonte)
function bentProject(v) {
  const dx = v.x - camera.position.x, dz = v.z - camera.position.z;
  v.y -= CURVE.value * (dx * dx + dz * dz);
  return v.project(camera);
}
// la rissa quando ti prendono
scene.add(camera); // le righe di velocità sono figlie della telecamera
const fx = new FX(scene, camera);
// polvere ai piedi del giocatore (dx: spostamento laterale, back: dietro di lui)
function feetDust(n, spread, size, back = 0, side = 0, col) {
  const fx_ = -Math.sin(player.yaw), fz_ = -Math.cos(player.yaw);
  fx.puff(player.wx - fx_ * back + fz_ * -side, player.gy + Math.max(0, player.y) + 0.06, player.wz - fz_ * back + fx_ * side, n, spread, size, col);
}
let slideFx = 0, trailFx = 0;
const fwdX = () => -Math.sin(player.yaw), fwdZ = () => -Math.cos(player.yaw);
const brawl = new Brawl(scene);
shadowize(brawl.group);
let brawlPending = false, brawlEnd = Infinity, nextBonk = 0;
function stopBrawl() { brawl.stop(); brawlPending = false; brawlEnd = Infinity; player.hidden = false; player.ko = false; chase.hidden = false; }
let quipWho = 0;
// corsa di prova (dal negozio): il personaggio in prova e se la corsa è già partita
let trial = null, trialDone = false;
function endTrial() { trial = null; trialDone = false; player.setHero(heroSpec(Save.data.sel)); shadowize(player.group); }
// battute del personaggio che stai usando (se ne ha), altrimenti quelle di tutti
const heroDecks = {};
function heroSay(kind) {
  const id = trial || Save.data.sel, L = LINES.HERO_LINES[id];
  if (!L || !L[kind]) return null;
  return (heroDecks[id + kind] || (heroDecks[id + kind] = deck(L[kind])))();
}
// quando li semini: tu li prendi in giro e uno di loro risponde
let lastThreat = 0, escReply = 0;
const BONKS = ['POW!', 'SBAM!', 'BONK!', 'STOK!', 'PAF!', 'TUNF!', 'CIAF!', 'KRAK!', 'ZOT!'];

function stat(name, n = 1) {
  const done = missions.bump(name, n);
  for (const m of done) { doneThisRun.push(m); UI.toast(tf('Missione: +{n} monete', { n: m.reward }), '#ff4fa0', 2.2); }
}
function setRunStat(name, v) {
  const done = missions.setRun(name, v);
  for (const m of done) { doneThisRun.push(m); UI.toast(tf('Missione: +{n} monete', { n: m.reward }), '#ff4fa0', 2.2); }
}
function tut(key, text, dur) {
  const seen = Save.data.tut || (Save.data.tut = {});
  if (seen[key]) return;
  seen[key] = true;
  if (text) UI.hint(t(text), dur);
}

// ---------- Rallentatore: quando in salto col monopattino stendi il maranza col coltello ----------
// Appena si capisce che lo prenderai (sei in salto col monopattino e lui ti aspetta nella tua corsia) il gioco
// rallenta e la telecamera comincia a girarti intorno: quando il monopattino lo colpisce è proprio di lato,
// poi continua il giro (360° in tutto) e finisce di nuovo dietro di te, esattamente dove sarebbe stata,
// così si riparte senza andare alla cieca.
const SLOW = { ts: 0.24, pre: 0.26, post: 2.4 };
let slowmo = null;
const sst = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
// la velocità del gioco: scende subito, risale alla fine del giro
const slowTs = () => {
  const S = slowmo, out = S.pre ? 0 : sst(S.post - 0.45, S.post - 0.06, S.t - S.t0);
  return lerp(1, SLOW.ts, sst(0, 0.14, S.t) * (1 - out));
};
// distanza (in metri di corsa) dal punto in cui il monopattino tocca il maranza
const toContact = (ob) => ob.sLand - 0.6 - PD - player.s;
// il colpo arriva? in salto col monopattino, lui atterrato nella tua corsia, e quando lo raggiungi sei ancora in aria
function strikeAhead() {
  if (slowmo || state !== 'run' || !player.alive || player.turbo <= 0 || !player.air || !(player.v > 1)) return;
  for (const ob of player.seg.obs) {
    if (ob.kind !== 'agguato' || ob.hit || ob.done || ob.tau < 0 || ob.target === null) continue;
    const d = toContact(ob), tc = d / player.v;
    if (d <= 0 || tc > SLOW.pre || ob.tau + tc < AGG.land) continue;
    if (Math.abs(player.lane * LANE_W - LX(ob.target)) > 0.5 + PW) continue;
    if (player.y + player.vy * tc - 0.5 * GRAVITY * tc * tc < 0.3) continue;
    startSlowmo(ob, d);
    return;
  }
}
// la telecamera va dalla parte opposta a quella dove il maranza vola via: c'è più spazio (dalla sua parte c'è
// l'edicola da cui è saltato fuori) e si vedono tutti e due. dir = 1: a sinistra del giocatore
function startSlowmo(ob, d0) {
  slowmo = { t: 0, t0: 0, ob, d0, pre: d0 > 0, post: SLOW.post, dir: ob.side > 0 ? 1 : -1, ang: 0, angV: 0, near: 0, m0: 1, abort: false };
  snd.slowIn();
}
// il colpo: da qui il giro continua (alla stessa velocità) fino a tornare dietro
function slowHit(ob) {
  if (slowmo && slowmo.ob === ob && slowmo.pre) {
    const S = slowmo;
    S.pre = false; S.t0 = S.t;
    S.m0 = clamp(Math.abs(S.angV) * S.post / (1.5 * Math.PI), 0.3, 2.2);
  } else if (!slowmo) startSlowmo(ob, 0);
}
// se il colpo non arriva (succede altro), la telecamera torna dietro in fretta
function slowAbort() {
  const S = slowmo;
  if (!S || !S.pre) return;
  S.pre = false; S.abort = true; S.t0 = S.t; S.post = 0.6; S.ang0 = S.ang; S.near0 = S.near;
}
function endSlowmo(quiet = false) {
  if (!slowmo) return;
  const ok = !slowmo.abort;
  slowmo = null;
  if (!quiet && ok && state === 'run') { snd.slowOut(); UI.toast(t('STESO!'), '#ffd21f', 1.5); }
}
// angolo del giro e quanto la telecamera si avvicina, nelle tre fasi
function orbitPhase() {
  const S = slowmo;
  if (S.pre) {
    // fino al colpo il giro segue la strada che manca: a contatto è a 90°, cioè di lato
    const p = clamp(1 - toContact(S.ob) / S.d0, 0, 1);
    return [S.dir * Math.PI * 0.5 * p * p, sst(0, 1, p)];
  }
  const u = clamp((S.t - S.t0) / S.post, 0, 1);
  if (S.abort) { const k = 1 - sst(0, 1, u); return [S.ang0 * k, S.near0 * k]; }
  if (S.d0 <= 0) {
    // colpo arrivato senza preavviso: giro intero da dietro
    const e = u * u * u * (u * (u * 6 - 15) + 10);
    return [e * Math.PI * 2 * S.dir, sst(0, 0.2, u) * (1 - sst(0.76, 0.97, u))];
  }
  // da 90° a 360°: parte alla velocità che aveva e rallenta fino a fermarsi dietro di te
  const g = -2 * u * u * u + 3 * u * u + (u * u * u - 2 * u * u + u) * S.m0;
  return [S.dir * (Math.PI * 0.5 + Math.PI * 1.5 * g), 1 - sst(0.72, 0.97, u)];
}
function orbitCam(b, o, dt) {
  const S = slowmo, [ang, near] = orbitPhase();
  if (dt > 0) S.angV = (ang - S.ang) / dt;
  S.ang = ang; S.near = near;
  // centro del giro: tra te e il maranza, così nell'inquadratura ci siete tutti e due
  S.ob.rigs[0].hips.getWorldPosition(_v);
  let mx = _v.x - player.wx, mz = _v.z - player.wz;
  const md = Math.hypot(mx, mz), mk = md > 6 ? 6 / md : 1; mx *= mk * 0.42 * near; mz *= mk * 0.42 * near;
  const cx = player.wx + mx, cz = player.wz + mz, cy = (player.gy || 0) + 0.95 + Math.max(0, player.y) * 0.45;
  const ox = b.px - player.wx, oz = b.pz - player.wz, L0 = Math.hypot(ox, oz) || 1, Lr = lerp(L0, 5.0, near);
  const ca = Math.cos(ang), sa = Math.sin(ang);
  let rx = ((ox * ca - oz * sa) / L0) * Lr, rz = ((ox * sa + oz * ca) / L0) * Lr;
  // resta dentro la via: niente facciate attraversate né il palazzo in fondo
  const f = FWD[player.seg.dir], rr = FWD[(player.seg.dir + 1) & 3];
  const lat = rx * rr[0] + rz * rr[1], fw = rx * f[0] + rz * f[1];
  const cl = player.x + mx * rr[0] + mz * rr[1], cf = player.s + mx * f[0] + mz * f[1];
  const latMax = HW - 0.55 - Math.sign(lat) * cl, fwMax = player.seg.len + HW - 0.8 - cf;
  // se dalla parte dei palazzi non c'è spazio, la telecamera si accorcia ma sale: guarda dall'alto e vi tiene in quadro
  let kl = 1, kf = 1;
  if (Math.abs(lat) > latMax) kl = Math.max(0.15, latMax) / Math.abs(lat);
  if (fw > fwMax) kf = Math.max(0.15, fwMax) / fw;
  const la = lat * kl, fa = fw * Math.min(kf, 1);
  rx = rr[0] * la + f[0] * fa; rz = rr[1] * la + f[1] * fa;
  const lift = (1 - Math.min(kl, kf)) * 3.2;
  o.px = cx + rx; o.pz = cz + rz; o.py = lerp(b.py, cy + 0.95 + lift, near);
  o.lx = lerp(b.lx, cx, near); o.lz = lerp(b.lz, cz, near); o.ly = lerp(b.ly, cy, near);
  o.fov = lerp(b.fov, b.fov - 4, near);
}
// dove sta sullo schermo un punto del mondo (per le scritte a fumetto)
function screenOf(v) { bentProject(v); return [(v.x * 0.5 + 0.5) * innerWidth, (-v.y * 0.5 + 0.5) * innerHeight]; }

const game = {
  track,
  ev(type, data) {
    switch (type) {
      case 'jump': snd.jump(); stat('jumps'); feetDust(3, 0.3, 0.13); break;
      case 'land': feetDust(7, 0.55, 0.17); break;
      case 'slide': snd.slide(); stat('slides'); feetDust(5, 0.45, 0.16, 0.25); break;
      case 'lane': snd.lane(); feetDust(3, 0.25, 0.12, 0.15); break;
      case 'turn': snd.turn(); stat('turnsRun'); feetDust(4, 0.45, 0.15, 0.1); break;
      case 'stumble':
        snd.stumble(); shakeAmt = 0.35; bubbleNext = 0; feetDust(9, 0.7, 0.2, -0.4);
        if (data && (data.kind === 'tiktok' || data.kind === 'balletto')) UI.toast(t(say[data.kind]()), '#ff4fa0', 1.4);
        if (data && data.kind === 'viaggiatore') UI.toast(t(say.viaggiatore()), '#f2b23a', 1.4);
        if (data && data.kind === 'presidio') soldierSay(data, say.soldierOops(), 1.8);
        break;
      case 'shield': snd.shield(); UI.toast(t('Il panettone ti ha salvato!'), '#f2b23a', 1.8); stat('shields'); break;
      // il maranza col coltello: monopattino rubato, tasche svuotate, oppure steso al volo
      case 'stolen':
        slowAbort();
        snd.crash(); snd.stumble(); shakeAmt = 0.45; bubbleNext = 0; feetDust(12, 0.9, 0.24, -0.6);
        UI.toast(t('Ti ha fregato il monopattino!'), '#ff6a13', 2.0);
        ambush = data; UI.bubble(t(say.thiefScooter()), 2.2, 'bubble3');
        break;
      case 'robbed': {
        slowAbort();
        const n = runCoins; runCoins = 0; ambush = data;
        if (n > 0) {
          player.rig.torso.getWorldPosition(_v);
          fx.coins.start(_v, data.rigs[0].elR, Math.min(18, Math.max(5, Math.round(n / 4))));
          snd.robbed(); UI.toast(tf('Ti ha rubato {n} monete!', { n }), '#e2482d', 2.2); UI.bubble(t(say.thiefCoins()), 2.0, 'bubble3');
        } else { UI.toast(t('Ti ha frugato nelle tasche: vuote!'), '#e2482d', 2.0); UI.bubble(t(say.thiefBroke()), 2.0, 'bubble3'); }
        break;
      }
      case 'strike': {
        slowHit(data);
        snd.bonk(); snd.punch(); shakeAmt = 0.22;
        data.rigs[0].root.getWorldPosition(_v); _v.y += 1.1;
        fx.sparks(_v.x, _v.y, _v.z, 12, '#fff3b0', 4);
        const [sx, sy] = screenOf(_v.clone());
        UI.bonk('SBAM!', sx, sy - 40);
        ambush = data; UI.bubble(t(say.strike()), 1.8, 'bubble3');
        stat('agguati');
        break;
      }
      case 'smash': snd.smash(); feetDust(8, 0.8, 0.22, -1.0); fx.sparks(player.wx + fwdX() * 1.0, player.gy + 1.0, player.wz + fwdZ() * 1.0, 10, '#fff3b0', 4); break;
      case 'feathers': UI.feathers(); snd.pigeons(); break;
      default: break;
    }
  },
  onEnterSeg(seg) {
    // giù o su per le scale della metro: si riappare dall'altra parte mentre lo schermo torna visibile
    const viaStairs = !!seg.parent && !!seg.parent.stairs;
    if (viaStairs) { fadeOut = 0.55; fadeCol = seg.parent.stairs === 'down' ? '#000' : '#fff'; }
    if (seg.zone !== lastZone) {
      lastZone = seg.zone; envZone = seg.zone;
      if (seg.zone === 'metro') fogEvent = 0;
      if (viaStairs) stepEnv(0, true);
      UI.toast(seg.zone === 'metro' && seg.station ? 'M2 · ' + seg.station : t(ZONES[seg.zone].label).toUpperCase(), seg.zone === 'metro' ? '#1fa64f' : '#19c3b0', 1.8);
      if (seg.zone !== 'centro') setRunStat(seg.zone, 1);
    } else if (seg.zone === 'metro' && seg.station) UI.toast(seg.station, '#1fa64f', 1.4);
    if (seg.variant === 'galleria') UI.toast('GALLERIA VITTORIO EMANUELE', '#f2b23a', 1.8);
    if (seg.fog) { fogEvent = 26; setTimeout(() => { if (state === 'run') UI.toast(t('NEBBIA!'), '#9fb0c4', 1.5); }, 400); }
  },
  onDeath(kind) {
    endSlowmo(true);
    state = 'dying'; deathT = 0; deathKind = kind;
    chase.closing = true;
    if (kind === 'conca') snd.splash(); else if (kind === 'presi') snd.caught(); else snd.crash();
    shakeAmt = kind === 'presi' ? 0.2 : 0.6;
    const r = Math.random();
    quipWho = r < 0.35 ? 2 : r < 0.6 ? 1 : 0;
    const qv = voiceOf(quipWho);
    quip = t(qv === 'zebbi' ? say.qZebbi() : qv === 'dj' ? say.qDj() : say.qCapo());
    bubbleWho = quipWho;
    // se non sei finito in una buca o nel Naviglio, ti raggiungono e ti riempiono di botte
    brawlPending = kind !== 'scavo' && kind !== 'conca';
    if (!brawlPending) UI.bubble(quip.replace(/[«»“”]/g, ''), 2.2);
  },
};

// ---------- Comandi ----------
function act(a) {
  if (state !== 'run' || camBlend < 0.35 || slowmo) return;
  player.act(a, game);
}
const app = document.getElementById('app');
let sw = null;
app.addEventListener('pointerdown', (e) => {
  snd.init();
  if (e.target.closest('button, .sheet, .card')) return;
  sw = { x: e.clientX, y: e.clientY, done: false, id: e.pointerId };
});
app.addEventListener('pointermove', (e) => {
  if (!sw || sw.done || e.pointerId !== sw.id) return;
  const dx = e.clientX - sw.x, dy = e.clientY - sw.y;
  const th = Math.max(16, Math.min(innerWidth, innerHeight) * 0.04);
  if (dx * dx + dy * dy > th * th) {
    sw.done = true;
    act(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
  }
});
const endSwipe = () => { sw = null; };
app.addEventListener('pointerup', endSwipe);
app.addEventListener('pointercancel', endSwipe);
window.addEventListener('keydown', (e) => {
  const k = e.key;
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '].includes(k)) e.preventDefault();
  if (e.repeat) return;
  snd.init();
  if (k === 'ArrowLeft' || k === 'a' || k === 'A') act('left');
  else if (k === 'ArrowRight' || k === 'd' || k === 'D') act('right');
  else if (k === 'ArrowUp' || k === 'w' || k === 'W' || k === ' ' || k === 'Enter') { if (state === 'run') act('up'); else if (state === 'scene') handlers.skip(); else if (state === 'menu' || state === 'over') handlers.play(); }
  else if (k === 'ArrowDown' || k === 's' || k === 'S') act('down');
  else if (k === 'Escape' || k === 'p' || k === 'P') { if (state === 'run') handlers.pause(); else if (state === 'pause') handlers.resume(); }
});
document.addEventListener('visibilitychange', () => { if (document.hidden && state === 'run') handlers.pause(); });

// ---------- Flusso di gioco ----------
function newWorld() {
  coins.clear();
  const root = track.reset();
  player.reset(root);
  chase.build();
  chase.reset();
  intro.seg0 = root;
  stopBrawl();
  intro.setup();
  track.ensure(root, 0, 6);
  lastZone = 'centro'; envZone = 'centro'; fogEvent = 0;
  stepEnv(0, true);
}
let worldFresh = false;
function refreshMenu() {
  UI.menuStats(Save.data.best, Save.data.coins, snd.on, Save.data.music);
}
const handlers = {
  play() {
    // finita la corsa di prova si torna al personaggio scelto
    if (trial && trialDone) endTrial();
    if (trial) trialDone = true;
    runSeq++;
    snd.init(); snd.click();
    const full = state === 'menu';
    menuView = 'main';
    if (!worldFresh) newWorld();
    worldFresh = false;
    UI.show(null); UI.hud(false); UI.resetHUD(); UI.bars(true); UI.skip(true);
    state = 'scene'; camBlend = 1; blendSrc = null;
    for (const r of chase.rigs) r.root.visible = true;
    runCoins = 0; viral = 0; doneThisRun = []; bubbleNext = 2.5; tutT = 0; ambush = null; soldier = null; fx.clear(); slowmo = null;
    lastThreat = 0; escReply = 0;
    missions.startRun();
    player.locked = true;
    snd.startMusic(); snd.setProx(0);
    stopBrawl();
    intro.start(full, camS);
  },
  skip() { if (state === 'scene') intro.skip(); },
  open(name) {
    snd.init(); snd.click();
    // uscendo dal negozio si torna al personaggio scelto, vestito com'era
    if (menuView === 'shop' && name !== 'shop') { viewHero = null; tryItem = null; showHero(); }
    if (name === 'shop') { viewHero = null; tryItem = null; shopFocus(); renderShop(); }
    if (name === 'missions') UI.renderMissions(missions.active, (m) => missions.progress(m), Save.data.missions.done || 0);
    if (name === 'menu' || name === 'settings') refreshMenu();
    menuView = name === 'shop' ? 'shop' : 'main';
    UI.show(name);
  },
  audio() {
    snd.init();
    snd.setOn(!snd.on); Save.data.audio = snd.on; Save.save();
    refreshMenu(); snd.click();
  },
  pause() {
    if (state !== 'run') return;
    state = 'pause'; snd.stopMusic(); UI.show('pause');
  },
  resume() { if (state !== 'pause') return; state = 'run'; snd.startMusic(); UI.show(null); last = performance.now(); },
  menu() {
    snd.click();
    if (state === 'pause') endRun(true);
    if (trial) endTrial();
    newWorld(); worldFresh = true;
    state = 'menu'; UI.hud(false); refreshMenu(); UI.show('menu');
    snd.startMusic(); snd.setProx(0);
  },
  // una corsa di prova con un personaggio non ancora comprato (col suo look di base); poi si torna al tuo
  tryHero(id) {
    trial = id; trialDone = false; viewHero = null; tryItem = null;
    player.setHero(heroSpec(id, {})); shadowize(player.group);
    handlers.play();
  },
  // Omie: il pulsante sceglie un personaggio (o lo compra, se bastano le monete)
  hero(id) {
    const h = heroOf(id), d = Save.data;
    if (!d.owned.includes(id)) {
      if (d.coins < h.price) return;
      d.coins -= h.price; d.owned.push(id); snd.power();
    } else snd.click();
    d.sel = id; Save.save();
    viewHero = null; showHero(); renderShop();
  },
  // toccare un personaggio: se è tuo lo scegli, se no lo vedi in 3D (anteprima) prima di comprarlo
  heroView(id) {
    const d = Save.data;
    if (d.owned.includes(id)) { if (d.sel !== id) this.hero(id); return; }
    snd.click();
    viewHero = viewHero === id ? null : id;
    showHero(); renderShop();
  },
  tab(name) {
    if (shopTab === name) return;
    snd.click();
    shopTab = name; viewHero = null; tryItem = null;
    shopFocus(); showHero(); renderShop();
  },
  // Drip Store: categoria, prova di un capo ('' = com'era il personaggio) e indossa (o compra)
  dripCat(key) {
    if (dripCat === key) return;
    snd.click();
    dripCat = key; tryItem = null;
    shopFocus(); showHero(); renderShop();
  },
  dripTry(id) {
    snd.click();
    tryItem = tryItem === id ? null : id;
    showHero(); renderShop();
  },
  dripWear(id) {
    const d = Save.data, it = id ? dripItem(id) : null;
    if (id && !it) return;
    if (it && !d.drip.owned.includes(id)) {
      if (d.coins < it.price) return;
      d.coins -= it.price; d.drip.owned.push(id); snd.power();
    } else snd.click();
    const w = { ...wearOf(d.sel) };
    if (id) w[dripCat] = id; else delete w[dripCat];
    d.drip.wear[d.sel] = w; Save.save();
    tryItem = null; showHero(); renderShop();
  },
  // base musicale: trap, drill o alternate
  music(m) {
    Save.data.music = m; Save.save(); snd.setMode(m);
    refreshMenu(); snd.click();
  },
  // lingua dei dialoghi e dell'interfaccia
  lang(l) {
    Save.data.lang = l; Save.save(); setLang(l);
    refreshMenu(); snd.click();
  },
  // potenziamenti dei bonus
  upgrade(key) {
    const d = Save.data, up = d.up || (d.up = {}), lv = up[key] || 0;
    if (lv >= UP_MAX || d.coins < UP_PRICES[lv]) return;
    d.coins -= UP_PRICES[lv]; up[key] = lv + 1; snd.power(); Save.save();
    renderShop();
  },
};
// ---------- Omie & Drip ----------
let shopTab = 'omie', dripCat = DRIP_CATS[0].key, viewHero = null, tryItem = null;
// il personaggio da far vedere: quello scelto col suo drip, oppure quello o il capo in prova
function showHero() {
  const d = Save.data;
  let sp;
  if (viewHero) sp = heroSpec(viewHero, {});
  else if (tryItem !== null) {
    const w = { ...wearOf(d.sel) };
    if (tryItem) w[dripCat] = tryItem; else delete w[dripCat];
    sp = heroSpec(d.sel, w);
  } else sp = heroSpec(d.sel);
  const cur = (player.nextRig || player.rig);
  if (cur && cur.toon === sp.toon) return;
  player.setHero(sp); shadowize(player.group);
}
// i capi di una categoria si vedono dal meno caro al più caro
function renderShop() {
  const d = Save.data;
  UI.renderShop({
    tab: shopTab, heroes: HEROES, data: d, ups: shopUps(), viewHero,
    cats: DRIP_CATS, cat: dripCat, items: DRIP.filter((it) => it.cat === dripCat).sort((x, y) => x.price - y.price), tryItem, wear: wearOf(d.sel), heroName: heroOf(d.sel).name,
  });
}
// la telecamera del negozio guarda il personaggio intero, o la parte dove va il capo (testa, busto, piedi)
// [altezza del punto inquadrato, altezza da far stare nell'inquadratura, telecamera più su (o giù) del punto]
const FOCUS = { all: [0.95, 1.95, 0.3], cap: [1.5, 0.95, 0.05], glasses: [1.48, 0.8, 0], chain: [1.2, 0.95, 0.12], bag: [1.05, 1.15, 0.15], tuta: [0.95, 1.95, 0.3], shoe: [0.2, 0.75, 0.35] };
const focus = { y: 0.95, h: 1.95, dy: 0.3, ty: 0.95, th: 1.95, tdy: 0.3 };
function shopFocus() {
  const f = FOCUS[shopTab === 'drip' ? dripCat : 'all'] || FOCUS.all;
  focus.ty = f[0]; focus.th = f[1]; focus.tdy = f[2];
}
// voci del negozio per i potenziamenti: livello, durata adesso e dopo, prezzo
function shopUps() {
  const up = Save.data.up || {};
  return UPGRADES.map((u) => {
    const lv = Math.min(UP_MAX, up[u.key] || 0);
    return { key: u.key, name: u.name, icon: u.icon, color: POWER[u.key].color, lv, max: UP_MAX, now: powerDur(u.key, up), next: lv < UP_MAX ? powerDur(u.key, { [u.key]: lv + 1 }) : null, price: lv < UP_MAX ? UP_PRICES[lv] : null };
  });
}
const pdur = (k) => powerDur(k, Save.data.up);
UI.init(handlers);
if (DEBUG) window.__mr = { toonStats, get state() { return state; }, player, track, chase, handlers, coins, get runCoins() { return runCoins; }, set runCoins(v) { runCoins = v; }, get slowmo() { return slowmo; }, renderer, Save, intro, MAT, CURVE, scene, camera, PATTERNS, game, brawl, fx, snd, get deathT() { return deathT; } };

// nei test: un maranza col coltello d metri più avanti, nella via in cui sei
if (DEBUG) window.__spawnAgg = (d = 45, side = 1) => {
  const seg = player.seg, ob = mkAgguato(player.s + d, side);
  seg.obs.push(ob); seg.group.add(ob.mesh); shadowize(ob.mesh);
  return ob;
};

// fine della scenetta: parte la corsa
function handoff() {
  intro.active = false; intro.finish();
  blendSrc = { ...intro.cam };
  state = 'run'; camBlend = 0;
  player.beginRun(STOMP_S);
  player.locked = true;
  chase.reset(); chase.startBlend();
  UI.bars(false); UI.skip(false); UI.hud(true);
  UI.toast(t('SCAPPA!'), '#ff6a13', 1.3);
  snd.newRun(runSeq); snd.startMusic(); snd.setProx(1);
  bubbleWho = 0; bubbleNext = 1.6;
}
function sceneFx(k) {
  if (k === 'step') snd.footstep();
  else if (k === 'stomp') { snd.stomp(); snd.bleep(0.06); UI.pow(t('CA**O!!')); }
  else if (k === 'scratch') { snd.stopMusic(); snd.scratch(); }
  else if (k === 'shout') { snd.newRun(runSeq); snd.startMusic(); snd.setProx(1); snd.pigeons(); bubbleWho = 0; UI.bubble(t(say.shout()), 0.95); }
  else if (k === 'oops') UI.bubble(t(heroSay('oops') || say.oops()), 1.0, 'bubble2');
  else if (k === 'm3') { bubbleWho = 2; UI.bubble(t(voiceOf(2) === 'zebbi' ? say.m3z() : say.m3()), 0.85); }
}
function endRun(quit = false) {
  const d = Save.data;
  const dist = Math.floor(player.dist);
  const record = dist > d.best && !quit;
  d.best = Math.max(d.best, quit ? d.best : dist);
  d.coins += runCoins; d.runs = (d.runs || 0) + 1;
  Save.save();
  snd.setProx(0.25);
  if (!quit) UI.over({ reason: t(DEATH[deathKind] || 'Fine corsa!'), quip, dist, coins: runCoins, best: d.best, record, missions: doneThisRun });
}

// ---------- Telecamera ----------
const camS = { yaw: 0, fov: 65, px: 0, py: 3, pz: 0, lx: 0, ly: 1, lz: -5 };
const camT = { px: 0, py: 0, pz: 0, lx: 0, ly: 0, lz: 0, fov: 65 };
function camParams() {
  const a = clamp(camera.aspect, 0.45, 1.6), k = (a - 0.45) / (1.6 - 0.45);
  return { back: lerp(6.9, 6.2, k), up: lerp(4.2, 3.15, k), ahead: lerp(7, 9, k), lookUp: lerp(0.7, 1.45, k), fov: lerp(76, 60, k) };
}
function runCam(dt, o) {
  const P = camParams();
  camS.yaw = lerpAngle(camS.yaw, player.yaw, 1 - Math.exp(-dt * 7.5));
  const fx = -Math.sin(camS.yaw), fz = -Math.cos(camS.yaw);
  const r = FWD[(player.seg.dir + 1) & 3];
  const ax = player.wx - r[0] * player.x * 0.3, az = player.wz - r[1] * player.x * 0.3;
  const py = Math.max(-0.5, player.y), gy = player.gy || 0;
  o.px = ax - fx * P.back; o.pz = az - fz * P.back; o.py = gy + P.up + py * 0.5;
  o.lx = ax + fx * P.ahead; o.lz = az + fz * P.ahead; o.ly = gy + P.lookUp + py * 0.35;
  // in metro la telecamera non sale sopra i cartelli appesi al soffitto (nemmeno quando salti)
  if (player.seg.zone === 'metro') o.py = Math.min(o.py, gy + 4.3);
  o.fov = P.fov + (player.turbo > 0 ? 9 : 0) + clamp((player.speed - 14) / 14, 0, 1) * 4;
}
let menuView = 'main';
function shopCam(t, o, dt = 0) {
  const yaw = player.yaw, fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);
  const port = camera.aspect < 0.8;
  const k = 1 - Math.exp(-dt * 4);
  focus.y += (focus.ty - focus.y) * k; focus.h += (focus.th - focus.h) * k; focus.dy += (focus.tdy - focus.dy) * k;
  if (port) {
    // in verticale il foglio copre la parte bassa: il personaggio (o la parte inquadrata) sta nel terzo alto,
    // con il punto di fuoco al 20% dall'alto dello schermo
    const F = 70, tf = Math.tan((F / 2) * Math.PI / 180), d = Math.max(1.1, focus.h / (0.6 * tf));
    const side = (0.9 + Math.sin(t * 0.4) * 0.5) * Math.min(1, d / 4.5);
    o.px = player.wx + fx * d + rx * side; o.pz = player.wz + fz * d + rz * side; o.py = focus.y + focus.dy;
    const e = Math.atan2(focus.y - o.py, d) - Math.atan(0.6 * tf);
    o.lx = player.wx; o.lz = player.wz; o.ly = o.py + d * Math.tan(e); o.fov = F;
  } else {
    const d = Math.max(1.2, 3.6 * focus.h / 1.95), side = 0.9 + Math.sin(t * 0.4) * 0.5;
    o.px = player.wx + fx * d + rx * side; o.pz = player.wz + fz * d + rz * side; o.py = focus.y + focus.dy + 0.1;
    o.lx = player.wx - rx * 1.6 * (d / 3.6); o.lz = player.wz - rz * 1.6 * (d / 3.6); o.ly = focus.y + 0.05; o.fov = 50;
  }
}
function caughtCam(o) {
  const yaw = player.yaw, fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);
  const d = brawl.active ? 5.3 : 4.4;
  o.px = player.wx + fx * d + rx * 1.9; o.pz = player.wz + fz * d + rz * 1.9; o.py = (player.gy || 0) + (brawl.active ? 2.4 : 2.1);
  o.lx = player.wx - fx * 1.5; o.lz = player.wz - fz * 1.5; o.ly = (player.gy || 0) + 1.1;
  o.fov = camera.aspect < 0.8 ? 70 : 58;
}
const tmpA = { px: 0, py: 0, pz: 0, lx: 0, ly: 0, lz: 0, fov: 65 }, tmpB = { ...tmpA };
const ease = (x) => x * x * (3 - 2 * x);
function updateCamera(dt) {
  if (state === 'menu' || state === 'loading') { if (menuView === 'shop') shopCam(T, camT, dt); else Object.assign(camT, intro.cam); }
  else if (state === 'scene') Object.assign(camT, intro.cam);
  else if (state === 'run' || state === 'pause') {
    runCam(state === 'pause' ? 0 : dt, tmpA);
    if (slowmo) orbitCam(tmpA, camT, dt);
    else if (camBlend < 1 && blendSrc) { const k = ease(camBlend); for (const key in camT) camT[key] = lerp(blendSrc[key], tmpA[key], k); }
    else Object.assign(camT, tmpA);
  } else if (state === 'dying' || state === 'over') {
    if (deathKind === 'presi' || deathT > 0.9) { caughtCam(tmpA); const k = clamp((deathT - (deathKind === 'presi' ? 0 : 0.9)) / 1.0, 0, 1); runCam(0, tmpB); const e = ease(k); for (const key in camT) camT[key] = lerp(tmpB[key], tmpA[key], e); }
    else runCam(0, camT);
  }
  if (DEBUG && window.__camOverride) Object.assign(camT, window.__camOverride);
  const k = state === 'menu' ? 1 - Math.exp(-dt * 3) : 1;
  for (const key of ['px', 'py', 'pz', 'lx', 'ly', 'lz']) camS[key] = k === 1 ? camT[key] : lerp(camS[key], camT[key], k);
  camS.fov = lerp(camS.fov, camT.fov, 1 - Math.exp(-dt * 5));
  let sx = 0, sy = 0;
  if (shakeAmt > 0) { sx = (Math.random() - 0.5) * shakeAmt; sy = (Math.random() - 0.5) * shakeAmt; shakeAmt = Math.max(0, shakeAmt - dt * 1.2); }
  camera.position.set(camS.px + sx, camS.py + sy, camS.pz);
  camera.lookAt(camS.lx, camS.ly, camS.lz);
  if (Math.abs(camera.fov - camS.fov) > 0.01) { camera.fov = camS.fov; camera.updateProjectionMatrix(); }
  sky.position.copy(camera.position);
  skyline.position.set(camera.position.x, 94, camera.position.z);
}

// ---------- Ciclo principale ----------
function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / Math.max(1, h); camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();

let last = performance.now();
let perfAcc = 0, perfN = 0, perfT = 0;
const _v = new THREE.Vector3();
const trackEvents = [];
function frame(now) {
  requestAnimationFrame(frame);
  // nei test si può far avanzare il gioco a passo fisso (window.__advance), per registrare video senza scatti
  if (DEBUG && window.__manual) { last = now; return; }
  let dt = (now - last) / 1000; last = now;
  if (dt > 0.1) dt = 0.1;
  if (DEBUG && window.__ts != null) dt *= window.__ts; // rallentatore per i test
  step(dt);
}
if (DEBUG) window.__advance = (dt) => step(dt);
function step(dt) {
  if (state === 'pause') { updateCamera(0); CAMPOS.value.copy(camera.position); placeSun(); renderer.render(scene, camera); return; }
  // al rallentatore il mondo va piano (dt del gioco), la telecamera e la misura delle prestazioni no (rdt)
  const rdt = dt;
  if (slowmo) {
    const S = slowmo;
    S.t += rdt;
    // il colpo previsto non è arrivato (o il maranza non c'è più): si torna dietro
    if (S.pre && (S.t > 2.5 || toContact(S.ob) < -1 || (S.ob.hit && !S.ob.strike) || !player.alive)) slowAbort();
    if (state !== 'run' || (!S.pre && S.t - S.t0 >= S.post)) endSlowmo(state !== 'run');
  }
  if (slowmo) dt = rdt * slowTs();
  T += dt;
  TEX.water.offset.set(T * 0.03, T * 0.06);
  const port = camera.aspect < 0.8;
  if (state === 'menu' || state === 'loading') {
    intro.shopOn = menuView === 'shop';
    intro.idle(T, port, dt);
    trackEvents.length = 0;
    track.update(dt, T, player, trackEvents);
  } else if (state === 'scene') {
    const done = intro.update(dt, T, port, sceneFx);
    trackEvents.length = 0;
    track.update(dt, T, player, trackEvents);
    if (done) handoff();
  }
  if (state === 'run' || state === 'dying') {
    if (state === 'run') {
      camBlend = Math.min(1, camBlend + dt / 1.1);
      if (camBlend > 0.35) player.locked = false;
    }
    fx.carry(fwdX() * player.v, fwdZ() * player.v);
    strikeAhead();
    player.update(dt, game);
    player.visual(dt, T);
    chase.update(dt, T, player, player.speed);
    trackEvents.length = 0;
    track.ensure(player.seg, player.s, 1);
    track.update(dt, T, player, trackEvents);
    for (const e of trackEvents) {
      if (e.type === 'tram' && state === 'run') { snd.tram(); UI.toast(t('TRAM IN ARRIVO!'), '#ee7d22', 1.4); }
      if (e.type === 'agguato' && state === 'run') {
        snd.knife(); ambush = e.ob;
        UI.bubble(t(say.ambush()), 1.5, 'bubble3');
        tut('agguato', 'Un maranza col coltello! Cambia corsia!', 2.6);
      }
      if (e.type === 'agguatoOk' && state === 'run') stat('agguati');
      if (e.type === 'strikeLand') { e.ob.rigs[0].root.getWorldPosition(_v); fx.puff(_v.x, _v.y + 0.1, _v.z, 12, 0.9, 0.24); snd.punch(); shakeAmt = Math.max(shakeAmt, 0.12); }
      if (e.type === 'pigeons') { snd.pigeons(); stat('pigeons'); }
      if (e.type === 'soldati' && state === 'run') soldierSay(e.ob, soldierN++ === 0 ? LINES.SOLDIER[0] : say.soldier(), 2.6);
    }
    if (state === 'run') runLogic(dt);
    else {
      deathT += dt;
      brawlStep(dt);
      if (state === 'dying' && deathT > (brawlPending || brawl.active ? brawlEnd : 2.1)) { state = 'over'; UI.hud(false); endRun(); }
    }
  } else if (state === 'over') {
    player.visual(dt, T); chase.update(dt, T, player, 0); deathT += dt;
    brawlStep(dt);
  }
  // monete
  const got = coins.update(T, dt, player, state === 'run' && player.magnet > 0, slowmo ? camera.position : null);
  if (got && state === 'run') { const n = got * (viral > 0 ? 2 : 1); runCoins += n; snd.coin(); stat('coinsRun', n); stat('coins', n); }
  // scintille dove hai preso le monete
  for (let i = 0; i < coins.popped.length; i += 3) fx.sparks(coins.popped[i], coins.popped[i + 1], coins.popped[i + 2], 5, viral > 0 ? '#ff8fd0' : '#ffe066', 2.6);
  coins.popped.length = 0;
  if (state === 'run' && player.alive) {
    // polvere mentre scivoli, scia luminosa e scintille del monopattino
    if (player.sliding && !player.air) { slideFx -= dt; if (slideFx <= 0) { slideFx = 0.06; feetDust(1, 0.25, 0.13, 0.3); } }
    if (player.turbo > 0) {
      fx.trail.push(player.wx - fwdX() * 0.5, player.gy + Math.max(0, player.y) + 0.04, player.wz - fwdZ() * 0.5, T);
      trailFx -= dt;
      if (trailFx <= 0) { trailFx = 0.08; fx.sparks(player.wx - fwdX() * 0.55, player.gy + Math.max(0, player.y) + 0.12, player.wz - fwdZ() * 0.55, 1, '#5ff2dc', 1.4, 0.06, 0.7); }
    }
  }
  fx.update(dt, T);
  stepEnv(dt, false);
  updateCamera(rdt);
  // nel negozio la telecamera sta dove aspettano i tre maranza: chi le è troppo vicino sparisce
  if (state === 'menu') chase.rigs.forEach((r, i) => { r.root.getWorldPosition(_v); r.root.visible = Math.hypot(_v.x - camera.position.x, _v.z - camera.position.z) > 1.5; if (chase.shadows[i]) chase.shadows[i].visible = r.root.visible; });
  {
    let fa = 0;
    if (state === 'run' || state === 'dying' || state === 'pause') {
      const so = stairOff(player.seg, player.s);
      if (so !== 0) { fa = clamp((Math.abs(so) - STAIR_H * 0.4) / (STAIR_H * 0.6), 0, 1); fadeCol = so < 0 ? '#000' : '#fff'; }
      if (fadeOut > 0) { if (state === 'run') fadeOut = Math.max(0, fadeOut - dt); fa = Math.max(fa, fadeOut / 0.55); }
      // se ti prendono proprio sulle scale, la rissa si vede lo stesso
      if (state === 'dying') fa *= clamp(1 - deathT * 2, 0, 1);
    } else fadeOut = 0;
    UI.fade(fa, fadeCol);
  }
  // righe di velocità: forti col turbo, leggere quando vai fortissimo
  {
    const on = state === 'run' && player.alive && !slowmo;
    const target = !on ? 0 : player.turbo > 0 ? 1 : clamp((player.speed - 19) / 8, 0, 1) * 0.55;
    // punto di fuga della strada (con la curvatura del mondo)
    const ax = player.wx + fwdX() * 70, az = player.wz + fwdZ() * 70, ddx = ax - camera.position.x, ddz = az - camera.position.z;
    _v.set(ax, (player.gy || 0) + 1.2 - CURVE.value * (ddx * ddx + ddz * ddz), az).project(camera);
    const tb = player.turbo > 0;
    fx.lines.update(dt, target, clamp(_v.x, -0.4, 0.4), clamp(_v.y, -0.2, 0.6), innerWidth, innerHeight, tb ? 0.8 : 1, 1, tb ? 0.95 : 1);
  }
  // fumetto sopra il capo dei maranza
  chase.headPos(_v, bubbleWho); _v.project(camera);
  UI.bubbleAt((_v.x * 0.5 + 0.5) * innerWidth, (-_v.y * 0.5 + 0.5) * innerHeight, _v.z < 1 && Math.abs(_v.x) < 1.2);
  player.rig.head.getWorldPosition(_v); _v.y += 0.38 + (player.rig.bubbleDY || 0); _v.project(camera);
  UI.bubbleAt((_v.x * 0.5 + 0.5) * innerWidth, (-_v.y * 0.5 + 0.5) * innerHeight, _v.z < 1 && Math.abs(_v.x) < 1.2, 'bubble2');
  if (ambush) {
    ambush.rigs[0].head.getWorldPosition(_v); _v.y += 0.42 + (ambush.rigs[0].bubbleDY || 0); bentProject(_v);
    UI.bubbleAt((_v.x * 0.5 + 0.5) * innerWidth, (-_v.y * 0.5 + 0.5) * innerHeight, _v.z < 1 && Math.abs(_v.x) < 1.2, 'bubble3');
  }
  if (soldier) {
    soldier.speaker.head.getWorldPosition(_v); _v.y += 0.48; bentProject(_v);
    UI.bubbleAt((_v.x * 0.5 + 0.5) * innerWidth, (-_v.y * 0.5 + 0.5) * innerHeight, _v.z < 1 && Math.abs(_v.x) < 1.2, 'bubble4');
  }
  CAMPOS.value.copy(camera.position); placeSun(); clouds.update(camera.position, T);
  renderer.render(scene, camera);
  // la qualità si adatta al telefono anche nel menu e nella scenetta, così l'animazione iniziale resta fluida
  if ((state === 'run' || state === 'menu' || state === 'scene') && !(DEBUG && window.__manual)) adaptQuality(rdt);
}
function brawlStep(dt) {
  if (brawlPending && !brawl.active) {
    // parte appena il primo maranza ti è addosso (subito se ti hanno preso)
    const lead = chase.rigs[0].root.position;
    const near = Math.hypot(lead.x - player.wx, lead.z - player.wz) < 1.7;
    if ((deathKind === 'presi' && deathT > 0.25) || (deathKind !== 'presi' && deathT > 1.15 && (near || deathT > 1.35))) {
      brawlPending = false;
      brawl.start(player.wx, player.wz, player.yaw, player.gy || 0);
      brawlEnd = deathT + FIGHT + CLEAR + 0.9;
      player.hidden = true; chase.hidden = true;
      snd.dust(); shakeAmt = Math.max(shakeAmt, 0.3); nextBonk = T + 0.12;
    }
  }
  if (!brawl.active) return;
  player.rig.head.getWorldPosition(_v);
  const ev = brawl.update(dt, T, _v);
  if (brawl.state === 'fight') {
    player.hidden = true; chase.hidden = true;
    if (T >= nextBonk) {
      nextBonk = T + 0.2 + Math.random() * 0.16;
      _v.set(0, 1.05, 0); brawl.group.localToWorld(_v); _v.project(camera);
      if (_v.z < 1) UI.bonk(pick(BONKS), (_v.x * 0.5 + 0.5) * innerWidth + (Math.random() - 0.5) * 190, (-_v.y * 0.5 + 0.5) * innerHeight + (Math.random() - 0.5) * 150);
      if (Math.random() < 0.3) snd.bonk(); else snd.punch();
      shakeAmt = Math.max(shakeAmt, 0.12);
    }
  }
  if (ev === 'cleared') {
    player.hidden = false; player.ko = true; chase.hidden = false;
    bubbleWho = quipWho; UI.bubble(quip.replace(/[«»“”]/g, ''), 2.6);
  }
  if (brawl.state === 'after') chase.surround(player, T);
}
function runLogic(dt) {
  if (fogEvent > 0) fogEvent = Math.max(0, fogEvent - dt);
  if (viral > 0) viral = Math.max(0, viral - dt);
  const seg = player.seg;
  for (const ob of seg.obs) {
    if (ob.photo && !ob.photoDone && player.prevS < ob.s && player.s >= ob.s) {
      ob.photoDone = true;
      if (!ob.hit && Math.abs(Math.round(player.x / LANE_W) - ob.lane) === 1) { viral = pdur('virale'); snd.viral(); UI.toast(t('SEI VIRALE! MONETE ×2'), '#ff4fa0', 1.8); stat('virals'); }
    }
    if (ob.kind === 'tram' && !ob.passed && !ob.hit && ob.s + 13 < player.s) { ob.passed = true; stat('trams'); }
    if (ob.gap && !ob.passed && player.s > ob.boxes[0].s1) { ob.passed = true; stat('gaps'); }
  }
  for (const p of seg.powerups) {
    if (!p.taken && Math.abs(p.s - player.s) < 1.25 && Math.abs(p.x - player.x) < 1.25 && player.y < 2.4) {
      p.taken = true; p.mesh.visible = false; snd.power();
      if (p.type === 'turbo') { player.turbo = pdur('turbo'); stat('turbos'); }
      if (p.type === 'scudo') player.shieldT = pdur('scudo');
      if (p.type === 'magnete') player.magnet = pdur('magnete');
      UI.toast(t(POWER[p.type].label), POWER[p.type].color, 1.6);
    }
  }
  // HUD
  UI.setHUD(player.dist, runCoins);
  const pw = [];
  if (player.turbo > 0) pw.push({ key: 'turbo', label: t('Turbo'), color: POWER.turbo.color, frac: player.turbo / pdur('turbo') });
  if (player.shieldT > 0) pw.push({ key: 'scudo', label: t('Panettone'), color: POWER.scudo.color, frac: player.shieldT / pdur('scudo') });
  if (player.magnet > 0) pw.push({ key: 'magnete', label: t('Calamita'), color: POWER.magnete.color, frac: player.magnet / pdur('magnete') });
  if (viral > 0) pw.push({ key: 'virale', label: t('Virale ×2'), color: POWER.virale.color, frac: viral / pdur('virale') });
  UI.powers(pw);
  const th = player.threat / THREAT_TIME;
  UI.danger(th > 0 ? 0.35 + 0.35 * th + Math.sin(T * 9) * 0.08 : 0);
  const prox = clamp(1 - (chase.gap - CHASE_NEAR) / (CHASE_FAR - CHASE_NEAR), 0, 1);
  snd.setProx(slowmo ? 0 : prox);
  if (player.threat > 0) {
    bubbleNext -= dt;
    if (bubbleNext <= 0) {
      // parla uno a caso; il riccio, che è il più rumoroso, un po' più spesso
      bubbleWho = Math.random() < 0.45 ? 2 : Math.random() < 0.5 ? 0 : 1;
      UI.bubble(t(chaseLine(bubbleWho)), 1.3);
      bubbleNext = 1.8;
    }
  }
  if (lastThreat > 0 && player.threat <= 0) { UI.bubble(t(heroSay('you') || say.you()), 1.4, 'bubble2'); escReply = 0.9; }
  lastThreat = player.threat;
  // la risposta arriva da dietro, quando sono già rimasti indietro (fuori dall'inquadratura): te la urlano
  if (escReply > 0 && (escReply -= dt) <= 0) {
    const zb = Math.random() < 0.4 && chase.voices.includes('zebbi');
    const l = t(zb ? say.zebbiEsc() : say.esc());
    UI.toast(getLang() === 'en' ? '“' + l + '”' : '«' + l + '»', '#e2482d', 1.6);
  }
  setRunStat('distRun', player.dist);
  setRunStat('clean', player.clean);
  // suggerimenti alle prime partite
  tutT += dt;
  if (tutT > 0.8 && tutT < 1) tut('lanes', 'Scorri ← → per cambiare corsia', 2.6);
  const toJ = seg.len - player.s;
  if (seg.type !== 'S' && toJ < 38 && toJ > 10) {
    const msg = seg.type === 'T' ? 'Incrocio! Scorri ← o → per girare' : seg.type === 'L' ? 'Incrocio! Scorri ← per girare' : 'Incrocio! Scorri → per girare';
    tut('turn', msg, 2.4);
  }
  for (const ob of seg.obs) {
    const d = ob.s - player.s;
    if (d > 6 && d < 26) {
      if (ob.gap || (ob.kind === 'transenna' && ob.boxes[0].x1 - ob.boxes[0].x0 > 6)) tut('jump', 'Scorri ↑ per saltare', 2.2);
      if (ob.high && ob.boxes[0].x1 - ob.boxes[0].x0 > 6) tut('slide', 'Scorri ↓ per scivolare', 2.2);
    }
  }
}
function adaptQuality(dt) {
  perfAcc += dt; perfN++; perfT += dt;
  if (perfT < 3) return;
  const avg = perfAcc / perfN;
  perfAcc = 0; perfN = 0; perfT = 0;
  if (avg > 0.024 && dpr > 1) { dpr = Math.max(1, dpr - 0.25); renderer.setPixelRatio(dpr); resize(); }
  // già al minimo: prima ombre più leggere, poi niente ombre (tornano le macchie sotto i piedi)
  else if (avg > 0.026 && shadowsOn && shadowSize > 1024) setShadows(true, 1024);
  else if (avg > 0.028 && shadowsOn) setShadows(false);
  else if (avg < 0.0135 && dpr < DPR_MAX) { dpr = Math.min(DPR_MAX, dpr + 0.25); renderer.setPixelRatio(dpr); resize(); }
}

// ---------- Partenza ----------
function boot() {
  newWorld(); worldFresh = true;
  camS.yaw = player.yaw;
  intro.idle(0, camera.aspect < 0.8); Object.assign(camT, intro.cam); Object.assign(camS, camT);
  state = 'menu';
  UI.loading(false);
  refreshMenu(); UI.show('menu');
  requestAnimationFrame((t) => { last = t; frame(t); });
  Save.initRemote(() => {
    snd.setOn(Save.data.audio !== false);
    if (Save.data.lang) setLang(Save.data.lang);
    snd.setMode(Save.data.music || 'mix');
    player.setHero(heroSpec(Save.data.sel)); shadowize(player.group);
    missions.ensure();
    if (state === 'menu') refreshMenu();
  });
}
// si parte quando i personaggi della scenetta sono pronti (al massimo dopo 15 secondi, per sicurezza)
Promise.race([toonBoot, new Promise((res) => setTimeout(res, 15000))]).then(boot);
// avvia la musica al primo tocco
const firstTouch = () => { snd.init(); if (state === 'menu' || state === 'over') { snd.startMusic(); snd.setProx(0); } window.removeEventListener('pointerdown', firstTouch); };
window.addEventListener('pointerdown', firstTouch);
