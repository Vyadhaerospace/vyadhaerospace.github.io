/* Vyadh supersonic inlet theory: exact oblique and normal shock relations, Taylor-Maccoll cone flow,
   optimum ramp angles, shock-on-lip geometry, Kantrowitz starting limit, MIL-E-5007D recovery and ISA.
   Angles in degrees at the interface, radians inside. Ratio of specific heats gamma = 1.4 by default. */
(function () {
  const D = Math.PI / 180;
  const nsM2 = (M, g) => Math.sqrt((1 + 0.5 * (g - 1) * M * M) / (g * M * M - 0.5 * (g - 1)));
  const nsP = (M, g) => 1 + 2 * g / (g + 1) * (M * M - 1);
  const nsR = (M, g) => (g + 1) * M * M / ((g - 1) * M * M + 2);
  const nsPt = (M, g) => Math.pow((g + 1) * M * M / ((g - 1) * M * M + 2), g / (g - 1)) * Math.pow((g + 1) / (2 * g * M * M - (g - 1)), 1 / (g - 1));
  const ptp = (M, g = 1.4) => Math.pow(1 + 0.5 * (g - 1) * M * M, g / (g - 1));            // pt/p
  const areaRatio = (M, g = 1.4) => (1 / M) * Math.pow((2 / (g + 1)) * (1 + 0.5 * (g - 1) * M * M), (g + 1) / (2 * (g - 1)));  // A/A*
  const thetaOf = (M, b, g) => Math.atan(2 / Math.tan(b) * (M * M * Math.sin(b) ** 2 - 1) / (M * M * (g + Math.cos(2 * b)) + 2));
  function betaMax(M, g) { let a = Math.asin(1 / M), b = Math.PI / 2; for (let k = 0; k < 80; k++) { const m1 = a + (b - a) * 0.382, m2 = a + (b - a) * 0.618; if (thetaOf(M, m1, g) < thetaOf(M, m2, g)) a = m1; else b = m2; } return (a + b) / 2; }
  const thetaMax = (M, g = 1.4) => thetaOf(M, betaMax(M, g), g) / D;
  function oblique(M, thDeg, g = 1.4) {
    if (M <= 1) return null; const th = thDeg * D, bm = betaMax(M, g); if (th > thetaOf(M, bm, g) + 1e-12) return null;
    let a = Math.asin(1 / M), b = bm; if (th <= 0) a = b = Math.asin(1 / M);
    for (let k = 0; k < 100 && th > 0; k++) { const m = (a + b) / 2; if (thetaOf(M, m, g) < th) a = m; else b = m; }
    const be = (a + b) / 2, Mn = M * Math.sin(be), Mn2 = th > 0 ? nsM2(Mn, g) : Mn;
    return { beta: be / D, M2: Mn2 / Math.sin(be - th), p: th > 0 ? nsP(Mn, g) : 1, pt: th > 0 ? nsPt(Mn, g) : 1, rho: th > 0 ? nsR(Mn, g) : 1, Mn };
  }
  function normal(M, g = 1.4) { return { M2: nsM2(M, g), p: nsP(M, g), pt: nsPt(M, g), rho: nsR(M, g) }; }

  /* Taylor-Maccoll: supersonic flow over a sharp cone of half angle dc (degrees). */
  function tmIntegrate(M1, be, g) {
    const th0 = thetaOf(M1, be, g), Mn = M1 * Math.sin(be), M2 = nsM2(Mn, g) / Math.sin(be - th0);
    const V = 1 / Math.sqrt(2 / ((g - 1) * M2 * M2) + 1);
    let t = be, vr = V * Math.cos(be - th0), vt = -V * Math.sin(be - th0); const h = -0.0005;
    const f = (t, vr, vt) => { const k = 0.5 * (g - 1) * (1 - vr * vr - vt * vt); return [vt, (vt * vt * vr - k * (2 * vr + vt / Math.tan(t))) / (k - vt * vt)]; };
    for (let n = 0; n < 20000 && vt < 0; n++) {
      const k1 = f(t, vr, vt), k2 = f(t + h / 2, vr + h / 2 * k1[0], vt + h / 2 * k1[1]), k3 = f(t + h / 2, vr + h / 2 * k2[0], vt + h / 2 * k2[1]), k4 = f(t + h, vr + h * k3[0], vt + h * k3[1]);
      const nvr = vr + h / 6 * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]), nvt = vt + h / 6 * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]);
      if (nvt >= 0) { const s = -vt / (nvt - vt); return { tc: t + s * h, Vc: vr + s * (nvr - vr) }; }
      t += h; vr = nvr; vt = nvt; if (t <= 0) break; }
    return null;
  }
  function cone(M1, dcDeg, g = 1.4) {
    const dc = dcDeg * D; let a = Math.asin(1 / M1) + 1e-6, b = betaMax(M1, g) + 0.35, best = null;
    const tc = be => { const r = tmIntegrate(M1, be, g); return r ? r.tc : -1; };
    /* cone angle grows with shock angle up to the detachment limit: scan, then bisect */
    let lo = a, hi = null, prev = tc(a);
    for (let be = a + 0.002; be < Math.min(b, Math.PI / 2 - 0.01); be += 0.004) { const v = tc(be); if (v < prev) break; if (v >= dc) { hi = be; break; } lo = be; prev = v; }
    if (hi === null) return null;
    for (let k = 0; k < 60; k++) { const m = (lo + hi) / 2; if (tc(m) < dc) lo = m; else hi = m; }
    const be = (lo + hi) / 2, r = tmIntegrate(M1, be, g), Mc = Math.sqrt(2 / ((g - 1) * (1 / (r.Vc * r.Vc) - 1)));
    const pt = nsPt(M1 * Math.sin(be), g), pc = pt * ptp(M1, g) / ptp(Mc, g);
    best = { beta: be / D, Mc, pt, pc, Cp: (pc - 1) / (0.5 * g * M1 * M1) };
    return best;
  }

  /* External-compression inlet: n ramps (2D) or one cone (axisymmetric), then a terminal normal shock. */
  function design(M0, deltas, axi, g = 1.4) {
    let M = M0, th = 0, pt = 1, p = 1; const shocks = [];
    if (axi) { const c = deltas.length ? cone(M0, deltas[0], g) : null;
      if (deltas.length && !c) return { detached: true, at: 0 };
      if (c) { shocks.push({ beta: c.beta, abs: c.beta, M1: M0, M2: c.Mc, p: c.pc, pt: c.pt, turn: deltas[0] }); M = c.Mc; pt = c.pt; p = c.pc; th = deltas[0]; } }
    else for (let i = 0; i < deltas.length; i++) { const s = oblique(M, deltas[i], g); if (!s || s.M2 <= 1) return { detached: true, at: i };
      shocks.push({ beta: s.beta, abs: th + s.beta, M1: M, M2: s.M2, p: s.p, pt: s.pt, turn: th + deltas[i] }); th += deltas[i]; M = s.M2; pt *= s.pt; p *= s.p; }
    const n = normal(M, g);
    return { shocks, Mt: M, Msub: n.M2, ptRamps: pt, rec: pt * n.pt, pSub: p * n.p, theta: th, nPt: n.pt };
  }
  const mil = M => M <= 1 ? 1 : 1 - 0.075 * Math.pow(M - 1, 1.35);

  /* Ramp angles that maximise total pressure recovery (exact model, pattern search). */
  function optimum(M0, n, axi, g = 1.4) {
    if (n === 0) return [];
    const f = d => { if (d.some(x => x < 0.2)) return -1; const r = design(M0, d, axi, g); return r.detached || r.Mt < 1.02 ? -1 : r.rec; };
    let d = Array.from({ length: n }, () => Math.min(axi ? 12 : 6, thetaMax(M0, g) * 0.3)), best = f(d);
    if (best < 0) { d = d.map(() => 1); best = f(d); }
    if (best < 0) { d = d.map(() => 0.3); best = f(d); }
    if (best < 0) return optimum(M0, n - 1, axi, g);
    for (let step = 4; step > 0.005; step /= 2) { let imp = true; while (imp) { imp = false;
      for (let i = 0; i < n; i++) for (const s of [step, -step]) { const t = d.slice(); t[i] += s; const v = f(t); if (v > best + 1e-9) { best = v; d = t; imp = true; } } } }
    return d.map(x => Math.round(x * 100) / 100);
  }

  /* Shock-on-lip geometry with capture height 1: ramp corners, lip, throat. */
  function geometry(M0, deltas, axi, g = 1.4) {
    const r = design(M0, deltas, axi, g); if (r.detached) return null;
    const C = [[0, 0]]; let th = 0, L;
    if (!r.shocks.length) L = [0.6, 1];
    else { const a1 = r.shocks[0].abs * D; L = [1 / Math.tan(a1), 1];
      for (let i = 1; i < r.shocks.length; i++) { th += deltas[i - 1] * D; const d = [Math.cos(th), Math.sin(th)], a = r.shocks[i].abs * D, e = [Math.cos(a), Math.sin(a)], Ci = C[i - 1];
        const cr = (u, v) => u[0] * v[1] - u[1] * v[0], t = cr([L[0] - Ci[0], L[1] - Ci[1]], e) / cr(d, e); C.push([Ci[0] + t * d[0], Ci[1] + t * d[1]]); }
      th += deltas[deltas.length - 1] * D; }
    const dn = [Math.cos(th), Math.sin(th)], Cn = C[C.length - 1], ts = (L[0] - Cn[0]) * dn[0] + (L[1] - Cn[1]) * dn[1], S = [Cn[0] + ts * dn[0], Cn[1] + ts * dn[1]];
    const ht = Math.hypot(L[0] - S[0], L[1] - S[1]);
    return { C, L, S, ht, th: th / D, res: r };
  }
  const kantrowitz = (M, g = 1.4) => 1 / areaRatio(nsM2(M, g), g);   // largest At/Ai... smallest At/Ai that still self-starts
  const isentropicLimit = (M, g = 1.4) => 1 / areaRatio(M, g);
  function subsonicM(AoA, g = 1.4) { let a = 1e-4, b = 1; for (let k = 0; k < 80; k++) { const m = (a + b) / 2; if (areaRatio(m, g) > AoA) a = m; else b = m; } return (a + b) / 2; }
  function isa(h) { /* metres -> T (K), p (Pa), rho (kg/m3), a (m/s) */
    let T, p; if (h <= 11000) { T = 288.15 - 0.0065 * h; p = 101325 * Math.pow(T / 288.15, 5.25588); }
    else if (h <= 20000) { T = 216.65; p = 22632.06 * Math.exp(-9.80665 * (h - 11000) / (287.053 * T)); }
    else { T = 216.65 + 0.001 * (h - 20000); p = 5474.889 * Math.pow(216.65 / T, 34.1632); }
    return { T, p, rho: p / (287.053 * T), a: Math.sqrt(1.4 * 287.053 * T) }; }
  window.VInlet = { oblique, normal, cone, design, optimum, geometry, mil, thetaMax, kantrowitz, isentropicLimit, areaRatio, subsonicM, ptp, isa };
})();
