// Missioni: tre alla volta, quando ne completi una arriva la successiva.
// I traguardi seguono le monete che ci sono davvero in strada (circa 19 ogni 100 m): le prime due si fanno
// nelle prime corse. long: serve una corsa lunga (oltre 1 km circa); se ne tiene al massimo una alla volta,
// così le altre due continuano a girare anche per chi di solito si ferma prima.
export const POOL = [
  { id: 'm1', text: 'Raccogli 40 monete in una corsa', stat: 'coinsRun', goal: 40, run: true, reward: 100 },
  { id: 'm2', text: 'Corri 300 m in una corsa', stat: 'distRun', goal: 300, run: true, reward: 120 },
  { id: 'm3', text: 'Salta 25 volte', stat: 'jumps', goal: 25, reward: 80 },
  { id: 'm4', text: 'Scivola 15 volte', stat: 'slides', goal: 15, reward: 80 },
  { id: 'm5', text: 'Schiva 3 tram', stat: 'trams', goal: 3, reward: 120 },
  { id: 'm6', text: 'Diventa virale 2 volte', stat: 'virals', goal: 2, reward: 150 },
  { id: 'm7', text: 'Arriva ai Navigli', stat: 'navigli', goal: 1, run: true, reward: 120 },
  { id: 'm8', text: 'Fai volare 4 stormi di piccioni', stat: 'pigeons', goal: 4, reward: 80 },
  { id: 'm9', text: 'Usa 2 turbo in monopattino', stat: 'turbos', goal: 2, reward: 120 },
  { id: 'm19', text: 'Schiva 3 maranza col coltello', stat: 'agguati', goal: 3, reward: 150 },
  { id: 'm10', text: 'Corri 500 m senza inciampare', stat: 'clean', goal: 500, run: true, reward: 150 },
  { id: 'm11', text: 'Salta 6 scavi o conche', stat: 'gaps', goal: 6, reward: 120 },
  { id: 'm12', text: 'Entra nella metro', stat: 'metro', goal: 1, run: true, reward: 150, long: true },
  { id: 'm13', text: 'Fatti salvare 2 volte dal panettone', stat: 'shields', goal: 2, reward: 150 },
  { id: 'm14', text: 'Raccogli 250 monete in una corsa', stat: 'coinsRun', goal: 250, run: true, reward: 250, long: true },
  { id: 'm15', text: 'Arriva a Porta Nuova', stat: 'moderno', goal: 1, run: true, reward: 250, long: true },
  { id: 'm16', text: 'Corri 2500 m in una corsa', stat: 'distRun', goal: 2500, run: true, reward: 400, long: true },
  { id: 'm17', text: 'Raccogli 2000 monete in totale', stat: 'coins', goal: 2000, reward: 300 },
  { id: 'm18', text: 'Gira a 20 incroci in una corsa', stat: 'turnsRun', goal: 20, run: true, reward: 200, long: true },
];
const N = POOL.length;
const isLong = (i) => { const m = POOL[i % N]; return !!(m && m.long); };
// La prossima missione per il posto k: mai un doppione di quelle attive né di quella appena finita.
// Le lunghe passano una alla volta: se ce n'è già una attiva, quella che toccherebbe aspetta in md.wait
// e arriva appena il posto delle lunghe si libera (così chi le completa le vede tutte, in ordine).
function pick(md, act, k) {
  const others = act.filter((_, i) => i !== k).map((a) => a % N), was = act[k] % N;
  const long = others.some(isLong), wait = md.wait;
  if (!long) while (wait.length) { const w = wait.shift() % N; if (w !== was && !others.includes(w) && isLong(w)) return w; }
  for (let guard = 0; guard < 4 * N; guard++) {
    const ni = md.next++ % N;
    if (ni === was || others.includes(ni)) continue;
    if (!isLong(ni) || !long) return ni;
    if (!wait.includes(ni)) wait.push(ni);
  }
  return was;
}

export class Missions {
  constructor(save) {
    this.save = save;
    this.run = {};
    this.ensure();
  }
  ensure() {
    const d = this.save.data;
    if (!d.missions || !Array.isArray(d.missions.active)) d.missions = { active: [0, 1, 2], next: 3, prog: {}, done: 0 };
    const md = d.missions;
    if (!md.prog || typeof md.prog !== 'object') md.prog = {};
    if (!Number.isFinite(md.next)) md.next = 3;
    if (!Array.isArray(md.wait)) md.wait = [];
    // salvataggi di prima: se ci sono più missioni lunghe insieme ne resta una, le altre si mettono in attesa
    let seen = false;
    for (let k = 0; k < md.active.length; k++) {
      if (!isLong(md.active[k])) continue;
      if (seen) { const w = md.active[k] % N; if (!md.wait.includes(w)) md.wait.push(w); md.active[k] = pick(md, md.active, k); }
      seen = true;
    }
  }
  get md() { this.ensure(); return this.save.data.missions; }
  get active() { return this.md.active.map((i) => POOL[i % POOL.length]); }
  progress(m) { return m.run ? (this.run[m.stat] || 0) : (this.md.prog[m.id] || 0); }
  startRun() { this.run = {}; }
  bump(stat, n = 1) {
    this.run[stat] = (this.run[stat] || 0) + n;
    for (const m of this.active) if (!m.run && m.stat === stat) this.md.prog[m.id] = (this.md.prog[m.id] || 0) + n;
    return this.check();
  }
  setRun(stat, v) {
    if (v > (this.run[stat] || 0)) this.run[stat] = v;
    return this.check();
  }
  check() {
    const md = this.md, done = [], act = md.active;
    for (let k = 0; k < act.length; k++) {
      const m = POOL[act[k] % N];
      if (this.progress(m) < m.goal) continue;
      done.push(m); md.done = (md.done || 0) + 1;
      delete md.prog[m.id];
      act[k] = pick(md, act, k);
    }
    for (const m of done) this.save.data.coins += m.reward;
    return done;
  }
}
