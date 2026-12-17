/* Vyadh Flight Dynamics Lab: small-disturbance longitudinal dynamics of a rigid aircraft.
   Stability-axis equations in Nelson's form, dimensional derivatives built from non-dimensional ones,
   exact eigenvalues of the 4x4 system matrix (characteristic polynomial by Faddeev-LeVerrier, roots by
   Durand-Kerner), classic short-period and phugoid approximations, MIL-F-8785C damping levels, and a
   fourth-order Runge-Kutta time response to elevator inputs. SI units inside. */
(function (G) {
  var g0 = 9.80665, D2R = Math.PI / 180;
  function isa(h) {
    h = Math.max(0, Math.min(20000, h || 0)); var T, p;
    if (h <= 11000) { T = 288.15 - 0.0065 * h; p = 101325 * Math.pow(T / 288.15, 5.25588); }
    else { T = 216.65; p = 22632.06 * Math.exp(-g0 * (h - 11000) / (287.053 * T)); }
    return { T: T, p: p, rho: p / (287.053 * T), a: Math.sqrt(1.4 * 287.053 * T) };
  }
  /* representative data for typical aircraft in cruise (textbook-style values; edit them freely) */
  var PRESETS = {
    light: { name: 'Light single-engine aircraft (Cessna 182 class), cruise', h: 1524, U: 67.06, m: 1202, S: 16.165, c: 1.494, Iyy: 1825,
      CD1: 0.032, CDu: 0, CDa: 0.121, CLu: 0, CLa: 4.41, CLad: 1.7, CLq: 3.9, Cmu: 0, Cma: -0.613, Cmad: -7.27, Cmq: -12.4, CLde: 0.43, Cmde: -1.122, CL0: 0.307, Cm0: 0.04 },
    jet: { name: 'Business jet (Learjet 24 class), cruise at Mach 0.7', h: 12192, U: 206.35, m: 5897, S: 21.37, c: 2.146, Iyy: 25489,
      CD1: 0.0335, CDu: 0.104, CDa: 0.3, CLu: 0.4, CLa: 5.84, CLad: 2.2, CLq: 4.7, Cmu: 0.05, Cma: -0.64, Cmad: -6.7, Cmq: -15.5, CLde: 0.46, Cmde: -1.24, CL0: 0.13, Cm0: 0.0 },
    trainer: { name: 'Jet trainer class, low-level cruise', h: 1000, U: 150, m: 4300, S: 17.0, c: 2.0, Iyy: 12000,
      CD1: 0.03, CDu: 0, CDa: 0.2, CLu: 0, CLa: 4.8, CLad: 1.5, CLq: 4.0, Cmu: 0, Cma: -0.55, Cmad: -5.5, Cmq: -13.0, CLde: 0.45, Cmde: -1.1, CL0: 0.1, Cm0: 0.02 }
  };
  function build(p) {
    var at = isa(p.h), rho = at.rho, U = p.U, qS = 0.5 * rho * U * U * p.S, m = p.m, c = p.c, I = p.Iyy;
    var CL1 = m * g0 / qS;
    var Xu = -qS * (p.CDu + 2 * p.CD1) / (m * U), Xw = qS * (CL1 - p.CDa) / (m * U);
    var Zu = -qS * (p.CLu + 2 * CL1) / (m * U), Zw = -qS * (p.CLa + p.CD1) / (m * U), Zde = -qS * p.CLde / m;
    var Mu = qS * c * p.Cmu / (I * U), Mw = qS * c * p.Cma / (I * U), Mwd = qS * c * c * p.Cmad / (2 * I * U * U);
    var Mq = qS * c * c * p.Cmq / (2 * I * U), Mde = qS * c * p.Cmde / I;
    var A = [[Xu, Xw, 0, -g0], [Zu, Zw, U, 0], [Mu + Mwd * Zu, Mw + Mwd * Zw, Mq + Mwd * U, 0], [0, 0, 1, 0]];
    var B = [0, Zde, Mde + Mwd * Zde, 0];
    var aT = (CL1 - p.CL0) / p.CLa, deT = -(p.Cm0 + p.Cma * aT) / p.Cmde;
    return { A: A, B: B, U: U, CL1: CL1, rho: rho, M: U / at.a, qbar: qS / p.S, aTrim: aT / D2R, deTrim: deT / D2R, SM: -p.Cma / p.CLa,
      d: { Xu: Xu, Xw: Xw, Zu: Zu, Zw: Zw, Zde: Zde, Mu: Mu, Mw: Mw, Mwd: Mwd, Mq: Mq, Mde: Mde } };
  }
  /* complex helpers */
  function cm(a, b) { return [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]]; }
  function cdv(a, b) { var d = b[0] * b[0] + b[1] * b[1]; return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d]; }
  function charPoly(A) { /* Faddeev-LeVerrier: returns [1, c1, ..., cn] for det(sI - A) */
    var n = A.length, Mk = A.map(function (r) { return r.map(function () { return 0; }); }), c = [1], k, i, j, l;
    var I = function (i, j) { return i === j ? 1 : 0; };
    var Mprev = Mk.map(function (r, i) { return r.map(function (v, j) { return 0; }); });
    for (k = 1; k <= n; k++) {
      var Mn = [];
      for (i = 0; i < n; i++) { Mn.push([]); for (j = 0; j < n; j++) { var s = 0; for (l = 0; l < n; l++) s += A[i][l] * Mprev[l][j]; Mn[i].push(s + c[k - 1] * I(i, j)); } }
      var AM = 0; for (i = 0; i < n; i++) for (l = 0; l < n; l++) AM += A[i][l] * Mn[l][i];
      c.push(-AM / k); Mprev = Mn;
    }
    return c;
  }
  function roots(c) { /* Durand-Kerner for monic polynomial coefficients c[0]=1 */
    var n = c.length - 1, z = [], i, it, k;
    var R = 1 + Math.max.apply(null, c.slice(1).map(Math.abs));
    for (i = 0; i < n; i++) { var ang = 2 * Math.PI * i / n + 0.4; z.push([R * 0.5 * Math.cos(ang), R * 0.5 * Math.sin(ang)]); }
    function P(x) { var r = [1, 0]; for (var k = 1; k <= n; k++) { r = cm(r, x); r[0] += c[k]; } return r; }
    for (it = 0; it < 500; it++) {
      var mx = 0;
      for (i = 0; i < n; i++) {
        var den = [1, 0]; for (k = 0; k < n; k++) if (k !== i) den = cm(den, [z[i][0] - z[k][0], z[i][1] - z[k][1]]);
        var dz = cdv(P(z[i]), den); z[i] = [z[i][0] - dz[0], z[i][1] - dz[1]]; mx = Math.max(mx, Math.hypot(dz[0], dz[1]));
      }
      if (mx < 1e-13) break;
    }
    return z.map(function (v) { return [v[0], Math.abs(v[1]) < 1e-9 ? 0 : v[1]]; });
  }
  function mode(pair) {
    var a = pair[0], b = pair[1];
    if (a[1] !== 0 || b[1] !== 0) { var re = a[0], im = Math.abs(a[1]), wn = Math.hypot(re, im), z = -re / wn;
      return { osc: true, wn: wn, zeta: z, wd: im, T: 2 * Math.PI / im, th: re < 0 ? Math.log(2) / -re : null, t2: re > 0 ? Math.log(2) / re : null, re: re, roots: pair }; }
    var o = { osc: false, roots: pair, tau: pair.map(function (r) { return r[0] < 0 ? -1 / r[0] : null; }), unstable: pair.some(function (r) { return r[0] > 1e-9; }) };
    if (a[0] < 0 && b[0] < 0) { o.overdamped = true; o.wn = Math.sqrt(a[0] * b[0]); o.zeta = -(a[0] + b[0]) / (2 * o.wn); } /* equivalent second-order values */
    return o;
  }
  function modes(A) {
    var ev = roots(charPoly(A)).sort(function (p, q) { return Math.hypot(q[0], q[1]) - Math.hypot(p[0], p[1]); });
    var mag = function (e) { return Math.hypot(e[0], e[1]); };
    var cx = ev.filter(function (e) { return e[1] > 0; }), re = ev.filter(function (e) { return e[1] === 0; });
    var pair = function (e) { return [e, [e[0], -e[1]]]; }, sp, ph;
    if (cx.length === 2) { sp = pair(cx[0]); ph = pair(cx[1]); }           /* classic: two oscillatory pairs */
    else if (cx.length === 1) {                                              /* one pair stays oscillatory */
      if (mag(cx[0]) >= mag(re[0])) { sp = pair(cx[0]); ph = [re[0], re[1]]; } else { sp = [re[0], re[1]]; ph = pair(cx[0]); }
    } else { sp = [ev[0], ev[1]]; ph = [ev[2], ev[3]]; }                     /* all real */
    return { eig: ev, sp: mode(sp), ph: mode(ph), classic: cx.length === 2 };
  }
  function approx(p, s) {
    var d = s.d, U = s.U, Za = U * d.Zw, Ma = U * d.Mw, Mad = U * d.Mwd;
    var wsp = Math.sqrt(Math.max(0, Za * d.Mq / U - Ma)), zsp = wsp ? -(d.Mq + Mad + Za / U) / (2 * wsp) : null;
    var wph = Math.sqrt(Math.max(0, -d.Zu * g0 / U)), zph = wph ? -d.Xu / (2 * wph) : null;
    return { wsp: wsp, zsp: zsp, wph: wph, zph: zph, lanchester: Math.SQRT2 * g0 / U };
  }
  function levels(sp, ph, cat) {
    var L = function (z, a) { if (z == null) return 3; for (var i = 0; i < a.length; i++) if (z >= a[i][0] && z <= a[i][1]) return i + 1; return 4; };
    var spL = sp.osc || sp.overdamped ? L(sp.zeta, cat === 'B' ? [[0.3, 2], [0.2, 2], [0.15, 99]] : [[0.35, 1.3], [0.25, 2], [0.15, 99]]) : 4;
    var phL = ph.osc ? (ph.zeta >= 0.04 ? 1 : ph.zeta >= 0 ? 2 : (ph.t2 && ph.t2 >= 55 ? 3 : 4)) : (ph.unstable ? 4 : ph.overdamped ? 1 : 2);
    return { sp: spL, ph: phL };
  }
  /* elevator input in degrees vs time */
  function input(kind, amp, t) {
    if (kind === 'step') return t >= 1 ? amp : 0;
    if (kind === 'pulse') return t >= 1 && t < 1.5 ? amp : 0;
    if (kind === 'doublet') return t >= 1 && t < 2 ? amp : t >= 2 && t < 3 ? -amp : 0;
    return 0;
  }
  function simulate(s, kind, ampDeg, T, dt) {
    T = T || 120; dt = dt || 0.01; var A = s.A, B = s.B, x = [0, 0, 0, 0], out = [], h = 0, n = Math.round(T / dt), every = Math.max(1, Math.round(0.05 / dt));
    function f(t, x) { var de = input(kind, ampDeg, t) * D2R, r = [0, 0, 0, 0]; for (var i = 0; i < 4; i++) { var v = B[i] * de; for (var j = 0; j < 4; j++) v += A[i][j] * x[j]; r[i] = v; } return r; }
    for (var k = 0; k <= n; k++) {
      var t = k * dt;
      if (k % every === 0) out.push({ t: t, u: x[0], a: x[1] / s.U / D2R, q: x[2] / D2R, th: x[3] / D2R, h: h, de: input(kind, ampDeg, t) });
      var k1 = f(t, x), x2 = x.map(function (v, i) { return v + k1[i] * dt / 2; }), k2 = f(t + dt / 2, x2), x3 = x.map(function (v, i) { return v + k2[i] * dt / 2; }), k3 = f(t + dt / 2, x3),
        x4 = x.map(function (v, i) { return v + k3[i] * dt; }), k4 = f(t + dt, x4);
      var gam0 = x[3] - x[1] / s.U;
      x = x.map(function (v, i) { return v + dt / 6 * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]); });
      h += s.U * (gam0 + (x[3] - x[1] / s.U)) / 2 * dt;
      if (!isFinite(x[0]) || Math.abs(x[3]) > 3) break;
    }
    return out;
  }
  function sweepSM(p, from, to, n) {
    var pts = [];
    for (var i = 0; i <= n; i++) { var sm = from + (to - from) * i / n, q = Object.assign({}, p, { Cma: -p.CLa * sm }); pts.push({ sm: sm, eig: modes(build(q).A).eig }); }
    return pts;
  }
  var API = { isa: isa, PRESETS: PRESETS, build: build, charPoly: charPoly, roots: roots, modes: modes, approx: approx, levels: levels, simulate: simulate, sweepSM: sweepSM, input: input };
  if (typeof module !== 'undefined') module.exports = API; else G.Flight = API;
})(typeof window !== 'undefined' ? window : globalThis);
