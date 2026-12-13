/* Vyadh Jet Engine Simulator: real (non-ideal) cycle analysis of a turbojet or separate-exhaust turbofan,
   constant specific heats for the cold and hot sections, fully expanded nozzles. */
(function (G) {
  function isa(h) {
    h = Math.max(0, Math.min(20000, h || 0));
    var T, P;
    if (h <= 11000) { T = 288.15 - 0.0065 * h; P = 101325 * Math.pow(T / 288.15, 5.25588); }
    else { T = 216.65; P = 22632.06 * Math.exp(-9.80665 * (h - 11000) / (287.05 * T)); }
    return { T: T, P: P };
  }
  function jetCalc(i) {
    var gc = 1.4, cpc = 1004.5, gt = 1.33, cpt = 1156.0, Rc = cpc * (gc - 1) / gc, Rt = cpt * (gt - 1) / gt;
    var kc = (gc - 1) / gc, kt = (gt - 1) / gt, hPR = i.hPR || 42.8e6;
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
    var Pt9 = Pt5 * i.pin, Tt9 = Tt5, Pt19 = Pt13 * i.pifn, Tt19 = Tt13;
    if (!err && Pt9 <= P0) err = 'The core nozzle pressure is below the outside pressure, so the engine cannot produce thrust. Raise Tt4 or lower the bypass ratio.';
    var T9 = Tt9 * Math.pow(P0 / Pt9, kt), V9 = Math.sqrt(Math.max(0, 2 * cpt * (Tt9 - T9)));
    var T19 = Tt19 * Math.pow(P0 / Pt19, kc), V19 = alpha > 0 ? Math.sqrt(Math.max(0, 2 * cpc * (Tt19 - T19))) : 0;
    var M9 = V9 / Math.sqrt(gt * Rt * T9), M19 = alpha > 0 ? V19 / Math.sqrt(gc * Rc * T19) : 0;
    if (alpha > 0 && V19 <= V0) warn.push('The fan stream leaves slower than the flight speed, so the bypass adds drag. Raise the fan pressure ratio.');
    if (f > 0.0676) warn.push('The fuel-air ratio is above the stoichiometric limit of kerosene (about 0.068). Lower Tt4.');
    if (Tt4 > 2000) warn.push('Turbine inlet temperatures above about 2000 K need advanced blade cooling and materials.');
    var Fs = ((1 + f) * V9 - V0 + alpha * (V19 - V0)) / (1 + alpha);
    var S = f / ((1 + alpha) * Fs);
    var dKE = (1 + f) * V9 * V9 / 2 + alpha * V19 * V19 / 2 - (1 + alpha) * V0 * V0 / 2;
    var etaTh = dKE / (f * hPR), etaP = dKE > 0 ? Fs * (1 + alpha) * V0 / dKE : 0, etaO = etaTh * etaP;
    var mdot = i.mdot, F = Fs * mdot, mcore = mdot / (1 + alpha), mfuel = f * mcore;
    var st = [
      ['0', 'Free stream', Tt0, Pt0], ['2', 'Fan / compressor face', Tt2, Pt2]];
    if (alpha > 0) st.push(['13', 'Fan exit', Tt13, Pt13]);
    st.push(['3', 'Compressor exit', Tt3, Pt3], ['4', 'Turbine inlet', Tt4, Pt4], ['5', 'Turbine exit', Tt5, Pt5], ['9', 'Core nozzle exit', Tt9, Pt9]);
    if (alpha > 0) st.push(['19', 'Fan nozzle exit', Tt19, Pt19]);
    return {
      err: err, warn: warn, T0: T0, P0: P0, a0: a0, V0: V0, Tt0: Tt0, Pt0: Pt0, Tt2: Tt2, Pt2: Pt2, Tt13: Tt13, Pt13: Pt13, Tt3: Tt3, Pt3: Pt3,
      Tt4: Tt4, Pt4: Pt4, Tt5: Tt5, Pt5: Pt5, Tt9: Tt9, Pt9: Pt9, T9: T9, V9: V9, M9: M9, V19: V19, M19: M19, T19: T19,
      f: f, Fs: Fs, S: S, TSFC: S * 1e6, TSFCimp: S * 1e6 / 28.325, etaTh: etaTh, etaP: etaP, etaO: etaO,
      F: F, mcore: mcore, mfuel: mfuel, fuelHr: mfuel * 3600, alpha: alpha, pf: pf, pc: pc, stations: st,
      cpc: cpc, cpt: cpt, Rc: Rc, Rt: Rt
    };
  }
  function sweepPc(i, lo, hi, steps) {
    var out = [];
    for (var k = 0; k <= steps; k++) {
      var pc = lo * Math.pow(hi / lo, k / steps), r = jetCalc(Object.assign({}, i, { pic: Math.max(pc, i.bpr > 0 ? i.pif : 1) }));
      if (!r.err && r.Fs > 0) out.push([pc, r.Fs, r.TSFC]);
    }
    return out;
  }
  var api = { jetCalc: jetCalc, sweepPc: sweepPc, isa: isa };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else G.VJet = api;
})(this);
