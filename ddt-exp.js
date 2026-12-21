/* DDT lab: the university experiment. Flame acceleration and deflagration-to-detonation transition in an obstructed
   tube: a 4 m long, 76 mm bore tube filled with orifice plates (blockage ratio 0.43), ignited by a spark at the closed
   end, with 13 ionization probes logging the arrival time of the front. Four stoichiometric fuel-air mixtures at 1 atm
   and 300 K. CJ speeds come from this lab's Cantera data (ddt-data.js); cell widths are representative values from the
   Caltech detonation database. The front speed along the tube is a model built on the published regimes (Ciccarelli and
   Dorofeev 2008): exponential flame acceleration, a choked flame near the products' sound speed, transition where
   d/λ ≥ 1 allows it, then a detonation a few per cent below CJ because of the losses to the obstacles.
   Built on the lab kit (labkit.js). */
(function () {
'use strict';
const V = window.VLK, { num, read, lsq } = V;
const TUBE = { L: 4.0, D: 0.076, BR: 0.43 }, d = TUBE.D * Math.sqrt(1 - TUBE.BR);   /* orifice diameter, m */
const PROBES = Array.from({ length: 13 }, (_, i) => +(0.3 + 0.3 * i).toFixed(2));
const CJ = f => { const D = window.VDDT_DATA && window.VDDT_DATA.fuels.find(q => q.fuel === f && q.phi === 1.0); return D ? D.D : { H2: 1969.0, C2H4: 1823.9, C3H8: 1799.8, CH4: 1803.1 }[f]; };
const MIX = [
  { id: 'H2', name: 'Hydrogen-air', lam: 10, SL: 2.1, sig: 6.84, xch: 0.35, L: 0.70 },
  { id: 'C2H4', name: 'Ethylene-air', lam: 25, SL: 0.68, sig: 8.01, xch: 0.6, L: 1.05 },
  { id: 'C3H8', name: 'Propane-air', lam: 55, SL: 0.40, sig: 7.93, xch: 1.0, L: 2.45 },
  { id: 'CH4', name: 'Methane-air', lam: 300, SL: 0.37, sig: 7.47, xch: 1.4, L: null },
];
const M0 = id => MIX.find(m => m.id === id);
/* front speed along the tube, m/s */
function speedFn(m, B) {
  const Dcj = CJ(m.id), cb = 0.52 * Dcj, v0 = m.SL * m.sig, k = MIX.indexOf(m), xch = m.xch * B.fx[k], Lf = xch / Math.log(cb / v0);
  const LD = m.L ? m.L * B.fl[k] : null, vdet = Dcj * (1 - 0.12 * m.lam / (d * 1000)) * B.fd[k];
  return x => { let v = x < xch ? v0 * Math.exp(x / Lf) : cb * (1 + 0.05 * Math.min(1, (x - xch) / 1.5));
    if (LD != null && x > LD) { const u = x - LD, r = Math.min(1, u / 0.08); v = v * (1 - r) + vdet * (1 + 0.16 * Math.exp(-u / 0.22)) * r; }   /* transition over 8 cm, overshoot, then decay */
    return v; };
}
function arrival(fn, xs) { const out = []; let t = 0, x = 0; const dx = 0.0005; let i = 0; while (i < xs.length) { const xe = Math.min(x + dx, xs[i]); const xm = (x + xe) / 2; t += (xe - x) / fn(xm); x = xe; if (Math.abs(x - xs[i]) < 1e-9) { out.push(t); i++; } } return out; }

function bench(roll) { const r = V.rng(V.h32('ddt|' + roll)); return { roll, fx: MIX.map(() => 1 + 0.12 * (r() - 0.5) * 2), fl: MIX.map(() => 1 + 0.08 * (r() - 0.5) * 2), fd: MIX.map(() => 1 + 0.012 * (r() - 0.5) * 2), T: 296 + 6 * r(), p: 100.2 + 1.8 * r() }; }
function run(B, s) { const m = M0(s.mix), fn = speedFn(m, B), key = B.roll + '|ddt|' + s.mix, ta = arrival(fn, PROBES);
  return { mix: s.mix, rows: PROBES.map((x, i) => ({ x, t: read(ta[i] * 1e6, 1.5, 0.1, key + '|' + i) })) }; }
function speeds(R) { const out = []; for (let i = 1; i < R.rows.length; i++) { const a = R.rows[i - 1], b = R.rows[i]; out.push({ xm: (a.x + b.x) / 2, v: (b.x - a.x) / ((b.t - a.t) * 1e-6) }); } return out; }
function solve(R) { const m = M0(R.mix), Dcj = CJ(m.id), S = speeds(R), k = S.findIndex(q => q.v >= 0.9 * Dcj), tail = S.slice(-4), vend = tail.reduce((p, q) => p + q.v, 0) / tail.length;
  return { S, Dcj, xd: k >= 0 ? S[k].xm : null, vend, ratio: vend / Dcj, cb: 0.52 * Dcj, dl: d * 1000 / m.lam }; }
function runFit(all) { const seen = new Set(), pts = []; all.forEach(o => { if (seen.has(o.s.mix)) return; seen.add(o.s.mix); pts.push({ id: o.s.mix, lam: M0(o.s.mix).lam, dl: o.Q.dl, xd: o.Q.xd }); }); return pts; }

function draw(g, W, H, X) {
  const { K, s, B, t, MOB } = X, m = M0(s.mix), fn = speedFn(m, B), Dcj = CJ(m.id);
  g.fillStyle = '#121417'; g.fillRect(0, 0, W, H);
  const x0 = W * 0.05, x1 = W * 0.95, ty = H * (MOB ? 0.28 : 0.36), th = MOB ? 34 : 46, sx = x => x0 + x / TUBE.L * (x1 - x0);
  /* time runs slowly: one pass every few seconds, faster where the front is faster */
  const ta = arrival(fn, [TUBE.L])[0], tt = (t * 0.35 % 1.25) * ta, xs = []; { let x = 0, tc = 0; while (x < TUBE.L && tc < tt) { const v = fn(x + 0.0025); tc += 0.005 / v; x += 0.005; } xs.push(Math.min(x, TUBE.L)); }
  const xf = xs[0], vf = fn(Math.max(0.001, xf)), det = vf > 0.8 * Dcj;
  const gr = g.createLinearGradient(sx(0), 0, sx(xf), 0); gr.addColorStop(0, 'rgba(70,60,50,.6)'); gr.addColorStop(Math.max(0, 1 - 0.15 / Math.max(xf, 0.15)), det ? 'rgba(242,194,122,.75)' : 'rgba(232,140,61,.65)'); gr.addColorStop(1, det ? '#FFF4DC' : '#E8A33D');
  g.fillStyle = '#1C2026'; g.fillRect(x0, ty - th / 2, x1 - x0, th); if (xf > 0) { g.fillStyle = gr; g.fillRect(x0, ty - th / 2, sx(xf) - x0, th); }
  g.strokeStyle = '#C9C4BA'; g.lineWidth = 2; g.strokeRect(x0, ty - th / 2, x1 - x0, th); g.fillStyle = '#8C877E';
  const nb = MOB ? 26 : 52; for (let i = 1; i < nb; i++) { const px = x0 + i * (x1 - x0) / nb, hb = th / 2 * (1 - Math.sqrt(1 - TUBE.BR)); g.fillRect(px - 1, ty - th / 2, 2, hb); g.fillRect(px - 1, ty + th / 2 - hb, 2, hb); }
  PROBES.forEach((x, i) => { const px = sx(x), hit = x <= xf; g.fillStyle = hit ? '#7FB5A3' : '#4E5661'; g.beginPath(); g.arc(px, ty - th / 2 - 9, 4, 0, 7); g.fill(); if (!MOB || i % 2 === 0) K.text(String(i + 1), px, ty - th / 2 - 20, { size: 11, align: 'center', c: '#8C877E' }); });
  g.fillStyle = '#E5685A'; g.fillRect(x0 - 8, ty - 6, 6, 12); K.text('spark', x0 - 4, ty + th / 2 + 18, { size: 11, c: '#8C877E' });
  K.text(`${m.name}, stoichiometric · tube ${TUBE.L} m × ${TUBE.D * 1000} mm · orifice plates, blockage ${TUBE.BR}`, x0, ty + th / 2 + (MOB ? 44 : 40), { size: 12.5, c: '#B3AEA4' });
  const ly = H * (MOB ? 0.62 : 0.68), lw = MOB ? (W * 0.9 - 16) / 2 : W * 0.26;
  K.lcd(x0, ly, lw, num(vf, 0) + ' m/s', 'Front speed now', { h: 38 });
  K.lcd(x0 + lw + 16, ly, lw, det ? 'detonation' : vf > 0.4 * Dcj ? 'choked flame' : 'accelerating flame', 'Regime', { h: 38 });
  if (!MOB) K.lcd(x0 + 2 * (lw + 16), ly, lw, num(Dcj, 0) + ' m/s', 'CJ speed (Cantera)', { h: 38 });
}

V.lab({
  key: 'ddt', title: 'DDT Lab', heading: 'University lab experiment',
  intro: 'The detonation-tube experiment of a combustion laboratory: ignite a fuel-air mixture at the closed end of an obstructed tube, log the arrival of the front at 13 probes, and find whether and where the flame becomes a detonation. Your roll number gives you your own tube conditions and probe scatter.',
  bench, benchText: B => `<span>Tube <b>${TUBE.L} m long, ${TUBE.D * 1000} mm bore, orifice plates every diameter (blockage ${TUBE.BR})</b></span><span>Initial <b>${num(B.T, 1)} K, ${num(B.p, 1)} kPa</b></span><span>Probes <b>13 ionization probes, 0.1 µs</b></span>`,
  exps: {
    tube: { guide: { setup: 'Choose a mixture. The tube is filled, the spark fires at the closed end, and the probes log the front.', watch: 'Watch the front: it accelerates, chokes, and in sensitive mixtures jumps to detonation.', graphs: 'Run two or more mixtures: the speed curves show which ones reach detonation and how far down the tube.' },
      sfx: { start: 'click', end: 'beep' },
      no: 1, short: 'Flame acceleration and DDT in a tube', title: 'Flame acceleration and deflagration-to-detonation transition in an obstructed tube',
      aim: 'To measure the speed of a combustion front along an obstructed tube from probe arrival times, to find the run-up distance to detonation, and to compare the final speed with the Chapman-Jouguet value for four fuel-air mixtures.',
      apparatus: [`Detonation tube ${TUBE.L} m long and ${TUBE.D * 1000} mm bore, closed at the ignition end, open to a dump tank at the far end`, `Orifice plates along the whole tube, one diameter apart, blockage ratio ${TUBE.BR} (orifice ${num(d * 1000, 1)} mm)`, '13 ionization probes from 0.3 m to 3.9 m, 0.3 m apart, on a 10 MHz timer (0.1 µs)', 'Spark ignition at the closed end; mixtures made by partial pressures, stoichiometric fuel-air at about 1 atm and 300 K'],
      theory: ['The local front speed between two probes is the spacing over the difference in arrival times:', { f: 'V = Δx / Δt' }, 'A flame ignited at a closed end pushes the unburnt gas ahead of it; the obstacles make that flow turbulent, which speeds up the flame further. The flame accelerates until it reaches about the speed of sound of the burnt gas and chokes (the choked or fast flame regime).', 'Transition to detonation needs the obstacle opening to be at least about one detonation cell wide (Peraldi, Knystautas and Lee, 1986):', { f: 'd / λ ≥ 1' }, 'Once it transits, the front overshoots the Chapman-Jouguet speed, then settles a few per cent below it because the obstacles take momentum and heat from the detonation. The run-up distance is taken here as the first probe pair whose average speed exceeds 0.9 D_CJ.'],
      procedure: ['Evacuate the tube and fill it with the mixture by partial pressures; let it mix.', 'Arm the timer and fire the spark at the closed end.', 'Record the arrival time at each probe.', 'Work out the speed between each pair of probes and plot it against the mid-point position.', 'Find the run-up distance and the mean speed over the last four probe pairs; compare it with the CJ speed.', 'Repeat with the other mixtures and relate the outcome to d/λ.'],
      viva: [['Why does the flame accelerate in an obstructed tube?', 'The expanding burnt gas pushes the unburnt gas ahead; flow through the obstacles becomes turbulent, which wrinkles the flame and increases its burning rate, which drives the flow faster: a feedback loop.'], ['What limits the choked flame speed?', 'The flow through the obstacles chokes, so the flame cannot run much faster than the sound speed of the burnt products, roughly half the CJ speed.'], ['Why does methane-air not detonate in this tube?', 'Its cell width, about 300 mm, is far larger than the 57 mm orifice, so d/λ is well below 1 and a detonation cannot propagate through the openings.'], ['Why is the measured detonation speed below the CJ value?', 'The obstacles extract momentum and heat from the reaction zone; the deficit grows as the cell width approaches the orifice size.'], ['Why is the speed found between probe pairs and not from a single probe?', 'A single arrival time gives position against time; speed is its slope, which needs at least two probes.']],
      controls: [{ id: 'mix', type: 'seg', label: 'Mixture', opts: MIX.map(m => [m.id, m.name]), def: 'H2' }],
      runKeys: ['mix'], button: 'Fire the tube', taken: 'Arrival times logged at all 13 probes.', recordMs: 1500, hint: 'Choose a mixture and fire the tube. Fire at least two mixtures to compare their run-up distances.', rigCaption: 'The tube with its orifice plates and probes',
      live: (B, s) => { const m = M0(s.mix); return { label: 'd/λ', value: num(d * 1000 / m.lam, 2), sub: `cell width λ ≈ ${m.lam} mm`, state: m.L ? 'transition expected' : 'no transition expected' }; },
      run, solve, label: s => M0(s.mix).name,
      table(R, Q, { c, f }) { const S = Q.S; return { head: ['Probe', 'x (m)', 'Arrival t (µs)', 'Mid-point (m)', 'Speed V (m/s)', 'V / D_CJ'],
        rows: R.rows.map((q, i) => [i + 1, f(q.x, 2), f(q.t, 1), i ? c(S[i - 1].xm, 2) : '–', i ? c(S[i - 1].v, 0) : '–', i ? c(S[i - 1].v / Q.Dcj, 3) : '–']), hl: 3,
        caption: `${M0(R.mix).name}, stoichiometric. Speeds are between a probe and the one before it. D_CJ = ${num(Q.Dcj, 1)} m/s from equilibrium (Cantera).` }; },
      results: (R, Q, { H }) => [['Run-up distance', Q.xd != null ? H(num(Q.xd, 2) + ' m') : H('no transition'), Q.xd != null ? `${num(Q.xd / TUBE.D, 0)} tube diameters` : 'choked flame to the end'], ['Final speed', H(num(Q.vend, 0) + ' m/s'), 'mean of the last four probe pairs'], ['Final speed / D_CJ', H(num(Q.ratio, 3)), Q.xd != null ? 'detonation with obstacle losses' : `choked flame, sound speed of products ≈ ${num(Q.cb, 0)} m/s`], ['d / λ', H(num(Q.dl, 2)), `orifice ${num(d * 1000, 1)} mm, λ ≈ ${M0(R.mix).lam} mm`]],
      asks(R, Q) { const out = [{ k: 'v', q: 'Speed between probes 6 and 7', u: 'm/s', a: Q.S[5].v, rel: 0.01, hint: 'V = (x₇ − x₆)/(t₇ − t₆), with t in seconds.' },
        { k: 'r', q: 'Final speed as a fraction of D_CJ', u: 'mean of the last four probe pairs', a: Q.ratio, abs: 0.01, hint: 'Average the speeds of pairs 9–10 to 12–13, then divide by the CJ speed in the caption.' }];
        if (Q.xd != null) out.push({ k: 'xd', q: 'Run-up distance to detonation', u: 'm, mid-point of the first pair above 0.9 D_CJ', a: Q.xd, abs: 0.02, hint: 'Find the first probe pair whose speed exceeds 0.9 × D_CJ; take the mid-point of that pair.' });
        return out; },
      graphs(R, Q, { all }) { const cols = { H2: COL().you, C2H4: COL().mdl, C3H8: COL().amb, CH4: COL().pub }, s1 = [], s2 = [];
        if (R) { const lt = R.rows[R.rows.length - 1]; s1.push({ k: 'line', c: COL().th, w: 1.2, dash: [4, 4], p: [[lt.x - 2.4, lt.t / 1000 - 2.4 / Q.Dcj * 1e3], [lt.x, lt.t / 1000]], lab: 'CJ slope through the last probe' }, { k: 'pt', c: cols[R.mix], p: [[0, 0]].concat(R.rows.map(q => [q.x, q.t / 1000])), lab: 'Your arrival times' }); }
        const seen = new Set(); all.forEach(o => { if (seen.has(o.s.mix)) return; seen.add(o.s.mix); s2.push({ k: 'line', c: cols[o.s.mix], w: 1.6, p: o.Q.S.map(q => [q.xm, q.v / o.Q.Dcj]), lab: M0(o.s.mix).name }); });
        s2.unshift({ k: 'line', c: COL().th, w: 1, dash: [6, 4], p: [[0, 1], [TUBE.L, 1]], lab: 'D_CJ' }, { k: 'line', c: COL().th, w: 1, dash: [2, 4], p: [[0, 0.52], [TUBE.L, 0.52]], lab: 'Sound speed of products' });
        return [{ h: 'Arrival time against position', xl: 'Distance from the spark x (m)', yl: 'Arrival time t (ms)', x0: true, y0: true, legB: true, legR: true, s: s1, cap: 'The front’s path in the x–t plane. Its slope is 1/V: steep while the flame is slow, then a straight line once it runs at constant speed.' },
          { h: 'Front speed along the tube', xl: 'Mid-point position (m)', yl: 'V / D_CJ', xr: [0, TUBE.L], yr: [0, 1.3], legB: true, s: s2, cap: 'Each mixture accelerates to the choked-flame speed; the sensitive ones jump past D_CJ and settle just below it. Methane-air, with d/λ far below 1, stays a choked flame.' }]; },
      record: (R, Q, { all }) => { const P = runFit(all); return { observations: P.length > 1 ? [{ caption: 'All mixtures fired', head: ['Mixture', 'λ (mm)', 'd/λ', 'Run-up distance (m)'], rows: P.map(p => [M0(p.id).name, p.lam, num(p.dl, 2), p.xd == null ? 'no transition' : num(p.xd, 2)]) }] : [],
        calc: [`V between probes 6 and 7 = 0.30 / (${num(R.rows[6].t, 1)} − ${num(R.rows[5].t, 1)}) µs = ${num(Q.S[5].v, 0)} m/s.`, `Mean of the last four pairs = ${num(Q.vend, 0)} m/s = ${num(Q.ratio, 3)} D_CJ.`, `d = D√(1 − BR) = ${num(d * 1000, 1)} mm; d/λ = ${num(Q.dl, 2)}.`],
        result: [Q.xd != null ? `${M0(R.mix).name}: transition to detonation ${num(Q.xd, 2)} m from the spark (${num(Q.xd / TUBE.D, 0)} diameters); final speed ${num(Q.vend, 0)} m/s, ${num((1 - Q.ratio) * 100, 1)}% below D_CJ.` : `${M0(R.mix).name}: no transition in ${TUBE.L} m; the front stays a choked flame at ${num(Q.vend, 0)} m/s, ${num(Q.vend / Q.cb, 2)} times the estimated sound speed of the products.`],
        conclusion: ['The flame accelerates over the first metre and chokes near the sound speed of the burnt gas.', 'Mixtures with d/λ above 1 transit to detonation, and the more sensitive the mixture, the shorter the run-up distance.'], errors: ['Probe timing scatter of about 1.5 µs, which matters most between closely spaced fast arrivals.', 'Speeds are averages over 0.3 m and smear the sharp overshoot at transition.', 'The front-speed model follows published regimes; real run-up distances vary from shot to shot.'] }; } }
  },
  checks() { const B = bench('CHECK'), out = [];
    out.push(['CJ speed, stoichiometric hydrogen-air', '1968 m/s', num(CJ('H2'), 1) + ' m/s', 'Caltech SDToolbox; this lab’s Cantera data']);
    out.push(['Orifice diameter, blockage 0.43, 76 mm bore', '57.4 mm', num(d * 1000, 1) + ' mm', 'd = D√(1 − BR)']);
    const R = run(B, { mix: 'CH4' }), Q = solve(R); out.push(['Methane-air transits? (d/λ ≈ 0.19)', 'no', Q.xd == null ? 'no' : 'yes', 'Peraldi, Knystautas and Lee 1986: d/λ ≥ 1']);
    const R2 = run(B, { mix: 'H2' }), Q2 = solve(R2), L = MIX[0].L * B.fl[0]; out.push(['Run-up distance from the probes, hydrogen-air', num(L, 2) + ' m in the model, ± 0.3 m probe spacing', num(Q2.xd, 2) + ' m (pair mid-point)', 'first pair above 0.9 D_CJ']);
    out.push(['Choked flame speed / D_CJ, methane-air', 'about 0.5', num(Q.ratio, 2), 'Ciccarelli and Dorofeev 2008, choked regime']);
    return out; },
  checkNote: 'CJ speeds are exact equilibrium values; the speed history along the tube is a model of the published regimes, so the checks confirm the measurement method recovers it.'
});
function COL() { return V.COL; }
V.labs[V.labs.length - 1].exps.tube.draw = draw;
})();
