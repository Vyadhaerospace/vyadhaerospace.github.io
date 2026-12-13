/* Vyadh Model Rocket Lab: Barrowman stability, centre of gravity, and a 1-D flight simulation with drag,
   ejection delay and parachute descent. Generic thrust curves for certified hobby motor classes. */
(function (G) {
  var g0 = 9.80665;
  /* generic motors: total impulse N*s, average thrust N, total mass g, propellant mass g, diameter mm, length mm, delay s, peak factor */
  var MOTORS = {
    'A8-3': { I: 2.5, F: 7.8, m: 16.2, mp: 3.1, d: 18, L: 70, delay: 3, pk: 1.9, kind: 'black powder' },
    'B6-4': { I: 5, F: 6, m: 19.4, mp: 6.2, d: 18, L: 70, delay: 4, pk: 2.4, kind: 'black powder' },
    'C6-5': { I: 10, F: 6, m: 24.4, mp: 12.5, d: 18, L: 70, delay: 5, pk: 2.3, kind: 'black powder' },
    'D12-5': { I: 17, F: 12, m: 44, mp: 24.9, d: 24, L: 70, delay: 5, pk: 2.4, kind: 'black powder' },
    'E12-6': { I: 30, F: 12, m: 58, mp: 36, d: 24, L: 95, delay: 6, pk: 2.6, kind: 'black powder' },
    'F40-7': { I: 80, F: 40, m: 125, mp: 40, d: 29, L: 124, delay: 7, pk: 1.3, kind: 'composite' },
    'G80-7': { I: 120, F: 80, m: 108, mp: 62, d: 29, L: 152, delay: 7, pk: 1.25, kind: 'composite' }
  };
  /* thrust curve: an initial peak then a sustain plateau, scaled so its area equals the total impulse */
  function curve(M) {
    var tb = M.I / M.F, pts = [[0, 0], [0.06 * tb, M.pk], [0.18 * tb, 1.15], [0.3 * tb, 0.9], [0.85 * tb, 0.9], [tb, 0]];
    var A = 0; for (var i = 1; i < pts.length; i++) A += (pts[i][0] - pts[i - 1][0]) * (pts[i][1] + pts[i - 1][1]) / 2;
    var k = M.I / A; return { tb: tb, pts: pts.map(function (p) { return [p[0], p[1] * k]; }) };
  }
  function thrustAt(C, t) {
    if (t <= 0 || t >= C.tb) return 0;
    for (var i = 1; i < C.pts.length; i++) if (t <= C.pts[i][0]) { var a = C.pts[i - 1], b = C.pts[i]; return a[1] + (b[1] - a[1]) * (t - a[0]) / (b[0] - a[0]); }
    return 0;
  }
  function isa(h) { var T = 288.15 - 0.0065 * h, rho = 1.225 * Math.pow(T / 288.15, 4.2559); return { rho: rho, a: Math.sqrt(1.4 * 287.05 * T) }; }
  function rocketCalc(r) {
    var d = r.d / 1000, R = d / 2, Ln = r.Ln / 1000, Lb = r.Lb / 1000, L = Ln + Lb;
    var Cr = r.Cr / 1000, Ct = r.Ct / 1000, s = r.span / 1000, Xs = r.sweep / 1000, N = r.N;
    /* Barrowman */
    var kN = { cone: 2 / 3, ogive: 0.466, parabolic: 0.5 }[r.nose] || 0.466;
    var CNn = 2, Xn = kN * Ln;
    var Lf = Math.sqrt(s * s + Math.pow(Xs + Ct / 2 - Cr / 2, 2));
    var CNf = (1 + R / (s + R)) * (4 * N * Math.pow(s / d, 2)) / (1 + Math.sqrt(1 + Math.pow(2 * Lf / (Cr + Ct), 2)));
    var Xb = L - Cr;
    var Xf = Xb + Xs / 3 * (Cr + 2 * Ct) / (Cr + Ct) + ((Cr + Ct) - Cr * Ct / (Cr + Ct)) / 6;
    var CP = (CNn * Xn + CNf * Xf) / (CNn + CNf);
    /* centre of gravity */
    var M = MOTORS[r.motor], mL = M.L / 1000;
    var xNose = { cone: 2 / 3, ogive: 0.6, parabolic: 0.6 }[r.nose] * Ln, xBody = Ln + Lb / 2, xFins = Xb + Cr * 0.45, xRec = Ln + 0.25 * Lb, xMot = L - mL / 2 + (r.overhang || 0) / 1000;
    var mDry = r.mNose + r.mBody + r.mFins + r.mRec;
    var momDry = r.mNose * xNose + r.mBody * xBody + r.mFins * xFins + r.mRec * xRec;
    var CG0 = (momDry + M.m * xMot) / (mDry + M.m), CGb = (momDry + (M.m - M.mp) * xMot) / (mDry + M.m - M.mp);
    var stab0 = (CP - CG0) / d, stabB = (CP - CGb) / d;
    /* flight */
    var C = curve(M), A = Math.PI * d * d / 4, m0 = (mDry + M.m) / 1000, mb = (mDry + M.m - M.mp) / 1000;
    var delay = r.delay != null ? r.delay : M.delay;
    var t = 0, h = 0, v = 0, dt = 0.002, Imp = 0, out = [], maxV = 0, maxA = 0, maxM = 0, railV = null, hb = 0, vb = 0, apo = null, tApo = 0, ej = null;
    var mass = function () { return m0 - (M.mp / 1000) * Math.min(1, Imp / M.I); };
    function acc(tt, hh, vv) { var F = thrustAt(C, tt), at = isa(Math.max(0, hh)), Dg = 0.5 * at.rho * vv * Math.abs(vv) * r.Cd * A, m = mass(); var a = (F - Dg) / m - g0; return (hh <= 0 && vv <= 0 && a < 0) ? 0 : a; }
    var k = 0;
    while (t < 120) {
      var F = thrustAt(C, t);
      var a1 = acc(t, h, v), v1 = v + a1 * dt / 2, h1 = h + v * dt / 2;
      var a2 = acc(t + dt / 2, h1, v1), v2 = v + a2 * dt / 2, h2 = h + v1 * dt / 2;
      var a3 = acc(t + dt / 2, h2, v2), v3 = v + a3 * dt, h3 = h + v2 * dt;
      var a4 = acc(t + dt, h3, v3);
      var vn = v + dt / 6 * (a1 + 2 * a2 + 2 * a3 + a4), hn = h + dt / 6 * (v + 2 * v1 + 2 * v2 + v3);
      Imp += F * dt; t += dt;
      if (hn < 0 && t < C.tb) { hn = 0; vn = Math.max(0, vn); }
      if (railV === null && hn >= r.rail) railV = vn;
      if (t <= C.tb + dt) { hb = hn; vb = vn; }
      maxV = Math.max(maxV, vn); maxA = Math.max(maxA, a1); maxM = Math.max(maxM, vn / isa(hn).a);
      if (apo === null && t > 0.05 && vn <= 0 && v > 0) { apo = hn; tApo = t; }
      if (ej === null && t >= C.tb + delay) ej = { t: t, h: hn, v: vn };
      v = vn; h = hn;
      if (k++ % 10 === 0) out.push([t, h, v]);
      if (apo !== null && ej !== null) break;
      if (t > C.tb && h <= 0) break;
    }
    if (apo === null) { apo = h; tApo = t; }
    /* parachute descent from ejection */
    var Ach = Math.PI * Math.pow(r.chute / 100, 2) / 4, rhoE = isa(Math.max(0, ej ? ej.h : apo)).rho;
    var vt = Ach > 0 ? Math.sqrt(2 * mb * g0 / (1.225 * r.CdChute * Ach)) : null;
    var hDesc = ej ? Math.max(0, ej.h) : apo, tDesc = vt ? hDesc / vt : null, drift = tDesc ? r.wind * tDesc : null;
    return {
      Xn: Xn, CNn: CNn, CNf: CNf, Xf: Xf, CP: CP * 1000, CG0: CG0 * 1000, CGb: CGb * 1000, stab0: stab0, stabB: stabB, L: L * 1000,
      m0: m0 * 1000, mb: mb * 1000, motor: M, curve: C, delay: delay, TW: M.F * M.pk / (m0 * g0), TWavg: M.F / (m0 * g0),
      apo: apo, tApo: tApo, maxV: maxV, maxA: maxA / g0, maxM: maxM, railV: railV, hb: hb, vb: vb, tb: C.tb,
      bestDelay: tApo - C.tb, ej: ej, vt: vt, tDesc: tDesc, drift: drift, path: out
    };
  }
  var api = { rocketCalc: rocketCalc, MOTORS: MOTORS, curve: curve, thrustAt: thrustAt };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else G.VRocket = api;
})(this);
