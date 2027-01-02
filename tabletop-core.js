/*! (c) 2026 Vyadh Aerospace Private Limited. All rights reserved. Copying is not permitted: https://vyadhaerospace.online/terms.html */
/* Tabletop wind tunnel design engine. SI units inside. No DOM access, so the same file runs in the page and in the tests. */
(function (root) {
  "use strict";
  var G = 1.4, R = 287.05, PATM = 101325, D2R = Math.PI / 180;
  function bis(f, a, b) { var fa = f(a), m, fm; for (var i = 0; i < 54; i++) { m = (a + b) / 2; fm = f(m); if ((fm > 0) === (fa > 0)) { a = m; fa = fm; } else b = m; } return (a + b) / 2; }
  /* gas dynamics, air as a perfect gas */
  function p0p(M) { return Math.pow(1 + 0.2 * M * M, 3.5); }
  function T0T(M) { return 1 + 0.2 * M * M; }
  function AAs(M) { return Math.pow((1 + 0.2 * M * M) / 1.2, 3) / M; }
  function Msup(ar) { return bis(function (m) { return AAs(m) - ar; }, 1, 20); }
  function nsM2(M) { return Math.sqrt((1 + 0.2 * M * M) / (1.4 * M * M - 0.2)); }
  function nsP(M) { return 1 + 2.8 / 2.4 * (M * M - 1); }
  function nsP0(M) { return Math.pow(2.4 * M * M / (0.4 * M * M + 2), 3.5) * Math.pow(nsP(M), -2.5); }
  function pm(M) { var k = Math.sqrt(6), b = Math.sqrt(M * M - 1); return k * Math.atan(b / k) - Math.atan(b); }
  function pmInv(nu) { return nu <= 0 ? 1 : bis(function (m) { return pm(m) - nu; }, 1, 60); }
  function mach(M) { return Math.asin(1 / M); }
  function thetaOf(M, b) { var s = Math.sin(b); return Math.atan(2 / Math.tan(b) * (M * M * s * s - 1) / (M * M * (1.4 + Math.cos(2 * b)) + 2)); }
  function oblique(M, th) { /* weak shock; null when detached */
    var a = mach(M), bm = a, tm = -1, i, b, t;
    for (i = 0; i <= 400; i++) { b = a + (Math.PI / 2 - a) * i / 400; t = thetaOf(M, b); if (t > tm) { tm = t; bm = b; } }
    if (th >= tm) return null;
    b = bis(function (x) { return thetaOf(M, x) - th; }, a, bm);
    var mn = nsM2(M * Math.sin(b));
    return { beta: b, M2: mn / Math.sin(b - th) };
  }
  function mu(T) { return 1.716e-5 * Math.pow(T / 273.15, 1.5) * (273.15 + 110.4) / (T + 110.4); }
  function mdot(p0, T0, As) { return p0 * As * Math.sqrt(G / (R * T0)) * Math.pow(1.2, -3); }
  /* Minimum-length planar nozzle by the method of characteristics.
     Lengths in half throat heights; corner at (0,1). */
  function moc(Me, n) {
    n = n || 60;
    var tm = pm(Me) / 2, th = [], i, k, m; for (i = 1; i <= n; i++) th.push(tm * i / n);
    var prev = [], wall = [[0, 1]], tw = tm;
    for (m = 0; m < n; m++) prev.push({ x: 0, y: 1, t: th[m], mu: mach(Math.max(pmInv(th[m]), 1.0000001)) });
    for (k = 0; k < n; k++) {
      var cur = [], P = null;
      for (m = k; m < n; m++) {
        var t = th[m] - th[k], a = mach(pmInv(th[m] + th[k])), q = prev[m], sm = Math.tan(((q.t - q.mu) + (t - a)) / 2), x, y;
        if (m === k) { y = 0; x = q.x - q.y / sm; }
        else { var sp = Math.tan(((P.t + P.mu) + (t + a)) / 2); x = (q.y - P.y + sp * P.x - sm * q.x) / (sp - sm); y = P.y + sp * (x - P.x); }
        P = { x: x, y: y, t: t, mu: a }; cur[m] = P;
      }
      var w = wall[wall.length - 1], sw = Math.tan((tw + P.t) / 2), sc = Math.tan(P.t + P.mu);
      var xw = (P.y - w[1] + sw * w[0] - sc * P.x) / (sw - sc);
      wall.push([xw, w[1] + sw * (xw - w[0])]); tw = P.t; prev = cur;
    }
    return { wall: wall, thetaMax: tm, exact: AAs(Me), got: wall[n][1] };
  }
  var mocKey = 0, mocVal = null;
  function moc60(M) { if (M !== mocKey) { mocVal = moc(M, 60); mocKey = M; } return mocVal; }
  /* turbulent displacement thickness on a flat plate, Stratford and Beavers */
  function dstar(x, M, Re) { return x <= 0 ? 0 : 0.046 * x * Math.pow(1 + 0.8 * M * M, 0.44) * Math.pow(Re * x, -0.2); }

  /* SUPERSONIC. o: M, H (m), W (m), p0 (Pa abs), T0 (K), Lt (m), k2 (second throat / test section), tankV (m3), tankP (Pa abs), fad (m3/s), wedge (rad) */
  function supersonic(o) {
    var M = o.M, H = o.H, W = o.W, p0 = o.p0, T0 = o.T0, At = H * W, ar = AAs(M), As = At / ar, r = {};
    r.areaRatio = ar; r.throatH = H / ar; r.p0p = p0p(M); r.p02 = nsP0(M);
    r.direct = p0p(M); r.exitShock = p0p(M) / nsP(M); r.start = 1 / nsP0(M);
    r.k2min = r.start / ar; r.k2 = o.k2; r.th2 = o.k2 * H; r.starts2 = o.k2 >= r.k2min;
    r.M2t = Msup(o.k2 * ar); r.runMin = 1 / nsP0(r.M2t);
    r.p0start = r.start * PATM; r.margin = p0 / r.p0start; r.startsP = p0 >= r.p0start;
    r.T = T0 / T0T(M); r.p = p0 / p0p(M); r.a = Math.sqrt(G * R * r.T); r.V = M * r.a; r.rho = r.p / (R * r.T); r.q = 0.5 * r.rho * r.V * r.V;
    r.ReM = r.rho * r.V / mu(r.T); r.mdot = mdot(p0, T0, As);
    /* nozzle contour with wall allowance */
    var c = moc60(M), h = r.throatH / 2, f = (ar - 1) / (c.got - 1), wall = [], i, x, y, L = c.wall[60][0] * h;
    for (i = 0; i < c.wall.length; i++) { x = c.wall[i][0] * h; y = h * (1 + (c.wall[i][1] - 1) * f); wall.push([x, y, dstar(x, Math.max(1, Msup(Math.max(y / h, 1))), r.ReM)]); }
    r.wall = wall; r.nozL = L; r.theta = c.thetaMax; r.mocErr = c.got / ar - 1; r.dsExit = wall[60][2]; r.allow = o.allow == null ? 2 : o.allow;
    /* lengths */
    r.Lt = o.Lt; r.Lc2 = (H - r.th2) / 2 / Math.tan(6 * D2R); r.Lth2 = 4 * H; r.hEx = 2 * H; r.Ld = (r.hEx - r.th2) / 2 / Math.tan(3.5 * D2R);
    r.hSet = Math.max(2 * H, 8 * r.throatH); r.Lcon = 0.9 * r.hSet; r.Lset = 1.5 * r.hSet;
    r.total = r.Lset + r.Lcon + L + r.Lt + r.Lc2 + r.Lth2 + r.Ld;
    /* wedge model: the reflected bow shock must miss it, and it may block at most half of the ideal starting limit */
    var s = oblique(M, o.wedge), s2 = s && oblique(s.M2, o.wedge);
    r.beta = s ? s.beta : null; r.modelL = null;
    if (s && s2) { var x1 = H / 2 / Math.tan(s.beta), dn = Math.tan(s2.beta - o.wedge), tw = Math.tan(o.wedge); r.modelL = (H / 2 + x1 * dn) / (dn + tw); r.x1 = x1; }
    r.blockMax = 1 - r.k2min; r.modelT = r.blockMax / 2 * H; r.modelB = r.modelT / 2 / Math.tan(o.wedge); r.modelMax = r.modelL == null ? r.modelB : Math.min(r.modelL, r.modelB);
    /* storage */
    var pe = p0 + o.dpReg, rho1 = o.tankP / (R * T0); r.tankEnd = pe;
    r.mAdi = o.tankP > pe ? o.tankV * rho1 * (1 - Math.pow(pe / o.tankP, 1 / G)) : 0; r.mIso = o.tankP > pe ? o.tankV * (o.tankP - pe) / (R * T0) : 0;
    r.tRun = r.mAdi / r.mdot; r.tRunIso = r.mIso / r.mdot; r.tFill = r.mAdi / (PATM / (R * T0)) / o.fad;
    r.kW = r.mdot * 1004.7 * T0 * (Math.pow(p0 / PATM, 1 / 3.5) - 1) / 1000;
    r.window = (p0 - PATM) * (o.Lt * H);
    return r;
  }

  /* SUBSONIC open-circuit suction tunnel. o: V, a (test section side m), Lt, CR, Ls, hc (cell m), hcL (m), beta (screen open area), dw (wire m), nS, Df (fan dia m), ang (equivalent cone included, rad), eta, T, p, rough */
  function fric(Re) { if (Re < 2300) return 64 / Re; var f = 0.02; for (var i = 0; i < 60; i++) f = 1 / Math.pow(2 * Math.log(Re * Math.sqrt(f)) / Math.LN10 - 0.8, 2); return f; }
  function kexp(th) { /* conical, th = half angle in degrees */
    if (th < 1.5) return 0.1033 - 0.02389 * th;
    if (th <= 5) return 0.1709 - 0.117 * th + 0.0326 * th * th + 0.001078 * Math.pow(th, 3) - 0.0009076 * Math.pow(th, 4) - 0.00001331 * Math.pow(th, 5) + 0.00001345 * Math.pow(th, 6);
    return -0.09661 + 0.04672 * th;
  }
  function subsonic(o) {
    var r = {}, rho = o.p / (R * o.T), nu = mu(o.T) / rho, At = o.a * o.a, q = 0.5 * rho * o.V * o.V, b = o.a * Math.sqrt(o.CR);
    r.rho = rho; r.q = q; r.inlet = b; r.Q = o.V * At; r.mach = o.V / Math.sqrt(G * R * o.T); r.ReM = o.V / nu;
    var Vs = o.V / o.CR, qs = 1 / (o.CR * o.CR), k = {};
    /* entry: bellmouth lip */
    k.inlet = 0.05 * qs;
    /* honeycomb, 6-12 cells long */
    var bh = Math.pow(1 - o.hct / o.hc, 2), ReD = Vs * o.hct2 / nu, lam = ReD <= 275 ? 0.375 * Math.pow(o.hct2 / o.hc, 0.4) * Math.pow(ReD, -0.1) : 0.214 * Math.pow(o.hct2 / o.hc, 0.4);
    r.hcOpen = bh; k.honeycomb = (lam * (o.hcL / o.hc + 3) * Math.pow(1 / bh, 2) + Math.pow(1 / bh - 1, 2)) * qs;
    /* screens */
    var s = 1 - o.beta, Rew = Vs * o.dw / nu, kr = Rew < 400 ? 0.785 * (1 - Rew / 354) + 1.01 : 1;
    r.Rew = Rew; r.kScreen = 1.3 * kr * s + Math.pow(s / o.beta, 2); k.screens = o.nS * r.kScreen * qs;
    /* contraction */
    var fT = fric(o.V * o.a / nu); r.Lcon = b; k.contraction = 0.32 * fT * r.Lcon / o.a;
    k.test = fT * o.Lt / o.a;
    /* diffuser, square to round */
    var D1 = Math.sqrt(4 * At / Math.PI), ar = Math.PI * o.Df * o.Df / 4 / At, th = o.ang / 2; r.AR = ar; r.Ld = (o.Df - D1) / 2 / Math.tan(th);
    var kf = (1 - 1 / (ar * ar)) * fT / (8 * Math.sin(th)), ke = kexp(th / D2R) * Math.pow((ar - 1) / ar, 2);
    k.diffuser = ar > 1 ? kf + ke : 0;
    k.exit = 1 / (ar * ar);
    r.k = k; r.K = 0; for (var n in k) r.K += k[n];
    r.dp = r.K * q; r.air = r.dp * r.Q; r.shaft = r.air / o.eta; r.er = 1 / r.K; r.vFan = r.Q / (Math.PI * o.Df * o.Df / 4);
    r.Ls = 0.5 * b; r.total = 0.1 * b + o.hcL + r.Ls + r.Lcon + o.Lt + r.Ld + 0.5 * o.Df;
    /* wall layer at the end of the test section, 1/7 law, from the contraction exit */
    var Rx = o.V * o.Lt / nu; r.delta = 0.37 * o.Lt * Math.pow(Rx, -0.2); r.dstar = r.delta / 8; r.core = o.a - 2 * r.delta;
    r.accel = Math.pow(o.a / (o.a - 2 * r.dstar), 2) - 1;
    r.chord = 0.4 * o.a / 0.5 * 0.5; r.chordRe = o.V * o.chord / nu; r.block = o.chord * (0.12 * Math.cos(10 * D2R) + Math.sin(10 * D2R)) / o.a;
    r.water = q / 9.80665; /* mm of water */
    return r;
  }
  /* wall shape, matched cubics or fifth-order polynomial; s from 0 to 1 */
  function poly5(s) { return 1 - 10 * s * s * s + 15 * s * s * s * s - 6 * s * s * s * s * s; }
  root.TT = { G: G, R: R, PATM: PATM, p0p: p0p, T0T: T0T, AAs: AAs, Msup: Msup, nsM2: nsM2, nsP: nsP, nsP0: nsP0, pm: pm, pmInv: pmInv, oblique: oblique, mu: mu, mdot: mdot, moc: moc, dstar: dstar, supersonic: supersonic, subsonic: subsonic, fric: fric, kexp: kexp, poly5: poly5 };
  if (typeof module !== "undefined") module.exports = root.TT;
})(typeof window !== "undefined" ? window : globalThis);
