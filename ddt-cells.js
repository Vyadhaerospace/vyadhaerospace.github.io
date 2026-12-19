/* Vyadh Aerospace · DDT Lab, 2D cellular detonation (self.VCELL).
   Reactive Euler equations in 2D with one-step Arrhenius chemistry, in units of the unburnt state (rho0 = p0 = 1, T0 = 1)
   and the ZND half-reaction length (the rate constant k is chosen so that it equals 1).
   Scheme: Strang splitting, MUSCL-Hancock with a van Leer limiter and HLLC fluxes in alternating x and y sweeps, exact reaction.
   The window follows the leading shock; every cell's peak pressure is kept on a "soot foil" in lab coordinates. */
(function (root) {
  'use strict';
  function Cells(o) {
    const g = o.g || 1.2, Q = o.Q != null ? o.Q : 50, Ea = o.Ea != null ? o.Ea : 20, k = o.k, res = o.res || 8;
    const W = o.W || 16, Lw = o.Lw || 24, Ltot = o.Ltot || 160;
    const dx = 1 / res, NX = Math.round(Lw * res), NY = Math.round(W * res), NG = 2, gm = g - 1;
    const N = NX * NY;
    const r = new Float64Array(N), mx = new Float64Array(N), my = new Float64Array(N), E = new Float64Array(N), rY = new Float64Array(N);
    const NT = Math.round(Ltot * res) + NX, foil = new Float32Array(NT * NY);
    let off = 0, t = 0, steps = 0, sweepXY = true;
    const fresh = (i) => { r[i] = 1; mx[i] = 0; my[i] = 0; E[i] = 1 / gm + Q; rY[i] = 1; };
    /* initial condition: ZND profile with its shock at 0.55 Lw, shock position perturbed by random pockets ahead of it */
    const prof = o.prof, xs = 0.55 * Lw;
    const st = (d) => { /* state a distance d behind the shock from the ZND profile (lab frame: u = D - u_shockframe) */
      const P = prof.prof; if (d <= 0) return null; let lo = 0, hi = P.length - 1;
      if (d >= P[hi].x) { const c = P[hi]; return { rho: 1 / c.v, u: prof.cj.D - c.u, p: c.p, Y: 1 - c.lam }; }
      while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (P[mid].x < d) lo = mid; else hi = mid; }
      const a = P[lo], b = P[hi], f = (d - a.x) / Math.max(1e-12, b.x - a.x), v = a.v + f * (b.v - a.v), u = a.u + f * (b.u - a.u), p = a.p + f * (b.p - a.p), lam = a.lam + f * (b.lam - a.lam);
      return { rho: 1 / v, u: prof.cj.D - u, p, Y: 1 - lam };
    };
    let seed = o.seed || 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const pockets = []; for (let q = 0; q < (o.pockets || 3); q++) pockets.push({ x: xs + 0.6 + 1.2 * rnd(), y: W * rnd(), r: 0.5 + 0.6 * rnd() });
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
      const id = j * NX + i, x = (i + 0.5) * dx, y = (j + 0.5) * dx, s = st(xs - x);
      if (!s) { fresh(id); for (const pk of pockets) if ((x - pk.x) ** 2 + (y - pk.y) ** 2 < pk.r * pk.r) { r[id] = 1.6; E[id] = 1 / gm + 1.6 * Q; rY[id] = 1.6; } continue; }
      r[id] = s.rho; mx[id] = s.rho * s.u; my[id] = 0; E[id] = s.p / gm + 0.5 * s.rho * s.u * s.u + s.rho * Q * s.Y; rY[id] = s.rho * s.Y;
    }
    /* line buffers */
    const M = Math.max(NX, NY) + 2 * NG, R = new Float64Array(M), U = new Float64Array(M), V = new Float64Array(M), P = new Float64Array(M), Yl = new Float64Array(M);
    const LR = new Float64Array(M), LU = new Float64Array(M), LV = new Float64Array(M), LP = new Float64Array(M), LY = new Float64Array(M);
    const RR = new Float64Array(M), RU = new Float64Array(M), RV = new Float64Array(M), RP = new Float64Array(M), RYb = new Float64Array(M);
    const F0 = new Float64Array(M), F1 = new Float64Array(M), F2 = new Float64Array(M), F3 = new Float64Array(M), F4 = new Float64Array(M);
    const vl = o.first ? (() => 0) : ((a, b) => (a * b <= 0 ? 0 : 2 * a * b / (a + b)));
    /* one sweep along a line of n cells; idx(i) gives the flat index; normal momentum array mn, tangential mt; bc: 'x' or 'y' */
    function line(n, base, stride, mn, mt, dt, isX) {
      for (let i = 0; i < n; i++) { const id = base + i * stride, rho = r[id], u = mn[id] / rho, v = mt[id] / rho, Y = Math.min(1, Math.max(0, rY[id] / rho));
        R[i + NG] = rho; U[i + NG] = u; V[i + NG] = v; Yl[i + NG] = Y; P[i + NG] = Math.max(1e-6, gm * (E[id] - 0.5 * rho * (u * u + v * v) - rho * Q * Y)); }
      if (isX) { /* behind: zero gradient; ahead: fresh mixture at rest */
        for (let q = 0; q < NG; q++) { R[q] = R[NG]; U[q] = U[NG]; V[q] = V[NG]; P[q] = P[NG]; Yl[q] = Yl[NG]; const e = n + NG + q; R[e] = 1; U[e] = 0; V[e] = 0; P[e] = 1; Yl[e] = 1; }
      } else { /* solid walls */
        for (let q = 0; q < NG; q++) { const a = NG - 1 - q, b = NG + q; R[a] = R[b]; U[a] = -U[b]; V[a] = V[b]; P[a] = P[b]; Yl[a] = Yl[b]; const c = n + NG + q, d = n + NG - 1 - q; R[c] = R[d]; U[c] = -U[d]; V[c] = V[d]; P[c] = P[d]; Yl[c] = Yl[d]; }
      }
      const h = 0.5 * dt / dx, T = n + 2 * NG;
      for (let i = 1; i < T - 1; i++) {
        const dr = vl(R[i] - R[i - 1], R[i + 1] - R[i]), du = vl(U[i] - U[i - 1], U[i + 1] - U[i]), dv = vl(V[i] - V[i - 1], V[i + 1] - V[i]), dp = vl(P[i] - P[i - 1], P[i + 1] - P[i]), dy = vl(Yl[i] - Yl[i - 1], Yl[i + 1] - Yl[i]);
        const rho = R[i], u = U[i], p = P[i];
        const tr = -h * (u * dr + rho * du), tu = -h * (u * du + dp / rho), tv = -h * u * dv, tp = -h * (g * p * du + u * dp), ty = -h * u * dy;
        LR[i] = Math.max(1e-6, rho - 0.5 * dr + tr); RR[i] = Math.max(1e-6, rho + 0.5 * dr + tr);
        LU[i] = u - 0.5 * du + tu; RU[i] = u + 0.5 * du + tu; LV[i] = V[i] - 0.5 * dv + tv; RV[i] = V[i] + 0.5 * dv + tv;
        LP[i] = Math.max(1e-6, p - 0.5 * dp + tp); RP[i] = Math.max(1e-6, p + 0.5 * dp + tp);
        LY[i] = Math.min(1, Math.max(0, Yl[i] - 0.5 * dy + ty)); RYb[i] = Math.min(1, Math.max(0, Yl[i] + 0.5 * dy + ty));
      }
      for (let i = NG; i <= n + NG; i++) { /* interface between cell i-1 (its right face) and cell i (its left face) */
        const rl = RR[i - 1], ul = RU[i - 1], vlt = RV[i - 1], pl = RP[i - 1], yl = RYb[i - 1], rr = LR[i], ur = LU[i], vr = LV[i], pr = LP[i], yr = LY[i];
        const al = Math.sqrt(g * pl / rl), ar = Math.sqrt(g * pr / rr), SL = Math.min(ul - al, ur - ar), SR = Math.max(ul + al, ur + ar);
        const El = pl / gm + 0.5 * rl * (ul * ul + vlt * vlt) + rl * Q * yl, Er = pr / gm + 0.5 * rr * (ur * ur + vr * vr) + rr * Q * yr;
        let f0, f1, f2, f3, f4;
        if (SL >= 0) { f0 = rl * ul; f1 = rl * ul * ul + pl; f2 = rl * ul * vlt; f3 = (El + pl) * ul; f4 = rl * ul * yl; }
        else if (SR <= 0) { f0 = rr * ur; f1 = rr * ur * ur + pr; f2 = rr * ur * vr; f3 = (Er + pr) * ur; f4 = rr * ur * yr; }
        else {
          const SM = (pr - pl + rl * ul * (SL - ul) - rr * ur * (SR - ur)) / (rl * (SL - ul) - rr * (SR - ur));
          if (SM >= 0) { const c = rl * (SL - ul) / (SL - SM), es = c * (El / rl + (SM - ul) * (SM + pl / (rl * (SL - ul))));
            f0 = rl * ul + SL * (c - rl); f1 = rl * ul * ul + pl + SL * (c * SM - rl * ul); f2 = rl * ul * vlt + SL * (c * vlt - rl * vlt); f3 = (El + pl) * ul + SL * (es - El); f4 = rl * ul * yl + SL * (c * yl - rl * yl); }
          else { const c = rr * (SR - ur) / (SR - SM), es = c * (Er / rr + (SM - ur) * (SM + pr / (rr * (SR - ur))));
            f0 = rr * ur + SR * (c - rr); f1 = rr * ur * ur + pr + SR * (c * SM - rr * ur); f2 = rr * ur * vr + SR * (c * vr - rr * vr); f3 = (Er + pr) * ur + SR * (es - Er); f4 = rr * ur * yr + SR * (c * yr - rr * yr); }
        }
        F0[i] = f0; F1[i] = f1; F2[i] = f2; F3[i] = f3; F4[i] = f4;
      }
      const c = dt / dx;
      for (let i = 0; i < n; i++) { const id = base + i * stride, a = i + NG, b = i + NG + 1;
        r[id] -= c * (F0[b] - F0[a]); mn[id] -= c * (F1[b] - F1[a]); mt[id] -= c * (F2[b] - F2[a]); E[id] -= c * (F3[b] - F3[a]); rY[id] -= c * (F4[b] - F4[a]);
        if (r[id] < 1e-6) r[id] = 1e-6; if (rY[id] < 0) rY[id] = 0; if (rY[id] > r[id]) rY[id] = r[id]; }
    }
    function react(dt) {
      for (let id = 0; id < N; id++) { const rho = r[id]; let Y = rY[id] / rho; if (Y <= 1e-12) continue; const u = mx[id] / rho, v = my[id] / rho, p = gm * (E[id] - 0.5 * rho * (u * u + v * v) - rho * Q * Y), T = p / rho;
        if (T < 1.05) continue; Y *= Math.exp(-k * Math.exp(-Ea / T) * dt); rY[id] = rho * (Y < 1e-12 ? 0 : Y); }
    }
    function dtCFL() { let s = 0; for (let id = 0; id < N; id++) { const rho = r[id], u = mx[id] / rho, v = my[id] / rho, Y = rY[id] / rho, p = gm * (E[id] - 0.5 * rho * (u * u + v * v) - rho * Q * Y), a = Math.sqrt(g * Math.max(p, 1e-6) / rho), w = Math.max(Math.abs(u), Math.abs(v)) + a; if (w > s) s = w; } return (o.cfl || 0.45) * dx / s; }
    /* leading shock: right-most point in each row where p rises above 3, located to a fraction of a cell; returns the channel mean and the centre row */
    const pAt = (id) => { const rho = r[id], u = mx[id] / rho, v = my[id] / rho, Y = rY[id] / rho; return gm * (E[id] - 0.5 * rho * (u * u + v * v) - rho * Q * Y); };
    let rowC = 0;
    function shockIndex() { let sum = 0; const jc = NY >> 1; for (let j = 0; j < NY; j++) { let i = NX - 1; const b = j * NX; while (i > 0 && pAt(b + i) <= 3) i--; let x = i; if (i < NX - 1) { const pa = pAt(b + i), pb = pAt(b + i + 1); if (pa > pb) x = i + (pa - 3) / (pa - pb); } sum += x; if (j === jc) rowC = x; } return sum / NY; }
    function shift(s) { for (let j = 0; j < NY; j++) { const b = j * NX; for (let i = 0; i < NX - s; i++) { const a = b + i, c = a + s; r[a] = r[c]; mx[a] = mx[c]; my[a] = my[c]; E[a] = E[c]; rY[a] = rY[c]; } for (let i = NX - s; i < NX; i++) fresh(b + i); } off += s; }
    function record() { for (let j = 0; j < NY; j++) { const b = j * NX; for (let i = 0; i < NX; i++) { const gi = off + i; if (gi >= NT) break; const id = b + i, rho = r[id], u = mx[id] / rho, v = my[id] / rho, Y = rY[id] / rho, p = gm * (E[id] - 0.5 * rho * (u * u + v * v) - rho * Q * Y), f = j * NT + gi; if (p > foil[f]) foil[f] = p; } } }
    const hist = [];
    function step() {
      const dt = dtCFL(); react(dt / 2);
      if (sweepXY) { for (let j = 0; j < NY; j++) line(NX, j * NX, 1, mx, my, dt, true); for (let i = 0; i < NX; i++) line(NY, i, NX, my, mx, dt, false); }
      else { for (let i = 0; i < NX; i++) line(NY, i, NX, my, mx, dt, false); for (let j = 0; j < NY; j++) line(NX, j * NX, 1, mx, my, dt, true); }
      sweepXY = !sweepXY; react(dt / 2); t += dt; steps++;
      record();
      let si = shockIndex(); if (si > 0.72 * NX) { const sh = Math.max(1, Math.round(si - 0.6 * NX)); shift(sh); si -= sh; rowC -= sh; }
      if (steps % 4 === 0) hist.push([t, (off + si + 0.5) * dx, (off + rowC + 0.5) * dx]);
      return dt;
    }
    function done() { return (hist.length && hist[hist.length - 1][1] - 0.55 * Lw >= Ltot) || off + 0.72 * NX >= NT - 2; }
    function field(kind, outArr) { /* kind: 'p' pressure, 'T' temperature, 'Y' fuel left, 's' numerical schlieren */
      for (let id = 0; id < N; id++) { const rho = r[id], u = mx[id] / rho, v = my[id] / rho, Y = rY[id] / rho, p = gm * (E[id] - 0.5 * rho * (u * u + v * v) - rho * Q * Y);
        outArr[id] = kind === 'T' ? p / rho : kind === 'Y' ? Y : (kind === 's' || kind === 'r') ? rho : p; }
      if (kind === 's') { const tmp = Float32Array.from(outArr); for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const id = j * NX + i, a = tmp[j * NX + Math.min(NX - 1, i + 1)] - tmp[j * NX + Math.max(0, i - 1)], b = tmp[Math.min(NY - 1, j + 1) * NX + i] - tmp[Math.max(0, j - 1) * NX + i]; outArr[id] = Math.sqrt(a * a + b * b) / (2 * dx); } }
      return outArr;
    }
    function speed(frac) { const n = hist.length; if (n < 10) return 0; const a = hist[Math.floor(n * (1 - (frac || 0.4)))], b = hist[n - 1]; return (b[1] - a[1]) / (b[0] - a[0]); }
    return { NX, NY, NT, dx, W, Lw, Ltot, step, done, field, speed, foil, hist, get t() { return t; }, get steps() { return steps; }, get off() { return off; }, get front() { return hist.length ? hist[hist.length - 1][1] : 0; } };
  }
  /* cell width from the soot foil: the x-averaged autocorrelation across the channel repeats at the cell width */
  function cellWidth(foil, NT, NY, dx, i0, i1) {
    const ac = new Float64Array(NY), cnt = new Float64Array(NY); let cols = 0;
    for (let i = i0; i < i1; i++) {
      let m = 0; for (let j = 0; j < NY; j++) m += foil[j * NT + i]; m /= NY; let s2 = 0; for (let j = 0; j < NY; j++) { const d = foil[j * NT + i] - m; s2 += d * d; } if (s2 <= 0) continue; cols++;
      for (let L = 0; L < NY; L++) { let s = 0; for (let j = 0; j + L < NY; j++) s += (foil[j * NT + i] - m) * (foil[(j + L) * NT + i] - m); ac[L] += s / s2; cnt[L] += (NY - L) / NY; }
    }
    if (!cols) return null;
    for (let L = 0; L < NY; L++) ac[L] = ac[L] / Math.max(1e-9, cnt[L]);
    /* first clear maximum after the first minimum */
    let L = 1; while (L < NY - 2 && ac[L + 1] < ac[L]) L++;
    let best = -1, bi = -1; for (let q = L; q < Math.floor(NY * 0.9); q++) if (ac[q] > best) { best = ac[q]; bi = q; }
    return bi > 0 && best > 0.05 ? { lam: bi * dx, score: best, ac: Array.from(ac) } : { lam: null, score: best, ac: Array.from(ac) };
  }
  root.VCELL = { Cells, cellWidth };
  if (typeof module !== 'undefined') module.exports = root.VCELL;
})(typeof self !== 'undefined' ? self : this);
