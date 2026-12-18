/* DDT Lab background solver: runs the hot-spot problem off the main thread. */
importScripts('ddt-core.js');
self.onmessage = e => {
  const { xi, eps, Ea, Ta, id } = e.data, D = self.VDDT, m = D.mixture({ g: 1.2, Q: 50, Ea: Ea || 25 }), S = D.setup(m, Ta || 2);
  const h = D.fromRegime(m, S, xi, eps), R = D.regimeNumbers(m, S, h.r0, h.dT);
  if (Math.abs(R.xi - xi) / xi > 0.08 || Math.abs(R.eps - eps) / eps > 0.08 || S.Ta - 0 <= 0) { self.postMessage({ id, fail: true, R }); return; }
  const t0 = Date.now(), r = D.runHot(m, S, h.r0, h.dT, { ppl: 6, maxN: 1400, frames: 150 });
  const N = r.N, F = r.frames.length, P = new Float32Array(N * F), T = new Float32Array(N * F), Y = new Float32Array(N * F), t = new Float32Array(F);
  r.frames.forEach((f, k) => { P.set(f.p, k * N); T.set(f.T, k * N); Y.set(f.Y, k * N); t[k] = f.t; });
  self.postMessage({ id, N, F, L: r.L, P, T, Y, t, front: r.front, regime: r.regime, R, S: { Ta: S.Ta, D: S.cjA.D, pcj: S.cjA.pcj, pvn: S.cjA.pvn, tauA: S.tauA }, r0: h.r0, dT: h.dT, Dm: r.Dm, pmax: r.pmax, steps: r.steps, ms: Date.now() - t0 }, [P.buffer, T.buffer, Y.buffer, t.buffer]);
};
