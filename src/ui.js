// Interfaccia: menu, punteggio, messaggi
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
import { t, tf, nf, num1, getLang } from './i18n.js';

export const UI = {
  init(h) {
    this.h = h;
    this.screens = ['menu', 'shop', 'missions', 'settings', 'pause', 'over'];
    const on = (id, fn) => $(id).addEventListener('click', (e) => { e.stopPropagation(); fn(e); });
    on('play', () => h.play());
    on('toShop', () => h.open('shop'));
    on('toMis', () => h.open('missions'));
    on('toSet', () => h.open('settings'));
    on('sAudio', () => h.audio());
    on('langIt', () => h.lang('it'));
    on('langEn', () => h.lang('en'));
    on('musTrap', () => h.music('trap'));
    on('musDrill', () => h.music('drill'));
    on('musMix', () => h.music('mix'));
    on('pAudio', () => h.audio());
    on('pauseBtn', () => h.pause());
    on('resume', () => h.resume());
    on('quit', () => h.menu());
    on('again', () => h.play());
    on('toMenu', () => h.menu());
    on('skip', () => h.skip());
    for (const b of document.querySelectorAll('.back')) b.addEventListener('click', (e) => { e.stopPropagation(); h.open('menu'); });
    $('heroes').addEventListener('click', (e) => {
      const tb = e.target.closest('button[data-try]');
      if (tb) { e.stopPropagation(); h.tryHero(tb.dataset.try); return; }
      const b = e.target.closest('button[data-id]');
      if (b) { e.stopPropagation(); h.hero(b.dataset.id); }
    });
    $('ups').addEventListener('click', (e) => {
      const b = e.target.closest('button[data-up]');
      if (b) { e.stopPropagation(); h.upgrade(b.dataset.up); }
    });
    this.last = {};
  },
  show(name) {
    for (const s of this.screens) $(s).hidden = s !== name;
  },
  hud(on) { $('hud').hidden = !on; if (!on) { this.powers([]); this.danger(0); } },
  loading(on) { $('loading').hidden = !on; },
  setHUD(dist, coins) {
    const d = nf(dist), c = nf(coins);
    if (this.last.d !== d) { $('dist').firstChild.nodeValue = d; this.last.d = d; }
    if (this.last.c !== c) {
      $('hcoins').textContent = c;
      if (this.last.c !== undefined) { const el = $('hcoin'); el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); }
      this.last.c = c;
    }
  },
  resetHUD() { this.last = {}; this.setHUD(0, 0); },
  powers(list) {
    const key = list.map((p) => p.key).join();
    const box = $('powers');
    if (this.last.pk !== key) {
      box.innerHTML = list.map((p) => `<div class="pw" data-k="${p.key}" style="--c:${p.color}"><b>${esc(p.label)}</b><span></span></div>`).join('');
      this.last.pk = key;
    }
    for (const p of list) { const el = box.querySelector(`[data-k="${p.key}"] span`); if (el) el.style.transform = `scaleX(${Math.max(0, Math.min(1, p.frac)).toFixed(3)})`; }
  },
  toast(text, color = '#ff6a13', dur = 1.6) {
    const t = $('toast');
    t.textContent = text; t.style.setProperty('--c', color);
    t.classList.remove('show'); void t.offsetWidth; t.classList.add('show');
    clearTimeout(this.tt); this.tt = setTimeout(() => t.classList.remove('show'), dur * 1000);
  },
  hint(text, dur = 2.6) {
    const t = $('hint');
    t.textContent = text; t.classList.add('show');
    clearTimeout(this.ht); this.ht = setTimeout(() => t.classList.remove('show'), dur * 1000);
  },
  bubble(text, dur = 1.6, id = 'bubble') {
    const b = $(id);
    b.textContent = text; b.hidden = false;
    this.until = this.until || {};
    this.until[id] = performance.now() + dur * 1000;
  },
  bars(on) { $('bars').classList.toggle('on', !!on); },
  fade(a, col) {
    const el = $('fade'), o = a > 0.002 ? a.toFixed(3) : '0';
    if (el.style.opacity !== o) el.style.opacity = o;
    if (a > 0.002 && el.dataset.c !== col) { el.dataset.c = col; el.style.background = col; }
  },
  skip(on) { $('skip').hidden = !on; },
  // scritte da fumetto che saltano fuori dalla rissa
  bonk(text, x, y) {
    if (!this.bk) this.bk = { i: 0, els: [...document.querySelectorAll('.bonk')] };
    const el = this.bk.els[this.bk.i++ % this.bk.els.length];
    if (!el) return;
    el.textContent = text;
    el.style.left = x.toFixed(0) + 'px'; el.style.top = y.toFixed(0) + 'px';
    el.style.setProperty('--r', (Math.random() * 34 - 17).toFixed(0) + 'deg');
    el.style.setProperty('--c', ['#ffd21f', '#ff6a13', '#19c3b0', '#ff4fa0', '#ffffff'][Math.floor(Math.random() * 5)]);
    el.classList.remove('go'); void el.offsetWidth; el.classList.add('go');
  },
  pow(text) { const p = $('pow'); p.textContent = text; p.classList.remove('go'); void p.offsetWidth; p.classList.add('go'); },
  bubbleAt(x, y, visible, id = 'bubble') {
    const b = $(id);
    if (b.hidden) return;
    if (!visible || performance.now() > (this.until || {})[id]) { b.hidden = true; return; }
    const w = b.offsetWidth, hgt = b.offsetHeight;
    const cx = Math.max(w / 2 + 8, Math.min(innerWidth - w / 2 - 8, x));
    const cy = Math.max(hgt + 70, Math.min(innerHeight - 20, y));
    b.style.transform = `translate(${(cx - w / 2).toFixed(1)}px, ${(cy - hgt).toFixed(1)}px)`;
  },
  danger(v) { const el = $('vignette'); const o = v.toFixed(2); if (this.last.v !== o) { el.style.opacity = o; this.last.v = o; } },
  feathers() {
    const box = $('feathers');
    let html = '';
    for (let i = 0; i < 26; i++) {
      const x = Math.random() * 100, d = 0.9 + Math.random() * 0.9, r = Math.random() * 360, s = 0.6 + Math.random() * 1.1;
      html += `<i style="left:${x}%;--d:${d.toFixed(2)}s;--r:${r.toFixed(0)}deg;--s:${s.toFixed(2)}"></i>`;
    }
    box.innerHTML = html; box.classList.remove('go'); void box.offsetWidth; box.classList.add('go');
    clearTimeout(this.ft); this.ft = setTimeout(() => { box.innerHTML = ''; box.classList.remove('go'); }, 2000);
  },
  menuStats(best, coins, audioOn, music) {
    $('mBest').textContent = nf(best) + ' m';
    $('mCoins').textContent = nf(coins);
    $('pAudio').textContent = t(audioOn ? 'Audio: sì' : 'Audio: no');
    const sa = $('sAudio'); sa.textContent = t(audioOn ? 'Acceso' : 'Spento'); sa.classList.toggle('on', !!audioOn);
    $('langIt').classList.toggle('on', getLang() === 'it'); $('langEn').classList.toggle('on', getLang() === 'en');
    const mus = music || 'mix';
    $('musTrap').classList.toggle('on', mus === 'trap'); $('musDrill').classList.toggle('on', mus === 'drill'); $('musMix').classList.toggle('on', mus === 'mix');
  },
  renderShop(heroes, data, ups = []) {
    $('sCoins').textContent = nf(data.coins);
    const sec = (v) => num1(v) + ' s';
    $('ups').innerHTML = ups.map((u) => {
      const pips = Array.from({ length: u.max }, (_, i) => `<i class="${i < u.lv ? 'on' : ''}"></i>`).join('');
      const btn = u.price == null ? `<button class="btn sm on" disabled>${esc(t('Al massimo'))}</button>`
        : `<button class="btn sm buy" data-up="${u.key}" ${data.coins < u.price ? 'disabled' : ''}><i class="coin"></i>${nf(u.price)}</button>`;
      const txt = u.next == null ? tf('Dura {a}', { a: sec(u.now) }) : tf('Dura {a} → {b}', { a: sec(u.now), b: sec(u.next) });
      return `<div class="hero"><div class="ic" style="background:${u.color}">${u.icon}</div><div class="hi"><b>${esc(t(u.name))}</b><small>${txt}</small><span class="pips">${pips}</span></div>${btn}</div>`;
    }).join('');
    $('heroes').innerHTML = heroes.map((h) => {
      const owned = data.owned.includes(h.id), sel = data.sel === h.id;
      const sp = h.spec;
      const sw = [sp.top, sp.pants, sp.cap || sp.hair, sp.bpColor || sp.tie || sp.handbag || sp.shoes].map((c) => `<i style="background:${c}"></i>`).join('');
      let btn;
      if (sel) btn = `<button class="btn sm on" data-id="${h.id}" disabled>${esc(t('In gioco'))}</button>`;
      else if (owned) btn = `<button class="btn sm" data-id="${h.id}">${esc(t('Scegli'))}</button>`;
      else btn = `<button class="btn sm buy" data-id="${h.id}" ${data.coins < h.price ? 'disabled' : ''}><i class="coin"></i>${nf(h.price)}</button>`;
      const tryb = owned ? '' : `<button class="try" data-try="${h.id}">▶ ${esc(t('Prova una corsa'))}</button>`;
      return `<div class="hero ${sel ? 'sel' : ''}"><div class="sw">${sw}</div><div class="hi"><b>${esc(t(h.name))}</b><small>${esc(t(h.desc))}</small>${tryb}</div>${btn}</div>`;
    }).join('');
  },
  renderMissions(list, progress, done) {
    $('misList').innerHTML = list.map((m) => {
      const p = Math.min(m.goal, progress(m));
      return `<div class="mis"><div class="mt"><b>${esc(t(m.text))}</b><span><i class="coin"></i>${nf(m.reward)}</span></div><div class="bar"><span style="width:${((p / m.goal) * 100).toFixed(1)}%"></span></div><small>${nf(p)} / ${nf(m.goal)}${m.run ? ' · ' + esc(t('in una corsa')) : ''}</small></div>`;
    }).join('');
    $('misDone').textContent = tf('Missioni completate: {n}', { n: nf(done) });
  },
  over(o) {
    $('oReason').textContent = o.reason;
    $('oQuip').textContent = o.quip;
    $('oDist').textContent = nf(o.dist);
    $('oCoins').textContent = '+' + nf(o.coins);
    $('oBest').textContent = nf(o.best) + ' m';
    $('oRecord').hidden = !o.record;
    $('oMis').innerHTML = o.missions.length ? o.missions.map((m) => `<div class="odone">${esc(tf('Missione completata: {m}', { m: t(m.text) }))} <b>+${nf(m.reward)}</b></div>`).join('') : '';
    this.show('over');
  },
};
