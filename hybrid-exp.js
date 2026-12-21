/* Hybrid rocket lab: the university experiment. Static firing of a GOX/HTPB lab motor on a thrust stand: thrust and
   chamber-pressure traces, grain mass and port diameter before and after, total impulse, specific impulse, c*, and the
   regression-rate law r = a G^n from several firings at different oxidizer flows. The motor is the lab's own internal-
   ballistics model (hybrid-core.js, c* from NASA CEA tables). Built on the lab kit (labkit.js). */
(function () {
'use strict';
const V = window.VLK, HY = window.VHybrid, { num, sig, read, lsq, trapz } = V, g0 = 9.80665;
const M = { L: 0.30, Do: 0.07, Dp: 0.020, Dt: 0.0075, eps: 4, rho: 930 };
const LIT = { a: 0.0304, n: 0.681 };   /* Zilliac & Karabeyoglu, AIAA 2006-4504: r (mm/s) = a G^n, G in kg/m² s */

function bench(roll) {
  const r = V.rng(V.h32('hyb|' + roll)), dev = s => 1 + s * (r() - 0.5) * 2;
  return { roll, a: LIT.a * dev(0.12), n: LIT.n + 0.05 * (r() - 0.5) * 2, eta: 0.88 + 0.06 * r(), Dp: M.Dp * dev(0.004), L: M.L * dev(0.003), lc: dev(0.008), pz: 0.04 * (r() - 0.5) * 2, mass0: 0, ign: 0.06 + 0.06 * r() };
}
const sim = (B, s) => HY.simulate({ pair: 'gox-htpb', a: B.a, n: B.n, mox: s.mox / 1000, oxMass: s.mox / 1000 * s.tb, flow: 'const', L: B.L, Do: M.Do, Dp: B.Dp, Dt: M.Dt, eps: M.eps, eta: B.eta, pa: 101325 });
function interp(T, Y, t) { if (t <= T[0]) return Y[0]; for (let i = 1; i < T.length; i++) if (t <= T[i]) return Y[i - 1] + (Y[i] - Y[i - 1]) * (t - T[i - 1]) / (T[i] - T[i - 1]); return Y[Y.length - 1]; }
/* the firing as the instruments see it: ignition rise, quasi-steady burn, tail-off after the valve closes */
function trace(B, S, tb, key) { const out = [];
  for (let t = 0; t <= tb + 0.75001; t += 0.25) { const t0 = Math.round(t * 100) / 100, on = t0 <= tb ? 1 - Math.exp(-t0 / B.ign) : Math.exp(-(t0 - tb) / 0.12);
    const tt = Math.min(t0, tb), F = interp(S.s.t, S.s.F, tt) * on, P = (interp(S.s.t, S.s.Pc, tt) - 101325) * on / 1e5;
    out.push({ t: t0, F: Math.max(0, read(F * B.lc, 0.6 + 0.004 * F, 0.1, key + '|F' + t0)), P: Math.max(0, read(P + B.pz, 0.04, 0.01, key + '|P' + t0)) }); }
  return out; }
function run(B, s) {
  const S = sim(B, s), key = B.roll + '|fire|' + s.mox + '|' + s.tb, tb = s.tb;
  const Df = 2 * S.s.R[S.s.R.length - 1], m0 = M.rho * B.L * Math.PI / 4 * (M.Do ** 2 - B.Dp ** 2) + 0.215;   /* grain with its phenolic liner */
  return { tr: trace(B, S, tb, key), tb, mox: read(s.mox, 0.004 * s.mox, 0.1, key + '|mox'), m1: read(m0 * 1000, 0.15, 0.1, key + '|m1'), m2: read((m0 - S.mfuel) * 1000, 0.15, 0.1, key + '|m2'),
    D1: read(B.Dp * 1000, 0.03, 0.01, key + '|D1'), D2: read(Df * 1000, 0.08, 0.01, key + '|D2'), S, set: s };
}
function solve(R) {
  const P = R.tr.map(q => [q.t, q.F]), I = trapz(P), tb = R.tb, mox = R.mox / 1000, dm = (R.m1 - R.m2) / 1000, mo = mox * tb, mp = mo + dm;
  const burn = R.tr.filter(q => q.t > 0.2 && q.t <= tb), Pc = burn.reduce((a, q) => a + q.P, 0) / burn.length + 1.01325, At = Math.PI * M.Dt ** 2 / 4;
  const rr = (R.D2 - R.D1) / (2 * tb), Dm = (R.D1 + R.D2) / 2 / 1000, G = mox / (Math.PI * Dm * Dm / 4);
  return { I, Favg: I / tb, dm, mo, mp, Isp: I / (mp * g0), rr, G, OF: mo / dm, Pc, cs: Pc * 1e5 * At * tb / mp, cls: HY.motorClass(I) };
}
function lawFit(all) { const pts = []; const seen = new Set(); all.forEach(o => { if (seen.has(o.s.mox + '|' + o.s.tb)) return; seen.add(o.s.mox + '|' + o.s.tb); pts.push([o.Q.G, o.Q.rr]); });
  const mx = new Set(all.map(o => o.s.mox)).size; if (mx < 3) return null; const f = lsq(pts.map(p => [Math.log(p[0]), Math.log(p[1])])); return { n: f.m, a: Math.exp(f.c), pts, r2: f.r2 }; }

function draw(g, W, H, X) {
  const { K, s, B, t, MOB, recording, rec } = X; K.bg(W, H);
  const firing = recording, S = X.L.S, Fnow = firing ? Math.min(1, rec / 0.15) : 0, cy = H * (MOB ? 0.38 : 0.45);
  const x0 = W * (MOB ? 0.22 : 0.2), x1 = W * (MOB ? 0.7 : 0.58), r = MOB ? 34 : 38;
  /* stand */ g.fillStyle = '#22405F'; g.fillRect(W * 0.05, cy + r + 30, W * (MOB ? 0.8 : 0.62), 16); g.fillRect(W * 0.07, cy - r - 10, 20, 2 * r + 56);
  /* load cell */ g.fillStyle = '#3B5470'; g.fillRect(W * 0.07 + 20, cy - 16, x0 - W * 0.07 - 26, 32); g.fillStyle = '#F5C46A'; g.fillRect((W * 0.07 + 20 + x0 - 6) / 2 - 8, cy - 20, 16, 40); K.text('Load cell', W * 0.07 + 18, cy - 26, { size: 12 });
  /* motor */ const cs = g.createLinearGradient(0, cy - r, 0, cy + r); cs.addColorStop(0, '#9FB6CC'); cs.addColorStop(0.5, '#E3ECF4'); cs.addColorStop(1, '#6E89A3'); g.fillStyle = cs; g.fillRect(x0, cy - r, x1 - x0, 2 * r);
  g.fillStyle = '#5F7790'; g.fillRect(x0 - 10, cy - r - 4, 14, 2 * r + 8); g.fillRect(x1 - 4, cy - r - 4, 14, 2 * r + 8);
  for (let i = 1; i < 4; i++) { g.fillStyle = 'rgba(30,50,70,.35)'; g.fillRect(x0 + (x1 - x0) * i / 4 - 2, cy - r, 4, 2 * r); }
  /* nozzle */ g.fillStyle = '#4E5F70'; g.beginPath(); g.moveTo(x1 + 10, cy - r * 0.7); g.lineTo(x1 + 34, cy - r * 0.22); g.lineTo(x1 + 70, cy - r * 0.55); g.lineTo(x1 + 70, cy + r * 0.55); g.lineTo(x1 + 34, cy + r * 0.22); g.lineTo(x1 + 10, cy + r * 0.7); g.closePath(); g.fill();
  /* plume */ if (firing && Fnow > 0) { const L = (MOB ? 220 : 300) * Fnow * (s.mox / 60) ** 0.5; for (let k = 0; k < 3; k++) { const pg = g.createLinearGradient(x1 + 70, 0, x1 + 70 + L, 0); pg.addColorStop(0, k ? 'rgba(255,170,70,.55)' : 'rgba(255,245,220,.95)'); pg.addColorStop(0.35, 'rgba(255,120,40,.45)'); pg.addColorStop(1, 'rgba(255,80,20,0)');
      g.fillStyle = pg; g.beginPath(); const w = r * (0.55 + 0.25 * k) * (1 + 0.06 * Math.sin(t * 40 + k)); g.moveTo(x1 + 70, cy - r * 0.5); g.quadraticCurveTo(x1 + 70 + L * 0.5, cy - w, x1 + 70 + L, cy); g.quadraticCurveTo(x1 + 70 + L * 0.5, cy + w, x1 + 70, cy + r * 0.5); g.fill(); }
    for (let i = 0; i < 6; i++) { g.fillStyle = 'rgba(255,255,230,.8)'; g.beginPath(); g.ellipse(x1 + 100 + i * 34, cy, 7, r * 0.32, 0, 0, 7); g.fill(); } }
  /* GOX feed */ g.strokeStyle = '#9FB6CC'; g.lineWidth = 4; g.beginPath(); g.moveTo(x0 - 4, cy - r - 4); g.lineTo(x0 - 4, cy - r - 60); g.lineTo(W * 0.03 + 40, cy - r - 60); g.stroke();
  g.fillStyle = '#2E6FB8'; g.fillRect(W * 0.03, cy - r - 150, 34, 120); g.beginPath(); g.arc(W * 0.03 + 17, cy - r - 150, 17, Math.PI, 0); g.fill(); K.text('GOX', W * 0.03 + 2, cy - r - 160 - 14, { size: 12 });
  g.fillStyle = firing ? '#7DE3C3' : '#C0392B'; g.beginPath(); g.arc(W * 0.03 + 60, cy - r - 60, 8, 0, 7); g.fill(); K.text(firing ? 'Valve open' : 'Valve shut', W * 0.03 + 72, cy - r - 64, { size: 12, c: firing ? '#7DE3C3' : '#9FB6CC' });
  K.text(`HTPB grain ${M.L * 1000} mm long, port ${M.Dp * 1000} mm · throat ${M.Dt * 1000} mm, ε = ${M.eps}`, x0, cy + r + 24, { size: 13, c: '#9FB6CC' });
  /* displays */ const tt = firing ? Math.min(s.tb, rec * s.tb / 2.4) : 0, F = firing ? interp(S.s.t, S.s.F, tt) * Fnow : 0, P = firing ? (interp(S.s.t, S.s.Pc, tt) - 101325) / 1e5 * Fnow : 0;
  const dx = MOB ? W * 0.06 : W * 0.78, dy = MOB ? H * 0.68 : H * 0.18, gap = MOB ? 0 : 82, hz = MOB ? 250 : 0;
  K.lcd(dx, dy, 200, num(F, 1) + ' N', 'Thrust'); K.lcd(dx + hz, dy + gap, 200, num(P, 2) + ' bar', 'Chamber (gauge)'); if (!MOB) K.lcd(dx, dy + 2 * gap, 200, num(tt, 2) + ' s', 'Firing time');
}

V.lab({
  key: 'hyb', title: 'Hybrid Rocket Lab', heading: 'University lab experiment',
  intro: 'Static firing of a GOX/HTPB lab motor on a thrust stand, the core experiment of a rocket propulsion laboratory. Fire it at several oxidizer flows, weigh and measure the grain, and find your fuel’s own regression-rate law.',
  bench, benchText: B => `<span>Grain <b>HTPB, ${M.L * 1000} × Ø${M.Do * 1000} mm, port ${M.Dp * 1000} mm</b></span><span>Throat <b>${M.Dt * 1000} mm</b></span><span>Expansion ratio <b>${M.eps}</b></span><span>Oxidizer <b>gaseous oxygen, sonic orifice</b></span>`,
  exps: {
    fire: { guide: { setup: 'Choose the oxygen flow and the burn time. You will fire at three or more oxygen flows to find the regression law.', take: 'Press Fire. The valve opens, the igniter lights the grain, and the thrust stand logs the firing.', graphs: 'After three firings at different flows, your own regression law appears as a straight line on the log graph.' }, sfx: s => ({ start: 'valve', seq: [[0.03, 'ignite']], loop: 'rocket', shape: u => [u < 0.05 ? u / 0.05 : u < 0.9 ? 1 - 0.12 * u : Math.max(0, (1 - u) / 0.1), 0.35 + 0.5 * s.mox / 60], fade: 0.25, end: 'valve' }),
      no: 1, short: 'Static firing and regression law', title: 'Static firing of a hybrid rocket motor and its regression-rate law',
      aim: 'To measure the thrust and chamber pressure of a hybrid motor in a static firing, to find its total impulse, specific impulse, characteristic velocity and mean oxidizer-to-fuel ratio, and from firings at several oxidizer flows to find the regression-rate law of the fuel.',
      apparatus: ['Lab hybrid motor: HTPB grain 300 mm long, 70 mm outer diameter, 20 mm port; graphite nozzle, 7.5 mm throat, area ratio 4', 'Gaseous oxygen feed with a calibrated sonic orifice and a timed solenoid valve', 'Thrust stand with a strain-gauge load cell (0.1 N) and a chamber pressure transducer (0.01 bar), logged every 0.25 s', 'Balance (0.1 g) and vernier caliper (0.01 mm) for the grain'],
      theory: ['Total impulse and mean thrust from the thrust trace:', { f: 'I = ∫F dt,   F̄ = I / t_b' }, 'Propellant used is the oxygen ṁ_ox t_b plus the fuel lost by the grain Δm. Then', { f: 'I_sp = I / [(ṁ_ox t_b + Δm) g₀],   O/F = ṁ_ox t_b / Δm,   c* = P̄_c A_t t_b / (ṁ_ox t_b + Δm)' }, 'The space-time averaged regression rate and oxidizer flux use the mean port diameter D̄ = (D₁ + D₂)/2:', { f: 'r̄ = (D₂ − D₁) / (2 t_b),   Ḡ_ox = ṁ_ox / (π D̄²/4)' }, 'Firings at several oxidizer flows give the regression law, a straight line on log axes:', { f: 'r = a G_ox^n,   ln r = ln a + n ln G_ox' }],
      procedure: ['Weigh the grain and measure its port diameter at both ends and the middle.', 'Fit the grain, set the oxygen supply pressure for the flow you want, and set the valve timer.', 'Clear the test cell. Start the data logger and fire.', 'After the motor has cooled, weigh the grain and measure the port again.', 'Repeat at three or more oxidizer flows.', 'Work out I, I_sp, c* and O/F for each firing, and fit ln r̄ against ln Ḡ_ox.'],
      viva: [['Why does the O/F ratio change during a hybrid firing?', 'The port grows, so the oxidizer flux and the regression rate fall while the burning area grows; with n below 1 the fuel flow does not stay in step with the oxidizer.'], ['Why is the mean port diameter used for the flux?', 'The flux changes through the burn as the port opens up; the mean diameter is the standard space-time average for a single firing.'], ['Why is the measured c* below the CEA value?', 'Incomplete mixing and combustion in the port, and heat loss to the walls and nozzle: the c* efficiency of lab motors is typically 85 to 95%.'], ['Why can a hybrid be throttled and shut down?', 'The fuel only burns with the oxidizer; closing the oxidizer valve stops the combustion.'], ['Why does paraffin burn faster than HTPB?', 'A thin liquid layer forms on paraffin and is torn off as droplets, so fuel leaves the surface much faster than by vaporisation alone.']],
      controls: [{ id: 'mox', type: 'seg', label: 'Oxygen flow', opts: [[20, '20 g/s'], [30, '30 g/s'], [40, '40 g/s'], [50, '50 g/s'], [60, '60 g/s']], def: 40 }, { id: 'tb', type: 'seg', label: 'Valve open', opts: [[3, '3 s'], [4, '4 s'], [5, '5 s'], [6, '6 s']], def: 5 }],
      button: 'Fire', taken: 'Firing logged. The grain is weighed and measured.', recordMs: 2600, hint: 'Choose the oxygen flow and burn time, then fire. Fire at three or more oxygen flows to find the regression law.', rigCaption: 'The motor on the thrust stand',
      live: (B, s) => { const S = sim(B, s); return { label: 'Expected', value: num(S.Favg, 0) + ' N', sub: `P_c ≈ ${num(S.PcMax / 1e5, 1)} bar`, state: 'Armed', S }; },
      run, solve, label: s => `${s.mox} g/s, ${s.tb} s`,
      table(R, Q, { f }) { return { head: ['t (s)', 'Thrust F (N)', 'Chamber pressure (bar gauge)'], rows: R.tr.map(q => [f(q.t, 2), f(q.F, 1), f(q.P, 2)]), hl: R.tr.findIndex(q => q.t === R.tb),
        caption: `Oxygen ${num(R.mox, 1)} g/s for ${R.tb} s (valve timer). Grain ${num(R.m1, 1)} g before, ${num(R.m2, 1)} g after; port ${num(R.D1, 2)} mm before, ${num(R.D2, 2)} mm after.` }; },
      results: (R, Q, { H, all }) => { const L = lawFit(all); return [['Total impulse', H(num(Q.I, 1) + ' N s'), `class ${H(Q.cls)} · mean thrust ${H(num(Q.Favg, 1))} N`], ['Specific impulse', H(num(Q.Isp, 1) + ' s'), `c* = ${H(num(Q.cs, 0))} m/s`], ['Regression rate', H(num(Q.rr, 3) + ' mm/s'), `at Ḡ_ox = ${H(num(Q.G, 1))} kg/m² s`], ['Regression law', L ? H(`r = ${num(L.a, 4)} G^${num(L.n, 3)}`) : 'fire at 3 flows', L ? 'r in mm/s, G in kg/m² s' : `${new Set(all.map(o => o.s.mox)).size} of 3 flows so far`]]; },
      asks(R, Q, { all }) { const out = [{ k: 'I', q: 'Total impulse', u: 'N s, trapezoidal rule on the thrust column', a: Q.I, rel: 0.01, hint: 'I = Σ (F_i + F_{i+1})/2 × 0.25 s over the whole trace.' },
        { k: 'Isp', q: 'Specific impulse', u: 's', a: Q.Isp, rel: 0.02, hint: 'I_sp = I / [(ṁ_ox t_b + Δm) × 9.81], with ṁ_ox in kg/s and Δm in kg.' },
        { k: 'r', q: 'Mean regression rate', u: 'mm/s', a: Q.rr, rel: 0.02, hint: 'r̄ = (D₂ − D₁) / (2 t_b).' },
        { k: 'G', q: 'Mean oxidizer flux', u: 'kg/m² s, with D̄ = (D₁ + D₂)/2', a: Q.G, rel: 0.02, hint: 'Ḡ = ṁ_ox / (π D̄²/4), D̄ in metres.' },
        { k: 'cs', q: 'Characteristic velocity c*', u: `m/s, P̄_c = mean gauge reading during the burn + 1.013 bar, A_t = π(7.5 mm)²/4`, a: Q.cs, rel: 0.03, hint: 'c* = P̄_c A_t t_b / (ṁ_ox t_b + Δm); average the pressure readings between 0.25 s and t_b.' }];
        const L = lawFit(all); if (L) out.push({ k: 'n', q: 'Regression-law exponent n', u: `from all your firings (${L.pts.length})`, a: L.n, abs: 0.03, hint: 'Fit a straight line to ln r̄ against ln Ḡ_ox: the slope is n.' }, { k: 'a', q: 'Regression-law coefficient a', u: 'r in mm/s, G in kg/m² s', a: L.a, rel: 0.12, hint: 'a = e^(intercept) of the same line.' });
        return out; },
      graphs(R, Q, { all }) { const L = lawFit(all), lit = [], fit = []; for (let G = 30; G <= 400; G *= 1.05) { lit.push([G, LIT.a * G ** LIT.n]); if (L) fit.push([G, L.a * G ** L.n]); }
        const g1 = R ? { h: `Thrust and chamber pressure · ${R.set.mox} g/s`, xl: 'Time t (s)', yl: 'Thrust F (N); pressure × 10 (bar)', x0: 1, y0: 1, legR: true, s: [{ k: 'line', c: COL().pub, w: 1.6, p: R.tr.map(q => [q.t, q.F]), lab: 'Thrust (N)' }, { k: 'pt', c: COL().pub, p: R.tr.map(q => [q.t, q.F]) }, { k: 'line', c: COL().you, w: 1.4, dash: [5, 4], p: R.tr.map(q => [q.t, q.P * 10]), lab: 'Chamber pressure × 10 (bar)' }], cap: 'Thrust falls slowly through the burn as the port opens and the oxidizer flux drops; it decays in a fraction of a second after the valve closes.' }
          : { h: 'Thrust and chamber pressure', xl: 't (s)', yl: 'F (N)', s: [], xr: [0, 6], yr: [0, 200] };
        return [g1, { h: 'Regression rate against oxidizer flux', xl: 'Mean oxidizer flux Ḡ_ox (kg/m² s)', yl: 'Regression rate r̄ (mm/s)', logx: true, logy: true, xr: [30, 400], yr: [0.2, 3], legB: true, legR: true, s: [{ k: 'line', c: COL().th, w: 1.4, dash: [5, 4], p: lit, lab: 'Published HTPB/GOX law (Zilliac & Karabeyoglu)' }, { k: 'line', c: COL().mdl, w: 1.5, p: fit, lab: L ? `Your fit: r = ${num(L.a, 4)} G^${num(L.n, 3)}` : '' }, { k: 'pt', c: COL().you, p: L ? L.pts : all.map(o => [o.Q.G, o.Q.rr]), lab: 'Your firings' }], cap: 'On log axes the law is a straight line of slope n. Your grain is your own batch of HTPB, so its law sits near the published one but not on it.' }]; },
      record: (R, Q, { all }) => { const L = lawFit(all); return { observations: L ? [{ caption: 'All firings', head: ['ṁ_ox (g/s)', 't_b (s)', 'Ḡ_ox (kg/m² s)', 'r̄ (mm/s)'], rows: all.map(o => [num(o.R.mox, 1), o.R.tb, num(o.Q.G, 1), num(o.Q.rr, 3)]) }] : [],
        calc: [`I = ∫F dt (trapezoidal, Δt = 0.25 s) = ${num(Q.I, 2)} N s; F̄ = ${num(Q.Favg, 2)} N.`, `Δm = ${num(R.m1, 1)} − ${num(R.m2, 1)} = ${num(Q.dm * 1000, 1)} g; m_ox = ${num(R.mox, 1)} × ${R.tb} = ${num(Q.mo * 1000, 1)} g; O/F = ${num(Q.OF, 2)}.`, `I_sp = ${num(Q.I, 2)}/(${num(Q.mp, 4)} × 9.81) = ${num(Q.Isp, 1)} s.`, `P̄_c = ${num(Q.Pc, 3)} bar; c* = P̄_c A_t t_b / m_p = ${num(Q.cs, 0)} m/s.`, `r̄ = (${num(R.D2, 2)} − ${num(R.D1, 2)})/(2 × ${R.tb}) = ${num(Q.rr, 4)} mm/s; Ḡ_ox = ${num(Q.G, 2)} kg/m² s.`].concat(L ? [`Least squares on ln r̄ against ln Ḡ_ox: n = ${num(L.n, 4)}, a = ${num(L.a, 5)} (R² = ${num(L.r2, 4)}).`] : []),
        result: [`Total impulse ${num(Q.I, 1)} N s (class ${Q.cls}), specific impulse ${num(Q.Isp, 1)} s, c* ${num(Q.cs, 0)} m/s, O/F ${num(Q.OF, 2)}.`].concat(L ? [`Regression law of this grain: r = ${num(L.a, 4)} G_ox^${num(L.n, 3)} (mm/s, kg/m² s), against the published a = 0.0304, n = 0.681.`] : []),
        conclusion: ['The motor’s O/F stays above the best value for HTPB/oxygen (about 2), so a longer or wider-port grain would raise its c*.', 'The regression rate grows with the oxidizer flux with an exponent below 1, as the boundary-layer combustion model predicts.'], errors: ['Load cell and pressure transducer calibration.', 'Uneven regression along the port: one diameter stands for the whole grain.', 'Residue and charring change the grain mass slightly.'] }; } }
  },
  checks() { const out = [], p = { pair: 'gox-htpb', mox: 0.04, oxMass: 0.2, flow: 'const', L: 0.3, Do: 0.07, Dp: 0.02, Dt: 0.0075, eps: 4, eta: 0.92, pa: 101325 }, S = HY.simulate(p);
    out.push(['Port radius after 5 s: integrator against the exact solution', num(HY.exactR(p, 5) * 1000, 4) + ' mm', num(S.s.R[S.s.R.length - 1] * 1000, 4) + ' mm', 'r = a G^n, constant oxidizer flow']);
    out.push(['c* of GOX/HTPB at O/F 2, 20 bar', '1798 m/s', num(HY.table('gox-htpb', 'cstar', 2, 20), 1) + ' m/s', 'NASA CEA (rocketcea), equilibrium']);
    const B = bench('CHECK'), all = [20, 40, 60].map(mox => { const s = { mox, tb: 5 }, R = run(B, s); return { s, R, Q: solve(R) }; }), L = lawFit(all);
    out.push(['Regression exponent recovered from three firings', num(B.n, 3), num(L.n, 3), 'mean-port method']);
    out.push(['Regression coefficient recovered from three firings', num(B.a, 4), num(L.a, 4), 'mean-port method']);
    const S2 = sim(B, { mox: 40, tb: 5 }), Q2 = all[1].Q; out.push(['Total impulse from the logged trace against the model', num(S2.It, 1) + ' N s', num(Q2.I, 1) + ' N s', 'ignition and tail-off included in the trace']);
    return out; },
  checkNote: 'The motor is the lab’s own internal-ballistics model with c* from NASA CEA; these checks confirm that the readings it produces give back the grain’s properties when worked up the way the lab manual asks.'
});
function COL() { return V.COL; }
V.labs[V.labs.length - 1].exps.fire.draw = draw;
})();
