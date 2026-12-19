/* Vyadh Aerospace · DDT Lab core (self.VDDT).
   One-step Arrhenius chemistry with a single ratio of specific heats, in units of the unburnt state (rho0 = p0 = R = 1, so T0 = 1):
   - constant-volume explosion: ignition delay and excitation time,
   - Chapman-Jouguet and ZND structure,
   - 1D reactive Euler solver (MUSCL-Hancock, HLLC, Strang-split exact reaction) for a hot spot with a temperature gradient,
   - Zel'dovich / Bradley regime parameters xi = a / u_a and epsilon = (r0 / a) / tau_e. */
(function (root) {
  'use strict';
  /* ---------- mixture ---------- */
  function mixture(o) { return { g: o.g || 1.2, Q: o.Q != null ? o.Q : 50, Ea: o.Ea != null ? o.Ea : 25, k: o.k || 1 }; }
  /* constant-volume explosion from temperature T (density fixed): returns ignition delay (time of peak heat release) and excitation time (5% of peak to peak) */
  function explosion(m, T0, k) {
    k = k || m.k; const g = m.g, Q = m.Q, Ea = m.Ea, Tof = Y => T0 + (g - 1) * Q * (1 - Y), w = Y => k * Y * Math.exp(-Ea / Tof(Y));
    /* integrate in Y instead of t: dt = -dY / w(Y); heat release rate is proportional to w */
    const N = 4000; let t = 0, Y = 1 - 1e-9, best = { w: 0, t: 0 }, hist = [];
    /* log-spaced steps in reaction progress 1 - Y from 1e-9 to 1 - 1e-6 */
    const s0 = Math.log(1e-9), s1 = Math.log(1 - 1e-6); let prev = 1e-9;
    for (let i = 1; i <= N; i++) { const p = Math.exp(s0 + (s1 - s0) * i / N), Ya = 1 - prev, Yb = 1 - p, Ym = 0.5 * (Ya + Yb), wm = w(Ym); t += (p - prev) / wm; prev = p; const wb = w(Yb); hist.push([t, wb]); if (wb > best.w) best = { w: wb, t }; }
    let t5 = 0; for (let i = 0; i < hist.length; i++) if (hist[i][1] >= 0.05 * best.w) { t5 = hist[i][0]; break; }
    return { tau: best.t, te: best.t - t5, wmax: best.w };
  }
  /* CJ detonation of the one-step mixture at temperature T (pressure p, density p/T) */
  function cj(m, T, p) {
    T = T || 1; p = p || 1; const g = m.g, H = (g * g - 1) * m.Q / (2 * g * T), M = Math.sqrt(1 + H) + Math.sqrt(H), a = Math.sqrt(g * T), D = M * a, rho = p / T;
    const pvn = p * (1 + 2 * g / (g + 1) * (M * M - 1)), rvn = rho * (g + 1) * M * M / ((g - 1) * M * M + 2), pcj = p * (1 + g * M * M) / (g + 1), rcj = rho * (g + 1) * M * M / (1 + g * M * M);
    return { M, D, a, pvn, Tvn: pvn / rvn, pcj, Tcj: pcj / rcj, rvn, rcj };
  }
  /* ZND structure in the shock frame along the Rayleigh line; returns profile and half-reaction length */
  function znd(m, k, T, p) {
    T = T || 1; p = p || 1; k = k || m.k; const c = cj(m, T, p), g = m.g, Q = m.Q, rho0 = p / T, D = c.D, mdot = rho0 * D, Pm = p + rho0 * D * D;
    /* state at reaction progress lam (1 - Y): solve momentum + energy for specific volume v (strong-shock branch) */
    /* h + u^2/2 = h0 + D^2/2 + Q lam with h = g/(g-1) p v, p = Pm - mdot^2 v, u = mdot v: a quadratic in v; the compressed (smaller) root is the ZND branch */
    const state = lam => { const A = mdot * mdot * (0.5 - g / (g - 1)), B = g / (g - 1) * Pm, C = -(g / (g - 1) * p / rho0 + 0.5 * D * D + Q * lam), disc = Math.max(0, B * B - 4 * A * C), r1 = (-B + Math.sqrt(disc)) / (2 * A), r2 = (-B - Math.sqrt(disc)) / (2 * A), v = Math.min(r1 > 0 ? r1 : 1e9, r2 > 0 ? r2 : 1e9), pr = Pm - mdot * mdot * v; return { v, p: pr, T: pr * v, u: mdot * v }; };
    /* d x / d lam = u / omega, omega = k (1 - lam) exp(-Ea/T) */
    const N = 3000, prof = []; let x = 0, half = null;
    prof.push(Object.assign({ x: 0, lam: 0 }, state(0)));
    const L = [];
    for (let i = 0; i <= N; i++) { const f = i / N; L.push(f < 0.5 ? 0.5 * Math.pow(2 * f, 3) : 1 - 0.5 * Math.pow(2 * (1 - f), 3) * (1 - 1e-6)); }
    for (let i = 1; i < L.length; i++) { const la = Math.min(L[i - 1], 1 - 1e-6), lb = Math.min(L[i], 1 - 1e-6); if (lb <= la) continue; const lm = 0.5 * (la + lb), s = state(lm), om = k * (1 - lm) * Math.exp(-m.Ea / s.T); x += s.u / om * (lb - la); const sb = state(lb); prof.push({ x, lam: lb, p: sb.p, T: sb.T, u: sb.u, v: sb.v }); if (half == null && lb >= 0.5) half = x; }
    return { cj: c, prof, half };
  }
  /* rate constant that makes the ZND half-reaction length of the unburnt mixture equal to 1 */
  function kForHalf(m) { const z = znd(m, 1); return z.half; }

  /* ---------- 1D reactive Euler ---------- */
  function sim(m, o) {
    const g = m.g, Q = m.Q, Ea = m.Ea, k = o.k, N = o.N || 1000, Lx = o.L, dx = Lx / N, NG = 2, n = N + 2 * NG;
    const r = new Float64Array(n), mu = new Float64Array(n), E = new Float64Array(n), rY = new Float64Array(n);
    const prim = (i) => { const rho = r[i], u = mu[i] / rho, Y = Math.min(1, Math.max(0, rY[i] / rho)), p = (g - 1) * (E[i] - 0.5 * rho * u * u - rho * Q * Y); return [rho, u, Math.max(1e-6, p), Y]; };
    for (let i = 0; i < N; i++) { const x = (i + 0.5) * dx, st = o.init(x), j = i + NG; r[j] = st.rho; mu[j] = st.rho * st.u; E[j] = st.p / (g - 1) + 0.5 * st.rho * st.u * st.u + st.rho * Q * st.Y; rY[j] = st.rho * st.Y; }
    const W = [new Float64Array(n), new Float64Array(n), new Float64Array(n), new Float64Array(n)];
    const bc = () => { for (let gI = 0; gI < NG; gI++) { /* x = 0: wall (symmetry) */ const a = NG - 1 - gI, b = NG + gI; r[a] = r[b]; mu[a] = -mu[b]; E[a] = E[b]; rY[a] = rY[b]; /* x = L: zero gradient */ const c = N + NG + gI, d = N + NG - 1; r[c] = r[d]; mu[c] = mu[d]; E[c] = E[d]; rY[c] = rY[d]; } };
    const lim = (a, b) => (a * b <= 0 ? 0 : (a > 0 ? Math.min(a, b) : Math.max(a, b))); /* minmod */
    function flux(L, R, F) { /* HLLC on primitive states [rho,u,p,Y] */
      const aL = Math.sqrt(g * L[2] / L[0]), aR = Math.sqrt(g * R[2] / R[0]), SL = Math.min(L[1] - aL, R[1] - aR), SR = Math.max(L[1] + aL, R[1] + aR);
      const EL = L[2] / (g - 1) + 0.5 * L[0] * L[1] * L[1] + L[0] * Q * L[3], ER = R[2] / (g - 1) + 0.5 * R[0] * R[1] * R[1] + R[0] * Q * R[3];
      const SM = (R[2] - L[2] + L[0] * L[1] * (SL - L[1]) - R[0] * R[1] * (SR - R[1])) / (L[0] * (SL - L[1]) - R[0] * (SR - R[1]));
      const f = (s, e) => [s[0] * s[1], s[0] * s[1] * s[1] + s[2], (e + s[2]) * s[1], s[0] * s[1] * s[3]];
      if (SL >= 0) { const q = f(L, EL); F[0] = q[0]; F[1] = q[1]; F[2] = q[2]; F[3] = q[3]; return; }
      if (SR <= 0) { const q = f(R, ER); F[0] = q[0]; F[1] = q[1]; F[2] = q[2]; F[3] = q[3]; return; }
      const s = SM >= 0 ? L : R, S = SM >= 0 ? SL : SR, e = SM >= 0 ? EL : ER, q = f(s, e), c = s[0] * (S - s[1]) / (S - SM), Us = [c, c * SM, c * (e / s[0] + (SM - s[1]) * (SM + s[2] / (s[0] * (S - s[1])))), c * s[3]], U = [s[0], s[0] * s[1], e, s[0] * s[3]];
      for (let v = 0; v < 4; v++) F[v] = q[v] + S * (Us[v] - U[v]);
    }
    const P = new Array(n), Fx = [new Float64Array(n + 1), new Float64Array(n + 1), new Float64Array(n + 1), new Float64Array(n + 1)], tmp = [0, 0, 0, 0];
    let t = 0, steps = 0; const out = { frames: [], front: [], pmax: 1 };
    function react(dt) { for (let i = NG; i < N + NG; i++) { const [rho, u, p, Y] = prim(i); if (Y <= 0) continue; const T = p / rho, kk = k * Math.exp(-Ea / T); let Yn = Y * Math.exp(-kk * dt); if (Yn < 1e-12) Yn = 0; rY[i] = rho * Yn; /* E unchanged: chemical energy becomes heat */ } }
    function hydro(dt) {
      bc(); for (let i = 0; i < n; i++) P[i] = prim(i);
      /* MUSCL-Hancock: limited slopes in primitive variables, half-step predictor */
      const Lf = new Array(n), Rf = new Array(n);
      for (let i = 1; i < n - 1; i++) { const a = P[i - 1], b = P[i], c = P[i + 1], d = [0, 0, 0, 0]; for (let v = 0; v < 4; v++) d[v] = lim(b[v] - a[v], c[v] - b[v]);
        const rho = b[0], u = b[1], p = b[2], dr = [ -(u * d[0] + rho * d[1]), -(u * d[1] + d[2] / rho), -(g * p * d[1] + u * d[2]), -u * d[3] ], h = 0.5 * dt / dx;
        const L = [], R = []; for (let v = 0; v < 4; v++) { L.push(b[v] - 0.5 * d[v] + h * dr[v]); R.push(b[v] + 0.5 * d[v] + h * dr[v]); }
        L[0] = Math.max(1e-6, L[0]); R[0] = Math.max(1e-6, R[0]); L[2] = Math.max(1e-6, L[2]); R[2] = Math.max(1e-6, R[2]); L[3] = Math.min(1, Math.max(0, L[3])); R[3] = Math.min(1, Math.max(0, R[3])); Lf[i] = L; Rf[i] = R; }
      for (let i = NG; i <= N + NG; i++) { flux(Rf[i - 1], Lf[i], tmp); Fx[0][i] = tmp[0]; Fx[1][i] = tmp[1]; Fx[2][i] = tmp[2]; Fx[3][i] = tmp[3]; }
      const c = dt / dx; for (let i = NG; i < N + NG; i++) { r[i] -= c * (Fx[0][i + 1] - Fx[0][i]); mu[i] -= c * (Fx[1][i + 1] - Fx[1][i]); E[i] -= c * (Fx[2][i + 1] - Fx[2][i]); rY[i] -= c * (Fx[3][i + 1] - Fx[3][i]); if (rY[i] < 0) rY[i] = 0; if (rY[i] > r[i]) rY[i] = r[i]; }
    }
    function dtCFL() { let s = 0; for (let i = NG; i < N + NG; i++) { const [rho, u, p] = prim(i), a = Math.sqrt(g * p / rho); s = Math.max(s, Math.abs(u) + a); } return (o.cfl || 0.6) * dx / s; }
    function snap() { const f = { t, p: new Float32Array(N), T: new Float32Array(N), Y: new Float32Array(N) }; let fr = 0; for (let i = 0; i < N; i++) { const [rho, , p, Y] = prim(i + NG); f.p[i] = p; f.T[i] = p / rho; f.Y[i] = Y; if (Y < 0.5) fr = (i + 0.5) * dx; if (p > out.pmax) out.pmax = p; } out.frames.push(f); out.front.push([t, fr]); }
    snap(); const tEnd = o.tEnd, every = tEnd / (o.frames || 160); let next = every;
    while (t < tEnd && steps < (o.maxSteps || 200000)) { let dt = Math.min(dtCFL(), tEnd - t); if (dt <= 0) break; react(dt / 2); hydro(dt); react(dt / 2); t += dt; steps++; if (t >= next - 1e-12) { snap(); next += every; } if (o.stopAt && out.front[out.front.length - 1][1] >= o.stopAt) break; }
    out.steps = steps; out.dx = dx; out.N = N; out.L = Lx; return out;
  }
  /* front speed over the last part of the run */
  function frontSpeed(out, frac) { const f = out.front, n = f.length, i0 = Math.max(0, Math.floor(n * (1 - (frac || 0.3)))); const a = f[i0], b = f[n - 1]; return b[0] > a[0] ? (b[1] - a[1]) / (b[0] - a[0]) : 0; }

  /* ---------- hot spot problem ---------- */
  /* Hot spot of radius r0 at the closed end: temperature falls linearly from Tc at x = 0 to Ta at x = r0; pressure uniform (p = 1).
     Time unit: the ignition delay at the hot-spot centre (k is chosen so that tau_i(Tc) = 1). */
  function hotspot(m, o) {
    const Ta = o.Ta, Tc = o.Tc, r0 = o.r0, base = explosion(m, Tc, 1), k = base.tau; /* with k = tau(k=1) the delay at Tc becomes 1 */
    const ex = T => explosion(m, T, k), ac = Math.sqrt(m.g * Tc), dT = (Tc - Ta) / r0;
    const e1 = ex(Tc), dTau = (ex(Tc - 0.01 * (Tc - Ta)).tau - e1.tau) / (-0.01 * (Tc - Ta)), ua = 1 / Math.abs(dTau * dT), xi = ac / ua, eps = (r0 / ac) / e1.te;
    return { k, xi, eps, ua, ac, tau: e1.tau, te: e1.te, tauA: ex(Ta).tau };
  }
  function runHotspot(m, o) {
    const H = hotspot(m, o), Ta = o.Ta, Tc = o.Tc, r0 = o.r0, L = o.L || Math.max(6 * r0, 12), ca = cj(m, Ta, 1);
    const init = x => { const T = x < r0 ? Tc - (Tc - Ta) * x / r0 : Ta; return { rho: 1 / T, u: 0, p: 1, Y: 1 }; };
    const tEnd = o.tEnd || Math.min(H.tauA * 0.9, 1.2 + L / (0.6 * ca.D) + 1.5);
    const out = sim(Object.assign({}, m), { k: H.k, N: o.N || 1000, L, init, tEnd, frames: o.frames || 160, stopAt: 0.97 * L });
    const Dm = frontSpeed(out, 0.35), regime = classify(out, ca, Dm, H.xi);
    return Object.assign(out, { H, cjA: ca, Dm, regime, r0, Ta, Tc });
  }
  function classify(out, ca, Dm, xi) {
    const pk = out.pmax, last = out.frames[out.frames.length - 1]; let pl = 0; for (let i = 0; i < last.p.length; i++) pl = Math.max(pl, last.p[i]);
    return regimeOf(Dm / ca.D, pk / ca.pcj, pl / ca.pcj, xi);
  }
  /* outcome from the front speed (in D_CJ), peak and final pressure (in p_CJ) and the gradient number xi */
  function regimeOf(d, pk, pl, xi) {
    if (d >= 0.8 && d < 1.35 && pl >= 0.7) return R_DET;
    if (d >= 1.35 || (xi != null && xi < 1 && pk >= 0.5)) return R_SUP;
    if (pk >= 0.5) return R_SUB;
    return R_DEF;
  }
  const R_DET = { id: 'det', name: 'Developing detonation', text: 'The reaction front and the pressure wave it makes lock together and run at close to the Chapman-Jouguet speed. This is Zel\'dovich\'s gradient mechanism: the hot spot did the work of a strong igniter.' };
  const R_SUP = { id: 'sup', name: 'Supersonic auto-ignition', text: 'The gradient is gentle, so the ignition front sweeps out faster than sound: the pocket goes off almost all at once, like a thermal explosion. A pressure pulse is released, but no shock stays coupled to the front.' };
  const R_SUB = { id: 'sub', name: 'Subsonic auto-ignition', text: 'The gradient is steep, so the ignition front is slower than sound. Pressure waves run ahead of it and weaken; the reaction carries on as a fast flame, not a detonation.' };
  const R_DEF = { id: 'def', name: 'Deflagration only', text: 'The hot spot burns without making much pressure. The front moves far slower than a detonation.' };


  /* choose the hot spot from the two regime numbers: epsilon sets its radius, xi its temperature drop */
  function design(m, xi, eps, Tc) {
    Tc = Tc || 3; const k = explosion(m, Tc, 1).tau, e = explosion(m, Tc, k), a = Math.sqrt(m.g * Tc), h = 0.002 * Tc, dTau = (explosion(m, Tc - h, k).tau - explosion(m, Tc + h, k).tau) / (2 * h);
    const r0 = eps * a * e.te, dT = xi * r0 / (a * dTau), Ta = Tc - dT; return { r0, Ta, Tc, k, te: e.te, a, ok: Ta > 1.05, tauA: Ta > 1.05 ? explosion(m, Ta, k).tau : 0 };
  }
  function runRegime(m, xi, eps, o) {
    o = o || {}; const d = design(m, xi, eps, o.Tc); if (!d.ok) return { d, regime: { id: 'na', name: 'Out of range', text: 'That combination needs an ambient colder than the unburnt gas.' } };
    const L = Math.max(5 * d.r0, 20 * d.a * d.te, 8), ca = cj(m, d.Ta, 1), N = o.N || 900;
    const init = x => { const T = x < d.r0 ? d.Tc - (d.Tc - d.Ta) * x / d.r0 : d.Ta; return { rho: 1 / T, u: 0, p: 1, Y: 1 }; };
    const tEnd = Math.min(0.92 * d.tauA, 1.3 + 1.4 * L / ca.D);
    const out = sim(m, { k: d.k, N, L, init, tEnd, frames: o.frames || 140, stopAt: 0.96 * L });
    const Dm = frontSpeed(out, 0.3); return Object.assign(out, { d, cjA: ca, Dm, regime: classify(out, ca, Dm, xi), xi, eps });
  }
  /* hot spot of radius r0 and temperature excess dT in an ambient at Ta; length unit = ZND half-reaction length of the ambient's CJ detonation */
  function setup(m, Ta) { const k = znd(m, 1, Ta, 1).half; return { k, Ta, cjA: cj(m, Ta, 1), tauA: explosion(m, Ta, k).tau }; }
  function regimeNumbers(m, S, r0, dT) {
    const Tc = S.Ta + dT, e = explosion(m, Tc, S.k), a = Math.sqrt(m.g * Tc), h = 0.002 * Tc, dTau = (explosion(m, Tc - h, S.k).tau - explosion(m, Tc + h, S.k).tau) / (2 * h);
    const grad = dT / r0, ua = 1 / (dTau * grad); return { Tc, tau: e.tau, te: e.te, a, ua, xi: a / ua, eps: r0 / a / e.te };
  }
  function runHot(m, S, r0, dT, o) {
    o = o || {}; const R = regimeNumbers(m, S, r0, dT), L = Math.max(4 * r0, o.minL || 40), N = Math.min(o.maxN || 2400, Math.round((o.ppl || 8) * L));
    const init = x => { const T = x < r0 ? R.Tc - dT * x / r0 : S.Ta; return { rho: 1 / T, u: 0, p: 1, Y: 1 }; };
    const tEnd = Math.min(1.3 * S.tauA, R.tau + 1.6 * L / S.cjA.D + 3 * R.te);
    const out = sim(m, { k: S.k, N, L, init, tEnd, frames: o.frames || 150, stopAt: 0.95 * L });
    const Dm = frontSpeed(out, 0.3); return Object.assign(out, { R, S, r0, dT, Dm, regime: classify(out, S.cjA, Dm, R.xi) });
  }
  /* hot spot (r0, dT) that has the requested xi and epsilon, by fixed-point iteration */
  function fromRegime(m, S, xi, eps) {
    let dT = 0.1 * S.Ta, r0 = 10;
    for (let it = 0; it < 30; it++) { const R = regimeNumbers(m, S, r0, dT), r0n = eps * R.a * R.te, dTn = dT * xi / R.xi * (r0n / r0); r0 = r0n; dT = Math.min(3 * S.Ta, Math.max(1e-4, dTn)); }
    return { r0, dT };
  }
  const API = { regimeOf, fromRegime, setup, regimeNumbers, runHot, design, runRegime, mixture, explosion, cj, znd, kForHalf, sim, frontSpeed, hotspot, runHotspot };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.VDDT = API;
})(typeof self !== 'undefined' ? self : this);
