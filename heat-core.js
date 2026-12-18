/* Vyadh Heat Transfer Lab: extended surfaces (fins and heat sinks) and two-stream heat exchangers.
   SI units throughout: m, W, K. */
(function (G) {
  var METALS = { al: { name: 'Aluminium 6061', k: 167, rho: 2700 }, cu: { name: 'Copper', k: 385, rho: 8933 }, brass: { name: 'Brass', k: 110, rho: 8530 }, steel: { name: 'Stainless steel 304', k: 16.2, rho: 7900 } };
  var FLUIDS = { water: { name: 'Water', cp: 4180 }, oil: { name: 'Engine oil', cp: 2100 }, glycol: { name: 'Ethylene glycol', cp: 2415 }, air: { name: 'Air', cp: 1007 } };
  var cosh = Math.cosh, sinh = Math.sinh, tanh = Math.tanh;

  /* ---------- one fin of uniform cross-section ---------- */
  /* f: { shape: 'pin'|'plate', D, t, w, L, k, h, Tb, Tinf, tip: 'conv'|'adiab'|'inf' } */
  function fin(f) {
    var pin = f.shape === 'pin', Ac = pin ? Math.PI * f.D * f.D / 4 : f.t * f.w, P = pin ? Math.PI * f.D : 2 * (f.w + f.t);
    var m = Math.sqrt(f.h * P / (f.k * Ac)), th = f.Tb - f.Tinf, M = Math.sqrt(f.h * P * f.k * Ac) * th, L = f.L, hmk = f.h / (m * f.k), q, prof;
    if (f.tip === 'inf') { q = M; prof = function (x) { return Math.exp(-m * x); }; }
    else if (f.tip === 'adiab') { q = M * tanh(m * L); prof = function (x) { return cosh(m * (L - x)) / cosh(m * L); }; }
    else { q = M * (sinh(m * L) + hmk * cosh(m * L)) / (cosh(m * L) + hmk * sinh(m * L)); prof = function (x) { return (cosh(m * (L - x)) + hmk * sinh(m * (L - x))) / (cosh(m * L) + hmk * sinh(m * L)); }; }
    var Af = P * L + (f.tip === 'conv' ? Ac : 0), eta = q / (f.h * Af * th), eff = q / (f.h * Ac * th);
    var Lc = L + (pin ? f.D / 4 : f.t / 2), etaCorr = tanh(m * Lc) / (m * Lc);        /* corrected-length approximation */
    var Bi = f.h * (pin ? f.D / 4 : f.t / 2) / f.k;
    return { Ac: Ac, P: P, m: m, mL: m * L, M: M, q: q, Af: Af, eta: eta, eff: eff, Lc: Lc, etaCorr: etaCorr, Bi: Bi, theta: function (x) { return th * prof(x); }, T: function (x) { return f.Tinf + th * prof(x); }, Ttip: f.Tinf + th * prof(L), th: th };
  }
  /* finite-difference check of the fin equation d2θ/dx2 - m2 θ = 0 (tridiagonal solve) */
  function finFD(f, n) {
    var r = fin(f), m2 = r.m * r.m, L = f.L, dx = L / n, th = r.th, a = [], b = [], c = [], d = [], i;
    for (i = 0; i <= n; i++) { a.push(1); b.push(-(2 + m2 * dx * dx)); c.push(1); d.push(0); }
    b[0] = 1; c[0] = 0; d[0] = th;                                                                    /* base */
    if (f.tip === 'adiab') { a[n] = 2; b[n] = -(2 + m2 * dx * dx); }
    else if (f.tip === 'conv') { a[n] = 2; b[n] = -(2 + m2 * dx * dx + 2 * dx * f.h / f.k); }
    else { a[n] = 0; b[n] = 1; d[n] = th * Math.exp(-r.m * L); }
    for (i = 1; i <= n; i++) { var w = a[i] / b[i - 1]; b[i] -= w * c[i - 1]; d[i] -= w * d[i - 1]; }      /* Thomas algorithm */
    var x = new Array(n + 1); x[n] = d[n] / b[n]; for (i = n - 1; i >= 0; i--) x[i] = (d[i] - c[i] * x[i + 1]) / b[i];
    var q = f.k * r.Ac * (x[0] - x[1]) / dx + f.h * r.P * dx / 2 * x[0] * 0;                             /* conduction into the fin at the base */
    q = f.k * r.Ac * (-(-3 * x[0] + 4 * x[1] - x[2]) / (2 * dx));
    return { theta: x, q: q, dx: dx };
  }
  /* ---------- heat sink: N fins on a square base ---------- */
  function sink(f, N, W) {
    var r = fin(f), Ab = W * W, At = N * r.Af + (Ab - N * r.Ac), etaO = 1 - N * r.Af / At * (1 - r.eta), q = f.h * At * etaO * r.th, qBare = f.h * Ab * r.th;
    return { fin: r, N: N, At: At, etaO: etaO, q: q, qBare: qBare, gain: q / qBare, Rth: r.th / q };
  }

  /* ---------- heat exchangers: effectiveness-NTU, with LMTD as a check ---------- */
  function effectiveness(type, NTU, Cr) {
    if (Cr < 1e-9) return 1 - Math.exp(-NTU);
    switch (type) {
      case 'parallel': return (1 - Math.exp(-NTU * (1 + Cr))) / (1 + Cr);
      case 'counter': return Math.abs(1 - Cr) < 1e-9 ? NTU / (1 + NTU) : (1 - Math.exp(-NTU * (1 - Cr))) / (1 - Cr * Math.exp(-NTU * (1 - Cr)));
      case 'shell': { var s = Math.sqrt(1 + Cr * Cr), e = Math.exp(-NTU * s); return 2 / (1 + Cr + s * (1 + e) / (1 - e)); }
      case 'cross': return 1 - Math.exp(Math.pow(NTU, 0.22) / Cr * (Math.exp(-Cr * Math.pow(NTU, 0.78)) - 1));
    }
    return 0;
  }
  /* x: { type, mh, cph, Thi, mc, cpc, Tci, U, D, L } -> outlet temperatures, duty, profiles along the length */
  function exchanger(x) {
    var Ch = x.mh * x.cph, Cc = x.mc * x.cpc, Cmin = Math.min(Ch, Cc), Cmax = Math.max(Ch, Cc), Cr = Cmin / Cmax, A = Math.PI * x.D * x.L, NTU = x.U * A / Cmin;
    var eps = effectiveness(x.type, NTU, Cr), qmax = Cmin * (x.Thi - x.Tci), q = eps * qmax, Tho = x.Thi - q / Ch, Tco = x.Tci + q / Cc;
    var d1, d2; if (x.type === 'parallel') { d1 = x.Thi - x.Tci; d2 = Tho - Tco; } else { d1 = x.Thi - Tco; d2 = Tho - x.Tci; }
    var lmtd = Math.abs(d1 - d2) < 1e-9 * Math.abs(d1) ? d1 : (d1 - d2) / Math.log(d1 / d2), F = x.type === 'shell' || x.type === 'cross' ? q / (x.U * A * lmtd) : 1;
    /* profiles for the double-pipe arrangements (hot stream flows from x = 0) */
    var prof = [], n = 60, Pw = Math.PI * x.D;
    for (var i = 0; i <= n; i++) {
      var s = x.L * i / n, Th, Tc;
      if (x.type === 'parallel') { var dT = d1 * Math.exp(-x.U * Pw * s * (1 / Ch + 1 / Cc)), qq = (d1 - dT) / (1 / Ch + 1 / Cc); Th = x.Thi - qq / Ch; Tc = x.Tci + qq / Cc; }
      else { var k = 1 / Ch - 1 / Cc, qq2; if (Math.abs(k) < 1e-12) qq2 = d1 * x.U * Pw * s; else { var dT2 = d1 * Math.exp(-x.U * Pw * s * k); qq2 = (d1 - dT2) / k; } Th = x.Thi - qq2 / Ch; Tc = Tco - qq2 / Cc; }
      prof.push([s, Th, Tc]);
    }
    if (x.type === 'shell' || x.type === 'cross') prof = null;
    return { Ch: Ch, Cc: Cc, Cmin: Cmin, Cmax: Cmax, Cr: Cr, A: A, NTU: NTU, eps: eps, q: q, qmax: qmax, Tho: Tho, Tco: Tco, lmtd: lmtd, F: F, d1: d1, d2: d2, prof: prof, cross: x.type === 'counter' && Tco > Tho };
  }
  /* effectiveness against NTU for every arrangement, for the chart */
  function epsCurves(Cr, ntuMax) { var types = ['parallel', 'counter', 'shell', 'cross'], out = {}; types.forEach(function (t) { var pts = []; for (var i = 0; i <= 60; i++) { var N = ntuMax * i / 60; pts.push([N, i ? effectiveness(t, N, Cr) : 0]); } out[t] = pts; }); return out; }

  var api = { METALS: METALS, FLUIDS: FLUIDS, fin: fin, finFD: finFD, sink: sink, effectiveness: effectiveness, exchanger: exchanger, epsCurves: epsCurves };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else G.VHeat = api;
})(this);
