// Missioni: tre alla volta, quando ne completi una arriva la successiva
export const POOL = [
  { id: 'm1', text: 'Raccogli 150 monete in una corsa', stat: 'coinsRun', goal: 150, run: true, reward: 100 },
  { id: 'm2', text: 'Corri 800 m in una corsa', stat: 'distRun', goal: 800, run: true, reward: 120 },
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
  { id: 'm12', text: 'Entra nella metro', stat: 'metro', goal: 1, run: true, reward: 150 },
  { id: 'm13', text: 'Fatti salvare 2 volte dal panettone', stat: 'shields', goal: 2, reward: 150 },
  { id: 'm14', text: 'Raccogli 400 monete in una corsa', stat: 'coinsRun', goal: 400, run: true, reward: 250 },
  { id: 'm15', text: 'Arriva a Porta Nuova', stat: 'moderno', goal: 1, run: true, reward: 250 },
  { id: 'm16', text: 'Corri 2500 m in una corsa', stat: 'distRun', goal: 2500, run: true, reward: 400 },
  { id: 'm17', text: 'Raccogli 2000 monete in totale', stat: 'coins', goal: 2000, reward: 300 },
  { id: 'm18', text: 'Gira a 20 incroci in una corsa', stat: 'turnsRun', goal: 20, run: true, reward: 200 },
];

export class Missions {
  constructor(save) {
    this.save = save;
    this.run = {};
    this.ensure();
  }
  ensure() {
    const d = this.save.data;
    if (!d.missions || !Array.isArray(d.missions.active)) d.missions = { active: [0, 1, 2], next: 3, prog: {}, done: 0 };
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
    const md = this.md, done = [];
    md.active = md.active.map((idx) => {
      const m = POOL[idx % POOL.length];
      if (this.progress(m) >= m.goal) {
        done.push(m); md.done = (md.done || 0) + 1;
        delete md.prog[m.id];
        let ni = md.next++;
        while (md.active.includes(ni % POOL.length) || md.active.some((a) => a % POOL.length === ni % POOL.length)) ni = md.next++;
        return ni % POOL.length;
      }
      return idx;
    });
    for (const m of done) this.save.data.coins += m.reward;
    return done;
  }
}
