/* Truss lab: the university experiment. Member forces in a pin-jointed Pratt truss from strain gauges, against the method
   of joints, for a load hung at each lower joint in turn. Built on the lab kit (labkit.js). */
(function () {
'use strict';
const V = window.VLK, { num, read, lsq0 } = V;
const P = 300, Hh = 300, E = 69000, A = 12.7 * 3.18;   /* mm, MPa, mm² */
const NODES = { L0: [0, 0], L1: [P, 0], L2: [2 * P, 0], L3: [3 * P, 0], L4: [4 * P, 0], U1: [P, Hh], U2: [2 * P, Hh], U3: [3 * P, Hh] };
const MEM = [['L0', 'L1'], ['L1', 'L2'], ['L2', 'L3'], ['L3', 'L4'], ['U1', 'U2'], ['U2', 'U3'], ['L0', 'U1'], ['U3', 'L4'], ['L1', 'U1'], ['L2', 'U2'], ['L3', 'U3'], ['U1', 'L2'], ['U3', 'L2']];
const GAUGED = [1, 4, 6, 8, 9, 11];   /* indices into MEM */
const KEYS = Object.keys(NODES), name = m => MEM[m][0] + MEM[m][1];
const LOADS = [0, 100, 200, 300, 400, 500];
/* direct stiffness: forces in N for a downward load W at node j; joint rigidity factors stiffen some members slightly */
function solve2d(j, W, kf) {
  const n = KEYS.length, K = Array.from({ length: 2 * n }, () => new Float64Array(2 * n)), F = new Float64Array(2 * n);
  MEM.forEach(([a, b], m) => { const ia = KEYS.indexOf(a), ib = KEYS.indexOf(b), [xa, ya] = NODES[a], [xb, yb] = NODES[b], L = Math.hypot(xb - xa, yb - ya), c = (xb - xa) / L, s = (yb - ya) / L, k = E * A / L * (kf ? kf[m] : 1);
    const dofs = [2 * ia, 2 * ia + 1, 2 * ib, 2 * ib + 1], v = [-c, -s, c, s]; for (let p = 0; p < 4; p++) for (let q = 0; q < 4; q++) K[dofs[p]][dofs[q]] += k * v[p] * v[q]; });
  F[2 * KEYS.indexOf(j) + 1] = -W; const fixed = [0, 1, 2 * KEYS.indexOf('L4') + 1], free = [...Array(2 * n).keys()].filter(d => !fixed.includes(d));
  const M = free.map(r => free.map(c => K[r][c])), b = free.map(r => F[r]), N = free.length;
  for (let i = 0; i < N; i++) { let p = i; for (let r = i + 1; r < N; r++) if (Math.abs(M[r][i]) > Math.abs(M[p][i])) p = r; [M[i], M[p]] = [M[p], M[i]]; [b[i], b[p]] = [b[p], b[i]];
    for (let r = i + 1; r < N; r++) { const f = M[r][i] / M[i][i]; for (let c = i; c < N; c++) M[r][c] -= f * M[i][c]; b[r] -= f * b[i]; } }
  const x = new Array(N).fill(0); for (let i = N - 1; i >= 0; i--) { let s = b[i]; for (let c = i + 1; c < N; c++) s -= M[i][c] * x[c]; x[i] = s / M[i][i]; }
  const u = new Float64Array(2 * n); free.forEach((d, i) => u[d] = x[i]);
  const f = MEM.map(([a, b], m) => { const ia = KEYS.indexOf(a), ib = KEYS.indexOf(b), [xa, ya] = NODES[a], [xb, yb] = NODES[b], L = Math.hypot(xb - xa, yb - ya), c = (xb - xa) / L, s = (yb - ya) / L; return E * A / L * (kf ? kf[m] : 1) * ((u[2 * ib] - u[2 * ia]) * c + (u[2 * ib + 1] - u[2 * ia + 1]) * s); });
  return { f, u };
}
function bench(roll) { const r = V.rng(V.h32('truss|' + roll)), dev = s => 1 + s * (r() - 0.5) * 2; return { roll, kf: MEM.map(() => dev(0.06)), gf: MEM.map(() => dev(0.012)), z: MEM.map(() => Math.round(40 * (r() - 0.5))), dz: +(2 + 6 * r()).toFixed(2), fE: dev(0.02) }; }
function run(B, s) { const key = B.roll + '|tr|' + s.j, unit = solve2d(s.j, 1, B.kf), d = -unit.u[2 * KEYS.indexOf('L2') + 1];
  const rows = LOADS.map(W => ({ W, e: GAUGED.map(m => Math.round(read(B.z[m] + unit.f[m] * W / (E * B.fE * A) * 1e6 * B.gf[m], 0.8, 1, key + '|' + m + '|' + W))), d: read(B.dz + d * W / B.fE, 0.004, 0.01, key + '|d' + W) }));
  return { rows, j: s.j }; }
function solve(R) { const th = solve2d(R.j, 1).f, z = R.rows[0].e, out = GAUGED.map((m, i) => { const P = R.rows.map(q => [q.W, (q.e[i] - z[i]) * 1e-6 * E * A]); const k = lsq0(P); return { m, k, th: th[m], diff: th[m] ? (k / th[m] - 1) * 100 : 0, F500: P[P.length - 1][1] }; });
  return { out, th, dk: lsq0(R.rows.map(q => [q.W, q.d - R.rows[0].d])) }; }

function draw(g, W, H, X) {
  const { K, s, B, t, MOB } = X; K.bg(W, H); const sc = (W * (MOB ? 0.82 : 0.66)) / (4 * P), ox = W * (MOB ? 0.09 : 0.06), oy = H * 0.68, Wl = s.w, res = solve2d(s.j, 1, B.kf), ex = 60;
  const xy = k => [ox + NODES[k][0] * sc + res.u[2 * KEYS.indexOf(k)] * Wl * ex * sc, oy - NODES[k][1] * sc - res.u[2 * KEYS.indexOf(k) + 1] * Wl * ex * sc];
  const fmax = Math.max(...res.f.map(Math.abs)) * 500;
  MEM.forEach(([a, b], m) => { const [x1, y1] = xy(a), [x2, y2] = xy(b), f = res.f[m] * Wl, c = f > 0 ? `rgba(80,160,240,${0.35 + 0.65 * Math.abs(f) / fmax})` : `rgba(245,140,70,${0.35 + 0.65 * Math.abs(f) / fmax})`;
    g.strokeStyle = Math.abs(f) < 0.5 ? '#6E89A3' : c; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
    if (GAUGED.includes(m)) { const mx = (x1 + x2) / 2, my = (y1 + y2) / 2, an = Math.atan2(y2 - y1, x2 - x1); g.save(); g.translate(mx, my); g.rotate(an); g.fillStyle = '#E03A3A'; g.fillRect(-9, -5, 18, 10); g.restore(); K.text(name(m), mx + 10, my - 10, { size: 12, c: '#F5C46A' }); } });
  KEYS.forEach(k => { const [x, y] = xy(k); g.fillStyle = '#C9D6E2'; g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill(); K.text(k, x - 8, y + (k[0] === 'L' ? 26 : -14), { size: 12, c: '#9FB6CC' }); });
  /* supports */ const [x0, y0] = xy('L0'), [x4, y4] = xy('L4'); g.fillStyle = '#5F7790'; g.beginPath(); g.moveTo(x0, y0 + 6); g.lineTo(x0 - 16, y0 + 32); g.lineTo(x0 + 16, y0 + 32); g.fill(); g.beginPath(); g.moveTo(x4, y4 + 6); g.lineTo(x4 - 16, y4 + 26); g.lineTo(x4 + 16, y4 + 26); g.fill(); [x4 - 10, x4, x4 + 10].forEach(xx => { g.beginPath(); g.arc(xx, y4 + 31, 4, 0, 7); g.fill(); });
  const [jx, jy] = xy(s.j); K.weights(jx, jy + 6, Math.round(Wl / 100) * 2);
  K.text('Tension blue, compression orange · strain gauges red · deflection drawn 60 times larger', 14, H - 14, { size: 13, c: '#7F9BB6' });
  if (!MOB) { const sel = GAUGED.map(m => `${name(m)}: ${Math.round(B.z[m] + res.f[m] * Wl / (E * A) * 1e6)} µε`); sel.forEach((t2, i) => K.text(t2, W * 0.78, H * 0.14 + i * 26, { size: 14, c: '#DCE8F3' })); K.text('Strain indicator', W * 0.78, H * 0.1, { size: 12 }); }
}

V.lab({
  key: 'truss', title: 'Truss Lab', heading: 'University lab experiment',
  intro: 'The strain-gauged truss of the B.Tech structures laboratory: hang a load at a lower joint, read the strain gauges on six members, and compare the member forces with the method of joints.',
  bench, benchText: () => `<span>Pratt truss <b>4 panels × 300 mm, 300 mm deep</b></span><span>Members <b>aluminium 12.7 × 3.18 mm, E = 69 GPa</b></span><span>Gauges <b>back-to-back pairs, 1 µε</b></span>`,
  exps: {
    forces: { guide: { setup: 'Choose the joint to load. Later, load the other two joints to fill the comparison graph.', watch: 'Members in tension are blue and in compression orange; the red patches are the strain gauges.' }, sfx: { seq: [[0.08, 'clunk'], [0.25, 'clunk'], [0.42, 'clunk'], [0.59, 'clunk'], [0.76, 'clunk']], end: 'beep', change: { w: 'clunk' } },
      no: 1, short: 'Member forces by strain gauges', title: 'Forces in the members of a pin-jointed truss',
      aim: 'To find the forces in the members of a Pratt truss from strain-gauge readings for a load at each lower joint, and to compare them with the forces found by the method of joints.',
      apparatus: ['Pratt truss of aluminium flat bar (12.7 × 3.18 mm, E = 69 GPa), 4 panels of 300 mm, 300 mm deep, pinned at L0 and on rollers at L4', 'Back-to-back strain gauge pairs on six members, strain indicator reading to 1 µε', 'Load hanger and 50 N weights, up to 500 N', 'Dial gauge (0.01 mm) under L2'],
      theory: ['In a pin-jointed truss each member carries only an axial force. A strain gauge pair on the member gives', { f: 'F = E A ε' }, 'The method of joints: at every joint the member forces and the external loads are in equilibrium,', { f: 'ΣF_x = 0,   ΣF_y = 0' }, 'starting at a joint with only two unknown forces. For a statically determinate truss, m + r = 2j (13 + 3 = 2 × 8 here).', 'Back-to-back gauges average out any bending of the member caused by the gusset plates, so the reading is the axial strain.'],
      procedure: ['Hang the empty hanger at the chosen joint and zero the strain indicator.', 'Add the load in steps of 100 N up to 500 N, reading every gauge and the dial gauge at each step.', 'Repeat with the load at the other lower joints.', 'Work out the force in each gauged member from the slope of strain against load.', 'Work out the forces by the method of joints and compare.'],
      viva: [['Why does the vertical L2U2 read almost nothing wherever the load hangs?', 'At joint U2 the only members are the two top-chord bars, both horizontal, and the vertical. With no load at U2, vertical equilibrium there leaves the vertical with zero force: it is a zero-force member for any load on the lower joints.'], ['When does the vertical L1U1 carry load?', 'Only when the load hangs at L1: joint L1 has two horizontal bars and the vertical, so the vertical must carry the whole load hung there, and nothing otherwise.'], ['Why do the measured forces differ slightly from the method of joints?', 'Real joints are bolted gusset plates, not frictionless pins, so they carry some moment; the bars also differ slightly in area and modulus.'], ['Why fit the slope of strain against load instead of using one reading?', 'The slope ignores the zero offset of each gauge and averages out the reading scatter.'], ['Which members would buckle first if the load were increased?', 'The most heavily loaded compression members, the end posts and the top chord, especially the longest of them.']],
      controls: [{ id: 'j', type: 'seg', label: 'Load at joint', opts: [['L1', 'L1'], ['L2', 'L2 (mid-span)'], ['L3', 'L3']], def: 'L2' }, { id: 'w', type: 'range', label: 'Load on the hanger (to watch)', min: 0, max: 500, step: 50, def: 300, live: true, fmt: v => v + ' N' }],
      runKeys: ['j'], button: 'Load and read the gauges', taken: 'Strain readings recorded at six loads.', recordMs: 1100,
      live: (B, s) => ({ label: 'Load', value: s.w + ' N', sub: `at ${s.j}`, state: 'Steady' }),
      run, solve, label: s => `load at ${s.j}`,
      table(R, Q, { f }) { return { head: ['Load W (N)', ...GAUGED.map(m => name(m) + ' (µε)'), 'Dial L2 (mm)'], rows: R.rows.map(q => [q.W, ...q.e, f(q.d, 2)]), hl: 5, caption: 'Strain indicator readings (the first row is the zero with the empty hanger). E A = ' + num(E * A / 1000, 1) + ' kN for every member.' }; },
      results: (R, Q, { H }) => { const big = Q.out.slice().sort((a, b) => Math.abs(b.th) - Math.abs(a.th))[0]; return [['Most loaded gauged member', name(big.m), `${big.th > 0 ? 'tension' : 'compression'}, ${num(big.th, 3)} W by joints`], ['Its measured force per newton', H(num(big.k, 3)), `difference ${H(num(big.diff, 1))}%`], ['Largest difference', H(num(Math.max(...Q.out.filter(o => Math.abs(o.th) > 0.05).map(o => Math.abs(o.diff))), 1) + '%'), 'over the loaded members'], ['Mid-span deflection', H(num(Q.dk * 500, 3) + ' mm'), 'at 500 N']]; },
      asks(R, Q) { const o = Q.out.find(o => o.m === 11), v = Q.out.find(o => o.m === 1); return [
        { k: 'F', q: `Force in diagonal ${name(11)} at 500 N`, u: 'N, tension positive, from the strain', a: o.F500, rel: 0.02, abs: 3, hint: 'F = E A (ε − ε₀) with E A = 69 000 × 40.39 N and ε in strain (µε × 10⁻⁶).' },
        { k: 'T', q: `Force in ${name(11)} by the method of joints, at 500 N`, u: 'N', a: o.th * 500, rel: 0.01, abs: 2, hint: 'Find the reactions, then solve joint L0, then U1: the diagonal is at 45°.' },
        { k: 'B', q: `Force in bottom chord ${name(1)} by the method of joints, at 500 N`, u: 'N', a: v.th * 500, rel: 0.01, abs: 2, hint: 'Take moments about U1 for the part of the truss to the left of a section through panel L1–L2 (method of sections).' }]; },
      graphs(R, Q, { all }) { if (!R) return [{ h: 'Member force against load', xl: 'W (N)', yl: 'F (N)', s: [], xr: [0, 500], yr: [-500, 500] }, { h: 'Measured against theory', xl: 'F joints', yl: 'F measured', s: [], xr: [-500, 500], yr: [-500, 500] }];
        const cols = [COL().you, COL().mdl, COL().amb, COL().pub, COL().vio, '#2A9D8F'], s1 = [];
        Q.out.forEach((o, i) => { s1.push({ k: 'line', c: cols[i], w: 1.2, dash: [5, 4], p: [[0, 0], [500, o.th * 500]] }, { k: 'pt', c: cols[i], p: R.rows.map(q => [q.W, (q.e[i] - R.rows[0].e[i]) * 1e-6 * E * A]), lab: name(o.m) }); });
        const pts = all.flatMap(a => a.Q.out.map(o => [o.th * 500, o.F500])); return [{ h: `Member force against load · load at ${R.j}`, xl: 'Load W (N)', yl: 'Member force F (N), tension +', zero: true, legB: false, s: s1, cap: 'Points from your strain gauges, dashed lines from the method of joints. The lines go through the origin because the truss is linear.' },
          { h: 'Measured force against the method of joints (500 N)', xl: 'Force by the method of joints (N)', yl: 'Measured force (N)', xr: [-420, 420], yr: [-420, 420], zero: true, zx: true, legB: true, legR: true, s: [{ k: 'line', c: COL().th, w: 1.2, dash: [5, 4], p: [[-420, -420], [420, 420]], lab: 'Perfect agreement' }, { k: 'pt', c: COL().you, p: pts, lab: 'Your gauged members, all load positions' }], cap: 'Load every joint in turn to fill this plot. Points off the line show the effect of the gusset joints.' }]; },
      record: (R, Q) => ({ calc: Q.out.map(o => `${name(o.m)}: slope ${num(o.k, 4)} N/N measured, ${num(o.th, 4)} N/N by joints (${num(o.diff, 1)}%).`), result: [`With 500 N at ${R.j}, the measured member forces agree with the method of joints within ${num(Math.max(...Q.out.filter(o => Math.abs(o.th) > 0.05).map(o => Math.abs(o.diff))), 1)}% for the loaded members.`],
        conclusion: ['The truss behaves as a pin-jointed structure: members carry axial forces given by joint equilibrium.', 'Small differences come from the gusset joints and member tolerances.'], errors: ['Gauge factor tolerance and temperature drift.', 'Joint rigidity at the gusset plates.', 'Small misalignment of the hanger.'] }) }
  },
  checks() { const out = [], r = solve2d('L2', 1).f;
    out.push(['End post L0U1, load W at L2', '−0.7071 W', num(r[6], 4) + ' W', 'method of joints at L0']);
    out.push(['Bottom chord L0L1, load W at L2', '0.5000 W', num(r[0], 4) + ' W', 'method of joints at L0']);
    out.push(['Top chord U1U2, load W at L2', '−1.0000 W', num(r[4], 4) + ' W', 'method of sections, moment about L2']);
    out.push(['Determinacy: m + r = 2j', '16', String(MEM.length + 3), '13 members, 3 reactions, 8 joints']);
    return out; },
  checkNote: 'The stiffness solver used for the readings gives the method-of-joints forces exactly when the joints are pins.'
});
function COL() { return V.COL; }
V.labs[V.labs.length - 1].exps.forces.draw = draw;
})();
