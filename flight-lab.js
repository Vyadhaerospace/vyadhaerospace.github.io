/* Vyadh Flight Dynamics Lab: page logic. The physics is in flight-core.js (window.Flight). */
(function () {
  'use strict';
  const F = window.Flight, $ = id => document.getElementById(id), D2R = Math.PI / 180;
  const n = (v, d) => v == null || !isFinite(v) ? '–' : (v < 0 ? '−' : '') + Math.abs(v).toFixed(d);
  const S = { ac: 'light', sm: null, U: 1, h: null, mq: 1, mm: 1, amp: 1, inp: 'doublet', win: 'sp' };
  let P, B, MO, AP, LV, RUN = null, SWEEP = null, t0 = 0, playing = false, simT = 0;

  /* ---------- state from controls and URL ---------- */
  function preset() { return F.PRESETS[S.ac]; }
  function params() {
    const p = Object.assign({}, preset());
    p.U = p.U * S.U; p.h = S.h; p.m = p.m * S.mm; p.Iyy = p.Iyy * S.mm; p.Cmq = p.Cmq * S.mq; p.Cma = -p.CLa * S.sm;
    return p;
  }
  function seg(id, v) { $(id).querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === v))); }
  function toControls() {
    seg('ac', S.ac); seg('inp', S.inp); seg('win', S.win);
    $('sm').value = S.sm; $('U').value = S.U; $('h').value = S.h; $('mq').value = S.mq; $('mm').value = S.mm; $('amp').value = S.amp;
  }
  function defaults(ac) {
    const p = F.PRESETS[ac]; S.ac = ac; S.sm = Math.round(-p.Cma / p.CLa * 200) / 200; S.U = 1; S.h = Math.round(p.h / 100) * 100; S.mq = 1; S.mm = 1;
  }
  (function fromURL() {
    const q = new URLSearchParams(location.search); const ac = q.get('ac');
    defaults(F.PRESETS[ac] ? ac : 'light');
    const num = (k, lo, hi) => { const v = parseFloat(q.get(k)); if (isFinite(v)) S[k] = Math.min(hi, Math.max(lo, v)); };
    num('sm', -0.08, 0.4); num('U', 0.6, 1.4); num('h', 0, 15000); num('mq', 0.2, 2); num('mm', 0.7, 1.3); num('amp', 0.5, 3);
    if (['step', 'pulse', 'doublet'].includes(q.get('in'))) S.inp = q.get('in');
    if (['sp', 'ph'].includes(q.get('w'))) S.win = q.get('w');
  })();

  /* ---------- analysis ---------- */
  function solve() {
    P = params(); B = F.build(P); MO = F.modes(B.A); AP = F.approx(P, B); LV = F.levels(MO.sp, MO.ph, 'B');
    SWEEP = F.sweepSM(P, 0.40, -0.08, 96);
    labels(); tiles(); tables(); drawLocus();
    const T = S.win === 'sp' ? 12 : 240;
    RUN = F.simulate(B, S.inp, -S.amp, T, S.win === 'sp' ? 0.005 : 0.02);
    RUN.T = T; RUN.diverged = RUN[RUN.length - 1].t < T - 0.1;
    simT = 0; drawResp(); drawSky();
  }
  function labels() {
    const p = preset(), a = F.isa(S.h);
    $('acName').textContent = p.name;
    $('smv').textContent = (S.sm >= 0 ? '' : '−') + Math.abs(S.sm * 100).toFixed(1) + '% MAC' + (S.sm < 0 ? ' (unstable)' : '');
    $('Uv').textContent = n(P.U, 1) + ' m/s · M ' + n(P.U / a.a, 2);
    $('hv').textContent = (S.h / 1000).toFixed(1) + ' km';
    $('mqv').textContent = n(P.Cmq, 2) + ' /rad';
    $('mmv').textContent = Math.round(P.m).toLocaleString('en-IN') + ' kg';
    $('ampv').textContent = S.amp.toFixed(2).replace(/0$/, '') + '°';
  }
  function modeTxt(m, fast) {
    if (m.osc) return { a: n(m.wn, fast ? 2 : 3) + ' rad/s', b: 'ζ = ' + n(m.zeta, 3), c: m.re > 0 ? 'Grows: doubles in ' + n(m.t2, 1) + ' s' : 'Period ' + n(m.T, fast ? 2 : 1) + ' s, halves in ' + n(m.th, 1) + ' s' };
    const r = m.roots.map(x => x[0]), up = r.filter(x => x > 1e-9);
    if (m.overdamped) return { a: 'Overdamped', b: 'ζ = ' + n(m.zeta, 2) + ' (two real roots)', c: 'roots ' + r.map(x => n(x, 3)).join(', ') + ' 1/s' };
    return { a: 'Not oscillating', b: 'roots ' + r.map(x => n(x, 4)).join(', '), c: up.length ? 'Diverges: doubles in ' + n(Math.log(2) / Math.max(...up), 1) + ' s' : 'on the edge of stability' };
  }
  function lvl(L) { return L <= 3 ? `<span class="lv lv${L}">Level ${L}</span>` : '<span class="lv lv4">Worse than Level 3</span>'; }
  function tiles() {
    const sp = modeTxt(MO.sp, true), ph = modeTxt(MO.ph, false), big = Math.max(...MO.eig.map(e => e[0]));
    const realSplit = MO.eig.some(e => e[1] === 0 && e[0] > 1e-9);
    const fmtRoot = e => e[1] ? n(e[0], 3) + ' ± ' + n(Math.abs(e[1]), 3) + 'j' : n(e[0], 3);
    const uniq = MO.eig.filter(e => e[1] >= 0);
    $('out').innerHTML = (realSplit
      ? `<div><span>Pitch motion</span><b style="color:#C0392B">Unstable</b><small>A real root at +${n(big, 3)} 1/s: any disturbance doubles every ${n(Math.log(2) / big, 1)} s. With the CG behind the neutral point the short-period mode has split into real roots.</small>${lvl(4)}</div>` +
        `<div><span>All four roots (1/s)</span><b style="font-size:17px;line-height:1.35">${uniq.map(fmtRoot).join('<br>')}</b><small>${MO.classic ? '' : 'The classic short-period and phugoid pairs no longer exist.'}</small></div>`
      : `<div><span>Short period</span><b>${sp.a}</b><small>${sp.b} · ${MO.sp.osc ? 'period ' + n(MO.sp.T, 2) + ' s, halves in ' + n(MO.sp.th, 2) + ' s' : sp.c}</small>${lvl(LV.sp)}</div>` +
        `<div><span>Phugoid</span><b>${MO.ph.osc ? 'T = ' + n(MO.ph.T, 1) + ' s' : ph.a}</b><small>${ph.b} · ${MO.ph.osc ? (MO.ph.re > 0 ? ph.c : 'halves in ' + n(MO.ph.th, 0) + ' s') : ph.c}</small>${lvl(LV.ph)}</div>`) +
      `<div><span>Static margin</span><b>${n(S.sm * 100, 1)}% MAC</b><small>C<sub>mα</sub> = ${n(P.Cma, 3)} per rad · ${S.sm > 0 ? 'statically stable' : S.sm === 0 ? 'neutral' : 'statically unstable'}</small></div>` +
      `<div><span>Trim</span><b>α ${n(B.aTrim, 2)}°</b><small>Elevator ${n(B.deTrim, 2)}° · C<sub>L</sub> ${n(B.CL1, 3)} · q̄ ${n(B.qbar / 1000, 2)} kPa</small></div>`;
  }
  function tables() {
    const row = (a, b, c) => `<tr><td>${a}</td><td>${b}</td><td>${c}</td></tr>`;
    const er = (x, y) => x && y ? n((y - x) / x * 100, 1) + '%' : '–';
    let h = '<tr><th>Quantity</th><th>Exact</th><th>Approximation</th></tr>';
    h += row('Short-period ω<sub>n</sub> (rad/s)', MO.sp.osc ? n(MO.sp.wn, 3) : '–', AP.wsp ? n(AP.wsp, 3) : '–');
    h += row('Short-period ζ', MO.sp.osc ? n(MO.sp.zeta, 3) : '–', AP.zsp != null ? n(AP.zsp, 3) : '–');
    h += row('Phugoid ω<sub>n</sub> (rad/s)', MO.ph.osc ? n(MO.ph.wn, 4) : '–', n(AP.wph, 4) + ' <small style="color:var(--dim)">(Lanchester ' + n(AP.lanchester, 4) + ')</small>');
    h += row('Phugoid ζ', MO.ph.osc ? n(MO.ph.zeta, 4) : '–', n(AP.zph, 4));
    h += row('Phugoid period (s)', MO.ph.osc ? n(MO.ph.T, 1) : '–', AP.wph ? n(2 * Math.PI / AP.wph, 1) : '–');
    $('cmp').innerHTML = h;
    const d = B.d, r2 = (a, v, u) => `<tr><td>${a}</td><td>${v}</td><td>${u}</td></tr>`;
    $('trim').innerHTML = '<tr><th>Item</th><th>Value</th><th>Unit</th></tr>' +
      r2('Mach number', n(B.M, 3), '') + r2('Air density ρ', n(B.rho, 4), 'kg/m³') + r2('Trim C<sub>L</sub>', n(B.CL1, 4), '') +
      r2('X<sub>u</sub>', n(d.Xu, 4), '1/s') + r2('X<sub>w</sub>', n(d.Xw, 4), '1/s') + r2('Z<sub>u</sub>', n(d.Zu, 4), '1/s') + r2('Z<sub>w</sub>', n(d.Zw, 4), '1/s') +
      r2('M<sub>w</sub>', n(d.Mw, 4), '1/(m·s)') + r2('M<sub>ẇ</sub>', n(d.Mwd, 5), '1/m') + r2('M<sub>q</sub>', n(d.Mq, 4), '1/s') +
      r2('Z<sub>δe</sub>', n(d.Zde, 2), 'm/s² per rad') + r2('M<sub>δe</sub>', n(d.Mde, 3), '1/s² per rad');
  }

  /* ---------- canvases ---------- */
  function fit(cv, ratio, minH) {
    const r = Math.min(2, window.devicePixelRatio || 1), w = cv.parentElement.clientWidth, h = Math.max(minH || 0, Math.round(w * ratio));
    if (cv.width !== Math.round(w * r) || cv.height !== Math.round(h * r)) { cv.width = Math.round(w * r); cv.height = Math.round(h * r); cv.style.height = h + 'px'; }
    const g = cv.getContext('2d'); g.setTransform(r, 0, 0, r, 0, 0); return { g, w, h };
  }
  const FONT = s => s + 'px Archivo,system-ui,sans-serif';

  /* response strips */
  const SERIES = [['th', 'Pitch angle θ', '°', '#7DB8F0'], ['a', 'Angle of attack α', '°', '#7DE3C3'], ['u', 'Speed change', 'm/s', '#FFC56E'], ['h', 'Height change', 'm', '#C9A7FF']];
  function drawResp() {
    const { g, w, h } = fit($('resp'), 0.66, 300); g.clearRect(0, 0, w, h);
    const L = 64, R = 10, top = 6, gap = 10, sh = (h - top - 22 - gap * 3) / 4, T = RUN.T, last = RUN[RUN.length - 1].t;
    const X = t => L + (w - L - R) * t / T;
    SERIES.forEach((s, i) => {
      const y0 = top + i * (sh + gap); let lo = 0, hi = 0;
      RUN.forEach(p => { lo = Math.min(lo, p[s[0]]); hi = Math.max(hi, p[s[0]]); });
      if (hi - lo < 1e-6) { hi += 1; lo -= 1; } const pad = (hi - lo) * 0.12; lo -= pad; hi += pad;
      const Y = v => y0 + sh - (v - lo) / (hi - lo) * sh;
      g.fillStyle = '#F6F9FC'; g.fillRect(L, y0, w - L - R, sh);
      g.fillStyle = 'rgba(232,130,111,.16)'; let on = null; RUN.forEach(p => { if (p.de && on == null) on = p.t; if (!p.de && on != null) { g.fillRect(X(on), y0, X(p.t) - X(on), sh); on = null; } }); if (on != null) g.fillRect(X(on), y0, X(T) - X(on), sh);
      g.strokeStyle = 'rgba(24,52,77,.18)'; g.lineWidth = 1; g.beginPath(); g.moveTo(L, Y(0)); g.lineTo(w - R, Y(0)); g.stroke();
      g.fillStyle = '#4E6277'; g.font = FONT(11.5); g.textAlign = 'left'; g.fillText(s[1] + ' (' + s[2] + ')', L + 6, y0 + 13);
      g.textAlign = 'right'; g.fillStyle = '#8796A8'; g.font = FONT(10.5); g.fillText(fmtAx(hi - pad), L - 6, y0 + 10); g.fillText(fmtAx(lo + pad), L - 6, y0 + sh - 2);
      const col = s[3] === '#7DE3C3' ? '#1E9E7A' : s[3] === '#FFC56E' ? '#C98A16' : s[3] === '#C9A7FF' ? '#7B55C9' : '#1F6FB8';
      const path = upto => { g.beginPath(); let k = 0; for (const p of RUN) { if (p.t > upto) break; const x = X(p.t), y = Y(p[s[0]]); k++ ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); };
      g.lineWidth = 1.5; g.strokeStyle = col + '44'; path(T); g.lineWidth = 2.2; g.strokeStyle = col; path(simT);
    });
    g.fillStyle = '#8796A8'; g.font = FONT(11); g.textAlign = 'center';
    const step = T <= 12 ? 2 : 30; for (let t = 0; t <= T + 1e-6; t += step) { g.textAlign = t === 0 ? 'left' : t + step > T + 1e-6 ? 'right' : 'center'; g.fillText(t + ' s', X(t), h - 6); }
    g.textAlign = 'right'; g.font = FONT(11); g.fillStyle = '#B9533F'; g.fillText('shaded: elevator applied', w - R - 6, top + 13);
    if (RUN.diverged) { g.fillStyle = '#C0392B'; g.textAlign = 'right'; g.font = FONT(12); g.fillText('Diverged at ' + n(last, 1) + ' s', w - R - 6, top + sh + gap + 13); }
  }
  function fmtAx(v) { const a = Math.abs(v); return a >= 100 ? v.toFixed(0) : a >= 10 ? v.toFixed(1) : v.toFixed(2); }

  /* root locus */
  function drawLocus() {
    const { g, w, h } = fit($('loc'), 0.66, 300); g.clearRect(0, 0, w, h);
    const pw = (w - 30) / 2, ph = h - 40;
    const box = (x0, title, rx, ry) => {
      const X = v => x0 + pw / 2 + v / rx * pw / 2, Y = v => 20 + ph / 2 - v / ry * ph / 2;
      g.fillStyle = '#F6F9FC'; g.fillRect(x0, 20, pw, ph);
      g.fillStyle = 'rgba(192,57,43,.06)'; g.fillRect(X(0), 20, x0 + pw - X(0), ph);
      g.strokeStyle = 'rgba(24,52,77,.25)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x0, Y(0)); g.lineTo(x0 + pw, Y(0)); g.moveTo(X(0), 20); g.lineTo(X(0), 20 + ph); g.stroke();
      g.fillStyle = '#0F2236'; g.font = FONT(12.5); g.textAlign = 'left'; g.fillText(title, x0, 13);
      g.fillStyle = '#8796A8'; g.font = FONT(10.5); g.textAlign = 'right'; g.fillText('Re ' + (rx >= 1 ? rx.toFixed(0) : rx.toFixed(2)) + ' 1/s', x0 + pw - 4, Y(0) - 4);
      g.textAlign = 'left'; g.fillText('Im ' + (ry >= 1 ? ry.toFixed(0) : ry.toFixed(2)), X(0) + 4, 32);
      g.textAlign = 'center'; g.fillText('stable', x0 + (X(0) - x0) / 2, 20 + ph + 14); g.fillText('unstable', X(0) + (x0 + pw - X(0)) / 2, 20 + ph + 14);
      g.save(); g.beginPath(); g.rect(x0, 20, pw, ph); g.clip();
      SWEEP.forEach((s, i) => { const f = i / (SWEEP.length - 1); g.fillStyle = `hsl(${210 - 210 * f},70%,${48 + 4 * f}%)`;
        s.eig.forEach(e => { g.beginPath(); g.arc(X(e[0]), Y(e[1]), 2.1, 0, 7); g.fill(); }); });
      MO.eig.forEach(e => { g.beginPath(); g.arc(X(e[0]), Y(e[1]), 6.5, 0, 7); g.strokeStyle = '#0F2236'; g.lineWidth = 2; g.stroke(); g.beginPath(); g.arc(X(e[0]), Y(e[1]), 3, 0, 7); g.fillStyle = '#0F2236'; g.fill(); });
      g.restore();
    };
    let sx = 0.5, sy = 0.5, px = 0.02, py = 0.02;
    SWEEP.concat([{ eig: MO.eig }]).forEach(s => s.eig.forEach(e => { const m = Math.hypot(e[0], e[1]); if (m > 0.6) { sx = Math.max(sx, Math.abs(e[0])); sy = Math.max(sy, Math.abs(e[1])); } else { px = Math.max(px, Math.abs(e[0])); py = Math.max(py, Math.abs(e[1])); } }));
    const nice = v => { const p = Math.pow(10, Math.floor(Math.log10(v))), m = v / p; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p; };
    box(0, 'Short-period region', nice(sx * 1.1), nice(sy * 1.15));
    box(pw + 30, 'Phugoid region (zoomed in)', nice(Math.max(px, py * 0.5) * 1.2), nice(Math.max(py, px * 0.5) * 1.2));
  }

  /* ---------- the flying scene ---------- */
  const clouds = Array.from({ length: 14 }, (_, i) => ({ x: Math.random(), y: 0.08 + Math.random() * 0.5, s: 0.5 + Math.random() * 0.9, d: 0.25 + Math.random() * 0.6 }));
  function interp(t) {
    if (!RUN.length) return null; const dt = RUN.length > 1 ? RUN[1].t - RUN[0].t : 1, i = Math.min(RUN.length - 2, Math.max(0, Math.floor(t / dt)));
    const a = RUN[i], b = RUN[i + 1] || a, f = Math.max(0, Math.min(1, (t - a.t) / dt)), o = {};
    for (const k in a) o[k] = a[k] + (b[k] - a[k]) * f; return o;
  }
  function plane(g, ac, L, de) {
    /* side view, nose to +x, CG at origin, length L px */
    const s = L / 100; g.save(); g.scale(s, s); g.lineJoin = 'round';
    const body = '#F4F8FC', shade = '#C9D7E5', acc = '#1F6FB8';
    const tailX = -46;
    if (ac === 'light') {
      g.fillStyle = shade; g.beginPath(); g.moveTo(-38, -4); g.lineTo(-50, -22); g.lineTo(-56, -22); g.lineTo(-54, -2); g.closePath(); g.fill();
      g.fillStyle = body; g.beginPath(); g.moveTo(38, -2); g.quadraticCurveTo(40, -8, 30, -10); g.lineTo(12, -13); g.quadraticCurveTo(2, -16, -8, -10); g.lineTo(-54, -3); g.lineTo(-54, 1); g.lineTo(-6, 7); g.quadraticCurveTo(26, 9, 38, 4); g.closePath(); g.fill();
      g.fillStyle = '#9CC6EE'; g.beginPath(); g.moveTo(16, -11.5); g.lineTo(6, -14); g.lineTo(-4, -10.5); g.lineTo(14, -9); g.closePath(); g.fill();
      g.fillStyle = shade; g.fillRect(-12, -17, 30, 3.2);
      g.strokeStyle = '#8796A8'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(6, -14); g.lineTo(0, 3); g.stroke();
      g.fillStyle = acc; g.fillRect(-40, -3, 70, 2.2);
      g.fillStyle = 'rgba(200,215,230,.35)'; g.beginPath(); g.ellipse(41, 1, 2.2, 13, 0, 0, 7); g.fill();
      g.fillStyle = '#5B6F84'; g.beginPath(); g.arc(4, 13, 3, 0, 7); g.arc(28, 12, 2.6, 0, 7); g.fill();
      g.strokeStyle = '#8796A8'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(8, 6); g.lineTo(4, 12); g.moveTo(28, 6); g.lineTo(28, 10); g.stroke();
    } else if (ac === 'trainer') {
      g.fillStyle = shade; g.beginPath(); g.moveTo(-34, -6); g.lineTo(-48, -26); g.lineTo(-56, -26); g.lineTo(-56, -4); g.closePath(); g.fill();
      g.fillStyle = body; g.beginPath(); g.moveTo(48, 0); g.quadraticCurveTo(36, -9, 18, -9); g.lineTo(-56, -4); g.lineTo(-56, 2); g.lineTo(-10, 7); g.quadraticCurveTo(30, 7, 48, 0); g.closePath(); g.fill();
      g.fillStyle = '#9CC6EE'; g.beginPath(); g.moveTo(26, -8); g.quadraticCurveTo(14, -19, -4, -16); g.lineTo(-10, -9); g.closePath(); g.fill();
      g.strokeStyle = shade; g.lineWidth = 1; g.beginPath(); g.moveTo(8, -17); g.lineTo(6, -9); g.stroke();
      g.fillStyle = shade; g.beginPath(); g.moveTo(-6, 4); g.lineTo(12, 5); g.lineTo(-14, 7); g.closePath(); g.fill();
      g.fillStyle = acc; g.fillRect(-44, -2, 80, 2.2);
      g.fillStyle = '#2A3A4C'; g.beginPath(); g.ellipse(-57, -1, 2, 3.5, 0, 0, 7); g.fill();
    } else {
      g.fillStyle = shade; g.beginPath(); g.moveTo(-30, -6); g.lineTo(-46, -30); g.lineTo(-54, -30); g.lineTo(-52, -5); g.closePath(); g.fill();
      g.fillStyle = body; g.beginPath(); g.moveTo(50, 1); g.quadraticCurveTo(46, -6, 34, -7); g.lineTo(-40, -6); g.quadraticCurveTo(-54, -5, -58, -2); g.lineTo(-56, 2); g.lineTo(-30, 5); g.lineTo(30, 6); g.quadraticCurveTo(46, 6, 50, 1); g.closePath(); g.fill();
      g.fillStyle = '#9CC6EE'; g.beginPath(); g.moveTo(45, -3); g.lineTo(38, -7); g.lineTo(34, -7); g.lineTo(36, -3); g.closePath(); g.fill();
      for (let k = 0; k < 6; k++) { g.beginPath(); g.arc(24 - k * 7, -3, 1.4, 0, 7); g.fill(); }
      g.fillStyle = '#D7E2EE'; g.beginPath(); g.ellipse(-28, -8, 11, 3.6, 0, 0, 7); g.fill();
      g.fillStyle = shade; g.beginPath(); g.moveTo(-4, 4); g.lineTo(14, 5); g.lineTo(-16, 6); g.closePath(); g.fill();
      g.fillStyle = acc; g.fillRect(-40, 1, 80, 1.8);
    }
    /* horizontal tail and elevator (rotates with input) */
    const hx = ac === 'jet' ? -48 : tailX - 4, hy = ac === 'jet' ? -30 : ac === 'trainer' ? -3 : -2;
    g.fillStyle = '#B9CADB'; g.beginPath(); g.moveTo(hx + 10, hy); g.lineTo(hx - 2, hy - 1.6); g.lineTo(hx - 2, hy + 1.6); g.closePath(); g.fill();
    g.save(); g.translate(hx - 2, hy); g.rotate(de * 6 * D2R); g.fillStyle = '#E8826F'; g.beginPath(); g.moveTo(0, -1.4); g.lineTo(-8, 0); g.lineTo(0, 1.4); g.closePath(); g.fill(); g.restore();
    g.restore();
  }
  function drawSky() {
    const cv = $('sky'), { g, w, h } = fit(cv, 0.44, 280), t = simT, st = interp(t) || { th: 0, a: 0, u: 0, h: 0, q: 0, de: 0 };
    const EX = 3; /* angles drawn three times larger */
    const theta = st.th * EX, alpha = st.a * EX, gam = theta - alpha;
    /* sky */
    const sk = g.createLinearGradient(0, 0, 0, h); sk.addColorStop(0, '#0B2A4A'); sk.addColorStop(0.62, '#2E6FA8'); sk.addColorStop(1, '#9CC9EE');
    g.fillStyle = sk; g.fillRect(0, 0, w, h);
    const Ut = P.U + st.u, dist = U0dist(t);
    /* height window: camera follows; vertical scale chosen from the flown path */
    const cx = w * 0.62, cy = h * 0.5, hist = S.win === 'sp' ? 12 : 120, pxm = (w * 0.58) / (P.U * hist);
    let maxDh = 1; for (const p of RUN) { if (p.t > t) break; if (p.t >= t - hist) maxDh = Math.max(maxDh, Math.abs(p.h - st.h)); }
    const vex = Math.max(1, Math.min(200, Math.floor((h * 0.34) / (maxDh * pxm)))); const vexN = vex >= 10 ? Math.floor(vex / 5) * 5 : vex;
    /* horizon band moves with height */
    const hy = h * 0.9 + Math.max(-h * 0.25, Math.min(h * 0.3, st.h * pxm * vexN * 0.15));
    g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(0, hy, w, h - hy);
    g.strokeStyle = 'rgba(255,255,255,.28)'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, hy); g.lineTo(w, hy); g.stroke();
    /* clouds drift past at the flight speed */
    clouds.forEach(c => { const x = ((c.x * w * 1.6 - dist * pxm * c.d * 0.35) % (w * 1.6) + w * 1.6) % (w * 1.6) - w * 0.3, y = c.y * h + st.h * pxm * vexN * 0.08 * c.d;
      g.fillStyle = `rgba(255,255,255,${0.10 + 0.12 * c.d})`; g.beginPath(); g.ellipse(x, y, 46 * c.s, 11 * c.s, 0, 0, 7); g.ellipse(x + 22 * c.s, y - 6 * c.s, 26 * c.s, 9 * c.s, 0, 0, 7); g.fill(); });
    /* flown path */
    g.strokeStyle = 'rgba(125,227,195,.9)'; g.lineWidth = 2.2; g.beginPath(); let k = 0;
    for (const p of RUN) { if (p.t > t) break; if (p.t < t - hist) continue; const x = cx - (dist - U0dist(p.t)) * pxm, y = cy - (p.h - st.h) * pxm * vexN; k++ ? g.lineTo(x, y) : g.moveTo(x, y); }
    g.lineTo(cx, cy); g.stroke();
    /* trim reference line and attitude */
    g.strokeStyle = 'rgba(255,255,255,.35)'; g.setLineDash([6, 6]); g.beginPath(); g.moveTo(cx - 150, cy); g.lineTo(cx + 170, cy); g.stroke(); g.setLineDash([]);
    const L = Math.min(230, w * 0.27);
    g.save(); g.translate(cx, cy); g.rotate(-theta * D2R);
    g.shadowColor = 'rgba(0,0,0,.25)'; g.shadowBlur = 16; g.shadowOffsetY = 6; plane(g, S.ac, L, st.de); g.shadowColor = 'transparent';
    g.restore();
    /* velocity vector and alpha arc */
    g.save(); g.translate(cx, cy);
    const vl = L * 0.75; g.strokeStyle = '#FFD666'; g.fillStyle = '#FFD666'; g.lineWidth = 2;
    const vx = Math.cos(-gam * D2R) * vl, vy = Math.sin(-gam * D2R) * vl;
    g.beginPath(); g.moveTo(0, 0); g.lineTo(vx, vy); g.stroke();
    g.beginPath(); g.moveTo(vx, vy); g.lineTo(vx - 9 * Math.cos(-gam * D2R - 0.4), vy - 9 * Math.sin(-gam * D2R - 0.4)); g.lineTo(vx - 9 * Math.cos(-gam * D2R + 0.4), vy - 9 * Math.sin(-gam * D2R + 0.4)); g.closePath(); g.fill();
    g.font = FONT(12); g.fillText('flight path', vx + 8, vy + 4);
    g.strokeStyle = 'rgba(255,214,102,.8)'; g.lineWidth = 1.5; g.beginPath(); g.arc(0, 0, vl * 0.55, Math.min(-gam, -theta) * D2R, Math.max(-gam, -theta) * D2R); g.stroke();
    g.restore();
    /* hud */
    const flags = [];
    flags.push(`<span class="k">t ${n(t, 1)} s${S.win === 'ph' ? ' · 20× speed' : ''}</span>`);
    flags.push(`<span>θ ${n(st.th, 2)}°</span><span>α ${n(st.a, 2)}°</span><span>q ${n(st.q, 2)} °/s</span><span>ΔV ${n(st.u, 2)} m/s</span><span>Δh ${n(st.h, 1)} m</span>`);
    if (st.de) flags.push(`<span style="background:rgba(232,130,111,.9);color:#fff">Elevator ${n(-st.de, 2)}° up</span>`);
    $('hud').innerHTML = flags.join('');
    $('note').textContent = `Angles drawn ×${EX} · height ×${vexN}`;
    $('msg').style.display = RUN.diverged && t >= RUN[RUN.length - 1].t - 0.05 ? 'block' : 'none';
    $('msg').textContent = 'The motion diverged: with the CG behind the neutral point the aircraft pitches away. Move the CG forward.';
  }
  function U0dist(t) { return P.U * t; }

  /* ---------- play ---------- */
  let raf = 0;
  function play() {
    cancelAnimationFrame(raf); simT = 0; playing = true; t0 = performance.now(); $('go').textContent = 'Flying…';
    const speed = S.win === 'sp' ? 1 : 20, end = RUN[RUN.length - 1].t;
    const frame = now => {
      simT = Math.min(end, (now - t0) / 1000 * speed);
      drawSky(); drawResp();
      if (simT < end) raf = requestAnimationFrame(frame); else { playing = false; $('go').textContent = 'Fly again'; }
    };
    raf = requestAnimationFrame(frame);
  }
  function showEnd() { cancelAnimationFrame(raf); playing = false; simT = RUN[RUN.length - 1].t; drawSky(); drawResp(); $('go').textContent = 'Fly it'; }

  /* ---------- wiring ---------- */
  const slide = (id, key, f) => $(id).addEventListener('input', e => { S[key] = parseFloat(e.target.value); if (f) f(); solve(); showEnd(); });
  slide('sm', 'sm'); slide('U', 'U'); slide('h', 'h'); slide('mq', 'mq'); slide('mm', 'mm'); slide('amp', 'amp');
  $('ac').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; defaults(b.dataset.v); toControls(); solve(); play(); });
  $('inp').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; S.inp = b.dataset.v; seg('inp', S.inp); solve(); play(); });
  $('win').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; S.win = b.dataset.v; seg('win', S.win); solve(); play(); });
  $('go').addEventListener('click', () => { solve(); play(); });
  $('reset').addEventListener('click', () => { defaults(S.ac); S.amp = 1; toControls(); solve(); play(); });
  $('link').addEventListener('click', () => {
    const q = new URLSearchParams({ ac: S.ac, sm: S.sm, U: S.U, h: S.h, mq: S.mq, mm: S.mm, amp: S.amp, in: S.inp, w: S.win });
    const u = location.origin + location.pathname + '?' + q.toString();
    navigator.clipboard && navigator.clipboard.writeText(u).then(() => { window.VyadhFX && VyadhFX.toast ? VyadhFX.toast('Link copied') : ($('link').textContent = 'Link copied'); });
  });
  document.querySelectorAll('[data-try]').forEach(b => b.addEventListener('click', () => {
    const k = b.dataset.try;
    if (k === 'aft') { defaults('light'); S.sm = -0.04; S.inp = 'pulse'; S.win = 'sp'; }
    if (k === 'phug') { defaults('jet'); S.inp = 'pulse'; S.win = 'ph'; S.amp = 1.5; }
    if (k === 'high') { defaults('jet'); S.h = 15000; S.inp = 'doublet'; S.win = 'sp'; }
    if (k === 'tail') { defaults('trainer'); S.mq = 0.2; S.inp = 'doublet'; S.win = 'sp'; }
    toControls(); solve(); document.querySelector('.stage').scrollIntoView({ behavior: 'smooth', block: 'center' }); setTimeout(play, 400);
  }));
  let rz = 0; window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { drawSky(); drawResp(); drawLocus(); }, 120); });

  /* ---------- lab record (see labrecord.js) ---------- */
  window.LabRecordData = function () {
    if (!B) return null;
    const p = P, a = F.isa(S.h), d = B.d, sp = MO.sp, ph = MO.ph, nm = preset().name.split(',')[0];
    const fig = (cv, cap, mw) => ({ src: cv.toDataURL('image/png'), fmt: 'PNG', w: cv.width, h: cv.height, caption: cap, maxW: mw });
    const ev = MO.eig.map((e, i) => [i < 2 ? 'Short period' : 'Phugoid', n(e[0], 5), n(e[1], 5)]);
    const sweep = [0.30, 0.20, 0.10, 0.05, 0.02, 0, -0.02].map(sm => { const q = Object.assign({}, p, { Cma: -p.CLa * sm }), m = F.modes(F.build(q).A).sp;
      return [n(sm * 100, 0) + '%', n(-p.CLa * sm, 3), m.osc ? n(m.wn, 3) : '–', m.osc ? n(m.zeta, 3) : '–', m.osc ? (m.re < 0 ? 'Oscillatory, decays' : 'Oscillatory, grows') : (m.unstable ? 'Divergent' : 'Two real roots, decays')]; });
    const T = `${nm}: longitudinal modes at ${n(p.U, 0)} m/s`;
    return { page: 'flight-dynamics-lab.html', file: `Lab record - ${T}`, short: `${T}`,
      title: `Longitudinal dynamic stability of a ${nm.toLowerCase()}: short-period and phugoid modes`,
      aim: `To find the longitudinal modes of a ${nm.toLowerCase()} in cruise from its stability derivatives, to compare the exact eigenvalues with the short-period and phugoid approximations, and to study how the centre of gravity position changes the short-period mode.`,
      apparatus: ['Vyadh flight dynamics lab: four-state small-disturbance longitudinal model in stability axes, exact eigenvalues and fourth-order Runge–Kutta time simulation',
        `Aircraft: ${preset().name}; mass ${n(p.m, 0)} kg, I_{yy} = ${n(p.Iyy, 0)} kg·m², S = ${n(p.S, 3)} m², c̄ = ${n(p.c, 3)} m`,
        `Flight condition: U = ${n(p.U, 2)} m/s at ${n(S.h, 0)} m (ISA: ρ = ${n(a.rho, 4)} kg/m³, a = ${n(a.a, 1)} m/s, Mach ${n(B.M, 3)})`,
        `Non-dimensional derivatives (per rad): C_{Lα} = ${n(p.CLa, 3)}, C_{mα} = ${n(p.Cma, 3)}, C_{mq} = ${n(p.Cmq, 2)}, C_{mα̇} = ${n(p.Cmad, 2)}, C_{Lδe} = ${n(p.CLde, 3)}, C_{mδe} = ${n(p.Cmde, 3)}, C_{D} = ${n(p.CD1, 4)}`],
      theory: ['For small disturbances about steady level flight, the longitudinal motion is described by the change in forward speed u, the vertical velocity w, the pitch rate q and the pitch angle θ. In state-space form:',
        { f: 'ẋ = A x + B δ_{e},   x = [u  w  q  θ]^{T}' },
        'The matrix A contains the dimensional stability derivatives:',
        { f: 'X_{u} = −q̄S(C_{Du} + 2C_{D})/(mU),   Z_{w} = −q̄S(C_{Lα} + C_{D})/(mU),   M_{q} = q̄Sc̄^{2}C_{mq}/(2I_{yy}U)' },
        'The free motion is a sum of terms e^{λt}, where λ are the eigenvalues of A, the roots of det(λI − A) = 0. For a conventional aircraft they form two complex pairs: a fast, well-damped short-period oscillation and a slow, lightly damped phugoid. For a complex pair λ = n ± jω:',
        { f: 'ω_{n} = √(n^{2} + ω^{2}),   ζ = −n/ω_{n},   T = 2π/ω,   t_{1/2} = 0.693/|n|' },
        'Holding the forward speed constant gives the short-period approximation, and holding the angle of attack constant gives the phugoid approximation (Lanchester):',
        { f: 'ω_{n,sp}^{2} = Z_{α}M_{q}/U − M_{α},   2ζ_{sp}ω_{n,sp} = −(M_{q} + M_{α̇} + Z_{α}/U)' },
        { f: 'ω_{n,ph} = √2 g/U,   ζ_{ph} = 1/(√2 L/D)' },
        'The static margin is the distance between the centre of gravity and the neutral point as a fraction of the mean chord; C_{mα} = −C_{Lα} × static margin. MIL-F-8785C requires a short-period damping ratio between 0.30 and 2.0 for Level 1 handling in cruise.'],
      procedure: ['Open the flight dynamics lab at vyadhaerospace.online/flight-dynamics-lab.html.', `Select the ${nm.toLowerCase()} and set the airspeed to ${n(p.U, 1)} m/s, the altitude to ${n(S.h, 0)} m and the static margin to ${n(S.sm * 100, 1)}% MAC.`,
        'Record the trim angle of attack, elevator angle and dimensional derivatives.', 'Record the four eigenvalues and the mode properties, and compare them with the approximations.',
        `Apply a ${S.amp}° elevator ${S.inp} and record the response of θ, α, speed and height.`, 'Move the CG aft in steps and record the short-period mode at each step.'],
      observations: [
        { caption: 'Eigenvalues of the system matrix', head: ['Mode', 'Real part (1/s)', 'Imaginary part (rad/s)'], widths: [1.4, 1, 1], left: [0], rows: ev },
        { caption: 'Mode properties: exact and approximate', head: ['Quantity', 'Exact', 'Approximation'], widths: [1.6, 1, 1], left: [0],
          rows: [['Short-period ω_{n} (rad/s)', sp.osc ? n(sp.wn, 3) : '–', n(AP.wsp, 3)], ['Short-period ζ', sp.osc ? n(sp.zeta, 3) : '–', n(AP.zsp, 3)], ['Phugoid ω_{n} (rad/s)', ph.osc ? n(ph.wn, 4) : '–', n(AP.lanchester, 4)], ['Phugoid ζ', ph.osc ? n(ph.zeta, 4) : '–', n(AP.zph, 4)], ['Phugoid period (s)', ph.osc ? n(ph.T, 1) : '–', n(2 * Math.PI / AP.lanchester, 1)]] },
        { caption: 'Effect of the centre of gravity on the short-period mode', head: ['Static margin', 'C_{mα}', 'ω_{n} (rad/s)', 'ζ', 'Motion'], widths: [1, 0.9, 0.9, 0.8, 1.6], left: [4], rows: sweep }],
      figures: [fig($('resp'), `Response to a ${S.amp}° elevator ${S.inp}`, 150), fig($('loc'), 'Root locus as the centre of gravity moves aft', 150)],
      calc: [`Dynamic pressure: q̄ = ½ρU² = ½ × ${n(a.rho, 4)} × ${n(p.U, 2)}² = ${n(B.qbar, 1)} Pa.`,
        `Trim lift coefficient: C_{L} = mg/(q̄S) = ${n(p.m, 0)} × 9.807/(${n(B.qbar, 1)} × ${n(p.S, 3)}) = ${n(B.CL1, 4)}.`,
        `Z_{w} = ${n(d.Zw, 4)} 1/s, M_{w} = ${n(d.Mw, 4)} 1/(m·s), M_{q} = ${n(d.Mq, 4)} 1/s, M_{ẇ} = ${n(d.Mwd, 5)} 1/m.`,
        `Short-period approximation: ω_{n} = ${n(AP.wsp, 3)} rad/s, ζ = ${n(AP.zsp, 3)}.`,
        `Lanchester phugoid: ω_{n} = √2 × 9.807/${n(p.U, 2)} = ${n(AP.lanchester, 4)} rad/s, period ${n(2 * Math.PI / AP.lanchester, 1)} s.`],
      result: [sp.osc ? `Short-period mode: ω_{n} = ${n(sp.wn, 3)} rad/s, ζ = ${n(sp.zeta, 3)}, period ${n(sp.T, 2)} s (Level ${LV.sp <= 3 ? LV.sp : '4'} in cruise).` : 'Short-period mode: non-oscillatory.',
        ph.osc ? `Phugoid mode: ω_{n} = ${n(ph.wn, 4)} rad/s, ζ = ${n(ph.zeta, 4)}, period ${n(ph.T, 1)} s.` : 'Phugoid mode: non-oscillatory.',
        `Trim: α = ${n(B.aTrim, 2)}°, δ_{e} = ${n(B.deTrim, 2)}°.`],
      conclusion: [`The aircraft is ${S.sm > 0 ? 'statically stable with a static margin of ' + n(S.sm * 100, 1) + '% MAC' : 'statically unstable'}. The short-period approximation agrees with the exact result within ${sp.osc && AP.wsp ? n(Math.abs(AP.wsp - sp.wn) / sp.wn * 100, 1) : '–'}% in frequency, while the Lanchester phugoid is less accurate because it ignores the speed dependence of the forces. Moving the CG aft lowers the short-period frequency until the roots become real and one of them crosses into the right half-plane at the neutral point.`],
      errors: ['The model is linear: it holds only for small disturbances from trim.', 'The non-dimensional coefficients are held constant when speed and altitude change; real coefficients vary with Mach number and Reynolds number.', 'Thrust is constant and the lateral-directional motion is not modelled.'],
      viva: [['What are the two longitudinal modes?', 'The short period, a fast, well-damped pitch oscillation at nearly constant speed, and the phugoid, a slow, lightly damped exchange of height and speed at nearly constant angle of attack.'],
        ['What is the neutral point?', 'The CG position at which the pitching moment does not change with angle of attack. With the CG ahead of it the aircraft is statically stable.'],
        ['Why is the phugoid lightly damped?', 'Its damping comes from drag, and an efficient aircraft has little drag compared with its lift.'],
        ['What happens to the short-period mode as the CG moves aft?', 'C_{mα} becomes less negative, so the frequency falls; the roots meet on the real axis and one becomes positive when the CG passes the neutral point.'],
        ['What does C_{mq} represent?', 'Pitch damping: the moment that opposes pitch rate, mostly produced by the horizontal tail.']] };
  };

  /* ---------- start ---------- */
  toControls(); solve();
  const io = 'IntersectionObserver' in window ? new IntersectionObserver(es => { if (es[0].isIntersecting) { io.disconnect(); setTimeout(play, 300); } }, { threshold: 0.4 }) : null;
  if (io && !matchMedia('(prefers-reduced-motion: reduce)').matches) io.observe($('sky')); else showEnd();
})();
