/* Vyadh calculators: live animated engineering diagram for each calculator.
   Inputs ease towards new values every frame, and results are recomputed with the page's own calc(), so the picture always matches the numbers. */
(function () {
  const C = { bg0: '#2B2E33', bg1: '#16181A', line: '#A5D4FF', dim: 'rgba(165,212,255,.35)', faint: 'rgba(165,212,255,.14)', txt: '#EAF1F8', mute: '#8FAACA', or: '#E0874A', gold: '#FFC56E', grn: '#7DE3C3', red: '#FF6B57', blue: '#2E8FE0' };
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let cv, g, W = 0, H = 0, slug, calcF, argsF, T = null, D = null, run = false, vis = true, last = 0, S = {};
  const F = (v, d) => (v == null || !isFinite(v)) ? '–' : Math.abs(v) >= 1e6 ? v.toExponential(2) : v.toLocaleString('en-IN', { minimumFractionDigits: d, maximumFractionDigits: d });
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  function size() { const r = cv.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1); W = r.width; H = r.height; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); g.setTransform(dpr, 0, 0, dpr, 0, 0); }
  function txt(s, x, y, o = {}) { g.font = `${o.w || 400} ${o.s || 12.5}px Archivo, system-ui, sans-serif`; g.fillStyle = o.c || C.txt; g.textAlign = o.a || 'left'; g.textBaseline = o.b || 'alphabetic'; g.fillText(s, x, y); }
  function pill(s, x, y, o = {}) { g.font = `${o.w || 500} ${o.s || 12.5}px Archivo, system-ui, sans-serif`; const w = g.measureText(s).width + 16, a = o.a || 'left', x0 = a === 'center' ? x - w / 2 : a === 'right' ? x - w : x;
    g.fillStyle = o.bg || 'rgba(22,24,26,.78)'; rr(x0, y - 13, w, 22, 11); g.fill(); if (o.bd) { g.strokeStyle = o.bd; g.lineWidth = 1; g.stroke(); } txt(s, x0 + 8, y + 2, { c: o.c || C.txt, w: o.w || 500, s: o.s || 12.5 }); }
  function rr(x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function arrow(x1, y1, x2, y2, c, w = 2, hd = 8) { const a = Math.atan2(y2 - y1, x2 - x1), L = Math.hypot(x2 - x1, y2 - y1); if (L < 1) return; g.strokeStyle = g.fillStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2 - Math.cos(a) * hd * .8, y2 - Math.sin(a) * hd * .8); g.stroke();
    g.beginPath(); g.moveTo(x2, y2); g.lineTo(x2 - hd * Math.cos(a - .42), y2 - hd * Math.sin(a - .42)); g.lineTo(x2 - hd * Math.cos(a + .42), y2 - hd * Math.sin(a + .42)); g.closePath(); g.fill(); }
  function line(pts, c, w = 2, dash) { g.strokeStyle = c; g.lineWidth = w; if (dash) g.setLineDash(dash); g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.stroke(); if (dash) g.setLineDash([]); }
  function mix(a, b, u) { const pa = a.match(/\w\w/g).map(h => parseInt(h, 16)), pb = b.match(/\w\w/g).map(h => parseInt(h, 16)); return `rgb(${pa.map((v, i) => Math.round(v + (pb[i] - v) * u)).join(',')})`; }
  const machCol = m => m < 1 ? mix('#2E8FE0', '#7DE3C3', clamp(m, 0, 1)) : mix('#FFC56E', '#E0452E', clamp((m - 1) / 3, 0, 1));
  function stars(n) { if (!S.stars) { S.stars = []; for (let i = 0; i < n; i++) S.stars.push([Math.random(), Math.random(), Math.random()]); } S.stars.forEach(s => { g.fillStyle = `rgba(255,255,255,${.2 + .5 * s[2]})`; g.fillRect(s[0] * W, s[1] * H, 1.2, 1.2); }); }
  function earth(x, y, r) { const gr = g.createRadialGradient(x - r * .35, y - r * .35, r * .1, x, y, r); gr.addColorStop(0, '#5FB0F0'); gr.addColorStop(.6, '#1F5E99'); gr.addColorStop(1, '#2A2D32');
    const at = g.createRadialGradient(x, y, r, x, y, r * 1.18); at.addColorStop(0, 'rgba(125,200,255,.45)'); at.addColorStop(1, 'rgba(125,200,255,0)'); g.fillStyle = at; g.beginPath(); g.arc(x, y, r * 1.18, 0, 7); g.fill();
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.save(); g.beginPath(); g.arc(x, y, r, 0, 7); g.clip(); g.fillStyle = 'rgba(125,227,195,.35)';
    [[-.3, -.2, .35, .22], [.25, .1, .28, .35], [-.1, .45, .3, .14], [.4, -.45, .2, .12]].forEach(c => { g.beginPath(); g.ellipse(x + c[0] * r, y + c[1] * r, c[2] * r, c[3] * r, .4, 0, 7); g.fill(); }); g.restore(); }
  function plane(x, y, s, ang = 0, c = '#EAF1F8') { g.save(); g.translate(x, y); g.rotate(ang); g.scale(s, s); g.fillStyle = c; g.beginPath();
    g.moveTo(14, 0); g.quadraticCurveTo(12, -2, 6, -2); g.lineTo(-10, -2); g.lineTo(-14, -7); g.lineTo(-16, -7); g.lineTo(-14, -1); g.lineTo(-14, 1); g.lineTo(-10, 2); g.lineTo(6, 2); g.quadraticCurveTo(12, 2, 14, 0); g.fill();
    g.beginPath(); g.moveTo(2, 0); g.lineTo(-4, 9); g.lineTo(-7, 9); g.lineTo(-4, 0); g.fill(); g.restore(); }
  function sky(top = '#33373D', bot = '#464B53') { const s = g.createLinearGradient(0, 0, 0, H); s.addColorStop(0, top); s.addColorStop(1, bot); g.fillStyle = s; g.fillRect(0, 0, W, H); }

  /* ---------- scenes: (o = eased inputs, r = results, t = seconds, dt) ---------- */
  const SC = {};
  SC['isentropic-flow-calculator'] = (o, r, t, dt) => {
    const M = clamp(o.M, 0.01, 6), gm = clamp(o.g, 1.01, 2), AR = (m) => (1 / m) * Math.pow((2 / (gm + 1)) * (1 + (gm - 1) / 2 * m * m), (gm + 1) / (2 * (gm - 1)));
    const Am = AR(M), Ain = Math.max(2.4, M < 1 ? Am * 1.25 : 2.4), Aex = Math.max(1.5, M > 1 ? Am * 1.18 : 1.5), xt = .42;
    const Ax = u => u < xt ? 1 + (Ain - 1) * Math.pow(Math.cos(u / xt * Math.PI / 2), 2) : 1 + (Aex - 1) * Math.pow(Math.sin((u - xt) / (1 - xt) * Math.PI / 2), 2);
    const inv = (A, sup) => { let lo = sup ? 1 : 1e-4, hi = sup ? 50 : 1; for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2, f = AR(m) - A; if ((f > 0) === !sup) lo = m; else hi = m; } return (lo + hi) / 2; };
    /* where is the station? subsonic: converging part; supersonic: diverging part */
    let us = xt; if (Math.abs(M - 1) > 1e-3) { let lo = M < 1 ? 0 : xt, hi = M < 1 ? xt : 1; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2, f = Ax(m) - Am; if (M < 1 ? f > 0 : f < 0) lo = m; else hi = m; } us = (lo + hi) / 2; }
    const x0 = 34, x1 = W - 34, cy = H * .54, rmax = H * .36 / Math.sqrt(Math.max(Ain, Aex)), X = u => x0 + (x1 - x0) * u, Rr = u => Math.sqrt(Ax(u)) * rmax;
    const supFlow = M > 1;
    /* fill with Mach colour */
    const grd = g.createLinearGradient(x0, 0, x1, 0); for (let k = 0; k <= 10; k++) { const u = k / 10, m = u <= xt ? inv(Ax(u), false) : supFlow ? inv(Ax(u), true) : inv(Ax(u), false); grd.addColorStop(u, machCol(m)); }
    g.globalAlpha = .28; g.fillStyle = grd; g.beginPath(); for (let k = 0; k <= 80; k++) { const u = k / 80; g.lineTo(X(u), cy - Rr(u)); } for (let k = 80; k >= 0; k--) { const u = k / 80; g.lineTo(X(u), cy + Rr(u)); } g.closePath(); g.fill(); g.globalAlpha = 1;
    /* particles */
    if (!S.p) { S.p = []; for (let i = 0; i < 120; i++) S.p.push([Math.random(), Math.random() * 2 - 1]); }
    S.p.forEach(p => { const u = p[0], m = u <= xt ? inv(Ax(u), false) : supFlow ? inv(Ax(u), true) : inv(Ax(u), false), v = m / Math.sqrt(1 + (gm - 1) / 2 * m * m); p[0] += dt * .12 * (v + .08) / Math.sqrt(Ax(u)) * 1.6; if (p[0] > 1) { p[0] = 0; p[1] = Math.random() * 2 - 1; }
      g.fillStyle = machCol(m); g.globalAlpha = .9; g.fillRect(X(p[0]), cy + p[1] * Rr(p[0]) * .9, 2.2 + v * 3, 1.6); }); g.globalAlpha = 1;
    /* walls */
    g.lineWidth = 3; g.strokeStyle = '#C9D7E5'; [-1, 1].forEach(sg => { g.beginPath(); for (let k = 0; k <= 80; k++) { const u = k / 80; g.lineTo(X(u), cy + sg * Rr(u)); } g.stroke(); });
    /* station and Mach waves */
    const xs = X(us), rs = Rr(us); line([[xs, cy - rs - 6], [xs, cy + rs + 6]], C.or, 2, [5, 4]);
    if (M > 1) { const mu = Math.asin(1 / M), L = Math.min(rs * 1.6, 90); g.globalAlpha = .7; line([[xs - L * Math.cos(mu), cy - L * Math.sin(mu)], [xs, cy], [xs - L * Math.cos(mu), cy + L * Math.sin(mu)]], C.gold, 1.5); g.globalAlpha = 1; pill(`μ = ${F(r.mu, 1)}°`, xs - L * Math.cos(mu) - 6, cy - L * Math.sin(mu) - 4, { a: 'right', c: C.gold }); }
    txt('throat A*', X(xt), cy + Rr(xt) + 18, { a: 'center', c: C.mute, s: 11.5 });
    pill(`M = ${F(M, 2)}   A/A* = ${F(r.AAs, 3)}`, xs, 20, { a: 'center', c: '#fff', bd: C.or });
    pill(M < 1 ? 'subsonic' : M > 1 ? 'supersonic' : 'sonic', W - 12, H - 12, { a: 'right', c: M < 1 ? C.grn : C.gold });
    pill(`T/T₀ ${F(r.TT0, 3)}  ·  p/p₀ ${F(r.pp0, 3)}`, 12, H - 12, { c: C.mute });
  };
  SC['standard-atmosphere-calculator'] = (o, r, t, dt) => {
    const h = clamp(o.h, 0, 20), k = h / 20; sky(mix('#2C6FB3', '#0F1012', clamp(k * 1.1, 0, 1)), mix('#BFDCF2', '#393E44', clamp(k * .9, 0, 1)));
    const top = 42, bot = H - 26, Y = z => bot - (bot - top) * z / 20, ax = 46;
    /* density dots */
    if (!S.d) { S.d = []; for (let i = 0; i < 260; i++) S.d.push([Math.random(), Math.random()]); }
    S.d.forEach(p => { const z = p[1] * 20, rho = z <= 11 ? Math.pow(1 - .0225577 * z, 4.2559) : .2971 * Math.exp(-(z - 11) / 6.34); if (p[0] * 1.0 > rho) return; p[0] = (p[0] + dt * .01) % 1; g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(ax + 10 + (p[0] * 7.3 % 1) * (W * .52 - ax), Y(z), 1.6, 1.6); });
    g.fillStyle = '#2f5a2a'; g.fillRect(0, bot, W, H - bot);
    for (let z = 0; z <= 20; z += 5) { line([[ax - 4, Y(z)], [W * .56, Y(z)]], 'rgba(255,255,255,.12)', 1); txt(z + ' km', ax - 8, Y(z) + 4, { a: 'right', c: '#DDEBF7', s: 11 }); }
    txt('tropopause 11 km', W * .56, Y(11) - 5, { a: 'right', c: 'rgba(255,255,255,.55)', s: 11 });
    const px = ax + 30 + ((t * 40) % (W * .52 - ax - 30)); plane(px, Y(h), 1.1, 0); line([[ax, Y(h)], [W * .56, Y(h)]], C.or, 1.5, [4, 4]);
    /* temperature profile panel */
    const x0 = W * .62, x1 = W - 18, TX = T => x0 + (x1 - x0) * (T - 200) / 100;
    g.fillStyle = 'rgba(22,24,26,.55)'; rr(x0 - 10, top - 6, x1 - x0 + 20, bot - top + 12, 10); g.fill();
    const pts = []; for (let z = 0; z <= 20; z += .25) pts.push([TX(z <= 11 ? 288.15 - 6.5 * z : 216.65), Y(z)]); line(pts, C.gold, 2.5);
    [200, 250, 300].forEach(T => txt(T + ' K', TX(T), bot + 14, { a: 'center', c: '#DDEBF7', s: 10.5 }));
    g.fillStyle = C.or; g.beginPath(); g.arc(TX(r.T), Y(h), 6, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke();
    pill(`${F(r.T, 1)} K  ·  ${F(r.T - 273.15, 1)} °C`, x0 + 2, top + 10, { c: C.gold });
    pill(`ρ ${F(r.rho, 3)} kg/m³  ·  a ${F(r.a, 0)} m/s`, 12, 18, { c: '#fff' });
  };
  SC['orbital-velocity-calculator'] = (o, r, t, dt) => {
    stars(90); const RE = 6378.137, rad = RE + Math.max(-RE * .9, o.h), cx = W * .4, cy = H / 2, s = Math.min(H * .42, W * .3) / Math.max(rad, RE * 1.15), re = RE * s, ro = rad * s;
    earth(cx, cy, re); g.strokeStyle = C.dim; g.lineWidth = 1.5; g.setLineDash([3, 5]); g.beginPath(); g.arc(cx, cy, ro, 0, 7); g.stroke(); g.setLineDash([]);
    const Tv = clamp(5 * Math.sqrt((r.T || 92) / 92), 3, 22); S.a = (S.a || 0) + (RM ? 0 : dt * 2 * Math.PI / Tv); const a = S.a, sx = cx + Math.cos(a) * ro, sy = cy - Math.sin(a) * ro;
    /* trail */
    for (let k = 0; k < 40; k++) { const b = a - k * .02; g.fillStyle = `rgba(255,197,110,${.5 * (1 - k / 40)})`; g.fillRect(cx + Math.cos(b) * ro - 1, cy - Math.sin(b) * ro - 1, 2.4, 2.4); }
    g.save(); g.translate(sx, sy); g.rotate(-a); g.fillStyle = '#DDE7F2'; g.fillRect(-4, -4, 8, 8); g.fillStyle = C.blue; g.fillRect(-14, -2, 9, 4); g.fillRect(5, -2, 9, 4); g.restore();
    const vl = clamp(r.v / 7.67 * 44, 18, 80); arrow(sx, sy, sx - Math.sin(a) * vl, sy - Math.cos(a) * vl, C.gold, 2.2);
    line([[cx, cy], [sx, sy]], 'rgba(255,255,255,.18)', 1);
    const xr = W * .74; pill(`v = ${F(r.v, 3)} km/s`, xr, 30, { c: C.gold, a: 'center' }); pill(`one orbit ${F(r.T, 1)} min`, xr, 60, { a: 'center' }); pill(`escape ${F(r.ve, 2)} km/s`, xr, 90, { a: 'center', c: C.mute }); pill(`${F(r.rev, 2)} orbits a day`, xr, 120, { a: 'center', c: C.mute });
    pill(`altitude ${F(o.h, 0)} km`, 12, H - 12, { c: C.mute });
  };
  SC['hohmann-transfer-calculator'] = (o, r, t, dt) => {
    stars(90); const RE = 6378.137, r1 = RE + Math.max(0, o.h1), r2 = RE + Math.max(0, o.h2), rmx = Math.max(r1, r2), cx = W * .38, cy = H / 2, s = Math.min(H * .43, W * .3) / rmx;
    earth(cx, cy, RE * s); g.lineWidth = 1.5; g.strokeStyle = C.dim; [r1, r2].forEach(rr_ => { g.beginPath(); g.arc(cx, cy, rr_ * s, 0, 7); g.stroke(); });
    const a = (r1 + r2) / 2, e = Math.abs(r2 - r1) / (r1 + r2), up = r2 >= r1, b = a * Math.sqrt(1 - e * e), fx = (up ? -1 : 1) * a * e;
    /* transfer half-ellipse: from (r1,0) to (-r2,0) */
    const E = th => [cx + (up ? (Math.cos(th) * a - a * e) : (Math.cos(th) * a + a * e)) * s, cy - Math.sin(th) * b * s];
    line(Array.from({ length: 61 }, (_, k) => E(Math.PI * k / 60)), C.gold, 2, [6, 5]);
    /* mission loop: 0-1 orbit r1, 1-2 transfer, 2-3 orbit r2 */
    S.u = ((S.u || 0) + (RM ? 0 : dt / 2.4)) % 3; const u = S.u; let p, burn = null;
    if (u < 1) { const th = Math.PI * 2 * (u - 1) * .5; p = [cx + Math.cos(th) * r1 * s, cy - Math.sin(th) * r1 * s]; if (u > .92) burn = 1; }
    else if (u < 2) { const k = u - 1, M_ = Math.PI * k; let Ea = M_; for (let i = 0; i < 8; i++) { const ee = up ? e : -e; Ea = Ea - (Ea - ee * Math.sin(Ea) - M_) / (1 - ee * Math.cos(Ea)); } p = E(Ea); if (k > .92) burn = 2; if (k < .08) burn = 1; }
    else { const th = Math.PI + Math.PI * (u - 2) * .5; p = [cx + Math.cos(th) * r2 * s, cy - Math.sin(th) * r2 * s]; if (u < 2.08) burn = 2; }
    if (burn) { const bp = burn === 1 ? [cx + r1 * s, cy] : [cx - r2 * s, cy]; const gl = g.createRadialGradient(bp[0], bp[1], 0, bp[0], bp[1], 22); gl.addColorStop(0, 'rgba(255,200,120,.9)'); gl.addColorStop(1, 'rgba(255,120,40,0)'); g.fillStyle = gl; g.beginPath(); g.arc(bp[0], bp[1], 22, 0, 7); g.fill(); }
    g.fillStyle = '#fff'; g.beginPath(); g.arc(p[0], p[1], 4, 0, 7); g.fill();
    pill(`Δv₁ ${F(r.dv1, 3)}`, cx + r1 * s + 8, cy + 22, { c: C.gold }); pill(`Δv₂ ${F(r.dv2, 3)}`, cx - r2 * s - 8, cy + 22, { a: 'right', c: C.gold });
    const xr = W * .8; pill(`total ${F(r.dv, 3)} km/s`, xr, 30, { a: 'center', c: '#fff', bd: C.gold }); pill(`coast ${F(r.tt, 2)} h`, xr, 60, { a: 'center' });
  };
  SC['rocket-equation-calculator'] = (o, r, t, dt) => {
    sky('#1C1E21', '#363A41'); stars(40);
    const pf = clamp(r.pf || 0, 0, .99), cx = W * .2, top = 22, bot = H - 30, bw = 34, by = top + 30;
    /* flame */
    const fl = clamp((r.ve || 2900) / 4500, .3, 1.3) * 60 * (RM ? 1 : (.9 + .2 * Math.sin(t * 30)));
    const fg = g.createLinearGradient(0, bot, 0, bot + fl); fg.addColorStop(0, 'rgba(255,245,210,.95)'); fg.addColorStop(.4, 'rgba(255,170,70,.8)'); fg.addColorStop(1, 'rgba(255,90,40,0)'); g.fillStyle = fg; g.beginPath(); g.moveTo(cx - 12, bot); g.quadraticCurveTo(cx, bot + fl * 1.4, cx + 12, bot); g.fill();
    /* body + tank cutaway */
    g.fillStyle = '#DCE7F2'; g.beginPath(); g.moveTo(cx, top); g.quadraticCurveTo(cx + bw / 2, top + 14, cx + bw / 2, by); g.lineTo(cx + bw / 2, bot); g.lineTo(cx - bw / 2, bot); g.lineTo(cx - bw / 2, by); g.quadraticCurveTo(cx - bw / 2, top + 14, cx, top); g.fill();
    g.fillStyle = C.blue; g.beginPath(); g.moveTo(cx + bw / 2, bot - 26); g.lineTo(cx + bw / 2 + 16, bot + 4); g.lineTo(cx + bw / 2, bot); g.moveTo(cx - bw / 2, bot - 26); g.lineTo(cx - bw / 2 - 16, bot + 4); g.lineTo(cx - bw / 2, bot); g.fill();
    const tk0 = by + 10, tk1 = bot - 8, lev = tk1 - (tk1 - tk0) * pf * (RM ? 1 : (1 - .02 * Math.sin(t * 3)));
    g.fillStyle = '#202226'; g.fillRect(cx - bw / 2 + 5, tk0, bw - 10, tk1 - tk0); const lg = g.createLinearGradient(0, lev, 0, tk1); lg.addColorStop(0, '#FFC56E'); lg.addColorStop(1, '#E0874A'); g.fillStyle = lg; g.fillRect(cx - bw / 2 + 5, lev, bw - 10, tk1 - lev);
    txt(`${F(pf * 100, 0)}% propellant`, cx + bw / 2 + 22, (lev + tk1) / 2, { c: C.gold, s: 12 });
    /* Δv gauge with mission markers */
    const gx0 = W * .46, gx1 = W - 24, gy = H * .52, vmax = Math.max(12000, (r.dv || 0) * 1.15), GX = v => gx0 + (gx1 - gx0) * v / vmax;
    g.fillStyle = 'rgba(165,212,255,.12)'; rr(gx0, gy - 9, gx1 - gx0, 18, 9); g.fill();
    const gg = g.createLinearGradient(gx0, 0, gx1, 0); gg.addColorStop(0, '#2E8FE0'); gg.addColorStop(1, '#7DE3C3'); g.fillStyle = gg; rr(gx0, gy - 9, Math.max(18, GX(clamp(r.dv || 0, 0, vmax)) - gx0), 18, 9); g.fill();
    [[2000, 'sounding\nrocket'], [7800, 'orbit\nspeed'], [9400, 'reach\nLEO'], [11200, 'escape']].forEach(([v, l], i) => { if (v > vmax) return; const x = GX(v); line([[x, gy - 14], [x, gy + 14]], 'rgba(255,255,255,.5)', 1); l.split('\n').forEach((s, j) => txt(s, x, (i % 2 ? gy + 30 : gy - 32) + j * 13, { a: 'center', c: C.mute, s: 11 })); });
    pill(`Δv = ${F(r.dv, 0)} m/s`, (gx0 + gx1) / 2, 24, { a: 'center', c: '#fff', bd: C.grn });
    pill(`mass ratio ${F(r.mr, 2)}  ·  vₑ ${F(r.ve, 0)} m/s`, (gx0 + gx1) / 2, H - 16, { a: 'center', c: C.mute });
  };
  SC['stall-speed-calculator'] = (o, r, t, dt) => {
    sky();
    /* airspeed indicator */
    const cx = W * .25, cy = H * .54, R_ = Math.min(H * .4, W * .2), kt = r.kt || 0, vmax = Math.max(100, Math.ceil(kt * 2.2 / 20) * 20), A = v => Math.PI * .75 + Math.PI * 1.5 * clamp(v / vmax, 0, 1);
    g.fillStyle = '#1B1D20'; g.beginPath(); g.arc(cx, cy, R_ + 6, 0, 7); g.fill(); g.strokeStyle = '#464B53'; g.lineWidth = 2; g.stroke();
    const arc = (v0, v1, c, rw) => { g.strokeStyle = c; g.lineWidth = rw; g.beginPath(); g.arc(cx, cy, R_ - 8, A(v0), A(v1)); g.stroke(); };
    arc(kt, Math.min(vmax, kt * 1.9), '#EAF1F8', 6); arc(kt * 1.9, Math.min(vmax, kt * 2.15), C.gold, 6); arc(0, kt, 'rgba(255,107,87,.65)', 6);
    for (let v = 0; v <= vmax; v += vmax / 10) { const a = A(v); line([[cx + Math.cos(a) * (R_ - 18), cy + Math.sin(a) * (R_ - 18)], [cx + Math.cos(a) * (R_ - 4), cy + Math.sin(a) * (R_ - 4)]], '#C9D7E5', 1.5); txt(Math.round(v), cx + Math.cos(a) * (R_ - 30), cy + Math.sin(a) * (R_ - 30) + 4, { a: 'center', c: '#C9D7E5', s: 10 }); }
    const nv = kt * (RM ? 1 : 1 + .012 * Math.sin(t * 5)), na = A(nv); line([[cx - Math.cos(na) * 10, cy - Math.sin(na) * 10], [cx + Math.cos(na) * (R_ - 14), cy + Math.sin(na) * (R_ - 14)]], C.or, 3); g.fillStyle = '#EAF1F8'; g.beginPath(); g.arc(cx, cy, 5, 0, 7); g.fill();
    txt('KNOTS', cx, cy + R_ * .45, { a: 'center', c: C.mute, s: 10, w: 600 });
    /* banked aircraft, front view, with lift and weight */
    const n = Math.max(1, o.n || 1), phi = Math.acos(clamp(1 / n, 0, 1)), px = W * .7, py = H * .5, sc = Math.min(W * .22, 120);
    g.save(); g.translate(px, py); g.rotate(phi * (RM ? 1 : 1 + .03 * Math.sin(t))); g.fillStyle = '#EAF1F8'; rr(-sc, -3, sc * 2, 6, 3); g.fill(); g.beginPath(); g.arc(0, 0, 11, 0, 7); g.fill(); g.fillStyle = C.blue; rr(-4, -26, 8, 20, 3); g.fill();
    arrow(0, -4, 0, -24 - 34 * n, C.grn, 2.5); g.restore();
    arrow(px, py + 6, px, py + 56, C.red, 2.5); txt('W', px + 8, py + 52, { c: C.red, w: 600 }); txt(`L = ${F(n, 2)}W`, px + Math.sin(phi) * (40 + 34 * n) + 8, py - Math.cos(phi) * (40 + 34 * n), { c: C.grn, w: 600 });
    pill(`stall ${F(r.kt, 1)} kt  ·  ${F(r.kmh, 0)} km/h`, W * .7, 22, { a: 'center', c: '#fff', bd: C.or }); pill(n > 1.001 ? `bank ${F(phi * 180 / Math.PI, 0)}°  ·  n = ${F(n, 2)}` : 'level flight, n = 1', W * .7, H - 14, { a: 'center', c: C.mute });
  };
  SC['drag-polar-calculator'] = (o, r, t, dt) => {
    sky('#25282D', '#1E2024');
    /* polar plot CL vs CD with tangent */
    const x0 = 46, x1 = W * .52, y0 = H - 30, y1 = 18, cd0 = Math.max(1e-4, o.cd0), K = r.K || .05, clm = Math.max(1.6, (r.cl || .7) * 2), cdm = cd0 + K * clm * clm;
    const X = cd => x0 + (x1 - x0) * cd / cdm, Y = cl => y0 - (y0 - y1) * cl / clm;
    line([[x0, y1], [x0, y0], [x1, y0]], 'rgba(255,255,255,.3)', 1); txt('C_D', x1, y0 + 16, { a: 'right', c: C.mute, s: 11 }); txt('C_L', x0 - 8, y1 + 8, { a: 'right', c: C.mute, s: 11 });
    const pts = []; for (let k = 0; k <= 60; k++) { const cl = clm * k / 60; pts.push([X(cd0 + K * cl * cl), Y(cl)]); } line(pts, C.line, 2.5);
    const cls = r.cl || .7, cds = cd0 + K * cls * cls; const ext = 1.25; line([[X(0), Y(0)], [X(cds * ext), Y(cls * ext)]], C.gold, 1.8, [6, 4]);
    g.fillStyle = C.or; g.beginPath(); g.arc(X(cds), Y(cls), 6, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke();
    pill(`(L/D)max ${F(r.LD, 2)}`, X(cds) + 10, Y(cls) + 4, { c: C.gold });
    /* glide */
    const gx0 = W * .58, gx1 = W - 14, ang = Math.atan(1 / Math.max(1, r.LD || 10)), len = gx1 - gx0, ex = 5, gyB = H - 40, gyT = Math.max(24, gyB - len * Math.tan(ang) * ex);
    g.fillStyle = '#183a2a'; g.fillRect(gx0, gyB + 4, gx1 - gx0, H - gyB - 4); txt('height ×5', gx1, 16, { a: 'right', c: C.mute, s: 10.5 });
    line([[gx0, gyT], [gx1, gyB]], 'rgba(255,255,255,.35)', 1, [3, 5]);
    const u = RM ? .5 : (t * .12) % 1; plane(gx0 + len * u, gyT + (gyB - gyT) * u, 1.1, Math.atan2(gyB - gyT, len));
    pill(`glide 1 : ${F(r.LD, 1)}  ·  ${F(ang * 180 / Math.PI, 1)}°`, (gx0 + gx1) / 2, H - 14, { a: 'center', c: C.mute });
  };
  SC['turn-performance-calculator'] = (o, r, t, dt) => {
    sky('#25282D', '#1E2024');
    const cx = W * .33, cy = H / 2, Rv = Math.min(H * .38, W * .26); g.strokeStyle = C.dim; g.lineWidth = 1.5; g.setLineDash([4, 5]); g.beginPath(); g.arc(cx, cy, Rv, 0, 7); g.stroke(); g.setLineDash([]);
    const wv = clamp((r.w || 5) / 5.4 * 1.1, .2, 5); S.a = (S.a || 0) + (RM ? 0 : dt * wv); const a = S.a, px = cx + Math.cos(a) * Rv, py = cy + Math.sin(a) * Rv;
    for (let k = 0; k < 30; k++) { const b = a - k * .035; g.fillStyle = `rgba(165,212,255,${.45 * (1 - k / 30)})`; g.fillRect(cx + Math.cos(b) * Rv - 1, cy + Math.sin(b) * Rv - 1, 2.2, 2.2); }
    line([[cx, cy], [px, py]], 'rgba(255,197,110,.6)', 1.5); plane(px, py, 1.2, a + Math.PI / 2); g.fillStyle = C.gold; g.beginPath(); g.arc(cx, cy, 3, 0, 7); g.fill();
    pill(`R = ${F(r.R, 0)} m`, cx, cy + 22, { a: 'center', c: C.gold });
    /* front view */
    const fx = W * .78, fy = H * .52, phi = clamp(o.phi, 0, 89) * Math.PI / 180, sc = Math.min(W * .16, 80);
    g.save(); g.translate(fx, fy); g.rotate(phi); g.fillStyle = '#EAF1F8'; rr(-sc, -3, sc * 2, 6, 3); g.fill(); g.beginPath(); g.arc(0, 0, 9, 0, 7); g.fill(); g.fillStyle = C.blue; rr(-3, -20, 6, 16, 3); g.fill();
    const Lp = 30 + 26 * (r.n || 1); arrow(0, -4, 0, -Lp, C.grn, 2.5); g.restore();
    arrow(fx, fy + 4, fx, fy + 44, C.red, 2.2); const lx = fx + Math.sin(phi) * 30, ly = fy - Math.cos(phi) * 30; arrow(fx, fy, fx + Math.sin(phi) * (30 + 26 * (r.n || 1)), fy, C.gold, 1.6, 6);
    g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = 1; g.beginPath(); g.arc(fx, fy, 26, -Math.PI / 2, -Math.PI / 2 + phi); g.stroke(); txt(`φ ${F(o.phi, 0)}°`, fx + 4, fy - 32, { c: '#fff', s: 11.5 });
    pill(`n = ${F(r.n, 2)} g  ·  ${F(r.w, 2)}°/s`, fx, 22, { a: 'center', c: '#fff', bd: C.grn }); pill(`360° in ${F(r.t360, 0)} s`, fx, H - 14, { a: 'center', c: C.mute });
  };
  SC['reynolds-number-calculator'] = (o, r, t, dt) => {
    sky('#1E2024', '#1E2024'); const Re = r.Re || 0, reg = Re < 2300 ? 0 : Re < 4000 ? 1 : 2, x0 = 18, x1 = W - 18, cy = H * .5, rp = H * .3;
    g.fillStyle = 'rgba(46,143,224,.10)'; g.fillRect(x0, cy - rp, x1 - x0, rp * 2); line([[x0, cy - rp], [x1, cy - rp]], '#C9D7E5', 3); line([[x0, cy + rp], [x1, cy + rp]], '#C9D7E5', 3);
    if (!S.p) { S.p = []; for (let i = 0; i < 160; i++) S.p.push({ x: Math.random(), y: Math.random() * 2 - 1, ph: Math.random() * 7 }); }
    const turb = reg === 2 ? 1 : reg === 1 ? .35 : 0;
    S.p.forEach(p => { const prof = reg === 0 ? 1 - p.y * p.y : Math.pow(Math.max(0, 1 - Math.abs(p.y)), 1 / 7); p.x += dt * (.12 + .25 * prof) * (RM ? 0 : 1); if (p.x > 1) { p.x = 0; }
      if (turb) { p.y += (Math.sin(t * 5 + p.ph + p.x * 20) * .9 + (Math.random() - .5) * 2) * dt * turb * 1.2; if (Math.abs(p.y) > .96) p.y = Math.sign(p.y) * .96; }
      g.fillStyle = reg === 0 ? C.line : reg === 1 ? C.gold : C.or; g.globalAlpha = .85; g.fillRect(x0 + (x1 - x0) * p.x, cy + p.y * rp, 3 + prof * 6, 1.6); }); g.globalAlpha = 1;
    /* dye streak from a needle at the inlet */
    const dx0 = x0 + 30; line([[dx0, cy - rp - 14], [dx0, cy]], '#9FB3C8', 2); g.strokeStyle = C.red; g.lineWidth = 2; g.beginPath();
    for (let k = 0; k <= 80; k++) { const u = k / 80, x = dx0 + (x1 - dx0) * u, spread = turb * u * rp * (.5 + .5 * Math.sin(t * 6 - u * 30)) * (u > .15 ? 1 : u / .15); g.lineTo(x, cy + Math.sin(u * 40 - t * 8) * spread * .5); } g.stroke();
    if (turb > .5) { g.fillStyle = 'rgba(255,107,87,.14)'; g.beginPath(); g.moveTo(dx0 + 40, cy); g.lineTo(x1, cy - rp * .9); g.lineTo(x1, cy + rp * .9); g.fill(); }
    /* velocity profile */
    const vx = W * .8; line([[vx, cy - rp], [vx, cy + rp]], 'rgba(255,255,255,.4)', 1); const vp = []; for (let k = -20; k <= 20; k++) { const y = k / 20, pr = reg === 0 ? 1 - y * y : Math.pow(Math.max(0, 1 - Math.abs(y)), 1 / 7); vp.push([vx + pr * 46, cy + y * rp]); } line(vp, C.grn, 2);
    for (let k = -16; k <= 16; k += 8) { const y = k / 20, pr = reg === 0 ? 1 - y * y : Math.pow(Math.max(0, 1 - Math.abs(y)), 1 / 7); arrow(vx, cy + y * rp, vx + pr * 46, cy + y * rp, 'rgba(125,227,195,.7)', 1.2, 5); }
    pill(`Re = ${Re >= 1e5 ? Re.toExponential(2) : F(Re, 0)}`, 18, 18, { c: '#fff', bd: reg === 0 ? C.line : reg === 1 ? C.gold : C.or }); pill(['laminar', 'transitional', 'turbulent'][reg], W - 18, 18, { a: 'right', c: [C.line, C.gold, C.or][reg] });
  };
  SC['pipe-pressure-drop-calculator'] = (o, r, t, dt) => {
    sky('#1E2024', '#1E2024'); const x0 = 26, x1 = W - 26, py = H * .74, pr = Math.max(8, H * .07), hf = r.hf || 0, drop = .12 + .7 * (1 - Math.exp(-hf / 25)), topY = 22, h0 = py - pr - topY;
    const grd = g.createLinearGradient(x0, 0, x1, 0); grd.addColorStop(0, 'rgba(224,135,74,.45)'); grd.addColorStop(1, 'rgba(46,143,224,.35)'); g.fillStyle = grd; g.fillRect(x0, py - pr, x1 - x0, pr * 2);
    line([[x0, py - pr], [x1, py - pr]], '#C9D7E5', 3); line([[x0, py + pr], [x1, py + pr]], '#C9D7E5', 3);
    if (!S.p) { S.p = []; for (let i = 0; i < 90; i++) S.p.push([Math.random(), Math.random() * 2 - 1]); }
    const sp = clamp((r.V || 1) / 2.5, .15, 3); S.p.forEach(p => { p[0] += dt * .1 * sp * (RM ? 0 : 1); if (p[0] > 1) p[0] = 0; g.fillStyle = 'rgba(234,241,248,.7)'; g.fillRect(x0 + (x1 - x0) * p[0], py + p[1] * pr * .8, 4, 1.4); });
    /* piezometer tubes and hydraulic grade line */
    const n = 6; const hg = []; for (let i = 0; i < n; i++) { const u = (i + .5) / n, x = x0 + (x1 - x0) * u, lev = topY + h0 * drop * u + (RM ? 0 : Math.sin(t * 3 + i) * .8);
      g.fillStyle = 'rgba(165,212,255,.10)'; g.fillRect(x - 5, topY - 6, 10, py - pr - topY + 6); g.fillStyle = 'rgba(46,143,224,.75)'; g.fillRect(x - 4, lev, 8, py - pr - lev); g.strokeStyle = 'rgba(201,215,229,.7)'; g.lineWidth = 1; g.strokeRect(x - 5, topY - 6, 10, py - pr - topY + 6); hg.push([x, lev]); }
    line([[x0, topY], [x1, topY + h0 * drop]], C.gold, 1.5, [6, 4]); txt('hydraulic grade line', x1, topY + h0 * drop - 8, { a: 'right', c: C.gold, s: 11 });
    pill(`head loss ${F(hf, 2)} m  ·  Δp ${F(r.dp, 2)} kPa`, (x0 + x1) / 2, H - 14, { a: 'center', c: '#fff', bd: C.gold });
    pill(`V ${F(r.V, 2)} m/s  ·  f ${F(r.f, 4)}`, x0, H * .5 + 2, { c: C.mute, s: 11.5 });
  };
  SC['beam-deflection-calculator'] = (o, r, t, dt) => {
    sky('#25282D', '#1E2024'); const cs = o.case || 'ssp', cant = cs[0] === 'c', uni = cs.endsWith('u'), x0 = 46, x1 = W - 40, by = H * .4, L = x1 - x0;
    /* exaggerated shape, eased "settle" when the load changes */
    const dv = r.d || 0; if (S.pd == null) S.pd = dv; if (Math.abs(dv - S.pd) > 1e-9) { S.kick = (S.kick || 0) + .35; S.pd = dv; } S.kick = (S.kick || 0) * Math.pow(.02, dt);
    const amp = clamp(14 + 10 * Math.log10(1 + Math.abs(dv)), 8, 46) * (1 + (RM ? 0 : S.kick * Math.sin(t * 22)));
    const shape = u => { if (cs === 'ssp') return u <= .5 ? (3 * u - 4 * u * u * u) : (3 * (1 - u) - 4 * Math.pow(1 - u, 3)); if (cs === 'ssu') return 16 / 5 * (u - 2 * u * u * u + u * u * u * u); if (cs === 'cp') return (3 * u * u - u * u * u) / 2; return (6 * u * u - 4 * u * u * u + u * u * u * u) / 3; };
    const mom = u => { if (cs === 'ssp') return u <= .5 ? 2 * u : 2 * (1 - u); if (cs === 'ssu') return 4 * u * (1 - u); if (cs === 'cp') return 1 - u; return (1 - u) * (1 - u); };
    /* undeformed */ line([[x0, by], [x1, by]], 'rgba(255,255,255,.2)', 1, [4, 4]);
    /* beam coloured by bending moment */
    for (let k = 0; k < 60; k++) { const u0 = k / 60, u1 = (k + 1) / 60; g.strokeStyle = mix('#2E8FE0', '#E0874A', mom((u0 + u1) / 2)); g.lineWidth = 9; g.lineCap = 'butt'; g.beginPath(); g.moveTo(x0 + L * u0, by + amp * shape(u0)); g.lineTo(x0 + L * u1, by + amp * shape(u1)); g.stroke(); }
    /* supports */
    const tri = (x, y) => { g.fillStyle = '#9FB3C8'; g.beginPath(); g.moveTo(x, y + 5); g.lineTo(x - 10, y + 22); g.lineTo(x + 10, y + 22); g.fill(); };
    if (cant) { g.fillStyle = '#9FB3C8'; g.fillRect(x0 - 14, by - 30, 10, 60); for (let k = 0; k < 6; k++) line([[x0 - 14, by - 26 + k * 10], [x0 - 22, by - 18 + k * 10]], '#9FB3C8', 1.5); }
    else { tri(x0, by); tri(x1, by); g.beginPath(); g.arc(x1 - 5, by + 26, 3, 0, 7); g.arc(x1 + 5, by + 26, 3, 0, 7); g.fill(); }
    /* loads */
    if (uni) { for (let k = 0; k <= 12; k++) { const u = k / 12, x = x0 + L * u, y = by + amp * shape(u); arrow(x, y - 34, x, y - 7, C.red, 1.6, 6); } line(Array.from({ length: 13 }, (_, k) => [x0 + L * k / 12, by + amp * shape(k / 12) - 34]), C.red, 1.6); }
    else { const u = cant ? 1 : .5, x = x0 + L * u, y = by + amp * shape(u); arrow(x, y - 52, x, y - 7, C.red, 3, 10); txt(`P = ${F(o.P, 1)} kN`, x + (cant ? -8 : 8), y - 40, { c: C.red, w: 600, a: cant ? 'right' : 'left' }); }
    /* bending moment diagram */
    const my = H - 22, mh = H * .2; g.fillStyle = 'rgba(224,135,74,.25)'; g.beginPath(); g.moveTo(x0, my); for (let k = 0; k <= 60; k++) g.lineTo(x0 + L * k / 60, my - mh * mom(k / 60)); g.lineTo(x1, my); g.closePath(); g.fill();
    line(Array.from({ length: 61 }, (_, k) => [x0 + L * k / 60, my - mh * mom(k / 60)]), C.or, 1.5); line([[x0, my], [x1, my]], 'rgba(255,255,255,.3)', 1); txt('bending moment', x0, my + 14, { c: C.mute, s: 11 });
    const um = cs === 'ssp' || cs === 'ssu' ? .5 : 1; pill(`δmax ${F(dv, 3)} mm`, x0 + L * um, by + amp * shape(um) + 26, { a: 'center', c: '#fff', bd: C.line });
    pill(`Mmax ${F(r.M, 2)} kN·m  ·  σ ${F(r.s, 1)} MPa`, W - 12, 18, { a: 'right', c: C.gold });
  };
  SC['shaft-torsion-calculator'] = (o, r, t, dt) => {
    sky('#25282D', '#1E2024'); const x0 = W * .2, x1 = W * .86, cy = H * .5, rad = clamp((o.d || 30) / 2 * 1.4, 14, H * .22);
    /* motor and load */
    g.fillStyle = '#464B53'; rr(x0 - 70, cy - 36, 64, 72, 8); g.fill(); txt('motor', x0 - 38, cy + 4, { a: 'center', c: '#DCE7F2', s: 11.5 }); g.fillStyle = '#3a4652'; rr(x1 + 6, cy - 30, 46, 60, 8); g.fill(); txt('load', x1 + 29, cy + 4, { a: 'center', c: '#DCE7F2', s: 11.5 });
    const sg = g.createLinearGradient(0, cy - rad, 0, cy + rad); sg.addColorStop(0, '#6F8094'); sg.addColorStop(.35, '#E3EAF2'); sg.addColorStop(1, '#464B53'); g.fillStyle = sg; g.fillRect(x0, cy - rad, x1 - x0, rad * 2);
    /* surface lines: rotate with speed, twist along length */
    const spin = RM ? 0 : (S.sp = (S.sp || 0) + dt * clamp((o.N || 1440) / 1440 * 3, .3, 8)), tw = clamp((r.th || 0) * Math.PI / 180 * 12, 0, Math.PI * 1.4);
    for (let k = 0; k < 8; k++) { const pts = []; let vis_ = false; for (let j = 0; j <= 40; j++) { const u = j / 40, a = spin + k * Math.PI / 4 + tw * u, z = Math.cos(a); if (z > 0) { pts.push([x0 + (x1 - x0) * u, cy + Math.sin(a) * rad]); vis_ = true; } else if (pts.length) { line(pts, 'rgba(34,37,41,.55)', 1.4); pts.length = 0; } } if (pts.length) line(pts, 'rgba(34,37,41,.55)', 1.4); }
    /* torque arrows */
    const ta = (x, dir) => { g.strokeStyle = C.gold; g.lineWidth = 2.2; g.beginPath(); g.ellipse(x, cy, 10, rad + 12, 0, dir > 0 ? -1.2 : 1.9, dir > 0 ? 1.2 : 4.4); g.stroke(); const a = dir > 0 ? 1.2 : 4.4, px = x + 10 * Math.cos(a), py = cy + (rad + 12) * Math.sin(a); arrow(px - dir * 2, py - 6 * dir, px + dir * 3, py + 2 * dir, C.gold, 2, 8); };
    ta(x0 + 22, 1); ta(x1 - 22, -1);
    pill(`T = ${F(r.T, 1)} N·m`, (x0 + x1) / 2, 20, { a: 'center', c: C.gold }); const ok = (r.tau || 0) <= (o.ta || 0);
    pill(`τ ${F(r.tau, 1)} MPa ${ok ? '≤' : '>'} ${F(o.ta, 0)} allowed`, (x0 + x1) / 2, H - 14, { a: 'center', c: ok ? C.grn : C.red, bd: ok ? C.grn : C.red }); pill(`twist ${F(r.th, 3)}°`, W - 12, 20, { a: 'right', c: C.mute });
  };
  SC['column-buckling-calculator'] = (o, r, t, dt) => {
    sky('#25282D', '#1E2024'); const end = o.end || 'pp', cx = W * .34, y0 = 34, y1 = H - 24, L = y1 - y0, amp = 26 * (RM ? 1 : .75 + .25 * Math.sin(t * 2));
    const mode = u => { /* u from bottom (0) to top (1) */ if (end === 'pp') return Math.sin(Math.PI * u); if (end === 'ff') return (1 - Math.cos(2 * Math.PI * u)) / 2; if (end === 'fr') return 1 - Math.cos(Math.PI / 2 * u);
      const k = 4.4934; return (Math.sin(k * (1 - u)) - k * (1 - u) * Math.cos(k * (1 - u)) * 0 - (1 - u) * Math.sin(k)) / 1.3; };
    let mx = 0; for (let k = 0; k <= 50; k++) mx = Math.max(mx, Math.abs(mode(k / 50))); const md = u => mode(u) / (mx || 1);
    line([[cx, y0], [cx, y1]], 'rgba(255,255,255,.18)', 1, [4, 4]);
    g.lineCap = 'round'; for (let k = 0; k < 50; k++) { const u0 = k / 50, u1 = (k + 1) / 50; g.strokeStyle = mix('#2E8FE0', '#E0874A', Math.abs(md((u0 + u1) / 2))); g.lineWidth = 8; g.beginPath(); g.moveTo(cx + amp * md(u0), y1 - L * u0); g.lineTo(cx + amp * md(u1), y1 - L * u1); g.stroke(); } g.lineCap = 'butt';
    const fixed = (y, up) => { g.fillStyle = '#9FB3C8'; g.fillRect(cx - 26, up ? y - 10 : y, 52, 10); for (let k = 0; k < 6; k++) line([[cx - 24 + k * 9, up ? y - 10 : y + 10], [cx - 30 + k * 9, up ? y - 16 : y + 16]], '#9FB3C8', 1.2); };
    const pin = (y, up) => { g.fillStyle = '#9FB3C8'; g.beginPath(); g.moveTo(cx, y); g.lineTo(cx - 11, y + (up ? -16 : 16)); g.lineTo(cx + 11, y + (up ? -16 : 16)); g.fill(); };
    if (end === 'pp') { pin(y1, false); pin(y0 - 2, true); } else if (end === 'ff') { fixed(y1, false); fixed(y0 - 2, true); } else if (end === 'fp') { fixed(y1, false); pin(y0 - 2, true); } else fixed(y1, false);
    const tx = cx + amp * md(1); arrow(tx, 4, tx, y0 - (end === 'fr' ? 4 : 18), C.red, 3, 10); txt(`Pcr ${F(r.Pcr, 2)} kN`, tx + 10, 16, { c: C.red, w: 600 });
    const K = { pp: 1, ff: .5, fp: .7, fr: 2 }[end], bx = W * .62; line([[bx, y1], [bx, y1 - Math.min(L, L * K)]], C.gold, 2); line([[bx - 6, y1], [bx + 6, y1]], C.gold, 2); line([[bx - 6, y1 - Math.min(L, L * K)], [bx + 6, y1 - Math.min(L, L * K)]], C.gold, 2);
    txt(`effective length KL = ${K === 1 ? '' : K}L${K > 1 ? ' (twice the column)' : ''}`, bx + 12, (y1 + y1 - Math.min(L, L * K)) / 2, { c: C.gold, s: 12 });
    pill(`σcr ${F(r.scr, 1)} MPa  ·  slenderness ${F(r.sl, 0)}`, W - 12, H - 14, { a: 'right', c: C.mute });
  };
  SC['natural-frequency-calculator'] = (o, r, t, dt) => {
    sky('#25282D', '#1E2024'); const z = Math.max(0, r.z || 0), fv = clamp(r.fn ? 1.1 * Math.pow(r.fn / 10, .35) : 1, .35, 2.4), wn = 2 * Math.PI * fv, per = 4.2;
    const tau = RM ? .3 : (t % per), x = tt => { if (z < 1) { const wd = wn * Math.sqrt(1 - z * z); return Math.exp(-z * wn * tt) * Math.cos(wd * tt); } const s1 = -wn * (z - Math.sqrt(z * z - 1)), s2 = -wn * (z + Math.sqrt(z * z - 1)); return (s2 * Math.exp(s1 * tt) - s1 * Math.exp(s2 * tt)) / (s2 - s1 || 1); };
    const top = 18, eq = H * .56, amp = H * .2, mx = W * .17, mw = 64, mh = 40, my = eq + amp * x(tau);
    g.fillStyle = '#9FB3C8'; g.fillRect(mx - 60, top - 8, 120, 8); for (let k = 0; k < 12; k++) line([[mx - 56 + k * 10, top - 8], [mx - 62 + k * 10, top - 14]], '#9FB3C8', 1);
    /* spring */
    const sx = mx - 18, coils = 9, sTop = top, sBot = my - mh / 2; g.strokeStyle = '#DCE7F2'; g.lineWidth = 2; g.beginPath(); g.moveTo(sx, sTop); for (let k = 0; k <= coils * 2; k++) g.lineTo(sx + (k % 2 ? 9 : -9) * (k === 0 || k === coils * 2 ? 0 : 1), sTop + 8 + (sBot - sTop - 16) * k / (coils * 2)); g.lineTo(sx, sBot); g.stroke();
    /* damper */
    const dx = mx + 18; line([[dx, top], [dx, top + (sBot - top) * .45]], '#DCE7F2', 2); g.strokeStyle = '#DCE7F2'; g.strokeRect(dx - 8, top + (sBot - top) * .4, 16, (sBot - top) * .45); line([[dx - 6, sBot - (sBot - top) * .35], [dx + 6, sBot - (sBot - top) * .35]], '#DCE7F2', 3); line([[dx, sBot - (sBot - top) * .35], [dx, sBot]], '#DCE7F2', 2);
    g.fillStyle = C.blue; rr(mx - mw / 2, my - mh / 2, mw, mh, 6); g.fill(); txt('m', mx, my + 5, { a: 'center', c: '#fff', w: 600 });
    line([[mx - 50, eq], [mx + 50, eq]], 'rgba(255,255,255,.25)', 1, [3, 4]);
    /* response trace */
    const px0 = W * .34, px1 = W - 16; line([[px0, eq], [px1, eq]], 'rgba(255,255,255,.25)', 1); const pts = [], env = [], env2 = [];
    for (let k = 0; k <= 160; k++) { const tt = per * k / 160, X_ = px0 + (px1 - px0) * k / 160; if (tt <= tau || RM) pts.push([X_, eq + amp * x(tt)]); if (z < 1) { env.push([X_, eq + amp * Math.exp(-z * wn * tt)]); env2.push([X_, eq - amp * Math.exp(-z * wn * tt)]); } }
    if (z < 1) { line(env, 'rgba(255,197,110,.35)', 1, [4, 4]); line(env2, 'rgba(255,197,110,.35)', 1, [4, 4]); } line(pts, C.grn, 2.2);
    if (!RM) { const p = pts[pts.length - 1]; if (p) { g.fillStyle = C.grn; g.beginPath(); g.arc(p[0], p[1], 4, 0, 7); g.fill(); line([[mx + mw / 2, my], [p[0], p[1]]], 'rgba(125,227,195,.25)', 1, [2, 4]); } }
    pill(`fₙ ${F(r.fn, 2)} Hz  ·  ζ ${F(z, 3)}`, px0, 18, { c: '#fff', bd: C.grn }); pill(z < 1 ? 'underdamped' : z === 1 ? 'critically damped' : 'overdamped', W - 12, 18, { a: 'right', c: z < 1 ? C.grn : C.gold });
    txt('motion slowed for viewing', W - 14, H - 8, { a: 'right', c: C.mute, s: 10.5 });
  };
  SC['composite-wall-heat-transfer-calculator'] = (o, r, t, dt) => {
    sky('#1E2024', '#1E2024'); const Ls = [o.L1, o.L2, o.L3].map(v => Math.max(0, v || 0)), ks = [o.k1, o.k2, o.k3], tot = Ls.reduce((a, b) => a + b, 0) || 1, fl = 62, x0 = fl, x1 = W - fl, top = 30, bot = H - 30;
    const q = r.q || 0, Ti = o.Ti, To = o.To, Tmax = Math.max(Ti, To), Tmin = Math.min(Ti, To), TY = T => bot - (bot - top - 16) * (T - Tmin) / ((Tmax - Tmin) || 1);
    /* fluids */
    const hot = Ti >= To; g.fillStyle = hot ? 'rgba(255,107,87,.18)' : 'rgba(46,143,224,.18)'; g.fillRect(0, top, x0, bot - top); g.fillStyle = hot ? 'rgba(46,143,224,.18)' : 'rgba(255,107,87,.18)'; g.fillRect(x1, top, W - x1, bot - top);
    const cols = ['#B5654A', '#E7D7A8', '#7A8FA6']; let x = x0; const pts = [[0, TY(Ti)]]; let T = Ti - q / o.hi; pts.push([x0, TY(Ti)]); pts.push([x0, TY(T)]); const iface = [[x0, T]];
    Ls.forEach((l, i) => { if (l <= 0) return; const w = (x1 - x0) * l / tot; g.fillStyle = cols[i]; g.globalAlpha = .85; g.fillRect(x, top, w, bot - top); g.globalAlpha = 1; g.strokeStyle = 'rgba(22,24,26,.6)'; g.strokeRect(x, top, w, bot - top);
      if (i === 1) { g.fillStyle = 'rgba(22,24,26,.15)'; for (let k = 0; k < 30; k++) g.fillRect(x + (k * 37 % 100) / 100 * w, top + (k * 53 % 100) / 100 * (bot - top), 3, 3); }
      txt(`k ${ks[i]}`, x + w / 2, bot - 8, { a: 'center', c: '#222529', s: 11, w: 600 }); T -= q * l / 1000 / ks[i]; x += w; pts.push([x, TY(T)]); iface.push([x, T]); });
    pts.push([x1, TY(To)]); pts.push([W, TY(To)]); line(pts, '#fff', 2.5);
    iface.forEach(([xx, TT], i) => { g.fillStyle = '#fff'; g.beginPath(); g.arc(xx, TY(TT), 4, 0, 7); g.fill(); pill(`${F(TT, 0)}°`, xx + (i ? 6 : -6), TY(TT) - (i % 2 ? -18 : 12), { a: i ? 'left' : 'right', s: 11 }); });
    /* flux arrows */
    if (!S.f) S.f = [0, .33, .66]; S.f = S.f.map(u => (u + dt * .25 * (RM ? 0 : 1)) % 1); S.f.forEach(u => { const ax = 8 + (W - 40) * u, dir = hot ? 1 : -1; g.globalAlpha = Math.sin(u * Math.PI); arrow(ax, top - 12, ax + dir * 26, top - 12, C.or, 2, 7); g.globalAlpha = 1; });
    txt(`${F(Ti, 0)} °C`, x0 / 2, bot - 12, { a: 'center', c: '#fff', w: 600 }); txt(`${F(To, 0)} °C`, (x1 + W) / 2, bot - 12, { a: 'center', c: '#fff', w: 600 });
    pill(`q = ${F(q, 1)} W/m²`, W / 2, H - 10, { a: 'center', c: C.or, bd: C.or });
  };
  SC['otto-diesel-cycle-calculator'] = (o, r, t, dt) => {
    sky('#25282D', '#1E2024'); const rc = Math.max(1.0001, o.r || 10), ct = Math.max(1, o.rc || 2), gm = Math.max(1.01, o.g || 1.4);
    const v1 = 1, v2 = 1 / rc, p2 = Math.pow(rc, gm), alpha = 1 + gm * (ct - 1), p3o = p2 * alpha, v3d = ct * v2, p4o = p3o * Math.pow(v2 / v1, gm), p4d = p2 * Math.pow(v3d / v1, gm);
    const pmax = p3o * 1.08, x0 = 46, x1 = W * .64, y0 = H - 26, y1 = 16, X = v => x0 + (x1 - x0) * (v - 0) / 1.05, Y = p => y0 - (y0 - y1) * Math.pow(p / pmax, .5);
    line([[x0, y1], [x0, y0], [x1, y0]], 'rgba(255,255,255,.3)', 1); txt('p', x0 - 8, y1 + 8, { a: 'right', c: C.mute }); txt('v', x1, y0 + 16, { a: 'right', c: C.mute });
    const adi = (va, vb, pa) => Array.from({ length: 41 }, (_, k) => { const v = va + (vb - va) * k / 40; return [X(v), Y(pa * Math.pow(va / v, gm))]; });
    const otto = [...adi(v1, v2, 1), [X(v2), Y(p3o)], ...adi(v2, v1, p3o), [X(v1), Y(1)]], dies = [...adi(v1, v2, 1), [X(v3d), Y(p2)], ...adi(v3d, v1, p2), [X(v1), Y(1)]];
    g.fillStyle = 'rgba(46,143,224,.16)'; g.beginPath(); otto.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.fill(); line(otto, C.line, 2.2); line(dies, C.or, 2.2, [6, 4]);
    /* point moving around the Otto cycle + piston */
    const per = 4, u = RM ? .1 : (t % per) / per; let v, p; if (u < .3) { v = v1 + (v2 - v1) * u / .3; p = Math.pow(v1 / v, gm); } else if (u < .4) { v = v2; p = p2 + (p3o - p2) * (u - .3) / .1; } else if (u < .9) { v = v2 + (v1 - v2) * (u - .4) / .5; p = p3o * Math.pow(v2 / v, gm); } else { v = v1; p = p4o + (1 - p4o) * (u - .9) / .1; }
    g.fillStyle = '#fff'; g.beginPath(); g.arc(X(v), Y(p), 5, 0, 7); g.fill();
    const cx = W * .82, cw = 54, ctop = 24, cbot = H - 30, ph = (cbot - ctop - 20) * v / 1.05, py = ctop + ph;
    g.strokeStyle = '#C9D7E5'; g.lineWidth = 3; g.beginPath(); g.moveTo(cx - cw / 2, cbot); g.lineTo(cx - cw / 2, ctop); g.lineTo(cx + cw / 2, ctop); g.lineTo(cx + cw / 2, cbot); g.stroke();
    const heat = u >= .3 && u < .45; g.fillStyle = heat ? 'rgba(255,170,70,.55)' : mix('#2E8FE0', '#E0874A', clamp((p - 1) / (p3o - 1), 0, 1)); g.globalAlpha = .55; g.fillRect(cx - cw / 2 + 2, ctop + 2, cw - 4, ph - 2); g.globalAlpha = 1;
    g.fillStyle = '#9FB3C8'; g.fillRect(cx - cw / 2 + 2, py, cw - 4, 14); line([[cx, py + 14], [cx, cbot + 10]], '#9FB3C8', 4);
    if (heat) { const sp = g.createRadialGradient(cx, ctop + 6, 0, cx, ctop + 6, 16); sp.addColorStop(0, 'rgba(255,240,200,.95)'); sp.addColorStop(1, 'rgba(255,140,50,0)'); g.fillStyle = sp; g.beginPath(); g.arc(cx, ctop + 6, 16, 0, 7); g.fill(); }
    txt(['compression', 'compression', 'combustion', 'power stroke', 'exhaust'][Math.min(4, Math.floor(u / .3 + (u >= .3 && u < .4 ? 1 : u >= .4 ? 1 : 0)))], cx, H - 10, { a: 'center', c: C.mute, s: 11 });
    pill(`Otto ${F(r.eo, 1)}%`, x1 - 4, 22, { a: 'right', c: C.line, bd: C.line }); pill(`Diesel ${F(r.ed, 1)}%`, x1 - 4, 50, { a: 'right', c: C.or, bd: C.or });
  };

  /* ---------- compressible-flow scenes shared helpers ---------- */
  function polyAt(P, L, d) { let i = 1; while (i < P.length - 1 && L[i] < d) i++; const a = P[i - 1], b = P[i], u = clamp((d - L[i - 1]) / Math.max(1e-6, L[i] - L[i - 1]), 0, 1); return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]; }
  function cum(P) { const L = [0]; for (let i = 1; i < P.length; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); return L; }
  function flowDots(key, lines, speedAt, colAt, n) {
    if (!S[key]) { S[key] = []; for (let i = 0; i < n; i++) S[key].push([i % lines.length, Math.random()]); }
    const Ls = lines.map(cum);
    S[key].forEach(q => { const li = q[0] % lines.length, P = lines[li], L = Ls[li], tot = L[L.length - 1]; let d = q[1] * tot; const v = speedAt(li, d);
      d += v * S.dt; if (d > tot) d -= tot; q[1] = d / tot; const pt = polyAt(P, L, d); g.fillStyle = colAt(li, d); g.globalAlpha = .9; g.fillRect(pt[0] - 1.5, pt[1] - 1, 3 + v * .02, 2); });
    g.globalAlpha = 1;
  }
  SC['oblique-shock-calculator'] = (o, r, t, dt) => {
    S.dt = dt; const M = clamp(o.M, 1.01, 8), th = clamp(o.th, 0.1, 60) * Math.PI / 180, b = (r.b || 45) * Math.PI / 180, M2 = r.M2 || 1;
    const y0 = H * .82, xt = W * .3, V1 = 70, V2 = V1 * (M2 / M) * Math.sqrt(r.Tr || 1);
    g.fillStyle = 'rgba(201,215,229,.16)'; g.beginPath(); g.moveTo(0, y0); g.lineTo(xt, y0); g.lineTo(W, y0 - (W - xt) * Math.tan(th)); g.lineTo(W, H); g.lineTo(0, H); g.fill();
    line([[0, y0], [xt, y0], [W, y0 - (W - xt) * Math.tan(th)]], '#C9D7E5', 3);
    const lines = []; for (let k = 1; k <= 7; k++) { const h = k * (y0 - 18) / 7.5, xs = xt + h / Math.tan(b), ys = y0 - h; lines.push([[-10, ys], [xs, ys], [xs + 900 * Math.cos(th), ys - 900 * Math.sin(th)]]); }
    lines.forEach(P => line(P, 'rgba(165,212,255,.12)', 1));
    flowDots('ob', lines, (li, d) => d < lines[li][1][0] + 10 ? V1 : V2, (li, d) => d < lines[li][1][0] + 10 ? machCol(M) : machCol(M2), 170);
    const L = (y0 - 6) / Math.sin(b); g.shadowColor = 'rgba(255,197,110,.7)'; g.shadowBlur = 12; line([[xt, y0], [xt + L * Math.cos(b), y0 - L * Math.sin(b)]], C.gold, 2.6); g.shadowBlur = 0;
    g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 1; g.beginPath(); g.arc(xt, y0, 46, -b, 0); g.stroke(); g.beginPath(); g.arc(xt, y0, 70, -th, 0); g.stroke();
    txt('β', xt + 50 * Math.cos(b / 2) + 4, y0 - 50 * Math.sin(b / 2) + 4, { c: C.gold, s: 14, w: 600 }); txt('θ', xt + 76, y0 - 4, { c: '#fff', s: 13, w: 600 });
    pill(`M₁ = ${F(M, 2)}`, 12, 22, { c: '#fff' }); pill(`β = ${F(r.b, 2)}°`, W / 2, 22, { a: 'center', c: C.gold, bd: C.gold }); pill(`M₂ = ${F(M2, 3)}`, W - 12, 22, { a: 'right', c: '#fff' });
    pill(`p₂/p₁ ${F(r.pr, 3)}   p₀₂/p₀₁ ${F(r.p0, 3)}`, W - 12, H - 12, { a: 'right', c: C.mute });
  };
  SC['normal-shock-calculator'] = (o, r, t, dt) => {
    S.dt = dt; const M = clamp(o.M, 1, 8), M2 = r.M2 || 1, xs = W * .5, yt = H * .2, yb = H * .8, V1 = 90, V2 = V1 / (r.rr || 1);
    line([[0, yt], [W, yt]], '#C9D7E5', 3); line([[0, yb], [W, yb]], '#C9D7E5', 3);
    const lines = []; for (let k = 0; k < 9; k++) { const y = yt + (yb - yt) * (k + .5) / 9; lines.push([[-10, y], [xs, y], [W + 10, y]]); }
    flowDots('ns', lines, (li, d) => d < xs + 10 ? V1 : V2, (li, d) => d < xs + 10 ? machCol(M) : machCol(M2), Math.round(110 * Math.min(3, (1 + (r.rr || 1)) / 2)));
    const j = RM ? 0 : Math.sin(t * 9) * 1.2; g.shadowColor = 'rgba(255,197,110,.75)'; g.shadowBlur = 14; line([[xs + j, yt + 2], [xs + j, yb - 2]], C.gold, 3); g.shadowBlur = 0;
    pill(`M₁ = ${F(M, 2)}`, xs - 14, yt - 16, { a: 'right', c: '#fff' }); pill(`M₂ = ${F(M2, 3)}`, xs + 14, yt - 16, { c: '#fff' });
    pill(`p₂/p₁ ${F(r.pr, 3)}`, xs - 14, yb + 18, { a: 'right', c: C.mute }); pill(`p₀₂/p₀₁ ${F(r.p0, 3)}`, xs + 14, yb + 18, { c: C.gold, bd: C.gold });
  };
  SC['prandtl-meyer-calculator'] = (o, r, t, dt) => {
    S.dt = dt; const M = clamp(o.M, 1.0001, 8), th = clamp(o.th, 0, 60) * Math.PI / 180, M2 = r.M2 || M, mu1 = (r.mu1 || 30) * Math.PI / 180, mu2 = (r.mu2 || 25) * Math.PI / 180;
    const y0 = H * .58, xc = W * .34, V1 = 60, V2 = V1 * (M2 / M) * Math.sqrt(r.Tr || 1);
    const AR = m => { const gm = clamp(o.g, 1.01, 2); return (1 / m) * Math.pow((2 / (gm + 1)) * (1 + (gm - 1) / 2 * m * m), (gm + 1) / (2 * (gm - 1))); }, grow = AR(M2) / AR(M);
    const wall = [[0, y0], [xc, y0], [xc + 600 * Math.cos(th), y0 + 600 * Math.sin(th)]];
    g.fillStyle = 'rgba(201,215,229,.16)'; g.beginPath(); wall.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.lineTo(W, H); g.lineTo(0, H); g.fill(); line(wall, '#C9D7E5', 3);
    const a1 = mu1, a2 = mu2 - th, NF = 9;
    for (let k = 0; k <= NF; k++) { const a = a1 + (a2 - a1) * k / NF; g.globalAlpha = k === 0 || k === NF ? .8 : .35; line([[xc, y0], [xc + 400 * Math.cos(a), y0 - 400 * Math.sin(a)]], C.grn, k === 0 || k === NF ? 1.8 : 1); }
    g.globalAlpha = 1;
    const lines = []; for (let k = 1; k <= 6; k++) { const h = k * (y0 - 14) / 6.4, rin = h / Math.sin(mu1), rout = h * grow / Math.sin(mu2), P = [[-10, y0 - h]];
      for (let q = 0; q <= 12; q++) { const u = q / 12, a = a1 + (a2 - a1) * u, rr_ = rin + (rout - rin) * u; P.push([xc + rr_ * Math.cos(a), y0 - rr_ * Math.sin(a)]); }
      const e = P[P.length - 1]; P.push([e[0] + 700 * Math.cos(th), e[1] + 700 * Math.sin(th)]); lines.push(P); }
    lines.forEach(P => line(P, 'rgba(165,212,255,.12)', 1));
    const Ls = lines.map(cum), split = lines.map((P, i) => [Ls[i][1], Ls[i][Ls[i].length - 2]]);
    flowDots('pm', lines, (li, d) => { const s = split[li]; return d < s[0] ? V1 : d > s[1] ? V2 : V1 + (V2 - V1) * (d - s[0]) / (s[1] - s[0]); }, (li, d) => { const s = split[li]; const m = d < s[0] ? M : d > s[1] ? M2 : M + (M2 - M) * (d - s[0]) / (s[1] - s[0]); return machCol(m); }, 150);
    pill(`M₁ = ${F(M, 2)}`, 12, 22, { c: '#fff' }); pill(`θ = ${F(o.th, 1)}°`, xc, H - 14, { a: 'center', c: '#fff' }); pill(`M₂ = ${F(M2, 3)}`, W - 12, 22, { a: 'right', c: C.grn, bd: C.grn });
    pill(`p₂/p₁ ${F(r.pr, 3)}`, W - 12, H - 14, { a: 'right', c: C.mute });
  };

  SC['fanno-flow-calculator'] = (o, r, t, dt) => {
    S.dt = dt; const gm = clamp(o.g, 1.01, 2), M1 = clamp(o.M, 0.02, 8), sup = M1 > 1, a = Math.max(0, r.fLs || 0);
    const fl = m => (1 - m * m) / (gm * m * m) + (gm + 1) / (2 * gm) * Math.log((gm + 1) * m * m / (2 + (gm - 1) * m * m)), TT = m => (gm + 1) / (2 + (gm - 1) * m * m);
    /* local Mach number at fraction s of the choking length L* */
    const Mat = s => { const tg = a * (1 - s); if (tg <= 1e-9) return 1; let lo = sup ? 1 : M1, hi = sup ? M1 : 1; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if ((fl(m) > tg) === !sup) lo = m; else hi = m; } return (lo + hi) / 2; };
    const fr = r.Ls > 0 ? clamp(o.L / r.Ls, 0, 1) : 1, x0 = 22, x1 = W - 22, xe = x0 + (x1 - x0) * fr, cy = H * .5, hh = H * .17;
    const N = 48, Ms = []; for (let k = 0; k <= N; k++) Ms.push(Mat(k / N));
    const Mx = x => { const u = clamp((x - x0) / (x1 - x0), 0, 1) * N, k = Math.min(N - 1, Math.floor(u)); return Ms[k] + (Ms[k + 1] - Ms[k]) * (u - k); };
    /* gas inside the real duct, coloured by local Mach number */
    if (xe > x0 + 2) { const grd = g.createLinearGradient(x0, 0, xe, 0); for (let k = 0; k <= 10; k++) grd.addColorStop(k / 10, machCol(Mx(x0 + (xe - x0) * k / 10)));
      g.globalAlpha = .26; g.fillStyle = grd; g.fillRect(x0, cy - hh, xe - x0, 2 * hh); g.globalAlpha = 1; }
    /* the rest of the way to choking, drawn as a ghost duct */
    if (x1 - xe > 4) { line([[xe, cy - hh], [x1, cy - hh]], 'rgba(201,215,229,.35)', 1.5, [6, 6]); line([[xe, cy + hh], [x1, cy + hh]], 'rgba(201,215,229,.35)', 1.5, [6, 6]); }
    line([[x1, cy - hh - 12], [x1, cy + hh + 12]], C.gold, 1.5, [4, 4]); txt('M = 1', x1, cy - hh - 18, { a: 'right', c: C.gold, s: 11.5, w: 600 });
    /* flow */
    const lines = []; for (let k = 0; k < 7; k++) { const y = cy - hh + 2 * hh * (k + .5) / 7; lines.push([[x0, y], [Math.max(x0 + 8, xe), y]]); }
    flowDots('fa', lines, (li, d) => { const m = Mx(x0 + d); return 26 + 70 * m * Math.sqrt(TT(m)); }, (li, d) => machCol(Mx(x0 + d)), 130);
    /* rough walls of the real duct */
    g.strokeStyle = '#C9D7E5'; g.lineWidth = 3; [-1, 1].forEach(sg => { g.beginPath(); g.moveTo(x0, cy + sg * hh); g.lineTo(xe, cy + sg * hh); g.stroke(); });
    g.strokeStyle = 'rgba(201,215,229,.45)'; g.lineWidth = 1; g.beginPath(); for (let x = x0 + 4; x < xe; x += 7) { g.moveTo(x, cy - hh - 2); g.lineTo(x - 5, cy - hh - 7); g.moveTo(x, cy + hh + 2); g.lineTo(x - 5, cy + hh + 7); } g.stroke();
    line([[xe, cy - hh - 6], [xe, cy + hh + 6]], C.or, 2);
    pill(`M₁ = ${F(M1, 2)}`, 12, 22, { c: '#fff' }); pill(`L/L* = ${F(fr, 3)}`, W / 2, 22, { a: 'center', c: C.mute }); pill(`M₂ = ${F(r.M2, 3)}`, W - 12, 22, { a: 'right', c: C.gold, bd: C.gold });
    txt(`L* = ${F(r.Ls, 2)} m`, x1, cy + hh + 22, { a: 'right', c: C.mute, s: 11.5 });
    pill(`p₂/p₁ ${F(r.pr, 3)}   p₀₂/p₀₁ ${F(r.p0r, 3)}`, 12, H - 12, { c: C.mute });
  };

  SC['rayleigh-flow-calculator'] = (o, r, t, dt) => {
    S.dt = dt; const gm = clamp(o.g, 1.01, 2), M1 = clamp(o.M, 0.02, 8), sup = M1 > 1, T01 = Math.max(1, o.T01), cp = Math.max(1, o.cp), q = o.q || 0;
    const R0 = m => 2 * (gm + 1) * m * m * (1 + (gm - 1) / 2 * m * m) / Math.pow(1 + gm * m * m, 2), Vs = m => (1 + gm) * m * m / (1 + gm * m * m);
    const Ts = T01 / R0(M1), lim = (gm * gm - 1) / (gm * gm);
    /* local Mach number after a fraction s of the heat has been added */
    const Mat = s => { const tg = (T01 + s * q * 1000 / cp) / Ts; if (tg >= 1) return 1; if (sup && tg <= lim) return 8; let lo = sup ? 1 : 1e-6, hi = sup ? 8 : 1; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if ((R0(m) < tg) !== sup) lo = m; else hi = m; } return (lo + hi) / 2; };
    const x0 = 22, x1 = W - 22, cy = H * .47, hh = H * .16, N = 40, Ms = []; for (let k = 0; k <= N; k++) Ms.push(Mat(k / N));
    const Mx = x => { const u = clamp((x - x0) / (x1 - x0), 0, 1) * N, k = Math.min(N - 1, Math.floor(u)); return Ms[k] + (Ms[k + 1] - Ms[k]) * (u - k); };
    /* gas coloured by local Mach number */
    const grd = g.createLinearGradient(x0, 0, x1, 0); for (let k = 0; k <= 10; k++) grd.addColorStop(k / 10, machCol(Mx(x0 + (x1 - x0) * k / 10)));
    g.globalAlpha = .26; g.fillStyle = grd; g.fillRect(x0, cy - hh, x1 - x0, 2 * hh); g.globalAlpha = 1;
    /* heat crossing the walls: warm arrows in when heating, cool arrows out when cooling */
    const frac = r.qs > 0 ? clamp(Math.abs(q) / r.qs, 0, 1) : (q ? 1 : 0), hot = q >= 0, col = hot ? C.or : '#7DB8F0';
    if (Math.abs(q) > 1e-6) {
      const hg = g.createLinearGradient(0, cy + hh, 0, cy + hh + 26); hg.addColorStop(0, hot ? 'rgba(224,135,74,.35)' : 'rgba(125,184,240,.30)'); hg.addColorStop(1, 'rgba(0,0,0,0)');
      g.globalAlpha = .4 + .6 * frac; g.fillStyle = hg; g.fillRect(x0, cy + hh, x1 - x0, 26); g.globalAlpha = 1;
      const ph = RM ? .5 : (t * .8) % 1, n = Math.max(5, Math.round((x1 - x0) / 46));
      for (let k = 0; k < n; k++) { const x = x0 + (x1 - x0) * (k + .5) / n; [1, -1].forEach(sg => { const u = (ph + k * .37) % 1, d = hot ? 24 - 18 * u : 6 + 18 * u, y = cy + sg * (hh + d), a = Math.sin(Math.PI * u) * (.35 + .55 * frac);
        g.globalAlpha = a; g.strokeStyle = col; g.lineWidth = 1.8; g.beginPath(); const dir = hot ? -sg : sg; g.moveTo(x - 5, y - dir * 4); g.lineTo(x, y); g.lineTo(x + 5, y - dir * 4); g.stroke(); }); }
      g.globalAlpha = 1;
    }
    /* flow */
    const lines = []; for (let k = 0; k < 7; k++) { const y = cy - hh + 2 * hh * (k + .5) / 7; lines.push([[x0, y], [x1, y]]); }
    flowDots('ra', lines, (li, d) => 28 + 58 * Vs(Mx(x0 + d)), (li, d) => machCol(Mx(x0 + d)), 130);
    line([[x0, cy - hh], [x1, cy - hh]], '#C9D7E5', 3); line([[x0, cy + hh], [x1, cy + hh]], '#C9D7E5', 3);
    pill(`M₁ = ${F(M1, 2)}`, 12, 22, { c: '#fff' }); pill(`T₀₂ = ${F(r.T02, 0)} K`, W / 2, 22, { a: 'center', c: hot ? C.or : '#7DB8F0', bd: hot ? C.or : '#7DB8F0' }); pill(`M₂ = ${F(r.M2, 3)}`, W - 12, 22, { a: 'right', c: C.gold, bd: C.gold });
    txt(r.qs > 0 ? `q/q* = ${F(q / r.qs, 2)}` : '', x1, cy + hh + 40, { a: 'right', c: C.mute, s: 11.5 });
    pill(`p₂/p₁ ${F(r.pr, 3)}   p₀₂/p₀₁ ${F(r.p0r, 3)}`, 12, H - 12, { c: C.mute });
  };

  SC['conical-shock-calculator'] = (o, r, t, dt) => {
    S.dt = dt; const gm = clamp(o.g, 1.01, 2), M = clamp(o.M, 1.01, 12), tc = clamp(o.th, 0.05, 70) * Math.PI / 180, b = (r.b || 45) * Math.PI / 180, k1 = (gm - 1) / 2;
    const x0 = W * .16, cy = H * .5, key = [M.toFixed(5), gm.toFixed(4), b.toFixed(7), tc.toFixed(6), W, H].join('|');
    if (S.csKey !== key) { S.csKey = key;
      /* Taylor-Maccoll solution on the rays between the shock (θ = β) and the cone (θ = θc): flow direction, Mach number and speed */
      const Mn = M * Math.sin(b), dl = Math.atan(2 / Math.tan(b) * (Mn * Mn - 1) / (M * M * (gm + Math.cos(2 * b)) + 2)), M2 = Math.sqrt((1 + k1 * Mn * Mn) / (gm * Mn * Mn - k1)) / Math.sin(b - dl), Vp = 1 / Math.sqrt(1 / (k1 * M2 * M2) + 1);
      const Fn = (th, V, U) => { const k = k1 * (1 - V * V - U * U); return (U * U * V - k * (2 * V + U / Math.tan(th))) / (k - U * U); };
      const N = 300, h = -(b - tc) / N / 6, q1 = 1 / Math.sqrt(1 / (k1 * M * M) + 1), tab = []; let th = b, V = Vp * Math.cos(b - dl), U = -Vp * Math.sin(b - dl), ok = true;
      for (let i = 0; i <= N; i++) { const q2 = V * V + U * U, ps = th + Math.atan2(U, V), mm = Math.sqrt(q2 / (k1 * (1 - q2)));
        if (!isFinite(ps) || !isFinite(mm)) ok = false; tab.push([clamp(ps, 0, th), mm, Math.sqrt(q2) / q1]); if (i === N) break;
        for (let s = 0; s < 6; s++) { const a1 = U, b1 = Fn(th, V, U), a2 = U + h / 2 * b1, b2 = Fn(th + h / 2, V + h / 2 * a1, U + h / 2 * b1), a3 = U + h / 2 * b2, b3 = Fn(th + h / 2, V + h / 2 * a2, U + h / 2 * b2), a4 = U + h * b3, b4 = Fn(th + h, V + h * a3, U + h * b3);
          V += h / 6 * (a1 + 2 * a2 + 2 * a3 + a4); U += h / 6 * (b1 + 2 * b2 + 2 * b3 + b4); th += h; } }
      /* if the integration ever misbehaves, fall back to a smooth blend between the shock and the wall (drawing only) */
      if (!ok) for (let i = 0; i <= N; i++) { const u = i / N; tab[i] = [dl + (tc - dl) * u, (r.M2 || M) + ((r.Mc || M) - (r.M2 || M)) * u, 1]; }
      const look = ph => { const u = clamp((b - ph) / Math.max(1e-9, b - tc), 0, 1) * N, i = Math.min(N - 1, Math.floor(u)), w = u - i, A = tab[i], B = tab[i + 1]; return [A[0] + (B[0] - A[0]) * w, A[1] + (B[1] - A[1]) * w, A[2] + (B[2] - A[2]) * w]; };
      /* conical flow is self-similar: trace one streamline from a unit distance along the shock, then scale it for each line */
      const n = 6, ys = []; for (let k = 1; k <= n; k++) ys.push(k * (cy - 12) / (n + .5));
      const sMin = ys[0] / Math.sin(b), Xn = (W + 20 - x0) / sMin, base = []; let px = Math.cos(b), py = Math.sin(b);
      for (let i = 0; i < 4000 && px < Xn; i++) { const ph = Math.max(tc, Math.atan2(py, px)), L = look(ph); base.push([px, py, L[1], L[2]]); const ds = .02 * Math.hypot(px, py); px += ds * Math.cos(L[0]); py += ds * Math.sin(L[0]); }
      const lines = [], meta = [];
      [-1, 1].forEach(sg => ys.forEach(yi => { const s = yi / Math.sin(b), P = [[-10, cy - sg * yi]], m = [[M, 1]];
        base.forEach(q => { P.push([x0 + s * q[0], cy - sg * s * q[1]]); m.push([q[2], q[3]]); }); lines.push(P); meta.push({ L: cum(P), m }); }));
      S.csLines = lines; S.csMeta = meta;
    }
    const lines = S.csLines, meta = S.csMeta, V1 = 70;
    const at = (li, d) => { const A = meta[li], L = A.L; let lo = 0, hi = L.length - 1; while (hi - lo > 1) { const md = (lo + hi) >> 1; if (L[md] < d) lo = md; else hi = md; } return A.m[lo]; };
    /* cone body and axis */
    const Lx = W - x0 + 20, yR = Lx * Math.tan(tc);
    g.fillStyle = 'rgba(201,215,229,.16)'; g.beginPath(); g.moveTo(x0, cy); g.lineTo(x0 + Lx, cy - yR); g.lineTo(x0 + Lx, cy + yR); g.closePath(); g.fill();
    line([[0, cy], [x0 - 6, cy]], 'rgba(165,212,255,.22)', 1, [4, 6]);
    lines.forEach(P => line(P, 'rgba(165,212,255,.11)', 1));
    flowDots('cs', lines, (li, d) => V1 * at(li, d)[1], (li, d) => machCol(at(li, d)[0]), 220);
    line([[x0 + Lx, cy - yR], [x0, cy], [x0 + Lx, cy + yR]], '#C9D7E5', 3);
    /* the conical shock, top and bottom */
    const Ls = Math.min((cy - 4) / Math.sin(b), (W - x0) / Math.cos(b)); g.shadowColor = 'rgba(255,197,110,.7)'; g.shadowBlur = 12;
    line([[x0 + Ls * Math.cos(b), cy - Ls * Math.sin(b)], [x0, cy], [x0 + Ls * Math.cos(b), cy + Ls * Math.sin(b)]], C.gold, 2.6); g.shadowBlur = 0;
    g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 1; g.beginPath(); g.arc(x0, cy, 44, -b, 0); g.stroke(); g.beginPath(); g.arc(x0, cy, 68, -tc, 0); g.stroke();
    txt('β', x0 + 48 * Math.cos(b / 2) + 4, cy - 48 * Math.sin(b / 2) + 4, { c: C.gold, s: 14, w: 600 }); txt('θc', x0 + 74, cy - 5, { c: '#fff', s: 13, w: 600 });
    const nar = W < 520; pill(`M₁ = ${F(M, 2)}`, 12, 22, { c: '#fff' }); pill(`β = ${F(r.b, 2)}°`, nar ? 12 : W / 2, nar ? 50 : 22, { a: nar ? 'left' : 'center', c: C.gold, bd: C.gold }); pill(`Surface M = ${F(r.Mc, 3)}`, W - 12, 22, { a: 'right', c: '#fff' });
    pill(`Surface p/p₁ ${F(r.pcr, 3)}   Cp ${F(r.Cp, 3)}`, W - 12, H - 12, { a: 'right', c: C.mute });
  };

  SC['nozzle-area-ratio-calculator'] = (o, r, t, dt) => {
    S.dt = dt; const gm = clamp(o.g, 1.01, 2), k = (gm - 1) / 2, eps = clamp(o.eps, 1, 80), nar = W < 520, cy = H * (nar ? .57 : .5);
    const A = m => Math.pow((1 + k * m * m) * 2 / (gm + 1), (gm + 1) / (4 * k)) / m;
    const Mof = (ar, sup) => { if (ar <= 1.000001) return 1; let a = sup ? 1 : 1e-6, b = sup ? 2 : 1; if (sup) while (A(b) < ar) b *= 2; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if ((A(m) > ar) === sup) b = m; else a = m; } return (a + b) / 2; };
    /* nozzle contour: chamber, converging cone, throat, diverging cone; sized to fit the panel */
    const rt = H * (nar ? .29 : .34) / Math.max(Math.sqrt(eps), 2.2), rc = 2.2 * rt, re = rt * Math.sqrt(eps);
    const xc0 = 10, xc1 = W * .14, xt = W * .27, xe = Math.min(W * .66, xt + Math.max(40, (re - rt) / Math.tan(15 * Math.PI / 180))), vac = !(o.pa > 1e-3), pr = r.pe && !vac ? r.pe / o.pa : 50;
    const spread = !vac ? clamp(.25 * Math.log(pr), -.16, .55) : .55;
    const R = x => x <= xc1 ? rc : x <= xt ? rc + (rt - rc) * (x - xc1) / (xt - xc1) : x <= xe ? rt + (re - rt) * (x - xt) / (xe - xt) : Math.max(re * .45, re + 120 * Math.tanh((x - xe) / 120) * Math.tan(spread));
    const Mx = x => x <= xt ? Mof((R(x) / rt) ** 2, false) : x <= xe ? Mof((R(x) / rt) ** 2, true) : r.Msup || 1;
    const key = [eps.toFixed(4), gm.toFixed(4), spread.toFixed(4), W, H].join('|');
    if (S.nzKey !== key) { S.nzKey = key; const N = 90, xs = []; for (let i = 0; i <= N; i++) xs.push(xc0 + (W + 10 - xc0) * i / N);
      S.nzM = xs.map(Mx); S.nzX = xs; const lines = [];
      for (let j = -3; j <= 3; j++) { const f = j / 3.6; lines.push(xs.map(x => [x, cy + f * R(x)])); } S.nzLines = lines; }
    const Ml = x => { const i = clamp(Math.round((x - xc0) / (W + 10 - xc0) * 90), 0, 90); return S.nzM[i]; };
    const vel = m => 18 + 62 * m * Math.sqrt((1 + k) / (1 + k * m * m));
    /* exhaust plume glow */
    const pg = g.createLinearGradient(xe, 0, W, 0); pg.addColorStop(0, 'rgba(255,197,110,.30)'); pg.addColorStop(1, 'rgba(224,135,74,0)');
    g.fillStyle = pg; g.beginPath(); for (let x = xe; x <= W + 10; x += 6) g.lineTo(x, cy - R(x)); for (let x = W + 10; x >= xe; x -= 6) g.lineTo(x, cy + R(x)); g.closePath(); g.fill();
    /* gas inside the nozzle, coloured by Mach number */
    const grd = g.createLinearGradient(xc0, 0, xe, 0); for (let i = 0; i <= 10; i++) grd.addColorStop(i / 10, machCol(Ml(xc0 + (xe - xc0) * i / 10)));
    g.globalAlpha = .22; g.fillStyle = grd; g.beginPath(); for (let x = xc0; x <= xe; x += 4) g.lineTo(x, cy - R(x)); g.lineTo(xe, cy - re); g.lineTo(xe, cy + re); for (let x = xe; x >= xc0; x -= 4) g.lineTo(x, cy + R(x)); g.closePath(); g.fill(); g.globalAlpha = 1;
    flowDots('nz', S.nzLines, (li, d) => vel(Ml(xc0 + d)), (li, d) => machCol(Ml(xc0 + d)), 170);
    /* walls */
    [-1, 1].forEach(sg => { g.fillStyle = 'rgba(201,215,229,.16)'; g.beginPath(); g.moveTo(xc0, cy + sg * (rc + 10)); for (let x = xc0; x <= xe; x += 4) g.lineTo(x, cy + sg * R(x)); g.lineTo(xe, cy + sg * re); g.lineTo(xe, cy + sg * (re + 8)); g.lineTo(xc0, cy + sg * (rc + 10)); g.closePath(); g.fill();
      g.strokeStyle = '#C9D7E5'; g.lineWidth = 3; g.beginPath(); for (let x = xc0; x <= xe; x += 4) g.lineTo(x, cy + sg * R(x)); g.lineTo(xe, cy + sg * re); g.stroke(); });
    line([[xt, cy - rt - 8], [xt, cy + rt + 8]], 'rgba(255,197,110,.55)', 1, [3, 4]); txt('M = 1', xt, cy + rt + 22, { a: 'center', c: C.gold, s: 11.5, w: 600 });
    const st = !vac ? (r.pe > 1.02 * o.pa ? 'under-expanded' : r.pe < .98 * o.pa ? 'over-expanded' : 'ideal expansion') : 'vacuum';
    pill(`Ae/At = ${F(o.eps, 1)}`, 12, 22, { c: '#fff' }); pill(`Exit M = ${F(r.Msup, 3)}`, nar ? 12 : W / 2, nar ? 50 : 22, { a: nar ? 'left' : 'center', c: C.gold, bd: C.gold }); pill(`CF = ${F(r.CF, 3)}`, W - 12, 22, { a: 'right', c: '#fff' });
    pill(`pe ${F(r.pe, 3)} bar · ${st}`, W - 12, H - 12, { a: 'right', c: C.mute });
  };

  SC['breguet-range-calculator'] = (o, r, t, dt) => {
    sky('#25282D', '#1E2024');
    const nar = W < 520, R = Math.max(1, r.R || 1), RF = Math.max(1, r.RF || 1), m0 = Math.max(1, o.m0 || 1), m1 = m0 - clamp(o.wf || 0, 0, m0 * .99);
    /* distance scale with great-circle distances between airports (haversine, mean Earth radius) for a sense of scale */
    const nice = [1000, 2000, 3000, 5000, 8000, 10000, 15000, 20000, 30000, 50000], Dm = nice.find(v => v >= R * 1.12) || R * 1.2;
    const x0 = 26, x1 = W - 26, ay = H * (nar ? .62 : .6), X = d => x0 + (x1 - x0) * clamp(d / Dm, 0, 1.05);
    line([[x0, ay], [x1, ay]], 'rgba(165,212,255,.3)', 1);
    const step = [250, 500, 1000, 2000, 2500, 5000, 10000, 20000].find(v => Dm / v <= (nar ? 4 : 5)) || Dm / 4; for (let d = 0; d <= Dm + 1; d += step) { line([[X(d), ay - 4], [X(d), ay + 4]], 'rgba(165,212,255,.45)', 1); if (!nar || d > 0) txt(F(d, 0), X(d), ay + 17, { a: 'center', c: C.mute, s: 10.5 }); }
    txt('km', x1, ay - 8, { a: 'right', c: C.mute, s: 10.5 });
    const REF = [[755, 'Ahmedabad–Delhi'], [1926, 'Mumbai–Dubai'], [3921, 'Mumbai–Singapore'], [6731, 'Delhi–London'], [12382, 'Delhi–San Francisco']];
    let lastR = -1e9; g.font = '400 10.5px Archivo, system-ui, sans-serif'; REF.forEach(([d, n]) => { if (d > Dm) return; const x = X(d), ok = d <= R, w = g.measureText(n).width;
      const a = x - w / 2 < 6 ? 'left' : x + w / 2 > W - 6 ? 'right' : 'center', l = a === 'left' ? x : a === 'right' ? x - w : x - w / 2; if (l < lastR + 16) return; lastR = l + w;
      g.fillStyle = ok ? C.grn : 'rgba(165,212,255,.45)'; g.beginPath(); g.arc(x, ay, 3.2, 0, 7); g.fill();
      txt(n, a === 'left' ? Math.max(4, x - 4) : x, ay + 33, { a, c: ok ? C.grn : C.mute, s: 10.5 }); g.font = '400 10.5px Archivo, system-ui, sans-serif'; });
    /* the flight: plane climbs an arc from the start of cruise to the end of the range, then the loop restarts */
    const per = 7, u = RM ? 1 : clamp(((t % per) / (per - 1.2)), 0, 1), d = R * u, xp = X(d), hA = H * (nar ? .3 : .34);
    const Y = dd => ay - 10 - Math.sin(Math.PI * clamp(dd / R, 0, 1)) * hA * clamp(R / Dm * 1.4, .45, 1);
    const tr = []; for (let k = 0; k <= 40; k++) { const dd = d * k / 40; tr.push([X(dd), Y(dd)]); } line(tr, 'rgba(255,197,110,.75)', 2);
    const tg = []; for (let k = 0; k <= 30; k++) { const dd = d + (R - d) * k / 30; tg.push([X(dd), Y(dd)]); } if (u < 1) line(tg, 'rgba(165,212,255,.25)', 1.2, [4, 5]);
    g.fillStyle = C.or; g.beginPath(); g.arc(X(R), ay, 5, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.stroke();
    const ang = Math.atan2(Y(Math.min(R, d + R * .01)) - Y(d), X(Math.min(R, d + R * .01)) - xp + 1e-6); plane(xp, Y(d), nar ? 1.05 : 1.25, d >= R * .999 ? 0 : ang);
    /* fuel gauge: Breguet mass after distance d is m0·exp(−d/RF) */
    const m = m0 * Math.exp(-d / RF), fl = clamp((m - m1) / Math.max(1, m0 - m1), 0, 1), gw = Math.min(150, W * .3), gx = 14, gy = 14;
    txt('Fuel', gx, gy + 11, { c: C.mute, s: 11 }); g.fillStyle = 'rgba(165,212,255,.14)'; rr(gx + 30, gy + 2, gw, 12, 6); g.fill();
    g.fillStyle = fl > .15 ? C.gold : C.red; rr(gx + 30, gy + 2, Math.max(6, gw * fl), 12, 6); g.fill();
    if (!nar) txt(`${F(m - m1, 0)} kg left`, gx + 38 + gw, gy + 12, { c: C.mute, s: 11 });
    pill(`Range ${F(r.R, 0)} km`, W - 12, 22, { a: 'right', c: '#fff', bd: C.or });
    pill(`ln(W₀/W₁) ${F(Math.log(m0 / m1), 3)}  ·  ${F(r.E, 1)} h  ·  ${F(r.burn, 2)} kg/km`, W / 2, H - 12, { a: 'center', c: C.mute, s: nar ? 11 : 12.5 });
  };

  SC['lift-coefficient-calculator'] = (o, r, t, dt) => {
    sky('#25282D', '#1E2024');
    const nar = W < 520, CL = r.CL || 0, clm = Math.max(.05, o.clm || 1.6), n = Math.max(.1, o.n || 1);
    /* flow and wing section: the tilt grows with C_L (illustrative, not a computed angle of attack) */
    const gx = nar ? W - 64 : W - 92, xc = nar ? W * .4 : W * .38, yc = H * (nar ? .36 : .38), c = Math.min(gx - 120, nar ? W * .42 : 250), al = clamp(CL / clm, 0, 1.25) * (nar ? .19 : .24);
    const sp = 30 + 140 * clamp((o.V || 0) / 600, 0, 1), dw = clamp(CL, 0, 3) * (nar ? 5 : 7);
    g.save(); g.beginPath(); g.rect(0, 0, gx - 18, H - 58); g.clip();
    [-3, -2, -1, 1, 2, 3].forEach(k => { const y0 = yc + k * (nar ? 17 : 21) + (k > 0 ? 6 : -4), pts = [];
      for (let x = 0; x <= gx - 18; x += 6) { const u = (x - xc) / c, bump = (k < 0 ? -1 : .5) * dw * Math.exp(-u * u * 3) / Math.abs(k) * 1.6, down = dw * 1.2 / (1 + Math.exp(-(u - .45) / .18)); pts.push([x, y0 + bump + down - dw * .5]); }
      g.lineDashOffset = RM ? 0 : -t * sp; line(pts, k < 0 ? 'rgba(165,212,255,.42)' : 'rgba(165,212,255,.26)', 1.4, [14, 10]); });
    g.lineDashOffset = 0; g.restore();
    g.save(); g.translate(xc, yc); g.rotate(al); g.fillStyle = '#D9DEE6'; g.beginPath();
    const N = 40, up = [], lo = []; for (let i = 0; i <= N; i++) { const x = (1 - Math.cos(Math.PI * i / N)) / 2, yt = .6 * (.2969 * Math.sqrt(x) - .126 * x - .3516 * x * x + .2843 * x ** 3 - .1015 * x ** 4), ycm = x < .4 ? .02 / .16 * (.8 * x - x * x) : .02 / .36 * (.2 + .8 * x - x * x); up.push([(x - .3) * c, -(ycm + yt) * c]); lo.push([(x - .3) * c, -(ycm - yt) * c]); }
    up.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); lo.reverse().forEach(q => g.lineTo(q[0], q[1])); g.closePath(); g.fill(); g.restore();
    /* lift = n W, weight W */
    const LW = nar ? 26 : 32, la = Math.min(H * .3, LW * n), stl = CL > clm;
    arrow(xc, yc - 8, xc, yc - 8 - la, stl ? C.red : C.grn, 2.6); txt(`L = ${F(n, 2)} W`, xc + 10, yc - 10 - la * .6, { c: stl ? C.red : C.grn, w: 600, s: 12 });
    arrow(xc, yc + 10, xc, yc + 10 + LW * .9, '#E5685A', 2.2); txt('W', xc + 8, yc + 10 + LW * .9, { c: '#E5685A', w: 600, s: 12 });
    /* C_L gauge */
    const top = 22, bot = H - 72, cmax = Math.max(clm * 1.2, CL * 1.05), Yg = v => bot - (bot - top) * clamp(v / cmax, 0, 1), bw = 14;
    g.fillStyle = 'rgba(165,212,255,.12)'; rr(gx, top, bw, bot - top, 7); g.fill();
    const fr = CL / clm, col = fr > 1 ? C.red : fr > .8 ? C.gold : C.grn; g.fillStyle = col; rr(gx, Yg(CL), bw, Math.max(4, bot - Yg(CL)), 7); g.fill();
    line([[gx - 6, Yg(clm)], [gx + bw + 6, Yg(clm)]], C.red, 2); txt('stall', gx + bw + 8, Yg(clm) + 4, { c: C.red, s: 10.5 });
    txt('CL', gx + bw / 2, bot + 15, { a: 'center', c: C.mute, s: 11 }); txt(F(CL, 2), gx - 6, Yg(CL) + 4, { a: 'right', c: '#fff', w: 600, s: 12 });
    /* wing loading strip, log scale, reference values at maximum mass (approximate) */
    const sy = H - 36, x0 = 18, x1 = W - 18, L0 = Math.log10(2), L1 = Math.log10(1500), X = v => x0 + (x1 - x0) * clamp((Math.log10(Math.max(v, 1e-9)) - L0) / (L1 - L0), 0, 1);
    line([[x0, sy], [x1, sy]], 'rgba(165,212,255,.3)', 1);
    let lastR = -1e9; [[4, 'Paraglider'], [33, 'Glider'], [70, 'Light aircraft'], [640, 'Airliner']].forEach(([v, nm]) => { const x = X(v); g.fillStyle = 'rgba(165,212,255,.55)'; g.beginPath(); g.arc(x, sy, 3, 0, 7); g.fill();
      g.font = '400 10.5px Archivo, system-ui, sans-serif'; const w = g.measureText(nm).width, a = x - w / 2 < 6 ? 'left' : x + w / 2 > W - 6 ? 'right' : 'center', l = a === 'left' ? x - 2 : a === 'right' ? x - w : x - w / 2; if (l < lastR + 10) return; lastR = l + w; txt(nm, a === 'left' ? x - 2 : x, sy + 16, { a, c: C.mute, s: 10.5 }); });
    const wx = X(r.wsk || 1); g.fillStyle = C.or; g.beginPath(); g.arc(wx, sy, 6, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.stroke();
    txt(`wing loading ${F(r.wsk, 0)} kg/m²`, clamp(wx, 80, W - 80), sy - 11, { a: 'center', c: '#fff', s: 11.5, w: 600 });
    pill(nar ? `q ${F(r.q, 0)} Pa` : `q ${F(r.q, 0)} Pa  ·  ρ ${F(r.rho, 3)} kg/m³`, 12, 20, { c: C.mute });
  };

  SC['sonic-boom-calculator'] = (o, r, t, dt) => {
    sky('#262A30', '#1D1F23');
    const nar = W < 520, M = clamp(o.M || 1.5, 1.001, 6), zv = clamp((o.h || 15) * 1000, 1000, 30000), zg = clamp(o.hg || 0, 0, Math.min(5000, zv - 1000));
    const cz = z => Math.sqrt(1.4 * 287.05287 * (z <= 11000 ? 288.15 - 0.0065 * z : z <= 20000 ? 216.65 : 216.65 + 0.001 * (z - 20000)));
    const V = M * cz(zv), gy = H - (nar ? 46 : 50), top = 18, sy = (gy - top) / 31000, xp = W * (nar ? .8 : .78);
    /* bow shock front in the aircraft frame: its local angle to the horizontal is the local Mach angle, so dx = cot(mu) dz */
    const pts = [[0, zv]]; let xm = 0, z = zv, cut = false; const N = 80, dz = (zv - zg) / N;
    for (let i = 0; i < N; i++) { const zn = z - dz, c = cz(zn); if (c >= V * .9995) { cut = true; break; } xm += Math.sqrt(V * V - c * c) / c * dz; z = zn; pts.push([xm, z]); }
    const sx = Math.min(sy, (xp - 24) / Math.max(1, xm)), X = x => xp - x * sx, Y = zz => gy - (zz - zg) * sy, off = nar ? 9 : 12;
    /* ground */
    const gr = g.createLinearGradient(0, gy, 0, H); gr.addColorStop(0, '#2F343B'); gr.addColorStop(1, '#202327'); g.fillStyle = gr; g.fillRect(0, gy, W, H - gy); line([[0, gy], [W, gy]], 'rgba(165,212,255,.35)', 1);
    /* houses scroll backwards under the aircraft; the boom reaches each one as the bow and tail shocks pass */
    const sp = 34 + 16 * M, gap = nar ? 46 : 58, xb = X(xm), xt = xb - off;
    if (!S.boom) S.boom = { rings: [], last: {} };
    const B = S.boom, shift = RM ? 0 : (t * sp) % gap;
    for (let k = -1; k * gap < W + gap; k++) { const x = k * gap + gap - shift, id = Math.floor((t * sp) / gap) - k;
      g.fillStyle = 'rgba(165,212,255,.32)'; g.fillRect(x - 6, gy - 9, 12, 9); g.beginPath(); g.moveTo(x - 8, gy - 9); g.lineTo(x, gy - 15); g.lineTo(x + 8, gy - 9); g.closePath(); g.fill();
      if (!cut && !RM) { [['b', xb], ['t', xt]].forEach(([w, xs]) => { const key = w + id; if (x <= xs && x > xs - sp * .2 && !B.last[key]) { B.last[key] = 1; B.rings.push({ x: xs, a: 0 }); } }); } }
    if (Object.keys(B.last).length > 60) B.last = {};
    B.rings = B.rings.filter(q => (q.a += dt) < 1.1); B.rings.forEach(q => { g.strokeStyle = `rgba(255,197,110,${.8 * (1 - q.a / 1.1)})`; g.lineWidth = 1.6; g.beginPath(); g.arc(q.x - q.a * sp, gy - 6, 6 + q.a * 26, Math.PI, 2 * Math.PI); g.stroke(); });
    /* bow and tail shocks */
    const P = pts.map(q => [X(q[0]), Y(q[1])]);
    g.globalAlpha = .9; line(P, C.gold, 2); line(P.map(q => [q[0] - off, q[1]]), 'rgba(255,197,110,.55)', 1.6); g.globalAlpha = 1;
    if (cut) { const e = P[P.length - 1]; line([[e[0] - 4, e[1]], [e[0] - 4, e[1] + 10]], 'rgba(255,197,110,.35)', 1.4, [3, 4]);
      txt(`rays turn back at ${F(pts[pts.length - 1][1] / 1000, 1)} km`, Math.max(e[0] - 12, nar ? 150 : 170), e[1] + 4, { a: 'right', c: C.gold, s: 11 });
      pill(nar ? 'No boom on the ground' : 'Below Mach cut-off: no boom on the ground', W / 2, gy + 22, { a: 'center', c: C.grn, bd: 'rgba(125,227,195,.5)' }); }
    /* aircraft */
    const ypl = Y(zv); plane(xp + 4, ypl, nar ? 1.1 : 1.35, 0); txt(`M ${F(M, 2)} · ${F(zv / 1000, 1)} km`, Math.min(xp + 4, W - 62), Math.max(13, ypl - 16), { a: 'center', c: C.mute, s: 11 });
    /* N-wave seen at the ground */
    if (!cut && r.dp > 0) { const bw = nar ? 112 : 150, bh = nar ? 54 : 66, x0 = 12, y0 = 12, mid = y0 + bh / 2 + 4, A = bh * .32, xa = x0 + 14, xe = x0 + bw - 14, fl = B.rings.length ? Math.max(...B.rings.map(q => 1 - q.a / 1.1)) : 0;
      g.fillStyle = 'rgba(22,24,26,.72)'; rr(x0, y0, bw, bh + 8, 10); g.fill(); line([[xa - 6, mid], [xe + 6, mid]], 'rgba(165,212,255,.3)', 1);
      line([[xa - 6, mid], [xa, mid], [xa, mid - A], [xe, mid + A], [xe, mid], [xe + 6, mid]], fl > 0 ? mix('FFC56E', 'FFFFFF', fl * .6) : C.gold, 2);
      txt(`Δp ${F(r.dp, 1)} Pa`, xe, y0 + 16, { a: 'right', c: '#fff', s: nar ? 11 : 12, w: 600 }); txt(`Δt ${F(r.dtm, 0)} ms`, xa, y0 + bh + 3, { c: C.mute, s: nar ? 10.5 : 11 }); }
    /* overpressure strip with measured booms listed by NASA (Dryden fact sheet FS-016) */
    if (!cut && r.psf > 0) { const yy = H - 14, x0 = 16, x1 = W - 16, vmax = Math.max(2.5, r.psf * 1.15), Xs = v => x0 + (x1 - x0) * clamp(v / vmax, 0, 1);
      line([[x0, yy], [x1, yy]], 'rgba(165,212,255,.3)', 1); let lastR = -1e9; g.font = '400 10.5px Archivo, system-ui, sans-serif';
      [[0.8, 'F-104'], [1.25, 'Space Shuttle'], [1.94, 'Concorde']].forEach(([v, nm]) => { const x = Xs(v); g.fillStyle = 'rgba(165,212,255,.6)'; g.beginPath(); g.arc(x, yy, 2.8, 0, 7); g.fill();
        const w = g.measureText(nm).width; if (x - w / 2 < lastR + 8 || nar && nm === 'Space Shuttle') return; lastR = x + w / 2; txt(nm, x, yy - 7, { a: 'center', c: C.mute, s: 10.5 }); g.font = '400 10.5px Archivo, system-ui, sans-serif'; });
      const xu = Xs(r.psf); g.fillStyle = C.or; g.beginPath(); g.arc(xu, yy, 5, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 1.4; g.stroke();
      txt(`${F(r.psf, 2)} lb/ft²`, clamp(xu, 40, W - 40), yy - 18, { a: 'center', c: '#fff', s: 11, w: 600 }); }
  };

  function frame(ts) {
    if (!vis || document.hidden) { run = false; return; }
    const now = ts / 1000, dt = Math.min(.05, now - (last || now)); last = now;
    /* ease inputs */
    let moving = false; for (const k in T) { if (typeof T[k] === 'number' && isFinite(T[k])) { const d = T[k] - D[k]; if (Math.abs(d) > 1e-9 * Math.max(1, Math.abs(T[k]))) { D[k] += d * Math.min(1, dt * 9); moving = true; } else D[k] = T[k]; } else D[k] = T[k]; }
    let r = {}; try { r = calcF(...argsF(D)) || {}; } catch (e) { r = { err: 1 }; }
    const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, C.bg0); bg.addColorStop(1, C.bg1); g.fillStyle = bg; g.fillRect(0, 0, W, H);
    if (r.err) { txt('Check the inputs', W / 2, H / 2, { a: 'center', c: C.mute, s: 14 }); }
    else { try { g.save(); SC[slug](D, r, now, RM ? 0 : dt); g.restore(); } catch (e) { g.restore(); } }
    if (!RM) requestAnimationFrame(frame); else run = false;
  }
  function start() { if (!run && SC[slug]) { run = true; last = 0; requestAnimationFrame(frame); } }
  window.CalcViz = {
    set(s, o, calc, args) {
      if (!cv) { cv = document.getElementById('sc'); if (!cv) return; g = cv.getContext('2d'); slug = s; size(); new ResizeObserver(() => { size(); if (RM) start(); }).observe(cv);
        new IntersectionObserver(e => { vis = e[0].isIntersecting; if (vis) start(); }).observe(cv); document.addEventListener('visibilitychange', () => { if (!document.hidden) start(); }); }
      calcF = calc; argsF = args; T = Object.assign({}, o); if (!D) D = Object.assign({}, o); else for (const k in T) if (typeof T[k] !== 'number') D[k] = T[k];
      if (RM) D = Object.assign({}, o); start();
    }
  };
})();
