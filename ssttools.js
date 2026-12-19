/* Supersonic programme page: route race, Mach-wave animation and boom-ray diagram. */
(function () {
  'use strict';
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fmt = function (h) { var m = Math.round(h * 60); return Math.floor(m / 60) + ' h ' + String(m % 60).padStart(2, '0') + ' min'; };
  var fmtLong = function (h) { var m = Math.round(h * 60), H = Math.floor(m / 60), M = m % 60; return (H ? H + (H === 1 ? ' hour ' : ' hours ') : '') + (M || !H ? M + ' min' : '').trim(); };
  function onView(el, cb, th) { var io = new IntersectionObserver(function (es) { cb(es[0].isIntersecting); }, { threshold: th || 0.05 }); io.observe(el); }

  /* ---------------- route race: seven Indian cities, many destinations ---------------- */
  var R = window.ROUTES; if (!R) return;
  var NS = 'http://www.w3.org/2000/svg';
  var mk = function (tag, attrs, parent) { var e = document.createElementNS(NS, tag); for (var k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; };
  var A_SUB = 0.85 * 295.1 * 3.6, A_SEA = 1.7 * 295.1 * 3.6, A_LAND = 0.95 * 295.1 * 3.6, A_BOOMLESS = 1.15 * 295.1 * 3.6;
  var EXTRA_SUB = 0.5, EXTRA_V = 40 / 60;
  var mapEl = document.getElementById('map'), gAll = document.getElementById('rall'), gAct = document.getElementById('ract');
  var gCity = document.getElementById('cities'), gPl = document.getElementById('planes');
  var fromEl = document.getElementById('from'), chips = document.getElementById('rchips'), boomless = document.getElementById('boomless'), rows = document.getElementById('brows');
  var el = function (id) { return document.getElementById(id); };
  var PLANE = 'M12 0C10.5-.55 7-1 3.2-1.15L-1-1.3-5.6-6.3-7.6-6.4-8.2-1.35-10.8-1-11.3 0-10.8 1-8.2 1.35-7.6 6.4-5.6 6.3-1 1.3 3.2 1.15C7 1 10.5.55 12 0Z';
  var nm = function (k) { return R.cities[k].n; };

  R.routes.forEach(function (r) { r.name = nm(r.a) + ' to ' + nm(r.b); });
  var byOrigin = {}; R.origins.forEach(function (o) { byOrigin[o] = R.routes.filter(function (r) { return r.a === o; }); });
  Object.keys(R.cities).forEach(function (k) { var c = R.cities[k]; c.dot = mk('circle', { class: 'city', cx: c.x, cy: c.y, r: 3 }, gCity); c.dot.style.display = 'none';
    c.lab = mk('text', { class: 'cl' }, gCity); c.lab.textContent = c.n; c.lab.style.display = 'none';
    c.dot.addEventListener('click', function () { var r = (byOrigin[origin] || []).find(function (q) { return q.b === k; }); if (r) select(r, true); }); });
  function planeIcon(fill, sc) { var g = mk('g', { class: 'ac' }); if (fill === '#7DE3C3') mk('circle', { r: 15, fill: 'rgba(125,227,195,.16)' }, g); mk('path', { d: PLANE, fill: fill, transform: 'scale(' + sc + ')' }, g); return g; }

  var origin = 'MAA', cur = null, mode = 'one', play = null, planeScale = 1, vb = [0, 0, R.W, R.H], vbRaf = 0, fleet = [];
  function timesFor(r) {
    var N = r.land.length, seg = r.km / N, vLand = boomless.checked ? A_BOOMLESS : A_LAND, cumV = [0], cumS = [0];
    for (var i = 0; i < N; i++) { cumV.push(cumV[i] + seg / (r.land[i] === '1' ? vLand : A_SEA) + EXTRA_V / N); cumS.push(cumS[i] + seg / A_SUB + EXTRA_SUB / N); }
    return { V: cumV, S: cumS, tV: cumV[N], tS: cumS[N] };
  }
  function fmt(h) { var m = Math.round(h * 60); return Math.floor(m / 60) + ' h ' + String(m % 60).padStart(2, '0') + ' min'; }
  function sav(T) { return (Math.round(T.tS * 60) - Math.round(T.tV * 60)) / 60; }
  function fmtLong(h) { var m = Math.round(h * 60), H = Math.floor(m / 60), M = m % 60; return ((H ? H + (H === 1 ? ' hour ' : ' hours ') : '') + (M || !H ? M + ' min' : '')).trim(); }
  function short(h) { var m = Math.round(h * 60); return Math.floor(m / 60) + 'h ' + String(m % 60).padStart(2, '0'); }

  /* ----- view box: zoom to what matters, keep marks a constant size on screen ----- */
  function units() { return vb[2] / (mapEl.getBoundingClientRect().width || R.W); }
  function sizeMarks() {
    var u = units(); planeScale = u; var boxes = [];
    Object.keys(R.cities).forEach(function (k) {
      var c = R.cities[k], on = c.dot.style.display !== 'none'; if (!on) return;
      var key = k === origin || (cur && k === cur.b);
      c.dot.setAttribute('r', ((key ? 4.6 : 3) * u).toFixed(2));
      var fs = (key ? 13.5 : 11.5) * u, w = c.n.length * fs * 0.56, h = fs, cands = [[1, -1], [1, 1.9], [-1, -1], [-1, 1.9]], pick = cands[0];
      for (var i = 0; i < cands.length; i++) { var cx = cands[i][0], cy = cands[i][1], x0 = cx > 0 ? c.x + 8 * u : c.x - 8 * u - w, y0 = c.y + (cy < 0 ? -8 * u - h : 6 * u);
        if (!boxes.some(function (b) { return x0 < b[2] && x0 + w > b[0] && y0 < b[3] && y0 + h > b[1]; })) { pick = cands[i]; break; } }
      var x0 = pick[0] > 0 ? c.x + 8 * u : c.x - 8 * u - w, y0 = c.y + (pick[1] < 0 ? -8 * u - h : 6 * u); boxes.push([x0, y0, x0 + w, y0 + h]);
      c.lab.setAttribute('font-size', fs.toFixed(2)); c.lab.setAttribute('stroke-width', (3.5 * u).toFixed(2)); c.lab.setAttribute('text-anchor', 'start');
      c.lab.setAttribute('x', x0.toFixed(1)); c.lab.setAttribute('y', (y0 + h * 0.85).toFixed(1)); c.lab.style.opacity = key ? 1 : 0.72;
    });
  }
  function setVB(v) { vb = v; mapEl.setAttribute('viewBox', v.map(function (n) { return n.toFixed(1); }).join(' ')); sizeMarks(); if (mode === 'one' && cur && cur.lastH != null) render(cur.lastH); if (mode === 'all' && fleet.lastH != null) renderAll(fleet.lastH); }
  function focus(list) {
    var x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    list.forEach(function (r) { r.pts.forEach(function (p) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }); });
    var cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, w = Math.max(520, (x1 - x0) * 1.35, (y1 - y0) * 1.4 * R.W / R.H), h = w * R.H / R.W;
    if (w > R.W) { w = R.W; h = R.H; }
    var to = [Math.min(Math.max(0, cx - w / 2), R.W - w), Math.min(Math.max(0, cy - h / 2), R.H - h), w, h];
    if (reduce) { setVB(to); return; }
    cancelAnimationFrame(vbRaf); var from = vb.slice(), t0 = performance.now();
    (function st(now) { var k = Math.min(1, (now - t0) / 900), e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      setVB(from.map(function (a, i) { return a + (to[i] - a) * e; })); if (k < 1) vbRaf = requestAnimationFrame(st); })(t0);
  }
  new ResizeObserver(function () { sizeMarks(); }).observe(mapEl);

  /* ----- drawing ----- */
  function poly(r, cls, parent) {
    var runs = [], start = 0;
    for (var i = 1; i <= r.land.length; i++) if (i === r.land.length || r.land[i] !== r.land[start]) { runs.push([start, i, r.land[start]]); start = i; }
    runs.forEach(function (q) { mk('polyline', { class: (q[2] === '1' ? 'onland' : 'sea') + (cls ? ' ' + cls : ''), points: r.pts.slice(q[0], q[1] + 1).map(function (p) { return p.join(','); }).join(' ') }, parent); });
  }
  function drawOrigin() {
    gAll.textContent = ''; var list = byOrigin[origin];
    list.forEach(function (r) { mk('polyline', { class: 'rall', points: r.pts.map(function (p) { return p.join(','); }).join(' ') }, gAll); });
    var show = {}; show[origin] = 1; list.forEach(function (r) { show[r.b] = 1; });
    Object.keys(R.cities).forEach(function (k) { var c = R.cities[k], on = !!show[k]; c.dot.style.display = c.lab.style.display = on ? '' : 'none'; c.dot.setAttribute('class', 'city' + (k === origin ? ' on' : '')); c.dot.style.cursor = k === origin ? 'default' : 'pointer'; });
  }
  function place(g, r, f, sc) {
    if (!isFinite(f)) f = 0;
    var N = r.pts.length - 1, i = Math.max(0, Math.min(N - 1, Math.floor(f))), k = Math.max(0, Math.min(1, f - i));
    var a = r.pts[i], b = r.pts[i + 1], x = a[0] + (b[0] - a[0]) * k, y = a[1] + (b[1] - a[1]) * k, ang = Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI;
    g.setAttribute('transform', 'translate(' + x.toFixed(1) + ' ' + y.toFixed(1) + ') rotate(' + ang.toFixed(1) + ') scale(' + (planeScale * (sc || 1)).toFixed(3) + ')');
  }
  function posAt(r, cum, h) {
    var N = r.land.length, lo = 0, hi = N;
    if (h >= cum[N]) return N;
    while (hi - lo > 1) { var m = (lo + hi) >> 1; if (cum[m] <= h) lo = m; else hi = m; }
    var d = cum[lo + 1] - cum[lo]; return d > 0 ? lo + (h - cum[lo]) / d : lo;
  }

  /* ----- one route ----- */
  var sub = planeIcon('#8EA3B9', 1.15), vsa = planeIcon('#7DE3C3', 1.35);
  function render(h) {
    h = Math.max(0, h); cur.lastH = h; var r = cur, T = r.T, hs = Math.min(h, T.tS), hv = Math.min(h, T.tV);
    place(sub, r, posAt(r, T.S, hs)); place(vsa, r, posAt(r, T.V, hv));
    el('cS').textContent = fmt(hs); el('cV').textContent = fmt(hv);
    el('bS').style.width = (hs / T.tS * 100) + '%'; el('bV').style.width = (hv / T.tS * 100) + '%';
    var save = sav(T), v = el('verdict');
    if (h >= T.tS) v.innerHTML = 'VSA-1 arrives <b>' + fmtLong(save) + ' sooner</b>' + (save < 0.75 ? '. Over land, or on a short hop, the gain is small.' : '.');
    else if (h >= T.tV) v.innerHTML = 'VSA-1 has landed in ' + nm(r.b) + '. Today’s airliner still has <b>' + fmtLong(T.tS - h) + '</b> to go.';
    else v.textContent = '';
  }
  function stop() { if (play) cancelAnimationFrame(play.raf); play = null; }
  function run() {
    stop(); var r = cur, dur = 7.2, t0 = performance.now();
    if (reduce) { render(r.T.tS); return; }
    play = {};
    (function step(now) { var h = (now - t0) / 1000 / dur * r.T.tS; render(h); if (h < r.T.tS) play.raf = requestAnimationFrame(step); else play = null; })(t0);
  }
  function select(r, go) {
    var bp = el('bpLink'); if (bp) bp.href = 'boarding-pass.html?f=' + r.a + '&t=' + r.b;
    window.vyRoute = [r.a, r.b];
    stop(); mode = 'one'; cur = r; cur.T = timesFor(cur); el('panel').classList.remove('allmode');
    gPl.textContent = ''; gPl.appendChild(sub); gPl.appendChild(vsa);
    Array.prototype.forEach.call(chips.children, function (b) { b.setAttribute('aria-pressed', b.dataset.b === r.b ? 'true' : 'false'); });
    Array.prototype.forEach.call(rows.children, function (b) { b.classList.toggle('on', b.dataset.b === r.b); });
    el('rname').textContent = cur.name;
    el('rmeta').textContent = cur.km.toLocaleString('en-IN') + ' km, ' + Math.round(cur.landFrac * 100) + '% of it over land';
    gAct.textContent = ''; poly(cur, '', gAct); cur.lastH = 0; focus([cur]); render(0); sizeMarks();
    if (go) run();
  }

  /* ----- every route from the city at once ----- */
  function renderAll(h) {
    fleet.lastH = h;
    fleet.forEach(function (f) { var T = f.r.T, hs = Math.min(h, T.tS), hv = Math.min(h, T.tV);
      place(f.s, f.r, posAt(f.r, T.S, hs), 0.8); place(f.v, f.r, posAt(f.r, T.V, hv), 0.95);
      f.row.querySelector('.sb u').style.width = (hs / fleet.max * 100) + '%'; f.row.querySelector('.vb u').style.width = (hv / fleet.max * 100) + '%'; });
  }
  function runAll() {
    stop(); mode = 'all'; var list = byOrigin[origin];
    gAct.textContent = ''; gPl.textContent = '';
    fleet = list.map(function (r) { r.T = timesFor(r); poly(r, 'thin', gAct); return { r: r, s: gPl.appendChild(planeIcon('#8EA3B9', 1)), v: gPl.appendChild(planeIcon('#7DE3C3', 1)), row: rows.querySelector('[data-b="' + r.b + '"]') }; });
    fleet.max = Math.max.apply(null, list.map(function (r) { return r.T.tS; }));
    Array.prototype.forEach.call(rows.children, function (b) { b.classList.remove('on'); });
    Array.prototype.forEach.call(chips.children, function (b) { b.setAttribute('aria-pressed', 'false'); });
    el('panel').classList.add('allmode'); el('rname').textContent = 'All routes from ' + nm(origin); el('rmeta').textContent = list.length + ' destinations, flying at the same moment';
    focus(list); el('verdict').innerHTML = 'All ' + list.length + ' routes from ' + nm(origin) + ' are in the air.';
    var best = list.slice().sort(function (a, b) { return (b.T.tS - b.T.tV) - (a.T.tS - a.T.tV); })[0];
    var dur = 9, t0 = performance.now();
    if (reduce) { renderAll(fleet.max); return; }
    play = {};
    (function step(now) { var h = (now - t0) / 1000 / dur * fleet.max; renderAll(h);
      if (h < fleet.max) play.raf = requestAnimationFrame(step); else { play = null; el('verdict').innerHTML = 'Biggest saving from ' + nm(origin) + ': <b>' + nm(best.b) + ', ' + fmtLong(sav(best.T)) + '</b>.'; } })(t0);
  }

  /* ----- city, destination chips and the table ----- */
  function buildOrigin(o, go) {
    origin = o; var list = byOrigin[o];
    Array.prototype.forEach.call(fromEl.children, function (b) { b.setAttribute('aria-pressed', b.dataset.o === o ? 'true' : 'false'); });
    chips.textContent = ''; rows.textContent = '';
    list.forEach(function (r) { r.T = timesFor(r); });
    list.forEach(function (r) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'rchip'; b.textContent = nm(r.b); b.dataset.b = r.b; b.setAttribute('aria-pressed', 'false');
      b.addEventListener('click', function () { select(r, true); }); chips.appendChild(b);
    });
    var max = Math.max.apply(null, list.map(function (r) { return r.T.tS; }));
    list.slice().sort(function (a, b) { return (b.T.tS - b.T.tV) - (a.T.tS - a.T.tV); }).forEach(function (r) {
      var d = document.createElement('div'); d.className = 'brow'; d.setAttribute('role', 'row'); d.dataset.b = r.b; d.tabIndex = 0;
      d.innerHTML = '<span role="cell"><b>' + nm(r.b) + '</b></span><span role="cell" class="bkm">' + r.km.toLocaleString('en-IN') + ' km</span><span role="cell">' + short(r.T.tS) + '</span><span role="cell" class="v">' + short(r.T.tV) + '</span>' +
        '<span role="cell" class="sv"><i class="sb"><u style="width:' + (r.T.tS / max * 100) + '%"></u></i><i class="vb"><u style="width:' + (r.T.tV / max * 100) + '%"></u></i><em>' + fmtLong(sav(r.T)) + '</em></span>';
      d.addEventListener('click', function () { select(r, true); el('routes').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' }); });
      d.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); select(r, true); } });
      rows.appendChild(d);
    });
    el('bTitle').textContent = 'Every route from ' + nm(o);
    drawOrigin();
    var first = list.slice().sort(function (a, b) { return (b.T.tS - b.T.tV) - (a.T.tS - a.T.tV); })[0];
    select(first, go);
  }
  R.origins.forEach(function (o) {
    var b = document.createElement('button'); b.type = 'button'; b.className = 'rchip'; b.textContent = nm(o); b.dataset.o = o; b.setAttribute('aria-pressed', 'false');
    b.addEventListener('click', function () { buildOrigin(o, true); }); fromEl.appendChild(b);
  });
  boomless.addEventListener('change', function () { if (mode === 'all') { buildOrigin(origin, false); runAll(); } else { var b = cur.b; buildOrigin(origin, false); select(byOrigin[origin].find(function (r) { return r.b === b; }), true); } });
  el('again').addEventListener('click', function () { if (mode === 'all') runAll(); else run(); });
  el('flyall').addEventListener('click', runAll);
  buildOrigin(origin, false);
  var seen = false; onView(mapEl, function (v) { if (v && !seen) { seen = true; run(); } }, 0.45);

  /* ---------------- shared canvas helper ---------------- */
  function surface(cv, LW, LH) {
    var ctx = cv.getContext('2d'), s = { ctx: ctx, k: 1 };
    function fit() { var w = cv.getBoundingClientRect().width || LW, d = Math.min(devicePixelRatio || 1, 2); cv.width = Math.round(w * d); cv.height = Math.round(w * LH / LW * d); s.k = cv.width / LW; }
    new ResizeObserver(fit).observe(cv); fit(); return s;
  }
  function rangeFill(inp) { inp.style.setProperty('--p', ((inp.value - inp.min) / (inp.max - inp.min) * 100).toFixed(1) + '%'); }

  /* ---------------- Mach waves (aircraft frame) ---------------- */
  (function () {
    var cv = document.getElementById('waves'); if (!cv) return;
    var LW = 720, LH = 380, S = surface(cv, LW, LH), ctx = S.ctx, inp = document.getElementById('wm'), out = document.getElementById('wmo'), say = document.getElementById('wsay');
    var C = 62, SX = LW * 0.7, SY = LH / 2, waves = [], acc = 0, M = +inp.value, live = false, last = 0;
    function words() {
      M = +inp.value; out.textContent = M.toFixed(2); rangeFill(inp);
      if (M < 0.97) say.textContent = 'Subsonic: the waves spread out ahead of the aircraft, so the air ahead moves aside before it arrives.';
      else if (M <= 1.03) say.textContent = 'Mach 1: the waves pile up into a single wall of pressure at the nose.';
      else say.textContent = 'Supersonic: the waves merge into a Mach cone with a half-angle of ' + (Math.asin(1 / M) * 180 / Math.PI).toFixed(1) + '°. Where it sweeps the ground, people hear a boom.';
    }
    inp.addEventListener('input', words); words();
    for (var i = 0; i < 40; i++) waves.push({ x: SX - M * C * i * 0.14, r: C * i * 0.14 });
    function draw(dt) {
      var v = M * C;
      acc += dt; while (acc > 0.14) { acc -= 0.14; waves.unshift({ x: SX, r: 0 }); }
      for (var i = 0; i < waves.length; i++) { waves[i].x -= v * dt; waves[i].r += C * dt; }
      while (waves.length && waves[waves.length - 1].r > 520) waves.pop();
      ctx.setTransform(S.k, 0, 0, S.k, 0, 0);
      ctx.fillStyle = '#071426'; ctx.fillRect(0, 0, LW, LH);
      ctx.lineWidth = 1.2;
      for (i = 0; i < waves.length; i++) {
        var w = waves[i], a = Math.max(0, 1 - w.r / 520);
        ctx.strokeStyle = 'rgba(150,200,255,' + (0.55 * a).toFixed(3) + ')';
        ctx.beginPath(); ctx.arc(w.x, SY, Math.max(0.1, w.r), 0, Math.PI * 2); ctx.stroke();
      }
      if (M > 1.0) {
        var mu = Math.asin(1 / M), L = 900, g = Math.min(1, (M - 1) * 8);
        ctx.strokeStyle = 'rgba(125,227,195,' + (0.95 * g).toFixed(3) + ')'; ctx.lineWidth = 2.4;
        ctx.shadowColor = 'rgba(125,227,195,.7)'; ctx.shadowBlur = 12;
        ctx.beginPath(); ctx.moveTo(SX - L * Math.cos(mu), SY - L * Math.sin(mu)); ctx.lineTo(SX + 6, SY); ctx.lineTo(SX - L * Math.cos(mu), SY + L * Math.sin(mu)); ctx.stroke();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(SX, SY, 62, Math.PI, Math.PI + mu); ctx.stroke();
        ctx.beginPath(); ctx.setLineDash([3, 4]); ctx.moveTo(SX, SY); ctx.lineTo(SX - 120, SY); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = '#fff'; ctx.font = 'italic 17px Georgia, serif';
        ctx.fillText('μ', SX - 84 - 10 * Math.cos(mu / 2), SY - 20 * Math.sin(mu / 2) - 6);
      }
      ctx.save(); ctx.translate(SX, SY); ctx.scale(1.7, 1.7); ctx.fillStyle = '#fff'; ctx.fill(new Path2D(PLANE)); ctx.restore();
    }
    function loop(now) { if (!live) return; var dt = Math.min(0.05, (now - last) / 1000); last = now; draw(dt); requestAnimationFrame(loop); }
    onView(cv, function (v) { live = v && !reduce; if (live) { last = performance.now(); requestAnimationFrame(loop); } else draw(0); });
    if (reduce) { for (var k = 0; k < 120; k++) draw(0.05); inp.addEventListener('input', function () { for (var k = 0; k < 120; k++) draw(0.05); }); }
  })();

  /* ---------------- boom rays and Mach cut-off ---------------- */
  (function () {
    var cv = document.getElementById('rays'); if (!cv) return;
    var LW = 720, LH = 380, S = surface(cv, LW, LH), ctx = S.ctx, inp = document.getElementById('rm'), out = document.getElementById('rmo'), say = document.getElementById('rsay');
    var H = 15000, ZT = 11000, X0 = -64000, X1 = 6000, ZMAX = 18000;
    var c = function (z) { var T = z < ZT ? 288.15 - 0.0065 * z : 216.65; return 20.05 * Math.sqrt(T); };
    var CUT = c(0) / c(H);
    var px = function (x) { return 24 + (x - X0) / (X1 - X0) * (LW - 48); }, py = function (z) { return LH - 34 - z / ZMAX * (LH - 56); };
    var ray = null, M = 1.1, live = false, last = 0, t = 0;
    function trace() {
      M = +inp.value; var V = M * c(H), x = 0, z = H, up = false, dt = 0.25, pts = [[0, H, 0]], tt = 0, turn = null, hit = null;
      for (var n = 0; n < 6000; n++) {
        var cz = c(z), cs = Math.min(1, cz / V), sn = Math.sqrt(Math.max(0, 1 - cs * cs));
        if (!up && sn < 0.012) { up = true; turn = [x, z]; }
        x += cz * cs * dt; z += (up ? 1 : -1) * cz * Math.max(sn, 0.012) * dt; tt += dt;
        if (z <= 0) { z = 0; hit = [x, 0]; pts.push([x, z, tt]); break; }
        pts.push([x, z, tt]);
        if (up && z >= H) break;
      }
      ray = { V: V, pts: pts, turn: turn, hit: hit };
      out.textContent = M.toFixed(2); rangeFill(inp);
      if (hit) say.innerHTML = 'Mach ' + M.toFixed(2) + ': the boom reaches the ground, so this speed is only for open sea. Cut-off here is Mach ' + CUT.toFixed(2) + '.';
      else say.innerHTML = 'Mach ' + M.toFixed(2) + ': the boom turns back up at ' + (turn[1] / 1000).toFixed(1) + ' km. Nothing is heard on the ground.';
    }
    inp.addEventListener('input', function () { trace(); if (!live) draw(); }); trace();
    function draw() {
      ctx.setTransform(S.k, 0, 0, S.k, 0, 0);
      var g = ctx.createLinearGradient(0, 0, 0, LH); g.addColorStop(0, '#061224'); g.addColorStop(0.55, '#0B2140'); g.addColorStop(1, '#1D3550');
      ctx.fillStyle = g; ctx.fillRect(0, 0, LW, LH);
      ctx.font = '12.5px Archivo, sans-serif'; ctx.fillStyle = '#7F94AA';
      ctx.strokeStyle = 'rgba(160,205,255,.25)'; ctx.setLineDash([4, 5]); ctx.beginPath(); ctx.moveTo(0, py(ZT)); ctx.lineTo(LW, py(ZT)); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillText('Tropopause, 11 km', 30, py(ZT) - 7);
      ctx.fillText('Warmer air, faster sound', 30, py(1600));
      ctx.fillStyle = '#21364C'; ctx.fillRect(0, py(0), LW, LH - py(0));
      ctx.strokeStyle = 'rgba(160,205,255,.35)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, py(0) + 0.5); ctx.lineTo(LW, py(0) + 0.5); ctx.stroke();
      var off = ((t * ray.V * 14) % 8000) / 8000;
      ctx.strokeStyle = 'rgba(160,205,255,.18)';
      for (var gx = X0 - 8000; gx < X1 + 8000; gx += 8000) { var xx = px(gx - off * 8000); ctx.beginPath(); ctx.moveTo(xx, py(0) + 4); ctx.lineTo(xx - 6, py(0) + 12); ctx.stroke(); }
      // rays emitted at several moments in the past, drawn in the aircraft's frame
      var P = ray.pts, Tend = P[P.length - 1][2];
      for (var k = 1; k <= 7; k++) {
        var age = Tend * k / 7; ctx.beginPath();
        for (var i = 0; i < P.length; i++) { var X = P[i][0] - ray.V * age; if (i === 0) ctx.moveTo(px(X), py(P[i][1])); else ctx.lineTo(px(X), py(P[i][1])); }
        ctx.strokeStyle = 'rgba(150,200,255,.16)'; ctx.lineWidth = 1; ctx.stroke();
      }
      // shock front right now: each ray's position at its own age
      ctx.beginPath();
      for (i = 0; i < P.length; i++) { var Xf = P[i][0] - ray.V * P[i][2]; if (i === 0) ctx.moveTo(px(Xf), py(P[i][1])); else ctx.lineTo(px(Xf), py(P[i][1])); }
      ctx.strokeStyle = '#7DE3C3'; ctx.lineWidth = 2.6; ctx.shadowColor = 'rgba(125,227,195,.6)'; ctx.shadowBlur = 10; ctx.stroke(); ctx.shadowBlur = 0;
      // pulses running down the front
      var ph = (t * 0.35) % 1;
      for (var q = 0; q < 3 && P.length > 1; q++) {
        var idx = Math.floor(((ph + q / 3) % 1) * (P.length - 1)), pp = P[idx]; if (!pp) continue;
        ctx.fillStyle = 'rgba(220,255,240,.9)'; ctx.beginPath(); ctx.arc(px(pp[0] - ray.V * pp[2]), py(pp[1]), 3, 0, 7); ctx.fill();
      }
      if (ray.hit && P.length) {
        var hx = px(ray.hit[0] - ray.V * P[P.length - 1][2]), pulse = 0.5 + 0.5 * Math.sin(t * 5);
        ctx.fillStyle = 'rgba(245,177,76,' + (0.25 + 0.25 * pulse).toFixed(2) + ')'; ctx.beginPath(); ctx.arc(hx, py(0), 12 + 6 * pulse, 0, 7); ctx.fill();
        ctx.fillStyle = '#F5B14C'; ctx.beginPath(); ctx.arc(hx, py(0), 4, 0, 7); ctx.fill();
        ctx.font = '600 13.5px Archivo, sans-serif'; ctx.textAlign = hx > LW - 140 ? 'right' : 'left'; ctx.fillText('Boom on the ground', hx + (hx > LW - 140 ? -14 : 14), py(0) - 12); ctx.textAlign = 'left';
      } else if (ray.turn) {
        var ti = 0; for (i = 0; i < P.length; i++) if (P[i][1] <= ray.turn[1] + 1) { ti = i; break; }
        var tp = P[ti], tx = px(tp[0] - ray.V * tp[2]), ty = py(tp[1]);
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(tx, ty, 6, 0, 7); ctx.stroke();
        ctx.fillStyle = '#fff'; ctx.font = '600 13.5px Archivo, sans-serif'; ctx.fillText('Turns back up', tx + 12, ty + 5);
        ctx.fillStyle = '#9FB3C8'; ctx.font = '12.5px Archivo, sans-serif'; ctx.fillText('Quiet on the ground', LW / 2 - 50, py(0) + 22);
      }
      ctx.save(); ctx.translate(px(0), py(H)); ctx.scale(1.6, 1.6); ctx.fillStyle = '#fff'; ctx.fill(new Path2D(PLANE)); ctx.restore();
      ctx.fillStyle = '#C9DAEB'; ctx.font = '12.5px Archivo, sans-serif'; ctx.textAlign = 'right'; ctx.fillText('15 km', px(0) - 22, py(H) + 4); ctx.textAlign = 'left';
    }
    function loop(now) { if (!live) return; var dt = Math.min(0.05, (now - last) / 1000); if (!(dt >= 0)) dt = 0.016; last = now; t += dt; draw(); requestAnimationFrame(loop); }
    onView(cv, function (v) { live = v && !reduce; if (live) { last = performance.now(); requestAnimationFrame(loop); } else draw(); });
    draw();
  })();
})();
