import * as THREE from 'three';
import { STATIONS } from './zones.js';

// Tutte le texture sono disegnate nel codice con canvas 2D
let ANISO = 4;
export function setAniso(a) { ANISO = a; }
export const TEX = {};

const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
export function mkTex(c, { repeat = true, mip = true } = {}) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  t.anisotropy = ANISO;
  if (!mip) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; }
  return t;
}
const hex2 = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
export function shade(h, f) {
  const [r, g, b] = hex2(h);
  const m = (v) => Math.max(0, Math.min(255, Math.round(f < 0 ? v * (1 + f) : v + (255 - v) * f)));
  return `rgb(${m(r)},${m(g)},${m(b)})`;
}
function speckle(x, w, h, amt) {
  const im = x.getImageData(0, 0, w, h), d = im.data;
  for (let i = 0; i < d.length; i += 4) { const n = (Math.random() - 0.5) * amt; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
  x.putImageData(im, 0, 0);
}
function rr(x, X, Y, W, H, r) {
  x.beginPath();
  x.moveTo(X + r, Y); x.lineTo(X + W - r, Y); x.quadraticCurveTo(X + W, Y, X + W, Y + r);
  x.lineTo(X + W, Y + H - r); x.quadraticCurveTo(X + W, Y + H, X + W - r, Y + H);
  x.lineTo(X + r, Y + H); x.quadraticCurveTo(X, Y + H, X, Y + H - r);
  x.lineTo(X, Y + r); x.quadraticCurveTo(X, Y, X + r, Y); x.closePath();
}
function fitText(x, txt, maxW, size, font = 'Arial Black, Arial, Helvetica, sans-serif', weight = '900') {
  let s = size;
  x.font = `${weight} ${s}px ${font}`;
  while (x.measureText(txt).width > maxW && s > 8) { s -= 1; x.font = `${weight} ${s}px ${font}`; }
  return s;
}

// ---------- Facciate ----------
export const FACADE = {
  ocra: { kind: 'shutter', wall: '#d6a35e', frame: '#f2e6cf', shut: '#4e6e3f', ground: 'shop', plinth: '#9c8a74', cornice: '#efe2c8' },
  crema: { kind: 'shutter', wall: '#e7d7b6', frame: '#fbf5e8', shut: '#7b5538', ground: 'arch', plinth: '#a89a84', cornice: '#fbf3e2', band: true },
  rosso: { kind: 'balcony', wall: '#c9806a', frame: '#f3e9da', shut: '#5b3b2c', ground: 'shop', plinth: '#8a7a6a', cornice: '#efe1cc' },
  grigio: { kind: 'stone', wall: '#c3bdb2', frame: '#ebe6dc', ground: 'portico', plinth: '#8f8a80', cornice: '#e2ddd2', band: true },
  mattone: { kind: 'brick', wall: '#a85a40', frame: '#eadfcd', shut: '#3f4f3a', ground: 'shop', plinth: '#7d6e60', cornice: '#d8cbb5' },
  giallo: { kind: 'ringhiera', wall: '#e8c05e', frame: '#f6efdd', shut: '#3f6a45', ground: 'osteria', plinth: '#a08c6a', cornice: '#f3e5c2', floorH: 3.1, groundH: 4 },
  arancio: { kind: 'ringhiera', wall: '#e2894f', frame: '#f6eadb', shut: '#55402e', ground: 'shop', plinth: '#957d66', cornice: '#efd9bf', floorH: 3.1, groundH: 4 },
  rosa: { kind: 'shutter', wall: '#e3a19b', frame: '#f8eee6', shut: '#456b55', ground: 'osteria', plinth: '#9a857a', cornice: '#f3dfd7', floorH: 3.1, groundH: 4 },
  verde: { kind: 'ringhiera', wall: '#b7cc9f', frame: '#f4f1e4', shut: '#6b4a33', ground: 'shop', plinth: '#8e8f78', cornice: '#e6ead6', floorH: 3.1, groundH: 4 },
  vetro: { kind: 'glass', g1: '#a9cdeb', g2: '#4c79a3', mull: '#2a3947', ground: 'lobby', floorH: 3.6, groundH: 6 },
  vetro2: { kind: 'glass', g1: '#bfe0dd', g2: '#4f8288', mull: '#2f3d40', ground: 'lobby', floorH: 3.6, groundH: 6 },
  scuro: { kind: 'glass', g1: '#8fa3b8', g2: '#26323f', mull: '#121820', ground: 'lobby', floorH: 3.6, groundH: 6 },
  pannelli: { kind: 'panels', wall: '#e9ebec', g2: '#2d3d4d', mull: '#c9cdd0', ground: 'lobby', floorH: 3.6, groundH: 6 },
};

function windowCell(x, ox, oy, st, variant) {
  const kind = st.kind;
  const tall = kind === 'balcony' || kind === 'ringhiera';
  const ww = 40, wh = tall ? 84 : 66;
  const wx = ox + 44, wy = oy + (tall ? 22 : 30);
  if (kind === 'stone') {
    x.fillStyle = st.frame;
    x.beginPath(); x.moveTo(wx - 11, wy - 8); x.lineTo(wx + ww / 2, wy - 24); x.lineTo(wx + ww + 11, wy - 8); x.closePath(); x.fill();
    x.fillStyle = shade(st.frame, -0.15); x.fillRect(wx - 11, wy - 9, ww + 22, 3);
  } else {
    x.fillStyle = shade(st.wall, 0.2); x.fillRect(wx - 8, wy - 11, ww + 16, 6);
  }
  x.fillStyle = st.frame; x.fillRect(wx - 5, wy - 4, ww + 10, wh + 8);
  const g = x.createLinearGradient(wx, wy, wx + ww, wy + wh);
  g.addColorStop(0, '#74838f'); g.addColorStop(0.45, '#333e49'); g.addColorStop(1, '#1b2128');
  x.fillStyle = g; x.fillRect(wx, wy, ww, wh);
  if (variant === 2) { x.fillStyle = 'rgba(244,236,220,0.6)'; x.fillRect(wx + 2, wy + 2, ww * 0.42, wh - 4); x.fillRect(wx + ww * 0.58, wy + 2, ww * 0.4, wh - 4); }
  if (variant === 3) { x.fillStyle = 'rgba(255,214,150,0.35)'; x.fillRect(wx, wy, ww, wh); }
  x.fillStyle = st.frame; x.fillRect(wx + ww / 2 - 1.5, wy, 3, wh); x.fillRect(wx, wy + Math.round(wh * 0.3), ww, 3);
  if (st.shut && kind !== 'stone') {
    const sw = 21;
    const sh = (sx, sy, w, h) => {
      x.fillStyle = st.shut; x.fillRect(sx, sy, w, h);
      x.fillStyle = shade(st.shut, -0.32);
      for (let yy = sy + 3; yy < sy + h - 2; yy += 4) x.fillRect(sx + 2, yy, w - 4, 1.6);
      x.fillStyle = shade(st.shut, 0.18); x.fillRect(sx, sy, w, 2); x.fillRect(sx, sy, 2, h);
    };
    if (variant === 1) { sh(wx, wy, ww / 2, wh); sh(wx + ww / 2, wy, ww / 2, wh); }
    else { sh(wx - 5 - sw, wy - 4, sw, wh + 8); sh(wx + ww + 5, wy - 4, sw, wh + 8); }
  }
  if (kind === 'balcony') {
    x.fillStyle = '#272727'; x.fillRect(wx - 16, wy + wh - 22, ww + 32, 3);
    for (let bx = wx - 16; bx <= wx + ww + 16; bx += 5) x.fillRect(bx, wy + wh - 22, 1.6, 22);
  } else if (kind !== 'ringhiera') {
    x.fillStyle = shade(st.frame, -0.1); x.fillRect(wx - 9, wy + wh + 4, ww + 18, 5);
  }
}

function paintUpper(st) {
  const W = 256, H = 256, c = cv(W, H), x = c.getContext('2d');
  if (st.kind === 'glass') return paintGlass(st);
  if (st.kind === 'panels') return paintPanels(st);
  x.fillStyle = st.wall; x.fillRect(0, 0, W, H);
  if (st.kind === 'brick') {
    x.fillStyle = shade(st.wall, 0.38); x.fillRect(0, 0, W, H);
    for (let r = 0; r < H / 6; r++) {
      const off = (r % 2) * 8;
      for (let bx = -16 + off; bx < W; bx += 16) { x.fillStyle = shade(st.wall, (Math.random() - 0.5) * 0.28); x.fillRect(bx + 1, r * 6 + 1, 14, 4.4); }
    }
  }
  if (st.kind === 'stone') {
    x.fillStyle = shade(st.wall, -0.08);
    for (let yy = 8; yy < H; yy += 16) x.fillRect(0, yy, W, 1.5);
  }
  speckle(x, W, H, 14);
  for (let k = 0; k < 14; k++) { x.fillStyle = 'rgba(60,40,20,0.05)'; x.fillRect(Math.random() * W, Math.random() * H * 0.5, 2 + Math.random() * 4, 40 + Math.random() * 100); }
  for (let fy = 0; fy < 2; fy++) {
    if (st.band) { x.fillStyle = shade(st.wall, 0.24); x.fillRect(0, fy * 128, W, 5); x.fillStyle = shade(st.wall, -0.14); x.fillRect(0, fy * 128 + 5, W, 2); }
    for (let bx = 0; bx < 2; bx++) {
      const r = Math.random();
      const v = r < 0.22 ? 1 : r < 0.42 ? 2 : r < 0.5 ? 3 : 0;
      windowCell(x, bx * 128, fy * 128, st, v);
    }
  }
  return mkTex(c);
}

// Graffiti (atlante 4x4 celle 256x128, sfondo trasparente): lettere gonfie con contorno, ombra, sgocciolature
const GRAFF = [
  ['ZEBBI', '#ff3d7f', '#ffd21f', '#1b1030'], ['FRA', '#19c3b0', '#b8ff5a', '#0d2030'], ['TN', '#ff6a13', '#ffe14d', '#2a0d00'],
  ['MILANO', '#7b5cff', '#ff8bd1', '#120a2a'], ['BRO', '#ffd21f', '#ff6a13', '#2a1a00'], ['SFAMO', '#e2482d', '#ffb347', '#2a0a05'],
  ['ZIO', '#42d4ff', '#ffffff', '#062030'], ['MRZ', '#9bff3d', '#19c3b0', '#0a2010'], ['WOW', '#ff4fd8', '#7df9ff', '#1a0626'], ['RAGA', '#ffe14d', '#ff3d7f', '#21060f'],
];
export const GRAFF_N = GRAFF.length;
function paintGraffiti() {
  const W = 1024, H = 512, c = cv(W, H), x = c.getContext('2d');
  x.clearRect(0, 0, W, H);
  GRAFF.forEach(([txt, c1, c2, outl], i) => {
    const ox = (i % 4) * 256, oy = Math.floor(i / 4) * 128;
    x.save(); x.beginPath(); x.rect(ox + 2, oy + 2, 252, 124); x.clip();
    x.translate(ox + 128, oy + 62); x.rotate(-0.09 + Math.random() * 0.08);
    const size = Math.min(76, 206 / (txt.length * 0.74));
    x.font = `900 ${size.toFixed(0)}px "Arial Black", "Arial Bold", Impact, sans-serif`;
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
    // nuvoletta di fondo
    x.fillStyle = shade(c2, 0.25); x.globalAlpha = 0.5;
    for (let k = 0; k < 7; k++) { x.beginPath(); x.arc((k - 3) * 30 + (Math.random() - 0.5) * 10, (Math.random() - 0.5) * 18, 26 + Math.random() * 12, 0, Math.PI * 2); x.fill(); }
    x.globalAlpha = 1;
    x.lineWidth = 15; x.strokeStyle = outl; x.strokeText(txt, 0, 0);
    x.fillStyle = outl; x.fillText(txt, 5, 6);
    const g = x.createLinearGradient(0, -size / 2, 0, size / 2); g.addColorStop(0, c2); g.addColorStop(0.55, c1); g.addColorStop(1, shade(c1, -0.25));
    x.fillStyle = g; x.fillText(txt, 0, 0);
    x.lineWidth = 2.5; x.strokeStyle = 'rgba(255,255,255,0.9)'; x.strokeText(txt, -1.5, -1.5);
    // sgocciolature
    x.fillStyle = c1;
    for (let k = 0; k < 5; k++) { const dx = (Math.random() - 0.5) * size * txt.length * 0.6, dh = 8 + Math.random() * 18; x.fillRect(dx, size * 0.3, 4, dh); x.beginPath(); x.arc(dx + 2, size * 0.3 + dh, 3, 0, Math.PI * 2); x.fill(); }
    // stelline
    x.fillStyle = '#ffffff';
    for (let k = 0; k < 3; k++) { const sx = (Math.random() - 0.5) * 200, sy = (Math.random() - 0.5) * 80; x.fillRect(sx - 1, sy - 6, 2, 12); x.fillRect(sx - 6, sy - 1, 12, 2); }
    x.restore();
  });
  return mkTex(c, { repeat: false });
}
export function graffUV(i) {
  const col = i % 4, row = Math.floor(i / 4), e = 2 / 1024, f = 2 / 512;
  return [col / 4 + e, 1 - (row + 1) / 4 + f, (col + 1) / 4 - e, 1 - row / 4 - f];
}
function paintGlass(st) {
  const W = 256, H = 256, c = cv(W, H), x = c.getContext('2d');
  for (let fy = 0; fy < 2; fy++) for (let px = 0; px < 4; px++) {
    const ox = px * 64, oy = fy * 128, t = Math.random();
    const g = x.createLinearGradient(ox, oy, ox + 50, oy + 128);
    g.addColorStop(0, shade(st.g1, (t - 0.5) * 0.25)); g.addColorStop(0.5 + t * 0.25, st.g2); g.addColorStop(1, shade(st.g2, -0.3));
    x.fillStyle = g; x.fillRect(ox, oy, 64, 128);
    if (Math.random() < 0.3) { x.fillStyle = 'rgba(255,255,255,0.13)'; x.fillRect(ox + 4, oy + 66, 56, 44); }
  }
  x.fillStyle = 'rgba(255,255,255,0.11)';
  x.beginPath(); x.moveTo(60, 0); x.lineTo(130, 0); x.lineTo(40, 256); x.lineTo(-30, 256); x.fill();
  x.fillStyle = st.mull;
  for (let px = 0; px <= 4; px++) x.fillRect(px * 64 - 2, 0, 4, H);
  for (let fy = 0; fy <= 2; fy++) x.fillRect(0, fy * 128 - 5, W, 10);
  for (let fy = 0; fy < 2; fy++) x.fillRect(0, fy * 128 + 94, W, 2);
  return mkTex(c);
}
function paintPanels(st) {
  const W = 256, H = 256, c = cv(W, H), x = c.getContext('2d');
  x.fillStyle = st.wall; x.fillRect(0, 0, W, H); speckle(x, W, H, 8);
  for (let fy = 0; fy < 2; fy++) {
    const oy = fy * 128;
    const g = x.createLinearGradient(0, oy + 36, 0, oy + 98);
    g.addColorStop(0, '#5e7186'); g.addColorStop(1, st.g2);
    x.fillStyle = g; x.fillRect(0, oy + 36, W, 62);
    x.fillStyle = 'rgba(0,0,0,0.12)'; x.fillRect(0, oy + 98, W, 3);
  }
  x.fillStyle = st.mull; for (let px = 0; px < W; px += 32) x.fillRect(px, 0, 5, H);
  return mkTex(c);
}

function paintGround(st) {
  const W = 256, H = 170, c = cv(W, H), x = c.getContext('2d');
  const kind = st.ground;
  const wall = st.wall || '#cfd4d8';
  x.fillStyle = kind === 'lobby' ? '#c9ced2' : shade(wall, -0.05); x.fillRect(0, 0, W, H);
  if (st.kind === 'stone' || kind === 'portico') { x.fillStyle = shade(wall, -0.12); for (let yy = 10; yy < H; yy += 14) x.fillRect(0, yy, W, 2); }
  speckle(x, W, H, 12);
  for (let b = 0; b < 2; b++) {
    const ox = b * 128;
    if (kind === 'shop') {
      const fr = Math.random() < 0.5 ? '#2c2a27' : shade(wall, -0.45);
      x.fillStyle = shade(wall, -0.25); x.fillRect(ox + 8, 8, 112, 24);
      x.fillStyle = fr; x.fillRect(ox + 12, 38, 104, 120);
      const g = x.createLinearGradient(ox, 44, ox + 90, 150);
      g.addColorStop(0, '#8a98a3'); g.addColorStop(0.35, '#3a4652'); g.addColorStop(1, '#20262c');
      x.fillStyle = g; x.fillRect(ox + 18, 44, 92, 108);
      x.fillStyle = 'rgba(255,230,180,0.22)'; x.fillRect(ox + 22, 96, 84, 52);
      if (b === 1) { x.fillStyle = fr; x.fillRect(ox + 72, 44, 4, 108); }
    } else if (kind === 'arch' || kind === 'portico') {
      const deep = kind === 'portico';
      x.fillStyle = shade(wall, 0.15); x.fillRect(ox, 0, 16, H); x.fillRect(ox + 112, 0, 16, H);
      x.fillStyle = deep ? '#2a2622' : '#2f3740';
      x.beginPath(); x.moveTo(ox + 22, 158); x.lineTo(ox + 22, 70); x.arc(ox + 64, 70, 42, Math.PI, 0); x.lineTo(ox + 106, 158); x.closePath(); x.fill();
      if (deep) {
        const g = x.createLinearGradient(0, 30, 0, 158); g.addColorStop(0, 'rgba(0,0,0,0.0)'); g.addColorStop(1, 'rgba(255,220,170,0.25)');
        x.fillStyle = g; x.fillRect(ox + 30, 60, 68, 98);
      } else {
        x.strokeStyle = st.frame; x.lineWidth = 3;
        x.beginPath(); x.arc(ox + 64, 70, 42, Math.PI, 0); x.stroke();
        for (let a = 1; a < 6; a++) { const an = Math.PI + (a * Math.PI) / 6; x.beginPath(); x.moveTo(ox + 64, 70); x.lineTo(ox + 64 + Math.cos(an) * 42, 70 + Math.sin(an) * 42); x.stroke(); }
        x.fillStyle = 'rgba(255,225,170,0.2)'; x.fillRect(ox + 26, 74, 76, 84);
      }
    } else if (kind === 'osteria') {
      x.fillStyle = '#4b2e1b'; x.fillRect(ox + 10, 30, 108, 128);
      const g = x.createLinearGradient(0, 36, 0, 152); g.addColorStop(0, '#f4c06a'); g.addColorStop(1, '#a8592a');
      x.fillStyle = g; x.fillRect(ox + 16, 36, 96, 116);
      x.fillStyle = '#4b2e1b';
      for (let k = 1; k < 4; k++) x.fillRect(ox + 16 + k * 24, 36, 3, 116);
      for (let k = 1; k < 4; k++) x.fillRect(ox + 16, 36 + k * 29, 96, 3);
      x.fillStyle = '#20402c'; x.fillRect(ox + 6, 6, 116, 20);
    } else if (kind === 'lobby') {
      const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#e7eef3'); g.addColorStop(1, '#8ea3b5');
      x.fillStyle = g; x.fillRect(ox + 4, 18, 120, 140);
      x.fillStyle = 'rgba(255,250,235,0.35)'; x.fillRect(ox + 8, 110, 112, 46);
      x.fillStyle = '#2b3640'; for (let k = 0; k <= 4; k++) x.fillRect(ox + 4 + k * 30, 18, 3, 140); x.fillRect(ox, 10, 128, 9);
    }
  }
  x.fillStyle = st.plinth || '#8c8884'; x.fillRect(0, H - 12, W, 12);
  return mkTex(c);
}

export function facadeTextures(name) {
  const st = FACADE[name];
  return { upper: paintUpper(st), ground: paintGround(st) };
}

// ---------- Pavimentazioni ----------
function paintPave() {
  const S = 512, c = cv(S, S), x = c.getContext('2d');
  x.fillStyle = '#4b4845'; x.fillRect(0, 0, S, S);
  const rows = 26, rh = S / rows;
  for (let r = 0; r < rows; r++) {
    let px = -(r % 2) * 14;
    while (px < S) {
      const w = 22 + Math.random() * 14;
      const base = 112 + Math.random() * 38, warm = Math.random() * 12;
      const col = `rgb(${base + warm | 0},${base + warm * 0.6 | 0},${base - warm * 0.3 | 0})`;
      for (const off of [0, -S, S]) {
        x.fillStyle = col; rr(x, px + off + 1.5, r * rh + 1.5, w - 3, rh - 3, 4); x.fill();
        x.fillStyle = 'rgba(255,255,255,0.07)'; x.fillRect(px + off + 4, r * rh + 3, w - 8, 3);
      }
      px += w;
    }
  }
  speckle(x, S, S, 16);
  return mkTex(c);
}
function paintSlabs(S, rowH, colW, base, joint, amp) {
  const c = cv(S, S), x = c.getContext('2d');
  x.fillStyle = joint; x.fillRect(0, 0, S, S);
  const [r0, g0, b0] = hex2(base);
  for (let r = 0; r < S / rowH; r++) {
    const off = (r % 2) * (colW / 2);
    for (let px = -colW + off; px < S; px += colW) {
      const t = (Math.random() - 0.5) * amp;
      x.fillStyle = `rgb(${r0 + t | 0},${g0 + t | 0},${b0 + t | 0})`;
      x.fillRect(px + 1.5, r * rowH + 1.5, colW - 3, rowH - 3);
    }
  }
  speckle(x, S, S, 22);
  return mkTex(c);
}
function paintTerrazzo() {
  const S = 256, c = cv(S, S), x = c.getContext('2d');
  x.fillStyle = '#a99f8d'; x.fillRect(0, 0, S, S);
  const cols = ['#e4ddd0', '#4a4440', '#8b4d39', '#6f7a6a', '#cdbd9f'];
  for (let k = 0; k < 2600; k++) { x.fillStyle = cols[k % cols.length]; const s = 1 + Math.random() * 3; x.fillRect(Math.random() * S, Math.random() * S, s, s * (0.6 + Math.random())); }
  x.fillStyle = 'rgba(80,70,60,0.35)'; x.fillRect(0, 0, S, 2); x.fillRect(0, 0, 2, S);
  return mkTex(c);
}
function paintMosaic() {
  // pavimento a mosaico della Galleria: lastre color crema, rosoni con la stella a otto punte,
  // fasce rosse a greca tra i riquadri (la texture si ripete senza giunte: 512 px = 4 m, un riquadro = 2 m)
  const S = 512, P = 256, c = cv(S, S), x = c.getContext('2d');
  x.fillStyle = '#eee4cf'; x.fillRect(0, 0, S, S);
  for (let gy = 0; gy < 2; gy++) for (let gx = 0; gx < 2; gx++) {
    const ox = gx * P, oy = gy * P, cx = ox + P / 2, cy = oy + P / 2, alt = (gx + gy) % 2;
    x.fillStyle = '#e4d6bb'; x.fillRect(ox + 34, oy + 34, P - 68, P - 68);
    x.strokeStyle = '#6f5f4e'; x.lineWidth = 3; x.strokeRect(ox + 34, oy + 34, P - 68, P - 68);
    x.fillStyle = '#7d8a91';
    for (const [qx, qy] of [[ox + 34, oy + 34], [ox + P - 34, oy + 34], [ox + 34, oy + P - 34], [ox + P - 34, oy + P - 34]]) { x.beginPath(); x.arc(qx, qy, 14, 0, Math.PI * 2); x.fill(); }
    x.fillStyle = '#5c676e'; x.beginPath(); x.arc(cx, cy, 84, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#f2e9d6'; x.beginPath(); x.arc(cx, cy, 73, 0, Math.PI * 2); x.fill();
    x.fillStyle = alt ? '#9e4836' : '#c49e5a';
    x.beginPath(); for (let k = 0; k < 16; k++) { const r = k % 2 ? 31 : 68, an = (k / 16) * Math.PI * 2 + Math.PI / 8; x.lineTo(cx + Math.cos(an) * r, cy + Math.sin(an) * r); } x.closePath(); x.fill();
    x.fillStyle = alt ? '#c49e5a' : '#9e4836'; x.beginPath(); x.arc(cx, cy, 21, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#2b2622'; x.beginPath(); x.arc(cx, cy, 6, 0, Math.PI * 2); x.fill();
  }
  // fasce a greca centrate sui bordi dei riquadri (anche sul bordo della texture, per la ripetizione)
  for (const pos of [0, P, S]) {
    x.fillStyle = '#86392b'; x.fillRect(pos - 12, 0, 24, S); x.fillRect(0, pos - 12, S, 24);
  }
  x.fillStyle = '#efe4cc';
  for (const pos of [0, P, S]) for (let k = 4; k < S; k += 16) { x.fillRect(pos - 4, k, 8, 8); x.fillRect(k, pos - 4, 8, 8); }
  x.fillStyle = '#231f1c';
  for (const pos of [0, P, S]) for (const e of [-12, 10]) { x.fillRect(pos + e, 0, 2, S); x.fillRect(0, pos + e, S, 2); }
  // tessere: una trama fine appena visibile
  x.fillStyle = 'rgba(60,40,20,0.05)';
  for (let k = 0; k < S; k += 6) { x.fillRect(k, 0, 1, S); x.fillRect(0, k, S, 1); }
  speckle(x, S, S, 12);
  return mkTex(c);
}
function paintWater() {
  const S = 256, c = cv(S, S), x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, S, S); g.addColorStop(0, '#2d6265'); g.addColorStop(1, '#3a7473');
  x.fillStyle = g; x.fillRect(0, 0, S, S);
  for (let k = 0; k < 90; k++) {
    const px = Math.random() * S, py = Math.random() * S, w = 18 + Math.random() * 40;
    x.strokeStyle = Math.random() < 0.6 ? 'rgba(220,240,235,0.22)' : 'rgba(10,40,40,0.25)'; x.lineWidth = 1.5;
    for (const ox of [0, -S, S]) for (const oy of [0, -S, S]) {
      x.beginPath(); x.moveTo(px + ox, py + oy);
      x.quadraticCurveTo(px + ox + w / 2, py + oy - 4, px + ox + w, py + oy); x.stroke();
    }
  }
  return mkTex(c);
}
function paintDirt() {
  const S = 128, c = cv(S, S), x = c.getContext('2d');
  x.fillStyle = '#5e4431'; x.fillRect(0, 0, S, S);
  for (let k = 0; k < 160; k++) { x.fillStyle = Math.random() < 0.5 ? '#46321f' : '#7a5c43'; const s = 2 + Math.random() * 5; x.fillRect(Math.random() * S, Math.random() * S, s, s); }
  speckle(x, S, S, 30);
  return mkTex(c);
}
function paintBrick() {
  const S = 256, c = cv(S, S), x = c.getContext('2d');
  x.fillStyle = '#c99a83'; x.fillRect(0, 0, S, S);
  for (let r = 0; r < S / 8; r++) {
    const off = (r % 2) * 10;
    for (let bx = -20 + off; bx < S; bx += 20) { x.fillStyle = shade('#a5583e', (Math.random() - 0.5) * 0.3); x.fillRect(bx + 1, r * 8 + 1, 18, 6); }
  }
  speckle(x, S, S, 16);
  return mkTex(c);
}
function paintMetroWall() {
  const W = 256, H = 384, c = cv(W, H), x = c.getContext('2d');
  x.fillStyle = '#e8e1d2'; x.fillRect(0, 0, W, H);
  x.fillStyle = '#cfc6b4';
  for (let yy = 0; yy < H; yy += 16) x.fillRect(0, yy, W, 1.5);
  for (let xx = 0; xx < W; xx += 32) x.fillRect(xx, 0, 1.5, H);
  speckle(x, W, H, 10);
  x.fillStyle = '#138a45'; x.fillRect(0, 222, W, 30);
  x.fillStyle = '#f4f0e8'; x.fillRect(0, 218, W, 3); x.fillRect(0, 253, W, 3);
  x.fillStyle = '#3b3b3d'; x.fillRect(0, 336, W, 48);
  x.fillStyle = '#ffd21f'; x.fillRect(0, 380, W, 4);
  return mkTex(c);
}
function paintMetroCeil() {
  const S = 256, c = cv(S, S), x = c.getContext('2d');
  x.fillStyle = '#6a6a70'; x.fillRect(0, 0, S, S);
  x.fillStyle = '#48484d'; for (let k = 0; k <= 4; k++) { x.fillRect(k * 64, 0, 3, S); x.fillRect(0, k * 64, S, 3); }
  speckle(x, S, S, 10);
  return mkTex(c);
}
function paintGalleria() {
  const W = 256, H = 768, c = cv(W, H), x = c.getContext('2d');
  x.fillStyle = '#e6d0a0'; x.fillRect(0, 0, W, H); speckle(x, W, H, 10);
  const wh = '#f8f0dc', gold = '#c49a45';
  x.fillStyle = wh; x.fillRect(0, 0, 16, H); x.fillRect(W - 16, 0, 16, H);
  x.fillStyle = gold; x.fillRect(16, 586, 224, 176);
  const g = x.createLinearGradient(0, 600, 0, 760); g.addColorStop(0, '#3c4650'); g.addColorStop(1, '#1d2329');
  x.fillStyle = g; x.fillRect(24, 620, 208, 142);
  x.fillStyle = 'rgba(255,225,170,0.3)'; x.fillRect(30, 690, 196, 70);
  x.fillStyle = '#1f2a24'; x.fillRect(24, 594, 208, 22);
  x.fillStyle = wh; x.fillRect(0, 560, W, 12);
  for (let k = 0; k < 3; k++) { x.fillStyle = wh; x.fillRect(38 + k * 66, 520, 48, 34); x.fillStyle = '#2b333b'; x.fillRect(44 + k * 66, 525, 36, 26); }
  x.fillStyle = wh; x.fillRect(0, 500, W, 10);
  const arch = (cx, top, w, h) => {
    x.fillStyle = wh; x.beginPath(); x.moveTo(cx - w / 2 - 7, top + h + 7); x.lineTo(cx - w / 2 - 7, top + w / 2); x.arc(cx, top + w / 2, w / 2 + 7, Math.PI, 0); x.lineTo(cx + w / 2 + 7, top + h + 7); x.fill();
    const gg = x.createLinearGradient(0, top, 0, top + h); gg.addColorStop(0, '#5f6e7a'); gg.addColorStop(1, '#232a31');
    x.fillStyle = gg; x.beginPath(); x.moveTo(cx - w / 2, top + h); x.lineTo(cx - w / 2, top + w / 2); x.arc(cx, top + w / 2, w / 2, Math.PI, 0); x.lineTo(cx + w / 2, top + h); x.fill();
  };
  arch(128, 330, 86, 160);
  x.fillStyle = wh; x.fillRect(40, 470, 176, 8);
  for (let k = 0; k < 14; k++) x.fillRect(44 + k * 12, 446, 5, 24);
  arch(128, 170, 64, 110);
  x.fillStyle = wh; x.fillRect(0, 148, W, 14); x.fillRect(0, 118, W, 8);
  for (let k = 0; k < 3; k++) { x.strokeStyle = gold; x.lineWidth = 4; x.beginPath(); x.arc(52 + k * 76, 80, 18, 0, Math.PI * 2); x.stroke(); }
  x.fillStyle = wh; x.fillRect(0, 30, W, 8);
  for (let k = 0; k < 21; k++) x.fillRect(4 + k * 12, 6, 5, 24);
  x.fillRect(0, 0, W, 6);
  return mkTex(c);
}
function paintDuomo() {
  const S = 256, c = cv(S, S), x = c.getContext('2d');
  // marmo di Candoglia: bianco caldo con nuvole rosate e grigie (si ripete senza giunte)
  const base = '#f5efe8';
  x.fillStyle = base; x.fillRect(0, 0, S, S);
  for (let k = 0; k < 28; k++) {
    const px = Math.random() * S, py = Math.random() * S, r = 18 + Math.random() * 46;
    const col = Math.random() < 0.6 ? '226,186,176' : '196,192,188';
    for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) {
      const g = x.createRadialGradient(px + ox, py + oy, 0, px + ox, py + oy, r);
      g.addColorStop(0, `rgba(${col},0.18)`); g.addColorStop(1, `rgba(${col},0)`);
      x.fillStyle = g; x.fillRect(px + ox - r, py + oy - r, 2 * r, 2 * r);
    }
  }
  speckle(x, S, S, 7);
  // corsi dei conci: giunti orizzontali appena accennati
  for (let y = 0; y < S; y += 16) { x.fillStyle = 'rgba(160,140,120,0.16)'; x.fillRect(0, y, S, 1); x.fillStyle = 'rgba(255,255,255,0.3)'; x.fillRect(0, y + 1, S, 1); }
  // archetti ciechi: lesene sottili che finiscono a sesto acuto, il "pizzo" del Duomo (ombra a destra, luce a sinistra)
  for (let col = 0; col < 8; col++) for (const top of [10, 138]) {
    const cx = col * 32 + 16, h = 110;
    x.strokeStyle = 'rgba(140,118,100,0.42)'; x.lineWidth = 2;
    x.beginPath(); x.moveTo(cx + 11, top + h); x.lineTo(cx + 11, top + 22); x.quadraticCurveTo(cx + 11, top + 6, cx, top); x.quadraticCurveTo(cx - 11, top + 6, cx - 11, top + 22); x.lineTo(cx - 11, top + h); x.stroke();
    x.strokeStyle = 'rgba(255,255,255,0.75)'; x.lineWidth = 1.5;
    x.beginPath(); x.moveTo(cx - 9.3, top + h); x.lineTo(cx - 9.3, top + 22); x.quadraticCurveTo(cx - 9.3, top + 8, cx, top + 2.6); x.stroke();
    x.fillStyle = 'rgba(150,128,110,0.32)'; x.beginPath(); x.arc(cx, top + 17, 3.6, 0, Math.PI * 2); x.fill();
  }
  x.fillStyle = 'rgba(150,130,110,0.25)'; x.fillRect(0, 124, S, 3); x.fillStyle = 'rgba(255,255,255,0.5)'; x.fillRect(0, 127, S, 2);
  // angolo liscio per i dettagli senza disegno
  x.fillStyle = base; x.fillRect(0, S - 8, 8, 8);
  return mkTex(c);
}

// ---------- Elementi con trasparenza ----------
function paintFence() {
  const S = 128, c = cv(S, S), x = c.getContext('2d');
  x.fillStyle = '#ff6f1a'; x.fillRect(0, 0, S, S);
  x.globalCompositeOperation = 'destination-out';
  for (let r = 0; r < 8; r++) for (let k = 0; k < 6; k++) {
    x.beginPath(); x.ellipse(k * 22 + (r % 2) * 11 + 6, r * 16 + 8, 8, 5, 0, 0, Math.PI * 2); x.fill();
  }
  x.globalCompositeOperation = 'source-over';
  return mkTex(c);
}
function paintRailing() {
  const W = 64, H = 64, c = cv(W, H), x = c.getContext('2d');
  x.fillStyle = '#262626'; x.fillRect(0, 0, W, 5); x.fillRect(0, H - 6, W, 6);
  for (let k = 0; k < W; k += 8) x.fillRect(k + 3, 0, 2.2, H);
  x.strokeStyle = '#262626'; x.lineWidth = 1.6;
  for (let k = 0; k < W; k += 16) { x.beginPath(); x.arc(k + 8, 14, 4, 0, Math.PI * 2); x.stroke(); }
  return mkTex(c);
}
function paintVault() {
  const S = 256, c = cv(S, S), x = c.getContext('2d');
  x.fillStyle = 'rgba(214,232,240,0.30)'; x.fillRect(0, 0, S, S);
  x.fillStyle = 'rgba(40,42,38,0.95)';
  for (let k = 0; k < S; k += 32) { x.fillRect(k, 0, 3, S); x.fillRect(0, k, S, 3); }
  x.fillRect(0, 0, 6, S); x.fillRect(0, 0, S, 6);
  return mkTex(c);
}
function radial(c0, c1) {
  const S = 64, c = cv(S, S), x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, c0); g.addColorStop(1, c1);
  x.fillStyle = g; x.fillRect(0, 0, S, S);
  return mkTex(c, { repeat: false });
}

// ---------- Atlante insegne ----------
export const SIGN = {
  BAR: 0, PANETTERIA: 1, FARMACIA: 2, TABACCHI: 3, PIZZERIA: 4, GELATERIA: 5, OTTICA: 6, LIBRERIA: 7,
  ALIMENTARI: 8, OSTERIA: 9, TRATTORIA: 10, CAFFE: 11, PASTICCERIA: 12, EDICOLA: 13, VINI: 14, PARRUCCHIERE: 15,
  LAVORI: 16, METRO: 17, USCITA: 18, DUOMO: 19, CAIROLI: 20, CORDUSIO: 21, AWN_R: 22, AWN_G: 23,
  AWN_B: 24, AWN_Y: 25, P1: 26, P2: 27, P3: 28, P4: 29, CARD: 30, SFAMO: 31,
  TRAM: 32, CAPOLINEA: 33, FERMATA: 34, ATTENTI: 35, LINEA: 36,
};
const SIGN_DEF = [
  ['BAR', '#1f5a3d', '#f6efd8'], ['PANETTERIA', '#7a4a24', '#f8e9cc'], ['FARMACIA', '#ffffff', '#1d8a3e', 'cross'], ['TABACCHI', '#1c2f6b', '#ffffff', 'T'],
  ['PIZZERIA', '#a5262c', '#fff3d6'], ['GELATERIA', '#f3c6d2', '#6b2c3f'], ['OTTICA', '#111111', '#e9e9e9'], ['LIBRERIA', '#2d3b56', '#f2e8d0'],
  ['ALIMENTARI', '#e9d9b0', '#5a3b1d'], ['OSTERIA', '#4a2c1a', '#f1dfb8'], ['TRATTORIA', '#6b1f22', '#f6e7c8'], ['CAFFÈ', '#2b1a12', '#e8c98a'],
  ['PASTICCERIA', '#f6e3d6', '#8b3a4b'], ['EDICOLA', '#2a5a7a', '#ffffff'], ['VINI', '#5a1a2a', '#f0d9a8'], ['PARRUCCHIERE', '#151515', '#f0c0d8'],
  ['LAVORI IN CORSO', '#ffd21f', '#111111', 'stripes'], ['M', '#d8261c', '#ffffff', 'metro'], ['USCITA', '#1d1d1d', '#ffffff', 'arrow'], ['DUOMO', '#d8261c', '#ffffff', 'station'],
  ['CAIROLI', '#d8261c', '#ffffff', 'station'], ['CORDUSIO', '#d8261c', '#ffffff', 'station'], ['', '#c62f2f', '#f5efe4', 'awning'], ['', '#2f6b45', '#f5efe4', 'awning'],
  ['', '#2b4f87', '#f5efe4', 'awning'], ['', '#c79a3c', '#f5efe4', 'awning'], ['CONCERTO', '#e8487f', '#1b1030', 'poster'], ['SALDI', '#ffd21f', '#c4161c', 'poster'],
  ['MOSTRA', '#2b4f87', '#f2ede3', 'poster'], ['APERITIVO', '#17a398', '#fff6e0', 'poster'], ['ABBONAMENTO', '#ffffff', '#d8261c', 'card'], ['SFAMO', '#e2482d', '#ffffff', 'logo'],
  ['TRAM', '#ee7d22', '#ffffff', 'tram'], ['CAPOLINEA', '#ffd21f', '#1d1d1d', 'tram'], ['FERMATA', '#ffd21f', '#1d1d1d', 'tram'], ['ATTENTI AL TRAM', '#ffd21f', '#111111', 'stripes'],
  ['1  DUOMO', '#0d0d0d', '#ffae2b', 'led'],
];
const SIGN_ROWS = Math.ceil(SIGN_DEF.length / 4);
function paintSigns() {
  const W = 1024, H = 64 * SIGN_ROWS, c = cv(W, H), x = c.getContext('2d');
  SIGN_DEF.forEach((d, i) => {
    const [txt, bg, fg, kind] = d;
    const ox = (i % 4) * 256, oy = Math.floor(i / 4) * 64;
    x.save(); x.beginPath(); x.rect(ox, oy, 256, 64); x.clip();
    x.fillStyle = bg; x.fillRect(ox, oy, 256, 64);
    if (kind === 'awning') {
      for (let k = 0; k < 256; k += 32) { x.fillStyle = fg; x.fillRect(ox + k, oy, 16, 64); }
      x.restore(); return;
    }
    if (kind === 'stripes') {
      for (let k = -64; k < 256; k += 28) { x.fillStyle = '#111'; x.beginPath(); x.moveTo(ox + k, oy + 64); x.lineTo(ox + k + 14, oy + 64); x.lineTo(ox + k + 34, oy + 52); x.lineTo(ox + k + 20, oy + 52); x.fill(); }
      x.fillStyle = bg; x.fillRect(ox, oy + 6, 256, 44);
    }
    if (kind === 'poster') {
      x.fillStyle = fg; x.globalAlpha = 0.25;
      x.beginPath(); x.arc(ox + 200, oy + 30, 40, 0, Math.PI * 2); x.fill(); x.globalAlpha = 1;
    }
    if (kind === 'card') {
      x.fillStyle = '#d8261c'; x.fillRect(ox, oy, 256, 16); x.fillStyle = '#ffd21f'; x.fillRect(ox, oy + 48, 256, 16);
      x.fillStyle = '#d8261c'; x.fillRect(ox + 10, oy + 20, 26, 26);
      x.fillStyle = '#fff'; x.font = '900 22px Arial Black, Arial'; x.fillText('M', ox + 13, oy + 42);
      x.fillStyle = fg; fitText(x, txt, 190, 22); x.textBaseline = 'middle'; x.fillText(txt, ox + 46, oy + 33);
      x.restore(); return;
    }
    if (kind === 'led') {
      // indicatore di linea del tram: testo arancione a matrice di puntini
      x.fillStyle = fg; x.textBaseline = 'middle'; x.textAlign = 'center';
      fitText(x, txt, 236, 46, 'Arial Black, Arial, Helvetica, sans-serif', '900');
      x.shadowColor = fg; x.shadowBlur = 8; x.fillText(txt, ox + 128, oy + 35); x.shadowBlur = 0;
      x.fillStyle = 'rgba(0,0,0,0.6)';
      for (let k = 0; k < 256; k += 4) x.fillRect(ox + k, oy, 1.6, 64);
      for (let k = 0; k < 64; k += 4) x.fillRect(ox, oy + k, 256, 1.6);
      x.textAlign = 'left'; x.restore(); return;
    }
    if (kind === 'metro') {
      x.fillStyle = '#fff'; x.font = '900 48px Arial Black, Arial'; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText('M', ox + 128, oy + 34); x.textAlign = 'left'; x.restore(); return;
    }
    let left = ox + 14, maxW = 228;
    if (kind === 'cross') { x.fillStyle = fg; x.fillRect(ox + 16, oy + 24, 36, 14); x.fillRect(ox + 27, oy + 13, 14, 36); left = ox + 62; maxW = 180; }
    if (kind === 'T') { x.fillStyle = '#fff'; x.font = '900 46px Georgia, serif'; x.fillText('T', ox + 14, oy + 49); left = ox + 56; maxW = 186; }
    if (kind === 'logo') {
      x.fillStyle = '#ffd21f'; x.beginPath(); x.moveTo(ox + 30, oy + 8); x.lineTo(ox + 16, oy + 36); x.lineTo(ox + 30, oy + 36); x.lineTo(ox + 22, oy + 58); x.lineTo(ox + 44, oy + 26); x.lineTo(ox + 31, oy + 26); x.closePath(); x.fill();
      left = ox + 54; maxW = 190;
    }
    if (kind === 'tram') {
      // pittogramma del tram
      x.fillStyle = fg; x.beginPath(); x.moveTo(ox + 18, oy + 18); x.arcTo(ox + 54, oy + 18, ox + 54, oy + 48, 6); x.arcTo(ox + 54, oy + 48, ox + 12, oy + 48, 6); x.arcTo(ox + 12, oy + 48, ox + 12, oy + 18, 6); x.arcTo(ox + 12, oy + 18, ox + 54, oy + 18, 6); x.closePath(); x.fill();
      x.fillStyle = bg; for (let k = 0; k < 3; k++) x.fillRect(ox + 17 + k * 12, oy + 23, 8, 9);
      x.fillStyle = fg; x.fillRect(ox + 31, oy + 9, 3, 9); x.fillRect(ox + 24, oy + 8, 17, 3);
      x.beginPath(); x.arc(ox + 22, oy + 51, 4, 0, Math.PI * 2); x.arc(ox + 44, oy + 51, 4, 0, Math.PI * 2); x.fill();
      left = ox + 64; maxW = 180;
    }
    if (kind === 'arrow') { x.fillStyle = '#ffffff'; x.beginPath(); x.moveTo(ox + 214, oy + 18); x.lineTo(ox + 242, oy + 32); x.lineTo(ox + 214, oy + 46); x.fill(); x.fillRect(ox + 190, oy + 27, 26, 10); maxW = 168; }
    if (kind === 'station') { x.fillStyle = '#ffffff'; x.fillRect(ox, oy + 8, 256, 2); x.fillRect(ox, oy + 54, 256, 2); }
    x.fillStyle = fg; x.textBaseline = 'middle';
    const font = kind === 'station' || kind === 'arrow' ? 'Helvetica, Arial, sans-serif' : (i % 3 === 0 ? 'Georgia, Times, serif' : 'Arial Black, Arial, Helvetica, sans-serif');
    fitText(x, txt, maxW, 34, font, kind === 'station' ? '700' : '900');
    x.fillText(txt, left, oy + 34);
    if (kind === 'poster') { x.font = '700 13px Arial'; x.fillText('MILANO · ORE 21', left, oy + 56); }
    x.restore();
  });
  return mkTex(c);
}
export function signUV(i) {
  const col = i % 4, row = Math.floor(i / 4);
  const e = 1.5 / 1024, f = 1.5 / (64 * SIGN_ROWS);
  return [col / 4 + e, 1 - (row + 1) / SIGN_ROWS + f, (col + 1) / 4 - e, 1 - row / SIGN_ROWS - f];
}

// ---------- Skyline lontano ----------
function paintSkyline() {
  const W = 2048, H = 256, c = cv(W, H), x = c.getContext('2d');
  x.fillStyle = '#ffffff';
  const base = H;
  const rect = (px, w, h) => { for (const o of [0, -W]) x.fillRect(px + o, base - h, w, h); };
  for (let px = 0; px < W; px += 18 + Math.random() * 30) rect(px, 20 + Math.random() * 40, 30 + Math.random() * 50);
  const shape = (pts, ox) => { for (const o of [0, -W]) { x.beginPath(); x.moveTo(ox + o + pts[0][0], base - pts[0][1]); for (const p of pts) x.lineTo(ox + o + p[0], base - p[1]); x.closePath(); x.fill(); } };
  shape([[0, 0], [0, 150], [5, 150], [5, 215], [8, 222], [11, 215], [11, 150], [30, 150], [30, 0]], 300);
  shape([[0, 0], [6, 0], [6, 120], [0, 128], [0, 175], [44, 175], [44, 128], [38, 120], [38, 0]], 560);
  shape([[0, 0], [0, 170], [24, 178], [24, 0]], 820);
  shape([[0, 0], [0, 140], [8, 150], [14, 190], [16, 240], [18, 190], [24, 150], [32, 140], [32, 0]], 1050);
  shape([[0, 0], [0, 165], [4, 168], [26, 168], [30, 165], [30, 0]], 1210);
  shape([[0, 0], [2, 140], [10, 172], [20, 172], [28, 140], [30, 0]], 1260);
  shape([[0, 0], [0, 125], [26, 125], [26, 0]], 1450); shape([[0, 0], [0, 100], [22, 100], [22, 0]], 1482);
  for (let k = 0; k < 14; k++) shape([[0, 0], [0, 80], [3, 98], [6, 80], [6, 0]], 1700 + k * 9);
  shape([[0, 0], [0, 95], [120, 95], [120, 0]], 1690);
  return mkTex(c, { repeat: true });
}

// telo mimetico (si ripete senza cuciture): verde oliva con macchie sabbia, verde scuro, marrone e quasi nero
function paintCamo() {
  const S = 256, c = cv(S, S), x = c.getContext('2d');
  x.fillStyle = '#69734a'; x.fillRect(0, 0, S, S);
  const cols = ['#8d8a5e', '#47522f', '#6b5639', '#2c3221'];
  for (const [ci, n, r0, r1] of [[0, 8, 16, 30], [1, 11, 14, 28], [2, 9, 11, 24], [3, 11, 6, 13]]) {
    x.fillStyle = cols[ci];
    for (let k = 0; k < n; k++) {
      const cx = Math.random() * S, cy = Math.random() * S;
      const bl = Array.from({ length: 4 + Math.floor(Math.random() * 4) }, () => [(Math.random() - 0.5) * r1 * 1.8, (Math.random() - 0.5) * r1, r0 + Math.random() * (r1 - r0)]);
      for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) {
        x.beginPath();
        for (const [dx, dy, r] of bl) { x.moveTo(cx + ox + dx + r * 0.62, cy + oy + dy); x.ellipse(cx + ox + dx, cy + oy + dy, r * 0.62, r * 0.42, Math.random() * 3, 0, Math.PI * 2); }
        x.fill();
      }
    }
  }
  speckle(x, S, S, 10);
  return mkTex(c, { repeat: true });
}
// fermate della M2: fascia verde con il nome bianco al centro, una riga per fermata
export const STATION_ROWS = 8;
function paintStations() {
  const W = 1024, RH = 64, c = cv(W, RH * STATION_ROWS), x = c.getContext('2d');
  STATIONS.forEach((n, i) => {
    const y = i * RH;
    // stessa striscia verde con i filetti bianchi della parete, il nome nel mezzo
    x.fillStyle = '#138a45'; x.fillRect(0, y, W, RH);
    x.fillStyle = '#f4f0e8'; x.fillRect(0, y, W, 5); x.fillRect(0, y + RH - 5, W, 5);
    x.fillStyle = '#ffffff'; x.font = '800 34px "Helvetica Neue", Helvetica, Arial, sans-serif';
    x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(n, W / 2, y + RH / 2 + 1, W * 0.44);
  });
  return mkTex(c, { repeat: false });
}
export function stationUV(i) { const f = 0.5 / (64 * STATION_ROWS); return [0, 1 - (i + 1) / STATION_ROWS + f, 1, 1 - i / STATION_ROWS - f]; }
// balza del gazebo dei soldati: verde oliva con cuciture, al centro uno stemma (scudo con la stelletta,
// rami d'alloro) e ai lati due piccoli tricolori. Nessuna scritta.
function paintEmblem() {
  const W = 640, H = 100, c = cv(W, H), x = c.getContext('2d');
  x.fillStyle = '#5c663c'; x.fillRect(0, 0, W, H);
  x.fillStyle = '#3f472a'; x.fillRect(0, 0, W, 7); x.fillRect(0, H - 8, W, 8);
  x.strokeStyle = 'rgba(232,226,190,0.4)'; x.lineWidth = 1.5; x.setLineDash([7, 6]);
  x.beginPath(); x.moveTo(0, 12); x.lineTo(W, 12); x.moveTo(0, H - 13); x.lineTo(W, H - 13); x.stroke(); x.setLineDash([]);
  const cx = W / 2, cy = H / 2 + 1;
  // rami d'alloro
  for (const sd of [-1, 1]) {
    x.strokeStyle = '#c9a646'; x.lineWidth = 2.5; x.beginPath();
    x.moveTo(cx + sd * 8, cy + 30); x.quadraticCurveTo(cx + sd * 46, cy + 22, cx + sd * 44, cy - 26); x.stroke();
    for (let k = 0; k < 6; k++) {
      const u = k / 5, px = cx + sd * (12 + 34 * u - 4 * u * u), py = cy + 27 - 50 * u * u - 6 * u;
      x.fillStyle = k % 2 ? '#b8963c' : '#d8b851';
      for (const o of [-1, 1]) { x.beginPath(); x.ellipse(px + sd * o * 6, py - 2, 7.5, 3.2, sd * (o > 0 ? -0.9 : 0.5) - 0.2, 0, Math.PI * 2); x.fill(); }
    }
  }
  // scudo
  const sw = 26, top = cy - 34, mid = cy + 6, bot = cy + 36;
  const shield = () => { x.beginPath(); x.moveTo(cx - sw, top); x.lineTo(cx + sw, top); x.lineTo(cx + sw, mid); x.quadraticCurveTo(cx + sw, bot - 10, cx, bot); x.quadraticCurveTo(cx - sw, bot - 10, cx - sw, mid); x.closePath(); };
  shield(); x.fillStyle = '#1f2b1c'; x.fill(); x.lineWidth = 4.5; x.strokeStyle = '#d6b24a'; x.stroke();
  shield(); x.lineWidth = 1.5; x.strokeStyle = '#7d6420'; x.stroke();
  // stelletta a cinque punte
  x.beginPath();
  for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, r = k % 2 ? 7.5 : 18; x.lineTo(cx + Math.cos(a) * r, cy - 3 + Math.sin(a) * r); }
  x.closePath(); x.fillStyle = '#f3efe2'; x.fill(); x.lineWidth = 1.5; x.strokeStyle = '#9b8a52'; x.stroke();
  // due piccoli tricolori ai lati dello stemma
  for (const sd of [-1, 1]) {
    const fx = cx + sd * 92 - 18;
    [['#1f8a4c', 0], ['#f4f2ea', 12], ['#cf2a3a', 24]].forEach(([col, dx]) => { x.fillStyle = col; x.fillRect(fx + dx, cy - 13, 12, 26); });
    x.strokeStyle = 'rgba(0,0,0,0.35)'; x.lineWidth = 1; x.strokeRect(fx + 0.5, cy - 12.5, 35, 25);
  }
  speckle(x, W, H, 8);
  return mkTex(c, { repeat: false });
}

export function initTextures() {
  TEX.pave = paintPave();
  TEX.lastre = paintSlabs(512, 64, 128, '#b8b4ac', '#8d8a83', 18);
  TEX.sidewalk = paintSlabs(256, 128, 128, '#c3c1bb', '#97948e', 14);
  TEX.terrazzo = paintTerrazzo();
  TEX.mosaic = paintMosaic();
  TEX.water = paintWater();
  TEX.dirt = paintDirt();
  TEX.brick = paintBrick();
  TEX.metroWall = paintMetroWall();
  TEX.metroCeil = paintMetroCeil();
  TEX.galleria = paintGalleria();
  TEX.duomo = paintDuomo();
  TEX.fence = paintFence();
  TEX.railing = paintRailing();
  TEX.vault = paintVault();
  TEX.blob = radial('rgba(0,0,0,0.55)', 'rgba(0,0,0,0)');
  TEX.glow = radial('rgba(255,255,255,1)', 'rgba(255,255,255,0)');
  TEX.signs = paintSigns();
  TEX.graffiti = paintGraffiti();
  TEX.skyline = paintSkyline();
  TEX.camo = paintCamo(); TEX.camo.repeat.set(4, 1);
  TEX.emblem = paintEmblem();
  TEX.stations = paintStations();
}
