/* Vyadh rocket propellant calculator: chemical equilibrium and rocket performance in the browser (VCEA).
   Method as in NASA CEA (Gordon & McBride, NASA RP-1311): Gibbs energy minimisation by element potentials for an
   ideal-gas mixture; combustion at constant enthalpy and pressure (infinite-area chamber); isentropic expansion with
   shifting or frozen composition; throat at the maximum mass flux; exit at a chosen area ratio or pressure.
   Thermodynamic data: NASA 7-coefficient polynomials (cea-thermo.js). Gases only: solid carbon is flagged, not included. */
(function (G) {
  'use strict';
  const R = 8.31446261815324, P0 = 101325; /* reference pressure of the polynomials */
  const TH = G.CEA_THERMO.map(([name, el, c]) => ({ name, el, c }));
  const ELS = ['H', 'O', 'C', 'N'];
  /* dimensionless cp/R, h/RT, s/R of a species at T */
  function poly(c, T) { const a = T > c[0] ? c.slice(1, 8) : c.slice(8, 15), T2 = T * T, T3 = T2 * T, T4 = T3 * T;
    return { cp: a[0] + a[1] * T + a[2] * T2 + a[3] * T3 + a[4] * T4, h: a[0] + a[1] * T / 2 + a[2] * T2 / 3 + a[3] * T3 / 4 + a[4] * T4 / 5 + a[5] / T, s: a[0] * Math.log(T) + a[1] * T + a[2] * T2 / 2 + a[3] * T3 / 3 + a[4] * T4 / 4 + a[6] }; }
  const th = (sp, T) => poly(sp.c, T);
  /* propellants: formula per mole, enthalpy of formation at the injection state (J/mol), injection temperature (K) */
  const M_EL = { H: 1.00794, O: 15.9994, C: 12.0107, N: 14.0067 };
  const PROP = {
    LH2: { name: 'Liquid hydrogen', short: 'LH₂', f: { H: 2 }, hf: -9012, T: 20.27, fuel: 1 },
    LCH4: { name: 'Liquid methane', short: 'CH₄', f: { C: 1, H: 4 }, hf: -89233, T: 111.64, fuel: 1 },
    RP1: { name: 'RP-1 kerosene', short: 'RP-1', f: { C: 1, H: 1.9423 }, hf: -24717.7, T: 298.15, fuel: 1 },
    ETOH: { name: 'Ethanol', short: 'Ethanol', f: { C: 2, H: 6, O: 1 }, hf: -277600, T: 298.15, fuel: 1 },
    MMH: { name: 'Monomethylhydrazine', short: 'MMH', f: { C: 1, H: 6, N: 2 }, hf: 54200, T: 298.15, fuel: 1 },
    N2H4: { name: 'Hydrazine', short: 'N₂H₄', f: { N: 2, H: 4 }, hf: 50630, T: 298.15, fuel: 1 },
    LOX: { name: 'Liquid oxygen', short: 'LOX', f: { O: 2 }, hf: -12979, T: 90.17 },
    N2O4: { name: 'Nitrogen tetroxide', short: 'N₂O₄', f: { N: 2, O: 4 }, hf: -19560, T: 298.15 },
    N2O: { name: 'Nitrous oxide (gas)', short: 'N₂O', f: { N: 2, O: 1 }, hf: 82050, T: 298.15 },
    H2O2: { name: 'Hydrogen peroxide (100%)', short: 'H₂O₂', f: { H: 2, O: 2 }, hf: -187780, T: 298.15 }
  };
  const mw = f => Object.entries(f).reduce((s, [e, n]) => s + n * M_EL[e], 0) / 1000; /* kg/mol */
  const A = TH.map(sp => ELS.map(e => sp.el[e] || 0));
  const IX = n => TH.findIndex(s => s.name === n);
  const iO = IX('O'), iCO = IX('CO');

  /* stoichiometric O/F by mass: products CO2, H2O, N2 */
  function stoich(fuel, ox) { const F = PROP[fuel].f, O = PROP[ox].f, need = 2 * (F.C || 0) + (F.H || 0) / 2 - (F.O || 0), give = (O.O || 0) - 2 * (O.C || 0) - (O.H || 0) / 2;
    return need / give * mw(O) / mw(F); }
  /* the lowest O/F at which the gases here can still hold all the carbon (as CO and CH4), with a 10% margin */
  function minOF(fuel, ox) { const F = PROP[fuel].f, O = PROP[ox].f, g = f => (f.O || 0) + (f.H || 0) / 4 - 1.1 * (f.C || 0), a = g(F) / mw(F), b = g(O) / mw(O);
    return a >= 0 ? 0 : b > 0 ? -a / b : Infinity; }
  /* reactant mixture per kg: element moles b0 (mol/kg) and enthalpy h0 (J/kg) */
  function reactants(fuel, ox, of) {
    const F = PROP[fuel], O = PROP[ox], wf = 1 / (1 + of), wo = of / (1 + of), b0 = ELS.map(e => (F.f[e] || 0) * wf / mw(F.f) + (O.f[e] || 0) * wo / mw(O.f));
    return { b0, h0: F.hf * wf / mw(F.f) + O.hf * wo / mw(O.f) };
  }
  function solve(M) { const m = M.length; for (let c = 0; c < m; c++) { let b = c; for (let r = c + 1; r < m; r++) if (Math.abs(M[r][c]) > Math.abs(M[b][c])) b = r; if (Math.abs(M[b][c]) < 1e-300) return null; [M[c], M[b]] = [M[b], M[c]];
    for (let r = 0; r < m; r++) if (r !== c) { const f = M[r][c] / M[c][c]; for (let k = c; k <= m; k++) M[r][k] -= f * M[c][k]; } } return M.map((r, i) => r[m] / r[i]); }
  /* equilibrium at T, p (Pa): element-potential Newton iteration (the CEA "TP" problem). n_j in mol/kg */
  function eqTP(b0, T, p, guess) {
    const ns = TH.length, act = ELS.map((e, k) => b0[k] > 1e-12), idx = ELS.map((e, k) => k).filter(k => act[k]);
    const sp = TH.map((s, j) => A[j].every((a, k) => a === 0 || act[k]));
    let nj = guess ? guess.nj.slice() : TH.map((s, j) => sp[j] ? 0.1 / ns : 0), n = guess ? guess.n : 0.1;
    const g0 = TH.map(s => { const t = th(s, T); return t.h - t.s; }), lp = Math.log(p / P0), m = idx.length + 1;
    for (let it = 0; it < 300; it++) {
      const mu = nj.map((x, j) => sp[j] ? g0[j] + Math.log(Math.max(x, 1e-300) / n) + lp : 0);
      const M = Array.from({ length: m }, () => new Array(m + 1).fill(0));
      let sn = 0, smu = 0; for (let j = 0; j < ns; j++) if (sp[j]) { sn += nj[j]; smu += nj[j] * mu[j]; }
      idx.forEach((k, r) => {
        idx.forEach((i, c) => { let s = 0; for (let j = 0; j < ns; j++) if (sp[j]) s += A[j][k] * A[j][i] * nj[j]; M[r][c] = s; });
        let bk = 0, s2 = 0; for (let j = 0; j < ns; j++) if (sp[j]) { bk += A[j][k] * nj[j]; s2 += A[j][k] * nj[j] * mu[j]; }
        M[r][m - 1] = bk; M[r][m] = b0[k] - bk + s2; M[m - 1][r] = bk; });
      M[m - 1][m - 1] = sn - n; M[m - 1][m] = n - sn + smu;
      const x = solve(M); if (!x) break;
      const dln = x[m - 1], d = nj.map((v, j) => sp[j] ? -mu[j] + idx.reduce((s, k, r) => s + A[j][k] * x[r], 0) + dln : 0);
      /* damping as in CEA: limit the change of the major species and of n; keep trace species from jumping up */
      let big = 5 * Math.abs(dln); d.forEach((v, j) => { if (sp[j] && nj[j] / n > 1e-8) big = Math.max(big, Math.abs(v)); });
      let lam = Math.min(1, 2 / Math.max(big, 1e-12));
      d.forEach((v, j) => { if (sp[j] && nj[j] / n <= 1e-8 && v > 0) { const l2 = Math.abs((-Math.log(nj[j] / n) - 9.2103404) / (v - dln)); if (isFinite(l2)) lam = Math.min(lam, l2); } });
      let conv = Math.abs(dln) * n < 5e-7 * sn;
      for (let j = 0; j < ns; j++) if (sp[j]) { if (nj[j] * Math.abs(d[j]) > 5e-7 * sn) conv = false; nj[j] = Math.max(nj[j] * Math.exp(Math.min(lam * d[j], 30)), 1e-300); }
      n *= Math.exp(lam * dln);
      if (conv && it > 1) break;
    }
    return mixture(nj, T, p);
  }
  /* mixture properties per kg */
  function mixture(nj, T, p) {
    let H = 0, S = 0, Cp = 0, sn = 0; nj.forEach(x => sn += x);
    nj.forEach((x, j) => { if (x < 1e-30) return; const t = th(TH[j], T); H += x * t.h * R * T; Cp += x * t.cp * R; S += x * (t.s - Math.log(x / sn) - Math.log(p / P0)) * R; });
    return { nj, n: sn, T, p, h: H, s: S, cpf: Cp, M: 1 / sn, rho: p / (sn * R * T) };
  }
  const fixed = (m0, T, p) => mixture(m0.nj, T, p);
  /* fixed enthalpy (HP) or entropy (SP): find T by a safeguarded secant on the equilibrium (or frozen) state */
  function eqXP(b0, p, key, target, Tg, frozen, g0) {
    let last = g0 || null;
    const f = T => { const m = frozen ? fixed(frozen, T, p) : eqTP(b0, T, p, last); if (!frozen) last = m; return [m[key] - target, m]; };
    let a = Math.max(150, (Tg || 3000) * 0.75), b = Math.min(6000, (Tg || 3000) * 1.15), fa = f(a), fb = f(b);
    for (let k = 0; k < 40 && fa[0] * fb[0] > 0; k++) { if (fa[0] > 0) { a = Math.max(150, a * 0.75); fa = f(a); } else { b = Math.min(6000, b * 1.2); fb = f(b); } if (a <= 150 && b >= 6000) break; }
    let m = fb[1];
    if (fa[0] * fb[0] > 0) { m.fail = true; return m; } /* no solution in 150–6000 K */
    for (let k = 0; k < 90; k++) { let c = b - fb[0] * (b - a) / (fb[0] - fa[0]); if (!(c > Math.min(a, b) && c < Math.max(a, b)) || k % 5 === 4) c = (a + b) / 2;
      const fc = f(c); m = fc[1]; if (Math.abs(fc[0]) < 1e-10 * Math.max(1, Math.abs(target)) || Math.abs(b - a) < 1e-7) break; if (fa[0] * fc[0] < 0) { b = c; fb = fc; } else { a = c; fa = fc; } }
    return m;
  }
  /* speed of sound from a small isentropic step: equilibrium (shifting) or frozen */
  function sound(b0, m, frozen) { const dp = m.p * 2e-4, q = eqXP(b0, m.p - dp, 's', m.s, m.T, frozen ? m : null, m), r = eqXP(b0, m.p + dp, 's', m.s, m.T, frozen ? m : null, m); return Math.sqrt(2 * dp / (r.rho - q.rho)); }
  /* graphite activity: above 1, solid carbon (soot) would form */
  const cgr = T => { const t = poly(G.CEA_CGR, T); return t.h - t.s; };
  function carbon(m) { if (iCO < 0 || m.nj[iCO] < 1e-20) return 0; const lp = Math.log(m.p / P0), mu = j => th(TH[j], m.T).h - th(TH[j], m.T).s + Math.log(m.nj[j] / m.n) + lp;
    return Math.exp(mu(iCO) - mu(iO) - cgr(m.T)); }
  const mole = m => { const o = {}; m.nj.forEach((x, j) => { const y = x / m.n; if (y > 5e-6) o[TH[j].name] = y; }); return o; };
  const gamF = m => m.cpf / (m.cpf - m.n * R);

  /* rocket performance. o: {fuel, ox, of, pc (Pa), eps or pe (Pa), pa (Pa), frozen: 'no'|'chamber'|'throat', stations} */
  function rocket(o) {
    const r = reactants(o.fuel, o.ox, o.of), c = eqXP(r.b0, o.pc, 'h', r.h0, 3000), fz = o.frozen || 'no';
    const cz = fz === 'chamber' ? c : null;
    const state = p => { const m = eqXP(r.b0, p, 's', c.s, c.T, cz, c); return { m, u: Math.sqrt(Math.max(0, 2 * (c.h - m.h))) }; };
    /* throat: the pressure that maximises the mass flux ρu (golden section) */
    const flux = x => { const q = state(x * o.pc); q.G = q.m.rho * q.u; return q; };
    let lo = 0.45, hi = 0.72; const gr = (Math.sqrt(5) - 1) / 2; let x1 = hi - gr * (hi - lo), x2 = lo + gr * (hi - lo), f1 = flux(x1), f2 = flux(x2);
    for (let k = 0; k < 30; k++) { if (f1.G > f2.G) { hi = x2; x2 = x1; f2 = f1; x1 = hi - gr * (hi - lo); f1 = flux(x1); } else { lo = x1; x1 = x2; f1 = f2; x2 = lo + gr * (hi - lo); f2 = flux(x2); } }
    const t = f1.G > f2.G ? f1 : f2, cstar = o.pc / t.G;
    /* beyond the throat: shifting, or frozen at the chamber or at the throat composition */
    const tz = fz === 'throat' ? t.m : cz;
    const at = p => { const m = eqXP(r.b0, p, 's', c.s, t.m.T, tz, t.m); if (m.fail || m.T < 195) return { m, u: NaN, G: NaN, eps: NaN }; const u = Math.sqrt(Math.max(0, 2 * (c.h - m.h))); return { m, u, G: m.rho * u, eps: t.G / (m.rho * u) }; };
    /* exit at area ratio ε: Illinois regula falsi on ln ε against ln p, which is close to a straight line */
    const toEps = eps => { const L = p => Math.log(p), F = q => Math.log(q.eps / eps);
      let a = L(t.m.p * 0.999), qa = at(Math.exp(a)), fa = F(qa), st = 1, b = a, qb = qa, fb = fa;
      for (let k = 0; k < 30; k++) { b = a - st; qb = at(Math.exp(b)); fb = F(qb); if (fb >= 0 || !isFinite(fb)) break; a = b; qa = qb; fa = fb; st *= 1.6; }
      if (!isFinite(fb)) { /* the gas leaves the data range first: find the edge, or a point past ε before it */
        for (let k = 0; k < 40 && !(fb >= 0); k++) { const c = (a + b) / 2, qc = at(Math.exp(c)), fc = F(qc); if (!isFinite(fc)) b = c; else if (fc >= 0) { b = c; qb = qc; fb = fc; } else { a = c; qa = qc; fa = fc; } }
        if (!(fb >= 0)) return qa; }
      let side = 0, q = qb;
      for (let k = 0; k < 60; k++) { const c = (a * fb - b * fa) / (fb - fa); q = at(Math.exp(c)); const fc = F(q); if (!isFinite(fc)) { b = c; fb = 1; side = 0; continue; } if (Math.abs(fc) < 1e-10) break;
        if (fc * fb > 0) { b = c; fb = fc; if (side === -1) fa /= 2; side = -1; } else { a = c; fa = fc; if (side === 1) fb /= 2; side = 1; } }
      return isFinite(q.eps) ? q : qa; };
    const e = o.eps ? toEps(o.eps) : at(o.pe);
    const cold = !!o.eps && Math.abs(e.eps / o.eps - 1) > 1e-4; /* the gas left the range of the data (about 200 K) before reaching ε */
    const pa = o.pa || 0, ispV = e.u + e.m.p / e.G, ispA = e.u + (e.m.p - pa) / e.G;
    const snd = (m, z) => sound(r.b0, m, !!z), aC = snd(c, cz), aT = snd(t.m, cz), aE = snd(e.m, tz);
    const pt = (m, a, u) => ({ p: m.p, T: m.T, rho: m.rho, h: m.h, s: m.s, M: m.M, cp: m.cpf, gf: gamF(m), gs: a * a * m.rho / m.p, a, u, mach: u / a, X: mole(m) });
    const out = { cold, of: o.of, phi: stoich(o.fuel, o.ox) / o.of, c: pt(c, aC, 0), t: pt(t.m, aT, t.u), e: pt(e.m, aE, e.u), cstar, eps: e.eps, ispV, ispA, CF: ispV / cstar, CFa: ispA / cstar,
      soot: Math.max(carbon(c), fz === 'no' ? carbon(e.m) : 0) };
    if (o.curve) { /* specific impulse in vacuum against area ratio, marching the pressure down from the throat */
      out.curve = []; let lp = Math.log(t.m.p * 0.98);
      for (let i = 0; i < 80; i++, lp -= 0.22) { const q = at(Math.exp(lp)); if (!isFinite(q.eps)) break; out.curve.push([q.eps, q.u + q.m.p / q.G]); if (q.eps > 320) break; } }
    if (o.stations) {
      /* gas along the nozzle: contraction from area ratio about 3, throat, then out to the exit */
      const S = [], sub = [0.985, 0.95, 0.9, 0.84, 0.77, 0.7, 0.64].filter(f => f > t.m.p / o.pc + 0.01);
      sub.forEach(f => { const q = state(f * o.pc); S.push({ p: q.m.p, T: q.m.T, u: q.u, eps: t.G / (q.m.rho * q.u), M: q.m.M, gf: gamF(q.m), X: mole(q.m), sub: 1 }); });
      S.push({ p: t.m.p, T: t.m.T, u: t.u, eps: 1, M: t.m.M, gf: gamF(t.m), X: mole(t.m) });
      const n = 18, l0 = Math.log(t.m.p), l1 = Math.log(e.m.p);
      for (let i = 1; i <= n; i++) { const q = i === n ? e : at(Math.exp(l0 + (l1 - l0) * Math.pow(i / n, 0.8))); S.push({ p: q.m.p, T: q.m.T, u: q.u, eps: q.eps, M: q.m.M, gf: gamF(q.m), X: mole(q.m) }); }
      out.st = S;
    }
    return out;
  }
  G.VCEA = { PROP, TH, R, reactants, stoich, minOF, eqTP, eqXP, rocket, th, carbon };
})(typeof window !== 'undefined' ? window : self);
