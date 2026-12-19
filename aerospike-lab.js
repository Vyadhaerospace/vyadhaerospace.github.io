/* Vyadh Aerospike Nozzle Lab: controls, the live flow cross-section, charts and the lab record.
   The physics is in aerospike-core.js (window.VSpike); the 3D view is aerospike3d.js (reads window.SpikeView). */
(function () {
  'use strict';
  const V = window.VSpike, $ = id => document.getElementById(id), D2R = Math.PI / 180;
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const FONT = 'Archivo, system-ui, -apple-system, "Segoe UI", sans-serif';
  const n = (v, d) => (v == null || !isFinite(v)) ? '–' : Number(v).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  /* ---------- state (shareable through the URL) ---------- */
  const S = { prop: 'lh2', pc: 7, hd: 12, kind: 'cluster', N: 16, cover: 0.85, ei: 4, tr: 0.25, bleed: 0, De: 2.4, alt: 0, view: '2d', play: true };
  const PRE = {
    x33: { name: 'Linear plug, 20 thruster cells (like the X-33 engine)', prop: 'lh2', pc: 15.5, hd: 18, kind: 'linear', N: 20, cover: 0.9, ei: 5, tr: 0.25, bleed: 1.5, De: 2.0 },
    ring: { name: 'Annular plug with a ring throat, full length', prop: 'ch4', pc: 10, hd: 10, kind: 'annular', N: 16, cover: 1, ei: 1.6, tr: 1, bleed: 0, De: 2.0 },
    clus: { name: 'Clustered modules round a truncated plug', prop: 'lh2', pc: 7, hd: 12, kind: 'cluster', N: 16, cover: 0.85, ei: 4, tr: 0.25, bleed: 0, De: 2.4 }
  };
  try {
    const q = new URLSearchParams(location.search), num = (k, a, b) => { const v = parseFloat(q.get(k)); if (isFinite(v)) S[k] = clamp(v, a, b); };
    if (V.PROPS[q.get('prop')]) S.prop = q.get('prop'); if (['annular', 'cluster', 'linear'].includes(q.get('kind'))) S.kind = q.get('kind');
    num('pc', 2, 25); num('hd', 0, 30); num('N', 4, 36); num('cover', 0.5, 1); num('ei', 1, 12); num('tr', 0.05, 1); num('bleed', 0, 3); num('De', 0.3, 6); num('alt', 0, 100);
    S.N = Math.round(S.N);
  } catch (e) { }

  let D = null, DF = null, R = null, B = null, geo = null;
  const pc = () => S.pc * 1e6, cstar = () => V.PROPS[S.prop].cstar, G0 = V.g0;
  function epsFor() { const P = V.PROPS[S.prop], G = V.mk(P.g), pr = V.patm(S.hd * 1000) / pc(); return Math.min(150, G.AR(G.Mp(pr))); }
  function sizes() {
    const eps = D.eps, lin = D.lin;
    /* annular: lip radius re = De/2. Linear: two ramps, each with an exit height De/2, plug width 2·De */
    const re = S.De / 2, W = 2 * S.De, Ae = lin ? 2 * re * W : Math.PI * re * re, At = Ae / eps, mdot = pc() * At / cstar();
    /* plug surface to cool, and the length of an 80 % bell with the same exit area */
    let wet = 0; const pl = D.plug;
    for (let i = 1; i < pl.length; i++) { const a = pl[i - 1], b = pl[i], ds = Math.hypot(b.x - a.x, b.r - a.r) * re; wet += lin ? 2 * W * ds : Math.PI * (a.r + b.r) * re * ds; }
    const rb = Math.sqrt(Ae / Math.PI), rt = rb / Math.sqrt(eps), Lbell = 0.8 * (rb - rt) / Math.tan(15 * D2R);
    return { re, W, Ae, At, mdot, wet, Lbell, Lplug: (D.xc - Math.min(0, D.C.xs)) * re, Lfull: D.C.L * re };
  }
  function calc() {
    const eps = epsFor(), o = { prop: S.prop, eps, kind: S.kind, tr: S.tr, bleed: S.bleed / 100, cover: S.cover, ei: Math.min(S.ei, eps * 0.8) };
    D = V.design(o); DF = V.design(Object.assign({}, o, { tr: 1, bleed: 0 }));
    const pa = V.patm(S.alt * 1000) / pc(); R = D.at(pa); B = D.bell(pa); geo = sizes();
    const f = setup(), jet = []; for (let k = 0; k <= 90; k++) { const x = f.xmax * Math.pow(k / 90, 1.3); jet.push([x, f.rb(x)]); }
    window.SpikeView = { S, D, R, geo, pa, jet, wake: { closed: f.closed, has: f.hasB, xw: f.xw }, thr: thrGeom(1), over: f.over, ver: (window.SpikeView ? window.SpikeView.ver : 0) + 1 };
    window.dispatchEvent(new Event('spike:change'));
  }

  /* ---------- controls ---------- */
  const SL = [
    { k: 'pc', label: 'Chamber pressure', min: 2, max: 25, step: 0.5, f: v => n(v, 1) + ' MPa' },
    { k: 'hd', label: 'Design altitude', min: 0, max: 30, step: 0.5, f: v => n(v, 1) + ' km', help: () => `Exit pressure matches the air here: area ratio ${n(D.eps, 1)}, exit Mach ${n(D.C.Me, 2)}${D.eps >= 149.9 ? ' (capped at 150)' : ''}` },
    { k: 'ei', label: 'Expansion inside the thrusters', min: 1, max: 12, step: 0.1, f: v => v < 1.05 ? 'none (sonic throat)' : n(v, 1) + ' : 1', help: () => `Thrusters lean ${n(D.C.thi / D2R, 0)}° toward the axis. Less internal expansion means a sharper lean.` },
    { k: 'tr', label: 'Plug length', min: 0.05, max: 1, step: 0.01, f: v => n(v * 100, 0) + '% of ideal', help: () => `${n(geo.Lplug, 2)} m of plug instead of ${n(geo.Lfull, 2)} m` },
    { k: 'bleed', label: 'Base bleed', min: 0, max: 3, step: 0.1, f: v => n(v, 1) + '% of the flow', help: () => 'Gas blown into the base region, usually turbine exhaust.' },
    { k: 'De', label: () => D && D.lin ? 'Exit height (both ramps)' : 'Lip diameter', min: 0.3, max: 6, step: 0.05, f: v => n(v, 2) + ' m' },
    { k: 'N', label: () => S.kind === 'linear' ? 'Thruster cells' : 'Thruster modules', min: 4, max: 36, step: 1, f: v => n(v, 0), show: () => S.kind !== 'annular' },
    { k: 'cover', label: 'Module coverage', min: 0.5, max: 1, step: 0.01, f: v => n(v * 100, 0) + '% of the lip', help: () => 'The rest is gaps between modules', show: () => S.kind === 'cluster' }
  ];
  function buildSliders() {
    let h = ''; SL.forEach(s => { h += `<div class="sl" data-k="${s.k}"><label for="s_${s.k}"><span class="lb"></span><b></b></label><input id="s_${s.k}" type="range" min="${s.min}" max="${s.max}" step="${s.step}"><small></small></div>`; });
    $('sliders').innerHTML = h;
    SL.forEach(s => { const el = $('s_' + s.k); el.addEventListener('input', () => { S[s.k] = +el.value; schedule(); }); });
  }
  function syncSliders() {
    SL.forEach(s => {
      const box = document.querySelector(`.sl[data-k="${s.k}"]`), el = $('s_' + s.k); box.hidden = s.show ? !s.show() : false;
      if (document.activeElement !== el) el.value = S[s.k];
      box.querySelector('.lb').textContent = typeof s.label === 'function' ? s.label() : s.label; box.querySelector('b').textContent = s.f(S[s.k]);
      box.querySelector('small').textContent = s.help ? s.help() : '';
    });
    $('alt').value = S.alt; $('altv').textContent = n(S.alt, S.alt < 10 ? 1 : 0) + ' km';
    segSet('prop', S.prop); segSet('kind', S.kind); segSet('view', S.view);
  }
  function segSet(id, v) { document.querySelectorAll('#' + id + ' button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === String(v)))); }
  let tmr = 0; function schedule() { calc(); syncSliders(); outputs(); drawFlow(true); clearTimeout(tmr); tmr = setTimeout(charts, 60); }
  document.querySelectorAll('#prop button').forEach(b => b.onclick = () => { S.prop = b.dataset.v; schedule(); });
  document.querySelectorAll('#kind button').forEach(b => b.onclick = () => { S.kind = b.dataset.v; if (S.kind === 'annular') S.cover = 1; else if (S.cover > 0.99) S.cover = 0.85; schedule(); });
  document.querySelectorAll('#view button').forEach(b => b.onclick = () => { S.view = b.dataset.v; segSet('view', S.view); $('flow').hidden = S.view !== '2d'; $('s3').hidden = S.view !== '3d'; window.dispatchEvent(new Event('spike:view')); if (S.view === '2d') drawFlow(true); });
  document.querySelectorAll('#pre button').forEach(b => b.onclick = () => { Object.assign(S, PRE[b.dataset.v]); segSet('pre', b.dataset.v); schedule(); flash(PRE[b.dataset.v].name); });
  $('alt').addEventListener('input', () => { S.alt = +$('alt').value; schedule(); });
  document.querySelectorAll('[data-alt]').forEach(b => b.onclick = () => { S.alt = +b.dataset.alt; schedule(); });
  $('play').onclick = () => { S.play = !S.play; $('play').textContent = S.play ? 'Pause' : 'Play'; };
  $('copy').onclick = () => { const u = new URL(location.href.split('?')[0]); ['prop', 'pc', 'hd', 'kind', 'N', 'cover', 'ei', 'tr', 'bleed', 'De', 'alt'].forEach(k => u.searchParams.set(k, S[k]));
    navigator.clipboard && navigator.clipboard.writeText(u.toString()).then(() => flash('Link copied. Anyone who opens it gets this nozzle.'), () => prompt('Copy this link', u.toString())); };
  $('opt').onclick = () => { /* best plug length: shortest plug that keeps the average of sea-level and vacuum Isp within 1 % of the full plug */
    const base = (() => { const sv = S.tr; S.tr = 1; calc(); const a = (D.at(V.patm(0) / pc()).cf + D.at(0).cf) / 2; S.tr = sv; return a; })();
    let best = 1; for (let t = 1; t >= 0.08; t -= 0.01) { S.tr = t; calc(); const a = (D.at(V.patm(0) / pc()).cf + D.at(0).cf) / 2; if (a >= 0.99 * base) best = t; else break; }
    S.tr = Math.round(best * 100) / 100; schedule(); flash(`Plug cut to ${n(S.tr * 100, 0)}% of its ideal length: the shortest that keeps the average of sea-level and vacuum Isp within 1% of the full plug.`); };
  let ft = 0; function flash(t) { const f = $('flash'); f.textContent = t; f.classList.add('on'); clearTimeout(ft); ft = setTimeout(() => f.classList.remove('on'), 3600); }

  /* ---------- outputs ---------- */
  function outputs() {
    const g = geo, isp = R.cf * cstar() / G0, ispB = B.cf * cstar() / G0, F = R.cf * (1 + D.bleed) * pc() * g.At, vac = D.at(0), Fv = vac.cf * (1 + D.bleed) * pc() * g.At;
    const pa = V.patm(S.alt * 1000), gain = (isp / ispB - 1) * 100;
    const cell = (t, v, s, c) => `<div${c ? ` class="${c}"` : ''}><span>${t}</span><b>${v}</b><small>${s}</small></div>`;
    $('out').innerHTML =
      cell('Thrust here', F >= 1e6 ? n(F / 1e6, 2) + ' MN' : n(F / 1000, F < 1e4 ? 1 : 0) + ' kN', `In vacuum ${Fv >= 1e6 ? n(Fv / 1e6, 2) + ' MN' : n(Fv / 1000, 0) + ' kN'}`) +
      cell('Specific impulse', n(isp, 1) + ' s', `Same-ratio bell: ${n(ispB, 1)} s${B.sep ? ', flow separated' : ''}`) +
      cell('Gain over the bell', (gain >= 0 ? '+' : '−') + n(Math.abs(gain), 1) + '%', gain >= 0 ? (S.alt < S.hd ? 'Altitude compensation at work' : 'No divergence loss on the plug') : 'The bell is better here', gain >= 0 ? 'good' : 'bad') +
      cell('Thrust coefficient', n(R.cf, 3), `Ideal nozzle at this pressure: ${n(D.ideal(pa / pc()), 3)}`) +
      cell('Base of the plug', D.Ab > 1e-4 ? (R.open ? 'Open wake' : 'Closed wake') : 'No base', D.Ab > 1e-4 ? `Base pressure ${n(R.pb * S.pc * 10, R.pb * S.pc * 10 < 0.1 ? 3 : 2)} bar, ambient ${n(pa / 1e5, pa < 1e4 ? 3 : 2)} bar` : 'Full-length plug: the contour ends on the axis') +
      cell('Area ratio, exit Mach', n(D.eps, 1) + ', M ' + n(D.C.Me, 2), `Inside the thrusters ${n(D.ei, 1)} : 1, then on the plug`) +
      cell('Plug length', n(g.Lplug, 2) + ' m', `A bell of the same exit area: ${n(g.Lbell, 2)} m long`) +
      cell('Propellant flow', n(geo.mdot * (1 + D.bleed), geo.mdot < 10 ? 2 : 1) + ' kg/s', `Plug surface to cool: ${n(g.wet, 1)} m²`);
    const sep = B.sep ? ` A bell with the same area ratio would separate here: its flow leaves the wall at an area ratio of ${n(B.es, 1)}.` : '';
    $('verdict').innerHTML = `<b>${S.alt <= 0.05 ? 'At sea level' : 'At ' + n(S.alt, S.alt < 10 ? 1 : 0) + ' km'}</b> the plug gives ${n(isp, 1)} s against ${n(ispB, 1)} s for a bell with the same area ratio.${sep} ${R.rc && R.rc.D > 0 ? 'The jet boundary is pushed in by the air and the waves it reflects recompress the flow onto the plug: that is the altitude compensation.' : 'The jet is underexpanded here: the plug cannot use the extra expansion, so it behaves like a fixed nozzle.'}`;
  }

  /* ---------- the flow cross-section ---------- */
  const cv = $('flow'), cx = cv.getContext('2d');
  let view = null, field = null, parts = [], wake = [], lastT = 0;
  const pal = [[0, [8, 28, 66]], [0.18, [22, 74, 150]], [0.36, [32, 140, 200]], [0.52, [64, 196, 196]], [0.66, [150, 222, 140]], [0.8, [246, 208, 92]], [0.9, [244, 140, 56]], [1, [222, 64, 48]]];
  const col = t => { t = clamp(t, 0, 1); let i = 1; while (i < pal.length - 1 && pal[i][0] < t) i++; const [a, ca] = pal[i - 1], [b, cb] = pal[i], f = (t - a) / (b - a); return [0, 1, 2].map(k => ca[k] + (cb[k] - ca[k]) * f); };
  function setup() {
    const C = D.C, G = D.G, pa = V.patm(S.alt * 1000) / pc();
    const Mj = pa > 1e-9 ? G.Mp(pa) : 40, nuj = Math.min(G.nu(Mj), 0.985 * G.nuMax), thb = clamp(C.ne - nuj, -78 * D2R, 62 * D2R);
    const over = thb > 0, Lb = over ? Math.min(2.4 * C.L, 0.55 / Math.tan(thb)) : 1.25 * C.L;
    /* fan table: angle of each Mach line from the lip, from the first (Mi) to the last (jet boundary) */
    const Mend = over ? Math.max(C.Mi, Math.min(C.Me, Mj)) : Mj, ne = C.ne, tab = [];
    for (let k = 0; k <= 260; k++) { const v = G.nu(C.Mi) + (Math.min(nuj, G.nu(Mend)) - G.nu(C.Mi)) * k / 260, M = G.Mnu(v); tab.push([ne - v + G.mu(M), M, ne - v]); }
    const rp = x => { const p = D.plug; if (x < p[0].x || x > p[p.length - 1].x) return -1; let i = 1; while (i < p.length - 1 && p[i].x < x) i++; const a = p[i - 1], b = p[i]; return a.r + (x - a.x) / Math.max(1e-9, b.x - a.x) * (b.r - a.r); };
    const rb = x => { if (x <= 0) return 1; let r = 1 - Math.tan(thb) * Lb * (1 - Math.exp(-x / Lb)); if (over) r *= 1 + 0.035 * Math.sin(2 * Math.PI * x / (0.9 * C.L)) * Math.exp(-x / (2 * C.L)) * Math.min(1, x / 0.3); return Math.max(r, rp(x) + 0.02); };
    /* the base wake: a closed bubble behind the cut, or an open one that the air reaches */
    const cut = D.cut, hasB = D.Ab > 1e-4, closed = hasB && !R.open, xw = cut.x + (closed ? 1.2 : 2.4) * cut.r * (D.lin ? 1.4 : 1);
    const rw = x => { if (!hasB || x < cut.x || x > xw) return -1; const s = (x - cut.x) / (xw - cut.x); return cut.r * (closed ? Math.pow(1 - s, 1.5) * (1 + 0.25 * s) : (1 - 0.55 * s)); };
    const xmin = Math.min(-0.9, C.xs - 0.7), xmax = Math.max(C.L * 1.12, cut.x + 2.2), rmax = clamp(Math.max(1.35, rb(xmax) + 0.15), 1.35, 2.2);
    return { pa, Mj, thb, over, tab, Mend, rp, rb, rw, xmin, xmax, rmax, closed, hasB, xw, Mmax: Math.max(C.Me, Math.min(Mj, C.Me * 1.6)) };
  }
  function machAt(x, r) {   /* in the jet: the Mach line from the lip that passes through (x, r) */
    const f = view.f, phi = Math.atan2(1 - r, x), t = f.tab;
    if (phi >= t[0][0]) return [D.C.Mi, D.C.thi]; if (phi <= t[t.length - 1][0]) return [t[t.length - 1][1], t[t.length - 1][2]];
    let lo = 0, hi = t.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; t[m][0] > phi ? lo = m : hi = m; }
    const s = (t[lo][0] - phi) / (t[lo][0] - t[hi][0]); return [t[lo][1] + s * (t[hi][1] - t[lo][1]), t[lo][2] + s * (t[hi][2] - t[lo][2])];
  }
  function region(x, r) {   /* 0 ambient, 1 jet, 2 plug, 3 wake, 4 thruster */
    const f = view.f, C = D.C; r = Math.abs(r);
    const rp = f.rp(x); if (rp >= 0 && r <= rp) return 2; if (x < C.xs && x > f.xmin && r < C.rs) return 2;
    const w = f.rw(x); if (w >= 0 && r < w) return 3;
    if (x < 0) return 0; if (r > f.rb(x)) return 0;
    return 1;
  }
  function layout() {
    const r = cv.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1), w = Math.max(300, Math.round(r.width * dpr)), h = Math.round(w * (innerWidth < 700 ? 0.62 : 0.46));
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    const f = setup(), Wx = f.xmax - f.xmin, Hy = 2 * f.rmax, sc = Math.min(w / Wx, h / Hy) * 0.98;
    view = { f, sc, ox: (w - Wx * sc) / 2 - f.xmin * sc, oy: h / 2, dpr, w, h }; f.xmax = (w - view.ox) / sc + 0.05; /* the jet runs to the right edge */
  }
  const T = (x, r) => [view.ox + x * view.sc, view.oy - r * view.sc];
  /* Mach number in the jet at (x, r), with the shock-cell pattern of an overexpanded jet drawn over the recompression zone */
  function jetMach(x, r) {
    let [M] = machAt(Math.max(x, 1e-4), r); const f = view.f;
    if (f.over && R.rc && x > R.rc.xa) { const lam = Math.max(0.5, 0.8 * D.C.L), s = (x - R.rc.xa) / lam, rb = f.rb(x), e = Math.exp(-(x - R.rc.xa) / (2.5 * lam));
      M *= 1 + 0.09 * e * Math.cos(2 * Math.PI * s) * Math.cos(Math.PI * clamp(r / Math.max(rb, 0.05), 0, 1)); }
    return M;
  }
  function buildField() {
    const k = 2, fw = Math.round(view.w / k), fh = Math.round(view.h / k), img = new ImageData(fw, fh), d = img.data, Mm = view.f.Mmax;
    for (let j = 0; j < fh; j++) for (let i = 0; i < fw; i++) {
      const x = ((i + 0.5) * k - view.ox) / view.sc, r = Math.abs((view.oy - (j + 0.5) * k) / view.sc), q = (j * fw + i) * 4;
      if (x < -0.02) { d[q + 3] = 0; continue; }
      const c = col(jetMach(x, r) / Mm); d[q] = c[0]; d[q + 1] = c[1]; d[q + 2] = c[2]; d[q + 3] = 255;
    }
    const oc = document.createElement('canvas'); oc.width = fw; oc.height = fh; oc.getContext('2d').putImageData(img, 0, 0); field = oc;
  }
  /* outline of the jet (upper half, s = 1; mirrored for s = −1): lip, jet boundary, axis, wake, plug, first Mach line */
  function jetPath(s) {
    const f = view.f, C = D.C, p = D.plug, cut = D.cut, P = [];
    for (let x = 0; x <= f.xmax + 1e-9; x += 0.02) P.push([x, f.rb(x)]);
    P.push([f.xmax, 0]);
    if (f.hasB) { P.push([f.xw, 0]); for (let x = f.xw; x >= cut.x - 1e-9; x -= 0.02) P.push([x, Math.max(0, f.rw(x))]); P.push([cut.x, cut.r]); }
    else P.push([C.L, 0]);
    for (let i = p.length - 1; i >= 0; i--) P.push([p[i].x, p[i].r]);
    P.forEach((pt, i) => { const q = T(pt[0], s * pt[1]); i ? cx.lineTo(q[0], q[1]) : cx.moveTo(q[0], q[1]); }); cx.closePath();
  }
  function wakePath() { const f = view.f, cut = D.cut; cx.beginPath(); let q = T(cut.x, cut.r); cx.moveTo(q[0], q[1]);
    for (let x = cut.x; x <= f.xw + 1e-9; x += 0.02) { q = T(x, Math.max(0, f.rw(x))); cx.lineTo(q[0], q[1]); }
    for (let x = f.xw; x >= cut.x - 1e-9; x -= 0.02) { q = T(x, -Math.max(0, f.rw(x))); cx.lineTo(q[0], q[1]); } cx.closePath(); }
  function geometryPath() {
    const C = D.C, p = D.plug, f = view.f, lin = D.lin, side = s => {
      /* plug body: from the back of the engine, along the shoulder and the contour, to the cut and the base */
      const xb = Math.max(f.xmin + 0.05, C.xs - 0.95); cx.beginPath(); let q = T(xb, 0); cx.moveTo(q[0], q[1]); const c1 = T(xb, s * C.rs * 0.9); q = T(xb + 0.16, s * C.rs * 0.93); cx.quadraticCurveTo(c1[0], c1[1], q[0], q[1]);
      q = T(C.xs - 0.12, s * C.rs); cx.lineTo(q[0], q[1]); p.forEach(pt => { const t = T(pt.x, s * pt.r); cx.lineTo(t[0], t[1]); });
      q = T(D.cut.x, 0); cx.lineTo(q[0], q[1]); cx.closePath(); };
    return side;
  }
  /* one thruster (or the ring chamber) in section: exit plane at the lip normal to the flow, divergent part back to the
     throat, convergent part and chamber, leaning by thi. Round modules scale with √ε_i, a ring throat with ε_i. */
  function thrGeom(s) {
    const C = D.C, th = C.thi, d = [Math.cos(th), -s * Math.sin(th)], ni = [-Math.sin(th), -s * Math.cos(th)], lip = [0, s];
    const ex = Math.hypot(C.xs, 1 - C.rs), he = Math.max(0.5 * ex * Math.sin(D.G.mu(C.Mi)), 0.012), ht = he / (S.kind === 'annular' ? D.ei : Math.sqrt(D.ei));
    const mid = [lip[0] + he * ni[0], lip[1] + he * ni[1]], hc = Math.max(2.4 * ht, 1.05 * he, 0.045), Ldiv = Math.max(0.02, (he - ht) / Math.tan(15 * D2R)), Lcv = 0.9 * (hc - ht) + 0.03, ln = Math.max(0.2, 2.6 * hc);
    return { th, d, ni, mid, he, ht, hc, Ldiv, Lcv, ln, len: Ldiv + Lcv + ln };
  }
  function drawThruster(s) {
    const C = D.C, th = C.thi, d = [Math.cos(th), -s * Math.sin(th)], ni = [-Math.sin(th), -s * Math.cos(th)], lip = [0, s];
    const ex = Math.hypot(C.xs, 1 - C.rs), he = Math.max(0.5 * ex * Math.sin(D.G.mu(C.Mi)), 0.012), ht = he / (S.kind === 'annular' ? D.ei : Math.sqrt(D.ei));
    const mid = [lip[0] + he * ni[0], lip[1] + he * ni[1]], hc = Math.max(2.4 * ht, 1.05 * he, 0.045), Ldiv = Math.max(0.02, (he - ht) / Math.tan(15 * D2R)), Lcv = 0.9 * (hc - ht) + 0.03, ln = Math.max(0.2, 2.6 * hc);
    const at = (u, v) => [mid[0] - d[0] * u + ni[0] * v, mid[1] - d[1] * u + ni[1] * v];
    const P = [at(0, -he), at(Ldiv, -ht), at(Ldiv + Lcv, -hc), at(Ldiv + Lcv + ln, -hc), at(Ldiv + Lcv + ln, hc), at(Ldiv + Lcv, hc), at(Ldiv, ht), at(0, he)];
    const t = 0.04, O = [at(0, -he - t * 0.4), at(Ldiv, -ht - t), at(Ldiv + Lcv, -hc - t), at(Ldiv + Lcv + ln + t, -hc - t), at(Ldiv + Lcv + ln + t, hc + t), at(Ldiv + Lcv, hc + t), at(Ldiv, ht + t), at(0, he + t * 0.4)];
    const path = (pts, close) => { cx.beginPath(); pts.forEach((p, i) => { const q = T(p[0], p[1]); i ? cx.lineTo(q[0], q[1]) : cx.moveTo(q[0], q[1]); }); if (close) cx.closePath(); };
    cx.fillStyle = '#3A4656'; path(O, true); cx.fill(); cx.strokeStyle = 'rgba(220,232,243,.6)'; cx.lineWidth = view.dpr; path(O, true); cx.stroke();
    const g1 = T(...at(Ldiv + Lcv + ln, 0)), g2 = T(...at(0, 0)), gr = cx.createLinearGradient(g1[0], g1[1], g2[0], g2[1]);
    gr.addColorStop(0, 'rgba(255,150,60,.95)'); gr.addColorStop(0.6, 'rgba(255,220,150,.95)'); gr.addColorStop(1, `rgb(${col(C.Mi / view.f.Mmax).map(Math.round).join(',')})`);
    cx.fillStyle = gr; path(P, true); cx.fill(); cx.strokeStyle = 'rgba(220,232,243,.85)'; cx.lineWidth = 1.1 * view.dpr; path(P.slice(0, 4)); cx.stroke(); path(P.slice(4)); cx.stroke();
    const ip = [T(...at(Ldiv + Lcv + ln, -hc)), T(...at(Ldiv + Lcv + ln, hc))]; cx.strokeStyle = '#B8C7D6'; cx.lineWidth = 3 * view.dpr; cx.beginPath(); cx.moveTo(ip[0][0], ip[0][1]); cx.lineTo(ip[1][0], ip[1][1]); cx.stroke();
  }
  function drawFlow(rebuild) {
    if (S.view !== '2d' || !D) return;
    if (rebuild || !view) { layout(); buildField(); seed(); }
    const W = cv.width, H = cv.height, f = view.f, dpr = view.dpr, C = D.C;
    cx.clearRect(0, 0, W, H);
    /* sky behind the engine: blue at sea level, black in space */
    const sk = Math.exp(-S.alt / 9), bg = cx.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, `rgb(${Math.round(5 + 26 * sk)},${Math.round(10 + 46 * sk)},${Math.round(22 + 84 * sk)})`); bg.addColorStop(1, `rgb(${Math.round(4 + 14 * sk)},${Math.round(9 + 26 * sk)},${Math.round(20 + 50 * sk)})`);
    cx.fillStyle = bg; cx.fillRect(0, 0, W, H);
    /* the jet: Mach field clipped to the jet outline, with soft glow */
    cx.save(); cx.beginPath(); jetPath(1); jetPath(-1); cx.clip(); cx.imageSmoothingEnabled = true; cx.imageSmoothingQuality = 'high'; cx.drawImage(field, 0, 0, W, H);
    cx.lineWidth = 0.8 * dpr; for (let k = 1; k < f.tab.length; k += 26) { const a = f.tab[k][0], L = 4 * f.xmax;
      [1, -1].forEach(s => { cx.strokeStyle = 'rgba(255,255,255,.17)'; cx.beginPath(); let q = T(0, s); cx.moveTo(q[0], q[1]); q = T(L * Math.cos(a), s * (1 - L * Math.sin(a))); cx.lineTo(q[0], q[1]); cx.stroke(); }); }
    cx.restore();
    cx.save(); cx.shadowColor = 'rgba(255,190,110,.35)'; cx.shadowBlur = 18 * dpr; cx.strokeStyle = 'rgba(255,214,102,.85)'; cx.lineWidth = 1.4 * dpr; cx.setLineDash([6 * dpr, 5 * dpr]);
    [1, -1].forEach(s => { cx.beginPath(); for (let x = 0; x <= f.xmax; x += 0.02) { const q = T(x, s * f.rb(x)); x ? cx.lineTo(q[0], q[1]) : cx.moveTo(q[0], q[1]); } cx.stroke(); }); cx.restore();
    /* base wake */
    if (f.hasB) { const a = T(D.cut.x, 0), b = T(f.xw, 0), gw = cx.createLinearGradient(a[0], 0, b[0], 0);
      if (f.closed) { gw.addColorStop(0, 'rgba(18,34,78,.96)'); gw.addColorStop(1, 'rgba(40,70,130,.9)'); } else { gw.addColorStop(0, 'rgba(30,44,70,.95)'); gw.addColorStop(1, 'rgba(30,44,70,0)'); }
      wakePath(); cx.fillStyle = gw; cx.fill(); if (f.closed) { cx.strokeStyle = 'rgba(150,200,255,.45)'; cx.lineWidth = dpr; cx.stroke(); } }
    /* particles */
    cx.save(); cx.globalCompositeOperation = 'lighter';
    for (const p of parts) { const q = T(p.x, p.s * p.r), a = clamp(Math.min(p.age * 3, 1) * 0.85, 0, 0.85); cx.fillStyle = `rgba(255,255,255,${a * 0.55})`; cx.fillRect(q[0] - dpr, q[1] - dpr, 2 * dpr, 2 * dpr); }
    for (const p of wake) { const x = D.cut.x + p.u * (f.xw - D.cut.x), rr = f.rw(x); if (rr < 0) continue; const q = T(x, p.s * rr * p.v); cx.fillStyle = 'rgba(150,200,255,.5)'; cx.fillRect(q[0] - dpr, q[1] - dpr, 2 * dpr, 2 * dpr); }
    cx.restore();
    /* hardware: plug (both halves), thrusters, cowl */
    const side = geometryPath(), mg = cx.createLinearGradient(0, T(0, C.rs)[1], 0, T(0, -C.rs)[1]);
    mg.addColorStop(0, '#5B6B7E'); mg.addColorStop(0.5, '#2C3744'); mg.addColorStop(1, '#5B6B7E');
    [1, -1].forEach(s => { side(s); cx.fillStyle = mg; cx.fill(); cx.strokeStyle = 'rgba(220,232,243,.85)'; cx.lineWidth = 1.3 * dpr; cx.stroke(); });
    if (f.hasB) { const a = T(D.cut.x, D.cut.r), b = T(D.cut.x, -D.cut.r); cx.strokeStyle = '#E8C27A'; cx.lineWidth = 2.2 * dpr; cx.beginPath(); cx.moveTo(a[0], a[1]); cx.lineTo(b[0], b[1]); cx.stroke(); }
    [1, -1].forEach(s => drawThruster(s));
    /* labels */
    cx.font = `${11.5 * dpr}px ${FONT}`; cx.textAlign = 'left';
    const lab = (x, r, t, c) => { const q = T(x, r); const w = cx.measureText(t).width + 10 * dpr; cx.fillStyle = 'rgba(6,16,30,.72)'; cx.fillRect(q[0] - 5 * dpr, q[1] - 11 * dpr, w, 17 * dpr); cx.fillStyle = c || '#DCE8F3'; cx.fillText(t, q[0], q[1] + 2 * dpr); };
    const small = W < 700 * dpr; cx.font = `${(small ? 10.5 : 11.5) * dpr}px ${FONT}`;
    const jt = small ? 'jet boundary' : 'jet boundary at ambient pressure', tw = cx.measureText(jt).width / view.sc + 0.1, xr = clamp(C.L * 0.55, 0.3, (W - view.ox) / view.sc - tw - 0.15);
    lab(xr, Math.min(f.rb(xr) + 0.12, f.rmax - 0.12), jt, '#FFD666');
    if (f.hasB) lab(D.cut.x + 0.08, -D.cut.r - 0.16, small ? (f.closed ? 'closed wake' : 'open wake') : f.closed ? 'closed wake: a fluid plug' : 'open wake: base at ambient', '#BFD9F2');
    cx.setLineDash([3 * dpr, 5 * dpr]); cx.strokeStyle = 'rgba(201,215,229,.35)'; cx.lineWidth = dpr; cx.beginPath(); let q = T(f.xmin, 0); cx.moveTo(q[0], q[1]); q = T(f.xmax, 0); cx.lineTo(q[0], q[1]); cx.stroke(); cx.setLineDash([]);
    /* Mach scale */
    const lw = Math.min(200 * dpr, W * 0.3), lx = W - lw - 14 * dpr, ly = 12 * dpr, lg = cx.createLinearGradient(lx, 0, lx + lw, 0);
    for (let k = 0; k <= 10; k++) { const c = col(k / 10); lg.addColorStop(k / 10, `rgb(${c.map(Math.round).join(',')})`); }
    cx.fillStyle = lg; cx.fillRect(lx, ly, lw, 7 * dpr); cx.fillStyle = '#C9D7E5'; cx.font = `${10.5 * dpr}px ${FONT}`; cx.textAlign = 'left'; cx.fillText('Mach 0', lx, ly + 20 * dpr); cx.textAlign = 'right'; cx.fillText(n(f.Mmax, 1), lx + lw, ly + 20 * dpr);
  }
  function seed() { parts = []; wake = []; const N = innerWidth < 700 ? 420 : 900; for (let i = 0; i < N; i++) parts.push(spawn(0)); for (let i = 0; i < 160; i++) wake.push({ u: Math.random(), v: Math.random(), s: Math.random() < 0.5 ? 1 : -1, w: 0.4 + Math.random() });
    /* spread them out along their paths so the picture starts settled */
    const keep = parts; parts.forEach(p => { p.warm = Math.floor(Math.random() * 70); }); for (let k = 0; k < 70; k++) { parts = keep.filter(p => p.warm > k); step(0.05); } parts = keep; }
  function spawn(age) { const C = D.C, t = Math.random(), s = Math.random() < 0.5 ? 1 : -1; return { x: C.xs * t + 0.002, r: 1 + (C.rs - 1) * t, s, age: age || 0, life: 2 + Math.random() * 3 }; }
  function step(dt) {
    const f = view.f, C = D.C;
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i]; let [M, th] = machAt(Math.max(p.x, 1e-4), p.r); const reg = region(p.x, p.r);
      if (f.over && R.rc && p.x > R.rc.xa && reg === 1) th *= Math.exp(-(p.x - R.rc.xa) / 0.6);
      if (reg === 3 || p.x > f.xmax || Math.abs(p.r) > f.rmax || p.age > p.life || reg === 0 && p.x > 0.05) { Object.assign(p, spawn(0)); continue; }
      const sp = (0.35 + 0.16 * M) * dt; p.x += sp * Math.cos(th); p.r -= sp * Math.sin(th);
      const rp = f.rp(p.x); if (rp >= 0 && p.r < rp + 0.012) p.r = rp + 0.012; if (p.r < 0.004) p.r = 0.004;
      p.age += dt;
    }
    for (const w of wake) { w.u += dt * 0.25 * w.w * (w.v > 0.5 ? 1 : -1); if (w.u > 1 || w.u < 0) { w.u = clamp(w.u, 0, 1); w.v = 1 - w.v; } }
  }
  function loop(t) {
    requestAnimationFrame(loop); if (!view || S.view !== '2d' || document.hidden || !vis) return;
    const dt = lastT ? Math.min(0.05, (t - lastT) / 1000) : 0.016; lastT = t; if (S.play && !RM) { step(dt); drawFlow(false); }
  }
  let vis = true; new IntersectionObserver(es => { vis = es[0].isIntersecting; }).observe(cv);
  new ResizeObserver(() => { if (S.view === '2d') drawFlow(true); }).observe(cv.parentElement);

  /* ---------- charts ---------- */
  function axes(c, x0, x1, y0, y1, xl, yl, o) {
    o = o || {}; const g = c.getContext('2d'), W = c.width, H = c.height, L = 56, B = 42, T0 = 16, Rr = 16; g.clearRect(0, 0, W, H); g.font = `12px ${FONT}`; g.fillStyle = '#4E6277'; g.strokeStyle = 'rgba(24,52,77,.12)'; g.lineWidth = 1;
    const lg = o.log, ty = y => lg ? Math.log10(y) : y, Y0 = ty(y0), Y1 = ty(y1);
    const X = x => L + (x - x0) / (x1 - x0) * (W - L - Rr), Y = y => H - B - (ty(Math.max(y, lg ? 1e-12 : -1e12)) - Y0) / (Y1 - Y0) * (H - B - T0);
    const yt = o.yt || (lg ? (() => { const a = []; for (let e = Math.ceil(Y0); e <= Math.floor(Y1); e++) a.push(Math.pow(10, e)); return a; })() : nice(y0, y1));
    yt.forEach(y => { g.beginPath(); g.moveTo(L, Y(y)); g.lineTo(W - Rr, Y(y)); g.stroke(); g.textAlign = 'right'; g.fillText(o.yf ? o.yf(y) : n(y, o.yd == null ? 1 : o.yd), L - 6, Y(y) + 4); });
    const xt = o.xt || Array.from({ length: 6 }, (_, k) => x0 + (x1 - x0) * k / 5);
    xt.forEach(x => { g.textAlign = 'center'; g.fillText(o.xf ? o.xf(x) : n(x, o.xd == null ? 0 : o.xd), X(x), H - B + 16); });
    g.fillText(xl, (L + W - Rr) / 2, H - 6); g.save(); g.translate(14, (T0 + H - B) / 2); g.rotate(-Math.PI / 2); g.fillText(yl, 0, 0); g.restore();
    g.save(); g.beginPath(); g.rect(L, T0 - 2, W - L - Rr, H - B - T0 + 4); g.clip(); /* callers draw inside the plot; restored by done() */
    return { g, X, Y, W, H, L, B, T0, Rr, done: () => g.restore() };
  }
  function nice(a, b) { const span = b - a, raw = span / 5, p = Math.pow(10, Math.floor(Math.log10(raw))), st = [1, 2, 2.5, 5, 10].map(k => k * p).find(k => span / k <= 6) || 10 * p, o = []; for (let v = Math.ceil(a / st - 1e-9) * st; v <= b + 1e-9; v += st) o.push(+v.toFixed(6)); return o; }
  const line = (g, X, Y, pts, c, w, dash) => { g.strokeStyle = c; g.lineWidth = w; g.setLineDash(dash || []); g.beginPath(); let on = false; pts.forEach(([x, y]) => { if (y == null || !isFinite(y)) { on = false; return; } on ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y)); on = true; }); g.stroke(); g.setLineDash([]); };
  const dot = (g, x, y, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, 5.5, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke(); };
  const legend = (g, x, y, items) => { g.font = `12px ${FONT}`; g.textAlign = 'left'; items.forEach(([t, c, dash], i) => { const yy = y + i * 18; g.strokeStyle = c; g.lineWidth = 2.6; g.setLineDash(dash || []); g.beginPath(); g.moveTo(x, yy - 4); g.lineTo(x + 18, yy - 4); g.stroke(); g.setLineDash([]); g.fillStyle = '#4E6277'; g.fillText(t, x + 24, yy); }); };
  const fitC = (c, r) => { const w = c.clientWidth || 640, W = w < 520 ? 460 : 640, H = Math.round(W * r); if (c.width !== W) { c.width = W; c.height = H; } };
  function charts() {
    fitC($('chA'), 0.625); fitC($('chB'), 0.625); fitC($('chC'), 0.47); fitC($('chD'), 0.625);
    const cs = cstar() / G0, P = pc(), hs = []; for (let h = 0; h <= 80; h += 0.5) hs.push(h);
    /* A: Isp from sea level to space */
    { const rows = hs.map(h => { const pa = V.patm(h * 1000) / P, r = D.at(pa); return { h, me: r.cf * cs, full: DF.at(pa).cf * cs, bell: D.bell(pa).cf * cs, ideal: D.ideal(pa) * cs, open: r.open }; });
      const lo = Math.floor((Math.min(...rows.map(r => Math.min(r.me, r.bell))) - 8) / 20) * 20, hi = Math.ceil((Math.max(...rows.map(r => r.full)) + 15) / 20) * 20;
      const c = $('chA'), { g, X, Y, done } = axes(c, 0, 80, lo, hi, 'Altitude (km)', 'Specific impulse (s)', { yd: 0, xt: [0, 10, 20, 30, 40, 50, 60, 70, 80] });
      if (D.Ab > 1e-4) { g.fillStyle = 'rgba(31,111,184,.07)'; let a = null; rows.forEach((r, i) => { if (!r.open && a == null) a = r.h; if ((r.open || i === rows.length - 1) && a != null) { g.fillRect(X(a), Y(hi), X(r.h) - X(a), Y(lo) - Y(hi)); a = null; } });
        const first = rows.find(r => !r.open); if (first) { g.fillStyle = '#1F6FB8'; g.font = `11.5px ${FONT}`; g.textAlign = 'left'; g.fillText('wake closed', X(first.h) + 5, Y(hi) + 14); } }
      const hd = S.hd; g.strokeStyle = 'rgba(123,63,184,.4)'; g.setLineDash([4, 4]); g.beginPath(); g.moveTo(X(hd), Y(lo)); g.lineTo(X(hd), Y(hi)); g.stroke(); g.setLineDash([]); g.fillStyle = '#7B3FB8'; g.font = `11.5px ${FONT}`; g.textAlign = 'left'; g.fillText('design', X(hd) + 4, Y(lo) - 6);
      line(g, X, Y, rows.map(r => [r.h, r.ideal]), '#0F2236', 1.4, [6, 4]); line(g, X, Y, rows.map(r => [r.h, r.bell]), '#D9822B', 2.4);
      if (S.tr < 0.995 || S.bleed > 0 || S.kind === 'cluster') line(g, X, Y, rows.map(r => [r.h, r.full]), '#1F6FB8', 1.6, [3, 3]);
      line(g, X, Y, rows.map(r => [r.h, r.me]), '#7B3FB8', 2.8);
      const a = Math.min(80, S.alt), pa = V.patm(a * 1000) / P; dot(g, X(a), Y(D.at(pa).cf * cs), '#7B3FB8'); dot(g, X(a), Y(D.bell(pa).cf * cs), '#D9822B');
      const it = [['Your plug nozzle', '#7B3FB8'], ['Bell, same area ratio', '#D9822B'], ['Ideal nozzle at every altitude', '#0F2236', [6, 4]]]; if (S.tr < 0.995 || S.bleed > 0 || S.kind === 'cluster') it.splice(1, 0, ['Full-length annular plug', '#1F6FB8', [3, 3]]);
      done(); legend(g, X(36), Y(lo) - 18 * it.length + 2, it); }
    /* B: pressure along the plug */
    { const pa = V.patm(S.alt * 1000) / P, wl = D.wall(pa), x0 = Math.min(0, D.C.xs), L = D.C.L, xn = x => (x - x0) / (L - x0) * 100;
      const yl = Math.max(1e-5, Math.min(pa > 0 ? pa * 0.3 : 1, D.pe * 0.3)), lo = Math.pow(10, Math.floor(Math.log10(yl)));
      const c = $('chB'), { g, X, Y, done } = axes(c, 0, 100, lo, 1, 'Distance along the ideal plug (% of its length)', 'Pressure / chamber pressure', { log: true, yf: y => y >= 0.01 ? String(y) : y.toExponential(0).replace('e-', '×10⁻').replace(/(\d)$/, d => '⁰¹²³⁴⁵⁶⁷⁸⁹'[d]), xt: [0, 20, 40, 60, 80, 100] });
      line(g, X, Y, DF.plug.map(q => [xn(q.x), q.p]), '#8796A8', 1.6, [3, 3]);
      if (pa > 0) { g.strokeStyle = '#1F6FB8'; g.lineWidth = 1.4; g.setLineDash([7, 4]); g.beginPath(); g.moveTo(X(0), Y(pa)); g.lineTo(X(100), Y(pa)); g.stroke(); g.setLineDash([]); g.fillStyle = '#1F6FB8'; g.textAlign = 'right'; g.font = `11.5px ${FONT}`; g.fillText('ambient', X(100) - 4, Y(pa) - 5); }
      line(g, X, Y, wl.map(q => [xn(q.x), q.pe]), '#7B3FB8', 2.8);
      if (D.Ab > 1e-4) { const xc = xn(D.cut.x); g.strokeStyle = 'rgba(217,130,43,.7)'; g.setLineDash([4, 4]); g.beginPath(); g.moveTo(X(xc), Y(lo)); g.lineTo(X(xc), Y(1)); g.stroke(); g.setLineDash([]);
        g.strokeStyle = '#D9822B'; g.lineWidth = 3; g.beginPath(); g.moveTo(X(xc), Y(R.pb)); g.lineTo(X(Math.min(100, xc + 18)), Y(R.pb)); g.stroke(); g.fillStyle = '#9A5B00'; g.textAlign = 'left'; g.fillText('base', X(Math.min(100, xc + 18)) + 4, Y(R.pb) + 4); }
      done(); legend(g, X(52), Y(1) + 18, [['On your plug, at this altitude', '#7B3FB8'], ['Ideal expansion, full plug', '#8796A8', [3, 3]]]); }
    /* C: where the thrust comes from */
    { const c = $('chC'), g = c.getContext('2d'), W = c.width, H = c.height; g.clearRect(0, 0, W, H); g.font = `12.5px ${FONT}`;
      const cases = [['Sea level', 0], [S.alt > 0.05 && S.alt < 99 ? n(S.alt, S.alt < 10 ? 1 : 0) + ' km' : null, S.alt], ['Vacuum', 200]].filter(c => c[0]);
      const rows = cases.map(([t, h]) => { const r = D.at(h >= 200 ? 0 : V.patm(h * 1000) / P), k = (1 + D.bleed) * P * geo.At / 1000; return { t, a: r.Ft * k, b: r.Fw * k, c: r.Fb * k }; });
      const mx = Math.max(...rows.map(r => r.a + r.b + Math.max(0, r.c))) * 1.08, L = 96, Rr = 20, X = v => L + v / mx * (W - L - Rr), bh = 30, gap = (H - 60 - rows.length * bh) / (rows.length + 1);
      const cols = ['#2E8FE0', '#7B3FB8', '#D9822B'];
      rows.forEach((r, i) => { const y = 14 + gap + i * (bh + gap); g.fillStyle = '#0F2236'; g.textAlign = 'right'; g.fillText(r.t, L - 10, y + bh / 2 + 4);
        let x = 0; [r.a, r.b, Math.max(0, r.c)].forEach((v, k) => { if (v <= 0) return; g.fillStyle = cols[k]; g.fillRect(X(x), y, X(x + v) - X(x), bh); x += v; });
        g.fillStyle = '#4E6277'; g.textAlign = 'left'; const tot = r.a + r.b + r.c; g.fillText(`${tot >= 1000 ? n(tot / 1000, 2) + ' MN' : n(tot, 0) + ' kN'}`, X(x) + 6, y + bh / 2 + 4); });
      const nar = W < 600; legend(g, nar ? 16 : L, H - 22, [[nar ? 'Thrusters' : 'Thrusters (flow leaving them)', cols[0]]]); legend(g, (nar ? 16 : L) + (nar ? 130 : 210), H - 22, [['Plug wall', cols[1]]]); legend(g, (nar ? 16 : L) + (nar ? 240 : 320), H - 22, [['Base', cols[2]]]); }
    /* D: how short can the plug be? */
    { const ts = []; for (let t = 0.05; t <= 1.0001; t += 0.01) ts.push(+t.toFixed(2));
      const P0 = V.patm(0) / P, h0 = V.patm(S.alt * 1000) / P, base = { sl: DF.at(P0).cf, vac: DF.at(0).cf, here: DF.at(h0).cf }, o = { prop: S.prop, eps: D.eps, kind: S.kind, bleed: S.bleed / 100, cover: S.cover, ei: D.ei };
      const rows = ts.map(t => { const d = V.design(Object.assign({}, o, { tr: t })); return [t * 100, d.at(P0).cf / base.sl * 100, d.at(0).cf / base.vac * 100, d.at(h0).cf / base.here * 100]; });
      const lo = Math.min(97, Math.floor(Math.min(...rows.flatMap(r => [r[1], r[2]])) - 0.5)), hi = 101;
      const c = $('chD'), { g, X, Y, done } = axes(c, 0, 100, lo, hi, 'Plug length (% of the ideal plug)', 'Isp, % of the full-length plug', { yd: 0, xt: [0, 20, 40, 60, 80, 100] });
      line(g, X, Y, rows.map(r => [r[0], r[1]]), '#D9822B', 2.4); line(g, X, Y, rows.map(r => [r[0], r[2]]), '#0F2236', 2.4);
      const cur = rows.reduce((a, r) => Math.abs(r[0] - S.tr * 100) < Math.abs(a[0] - S.tr * 100) ? r : a, rows[0]); dot(g, X(cur[0]), Y(cur[1]), '#D9822B'); dot(g, X(cur[0]), Y(cur[2]), '#0F2236');
      g.strokeStyle = 'rgba(123,63,184,.45)'; g.setLineDash([4, 4]); g.beginPath(); g.moveTo(X(S.tr * 100), Y(lo)); g.lineTo(X(S.tr * 100), Y(hi)); g.stroke(); g.setLineDash([]);
      done(); legend(g, X(40), Y(lo) - 44, [['At sea level', '#D9822B'], ['In vacuum', '#0F2236']]); }
    /* the momentum check */
    const pe = DF.pe, k = DF.at(pe).cf / DF.etaCl, id = DF.ideal(pe);
    $('chk').textContent = `Momentum check, run on every change: the full-length plug at its design pressure gives C_F = ${n(k, 5)} against ${n(id, 5)} for the one-dimensional ideal nozzle (${n((k / id - 1) * 100, 3)}%).`;
  }

  /* ---------- lab record ---------- */
  window.LabRecordData = function () {
    if (!D) return null; const P = V.PROPS[S.prop], g = geo, cs = cstar() / G0, rows = [];
    [0, 5, 10, 15, 20, 30, 40, 60, 80].forEach(h => { const pa = V.patm(h * 1000) / pc(), r = D.at(pa), b = D.bell(pa); rows.push([n(h, 0), n(pa * pc() / 1000, h > 40 ? 3 : 2), n(r.cf, 3), n(r.cf * cs, 1), n(b.cf * cs, 1) + (b.sep ? ' (sep.)' : ''), D.Ab > 1e-4 ? (r.open ? 'Open' : 'Closed') : '–']); });
    const T = `${D.lin ? 'Linear' : S.kind === 'cluster' ? 'Clustered annular' : 'Annular'} aerospike, ${P.name}, area ratio ${n(D.eps, 1)}, plug ${n(S.tr * 100, 0)}%`;
    const fig = (cv, cap, mw) => ({ src: cv.toDataURL('image/png'), fmt: 'PNG', w: cv.width, h: cv.height, caption: cap, maxW: mw });
    return { page: 'aerospike-nozzle-lab.html', file: `Lab record - ${T}`, short: `${T}: design and altitude performance`,
      title: `Design of a ${n(S.tr * 100, 0)}% ${D.lin ? 'linear' : 'annular'} aerospike nozzle and its performance from sea level to vacuum`,
      aim: `To design the ideal plug contour of an aerospike nozzle with ${P.name} propellants at ${n(S.pc, 1)} MPa chamber pressure, to truncate it, and to compare its specific impulse with a bell nozzle of the same area ratio from sea level to vacuum.`,
      apparatus: [`Propellants ${P.name} (${P.note}); c* = ${n(P.cstar, 0)} m/s, γ = ${n(P.g, 2)} (typical NASA CEA values)`, `Chamber pressure ${n(S.pc, 1)} MPa; design altitude ${n(S.hd, 1)} km; area ratio ε = ${n(D.eps, 2)}; exit Mach ${n(D.C.Me, 3)}`,
        `${D.lin ? `Linear plug, two ramps, exit height ${n(S.De, 2)} m, width ${n(g.W, 2)} m` : `Annular plug, lip diameter ${n(S.De, 2)} m`}${S.kind !== 'annular' ? `, ${S.N} thruster ${D.lin ? 'cells' : 'modules'}` : ''}; internal expansion ${n(D.ei, 2)} : 1`,
        `Plug length ${n(S.tr * 100, 0)}% of ideal (${n(g.Lplug, 3)} m of ${n(g.Lfull, 3)} m); base bleed ${n(S.bleed, 1)}% of the flow`, 'Aerospike nozzle lab at vyadhaerospace.online (Angelino contour, momentum and wall-pressure thrust model)'],
      theory: ['An aerospike (plug) nozzle expands the exhaust on the outside of a central plug. The outer boundary of the jet is free, so its pressure is always the ambient pressure. At low altitude the air pushes the jet in and the plug flow adjusts, which is called altitude compensation; a bell nozzle instead overexpands and may separate.',
        'The ideal contour follows from a centred Prandtl–Meyer expansion at the cowl lip. Each Mach line from the lip at angle α = ν_e − ν(M) + μ(M) ends on the plug where the stream tube has the isentropic area for Mach M:',
        { f: D.lin ? 'h/h_{e} = 1 − (A/A*) sin α / (ε sin μ)' : '(r/r_{e})^{2} = 1 − (A/A*) sin α / (ε sin μ)' }, { f: 'x = (r_{e} − r) / tan α' },
        'The thrust is the momentum and pressure crossing the first Mach line from the lip, plus the pressure on the plug wall and on the base, each less the ambient pressure on the same projected area:',
        { f: 'F = ṁV_{i} cos θ_{i} + (p_{i} − p_{a})A_{i,x} + ∫(p_{w} − p_{a}) dA_{x} + (p_{b} − p_{a})A_{b}' },
        'Truncating the plug saves length and mass. The cut leaves a base. At low altitude the wake behind it is open and the base pressure is close to ambient; at high altitude the wake closes into a recirculating bubble whose pressure no longer depends on the ambient, and it carries part of the thrust of the removed tip. Base bleed fills the bubble and raises that share.',
        { f: 'I_{sp} = C_{F} c* / g_{0}' }],
      procedure: ['Open the aerospike lab and choose the propellants and chamber pressure.', 'Set the design altitude, which fixes the area ratio, and the internal expansion of the thrusters.', 'Choose an annular, clustered or linear plug and set the plug length and base bleed.', 'Move the flight altitude from sea level to vacuum and record the specific impulse of the plug and of the bell.', 'Observe the jet boundary, the fan of Mach lines and the base wake in the flow view.'],
      observations: [{ caption: 'Performance from sea level to vacuum', head: ['Altitude (km)', 'p_{a} (kPa)', 'C_{F}', 'I_{sp} plug (s)', 'I_{sp} bell (s)', 'Wake'], widths: [1, 1, 0.8, 1, 1.1, 0.8], rows }],
      figures: [fig($('flow'), `Flow cross-section at ${n(S.alt, 1)} km: Mach number, Mach lines from the lip, the jet boundary and the base wake`, 170), fig($('chA'), 'Specific impulse against altitude', 140)],
      calc: [`Exit pressure ratio at the design altitude: p_{e}/p_{c} = ${n(D.pe, 5)}, giving M_{e} = ${n(D.C.Me, 3)} and ε = ${n(D.eps, 2)}.`, `Prandtl–Meyer angle at the exit ν_{e} = ${n(D.C.ne / D2R, 2)}°; the thrusters lean θ_{i} = ν_{e} − ν(M_{i}) = ${n(D.C.thi / D2R, 2)}°.`,
        `Throat area A* = A_{e}/ε = ${n(g.Ae, 4)}/${n(D.eps, 2)} = ${n(g.At, 5)} m², propellant flow ṁ = p_{c}A*/c* = ${n(g.mdot, 2)} kg/s.`, `At ${n(S.alt, 1)} km: C_{F} = ${n(R.cf, 4)}, I_{sp} = ${n(R.cf, 4)} × ${n(P.cstar, 0)}/9.81 = ${n(R.cf * cs, 1)} s; bell ${n(B.cf * cs, 1)} s.`],
      result: [`Plug length ${n(g.Lplug, 3)} m against ${n(g.Lbell, 3)} m for an 80% bell of the same exit area.`, `Sea-level I_{sp}: plug ${n(D.at(V.patm(0) / pc()).cf * cs, 1)} s, bell ${n(D.bell(V.patm(0) / pc()).cf * cs, 1)} s. Vacuum: plug ${n(D.at(0).cf * cs, 1)} s, bell ${n(D.bell(0).cf * cs, 1)} s.`],
      conclusion: ['The plug follows the ambient pressure below its design altitude and so loses much less than the bell, which overexpands and separates. Above the design altitude both behave as fixed nozzles.', D.Ab > 1e-4 ? 'The truncated plug costs little in the open-wake regime; the loss appears after the wake closes and is reduced by base bleed.' : 'The full-length plug gives the best performance but is long and heavy and has the largest surface to cool.'],
      errors: ['The annular contour uses Angelino\u2019s approximation rather than a full method of characteristics.', 'The overexpanded recompression and the base pressure are engineering models, not a viscous flow solution; tests show a dip in thrust near wake closure that the model smooths over.', 'Clustered modules are given a loss in proportion to the gaps between them; real values need three-dimensional CFD.', 'Frozen γ and c* from typical CEA values; no boundary-layer, kinetic or combustion losses.'],
      viva: [['Why does an aerospike compensate for altitude?', 'Its outer jet boundary is free, so the ambient pressure sets it. At low altitude the air pushes the jet in and the waves reflected from the boundary recompress the flow onto the plug, so the nozzle behaves almost like one designed for that pressure.'],
        ['What is lost by truncating the plug?', 'The pressure the removed tip would carry. In closed-wake operation the recirculating base flow acts as a fluid plug and recovers part of it, so a plug cut to 20 to 30% of its length loses only a few per cent.'],
        ['What are open and closed wake?', 'At low altitude the base region communicates with the ambient flow and its pressure follows the ambient (open). At high altitude the shear layers from the base edge meet on the axis and enclose a bubble whose pressure is fixed by the nozzle flow (closed).'],
        ['Why use clustered thrusters?', 'A thin annular throat is hard to make and cool. Small separate thrusters are easier to build and test and allow thrust vectoring by throttling opposite modules, at the cost of small losses from the gaps.']] };
  };

  /* ---------- start ---------- */
  buildSliders(); calc(); syncSliders(); outputs(); requestAnimationFrame(loop); setTimeout(() => { drawFlow(true); charts(); }, 30);
})();
