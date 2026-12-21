/* Vyadh Aerodynamics Lab core (window.VAL): the physics behind the university aerodynamics-laboratory experiments.
   A 600 x 600 mm open-circuit suction wind tunnel with a multi-tube manometer, pitot-static probe and force balance.
   Every student gets their own room conditions, tunnel constants and reading scatter from their roll number, so two
   students never hand in the same readings, and a teacher can regenerate any student's readings from the roll number.
   Needs wt-core.js (window.VWT) for the airfoil panel method and boundary layer. Shared by the page, the proof page and the tests. */
(function (G) {
'use strict';
const VWT = G.VWT;
const D2R = Math.PI / 180, g0 = 9.80665;

/* ---------- published measurements used to build and check the models ---------- */
const REF = {
  /* NASA CR-3622 Table A-IV.1, smooth cylinder in smooth flow, Re = 5.2e4, measured (no blockage correction) */
  sadeh: { src: 'Sadeh & Saharon, NASA CR-3622 (1982): smooth circular cylinder, smooth incident flow', Re: 5.2e4,
    th: [0, 5, 10, 15, 20, 25, 30, 40, 50, 60, 70, 80, 90, 100, 120, 140, 160, 180],
    cp: [1.000, 0.990, 0.929, 0.828, 0.662, 0.486, 0.266, -0.253, -0.672, -1.060, -1.150, -0.949, -0.953, -0.953, -0.949, -0.959, -0.986, -0.986],
    /* Tables A-III.3 and A-V.1: Reynolds number, base pressure, drag (measured) and drag corrected for blockage (Allen-Vincenti) */
    re: [5.2e4, 9.4e4, 1.25e5, 1.67e5, 2.09e5], cpb: [-0.986, -0.954, -0.939, -0.824, -0.774], cd: [1.07, 1.06, 1.05, 0.97, 0.93], cdc: [1.00, 0.99, 0.98, 0.91, 0.87] },
  greg: null, cw: null, ladson: null, abbott: null, ks: null
};
/* filled from aerolab-ref (kept apart so the page can load it lazily); the tests load it directly */
function setRef(o) { Object.assign(REF, o); }

/* ---------- repeatable randomness from the roll number ---------- */
function h32(s) { let h = 2166136261 >>> 0; s = String(s); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h; }
function rng(seed) { let a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function gauss(key) { const r = rng(h32(key)); const u = r() || 1e-12, v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
const norm = roll => String(roll == null ? '' : roll).trim().toUpperCase().replace(/\s+/g, '') || 'DEMO';

/* ---------- air and manometer liquid ---------- */
function air(Tc, phPa) { const T = Tc + 273.15, p = phPa * 100, rho = p / (287.05 * T), mu = 1.716e-5 * Math.pow(T / 273.15, 1.5) * (273.15 + 110.4) / (T + 110.4); return { T, p, rho, mu, nu: mu / rho }; }
/* water density (kg/m3) between 0 and 40 C, Tanaka et al. (2001) fit */
function water(Tc) { return 999.974950 * (1 - (Tc - 3.983035) ** 2 * (Tc + 301.797) / (522528.9 * (Tc + 69.34881))); }

/* ---------- the tunnel and the student's conditions ---------- */
const TUNNEL = { W: 0.6, H: 0.6, CR: 9, L: 1.2, fmax: 50, tubes: 32, scale: 500, datum: 60,
  cyl: { d: 0.075, taps: 24 }, af: { c: 0.15, span: 0.6 }, chordTaps: [0.025, 0.05, 0.1, 0.15, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9] };
function conditions(roll) {
  const id = norm(roll), r = rng(h32('cond|' + id));
  const C = { roll: id, Tc: +(25.5 + 8 * r()).toFixed(1), phPa: +(1001.5 + 11 * r()).toFixed(1),
    kfan: 0.835 * (1 + 0.05 * (r() - 0.5)), Kloss: 0.08 + 0.07 * r(), epsc: 0.006 + 0.022 * r(), Tu: 0.003 + 0.006 * r(),
    dbl: 0.018 + 0.012 * r(), tilt: 0.004 * (r() - 0.5), zero: [] };
  for (let i = 0; i < TUNNEL.tubes; i++) C.zero.push(+(0.9 * (r() - 0.5)).toFixed(2));   /* capillary and reading offsets of each tube, mm */
  C.air = air(C.Tc, C.phPa); C.rhoW = water(C.Tc);
  return C;
}
/* core-flow speed against fan frequency: nearly linear, with fan and duct losses at the top end */
function speed(C, f) { if (f < 3) return 0; return C.kfan * f * (1 - 0.06 * (f / TUNNEL.fmax) ** 2); }
function flow(C, f) {
  const a = C.air, V = speed(C, f), q = 0.5 * a.rho * V * V, pa = a.p;
  const p0 = pa - C.Kloss * q;                        /* total pressure after the honeycomb and screens */
  const pinf = p0 - q;                                /* free-stream static in the test section */
  const psc = p0 - q / (TUNNEL.CR * TUNNEL.CR);       /* settling-chamber static */
  const pwall = pinf + C.epsc * q;                    /* wall static tap, slightly off the core value */
  return { f, V, q, pa, p0, pinf, psc, pwall, rho: a.rho, mu: a.mu, nu: a.nu };
}
/* speed across the test section at height y (m from the floor): uniform core, 1/7-power wall boundary layers */
function profile(C, f, y) { const F = flow(C, f), H = TUNNEL.H, d = C.dbl, w = Math.min(y, H - y); const core = 1 + C.tilt * (y / H - 0.5) * 2 + 0.0015 * Math.sin(9 * y / H + h32(C.roll) % 7);
  return F.V * core * (w >= d ? 1 : Math.pow(Math.max(w, 1e-4) / d, 1 / 7)); }

/* ---------- the manometer ---------- */
/* Multi-tube manometer with a common reservoir open to the room. Suction raises the liquid in a tube; the scale
   runs along the inclined tube, so one millimetre of reading is sin(beta) millimetres of head. */
function reading(C, mano, tube, p, key, extra) {
  const s = Math.sin(mano.beta * D2R), rho = mano.rho || C.rhoW;
  const l = TUNNEL.datum + C.zero[tube - 1] + (C.air.p - p) / (rho * g0 * s) * 1000;
  const sig = 0.3 + 0.003 * Math.abs(l - TUNNEL.datum) * (1 + (extra || 0));
  const v = l + sig * gauss(C.roll + '|' + key + '|' + tube);
  return { exact: l, read: Math.round(v), off: v > TUNNEL.scale || v < 0 };
}
function zeroReading(C, tube) { return Math.round(TUNNEL.datum + C.zero[tube - 1]); }
const headPa = (C, mano, dl) => (mano.rho || C.rhoW) * g0 * Math.sin(mano.beta * D2R) * dl / 1000;

/* ---------- monotone cubic interpolation (Fritsch-Carlson) ---------- */
function pchip(X, Y) { const n = X.length, h = [], d = [], m = new Array(n);
  for (let i = 0; i < n - 1; i++) { h.push(X[i + 1] - X[i]); d.push((Y[i + 1] - Y[i]) / h[i]); }
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) { if (d[i - 1] * d[i] <= 0) m[i] = 0; else { const w1 = 2 * h[i] + h[i - 1], w2 = h[i] + 2 * h[i - 1]; m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]); } }
  return x => { if (x <= X[0]) return Y[0]; if (x >= X[n - 1]) return Y[n - 1]; let i = 0; while (X[i + 1] < x) i++;
    const t = (x - X[i]) / h[i], t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * Y[i] + (t3 - 2 * t2 + t) * h[i] * m[i] + (-2 * t3 + 3 * t2) * Y[i + 1] + (t3 - t2) * h[i] * m[i + 1]; }; }
const lerpTab = (X, Y, x) => { if (x <= X[0]) return Y[0]; if (x >= X[X.length - 1]) return Y[Y.length - 1]; let i = 0; while (X[i + 1] < x) i++; const t = (x - X[i]) / (X[i + 1] - X[i]); return Y[i] + t * (Y[i + 1] - Y[i]); };
const smooth = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);

/* ---------- circular cylinder ---------- */
/* Free-air pressure distribution of a smooth cylinder in subcritical flow, built from Sadeh & Saharon's measured
   distribution at Re = 5.2e4 with their blockage correction removed (measured drag 1.07, corrected 1.00, so
   (1 + eps)^2 = 1.07). At higher Reynolds numbers the wake region (behind about 80 degrees) is shifted by the amount that
   reproduces their blockage-corrected drag; the base pressure that follows is then compared with their measured one.
   Valid 5e4 < Re < 2.1e5, the range of a college tunnel. */
const SB = 1.07;
const cylFree = (() => { const S = REF.sadeh, cp = S.cp.map(c => 1 - (1 - c) / SB), f = pchip(S.th, cp), w = t => smooth((t - 70) / 25);
  const th = []; for (let i = 0; i < 360; i++) th.push(i);
  const fold = t => { t = Math.abs(((t % 360) + 360) % 360); return t > 180 ? 360 - t : t; };
  const cdw = cdRing(th, th.map(t => w(fold(t))));
  const shift = S.cdc.map(c => (c - S.cdc[0]) / cdw);   /* zero at the Reynolds number of the measured distribution */
  return (thDeg, Re) => { const t = fold(thDeg); return f(t) + lerpTab(S.re, shift, Re) * w(t); }; })();
/* A tripped (rough) cylinder: the boundary layer turns turbulent before it separates, the separation moves back and the
   wake narrows. Illustrative post-critical shape (not a measured data set), with the drag about half the smooth value. */
const ROUGH = { th: [0, 15, 30, 45, 60, 75, 90, 100, 110, 120, 140, 180], cp: [1, 0.64, -0.04, -0.76, -1.38, -1.78, -1.84, -1.52, -1.02, -0.72, -0.62, -0.6] };
const cylRough = (() => { const f = pchip(ROUGH.th, ROUGH.cp); return thDeg => { let t = Math.abs(((thDeg % 360) + 360) % 360); if (t > 180) t = 360 - t; return f(t); }; })();
function cylCp(thDeg, Re, rough) { return rough ? cylRough(thDeg) : cylFree(thDeg, Re); }
/* pressure drag from a closed ring of taps, theta measured from the front stagnation point */
function cdRing(th, cp) { const n = th.length; let s = 0; for (let i = 0; i < n; i++) { const a = th[i] * D2R, b = th[(i + 1) % n] * D2R + (i === n - 1 ? 2 * Math.PI : 0); s += 0.5 * (cp[i] * Math.cos(a) + cp[(i + 1) % n] * Math.cos(th[(i + 1) % n] * D2R)) * (b - a); } return s / 2; }
function clRing(th, cp) { const n = th.length; let s = 0; for (let i = 0; i < n; i++) { const a = th[i] * D2R, b = th[(i + 1) % n] * D2R + (i === n - 1 ? 2 * Math.PI : 0); s += 0.5 * (cp[i] * Math.sin(a) + cp[(i + 1) % n] * Math.sin(th[(i + 1) % n] * D2R)) * (b - a); } return -s / 2; }
/* Allen-Vincenti / Glauert blockage for a 2D cylinder: solid blockage (pi^2/12)(d/h)^2, wake blockage (d/4h) Cd */
function cylBlockage(d, h, cdu) { const sb = Math.PI * Math.PI / 12 * (d / h) ** 2, wb = d / (4 * h) * cdu; return { sb, wb, eps: sb + wb }; }

function cylinder(C, o) {
  const f = o.f, F = flow(C, f), d = TUNNEL.cyl.d, n = TUNNEL.cyl.taps, mano = o.mano || { beta: 30 };
  const Re = F.rho * F.V * d / F.mu, th = [], free = [];
  for (let i = 0; i < n; i++) { const t = i * 360 / n; th.push(t); free.push(cylCp(t, Re, o.rough)); }
  const cdFree = cdRing(th, free);
  /* what the tunnel measures: local speeds raised by blockage, referred to the upstream dynamic pressure */
  let cdu = cdFree, B; for (let k = 0; k < 6; k++) { B = cylBlockage(d, TUNNEL.H, cdu); cdu = cdRing(th, free.map(c => 1 - (1 - c) * (1 + B.eps) ** 2)); }
  const tun = free.map(c => 1 - (1 - c) * (1 + B.eps) ** 2);
  const key = 'cyl|' + (o.rough ? 'r' : 's') + '|' + f + '|' + mano.beta;
  const taps = th.map((t, i) => { const p = F.pinf + tun[i] * F.q, R = reading(C, mano, i + 1, p, key, Math.abs(t) > 75 && Math.abs(t) < 285 ? 1.5 : 0);
    return { n: i + 1, th: t, cpFree: free[i], cpTun: tun[i], zero: zeroReading(C, i + 1), l: R.read, ex: R.exact, off: R.off }; });
  const ref = refTubes(C, mano, F, key);
  return { kind: 'cyl', f, F, Re, d, mano, rough: !!o.rough, taps, ref, B, cdFree, cdTun: cdu };
}
/* reference tubes: 25 pitot total, 26 pitot static, 27 wall static, 28 settling chamber */
function refTubes(C, mano, F, key) { const r = (t, p) => { const R = reading(C, mano, t, p, key); return { n: t, zero: zeroReading(C, t), l: R.read, ex: R.exact, off: R.off }; };
  return { p0: r(25, F.p0), ps: r(26, F.pinf), wall: r(27, F.pwall), sc: r(28, F.psc) }; }


/* ---------- airfoils ---------- */
const AF = {};
function thinA0(m, p) { if (m === 0) return 0; let s = 0; const n = 2000; for (let k = 0; k < n; k++) { const t = (k + 0.5) / n * Math.PI, x = (1 - Math.cos(t)) / 2, dy = x < p ? 2 * m / (p * p) * (p - x) : 2 * m / ((1 - p) ** 2) * (p - x); s += dy * (Math.cos(t) - 1) * (Math.PI / n); } return -(1 / Math.PI) * s / D2R; }
function airfoilGeo(code) { if (!AF[code]) { const geo = VWT.naca4(code, 140); AF[code] = { geo, P: VWT.panelPrep(geo), a0: thinA0(geo.m, geo.p) }; } return AF[code]; }
const interpS = (S, x) => { if (x <= S[0][0]) return S[0][1]; for (let i = 1; i < S.length; i++) if (S[i][0] >= x) { const a = S[i - 1], b = S[i], t = (x - a[0]) / (b[0] - a[0] || 1); return a[1] + t * (b[1] - a[1]); } return S[S.length - 1][1]; };
/* surface ordinate of a NACA 4-digit section at chord station x (upper or lower) */
function ordinate(code, x, upper) { const m = +code[0] / 100, p = +code[1] / 10, t = +code.slice(2) / 100; const yt = 5 * t * (0.2969 * Math.sqrt(x) - 0.1260 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1036 * x ** 4);
  let yc = 0, dy = 0; if (m > 0) { if (x < p) { yc = m / (p * p) * (2 * p * x - x * x); dy = 2 * m / (p * p) * (p - x); } else { yc = m / ((1 - p) ** 2) * ((1 - 2 * p) + 2 * p * x - x * x); dy = 2 * m / ((1 - p) ** 2) * (p - x); } }
  const th = Math.atan(dy); return upper ? [x - yt * Math.sin(th), yc + yt * Math.cos(th)] : [x + yt * Math.sin(th), yc - yt * Math.cos(th)]; }
/* Viscous section characteristics. The boundary-layer model of the wind tunnel lab (Thwaites, Michel, Head,
   Squire-Young) with three settings for this lab, chosen against Ladson's and Gregory's NACA 0012 measurements:
   the viscous lift-curve slope follows McCroskey's correlation of all reliable NACA 0012 data,
   dCl/dalpha = 0.1025 + 0.00485 log10(Re/1e6) per degree (AGARD CP-429, 1988); the attached fraction of the chord is
   1 - (1 - x_sep); and turbulent separation is taken at H = 3.2. Below 8% separated chord the Squire-Young profile drag
   already contains the pressure drag, so the separated-flow pressure drag is phased in only beyond that. */
const VOPT = { m: 1.5, hs: 3.0 };
function visc(code, a, Re, trip) {
  const A = airfoilGeo(code), R = VWT.panelAt(A.P, a), o = { a0: A.a0 * D2R, trip: trip ? 0.05 : null, m: VOPT.m, hs: VOPT.hs };
  if (A.slope == null) A.slope = (VWT.panelAt(A.P, A.a0 + 2).cl - VWT.panelAt(A.P, A.a0 - 2).cl) / 4;
  let V = VWT.viscous(R, Re, o); const th = V.te[0].th + V.te[1].th, K = (0.1025 + 0.00485 * Math.log10(Re / 1e6)) / A.slope;
  if (th > 0) V = VWT.viscous(R, Re, Object.assign({}, o, { kd: Math.max(0, (1 - K) / (1.4 * th)) }));
  const cd = V.cdf + V.cdp * smooth((0.92 - V.f) / 0.25);
  return Object.assign({}, V, { cd, R });
}
/* Free-air section pressure distribution with viscous effects: the panel solution at a reduced angle (taking 0.3 of the lift
   lost to the boundary layer as an angle change when the flow is attached, rising to 0.7 as it separates), trailing-edge unloading to the boundary-layer lift, and a constant-pressure plateau
   behind the separation point on the suction side. Checked against Gregory & O'Reilly and Coles & Wadcock. */
const KAE = { k0: 0.3, k1: 0.4 };
function sectionCp(code, a, Re, trip) {
  const A = airfoilGeo(code), V = visc(code, a, Re, trip), R = V.R;
  const ae = Math.abs(R.cl) < 1e-9 ? a : a - (KAE.k0 + KAE.k1 * smooth((1 - V.f) / 0.2)) * (a - A.a0) * (1 - V.cl / R.cl), E = VWT.panelAt(A.P, ae), N = E.N, half = N / 2, up = [], lo = [];
  for (let i = 0; i < N; i++) (i < half ? lo : up).push([E.xm[i], E.Cp[i]]); lo.reverse();
  const xs = V.cl >= 0 ? V.sepU : V.sepL, S = V.cl >= 0 ? up : lo;
  if (xs != null && xs < 0.999) { let c = null; for (const q of S) if (q[0] >= xs) { if (c == null) c = q[1]; q[1] = c; } }
  let cn = 0; const n = 400; for (let i = 0; i < n; i++) { const x = (i + 0.5) / n; cn += (interpS(lo, x) - interpS(up, x)) / n; }
  const dl = (cn * Math.cos(ae * D2R) - V.cl / Math.cos(a * D2R) * Math.cos(ae * D2R)) / (2 / 3);
  for (const q of up) q[1] += dl * q[0] * q[0]; for (const q of lo) q[1] -= dl * q[0] * q[0];
  return { up, lo, V, R, ae, a0: A.a0, cl: V.cl, cd: V.cd, cm: R.cm * (V.cl / (R.cl || 1)) };
}
/* Allen-Vincenti 2D wall corrections for a model of chord c in a tunnel of height h (Pope & Rae, ch. 9) */
function afWall(c, h, t) { const sigma = Math.PI * Math.PI / 48 * (c / h) ** 2, Lam = 0.25 + 1.6 * t; return { sigma, sb: Lam * sigma }; }
function airfoilRun(C, o) {
  const code = o.code, f = o.f, F = flow(C, f), c = TUNNEL.af.c, mano = o.mano || { beta: 30 }, Re = F.rho * F.V * c / F.mu, t = +code.slice(2) / 100;
  const W = afWall(c, TUNNEL.H, t);
  /* the angle the air sees is the turntable angle plus the streamline-curvature increment; iterate on the lift */
  let af = o.alpha, S; for (let k = 0; k < 5; k++) { S = sectionCp(code, af, Re, o.trip); const eps = W.sb + c / (2 * TUNNEL.H) * S.cd, clu = S.cl / (1 - W.sigma - 2 * eps); af = o.alpha + W.sigma / (2 * Math.PI) / D2R * (clu + 4 * S.cm); }
  const eps = W.sb + c / (2 * TUNNEL.H) * S.cd, k2 = (1 + eps) ** 2, key = 'af|' + code + '|' + o.alpha + '|' + f + '|' + mano.beta + '|' + (o.trip ? 1 : 0);
  const taps = []; let n = 1;
  const add = (x, upper) => { const cpF = x === 0 ? (S.up[0][1] + S.lo[0][1]) / 2 : interpS(upper ? S.up : S.lo, x), cpT = 1 - (1 - cpF) * k2, p = F.pinf + cpT * F.q;
    const sep = upper && S.V.sepU != null && x > S.V.sepU; const R = reading(C, mano, n, p, key, sep ? 1.5 : 0); const xy = x === 0 ? [0, 0] : ordinate(code, x, upper);
    taps.push({ n, x, upper, xy, cpFree: cpF, cpTun: cpT, zero: zeroReading(C, n), l: R.read, ex: R.exact, off: R.off }); n++; };
  add(0, true); TUNNEL.chordTaps.forEach(x => add(x, true)); TUNNEL.chordTaps.slice(0, 11).forEach(x => add(x, false));
  const ref = refTubes(C, mano, F, key);
  return { kind: 'af', code, alpha: o.alpha, aFree: af, f, F, Re, c, mano, S, W, eps, taps, ref, clFree: S.cl, cdFree: S.cd };
}
/* normal-force and lift coefficients from the taps by the trapezium rule, as a student does it; trailing edge taken
   as the mean of the last upper and lower taps */
function clTaps(taps, cpOf, alpha) { const up = taps.filter(t => t.upper).map(t => [t.x, cpOf(t)]), lo = [[0, up[0][1]]].concat(taps.filter(t => !t.upper).map(t => [t.x, cpOf(t)]));
  const te = (up[up.length - 1][1] + lo[lo.length - 1][1]) / 2; up.push([1, te]); lo.push([1, te]);
  const I = S => { let s = 0; for (let i = 1; i < S.length; i++) s += 0.5 * (S[i][1] + S[i - 1][1]) * (S[i][0] - S[i - 1][0]); return s; };
  const cn = I(lo) - I(up); return { cn, cl: cn * Math.cos(alpha * D2R), up, lo }; }


/* ---------- experiment 1: calibration ---------- */
/* pitot-static probe at height y (m) in the test-section mid-plane, plus the wall and settling-chamber taps */
function calibRun(C, o) {
  const f = o.f, F = flow(C, f), mano = o.mano || { beta: 30 }, y = o.y == null ? TUNNEL.H / 2 : o.y, Vy = profile(C, f, y), qy = 0.5 * F.rho * Vy * Vy;
  const key = 'cal|' + f + '|' + mano.beta + '|' + Math.round(y * 1000);
  const r = (t, p) => { const R = reading(C, mano, t, p, key); return { n: t, zero: zeroReading(C, t), l: R.read, ex: R.exact, off: R.off }; };
  const p0 = F.p0, ps = p0 - qy;
  return { kind: 'cal', f, F, y, Vy, mano, ref: { p0: r(25, p0), ps: r(26, ps), wall: r(27, F.pwall), sc: r(28, F.psc) } };
}

/* ---------- what a student should get from their own readings (answer check and teacher's key) ---------- */
const dl = t => t.l - t.zero;
function solveCal(C, X) { const m = X.mano, dq = dl(X.ref.ps) - dl(X.ref.p0), q = headPa(C, m, dq), V = Math.sqrt(2 * q / C.air.rho), dpc = headPa(C, m, dl(X.ref.wall) - dl(X.ref.sc));
  return { dq, q, V, dpc, k: dpc > 0 ? q / dpc : NaN, Re1: C.air.rho * V / C.air.mu }; }
function solveCyl(C, X) { const li = dl(X.ref.ps), den = li - dl(X.ref.p0), cp = X.taps.map(t => (li - dl(t)) / den), th = X.taps.map(t => t.th), q = headPa(C, X.mano, den), V = Math.sqrt(2 * q / C.air.rho);
  const cd = cdRing(th, cp), B = cylBlockage(X.d, TUNNEL.H, cd), cdc = cd / (1 + B.eps) ** 2;
  return { cp, th, q, V, Re: C.air.rho * V * X.d / C.air.mu, cd, cl: clRing(th, cp), eps: B.eps, cdc, cpb: cp[X.taps.length / 2], cpc: cp.map(c => 1 - (1 - c) / (1 + B.eps) ** 2) }; }
function solveAf(C, X) { const li = dl(X.ref.ps), den = li - dl(X.ref.p0), q = headPa(C, X.mano, den), V = Math.sqrt(2 * q / C.air.rho), cpOf = t => (li - dl(t)) / den;
  const I = clTaps(X.taps, cpOf, X.alpha); return { cp: X.taps.map(cpOf), q, V, Re: C.air.rho * V * X.c / C.air.mu, cn: I.cn, cl: I.cl, up: I.up, lo: I.lo }; }

/* ---------- export ---------- */
G.VAL = { REF, setRef, TUNNEL, conditions, air, water, speed, flow, profile, reading, zeroReading, headPa, h32, rng, gauss, norm,
  pchip, cylCp, cylFree, cylRough, cdRing, clRing, cylBlockage, cylinder, refTubes,
  calibRun, solveCal, solveCyl, solveAf, airfoilGeo, visc, VOPT, KAE, sectionCp, afWall, airfoilRun, clTaps, interpS, ordinate, thinA0 };
})(typeof window !== 'undefined' ? window : globalThis);

/* ======================================================================================================
   Experiments 5 to 7: force balance, wake survey and flat-plate boundary layer
   ====================================================================================================== */
(function (G) {
'use strict';
const V = G.VAL, T = V.TUNNEL, D2R = Math.PI / 180, g0 = 9.80665;
const smooth = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);
T.bal = { S: 0.15 * 0.6, cdA: 1.4e-4, W: 11.8, e: 0.006 };
T.rake = { n: 24 };
T.plate = { L: 0.7 };

/* ---------- 5: three-component balance on a 2D wing (wind axes, moment about the quarter chord) ---------- */
function bal(C) { if (!C.bal) { const r = V.rng(V.h32('bal|' + C.roll)); C.bal = { z: [0.4 * (r() - 0.5), 0.2 * (r() - 0.5), 0.02 * (r() - 0.5)], cdA: T.bal.cdA * (0.9 + 0.2 * r()) }; } return C.bal; }
function freeAirWing(code, alpha, Re, trip) {
  const c = T.af.c, t = +code.slice(2) / 100, W = V.afWall(c, T.H, t); let af = alpha, v, cm, eps;
  for (let k = 0; k < 6; k++) { v = V.visc(code, af, Re, trip); cm = v.R.cm * (v.cl / (v.R.cl || 1)); eps = W.sb + c / (2 * T.H) * v.cd; const clu = v.cl / (1 - W.sigma - 2 * eps), cmu = (cm - W.sigma * v.cl / 4) / (1 - 2 * eps); af = alpha + W.sigma / (2 * Math.PI) / D2R * (clu + 4 * cmu); }
  const clu = v.cl / (1 - W.sigma - 2 * eps), cdu = v.cd / (1 - 3 * W.sb - 2 * (eps - W.sb)), cmu = (cm - W.sigma * v.cl / 4) / (1 - 2 * eps);
  return { aFree: af, cl: v.cl, cd: v.cd, cm, clu, cdu, cmu, W, eps, v };
}
function balanceRun(C, o) {
  const code = o.code, F = V.flow(C, o.f), c = T.af.c, S = T.bal.S, mano = o.mano || { beta: 30 }, Re = F.rho * F.V * c / F.mu, B = bal(C);
  const A = o.tare ? null : freeAirWing(code, o.alpha, Re, o.trip), q = F.q, key = 'bal|' + code + '|' + o.alpha + '|' + o.f + '|' + (o.tare ? 't' : 'm');
  const unst = A && A.v.f < 0.9 ? 3 : 1, nz = (ch, v) => { const s = (0.008 + 0.004 * Math.abs(v)) * unst; return v + s * V.gauss(C.roll + '|' + key + '|' + ch); };
  const Dt = q * B.cdA, off = [B.z[0] - (o.tare ? 0 : T.bal.W), B.z[1], B.z[2] + (o.tare ? 0 : T.bal.W * T.bal.e * Math.cos(o.alpha * D2R))];
  const L = A ? A.clu * q * S : 0, D = (A ? A.cdu * q * S : 0) + Dt, M = A ? A.cmu * q * S * c : 0;
  const on = [nz('L', off[0] + L), nz('D', off[1] + D), nz('M', off[2] + M)].map((v, i) => +v.toFixed(i === 2 ? 3 : 2));
  const zz = off.map((v, i) => +(v + 0.004 * V.gauss(C.roll + '|z|' + key + '|' + i)).toFixed(i === 2 ? 3 : 2));
  const ref = V.refTubes(C, mano, F, key);
  return { kind: 'bal', code, alpha: o.alpha, tare: !!o.tare, f: o.f, F, Re, c, S, mano, A, on, off: zz, Dtare: +(Dt + 0.005 * V.gauss(C.roll + '|t|' + key)).toFixed(3), ref, true: { L, D, M, Dt } };
}
function solveBal(C, X) { const li = X.ref.ps.l - X.ref.ps.zero, l0 = X.ref.p0.l - X.ref.p0.zero, q = V.headPa(C, X.mano, li - l0), Vv = Math.sqrt(2 * q / C.air.rho);
  const L = X.on[0] - X.off[0], D = X.on[1] - X.off[1] - X.Dtare, M = X.on[2] - X.off[2], S = X.S, c = X.c;
  const cl = L / (q * S), cd = D / (q * S), cm = M / (q * S * c);
  let out = { q, V: Vv, Re: C.air.rho * Vv * c / C.air.mu, L, D, M, cl, cd, cm, ld: cl / cd };
  if (!X.tare && X.A) { const W = X.A.W, eps = W.sb + c / (2 * T.H) * cd; out = Object.assign(out, { eps, sigma: W.sigma, ac: X.alpha + W.sigma / (2 * Math.PI) / D2R * (cl + 4 * cm), clc: cl * (1 - W.sigma - 2 * eps), cdc: cd * (1 - 3 * W.sb - 2 * (eps - W.sb)), cmc: cm * (1 - 2 * eps) + W.sigma * cl / 4 }); }
  return out; }

/* ---------- 6: wake survey with a 24-probe total-pressure rake ---------- */
/* The wake is a Gaussian velocity defect whose half-width grows as sqrt(Cd L (x + x0)) and whose depth then follows from
   the momentum integral, so integrating a well-resolved rake returns the body's profile drag. The static pressure at the
   rake station has not fully recovered; Jones' method uses the wall static there. */
const LN2 = Math.log(2), I1 = Math.sqrt(Math.PI / LN2), I2 = Math.sqrt(Math.PI / (2 * LN2));
function wakeShape(cd, Lb, x, bluff) { let b = (bluff ? 0.33 : 0.27) * Math.sqrt(cd * Lb * (x + (bluff ? 2 : 0.35) * Lb));
  for (let k = 0; k < 40; k++) { const a2 = I2 * b, a1 = I1 * b, cc = cd * Lb / 2, disc = a1 * a1 - 4 * a2 * cc; if (disc >= 0) { const A = (a1 - Math.sqrt(disc)) / (2 * a2); return { b, A }; } b *= 1.06; }
  return { b, A: 0.9 }; }
function wakeRun(C, o) {
  const F = V.flow(C, o.f), cyl = o.body === 'cyl', Lb = cyl ? T.cyl.d : T.af.c, mano = o.mano || { beta: 20 }, Re = F.rho * F.V * Lb / F.mu, x = o.xd * Lb;
  let cd, yte = 0, cl = 0, sep = 1, sepU = null;
  if (cyl) { const th = []; for (let i = 0; i < 360; i += 2) th.push(i); cd = V.cdRing(th, th.map(t => V.cylCp(t, Re, false))) * 1.015; }
  else { const A = V.visc(o.code || '0012', o.alpha, Re, false); cd = A.cd; cl = A.cl; sep = A.f; sepU = A.sepU; yte = -0.75 * T.af.c * Math.sin(o.alpha * D2R); }
  const { b, A } = wakeShape(cd, Lb, x, cyl), yc = yte - 0.06 * cl * x, cps = -(cyl ? 0.06 : 0.012) * Math.min(1, Lb / Math.max(x, Lb));
  const dy = cyl ? 0.010 : 0.0025, n = T.rake.n, y0 = o.yc / 1000, key = 'wk|' + (cyl ? 'c' : o.alpha) + '|' + o.f + '|' + o.xd + '|' + o.yc + '|' + mano.beta;
  const probes = []; for (let i = 0; i < n; i++) { const y = y0 + (i - (n - 1) / 2) * dy, d = A * Math.exp(-LN2 * ((y - yc) / b) ** 2), u = 1 - d, p0 = F.pinf + F.q * u * u;   /* total-pressure loss only inside the wake; u is the far-wake (recovered) speed */
    const R = V.reading(C, mano, i + 1, p0, key, d > 0.05 ? (cyl ? 2 : 0.5) : 0); probes.push({ n: i + 1, y: +(y * 1000).toFixed(1), u, zero: V.zeroReading(C, i + 1), l: R.read, ex: R.exact, off: R.off }); }
  const ref = V.refTubes(C, mano, F, key); { const R = V.reading(C, mano, 27, F.pinf + cps * F.q, key); ref.wall = { n: 27, zero: V.zeroReading(C, 27), l: R.read, ex: R.exact, off: R.off }; }
  return { kind: 'wake', body: cyl ? 'cyl' : 'af', code: o.code || '0012', alpha: cyl ? 0 : o.alpha, f: o.f, F, Re, Lb, x, xd: o.xd, yc: o.yc, mano, probes, ref, cdTrue: cd, b, A, ycw: yc, cps, sep, sepU };
}
function solveWake(C, X) { const li = X.ref.ps.l - X.ref.ps.zero, den = li - (X.ref.p0.l - X.ref.p0.zero), q = V.headPa(C, X.mano, den), Vv = Math.sqrt(2 * q / C.air.rho);
  const cpt = X.probes.map(p => (li - (p.l - p.zero)) / den), u = cpt.map(c => Math.sqrt(Math.max(0, c))), cps = (li - (X.ref.wall.l - X.ref.wall.zero)) / den;
  const ys = X.probes.map(p => p.y / 1000); let m = 0, j = 0;
  for (let i = 1; i < ys.length; i++) { const h = ys[i] - ys[i - 1], f = k => u[k] * (1 - u[k]), g = k => Math.sqrt(Math.max(0, cpt[k] - cps)) * (1 - Math.sqrt(Math.max(0, cpt[k]))); m += 0.5 * (f(i) + f(i - 1)) * h; j += 0.5 * (g(i) + g(i - 1)) * h; }
  const edge = Math.max(1 - u[0], 1 - u[u.length - 1]);
  return { q, V: Vv, Re: C.air.rho * Vv * X.Lb / C.air.mu, cpt, u, cps, cd: 2 * m / X.Lb, cdJ: 2 * j / X.Lb, umin: Math.min(...u), edge }; }

/* ---------- 7: flat-plate boundary layer ---------- */
/* Blasius solution by shooting (f''' + f f''/2 = 0, f''(0) = 0.332057), tabulated once */
const BLA = (() => { const h = 0.005, eta = [0], fp = [0], fv = [0]; let f = 0, f1 = 0, f2 = 0.332057336;
  const d = (y) => [y[1], y[2], -0.5 * y[0] * y[2]];
  for (let i = 1; i <= 2000; i++) { const y = [f, f1, f2], k1 = d(y), k2 = d(y.map((v, j) => v + h / 2 * k1[j])), k3 = d(y.map((v, j) => v + h / 2 * k2[j])), k4 = d(y.map((v, j) => v + h * k3[j]));
    f += h / 6 * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]); f1 += h / 6 * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]); f2 += h / 6 * (k1[2] + 2 * k2[2] + 2 * k3[2] + k4[2]); eta.push(i * h); fp.push(f1); fv.push(f); }
  return { eta, fp, h }; })();
const blasius = eta => { if (eta >= 10) return 1; const k = eta / BLA.h, i = Math.floor(k), t = k - i; return BLA.fp[i] * (1 - t) + BLA.fp[i + 1] * t; };
/* Spalding's law of the wall, solved for u+ at a given y+ (kappa 0.41, B 5.0), and Coles' wake */
function spalding(yp) { const k = 0.41, B = 5.0, E = Math.exp(-k * B); let up = Math.min(yp, 30); for (let i = 0; i < 60; i++) { const ku = k * up, f = up + E * (Math.exp(ku) - 1 - ku - ku * ku / 2 - ku ** 3 / 6) - yp, df = 1 + E * k * (Math.exp(ku) - 1 - ku - ku * ku / 2); const nu = up - f / df; if (Math.abs(nu - up) < 1e-10) { up = nu; break; } up = Math.max(0, nu); } return up; }
function turbProfile(Ret) { /* returns { cf, PI, dplus, u(eta) } for a zero-pressure-gradient layer at momentum-thickness Reynolds number Ret */
  const cf = 2 / Math.pow(1 / 0.384 * Math.log(Ret) + 4.127, 2), z = Math.max(0, Ret / 425 - 1), PI = 0.55 * (1 - Math.exp(-0.243 * Math.sqrt(z) - 0.298 * z)), Up = Math.sqrt(2 / cf);
  const up = (yp, eta) => spalding(yp) + 2 * PI / 0.41 * Math.sin(Math.PI * Math.min(eta, 1) / 2) ** 2;
  let lo = 50, hi = 1e6; for (let i = 0; i < 80; i++) { const m = Math.sqrt(lo * hi); if (up(m, 1) < Up) lo = m; else hi = m; }
  const dplus = Math.sqrt(lo * hi); return { cf, PI, dplus, Up, u: eta => eta >= 1 ? 1 : Math.min(1, up(eta * dplus, eta) / Up) }; }
function integ(prof, d) { let ds = 0, th = 0; const n = 400; for (let i = 0; i < n; i++) { const e = (i + 0.5) / n * 1.6, u = prof(e); ds += (1 - u) * 1.6 / n; th += u * (1 - u) * 1.6 / n; } return { ds: ds * d, th: th * d }; }
/* Abu-Ghannam and Shaw: transition momentum-thickness Reynolds number at free-stream turbulence Tu (per cent) */
const reThetaT = Tu => 163 + Math.exp(6.91 - Tu);
function blState(C, f, x, trip) {
  const F = V.flow(C, f), nu = F.nu, U = F.V, Rex = U * x / nu, Tu = C.Tu * 100;
  const rtt = reThetaT(Tu), xt = trip ? 0.02 : Math.pow(rtt / 0.664, 2) * nu / U, xe = xt * (trip ? 1 : 1.6);   /* transition starts at xt and is complete by about 1.6 xt */
  const lam = (() => { const th = 0.664 * x / Math.sqrt(Rex), d = 1.7208 * x / Math.sqrt(Rex); return { th, ds: d, H: d / th, d99: 4.91 * x / Math.sqrt(Rex), cf: 0.664 / Math.sqrt(Rex), u: y => blasius(y * Math.sqrt(U / (nu * x))) }; })();
  let gam = trip ? 1 : smooth((x - xt) / (xe - xt));
  let tur = null;
  if (gam > 0) { /* turbulent layer continuing the laminar momentum thickness at transition (equivalent origin) */
    const tht = trip ? 0.664 * xt / Math.sqrt(U * xt / nu) * 1.6 : 0.664 * xt / Math.sqrt(U * xt / nu);
    let x0 = xt; for (let k = 0; k < 60; k++) { const l = Math.max(1e-4, xt - x0), th = 0.036 * l * Math.pow(U * l / nu, -0.2); x0 += (th - tht) * 4; }
    const l = Math.max(1e-4, x - x0); let th = 0.036 * l * Math.pow(U * l / nu, -0.2), Ret = U * th / nu, P;
    for (let k = 0; k < 8; k++) { P = turbProfile(Math.max(320, Ret)); const d = P.dplus * nu / (U * Math.sqrt(P.cf / 2)), I = integ(P.u, d); Ret *= th / I.th; }
    P = turbProfile(Math.max(320, Ret)); const d = P.dplus * nu / (U * Math.sqrt(P.cf / 2)), I = integ(P.u, d);
    tur = { th: I.th, ds: I.ds, H: I.ds / I.th, d99: d * 0.9, cf: P.cf, d, P, u: y => P.u(y / d), Ret: U * I.th / nu };
  }
  const u = y => gam <= 0 ? lam.u(y) : gam >= 1 ? tur.u(y) : (1 - gam) * lam.u(y) + gam * tur.u(y);
  let ds = 0, th = 0; const ymax = 0.06, nn = 1200; for (let i = 0; i < nn; i++) { const y = (i + 0.5) / nn * ymax, uu = u(y); ds += (1 - uu) * ymax / nn; th += uu * (1 - uu) * ymax / nn; }
  let d99 = ymax; for (let i = 1; i <= 3000; i++) { const y = i / 3000 * ymax; if (u(y) >= 0.99) { d99 = y; break; } }
  return { F, x, Rex, xt, gam, lam, tur, u, ds, th, H: ds / th, d99, cf: gam >= 1 ? tur.cf : gam <= 0 ? lam.cf : (1 - gam) * lam.cf + gam * tur.cf, regime: gam <= 0 ? 'laminar' : gam >= 1 ? 'turbulent' : 'transitional' };
}
const BLY = [0.25, 0.35, 0.5, 0.7, 1, 1.3, 1.7, 2.2, 2.8, 3.5, 4.5, 6, 8, 10, 13, 17, 22, 28];
function blRun(C, o) {
  const st = blState(C, o.f, o.x / 1000, o.trip), F = st.F, mano = o.mano || { beta: 20 }, y = o.y / 1000, u = st.u(y), key = 'bl|' + o.f + '|' + o.x + '|' + (o.trip ? 1 : 0) + '|' + o.y + '|' + mano.beta;
  const P = V.reading(C, mano, 1, F.pinf + F.q * u * u, key, st.gam > 0 && st.gam < 1 ? 2 : 0), Sw = V.reading(C, mano, 2, F.pinf, key);
  const ref = V.refTubes(C, mano, F, key);
  return { kind: 'bl', f: o.f, x: o.x, y: o.y, trip: !!o.trip, F, mano, st, u, probe: { n: 1, zero: V.zeroReading(C, 1), l: P.read, ex: P.exact, off: P.off }, ws: { n: 2, zero: V.zeroReading(C, 2), l: Sw.read, ex: Sw.exact, off: Sw.off }, ref };
}
function solveBL(C, rows) { /* rows: blRun results at one station; u/U from probe total minus wall static, over the free-stream pitot */
  const pts = rows.map(X => { const ls = X.ws.l - X.ws.zero, l0 = X.ref.p0.l - X.ref.p0.zero, lp = X.probe.l - X.probe.zero, r = (ls - lp) / (ls - l0); return [X.y, Math.sqrt(Math.max(0, r))]; }).sort((a, b) => a[0] - b[0]);
  const P = [[0, 0]].concat(pts.map(p => [p[0], Math.min(1, p[1])])); let ds = 0, th = 0;   /* outside the layer u/U is taken as 1 */ for (let i = 1; i < P.length; i++) { const h = P[i][0] - P[i - 1][0], f = k => 1 - P[k][1], g = k => P[k][1] * (1 - P[k][1]); ds += 0.5 * (f(i) + f(i - 1)) * h; th += 0.5 * (g(i) + g(i - 1)) * h; }
  let d99 = null; for (let i = 1; i < P.length; i++) if (P[i][1] >= 0.99) { const a = P[i - 1], b = P[i]; d99 = a[0] + (0.99 - a[1]) / (b[1] - a[1] || 1) * (b[0] - a[0]); break; }
  return { pts, ds, th, H: th > 0 ? ds / th : NaN, d99 }; }

Object.assign(V, { balanceRun, solveBal, freeAirWing, wakeRun, solveWake, wakeShape, blasius, spalding, turbProfile, blState, blRun, solveBL, BLY, reThetaT });
})(typeof window !== 'undefined' ? window : globalThis);
