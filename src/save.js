// Salvataggio: sul dispositivo e, quando disponibile, nel profilo dell'utente
const KEY = 'maranza-run-save-v1';
// drip: capi del Drip Store comprati (owned) e indossati da ogni personaggio (wear: { rider: { cap: 'cap-nero' } })
const defaults = () => ({ v: 1, t: 0, coins: 0, best: 0, owned: ['rider'], sel: 'rider', audio: true, runs: 0, tut: {}, missions: null, up: {}, lang: null, music: 'mix', drip: { owned: [], wear: {} } });

export const Save = {
  data: defaults(),
  ref: null,
  writing: false,
  dirty: false,
  load() {
    try {
      const raw = localStorage.getItem(KEY);
      this.data = Object.assign(defaults(), raw ? JSON.parse(raw) : {});
      const dr = this.data.drip;
      if (!dr || !Array.isArray(dr.owned) || !dr.wear || typeof dr.wear !== 'object') this.data.drip = { owned: Array.isArray(dr && dr.owned) ? dr.owned : [], wear: (dr && dr.wear) || {} };
    } catch (e) { this.data = defaults(); }
    return this.data;
  },
  save() {
    this.data.t = Date.now();
    try { localStorage.setItem(KEY, JSON.stringify(this.data)); } catch (e) { /* archiviazione non disponibile */ }
    this.push();
  },
  merge(r) {
    if (!r || typeof r !== 'object') return;
    const d = this.data;
    const newer = (Number(r.t) || 0) > (Number(d.t) || 0) ? r : d;
    const out = Object.assign(defaults(), JSON.parse(JSON.stringify(newer)));
    out.best = Math.max(Number(d.best) || 0, Number(r.best) || 0);
    const owned = new Set([...(Array.isArray(d.owned) ? d.owned : []), ...(Array.isArray(r.owned) ? r.owned : [])]);
    out.owned = [...owned].filter((x) => typeof x === 'string');
    out.runs = Math.max(Number(d.runs) || 0, Number(r.runs) || 0);
    // i potenziamenti comprati non si perdono: per ognuno vale il livello più alto
    const up = {};
    for (const src of [d.up, r.up]) if (src && typeof src === 'object') for (const [k, v] of Object.entries(src)) up[k] = Math.max(up[k] || 0, Math.min(5, Math.floor(Number(v) || 0)));
    out.up = up;
    // i capi comprati non si perdono; quelli indossati sono quelli del salvataggio più recente
    const dOwned = new Set();
    for (const src of [d.drip, r.drip]) if (src && Array.isArray(src.owned)) for (const x of src.owned) if (typeof x === 'string') dOwned.add(x);
    const wear = out.drip && out.drip.wear && typeof out.drip.wear === 'object' ? out.drip.wear : {};
    out.drip = { owned: [...dOwned], wear };
    out.coins = Math.max(0, Number(out.coins) || 0);
    this.data = out;
    try { localStorage.setItem(KEY, JSON.stringify(out)); } catch (e) { /* niente */ }
  },
  async initRemote(onMerged) {
    try {
      const cl = window.claude;
      if (!cl || typeof cl.use !== 'function') return;
      const [db, user] = await Promise.all([cl.use('db'), cl.use('user')]);
      if (!db || !user) return;
      const uid = await user.id();
      if (!uid) return;
      const ref = db.collection('data/users/' + uid).doc('save');
      const snap = await Promise.race([ref.get(), new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 10000))]);
      if (!snap) return;
      if (snap.exists) { this.merge(snap.data()); if (onMerged) onMerged(); }
      else if (snap.metadata && snap.metadata.fromCache) return;
      this.ref = ref;
      this.push();
    } catch (e) { this.ref = null; }
  },
  push() {
    if (!this.ref) return;
    if (this.writing) { this.dirty = true; return; }
    this.writing = true; this.dirty = false;
    const copy = JSON.parse(JSON.stringify(this.data));
    Promise.resolve().then(() => this.ref.set(copy)).catch(() => {}).finally(() => {
      this.writing = false;
      if (this.dirty) this.push();
    });
  },
};
