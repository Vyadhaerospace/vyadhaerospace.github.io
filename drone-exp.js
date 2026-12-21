/* Drone design studio: the university experiment. Static test of a motor and propeller on a thrust stand: thrust, torque,
   speed, voltage and current across the throttle range, giving the thrust and power coefficients, figure of merit, motor
   efficiency and grams per watt. Built on the lab kit (labkit.js). */
(function () {
'use strict';
const V = window.VLK, { num, sig, read, lsq0 } = V, g0 = 9.80665, TAU = 2 * Math.PI;
const PROPS = { p8: { name: '8 × 4.5', D: 0.2032, CT: 0.115, CP: 0.048 }, p10: { name: '10 × 4.5', D: 0.254, CT: 0.112, CP: 0.045 }, p107: { name: '10 × 7', D: 0.254, CT: 0.13, CP: 0.075 }, p12: { name: '12 × 6', D: 0.3048, CT: 0.12, CP: 0.055 } };
const MOT = { KV: 920, Rm: 0.10, I0: 0.5 }, BATT = { '3': 12.4, '4': 16.6 };
const THR = [20, 30, 40, 50, 60, 70, 80, 90, 100];
function bench(roll) { const r = V.rng(V.h32('drone|' + roll)), dev = s => 1 + s * (r() - 0.5) * 2;
  return { roll, fT: dev(0.06), fP: dev(0.06), KV: MOT.KV * dev(0.03), Rm: MOT.Rm * dev(0.12), I0: MOT.I0 * dev(0.15), Rb: 0.02 * dev(0.3), T: 25 + 7 * r() }; }
const rhoOf = B => 101325 / (287.05 * (B.T + 273.15));
function point(B, s, d) { const p = PROPS[s.p], CT = p.CT * B.fT, CP = p.CP * B.fP, rho = rhoOf(B), Kt = 60 / (TAU * B.KV); let n = 50, I = 1, Vb = BATT[s.b];
  for (let it = 0; it < 80; it++) { const Q = CP * rho * n * n * p.D ** 5 / TAU; I = Q / Kt + B.I0; Vb = BATT[s.b] - d * I * B.Rb; const nn = B.KV / 60 * (d * Vb - I * B.Rm); n = 0.5 * n + 0.5 * Math.max(1, nn); }
  const T = CT * rho * n * n * p.D ** 4, Q = CP * rho * n * n * p.D ** 5 / TAU; return { n, T, Q, I: d * I, V: Vb, Im: I, rho }; }
function run(B, s) { const key = B.roll + '|thr|' + s.p + '|' + s.b;
  const all = THR.map(th => { const q = point(B, s, th / 100); return { th, g: Math.round(read(q.T / g0 * 1000, 1 + 0.004 * q.T / g0 * 1000, 1, key + '|g' + th)), Q: read(q.Q * 1000, 0.25, 0.1, key + '|q' + th), rpm: Math.round(read(q.n * 60, 15, 10, key + '|n' + th)), V: read(q.V, 0.01, 0.01, key + '|v' + th), I: read(q.I, 0.03, 0.01, key + '|i' + th) }; });
  const rows = all.filter(q => q.I <= 30.5); return { rows: rows.length >= 4 ? rows : all.slice(0, 4), cut: rows.length < all.length, p: s.p, b: s.b, rho: rhoOf(B), T: B.T }; }   /* the sweep stops at the ESC's 30 A limit */
function solve(R) { const p = PROPS[R.p], A = Math.PI * p.D ** 2 / 4, rho = R.rho;
  const pts = R.rows.map(q => { const T = q.g / 1000 * g0, n = q.rpm / 60, Pm = q.Q / 1000 * TAU * n, Pe = q.V * q.I; return { th: q.th, T, n, n2: n * n, CT: T / (rho * n * n * p.D ** 4), CP: TAU * q.Q / 1000 / (rho * n * n * p.D ** 5), Pm, Pe, FM: T ** 1.5 / (Pm * Math.sqrt(2 * rho * A)), gw: q.g / Pe, eta: Pm / Pe }; });
  const kT = lsq0(pts.map(q => [q.n2, q.T])), kQ = lsq0(pts.map(q => [q.n2, q.Pm / (TAU * q.n)])); const ix = th => { const i = pts.findIndex(q => q.th === th); return i >= 0 ? i : pts.length - 1; }; return { pts, CT: kT / (rho * p.D ** 4), CP: TAU * kQ / (rho * p.D ** 5), A, i70: ix(70), i50: ix(50) }; }

function draw(g, W, H, X) {
  const { K, s, B, t, MOB, recording, rec } = X; K.bg(W, H); const d = recording ? Math.min(1, 0.2 + rec / 2.4) : s.th / 100, q = point(B, s, d), p = PROPS[s.p];
  const bx = W * (MOB ? 0.12 : 0.1), gy = H * 0.86, cx = W * (MOB ? 0.42 : 0.33), cy = H * 0.42, R = (MOB ? 120 : 150) * p.D / 0.3048;
  g.fillStyle = '#22405F'; g.fillRect(bx, gy, W * (MOB ? 0.76 : 0.5), 16); g.fillStyle = '#3B5470'; g.fillRect(cx - 12, cy + 30, 24, gy - cy - 30);
  g.fillStyle = '#5F7790'; g.fillRect(cx - 70, cy + 18, 160, 14); g.fillStyle = '#F5C46A'; g.fillRect(cx + 70, cy + 32, 26, 40); K.text('Load cell', cx + 100, cy + 58, { size: 12 }); g.fillStyle = '#C0392B'; g.fillRect(cx - 40, cy + 32, 22, 22); K.text('Torque cell', cx - 120, cy + 58, { size: 12 });
  /* motor, pointing up */ const mg = g.createLinearGradient(cx - 24, 0, cx + 24, 0); mg.addColorStop(0, '#2B3440'); mg.addColorStop(0.5, '#8C99A8'); mg.addColorStop(1, '#2B3440'); g.fillStyle = mg; g.fillRect(cx - 24, cy - 20, 48, 38); g.fillStyle = '#C9D6E2'; g.fillRect(cx - 4, cy - 34, 8, 14);
  /* propeller disc, seen edge-on */ const sp = q.n * 60, ang = t * q.n * TAU; g.fillStyle = `rgba(200,215,230,${0.10 + 0.25 * Math.min(1, sp / 8000)})`; g.beginPath(); g.ellipse(cx, cy - 34, R, 9, 0, 0, 7); g.fill();
  g.strokeStyle = '#E6EDF3'; g.lineWidth = 5; g.beginPath(); const c = Math.cos(ang) * R; g.moveTo(cx - c, cy - 34); g.lineTo(cx + c, cy - 34); g.stroke();
  /* slipstream, down through the disc */ g.strokeStyle = 'rgba(125,184,240,.3)'; g.lineWidth = 1.5; for (let i = 0; i < 12; i++) { const xx = cx - R * 0.8 + i * R * 1.6 / 11, yy = cy - 40 - 120 + ((t * (40 + sp / 60) + i * 31) % 200); g.beginPath(); g.moveTo(xx, yy); g.lineTo(xx + (cx - xx) * 0.15, yy + 18); g.stroke(); }
  const dx = MOB ? W * 0.62 : W * 0.66, gap = MOB ? 70 : 76; K.lcd(dx, H * 0.12, 220, Math.round(q.T / g0 * 1000) + ' g', 'Thrust'); K.lcd(dx, H * 0.12 + gap, 220, Math.round(q.n * 60 / 10) * 10 + ' rpm', 'Optical tachometer'); K.lcd(dx, H * 0.12 + 2 * gap, 220, num(q.V, 2) + ' V', 'Voltage'); K.lcd(dx, H * 0.12 + 3 * gap, 220, num(q.I, 2) + ' A', 'Current');
  K.text(`${p.name} propeller · ${MOT.KV} KV motor · ${s.b}S battery · throttle ${Math.round(d * 100)}%`, 14, H - 12, { size: 13, c: '#7F9BB6' });
}

V.lab({
  key: 'drone', title: 'Drone Design Studio', heading: 'University lab experiment',
  intro: 'The propeller and motor test of a propulsion or UAV laboratory: the motor and propeller on a thrust stand, swept through the throttle range. Your roll number gives you your own propeller and motor.',
  bench, benchText: B => `<span>Motor <b>${MOT.KV} KV brushless, 30 A ESC</b></span><span>Air <b>${num(B.T, 1)} °C, ρ = ${num(rhoOf(B), 3)} kg/m³</b></span><span>Stand <b>load cell 1 g, torque 0.1 N mm</b></span>`,
  exps: {
    stand: { guide: { setup: 'Choose a propeller and battery. Drag the throttle slider to hear the motor and see the readings.', graphs: 'Test two or three propellers to compare their thrust per watt.' }, sfx: { loop: 'prop', shape: u => [0.25 + 0.75 * u, 0.15 + 0.85 * u], end: 'beep', preview: s => s.th > 0 ? ['prop', 0.25 + 0.75 * s.th / 100, 0.15 + 0.85 * s.th / 100] : null },
      no: 1, short: 'Propeller and motor thrust test', title: 'Static performance of a propeller and motor on a thrust stand',
      aim: 'To measure the static thrust, torque and speed of a propeller across the throttle range, and to find its thrust and power coefficients, its figure of merit, the motor efficiency and the thrust per watt of the whole drive.',
      apparatus: ['Thrust stand with a load cell (1 g) and a reaction torque cell (0.1 N mm)', 'Brushless motor (920 KV) with a 30 A ESC and a servo tester for the throttle', 'Propellers 8 × 4.5, 10 × 4.5, 10 × 7 and 12 × 6 (diameter × pitch, inches)', 'Optical tachometer, power meter (voltage and current), 3S and 4S lithium-polymer batteries'],
      theory: ['Static thrust and power of a propeller of diameter D at n revolutions per second:', { f: 'T = C_T ρ n² D⁴,   P = Q ω = C_P ρ n³ D⁵' }, 'So thrust against n² is a straight line of slope C_T ρ D⁴. Momentum theory gives the least power for a thrust T from a disc of area A:', { f: 'P_ideal = T^{3/2} / √(2ρA),   FM = P_ideal / P' }, 'The figure of merit FM compares the propeller with an ideal disc. The drive’s overall measure is grams of thrust per watt of electrical power, and the motor efficiency is', { f: 'η_m = Q ω / (V I)' }],
      procedure: ['Fit the propeller and the battery. Check the stand is clamped and the guard is in place.', 'Zero the load cell and the torque cell with the motor stopped.', 'Set the throttle to 20% and wait for the speed to settle; read thrust, torque, speed, voltage and current.', 'Raise the throttle in steps of 10% to full throttle.', 'Repeat with other propellers.', 'Work out C_T, C_P, FM, η_m and g/W at each point.'],
      viva: [['Why does thrust grow as the square of the speed?', 'Both the mass flow through the disc and the velocity given to it grow in proportion to the speed.'], ['Why is the figure of merit always below 1?', 'Real blades lose power to profile drag, tip vortices, swirl in the wake and a non-uniform inflow; the ideal disc has none of these.'], ['Why does grams per watt fall at high throttle?', 'Ideal power grows as T^1.5, so each extra gram costs more power; the motor and ESC also lose more to resistance at high current.'], ['Why does a higher-pitch propeller need more torque at the same speed?', 'Each blade section meets the air at a larger angle of attack, so it makes more lift and more drag; the drag is what the torque has to overcome.']],
      controls: [{ id: 'p', type: 'seg', label: 'Propeller', opts: Object.entries(PROPS).map(([k, v]) => [k, v.name]), def: 'p10' }, { id: 'b', type: 'seg', label: 'Battery', opts: [['3', '3S (12.4 V)'], ['4', '4S (16.6 V)']], def: '3' }, { id: 'th', type: 'range', label: 'Throttle (to watch)', min: 0, max: 100, step: 5, def: 50, live: true, fmt: v => v + '%' }],
      runKeys: ['p', 'b'], button: 'Run the throttle sweep', taken: 'Nine throttle points logged.', recordMs: 2400, rigCaption: 'The motor and propeller on the thrust stand',
      live: (B, s) => { const q = point(B, s, s.th / 100), w = []; if (q.I > 30) w.push(`At ${s.th}% throttle the current is ${num(q.I, 1)} A, above the ESC’s 30 A rating.`); return { label: 'Thrust', value: Math.round(q.T / g0 * 1000) + ' g', sub: `${num(q.I, 1)} A`, state: 'Spinning', hot: q.I > 30, warn: w }; },
      run, solve, label: s => `${PROPS[s.p].name}, ${s.b}S`,
      table(R, Q, { c, f }) { return { head: ['Throttle (%)', 'Thrust (g)', 'Torque (N mm)', 'Speed (rpm)', 'V (V)', 'I (A)', 'C_T', 'FM', 'g/W'], rows: R.rows.map((q, i) => [q.th, q.g, f(q.Q, 1), q.rpm, f(q.V, 2), f(q.I, 2), c(Q.pts[i].CT, 4), c(Q.pts[i].FM, 3), c(Q.pts[i].gw, 2)]), hl: Q.i70,
        caption: `${PROPS[R.p].name} propeller, D = ${num(PROPS[R.p].D, 4)} m, ${R.b}S battery. Air ${num(R.T, 1)} °C, ρ = ${num(R.rho, 3)} kg/m³.${R.cut ? ' The sweep stopped where the current would pass the ESC’s 30 A rating.' : ''}` }; },
      results: (R, Q, { H }) => { const best = Q.pts.reduce((a, b) => b.gw > a.gw ? b : a); return [['Thrust coefficient C_T', H(num(Q.CT, 4)), 'slope of T against n²'], ['Power coefficient C_P', H(num(Q.CP, 4)), 'from the torque'], [`Figure of merit at ${Q.pts[Q.i70].th}%`, H(num(Q.pts[Q.i70].FM, 3)), `motor efficiency ${H(num(Q.pts[Q.i70].eta * 100, 1))}%`], ['Best thrust per watt', H(num(best.gw, 2) + ' g/W'), `at ${best.th}% throttle`]]; },
      asks: (R, Q) => [{ k: 'CT', q: 'Thrust coefficient C_T', u: 'least-squares slope of T against n², through the origin', a: Q.CT, rel: 0.03, hint: 'Slope = Σ(T n²)/Σ(n⁴) with T in N and n in rev/s; C_T = slope / (ρ D⁴).' },
        { k: 'FM', q: `Figure of merit at ${Q.pts[Q.i70].th}% throttle`, u: '', a: Q.pts[Q.i70].FM, rel: 0.03, hint: 'FM = T^1.5 / (P √(2ρA)), P = Q × 2πn with Q in N m, A = πD²/4.' },
        { k: 'gw', q: `Thrust per watt at ${Q.pts[Q.i50].th}% throttle`, u: 'g/W, electrical power', a: Q.pts[Q.i50].gw, rel: 0.02, hint: 'g/W = thrust in grams / (V × I).' },
        { k: 'eta', q: `Motor efficiency at ${Q.pts[Q.i70].th}% throttle`, u: '%', a: Q.pts[Q.i70].eta * 100, rel: 0.03, hint: 'η = Q ω / (V I), ω = 2π × rpm/60.' }],
      graphs(R, Q, { all }) { if (!R) return [{ h: 'Thrust against n²', xl: 'n² (rev²/s²)', yl: 'T (N)', s: [], xr: [0, 40000], yr: [0, 12] }, { h: 'Thrust per watt', xl: 'Thrust (g)', yl: 'g/W', s: [], xr: [0, 1200], yr: [0, 15] }];
        const cols = [COL().you, COL().mdl, COL().amb, COL().pub, COL().vio, '#2A9D8F', '#E76F51', '#8796A8'], xm = Math.max(...Q.pts.map(q => q.n2));
        return [{ h: `Thrust against speed squared · ${PROPS[R.p].name}`, xl: 'n² (rev²/s²)', yl: 'Thrust T (N)', x0: 1, y0: 1, legB: true, legR: true, s: [{ k: 'line', c: COL().mdl, w: 1.5, dash: [6, 4], p: [[0, 0], [xm, Q.CT * R.rho * PROPS[R.p].D ** 4 * xm]], lab: `C_T = ${num(Q.CT, 4)}` }, { k: 'pt', c: COL().you, p: Q.pts.map(q => [q.n2, q.T]), lab: 'Your readings' }], cap: 'A straight line through the origin: the propeller’s static thrust coefficient hardly changes over this speed range.' },
          { h: 'Thrust per watt for your propellers', xl: 'Thrust (g)', yl: 'Grams per watt', x0: 1, y0: 1, legR: true, s: all.map((o, i) => ({ k: 'line', c: cols[i % cols.length], w: 1.6, p: o.Q.pts.map(q => [q.T / g0 * 1000, q.gw]), lab: `${PROPS[o.s.p].name}, ${o.s.b}S` })), cap: 'A bigger, slower propeller gives more grams per watt for the same thrust: the reason camera drones fly large props.' }]; },
      record: (R, Q) => ({ calc: [`ρ = ${num(R.rho, 4)} kg/m³; D = ${PROPS[R.p].D} m; A = ${num(Q.A, 5)} m².`, `Least squares T = k n²: C_T = k/(ρD⁴) = ${num(Q.CT, 4)}; from the torque, C_P = ${num(Q.CP, 4)}.`, `At ${Q.pts[Q.i70].th}%: T = ${num(Q.pts[Q.i70].T, 3)} N, P_shaft = ${num(Q.pts[Q.i70].Pm, 2)} W, FM = ${num(Q.pts[Q.i70].FM, 3)}, η_motor = ${num(Q.pts[Q.i70].eta * 100, 1)}%.`],
        result: [`${PROPS[R.p].name} on ${R.b}S: C_T = ${num(Q.CT, 4)}, C_P = ${num(Q.CP, 4)}, figure of merit ${num(Q.pts[Q.i70].FM, 2)} at ${Q.pts[Q.i70].th}% throttle, ${num(Q.pts[Q.i50].gw, 2)} g/W at ${Q.pts[Q.i50].th}%.`], conclusion: ['Static thrust is proportional to n², as propeller theory predicts.', 'The drive is most efficient in grams per watt at low throttle; hover should be planned at about half throttle.'], errors: ['Load-cell drift as the motor warms.', 'Air recirculating round the stand in a closed room.', 'Battery voltage sagging during the sweep.'] }) }
  },
  checks() { const B = bench('CHECK'), s = { p: 'p10', b: '3' }, R = run(B, s), Q = solve(R);
    return [['C_T recovered from the thrust readings', num(PROPS.p10.CT * B.fT, 4), num(Q.CT, 4), 'T = C_T ρ n² D⁴'], ['C_P recovered from the torque readings', num(PROPS.p10.CP * B.fP, 4), num(Q.CP, 4), 'P = C_P ρ n³ D⁵'], ['Figure of merit from the coefficients against the 70% reading', 'FM = C_T^{3/2}/(√(π/2) C_P)', num((PROPS.p10.CT * B.fT) ** 1.5 / (Math.sqrt(Math.PI / 2) * PROPS.p10.CP * B.fP), 3) + ' vs ' + num(Q.pts[Q.i70].FM, 3), 'momentum theory']]; },
  checkNote: 'Your bench’s propeller has its own coefficients; the checks confirm the thrust-stand readings give them back.'
});
function COL() { return V.COL; }
V.labs[V.labs.length - 1].exps.stand.draw = draw;
})();
