/* Vyadh Aircraft CAD: the vortex-lattice panel. Listens for 'cad:update' from aircraft-cad.js, builds a lattice of
   the wing and the horizontal tail (vlm-core.js) and shows lift, induced drag, span efficiency, the span loading,
   the pitching moment, the neutral point and the trim angle for a chosen CG and tail incidence. */
(function () {
  'use strict';
  const V = window.VVLM, $ = id => document.getElementById(id); if (!V || !$('vlm')) return;
  const FONT = 'Archivo, system-ui, -apple-system, "Segoe UI", sans-serif', D2R = Math.PI / 180;
  const n = (v, d) => (v == null || !isFinite(v)) ? '–' : (v < 0 ? '−' : '') + Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
  const S = { al: 4, cg: 25, it: -2, tail: true };
  let D = null, A = null, M = null, MW = null, key = '', tm = 0;
  const geo = () => {
    const w = D.wing, h = D.ht, v = D.vt, R = D.fus.d / 2, zW = { low: -0.55 * R, mid: 0, high: 0.62 * R }[w.pos || 'mid'], finZ = 0.65 * R, zT = h.t ? finZ + v.h * 0.985 : 0.25 * R;
    const ns = Math.max(16, Math.min(36, Math.round(24 + w.b / Math.max(w.cr, 0.05) * 0.4))), wing = V.surface({ id: 'w', b: w.b, cr: w.cr, lam: w.lam, sweep: w.sweep, dih: w.dih, twist: w.twist, x0: 0, z0: 0, root: w.root, tip: w.tip, ns, nc: 4 });
    const tail = V.surface({ id: 't', b: h.b, cr: h.cr, lam: h.lam, sweep: h.sweep, dih: 0, twist: 0, inc: S.it, x0: h.arm, z0: zT - zW, root: h.af, tip: h.af, ns: 14, nc: 3 });
    return { wing, tail };
  };
  function build() {
    const k = JSON.stringify([D.wing, D.ht, D.vt.h, D.fus.d, S.it, S.tail]); if (k === key && M) return; key = k;
    const g = geo(), W = A.W, ref = { S: W.S, c: W.mac, b: D.wing.b, x: 0 };
    M = V.model(S.tail ? [g.wing, g.tail] : [g.wing], ref); MW = V.model([g.wing], ref);
  }
  /* moments are taken about x = 0 in the model and moved to the CG here: Cm_cg = Cm_0 + CL (x_cg / c̄) */
  const at = (Mo, al) => V.loads(Mo, al);
  function calc() {
    build(); const W = A.W, c = W.mac, xcg = W.xmac + S.cg / 100 * c, r0 = at(M, 0), r5 = at(M, 5), r = at(M, S.al), w0 = at(MW, 0), w5 = at(MW, 5);
    const cm = x => x.Cm + x.CL * xcg / c, CLa = (r5.CL - r0.CL) / (5 * D2R), Cma = (cm(r5) - cm(r0)) / (5 * D2R), xnp = xcg - Cma / CLa * c;
    const xacw = 0 - ((w5.Cm - w0.Cm) / (w5.CL - w0.CL)) * c, alTrim = -cm(r0) / (Cma * D2R), CLt = r0.CL + CLa * alTrim * D2R, sm = (xnp - xcg) / c;
    return { r, r0, CLa, Cma, xnp, xacw, alTrim, CLt, sm, xcg, cmr: cm(r), CLaw: (w5.CL - w0.CL) / (5 * D2R) };
  }
  function out(R) {
    const W = A.W, pct = x => n((x - W.xmac) / W.mac * 100, 1) + '% MAC', cell = (t, v, s, cl) => `<div${cl ? ` class="${cl}"` : ''}><span>${t}</span><b>${v}</b><small>${s}</small></div>`;
    const len = v => Math.abs(v) < 1 ? n(v * 1000, 0) + ' mm' : n(v, 3) + ' m', dNp = (R.xnp - A.xnp) / W.mac * 100;
    $('vlmOut').innerHTML =
      cell('Lift coefficient', n(R.r.CL, 3), `At α = ${n(S.al, 1)}°; the wing alone ${n((R.r.perS.w || 0), 3)}${S.tail ? `, the tail ${n(R.r.perS.t || 0, 3)}` : ''}`) +
      cell('Induced drag', n(R.r.CDi * 1e4, 1) + ' counts', `C<sub>Di</sub> = ${n(R.r.CDi, 5)}, span efficiency e = ${n(R.r.e, 3)}`) +
      cell('Lift-curve slope', n(R.CLa * D2R, 4) + ' per °', `Wing alone ${n(R.CLaw, 3)} per rad (first-pass formula ${n(A.aw, 3)})`) +
      cell('Neutral point', len(R.xnp), `${pct(R.xnp)}; the formula gives ${pct(A.xnp)} (${dNp >= 0 ? '+' : '−'}${n(Math.abs(dNp), 1)} points)`) +
      cell('Static margin at this CG', n(R.sm * 100, 1) + '%', R.sm > 0.03 ? 'Stable in pitch' : R.sm > 0 ? 'Only just stable' : 'Unstable: move the CG forward', R.sm > 0.03 ? 'good' : 'bad') +
      cell('Trim', R.Cma < 0 && isFinite(R.alTrim) ? `α ${n(R.alTrim, 1)}°, C<sub>L</sub> ${n(R.CLt, 2)}` : 'No trim', R.Cma >= 0 ? 'C<sub>m,α</sub> is positive: no stable trim' : R.CLt < 0 ? 'Trims at negative lift: give the tail more negative incidence' : `Tail incidence ${n(S.it, 1)}°, C<sub>m,α</sub> ${n(R.Cma, 3)} per rad`);
  }
  /* ---------- charts ---------- */
  function fit(cv, ratio) { const r = Math.min(2, devicePixelRatio || 1), w = cv.parentElement.clientWidth, h = Math.round(w * ratio); cv.width = Math.round(w * r); cv.height = Math.round(h * r); cv.style.height = h + 'px'; const g = cv.getContext('2d'); g.setTransform(r, 0, 0, r, 0, 0); return { g, w, h }; }
  function axes(g, w, h, x0, x1, y0, y1, xl, yl, yd) {
    const L = 50, B = 36, T = 12, Rr = 12, X = x => L + (x - x0) / (x1 - x0) * (w - L - Rr), Y = y => h - B - (y - y0) / (y1 - y0) * (h - B - T);
    g.font = `11.5px ${FONT}`; g.fillStyle = '#4E6277'; g.strokeStyle = 'rgba(50,54,59,.12)'; g.lineWidth = 1;
    const ticks = (a, b) => { const sp = b - a, raw = sp / 5, p = Math.pow(10, Math.floor(Math.log10(raw))), st = [1, 2, 2.5, 5, 10].map(k => k * p).find(k => sp / k <= 6), o = []; for (let v = Math.ceil(a / st - 1e-9) * st; v <= b + 1e-9; v += st) o.push(v); return o; };
    ticks(y0, y1).forEach(y => { g.beginPath(); g.moveTo(L, Y(y)); g.lineTo(w - Rr, Y(y)); g.stroke(); g.textAlign = 'right'; g.fillText(n(y, yd), L - 6, Y(y) + 4); });
    ticks(x0, x1).forEach(x => { g.textAlign = 'center'; g.fillText(n(x, Math.abs(x1 - x0) < 6 ? 1 : 0), X(x), h - B + 15); });
    g.fillText(xl, (L + w - Rr) / 2, h - 5); g.save(); g.translate(12, (T + h - B) / 2); g.rotate(-Math.PI / 2); g.fillText(yl, 0, 0); g.restore(); return { X, Y };
  }
  const line = (g, X, Y, pts, c, w, dash) => { g.strokeStyle = c; g.lineWidth = w; g.setLineDash(dash || []); g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y))); g.stroke(); g.setLineDash([]); };
  const leg = (g, x, y, it) => { g.font = `11.5px ${FONT}`; g.textAlign = 'left'; it.forEach(([t, c, d], i) => { g.strokeStyle = c; g.lineWidth = 2.4; g.setLineDash(d || []); g.beginPath(); g.moveTo(x, y + i * 17 - 4); g.lineTo(x + 16, y + i * 17 - 4); g.stroke(); g.setLineDash([]); g.fillStyle = '#4E6277'; g.fillText(t, x + 22, y + i * 17); }); };
  function spanChart(R) {
    const { g, w, h } = fit($('vlmSpan'), 0.62), W = A.W, c = W.mac, b = D.wing.b, st = R.r.strips.filter(s => s.id === 'w').sort((a, z) => a.ym - z.ym);
    const load = st.map(s => [s.ym, 2 * s.G / c]), cl = st.map(s => [s.ym, 2 * s.G / s.c]), CL = R.r.perS.w || R.r.CL, ell = [];
    for (let k = 0; k <= 80; k++) { const y = -b / 2 + b * k / 80; ell.push([y, 4 * CL * W.S / (Math.PI * b * c) * Math.sqrt(Math.max(0, 1 - Math.pow(2 * y / b, 2)))]); }
    const hi = Math.max(0.2, ...cl.map(p => p[1]), ...load.map(p => p[1]), ...ell.map(p => p[1])) * 1.15, lo = Math.min(0, ...cl.map(p => p[1]), ...load.map(p => p[1]));
    const { X, Y } = axes(g, w, h, -b / 2, b / 2, lo, hi, 'Span position y (m)', 'Section lift', 2);
    line(g, X, Y, ell, '#8796A8', 1.6, [5, 4]); line(g, X, Y, cl, '#D9822B', 2.2); line(g, X, Y, load, '#1F6FB8', 2.8);
    leg(g, X(-b / 2) + 8, Y(hi) + 14, [['Load c·cl / c̄', '#1F6FB8'], ['Section cl', '#D9822B'], ['Elliptic load, same CL', '#8796A8', [5, 4]]]);
    const mx = st.reduce((a, s) => 2 * s.G / s.c > a.v ? { v: 2 * s.G / s.c, y: s.ym } : a, { v: -1, y: 0 });
    $('vlmSpanC').textContent = `The section lift coefficient peaks at ${n(Math.abs(mx.y) / (b / 2) * 100, 0)}% of the semi-span: that is where this wing would stall first${Math.abs(mx.y) / (b / 2) > 0.6 ? ', near the tips, which is bad for roll control. Add washout (negative twist) or more taper ratio.' : ', inboard of the ailerons, which is what designers want.'}`;
  }
  function polarChart(R) {
    const { g, w, h } = fit($('vlmPol'), 0.62), xs = []; for (let a = -4; a <= 14; a += 1) xs.push(a);
    const rows = xs.map(a => { const r = V.loads(M, a); return [a, r.CL, r.Cm + r.CL * R.xcg / A.W.mac]; });
    const lo = Math.min(-0.4, ...rows.map(r => Math.min(r[1], r[2]))), hi = Math.max(1.2, ...rows.map(r => Math.max(r[1], r[2])));
    const { X, Y } = axes(g, w, h, -4, 14, lo, hi, 'Angle of attack (°)', 'CL, and Cm about the CG', 1);
    g.strokeStyle = 'rgba(34,37,41,.35)'; g.beginPath(); g.moveTo(X(-4), Y(0)); g.lineTo(X(14), Y(0)); g.stroke();
    line(g, X, Y, rows.map(r => [r[0], r[1]]), '#1F6FB8', 2.6); line(g, X, Y, rows.map(r => [r[0], r[2]]), '#7B3FB8', 2.6);
    if (R.Cma < 0 && R.alTrim > -4 && R.alTrim < 14) { g.fillStyle = '#7B3FB8'; g.beginPath(); g.arc(X(R.alTrim), Y(0), 5, 0, 7); g.fill(); g.font = `11.5px ${FONT}`; g.textAlign = 'left'; g.fillText('trim', X(R.alTrim) + 7, Y(0) - 7); }
    g.strokeStyle = 'rgba(217,130,43,.6)'; g.setLineDash([4, 4]); g.beginPath(); g.moveTo(X(S.al), Y(lo)); g.lineTo(X(S.al), Y(hi)); g.stroke(); g.setLineDash([]);
    leg(g, X(-3.6), Y(hi) + 14, [['Lift coefficient CL', '#1F6FB8'], ['Pitching moment Cm (CG)', '#7B3FB8']]);
  }
  function latChart(R) {
    /* top view of the lattice, coloured by the pressure jump across each panel */
    const { g, w, h } = fit($('vlmLat'), 0.55), all = R.r.strips, b = Math.max(D.wing.b, D.ht.b), xmax = D.ht.arm + D.ht.cr + D.ht.b / 2 * Math.tan(D.ht.sweep * D2R) + 0.1 * D.wing.cr;
    const xmin = -0.08 * D.wing.cr, sc = Math.min((w - 20) / (b * 1.04), (h - 26) / (xmax - xmin)), ox = w / 2, oy = 14 - xmin * sc, P = (x, y) => [ox + y * sc, oy + x * sc];
    let mx = 0; all.forEach(s => s.dcp.forEach(v => { mx = Math.max(mx, Math.abs(2 * v)); }));
    const col = t => { t = Math.max(0, Math.min(1, t)); const a = [[0, [30, 70, 160]], [0.35, [60, 170, 210]], [0.6, [140, 220, 150]], [0.8, [245, 200, 80]], [1, [220, 70, 50]]]; let i = 1; while (i < a.length - 1 && a[i][0] < t) i++; const f = (t - a[i - 1][0]) / (a[i][0] - a[i - 1][0]); return 'rgb(' + [0, 1, 2].map(k => Math.round(a[i - 1][1][k] + (a[i][1][k] - a[i - 1][1][k]) * f)).join(',') + ')'; };
    const surf = { w: D.wing, t: D.ht }, x0 = { w: 0, t: D.ht.arm };
    all.forEach(s => { const o = surf[s.id], hb = o.b / 2, e = Math.abs(s.ym) / hb, xle = x0[s.id] + Math.abs(s.ym) * Math.tan(o.sweep * D2R), nc = s.dcp.length, y0 = s.ym - s.dy / 2, y1 = s.ym + s.dy / 2;
      s.dcp.forEach((v, j) => { const xa = xle + s.c * j / nc, xb = xle + s.c * (j + 1) / nc, A1 = P(xa, y0), B1 = P(xb, y1); g.fillStyle = col(Math.abs(2 * v) / (mx || 1)); g.fillRect(A1[0], A1[1], B1[0] - A1[0] + 0.6, B1[1] - A1[1] + 0.6); }); });
    g.font = `11.5px ${FONT}`; g.fillStyle = '#4E6277'; g.textAlign = 'left'; g.fillText(`Pressure jump ΔCp, 0 to ${n(mx, 2)}`, 8, h - 6); g.textAlign = 'right'; g.fillText('nose up the page', w - 8, h - 6);
    const xc = P(R.xcg, 0), xn = P(R.xnp, 0); g.fillStyle = '#222529'; g.beginPath(); g.arc(xc[0], xc[1], 4.5, 0, 7); g.fill(); g.fillStyle = '#D9A400'; g.beginPath(); g.arc(xn[0], xn[1], 4.5, 0, 7); g.fill();
    g.textAlign = 'right'; g.fillStyle = '#222529'; g.fillText('CG', xc[0] - 8, xc[1] + 4); g.textAlign = 'left'; g.fillStyle = '#9A7300'; g.fillText('neutral point', xn[0] + 8, xn[1] + 12);
  }
  function draw() { if (!D || !A) return; const R = calc(); out(R); spanChart(R); polarChart(R); latChart(R); sync(); }
  function sync() { $('vlmAlv').textContent = n(S.al, 1) + '°'; $('vlmCgv').textContent = n(S.cg, 0) + '% MAC'; $('vlmItv').textContent = n(S.it, 1) + '°'; }
  const later = () => { clearTimeout(tm); tm = setTimeout(draw, 120); };
  $('vlmAl').addEventListener('input', () => { S.al = +$('vlmAl').value; sync(); later(); });
  $('vlmCg').addEventListener('input', () => { S.cg = +$('vlmCg').value; sync(); later(); });
  $('vlmIt').addEventListener('input', () => { S.it = +$('vlmIt').value; sync(); later(); });
  $('vlmTail').addEventListener('change', () => { S.tail = $('vlmTail').checked; later(); });
  addEventListener('cad:update', e => { D = e.detail.D; A = e.detail.A; if (!draw.once) { const mid = (A.cgFwd + A.cgAft) / 2; S.cg = Math.round((mid - A.W.xmac) / A.W.mac * 100); $('vlmCg').value = S.cg; draw.once = true; } later(); });
  new ResizeObserver(later).observe($('vlm'));
  window.VyadhVLM = { get S() { return S; }, calc: () => calc() };
})();
