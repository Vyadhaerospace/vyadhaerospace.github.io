/* Nozzle lab: the university experiment. Flow through a convergent-divergent nozzle: ten wall pressure tappings, the
   plenum and back pressures and the mass flow, for back pressures from almost the plenum pressure down to the
   atmosphere. Subsonic flow, choking, a normal shock standing in the divergent part, the shock at the exit, over- and
   under-expansion, all from quasi-one-dimensional gas dynamics, with the shock smeared over a few millimetres by the
   boundary layer as on a real nozzle. Built on the lab kit (labkit.js). */
(function () {
'use strict';
const V = window.VLK, { num, sig, read } = V;
const g = 1.4, R = 287.05, k = (g - 1) / g;
const NZ = { Dt: 5.0, Din: 14.0, xin: -20, Ldiv: 30, AR: 1.40 };          /* mm; exit area / throat area */
const TAPS = [-14, -7, 0, 4, 8, 12, 16, 20, 24, 28];
const P0S = [300, 450, 600];                                              /* plenum, kPa absolute */
const De = NZ.Dt * Math.sqrt(NZ.AR);
const D = x => x <= 0 ? NZ.Dt + (NZ.Din - NZ.Dt) * (1 - Math.cos(Math.PI * Math.min(1, x / NZ.xin))) / 2 : NZ.Dt + (De - NZ.Dt) * Math.min(1, x / NZ.Ldiv);
const Ar = x => (D(x) / NZ.Dt) ** 2;                                       /* A/At */
/* gas dynamics */
const AA = M => 1 / M * Math.pow(2 / (g + 1) * (1 + (g - 1) / 2 * M * M), (g + 1) / (2 * (g - 1)));
const pr = M => Math.pow(1 + (g - 1) / 2 * M * M, -g / (g - 1));
const Mof = (a, sup) => { let lo = sup ? 1 : 1e-6, hi = sup ? 20 : 1; for (let i = 0; i < 80; i++) { const m = (lo + hi) / 2, f = AA(m) - a; if (sup ? f > 0 : f < 0) hi = m; else lo = m; } return (lo + hi) / 2; };
const Mp = r => Math.sqrt(Math.max(0, 2 / (g - 1) * (Math.pow(1 / r, k) - 1)));
const shock = M1 => ({ M2: Math.sqrt((1 + (g - 1) / 2 * M1 * M1) / (g * M1 * M1 - (g - 1) / 2)), p21: 1 + 2 * g / (g + 1) * (M1 * M1 - 1),
  p0r: Math.pow((g + 1) * M1 * M1 / ((g - 1) * M1 * M1 + 2), g / (g - 1)) * Math.pow((g + 1) / (2 * g * M1 * M1 - (g - 1)), 1 / (g - 1)) });
const GAM = Math.sqrt(g / R) * Math.pow(2 / (g + 1), (g + 1) / (2 * (g - 1)));
const Msub = Mof(NZ.AR, false), Msup = Mof(NZ.AR, true);
const CRIT = { r1: pr(Msub), rd: pr(Msup), rx: pr(Msup) * shock(Msup).p21 };   /* first critical, design, shock at the exit */

/* the flow for a back-pressure ratio rb: regime, shock position, p/p0 at any x, and the sonic area ratio A-star/At (1 when choked) */
function flow(rb) {
  if (rb >= CRIT.r1) { const Me = Mp(rb), As = NZ.AR / AA(Me); return { reg: 'sub', As, xs: null, at: x => pr(Mof(Ar(x) / As, false)) }; }
  if (rb > CRIT.rx) { /* normal shock inside the divergent part: solve the subsonic exit, then the shock */
    const q = rb * NZ.AR; let lo = 1e-4, hi = 1; for (let i = 0; i < 80; i++) { const m = (lo + hi) / 2, f = 1 / m * Math.pow(2 / (g + 1), (g + 1) / (2 * (g - 1))) * Math.pow(1 + (g - 1) / 2 * m * m, -0.5); if (f > q) lo = m; else hi = m; }
    const Me = (lo + hi) / 2, p02 = rb / pr(Me); let a = 1, b = 20; for (let i = 0; i < 80; i++) { const m = (a + b) / 2; if (shock(m).p0r > p02) a = m; else b = m; }
    const M1 = (a + b) / 2, As1 = AA(M1); let xa = 0, xb = NZ.Ldiv; for (let i = 0; i < 60; i++) { const m = (xa + xb) / 2; if (Ar(m) < As1) xa = m; else xb = m; }
    const xs = (xa + xb) / 2, As2 = 1 / p02;
    return { reg: 'shock', As: 1, xs, M1, p02, at: x => x <= 0 ? pr(Mof(Ar(x), false)) : x < xs ? pr(Mof(Ar(x), true)) : p02 * pr(Mof(Ar(x) / As2, false)) }; }
  return { reg: rb > CRIT.rd * 1.0005 ? 'over' : rb < CRIT.rd * 0.9995 ? 'under' : 'design', As: 1, xs: null, at: x => x <= 0 ? pr(Mof(Ar(x), false)) : pr(Mof(Ar(x), true)) };
}
/* the wall reading: the shock is smeared over a few millimetres by its interaction with the boundary layer (a lambda foot) */
function wall(F, x, sm) { if (F.reg !== 'shock' || x <= 0) return F.at(x);
  const pA = pr(Mof(Ar(x), true)), pB = F.p02 * pr(Mof(Math.max(1.0001, Ar(x) * F.p02), false)), u = (x - F.xs) / sm, w = 0.5 * (1 + Math.tanh(1.4 * u));
  return Math.abs(u) > 4 ? F.at(x) : (1 - w) * pA + w * pB; }

function bench(roll) { const r = V.rng(V.h32('cdn|' + roll));
  return { roll, T: 20 + 14 * r(), pa: 98.6 + 2.6 * r(), Cd: 0.975 + 0.015 * r(), dt: NZ.Dt * (1 + 0.004 * (r() - 0.5)), sm: 1.2 + 1.0 * r(), off: TAPS.map(() => 0.25 * (r() - 0.5)) }; }
const pbOf = (B, s) => Math.max(B.pa + 0.4, s.r * s.p0);
function run(B, s) { const key = B.roll + '|cdn|' + s.p0 + '|' + s.r, pb = pbOf(B, s), rb = pb / s.p0, F = flow(rb), T0 = B.T + 273.15, At = Math.PI * (B.dt / 1000) ** 2 / 4;
  const m = B.Cd * s.p0 * 1000 * At * F.As * GAM / Math.sqrt(T0);
  return { p0: Math.round(read(s.p0, 0.4, 0.1, key + 'p0') * 10) / 10, pb: read(pb, 0.3, 0.1, key + 'pb'), T: B.T, pa: B.pa, r: s.r, reg: F.reg, xs: F.xs,
    taps: TAPS.map((x, i) => read(s.p0 * wall(F, x, B.sm) + B.off[i], 0.25, 0.1, key + 't' + i)), m: read(m * 1000, 0.04, 0.01, key + 'm') }; }
function solve(Rr) { const T0 = Rr.T + 273.15, At = Math.PI * (NZ.Dt / 1000) ** 2 / 4, mth = Rr.p0 * 1000 * At * GAM / Math.sqrt(T0) * 1000;
  const rat = Rr.taps.map(p => p / Rr.p0), M = rat.map(Mp); let js = -1, jmp = 0; for (let i = 3; i < TAPS.length; i++) { const d = rat[i] - rat[i - 1]; if (d > jmp && d > 0.06) { jmp = d; js = i; } }
  const choked = Rr.reg !== 'sub', ix = Math.max(3, js - 1), M1 = js > 0 ? Math.sqrt(((rat[js] / rat[ix] - 1) * (g + 1) / (2 * g)) + 1) : null;
  return { mth, Cd: Rr.m / mth, rat, M, js, M1, choked, rb: Rr.pb / Rr.p0, Me: M[TAPS.length - 1], Msup, Msub, rd: CRIT.rd, rx: CRIT.rx, r1: CRIT.r1 }; }

const REG = { sub: 'Subsonic throughout: the throat is not choked', shock: 'Choked, with a normal shock in the divergent part', over: 'Choked and supersonic to the exit; over-expanded, shocks outside', design: 'Design condition: shock-free supersonic exit', under: 'Choked and supersonic to the exit; under-expanded, expansion fans outside' };
const SHORT = { sub: 'Subsonic', shock: 'Shock in nozzle', over: 'Over-expanded', design: 'Design', under: 'Under-expanded' };
const COLS = ['#1F6FB8', '#B7791F', '#7B4FB8', '#2A9D8F', '#E76F51', '#C0392B', '#1E8E5A', '#8796A8', '#D4A017', '#4E6277'];

function draw(g2, W, H, X) {
  const { K, s, B, t, MOB, recording, rec } = X, gx = g2; K.bg(W, H);
  const pb = pbOf(B, s), F = flow(pb / s.p0), blow = recording ? Math.min(1, rec / 0.6) : 1;
  const x0 = W * (MOB ? 0.10 : 0.08), x1 = W * (MOB ? 0.90 : 0.62), cy = H * (MOB ? 0.30 : 0.42), sx = (x1 - x0) / (NZ.Ldiv - NZ.xin), r0 = sx * (MOB ? 1.0 : 1.1);
  const X2 = x => x0 + (x - NZ.xin) * sx, Rr = x => D(x) / 2 * r0;
  /* plenum and dump */ gx.fillStyle = '#3B5470'; gx.fillRect(x0 - 40, cy - Rr(NZ.xin) - 14, 40, 2 * Rr(NZ.xin) + 28); K.text('Plenum', x0 - 44, cy - Rr(NZ.xin) - 22, { size: 12 });
  /* flow field: colour by Mach number, painted in thin slices */
  for (let x = NZ.xin; x <= NZ.Ldiv; x += 0.5) { const r = F.at(x), M = Mp(r), c = K.heat(M, 0, 2.2), h = Rr(x); gx.fillStyle = c; gx.globalAlpha = 0.25 + 0.6 * blow; gx.fillRect(X2(x), cy - h, sx * 0.5 + 1, 2 * h); }
  gx.globalAlpha = 1;
  /* walls */ gx.strokeStyle = '#DCE6F0'; gx.lineWidth = 3; gx.beginPath(); for (let x = NZ.xin; x <= NZ.Ldiv; x += 0.5) gx.lineTo(X2(x), cy - Rr(x)); gx.stroke(); gx.beginPath(); for (let x = NZ.xin; x <= NZ.Ldiv; x += 0.5) gx.lineTo(X2(x), cy + Rr(x)); gx.stroke();
  /* the shock */ if (F.reg === 'shock') { const xs = X2(F.xs), h = Rr(F.xs); gx.strokeStyle = `rgba(255,255,255,${0.6 + 0.3 * Math.sin(t * 20)})`; gx.lineWidth = 3; gx.beginPath(); gx.moveTo(xs, cy - h); gx.lineTo(xs, cy + h); gx.stroke(); K.text('Normal shock', xs - 30, cy + h + 22, { size: 12, c: '#FFFFFF' }); }
  /* jet outside: diamonds when over- or under-expanded */ const xe = X2(NZ.Ldiv), he = Rr(NZ.Ldiv); if (F.reg !== 'sub') { gx.strokeStyle = 'rgba(200,225,255,.45)'; gx.lineWidth = 1.5; const n = 3, L = (MOB ? 0.0 : 0.018) * W;
    for (let i = 0; i < n; i++) { const a = xe + i * L, sq = F.reg === 'under' ? 1.25 : F.reg === 'over' ? 0.75 : 1; gx.beginPath(); gx.moveTo(a, cy - he); gx.lineTo(a + L / 2, cy - he * sq); gx.lineTo(a + L, cy - he); gx.moveTo(a, cy + he); gx.lineTo(a + L / 2, cy + he * sq); gx.lineTo(a + L, cy + he); if (F.reg !== 'design') { gx.moveTo(a, cy - he); gx.lineTo(a + L / 2, cy); gx.lineTo(a, cy + he); } gx.stroke(); } }
  /* taps */ TAPS.forEach((x, i) => { gx.fillStyle = '#F5C46A'; gx.fillRect(X2(x) - 2, cy - Rr(x) - 10, 4, 10); if (!MOB || i % 2 === 0) K.text(String(i + 1), X2(x) - 4, cy - Rr(x) - 14, { size: 11, c: '#F5C46A' }); });
  K.text('Throat', X2(0) - 18, cy + Rr(0) + 40, { size: 12 }); K.text('Exit', xe - 10, cy + he + 40, { size: 12 });
  /* pressure scanner bars */ const bx = MOB ? W * 0.08 : W * 0.68, by = MOB ? H * 0.56 : H * 0.12, bw = MOB ? W * 0.84 : W * 0.28, bh = MOB ? H * 0.30 : H * 0.72, n = TAPS.length + 2;
  gx.fillStyle = '#0A1B30'; gx.fillRect(bx, by, bw, bh); gx.strokeStyle = '#1E3A56'; gx.strokeRect(bx + 0.5, by + 0.5, bw - 1, bh - 1);
  const vals = [s.p0].concat(TAPS.map(x => s.p0 * wall(F, x, B.sm))).concat([pb]), labs = ['p₀'].concat(TAPS.map((_, i) => String(i + 1))).concat(['p_b']);
  vals.forEach((v, i) => { const w = bw / n, hh = (bh - 36) * v / 620 * (recording ? blow : 1), xx = bx + i * w + w * 0.18; gx.fillStyle = i === 0 ? '#7DE3C3' : i === n - 1 ? '#F5C46A' : '#7DB8F0'; gx.fillRect(xx, by + bh - 20 - hh, w * 0.64, hh); K.text(labs[i], xx, by + bh - 6, { size: 10, c: '#9FB6CC' }); });
  K.text('Pressure scanner (kPa abs)', bx, by - 8, { size: 13 });
  K.text(`${REG[F.reg]} · p_b/p₀ = ${num(pb / s.p0, 3)}${pb <= B.pa + 0.5 ? ' (valve open: atmosphere)' : ''}`, 14, H - 12, { size: 13, c: '#C9D8E6' });
}

V.lab({
  key: 'cdn', title: 'Nozzle Lab', heading: 'University lab experiment',
  intro: 'The convergent-divergent nozzle of a gas dynamics laboratory: wall pressures along the nozzle and the mass flow, from a back pressure near the plenum pressure down to the atmosphere. You will see the flow choke, a normal shock walk down the divergent part and leave the nozzle. Your roll number gives you your own nozzle and instruments.',
  bench, benchText: B => `<span>Nozzle <b>throat ${NZ.Dt} mm, exit/throat area ${NZ.AR}, 10 wall tappings</b></span><span>Air <b>${num(B.T, 1)} °C in the plenum, atmosphere ${num(B.pa, 2)} kPa</b></span><span>Scanner <b>0.1 kPa</b></span>`,
  exps: {
    cdn: { guide: { setup: 'Choose the plenum pressure, then set the back pressure with the valve slider. Watch the shock move as you lower it.', graphs: 'Take readings at six or more back pressures to see every flow regime on one graph.' },
      sfx: { start: 'valve', loop: 'wind', shape: u => [0.6 + 0.4 * u, 0.5 + 0.3 * u], end: 'beep', change: { p0: 'clunk' } },
      no: 1, short: 'Convergent-divergent nozzle', title: 'Pressure distribution and choking in a convergent-divergent nozzle',
      aim: 'To measure the wall pressure distribution along a convergent-divergent nozzle and the mass flow for a range of back pressures, to find the back pressure at which the nozzle chokes, to locate the normal shock in the divergent part and to compare every reading with one-dimensional isentropic and normal-shock theory.',
      apparatus: [`Convergent-divergent nozzle: throat ${NZ.Dt} mm, exit ${num(De, 2)} mm (A_e/A_t = ${NZ.AR}), divergent length ${NZ.Ldiv} mm`, 'Ten wall pressure tappings, two in the convergent part, one at the throat, seven in the divergent part', 'Plenum with a pressure regulator, a settling screen and a thermometer', 'Back-pressure valve on the exhaust', 'Pressure scanner, 0.1 kPa, absolute', 'Thermal mass flow meter (0.01 g/s)', 'Barometer'],
      theory: ['For steady isentropic flow of a perfect gas the area ratio sets the Mach number, and the Mach number sets the pressure:', { f: 'A/A* = (1/M) [ (2/(γ+1)) (1 + (γ−1)M²/2) ]^((γ+1)/(2(γ−1))),   p/p₀ = (1 + (γ−1)M²/2)^(−γ/(γ−1))' },
        'Every area ratio has two solutions, one subsonic and one supersonic. Once the throat is sonic the nozzle is choked and the mass flow no longer depends on the back pressure:', { f: 'ṁ* = C_d p₀ A_t √(γ/(R T₀)) (2/(γ+1))^((γ+1)/(2(γ−1))) = 0.0404 C_d p₀ A_t / √T₀' },
        'Between the first critical ratio and the ratio that puts a shock at the exit, a normal shock stands in the divergent part. Across it:', { f: 'p₂/p₁ = 1 + 2γ(M₁² − 1)/(γ+1)' },
        'The Mach number at a tapping follows from its pressure ratio, as long as the flow from the plenum to it is isentropic (upstream of any shock):', { f: 'M = √{ 2/(γ−1) [ (p₀/p)^((γ−1)/γ) − 1 ] }' }],
      procedure: ['Note the atmospheric pressure and the plenum temperature. Open the back-pressure valve fully and close the plenum regulator.', 'Set the plenum pressure with the regulator and close the back-pressure valve until the back pressure is just below the plenum pressure.', 'Read the plenum pressure, the ten wall pressures, the back pressure and the mass flow.', 'Open the valve in steps, reading everything at each step, until it is fully open and the nozzle exhausts to the atmosphere.', 'Repeat at a second plenum pressure.', 'Close the regulator before opening the plenum.'],
      viva: [['Why does the mass flow stop rising once the throat is sonic?', 'Pressure changes travel at the speed of sound; with sonic flow at the throat the lower back pressure cannot be felt upstream, so the flow through the throat is fixed by the plenum.'], ['What sets where the normal shock stands?', 'The back pressure: the shock sits where the stagnation pressure loss across it lets the subsonic flow behind it reach the exit at the back pressure.'], ['Why is the measured pressure rise across the shock spread over several tappings?', 'The shock interacts with the wall boundary layer and becomes a lambda shock spread over a few millimetres, unlike the ideal one-dimensional jump.'], ['What do over-expanded and under-expanded mean?', 'The supersonic exit pressure is below the back pressure (oblique shocks outside) or above it (expansion fans outside).'], ['Why is the discharge coefficient below 1?', 'The boundary layer at the throat and the curvature of the sonic line make the effective throat smaller than the geometric one.']],
      controls: [{ id: 'p0', type: 'seg', label: 'Plenum pressure (absolute)', opts: P0S.map(p => [p, p + ' kPa']), def: 450 },
        { id: 'r', type: 'range', label: 'Back pressure ÷ plenum pressure (valve)', min: 0.16, max: 0.98, step: 0.02, def: 0.9, fmt: (v, B) => num(v, 2) }],
      runKeys: ['p0', 'r'], button: 'Take readings', taken: 'Plenum, ten wall pressures, back pressure and mass flow read.', recordMs: 1600, rigCaption: 'The nozzle, its wall tappings and the pressure scanner',
      live: (B, s) => { const pb = pbOf(B, s), F = flow(pb / s.p0), w = []; if (pb <= B.pa + 0.5 && s.r * s.p0 < B.pa) w.push(`The valve is fully open: the back pressure cannot go below the atmosphere (${num(B.pa, 1)} kPa), so p_b/p₀ is ${num(pb / s.p0, 3)}.`);
        return { label: 'Regime', value: SHORT[F.reg], sub: F.reg === 'shock' ? `Shock at x = ${num(F.xs, 1)} mm, M₁ = ${num(F.M1, 2)}` : `p_b = ${num(pb, 1)} kPa`, state: F.reg === 'sub' ? '' : 'Choked', hot: F.reg !== 'sub', warn: w }; },
      run, solve, label: s => `${s.p0} kPa, p_b/p₀ ${num(s.r, 2)}`,
      table(Rr, Q, { c, f }) { return { head: ['Tapping', 'x (mm)', 'A/A_t', 'p (kPa abs)', 'p/p₀', 'M (isentropic)'],
        rows: TAPS.map((x, i) => [String(i + 1), f(x, 0), f(Ar(x), 3), f(Rr.taps[i], 1), c(Q.rat[i], 4), c(Q.js > 0 && i >= Q.js ? NaN : Q.M[i], 3)]).map(r => r.map(v => /NaN/.test(String(v)) ? 'after shock' : v)), hl: Q.js > 0 ? Q.js : 2,
        caption: `Plenum p₀ = ${num(Rr.p0, 1)} kPa at ${num(Rr.T, 1)} °C; back pressure p_b = ${num(Rr.pb, 1)} kPa (p_b/p₀ = ${num(Rr.pb / Rr.p0, 3)}); atmosphere ${num(Rr.pa, 2)} kPa. Mass flow ${num(Rr.m, 2)} g/s. γ = 1.4, R = 287.05 J/kg K. The Mach number from p/p₀ holds only upstream of a shock.` }; },
      results: (Rr, Q, { H }) => [['Flow regime', H(SHORT[Rr.reg]), REG[Rr.reg] + (Q.js > 0 ? `; pressure jump between tappings ${Q.js} and ${Q.js + 1}` : '')], ['Mass flow', H(num(Rr.m, 2) + ' g/s'), `choked theory ${H(num(Q.mth, 2) + ' g/s')}`], ['Discharge coefficient', H(num(Q.Cd, 3)), Q.choked ? 'choked: C_d of the throat' : 'not choked: below the choked value'],
        ['Critical back-pressure ratios', H(`${num(Q.r1, 3)}, ${num(Q.rx, 3)}, ${num(Q.rd, 3)}`), 'choking, shock at the exit, design'], Q.M1 ? ['Shock Mach number from the jump', H(num(Q.M1, 2)), 'smeared jump: a lower bound'] : ['Exit tapping Mach number', H(num(Q.Me, 3)), Q.choked ? `design M_e = ${num(Q.Msup, 3)}` : `subsonic, design branch ${num(Q.Msub, 3)}`]],
      asks: (Rr, Q) => [{ k: 'mth', q: 'Choked mass flow in theory', u: 'g/s', a: Q.mth, rel: 0.015, hint: `ṁ* = 0.0404 p₀ A_t/√T₀ with p₀ in Pa, A_t = π(${NZ.Dt / 1000})²/4 m², T₀ in kelvin.` },
        { k: 'cd', q: 'Discharge coefficient', u: '', a: Q.Cd, rel: 0.015, hint: 'C_d = measured mass flow / choked theory (below 1 only means a real throat if the flow is choked).' },
        { k: 'me', q: 'Design exit Mach number of this nozzle', u: '', a: Q.Msup, rel: 0.01, hint: `Solve A/A* = ${NZ.AR} on the supersonic branch (tables or iteration).` },
        { k: 'rx', q: 'Back-pressure ratio that puts the normal shock at the exit', u: 'p_b/p₀', a: Q.rx, rel: 0.02, hint: 'p_e/p₀ at the design Mach number, times p₂/p₁ for a normal shock at that Mach number.' }],
      graphs(Rr, Q, { all, B, s }) { const C = V.COL, xs = []; for (let x = NZ.xin + 4; x <= NZ.Ldiv; x += 0.5) xs.push(x);
        const th = [{ k: 'line', c: C.th, w: 1.2, dash: [6, 4], p: xs.map(x => [x, x <= 0 ? pr(Mof(Ar(x), false)) : pr(Mof(Ar(x), true))]), lab: 'Isentropic, supersonic branch' }, { k: 'line', c: C.th, w: 1.2, dash: [2, 3], p: xs.map(x => [x, pr(Mof(Ar(x), false))]), lab: 'Isentropic, choked subsonic' }];
        if (!Rr) return [{ h: 'Pressure along the nozzle', xl: 'x from the throat (mm)', yl: 'p/p₀', s: th, xr: [-16, 32], yr: [0, 1] }, { h: 'Mass flow against back pressure', xl: 'p_b/p₀', yl: 'ṁ (g/s)', s: [], xr: [0, 1], yr: [0, 30] }];
        const mine = all.filter(o => o.s.p0 === s.p0).sort((a, b) => b.s.r - a.s.r);
        const rs = []; for (let r = 0.16; r <= 1.0001; r += 0.005) rs.push(r); const T0 = B.T + 273.15, At = Math.PI * (NZ.Dt / 1000) ** 2 / 4;
        return [{ h: `Pressure along the nozzle · p₀ = ${s.p0} kPa`, xl: 'x from the throat (mm)', yl: 'Wall pressure p/p₀', x0: 1, y0: 0, legB: false, legR: true, yr: [0.1, 1.8], s: th.concat(mine.map((o, i) => ({ k: 'line', c: COLS[i % COLS.length], w: 1.6, p: TAPS.map((x, j) => [x, o.Q.rat[j]]), lab: `p_b/p₀ = ${num(o.Q.rb, 2)}` }))) },
          { h: 'Mass flow against back pressure', xl: 'Back pressure p_b/p₀', yl: 'Mass flow ṁ (g/s)', x0: 0, y0: 1, legB: true, legR: false, s: [{ k: 'line', c: C.mdl, w: 1.5, dash: [6, 4], p: rs.map(r => [r, B.Cd * s.p0 * 1000 * At * flow(r).As * GAM / Math.sqrt(T0) * 1000]), lab: 'Theory with your C_d' }, { k: 'pt', c: C.you, p: mine.map(o => [o.Q.rb, o.R.m]), lab: 'Your readings' }] }]; },
      record: (Rr, Q) => ({ calc: [`A_t = π(${NZ.Dt / 1000})²/4 = ${sig(Math.PI * (NZ.Dt / 1000) ** 2 / 4, 4)} m²; T₀ = ${num(Rr.T + 273.15, 2)} K.`, `ṁ* = 0.0404 × ${num(Rr.p0 * 1000, 0)} × ${sig(Math.PI * (NZ.Dt / 1000) ** 2 / 4, 4)} / √${num(Rr.T + 273.15, 2)} = ${num(Q.mth, 2)} g/s; C_d = ${num(Rr.m, 2)}/${num(Q.mth, 2)} = ${num(Q.Cd, 3)}.`,
          `Design: A/A* = ${NZ.AR} gives M_e = ${num(Q.Msup, 3)} (supersonic) or ${num(Q.Msub, 3)} (subsonic); p/p₀ = ${num(Q.rd, 4)} and ${num(Q.r1, 4)}.`, `Shock at the exit: p₂/p₁ = 1 + 2.8(${num(Q.Msup, 3)}² − 1)/2.4 = ${num(Q.rx / Q.rd, 3)}, so p_b/p₀ = ${num(Q.rx, 4)}.`,
          `This run: p_b/p₀ = ${num(Q.rb, 3)}. ${REG[Rr.reg]}.${Q.M1 ? ` The pressure ratio across the measured jump gives M₁ ≈ ${num(Q.M1, 2)}.` : ''}`],
        result: [`The nozzle chokes below p_b/p₀ = ${num(Q.r1, 3)}; a normal shock stands in the divergent part down to p_b/p₀ = ${num(Q.rx, 3)}; the design ratio is ${num(Q.rd, 3)}. Choked mass flow ${num(Rr.m, 2)} g/s, C_d = ${num(Q.Cd, 3)}.`],
        conclusion: ['Once choked, the mass flow and the pressures upstream of the shock no longer change with the back pressure.', 'The shock moves downstream as the back pressure falls and leaves the nozzle at the exit-shock ratio; the measured jump is spread over a few millimetres by the boundary layer.'] }) }
  },
  checks() { const B = bench('CHECK'), s = { p0: 450, r: 0.5 }, Rr = run(B, s), Q = solve(Rr), F = flow(0.75);
    return [['Design exit Mach number (A/A* = 1.4)', '1.7632 (gas tables)', num(Msup, 4), 'isentropic'], ['Choked mass flow recovered, C_d', num(B.Cd, 3), num(Q.Cd, 3), 'ṁ* formula'], ['First critical ratio, A/A* = 1.4 subsonic', '0.8591 (M = 0.4708)', num(CRIT.r1, 4), 'p/p₀'],
      ['Shock-at-exit ratio', '0.6370', num(CRIT.rx, 4), 'p_e/p₀ × p₂/p₁'], ['Exit pressure equals the back pressure, shock inside (p_b/p₀ = 0.75)', '0.7500', num(F.at(NZ.Ldiv), 4), 'subsonic exit']]; },
  checkNote: 'The nozzle on your bench has its own throat diameter, tapping offsets and boundary layer; the checks confirm the theory against gas tables and the readings against the nozzle that made them.'
});
V.labs[V.labs.length - 1].exps.cdn.draw = draw;
})();
