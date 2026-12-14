import { meshPart } from './build.js';

// Worker: costruisce le parti dei personaggi senza bloccare il gioco
self.onmessage = (e) => {
  const { job, id, name, level } = e.data;
  try {
    const m = meshPart(id, name, level);
    const tr = [m.P.buffer, m.N.buffer, m.C.buffer, m.I.buffer];
    if (m.W) tr.push(m.W.buffer);
    if (m.E) tr.push(m.E.buffer);
    if (m.M) tr.push(m.M.buffer);
    self.postMessage({ job, m }, tr);
  } catch (err) {
    self.postMessage({ job, err: String((err && err.message) || err) });
  }
};
