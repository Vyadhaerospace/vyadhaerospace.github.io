/* Vibration lab: the university experiments. Spring-mass system (static and dynamic stiffness, effective mass of the
   spring), damped free vibration (logarithmic decrement) and forced vibration by a rotating unbalance (resonance and the
   half-power bandwidth). Built on the shared lab kit (labkit.js). */
(function () {
'use strict';
const V = window.VLK, g0 = 9.81, TAU = 2 * Math.PI, { num, sig, read, lsq, lsq0 } = V;
const K_NOM = 800, MC = 0.5, MS = 0.24, MEX = 0.8, M0E = 2.0e-3, PAPER = 50;   /* nominal values given on the apparatus */
const DAMP = [['0', 'Removed'], ['1', 'Setting 1'], ['2', 'Setting 2'], ['3', 'Setting 3']];
const MASSES = [1, 1.5, 2, 2.5, 3, 3.5, 4];

function bench(roll) {
  const r = V.rng(V.h32('vib|' + roll)), dev = s => 1 + s * (r() - 0.5) * 2;
  const B = { roll, k: K_NOM * dev(0.045), mc: MC * dev(0.01), ms: MS * dev(0.03), mex: MEX * dev(0.01), slot: [], m0e: M0E * dev(0.03), v: PAPER * dev(0.004), z0: 40 + 30 * r(), X0: 20 * dev(0.05), react: 0.03 + 0.05 * r() };
  for (let i = 0; i < 8; i++) B.slot.push(0.5 * dev(0.004));
  /* damper: c in N s/m. Setting 0 is the rig's own friction and air drag */
  B.c = [0.55 * dev(0.3), 3.4 * dev(0.08), 7.5 * dev(0.08), 13.5 * dev(0.08)];
  return B;
}
const added = (B, m) => B.slot.slice(0, Math.round(m / 0.5)).reduce((a, b) => a + b, 0);   /* true mass of the slotted masses */
const meff = (B, m, ex) => B.mc + added(B, m) + B.ms / 3 + (ex ? B.mex : 0);
const nat = (B, m, d, ex) => { const M = meff(B, m, ex), wn = Math.sqrt(B.k / M), z = B.c[d] / (2 * Math.sqrt(B.k * M)); return { M, wn, z, wd: wn * Math.sqrt(1 - z * z) }; };

/* ---------- 1. spring-mass: static and dynamic stiffness ---------- */
function run1(B) {
  const st = [0, ...MASSES].map(m => ({ m, W: m * g0, sc: read(B.z0 + added(B, m) * g0 / B.k * 1000, 0.12, 0.5, B.roll + '|st|' + m) }));
  const osc = MASSES.map(m => { const n = nat(B, m, 0, false), T = TAU / n.wd; return { m, n: 50, t: read(50 * T, B.react, 0.01, B.roll + '|t50|' + m) }; });
  return { st, osc };
}
function solve1(R) {
  const z = R.st[0].sc, P = R.st.map(r => [r.sc - z, r.W]), k = lsq0(P) * 1000;   /* N/mm -> N/m */
  const T = R.osc.map(r => { const Tp = r.t / r.n; return { m: MC + r.m, T: Tp, T2: Tp * Tp }; }), f = lsq(T.map(q => [q.m, q.T2]));
  return { P, k, T, kd: 4 * Math.PI * Math.PI / f.m, me: f.c / f.m, fit: f };
}
/* ---------- 2. damped free vibration ---------- */
function run2(B, s) {
  const n = nat(B, s.m, +s.d, false), dl = n.z * n.wn * TAU / n.wd, X0 = B.X0, pk = [];
  for (let i = 0; i <= 12; i++) { const x = X0 * Math.exp(-dl * i); if (x < 0.8 && i > 3) break; pk.push({ n: i, x: Math.max(0, read(x, 0.12, 0.25, B.roll + '|pk|' + s.m + '|' + s.d + '|' + i)) }); }
  const N = pk.length - 1, Td = TAU / n.wd, D = read(N * Td * B.v, 0.25, 0.5, B.roll + '|chart|' + s.m + '|' + s.d);
  return { pk, N, D, n, m: s.m, d: +s.d };
}
function solve2(R) {
  const x0 = R.pk[0].x, P = R.pk.slice(1).map(p => [p.n, Math.log(x0 / p.x)]), dl = lsq0(P), z = dl / Math.sqrt(4 * Math.PI * Math.PI + dl * dl);
  const Td = R.D / (R.N * PAPER), fd = 1 / Td, fn = fd / Math.sqrt(1 - z * z), me = MC + R.m + MS / 3, c = 2 * z * TAU * fn * me;
  return { P, dl, z, Td, fd, fn, me, c };
}
/* ---------- 3. forced vibration: rotating unbalance ---------- */
const amp = (B, n, r) => B.m0e / n.M * r * r / Math.sqrt((1 - r * r) ** 2 + (2 * n.z * r) ** 2);
function run3(B, s) {
  const n = nat(B, s.m, +s.d, true), fn = n.wn / TAU * 60;   /* rpm */
  const rs = new Set([0.4, 0.55, 0.7, 0.8, 0.88, 0.94, 1.0, 1.06, 1.12, 1.2, 1.35, 1.6, 2.0]);
  [-2.5, -1.5, -1, -0.5, 0, 0.5, 1, 1.5, 2.5].forEach(k => rs.add(+(1 + k * Math.max(n.z, 0.012)).toFixed(4)));
  const rows = [...rs].sort((a, b) => a - b).map(r0 => { const rpm = read(r0 * fn, 0.003 * r0 * fn, 1, B.roll + '|rpm|' + s.m + '|' + s.d + '|' + r0), r = rpm / fn;
    return { rpm, pp: Math.max(0, read(2 * amp(B, n, r) * 1000, 0.15, 0.25, B.roll + '|pp|' + s.m + '|' + s.d + '|' + r0)) }; });
  return { rows, n, m: s.m, d: +s.d, fn };
}
function solve3(R) {
  const P = R.rows.map(r => [r.rpm, r.pp / 2]); let ip = 0; P.forEach((p, i) => { if (p[1] > P[ip][1]) ip = i; });
  const Xp = P[ip][1], fr = P[ip][0], h = Xp / Math.SQRT2; let f1 = NaN, f2 = NaN;
  for (let i = ip; i > 0; i--) if (P[i - 1][1] <= h && P[i][1] >= h) { f1 = P[i - 1][0] + (h - P[i - 1][1]) / (P[i][1] - P[i - 1][1]) * (P[i][0] - P[i - 1][0]); break; }
  for (let i = ip; i < P.length - 1; i++) if (P[i][1] >= h && P[i + 1][1] <= h) { f2 = P[i][0] + (P[i][1] - h) / (P[i][1] - P[i + 1][1]) * (P[i + 1][0] - P[i][0]); break; }
  const z = (f2 - f1) / (2 * fr), M = MC + R.m + MEX + MS / 3, X0 = M0E / M * 1000;
  const MF = Xp / X0, zp = MF > 1 ? Math.sqrt((1 - Math.sqrt(Math.max(0, 1 - 1 / (MF * MF)))) / 2) : NaN;
  return { P, Xp, fr, f1, f2, z, M, X0, MF, zp };
}

/* ---------- drawing the rig ---------- */
function rig(g, W, H, X, mode) {
  const { K, s, B, t, MOB } = X; K.bg(W, H);
  const m = mode === 1 ? (X.sel ? 2.5 : 2) : s.m, d = mode === 1 ? 0 : +s.d, ex = mode === 3, n = nat(B, m, d, ex);
  /* motion, mm */
  let x = 0, hist;
  if (mode === 3) { const r = (s.rpm / 60 * TAU) / n.wn, A = amp(B, n, r) * 1000, ph = Math.atan2(2 * n.z * r, 1 - r * r), w = s.rpm / 60 * TAU; hist = u => A * Math.sin(w * u - ph); }
  else { const P = 7, X0 = mode === 1 ? 10 : 20; hist = u => { const tau = ((u % P) + P) % P; if (tau < 0.8) return X0 * tau / 0.8; const q = tau - 0.8; return X0 * Math.exp(-n.z * n.wn * q) * (Math.cos(n.wd * q) + n.z * n.wn / n.wd * Math.sin(n.wd * q)); }; }
  x = hist(t);
  const sc = MOB ? 2.1 : 2.4, cx = W * (MOB ? 0.3 : 0.26), top = H * 0.1, y0 = H * 0.5;   /* carriage centre at rest */
  /* frame */
  g.fillStyle = '#3F444C'; g.fillRect(cx - 150, top - 18, 300, 18); g.fillRect(cx - 150, H * 0.9, 300, 16); g.fillStyle = '#34383E'; g.fillRect(cx - 140, top, 12, H * 0.9 - top); g.fillRect(cx + 128, top, 12, H * 0.9 - top);
  const cy = y0 + x * sc, ch = 34 + Math.round(m / 0.5) * 7;
  /* spring */
  const turns = 14, sy0 = top, sy1 = cy - ch / 2; g.strokeStyle = '#C9D6E2'; g.lineWidth = 3; g.beginPath(); g.moveTo(cx, sy0);
  for (let i = 0; i <= turns * 2; i++) { const yy = sy0 + 10 + (sy1 - sy0 - 20) * i / (turns * 2); g.lineTo(cx + (i % 2 ? 26 : -26) * (i === 0 || i === turns * 2 ? 0 : 1), yy); } g.lineTo(cx, sy1); g.stroke();
  /* carriage and slotted masses */
  g.fillStyle = '#5F7790'; g.fillRect(cx - 60, cy - ch / 2, 120, 10);
  for (let i = 0; i < Math.round(m / 0.5); i++) { g.fillStyle = i % 2 ? '#7F8C99' : '#95A3B1'; g.fillRect(cx - 52, cy - ch / 2 + 10 + i * 7, 104, 6); }
  g.fillStyle = '#5F7790'; g.fillRect(cx - 60, cy + ch / 2 - 24, 120, 24);
  if (ex) { const ang = t * s.rpm / 60 * TAU; g.fillStyle = '#464B53'; g.fillRect(cx - 44, cy - ch / 2 - 40, 88, 40); [-20, 20].forEach((dx, i) => { const a = i ? -ang : ang; g.strokeStyle = '#F5C46A'; g.lineWidth = 2; g.beginPath(); g.arc(cx + dx, cy - ch / 2 - 20, 13, 0, 7); g.stroke(); g.fillStyle = '#F5C46A'; g.beginPath(); g.arc(cx + dx + 9 * Math.cos(a), cy - ch / 2 - 20 + 9 * Math.sin(a), 4.5, 0, 7); g.fill(); }); }
  /* damper */
  if (d > 0) { const dy = H * 0.9; g.fillStyle = '#464B53'; g.fillRect(cx - 18, dy - 120, 36, 120); g.fillStyle = '#9FB6CC'; g.fillRect(cx - 4, cy + ch / 2, 8, dy - 120 - (cy + ch / 2) + 30); g.fillStyle = '#7DB8F0'; g.fillRect(cx - 15, dy - 96 + Math.min(40, Math.max(-40, x * sc)) * 0.3, 30, 6); }
  else { g.strokeStyle = 'rgba(159,182,204,.4)'; g.setLineDash([4, 5]); g.beginPath(); g.moveTo(cx, cy + ch / 2); g.lineTo(cx, H * 0.9); g.stroke(); g.setLineDash([]); }
  /* pen arm and chart */
  const px = W * (MOB ? 0.56 : 0.52), cw = W * (MOB ? 0.4 : 0.4), py = cy; g.strokeStyle = '#B9C7D6'; g.lineWidth = 3; g.beginPath(); g.moveTo(cx + 60, cy - ch / 2 + 6); g.lineTo(px + cw - 6, py); g.stroke();
  const ct = H * 0.16, cb = H * 0.84; g.fillStyle = '#F4F1E6'; g.fillRect(px, ct, cw, cb - ct);
  g.strokeStyle = 'rgba(192,57,43,.16)'; g.lineWidth = 1; for (let yy = y0 - 60 * sc; yy <= y0 + 60 * sc; yy += 5 * sc) { if (yy < ct || yy > cb) continue; g.beginPath(); g.moveTo(px, yy); g.lineTo(px + cw, yy); g.stroke(); }
  for (let xx = px + cw; xx > px; xx -= PAPER * 1.6) { g.beginPath(); g.moveTo(xx, ct); g.lineTo(xx, cb); g.stroke(); }
  g.save(); g.beginPath(); g.rect(px, ct, cw, cb - ct); g.clip(); g.strokeStyle = '#1F3F8F'; g.lineWidth = 1.6; g.beginPath();
  const span = cw / (PAPER * 1.6); for (let i = 0; i <= 400; i++) { const u = i / 400 * span, xx = px + cw - 6 - u * PAPER * 1.6, yy = y0 + hist(t - u) * sc; i ? g.lineTo(xx, yy) : g.moveTo(xx, yy); } g.stroke(); g.restore();
  g.fillStyle = '#C0392B'; g.beginPath(); g.arc(px + cw - 6, py, 4, 0, 7); g.fill();
  K.text(`Chart recorder, paper at ${PAPER} mm/s`, px, ct - 10, { size: 13 });
  if (mode === 1) { K.lcd(W - (MOB ? 250 : 230), H * 0.86 - 4, MOB ? 220 : 190, num(((t % 30) * 1), 2) + ' s', 'Stopwatch', { h: 36 }); }
  if (mode === 3) K.lcd(W - (MOB ? 250 : 230), H * 0.86 - 4, MOB ? 220 : 190, Math.round(s.rpm) + ' rpm', 'Tachometer', { h: 36 });
  K.text(mode === 3 ? 'Exciter: two counter-rotating unbalanced discs' : mode === 2 ? `Damper ${d ? 'setting ' + d : 'removed'}` : 'Pull down 10 mm and release', 14, H - 14, { size: 13, c: '#7F9BB6' });
}

const DAMPN = d => d === '0' || d === 0 ? 'no damper' : 'damper ' + d;
V.lab({
  key: 'vib', title: 'Vibration Lab', heading: 'University lab experiments',
  intro: 'The experiments of the B.Tech dynamics of machines and vibrations laboratory, on a spring-mass rig with slotted masses, an air dashpot, an unbalanced exciter and a chart recorder. Your roll number gives you your own spring and your own readings.',
  bench, benchText: B => `<span>Spring <b>rated ${K_NOM / 1000} N/mm</b></span><span>Carriage <b>${MC} kg</b></span><span>Spring mass <b>${MS} kg</b></span><span>Slotted masses <b>0.5 kg each</b></span>`,
  exps: {
    spring: { guide: { take: 'Press Run the tests: the slotted masses go on one at a time for the static test, then each load is timed over 50 oscillations.', graphs: 'W against δ gives the stiffness; T² against mass gives it again, and the intercept gives the effective mass of the spring.' }, sfx: { seq: [[0.04, 'clunk'], [0.14, 'clunk'], [0.24, 'clunk'], [0.34, 'clunk'], [0.44, 'clunk'], [0.58, 'latch'], [0.92, 'beep']] },
      no: 1, short: 'Spring-mass system', title: 'Natural frequency of a spring-mass system and the effective mass of the spring',
      aim: 'To find the stiffness of a helical spring by a static load test and from the period of free vibration, and to find the effective mass of the spring.',
      apparatus: ['Spring-mass rig: helical spring rated 0.8 N/mm, carriage of 0.5 kg, slotted masses of 0.5 kg', 'Scale and pointer reading to 0.5 mm', 'Stopwatch reading to 0.01 s', 'Weighing balance (spring mass 0.24 kg)'],
      theory: ['Hanging a load W on the spring stretches it by δ = W/k. From the slope of W against δ:', { f: 'k = ΔW / Δδ' }, 'Released, the mass m oscillates with a period that also depends on the moving part of the spring. For a uniform spring a third of its mass moves with the load:', { f: 'T = 2π √[(m + m_e)/k],   m_e ≈ m_s/3' }, 'So T² against m is a straight line:', { f: 'T² = (4π²/k) m + (4π²/k) m_e' }, 'Its slope gives the dynamic stiffness and its intercept the effective mass of the spring.'],
      procedure: ['Hang the empty carriage and note the pointer reading.', 'Add the slotted masses one at a time and note the pointer reading each time.', 'With 1 kg on the carriage, pull it down about 10 mm and release it. Time 50 oscillations.', 'Repeat the timing for each load.', 'Plot W against δ, and T² against the total mass m on the spring.', 'Work out k from both graphs and m_e from the intercept.'],
      viva: [['Why is the period not exactly 2π√(m/k)?', 'Part of the spring moves with the mass. For a uniform helical spring the kinetic energy of the coils equals that of a third of the spring’s mass moving with the load.'], ['Why time 50 oscillations instead of one?', 'Your reaction time at start and stop is about a tenth of a second whatever you time; over 50 periods that error is spread thinly.'], ['Does gravity change the natural frequency?', 'No. Gravity only shifts the position the mass vibrates about; the stiffness and the mass set the frequency.'], ['Why is the effective mass hard to measure precisely?', 'It comes from the intercept of the T² line, a small number found by extending the line back to m = 0, so small timing errors move it a lot.']],
      controls: [], button: 'Run the tests', taken: 'Static load test and timings recorded.',
      live: () => ({ label: 'Test', value: 'static + 50 osc', state: 'Ready' }),
      run: run1, solve: solve1, label: () => 'static test and timings',
      table(R, Q, { c, f }) { const z = R.st[0].sc; return { head: ['Added mass (kg)', 'W (N)', 'Pointer (mm)', 'δ (mm)', 'Time for 50 (s)', 'T (s)', 'T² (s²)'],
        rows: R.st.map((r, i) => { const o = R.osc.find(q => q.m === r.m), T = o ? o.t / 50 : null; return [f(r.m, 1), f(r.W, 3), f(r.sc, 1), c(r.sc - z, 1), o ? f(o.t, 2) : '', o ? c(T, 4) : '', o ? c(T * T, 5) : '']; }), hl: 8,
        caption: 'Pointer readings with the empty carriage first; the timings start at 1 kg. The total mass on the spring is the carriage (0.5 kg) plus the added mass.' }; },
      results: (R, Q, { H }) => [['Static stiffness', H(num(Q.k, 0) + ' N/m'), 'slope of W against δ'], ['Dynamic stiffness', H(num(Q.kd, 0) + ' N/m'), 'from the slope of T² against m'], ['Effective spring mass', H(num(Q.me, 3) + ' kg'), `m_s/3 = ${num(MS / 3, 3)} kg`], ['Natural frequency at 2 kg', H(num(Math.sqrt(Q.kd / (MC + 2 + Q.me)) / TAU, 3) + ' Hz'), 'total 2.5 kg on the spring']],
      asks(R, Q) { const r = R.osc.find(o => o.m === 2.5), T = r.t / 50;
        return [{ k: 'd', q: 'Extension δ with 4 kg added', u: 'mm', a: R.st[R.st.length - 1].sc - R.st[0].sc, abs: 0.06, hint: 'Pointer reading at 4 kg minus the reading with the empty carriage.' },
          { k: 'k', q: 'Static stiffness k', u: 'N/m, slope of W against δ (line through the origin)', a: Q.k, rel: 0.02, hint: 'k = Σ(Wδ)/Σ(δ²), with δ in metres; or the slope of your best line.' },
          { k: 'T', q: 'Period with 2.5 kg added', u: 's', a: T, rel: 0.004, hint: 'T = time for 50 oscillations / 50.' },
          { k: 'kd', q: 'Dynamic stiffness from T² against m', u: 'N/m', a: Q.kd, rel: 0.04, hint: 'Fit T² = s m + i with m the total mass (carriage + added); k = 4π²/s.' },
          { k: 'me', q: 'Effective mass of the spring', u: 'kg, intercept / slope', a: Q.me, abs: 0.025, hint: 'm_e = i / s from the same straight line; compare with m_s/3 = 0.08 kg.' }]; },
      graphs(R, Q) { if (!R) return [{ h: 'Load against extension', xl: 'δ (mm)', yl: 'W (N)', s: [], xr: [0, 60], yr: [0, 40] }, { h: 'T² against mass', xl: 'Total mass m (kg)', yl: 'T² (s²)', s: [], xr: [0, 5], yr: [0, 0.3] }];
        const xm = Math.max(...Q.P.map(p => p[0])) * 1.1, mL = [-0.2, 5];
        return [{ h: 'Load against extension', xl: 'Extension δ (mm)', yl: 'Load W (N)', x0: 1, y0: 1, legB: true, legR: true, s: [{ k: 'line', c: COL().mdl, w: 1.5, dash: [6, 4], p: [[0, 0], [xm, xm * Q.k / 1000]], lab: `Best line: k = ${num(Q.k, 0)} N/m` }, { k: 'pt', c: COL().you, p: Q.P, lab: 'Your readings' }], cap: 'A straight line through the origin: the spring obeys Hooke’s law over this range.' },
          { h: 'Period squared against mass', xl: 'Total mass on the spring m (kg)', yl: 'T² (s²)', xr: mL, yr: [-0.002, Math.max(...Q.T.map(q => q.T2)) * 1.12], zero: true, zx: true, legB: true, legR: true,
            s: [{ k: 'line', c: COL().mdl, w: 1.5, dash: [6, 4], p: [[-Q.me, 0], [5, Q.fit.m * 5 + Q.fit.c]], lab: `Fit: k = ${num(Q.kd, 0)} N/m, m_e = ${num(Q.me, 3)} kg` }, { k: 'pt', c: COL().you, p: Q.T.map(q => [q.m, q.T2]), lab: 'Your timings' }],
            marks: [{ x: -Q.me, y: 0, t: '−m_e', dy: 16, dx: -4, align: 'right' }], cap: 'The line does not pass through the origin: it meets the mass axis at −m_e, the share of the spring’s own mass that moves with the load.' }]; },
      record: (R, Q) => ({ calc: [`Static stiffness from the line through the origin: k = Σ(Wδ)/Σ(δ²) = ${num(Q.k, 1)} N/m.`, `Least-squares line T² = ${sig(Q.fit.m, 4)} m + ${sig(Q.fit.c, 3)} (s², kg).`, `Dynamic stiffness k = 4π²/slope = ${num(Q.kd, 1)} N/m; effective mass m_e = intercept/slope = ${num(Q.me, 4)} kg.`],
        result: [`Spring stiffness ${num(Q.k, 0)} N/m by the static test and ${num(Q.kd, 0)} N/m from the periods.`, `Effective mass of the spring ${num(Q.me, 3)} kg, against m_s/3 = ${num(MS / 3, 3)} kg.`],
        conclusion: ['The static and dynamic stiffness agree within the accuracy of the readings.', 'About a third of the spring’s mass moves with the load, as the energy method predicts.'], errors: ['Reaction time at the start and end of each timing.', 'Reading the pointer to 0.5 mm.', 'The spring’s coils are not perfectly uniform.'] }) },

    free: { guide: { setup: 'Start with dashpot setting 2 and 2 kg on the carriage. Later, repeat with the other dashpot settings and the same mass.', watch: 'The pen on the carriage draws the decaying vibration on the moving chart paper.', graphs: 'Each dashpot setting gives a straight line of ln(x₀/xₙ) against n; its slope is the logarithmic decrement.' }, sfx: { start: 'latch', loop: 'chart', shape: () => [1, 0.5], end: 'beep' },
      no: 2, short: 'Damped free vibration', title: 'Damped free vibration: logarithmic decrement and damping ratio',
      aim: 'To find the logarithmic decrement, damping ratio, damped and natural frequencies and damping coefficient of a spring-mass-dashpot system from a recorded free vibration.',
      apparatus: ['Spring-mass rig with an adjustable air dashpot', 'Chart recorder with the pen on the carriage, paper speed 50 mm/s', 'Slotted masses of 0.5 kg', 'Steel rule'],
      theory: ['A viscously damped system released from a displacement decays with successive peaks in a constant ratio. The logarithmic decrement is', { f: 'δ = ln(x₀/x₁) = (1/n) ln(x₀/x_n)' }, 'and the damping ratio follows from it:', { f: 'ζ = δ / √(4π² + δ²)' }, 'The damped period T_d comes from the chart: the distance for N cycles divided by N times the paper speed. Then', { f: 'f_n = f_d / √(1 − ζ²),   c = 2 ζ ω_n m' }],
      procedure: ['Set the dashpot and load the carriage.', 'Start the chart drive. Pull the mass down about 20 mm and release it.', 'Stop the chart when the oscillation has died away.', 'Measure the height of each peak above the centre line, and the length of chart for the recorded cycles.', 'Repeat for the other damper settings.', 'Plot ln(x₀/x_n) against n; the slope is δ.'],
      viva: [['Why is the logarithmic decrement constant for viscous damping?', 'The decay envelope is exponential, e^(−ζω_n t), and successive peaks are one period apart, so each peak is the same fraction of the one before.'], ['How would dry (Coulomb) friction look on the chart?', 'The peaks would fall by the same amount each cycle, along straight lines, and the motion would stop abruptly at a finite time.'], ['Why plot ln(x₀/x_n) against n rather than use two peaks?', 'The best line through all the peaks averages out the reading error of each one.'], ['Is the damped frequency measurably lower than the natural frequency here?', 'Only slightly: for ζ = 0.1 the damped frequency is 0.5% below the natural one.']],
      controls: [{ id: 'd', type: 'seg', label: 'Dashpot', opts: DAMP, def: '2' }, { id: 'm', type: 'range', label: 'Mass on the carriage', min: 1, max: 4, step: 0.5, def: 2, fmt: v => num(v, 1) + ' kg' }],
      button: 'Release and record', taken: 'Trace recorded: the peaks are in the observation table.', recordMs: 1300,
      live: (B, s) => { const n = nat(B, s.m, +s.d, false); return { label: 'Dashpot', value: s.d === '0' ? 'removed' : 'setting ' + s.d, sub: num(s.m, 1) + ' kg', state: 'Ready' }; },
      run: run2, solve: solve2, label: s => `${DAMPN(s.d)}, ${num(s.m, 1)} kg`,
      table(R, Q, { c, f }) { return { head: ['Peak n', 'Amplitude x_n (mm)', 'ln(x₀/x_n)'], rows: R.pk.map((p, i) => [p.n, f(p.x, 2), i ? c(Math.log(R.pk[0].x / p.x), 4) : '']), hl: R.pk.length - 1,
        caption: `Chart: ${R.N} cycles over ${num(R.D, 1)} mm of paper at ${PAPER} mm/s. Amplitudes read from the centre line.` }; },
      results: (R, Q, { H }) => [['Logarithmic decrement', H(num(Q.dl, 4)), 'slope of ln(x₀/x_n)'], ['Damping ratio ζ', H(num(Q.z, 4)), ''], ['Damped frequency', H(num(Q.fd, 3) + ' Hz'), `natural ${H(num(Q.fn, 3))} Hz`], ['Damping coefficient', H(num(Q.c, 2) + ' N s/m'), `m = ${num(Q.me, 2)} kg with the spring`]],
      asks: (R, Q) => [{ k: 'dl', q: 'Logarithmic decrement δ', u: 'slope of ln(x₀/x_n) against n through the origin', a: Q.dl, rel: 0.03, abs: 0.002, hint: 'δ = Σ n·ln(x₀/x_n) / Σ n².' },
        { k: 'z', q: 'Damping ratio ζ', u: '', a: Q.z, rel: 0.03, abs: 0.0004, hint: 'ζ = δ / √(4π² + δ²).' },
        { k: 'fd', q: 'Damped frequency f_d', u: 'Hz', a: Q.fd, rel: 0.01, hint: `T_d = chart length / (N × ${PAPER} mm/s) = ${num(R.D, 1)} / (${R.N} × ${PAPER}); f_d = 1/T_d.` },
        { k: 'c', q: 'Damping coefficient c', u: 'N s/m, with m = carriage + masses + m_s/3', a: Q.c, rel: 0.04, hint: 'c = 2 ζ ω_n m, with ω_n = 2π f_d / √(1 − ζ²) and m = 0.5 + added + 0.08 kg.' }],
      graphs(R, Q, { all }) { const runs = all.filter(o => o.s.m === (R ? R.m : 2)), cols = ['#8796A8', COL().you, COL().mdl, COL().pub];
        const g1 = R ? (() => { const n = R.n, Td = TAU / n.wd, P = []; for (let i = 0; i <= 600; i++) { const tt = i / 600 * (R.N + 0.6) * Td; P.push([tt, R.pk[0].x * Math.exp(-n.z * n.wn * tt) * (Math.cos(n.wd * tt) + n.z * n.wn / n.wd * Math.sin(n.wd * tt))]); }
          return { h: 'The recorded trace', xl: 'Time t (s)', yl: 'Displacement x (mm)', zero: true, legR: true, s: [{ k: 'line', c: '#1F3F8F', w: 1.4, p: P, lab: 'Pen trace' }, { k: 'pt', c: COL().pub, p: R.pk.map(p => [p.n * Q.Td, p.x]), lab: 'Your peak readings' }], cap: 'The trace on the chart, converted to time with the paper speed. Each peak is a constant fraction of the one before.' }; })()
          : { h: 'The recorded trace', xl: 'Time t (s)', yl: 'x (mm)', s: [], xr: [0, 4], yr: [-20, 20] };
        const s2 = []; runs.forEach(o => { const q = o.Q, c = cols[+o.s.d]; s2.push({ k: 'line', c, w: 1.3, dash: [5, 4], p: [[0, 0], [12, 12 * q.dl]] }, { k: +o.s.d % 2 ? 'sq' : 'pt', c, p: q.P, lab: `${DAMPN(o.s.d)}: δ = ${num(q.dl, 3)}` }); });
        return [g1, { h: `ln(x₀/x_n) against n · ${num(R ? R.m : 2, 1)} kg`, xl: 'Peak number n', yl: 'ln(x₀/x_n)', xr: [0, 12], y0: 1, x0: 1, s: s2, legB: false, cap: 'One line per damper setting: the steeper the line, the heavier the damping. Take readings at each setting with the same mass to compare them.' }]; },
      record: (R, Q) => ({ calc: [`Least-squares slope through the origin: δ = Σ n ln(x₀/x_n) / Σ n² = ${num(Q.dl, 5)}.`, `ζ = δ/√(4π² + δ²) = ${num(Q.z, 5)}.`, `T_d = ${num(R.D, 1)} mm / (${R.N} × ${PAPER} mm/s) = ${num(Q.Td, 4)} s, f_d = ${num(Q.fd, 4)} Hz, f_n = f_d/√(1 − ζ²) = ${num(Q.fn, 4)} Hz.`, `c = 2ζω_n m = 2 × ${num(Q.z, 4)} × ${num(TAU * Q.fn, 3)} × ${num(Q.me, 3)} = ${num(Q.c, 3)} N s/m.`],
        result: [`Logarithmic decrement ${num(Q.dl, 4)}, damping ratio ${num(Q.z, 4)}, damping coefficient ${num(Q.c, 2)} N s/m (${DAMPN(R.d)}).`],
        conclusion: ['The peaks decay geometrically, so the damping is close to viscous.', 'Even heavy dashpot settings lower the frequency only slightly.'], errors: ['Reading peak heights on the chart to a quarter of a millimetre.', 'Pen friction on the paper adds a little dry friction.', 'Paper speed tolerance.'] }) },

    forced: { guide: { setup: 'Choose a dashpot setting and the mass. Drag the motor speed slider slowly through about 150 rpm to see and hear resonance.', take: 'Press Run the speed sweep: the motor steps through the speeds, with small steps near resonance.' }, sfx: { loop: 'motor', shape: u => [0.55 + 0.45 * Math.sin(Math.PI * u), 0.12 + 0.88 * u], end: 'beep', preview: s => ['motor', 0.7, s.rpm / 320] },
      no: 3, short: 'Forced vibration', title: 'Forced vibration by a rotating unbalance: resonance and the half-power bandwidth',
      aim: 'To plot the response of a spring-mass-dashpot system to a rotating unbalance against the forcing speed, find its resonant frequency, and find the damping ratio by the half-power method.',
      apparatus: ['Spring-mass rig with an exciter of two counter-rotating unbalanced discs (m₀e = 2.0 × 10⁻³ kg m in all) driven by a variable-speed motor', 'Exciter mass 0.8 kg', 'Optical tachometer, 1 rpm', 'Chart recorder reading the peak-to-peak amplitude'],
      theory: ['Two counter-rotating unbalances give a vertical force m₀eω² sin ωt. The steady amplitude of a mass M (including the exciter and a third of the spring) is', { f: 'X = (m₀e/M) r² / √[(1 − r²)² + (2ζr)²],   r = ω/ω_n' }, 'The peak occurs near r = 1. Where the amplitude has fallen to 1/√2 of the peak (the half-power points) the speeds give', { f: 'ζ ≈ (f₂ − f₁) / (2 f_r)' }, 'Far above resonance the mass stays still in space while the unbalance whirls: X → m₀e/M.'],
      procedure: ['Set the dashpot and load the carriage.', 'Start the motor at a low speed. Wait for steady motion, then read the speed and the peak-to-peak amplitude on the chart.', 'Raise the speed in steps, with small steps near resonance.', 'Plot amplitude against speed. Find the peak and the two speeds where the amplitude is 0.707 of the peak.', 'Repeat with a different damper setting.'],
      viva: [['Why does the amplitude tend to a constant at high speed instead of to zero?', 'The force grows as ω², exactly as fast as the mass’s inertia, so the mass settles to m₀e/M while the unbalance whirls around it.'], ['Why is the peak slightly above r = 1?', 'For a rotating unbalance the maximum is at r = 1/√(1 − 2ζ²), a little above the natural frequency.'], ['Why take small speed steps near resonance?', 'The peak is narrow when the damping is light; coarse steps miss its height and the half-power points.'], ['Why must you wait before reading at each speed?', 'The transient decays at the rate ζω_n; with light damping the motion takes many cycles to settle to the steady amplitude.']],
      controls: [{ id: 'd', type: 'seg', label: 'Dashpot', opts: DAMP.slice(1), def: '1', small: 'Never run the exciter through resonance with the dashpot removed: the mass would hit the stops.' }, { id: 'm', type: 'range', label: 'Mass on the carriage', min: 1, max: 4, step: 0.5, def: 2, fmt: v => num(v, 1) + ' kg' }, { id: 'rpm', type: 'range', label: 'Motor speed (to watch)', min: 40, max: 320, step: 2, def: 140, live: true, fmt: v => v + ' rpm', small: 'The sweep takes readings across the whole speed range; this slider is only for watching.' }],
      runKeys: ['d', 'm'], button: 'Run the speed sweep', taken: 'Speed sweep recorded.', recordMs: 1500,
      live: (B, s) => { const n = nat(B, s.m, +s.d, true), r = s.rpm / 60 * TAU / n.wn, A = amp(B, n, r) * 1000; return { label: 'Motor', value: s.rpm + ' rpm', sub: `amplitude ${num(2 * A, 1)} mm p-p`, state: Math.abs(r - 1) < 0.06 ? 'Near resonance' : 'Steady', hot: Math.abs(r - 1) < 0.06 }; },
      run: run3, solve: solve3, label: s => `${DAMPN(s.d)}, ${num(s.m, 1)} kg`,
      table(R, Q, { f, c }) { const ip = Q.P.findIndex(p => p[1] === Q.Xp); return { head: ['Speed (rpm)', 'Peak to peak (mm)', 'Amplitude X (mm)', 'f (Hz)'], rows: R.rows.map(r => [f(r.rpm, 0), f(r.pp, 2), c(r.pp / 2, 3), c(r.rpm / 60, 3)]), hl: ip,
        caption: 'Steady peak-to-peak amplitude read from the chart at each speed. Extra readings near resonance.' }; },
      results: (R, Q, { H }) => [['Resonant speed', H(num(Q.fr, 0) + ' rpm'), H(num(Q.fr / 60, 3)) + ' Hz'], ['Peak amplitude', H(num(Q.Xp, 2) + ' mm'), `magnification ${H(num(Q.MF, 1))}`], ['Half-power speeds', H(`${num(Q.f1, 0)} and ${num(Q.f2, 0)} rpm`), 'where X = 0.707 X_peak'], ['Damping ratio ζ', H(num(Q.z, 4)), `half-power method; ${H(num(Q.zp, 4))} from the peak height`]],
      asks: (R, Q) => [{ k: 'fr', q: 'Resonant frequency', u: 'Hz, from the speed with the largest amplitude', a: Q.fr / 60, rel: 0.004, hint: 'f = rpm / 60 at your highest reading.' },
        { k: 'hp', q: 'Half-power amplitude', u: 'mm, X_peak / √2', a: Q.Xp / Math.SQRT2, rel: 0.01, hint: 'X = peak-to-peak / 2; multiply the peak X by 0.707.' },
        { k: 'z', q: 'Damping ratio by the half-power method', u: '', a: Q.z, rel: 0.12, abs: 0.002, hint: 'Find f₁ and f₂ where X = 0.707 X_peak by interpolating between your readings; ζ = (f₂ − f₁)/(2f_r).' },
        { k: 'mf', q: 'Magnification M X_peak / (m₀e)', u: `M = ${num(Q.M, 2)} kg with the exciter and spring`, a: Q.MF, rel: 0.02, hint: 'm₀e/M = 2.0 × 10⁻³ / M in metres; divide X_peak by it.' }],
      graphs(R, Q, { all, B }) { if (!R) return [{ h: 'Amplitude against speed', xl: 'Speed (rpm)', yl: 'X (mm)', s: [], xr: [40, 320], yr: [0, 10] }, { h: 'Response curves', xl: 'r', yl: 'MX/m₀e', s: [], xr: [0, 2.2], yr: [0, 10] }];
        const fn = Q.fr, th = [], th2 = [], cur = (z, rp) => { const r = rp / fn; return Q.X0 * r * r / Math.sqrt((1 - r * r) ** 2 + (2 * z * r) ** 2); };
        for (let rp = 40; rp <= Math.max(...Q.P.map(p => p[0])) * 1.02; rp += 1) { th.push([rp, cur(Q.z, rp)]); th2.push([rp, cur(Q.zp, rp)]); }
        const s2 = [], cols = ['#8796A8', COL().you, COL().mdl, COL().pub]; all.filter(o => o.s.m === R.m).forEach(o => { const q = o.Q, c = cols[+o.s.d], th2 = []; for (let r = 0.05; r <= 2.2; r += 0.01) th2.push([r, r * r / Math.sqrt((1 - r * r) ** 2 + (2 * q.z * r) ** 2)]);
          s2.push({ k: 'line', c, w: 1.2, dash: [5, 4], p: th2 }, { k: +o.s.d % 2 ? 'sq' : 'pt', c, p: q.P.map(p => [p[0] / q.fr, p[1] / q.X0]), lab: `${DAMPN(o.s.d)}: ζ = ${num(q.z, 3)}` }); });
        return [{ h: `Amplitude against speed · ${DAMPN(R.d)}`, xl: 'Motor speed (rpm)', yl: 'Amplitude X (mm)', y0: 1, legR: true, s: [{ k: 'line', c: COL().th, w: 1.4, dash: [5, 4], p: th, lab: `Theory, half-power ζ = ${num(Q.z, 3)}` }, { k: 'line', c: COL().mdl, w: 1.3, dash: [2, 3], p: th2, lab: `Theory, ζ from the peak height = ${num(Q.zp, 3)}` }, { k: 'line', c: COL().amb, w: 1.2, dash: [2, 3], p: [[Q.f1 - 30, Q.Xp / Math.SQRT2], [Q.f2 + 30, Q.Xp / Math.SQRT2]], lab: 'Half-power level' }, { k: 'pt', c: COL().you, p: Q.P, lab: 'Your readings' }],
          marks: isFinite(Q.f1) ? [{ x: Q.f1, y: Q.Xp / Math.SQRT2, t: 'f₁', dx: -14 }, { x: Q.f2, y: Q.Xp / Math.SQRT2, t: 'f₂', dx: 6 }] : [], cap: 'Two theory curves from your own readings: one with the half-power ζ, one with ζ from the height of the peak (X_peak = (m₀e/M)/(2ζ√(1 − ζ²))). They agree for light damping; for heavier damping the half-power formula overestimates ζ.' },
          { h: 'Response curves for the damper settings', xl: 'Frequency ratio r = f / f_r', yl: 'M X / m₀e', xr: [0, 2.2], y0: 1, legR: true, s: s2, cap: 'Non-dimensional response: every curve tends to 1 at high speed. Run the sweep at each damper setting with the same mass to compare them.' }]; },
      record: (R, Q) => ({ calc: [`Highest reading at ${num(Q.fr, 0)} rpm: f_r = ${num(Q.fr / 60, 4)} Hz, X_peak = ${num(Q.Xp, 3)} mm.`, `Half-power level 0.707 X_peak = ${num(Q.Xp / Math.SQRT2, 3)} mm, crossed at f₁ = ${num(Q.f1, 1)} rpm and f₂ = ${num(Q.f2, 1)} rpm (linear interpolation).`, `ζ = (f₂ − f₁)/(2f_r) = ${num(Q.z, 4)}.`, `m₀e/M = 2.0 × 10⁻³/${num(Q.M, 3)} = ${num(Q.X0, 4)} mm; magnification = ${num(Q.MF, 2)}.`],
        result: [`Resonance at ${num(Q.fr / 60, 3)} Hz (${num(Q.fr, 0)} rpm); damping ratio ${num(Q.z, 4)} by the half-power method (${DAMPN(R.d)}).`],
        conclusion: ['The amplitude peaks close to the natural frequency and tends to m₀e/M at high speed, as theory predicts for a rotating unbalance.', 'Heavier damping lowers and broadens the peak.'], errors: ['The half-power points are interpolated between readings.', 'Tachometer and chart reading errors.', 'The motor speed drifts slightly near resonance, where the load on it changes.'] }) }
  },
  checks() {
    const B = bench('CHECK'), out = [];
    const r1 = solve1(run1(B)); out.push(['Static stiffness recovered from the load test', num(B.k, 0) + ' N/m', num(r1.k, 0) + ' N/m', 'Hooke’s law']);
    out.push(['Effective spring mass from the T² line', 'm_s/3 = ' + num(B.ms / 3, 3) + ' kg', num(r1.me, 3) + ' kg', 'Rayleigh’s energy method (Thomson, Theory of Vibration)']);
    const r2 = solve2(run2(B, { d: '3', m: 2 })); out.push(['Damping ratio recovered from the logarithmic decrement (setting 3)', num(nat(B, 2, 3, false).z, 4), num(r2.z, 4), 'Thomson & Dahleh §2.6']);
    out.push(['δ for ζ = 0.1 (exact relation)', '0.6315', num(TAU * 0.1 / Math.sqrt(1 - 0.01), 4), 'δ = 2πζ/√(1 − ζ²)']);
    const r3 = solve3(run3(B, { d: '2', m: 2 })), n3 = nat(B, 2, 2, true); out.push(['Damping ratio by the half-power method (setting 2)', num(n3.z, 4), num(r3.z, 4), 'Rao, Mechanical Vibrations §3.4']);
    out.push(['Resonant speed of the unbalance response (setting 2)', num(n3.wn / TAU * 60 / Math.sqrt(1 - 2 * n3.z * n3.z), 1) + ' rpm', num(r3.fr, 0) + ' rpm', 'peak at r = 1/√(1 − 2ζ²)']);
    return out; },
  checkNote: 'Each check runs the experiment on a reference bench and recovers the property that was put in: the recovered numbers differ from the true ones only by the reading errors a real bench has.'
});
function COL() { return V.COL; }
const modeOf = { spring: 1, free: 2, forced: 3 };
Object.keys(modeOf).forEach(k => { V.labs[V.labs.length - 1].exps[k].draw = (g, W, H, X) => rig(g, W, H, X, modeOf[k]); });
})();
