/* Composites lab: the university experiment. Tensile test of a laminate coupon (ASTM D3039 style) with back-to-back strain
   gauges: modulus, Poisson's ratio, first-ply failure knee and strength, against classical lamination theory with ply-
   discount progressive failure (maximum stress criterion). Built on the lab kit (labkit.js). */
(function () {
'use strict';
const V = window.VLK, { num, sig, read, lsq } = V, D2R = Math.PI / 180;
/* typical textbook unidirectional ply values (Kaw, Mechanics of Composite Materials, Table 2.1): GPa and MPa */
const MAT = { cf: { name: 'Graphite/epoxy T300/5208', E1: 181, E2: 10.3, G12: 7.17, v12: 0.28, Xt: 1500, Xc: 1500, Yt: 40, Yc: 246, S: 68, t: 0.125 },
  gf: { name: 'Glass/epoxy', E1: 38.6, E2: 8.27, G12: 4.14, v12: 0.26, Xt: 1062, Xc: 610, Yt: 31, Yc: 118, S: 72, t: 0.125 } };
const LAY = { ud: { name: '[0]₈', a: [0, 0, 0, 0, 0, 0, 0, 0] }, cp: { name: '[0/90]₂ₛ', a: [0, 90, 0, 90, 90, 0, 90, 0] }, qi: { name: '[0/±45/90]ₛ', a: [0, 45, -45, 90, 90, -45, 45, 0] }, ang: { name: '[±45]₂ₛ', a: [45, -45, 45, -45, -45, 45, -45, 45] } };
const WID = 25;   /* mm */
function Qbar(p, th, dmg) { const E1 = p.E1 * 1e3, E2 = p.E2 * 1e3 * (dmg ? 0.01 : 1), G = p.G12 * 1e3 * (dmg ? 0.01 : 1), v12 = p.v12, v21 = v12 * E2 / E1, d = 1 - v12 * v21;
  const Q11 = E1 / d, Q22 = E2 / d, Q12 = v12 * E2 / d, Q66 = G, c = Math.cos(th * D2R), s = Math.sin(th * D2R);
  return [[Q11 * c ** 4 + 2 * (Q12 + 2 * Q66) * s * s * c * c + Q22 * s ** 4, (Q11 + Q22 - 4 * Q66) * s * s * c * c + Q12 * (s ** 4 + c ** 4), (Q11 - Q12 - 2 * Q66) * s * c ** 3 + (Q12 - Q22 + 2 * Q66) * s ** 3 * c],
    [0, Q11 * s ** 4 + 2 * (Q12 + 2 * Q66) * s * s * c * c + Q22 * c ** 4, (Q11 - Q12 - 2 * Q66) * s ** 3 * c + (Q12 - Q22 + 2 * Q66) * s * c ** 3],
    [0, 0, (Q11 + Q22 - 2 * Q12 - 2 * Q66) * s * s * c * c + Q66 * (s ** 4 + c ** 4)]].map((r, i, M) => r.map((v, j) => j < i ? M[j][i] : v)); }
function inv3(A) { const [a, b, c] = A[0], [d, e, f] = A[1], [g, h, i] = A[2], D = a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g);
  return [[(e * i - f * h) / D, (c * h - b * i) / D, (b * f - c * e) / D], [(f * g - d * i) / D, (a * i - c * g) / D, (c * d - a * f) / D], [(d * h - e * g) / D, (b * g - a * h) / D, (a * e - b * d) / D]]; }
/* progressive failure under N_x: returns the piecewise-linear path of [load N, eps_x, eps_y] and the failure events */
function laminate(p, angles, tply) {
  const n = angles.length, dmg = angles.map(() => false), path = [[0, 0, 0]], events = []; let N = 0, ex = 0, ey = 0;
  for (let stage = 0; stage < n + 1; stage++) {
    const A = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]; angles.forEach((a, k) => { const Q = Qbar(p, a, dmg[k]); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) A[i][j] += Q[i][j] * tply; });
    const a = inv3(A), e0 = [a[0][0], a[1][0], a[2][0]];   /* strain per unit N_x (N/mm) */
    /* the extra N_x at which each intact mode of each ply fails, given the stresses already in it */
    let best = Infinity, who = null;
    angles.forEach((ang, k) => { const c = Math.cos(ang * D2R), s = Math.sin(ang * D2R), Q = Qbar(p, ang, dmg[k]);
      const st = e => { const sx = Q[0][0] * e[0] + Q[0][1] * e[1] + Q[0][2] * e[2], sy = Q[1][0] * e[0] + Q[1][1] * e[1] + Q[1][2] * e[2], txy = Q[2][0] * e[0] + Q[2][1] * e[1] + Q[2][2] * e[2]; return [c * c * sx + s * s * sy + 2 * s * c * txy, s * s * sx + c * c * sy - 2 * s * c * txy, -s * c * sx + s * c * sy + (c * c - s * s) * txy]; };
      const now = st([ex, ey, 0]).map((v, i) => v), d = st(e0);   /* stresses are linear in the load within a stage */
      const lim = (v0, dv, T, C) => dv > 0 ? (T - v0) / dv : dv < 0 ? (-C - v0) / dv : Infinity;
      const f1 = lim(now[0], d[0], p.Xt, p.Xc); if (f1 < best) { best = f1; who = { k, mode: 'fibre' }; }
      if (!dmg[k]) { const f2 = lim(now[1], d[1], p.Yt, p.Yc), f3 = Math.min(lim(now[2], d[2], p.S, p.S), lim(now[2], d[2], p.S, p.S)); if (f2 < best) { best = f2; who = { k, mode: 'matrix' }; } if (Math.abs(d[2]) > 1e-12) { const f3b = (Math.sign(d[2]) * p.S - now[2]) / d[2]; if (f3b < best) { best = f3b; who = { k, mode: 'shear' }; } } } });
    best = Math.max(0, best); N += best; ex += e0[0] * best; ey += e0[1] * best; path.push([N, ex, ey]);
    events.push({ N, ex, ply: who.k, ang: angles[who.k], mode: who.mode });
    if (who.mode === 'fibre' || dmg.every(x => x)) break;
    /* plies at the same angle crack together */ angles.forEach((ang, k) => { if (ang === angles[who.k]) dmg[k] = true; });
    if (dmg.every(x => x)) { events[events.length - 1].last = true; break; }   /* every ply cracked: an angle-ply laminate has nothing left to carry the load */
  }
  return { path, events, E0: 1 / (laminateA(p, angles, tply)[0][0] * angles.length * tply), v0: -laminateA(p, angles, tply)[1][0] / laminateA(p, angles, tply)[0][0] };
}
function laminateA(p, angles, tply) { const A = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]; angles.forEach(a => { const Q = Qbar(p, a, false); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) A[i][j] += Q[i][j] * tply; }); return inv3(A); }
const at = (path, N) => { for (let i = 1; i < path.length; i++) if (N <= path[i][0] + 1e-9) { const f = (N - path[i - 1][0]) / (path[i][0] - path[i - 1][0] || 1); return [path[i - 1][1] + f * (path[i][1] - path[i - 1][1]), path[i - 1][2] + f * (path[i][2] - path[i - 1][2])]; } return null; };

function bench(roll) { const r = V.rng(V.h32('comp|' + roll)), dev = s => 1 + s * (r() - 0.5) * 2; return { roll, fE: dev(0.04), fE2: dev(0.06), fS: dev(0.08), fX: dev(0.07), t: 0.125 * dev(0.03), w: WID * dev(0.008) }; }
const ply = (B, m) => { const p = MAT[m]; return Object.assign({}, p, { E1: p.E1 * B.fE, E2: p.E2 * B.fE2, G12: p.G12 * B.fE2, Xt: p.Xt * B.fX, Xc: p.Xc * B.fX, Yt: p.Yt * B.fS, Yc: p.Yc * B.fS, S: p.S * B.fS }); };
function run(B, s) {
  const p = ply(B, s.m), ang = LAY[s.l].a, L = laminate(p, ang, B.t), Nf = L.path[L.path.length - 1][0], Pf = Nf * B.w / 1000, key = B.roll + '|tens|' + s.m + '|' + s.l;   /* kN */
  const step = [0.25, 0.5, 1, 2, 2.5, 5][[0.25, 0.5, 1, 2, 2.5, 5].findIndex(v => Pf / v <= 16)] || 5, rows = [];
  for (let P = 0; P < Pf - 1e-9; P += step) { const e = at(L.path, P / B.w * 1000); rows.push({ P: read(P, 0.002 + 0.001 * P, 0.01, key + '|P' + P), ex: Math.round(read(e[0] * 1e6, 3, 1, key + '|x' + P)), ey: Math.round(read(e[1] * 1e6, 3, 1, key + '|y' + P)) }); }
  const ef = at(L.path, Nf); rows.push({ P: read(Pf, 0.01 * Pf, 0.01, key + '|Pf'), ex: Math.round(read(ef[0] * 1e6, 8, 1, key + '|xf')), ey: Math.round(read(ef[1] * 1e6, 8, 1, key + '|yf')), fail: true });
  return { rows, L, w: Math.round(B.w * 100) / 100, t: Math.round(B.t * 8 * 1000) / 1000, m: s.m, l: s.l };
}
function solve(R) {
  const A = R.w * R.t, sg = R.rows.map(q => ({ s: q.P * 1000 / A, ex: q.ex, ey: q.ey }));
  const ch = sg.filter(q => q.ex >= 900 && q.ex <= 3100 && !R.rows[sg.indexOf(q)].fail); const pts = ch.length >= 2 ? ch : sg.slice(0, Math.min(4, sg.length - 1));
  const f = lsq(pts.map(q => [q.ex * 1e-6, q.s])), fv = lsq(pts.map(q => [q.ex, q.ey]));
  const ult = sg[sg.length - 1].s, kne = R.L.events.length > 1 ? R.L.events[0].N / R.t : null;
  return { A, sg, E: f.m / 1000, nu: -fv.m, ult, kne, ch: pts };
}
function draw(g, W, H, X) {
  const { K, s, B, t, MOB, recording, rec } = X, p = ply(B, s.m), ang = LAY[s.l].a, L = laminate(p, ang, B.t), Nf = L.path[L.path.length - 1][0];
  K.bg(W, H); const cx = W * (MOB ? 0.4 : 0.33), top = H * 0.08, bot = H * 0.92, cw = MOB ? 70 : 80;
  const f = recording ? Math.min(1, rec / 2.2) : 0, N = f * Nf, e = at(L.path, Math.min(N, Nf * 0.999)) || [0, 0], broke = recording && rec > 2.25;
  /* frame and grips */ g.fillStyle = '#3F444C'; g.fillRect(cx - 170, top, 30, bot - top); g.fillRect(cx + 140, top, 30, bot - top); g.fillRect(cx - 170, top, 340, 40); g.fillRect(cx - 170, bot - 40, 340, 40);
  const gl = e[0] * 6000, yT = top + 60 - gl, yB = bot - 60; g.fillStyle = '#5F7790'; g.fillRect(cx - 60, yT - 50, 120, 70); g.fillRect(cx - 60, yB - 20, 120, 70);
  /* coupon */ const cwid = cw * (1 + e[1] * 40); const cpTop = yT + 20, cpBot = yB - 20, mid = (cpTop + cpBot) / 2;
  const cg = g.createLinearGradient(cx - cwid / 2, 0, cx + cwid / 2, 0); cg.addColorStop(0, s.m === 'cf' ? '#1A1F26' : '#C9D3CB'); cg.addColorStop(0.5, s.m === 'cf' ? '#3A4350' : '#EEF3EC'); cg.addColorStop(1, s.m === 'cf' ? '#1A1F26' : '#C9D3CB'); g.fillStyle = cg;
  if (broke) { g.fillRect(cx - cwid / 2, cpTop, cwid, mid - cpTop - 6); g.fillRect(cx - cwid / 2, mid + 6, cwid, cpBot - mid - 6); g.strokeStyle = '#F5C46A'; g.lineWidth = 1; for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo(cx - cwid / 2 + i * cwid / 8, mid - 6); g.lineTo(cx - cwid / 2 + i * cwid / 8 + 4, mid - 16 - (i % 3) * 6); g.stroke(); } }
  else g.fillRect(cx - cwid / 2, cpTop, cwid, cpBot - cpTop);
  /* ply direction hatch on the surface ply */ g.save(); g.beginPath(); g.rect(cx - cwid / 2, cpTop, cwid, cpBot - cpTop); g.clip(); g.strokeStyle = s.m === 'cf' ? 'rgba(160,180,200,.18)' : 'rgba(80,110,90,.2)'; g.lineWidth = 1; const a0 = ang[0] * D2R; for (let k = -40; k < 40; k++) { const ox = cx + k * 8; g.beginPath(); g.moveTo(ox - Math.sin(a0) * 600, mid - Math.cos(a0) * 600); g.lineTo(ox + Math.sin(a0) * 600, mid + Math.cos(a0) * 600); g.stroke(); } g.restore();
  /* matrix cracks after first-ply failure */ const ev = L.events.filter(q => q.mode !== 'fibre' && q.N <= N); if (ev.length && !broke) { g.strokeStyle = 'rgba(245,196,106,.6)'; g.lineWidth = 1; for (let i = 0; i < 14; i++) { const yy = cpTop + 20 + i * (cpBot - cpTop - 40) / 14; g.beginPath(); g.moveTo(cx - cwid / 2 + 3, yy); g.lineTo(cx + cwid / 2 - 3, yy); g.stroke(); } }
  /* strain gauges */ g.fillStyle = '#C0392B'; g.fillRect(cx - 8, mid - 14, 16, 28); g.fillStyle = '#F5C46A'; g.fillRect(cx - 14, mid - 4, 28, 8);
  /* tabs */ g.fillStyle = '#8B6B3E'; g.fillRect(cx - cwid / 2 - 3, cpTop, cwid + 6, 32); g.fillRect(cx - cwid / 2 - 3, cpBot - 32, cwid + 6, 32);
  K.text(`${MAT[s.m].name} ${LAY[s.l].name}, ${WID} mm wide`, cx - 160, bot + 30 > H - 6 ? H - 8 : bot + 30, { size: 13 });
  const dx = MOB ? W * 0.62 : W * 0.66; K.lcd(dx, H * 0.18, MOB ? 250 : 260, num(N * B.w / 1000, 2) + ' kN', 'Load cell'); K.lcd(dx, H * 0.38, MOB ? 250 : 260, Math.round(e[0] * 1e6) + ' µε', 'Strain gauge, axial'); K.lcd(dx, H * 0.58, MOB ? 250 : 260, Math.round(e[1] * 1e6) + ' µε', 'Strain gauge, transverse');
  if (broke) K.text('Failed', dx, H * 0.78, { size: 22, c: '#F5A3A3' });
}

V.lab({
  key: 'comp', title: 'Composites Lab', heading: 'University lab experiment',
  intro: 'The tensile test of a laminate coupon from the B.Tech composite materials laboratory: back-to-back strain gauges, a load cell, and the coupon taken to failure. Compare your modulus, Poisson’s ratio and strength with classical lamination theory.',
  bench, benchText: B => `<span>Coupon <b>250 × ${WID} mm, 8 plies</b></span><span>Ply thickness <b>0.125 mm nominal</b></span><span>Test <b>ASTM D3039 style, 2 mm/min</b></span>`,
  exps: {
    tens: { guide: { setup: 'Choose the material and layup. Test all four layups to compare them.', take: 'Press Pull to failure and listen: matrix cracking ticks before the final break.' }, sfx: s => ({ loop: 'hum', shape: u => [0.8, 0.2 + 0.6 * u], seq: s.l === 'ud' ? [[0.6, 'crack'], [0.8, 'crack']] : [[0.35, 'crack'], [0.55, 'crack'], [0.7, 'crack'], [0.82, 'crack']], end: 'snap' }),
      no: 1, short: 'Laminate tensile test', title: 'Tensile test of a composite laminate',
      aim: 'To find the longitudinal modulus, Poisson’s ratio and tensile strength of composite laminates in a tensile test, to observe the knee in the stress-strain curve when the off-axis plies crack, and to compare the results with classical lamination theory.',
      apparatus: ['Universal testing machine with a 50 kN load cell and wedge grips', 'Coupons 250 mm × 25 mm with bonded glass/epoxy end tabs, 8 plies', 'Back-to-back axial and transverse strain gauges with a strain indicator (1 µε)', 'Micrometer for the coupon thickness and width'],
      theory: ['Each ply has the reduced stiffness Q in its own axes; rotated to the laminate axes it becomes Q̄(θ). For a symmetric laminate under N_x alone:', { f: 'A = Σ Q̄_k t_k,   ε⁰ = A⁻¹ N,   E_x = 1/(h a₁₁),   ν_xy = −a₂₁/a₁₁' }, 'Ply stresses in the fibre axes are compared with the ply strengths (maximum stress criterion):', { f: '−X_c < σ₁ < X_t,   −Y_c < σ₂ < Y_t,   |τ₁₂| < S' }, 'When a ply cracks in its matrix its transverse and shear stiffness are dropped (ply discount) and the remaining plies carry the load: the stress-strain curve shows a knee. Failure is when a ply’s fibres break.', 'From the test, with the chord between 1000 and 3000 µε:', { f: 'σ = P/(w h),   E_x = Δσ/Δε_x,   ν_xy = −Δε_y/Δε_x' }],
      procedure: ['Measure the width and thickness of the coupon at three places.', 'Fit the coupon in the wedge grips and zero the strain indicator.', 'Load at 2 mm/min, reading the load and both strains at steady load increments.', 'Listen for cracking and watch for the knee in the curve.', 'Continue to failure and note the failure load and the failure mode.', 'Plot stress against axial strain; work out E_x and ν_xy from the chord and compare with lamination theory.'],
      viva: [['Why do cross-ply laminates show a knee?', 'The 90° plies crack in their matrix at a low strain (about Y_t/E_2); after that only the 0° plies carry the load, so the laminate becomes less stiff.'], ['Why are end tabs bonded on?', 'Wedge grips would crush the fibres; the tabs spread the gripping load and move the failure into the gauge length.'], ['Why is the [±45] laminate so much weaker and softer?', 'Its fibres are at 45° to the load, so the plies are loaded largely in shear, which the matrix carries.'], ['Why are the gauges back to back?', 'Averaging the two faces cancels any bending from slight misalignment in the grips.'], ['What does a quasi-isotropic laminate give you?', 'The same in-plane stiffness in every direction, at the cost of a lower stiffness than a unidirectional laminate along the fibres.']],
      controls: [{ id: 'm', type: 'seg', label: 'Material', opts: [['cf', 'Graphite/epoxy'], ['gf', 'Glass/epoxy']], def: 'cf' }, { id: 'l', type: 'seg', label: 'Layup', opts: Object.entries(LAY).map(([k, v]) => [k, v.name]), def: 'cp' }],
      button: 'Pull to failure', taken: 'Coupon tested to failure.', recordMs: 2600, hint: 'Choose the material and layup, then pull the coupon to failure.', rigCaption: 'The coupon in the grips',
      live: (B, s) => { const L = laminate(ply(B, s.m), LAY[s.l].a, B.t); return { label: 'Predicted', value: num(L.path[L.path.length - 1][0] * B.w / 1000, 1) + ' kN', sub: 'failure load by CLT', state: 'Ready' }; },
      run, solve, label: s => `${s.m === 'cf' ? 'Graphite' : 'Glass'} ${LAY[s.l].name}`,
      table(R, Q, { c, f }) { return { head: ['Load P (kN)', 'ε_x (µε)', 'ε_y (µε)', 'Stress σ_x (MPa)'], rows: R.rows.map((q, i) => [f(q.P, 2) + (q.fail ? ' (failure)' : ''), q.ex, q.ey, c(Q.sg[i].s, 1)]), hl: R.rows.length - 1,
        caption: `Coupon ${num(R.w, 2)} mm wide, ${num(R.t, 3)} mm thick (micrometer). Strains are the average of the back-to-back gauges.` }; },
      results: (R, Q, { H }) => { const th = R.L, Pt = th.path; return [['Modulus E_x', H(num(Q.E, 1) + ' GPa'), `lamination theory ${num(th.E0 * 1e-3 / 1, 1)} GPa`.replace('NaN', '–')], ['Poisson’s ratio ν_xy', H(num(Q.nu, 3)), `theory ${num(th.v0, 3)}`], ['Strength', H(num(Q.ult, 0) + ' MPa'), `theory ${num(Pt[Pt.length - 1][0] / R.t, 0)} MPa`], ['First-ply failure', th.events.length > 1 ? H(num(th.events[0].N / R.t, 0) + ' MPa') : 'with final failure', th.events.length > 1 ? `${th.events[0].ang}° plies, ${th.events[0].mode}` : '']]; },
      asks(R, Q) { const out = [{ k: 's', q: 'Failure stress', u: 'MPa, P_max / (w h)', a: Q.ult, rel: 0.01, hint: 'σ = P × 1000 / (width × thickness), with P in kN and dimensions in mm.' },
        { k: 'E', q: 'Modulus E_x', u: 'GPa, chord between 1000 and 3000 µε', a: Q.E, rel: 0.04, hint: 'Fit σ against ε_x for the readings between 1000 and 3000 µε (or the first readings if there are none); the slope in MPa per unit strain / 1000 is GPa.' },
        { k: 'nu', q: 'Poisson’s ratio ν_xy', u: 'same readings', a: Q.nu, rel: 0.06, abs: 0.01, hint: 'ν_xy = −Δε_y/Δε_x over the same chord.' }];
        out.push({ k: 'Et', q: 'E_x from lamination theory', u: 'GPa, with the nominal ply values in the theory section', a: R.L.E0 * 1e-3, rel: 0.06, hint: 'Build A = Σ Q̄ t for the layup and take E_x = 1/(h a₁₁); the lab uses your bench’s ply values, so expect a few percent from the handbook values.' }); return out; },
      graphs(R, Q, { all }) { if (!R) return [{ h: 'Stress against strain', xl: 'ε (µε)', yl: 'σ (MPa)', s: [], xr: [0, 10000], yr: [0, 1000] }, { h: 'Laminates compared', xl: 'ε_x (µε)', yl: 'σ_x (MPa)', s: [], xr: [0, 10000], yr: [0, 1000] }];
        const th = R.L.path.map(p => [p[1] * 1e6, p[0] / R.t]), cols = [COL().you, COL().mdl, COL().amb, COL().pub, COL().vio, '#8796A8', '#2A9D8F', '#E76F51'];
        return [{ h: `Stress against strain · ${R.m === 'cf' ? 'graphite' : 'glass'} ${LAY[R.l].name}`, xl: 'Strain (µε)', yl: 'Stress σ_x (MPa)', x0: 1, y0: 1, legB: true, legR: true, s: [{ k: 'line', c: COL().th, w: 1.4, dash: [5, 4], p: th, lab: 'Lamination theory, ply discount' }, { k: 'pt', c: COL().you, p: Q.sg.map(q => [q.ex, q.s]), lab: 'Axial gauge' }, { k: 'sq', c: COL().amb, p: Q.sg.map(q => [q.ey, q.s]), lab: 'Transverse gauge' }], cap: 'The theory line bends at each ply failure. Cross-ply and quasi-isotropic coupons show the knee where the 90° plies crack.' },
          { h: 'Your laminates compared', xl: 'Axial strain ε_x (µε)', yl: 'Stress σ_x (MPa)', x0: 1, y0: 1, legB: true, legR: true, s: all.map((o, i) => ({ k: 'line', c: cols[i % cols.length], w: 1.6, p: o.Q.sg.map(q => [q.ex, q.s]), lab: `${o.s.m === 'cf' ? 'Graphite' : 'Glass'} ${LAY[o.s.l].name}` })), cap: 'Test the four layups to see how the fibre directions trade stiffness and strength.' }]; },
      record: (R, Q) => ({ calc: [`Area = ${num(R.w, 2)} × ${num(R.t, 3)} = ${num(Q.A, 3)} mm².`, `Chord fit over ${Q.ch.length} readings: E_x = ${num(Q.E, 2)} GPa, ν_xy = ${num(Q.nu, 4)}.`, `Failure stress = ${num(R.rows[R.rows.length - 1].P, 2)} kN / ${num(Q.A, 3)} mm² = ${num(Q.ult, 1)} MPa.`, `Lamination theory (bench ply values): E_x = ${num(R.L.E0 * 1e-3, 2)} GPa, ν_xy = ${num(R.L.v0, 3)}; ply failures: ${R.L.events.map(e => `${e.ang}° ${e.mode} at ${num(e.N / R.t, 0)} MPa`).join('; ')}.`],
        result: [`${MAT[R.m].name} ${PLAIN(LAY[R.l].name)}: E_x = ${num(Q.E, 1)} GPa, ν_xy = ${num(Q.nu, 3)}, strength ${num(Q.ult, 0)} MPa.`], conclusion: ['The measured modulus and Poisson’s ratio agree with classical lamination theory.', 'Laminates with off-axis plies show a knee when those plies crack, and fail when the 0° fibres break.'], errors: ['Thickness variation along the coupon.', 'Slight misalignment in the grips, averaged by back-to-back gauges.', 'Real ply failure is progressive; the ply-discount model drops the cracked plies at once.'] }) }
  },
  checks() { const out = [], p = MAT.cf; const L = laminate(p, LAY.ud.a, 0.125), Lc = laminate(p, LAY.cp.a, 0.125), Lq = laminate(p, LAY.qi.a, 0.125);
    out.push(['[0]₈: E_x equals E₁', '181.0 GPa', num(L.E0 / 1000, 1) + ' GPa', 'rule of mixtures limit']); out.push(['[0]₈: strength equals X_t', '1500 MPa', num(L.path[L.path.length - 1][0] / 1, 0) + ' MPa', 'maximum stress']);
    out.push(['[0/90]₂ₛ: E_x', '≈ (E₁ + E₂)/2 = 95.7 GPa', num(Lc.E0 / 1000, 1) + ' GPa', 'Kaw §4.4 (slightly above, Poisson coupling)']); out.push(['[0/90]₂ₛ first-ply failure (90° plies)', 'ε ≈ Y_t/E₂ = 3880 µε', num(Lc.events[0].ex * 1e6, 0) + ' µε', 'maximum stress, 90° ply']);
    const Lq90 = laminate(p, LAY.qi.a.map(a => a + 90), 0.125), Lq22 = laminate(p, LAY.qi.a.map(a => a + 22.5), 0.125); out.push(['Quasi-isotropic: same E in every direction (0°, 22.5°, 90°)', 'equal', `${num(Lq.E0 / 1000, 2)}, ${num(Lq22.E0 / 1000, 2)}, ${num(Lq90.E0 / 1000, 2)} GPa`, 'in-plane isotropy of [0/±45/90]ₛ']);
    return out; },
  checkNote: 'The lamination theory is checked against limiting cases and textbook results for graphite/epoxy T300/5208 (Kaw, Mechanics of Composite Materials).'
});
const PLAIN = V.PLAIN; function COL() { return V.COL; }
V.labs[V.labs.length - 1].exps.tens.draw = draw;
})();
