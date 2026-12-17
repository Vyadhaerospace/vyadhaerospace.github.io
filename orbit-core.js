/* Vyadh Orbit Lab core: two-body orbits with the secular J2 drift of the node, perigee and mean anomaly,
   ground tracks, coverage, sun-synchronous design and Hohmann transfers. Units: km, s, rad. */
(function (G) {
  'use strict';
  var MU = 398600.4418, RE = 6378.137, J2 = 1.08262668e-3, WE = 7.2921159e-5, TY = 365.2422 * 86400, D = Math.PI / 180, TAU = 2 * Math.PI;
  function wrap(x) { x %= TAU; return x < 0 ? x + TAU : x; }
  function kepler(M, e) {
    M = wrap(M); var E = e < 0.8 ? M : Math.PI, k, d;
    for (k = 0; k < 60; k++) { d = (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E)); E -= d; if (Math.abs(d) < 1e-14) break; }
    return E;
  }
  /* o: hp, ha (km altitudes), i, raan, argp, M0 (rad) */
  function elements(o) {
    var rp = RE + Math.min(o.hp, o.ha), ra = RE + Math.max(o.hp, o.ha), a = (rp + ra) / 2, e = (ra - rp) / (ra + rp), p = a * (1 - e * e), n = Math.sqrt(MU / (a * a * a));
    var c = Math.cos(o.i), k = 1.5 * n * J2 * Math.pow(RE / p, 2);
    return { a: a, e: e, p: p, n: n, T: TAU / n, rp: rp, ra: ra, i: o.i, raan: o.raan, argp: o.argp, M0: o.M0 || 0,
      vp: Math.sqrt(MU * (2 / rp - 1 / a)), va: Math.sqrt(MU * (2 / ra - 1 / a)), energy: -MU / (2 * a), h: Math.sqrt(MU * p),
      raanDot: -k * c, argpDot: 0.5 * k * (5 * c * c - 1), Mdot: n + 0.5 * k * Math.sqrt(1 - e * e) * (3 * c * c - 1) };
  }
  function rot(raan, i, w, x, y) {
    var cO = Math.cos(raan), sO = Math.sin(raan), ci = Math.cos(i), si = Math.sin(i), cw = Math.cos(w), sw = Math.sin(w);
    return [(cO * cw - sO * sw * ci) * x + (-cO * sw - sO * cw * ci) * y, (sO * cw + cO * sw * ci) * x + (-sO * sw + cO * cw * ci) * y, sw * si * x + cw * si * y];
  }
  /* position and velocity in the inertial (ECI) frame at time t (s), with or without the J2 drift */
  function state(el, t, j2) {
    var raan = el.raan + (j2 ? el.raanDot * t : 0), w = el.argp + (j2 ? el.argpDot * t : 0), M = el.M0 + (j2 ? el.Mdot : el.n) * t;
    var E = kepler(M, el.e), e = el.e, nu = 2 * Math.atan2(Math.sqrt(1 + e) * Math.sin(E / 2), Math.sqrt(1 - e) * Math.cos(E / 2)), r = el.a * (1 - e * Math.cos(E)), q = Math.sqrt(MU / el.p);
    return { r: rot(raan, el.i, w, r * Math.cos(nu), r * Math.sin(nu)), v: rot(raan, el.i, w, -q * Math.sin(nu), q * (e + Math.cos(nu))), M: wrap(M), E: E, nu: wrap(nu), rad: r, raan: raan, argp: w };
  }
  /* inertial to Earth-fixed, then geocentric latitude and longitude */
  function ground(r, t, gmst0) {
    var th = (gmst0 || 0) + WE * t, x = r[0] * Math.cos(th) + r[1] * Math.sin(th), y = -r[0] * Math.sin(th) + r[1] * Math.cos(th);
    return { lat: Math.atan2(r[2], Math.hypot(x, y)), lon: Math.atan2(y, x), ecef: [x, y, r[2]] };
  }
  function elevation(ecef, lat, lon) {
    var s = [RE * Math.cos(lat) * Math.cos(lon), RE * Math.cos(lat) * Math.sin(lon), RE * Math.sin(lat)], d = [ecef[0] - s[0], ecef[1] - s[1], ecef[2] - s[2]], dl = Math.hypot(d[0], d[1], d[2]);
    return Math.asin((d[0] * s[0] + d[1] * s[1] + d[2] * s[2]) / (dl * RE));
  }
  /* Earth central angle of the coverage circle for a minimum elevation */
  function footprint(r, emin) { return Math.acos(RE / r * Math.cos(emin)) - emin; }
  function ssoInclination(a, e) { var p = a * (1 - e * e), n = Math.sqrt(MU / (a * a * a)), c = -(TAU / TY) / (1.5 * n * J2 * Math.pow(RE / p, 2)); return Math.abs(c) <= 1 ? Math.acos(c) : null; }
  var CRIT = Math.acos(Math.sqrt(0.2));
  function hohmann(r1, r2, di) {
    var at = (r1 + r2) / 2, v1 = Math.sqrt(MU / r1), v2 = Math.sqrt(MU / r2), vp = Math.sqrt(MU * (2 / r1 - 1 / at)), va = Math.sqrt(MU * (2 / r2 - 1 / at));
    var dv1 = Math.abs(vp - v1), dv2 = Math.sqrt(va * va + v2 * v2 - 2 * va * v2 * Math.cos(di || 0)), sep = 2 * v2 * Math.sin((di || 0) / 2);
    return { at: at, e: Math.abs(r2 - r1) / (r1 + r2), v1: v1, v2: v2, vp: vp, va: va, dv1: dv1, dv2: dv2, total: dv1 + dv2, tof: Math.PI * Math.sqrt(at * at * at / MU), planeOnly: sep, dv2noPlane: Math.abs(v2 - va) };
  }
  var API = { MU: MU, RE: RE, J2: J2, WE: WE, D: D, CRIT: CRIT, kepler: kepler, elements: elements, state: state, ground: ground, elevation: elevation, footprint: footprint, ssoInclination: ssoInclination, hohmann: hohmann, wrap: wrap };
  if (typeof module !== 'undefined') module.exports = API; else G.VOrbit = API;
})(typeof window !== 'undefined' ? window : globalThis);
