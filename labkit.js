/* Vyadh lab kit (window.VLK): the university-experiment section shared by the labs.
   A lab page registers its experiments with VLK.lab({...}); the kit builds the bench, the controls, the instrument view,
   the observation table (calculated columns hidden until the student has worked them out), the answer check, the graphs,
   the results, the experiment sheet, viva questions, the theory checks and the lab record.
   Every roll number gets its own specimen and its own instrument scatter: the same roll number always gives the same
   readings, so a teacher can regenerate any student's table. Nothing is sent anywhere; it all runs in the browser. */
(function (G) {
'use strict';
const VLK = G.VLK = G.VLK || {};
const labs = VLK.labs = VLK.labs || [];

/* ---------------- numbers and seeded randomness ---------------- */
function h32(s) { let h = 2166136261 >>> 0; s = String(s); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h; }
function rng(seed) { let a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function gauss(key) { const r = rng(h32(key)); const u = r() || 1e-12, v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
const norm = roll => String(roll == null ? '' : roll).trim().toUpperCase().replace(/\s+/g, '') || 'DEMO';
/* an instrument reading: true value + scatter, rounded to the instrument's resolution */
const read = (v, sd, res, key) => { const x = v + sd * gauss(key); return res ? Math.round(x / res) * res : x; };
const fix = (v, d) => +(+v).toFixed(d);
const num = (v, d) => v == null || !isFinite(v) ? '–' : (v < 0 ? '−' : '') + Math.abs(v).toFixed(d);
const sig = (v, n) => v == null || !isFinite(v) ? '–' : num(v, Math.max(0, n - 1 - Math.floor(Math.log10(Math.abs(v) || 1))));
/* least squares: y = m x + c, and through the origin */
function lsq(P) { const n = P.length; let sx = 0, sy = 0, sxx = 0, sxy = 0, syy = 0; P.forEach(([x, y]) => { sx += x; sy += y; sxx += x * x; sxy += x * y; syy += y * y; });
  const d = n * sxx - sx * sx, m = d ? (n * sxy - sx * sy) / d : 0, c = (sy - m * sx) / (n || 1); const st = syy - sy * sy / (n || 1); let se = 0; P.forEach(([x, y]) => se += (y - m * x - c) ** 2);
  return { m, c, r2: st > 0 ? 1 - se / st : 1 }; }
function lsq0(P) { let sxx = 0, sxy = 0; P.forEach(([x, y]) => { sxx += x * x; sxy += x * y; }); return sxx ? sxy / sxx : 0; }
function trapz(P) { let s = 0; for (let i = 1; i < P.length; i++) s += (P[i][0] - P[i - 1][0]) * (P[i][1] + P[i - 1][1]) / 2; return s; }
Object.assign(VLK, { h32, rng, gauss, norm, read, fix, num, sig, lsq, lsq0, trapz });
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const SUB = t => String(t).replace(/([A-Za-zΔσεγτδφαθμΓηρνωζβΘΦ∞])_\{([^}]+)\}/g, '$1<sub>$2</sub>').replace(/([A-Za-zΔσεγτδφαθμΓηρνωζβΘΦ∞])_([A-Za-z0-9∞,]+)/g, '$1<sub>$2</sub>');
const PLAIN = t => typeof t === 'string' ? t.replace(/_\{([^}]+)\}/g, '$1').replace(/([A-Za-zΔσεγτδφαθμΓηρνωζβΘΦ∞])_([A-Za-z0-9∞,]+)/g, '$1$2') : t;
VLK.SUB = SUB; VLK.PLAIN = PLAIN;

const FX = () => G.VLabFX || null, snd = (n, d) => { const F = FX(); if (F) F.sound.play(n, d); };
VLK.lab = function (spec) { labs.push(spec); if (typeof document !== 'undefined') { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => mount(spec)); else mount(spec); } };

/* ---------------- graphs ---------------- */
const COL = VLK.COL = { you: '#1F6FB8', you2: '#7DB8F0', th: '#8796A8', pub: '#C0392B', mdl: '#1E8E5A', amb: '#B7791F', vio: '#7B4FB8', grid: 'rgba(50,54,59,.08)', ax: '#4E6277' };
function nice(a, b, n) { const st0 = (b - a) / n || 1, p = Math.pow(10, Math.floor(Math.log10(Math.abs(st0)))), f = st0 / p; return (f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10) * p; }
function autoRange(o) { const pts = o.s.flatMap(s => s.p || []).filter(q => isFinite(q[0]) && isFinite(q[1])); if (!pts.length) return { xr: o.xr || [0, 1], yr: o.yr || [0, 1] };
  const pad = (a, b, z) => { if (z) { a = Math.min(0, a); b = Math.max(0, b); } const d = (b - a) || Math.abs(b) || 1; return [a - (z && a === 0 ? 0 : 0.06 * d), b + 0.08 * d]; };
  return { xr: o.xr || pad(Math.min(...pts.map(q => q[0])), Math.max(...pts.map(q => q[0])), o.x0), yr: o.yr || pad(Math.min(...pts.map(q => q[1])), Math.max(...pts.map(q => q[1])), o.y0) }; }
function plot(cv, o) {
  const g = cv.getContext('2d'), W = cv.width, H = cv.height, L = 82, R = 18, Tp = 16, Bm = 62, pw = W - L - R, ph = H - Tp - Bm, rg = autoRange(o);
  g.clearRect(0, 0, W, H); g.font = '15px Archivo, system-ui, sans-serif'; g.textBaseline = 'middle';
  const [x0, x1] = rg.xr, [y0, y1] = rg.yr, lx = !!o.logx, ly = !!o.logy, X = x => L + ((lx ? Math.log10(x) : x) - (lx ? Math.log10(x0) : x0)) / ((lx ? Math.log10(x1) : x1) - (lx ? Math.log10(x0) : x0)) * pw, Y = y => Tp + ph - ((ly ? Math.log10(y) : y) - (ly ? Math.log10(y0) : y0)) / ((ly ? Math.log10(y1) : y1) - (ly ? Math.log10(y0) : y0)) * ph;
  const sx = o.xs || nice(x0, x1, 6), sy = o.ys || nice(y0, y1, 6), lab = v => (+v.toPrecision(6)).toString().replace('-', '−');
  g.strokeStyle = COL.grid; g.lineWidth = 1; g.fillStyle = COL.ax;
  if (lx) { for (let e = Math.floor(Math.log10(x0)); e <= Math.ceil(Math.log10(x1)); e++) for (const k of [1, 2, 5]) { const x = k * 10 ** e; if (x < x0 * 0.999 || x > x1 * 1.001) continue; g.beginPath(); g.moveTo(X(x), Tp); g.lineTo(X(x), Tp + ph); g.stroke(); g.textAlign = 'center'; g.fillText(lab(x), X(x), Tp + ph + 18); } }
  else for (let x = Math.ceil(x0 / sx - 1e-9) * sx; x <= x1 + 1e-9; x += sx) { g.beginPath(); g.moveTo(X(x), Tp); g.lineTo(X(x), Tp + ph); g.stroke(); g.textAlign = 'center'; g.fillText(lab(x), X(x), Tp + ph + 18); }
  if (ly) { for (let e = Math.floor(Math.log10(y0)); e <= Math.ceil(Math.log10(y1)); e++) for (const k of [1, 2, 5]) { const y = k * 10 ** e; if (y < y0 * 0.999 || y > y1 * 1.001) continue; g.beginPath(); g.moveTo(L, Y(y)); g.lineTo(L + pw, Y(y)); g.stroke(); g.textAlign = 'right'; g.fillText(lab(y), L - 8, Y(y)); } }
  else for (let y = Math.ceil(y0 / sy - 1e-9) * sy; y <= y1 + 1e-9; y += sy) { g.beginPath(); g.moveTo(L, Y(y)); g.lineTo(L + pw, Y(y)); g.stroke(); g.textAlign = 'right'; g.fillText(lab(y), L - 8, Y(y)); }
  if (o.zero && y0 < 0 && y1 > 0) { g.strokeStyle = 'rgba(50,54,59,.3)'; g.beginPath(); g.moveTo(L, Y(0)); g.lineTo(L + pw, Y(0)); g.stroke(); }
  if (o.zx && x0 < 0 && x1 > 0) { g.strokeStyle = 'rgba(50,54,59,.3)'; g.beginPath(); g.moveTo(X(0), Tp); g.lineTo(X(0), Tp + ph); g.stroke(); }
  g.strokeStyle = 'rgba(50,54,59,.35)'; g.strokeRect(L, Tp, pw, ph); g.fillStyle = COL.ax; g.textAlign = 'center'; g.fillText(PLAIN(o.xl || ''), L + pw / 2, H - 14);
  g.save(); g.translate(18, Tp + ph / 2); g.rotate(-Math.PI / 2); g.fillText(PLAIN(o.yl || ''), 0, 0); g.restore();
  g.save(); g.beginPath(); g.rect(L, Tp, pw * (o.reveal == null ? 1 : Math.max(0.001, o.reveal)), ph); g.clip();
  for (const s of o.s) { if (!s.p || !s.p.length) continue; g.strokeStyle = s.c; g.fillStyle = s.c; g.lineWidth = s.w || 2; g.setLineDash(s.dash || []);
    if (s.k === 'line') { g.beginPath(); let pen = false; s.p.forEach(q => { if (!isFinite(q[0]) || !isFinite(q[1])) { pen = false; return; } pen ? g.lineTo(X(q[0]), Y(q[1])) : g.moveTo(X(q[0]), Y(q[1])); pen = true; }); g.stroke(); }
    else s.p.forEach(q => { if (!isFinite(q[0]) || !isFinite(q[1])) return; const px = X(q[0]), py = Y(q[1]); g.beginPath(); if (s.k === 'sq') g.rect(px - 4.5, py - 4.5, 9, 9); else if (s.k === 'tri') { g.moveTo(px, py - 6); g.lineTo(px + 5.5, py + 4); g.lineTo(px - 5.5, py + 4); g.closePath(); } else g.arc(px, py, 4.5, 0, 2 * Math.PI); if (s.k === 'o') { g.lineWidth = 1.6; g.stroke(); } else g.fill(); });
    g.setLineDash([]); }
  (o.marks || []).forEach(m => { g.fillStyle = m.c || COL.pub; g.font = '13px Archivo, system-ui, sans-serif'; g.textAlign = m.align || 'left'; g.fillText(PLAIN(m.t), X(m.x) + (m.dx || 6), Y(m.y) + (m.dy || -10)); });
  g.restore();
  const items = o.s.filter(s => s.lab); g.font = '14px Archivo, system-ui, sans-serif'; g.textAlign = 'left';
  const lw = Math.max(0, ...items.map(s => g.measureText(PLAIN(s.lab)).width)) + 40; const lx0 = o.legR ? L + pw - lw - 4 : L + 10, ly0 = o.legB ? Tp + ph - 14 - (items.length - 1) * 21 : Tp + 14;
  if (items.length) { g.fillStyle = 'rgba(255,255,255,.9)'; g.fillRect(lx0 - 6, ly0 - 12, lw, items.length * 21 + 4); }
  items.forEach((s, i) => { const y = ly0 + i * 21; g.strokeStyle = s.c; g.fillStyle = s.c; g.lineWidth = s.w || 2; g.setLineDash(s.dash || []);
    if (s.k === 'line') { g.beginPath(); g.moveTo(lx0, y); g.lineTo(lx0 + 24, y); g.stroke(); } else { g.beginPath(); if (s.k === 'sq') g.rect(lx0 + 7, y - 4.5, 9, 9); else if (s.k === 'tri') { g.moveTo(lx0 + 12, y - 6); g.lineTo(lx0 + 17.5, y + 4); g.lineTo(lx0 + 6.5, y + 4); g.closePath(); } else g.arc(lx0 + 12, y, 4.5, 0, 2 * Math.PI); if (s.k === 'o') { g.lineWidth = 1.6; g.stroke(); } else g.fill(); }
    g.setLineDash([]); g.fillStyle = COL.ax; g.fillText(PLAIN(s.lab), lx0 + 32, y); });
}
VLK.plot = plot;

/* ---------------- instrument drawing helpers for the rig canvas ---------------- */
function kit(g, MOB) {
  const F = n => (MOB ? Math.round(n * 1.45) : n) + 'px Archivo, system-ui, sans-serif';
  return {
    F,
    bg(W, H) { const b = g.createLinearGradient(0, 0, 0, H); b.addColorStop(0, '#1F2226'); b.addColorStop(1, '#151719'); g.fillStyle = b; g.fillRect(0, 0, W, H); },
    text(t, x, y, o = {}) { g.font = F(o.size || 14); g.fillStyle = o.c || '#9FB6CC'; g.textAlign = o.align || 'left'; g.textBaseline = 'alphabetic'; g.fillText(PLAIN(t), x, y); },
    /* dial gauge face: one revolution = 1 unit (mm), 100 divisions */
    dial(x, y, r, val, label) {
      g.save(); g.translate(x, y); const grd = g.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r); grd.addColorStop(0, '#FFFFFF'); grd.addColorStop(1, '#DCE4EC');
      g.fillStyle = '#3A3F46'; g.beginPath(); g.arc(0, 0, r + 6, 0, 7); g.fill(); g.fillStyle = grd; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill();
      g.strokeStyle = '#3A3F46'; for (let i = 0; i < 100; i++) { const a = i / 100 * 2 * Math.PI - Math.PI / 2, l = i % 10 === 0 ? 0.16 : i % 5 === 0 ? 0.11 : 0.07; g.lineWidth = i % 10 === 0 ? 1.6 : 0.8; g.beginPath(); g.moveTo(Math.cos(a) * r * 0.92, Math.sin(a) * r * 0.92); g.lineTo(Math.cos(a) * r * (0.92 - l), Math.sin(a) * r * (0.92 - l)); g.stroke(); }
      g.fillStyle = '#3A3F46'; g.font = F(r > 40 ? 11 : 9); g.textAlign = 'center'; g.textBaseline = 'middle'; for (let i = 0; i < 10; i++) { const a = i / 10 * 2 * Math.PI - Math.PI / 2; g.fillText(i * 10, Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62); }
      const a = ((val % 1) + 1) % 1 * 2 * Math.PI - Math.PI / 2; g.strokeStyle = '#C0392B'; g.lineWidth = 2.2; g.beginPath(); g.moveTo(-Math.cos(a) * r * 0.15, -Math.sin(a) * r * 0.15); g.lineTo(Math.cos(a) * r * 0.86, Math.sin(a) * r * 0.86); g.stroke();
      g.fillStyle = '#C0392B'; g.beginPath(); g.arc(0, 0, 3.5, 0, 7); g.fill(); g.restore();
      if (label) { g.textBaseline = 'alphabetic'; g.fillStyle = '#C9D8E6'; g.font = F(14); g.textAlign = 'center'; g.fillText(PLAIN(label), x, y + r + 26); }
    },
    /* seven-segment style readout */
    lcd(x, y, w, txt, label, o = {}) { const h = o.h || 40; g.fillStyle = '#031109'; g.strokeStyle = '#1E3A2A'; g.lineWidth = 1; g.fillRect(x, y, w, h); g.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
      g.fillStyle = o.c || '#8CF5B8'; g.font = (MOB ? 26 : 21) + 'px Consolas, Menlo, monospace'; g.textAlign = 'right'; g.textBaseline = 'middle'; g.fillText(txt, x + w - 10, y + h / 2 + 1);
      if (label) { g.fillStyle = '#7F9BB6'; g.font = F(13); g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillText(PLAIN(label), x, y - 8); } },
    /* analog needle meter (half dial) */
    meter(x, y, r, v, v0, v1, label, unit) { g.save(); g.translate(x, y); g.fillStyle = '#E8EEF4'; g.beginPath(); g.arc(0, 0, r, Math.PI, 0); g.closePath(); g.fill(); g.strokeStyle = '#3A3F46'; g.lineWidth = 3; g.stroke();
      for (let i = 0; i <= 10; i++) { const a = Math.PI + i / 10 * Math.PI; g.lineWidth = i % 5 ? 1 : 2; g.beginPath(); g.moveTo(Math.cos(a) * r * 0.9, Math.sin(a) * r * 0.9); g.lineTo(Math.cos(a) * r * (i % 5 ? 0.8 : 0.74), Math.sin(a) * r * (i % 5 ? 0.8 : 0.74)); g.stroke(); }
      g.fillStyle = '#3A3F46'; g.font = F(10); g.textAlign = 'center'; g.textBaseline = 'middle'; [0, 5, 10].forEach(i => { const a = Math.PI + i / 10 * Math.PI; g.fillText(sig(v0 + (v1 - v0) * i / 10, 2), Math.cos(a) * r * 0.58, Math.sin(a) * r * 0.58); });
      const f = Math.max(0, Math.min(1, (v - v0) / (v1 - v0))), a = Math.PI + f * Math.PI; g.strokeStyle = '#C0392B'; g.lineWidth = 2.2; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * r * 0.86, Math.sin(a) * r * 0.86); g.stroke(); g.restore();
      if (label) { g.fillStyle = '#C9D8E6'; g.font = F(13); g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillText(PLAIN(label) + (unit ? ' (' + unit + ')' : ''), x, y + 22); } },
    /* a thermometer-style column, temperature colour */
    heat(t, t0, t1) { const f = Math.max(0, Math.min(1, (t - t0) / ((t1 - t0) || 1))); const st = [[30, 60, 120], [40, 120, 200], [60, 190, 160], [240, 200, 80], [235, 110, 50], [200, 40, 40]];
      const k = f * (st.length - 1), i = Math.min(st.length - 2, Math.floor(k)), u = k - i, c = st[i].map((v, j) => Math.round(v + (st[i + 1][j] - v) * u)); return `rgb(${c[0]},${c[1]},${c[2]})`; },
    weights(x, y, n) { g.strokeStyle = '#B9C7D6'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 26); g.stroke(); for (let i = 0; i < n; i++) { g.fillStyle = i % 2 ? '#7F8C99' : '#95A3B1'; g.fillRect(x - 16, y + 28 + i * 9, 32, 8); } g.fillStyle = '#B9C7D6'; g.fillRect(x - 18, y + 28 + n * 9, 36, 4); },
    g
  };
}

/* ---------------- styles (injected once) ---------------- */
const CSS = `.lk{margin-top:30px}.lk .lkh{display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:10px 20px;margin-bottom:12px}
.lk .lkh h2{font-size:24px;font-weight:500;margin:0}.lk .lkh p{font-size:14.5px;color:var(--mute);margin:4px 0 0;max-width:760px;line-height:1.55}
.lk .bench{display:grid;grid-template-columns:minmax(0,280px) minmax(0,1fr);gap:16px;align-items:center;background:#1C2026;border:1px solid var(--line);border-radius:14px;padding:14px 18px;margin-bottom:14px}
.lk .bench label{display:grid;gap:5px;font-size:12.5px;color:var(--mute)}
.lk .bench input{font:inherit;font-size:15px;padding:8px 11px;border:1px solid var(--line2);border-radius:9px;letter-spacing:.02em;text-transform:uppercase}.lk .bench input::placeholder{text-transform:none}
.lk .bench input:focus{outline:2px solid var(--accent);outline-offset:1px}
.lk .cond{display:flex;flex-wrap:wrap;gap:6px 18px;font-size:13.5px;color:var(--mute)}.lk .cond b{color:var(--ink);font-weight:500;font-variant-numeric:tabular-nums}.lk .cond p{flex-basis:100%;margin:2px 0 0;font-size:12.5px;color:var(--dim)}
.lk .xt{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:8px;margin-bottom:14px}
.lk .xt button{font:inherit;text-align:left;background:#1C2026;border:1px solid var(--line);border-radius:12px;padding:9px 12px;cursor:pointer;color:var(--ink);transition:border-color .2s,box-shadow .2s}
.lk .xt button span{display:block;font-size:12px;color:var(--dim);margin-bottom:2px}.lk .xt button b{font-weight:500;font-size:14px;line-height:1.25;display:block}
.lk .xt button:hover{border-color:var(--accent)}.lk .xt button[aria-pressed=true]{border-color:var(--accent);box-shadow:inset 0 0 0 1px var(--accent)}.lk .xt button[aria-pressed=true] span{color:var(--accent)}
.lk .lab{display:grid;grid-template-columns:290px minmax(0,1fr);gap:16px;align-items:start}
.lk .panel{background:#1C2026;border:1px solid var(--line);border-radius:14px;padding:16px 18px 12px}
.lk .panel h3{font-size:14px;font-weight:600;color:var(--mute);margin:12px 0 8px}.lk .panel h3:first-child{margin-top:2px}
.lk .sx{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px}.lk .sx button{font:inherit;font-size:13px;background:var(--bg);border:1px solid var(--line);border-radius:8px;padding:6px 10px;cursor:pointer;color:var(--mute)}
.lk .sx button[aria-pressed=true]{background:#1C2026;color:var(--ink);border-color:var(--accent);box-shadow:inset 0 0 0 1px var(--accent)}
.lk .sl{padding:9px 0 7px;border-top:1px solid var(--line)}.lk .sl label{display:flex;justify-content:space-between;align-items:baseline;font-size:14px;gap:10px}.lk .sl label b{font-variant-numeric:tabular-nums;font-weight:500;white-space:nowrap}
.lk .sl small,.lk .panel small.n{display:block;color:var(--dim);font-size:12px;line-height:1.45;margin-top:2px}.lk input[type=range]{width:100%;accent-color:var(--accent);margin-top:6px}
.lk .steps{display:flex;gap:6px;margin-top:6px}.lk .steps button{font:inherit;font-size:13px;flex:1;background:var(--bg);border:1px solid var(--line);border-radius:8px;padding:5px 0;cursor:pointer;color:var(--ink)}
.lk .muted{font-size:12.5px;color:var(--mute);line-height:1.5;margin:8px 0 4px}
.lk .stage{position:relative;border-radius:14px;overflow:hidden;background:#18191C;border:1px solid #292C31;box-shadow:0 30px 70px -40px rgba(232,163,61,0.5)}
.lk .tb{display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between;padding:10px 12px;background:#1E2124;border-bottom:1px solid #303339}
.lk .go{font:inherit;font-size:14px;font-weight:600;color:#1A1408;background:#E8A33D;border:0;border-radius:9px;padding:8px 18px;cursor:pointer;transition:background .2s,opacity .2s}.lk .go:hover{background:#F2B654}.lk .go:disabled{opacity:.5;cursor:progress}
.lk .vfd{display:flex;align-items:center;gap:12px;color:#BBB7B0;font-size:13px}.lk .vfd b{font-family:Consolas,Menlo,monospace;font-weight:400;font-size:17px;color:#8CF5B8;background:#031109;border:1px solid #14422A;border-radius:6px;padding:3px 9px;letter-spacing:.04em;font-variant-numeric:tabular-nums}
.lk .vfd i{font-style:normal;color:#918C83}.lk .st{font-size:13px;color:#BBB7B0}.lk .st.on{color:#F5C46A}
.lk canvas.vw{display:block;width:100%;height:auto}
.lk .hintbar{padding:8px 14px;background:#131417;color:#BBB7B0;font-size:13px;border-top:1px solid #303339;min-height:18px}
.lk .warn{list-style:none;padding:0;margin:10px 0 0}.lk .warn li{font-size:13.5px;padding:8px 12px;border-radius:10px;background:#362D1C;color:#E2BD83;margin-bottom:6px}
.lk .out{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:1px;background:var(--line);border:1px solid var(--line);border-radius:12px;overflow:hidden;margin-top:14px}.lk .out:empty{display:none}
.lk .out div{background:#1C2026;padding:12px 14px}.lk .out span{font-size:12.5px;color:var(--mute)}.lk .out b{display:block;font-weight:400;font-stretch:108%;font-size:21px;font-variant-numeric:tabular-nums;margin-top:2px}.lk .out small{color:var(--dim);font-size:12px;display:block;line-height:1.45}
.lk .two{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:16px;margin-top:16px}
.lk .card{background:#1C2026;border:1px solid var(--line);border-radius:12px;padding:16px 18px}.lk .card h3{font-size:16px;font-weight:500;margin:0 0 8px}.lk .card h3 small{font-size:12.5px;color:var(--dim);font-weight:400;margin-left:6px}
.lk .card canvas{width:100%;height:auto;display:block}.lk .card p.c{font-size:12.5px;color:var(--mute);margin-top:6px;line-height:1.5}
.lk .tw{max-height:470px;overflow:auto;border:1px solid var(--line);border-radius:10px}
.lk table.ob{width:100%;border-collapse:collapse;font-size:13px;font-variant-numeric:tabular-nums}.lk .ob th,.lk .ob td{padding:6px 8px;text-align:right;border-bottom:1px solid var(--line);white-space:nowrap}
.lk .ob th{font-weight:500;color:var(--mute);font-size:12px;position:sticky;top:0;background:#20252B;z-index:1}.lk .ob td:first-child,.lk .ob th:first-child{text-align:left}
.lk .ob tr.hl td{background:#362E1C}.lk .ob tr.hl td:first-child{box-shadow:inset 3px 0 0 var(--sun)}.lk .hid{color:var(--dim)}
.lk .runs{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 10px}.lk .runs:empty{display:none}.lk .runs button{font:inherit;font-size:12.5px;background:var(--bg);border:1px solid var(--line);border-radius:999px;padding:4px 11px;cursor:pointer;color:var(--mute)}
.lk .runs button[aria-pressed=true]{background:#20252B;border-color:var(--accent);color:var(--accent)}.lk .runs .x{color:var(--bad);border-color:transparent;background:none}
.lk .ask{display:grid;gap:10px}.lk .ask .q{display:grid;grid-template-columns:minmax(0,1fr) 120px 26px;gap:10px;align-items:center;font-size:14px}.lk .ask .q span small{display:block;color:var(--dim);font-size:12px}
.lk .ask input{font:inherit;font-size:14px;padding:7px 9px;border:1px solid var(--line2);border-radius:8px;width:100%;box-sizing:border-box;font-variant-numeric:tabular-nums}
.lk .ask .m{font-size:16px;text-align:center}.lk .ask .m.ok{color:var(--ok)}.lk .ask .m.bad{color:var(--bad)}
.lk .ask .fb{font-size:13px;line-height:1.5;color:var(--mute);background:var(--bg);border-radius:9px;padding:8px 11px}.lk .ask .fb:empty{display:none}
.lk .abtn{display:flex;gap:10px;flex-wrap:wrap;margin-top:4px}.lk .btn2{font:inherit;font-size:14px;color:var(--accent);background:#1C2026;border:1px solid var(--line2);border-radius:9px;padding:8px 14px;cursor:pointer}.lk .btn2:hover{border-color:var(--accent)}
.lk .lrp{display:flex;gap:14px;align-items:center;justify-content:space-between;background:#1C2026;border:1px solid var(--line);border-radius:12px;padding:14px 16px;margin-top:16px}.lk .lrp p{font-size:14px;color:var(--mute);margin:0}.lk .lrp b{color:var(--ink);font-weight:500}
.lk .sheet{margin-top:22px}.lk .sheet h3{font-size:20px;font-weight:500;margin:0 0 12px}.lk .sheet .g{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}
.lk .sheet .g>div{background:#1C2026;border:1px solid var(--line);border-radius:12px;padding:16px 18px}.lk .sheet h4{font-size:16px;font-weight:500;margin:0 0 6px}
.lk .sheet p,.lk .sheet li{color:var(--mute);font-size:15px;line-height:1.6}.lk .sheet ol,.lk .sheet ul{padding-left:20px;margin:0}
.lk .eq{font-family:"Cambria Math","STIX Two Math",Cambria,Georgia,serif;font-size:16px;color:var(--ink);background:var(--bg);border-radius:8px;padding:8px 12px;margin:8px 0;overflow-x:auto;white-space:nowrap}
.lk .viva{margin-top:18px}.lk .viva h3{font-size:20px;font-weight:500;margin:0 0 10px}.lk .viva details{background:#1C2026;border:1px solid var(--line);border-radius:12px;padding:12px 16px;margin-bottom:8px}
.lk .viva summary{cursor:pointer;font-size:15px;color:var(--ink)}.lk .viva details p{margin:8px 0 0;color:var(--mute);font-size:14.5px;line-height:1.6}
.lk .chk{margin-top:18px}.lk .chk h3{font-size:20px;font-weight:500;margin:0 0 6px}.lk .chk>p{color:var(--mute);font-size:14.5px;line-height:1.6;margin:0 0 10px;max-width:820px}
.lk .cmp{width:100%;border-collapse:collapse;font-size:14px;font-variant-numeric:tabular-nums}.lk .cmp th,.lk .cmp td{padding:8px 10px;border-bottom:1px solid var(--line);text-align:left;vertical-align:top}.lk .cmp th{font-weight:500;color:var(--mute);font-size:13px}
.lk .cmp td.n{text-align:right;white-space:nowrap}.lk .cmp .src{font-size:12.5px;color:var(--dim)}
@media (max-width:1040px){.lk .lab{grid-template-columns:minmax(0,1fr)}.lk .out{grid-template-columns:repeat(2,minmax(0,1fr))}.lk .two,.lk .sheet .g{grid-template-columns:minmax(0,1fr)}}
@media (max-width:640px){.lk .bench{grid-template-columns:minmax(0,1fr)}.lk .tb{padding:8px}.lk .vfd b{font-size:15px}.lk .out b{font-size:18px}.lk .lrp{flex-direction:column;align-items:flex-start}.lk .ask .q{grid-template-columns:minmax(0,1fr) 96px 22px}.lk .lkh h2{font-size:21px}}
.lk .lkh .gx{display:flex;gap:10px;align-items:center}.lk .stage .lkpg{position:absolute;left:0;bottom:0;height:3px;width:0;background:linear-gradient(90deg,#7DE3C3,#E8A33D);opacity:0}
.lk .tb .rt{display:flex;gap:8px;align-items:center}.lk .go:active,.lk .btn2:active,.lk .sx button:active,.lk .xt button:active{transform:scale(.97)}.lk .sx button{transition:border-color .2s,background .2s,color .2s}
.lk.swap .lab,.lk.swap .two,.lk.swap .sheet{animation:lkfade .32s ease both}@keyframes lkfade{from{opacity:.25;transform:translateY(6px)}to{opacity:1;transform:none}}
.lk .ask .m.ok,.lk .ask .m.bad{animation:lkpop .35s cubic-bezier(.2,1.6,.4,1)}@keyframes lkpop{from{transform:scale(.3);opacity:0}to{transform:none;opacity:1}}
.lk .ask input.ok{border-color:var(--ok);background:#1C3629}.lk .ask input.bad{border-color:var(--bad);background:#361E1C}
.lk .out div{transition:background .4s}.lk .out.fresh div{animation:lkfade .45s ease both}
@media (prefers-reduced-motion:reduce){.lk .go,.lk .xt button{transition:none}.lk.swap .lab,.lk.swap .two,.lk.swap .sheet,.lk .ask .m.ok,.lk .ask .m.bad,.lk .out.fresh div{animation:none}}`;

/* ---------------- the section ---------------- */
function mount(L) {
  const root = document.getElementById(L.mount || 'lk'); if (!root) return;
  if (!document.getElementById('lk-css')) { const st = document.createElement('style'); st.id = 'lk-css'; st.textContent = CSS; document.head.appendChild(st); }
  const MOB = matchMedia('(max-width:640px)').matches, KEY = 'vyadh_lk_' + L.key, ids = Object.keys(L.exps);
  const pay = root.dataset.pay || (document.querySelector('[data-labrec][data-pay]') || { dataset: {} }).dataset.pay || 'shop.html';
  const $ = s => root.querySelector(s);
  root.classList.add('lk');
  root.innerHTML = `<div class="lkh"><div><h2>${esc(L.heading || 'University lab experiments')}</h2><p>${L.intro || ''}</p></div><div class="gx" data-k="gx"></div></div>
   <div class="bench"><label>Your roll number<input data-k="roll" maxlength="24" autocomplete="off" spellcheck="false" placeholder="e.g. 21BAE042"></label><div class="cond" data-k="cond"></div></div>
   <nav class="xt" data-k="xt" aria-label="Experiments"></nav>
   <div class="lab"><aside class="panel" data-k="ctl" aria-label="Experiment settings"></aside>
    <section aria-label="Test rig"><div class="stage"><div class="tb"><div class="vfd"><span data-k="ldl"></span><b data-k="ld"></b><i data-k="ld2"></i></div><span class="st" data-k="st"></span><span class="rt" data-k="rt"><button class="go" type="button" data-k="take"></button></span></div>
     <canvas class="vw" data-k="rig" width="${MOB ? 760 : 1200}" height="${MOB ? 600 : 520}" aria-label="The test rig"></canvas><div class="hintbar" data-k="hint"></div><i class="lkpg" data-k="pg"></i></div>
     <ul class="warn" data-k="warn"></ul><div class="out" data-k="out"></div></section></div>
   <div class="two"><div class="card"><h3 data-k="obh">Observation table</h3><div class="runs" data-k="runs"></div><div class="tw"><table class="ob" data-k="ob"></table></div><p class="c" data-k="obc"></p></div>
    <div class="card"><h3>Work it out <small>from your own readings</small></h3><div class="ask" data-k="ask"></div></div></div>
   <div class="two" data-k="gr"></div>
   <div class="lrp"><p><b>Lab record for your file.</b> Aim, apparatus, theory, procedure, your observation table, calculations, graphs, result and viva questions, as a ready PDF.</p><button class="btn btn-primary" type="button" data-labrec="${esc(L.key)}" data-pay="${esc(pay)}">Lab record (PDF)</button></div>
   <section class="sheet" data-k="sheet"></section><section class="viva" data-k="viva"></section><section class="chk" data-k="chk"></section>`;
  const E = k => root.querySelector(`[data-k="${k}"]`);
  /* state */
  const blank = () => ({ roll: '', exp: ids[0], set: {}, runs: {}, sel: {}, shown: {}, ans: {} });
  let S = (() => { try { const o = JSON.parse(localStorage.getItem(KEY) || 'null'); if (o && o.runs) return Object.assign(blank(), o); } catch (e) {} return blank(); })();
  if (!S.roll) { try { S.roll = (JSON.parse(localStorage.getItem('vyadh_labrec_me') || '{}').roll || ''); } catch (e) {} }
  ids.forEach(id => { S.runs[id] = S.runs[id] || []; if (S.sel[id] == null) S.sel[id] = -1; S.set[id] = Object.assign({}, ...(L.exps[id].controls || []).map(c => ({ [c.id]: c.def })), S.set[id] || {}); });
  if (!L.exps[S.exp]) S.exp = ids[0];
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };
  let B = L.bench(norm(S.roll || 'DEMO'));
  const X = () => L.exps[S.exp];
  const runKey = (x, s) => { const keys = typeof x.runKeys === 'function' ? x.runKeys(s) : x.runKeys || (x.controls || []).filter(c => !c.live).map(c => c.id); const o = {}; keys.forEach(k => o[k] = s[k]); return o; };
  const cache = new Map(); const runOf = (id, s) => { const k = id + '|' + B.roll + '|' + JSON.stringify(s); if (!cache.has(k)) { const R = L.exps[id].run(B, s); const Q = L.exps[id].solve ? L.exps[id].solve(R, B, s) : {}; cache.set(k, { R, Q }); } return cache.get(k); };
  function selRun() { const id = S.exp, Ls = S.runs[id]; if (!Ls.length) return null; let i = S.sel[id]; if (i < 0 || i >= Ls.length) i = Ls.length - 1; S.sel[id] = i; const o = runOf(id, Ls[i]); return { i, s: Ls[i], R: o.R, Q: o.Q }; }
  const allRuns = id => S.runs[id].map(s => Object.assign({ s }, runOf(id, s)));
  const ctx = () => ({ B, set: S.set[S.exp], all: allRuns(S.exp), shown: !!S.shown[S.exp], MOB });

  function bench() { E('cond').innerHTML = (L.benchText ? L.benchText(B) : '') + `<p>${S.roll ? `Specimens and instruments for roll number ${esc(S.roll)}: the same roll number always gives the same readings.` : 'Enter your roll number to get your own specimen and readings. Until then you are on the demonstration bench.'}</p>`; }
  function tabs() { E('xt').innerHTML = ids.map((k, i) => `<button type="button" data-x="${k}" aria-pressed="${S.exp === k}"><span>Experiment ${L.exps[k].no || i + 1}</span><b>${esc(L.exps[k].short)}</b></button>`).join('');
    E('xt').style.display = ids.length > 1 ? '' : 'none';
    E('xt').querySelectorAll('button').forEach(b => b.onclick = () => { if (S.exp === b.dataset.x) return; S.exp = b.dataset.x; save(); snd('select'); root.classList.remove('swap'); root.offsetWidth; root.classList.add('swap'); all(); }); }
  const FMT = {};
  function controls() {
    const x = X(), s = S.set[S.exp]; let h = `<h3>${esc(x.title)}</h3>`;
    (x.controls || []).forEach(c => {
      if (c.type === 'seg') h += (c.label ? `<h3>${esc(c.label)}</h3>` : '') + `<div class="sx" data-c="${c.id}">${c.opts.map(([k, t]) => `<button type="button" data-v="${esc(k)}" aria-pressed="${String(k) === String(s[c.id])}">${SUB(esc(t))}</button>`).join('')}</div>` + (c.small ? `<small class="n">${SUB(c.small)}</small>` : '');
      else { FMT[c.id] = c.fmt || (v => v); h += `<div class="sl"><label for="lk_${L.key}_${c.id}">${SUB(esc(c.label))}<b data-v="${c.id}">${FMT[c.id](s[c.id], B)}</b></label><input type="range" id="lk_${L.key}_${c.id}" data-c="${c.id}" min="${c.min}" max="${c.max}" step="${c.step}" value="${s[c.id]}"><div class="steps"><button type="button" data-d="-1">−</button><button type="button" data-d="1">+</button></div>${c.small ? `<small>${SUB(c.small)}</small>` : ''}</div>`; }
    });
    if (x.note) h += `<p class="muted">${SUB(x.note)}</p>`;
    E('ctl').innerHTML = h;
    E('ctl').querySelectorAll('.sx').forEach(el => el.querySelectorAll('button').forEach(b => b.onclick = () => { const c = x.controls.find(q => q.id === el.dataset.c); s[c.id] = isNaN(+b.dataset.v) || b.dataset.v === '' ? b.dataset.v : +b.dataset.v; el.querySelectorAll('button').forEach(q => q.setAttribute('aria-pressed', q === b)); save(); snd('select'); if (c.rebuild) controls(); live(); sfxChange(c.id); }));
    E('ctl').querySelectorAll('input[type=range]').forEach(i => { const id = i.dataset.c, upd = () => { s[id] = +i.value; E('ctl').querySelector(`[data-v="${id}"]`).textContent = FMT[id](s[id], B); save(); live(); tickSnd(); sfxChange(id); };
      i.oninput = upd; i.parentNode.querySelectorAll('.steps button').forEach(b => b.onclick = () => { i.value = Math.min(+i.max, Math.max(+i.min, +i.value + (+b.dataset.d) * (+i.step))); upd(); }); });
  }
  let lastTick = 0; const tickSnd = () => { const t = performance.now(); if (t - lastTick > 55) { lastTick = t; snd('tick'); } };
  const sfxOf = x => typeof x.sfx === 'function' ? x.sfx(S.set[S.exp], B) : x.sfx;
  function sfxChange(id) { const F = FX(), x = X(), sp = sfxOf(x); if (!F || !sp || E('take').disabled) return; if (sp.change && sp.change[id]) snd(sp.change[id]); if (sp.preview) { const p = sp.preview(S.set[S.exp], B); if (p) F.sound.preview(p[0], p[1], p[2]); } }
  let LV = {};
  function live() { const x = X(); LV = x.live ? x.live(B, S.set[S.exp]) : {}; E('ldl').textContent = LV.label || ''; E('ld').textContent = LV.value || ''; E('ld').style.display = LV.value ? '' : 'none'; E('ld2').innerHTML = SUB(esc(LV.sub || ''));
    E('st').textContent = LV.state || ''; E('st').className = 'st' + (LV.hot ? ' on' : ''); E('warn').innerHTML = (LV.warn || []).map(t => `<li>${SUB(esc(t))}</li>`).join(''); }
  /* take a reading */
  let rec = 0, takes = 0;
  E('take').onclick = () => { const id = S.exp, x = X(), s = runKey(x, S.set[id]), Ls = S.runs[id], k = Ls.findIndex(r => JSON.stringify(r) === JSON.stringify(s)), ms = x.recordMs || 900, pg = E('pg');
    let stopSnd = () => {};
    const done = () => { stopSnd(); if (k >= 0) S.sel[id] = k; else { Ls.push(s); if (Ls.length > 40) Ls.shift(); S.sel[id] = Ls.length - 1; } S.shown[id] = false; save(); takes++;
      pg.style.transition = 'opacity .5s'; pg.style.opacity = 0;
      E('hint').textContent = k >= 0 ? 'You already took these readings; they are selected below.' : (x.taken || 'Readings recorded in the observation table.'); E('take').disabled = false; E('take').textContent = x.button || 'Take readings'; panels(k < 0); ask(); };
    if (k >= 0) { snd('select'); return done(); }
    const F = FX(); if (F) { F.sound.play('click'); stopSnd = F.sound.run(sfxOf(x), ms); }
    pg.style.transition = 'none'; pg.style.width = '0'; pg.style.opacity = 1; pg.offsetWidth; pg.style.transition = `width ${ms}ms linear`; pg.style.width = '100%';
    E('take').disabled = true; E('take').textContent = x.recording || 'Recording…'; rec = performance.now(); setTimeout(done, ms); };
  function panels(fresh) { table(fresh); results(fresh); graphs(fresh); }
  function table(fresh) {
    const id = S.exp, x = X(), Ls = S.runs[id], sel = selRun(), shown = !!S.shown[id];
    E('runs').innerHTML = Ls.length ? Ls.map((s, i) => `<button type="button" data-i="${i}" aria-pressed="${sel && sel.i === i}">${SUB(esc(x.label ? x.label(s, B) : 'Run ' + (i + 1)))}</button>`).join('') + '<button type="button" class="x" data-clear="1">Clear</button>' : '';
    E('runs').querySelectorAll('button[data-i]').forEach(b => b.onclick = () => { S.sel[id] = +b.dataset.i; save(); panels(); ask(); });
    const cl = E('runs').querySelector('[data-clear]'); if (cl) cl.onclick = () => { if (!confirm('Clear all readings of this experiment?')) return; S.runs[id] = []; S.sel[id] = -1; save(); panels(); ask(); };
    if (!sel) { E('ob').innerHTML = `<tr><td style="padding:16px;white-space:normal;color:var(--mute)">No readings yet. Set up the apparatus and press ${esc(x.button || 'Take readings')}.</td></tr>`; E('obc').textContent = ''; E('obh').textContent = 'Observation table'; return; }
    const T = x.table(sel.R, sel.Q, { c: (v, d) => shown ? num(v, d) : '<span class="hid">?</span>', f: num, shown, s: sel.s, B });
    E('obh').innerHTML = 'Observation table' + (x.label ? ' · ' + SUB(esc(x.label(sel.s, B))) : '');
    E('ob').innerHTML = '<tr>' + T.head.map(h => `<th>${SUB(h)}</th>`).join('') + '</tr>' + T.rows.map((r, i) => `<tr${(T.hl === i || (T.hl && T.hl.includes && T.hl.includes(i))) ? ' class="hl"' : ''}>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('');
    E('obc').innerHTML = SUB(T.caption || '');
    if (fresh && FX()) FX().motion.reveal([...E('ob').querySelectorAll('tr')].slice(1), Math.max(12, 520 / T.rows.length));
  }
  function results(fresh) { const sel = selRun(); if (!sel || !X().results) { E('out').innerHTML = ''; return; } const sh = !!S.shown[S.exp];
    E('out').innerHTML = X().results(sel.R, sel.Q, Object.assign(ctx(), { s: sel.s, H: v => sh ? v : '?' })).map(([t, v, s]) => `<div><span>${SUB(t)}</span><b>${SUB(v)}</b>${s ? `<small>${SUB(s)}</small>` : ''}</div>`).join('');
    E('out').classList.remove('fresh'); if (fresh || fresh === 'count') { E('out').offsetWidth; E('out').classList.add('fresh'); if (FX() && sh) FX().motion.countUp(E('out'), 650); } }
  let GC = [];
  let graf = 0;
  function graphs(fresh) {
    const sel = selRun(), x = X(), list = x.graphs ? x.graphs(sel && sel.R, sel && sel.Q, Object.assign(ctx(), { s: sel && sel.s })) : [];
    if (E('gr').children.length !== list.length) { E('gr').innerHTML = list.map((_, i) => `<div class="card"><h3 data-g="h${i}"></h3><canvas data-g="c${i}" width="${MOB ? 480 : 760}" height="${MOB ? 440 : 500}"></canvas><p class="c" data-g="p${i}"></p></div>`).join(''); }
    GC = list.map((o, i) => { E('gr').querySelector(`[data-g="h${i}"]`).innerHTML = SUB(esc(o.h)); E('gr').querySelector(`[data-g="p${i}"]`).innerHTML = SUB(o.cap || ''); const c = E('gr').querySelector(`[data-g="c${i}"]`); plot(c, o); return { c, h: o.h, o }; });
    cancelAnimationFrame(graf); if (fresh && !matchMedia('(prefers-reduced-motion: reduce)').matches) { const t0 = performance.now(), step = () => { const u = Math.min(1, (performance.now() - t0) / 750), e = 1 - Math.pow(1 - u, 2); GC.forEach(q => plot(q.c, Object.assign({}, q.o, { reveal: e }))); if (u < 1) graf = requestAnimationFrame(step); }; step(); }
  }
  function ask() {
    const id = S.exp, x = X(), sel = selRun(), el = E('ask');
    if (!sel) { el.innerHTML = '<p class="muted">Take a set of readings first. The questions use your own readings.</p>'; return; }
    const qs = x.asks(sel.R, sel.Q, Object.assign(ctx(), { s: sel.s })), saved = S.ans[id + '|' + JSON.stringify(sel.s)] || {};
    el.innerHTML = qs.map(q => `<div class="q"><span>${SUB(esc(q.q))}${q.u ? `<small>${SUB(esc(q.u))}</small>` : ''}</span><input inputmode="decimal" data-q="${q.k}" value="${esc(saved[q.k] || '')}" aria-label="${esc(PLAIN(q.q))}"><span class="m" data-m="${q.k}"></span></div>`).join('') +
      `<div class="fb"></div><div class="abtn"><button class="btn btn-primary" type="button" data-a="chk">Check my answers</button><button class="btn2" type="button" data-a="rev">${S.shown[id] ? 'Hide the calculation' : 'Show the full calculation'}</button></div>`;
    const readA = () => { const o = {}; el.querySelectorAll('input').forEach(i => o[i.dataset.q] = i.value); S.ans[id + '|' + JSON.stringify(sel.s)] = o; save(); return o; };
    el.querySelectorAll('input').forEach(i => i.oninput = readA);
    el.querySelector('[data-a="chk"]').onclick = () => { const o = readA(); let good = 0; const tips = [];
      qs.forEach(q => { const v = parseFloat(String(o[q.k] || '').replace('−', '-').replace(',', '.')), m = el.querySelector(`[data-m="${q.k}"]`);
        if (!isFinite(v)) { m.textContent = ''; m.className = 'm'; tips.push(`${PLAIN(q.q)}: no answer yet.`); return; }
        const ok = Math.abs(v - q.a) <= Math.max((q.rel || 0) * Math.abs(q.a), q.abs || 0); m.textContent = ok ? '✓' : '✗'; m.className = 'm'; m.offsetWidth; m.className = 'm ' + (ok ? 'ok' : 'bad'); el.querySelector(`input[data-q="${q.k}"]`).className = ok ? 'ok' : 'bad'; if (ok) good++; else tips.push(`${PLAIN(q.q)}: ${q.hint}`); });
      if (good === qs.length) { snd('allok'); G.VyadhFX && G.VyadhFX.confetti && G.VyadhFX.confetti(); } else snd(good ? 'ok' : 'bad');
      el.querySelector('.fb').innerHTML = good === qs.length ? 'All correct. Your full calculation is now shown in the table and the results.' : tips.map(t => SUB(esc(t))).join('<br>');
      if (good === qs.length) { S.shown[id] = true; save(); panels(); results('count'); el.querySelector('[data-a="rev"]').textContent = 'Hide the calculation'; } };
    el.querySelector('[data-a="rev"]').onclick = e => { S.shown[id] = !S.shown[id]; save(); panels(); e.target.textContent = S.shown[id] ? 'Hide the calculation' : 'Show the full calculation'; };
  }
  function sheet() { const x = X(), th = (x.theory || []).map(t => typeof t === 'string' ? `<p>${SUB(t)}</p>` : `<p class="eq">${SUB(t.f)}</p>`).join('');
    E('sheet').innerHTML = `<h3>Experiment ${x.no || ids.indexOf(S.exp) + 1}: ${SUB(esc(x.title))}</h3><div class="g"><div><h4>Aim</h4><p>${SUB(x.aim)}</p><h4 style="margin-top:14px">Apparatus</h4><ul>${x.apparatus.map(a => `<li>${SUB(a)}</li>`).join('')}</ul></div><div><h4>Procedure</h4><ol>${x.procedure.map(a => `<li>${SUB(a)}</li>`).join('')}</ol></div><div style="grid-column:1/-1"><h4>Theory</h4>${th}</div></div>`;
    E('viva').innerHTML = (x.viva || []).length ? '<h3>Viva questions</h3>' + x.viva.map(q => `<details><summary>${SUB(q[0])}</summary><p>${SUB(q[1])}</p></details>`).join('') : ''; }
  function checks() { if (!L.checks) return; const rows = L.checks();
    E('chk').innerHTML = `<h3>How these experiments are checked</h3><p>${L.checkNote || 'Every number in the table below is computed live in your browser by the same code that makes your readings.'}</p><div class="card" style="overflow-x:auto"><table class="cmp"><tr><th>Check</th><th>Expected</th><th>This lab</th><th>Source</th></tr>${rows.map(r => `<tr><td>${SUB(r[0])}</td><td class="n">${SUB(String(r[1]))}</td><td class="n">${SUB(String(r[2]))}</td><td class="src">${SUB(r[3])}</td></tr>`).join('')}</table></div>`; }

  /* rig canvas */
  const cv = E('rig'), g = cv.getContext('2d'), K = kit(g, MOB); let vis = false;
  if ('IntersectionObserver' in window) new IntersectionObserver(es => { vis = es[0].isIntersecting; }).observe(cv); else vis = true;
  function frame(now) { if (vis && X().draw) { try { X().draw(g, cv.width, cv.height, { B, s: S.set[S.exp], L: LV, t: now / 1000, rec: (now - rec) / 1000, recording: E('take').disabled, MOB, K, sel: selRun() }); } catch (e) { if (!frame.err) { frame.err = 1; console.error(e); } } } requestAnimationFrame(frame); }

  /* roll number */
  const ri = E('roll'); ri.value = S.roll;
  ri.addEventListener('change', () => { const nv = ri.value.trim() ? norm(ri.value) : ''; if (nv === S.roll) return;
    if (ids.some(id => S.runs[id].length) && !confirm('Readings belong to a roll number. Change the roll number and clear the readings taken so far?')) { ri.value = S.roll; return; }
    try { const m = JSON.parse(localStorage.getItem('vyadh_labrec_me') || '{}'); m.roll = nv; localStorage.setItem('vyadh_labrec_me', JSON.stringify(m)); } catch (e) {}
    S.roll = nv; ids.forEach(id => { S.runs[id] = []; S.sel[id] = -1; }); S.shown = {}; S.ans = {}; save(); B = L.bench(norm(S.roll || 'DEMO')); cache.clear(); ri.value = S.roll; all(); });

  /* lab record */
  G.LabRecordSources = G.LabRecordSources || {};
  G.LabRecordSources[L.key] = function () {
    const x = X(), sel = selRun(); if (!sel) return { error: 'Take a set of readings in the experiment first' };
    const T = x.table(sel.R, sel.Q, { c: (v, d) => num(v, d), f: num, shown: true, s: sel.s, B }), strip = h => PLAIN(String(h).replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'));
    const extra = x.record ? x.record(sel.R, sel.Q, Object.assign(ctx(), { s: sel.s })) : {};
    const figs = [{ src: cv.toDataURL('image/jpeg', 0.85), fmt: 'JPEG', w: cv.width, h: cv.height, caption: x.rigCaption || 'The apparatus', maxW: 160 }].concat(GC.map(o => ({ src: o.c.toDataURL('image/png'), fmt: 'PNG', w: o.c.width, h: o.c.height, caption: PLAIN(o.h), maxW: 150 })));
    const D = { page: location.pathname.split('/').pop() || 'labs.html', file: `Lab record - ${PLAIN(L.title || L.heading || 'Lab')} Experiment ${x.no || ids.indexOf(S.exp) + 1}`, short: x.short, title: `Experiment ${x.no || ids.indexOf(S.exp) + 1}: ${x.title}`,
      aim: x.aim, apparatus: x.apparatus, theory: x.theory, procedure: x.procedure, viva: x.viva || [], figures: figs,
      observations: [{ caption: strip(T.caption || (x.label ? x.label(sel.s, B) : 'Readings')), head: T.head.map(strip), rows: T.rows.map(r => r.map(strip)) }].concat(extra.observations || []),
      calc: extra.calc || [], result: extra.result || [], conclusion: extra.conclusion || [], errors: extra.errors || [] };
    const P = v => Array.isArray(v) ? v.map(P) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, y]) => [k, k === 'src' ? y : P(y)])) : PLAIN(v);
    return P(D);
  };

  function all() { bench(); tabs(); controls(); live(); sheet(); panels(); ask(); E('take').textContent = X().button || 'Take readings'; E('hint').textContent = X().hint || 'Set up the apparatus, then take a full set of readings.'; }
  /* sound button and the guided walkthrough */
  const F0 = FX(); if (F0) { E('rt').insertBefore(F0.sound.button(), E('take')); E('gx').append(F0.guide.button('Guide me through it', () => F0.guide.start(guideSteps(), { title: L.title || 'Lab', endText: 'Take readings at other settings to fill your graphs, try the other experiments, then make your lab record.' }))); }
  function guideSteps() { const x = X(), gd = x.guide || {}, ctlNames = (x.controls || []).filter(c => !c.live).map(c => c.label.toLowerCase()).filter(Boolean); let t0 = 0;
    return [{ el: () => E('roll'), title: 'Your roll number', text: 'Type your college roll number. It gives you your own specimen and your own instrument errors, so your readings are yours alone, and your teacher can regenerate them from the same number.', pad: 10 },
      ids.length > 1 && { el: () => E('xt'), title: 'Choose an experiment', text: `This lab has ${ids.length} experiments. Pick one; its aim, theory and procedure are further down the page.` },
      { el: () => E('ctl'), title: 'Set up the apparatus', text: gd.setup || (ctlNames.length ? `Choose ${ctlNames.slice(0, -1).join(', ')}${ctlNames.length > 1 ? ' and ' : ''}${ctlNames[ctlNames.length - 1]}.` + ' The apparatus on the right follows every change.' : 'This experiment needs no settings: the procedure is fixed.') },
      { el: () => E('rig'), title: 'The apparatus', text: gd.watch || 'Watch the instruments: they respond as they would on the real bench. Turn the sound on with the speaker button to hear it run.' },
      { el: () => E('take'), title: x.button || 'Take readings', text: gd.take || 'Press the green button to record a full set of readings at these settings.', wait: () => takes > t0 && !E('take').disabled, doText: `Press ${esc(x.button || 'Take readings')} now.`, before: () => { t0 = takes; } },
      { el: () => E('ob').closest('.card'), title: 'Your observation table', text: 'These are your own readings. The calculated columns show a question mark until you have worked them out yourself.', block: 'start' },
      { el: () => E('ask').closest('.card'), title: 'Work it out', text: 'Calculate each value from your readings with your calculator, type it in and press Check my answers. A wrong answer shows the formula to use; when all are right the full calculation appears in the table.', block: 'start' },
      { el: () => E('gr'), title: 'Your graphs', text: gd.graphs || 'Your readings plotted against theory or published data, as a lab report asks.', block: 'start' },
      { el: () => root.querySelector('.lrp'), title: 'Lab record', text: 'Make a lab record PDF with the aim, apparatus, theory, procedure, your table, calculations, graphs, result and viva questions.' },
      { el: () => E('sheet'), title: 'Aim, theory and viva', text: 'Everything for your file is here: the aim, apparatus, theory and procedure, then viva questions with answers, and how the lab is checked against published results.', block: 'start' }].filter(Boolean); }
  all(); checks(); requestAnimationFrame(frame);
}
})(typeof window !== 'undefined' ? window : globalThis);
