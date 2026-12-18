/* Vyadh Hybrid Rocket Lab: controls, the animated motor cutaway, charts and the lab record.
   The physics is in hybrid-core.js (window.VHybrid). */
(function () {
  'use strict';
  const H = window.VHybrid, $ = id => document.getElementById(id);
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const FONT = 'Archivo, system-ui, -apple-system, "Segoe UI", sans-serif';
  const n = (v, d) => (v == null || !isFinite(v)) ? '–' : Number(v).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
  const PA = 101325;
  if (!CanvasRenderingContext2D.prototype.roundRect) CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); this.moveTo(x + r, y); this.arcTo(x + w, y, x + w, y + h, r); this.arcTo(x + w, y + h, x, y + h, r); this.arcTo(x, y + h, x, y, r); this.arcTo(x, y, x + w, y, r); this.closePath(); };

  const PRESETS = {
    lab: { name: 'Lab motor, GOX / HTPB, about 130 N', pair: 'gox-htpb', mox: 0.05, oxMass: 0.5, flow: 'const', L: 0.45, Do: 46, Dp: 20, Dt: 10, eps: 3, eta: 0.92, amb: 'sea' },
    student: { name: 'Student motor, N\u2082O / HTPB, about 1 kN', pair: 'n2o-htpb', mox: 0.6, oxMass: 4, flow: 'blowdown', L: 0.6, Do: 98, Dp: 40, Dt: 25, eps: 3.5, eta: 0.93, amb: 'sea' },
    wax: { name: 'Fast-burning wax motor, GOX / paraffin', pair: 'gox-paraffin', mox: 0.05, oxMass: 0.5, flow: 'const', L: 0.16, Do: 56, Dp: 20, Dt: 10, eps: 3, eta: 0.92, amb: 'sea' }
  };
  const SL = [
    { k: 'mox', label: 'Oxidizer flow', min: 0.01, max: 3, log: 1, f: v => n(v, v < 0.1 ? 3 : 2) + ' kg/s', help: 'Starting flow for a blowdown feed.' },
    { k: 'oxMass', label: 'Oxidizer load', min: 0.1, max: 30, log: 1, f: v => n(v, v < 1 ? 2 : 1) + ' kg' },
    { k: 'L', label: 'Grain length', min: 0.08, max: 2.5, log: 1, f: v => v < 1 ? n(v * 1000, 0) + ' mm' : n(v, 2) + ' m' },
    { k: 'Do', label: 'Grain outer diameter', min: 30, max: 300, log: 1, f: v => n(v, 0) + ' mm' },
    { k: 'Dp', label: 'Initial port diameter', min: 6, max: 260, log: 1, f: v => n(v, 1) + ' mm' },
    { k: 'Dt', label: 'Throat diameter', min: 3, max: 120, log: 1, f: v => n(v, 1) + ' mm' },
    { k: 'eps', label: 'Nozzle expansion ratio', min: 1.5, max: 40, log: 1, f: v => n(v, 1), help: 'Exit area divided by throat area.' },
    { k: 'eta', label: 'c* efficiency', min: 0.8, max: 1, step: 0.005, f: v => n(v * 100, 1) + '%', help: 'Measured c* over the CEA value. Small motors reach 85 to 95%.' }
  ];
  const ADV = [
    { k: 'a', label: 'Regression coefficient a', min: 0.005, max: 0.5, log: 1, f: v => n(v, 4) },
    { k: 'n', label: 'Flux exponent n', min: 0.3, max: 0.9, step: 0.005, f: v => n(v, 3) }
  ];
  let S = {}, R = null, cum = null, tt = 0, playing = false, raf = 0, started = false;

  /* ---------- state and URL ---------- */
  function setPreset(k) { const p = PRESETS[k]; S = Object.assign({ preset: k }, p); const P = H.PAIRS[S.pair]; S.a = P.a; S.n = P.n; }
  function fromURL() {
    const q = new URLSearchParams(location.search); if (!q.has('pair')) return false;
    setPreset('lab'); S.preset = '';
    if (H.PAIRS[q.get('pair')]) S.pair = q.get('pair');
    const P = H.PAIRS[S.pair]; S.a = P.a; S.n = P.n;
    SL.concat(ADV).forEach(s => { const v = parseFloat(q.get(s.k)); if (isFinite(v)) S[s.k] = Math.min(s.max, Math.max(s.min, v)); });
    if (q.get('flow') === 'blowdown') S.flow = 'blowdown'; if (q.get('amb') === 'vac') S.amb = 'vac';
    return true;
  }
  function link() {
    const q = new URLSearchParams({ pair: S.pair, flow: S.flow, amb: S.amb });
    SL.concat(ADV).forEach(s => q.set(s.k, +(+S[s.k]).toPrecision(5)));
    return location.origin + location.pathname + '?' + q.toString();
  }

  /* ---------- controls ---------- */
  const toX = (s, v) => s.log ? Math.round(1000 * Math.log(v / s.min) / Math.log(s.max / s.min)) : v;
  const fromX = (s, x) => s.log ? s.min * Math.pow(s.max / s.min, x / 1000) : +x;
  function buildSliders(host, list) {
    host.innerHTML = list.map(s => `<div class="sl"><label for="s_${s.k}">${s.label} <b id="v_${s.k}"></b></label><input id="s_${s.k}" type="range" ${s.log ? 'min="0" max="1000" step="1"' : `min="${s.min}" max="${s.max}" step="${s.step}"`}>${s.help ? `<small>${s.help}</small>` : ''}</div>`).join('');
    list.forEach(s => $('s_' + s.k).addEventListener('input', e => {
      let v = fromX(s, e.target.value);
      if (s.k === 'Dp') v = Math.min(v, S.Do - 4); if (s.k === 'Do') { v = Math.max(v, S.Dp + 4); }
      S[s.k] = v; S.preset = ''; $('v_' + s.k).textContent = s.f(v); markSeg(); schedule();
    }));
  }
  function toControls() {
    SL.concat(ADV).forEach(s => { $('s_' + s.k).value = toX(s, S[s.k]); $('v_' + s.k).textContent = s.f(S[s.k]); });
    markSeg();
  }
  function markSeg() {
    document.querySelectorAll('#pair button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === S.pair));
    document.querySelectorAll('#flow button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === S.flow));
    document.querySelectorAll('#amb button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === S.amb));
    document.querySelectorAll('#pre button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === S.preset));
    const P = H.PAIRS[S.pair];
    $('src').innerHTML = `Default for ${P.name}: a = ${n(P.a, 4)}, n = ${n(P.n, 3)} (r in mm/s, G<sub>ox</sub> in kg/m²s). ${P.src}.`;
  }
  function seg(id, fn) { $(id).addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; fn(b.dataset.v); }); }
  seg('pair', v => { S.pair = v; const P = H.PAIRS[v]; S.a = P.a; S.n = P.n; S.preset = ''; toControls(); solve(true); });
  seg('flow', v => { S.flow = v; S.preset = ''; markSeg(); solve(true); });
  seg('amb', v => { S.amb = v; S.preset = ''; markSeg(); solve(true); });
  seg('pre', v => { setPreset(v); toControls(); solve(true); });

  let tmr = 0;
  function schedule() { clearTimeout(tmr); tmr = setTimeout(() => solve(false), 60); }

  /* ---------- solve ---------- */
  function params(o) { const p = Object.assign({}, S, o || {}); return { pair: p.pair, a: p.a, n: p.n, mox: p.mox, oxMass: p.oxMass, flow: p.flow, L: p.L, Do: p.Do / 1000, Dp: p.Dp / 1000, Dt: p.Dt / 1000, eps: p.eps, eta: p.eta, pa: p.amb === 'vac' ? 0 : PA }; }
  function avg(r, key) { const s = r.s; let a = 0; for (let i = 1; i < s.t.length; i++) a += (s[key][i] + s[key][i - 1]) / 2 * (s.t[i] - s.t[i - 1]); return a / r.tb; }
  function run(o) { const r = H.simulate(params(o)); r.PcAvg = avg(r, 'Pc'); r.OFavg = r.moxUsed / r.mfuel; return r; }
  function solve(restart) {
    stop(); R = run(); const s = R.s; cum = [0];
    for (let i = 1; i < s.t.length; i++) cum.push(cum[i - 1] + (s.mox[i] + s.mox[i - 1]) / 2 * (s.t[i] - s.t[i - 1]));
    geom(); outputs(); charts(); checks();
    if (restart && started && !RM) play(); else { tt = started ? R.tb : 0; draw(); }
  }

  /* ---------- results ---------- */
  function optEps(g, pc, pa) {
    if (pa <= 0) return Infinity; const x = pa / pc;
    return 1 / (Math.pow((g + 1) / 2, 1 / (g - 1)) * Math.pow(x, 1 / g) * Math.sqrt((g + 1) / (g - 1) * (1 - Math.pow(x, (g - 1) / g))));
  }
  function outputs() {
    const r = R, best = r.bestOF, off = Math.abs(r.OFavg / best - 1);
    const chip = off < 0.15 ? '<span class="lv lv1">Near the best mix</span>' : r.OFavg < best ? '<span class="lv lv2">Fuel-rich</span>' : '<span class="lv lv2">Oxidizer-rich</span>';
    const gch = r.G0 > 700 ? '<span class="lv lv3">High</span>' : r.G0 > 500 ? '<span class="lv lv2">On the high side</span>' : '<span class="lv lv1">Moderate</span>';
    const T = [
      ['Total impulse', n(r.It, r.It < 100 ? 1 : 0) + ' N·s', `<span class="lv lv0">Class ${r.cls}</span>`],
      ['Average thrust', n(r.Favg, r.Favg < 100 ? 1 : 0) + ' N', 'Peak ' + n(r.Fmax, r.Fmax < 100 ? 1 : 0) + ' N'],
      ['Burn time', n(r.tb, 2) + ' s', r.end === 'web' ? 'The fuel web burnt through first' : 'Ends when the oxidizer runs out'],
      ['Average I<sub>sp</sub>', n(r.IspAvg, 0) + ' s', S.amb === 'vac' ? 'Delivered, in vacuum' : 'Delivered, at sea level'],
      ['Chamber pressure', n(r.PcAvg / 1e5, 1) + ' bar', 'Average; peak ' + n(r.PcMax / 1e5, 1) + ' bar'],
      ['O/F ratio', n(r.OF0, 2) + ' → ' + n(r.OF1, 2), `Overall ${n(r.OFavg, 2)}; best c* at ${n(best, 2)} ${chip}`],
      ['Initial oxidizer flux', n(r.G0, 0) + ' kg/m²s', gch],
      ['Fuel burnt', n(r.mfuel, r.mfuel < 1 ? 3 : 2) + ' kg', r.end === 'web' ? 'Grain used up' : 'Web left ' + n(r.webLeft * 1000, 1) + ' mm']
    ];
    $('out').innerHTML = T.map(t => `<div><span>${t[0]}</span><b>${t[1]}</b><small>${t[2]}</small></div>`).join('');
  }

  /* ---------- the motor drawing ---------- */
  const cv = $('stage'), ctx = cv.getContext('2d');
  let W = 1200, Hc = 540, mob = false, G = {};
  function layout() {
    const w = cv.parentNode.clientWidth || 900; mob = w < 640;
    W = mob ? 800 : 1200; Hc = mob ? 660 : 540; const dpr = Math.min(2, devicePixelRatio || 1);
    cv.width = W * dpr; cv.height = Hc * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  function geom() {
    const g = {}; g.cy = mob ? 158 : 196; g.tx = mob ? 14 : 26; g.tw = mob ? 118 : 168; g.th = mob ? 86 : 112;
    g.xi = g.tx + g.tw + (mob ? 36 : 54); g.Rg = mob ? 56 : 70; g.wall = mob ? 8 : 9; g.k = g.Rg / (S.Do / 2);
    g.pre = mob ? 18 : 26; g.post = mob ? 26 : 36;
    g.rt = Math.max(2.5, g.k * S.Dt / 2); g.re = Math.min(g.Rg * 1.35, g.rt * Math.sqrt(S.eps));
    g.conv = Math.min(70, Math.max(8, (g.Rg - g.rt) / Math.tan(0.70))); g.div = Math.min(mob ? 140 : 200, Math.max(6, (g.re - g.rt) / Math.tan(0.26)));
    const room = W - (mob ? 120 : 220) - (g.xi + g.pre + g.post + g.conv + g.div), want = S.L * 1000 * g.k;
    g.Lpx = Math.max(mob ? 110 : 150, Math.min(room, want)); g.scaled = Math.abs(g.Lpx - want) < 1;
    g.xg0 = g.xi + g.pre; g.xg1 = g.xg0 + g.Lpx; g.xn = g.xg1 + g.post; g.xt = g.xn + g.conv; g.xe = g.xt + g.div;
    if (mob) Object.assign(g, { sx0: 54, sx1: 470, sy0: 380, sy1: 600, ex: 640, ey: 490, er: 116 });
    else Object.assign(g, { sx0: 70, sx1: 800, sy0: 372, sy1: 500, ex: 1020, ey: 418, er: 92 });
    G = g;
  }
  function idxAt(t) { const T = R.s.t; let lo = 0, hi = T.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (T[m] <= t) lo = m; else hi = m; } const f = T[hi] > T[lo] ? (t - T[lo]) / (T[hi] - T[lo]) : 0; return [lo, hi, Math.max(0, Math.min(1, f))]; }
  function at(t) {
    const [i, j, f] = idxAt(t), s = R.s, L = k => s[k][i] + (s[k][j] - s[k][i]) * f;
    return { t, R: L('R'), F: L('F'), Pc: L('Pc'), OF: L('OF'), mox: L('mox'), mf: L('mf'), r: L('r'), G: L('G'), ox: R.moxUsed - (cum[i] + (cum[j] - cum[i]) * f), firing: playing || (t > 0 && t < R.tb) };
  }
  const fz = px => `${Math.round(px * (mob ? 2.05 : 1) * 10) / 10}px ${FONT}`;
  function metal(y0, y1) { const gr = ctx.createLinearGradient(0, y0, 0, y1); gr.addColorStop(0, '#556273'); gr.addColorStop(0.45, '#A9B6C4'); gr.addColorStop(0.6, '#8696A8'); gr.addColorStop(1, '#3A4655'); return gr; }

  function draw(clock) {
    if (!R) return; const g = G, c = ctx, st = at(tt), now = (clock || performance.now()) / 1000, P = H.PAIRS[S.pair];
    const fire = playing && st.F > 0, wax = S.pair.indexOf('paraffin') > 0, n2o = S.pair.indexOf('n2o') === 0;
    c.clearRect(0, 0, W, Hc);
    const bg = c.createLinearGradient(0, 0, 0, Hc); bg.addColorStop(0, '#081527'); bg.addColorStop(1, '#050D19'); c.fillStyle = bg; c.fillRect(0, 0, W, Hc);
    c.strokeStyle = 'rgba(125,184,240,.045)'; c.lineWidth = 1;
    for (let x = 0; x < W; x += 40) { c.beginPath(); c.moveTo(x + .5, 0); c.lineTo(x + .5, Hc); c.stroke(); }
    for (let y = 0; y < Hc; y += 40) { c.beginPath(); c.moveTo(0, y + .5); c.lineTo(W, y + .5); c.stroke(); }
    const cy = g.cy, k = g.k, Rp = Math.max(1.5, st.R * 1000 * k), Rg = g.Rg, wall = g.wall;

    /* oxidizer tank */
    const tx = g.tx, ty = cy - g.th / 2, tw = g.tw, th = g.th, rr = th / 2, left = Math.max(0, st.ox) / S.oxMass;
    c.save(); c.beginPath(); c.roundRect(tx, ty, tw, th, rr); c.fillStyle = '#0C1B2D'; c.fill(); c.clip();
    if (n2o) { const ly = ty + th * (1 - 0.92 * left); const lg = c.createLinearGradient(0, ly, 0, ty + th); lg.addColorStop(0, 'rgba(120,196,240,.85)'); lg.addColorStop(1, 'rgba(40,104,170,.9)'); c.fillStyle = lg; c.fillRect(tx, ly, tw, ty + th - ly);
      c.fillStyle = 'rgba(160,210,245,.10)'; c.fillRect(tx, ty, tw, ly - ty); if (fire) { c.fillStyle = 'rgba(220,240,255,.5)'; for (let b = 0; b < 7; b++) { const bx = tx + 14 + ((b * 53 + now * 40) % (tw - 28)), by = ly + 6 + ((b * 29 + now * 60) % Math.max(4, ty + th - ly - 10)); c.beginPath(); c.arc(bx, by, 1.6, 0, 7); c.fill(); } } }
    else { c.fillStyle = `rgba(125,227,195,${0.08 + 0.32 * left})`; c.fillRect(tx, ty, tw, th); }
    c.restore();
    c.lineWidth = 3; c.strokeStyle = metal(ty, ty + th); c.beginPath(); c.roundRect(tx, ty, tw, th, rr); c.stroke();
    c.fillStyle = '#DCE8F3'; c.font = fz(13); c.textAlign = 'center'; c.textBaseline = 'bottom';
    c.fillText(mob ? (n2o ? 'N\u2082O' : 'O\u2082') : n2o ? 'N\u2082O tank' : 'Oxygen bottle', tx + tw / 2, ty - 8);
    c.fillStyle = '#8FA6BD'; c.font = fz(12); c.textBaseline = 'top'; if (mob) c.textAlign = 'left'; c.fillText(`${n(Math.max(0, st.ox), st.ox < 1 ? 2 : 1)} kg left`, mob ? tx : tx + tw / 2, ty + th + 8);

    /* feed line, valve, injector */
    const lx0 = tx + tw, lx1 = g.xi, vx = (lx0 + lx1) / 2;
    c.strokeStyle = '#6D7D8F'; c.lineWidth = 5; c.beginPath(); c.moveTo(lx0, cy); c.lineTo(lx1, cy); c.stroke();
    if (fire) { c.strokeStyle = n2o ? 'rgba(120,196,240,.9)' : 'rgba(125,227,195,.9)'; c.lineWidth = 2; c.setLineDash([6, 8]); c.lineDashOffset = -now * 60; c.beginPath(); c.moveTo(lx0, cy); c.lineTo(lx1, cy); c.stroke(); c.setLineDash([]); }
    c.fillStyle = fire ? '#2BB58F' : '#56677A'; c.beginPath(); c.moveTo(vx - 9, cy - 8); c.lineTo(vx + 9, cy + 8); c.lineTo(vx + 9, cy - 8); c.lineTo(vx - 9, cy + 8); c.closePath(); c.fill();

    /* casing */
    const x0 = g.xi - 4, x1 = g.xn, top = cy - Rg - wall, bot = cy + Rg + wall;
    c.fillStyle = '#0A1422'; c.fillRect(x0, cy - Rg, x1 - x0, 2 * Rg);
    c.fillStyle = metal(top, top + wall); c.fillRect(x0, top, x1 - x0, wall); c.fillStyle = metal(bot - wall, bot); c.fillRect(x0, bot - wall, x1 - x0, wall);
    c.fillStyle = '#7C8B9C'; c.fillRect(g.xi - 6, cy - Rg, 6, 2 * Rg);
    /* chamber gas */
    if (fire) {
      const hot = Math.min(1, st.Pc / (R.PcMax || 1));
      const gg = c.createLinearGradient(g.xi, 0, x1, 0); gg.addColorStop(0, `rgba(255,140,60,${0.10 * hot})`); gg.addColorStop(0.5, `rgba(255,150,70,${0.32 * hot})`); gg.addColorStop(1, `rgba(255,190,110,${0.55 * hot})`);
      c.fillStyle = gg; c.fillRect(g.xi, cy - Rg, x1 - g.xi, 2 * Rg);
      c.strokeStyle = n2o ? 'rgba(150,205,245,.55)' : 'rgba(125,227,195,.55)'; c.lineWidth = 1.2;
      for (let j = -3; j <= 3; j++) { const yj = cy + j * Rg * 0.18; c.beginPath(); c.moveTo(g.xi, yj); c.lineTo(g.xi + g.pre * 0.9, yj + j * Rg * 0.06); c.stroke(); }
    }
    /* fuel grain, top and bottom halves */
    const fuelC = wax ? '#D6C99C' : '#4B423B', fuelE = wax ? '#B8AA78' : '#3A322C';
    [[-1], [1]].forEach(([sgn]) => {
      const yIn = cy + sgn * Rp, yOut = cy + sgn * Rg, ya = Math.min(yIn, yOut), yb = Math.max(yIn, yOut);
      const fg = c.createLinearGradient(0, ya, 0, yb); fg.addColorStop(0, sgn < 0 ? fuelE : fuelC); fg.addColorStop(1, sgn < 0 ? fuelC : fuelE);
      c.fillStyle = fg; c.fillRect(g.xg0, ya, g.Lpx, yb - ya);
      c.strokeStyle = 'rgba(255,255,255,.08)'; c.lineWidth = 1; c.strokeRect(g.xg0 + .5, ya + .5, g.Lpx - 1, yb - ya - 1);
    });
    const R0 = S.Dp / 2 * k;
    c.strokeStyle = 'rgba(220,232,243,.35)'; c.setLineDash([4, 5]); c.lineWidth = 1;
    [-1, 1].forEach(sg => { c.beginPath(); c.moveTo(g.xg0, cy + sg * R0); c.lineTo(g.xg1, cy + sg * R0); c.stroke(); }); c.setLineDash([]);
    /* port interior and boundary-layer flame */
    if (fire) {
      const fl = Math.min(Rp * 0.55, (mob ? 7 : 6) + 14 * Math.min(1, st.r / (R.s.r[0] || 1)));
      [-1, 1].forEach(sg => {
        const yw = cy + sg * Rp; c.beginPath(); c.moveTo(g.xg0, yw);
        for (let x = g.xg0; x <= g.xg1; x += 6) { const w = fl * (0.55 + 0.25 * Math.sin(x * 0.09 - now * 14 * sg) + 0.2 * Math.sin(x * 0.031 + now * 7)) * (0.55 + 0.45 * (x - g.xg0) / g.Lpx); c.lineTo(x, yw - sg * w); }
        c.lineTo(g.xg1, yw); c.closePath();
        const fg = c.createLinearGradient(0, yw, 0, yw - sg * fl); fg.addColorStop(0, 'rgba(255,236,170,.95)'); fg.addColorStop(0.45, 'rgba(255,150,50,.75)'); fg.addColorStop(1, 'rgba(255,90,30,0)');
        c.fillStyle = fg; c.fill();
      });
    }
    /* nozzle (graphite) and the flow path inside it */
    const rt = g.rt, re = g.re, nzT = (sg) => { c.beginPath(); c.moveTo(g.xn, cy + sg * (Rg + wall)); c.lineTo(g.xn, cy + sg * Rg); c.lineTo(g.xt, cy + sg * rt); c.lineTo(g.xe, cy + sg * re); c.lineTo(g.xe, cy + sg * (re + 6)); c.lineTo(g.xt + 6, cy + sg * (rt + 12)); c.lineTo(g.xn + 18, cy + sg * (Rg + wall)); c.closePath(); };
    if (fire) { c.beginPath(); c.moveTo(g.xn, cy - Rg); c.lineTo(g.xt, cy - rt); c.lineTo(g.xe, cy - re); c.lineTo(g.xe, cy + re); c.lineTo(g.xt, cy + rt); c.lineTo(g.xn, cy + Rg); c.closePath();
      const ng = c.createLinearGradient(g.xn, 0, g.xe, 0); ng.addColorStop(0, 'rgba(255,190,110,.55)'); ng.addColorStop(0.35, 'rgba(255,240,200,.9)'); ng.addColorStop(1, 'rgba(255,170,90,.55)'); c.fillStyle = ng; c.fill(); }
    [-1, 1].forEach(sg => { nzT(sg); const ng = c.createLinearGradient(0, cy + sg * rt, 0, cy + sg * (Rg + wall)); ng.addColorStop(0, '#2C3138'); ng.addColorStop(1, '#4A525C'); c.fillStyle = ng; c.fill(); c.strokeStyle = 'rgba(255,255,255,.12)'; c.lineWidth = 1; c.stroke(); });

    /* plume */
    if (fire) {
      const fr = Math.sqrt(Math.max(0, st.F) / (R.Fmax || 1)), vac = S.amb === 'vac', len = (mob ? 90 : 120) + (mob ? 150 : 230) * fr, pe = R.s.pe[idxAt(tt)[0]] || 1, ratio = vac ? 3 : Math.max(0.3, Math.min(3, pe / PA));
      const hw = s => re * (1 + (vac ? 2.6 : 0.45) * s) * (1 + (vac ? 0 : 0.18 * (ratio - 1) * Math.sin(Math.PI * Math.min(1, s * 3))));
      const shape = (sc) => { c.beginPath(); c.moveTo(g.xe, cy - re * sc); for (let s = 0; s <= 1.0001; s += 0.05) c.lineTo(g.xe + s * len, cy - hw(s) * sc * (1 + 0.03 * Math.sin(now * 40 + s * 9))); for (let s = 1; s >= -0.0001; s -= 0.05) c.lineTo(g.xe + s * len, cy + hw(s) * sc * (1 + 0.03 * Math.sin(now * 37 + s * 7))); c.closePath(); };
      const pg = c.createLinearGradient(g.xe, 0, g.xe + len, 0);
      if (n2o) { pg.addColorStop(0, 'rgba(255,214,170,.85)'); pg.addColorStop(0.35, 'rgba(255,130,80,.5)'); pg.addColorStop(1, 'rgba(255,90,60,0)'); }
      else { pg.addColorStop(0, 'rgba(255,246,214,.9)'); pg.addColorStop(0.35, 'rgba(255,190,90,.55)'); pg.addColorStop(1, 'rgba(255,140,50,0)'); }
      shape(1); c.fillStyle = pg; c.fill();
      const cg = c.createLinearGradient(g.xe, 0, g.xe + len * 0.6, 0); cg.addColorStop(0, 'rgba(255,255,240,.95)'); cg.addColorStop(1, 'rgba(255,255,240,0)'); shape(0.45); c.fillStyle = cg; c.fill();
      if (!vac && st.Pc / PA > 3) { const sp = re * 2.4; for (let d = 0; d < 4; d++) { const xd = g.xe + sp * (0.75 + d), al = 0.55 * (1 - d / 4) * fr; if (xd > g.xe + len * 0.85) break;
        c.fillStyle = `rgba(255,248,225,${al})`; c.beginPath(); c.ellipse(xd, cy, re * 0.42, re * 0.5 * (1 - d * 0.1), 0, 0, 7); c.fill(); } }
    }

    /* dimensions and labels */
    c.font = fz(12); c.fillStyle = '#9FB6CC'; c.strokeStyle = '#4F6D8C'; c.lineWidth = 1;
    const dy = bot + (mob ? 22 : 20);
    c.beginPath(); c.moveTo(g.xg0, bot + 4); c.lineTo(g.xg0, dy + 4); c.moveTo(g.xg1, bot + 4); c.lineTo(g.xg1, dy + 4); c.moveTo(g.xg0, dy); c.lineTo(g.xg1, dy); c.stroke();
    [[g.xg0, 1], [g.xg1, -1]].forEach(([x, s]) => { c.beginPath(); c.moveTo(x, dy); c.lineTo(x + 7 * s, dy - 3.5); c.lineTo(x + 7 * s, dy + 3.5); c.closePath(); c.fillStyle = '#4F6D8C'; c.fill(); });
    c.fillStyle = '#9FB6CC'; c.textAlign = 'center'; c.textBaseline = 'top';
    c.fillText(mob ? `${wax ? 'Paraffin' : 'HTPB'} grain ${S.L < 1 ? n(S.L * 1000, 0) + ' mm' : n(S.L, 2) + ' m'}  ·  throat ${n(S.Dt, 1)} mm` : `${wax ? 'Paraffin' : 'HTPB'} grain, ${S.L < 1 ? n(S.L * 1000, 0) + ' mm' : n(S.L, 2) + ' m'} long${g.scaled ? '' : ' (length not to scale)'}`, mob ? (g.xg0 + g.xe) / 2 : (g.xg0 + g.xg1) / 2, dy + 7);
    if (!mob) { c.textBaseline = 'bottom'; c.fillText(`Throat ${n(S.Dt, 1)} mm, ε ${n(S.eps, 1)}`, g.xt, top - 8); }
    c.textAlign = 'left'; c.fillStyle = '#DCE8F3';
    if (!mob) c.fillText(`Port ${n(st.R * 2000, 1)} mm   regression ${n(st.r * 1000, 2)} mm/s`, g.xg0, top - 8);

    /* thrust strip chart */
    stripChart(st);
    /* end view of the grain */
    endView(st, fire, now, fuelC, fuelE);
    c.textAlign = 'left'; c.textBaseline = 'alphabetic';
    hud(st);
  }
  function stripChart(st) {
    const c = ctx, g = G, s = R.s, x0 = g.sx0, x1 = g.sx1, y0 = g.sy0, y1 = g.sy1, fm = niceMax(R.Fmax), tm = R.tb;
    const X = t => x0 + t / tm * (x1 - x0), Y = f => y1 - f / fm * (y1 - y0);
    c.font = fz(11.5); c.fillStyle = '#7F95AD'; c.strokeStyle = 'rgba(125,184,240,.14)'; c.lineWidth = 1; c.textAlign = 'right'; c.textBaseline = 'middle';
    niceTicks(0, fm, mob ? 3 : 4).t.forEach(v => { const y = Y(v); c.beginPath(); c.moveTo(x0, y + .5); c.lineTo(x1, y + .5); c.stroke(); c.fillText(fmtTick(v), x0 - 8, y); });
    c.textAlign = 'center'; c.textBaseline = 'top';
    niceTicks(0, tm, mob ? 4 : 7).t.forEach(v => { if (v > tm * 1.001) return; c.fillText(fmtTick(v), X(v), y1 + 6); });
    c.textAlign = 'left'; c.textBaseline = 'bottom'; c.fillStyle = '#DCE8F3'; c.font = fz(12.5);
    c.fillText('Thrust, N', x0, y0 - 8); c.fillStyle = '#7F95AD'; c.textAlign = 'right'; c.fillText('Time, s', x1, y0 - 8);
    c.beginPath(); s.t.forEach((t, i) => { i ? c.lineTo(X(t), Y(s.F[i])) : c.moveTo(X(t), Y(s.F[i])); }); c.strokeStyle = 'rgba(125,184,240,.28)'; c.lineWidth = 1.5; c.stroke();
    const [i] = idxAt(tt); if (tt > 0) {
      c.beginPath(); c.moveTo(X(0), Y(0)); for (let k = 0; k <= i; k++) c.lineTo(X(s.t[k]), Y(s.F[k])); c.lineTo(X(tt), Y(st.F)); c.lineTo(X(tt), Y(0)); c.closePath();
      const fg = c.createLinearGradient(0, y0, 0, y1); fg.addColorStop(0, 'rgba(255,170,80,.45)'); fg.addColorStop(1, 'rgba(255,170,80,.02)'); c.fillStyle = fg; c.fill();
      c.beginPath(); for (let k = 0; k <= i; k++) k ? c.lineTo(X(s.t[k]), Y(s.F[k])) : c.moveTo(X(s.t[k]), Y(s.F[k])); c.lineTo(X(tt), Y(st.F)); c.strokeStyle = '#FFB866'; c.lineWidth = 2.2; c.stroke();
      c.fillStyle = '#FFE2B8'; c.beginPath(); c.arc(X(tt), Y(st.F), 4, 0, 7); c.fill();
    }
  }
  function endView(st, fire, now, fuelC, fuelE) {
    const c = ctx, g = G, ex = g.ex, ey = g.ey, er = g.er, k = er / (S.Do / 2), rp = Math.max(1.5, st.R * 1000 * k);
    c.fillStyle = metal(ey - er - 8, ey + er + 8); c.beginPath(); c.arc(ex, ey, er + 8, 0, 7); c.fill();
    const fg = c.createRadialGradient(ex, ey, rp, ex, ey, er); fg.addColorStop(0, fuelE); fg.addColorStop(1, fuelC); c.fillStyle = fg; c.beginPath(); c.arc(ex, ey, er, 0, 7); c.fill();
    c.beginPath(); c.arc(ex, ey, rp, 0, 7);
    if (fire) { const pg = c.createRadialGradient(ex, ey, 0, ex, ey, rp); pg.addColorStop(0, 'rgba(255,245,215,.95)'); pg.addColorStop(0.7, 'rgba(255,160,70,.8)'); pg.addColorStop(1, 'rgba(255,110,40,.9)'); c.fillStyle = pg; }
    else c.fillStyle = '#0A1422';
    c.fill();
    c.strokeStyle = fire ? `rgba(255,230,170,${0.7 + 0.3 * Math.sin(now * 20)})` : 'rgba(220,232,243,.6)'; c.lineWidth = 1.6; c.stroke();
    /* where the burning surface was: one ring per eighth of the burn */
    const s = R.s, rings = 8; c.lineWidth = 1; c.setLineDash([3, 4]);
    for (let q = 0; q < rings; q++) { const tq = R.tb * q / rings; if (tq > tt + 1e-9) break; const rq = at(tq).R * 1000 * k; if (rq > rp - 1) continue; c.strokeStyle = q === 0 ? 'rgba(220,232,243,.55)' : 'rgba(255,200,140,.35)'; c.beginPath(); c.arc(ex, ey, rq, 0, 7); c.stroke(); }
    c.setLineDash([]);
    c.font = fz(12.5); c.fillStyle = '#DCE8F3'; c.textAlign = 'center'; c.textBaseline = 'bottom';
    c.fillText('Grain end view', ex, ey - er - 16);
    c.font = fz(11.5); c.fillStyle = '#8FA6BD'; c.textBaseline = 'top';
    c.fillText(mob ? `Port ${n(st.R * 2000, 1)} mm` : `Port ${n(st.R * 2000, 1)} mm  ·  web ${n(Math.max(0, S.Do / 2 - st.R * 1000), 1)} mm`, ex, ey + er + 16);
  }
  function hud(st) {
    if (!started) { $('hud').innerHTML = `<span class="k">Ready</span><span>${H.PAIRS[S.pair].name}</span><span>Press Fire</span>`; return; }
    $('hud').innerHTML = `<span class="k">t ${n(st.t, 2)} s</span><span>Thrust ${n(st.F, st.F < 100 ? 1 : 0)} N</span><span>P<sub>c</sub> ${n(st.Pc / 1e5, 1)} bar</span><span>O/F ${n(st.OF, 2)}</span><span>G<sub>ox</sub> ${n(st.G, 0)} kg/m²s</span>`;
  }

  /* ---------- playback ---------- */
  function play() {
    stop(); started = true; playing = true; $('go').textContent = 'Firing'; const dur = Math.min(8, Math.max(3.5, R.tb)) * 1000, t0 = performance.now();
    const step = now => { const f = (now - t0) / dur; tt = Math.min(R.tb, f * R.tb); draw(now); $('ts').value = Math.round(tt / R.tb * 1000);
      if (f < 1) raf = requestAnimationFrame(step); else { playing = false; $('go').textContent = 'Fire again'; draw(now); } };
    raf = requestAnimationFrame(step);
  }
  function stop() { cancelAnimationFrame(raf); if (playing) { playing = false; $('go').textContent = 'Fire again'; } }
  $('go').addEventListener('click', () => { if (RM) { started = true; tt = R.tb; $('ts').value = 1000; draw(); } else play(); });
  $('ts').addEventListener('input', e => { stop(); started = true; tt = R.tb * e.target.value / 1000; playing = tt > 0 && tt < R.tb; draw(); playing = false; });

  /* ---------- charts ---------- */
  function niceTicks(lo, hi, m) { const span = (hi - lo) || 1, st0 = span / m, mag = Math.pow(10, Math.floor(Math.log10(st0))), r = st0 / mag, st = (r < 1.5 ? 1 : r < 3 ? 2 : r < 7 ? 5 : 10) * mag, t = []; for (let v = Math.ceil(lo / st - 1e-9) * st; v <= hi + st * 1e-6; v += st) t.push(+v.toFixed(10)); return { t, st }; }
  function niceMax(v) { const o = niceTicks(0, (v || 1) * 1.05, 5); const last = o.t[o.t.length - 1]; return last < v * 1.02 ? last + o.st : last; }
  function fmtTick(v) { return Math.abs(v) >= 1000 ? n(v, 0) : String(+v.toFixed(4)); }
  function chart(cv, o) {
    const dpr = Math.min(2, devicePixelRatio || 1), W = 640, Hh = 400; cv.width = W * dpr; cv.height = Hh * dpr;
    const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const L = 64, Rr = o.y2 ? 64 : 20, T = 40, B = 52, pw = W - L - Rr, ph = Hh - T - B;
    const X = v => L + (v - o.x[0]) / (o.x[1] - o.x[0]) * pw, Y = v => T + ph - (v - o.y[0]) / (o.y[1] - o.y[0]) * ph, Y2 = o.y2 ? v => T + ph - (v - o.y2[0]) / (o.y2[1] - o.y2[0]) * ph : Y;
    c.font = `13px ${FONT}`; c.lineWidth = 1; c.strokeStyle = 'rgba(24,52,77,.09)'; c.fillStyle = '#4E6277'; c.textAlign = 'right'; c.textBaseline = 'middle';
    niceTicks(o.y[0], o.y[1], 5).t.forEach(v => { const y = Y(v); c.beginPath(); c.moveTo(L, y + .5); c.lineTo(L + pw, y + .5); c.stroke(); c.fillText(fmtTick(v), L - 8, y); });
    if (o.y2) { c.textAlign = 'left'; niceTicks(o.y2[0], o.y2[1], 5).t.forEach(v => c.fillText(fmtTick(v), L + pw + 8, Y2(v))); }
    c.textAlign = 'center'; c.textBaseline = 'top';
    niceTicks(o.x[0], o.x[1], 6).t.forEach(v => { const x = X(v); c.beginPath(); c.moveTo(x + .5, T); c.lineTo(x + .5, T + ph); c.stroke(); c.fillText(fmtTick(v), x, T + ph + 8); });
    c.fillText(o.xl, L + pw / 2, T + ph + 30);
    c.save(); c.translate(17, T + ph / 2); c.rotate(-Math.PI / 2); c.textBaseline = 'middle'; c.fillStyle = o.yc || '#4E6277'; c.fillText(o.yl, 0, 0); c.restore();
    if (o.y2) { c.save(); c.translate(W - 15, T + ph / 2); c.rotate(Math.PI / 2); c.textBaseline = 'middle'; c.fillStyle = o.y2c || '#4E6277'; c.fillText(o.y2l, 0, 0); c.restore(); }
    c.save(); c.beginPath(); c.rect(L, T, pw, ph); c.clip();
    (o.bands || []).forEach(b => { c.fillStyle = b.c; c.fillRect(X(b.x0), T, X(b.x1) - X(b.x0), ph); });
    o.series.forEach(s => { const yf = s.axis2 ? Y2 : Y, path = () => { c.beginPath(); s.x.forEach((xv, i) => { const px = X(xv), py = yf(s.y[i]); i ? c.lineTo(px, py) : c.moveTo(px, py); }); };
      if (s.fill) { path(); const base = yf(s.axis2 ? o.y2[0] : o.y[0]); c.lineTo(X(s.x[s.x.length - 1]), base); c.lineTo(X(s.x[0]), base); c.closePath(); c.fillStyle = s.fill; c.fill(); }
      path(); c.strokeStyle = s.c; c.lineWidth = s.w || 2; c.setLineDash(s.dash || []); c.stroke(); c.setLineDash([]); });
    c.restore();
    (o.marks || []).forEach(m => { const yf = m.axis2 ? Y2 : Y, px = X(m.x), py = yf(m.y); c.fillStyle = m.c; c.beginPath(); c.arc(px, py, m.r || 5, 0, 7); c.fill(); if (m.ring) { c.strokeStyle = m.c; c.lineWidth = 1.5; c.beginPath(); c.arc(px, py, (m.r || 5) + 4, 0, 7); c.stroke(); }
      if (m.label) { c.font = `12.5px ${FONT}`; c.fillStyle = '#0F2236'; c.textAlign = m.al || 'left'; c.textBaseline = 'bottom'; c.fillText(m.label, px + (m.al === 'right' ? -9 : m.al === 'center' ? 0 : 9), py - 7); } });
    let lx = L; c.font = `13px ${FONT}`; c.textAlign = 'left'; c.textBaseline = 'middle';
    o.series.filter(s => s.label).forEach(s => { c.strokeStyle = s.c; c.lineWidth = 2.5; c.setLineDash(s.dash || []); c.beginPath(); c.moveTo(lx, 18); c.lineTo(lx + 18, 18); c.stroke(); c.setLineDash([]); c.fillStyle = '#0F2236'; c.fillText(s.label, lx + 24, 18); lx += 34 + c.measureText(s.label).width; });
    return { X, Y, Y2 };
  }
  function charts() {
    const s = R.s, tb = R.tb;
    chart($('thr'), { x: [0, tb], y: [0, niceMax(R.Fmax)], y2: [0, niceMax(R.PcMax / 1e5)], xl: 'Time, s', yl: 'Thrust, N', y2l: 'Chamber pressure, bar', yc: '#1F6FB8', y2c: '#C2620E',
      series: [{ x: s.t, y: s.F, c: '#1F6FB8', fill: 'rgba(31,111,184,.10)', label: 'Thrust' }, { x: s.t, y: s.Pc.map(p => p / 1e5), c: '#C2620E', axis2: 1, dash: [7, 5], label: 'Chamber pressure' }] });
    /* c* against O/F with the path the motor takes */
    const pc = R.PcAvg / 1e5, OF = H.CEA.OF, cs = OF.map(o => H.table(S.pair, 'cstar', o, pc) * S.eta), csI = OF.map(o => H.table(S.pair, 'cstar', o, pc));
    const xmax = Math.min(12, Math.max(R.bestOF * 2.2, R.OF0 * 1.25, R.OF1 * 1.25)), ymin = Math.floor(Math.min.apply(null, cs.filter((v, i) => OF[i] <= xmax)) / 200) * 200;
    const path = [], pcs = []; s.OF.forEach((v, i) => { if (s.F[i] > 0) { path.push(v); pcs.push(s.cs[i]); } });
    chart($('cst'), { x: [0, xmax], y: [ymin, Math.ceil(Math.max.apply(null, csI) / 100) * 100 + 100], xl: 'Oxidizer-to-fuel ratio, O/F', yl: 'c*, m/s',
      bands: [{ x0: Math.min(R.OF0, R.OF1), x1: Math.max(R.OF0, R.OF1), c: 'rgba(194,98,14,.10)' }],
      series: [{ x: OF, y: csI, c: '#8796A8', w: 1.5, dash: [5, 5], label: 'CEA, ideal' }, { x: OF, y: cs, c: '#1F6FB8', label: `With ${n(S.eta * 100, 1)}% efficiency` }, { x: path, y: pcs, c: '#C2620E', w: 5, label: 'Your burn' }],
      marks: [{ x: R.bestOF, y: H.table(S.pair, 'cstar', R.bestOF, pc), c: '#1E8E5A', r: 4, label: 'Best O/F', al: 'center' }, { x: R.OF0, y: s.cs[0], c: '#C2620E', r: 5, label: 'Start', al: R.OF0 > R.OF1 ? 'left' : 'right' }, { x: R.OF1, y: s.cs[s.cs.length - 1], c: '#C2620E', r: 5, ring: 1, label: 'End', al: R.OF0 > R.OF1 ? 'right' : 'left' }] });
    chart($('port'), { x: [0, tb], y: [0, niceMax(S.Do)], y2: [0, niceMax(Math.max.apply(null, s.r) * 1000)], xl: 'Time, s', yl: 'Diameter, mm', y2l: 'Regression rate, mm/s', yc: '#1F6FB8', y2c: '#1E8E5A',
      series: [{ x: [0, tb], y: [S.Do, S.Do], c: '#8796A8', w: 1.5, dash: [5, 5], label: 'Grain outer' }, { x: s.t, y: s.R.map(r => r * 2000), c: '#1F6FB8', label: 'Port' }, { x: s.t.slice(0, -1), y: s.r.slice(0, -1).map(r => r * 1000), c: '#1E8E5A', axis2: 1, label: 'Regression rate' }] });
  }

  /* ---------- checks ---------- */
  let CK = null;
  function checks() {
    const r = R, s = r.s, p = params(), last = s.t.length - 1;
    const out = [];
    if (S.flow === 'const') { let e = 0; s.t.forEach((t, i) => { e = Math.max(e, Math.abs(s.R[i] - H.exactR(p, t))); }); out.push(['Port radius against the closed-form solution', (e * 1e6).toExponential(1) + ' µm largest error', e < 1e-6]); }
    else out.push(['Port radius against the closed-form solution', 'Only exists for constant flow', null]);
    let mi = 0; for (let i = 1; i < s.t.length; i++) mi += (s.mf[i] + s.mf[i - 1]) / 2 * (s.t[i] - s.t[i - 1]);
    const mErr = Math.abs(mi / r.mfuel - 1); out.push(['Fuel burnt: flow integrated over time against grain volume × density', n(mi, 4) + ' kg vs ' + n(r.mfuel, 4) + ' kg', mErr < 0.002]);
    const i5 = Math.floor(last / 3), cid = s.Pc[i5] * r.At / (s.mox[i5] + s.mf[i5]); out.push(['Chamber balance P<sub>c</sub>A<sub>t</sub>/ṁ = η c*', n(cid, 1) + ' = ' + n(s.cs[i5], 1) + ' m/s', Math.abs(cid / s.cs[i5] - 1) < 1e-3]);
    const nz = H.nozzle(1.2, 10, 1e6, 0, 1); out.push(['Ideal C<sub>F</sub> in vacuum, γ = 1.2, ε = 10 (textbook 1.742)', n(nz.Cf, 4), Math.abs(nz.Cf - 1.742) < 0.002]);
    const gpt = H.table('n2o-htpb', 'cstar', 5.75, 20); out.push(['CEA table read-back, N₂O/HTPB, O/F 5.75, 20 bar (CEA 1613.4 m/s)', n(gpt, 1) + ' m/s', Math.abs(gpt - 1613.4) < 0.05]);
    const dz = [];
    const gam = H.table(S.pair, 'gamma', r.OFavg, r.PcAvg / 1e5), eo = optEps(gam, r.PcAvg, PA);
    dz.push(['Initial oxidizer flux', n(r.G0, 0) + ' kg/m²s', r.G0 <= 500 ? 'ok' : r.G0 <= 700 ? 'warn' : 'bad', r.G0 <= 500 ? 'Comfortable.' : 'Many designs start below about 500 to 700 kg/m²s; a higher flux can make combustion rough. Open the port.']);
    const off = r.OFavg / r.bestOF - 1;
    dz.push(['Overall O/F against the best for c*', n(r.OFavg, 2) + ' vs ' + n(r.bestOF, 2), Math.abs(off) < 0.15 ? 'ok' : 'warn', Math.abs(off) < 0.15 ? 'Close to the peak of the c* curve.' : (off < 0 ? 'Fuel-rich: shorten the grain or raise the flow.' : 'Oxidizer-rich: lengthen the grain.') + ' The button above sizes the length for you.']);
    const inT = r.PcMax / 1e5 <= 70 && Math.min.apply(null, s.Pc.filter(v => v > 0)) / 1e5 >= 5;
    dz.push(['Chamber pressure inside the CEA table (5 to 70 bar)', n(Math.min.apply(null, s.Pc.filter(v => v > 0)) / 1e5, 1) + ' to ' + n(r.PcMax / 1e5, 1) + ' bar', inT ? 'ok' : 'warn', inT ? 'Values are interpolated in the table.' : 'Outside the table c* and γ are held at the nearest edge.']);
    if (S.amb === 'sea') dz.push(['Nozzle exit pressure', n(Math.min.apply(null, s.pe.filter(v => v > 0)) / 1e5, 2) + ' bar lowest', r.sep ? 'bad' : 'ok', r.sep ? 'Below 0.4 of ambient (Summerfield criterion): the flow will separate. Use a smaller expansion ratio.' : `Best expansion ratio at sea level for the average pressure: ${n(eo, 1)}.`]);
    else dz.push(['Nozzle in vacuum', 'ε ' + n(S.eps, 1), 'ok', 'In vacuum a larger expansion ratio always adds thrust; length and mass set the limit.']);
    const sliver = r.end === 'ox' ? Math.PI * ((S.Do / 2000) ** 2 - (r.s.R[last]) ** 2) * S.L * r.rho : 0;
    dz.push(['Fuel left at the end', r.end === 'web' ? 'None' : n(sliver, sliver < 1 ? 3 : 2) + ' kg', r.end === 'web' ? 'warn' : (sliver / (sliver + r.mfuel) < 0.5 ? 'ok' : 'warn'), r.end === 'web' ? 'The web burnt through while oxidizer was still flowing; the casing would see hot gas.' : 'Unburnt fuel protects the casing; too much is dead weight.']);
    CK = { solver: out, design: dz };
    $('chk').innerHTML = '<tr><th>Solver check</th><th>Result</th><th></th></tr>' + out.map(o => `<tr><td>${o[0]}</td><td>${o[1]}</td><td>${o[2] == null ? '–' : o[2] ? '<span class="ok">Pass</span>' : '<span class="bad">Check</span>'}</td></tr>`).join('');
    $('dsn').innerHTML = dz.map(d => `<li class="${d[2]}"><b>${d[0]}: ${d[1]}</b><span>${d[3]}</span></li>`).join('');
  }

  /* ---------- design helpers ---------- */
  $('sizeL').addEventListener('click', () => {
    for (let k = 0; k < 6; k++) { const r = run(); S.L = Math.min(2.5, Math.max(0.08, S.L * r.OFavg / r.bestOF)); }
    S.preset = ''; toControls(); solve(true); flash('Grain length set to ' + (S.L < 1 ? n(S.L * 1000, 0) + ' mm' : n(S.L, 2) + ' m') + ' for the best overall O/F.');
  });
  $('sizeT').addEventListener('click', () => {
    const tgt = 20e5; for (let k = 0; k < 8; k++) { const r = run(); S.Dt = Math.min(120, Math.max(3, S.Dt * Math.sqrt(r.PcAvg / tgt))); }
    const r = run(), gm = H.table(S.pair, 'gamma', r.OFavg, r.PcAvg / 1e5); if (S.amb === 'sea') S.eps = Math.min(40, Math.max(1.5, optEps(gm, r.PcAvg, PA)));
    S.preset = ''; toControls(); solve(true); flash('Throat set to ' + n(S.Dt, 1) + ' mm for 20 bar average' + (S.amb === 'sea' ? ', expansion ratio ' + n(S.eps, 1) + ' for sea level.' : '.'));
  });
  function flash(t) { const m = $('flash'); m.textContent = t; m.classList.add('on'); clearTimeout(m._t); m._t = setTimeout(() => m.classList.remove('on'), 4200); }
  $('reset').addEventListener('click', () => { setPreset(S.preset || 'lab'); toControls(); solve(true); });
  $('copy').addEventListener('click', () => { const u = link(); (navigator.clipboard ? navigator.clipboard.writeText(u) : Promise.reject()).then(() => flash('Link copied.'), () => { prompt('Copy this link', u); }); });
  document.querySelectorAll('[data-try]').forEach(b => b.addEventListener('click', () => {
    const v = b.dataset.try;
    if (v === 'shift') { setPreset('student'); S.flow = 'const'; S.preset = ''; }
    if (v === 'n05') { setPreset('student'); S.flow = 'const'; S.n = 0.5; S.a = 0.0255 * Math.pow(300, 0.679 - 0.5); S.preset = ''; }
    if (v === 'wax') { setPreset('lab'); S.pair = 'gox-paraffin'; const P = H.PAIRS[S.pair]; S.a = P.a; S.n = P.n; S.preset = ''; }
    if (v === 'vac') { setPreset('student'); S.amb = 'vac'; S.eps = 25; S.preset = ''; }
    toControls(); solve(true); started = true; if (RM) { tt = R.tb; draw(); } else play();
    $('stageWrap').scrollIntoView({ behavior: RM ? 'auto' : 'smooth', block: 'center' });
  }));

  /* ---------- lab record ---------- */
  window.LabRecordData = function () {
    if (!R) return null; const r = R, s = r.s, P = H.PAIRS[S.pair], last = s.t.length - 1;
    const fig = (c, cap) => ({ src: c.toDataURL('image/png'), fmt: 'PNG', w: c.width, h: c.height, caption: cap, maxW: 150 });
    const rows = []; for (let q = 0; q <= 10; q++) { const st = at(Math.min(r.tb * q / 10, r.tb * 0.9999)); rows.push([n(st.t, 2), n(st.mox, 3), n(st.G, 1), n(st.r * 1000, 3), n(st.R * 2000, 2), n(st.mf, 4), n(st.OF, 2), n(st.Pc / 1e5, 2), n(st.F, 1)]); }
    const T = `${P.name} hybrid motor`, cls = r.cls, lt = S.L < 1 ? n(S.L * 1000, 0) + ' mm' : n(S.L, 2) + ' m';
    const i0 = 0, G0 = s.G[0], r0 = s.r[0], mf0 = s.mf[0];
    return { page: 'hybrid-rocket-lab.html', file: `Lab record - ${T}`, short: T,
      title: `Internal ballistics of a ${P.name} hybrid rocket motor`,
      aim: `To predict the regression rate, port growth, O/F shift, chamber pressure and thrust of a single-port ${P.name} hybrid rocket motor, and to compare the operating mixture with the best mixture from NASA CEA.`,
      apparatus: ['Vyadh hybrid rocket lab: quasi-steady internal ballistics with fourth-order Runge–Kutta port growth and NASA CEA equilibrium tables',
        `Propellants: ${P.ox} and ${P.fuel} (density ${r.rho} kg/m³)`,
        `Grain: length ${lt}, outer diameter ${n(S.Do, 1)} mm, initial port ${n(S.Dp, 1)} mm`,
        `Nozzle: throat ${n(S.Dt, 2)} mm, expansion ratio ${n(S.eps, 2)}, 15° conical divergence; c* efficiency ${n(S.eta * 100, 1)}%; ${S.amb === 'vac' ? 'vacuum' : 'sea-level ambient pressure'}`,
        `Oxidizer: ${n(S.mox, 3)} kg/s ${S.flow === 'const' ? 'constant' : 'initial, blowdown'} flow, ${n(S.oxMass, 2)} kg load`,
        `Regression law: r = a G_{ox}^{n}, a = ${n(S.a, 4)}, n = ${n(S.n, 3)} (r in mm/s, G in kg/m²s)`],
      theory: ['In a hybrid motor the fuel is a solid grain and the oxidizer flows through a port in it. The fuel surface regresses at a rate set mainly by the oxidizer mass flux:',
        { f: 'ṙ = a G_{ox}^{n},   G_{ox} = ṁ_{ox}/(πR^{2})' },
        'The fuel flow is the regression rate times the burning area, so the mixture ratio changes as the port opens:',
        { f: 'ṁ_{f} = ρ_{f} 2πR L ṙ,   O/F = ṁ_{ox}/ṁ_{f} ∝ R^{2n−1}' },
        'For constant oxidizer flow the port radius has a closed form:',
        { f: 'R(t) = [R_{0}^{2n+1} + (2n+1) a (ṁ_{ox}/π)^{n} t]^{1/(2n+1)}' },
        'The chamber pressure follows from the characteristic velocity c*, which NASA CEA gives as a function of O/F and pressure, and the thrust from the thrust coefficient:',
        { f: 'P_{c} = (ṁ_{ox} + ṁ_{f}) η c*/A_{t},   F = C_{F} P_{c} A_{t},   I_{sp} = F/(ṁ g_{0})' },
        { f: 'C_{F} = λ √[2γ²/(γ−1) (2/(γ+1))^{(γ+1)/(γ−1)} (1 − (p_{e}/P_{c})^{(γ−1)/γ})] + (p_{e} − p_{a}) ε/P_{c}' }],
      procedure: ['Open the hybrid rocket lab at vyadhaerospace.online/hybrid-rocket-lab.html.', `Select ${P.name} and enter the grain, nozzle and oxidizer values listed above.`, 'Fire the motor and record the burn time, total impulse, average thrust and specific impulse.', 'Record the port diameter, regression rate, fuel flow, O/F, chamber pressure and thrust at eleven equal time steps.', 'Compare the operating O/F with the best O/F on the c* curve.'],
      observations: [{ caption: 'Burn history', head: ['t (s)', 'ṁ_{ox} (kg/s)', 'G_{ox} (kg/m²s)', 'ṙ (mm/s)', 'Port (mm)', 'ṁ_{f} (kg/s)', 'O/F', 'P_{c} (bar)', 'F (N)'], widths: [0.7, 0.9, 0.9, 0.8, 0.8, 0.9, 0.6, 0.8, 0.8], rows: rows },
        { caption: 'Solver checks', head: ['Check', 'Result'], widths: [2.4, 1.4], left: [0, 1], rows: CK.solver.map(c => [c[0].replace(/<[^>]+>/g, ''), c[1]]) }],
      figures: [fig($('thr'), 'Thrust and chamber pressure against time'), fig($('cst'), 'Operating path on the c* against O/F curve')],
      calc: [`Initial oxidizer flux: G = ṁ_{ox}/(πR_{0}²) = ${n(s.mox[i0], 3)}/(π × ${n(S.Dp / 2000, 4)}²) = ${n(G0, 1)} kg/m²s.`,
        `Initial regression rate: ṙ = ${n(S.a, 4)} × ${n(G0, 1)}^{${n(S.n, 3)}} = ${n(r0 * 1000, 3)} mm/s.`,
        `Initial fuel flow: ṁ_{f} = ${r.rho} × 2π × ${n(S.Dp / 2000, 4)} × ${n(S.L, 3)} × ${n(r0, 6)} = ${n(mf0, 4)} kg/s, so O/F = ${n(s.OF[0], 2)}.`,
        `Initial chamber pressure: P_{c} = ${n(s.mox[0] + mf0, 4)} × ${n(s.cs[0], 1)}/${n(r.At * 1e6, 2)} mm² = ${n(s.Pc[0] / 1e5, 2)} bar.`,
        `Total impulse I = ∫F dt = ${n(r.It, 1)} N·s; average thrust ${n(r.Favg, 1)} N; average I_{sp} = I/(m_{p} g_{0}) = ${n(r.It, 1)}/(${n(r.moxUsed + r.mfuel, 3)} × 9.807) = ${n(r.IspAvg, 1)} s.`],
      result: [`Burn time ${n(r.tb, 2)} s, total impulse ${n(r.It, 1)} N·s (class ${cls}), average thrust ${n(r.Favg, 1)} N, average specific impulse ${n(r.IspAvg, 1)} s.`,
        `O/F shifted from ${n(r.OF0, 2)} to ${n(r.OF1, 2)} (overall ${n(r.OFavg, 2)}); the best O/F for c* is ${n(r.bestOF, 2)}.`,
        `Average chamber pressure ${n(r.PcAvg / 1e5, 2)} bar; fuel burnt ${n(r.mfuel, 3)} kg.`],
      conclusion: [`With n = ${n(S.n, 3)} the O/F ${S.n > 0.5 ? 'rises' : S.n < 0.5 ? 'falls' : 'stays constant'} as the port opens, as the relation O/F ∝ R^{2n−1} predicts. The motor runs ${Math.abs(r.OFavg / r.bestOF - 1) < 0.15 ? 'close to' : r.OFavg < r.bestOF ? 'fuel-rich of' : 'oxidizer-rich of'} the best mixture.`],
      errors: ['The regression law is space-averaged: the real rate varies along the grain and with pressure.', 'The model is quasi-steady: ignition, chamber filling and tail-off are not modelled.', 'The blowdown feed is a linear fall in flow, not a two-phase tank model.', 'c* and γ come from CEA equilibrium at 298 K propellants; liquid N₂O injection and incomplete mixing lower the real c*.'],
      viva: [['Why does O/F shift in a hybrid?', 'Fuel flow depends on port radius as R^{1−2n}; the oxidizer flow does not, so O/F changes as the port opens unless n = 0.5.'],
        ['Why does paraffin regress faster than HTPB?', 'It forms a thin liquid layer that becomes unstable and throws droplets into the gas stream, so fuel leaves the surface faster than evaporation alone.'],
        ['What is c*?', 'The characteristic velocity, P_{c}A_{t}/ṁ: a measure of combustion performance that does not depend on the nozzle.'],
        ['Why are hybrids considered safe?', 'The fuel and oxidizer are stored apart in different phases, so the motor cannot detonate as a whole, and closing the valve stops the burn.'],
        ['What limits the initial oxidizer flux?', 'Too high a flux can blow the flame off the surface or cause rough combustion, so the initial port is sized to keep it moderate.']] };
  };

  window.HybridView = { S: () => S, R: () => R, at: x => at(x), t: () => tt, playing: () => playing, started: () => started };
  /* ---------- start ---------- */
  buildSliders($('sliders'), SL); buildSliders($('adv'), ADV);
  if (!fromURL()) setPreset('lab');
  layout(); toControls(); solve(false);
  let rz = 0; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { layout(); geom(); draw(); }, 120); });
  const io = 'IntersectionObserver' in window ? new IntersectionObserver(es => { if (es[0].isIntersecting) { io.disconnect(); if (!RM) setTimeout(play, 350); else { started = true; tt = R.tb; draw(); } } }, { threshold: 0.35 }) : null;
  if (io) io.observe(cv); else { started = true; tt = R.tb; draw(); }
  window.vyHybridReady = true;
})();
