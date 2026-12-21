/* Vyadh Aircraft Structures Lab core (window.VSL): the physics behind the university aircraft-structures laboratory.
   Beam deflection and Maxwell's reciprocal theorem, column buckling with the Southwell plot, unsymmetrical bending of an
   angle, the shear centre of a channel (with warping restraint at the root), and a Wagner tension-field beam (Kuhn's method).
   Every roll number gets its own specimens (modulus, real thickness, imperfections) and its own gauge scatter, so two
   students never hand in the same readings, and a teacher can regenerate any student's readings from the roll number. */
(function (G) {
'use strict';
const D2R = Math.PI / 180, g0 = 9.81;
function h32(s) { let h = 2166136261 >>> 0; s = String(s); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h; }
function rng(seed) { let a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function gauss(key) { const r = rng(h32(key)); const u = r() || 1e-12, v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
const norm = roll => String(roll == null ? '' : roll).trim().toUpperCase().replace(/\s+/g, '') || 'DEMO';

/* ---------- specimens (nominal values are what the student is given; the true ones differ slightly) ---------- */
const SPEC = {
  beam: { L: 900, b: 25, d: 6, E: 69e9, mat: 'aluminium alloy 6061-T6', stations: [150, 300, 450, 600, 750], masses: [0, 0.5, 1, 1.5, 2] },
  strut: { L: 700, b: 25, t: 3, E: 69e9, mat: 'aluminium alloy 6061-T6', ends: { pp: { K: 1, name: 'pinned–pinned' }, fp: { K: 0.699, name: 'fixed–pinned' }, ff: { K: 0.5, name: 'fixed–fixed' }, fr: { K: 2, name: 'fixed–free' } } },
  angle: { L: 750, a: 40, w: 25, t: 3, E: 69e9, nu: 0.33, mat: 'aluminium alloy 6061-T6', masses: [0, 0.5, 1, 1.5, 2] },
  chan: { L: 600, h: 60, b: 30, t: 2, E: 69e9, nu: 0.33, mat: 'aluminium alloy 6061-T6', holes: [-20, -10, 0, 10, 20, 30, 40, 50], gx: [-20, 80] },
  wag: { L: 600, d: 150, bs: 150, t: 0.4, AF: 120, AS: 60, E: 70e9, nu: 0.33, mat: 'aluminium alloy 2024-T3 web, 6061 flanges and stiffeners', loads: [0, 250, 500, 1000, 1500, 2000, 2500, 3000, 3500, 4000] }
};
function bench(roll) {
  const id = norm(roll), r = rng(h32('struct|' + id)), dev = s => 1 + s * (r() - 0.5) * 2;
  const B = { roll: id,
    Ebeam: SPEC.beam.E * dev(0.025), dBeam: SPEC.beam.d * dev(0.012), bBeam: SPEC.beam.b * dev(0.004),
    Estrut: SPEC.strut.E * dev(0.025), tStrut: SPEC.strut.t * dev(0.012), a0: 0.35 + 0.9 * r(), ecc: 0.05 + 0.25 * r(), fix: 1.04 + 0.06 * r(), pin: 1 + 0.02 * r(),
    Eang: SPEC.angle.E * dev(0.025), tAng: SPEC.angle.t * dev(0.015), rot0: 0.6 * (r() - 0.5),
    Echan: SPEC.chan.E * dev(0.025), tChan: SPEC.chan.t * dev(0.015), warp: 0.85 + 0.15 * r(),
    Ewag: SPEC.wag.E * dev(0.02), tWag: SPEC.wag.t * dev(0.03), Ks: 0.9 + 0.2 * r(),
    zero: [] };
  for (let i = 0; i < 8; i++) B.zero.push(+(1 + 8 * r()).toFixed(2));   /* where each dial gauge happens to start, mm */
  return B;
}
/* dial gauge: 0.01 mm divisions, a little scatter, and backlash when the needle reverses */
function dial(B, k, v, key, unloading) { const s = 0.004 + 0.003 * Math.abs(v), bl = unloading ? 0.008 * Math.sign(v || 1) : 0;
  return Math.round((B.zero[k] + v + bl + s * gauss(B.roll + '|' + key)) * 100) / 100; }

/* ---------- 1. simply supported beam: deflection at x from a load at a (Maxwell) ---------- */
function ssDefl(L, a, x, W, EI) { const b = L - a; if (x > a) return ssDefl(L, L - a, L - x, W, EI); return W * b * x * (L * L - b * b - x * x) / (6 * EI * L); }
function beamRun(B, o) { /* o: { at, gauge } stations in mm */
  const S = SPEC.beam, I = B.bBeam * B.dBeam ** 3 / 12 * 1e-12, EI = B.Ebeam * I, L = S.L / 1000, key = 'beam|' + o.at + '|' + o.gauge;
  const rows = S.masses.map(m => { const W = m * g0, d = ssDefl(L, o.at / 1000, o.gauge / 1000, W, EI) * 1000;
    return { m, W, true: d, up: dial(B, 0, d, key + '|u|' + m), down: dial(B, 0, d * 1.004, key + '|d|' + m, m < S.masses[S.masses.length - 1]) }; });
  return { kind: 'beam', at: o.at, gauge: o.gauge, rows, z: rows[0].up, EI };
}
function beamNominalEI() { const S = SPEC.beam; return S.b * S.d ** 3 / 12 * 1e-12; }
/* least-squares slope through the origin of deflection (mm) against load (N) */
function slope0(P) { let sxy = 0, sxx = 0; P.forEach(([x, y]) => { sxy += x * y; sxx += x * x; }); return sxx ? sxy / sxx : NaN; }
function solveBeam(X) { const P = X.rows.map(r => [r.W, ((r.up + r.down) / 2) - (X.rows[0].up + X.rows[0].down) / 2]), k = slope0(P) / 1000;   /* m per N */
  const S = SPEC.beam, L = S.L / 1000, I = beamNominalEI(), unit = ssDefl(L, X.at / 1000, X.gauge / 1000, 1, 1);
  return { pts: P, k, E: unit / (k * I), dmax: P[P.length - 1][1] }; }

/* ---------- 2. strut buckling: lateral deflection under axial load, Southwell plot ---------- */
function strutPcr(B, ends) { const S = SPEC.strut, I = S.b * B.tStrut ** 3 / 12 * 1e-12, K = S.ends[ends].K * (ends === 'pp' ? B.pin : ends === 'fr' ? 1.02 : B.fix);
  return Math.PI ** 2 * B.Estrut * I / (K * S.L / 1000) ** 2; }
function strutEuler(ends) { const S = SPEC.strut, I = S.b * S.t ** 3 / 12 * 1e-12; return Math.PI ** 2 * S.E * I / (S.ends[ends].K * S.L / 1000) ** 2; }
function strutRun(B, o) { /* o: { ends, step } load step in N */
  const Pc = strutPcr(B, o.ends), imp = B.a0 * (o.ends === 'fr' ? 2 : 1) + 1.2 * B.ecc, key = 'strut|' + o.ends + '|' + o.step, rows = [];
  for (let k = 0; k < 40; k++) { const P = k * o.step; if (P >= 0.965 * Pc) break; const d = imp * P / (Pc - P); if (d > 9 && k > 4) break;
    rows.push({ P, true: d, r: dial(B, 1, d, key + '|' + k) }); }
  return { kind: 'strut', ends: o.ends, step: o.step, rows, Pc, imp, z: rows[0].r };
}
function solveStrut(X) { const z = X.rows[0].r, pts = X.rows.slice(1).map(r => { const d = r.r - z; return [d / r.P, d, r.P]; }).filter(p => p[1] > 0.04);
  /* Southwell: delta = Pcr (delta/P) - a0, fitted over the readings with a clear deflection */
  const n = pts.length; if (n < 3) return { pts, Pcr: NaN, a0: NaN };
  let sx = 0, sy = 0, sxx = 0, sxy = 0; pts.forEach(p => { sx += p[0]; sy += p[1]; sxx += p[0] * p[0]; sxy += p[0] * p[1]; });
  const m = (n * sxy - sx * sy) / (n * sxx - sx * sx), c = (sy - m * sx) / n; return { pts, Pcr: m, a0: -c, euler: strutEuler(X.ends) }; }

/* ---------- 3. unsymmetrical bending of an unequal angle (cantilever, tip load through the shear centre) ---------- */
function angleProps(a, w, t) { /* corner at the origin: vertical leg along +y (height a), horizontal leg along +x (width w) */
  const R = [[0, t, 0, a], [t, w, 0, t]].map(([x0, x1, y0, y1]) => ({ A: (x1 - x0) * (y1 - y0), cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, ix: (x1 - x0) * (y1 - y0) ** 3 / 12, iy: (y1 - y0) * (x1 - x0) ** 3 / 12 }));
  const A = R[0].A + R[1].A, xc = (R[0].A * R[0].cx + R[1].A * R[1].cx) / A, yc = (R[0].A * R[0].cy + R[1].A * R[1].cy) / A;
  let Ixx = 0, Iyy = 0, Ixy = 0; R.forEach(q => { Ixx += q.ix + q.A * (q.cy - yc) ** 2; Iyy += q.iy + q.A * (q.cx - xc) ** 2; Ixy += q.A * (q.cx - xc) * (q.cy - yc); });
  const avg = (Ixx + Iyy) / 2, rad = Math.hypot((Ixx - Iyy) / 2, Ixy), th = 0.5 * Math.atan2(-2 * Ixy, Ixx - Iyy);
  return { A, xc, yc, Ixx, Iyy, Ixy, Imax: avg + rad, Imin: avg - rad, thp: th / D2R };   /* thp: angle of the axis of Imax from x (deg) */
}
/* tip deflection (u along x, v along y of the section) for tip force (Fx, Fy): [[Iyy, Ixy],[Ixy, Ixx]] [u, v] = L^3/(3E) [Fx, Fy] */
function angleTip(P, E, L, Fx, Fy) { const k = L ** 3 / (3 * E), det = P.Iyy * P.Ixx - P.Ixy ** 2; return [k * (P.Ixx * Fx - P.Ixy * Fy) / det, k * (-P.Ixy * Fx + P.Iyy * Fy) / det]; }
function angleRun(B, o) { /* o: { th } rotation of the section in the holder, deg; gravity load, gauges horizontal (h) and vertical (v) */
  const S = SPEC.angle, P = angleProps(S.a, S.w, B.tAng), Pm = { Ixx: P.Ixx * 1e-12, Iyy: P.Iyy * 1e-12, Ixy: P.Ixy * 1e-12 }, th = (o.th + B.rot0) * D2R, key = 'ang|' + o.th;
  const rows = S.masses.map(m => { const W = m * g0;   /* gravity (0, -W) in the room, seen in section axes turned by th */
    const Fx = -W * Math.sin(th), Fy = -W * Math.cos(th), d = angleTip(Pm, B.Eang, S.L / 1000, Fx, Fy), uG = (d[0] * Math.cos(th) - d[1] * Math.sin(th)) * 1000, vG = (d[0] * Math.sin(th) + d[1] * Math.cos(th)) * 1000;
    return { m, W, h: dial(B, 2, uG, key + '|h|' + m), v: dial(B, 3, -vG, key + '|v|' + m), tu: uG, tv: -vG }; });
  return { kind: 'angle', th: o.th, rows, P };
}
function solveAngle(X) { const z = X.rows[0], r = X.rows[X.rows.length - 1], u = r.h - z.h, v = r.v - z.v, W = r.W;
  return { u, v, mag: Math.hypot(u, v), dir: Math.atan2(u, v) / D2R, ku: u / W, kv: v / W }; }   /* dir: deflection measured from vertical (downward), positive toward +x */

/* ---------- 4. shear centre of a channel: twist against load position ---------- */
function chanProps(h, b, t) { const Ixx = t * h ** 3 / 12 + 2 * b * t * (h / 2) ** 2, es = 3 * b * b / (6 * b + h), J = t ** 3 / 3 * (h + 2 * b), Gam = t * b ** 3 * h ** 2 / 12 * (3 * b + 2 * h) / (6 * b + h); return { Ixx, es, J, Gam }; }
function chanTwist(T, G, J, E, Gam, L, warpRestraint) { const GJ = G * J; if (!warpRestraint) return T * L / GJ; const mu = Math.sqrt(GJ / (E * Gam)); return T / GJ * (L - Math.tanh(mu * L) / mu); }
function chanRun(B, o) { /* o: { m } hanger mass in kg; one row per load hole e (mm from the web centre line, positive away from the flanges) */
  const S = SPEC.chan, P = chanProps(S.h, S.b, B.tChan), E = B.Echan, Gm = E / (2 * (1 + S.nu)), L = S.L / 1000, W = o.m * g0, key = 'chan|' + o.m;
  const dB = W * L ** 3 / (3 * E * P.Ixx * 1e-12) * 1000, Gw = P.Gam * 1e-18 / B.warp;
  const rows = S.holes.map(e => { const T = W * (e - P.es) / 1000, phi = chanTwist(T, Gm, P.J * 1e-12, E, Gw, L, true), d = S.gx.map(x => dB + phi * (x - P.es));
    return { e, phi, d1: dial(B, 4, d[0], key + '|1|' + e), d2: dial(B, 5, d[1], key + '|2|' + e), z1: dial(B, 4, 0, key + '|z1|' + e), z2: dial(B, 5, 0, key + '|z2|' + e) }; });
  return { kind: 'chan', m: o.m, W, rows, P, dB };
}
function solveChan(X) { const s = SPEC.chan.gx[1] - SPEC.chan.gx[0], pts = X.rows.map(r => [r.e, ((r.d1 - r.z1) - (r.d2 - r.z2)) / s * 1000]);   /* twist in milliradians: gauge 1 minus gauge 2 over their spacing */
  const n = pts.length; let sx = 0, sy = 0, sxx = 0, sxy = 0; pts.forEach(p => { sx += p[0]; sy += p[1]; sxx += p[0] * p[0]; sxy += p[0] * p[1]; });
  const m = (n * sxy - sx * sy) / (n * sxx - sx * sx), c = (sy - m * sx) / n; return { pts, m, c, es: -c / m }; }

/* ---------- 5. Wagner beam: incomplete diagonal tension (Kuhn, NACA TN 2661) ---------- */
function wagnerState(B, W) {
  const S = SPEC.wag, t = B.tWag, d = S.d, b = S.bs, E = B.Ewag, nu = S.nu, Gm = E / (2 * (1 + nu));
  const tau = W / (d * t) * 1e6, Ks = (5.35 + 4 * (b / d) ** 2) * B.Ks, tcr = Ks * Math.PI ** 2 * E / (12 * (1 - nu * nu)) * (t / b) ** 2;
  const k = tau > tcr ? Math.tanh(0.5 * Math.log10(tau / tcr)) : 0;
  const aW = Math.atan(Math.pow((1 + t * d / (2 * S.AF)) / (1 + t * b / S.AS), 0.25)), al = (45 * D2R) + k * (aW - 45 * D2R);
  const sxx = k * tau / Math.tan(al), syy = k * tau * Math.tan(al), txy = tau;   /* web stresses: shear plus the diagonal-tension field */
  const ex = (sxx - nu * syy) / E, ey = (syy - nu * sxx) / E, gxy = txy / Gm, e45 = (ex + ey) / 2 + gxy / 2;
  const ss = -k * tau * Math.tan(al) / (S.AS / (b * t) + 0.5 * (1 - k));   /* stiffener stress (compression) */
  return { tau, tcr, k, aW, al, ex, ey, e45, gxy, ss, es: ss / E, ratio: tau / tcr };
}
function wagnerRun(B) { const S = SPEC.wag, key = 'wag', rows = S.loads.map((W, i) => { const s = wagnerState(B, W), n = k2 => Math.round(k2 + 3 * gauss(B.roll + '|' + key + '|' + W + '|' + k2));
  return { W, s, r0: n(s.ex * 1e6), r45: n(s.e45 * 1e6), r90: n(s.ey * 1e6), rs: n(s.es * 1e6) }; }); return { kind: 'wag', rows }; }
function rosette(e0, e45, e90) { const g = 2 * e45 - e0 - e90, c = (e0 + e90) / 2, R = Math.hypot((e0 - e90) / 2, g / 2), th = 0.5 * Math.atan2(g, e0 - e90) / D2R; return { e1: c + R, e2: c - R, th }; }
function solveWag(X) { return X.rows.map(r => { const R = rosette(r.r0, r.r45, r.r90); return { W: r.W, th: R.th, e1: R.e1, e2: R.e2, ss: r.rs * 1e-6 * SPEC.wag.E / 1e6 }; }); }   /* stiffener stress in MPa from its gauge, nominal modulus */

G.VSL = { SPEC, bench, dial, gauss, rng, h32, norm, ssDefl, beamRun, solveBeam, beamNominalEI, slope0, strutPcr, strutEuler, strutRun, solveStrut, angleProps, angleTip, angleRun, solveAngle, chanProps, chanTwist, chanRun, solveChan, wagnerState, wagnerRun, rosette, solveWag };
})(typeof window !== 'undefined' ? window : globalThis);
