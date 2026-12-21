/* Jet engine lab: the university experiment. Performance test of a small single-spool turbojet on a thrust stand
   (centrifugal compressor, annular combustor, axial turbine, fixed convergent nozzle): bellmouth air flow, compressor
   delivery pressure and temperature, turbine inlet and exhaust gas temperatures, thrust and fuel flow from idle to
   85,000 rpm. The engine follows its own running line (choked turbine nozzle guide vanes), so the exhaust gas
   temperature is high at idle, falls, and rises again towards full speed, as on a real small turbojet. Built on the
   lab kit (labkit.js). */
(function () {
'use strict';
const V = window.VLK, { num, sig, read } = V;
const cpc = 1004.5, gc = 1.4, cpt = 1150, gt = 1.33, Rg = 287.05, k = (gc - 1) / gc, kt = (gt - 1) / gt;
const ENG = { Nmax: 90000, pid: 3.4, md: 0.50, ec: 0.74, TIT: 1080, etat: 0.80, etam: 0.97, pib: 0.95, pit: 0.98, Dbm: 0.100, Cd: 0.98 };
const Abm = Math.PI * ENG.Dbm * ENG.Dbm / 4;
const FUEL = { jet: { name: 'Jet A-1', LHV: 43.2e6, rho: 800 }, dsl: { name: 'Diesel', LHV: 42.8e6, rho: 835 } };
const SPEEDS = [45, 50, 55, 60, 65, 70, 75, 80, 85];          /* thousand rpm; the red line is 90,000 rpm */

/* the design point fixes the flow capacity of the turbine nozzle guide vanes (choked): m √T3 / P3 = K */
const K0 = (() => { const P3 = 101325 * ENG.pid * ENG.pib, T2 = 288.15 * (1 + (Math.pow(ENG.pid, k) - 1) / ENG.ec), f = (cpt * ENG.TIT - cpc * T2) / (0.95 * 43.2e6 - cpt * ENG.TIT);
  return ENG.md * (1 + f) * Math.sqrt(ENG.TIT) / P3; })();

function bench(roll) { const r = V.rng(V.h32('jet|' + roll)), dev = s => 1 + s * (r() - 0.5) * 2;
  return { roll, T: 18 + 16 * r(), P: 98600 + 2600 * r(), fp: dev(0.03), fm: dev(0.03), ec: 0.74 + 0.03 * (r() - 0.5), eb: 0.93 + 0.04 * r(), cv: 0.975 + 0.015 * r(), K: K0 * dev(0.02) }; }

/* one steady point of the engine at spool speed fraction n */
function point(B, fuel, n) {
  const T1 = B.T + 273.15, P1 = B.P, th = T1 / 288.15, dl = P1 / 101325, nc = n / Math.sqrt(th), LHV = FUEL[fuel].LHV;
  const pic = Math.pow(1 + (Math.pow(ENG.pid, k) - 1) * B.fp * nc * nc, 1 / k), etac = B.ec - 0.12 * (1 - nc) * (1 - nc);
  const ma = ENG.md * B.fm * Math.pow(nc, 1.15) * dl / Math.sqrt(th), T2 = T1 * (1 + (Math.pow(pic, k) - 1) / etac), P2 = P1 * pic, P3 = P2 * ENG.pib;
  let T3 = 1000, f = 0.02; for (let i = 0; i < 40; i++) { T3 = Math.pow(B.K * P3 / (ma * (1 + f)), 2); f = (cpt * T3 - cpc * T2) / (B.eb * LHV - cpt * T3); }
  const Wc = cpc * (T2 - T1), T4 = T3 - Wc / ((1 + f) * cpt * ENG.etam), T4s = T3 - (T3 - T4) / ENG.etat, P4 = P3 * Math.pow(T4s / T3, 1 / kt), P5 = P4 * ENG.pit;
  const crit = Math.pow((gt + 1) / 2, 1 / kt), ch = P5 / P1 > crit, Pe = ch ? P5 / crit : P1, Te = T4 * Math.pow(Pe / P5, kt);
  const Ve = B.cv * Math.sqrt(2 * cpt * Math.max(0, T4 - Te)), pth = Ve > 0 ? cpt * kt * Te / Ve * (1 - P1 / Pe) : 0, m5 = ma * (1 + f);
  const rho = P1 / (Rg * T1), dp = Math.pow(ma / (ENG.Cd * Abm), 2) / (2 * rho);
  return { n, nc, pic, etac, ma, T1, T2, P1, P2, P3, T3, T4, P5, ch, Ve, F: m5 * (Ve + pth), f, mf: f * ma, dp, rho, th, dl };
}
function run(B, s) { const key = B.roll + '|jet|' + s.fu;
  const rows = SPEEDS.map(kr => { const q = point(B, s.fu, kr * 1000 / ENG.Nmax), kk = key + '|' + kr;
    return { rpm: Math.round(read(kr * 1000, 120, 10, kk + 'n')), dp: Math.round(read(q.dp, 6, 1, kk + 'dp')), P2: read((q.P2 - q.P1) / 1000, 0.4, 0.1, kk + 'p2'),
      T2: read(q.T2 - 273.15, 0.6, 0.1, kk + 't2'), T3: Math.round(read(q.T3 - 273.15, 3, 1, kk + 't3')), T4: Math.round(read(q.T4 - 273.15, 3, 1, kk + 't4')),
      F: read(q.F, 0.6, 0.1, kk + 'f'), mf: read(q.mf * 1000, 0.03, 0.01, kk + 'mf') }; });
  return { rows, fu: s.fu, T: B.T, P: B.P }; }
function solve(R) { const T1 = R.T + 273.15, P1 = R.P, rho = P1 / (Rg * T1), th = T1 / 288.15, dl = P1 / 101325, LHV = FUEL[R.fu].LHV;
  const pts = R.rows.map(q => { const ma = ENG.Cd * Abm * Math.sqrt(2 * rho * q.dp), pic = (q.P2 * 1000 + P1) / P1, T2 = q.T2 + 273.15, T3 = q.T3 + 273.15, T4 = q.T4 + 273.15, mf = q.mf / 1000, f = mf / ma;
    const etac = T1 * (Math.pow(pic, k) - 1) / (T2 - T1), Ve = q.F / (ma + mf), eth = 0.5 * (ma + mf) * Ve * Ve / (mf * LHV), Pc = ma * cpc * (T2 - T1), Pt = (ma + mf) * cpt * (T3 - T4);
    return { rpm: q.rpm, ma, pic, etac, f, mf, F: q.F, TSFC: mf / q.F * 1e6, Ve, eth, Pc, Pt, em: Pc / Pt, eb: ((1 + f) * cpt * T3 - cpc * T2) / (f * LHV),
      mc: ma * Math.sqrt(th) / dl, Nc: q.rpm / Math.sqrt(th), Fc: q.F / dl, T3: q.T3, T4: q.T4 }; });
  const ix = r => { let b = 0; pts.forEach((p, i) => { if (Math.abs(p.rpm - r) < Math.abs(pts[b].rpm - r)) b = i; }); return b; };
  const lo = pts.reduce((a, b) => b.T4 < a.T4 ? b : a);
  return { pts, rho, th, dl, i75: ix(75000), i85: ix(85000), i60: ix(60000), egtMin: lo }; }

/* the running line of the cycle model, at your room conditions, for the graphs */
function model(B, fu) { const o = []; for (let r = 42; r <= 90; r += 1) o.push(point(B, fu, r * 1000 / ENG.Nmax)); return o; }

function draw(g, W, H, X) {
  const { K, s, B, t, MOB, recording, rec } = X; K.bg(W, H);
  const kr = recording ? 45 + Math.min(1, rec / 2.6) * 40 : s.sp, q = point(B, s.fu, kr * 1000 / ENG.Nmax), u = (kr - 40) / 50;
  const ex = MOB ? W * 0.08 : W * 0.06, ey = H * (MOB ? 0.36 : 0.33), L = W * (MOB ? 0.84 : 0.52), R = H * (MOB ? 0.13 : 0.13);
  /* thrust stand: the engine hangs on a carriage that pushes a load cell */
  const push = Math.min(6, q.F / 40); g.fillStyle = '#3F444C'; g.fillRect(ex - 10, ey + R + 34, L + 20, 12); g.fillStyle = '#464B53'; g.fillRect(ex + L * 0.25, ey + R + 4, 14, 32); g.fillRect(ex + L * 0.6, ey + R + 4, 14, 32);
  g.fillStyle = '#F5C46A'; g.fillRect(ex + L * 0.06 - push, ey + R + 16, 18, 18); K.text('Load cell', ex + L * 0.06 - 8, ey + R + 64, { size: 12 });
  g.save(); g.translate(-push, 0);
  /* bellmouth */ g.strokeStyle = '#B9C7D6'; g.lineWidth = 3; g.beginPath(); g.moveTo(ex, ey - R * 1.5); g.quadraticCurveTo(ex + L * 0.04, ey - R * 0.72, ex + L * 0.12, ey - R * 0.70); g.moveTo(ex, ey + R * 1.5); g.quadraticCurveTo(ex + L * 0.04, ey + R * 0.72, ex + L * 0.12, ey + R * 0.70); g.stroke();
  /* casing */ const cg = g.createLinearGradient(0, ey - R, 0, ey + R); cg.addColorStop(0, '#5F7790'); cg.addColorStop(0.5, '#AEBCCB'); cg.addColorStop(1, '#4A5E73'); g.fillStyle = cg;
  g.beginPath(); g.moveTo(ex + L * 0.12, ey - R * 0.72); g.lineTo(ex + L * 0.30, ey - R); g.lineTo(ex + L * 0.78, ey - R); g.lineTo(ex + L * 0.95, ey - R * 0.55); g.lineTo(ex + L * 0.95, ey + R * 0.55); g.lineTo(ex + L * 0.78, ey + R); g.lineTo(ex + L * 0.30, ey + R); g.lineTo(ex + L * 0.12, ey + R * 0.72); g.closePath(); g.fill();
  /* cutaway window: compressor, combustor glow, turbine */ g.fillStyle = '#1B1D20'; g.fillRect(ex + L * 0.16, ey - R * 0.62, L * 0.62, R * 1.24);
  const ang = t * kr * 1000 / 60 * 0.02; g.strokeStyle = '#C9D6E2'; g.lineWidth = 2; for (let i = 0; i < 9; i++) { const a = ang + i * 0.7, yy = ey + Math.sin(a) * R * 0.5; g.beginPath(); g.moveTo(ex + L * 0.18, yy); g.lineTo(ex + L * 0.26, ey + Math.sin(a) * R * 0.25); g.stroke(); }
  K.text('Compressor', ex + L * 0.165, ey - R * 0.70, { size: 12, c: '#C9D8E6' });
  const glow = 0.25 + 0.75 * Math.min(1, (q.T3 - 700) / 500); for (let i = 0; i < 6; i++) { const gx = ex + L * (0.36 + i * 0.045), fl = 0.8 + 0.2 * Math.sin(t * 23 + i * 1.7); const rg = g.createRadialGradient(gx, ey, 2, gx, ey, R * 0.5);
    rg.addColorStop(0, `rgba(255,${190 - i * 10},90,${0.85 * glow * fl})`); rg.addColorStop(1, 'rgba(255,90,30,0)'); g.fillStyle = rg; g.fillRect(gx - R * 0.5, ey - R * 0.55, R, R * 1.1); }
  K.text('Combustor', ex + L * 0.40, ey - R * 0.70, { size: 12, c: '#C9D8E6' });
  g.strokeStyle = '#E3B778'; for (let i = 0; i < 7; i++) { const a = -ang * 1.0 + i * 0.9, xx = ex + L * 0.70; g.beginPath(); g.moveTo(xx, ey + Math.sin(a) * R * 0.5); g.lineTo(xx + L * 0.05, ey + Math.sin(a + 0.4) * R * 0.5); g.stroke(); }
  K.text('Turbine', ex + L * 0.68, ey - R * 0.70, { size: 12, c: '#C9D8E6' }); g.restore();
  /* exhaust plume: length and colour with speed and EGT */
  const nx = ex + L * 0.95 - push, pl = (MOB ? W * 0.12 : W * 0.15) * (0.3 + 0.7 * u); for (let i = 0; i < 14; i++) { const ph = (t * (2 + 6 * u) + i / 14) % 1, xx = nx + ph * pl, rr = R * 0.5 * (1 + ph * 0.9), a = (1 - ph) * (0.12 + 0.25 * u);
    g.fillStyle = `rgba(${Math.round(200 + 55 * glow)},${Math.round(150 + 40 * (1 - glow))},120,${a})`; g.beginPath(); g.ellipse(xx, ey + Math.sin(t * 9 + i) * 2, rr * 0.5, rr, 0, 0, 7); g.fill(); }
  /* instruments */
  const dx = MOB ? W * 0.06 : W * 0.78, dy = MOB ? H * 0.71 : H * 0.08, gap = MOB ? 0 : 66, w = MOB ? W * 0.27 : W * 0.18;
  const cells = [[kr >= 40 ? Math.round(kr * 1000 / 10) * 10 + ' rpm' : '—', 'Spool speed'], [num(q.F, 1) + ' N', 'Thrust'], [Math.round(q.T4 - 273.15) + ' °C', 'EGT'], [num(q.mf * 1000, 2) + ' g/s', 'Fuel flow']];
  cells.forEach((c, i) => { const x = MOB ? dx + (i % 3) * (w + W * 0.035) : dx, y = MOB ? dy + Math.floor(i / 3) * 78 : dy + i * gap; if (MOB && i === 3) return; K.lcd(x, y, w, c[0], c[1], { c: i === 2 && q.T4 > 973 ? '#FFB27A' : undefined }); });
  if (!MOB) { /* bellmouth water manometer, compressor delivery gauge, thermocouple readouts */
    const my = H * 0.66, mh = H * 0.24, mx = W * 0.08, hmm = q.dp / 9.81, sc = mh * 0.8 / 260, lv = Math.min(mh * 0.45, hmm * sc / 2);
    g.fillStyle = '#E8EEF4'; g.fillRect(mx - 4, my, 52, mh); g.strokeStyle = '#3A3F46'; g.lineWidth = 1; for (let i = 0; i <= 10; i++) { g.beginPath(); g.moveTo(mx + 22, my + mh * 0.1 + i * mh * 0.08); g.lineTo(mx + 26, my + mh * 0.1 + i * mh * 0.08); g.stroke(); }
    g.fillStyle = '#2E8FE0'; g.fillRect(mx + 4, my + mh * 0.5 - lv, 10, mh * 0.45 + lv); g.fillRect(mx + 34, my + mh * 0.5 + lv, 10, mh * 0.45 - lv); g.fillRect(mx + 4, my + mh * 0.9, 40, mh * 0.05);
    K.text('Bellmouth Δp', mx - 4, my - 8, { size: 13 }); K.text(Math.round(hmm) + ' mm water', mx + 58, my + mh * 0.5, { size: 13, c: '#C9D8E6' });
    K.meter(W * 0.34, my + mh * 0.78, mh * 0.62, (q.P2 - q.P1) / 1000, 0, 250, 'Compressor delivery', 'kPa gauge');
    [[q.T2 - 273.15, 'T₂ compressor exit'], [q.T3 - 273.15, 'T₃ turbine inlet'], [q.T4 - 273.15, 'T₄ exhaust (EGT)']].forEach((c, i) => K.lcd(W * 0.50 + i * W * 0.165, my + mh * 0.35, W * 0.145, num(c[0], 1) + ' °C', c[1], { c: i === 2 && q.T4 > 973 ? '#FFB27A' : undefined }));
  }
  K.text(`${FUEL[s.fu].name} · room ${num(B.T, 1)} °C, ${num(B.P / 1000, 1)} kPa · bellmouth Δp ${Math.round(q.dp)} Pa · compressor ${num(q.pic, 2)} : 1`, 14, H - 12, { size: 13, c: '#7F9BB6' });
}

const kr0 = s => s.sp;
V.lab({
  key: 'jet', title: 'Jet Engine Lab', heading: 'University lab experiment',
  intro: 'The gas turbine test of a propulsion laboratory: a small turbojet on a thrust stand, run from idle to 85,000 rpm, with the air flow, pressures, temperatures, thrust and fuel flow logged at each speed. Your roll number gives you your own room conditions and your own engine.',
  bench, benchText: B => `<span>Engine <b>single-spool turbojet, red line 90,000 rpm</b></span><span>Room <b>${num(B.T, 1)} °C, ${num(B.P / 1000, 2)} kPa</b></span><span>Bellmouth <b>${ENG.Dbm * 1000} mm, C<sub>d</sub> = ${ENG.Cd}</b></span>`,
  exps: {
    perf: { guide: { setup: 'Choose the fuel. Drag the speed slider to hear the engine and see the thrust and exhaust temperature.', graphs: 'Run the second fuel too, then compare the running lines: the engine does not care which kerosene it burns.' },
      sfx: { start: 'ignite', loop: 'engine', shape: u => [0.35 + 0.65 * u, 0.25 + 0.75 * u], end: 'beep', preview: s => ['engine', 0.35 + 0.65 * (s.sp - 45) / 45, 0.25 + 0.75 * (s.sp - 45) / 45] },
      no: 1, short: 'Turbojet performance test', title: 'Performance test of a small turbojet engine',
      aim: 'To run a small turbojet from idle to near full speed and find, at each speed, the air mass flow, the compressor pressure ratio and isentropic efficiency, the fuel-air ratio, the specific fuel consumption, the jet velocity and the thermal efficiency, and to plot the compressor running line in corrected terms.',
      apparatus: ['Single-spool turbojet on a thrust stand: centrifugal compressor, annular combustor, single-stage axial turbine, fixed convergent nozzle', `Bellmouth intake, ${ENG.Dbm * 1000} mm throat, with a static tapping and a water manometer (discharge coefficient ${ENG.Cd})`, 'Pressure transducer at compressor delivery (0.1 kPa)', 'Type K thermocouples at compressor delivery, turbine inlet and turbine exit (EGT)', 'Load cell under the thrust carriage (0.1 N)', 'Coriolis fuel flow meter (0.01 g/s)', 'Optical tachometer on the spool (10 rpm)', 'Barometer and room thermometer'],
      theory: ['Air mass flow from the bellmouth static depression Δp, with ρ from the room pressure and temperature:', { f: 'ṁ_a = C_d A √(2 ρ Δp)' },
        'Compressor pressure ratio, and the isentropic efficiency from the delivery temperature (γ = 1.4):', { f: 'π_c = (p₁ + p₂,gauge)/p₁,   η_c = T₁ (π_c^((γ−1)/γ) − 1) / (T₂ − T₁)' },
        'Fuel-air ratio, specific fuel consumption and the effective jet velocity on a static stand (no flight speed):', { f: 'f = ṁ_f / ṁ_a,   TSFC = ṁ_f / F,   V_e = F / (ṁ_a + ṁ_f)' },
        'The thermal efficiency is the kinetic energy given to the jet per unit of fuel energy (lower heating value):', { f: 'η_th = ½ (ṁ_a + ṁ_f) V_e² / (ṁ_f × LHV)' },
        'The turbine drives the compressor: the gas power lost between turbine inlet and exit should match the compressor power, less bearing losses.', { f: 'ṁ_a c_p,a (T₂ − T₁) ≈ η_m (ṁ_a + ṁ_f) c_p,g (T₃ − T₄)' },
        'Readings taken on different days are compared in corrected (referred) terms, with θ = T₁/288.15 K and δ = p₁/101.325 kPa:', { f: 'N/√θ,   ṁ_a √θ / δ,   F / δ' }],
      procedure: ['Check the intake is clear, the fuel tank is filled and the exhaust area is closed off. Note the room temperature and pressure.', 'Start the engine with the starter air and the igniter; let it settle at idle (45,000 rpm) for two minutes.', 'Raise the speed in steps of 5,000 rpm. At each step wait about a minute for the temperatures to settle.', 'Read the speed, the bellmouth manometer, the compressor delivery pressure and temperature, the turbine inlet and exhaust temperatures, the thrust and the fuel flow.', 'Do not exceed 85,000 rpm on the test, or an exhaust gas temperature of 720 °C.', 'Bring the engine back to idle, let it cool for two minutes and shut it down; keep the starter air on until the exhaust is below 100 °C.'],
      viva: [['Why is the exhaust temperature high at idle?', 'At low speed the compressor delivers little pressure, so the choked turbine guide vanes pass the flow only at a high temperature; the engine runs rich and hot at idle.'], ['Why does the specific fuel consumption fall as the speed rises?', 'The pressure ratio rises, so the cycle becomes more efficient, and the jet velocity rises faster than the fuel flow.'], ['Why is the thermal efficiency of a small turbojet low?', 'Its pressure ratio is only about 3 and its component efficiencies are low, so most of the fuel energy leaves as heat in the exhaust.'], ['What does the bellmouth do?', 'It accelerates the air smoothly into the engine with almost no loss, so the static depression at its throat measures the air flow.'], ['Why use corrected parameters?', 'They make readings on a cold day and a hot day fall on the same lines, so engines can be compared fairly.'], ['Why does the turbine power come out a little above the compressor power?', 'The difference goes into bearing and seal friction and the accessory drive: the mechanical efficiency.']],
      controls: [{ id: 'fu', type: 'seg', label: 'Fuel', opts: Object.entries(FUEL).map(([kk, v]) => [kk, `${v.name} (${num(v.LHV / 1e6, 1)} MJ/kg)`]), def: 'jet' },
        { id: 'sp', type: 'range', label: 'Spool speed (to watch)', min: 45, max: 90, step: 1, def: 60, live: true, fmt: v => (v * 1000).toLocaleString('en-IN') + ' rpm' }],
      runKeys: ['fu'], button: 'Run the speed sweep', taken: 'Nine speeds logged, idle to 85,000 rpm.', recordMs: 2800, rigCaption: 'The turbojet on its thrust stand',
      live: (B, s) => { const q = point(B, s.fu, kr0(s) * 1000 / ENG.Nmax), w = []; if (s.sp > 85) w.push(`Above 85,000 rpm the test is stopped: the engine is close to its red line of 90,000 rpm and an exhaust temperature of ${Math.round(q.T4 - 273.15)} °C.`);
        return { label: 'Thrust', value: num(q.F, 1) + ' N', sub: `EGT ${Math.round(q.T4 - 273.15)} °C · fuel ${num(q.mf * 1000, 2)} g/s · π_c ${num(q.pic, 2)}`, state: s.sp >= 84 ? 'Near full speed' : s.sp <= 47 ? 'Idle' : 'Running', hot: q.T4 > 973, warn: w }; },
      run, solve, label: s => FUEL[s.fu].name,
      table(R, Q, { c, f }) { return { head: ['Speed (rpm)', 'Δp bellmouth (Pa)', 'p₂ gauge (kPa)', 'T₂ (°C)', 'T₃ (°C)', 'T₄ EGT (°C)', 'Thrust (N)', 'Fuel (g/s)', 'ṁ_a (kg/s)', 'π_c', 'TSFC (g/kN s)'],
        rows: R.rows.map((q, i) => [q.rpm.toLocaleString('en-IN'), q.dp, f(q.P2, 1), f(q.T2, 1), q.T3, q.T4, f(q.F, 1), f(q.mf, 2), c(Q.pts[i].ma, 4), c(Q.pts[i].pic, 3), c(Q.pts[i].TSFC, 1)]), hl: Q.i75,
        caption: `${FUEL[R.fu].name}, LHV ${num(FUEL[R.fu].LHV / 1e6, 1)} MJ/kg. Room ${num(R.T, 1)} °C (T₁), ${num(R.P / 1000, 2)} kPa (p₁): ρ = ${num(Q.rho, 4)} kg/m³. Bellmouth throat ${ENG.Dbm * 1000} mm, C_d = ${ENG.Cd}. c_p,a = ${cpc} J/kg K, c_p,g = ${cpt} J/kg K.` }; },
      results: (R, Q, { H }) => { const a = Q.pts[Q.i75], b = Q.pts[Q.i85];
        return [[`Air flow at ${a.rpm.toLocaleString('en-IN')} rpm`, H(num(a.ma, 4) + ' kg/s'), `pressure ratio ${H(num(a.pic, 3))}, compressor η ${H(num(a.etac * 100, 1) + '%')}`], ['TSFC', H(`${num(Q.pts[0].TSFC, 1)} → ${num(b.TSFC, 1)} g/kN s`), 'idle to 85,000 rpm'],
          [`Jet velocity and thermal efficiency at ${b.rpm.toLocaleString('en-IN')} rpm`, H(`${num(b.Ve, 0)} m/s, ${num(b.eth * 100, 2)}%`), `fuel-air ratio ${H(num(b.f, 4))}`], ['Lowest exhaust temperature', H(Q.egtMin.T4 + ' °C'), `at ${Q.egtMin.rpm.toLocaleString('en-IN')} rpm`], ['Turbine power / compressor power', H(num(1 / a.em, 3)), `mechanical efficiency ${H(num(a.em * 100, 1) + '%')} at ${a.rpm.toLocaleString('en-IN')} rpm`]]; },
      asks: (R, Q) => { const a = Q.pts[Q.i75], b = Q.pts[Q.i85];
        return [{ k: 'ma', q: `Air mass flow at ${a.rpm.toLocaleString('en-IN')} rpm`, u: 'kg/s', a: a.ma, rel: 0.015, hint: `ṁ = C_d A √(2ρΔp), A = π(0.1)²/4 m², ρ = p₁/(287.05 T₁) = ${num(Q.rho, 4)} kg/m³.` },
          { k: 'etac', q: `Compressor isentropic efficiency at ${a.rpm.toLocaleString('en-IN')} rpm`, u: '%', a: a.etac * 100, rel: 0.03, hint: 'π_c = (p₁ + p₂,gauge)/p₁; η_c = T₁(π_c^0.2857 − 1)/(T₂ − T₁) with temperatures in kelvin.' },
          { k: 'tsfc', q: `TSFC at ${b.rpm.toLocaleString('en-IN')} rpm`, u: 'g/kN s', a: b.TSFC, rel: 0.015, hint: 'TSFC = fuel flow / thrust; g/s divided by kN gives g/kN s.' },
          { k: 'eth', q: `Thermal efficiency at ${b.rpm.toLocaleString('en-IN')} rpm`, u: '%', a: b.eth * 100, rel: 0.03, hint: 'Find ṁ_a from the bellmouth first. V_e = F/(ṁ_a + ṁ_f); η_th = ½(ṁ_a + ṁ_f)V_e² / (ṁ_f × LHV).' }]; },
      graphs(R, Q, { all, B, s }) { const C = V.COL;
        if (!R) return [{ h: 'Thrust against spool speed', xl: 'Spool speed (krpm)', yl: 'Thrust (N)', s: [], xr: [40, 90], yr: [0, 200] }, { h: 'Compressor running line', xl: 'Corrected air flow ṁ√θ/δ (kg/s)', yl: 'Pressure ratio π_c', s: [], xr: [0.15, 0.5], yr: [1, 3.5] }];
        const M = model(B, R.fu), th = Q.th, dl = Q.dl, cols = [C.you, C.amb, C.vio, '#2A9D8F'];
        return [{ h: `Thrust against spool speed · ${FUEL[R.fu].name}`, xl: 'Spool speed N (thousand rpm)', yl: 'Thrust F (N)', x0: 0, y0: 1, legB: true, legR: false,
            s: [{ k: 'line', c: C.mdl, w: 1.5, dash: [6, 4], p: M.map(q => [q.n * 90, q.F]), lab: 'Cycle model, your room' }, { k: 'pt', c: C.you, p: Q.pts.map(q => [q.rpm / 1000, q.F]), lab: 'Your thrust readings' }] },
          { h: 'Compressor running line, in corrected terms', xl: 'Corrected air flow ṁ_a √θ / δ (kg/s)', yl: 'Pressure ratio π_c', x0: 0, y0: 0, legB: true, legR: false,
            s: [{ k: 'line', c: C.mdl, w: 1.5, dash: [6, 4], p: M.map(q => [q.ma * Math.sqrt(th) / dl, q.pic]), lab: 'Running line, cycle model' }].concat(all.map((o, i) => ({ k: 'pt', c: cols[i % cols.length], p: o.Q.pts.map(q => [q.mc, q.pic]), lab: 'Your readings, ' + FUEL[o.s.fu].name }))) }]; },
      record: (R, Q) => { const a = Q.pts[Q.i75], b = Q.pts[Q.i85];
        return { calc: [`ρ = p₁/(R T₁) = ${num(R.P, 0)}/(287.05 × ${num(R.T + 273.15, 2)}) = ${num(Q.rho, 4)} kg/m³; A = π(0.100)²/4 = ${num(Abm, 6)} m².`,
          `At ${a.rpm.toLocaleString('en-IN')} rpm: ṁ_a = ${ENG.Cd} × ${num(Abm, 6)} × √(2 × ${num(Q.rho, 4)} × ${R.rows[Q.i75].dp}) = ${num(a.ma, 4)} kg/s.`,
          `π_c = (${num(R.P / 1000, 2)} + ${num(R.rows[Q.i75].P2, 1)})/${num(R.P / 1000, 2)} = ${num(a.pic, 3)}; η_c = ${num(R.T + 273.15, 2)}(${num(a.pic, 3)}^0.2857 − 1)/(${num(R.rows[Q.i75].T2 - R.T, 1)}) = ${num(a.etac * 100, 1)}%.`,
          `Compressor power ${num(a.Pc / 1000, 2)} kW; gas power across the turbine ${num(a.Pt / 1000, 2)} kW; mechanical efficiency ${num(a.em * 100, 1)}%.`,
          `At ${b.rpm.toLocaleString('en-IN')} rpm: f = ${num(R.rows[Q.i85].mf / 1000, 5)}/${num(b.ma, 4)} = ${num(b.f, 4)}; TSFC = ${num(R.rows[Q.i85].mf, 2)}/${num(b.F / 1000, 4)} = ${num(b.TSFC, 1)} g/kN s.`,
          `V_e = ${num(b.F, 1)}/(${num(b.ma, 4)} + ${num(R.rows[Q.i85].mf / 1000, 5)}) = ${num(b.Ve, 1)} m/s; η_th = ½ × ${num(b.ma + R.rows[Q.i85].mf / 1000, 4)} × ${num(b.Ve, 1)}² / (${num(R.rows[Q.i85].mf / 1000, 5)} × ${num(FUEL[R.fu].LHV / 1e6, 1)} × 10⁶) = ${num(b.eth * 100, 2)}%.`],
          result: [`${FUEL[R.fu].name}: thrust ${num(Q.pts[0].F, 1)} N at idle to ${num(b.F, 1)} N at ${b.rpm.toLocaleString('en-IN')} rpm; TSFC from ${num(Q.pts[0].TSFC, 1)} to ${num(b.TSFC, 1)} g/kN s; compressor pressure ratio ${num(b.pic, 2)} and efficiency ${num(b.etac * 100, 1)}% near full speed; thermal efficiency ${num(b.eth * 100, 2)}%.`],
          conclusion: ['Thrust rises steeply with speed while the fuel flow rises slowly, so the specific fuel consumption falls by about half from idle to full speed.', `The exhaust temperature is lowest near ${Q.egtMin.rpm.toLocaleString('en-IN')} rpm and rises on both sides, the running-line behaviour of a turbojet with choked turbine guide vanes.`, 'The thermal efficiency stays low because the pressure ratio of a small centrifugal compressor is only about three.'] }; } }
  },
  checks() { const B = bench('CHECK'), s = { fu: 'jet' }, R = run(B, s), Q = solve(R), m = point(B, 'jet', 75 / 90), a = Q.pts[Q.i75];
    const B2 = Object.assign({}, B, { T: 34, P: 98600 }), B1 = Object.assign({}, B, { T: 18, P: 101200 }), n2 = 80 / 90 * Math.sqrt((34 + 273.15) / (18 + 273.15)), q1 = point(B1, 'jet', 80 / 90), q2 = point(B2, 'jet', n2);
    return [['Air flow from the bellmouth readings', num(m.ma, 4) + ' kg/s', num(a.ma, 4) + ' kg/s', 'ṁ = C_d A √(2ρΔp)'], ['Compressor efficiency from the delivery temperature', num(m.etac * 100, 1) + '%', num(a.etac * 100, 1) + '%', 'η_c from p₂ and T₂'],
      ['Turbine work balances the compressor', num(ENG.etam * 100, 1) + '%', num(a.em * 100, 1) + '%', 'mechanical efficiency'], ['Corrected thrust, cold and hot day at the same N/√θ', num(q1.F / (q1.P1 / 101325), 1) + ' N', num(q2.F / (q2.P1 / 101325), 1) + ' N', 'F/δ, similarity'],
      ['TSFC near full speed', '40–60 g/kN s (small turbojets)', num(Q.pts[Q.i85].TSFC, 1) + ' g/kN s', 'typical range']]; },
  checkNote: 'Your engine has its own small differences; the checks confirm the readings give back the engine’s own air flow, efficiencies and energy balance, and that corrected parameters collapse a hot and a cold day.'
});
V.labs[V.labs.length - 1].exps.perf.draw = draw;
})();
