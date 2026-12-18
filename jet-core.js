/* Vyadh Jet Engine Simulator: real (non-ideal) design-point cycle analysis of a turbojet (optionally with
   afterburner) or a separate-exhaust turbofan. Two-zone constant specific heats. The nozzles are either
   convergent (they choke and add pressure thrust, as on most subsonic engines) or convergent-divergent and
   fully expanded to outside pressure. */
(function (G) {
  function isa(h) {
    h = Math.max(0, Math.min(20000, h || 0));
    var T, P;
    if (h <= 11000) { T = 288.15 - 0.0065 * h; P = 101325 * Math.pow(T / 288.15, 5.25588); }
    else { T = 216.65; P = 22632.06 * Math.exp(-9.80665 * (h - 11000) / (287.05 * T)); }
    return { T: T, P: P };
  }
  /* Exit state of a nozzle fed with total conditions Tt, Pt into back pressure P0. */
  function nozzle(Tt, Pt, P0, g, cp, R, conv) {
    var k = (g - 1) / g, crit = Math.pow((g + 1) / 2, 1 / k), choked = conv && Pt / P0 > crit;
    var P = choked ? Pt / crit : P0, T = Tt * Math.pow(P / Pt, k), V = Math.sqrt(Math.max(0, 2 * cp * (Tt - T)));
    var M = V / Math.sqrt(g * R * T);
    var pth = V > 0 ? R * T / V * (1 - P0 / P) : 0;        /* pressure thrust per unit mass flow, A(P - P0)/mdot */
    var mfpStar = Math.sqrt(g / R) * Math.pow((g + 1) / 2, -(g + 1) / (2 * (g - 1)));
    var supersonic = !conv && Pt / P0 > crit;               /* con-di nozzle with a supersonic exit needs a throat */
    var aTh = (choked || supersonic) ? Math.sqrt(Tt) / (Pt * mfpStar) : 1 / (P / (R * T) * V); /* throat area per kg/s */
    var aEx = V > 0 ? 1 / (P / (R * T) * V) : 0;           /* exit area per kg/s */
    return { T: T, P: P, V: V, M: M, pth: pth, Veff: V + pth, choked: choked, aTh: aTh, aEx: aEx, ratio: aTh > 0 ? aEx / aTh : 1, crit: crit };
  }
  function jetCalc(i) {
    var gc = 1.4, cpc = 1004.5, gt = i.gt || 1.33, cpt = i.cpt || 1156.0, Rc = cpc * (gc - 1) / gc, Rt = cpt * (gt - 1) / gt;
    var kc = (gc - 1) / gc, kt = (gt - 1) / gt, hPR = i.hPR || 42.8e6, conv = i.noz === 'conv';
    var at = isa(i.alt), T0 = at.T, P0 = at.P, a0 = Math.sqrt(gc * Rc * T0), V0 = i.M0 * a0;
    var alpha = Math.max(0, i.bpr), pf = alpha > 0 ? Math.max(1, i.pif) : 1, pc = Math.max(pf, i.pic);
    var Tt0 = T0 * (1 + (gc - 1) / 2 * i.M0 * i.M0), Pt0 = P0 * Math.pow(Tt0 / T0, 1 / kc);
    var etar = i.M0 > 1 ? 1 - 0.075 * Math.pow(i.M0 - 1, 1.35) : 1;
    var Tt2 = Tt0, Pt2 = Pt0 * i.pid * etar;
    var Pt13 = Pt2 * pf, Tt13 = Tt2 * (1 + (Math.pow(pf, kc) - 1) / i.etaf);
    var Pt3 = Pt2 * pc, Tt3 = Tt13 * (1 + (Math.pow(pc / pf, kc) - 1) / i.etac);
    var Tt4 = i.Tt4, Pt4 = Pt3 * i.pib;
    var err = null, warn = [];
    if (Tt4 <= Tt3 + 50) err = 'The turbine inlet temperature must be well above the compressor exit temperature (' + Math.round(Tt3) + ' K). Raise Tt4 or lower the pressure ratio.';
    var f = (cpt * Tt4 - cpc * Tt3) / (i.etab * hPR - cpt * Tt4);
    var work = cpc * ((Tt3 - Tt2) + alpha * (Tt13 - Tt2));
    var Tt5 = Tt4 - work / ((1 + f) * cpt * i.etam);
    var Tt5s = Tt4 - (Tt4 - Tt5) / i.etat;
    if (!err && Tt5s <= 0.35 * Tt4) err = 'The turbine cannot drive the compressor and fan. Raise the turbine inlet temperature, or lower the bypass ratio or fan pressure ratio.';
    var Pt5 = Pt4 * Math.pow(Math.max(1e-6, Tt5s / Tt4), 1 / kt);
    /* afterburner: turbojets only */
    var ab = alpha === 0 && i.ab && i.Tt7 > Tt5 + 20, Tt7 = Tt5, Pt7 = Pt5, fAB = 0;
    if (ab) {
      Tt7 = i.Tt7; Pt7 = Pt5 * (i.piab || 0.94);
      fAB = (1 + f) * cpt * (Tt7 - Tt5) / ((i.etaab || 0.95) * hPR - cpt * Tt7);
    }
    var Pt9 = Pt7 * i.pin, Tt9 = Tt7, Pt19 = Pt13 * i.pifn, Tt19 = Tt13;
    if (!err && Pt9 <= P0) err = 'The core nozzle pressure is below the outside pressure, so the engine cannot produce thrust. Raise Tt4 or lower the bypass ratio.';
    var n9 = nozzle(Tt9, Pt9, P0, gt, cpt, Rt, conv), n19 = alpha > 0 ? nozzle(Tt19, Math.max(Pt19, P0 * 1.0001), P0, gc, cpc, Rc, conv) : null;
    var V9 = n9.V, T9 = n9.T, M9 = n9.M, V19 = n19 ? n19.V : 0, T19 = n19 ? n19.T : 0, M19 = n19 ? n19.M : 0;
    var Ve9 = n9.Veff, Ve19 = n19 ? n19.Veff : 0, fT = f + fAB, m9 = 1 + fT;
    if (alpha > 0 && Ve19 <= V0) warn.push('The fan stream leaves slower than the flight speed, so the bypass adds drag. Raise the fan pressure ratio.');
    if (f > 0.0676) warn.push('The fuel-air ratio is above the stoichiometric limit of kerosene (about 0.068). Lower Tt4.');
    if (fT > 0.0676 && f <= 0.0676) warn.push('With the afterburner the total fuel-air ratio passes the stoichiometric limit of kerosene (about 0.068). Lower the afterburner temperature.');
    if (Tt4 > 2000) warn.push('Turbine inlet temperatures above about 2000 K need advanced blade cooling and materials.');
    if (conv && n9.choked && n9.P / P0 > 3) warn.push('The core nozzle is choked with its exit pressure ' + (n9.P / P0).toFixed(1) + ' times the outside pressure. A convergent-divergent nozzle would turn that into more thrust.');
    var Fs = (m9 * Ve9 - V0 + alpha * (Ve19 - V0)) / (1 + alpha);
    var Fpress = (m9 * n9.pth + alpha * (n19 ? n19.pth : 0)) / (1 + alpha);
    var S = fT / ((1 + alpha) * Fs);
    var dKE = m9 * Ve9 * Ve9 / 2 + alpha * Ve19 * Ve19 / 2 - (1 + alpha) * V0 * V0 / 2;
    var etaTh = dKE / (fT * hPR), etaP = dKE > 0 ? Fs * (1 + alpha) * V0 / dKE : 0, etaO = etaTh * etaP;
    var mdot = i.mdot, F = Fs * mdot, mcore = mdot / (1 + alpha), mfuel = fT * mcore, mfAB = fAB * mcore;
    var A8 = n9.aTh * mcore * m9, A9 = n9.aEx * mcore * m9, A18 = n19 ? n19.aTh * (mdot - mcore) : 0, A19 = n19 ? n19.aEx * (mdot - mcore) : 0;
    var st = [['0', 'Free stream', Tt0, Pt0], ['2', 'Fan / compressor face', Tt2, Pt2]];
    if (alpha > 0) st.push(['13', 'Fan exit', Tt13, Pt13]);
    st.push(['3', 'Compressor exit', Tt3, Pt3], ['4', 'Turbine inlet', Tt4, Pt4], ['5', 'Turbine exit', Tt5, Pt5]);
    if (ab) st.push(['7', 'Afterburner exit', Tt7, Pt7]);
    st.push(['9', 'Core nozzle exit', Tt9, Pt9]);
    if (alpha > 0) st.push(['19', 'Fan nozzle exit', Tt19, Pt19]);
    return {
      err: err, warn: warn, T0: T0, P0: P0, a0: a0, V0: V0, Tt0: Tt0, Pt0: Pt0, Tt2: Tt2, Pt2: Pt2, Tt13: Tt13, Pt13: Pt13, Tt3: Tt3, Pt3: Pt3,
      Tt4: Tt4, Pt4: Pt4, Tt5: Tt5, Pt5: Pt5, Tt7: Tt7, Pt7: Pt7, ab: ab, fAB: fAB, Tt9: Tt9, Pt9: Pt9, T9: T9, P9: n9.P, V9: V9, Ve9: Ve9, M9: M9,
      V19: V19, Ve19: Ve19, M19: M19, T19: T19, P19: n19 ? n19.P : P0, n9: n9, n19: n19, conv: conv,
      f: f, fT: fT, Fs: Fs, Fpress: Fpress, S: S, TSFC: S * 1e6, TSFCimp: S * 1e6 / 28.325, etaTh: etaTh, etaP: etaP, etaO: etaO,
      F: F, mcore: mcore, mfuel: mfuel, mfAB: mfAB, fuelHr: mfuel * 3600, alpha: alpha, pf: pf, pc: pc, stations: st,
      A8: A8, A9: A9, A18: A18, A19: A19, cpc: cpc, cpt: cpt, Rc: Rc, Rt: Rt, gc: gc, gt: gt, hPR: hPR
    };
  }
  /* Specific thrust and TSFC as one input changes, everything else fixed. */
  function sweep(i, key, lo, hi, steps, log) {
    var out = [];
    for (var k = 0; k <= steps; k++) {
      var u = k / steps, v = log ? lo * Math.pow(hi / lo, u) : lo + (hi - lo) * u, o = Object.assign({}, i);
      o[key] = v;
      if (key === 'pic') o.pic = Math.max(v, i.bpr > 0 ? i.pif : 1);
      if (key === 'pif') o.pic = Math.max(i.pic, v);
      var r = jetCalc(o);
      if (!r.err && r.Fs > 0) out.push([v, r.Fs, r.TSFC]);
    }
    return out;
  }
  function sweepPc(i, lo, hi, steps) { return sweep(i, 'pic', lo, hi, steps, true); }
  var api = { jetCalc: jetCalc, sweep: sweep, sweepPc: sweepPc, isa: isa, nozzle: nozzle };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else G.VJet = api;
})(this);
