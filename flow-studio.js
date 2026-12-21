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
      og.fillStyle = '#FFC56E'; og.beginPath(); og.arc(h.rot[0], h.rot[1], 6 / K, 0, 7); og.fill(); og.fillRect(h.scl[0] - 5 / K, h.scl[1] - 5 / K, 10 / K, 10 / K); og.strokeStyle = '#222529'; og.lineWidth = 1.5 / K; og.strokeRect(h.scl[0] - 5 / K, h.scl[1] - 5 / K, 10 / K, 10 / K); }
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
    const body = G.map(g => g.closed ? `<path d="M${g.p.map(v => (v[0] * k).toFixed(3) + ' ' + (v[1] * k).toFixed(3)).join(' L')} Z" fill="#E8A33D"/>` : `<polyline points="${g.p.map(v => (v[0] * k).toFixed(3) + ',' + (v[1] * k).toFixed(3)).join(' ')}" fill="none" stroke="#E8A33D" stroke-width="${(g.w * k).toFixed(3)}" stroke-linecap="round" stroke-linejoin="round"/>`).join('\n');
    dl(`<svg xmlns="http://www.w3.org/2000/svg" width="${W.toFixed(2)}mm" height="${Hh.toFixed(2)}mm" viewBox="0 0 ${W.toFixed(3)} ${Hh.toFixed(3)}">\n<!-- Vyadh Flow Studio. Flow from left to right. 1 unit = 1 mm -->\n${body}\n</svg>`, 'flow-studio-geometry.svg', 'image/svg+xml'); };
  $('dat').onclick = () => { const a = (sel && sel.type === 'airfoil') ? sel : shapes.find(s => s.type === 'airfoil'); if (!a) return toast('Add an airfoil first');
    const { U, L } = naca(a.naca); const pts = [...U.slice().reverse(), ...L.slice(1)]; dl(`NACA ${a.naca}\n` + pts.map(p => ` ${p[0].toFixed(6)}  ${p[1].toFixed(6)}`).join('\n') + '\n', `naca${a.naca}.dat`, 'text/plain'); };

  /* ---------- picture, CSV, PDF ---------- */
  function picture() { const c = document.createElement('canvas'); c.width = glc.width; c.height = glc.height; const g = c.getContext('2d'); if (solver) { solver.draw(mode); g.drawImage(glc, 0, 0); } else { g.fillStyle = '#16181A'; g.fillRect(0, 0, c.width, c.height); g.drawImage(mk, 0, 0, c.width, c.height); }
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

  /* ---------- lab record (see labrecord.js) ---------- */
  window.LabRecordData = function () {
    if (!stats.cells) return { error: 'Add a shape to the tunnel first' };
    if (!H.length) return { error: 'Start the simulation and let the flow settle first' };
    const n = (v, d) => v == null || !isFinite(v) ? '–' : (v < 0 ? '−' : '') + Math.abs(v).toFixed(d);
    const one = shapes.length === 1 && !strokes.length ? shapes[0] : null;
    const nm = one ? (one.type === 'airfoil' ? `NACA ${one.naca} airfoil at ${n(one.a || 0, 0)}° angle of attack` : (n => (/^[aeiou]/.test(n) ? 'an ' : 'a ') + n)(TYPES[one.type].name.toLowerCase())) : 'a custom two-dimensional body';
    const Nm = nm[0].toUpperCase() + nm.slice(1), isCyl = one && one.type === 'cylinder';
    const comp = document.createElement('canvas'), src = SUP ? gl2 : glc; comp.width = src.width; comp.height = src.height; const cx = comp.getContext('2d'); cx.drawImage(src, 0, 0); try { cx.drawImage(ov, 0, 0, src.width, src.height); } catch (e) { }
    const flowImg = { src: comp.toDataURL('image/jpeg', 0.9), fmt: 'JPEG', w: comp.width, h: comp.height }, chc = $('ch'), chImg = { src: chc.toDataURL('image/png'), fmt: 'PNG', w: chc.width, h: chc.height };
    const hist = H.slice(-Math.min(H.length, 240)), step = Math.max(1, Math.floor(hist.length / 10)), rows = [];
    for (let i = hist.length - 1; i >= 0 && rows.length < 10; i -= step) rows.unshift([n(hist[i][0], 0), n(hist[i][1], 4), n(hist[i][2], 4)]);
    const block = n(stats.h / NY * 100, 0), viva = [];
    if (SUP) {
      if (!eu || eu.steps < 2.5 * euCross()) return { error: 'The shock waves are still forming. Let the supersonic flow run a little longer' };
      const D = H.slice(-10), cd = D.reduce((a, h) => a + h[1], 0) / D.length, cl = D.reduce((a, h) => a + h[2], 0) / D.length, M = euM, pt = pitot(M);
      const wedge = one && one.type === 'wedge' && Math.abs(one.a || 0) < 0.5 && window.VInlet, th = wedge ? Math.atan(0.5 / (one.ar || 2)) * 180 / Math.PI : null, o = wedge ? VInlet.oblique(M, th) : null;
      const mn = o ? M * Math.sin(o.beta * Math.PI / 180) : null;
      return { page: 'cfd-simulator.html', file: `Lab record - Supersonic flow over ${nm}`, short: `Supersonic flow over ${nm}`, figHead: 'Flow pictures and force history',
        title: `Supersonic flow over ${nm}: shock waves and wave drag`,
        aim: `To simulate supersonic flow at Mach ${n(M, 2)} over ${nm} with a compressible flow solver, to observe the shock waves and expansion fans, and to find the surface pressures and wave drag${o ? ', comparing the wedge-face pressure with oblique-shock theory' : ''}.`,
        apparatus: ['Vyadh Flow Studio in supersonic mode (compressible Euler solver on the GPU)', `Finite-volume scheme: HLLC flux with HLLE at strong shocks, MUSCL reconstruction with the van Leer limiter, two-stage Runge–Kutta time stepping; grid ${NX} × ${NY} cells`, `Free-stream Mach number ${n(M, 2)}; air as a perfect gas with γ = 1.4`, `Body: ${nm}, ${stats.w} × ${stats.h} cells (blockage ${block}% of the tunnel height)`],
        theory: [`When a body moves faster than sound, pressure disturbances cannot travel ahead of it, so the flow meets the body abruptly through shock waves. Across a shock the pressure, density and temperature rise almost discontinuously and total pressure is lost. Where the surface turns away from the flow, the flow expands smoothly through an expansion fan.`,
          `The flow is described by the compressible Euler equations, which conserve mass, momentum and energy for an inviscid gas:`,
          { f: '∂U/∂t + ∂F/∂x + ∂G/∂y = 0,    U = [ρ, ρu, ρv, ρE]' },
          `A sharp wedge that turns the flow by θ produces an attached oblique shock of wave angle β, given by the θ–β–M relation. Only the normal Mach number M_{n1} = M_{1} sin β is changed by the shock:`,
          { f: 'tan θ = 2 cot β (M_{1}^{2} sin^{2} β − 1) / [M_{1}^{2}(γ + cos 2β) + 2]' },
          { f: 'p_{2}/p_{1} = 1 + 2γ(M_{n1}^{2} − 1)/(γ + 1)' },
          `If θ exceeds the maximum deflection for the Mach number, or the nose is blunt, the shock detaches and stands ahead of the body as a curved bow shock, with subsonic flow behind its central part. The highest pressure possible is the pitot pressure behind a normal shock, given by the Rayleigh pitot formula:`,
          { f: 'p_{02}/p_{1} = [(γ + 1)M_{1}^{2}/2]^{γ/(γ−1)} [(γ + 1)/(2γM_{1}^{2} − (γ − 1))]^{1/(γ−1)}' },
          `The pressure acting on the body gives the wave drag; in an inviscid flow there is no friction drag. The coefficients use the free-stream dynamic pressure q = ½γp_{∞}M^{2} and the reference length L:`,
          { f: 'C_{D} = F_{x} / (qL),    C_{L} = F_{y} / (qL)' }],
        procedure: ['Open Flow Studio at vyadhaerospace.online/cfd-simulator.html and select the Supersonic regime.', `Place ${nm} in the stream${one ? '' : ' or draw your body'}.`, `Set the Mach number to ${n(M, 2)}.`, 'Let the solver run until the shocks stop moving and the force coefficients settle.', 'Record the wave drag and lift coefficients, the highest surface pressure and the force history.', 'Switch between the schlieren, Mach, density and pressure views and sketch the shock pattern.'],
        observations: [{ caption: 'Simulation parameters', head: ['Quantity', 'Value'], widths: [2, 1.6], left: [0], rows: [['Grid', `${NX} × ${NY} cells`], ['Free-stream Mach number', n(M, 2)], ['Body size', `${stats.w} × ${stats.h} cells`], ['Blockage', block + '%'], ['Time steps run', n(eu ? eu.steps : 0, 0)]] },
          { caption: 'Results (average of the last readings)', head: ['Quantity', 'Value'], widths: [2, 1.6], left: [0], rows: [['Wave drag coefficient C_{D}', n(cd, 4)], ['Lift coefficient C_{L}', n(cl, 4)], ['Highest surface pressure', n(euMax, 3) + ' p_{∞}'], ['Pitot pressure (normal shock)', n(pt, 3) + ' p_{∞}'], ...(o ? [['Wedge half-angle θ', n(th, 2) + '°'], ['Shock angle β (theory)', n(o.beta, 2) + '°'], ['Face pressure, theory', n(o.p, 3) + ' p_{∞}'], ['Face pressure, CFD', euFace ? n(euFace, 3) + ' p_{∞}' : '–'], ['Mach behind the shock (theory)', n(o.M2, 3)]] : [])] },
          { caption: 'Force coefficient history', head: ['Time step', 'C_{D}', 'C_{L}'], rows }],
        figures: [{ ...flowImg, caption: `Supersonic flow over ${nm} at Mach ${n(M, 2)}`, maxW: 170 }, { ...chImg, caption: 'Drag and lift coefficients against time step', maxW: 150 }],
        calc: [`Pitot pressure at Mach ${n(M, 2)}: p_{02}/p_{1} = (1.2 × ${n(M, 2)}^{2})^{3.5} × (2.4/(2.8 × ${n(M, 2)}^{2} − 0.4))^{2.5} = ${n(pt, 3)}.`,
          ...(o ? [`Wedge half-angle: θ = arctan(0.5/${n(one.ar || 2, 2)}) = ${n(th, 2)}°. From the θ–β–M relation at Mach ${n(M, 2)}, β = ${n(o.beta, 2)}°.`, `Normal Mach number: M_{n1} = ${n(M, 2)} × sin ${n(o.beta, 2)}° = ${n(mn, 3)}, so p_{2}/p_{1} = 1 + 2.8(${n(mn, 3)}^{2} − 1)/2.4 = ${n(o.p, 3)}.`, `CFD face pressure ${euFace ? n(euFace, 3) : '–'} p_{∞}${euFace ? `, a difference of ${n(Math.abs(euFace / o.p - 1) * 100, 2)}% from theory` : ''}.`] : []),
          `Wave drag coefficient (average of the last ${D.length} readings): C_{D} = ${n(cd, 4)}; lift coefficient C_{L} = ${n(cl, 4)}.`,
          `Highest surface pressure ${n(euMax, 3)} p_{∞}, which is ${n(euMax / pt * 100, 1)}% of the pitot pressure.`],
        result: [`Wave drag coefficient ${n(cd, 4)}, lift coefficient ${n(cl, 4)} at Mach ${n(M, 2)}.`, `Highest surface pressure ${n(euMax, 3)} p_{∞} (pitot pressure ${n(pt, 3)} p_{∞}).`, ...(o ? [`Wedge face pressure: ${euFace ? n(euFace, 3) : '–'} p_{∞} from CFD against ${n(o.p, 3)} p_{∞} from theory; shock angle ${n(o.beta, 2)}°.`] : [])],
        conclusion: [o ? `The wedge produces an attached oblique shock at its tip, and the CFD pressure on its faces agrees with oblique-shock theory. Behind the shock the flow is uniform and parallel to the faces, then expands round the shoulders through expansion fans.` : `The body produces a shock wave at its nose and expansion fans where the surface turns away from the flow. Blunt regions push the shock forward into a curved bow shock, raising the surface pressure towards the pitot value and increasing the wave drag.`,
          `Because the Euler equations have no viscosity, all the drag here is wave drag from the shock system. Sharp, slender shapes keep the shocks weak and attached, which is why supersonic aircraft and missiles have pointed noses and thin wings.`],
        errors: ['The Euler equations are inviscid, so friction drag, boundary layers and shock-induced separation are not modelled.', 'Shocks are captured over two or three grid cells, so their positions are uncertain by about a cell.', 'The tunnel walls are close to the body; reflected shocks can reach the body if the blockage is large.', 'The flow is two-dimensional (planar); a real body of revolution has weaker conical shocks.', 'Air is treated as a perfect gas with γ = 1.4.'],
        viva: [['Why does a supersonic flow need shock waves to turn?', 'Pressure signals travel at the speed of sound. In supersonic flow they cannot travel upstream to warn the flow of the body, so the flow must adjust abruptly through a shock.'], ['What is the difference between an attached and a detached shock?', 'An attached shock starts at a sharp nose and is straight (for a wedge). If the deflection is larger than the maximum for the Mach number, or the nose is blunt, the shock stands ahead of the body as a curved, detached bow shock.'], ['What is wave drag?', 'The drag caused by the pressure rise across the shock waves on the front of a body moving faster than sound. It appears in addition to friction drag and grows rapidly with the strength of the shocks.'], ['What happens to total pressure across a shock?', 'It falls, because the shock is an irreversible process that raises entropy. The stronger the shock (the higher its normal Mach number), the larger the loss.'], ['What is an expansion fan?', 'A continuous, isentropic turning of supersonic flow round a convex corner, through a fan of Mach waves. Pressure falls and Mach number rises with no loss of total pressure.']] };
    }
    const r = results(); if (!r || !r.settled) return { error: 'The flow has not settled yet. Let the simulation run until the drag and lift numbers steady, then try again' };
    const L = lref(), nu = solver ? solver.nu : null, tau = solver ? solver.tau : null, U = solver ? solver.U0 : 0.08, ld = Math.abs(r.cd) > 1e-6 ? r.cl / r.cd : null;
    const T = r.st ? stats.h / (U * r.st) : null, rosh = isCyl && Re >= 50 && Re <= 300 ? 0.212 * (1 - (Re <= 150 ? 21.2 : 12.7) / Re) : null;
    return { page: 'cfd-simulator.html', file: `Lab record - Flow past ${nm}`, short: `CFD of the flow past ${nm}`, figHead: 'Flow pictures and force history',
      title: `CFD study of the flow past ${nm} at Re = ${fRe(Re)}`,
      aim: `To simulate the two-dimensional flow past ${nm} at a Reynolds number of ${fRe(Re)} using the lattice-Boltzmann method, to observe the wake${isCyl ? ' and the von Kármán vortex street' : ''}, and to find the drag and lift coefficients${r.st ? ' and the vortex shedding frequency (Strouhal number)' : ''}.`,
      apparatus: ['Vyadh Flow Studio (two-dimensional lattice-Boltzmann CFD running on the GPU)', `D2Q9 lattice, BGK collision with a Smagorinsky sub-grid model (C_{s} = ${n(solver ? solver.cs : 0.14, 2)}), half-way bounce-back walls; grid ${NX} × ${NY} cells`, `Inlet velocity U = ${n(U, 3)} lattice units (Mach about ${n(U * Math.sqrt(3), 2)}, effectively incompressible)`, `Body: ${nm}, ${stats.w} × ${stats.h} cells; reference length ${n(L.L, 0)} cells (${L.how})`],
      theory: [`The flow of a viscous, incompressible fluid is governed by the Navier–Stokes equations. Its character depends on the Reynolds number, the ratio of inertial to viscous forces:`,
        { f: 'Re = UL / ν' },
        `At low Re the flow stays attached and steady. As Re rises the flow separates from a bluff body and forms two recirculating eddies; above about Re = 47 for a cylinder these become unstable and shed alternately, forming the von Kármán vortex street.`,
        `The lattice-Boltzmann method does not solve the Navier–Stokes equations directly. It tracks distribution functions f_{i}, the density of fluid particles moving with each of nine lattice velocities c_{i} (D2Q9). In each time step the particles stream to the neighbouring node and collide, relaxing towards a local equilibrium:`,
        { f: 'f_{i}(x + c_{i}Δt, t + Δt) = f_{i}(x, t) − [f_{i} − f_{i}^{eq}] / τ' },
        { f: 'f_{i}^{eq} = w_{i}ρ[1 + 3(c_{i}·u) + 4.5(c_{i}·u)^{2} − 1.5u^{2}]' },
        `The density and velocity are moments of the distributions, ρ = Σf_{i} and ρu = Σf_{i}c_{i}, and the relaxation time sets the kinematic viscosity (in lattice units):`,
        { f: 'ν = (τ − ½) / 3' },
        `The forces on the body are found from the momentum exchanged at the solid walls. In two dimensions they are made dimensionless with the dynamic pressure and the reference length:`,
        { f: 'C_{D} = F_{x} / (½ρU^{2}L),    C_{L} = F_{y} / (½ρU^{2}L)' },
        `When vortices are shed at frequency f, the Strouhal number relates the frequency to the speed and the frontal size D of the body; for a circular cylinder it is about 0.2 over a wide range of Re:`,
        { f: 'St = fD / U' }],
      procedure: ['Open Flow Studio at vyadhaerospace.online/cfd-simulator.html in the low-speed regime.', `Place ${nm} in the tunnel${one ? '' : ' or draw your body'}.`, `Set the Reynolds number to ${fRe(Re)}.`, 'Run the simulation until the start-up transient has passed and the force coefficients settle or oscillate steadily.', 'Record the drag and lift coefficients, the Strouhal number and samples of the force history.', 'Switch between the smoke, speed, swirl and pressure views and sketch the wake.'],
      observations: [{ caption: 'Simulation parameters', head: ['Quantity', 'Value'], widths: [2, 1.6], left: [0], rows: [['Grid', `${NX} × ${NY} cells`], ['Reynolds number', fRe(Re)], ['Reference length', `${n(L.L, 0)} cells (${L.how})`], ['Inlet velocity U', n(U, 3) + ' (lattice)'], ['Kinematic viscosity ν', nu != null ? n(nu, 5) + ' (lattice)' : '–'], ['Relaxation time τ', tau != null ? n(tau, 4) : '–'], ['Blockage', block + '%'], ['Time steps run', n(solver ? solver.steps : 0, 0)]] },
        { caption: 'Results', head: ['Quantity', 'Value'], widths: [2, 1.6], left: [0], rows: [['Drag coefficient C_{D} (time average)', n(r.cd, 4)], ['Lift coefficient C_{L} (time average)', n(r.cl, 4)], ['Lift-to-drag ratio', ld != null ? n(ld, 2) : '–'], ['Strouhal number St', r.st ? n(r.st, 4) : 'no steady shedding'], ['Lift oscillation amplitude', n(r.amp, 4)]] },
        { caption: 'Force coefficient history (settled part of the run)', head: ['Time step', 'C_{D}', 'C_{L}'], rows }],
      figures: [{ ...flowImg, caption: `Flow past ${nm} at Re = ${fRe(Re)}`, maxW: 170 }, { ...chImg, caption: 'Drag and lift coefficients against time step', maxW: 150 }],
      calc: [nu != null ? `Viscosity for the chosen Reynolds number: ν = UL/Re = ${n(U, 3)} × ${n(L.L, 0)} / ${fRe(Re)} = ${n(nu, 5)}, so τ = 3ν + ½ = ${n(tau, 4)}.` : 'The solver was not available.',
        `Time-averaged force coefficients over the settled part of the run: C_{D} = ${n(r.cd, 4)}, C_{L} = ${n(r.cl, 4)}${ld != null ? `, L/D = ${n(ld, 2)}` : ''}.`,
        r.st ? `The lift oscillates with a period of about ${n(T, 0)} time steps, so St = D/(UT) = ${n(stats.h, 0)} / (${n(U, 3)} × ${n(T, 0)}) = ${n(r.st, 4)}.` : 'The lift coefficient does not oscillate regularly, so no shedding frequency is found.',
        ...(rosh && r.st ? [`Roshko's correlation for a circular cylinder, St = 0.212(1 − ${Re <= 150 ? '21.2' : '12.7'}/Re), gives ${n(rosh, 4)} at Re = ${fRe(Re)}; the simulation gives ${r.st ? n(r.st, 4) : '–'}${r.st ? ` (${n((r.st / rosh - 1) * 100, 1)}% difference, partly due to the ${block}% blockage)` : ''}.`] : [])],
      result: [`Drag coefficient ${n(r.cd, 4)} and lift coefficient ${n(r.cl, 4)} at Re = ${fRe(Re)}.`, r.st ? `Vortex shedding at a Strouhal number of ${n(r.st, 4)}.` : 'No regular vortex shedding.', `Blockage ${block}% of the tunnel height.`],
      conclusion: [isCyl ? (r.st ? `At Re = ${fRe(Re)} the cylinder sheds vortices alternately from its upper and lower sides, forming a von Kármán vortex street. The lift coefficient oscillates about zero at the shedding frequency, while the drag oscillates at twice that frequency.` : Re < 47 ? `At Re = ${fRe(Re)} the wake behind the cylinder is steady, with two attached recirculating eddies; regular shedding begins above about Re = 47.` : `At Re = ${fRe(Re)} the cylinder is expected to shed a vortex street, but this run was too short for the shedding to become regular. A longer run would give the Strouhal number.`)
        : `The flow separates from the body and forms a wake. The drag comes mostly from the low pressure in this wake (pressure drag), with a smaller part from skin friction.`,
        `The pressure is highest at the front stagnation point and lowest where the flow accelerates round the body. ${Math.abs(r.cl) > 0.05 ? `The time-averaged lift of ${n(r.cl, 3)} comes from the asymmetry of the flow round the body.` : 'The flow is symmetric on average, so the time-averaged lift is close to zero.'}`],
      errors: ['The flow is two-dimensional; a real wake is three-dimensional above about Re = 190 for a cylinder, which lowers the drag and spreads the shedding frequency.', `The tunnel walls block ${block}% of the height, which speeds up the flow round the body and raises the drag and Strouhal number above free-air values.`, 'The body is represented on a square grid with a stepped (staircase) surface, which affects thin or curved shapes most.', 'At high Reynolds numbers the grid cannot resolve the thin boundary layer, so the Smagorinsky model and the grid size limit the accuracy.', 'Averages are taken over a finite number of shedding cycles.'],
      viva: [['What is the Reynolds number and why does it matter?', 'It is the ratio of inertial to viscous forces, Re = UL/ν. Two geometrically similar flows with the same Reynolds number behave the same way, so it decides whether the flow is attached, sheds vortices or is turbulent.'], ['What is a von Kármán vortex street?', 'A double row of vortices shed alternately from the two sides of a bluff body, rotating in opposite directions. It appears behind a cylinder above about Re = 47 and causes oscillating lift forces.'], ['How does the lattice-Boltzmann method differ from a finite-volume Navier–Stokes solver?', 'It models the fluid as particle distributions that stream between lattice nodes and collide. Pressure and velocity come from moments of the distributions, and the Navier–Stokes equations are recovered in the limit of low Mach number. The local, simple update suits GPUs very well.'], ['How is viscosity set in LBM?', 'By the relaxation time τ: ν = (τ − ½)/3 in lattice units. τ must stay above ½ for stability; the Smagorinsky model adds eddy viscosity where the flow is under-resolved.'], ['Why does the drag oscillate at twice the shedding frequency?', 'Each vortex, from either side, produces one drag peak as it forms, while the lift changes sign between the upper and lower vortices. So the drag sees two pulses for each lift cycle.'], ['What is blockage and how does it affect the results?', 'The fraction of the tunnel height occupied by the body. Walls force the flow to accelerate past the body, raising its drag and shedding frequency; corrections or a larger tunnel are needed above about 5–10%.']] };
  };

  /* ---------- start ---------- */
  if (!load()) { EXP[0][1](); }
  syncRe(); legend(); real(); changed(); editor(); kick();
  window.FlowStudio = { solver: () => solver, results, stats: () => stats, H: () => H, add, setRe: v => { Re = v; syncRe(); } };
})();
