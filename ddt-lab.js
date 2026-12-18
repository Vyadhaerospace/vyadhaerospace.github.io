/* Vyadh DDT Lab page: hot-spot simulation playback, regime map, CJ / ZND, fuel-air data and criteria. */
(function () {
  'use strict';
  const D = window.VDDT, DATA = window.VDDT_DATA || { map: [], fuels: [], check: [] }, $ = id => document.getElementById(id), RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const S = { mode: 'hot', xi: 1.2, eps: 15, run: null, k: 0, view: 'p', Q: 50, g: 1.2, Ea: 25, fuel: 'H2', phi: 1 };
  window.DDTView = S;
  const COL = { det: '#E8402C', sup: '#F5A623', sub: '#2E8FE0', def: '#7DB8F0', na: '#C9D3DD' };
  const NAMES = { det: 'Developing detonation', sup: 'Supersonic auto-ignition', sub: 'Subsonic auto-ignition', def: 'Deflagration only' };
  function seg(el, items, cur, on) { el.innerHTML = ''; items.forEach(([v, t]) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.setAttribute('aria-pressed', String(v === cur)); b.onclick = () => { [...el.children].forEach(c => c.setAttribute('aria-pressed', 'false')); b.setAttribute('aria-pressed', 'true'); on(v); }; el.appendChild(b); }); }

  /* ---------- generic chart ---------- */
  function chart(c, o) {
    const x = c.getContext('2d'), w = c.width, h = c.height, m = { l: 60, r: 16, t: 30, b: 42 }; x.clearRect(0, 0, w, h);
    const lx = !!o.logx, ly = !!o.logy, f = (v, lg) => lg ? Math.log10(v) : v, X0 = f(o.x[0], lx), X1 = f(o.x[1], lx), Y0 = f(o.y[0], ly), Y1 = f(o.y[1], ly);
    const px = v => m.l + (f(v, lx) - X0) / (X1 - X0) * (w - m.l - m.r), py = v => h - m.b - (f(v, ly) - Y0) / (Y1 - Y0) * (h - m.t - m.b);
    const ticks = (a, b, lg) => { if (lg) { const out = []; for (let e = Math.floor(a); e <= Math.ceil(b); e++) [1, 2, 5].forEach(k => { const v = k * Math.pow(10, e); if (Math.log10(v) >= a - 1e-9 && Math.log10(v) <= b + 1e-9) out.push(v); }); return out; } const st = Math.pow(10, Math.floor(Math.log10((b - a) / 5))), q = [1, 2, 5, 10].find(k => (b - a) / (st * k) <= 6) * st, out = []; for (let v = Math.ceil(a / q) * q; v <= b + 1e-9; v += q) out.push(+v.toPrecision(6)); return out; };
    x.font = '13px Archivo, system-ui'; x.strokeStyle = '#E3EAF1'; x.fillStyle = '#5B6B7C'; x.lineWidth = 1;
    ticks(X0, X1, lx).forEach(v => { x.beginPath(); x.moveTo(px(v), m.t); x.lineTo(px(v), h - m.b); x.stroke(); const s = o.fx ? o.fx(v) : String(v); x.fillText(s, px(v) - x.measureText(s).width / 2, h - m.b + 18); });
    ticks(Y0, Y1, ly).forEach(v => { x.beginPath(); x.moveTo(m.l, py(v)); x.lineTo(w - m.r, py(v)); x.stroke(); const s = o.fy ? o.fy(v) : String(v); x.fillText(s, m.l - 8 - x.measureText(s).width, py(v) + 4); });
    x.fillText(o.xl || '', w - m.r - x.measureText(o.xl || '').width, h - 6); x.fillText(o.yl || '', 8, 18);
    x.save(); x.beginPath(); x.rect(m.l, m.t, w - m.l - m.r, h - m.t - m.b); x.clip();
    (o.bands || []).forEach(b => { x.fillStyle = b.c; if (b.y) x.fillRect(m.l, py(b.y[1]), w - m.l - m.r, py(b.y[0]) - py(b.y[1])); });
    (o.series || []).forEach(s => { x.strokeStyle = s.c; x.fillStyle = s.c; x.lineWidth = s.w || 2.2; x.setLineDash(s.dash || []);
      if (s.mark) s.p.forEach(p => { const X = px(p[0]), Y = py(p[1]), r = s.r || 6; x.fillStyle = p[2] || s.c; x.beginPath(); if (s.mark === 'sq') x.rect(X - r, Y - r, 2 * r, 2 * r); else x.arc(X, Y, r, 0, 7); x.fill(); if (s.ring) { x.lineWidth = 2.5; x.strokeStyle = '#0F2236'; x.stroke(); } });
      else { x.beginPath(); s.p.forEach((p, i) => i ? x.lineTo(px(p[0]), py(p[1])) : x.moveTo(px(p[0]), py(p[1]))); x.stroke(); } });
    x.restore(); x.setLineDash([]);
    (o.labels || []).forEach(l => { x.fillStyle = l.c || '#33475B'; x.font = '12.5px Archivo, system-ui'; x.fillText(l.t, px(l.x) + (l.dx || 6), py(l.y) + (l.dy || -6)); });
    let lyy = m.t + 4; (o.series || []).filter(s => s.n).forEach(s => { x.fillStyle = s.c; x.fillRect(w - m.r - 170, lyy + 3, 14, 3); x.fillStyle = '#33475B'; x.font = '12.5px Archivo, system-ui'; x.fillText(s.n, w - m.r - 150, lyy + 8); lyy += 18; });
  }

  /* ---------- mode switch ---------- */
  seg($('modeS'), [['hot', 'Hot spot'], ['det', 'Detonation'], ['fuel', 'Fuel-air']], 'hot', v => { S.mode = v; mode(); });
  function mode() { stop(); $('mHot').hidden = S.mode !== 'hot'; $('mDet').hidden = S.mode !== 'det'; $('mFuel').hidden = S.mode !== 'fuel'; $('xtw').hidden = $('scr').hidden = S.mode !== 'hot';
    if (S.mode === 'hot') { seg($('viewS'), [['p', 'Pressure'], ['T', 'Temperature'], ['Y', 'Fuel left']], S.view, v => { S.view = v; drawXT(); drawP(); }); if (S.run) show(); else runSim(); }
    else if (S.mode === 'det') { seg($('viewS'), [['znd', 'ZND structure']], 'znd', () => 0); det(); } else { seg($('viewS'), [['D', 'CJ speed'], ['p', 'CJ pressure'], ['s', 'Expansion ratio σ']], S.fview || 'D', v => { S.fview = v; fuel(); }); fuel(); } size(); }

  /* ---------- hot spot ---------- */
  const PRE = [['def', 'Quiet burn', 'Very steep gradient', 3.5, 4], ['sub', 'Fast flame', 'Front slower than sound', 2, 4], ['sup', 'Thermal explosion', 'Whole pocket goes at once', 0.5, 4], ['det', 'Detonation', 'Front and shock lock together', 1.2, 15]];
  PRE.forEach(([id, t, s, xi, eps]) => { const b = document.createElement('button'); b.type = 'button'; b.innerHTML = `<i style="display:inline-block;width:9px;height:9px;border-radius:50%;background:${COL[id]};margin-right:8px"></i>${t}<span>${s}</span>`; b.onclick = () => { setXE(xi, eps); runSim(); }; $('pre').appendChild(b); });
  function setXE(xi, eps) { S.xi = xi; S.eps = eps; $('xi').value = Math.log10(xi); $('eps').value = Math.log10(eps); lab(); }
  function lab() { $('vxi').textContent = S.xi.toFixed(2); $('veps').textContent = S.eps.toFixed(1); }
  $('xi').oninput = () => { S.xi = Math.pow(10, +$('xi').value); lab(); mapChart(); }; $('eps').oninput = () => { S.eps = Math.pow(10, +$('eps').value); lab(); mapChart(); };
  $('run').onclick = () => runSim();
  let W = null, rid = 0; try { W = new Worker('ddt-worker.js'); W.onmessage = e => got(e.data); W.onerror = () => { W = null; }; } catch (e) { W = null; }
  function runSim() { const id = ++rid; $('busy').hidden = false; $('run').disabled = true; stop();
    const msg = { xi: S.xi, eps: S.eps, Ea: 25, Ta: 2, id };
    if (W) W.postMessage(msg); else setTimeout(() => { const m = D.mixture({ g: 1.2, Q: 50, Ea: 25 }), Sx = D.setup(m, 2), h = D.fromRegime(m, Sx, S.xi, S.eps), r = D.runHot(m, Sx, h.r0, h.dT, { ppl: 6, maxN: 1400, frames: 150 }), N = r.N, F = r.frames.length, P = new Float32Array(N * F), T = new Float32Array(N * F), Y = new Float32Array(N * F), t = new Float32Array(F); r.frames.forEach((f, k) => { P.set(f.p, k * N); T.set(f.T, k * N); Y.set(f.Y, k * N); t[k] = f.t; }); got({ id, N, F, L: r.L, P, T, Y, t, front: r.front, regime: r.regime, R: r.R, S: { Ta: 2, D: Sx.cjA.D, pcj: Sx.cjA.pcj, pvn: Sx.cjA.pvn, tauA: Sx.tauA }, r0: h.r0, dT: h.dT, Dm: r.Dm, pmax: r.pmax, steps: r.steps, ms: 0 }); }, 30); }
  function got(d) { if (d.id !== rid) return; $('busy').hidden = true; $('run').disabled = false;
    if (d.fail) { $('ver').innerHTML = `<i style="background:${COL.na}"></i><div><b>Out of reach</b><p>No hot spot in this model has that ξ and ε together (it would need gas colder than the unburnt mixture). Lower one of them.</p></div>`; return; }
    S.run = d; S.k = 0; $('tS').max = d.F - 1; $('tS').value = 0; show(); if (!RM) play(); else { S.k = d.F - 1; $('tS').value = S.k; drawP(); drawXT(); } }
  function show() { const d = S.run; if (!d) return; drawXT(); drawP(); const rg = d.regime;
    $('ver').innerHTML = `<i style="background:${COL[rg.id] || COL.na}"></i><div><b>${rg.name}</b><p>${rg.text}</p></div>`;
    $('kv').innerHTML = [['ξ = a / u<sub>a</sub>', d.R.xi.toFixed(2), 'front speed vs sound'], ['ε = (r<sub>0</sub>/a)/τ<sub>e</sub>', d.R.eps.toFixed(1), 'hot-spot size vs chemistry'], ['Hot spot', d.r0.toFixed(0) + ' L½', `${(d.dT / 2 * 100).toFixed(1)}% hotter at the centre`], ['Front speed', (d.Dm / d.S.D).toFixed(2) + ' D<sub>CJ</sub>', 'over the last third of the run'], ['Peak pressure', (d.pmax / d.S.pcj).toFixed(2) + ' p<sub>CJ</sub>', 'p<sub>vN</sub> = ' + (d.S.pvn / d.S.pcj).toFixed(2) + ' p<sub>CJ</sub>'], ['Solver', d.N + ' cells', `${d.steps} steps${d.ms ? ', ' + (d.ms / 1000).toFixed(1) + ' s' : ''}`]].map(([a, b, c]) => `<div><span>${a}</span><b>${b}</b><small>${c}</small></div>`).join('');
    $('hotN').textContent = 'Lengths are in L½, the half-reaction length of a CJ detonation in the surrounding gas, which starts at twice the initial temperature, as it would behind a flame\'s own precursor shock. The tube is closed at the hot-spot end.';
    mapChart(); tauChart(); $('stageN').textContent = ''; }
  /* profiles at frame k */
  const pc = $('pc'), xt = $('xt'); let PW = 0, PH = 0, XH = 0, DPR = 1;
  function size() { DPR = Math.min(2, devicePixelRatio || 1); PW = pc.parentElement.getBoundingClientRect().width; PH = Math.round(Math.max(240, Math.min(380, PW * 0.42))); XH = Math.round(Math.max(150, Math.min(260, PW * 0.26)));
    pc.width = PW * DPR; pc.height = PH * DPR; pc.style.height = PH + 'px'; xt.width = PW * DPR; xt.height = XH * DPR; xt.style.height = XH + 'px'; if (S.mode === 'hot') { drawP(); drawXT(); } else if (S.mode === 'det') det(); else fuel(); }
  function drawP() {
    const x = pc.getContext('2d'); x.setTransform(DPR, 0, 0, DPR, 0, 0); x.fillStyle = '#071426'; x.fillRect(0, 0, PW, PH); const d = S.run; if (!d || S.mode !== 'hot') return;
    const k = S.k, N = d.N, m = { l: 52, r: 14, t: 16, b: 30 }, gx = i => m.l + (i / (N - 1)) * (PW - m.l - m.r), pm = Math.max(1.2 * d.S.pvn, 1.05 * d.pmax), py = v => PH - m.b - v / pm * (PH - m.t - m.b), Tm = 14, ty = v => PH - m.b - v / Tm * (PH - m.t - m.b);
    x.strokeStyle = 'rgba(255,255,255,.07)'; x.lineWidth = 1; for (let g = 0; g <= 4; g++) { const y = m.t + g * (PH - m.t - m.b) / 4; x.beginPath(); x.moveTo(m.l, y); x.lineTo(PW - m.r, y); x.stroke(); }
    /* hot spot extent and CJ lines */
    const xr = gx(d.r0 / d.L * (N - 1)); x.fillStyle = 'rgba(245,166,35,.08)'; x.fillRect(m.l, m.t, xr - m.l, PH - m.t - m.b);
    x.setLineDash([5, 5]); x.strokeStyle = 'rgba(232,64,44,.6)'; x.beginPath(); x.moveTo(m.l, py(d.S.pcj)); x.lineTo(PW - m.r, py(d.S.pcj)); x.stroke(); x.setLineDash([]);
    /* fuel left (shaded), temperature, pressure */
    x.fillStyle = 'rgba(60,208,112,.16)'; x.beginPath(); x.moveTo(gx(0), PH - m.b); for (let i = 0; i < N; i++) x.lineTo(gx(i), PH - m.b - d.Y[k * N + i] * (PH - m.t - m.b) * 0.25); x.lineTo(gx(N - 1), PH - m.b); x.closePath(); x.fill();
    x.strokeStyle = '#1FB6E8'; x.lineWidth = 1.8; x.beginPath(); for (let i = 0; i < N; i++) { const v = ty(d.T[k * N + i]); i ? x.lineTo(gx(i), v) : x.moveTo(gx(i), v); } x.stroke();
    x.strokeStyle = '#F5A623'; x.lineWidth = 2.4; x.beginPath(); for (let i = 0; i < N; i++) { const v = py(d.P[k * N + i]); i ? x.lineTo(gx(i), v) : x.moveTo(gx(i), v); } x.stroke();
    x.font = '12.5px Archivo, system-ui'; x.fillStyle = '#F5A623'; x.fillText('pressure', m.l + 8, m.t + 14); x.fillStyle = '#1FB6E8'; x.fillText('temperature', m.l + 80, m.t + 14); x.fillStyle = '#3CD070'; x.fillText('fuel left', m.l + 172, m.t + 14); x.fillStyle = 'rgba(232,64,44,.9)'; x.fillText('p CJ', PW - m.r - 34, py(d.S.pcj) - 6); x.fillStyle = 'rgba(245,166,35,.8)'; x.fillText('hot spot', m.l + 6, PH - m.b - 8);
    x.fillStyle = '#9FB6CC'; x.fillText('0', m.l - 4, PH - 10); const sx = d.L.toFixed(0) + ' L½'; x.fillText(sx, PW - m.r - x.measureText(sx).width, PH - 10);
    $('vt').textContent = 't = ' + d.t[k].toFixed(1);
  }
  function drawXT() {
    const d = S.run, x = xt.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = '#071426'; x.fillRect(0, 0, xt.width, xt.height); if (!d || S.mode !== 'hot') return;
    const N = d.N, F = d.F, w = xt.width, h = xt.height, img = x.createImageData(w, h), A = S.view === 'p' ? d.P : S.view === 'T' ? d.T : d.Y, lo = S.view === 'p' ? 0 : S.view === 'T' ? 1.5 : 0, hi = S.view === 'p' ? Math.log(Math.max(2, d.pmax)) : S.view === 'T' ? 14 : 1;
    const st = [[7, 20, 38], [27, 58, 140], [31, 182, 232], [60, 208, 112], [242, 212, 58], [232, 64, 44], [255, 240, 230]];
    for (let yy = 0; yy < h; yy++) { const fk = Math.min(F - 1, Math.floor((h - 1 - yy) / h * F)); for (let xx = 0; xx < w; xx++) { const i = Math.min(N - 1, Math.floor(xx / w * N)); let v = A[fk * N + i]; v = S.view === 'p' ? Math.log(Math.max(1, v)) / hi : (v - lo) / (hi - lo); v = Math.max(0, Math.min(1, v)); const f = v * 6, a = Math.min(5, Math.floor(f)), u = f - a, c0 = st[a], c1 = st[a + 1], o = (yy * w + xx) * 4; img.data[o] = c0[0] + (c1[0] - c0[0]) * u; img.data[o + 1] = c0[1] + (c1[1] - c0[1]) * u; img.data[o + 2] = c0[2] + (c1[2] - c0[2]) * u; img.data[o + 3] = 255; } }
    x.putImageData(img, 0, 0); const yk = h - 1 - (S.k + 0.5) / F * h; x.strokeStyle = 'rgba(255,255,255,.7)'; x.lineWidth = DPR; x.beginPath(); x.moveTo(0, yk); x.lineTo(w, yk); x.stroke();
    x.fillStyle = 'rgba(220,232,243,.85)'; x.font = (12 * DPR) + 'px Archivo, system-ui'; x.fillText('time ↑', 8 * DPR, 16 * DPR); x.fillText('distance →', w - 80 * DPR, h - 8 * DPR);
  }
  let pl = null; function play() { stop(); const d = S.run; if (!d) return; $('play').textContent = 'Pause'; let last = 0; pl = requestAnimationFrame(function step(t) { if (S.mode !== 'hot') { stop(); return; } if (t - last > 33) { last = t; S.k = Math.min(d.F - 1, S.k + 1); $('tS').value = S.k; drawP(); drawXT(); if (S.k >= d.F - 1) { stop(); return; } } pl = requestAnimationFrame(step); }); }
  function stop() { if (pl) cancelAnimationFrame(pl); pl = null; $('play').textContent = 'Play'; }
  $('play').onclick = () => { if (pl) stop(); else { if (S.run && S.k >= S.run.F - 1) S.k = 0; play(); } };
  $('tS').oninput = () => { stop(); S.k = +$('tS').value; drawP(); drawXT(); };
  function mapChart() {
    if (S.mode !== 'hot') return; const pts = DATA.map.filter(p => p.id !== 'na');
    chart($('c1'), { x: [0.2, 5], y: [0.8, 40], logx: true, logy: true, xl: 'ξ', yl: 'ε', fx: v => v, fy: v => v, bands: [], series: [
      { p: pts.map(p => [p.xi, p.eps, COL[p.id]]), c: '#999', mark: 'o', r: 7 },
      { p: [[S.xi, S.eps, '#0F2236']], c: '#0F2236', mark: 'o', r: 5, ring: false },
      { p: [[1, 0.8], [1, 40]], c: 'rgba(15,34,54,.35)', dash: [4, 4], w: 1.2 }],
      labels: [{ x: 1, y: 30, t: 'ξ = 1', c: '#5B6B7C' }, { x: S.xi, y: S.eps, t: 'you', c: '#0F2236', dx: 9, dy: 4 }] });
    $('c1h').textContent = 'Regime map (ξ-ε)'; $('c1n').innerHTML = Object.keys(NAMES).map(k => `<span style="color:${COL[k]}">●</span> ${NAMES[k]}`).join(' &nbsp; ') + '. Each dot is a run of this solver; the dark dot is your setting. Detonation needs a large ε and ξ not far from 1.';
  }
  function tauChart() {
    const m = D.mixture({ g: 1.2, Q: 50, Ea: 25 }), Sx = D.setup(m, 2), pts = []; for (let T = 1.9; T <= 2.6; T += 0.02) pts.push([T, D.explosion(m, T, Sx.k).tau]);
    const d = S.run, band = d ? [2, 2 + d.dT] : null;
    chart($('c2'), { x: [1.9, 2.6], y: [1, 2000], logy: true, xl: 'temperature T / T₀', yl: 'ignition delay', fx: v => v.toFixed(1), fy: v => v, series: [{ p: pts, c: '#2E8FE0', n: 'ignition delay τᵢ(T)' }, band ? { p: [[band[0], 1.2], [band[0], 1800]], c: 'rgba(245,166,35,.8)', dash: [4, 4], w: 1.5, n: 'ambient' } : null, band ? { p: [[band[1], 1.2], [band[1], 1800]], c: 'rgba(232,64,44,.8)', dash: [4, 4], w: 1.5, n: 'hot-spot centre' } : null].filter(Boolean) });
    $('c2h').textContent = 'Why a gradient matters'; $('c2n').textContent = 'The hotter centre ignites first. The front then moves outward at u_a = 1 / (dτ/dT · dT/dx): a gentle gradient makes it fast, a steep one makes it slow. Detonation needs u_a close to the speed of sound.';
  }

  /* ---------- detonation (CJ / ZND) ---------- */
  ['Q', 'gm', 'Ea'].forEach(k => $(k).oninput = () => { S[k === 'gm' ? 'g' : k] = +$(k).value; det(); });
  function det() {
    $('vQ').textContent = S.Q; $('vgm').textContent = S.g.toFixed(2); $('vEa').textContent = S.Ea; if (S.mode !== 'det') return;
    const m = D.mixture({ g: S.g, Q: S.Q, Ea: S.Ea }), z0 = D.znd(m, 1), z = D.znd(m, z0.half), c = z.cj, P = z.prof;
    const x = pc.getContext('2d'); x.setTransform(DPR, 0, 0, DPR, 0, 0); x.fillStyle = '#071426'; x.fillRect(0, 0, PW, PH);
    const ml = 52, mr = 14, mt = 18, mb = 30, X1 = 6, gx = v => ml + v / X1 * (PW - ml - mr), py = v => PH - mb - v / (c.pvn * 1.1) * (PH - mt - mb), ty = v => PH - mb - v / (c.Tcj * 1.15) * (PH - mt - mb);
    x.strokeStyle = 'rgba(255,255,255,.07)'; for (let g = 0; g <= 6; g++) { x.beginPath(); x.moveTo(gx(g), mt); x.lineTo(gx(g), PH - mb); x.stroke(); }
    const line = (f, col, w) => { x.strokeStyle = col; x.lineWidth = w; x.beginPath(); x.moveTo(gx(0), f({ p: 1, T: 1, lam: 0 }, true)); x.lineTo(gx(0), f(P[0])); P.forEach(s => { if (s.x <= X1) x.lineTo(gx(s.x), f(s)); }); x.lineTo(gx(X1), f(P[P.length - 1])); x.stroke(); };
    x.strokeStyle = '#F5A623'; x.lineWidth = 1; x.beginPath(); x.moveTo(ml, py(1)); x.lineTo(gx(0), py(1)); x.stroke(); /* unburnt ahead (drawn to the left edge) */
    line(s => py(s.p), '#F5A623', 2.4); line(s => ty(s.T), '#1FB6E8', 1.8); line(s => PH - mb - s.lam * (PH - mt - mb) * 0.3, '#3CD070', 1.6);
    x.font = '12.5px Archivo, system-ui'; x.fillStyle = '#F5A623'; x.fillText('pressure', ml + 8, mt + 14); x.fillStyle = '#1FB6E8'; x.fillText('temperature', ml + 80, mt + 14); x.fillStyle = '#3CD070'; x.fillText('reaction progress', ml + 172, mt + 14);
    x.fillStyle = '#DCE8F3'; x.fillText('von Neumann spike', gx(0) + 6, py(c.pvn) + 14); x.fillText('CJ state', gx(X1) - 56, py(c.pcj) - 8); x.fillStyle = '#9FB6CC'; x.fillText('shock', gx(0) - 16, PH - 10); x.fillText('distance behind the shock (half-reaction lengths) →', PW - mr - 300, PH - 10);
    $('stageN').textContent = 'Steady ZND detonation, one-step chemistry';
    $('ver').innerHTML = `<i style="background:${COL.det}"></i><div><b>CJ detonation at Mach ${c.M.toFixed(2)}</b><p>The shock compresses the gas to the von Neumann spike (${c.pvn.toFixed(1)} p₀), nothing happens for an induction length, then the heat release accelerates the gas and the pressure falls to the CJ value (${c.pcj.toFixed(1)} p₀), where the burnt gas leaves at its own speed of sound.</p></div>`;
    $('kv').innerHTML = [['CJ Mach number', c.M.toFixed(2), 'D / a₀'], ['Detonation speed', c.D.toFixed(2), '× √(RT₀)'], ['von Neumann pressure', c.pvn.toFixed(1) + ' p₀', 'T = ' + c.Tvn.toFixed(2) + ' T₀'], ['CJ pressure', c.pcj.toFixed(1) + ' p₀', 'T = ' + c.Tcj.toFixed(2) + ' T₀'], ['Induction to 99%', (P.find(s => s.lam > 0.99) || P[P.length - 1]).x.toFixed(1) + ' L½', 'reaction-zone length'], ['Solver check', ((DATA.check[DATA.check.length - 1] || [0, 0])[1] / 6.809 * 100 - 100).toFixed(1) + '%', 'measured speed vs CJ (Q 50, γ 1.2)']].map(([a, b, cc]) => `<div><span>${a}</span><b>${b}</b><small>${cc}</small></div>`).join('');
    /* Hugoniot and Rayleigh line in (v, p) */
    const g = S.g, Q = S.Q, hug = q => { const out = []; for (let v = 0.12; v <= 1.4; v += 0.004) { const p = ((g + 1) / (g - 1) - v + 2 * q * 1 / 1) / ((g + 1) / (g - 1) * v - 1); /* p0 = v0 = 1, Q in RT0 units */ const pp = (2 * q + (g + 1) / (g - 1) - v) / ((g + 1) / (g - 1) * v - 1); if (pp > 0 && pp < 80 && ((g + 1) / (g - 1) * v - 1) > 0) out.push([v, pp]); } return out; };
    const vcj = 1 / (c.rcj), vvn = 1 / c.rvn, ray = [[1, 1], [vvn, c.pvn]];
    chart($('c1'), { x: [0, 1.3], y: [0, Math.ceil(c.pvn * 1.15 / 10) * 10], xl: 'specific volume v / v₀', yl: 'p / p₀', fx: v => v.toFixed(1), series: [{ p: hug(0), c: '#7DB8F0', n: 'shock Hugoniot (unburnt)' }, { p: hug(Q), c: '#E8402C', n: 'product Hugoniot' }, { p: ray, c: '#0F2236', dash: [5, 4], w: 1.6, n: 'Rayleigh line at D_CJ' }, { p: [[vcj, c.pcj], [vvn, c.pvn], [1, 1]], c: '#0F2236', mark: 'o', r: 5 }],
      labels: [{ x: vcj, y: c.pcj, t: 'CJ' }, { x: vvn, y: c.pvn, t: 'von Neumann' }, { x: 1, y: 1, t: 'unburnt', dy: -10 }] });
    $('c1h').textContent = 'Hugoniot and Rayleigh line'; $('c1n').textContent = 'The detonation state lies where the Rayleigh line touches the product Hugoniot: that tangency is the Chapman-Jouguet condition. The line also crosses the unburnt Hugoniot at the von Neumann spike.';
    chart($('c2'), { x: [0, 400], y: [5.5, 8.5], xl: 'distance run (L½)', yl: 'front speed', fx: v => v, series: [{ p: DATA.check.map(r => [r[0], r[1]]), c: '#2E8FE0', mark: 'o', r: 5, n: 'this lab\u2019s solver' }, { p: DATA.check.map(r => [r[0], r[1]]), c: '#2E8FE0', w: 1.5 }, { p: [[0, 6.809], [400, 6.809]], c: '#E8402C', dash: [6, 4], n: 'CJ speed 6.81' }] });
    $('c2h').textContent = 'Solver check'; $('c2n').textContent = 'A detonation started by a strong blast at the closed end of a tube (Q = 50, γ = 1.2, Eₐ = 25, 10 cells per half-reaction length). It begins overdriven and settles toward the CJ speed: after 370 half-reaction lengths it is within 0.6%.';
  }

  /* ---------- fuel-air ---------- */
  const FUELS = [['H2', 'Hydrogen', '#2E8FE0'], ['CH4', 'Methane', '#3CD070'], ['C2H4', 'Ethylene', '#F5A623'], ['C3H8', 'Propane', '#E8402C']];
  seg($('fuelS'), FUELS.map(f => [f[0], f[1]]), 'H2', v => { S.fuel = v; const lo = v === 'H2' ? 0.3 : 0.6; $('phi').min = lo; if (S.phi < lo) { S.phi = lo; $('phi').value = lo; } fuel(); });
  $('phi').oninput = () => { S.phi = +$('phi').value; fuel(); }; $('lam').oninput = fuel; $('Lg').oninput = fuel;
  const at = (f, phi) => { const R = DATA.fuels.filter(r => r.fuel === f).sort((a, b) => a.phi - b.phi); for (let i = 1; i < R.length; i++) if (phi <= R[i].phi) { const u = (phi - R[i - 1].phi) / (R[i].phi - R[i - 1].phi), o = {}; ['D', 'P', 'T', 'M', 'sigma', 'Tad'].forEach(k => o[k] = R[i - 1][k] + u * (R[i][k] - R[i - 1][k])); return o; } return R[R.length - 1]; };
  function fuel() {
    $('vphi').textContent = S.phi.toFixed(2); if (S.mode !== 'fuel' || !DATA.fuels.length) return; const r = at(S.fuel, S.phi), nm = FUELS.find(f => f[0] === S.fuel)[1], key = S.fview || 'D';
    const ser = FUELS.map(([f, n, c]) => ({ p: DATA.fuels.filter(q => q.fuel === f).sort((a, b) => a.phi - b.phi).map(q => [q.phi, key === 'D' ? q.D : key === 'p' ? q.P : q.sigma]), c, n }));
    const lab = { D: ['CJ detonation speed (m/s)', [1300, 2200]], p: ['CJ pressure (bar)', [8, 21]], s: ['expansion ratio σ', [3, 9]] }[key];
    /* stage chart drawn into the dark canvas via a light offscreen and copy */
    const off = document.createElement('canvas'); off.width = Math.round(PW * DPR); off.height = Math.round(PH * DPR); chart(off, { x: [0.3, 1.5], y: lab[1], xl: 'φ', yl: lab[0], fx: v => v.toFixed(1), series: ser.concat([{ p: [[S.phi, key === 'D' ? r.D : key === 'p' ? r.P : r.sigma]], c: '#0F2236', mark: 'o', r: 6 }], key === 's' ? [{ p: [[0.3, 3.75], [1.5, 3.75]], c: '#5B6B7C', dash: [6, 4], w: 1.4, n: 'σ* ≈ 3.75 (H₂-air, ~300 K)' }] : []) });
    const x = pc.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = '#fff'; x.fillRect(0, 0, pc.width, pc.height); x.drawImage(off, 0, 0);
    $('stageN').textContent = 'Equilibrium CJ and constant-pressure combustion, computed with Cantera (GRI-Mech 3.0 thermodynamics)';
    const lam = Math.max(0.01, +$('lam').value || 10), L = Math.max(0.001, +$('Lg').value || 1), fa = S.fuel === 'H2' ? (r.sigma > 3.75) : null, ddt = L * 1000 > 7 * lam;
    $('ver').innerHTML = `<i style="background:${ddt && (fa !== false) ? COL.det : COL.sub}"></i><div><b>${nm}-air at φ = ${S.phi.toFixed(2)}: ${ddt ? 'DDT is possible in this geometry' : 'Too small for DDT'}</b><p>Expansion ratio σ = ${r.sigma.toFixed(2)}${S.fuel === 'H2' ? (fa ? ', above σ* ≈ 3.75, so the flame can accelerate to sonic speed in an obstructed space' : ', below σ* ≈ 3.75, so strong flame acceleration is unlikely') : ' (σ* depends on the mixture; for hydrogen-air it is about 3.75)'}. With λ = ${lam} mm, 7λ = ${(7 * lam / 1000).toFixed(3)} m ${ddt ? '&lt;' : '&gt;'} L = ${L} m. These are necessary conditions from large-scale tests, not a guarantee: ignition, confinement and obstacles decide the rest.</p></div>`;
    $('kv').innerHTML = [['CJ speed', Math.round(r.D) + ' m/s', 'Mach ' + r.M.toFixed(2)], ['CJ pressure', r.P.toFixed(1) + ' bar', 'from 1 atm'], ['CJ temperature', Math.round(r.T) + ' K', 'equilibrium'], ['Expansion ratio σ', r.sigma.toFixed(2), 'ρ unburnt / ρ burnt'], ['Flame temperature', Math.round(r.Tad) + ' K', 'adiabatic, constant pressure'], ['Geometry check', ddt ? 'L > 7λ' : 'L < 7λ', (L * 1000 / lam).toFixed(0) + ' cells across']].map(([a, b, c]) => `<div><span>${a}</span><b>${b}</b><small>${c}</small></div>`).join('');
    chart($('c1'), { x: [0.3, 1.5], y: [3, 9], xl: 'φ', yl: 'σ', fx: v => v.toFixed(1), series: FUELS.map(([f, n, c]) => ({ p: DATA.fuels.filter(q => q.fuel === f).sort((a, b) => a.phi - b.phi).map(q => [q.phi, q.sigma]), c, n })).concat([{ p: [[0.3, 3.75], [1.5, 3.75]], c: '#5B6B7C', dash: [6, 4], w: 1.4, n: 'σ* (H₂-air)' }]) });
    $('c1h').textContent = 'Expansion ratio'; $('c1n').textContent = 'How much the gas expands when it burns at constant pressure. Above the critical σ*, flames in obstructed spaces can run away to sonic speed (Dorofeev et al.).';
    chart($('c2'), { x: [0.3, 1.5], y: [8, 21], xl: 'φ', yl: 'p CJ (bar)', fx: v => v.toFixed(1), series: FUELS.map(([f, n, c]) => ({ p: DATA.fuels.filter(q => q.fuel === f).sort((a, b) => a.phi - b.phi).map(q => [q.phi, q.P]), c, n })) });
    $('c2h').textContent = 'Detonation pressure'; $('c2n').textContent = 'CJ pressure from 1 atm and 300 K. The reflected pressure on a wall is roughly 2.5 times higher, which is why detonations are so damaging.';
  }

  addEventListener('resize', () => { clearTimeout(size._t); size._t = setTimeout(size, 150); }); document.addEventListener('fullscreenchange', () => setTimeout(size, 60));
  setXE(1.2, 15); size(); mode();
  window.LabChallenges = [
    { id: 'det', t: 'Make it detonate', g: 'Find a hot spot that turns into a detonation.', h: 'Large ε, ξ close to 1. Try the Detonation scenario, then move away from it.', c: () => S.run && S.run.regime.id === 'det' },
    { id: 'sup', t: 'All at once', g: 'Get a thermal explosion: supersonic auto-ignition.', h: 'A very gentle gradient (small ξ) in a big hot spot.', c: () => S.run && S.run.regime.id === 'sup' },
    { id: 'zn', t: 'Spike', g: 'Find a mixture whose von Neumann pressure is above 60 p₀.', h: 'In Detonation mode, raise the heat release Q.', c: () => S.mode === 'det' && D.cj(D.mixture({ g: S.g, Q: S.Q, Ea: S.Ea })).pvn > 60 },
    { id: 'lean', t: 'Lean limit', g: 'Find a hydrogen-air mixture below σ*.', h: 'Fuel-air mode, hydrogen, slide φ down.', c: () => S.mode === 'fuel' && S.fuel === 'H2' && DATA.fuels.length && at('H2', S.phi).sigma < 3.75 }];
})();
