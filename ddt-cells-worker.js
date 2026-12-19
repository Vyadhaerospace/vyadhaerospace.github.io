/* Vyadh DDT Lab: runs the 2D cellular detonation (ddt-cells.js) off the main thread and streams the window, soot foil and front history. */
importScripts('ddt-core.js', 'ddt-cells.js');
self.onmessage = e => {
  const { id, Ea, W, Ltot, res } = e.data, D = self.VDDT, m = D.mixture({ g: 1.2, Q: 50, Ea }), k = D.znd(m, 1).half, prof = D.znd(m, k);
  const Lw = Math.max(24, 2 * W), s = self.VCELL.Cells({ g: 1.2, Q: 50, Ea, k, prof, res, W, Lw, Ltot, seed: 7 + Math.round(Ea) });
  const c = prof.cj, P = prof.prof, x99 = (P.find(q => q.lam > 0.99) || P[P.length - 1]).x, Tvn = c.Tvn;
  self.postMessage({ id, type: 'init', NX: s.NX, NY: s.NY, NT: s.NT, dx: s.dx, Lw, W, Ltot, D: c.D, pcj: c.pcj, pvn: c.pvn, Tvn, x99 });
  const t0 = Date.now(); let sent = 0, hs = 0, lastPost = 0; const pf = new Float32Array(s.NX * s.NY), rf = new Float32Array(s.NX * s.NY);
  function post(final) {
    s.field('p', pf); s.field('r', rf); const a = Math.max(0, sent - 2), b = Math.min(s.NT, s.off + s.NX), n = b - a, f = new Float32Array(s.NY * n);
    for (let j = 0; j < s.NY; j++) f.set(s.foil.subarray(j * s.NT + a, j * s.NT + b), j * n);
    const hist = s.hist.slice(hs); hs = s.hist.length; sent = s.off;
    self.postMessage({ id, type: 'frame', p: pf.slice(), r: rf.slice(), fa: a, fb: b, foil: f, hist, t: s.t, steps: s.steps, off: s.off, front: s.front, ms: Date.now() - t0 });
  }
  function chunk() {
    const tc = Date.now(); while (!s.done() && Date.now() - tc < 90) s.step();
    if (Date.now() - lastPost > 80 || s.done()) { post(); lastPost = Date.now(); }
    if (!s.done()) { setTimeout(chunk, 0); return; }
    const i0 = Math.round(Math.min(s.NT * 0.45, 40 / s.dx)), cw = self.VCELL.cellWidth(s.foil, s.NT, s.NY, s.dx, i0, s.NT - s.NX), Dm = s.speed(0.5);
    let pmax = 0; for (let j = 0; j < s.NY; j++) for (let i = i0; i < s.NT - s.NX; i++) pmax = Math.max(pmax, s.foil[j * s.NT + i]);
    self.postMessage({ id, type: 'done', lam: cw ? cw.lam : null, ac: cw ? cw.ac : [], Dm, pmax, steps: s.steps, cells: s.NX * s.NY, ms: Date.now() - t0, i0 });
  }
  chunk();
};
