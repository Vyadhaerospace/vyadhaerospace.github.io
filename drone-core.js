/* Vyadh Drone Design Studio: multirotor sizing model (momentum theory with propeller coefficients).
   Same equations are used by the page and by the test harness. */
(function (G) {
  var g = 9.80665;
  function isaRho(h) { h = Math.max(0, Math.min(11000, h || 0)); return 1.225 * Math.pow(1 - 2.25577e-5 * h, 4.2559); }
  function isaA(h) { h = Math.max(0, Math.min(11000, h || 0)); return Math.sqrt(1.4 * 287.05 * (288.15 - 0.0065 * h)); }
  var CHEM = { lipo: { v: 3.7, e: 140, cmax: 100, name: 'LiPo' }, liion: { v: 3.6, e: 200, cmax: 10, name: 'Li-ion' } };
  var ESC = [6, 12, 20, 30, 40, 50, 60, 80, 100, 120, 150, 200];
  function droneCalc(i) {
    var ch = CHEM[i.chem] || CHEM.lipo, n = i.n, rho = isaRho(i.alt), a = isaA(i.alt);
    var Vn = ch.v * i.S, E = Vn * i.mAh / 1000, mb = E / ch.e * 1000;
    var m = (i.dry + i.payload + mb) / 1000, W = m * g, T = W / n;
    var D = i.D * 0.0254, A = Math.PI * D * D / 4, Ct = i.Ct, Cp = Math.pow(Ct, 1.5) / (i.FM * Math.sqrt(Math.PI / 2));
    var nh = Math.sqrt(T / (Ct * rho * Math.pow(D, 4)));
    var Ph = Cp * rho * Math.pow(nh, 3) * Math.pow(D, 5);
    var eta = i.etaM * i.etaE, Pel = n * Ph / eta + i.avW, I = Pel / Vn;
    var t = i.usable * E / Pel * 60;
    var nmax = nh * Math.sqrt(i.TW), rpmMax = nmax * 60, KV = rpmMax / (0.85 * Vn);
    var PmaxMech = Ph * Math.pow(i.TW, 1.5), PmaxEl = PmaxMech / eta, ImaxM = PmaxEl / Vn;
    var escNeed = 1.25 * ImaxM, esc = ESC.find(function (x) { return x >= escNeed; }) || Math.ceil(escNeed / 10) * 10;
    var Itot = n * ImaxM + i.avW / Vn, Creq = Itot / (i.mAh / 1000);
    var vi = Math.sqrt(T / (2 * rho * A));
    var R = 1.1 * D / (2 * Math.sin(Math.PI / n)), diag = 2 * R * 1000;
    return {
      rho: rho, Vn: Vn, E: E, mb: mb, m: m, auw: m * 1000, T: T, Tg: T / g * 1000, Ct: Ct, Cp: Cp,
      rpmH: nh * 60, Ph: Ph, Pel: Pel, I: I, t: t, KV: KV, rpmMax: rpmMax, PmaxMech: PmaxMech, PmaxEl: PmaxEl,
      ImaxM: ImaxM, esc: esc, Itot: Itot, Creq: Creq, cmax: ch.cmax, chem: ch.name, DL: T / A, vi: vi,
      tipH: Math.PI * D * nh / a, tipMax: Math.PI * D * nmax / a, diag: diag, battFrac: mb / (m * 1000),
      gPerW: (W / g * 1000) / Pel
    };
  }
  function sweep(i, lo, hi, steps) {
    var out = [];
    for (var k = 0; k <= steps; k++) { var c = lo + (hi - lo) * k / steps, r = droneCalc(Object.assign({}, i, { mAh: c })); out.push([c, r.t, r.auw]); }
    return out;
  }
  function batteryFor(i, target, lo, hi) {
    var best = null;
    for (var c = lo; c <= hi; c += 50) { var r = droneCalc(Object.assign({}, i, { mAh: c })); if (r.t >= target) { best = c; break; } }
    return best;
  }
  var api = { droneCalc: droneCalc, sweep: sweep, batteryFor: batteryFor, isaRho: isaRho, CHEM: CHEM };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else G.VDrone = api;
})(this);
