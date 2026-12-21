/* Vyadh Vibration Lab: page logic. Physics in vib-core.js (window.VVib); 3D test rig in vib3d.js. */
(function () {
  const $ = id => document.getElementById(id), V = window.VVib, reduce = matchMedia('(prefers-reduced-motion: reduce)').matches, TAU = 2 * Math.PI;
  const f = (v, d) => isFinite(v) ? Number(v).toLocaleString('en-IN', { minimumFractionDigits: d, maximumFractionDigits: d }) : '–';
  const g3 = v => { const a = Math.abs(v); return a >= 100 ? f(v, 0) : a >= 10 ? f(v, 1) : a >= 1 ? f(v, 2) : a === 0 ? '0' : a >= 0.001 ? f(v, 3) : Number(v.toPrecision(2)).toString(); };
  const S = { mode: 'free', m: 2, k: 2000, zeta: 0.03, x0: 10, F0: 20, Y: 5, me: 20, f: 4, abs: false, mu: 0.1, fa: 1, za: 0.05, speed: 'auto' };
  const PRE = {
    rig: ['Lab spring-mass rig', { mode: 'free', m: 2, k: 2000, zeta: 0.03, x0: 10, abs: false }],
    car: ['Car on a bumpy road', { mode: 'base', m: 300, k: 20000, zeta: 0.35, Y: 20, f: 1.5, abs: false }],
    wash: ['Washing machine spin', { mode: 'unbal', m: 50, k: 50000, zeta: 0.08, me: 100, f: 4.6, abs: false }],
    pump: ['Pump with an absorber', { mode: 'force', m: 100, k: 100000, zeta: 0.02, F0: 100, f: 5.03, abs: true, mu: 0.1, fa: 1, za: 0.02 }]
  };
  const SL = {
    m: ['Mass m', 'kg', 0.5, 500, 1], k: ['Spring stiffness k', 'N/m', 100, 1e6, 1], zeta: ['Damping ratio ζ', '', 0, 1.5, 0, 0.005],
    x0: ['Pull the mass down by', 'mm', 1, 50, 0, 0.5], F0: ['Force amplitude F₀', 'N', 1, 2000, 1], Y: ['Base amplitude Y', 'mm', 0.5, 50, 0, 0.5],
    me: ['Unbalance mₑe', 'kg·mm', 1, 2000, 1], f: ['Excitation frequency', 'Hz', 0.1, 60, 1],
    mu: ['Absorber mass ratio μ', '', 0.02, 0.5, 0, 0.01], fa: ['Absorber tuning f', '× fₙ', 0.6, 1.4, 0, 0.005], za: ['Absorber damping ζₐ', '', 0, 0.3, 0, 0.005] };
  const toS = (k, v) => SL[k][4] ? Math.round(Math.log(v / SL[k][2]) / Math.log(SL[k][3] / SL[k][2]) * 1000) : v, fromS = (k, v) => SL[k][4] ? +(SL[k][2] * Math.pow(SL[k][3] / SL[k][2], v / 1000)).toPrecision(3) : +v;
  let R = null, sweepT = 0;

  function seg(id, items, cur, cb) { const el = $(id); el.innerHTML = items.map(([v, l]) => `<button type="button" data-v="${v}" aria-pressed="${v === cur}">${l}</button>`).join(''); el.querySelectorAll('button').forEach(b => b.onclick = () => { el.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); cb(b.dataset.v); }); }
  const setSeg = (id, v) => $(id).querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x.dataset.v === v));
  function keys() { const k = ['m', 'k', 'zeta']; if (S.mode === 'free') k.push('x0'); if (S.mode === 'force') k.push('F0', 'f'); if (S.mode === 'base') k.push('Y', 'f'); if (S.mode === 'unbal') k.push('me', 'f'); return k; }
  function slider(k) { const [l, u, a, b, lg, st] = SL[k]; return `<div class="sl"><label for="s_${k}">${l} <b id="v_${k}"></b></label><small id="h_${k}"></small><input type="range" id="s_${k}" min="${lg ? 0 : a}" max="${lg ? 1000 : b}" step="${lg ? 1 : st}" value="${toS(k, S[k])}"></div>`; }
  function sliders() {
    $('sliders').innerHTML = keys().map(slider).join('');
    $('absP').hidden = S.mode === 'free'; $('absS').innerHTML = S.abs ? ['mu', 'fa', 'za'].map(slider).join('') : ''; $('absOn').checked = S.abs;
    [...keys(), ...(S.abs && S.mode !== 'free' ? ['mu', 'fa', 'za'] : [])].forEach(k => $('s_' + k).addEventListener('input', e => { S[k] = fromS(k, +e.target.value); stopSweep(); clearPre(); run(); }));
  }
  function clearPre() { $('pre').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', 'false')); }
  seg('mode', [['free', 'Free'], ['force', 'Force'], ['base', 'Base'], ['unbal', 'Unbalance']], S.mode, v => { S.mode = v; stopSweep(); clearPre(); sliders(); tools(); run(true); });
  seg('pre', Object.entries(PRE).map(([k, v]) => [k, v[0]]), 'rig', k => { Object.assign(S, PRE[k][1]); setSeg('mode', S.mode); stopSweep(); sliders(); tools(); run(true); setSeg('pre', k); });
  seg('spd', [['auto', 'Slow motion'], ['real', 'Real time']], S.speed, v => { S.speed = v; run(); });
  $('absOn').onchange = () => { S.abs = $('absOn').checked; if (S.abs) { S.fa = 1; } clearPre(); sliders(); run(); };
  function tools() { $('go').textContent = S.mode === 'free' ? 'Release the mass' : 'Start from rest'; $('sweep').hidden = S.mode === 'free'; }
  $('go').onclick = () => { stopSweep(); dispatchEvent(new Event('vib-reset')); };
  $('sweep').onclick = () => { if (sweepT) { stopSweep(); return; } startSweep(); };
  function startSweep() {
    const p = par(), s = V.sys(p), f0 = 0.3 * s.fn, f1 = 2.2 * s.fn, T = reduce ? 6 : 16, t0 = performance.now(), unit = S.mode === 'force' ? p.F0 : S.mode === 'base' ? p.Y : p.me; S.f = +f0.toPrecision(3);
    let pk = 0; for (let i = 0; i <= 200; i++) { const Rr = V.response(p, (0.3 + 1.9 * i / 200) * s.wn, s); pk = Math.max(pk, Rr.A1 * unit, Rr.A2 * unit); } S._pk = pk; S._slow = S.speed === 'real' ? 1 : Math.max(1, f1 / 1.6); dispatchEvent(new Event('vib-reset')); $('sweep').textContent = 'Stop the sweep';
    const tick = () => { if (!sweepT) return; const u = (performance.now() - t0) / 1000 / T; if (u >= 1) { stopSweep(); return; } S.f = +(f0 + (f1 - f0) * u).toPrecision(3); $('s_f').value = toS('f', S.f); run(false, true); sweepT = setTimeout(tick, 120); };
    sweepT = setTimeout(tick, 120);
  }
  function stopSweep() { if (sweepT) clearTimeout(sweepT); sweepT = 0; $('sweep').textContent = 'Sweep the frequency'; }

  /* ---------- solve ---------- */
  function par() { return { m: S.m, k: S.k, zeta: S.zeta, mode: S.mode, F0: S.F0, Y: S.Y / 1000, me: S.me / 1e6, x0: S.x0 / 1000, v0: 0, abs: { on: S.abs && S.mode !== 'free', mu: S.mu, f: S.fa, zeta: S.za } }; }
  function run(reset, light) {
    const p = par(), s = V.sys(p), w = S.mode === 'free' ? 0 : TAU * S.f, st = S.mode === 'free' ? null : V.steady(p, w), Rp = S.mode === 'free' ? null : V.response(p, w, s);
    const unit = S.mode === 'force' ? p.F0 : S.mode === 'base' ? p.Y : p.me, X = Rp ? Rp.A1 * unit : 0, X2 = Rp ? Rp.A2 * unit : 0, FT = Rp ? Rp.FT * unit : 0, r = w / s.wn;
    /* time window: the decay, or the start-up transient plus some steady cycles */
    const Tn = TAU / s.wn, Tw = w ? TAU / w : Tn, tr = S.zeta > 0 ? 4 / (S.zeta * s.wn) : 30 * Tn;
    const T = S.mode === 'free' ? Math.min(Math.max(S.zeta < 1 ? tr : 3 * tr, 3 * Tn), 16 * Tn) : Math.min(Math.max(tr * 1.1 + 4 * Tw, 8 * Tw), 40 * Math.min(Tw, Tn) + 6 * Tw);
    const sim = light && R && R.sim ? R.sim : V.simulate(p, w, T, 1400), peak = Math.max(...sim.x.map(Math.abs), ...(p.abs.on ? sim.x2.map(Math.abs) : [0]), X, X2, p.x0 || 0, 1e-9);
    R = { p, s, w, r, st, Rp, X, X2, FT, sim, T, peak, unit, peakRef: sweepT && S._pk ? S._pk : peak };
    const regime = S.zeta === 0 ? 'undamped' : S.zeta < 1 ? 'underdamped' : S.zeta === 1 ? 'critically damped' : 'overdamped';
    const hint = { zeta: `${regime}, c = ${g3(s.c)} N·s/m`, k: `natural frequency ${f(s.fn, 2)} Hz`, m: `${f(S.m * 9.81, 0)} N weight, static sag ${g3(S.m * 9.81 / S.k * 1000)} mm`, f: S.mode === 'unbal' ? `${f(S.f * 60, 0)} rpm, r = ${f(r, 2)}` : `r = f/fₙ = ${f(r, 2)}${Math.abs(r - 1) < 0.08 ? ', at resonance' : ''}`, fa: `absorber tuned to ${f(S.fa * s.fn, 2)} Hz` };
    Object.keys(SL).forEach(k => { const e = $('v_' + k); if (e) e.textContent = `${g3(S[k])}${SL[k][1] ? ' ' + SL[k][1] : ''}`; const h = $('h_' + k); if (h) h.textContent = hint[k] || ''; });
    const warn = []; if (S.mode !== 'free' && Math.abs(r - 1) < 0.1 && S.zeta < 0.1 && !p.abs.on) warn.push(`Resonance: the excitation is at the natural frequency and damping is only ${f(S.zeta * 100, 0)}% of critical, so the amplitude is ${f(st.ratio, 0)} times the static value.`);
    if (X > 0.05) warn.push(`Amplitude ${f(X * 1000, 0)} mm: a real spring would hit its stops long before this.`);
    if (S.mode === 'base' && st && st.T < 1) warn.push(`Isolation: only ${f(st.T * 100, 0)}% of the base motion reaches the mass. Above r = √2 a soft mount isolates.`);
    $('warn').innerHTML = warn.map(t => `<li><b>${t}</b></li>`).join('');
    /* outputs */
    let cells;
    if (S.mode === 'free') {
      const dec = S.zeta < 1 ? V.logdec(S.zeta) : NaN, a5 = S.zeta < 1 ? S.x0 * Math.exp(-5 * dec) : 0;
      cells = [['Natural frequency fₙ', f(s.fn, 3) + ' Hz', `ωₙ = √(k/m) = ${g3(s.wn)} rad/s`], ['Damped frequency f_d', S.zeta < 1 ? f(s.fd, 3) + ' Hz' : 'none', S.zeta < 1 ? `period ${g3(1 / s.fd)} s` : 'no oscillation at all'], ['Damping ratio ζ', f(S.zeta, 3), regime],
        ['Log decrement δ', S.zeta < 1 && S.zeta > 0 ? f(dec, 4) : '–', 'ln of one peak over the next'], ['After 5 cycles', S.zeta < 1 ? g3(a5) + ' mm' : '–', `from ${g3(S.x0)} mm`], ['Settling time', S.zeta > 0 ? g3(4 / (S.zeta * s.wn)) + ' s' : 'never', 'to within 2%'],
        ['Critical damping c꜀', g3(s.cc) + ' N·s/m', `2√(km); yours c = ${g3(s.c)}`], ['Static deflection', g3(S.m * 9.81 / S.k * 1000) + ' mm', 'mg/k under its own weight']];
      $('hud').innerHTML = `<span class="k">fₙ ${f(s.fn, 2)} Hz</span><span>ζ ${f(S.zeta, 3)}</span><span>${regime}</span>`;
    } else {
      const res = S.zeta < 0.7 ? Math.sqrt(Math.max(0, 1 - 2 * S.zeta * S.zeta)) : 0, Xres = res && !p.abs.on ? V.steady(p, res * s.wn).X : NaN;
      const lagD = (Rp.lag * 180 / Math.PI), acc = X * w * w / 9.81;
      cells = [['Natural frequency fₙ', f(s.fn, 3) + ' Hz', S.mode === 'unbal' ? `critical speed ${f(s.fn * 60, 0)} rpm` : `ωₙ = ${g3(s.wn)} rad/s`], ['Frequency ratio r', f(r, 3), `${f(S.f, 2)} Hz${S.mode === 'unbal' ? `, ${f(S.f * 60, 0)} rpm` : ''}`],
        ['Steady amplitude X', g3(X * 1000) + ' mm', p.abs.on ? `without the absorber ${g3(st.X * 1000)} mm` : S.mode === 'base' ? `base moves ${g3(S.Y)} mm` : S.mode === 'force' ? `static deflection ${g3(S.F0 / S.k * 1000)} mm` : `high-speed limit ${g3(p.me / S.m * 1000)} mm`],
        [S.mode === 'force' ? 'Magnification' : S.mode === 'base' ? 'Transmissibility' : 'mX / mₑe', f(S.mode === 'force' ? X * S.k / S.F0 : S.mode === 'base' ? X / p.Y : X * S.m / p.me, 3), S.mode === 'force' ? 'X ÷ static deflection F₀/k' : S.mode === 'base' ? 'X ÷ Y' : 'tends to 1 at high speed'],
        ['Phase lag', f(lagD, 1) + '°', lagD < 45 ? 'moves almost with the excitation' : lagD < 135 ? '90° at resonance' : 'moves against the excitation'], ['Force to the ground', g3(FT) + ' N', S.mode === 'force' ? `transmissibility ${f(FT / S.F0, 3)}` : S.mode === 'unbal' ? `unbalance force ${g3(p.me * w * w)} N` : 'through the spring and damper'],
        ['Acceleration', f(acc, 2) + ' g', `${g3(X * w * w)} m/s²`], p.abs.on ? ['Absorber stroke', g3(X2 * 1000) + ' mm', `absorber ${g3(s.m2)} kg on ${g3(s.k2)} N/m`] : ['At resonance', isFinite(Xres) ? g3(Xres * 1000) + ' mm' : 'no peak', isFinite(Xres) ? `peak at r = ${f(res, 3)}` : 'damping above 0.707']];
      $('hud').innerHTML = `<span class="k">X ${g3(X * 1000)} mm</span><span>r ${f(r, 2)}</span><span>fₙ ${f(s.fn, 2)} Hz</span>`;
    }
    $('out').innerHTML = cells.map(c => `<div><span>${c[0]}</span><b>${c[1]}</b><small>${c[2]}</small></div>`).join('');
    drawTime(); drawFRF();
    const fdom = S.mode === 'free' ? s.fn : S.f, slow = sweepT && S._slow ? S._slow : S.speed === 'real' ? 1 : Math.max(1, fdom / 1.2);
    window.VibView = { S, R, slow, sweep: !!sweepT }; dispatchEvent(new Event('vib-change')); if (reset || S.mode === 'free') dispatchEvent(new Event('vib-reset'));
    clearTimeout(run.sv); run.sv = setTimeout(save, 900);
  }

  /* ---------- charts ---------- */
  function ticks(a, b, n) { if (b <= a) b = a + 1; const s = Math.pow(10, Math.floor(Math.log10((b - a) / n))), st = [1, 2, 5, 10].map(k => k * s).find(k => (b - a) / k <= n) || 10 * s, o = []; for (let v = Math.ceil(a / st - 1e-9) * st; v <= b + 1e-9; v += st) o.push(+v.toFixed(8)); return o; }
  function axes(g, W, H, l, r, t, b, xr, yr, xl, yl, noX) {
    g.font = '12px Archivo, system-ui, sans-serif'; g.lineWidth = 1; const X = v => l + (v - xr[0]) / (xr[1] - xr[0]) * (W - l - r), Y = v => t + (1 - (v - yr[0]) / (yr[1] - yr[0])) * (H - t - b);
    g.strokeStyle = '#E3EAF2'; g.fillStyle = '#5B6B7C'; ticks(yr[0], yr[1], 5).forEach(v => { g.beginPath(); g.moveTo(l, Y(v)); g.lineTo(W - r, Y(v)); g.stroke(); g.textAlign = 'right'; g.fillText(+v.toFixed(4), l - 6, Y(v) + 4); });
    ticks(xr[0], xr[1], 8).forEach(v => { g.beginPath(); g.moveTo(X(v), t); g.lineTo(X(v), H - b); g.stroke(); if (!noX) { g.textAlign = 'center'; g.fillText(+v.toFixed(4), X(v), H - b + 16); } });
    g.fillStyle = '#334'; g.textAlign = 'center'; if (xl) g.fillText(xl, (l + W - r) / 2, H - 6); g.save(); g.translate(13, (t + H - b) / 2); g.rotate(-Math.PI / 2); g.fillText(yl, 0, 0); g.restore(); return [X, Y];
  }
  function line(g, pts, X, Y, col, w, dash, clipY) { g.save(); if (clipY) { g.beginPath(); g.rect(0, clipY[0], 4000, clipY[1] - clipY[0]); g.clip(); } g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(X(p[0]), Y(p[1])) : g.moveTo(X(p[0]), Y(p[1]))); g.strokeStyle = col; g.lineWidth = w; g.setLineDash(dash || []); g.stroke(); g.restore(); }
  function legend(g, items, x, y) { g.font = '12px Archivo, system-ui'; g.textAlign = 'left'; items.forEach(([c, t, d], i) => { g.strokeStyle = c; g.lineWidth = 2.5; g.setLineDash(d || []); g.beginPath(); g.moveTo(x, y + i * 18 - 4); g.lineTo(x + 16, y + i * 18 - 4); g.stroke(); g.setLineDash([]); g.fillStyle = '#334'; g.fillText(t, x + 22, y + i * 18); }); }
  function drawTime() {
    const c = $('c1'), g = c.getContext('2d'), W = c.width, H = c.height, sim = R.sim, mm = 1000; g.clearRect(0, 0, W, H);
    const xs = sim.x.map(v => v * mm), ym = Math.max(...xs.map(Math.abs), ...(S.abs ? sim.x2.map(v => Math.abs(v * mm)) : [0]), S.mode === 'base' ? S.Y : 0) * 1.15 || 1;
    const [X, Y] = axes(g, W, H, 54, 14, 14, 40, [0, R.T], [-ym, ym], 'Time (s)', 'Displacement (mm)');
    if (S.mode !== 'free') { const e = sim.e, em = Math.max(...e.map(Math.abs)) || 1, sc = S.mode === 'base' ? mm : ym * 0.8 / em; line(g, sim.t.map((t, i) => [t, e[i] * sc]), X, Y, '#9AA8B6', 1.3, [4, 3]); }
    if (S.mode === 'free' && S.zeta > 0 && S.zeta < 1) { const env = sim.t.map(t => [t, S.x0 * Math.exp(-S.zeta * R.s.wn * t)]); line(g, env, X, Y, '#E0874A', 1.2, [3, 4]); line(g, env.map(p => [p[0], -p[1]]), X, Y, '#E0874A', 1.2, [3, 4]); }
    if (S.abs && S.mode !== 'free') line(g, sim.t.map((t, i) => [t, sim.x2[i] * mm]), X, Y, '#E0874A', 1.6);
    line(g, sim.t.map((t, i) => [t, xs[i]]), X, Y, '#1F5E99', 2.4);
    const items = [['#1F5E99', S.abs && S.mode !== 'free' ? 'main mass' : 'mass']]; if (S.abs && S.mode !== 'free') items.push(['#E0874A', 'absorber']);
    if (S.mode !== 'free') items.push(['#9AA8B6', S.mode === 'base' ? 'base (mm)' : S.mode === 'force' ? 'force (scaled)' : 'unbalance force (scaled)', [4, 3]]); else if (S.zeta > 0 && S.zeta < 1) items.push(['#E0874A', 'decay envelope', [3, 4]]);
    g.fillStyle = 'rgba(255,255,255,.85)'; g.fillRect(W - 190, 18, 176, items.length * 18 + 8); legend(g, items, W - 182, 34);
  }
  function drawFRF() {
    const c = $('c2'), g = c.getContext('2d'), W = c.width, H = c.height; g.clearRect(0, 0, W, H);
    const mode = S.mode === 'free' ? 'force' : S.mode, base = Object.assign(par(), { mode }), rmax = Math.max(3, Math.min(6, R.r * 1.25 || 3)), mine = V.frf(base, rmax, 500);
    const noAbs = base.abs.on ? V.frf(Object.assign({}, base, { abs: { on: false } }), rmax, 500) : null, ymax = Math.min(25, Math.max(2.5, ...mine.map(p => p[1]), ...(noAbs ? [Math.min(8, Math.max(...noAbs.map(p => p[1])))] : [])) * 1.12);
    const split = Math.round(H * 0.66), ylab = mode === 'force' ? 'X ÷ (F₀/k)' : mode === 'base' ? 'X ÷ Y' : 'mX ÷ mₑe';
    const [X, Y] = axes(g, W, split, 54, 14, 14, 8, [0, rmax], [0, ymax], '', ylab, true), clip = [14, split - 8];
    [0.05, 0.1, 0.25, 0.5, 1].forEach((z, zi) => { if (Math.abs(z - S.zeta) < 0.004 && !base.abs.on) return; const fr = V.frf(Object.assign({}, base, { zeta: z, abs: { on: false } }), rmax, 300); line(g, fr.map(p => [p[0], p[1]]), X, Y, '#C9D4DF', 1, null, clip); const q = fr.find(p => p[0] >= [1.04, 1.1, 1.2, 1.45, 1.75][zi] * (mode === 'base' ? 0.7 : 1)) || fr[0]; if (Y(q[1]) > 24) { g.fillStyle = '#9AA8B6'; g.font = '11px Archivo, system-ui'; g.textAlign = 'left'; g.fillText('ζ ' + z, X(q[0]) + 3, Math.max(24, Y(q[1]))); } });
    if (noAbs) line(g, noAbs.map(p => [p[0], p[1]]), X, Y, '#E0874A', 1.6, [5, 4], clip);
    line(g, mine.map(p => [p[0], p[1]]), X, Y, '#1F5E99', 2.6, null, clip);
    if (mode === 'base') { g.strokeStyle = '#16A37F'; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(X(Math.SQRT2), 14); g.lineTo(X(Math.SQRT2), split - 8); g.stroke(); g.setLineDash([]); g.fillStyle = '#16A37F'; g.textAlign = 'left'; g.fillText('√2: isolation starts', X(Math.SQRT2) + 5, 28); }
    if (S.mode !== 'free' && R.r <= rmax) { const v = mode === 'force' ? R.X * S.k / S.F0 : mode === 'base' ? R.X / R.p.Y : R.X * S.m / R.p.me; g.fillStyle = '#222529'; g.beginPath(); g.arc(X(R.r), Y(Math.min(v, ymax)), 6, 0, 7); g.fill(); }
    if (noAbs) legend(g, [['#1F5E99', 'with absorber'], ['#E0874A', 'without', [5, 4]]], W - 140, 30);
    /* phase */
    const [Xp, Yp] = axes(g, W, H, 54, 14, split + 6, 40, [0, rmax], [0, 180], 'Frequency ratio r = ω/ωₙ', 'Lag (°)');
    line(g, mine.map(p => [p[0], Math.min(180, p[2] > 270 ? p[2] - 360 : p[2])]), Xp, Yp, '#1F5E99', 2, null, [split + 6, H - 40]);
    if (S.mode !== 'free' && R.r <= rmax) { g.fillStyle = '#222529'; g.beginPath(); g.arc(Xp(R.r), Yp(Math.min(180, R.Rp.lag * 180 / Math.PI)), 5, 0, 7); g.fill(); }
    $('c2c').textContent = S.mode === 'free' ? 'How this system would respond to a shaking force at each frequency. Its peak sits at the natural frequency you just let it ring at.' : S.mode === 'base' ? 'Transmissibility: below r = √2 a mount passes on more motion than it receives; above it, the mount isolates and less damping isolates better.' : base.abs.on ? 'The absorber splits the single resonance into two and pins the main mass near zero at its tuned frequency.' : 'Amplitude and phase lag against frequency ratio. Grey curves show other damping ratios; the dot is your excitation.';
  }
  function save() { try { localStorage.setItem('vyadh_lab_vib', JSON.stringify({ t: 'Vibration analysis', d: S.mode === 'free' ? `Free vibration of ${S.m} kg on ${g3(S.k)} N/m, ζ = ${S.zeta}\nNatural frequency ${f(R.s.fn, 2)} Hz` : `${({ force: 'Harmonic force', base: 'Base excitation', unbal: 'Rotating unbalance' })[S.mode]} at ${f(S.f, 2)} Hz on ${S.m} kg, ${g3(S.k)} N/m\nAmplitude ${g3(R.X * 1000)} mm at r = ${f(R.r, 2)}`, at: new Date().toISOString().slice(0, 10) })); } catch (e) {} }

  /* ---------- try buttons ---------- */
  document.querySelectorAll('[data-try]').forEach(b => b.onclick = () => {
    const k = b.dataset.try; stopSweep();
    if (k === 'res') Object.assign(S, { mode: 'force', m: 2, k: 2000, zeta: 0.02, F0: 10, f: 5.03, abs: false });
    if (k === 'iso') Object.assign(S, { mode: 'base', m: 300, k: 20000, zeta: 0.1, Y: 10, f: 4, abs: false });
    if (k === 'crit') Object.assign(S, { mode: 'free', m: 2, k: 2000, zeta: 1, x0: 20, abs: false });
    if (k === 'abs') Object.assign(S, PRE.pump[1]);
    setSeg('mode', S.mode); clearPre(); sliders(); tools(); run(true); $('stageWrap').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    if (k === 'res') setTimeout(startSweep, reduce ? 0 : 700);
  });

  /* ---------- lab record ---------- */
  window.LabRecordData = function () {
    if (!R) return null; const n = (v, d) => v == null || !isFinite(v) ? '–' : (v < 0 ? '−' : '') + Math.abs(v).toFixed(d), s = R.s, fig = (id, cap) => { const cv = $(id); return { src: cv.toDataURL('image/png'), fmt: 'PNG', w: cv.width, h: cv.height, caption: cap, maxW: 130 }; };
    const snap = window.Vib3D && Vib3D.snapshot ? Vib3D.snapshot() : null, figs = [...(snap ? [{ src: snap, fmt: 'JPEG', w: 1600, h: 800, caption: 'The spring-mass test rig', maxW: 170 }] : []), fig('c1', 'Displacement against time'), fig('c2', 'Amplitude and phase against frequency ratio')];
    const common = { page: 'vibration-lab.html', apparatus: ['Vyadh Vibration Lab (exact solutions and fourth-order Runge-Kutta integration)', `Mass m = ${S.m} kg, spring k = ${g3(S.k)} N/m`, `Viscous damper c = ${g3(s.c)} N·s/m (ζ = ${S.zeta})`], figures: figs };
    if (S.mode === 'free') {
      const dec = V.logdec(S.zeta), pk = []; for (let i = 0; i < 6; i++) pk.push([i, n(S.x0 * Math.exp(-i * dec), 3)]);
      return Object.assign(common, { file: 'Lab record - Free damped vibration', short: 'Free damped vibration', title: 'Free vibration of a damped spring-mass system',
        aim: 'To find the natural frequency, damped frequency, damping ratio and logarithmic decrement of a single-degree-of-freedom spring-mass-damper system from its free vibration.',
        theory: ['Displaced and released, the mass obeys', { f: 'm ẍ + c ẋ + k x = 0' }, 'With ωₙ = √(k/m) and ζ = c / 2√(km), an underdamped system (ζ < 1) oscillates at the damped frequency inside a decaying envelope:', { f: 'x(t) = X₀ e^(−ζωₙt) cos(ω_d t − φ),   ω_d = ωₙ√(1 − ζ²)' }, 'The ratio of successive peaks gives the damping:', { f: 'δ = ln(x₁/x₂) = 2πζ / √(1 − ζ²)' }],
        procedure: ['Open the Vibration Lab at vyadhaerospace.online/vibration-lab.html and choose Free.', `Set m = ${S.m} kg, k = ${g3(S.k)} N/m and ζ = ${S.zeta}.`, `Pull the mass down by ${S.x0} mm and release it.`, 'Read successive peak amplitudes from the record and compute the logarithmic decrement.'],
        observations: [{ caption: 'Successive peak amplitudes', head: ['Cycle n', 'Peak xₙ (mm)'], rows: pk }, { caption: 'Results', head: ['Quantity', 'Value'], widths: [2, 1.4], left: [0], rows: [['ωₙ, fₙ', `${n(s.wn, 3)} rad/s, ${n(s.fn, 4)} Hz`], ['ω_d, f_d', S.zeta < 1 ? `${n(s.wd, 3)} rad/s, ${n(s.fd, 4)} Hz` : 'not oscillatory'], ['c꜀, c', `${n(s.cc, 2)}, ${n(s.c, 3)} N·s/m`], ['δ', S.zeta < 1 ? n(dec, 5) : '–'], ['Settling time (2%)', S.zeta > 0 ? n(4 / (S.zeta * s.wn), 3) + ' s' : '–']] }],
        calc: [`ωₙ = √(k/m) = √(${g3(S.k)} / ${S.m}) = ${n(s.wn, 4)} rad/s, fₙ = ωₙ/2π = ${n(s.fn, 4)} Hz.`, `c꜀ = 2√(km) = ${n(s.cc, 3)} N·s/m, c = ζc꜀ = ${n(s.c, 4)} N·s/m.`, S.zeta < 1 ? `ω_d = ωₙ√(1 − ζ²) = ${n(s.wd, 4)} rad/s; δ = 2πζ/√(1 − ζ²) = ${n(dec, 5)}.` : 'ζ ≥ 1: the mass creeps back without oscillating.'],
        result: [`Natural frequency ${n(s.fn, 3)} Hz${S.zeta < 1 ? `, damped frequency ${n(s.fd, 3)} Hz` : ''}.`, S.zeta < 1 && S.zeta > 0 ? `Logarithmic decrement ${n(dec, 4)}, giving ζ = ${S.zeta}.` : `The system is ${S.zeta >= 1 ? 'not oscillatory' : 'undamped'}.`],
        conclusion: [S.zeta < 0.1 ? 'Light damping barely changes the frequency: ω_d is within 1% of ωₙ, but the amplitude decays steadily cycle by cycle.' : 'Heavier damping lowers the frequency noticeably and kills the motion within a few cycles.', 'Critical damping returns the mass to rest fastest without overshoot; this is why door closers and instrument needles are damped close to ζ = 1.'],
        errors: ['Real damping is rarely purely viscous; dry friction gives a linear, not exponential, decay.', 'The spring mass is neglected; adding a third of it to m corrects the natural frequency.'],
        viva: [['Why does damping lower the frequency?', 'The damper resists velocity, so each swing takes a little longer: ω_d = ωₙ√(1 − ζ²).'], ['How do you measure damping from a free decay?', 'From the logarithmic decrement of successive peaks, or over n cycles as δ = (1/n) ln(x₀/xₙ).'], ['What is critical damping?', 'The smallest damping for which the mass returns to rest without oscillating: c꜀ = 2√(km).']] });
    }
    const st = R.st, lag = R.Rp.lag * 180 / Math.PI, name = ({ force: 'harmonic force', base: 'harmonic base motion', unbal: 'a rotating unbalance' })[S.mode], rows = [];
    [0.5, 0.8, 0.95, 1, 1.05, 1.2, 1.5, 2, 3].forEach(r => { const R2 = V.response(R.p, r * s.wn, s), u = R.unit; rows.push([n(r, 2), n(r * s.fn, 3), n(R2.A1 * u * 1000, 4), n(R2.lag * 180 / Math.PI, 1)]); });
    return Object.assign(common, { file: `Lab record - Forced vibration (${S.mode === 'force' ? 'harmonic force' : S.mode === 'base' ? 'base excitation' : 'unbalance'})`, short: 'Forced vibration', title: `Forced vibration of a spring-mass-damper system under ${name}${R.p.abs.on ? ', with a tuned vibration absorber' : ''}`,
      aim: `To find the steady-state amplitude and phase of a damped spring-mass system under ${name}, to plot its frequency response, and to find the force transmitted to the ground${R.p.abs.on ? ', with and without a tuned absorber' : ''}.`,
      theory: [S.mode === 'force' ? 'A harmonic force F₀ sin ωt on the mass gives' : S.mode === 'base' ? 'A base moving as y = Y sin ωt drives the mass through the spring and damper:' : 'An unbalanced mass mₑ at radius e spinning at ω gives a force mₑeω² sin ωt:', { f: S.mode === 'force' ? 'm ẍ + c ẋ + k x = F₀ sin ωt' : S.mode === 'base' ? 'm ẍ + c ẋ + k x = c ẏ + k y' : 'm ẍ + c ẋ + k x = mₑeω² sin ωt' },
        'After the start-up transient decays the mass moves at the forcing frequency with amplitude', { f: S.mode === 'force' ? 'X = (F₀/k) / √[(1 − r²)² + (2ζr)²]' : S.mode === 'base' ? 'X/Y = √[1 + (2ζr)²] / √[(1 − r²)² + (2ζr)²]' : 'mX/(mₑe) = r² / √[(1 − r²)² + (2ζr)²]', note: 'r = ω/ωₙ' }, { f: 'tan φ = 2ζr / (1 − r²)' },
        ...(R.p.abs.on ? ['An absorber of mass m₂ on a spring k₂ tuned so that √(k₂/m₂) equals the forcing frequency holds the main mass still: the absorber force cancels the excitation.'] : [])],
      procedure: ['Open the Vibration Lab and choose ' + ({ force: 'Force', base: 'Base', unbal: 'Unbalance' })[S.mode] + '.', `Set m = ${S.m} kg, k = ${g3(S.k)} N/m, ζ = ${S.zeta}.`, `Set the excitation ${S.mode === 'force' ? 'F₀ = ' + S.F0 + ' N' : S.mode === 'base' ? 'Y = ' + S.Y + ' mm' : 'mₑe = ' + S.me + ' kg·mm'} at ${S.f} Hz.`, 'Start from rest, wait for the transient to decay and read the steady amplitude; sweep the frequency to trace the response curve.'],
      observations: [{ caption: 'Frequency response', head: ['r', 'f (Hz)', 'X (mm)', 'Lag (°)'], rows }, { caption: `Results at ${S.f} Hz`, head: ['Quantity', 'Value'], widths: [2, 1.4], left: [0], rows: [['fₙ, r', `${n(s.fn, 4)} Hz, ${n(R.r, 4)}`], ['Amplitude X', n(R.X * 1000, 4) + ' mm'], ['Phase lag', n(lag, 2) + '°'], ['Force to the ground', n(R.FT, 3) + ' N'], ...(R.p.abs.on ? [['Without the absorber', n(st.X * 1000, 4) + ' mm'], ['Absorber m₂, k₂', `${n(s.m2, 3)} kg, ${n(s.k2, 1)} N/m`]] : [])] }],
      calc: [`ωₙ = √(${g3(S.k)} / ${S.m}) = ${n(s.wn, 4)} rad/s, ω = 2π × ${S.f} = ${n(R.w, 4)} rad/s, r = ${n(R.r, 4)}.`, `√[(1 − r²)² + (2ζr)²] = ${n(st.D, 5)}.`, R.p.abs.on ? `Two-degree-of-freedom steady solution (complex amplitudes): X₁ = ${n(R.X * 1000, 4)} mm, X₂ = ${n(R.X2 * 1000, 4)} mm.` : `X = ${n(st.X * 1000, 4)} mm, φ = ${n(st.phi * 180 / Math.PI, 2)}°.`, `Force through the mount F_T = ${n(R.FT, 3)} N.`],
      result: [`Steady amplitude ${n(R.X * 1000, 3)} mm at r = ${n(R.r, 3)}, lagging the excitation by ${n(lag, 1)}°.`, R.p.abs.on ? `The absorber reduces the amplitude from ${n(st.X * 1000, 3)} mm to ${n(R.X * 1000, 3)} mm.` : `Force transmitted to the ground ${n(R.FT, 2)} N.`],
      conclusion: [Math.abs(R.r - 1) < 0.1 ? 'The system is at resonance: only damping limits the amplitude, and the phase lag is close to 90°.' : R.r < 1 ? 'Below resonance the mass follows the excitation almost in phase and the spring carries the load.' : 'Above resonance the mass moves against the excitation and its inertia limits the amplitude.', S.mode === 'base' ? 'Vibration isolation needs r above √2, which means a soft mount; there, less damping isolates better.' : 'Running machines should avoid frequency ratios near 1, or pass through them quickly.'],
      errors: ['Linear spring and viscous damping are assumed.', 'The transient is not shown in the steady-state results; the time record shows both.'],
      viva: [['Why is the phase 90° at resonance?', 'At r = 1 the spring and inertia forces cancel, so the excitation is balanced by the damper alone, whose force is in step with velocity, 90° ahead of displacement.'], ['When does a mount isolate vibration?', 'When the forcing frequency is more than √2 times the natural frequency.'], ['How does a tuned absorber work?', 'Its natural frequency equals the forcing frequency, so it vibrates in antiphase and its spring force cancels the excitation on the main mass.']] });
  };
  sliders(); tools(); run(true);
})();
