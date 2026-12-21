/* Vyadh Aerodynamics Lab: the page. Four experiments of the B.Tech aerodynamics laboratory in one tunnel:
   controls, the live test section and manometer, the observation table, the answer check, graphs and the lab record.
   Physics and published data are in aerolab-core.js and aerolab-ref.js. */
(function () {
'use strict';
const V = window.VAL, T = V.TUNNEL, $ = id => document.getElementById(id), D2R = Math.PI / 180;
const KEY = 'vyadh_aerolab_v1', MOB = matchMedia('(max-width:640px)').matches, RM = matchMedia('(prefers-reduced-motion:reduce)').matches;
const num = (v, d) => v == null || !isFinite(v) ? '–' : (v < 0 ? '−' : '') + Math.abs(v).toFixed(d);
const sig = (v, n) => v == null || !isFinite(v) ? '–' : num(v, Math.max(0, n - 1 - Math.floor(Math.log10(Math.abs(v) || 1))));
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const BETAS = [90, 60, 45, 30, 20];
const SUB = t => String(t).replace(/([A-Za-zΔραμσε])_([A-Za-z0-9∞,]+)/g, '$1<sub>$2</sub>');
const PLAIN = t => typeof t === 'string' ? t.replace(/C_([a-z])(,u)?/g, 'C$1$2').replace(/([A-Za-zΔρα])_([A-Za-z0-9∞,]+)/g, '$1$2') : t;

/* ---------------- experiments ---------------- */
const EX = {
  cal: { no: 1, short: 'Tunnel calibration', title: 'Calibration of the subsonic wind tunnel',
    aim: 'To calibrate the wind tunnel: to find the test-section speed against fan frequency with a pitot-static probe, to find the calibration constant that relates the settling-chamber pressure drop to the dynamic pressure, and to check the uniformity of the flow across the test section.',
    apparatus: ['Open-circuit suction wind tunnel, 600 × 600 mm test section, contraction ratio 9 : 1, fan on a variable-frequency drive (0–50 Hz)', 'Pitot-static probe on a vertical traverse (tubes 25 and 26)', 'Wall static tap in the test section (tube 27) and settling-chamber static tap (tube 28)', '32-tube inclinable manometer with water', 'Thermometer and barometer'],
    theory: ['The pitot-static probe gives the dynamic pressure directly (Bernoulli between the total and static holes):', { f: 'q = p₀ − p = ½ ρ V²,   V = √(2q/ρ)' }, 'A column difference Δl read along a tube inclined at β to the horizontal is a head of Δl sin β:', { f: 'Δp = ρ_w g Δl sin β' }, 'Air density from the room readings:', { f: 'ρ = p_a / (R T),   R = 287.05 J/(kg·K)' }, 'Across the contraction, continuity and Bernoulli give p_sc − p_ts = q (1 − 1/CR²), so once the tunnel is calibrated its speed is set from a single pressure difference:', { f: 'q = k (p_sc − p_wall),   ideal k = 1/(1 − 1/CR²) = 1.0125 for CR = 9' }],
    procedure: ['Note the room temperature and the barometric pressure; work out the air density and the density of the manometer water.', 'With the fan off, note the zero reading of tubes 25 to 28.', 'Set the manometer inclination so that the largest reading stays on the scale.', 'Place the pitot-static probe at mid-height (300 mm).', 'Start the fan at 10 Hz. When the columns are steady, read tubes 25 to 28.', 'Raise the fan frequency in steps to 50 Hz and repeat.', 'At one fan setting, traverse the probe from the floor to the roof and read tubes 25 and 26 at each height.', 'Work out V and k for every reading; plot V against fan frequency and V against height.'] },
  cyl: { no: 2, short: 'Circular cylinder', title: 'Pressure distribution over a circular cylinder',
    aim: 'To measure the surface pressure distribution over a circular cylinder in cross-flow, to compare it with potential-flow theory, and to find the pressure drag coefficient, corrected for tunnel blockage.',
    apparatus: ['Wind tunnel, 600 × 600 mm test section', 'Cylinder of 75 mm diameter spanning the test section, with 24 pressure taps at 15° intervals (tubes 1 to 24); tap 1 faces the flow', 'Pitot-static probe upstream of the model (tubes 25 and 26)', '32-tube inclinable manometer with water; thermometer and barometer'],
    theory: ['With every reading taken from its own zero, the pressure coefficient comes straight from the columns:', { f: 'C_p = (p − p∞)/q = (Δl∞ − Δlᵢ) / (Δl∞ − Δl₀)', note: 'Δl∞: pitot static (26), Δl₀: pitot total (25)' }, 'Potential flow round a cylinder:', { f: 'C_p = 1 − 4 sin²θ' }, 'Pressure drag per unit span, from the taps by the trapezium rule:', { f: 'C_d = ½ ∫₀²π C_p cos θ dθ' }, 'The model blocks part of the tunnel, so the air round it speeds up. Allen and Vincenti’s correction for a 2D model of diameter d in a tunnel of height h:', { f: 'ε = (π²/12)(d/h)² + (d/4h) C_d,u,   C_d = C_d,u / (1 + ε)²' }, { f: 'Re = ρ V d / μ' }],
    procedure: ['Note the room readings and the zero reading of every tube with the fan off.', 'Check that tap 1 faces the flow (θ = 0).', 'Set the fan frequency and the manometer inclination; wait for the columns to settle.', 'Read tubes 1 to 24 and the pitot tubes 25 and 26.', 'Work out Cp for every tap and plot it against θ with the potential-flow curve.', 'Integrate Cd, then correct it for blockage.', 'Repeat at another speed, and with the rough cylinder.'] },
  af0: { no: 3, code: '0012', short: 'Symmetric airfoil', title: 'Pressure distribution over a symmetric airfoil (NACA 0012)' },
  af4: { no: 4, code: '4412', short: 'Cambered airfoil', title: 'Pressure distribution over a cambered airfoil (NACA 4412)' }
};
['af0', 'af4'].forEach(k => { const E = EX[k], cam = E.code !== '0012';
  E.aim = `To measure the pressure distribution over a ${cam ? 'cambered NACA 4412' : 'symmetric NACA 0012'} airfoil at several angles of attack, to find its normal-force and lift coefficients by integrating the pressures, and to compare the lift with thin-airfoil theory${cam ? ', including the zero-lift angle' : ''}.`;
  E.apparatus = ['Wind tunnel, 600 × 600 mm test section', `NACA ${E.code} model of 150 mm chord spanning the test section, on a turntable`, '23 pressure taps: the leading edge, 12 on the upper surface and 11 on the lower surface between x/c = 0.025 and 0.9 (tubes 1 to 23)', 'Pitot-static probe upstream (tubes 25 and 26)', '32-tube inclinable manometer with water; thermometer and barometer'];
  E.theory = ['Pressure coefficient at each tap, from the zeroed columns:', { f: 'C_p = (Δl∞ − Δlᵢ) / (Δl∞ − Δl₀)' }, 'Normal-force coefficient (the pressures push the lower surface up and pull the upper surface up) and lift:', { f: 'C_n = ∫₀¹ (C_p,lower − C_p,upper) d(x/c),   C_l ≈ C_n cos α' }, 'Thin-airfoil theory:', { f: cam ? 'C_l = 2π (α − α_L0),   α_L0 = −4.15° for NACA 4412' : 'C_l = 2π α   (α in radians)' }, 'Wall corrections for a 2D model of chord c in a tunnel of height h (Allen and Vincenti):', { f: 'σ = (π²/48)(c/h)²,   α = α_u + (57.3 σ / 2π)(C_l,u + 4 C_m,u),   C_l = C_l,u (1 − σ − 2ε)' }];
  E.procedure = ['Note the room readings and the zero reading of every tube with the fan off.', 'Set α = 0 on the turntable; set the fan frequency and the manometer inclination.', 'When the columns are steady, read tubes 1 to 23 and the pitot tubes 25 and 26.', 'Repeat at α = 2°, 4°, … up to and beyond the stall.', 'Work out Cp at every tap and plot −Cp against x/c for both surfaces.', 'Integrate Cn by the trapezium rule and find Cl; apply the wall corrections.', 'Plot Cl against α; find the lift-curve slope' + (cam ? ', the zero-lift angle' : '') + ' and the stall.']; });
EX.bal = { no: 5, short: 'Force balance', title: 'Force measurement with a wind tunnel balance',
  aim: 'To measure the lift, drag and pitching moment of a wing section with a three-component balance over a range of angles of attack, and to plot the lift curve, the drag polar and the pitching-moment curve.',
  apparatus: ['Wind tunnel, 600 × 600 mm test section', 'NACA 4412 or NACA 0012 wing of 150 mm chord spanning the test section (S = 0.09 m²), on a turntable', 'Three-component strain-gauge balance (lift, drag, pitching moment about the quarter chord) with a digital indicator, resolution 0.01 N and 0.001 N·m', 'Pitot-static probe (tubes 25 and 26) and the manometer, for the dynamic pressure', 'Thermometer and barometer'],
  theory: ['Subtract the wind-off reading of each channel taken at the same angle, and the drag of the support strut alone (the tare):', { f: 'C_L = L/(qS),   C_D = (D − D_tare)/(qS),   C_M = M/(qSc)' }, 'The dynamic pressure comes from the pitot-static probe:', { f: 'q = ρ_w g Δl sin β' }, 'A balance feels the skin friction as well as the pressures, so it gives the total drag. Wall corrections for a 2D model (Allen and Vincenti):', { f: 'α = α_u + (57.3σ/2π)(C_L,u + 4C_M,u),   C_L = C_L,u (1 − σ − 2ε),   C_D = C_D,u (1 − 3ε_sb − 2ε_wb)' }],
  procedure: ['Note the room readings. With the wind off, note the zero of each balance channel at every angle you will test.', 'Run the tunnel with the strut alone (tare run) at the test frequency and note the drag.', 'Fit the wing, set α = −4° and start the tunnel; wait for steady readings.', 'Read lift, drag and moment, and the pitot tubes 25 and 26.', 'Repeat in 2° steps up to and beyond the stall.', 'Work out C_L, C_D and C_M, apply the wall corrections, and plot C_L against α, the drag polar and C_M against α.'] };
EX.wake = { no: 6, short: 'Wake survey', title: 'Drag from a wake survey with a pitot rake',
  aim: 'To find the profile drag of an airfoil, and the drag of a circular cylinder, from the loss of momentum in the wake measured with a total-pressure rake, and to compare it with the drag found in other ways.',
  apparatus: ['Wind tunnel, 600 × 600 mm test section', 'NACA 0012 airfoil of 150 mm chord, or the 75 mm cylinder, spanning the test section', 'Rake of 24 total-pressure tubes (tubes 1 to 24), 2.5 mm apart for the airfoil and 10 mm apart for the cylinder, on a traverse behind the model', 'Wall static tap at the rake station (tube 27); pitot-static probe upstream (tubes 25 and 26)', '32-tube inclinable manometer with water'],
  theory: ['Far enough behind the body the static pressure is nearly back to p∞, and each rake tube gives the local speed:', { f: 'C_pt = (p₀,wake − p∞)/q = (Δl∞ − Δlᵢ)/(Δl∞ − Δl₀),   u/U = √C_pt' }, 'The drag per unit span equals the momentum lost by the air passing through the wake:', { f: 'D′ = ρ ∫ u (U − u) dy,   C_d = (2/L) ∫ (u/U)(1 − u/U) dy' }, 'Close behind the body the static pressure has not fully recovered. Jones’ method uses the static pressure p at the rake:', { f: 'C_d = (2/L) ∫ √(C_pt − C_p,s) (1 − √C_pt) dy' }],
  procedure: ['Note the room readings and the zero of every tube with the wind off.', 'Set the model and its angle; place the rake one chord (airfoil) or several diameters (cylinder) behind it.', 'Start the tunnel; move the rake up or down until the wake is in the middle of it.', 'Read the 24 rake tubes, the wall static at the rake (27) and the pitot tubes 25 and 26.', 'Work out u/U across the wake and integrate the momentum deficit by the trapezium rule.', 'Repeat at other angles or rake distances and compare with the balance or pressure drag.'] };
EX.bl = { no: 7, short: 'Flat-plate boundary layer', title: 'Boundary layer over a flat plate',
  aim: 'To measure the velocity profile in the boundary layer over a flat plate with a traversing pitot probe, to find the displacement thickness, momentum thickness and shape factor, and to compare laminar and turbulent layers with theory.',
  apparatus: ['Wind tunnel, 600 × 600 mm test section', 'Flat plate 700 mm long with a sharp leading edge, mounted at zero incidence; optional trip wire near the leading edge', 'Flattened boundary-layer pitot probe (tube 1) on a micrometer traverse, centre no closer than 0.25 mm to the plate', 'Wall static tap at the probe station (tube 2); pitot-static probe in the free stream (tubes 25 and 26)', '32-tube inclinable manometer with water'],
  theory: ['With the static pressure constant through the layer, the probe gives the local speed:', { f: 'u/U = √[(p₀,probe − p_s)/(p₀∞ − p∞)] = √[(Δl_s − Δl_p)/(Δl_s − Δl₀)]' }, 'Integral thicknesses, by the trapezium rule from the wall (u = 0 at y = 0):', { f: 'δ* = ∫ (1 − u/U) dy,   θ = ∫ (u/U)(1 − u/U) dy,   H = δ*/θ' }, 'Laminar layer (Blasius), with Re_x = U x/ν:', { f: 'δ₉₉ = 4.91 x/√Re_x,   δ* = 1.7208 x/√Re_x,   θ = 0.664 x/√Re_x,   H = 2.59' }, 'Turbulent layer (1/7-power estimate):', { f: 'δ = 0.37 x/Re_x^0.2,   θ ≈ 0.036 x/Re_x^0.2,   H ≈ 1.3–1.4' }],
  procedure: ['Note the room readings and the zero of tubes 1, 2, 25 and 26 with the wind off.', 'Set the probe station x from the leading edge and the fan frequency.', 'Bring the probe down until it just touches the plate; this is y = 0.25 mm at the probe centre.', 'Raise the probe in steps (finer near the wall) and read tubes 1, 2, 25 and 26 at each height, until u/U stops changing.', 'Work out u/U at each height, then δ*, θ and H.', 'Repeat at other stations, and with the trip wire, and compare with the laminar and turbulent results.'] };
const VIVA = {
  cal: [['Why is the tunnel speed not simply proportional to fan frequency?', 'Fan efficiency and duct losses grow with speed, so the line bends slightly at the top; the calibration records the real relation.'], ['Why incline the manometer?', 'A column read along a tube at β to the horizontal moves 1/sin β times further for the same pressure, so small pressures are read more accurately.'], ['What is the contraction for?', 'It accelerates and straightens the flow, reduces the relative turbulence and non-uniformity by roughly the square of the contraction ratio, and gives a pressure drop that can be used to set the speed.'], ['Where does the wall boundary layer show up in the traverse?', 'Within a few centimetres of the floor and the roof the speed falls to zero at the wall; the core between is uniform within about 1%.'], ['Why measure the room temperature?', 'Air density changes by about 1% for every 3 °C, which changes the speed worked out from the same pressure.']],
  cyl: [['Why is the measured Cp at the back of the cylinder not 1, as potential flow predicts?', 'The boundary layer separates near 80° in subcritical flow and the wake behind stays at roughly the separation pressure (Cp ≈ −0.8 to −1), so the pressure is never recovered.'], ['Where is the minimum pressure and why?', 'Near 70°, just before separation; the real flow never reaches the potential-flow value of −3 at 90° because the boundary layer separates first.'], ['What is the drag crisis?', 'Above Re ≈ 3 × 10⁵ the boundary layer turns turbulent before separating, separation moves back to about 120°, the wake narrows and Cd falls from about 1.2 to about 0.3. Roughness brings it on at a lower Reynolds number.'], ['Why correct for blockage?', 'The walls squeeze the flow round the model, so it sees a higher speed than the probe upstream; uncorrected Cd is too high by roughly (1 + ε)².'], ['Why is Cl about zero?', 'The flow is symmetric on average; any small value comes from reading scatter and an imperfect alignment of tap 1.']],
  af0: [['Why is there no lift at zero angle on a symmetric airfoil?', 'Upper and lower surfaces are mirror images, so their pressure distributions are the same and cancel.'], ['Where is the suction peak and what happens to it as α rises?', 'Just behind the leading edge on the upper surface; it grows sharply with α and moves forward, and the adverse pressure gradient behind it eventually separates the flow (stall).'], ['Why is the lift from the taps a little below the true value?', 'The taps cannot follow the very sharp suction peak at the leading edge, so the trapezium rule under-integrates it.'], ['Why is the measured lift slope below 2π per radian?', 'The boundary layer thickens toward the trailing edge, which reduces the effective camber; real sections reach about 0.10–0.11 per degree instead of 0.11.'], ['What does the wall correction do to α?', 'The tunnel walls curve the streamlines and add effective camber and angle; the correction adds (57.3σ/2π)(Cl + 4Cm) to the turntable angle.']],
  bal: [['Why take a wind-off zero at every angle?', 'The model’s weight and the balance offsets give readings with no wind, and the weight moment changes with angle. Subtracting the wind-off value at the same angle leaves only the aerodynamic load.'], ['What is the tare drag?', 'The drag of the strut that holds the model. It is measured with the model removed and subtracted from every drag reading.'], ['Why is the balance drag higher than the pressure-integral drag?', 'The balance also feels skin friction, which the surface pressures cannot show.'], ['Where is the maximum lift-to-drag ratio on the polar?', 'Where a straight line from the origin just touches the drag polar.'], ['Why does C_M about the quarter chord stay nearly constant?', 'For thin sections the quarter chord is close to the aerodynamic centre, so the moment there does not change with lift until the flow separates.']],
  wake: [['Why does the momentum deficit give the drag?', 'With no other force on the air, the drag on the body equals the rate at which momentum is removed from the stream, which is what the slower air in the wake carries away.'], ['Why put the rake well behind the body?', 'So that the static pressure has recovered to p∞; otherwise you need Jones’ correction.'], ['Why is the wake of a cylinder so much wider than that of an airfoil?', 'The cylinder separates near 80° and sheds a broad, unsteady wake; the airfoil’s boundary layers stay attached and leave only a thin wake.'], ['What happens if the rake does not cover the whole wake?', 'The integral misses part of the deficit and the drag comes out low. Check that the tubes at both ends read the free-stream value.'], ['Why does the wake drag rise sharply after stall?', 'The upper-surface flow separates and the wake becomes wide and deep, so far more momentum is lost.']],
  bl: [['Why can the probe not measure right at the wall?', 'The probe has a finite height; its centre is at least half its height from the plate. The no-slip condition u = 0 at y = 0 closes the integrals.'], ['How do you tell a laminar from a turbulent profile?', 'By the shape factor: about 2.6 for a laminar layer and 1.3–1.4 for a turbulent one. The turbulent profile is fuller near the wall.'], ['What does the trip wire do?', 'It disturbs the laminar layer so that it turns turbulent at the leading edge; the layer then grows faster and its skin friction is higher.'], ['What decides where transition happens without a trip?', 'The Reynolds number and the free-stream turbulence: in a quiet tunnel a flat plate stays laminar up to Re_x of about 10⁶.'], ['What is the displacement thickness?', 'The distance the wall would have to be moved out, in an inviscid flow, to give the same mass flow as the real layer.']],
  af4: [['Why does the cambered airfoil lift at zero angle of attack?', 'Camber makes the upper surface longer and curved, so the flow is faster and the pressure lower there even at α = 0.'], ['What is the zero-lift angle?', 'The angle at which the lift is zero: about −4° for NACA 4412, from thin-airfoil theory α_L0 = −(1/π)∫(dz/dx)(cos θ − 1) dθ.'], ['How is the stall of a cambered airfoil different?', 'Separation usually starts at the trailing edge and creeps forward, so the lift curve rounds off gradually instead of dropping suddenly.'], ['Why does camber move the centre of pressure?', 'Camber adds a loading that is centred near mid-chord and gives a nose-down pitching moment that does not change with α.'], ['How do you get the lift-curve slope from your readings?', 'Fit a straight line through Cl against α over the linear range; the slope per degree times 57.3 gives the slope per radian.']]
};

/* ---------------- state ---------------- */
function defaults() { return { roll: '', exp: 'cyl', f: 35, beta: 30, y: 300, a: { af0: 6, af4: 4 }, rough: false, bal: { code: '4412', a: 4, tare: false }, wk: { body: 'af', a: 4, xd: 1, yc: -8 }, bl: { x: 300, y: 1, trip: false }, runs: { cal: [], cyl: [], af0: [], af4: [], bal: [], wake: [], bl: [] }, sel: { cal: -1, cyl: -1, af0: -1, af4: -1, bal: -1, wake: -1, bl: -1 }, shown: {} }; }
let S = (() => { try { const o = JSON.parse(localStorage.getItem(KEY) || 'null'); if (o && o.runs) return Object.assign(defaults(), o); } catch (e) {} return defaults(); })();
{ const d = defaults(); ['runs', 'sel', 'a', 'bal', 'wk', 'bl'].forEach(k => { S[k] = Object.assign({}, d[k], S[k] || {}); }); }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };
let C = V.conditions(S.roll || 'DEMO'), X = null, lastKey = '';
const afCode = () => S.exp === 'af0' || S.exp === 'af4' ? EX[S.exp].code : S.exp === 'bal' ? S.bal.code : S.exp === 'wake' && S.wk.body === 'af' ? '0012' : null;
const isAf = () => !!afCode() && !(S.exp === 'bal' && S.bal.tare), code = () => afCode(), isCyl = () => S.exp === 'cyl' || (S.exp === 'wake' && S.wk.body === 'cyl');
const angle = () => S.exp === 'bal' ? S.bal.a : S.exp === 'wake' ? S.wk.a : S.a[S.exp] || 0;
const sepU = () => !X ? null : X.kind === 'af' ? X.S.V.sepU : X.kind === 'bal' ? (X.A ? X.A.v.sepU : null) : X.kind === 'wake' ? X.sepU : null;
const mano = () => ({ beta: S.beta });

/* build a reading object for a set of settings; the same settings always give the same readings */
function runOf(exp, o) {
  if (exp === 'cal') return V.calibRun(C, { f: o.f, y: o.y / 1000, mano: { beta: o.beta } });
  if (exp === 'cyl') return V.cylinder(C, { f: o.f, rough: o.rough, mano: { beta: o.beta } });
  if (exp === 'bal') return V.balanceRun(C, { code: o.code, alpha: o.a, f: o.f, tare: o.tare, mano: { beta: o.beta } });
  if (exp === 'wake') return V.wakeRun(C, { body: o.body, code: '0012', alpha: o.a, f: o.f, xd: o.xd, yc: o.yc, mano: { beta: o.beta } });
  if (exp === 'bl') return V.blRun(C, { f: o.f, x: o.x, y: o.y, trip: o.trip, mano: { beta: o.beta } });
  return V.airfoilRun(C, { code: EX[exp].code, alpha: o.a, f: o.f, mano: { beta: o.beta } });
}
const curSettings = () => S.exp === 'cal' ? { f: S.f, y: S.y, beta: S.beta } : S.exp === 'cyl' ? { f: S.f, rough: S.rough, beta: S.beta } : S.exp === 'bal' ? { f: S.f, code: S.bal.code, a: S.bal.tare ? 0 : S.bal.a, tare: S.bal.tare, beta: S.beta }
  : S.exp === 'wake' ? { f: S.f, body: S.wk.body, a: S.wk.body === 'af' ? S.wk.a : 0, xd: S.wk.xd, yc: S.wk.yc, beta: S.beta } : S.exp === 'bl' ? { f: S.f, x: S.bl.x, y: S.bl.y, trip: S.bl.trip, beta: S.beta } : { f: S.f, a: S.a[S.exp], beta: S.beta };
const blKey = s => s.f + '|' + s.x + '|' + (s.trip ? 1 : 0);
const station = s => S.runs.bl.filter(r => blKey(r) === blKey(s)).map(r => runOf('bl', r));
const solve = (exp, R) => exp === 'cal' ? V.solveCal(C, R) : exp === 'cyl' ? V.solveCyl(C, R) : exp === 'bal' ? V.solveBal(C, R) : exp === 'wake' ? V.solveWake(C, R) : exp === 'bl' ? V.solveBL(C, station(R)) : V.solveAf(C, R);

/* ---------------- bench and experiment tabs ---------------- */
function bench() {
  const a = C.air;
  $('cond').innerHTML = `<span>Room <b>${num(C.Tc, 1)} °C</b></span><span>Barometer <b>${num(C.phPa, 1)} hPa</b></span><span>Manometer liquid <b>water, ${num(C.rhoW, 1)} kg/m³</b></span><span>Air <b>ρ = ${num(a.rho, 4)} kg/m³, μ = ${num(a.mu * 1e5, 3)} × 10⁻⁵ Pa·s</b></span>` +
    `<p>${S.roll ? `Bench readings for roll number ${esc(S.roll)}: the same roll number always gives the same readings.` : 'Enter your roll number to get your own bench and readings. Until then you are on the demonstration bench.'}</p>`;
}
function tabs() {
  $('xt').innerHTML = Object.keys(EX).map(k => `<button type="button" data-x="${k}" aria-pressed="${S.exp === k}"><span>Experiment ${EX[k].no}</span><b>${EX[k].short}</b></button>`).join('');
  $('xt').querySelectorAll('button').forEach(b => b.onclick = () => { if (S.exp === b.dataset.x) return; S.exp = b.dataset.x; save(); tabs(); controls(); sheet(); refresh(true); });
}

/* ---------------- controls ---------------- */
function controls() {
  if (['bal', 'wake', 'bl'].includes(S.exp)) return controls2();
  const e = S.exp, af = isAf();
  let h = `<h2>${EX[e].title}</h2>`;
  if (e === 'cyl') h += `<div class="seg" id="mdl"><button type="button" data-r="0" aria-pressed="${!S.rough}">Smooth cylinder</button><button type="button" data-r="1" aria-pressed="${S.rough}">Rough cylinder</button></div>`;
  h += sl('f', 'Fan frequency', S.f, 0, 50, 0.5, v => num(v, 1) + ' Hz', 'The drive sets the fan speed; the air speed is what you measure.');
  if (af) h += sl('a', 'Angle of attack (turntable)', S.a[e], -6, 20, 1, v => num(v, 0) + '°', 'Positive with the nose up.', true);
  if (e === 'cal') h += sl('y', 'Probe height above the floor', S.y, 5, 595, 5, v => num(v, 0) + ' mm', 'Mid-height is 300 mm. Go close to the floor or roof to see the wall boundary layer.', true);
  h += `<h2>Manometer inclination</h2><div class="seg" id="bet">${BETAS.map(b => `<button type="button" data-b="${b}" aria-pressed="${S.beta === b}">${b}°</button>`).join('')}</div>
    <p class="muted" id="betn"></p>`;
  h += `<p class="muted">${e === 'cal' ? 'Take a reading at each fan setting from 10 to 50 Hz with the probe at 300 mm, then traverse the probe at one setting.' : af ? 'Take a reading at each angle, from about −4° through the stall.' : 'Take a reading, then try another speed and the rough cylinder.'}</p>`;
  $('ctl').innerHTML = h;
  bindSl('f', v => { S.f = v; }); if (af) bindSl('a', v => { S.a[e] = v; }); if (e === 'cal') bindSl('y', v => { S.y = v; });
  $('bet').querySelectorAll('button').forEach(b => b.onclick = () => { S.beta = +b.dataset.b; $('bet').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); save(); refresh(); });
  if ($('mdl')) $('mdl').querySelectorAll('button').forEach(b => b.onclick = () => { S.rough = b.dataset.r === '1'; $('mdl').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); save(); refresh(); });
}
function controls2() {
  const e = S.exp; let h = `<h2>${EX[e].title}</h2>`;
  if (e === 'bal') h += `<div class="seg" id="mdl">${[['4412', 'NACA 4412'], ['0012', 'NACA 0012'], ['tare', 'Strut only']].map(([k, t]) => `<button type="button" data-m="${k}" aria-pressed="${k === 'tare' ? S.bal.tare : !S.bal.tare && S.bal.code === k}">${t}</button>`).join('')}</div>`;
  if (e === 'wake') h += `<div class="seg" id="mdl">${[['af', 'NACA 0012'], ['cyl', 'Cylinder']].map(([k, t]) => `<button type="button" data-m="${k}" aria-pressed="${S.wk.body === k}">${t}</button>`).join('')}</div>`;
  h += sl('f', 'Fan frequency', S.f, 0, 50, 0.5, v => num(v, 1) + ' Hz', 'The drive sets the fan speed; the air speed is what you measure.');
  if (e === 'bal' && !S.bal.tare) h += sl('a', 'Angle of attack (turntable)', S.bal.a, -6, 20, 1, v => num(v, 0) + '°', 'Positive with the nose up.', true);
  if (e === 'wake' && S.wk.body === 'af') h += sl('a', 'Angle of attack (turntable)', S.wk.a, -4, 18, 1, v => num(v, 0) + '°', 'Positive with the nose up.', true);
  if (e === 'wake') { const xs = S.wk.body === 'af' ? [1, 1.5, 2] : [2, 3, 4]; if (!xs.includes(S.wk.xd)) S.wk.xd = xs[0];
    h += `<h2>Rake distance behind the ${S.wk.body === 'af' ? 'trailing edge' : 'cylinder centre'}</h2><div class="seg" id="rxd">${xs.map(x => `<button type="button" data-x="${x}" aria-pressed="${S.wk.xd === x}">${x} ${S.wk.body === 'af' ? 'c' : 'd'}</button>`).join('')}</div>`;
    h += sl('yc', 'Rake centre height', S.wk.yc, -80, 80, 1, v => num(v, 0) + ' mm', 'Move the rake until the wake sits in the middle of it.', true); }
  if (e === 'bl') { h += `<div class="seg" id="mdl"><button type="button" data-m="0" aria-pressed="${!S.bl.trip}">Natural transition</button><button type="button" data-m="1" aria-pressed="${S.bl.trip}">Trip wire</button></div>`;
    h += sl('x', 'Probe station from the leading edge', S.bl.x, 50, 650, 50, v => num(v, 0) + ' mm', 'Each station is a separate traverse.', true);
    const k = Math.max(0, V.BLY.indexOf(S.bl.y)); h += sl('yy', 'Probe height above the plate', k, 0, V.BLY.length - 1, 1, v => num(V.BLY[v], 2) + ' mm', 'The micrometer stops are finer near the wall.', true);
    h += `<div class="abtn" style="margin:6px 0 8px"><button class="btn2" type="button" id="trav">Traverse the whole layer</button></div>`; }
  h += `<h2>Manometer inclination</h2><div class="seg" id="bet">${BETAS.map(b => `<button type="button" data-b="${b}" aria-pressed="${S.beta === b}">${b}°</button>`).join('')}</div><p class="muted" id="betn"></p>`;
  h += `<p class="muted">${e === 'bal' ? 'Do one tare run with the strut alone, then take a reading at each angle from −4° through the stall.' : e === 'wake' ? 'Centre the rake on the wake before you read it: the tubes at both ends should read the free-stream value.' : 'Read from the wall outward at one station, then move the station or add the trip wire.'}</p>`;
  $('ctl').innerHTML = h;
  bindSl('f', v => { S.f = v; });
  if ($('s_a')) bindSl('a', v => { if (e === 'bal') S.bal.a = v; else S.wk.a = v; });
  if ($('s_yc')) bindSl('yc', v => { S.wk.yc = v; });
  if ($('s_x')) bindSl('x', v => { S.bl.x = v; });
  if ($('s_yy')) bindSl('yy', v => { S.bl.y = V.BLY[v]; });
  $('bet').querySelectorAll('button').forEach(b => b.onclick = () => { S.beta = +b.dataset.b; $('bet').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); save(); refresh(); });
  if ($('rxd')) $('rxd').querySelectorAll('button').forEach(b => b.onclick = () => { S.wk.xd = +b.dataset.x; $('rxd').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); save(); refresh(); });
  $('mdl') && $('mdl').querySelectorAll('button').forEach(b => b.onclick = () => { const m = b.dataset.m;
    if (e === 'bal') { if (m === 'tare') S.bal.tare = true; else { S.bal.tare = false; S.bal.code = m; } }
    if (e === 'wake') { S.wk.body = m; S.wk.yc = m === 'cyl' ? 0 : Math.round(-0.75 * 150 * Math.sin(S.wk.a * D2R)); }
    if (e === 'bl') S.bl.trip = m === '1';
    save(); controls(); ensureField(); refresh(); });
  if ($('trav')) $('trav').onclick = () => { if (S.f < 3) return flash('Start the tunnel first.'); let n = 0; V.BLY.forEach(y => { const s = { f: S.f, x: S.bl.x, y, trip: S.bl.trip, beta: S.beta }, R = runOf('bl', s); if (R.probe.off || R.ws.off || R.ref.ps.off) return; if (!S.runs.bl.some(r => JSON.stringify(r) === JSON.stringify(s))) { S.runs.bl.push(s); n++; } S.sel.bl = S.runs.bl.findIndex(r => JSON.stringify(r) === JSON.stringify(s)); });
    if (S.runs.bl.length > 120) S.runs.bl = S.runs.bl.slice(-120); S.shown.bl = false; save(); flash(n ? `${n} heights read at x = ${S.bl.x} mm.` : 'This station is already traversed.'); panels(); ask(); };
}
const FMT = {};
function sl(id, label, v, mn, mx, st, f, small, steps) { FMT[id] = f; return `<div class="sl"><label for="s_${id}">${label}<b id="v_${id}">${f(v)}</b></label><input type="range" id="s_${id}" min="${mn}" max="${mx}" step="${st}" value="${v}">${steps ? `<div class="steps"><button type="button" data-d="-1">−</button><button type="button" data-d="1">+</button></div>` : ''}<small>${small}</small></div>`; }
function bindSl(id, set) { const i = $('s_' + id), upd = () => { const v = +i.value; set(v); $('v_' + id).textContent = FMT[id](v); save(); refresh(); };
  i.oninput = upd; const st = i.parentNode.querySelector('.steps'); if (st) st.querySelectorAll('button').forEach(b => b.onclick = () => { i.value = Math.min(+i.max, Math.max(+i.min, +i.value + (+b.dataset.d) * (+i.step))); upd(); }); }

/* ---------------- live state ---------------- */
let target = new Float64Array(32), disp = new Float64Array(32), conn = [], amp = new Float64Array(32), offScale = [];
function refresh(force) {
  const k = S.exp + JSON.stringify(curSettings()) + C.roll;
  if (k !== lastKey || force) { lastKey = k; X = S.f >= 3 ? runOf(S.exp, curSettings()) : null; levels(); }
  $('vfd').textContent = (S.f < 10 ? '0' : '') + num(S.f, 1) + ' Hz'; $('rpm').textContent = Math.round(S.f * 29) + ' rpm';
  const b = Math.sin(S.beta * D2R); $('betn') && ($('betn').textContent = `1 mm on the scale is ${num(b, 3)} mm of water head (${num(V.headPa(C, { beta: S.beta }, 1), 3)} Pa).`);
  warn(); panels();
}
/* which tubes are connected, where their columns should stand, and how much they flicker */
function levels() {
  conn = new Array(32).fill(''); target.fill(0); amp.fill(0.15); offScale = [];
  for (let i = 0; i < 32; i++) target[i] = T.datum + C.zero[i];
  if (!X) return;
  const put = (t, o, lab, a) => { target[t - 1] = o.ex; conn[t - 1] = lab; amp[t - 1] = 0.25 + (a || 0.006) * Math.abs(o.ex - T.datum); if (o.ex > T.scale || o.ex < 0) offScale.push(t); };
  if (X.kind === 'cal') { put(25, X.ref.p0, 'P₀'); put(26, X.ref.ps, 'P∞'); put(27, X.ref.wall, 'Wall'); put(28, X.ref.sc, 'SC'); return; }
  if (X.kind === 'bal') { put(25, X.ref.p0, 'P₀'); put(26, X.ref.ps, 'P∞'); return; }
  if (X.kind === 'wake') { X.probes.forEach(p => put(p.n, p, p.y + ' mm', 1 - p.u > 0.05 ? (X.body === 'cyl' ? 0.03 : 0.012) : 0.004)); put(25, X.ref.p0, 'P₀'); put(26, X.ref.ps, 'P∞'); put(27, X.ref.wall, 'Wall'); return; }
  if (X.kind === 'bl') { put(1, X.probe, 'probe', X.st.gam > 0 && X.st.gam < 1 ? 0.03 : 0.006); put(2, X.ws, 'wall'); put(25, X.ref.p0, 'P₀'); put(26, X.ref.ps, 'P∞'); return; }
  X.taps.forEach(t => put(t.n, t, X.kind === 'cyl' ? t.th + '°' : (t.x === 0 ? 'LE' : (t.upper ? 'U' : 'L') + t.x), X.kind === 'cyl' ? (t.th > 75 && t.th < 285 ? 0.02 : 0.006) : (t.upper && X.S.V.sepU != null && t.x > X.S.V.sepU ? 0.02 : 0.006)));
  put(25, X.ref.p0, 'P₀'); put(26, X.ref.ps, 'P∞');
}
function settled() { for (let i = 0; i < 32; i++) if (Math.abs(disp[i] - target[i]) > 0.8) return false; return true; }
function warn() {
  const w = [];
  if (S.f < 3) w.push('The fan is stopped. Set the frequency to start the tunnel.');
  else if (S.f < 12) w.push('At low speed the columns move only a few millimetres, so a 1 mm reading error is a large fraction of the result. Incline the manometer more, or run faster.');
  if (offScale.length) w.push(`Tube${offScale.length > 1 ? 's' : ''} ${offScale.slice(0, 6).join(', ')} ${offScale.length > 1 ? 'are' : 'is'} off the 500 mm scale. Lower the fan frequency or make the manometer steeper.`);
  $('warn').innerHTML = w.map(t => `<li>${t}</li>`).join('');
}

/* ---------------- taking readings ---------------- */
$('take').onclick = () => {
  if (!X || offScale.length) return;
  const e = S.exp, s = curSettings(), list = S.runs[e], same = list.findIndex(r => JSON.stringify(r) === JSON.stringify(s));
  if (same >= 0) S.sel[e] = same; else { list.push(s); if (list.length > (e === 'cal' ? 40 : 16)) list.shift(); S.sel[e] = list.length - 1; }
  S.shown[e] = false; save(); flash(same >= 0 ? 'You already have this reading; it is selected below.' : 'Reading recorded in the observation table.'); panels(); ask();
};
let fl = 0; function flash(t) { $('hint').textContent = t; fl = performance.now(); }
function selRun() { const e = S.exp, L = S.runs[e]; if (!L.length) return null; let i = S.sel[e]; if (i < 0 || i >= L.length) i = L.length - 1; S.sel[e] = i; return { i, s: L[i], R: runOf(e, L[i]) }; }

/* ---------------- observation table, results, graphs ---------------- */
function panels() { table(); results(); graphs(); }
function runLabel(e, s, i) { if (e === 'bal') return s.tare ? `tare, ${num(s.f, 1)} Hz` : `${s.code} α ${num(s.a, 0)}°`; if (e === 'wake') return s.body === 'cyl' ? `cylinder ${s.xd}d, ${s.yc} mm` : `α ${num(s.a, 0)}°, ${s.xd}c, ${s.yc} mm`; if (e === 'bl') return `x ${s.x}${s.trip ? ' trip' : ''}, y ${s.y}`; return e === 'cal' ? `${num(s.f, 1)} Hz, ${s.y} mm` : e === 'cyl' ? `${num(s.f, 1)} Hz${s.rough ? ', rough' : ''}` : `α ${num(s.a, 0)}°, ${num(s.f, 1)} Hz`; }
function table() {
  const e = S.exp, L = S.runs[e], sel = selRun(), shown = !!S.shown[e];
  if (['bal', 'wake', 'bl'].includes(e)) return table2(e, L, sel, shown);
  $('runs').innerHTML = L.length ? L.map((s, i) => `<button type="button" data-i="${i}" aria-pressed="${sel && sel.i === i}">${runLabel(e, s, i)}</button>`).join('') + `<button type="button" class="x" data-clear="1">Clear</button>` : '';
  $('runs').querySelectorAll('button[data-i]').forEach(b => b.onclick = () => { S.sel[e] = +b.dataset.i; save(); panels(); ask(); });
  const cl = $('runs').querySelector('[data-clear]'); if (cl) cl.onclick = () => { if (!confirm('Clear all readings of this experiment?')) return; S.runs[e] = []; S.sel[e] = -1; save(); panels(); ask(); };
  const H = (s) => `<span class="hid">?</span>`;
  if (!sel) { $('ob').innerHTML = '<tr><td style="padding:16px;white-space:normal;color:var(--mute)">No readings yet. Set the tunnel and press Take reading.</td></tr>'; $('obc').textContent = ''; $('obh').textContent = 'Observation table'; return; }
  const R = sel.R, Q = solve(e, R), mm = 'mm';
  $('obh').textContent = `Observation table · ${runLabel(e, sel.s)}`;
  if (e === 'cal') {
    const rows = L.map((s, i) => ({ s, R: runOf('cal', s) }));
    let h = `<tr><th>f (Hz)</th><th>y (mm)</th><th>P₀ 25</th><th>P∞ 26</th><th>Wall 27</th><th>SC 28</th><th>Δl<sub>q</sub></th><th>V (m/s)</th><th>k</th></tr>`;
    h += `<tr class="rf"><td>Zero</td><td></td><td>${R.ref.p0.zero}</td><td>${R.ref.ps.zero}</td><td>${R.ref.wall.zero}</td><td>${R.ref.sc.zero}</td><td></td><td></td><td></td></tr>`;
    rows.forEach((r, i) => { const q = V.solveCal(C, r.R), on = shown || i !== sel.i && S.shown.calAll; h += `<tr${i === sel.i ? ' class="hl"' : ''}><td>${num(r.s.f, 1)}</td><td>${r.s.y}</td><td>${r.R.ref.p0.l}</td><td>${r.R.ref.ps.l}</td><td>${r.R.ref.wall.l}</td><td>${r.R.ref.sc.l}</td><td>${shown ? q.dq : H()}</td><td>${shown ? num(q.V, 2) : H()}</td><td>${shown ? num(q.k, 3) : H()}</td></tr>`; });
    $('ob').innerHTML = h; $('obc').innerHTML = `Readings in mm along the tube, manometer at ${R.mano.beta}°. Δl<sub>q</sub> = (l₂₆ − l₂₆,₀) − (l₂₅ − l₂₅,₀). The highlighted row is the one the questions use.`; return;
  }
  let h = `<tr><th>Tube</th><th>${e === 'cyl' ? 'θ' : 'Position'}</th><th>Zero l₀</th><th>Reading l</th><th>Δl = l − l₀</th><th>C<sub>p</sub></th></tr>`;
  const ref = (t, lab) => `<tr class="rf"><td>${t.n}</td><td>${lab}</td><td>${t.zero}</td><td>${t.l}</td><td>${t.l - t.zero}</td><td></td></tr>`;
  h += ref(R.ref.p0, 'pitot total') + ref(R.ref.ps, 'pitot static');
  const askT = askTaps(e);
  R.taps.forEach((t, i) => { const pos = e === 'cyl' ? t.th + '°' : t.x === 0 ? 'leading edge' : `${t.upper ? 'upper' : 'lower'} ${t.x}`;
    h += `<tr${askT.includes(t.n) ? ' class="hl"' : ''}><td>${t.n}</td><td>${pos}</td><td>${t.zero}</td><td>${t.l}</td><td>${t.l - t.zero}</td><td>${shown ? num(Q.cp[i], 3) : H()}</td></tr>`; });
  $('ob').innerHTML = h;
  $('obc').textContent = `Readings in mm along the tube, manometer at ${R.mano.beta}°. ${e === 'cyl' ? 'θ from the front stagnation point.' : 'Position as x/c.'} Highlighted taps are used in the questions.`;
}
function askTaps(e) { const r = V.rng(V.h32(C.roll + '|ask|' + e)); if (e === 'cyl') return [2 + Math.floor(r() * 5), 9 + Math.floor(r() * 8)]; return [2 + Math.floor(r() * 4), 15 + Math.floor(r() * 6)]; }

function results() {
  const e = S.exp, sel = selRun(), o = [];
  const box = (t, v, s) => o.push(`<div><span>${SUB(t)}</span><b>${SUB(v)}</b>${s ? `<small>${SUB(s)}</small>` : ''}</div>`);
  if (!sel) { $('out').innerHTML = ''; return; }
  if (['bal', 'wake', 'bl'].includes(e)) { results2(e, sel, box); $('out').innerHTML = o.join(''); return; }
  const R = sel.R, Q = solve(e, R), shown = !!S.shown[e], H = '?';
  if (e === 'cal') { box('Air speed V', shown ? num(Q.V, 2) + ' m/s' : H, `at ${num(sel.s.f, 1)} Hz, ${sel.s.y} mm`); box('Dynamic pressure q', shown ? num(Q.q, 1) + ' Pa' : H, 'from the pitot-static probe');
    box('Calibration constant k', shown ? num(Q.k, 3) : H, 'q / (p_sc − p_wall); ideal 1.0125'); box('Reynolds number per metre', shown ? sig(Q.Re1 / 1e6, 3) + ' × 10⁶' : H, 'ρV/μ'); }
  else if (e === 'cyl') { const pub = V.REF.sadeh, cdp = interpCd(Q.Re);
    box('Reynolds number', shown ? sig(Q.Re / 1e5, 3) + ' × 10⁵' : H, `V = ${shown ? num(Q.V, 2) : '?'} m/s`); box('Pressure drag C_d', shown ? num(Q.cd, 3) : H, 'from your 24 taps, uncorrected');
    box('Corrected for blockage', shown ? num(Q.cdc, 3) : H, `ε = ${shown ? num(Q.eps, 4) : '?'}`);
    box('Published (smooth cylinder)', sel.s.rough ? 'not compared' : num(cdp, 3), sel.s.rough ? 'the rough cylinder is a demonstration' : `Sadeh & Saharon at this Re${shown ? `; yours ${Q.cdc > cdp ? '+' : '−'}${num(Math.abs(Q.cdc / cdp - 1) * 100, 1)}%` : ''}`); }
  else { const A = V.airfoilGeo(code()), sig2 = R.W.sigma, eps = R.eps, clc = Q.cl * (1 - sig2 - 2 * eps), ac = sel.s.a + sig2 / (2 * Math.PI) / D2R * (Q.cl + 4 * R.S.cm), th = 2 * Math.PI * (ac - A.a0) * D2R;
    box('Reynolds number', shown ? sig(Q.Re / 1e5, 3) + ' × 10⁵' : H, `V = ${shown ? num(Q.V, 2) : '?'} m/s`); box('Lift from your taps C_l', shown ? num(Q.cl, 3) : H, `C_n = ${shown ? num(Q.cn, 3) : '?'}, uncorrected`);
    box('Corrected', shown ? `C_l ${num(clc, 3)} at α ${num(ac, 2)}°` : H, 'Allen-Vincenti wall corrections'); box('Thin-airfoil theory', num(th, 3), `2π(α − α_L0), α_L0 = ${num(A.a0, 2)}°`); }
  $('out').innerHTML = o.join('');
}
const interpCd = Re => { const P = V.REF.sadeh; return V.cdRing(TH, TH.map(t => V.cylFree(t, Re))); };
const TH = []; for (let i = 0; i < 360; i += 2) TH.push(i);


/* ---------------- experiments 5 to 7: tables, questions, results, graphs ---------------- */
const Hq = '<span class="hid">?</span>';
function table2(e, L, sel, shown) {
  const runs = $('runs');
  if (e === 'bl') { const keys = []; L.forEach((s, i) => { const k = blKey(s); if (!keys.find(z => z.k === k)) keys.push({ k, i, s }); });
    runs.innerHTML = keys.length ? keys.map(z => `<button type="button" data-i="${z.i}" aria-pressed="${sel && blKey(sel.s) === z.k}">x ${z.s.x} mm${z.s.trip ? ', trip' : ''}, ${num(z.s.f, 1)} Hz</button>`).join('') + '<button type="button" class="x" data-clear="1">Clear</button>' : ''; }
  else runs.innerHTML = L.length ? L.map((s, i) => `<button type="button" data-i="${i}" aria-pressed="${sel && sel.i === i}">${runLabel(e, s, i)}</button>`).join('') + '<button type="button" class="x" data-clear="1">Clear</button>' : '';
  runs.querySelectorAll('button[data-i]').forEach(b => b.onclick = () => { S.sel[e] = +b.dataset.i; save(); panels(); ask(); });
  const cl = runs.querySelector('[data-clear]'); if (cl) cl.onclick = () => { if (!confirm('Clear all readings of this experiment?')) return; S.runs[e] = []; S.sel[e] = -1; save(); panels(); ask(); };
  if (!sel) { $('ob').innerHTML = '<tr><td style="padding:16px;white-space:normal;color:var(--mute)">No readings yet. Set the tunnel and press Take reading.</td></tr>'; $('obc').textContent = ''; $('obh').textContent = 'Observation table'; return; }
  const R = sel.R; let h = '';
  if (e === 'bal') {
    $('obh').textContent = 'Observation table · balance';
    h = '<tr><th>Model, α</th><th>f (Hz)</th><th>L₀</th><th>L</th><th>D₀</th><th>D</th><th>M₀</th><th>M</th><th>D<sub>tare</sub></th><th>Δl<sub>q</sub></th><th>C<sub>L</sub></th><th>C<sub>D</sub></th><th>C<sub>M</sub></th></tr>';
    L.forEach((s, i) => { const r = runOf('bal', s), q = V.solveBal(C, r), dq = (r.ref.ps.l - r.ref.ps.zero) - (r.ref.p0.l - r.ref.p0.zero);
      h += `<tr${i === sel.i ? ' class="hl"' : ''}><td>${s.tare ? 'strut only' : s.code + ', ' + num(s.a, 0) + '°'}</td><td>${num(s.f, 1)}</td><td>${num(r.off[0], 2)}</td><td>${num(r.on[0], 2)}</td><td>${num(r.off[1], 2)}</td><td>${num(r.on[1], 2)}</td><td>${num(r.off[2], 3)}</td><td>${num(r.on[2], 3)}</td><td>${s.tare ? '' : num(r.Dtare, 3)}</td><td>${dq}</td>` +
        (s.tare ? '<td></td><td></td><td></td>' : `<td>${shown ? num(q.cl, 3) : Hq}</td><td>${shown ? num(q.cd, 4) : Hq}</td><td>${shown ? num(q.cm, 3) : Hq}</td>`) + '</tr>'; });
    $('ob').innerHTML = h; $('obc').innerHTML = `Forces in N, moment in N·m about the quarter chord; L₀, D₀, M₀ are the wind-off zeros at the same angle. D<sub>tare</sub> is the strut drag at that speed from the tare run. Δl<sub>q</sub> in mm at ${R.mano.beta}°. S = 0.09 m², c = 0.15 m.`; return; }
  if (e === 'wake') { const Q = V.solveWake(C, R), hl = askProbe(R);
    $('obh').textContent = `Observation table · ${runLabel(e, sel.s)}`;
    h = '<tr><th>Tube</th><th>y (mm)</th><th>Zero l₀</th><th>Reading l</th><th>Δl</th><th>C<sub>pt</sub></th><th>u/U</th></tr>';
    const ref = (t, lab) => `<tr class="rf"><td>${t.n}</td><td>${lab}</td><td>${t.zero}</td><td>${t.l}</td><td>${t.l - t.zero}</td><td></td><td></td></tr>`;
    h += ref(R.ref.p0, 'pitot total') + ref(R.ref.ps, 'pitot static') + ref(R.ref.wall, 'wall static at rake');
    R.probes.forEach((p, i) => { h += `<tr${p.n === hl ? ' class="hl"' : ''}><td>${p.n}</td><td>${num(p.y, 1)}</td><td>${p.zero}</td><td>${p.l}</td><td>${p.l - p.zero}</td><td>${shown ? num(Q.cpt[i], 3) : Hq}</td><td>${shown ? num(Q.u[i], 3) : Hq}</td></tr>`; });
    $('ob').innerHTML = h; $('obc').textContent = `Rake ${R.xd} ${R.body === 'cyl' ? 'diameters behind the cylinder centre' : 'chords behind the trailing edge'}; y measured from the tunnel centre line. Readings in mm at ${R.mano.beta}°.`; return; }
  /* boundary layer: every height read at this station */
  const rows = station(sel.s).sort((a, b) => a.y - b.y), Q = V.solveBL(C, rows), hl = askHeight(rows);
  $('obh').textContent = `Observation table · x = ${sel.s.x} mm${sel.s.trip ? ', trip wire' : ''}`;
  const r0 = rows[0]; h = `<tr class="rf"><td colspan="6" style="white-space:normal;text-align:left">Free stream: pitot total (25) zero ${r0.ref.p0.zero}, reading ${r0.ref.p0.l}; pitot static (26) zero ${r0.ref.ps.zero}, reading ${r0.ref.ps.l} mm</td></tr>`;
  h = '<tr><th>y (mm)</th><th>Probe l₀</th><th>Probe l</th><th>Wall static l₀</th><th>Wall static l</th><th>u/U</th></tr>' + h;
  rows.forEach((r, i) => { const pt = Q.pts.find(p => p[0] === r.y); h += `<tr${r.y === hl ? ' class="hl"' : ''}><td>${num(r.y, 2)}</td><td>${r.probe.zero}</td><td>${r.probe.l}</td><td>${r.ws.zero}</td><td>${r.ws.l}</td><td>${shown ? num(pt[1], 3) : Hq}</td></tr>`; });
  $('ob').innerHTML = h; $('obc').textContent = `Probe height to the probe centre; u = 0 at the wall closes the integrals. Readings in mm at ${sel.s.beta}°.`;
}
function askProbe(R) { let k = 0, m = 9; R.probes.forEach((p, i) => { if (p.u < m) { m = p.u; k = i; } }); const r = V.rng(V.h32(C.roll + '|wk')); return R.probes[Math.max(0, Math.min(23, k + (r() < 0.5 ? -2 : 2)))].n; }
function askHeight(rows) { const c = rows.filter(r => r.u > 0.4 && r.u < 0.92); return (c.length ? c[Math.floor(V.rng(V.h32(C.roll + '|bl'))() * c.length)] : rows[Math.floor(rows.length / 2)]).y; }
function ask2(e, sel, R, Q, qs) {
  if (e === 'bal') { if (sel.s.tare) { qs.push(['dt', 'Tare drag D_tare', 'N, from this run', R.on[1] - R.off[1], 0.03, 0.005, 'Drag reading minus its wind-off zero.']); return; }
    qs.push(['q', 'Dynamic pressure q', 'Pa, from tubes 25 and 26', Q.q, 0.015, 0, 'q = ρ_w g [(l₂₆ − l₂₆,₀) − (l₂₅ − l₂₅,₀)] sin β, with Δl in metres.']);
    qs.push(['cl', 'Lift coefficient C_L', 'uncorrected', Q.cl, 0.02, 0.005, 'C_L = (L − L₀)/(qS), S = 0.09 m².']);
    qs.push(['cd', 'Drag coefficient C_D', 'uncorrected, tare removed', Q.cd, 0.03, 0.0008, 'C_D = (D − D₀ − D_tare)/(qS).']);
    qs.push(['cm', 'Pitching-moment coefficient C_M', 'about the quarter chord', Q.cm, 0.03, 0.003, 'C_M = (M − M₀)/(qSc), c = 0.15 m.']); return; }
  if (e === 'wake') { const n = askProbe(R), i = n - 1;
    qs.push(['u', `u/U at tube ${n}, y = ${num(R.probes[i].y, 1)} mm`, '', Q.u[i], 0.01, 0.005, 'C_pt = (Δl∞ − Δlᵢ)/(Δl∞ − Δl₀), then u/U = √C_pt.']);
    qs.push(['cd', 'Drag coefficient C_d from the wake', 'momentum deficit, trapezium rule', Q.cd, 0.04, 0.0006, `C_d = (2/L) Σ (u/U)(1 − u/U) Δy, with L = ${R.body === 'cyl' ? '0.075' : '0.15'} m and Δy = ${R.body === 'cyl' ? '10' : '2.5'} mm.`]); return; }
  const rows = station(sel.s), B = V.solveBL(C, rows), y = askHeight(rows), pt = B.pts.find(p => p[0] === y);
  qs.push(['u', `u/U at y = ${num(y, 2)} mm`, '', pt[1], 0.01, 0.005, 'u/U = √[(Δl_s − Δl_p)/(Δl_s − Δl₀)]: wall static minus probe, over wall static minus free-stream total (each minus its zero).']);
  qs.push(['ds', 'Displacement thickness δ*', 'mm', B.ds, 0.04, 0.01, 'δ* = Σ (1 − u/U) Δy from the wall (u/U = 0 at y = 0), trapezium rule; take u/U = 1 wherever it reads 1 or more.']);
  qs.push(['th', 'Momentum thickness θ', 'mm', B.th, 0.04, 0.01, 'θ = Σ (u/U)(1 − u/U) Δy.']);
  qs.push(['H', 'Shape factor H', 'δ*/θ', B.H, 0.03, 0.02, 'H = δ*/θ: about 2.6 laminar, about 1.4 turbulent.']);
}
function results2(e, sel, box) {
  const R = sel.R, shown = !!S.shown[e], Hh = '?';
  if (e === 'bal') { const Q = V.solveBal(C, R);
    if (sel.s.tare) { box('Tare drag', num(R.on[1] - R.off[1], 3) + ' N', `strut alone at ${num(sel.s.f, 1)} Hz`); box('Dynamic pressure q', shown ? num(Q.q, 1) + ' Pa' : Hh, ''); box('Tare as C_D', shown ? num((R.on[1] - R.off[1]) / (Q.q * 0.09), 4) : Hh, 'per 0.09 m² of wing'); box('Next', 'Fit the wing', 'and read it at each angle'); return; }
    box('Reynolds number', shown ? sig(Q.Re / 1e5, 3) + ' × 10⁵' : Hh, `V = ${shown ? num(Q.V, 2) : '?'} m/s`); box('C_L, C_D (uncorrected)', shown ? `${num(Q.cl, 3)}, ${num(Q.cd, 4)}` : Hh, `C_M = ${shown ? num(Q.cm, 3) : '?'}`);
    box('Corrected', shown ? `C_L ${num(Q.clc, 3)} at ${num(Q.ac, 2)}°` : Hh, `C_D ${shown ? num(Q.cdc, 4) : '?'}`); box('Lift-to-drag ratio', shown ? num(Q.clc / Q.cdc, 1) : Hh, 'L/D after corrections'); return; }
  if (e === 'wake') { const Q = V.solveWake(C, R), cyl = R.body === 'cyl', ref = cyl ? interpCd(Q.Re) : null;
    box('Reynolds number', shown ? sig(Q.Re / 1e5, 3) + ' × 10⁵' : Hh, `based on ${cyl ? 'diameter' : 'chord'}`); box('C_d from the wake', shown ? num(Q.cd, cyl ? 3 : 4) : Hh, 'momentum deficit');
    box('With Jones’ correction', shown ? num(Q.cdJ, cyl ? 3 : 4) : Hh, `wall static C_p = ${shown ? num(Q.cps, 3) : '?'}`);
    box(cyl ? 'Pressure drag (Sadeh & Saharon)' : 'Covered?', cyl ? num(ref, 3) : (Q.edge > 0.02 ? 'No' : 'Yes'), cyl ? 'blockage-corrected measurement at this Re' : Q.edge > 0.02 ? 'the wake runs past the end of the rake: move it' : 'both end tubes read the free stream'); return; }
  const rows = station(sel.s), B = V.solveBL(C, rows), st = rows[0].st, Rex = st.Rex, bla = 0.664 * sel.s.x / Math.sqrt(Rex);
  box('Re_x at this station', sig(Rex / 1e5, 3) + ' × 10⁵', `U = ${num(st.F.V, 2)} m/s, x = ${sel.s.x} mm`); box('δ*, θ (mm)', shown ? `${num(B.ds, 3)}, ${num(B.th, 3)}` : Hh, `δ₉₉ ≈ ${shown && B.d99 ? num(B.d99, 2) + ' mm' : '?'}`);
  box('Shape factor H', shown ? num(B.H, 2) : Hh, shown ? (B.H > 2.1 ? 'laminar' : B.H < 1.7 ? 'turbulent' : 'transitional') : ''); box('Blasius θ at this Re_x', num(bla, 3) + ' mm', `turbulent estimate ${num(0.036 * sel.s.x * Math.pow(Rex, -0.2), 3)} mm`);
}
function graphs2(e, sel, g1, g2) {
  if (e === 'bal') { const pts = [], pol = [], cm = [], code5 = sel && !sel.s.tare ? sel.s.code : S.bal.code, A = V.airfoilGeo(code5);
    S.runs.bal.forEach(s => { if (s.tare || s.code !== code5) return; const q = V.solveBal(C, runOf('bal', s)); pts.push([q.ac, q.clc]); pol.push([q.cdc, q.clc, q.ac]); cm.push([q.ac, q.cmc]); });
    pts.sort((a, b) => a[0] - b[0]); pol.sort((a, b) => a[2] - b[2]);
    const thin = [[-8, 2 * Math.PI * (-8 - A.a0) * D2R], [22, 2 * Math.PI * (22 - A.a0) * D2R]], s1 = [{ k: 'line', c: COL.th, w: 1.4, dash: [5, 4], p: thin, lab: 'Thin-airfoil theory' }];
    if (code5 === '0012') s1.push({ k: 'sq', c: 'rgba(192,57,43,.5)', p: V.REF.ladson.d.map(r => [r[0], r[1]]), lab: 'Ladson, NASA TM 4074 (Re 6 × 10⁶)' });
    s1.push({ k: 'line', c: COL.you2, w: 1.5, p: pts }, { k: 'pt', c: COL.you, p: pts, lab: `Your balance readings, NACA ${code5}` }, { k: 'tri', c: '#B7791F', p: cm, lab: 'Your C_M about c/4'.replace('C_M', 'Cm') });
    $('g1h').textContent = 'Lift and pitching moment against angle of attack'; plot(g1, { xr: [-8, 22], yr: [-1, 2], xs: 4, ys: 0.5, xl: 'Angle of attack α (°), corrected', yl: 'Cl, Cm', zero: true, legB: true, legR: true, s: s1 });
    $('g1c').textContent = pts.length < 3 ? 'Take readings at several angles to draw the lift curve.' : 'The lift rises linearly, rounds off and drops at the stall; the moment about the quarter chord stays nearly constant until the flow separates.';
    const s2 = []; if (code5 === '0012') s2.push({ k: 'sq', c: 'rgba(192,57,43,.5)', p: V.REF.ladson.d.filter(r => r[0] < 17.5).map(r => [r[2], r[1]]), lab: 'Ladson (Re 6 × 10⁶, tripped)' });
    s2.push({ k: 'line', c: COL.you2, w: 1.5, p: pol }, { k: 'pt', c: COL.you, p: pol, lab: 'Your drag polar' });
    let best = null; pol.forEach(p => { if (p[1] > 0 && (!best || p[1] / p[0] > best[1] / best[0])) best = p; }); if (best) s2.push({ k: 'line', c: COL.mdl, w: 1.3, dash: [6, 4], p: [[0, 0], [best[0] * 1.4, best[1] * 1.4]], lab: `Best L/D ≈ ${num(best[1] / best[0], 0)}` });
    const cdm = Math.max(0.04, ...pol.map(p => p[0])) * 1.1; $('g2h').textContent = 'Drag polar'; plot(g2, { xr: [0, Math.min(0.2, cdm)], yr: [-0.6, 1.8], xl: 'Drag coefficient Cd (corrected)', yl: 'Lift coefficient Cl', zero: true, legB: true, legR: true, s: s2 });
    $('g2c').textContent = 'The tangent from the origin touches the polar at the best lift-to-drag ratio. At this low Reynolds number the minimum drag is higher than in Ladson’s high-Reynolds-number tunnel.'; return; }
  if (e === 'wake') { const s1 = [];
    if (sel) { const R = sel.R, Q = V.solveWake(C, R), pts = R.probes.map((p, i) => [Q.u[i], p.y]); s1.push({ k: 'line', c: COL.you2, w: 1.4, p: pts }, { k: 'pt', c: COL.you, p: pts, lab: 'Your rake readings' });
      const yr = [Math.min(...pts.map(p => p[1])) - 4, Math.max(...pts.map(p => p[1])) + 4], um = Math.max(0, Math.min(...Q.u) - 0.05);
      $('g1h').textContent = `Velocity across the wake, ${runLabel('wake', sel.s)}`; plot(g1, { xr: [Math.floor(um * 10) / 10, 1.05], yr, xl: 'u/U', yl: 'y (mm)', s: s1 });
      $('g1c').textContent = Q.edge > 0.02 ? 'The wake runs past the end of the rake: move the rake toward it, or the drag will come out low.' : 'Both ends of the rake read the free-stream value, so the whole wake is covered.'; }
    else { $('g1h').textContent = 'Velocity across the wake'; plot(g1, { xr: [0, 1.05], yr: [-40, 40], xl: 'u/U', yl: 'y (mm)', s: [] }); $('g1c').textContent = 'Take a reading to plot the wake.'; }
    const af = [], cy = []; S.runs.wake.forEach(s => { const q = V.solveWake(C, runOf('wake', s)); if (s.body === 'cyl') cy.push([s.xd, q.cd]); else if (q.edge <= 0.02) af.push([s.a, q.cd]); });
    if (S.wk.body === 'cyl' || (sel && sel.s.body === 'cyl')) { const ref = interpCd(sel ? V.solveWake(C, sel.R).Re : 1.5e5); $('g2h').textContent = 'Cylinder drag from the wake';
      plot(g2, { xr: [1, 5], yr: [0, 1.6], xs: 1, ys: 0.2, xl: 'Rake distance x/d', yl: 'Cd', legB: true, s: [{ k: 'line', c: COL.pub, w: 1.5, dash: [5, 4], p: [[1, ref], [5, ref]], lab: 'Pressure drag (Sadeh & Saharon, corrected)' }, { k: 'pt', c: COL.you, p: cy, lab: 'Your wake surveys' }] });
      $('g2c').textContent = 'Close behind the cylinder the static pressure has not recovered and the wake is unsteady; the result settles as the rake moves back.'; return; }
    af.sort((a, b) => a[0] - b[0]); $('g2h').textContent = 'Section drag against angle of attack';
    plot(g2, { xr: [-4, 18], yr: [0, Math.max(0.05, ...af.map(p => p[1])) * 1.15], xs: 2, xl: 'Angle of attack α (°)', yl: 'Section drag Cd', legB: false, s: [{ k: 'sq', c: 'rgba(192,57,43,.5)', p: V.REF.ladson.d.filter(r => r[0] >= -4 && r[0] < 17.5).map(r => [r[0], r[2]]), lab: 'Ladson (Re 6 × 10⁶, tripped)' }, { k: 'line', c: COL.you2, w: 1.5, p: af }, { k: 'pt', c: COL.you, p: af, lab: 'Your wake surveys (rake covering the wake)' }] });
    $('g2c').textContent = 'Profile drag stays low and nearly flat at small angles, then climbs steeply as the upper-surface flow separates.'; return; }
  /* boundary layer */
  if (sel) { const rows = station(sel.s).sort((a, b) => a.y - b.y), B = V.solveBL(C, rows), st = rows[0].st, ymax = Math.max(4, Math.min(30, ...[B.d99 ? B.d99 * 1.6 : 30, Math.max(...rows.map(r => r.y)) * 1.05]));
    const lam = [], tur = []; for (let i = 0; i <= 120; i++) { const y = i / 120 * ymax; lam.push([st.lam.u(y / 1000), y]); }
    const TP = V.blState(C, sel.s.f, sel.s.x / 1000, true); for (let i = 0; i <= 120; i++) { const y = i / 120 * ymax; tur.push([TP.tur.u(y / 1000), y]); }
    $('g1h').textContent = `Velocity profile at x = ${sel.s.x} mm${sel.s.trip ? ', trip wire' : ''}`;
    plot(g1, { xr: [0, 1.05], yr: [0, ymax], xl: 'u/U', yl: 'Height above the plate y (mm)', s: [{ k: 'line', c: COL.th, w: 1.5, dash: [5, 4], p: lam, lab: 'Blasius (laminar)' }, { k: 'line', c: COL.mdl, w: 1.5, dash: [2, 3], p: tur, lab: 'Turbulent (law of the wall + wake)' }, { k: 'pt', c: COL.you, p: B.pts.map(p => [p[1], p[0]]), lab: 'Your readings' }] });
    $('g1c').textContent = `Re_x = ${sig(st.Rex / 1e5, 3)} × 10⁵. A laminar profile is thin and bends gently away from the wall; a turbulent one is thicker and much fuller near the wall.`.replace('Re_x', 'Rex'); }
  else { $('g1h').textContent = 'Velocity profile'; plot(g1, { xr: [0, 1.05], yr: [0, 10], xl: 'u/U', yl: 'y (mm)', s: [] }); $('g1c').textContent = 'Traverse the layer to plot its profile.'; }
  const seen = {}, nat = [], trp = []; S.runs.bl.forEach(s => { const k = blKey(s); if (seen[k]) return; seen[k] = 1; const rows = station(s); if (rows.length < 6) return; const B = V.solveBL(C, rows); (s.trip ? trp : nat).push([s.x, B.th]); });
  const Uf = V.speed(C, sel ? sel.s.f : S.f), nu = C.air.nu, bl = [], tb = []; for (let x = 20; x <= 700; x += 10) { const Rx = Uf * x / 1000 / nu; bl.push([x, 0.664 * x / Math.sqrt(Rx)]); tb.push([x, 0.036 * x * Math.pow(Rx, -0.2)]); }
  $('g2h').textContent = `Momentum thickness along the plate at ${num(sel ? sel.s.f : S.f, 1)} Hz`;
  plot(g2, { xr: [0, 700], yr: [0, Math.max(0.6, ...tb.map(p => p[1]), ...trp.map(p => p[1]), ...nat.map(p => p[1])) * 1.1], xs: 100, xl: 'Distance from the leading edge x (mm)', yl: 'θ (mm)', s: [{ k: 'line', c: COL.th, w: 1.5, dash: [5, 4], p: bl, lab: 'Blasius 0.664 x/√Rex' }, { k: 'line', c: COL.mdl, w: 1.5, dash: [2, 3], p: tb, lab: 'Turbulent 0.036 x/Rex^0.2' }, { k: 'pt', c: COL.you, p: nat, lab: 'Your stations, natural transition' }, { k: 'tri', c: '#B7791F', p: trp, lab: 'Your stations, trip wire' }] });
  $('g2c').textContent = 'Each traversed station gives one point. Without a trip the layer follows Blasius until it reaches transition; with the trip it grows along the turbulent line.';
}

/* ---------------- work it out ---------------- */
function ask() {
  const e = S.exp, sel = selRun(), el = $('ask');
  if (!sel) { el.innerHTML = '<p class="muted">Take a reading first. The questions use your own readings.</p>'; return; }
  const R = sel.R, Q = solve(e, R), qs = [];
  if (['bal', 'wake', 'bl'].includes(e)) ask2(e, sel, R, Q, qs);
  else if (e === 'cal') { qs.push(['dq', 'Dynamic-pressure column Δl_q', 'mm along the tube, highlighted row', Q.dq, 0, 0.6, 'Subtract each tube’s zero first: Δl_q = (l₂₆ − l₂₆,₀) − (l₂₅ − l₂₅,₀).']);
    qs.push(['rho', 'Air density ρ', 'kg/m³, from the room readings', C.air.rho, 0.003, 0, 'ρ = p_a / (287.05 × T), with p_a in pascals and T in kelvin.']);
    qs.push(['V', 'Air speed V', 'm/s', Q.V, 0.012, 0, 'q = ρ_w g Δl_q sin β (Δl_q in metres), then V = √(2q/ρ).']);
    qs.push(['k', 'Calibration constant k', 'q / (p_sc − p_wall)', Q.k, 0.03, 0, 'p_sc − p_wall = ρ_w g [(l₂₇ − l₂₇,₀) − (l₂₈ − l₂₈,₀)] sin β.']); }
  else { const [a, b] = askTaps(e), ta = R.taps[a - 1], tb = R.taps[b - 1], lab = t => e === 'cyl' ? `tube ${t.n}, θ = ${t.th}°` : `tube ${t.n}, ${t.upper ? 'upper' : 'lower'} x/c = ${t.x}`;
    qs.push(['c1', 'C_p at ' + lab(ta), '', Q.cp[a - 1], 0, 0.015, 'C_p = (Δl∞ − Δlᵢ)/(Δl∞ − Δl₀), with Δl∞ from tube 26 and Δl₀ from tube 25, each minus its zero.']);
    qs.push(['c2', 'C_p at ' + lab(tb), '', Q.cp[b - 1], 0, 0.015, 'Same formula. Suction gives a negative C_p.']);
    if (e === 'cyl') { qs.push(['cd', 'Pressure drag C_d', 'from all 24 taps, uncorrected', Q.cd, 0.03, 0.01, 'C_d = ½ Σ C_p cos θ Δθ with Δθ = 15° = 0.2618 rad, all the way round.']);
      qs.push(['cdc', 'C_d corrected for blockage', 'Allen-Vincenti', Q.cdc, 0.03, 0.01, `ε = (π²/12)(0.075/0.6)² + (0.075/2.4) C_d,u; divide C_d,u by (1 + ε)².`]); }
    else { qs.push(['cn', 'Normal-force coefficient C_n', 'trapezium rule over both surfaces', Q.cn, 0.03, 0.01, 'Integrate C_p,lower − C_p,upper over x/c; start both surfaces at the leading-edge tap and close them at x/c = 1 with the mean of the last two taps.']);
      qs.push(['cl', 'Lift coefficient C_l', 'uncorrected', Q.cl, 0.03, 0.01, 'C_l ≈ C_n cos α at these angles.']); } }
  const saved = (S.ans && S.ans[e + '|' + sel.i]) || {};
  el.innerHTML = qs.map(q => `<div class="q"><span>${SUB(q[1])}${q[2] ? `<small>${SUB(q[2])}</small>` : ''}</span><input inputmode="decimal" data-k="${q[0]}" value="${esc(saved[q[0]] || '')}" aria-label="${esc(q[1])}"><span class="m" data-m="${q[0]}"></span></div>`).join('') +
    `<div class="fb" id="fb"></div><div class="abtn"><button class="btn btn-primary" type="button" id="chk">Check my answers</button><button class="btn2" type="button" id="rev">${S.shown[e] ? 'Hide the calculation' : 'Show the full calculation'}</button></div>`;
  const read = () => { const o = {}; el.querySelectorAll('input').forEach(i => o[i.dataset.k] = i.value); S.ans = S.ans || {}; S.ans[e + '|' + sel.i] = o; save(); return o; };
  el.querySelectorAll('input').forEach(i => i.oninput = read);
  $('chk').onclick = () => { const o = read(); let good = 0; const tips = [];
    qs.forEach(q => { const v = parseFloat(String(o[q[0]] || '').replace('−', '-').replace(',', '.')), m = el.querySelector(`[data-m="${q[0]}"]`);
      if (!isFinite(v)) { m.textContent = ''; m.className = 'm'; tips.push(`${q[1]}: no answer yet.`); return; }
      const okk = Math.abs(v - q[3]) <= Math.max(q[4] * Math.abs(q[3]), q[5]); m.textContent = okk ? '✓' : '✗'; m.className = 'm ' + (okk ? 'ok' : 'bad'); if (okk) good++; else tips.push(`${q[1]}: ${q[6]}`); });
    $('fb').innerHTML = good === qs.length ? 'All correct. Your full calculation is now shown in the table and the results.' : tips.map(t => SUB(esc(t))).join('<br>');
    if (good === qs.length) { S.shown[e] = true; save(); table(); results(); graphs(); $('rev').textContent = 'Hide the calculation'; } };
  $('rev').onclick = () => { S.shown[e] = !S.shown[e]; save(); table(); results(); graphs(); $('rev').textContent = S.shown[e] ? 'Hide the calculation' : 'Show the full calculation'; };
}

/* ---------------- graphs ---------------- */
const COL = { you: '#1F6FB8', you2: '#7DB8F0', pub: '#C0392B', th: '#8796A8', mdl: '#1E8E5A', grid: 'rgba(50,54,59,.08)', ax: '#4E6277' };
function nice(a, b, n) { const span = b - a, st0 = span / n, p = Math.pow(10, Math.floor(Math.log10(st0))), f = st0 / p, st = (f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10) * p; return st; }
function plot(cv, o) {
  const g = cv.getContext('2d'), W = cv.width, H = cv.height, L = 70, R = 18, Tp = 16, B = 58, pw = W - L - R, ph = H - Tp - B;
  g.clearRect(0, 0, W, H); g.font = '15px Archivo, system-ui, sans-serif'; g.textBaseline = 'middle';
  const [x0, x1] = o.xr, [y0, y1] = o.yr, X = x => L + (x - x0) / (x1 - x0) * pw, Y = y => o.flipY ? Tp + (y - y0) / (y1 - y0) * ph : Tp + ph - (y - y0) / (y1 - y0) * ph;
  const sx = o.xs || nice(x0, x1, 6), sy = o.ys || nice(y0, y1, 6);
  g.strokeStyle = COL.grid; g.lineWidth = 1; g.fillStyle = COL.ax;
  for (let x = Math.ceil(x0 / sx) * sx; x <= x1 + 1e-9; x += sx) { g.beginPath(); g.moveTo(X(x), Tp); g.lineTo(X(x), Tp + ph); g.stroke(); g.textAlign = 'center'; g.fillText(o.xf ? o.xf(x) : (+x.toFixed(6)).toString().replace('-', '−'), X(x), Tp + ph + 18); }
  for (let y = Math.ceil(y0 / sy) * sy; y <= y1 + 1e-9; y += sy) { g.beginPath(); g.moveTo(L, Y(y)); g.lineTo(L + pw, Y(y)); g.stroke(); g.textAlign = 'right'; g.fillText((+y.toFixed(6)).toString().replace('-', '−'), L - 8, Y(y)); }
  if (o.zero && y0 < 0 && y1 > 0) { g.strokeStyle = 'rgba(50,54,59,.3)'; g.beginPath(); g.moveTo(L, Y(0)); g.lineTo(L + pw, Y(0)); g.stroke(); }
  g.strokeStyle = 'rgba(50,54,59,.35)'; g.strokeRect(L, Tp, pw, ph);
  g.fillStyle = COL.ax; g.textAlign = 'center'; g.fillText(o.xl, L + pw / 2, H - 14);
  g.save(); g.translate(18, Tp + ph / 2); g.rotate(-Math.PI / 2); g.fillText(o.yl, 0, 0); g.restore();
  g.save(); g.beginPath(); g.rect(L, Tp, pw, ph); g.clip();
  for (const s of o.s) { if (!s.p || !s.p.length) continue; g.strokeStyle = s.c; g.fillStyle = s.c; g.lineWidth = s.w || 2; g.setLineDash(s.dash || []);
    if (s.k === 'line') { g.beginPath(); s.p.forEach((q, i) => i ? g.lineTo(X(q[0]), Y(q[1])) : g.moveTo(X(q[0]), Y(q[1]))); g.stroke(); }
    else s.p.forEach(q => { const px = X(q[0]), py = Y(q[1]); g.beginPath(); if (s.k === 'sq') g.rect(px - 4.5, py - 4.5, 9, 9); else if (s.k === 'tri') { g.moveTo(px, py - 6); g.lineTo(px + 5.5, py + 4); g.lineTo(px - 5.5, py + 4); g.closePath(); } else g.arc(px, py, s.r || 4.5, 0, 2 * Math.PI); if (s.k === 'o') { g.lineWidth = 1.6; g.stroke(); } else g.fill(); });
    g.setLineDash([]); }
  g.restore();
  /* legend */
  let lx = L + 10, ly = Tp + 14; g.textAlign = 'left'; g.font = '14px Archivo, system-ui, sans-serif';
  const items = o.s.filter(s => s.lab); const lw = Math.max(...items.map(s => g.measureText(s.lab).width), 0) + 40;
  if (o.legR) lx = L + pw - lw - 4; if (o.legB) ly = Tp + ph - 14 - (items.length - 1) * 21;
  if (items.length) { g.fillStyle = 'rgba(255,255,255,.88)'; g.fillRect(lx - 6, ly - 12, lw, items.length * 21 + 4); }
  items.forEach((s, i) => { const y = ly + i * 21; g.strokeStyle = s.c; g.fillStyle = s.c; g.lineWidth = s.w || 2; g.setLineDash(s.dash || []);
    if (s.k === 'line') { g.beginPath(); g.moveTo(lx, y); g.lineTo(lx + 24, y); g.stroke(); } else { g.beginPath(); if (s.k === 'sq') g.rect(lx + 7, y - 4.5, 9, 9); else if (s.k === 'tri') { g.moveTo(lx + 12, y - 6); g.lineTo(lx + 17.5, y + 4); g.lineTo(lx + 6.5, y + 4); g.closePath(); } else g.arc(lx + 12, y, 4.5, 0, 2 * Math.PI); if (s.k === 'o') { g.lineWidth = 1.6; g.stroke(); } else g.fill(); }
    g.setLineDash([]); g.fillStyle = COL.ax; g.fillText(s.lab, lx + 32, y); });
}
function linfit(P) { const n = P.length; if (n < 2) return null; let sx = 0, sy = 0, sxx = 0, sxy = 0; P.forEach(([x, y]) => { sx += x; sy += y; sxx += x * x; sxy += x * y; }); const d = n * sxx - sx * sx; if (Math.abs(d) < 1e-12) return null; const m = (n * sxy - sx * sy) / d; return { m, b: (sy - m * sx) / n }; }
function graphs() {
  const e = S.exp, sel = selRun(), g1 = $('g1'), g2 = $('g2');
  if (['bal', 'wake', 'bl'].includes(e)) return graphs2(e, sel, g1, g2);
  if (e === 'cal') {
    const rows = S.runs.cal.map(s => ({ s, Q: V.solveCal(C, runOf('cal', s)) }));
    const mid = rows.filter(r => Math.abs(r.s.y - 300) <= 20), P = mid.map(r => [r.s.f, r.Q.V]), fit = linfit(P);
    $('g1h').textContent = 'Air speed against fan frequency';
    plot(g1, { xr: [0, 50], yr: [0, 45], xl: 'Fan frequency f (Hz)', yl: 'Air speed V (m/s)', s: [{ k: 'pt', c: COL.you, p: P, lab: 'Your readings (probe at mid-height)' }, ...(fit ? [{ k: 'line', c: COL.mdl, w: 1.6, dash: [6, 4], p: [[0, fit.b], [50, fit.b + 50 * fit.m]], lab: `Straight-line fit V = ${num(fit.m, 3)} f ${fit.b < 0 ? '−' : '+'} ${num(Math.abs(fit.b), 2)}` }] : [])] });
    $('g1c').textContent = P.length < 3 ? 'Take readings at several fan frequencies with the probe at 300 mm to draw the calibration line.' : 'The calibration line lets you set any speed later from the drive frequency alone. It bends slightly at the top as fan and duct losses grow.';
    const fsel = sel ? sel.s.f : S.f, tr = rows.filter(r => Math.abs(r.s.f - fsel) < 0.01).map(r => [r.Q.V, r.s.y]).sort((a, b) => a[1] - b[1]);
    $('g2h').textContent = `Speed across the test section at ${num(fsel, 1)} Hz`;
    const vm = Math.max(10, ...tr.map(p => p[0])) * 1.12;
    plot(g2, { xr: [0, Math.ceil(vm / 5) * 5], yr: [0, 600], ys: 100, xl: 'Air speed V (m/s)', yl: 'Height above the floor (mm)', legB: true, s: [{ k: 'line', c: COL.you2, w: 1.5, p: tr }, { k: 'pt', c: COL.you, p: tr, lab: 'Your traverse' }] });
    $('g2c').textContent = tr.length < 4 ? 'Keep the fan at one frequency and take readings with the probe at several heights, including 10 to 40 mm from the floor and the roof.' : 'The core is uniform within about 1%; the speed drops within a few centimetres of the floor and the roof, where the wall boundary layers are.';
    return;
  }
  if (e === 'cyl') {
    const P = V.REF.sadeh, sad = []; P.th.forEach((t, i) => { const c = 1 - (1 - P.cp[i]) / 1.07; sad.push([t, c]); if (t > 0 && t < 180) sad.push([360 - t, c]); }); sad.sort((a, b) => a[0] - b[0]);
    const pot = []; for (let t = 0; t <= 360; t += 2) pot.push([t, 1 - 4 * Math.sin(t * D2R) ** 2]);
    const s = [{ k: 'line', c: COL.th, w: 1.5, dash: [5, 4], p: pot, lab: 'Potential flow 1 − 4 sin²θ' }, { k: 'sq', c: COL.pub, p: sad, lab: 'Sadeh & Saharon, NASA CR-3622 (Re 5.2 × 10⁴)' }];
    if (sel) { const Q = V.solveCyl(C, sel.R); s.push({ k: 'o', c: COL.you2, p: Q.th.map((t, i) => [t, Q.cp[i]]), lab: 'Your readings' }); s.push({ k: 'pt', c: COL.you, p: Q.th.map((t, i) => [t, Q.cpc[i]]), lab: 'Yours, corrected for blockage' }); }
    $('g1h').textContent = 'Pressure coefficient round the cylinder';
    plot(g1, { xr: [0, 360], yr: [-3.2, 1.2], xs: 60, xl: 'Angle from the front stagnation point θ (°)', yl: 'Cp', zero: true, legB: true, s });
    $('g1c').textContent = 'Front half: close to potential flow up to about 60°. The boundary layer then separates near 80°, and the whole wake stays at about the separation pressure, which is where the drag comes from.';
    const pub = P.re.map((Re, i) => [Re / 1e5, P.cdc[i]]), you = [], rough = [];
    S.runs.cyl.forEach(r => { const Q = V.solveCyl(C, runOf('cyl', r)); (r.rough ? rough : you).push([Q.Re / 1e5, Q.cdc]); });
    $('g2h').textContent = 'Drag coefficient against Reynolds number';
    plot(g2, { xr: [0, 2.5], yr: [0, 1.4], xs: 0.5, ys: 0.2, xl: 'Reynolds number Re (× 10⁵)', yl: 'Pressure drag Cd (corrected)', legB: true, s: [{ k: 'line', c: COL.pub, w: 1.3, p: pub }, { k: 'sq', c: COL.pub, p: pub, lab: 'Sadeh & Saharon, blockage corrected' }, { k: 'pt', c: COL.you, p: you, lab: 'Your smooth-cylinder runs' }, { k: 'tri', c: '#B7791F', p: rough, lab: 'Your rough-cylinder runs' }] });
    $('g2c').textContent = 'A college tunnel reaches about Re = 2 × 10⁵, still below the drag crisis of a smooth cylinder. Roughness trips the boundary layer early and shows what happens past it: a narrower wake and less drag.';
    return;
  }
  /* airfoils */
  const cd = code(), A = V.airfoilGeo(cd);
  const s = [];
  if (sel) { const Q = V.solveAf(C, sel.R), R = sel.R, inv = VWT.panelAt(A.P, R.aFree), N = inv.N, up = [], lo = [];
    for (let i = 0; i < N; i++) (i < N / 2 ? lo : up).push([inv.xm[i], -inv.Cp[i]]); lo.reverse();
    s.push({ k: 'line', c: COL.th, w: 1.4, dash: [5, 4], p: up, lab: 'Panel method, inviscid' }, { k: 'line', c: COL.th, w: 1.4, dash: [5, 4], p: lo });
    const pubA = cd === '0012' ? [0, 10, 15].find(a => Math.abs(R.aFree - a) < 0.6) : (Math.abs(R.aFree - 13.87) < 0.6 ? 13.87 : null);
    if (pubA != null) { if (cd === '0012') s.push({ k: 'sq', c: COL.pub, p: V.REF.greg['a' + pubA].map(([x, c]) => [x, -c]), lab: `Gregory & O’Reilly, α = ${pubA}° (Re 2.9 × 10⁶)` });
      else s.push({ k: 'sq', c: COL.pub, p: V.REF.cw.up.concat(V.REF.cw.lo).map(([x, c]) => [x, -c]), lab: 'Coles & Wadcock, α = 13.87° (Re 1.5 × 10⁶)' }); }
    s.push({ k: 'pt', c: COL.you, p: Q.up.slice(0, -1).map(q => [q[0], -q[1]]), lab: 'Your readings, upper surface' }, { k: 'o', c: COL.you, p: Q.lo.slice(1, -1).map(q => [q[0], -q[1]]), lab: 'Your readings, lower surface' });
    const all = s.flatMap(z => z.p.map(q => q[1])), mx = Math.max(1.5, ...all), mn = Math.min(-1.2, ...all);
    $('g1h').textContent = `Pressure distribution, NACA ${cd} at α = ${num(sel.s.a, 0)}°`;
    plot(g1, { xr: [0, 1], yr: [Math.floor(mn * 2) / 2, Math.ceil(Math.min(mx, 9) * 2) / 2], xs: 0.2, xl: 'Chord position x/c', yl: '−Cp', zero: true, legR: true, s });
    $('g1c').textContent = (pubA != null ? 'Published wind-tunnel pressures at nearly this angle are shown for comparison; they were measured at a much higher Reynolds number. ' : `Set α to ${cd === '0012' ? '0°, 10° or 15°' : '14°'} to see a published pressure distribution on the same plot. `) + 'Suction (negative Cp) is plotted upward, the usual way.';
  } else { $('g1h').textContent = `Pressure distribution, NACA ${cd}`; plot(g1, { xr: [0, 1], yr: [-1, 3], xs: 0.2, xl: 'Chord position x/c', yl: '−Cp', s: [] }); $('g1c').textContent = 'Take a reading to plot your pressures.'; }
  const you = [], Re = sel ? V.solveAf(C, sel.R).Re : 3e5;
  S.runs[e].forEach(r => { const R = runOf(e, r), Q = V.solveAf(C, R), clc = Q.cl * (1 - R.W.sigma - 2 * R.eps), ac = r.a + R.W.sigma / (2 * Math.PI) / D2R * (Q.cl + 4 * R.S.cm); you.push([ac, clc]); });
  you.sort((a, b) => a[0] - b[0]);
  const thin = [[-8, 2 * Math.PI * (-8 - A.a0) * D2R], [22, 2 * Math.PI * (22 - A.a0) * D2R]], mk = 0.1025 + 0.00485 * Math.log10(Re / 1e6);
  const s2 = [{ k: 'line', c: COL.th, w: 1.4, dash: [5, 4], p: thin, lab: 'Thin-airfoil theory 2π(α − αL0)' }, { k: 'line', c: COL.mdl, w: 1.4, dash: [2, 3], p: [[-8, mk * (-8 - A.a0)], [16, mk * (16 - A.a0)]], lab: `McCroskey’s measured slope at Re ${sig(Re / 1e5, 2)} × 10⁵` }];
  if (cd === '0012') s2.push({ k: 'sq', c: 'rgba(192,57,43,.5)', p: V.REF.ladson.d.map(r => [r[0], r[1]]), lab: 'Ladson, NASA TM 4074 (Re 6 × 10⁶)' });
  s2.push({ k: 'line', c: COL.you2, w: 1.5, p: you }, { k: 'pt', c: COL.you, p: you, lab: 'Your readings (corrected)' });
  $('g2h').textContent = 'Lift curve';
  plot(g2, { xr: [-8, 22], yr: [-1, 2], xs: 4, ys: 0.5, xl: 'Angle of attack α (°)', yl: 'Lift coefficient Cl', zero: true, legB: true, legR: true, s: s2 });
  const fit = linfit(you.filter(p => p[0] < 8)); $('g2c').textContent = you.length < 3 ? 'Take readings at several angles to draw your lift curve.' : `Your slope over the linear range: ${fit ? num(fit.m, 4) : '–'} per degree (${fit ? num(fit.m / D2R, 2) : '–'} per radian)${fit && cd !== '0012' ? `; zero lift at ${num(-fit.b / fit.m, 2)}°` : ''}. At this low Reynolds number the section stalls earlier and lower than in Ladson’s high-Reynolds-number tunnel.`;
}

/* ---------------- the live test section ---------------- */
const tv = $('tun'), tg = tv.getContext('2d'), mv = $('man'), mg = mv.getContext('2d');
if (MOB) { tv.width = 760; tv.height = 520; ['g1', 'g2'].forEach(id => { $(id).width = 480; $(id).height = 440; }); }
const FONT = n => (MOB ? Math.round(n * 1.55) : n) + 'px Archivo, system-ui, sans-serif';
let parts = [], field = null, fieldKey = '';
const NP = MOB ? 170 : 340, TRAIL = MOB ? 36 : 48;
function seed() { parts = []; for (let i = 0; i < NP; i++) parts.push(newP(true)); }
const VB = { x0: -2.3, x1: 3.2, y: 1.15 };
function newP(any) { return { x: any ? VB.x0 + 0.1 + Math.random() * (VB.x1 - VB.x0) : VB.x0, y: -VB.y + Math.random() * 2 * VB.y, h: [], t: Math.random() * 3 }; }
/* velocity in model units (cylinder diameter or chord = 1) at a point of the tunnel frame */
function vel(x, y, t) {
  if (isCyl()) {
    const r2 = x * x + y * y, R2 = 0.25; if (r2 < R2) return null;
    let u = 1 - R2 * (x * x - y * y) / (r2 * r2), v = -2 * R2 * x * y / (r2 * r2);
    const rough = S.exp === 'cyl' && S.rough, ts = (rough ? 112 : 80) * D2R, xs = -0.5 * Math.cos(ts), ys = 0.5 * Math.sin(ts);
    if (x > xs) { const hw = ys + (x - xs) * (rough ? 0.08 : 0.18), yc = Math.min(0.35, 0.12 * (x - xs)) * Math.sin(2 * Math.PI * (0.2 * t * 3 - 0.9 * x)), d = Math.abs(y - yc) / hw;
      if (d < 1) { const w = (1 - d * d); u = u * (1 - w) + w * (0.12 + 0.3 * d); v = v * (1 - w) + w * 0.6 * Math.sin(5 * t + 6 * x + 9 * y) * 0.5; } }
    return [u, v];
  }
  if (!isAf() || !field || fieldKey !== code()) return [1, 0];
  const a = angle() * D2R, ca = Math.cos(a), sa = Math.sin(a), bx = (x) * ca - y * sa + 0.25, by = x * sa + y * ca; /* body frame, chord 0..1, pivot at quarter chord */
  const F = field, fx = (bx - F.x0) / (F.x1 - F.x0) * (F.nx - 1), fy = (by - F.y0) / (F.y1 - F.y0) * (F.ny - 1);
  if (fx < 0 || fy < 0 || fx >= F.nx - 1 || fy >= F.ny - 1) return [1, 0];
  const i = fx | 0, j = fy | 0, tx = fx - i, ty = fy - j, k = j * F.nx + i, n = F.nx;
  if (F.inb[k] || F.inb[k + 1] || F.inb[k + n] || F.inb[k + n + 1]) return null;
  const bl = (A) => (A[k] * (1 - tx) + A[k + 1] * tx) * (1 - ty) + (A[k + n] * (1 - tx) + A[k + n + 1] * tx) * ty;
  const ub = Math.cos(a) * bl(F.ux) + Math.sin(a) * bl(F.uy), vb = Math.cos(a) * bl(F.vx) + Math.sin(a) * bl(F.vy);
  let u = ub * ca + vb * sa, v = -ub * sa + vb * ca;
  const sp = sepU();
  if (sp != null && sp < 0.98 && bx > sp) { const yu = V.ordinate(code(), Math.min(1, bx), true)[1], hs = (Math.min(bx, 1) - sp) * 0.55 + Math.max(0, bx - 1) * 0.25, d = (by - yu) / (hs + 1e-6);
    if (d > -0.05 && d < 1) { const w = 1 - Math.max(0, d) ** 2; u = u * (1 - w) + w * 0.12; v = v * (1 - w) + w * 0.35 * Math.sin(7 * t + 11 * bx); } }
  return [u, v];
}
/* panel-method velocity field of the two base flows, on a grid in the body frame (once per airfoil) */
function buildField(cd) {
  const P = V.airfoilGeo(cd).P, F = { x0: -0.9, x1: 2.4, y0: -1.1, y1: 1.1, nx: MOB ? 110 : 150, ny: MOB ? 74 : 100 }, n = F.nx * F.ny;
  F.ux = new Float32Array(n); F.vx = new Float32Array(n); F.uy = new Float32Array(n); F.vy = new Float32Array(n); F.inb = new Uint8Array(n);
  const { N, X: PX, Y: PY, L, C: Cc, S: Ss, qx, gx, qy, gy } = P;
  for (let j = 0; j < F.ny; j++) for (let i = 0; i < F.nx; i++) { const k = j * F.nx + i, x = F.x0 + i / (F.nx - 1) * (F.x1 - F.x0), y = F.y0 + j / (F.ny - 1) * (F.y1 - F.y0);
    if (x > -0.005 && x < 1.005) { const yu = V.ordinate(cd, Math.max(0, Math.min(1, x)), true)[1], yl = V.ordinate(cd, Math.max(0, Math.min(1, x)), false)[1]; if (y < yu + 0.004 && y > yl - 0.004) { F.inb[k] = 1; continue; } }
    let a = 1, b = 0, c = 0, d = 1;
    for (let q = 0; q < N; q++) { const dx = x - PX[q], dy = y - PY[q], xp = dx * Cc[q] + dy * Ss[q], yp = -dx * Ss[q] + dy * Cc[q], xq = xp - L[q];
      const us = 0.0795774715 * Math.log((xp * xp + yp * yp + 1e-20) / (xq * xq + yp * yp + 1e-20)), vs = 0.159154943 * Math.atan2(yp * L[q], xp * xq + yp * yp);
      let U = qx[q] * us - gx * vs, W = qx[q] * vs + gx * us; a += U * Cc[q] - W * Ss[q]; b += U * Ss[q] + W * Cc[q]; U = qy[q] * us - gy * vs; W = qy[q] * vs + gy * us; c += U * Cc[q] - W * Ss[q]; d += U * Ss[q] + W * Cc[q]; }
    F.ux[k] = a; F.vx[k] = b; F.uy[k] = c; F.vy[k] = d; }
  return F;
}
function ensureField() { if (!isAf()) return; const cd = code(); if (fieldKey === cd) return; fieldKey = cd; field = null; setTimeout(() => { field = buildField(cd); }, 30); }

function cpColor(cp) { /* suction blue, pressure red */ const t = Math.max(-1, Math.min(1, cp / 1.5)); if (t < 0) { const k = -t; return `rgb(${Math.round(120 - 80 * k)},${Math.round(190 - 40 * k)},255)`; } const k = t; return `rgb(255,${Math.round(190 - 120 * k)},${Math.round(150 - 110 * k)})`; }
function drawTunnel(t, dt) {
  const W = tv.width, H = tv.height, g = tg, run = S.f >= 3, Vr = run ? V.speed(C, S.f) : 0;
  const bgd = g.createLinearGradient(0, 0, 0, H); bgd.addColorStop(0, '#1F2226'); bgd.addColorStop(1, '#151719'); g.fillStyle = bgd; g.fillRect(0, 0, W, H);
  if (S.exp === 'cal') { const k = W / 1200; g.save(); g.translate(0, (H - 430 * k) / 2); g.scale(k, k); drawCal(g, 1200, 430, t, Vr); g.restore(); return; }
  if (S.exp === 'bl') { drawBL(g, W, H, t, dt, Vr); return; }
  /* walls */
  g.fillStyle = '#30343A'; g.fillRect(0, 0, W, 16); g.fillRect(0, H - 16, W, 16); g.strokeStyle = '#464B53'; g.beginPath(); g.moveTo(0, 16.5); g.lineTo(W, 16.5); g.moveTo(0, H - 16.5); g.lineTo(W, H - 16.5); g.stroke();
  if (S.exp !== 'bal') { g.fillStyle = '#5E7C99'; g.font = FONT(13); g.textAlign = 'left'; g.fillText('Model enlarged; walls not to scale', 14, H - 28); }
  const wk = S.exp === 'wake', sc = W * (wk ? (isAf() ? (MOB ? 0.3 : 0.24) : (MOB ? 0.14 : 0.1)) : isAf() || S.exp === 'bal' ? (MOB ? 0.5 : 0.39) : (MOB ? 0.27 : 0.19)), ox = wk ? W * 0.27 : isAf() || S.exp === 'bal' ? W * 0.43 : W * 0.42, oy = H / 2;
  VB.x0 = -ox / sc - 0.1; VB.x1 = (W - ox) / sc + 0.1; VB.y = (H / 2) / sc;
  const P = (x, y) => [ox + x * sc, oy - y * sc];
  /* particles */
  if (run) { const spd = Vr / 30 * 1.1; for (const p of parts) { const v = vel(p.x, p.y, t); if (!v) { Object.assign(p, newP()); continue; } p.t += dt; p.x += v[0] * dt * spd * 0.9; p.y += v[1] * dt * spd * 0.9; p.h.push(p.x, p.y); if (p.h.length > TRAIL) p.h.splice(0, 2); if (p.x > VB.x1 || Math.abs(p.y) > VB.y + 0.1) Object.assign(p, newP()); } }
  g.lineCap = 'round';
  g.lineWidth = 1.4;
  for (const p of parts) { const n = p.h.length; if (n < 6) continue; const half = (n >> 2) << 1;
    for (let k = 0; k < 2; k++) { g.beginPath(); for (let i = k ? half : 0; i <= (k ? n - 2 : half); i += 2) { const q = P(p.h[i], p.h[i + 1]); i === (k ? half : 0) ? g.moveTo(q[0], q[1]) : g.lineTo(q[0], q[1]); }
      g.strokeStyle = run ? (k ? 'rgba(170,215,255,.55)' : 'rgba(150,205,255,.2)') : 'rgba(150,205,255,.08)'; g.stroke(); } }
  /* model */
  g.save();
  if (isCyl()) { const [cx, cy] = P(0, 0), r = 0.5 * sc; const grd = g.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.1, cx, cy, r); grd.addColorStop(0, '#C9D6E2'); grd.addColorStop(1, '#5C7189'); g.fillStyle = grd; g.beginPath(); g.arc(cx, cy, r, 0, 2 * Math.PI); g.fill();
    if (S.exp === 'cyl' && S.rough) { g.strokeStyle = 'rgba(40,50,60,.55)'; g.lineWidth = 1; for (let i = 0; i < 160; i++) { const a = i * 2.39996, rr = r * (0.985); g.beginPath(); g.arc(cx + rr * Math.cos(a), cy + rr * Math.sin(a), 1.1, 0, 7); g.stroke(); } }
    if (X && X.taps) X.taps.forEach(tp => { const a = Math.PI - tp.th * D2R, x = cx + r * Math.cos(a), y = cy - r * Math.sin(a); g.fillStyle = cpColor(tp.cpTun); g.beginPath(); g.arc(x, y, 5.5, 0, 7); g.fill(); g.strokeStyle = '#1F2226'; g.lineWidth = 1.2; g.stroke();
      if (tp.n % 3 === 1) { g.fillStyle = '#9FB6CC'; g.font = FONT(12); g.textAlign = 'center'; g.fillText(tp.n, cx + (r + 18) * Math.cos(a), cy - (r + 18) * Math.sin(a) + 4); } });
  } else if (isAf()) { const cd = code(), a = angle() * D2R, ca = Math.cos(a), sa = Math.sin(a), TB = (bx, by) => { const x = (bx - 0.25) * ca + by * sa, y = -(bx - 0.25) * sa + by * ca; return P(x, y); };
    g.beginPath(); for (let i = 0; i <= 80; i++) { const x = (1 - Math.cos(Math.PI * i / 80)) / 2, q = TB(...V.ordinate(cd, x, true)); i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); } for (let i = 80; i >= 0; i--) { const x = (1 - Math.cos(Math.PI * i / 80)) / 2, q = TB(...V.ordinate(cd, x, false)); g.lineTo(q[0], q[1]); }
    const q0 = TB(0, 0), q1 = TB(1, 0), grd = g.createLinearGradient(q0[0], q0[1] - 30, q0[0], q0[1] + 30); grd.addColorStop(0, '#D2DDE7'); grd.addColorStop(1, '#617891'); g.fillStyle = grd; g.fill();
    /* turntable */
    const [px, py] = TB(0.25, 0); g.strokeStyle = 'rgba(159,182,204,.35)'; g.setLineDash([3, 5]); g.beginPath(); g.arc(px, py, 0.62 * sc, 0, 2 * Math.PI); g.stroke(); g.setLineDash([]);
    if (X && X.taps) X.taps.forEach(tp => { const q = tp.x === 0 ? q0 : TB(...tp.xy); g.fillStyle = cpColor(tp.cpTun); g.beginPath(); g.arc(q[0], q[1], 4.6, 0, 7); g.fill(); g.strokeStyle = '#1F2226'; g.lineWidth = 1; g.stroke(); });
    g.fillStyle = '#9FB6CC'; g.font = FONT(13); g.textAlign = 'left'; g.fillText(`α = ${num(angle(), 0)}°`, px + 0.66 * sc * 0.72, py - 0.66 * sc * 0.72);
    const spu = sepU(); if (spu != null && spu < 0.95) { const q = TB(...V.ordinate(cd, spu, true)); g.strokeStyle = '#F5C46A'; g.lineWidth = 2; g.beginPath(); g.moveTo(q[0], q[1] - 4); g.lineTo(q[0], q[1] - 22); g.stroke(); g.fillStyle = '#F5C46A'; g.textAlign = 'center'; g.fillText('separation', q[0], q[1] - 30); } }
  g.restore();
  if (S.exp === 'bal') drawBalance(g, W, H, P, sc);
  if (S.exp === 'wake' && X) drawRake(g, P, sc);
  /* pitot-static probe upstream */
  const pp = [W * 0.09 + 40, 16 + (H - 32) * 0.2]; g.strokeStyle = '#B9C7D6'; g.lineWidth = 3; g.beginPath(); g.moveTo(pp[0], 16); g.lineTo(pp[0], pp[1]); g.lineTo(pp[0] - 40, pp[1]); g.stroke(); g.fillStyle = '#9FB6CC'; g.font = FONT(12); g.textAlign = 'left'; g.fillText('pitot-static', pp[0] + 6, pp[1] + 16);
  /* flow label */
  g.fillStyle = '#7F9BB6'; g.font = FONT(13); g.textAlign = 'right'; g.fillText(run ? 'Flow →' : 'Fan stopped', W - 16, 36);
  /* Cp key */
  if (!X || !X.taps) return;
  const kw = MOB ? 170 : 120, kx = W - kw - 48, ky = H - (MOB ? 56 : 46); for (let i = 0; i < kw; i++) { g.fillStyle = cpColor(-1.5 + 3 * i / (kw - 1)); g.fillRect(kx + i, ky, 1.2, MOB ? 12 : 8); } g.fillStyle = '#7F9BB6'; g.font = FONT(11.5); g.textAlign = 'left'; g.fillText('suction', kx, ky - 8); g.textAlign = 'right'; g.fillText('pressure', kx + kw, ky - 8);
}

function drawBalance(g, W, H, P, sc) {
  const [sx, sy] = P(0, 0); g.strokeStyle = '#8FA7BF'; g.lineWidth = MOB ? 6 : 5; g.beginPath(); g.moveTo(sx, H - 16); g.lineTo(sx, S.bal.tare ? H * 0.55 : sy + 4); g.stroke();
  g.fillStyle = '#40454D'; g.fillRect(sx - 34, H - 16, 68, 16);
  const on = X ? X.on : [0, 0, 0], lab = [['Lift', 'N', 2], ['Drag', 'N', 2], ['Moment', 'N·m', 3]], bw = MOB ? 200 : 150, bh = MOB ? 44 : 34, x0 = 14, y0 = H - 16 - 3 * (bh + 8) - 34;
  lab.forEach((l, i) => { const y = y0 + i * (bh + 8); g.fillStyle = '#031109'; g.strokeStyle = '#14422A'; g.lineWidth = 1; g.fillRect(x0, y, bw, bh); g.strokeRect(x0, y, bw, bh);
    g.fillStyle = '#6E89A3'; g.font = FONT(11); g.textAlign = 'left'; g.fillText(l[0], x0 + 8, y + bh / 2 + 4);
    g.fillStyle = '#8CF5B8'; g.font = (MOB ? 24 : 18) + 'px Consolas, Menlo, monospace'; g.textAlign = 'right'; g.fillText(X ? (on[i] < 0 ? '−' : ' ') + Math.abs(on[i]).toFixed(l[2]) : '--', x0 + bw - (MOB ? 42 : 34), y + bh / 2 + 6);
    g.fillStyle = '#6E89A3'; g.font = FONT(11); g.fillText(l[1], x0 + bw - 6, y + bh / 2 + 4); });
  g.fillStyle = '#7F9BB6'; g.font = FONT(12); g.textAlign = 'left'; g.fillText(S.bal.tare ? 'Strut alone (tare run)' : 'Three-component balance', x0, y0 - 10);
}
function drawRake(g, P, sc) {
  const L = X.Lb, cyl = X.body === 'cyl', xr = cyl ? X.xd : 0.75 + X.xd;   /* model units from the pivot (af) or centre (cyl) */
  const x = cyl ? X.xd : (1 - 0.25) * Math.cos(angle() * D2R) + X.xd, ys = X.probes.map(p => p.y / 1000 / L);
  const top = P(x, ys[ys.length - 1]), bot = P(x, ys[0]); g.strokeStyle = '#B9C7D6'; g.lineWidth = 3; g.beginPath(); g.moveTo(top[0] + 8, top[1] - 6); g.lineTo(bot[0] + 8, bot[1] + 6); g.stroke();
  g.beginPath(); g.moveTo(top[0] + 8, top[1] - 6); g.lineTo(top[0] + 8, 16); g.stroke();
  X.probes.forEach(p => { const q = P(x, p.y / 1000 / L), d = 1 - p.u; g.strokeStyle = d > 0.03 ? `rgb(255,${Math.round(200 - 400 * Math.min(0.4, d))},120)` : '#9FB6CC'; g.lineWidth = 2; g.beginPath(); g.moveTo(q[0] - 10, q[1]); g.lineTo(q[0] + 8, q[1]); g.stroke(); });
  g.fillStyle = '#F5C46A'; g.font = FONT(12.5); g.textAlign = 'left'; g.fillText(`rake, ${X.xd} ${cyl ? 'd' : 'c'} behind`, top[0] + 16, top[1] + 4);
}
/* flat plate: the whole plate to scale on the left, the boundary layer at the probe station magnified on the right */
let blp = [];
function drawBL(g, W, H, t, dt, Vr) {
  const run = Vr > 0, st = X ? X.st : null, Lw = W * 0.4, x0 = 24, sx = (Lw - x0) / 760, ym = H / 2;
  g.fillStyle = '#30343A'; g.fillRect(0, 0, Lw + 10, 16); g.fillRect(0, H - 16, Lw + 10, 16);
  g.strokeStyle = '#C9D6E2'; g.lineWidth = 3; g.beginPath(); g.moveTo(x0, ym); g.lineTo(x0 + 700 * sx, ym); g.stroke();
  g.fillStyle = '#C9D6E2'; g.beginPath(); g.moveTo(x0 - 6, ym); g.lineTo(x0 + 10, ym - 2); g.lineTo(x0 + 10, ym + 2); g.fill();
  if (S.bl.trip) { g.fillStyle = '#F5C46A'; g.beginPath(); g.arc(x0 + 20 * sx, ym - 3, 3, 0, 7); g.fill(); }
  const px = x0 + S.bl.x * sx; g.strokeStyle = '#F5C46A'; g.lineWidth = 2; g.beginPath(); g.moveTo(px, 16); g.lineTo(px, ym - 10); g.stroke(); g.fillStyle = '#F5C46A'; g.font = FONT(12); g.textAlign = 'center'; g.fillText(`x = ${S.bl.x} mm`, px, ym + 26);
  g.fillStyle = '#7F9BB6'; g.font = FONT(12); g.textAlign = 'left'; g.fillText('Plate 700 mm, to scale', x0, H - 28);
  /* magnified layer */
  const bx = Lw + 40, bw = W - bx - 24, by0 = H - 50, by1 = 34, d99 = st ? st.d99 * 1000 : 3, ymax = Math.max(4, Math.min(32, d99 * 1.8)), Y = y => by0 - y / ymax * (by0 - by1), Ux = u => bx + 40 + u * (bw - 80);
  g.fillStyle = '#1C1E21'; g.fillRect(bx, by1 - 14, bw, by0 - by1 + 30); g.fillStyle = '#9AA9B8'; g.fillRect(bx, by0, bw, 8);
  g.strokeStyle = 'rgba(220,232,243,.18)'; g.lineWidth = 1; g.font = FONT(11.5); g.fillStyle = '#8FA7BF'; g.textAlign = 'right';
  const stp = ymax > 20 ? 5 : ymax > 8 ? 2 : 1; for (let y = 0; y <= ymax; y += stp) { g.beginPath(); g.moveTo(bx + 34, Y(y)); g.lineTo(bx + bw - 10, Y(y)); g.stroke(); g.fillText(y + ' mm', bx + 30, Y(y) + 4); }
  if (st) { g.strokeStyle = 'rgba(125,227,195,.85)'; g.lineWidth = 2; g.beginPath(); for (let i = 0; i <= 80; i++) { const y = i / 80 * ymax, q = [Ux(st.u(y / 1000)), Y(y)]; i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); } g.stroke();
    g.strokeStyle = 'rgba(125,227,195,.45)'; g.lineWidth = 1.2; for (let i = 1; i <= 12; i++) { const y = i / 12 * ymax * 0.95, u = st.u(y / 1000), a = Ux(u), b = Y(y); g.beginPath(); g.moveTo(Ux(0), b); g.lineTo(a, b); g.lineTo(a - 6, b - 3); g.moveTo(a, b); g.lineTo(a - 6, b + 3); g.stroke(); }
    /* particles moving at the local speed */
    if (blp.length < 60) for (let i = blp.length; i < 60; i++) blp.push({ x: Math.random(), y: Math.random() * ymax });
    for (const p of blp) { if (run) p.x += st.u(p.y / 1000) * dt * 0.6 * Vr / 30; if (p.x > 1 || p.y > ymax) { p.x = 0; p.y = Math.random() * ymax; } const qx = bx + 40 + p.x * (bw - 80), qy = Y(p.y); g.fillStyle = 'rgba(170,215,255,.6)'; g.fillRect(qx, qy, 2, 2); } }
  const py = Y(Math.min(ymax, S.bl.y)); g.fillStyle = '#E2E8EE'; g.fillRect(Ux(0.02) - 2, py - 3, 46, 6); g.fillRect(Ux(0.02) + 40, py - 28, 5, 28);
  g.fillStyle = '#F5C46A'; g.font = FONT(12.5); g.textAlign = 'left'; g.fillText(`probe at y = ${num(S.bl.y, 2)} mm`, Ux(0.02) + 54, py - 10);
  g.fillStyle = '#7F9BB6'; g.font = FONT(12); g.textAlign = 'right'; g.fillText(`Boundary layer at x = ${S.bl.x} mm, magnified`, bx + bw - 10, by1 - 2); g.fillText(run ? 'Flow →' : 'Fan stopped', W - 16, 36);
}
function drawCal(g, W, H, t, Vr) {
  /* settling chamber, contraction, test section, start of the diffuser: lengths compressed, heights to scale */
  const yT = 150, yB = 280, h = yB - yT, x1 = 230, x2 = 420, x3 = 1010, ySC = 22, ySCb = H - 22;
  const top = x => x < x1 ? ySC : x < x2 ? ySC + (yT - ySC) * (1 - Math.cos(Math.PI * (x - x1) / (x2 - x1))) / 2 : x < x3 ? yT : yT - (x - x3) * 0.06;
  const bot = x => H - top(x) + (yB - (H - yT));
  g.fillStyle = '#30343A'; g.beginPath(); g.moveTo(0, 0); for (let x = 0; x <= W; x += 10) g.lineTo(x, top(x)); g.lineTo(W, 0); g.fill();
  g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W; x += 10) g.lineTo(x, bot(x)); g.lineTo(W, H); g.fill();
  g.strokeStyle = '#464B53'; g.lineWidth = 1.2; g.beginPath(); for (let x = 0; x <= W; x += 10) x ? g.lineTo(x, top(x)) : g.moveTo(x, top(x)); g.stroke(); g.beginPath(); for (let x = 0; x <= W; x += 10) x ? g.lineTo(x, bot(x)) : g.moveTo(x, bot(x)); g.stroke();
  /* screens */
  g.strokeStyle = 'rgba(159,182,204,.35)'; g.setLineDash([2, 4]); [70, 120, 170].forEach(x => { g.beginPath(); g.moveTo(x, top(x)); g.lineTo(x, bot(x)); g.stroke(); }); g.setLineDash([]);
  /* particles: speed from continuity through the contraction, wall layers in the test section */
  const run = Vr > 0; if (!drawCal.p) { drawCal.p = []; for (let i = 0; i < NP; i++) drawCal.p.push({ x: Math.random() * W, f: Math.random(), h: [] }); }
  for (const p of drawCal.p) { const a = bot(p.x) - top(p.x), u = (h / a) * (run ? Vr / 30 : 0); let uf = u; if (p.x > x2 && p.x < x3 + 60) { const w = Math.min(p.f, 1 - p.f) * h / (h / 600 * 1000 * C.dbl); uf *= w >= 1 ? 1 : Math.pow(Math.max(w, 0.02), 1 / 7); }
    p.x += uf * 60 * 0.016 * 3; const y = top(p.x) + p.f * (bot(p.x) - top(p.x)); p.h.push(p.x, y); if (p.h.length > TRAIL) p.h.splice(0, 2); if (p.x > W) { p.x = 0; p.f = Math.random(); p.h = []; } }
  g.lineWidth = 1.4; for (const p of drawCal.p) { const n = p.h.length; if (n < 6) continue; const half = (n >> 2) << 1;
    for (let k = 0; k < 2; k++) { g.beginPath(); for (let i = k ? half : 0; i <= (k ? n - 2 : half); i += 2) i === (k ? half : 0) ? g.moveTo(p.h[i], p.h[i + 1]) : g.lineTo(p.h[i], p.h[i + 1]); g.strokeStyle = run ? (k ? 'rgba(170,215,255,.5)' : 'rgba(150,205,255,.18)') : 'rgba(150,205,255,.07)'; g.stroke(); } }
  /* probe and traverse */
  const px = 760, py = yB - S.y / 600 * h; g.strokeStyle = '#B9C7D6'; g.lineWidth = 3; g.beginPath(); g.moveTo(px, yT - 40); g.lineTo(px, py); g.lineTo(px - 60, py); g.stroke(); g.fillStyle = '#B9C7D6'; g.beginPath(); g.arc(px - 60, py, 3.5, 0, 7); g.fill();
  g.fillStyle = '#F5C46A'; g.font = '13px Archivo, system-ui, sans-serif'; g.textAlign = 'left'; g.fillText(`probe at ${S.y} mm`, px + 10, py + 4);
  /* taps */
  const tap = (x, y, lab) => { g.fillStyle = '#F5C46A'; g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill(); g.fillStyle = '#9FB6CC'; g.font = '12.5px Archivo, system-ui, sans-serif'; g.textAlign = 'center'; g.fillText(lab, x, y - 12); };
  tap(150, top(150) + 2, 'settling chamber (28)'); tap(560, yT + 2, 'wall static (27)');
  g.fillStyle = '#7F9BB6'; g.font = '13px Archivo, system-ui, sans-serif'; g.textAlign = 'left'; g.fillText('Contraction 9 : 1', x1 + 10, H / 2 + 60); g.textAlign = 'right'; g.fillText('Test section 600 × 600 mm', x3 - 10, yB + 26); g.fillText(Vr > 0 ? 'Flow →' : 'Fan stopped', W - 16, 36);
}

/* ---------------- the manometer ---------------- */
let hover = -1;
function drawMan(t) {
  const W = mv.width, H = mv.height, g = mg, L = 64, R = W - 52, top = 30, bot = H - 64, sy = (bot - top) / T.scale, n = 32, dx = (R - L) / n;
  g.fillStyle = '#1B1D20'; g.fillRect(0, 0, W, H);
  const pl = g.createLinearGradient(0, 0, W, 0); pl.addColorStop(0, '#2D3036'); pl.addColorStop(0.5, '#383C43'); pl.addColorStop(1, '#2D3036'); g.fillStyle = pl; g.fillRect(L - 14, top - 16, R - L + 28, bot - top + 40);
  /* scale */
  g.font = '11.5px Archivo, system-ui, sans-serif'; g.fillStyle = '#8FA7BF'; g.textAlign = 'right';
  for (let m = 0; m <= T.scale; m += 5) { const y = bot - m * sy, mj = m % 50 === 0, md = m % 10 === 0; g.strokeStyle = mj ? 'rgba(220,232,243,.55)' : 'rgba(220,232,243,.22)'; g.lineWidth = 1; g.beginPath(); g.moveTo(L - (mj ? 14 : md ? 9 : 5), y); g.lineTo(L - 2, y); g.moveTo(R + 2, y); g.lineTo(R + (mj ? 14 : md ? 9 : 5), y); g.stroke();
    if (mj) { g.fillText(m, L - 18, y); g.textAlign = 'left'; g.fillText(m, R + 18, y); g.textAlign = 'right'; g.strokeStyle = 'rgba(220,232,243,.06)'; g.beginPath(); g.moveTo(L, y); g.lineTo(R, y); g.stroke(); } }
  /* tubes */
  for (let i = 0; i < n; i++) {
    const x = L + dx * (i + 0.5), ph = (i * 2.3) % 6.28, fz = Math.sin(t * 7.1 + ph) * 0.55 + Math.sin(t * 13.7 + ph * 2) * 0.3 + Math.sin(t * 3.3 + ph * 3) * 0.4, lvl = disp[i] + (S.f >= 3 ? amp[i] * fz * 0.6 : 0), y = bot - Math.max(0, Math.min(T.scale + 8, lvl)) * sy;
    g.fillStyle = 'rgba(210,230,250,.06)'; g.fillRect(x - 5, top - 8, 10, bot - top + 18);
    const lg = g.createLinearGradient(x - 4, 0, x + 4, 0); lg.addColorStop(0, '#9C1D33'); lg.addColorStop(0.45, '#E2475F'); lg.addColorStop(1, '#8F1A2E'); g.fillStyle = lg; g.fillRect(x - 3.6, y, 7.2, bot + 10 - y);
    g.fillStyle = 'rgba(255,220,226,.8)'; g.beginPath(); g.ellipse(x, y + 1, 3.6, 1.6, 0, 0, 7); g.fill();
    g.strokeStyle = i === hover ? '#F5C46A' : 'rgba(220,232,243,.28)'; g.lineWidth = i === hover ? 1.6 : 1; g.strokeRect(x - 5, top - 8, 10, bot - top + 18);
    g.fillStyle = conn[i] ? (i >= 24 ? '#F5C46A' : '#C9D8E6') : '#4E6277'; g.font = '11px Archivo, system-ui, sans-serif'; g.textAlign = 'center'; g.fillText(i + 1, x, bot + 24);
    if (i >= 24 && conn[i]) { g.fillStyle = '#F5C46A'; g.fillText(conn[i], x, bot + 39); } }
  /* reservoir */
  g.fillStyle = '#40454D'; g.fillRect(L - 8, bot + 8, R - L + 16, 6);
  g.fillStyle = '#8FA7BF'; g.font = '12.5px Archivo, system-ui, sans-serif'; g.textAlign = 'left'; g.fillText(`Inclined at ${S.beta}° · scale in mm along the tube · water`, L - 10, H - 12);
  g.textAlign = 'right'; const ok = settled(); g.fillStyle = S.f < 3 ? '#8FA7BF' : ok ? '#7DE3C3' : '#F5C46A'; g.fillText(S.f < 3 ? 'Fan stopped: columns at their zero' : ok ? 'Columns steady: ready to read' : 'Columns settling…', R + 40, H - 12);
  if (hover >= 0) { const i = hover, x = L + dx * (i + 0.5), txt = `Tube ${i + 1}${conn[i] ? ' · ' + (i < 24 && (S.exp === 'cyl' || S.exp === 'af0' || S.exp === 'af4') ? (S.exp === 'cyl' ? 'θ = ' + conn[i] : conn[i] === 'LE' ? 'leading edge' : (conn[i][0] === 'U' ? 'upper ' : 'lower ') + conn[i].slice(1)) : S.exp === 'wake' && i < 24 ? 'y = ' + conn[i] : conn[i]) : ' · open'} · ${num(disp[i], 0)} mm`;
    g.font = '13px Archivo, system-ui, sans-serif'; const w = g.measureText(txt).width + 18, bx = Math.min(W - w - 8, Math.max(8, x - w / 2)); g.fillStyle = 'rgba(18,19,21,.92)'; g.fillRect(bx, top - 2, w, 26); g.fillStyle = '#DCE8F3'; g.textAlign = 'left'; g.fillText(txt, bx + 9, top + 12); }
}
const pick = ev => { const r = mv.getBoundingClientRect(), x = (ev.clientX - r.left) / r.width * mv.width, L = 64, R = mv.width - 52, i = Math.floor((x - L) / ((R - L) / 32)); return i >= 0 && i < 32 ? i : -1; };
mv.addEventListener('pointermove', e => { hover = pick(e); }); mv.addEventListener('pointerleave', () => { hover = -1; }); mv.addEventListener('pointerdown', e => { hover = pick(e); });

/* ---------------- loop ---------------- */
let last = performance.now(), vis = true;
new IntersectionObserver(es => { vis = es[0].isIntersecting; }).observe($('tun').parentNode);
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  const k = 1 - Math.exp(-dt / 0.45); for (let i = 0; i < 32; i++) disp[i] += (target[i] - disp[i]) * k;
  if (vis) { drawTunnel(now / 1000, RM ? 0 : dt); drawMan(RM ? 0 : now / 1000); }
  const ok = settled(); $('take').disabled = !X || offScale.length > 0 || !ok; $('st').textContent = !X ? '' : offScale.length ? 'Off the scale' : ok ? 'Steady' : 'Settling…'; $('st').className = 'st' + (ok ? '' : ' on');
  if (fl && now - fl > 4000) { fl = 0; hint(); }
  requestAnimationFrame(frame);
}
function hint() { $('hint').textContent = (MOB ? 'Swipe the manometer sideways to see every tube, and tap a tube to read it. ' : 'Point at a tube to read it. ') + (S.exp === 'cal' ? 'Tubes 25 to 28 are connected; the rest are open to the room.' : 'The taps on the model are coloured by pressure: blue for suction, red for pressure.'); }

/* ---------------- experiment sheet ---------------- */
function sheet() {
  const E = EX[S.exp], th = E.theory.map(x => typeof x === 'string' ? `<p>${x}</p>` : `<p class="eq">${x.f}</p>${x.note ? `<p style="font-size:13px">${x.note}</p>` : ''}`).join('');
  $('sheet').innerHTML = `<h2>Experiment ${E.no}: ${E.title}</h2><div class="g"><div><h3>Aim</h3><p>${SUB(E.aim)}</p><h3 style="margin-top:14px">Apparatus</h3><ul>${E.apparatus.map(a => `<li>${SUB(a)}</li>`).join('')}</ul></div><div><h3>Procedure</h3><ol>${E.procedure.map(a => `<li>${SUB(a)}</li>`).join('')}</ol></div><div style="grid-column:1/-1"><h3>Theory</h3>${th}</div></div>`;
  $('viva').innerHTML = VIVA[S.exp].map(q => `<details><summary>${SUB(q[0])}</summary><p>${SUB(q[1])}</p></details>`).join('');
}
/* comparison with published data (computed live from the same models the lab uses) */
function cmp() {
  const R = V.REF, rows = [];
  R.sadeh.re.forEach((Re, i) => { if (i % 2) return; rows.push([`Smooth cylinder C_d, Re = ${sig(Re / 1e5, 2)} × 10⁵`, num(R.sadeh.cdc[i], 2), num(V.cdRing(TH, TH.map(t => V.cylFree(t, Re))), 3), 'Sadeh & Saharon, NASA CR-3622, blockage corrected']); });
  const rmsS = (S2, data) => { let s = 0, n = 0; for (const [x, cp] of data) { if (x < 0.02 || x > 0.99) continue; s += (V.interpS(S2, x) - cp) ** 2; n++; } return Math.sqrt(s / n); };
  [0, 10, 15].forEach(a => { const M = V.sectionCp('0012', a, 2.88e6); rows.push([`NACA 0012 upper-surface C_p at α = ${a}°`, `${R.greg['a' + a].length} points`, `r.m.s. difference ${num(rmsS(M.up, R.greg['a' + a]), 3)}`, 'Gregory & O’Reilly, NASA R&M 3726']); });
  { const M = V.sectionCp('4412', R.cw.a, R.cw.Re); rows.push(['NACA 4412 C_p at α = 13.87°, trailing-edge separation', 'separation near x/c 0.85', `r.m.s. ${num(rmsS(M.up, R.cw.up), 3)} upper, ${num(rmsS(M.lo, R.cw.lo), 3)} lower; separation at ${num(M.V.sepU, 2)}`, 'Coles & Wadcock (NASA TMR data)']); }
  [4.04, 8.3, 12.12].forEach(a => { const d = R.ladson.d.find(r => r[0] === a), v = V.visc('0012', a, 6e6, 1); rows.push([`NACA 0012 at α = ${a}°: C_l / C_d`, `${num(d[1], 3)} / ${num(d[2], 4)}`, `${num(v.cl, 3)} / ${num(v.cd, 4)}`, 'Ladson, NASA TM 4074, Re = 6 × 10⁶, tripped']); });
  $('cmp').innerHTML = `<tr><th>Check</th><th>Published</th><th>This lab</th><th>Source</th></tr>` + rows.map(r => `<tr><td>${SUB(r[0])}</td><td class="n">${r[1]}</td><td class="n">${r[2]}</td><td class="src">${r[3]}</td></tr>`).join('');
}

/* ---------------- lab record ---------------- */
window.LabRecordData = function () { const D = record(); if (!D) return null;
  const P = v => Array.isArray(v) ? v.map(P) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, k === 'src' ? x : P(x)])) : PLAIN(v);
  return P(D); };
function record() {
  const e = S.exp, E = EX[e], sel = selRun(); if (!sel) return null;
  const R = sel.R, Q = solve(e, R), fig = (id, cap) => { const cv = $(id); return { src: cv.toDataURL('image/png'), fmt: 'PNG', w: cv.width, h: cv.height, caption: cap, maxW: 150 }; };
  const room = `Room ${num(C.Tc, 1)} °C, barometer ${num(C.phPa, 1)} hPa: ρ_air = ${num(C.air.rho, 4)} kg/m³, μ = ${num(C.air.mu * 1e5, 3)} × 10⁻⁵ Pa·s; water ρ_w = ${num(C.rhoW, 1)} kg/m³.`;
  const base = { page: 'wind-tunnel.html', file: `Lab record - Aerodynamics Experiment ${E.no}`, short: E.short, title: `Experiment ${E.no}: ${E.title}`, aim: E.aim, apparatus: E.apparatus, theory: E.theory, procedure: E.procedure, viva: VIVA[e],
    figures: [{ src: tv.toDataURL('image/jpeg', 0.85), fmt: 'JPEG', w: tv.width, h: tv.height, caption: 'The test section during the run', maxW: 160 }, fig('g1', $('g1h').textContent), fig('g2', $('g2h').textContent)] };
  const sb = Math.sin(R.mano.beta * D2R);
  if (['bal', 'wake', 'bl'].includes(e)) return record2(e, sel, R, base, room);
  if (e === 'cal') { const rows = S.runs.cal.map(s => { const r = runOf('cal', s), q = V.solveCal(C, r); return [num(s.f, 1), s.y, r.ref.p0.l, r.ref.ps.l, r.ref.wall.l, r.ref.sc.l, q.dq, num(q.q, 1), num(q.V, 2), num(q.k, 3)]; });
    const P = S.runs.cal.filter(s => Math.abs(s.y - 300) <= 20).map(s => [s.f, V.solveCal(C, runOf('cal', s)).V]), fit = linfit(P);
    return Object.assign(base, { observations: [{ caption: `Zero readings (fan off): tube 25 = ${R.ref.p0.zero}, 26 = ${R.ref.ps.zero}, 27 = ${R.ref.wall.zero}, 28 = ${R.ref.sc.zero} mm. Manometer at ${R.mano.beta}°.`, head: ['f (Hz)', 'y (mm)', 'l₂₅', 'l₂₆', 'l₂₇', 'l₂₈', 'Δl_q', 'q (Pa)', 'V (m/s)', 'k'], rows }],
      calc: [room, `For the run at ${num(sel.s.f, 1)} Hz, ${sel.s.y} mm: Δl_q = (${R.ref.ps.l} − ${R.ref.ps.zero}) − (${R.ref.p0.l} − ${R.ref.p0.zero}) = ${Q.dq} mm.`, `q = ρ_w g Δl_q sin β = ${num(C.rhoW, 1)} × 9.80665 × ${num(Q.dq / 1000, 3)} × ${num(sb, 4)} = ${num(Q.q, 2)} Pa.`, `V = √(2q/ρ) = √(2 × ${num(Q.q, 2)} / ${num(C.air.rho, 4)}) = ${num(Q.V, 3)} m/s.`, `p_sc − p_wall = ${num(Q.dpc, 2)} Pa, so k = ${num(Q.q, 2)} / ${num(Q.dpc, 2)} = ${num(Q.k, 4)}.`],
      result: [fit ? `Calibration line: V = ${num(fit.m, 4)} f ${fit.b < 0 ? '−' : '+'} ${num(Math.abs(fit.b), 3)} m/s (f in Hz).` : 'Take readings at several fan frequencies for the calibration line.', `Calibration constant k = ${num(Q.k, 3)} against the ideal 1.0125 for a 9 : 1 contraction.`],
      conclusion: ['The tunnel speed rises almost linearly with fan frequency; the slight bend at the top comes from fan and duct losses.', 'The core of the test section is uniform within about 1%; the wall boundary layers occupy a few centimetres at the floor and roof.'],
      errors: ['Manometer read to 1 mm along the tube; at low speeds this is a large fraction of the reading.', 'Columns flicker with the turbulence in the flow; read the mean level.', 'Air density taken from room conditions; the air in the test section is slightly colder because it has expanded.'] });
  }
  if (e === 'cyl') { const rows = R.taps.map((t, i) => [t.n, t.th, t.zero, t.l, t.l - t.zero, num(Q.cp[i], 3), num(Q.cpc[i], 3), num(1 - 4 * Math.sin(t.th * D2R) ** 2, 3)]);
    const cdp = interpCd(Q.Re);
    return Object.assign(base, { observations: [{ caption: `Pitot total (25): zero ${R.ref.p0.zero}, reading ${R.ref.p0.l} mm; pitot static (26): zero ${R.ref.ps.zero}, reading ${R.ref.ps.l} mm. Fan ${num(sel.s.f, 1)} Hz, manometer ${R.mano.beta}°, ${sel.s.rough ? 'rough' : 'smooth'} cylinder.`, head: ['Tube', 'θ (°)', 'l₀', 'l', 'Δl', 'C_p', 'C_p corr.', 'Potential'], rows }],
      calc: [room, `Δl∞ = ${R.ref.ps.l - R.ref.ps.zero} mm, Δl₀ = ${R.ref.p0.l - R.ref.p0.zero} mm, so q = ρ_w g (Δl∞ − Δl₀) sin β = ${num(Q.q, 2)} Pa and V = ${num(Q.V, 3)} m/s.`, `Re = ρVd/μ = ${num(C.air.rho, 4)} × ${num(Q.V, 3)} × 0.075 / ${num(C.air.mu, 8)} = ${sig(Q.Re, 4)}.`, `C_p at each tap = (Δl∞ − Δlᵢ)/(Δl∞ − Δl₀).`, `C_d,u = ½ Σ C_p cos θ Δθ (Δθ = 15°) = ${num(Q.cd, 4)}.`, `ε = (π²/12)(0.075/0.6)² + (0.075/2.4) × ${num(Q.cd, 4)} = ${num(Q.eps, 4)}; C_d = C_d,u/(1 + ε)² = ${num(Q.cdc, 4)}.`],
      result: [`Pressure drag coefficient ${num(Q.cdc, 3)} (corrected for blockage) at Re = ${sig(Q.Re / 1e5, 3)} × 10⁵.`, sel.s.rough ? 'Rough cylinder: separation moves back and the drag falls.' : `Sadeh and Saharon’s blockage-corrected measurement at this Reynolds number: ${num(cdp, 3)} (difference ${num((Q.cdc / cdp - 1) * 100, 1)}%).`],
      conclusion: ['The front of the cylinder follows potential flow up to about 60°; the measured minimum pressure is near 70°, far less negative than the potential-flow −3.', 'The boundary layer separates near 80° and the wake stays at almost constant pressure, which gives the pressure drag.', 'Blockage raises the measured Cd by several per cent in a 600 mm tunnel.'],
      errors: ['Readings to 1 mm; unsteady wake taps flicker most.', 'Tap 1 alignment with the flow; a small misalignment shows up as a non-zero Cl.', 'Skin-friction drag is not included in the pressure integral (it is under 2% of the total here).'] });
  }
  const cam = e === 'af4', sig2 = R.W.sigma, eps = R.eps, clc = Q.cl * (1 - sig2 - 2 * eps), ac = sel.s.a + sig2 / (2 * Math.PI) / D2R * (Q.cl + 4 * R.S.cm), A = V.airfoilGeo(E.code);
  const rows = R.taps.map((t, i) => [t.n, t.x === 0 ? 'LE' : (t.upper ? 'U ' : 'L ') + t.x, t.zero, t.l, t.l - t.zero, num(Q.cp[i], 3)]);
  const runsT = S.runs[e].map(r => { const RR = runOf(e, r), q = V.solveAf(C, RR), c2 = q.cl * (1 - RR.W.sigma - 2 * RR.eps), a2 = r.a + RR.W.sigma / (2 * Math.PI) / D2R * (q.cl + 4 * RR.S.cm); return [num(r.a, 0), num(r.f, 1), num(q.cn, 3), num(q.cl, 3), num(a2, 2), num(c2, 3), num(2 * Math.PI * (a2 - A.a0) * D2R, 3)]; });
  return Object.assign(base, { observations: [{ caption: `NACA ${E.code} at α = ${sel.s.a}°, fan ${num(sel.s.f, 1)} Hz, manometer ${R.mano.beta}°. Pitot total (25): zero ${R.ref.p0.zero}, reading ${R.ref.p0.l}; pitot static (26): zero ${R.ref.ps.zero}, reading ${R.ref.ps.l} mm.`, head: ['Tube', 'x/c', 'l₀', 'l', 'Δl', 'C_p'], rows }, { caption: 'All runs', head: ['α (°)', 'f (Hz)', 'C_n', 'C_l', 'α corr.', 'C_l corr.', 'Thin airfoil'], rows: runsT }],
    calc: [room, `q = ${num(Q.q, 2)} Pa, V = ${num(Q.V, 3)} m/s, Re = ρVc/μ = ${sig(Q.Re, 4)}.`, 'C_p at each tap = (Δl∞ − Δlᵢ)/(Δl∞ − Δl₀).', `C_n = ∫(C_p,l − C_p,u) d(x/c) by the trapezium rule = ${num(Q.cn, 4)}; C_l = C_n cos α = ${num(Q.cl, 4)}.`, `σ = (π²/48)(0.15/0.6)² = ${num(sig2, 5)}, ε = ${num(eps, 4)}: α = ${num(ac, 3)}°, C_l = ${num(clc, 4)}.`],
    result: [`C_l = ${num(clc, 3)} at α = ${num(ac, 2)}° (corrected), against ${num(2 * Math.PI * (ac - A.a0) * D2R, 3)} from thin-airfoil theory.`, cam ? `Thin-airfoil zero-lift angle of NACA 4412: ${num(A.a0, 2)}°.` : 'A symmetric section gives no lift at zero angle.'],
    conclusion: ['The suction peak near the leading edge grows with α and carries most of the lift.', 'The measured lift slope is below 2π per radian because the boundary layer reduces the effective camber, and the section stalls once the adverse pressure gradient separates the upper-surface flow.', cam ? 'Camber shifts the lift curve to the left: the section lifts at zero angle.' : 'Upper and lower pressures are mirror images at α = 0.'],
    errors: ['The taps cannot capture the sharp leading-edge suction peak, so the integrated lift is a few per cent low.', 'Readings to 1 mm; the separated region flickers most.', 'Wall corrections are first-order (Allen and Vincenti).'] });
}


function record2(e, sel, R, base, room) {
  if (e === 'bal') { const rows = S.runs.bal.map(s => { const r = runOf('bal', s), q = V.solveBal(C, r); return [s.tare ? 'strut' : `${s.code}, ${num(s.a, 0)}°`, num(s.f, 1), num(r.off[0], 2), num(r.on[0], 2), num(r.off[1], 2), num(r.on[1], 2), num(r.off[2], 3), num(r.on[2], 3), s.tare ? '' : num(r.Dtare, 3), num(q.q, 1), s.tare ? '' : num(q.cl, 3), s.tare ? '' : num(q.cd, 4), s.tare ? '' : num(q.cm, 3)]; });
    const cr = S.runs.bal.filter(s => !s.tare).map(s => { const q = V.solveBal(C, runOf('bal', s)); return [s.code, num(s.a, 0), num(q.ac, 2), num(q.clc, 3), num(q.cdc, 4), num(q.cmc, 3), num(q.clc / q.cdc, 1)]; });
    const Q = V.solveBal(C, R), best = cr.reduce((b, r) => +r[6] > (b ? +b[6] : -1e9) ? r : b, null);
    return Object.assign(base, { observations: [{ caption: 'Balance readings (N and N·m) and dynamic pressure (Pa)', head: ['Model, α', 'f', 'L₀', 'L', 'D₀', 'D', 'M₀', 'M', 'D_tare', 'q', 'C_L', 'C_D', 'C_M'], rows }, { caption: 'Corrected for the tunnel walls', head: ['Model', 'α_u (°)', 'α (°)', 'C_L', 'C_D', 'C_M', 'L/D'], rows: cr }],
      calc: [room, sel.s.tare ? 'Tare run: the drag of the strut alone at this speed.' : `For NACA ${sel.s.code} at α = ${sel.s.a}°: q = ${num(Q.q, 2)} Pa (pitot-static, tubes 25 and 26).`, ...(sel.s.tare ? [] : [`C_L = (${num(R.on[0], 2)} − ${num(R.off[0], 2)}) / (${num(Q.q, 2)} × 0.09) = ${num(Q.cl, 4)}.`, `C_D = (${num(R.on[1], 2)} − ${num(R.off[1], 2)} − ${num(R.Dtare, 3)}) / (${num(Q.q, 2)} × 0.09) = ${num(Q.cd, 5)}.`, `C_M = (${num(R.on[2], 3)} − ${num(R.off[2], 3)}) / (${num(Q.q, 2)} × 0.09 × 0.15) = ${num(Q.cm, 4)}.`, `σ = ${num(Q.sigma, 5)}, ε = ${num(Q.eps, 4)}: α = ${num(Q.ac, 3)}°, C_L = ${num(Q.clc, 4)}, C_D = ${num(Q.cdc, 5)}.`])],
      result: [best ? `Maximum lift-to-drag ratio about ${best[6]} at α ≈ ${best[2]}° (NACA ${best[0]}).` : 'Take readings at several angles.', `Lift-curve slope over the linear range: ${(() => { const P = cr.filter(r => +r[2] < 8).map(r => [+r[2], +r[3]]), f = linfit(P); return f ? num(f.m, 4) + ' per degree' : '–'; })()}.`],
      conclusion: ['The lift grows linearly with angle until the upper-surface flow separates; the drag polar is nearly parabolic below the stall.', 'The balance drag includes skin friction, so it is higher than the drag from the pressure taps.', 'The pitching moment about the quarter chord is nearly constant, as expected near the aerodynamic centre.'],
      errors: ['Balance interaction between channels and the strut interference are not corrected.', 'Wind-off zeros drift slightly with temperature; read them at every angle.', 'Wall corrections are first-order.'] }); }
  if (e === 'wake') { const Q = V.solveWake(C, R), rows = R.probes.map((p, i) => [p.n, num(p.y, 1), p.zero, p.l, p.l - p.zero, num(Q.cpt[i], 3), num(Q.u[i], 3), num(Q.u[i] * (1 - Q.u[i]), 4)]);
    const L = R.body === 'cyl' ? 0.075 : 0.15;
    return Object.assign(base, { observations: [{ caption: `${R.body === 'cyl' ? 'Cylinder' : `NACA 0012 at α = ${sel.s.a}°`}, rake ${R.xd} ${R.body === 'cyl' ? 'diameters' : 'chords'} behind; pitot total (25) ${R.ref.p0.zero}/${R.ref.p0.l}, pitot static (26) ${R.ref.ps.zero}/${R.ref.ps.l}, wall static at the rake (27) ${R.ref.wall.zero}/${R.ref.wall.l} mm (zero/reading).`, head: ['Tube', 'y (mm)', 'l₀', 'l', 'Δl', 'C_pt', 'u/U', '(u/U)(1 − u/U)'], rows }],
      calc: [room, `q = ${num(Q.q, 2)} Pa, V = ${num(Q.V, 3)} m/s, Re = ${sig(Q.Re, 4)}.`, 'C_pt at each tube = (Δl∞ − Δlᵢ)/(Δl∞ − Δl₀); u/U = √C_pt.', `C_d = (2/L) Σ (u/U)(1 − u/U) Δy = (2/${L}) × ${num(Q.cd * L / 2 * 1000, 4)} × 10⁻³ m = ${num(Q.cd, 5)}.`, `With Jones’ correction (wall static C_p = ${num(Q.cps, 4)}): C_d = ${num(Q.cdJ, 5)}.`],
      result: [`Drag coefficient from the wake survey: ${num(Q.cd, R.body === 'cyl' ? 3 : 4)} (Jones: ${num(Q.cdJ, R.body === 'cyl' ? 3 : 4)}).`, R.body === 'cyl' ? `Blockage-corrected pressure drag measured by Sadeh and Saharon at this Re: ${num(interpCd(Q.Re), 3)}.` : (Q.edge > 0.02 ? 'The wake was not fully covered by the rake; the result is low.' : 'Both end tubes read the free-stream value: the whole wake was covered.')],
      conclusion: ['The momentum lost in the wake equals the drag on the body, friction and pressure together.', R.body === 'cyl' ? 'The cylinder wake is wide and deep because the flow separates near 80°.' : 'The airfoil wake is thin while the flow stays attached and widens quickly after the stall.'],
      errors: ['Static pressure not fully recovered at the rake (Jones’ correction).', 'Unsteady wake: the columns flicker, so read their mean.', 'Rake spacing limits how well a thin wake is resolved.'] }); }
  const rows = station(sel.s).sort((a, b) => a.y - b.y), B = V.solveBL(C, rows), st = rows[0].st;
  const tb = rows.map(r => { const pt = B.pts.find(p => p[0] === r.y); return [num(r.y, 2), r.probe.zero, r.probe.l, r.ws.zero, r.ws.l, num(pt[1], 3), num(1 - pt[1], 3), num(pt[1] * (1 - pt[1]), 3)]; });
  const bla = [1.7208, 0.664].map(k => k * sel.s.x / Math.sqrt(st.Rex));
  return Object.assign(base, { observations: [{ caption: `Station x = ${sel.s.x} mm${sel.s.trip ? ', trip wire at the leading edge' : ''}, fan ${num(sel.s.f, 1)} Hz. Free stream: pitot total (25) ${rows[0].ref.p0.zero}/${rows[0].ref.p0.l}, pitot static (26) ${rows[0].ref.ps.zero}/${rows[0].ref.ps.l} mm.`, head: ['y (mm)', 'Probe l₀', 'Probe l', 'Static l₀', 'Static l', 'u/U', '1 − u/U', '(u/U)(1 − u/U)'], rows: tb }],
    calc: [room, `U = ${num(st.F.V, 3)} m/s, Re_x = U x/ν = ${sig(st.Rex, 4)}.`, 'u/U = √[(Δl_s − Δl_p)/(Δl_s − Δl₀)] at each height.', `δ* = Σ (1 − u/U) Δy = ${num(B.ds, 4)} mm; θ = Σ (u/U)(1 − u/U) Δy = ${num(B.th, 4)} mm; H = ${num(B.H, 3)}.`, `Blasius at this Re_x: δ* = ${num(bla[0], 4)} mm, θ = ${num(bla[1], 4)} mm, H = 2.59.`],
    result: [`δ* = ${num(B.ds, 3)} mm, θ = ${num(B.th, 3)} mm, H = ${num(B.H, 2)}: the layer is ${B.H > 2.1 ? 'laminar' : B.H < 1.7 ? 'turbulent' : 'transitional'} at this station.`],
    conclusion: ['A laminar layer follows the Blasius profile; its thickness grows as √x.', 'A tripped or transitioned layer is thicker, has a fuller profile near the wall and a shape factor near 1.4.'],
    errors: ['The probe has a finite size and displaces the measured centre slightly toward higher speed.', 'Readings close to the wall are small and sensitive to the 1 mm reading resolution.', 'Zero pressure gradient is assumed along the plate.'] });
}

/* ---------------- start ---------------- */
$('roll').value = S.roll;
$('roll').addEventListener('change', () => { const v = V.norm($('roll').value); const nv = $('roll').value.trim() ? v : ''; if (nv === S.roll) return;
  if (Object.values(S.runs).some(l => l.length) && !confirm('Readings belong to a roll number. Change the roll number and clear the readings taken so far?')) { $('roll').value = S.roll; return; }
  try { const m = JSON.parse(localStorage.getItem('vyadh_labrec_me') || '{}'); m.roll = nv; localStorage.setItem('vyadh_labrec_me', JSON.stringify(m)); } catch (e) {}
  S.roll = nv; S.runs = defaults().runs; S.sel = defaults().sel; S.shown = {}; S.ans = {}; save(); C = V.conditions(S.roll || 'DEMO'); $('roll').value = S.roll; bench(); refresh(true); ask(); });
if (location.hash && /^#(cal|cyl|af0|af4|bal|wake|bl)$/.test(location.hash)) S.exp = location.hash.slice(1);
bench(); tabs(); controls(); sheet(); seed(); refresh(true); for (let i = 0; i < 32; i++) disp[i] = T.datum + C.zero[i]; ask(); hint(); cmp();
const ef = () => { ensureField(); }; ef(); $('xt').addEventListener('click', () => { ef(); seed(); ask(); });
requestAnimationFrame(frame);
/* read-only view for the game missions (labfx.js) */
window.AeroLabView = { get S() { return S; } };
})();
