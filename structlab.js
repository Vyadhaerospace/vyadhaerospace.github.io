/* Vyadh Aircraft Structures Lab: the page. Five experiments of the aircraft-structures laboratory: the test rig drawn live
   with dial gauges and strain gauges, load tests, observation tables, the answer check, graphs and the lab record.
   Physics in structlab-core.js. */
(function () {
'use strict';
const V = window.VSL, SP = V.SPEC, $ = id => document.getElementById(id), D2R = Math.PI / 180, g0 = 9.81;
const KEY = 'vyadh_structlab_v1', MOB = matchMedia('(max-width:640px)').matches;
const num = (v, d) => v == null || !isFinite(v) ? '–' : (v < 0 ? '−' : '') + Math.abs(v).toFixed(d);
const sig = (v, n) => v == null || !isFinite(v) ? '–' : num(v, Math.max(0, n - 1 - Math.floor(Math.log10(Math.abs(v) || 1))));
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const SUB = t => String(t).replace(/([A-Za-zΔσεγτδφαθμΓ])_([A-Za-z0-9∞,]+)/g, '$1<sub>$2</sub>');
const PLAIN = t => typeof t === 'string' ? t.replace(/([A-Za-zΔσεγτδφαθμΓ])_([A-Za-z0-9∞,]+)/g, '$1$2') : t;
const FONT = n => (MOB ? Math.round(n * 1.5) : n) + 'px Archivo, system-ui, sans-serif';
const STEP = { pp: 5, fp: 10, ff: 20, fr: 1 };
const NOM = Object.assign(V.bench('NOMINAL'), { tWag: V.SPEC.wag.t, Ewag: V.SPEC.wag.E, Ks: 1 });

/* ---------------- experiments ---------------- */
const EX = {
  beam: { no: 1, short: 'Beam and Maxwell', title: 'Deflection of a beam: Young’s modulus and Maxwell’s reciprocal theorem',
    aim: 'To find Young’s modulus of a beam material from the deflection of a simply supported beam, and to verify Maxwell’s reciprocal theorem.',
    apparatus: ['Aluminium alloy (6061-T6) flat bar, 25 mm wide and 6 mm deep (nominal), simply supported on knife edges 900 mm apart', 'Load hanger and slotted masses of 0.5 kg', 'Dial gauge, 0.01 mm per division, on a magnetic stand above the beam', 'Steel rule and vernier caliper'],
    theory: ['A load W at a distance a from the left support of a simply supported beam of span L deflects it, at a point x ≤ a, by', { f: 'δ = W b x (L² − b² − x²) / (6 E I L),   b = L − a' }, 'With the gauge and the load at mid-span this is δ = W L³/(48 E I). From the slope of δ against W:', { f: 'E = [b x (L² − b² − x²) / (6 I L)] / (δ/W),   I = b d³ / 12' }, 'Maxwell’s reciprocal theorem: the deflection at point 2 due to a load at point 1 equals the deflection at point 1 due to the same load at point 2:', { f: 'δ₂₁ = δ₁₂' }],
    procedure: ['Measure the width and depth of the beam and the span.', 'Place the hanger at point 1 and the dial gauge over point 2; note the gauge reading with the empty hanger.', 'Add the masses one by one and read the gauge after each; then remove them one by one and read again.', 'Swap the hanger and the gauge (load at 2, gauge at 1) and repeat.', 'For Young’s modulus, put both at mid-span and repeat.', 'Plot deflection against load; work out E from the slope and compare the two reciprocal slopes.'] },
  strut: { no: 2, short: 'Column buckling', title: 'Buckling of struts: Euler load and the Southwell plot',
    aim: 'To find the critical load of slender struts with different end conditions by the Southwell method, and to compare it with Euler’s critical load.',
    apparatus: ['Strut testing frame with a screw jack and a load cell (0.1 N resolution)', 'Aluminium alloy strip 700 mm long, 25 mm wide and 3 mm thick (nominal)', 'End fittings: knife edges (pinned) and clamps (fixed)', 'Dial gauge, 0.01 mm per division, at the point of maximum lateral deflection'],
    theory: ['Euler’s critical load of an ideal strut of effective length L_e = K L:', { f: 'P_cr = π² E I / (K L)²,   K = 1 (pinned–pinned), 0.7 (fixed–pinned), 0.5 (fixed–fixed), 2 (fixed–free)' }, 'A real strut is slightly crooked. With an initial bow a₀ in the buckling mode, the lateral deflection under load P is', { f: 'δ = a₀ P / (P_cr − P)' }, 'Rearranged, δ against δ/P is a straight line of slope P_cr: the Southwell plot.', { f: 'δ = P_cr (δ/P) − a₀' }, 'The measured P_cr also gives the effective length factor actually achieved by the end fittings:', { f: 'K = (π / L) √(E I / P_cr)' }],
    procedure: ['Measure the strut; fit it with the chosen end conditions and set the dial gauge at the point of largest deflection.', 'Note the gauge reading with no load.', 'Raise the load in equal steps with the jack and read the gauge at each step.', 'Stop when the deflection grows quickly for a small load increase; do not let the strut yield.', 'Plot P against δ, and δ against δ/P; the slope of the Southwell line is P_cr.', 'Repeat for the other end conditions and compare with Euler.'] },
  angle: { no: 3, short: 'Unsymmetrical bending', title: 'Unsymmetrical bending of a cantilever angle section',
    aim: 'To find the horizontal and vertical deflections of the free end of an unequal-angle cantilever under a vertical load, for different orientations of the section, and to find its principal axes.',
    apparatus: ['Aluminium alloy unequal angle 40 × 25 × 3 mm (nominal), 750 mm long, clamped at one end in a holder that can be turned in 15° steps', 'Load hanger at the free end acting through the shear centre (the corner of the angle), masses of 0.5 kg', 'Two dial gauges at the free end, one horizontal and one vertical'],
    theory: ['For an unsymmetrical section the deflection is generally not in the direction of the load. With the second moments I_xx, I_yy and the product I_xy about the centroid, a tip force (F_x, F_y) on a cantilever of length L gives', { f: '[I_yy  I_xy; I_xy  I_xx] [u; v] = (L³ / 3E) [F_x; F_y]' }, 'The principal axes are where I_xy vanishes:', { f: 'tan 2θ_p = −2 I_xy / (I_xx − I_yy),   I_max,min = (I_xx + I_yy)/2 ± √[((I_xx − I_yy)/2)² + I_xy²]' }, 'A load along a principal axis deflects the beam along that same axis; at every other angle the deflection swings toward the axis of least stiffness.'],
    procedure: ['Set the section at 0° in the holder and note both gauge readings with the empty hanger.', 'Add the masses one by one and read both gauges.', 'Turn the section by 15° and repeat, through at least 180°.', 'Work out the horizontal and vertical deflections, the total deflection and its direction for each angle.', 'Find the angles at which the horizontal deflection is zero: these are the principal axes. Compare with the theory.'] },
  chan: { no: 4, short: 'Shear centre', title: 'Shear centre of an open channel section',
    aim: 'To find experimentally the shear centre of a thin-walled channel section cantilever, and to compare it with the theoretical value.',
    apparatus: ['Aluminium alloy channel, web 60 mm and flanges 30 mm between wall mid-lines, 2 mm thick (nominal), 600 mm long, clamped at one end', 'Bracket at the free end with load holes 10 mm apart, from 20 mm inside the web to 50 mm outside it', 'Two dial gauges on the bracket, 100 mm apart', 'Load hanger and masses'],
    theory: ['A load through the shear centre bends the channel without twisting it. For a channel of uniform thickness, measured from the web mid-line, away from the flanges:', { f: 'e_s = 3 b² / (6 b + h)' }, 'A load W at distance e from the web adds a torque T = W (e − e_s). With the warping of the section prevented at the clamp, the twist at the tip is', { f: 'φ = (T / G J) [L − tanh(μL)/μ],   μ² = G J / (E Γ),   J = (t³/3)(h + 2b)' }, 'The twist is read from the two gauges, s apart:', { f: 'φ = (δ₁ − δ₂) / s' }],
    procedure: ['Note both gauge readings with the empty hanger in each hole.', 'Hang the load in the first hole and read both gauges; repeat for every hole.', 'Work out the twist for each hole from the difference of the two gauges.', 'Plot twist against hole position; where the line crosses zero twist is the shear centre.', 'Compare with 3b²/(6b + h).'] },
  wag: { no: 5, short: 'Wagner beam', title: 'Wagner beam: the tension-field web',
    aim: 'To study the behaviour of a thin-webbed beam beyond the buckling of its web: the growth of the diagonal tension field, the direction of the principal strains in the web, and the load carried by the stiffeners.',
    apparatus: ['Cantilever beam 600 mm long and 150 mm deep, with a 0.4 mm aluminium alloy web, angle flanges (120 mm²) and vertical stiffeners (60 mm²) every 150 mm', 'Hydraulic jack and load cell at the free end, 0 to 4000 N', '45° strain-gauge rosette at the centre of a web panel; strain gauge on a stiffener; strain indicator, 1 µε resolution'],
    theory: ['The web carries the shear flow q = W/d. Below the buckling stress it is in pure shear, and the principal strains lie at 45°. The panel buckles at', { f: 'τ_cr = K_s π² E / [12 (1 − ν²)] (t/b)²,   K_s ≈ 5.35 + 4 (b/d)²' }, 'Beyond buckling the web carries part of the shear as a diagonal tension field (Kuhn, NACA TN 2661):', { f: 'k = tanh[0.5 log₁₀(τ/τ_cr)],   σ_stiffener = −k τ tan α / [A_S/(b t) + 0.5(1 − k)]' }, 'For a complete tension field (Wagner) the angle of the folds follows', { f: 'tan⁴ α = (1 + t d / 2A_F) / (1 + t b / A_S)' }, 'Principal strains and their direction from the rosette (0°, 45°, 90°):', { f: 'tan 2θ = (2ε₄₅ − ε₀ − ε₉₀) / (ε₀ − ε₉₀)' }, { f: 'ε₁,₂ = (ε₀ + ε₉₀)/2 ± √[((ε₀ − ε₉₀)/2)² + ((2ε₄₅ − ε₀ − ε₉₀)/2)²]' }],
    procedure: ['Zero the strain indicator with no load.', 'Apply the load in steps with the jack and read the three rosette gauges and the stiffener gauge at each step.', 'Watch the web: diagonal folds appear once it buckles.', 'Work out the principal strains and their direction, and the stiffener stress, at each load.', 'Plot the stiffener stress and the principal strain against load; note the change at buckling and compare with Kuhn’s method.'] }
};
const VIVA = {
  beam: [['What does Maxwell’s reciprocal theorem say?', 'For a linear elastic structure, the deflection at point 1 due to a unit load at point 2 equals the deflection at point 2 due to a unit load at point 1.'], ['Why take loading and unloading readings?', 'Their mean averages out friction and backlash in the gauge; a large difference would show yielding or slipping supports.'], ['Why does a small error in the depth matter so much?', 'I depends on d³, so a 1% error in depth is a 3% error in E.'], ['Is the theorem true for any two points?', 'Yes, for any pair of points and directions, provided the material stays linear elastic and the supports do not move.']],
  strut: [['Why does a real strut deflect long before the Euler load?', 'Every real strut is slightly crooked or loaded off-centre, so it bends from the start; the deflection grows without limit as P approaches P_cr.'], ['Why is the Southwell plot useful?', 'It gives P_cr from readings taken well below it, without having to load the strut to failure.'], ['Why is the measured P_cr of a “fixed” strut usually below the Euler value?', 'Real clamps allow a little rotation, so the effective length is longer than 0.5 L.'], ['What does the intercept of the Southwell line give?', 'The initial crookedness a₀ in the buckling mode.'], ['When does Euler’s formula stop applying?', 'For short, stocky struts the stress reaches yield before the elastic buckling load; then Johnson’s parabola or the Perry–Robertson formula is used.']],
  angle: [['Why does a vertical load give a horizontal deflection here?', 'The angle is unsymmetrical: its product second moment I_xy is not zero, so bending about one axis couples into the other.'], ['How do you find the principal axes by experiment?', 'Turn the section until the deflection is exactly in line with the load (the horizontal gauge reads no change); that orientation and the one 90° from it are the principal axes.'], ['Why must the load pass through the shear centre?', 'Otherwise the section twists as well, and the gauges no longer give pure bending deflections.'], ['Where is the shear centre of an angle?', 'At the corner, where the mid-lines of the two legs meet, because the shear flows in both legs pass through it.']],
  chan: [['What is the shear centre?', 'The point through which a transverse load must act to bend a section without twisting it.'], ['Why is the shear centre of a channel outside the web?', 'The shear flows in the flanges form a couple; the load must act on the far side of the web to balance it.'], ['Why does the root clamp reduce the twist?', 'An open section warps when it twists; preventing warping at the clamp brings in bending of the flanges, which stiffens the beam in torsion near the root.'], ['Why are channels used with the load at the shear centre, or in pairs?', 'Open thin-walled sections are very weak in torsion, so a load away from the shear centre twists them badly.']],
  wag: [['What is a tension-field beam?', 'A beam whose thin web is allowed to buckle in service; after buckling the web carries the shear mainly as diagonal tension, held by the flanges and stiffeners.'], ['Why do the stiffeners carry no load until the web buckles?', 'In pure shear the web needs no support across its depth; the diagonal tension field pulls the flanges together, and the stiffeners resist this in compression.'], ['What is the diagonal-tension factor k?', 'The fraction of the shear carried by the tension field: 0 for a web in pure shear, approaching 1 for a complete (Wagner) tension field.'], ['Why is the fold angle close to 45°?', 'For flexible flanges and stiffeners the tension field settles a little below 45°; Wagner’s formula gives the exact angle from the relative stiffness of web, flanges and stiffeners.']]
};

/* ---------------- state ---------------- */
const RUNS = () => ({ beam: [], strut: [], angle: [], chan: [], wag: [] }), SEL = () => ({ beam: -1, strut: -1, angle: -1, chan: -1, wag: -1 });
function defaults() { return { roll: '', exp: 'strut', beam: { at: 300, gauge: 600, m: 1 }, strut: { ends: 'pp', f: 0.6 }, angle: { th: 0, m: 1 }, chan: { e: 0, m: 1 }, wag: { W: 1500 }, runs: RUNS(), sel: SEL(), shown: {}, ans: {} }; }
let S = (() => { try { const o = JSON.parse(localStorage.getItem(KEY) || 'null'); if (o && o.runs) { const d = defaults(); ['runs', 'sel', 'beam', 'strut', 'angle', 'chan', 'wag'].forEach(k => o[k] = Object.assign({}, d[k], o[k] || {})); return Object.assign(d, o); } } catch (e) {} return defaults(); })();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };
let B = V.bench(S.roll || 'DEMO');
const curSettings = () => { const e = S.exp; return e === 'beam' ? { at: S.beam.at, gauge: S.beam.gauge } : e === 'strut' ? { ends: S.strut.ends, step: STEP[S.strut.ends] } : e === 'angle' ? { th: S.angle.th } : e === 'chan' ? { m: S.chan.m } : { n: 1 }; };
function runOf(e, s) { return e === 'beam' ? V.beamRun(B, s) : e === 'strut' ? V.strutRun(B, s) : e === 'angle' ? V.angleRun(B, s) : e === 'chan' ? V.chanRun(B, s) : V.wagnerRun(B); }
function solve(e, R) { return e === 'beam' ? V.solveBeam(R) : e === 'strut' ? V.solveStrut(R) : e === 'angle' ? V.solveAngle(R) : e === 'chan' ? V.solveChan(R) : V.solveWag(R); }
function selRun() { const e = S.exp, L = S.runs[e]; if (!L.length) return null; let i = S.sel[e]; if (i < 0 || i >= L.length) i = L.length - 1; S.sel[e] = i; return { i, s: L[i], R: runOf(e, L[i]) }; }
function runLabel(e, s) { return e === 'beam' ? `load ${s.at}, gauge ${s.gauge}` : e === 'strut' ? SP.strut.ends[s.ends].name : e === 'angle' ? `θ = ${s.th}°` : e === 'chan' ? `${s.m} kg` : 'load test'; }

/* ---------------- bench, tabs, controls ---------------- */
function bench() {
  $('cond').innerHTML = `<span>Beam <b>25 × 6 mm, span 900 mm</b></span><span>Strut <b>700 × 25 × 3 mm</b></span><span>Material <b>6061-T6, E = 69 GPa nominal</b></span><span>Gauges <b>0.01 mm, 1 µε</b></span>` +
    `<p>${S.roll ? `Specimens and gauges for roll number ${esc(S.roll)}: the same roll number always gives the same readings.` : 'Enter your roll number to get your own specimens and readings. Until then you are on the demonstration bench.'}</p>`;
}
function tabs() { $('xt').innerHTML = Object.keys(EX).map(k => `<button type="button" data-x="${k}" aria-pressed="${S.exp === k}"><span>Experiment ${EX[k].no}</span><b>${EX[k].short}</b></button>`).join('');
  $('xt').querySelectorAll('button').forEach(b => b.onclick = () => { if (S.exp === b.dataset.x) return; S.exp = b.dataset.x; save(); tabs(); controls(); live(); sheet(); panels(); ask(); }); }
const FMT = {};
function sl(id, label, v, mn, mx, st, f, small) { FMT[id] = f; return `<div class="sl"><label for="s_${id}">${label}<b id="v_${id}">${f(v)}</b></label><input type="range" id="s_${id}" min="${mn}" max="${mx}" step="${st}" value="${v}"><div class="steps"><button type="button" data-d="-1">−</button><button type="button" data-d="1">+</button></div><small>${small}</small></div>`; }
function bindSl(id, set) { const i = $('s_' + id), upd = () => { const v = +i.value; set(v); $('v_' + id).textContent = FMT[id](v); save(); live(); };
  i.oninput = upd; i.parentNode.querySelectorAll('.steps button').forEach(b => b.onclick = () => { i.value = Math.min(+i.max, Math.max(+i.min, +i.value + (+b.dataset.d) * (+i.step))); upd(); }); }
const segH = (id, items, cur) => `<div class="sx" id="${id}">${items.map(([k, t]) => `<button type="button" data-k="${k}" aria-pressed="${String(k) === String(cur)}">${t}</button>`).join('')}</div>`;
function bindSeg(id, set) { const el = $(id); if (!el) return; el.querySelectorAll('button').forEach(b => b.onclick = () => { set(b.dataset.k); el.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); save(); live(); }); }
function controls() {
  const e = S.exp; let h = `<h2>${EX[e].title}</h2>`;
  if (e === 'beam') { const st = SP.beam.stations.map(x => [x, x + ' mm']); h += '<h2>Load hanger at</h2>' + segH('at', st, S.beam.at) + '<h2>Dial gauge at</h2>' + segH('gg', st, S.beam.gauge);
    h += sl('m', 'Mass on the hanger', S.beam.m, 0, 2, 0.5, v => num(v, 1) + ' kg', 'Try loads by hand here; the load test reads the gauge at every mass, loading and unloading.'); }
  if (e === 'strut') { h += '<h2>End conditions</h2>' + segH('ends', Object.entries(SP.strut.ends).map(([k, v]) => [k, v.name]), S.strut.ends);
    h += sl('f', 'Load from the jack', S.strut.f, 0, 1, 0.01, v => num(v * V.strutEuler(S.strut.ends), 1) + ' N', `The load test raises it in ${STEP[S.strut.ends]} N steps until the strut deflects sharply.`); }
  if (e === 'angle') { h += sl('th', 'Section turned in the holder', S.angle.th, 0, 345, 15, v => v + '°', '0° puts the long leg upright with the short leg along the bottom.');
    h += sl('m', 'Mass on the hanger', S.angle.m, 0, 2, 0.5, v => num(v, 1) + ' kg', 'The load acts through the corner of the angle (its shear centre).'); }
  if (e === 'chan') { h += '<h2>Hanger in the hole at</h2>' + segH('eh', SP.chan.holes.map(x => [x, (x > 0 ? '+' : '') + x]), S.chan.e) + '<p class="muted">mm from the web mid-line, positive away from the flanges.</p>';
    h += '<h2>Load for the test</h2>' + segH('cm', [[0.5, '0.5 kg'], [1, '1 kg'], [1.5, '1.5 kg']], S.chan.m); }
  if (e === 'wag') h += sl('W', 'Load from the jack', S.wag.W, 0, 4000, 50, v => num(v, 0) + ' N', 'The load test steps through 0 to 4000 N and reads every gauge.');
  h += `<p class="muted">${e === 'beam' ? 'Run the test with the load at one point and the gauge at another, then swap them. Put both at 450 mm for Young’s modulus.' : e === 'strut' ? 'Run all four end conditions and compare their critical loads.' : e === 'angle' ? 'Run the test at every 15° (or 30°) through at least half a turn.' : e === 'chan' ? 'The load test hangs the mass in every hole in turn and reads both gauges.' : 'One load test records the whole loading.'}</p>`;
  $('ctl').innerHTML = h;
  bindSeg('at', k => { S.beam.at = +k; }); bindSeg('gg', k => { S.beam.gauge = +k; }); bindSeg('ends', k => { S.strut.ends = k; controls(); }); bindSeg('eh', k => { S.chan.e = +k; }); bindSeg('cm', k => { S.chan.m = +k; });
  if ($('s_m')) bindSl('m', v => { if (e === 'beam') S.beam.m = v; else S.angle.m = v; });
  if ($('s_f')) bindSl('f', v => { S.strut.f = v; }); if ($('s_th')) bindSl('th', v => { S.angle.th = v; }); if ($('s_W')) bindSl('W', v => { S.wag.W = v; });
}

/* ---------------- live values (true, no scatter) ---------------- */
let LV = null;
function live() {
  const e = S.exp;
  if (e === 'beam') { const I = B.bBeam * B.dBeam ** 3 / 12 * 1e-12, EI = B.Ebeam * I, W = S.beam.m * g0, L = SP.beam.L / 1000; LV = { W, EI, shape: x => V.ssDefl(L, S.beam.at / 1000, x, W, EI) * 1000, g: V.ssDefl(L, S.beam.at / 1000, S.beam.gauge / 1000, W, EI) * 1000 };
    $('ldl').textContent = 'Load'; $('ld').textContent = num(S.beam.m, 2) + ' kg'; $('ld2').textContent = num(W, 2) + ' N'; }
  if (e === 'strut') { const Pc = V.strutPcr(B, S.strut.ends), P = Math.min(S.strut.f * V.strutEuler(S.strut.ends), 0.985 * Pc), imp = B.a0 * (S.strut.ends === 'fr' ? 2 : 1) + 1.2 * B.ecc; LV = { P, Pc, d: imp * P / (Pc - P) };
    $('ldl').textContent = 'Load cell'; $('ld').textContent = num(P, 1) + ' N'; $('ld2').textContent = ''; }
  if (e === 'angle') { const P = V.angleProps(SP.angle.a, SP.angle.w, B.tAng), th = (S.angle.th + B.rot0) * D2R, W = S.angle.m * g0, d = V.angleTip({ Ixx: P.Ixx * 1e-12, Iyy: P.Iyy * 1e-12, Ixy: P.Ixy * 1e-12 }, B.Eang, SP.angle.L / 1000, -W * Math.sin(th), -W * Math.cos(th));
    LV = { P, th, u: (d[0] * Math.cos(th) - d[1] * Math.sin(th)) * 1000, v: -(d[0] * Math.sin(th) + d[1] * Math.cos(th)) * 1000 };
    $('ldl').textContent = 'Load'; $('ld').textContent = num(S.angle.m, 2) + ' kg'; $('ld2').textContent = num(W, 2) + ' N'; }
  if (e === 'chan') { const S0 = SP.chan, P = V.chanProps(S0.h, S0.b, B.tChan), E = B.Echan, Gm = E / (2 * (1 + S0.nu)), W = S.chan.m * g0, T = W * (S.chan.e - P.es) / 1000, phi = V.chanTwist(T, Gm, P.J * 1e-12, E, P.Gam * 1e-18 / B.warp, S0.L / 1000, true), dB = W * (S0.L / 1000) ** 3 / (3 * E * P.Ixx * 1e-12) * 1000;
    LV = { P, phi, dB, d: S0.gx.map(x => dB + phi * (x - P.es)) }; $('ldl').textContent = 'Load'; $('ld').textContent = num(S.chan.m, 2) + ' kg'; $('ld2').textContent = `hole ${S.chan.e > 0 ? '+' : ''}${S.chan.e} mm`; }
  if (e === 'wag') { LV = V.wagnerState(B, S.wag.W); $('ldl').textContent = 'Load cell'; $('ld').textContent = num(S.wag.W, 0) + ' N'; $('ld2').textContent = ''; }
  warn();
}
function warn() { const w = []; if (S.exp === 'strut' && LV && LV.P >= 0.98 * LV.Pc) w.push('The strut has reached its critical load and bowed out sideways: the jack cannot push any harder. Back the load off.'); else if (S.exp === 'strut' && LV && LV.P > 0.85 * LV.Pc) w.push('The strut is close to its critical load: the deflection grows quickly for small load increases.');
  if (S.exp === 'wag' && LV && LV.k > 0) w.push(`The web has buckled (τ = ${num(LV.tau / 1e6, 1)} MPa above τ_cr = ${num(LV.tcr / 1e6, 1)} MPa): diagonal folds carry part of the shear.`.replace('τ_cr', 'τcr'));
  $('warn').innerHTML = w.map(t => `<li>${t}</li>`).join(''); }

/* ---------------- load test ---------------- */
$('take').onclick = () => { const e = S.exp, s = curSettings(), L = S.runs[e], k = L.findIndex(r => JSON.stringify(r) === JSON.stringify(s));
  if (k >= 0) S.sel[e] = k; else { L.push(s); if (L.length > 30) L.shift(); S.sel[e] = L.length - 1; } S.shown[e] = false; save();
  $('hint').textContent = k >= 0 ? 'You already ran this test; it is selected below.' : 'Load test recorded in the observation table.'; animT = performance.now(); panels(); ask(); };
let animT = 0;

/* ---------------- observation table ---------------- */
const Hq = '<span class="hid">?</span>';
function panels() { table(); results(); graphs(); }
function table() {
  const e = S.exp, L = S.runs[e], sel = selRun(), shown = !!S.shown[e];
  $('runs').innerHTML = L.length > 1 || (L.length && e !== 'wag') ? L.map((s, i) => `<button type="button" data-i="${i}" aria-pressed="${sel && sel.i === i}">${runLabel(e, s)}</button>`).join('') + '<button type="button" class="x" data-clear="1">Clear</button>' : '';
  $('runs').querySelectorAll('button[data-i]').forEach(b => b.onclick = () => { S.sel[e] = +b.dataset.i; save(); panels(); ask(); });
  const cl = $('runs').querySelector('[data-clear]'); if (cl) cl.onclick = () => { if (!confirm('Clear all readings of this experiment?')) return; S.runs[e] = []; S.sel[e] = -1; save(); panels(); ask(); };
  if (!sel) { $('ob').innerHTML = '<tr><td style="padding:16px;white-space:normal;color:var(--mute)">No readings yet. Set up the rig and press Run the load test.</td></tr>'; $('obc').textContent = ''; $('obh').textContent = 'Observation table'; return; }
  const R = sel.R, Q = solve(e, R); let h = '';
  $('obh').textContent = `Observation table · ${runLabel(e, sel.s)}`;
  if (e === 'beam') { const z = (R.rows[0].up + R.rows[0].down) / 2; h = '<tr><th>Mass (kg)</th><th>W (N)</th><th>Loading (mm)</th><th>Unloading (mm)</th><th>Mean (mm)</th><th>δ (mm)</th></tr>' +
      R.rows.map(r => `<tr${r.m === SP.beam.masses[SP.beam.masses.length - 1] ? ' class="hl"' : ''}><td>${num(r.m, 1)}</td><td>${num(r.W, 3)}</td><td>${num(r.up, 2)}</td><td>${num(r.down, 2)}</td><td>${num((r.up + r.down) / 2, 3)}</td><td>${shown ? num((r.up + r.down) / 2 - z, 3) : Hq}</td></tr>`).join('');
    $('obc').textContent = 'Dial gauge readings with the empty hanger as the first row. g = 9.81 m/s².'; }
  if (e === 'strut') { const z = R.rows[0].r, hl = askRow(R); h = '<tr><th>P (N)</th><th>Dial (mm)</th><th>δ (mm)</th><th>δ/P (mm/N)</th></tr>' +
      R.rows.map((r, i) => `<tr${i === hl ? ' class="hl"' : ''}><td>${num(r.P, 1)}</td><td>${num(r.r, 2)}</td><td>${shown ? num(r.r - z, 2) : Hq}</td><td>${shown && i ? num((r.r - z) / r.P, 5) : i ? Hq : ''}</td></tr>`).join('');
    $('obc').textContent = `${SP.strut.ends[sel.s.ends].name}; load from the load cell, deflection at the point of largest bending.`; }
  if (e === 'angle') { h = '<tr><th>Mass (kg)</th><th>W (N)</th><th>Horizontal gauge (mm)</th><th>Vertical gauge (mm)</th><th>u (mm)</th><th>v (mm)</th></tr>' +
      R.rows.map((r, i) => `<tr${i === R.rows.length - 1 ? ' class="hl"' : ''}><td>${num(r.m, 1)}</td><td>${num(r.W, 3)}</td><td>${num(r.h, 2)}</td><td>${num(r.v, 2)}</td><td>${shown ? num(r.h - R.rows[0].h, 2) : Hq}</td><td>${shown ? num(r.v - R.rows[0].v, 2) : Hq}</td></tr>`).join('');
    $('obc').textContent = `Section turned to ${sel.s.th}°. u is horizontal (positive toward the horizontal gauge), v is downward.`; }
  if (e === 'chan') { const hl = askHole(); h = '<tr><th>Hole e (mm)</th><th>Gauge 1, empty</th><th>Gauge 1, loaded</th><th>Gauge 2, empty</th><th>Gauge 2, loaded</th><th>φ (mrad)</th></tr>' +
      R.rows.map((r, i) => `<tr${r.e === hl ? ' class="hl"' : ''}><td>${r.e > 0 ? '+' : ''}${r.e}</td><td>${num(r.z1, 2)}</td><td>${num(r.d1, 2)}</td><td>${num(r.z2, 2)}</td><td>${num(r.d2, 2)}</td><td>${shown ? num(Q.pts[i][1], 3) : Hq}</td></tr>`).join('');
    $('obc').textContent = `Load ${sel.s.m} kg. Gauge 1 is 20 mm inside the web, gauge 2 is 80 mm outside it (s = 100 mm).`; }
  if (e === 'wag') { h = '<tr><th>W (N)</th><th>ε₀ (µε)</th><th>ε₄₅</th><th>ε₉₀</th><th>Stiffener ε</th><th>θ (°)</th><th>σ stiffener (MPa)</th></tr>' +
      R.rows.map((r, i) => `<tr${i === R.rows.length - 1 ? ' class="hl"' : ''}><td>${r.W}</td><td>${r.r0}</td><td>${r.r45}</td><td>${r.r90}</td><td>${r.rs}</td><td>${shown && i ? num(Q[i].th, 1) : i ? Hq : ''}</td><td>${shown ? num(Q[i].ss, 1) : Hq}</td></tr>`).join('');
    $('obc').textContent = 'Rosette arms at 0° (along the beam), 45° and 90°; strains in microstrain from the indicator zeroed at no load.'; }
  $('ob').innerHTML = h;
}
const askRow = R => { const n = R.rows.length; return Math.max(2, Math.min(n - 2, Math.round(n * 0.65))); };
const askHole = () => SP.chan.holes[1 + Math.floor(V.rng(V.h32(B.roll + '|hole'))() * 5)];

/* ---------------- results ---------------- */
function results() {
  const e = S.exp, sel = selRun(), o = [], box = (t, v, s) => o.push(`<div><span>${SUB(t)}</span><b>${SUB(v)}</b>${s ? `<small>${SUB(s)}</small>` : ''}</div>`);
  if (!sel) { $('out').innerHTML = ''; return; }
  const R = sel.R, Q = solve(e, R), sh = !!S.shown[e], H = '?';
  if (e === 'beam') { const pair = S.runs.beam.find(s => s.at === sel.s.gauge && s.gauge === sel.s.at), Qp = pair ? V.solveBeam(runOf('beam', pair)) : null;
    box('Deflection at 2 kg', sh ? num(Q.dmax, 3) + ' mm' : H, `load at ${sel.s.at} mm, gauge at ${sel.s.gauge} mm`); box('Flexibility δ/W', sh ? num(Q.k * 1e6, 2) + ' mm per kN' : H, 'slope of the load line');
    box('Young’s modulus E', sh ? num(Q.E / 1e9, 1) + ' GPa' : H, 'with the nominal section; handbook 69 GPa');
    box('Reciprocal test', pair ? (sh ? `${num(Q.k * 1e6, 2)} vs ${num(Qp.k * 1e6, 2)}` : H) : 'not run yet', pair ? `difference ${sh ? num(Math.abs(Q.k / Qp.k - 1) * 100, 1) + '%' : '?'}` : `run load ${sel.s.gauge}, gauge ${sel.s.at}`); }
  if (e === 'strut') { const eu = V.strutEuler(sel.s.ends), I = SP.strut.b * SP.strut.t ** 3 / 12 * 1e-12, K = Math.PI / (SP.strut.L / 1000) * Math.sqrt(69e9 * I / Q.Pcr);
    box('Southwell P_cr', sh ? num(Q.Pcr, 1) + ' N' : H, 'slope of δ against δ/P'); box('Euler P_cr', num(eu, 1) + ' N', `K = ${SP.strut.ends[sel.s.ends].K} with nominal dimensions`);
    box('Measured / Euler', sh ? num(Q.Pcr / eu, 3) : H, sel.s.ends === 'ff' || sel.s.ends === 'fp' ? 'clamps are never fully rigid' : ''); box('Initial bow a₀, K achieved', sh ? `${num(Q.a0, 2)} mm, ${num(K, 3)}` : H, 'intercept and effective length'); }
  if (e === 'angle') { const P = R.P; box('Tip deflection u, v', sh ? `${num(Q.u, 2)}, ${num(Q.v, 2)} mm` : H, 'horizontal, downward, at 2 kg'); box('Total and direction', sh ? `${num(Q.mag, 2)} mm at ${num(Q.dir, 1)}°` : H, 'from the vertical');
    box('Principal axis (theory)', num(P.thp, 1) + '°', 'major axis from the long leg’s normal (x)'); box('I_max, I_min', `${sig(P.Imax / 1e3, 3)}, ${sig(P.Imin / 1e3, 3)}`, '× 10³ mm⁴, nominal section'); }
  if (e === 'chan') { const P = V.chanProps(SP.chan.h, SP.chan.b, SP.chan.t);
    box('Shear centre (measured)', sh ? num(Q.es, 2) + ' mm' : H, 'zero-twist point of your line'); box('Theory 3b²/(6b + h)', num(P.es, 2) + ' mm', 'outside the web');
    box('Twist per mm of offset', sh ? num(-Q.m, 4) + ' mrad' : H, `at ${sel.s.m} kg, falling as the load moves out`); box('Difference', sh ? num(Q.es - P.es, 2) + ' mm' : H, ''); }
  if (e === 'wag') { const last = Q[Q.length - 1], st = V.wagnerState(B, 4000), nom = V.wagnerState(NOM, 0);
    box('Principal-strain angle at 4 kN', sh ? num(last.th, 1) + '°' : H, '45° in pure shear'); box('Stiffener stress at 4 kN', sh ? num(last.ss, 1) + ' MPa' : H, 'compression');
    box('Web buckling (theory)', num(st.tcr / 1e6, 2) + ' MPa', `at W ≈ ${num(st.tcr * SP.wag.d * B.tWag / 1e6, 0)} N`); box('Wagner angle α', num(st.aW / D2R, 1) + '°', `k = ${num(st.k, 2)} at 4 kN (Kuhn)`); }
  $('out').innerHTML = o.join('');
}

/* ---------------- work it out ---------------- */
function ask() {
  const e = S.exp, sel = selRun(), el = $('ask');
  if (!sel) { el.innerHTML = '<p class="muted">Run a load test first. The questions use your own readings.</p>'; return; }
  const R = sel.R, Q = solve(e, R), qs = [];
  if (e === 'beam') { const r = R.rows[R.rows.length - 1], z = (R.rows[0].up + R.rows[0].down) / 2;
    qs.push(['d', 'Deflection at 2 kg', 'mean of loading and unloading, minus the empty-hanger mean (mm)', (r.up + r.down) / 2 - z, 0, 0.006, 'δ = (loading + unloading)/2 at 2 kg minus the same for 0 kg.']);
    qs.push(['k', 'Slope δ/W', 'mm per N, best line through the origin', Q.k * 1000, 0.02, 0, 'Least squares through the origin: Σ(Wδ)/Σ(W²).']);
    qs.push(['E', 'Young’s modulus E', 'GPa, with the nominal 25 × 6 mm section', Q.E / 1e9, 0.025, 0, `E = [b x (L² − b² − x²)/(6 I L)] / (δ/W), with I = 25 × 6³/12 = 450 mm⁴, L = 900 mm, a = ${sel.s.at} mm, x = ${sel.s.gauge} mm.`]); }
  if (e === 'strut') { const i = askRow(R), r = R.rows[i], z = R.rows[0].r;
    qs.push(['dp', `δ/P at P = ${num(r.P, 1)} N`, 'mm/N', (r.r - z) / r.P, 0.01, 0.00002, 'δ = dial − dial at zero load; divide by P.']);
    qs.push(['pc', 'Critical load P_cr', 'N, slope of the Southwell line', Q.Pcr, 0.04, 0, 'Fit a straight line through δ against δ/P for the readings with a clear deflection; the slope is P_cr.']);
    qs.push(['a0', 'Initial bow a₀', 'mm, from the intercept', Q.a0, 0.15, 0.05, 'δ = P_cr(δ/P) − a₀: the intercept on the δ axis is −a₀.']); }
  if (e === 'angle') { qs.push(['u', 'Horizontal tip deflection u at 2 kg', 'mm', Q.u, 0, 0.012, 'Reading at 2 kg minus the reading with the empty hanger.']); qs.push(['v', 'Vertical tip deflection v at 2 kg', 'mm, downward positive', Q.v, 0, 0.012, 'Reading at 2 kg minus the reading with the empty hanger.']);
    qs.push(['dir', 'Direction of the deflection', 'degrees from the vertical, toward the horizontal gauge positive', Q.dir, 0, 1, 'tan ψ = u / v.']); }
  if (e === 'chan') { const hl = askHole(), i = SP.chan.holes.indexOf(hl);
    qs.push(['ph', `Twist with the load in hole ${hl > 0 ? '+' : ''}${hl}`, 'milliradians', Q.pts[i][1], 0.03, 0.01, 'φ = [(δ₁ − δ₁,empty) − (δ₂ − δ₂,empty)] / s, s = 100 mm.']);
    qs.push(['es', 'Shear centre e_s', 'mm from the web mid-line', Q.es, 0, 1, 'Fit a straight line through twist against hole position; e_s is where it crosses zero twist.']); }
  if (e === 'wag') { const r = R.rows[R.rows.length - 1], q = Q[Q.length - 1];
    qs.push(['th', 'Principal-strain direction at 4000 N', 'degrees from the beam axis', q.th, 0, 0.6, 'tan 2θ = (2ε₄₅ − ε₀ − ε₉₀)/(ε₀ − ε₉₀).']);
    qs.push(['e1', 'Maximum principal strain at 4000 N', 'µε', q.e1, 0.02, 2, 'ε₁ = (ε₀ + ε₉₀)/2 + √[((ε₀ − ε₉₀)/2)² + ((2ε₄₅ − ε₀ − ε₉₀)/2)²].']);
    qs.push(['ss', 'Stiffener stress at 4000 N', 'MPa (compression negative), E = 70 GPa', q.ss, 0.02, 0.2, 'σ = E ε, with ε in strain (µε × 10⁻⁶).']); }
  const saved = (S.ans[e + '|' + sel.i]) || {};
  el.innerHTML = qs.map(q => `<div class="q"><span>${SUB(q[1])}${q[2] ? `<small>${SUB(q[2])}</small>` : ''}</span><input inputmode="decimal" data-k="${q[0]}" value="${esc(saved[q[0]] || '')}" aria-label="${esc(PLAIN(q[1]))}"><span class="m" data-m="${q[0]}"></span></div>`).join('') +
    `<div class="fb" id="fb"></div><div class="abtn"><button class="btn btn-primary" type="button" id="chk">Check my answers</button><button class="btn2" type="button" id="rev">${S.shown[e] ? 'Hide the calculation' : 'Show the full calculation'}</button></div>`;
  const read = () => { const o = {}; el.querySelectorAll('input').forEach(i => o[i.dataset.k] = i.value); S.ans[e + '|' + sel.i] = o; save(); return o; };
  el.querySelectorAll('input').forEach(i => i.oninput = read);
  $('chk').onclick = () => { const o = read(); let good = 0; const tips = [];
    qs.forEach(q => { const v = parseFloat(String(o[q[0]] || '').replace('−', '-').replace(',', '.')), m = el.querySelector(`[data-m="${q[0]}"]`);
      if (!isFinite(v)) { m.textContent = ''; m.className = 'm'; tips.push(`${PLAIN(q[1])}: no answer yet.`); return; }
      const okk = Math.abs(v - q[3]) <= Math.max(q[4] * Math.abs(q[3]), q[5]); m.textContent = okk ? '✓' : '✗'; m.className = 'm ' + (okk ? 'ok' : 'bad'); if (okk) good++; else tips.push(`${PLAIN(q[1])}: ${q[6]}`); });
    $('fb').innerHTML = good === qs.length ? 'All correct. Your full calculation is now shown in the table and the results.' : tips.map(t => SUB(esc(t))).join('<br>');
    if (good === qs.length) { S.shown[e] = true; save(); panels(); $('rev').textContent = 'Hide the calculation'; } };
  $('rev').onclick = () => { S.shown[e] = !S.shown[e]; save(); panels(); $('rev').textContent = S.shown[e] ? 'Hide the calculation' : 'Show the full calculation'; };
}

/* ---------------- graphs ---------------- */
const COL = { you: '#1F6FB8', you2: '#7DB8F0', th: '#8796A8', pub: '#C0392B', mdl: '#1E8E5A', grid: 'rgba(50,54,59,.08)', ax: '#4E6277' };
function nice(a, b, n) { const st0 = (b - a) / n, p = Math.pow(10, Math.floor(Math.log10(st0))), f = st0 / p; return (f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10) * p; }
function plot(cv, o) {
  const g = cv.getContext('2d'), W = cv.width, H = cv.height, L = 78, R = 18, Tp = 16, Bm = 62, pw = W - L - R, ph = H - Tp - Bm;
  g.clearRect(0, 0, W, H); g.font = '15px Archivo, system-ui, sans-serif'; g.textBaseline = 'middle';
  const [x0, x1] = o.xr, [y0, y1] = o.yr, X = x => L + (x - x0) / (x1 - x0) * pw, Y = y => Tp + ph - (y - y0) / (y1 - y0) * ph, sx = o.xs || nice(x0, x1, 6), sy = o.ys || nice(y0, y1, 6);
  g.strokeStyle = COL.grid; g.lineWidth = 1; g.fillStyle = COL.ax;
  for (let x = Math.ceil(x0 / sx - 1e-9) * sx; x <= x1 + 1e-9; x += sx) { g.beginPath(); g.moveTo(X(x), Tp); g.lineTo(X(x), Tp + ph); g.stroke(); g.textAlign = 'center'; g.fillText((+x.toFixed(6)).toString().replace('-', '−'), X(x), Tp + ph + 18); }
  for (let y = Math.ceil(y0 / sy - 1e-9) * sy; y <= y1 + 1e-9; y += sy) { g.beginPath(); g.moveTo(L, Y(y)); g.lineTo(L + pw, Y(y)); g.stroke(); g.textAlign = 'right'; g.fillText((+y.toFixed(6)).toString().replace('-', '−'), L - 8, Y(y)); }
  if (o.zero && y0 < 0 && y1 > 0) { g.strokeStyle = 'rgba(50,54,59,.3)'; g.beginPath(); g.moveTo(L, Y(0)); g.lineTo(L + pw, Y(0)); g.stroke(); }
  if (o.zx && x0 < 0 && x1 > 0) { g.strokeStyle = 'rgba(50,54,59,.3)'; g.beginPath(); g.moveTo(X(0), Tp); g.lineTo(X(0), Tp + ph); g.stroke(); }
  g.strokeStyle = 'rgba(50,54,59,.35)'; g.strokeRect(L, Tp, pw, ph); g.fillStyle = COL.ax; g.textAlign = 'center'; g.fillText(o.xl, L + pw / 2, H - 14);
  g.save(); g.translate(18, Tp + ph / 2); g.rotate(-Math.PI / 2); g.fillText(o.yl, 0, 0); g.restore();
  g.save(); g.beginPath(); g.rect(L, Tp, pw, ph); g.clip();
  for (const s of o.s) { if (!s.p || !s.p.length) continue; g.strokeStyle = s.c; g.fillStyle = s.c; g.lineWidth = s.w || 2; g.setLineDash(s.dash || []);
    if (s.k === 'line') { g.beginPath(); s.p.forEach((q, i) => i ? g.lineTo(X(q[0]), Y(q[1])) : g.moveTo(X(q[0]), Y(q[1]))); g.stroke(); }
    else s.p.forEach(q => { const px = X(q[0]), py = Y(q[1]); g.beginPath(); if (s.k === 'sq') g.rect(px - 4.5, py - 4.5, 9, 9); else if (s.k === 'tri') { g.moveTo(px, py - 6); g.lineTo(px + 5.5, py + 4); g.lineTo(px - 5.5, py + 4); g.closePath(); } else g.arc(px, py, 4.5, 0, 2 * Math.PI); if (s.k === 'o') { g.lineWidth = 1.6; g.stroke(); } else g.fill(); });
    g.setLineDash([]); }
  g.restore();
  const items = o.s.filter(s => s.lab); g.font = '14px Archivo, system-ui, sans-serif'; g.textAlign = 'left';
  const lw = Math.max(0, ...items.map(s => g.measureText(s.lab).width)) + 40; let lx = o.legR ? L + pw - lw - 4 : L + 10, ly = o.legB ? Tp + ph - 14 - (items.length - 1) * 21 : Tp + 14;
  if (items.length) { g.fillStyle = 'rgba(255,255,255,.9)'; g.fillRect(lx - 6, ly - 12, lw, items.length * 21 + 4); }
  items.forEach((s, i) => { const y = ly + i * 21; g.strokeStyle = s.c; g.fillStyle = s.c; g.lineWidth = s.w || 2; g.setLineDash(s.dash || []);
    if (s.k === 'line') { g.beginPath(); g.moveTo(lx, y); g.lineTo(lx + 24, y); g.stroke(); } else { g.beginPath(); if (s.k === 'sq') g.rect(lx + 7, y - 4.5, 9, 9); else if (s.k === 'tri') { g.moveTo(lx + 12, y - 6); g.lineTo(lx + 17.5, y + 4); g.lineTo(lx + 6.5, y + 4); g.closePath(); } else g.arc(lx + 12, y, 4.5, 0, 2 * Math.PI); if (s.k === 'o') { g.lineWidth = 1.6; g.stroke(); } else g.fill(); }
    g.setLineDash([]); g.fillStyle = COL.ax; g.fillText(s.lab, lx + 32, y); });
}
function graphs() {
  const e = S.exp, sel = selRun(), g1 = $('g1'), g2 = $('g2');
  if (e === 'beam') {
    let s1 = [], mx = 10; if (sel) { const R = sel.R, z = (R.rows[0].up + R.rows[0].down) / 2, Q = V.solveBeam(R), up = R.rows.map(r => [r.W, r.up - R.rows[0].up]), dn = R.rows.map(r => [r.W, r.down - R.rows[0].down]); mx = Math.max(1, ...up.map(p => p[1])) * 1.15;
      s1 = [{ k: 'line', c: COL.mdl, w: 1.5, dash: [6, 4], p: [[0, 0], [22, 22 * Q.k * 1000]], lab: `Best line: ${num(Q.k * 1000, 4)} mm/N` }, { k: 'pt', c: COL.you, p: up, lab: 'Loading' }, { k: 'o', c: COL.you, p: dn, lab: 'Unloading' }]; }
    $('g1h').textContent = sel ? `Deflection against load · ${runLabel('beam', sel.s)}` : 'Deflection against load';
    plot(g1, { xr: [0, 22], yr: [0, Math.ceil(mx)], xs: 4, xl: 'Load W (N)', yl: 'Deflection δ (mm)', s: s1 }); $('g1c').textContent = 'A straight line through the origin: the beam is linear elastic, and loading and unloading agree.';
    const pairs = []; S.runs.beam.forEach(s => { if (s.at < s.gauge) { const p = S.runs.beam.find(q => q.at === s.gauge && q.gauge === s.at); if (p) pairs.push([V.solveBeam(runOf('beam', s)).k * 1e6, V.solveBeam(runOf('beam', p)).k * 1e6]); } });
    const m = Math.max(400, ...pairs.flat()) * 1.1; $('g2h').textContent = 'Maxwell’s reciprocal theorem';
    plot(g2, { xr: [0, m], yr: [0, m], xl: 'δ₂₁ per unit load (mm per kN)', yl: 'δ₁₂ per unit load (mm per kN)', legB: true, legR: true, s: [{ k: 'line', c: COL.th, w: 1.4, dash: [5, 4], p: [[0, 0], [m, m]], lab: 'δ₁₂ = δ₂₁' }, { k: 'pt', c: COL.you, p: pairs, lab: 'Your pairs of swapped tests' }] });
    $('g2c').textContent = pairs.length ? 'Each point is one pair of tests with the load and the gauge swapped; on the line the theorem holds.' : 'Run a test, then the same test with the load and the gauge positions swapped, to plot a pair.'; return; }
  if (e === 'strut') {
    const all = S.runs.strut.map(s => ({ s, R: runOf('strut', s) })), sym = { pp: 'pt', fp: 'sq', ff: 'tri', fr: 'o' }, s1 = [], s2 = [];
    let pm = 50; all.forEach(({ s, R }) => { const z = R.rows[0].r, pts = R.rows.map(r => [r.r - z, r.P]); pm = Math.max(pm, V.strutEuler(s.ends) * 1.08, ...pts.map(p => p[1]));
      s1.push({ k: 'line', c: COL.you2, w: 1.3, p: pts }, { k: sym[s.ends], c: COL.you, p: pts, lab: SP.strut.ends[s.ends].name }); s1.push({ k: 'line', c: COL.th, w: 1.2, dash: [5, 4], p: [[0, V.strutEuler(s.ends)], [10, V.strutEuler(s.ends)]] }); });
    if (all.length) s1.push({ k: 'line', c: COL.th, w: 1.2, dash: [5, 4], p: [], lab: 'Euler loads (nominal)' });
    $('g1h').textContent = 'Load against lateral deflection'; plot(g1, { xr: [0, 10], yr: [0, Math.ceil(pm / 20) * 20], xl: 'Lateral deflection δ (mm)', yl: 'Axial load P (N)', legB: true, legR: true, s: s1 });
    $('g1c').textContent = 'The deflection creeps at first, then runs away as the load approaches the critical load; the strut never quite reaches the Euler line.';
    if (sel) { const Q = V.solveStrut(sel.R), xm = Math.max(...Q.pts.map(p => p[0])) * 1.1; s2.push({ k: 'line', c: COL.mdl, w: 1.5, dash: [6, 4], p: [[0, -Q.a0], [xm, Q.Pcr * xm - Q.a0]], lab: `Slope P_cr = ${num(Q.Pcr, 1)} N`.replace('P_cr', 'Pcr') }, { k: 'pt', c: COL.you, p: Q.pts.map(p => [p[0], p[1]]), lab: 'Your readings' });
      $('g2h').textContent = `Southwell plot · ${SP.strut.ends[sel.s.ends].name}`; plot(g2, { xr: [0, xm], yr: [Math.min(0, -Q.a0 * 1.3), Math.max(...Q.pts.map(p => p[1])) * 1.1], xl: 'δ/P (mm/N)', yl: 'δ (mm)', zero: true, legB: true, legR: true, s: s2 }); }
    else { $('g2h').textContent = 'Southwell plot'; plot(g2, { xr: [0, 0.2], yr: [0, 10], xl: 'δ/P (mm/N)', yl: 'δ (mm)', s: [] }); }
    $('g2c').textContent = 'The points fall on a straight line once the deflection is clear of the gauge resolution; its slope is the critical load and its intercept the initial bow.'; return; }
  if (e === 'angle') {
    const P = V.angleProps(SP.angle.a, SP.angle.w, SP.angle.t), Pm = { Ixx: P.Ixx * 1e-12, Iyy: P.Iyy * 1e-12, Ixy: P.Ixy * 1e-12 }, th = [], vec = [], dirT = [], vecT = [];
    for (let t = 0; t <= 360; t += 3) { const r = t * D2R, W = 2 * g0, d = V.angleTip(Pm, 69e9, SP.angle.L / 1000, -W * Math.sin(r), -W * Math.cos(r)), u = (d[0] * Math.cos(r) - d[1] * Math.sin(r)) * 1000, v = -(d[0] * Math.sin(r) + d[1] * Math.cos(r)) * 1000; dirT.push([t, Math.atan2(u, v) / D2R]); vecT.push([u, v]); }
    S.runs.angle.forEach(s => { const Q = V.solveAngle(runOf('angle', s)); th.push([s.th, Q.dir]); vec.push([Q.u, Q.v]); }); th.sort((a, b) => a[0] - b[0]);
    $('g1h').textContent = 'Direction of the deflection against the section angle';
    plot(g1, { xr: [0, 360], yr: [-90, 90], xs: 45, ys: 30, xl: 'Section angle θ (°)', yl: 'Deflection from the vertical ψ (°)', zero: true, legB: true, s: [{ k: 'line', c: COL.th, w: 1.4, dash: [5, 4], p: dirT, lab: 'Theory (nominal section)' }, { k: 'pt', c: COL.you, p: th, lab: 'Your readings' }] });
    $('g1c').textContent = `Where the curve crosses zero the deflection is in line with the load: the principal axes, at θ ≈ ${num(((90 - P.thp) % 180 + 180) % 180, 1)}° and ${num((((90 - P.thp) % 180 + 180) % 180 + 90) % 180, 1)}° in theory (and every 180° after).`;
    const mm = Math.max(8, ...vecT.flat().map(Math.abs)) * 1.1; $('g2h').textContent = 'Tip deflection at 2 kg, seen along the beam';
    plot(g2, { xr: [-mm, mm], yr: [-mm * 0.25, mm], xl: 'Horizontal u (mm)', yl: 'Downward v (mm)', zero: true, zx: true, legB: false, s: [{ k: 'line', c: COL.th, w: 1.4, dash: [5, 4], p: vecT, lab: 'Theory: the deflection circle' }, { k: 'pt', c: COL.you, p: vec, lab: 'Your readings' }] });
    $('g2c').textContent = 'As the section turns under the same load, the tip traces a circle, the flexibility counterpart of Mohr’s circle. The largest deflection comes when the load lies along the weak principal axis, the smallest along the strong one.'; return; }
  if (e === 'chan') {
    const P = V.chanProps(SP.chan.h, SP.chan.b, SP.chan.t), s1 = [{ k: 'line', c: COL.pub, w: 1.4, dash: [5, 4], p: [[P.es, -30], [P.es, 30]], lab: `Theory e_s = ${num(P.es, 2)} mm`.replace('e_s', 'es') }];
    let ym = 5; if (sel) { const Q = V.solveChan(sel.R); ym = Math.max(2, ...Q.pts.map(p => Math.abs(p[1]))) * 1.2; s1.push({ k: 'line', c: COL.mdl, w: 1.5, dash: [6, 4], p: [[-25, Q.m * -25 + Q.c], [55, Q.m * 55 + Q.c]], lab: `Your line: zero twist at ${num(Q.es, 2)} mm` }, { k: 'pt', c: COL.you, p: Q.pts, lab: 'Your readings' }); }
    $('g1h').textContent = 'Twist against load position'; plot(g1, { xr: [-25, 55], yr: [-ym, ym], xs: 10, xl: 'Hole position e (mm from the web, outward positive)', yl: 'Twist φ (mrad)', zero: true, zx: true, legB: true, legR: true, s: s1 });
    $('g1c').textContent = 'The twist changes sign where the load passes through the shear centre, outside the web.';
    const s2 = []; if (sel) { const R = sel.R; s2.push({ k: 'pt', c: COL.you, p: R.rows.map(r => [r.e, r.d1 - r.z1]), lab: 'Gauge 1 (inside the web)' }, { k: 'sq', c: COL.mdl, p: R.rows.map(r => [r.e, r.d2 - r.z2]), lab: 'Gauge 2 (outside)' }); }
    const all = s2.flatMap(z => z.p.map(q => q[1])); $('g2h').textContent = 'Gauge deflections against load position';
    plot(g2, { xr: [-25, 55], yr: [Math.min(-0.5, ...all) * 1.15, Math.max(0.5, ...all) * 1.15], xs: 10, xl: 'Hole position e (mm)', yl: 'Deflection (mm)', zero: true, legB: true, s: s2 });
    $('g2c').textContent = 'The two gauges read the same where there is no twist: only the bending deflection is left there.'; return; }
  /* Wagner */
  const s1 = [], s2 = []; if (sel) { const R = sel.R, Q = V.solveWag(R); s1.push({ k: 'pt', c: COL.you, p: R.rows.map(r => [r.W, r.r45]), lab: 'ε₄₅ (rosette)' }, { k: 'sq', c: COL.mdl, p: R.rows.map(r => [r.W, r.r0]), lab: 'ε₀' }, { k: 'tri', c: '#B7791F', p: R.rows.map(r => [r.W, r.r90]), lab: 'ε₉₀' }, { k: 'o', c: COL.pub, p: R.rows.map(r => [r.W, r.rs]), lab: 'Stiffener' });
    const Wc = V.wagnerState(B, 0).tcr * SP.wag.d * B.tWag / 1e6; s1.push({ k: 'line', c: COL.th, w: 1.2, dash: [5, 4], p: [[Wc, -600], [Wc, 2000]], lab: 'Web buckles (theory)' });
    const kp = [], kt = []; R.rows.forEach((r, i) => { if (!i) return; kp.push([r.W, -Q[i].ss]); }); for (let W = 0; W <= 4000; W += 50) kt.push([W, -V.wagnerState(NOM, W).ss / 1e6]);
    s2.push({ k: 'line', c: COL.th, w: 1.4, dash: [5, 4], p: kt, lab: 'Kuhn, nominal web' }, { k: 'pt', c: COL.you, p: kp, lab: 'Your stiffener gauge' });
    const comp = []; for (let W = 0; W <= 4000; W += 200) { const s = V.wagnerState(NOM, W); comp.push([W, W / (SP.wag.d) * SP.wag.bs * Math.tan(s.aW) / SP.wag.AS]); } s2.push({ k: 'line', c: COL.pub, w: 1.2, dash: [2, 3], p: comp, lab: 'Complete tension field (Wagner)' }); }
  $('g1h').textContent = 'Strain readings against load'; plot(g1, { xr: [0, 4000], yr: [-500, 1800], xs: 1000, ys: 500, xl: 'Load W (N)', yl: 'Strain (µε)', zero: true, legB: false, s: s1 });
  $('g1c').textContent = 'Before buckling the rosette sees pure shear (ε₀ and ε₉₀ near zero) and the stiffener nothing. After it, the tension field stretches the web along the folds and squeezes the stiffeners.';
  $('g2h').textContent = 'Stiffener compression against load'; plot(g2, { xr: [0, 4000], yr: [0, 80], xs: 1000, xl: 'Load W (N)', yl: 'Stiffener stress (MPa, compression)', legB: false, s: s2 });
  $('g2c').textContent = 'The measured stiffener load lies between zero and Wagner’s complete tension field, as Kuhn’s incomplete-diagonal-tension theory predicts.';
}

/* ---------------- the rig ---------------- */
const cv = $('rig'), g = cv.getContext('2d'); if (MOB) { cv.width = 760; cv.height = 620; ['g1', 'g2'].forEach(id => { $(id).width = 480; $(id).height = 440; }); }
let shown = {}; /* smoothed live values for drawing */
function dialFace(x, y, r, val, label) {
  g.save(); g.translate(x, y); const grd = g.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r); grd.addColorStop(0, '#FFFFFF'); grd.addColorStop(1, '#DCE4EC');
  g.fillStyle = '#3A3F46'; g.beginPath(); g.arc(0, 0, r + 6, 0, 7); g.fill(); g.fillStyle = grd; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill();
  g.strokeStyle = '#3A3F46'; for (let i = 0; i < 100; i++) { const a = i / 100 * 2 * Math.PI - Math.PI / 2, l = i % 10 === 0 ? 0.16 : i % 5 === 0 ? 0.11 : 0.07; g.lineWidth = i % 10 === 0 ? 1.6 : 0.8; g.beginPath(); g.moveTo(Math.cos(a) * r * 0.92, Math.sin(a) * r * 0.92); g.lineTo(Math.cos(a) * r * (0.92 - l), Math.sin(a) * r * (0.92 - l)); g.stroke(); }
  g.fillStyle = '#3A3F46'; g.font = FONT(r > 40 ? 11 : 9); g.textAlign = 'center'; g.textBaseline = 'middle'; for (let i = 0; i < 10; i++) { const a = i / 10 * 2 * Math.PI - Math.PI / 2; g.fillText(i * 10, Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62); }
  /* revolution counter */
  g.strokeStyle = '#8796A8'; g.lineWidth = 1; g.beginPath(); g.arc(0, r * 0.33, r * 0.2, 0, 7); g.stroke(); const ra = (Math.floor(val) % 10) / 10 * 2 * Math.PI - Math.PI / 2; g.strokeStyle = '#3A3F46'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(0, r * 0.33); g.lineTo(Math.cos(ra) * r * 0.17, r * 0.33 + Math.sin(ra) * r * 0.17); g.stroke();
  const a = ((val % 1) + 1) % 1 * 2 * Math.PI - Math.PI / 2; g.strokeStyle = '#C0392B'; g.lineWidth = 2.2; g.beginPath(); g.moveTo(-Math.cos(a) * r * 0.15, -Math.sin(a) * r * 0.15); g.lineTo(Math.cos(a) * r * 0.86, Math.sin(a) * r * 0.86); g.stroke();
  g.fillStyle = '#C0392B'; g.beginPath(); g.arc(0, 0, 3.5, 0, 7); g.fill();
  g.restore(); g.fillStyle = '#C9D8E6'; g.font = FONT(15); g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillText(`${label}: ${num(val, 2)} mm`, x, y + r + 28);
}
function bar(x0, y0, x1, y1, w, c) { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); }
function weights(x, y, n) { g.strokeStyle = '#B9C7D6'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 26); g.stroke(); for (let i = 0; i < n; i++) { g.fillStyle = i % 2 ? '#7F8C99' : '#95A3B1'; g.fillRect(x - 16, y + 28 + i * 9, 32, 8); } g.fillStyle = '#B9C7D6'; g.fillRect(x - 18, y + 28 + n * 9, 36, 4); }
function draw(t) {
  const W = cv.width, H = cv.height, e = S.exp, k = MOB ? W / 1200 : 1; if (!LV) live();
  const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#1F2226'); bg.addColorStop(1, '#151719'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
  g.textBaseline = 'alphabetic';
  if (e === 'beam') { const x0 = W * 0.08, x1 = W * (MOB ? 0.8 : 0.7), yb = H * 0.42, sx = (x1 - x0) / SP.beam.L, amp = 7, y = xm => yb + LV.shape(Math.max(0, Math.min(0.9, xm / 1000))) * amp;
    g.fillStyle = '#30343A'; g.fillRect(0, H * 0.78, W, H * 0.22); [0, SP.beam.L].forEach(xm => { const px = x0 + xm * sx; g.fillStyle = '#5F7790'; g.beginPath(); g.moveTo(px, yb + 6); g.lineTo(px - 14, H * 0.78); g.lineTo(px + 14, H * 0.78); g.fill(); });
    g.strokeStyle = '#C9D6E2'; g.lineWidth = 7; g.beginPath(); for (let xm = -40; xm <= SP.beam.L + 40; xm += 10) { const px = x0 + xm * sx, py = y(xm); xm > -40 ? g.lineTo(px, py) : g.moveTo(px, py); } g.stroke();
    const ha = x0 + S.beam.at * sx; weights(ha, y(S.beam.at) + 4, Math.round(S.beam.m / 0.5));
    const gx = x0 + S.beam.gauge * sx, gy = y(S.beam.gauge); g.fillStyle = '#9FB6CC'; g.fillRect(gx - 2, gy - 60, 4, 56); g.fillStyle = '#464B53'; g.fillRect(gx - 10, gy - 92, 20, 34);
    SP.beam.stations.forEach(xm => { g.fillStyle = 'rgba(159,182,204,.6)'; g.font = FONT(14); g.textAlign = 'center'; g.fillText(xm, x0 + xm * sx, H * 0.78 + 24 * (MOB ? 1.5 : 1)); });
    dialFace(MOB ? W * 0.42 : W * 0.86, MOB ? H * 0.14 : H * 0.36, MOB ? 56 : 76, B.zero[0] + LV.g, 'Dial gauge');
    g.fillStyle = '#7F9BB6'; g.font = FONT(14); g.textAlign = 'left'; g.fillText('Deflection drawn 7 times larger', 14, H - 14); return; }
  if (e === 'strut') { const cx = W * (MOB ? 0.33 : 0.3), y0 = H * 0.18, y1 = H * 0.86, Lp = y1 - y0, amp = 6, ends = S.strut.ends;
    const shape = s => ends === 'pp' ? Math.sin(Math.PI * s) : ends === 'ff' ? (1 - Math.cos(2 * Math.PI * s)) / 2 : ends === 'fr' ? 1 - Math.cos(Math.PI * s / 2) : -0.22255 * Math.sin(4.4934 * s) + Math.cos(4.4934 * s) + s - 1;   /* fixed at the foot, pinned at the top */
    let smax = 0, sAt = 0; for (let i = 0; i <= 100; i++) { const v = Math.abs(shape(i / 100)); if (v > smax) { smax = v; sAt = i / 100; } }
    const X = s => cx + LV.d * amp * shape(s) / (smax || 1);
    g.fillStyle = '#30343A'; g.fillRect(cx - 120, y0 - 40, 240, 26); g.fillRect(cx - 120, y1 + 14, 240, 26); g.fillStyle = '#3F444C'; g.fillRect(cx - 120, y0 - 40, 12, y1 - y0 + 80); g.fillRect(cx + 108, y0 - 40, 12, y1 - y0 + 80);
    g.strokeStyle = '#C9D6E2'; g.lineWidth = 6; g.beginPath(); for (let i = 0; i <= 60; i++) { const s = i / 60, py = y1 - s * Lp; i ? g.lineTo(X(s), py) : g.moveTo(X(s), py); } g.stroke();
    const endDraw = (y, fixed, top) => { if (fixed) { g.fillStyle = '#5F7790'; g.fillRect(cx - 18, top ? y - 14 : y, 36, 14); } else { g.fillStyle = '#5F7790'; g.beginPath(); top ? (g.moveTo(cx, y), g.lineTo(cx - 12, y - 14), g.lineTo(cx + 12, y - 14)) : (g.moveTo(cx, y), g.lineTo(cx - 12, y + 14), g.lineTo(cx + 12, y + 14)); g.fill(); } };
    endDraw(y1, ends !== 'pp', false); if (ends !== 'fr') endDraw(y0, ends === 'ff', true); else { g.fillStyle = '#5F7790'; g.fillRect(X(1) - 10, y0 - 8, 20, 8); }
    g.fillStyle = '#031109'; g.strokeStyle = '#1E3A2A'; g.lineWidth = 1; g.fillRect(cx - 70, y0 - 86, 140, 36); g.strokeRect(cx - 70, y0 - 86, 140, 36); g.fillStyle = '#8CF5B8'; g.font = (MOB ? 24 : 19) + 'px Consolas, Menlo, monospace'; g.textAlign = 'center'; g.fillText(num(LV.P, 1) + ' N', cx, y0 - 61); g.fillStyle = '#7F9BB6'; g.font = FONT(13); g.fillText('load cell', cx + 118, y0 - 62);
    const gy = y1 - sAt * Lp; g.fillStyle = '#9FB6CC'; g.fillRect(X(sAt) + 6, gy - 2, 70, 4);
    dialFace(MOB ? W * 0.66 : W * 0.66, H * 0.45, MOB ? 62 : 78, B.zero[1] + LV.d, 'Lateral gauge');
    g.fillStyle = '#7F9BB6'; g.font = FONT(14); g.textAlign = 'left'; g.fillText(`${SP.strut.ends[ends].name} · deflection drawn 6 times larger`, 14, H - 14);
    if (!MOB) { g.font = FONT(14); g.textAlign = 'right'; g.fillText(`Euler load (nominal) ${num(V.strutEuler(ends), 1)} N`, W - 16, H - 14); } return; }
  if (e === 'angle') { /* side view, left; end view of the section, right */
    const x0 = W * 0.06, x1 = W * (MOB ? 0.42 : 0.42), yb = H * (MOB ? 0.22 : 0.3), v = LV.v * 6;
    g.fillStyle = '#3F444C'; g.fillRect(x0 - 26, yb - 60, 26, 120); g.strokeStyle = '#C9D6E2'; g.lineWidth = 8; g.beginPath(); for (let i = 0; i <= 40; i++) { const s = i / 40, px = x0 + s * (x1 - x0), py = yb + v * s * s * (3 - s) / 2; i ? g.lineTo(px, py) : g.moveTo(px, py); } g.stroke();
    weights(x1, yb + v + 4, Math.round(S.angle.m / 0.5));
    const cxs = W * (MOB ? 0.36 : 0.62), cys = H * (MOB ? 0.7 : 0.5), sc = MOB ? 4.2 : 4.6, th = LV.th, P = LV.P, A = SP.angle, du = LV.u * 6, dv = LV.v * 6;
    const toS = (x, y) => { const X1 = (x - P.xc) * sc, Y1 = (y - P.yc) * sc, c = Math.cos(th), s = Math.sin(th); return [cxs + du + X1 * c - Y1 * s, cys + dv - (X1 * s + Y1 * c)]; };
    g.strokeStyle = 'rgba(159,182,204,.35)'; g.setLineDash([4, 5]); g.beginPath(); g.arc(cxs, cys, 6, 0, 7); g.stroke(); g.setLineDash([]);
    g.fillStyle = '#C9D6E2'; g.beginPath(); [[0, 0], [A.w, 0], [A.w, A.t], [A.t, A.t], [A.t, A.a], [0, A.a]].forEach((q, i) => { const p = toS(...q); i ? g.lineTo(...p) : g.moveTo(...p); }); g.closePath(); g.fill();
    const c0 = toS(P.xc, P.yc); [[P.thp, '#F5C46A'], [P.thp + 90, '#7DE3C3']].forEach(([a, col]) => { const r = (a * D2R) + th, L = 110; g.strokeStyle = col; g.lineWidth = 1.4; g.setLineDash([6, 4]); g.beginPath(); g.moveTo(c0[0] - Math.cos(r) * L, c0[1] + Math.sin(r) * L); g.lineTo(c0[0] + Math.cos(r) * L, c0[1] - Math.sin(r) * L); g.stroke(); g.setLineDash([]); });
    g.strokeStyle = '#F5A3A3'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(cxs, cys); g.lineTo(cxs + du, cys + dv); g.stroke();
    if (!MOB) { dialFace(W * 0.86, H * 0.27, 52, B.zero[2] + LV.u, 'Horizontal'); dialFace(W * 0.86, H * 0.72, 52, B.zero[3] + LV.v, 'Vertical'); }
    else { dialFace(W * 0.64, H * 0.12, 46, B.zero[2] + LV.u, 'Horizontal'); dialFace(W * 0.64, H * 0.4, 46, B.zero[3] + LV.v, 'Vertical'); }
    g.fillStyle = '#7F9BB6'; g.font = FONT(14); g.textAlign = 'left'; g.fillText(`Section at ${S.angle.th}° · principal axes dashed · deflection drawn 6 times larger`, 14, H - 14); return; }
  if (e === 'chan') { const cx = W * (MOB ? 0.34 : 0.3), cy = H * 0.34, sc = MOB ? 3.8 : 4.6, Sx = SP.chan, rot = LV.phi * 12, dy = LV.dB * 10;
    const es0 = LV.P.es, T = (x, y) => { const c = Math.cos(rot), s = Math.sin(rot), X = x - es0; return [cx + (es0 + X * c - y * s) * sc, cy + dy + (X * s + y * c) * sc]; };   /* the section turns about its shear centre */
    const P = (pts) => { g.beginPath(); pts.forEach((q, i) => { const p = T(...q); i ? g.lineTo(...p) : g.moveTo(...p); }); };
    /* channel, opening to the left (flanges toward negative e); web at x = 0 */
    g.strokeStyle = '#C9D6E2'; g.lineWidth = Sx.t * sc; P([[-Sx.b, -Sx.h / 2], [0, -Sx.h / 2], [0, Sx.h / 2], [-Sx.b, Sx.h / 2]]); g.stroke();
    g.strokeStyle = '#8FA7BF'; g.lineWidth = 11; P([[-30, Sx.h / 2 + 9], [90, Sx.h / 2 + 9]]); g.stroke(); g.strokeStyle = '#8FA7BF'; g.lineWidth = 3; P([[-28, Sx.h / 2 + 1], [-28, Sx.h / 2 + 8]]); g.stroke(); P([[2, Sx.h / 2 + 1], [2, Sx.h / 2 + 8]]); g.stroke();
    Sx.holes.forEach(h => { const p = T(h, Sx.h / 2 + 9); g.fillStyle = h === S.chan.e ? '#F5C46A' : '#1F2226'; g.beginPath(); g.arc(p[0], p[1], 2.6, 0, 7); g.fill(); });
    const hp = T(S.chan.e, Sx.h / 2 + 10); weights(hp[0] + 3, hp[1] + 2, Math.round(S.chan.m / 0.5));
    Sx.gx.forEach((x, i) => { const p = T(x, Sx.h / 2 + 10.2), gx0 = cx + x * sc, gy0 = cy + (Sx.h / 2 + 24) * sc; g.fillStyle = '#9FB6CC'; g.fillRect(p[0] - 2, p[1], 4, gy0 - p[1]); g.fillStyle = '#464B53'; g.fillRect(gx0 - 11, gy0, 22, 34); g.fillStyle = '#3F444C'; g.fillRect(gx0 - 30, gy0 + 34, 60, 10); g.fillStyle = '#C9D8E6'; g.font = FONT(15); g.textAlign = 'center'; g.fillText('Gauge ' + (i + 1), gx0, gy0 + 66); });
    if (S.shown.chan) { const p = T(V.chanProps(Sx.h, Sx.b, Sx.t).es, 0); g.strokeStyle = '#7DE3C3'; g.lineWidth = 2; g.beginPath(); g.moveTo(p[0] - 8, p[1]); g.lineTo(p[0] + 8, p[1]); g.moveTo(p[0], p[1] - 8); g.lineTo(p[0], p[1] + 8); g.stroke(); g.fillStyle = '#7DE3C3'; g.font = FONT(12); g.textAlign = 'left'; g.fillText('shear centre', p[0] + 10, p[1] + 4); }
    dialFace(MOB ? W * 0.66 : W * 0.7, H * (MOB ? 0.12 : 0.3), MOB ? 46 : 62, B.zero[4] + LV.d[0], 'Gauge 1'); dialFace(MOB ? W * 0.66 : W * 0.87, H * (MOB ? 0.4 : 0.3), MOB ? 46 : 62, B.zero[5] + LV.d[1], 'Gauge 2');
    g.fillStyle = '#7F9BB6'; g.font = FONT(14); g.textAlign = 'left'; g.fillText('End view of the free end · twist drawn 12 times larger', 14, H - 14); return; }
  /* Wagner beam, side view */
  const x0 = W * 0.08, x1 = W * (MOB ? 0.84 : 0.64), yt = H * (MOB ? 0.1 : 0.2), yb2 = H * (MOB ? 0.5 : 0.66), n = 4, pw = (x1 - x0) / n, st = LV;
  g.fillStyle = '#3F444C'; g.fillRect(x0 - 26, yt - 30, 26, yb2 - yt + 60);
  g.fillStyle = 'rgba(201,214,226,.16)'; g.fillRect(x0, yt, x1 - x0, yb2 - yt);
  if (st.k > 0) { const al = st.al, sp = 30 * (MOB ? 0.8 : 1), amp = Math.min(1, 0.25 + st.k * 1.4), dxw = (yb2 - yt) / Math.tan(al);
    for (let p = 0; p < n; p++) { const px = x0 + p * pw; g.save(); g.beginPath(); g.rect(px + 5, yt + 3, pw - 10, yb2 - yt - 6); g.clip();
      for (let i = -12; i < pw / sp + 2; i++) { const x = px + i * sp; /* one fold: a light ridge and a dark valley side by side */
        g.strokeStyle = `rgba(214,228,240,${0.10 + 0.22 * amp})`; g.lineWidth = sp * 0.42; g.beginPath(); g.moveTo(x, yb2); g.lineTo(x + dxw, yt); g.stroke();
        g.strokeStyle = `rgba(13,14,16,${0.18 + 0.3 * amp})`; g.lineWidth = sp * 0.28; g.beginPath(); g.moveTo(x + sp * 0.4, yb2); g.lineTo(x + sp * 0.4 + dxw, yt); g.stroke(); }
      g.restore(); } }
  g.fillStyle = '#C9D6E2'; g.fillRect(x0, yt - 8, x1 - x0, 10); g.fillRect(x0, yb2 - 2, x1 - x0, 10);
  for (let i = 1; i <= n; i++) { g.fillStyle = '#9FB6CC'; g.fillRect(x0 + i * pw - 4, yt, 8, yb2 - yt); }
  const rp = [x0 + 1.5 * pw, (yt + yb2) / 2]; g.strokeStyle = '#7DE3C3'; g.lineWidth = 2; [0, 45, 90].forEach(a => { const r = a * D2R; g.beginPath(); g.moveTo(rp[0] - Math.cos(r) * 14, rp[1] + Math.sin(r) * 14); g.lineTo(rp[0] + Math.cos(r) * 14, rp[1] - Math.sin(r) * 14); g.stroke(); });
  g.fillStyle = '#F5A3A3'; g.fillRect(x0 + 2 * pw - 4, rp[1] - 12, 8, 24);
  g.fillStyle = '#031109'; g.fillRect(x1 - 70, yb2 + 30, 140, 34); g.fillStyle = '#8CF5B8'; g.font = (MOB ? 24 : 19) + 'px Consolas, Menlo, monospace'; g.textAlign = 'center'; g.fillText(num(S.wag.W, 0) + ' N', x1, yb2 + 54);
  g.strokeStyle = '#B9C7D6'; g.lineWidth = 4; g.beginPath(); g.moveTo(x1, yb2 + 30); g.lineTo(x1, yb2 + 10); g.stroke();
  { const rows = [['Shear stress τ', num(st.tau / 1e6, 1) + ' MPa'], ['Web buckles at τcr', num(st.tcr / 1e6, 1) + ' MPa'], ['Tension factor k', num(st.k, 2)], ['Rosette ε₀ / ε₄₅ / ε₉₀', `${Math.round(st.ex * 1e6)} / ${Math.round(st.e45 * 1e6)} / ${Math.round(st.ey * 1e6)} µε`], ['Stiffener', Math.round(st.es * 1e6) + ' µε']];
    (MOB ? [rows[0], rows[2]] : rows).forEach((r, i) => { const tx = MOB ? 24 + i * W * 0.42 : W * 0.71, ty = MOB ? H * 0.7 : H * 0.2 + i * 56; g.textAlign = 'left'; g.fillStyle = '#7F9BB6'; g.font = FONT(14); g.fillText(r[0], tx, ty); g.fillStyle = '#DCE8F3'; g.font = FONT(19); g.fillText(r[1], tx, ty + 26); }); }
  g.fillStyle = '#7F9BB6'; g.font = FONT(14); g.textAlign = 'left'; g.fillText('Rosette (green) and stiffener gauge (red) · folds appear once the web buckles', 14, H - 14);
}
let vis = true; new IntersectionObserver(es => { vis = es[0].isIntersecting; }).observe(cv);
function frame(now) { if (vis) draw(now / 1000); $('st').textContent = S.exp === 'strut' && LV && LV.P > 0.85 * LV.Pc ? 'Near the critical load' : 'Steady'; $('st').className = 'st' + (S.exp === 'strut' && LV && LV.P > 0.85 * LV.Pc ? ' on' : ''); requestAnimationFrame(frame); }

/* ---------------- experiment sheet and checks ---------------- */
function sheet() { const E = EX[S.exp], th = E.theory.map(x => typeof x === 'string' ? `<p>${SUB(x)}</p>` : `<p class="eq">${SUB(x.f)}</p>`).join('');
  $('sheet').innerHTML = `<h2>Experiment ${E.no}: ${E.title}</h2><div class="g"><div><h3>Aim</h3><p>${SUB(E.aim)}</p><h3 style="margin-top:14px">Apparatus</h3><ul>${E.apparatus.map(a => `<li>${SUB(a)}</li>`).join('')}</ul></div><div><h3>Procedure</h3><ol>${E.procedure.map(a => `<li>${SUB(a)}</li>`).join('')}</ol></div><div style="grid-column:1/-1"><h3>Theory</h3>${th}</div></div>`;
  $('viva').innerHTML = VIVA[S.exp].map(q => `<details><summary>${SUB(q[0])}</summary><p>${SUB(q[1])}</p></details>`).join(''); }
function cmp() {
  const rows = [], P = V.chanProps(60, 30, 2), A = V.angleProps(40, 25, 3);
  rows.push(['Mid-span deflection, WL³/48EI', num(1 / 48, 6), num(V.ssDefl(1, 0.5, 0.5, 1, 1), 6), 'Simple beam theory']);
  rows.push(['Maxwell: δ at 600 mm from a load at 300 mm, and back', 'equal', `${num(V.ssDefl(0.9, 0.3, 0.6, 19.62, 31.05) * 1000, 4)} and ${num(V.ssDefl(0.9, 0.6, 0.3, 19.62, 31.05) * 1000, 4)} mm`, 'Maxwell (1864)']);
  rows.push(['Euler load, 700 × 25 × 3 mm strut, pinned', num(Math.PI ** 2 * 69e9 * 56.25e-12 / 0.49, 1) + ' N', num(V.strutEuler('pp'), 1) + ' N', 'Euler; Timoshenko & Gere']);
  { const B2 = V.bench('CHECK'), X = V.strutRun(B2, { ends: 'pp', step: 5 }), Q = V.solveStrut(X); rows.push(['Southwell plot recovers the specimen’s critical load', num(X.Pc, 1) + ' N', num(Q.Pcr, 1) + ' N', 'Southwell (1932)']); }
  rows.push(['Angle 40 × 25 × 3: principal axis and I_max, I_min', 'Mohr’s circle', `${num(A.thp, 2)}°, ${sig(A.Imax, 4)} and ${sig(A.Imin, 4)} mm⁴`, 'Megson, unsymmetrical bending']);
  rows.push(['Channel shear centre 3b²/(6b + h)', num(3 * 900 / 240, 3) + ' mm', num(P.es, 3) + ' mm', 'Megson, open sections']);
  { const mu = Math.sqrt(26e9 * P.J * 1e-12 / (69e9 * P.Gam * 1e-18)); rows.push(['Twist with warping restrained / free (600 mm channel)', 'less than 1', num(V.chanTwist(1, 26e9, P.J * 1e-12, 69e9, P.Gam * 1e-18, 0.6, true) / V.chanTwist(1, 26e9, P.J * 1e-12, 69e9, P.Gam * 1e-18, 0.6, false), 3), 'Timoshenko & Gere, torsion-bending (μL = ' + num(mu * 0.6, 2) + ')']); }
  { const s = V.wagnerState(NOM, 0); rows.push(['Wagner fold angle for this beam', '45° to 40°', num(s.aW / D2R, 2) + '°', 'Wagner; Kuhn, NACA TN 2661']); }
  $('cmp').innerHTML = '<tr><th>Check</th><th>Theory</th><th>This lab</th><th>Source</th></tr>' + rows.map(r => `<tr><td>${SUB(r[0])}</td><td class="n">${r[1]}</td><td class="n">${r[2]}</td><td class="src">${r[3]}</td></tr>`).join('');
}

/* ---------------- lab record ---------------- */
window.LabRecordData = function () { const D = record(); if (!D) return null; const P = v => Array.isArray(v) ? v.map(P) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, k === 'src' ? x : P(x)])) : PLAIN(v); return P(D); };
function record() {
  const e = S.exp, E = EX[e], sel = selRun(); if (!sel) return null; const R = sel.R, Q = solve(e, R), fig = (id, cap) => { const c = $(id); return { src: c.toDataURL('image/png'), fmt: 'PNG', w: c.width, h: c.height, caption: cap, maxW: 150 }; };
  const base = { page: 'aircraft-structures-lab.html', file: `Lab record - Aircraft Structures Experiment ${E.no}`, short: E.short, title: `Experiment ${E.no}: ${E.title}`, aim: E.aim, apparatus: E.apparatus, theory: E.theory, procedure: E.procedure, viva: VIVA[e],
    figures: [{ src: cv.toDataURL('image/jpeg', 0.85), fmt: 'JPEG', w: cv.width, h: cv.height, caption: 'The test rig', maxW: 160 }, fig('g1', $('g1h').textContent), fig('g2', $('g2h').textContent)] };
  if (e === 'beam') { const z = (R.rows[0].up + R.rows[0].down) / 2, I = V.beamNominalEI(), L = 0.9, a = sel.s.at / 1000, x = sel.s.gauge / 1000, b = L - Math.max(a, x), xx = Math.min(a, x);
    const pairs = S.runs.beam.filter(s => s.at < s.gauge && S.runs.beam.find(q => q.at === s.gauge && q.gauge === s.at)).map(s => { const p = S.runs.beam.find(q => q.at === s.gauge && q.gauge === s.at); return [`${s.at} / ${s.gauge}`, num(V.solveBeam(runOf('beam', s)).k * 1e6, 2), num(V.solveBeam(runOf('beam', p)).k * 1e6, 2)]; });
    return Object.assign(base, { observations: [{ caption: `Load at ${sel.s.at} mm, gauge at ${sel.s.gauge} mm`, head: ['Mass (kg)', 'W (N)', 'Loading', 'Unloading', 'Mean', 'δ (mm)'], rows: R.rows.map(r => [num(r.m, 1), num(r.W, 3), num(r.up, 2), num(r.down, 2), num((r.up + r.down) / 2, 3), num((r.up + r.down) / 2 - z, 3)]) }, ...(pairs.length ? [{ caption: 'Reciprocal tests (flexibility, mm per kN)', head: ['Points 1 / 2', 'Load at 1, gauge at 2', 'Load at 2, gauge at 1'], rows: pairs }] : [])],
      calc: [`I = b d³/12 = 25 × 6³/12 = 450 mm⁴ (nominal).`, `Best line through the origin: δ/W = ${num(Q.k * 1000, 5)} mm/N.`, `E = [b x (L² − b² − x²)/(6 I L)] / (δ/W) with a = ${sel.s.at} mm, x = ${sel.s.gauge} mm: E = ${num(Q.E / 1e9, 2)} GPa.`],
      result: [`Young’s modulus E = ${num(Q.E / 1e9, 1)} GPa (handbook value for 6061-T6: 69 GPa).`, pairs.length ? 'The swapped tests give the same flexibility within the reading accuracy: Maxwell’s reciprocal theorem holds.' : 'Run the swapped test to verify Maxwell’s theorem.'],
      conclusion: ['The beam is linear elastic: deflection is proportional to load and loading and unloading agree.', 'Deflections at a point due to a load elsewhere are reciprocal, as Maxwell’s theorem states.'],
      errors: ['Dial gauge read to 0.01 mm; backlash on unloading.', 'E is very sensitive to the depth (d³).', 'Support friction and seating of the knife edges.'] }); }
  if (e === 'strut') { const z = R.rows[0].r, eu = V.strutEuler(sel.s.ends), I = SP.strut.b * SP.strut.t ** 3 / 12 * 1e-12, K = Math.PI / (SP.strut.L / 1000) * Math.sqrt(69e9 * I / Q.Pcr);
    const sum = S.runs.strut.map(s => { const q = V.solveStrut(runOf('strut', s)), eu2 = V.strutEuler(s.ends); return [SP.strut.ends[s.ends].name, num(q.Pcr, 1), num(eu2, 1), num(q.Pcr / eu2, 3), num(q.a0, 2)]; });
    return Object.assign(base, { observations: [{ caption: SP.strut.ends[sel.s.ends].name, head: ['P (N)', 'Dial (mm)', 'δ (mm)', 'δ/P (mm/N)'], rows: R.rows.map((r, i) => [num(r.P, 1), num(r.r, 2), num(r.r - z, 2), i ? num((r.r - z) / r.P, 5) : '']) }, { caption: 'All end conditions', head: ['Ends', 'Southwell P_cr (N)', 'Euler (N)', 'Ratio', 'a₀ (mm)'], rows: sum }],
      calc: [`I = b t³/12 = 25 × 3³/12 = 56.25 mm⁴; Euler P_cr = π² E I/(K L)² = ${num(eu, 2)} N (K = ${SP.strut.ends[sel.s.ends].K}).`, `Least-squares line through δ against δ/P: slope ${num(Q.Pcr, 2)} N, intercept ${num(-Q.a0, 3)} mm.`, `Effective length factor achieved: K = (π/L)√(EI/P_cr) = ${num(K, 3)}.`],
      result: [`Critical load ${num(Q.Pcr, 1)} N by the Southwell method, against ${num(eu, 1)} N from Euler’s formula (ratio ${num(Q.Pcr / eu, 3)}).`, `Initial bow of the strut a₀ = ${num(Q.a0, 2)} mm.`],
      conclusion: ['The Southwell method finds the critical load from readings well below it.', 'End clamps are never fully rigid, so “fixed” struts buckle below the ideal Euler load.'],
      errors: ['Load-cell zero and the 0.01 mm gauge resolution at small deflections.', 'Readings very close to P_cr are sensitive to small load errors.', 'Strut dimensions and modulus taken as nominal.'] }); }
  if (e === 'angle') { const all = S.runs.angle.map(s => { const q = V.solveAngle(runOf('angle', s)); return [s.th, num(q.u, 2), num(q.v, 2), num(q.mag, 2), num(q.dir, 1)]; }), P = R.P;
    return Object.assign(base, { observations: [{ caption: `Section at ${sel.s.th}°`, head: ['Mass (kg)', 'W (N)', 'Horizontal (mm)', 'Vertical (mm)', 'u', 'v'], rows: R.rows.map(r => [num(r.m, 1), num(r.W, 3), num(r.h, 2), num(r.v, 2), num(r.h - R.rows[0].h, 2), num(r.v - R.rows[0].v, 2)]) }, { caption: 'All orientations, at 2 kg', head: ['θ (°)', 'u (mm)', 'v (mm)', 'δ (mm)', 'ψ (°)'], rows: all }],
      calc: [`Nominal section: A = ${num(P.A, 1)} mm², centroid (${num(P.xc, 2)}, ${num(P.yc, 2)}) mm from the outer corner.`, `I_xx = ${sig(P.Ixx, 5)}, I_yy = ${sig(P.Iyy, 5)}, I_xy = ${sig(P.Ixy, 5)} mm⁴.`, `Principal axes: tan 2θ_p = −2I_xy/(I_xx − I_yy), θ_p = ${num(P.thp, 2)}°; I_max = ${sig(P.Imax, 5)}, I_min = ${sig(P.Imin, 5)} mm⁴.`, `At ${sel.s.th}°: δ = √(u² + v²) = ${num(Q.mag, 3)} mm at ψ = tan⁻¹(u/v) = ${num(Q.dir, 2)}° from the vertical.`],
      result: [`At θ = ${sel.s.th}° the free end deflects ${num(Q.mag, 2)} mm at ${num(Q.dir, 1)}° from the vertical.`, 'The deflection is in line with the load only when the load lies along a principal axis.'],
      conclusion: ['An unsymmetrical section deflects toward its weak principal axis, not in the direction of the load.', 'The principal axes found from the readings agree with those from the section properties.'],
      errors: ['Small misalignment of the holder angle.', 'Load slightly off the shear centre gives some twist.', 'Gauge resolution 0.01 mm.'] }); }
  if (e === 'chan') { const P = V.chanProps(SP.chan.h, SP.chan.b, SP.chan.t);
    return Object.assign(base, { observations: [{ caption: `Load ${sel.s.m} kg; gauges 100 mm apart`, head: ['e (mm)', 'Gauge 1 empty', 'Gauge 1 loaded', 'Gauge 2 empty', 'Gauge 2 loaded', 'φ (mrad)'], rows: R.rows.map((r, i) => [r.e, num(r.z1, 2), num(r.d1, 2), num(r.z2, 2), num(r.d2, 2), num(Q.pts[i][1], 3)]) }],
      calc: ['φ = [(δ₁ − δ₁,empty) − (δ₂ − δ₂,empty)] / 100 mm for each hole.', `Least-squares line φ = ${num(Q.m, 4)} e ${Q.c < 0 ? '−' : '+'} ${num(Math.abs(Q.c), 4)} (mrad, mm); zero twist at e = ${num(Q.es, 2)} mm.`, `Theory: e_s = 3b²/(6b + h) = 3 × 30²/(6 × 30 + 60) = ${num(P.es, 3)} mm.`],
      result: [`Shear centre ${num(Q.es, 2)} mm outside the web mid-line, against ${num(P.es, 2)} mm in theory.`],
      conclusion: ['A load through the shear centre bends the channel without twisting it; the shear centre lies outside the web, on the side away from the flanges.', 'With warping restrained at the clamp the channel twists only about half as much as free torsion theory predicts.'],
      errors: ['Gauge resolution 0.01 mm over a 100 mm base.', 'Hole positions and bracket stiffness.', 'Root clamp fixity.'] }); }
  const rows = R.rows.map((r, i) => [r.W, r.r0, r.r45, r.r90, r.rs, i ? num(Q[i].th, 1) : '', num(Q[i].e1, 0), num(Q[i].ss, 1)]), st = V.wagnerState(B, 4000);
  return Object.assign(base, { observations: [{ caption: 'Strain readings (µε)', head: ['W (N)', 'ε₀', 'ε₄₅', 'ε₉₀', 'Stiffener', 'θ (°)', 'ε₁', 'σ_s (MPa)'], rows }],
    calc: ['Principal strains and direction from the rosette at each load; stiffener stress σ = E ε with E = 70 GPa.', `Web buckling: τ_cr = K_s π² E/[12(1 − ν²)](t/b)² ≈ ${num(st.tcr / 1e6, 2)} MPa, i.e. W ≈ ${num(st.tcr * SP.wag.d * B.tWag / 1e6, 0)} N.`, `Wagner angle: tan⁴α = (1 + td/2A_F)/(1 + tb/A_S) gives α = ${num(st.aW / D2R, 2)}°.`],
    result: [`At 4000 N the principal strain lies at ${num(Q[Q.length - 1].th, 1)}° and the stiffener carries ${num(Q[Q.length - 1].ss, 1)} MPa in compression.`, 'The stiffeners carry nothing until the web buckles and then load up steadily, between pure shear and a complete tension field.'],
    conclusion: ['A thin web keeps carrying load after it buckles, as a diagonal tension field.', 'Kuhn’s incomplete-diagonal-tension method describes the gradual growth of the tension field.'],
    errors: ['Strain gauge resolution 1 µε and temperature drift.', 'Real buckling of the web is gradual and depends on its initial waviness.'] });
}

/* ---------------- start ---------------- */
$('roll').value = S.roll;
$('roll').addEventListener('change', () => { const nv = $('roll').value.trim() ? V.norm($('roll').value) : ''; if (nv === S.roll) return;
  if (Object.values(S.runs).some(l => l.length) && !confirm('Readings belong to a roll number. Change the roll number and clear the readings taken so far?')) { $('roll').value = S.roll; return; }
  try { const m = JSON.parse(localStorage.getItem('vyadh_labrec_me') || '{}'); m.roll = nv; localStorage.setItem('vyadh_labrec_me', JSON.stringify(m)); } catch (e) {}
  S.roll = nv; S.runs = RUNS(); S.sel = SEL(); S.shown = {}; S.ans = {}; save(); B = V.bench(S.roll || 'DEMO'); $('roll').value = S.roll; bench(); controls(); live(); panels(); ask(); });
if (location.hash && /^#(beam|strut|angle|chan|wag)$/.test(location.hash)) S.exp = location.hash.slice(1);
$('hint').textContent = 'The rig is drawn live: change the load and watch the gauges. Run the load test to record a full set of readings.';
bench(); tabs(); controls(); live(); sheet(); panels(); ask(); cmp(); requestAnimationFrame(frame);
})();
