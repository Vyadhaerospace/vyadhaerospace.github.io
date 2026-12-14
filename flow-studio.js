/* Vyadh Flow Studio: 2D CAD editor + GPU flow solver front end. */
(function () {
  const $ = id => document.getElementById(id), RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const MOB = innerWidth < 700, q = new URLSearchParams(location.search);
  let NX = MOB ? 400 : 600, NY = 200; const gq = (q.get('grid') || '').match(/^(\d+)x(\d+)$/); if (gq) { NX = +gq[1]; NY = +gq[2]; }
  $('cvw').style.aspectRatio = NX + '/' + NY;
  const glc = $('gl'), ov = $('ov'), og = ov.getContext('2d');
  const f = (v, d) => (v == null || !isFinite(v)) ? '–' : v.toLocaleString('en-IN', { minimumFractionDigits: d, maximumFractionDigits: d });
  const fRe = v => v >= 1000 ? f(Math.round(v / 10) * 10, 0) : f(v, 0);
  const toast = m => window.VyadhFX && VyadhFX.toast ? VyadhFX.toast(m) : null;

  /* ---------- geometry ---------- */
  const TYPES = {
    airfoil: { name: 'Airfoil', s: .32, a: 6, ar: 1 }, cylinder: { name: 'Cylinder', s: .12 }, ellipse: { name: 'Ellipse', s: .3, ar: 3 }, rect: { name: 'Block', s: .14, ar: 1 },
    plate: { name: 'Flat plate', s: .3, a: 0 }, wedge: { name: 'Wedge', s: .25, ar: 2 }, car: { name: 'Car', s: .5 }, rocket: { name: 'Rocket', s: .5 },
    building: { name: 'Building', s: .45, ar: 3 }, poly: { name: 'Polygon' }, bitmap: { name: 'Sketch' }
  };
  const ICON = {
    airfoil: '<path d="M4 14c4-7 18-8 38-1-18 3-32 4-38 1z" fill="currentColor"/>', cylinder: '<circle cx="23" cy="13" r="9" fill="currentColor"/>', ellipse: '<ellipse cx="23" cy="13" rx="17" ry="6" fill="currentColor"/>',
    rect: '<rect x="15" y="5" width="16" height="16" fill="currentColor"/>', plate: '<rect x="5" y="12" width="36" height="3" fill="currentColor"/>', wedge: '<path d="M6 13L38 4v18z" fill="currentColor"/>',
    car: '<path d="M4 18v-5l6-2 6-6h12l7 6 7 1v6z" fill="currentColor"/><circle cx="12" cy="19" r="3.4" fill="currentColor"/><circle cx="34" cy="19" r="3.4" fill="currentColor"/>',
    rocket: '<path d="M3 13c5-4 9-4 12-4h22l6-5v18l-6-5H15c-3 0-7 0-12-4z" fill="currentColor"/>', building: '<rect x="10" y="3" width="10" height="21" fill="currentColor"/><rect x="25" y="9" width="11" height="15" fill="currentColor"/>'
  };
  function naca(code) {
    const s = String(code).replace(/\D/g, '').padStart(4, '0').slice(-4), m = +s[0] / 100, p = +s[1] / 10, t = +s.slice(2) / 100 || .12, U = [], L = [];
    for (let k = 0; k <= 60; k++) { const x = (1 - Math.cos(Math.PI * k / 60)) / 2, yt = 5 * t * (.2969 * Math.sqrt(x) - .126 * x - .3516 * x * x + .2843 * x ** 3 - .1036 * x ** 4);
      let yc = 0, dy = 0; if (m > 0 && p > 0) { if (x < p) { yc = m / p / p * (2 * p * x - x * x); dy = 2 * m / p / p * (p - x); } else { yc = m / (1 - p) ** 2 * (1 - 2 * p + 2 * p * x - x * x); dy = 2 * m / (1 - p) ** 2 * (p - x); } }
      const th = Math.atan(dy); U.push([x - yt * Math.sin(th), yc + yt * Math.cos(th)]); L.push([x + yt * Math.sin(th), yc - yt * Math.cos(th)]); }
    return { U, L };
  }
  const circ = (cx, cy, rx, ry, n = 48) => Array.from({ length: n }, (_, k) => [cx + rx * Math.cos(k / n * 6.2832), cy + ry * Math.sin(k / n * 6.2832)]);
  const box = (w, h, cx = 0, cy = 0) => [[cx - w / 2, cy - h / 2], [cx + w / 2, cy - h / 2], [cx + w / 2, cy + h / 2], [cx - w / 2, cy + h / 2]];
  /* local shapes, unit size, y up, flow from the left */
  function local(sh) {
    switch (sh.type) {
      case 'airfoil': { const { U, L } = naca(sh.naca || '2412'); return [[...U.map(p => [p[0] - .5, p[1]]), ...L.reverse().slice(1, -1).map(p => [p[0] - .5, p[1]])]]; }
      case 'cylinder': return [circ(0, 0, .5, .5)];
      case 'ellipse': return [circ(0, 0, .5, .5 / (sh.ar || 3))];
      case 'rect': return [box(1, 1 / (sh.ar || 1))];
      case 'plate': return [box(1, Math.max(.035, 2.4 / (sh.s * NY)))];
      case 'wedge': return [[[-.5, 0], [.5, .5 / (sh.ar || 2)], [.5, -.5 / (sh.ar || 2)]]];
      case 'car': return [[[-.5, -.08], [-.5, .03], [-.44, .07], [-.24, .09], [-.12, .21], [.1, .21], [.24, .1], [.44, .07], [.5, .02], [.5, -.08]], circ(-.29, -.09, .075, .075, 24), circ(.3, -.09, .075, .075, 24)];
      case 'rocket': return [[[-.5, 0], [-.44, .045], [-.34, .07], [-.24, .075], [.34, .075], [.5, .2], [.5, .075], [.52, .075], [.52, -.075], [.5, -.075], [.5, -.2], [.34, -.075], [-.24, -.075], [-.34, -.07], [-.44, -.045]]];
      case 'building': return [box(1 / (sh.ar || 3), 1)];
      case 'poly': return [sh.pts || []];
      default: return [];
    }
  }
  function world(sh) { /* grid cells, y down */ const S = sh.s * NY, r = -(sh.a || 0) * Math.PI / 180, c = Math.cos(r), s = Math.sin(r), X = sh.x * NX, Y = sh.y * NY;
    return local(sh).map(poly => poly.map(([x, y]) => [X + (x * c - y * s) * S, Y - (x * s + y * c) * S])); }

  /* ---------- state ---------- */
  let shapes = [], strokes = [], sel = null, tool = 'select', mode = 0, Re = 150, refMode = 'auto', uid = 1, poly = null;
  const BMP = {}; /* id -> mask canvas for uploaded sketches */
  const hist = [];
  const snap = () => JSON.stringify({ shapes, strokes, Re });
  function push() { hist.push(snap()); if (hist.length > 60) hist.shift(); }
  function restore(js) { const o = JSON.parse(js); shapes = o.shapes || []; strokes = o.strokes || []; Re = o.Re || Re; sel = null; shapes.forEach(s => { uid = Math.max(uid, s.id + 1); if (s.type === 'bitmap' && s.img && !BMP[s.id]) loadBitmap(s); }); syncRe(); changed(); editor(); }

  /* ---------- mask ---------- */
  const mk = document.createElement('canvas'); mk.width = NX; mk.height = NY; const mg = mk.getContext('2d', { willReadFrequently: true });
  let stats = { cells: 0, h: 0, w: 0, x0: 0 }, dirty = true;
  function raster() {
    mg.setTransform(1, 0, 0, 1, 0, 0); mg.fillStyle = '#000'; mg.fillRect(0, 0, NX, NY); mg.fillStyle = '#fff'; mg.strokeStyle = '#fff';
    shapes.forEach(sh => { if (sh.type === 'bitmap') { const b = BMP[sh.id]; if (!b) return; const S = sh.s * NY, w = S * b.width / b.height; mg.save(); mg.translate(sh.x * NX, sh.y * NY); mg.rotate((sh.a || 0) * Math.PI / 180); mg.drawImage(b, -w / 2, -S / 2, w, S); mg.restore(); return; }
      mg.beginPath(); world(sh).forEach(p => { p.forEach((v, i) => i ? mg.lineTo(v[0], v[1]) : mg.moveTo(v[0], v[1])); mg.closePath(); }); mg.fill(); });
    strokes.forEach(st => { mg.strokeStyle = st.e ? '#000' : '#fff'; mg.fillStyle = mg.strokeStyle; mg.lineWidth = st.r * NY * 2; mg.lineCap = mg.lineJoin = 'round'; mg.beginPath();
      st.p.forEach((v, i) => i ? mg.lineTo(v[0] * NX, v[1] * NY) : mg.moveTo(v[0] * NX, v[1] * NY)); if (st.p.length === 1) { mg.arc(st.p[0][0] * NX, st.p[0][1] * NY, st.r * NY, 0, 7); mg.fill(); } else mg.stroke(); });
    /* keep the inlet and outlet clear */
    mg.fillStyle = '#000'; mg.fillRect(0, 0, 4, NY); mg.fillRect(NX - 4, 0, 4, NY);
    const d = mg.getImageData(0, 0, NX, NY).data; let n = 0, x0 = NX, x1 = -1, y0 = NY, y1 = -1;
    for (let y = 0; y < NY; y++) for (let x = 0; x < NX; x++) if (d[(y * NX + x) * 4] > 127) { n++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    stats = { cells: n, h: n ? y1 - y0 + 1 : 0, w: n ? x1 - x0 + 1 : 0, x0, x1, y0, y1 };
    if (solver) solver.setMask(mk); if (SUP && eu) eu.setGeometry(euGeo()); applyRe();
  }
  function lref() {
    const one = shapes.length === 1 && !strokes.length ? shapes[0] : null, chord = one && (one.type === 'airfoil' || one.type === 'plate');
    let L, how; if (refMode === 'c' || (refMode === 'auto' && chord)) { L = chord ? one.s * NY : stats.w; how = chord ? 'chord' : 'length along the flow'; } else { L = stats.h; how = 'frontal height'; }
    return { L: Math.max(2, L || 2), how };
  }
  function applyRe() { if (!solver) return; const r = lref(); solver.setRe(Re, r.L); $('refNote').textContent = `${r.how}: ${f(r.L, 0)} cells`; }

  /* ---------- solver ---------- */
  let solver = null;
  try { solver = new VCFD.Solver(glc, NX, NY); } catch (e) { console.warn(e); $('nogl').style.display = 'flex'; $('hud').style.opacity = .4; }
  /* ---------- supersonic mode: compressible Euler solver on its own canvas ---------- */
  const gl2 = $('gl2'); let SUP = false, eu = null, euM = 2, EU = null, euRead = 0, euSpf = 4, euMax = 1, euFace = null, euT = [];
  const SUPMODE = [2, 0, 4, 1], LOWLAB = ['Smoke', 'Speed', 'Swirl', 'Pressure'], SUPLAB = ['Schlieren', 'Mach', 'Density', 'Pressure'];
  const pitot = M => Math.pow(1.2 * M * M, 3.5) * Math.pow(2.4 / (2.8 * M * M - 0.4), 2.5);
  function euGeo() {
    if (!strokes.length && shapes.length && shapes.every(sh => sh.type !== 'bitmap')) { const P = []; shapes.forEach(sh => world(sh).forEach(q => P.push(q.map(v => [v[0], NY - v[1]])))); return VEuler.geometry(NX, NY, P); }
    const d = mg.getImageData(0, 0, NX, NY).data, m = new Uint8Array(NX * NY);
    for (let y = 0; y < NY; y++) for (let x = 0; x < NX; x++) m[(NY - 1 - y) * NX + x] = d[(y * NX + x) * 4] > 127 ? 1 : 0;
    return VEuler.maskGeometry(NX, NY, m);
  }
  function euStart() { if (!eu) { try { eu = VEuler.create(gl2, { nx: NX, ny: NY, cfl: 0.8, schlieren: 7 }); } catch (e) { console.warn(e); return false; } }
    eu.setMach(euM); eu.setEdges(0, 2); eu.setAxi(false); eu.setBack(0, 0, -1); eu.setGeometry(euGeo()); eu.reset(); H = []; EU = null; return true; }
  const euCross = () => NX / (euM * 0.8 / (2 * Math.sqrt(1.4 * (2.5 + 0.5 * euM * euM))));
  function euForces() { EU = eu.read(); const sol = eu.solid(), pinf = 1 / 1.4; let fx = 0, fy = 0, pm = 0, fs = 0, fn = 0;
    const one = shapes.length === 1 && !strokes.length ? shapes[0] : null, xa = stats.x0 + 0.15 * stats.w, xb = stats.x1 - 0.15 * stats.w;
    for (let j = 1; j < NY - 1; j++) for (let i = 1; i < NX - 1; i++) { const k = j * NX + i; if (sol[k]) continue; const a = sol[k + 1], b = sol[k - 1], c = sol[k + NX], d = sol[k - NX]; if (!(a || b || c || d)) continue;
      const p = eu.prim(EU, k * 4)[3]; if (a) fx += p - pinf; if (b) fx -= p - pinf; if (c) fy += p - pinf; if (d) fy -= p - pinf; if (p > pm) pm = p;
      if (one && one.type === 'wedge' && i > xa && i < xb && (c || d)) { fs += p; fn++; } }
    const q = 0.5 * euM * euM, L = lref().L; euMax = pm * 1.4; euFace = fn ? fs / fn * 1.4 : null; return [fx / q / L, fy / q / L]; }
  function euRange() { const m = SUPMODE[mode]; if (m === 0) return [0, euM * 1.1]; if (m === 1) return [0.4, pitot(euM) * 0.95]; if (m === 4) { const r = 2.4 * euM * euM / (0.4 * euM * euM + 2); return [0.4, r * 1.15]; } return [0, 1]; }
  function setRegime(r, M) { if (M) euM = M; $('mach').value = euM; $('vMach').textContent = f(euM, 2);
    if (r && !euStart()) { $('status').textContent = 'Supersonic mode needs WebGL 2 with float textures, which this browser does not offer.'; r = 0; }
    SUP = !!r; gl2.hidden = !SUP; glc.hidden = SUP; $('reBox').hidden = SUP; $('machBox').hidden = !SUP;
    $('regime').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.r === (SUP ? 1 : 0))));
    $('views').querySelectorAll('button').forEach((b, i) => b.textContent = (SUP ? SUPLAB : LOWLAB)[i]);
    $('hRe').previousSibling.textContent = SUP ? 'Mach' : 'Reynolds'; $('hSt').previousSibling.textContent = SUP ? 'Max p/p∞' : 'Strouhal';
    H = []; settleAt = SUP ? 0 : (solver ? solver.steps : 0); legend(); panel(); kick(); }
  $('regime').querySelectorAll('button').forEach(b => b.onclick = () => setRegime(+b.dataset.r));
  $('mach').addEventListener('input', () => { euM = +$('mach').value; $('vMach').textContent = f(euM, 2); });
  $('mach').addEventListener('change', () => { if (eu && SUP) { eu.setMach(euM); eu.reset(); H = []; legend(); } });
  function sizeGL() { const r = glc.getBoundingClientRect().width ? glc.getBoundingClientRect() : gl2.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1), w = Math.min(2000, Math.round(r.width * dpr)), h = Math.round(w * NY / NX);
    if (glc.width !== w) { glc.width = w; glc.height = h; } if (gl2.width !== w) { gl2.width = w; gl2.height = h; } ov.width = Math.round(r.width * dpr); ov.height = Math.round(r.height * dpr); }
  new ResizeObserver(sizeGL).observe($('cvw')); sizeGL();

  /* ---------- history of coefficients ---------- */
  let H = [], settleAt = 0;
  function changed() { dirty = true; settleAt = solver ? solver.steps : 0; H = []; }
  const settleSteps = () => Math.round(NX / 0.08 * 0.7);
  function results() {
    const s0 = settleAt + settleSteps(), good = H.filter(h => h[0] >= s0), use = good.length > 20 ? good : H.slice(-40), r = lref();
    if (!use.length) return null; const cd = use.reduce((a, h) => a + h[1], 0) / use.length, cl = use.reduce((a, h) => a + h[2], 0) / use.length;
    let st = null, amp = 0; if (good.length > 60) { const c = good.map(h => h[2] - cl); amp = (Math.max(...c) - Math.min(...c)) / 2; const z = []; for (let i = 1; i < c.length; i++) if (c[i - 1] < 0 && c[i] >= 0) z.push(good[i][0]);
      if (z.length >= 3 && amp > .05) { const T = (z[z.length - 1] - z[0]) / (z.length - 1); st = stats.h / (0.08 * T); } }
    return { cd, cl, st, amp, settled: good.length > 20, L: r.L, how: r.how };
  }

  /* ---------- main loop ---------- */
  let running = true, spf = 4, lastT = 0, frame = 0, tick = 0, ftimes = [], vis = true;
  new IntersectionObserver(e => { vis = e[0].isIntersecting; if (vis) kick(); }).observe($('cvw'));
  let looping = false; function kick() { if (!looping) { looping = true; requestAnimationFrame(loop); } }
  function loop(ts) {
    if (!vis || document.hidden) { looping = false; return; }
    if (dirty) { dirty = false; raster(); }
    if (SUP && eu) {
      if (running) { eu.run(RM ? Math.min(euSpf, 2) : euSpf); if (ts - euRead > 350) { euRead = ts; const c = euForces(); H.push([eu.steps, c[0], c[1]]); if (H.length > 1500) H.shift(); }
        if (lastT) { euT.push(ts - lastT); if (euT.length > 20) { const m = euT.reduce((a, b) => a + b) / euT.length; euT = []; if (m < 18 && euSpf < 40) euSpf += 2; else if (m > 24 && euSpf > 1) euSpf = Math.max(1, euSpf - 2); } } }
      lastT = ts; eu.render(SUPMODE[mode], ...euRange());
    } else if (solver) {
      if (running) { const n = RM ? Math.min(spf, 2) : spf; solver.step(n); solver.advect(n);
        if (++frame % 3 === 0) { const F = solver.forces(), qd = .5 * solver.U0 * solver.U0 * lref().L, ramp = Math.min(1, solver.steps / 600); if (ramp >= 1) { H.push([solver.steps, F.fx / qd, F.fy / qd]); if (H.length > 1500) H.shift(); } }
        /* adapt the work per frame to the device */
        if (lastT) { ftimes.push(ts - lastT); if (ftimes.length > 20) { const m = ftimes.reduce((a, b) => a + b) / ftimes.length; ftimes = []; if (m < 18 && spf < 40) spf += 2; else if (m > 24 && spf > 1) spf = Math.max(1, spf - 2); } } }
      lastT = ts; solver.draw(mode);
    }
    overlay(); if (++tick % 10 === 0) panel();
    requestAnimationFrame(loop);
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { lastT = 0; kick(); } });

  /* ---------- overlay: outlines, handles, brush, polygon ---------- */
  const k = () => ov.width / NX; /* screen px per cell */
  function handles(sh) { const S = sh.s * NY, r = -(sh.a || 0) * Math.PI / 180, c = Math.cos(r), s = Math.sin(r), X = sh.x * NX, Y = sh.y * NY, P = (x, y) => [X + (x * c - y * s) * S, Y - (x * s + y * c) * S];
    const ext = bounds(sh); return { rot: P(0, ext.top + .18), scl: P(ext.right + .08, ext.bottom - .08), c: [X, Y] }; }
  function bounds(sh) { if (sh.type === 'bitmap') { const b = BMP[sh.id], w = b ? .5 * b.width / b.height : .5; return { top: .5, bottom: -.5, right: w }; }
    let t = -1, b = 1, r = -1; local(sh).forEach(p => p.forEach(([x, y]) => { t = Math.max(t, y); b = Math.min(b, y); r = Math.max(r, x); })); return { top: t, bottom: b, right: r }; }
  let hover = null, cursor = null;
  function overlay() {
    const K = k(); og.setTransform(1, 0, 0, 1, 0, 0); og.clearRect(0, 0, ov.width, ov.height); og.setTransform(K, 0, 0, K, 0, 0);
    if (!solver) { og.drawImage(mk, 0, 0); }
    if (tool === 'select') shapes.forEach(sh => { if (sh.type === 'bitmap') return; og.strokeStyle = sh === sel ? '#FFC56E' : (sh === hover ? 'rgba(255,255,255,.6)' : 'rgba(255,255,255,.0)'); og.lineWidth = 1.6 / K * (sh === sel ? 1.4 : 1); og.setLineDash(sh === sel ? [5 / K, 4 / K] : []);
      og.beginPath(); world(sh).forEach(p => { p.forEach((v, i) => i ? og.lineTo(v[0], v[1]) : og.moveTo(v[0], v[1])); og.closePath(); }); og.stroke(); og.setLineDash([]); });
    if (sel && tool === 'select') { const h = handles(sel); og.strokeStyle = 'rgba(255,197,110,.6)'; og.lineWidth = 1 / K; og.beginPath(); og.moveTo(h.c[0], h.c[1]); og.lineTo(h.rot[0], h.rot[1]); og.stroke();
      og.fillStyle = '#FFC56E'; og.beginPath(); og.arc(h.rot[0], h.rot[1], 6 / K, 0, 7); og.fill(); og.fillRect(h.scl[0] - 5 / K, h.scl[1] - 5 / K, 10 / K, 10 / K); og.strokeStyle = '#0F2236'; og.lineWidth = 1.5 / K; og.strokeRect(h.scl[0] - 5 / K, h.scl[1] - 5 / K, 10 / K, 10 / K); }
    if ((tool === 'draw' || tool === 'erase') && cursor) { og.strokeStyle = tool === 'erase' ? '#FF6B57' : '#FFC56E'; og.lineWidth = 1.2 / K; og.beginPath(); og.arc(cursor[0], cursor[1], brushR() * NY, 0, 7); og.stroke(); }
    if (poly && poly.length) { og.strokeStyle = '#FFC56E'; og.fillStyle = 'rgba(255,197,110,.2)'; og.lineWidth = 1.6 / K; og.beginPath(); poly.forEach((v, i) => i ? og.lineTo(v[0], v[1]) : og.moveTo(v[0], v[1])); if (cursor) og.lineTo(cursor[0], cursor[1]); og.stroke();
      og.fillStyle = '#FFC56E'; poly.forEach((v, i) => { og.beginPath(); og.arc(v[0], v[1], (i ? 3 : 5) / K, 0, 7); og.fill(); }); }
  }
  const brushR = () => (+$('brush').value) * 1.5 / NY;

  /* ---------- pointer ---------- */
  function gpt(e) { const r = ov.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * NX, (e.clientY - r.top) / r.height * NY]; }
  function inPoly(p, P) { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > p[1]) !== (P[j][1] > p[1]) && p[0] < (P[j][0] - P[i][0]) * (p[1] - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; }
  function hit(p) { for (let i = shapes.length - 1; i >= 0; i--) { const sh = shapes[i]; if (sh.type === 'bitmap') { const b = BMP[sh.id]; if (!b) continue; const S = sh.s * NY, w = S * b.width / b.height; if (Math.abs(p[0] - sh.x * NX) < w / 2 && Math.abs(p[1] - sh.y * NY) < S / 2) return sh; continue; }
      const pad = 3; if (world(sh).some(P => inPoly(p, P) || P.some(v => Math.hypot(v[0] - p[0], v[1] - p[1]) < pad))) return sh; } return null; }
  let drag = null;
  ov.addEventListener('pointerdown', e => {
    const p = gpt(e); ov.setPointerCapture(e.pointerId);
    if (tool === 'select') { const tol = 12 / k();
      if (sel) { const h = handles(sel); if (Math.hypot(p[0] - h.rot[0], p[1] - h.rot[1]) < tol) { push(); drag = { m: 'rot' }; return; } if (Math.hypot(p[0] - h.scl[0], p[1] - h.scl[1]) < tol) { push(); drag = { m: 'scl', d0: Math.hypot(p[0] - h.c[0], p[1] - h.c[1]), s0: sel.s }; return; } }
      const s = hit(p); sel = s; editor(); if (s) { push(); drag = { m: 'move', dx: s.x * NX - p[0], dy: s.y * NY - p[1] }; ov.classList.add('move'); } return; }
    if (tool === 'draw' || tool === 'erase') { push(); const st = { p: [[p[0] / NX, p[1] / NY]], r: +brushR().toFixed(4), e: tool === 'erase' ? 1 : 0 }; strokes.push(st); drag = { m: 'stroke', st }; changed(); return; }
    if (tool === 'poly') { if (!poly) poly = []; if (poly.length > 2 && Math.hypot(p[0] - poly[0][0], p[1] - poly[0][1]) < 10 / k()) { finishPoly(); return; } poly.push(p); }
  });
  ov.addEventListener('pointermove', e => {
    const p = gpt(e); cursor = p;
    if (!drag) { if (tool === 'select') { const h = hit(p); if (h !== hover) hover = h; ov.classList.toggle('move', !!h); probe(e, p, !h); } else $('tip').style.display = 'none'; return; }
    $('tip').style.display = 'none';
    if (drag.m === 'move') { sel.x = Math.min(.97, Math.max(.03, (p[0] + drag.dx) / NX)); sel.y = Math.min(.98, Math.max(.02, (p[1] + drag.dy) / NY)); changed(); editor(true); }
    else if (drag.m === 'rot') { const a = Math.atan2(p[0] - sel.x * NX, -(p[1] - sel.y * NY)) * 180 / Math.PI; sel.a = Math.round(-a); if (sel.a > 180) sel.a -= 360; if (sel.a < -180) sel.a += 360; changed(); editor(true); }
    else if (drag.m === 'scl') { const d = Math.hypot(p[0] - sel.x * NX, p[1] - sel.y * NY); sel.s = Math.min(.95, Math.max(.03, drag.s0 * d / Math.max(1, drag.d0))); changed(); editor(true); }
    else if (drag.m === 'stroke') { const l = drag.st.p[drag.st.p.length - 1], np = [p[0] / NX, p[1] / NY]; if (Math.hypot((np[0] - l[0]) * NX, (np[1] - l[1]) * NY) > 1.2) { drag.st.p.push([+np[0].toFixed(4), +np[1].toFixed(4)]); changed(); } }
  });
  const up = () => { if (drag) { drag = null; ov.classList.remove('move'); save(); } };
  ov.addEventListener('pointerup', up); ov.addEventListener('pointercancel', up);
  ov.addEventListener('pointerleave', () => { cursor = null; hover = null; $('tip').style.display = 'none'; });
  ov.addEventListener('dblclick', () => { if (tool === 'poly' && poly && poly.length > 2) finishPoly(); });
  function finishPoly() { if (!poly || poly.length < 3) { poly = null; return; } push(); const cx = poly.reduce((a, v) => a + v[0], 0) / poly.length, cy = poly.reduce((a, v) => a + v[1], 0) / poly.length;
    let ext = 1; poly.forEach(v => ext = Math.max(ext, Math.abs(v[0] - cx), Math.abs(v[1] - cy))); const S = ext * 2;
    const sh = { id: uid++, type: 'poly', x: cx / NX, y: cy / NY, s: S / NY, a: 0, pts: poly.map(v => [+((v[0] - cx) / S).toFixed(4), +(-(v[1] - cy) / S).toFixed(4)]) };
    shapes.push(sh); poly = null; setTool('select'); sel = sh; changed(); editor(); save(); }
  function probe(e, p, show) { const t = $('tip');
    if (SUP) { if (!EU || !show) { t.style.display = 'none'; return; } const x = Math.floor(p[0]), y = NY - 1 - Math.floor(p[1]); if (x < 0 || y < 0 || x >= NX || y >= NY || eu.solid()[y * NX + x]) { t.style.display = 'none'; return; }
      const w = eu.prim(EU, (y * NX + x) * 4), M = Math.hypot(w[1], w[2]) / Math.sqrt(1.4 * w[3] / w[0]), r = ov.getBoundingClientRect();
      t.style.left = (e.clientX - r.left) + 'px'; t.style.top = (e.clientY - r.top) + 'px'; t.textContent = `Mach ${f(M, 2)} · p/p∞ ${f(w[3] * 1.4, 2)} · ρ/ρ∞ ${f(w[0], 2)}`; t.style.display = 'block'; return; }
    if (!solver || !show) { t.style.display = 'none'; return; } const x = Math.floor(p[0]), y = Math.floor(p[1]); if (x < 0 || y < 0 || x >= NX || y >= NY) return;
    if (mg.getImageData(x, y, 1, 1).data[0] > 127) { t.style.display = 'none'; return; } const v = solver.probe(x, y), U = solver.U0, sp = Math.hypot(v.ux, v.uy) / U, cp = (v.rho - 1) / 3 / (.5 * U * U);
    const r = ov.getBoundingClientRect(); t.style.left = (e.clientX - r.left) + 'px'; t.style.top = (e.clientY - r.top) + 'px'; t.textContent = `speed ${f(sp, 2)} × free stream · Cp ${f(cp, 2)}`; t.style.display = 'block'; }
  addEventListener('keydown', e => { if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); undo(); }
    else if ((e.key === 'Delete' || e.key === 'Backspace') && sel) { e.preventDefault(); del(); }
    else if (e.key === 'Enter' && poly) finishPoly(); else if (e.key === 'Escape') { poly = null; sel = null; editor(); } });

  /* ---------- tools and buttons ---------- */
  function setTool(t) { tool = t; poly = null; $('bar').querySelectorAll('[data-t]').forEach(b => b.classList.toggle('on', b.dataset.t === t)); ov.classList.toggle('sel', t === 'select'); if (t !== 'select') { sel = null; editor(); } }
  $('bar').querySelectorAll('[data-t]').forEach(b => b.onclick = () => setTool(b.dataset.t));
  function undo() { if (!hist.length) return; restore(hist.pop()); save(); }
  function del() { if (!sel) return; push(); shapes = shapes.filter(s => s !== sel); sel = null; changed(); editor(); save(); }
  $('undo').onclick = undo;
  $('clear').onclick = () => { push(); shapes = []; strokes = []; sel = null; changed(); editor(); save(); toast('Cleared. Undo brings it back.'); };
  $('play').onclick = () => { running = !running; $('play').textContent = running ? 'Pause' : 'Play'; $('play').classList.toggle('on', !running); };
  $('restart').onclick = () => { if (solver) { solver.reset(); changed(); } };
  $('views').querySelectorAll('button').forEach(b => b.onclick = () => { mode = +b.dataset.m; $('views').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); legend(); });
  function legend() { const L = $('legend');
    if (SUP) { const m = SUPMODE[mode]; if (m === 2) { L.style.display = 'none'; return; } L.style.display = 'block'; const r = euRange();
      $('lgT').textContent = m === 0 ? 'Mach number' : m === 1 ? 'Pressure p/p∞' : 'Density ρ/ρ∞'; $('lgBar').style.background = 'linear-gradient(90deg,#09172F,#1A54AD,#33ADDB,#9EE6BD,#FCD65C,#F78038,#CC2E29)'; $('lg0').textContent = f(r[0], 1); $('lg1').textContent = f(r[1], 1); return; }
    if (!mode) { L.style.display = 'none'; return; } L.style.display = 'block';
    const g = [['Speed', 'linear-gradient(90deg,#0A1F3B,#1F5E99,#2E8FE0,#7DE3C3,#FFC56E,#E0452E)', 'still', 'free stream → 1.6×'], ['Swirl (vorticity)', 'linear-gradient(90deg,#2E8FE0,#08142A,#F07A3D)', 'clockwise', 'anticlockwise'], ['Pressure Cp', 'linear-gradient(90deg,#2E8FE0,#08142A,#F07A3D)', 'suction', 'high pressure']][mode - 1];
    $('lgT').textContent = g[0]; $('lgBar').style.background = g[1]; $('lg0').textContent = g[2]; $('lg1').textContent = g[3]; }

  /* ---------- library ---------- */
  $('lib').innerHTML = Object.keys(ICON).map(t => `<button type="button" data-k="${t}"><svg viewBox="0 0 46 26">${ICON[t]}</svg>${TYPES[t].name}</button>`).join('');
  $('lib').querySelectorAll('button').forEach(b => b.onclick = () => add(b.dataset.k));
  function add(type, o = {}) { push(); const d = TYPES[type]; const sh = Object.assign({ id: uid++, type, x: .28, y: type === 'building' ? .5 + (d.s / 2) - .001 : .5, s: d.s, a: d.a || 0, ar: d.ar }, type === 'airfoil' ? { naca: '2412' } : {}, o);
    if (type === 'building') sh.y = 1 - sh.s / 2; shapes.push(sh); sel = sh; setTool('select'); changed(); editor(); save(); return sh; }

  /* ---------- selected shape editor ---------- */
  function editor(live) {
    const B = $('selbox'); if (!sel) { B.innerHTML = '<p class="empty">Add a shape, or tap one in the flow to edit it. Drag to move it, the round handle rotates and the square handle resizes.</p>'; return; }
    const sz = Math.round(sel.s * NY), r = lref();
    if (live && B.dataset.id == sel.id) { const set = (id, v, t) => { const e = $(id); if (e && document.activeElement !== e) e.value = v; const l = $(id + 'v'); if (l) l.textContent = t; };
      set('eS', sz, sz + ' cells'); set('eA', sel.a || 0, (sel.a || 0) + '°'); return; }
    B.dataset.id = sel.id; const nm = TYPES[sel.type].name;
    let h = `<div class="hd">${nm}<span><button type="button" class="mini" id="eDup">Duplicate</button><button type="button" class="mini" id="eDel">Delete</button></span></div>`;
    if (sel.type === 'airfoil') h += `<div class="row"><label for="eN">NACA 4-digit<small>e.g. 0012, 2412, 4415</small></label><input id="eN" value="${sel.naca}" maxlength="4" inputmode="numeric"></div>`;
    h += `<div class="sl"><label for="eS">${sel.type === 'airfoil' || sel.type === 'plate' ? 'Chord' : 'Size'} <b id="eSv">${sz} cells</b></label><input type="range" id="eS" min="6" max="${Math.round(NY * .9)}" value="${sz}"></div>`;
    h += `<div class="sl"><label for="eA">${sel.type === 'airfoil' || sel.type === 'plate' ? 'Angle of attack' : 'Angle'} <b id="eAv">${sel.a || 0}°</b></label><input type="range" id="eA" min="-90" max="90" value="${sel.a || 0}"></div>`;
    if (['ellipse', 'rect', 'wedge', 'building'].includes(sel.type)) h += `<div class="sl"><label for="eR">Slenderness <b id="eRv">${f(sel.ar, 1)}</b></label><input type="range" id="eR" min="0.3" max="8" step="0.1" value="${sel.ar}"></div>`;
    B.innerHTML = h;
    $('eDel').onclick = del; $('eDup').onclick = () => { const c = JSON.parse(JSON.stringify(sel)); c.id = uid++; c.y = Math.min(.9, c.y + .08); c.x = Math.min(.9, c.x + .08); if (sel.type === 'bitmap') BMP[c.id] = BMP[sel.id]; push(); shapes.push(c); sel = c; changed(); editor(); save(); };
    const bind = (id, fn) => { const e = $(id); if (!e) return; e.addEventListener('pointerdown', push); e.addEventListener('input', () => { fn(e.value); changed(); editor(true); }); e.addEventListener('change', save); };
    bind('eS', v => sel.s = v / NY); bind('eA', v => sel.a = +v); bind('eR', v => { sel.ar = +v; $('eRv').textContent = f(+v, 1); });
    const n = $('eN'); if (n) n.addEventListener('input', () => { if (/^\d{4}$/.test(n.value) && +n.value.slice(2) > 0) { push(); sel.naca = n.value; changed(); save(); } });
  }

  /* ---------- Reynolds number ---------- */
  const reFrom = v => Math.round(10 * Math.pow(500, v / 1000)), reTo = R => Math.round(1000 * Math.log(R / 10) / Math.log(500));
  function syncRe() { $('re').value = reTo(Re); $('vRe').textContent = fRe(Re); applyRe(); }
  $('re').addEventListener('input', () => { Re = reFrom(+$('re').value); $('vRe').textContent = fRe(Re); applyRe(); H = []; settleAt = solver ? solver.steps : 0; real(); });
  $('re').addEventListener('change', save);
  $('ref').onchange = () => { refMode = $('ref').value; applyRe(); H = []; settleAt = solver ? solver.steps : 0; };
  function real() { const nu = +$('fluid').value, L = +$('Lm').value, V = +$('Vm').value, Rr = V * L / nu, need = Re * nu / Math.max(1e-9, L), fl = $('fluid').selectedOptions[0].textContent;
    $('realTxt').innerHTML = `Your object: Re = <b>${isFinite(Rr) ? fRe(Rr) : '–'}</b>. The flow on screen (Re ${fRe(Re)}) matches a ${f(L * 100, 1)} cm object in ${fl.toLowerCase()} at ${need < .01 ? f(need * 1000, 2) + ' mm/s' : f(need, need < 1 ? 3 : 1) + ' m/s'}.${Rr > 5000 ? ' Real flows above about Re 5,000 are turbulent in three dimensions; the studio shows the trend, not the exact numbers.' : ''}`; }
  ['fluid', 'Lm', 'Vm'].forEach(id => $(id).addEventListener('input', real));
  $('useRe').onclick = () => { const Rr = (+$('Vm').value) * (+$('Lm').value) / (+$('fluid').value); if (!isFinite(Rr) || Rr <= 0) return; Re = Math.min(5000, Math.max(10, Math.round(Rr))); syncRe(); H = []; settleAt = solver ? solver.steps : 0; real(); save(); toast(Rr > 5000 ? 'Set to Re 5,000, the highest the studio runs' : 'Reynolds number set'); };

  /* ---------- results panel and chart ---------- */
  function supPanel() { const st = $('status'), n = eu ? eu.steps : 0, cr = euCross(), settled = n > 2.5 * cr; $('hRe').textContent = f(euM, 2);
    st.textContent = !running ? 'Paused' : !settled ? 'Shock waves forming…' : `Running · ${f(n, 0)} steps`;
    if (!stats.cells) { $('hCd').textContent = $('hCl').textContent = $('hSt').textContent = '–'; $('out').innerHTML = cell('Add a shape', '–', 'pick one from the library or draw'); $('why').textContent = 'Nothing in the stream yet. Add a wedge, a cylinder or a rocket to see shock waves.'; chart(); return; }
    const D = H.slice(-10); if (!D.length) { chart(); return; }
    const cd = D.reduce((a, h) => a + h[1], 0) / D.length, cl = D.reduce((a, h) => a + h[2], 0) / D.length, ld = Math.abs(cd) > 1e-6 ? cl / cd : null;
    $('hud').style.opacity = settled ? 1 : .55; $('hCd').textContent = f(cd, 3); $('hCl').textContent = f(cl, 3); $('hSt').textContent = f(euMax, 2);
    $('out').innerHTML = cell('Wave drag C<sub>D</sub>', f(cd, 3), 'pressure drag, no friction') + cell('Lift coefficient C<sub>L</sub>', f(cl, 3), settled ? 'time average' : 'settling') + cell('Lift-to-drag L/D', ld != null ? f(ld, 2) : '–', '') +
      cell('Mach number', f(euM, 2), 'free stream') + cell('Highest surface pressure', f(euMax, 2) + ' p∞', 'usually at the nose') + cell('Behind a normal shock', f(pitot(euM), 2) + ' p∞', 'pitot pressure, the upper limit');
    const one = shapes.length === 1 && !strokes.length ? shapes[0] : null; let w;
    if (one && one.type === 'wedge' && Math.abs(one.a || 0) < 0.5 && window.VInlet) { const th = Math.atan(0.5 / (one.ar || 2)) * 180 / Math.PI, o = VInlet.oblique(euM, th);
      w = o ? `This wedge turns the flow by ${f(th, 1)}°, so an <b>attached oblique shock</b> forms at its tip. Exact theory: shock angle ${f(o.beta, 1)}°, pressure on the faces ${f(o.p, 3)} p∞, Mach ${f(o.M2, 2)} behind the shock. The CFD gives ${euFace ? f(euFace, 3) + ' p∞' : '…'} on the faces${euFace && settled ? ` (${f(Math.abs(euFace / o.p - 1) * 100, 1)}% from theory)` : ''}.`
        : `At Mach ${f(euM, 2)} the flow cannot turn ${f(th, 1)}° through an attached shock (the limit is ${f(VInlet.thetaMax(euM), 1)}°), so the shock <b>detaches</b> and stands ahead of the tip as a curved bow shock. Raise the Mach number to attach it.`; }
    else w = `Supersonic flow cannot feel the body before it arrives, so it turns through <b>shock waves</b>. Sharp noses keep the shock attached and thin; blunt noses push a strong, detached <b>bow shock</b> ahead with subsonic flow behind it, which costs much more wave drag. Expansion fans appear where the surface turns away from the flow. For engine intakes, try the <a href="supersonic-inlet.html">supersonic inlet lab</a>.`;
    $('why').innerHTML = w + ' <span style="color:var(--dim)">Compressible Euler solver: inviscid, so there is no boundary layer or friction drag.</span>'; chart(); }
  function panel() {
    if (SUP) { supPanel(); return; }
    const r = results(); $('hRe').textContent = fRe(Re);
    if (!solver) return;
    const st = $('status'); const ramp = solver.steps < 600, settling = r && !r.settled;
    st.textContent = !running ? 'Paused' : ramp ? 'Starting the flow…' : settling ? 'Flow settling, numbers will steady…' : `Running · ${f(solver.steps, 0)} steps`;
    if (!stats.cells) { $('hCd').textContent = $('hCl').textContent = $('hSt').textContent = '–'; $('out').innerHTML = cell('Add a shape', '–', 'pick one from the library or draw') ; $('why').textContent = 'Nothing in the tunnel yet. Add a shape from the library, draw one with the Draw tool, or upload a sketch.'; chart(); return; }
    if (!r) { chart(); return; }
    $('hud').style.opacity = r.settled ? 1 : .55; $('hCd').textContent = f(r.cd, 3); $('hCl').textContent = f(r.cl, 3); $('hSt').textContent = r.st ? f(r.st, 3) : '–';
    const ld = Math.abs(r.cd) > 1e-6 ? r.cl / r.cd : null;
    $('out').innerHTML = cell('Drag coefficient C<sub>D</sub>', f(r.cd, 3), r.settled ? 'time average' : 'settling') + cell('Lift coefficient C<sub>L</sub>', f(r.cl, 3), r.settled ? 'time average' : 'settling') + cell('Lift-to-drag L/D', ld != null ? f(ld, 2) : '–', '') +
      cell('Strouhal number', r.st ? f(r.st, 3) : '–', r.st ? 'vortex shedding' : 'no steady shedding') + cell('Reynolds number', fRe(Re), `based on ${r.how}`) + cell('Blockage', f(stats.h / NY * 100, 0) + '%', stats.h / NY > .3 ? 'high: walls affect results' : 'share of tunnel height');
    $('why').innerHTML = explain(r); chart();
    if (r.settled && !(panel.saved > 0 && Date.now() - panel.saved < 5000)) { panel.saved = Date.now(); try { const nm = shapes.length === 1 ? (shapes[0].type === 'airfoil' ? 'NACA ' + shapes[0].naca + ' airfoil at ' + (shapes[0].a || 0) + '°' : ((n => (/^[aeiou]/.test(n) ? 'an ' : 'a ') + n)(TYPES[shapes[0].type].name.toLowerCase()))) : 'a custom 2D body';
      localStorage.setItem('vyadh_lab_flow', JSON.stringify({ t: '2D CFD study (lattice-Boltzmann)', d: `Simulated the flow around ${nm} at Reynolds number ${fRe(Re)} with a GPU lattice-Boltzmann solver\nMeasured a drag coefficient of ${f(r.cd, 3)} and lift coefficient of ${f(r.cl, 3)}${r.st ? ', with vortex shedding at Strouhal number ' + f(r.st, 3) : ''}\nVisualised vortices, pressure and velocity fields to explain the forces`, at: new Date().toISOString().slice(0, 10) })); } catch (e) { } }
  }
  const cell = (a, b, c) => `<div><span>${a}</span><b>${b}</b><small>${c}</small></div>`;
  function explain(r) {
    const one = shapes.length === 1 && !strokes.length ? shapes[0] : null;
    if (one && one.type === 'airfoil') { const a = one.a || 0; return Math.abs(a) > 14 ? `At ${a}° the flow separates from the upper surface and the wing <b>stalls</b>: lift stops growing, drag jumps and the wake becomes a row of large vortices. Switch to Swirl to see it.` : `The airfoil turns the flow downwards, so the air pushes it up: C<sub>L</sub> ${f(r.cl, 2)} at ${a}°. Faster air over the top means lower pressure there. Switch to Pressure to see the suction on the upper surface.`; }
    if (r.st) return `The wake <b>sheds vortices</b> alternately from each side (a Kármán vortex street), about ${f(r.st, 3)} × speed ÷ size times a second. This is what makes chimneys, cables and bridges vibrate in the wind.`;
    if (Re < 45) return `At this low Reynolds number viscosity dominates: the flow wraps smoothly around the body and the wake stays steady. Raise Re above about 50 to see vortex shedding.`;
    return `Drag C<sub>D</sub> ${f(r.cd, 2)}: blunt shapes leave a wide wake and have high drag; streamlined ones let the flow close smoothly behind them. Try the same frontal size as an ellipse and compare.`;
  }
  function chart() {
    const c = $('ch'), g = c.getContext('2d'), W = c.width, Hh = c.height, l = 44, rr = 12, t = 14, b = 28; g.clearRect(0, 0, W, Hh);
    g.font = '12px Archivo, system-ui'; g.fillStyle = '#5B6B7C'; if (H.length < 3) { g.fillText('Drag and lift will plot here as the flow develops.', l, Hh / 2); return; }
    const D = H.slice(-500), ys = D.flatMap(h => [h[1], h[2]]); let y0 = Math.min(0, ...ys), y1 = Math.max(.1, ...ys); const pd = (y1 - y0) * .1; y0 -= pd; y1 += pd;
    const s0 = D[0][0], s1 = D[D.length - 1][0] || s0 + 1, X = s => l + (s - s0) / Math.max(1, s1 - s0) * (W - l - rr), Y = v => t + (1 - (v - y0) / (y1 - y0)) * (Hh - t - b);
    g.strokeStyle = '#E3EAF2'; g.lineWidth = 1; for (let i = 0; i <= 4; i++) { const v = y0 + (y1 - y0) * i / 4; g.beginPath(); g.moveTo(l, Y(v)); g.lineTo(W - rr, Y(v)); g.stroke(); g.textAlign = 'right'; g.fillText(f(v, 2), l - 6, Y(v) + 4); }
    g.textAlign = 'left'; g.fillText('time steps →', W - 110, Hh - 8);
    const sa = settleAt + settleSteps(); if (sa > s0 && sa < s1) { g.fillStyle = 'rgba(143,170,202,.12)'; g.fillRect(l, t, X(sa) - l, Hh - t - b); }
    [[1, '#E0874A', 'C_D drag'], [2, '#1F5E99', 'C_L lift']].forEach(([i, col, nm], j) => { g.strokeStyle = col; g.lineWidth = 2; g.beginPath(); D.forEach((h, k) => k ? g.lineTo(X(h[0]), Y(h[i])) : g.moveTo(X(h[0]), Y(h[i]))); g.stroke(); g.fillStyle = col; g.fillRect(l + 8 + j * 90, Hh - 16, 14, 3); g.fillText(nm.replace('_', ''), l + 26 + j * 90, Hh - 11); });
  }

  /* ---------- uploads ---------- */
  function loadBitmap(sh) { const im = new Image(); im.onload = () => { BMP[sh.id] = toMask(im); changed(); }; im.src = sh.img; }
  function toMask(im) { const mx = 360, sc = Math.min(1, mx / Math.max(im.width, im.height)), w = Math.max(1, Math.round(im.width * sc)), h = Math.max(1, Math.round(im.height * sc)), c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.drawImage(im, 0, 0, w, h);
    const d = g.getImageData(0, 0, w, h), a = d.data; let sum = 0; for (let i = 0; i < a.length; i += 4) sum += (a[i] + a[i + 1] + a[i + 2]) / 3 * (a[i + 3] / 255) + 255 * (1 - a[i + 3] / 255);
    const mean = sum / (a.length / 4), dark = mean > 128, th = dark ? Math.min(160, mean * .75) : Math.max(96, mean * 1.25);
    for (let i = 0; i < a.length; i += 4) { const L = (a[i] + a[i + 1] + a[i + 2]) / 3 * (a[i + 3] / 255) + 255 * (1 - a[i + 3] / 255), on = dark ? L < th : L > th; a[i] = a[i + 1] = a[i + 2] = 255; a[i + 3] = on ? 255 : 0; }
    g.putImageData(d, 0, 0); return c; }
  $('upl').addEventListener('change', e => { const file = e.target.files[0]; if (!file) return; const rd = new FileReader(); rd.onload = () => { const im = new Image(); im.onload = () => {
      const c = document.createElement('canvas'), sc = Math.min(1, 480 / Math.max(im.width, im.height)); c.width = Math.round(im.width * sc); c.height = Math.round(im.height * sc); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
      push(); const sh = { id: uid++, type: 'bitmap', x: .32, y: .5, s: .45, a: 0, img: c.toDataURL('image/png') }; BMP[sh.id] = toMask(im); shapes.push(sh); sel = sh; setTool('select'); changed(); editor(); save(); toast('Sketch added. Drag to place it.'); }; im.src = rd.result; }; rd.readAsDataURL(file); e.target.value = ''; });

  /* ---------- experiments ---------- */
  const EXP = [
    ['Vortex street', () => { shapes = [{ id: uid++, type: 'cylinder', x: .2, y: .5, s: .12, a: 0 }]; Re = 150; mode = 0; }],
    ['Airfoil lift', () => { shapes = [{ id: uid++, type: 'airfoil', naca: '2412', x: .3, y: .5, s: .32, a: 6 }]; Re = 1000; mode = 3; }],
    ['Airfoil stall', () => { shapes = [{ id: uid++, type: 'airfoil', naca: '0012', x: .3, y: .5, s: .32, a: 20 }]; Re = 1000; mode = 2; }],
    ['Car', () => { shapes = [{ id: uid++, type: 'car', x: .3, y: .62, s: .55, a: 0 }]; Re = 2000; mode = 1; }],
    ['Two cylinders', () => { shapes = [{ id: uid++, type: 'cylinder', x: .18, y: .5, s: .1, a: 0 }, { id: uid++, type: 'cylinder', x: .3, y: .5, s: .1, a: 0 }]; Re = 200; mode = 2; }],
    ['City block', () => { shapes = [{ id: uid++, type: 'building', x: .25, y: .775, s: .45, a: 0, ar: 2.5 }, { id: uid++, type: 'building', x: .42, y: .85, s: .3, a: 0, ar: 1.6 }]; Re = 1500; mode = 1; }],
    ['Plate at 90°', () => { shapes = [{ id: uid++, type: 'plate', x: .25, y: .5, s: .2, a: 90 }]; Re = 500; mode = 2; }],
    ['Rocket nose', () => { shapes = [{ id: uid++, type: 'rocket', x: .35, y: .5, s: .55, a: 0 }]; Re = 2000; mode = 3; }],
    ['Supersonic wedge', () => { shapes = [{ id: uid++, type: 'wedge', x: .32, y: .5, s: .3, a: 0, ar: 2 }]; mode = 1; }, 2],
    ['Bow shock', () => { shapes = [{ id: uid++, type: 'cylinder', x: .38, y: .5, s: .16, a: 0 }]; mode = 0; }, 2.5],
    ['Rocket at Mach 2', () => { shapes = [{ id: uid++, type: 'rocket', x: .4, y: .5, s: .5, a: 0 }]; mode = 3; }, 2]];
  $('try').innerHTML = '<span style="font-size:13px;color:var(--mute);align-self:center">Try:</span>' + EXP.map((e, i) => `<button type="button" data-i="${i}">${e[0]}</button>`).join('');
  $('try').querySelectorAll('button').forEach(b => b.onclick = () => { push(); strokes = []; sel = null; const ex = EXP[b.dataset.i]; ex[1](); dirty = true; raster(); setRegime(ex[2] ? 1 : 0, ex[2]); if (SUP && eu) eu.reset(); syncRe(); setTool('select'); $('views').querySelectorAll('button').forEach(x => x.classList.toggle('on', +x.dataset.m === mode)); legend(); if (solver) solver.reset(); changed(); editor(); save(); real(); });

  /* ---------- save, share, load ---------- */
  function save() { try { const o = { shapes, strokes, Re }; let js = JSON.stringify(o); if (js.length > 2e6) js = JSON.stringify({ shapes: shapes.filter(s => s.type !== 'bitmap'), strokes, Re }); localStorage.setItem('vyadh_flow', js); } catch (e) { } }
  const b64 = s => btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), unb64 = s => decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/'))));
  $('share').onclick = () => { const o = { v: 1, Re, shapes: shapes.filter(s => s.type !== 'bitmap').map(s => Object.fromEntries(Object.entries(s).map(([k, v]) => [k, typeof v === 'number' ? +v.toFixed(4) : v]))), strokes };
    let js = JSON.stringify(o), note = ''; if (js.length > 7000) { o.strokes = []; js = JSON.stringify(o); note = ' (freehand drawing left out: too long for a link)'; } if (shapes.some(s => s.type === 'bitmap')) note += ' Uploaded sketches are not included in links.';
    const u = location.origin + location.pathname + '#d=' + b64(js); navigator.clipboard && navigator.clipboard.writeText(u).then(() => toast('Link copied' + note)); };
  function load() { const h = location.hash.match(/#d=([\w-]+)/); try { if (h) { restore(unb64(h[1])); return true; } const s = localStorage.getItem('vyadh_flow'); if (s) { const o = JSON.parse(s); if ((o.shapes || []).length || (o.strokes || []).length) { restore(s); return true; } } } catch (e) { } return false; }

  /* ---------- CAD export ---------- */
  function scaleMM() { const L = +$('Lm').value; return (isFinite(L) && L > 0 ? L * 1000 : 50) / lref().L; } /* mm per cell */
  function geom() { const out = []; shapes.forEach(sh => { if (sh.type !== 'bitmap') world(sh).forEach(p => out.push({ closed: true, p, name: TYPES[sh.type].name })); });
    strokes.filter(s => !s.e).forEach(s => out.push({ closed: false, p: s.p.map(v => [v[0] * NX, v[1] * NY]), w: s.r * NY * 2, name: 'Freehand' })); return out; }
  const dl = (txt, name, type) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type })); a.download = name; a.click(); };
  $('dxf').onclick = () => { const G = geom(); if (!G.length) return toast('Nothing to export yet'); const k = scaleMM(), cx = stats.x0 || 0, cy = NY / 2;
    let s = '0\nSECTION\n2\nHEADER\n9\n$INSUNITS\n70\n4\n0\nENDSEC\n0\nSECTION\n2\nENTITIES\n';
    G.forEach(g => { s += `0\nPOLYLINE\n8\n${g.closed ? 'BODY' : 'FREEHAND'}\n66\n1\n70\n${g.closed ? 1 : 0}\n` + (g.w ? `40\n${(g.w * k).toFixed(4)}\n41\n${(g.w * k).toFixed(4)}\n` : '');
      g.p.forEach(v => s += `0\nVERTEX\n8\n${g.closed ? 'BODY' : 'FREEHAND'}\n10\n${((v[0] - cx) * k).toFixed(4)}\n20\n${((cy - v[1]) * k).toFixed(4)}\n30\n0.0\n`); s += '0\nSEQEND\n'; });
    s += '0\nENDSEC\n0\nEOF\n'; dl(s, 'flow-studio-geometry.dxf', 'application/dxf'); toast('DXF saved (millimetres)'); };
  $('svg').onclick = () => { const G = geom(); if (!G.length) return toast('Nothing to export yet'); const k = scaleMM(), W = NX * k, Hh = NY * k;
    const body = G.map(g => g.closed ? `<path d="M${g.p.map(v => (v[0] * k).toFixed(3) + ' ' + (v[1] * k).toFixed(3)).join(' L')} Z" fill="#1F5E99"/>` : `<polyline points="${g.p.map(v => (v[0] * k).toFixed(3) + ',' + (v[1] * k).toFixed(3)).join(' ')}" fill="none" stroke="#1F5E99" stroke-width="${(g.w * k).toFixed(3)}" stroke-linecap="round" stroke-linejoin="round"/>`).join('\n');
    dl(`<svg xmlns="http://www.w3.org/2000/svg" width="${W.toFixed(2)}mm" height="${Hh.toFixed(2)}mm" viewBox="0 0 ${W.toFixed(3)} ${Hh.toFixed(3)}">\n<!-- Vyadh Flow Studio. Flow from left to right. 1 unit = 1 mm -->\n${body}\n</svg>`, 'flow-studio-geometry.svg', 'image/svg+xml'); };
  $('dat').onclick = () => { const a = (sel && sel.type === 'airfoil') ? sel : shapes.find(s => s.type === 'airfoil'); if (!a) return toast('Add an airfoil first');
    const { U, L } = naca(a.naca); const pts = [...U.slice().reverse(), ...L.slice(1)]; dl(`NACA ${a.naca}\n` + pts.map(p => ` ${p[0].toFixed(6)}  ${p[1].toFixed(6)}`).join('\n') + '\n', `naca${a.naca}.dat`, 'text/plain'); };

  /* ---------- picture, CSV, PDF ---------- */
  function picture() { const c = document.createElement('canvas'); c.width = glc.width; c.height = glc.height; const g = c.getContext('2d'); if (solver) { solver.draw(mode); g.drawImage(glc, 0, 0); } else { g.fillStyle = '#071426'; g.fillRect(0, 0, c.width, c.height); g.drawImage(mk, 0, 0, c.width, c.height); }
    g.font = `${Math.round(c.height / 22)}px Archivo, system-ui`; g.fillStyle = 'rgba(234,241,248,.75)'; g.textAlign = 'right'; g.fillText('Vyadh Flow Studio · vyadhaerospace.online', c.width - 14, c.height - 12); return c; }
  $('png').onclick = () => { const a = document.createElement('a'); a.href = picture().toDataURL('image/png'); a.download = 'flow-studio.png'; a.click(); };
  const needPro = () => { if (window.VyadhPro && VyadhPro.has('tools')) return false; $('pro').showModal(); return true; };
  $('csv').onclick = () => { if (needPro()) return; const r = lref(); dl(`Vyadh Flow Studio\nReynolds number,${Re}\nreference length (cells),${r.L}\nfree-stream speed (lattice),${solver ? solver.U0 : ''}\n\nstep,Cd,Cl\n` + H.map(h => `${h[0]},${h[1].toFixed(5)},${h[2].toFixed(5)}`).join('\n') + '\n', 'flow-studio-coefficients.csv', 'text/csv'); };
  $('pdf').onclick = async () => { if (needPro()) return; const b = $('pdf'); b.disabled = true; b.textContent = 'Preparing…';
    try { await new Promise((ok, no) => { if (window.jspdf) return ok(); const s = document.createElement('script'); s.src = 'jspdf.umd.min.js'; s.onload = ok; s.onerror = no; document.head.appendChild(s); });
      const { jsPDF } = window.jspdf, d = new jsPDF({ unit: 'mm', format: 'a4' }), r = results() || {}, keep = mode;
      d.setFillColor(7, 20, 38); d.rect(0, 0, 210, 24, 'F'); d.setTextColor(255); d.setFont('helvetica', 'bold'); d.setFontSize(14); d.text('CFD Report: 2D flow simulation', 14, 11); d.setFont('helvetica', 'normal'); d.setFontSize(9.5);
      d.text(`Reynolds number ${Re}  |  grid ${NX} x ${NY}  |  ${new Date().toLocaleDateString('en-IN')}`, 14, 18);
      const ih = 182 * NY / NX; let y = 30; const views = [[0, 'Smoke streaklines'], [2, 'Vorticity (swirl)'], [3, 'Pressure coefficient'], [1, 'Speed']];
      for (let i = 0; i < 2; i++) { mode = views[i][0]; d.setTextColor(15, 34, 54); d.setFontSize(10); d.text(views[i][1], 14, y); d.addImage(picture().toDataURL('image/jpeg', .9), 'JPEG', 14, y + 2, 182, ih); y += ih + 9; }
      d.setFont('helvetica', 'bold'); d.text('Results (time averaged)', 14, y); y += 6; d.setFont('helvetica', 'normal');
      const rows = [['Drag coefficient Cd', f(r.cd, 4)], ['Lift coefficient Cl', f(r.cl, 4)], ['Lift-to-drag ratio', Math.abs(r.cd) > 1e-6 ? f(r.cl / r.cd, 3) : '-'], ['Strouhal number', r.st ? f(r.st, 4) : 'no steady shedding'], ['Reference length', `${r.how || ''}, ${f(r.L, 0)} cells`], ['Blockage', f(stats.h / NY * 100, 1) + '% of tunnel height']];
      rows.forEach((row, i) => { if (i % 2) { d.setFillColor(244, 248, 251); d.rect(14, y - 4.5, 182, 6.5, 'F'); } d.text(row[0], 16, y); d.text(row[1], 194, y, { align: 'right' }); y += 6.5; });
      y += 3; d.setFont('helvetica', 'bold'); d.text('Geometry', 14, y); y += 6; d.setFont('helvetica', 'normal');
      shapes.forEach(sh => { d.text(`${TYPES[sh.type].name}${sh.naca ? ' NACA ' + sh.naca : ''}: size ${Math.round(sh.s * NY)} cells, angle ${sh.a || 0} deg, centre (${Math.round(sh.x * NX)}, ${Math.round(sh.y * NY)})`, 16, y); y += 5.5; });
      if (strokes.length) { d.text(`Freehand strokes: ${strokes.length}`, 16, y); y += 5.5; }
      d.addPage(); mode = views[2][0]; d.setFont('helvetica', 'bold'); d.setFontSize(10); d.text(views[2][1], 14, 16); d.addImage(picture().toDataURL('image/jpeg', .9), 'JPEG', 14, 18, 182, ih);
      let y2 = 18 + ih + 10; d.text('Drag and lift history', 14, y2); d.addImage($('ch').toDataURL('image/png'), 'PNG', 14, y2 + 2, 182, 182 * 210 / 760); y2 += 182 * 210 / 760 + 10;
      d.text('Method', 14, y2); d.setFont('helvetica', 'normal'); d.setFontSize(9); d.setTextColor(60, 78, 98);
      d.text(d.splitTextToSize(`Two-dimensional lattice-Boltzmann method (D2Q9) with BGK collision and a Smagorinsky sub-grid model (Cs = 0.14). Solid cells use halfway bounce-back (no-slip). Inlet: uniform velocity; outlet: constant pressure; top and bottom: free slip; absorbing layers at the inlet and outlet. Forces from momentum exchange, coefficients per unit span based on 0.5 rho V^2 L with L = ${r.how || 'reference length'}. Coefficients are time averages after the start-up transient. Validation: circular cylinder at Re 100 gives Strouhal number 0.17 (measured 0.165). Two-dimensional, low-Reynolds-number results: use for learning and comparing designs, not certification.`, 182), 14, y2 + 6);
      d.setFontSize(7.5); d.setTextColor(135, 150, 168); d.text('Vyadh Aerospace Flow Studio  |  vyadhaerospace.online/cfd-simulator.html', 14, 290);
      mode = keep; d.save(`CFD report - Re ${Re}.pdf`); window.VyadhFX && VyadhFX.confetti && VyadhFX.confetti(); } catch (e) { console.warn(e); }
    b.disabled = false; b.textContent = 'PDF report'; };

  /* ---------- start ---------- */
  if (!load()) { EXP[0][1](); }
  syncRe(); legend(); real(); changed(); editor(); kick();
  window.FlowStudio = { solver: () => solver, results, stats: () => stats, H: () => H, add, setRe: v => { Re = v; syncRe(); } };
})();
