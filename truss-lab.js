/* Vyadh Truss Lab: editor, drawing, tables, checks and lab record. The solver is in truss-core.js (window.VTruss). */
(function () {
  'use strict';
  const T = window.VTruss, $ = id => document.getElementById(id);
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const FONT = 'Archivo, system-ui, -apple-system, "Segoe UI", sans-serif';
  const n = (v, d) => (v == null || !isFinite(v)) ? '–' : Number(v).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
  const MATS = {
    steel: { name: 'Structural steel', E: 200e9, fy: 250e6, rho: 7850 },
    al6061: { name: 'Aluminium 6061-T6', E: 68.9e9, fy: 276e6, rho: 2700 },
    al2024: { name: 'Aluminium 2024-T3', E: 73.1e9, fy: 345e6, rho: 2780 }
  };
  const SUPS = { '': 'Free', pin: 'Pin', ry: 'Roller, vertical reaction', rx: 'Roller, horizontal reaction' };

  /* ---------- presets (metres, kN) ---------- */
  function pratt() {
    const nP = 6, w = 3, h = 3, nodes = [], mem = [];
    for (let k = 0; k <= nP; k++) nodes.push({ x: k * w, y: 0, sup: k === 0 ? 'pin' : k === nP ? 'ry' : '', fx: 0, fy: k > 0 && k < nP ? -20 : 0 });
    for (let k = 1; k < nP; k++) nodes.push({ x: k * w, y: h, sup: '', fx: 0, fy: 0 });
    const B = k => k, Tp = k => nP + k;
    for (let k = 0; k < nP; k++) mem.push({ a: B(k), b: B(k + 1) });
    for (let k = 1; k < nP - 1; k++) mem.push({ a: Tp(k), b: Tp(k + 1) });
    mem.push({ a: B(0), b: Tp(1) }, { a: B(nP), b: Tp(nP - 1) });
    for (let k = 1; k < nP; k++) mem.push({ a: B(k), b: Tp(k) });
    for (let k = 1; k < nP - 1; k++) mem.push(k < nP / 2 ? { a: Tp(k), b: B(k + 1) } : { a: B(k), b: Tp(k + 1) });
    return { name: 'Pratt bridge truss', nodes, members: mem, D: 100, t: 5, mat: 'steel' };
  }
  function warren() {
    const nP = 4, w = 4, h = 3.46, nodes = [], mem = [];
    for (let k = 0; k <= nP; k++) nodes.push({ x: k * w, y: 0, sup: k === 0 ? 'pin' : k === nP ? 'ry' : '', fx: 0, fy: 0 });
    for (let k = 0; k < nP; k++) nodes.push({ x: k * w + w / 2, y: h, sup: '', fx: 0, fy: -25 });
    for (let k = 0; k < nP; k++) mem.push({ a: k, b: k + 1 });
    for (let k = 0; k < nP - 1; k++) mem.push({ a: nP + 1 + k, b: nP + 2 + k });
    for (let k = 0; k < nP; k++) mem.push({ a: k, b: nP + 1 + k }, { a: nP + 1 + k, b: k + 1 });
    return { name: 'Warren truss', nodes, members: mem, D: 100, t: 5, mat: 'steel' };
  }
  function roof() {
    const nodes = [
      { x: 0, y: 0, sup: 'pin', fx: 0, fy: -5 }, { x: 3, y: 0 }, { x: 6, y: 0 }, { x: 9, y: 0 }, { x: 12, y: 0, sup: 'ry', fx: 0, fy: -5 },
      { x: 3, y: 1.5, fy: -10 }, { x: 6, y: 3, fy: -10 }, { x: 9, y: 1.5, fy: -10 }].map(p => Object.assign({ sup: '', fx: 0, fy: 0 }, p));
    const mem = [[0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 4], [1, 5], [2, 6], [3, 7], [5, 2], [7, 2]].map(([a, b]) => ({ a, b }));
    return { name: 'Howe roof truss', nodes, members: mem, D: 60, t: 4, mat: 'steel' };
  }
  function crane() {
    const nodes = [{ x: 0, y: 2, sup: 'pin' }, { x: 2, y: 2 }, { x: 4, y: 2 }, { x: 6, y: 2 }, { x: 0, y: 0.8, sup: 'pin' }, { x: 2, y: 0.8 }, { x: 4, y: 0.8 }, { x: 6, y: 0.8, fy: -15 }].map(p => Object.assign({ sup: '', fx: 0, fy: 0 }, p));
    const mem = [[0, 1], [1, 2], [2, 3], [4, 5], [5, 6], [6, 7], [1, 5], [2, 6], [3, 7], [4, 1], [5, 2], [6, 3]].map(([a, b]) => ({ a, b }));
    return { name: 'cantilever jib', nodes, members: mem, D: 60, t: 4, mat: 'al6061' };
  }
  const PRESETS = { pratt, warren, roof, crane };

  /* ---------- state ---------- */
  let M = null, R = null, sel = null, mode = 'select', pend = null, anim = 1, animT0 = 0, dscale = 1, showF = true, preset = 'pratt', view = null, drag = null;
  function load(k) { const p = PRESETS[k](); preset = k; M = { nodes: p.nodes, members: p.members }; S.D = p.D; S.t = p.t; S.mat = p.mat; S.lf = 1; sel = null; pend = null; view = null; toControls(); solve(true); }
  const S = { D: 100, t: 5, mat: 'steel', lf: 1 };
  function model() {
    const m = MATS[S.mat], sec = T.tube(S.D / 1000, Math.min(S.t, S.D / 2) / 1000);
    return { E: m.E, fy: m.fy, A: sec.A, I: sec.I, nodes: M.nodes.map(p => ({ x: p.x, y: p.y, sx: p.sup === 'pin' || p.sup === 'rx', sy: p.sup === 'pin' || p.sup === 'ry', px: (p.fx || 0) * 1000 * S.lf, py: (p.fy || 0) * 1000 * S.lf })), members: M.members };
  }
  function solve(animate) {
    const md = model(); R = T.solve(md); R.md = md;
    R.J = R.det.degree === 0 && R.ok ? T.joints(md) : null;
    if (animate && !RM) { anim = 0; animT0 = performance.now(); requestAnimationFrame(tick); } else anim = 1;
    outputs(); table(); checks(); selPanel(); draw(); window.dispatchEvent(new Event('truss-change'));
  }

  /* ---------- controls ---------- */
  const SL = [
    { k: 'D', label: 'Tube outer diameter', min: 16, max: 250, step: 1, f: v => n(v, 0) + ' mm' },
    { k: 't', label: 'Wall thickness', min: 1, max: 25, step: 0.5, f: v => n(v, 1) + ' mm' },
    { k: 'lf', label: 'Load factor', min: 0.1, max: 4, step: 0.05, f: v => n(v, 2) + '×', help: 'Multiplies every load on the truss.' }
  ];
  $('sliders').innerHTML = SL.map(s => `<div class="sl"><label for="s_${s.k}">${s.label} <b id="v_${s.k}"></b></label><input id="s_${s.k}" type="range" min="${s.min}" max="${s.max}" step="${s.step}">${s.help ? `<small>${s.help}</small>` : ''}</div>`).join('');
  SL.forEach(s => $('s_' + s.k).addEventListener('input', e => { S[s.k] = +e.target.value; if (s.k === 'D' && S.t > S.D / 2) S.t = Math.floor(S.D / 2); if (s.k === 't' && S.t > S.D / 2) S.t = S.D / 2; toControls(); solve(false); }));
  function toControls() {
    SL.forEach(s => { $('s_' + s.k).value = S[s.k]; $('v_' + s.k).textContent = s.f(S[s.k]); });
    document.querySelectorAll('#mat button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === S.mat));
    document.querySelectorAll('#pre button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === preset));
    document.querySelectorAll('#mode button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === mode));
    $('showF').setAttribute('aria-pressed', showF);
    const sec = T.tube(S.D / 1000, S.t / 1000); $('secinfo').textContent = `A = ${n(sec.A * 1e6, 0)} mm², I = ${n(sec.I * 1e12 / 1e4, 1)} × 10⁴ mm⁴, ${MATS[S.mat].name}: E = ${n(MATS[S.mat].E / 1e9, 1)} GPa, yield ${n(MATS[S.mat].fy / 1e6, 0)} MPa`;
  }
  function seg(id, fn) { $(id).addEventListener('click', e => { const b = e.target.closest('button'); if (b) fn(b.dataset.v); }); }
  seg('pre', v => load(v));
  seg('mat', v => { S.mat = v; toControls(); solve(false); });
  seg('mode', v => { mode = v; pend = null; toControls(); hint(); draw(); });
  $('showF').addEventListener('click', () => { showF = !showF; toControls(); draw(); });
  $('ds').addEventListener('input', e => { dscale = +e.target.value; draw(); window.dispatchEvent(new Event('truss-change')); });
  $('fit').addEventListener('click', () => { view = null; draw(); });
  function hint() {
    const H = { select: 'Drag a joint to move it. Click a joint or member to edit it.', node: 'Click empty space to add a joint. It snaps to a 0.25 m grid.', member: pend == null ? 'Click the first joint of the new member.' : 'Now click the second joint.', del: 'Click a joint or a member to delete it.' };
    $('hint').textContent = H[mode]; $('hint').dataset.h = H[mode];
  }
  function flash(tx) { const m = $('flash'); m.textContent = tx; m.classList.add('on'); clearTimeout(m._t); m._t = setTimeout(() => m.classList.remove('on'), 3800); }

  /* ---------- results ---------- */
  function crit() {
    if (!R.ok) return null; let best = null;
    R.members.forEach((m, e) => { const f = Math.min(m.fosY, m.fosB); if (!best || f < best.f) best = { e, f, mode: m.fosB < m.fosY ? 'buckling' : 'yield' }; });
    return best;
  }
  function outputs() {
    const md = R.md, det = R.det, mat = MATS[S.mat];
    const len = R.G.reduce((a, g) => a + g.L, 0), mass = len * md.A * mat.rho;
    const detTxt = det.degree === 0 ? 'Statically determinate' : det.degree > 0 ? 'Indeterminate to degree ' + det.degree : 'Too few members or supports';
    if (!R.ok) {
      $('out').innerHTML = `<div class="wide"><span>The truss cannot carry load</span><b>Mechanism</b><small>It can move without stretching any member. m + r = ${det.m} + ${det.r} = ${det.m + det.r}, 2j = ${2 * det.j}. Add a member or a support.</small></div><div><span>Truss mass</span><b>${n(mass, mass < 10 ? 2 : 0)} kg</b><small>Total member length ${n(len, 1)} m</small></div>`;
      $('msg').hidden = false; return;
    }
    $('msg').hidden = true;
    let tmax = { v: 0, e: -1 }, cmax = { v: 0, e: -1 }, dmax = { v: 0, j: -1 };
    R.members.forEach((m, e) => { if (m.N > tmax.v) tmax = { v: m.N, e }; if (m.N < cmax.v) cmax = { v: m.N, e }; });
    md.nodes.forEach((p, j) => { const d = Math.hypot(R.u[2 * j], R.u[2 * j + 1]); if (d > dmax.v) dmax = { v: d, j }; });
    const xs = md.nodes.map(p => p.x), span = Math.max(...xs) - Math.min(...xs), c = crit();
    const fchip = !c ? '' : c.f >= 2 ? `<span class="lv lv1">Safe</span>` : c.f >= 1 ? `<span class="lv lv2">Low margin</span>` : `<span class="lv lv3">Fails</span>`;
    const T6 = [
      ['Largest tension', tmax.e < 0 ? '–' : '+' + n(tmax.v / 1000, 1) + ' kN', tmax.e < 0 ? 'No member in tension' : `Member ${tmax.e + 1}, ${n(R.members[tmax.e].sigma / 1e6, 1)} MPa`],
      ['Largest compression', cmax.e < 0 ? '–' : '−' + n(-cmax.v / 1000, 1) + ' kN', cmax.e < 0 ? 'No member in compression' : `Member ${cmax.e + 1}, ${n(-R.members[cmax.e].sigma / 1e6, 1)} MPa`],
      ['Largest deflection', n(dmax.v * 1000, 2) + ' mm', dmax.j < 0 ? '' : `At joint ${dmax.j + 1}${span > 0 && dmax.v > 0 ? ', span/' + n(span / dmax.v, 0) : ''}`],
      ['Lowest factor of safety', c && isFinite(c.f) ? n(c.f, 2) : '–', c && isFinite(c.f) ? `${c.mode === 'buckling' ? 'Buckling' : 'Yield'} of member ${c.e + 1} ${fchip}` : 'No loaded member'],
      ['Truss mass', n(mass, mass < 10 ? 2 : 0) + ' kg', `Total member length ${n(len, 1)} m`],
      ['Determinacy', detTxt, `m + r = ${det.m} + ${det.r} = ${det.m + det.r}; 2j = ${2 * det.j}`]
    ];
    $('out').innerHTML = T6.map(x => `<div><span>${x[0]}</span><b>${x[1]}</b><small>${x[2]}</small></div>`).join('');
  }
  function table() {
    if (!R.ok) { $('mt').innerHTML = '<tr><td>No results: the truss is a mechanism.</td></tr>'; return; }
    const c = crit();
    $('mt').innerHTML = '<tr><th>Member</th><th>Joints</th><th>Length, m</th><th>Force, kN</th><th>Stress, MPa</th><th>FoS yield</th><th>FoS buckling</th></tr>' +
      R.members.map((m, e) => { const mm = M.members[e], z = Math.abs(m.N) < 1e-6 * Math.max(1, ...R.members.map(q => Math.abs(q.N)));
        return `<tr data-m="${e}" class="${c && c.e === e ? 'crit' : ''}${sel && sel.type === 'member' && sel.i === e ? ' on' : ''}"><td>${e + 1}</td><td>${mm.a + 1}–${mm.b + 1}</td><td>${n(m.L, 3)}</td><td class="${z ? '' : m.N > 0 ? 'tn' : 'cp'}">${z ? '0' : (m.N > 0 ? '+' : '−') + n(Math.abs(m.N) / 1000, 2)}</td><td>${z ? '0' : n(m.sigma / 1e6, 1)}</td><td>${isFinite(m.fosY) ? n(m.fosY, 2) : '–'}</td><td>${isFinite(m.fosB) ? n(m.fosB, 2) : '–'}</td></tr>`; }).join('');
  }
  $('mt').addEventListener('click', e => { const tr = e.target.closest('tr[data-m]'); if (!tr) return; sel = { type: 'member', i: +tr.dataset.m }; selPanel(); table(); draw(); });

  /* ---------- checks ---------- */
  let CK = [];
  function checks() {
    const rows = [];
    if (R.ok) {
      rows.push(['Equilibrium at every free joint: largest unbalanced force', R.resid.toExponential(1) + ' N', R.resid < 1e-4]);
      let sx = 0, sy = 0; R.md.nodes.forEach((p, j) => { sx += p.px + R.reactions[j].x; sy += p.py + R.reactions[j].y; });
      rows.push(['Whole truss: loads plus reactions', n(Math.hypot(sx, sy), 6) + ' N', Math.hypot(sx, sy) < 1e-4]);
      if (R.J) { let d = 0; R.members.forEach((m, e) => { d = Math.max(d, Math.abs(m.N - R.J[e])); }); rows.push(['Method of joints (equilibrium only) against the stiffness method: largest difference', d.toExponential(1) + ' N', d < 1e-3]); }
      else rows.push(['Method of joints against the stiffness method', 'Only for statically determinate trusses', null]);
    } else rows.push(['Stiffness matrix', 'Singular: the truss is a mechanism', null]);
    const mat = MATS[S.mat], sec = T.tube(S.D / 1000, S.t / 1000), P = 10e3, th = 30 * Math.PI / 180, L = 2;
    const tb = T.solve({ E: mat.E, A: sec.A, I: sec.I, fy: mat.fy, nodes: [{ x: 0, y: 0, sx: 1, sy: 1 }, { x: 2 * L * Math.cos(th), y: 0, sx: 1, sy: 1 }, { x: L * Math.cos(th), y: L * Math.sin(th), py: -P }], members: [{ a: 0, b: 2 }, { a: 1, b: 2 }] });
    const Nx = -P / (2 * Math.sin(th)), dx = -P * L / (2 * mat.E * sec.A * Math.sin(th) ** 2);
    rows.push(['Two-bar truss, 10 kN at 30°: member force against N = −P/(2 sin θ)', n(tb.members[0].N, 3) + ' N vs ' + n(Nx, 3) + ' N', Math.abs(tb.members[0].N / Nx - 1) < 1e-9]);
    rows.push(['Same truss: deflection against δ = PL/(2EA sin²θ)', n(tb.u[5] * 1000, 6) + ' mm vs ' + n(dx * 1000, 6) + ' mm', Math.abs(tb.u[5] / dx - 1) < 1e-9]);
    CK = rows;
    $('chk').innerHTML = '<tr><th>Check</th><th>Result</th><th></th></tr>' + rows.map(r => `<tr><td>${r[0]}</td><td>${r[1]}</td><td>${r[2] == null ? '–' : r[2] ? '<span class="ok">Pass</span>' : '<span class="bad">Check</span>'}</td></tr>`).join('');
  }

  /* ---------- selected item ---------- */
  function selPanel() {
    const box = $('sel');
    if (!sel) { box.innerHTML = '<p class="muted">Click a joint or a member in the drawing to edit it.</p>'; return; }
    if (sel.type === 'node') {
      const p = M.nodes[sel.i]; if (!p) { sel = null; return selPanel(); }
      const rr = R.ok && R.reactions[sel.i], dd = R.ok ? Math.hypot(R.u[2 * sel.i], R.u[2 * sel.i + 1]) * 1000 : null;
      box.innerHTML = `<h3>Joint ${sel.i + 1} <small>at (${n(p.x, 2)}, ${n(p.y, 2)}) m</small></h3>
       <div class="seg g2" id="supSeg">${Object.keys(SUPS).map(k => `<button type="button" data-v="${k}" aria-pressed="${p.sup === k}">${SUPS[k]}</button>`).join('')}</div>
       <div class="ld"><label>Load F<sub>x</sub>, kN<input type="number" id="lfx" step="1" value="${p.fx || 0}"></label><label>Load F<sub>y</sub>, kN<input type="number" id="lfy" step="1" value="${p.fy || 0}"></label></div>
       <p class="muted">${dd != null ? 'Deflection ' + n(dd, 3) + ' mm.' : ''} ${rr && (p.sup) ? ' Reaction ' + n(rr.x / 1000, 2) + ' kN across, ' + n(rr.y / 1000, 2) + ' kN up.' : ''}</p>`;
      $('supSeg').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; p.sup = b.dataset.v; solve(false); });
      $('lfx').addEventListener('change', e => { p.fx = +e.target.value || 0; solve(true); });
      $('lfy').addEventListener('change', e => { p.fy = +e.target.value || 0; solve(true); });
    } else {
      const mm = M.members[sel.i]; if (!mm) { sel = null; return selPanel(); }
      const r = R.ok ? R.members[sel.i] : null;
      box.innerHTML = `<h3>Member ${sel.i + 1} <small>joints ${mm.a + 1}–${mm.b + 1}</small></h3>` + (r ? `<table class="kv"><tr><td>Force</td><td>${r.N >= 0 ? '+' : '−'}${n(Math.abs(r.N) / 1000, 2)} kN, ${Math.abs(r.N) < 1 ? 'zero-force member' : r.N > 0 ? 'tension' : 'compression'}</td></tr><tr><td>Stress</td><td>${n(r.sigma / 1e6, 1)} MPa</td></tr><tr><td>Length</td><td>${n(r.L, 3)} m</td></tr><tr><td>Euler load</td><td>${n(r.Pcr / 1000, 1)} kN</td></tr><tr><td>Factor of safety</td><td>yield ${isFinite(r.fosY) ? n(r.fosY, 2) : '–'}, buckling ${isFinite(r.fosB) ? n(r.fosB, 2) : '–'}</td></tr></table>` : '') + `<button type="button" class="lnk" id="delM">Delete this member</button>`;
      $('delM').addEventListener('click', () => { M.members.splice(sel.i, 1); sel = null; solve(false); });
    }
  }

  /* ---------- drawing ---------- */
  const cv = $('cv'), ctx = cv.getContext('2d'); let W = 1200, H = 600, mob = false;
  function layout() { const w = cv.parentNode.clientWidth || 900; mob = w < 640; W = mob ? 800 : 1200; H = mob ? 680 : 600; const dpr = Math.min(2, devicePixelRatio || 1); cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); view = null; }
  function fitView() {
    const xs = M.nodes.map(p => p.x), ys = M.nodes.map(p => p.y); if (!xs.length) { view = { s: 60, ox: W / 2, oy: H / 2 }; return; }
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), mx = mob ? 100 : 150, myT = mob ? 120 : 100, myB = mob ? 150 : 120;
    const s = Math.min((W - 2 * mx) / Math.max(1, x1 - x0), (H - myT - myB) / Math.max(1, y1 - y0)); view = { s, ox: (W - s * (x1 + x0)) / 2, oy: myT + (H - myT - myB + s * (y1 + y0)) / 2 };
  }
  const SX = x => view.ox + x * view.s, SY = y => view.oy - y * view.s, WX = px => (px - view.ox) / view.s, WY = py => (view.oy - py) / view.s;
  const fz = px => `${Math.round(px * (mob ? 1.8 : 1) * 10) / 10}px ${FONT}`;
  function arrow(c, x0, y0, x1, y1, col, w) { const a = Math.atan2(y1 - y0, x1 - x0), h = 10 * (mob ? 1.5 : 1); c.strokeStyle = col; c.fillStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1 - h * 0.7 * Math.cos(a), y1 - h * 0.7 * Math.sin(a)); c.stroke(); c.beginPath(); c.moveTo(x1, y1); c.lineTo(x1 - h * Math.cos(a - 0.4), y1 - h * Math.sin(a - 0.4)); c.lineTo(x1 - h * Math.cos(a + 0.4), y1 - h * Math.sin(a + 0.4)); c.closePath(); c.fill(); }
  function pill(c, x, y, tx, bg, fg) { c.font = fz(12); const w = c.measureText(tx).width + 12 * (mob ? 1.6 : 1), h = 18 * (mob ? 1.7 : 1); c.fillStyle = bg; c.beginPath(); c.roundRect ? c.roundRect(x - w / 2, y - h / 2, w, h, h / 2) : c.rect(x - w / 2, y - h / 2, w, h); c.fill(); c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(tx, x, y + 0.5); }
  function support(c, x, y, type) {
    const s = mob ? 1.5 : 1, h = 18 * s, w = 13 * s; c.lineWidth = 1.6; c.strokeStyle = '#9FB6CC'; c.fillStyle = 'rgba(159,182,204,.14)';
    c.save(); c.translate(x, y); if (type === 'rx') c.rotate(Math.PI / 2);
    c.beginPath(); c.moveTo(0, 0); c.lineTo(-w, h); c.lineTo(w, h); c.closePath(); c.fill(); c.stroke();
    if (type === 'pin') { c.beginPath(); c.moveTo(-w - 6, h); c.lineTo(w + 6, h); c.stroke(); for (let k = -w - 4; k < w + 6; k += 6 * s) { c.beginPath(); c.moveTo(k, h); c.lineTo(k - 5 * s, h + 7 * s); c.stroke(); } }
    else { [-w * 0.55, w * 0.55].forEach(cx => { c.beginPath(); c.arc(cx, h + 4 * s, 3.5 * s, 0, 7); c.stroke(); }); c.beginPath(); c.moveTo(-w - 6, h + 8 * s); c.lineTo(w + 6, h + 8 * s); c.stroke(); }
    c.restore();
  }
  function draw() {
    if (!M) return; if (!view) fitView(); const c = ctx;
    c.clearRect(0, 0, W, H); const bg = c.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#0A1B30'); bg.addColorStop(1, '#071426'); c.fillStyle = bg; c.fillRect(0, 0, W, H);
    /* 1 m grid */
    c.lineWidth = 1; const gx0 = Math.floor(WX(0)), gx1 = Math.ceil(WX(W)), gy0 = Math.floor(WY(H)), gy1 = Math.ceil(WY(0)), step = view.s < 25 ? 2 : 1;
    for (let x = gx0; x <= gx1; x += step) { c.strokeStyle = x % 5 === 0 ? 'rgba(125,184,240,.10)' : 'rgba(125,184,240,.045)'; c.beginPath(); c.moveTo(SX(x) + .5, 0); c.lineTo(SX(x) + .5, H); c.stroke(); }
    for (let y = gy0; y <= gy1; y += step) { c.strokeStyle = y % 5 === 0 ? 'rgba(125,184,240,.10)' : 'rgba(125,184,240,.045)'; c.beginPath(); c.moveTo(0, SY(y) + .5); c.lineTo(W, SY(y) + .5); c.stroke(); }
    const ok = R && R.ok, md = R && R.md;
    let umax = 0; if (ok) M.nodes.forEach((p, j) => { umax = Math.max(umax, Math.hypot(R.u[2 * j], R.u[2 * j + 1])); });
    const xs = M.nodes.map(p => p.x), span = Math.max(1, Math.max(...xs) - Math.min(...xs)), amp = ok && umax > 0 ? 0.045 * span / umax * dscale : 0, e = anim < 1 ? 1 - Math.pow(1 - anim, 3) : 1;
    const P = j => { const p = M.nodes[j], dx = ok ? R.u[2 * j] * amp * e : 0, dy = ok ? R.u[2 * j + 1] * amp * e : 0; return [SX(p.x + dx), SY(p.y + dy)]; };
    const Nmax = ok ? Math.max(1e-9, ...R.members.map(m => Math.abs(m.N))) : 1, cr = ok ? crit() : null;
    /* undeformed outline */
    if (amp > 0 && dscale > 0) { c.setLineDash([4, 5]); c.strokeStyle = 'rgba(159,182,204,.35)'; c.lineWidth = 1.2; M.members.forEach(m => { const a = M.nodes[m.a], b = M.nodes[m.b]; c.beginPath(); c.moveTo(SX(a.x), SY(a.y)); c.lineTo(SX(b.x), SY(b.y)); c.stroke(); }); c.setLineDash([]); }
    /* members */
    M.members.forEach((m, k) => {
      const [x0, y0] = P(m.a), [x1, y1] = P(m.b); let col = '#8796A8', w = 2.5;
      if (ok) { const f = R.members[k].N / Nmax, z = Math.abs(f) < 1e-6; col = z ? '#5E7389' : f > 0 ? `rgba(90,178,255,${0.55 + 0.45 * Math.abs(f) * e})` : `rgba(255,138,91,${0.55 + 0.45 * Math.abs(f) * e})`; w = (z ? 2 : 2.5 + 7 * Math.abs(f) * e) * (mob ? 1.4 : 1); }
      if (sel && sel.type === 'member' && sel.i === k) { c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = w + 8; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); }
      if (cr && cr.e === k && cr.f < 2) { c.strokeStyle = cr.f < 1 ? 'rgba(255,90,70,.35)' : 'rgba(245,166,35,.3)'; c.lineWidth = w + 12; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); }
      if (ok && Math.abs(R.members[k].N / Nmax) < 1e-6) c.setLineDash([6, 5]); c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); c.setLineDash([]);
    });
    /* supports, reactions, loads */
    M.nodes.forEach((p, j) => { if (p.sup) { const [x, y] = P(j); support(c, x, y + 7 * (mob ? 1.4 : 1), p.sup); } });
    const L = (mob ? 62 : 52);
    const cxm = M.nodes.reduce((a, p) => a + p.x, 0) / M.nodes.length, cym = M.nodes.reduce((a, p) => a + p.y, 0) / M.nodes.length;
    if (ok) M.nodes.forEach((p, j) => {
      if (!p.sup) return; const r = R.reactions[j], [x, y] = P(j); c.font = fz(12); c.fillStyle = '#7DE3C3';
      if (Math.abs(r.y) > 1) { const uy = r.y > 0 ? -1 : 1, push = (p.y - cym) * -r.y > 0, o = push && uy < 0 ? 34 : 8, ty = push ? y - uy * (L + o) : y + uy * o, hy = push ? y - uy * o : y + uy * (L + o);
        arrow(c, x, ty, x, hy, '#2BB58F', 2.4); const lft = p.x < cxm; c.textAlign = lft ? 'right' : 'left'; c.textBaseline = 'middle'; c.fillText(n(Math.abs(r.y) / 1000, 1) + ' kN', x + (lft ? -9 : 9), push ? ty : hy); }
      if (Math.abs(r.x) > 1) { const ux = r.x > 0 ? 1 : -1, push = (p.x - cxm) * -r.x > 0, tx = push ? x - ux * (L + 18) : x + ux * 18, hx = push ? x - ux * 18 : x + ux * (L + 18), lx = push ? tx : hx;
        c.fillStyle = '#7DE3C3'; arrow(c, tx, y + 14, hx, y + 14, '#2BB58F', 2.4); c.fillStyle = '#7DE3C3'; c.textAlign = (lx < x) ? 'right' : 'left'; c.textBaseline = 'top'; c.fillText(n(Math.abs(r.x) / 1000, 1) + ' kN', lx + (lx < x ? -4 : 4), y + 20); }
    });
    M.nodes.forEach((p, j) => {
      const fx = (p.fx || 0) * S.lf, fy = (p.fy || 0) * S.lf; if (!fx && !fy) return; const [x, y] = P(j), m = Math.hypot(fx, fy), ux = fx / m, uy = -fy / m;
      const push = !!p.sup || (p.x - cxm) * -fx + (p.y - cym) * -fy > 0, tx = push ? x - ux * (L + 6) : x + ux * 7, ty = push ? y - uy * (L + 6) : y + uy * 7, hx = push ? x - ux * 7 : x + ux * (L + 7), hy = push ? y - uy * 7 : y + uy * (L + 7);
      arrow(c, tx, ty, hx, hy, '#F5A623', 2.6);
      const lx = push ? tx - ux * 6 : hx + ux * 6, ly = push ? ty - uy * 6 : hy + uy * 6;
      c.font = fz(12.5); c.fillStyle = '#F5C46B'; c.textAlign = Math.abs(ux) > 0.7 ? (ux > 0 === push ? 'right' : 'left') : 'center'; c.textBaseline = Math.abs(uy) > 0.7 ? ((uy > 0) === push ? 'bottom' : 'top') : 'middle'; c.fillText(n(m, m < 10 ? 1 : 0) + ' kN', lx, ly);
    });
    /* member force labels */
    if (ok && showF) M.members.forEach((m, k) => {
      const [x0, y0] = P(m.a), [x1, y1] = P(m.b), f = R.members[k].N, z = Math.abs(f) < 1e-6 * Nmax;
      if (mob && !(sel && sel.type === 'member' && sel.i === k) && !(cr && cr.e === k)) return;
      pill(c, (x0 + x1) / 2, (y0 + y1) / 2, z ? '0' : (f > 0 ? '+' : '−') + n(Math.abs(f) / 1000, 1), z ? 'rgba(94,115,137,.92)' : f > 0 ? 'rgba(18,58,98,.94)' : 'rgba(98,38,18,.94)', z ? '#DCE8F3' : f > 0 ? '#BFE0FF' : '#FFD2BF');
    });
    /* joints */
    M.nodes.forEach((p, j) => {
      const [x, y] = P(j), on = sel && sel.type === 'node' && sel.i === j, pd = pend === j, r = (mob ? 7 : 5.5);
      c.fillStyle = on || pd ? '#7DE3C3' : '#E8F0F7'; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.strokeStyle = '#071426'; c.lineWidth = 2; c.stroke();
      if (on || pd) { c.strokeStyle = '#7DE3C3'; c.lineWidth = 1.5; c.beginPath(); c.arc(x, y, r + 5, 0, 7); c.stroke(); }
      if (!mob || on) { c.font = fz(11); c.fillStyle = '#8FA6BD'; c.textAlign = 'left'; c.textBaseline = 'bottom'; c.fillText(j + 1, x + 7, y - 6); }
    });
    /* legend */
    c.font = fz(12); c.textBaseline = 'middle'; c.textAlign = 'left'; let lx = 16; const ly = H - (mob ? 24 : 18);
    (mob ? [['Tension', '#5AB2FF'], ['Compression', '#FF8A5B'], ['Zero force', '#5E7389']] : [['Tension', '#5AB2FF'], ['Compression', '#FF8A5B'], ['Zero force', '#5E7389'], ['Load', '#F5A623'], ['Reaction', '#2BB58F']]).forEach(([t, col]) => { c.fillStyle = col; c.fillRect(lx, ly - 2, 18, 4); c.fillStyle = '#9FB6CC'; c.fillText(t, lx + 24, ly); lx += 34 + c.measureText(t).width; });
    if (amp > 0 && dscale > 0 && !mob) { c.textAlign = 'right'; c.fillStyle = '#7F95AD'; c.fillText(`Deflection drawn ${n(amp, 0)}× larger`, W - 16, ly); }
    $('dsv').textContent = amp > 0 ? n(amp, 0) + '×' : '–';
  }
  function tick(now) { if (anim < 1) { anim = Math.min(1, (now - animT0) / 900); draw(); window.dispatchEvent(new Event('truss-anim')); requestAnimationFrame(tick); } }

  /* ---------- editing with the pointer ---------- */
  function toCanvas(ev) { const r = cv.getBoundingClientRect(); return [(ev.clientX - r.left) * W / r.width, (ev.clientY - r.top) * H / r.height]; }
  function hitNode(x, y) { let best = -1, bd = (mob ? 30 : 16); M.nodes.forEach((p, j) => { const d = Math.hypot(SX(p.x) - x, SY(p.y) - y); if (d < bd) { bd = d; best = j; } }); return best; }
  function hitMember(x, y) { let best = -1, bd = (mob ? 18 : 9); M.members.forEach((m, k) => { const a = M.nodes[m.a], b = M.nodes[m.b], ax = SX(a.x), ay = SY(a.y), bx = SX(b.x), by = SY(b.y), dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1))), d = Math.hypot(ax + t * dx - x, ay + t * dy - y); if (d < bd) { bd = d; best = k; } }); return best; }
  const snap = v => Math.round(v * 4) / 4;
  cv.addEventListener('pointerdown', ev => {
    const [x, y] = toCanvas(ev), j = hitNode(x, y), k = j < 0 ? hitMember(x, y) : -1;
    if (mode === 'select') {
      if (j >= 0) { sel = { type: 'node', i: j }; drag = { j, moved: false }; cv.setPointerCapture(ev.pointerId); }
      else if (k >= 0) sel = { type: 'member', i: k }; else sel = null;
      anim = 1; selPanel(); table(); draw();
    } else if (mode === 'node') {
      if (j >= 0) { sel = { type: 'node', i: j }; } else { if (M.nodes.length >= 40) { flash('This lab allows up to 40 joints.'); return; } M.nodes.push({ x: snap(WX(x)), y: snap(WY(y)), sup: '', fx: 0, fy: 0 }); sel = { type: 'node', i: M.nodes.length - 1 }; }
      solve(false);
    } else if (mode === 'member') {
      if (j < 0) { pend = null; hint(); draw(); return; }
      if (pend == null) { pend = j; hint(); draw(); return; }
      if (j !== pend && !M.members.some(m => (m.a === pend && m.b === j) || (m.a === j && m.b === pend))) { M.members.push({ a: pend, b: j }); sel = { type: 'member', i: M.members.length - 1 }; }
      pend = null; hint(); solve(false);
    } else if (mode === 'del') {
      if (j >= 0) { M.nodes.splice(j, 1); M.members = M.members.filter(m => m.a !== j && m.b !== j).map(m => ({ a: m.a > j ? m.a - 1 : m.a, b: m.b > j ? m.b - 1 : m.b })); sel = null; solve(false); }
      else if (k >= 0) { M.members.splice(k, 1); sel = null; solve(false); }
    }
  });
  cv.addEventListener('pointermove', ev => {
    if (!drag) { const [x, y] = toCanvas(ev); cv.style.cursor = hitNode(x, y) >= 0 ? (mode === 'select' ? 'grab' : 'pointer') : mode === 'node' ? 'crosshair' : 'default'; return; }
    const [x, y] = toCanvas(ev), p = M.nodes[drag.j], nx = snap(WX(x)), ny = snap(WY(y));
    if (nx !== p.x || ny !== p.y) { p.x = nx; p.y = ny; drag.moved = true; const v = view; solve(false); view = v; draw(); }
  });
  const end = () => { if (drag) { drag = null; view = null; draw(); } };
  cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);

  /* ---------- things to try ---------- */
  document.querySelectorAll('[data-try]').forEach(b => b.addEventListener('click', () => {
    const v = b.dataset.try;
    if (v === 'slim') { load('pratt'); S.D = 60; S.t = 2.5; toControls(); solve(true); }
    if (v === 'alu') { load('pratt'); S.mat = 'al6061'; toControls(); solve(true); }
    if (v === 'mech') { load('pratt'); M.members.splice(M.members.length - 1, 1); solve(true); }
    if (v === 'extra') { load('pratt'); M.members.push({ a: 1, b: 8 }); solve(true); }
    requestAnimationFrame(tick); $('stageWrap').scrollIntoView({ behavior: RM ? 'auto' : 'smooth', block: 'center' });
  }));
  $('reset').addEventListener('click', () => { load(preset); requestAnimationFrame(tick); });
  $('apply').addEventListener('click', () => { if (RM) return; anim = 0; animT0 = performance.now(); requestAnimationFrame(tick); });

  /* ---------- lab record ---------- */
  window.LabRecordData = function () {
    if (!R || !R.ok) return null; const md = R.md, mat = MATS[S.mat], nm = PRESETS[preset] ? PRESETS[preset]().name : 'truss', Nm = nm[0].toUpperCase() + nm.slice(1);
    const c = crit(), m0 = R.members[c ? c.e : 0], mm0 = M.members[c ? c.e : 0], g0 = R.G[c ? c.e : 0];
    const rows = R.members.map((m, e) => [String(e + 1), `${M.members[e].a + 1}–${M.members[e].b + 1}`, n(m.L, 3), (m.N >= 0 ? '+' : '−') + n(Math.abs(m.N) / 1000, 2), n(m.sigma / 1e6, 1), isFinite(m.fosY) ? n(m.fosY, 2) : '–', isFinite(m.fosB) ? n(m.fosB, 2) : '–']);
    const nodes = md.nodes.map((p, j) => [String(j + 1), n(p.x, 2), n(p.y, 2), n(R.u[2 * j] * 1000, 3), n(R.u[2 * j + 1] * 1000, 3), M.nodes[j].sup ? n(R.reactions[j].x / 1000, 2) : '', M.nodes[j].sup ? n(R.reactions[j].y / 1000, 2) : '']);
    return { page: 'truss-lab.html', file: `Lab record - ${Nm}`, short: Nm,
      title: `Analysis of the ${nm} by the direct stiffness method`,
      aim: 'To find the member forces, stresses, joint deflections and support reactions of a pin-jointed plane truss by the direct stiffness method, and to check each member against yielding and Euler buckling.',
      apparatus: ['Vyadh truss lab: two-dimensional pin-jointed truss, direct stiffness method with Gaussian elimination',
        `Members: round tubes, outer diameter ${n(S.D, 0)} mm, wall ${n(S.t, 1)} mm (A = ${n(md.A * 1e6, 1)} mm², I = ${n(md.I * 1e12, 0)} mm⁴)`,
        `Material: ${mat.name}, E = ${n(mat.E / 1e9, 1)} GPa, yield stress ${n(mat.fy / 1e6, 0)} MPa`, `Load factor ${n(S.lf, 2)}`],
      theory: ['Each member carries axial force only. In global coordinates the stiffness matrix of a member with direction cosines c = cos θ and s = sin θ is:',
        { f: 'k = (EA/L) [c²  cs  −c²  −cs;  cs  s²  −cs  −s²;  −c²  −cs  c²  cs;  −cs  −s²  cs  s²]' },
        'The member matrices are added into the global stiffness matrix K, the rows and columns of restrained displacements are removed, and the remaining equations are solved for the joint displacements:', { f: 'K_{f} u_{f} = F_{f}' },
        'The member force follows from the change in length, and the reactions from the full stiffness matrix:', { f: 'N = (EA/L) [c(u_{2} − u_{1}) + s(v_{2} − v_{1})],   R = K u − F' },
        'A truss is statically determinate when m + r = 2j, where m is the number of members, r the number of reactions and j the number of joints. A pin-ended member in compression buckles at the Euler load:', { f: 'P_{cr} = π² E I / L²' }],
      procedure: ['Open the truss lab at vyadhaerospace.online/truss-lab.html.', `Select the ${nm} and set the tube size, material and load factor listed above.`, 'Record the joint coordinates, supports and loads.', 'Record the member forces, stresses and factors of safety, the joint deflections and the reactions.', 'Identify the critical member and its failure mode.'],
      observations: [{ caption: 'Member results (tension positive)', head: ['Member', 'Joints', 'L (m)', 'N (kN)', 'σ (MPa)', 'FoS yield', 'FoS buckling'], widths: [0.7, 0.8, 0.8, 0.9, 0.9, 0.9, 1], rows },
        { caption: 'Joint deflections and reactions', head: ['Joint', 'x (m)', 'y (m)', 'u (mm)', 'v (mm)', 'R_{x} (kN)', 'R_{y} (kN)'], widths: [0.6, 0.7, 0.7, 0.9, 0.9, 0.9, 0.9], rows: nodes },
        { caption: 'Checks', head: ['Check', 'Result'], widths: [2.6, 1.4], left: [0, 1], rows: CK.map(r => [r[0], r[1]]) }],
      figures: [{ src: cv.toDataURL('image/png'), fmt: 'PNG', w: cv.width, h: cv.height, caption: 'Member forces and the deflected shape (deflections enlarged)', maxW: 160 }],
      calc: [`Critical member ${c.e + 1} (joints ${mm0.a + 1}–${mm0.b + 1}): L = ${n(g0.L, 3)} m, N = ${n(m0.N / 1000, 3)} kN.`,
        `Stress σ = N/A = ${n(m0.N, 1)}/${n(md.A, 7)} = ${n(m0.sigma / 1e6, 2)} MPa; factor of safety against yield = ${n(mat.fy / 1e6, 0)}/${n(Math.abs(m0.sigma) / 1e6, 2)} = ${isFinite(m0.fosY) ? n(m0.fosY, 2) : '–'}.`,
        `Euler load P_{cr} = π² × ${n(mat.E / 1e9, 1)} × 10⁹ × ${n(md.I, 10)}/${n(g0.L, 3)}² = ${n(m0.Pcr / 1000, 2)} kN; factor of safety against buckling = ${isFinite(m0.fosB) ? n(m0.fosB, 2) : 'not in compression'}.`,
        `Determinacy: m + r = ${R.det.m} + ${R.det.r} = ${R.det.m + R.det.r}, 2j = ${2 * R.det.j}.`],
      result: [`Largest tension ${n(Math.max(0, ...R.members.map(m => m.N)) / 1000, 2)} kN; largest compression ${n(-Math.min(0, ...R.members.map(m => m.N)) / 1000, 2)} kN.`, `Lowest factor of safety ${n(c.f, 2)}, by ${c.mode} of member ${c.e + 1}.`],
      conclusion: [c.f >= 2 ? 'Every member has a factor of safety of at least 2, so the truss is adequate for the applied loads.' : c.f >= 1 ? 'The truss carries the load but the critical member has a factor of safety below 2; a larger section is advisable.' : 'The critical member fails; the section must be increased or the geometry changed.', 'Equilibrium checks at every joint confirm the solution.'],
      errors: ['Joints are assumed to be perfect pins; real gusset joints add bending.', 'Self-weight of the members is not included.', 'The Euler load assumes a perfectly straight, pin-ended member; real members buckle at lower loads because of imperfections.', 'Small deflections and linear-elastic material are assumed.'],
      viva: [['What is a zero-force member?', 'A member that carries no force under the given loads, for example two non-collinear members meeting at an unloaded joint. It still braces the truss.'],
        ['Why is the stiffness method used instead of the method of joints?', 'It works for indeterminate trusses as well, and gives deflections as well as forces.'],
        ['When does a truss become a mechanism?', 'When it can move without stretching any member; the stiffness matrix is then singular.'],
        ['Why do compression members usually govern?', 'They can buckle at a load well below the yield load, especially if they are long and slender.'],
        ['What is the effect of the section on buckling?', 'The Euler load is proportional to I, so a larger-diameter thin-walled tube resists buckling much better than a solid rod of the same area.']] };
  };

  window.TrussView = { model: () => M, result: () => R, settings: () => S, mats: MATS, preset: () => preset, scale: () => dscale, anim: () => anim };
  /* ---------- start ---------- */
  layout(); load('pratt'); hint();
  let rz = 0; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { layout(); draw(); }, 120); });
  const io = 'IntersectionObserver' in window ? new IntersectionObserver(es => { if (es[0].isIntersecting) { io.disconnect(); if (!RM) { anim = 0; animT0 = performance.now(); requestAnimationFrame(tick); } } }, { threshold: 0.3 }) : null;
  if (io) io.observe(cv);
  window.vyTrussReady = true;
})();
