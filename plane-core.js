/* Vyadh Paper Plane Lab: longitudinal (pitch-plane) flight simulation of a paper plane.
   States: speed V, flight-path angle gamma, pitch theta, pitch rate q, x, z. RK4 integration. */
(function (G) {
  var g = 9.80665, rho = 1.2, D2R = Math.PI / 180;
  var DESIGNS = {
    dart: { name: 'Classic dart', span: 0.115, area: 0.0115, chord: 0.10, length: 0.27, cd0: 0.035, sm0: 0.12, e: 0.7 },
    glider: { name: 'Wide glider', span: 0.22, area: 0.024, chord: 0.11, length: 0.22, cd0: 0.04, sm0: 0.12, e: 0.75 },
    nakamura: { name: 'Nakamura lock', span: 0.16, area: 0.0165, chord: 0.105, length: 0.20, cd0: 0.038, sm0: 0.14, e: 0.72 }
  };
  function setup(o) {
    var d = DESIGNS[o.design] || DESIGNS.dart, AR = d.span * d.span / d.area;
    var mp = 0.21 * 0.297 * (o.gsm || 80) / 1000, mc = (o.clips || 0) * 0.0005, m = mp + mc;
    var cla = 2 * Math.PI * AR / (2 + Math.sqrt(AR * AR + 4));
    var sm = d.sm0 + (mc * 0.45 * d.length) / (m * d.chord) + (o.cgShift || 0);
    return { d: d, AR: AR, m: m, cla: cla, sm: sm, cma: -cla * sm, Iyy: m * d.length * d.length / 14, de: (o.elevator || 0) * D2R, S: d.area, c: d.chord };
  }
  function aero(P, alpha, V, q) {
    var as = 12 * D2R, CL;
    if (Math.abs(alpha) <= as) CL = P.cla * alpha; else { var s = Math.sign(alpha), ex = Math.abs(alpha) - as; CL = s * (P.cla * as - 1.6 * ex); CL = s * Math.max(Math.abs(CL), 0.55 * Math.abs(Math.sin(2 * alpha))); }
    CL += -0.15 * P.de;
    var CD = P.d.cd0 + CL * CL / (Math.PI * P.d.e * P.AR) + 1.1 * Math.pow(Math.sin(alpha), 2) * (Math.abs(alpha) > as ? 1 : 0.15);
    var Cm = P.cma * alpha + 0.3 * P.de - 9 * q * P.c / (2 * Math.max(V, 0.5));
    return { CL: CL, CD: CD, Cm: Cm };
  }
  function deriv(P, s) {
    var V = Math.max(s.V, 0.3), alpha = s.th - s.ga, a = aero(P, alpha, V, s.q), Q = 0.5 * rho * V * V * P.S;
    return { V: (-Q * a.CD) / P.m - g * Math.sin(s.ga), ga: (Q * a.CL - P.m * g * Math.cos(s.ga)) / (P.m * V), th: s.q, q: Q * P.c * a.Cm / P.Iyy, x: V * Math.cos(s.ga), z: V * Math.sin(s.ga), alpha: alpha, CL: a.CL };
  }
  function simulate(o) {
    var P = setup(o), s = { V: o.speed, ga: o.angle * D2R, th: o.angle * D2R, q: 0, x: 0, z: o.height || 1.6 }, t = 0, dt = 0.002;
    var path = [], maxZ = s.z, stall = false, loops = false, k = 0, minGa = 0, peaks = 0, lastDz = 0, sumGa = 0, n = 0;
    while (t < 40 && s.z > 0) {
      var add = function (a, b, h) { return { V: a.V + b.V * h, ga: a.ga + b.ga * h, th: a.th + b.th * h, q: a.q + b.q * h, x: a.x + b.x * h, z: a.z + b.z * h }; };
      var k1 = deriv(P, s), k2 = deriv(P, add(s, k1, dt / 2)), k3 = deriv(P, add(s, k2, dt / 2)), k4 = deriv(P, add(s, k3, dt));
      ['V', 'ga', 'th', 'q', 'x', 'z'].forEach(function (f) { s[f] += dt / 6 * (k1[f] + 2 * k2[f] + 2 * k3[f] + k4[f]); });
      t += dt; maxZ = Math.max(maxZ, s.z);
      if (Math.abs(k1.alpha) > 12 * D2R && t > 0.15) stall = true;
      if (s.th - o.angle * D2R > 1.6) loops = true;
      if (lastDz > 0 && k1.z <= 0 && t > 0.2) peaks++;
      lastDz = k1.z; if (t > 0.5) { sumGa += s.ga; n++; }
      if (k++ % 10 === 0) path.push({ t: t, x: s.x, z: s.z, th: s.th, V: s.V, a: k1.alpha });
      if (s.x < -5) break;
    }
    var last = path[path.length - 1] || { x: 0, z: 0 };
    var dist = s.x - (s.z < 0 ? s.z / Math.tan(Math.min(-0.01, s.ga)) : 0);
    /* steady glide for this trim: solve Cm=0 then speed and glide ratio */
    var lo = -0.2, hi = 0.4; for (var i = 0; i < 60; i++) { var mid = (lo + hi) / 2, cm = aero(P, mid, 5, 0).Cm; if (cm > 0) lo = mid; else hi = mid; }
    var at = (lo + hi) / 2, A = aero(P, at, 5, 0), LD = A.CL / A.CD, Vtrim = A.CL > 0.02 ? Math.sqrt(2 * P.m * g / (rho * P.S * A.CL)) : null;
    var meanGa = n ? sumGa / n / D2R : 0, verdict;
    if (P.sm < 0) verdict = 'unstable';
    else if (loops) verdict = 'loops';
    else if (at / D2R > 14) verdict = 'mushes';
    else if (A.CL <= 0.02 || meanGa < -30) verdict = 'dives';
    else if (stall && peaks >= 2) verdict = 'porpoise';
    else if (stall) verdict = 'stalls';
    else verdict = 'glides';
    return { path: path, time: t, dist: Math.max(0, dist), maxH: maxZ, P: P, trimAlpha: at / D2R, LD: LD, Vtrim: Vtrim, verdict: verdict, sm: P.sm, peaks: peaks, meanGa: meanGa, mass: P.m * 1000, AR: P.AR };
  }
  var api = { simulate: simulate, DESIGNS: DESIGNS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else G.VPlane = api;
})(typeof window !== 'undefined' ? window : globalThis);
