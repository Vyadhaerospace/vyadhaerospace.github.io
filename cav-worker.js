/* Vyadh CFD Lab worker: runs the cavity solver off the main thread and streams snapshots and residuals. */
importScripts('cav-core.js' + (self.location.search || ''));
var job = 0;
function snap(s) { return { psi: new Float32Array(s.psi), w: new Float32Array(s.w) }; }
function run(m, id, done) {
  var s = VCav.create(m.N, m.Re, m.beta), r0 = null, t0 = Date.now(), last = 0;
  (function chunk() {
    if (id !== job) return; var t1 = Date.now();
    while (Date.now() - t1 < 40) {
      VCav.iterate(s, 2);
      if (s.it % 25 === 0) { if (r0 == null) r0 = Math.max(s.resW, 1e-30); s.res.push([s.it, s.resW / r0]); if (s.resW / r0 < m.tol && s.it > 200) { s.converged = true; break; } }
      if (!isFinite(s.resW)) { s.diverged = true; break; } if (s.it >= m.max) break;
    }
    var fin = s.converged || s.diverged || s.it >= m.max;
    if (fin || Date.now() - last > (m.quiet ? 400 : 90)) { last = Date.now(); var d = { type: 'progress', it: s.it, res: s.res.slice(-200), resAll: fin ? s.res : null, ms: Date.now() - t0, N: m.N, tag: m.tag };
      if (!m.quiet || fin) { var sn = snap(s); d.psi = sn.psi; d.w = sn.w; } if (fin) { d.done = true; d.converged = !!s.converged; d.diverged = !!s.diverged; if (!m.quiet && !s.diverged) d.p = new Float32Array(VCav.pressure(s)); }
      postMessage(d, d.psi ? [d.psi.buffer, d.w.buffer].concat(d.p ? [d.p.buffer] : []) : []); }
    if (fin) { if (done) done(s); return; } setTimeout(chunk, 0);
  })();
}
onmessage = function (e) {
  var m = e.data; job++; var id = job;
  if (m.cmd === 'run') run(m, id);
  if (m.cmd === 'study') { var grids = m.grids, out = [], k = 0;
    (function next() { if (id !== job) return; if (k >= grids.length) { postMessage({ type: 'study', rows: out }); return; }
      var N = grids[k]; postMessage({ type: 'studyStep', N: N, k: k, n: grids.length });
      run({ N: N, Re: m.Re, beta: m.beta, tol: m.tol, max: m.max, quiet: true, tag: 'study' }, id, function (s) { var v = VCav.vortex(s), c = VCav.centre(s); out.push({ N: N, it: s.it, conv: !!s.converged, psi: v.psi, x: v.x, y: v.y, uc: c.uc }); k++; next(); }); })(); }
};
