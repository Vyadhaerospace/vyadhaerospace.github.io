/* Vyadh ISS pass finder: SGP4 (satellite.js) + low-precision solar ephemeris + cylindrical Earth shadow. */
(function (G) {
  var S = G.satellite || (typeof require !== 'undefined' ? require('satellite.js') : null);
  var D2R = Math.PI / 180, R2D = 180 / Math.PI, RE = 6378.137;
  function jd(date) { return date.getTime() / 86400000 + 2440587.5; }
  /* Sun direction in ECI (true equator, mean equinox of date; accurate to ~0.01 deg, ample for visibility) */
  function sunEci(date) {
    var n = jd(date) - 2451545.0, L = (280.460 + 0.9856474 * n) % 360, g = (357.528 + 0.9856003 * n) % 360 * D2R;
    var lam = (L + 1.915 * Math.sin(g) + 0.020 * Math.sin(2 * g)) * D2R, eps = (23.439 - 0.0000004 * n) * D2R;
    var R = 1.00014 - 0.01671 * Math.cos(g) - 0.00014 * Math.cos(2 * g), AU = 149597870.7 * R;
    return { x: AU * Math.cos(lam), y: AU * Math.cos(eps) * Math.sin(lam), z: AU * Math.sin(eps) * Math.sin(lam) };
  }
  function sunElevation(date, obs) {
    var s = sunEci(date), gmst = S.gstime(date), ecf = S.eciToEcf(s, gmst), la = S.ecfToLookAngles(obs, ecf);
    return la.elevation * R2D;
  }
  function sunlit(pos, date) {
    var s = sunEci(date), m = Math.hypot(s.x, s.y, s.z), u = { x: s.x / m, y: s.y / m, z: s.z / m };
    var d = pos.x * u.x + pos.y * u.y + pos.z * u.z;
    if (d > 0) return true;
    var px = pos.x - d * u.x, py = pos.y - d * u.y, pz = pos.z - d * u.z;
    return Math.hypot(px, py, pz) > RE;
  }
  function look(sat, date, obs) {
    var pv = S.propagate(sat, date); if (!pv || !pv.position) return null;
    var gmst = S.gstime(date), ecf = S.eciToEcf(pv.position, gmst), la = S.ecfToLookAngles(obs, ecf), gd = S.eciToGeodetic(pv.position, gmst);
    return { el: la.elevation * R2D, az: (la.azimuth * R2D + 360) % 360, range: la.rangeSat, pos: pv.position, lat: gd.latitude * R2D, lon: S.degreesLong(gd.longitude), h: gd.height };
  }
  /* approximate visual magnitude: diffuse sphere, calibrated to Heavens-Above (-2.8 at 1000 km, full phase) */
  function magnitude(l, date, obs) {
    var s = sunEci(date), gmst = S.gstime(date), o = S.geodeticToEcf(obs);
    var ecf = S.eciToEcf(l.pos, gmst), se = S.eciToEcf(s, gmst);
    var toObs = { x: o.x - ecf.x, y: o.y - ecf.y, z: o.z - ecf.z }, toSun = { x: se.x - ecf.x, y: se.y - ecf.y, z: se.z - ecf.z };
    var c = (toObs.x * toSun.x + toObs.y * toSun.y + toObs.z * toSun.z) / (Math.hypot(toObs.x, toObs.y, toObs.z) * Math.hypot(toSun.x, toSun.y, toSun.z));
    var phi = Math.acos(Math.max(-1, Math.min(1, c))), F = (Math.sin(phi) + (Math.PI - phi) * Math.cos(phi)) / Math.PI;
    return -2.8 + 5 * Math.log10(l.range / 1000) - 2.5 * Math.log10(Math.max(F, 1e-3));
  }
  var DIRS = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
  function dir(az) { return DIRS[Math.round(az / 22.5) % 16]; }
  function passes(tle1, tle2, latDeg, lonDeg, start, days, minEl) {
    var sat = S.twoline2satrec(tle1.trim(), tle2.trim()), obs = { latitude: latDeg * D2R, longitude: lonDeg * D2R, height: 0.05 };
    minEl = minEl == null ? 10 : minEl;
    var out = [], step = 30000, t = start.getTime(), end = t + days * 86400000, prev = look(sat, new Date(t), obs), cur;
    function refine(a, b, f) { for (var i = 0; i < 22; i++) { var m = (a + b) / 2; if (f(m)) b = m; else a = m; } return b; }
    while (t < end) {
      t += step; cur = look(sat, new Date(t), obs); if (!cur || !prev) { prev = cur; continue; }
      if (prev.el < minEl && cur.el >= minEl) {
        var rise = refine(t - step, t, function (m) { return look(sat, new Date(m), obs).el >= minEl; });
        var tt = rise, best = null, samples = [], visibleAny = false, firstVis = null, lastVis = null, brightest = 99;
        while (true) {
          var l = look(sat, new Date(tt), obs); if (!l || l.el < minEl) break;
          var lit = sunlit(l.pos, new Date(tt)), dark = sunElevation(new Date(tt), obs) < -6, vis = lit && dark;
          var mg = vis ? magnitude(l, new Date(tt), obs) : null;
          samples.push({ t: tt, el: l.el, az: l.az, vis: vis, mag: mg });
          if (vis) { visibleAny = true; if (firstVis === null) firstVis = samples.length - 1; lastVis = samples.length - 1; brightest = Math.min(brightest, mg); }
          if (!best || l.el > best.el) best = { t: tt, el: l.el, az: l.az };
          tt += 5000;
        }
        var setT = tt;
        out.push({ rise: rise, set: setT, max: best, samples: samples, visible: visibleAny,
          vStart: visibleAny ? samples[firstVis] : null, vEnd: visibleAny ? samples[lastVis] : null, mag: visibleAny ? brightest : null,
          sunEl: sunElevation(new Date(best.t), obs) });
        t = setT; cur = look(sat, new Date(t), obs);
      }
      prev = cur;
    }
    return out;
  }
  function groundTrack(tle1, tle2, start, minutes, stepS) {
    var sat = S.twoline2satrec(tle1.trim(), tle2.trim()), out = [];
    for (var s = 0; s <= minutes * 60; s += stepS || 30) { var d = new Date(start.getTime() + s * 1000), pv = S.propagate(sat, d); if (!pv || !pv.position) continue;
      var gd = S.eciToGeodetic(pv.position, S.gstime(d)), v = pv.velocity; out.push({ t: d.getTime(), lat: gd.latitude * R2D, lon: S.degreesLong(gd.longitude), h: gd.height, v: Math.hypot(v.x, v.y, v.z), lit: sunlit(pv.position, d) }); }
    return out;
  }
  var api = { passes: passes, groundTrack: groundTrack, sunElevation: sunElevation, dir: dir, sunEci: sunEci };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else G.VISS = api;
})(typeof window !== 'undefined' ? window : globalThis);
