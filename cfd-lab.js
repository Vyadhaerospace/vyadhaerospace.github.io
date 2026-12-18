/* Vyadh CFD Lab: lid-driven cavity. Solver in cav-core.js, run in cav-worker.js; this file draws and reports. */
(function () {
  const $ = id => document.getElementById(id), C = window.VCav, GH = C.GHIA, reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const f = (v, d) => isFinite(v) ? Number(v).toLocaleString('en-IN', { minimumFractionDigits: d, maximumFractionDigits: d }) : '–';
  const S = { Re: 100, N: 65, beta: 1, field: 'speed', mesh: false, vec: false, parts: true };
  const q = (document.currentScript && document.currentScript.src.split('?')[1]) || '';
  let W = null, F = null, R = null, running = false, main = null, studyRows = null, resHist = [];
  const GH_EDDY = { 100: [[1.25175e-5, 0.9453, 0.0625], [1.74877e-6, 0.0313, 0.0391]], 400: [[6.42352e-4, 0.8906, 0.125], [1.41951e-5, 0.0508, 0.0469]], 1000: [[1.75102e-3, 0.8594, 0.1094], [2.31129e-4, 0.0859, 0.0781]] };

  function seg(id, items, cur, cb) { const el = $(id); el.innerHTML = items.map(([v, l]) => `<button type="button" data-v="${v}" aria-pressed="${String(v) === String(cur)}">${l}</button>`).join(''); el.querySelectorAll('button').forEach(b => b.onclick = () => { el.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); cb(b.dataset.v); }); }
  const setSeg = (id, v) => $(id).querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x.dataset.v === String(v)));
  seg('reP', [[100, 'Re 100'], [400, 'Re 400'], [1000, 'Re 1000']], S.Re, v => { S.Re = +v; $('re').value = S.Re; labels(); start(); });
  seg('grid', [[33, '33 × 33'], [65, '65 × 65'], [129, '129 × 129']], S.N, v => { S.N = +v; labels(); start(); });
  seg('sch', [[1, 'Central, 2nd order'], [0, 'Upwind, 1st order']], S.beta, v => { S.beta = +v; labels(); start(); });
  seg('fld', [['speed', 'Speed'], ['vort', 'Vorticity'], ['psi', 'Streamlines'], ['pres', 'Pressure']], S.field, v => { S.field = v; draw(); });
  seg('viewS', [['2d', 'Flow field'], ['3d', '3D experiment']], '2d', v => { const d3 = v === '3d'; window.CfdView = Object.assign(window.CfdView || { S }, { v3: d3 }); cv.hidden = pcv.hidden = d3; $('cv3').hidden = !d3; $('fld').style.visibility = d3 ? 'hidden' : ''; ['tMesh', 'tVec', 'tPart'].forEach(id => $(id).hidden = d3); $('probe').hidden = true; if (d3) { dispatchEvent(new Event('cfd-3d')); setTimeout(() => window.Cav3D && Cav3D.size(), 60); } else size(); });
  [['tMesh', 'mesh'], ['tVec', 'vec'], ['tPart', 'parts']].forEach(([id, k]) => { const b = $(id); b.setAttribute('aria-pressed', S[k]); b.onclick = () => { S[k] = !S[k]; b.setAttribute('aria-pressed', S[k]); draw(); }; });
  $('re').oninput = () => { S.Re = +$('re').value; setSeg('reP', S.Re); labels(); clearTimeout(start.t); start.t = setTimeout(start, 350); };
  $('go').onclick = () => running ? stop() : start();
  function labels() {
    $('vre').textContent = S.Re; const h = 1 / (S.N - 1), pe = S.Re * h;
    $('hre').textContent = S.Re <= 100 ? 'steady, one large vortex' : S.Re <= 600 ? 'the vortex moves towards the centre and corner eddies grow' : 'thin boundary layers, stronger corner eddies';
    $('cellre').innerHTML = `Cell Reynolds number Re·Δx = <b>${f(pe, 1)}</b>. ${S.beta ? (pe > 2 ? 'Above 2 a plain central scheme can wiggle; deferred correction keeps it stable here.' : 'Below 2, central differences are naturally stable.') : 'Upwind is always stable but adds numerical diffusion of about Re·Δx/2 times the real viscosity.'}`;
  }

  /* ---------- worker ---------- */
  function worker() { if (W) return W; try { W = new Worker('cav-worker.js' + (q ? '?' + q : '')); W.onmessage = onMsg; } catch (e) { W = null; } return W; }
  function start() {
    studyRows = null; resHist = []; running = true; $('go').textContent = 'Stop'; $('go').classList.add('on'); const w = worker();
    const job = { cmd: 'run', N: S.N, Re: S.Re, beta: S.beta, tol: 1e-6, max: S.N > 100 ? 60000 : 40000 };
    if (w) w.postMessage(job); else { const s = C.solve(C.create(S.N, S.Re, S.beta), { tol: 1e-6, max: job.max, every: 25 }); onMsg({ data: { type: 'progress', it: s.it, res: s.res, resAll: s.res, ms: 0, N: S.N, psi: s.psi, w: s.w, done: true, converged: s.converged } }); }
    $('hud').innerHTML = '<span class="k">Solving…</span>';
  }
  function stop() { if (W) W.postMessage({ cmd: 'stop' }); running = false; $('go').textContent = 'Run'; $('go').classList.remove('on'); }
  function onMsg(e) {
    const d = e.data;
    if (d.type === 'studyStep') { $('studyMsg').textContent = `Solving grid ${d.k + 1} of ${d.n}: ${d.N} × ${d.N}…`; return; }
    if (d.type === 'study') { studyDone(d.rows); return; }
    if (d.type !== 'progress') return;
    const N = d.N, sv = { N, h: 1 / (N - 1), psi: d.psi, w: d.w, p: d.p || null };
    if (d.tag === 'study') { if (d.psi) { F = field(sv); draw(); } return; }
    if (d.res) { const last = resHist.length ? resHist[resHist.length - 1][0] : -1; d.res.forEach(r => { if (r[0] > last) resHist.push(r); }); }
    if (d.resAll) resHist = d.resAll.slice();
    if (d.psi) { F = field(sv); main = F; window.CfdField = F; }
    $('hud').innerHTML = `<span class="k">${d.done ? (d.converged ? 'Converged' : d.diverged ? 'Diverged' : 'Stopped') : 'Iterating'}</span><span>iteration ${d.it.toLocaleString('en-IN')}</span><span>residual ${resHist.length ? resHist[resHist.length - 1][1].toExponential(1) : '–'}</span>`;
    drawRes(); draw();
    if (d.done) { running = false; $('go').textContent = 'Run again'; $('go').classList.remove('on'); report(d); }
  }
  /* derived fields for drawing */
  function field(s) {
    const N = s.N, h = s.h, psi = s.psi, u = new Float32Array(N * N), v = new Float32Array(N * N), sp = new Float32Array(N * N);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = j * N + i; u[k] = j === N - 1 ? 1 : j === 0 ? 0 : (psi[k + N] - psi[k - N]) / (2 * h); v[k] = i === 0 || i === N - 1 || j === 0 || j === N - 1 ? 0 : -(psi[k + 1] - psi[k - 1]) / (2 * h); sp[k] = Math.hypot(u[k], v[k]); }
    return { N, h, psi, w: s.w, u, v, sp, p: s.p || null };
  }
  function report(d) {
    const s = { N: F.N, h: F.h, psi: F.psi, w: F.w }, vx = C.vortex(s), c = C.centre(s), g = GH.u[S.Re], gv = GH.v[S.Re];
    const rms = g ? Math.sqrt(c.u.reduce((a, u, i) => a + (u - g[i]) ** 2, 0) / g.length) : NaN, rmsv = gv ? Math.sqrt(c.v.reduce((a, v, i) => a + (v - gv[i]) ** 2, 0) / gv.length) : NaN;
    const br = C.eddy(s, 0.6, 1, 0, 0.4), bl = C.eddy(s, 0, 0.4, 0, 0.4), gvx = GH.vortex[S.Re], ge = GH_EDDY[S.Re];
    R = { d, vx, c, rms, rmsv, br, bl, ms: d.ms, it: d.it };
    $('out').innerHTML = [
      ['Iterations', d.it.toLocaleString('en-IN'), `${d.converged ? 'residual fell by 10⁶' : 'not converged'} in ${f(d.ms / 1000, 1)} s`],
      ['Primary vortex ψ', f(vx.psi, 5), gvx ? `Ghia ${gvx[0]}: ${f(Math.abs(vx.psi / gvx[0] - 1) * 100, 1)}% off` : 'stream function at the centre of the vortex'],
      ['Vortex centre', `${f(vx.x, 3)}, ${f(vx.y, 3)}`, gvx ? `Ghia ${gvx[1]}, ${gvx[2]}` : 'x, y as a fraction of the cavity'],
      ['Centreline error', isFinite(rms) ? f(rms, 4) : '–', isFinite(rms) ? `RMS of u against Ghia; v ${f(rmsv, 4)}` : 'Ghia data at Re 100, 400 and 1000 only'],
      ['Bottom-right eddy', br.psi > 0 ? br.psi.toExponential(2) : 'none', ge ? `Ghia ${ge[0][0].toExponential(2)} at ${ge[0][1]}, ${ge[0][2]}` : br.psi > 0 ? `at ${f(br.x, 2)}, ${f(br.y, 2)}` : ''],
      ['Bottom-left eddy', bl.psi > 0 ? bl.psi.toExponential(2) : 'none', ge ? `Ghia ${ge[1][0].toExponential(2)}` : ''],
      ['Velocity at the centre', f(c.uc, 4), 'u at x = y = 0.5'],
      ['Grid', `${F.N} × ${F.N}`, `${((F.N - 2) ** 2).toLocaleString('en-IN')} unknowns each for ψ and ω`]
    ].map(x => `<div><span>${x[0]}</span><b>${x[1]}</b><small>${x[2]}</small></div>`).join('');
    window.CfdView = Object.assign(window.CfdView || {}, { S, R }); drawCL(); clearTimeout(report.sv); report.sv = setTimeout(save, 600);
  }
  function save() { try { localStorage.setItem('vyadh_lab_cfd', JSON.stringify({ t: 'Lid-driven cavity CFD', d: `Solved Re ${S.Re} on a ${F.N} × ${F.N} grid\nPrimary vortex ψ = ${f(R.vx.psi, 4)}`, at: new Date().toISOString().slice(0, 10) })); } catch (e) {} }

  /* ---------- field drawing ---------- */
  const TURBO = [[0, [48, 18, 59]], [0.13, [70, 107, 227]], [0.25, [41, 170, 245]], [0.38, [26, 228, 182]], [0.5, [114, 254, 94]], [0.63, [200, 239, 52]], [0.75, [250, 186, 57]], [0.88, [232, 93, 20]], [1, [122, 4, 3]]];
  const DIV = [[0, [33, 72, 160]], [0.25, [103, 156, 214]], [0.5, [246, 246, 244]], [0.75, [226, 122, 94]], [1, [158, 22, 34]]];
  function pal(P, k) { k = Math.max(0, Math.min(1, k)); for (let i = 1; i < P.length; i++) if (k <= P[i][0]) { const a = P[i - 1], b = P[i], u = (k - a[0]) / (b[0] - a[0]); return a[1].map((v, j) => v + (b[1][j] - v) * u); } return P[P.length - 1][1]; }
  const cv = $('cf'), g = cv.getContext('2d'), off = document.createElement('canvas'), RES = 240; off.width = off.height = RES; const og = off.getContext('2d'), img = og.createImageData(RES, RES);
  const pcv = $('cp'), pgc = pcv.getContext('2d');
  let box = { x: 0, y: 0, s: 100 };
  function size() { const wrap = cv.parentNode, w = wrap.clientWidth, fs = document.querySelector('.lfx-fs'), hmax = fs ? innerHeight - (innerWidth <= 900 ? 230 : 150) - 104 : Math.min(620, w < 700 ? w : 620), s = Math.min(w - 20, hmax) | 0, dpr = Math.min(2, devicePixelRatio || 1);
    [cv, pcv].forEach(c => { c.width = w * dpr; c.height = (s + 104) * dpr; c.style.width = w + 'px'; c.style.height = (s + 104) + 'px'; });
    g.setTransform(dpr, 0, 0, dpr, 0, 0); pgc.setTransform(dpr, 0, 0, dpr, 0, 0); box = { x: Math.round((w - s) / 2), y: w < 640 ? 34 : 56, s }; draw(); }
  new ResizeObserver(size).observe(cv.parentNode); addEventListener('labfs', () => setTimeout(size, 60));
  function draw() {
    const W2 = cv.width, H2 = cv.height; g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W2, H2); g.restore();
    const { x: bx, y: by, s: bs } = box; g.fillStyle = '#0B1A2C'; g.fillRect(bx - 6, by - 6, bs + 12, bs + 12);
    if (!F) { g.fillStyle = '#9FB6CC'; g.font = '14px Archivo, system-ui'; g.textAlign = 'center'; g.fillText('Solving…', bx + bs / 2, by + bs / 2); return; }
    const N = F.N, sm = (fl, x, y) => C.sample(fl, N, x, y);
    let lo = 0, hi = 1, P = TURBO, src = F.sp;
    if (S.field === 'vort') { src = F.w; P = DIV; const a = [...F.w].map(Math.abs).sort((a, b) => a - b), cap = a[Math.floor(a.length * 0.96)] || 1; lo = -cap; hi = cap; }
    if (S.field === 'pres') { if (!F.p) { g.fillStyle = '#9FB6CC'; g.font = '14px Archivo, system-ui'; g.textAlign = 'center'; g.fillText('Pressure is computed when the run converges…', bx + bs / 2, by + bs / 2); return; } src = F.p; P = TURBO; const a = [...F.p].sort((a, b) => a - b); lo = a[Math.floor(a.length * 0.02)]; hi = a[Math.floor(a.length * 0.98)]; }
    if (S.field === 'psi') { src = F.psi; P = TURBO; lo = Math.min(...F.psi); hi = 0; if (hi - lo < 1e-9) lo = hi - 1; }
    const D = img.data; for (let j = 0; j < RES; j++) { const y = 1 - (j + 0.5) / RES; for (let i = 0; i < RES; i++) { const x = (i + 0.5) / RES, v = sm(src, x, y), c = pal(P, S.field === 'psi' ? 1 - (v - lo) / (hi - lo) : (v - lo) / (hi - lo)), k = (j * RES + i) * 4; D[k] = c[0]; D[k + 1] = c[1]; D[k + 2] = c[2]; D[k + 3] = 255; } }
    og.putImageData(img, 0, 0); g.imageSmoothingEnabled = true; g.drawImage(off, bx, by, bs, bs);
    const X = x => bx + x * bs, Y = y => by + (1 - y) * bs;
    /* streamlines: contours of psi */
    { const mn = Math.min(...F.psi), levels = [0.02, 0.1, 0.2, 0.35, 0.5, 0.65, 0.8, 0.9, 0.97].map(k => k * mn).concat([1e-6, 1e-5, 5e-5, 2e-4, 6e-4, 1.2e-3]); g.strokeStyle = S.field === 'speed' ? 'rgba(255,255,255,.55)' : 'rgba(15,34,54,.55)'; g.lineWidth = 1.1; levels.forEach(L => contour(F.psi, N, L, X, Y)); }
    if (S.mesh) { g.strokeStyle = 'rgba(255,255,255,.22)'; g.lineWidth = 0.6; g.beginPath(); for (let i = 0; i < N; i++) { const p = i / (N - 1); g.moveTo(X(p), Y(0)); g.lineTo(X(p), Y(1)); g.moveTo(X(0), Y(p)); g.lineTo(X(1), Y(p)); } g.stroke(); }
    if (S.vec) { g.strokeStyle = 'rgba(255,255,255,.9)'; g.fillStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 1.2; const M = 18; for (let j = 1; j < M; j++) for (let i = 1; i < M; i++) { const x = i / M, y = j / M, u = sm(F.u, x, y), v = sm(F.v, x, y), m = Math.hypot(u, v); if (m < 1e-4) continue; const L = Math.min(1, Math.sqrt(m)) * bs / M * 0.9, a = Math.atan2(-v, u), x0 = X(x), y0 = Y(y), x1 = x0 + Math.cos(a) * L, y1 = y0 + Math.sin(a) * L; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); g.beginPath(); g.moveTo(x1, y1); g.lineTo(x1 - Math.cos(a - 0.45) * 5, y1 - Math.sin(a - 0.45) * 5); g.lineTo(x1 - Math.cos(a + 0.45) * 5, y1 - Math.sin(a + 0.45) * 5); g.fill(); } }
    /* vortex centres: ours and Ghia's */
    if (R && GH.vortex[S.Re] && main === F) { const gv = GH.vortex[S.Re]; g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.moveTo(X(gv[1]) - 7, Y(gv[2])); g.lineTo(X(gv[1]) + 7, Y(gv[2])); g.moveTo(X(gv[1]), Y(gv[2]) - 7); g.lineTo(X(gv[1]), Y(gv[2]) + 7); g.stroke(); g.fillStyle = '#0F2236'; g.beginPath(); g.arc(X(R.vx.x), Y(R.vx.y), 4, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.stroke(); }
    /* the lid */
    lid(performance.now() / 1000);
    g.fillStyle = '#DCE8F3'; g.font = '13px Archivo, system-ui'; g.textAlign = 'right'; g.fillText('Lid moves at U →', bx + bs, by - 22);
    /* colour bar */
    const cb = by + bs + 20, cw = Math.min(260, bs * 0.5); for (let i = 0; i < cw; i++) { const c = pal(P, S.field === 'psi' ? 1 - i / cw : i / cw); g.fillStyle = `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`; g.fillRect(bx + i, cb, 1, 10); }
    g.fillStyle = '#9FB6CC'; g.font = '12px Archivo, system-ui'; g.textAlign = 'left'; g.fillText(S.field === 'speed' ? '0' : S.field === 'vort' || S.field === 'pres' ? f(lo, 2) : f(lo, 3), bx, cb + 26); g.textAlign = 'right'; g.fillText(S.field === 'speed' ? '1 (lid speed)' : S.field === 'vort' || S.field === 'pres' ? f(hi, 2) : '0', bx + cw, cb + 26);
    g.textAlign = 'left'; g.fillStyle = '#DCE8F3'; g.fillText(S.field === 'speed' ? 'Speed |V| / U' : S.field === 'vort' ? 'Vorticity ω' : S.field === 'pres' ? 'Pressure coefficient Cp (0 at the centre)' : 'Stream function ψ', bx + cw + 12, cb + 10);
    if (R && GH.vortex[S.Re] && main === F) { g.textAlign = 'right'; g.fillStyle = '#9FB6CC'; g.fillText('● this solution   + Ghia et al.', bx + bs, cb + 30); }
  }
  function lid(t) { const { x: bx, y: by, s: bs } = box; g.save(); g.beginPath(); g.rect(bx - 6, by - 16, bs + 12, 10); g.clip(); g.fillStyle = '#C9D4DF'; g.fillRect(bx - 6, by - 16, bs + 12, 10); g.fillStyle = '#5B6B7C'; for (let x = ((t * 60) % 24) - 24; x < bs + 12; x += 24) g.fillRect(bx - 6 + x, by - 16, 10, 10); g.restore(); }
  /* marching squares for one contour level */
  function contour(fl, N, L, X, Y) {
    const h = 1 / (N - 1); g.beginPath();
    for (let j = 0; j < N - 1; j++) for (let i = 0; i < N - 1; i++) { const k = j * N + i, a = fl[k] - L, b = fl[k + 1] - L, c = fl[k + N + 1] - L, d = fl[k + N] - L, pts = [];
      if ((a > 0) !== (b > 0)) pts.push([(i + a / (a - b)) * h, j * h]); if ((b > 0) !== (c > 0)) pts.push([(i + 1) * h, (j + b / (b - c)) * h]);
      if ((c > 0) !== (d > 0)) pts.push([(i + 1 - c / (c - d)) * h, (j + 1) * h]); if ((d > 0) !== (a > 0)) pts.push([i * h, (j + 1 - d / (d - a)) * h]);
      for (let p = 0; p + 1 < pts.length; p += 2) { g.moveTo(X(pts[p][0]), Y(pts[p][1])); g.lineTo(X(pts[p + 1][0]), Y(pts[p + 1][1])); } }
    g.stroke();
  }
  /* particles drifting with the flow, on their own layer */
  const NPa = reduce ? 0 : 700, Pa = new Float32Array(NPa * 3); for (let i = 0; i < NPa; i++) { Pa[i * 3] = Math.random(); Pa[i * 3 + 1] = Math.random(); Pa[i * 3 + 2] = Math.random() * 6; }
  let lastT = 0;
  function tick(ts) {
    requestAnimationFrame(tick); const dt = Math.min(0.05, (ts - lastT) / 1000 || 0.016); lastT = ts; const W2 = pcv.width, H2 = pcv.height;
    pgc.save(); pgc.setTransform(1, 0, 0, 1, 0, 0); pgc.globalCompositeOperation = 'destination-out'; pgc.fillStyle = 'rgba(0,0,0,.14)'; pgc.fillRect(0, 0, W2, H2); pgc.restore(); pgc.globalCompositeOperation = 'source-over';
    if (!F || !S.parts || !NPa) { if (!S.parts) { pgc.save(); pgc.setTransform(1, 0, 0, 1, 0, 0); pgc.clearRect(0, 0, W2, H2); pgc.restore(); } return; }
    const { x: bx, y: by, s: bs } = box, N = F.N, sp = 0.35; pgc.fillStyle = S.field === 'speed' ? 'rgba(255,255,255,.95)' : 'rgba(15,34,54,.9)';
    for (let i = 0; i < NPa; i++) { let x = Pa[i * 3], y = Pa[i * 3 + 1]; const u = C.sample(F.u, N, x, y), v = C.sample(F.v, N, x, y), xm = x + u * dt * sp * 0.5, ym = y + v * dt * sp * 0.5;
      x += C.sample(F.u, N, xm, ym) * dt * sp; y += C.sample(F.v, N, xm, ym) * dt * sp; Pa[i * 3 + 2] -= dt;
      if (Pa[i * 3 + 2] < 0 || x <= 0.002 || x >= 0.998 || y <= 0.002 || y >= 0.998) { x = 0.02 + Math.random() * 0.96; y = 0.02 + Math.random() * 0.96; Pa[i * 3 + 2] = 3 + Math.random() * 5; }
      Pa[i * 3] = x; Pa[i * 3 + 1] = y; pgc.fillRect(bx + x * bs - 1, by + (1 - y) * bs - 1, 2, 2); }
    if (!reduce && ts - (tick.lid || 0) > 60) { tick.lid = ts; lid(ts / 1000); }
  }
  requestAnimationFrame(tick);

  /* ---------- charts ---------- */
  function ticks(a, b, n) { if (b <= a) b = a + 1; const s = Math.pow(10, Math.floor(Math.log10((b - a) / n))), st = [1, 2, 5, 10].map(k => k * s).find(k => (b - a) / k <= n) || 10 * s, o = []; for (let v = Math.ceil(a / st - 1e-9) * st; v <= b + 1e-9; v += st) o.push(+v.toFixed(8)); return o; }
  function axes(c, l, r, t, b, xr, yr, xl, yl, ylog) {
    const W2 = c.width, H2 = c.height, gg = c.getContext('2d'); gg.clearRect(0, 0, W2, H2); gg.font = '12px Archivo, system-ui, sans-serif'; gg.lineWidth = 1;
    const X = v => l + (v - xr[0]) / (xr[1] - xr[0]) * (W2 - l - r), Y = v => t + (1 - (v - yr[0]) / (yr[1] - yr[0])) * (H2 - t - b);
    gg.strokeStyle = '#E3EAF2'; gg.fillStyle = '#5B6B7C'; ticks(yr[0], yr[1], 6).forEach(v => { gg.beginPath(); gg.moveTo(l, Y(v)); gg.lineTo(W2 - r, Y(v)); gg.stroke(); gg.textAlign = 'right'; gg.fillText(ylog ? '10' + String(v).replace('-', '⁻').replace(/\d/g, d => '⁰¹²³⁴⁵⁶⁷⁸⁹'[d]) : +v.toFixed(3), l - 6, Y(v) + 4); });
    ticks(xr[0], xr[1], 7).forEach(v => { gg.beginPath(); gg.moveTo(X(v), t); gg.lineTo(X(v), H2 - b); gg.stroke(); gg.textAlign = 'center'; gg.fillText(v >= 1000 ? (v / 1000) + 'k' : +v.toFixed(3), X(v), H2 - b + 16); });
    gg.fillStyle = '#334'; gg.textAlign = 'center'; gg.fillText(xl, (l + W2 - r) / 2, H2 - 6); gg.save(); gg.translate(13, (t + H2 - b) / 2); gg.rotate(-Math.PI / 2); gg.fillText(yl, 0, 0); gg.restore(); return [X, Y, gg];
  }
  function drawRes() {
    const c = $('c1'); if (!resHist.length) return; const pts = resHist.filter(r => r[1] > 0).map(r => [r[0], Math.log10(r[1])]), xm = Math.max(1000, pts[pts.length - 1][0] * 1.05);
    const [X, Y, gg] = axes(c, 54, 16, 14, 40, [0, xm], [-7, 0.5], 'Iteration', 'Scaled residual', true);
    gg.strokeStyle = '#E0874A'; gg.setLineDash([4, 4]); gg.beginPath(); gg.moveTo(X(0), Y(-6)); gg.lineTo(X(xm), Y(-6)); gg.stroke(); gg.setLineDash([]); gg.fillStyle = '#B9652E'; gg.textAlign = 'right'; gg.fillText('convergence criterion', X(xm) - 4, Y(-6) - 6);
    gg.beginPath(); pts.forEach((p, i) => i ? gg.lineTo(X(p[0]), Y(Math.max(-7, Math.min(0.5, p[1])))) : gg.moveTo(X(p[0]), Y(Math.max(-7, Math.min(0.5, p[1]))))); gg.strokeStyle = '#1F5E99'; gg.lineWidth = 2.2; gg.stroke();
  }
  function drawCL() {
    const s = { N: F.N, h: F.h, psi: F.psi, w: F.w }, V = C.vel(s), N = F.N, ys = Array.from({ length: 101 }, (_, i) => i / 100);
    { const [X, Y, gg] = axes($('c2'), 54, 16, 14, 40, [-0.6, 1], [0, 1], 'u / U along the vertical centreline', 'y'); gg.beginPath(); ys.forEach((y, i) => { const u = C.sample(V.u, N, 0.5, y); i ? gg.lineTo(X(u), Y(y)) : gg.moveTo(X(u), Y(y)); }); gg.strokeStyle = '#1F5E99'; gg.lineWidth = 2.4; gg.stroke();
      if (kept) { gg.beginPath(); kept.u.forEach((p, i) => i ? gg.lineTo(X(p[0]), Y(p[1])) : gg.moveTo(X(p[0]), Y(p[1]))); gg.strokeStyle = '#16A37F'; gg.lineWidth = 2; gg.setLineDash([6, 4]); gg.stroke(); gg.setLineDash([]); }
      if (GH.u[S.Re]) { gg.fillStyle = '#E0874A'; GH.y.forEach((y, i) => { gg.beginPath(); gg.arc(X(GH.u[S.Re][i]), Y(y), 4.5, 0, 7); gg.fill(); }); } legend(gg, $('c2').width - 200, 30); }
    { const [X, Y, gg] = axes($('c3'), 54, 16, 14, 40, [0, 1], [-0.6, 0.45], 'x along the horizontal centreline', 'v / U'); gg.beginPath(); ys.forEach((x, i) => { const v = C.sample(V.v, N, x, 0.5); i ? gg.lineTo(X(x), Y(v)) : gg.moveTo(X(x), Y(v)); }); gg.strokeStyle = '#1F5E99'; gg.lineWidth = 2.4; gg.stroke();
      if (kept) { gg.beginPath(); kept.v.forEach((p, i) => i ? gg.lineTo(X(p[0]), Y(p[1])) : gg.moveTo(X(p[0]), Y(p[1]))); gg.strokeStyle = '#16A37F'; gg.lineWidth = 2; gg.setLineDash([6, 4]); gg.stroke(); gg.setLineDash([]); }
      if (GH.v[S.Re]) { gg.fillStyle = '#E0874A'; GH.x.forEach((x, i) => { gg.beginPath(); gg.arc(X(x), Y(GH.v[S.Re][i]), 4.5, 0, 7); gg.fill(); }); } legend(gg, $('c3').width - 200, 30); }
  }
  function legend(gg, x, y) { if (kept) { gg.fillStyle = 'rgba(255,255,255,.9)'; gg.fillRect(x - 8, y + 26, 190, 20); gg.strokeStyle = '#16A37F'; gg.lineWidth = 2; gg.setLineDash([6, 4]); gg.beginPath(); gg.moveTo(x, y + 36); gg.lineTo(x + 18, y + 36); gg.stroke(); gg.setLineDash([]); gg.fillStyle = '#334'; gg.font = '12px Archivo, system-ui'; gg.textAlign = 'left'; gg.fillText(kept.lab, x + 24, y + 40); } gg.fillStyle = 'rgba(255,255,255,.9)'; gg.fillRect(x - 8, y - 14, 190, GH.u[S.Re] ? 44 : 24); gg.strokeStyle = '#1F5E99'; gg.lineWidth = 2.4; gg.beginPath(); gg.moveTo(x, y - 4); gg.lineTo(x + 18, y - 4); gg.stroke(); gg.fillStyle = '#334'; gg.textAlign = 'left'; gg.font = '12px Archivo, system-ui'; gg.fillText(`this solution, ${F.N} × ${F.N}`, x + 24, y); if (GH.u[S.Re]) { gg.fillStyle = '#E0874A'; gg.beginPath(); gg.arc(x + 9, y + 15, 4.5, 0, 7); gg.fill(); gg.fillStyle = '#334'; gg.fillText('Ghia et al. (1982)', x + 24, y + 19); } }

  /* ---------- probe: read the solution under the pointer ---------- */
  cv.addEventListener('pointermove', e => { if (!F) return; const r = cv.getBoundingClientRect(), px = (e.clientX - r.left) * (cv.width / r.width) / Math.min(2, devicePixelRatio || 1), py = (e.clientY - r.top) * (cv.height / r.height) / Math.min(2, devicePixelRatio || 1), x = (px - box.x) / box.s, y = 1 - (py - box.y) / box.s, pr = $('probe');
    if (x < 0 || x > 1 || y < 0 || y > 1) { pr.hidden = true; return; } const N = F.N, sm = fl => C.sample(fl, N, x, y), u = sm(F.u), v = sm(F.v);
    pr.innerHTML = `x ${f(x, 3)}, y ${f(y, 3)}<br>u ${f(u, 4)}, v ${f(v, 4)}<br>|V| ${f(Math.hypot(u, v), 4)}<br>ψ ${f(sm(F.psi), 5)}, ω ${f(sm(F.w), 3)}${F.p ? `<br>Cp ${f(sm(F.p), 4)}` : ''}`; pr.hidden = false;
    pr.style.left = Math.min(px + 14, cv.clientWidth - 170) + 'px'; pr.style.top = Math.max(py - 10, 4) + 'px'; });
  cv.addEventListener('pointerleave', () => { $('probe').hidden = true; });
  /* ---------- keep a run for comparison, export the centrelines ---------- */
  let kept = null;
  $('keep').onclick = () => { if (!F) return; const s0 = { N: F.N, h: F.h, psi: F.psi, w: F.w }, V = C.vel(s0), ys = Array.from({ length: 101 }, (_, i) => i / 100); kept = { lab: `Re ${S.Re}, ${F.N}², ${S.beta ? 'central' : 'upwind'}`, u: ys.map(y => [C.sample(V.u, F.N, 0.5, y), y]), v: ys.map(x => [x, C.sample(V.v, F.N, x, 0.5)]) }; $('keep').textContent = 'Kept: ' + kept.lab; drawCL(); };
  $('csvB').onclick = () => { if (!F) return; const s0 = { N: F.N, h: F.h, psi: F.psi, w: F.w }, V = C.vel(s0); let t = `# Vyadh CFD Lab, lid-driven cavity, Re ${S.Re}, grid ${F.N}x${F.N}, ${S.beta ? 'central' : 'upwind'} scheme\ny,u_at_x=0.5,u_Ghia\n`;
    GH.y.slice().reverse().forEach((y, i) => { const gi = GH.y.length - 1 - i; t += `${y},${C.sample(V.u, F.N, 0.5, y).toFixed(6)},${GH.u[S.Re] ? GH.u[S.Re][gi] : ''}\n`; }); t += `\nx,v_at_y=0.5,v_Ghia\n`;
    GH.x.slice().reverse().forEach((x, i) => { const gi = GH.x.length - 1 - i; t += `${x},${C.sample(V.v, F.N, x, 0.5).toFixed(6)},${GH.v[S.Re] ? GH.v[S.Re][gi] : ''}\n`; });
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([t], { type: 'text/csv' })); a.download = `cavity-Re${S.Re}-${F.N}x${F.N}-centrelines.csv`; a.click(); };
  /* ---------- mesh study ---------- */
  $('study').onclick = () => { const w = worker(); if (!w) return; running = false; $('go').textContent = 'Run'; $('study').disabled = true; $('studyOut').innerHTML = ''; $('studyMsg').textContent = 'Starting…';
    w.postMessage({ cmd: 'study', grids: $('sset').value.split(',').map(Number), Re: S.Re, beta: S.beta, tol: 1e-7, max: 120000 }); };
  function studyDone(rows) {
    $('study').disabled = false; studyRows = rows; if (main) { F = main; draw(); }
    const r = (rows[2].N - 1) / (rows[1].N - 1), A = C.gci(rows[2].psi, rows[1].psi, rows[0].psi, r), B = C.gci(rows[2].uc, rows[1].uc, rows[0].uc, r), gv = GH.vortex[S.Re];
    $('studyMsg').textContent = `Re ${S.Re}, ${S.beta ? 'central' : 'upwind'} scheme, refinement ratio r = ${f(r, 0)}.`;
    const row = (k, a, b) => `<tr><td>${k}</td><td>${a}</td><td>${b}</td></tr>`;
    $('studyOut').innerHTML = `<table class="st"><tr><th>Grid</th><th>Primary vortex ψ</th><th>u at the centre</th></tr>${rows.map(x => row(`${x.N} × ${x.N}`, f(x.psi, 6), f(x.uc, 5))).join('')}
      ${row('Observed order p', f(A.p, 2), f(B.p, 2))}${row('Richardson extrapolation', f(A.ext, 6), f(B.ext, 5))}${row('GCI, finest grid', f(A.gci * 100, 3) + '%', f(B.gci * 100, 3) + '%')}${gv ? row('Ghia et al. (129 × 129)', f(gv[0], 6), '–') : ''}</table>
      <p class="c">${A.oscill ? 'The solutions oscillate with refinement, so the observed order is unreliable: refine further. ' : ''}A GCI of ${f(A.gci * 100, 2)}% means the finest-grid vortex strength is expected to lie within that band of the grid-independent answer. ${A.p > 1.6 && A.p < 2.4 ? 'The observed order is close to the formal order 2 of the central scheme, so the grids are in the asymptotic range and the estimate is reliable.' : `The observed order ${f(A.p, 2)} is far from ${S.beta ? 'the formal order 2' : 'the order of the scheme'}: the grids are not yet in the asymptotic range${S.beta ? '' : ' and first-order upwind is still dominated by numerical diffusion'}, so treat the GCI with caution and refine further.`}</p>`;
    drawStudy(rows, A); window.CfdView = Object.assign(window.CfdView || { S }, { gci: A.gci });
  }
  function drawStudy(rows, A) {
    const c = $('c4'); c.hidden = false; const hs = rows.map(x => 1 / (x.N - 1)), ys = rows.map(x => x.psi), all = ys.concat([A.ext]), lo = Math.min(...all), hi = Math.max(...all), pad = (hi - lo) * 0.25 || 1e-4;
    const [X, Y, gg] = axes(c, 66, 16, 14, 40, [0, hs[0] * 1.1], [lo - pad, hi + pad], 'Grid spacing h', 'Primary vortex ψ');
    gg.strokeStyle = '#9AA8B6'; gg.setLineDash([4, 4]); gg.beginPath(); for (let i = 0; i <= 60; i++) { const h = hs[0] * 1.1 * i / 60, v = A.ext + (ys[2] - A.ext) * Math.pow(h / hs[2], A.p); i ? gg.lineTo(X(h), Y(v)) : gg.moveTo(X(h), Y(v)); } gg.stroke(); gg.setLineDash([]);
    gg.fillStyle = '#1F5E99'; rows.forEach((x, i) => { gg.beginPath(); gg.arc(X(hs[i]), Y(ys[i]), 6, 0, 7); gg.fill(); gg.fillStyle = '#334'; gg.textAlign = 'left'; gg.fillText(`${x.N}²`, X(hs[i]) + 9, Y(ys[i]) - 6); gg.fillStyle = '#1F5E99'; });
    gg.fillStyle = '#16A37F'; gg.beginPath(); gg.arc(X(0), Y(A.ext), 6, 0, 7); gg.fill(); gg.textAlign = 'left'; gg.fillText('h → 0 (Richardson)', X(0) + 10, Y(A.ext) + 4);
  }

  /* ---------- y+ calculator ---------- */
  const FL = { air: { rho: 1.225, mu: 1.789e-5, n: 'Air, sea level' }, water: { rho: 998.2, mu: 1.002e-3, n: 'Water, 20 °C' } };
  function yplus() {
    const U = +$('yU').value, L = +$('yL').value, yp = +$('yY').value, gr = +$('yG').value, fl = FL[$('yF').value];
    if (!(U > 0 && L > 0 && yp > 0 && gr > 1)) { $('yOut').innerHTML = '<div><span>Check the inputs</span><b>–</b><small>all values must be positive, growth above 1</small></div>'; return; }
    const Re = fl.rho * U * L / fl.mu, Cf = Re > 5e5 ? 0.026 / Math.pow(Re, 1 / 7) : 1.328 / Math.sqrt(Re), tw = 0.5 * Cf * fl.rho * U * U, us = Math.sqrt(tw / fl.rho), dy = yp * fl.mu / (fl.rho * us), d = Re > 5e5 ? 0.37 * L / Math.pow(Re, 0.2) : 5 * L / Math.sqrt(Re), n = Math.ceil(Math.log(1 + d * (gr - 1) / dy) / Math.log(gr));
    const u = v => v >= 1 ? f(v, 3) + ' m' : v >= 1e-3 ? f(v * 1000, 3) + ' mm' : f(v * 1e6, 2) + ' µm';
    $('yOut').innerHTML = [['Reynolds number', Re.toExponential(2), Re > 5e5 ? 'turbulent boundary layer' : 'laminar boundary layer'], ['First cell height Δy', u(dy), `for y⁺ = ${yp}; cell centre at Δy/2 in a finite-volume code`], ['Boundary layer δ', u(d), Re > 5e5 ? '0.37 L / Re^0.2 at the end of the plate' : '5 L / √Re'], ['Prism layers to cover δ', isFinite(n) ? n : '–', `growth ratio ${gr}`],
      ['Skin friction C_f', f(Cf, 5), Re > 5e5 ? '0.026 / Re^(1/7)' : '1.328 / √Re (Blasius)'], ['Friction velocity u*', f(us, 4) + ' m/s', `wall shear ${f(tw, 3)} Pa`]].map(x => `<div><span>${x[0]}</span><b>${x[1]}</b><small>${x[2]}</small></div>`).join('');
    $('yNote').textContent = yp <= 5 ? 'y⁺ near 1 resolves the viscous sublayer: the right choice for k-ω SST and other low-Re wall treatments.' : yp >= 30 && yp <= 300 ? 'y⁺ between 30 and 300 puts the first cell in the log layer: use wall functions, as with standard k-ε.' : 'Avoid 5 < y⁺ < 30, the buffer layer, where neither wall treatment is accurate.';
  }
  ['yU', 'yL', 'yY', 'yG', 'yF'].forEach(id => $(id).addEventListener('input', yplus)); yplus();

  /* ---------- try buttons ---------- */
  document.querySelectorAll('[data-try]').forEach(b => b.onclick = () => {
    const k = b.dataset.try;
    if (k === 'up') Object.assign(S, { Re: 1000, N: 33, beta: 0 }); if (k === 'cd') Object.assign(S, { Re: 1000, N: 33, beta: 1 }); if (k === 'fine') Object.assign(S, { Re: 1000, N: 129, beta: 1 }); if (k === 'low') Object.assign(S, { Re: 10, N: 65, beta: 1 });
    $('re').value = S.Re; setSeg('reP', S.Re); setSeg('grid', S.N); setSeg('sch', S.beta); labels(); start(); $('stageWrap').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  });

  /* ---------- lab record ---------- */
  window.LabRecordData = function () {
    if (!R) return null; const n = (v, d) => v == null || !isFinite(v) ? '–' : (v < 0 ? '−' : '') + Math.abs(v).toFixed(d), gu = GH.u[S.Re], gvx = GH.vortex[S.Re];
    const fig = (id, cap) => { const c = $(id); return { src: c.toDataURL('image/png'), fmt: 'PNG', w: c.width, h: c.height, caption: cap, maxW: id === 'cf' ? 150 : 130 }; };
    const obs = [{ caption: 'Run', head: ['Quantity', 'Value'], widths: [2, 1.4], left: [0], rows: [['Reynolds number', String(S.Re)], ['Grid', `${F.N} × ${F.N}, Δx = ${n(F.h, 5)}`], ['Convection scheme', S.beta ? 'central (2nd order), deferred correction' : 'upwind (1st order)'], ['Iterations, time', `${R.it}, ${n(R.ms / 1000, 1)} s`], ['Primary vortex ψ, centre', `${n(R.vx.psi, 5)} at (${n(R.vx.x, 3)}, ${n(R.vx.y, 3)})`]] }];
    if (gu) obs.push({ caption: 'u along the vertical centreline against Ghia et al. (1982)', head: ['y', 'u (this run)', 'u (Ghia)', 'Difference'], rows: GH.y.map((y, i) => [n(y, 4), n(R.c.u[i], 5), n(gu[i], 5), n(R.c.u[i] - gu[i], 5)]) });
    if (studyRows) { const r = (studyRows[2].N - 1) / (studyRows[1].N - 1), A = C.gci(studyRows[2].psi, studyRows[1].psi, studyRows[0].psi, r); obs.push({ caption: 'Grid independence study', head: ['Grid', 'ψ min', 'u centre'], rows: studyRows.map(x => [`${x.N} × ${x.N}`, n(x.psi, 6), n(x.uc, 5)]).concat([['p, extrapolated', n(A.p, 3), n(A.ext, 6)], ['GCI fine', n(A.gci * 100, 3) + '%', '']]) }); }
    return { page: 'cfd-lab.html', file: `Lab record - Lid-driven cavity Re ${S.Re}`, short: 'Lid-driven cavity CFD', title: `CFD simulation of the lid-driven cavity at Re = ${S.Re} and validation against Ghia et al.`,
      aim: `To solve the steady incompressible flow in a square cavity driven by a moving lid at Re = ${S.Re}, to check convergence, and to validate the solution against the benchmark of Ghia, Ghia and Shin (1982)${studyRows ? ', with a grid independence study' : ''}.`,
      apparatus: ['Vyadh CFD Lab (finite-difference stream function-vorticity solver, runs in the browser)', `Uniform ${F.N} × ${F.N} grid`, `${S.beta ? 'Central' : 'Upwind'} differencing for convection, central for diffusion`],
      theory: ['In two dimensions the incompressible Navier-Stokes equations can be written for the stream function ψ and vorticity ω, which removes the pressure:', { f: '∇²ψ = −ω,   u ∂ω/∂x + v ∂ω/∂y = (1/Re) ∇²ω,   u = ∂ψ/∂y,  v = −∂ψ/∂x' }, 'ψ = 0 on all walls. The wall vorticity follows from the no-slip condition by Thom\'s formula:', { f: 'ω_wall = −2ψ₁/Δx² − 2U_wall/Δx' }, 'The Poisson equation is solved by successive over-relaxation and the vorticity equation by Gauss-Seidel iteration, until the scaled residual falls below 10⁻⁶.'],
      procedure: ['Open vyadhaerospace.online/cfd-lab.html.', `Set Re = ${S.Re}, the ${F.N} × ${F.N} grid and the ${S.beta ? 'central' : 'upwind'} scheme, and run.`, 'Watch the residual history until the solution converges.', 'Compare the centreline velocity profiles and the primary vortex with Ghia et al.', ...(studyRows ? ['Run the mesh study on three grids and compute the grid convergence index.'] : [])],
      observations: obs, figures: [fig('cf', 'Flow field with streamlines'), fig('c1', 'Residual history'), fig('c2', 'u along the vertical centreline'), fig('c3', 'v along the horizontal centreline'), ...(studyRows ? [fig('c4', 'Primary vortex strength against grid spacing')] : [])],
      calc: [`Δx = 1/(N − 1) = ${n(F.h, 5)}, cell Reynolds number Re·Δx = ${n(S.Re * F.h, 2)}.`, `SOR factor ω = 2/(1 + sin(πΔx)) = ${n(2 / (1 + Math.sin(Math.PI * F.h)), 4)}.`, gu ? `RMS difference from Ghia: u ${n(R.rms, 5)}, v ${n(R.rmsv, 5)}.` : 'No benchmark data at this Reynolds number.', gvx ? `Primary vortex ψ = ${n(R.vx.psi, 5)} against ${gvx[0]}, a difference of ${n(Math.abs(R.vx.psi / gvx[0] - 1) * 100, 2)}%.` : ''].filter(Boolean),
      result: [`The solution converged in ${R.it} iterations.`, gvx ? `The primary vortex (ψ = ${n(R.vx.psi, 4)} at (${n(R.vx.x, 3)}, ${n(R.vx.y, 3)})) agrees with Ghia et al. (${gvx[0]} at (${gvx[1]}, ${gvx[2]})) within ${n(Math.abs(R.vx.psi / gvx[0] - 1) * 100, 1)}%.` : `Primary vortex ψ = ${n(R.vx.psi, 4)} at (${n(R.vx.x, 3)}, ${n(R.vx.y, 3)}).`],
      conclusion: [S.beta ? 'Central differencing gives second-order accuracy; on a fine grid the centreline profiles fall on the benchmark points.' : 'First-order upwind smears the flow by numerical diffusion: the vortex is weaker and the profiles miss the benchmark at higher Re.', 'Convergence of the residual shows the equations are satisfied on this grid; only a grid study shows how close the grid is to the exact answer.'],
      errors: ['Discretisation error from the finite grid, largest near the singular top corners.', 'The convergence criterion leaves a small iteration error.', 'Ghia et al. used a 129 × 129 grid, so the benchmark itself carries a small discretisation error.'],
      viva: [['Why use the stream function-vorticity form?', 'In 2D it satisfies continuity exactly and removes pressure, leaving two scalar equations.'], ['What is the difference between verification and validation?', 'Verification checks that the equations are solved correctly (convergence, grid studies); validation checks that they model reality, by comparing with trusted data.'], ['Why does upwind differencing add numerical diffusion?', 'Its truncation error contains a second-derivative term like an extra viscosity of about UΔx/2, which grows with the cell Reynolds number.']] };
  };
  labels(); size(); start();
})();
