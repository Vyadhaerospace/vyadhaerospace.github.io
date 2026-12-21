/* Aircraft CAD lab: the university experiment. Weighing an aircraft on three platform scales, finding its empty weight and
   centre of gravity, and doing the weight-and-balance calculation for a loading, checked against the CG envelope.
   Built on the lab kit (labkit.js). */
(function () {
'use strict';
const V = window.VLK, { num, read } = V;
const AR = { nose: -0.67, main: 1.47, lemac: 0.89, mac: 1.49, mtow: 1110, tare: 3.0, fuelArm: 1.22, rho: 0.72 };
const ITEMS = { front: ['Front seats', 0.94], rear: ['Rear seats', 1.85], bag: ['Baggage', 2.41], fuel: ['Fuel', AR.fuelArm] };
const CASES = { solo: { name: 'Solo training', front: 75, rear: 0, bag: 0, fuelL: 100 }, two: { name: 'Two up, full fuel', front: 150, rear: 0, bag: 10, fuelL: 150 }, four: { name: 'Four up', front: 155, rear: 135, bag: 20, fuelL: 120 }, aft: { name: 'Aft heavy', front: 60, rear: 180, bag: 40, fuelL: 60 } };
const fwdLim = W => W <= 885 ? 0.89 : 0.89 + (W - 885) / (AR.mtow - 885) * (1.00 - 0.89), AFT = 1.20;
const pct = x => (x - AR.lemac) / AR.mac * 100;

function bench(roll) { const r = V.rng(V.h32('wb|' + roll)), dev = s => 1 + s * (r() - 0.5) * 2; return { roll, We: 760 * dev(0.035), xe: 0.97 + 0.03 * (r() - 0.5) * 2, lr: 0.5 + 0.04 * (r() - 0.5) * 2 }; }
function run(B, s) { const key = B.roll + '|wb', Rn = B.We * (AR.main - B.xe) / (AR.main - AR.nose), Rm = B.We - Rn;
  const sc = { n: read(Rn + AR.tare, 0.3, 0.5, key + '|n'), l: read(Rm * B.lr + AR.tare, 0.3, 0.5, key + '|l'), r: read(Rm * (1 - B.lr) + AR.tare, 0.3, 0.5, key + '|r') };
  const c = CASES[s.c]; return { sc, c: s.c, items: [['front', c.front], ['rear', c.rear], ['bag', c.bag], ['fuel', +(c.fuelL * AR.rho).toFixed(1)]] }; }
function solve(R) { const n = R.sc.n - AR.tare, l = R.sc.l - AR.tare, r = R.sc.r - AR.tare, We = n + l + r, Me = n * AR.nose + (l + r) * AR.main, xe = Me / We;
  let W = We, M = Me; const path = [[We, Me]]; const rows = R.items.map(([k, w]) => { const arm = ITEMS[k][1], m = w * arm; W += w; M += m; path.push([W, M]); return { k, w, arm, m }; });
  const x = M / W, wf = R.items.find(i => i[0] === 'fuel')[1], Wz = W - wf, xz = (M - wf * AR.fuelArm) / Wz; const ok = W <= AR.mtow && x >= fwdLim(W) - 1e-9 && x <= AFT && xz >= fwdLim(Wz) - 1e-9 && xz <= AFT;
  return { n, l, r, We, Me, xe, rows, W, M, x, Wz, xz, ok, path }; }

function draw(g, W, H, X) {
  const { K, s, B, t, MOB } = X; K.bg(W, H); const gy = H * 0.72, sc = (W * (MOB ? 0.8 : 0.6)) / 9, ox = W * (MOB ? 0.12 : 0.1) + 2.2 * sc, X0 = x => ox + x * sc;
  g.fillStyle = '#16304C'; g.fillRect(0, gy + 30, W, H - gy);
  /* aircraft side view on the scales, datum at the firewall */ const yb = gy - 0.95 * sc; g.save(); g.translate(X0(0), yb); const u = sc;
  g.fillStyle = '#E9EEF3'; g.beginPath(); g.moveTo(-1.25 * u, 0.05 * u); g.quadraticCurveTo(-1.2 * u, -0.45 * u, -0.6 * u, -0.5 * u); g.lineTo(0.6 * u, -0.55 * u); g.lineTo(5.4 * u, -0.25 * u); g.lineTo(6.6 * u, -0.2 * u); g.lineTo(6.6 * u, 0.05 * u); g.lineTo(5.2 * u, 0.12 * u); g.lineTo(0.4 * u, 0.35 * u); g.quadraticCurveTo(-1 * u, 0.35 * u, -1.25 * u, 0.05 * u); g.fill();
  g.fillStyle = '#9DB7CF'; g.beginPath(); g.moveTo(-0.5 * u, -0.48 * u); g.lineTo(0 * u, -0.95 * u); g.lineTo(1.5 * u, -0.95 * u); g.lineTo(1.7 * u, -0.55 * u); g.fill();
  g.fillStyle = '#D5DEE7'; g.fillRect(-0.1 * u, -1.05 * u, 1.75 * u, 0.13 * u); g.fillStyle = '#C8D3DE'; g.beginPath(); g.moveTo(5.2 * u, -0.25 * u); g.lineTo(6 * u, -1.3 * u); g.lineTo(6.55 * u, -1.3 * u); g.lineTo(6.6 * u, -0.2 * u); g.fill();
  g.fillStyle = '#5F7790'; g.fillRect(-1.3 * u, -0.25 * u, 0.06 * u, 0.6 * u);
  g.strokeStyle = '#9FB6CC'; g.lineWidth = 3; [[AR.nose, 0.3], [AR.main, 0.32]].forEach(([x, y0]) => { g.beginPath(); g.moveTo(x * u, y0 * u); g.lineTo(x * u, 0.82 * u); g.stroke(); g.fillStyle = '#1C2630'; g.beginPath(); g.arc(x * u, 0.82 * u, 0.13 * u, 0, 7); g.fill(); });
  g.restore();
  /* datum, MAC and CG marks */ g.strokeStyle = 'rgba(245,196,106,.8)'; g.setLineDash([4, 4]); g.lineWidth = 1.2; g.beginPath(); g.moveTo(X0(0), H * 0.1); g.lineTo(X0(0), gy + 30); g.stroke(); g.setLineDash([]); K.text('Datum (firewall)', X0(0) + 6, H * 0.12, { size: 12, c: '#F5C46A' });
  g.fillStyle = 'rgba(125,227,195,.35)'; g.fillRect(X0(AR.lemac), yb - 1.12 * sc, AR.mac * sc, 6); K.text('MAC', X0(AR.lemac) + 4, yb - 1.18 * sc, { size: 12, c: '#7DE3C3' });
  const cgx = X0(B.xe); g.fillStyle = '#F4F7FA'; g.beginPath(); g.arc(cgx, yb - 0.1 * sc, 9, 0, 7); g.fill(); g.fillStyle = '#1C2630'; g.beginPath(); g.moveTo(cgx, yb - 0.1 * sc); g.arc(cgx, yb - 0.1 * sc, 9, 0, Math.PI / 2); g.lineTo(cgx, yb - 0.1 * sc); g.arc(cgx, yb - 0.1 * sc, 9, Math.PI, Math.PI * 1.5); g.fill();
  /* scales */ const Rn = B.We * (AR.main - B.xe) / (AR.main - AR.nose), Rm = B.We - Rn;
  [[AR.nose, Rn + AR.tare, 'Nose scale'], [AR.main, Rm * B.lr + AR.tare, 'Left main scale'], [AR.main, Rm * (1 - B.lr) + AR.tare, 'Right main scale']].forEach(([x, v, lab], i) => { if (i < 2) { g.fillStyle = '#3B5470'; g.fillRect(X0(x) - 0.45 * sc, gy + 6, 0.9 * sc, 22); }
    const lw = MOB ? 210 : 170, lx = MOB ? 20 + i * 0 : W * 0.04 + i * (lw + 30), ly = MOB ? gy + 54 + i * 0 : gy + 58; if (!MOB || i === 0) K.lcd(MOB ? 20 : lx, ly, MOB ? W - 40 : lw, MOB ? `${num(Rn + AR.tare, 1)}  ${num(Rm * B.lr + AR.tare, 1)}  ${num(Rm * (1 - B.lr) + AR.tare, 1)}` : num(v, 1) + ' kg', MOB ? 'Nose, left main, right main (kg)' : lab, { h: 34 }); });
  K.text('Aircraft levelled on three platform scales · wheel chocks 3.0 kg each on the scales', 14, H - 12, { size: 12, c: '#7F9BB6' });
}

V.lab({
  key: 'wb', title: 'Aircraft CAD', heading: 'University lab experiment',
  intro: 'Weighing an aircraft and finding its centre of gravity, the weight-and-balance exercise of the aircraft structures and maintenance laboratories, followed by a loading calculation checked against the CG envelope. Your roll number gives you your own aircraft.',
  bench, benchText: () => `<span>Aircraft <b>four-seat light aircraft</b></span><span>Wheel arms <b>nose −0.67 m, mains +1.47 m</b></span><span>MAC <b>1.49 m from 0.89 m</b></span><span>MTOW <b>${AR.mtow} kg</b></span>`,
  exps: {
    wb: { sfx: { seq: [[0.1, 'clunk'], [0.45, 'beep'], [0.65, 'beep'], [0.85, 'beep']], end: 'done' },
      no: 1, short: 'Weighing and CG', title: 'Weighing an aircraft and its weight-and-balance calculation',
      aim: 'To weigh an aircraft on three platform scales, find its empty weight and centre of gravity, and calculate the take-off weight and centre of gravity for a loading, checking them against the flight manual’s envelope.',
      apparatus: ['Four-seat light aircraft, levelled with jacks and a spirit level on the levelling lugs', 'Three electronic platform scales (0.5 kg), one under each wheel', 'Wheel chocks (3.0 kg each, left on the scales)', 'Measuring tape and plumb bob for the wheel arms from the datum'],
      theory: ['Each scale reads the wheel reaction plus its chock. Net reactions R_i and their arms x_i from the datum give', { f: 'W_e = ΣR_i,   x_e = Σ(R_i x_i) / W_e' }, 'The CG as a percentage of the mean aerodynamic chord:', { f: '%MAC = (x − x_LEMAC) / c̄ × 100' }, 'For a loading, add the moment of each item:', { f: 'W = W_e + Σw_j,   x = (W_e x_e + Σ w_j x_j) / W' }, 'The take-off and zero-fuel points must both lie inside the CG envelope, and the take-off weight below the maximum.'],
      procedure: ['Drain the fuel to the unusable quantity and fill the oil; close all doors.', 'Roll the aircraft onto the scales, chock it and level it.', 'Read the three scales. Note the chock weights.', 'Work out the empty weight, its moment and the empty CG.', 'For the loading, list each item with its weight and arm from the flight manual and add up the moments.', 'Plot the take-off and zero-fuel points on the CG envelope.'],
      viva: [['Why must the aircraft be level when weighed?', 'If it is pitched, the arms of the wheels measured along the ground are not their arms along the aircraft’s axis, and the weight shifts between the scales.'], ['Why check the zero-fuel CG as well as the take-off CG?', 'Fuel is burnt in flight; if the fuel is ahead of or behind the CG, the CG moves as it burns, and it must stay inside the envelope all the way to landing.'], ['What happens if the CG is behind the aft limit?', 'The static margin shrinks or becomes negative: the aircraft becomes hard or impossible to control in pitch, and may not recover from a stall.'], ['And ahead of the forward limit?', 'The elevator may not have the power to raise the nose for take-off or to flare for landing.']],
      controls: [{ id: 'c', type: 'seg', label: 'Loading to check', opts: Object.entries(CASES).map(([k, v]) => [k, v.name]), def: 'four' }],
      button: 'Weigh the aircraft', taken: 'Scale readings recorded.', recordMs: 1000, rigCaption: 'The aircraft on the scales',
      live: (B, s) => ({ label: 'Loading', value: CASES[s.c].name, state: 'Levelled' }),
      run, solve, label: s => CASES[s.c].name,
      table(R, Q, { c, f }) { return { head: ['Item', 'Weight (kg)', 'Arm (m)', 'Moment (kg m)'], rows: [['Nose scale (gross)', f(R.sc.n, 1), '', ''], ['Left main scale (gross)', f(R.sc.l, 1), '', ''], ['Right main scale (gross)', f(R.sc.r, 1), '', ''], ['Empty aircraft (net)', c(Q.We, 1), c(Q.xe, 4), c(Q.Me, 1)]].concat(Q.rows.map(r => [ITEMS[r.k][0] + (r.k === 'fuel' ? ` (${CASES[R.c].fuelL} L)` : ''), f(r.w, 1), f(r.arm, 2), c(r.m, 1)])).concat([['Take-off', c(Q.W, 1), c(Q.x, 4), c(Q.M, 1)]]), hl: [3, 3 + Q.rows.length + 1],
        caption: `Chocks ${AR.tare} kg on each scale. Wheel arms from the firewall datum: nose ${AR.nose} m, mains ${AR.main} m. Fuel at ${AR.rho} kg/L.` }; },
      results: (R, Q, { H }) => [['Empty weight', H(num(Q.We, 1) + ' kg'), `CG at ${H(num(Q.xe, 3))} m, ${H(num(pct(Q.xe), 1))}% MAC`], ['Take-off weight', H(num(Q.W, 1) + ' kg'), `maximum ${AR.mtow} kg`], ['Take-off CG', H(num(Q.x, 3) + ' m'), `${H(num(pct(Q.x), 1))}% MAC; limits ${num(fwdLim(Q.W), 3)} to ${AFT} m`], ['Within the envelope', H(Q.ok ? 'Yes' : 'No'), `zero-fuel CG ${H(num(Q.xz, 3))} m`]],
      asks: (R, Q) => [{ k: 'We', q: 'Empty weight', u: 'kg', a: Q.We, abs: 0.6, hint: 'Sum of the three scale readings minus 3 × 3.0 kg of chocks.' }, { k: 'xe', q: 'Empty CG arm', u: 'm aft of the datum', a: Q.xe, abs: 0.004, hint: 'x_e = (R_n × (−0.67) + (R_l + R_r) × 1.47) / W_e with net reactions.' },
        { k: 'pm', q: 'Empty CG in % MAC', u: '%', a: pct(Q.xe), abs: 0.4, hint: '%MAC = (x_e − 0.89)/1.49 × 100.' }, { k: 'x', q: 'Take-off CG arm', u: 'm', a: Q.x, abs: 0.004, hint: 'Add each item’s weight × arm to the empty moment, then divide by the take-off weight.' }],
      graphs(R, Q, { all }) { const env = [[600, 0.89], [885, 0.89], [AR.mtow, 1.0], [AR.mtow, AFT], [600, AFT], [600, 0.89]].map(([w, x]) => [x, w]);
        const s1 = [{ k: 'line', c: COL().mdl, w: 1.6, p: env, lab: 'CG envelope' }, { k: 'line', c: COL().pub, w: 1, dash: [3, 3], p: [[0.85, AR.mtow], [1.25, AR.mtow]], lab: 'Maximum take-off weight' }];
        if (Q) { s1.push({ k: 'sq', c: COL().th, p: [[Q.xe, Q.We]], lab: 'Empty' }); all.forEach(o => { const q = o.Q; s1.push({ k: 'line', c: COL().you2, w: 1.2, dash: [4, 3], p: [[q.xz, q.Wz], [q.x, q.W]] }); }); s1.push({ k: 'pt', c: COL().you, p: all.map(o => [o.Q.x, o.Q.W]), lab: 'Take-off (your loadings)' }, { k: 'o', c: COL().you, p: all.map(o => [o.Q.xz, o.Q.Wz]), lab: 'Zero fuel' }); }
        const g2 = Q ? { h: 'Loading graph', xl: 'Weight (kg)', yl: 'Moment (kg m)', x0: 0, legB: true, legR: true, s: [{ k: 'line', c: COL().you, w: 1.6, p: Q.path, lab: 'Empty, then front, rear, baggage, fuel' }, { k: 'pt', c: COL().you, p: Q.path }, { k: 'line', c: COL().th, w: 1.2, dash: [5, 4], p: [[Q.We, Q.We * fwdLim(Q.We)], [AR.mtow, AR.mtow * fwdLim(AR.mtow)]], lab: 'Forward limit' }, { k: 'line', c: COL().pub, w: 1.2, dash: [5, 4], p: [[Q.We, Q.We * AFT], [AR.mtow, AR.mtow * AFT]], lab: 'Aft limit' }], cap: 'Each item adds weight and moment; items far aft (baggage, rear seats) turn the line steeply toward the aft limit.' } : { h: 'Loading graph', xl: 'Weight (kg)', yl: 'Moment (kg m)', s: [], xr: [700, 1150], yr: [700, 1400] };
        return [{ h: 'CG envelope', xl: 'CG arm aft of the datum (m)', yl: 'Weight (kg)', xr: [0.85, 1.25], yr: [600, 1160], legB: false, legR: true, s: s1, cap: 'Every loading is a line from its zero-fuel point to its take-off point; both ends, and the whole line, must stay inside the envelope.' }, g2]; },
      record: (R, Q) => ({ calc: [`Net reactions: nose ${num(Q.n, 1)} kg, left ${num(Q.l, 1)} kg, right ${num(Q.r, 1)} kg; W_e = ${num(Q.We, 1)} kg.`, `M_e = ${num(Q.n, 1)} × (−0.67) + ${num(Q.l + Q.r, 1)} × 1.47 = ${num(Q.Me, 2)} kg m; x_e = ${num(Q.xe, 4)} m = ${num(pct(Q.xe), 2)}% MAC.`, `Take-off: W = ${num(Q.W, 1)} kg, M = ${num(Q.M, 1)} kg m, x = ${num(Q.x, 4)} m (${num(pct(Q.x), 1)}% MAC). Zero fuel: W = ${num(Q.Wz, 1)} kg, x = ${num(Q.xz, 4)} m.`],
        result: [`Empty weight ${num(Q.We, 1)} kg with the CG at ${num(Q.xe, 3)} m (${num(pct(Q.xe), 1)}% MAC). ${CASES[R.c].name}: take-off weight ${num(Q.W, 1)} kg, CG ${num(Q.x, 3)} m: ${Q.ok ? 'inside' : 'outside'} the envelope.`],
        conclusion: [Q.ok ? 'The loading is within the weight and CG limits from take-off to zero fuel.' : 'The loading is outside the limits and must be changed before flight: move or remove load.'], errors: ['Scale resolution and calibration.', 'The aircraft not exactly level.', 'Unusable fuel and oil not at their stated quantities.'] }) }
  },
  checks() { const B = bench('CHECK'), R = run(B, { c: 'solo' }), Q = solve(R);
    return [['Empty CG recovered from the three scales', num(B.xe, 4) + ' m', num(Q.xe, 4) + ' m', 'moments about the datum'], ['Empty weight recovered', num(B.We, 1) + ' kg', num(Q.We, 1) + ' kg', 'sum of net reactions'], ['%MAC of the forward limit (0.89 m)', '0.0%', num(pct(0.89), 1) + '%', 'definition']]; },
  checkNote: 'The scale readings are made from the aircraft’s own empty weight and CG; these checks confirm the calculation gives them back.'
});
function COL() { return V.COL; }
V.labs[V.labs.length - 1].exps.wb.draw = draw;
})();
