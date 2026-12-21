/* Flight dynamics lab: the university flight-test experiment. The stick-fixed neutral point of a light aircraft from the
   elevator angle needed to trim in level flight at several speeds and several centre-of-gravity positions (the method of
   Etkin and Reid, and of the flight-test courses at IIT Kanpur and Cranfield). Built on the lab kit (labkit.js). */
(function () {
'use strict';
const V = window.VLK, { num, sig, read, lsq } = V, g0 = 9.80665, RHO0 = 1.225, KT = 0.514444, D2R = Math.PI / 180;
const AC = { S: 16.17, c: 1.49, name: 'four-seat light aircraft' };
const LOAD = [{ id: 'A', h: 0.16, W: 1150, name: 'Forward (16% MAC)' }, { id: 'B', h: 0.22, W: 1175, name: '22% MAC' }, { id: 'C', h: 0.28, W: 1200, name: '28% MAC' }, { id: 'D', h: 0.33, W: 1225, name: 'Aft (33% MAC)' }];
const SPEEDS = [70, 76, 82, 90, 98, 108, 118, 128];

function bench(roll) {
  const r = V.rng(V.h32('fly|' + roll)), dev = s => 1 + s * (r() - 0.5) * 2;
  return { roll, hn: 0.385 + 0.035 * (r() - 0.5) * 2, Cmd: -1.12 * dev(0.06), Cm0: 0.04 + 0.012 * (r() - 0.5) * 2, z: 0.4 * (r() - 0.5) * 2, dh: LOAD.map(() => 0.004 * (r() - 0.5) * 2), burn: 1.0 + 0.3 * r() };
}
const L0 = id => LOAD.find(l => l.id === id);
const CLof = (W, ias) => W * g0 / (0.5 * RHO0 * (ias * KT) ** 2 * AC.S);
const trim = (B, h, CL) => -(B.Cm0 + (h - B.hn) * CL) / B.Cmd / D2R;   /* elevator angle, degrees, trailing edge down positive */
function run(B, s) { const l = L0(s.load), i0 = LOAD.indexOf(l), h = l.h + B.dh[i0], key = B.roll + '|fly|' + s.load;
  const rows = SPEEDS.map((v, i) => { const W = l.W - i * B.burn * 1.1, ias = read(v, 0.6, 1, key + '|v' + i), CLt = CLof(W, v + (ias - v) * 0.3);
    return { ias, W: Math.round(W * 10) / 10, de: read(trim(B, h, CLt) + B.z, 0.1, 0.1, key + '|de' + i) }; });
  return { rows, load: s.load, h: l.h }; }
function solve(R) { const P = R.rows.map(q => [CLof(q.W, q.ias), q.de]), f = lsq(P); return { P, slope: f.m, icpt: f.c, r2: f.r2 }; }
function npFit(all) { const seen = new Set(), pts = []; all.forEach(o => { if (seen.has(o.s.load)) return; seen.add(o.s.load); pts.push([o.R.h, o.Q.slope]); }); if (pts.length < 2) return null; const f = lsq(pts); return { hn: -f.c / f.m, f, pts }; }

function draw(g, W, H, X) {
  const { K, s, B, t, MOB } = X, l = L0(s.load), CL = CLof(l.W, s.ias), de = trim(B, l.h, CL), al = CL / 4.6 / D2R - 1.5;   /* body attitude for level flight */
  const sk = g.createLinearGradient(0, 0, 0, H); sk.addColorStop(0, '#1C4E86'); sk.addColorStop(0.62, '#7FB2DE'); sk.addColorStop(0.63, '#5E7D5B'); sk.addColorStop(1, '#3F5A3E'); g.fillStyle = sk; g.fillRect(0, 0, W, H);
  /* clouds drifting past at the airspeed */ for (let i = 0; i < 6; i++) { const x = ((i * 260 + t * s.ias * 0.9) % (W + 300) + W + 300) % (W + 300) - 150, y = H * (0.12 + 0.08 * (i % 3)); g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.ellipse(x, y, 70, 14, 0, 0, 7); g.ellipse(x + 40, y - 8, 46, 12, 0, 0, 7); g.fill(); }
  /* the aircraft, side view: high wing, tricycle gear retracted out of view */
  const cx = W * (MOB ? 0.45 : 0.34), cy = H * 0.4, sc = MOB ? 2.3 : 2.6; g.save(); g.translate(cx, cy); g.rotate(al * D2R); g.scale(sc, sc);
  g.fillStyle = '#E9EEF3'; g.beginPath(); g.moveTo(-62, -2); g.quadraticCurveTo(-58, -14, -36, -15); g.lineTo(10, -16); g.lineTo(58, -7); g.lineTo(78, -6); g.lineTo(78, 0); g.lineTo(52, 3); g.lineTo(-30, 8); g.quadraticCurveTo(-58, 8, -62, -2); g.fill();
  g.fillStyle = '#9DB7CF'; g.beginPath(); g.moveTo(-34, -14); g.lineTo(-18, -24); g.lineTo(4, -24); g.lineTo(6, -16); g.closePath(); g.fill();
  g.fillStyle = '#D5DEE7'; g.fillRect(-26, -27, 40, 4); g.strokeStyle = '#B8C6D3'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(-6, -24); g.lineTo(-14, 3); g.stroke();
  g.fillStyle = '#C8D3DE'; g.beginPath(); g.moveTo(56, -7); g.lineTo(68, -30); g.lineTo(78, -30); g.lineTo(76, -6); g.fill();
  g.fillStyle = '#D5DEE7'; g.fillRect(58, -5, 14, 2.5); g.save(); g.translate(72, -3.8); g.rotate(de * D2R * 2); g.fillStyle = '#F5A623'; g.fillRect(0, -1.2, 9, 2.4); g.restore();
  g.fillStyle = '#5F7790'; g.beginPath(); g.ellipse(-63, -2, 2.2, 9 + 2 * Math.sin(t * 60), 0, 0, 7); g.fill(); g.restore();
  K.text(`Elevator ${num(de, 1)}° (drawn ×2) · body attitude ${num(al, 1)}°`, cx - 120, cy + 70, { size: 13, c: '#F4F7FA' });
  /* instruments */ const px = MOB ? W * 0.06 : W * 0.68, py = MOB ? H * 0.66 : H * 0.1, pw = MOB ? W * 0.88 : W * 0.29, ph = MOB ? H * 0.31 : H * 0.8;
  g.fillStyle = 'rgba(12,22,34,.92)'; g.fillRect(px, py, pw, ph); g.strokeStyle = '#2B3B4C'; g.lineWidth = 2; g.strokeRect(px, py, pw, ph);
  const ar = MOB ? 70 : 82, ax = px + (MOB ? ar + 24 : pw / 2), ay = py + ar + 26; g.fillStyle = '#0A0F14'; g.beginPath(); g.arc(ax, ay, ar, 0, 7); g.fill(); g.strokeStyle = '#3B4B5C'; g.lineWidth = 3; g.stroke();
  const ang = v => (-90 + (v - 40) / 140 * 320) * D2R, arc = (a, b, c, w, rr) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.arc(ax, ay, rr, ang(a), ang(b)); g.stroke(); };
  arc(41, 85, '#F4F7FA', 5, ar - 14); arc(50, 129, '#2FB35A', 6, ar - 8); arc(129, 163, '#F5C46A', 6, ar - 8); g.strokeStyle = '#E03A3A'; g.lineWidth = 3; g.beginPath(); g.moveTo(ax + Math.cos(ang(163)) * (ar - 14), ay + Math.sin(ang(163)) * (ar - 14)); g.lineTo(ax + Math.cos(ang(163)) * (ar - 2), ay + Math.sin(ang(163)) * (ar - 2)); g.stroke();
  g.fillStyle = '#F4F7FA'; g.font = K.F(11); g.textAlign = 'center'; g.textBaseline = 'middle'; for (let v = 40; v <= 180; v += 20) { const a = ang(v); g.fillText(v, ax + Math.cos(a) * (ar - 28), ay + Math.sin(a) * (ar - 28)); }
  const na = ang(s.ias + 0.6 * Math.sin(t * 1.3)); g.strokeStyle = '#F4F7FA'; g.lineWidth = 3; g.beginPath(); g.moveTo(ax, ay); g.lineTo(ax + Math.cos(na) * (ar - 12), ay + Math.sin(na) * (ar - 12)); g.stroke(); g.textBaseline = 'alphabetic'; K.text('KNOTS', ax, ay + 30, { size: 11, align: 'center', c: '#9FB6CC' });
  const ex = MOB ? ax + ar + 40 : px + 26, ey = MOB ? py + 30 : ay + ar + 40, ew = MOB ? pw - (ax + ar + 40 - px) - 20 : pw - 52; K.text('Elevator position (° , down +)', ex, ey - 6, { size: 12 }); g.fillStyle = '#16232F'; g.fillRect(ex, ey, ew, 24);
  for (let d = -15; d <= 15; d += 5) { const xx = ex + (d + 15) / 30 * ew; g.fillStyle = '#5F7790'; g.fillRect(xx - 0.5, ey, 1, 24); K.text(String(d), xx, ey + 40, { size: 11, align: 'center' }); }
  g.fillStyle = '#F5A623'; g.fillRect(ex + (Math.max(-15, Math.min(15, de + B.z)) + 15) / 30 * ew - 3, ey - 4, 6, 32);
  K.lcd(MOB ? ex : px + 26, MOB ? ey + 58 : ey + 74, MOB ? ew : pw - 52, num(l.W, 0) + ' kg', 'Weight from the fuel log', { h: 36 });
}

V.lab({
  key: 'fly', title: 'Flight Dynamics Lab', heading: 'University flight-test experiment',
  intro: 'The neutral point flight test from an aerospace flight-test course: trim the aircraft in level flight at eight speeds, read the elevator angle, and do it again at four centre-of-gravity positions. Your roll number gives you your own aircraft.',
  bench, benchText: B => `<span>Aircraft <b>${AC.name}</b></span><span>Wing <b>S = ${AC.S} m², c̄ = ${AC.c} m</b></span><span>Air <b>EAS taken as IAS</b></span>`,
  exps: {
    np: { guide: { setup: 'Pick a loading (CG position). You will fly at least three loadings to find the neutral point.', watch: 'Drag the airspeed slider: the elevator needed to trim moves, and the panel shows it.', graphs: 'After two or more loadings, the second graph extends the line to zero slope: that is the neutral point.' }, sfx: { loop: 'engine', shape: u => [0.85, 0.2 + 0.7 * u], end: 'beep', preview: s => ['engine', 0.7, (s.ias - 66) / 74] },
      no: 1, short: 'Neutral point by flight test', title: 'Stick-fixed neutral point from elevator angles to trim',
      aim: 'To find the stick-fixed neutral point of a light aircraft from the elevator angle needed to trim in steady level flight at several speeds and several centre-of-gravity positions, and from it the static margin of each loading.',
      apparatus: ['A four-seat light aircraft with ballast positions that move the centre of gravity between 16% and 33% of the mean aerodynamic chord (weight-and-balance sheet supplied)', 'Airspeed indicator (knots), with position error taken as zero', 'Elevator position transducer, 0.1°', 'Fuel log giving the aircraft weight at each test point'],
      theory: ['In trimmed flight the pitching moment is zero. With the elevator angle δ_e and the stick-fixed neutral point h_n (fractions of the mean chord):', { f: 'C_m = C_{m0} + (h − h_n) C_L + C_{mδ} δ_e = 0' }, 'so the elevator angle to trim varies linearly with the lift coefficient, with a slope proportional to the static margin:', { f: 'dδ_e/dC_L = −(h − h_n) / C_{mδ}' }, 'The lift coefficient in level flight from the weight and the equivalent airspeed:', { f: 'C_L = W / (½ ρ₀ V_e² S)' }, 'Plot dδ_e/dC_L against the CG position h for each loading. The line reaches zero where the CG is at the neutral point; the static margin of any loading is h_n − h.'],
      procedure: ['Load the aircraft for the first CG position and note its weight and CG from the weight-and-balance sheet.', 'At the test altitude, trim the aircraft in level flight at the first speed with the throttle and elevator, hands off. Note the airspeed, the elevator angle and the time for the fuel log.', 'Repeat at each speed, from slow to fast.', 'Land, move the ballast, and fly the next CG position.', 'Work out C_L for every point. Plot δ_e against C_L for each loading and find the slopes.', 'Plot the slopes against h and extrapolate the line to zero slope.'],
      viva: [['Why does the elevator angle to trim change with speed?', 'Lower speed needs a larger lift coefficient, so a larger angle of attack; with the CG ahead of the neutral point that adds a nose-down moment that more up elevator has to balance.'], ['What happens when the CG reaches the neutral point?', 'The slope dδ_e/dC_L becomes zero: the aircraft needs the same elevator at every speed and has no speed stability stick-fixed.'], ['Why is the neutral point found by extrapolation and not by flying there?', 'Flying at the neutral point, or behind it, is neutrally stable or unstable, which is unsafe; the line through safe CG positions is extended to zero instead.'], ['What is the difference between the stick-fixed and stick-free neutral points?', 'Stick-free, the elevator floats with the airflow, which weakens the tail’s contribution; the stick-free neutral point is ahead of the stick-fixed one and is found from stick forces instead of elevator angles.'], ['Why must every point be flown in steady level flight?', 'The relation C_L = W/(qS) only holds when lift equals weight; climbing, descending or turning changes the load factor.']],
      controls: [{ id: 'load', type: 'seg', label: 'Loading', opts: LOAD.map(l => [l.id, l.name]), def: 'A' }, { id: 'ias', type: 'range', label: 'Airspeed (to watch)', min: 66, max: 140, step: 2, def: 90, live: true, fmt: v => v + ' kt', small: 'The test flight trims at eight speeds from 70 to 128 kt; this slider is only for watching the trim change.' }],
      runKeys: ['load'], button: 'Fly the test points', taken: 'Eight trimmed test points logged.', recordMs: 1800, hint: 'Choose a loading and fly the test points. Fly at least three loadings to find the neutral point.', rigCaption: 'The aircraft and the panel during a test point',
      live: (B, s) => { const l = L0(s.load), CL = CLof(l.W, s.ias); return { label: 'Trim', value: num(trim(B, l.h, CL) + B.z, 1) + '°', sub: `C_L ${num(CL, 3)} at ${s.ias} kt`.replace('C_L', 'CL'), state: `CG ${num(l.h * 100, 0)}% MAC` }; },
      run, solve, label: s => L0(s.load).name,
      table(R, Q, { c, f }) { return { head: ['Point', 'IAS (kt)', 'Weight (kg)', 'δ_e (°)', 'V_e (m/s)', 'C_L'], rows: R.rows.map((q, i) => [i + 1, f(q.ias, 0), f(q.W, 1), f(q.de, 1), c(q.ias * KT, 2), c(CLof(q.W, q.ias), 4)]), hl: 3,
        caption: `Loading ${L0(R.load).name}: CG at h = ${num(R.h, 2)} of the mean chord from the weight-and-balance sheet. ρ₀ = 1.225 kg/m³, S = ${AC.S} m², 1 kt = 0.5144 m/s.` }; },
      results: (R, Q, { H, all }) => { const N = npFit(all); return [['Slope dδ_e/dC_L', H(num(Q.slope, 2) + '° per unit C_L'), `this loading, h = ${num(R.h, 2)}`], ['Elevator at C_L = 0', H(num(Q.icpt, 2) + '°'), 'intercept of the trim line'], ['Neutral point h_n', N ? H(num(N.hn, 3)) : 'fly 2 or more loadings', N ? `from ${N.pts.length} loadings` : ''], ['Static margin', N ? H(num((N.hn - R.h) * 100, 1) + '% MAC') : '–', 'h_n − h for this loading']]; },
      asks(R, Q, { all }) { const q = R.rows[3], out = [{ k: 'cl', q: 'C_L at test point 4', u: '', a: CLof(q.W, q.ias), rel: 0.01, hint: 'C_L = W g / (½ × 1.225 × V² × 16.17), with V = IAS × 0.5144 m/s.' },
        { k: 's', q: 'Slope dδ_e/dC_L for this loading', u: 'degrees per unit C_L, least squares', a: Q.slope, rel: 0.04, abs: 0.15, hint: 'Fit a straight line to δ_e against C_L for the eight points.' }];
        const N = npFit(all); if (N) out.push({ k: 'hn', q: 'Stick-fixed neutral point h_n', u: `fraction of the chord, from ${N.pts.length} loadings`, a: N.hn, abs: 0.012, hint: 'Fit a line to the slopes against h; h_n is where it crosses zero slope.' }, { k: 'sm', q: 'Static margin of this loading', u: '% of the mean chord', a: (N.hn - R.h) * 100, abs: 1.2, hint: 'Static margin = (h_n − h) × 100.' });
        return out; },
      graphs(R, Q, { all }) { const cols = { A: COL().you, B: COL().mdl, C: COL().amb, D: COL().pub }, s1 = []; all.forEach(o => { const c = cols[o.s.load]; s1.push({ k: 'line', c, w: 1.2, dash: [5, 4], p: [[0.2, o.Q.icpt + o.Q.slope * 0.2], [1, o.Q.icpt + o.Q.slope]] }, { k: o.s.load === (R && R.load) ? 'pt' : 'o', c, p: o.Q.P, lab: `${L0(o.s.load).name}: ${num(o.Q.slope, 2)}°/C_L` }); });
        const N = npFit(all), s2 = [{ k: 'pt', c: COL().you, p: N ? N.pts : all.map(o => [o.R.h, o.Q.slope]), lab: 'Your loadings' }]; if (N) s2.unshift({ k: 'line', c: COL().mdl, w: 1.5, dash: [6, 4], p: [[0.1, N.f.m * 0.1 + N.f.c], [N.hn + 0.03, N.f.m * (N.hn + 0.03) + N.f.c]], lab: `Extrapolation: h_n = ${num(N.hn, 3)}` });
        return [{ h: 'Elevator angle to trim against C_L', xl: 'Lift coefficient C_L', yl: 'Elevator angle δ_e (°, down +)', xr: [0.2, 1], zero: true, legB: true, s: s1, cap: 'One line per loading. The line flattens as the CG moves aft: the aircraft needs less elevator change to hold a new speed, so it is less stable.' },
          { h: 'Trim slope against CG position', xl: 'CG position h (fraction of the mean chord)', yl: 'dδ_e/dC_L (° per unit C_L)', xr: [0.1, 0.48], zero: true, legB: true, legR: true, s: s2, marks: N ? [{ x: N.hn, y: 0, t: 'h_n', dy: -12 }] : [], cap: 'The slope falls linearly as the CG moves aft and would reach zero at the neutral point. The line is extended, not flown: behind the neutral point the aircraft is unstable.' }]; },
      record: (R, Q, { all }) => { const N = npFit(all); return { observations: N ? [{ caption: 'Trim slopes of all loadings', head: ['Loading', 'h', 'dδ_e/dC_L (°)'], rows: N.pts.map((p, i) => [LOAD.find(l => l.h === p[0]).name, num(p[0], 3), num(p[1], 3)]) }] : [],
        calc: [`C_L = W g/(½ρ₀V_e²S) for each point, e.g. point 4: ${num(CLof(R.rows[3].W, R.rows[3].ias), 4)}.`, `Least squares δ_e = ${num(Q.icpt, 3)} + (${num(Q.slope, 3)}) C_L, R² = ${num(Q.r2, 4)}.`].concat(N ? [`Slopes against h: dδ_e/dC_L = ${num(N.f.m, 2)} h + (${num(N.f.c, 3)}); zero at h_n = ${num(N.hn, 4)}.`, `Static margin of this loading = ${num(N.hn, 3)} − ${num(R.h, 3)} = ${num((N.hn - R.h) * 100, 1)}% MAC.`] : []),
        result: N ? [`Stick-fixed neutral point at ${num(N.hn * 100, 1)}% of the mean aerodynamic chord; static margin ${num((N.hn - R.h) * 100, 1)}% for the ${L0(R.load).name} loading.`] : [`Trim slope ${num(Q.slope, 2)}° per unit C_L at h = ${num(R.h, 2)}.`],
        conclusion: ['The elevator angle to trim varies linearly with C_L, and the slope falls as the CG moves aft, as static stability theory predicts.', 'The aircraft is statically stable at every loading flown, with the margin shrinking toward the aft limit.'], errors: ['Airspeed indicator position error taken as zero.', 'Small climbs or descents during a test point change the load factor.', 'Fuel burn moves the CG slightly during a flight.'] }; } }
  },
  checks() { const B = bench('CHECK'), out = [];
    out.push(['Trim slope at h = h_n', '0', num(trim(B, B.hn, 0.9) - trim(B, B.hn, 0.3), 4) + '°', 'C_m = C_m0 + (h − h_n)C_L + C_mδ δ_e']);
    const all = LOAD.map(l => { const s = { load: l.id }, R = run(B, s); return { s, R, Q: solve(R) }; }), N = npFit(all);
    out.push(['Neutral point recovered from four loadings', num(B.hn, 3), num(N.hn, 3), 'Etkin & Reid, Dynamics of Flight §2.5']);
    out.push(['C_L at 90 kt, 1150 kg', num(1150 * g0 / (0.5 * 1.225 * (90 * KT) ** 2 * 16.17), 4), num(CLof(1150, 90), 4), 'C_L = W/(½ρV²S)']);
    return out; },
  checkNote: 'The aircraft model is the linear pitching-moment equation of every flight dynamics textbook, with your aircraft’s own neutral point and elevator power; the checks confirm the flight-test method recovers that neutral point.'
});
function COL() { return V.COL; }
V.labs[V.labs.length - 1].exps.np.draw = draw;
})();
