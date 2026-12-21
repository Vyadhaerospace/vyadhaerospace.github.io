/* Orbit lab: the university experiment. Kepler's third law and Earth's gravitational parameter from satellite tracking:
   five satellites in circular orbits from 400 km to 20,000 km. For each, the ascending-node crossing times logged by its
   on-board GPS receiver over several revolutions give the period, and the station's tracking radar (slant range and
   elevation at closest approach) gives the altitude. The data include Earth's J2 effect on the nodal period, as real
   tracking data do, so the recovered μ is a little off the textbook value. Built on the lab kit (labkit.js). */
(function () {
'use strict';
const V = window.VLK, { num, sig, read, lsq } = V, MU = 3.986004418e14, RE = 6378.137, J2 = 1.08263e-3, D2R = Math.PI / 180;
const SATS = [
  { id: 'A', name: 'Satellite A (crewed station class)', h: 410, dh: 25, i: 51.6, revs: [0, 1, 2, 3, 15, 16], els: [74, 41, 23], sr: 0.25, st: 0.5 },
  { id: 'B', name: 'Satellite B (Sun-synchronous imager)', h: 786, dh: 35, i: 98.6, revs: [0, 1, 2, 13, 14, 15], els: [81, 47, 26], sr: 0.3, st: 0.5 },
  { id: 'C', name: 'Satellite C (polar data relay)', h: 1200, dh: 60, i: 87.9, revs: [0, 1, 2, 12, 13, 14], els: [70, 44, 28], sr: 0.4, st: 0.5 },
  { id: 'D', name: 'Satellite D (medium-orbit broadband)', h: 8060, dh: 80, i: 25.0, revs: [0, 1, 2, 3, 4, 5], els: [72, 50, 33], sr: 0.6, st: 0.5 },
  { id: 'E', name: 'Satellite E (navigation, medium orbit)', h: 20180, dh: 150, i: 55.0, revs: [0, 1, 2, 3, 4], els: [77, 52, 31], sr: 1.0, st: 0.5 },
];
const S0 = id => SATS.find(x => x.id === id);
const kep = a => 2 * Math.PI * Math.sqrt((a * 1e3) ** 3 / MU);                               /* s, a in km */
const nodal = (a, i) => kep(a) * (1 - 1.5 * J2 * (RE / a) ** 2 * (4 * Math.cos(i * D2R) ** 2 - 1)); /* circular orbit with J2 */
const rangeOf = (h, el) => { const s = Math.sin(el * D2R); return -RE * s + Math.sqrt(RE * RE * s * s + h * h + 2 * RE * h); };
const altOf = (rho, el) => Math.sqrt(RE * RE + rho * rho + 2 * RE * rho * Math.sin(el * D2R)) - RE;
const muF = (m, d = 4) => num(m / 1e14, d) + ' × 10¹⁴';
const clock = t => { const d = Math.floor(t / 86400), s = t - d * 86400, hh = Math.floor(s / 3600), mm = Math.floor((s % 3600) / 60), ss = s % 60; return `Day ${d + 1}, ${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:${ss.toFixed(1).padStart(4, '0')}`; };

function bench(roll) {
  const r = V.rng(V.h32('orb|' + roll));
  return { roll, h: SATS.map(x => x.h + x.dh * (r() - 0.5) * 2), t0: SATS.map(() => 3600 * (1 + 9 * r())), del: SATS.map(() => (r() - 0.5) * 6) };
}
function run(B, s) {
  const k = SATS.findIndex(x => x.id === s.sat), S = SATS[k], h = B.h[k], a = RE + h, T = nodal(a, S.i), key = B.roll + '|orb|' + s.sat;
  const rows = S.revs.map((n, j) => { const t = read(B.t0[k] + n * T, S.st, 0.1, key + '|t' + j); const el = j < S.els.length ? S.els[j] + B.del[k] * (1 - j / 3) : null;
    return { n, t, el: el == null ? null : read(el, 0.05, 0.01, key + '|e' + j), rho: el == null ? null : read(rangeOf(h, el), S.sr, 0.01, key + '|r' + j) }; });
  return { sat: s.sat, rows, i: S.i };
}
function solve(R) {
  const f = lsq(R.rows.map(q => [q.n, q.t])), T = f.m, hs = R.rows.filter(q => q.rho != null).map(q => altOf(q.rho, q.el)), h = hs.reduce((p, x) => p + x, 0) / hs.length, a = RE + h;
  return { T, h, hs, a, mu: 4 * Math.PI ** 2 * (a * 1e3) ** 3 / T ** 2, r2: f.r2 };
}
function kepFit(all) { const seen = new Set(), pts = []; all.forEach(o => { if (seen.has(o.s.sat)) return; seen.add(o.s.sat); pts.push([o.Q.a, o.Q.T]); }); if (pts.length < 3) return null; const as = pts.map(q => q[0]); if (Math.max(...as) / Math.min(...as) < 1.8) return null;   /* low orbits alone span too little radius: J2 would swamp the slope */
  const f = lsq(pts.map(([a, T]) => [Math.log10(a), Math.log10(T)])); const mu = (4 * Math.PI ** 2 * 1e9) / 10 ** (2 * f.c) ; return { n: f.m, f, pts, mu: f.m ? mu : null, muFix: pts.reduce((p, [a, T]) => p + 4 * Math.PI ** 2 * (a * 1e3) ** 3 / T ** 2, 0) / pts.length }; }

function draw(g, W, H, X) {
  const { K, s, B, t, MOB } = X, k = SATS.findIndex(x => x.id === s.sat), S = SATS[k], h = B.h[k];
  const sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#07090D'); sky.addColorStop(0.7, '#141B26'); sky.addColorStop(1, '#1C2633'); g.fillStyle = sky; g.fillRect(0, 0, W, H);
  const rs = V.rng(7); for (let i = 0; i < 140; i++) { const x = rs() * W, y = rs() * H * 0.78, b = 0.25 + 0.6 * rs() * (0.75 + 0.25 * Math.sin(t * 2 + i)); g.fillStyle = `rgba(236,232,225,${b.toFixed(2)})`; g.fillRect(x, y, rs() < 0.1 ? 2 : 1.2, rs() < 0.1 ? 2 : 1.2); }
  const gy = H * (MOB ? 0.6 : 0.8); g.fillStyle = '#0E1115'; g.beginPath(); g.moveTo(0, gy); for (let x = 0; x <= W; x += 20) g.lineTo(x, gy - 10 * Math.sin(x / 90) - 6 * Math.sin(x / 37)); g.lineTo(W, H); g.lineTo(0, H); g.fill();
  /* the pass: elevation rises to the pass maximum and falls, while the satellite crosses the sky */
  const p = ((t * (S.id === 'E' ? 0.025 : 0.06)) % 1.15), q = Math.min(1, p), elMax = S.els[0] + B.del[k], el = Math.max(0, elMax * Math.sin(Math.PI * q)), az = -80 + 160 * q;
  const cx = W * (MOB ? 0.5 : 0.36), R0 = Math.min(W * (MOB ? 0.44 : 0.3), gy * 0.9), sx = cx + R0 * Math.sin(az * D2R) * Math.cos(el * D2R), sy = gy - R0 * Math.sin(el * D2R) * 0.95;
  g.strokeStyle = 'rgba(232,163,61,.28)'; g.setLineDash([4, 6]); g.lineWidth = 1.2; g.beginPath(); for (let u = 0; u <= 1.0001; u += 0.02) { const e = elMax * Math.sin(Math.PI * u), a2 = -80 + 160 * u, x = cx + R0 * Math.sin(a2 * D2R) * Math.cos(e * D2R), y = gy - R0 * Math.sin(e * D2R) * 0.95; u ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); g.setLineDash([]);
  if (p <= 1) { g.fillStyle = '#F2C27A'; g.beginPath(); g.arc(sx, sy, 3.2, 0, 7); g.fill(); g.strokeStyle = 'rgba(242,194,122,.5)'; g.lineWidth = 1; g.beginPath(); g.moveTo(sx - 9, sy); g.lineTo(sx + 9, sy); g.stroke(); }
  /* the tracking dish points at the satellite */
  const dx = cx, dy = gy + (MOB ? 6 : 4), ang = Math.atan2(-(sy - dy), sx - dx);
  g.fillStyle = '#2A3038'; g.fillRect(dx - 7, dy - 18, 14, 22); g.fillRect(dx - 22, dy + 2, 44, 6);
  g.save(); g.translate(dx, dy - 20); g.rotate(-ang + Math.PI / 2); g.fillStyle = '#C9C4BA'; g.beginPath(); g.ellipse(0, 0, 26, 8, 0, Math.PI, 0); g.fill(); g.strokeStyle = '#8C877E'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(-18, -2); g.lineTo(0, -20); g.lineTo(18, -2); g.stroke(); g.restore();
  if (p <= 1) { g.strokeStyle = 'rgba(127,181,163,.35)'; g.lineWidth = 1; g.setLineDash([2, 5]); g.beginPath(); g.moveTo(dx, dy - 20); g.lineTo(sx, sy); g.stroke(); g.setLineDash([]); }
  /* the panel */
  const px = MOB ? W * 0.05 : W * 0.68, py = MOB ? gy + 20 : H * 0.1, pw = MOB ? W * 0.9 : W * 0.28;
  g.fillStyle = 'rgba(20,23,27,.94)'; g.fillRect(px, py, pw, MOB ? H - gy - 30 : H * 0.78); g.strokeStyle = '#3A3F46'; g.lineWidth = 2; g.strokeRect(px, py, pw, MOB ? H - gy - 30 : H * 0.78);
  K.text(S.name, px + 16, py + 22, { size: 13, c: '#ECE8E1' });
  const lw = MOB ? (pw - 48) / 2 : pw - 32, rho = p <= 1 ? rangeOf(h, el) : null;
  K.lcd(px + 16, py + (MOB ? 62 : 54), lw, p <= 1 && el > 0.5 ? num(rho, 1) + ' km' : 'no track', 'Radar slant range', { h: 34 });
  K.lcd(MOB ? px + 32 + lw : px + 16, MOB ? py + 62 : py + 118, lw, p <= 1 ? num(el, 2) + '°' : '–', 'Antenna elevation', { h: 34 });
  if (!MOB) K.lcd(px + 16, py + 182, lw, `incl. ${num(S.i, 1)}°`, 'Catalogue inclination', { h: 34 });
}

V.lab({
  key: 'orb', title: 'Orbit Lab', heading: 'University lab experiment',
  intro: 'An orbital mechanics experiment from real tracking data: time five satellites over several revolutions, range them with the station radar, and test Kepler’s third law. Your roll number gives you your own orbits and your own instrument scatter.',
  bench, benchText: B => `<span>Station <b>tracking radar, 0.01 km and 0.01° resolution</b></span><span>Earth <b>R = ${RE} km</b></span><span>Timing <b>on-board GPS, 0.1 s</b></span>`,
  exps: {
    kep: { guide: { setup: 'Choose a satellite. Its tracking log gives the times it crosses the equator northbound and the radar readings at three passes.', watch: 'The dish follows a pass across the sky; the panel shows the slant range and elevation the radar reads.', graphs: 'Track three or more satellites, including D or E: the second graph tests Kepler’s third law across all of them.' },
      sfx: { start: 'click', end: 'beep' },
      no: 1, short: 'Kepler’s third law from tracking', title: 'Orbital period, altitude and Earth’s gravitational parameter from satellite tracking',
      aim: 'To find the orbital period and altitude of several satellites from tracking data, to test Kepler’s third law, T² ∝ a³, and to find Earth’s gravitational parameter μ.',
      apparatus: ['Ground station tracking radar: slant range (0.01 km) and antenna elevation (0.01°) at closest approach', 'Ascending-node crossing times from each satellite’s on-board GPS receiver, downlinked to the station (0.1 s)', 'Satellite catalogue: revolution numbers and orbit inclinations', 'Five satellites in near-circular orbits from about 400 km to 20,000 km altitude'],
      theory: ['For a circular orbit of radius a around a body of gravitational parameter μ = GM, gravity provides the centripetal force, which gives Kepler’s third law:', { f: 'T = 2π √(a³ / μ)' }, 'The period is the slope of the crossing time against the revolution number. The altitude comes from the radar geometry, with R the Earth radius, ρ the slant range and ε the elevation:', { f: '(R + h)² = R² + ρ² + 2 R ρ sin ε' }, 'so a = R + h and μ = 4π² a³ / T². Over several satellites, log T against log a is a straight line of slope 3/2.', 'Real tracking measures the nodal period, between equator crossings. Earth’s oblateness (J2) shifts it from the Kepler period by up to about 0.1% in low orbit, which is visible in a careful result.'],
      procedure: ['Choose a satellite and log its node crossing times and revolution numbers.', 'Record the radar slant range and elevation at closest approach on three passes.', 'Fit a straight line to crossing time against revolution number; the slope is the period T.', 'Work out the altitude from each radar pass and average them; a = R + h.', 'Work out μ = 4π² a³ / T².', 'Repeat for at least three satellites, including one in medium orbit, plot log T against log a and find the slope.'],
      viva: [['Why is the period found from a line through many revolutions rather than from one?', 'The timing error of each crossing is fixed, so spreading it over many revolutions makes the error in the period much smaller.'], ['Why do the revolution numbers jump, for example from 3 to 15?', 'A low satellite is above a given station only on some revolutions, because Earth turns under the orbit; the gaps cost nothing if the revolution count is known.'], ['Why does the satellite with the highest orbit have the longest period, though it moves slowest?', 'Both effects add up: its path is longer and its speed, √(μ/a), is lower, so T grows as a^{3/2}.'], ['What is J2 and how does it affect this experiment?', 'J2 measures Earth’s equatorial bulge. It makes the time between equator crossings differ slightly from the Kepler period, depending on inclination, so μ from low orbits is off by up to about 0.2%.'], ['How could you find μ without knowing the Earth radius?', 'Measure the orbit radius directly, for example by ranging from two stations, or use the slope and intercept of log T against log a found from differences in altitude.']],
      controls: [{ id: 'sat', type: 'seg', label: 'Satellite', opts: SATS.map(x => [x.id, x.id]), def: 'A' }],
      runKeys: ['sat'], button: 'Log the tracking data', taken: 'Node crossings and radar passes logged.', recordMs: 1600, hint: 'Choose a satellite and log its tracking data. Track at least three, including D or E, to test Kepler’s third law.', rigCaption: 'The station radar following a pass',
      live: (B, s) => { const k = SATS.findIndex(x => x.id === s.sat), S = SATS[k]; return { label: 'Pass', value: `max ${num(S.els[0] + B.del[k], 1)}°`, sub: `inclination ${num(S.i, 1)}°`, state: S.name.replace(/^Satellite . \(|\)$/g, '') }; },
      run, solve, label: s => S0(s.sat).name,
      table(R, Q, { c, f }) { const t0 = R.rows[0].t; return { head: ['Rev', 'Node crossing (UTC)', 't − t₀ (s)', 'Slant range ρ (km)', 'Elevation ε (°)', 'Altitude h (km)'],
        rows: R.rows.map(q => [q.n, clock(q.t), c(q.t - t0, 1), q.rho == null ? '–' : f(q.rho, 2), q.el == null ? '–' : f(q.el, 2), q.rho == null ? '–' : c(altOf(q.rho, q.el), 2)]), hl: 2,
        caption: `${S0(R.sat).name}, inclination ${num(R.i, 1)}°. Radar readings at closest approach on three passes. R = ${RE} km.` }; },
      results: (R, Q, { H, all }) => { const N = kepFit(all); return [['Period T', H(num(Q.T, 1) + ' s'), `${num(Q.T / 60, 2)} min`], ['Altitude h', H(num(Q.h, 1) + ' km'), 'mean of three radar passes'], ['μ from this satellite', H(muF(Q.mu) + ' m³/s²'), `${num((Q.mu / MU - 1) * 100, 2)}% from 3.986 × 10¹⁴`], ['Kepler exponent', N ? H(num(N.n, 3)) : 'track 3 satellites, one of them D or E', N ? `from ${N.pts.length} satellites` : '']]; },
      asks(R, Q, { all }) { const out = [{ k: 'T', q: 'Orbital period T', u: 's, from the slope of t against revolution number', a: Q.T, abs: 1.0, hint: 'Least-squares slope of crossing time against revolution number, or (t_last − t_first)/(n_last − n_first).' },
        { k: 'h', q: 'Mean altitude h', u: 'km, from the three radar passes', a: Q.h, abs: 1.5, rel: 0.001, hint: 'h = √(R² + ρ² + 2Rρ sin ε) − R for each pass, then average.' },
        { k: 'mu', q: 'Earth’s gravitational parameter μ', u: 'm³/s², from this satellite', a: Q.mu, rel: 0.004, hint: 'μ = 4π² a³ / T², with a = (R + h) × 1000 m.' }];
        const N = kepFit(all); if (N) out.push({ k: 'n', q: 'Slope of log T against log a', u: `from ${N.pts.length} satellites`, a: N.n, abs: 0.006, hint: 'Fit a straight line to log₁₀T against log₁₀a; Kepler predicts 1.5.' });
        return out; },
      graphs(R, Q, { all }) { const t0 = R ? R.rows[0].t : 0, P = R ? R.rows.map(q => [q.n, (q.t - t0) / 3600]) : [];
        const N = kepFit(all), s2 = []; const al = [6500, 27500]; s2.push({ k: 'line', c: COL().mdl, w: 1.5, dash: [6, 4], p: Array.from({ length: 30 }, (_, i) => { const a = al[0] * (al[1] / al[0]) ** (i / 29); return [a, kep(a) / 3600]; }), lab: 'Kepler, μ = 3.986 × 10¹⁴ m³/s²' });
        const seen = new Set(); all.forEach(o => { if (seen.has(o.s.sat)) return; seen.add(o.s.sat); s2.push({ k: o.s.sat === (R && R.sat) ? 'pt' : 'o', c: COL().you, p: [[o.Q.a, o.Q.T / 3600]], lab: seen.size === 1 ? 'Your satellites' : undefined }); });
        return [{ h: 'Node crossing time against revolution number', xl: 'Revolution number', yl: 't − t₀ (hours)', x0: true, y0: true, legB: true, s: R ? [{ k: 'line', c: COL().mdl, w: 1.4, dash: [5, 4], p: [[0, 0], [P[P.length - 1][0], Q.T * P[P.length - 1][0] / 3600]], lab: `Slope T = ${num(Q.T, 1)} s` }, { k: 'pt', c: COL().you, p: P, lab: 'Your crossings' }] : [], cap: 'The crossings lie on a straight line whose slope is the period. The gap in revolution numbers is where the satellite was out of sight of the station.' },
          { h: 'Kepler’s third law', xl: 'Orbit radius a (km)', yl: 'Period T (hours)', logx: true, logy: true, xr: al, yr: [1.2, 14], legB: true, s: s2, cap: N ? `On log scales the satellites lie on a line of slope ${num(N.n, 3)}; Kepler predicts exactly 1.5.` : 'Track three or more satellites, including D or E, to see the line of slope 1.5. Low orbits alone span too small a range of radius.' }]; },
      record: (R, Q, { all }) => { const N = kepFit(all); return { observations: N ? [{ caption: 'All satellites tracked', head: ['Satellite', 'a (km)', 'T (s)', 'μ (m³/s²)'], rows: N.pts.map(([a, T]) => ['', num(a, 1), num(T, 1), muF(4 * Math.PI ** 2 * (a * 1e3) ** 3 / T ** 2)]) }] : [],
        calc: [`Least squares t = t₀ + T n: T = ${num(Q.T, 2)} s (R² = ${num(Q.r2, 7)}).`, `Altitudes from the radar: ${Q.hs.map(x => num(x, 2)).join(', ')} km; mean h = ${num(Q.h, 2)} km; a = ${num(Q.a, 2)} km.`, `μ = 4π² a³ / T² = ${muF(Q.mu)} m³/s².`].concat(N ? [`log₁₀T = ${num(N.n, 4)} log₁₀a + (${num(N.f.c, 4)}).`] : []),
        result: [`Period ${num(Q.T, 1)} s and altitude ${num(Q.h, 1)} km for ${S0(R.sat).name}; μ = ${muF(Q.mu, 3)} m³/s², ${num((Q.mu / MU - 1) * 100, 2)}% from the accepted 3.986 × 10¹⁴ m³/s².`].concat(N ? [`Kepler exponent ${num(N.n, 3)} from ${N.pts.length} satellites (theory 1.5).`] : []),
        conclusion: ['The crossing times lie on a straight line, so the orbit period is constant over the tracking window.', 'Period grows as the orbit radius to the power 1.5, as Kepler’s third law predicts.'], errors: ['Earth’s oblateness (J2) makes the nodal period differ from the Kepler period by up to about 0.1% in low orbit.', 'Orbits taken as circular; a small eccentricity makes the altitude depend on where the pass occurs.', 'Radar range and elevation scatter, and atmospheric refraction at low elevation.'] }; } }
  },
  checks() { const B = bench('CHECK'), out = [];
    out.push(['Kepler period at 400 km', '92.56 min', num(kep(RE + 400) / 60, 2) + ' min', 'T = 2π√(a³/μ), μ = 3.986004 × 10¹⁴ m³/s²']);
    out.push(['Radar geometry: zenith pass', 'ρ = h', num(rangeOf(500, 90), 3) + ' km at h = 500 km', '(R + h)² = R² + ρ² + 2Rρ sin ε']);
    const all = SATS.map(x => { const s = { sat: x.id }, R = run(B, s); return { s, R, Q: solve(R) }; }), N = kepFit(all);
    out.push(['Kepler exponent from five satellites', '1.5', num(N.n, 4), 'Kepler’s third law']);
    out.push(['μ from the 20,000 km satellite (J2 negligible)', '3.9860 × 10¹⁴', muF(all[4].Q.mu), 'Vallado, Fundamentals of Astrodynamics']);
    out.push(['J2 shift of the nodal period, 400 km, 51.6°', '−0.08%', num((nodal(RE + 400, 51.6) / kep(RE + 400) - 1) * 100, 3) + '%', 'Vallado §9.6, secular J2 rates']);
    return out; },
  checkNote: 'The orbits are exact two-body circles with Earth’s J2 effect on the nodal period added, and the radar geometry is the spherical-Earth relation; the checks confirm the method recovers Kepler’s law and μ.'
});
function COL() { return V.COL; }
V.labs[V.labs.length - 1].exps.kep.draw = draw;
})();
