/* Supersonic inlet lab: the university high-speed aerodynamics experiments on a blowdown supersonic wind tunnel.
   1. Flow past a wedge: shock angle from a Schlieren photograph and wedge surface pressure, against oblique-shock theory.
   2. Calibration of the test section with a pitot probe and wall static taps: Mach number from the isentropic relation
      and from the Rayleigh pitot formula. Built on the lab kit (labkit.js). */
(function () {
'use strict';
const V = window.VLK, { num, sig, read, lsq } = V, GA = 1.4, D2R = Math.PI / 180;
const BLOCKS = [[1.6, 'M 1.6 block'], [2.0, 'M 2.0 block'], [2.5, 'M 2.5 block']];
const WEDGES = [5, 8, 10, 12, 15, 18, 20, 25];
const XS = [0, 25, 50, 75, 100, 125, 150, 175, 200];
/* ---------- gas dynamics ---------- */
const pp0 = M => (1 + (GA - 1) / 2 * M * M) ** (-GA / (GA - 1));
const Mfp = r => Math.sqrt(2 / (GA - 1) * (r ** (-(GA - 1) / GA) - 1));   /* Mach from p/p0 */
const thetaOf = (M, b) => Math.atan(2 / Math.tan(b) * (M * M * Math.sin(b) ** 2 - 1) / (M * M * (GA + Math.cos(2 * b)) + 2));
function betaOf(M, th) { /* weak solution, radians; NaN if detached */ const mu = Math.asin(1 / M); let bm = mu, tm = 0; for (let b = mu; b < Math.PI / 2; b += 0.0005) { const t = thetaOf(M, b); if (t > tm) { tm = t; bm = b; } }
  if (th > tm) return NaN; let lo = mu, hi = bm; for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (thetaOf(M, m) < th) lo = m; else hi = m; } return (lo + hi) / 2; }
const thetaMax = M => { let tm = 0; for (let b = Math.asin(1 / M); b < Math.PI / 2; b += 0.0005) tm = Math.max(tm, thetaOf(M, b)); return tm; };
const Mfromtb = (th, b) => Math.sqrt(2 * (1 / Math.tan(b) + Math.tan(th)) / (Math.sin(2 * b) - Math.tan(th) * (GA + Math.cos(2 * b))));
const p21 = (M, b) => 1 + 2 * GA / (GA + 1) * (M * M * Math.sin(b) ** 2 - 1);
const pitot = M => (((GA + 1) * M * M / 2) ** (GA / (GA - 1))) / ((2 * GA * M * M / (GA + 1) - (GA - 1) / (GA + 1)) ** (1 / (GA - 1)));   /* p02/p1 */
const Mpitot = r => { let lo = 1, hi = 6; for (let i = 0; i < 80; i++) { const m = (lo + hi) / 2; if (pitot(m) < r) lo = m; else hi = m; } return (lo + hi) / 2; };

function bench(roll) { const r = V.rng(V.h32('sst|' + roll)), dev = s => 1 + s * (r() - 0.5) * 2;
  return { roll, Mf: BLOCKS.map(() => dev(0.015)), ph: r() * 6.28, wav: 0.008 + 0.008 * r(), p0: 300 * dev(0.03), pt: 0.98 + 0.015 * r(), z: 0.4 * (r() - 0.5) * 2 }; }
const Mtest = (B, Mb) => Mb * B.Mf[BLOCKS.findIndex(b => b[0] === Mb)];
const Mx = (B, Mb, x) => Mtest(B, Mb) * (1 + B.wav * Math.sin(2 * Math.PI * x / 85 + B.ph) - 0.006 * Math.max(0, x - 150) / 50);
/* ---------- 1. wedge ---------- */
function run1(B, s) { const M = Mx(B, s.M, 100), key = B.roll + '|wedge|' + s.M, p0 = read(B.p0, 0.6, 1, key + '|p0'), p1t = B.p0 * pp0(M);
  const rows = WEDGES.map(w => { const b = betaOf(M, w * D2R), att = isFinite(b);
    return { w, att, beta: att ? read(b / D2R + B.z, 0.35, 0.5, key + '|b' + w) : NaN, p1: read(p1t, 0.15, 0.1, key + '|p1' + w), p2: att ? read(p1t * p21(M, b), 0.25, 0.1, key + '|p2' + w) : read(p1t * pitot(M) * 0.92, 0.4, 0.1, key + '|p2' + w) };   /* behind a bow shock the tap sees nearly the pitot pressure */ });
  return { rows, p0, M: s.M }; }
function solve1(R) { const rows = R.rows.map(q => { if (!q.att) return { w: q.w, att: false }; const th = q.w * D2R, b = q.beta * D2R, M1 = Mfromtb(th, b); return { w: q.w, att: true, M1, pt: p21(M1, b), pm: q.p2 / q.p1, Mi: Mfp(q.p1 / R.p0) }; });
  const at = rows.filter(q => q.att), Mmean = at.reduce((a, q) => a + q.M1, 0) / at.length, Mi = R.rows.reduce((a, q) => a + Mfp(q.p1 / R.p0), 0) / R.rows.length; return { rows, Mmean, Mi, tmax: thetaMax(Mi) / D2R }; }
/* ---------- 2. calibration ---------- */
function run2(B, s) { const key = B.roll + '|cal|' + s.M, p0 = read(B.p0, 0.6, 1, key + '|p0');
  const rows = XS.map(x => { const M = Mx(B, s.M, x), p = B.p0 * pp0(M); return { x, p: read(p, 0.15, 0.1, key + '|p' + x), p02: read(p * pitot(M) * B.pt ** 0.15, 0.3, 0.1, key + '|q' + x) }; });
  return { rows, p0, M: s.M }; }
function solve2(R) { const rows = R.rows.map(q => ({ x: q.x, Mi: Mfp(q.p / R.p0), Mp: Mpitot(q.p02 / q.p), rec: q.p02 / R.p0 })); const Mm = rows.reduce((a, q) => a + q.Mp, 0) / rows.length, sd = Math.sqrt(rows.reduce((a, q) => a + (q.Mp - Mm) ** 2, 0) / rows.length); return { rows, Mm, sd, Mim: rows.reduce((a, q) => a + q.Mi, 0) / rows.length }; }

/* ---------- Schlieren drawing ---------- */
function schlieren(g, W, H, X, mode) {
  const { K, s, B, t, MOB } = X; const M = Mx(B, s.M, 100), top = H * 0.16, bot = H * 0.84, x0 = W * 0.04, x1 = W * (MOB ? 0.96 : 0.72);
  const bg = g.createLinearGradient(x0, 0, x1, 0); bg.addColorStop(0, '#5C6670'); bg.addColorStop(1, '#6E7882'); g.fillStyle = '#1F2226'; g.fillRect(0, 0, W, H); g.fillStyle = bg; g.fillRect(x0, top, x1 - x0, bot - top);
  /* circular Schlieren field of view */ g.save(); g.beginPath(); g.arc((x0 + x1) / 2, (top + bot) / 2, Math.min(x1 - x0, bot - top) * 0.62, 0, 7); g.clip();
  g.fillStyle = '#7B858F'; g.fillRect(x0, top, x1 - x0, bot - top);
  for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(${i % 2 ? 255 : 0},${i % 2 ? 255 : 0},${i % 2 ? 255 : 0},0.025)`; g.fillRect(x0, top + (i * 37 + t * 30) % (bot - top), x1 - x0, 6); }
  const cy = (top + bot) / 2, sc = (x1 - x0) / 300;
  if (mode === 1) { const w = s.w * D2R, b = betaOf(M, w), le = x0 + (x1 - x0) * 0.32, len = 110 * sc;
    if (isFinite(b)) { [-1, 1].forEach(sg => { g.strokeStyle = sg > 0 ? 'rgba(20,20,24,.85)' : 'rgba(250,250,255,.85)'; g.lineWidth = 3; g.beginPath(); g.moveTo(le, cy); g.lineTo(le + Math.cos(b) * 900, cy + sg * Math.sin(b) * 900); g.stroke(); });
      /* expansion fans at the shoulders */ const sx = le + len, sy = Math.tan(w) * len; for (let k = 0; k < 7; k++) { const a = b + w + k * 0.05; [-1, 1].forEach(sg => { g.strokeStyle = `rgba(${sg < 0 ? '20,20,24' : '250,250,255'},${0.35 - k * 0.04})`; g.lineWidth = 2; g.beginPath(); g.moveTo(sx, cy + sg * sy); g.lineTo(sx + Math.cos(Math.asin(1 / M) + k * 0.06) * 300, cy + sg * (sy + Math.sin(Math.asin(1 / M) + k * 0.06) * 300)); g.stroke(); }); } }
    else { g.strokeStyle = 'rgba(20,20,24,.9)'; g.lineWidth = 3.5; g.beginPath(); for (let k = -1; k <= 1.0001; k += 0.05) { const yy = cy + k * 160 * sc, xx = le - 14 * sc + 45 * sc * k * k; k === -1 ? g.moveTo(xx, yy) : g.lineTo(xx, yy); } g.stroke(); }
    g.fillStyle = '#16181C'; g.beginPath(); g.moveTo(le, cy); g.lineTo(le + len, cy - Math.tan(w) * len); g.lineTo(le + len + 60 * sc, cy - Math.tan(w) * len); g.lineTo(le + len + 60 * sc, cy + Math.tan(w) * len); g.lineTo(le + len, cy + Math.tan(w) * len); g.closePath(); g.fill(); g.fillRect(le + len + 60 * sc, cy - 4, 400, 8);
    if (!X.recording && isFinite(b)) { g.strokeStyle = 'rgba(245,196,106,.85)'; g.lineWidth = 1.5; g.beginPath(); g.arc(le, cy, 90 * sc, -b, 0); g.stroke(); K.text('β', le + 96 * sc * Math.cos(b / 2), cy - 96 * sc * Math.sin(b / 2), { size: 16, c: '#F5C46A' }); } }
  else { /* calibration: pitot probe on the traverse */ const px = x0 + (x1 - x0) * (0.12 + 0.76 * (s.x / 200)); for (let k = 0; k < 12; k++) { const mu = Math.asin(1 / Mx(B, s.M, k * 18)); g.strokeStyle = 'rgba(30,30,36,.12)'; g.lineWidth = 2; g.beginPath(); const xx = x0 + k * (x1 - x0) / 11; g.moveTo(xx, top); g.lineTo(xx + (bot - top) / Math.tan(mu), bot); g.stroke(); }
    g.strokeStyle = 'rgba(20,20,24,.85)'; g.lineWidth = 2.5; g.beginPath(); for (let k = -1; k <= 1.0001; k += 0.05) { const yy = cy + k * 30, xx = px - 7 + 14 * k * k; k === -1 ? g.moveTo(xx, yy) : g.lineTo(xx, yy); } g.stroke();
    g.fillStyle = '#16181C'; g.fillRect(px, cy - 3, 500, 6); g.beginPath(); g.arc(px, cy, 3, 0, 7); g.fill(); }
  g.restore();
  g.fillStyle = '#3A3F46'; g.fillRect(x0, top - 14, x1 - x0, 14); g.fillRect(x0, bot, x1 - x0, 14);
  K.text(mode === 1 ? `Schlieren view, knife edge vertical · ${num(s.M, 1)} block, wedge half-angle ${s.w}°` : `Pitot probe at x = ${s.x} mm · ${num(s.M, 1)} block`, x0, bot + 36, { size: 13 });
  if (!MOB) { const p1 = B.p0 * pp0(M); K.lcd(W * 0.76, H * 0.2, 240, num(B.p0, 0) + ' kPa', 'Settling chamber p₀'); K.lcd(W * 0.76, H * 0.4, 240, num(mode === 1 ? p1 : B.p0 * pp0(Mx(B, s.M, s.x)), 1) + ' kPa', 'Wall static p');
    const p2 = mode === 1 ? (isFinite(betaOf(M, s.w * D2R)) ? p1 * p21(M, betaOf(M, s.w * D2R)) : NaN) : B.p0 * pp0(Mx(B, s.M, s.x)) * pitot(Mx(B, s.M, s.x)); K.lcd(W * 0.76, H * 0.6, 240, isFinite(p2) ? num(p2, 1) + ' kPa' : 'bow shock', mode === 1 ? 'Wedge surface tap p₂' : 'Pitot p₀₂'); }
}

V.lab({
  key: 'sst', title: 'Supersonic Wind Tunnel', heading: 'University high-speed aerodynamics experiments',
  intro: 'Two experiments of the B.Tech high-speed aerodynamics laboratory on a blowdown supersonic wind tunnel with interchangeable nozzle blocks: a wedge in the Schlieren system, and a pitot calibration of the test section. Readings for your own roll number.',
  bench, benchText: B => `<span>Tunnel <b>blowdown, 100 × 100 mm test section</b></span><span>Nozzle blocks <b>M 1.6, 2.0, 2.5</b></span><span>Supply <b>about 300 kPa abs</b></span><span>Gas <b>dry air, γ = 1.4</b></span>`,
  exps: {
    wedge: { guide: { setup: 'Choose a nozzle block. The wedge buttons only change the live picture; the run photographs every wedge.', watch: 'This is the Schlieren picture. The gold arc marks the shock angle β you would measure with a protractor.' }, sfx: { start: 'valve', loop: 'wind', shape: u => [u < 0.08 ? u / 0.08 : u > 0.9 ? (1 - u) / 0.1 : 1, 0.65], seq: [[0.35, 'shutter'], [0.55, 'shutter'], [0.75, 'shutter']] },
      no: 1, short: 'Wedge in supersonic flow', title: 'Oblique shocks on a wedge: shock angle and surface pressure',
      aim: 'To photograph the shock waves on wedges of different angles in supersonic flow with a Schlieren system, measure the shock angle and the wedge surface pressure, and compare them with oblique-shock theory; and to observe shock detachment.',
      apparatus: ['Blowdown supersonic wind tunnel, 100 × 100 mm test section, with M 1.6, 2.0 and 2.5 nozzle blocks', 'Wedges of half-angle 5° to 25° with a surface pressure tap', 'Z-type Schlieren system with a vertical knife edge, and a camera', 'Pressure transducers: settling chamber, wall static and wedge tap (0.1 kPa); protractor on the photograph (0.5°)'],
      theory: ['A wedge of half-angle θ in a stream of Mach number M₁ carries an attached oblique shock at angle β, given by the θ–β–M relation:', { f: 'tan θ = 2 cot β (M₁² sin²β − 1) / [M₁² (γ + cos 2β) + 2]' }, 'Solved for the Mach number from a measured θ and β:', { f: 'M₁² = 2 (cot β + tan θ) / [sin 2β − tan θ (γ + cos 2β)]' }, 'The pressure rise across the shock depends only on the normal Mach number M₁ sin β:', { f: 'p₂/p₁ = 1 + 2γ/(γ + 1) (M₁² sin²β − 1)' }, 'The free-stream Mach number also follows from the wall static and settling chamber pressures:', { f: 'p₁/p₀ = (1 + (γ − 1)/2 M₁²)^{−γ/(γ−1)}' }, 'Above the maximum wedge angle θ_max for the Mach number, no attached shock exists: a curved bow shock stands ahead of the wedge.'],
      procedure: ['Fit the nozzle block and the first wedge. Align the Schlieren system and set the knife edge.', 'Run the tunnel. When the settling chamber pressure is steady, photograph the shock and log the three pressures.', 'Repeat with each wedge.', 'Measure the shock angle on each photograph with a protractor, from the free-stream direction.', 'Work out M₁ from θ and β, and from p₁/p₀. Work out p₂/p₁ from theory and compare with the measured ratio.'],
      viva: [['Why does the shock angle increase with the wedge angle?', 'A larger turn needs a stronger shock, which means a larger normal Mach number M₁ sin β, so the shock stands more steeply.'], ['What happens above θ_max?', 'No straight shock can turn the flow that much: the shock detaches into a curved bow shock, with subsonic flow behind its central part.'], ['Why does the Schlieren system show shocks so clearly?', 'It responds to density gradients; across a shock the density jumps over a fraction of a millimetre, bending the light sharply.'], ['Why is the weak shock solution the one seen?', 'The strong solution needs a high back pressure behind the shock; in an open stream the flow chooses the weak one.'], ['What appears at the shoulder of the wedge?', 'A Prandtl–Meyer expansion fan, where the surface turns back toward the stream direction.']],
      controls: [{ id: 'M', type: 'seg', label: 'Nozzle block', opts: BLOCKS, def: 2 }, { id: 'w', type: 'seg', label: 'Wedge to view', opts: WEDGES.map(w => [w, w + '°']), def: 10, live: true, small: 'The tunnel run photographs every wedge; this choice is only for the live view.' }],
      runKeys: ['M'], button: 'Run the tunnel', taken: 'All wedges photographed and pressures logged.', recordMs: 2000, hint: 'Choose a nozzle block, then run the tunnel. The gold arc on the picture marks the shock angle β.', rigCaption: 'Schlieren view of the wedge',
      live: (B, s) => { const M = Mx(B, s.M, 100), b = betaOf(M, s.w * D2R); return { label: 'Shock', value: isFinite(b) ? num(b / D2R, 1) + '°' : 'detached', sub: `θ_max ≈ ${num(thetaMax(M) / D2R, 1)}°`.replace('θ_max', 'θmax'), state: isFinite(b) ? 'Attached' : 'Bow shock', hot: !isFinite(b) }; },
      run: run1, solve: solve1, label: s => `${num(s.M, 1)} nozzle block`,
      table(R, Q, { c, f }) { return { head: ['Wedge θ (°)', 'Shock β (°)', 'p₁ (kPa)', 'p₂ (kPa)', 'p₂/p₁ measured', 'M₁ from θ, β', 'p₂/p₁ theory'],
        rows: R.rows.map((q, i) => q.att ? [q.w, f(q.beta, 1), f(q.p1, 1), f(q.p2, 1), c(q.p2 / q.p1, 3), c(Q.rows[i].M1, 3), c(Q.rows[i].pt, 3)] : [q.w, 'detached', f(q.p1, 1), f(q.p2, 1), '', '', '']), hl: R.rows.findIndex(q => q.w === 10),
        caption: `Settling chamber p₀ = ${num(R.p0, 0)} kPa (absolute). Shock angles from the Schlieren photographs, measured from the free-stream direction. Pressures absolute.` }; },
      results: (R, Q, { H }) => [['Mach number from θ and β', H(num(Q.Mmean, 3)), 'mean over the attached shocks'], ['Mach number from p₁/p₀', H(num(Q.Mi, 3)), 'isentropic relation'], ['Detachment angle', H(num(Q.tmax, 1) + '°'), `θ_max at M = ${H(num(Q.Mi, 2))}`], ['Detached wedges', R.rows.filter(q => !q.att).map(q => q.w + '°').join(', ') || 'none', '']],
      asks(R, Q) { const i = R.rows.findIndex(q => q.w === 10), q = R.rows[i], r = Q.rows[i]; return [
        { k: 'M1', q: 'M₁ from θ = 10° and your β', u: '', a: r.M1, rel: 0.012, hint: 'M₁² = 2(cot β + tan θ) / [sin 2β − tan θ (1.4 + cos 2β)].' },
        { k: 'pt', q: 'Theoretical p₂/p₁ for that wedge', u: 'using your M₁ and β', a: r.pt, rel: 0.015, hint: 'p₂/p₁ = 1 + (2.8/2.4)(M₁² sin²β − 1).' },
        { k: 'pm', q: 'Measured p₂/p₁ for that wedge', u: '', a: q.p2 / q.p1, rel: 0.005, hint: 'Divide the wedge tap pressure by the wall static pressure.' },
        { k: 'Mi', q: 'M₁ from p₁/p₀ (wedge 10° row)', u: 'isentropic', a: r.Mi, rel: 0.008, hint: 'M = √{(2/0.4)[(p₀/p₁)^(0.4/1.4) − 1]}.' }]; },
      graphs(R, Q, { B }) { const curves = [], cs = [COL().th, COL().mdl, COL().amb]; BLOCKS.forEach(([Mb], i) => { const P = []; for (let b = Math.asin(1 / Mb) + 1e-4; b < Math.PI / 2; b += 0.004) P.push([thetaOf(Mb, b) / D2R, b / D2R]); curves.push({ k: 'line', c: cs[i], w: 1.3, dash: [5, 4], p: P.filter(p => p[0] >= 0), lab: `M = ${Mb}` }); });
        if (!R) return [{ h: 'θ–β–M chart', xl: 'θ (°)', yl: 'β (°)', xr: [0, 35], yr: [20, 90], s: curves }, { h: 'Pressure ratio', xl: 'θ (°)', yl: 'p₂/p₁', s: [], xr: [0, 25], yr: [1, 4] }];
        const pts = R.rows.filter(q => q.att).map(q => [q.w, q.beta]), pr = []; for (let w = 0; w <= Q.tmax; w += 0.25) { const b = betaOf(Q.Mi, w * D2R); if (isFinite(b)) pr.push([w, p21(Q.Mi, b)]); }
        return [{ h: 'θ–β–M chart with your shock angles', xl: 'Wedge half-angle θ (°)', yl: 'Shock angle β (°)', xr: [0, 32], yr: [20, 90], legB: true, legR: true, s: curves.concat([{ k: 'pt', c: COL().you, p: pts, lab: 'Your Schlieren readings' }]), cap: 'Your points lie on the curve of your tunnel’s real Mach number, close to the nominal block value. The lower branch of each curve is the weak shock seen in the tunnel, the upper branch the strong shock; they meet at the detachment angle.' },
          { h: 'Shock pressure ratio against wedge angle', xl: 'Wedge half-angle θ (°)', yl: 'p₂/p₁', x0: 1, legB: false, s: [{ k: 'line', c: COL().th, w: 1.4, dash: [5, 4], p: pr, lab: `Oblique-shock theory at M = ${num(Q.Mi, 3)}` }, { k: 'pt', c: COL().you, p: R.rows.filter(q => q.att).map(q => [q.w, q.p2 / q.p1]), lab: 'Measured at the wedge tap' }], cap: 'The surface tap reads the pressure behind the shock; it agrees with theory for every attached shock.' }]; },
      record: (R, Q) => { const i = R.rows.findIndex(q => q.w === 10), r = Q.rows[i]; return { calc: [`θ = 10°, β = ${num(R.rows[i].beta, 1)}°: M₁ = ${num(r.M1, 4)}; p₂/p₁ theory = ${num(r.pt, 4)}, measured ${num(r.pm, 4)}.`, `p₁/p₀ = ${num(R.rows[i].p1, 1)}/${num(R.p0, 0)} gives M₁ = ${num(r.Mi, 4)}.`, `Mean M₁ from all attached shocks ${num(Q.Mmean, 4)}; from the static pressures ${num(Q.Mi, 4)}; θ_max = ${num(Q.tmax, 2)}°.`],
        result: [`Test-section Mach number ${num(Q.Mi, 3)} (${num(R.M, 1)} block); shocks detached above θ ≈ ${num(Q.tmax, 1)}°.`], conclusion: ['The measured shock angles and pressure ratios follow oblique-shock theory for every attached shock.', 'Above the maximum turning angle the shock detaches into a bow shock, as theory predicts.'], errors: ['Reading the shock angle on the photograph to half a degree.', 'Boundary layers on the tunnel walls and the wedge.', 'Small Mach number variations across the test section.'] }; } },

    cal: { sfx: { start: 'valve', loop: 'wind', shape: u => [u < 0.08 ? u / 0.08 : u > 0.9 ? (1 - u) / 0.1 : 1, 0.65], end: 'beep' },
      no: 2, short: 'Test-section calibration', title: 'Calibration of a supersonic test section with a pitot probe',
      aim: 'To find the Mach number along the centre line of a supersonic test section from wall static pressures (isentropic relation) and from a pitot probe (Rayleigh pitot formula), and to judge how uniform the flow is.',
      apparatus: ['Blowdown supersonic wind tunnel with M 1.6, 2.0 and 2.5 nozzle blocks', 'Pitot probe on a streamwise traverse, x = 0 to 200 mm', 'Wall static taps opposite each probe station', 'Pressure transducers, 0.1 kPa'],
      theory: ['In supersonic flow a detached normal shock stands just ahead of the pitot probe, so the probe reads the total pressure behind a normal shock. The Rayleigh pitot formula relates it to the local static pressure:', { f: 'p₀₂/p₁ = [(γ+1)M²/2]^{γ/(γ−1)} / [2γM²/(γ+1) − (γ−1)/(γ+1)]^{1/(γ−1)}' }, 'Solved for M by iteration. The isentropic relation with the settling chamber pressure gives a second estimate:', { f: 'p₁/p₀ = (1 + (γ − 1)/2 M²)^{−γ/(γ−1)}' }, 'The ratio p₀₂/p₀ is the total pressure recovery through the normal shock.'],
      procedure: ['Fit the nozzle block and set the pitot probe at x = 0.', 'Run the tunnel and log p₀, the wall static p and the pitot p₀₂.', 'Move the probe in steps of 25 mm and repeat.', 'Work out M from p/p₀ and from p₀₂/p at each station.', 'Find the mean Mach number and its spread.'],
      viva: [['Why can a pitot probe not read the free-stream total pressure in supersonic flow?', 'A shock forms ahead of the probe, and the total pressure falls across it; the probe reads the post-shock value.'], ['Why do the two Mach numbers differ slightly?', 'The isentropic estimate assumes no losses between the settling chamber and the station; the pitot estimate uses only local pressures.'], ['Why does the Mach number ripple along the test section?', 'Weak waves from small imperfections in the nozzle contour cross the test section and reflect from the walls.'], ['What limits the run time of a blowdown tunnel?', 'The air stored in the tank: the supply pressure falls as the tank empties.']],
      controls: [{ id: 'M', type: 'seg', label: 'Nozzle block', opts: BLOCKS, def: 2 }, { id: 'x', type: 'range', label: 'Probe position (to view)', min: 0, max: 200, step: 25, def: 100, live: true, fmt: v => v + ' mm' }],
      runKeys: ['M'], button: 'Run the traverse', taken: 'Traverse logged at nine stations.', recordMs: 1800, rigCaption: 'The pitot probe in the test section',
      live: (B, s) => ({ label: 'Local M', value: num(Mx(B, s.M, s.x), 3), sub: `x = ${s.x} mm`, state: 'Running' }),
      run: run2, solve: solve2, label: s => `${num(s.M, 1)} nozzle block`,
      table(R, Q, { c, f }) { return { head: ['x (mm)', 'p (kPa)', 'p₀₂ (kPa)', 'p₀₂/p', 'M isentropic', 'M pitot', 'p₀₂/p₀'], rows: R.rows.map((q, i) => [q.x, f(q.p, 1), f(q.p02, 1), c(q.p02 / q.p, 4), c(Q.rows[i].Mi, 3), c(Q.rows[i].Mp, 3), c(Q.rows[i].rec, 4)]), hl: 4,
        caption: `Settling chamber p₀ = ${num(R.p0, 0)} kPa absolute. All pressures absolute.` }; },
      results: (R, Q, { H }) => [['Mean Mach number (pitot)', H(num(Q.Mm, 3)), `spread ±${H(num(Q.sd, 3))}`], ['Mean Mach number (isentropic)', H(num(Q.Mim, 3)), ''], ['Recovery p₀₂/p₀ at x = 100', H(num(Q.rows[4].rec, 4)), 'normal-shock loss'], ['Nozzle block', num(R.M, 1), 'nominal']],
      asks: (R, Q) => [{ k: 'Mi', q: 'Mach number at x = 100 mm, isentropic', u: '', a: Q.rows[4].Mi, rel: 0.006, hint: 'M = √{5[(p₀/p)^(2/7) − 1]}.' }, { k: 'Mp', q: 'Mach number at x = 100 mm, Rayleigh pitot', u: 'solve by iteration', a: Q.rows[4].Mp, rel: 0.008, hint: 'Find M so that the Rayleigh pitot formula gives your p₀₂/p; try values of M and narrow down.' }, { k: 'Mm', q: 'Mean Mach number of the test section', u: 'pitot, all stations', a: Q.Mm, rel: 0.006, hint: 'Average the pitot Mach numbers.' }],
      graphs(R, Q) { if (!R) return [{ h: 'Mach number along the test section', xl: 'x (mm)', yl: 'M', s: [], xr: [0, 200], yr: [1.5, 2.6] }];
        return [{ h: 'Mach number along the test section', xl: 'Probe position x (mm)', yl: 'Mach number M', xr: [-5, 205], legB: true, s: [{ k: 'line', c: COL().th, w: 1.2, dash: [5, 4], p: [[0, R.M], [200, R.M]], lab: `Nominal block M = ${num(R.M, 1)}` }, { k: 'pt', c: COL().you, p: Q.rows.map(q => [q.x, q.Mp]), lab: 'Rayleigh pitot' }, { k: 'sq', c: COL().mdl, p: Q.rows.map(q => [q.x, q.Mi]), lab: 'Isentropic, wall static' }], cap: 'The two methods agree within a fraction of a percent; the gentle ripple is the wave pattern from the nozzle contour.' },
          { h: 'Pitot reading against Mach number', xl: 'M', yl: 'p₀₂/p', xr: [1.4, 2.8], legB: true, legR: true, s: [{ k: 'line', c: COL().th, w: 1.4, dash: [5, 4], p: (() => { const P = []; for (let m = 1.4; m <= 2.8; m += 0.02) P.push([m, pitot(m)]); return P; })(), lab: 'Rayleigh pitot formula' }, { k: 'pt', c: COL().you, p: Q.rows.map(q => [q.Mi, q.p02 / R.rows.find(r => r.x === q.x).p]), lab: 'Your stations (M isentropic)' }], cap: 'The pitot-to-static ratio rises steeply with Mach number, which is what makes the pitot a sensitive Mach meter.' }]; },
      record: (R, Q) => ({ calc: [`At x = 100 mm: M (isentropic) = ${num(Q.rows[4].Mi, 4)}, M (Rayleigh pitot) = ${num(Q.rows[4].Mp, 4)}.`, `Mean pitot Mach number ${num(Q.Mm, 4)}, standard deviation ${num(Q.sd, 4)}.`], result: [`Test section Mach number ${num(Q.Mm, 3)} ± ${num(Q.sd, 3)} with the ${num(R.M, 1)} block.`], conclusion: ['The isentropic and pitot Mach numbers agree, so the losses between the settling chamber and the test section are small.', 'The flow is uniform to about one percent in Mach number along the centre line.'], errors: ['Transducer accuracy, most important at low static pressures.', 'Probe and tap alignment.', 'The supply pressure falls slowly during a blowdown run.'] }) }
  },
  checks() { const out = [];
    out.push(['θ_max at M = 2.0', '22.97°', num(thetaMax(2) / D2R, 2) + '°', 'NACA Report 1135']);
    out.push(['β for M = 2.0, θ = 10° (weak)', '39.31°', num(betaOf(2, 10 * D2R) / D2R, 2) + '°', 'NACA Report 1135, oblique-shock chart']);
    out.push(['p₂/p₁ for M = 2.0, θ = 10°', '1.7066', num(p21(2, betaOf(2, 10 * D2R)), 4), 'NACA Report 1135']);
    out.push(['Rayleigh pitot p₀₂/p₁ at M = 2.0', '5.6404', num(pitot(2), 4), 'NACA Report 1135, normal-shock table']);
    out.push(['p/p₀ at M = 2.0', '0.1278', num(pp0(2), 4), 'isentropic table']);
    const B = bench('CHECK'), Q = solve1(run1(B, { M: 2 })); out.push(['Mach number recovered from the Schlieren shock angles', num(Mx(B, 2, 100), 3), num(Q.Mmean, 3), 'θ–β–M inversion with 0.5° protractor readings']);
    return out; },
  checkNote: 'The gas dynamics are checked against the NACA Report 1135 tables; the last row confirms that shock angles read to half a degree give back the tunnel’s Mach number.'
});
function COL() { return V.COL; }
const lab = V.labs[V.labs.length - 1]; lab.exps.wedge.draw = (g, W, H, X) => schlieren(g, W, H, X, 1); lab.exps.cal.draw = (g, W, H, X) => schlieren(g, W, H, X, 2);
})();
