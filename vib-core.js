/* Vyadh Vibration Lab: physics core (window.VVib).
   One degree of freedom: m x'' + c x' + k x = excitation, free or harmonic (force, base motion, rotating unbalance),
   with an optional tuned vibration absorber (a second mass m2 on k2, c2 riding on the first).
   Units SI: kg, N/m, N·s/m, m, rad/s. */
(function () {
  var C = {
    add: function (a, b) { return [a[0] + b[0], a[1] + b[1]]; }, sub: function (a, b) { return [a[0] - b[0], a[1] - b[1]]; },
    mul: function (a, b) { return [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]]; },
    div: function (a, b) { var d = b[0] * b[0] + b[1] * b[1]; return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d]; },
    abs: function (a) { return Math.hypot(a[0], a[1]); }, arg: function (a) { return Math.atan2(a[1], a[0]); }
  };
  /* p: { m, k, zeta, mode: 'free'|'force'|'base'|'unbal', F0, Y, me, x0, v0, abs: { on, mu, f, zeta } } */
  function sys(p) {
    var wn = Math.sqrt(p.k / p.m), cc = 2 * Math.sqrt(p.k * p.m), c = p.zeta * cc, wd = p.zeta < 1 ? wn * Math.sqrt(1 - p.zeta * p.zeta) : 0;
    var o = { wn: wn, fn: wn / (2 * Math.PI), cc: cc, c: c, wd: wd, fd: wd / (2 * Math.PI), m1: p.m, k1: p.k, c1: c, m2: 0, k2: 0, c2: 0 };
    if (p.abs && p.abs.on) { o.m2 = p.abs.mu * p.m; o.wa = p.abs.f * wn; o.k2 = o.m2 * o.wa * o.wa; o.c2 = 2 * p.abs.zeta * o.m2 * o.wa; }
    return o;
  }
  /* reference excitation amplitude for each mode, and the complex force it puts on m1 per unit amplitude */
  function excite(p, s, w) {
    switch (p.mode) { case 'base': return [s.k1, w * s.c1]; case 'unbal': return [w * w, 0]; default: return [1, 0]; }
  }
  /* complex steady-state amplitudes per unit excitation (F0 = 1 N, Y = 1 m, or me = 1 kg·m) */
  function response(p, w, s) {
    s = s || sys(p); var F = excite(p, s, w), X1, X2 = [0, 0];
    if (s.m2 > 0) {
      var a = [s.k1 + s.k2 - w * w * s.m1, w * (s.c1 + s.c2)], b = [-s.k2, -w * s.c2], d = [s.k2 - w * w * s.m2, w * s.c2];
      var det = C.sub(C.mul(a, d), C.mul(b, b)); X1 = C.div(C.mul(d, F), det); X2 = C.div(C.mul([-b[0], -b[1]], F), det);
    } else X1 = C.div(F, [s.k1 - w * w * s.m1, w * s.c1]);
    var lag = -C.arg(X1); while (lag < -1e-9) lag += 2 * Math.PI; while (lag > 2 * Math.PI) lag -= 2 * Math.PI;
    /* force through the mount (spring and damper to the ground) per unit excitation; for base motion, relative to the base */
    var rel = p.mode === 'base' ? C.sub(X1, [1, 0]) : X1, FT = C.abs(C.mul(rel, [s.k1, w * s.c1]));
    return { X1: X1, X2: X2, A1: C.abs(X1), A2: C.abs(X2), lag: lag, FT: FT, rel: C.abs(rel) };
  }
  /* closed-form single-degree-of-freedom results at forcing frequency w */
  function steady(p, w) {
    var s = sys(p), r = w / s.wn, z = p.zeta, D = Math.sqrt(Math.pow(1 - r * r, 2) + Math.pow(2 * z * r, 2)), T = Math.sqrt(1 + Math.pow(2 * z * r, 2)) / D;
    var o = { r: r, D: D, M: 1 / D, T: T, phi: Math.atan2(2 * z * r, 1 - r * r) };
    if (p.mode === 'force') { o.X = p.F0 / p.k / D; o.FT = p.F0 * T; o.ratio = o.M; }
    else if (p.mode === 'base') { o.X = p.Y * T; o.Z = p.Y * r * r / D; o.ratio = T; o.phi = Math.atan2(2 * z * r * r * r, 1 - r * r + Math.pow(2 * z * r, 2)); o.FT = p.k * o.Z * Math.sqrt(1 + Math.pow(2 * z * r, 2)); }
    else if (p.mode === 'unbal') { o.X = p.me / p.m * r * r / D; o.ratio = r * r / D; o.FT = p.me * w * w * T; }
    return o;
  }
  /* amplitude and lag against frequency ratio, normalised the usual way for the mode */
  function frf(p, rmax, n) {
    var s = sys(p), out = []; n = n || 400;
    for (var i = 1; i <= n; i++) {
      var r = rmax * i / n, w = r * s.wn, R = response(p, w, s), A = R.A1;
      if (p.mode === 'force' || p.mode === 'free') A = A * p.k; else if (p.mode === 'unbal') A = A * p.m;
      out.push([r, A, R.lag * 180 / Math.PI, p.abs && p.abs.on ? (p.mode === 'force' || p.mode === 'free' ? R.A2 * p.k : p.mode === 'unbal' ? R.A2 * p.m : R.A2) : 0]);
    }
    return out;
  }
  /* time integration, classic RK4 on [x1, v1, x2, v2] */
  function forcing(p, s, w, t) {
    var sn = Math.sin(w * t), cs = Math.cos(w * t);
    switch (p.mode) {
      case 'force': return { F: p.F0 * sn, y: 0, yd: 0 };
      case 'base': return { F: 0, y: p.Y * sn, yd: p.Y * w * cs };
      case 'unbal': return { F: p.me * w * w * sn, y: 0, yd: 0 };
    }
    return { F: 0, y: 0, yd: 0 };
  }
  function deriv(p, s, w, t, q) {
    var e = forcing(p, s, w, t), f1 = e.F + s.k1 * (e.y - q[0]) + s.c1 * (e.yd - q[1]), a2 = 0;
    if (s.m2 > 0) { var fa = s.k2 * (q[2] - q[0]) + s.c2 * (q[3] - q[1]); f1 += fa; a2 = -fa / s.m2; }
    return [q[1], f1 / s.m1, s.m2 > 0 ? q[3] : 0, a2];
  }
  function step(p, s, w, t, q, h) {
    var k1 = deriv(p, s, w, t, q), q2 = [], q3 = [], q4 = [], i;
    for (i = 0; i < 4; i++) q2[i] = q[i] + h / 2 * k1[i]; var k2 = deriv(p, s, w, t + h / 2, q2);
    for (i = 0; i < 4; i++) q3[i] = q[i] + h / 2 * k2[i]; var k3 = deriv(p, s, w, t + h / 2, q3);
    for (i = 0; i < 4; i++) q4[i] = q[i] + h * k3[i]; var k4 = deriv(p, s, w, t + h, q4);
    for (i = 0; i < 4; i++) q[i] += h / 6 * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]);
    return q;
  }
  /* simulate from x0, v0 (free) or from rest (forced) for T seconds; returns samples every 'every' steps */
  function simulate(p, w, T, N) {
    var s = sys(p), q = p.mode === 'free' ? [p.x0 || 0, p.v0 || 0, p.x0 || 0, p.v0 || 0] : [0, 0, 0, 0];
    var per = 2 * Math.PI / Math.max(s.wn, w || 0, s.wa || 0), h = Math.min(per / 80, T / 2000), n = Math.ceil(T / h); h = T / n;
    var every = Math.max(1, Math.floor(n / (N || 1200))), out = { t: [], x: [], x2: [], e: [], h: h }, t = 0;
    for (var i = 0; i <= n; i++) {
      if (i % every === 0) { var e = forcing(p, s, w, t); out.t.push(t); out.x.push(q[0]); out.x2.push(q[2]); out.e.push(p.mode === 'base' ? e.y : e.F); }
      step(p, s, w, t, q, h); t += h;
    }
    return out;
  }
  /* exact free response of the single mass (no absorber) */
  function freeExact(p, t) {
    var s = sys(p), z = p.zeta, x0 = p.x0 || 0, v0 = p.v0 || 0, wn = s.wn;
    if (z < 1) { var wd = s.wd; return Math.exp(-z * wn * t) * (x0 * Math.cos(wd * t) + (v0 + z * wn * x0) / wd * Math.sin(wd * t)); }
    if (z === 1) return Math.exp(-wn * t) * (x0 + (v0 + wn * x0) * t);
    var q = wn * Math.sqrt(z * z - 1), s1 = -z * wn + q, s2 = -z * wn - q, A = (v0 - s2 * x0) / (s1 - s2), B = x0 - A;
    return A * Math.exp(s1 * t) + B * Math.exp(s2 * t);
  }
  window.VVib = { sys: sys, response: response, steady: steady, frf: frf, simulate: simulate, step: step, forcing: forcing, freeExact: freeExact,
    logdec: function (z) { return 2 * Math.PI * z / Math.sqrt(1 - z * z); } };
})();
