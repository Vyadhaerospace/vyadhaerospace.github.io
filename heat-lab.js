/* Vyadh Heat Transfer Lab: page logic. Physics in heat-core.js (window.VHeat); 3D in heat3d.js (window.HeatView). */
(function () {
  const $ = id => document.getElementById(id), H = window.VHeat, reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const f = (v, d) => isFinite(v) ? Number(v).toLocaleString('en-IN', { minimumFractionDigits: d, maximumFractionDigits: d }) : '–', K0 = 273.15;
  const S = { mode: 'fin', shape: 'plate', metal: 'al', tip: 'conv', L: 40, D: 4, t: 1.2, N: 15, W: 60, h: 60, Tb: 85, Ta: 30,
    type: 'counter', hot: 'oil', cold: 'water', mh: 0.3, mc: 0.4, Thi: 120, Tci: 25, U: 350, Dx: 50, Lx: 12, view: 'thermal' };
  const FIN_PRE = { cpu: ['CPU heat sink', { shape: 'plate', metal: 'al', L: 40, t: 1.2, N: 15, W: 60, h: 60, Tb: 85, Ta: 30, tip: 'conv' }], led: ['LED pin fins', { shape: 'pin', metal: 'al', L: 25, D: 3, N: 64, W: 40, h: 12, Tb: 70, Ta: 30, tip: 'conv' }],
    rod: ['Copper rod, textbook', { shape: 'pin', metal: 'cu', L: 100, D: 5, N: 1, W: 20, h: 100, Tb: 100, Ta: 25, tip: 'inf' }], steel: ['Steel motor fins', { shape: 'plate', metal: 'steel', L: 30, t: 3, N: 10, W: 80, h: 25, Tb: 90, Ta: 35, tip: 'conv' }] };
  const HX_PRE = { oil: ['Engine oil cooler', { type: 'counter', hot: 'oil', cold: 'water', mh: 0.3, mc: 0.4, Thi: 120, Tci: 25, U: 350, Dx: 50, Lx: 12 }], par: ['Same, parallel flow', { type: 'parallel', hot: 'oil', cold: 'water', mh: 0.3, mc: 0.4, Thi: 120, Tci: 25, U: 350, Dx: 50, Lx: 12 }],
    shell: ['Shell-and-tube water heater', { type: 'shell', hot: 'water', cold: 'water', mh: 1.2, mc: 1.6, Thi: 90, Tci: 15, U: 1200, Dx: 25, Lx: 30 }], rad: ['Car radiator', { type: 'cross', hot: 'glycol', cold: 'air', mh: 0.8, mc: 1.4, Thi: 95, Tci: 32, U: 120, Dx: 60, Lx: 40 }] };
  let R = null;

  function seg(id, items, cur, cb) { const el = $(id); el.innerHTML = items.map(([v, l]) => `<button type="button" data-v="${v}" aria-pressed="${v === cur}">${l}</button>`).join(''); el.querySelectorAll('button').forEach(b => b.onclick = () => { el.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); cb(b.dataset.v); }); }
  function setSeg(id, v) { $(id).querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x.dataset.v === v)); }
  const SL = {
    L: ['Fin length', 'mm', 5, 120, 1], D: ['Pin diameter', 'mm', 1, 15, 0.5], t: ['Plate thickness', 'mm', 0.4, 6, 0.1], N: ['Number of fins', '', 1, 100, 1], W: ['Base width', 'mm', 20, 120, 1],
    h: ['Convection coefficient h', 'W/m²·K', 5, 250, 1], Tb: ['Base temperature', '°C', 35, 200, 1], Ta: ['Air temperature', '°C', 0, 50, 1],
    mh: ['Hot flow', 'kg/s', 0.02, 3, 0.01], Thi: ['Hot inlet', '°C', 30, 250, 1], mc: ['Cold flow', 'kg/s', 0.02, 3, 0.01], Tci: ['Cold inlet', '°C', 0, 80, 1], U: ['Overall coefficient U', 'W/m²·K', 20, 3000, 10], Dx: ['Tube diameter', 'mm', 10, 120, 1], Lx: ['Tube length', 'm', 1, 60, 0.5] };
  const HINT = { h: v => v < 15 ? 'still air, natural convection' : v < 40 ? 'gentle airflow' : v < 120 ? 'a fan blowing air' : 'strong forced air or a liquid', U: v => v < 100 ? 'gas on one side' : v < 600 ? 'oil and water' : 'water to water' };
  function sliders() {
    const keys = S.mode === 'fin' ? ['L', S.shape === 'pin' ? 'D' : 't', 'N', 'W', 'h', 'Tb', 'Ta'] : ['mh', 'Thi', 'mc', 'Tci', 'U', 'Dx', 'Lx'];
    $('sliders').innerHTML = keys.map(k => { const [l, u, a, b, st] = SL[k]; return `<div class="sl"><label for="s_${k}">${l} <b id="v_${k}"></b></label>${HINT[k] ? `<small id="h_${k}"></small>` : ''}<input type="range" id="s_${k}" min="${a}" max="${b}" step="${st}" value="${S[k]}"></div>`; }).join('');
    keys.forEach(k => $('s_' + k).addEventListener('input', e => { S[k] = +e.target.value; clearPre(); run(); }));
  }
  function clearPre() { $('pre').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', 'false')); }
  function panel() {
    $('finP').hidden = S.mode !== 'fin'; $('hxP').hidden = S.mode !== 'hx'; $('viewSeg').hidden = S.mode !== 'fin';
    const P = S.mode === 'fin' ? FIN_PRE : HX_PRE;
    seg('pre', Object.entries(P).map(([k, v]) => [k, v[0]]), '', k => { Object.assign(S, P[k][1]); syncSegs(); sliders(); run(); setSeg('pre', k); });
    sliders(); syncSegs();
    $('c1h').textContent = S.mode === 'fin' ? 'Temperature along the fin' : 'Temperatures along the exchanger';
    $('c2h').textContent = S.mode === 'fin' ? 'Longer is not always better' : 'Effectiveness against NTU';
    $('c1c').textContent = S.mode === 'fin' ? 'The thick line is your tip condition. A fin is hottest at its root and cools towards its tip; the dashed line is the air.' : 'Hot stream in red, cold in blue. In counterflow the two run in opposite directions, so the temperature gap stays more even along the tube.';
    $('c2c').textContent = S.mode === 'fin' ? 'Heat from one fin as it gets longer, with everything else fixed. The dot is your fin.' : 'The same exchanger built four ways. The dot is your design: counterflow always gives the most heat for the same area.';
  }
  function syncSegs() { setSeg('shape', S.shape); setSeg('metal', S.metal); setSeg('tip', S.tip); setSeg('type', S.type); $('hot').value = S.hot; $('cold').value = S.cold; }
  seg('mode', [['fin', 'Fins and heat sink'], ['hx', 'Heat exchanger']], S.mode, v => { S.mode = v; panel(); run(); });
  seg('shape', [['plate', 'Plate fins'], ['pin', 'Pin fins']], S.shape, v => { S.shape = v; clearPre(); sliders(); run(); });
  seg('metal', Object.entries(H.METALS).map(([k, m]) => [k, m.name.replace(' 6061', '').replace('Stainless steel 304', 'Steel')]), S.metal, v => { S.metal = v; clearPre(); run(); });
  seg('tip', [['conv', 'Convecting tip'], ['adiab', 'Insulated tip'], ['inf', 'Very long']], S.tip, v => { S.tip = v; clearPre(); run(); });
  seg('type', [['counter', 'Counterflow'], ['parallel', 'Parallel flow'], ['shell', 'Shell and tube'], ['cross', 'Crossflow']], S.type, v => { S.type = v; clearPre(); run(); });
  seg('viewSeg', [['thermal', 'Thermal camera'], ['real', 'Real metal']], S.view, v => { S.view = v; dispatchEvent(new Event('heat-change')); });
  ['hot', 'cold'].forEach(id => { $(id).innerHTML = Object.entries(H.FLUIDS).map(([k, v]) => `<option value="${k}">${v.name}</option>`).join(''); $(id).onchange = () => { S[id] = $(id).value; clearPre(); run(); }; });

  /* ---------- solve ---------- */
  function finInput() { return { shape: S.shape, D: S.D / 1000, t: S.t / 1000, w: S.W / 1000, L: S.L / 1000, k: H.METALS[S.metal].k, h: S.h, Tb: S.Tb + K0, Tinf: S.Ta + K0, tip: S.tip }; }
  function run() {
    Object.keys(SL).forEach(k => { const e = $('v_' + k); if (e) e.textContent = `${f(S[k], SL[k][4] < 1 ? (SL[k][4] < 0.1 ? 2 : 1) : 0)} ${SL[k][1]}`; const hh = $('h_' + k); if (hh && HINT[k]) hh.textContent = HINT[k](S[k]); });
    if (S.mode === 'fin') {
      const fi = finInput(), maxN = S.shape === 'pin' ? Math.floor(Math.pow(S.W / (S.D * 2), 2)) : Math.floor(S.W / (S.t * 2)), N = Math.max(1, Math.min(S.N, maxN)), sk = H.sink(fi, N, S.W / 1000), r = sk.fin;
      const mass = (N * r.Ac * fi.L + (S.W / 1000) ** 2 * 0.005) * H.METALS[S.metal].rho * 1000;
      R = { mode: 'fin', fi, r, sk, N, maxN, mass };
      const warn = []; if (S.N > maxN) warn.push(`Only ${maxN} fins fit on a ${S.W} mm base at this size; using ${maxN}.`); if (r.Bi > 0.1) warn.push(`Biot number ${f(r.Bi, 2)}: the fin is too thick for one-dimensional fin theory to be accurate.`);
      if (r.eff < 2) warn.push(`Effectiveness ${f(r.eff, 1)}: fins that do less than double the heat flow are rarely worth adding.`);
      $('warn').innerHTML = warn.map(w => `<li class="warn"><b>${w}</b></li>`).join('');
      $('hud').innerHTML = `<span class="k">Heat sink ${f(sk.q, 1)} W</span><span>One fin ${f(r.q, 2)} W</span><span>Tip ${f(r.Ttip - K0, 1)} °C</span>`;
      const cells = [['Heat removed', f(sk.q, 1) + ' W', `${f(sk.gain, 1)}× the bare base`], ['One fin', f(r.q, 3) + ' W', `mL = ${f(r.mL, 2)}`], ['Fin efficiency', f(r.eta * 100, 1) + '%', `corrected-length estimate ${f(r.etaCorr * 100, 1)}%`],
        ['Fin effectiveness', f(r.eff, 1), 'heat with the fin ÷ without it'], ['Thermal resistance', f(sk.Rth, 3) + ' K/W', `base ${f(S.Tb, 0)} °C over air ${f(S.Ta, 0)} °C`], ['Tip temperature', f(r.Ttip - K0, 1) + ' °C', `${f(r.th > 0 ? (r.Ttip - fi.Tinf) / r.th * 100 : 0, 0)}% of the base excess`],
        ['Overall efficiency', f(sk.etaO * 100, 1) + '%', `${N} fins, ${f(sk.At * 1e4, 0)} cm² surface`], ['Mass', f(mass, 1) + ' g', `${f(sk.q / Math.max(mass, 1e-6), 2)} W per gram`]];
      out(cells); drawFinProfile(); drawFinLength();
    } else {
      const hx = { type: S.type, mh: S.mh, cph: H.FLUIDS[S.hot].cp, Thi: S.Thi + K0, mc: S.mc, cpc: H.FLUIDS[S.cold].cp, Tci: S.Tci + K0, U: S.U, D: S.Dx / 1000, L: S.Lx }, r = H.exchanger(hx);
      R = { mode: 'hx', hx, r };
      const warn = []; if (S.Tci >= S.Thi) warn.push('The cold inlet must be colder than the hot inlet.'); if (r.cross) warn.push('Temperature cross: the cold stream leaves hotter than the hot stream. Only a counterflow exchanger can do this.');
      if (r.NTU > 5) warn.push(`NTU ${f(r.NTU, 1)}: extra area now adds very little. Effectiveness is already ${f(r.eps * 100, 0)}%.`);
      $('warn').innerHTML = warn.map(w => `<li class="warn"><b>${w}</b></li>`).join('');
      $('hud').innerHTML = `<span class="k">Duty ${f(r.q / 1000, 2)} kW</span><span>Hot out ${f(r.Tho - K0, 1)} °C</span><span>Cold out ${f(r.Tco - K0, 1)} °C</span>`;
      const cells = [['Heat transferred', f(r.q / 1000, 2) + ' kW', `out of ${f(r.qmax / 1000, 2)} kW possible`], ['Effectiveness ε', f(r.eps * 100, 1) + '%', `NTU ${f(r.NTU, 2)}, C_r ${f(r.Cr, 2)}`], ['Hot outlet', f(r.Tho - K0, 1) + ' °C', `${H.FLUIDS[S.hot].name}, C_h ${f(r.Ch / 1000, 2)} kW/K`],
        ['Cold outlet', f(r.Tco - K0, 1) + ' °C', `${H.FLUIDS[S.cold].name}, C_c ${f(r.Cc / 1000, 2)} kW/K`], ['LMTD', f(r.lmtd, 1) + ' K', S.type === 'shell' || S.type === 'cross' ? `correction factor F = ${f(r.F, 3)}` : `ΔT ends ${f(r.d1, 1)} and ${f(r.d2, 1)} K`], ['Area', f(r.A, 2) + ' m²', `πDL, ${S.Dx} mm × ${S.Lx} m`],
        ['Hot stream cooled', f(S.Thi - (r.Tho - K0), 1) + ' K', ''], ['Cold stream heated', f(r.Tco - K0 - S.Tci, 1) + ' K', '']];
      out(cells); drawHxProfile(); drawEps();
    }
    window.HeatView = { S, R }; dispatchEvent(new Event('heat-change'));
    clearTimeout(run.sv); run.sv = setTimeout(save, 900);
  }
  function out(cells) { $('out').innerHTML = cells.map(c => `<div><span>${c[0]}</span><b>${c[1]}</b><small>${c[2]}</small></div>`).join(''); }

  /* ---------- charts ---------- */
  function ticks(a, b, n) { if (b <= a) b = a + 1; const s = Math.pow(10, Math.floor(Math.log10((b - a) / n))), st = [1, 2, 5, 10].map(k => k * s).find(k => (b - a) / k <= n) || 10 * s, o = []; for (let v = Math.ceil(a / st) * st; v <= b + 1e-9; v += st) o.push(+v.toFixed(8)); return o; }
  function axes(g, W, Hh, l, r, t, b, xr, yr, xl, yl) {
    g.clearRect(0, 0, W, Hh); g.font = '12px Archivo, system-ui, sans-serif'; g.lineWidth = 1; const X = v => l + (v - xr[0]) / (xr[1] - xr[0]) * (W - l - r), Y = v => t + (1 - (v - yr[0]) / (yr[1] - yr[0])) * (Hh - t - b);
    g.strokeStyle = '#E3EAF2'; g.fillStyle = '#5B6B7C'; ticks(yr[0], yr[1], 6).forEach(v => { g.beginPath(); g.moveTo(l, Y(v)); g.lineTo(W - r, Y(v)); g.stroke(); g.textAlign = 'right'; g.fillText(+v.toFixed(3), l - 6, Y(v) + 4); });
    ticks(xr[0], xr[1], 7).forEach(v => { g.beginPath(); g.moveTo(X(v), t); g.lineTo(X(v), Hh - b); g.stroke(); g.textAlign = 'center'; g.fillText(+v.toFixed(3), X(v), Hh - b + 16); });
    g.fillStyle = '#334'; g.textAlign = 'center'; g.fillText(xl, (l + W - r) / 2, Hh - 6); g.save(); g.translate(13, (t + Hh - b) / 2); g.rotate(-Math.PI / 2); g.fillText(yl, 0, 0); g.restore(); return [X, Y];
  }
  function line(g, pts, X, Y, col, w, dash) { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(X(p[0]), Y(p[1])) : g.moveTo(X(p[0]), Y(p[1]))); g.strokeStyle = col; g.lineWidth = w; g.setLineDash(dash || []); g.stroke(); g.setLineDash([]); }
  function legend(g, items, x, y) { g.font = '12px Archivo, system-ui'; g.textAlign = 'left'; items.forEach(([c, t], i) => { g.fillStyle = c; g.fillRect(x, y + i * 18 - 8, 14, 3); g.fillStyle = '#334'; g.fillText(t, x + 20, y + i * 18 - 4); }); }
  function drawFinProfile() {
    const c = $('c1'), g = c.getContext('2d'), W = c.width, Hh = c.height, fi = R.fi, L = fi.L * 1000, curve = tip => { const r = H.fin(Object.assign({}, fi, { tip })), p = []; for (let i = 0; i <= 80; i++) { const x = fi.L * i / 80; p.push([x * 1000, r.T(x) - K0]); } return p; };
    const [X, Y] = axes(g, W, Hh, 52, 16, 16, 40, [0, L], [Math.floor(S.Ta / 5) * 5, Math.ceil(S.Tb / 5) * 5 + 5], 'Distance from the base (mm)', 'Temperature (°C)');
    const cols = { conv: '#E0874A', adiab: '#1F5E99', inf: '#16A37F' };
    ['inf', 'adiab', 'conv'].forEach(t => line(g, curve(t), X, Y, cols[t], t === S.tip ? 3 : 1.4, t === S.tip ? null : [5, 4]));
    g.strokeStyle = '#9AA8B6'; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(X(0), Y(S.Ta)); g.lineTo(X(L), Y(S.Ta)); g.stroke(); g.setLineDash([]);
    legend(g, [[cols.conv, 'convecting tip'], [cols.adiab, 'insulated tip'], [cols.inf, 'very long fin']], W - 170, 30);
  }
  function drawFinLength() {
    const c = $('c2'), g = c.getContext('2d'), W = c.width, Hh = c.height, fi = R.fi, pts = [], Lmax = Math.max(0.12, fi.L * 2.2);
    for (let i = 1; i <= 80; i++) { const L = Lmax * i / 80; pts.push([L * 1000, H.fin(Object.assign({}, fi, { L })).q]); }
    const qInf = H.fin(Object.assign({}, fi, { tip: 'inf' })).q, ym = Math.max(qInf, ...pts.map(p => p[1])) * 1.12;
    const [X, Y] = axes(g, W, Hh, 56, 16, 16, 40, [0, Lmax * 1000], [0, ym], 'Fin length (mm)', 'Heat from one fin (W)');
    line(g, pts, X, Y, '#1F5E99', 2.5); g.strokeStyle = '#16A37F'; g.setLineDash([5, 4]); g.beginPath(); g.moveTo(X(0), Y(qInf)); g.lineTo(W - 16, Y(qInf)); g.stroke(); g.setLineDash([]);
    g.fillStyle = '#16A37F'; g.textAlign = 'left'; g.fillText('limit for a very long fin', 64, Y(qInf) - 7);
    const L2 = 2 / R.r.m * 1000; if (L2 < Lmax * 1000) { g.strokeStyle = '#E0874A'; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(X(L2), Y(0)); g.lineTo(X(L2), 16); g.stroke(); g.setLineDash([]); g.fillStyle = '#B9652E'; const lt = 'mL = 2: 96% of the limit', right = X(L2) + 6 + g.measureText(lt).width < W - 16; g.textAlign = right ? 'left' : 'right'; g.fillText(lt, X(L2) + (right ? 6 : -6), Y(0) - 10); }
    g.fillStyle = '#222529'; g.beginPath(); g.arc(X(fi.L * 1000), Y(R.r.q), 6, 0, 7); g.fill();
  }
  function drawHxProfile() {
    const c = $('c1'), g = c.getContext('2d'), W = c.width, Hh = c.height, r = R.r;
    if (!r.prof) { g.clearRect(0, 0, W, Hh); g.fillStyle = '#5B6B7C'; g.font = '14px Archivo, system-ui'; g.textAlign = 'center'; g.fillText('Shell-and-tube and crossflow units mix the streams,', W / 2, Hh / 2 - 10); g.fillText('so there is no single temperature along the length. See the outlets above.', W / 2, Hh / 2 + 12); return; }
    const [X, Y] = axes(g, W, Hh, 52, 16, 16, 40, [0, S.Lx], [Math.floor(S.Tci / 10) * 10, Math.ceil(S.Thi / 10) * 10 + 5], 'Position along the tube (m), hot fluid enters at 0', 'Temperature (°C)');
    line(g, r.prof.map(p => [p[0], p[1] - K0]), X, Y, '#D9482B', 2.8); line(g, r.prof.map(p => [p[0], p[2] - K0]), X, Y, '#1F6FB8', 2.8);
    const arr = (x, y, d, col) => { g.fillStyle = col; g.beginPath(); g.moveTo(X(x), Y(y)); g.lineTo(X(x) - d * 9, Y(y) - 5); g.lineTo(X(x) - d * 9, Y(y) + 5); g.fill(); };
    arr(S.Lx * 0.5, r.prof[30][1] - K0, 1, '#D9482B'); arr(S.Lx * 0.5, r.prof[30][2] - K0, S.type === 'parallel' ? 1 : -1, '#1F6FB8');
    legend(g, [['#D9482B', `hot ${H.FLUIDS[S.hot].name.toLowerCase()}`], ['#1F6FB8', `cold ${H.FLUIDS[S.cold].name.toLowerCase()}`]], W - 170, 30);
  }
  function drawEps() {
    const c = $('c2'), g = c.getContext('2d'), W = c.width, Hh = c.height, r = R.r, nm = Math.max(5, Math.ceil(r.NTU * 1.3)), cv = H.epsCurves(r.Cr, nm);
    const [X, Y] = axes(g, W, Hh, 52, 16, 16, 40, [0, nm], [0, 1], `NTU = UA / C_min (C_r = ${f(r.Cr, 2)})`, 'Effectiveness ε');
    const cols = { counter: '#1F5E99', shell: '#16A37F', cross: '#9B59B6', parallel: '#E0874A' }, names = { counter: 'counterflow', shell: 'shell and tube', cross: 'crossflow', parallel: 'parallel flow' };
    Object.keys(cols).forEach(t => line(g, cv[t], X, Y, cols[t], t === S.type ? 3 : 1.5));
    legend(g, Object.keys(cols).map(t => [cols[t], names[t]]), W - 150, Hh - 110);
    g.fillStyle = '#222529'; g.beginPath(); g.arc(X(r.NTU), Y(r.eps), 6, 0, 7); g.fill();
  }
  function save() { try { localStorage.setItem('vyadh_lab_heat', JSON.stringify({ t: S.mode === 'fin' ? 'Fins and heat sinks' : 'Heat exchanger analysis', d: S.mode === 'fin' ? `Analysed ${R.N} ${S.shape} fins of ${H.METALS[S.metal].name}, ${S.L} mm long, at h = ${S.h} W/m²K\nHeat sink removes ${f(R.sk.q, 1)} W at ${f(R.r.eta * 100, 0)}% fin efficiency` : `Analysed a ${S.type} exchanger, ${S.hot} to ${S.cold}\nDuty ${f(R.r.q / 1000, 1)} kW at effectiveness ${f(R.r.eps * 100, 0)}%`, at: new Date().toISOString().slice(0, 10) })); } catch (e) {} }

  /* ---------- try buttons ---------- */
  document.querySelectorAll('[data-try]').forEach(b => b.onclick = () => {
    const k = b.dataset.try;
    if (k === 'steel') { S.mode = 'fin'; setSeg('mode', 'fin'); Object.assign(S, FIN_PRE.cpu[1], { metal: 'steel' }); }
    if (k === 'long') { S.mode = 'fin'; setSeg('mode', 'fin'); Object.assign(S, FIN_PRE.cpu[1], { L: 110 }); }
    if (k === 'counter') { S.mode = 'hx'; setSeg('mode', 'hx'); Object.assign(S, HX_PRE.oil[1], { Lx: 40, mh: 0.4, mc: 0.12 }); }
    if (k === 'fan') { S.mode = 'fin'; setSeg('mode', 'fin'); Object.assign(S, FIN_PRE.cpu[1], { h: 10 }); }
    panel(); run(); $('stageWrap').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  });

  /* ---------- lab record ---------- */
  window.LabRecordData = function () {
    if (!R) return null; const n = (v, d) => v == null || !isFinite(v) ? '–' : (v < 0 ? '−' : '') + Math.abs(v).toFixed(d), fig = (id, cap) => { const cv = $(id); return { src: cv.toDataURL('image/png'), fmt: 'PNG', w: cv.width, h: cv.height, caption: cap, maxW: 130 }; };
    const snap = window.Heat3D && Heat3D.snapshot ? Heat3D.snapshot() : null, figs = [...(snap ? [{ src: snap, fmt: 'JPEG', w: 1600, h: 800, caption: S.mode === 'fin' ? 'The heat sink, coloured by temperature' : 'The exchanger, with both streams coloured by temperature', maxW: 170 }] : [])];
    if (S.mode === 'fin') {
      const r = R.r, fi = R.fi, sk = R.sk, m = H.METALS[S.metal];
      return { page: 'heat-transfer-lab.html', file: `Lab record - ${S.shape === 'pin' ? 'Pin' : 'Plate'} fin heat sink`, short: 'Heat transfer from fins', title: `Heat transfer from ${S.shape === 'pin' ? 'pin' : 'plate'} fins and a heat sink`,
        aim: `To find the temperature distribution, heat transfer rate, efficiency and effectiveness of a ${S.shape} fin of ${m.name}, and the total heat removed by a heat sink of ${R.N} such fins.`,
        apparatus: ['Vyadh Heat Transfer Lab (one-dimensional fin theory)', `${m.name}, k = ${m.k} W/m·K`, `Convection coefficient h = ${S.h} W/m²·K`],
        theory: ['A fin is a thin solid that conducts heat out of a surface and convects it to the surrounding fluid. With the excess temperature θ = T − T∞, a fin of uniform cross-section obeys', { f: 'd²θ/dx² − m²θ = 0,   m = √(hP / kA꜀)' },
          { f: S.tip === 'adiab' ? 'θ/θ_b = cosh m(L − x) / cosh mL,   q_f = M tanh mL' : S.tip === 'inf' ? 'θ/θ_b = e^(−mx),   q_f = M' : 'θ/θ_b = [cosh m(L − x) + (h/mk) sinh m(L − x)] / [cosh mL + (h/mk) sinh mL]', note: 'M = √(hPkA꜀) θ_b' },
          'Fin efficiency compares the heat removed with the heat an ideal fin at the base temperature would remove; effectiveness compares it with the bare base area the fin covers.', { f: 'η_f = q_f / (hA_f θ_b),   ε_f = q_f / (hA꜀θ_b),   η_o = 1 − (NA_f/A_t)(1 − η_f)' }],
        procedure: ['Open the Heat Transfer Lab at vyadhaerospace.online/heat-transfer-lab.html and choose Fins and heat sink.', `Set a ${S.shape} fin, ${m.name}, length ${S.L} mm, ${S.shape === 'pin' ? 'diameter ' + S.D : 'thickness ' + S.t} mm.`, `Set h = ${S.h} W/m²·K, base ${S.Tb} °C, air ${S.Ta} °C and the ${S.tip === 'conv' ? 'convecting' : S.tip === 'adiab' ? 'insulated' : 'very long'} tip.`, 'Record the temperature along the fin and the heat transfer results.'],
        observations: [{ caption: 'Input data', head: ['Quantity', 'Value'], widths: [2, 1.4], left: [0], rows: [['Fin', `${S.shape}, L = ${S.L} mm, ${S.shape === 'pin' ? 'D = ' + S.D : 't = ' + S.t} mm`], ['Material, k', `${m.name}, ${m.k} W/m·K`], ['h', `${S.h} W/m²·K`], ['T_b, T∞', `${S.Tb} °C, ${S.Ta} °C`], ['Fins, base', `${R.N} on ${S.W} × ${S.W} mm`]] },
          { caption: 'Temperature along the fin', head: ['x (mm)', 'T (°C)', 'θ/θ_b'], rows: [0, 0.2, 0.4, 0.6, 0.8, 1].map(u => [n(u * S.L, 1), n(r.T(u * fi.L) - K0, 2), n(r.theta(u * fi.L) / r.th, 4)]) },
          { caption: 'Results', head: ['Quantity', 'Value'], widths: [2, 1.4], left: [0], rows: [['m, mL', `${n(r.m, 2)} 1/m, ${n(r.mL, 3)}`], ['Heat from one fin', n(r.q, 3) + ' W'], ['Fin efficiency, effectiveness', `${n(r.eta * 100, 1)}%, ${n(r.eff, 2)}`], ['Heat sink', `${n(sk.q, 2)} W, η_o ${n(sk.etaO * 100, 1)}%`], ['Thermal resistance', n(sk.Rth, 4) + ' K/W']] }],
        figures: figs.concat([fig('c1', 'Temperature along the fin for three tip conditions'), fig('c2', 'Heat from one fin against its length')]),
        calc: [`A꜀ = ${n(r.Ac * 1e6, 3)} mm², P = ${n(r.P * 1000, 2)} mm, m = √(hP/kA꜀) = √(${S.h} × ${n(r.P, 5)} / (${m.k} × ${n(r.Ac, 8)})) = ${n(r.m, 3)} 1/m.`, `M = √(hPkA꜀) θ_b = ${n(r.M, 4)} W, mL = ${n(r.mL, 4)}.`, `q_f = ${n(r.q, 4)} W, η_f = ${n(r.eta * 100, 2)}%, ε_f = ${n(r.eff, 2)}.`, `Heat sink: A_t = ${n(sk.At * 1e4, 2)} cm², η_o = ${n(sk.etaO * 100, 2)}%, q = hA_tη_oθ_b = ${n(sk.q, 3)} W.`],
        result: [`One fin removes ${n(r.q, 3)} W at ${n(r.eta * 100, 1)}% efficiency and effectiveness ${n(r.eff, 2)}.`, `The heat sink removes ${n(sk.q, 2)} W, ${n(sk.gain, 1)} times the bare base, with thermal resistance ${n(sk.Rth, 3)} K/W.`],
        conclusion: [r.mL > 2.5 ? 'The fin is longer than it needs to be: beyond mL ≈ 2 the extra length adds little heat and mostly adds mass.' : 'The fin length is in the useful range; most of its surface is still well above the air temperature.', `${m.name} with k = ${m.k} W/m·K gives ${r.eta > 0.8 ? 'a high' : 'a modest'} fin efficiency here.`],
        errors: ['h is taken as uniform over the fin; in reality it varies along the fin and between fins.', 'One-dimensional conduction is assumed; this needs a Biot number well below 0.1.', 'Radiation and contact resistance at the fin root are neglected.'],
        viva: [['Why do fins have a limit on useful length?', 'The fin temperature falls towards the air temperature along its length, so the far part transfers little heat. Beyond mL of about 2 to 3, extra length adds almost nothing.'], ['When is a fin worth adding?', 'When its effectiveness is well above 1, usually above 2: that needs a high conductivity, a thin section and a low convection coefficient.'], ['Why is aluminium preferred to copper for heat sinks?', 'Copper conducts better, but aluminium is a third of the density and cheaper, so it removes more heat per gram and per rupee.']] };
    }
    const r = R.r, hx = R.hx;
    return { page: 'heat-transfer-lab.html', file: `Lab record - ${({ shell: 'Shell and tube', counter: 'Counterflow', parallel: 'Parallel flow', cross: 'Crossflow' })[S.type]} heat exchanger`, short: 'Heat exchanger analysis', title: `Analysis of a ${({ shell: 'shell-and-tube', counter: 'counterflow', parallel: 'parallel-flow', cross: 'crossflow' })[S.type]} heat exchanger by the ε-NTU and LMTD methods`,
      aim: `To find the outlet temperatures, heat duty and effectiveness of a ${({ shell: 'shell-and-tube', counter: 'counterflow', parallel: 'parallel-flow', cross: 'crossflow' })[S.type]} heat exchanger between ${H.FLUIDS[S.hot].name.toLowerCase()} and ${H.FLUIDS[S.cold].name.toLowerCase()}, and to check the result by the LMTD method.`,
      apparatus: ['Vyadh Heat Transfer Lab (ε-NTU and LMTD methods)', `Hot: ${H.FLUIDS[S.hot].name}, c_p = ${H.FLUIDS[S.hot].cp} J/kg·K`, `Cold: ${H.FLUIDS[S.cold].name}, c_p = ${H.FLUIDS[S.cold].cp} J/kg·K`],
      theory: ['Each stream has a heat capacity rate C = ṁc_p. The smaller one, C_min, limits the heat that can be transferred.', { f: 'NTU = UA / C_min,   C_r = C_min / C_max,   q = ε C_min (T_h,i − T꜀,i)' },
        { f: S.type === 'counter' ? 'ε = [1 − e^(−NTU(1 − C_r))] / [1 − C_r e^(−NTU(1 − C_r))]' : S.type === 'parallel' ? 'ε = [1 − e^(−NTU(1 + C_r))] / (1 + C_r)' : S.type === 'shell' ? 'ε = 2 / {1 + C_r + √(1 + C_r²) [1 + e^(−NTU√(1+C_r²))] / [1 − e^(−NTU√(1+C_r²))]}' : 'ε = 1 − exp{(NTU^0.22 / C_r)[e^(−C_r NTU^0.78) − 1]}' },
        'The LMTD method gives the same duty from the temperature differences at the two ends:', { f: 'q = UAF ΔT_lm,   ΔT_lm = (ΔT₁ − ΔT₂) / ln(ΔT₁/ΔT₂)' }],
      procedure: ['Open the Heat Transfer Lab and choose Heat exchanger.', `Choose the ${({ shell: 'shell-and-tube', counter: 'counterflow', parallel: 'parallel-flow', cross: 'crossflow' })[S.type]} arrangement, ${H.FLUIDS[S.hot].name} hot and ${H.FLUIDS[S.cold].name} cold.`, `Set the flows ${S.mh} and ${S.mc} kg/s, inlets ${S.Thi} and ${S.Tci} °C, U = ${S.U} W/m²·K, tube ${S.Dx} mm × ${S.Lx} m.`, 'Record the outlet temperatures and duty, and check them with the LMTD.'],
      observations: [{ caption: 'Input data', head: ['Quantity', 'Hot', 'Cold'], widths: [1.6, 1.2, 1.2], left: [0], rows: [['Fluid', H.FLUIDS[S.hot].name, H.FLUIDS[S.cold].name], ['ṁ (kg/s)', n(S.mh, 2), n(S.mc, 2)], ['Inlet (°C)', n(S.Thi, 1), n(S.Tci, 1)], ['C (W/K)', n(r.Ch, 1), n(r.Cc, 1)]] },
        { caption: 'Results', head: ['Quantity', 'Value'], widths: [2, 1.4], left: [0], rows: [['A, NTU, C_r', `${n(r.A, 3)} m², ${n(r.NTU, 3)}, ${n(r.Cr, 3)}`], ['ε', n(r.eps, 4)], ['q', n(r.q / 1000, 3) + ' kW'], ['Outlets', `hot ${n(r.Tho - K0, 2)} °C, cold ${n(r.Tco - K0, 2)} °C`], ['ΔT_lm, F', `${n(r.lmtd, 2)} K, ${n(r.F, 3)}`]] }],
      figures: figs.concat([fig('c1', 'Stream temperatures along the exchanger'), fig('c2', 'Effectiveness against NTU for four arrangements')]),
      calc: [`C_h = ${n(S.mh, 2)} × ${H.FLUIDS[S.hot].cp} = ${n(r.Ch, 1)} W/K, C꜀ = ${n(S.mc, 2)} × ${H.FLUIDS[S.cold].cp} = ${n(r.Cc, 1)} W/K.`, `A = πDL = π × ${n(S.Dx / 1000, 3)} × ${n(S.Lx, 1)} = ${n(r.A, 3)} m², NTU = ${S.U} × ${n(r.A, 3)} / ${n(r.Cmin, 1)} = ${n(r.NTU, 3)}.`,
        `ε = ${n(r.eps, 4)}, q = ε C_min ΔT_max = ${n(r.eps, 4)} × ${n(r.Cmin, 1)} × ${n(S.Thi - S.Tci, 1)} = ${n(r.q, 0)} W.`, `T_h,o = ${n(S.Thi, 1)} − ${n(r.q, 0)}/${n(r.Ch, 1)} = ${n(r.Tho - K0, 2)} °C, T꜀,o = ${n(S.Tci, 1)} + ${n(r.q, 0)}/${n(r.Cc, 1)} = ${n(r.Tco - K0, 2)} °C.`, `Check: UAF ΔT_lm = ${S.U} × ${n(r.A, 3)} × ${n(r.F, 3)} × ${n(r.lmtd, 3)} = ${n(S.U * r.A * r.F * r.lmtd, 0)} W.`],
      result: [`Duty ${n(r.q / 1000, 2)} kW at effectiveness ${n(r.eps * 100, 1)}%.`, `Hot outlet ${n(r.Tho - K0, 1)} °C, cold outlet ${n(r.Tco - K0, 1)} °C.`],
      conclusion: ['For the same area and flows, the counterflow arrangement gives the highest effectiveness and parallel flow the lowest.', r.NTU > 3 ? 'The exchanger is already large: more area would raise the effectiveness only a little.' : 'More area (a higher NTU) would raise the duty noticeably.'],
      errors: ['U is taken as constant along the exchanger.', 'Fluid properties are constant; heat loss to the surroundings is neglected.', 'The crossflow relation is an approximate correlation.'],
      viva: [['Why is counterflow better than parallel flow?', 'The temperature difference stays more even along the length, so the same area transfers more heat, and the cold outlet can even exceed the hot outlet.'], ['What does NTU measure?', 'The size of the exchanger relative to the stream it limits: UA divided by C_min.'], ['When is the ε-NTU method easier than LMTD?', 'When the outlet temperatures are unknown: LMTD would need iteration, while ε-NTU gives them directly.']] };
  };
  panel(); run();
})();
