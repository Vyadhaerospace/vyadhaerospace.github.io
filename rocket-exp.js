/* Model rocket lab: the university experiment. Static test of small solid rocket motors on a load cell: thrust curve,
   total impulse, average and peak thrust, impulse class, specific impulse from the propellant burnt, and the delay to the
   ejection charge. Built on the lab kit (labkit.js). */
(function () {
'use strict';
const V = window.VLK, { num, read, trapz } = V, g0 = 9.80665;
/* generic black-powder model rocket motors (NAR-style codes: letter = impulse class, number = average thrust, last = delay) */
const MOTORS = { A8: { name: 'A8-3', I: 2.2, Fav: 8, pk: 1.5, mp: 3.3, delay: 3, dt: 0.02 }, B6: { name: 'B6-4', I: 4.6, Fav: 6, pk: 2.1, mp: 6.3, delay: 4, dt: 0.05 }, C6: { name: 'C6-5', I: 9.2, Fav: 6, pk: 2.4, mp: 12.6, delay: 5, dt: 0.05 } };
const EJ = 1.4;   /* g: delay grain and ejection charge, given on the data sheet */
const LET = 'ABCDEFG', cls = I => I <= 1.25 ? '1/2A' : LET[Math.min(6, Math.ceil(Math.log2(I / 2.5)))];
function bench(roll) { const r = V.rng(V.h32('rkt|' + roll)), dev = s => 1 + s * (r() - 0.5) * 2; return { roll, fI: { A8: dev(0.06), B6: dev(0.06), C6: dev(0.06) }, fd: { A8: dev(0.1), B6: dev(0.1), C6: dev(0.1) }, fm: dev(0.03), lc: dev(0.008) }; }
/* thrust curve: a spike as the core ignites, then a long sustain, then tail-off; scaled to the motor's impulse */
function curve(M, I) { const tb = I / M.Fav, tp = Math.min(0.12, tb * 0.25), F = t => { if (t <= 0 || t >= tb) return 0; if (t < tp) return M.pk * (t / tp) ** 1.6; if (t < tp + 0.08 * tb + 0.04) { const u = (t - tp) / (0.08 * tb + 0.04); return M.pk - (M.pk - 0.62) * u; } const u2 = (t - tp - 0.08 * tb - 0.04) / (tb - tp - 0.08 * tb - 0.04); return 0.62 * (1 - 0.15 * u2) * (u2 > 0.88 ? (1 - u2) / 0.12 : 1); };
  let s = 0; const N = 2000; for (let i = 0; i < N; i++) s += F((i + 0.5) / N * tb) * tb / N; const k = I / s; return { tb, F: t => k * F(t) }; }
function run(B, s) { const M = MOTORS[s.m], I = M.I * B.fI[s.m], C = curve(M, I), key = B.roll + '|rk|' + s.m, rows = [];
  for (let t = 0; t <= C.tb + 3 * M.dt + 1e-9; t += M.dt) { const tt = Math.round(t * 1000) / 1000; rows.push({ t: tt, F: Math.max(0, read(C.F(tt) * B.lc, 0.04 + 0.006 * C.F(tt), 0.01, key + '|' + tt)) }); }
  const mp = M.mp * B.fm * I / M.I, m1 = read(15 + mp + EJ, 0.01, 0.01, key + '|m1'), m2 = read(15, 0.01, 0.01, key + '|m2');
  return { rows, m: s.m, m1, m2, ej: read(C.tb + M.delay * B.fd[s.m], 0.01, 0.01, key + '|ej'), tbTrue: C.tb }; }
function solve(R) { const P = R.rows.map(q => [q.t, q.F]), I = trapz(P), Fmax = Math.max(...P.map(p => p[1])), on = P.filter(p => p[1] >= 0.05 * Fmax), t0 = on[0][0], t1 = on[on.length - 1][0], tb = t1 - t0, mp = (R.m1 - R.m2 - EJ) / 1000;
  return { I, Fmax, tb, t0, t1, Fav: I / tb, cls: cls(I), mp, Isp: I / (mp * g0), delay: R.ej - t1 }; }

function draw(g, W, H, X) {
  const { K, s, B, t, MOB, recording, rec } = X; K.bg(W, H); const M = MOTORS[s.m], C = curve(M, M.I * B.fI[s.m]), tt = recording ? rec * C.tb / 1.6 : -1, F = tt >= 0 ? C.F(tt) : 0;
  const cx = W * (MOB ? 0.4 : 0.32), base = H * 0.84, ml = (MOB ? 150 : 170) * (s.m === 'C6' ? 1.0 : s.m === 'B6' ? 0.86 : 0.8), mw = MOB ? 34 : 30;
  g.fillStyle = '#3F444C'; g.fillRect(cx - 120, base, 240, 18); g.fillStyle = '#464B53'; g.fillRect(cx - 90, base - 60, 180, 60); g.fillStyle = '#F5C46A'; g.fillRect(cx - 30, base - 74, 60, 14); K.text('Load cell', cx + 40, base - 62, { size: 12 });
  /* motor nozzle up in its holder */ const top = base - 74 - ml; const mg = g.createLinearGradient(cx - mw / 2, 0, cx + mw / 2, 0); mg.addColorStop(0, '#8A5A2B'); mg.addColorStop(0.5, '#D8A86A'); mg.addColorStop(1, '#8A5A2B'); g.fillStyle = mg; g.fillRect(cx - mw / 2, top, mw, ml);
  g.fillStyle = '#5F7790'; g.fillRect(cx - mw / 2 - 10, base - 74 - 50, 10, 50); g.fillRect(cx + mw / 2, base - 74 - 50, 10, 50); g.fillStyle = '#6E5A44'; g.fillRect(cx - mw / 2, top - 8, mw, 8); K.text(M.name, cx - mw / 2 - 4, top + ml / 2, { size: 13, align: 'right', c: '#DCE8F3' });
  if (F > 0.05) { const L = 30 + 26 * F; for (let k = 0; k < 3; k++) { const pg = g.createLinearGradient(0, top - 8, 0, top - 8 - L); pg.addColorStop(0, k ? 'rgba(255,170,70,.6)' : 'rgba(255,245,210,.95)'); pg.addColorStop(1, 'rgba(255,90,20,0)'); g.fillStyle = pg; g.beginPath(); const w = mw * (0.4 + 0.25 * k) * (1 + 0.08 * Math.sin(t * 50 + k)); g.moveTo(cx - mw * 0.3, top - 8); g.quadraticCurveTo(cx - w, top - 8 - L * 0.5, cx, top - 8 - L); g.quadraticCurveTo(cx + w, top - 8 - L * 0.5, cx + mw * 0.3, top - 8); g.fill(); } }
  if (recording && tt > C.tb && tt < C.tb + 0.4) { g.fillStyle = 'rgba(230,230,230,.4)'; g.beginPath(); g.arc(cx, top - 30, 40 * (tt - C.tb) / 0.4 + 10, 0, 7); g.fill(); }
  const dx = MOB ? W * 0.62 : W * 0.6; K.lcd(dx, H * 0.18, 220, num(F, 2) + ' N', 'Thrust'); K.lcd(dx, H * 0.38, 220, num(Math.max(0, tt), 2) + ' s', 'Time from ignition'); K.lcd(dx, H * 0.58, 220, (recording ? '1000' : '0') + ' Hz', 'Data logger');
  K.text('Static test, nozzle up, behind a blast shield · electric igniter', 14, H - 12, { size: 13, c: '#7F9BB6' });
}

V.lab({
  key: 'rkt', title: 'Model Rocket Lab', heading: 'University lab experiment',
  intro: 'The static motor test of a rocketry or propulsion laboratory: fire small solid motors on a load cell, integrate the thrust curve and classify the motor. Your roll number gives you your own batch of motors.',
  bench, benchText: () => `<span>Motors <b>A8-3, B6-4, C6-5 (black powder)</b></span><span>Load cell <b>0.01 N, logged at 1 kHz</b></span><span>Balance <b>0.01 g</b></span>`,
  exps: {
    motor: { guide: { setup: 'Choose a motor. Fire all three to compare the classes.', take: 'Press Fire the motor. The load cell logs the thrust at 1 kHz; the ejection charge fires after the delay.' }, sfx: { start: 'ignite', loop: 'rocket', shape: u => [u < 0.05 ? u / 0.05 * 0.8 : u < 0.72 ? 0.7 : 0, 0.95], seq: [[0.9, 'pop']], fade: 0.15 },
      no: 1, short: 'Rocket motor static test', title: 'Static test of a solid rocket motor: thrust curve and impulse',
      aim: 'To record the thrust-time curve of small solid rocket motors, and to find their total impulse, average and peak thrust, impulse class, specific impulse and delay time.',
      apparatus: ['Static test stand with a load cell (0.01 N) and a data logger, motor mounted nozzle up behind a blast shield', 'Model rocket motors A8-3, B6-4 and C6-5', 'Electric launch controller and igniters', 'Balance (0.01 g) for the motor before and after firing'],
      theory: ['Total impulse is the area under the thrust curve, found from the logged points by the trapezoidal rule:', { f: 'I = ∫F dt ≈ Σ (F_i + F_{i+1}) Δt / 2' }, 'The burn time t_b is taken between the first and last points above 5% of the peak thrust, and', { f: 'F_avg = I / t_b' }, 'Motors are classed by total impulse: each letter doubles the range (A: 1.26 to 2.5 N s, B: up to 5, C: up to 10). The specific impulse uses the propellant burnt, the mass lost minus the delay and ejection charge:', { f: 'I_sp = I / (m_p g₀)' }, 'The delay is the time from the end of thrust to the ejection charge, which deploys the parachute in flight.'],
      procedure: ['Weigh the motor. Fit it nozzle up in the test stand and insert the igniter.', 'Clear the area, arm the controller, start the logger and fire.', 'Note the time of the ejection charge from the logger.', 'When the motor has cooled, weigh it again.', 'Repeat with the other motors.', 'Integrate each thrust curve, find the burn time, average thrust, class and specific impulse.'],
      viva: [['Why does a black-powder motor have a thrust spike at the start?', 'The propellant has a conical cavity at the nozzle end; at ignition this whole surface burns at once, then the burning area settles to the end face.'], ['What does the motor code C6-5 mean?', 'Class C (5 to 10 N s of total impulse), about 6 N average thrust, and a 5 s delay before the ejection charge.'], ['Why is the specific impulse of these motors so low?', 'Black powder releases little energy per kilogram and much of its mass leaves as solid particles that do no work in the nozzle.'], ['Why measure the delay?', 'If the ejection charge fires too early the rocket is still fast and the parachute can tear; too late and the rocket is already falling fast.']],
      controls: [{ id: 'm', type: 'seg', label: 'Motor', opts: Object.entries(MOTORS).map(([k, v]) => [k, v.name]), def: 'C6' }],
      button: 'Fire the motor', taken: 'Thrust curve logged; motor weighed after firing.', recordMs: 2200, rigCaption: 'The motor on the static test stand',
      live: (B, s) => ({ label: 'Motor', value: MOTORS[s.m].name, sub: `about ${num(MOTORS[s.m].I, 1)} N s`, state: 'Armed' }),
      run, solve, label: s => MOTORS[s.m].name,
      table(R, Q, { f }) { return { head: ['t (s)', 'Thrust F (N)'], rows: R.rows.map(q => [f(q.t, 3), f(q.F, 2)]), hl: R.rows.findIndex(q => q.F === Q.Fmax),
        caption: `Logged points every ${MOTORS[R.m].dt} s. Motor ${num(R.m1, 2)} g before firing, ${num(R.m2, 2)} g after. Ejection charge at t = ${num(R.ej, 2)} s. Delay grain and ejection charge ${EJ} g.` }; },
      results: (R, Q, { H }) => [['Total impulse', H(num(Q.I, 2) + ' N s'), `class ${H(Q.cls)}`], ['Average thrust', H(num(Q.Fav, 2) + ' N'), `burn time ${H(num(Q.tb, 2))} s`], ['Peak thrust', H(num(Q.Fmax, 2) + ' N'), ''], ['Specific impulse', H(num(Q.Isp, 0) + ' s'), `delay ${H(num(Q.delay, 2))} s, nominal ${MOTORS[R.m].delay} s`]],
      asks: (R, Q) => [{ k: 'I', q: 'Total impulse', u: 'N s, trapezoidal rule', a: Q.I, rel: 0.01, hint: `Add (F_i + F_{i+1}) × ${MOTORS[R.m].dt}/2 over all the points.` }, { k: 'Fav', q: 'Average thrust', u: 'N, over the burn time above 5% of peak', a: Q.Fav, rel: 0.03, hint: 'Burn time from the first to the last point above 5% of the peak thrust; F_avg = I / t_b.' },
        { k: 'Isp', q: 'Specific impulse', u: 's', a: Q.Isp, rel: 0.03, hint: `m_p = (mass before − mass after − ${EJ} g); I_sp = I / (m_p × 9.81) with m_p in kg.` }, { k: 'd', q: 'Measured delay', u: 's, burnout to ejection', a: Q.delay, abs: 0.06, hint: 'Ejection time minus the time of the last point above 5% of peak thrust.' }],
      graphs(R, Q, { all }) { if (!R) return [{ h: 'Thrust curve', xl: 't (s)', yl: 'F (N)', s: [], xr: [0, 2], yr: [0, 15] }, { h: 'Your motors', xl: 't (s)', yl: 'F (N)', s: [], xr: [0, 2], yr: [0, 15] }];
        const cols = { A8: COL().you, B6: COL().mdl, C6: COL().pub };
        return [{ h: `Thrust curve · ${MOTORS[R.m].name}`, xl: 'Time from ignition t (s)', yl: 'Thrust F (N)', x0: 1, y0: 1, legR: true, s: [{ k: 'line', c: COL().pub, w: 1.6, p: R.rows.map(q => [q.t, q.F]), lab: 'Load cell' }, { k: 'pt', c: COL().pub, p: R.rows.map(q => [q.t, q.F]) }, { k: 'line', c: COL().th, w: 1.2, dash: [5, 4], p: [[Q.t0, Q.Fav], [Q.t1, Q.Fav]], lab: `Average thrust ${num(Q.Fav, 2)} N` }], cap: 'The spike at ignition, a long flat sustain and a short tail-off: the classic shape of an end-burning black-powder motor.' },
          { h: 'Your motors compared', xl: 'Time from ignition t (s)', yl: 'Thrust F (N)', x0: 1, y0: 1, legR: true, s: all.map(o => ({ k: 'line', c: cols[o.s.m], w: 1.6, p: o.R.rows.map(q => [q.t, q.F]), lab: `${MOTORS[o.s.m].name}: ${num(o.Q.I, 2)} N s` })), cap: 'Each class up roughly doubles the impulse, mostly by burning longer at a similar thrust.' }]; },
      record: (R, Q) => ({ calc: [`I = Σ(F_i + F_{i+1})Δt/2 = ${num(Q.I, 3)} N s (class ${Q.cls}).`, `Burn time ${num(Q.t0, 3)} to ${num(Q.t1, 3)} s = ${num(Q.tb, 3)} s; F_avg = ${num(Q.Fav, 3)} N; peak ${num(Q.Fmax, 2)} N.`, `m_p = ${num(R.m1, 2)} − ${num(R.m2, 2)} − ${EJ} = ${num(Q.mp * 1000, 2)} g; I_sp = ${num(Q.Isp, 1)} s.`, `Delay = ${num(R.ej, 2)} − ${num(Q.t1, 3)} = ${num(Q.delay, 2)} s.`],
        result: [`${MOTORS[R.m].name}: total impulse ${num(Q.I, 2)} N s (class ${Q.cls}), average thrust ${num(Q.Fav, 2)} N, peak ${num(Q.Fmax, 2)} N, I_sp ${num(Q.Isp, 0)} s, delay ${num(Q.delay, 2)} s.`], conclusion: ['The measured impulse puts the motor in the class its code claims.', 'Black-powder motors give a specific impulse of only about 70 to 80 s.'], errors: ['The logging interval cuts the top off the ignition spike.', 'Load-cell resonance after the spike.', 'Choosing the burn-time threshold.'] }) }
  },
  checks() { const out = []; for (const k of Object.keys(MOTORS)) { const M = MOTORS[k], C = curve(M, M.I); let s = 0; const N = 4000; for (let i = 0; i < N; i++) s += C.F((i + 0.5) / N * C.tb) * C.tb / N; out.push([`${M.name}: impulse of the thrust curve`, num(M.I, 2) + ' N s', num(s, 3) + ' N s', 'curve scaled to the motor’s impulse']); }
    out.push(['Impulse class of 9.2 N s', 'C', cls(9.2), 'NFPA 1122 / NAR classes']); return out; },
  checkNote: 'The thrust curves are a generic black-powder shape scaled to each motor’s impulse; they are not the certified curves of any brand of motor.'
});
function COL() { return V.COL; }
V.labs[V.labs.length - 1].exps.motor.draw = draw;
})();
