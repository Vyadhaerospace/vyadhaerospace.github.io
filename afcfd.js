/* Vyadh Airfoil CFD Studio page: C-grid view, checks, run queue, case pack download, results reader. */
(function () {
  'use strict';
  const V = window.VAF, $ = id => document.getElementById(id), RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const LV = { coarse: Math.SQRT1_2, medium: 1, fine: Math.SQRT2 };
  const S = { code: '0012', af: null, Re: 6e6, yplus: 1, level: 'medium', farfield: 100, wa: false, a0: 0, a1: 12, as: 4, SST: true, SA: false, ns: null, nw: null, nj: null, fix: {}, view: 'mesh', res: { runs: [], log: null } };
  window.AFView = S;
  const fmtRe = r => r >= 1e6 ? (r / 1e6).toFixed(r < 1e7 ? 2 : 1).replace(/\.?0+$/, '') + ' million' : Math.round(r / 1000) + ' thousand';

  /* ---------- controls ---------- */
  function seg(el, items, cur, on) { el.innerHTML = ''; items.forEach(([v, t]) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.setAttribute('aria-pressed', String(v === cur)); b.onclick = () => { [...el.children].forEach(c => c.setAttribute('aria-pressed', 'false')); b.setAttribute('aria-pressed', 'true'); on(v); }; el.appendChild(b); }); }
  seg($('afP'), [['0012', '0012'], ['2412', '2412'], ['4412', '4412'], ['23012', '23012']], '0012', v => { $('code').value = v; setAf(v); });
  seg($('lvP'), [['coarse', 'Coarse'], ['medium', 'Medium'], ['fine', 'Fine']], 'medium', v => { S.level = v; S.ns = S.nw = S.nj = null; build(); });
  seg($('ypP'), [[1, 'y⁺ ≈ 1 (resolve wall)'], [50, 'y⁺ ≈ 50 (wall functions)']], 1, v => { S.yplus = v; build(); });
  seg($('ffP'), [[50, 'Far field 50c'], [100, '100c'], [250, '250c']], 100, v => { S.farfield = v; build(); });
  seg($('viewS'), [['mesh', 'Mesh'], ['ortho', 'Orthogonality'], ['size', 'Cell size']], 'mesh', v => { S.view = v; draw(); });
  $('code').addEventListener('change', () => setAf($('code').value));
  $('upB').onclick = () => $('upF').click();
  $('upF').onchange = e => { const f = e.target.files[0]; if (!f) return; f.text().then(t => { try { S.af = V.parseDat(t); S.code = null; $('afErr').hidden = true; [...$('afP').children].forEach(c => c.setAttribute('aria-pressed', 'false')); $('code').value = ''; build(); flash(S.af.name + (S.af.teGap > 0.002 ? ' (open trailing edge closed at its mid point)' : '')); } catch (er) { showErr(er.message); } }); };
  const reEl = $('re'); reEl.oninput = () => { S.Re = Math.pow(10, +reEl.value); labelRe(); clearTimeout(reEl._t); reEl._t = setTimeout(build, 120); };
  function labelRe() { $('vre').textContent = fmtRe(S.Re); $('hre').textContent = `Chord 1 m in air (ν = 1.5×10⁻⁵ m²/s): free stream ${(S.Re * 1.5e-5).toFixed(1)} m/s.`; }
  ['a0', 'a1', 'as'].forEach(k => $(k).addEventListener('input', () => { S[k] = +$(k).value; queueView(); plots(); }));
  $('mSST').onchange = e => { S.SST = e.target.checked; queueView(); }; $('mSA').onchange = e => { S.SA = e.target.checked; queueView(); };
  $('wa').onchange = e => { S.wa = e.target.checked; build(); };
  ['nS', 'nW', 'nJ'].forEach((k, i) => $(k).addEventListener('change', () => { S[['ns', 'nw', 'nj'][i]] = Math.max(20, Math.min(400, Math.round(+$(k).value) || 0)); build(); }));
  function showErr(m) { $('afErr').textContent = m; $('afErr').hidden = false; }
  function setAf(code) { try { S.af = V.naca(code); S.code = String(code).replace(/\D/g, ''); $('afErr').hidden = true; build(); } catch (er) { showErr(er.message); } }

  /* ---------- grid ---------- */
  const counts = () => { const f = LV[S.level]; return { ns: S.ns || Math.round(128 * f), nw: S.nw || Math.round(64 * f), nj: S.nj || Math.round(128 * f) }; };
  const opts = (lvl) => { const c = lvl ? { ns: Math.round(128 * LV[lvl]), nw: Math.round(64 * LV[lvl]), nj: Math.round(128 * LV[lvl]) } : counts(); return Object.assign({ Re: S.Re, nu: 1.5e-5, yplus: S.yplus, farfield: S.farfield, wakeAligned: S.wa, alpha: (S.a0 + S.a1) / 2 }, c, S.fix); };
  function build() {
    if (!S.af) return; const t0 = performance.now(); S.g = V.cgrid(S.af, opts()); S.q = V.quality(S.g); S.adv = V.advise(S.g, S.q, opts()); S.ms = performance.now() - t0;
    const c = counts(); $('nS').value = c.ns; $('nW').value = c.nw; $('nJ').value = c.nj;
    prepPredict(); hud(); outs(); advView(); queueView(); plots(); if (!S.cam) zoomTo('af', true); draw();
  }
  function hud() { const g = S.g, f = g.flow; $('hud').innerHTML = `<span class="k">${g.name}</span><span>${g.cells.toLocaleString('en-IN')} cells</span><span>Re ${fmtRe(f.Re)}</span><span>first cell ${f.dy1.toExponential(2)} m</span><span>built in ${Math.round(S.ms)} ms</span>`; }
  function outs() {
    const g = S.g, q = S.q, lv = (ok, w) => `<span class="lv ${ok ? 'lv1' : w ? 'lv2' : 'lv3'}">${ok ? 'Good' : w ? 'Check' : 'Fix'}</span>`;
    $('outs').innerHTML = [
      ['Cells', g.cells.toLocaleString('en-IN'), `${g.NI - 1} round × ${g.NJ} out`],
      ['Normal growth ratio', g.ratioJ.toFixed(3), lv(g.ratioJ <= 1.18, g.ratioJ <= 1.25)],
      ['Max non-orthogonality', q.nonOrthoMax.toFixed(1) + '°', lv(q.nonOrthoMax <= 45, q.nonOrthoMax <= 70)],
      ['Wall spacing', g.flow.dy1.toExponential(2) + ' m', 'y⁺ ≈ ' + S.yplus + ' at the cell centre'],
      ['Folded cells', String(q.negative), lv(!q.negative, false)],
      ['Wake growth ratio', g.ratioW.toFixed(3), lv(g.ratioW <= 1.2, g.ratioW <= 1.3)]
    ].map(([a, b, c]) => `<div><span>${a}</span><b>${b}</b><small>${c}</small></div>`).join('');
  }
  function advView() {
    const ul = $('adv'); ul.innerHTML = '';
    S.adv.forEach(a => { const li = document.createElement('li'); li.className = a.level === 'ok' ? '' : a.level; li.innerHTML = `<b>${a.title}</b><span>${a.what}</span>`; if (a.fix) { const b = document.createElement('button'); b.className = 'fixb'; b.type = 'button'; b.textContent = a.fix.label; b.onclick = () => applyFix(a.fix.set); li.appendChild(b); } ul.appendChild(li); });
  }
  function applyFix(set) {
    Object.entries(set).forEach(([k, v]) => { if (k === 'yplus') { S.yplus = v; seg($('ypP'), [[1, 'y⁺ ≈ 1 (resolve wall)'], [50, 'y⁺ ≈ 50 (wall functions)']], v, w => { S.yplus = w; build(); }); } else if (k === 'farfield') { S.farfield = v; seg($('ffP'), [[50, 'Far field 50c'], [100, '100c'], [250, '250c']], v, w => { S.farfield = w; build(); }); } else if (k === 'ns' || k === 'nw' || k === 'nj') S[k] = v; else S.fix[k] = v; });
    build(); flash('Fix applied, mesh rebuilt');
  }

  /* ---------- quick prediction (panel + boundary layer) ---------- */
  function prepPredict() {
    S.pred = null; if (!window.VWT) return;
    try { const L = S.af.loop, n = 160, X = [], Y = []; for (let k = 0; k <= n; k++) { const p = L[Math.round(k * (L.length - 1) / n)]; X.push(p[0]); Y.push(p[1]); } const geo = { X, Y }, P = VWT.panelPrep(geo); const c0 = VWT.panelAt(P, 0).cl, c4 = VWT.panelAt(P, 4).cl, a0 = -c0 / ((c4 - c0) / 4);
      S.pred = { P, a0 }; } catch (e) { S.pred = null; }
  }
  /* lift-curve slope calibrated with McCroskey's (1987) NACA 0012 correlation, beta*Cl_alpha = 0.1025 + 0.00485 log10(Re/1e6) per degree,
     against the inviscid panel slope of the same section (0.1203 per degree); boundary layer tripped near the leading edge as in a fully turbulent RANS run */
  const slopeFix = () => (0.1025 + 0.00485 * Math.log10(Math.max(2e5, Math.min(2e7, S.Re)) / 1e6)) / 0.1203;
  function predict(a) { if (!S.pred) return null; try { const R = VWT.panelAt(S.pred.P, a), v = VWT.viscous(R, S.Re, { trip: 0.05, a0: S.pred.a0 * Math.PI / 180 }); return { cl: v.cl * slopeFix() / Math.max(0.75, v.K || 1), cd: v.cd }; } catch (e) { return null; } }
  const isRef = () => S.code === '0012' && S.Re > 2.5e6 && S.Re < 1.2e7;

  /* ---------- queue and packs ---------- */
  function angles() { const out = [], st = Math.max(0.5, Math.abs(S.as) || 1), a = Math.min(S.a0, S.a1), b = Math.max(S.a0, S.a1); for (let x = a; x <= b + 1e-9 && out.length < 40; x += st) out.push(Math.round(x * 100) / 100); return out; }
  function queue() { const m = []; if (S.SST) m.push('kOmegaSST'); if (S.SA) m.push('SA'); if (!m.length) m.push('kOmegaSST'); const q = []; angles().forEach(a => m.forEach(md => q.push({ name: `a${String(a).replace('-', 'm').replace('.', 'p')}_${md === 'SA' ? 'SA' : 'SST'}`, mesh: S.level, alpha: a, model: md }))); return q; }
  function queueView() {
    if (!S.g) return; const q = queue(); $('qn').textContent = q.length + (q.length === 1 ? ' case' : ' cases');
    const ref = isRef();
    $('qt').innerHTML = `<tr><th>Case</th><th>α</th><th>Model</th><th class="r">Cl est.</th><th class="r">Cd est.</th>${ref ? '<th class="r">NASA Cl</th>' : ''}</tr>` + q.map(r => { const p = predict(r.alpha), L = ref ? V.ladsonAt(r.alpha) : null; return `<tr><td>${r.name}</td><td>${r.alpha}°</td><td>${r.model === 'SA' ? 'S-A' : 'SST'}</td><td class="r">${p ? p.cl.toFixed(3) : '–'}</td><td class="r">${p ? p.cd.toFixed(4) : '–'}</td>${ref ? `<td class="r">${L ? L.cl.toFixed(3) : '–'}</td>` : ''}</tr>`; }).join('');
    const mb = S.g.cells * 2.6e-4; $('packNote').textContent = `${q.length} case folder${q.length > 1 ? 's' : ''} sharing one ${S.g.cells.toLocaleString('en-IN')}-cell mesh, about ${Math.max(1, Math.round(mb))} MB unzipped. Runs on OpenFOAM v1912 or newer (openfoam.com) on Linux, macOS, WSL or Docker. Each case takes a few minutes on one core.`;
  }
  async function deflate(raw) { const cs = new CompressionStream('deflate-raw'), w = cs.writable.getWriter(); w.write(raw); w.close(); return new Uint8Array(await new Response(cs.readable).arrayBuffer()); }
  async function download(files, name) {
    const parts = await V.zip(files, typeof CompressionStream !== 'undefined' ? deflate : null, name), blob = new Blob(parts, { type: 'application/zip' }), a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name + '.zip'; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
    flash(`${name}.zip ready (${(blob.size / 1048576).toFixed(1)} MB)`); S.downloaded = true;
  }
  const slug = () => (S.code ? 'naca' + S.code : 'airfoil') + '-re' + (S.Re / 1e6).toFixed(2).replace('.', 'p') + 'm';
  $('dlPack').onclick = async () => { const b = $('dlPack'); b.disabled = true; b.textContent = 'Building…'; await new Promise(r => setTimeout(r, 30)); try { const q = queue().map(r => Object.assign({}, r, S.fix)); await download(V.pack({ [S.level]: S.g }, q, { yplus: S.yplus }), slug() + '-sweep'); } catch (e) { flash('Could not build the pack: ' + e.message); } b.disabled = false; b.textContent = 'Download OpenFOAM case pack'; };
  $('dlInd').onclick = async () => { const b = $('dlInd'); b.disabled = true; b.textContent = 'Building 3 meshes…'; await new Promise(r => setTimeout(r, 30));
    try { const a = angles().reduce((p, x) => Math.abs(x - 8) < Math.abs(p - 8) ? x : p, angles()[0]), md = S.SST || !S.SA ? 'kOmegaSST' : 'SA', meshes = {}, q = [];
      ['coarse', 'medium', 'fine'].forEach(l => { meshes[l] = V.cgrid(S.af, Object.assign(opts(l), { alpha: a })); q.push(Object.assign({ name: 'indep-' + l, mesh: l, alpha: a, model: md }, S.fix)); });
      await download(V.pack(meshes, q, { yplus: S.yplus, independence: true }), slug() + '-independence-a' + a); } catch (e) { flash('Could not build the pack: ' + e.message); }
    b.disabled = false; b.textContent = 'Independence pack'; };

  /* ---------- mesh canvas ---------- */
  const cv = $('mc'), ctx = cv.getContext('2d'); let W = 0, H = 0, DPR = 1;
  function size() { const r = cv.parentElement.getBoundingClientRect(); DPR = Math.min(2, devicePixelRatio || 1); W = r.width; H = Math.max(300, Math.min(560, Math.round(W * (innerWidth < 640 ? 0.85 : 0.56)))); if (document.fullscreenElement && cv.closest('.lfx-fs, :fullscreen')) H = Math.max(H, innerHeight - 160); cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR); cv.style.height = H + 'px'; draw(); }
  const VIEWS = { far: [0.5, 0, 2.3], af: [0.5, 0, 1.45], le: [0.01, 0, 0.09], te: [1.0, 0, 0.09] };
  function zoomTo(k, now) { const v = VIEWS[k], R = S.g ? S.g.R : 100, span = k === 'far' ? R * v[2] : v[2]; const tgt = { x: k === 'far' ? S.g.TE[0] + R * 0.25 : v[0] + (k === 'te' ? 0.01 : 0), y: 0, s: Math.min(W, H * 1.6) / span };
    if (now || RM || !S.cam) { S.cam = tgt; draw(); return; } const s0 = Object.assign({}, S.cam), t0 = performance.now(); (function step(t) { const u = Math.min(1, (t - t0) / 600), e = u < .5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2, ls = Math.log(s0.s) + (Math.log(tgt.s) - Math.log(s0.s)) * e; S.cam = { x: s0.x + (tgt.x - s0.x) * e, y: s0.y + (tgt.y - s0.y) * e, s: Math.exp(ls) }; draw(); if (u < 1) requestAnimationFrame(step); })(t0); }
  $('zb').onclick = e => { const k = e.target.dataset && e.target.dataset.z; if (k) zoomTo(k); };
  let raf = 0; function draw() { if (raf) return; raf = requestAnimationFrame(() => { raf = 0; paint(); }); }
  const col = t => { t = Math.max(0, Math.min(1, t)); const st = [[27, 58, 140], [31, 182, 232], [60, 208, 112], [242, 212, 58], [232, 64, 44]], f = t * 4, i = Math.min(3, Math.floor(f)), u = f - i, a = st[i], b = st[i + 1]; return `rgb(${a[0] + (b[0] - a[0]) * u | 0},${a[1] + (b[1] - a[1]) * u | 0},${a[2] + (b[2] - a[2]) * u | 0})`; };
  function paint() {
    if (!S.g || !S.cam) return; const g = S.g, { NI, NJ, X, Y } = g, c = S.cam, sx = x => (x - c.x) * c.s + W / 2, sy = y => H / 2 - (y - c.y) * c.s;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0); ctx.fillStyle = '#16181A'; ctx.fillRect(0, 0, W, H);
    const x0 = c.x - W / 2 / c.s, x1 = c.x + W / 2 / c.s, y0 = c.y - H / 2 / c.s, y1 = c.y + H / 2 / c.s;
    if (S.view !== 'mesh') {
      /* colour every visible cell by the chosen metric */
      const NC = NI - 1; let lo = 0, hi = 1;
      if (S.view === 'size') { lo = Math.log10(Math.max(1e-12, S.q.minArea)); hi = Math.log10(S.farfield * S.farfield * 0.002); }
      for (let j = 0; j < NJ; j++) for (let i = 0; i < NC; i++) {
        const k0 = j * NI + i, k1 = k0 + 1, k2 = k1 + NI, k3 = k0 + NI, ax = X[k0], bx = X[k1], cx2 = X[k2], dx = X[k3], ay = Y[k0], by = Y[k1], cy2 = Y[k2], dy = Y[k3];
        const mnx = Math.min(ax, bx, cx2, dx), mxx = Math.max(ax, bx, cx2, dx), mny = Math.min(ay, by, cy2, dy), mxy = Math.max(ay, by, cy2, dy); if (mxx < x0 || mnx > x1 || mxy < y0 || mny > y1) continue;
        let t; if (S.view === 'ortho') { const e1x = bx - ax, e1y = by - ay, e2x = dx - ax, e2y = dy - ay, cs = Math.abs(e1x * e2x + e1y * e2y) / (Math.hypot(e1x, e1y) * Math.hypot(e2x, e2y) + 1e-30); t = Math.asin(Math.min(1, cs)) * 180 / Math.PI / 45; }
        else { const A = 0.5 * Math.abs((cx2 - ax) * (dy - by) - (cy2 - ay) * (dx - bx)); t = (Math.log10(A + 1e-30) - lo) / (hi - lo); }
        ctx.fillStyle = col(t); ctx.beginPath(); ctx.moveTo(sx(ax), sy(ay)); ctx.lineTo(sx(bx), sy(by)); ctx.lineTo(sx(cx2), sy(cy2)); ctx.lineTo(sx(dx), sy(dy)); ctx.closePath(); ctx.fill();
      }
      $('lgq').hidden = false; if (S.view === 'ortho') { $('lgqT').textContent = 'Angle off 90° between grid lines'; $('lgq0').textContent = '0°'; $('lgq1').textContent = '45°+'; } else { $('lgqT').textContent = 'Cell area (log scale)'; $('lgq0').textContent = '10^' + Math.round(lo); $('lgq1').textContent = '10^' + Math.round(hi); }
    } else $('lgq').hidden = true;
    /* grid lines: skip lines that would be closer than about 1.2 px to keep it readable and fast */
    ctx.lineWidth = 0.7; ctx.strokeStyle = S.view === 'mesh' ? 'rgba(125,184,240,.55)' : 'rgba(18,19,21,.35)'; ctx.beginPath();
    let lastJ = -1e9;
    for (let j = 0; j <= NJ; j++) { const yy = Y[j * NI + g.iT0 + g.Ns], dd = Math.abs(yy - (lastJ === -1e9 ? 1e9 : lastJ)); if (j > 0 && j < NJ && dd * c.s < 1.2 && Math.abs(X[j * NI + g.iT0 + g.Ns] - X[(j - 1) * NI + g.iT0 + g.Ns]) * c.s < 1.2 && j % 2) continue; lastJ = yy;
      let pen = false; for (let i = 0; i < NI; i++) { const k = j * NI + i, x = X[k], y = Y[k], inV = x > x0 - 50 / c.s && x < x1 + 50 / c.s && y > y0 - 50 / c.s && y < y1 + 50 / c.s; if (inV) { const px = sx(x), py = sy(y); if (pen) ctx.lineTo(px, py); else { ctx.moveTo(px, py); pen = true; } } else pen = false; } }
    for (let i = 0; i < NI; i++) { let pen = false; for (let j = 0; j <= NJ; j++) { const k = j * NI + i, x = X[k], y = Y[k], inV = x > x0 - 50 / c.s && x < x1 + 50 / c.s && y > y0 - 50 / c.s && y < y1 + 50 / c.s; if (inV) { const px = sx(x), py = sy(y); if (pen) ctx.lineTo(px, py); else { ctx.moveTo(px, py); pen = true; } } else pen = false; } }
    ctx.stroke();
    /* airfoil */
    ctx.fillStyle = '#E8F0F7'; ctx.beginPath(); g.surf.forEach((p, i) => i ? ctx.lineTo(sx(p[0]), sy(p[1])) : ctx.moveTo(sx(p[0]), sy(p[1]))); ctx.closePath(); ctx.fill();
    /* scale bar */
    const bar = Math.pow(10, Math.floor(Math.log10(120 / c.s))), bw = bar * c.s; ctx.strokeStyle = '#DCE8F3'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(14, H - 16); ctx.lineTo(14 + bw, H - 16); ctx.stroke(); ctx.fillStyle = '#DCE8F3'; ctx.font = '12px Archivo, system-ui'; ctx.fillText(bar >= 1 ? bar + ' chord' + (bar > 1 ? 's' : '') : bar + ' c', 14, H - 22);
  }
  /* pan and zoom */
  const ptr = new Map(); let pinch = null;
  cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); ptr.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (ptr.size === 2) { const [a, b] = [...ptr.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), s: S.cam.s }; } });
  cv.addEventListener('pointermove', e => { const p = ptr.get(e.pointerId); if (!p) return; if (ptr.size === 1) { S.cam.x -= (e.clientX - p.x) / S.cam.s; S.cam.y += (e.clientY - p.y) / S.cam.s; draw(); } p.x = e.clientX; p.y = e.clientY; if (ptr.size === 2 && pinch) { const [a, b] = [...ptr.values()]; S.cam.s = Math.max(2, Math.min(4e6, pinch.s * Math.hypot(a.x - b.x, a.y - b.y) / pinch.d)); draw(); } });
  const up = e => { ptr.delete(e.pointerId); if (ptr.size < 2) pinch = null; }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('wheel', e => { e.preventDefault(); const r = cv.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top, wx = S.cam.x + (mx - W / 2) / S.cam.s, wy = S.cam.y - (my - H / 2) / S.cam.s, f = Math.exp(-e.deltaY * 0.0015); S.cam.s = Math.max(2, Math.min(4e6, S.cam.s * f)); S.cam.x = wx - (mx - W / 2) / S.cam.s; S.cam.y = wy + (my - H / 2) / S.cam.s; draw(); }, { passive: false });
  addEventListener('resize', () => { clearTimeout(size._t); size._t = setTimeout(size, 120); }); document.addEventListener('fullscreenchange', () => setTimeout(size, 60));

  /* ---------- charts ---------- */
  function chart(id, o) {
    const c = $(id), x = c.getContext('2d'), w = c.width, h = c.height, m = { l: 58, r: 14, t: 28, b: 40 }; x.clearRect(0, 0, w, h);
    const X0 = o.x[0], X1 = o.x[1], lg = o.logy, Y0 = lg ? Math.log10(o.y[0]) : o.y[0], Y1 = lg ? Math.log10(o.y[1]) : o.y[1], px = v => m.l + (v - X0) / (X1 - X0) * (w - m.l - m.r), py = v => { const u = lg ? Math.log10(Math.max(1e-30, v)) : v; return h - m.b - (u - Y0) / (Y1 - Y0) * (h - m.t - m.b); };
    x.font = '13px Archivo, system-ui'; x.fillStyle = '#5B6B7C'; x.strokeStyle = '#E3EAF1'; x.lineWidth = 1;
    const ticks = (a, b, n) => { const st = Math.pow(10, Math.floor(Math.log10((b - a) / n))), f = [1, 2, 5, 10].find(k => (b - a) / (st * k) <= n) * st, out = []; for (let v = Math.ceil(a / f) * f; v <= b + 1e-9; v += f) out.push(+v.toPrecision(6)); return out; };
    ticks(X0, X1, 6).forEach(v => { x.beginPath(); x.moveTo(px(v), m.t); x.lineTo(px(v), h - m.b); x.stroke(); x.fillText(o.fx ? o.fx(v) : v, px(v) - 10, h - m.b + 18); });
    (lg ? Array.from({ length: Math.floor(Y1) - Math.ceil(Y0) + 1 }, (_, i) => Math.pow(10, Math.ceil(Y0) + i)) : ticks(Y0, Y1, 5)).forEach(v => { x.beginPath(); x.moveTo(m.l, py(v)); x.lineTo(w - m.r, py(v)); x.stroke(); x.fillText(lg ? '1e' + Math.round(Math.log10(v)) : v, 6, py(v) + 4); });
    x.fillStyle = '#5B6B7C'; x.fillText(o.xl, w - m.r - x.measureText(o.xl).width, h - 6); x.fillText(o.yl, 6, 16);
    x.save(); x.beginPath(); x.rect(m.l, m.t, w - m.l - m.r, h - m.t - m.b); x.clip();
    (o.series || []).forEach(s => { x.strokeStyle = s.c; x.fillStyle = s.c; x.lineWidth = s.w || 2; if (s.dash) x.setLineDash(s.dash); else x.setLineDash([]);
      if (s.mark) s.p.forEach(p => { const X = px(p[0]), Y = py(p[1]); x.beginPath(); if (s.mark === 'sq') x.rect(X - 4, Y - 4, 8, 8); else x.arc(X, Y, 4.5, 0, 7); s.hollow ? x.stroke() : x.fill(); });
      else { x.beginPath(); s.p.forEach((p, i) => i ? x.lineTo(px(p[0]), py(p[1])) : x.moveTo(px(p[0]), py(p[1]))); x.stroke(); } });
    x.restore(); x.setLineDash([]);
    let ly = m.t + 6; (o.series || []).filter(s => s.n).forEach(s => { x.fillStyle = s.c; x.fillRect(w - m.r - 150, ly, 12, 3); x.fillStyle = '#464B53'; x.fillText(s.n, w - m.r - 132, ly + 5); ly += 18; });
  }
  function plots() {
    if (!S.pred) return; const A = angles(), lo = Math.min(-2, A[0] - 2), hi = Math.max(14, A[A.length - 1] + 2), line = [], polar = [];
    for (let a = lo; a <= hi + 1e-9; a += 0.5) { const p = predict(a); if (p) { line.push([a, p.cl]); polar.push([p.cd, p.cl]); } }
    const ref = isRef() ? V.LADSON.filter(r => r[0] >= lo && r[0] <= hi && r[0] < 17.5) : [], runs = S.res.runs.filter(r => r.alpha != null);
    const cls = line.map(p => p[1]).concat(ref.map(r => r[1]), runs.map(r => r.cl)), cmin = Math.min(...cls), cmax = Math.max(...cls);
    chart('pc', { x: [lo, hi], y: [Math.floor((cmin - 0.1) * 5) / 5, Math.ceil((cmax + 0.1) * 5) / 5], xl: 'α (°)', yl: 'Cl', series: [{ p: line, c: '#2E8FE0', n: 'Quick prediction' }, ref.length ? { p: ref.map(r => [r[0], r[1]]), c: '#F5A623', mark: 'sq', n: 'NASA (Ladson)' } : null, runs.length ? { p: runs.map(r => [r.alpha, r.cl]), c: '#0E9F6E', mark: 'o', n: 'OpenFOAM' } : null].filter(Boolean) });
    const cds = polar.map(p => p[0]).concat(ref.map(r => r[2]), runs.map(r => r.cd)).filter(v => v < 0.06);
    chart('dc', { x: [0, Math.max(0.02, Math.ceil(Math.max(...cds) * 1.15 * 200) / 200)], y: [Math.floor((cmin - 0.1) * 5) / 5, Math.ceil((cmax + 0.1) * 5) / 5], xl: 'Cd', yl: 'Cl', fx: v => v.toFixed(3), series: [{ p: polar.filter(p => p[0] < 0.06), c: '#2E8FE0' }, ref.length ? { p: ref.map(r => [r[2], r[1]]), c: '#F5A623', mark: 'sq' } : null, runs.length ? { p: runs.map(r => [r.cd, r.cl]), c: '#0E9F6E', mark: 'o' } : null].filter(Boolean) });
    $('pcN').textContent = isRef() ? 'NACA 0012 near Re 6 million: the orange squares are the tripped wind-tunnel data of NASA TM 4074, the usual validation set for turbulence models.' : 'NASA reference data are shown for the NACA 0012 between Re 2.5 and 12 million. For other airfoils compare with your own experiment or a published polar.';
  }

  /* ---------- results the user brings back ---------- */
  function readFiles(list) {
    const jobs = [...list].map(f => f.text().then(t => ({ n: f.name, t })));
    Promise.all(jobs).then(fs => { fs.forEach(f => ingest(f.n, f.t)); results(); });
  }
  function ingest(name, t) {
    try {
      if (/^case,Cl,Cd/m.test(t)) { t.split(/\r?\n/).slice(1).forEach(l => { const v = l.split(','); if (v.length < 3 || !isFinite(+v[1])) return; const m = /a(m?[\dp]+)_/.exec(v[0]); const al = m ? +m[1].replace('m', '-').replace('p', '.') : null; S.res.runs.push({ name: v[0], alpha: al, cl: +v[1], cd: +v[2], cm: +v[3], it: +v[4] }); }); return; }
      if (/Solving for|Time = /.test(t)) { S.res.log = V.readLog(t); S.res.logName = name; return; }
      const c = V.readCoeffs(t), n = c.Cl.length; S.res.coeff = c; S.res.runs.push({ name, alpha: null, cl: c.Cl[n - 1], cd: c.Cd[n - 1], cm: c.Cm ? c.Cm[n - 1] : null, it: c.it[n - 1] });
    } catch (e) { flash(name + ': ' + e.message); }
  }
  $('drop').onclick = () => $('dropF').click(); $('drop').onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('dropF').click(); } };
  $('dropF').onchange = e => readFiles(e.target.files);
  ['dragenter', 'dragover'].forEach(ev => $('drop').addEventListener(ev, e => { e.preventDefault(); $('drop').classList.add('on'); }));
  ['dragleave', 'drop'].forEach(ev => $('drop').addEventListener(ev, e => { e.preventDefault(); $('drop').classList.remove('on'); }));
  $('drop').addEventListener('drop', e => readFiles(e.dataTransfer.files));
  $('demo').onclick = () => { const D = window.VAF_VAL; if (!D) return; if (S.code !== '0012') { $('code').value = '0012'; S.af = V.naca('0012'); S.code = '0012'; } S.Re = 6e6; reEl.value = Math.log10(6e6); labelRe(); S.res = { runs: D.runs.slice(), log: V.readLog(D.log), logName: D.logName, gci: D.gci, demo: true }; build(); results(); flash('Loaded our OpenFOAM v1912 run of the NACA 0012'); S.demoLoaded = true; };
  function results() {
    const R = S.res; $('resWrap').hidden = !R.log; plots();
    if (R.log) { const L = R.log, keys = Object.keys(L.residuals), cs = ['#2E8FE0', '#0E9F6E', '#F5A623', '#C0392B', '#8E5CD9', '#5B6B7C'], its = L.iters ? keys.reduce((m, k) => Math.max(m, ...L.residuals[k].it), 1) : 1;
      const all = keys.flatMap(k => L.residuals[k].r).filter(v => v > 0), lo = Math.pow(10, Math.floor(Math.log10(Math.min(...all)))), hi = Math.pow(10, Math.ceil(Math.log10(Math.max(...all))));
      chart('rc', { x: [0, its], y: [lo, hi], logy: true, xl: 'iteration', yl: 'initial residual', series: keys.map((k, i) => ({ p: L.residuals[k].it.map((t, j) => [t, L.residuals[k].r[j]]).filter((_, j, a) => a.length < 1500 || j % Math.ceil(a.length / 1500) === 0), c: cs[i % cs.length], w: 1.5, n: k })) });
      $('resN').textContent = `${R.logName || 'log'}, ${L.last || L.iters} iterations`;
      const ul = $('doc'); ul.innerHTML = ''; L.issues.forEach(a => { const li = document.createElement('li'); li.className = a.level === 'ok' ? '' : a.level; li.innerHTML = `<b>${a.title}</b><span>${a.what}</span>${a.detail ? `<span style="font-family:ui-monospace,monospace;font-size:12px">${a.detail.replace(/</g, '&lt;')}</span>` : ''}`; (a.fix || []).forEach(f => { const b = document.createElement('button'); b.className = 'fixb'; b.type = 'button'; b.textContent = f.label; b.onclick = () => { if (f.set) { Object.assign(S.fix, f.set); build(); flash('Saved into the next case pack: download it again'); } else if (f.act === 'mesh') $('adv').scrollIntoView({ behavior: RM ? 'auto' : 'smooth', block: 'center' }); }; li.appendChild(b); }); ul.appendChild(li); }); }
    /* trust panel: compare runs at known angles with NASA where possible */
    const tr = $('trust'); tr.innerHTML = '';
    const cmp = R.runs.filter(r => r.alpha != null).map(r => { const L = isRef() ? V.ladsonAt(r.alpha) : null; return L ? Object.assign({ L }, r) : null; }).filter(Boolean);
    if (cmp.length) { const e = cmp.map(r => Math.abs(r.cl - r.L.cl) / Math.max(0.1, Math.abs(r.L.cl))), ed = cmp.map(r => Math.abs(r.cd - r.L.cd) / r.L.cd), me = Math.max(...e), md = Math.max(...ed), good = me < 0.05;
      tr.innerHTML = `<div class="trust ${good ? '' : 'w'}"><div><b>${good ? 'Agrees with the wind tunnel' : 'Check against the wind tunnel'}</b><br>Across ${cmp.length} angle${cmp.length > 1 ? 's' : ''}, lift is within ${(me * 100).toFixed(1)}% and drag within ${(md * 100).toFixed(0)}% of NASA TM 4074 (Ladson, tripped, Re 6 million). ${good ? 'Lift is inside the usual ±5% band for RANS before stall.' : 'More than 5% off usually means the mesh, the far field or convergence needs another look.'} Drag is harder: fully turbulent CFD and a tripped test differ by a few percent.</div></div>`; }
    /* GCI */
    const ind = R.runs.filter(r => /indep-(coarse|medium|fine)/.test(r.name)), gw = $('gciW');
    const G = R.gci || (ind.length === 3 ? (() => { const f = n => ind.find(r => r.name.indexOf(n) >= 0); return { rows: ['fine', 'medium', 'coarse'].map(n => ({ n, cl: f(n).cl, cd: f(n).cd })) }; })() : null);
    gw.hidden = !G; if (G) { const r = Math.SQRT2, rows = G.rows, gl = V.gci(rows[0].cl, rows[1].cl, rows[2].cl, r), gd = V.gci(rows[0].cd, rows[1].cd, rows[2].cd, r);
      $('gciT').innerHTML = `<tr><th></th><th class="r">Coarse</th><th class="r">Medium</th><th class="r">Fine</th><th class="r">Extrapolated</th><th class="r">GCI fine</th><th class="r">Order p</th></tr>` + [['Cl', 'cl', gl, 4], ['Cd', 'cd', gd, 5]].map(([n, k, gg, d]) => `<tr><td>${n}</td><td class="r">${rows[2][k].toFixed(d)}</td><td class="r">${rows[1][k].toFixed(d)}</td><td class="r">${rows[0][k].toFixed(d)}</td><td class="r">${gg.fext.toFixed(d)}</td><td class="r">${(gg.gci * 100).toFixed(2)}%</td><td class="r">${isFinite(gg.p) ? gg.p.toFixed(2) : '–'}</td></tr>`).join('');
      $('gciN').textContent = `Refinement ratio √2 (cells ×2 per level). ${gl.note}. A GCI of a few percent or less on the fine grid means the mesh is no longer what limits the answer.`; }
  }

  /* ---------- misc ---------- */
  let ft = 0; function flash(m) { let f = $('flashA'); if (!f) { f = document.createElement('div'); f.id = 'flashA'; f.className = 'flash'; f.setAttribute('role', 'status'); cv.parentElement.appendChild(f); } f.textContent = m; f.classList.add('on'); clearTimeout(ft); ft = setTimeout(() => f.classList.remove('on'), 3200); }
  labelRe(); S.af = V.naca('0012'); size(); build(); size();
  window.LabChallenges = [
    { id: 'green', t: 'All green', g: 'Make every mesh check pass with no warnings.', h: 'Try the medium mesh with y⁺ ≈ 1 and a 100-chord far field.', c: () => S.adv && S.adv.every(a => a.level === 'ok') },
    { id: 'cam', t: 'Cambered', g: 'Mesh a cambered airfoil such as the NACA 2412 or 23012.', h: 'Use the airfoil buttons or type a code.', c: () => S.code && S.code !== '0012' && /^[1-9]/.test(S.code) },
    { id: 'wf', t: 'Wall functions', g: 'Switch to y⁺ ≈ 50 and see how much taller the first cell gets.', h: 'The y⁺ buttons are under Mesh.', c: () => S.yplus >= 30 },
    { id: 'pack', t: 'Ship it', g: 'Download an OpenFOAM case pack.', h: 'The button is under the run queue.', c: () => !!S.downloaded },
    { id: 'val', t: 'Validate', g: 'Load our OpenFOAM run and compare it with NASA data.', h: 'Find it under Bring your results back.', c: () => !!S.demoLoaded }];
})();
