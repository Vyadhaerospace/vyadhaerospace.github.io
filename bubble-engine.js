/* Vyadh bubble engine: finds bubbles in a grey image and measures them to a fraction of a pixel.
   Runs in a web worker (messages at the bottom), on the page, or in node for tests.
   Steps: smooth, estimate the lighting, contrast map, local half-height mask, outline, split at notches, group arcs into
   ellipses, sub-pixel edge fit at half height, confidence score. */
(function (root) {
'use strict';
const PI = Math.PI, hyp = Math.hypot, clamp = (x, a, b) => x < a ? a : x > b ? b : x;
const pct = (arr, p) => { if (!arr.length) return 0; const a = Float32Array.from(arr).sort(); return a[Math.min(a.length - 1, Math.floor(p * a.length))]; };

/* ---------- filters ---------- */
function blur(src, w, h, s) {
  if (s < .3) return Float32Array.from(src);
  const r = Math.max(1, Math.ceil(3 * s)), k = new Float32Array(2 * r + 1); let sum = 0;
  for (let i = -r; i <= r; i++) sum += k[i + r] = Math.exp(-i * i / (2 * s * s));
  for (let i = 0; i <= 2 * r; i++) k[i] /= sum;
  const t = new Float32Array(w * h), o = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0, p = y * w; x < w; x++) {
    let v = 0; if (x >= r && x < w - r) for (let i = -r; i <= r; i++) v += k[i + r] * src[p + x + i];
    else for (let i = -r; i <= r; i++) v += k[i + r] * src[p + clamp(x + i, 0, w - 1)];
    t[p + x] = v; }
  for (let y = 0; y < h; y++) for (let i = -r; i <= r; i++) { const q = clamp(y + i, 0, h - 1) * w, c = k[i + r], p = y * w; for (let x = 0; x < w; x++) o[p + x] += c * t[q + x]; }
  return o; }
function localMax(src, w, h, R) {
  const run = (a, n, st, off, out) => { for (let i = 0; i < n; i++) { let m = -1e9; const e = Math.min(n - 1, i + R); for (let j = Math.max(0, i - R); j <= e; j++) { const v = a[off + j * st]; if (v > m) m = v; } out[off + i * st] = m; } };
  const t = new Float32Array(w * h), o = new Float32Array(w * h);
  for (let y = 0; y < h; y++) run(src, w, 1, y * w, t); for (let x = 0; x < w; x++) run(t, h, w, x, o); return o; }
function sample(a, w, h, x, y) { x = clamp(x, 0, w - 1.001); y = clamp(y, 0, h - 1.001); const i = x | 0, j = y | 0, u = x - i, v = y - j, p = j * w + i;
  return (a[p] * (1 - u) + a[p + 1] * u) * (1 - v) + (a[p + w] * (1 - u) + a[p + w + 1] * u) * v; }

/* lighting: a smooth surface fitted to the pixels that are not bubbles (robust weights, repeated) */
function lighting(g, w, h) {
  const B = Math.max(2, Math.round(Math.max(w, h) / 160)), bw = Math.ceil(w / B), bh = Math.ceil(h / B), c = new Float32Array(bw * bh);
  for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) { const v = []; const st = B > 5 ? 2 : 1; for (let j = y * B; j < Math.min(h, (y + 1) * B); j += st) for (let i = x * B; i < Math.min(w, (x + 1) * B); i += st) v.push(g[j * w + i]); v.sort((a, b) => a - b); c[y * bw + x] = v[v.length >> 1]; }
  const n = bw * bh, W = new Float32Array(n).fill(1); let bg = new Float32Array(n).fill(pct(c, .5));
  /* start: robust plane + bowl, then smooth local surface */
  const F = (x, y) => { const u = x / bw - .5, v = y / bh - .5; return [1, u, v, u * u, u * v, v * v]; };
  for (let it = 0; it < 12; it++) {
    const r = c.map((v, i) => Math.abs(v - bg[i])), s = Math.max(1.5 * pct(r, .5), .004);
    for (let i = 0; i < n; i++) { const z = r[i] / (2.2 * s); W[i] = z < 1 ? (1 - z * z) ** 2 + 1e-4 : 1e-4; }
    if (it < 6) { const A = Array.from({ length: 6 }, () => new Float64Array(7)); for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) { const f = F(x, y), q = W[y * bw + x], v = c[y * bw + x]; for (let a = 0; a < 6; a++) { for (let b = 0; b < 6; b++) A[a][b] += q * f[a] * f[b]; A[a][6] += q * f[a] * v; } }
      const k = solve(A); if (k) for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) { const f = F(x, y); let v = 0; for (let a = 0; a < 6; a++) v += k[a] * f[a]; bg[y * bw + x] = v; } }
    else { const S = 9, d = new Float32Array(n); for (let i = 0; i < n; i++) d[i] = (c[i] - bg[i]) * W[i]; const a = blur(d, bw, bh, S), b = blur(W, bw, bh, S); for (let i = 0; i < n; i++) bg[i] += a[i] / (b[i] + .03); } }
  const o = new Float32Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) o[y * w + x] = sample(bg, bw, bh, (x + .5) / B - .5, (y + .5) / B - .5); return o; }
function solve(A) { const n = A.length; for (let i = 0; i < n; i++) { let p = i; for (let j = i + 1; j < n; j++) if (Math.abs(A[j][i]) > Math.abs(A[p][i])) p = j; if (Math.abs(A[p][i]) < 1e-12) return null; [A[i], A[p]] = [A[p], A[i]]; for (let j = 0; j < n; j++) if (j !== i) { const f = A[j][i] / A[i][i]; if (f) for (let k = i; k <= n; k++) A[j][k] -= f * A[i][k]; } } return A.map((r, i) => r[n] / r[i]); }

/* ---------- binary shapes ---------- */
function components(m, w, h, eight) { const L = new Int32Array(w * h), out = [], st = new Int32Array(w * h); let n = 0;
  for (let s = 0; s < w * h; s++) if (m[s] && !L[s]) { n++; let k = 0, x0 = w, x1 = 0, y0 = h, y1 = 0, a = 0; st[k++] = s; L[s] = n;
    while (k) { const p = st[--k], x = p % w, y = (p - x) / w; a++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { if (!i && !j || !eight && i && j) continue; const X = x + i, Y = y + j; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const q = Y * w + X; if (m[q] && !L[q]) { L[q] = n; st[k++] = q; } } }
    out.push({ id: n, x0, x1, y0, y1, a }); }
  return { L, list: out }; }
function edt(m, w, h) { /* distance to the nearest zero pixel; outside the box counts as zero */
  const INF = 1e12, f = new Float64Array(w * h), n = Math.max(w, h) + 2, v = new Int32Array(n), z = new Float64Array(n + 1), g = new Float64Array(n), d = new Float64Array(n);
  for (let i = 0; i < w * h; i++) f[i] = m[i] ? INF : 0;
  const one = N => { let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF; for (let q = 1; q < N; q++) { let s; do { const p = v[k]; s = ((g[q] + q * q) - (g[p] + p * p)) / (2 * q - 2 * p); } while (s <= z[k] && --k > -1); k++; v[k] = q; z[k] = s; z[k + 1] = INF; } k = 0; for (let q = 0; q < N; q++) { while (z[k + 1] < q) k++; d[q] = (q - v[k]) ** 2 + g[v[k]]; } };
  for (let x = 0; x < w; x++) { g[0] = 0; for (let y = 0; y < h; y++) g[y + 1] = f[y * w + x]; g[h + 1] = 0; one(h + 2); for (let y = 0; y < h; y++) f[y * w + x] = d[y + 1]; }
  for (let y = 0; y < h; y++) { g[0] = 0; for (let x = 0; x < w; x++) g[x + 1] = f[y * w + x]; g[w + 1] = 0; one(w + 2); for (let x = 0; x < w; x++) f[y * w + x] = d[x + 1]; }
  return Float32Array.from(f, Math.sqrt); }
function outline(m, w, h) { /* outer boundary, ordered (Moore tracing) */
  let s = -1; for (let i = 0; i < w * h; i++) if (m[i]) { s = i; break; } if (s < 0) return [];
  const dx = [1, 1, 0, -1, -1, -1, 0, 1], dy = [0, 1, 1, 1, 0, -1, -1, -1], at = (x, y) => x >= 0 && y >= 0 && x < w && y < h && m[y * w + x], sx = s % w, sy = (s - sx) / w; let x = sx, y = sy, d = 6; const P = [];
  for (let g = 0; g < 8 * w * h; g++) { P.push([x, y]); let k = 0; for (; k < 8; k++) { const e = (d + 6 + k) % 8; if (at(x + dx[e], y + dy[e])) { x += dx[e]; y += dy[e]; d = e; break; } } if (k === 8) break; if (x === sx && y === sy) { let e2 = -1; for (let j = 0; j < 8; j++) { const e = (d + 6 + j) % 8; if (at(x + dx[e], y + dy[e])) { e2 = e; break; } } if (P.length < 2 || (P[1][0] === x + dx[e2] && P[1][1] === y + dy[e2])) break; } }
  return P; }
function smoothLoop(P, s) { const n = P.length, r = Math.min(Math.ceil(2.5 * s), n >> 1), k = []; let t = 0; for (let i = -r; i <= r; i++) { const v = Math.exp(-i * i / (2 * s * s)); k.push(v); t += v; } return P.map((_, i) => { let x = 0, y = 0; for (let j = -r; j <= r; j++) { const q = P[(i + j + n) % n], c = k[j + r] / t; x += q[0] * c; y += q[1] * c; } return [x, y]; }); }
function hullArea(P) { const p = P.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]), X = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), half = q => { const s = []; for (const c of q) { while (s.length > 1 && X(s[s.length - 2], s[s.length - 1], c) <= 0) s.pop(); s.push(c); } s.pop(); return s; }; return area(half(p).concat(half(p.reverse()))); }
const area = P => { let a = 0; for (let i = 0, n = P.length; i < n; i++) { const p = P[i], q = P[(i + 1) % n]; a += p[0] * q[1] - q[0] * p[1]; } return Math.abs(a) / 2; };

/* ---------- ellipse fitting ---------- */
/* signed distance (first order) from a point to the ellipse, in pixels; positive outside */
function dist(e, x, y) { const c = e.c, s = e.s, X = (x - e.x) * c + (y - e.y) * s, Y = -(x - e.x) * s + (y - e.y) * c, u = X / e.a, v = Y / e.b, r = hyp(u, v); if (r < 1e-6) return -Math.min(e.a, e.b); const g = hyp(u / e.a, v / e.b) / r; return clamp((r - 1) / g * (r < 1 ? 1 : 1), -1e4, 1e4); }
const mk = (x, y, a, b, th) => { if (b > a) { const t = a; a = b; b = t; th += PI / 2; } th = ((th % PI) + PI) % PI; return { x, y, a, b, th, c: Math.cos(th), s: Math.sin(th) }; };
function circle(P) { let n = P.length, mx = 0, my = 0; for (const p of P) { mx += p[0]; my += p[1]; } mx /= n; my /= n; let uu = 0, vv = 0, uv = 0, uz = 0, vz = 0, z = 0; for (const p of P) { const u = p[0] - mx, v = p[1] - my, q = u * u + v * v; uu += u * u; vv += v * v; uv += u * v; uz += u * q; vz += v * q; z += q; }
  const D = uu * vv - uv * uv; if (Math.abs(D) < 1e-9 * (uu + vv) ** 2) return null; const a = (uz * vv - vz * uv) / (2 * D), b = (vz * uu - uz * uv) / (2 * D), r = Math.sqrt(a * a + b * b + z / n); return r < 1e4 ? mk(a + mx, b + my, r, r, 0) : null; }
/* robust least squares on the distance, with a mild preference for round shapes so that short arcs stay sensible */
function fit(P, e0, o) { o = o || {}; const n = P.length; if (n < 5) return e0 || circle(P); let e = e0 || circle(P); if (!e) return null; const tol = o.tol || 1, pr = o.prior == null ? 1 : o.prior, W = o.w; let p = [e.x, e.y, Math.log(e.a), Math.log(e.b), e.th]; if (p[2] - p[3] < .02) { let cx = 0, cy = 0, xx = 0, yy = 0, xy = 0; for (const q of P) { cx += q[0]; cy += q[1]; } cx /= n; cy /= n; for (const q of P) { const u = q[0] - cx, v = q[1] - cy; xx += u * u; yy += v * v; xy += u * v; } p[4] = .5 * Math.atan2(2 * xy, xx - yy); p[2] += .04; p[3] -= .04; }
  const st = Math.max(1, Math.floor(n / (o.max || 90))), E = q => ({ x: q[0], y: q[1], a: Math.exp(q[2]), b: Math.exp(q[3]), c: Math.cos(q[4]), s: Math.sin(q[4]) }), m = Math.ceil(n / st);
  const cost = q => { const f = E(q); let c = 0; for (let i = 0; i < n; i += st) { const d = dist(f, P[i][0], P[i][1]) / tol, z = d * d; c += (W ? W[i] : 1) * (z / (1 + z / 9)); } const k = (q[2] - q[3]) / .45; return c + pr * k * k; };
  let c0 = cost(p), lam = 1e-2; for (let it = 0; it < 14; it++) { const f = E(p), A = Array.from({ length: 5 }, () => new Float64Array(6)), hs = [.05, .05, .003, .003, .004], fs = hs.map((v, j) => { const q = p.slice(); q[j] += v; return E(q); });
    for (let i = 0; i < n; i += st) { const x = P[i][0], y = P[i][1], d = dist(f, x, y) / tol, w = (W ? W[i] : 1) / (1 + d * d / 9) ** 2, J = fs.map((g, j) => (dist(g, x, y) / tol - d) / hs[j]); for (let a = 0; a < 5; a++) { for (let b = 0; b < 5; b++) A[a][b] += w * J[a] * J[b]; A[a][5] -= w * J[a] * d; } }
    const k = pr / (.45 * .45), df = p[2] - p[3]; A[2][2] += k; A[3][3] += k; A[2][3] -= k; A[3][2] -= k; A[2][5] -= k * df; A[3][5] += k * df;
    let ok = false; for (let t = 0; t < 5; t++) { const M = A.map((r, i) => { const q = Float64Array.from(r); q[i] = q[i] * (1 + lam) + 1e-9; return q; }), dx = solve(M); if (dx) { const q = p.map((v, i) => v + clamp(dx[i], i > 1 && i < 4 ? -.4 : i === 4 ? -.6 : -1e3, i > 1 && i < 4 ? .4 : i === 4 ? .6 : 1e3)), c = cost(q); if (c < c0) { ok = c0 - c > 1e-4 * c0; p = q; c0 = c; lam = Math.max(lam / 5, 1e-7); break; } } lam *= 6; } if (!ok) break; }
  const r = mk(p[0], p[1], Math.exp(p[2]), Math.exp(p[3]), p[4]); if (!isFinite(r.a + r.b + r.x + r.y)) return null; r.cost = c0; r.n = m; return r; }
const rms = (e, P, clip) => { let s = 0; for (const p of P) { const d = Math.min(Math.abs(dist(e, p[0], p[1])), clip || 1e9); s += d * d; } return Math.sqrt(s / P.length); };
const perim = e => { const h = ((e.a - e.b) / (e.a + e.b)) ** 2; return PI * (e.a + e.b) * (1 + 3 * h / (10 + Math.sqrt(4 - 3 * h))); };
const req = e => Math.sqrt(e.a * e.b);
const inside = (e, x, y) => { const X = (x - e.x) * e.c + (y - e.y) * e.s, Y = -(x - e.x) * e.s + (y - e.y) * e.c; return (X / e.a) ** 2 + (Y / e.b) ** 2 < 1; };

/* ---------- one connected region into one or more bubbles ---------- */
function outFraction(e, m, w, h) { let o = 0, t = 0; const n = 9; for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) { const u = i / (n + .5), v = j / (n + .5); if (u * u + v * v > .92) continue; const x = Math.round(e.x + u * e.a * e.c - v * e.b * e.s), y = Math.round(e.y + u * e.a * e.s + v * e.b * e.c); if (x < 0 || y < 0 || x >= w || y >= h) continue; t++; if (!m[y * w + x]) o++; } return t ? o / t : 1; }
function split(m, w, h, dt, opt, cores) { /* m: filled region in its own box */
  const raw = outline(m, w, h); if (raw.length < 6) return null; let A = 0, rin = 0; for (let i = 0; i < w * h; i++) { if (m[i]) A++; if (dt[i] > rin) rin = dt[i]; }
  const R = Math.sqrt(A / PI), P = smoothLoop(raw, clamp(rin * .12, .8, 2.5)), n = P.length, sol = Math.min(1, A / (hullArea(raw) + raw.length / 2 + 1)), all = fit(P, null, { tol: Math.max(.7, .05 * R), prior: .3 });
  if (!all) return null; const whole = { e: all, P, sol, res: rms(all, P) / req(all), out: outFraction(all, m, w, h) };
  if (!opt.split || R < 3.2 || (sol > .93 && whole.res < .075) || sol > .965) return { sol, R, rin, list: [whole], single: true };
  /* notches: places where the outline turns inwards */
  const k = clamp(Math.round(.3 * rin), 2, 14), phi = P.map((p, i) => { const a = P[(i - k + n) % n], b = P[(i + k) % n], x1 = p[0] - a[0], y1 = p[1] - a[1], x2 = b[0] - p[0], y2 = b[1] - p[1]; return Math.atan2(x1 * y2 - y1 * x2, x1 * x2 + y1 * y2); });
  let sg = 0; for (const v of phi) sg += v; if (sg < 0) for (let i = 0; i < n; i++) phi[i] = -phi[i];
  let cut = []; for (let i = 0; i < n; i++) if (phi[i] < -.22) { let best = true; for (let j = -k; j <= k && best; j++) { const v = phi[(i + j + n) % n]; if (v < phi[i] || (v === phi[i] && j < 0)) best = false; } if (best) cut.push(i); }
  if (cut.length === 1 || (!cut.length && sol < .9)) { /* find the narrowest neck */ const f = cut.length ? [cut[0]] : P.map((_, i) => i).filter(i => i % 3 === 0); let b = [1e9, 0, 0]; for (const i of f) for (let j = 0; j < n; j += 2) { const g = Math.min((j - i + n) % n, (i - j + n) % n); if (g < 1.2 * rin) continue; const q = hyp(P[i][0] - P[j][0], P[i][1] - P[j][1]) / Math.sqrt(g); if (q < b[0]) b = [q, i, j]; } if (b[0] < 1e9) cut = [b[1], b[2]].sort((x, y) => x - y); }
  if (cut.length < 2) return { sol, R, rin, list: [whole], single: true };
  cut.sort((a, b) => a - b); let G = []; const trim = Math.max(1, Math.round(k * .35));
  cut.forEach((s, q) => { let t = cut[(q + 1) % cut.length]; if (t <= s) t += n; const L = t - s, tr = L > 4 * trim ? trim : L > 6 ? 1 : 0, a = []; for (let i = s + tr; i <= t - tr; i++) a.push(P[i % n]); if (a.length >= 3) G.push({ P: a }); });
  const hasCore = cores.length > 1, coreCost = e => { if (!hasCore) return 0; let mid = 0, inn = 0; const r = req(e); for (const c of cores) { if (inside({ ...e, a: e.a * .8, b: e.b * .8 }, c.x, c.y)) inn++; if (hyp(c.x - e.x, c.y - e.y) < .33 * r) mid++; } return 12 * Math.max(0, inn - 1) + (mid ? -3 : 4); };
  const LAM = opt.lam || 9, score = g => { /* outline misfit + part of the ellipse that lies outside the region */ const L = Math.max(5, Math.round(g.P.length / 40)), tol = g.tol = Math.max(.75, .06 * Math.min(R, Math.max(rin, 2) * 1.6)); let e = g.P.length < L ? circle(g.P) : null; if (!e) e = fit(g.P, g.e0 || null, { tol, prior: 2.5, max: 36 }); if (!e || e.a > 1.3 * Math.max(w, h) || e.b < 1) { g.e = e; return g.c = 1e6; } g.e = e; let c = 0; for (const p of g.P) { const d = dist(e, p[0], p[1]) / tol; c += Math.min(d * d, 16); } const u = Math.max(1, .22 * Math.min(req(e), 1.6 * rin)); g.out = outFraction(e, m, w, h); return g.c = c / u + 90 * Math.max(0, g.out - .03) + LAM + coreCost(e); };
  G.forEach(score); if (G.length > 44) G = G.sort((a, b) => b.P.length - a.P.length).slice(0, 44);
  const join = (a, b) => { const g = { P: a.P.concat(b.P), e0: null }; score(g); if (a.e && b.e) { const big = a.P.length > b.P.length ? a : b, g2 = { P: g.P, e0: big.e }; score(g2); if (g2.c < g.c) return g2; } return g; };
  const near = (a, b) => { let d = 1e9; for (let i = 0; i < a.P.length; i += 4) for (let j = 0; j < b.P.length; j += 4) d = Math.min(d, hyp(a.P[i][0] - b.P[j][0], a.P[i][1] - b.P[j][1])); return d < 4.4 * rin; };
  const J = new Map(); let id = 0; G.forEach(g => g.id = id++); const get = (a, b) => { const key = a.id < b.id ? a.id * 1e5 + b.id : b.id * 1e5 + a.id; if (!J.has(key)) J.set(key, near(a, b) ? join(a, b) : null); return J.get(key); };
  for (;;) { let best = -1e-6, bi = 0, bj = 0, bg = null; for (let i = 0; i < G.length; i++) for (let j = i + 1; j < G.length; j++) { const g = get(G[i], G[j]); if (!g) continue; const d = g.c - G[i].c - G[j].c; if (d < best) { best = d; bi = i; bj = j; bg = g; } } if (!bg) break; bg.id = id++; G.splice(bj, 1); G.splice(bi, 1, bg); }
  /* a leftover arc that another ellipse already explains, or that is too short to define a bubble, is dropped */
  G = G.filter(g => g.e && g.c < 1e6); G.forEach(g => g.sup = g.P.length / perim(g.e)); G.sort((a, b) => b.P.length - a.P.length);
  const keep = []; for (const g of G) { const c = keep.some(q => inside({ ...q.e, a: q.e.a * .97, b: q.e.b * .97 }, g.e.x, g.e.y) && (g.sup < .3 || overlapIn(g.e, q.e) > .8)); if ((g.sup > .16 && g.P.length > 3 && !c && g.out < .35) || !keep.length) keep.push(g); }
  /* a bright core that no ellipse explains points to a hidden bubble */
  if (hasCore) for (const c of cores) { if (keep.some(g => inside({ ...g.e, a: g.e.a * .7, b: g.e.b * .7 }, c.x, c.y))) continue; let r = 1e9; for (const p of P) r = Math.min(r, hyp(p[0] - c.x, p[1] - c.y)); if (r > 1.6 * rin || r < 2) continue; const near1 = P.filter(p => hyp(p[0] - c.x, p[1] - c.y) < 1.45 * r && !cores.some(q => q !== c && hyp(p[0] - q.x, p[1] - q.y) < hyp(p[0] - c.x, p[1] - c.y))); if (near1.length < 5) continue; const e0 = mk(c.x, c.y, 1.12 * r, 1.05 * r, 0), e = fit(near1.concat(Array.from({ length: 8 }, (_, i) => { const p = near1[Math.floor(i / 8 * near1.length)]; return [2 * c.x - p[0], 2 * c.y - p[1]]; })), e0, { tol: Math.max(.75, .06 * r), prior: 2 }); if (!e) continue; const g = { P: near1, e, tol: Math.max(.75, .06 * r), out: outFraction(e, m, w, h), sup: near1.length / perim(e), c: LAM }; if (g.out < .15 && !keep.some(q => overlapIn(e, q.e) > .75 && overlapIn(q.e, e) > .75)) keep.push(g); }
  /* reassign outline points to the nearest ellipse and fit again */
  for (let it = 0; it < 2; it++) { keep.forEach(g => g.Q = []); for (const p of P) { let b = 1e9, bg = null; for (const g of keep) { const d = Math.abs(dist(g.e, p[0], p[1])); if (d < b) { b = d; bg = g; } } if (bg && b < 3 * (bg.tol || 1)) bg.Q.push(p); } keep.forEach(g => { if (g.Q.length >= 6) { const e = fit(g.Q, g.e, { tol: g.tol, prior: 1.5 }); if (e && outFraction(e, m, w, h) < g.out + .08) { g.e = e; g.P = g.Q; } } }); }
  const cc = keep.reduce((s, g) => s + g.c, 0), one = { P }; score(one);
  if (one.c <= cc) return { sol, R, rin, list: [whole], single: true };
  return { sol, R, list: keep.map(g => ({ e: g.e, out: g.out, P: g.P, sol, res: rms(g.e, g.P) / req(g.e), sup: g.sup })), single: false }; }
function overlapIn(a, b) { let t = 0, c = 0; for (let j = -6; j <= 6; j++) for (let i = -6; i <= 6; i++) { const u = i / 6.5, v = j / 6.5; if (u * u + v * v > 1) continue; t++; if (inside(b, a.x + u * a.a * a.c - v * a.b * a.s, a.y + u * a.a * a.s + v * a.b * a.c)) c++; } return c / t; }

/* ---------- edge at half height, along lines across the outline ---------- */
const across = e => { const N = clamp(Math.round(perim(e) / 1.4), 20, 180); return Array.from({ length: N }, (_, q) => { const t = 2 * PI * q / N, u = Math.cos(t), v = Math.sin(t), a = u / e.a, b = v / e.b, l = hyp(a, b); return { px: e.x + u * e.a * e.c - v * e.b * e.s, py: e.y + u * e.a * e.s + v * e.b * e.c, nx: (a * e.c - b * e.s) / l, ny: (a * e.s + b * e.c) / l }; }); };
function along(P, N) { const n = P.length, L = [0]; for (let i = 0; i < n; i++) L.push(L[i] + hyp(P[(i + 1) % n][0] - P[i][0], P[(i + 1) % n][1] - P[i][1])); const at = d => { d = ((d % L[n]) + L[n]) % L[n]; let a = 0, b = n; while (b - a > 1) { const m = (a + b) >> 1; L[m] <= d ? a = m : b = m; } const f = (d - L[a]) / ((L[a + 1] - L[a]) || 1), p = P[a], q = P[(a + 1) % n]; return [p[0] + f * (q[0] - p[0]), p[1] + f * (q[1] - p[1])]; };
  let g = 0; for (let i = 0; i < n; i++) g += P[i][0] * P[(i + 1) % n][1] - P[(i + 1) % n][0] * P[i][1]; const sg = g > 0 ? 1 : -1, k = Math.max(1, L[n] / 40); return Array.from({ length: N }, (_, q) => { const d = L[n] * q / N, a = at(d - k), b = at(d + k), c = at(d), l = hyp(b[0] - a[0], b[1] - a[1]) || 1, nx = sg * (b[1] - a[1]) / l, ny = -sg * (b[0] - a[0]) / l; return { px: c[0] + .5 * nx, py: c[1] + .5 * ny, nx, ny }; }); }
function refine(L, r0, S, tin, tout) { const { s, w, h, noise } = S, st = .5, N = L.length, out = [], lv = [];
  for (const { px, py, nx, ny } of L) { const o = { px, py, nx, ny, ok: false };
    out.push(o); if (px < 1 || py < 1 || px > w - 2 || py > h - 2) { o.off = true; continue; }
    const pf = []; for (let d = tout; d >= -tin; d -= st) pf.push(sample(s, w, h, px + nx * d, py + ny * d));
    const i0 = Math.round(tout / st); let pk = -1e9, pi = 0; for (let i = Math.max(0, i0 - 4); i < pf.length; i++) if (pf[i] > pk + 1e-6) { pk = pf[i]; pi = i; } else if (pk > 0 && pf[i] < .6 * pk && i > i0) break;
    /* walk outwards from the peak to the lowest point before the signal rises again */
    let lo = pk, li = pi; for (let i = pi; i >= 0; i--) { if (pf[i] < lo) { lo = pf[i]; li = i; } else if (pf[i] > lo + Math.max(.18 * (pk - lo), 3 * noise) && lo < .6 * pk) break; }
    const am = pk - lo; if (am < 4.5 * noise || am < .3 * pk || pi === li) continue; const lev = lo + am / 2; let i = pi; while (i > li && pf[i] > lev) i--; const f = (lev - pf[i]) / ((pf[i + 1] - pf[i]) || 1e-9), d = tout - (i + f) * st;
    const sl = Math.max(...[-1, 0, 1].map(j => ((pf[i + 1 + j] ?? pf[i + 1]) - (pf[i + j] ?? pf[i])) / st)); o.d = d; o.am = am; o.lo = lo; o.sig = clamp(am / (2.507 * Math.max(sl, 1e-6)), 0, r0); o.ok = true; lv.push(am); }
  const ref = pct(lv, .5); let sup = 0, tot = 0; for (const o of out) { if (o.off) continue; tot++; if (o.ok && o.am < .33 * ref) o.ok = false; if (o.ok) sup++; }
  return { pts: out, sup: tot ? sup / tot : 0, sig: pct(out.filter(o => o.ok).map(o => o.sig), .5), am: ref, tot: tot / N }; }

/* ---------- size of blurred bubbles ---------- */
/* A disc of radius R seen through a Gaussian blur s: value at radius r. Table over x = (r - R) / s and y = s / R. */
let TAB = null; const NX = 81, NY = 46, yOf = j => .02 * Math.pow(100, j / (NY - 1));
function table() { if (TAB) return TAB; TAB = new Float32Array(NX * NY); const i0e = z => { if (z < 3.75) { const t = (z / 3.75) ** 2; return Math.exp(-z) * (1 + t * (3.5156229 + t * (3.0899424 + t * (1.2067492 + t * (.2659732 + t * (.0360768 + t * .0045813)))))); } const t = 3.75 / z; return (.39894228 + t * (.01328592 + t * (.00225319 + t * (-.00157565 + t * (.00916281 + t * (-.02057706 + t * (.02635537 + t * (-.01647633 + t * .00392377)))))))) / Math.sqrt(z); };
  for (let j = 0; j < NY; j++) { const R = 1 / yOf(j); for (let i = 0; i < NX; i++) { const r = Math.max(0, R + (i / 10 - 4)); const a = Math.max(0, r - 6), b = Math.min(R, r + 6); let v = 0; if (b > a) { const n = 60, h = (b - a) / n; for (let k = 0; k <= n; k++) { const t = a + k * h; v += (k === 0 || k === n ? 1 : k % 2 ? 4 : 2) * t * Math.exp(-((t - r) ** 2) / 2) * i0e(t * r); } v *= h / 3; } TAB[j * NX + i] = Math.min(1, v); } } return TAB; }
function disc(r, R, s) { if (R < .05 * s) return 0; const x = (r - R) / s; if (x > 4) return 0; const T = table(), y = clamp(Math.log(s / R / .02) / Math.log(100) * (NY - 1), 0, NY - 1.001), u = clamp((x + 4) * 10, 0, NX - 1.001), i = u | 0, j = y | 0, a = u - i, b = y - j, p = j * NX + i; return x < -4 && s < .2 * R ? 1 : (T[p] * (1 - a) + T[p + 1] * a) * (1 - b) + (T[p + NX] * (1 - a) + T[p + NX + 1] * a) * b; }
/* Blur lowers the peak, so half height moves outwards. Fit "dark disc with a brighter core, blurred" to the mean profile;
   the full contrast A0 comes from the sharp bubbles of the same picture. Returns true radius / half-height radius. */
function deblur(E, sig, S, A0) { const r0 = req(E), n = Math.max(10, Math.min(26, Math.round(r0 * 2))), pr = []; for (let i = 0; i < n; i++) { const q = 1.55 * i / (n - 1), v = [], m = Math.max(1, Math.min(28, Math.round(2 * PI * q * r0))); for (let k = 0; k < m; k++) { const t = 2 * PI * (k + .5) / m, u = q * E.a * Math.cos(t), w = q * E.b * Math.sin(t), x = E.x + u * E.c - w * E.s, y = E.y + u * E.s + w * E.c; if (x < 0 || y < 0 || x > S.w - 1 || y > S.h - 1) continue; v.push(sample(S.s, S.w, S.h, x, y)); } if (v.length) pr.push([q * r0, pct(v, .5), .4 + q]); }
  const f = p => { const R = r0 * Math.exp(p[0]), s = sig * Math.exp(p[1]), A = A0 * Math.exp(p[2]), k = 1.05 / (1 + Math.exp(-p[3])), c = .88 / (1 + Math.exp(-p[4])); let e = 0; for (const [r, v, w] of pr) { const d = (A * (disc(r, R, s) - k * disc(r, c * R, s)) - v) / A0; e += w * d * d; } return e / pr.length * 2500 + (p[2] / .13) ** 2 + (p[1] / .6) ** 2 * .5 + (p[3] / 2.5) ** 2 * .3 + (p[4] / 2) ** 2 * .3; };
  let best = null; for (const st of [[-.05, .1, 0, 1.5, 0], [-.05, .1, 0, -2, 0]]) { const r = simplex(f, st, [.08, .25, .1, 1, .8], 150); if (!best || r[0] < best[0]) best = r; } return clamp(Math.exp(best[1][0]), .6, 1.12); }
function simplex(f, x0, d, N) { const n = x0.length; let S = [x0, ...x0.map((_, i) => x0.map((v, j) => j === i ? v + d[i] : v))].map(x => [f(x), x]); for (let t = 0; t < N; t++) { S.sort((a, b) => a[0] - b[0]); if (S[n][0] - S[0][0] < 1e-5) break; const c = x0.map((_, j) => { let s = 0; for (let i = 0; i < n; i++) s += S[i][1][j]; return s / n; }), at = k => { const x = c.map((v, j) => v + k * (S[n][1][j] - v)); return [f(x), x]; }, r = at(-1); if (r[0] < S[0][0]) { const e = at(-2); S[n] = e[0] < r[0] ? e : r; } else if (r[0] < S[n - 1][0]) S[n] = r; else { const k = at(r[0] < S[n][0] ? -.5 : .5); if (k[0] < Math.min(r[0], S[n][0])) S[n] = k; else S = S.map((q, i) => { if (!i) return q; const x = q[1].map((v, j) => S[0][1][j] + .5 * (v - S[0][1][j])); return [f(x), x]; }); } } return S.sort((a, b) => a[0] - b[0])[0]; }

/* ---------- main ---------- */
const DEF = { polarity: 'auto', sens: .5, minD: 0, maxD: 0, split: true, conf: .45, smooth: 0 };
function detect(img, w, h, options, progress) {
  const opt = Object.assign({}, DEF, options), T0 = Date.now(), say = progress || (() => {});
  /* noise of the raw image (Immerkaer) sets how much smoothing is needed */
  const lap = []; for (let y = 1; y < h - 1; y += 2) for (let x = 1; x < w - 1; x += 3) { const p = y * w + x; lap.push(Math.abs(img[p - w - 1] - 2 * img[p - w] + img[p - w + 1] - 2 * img[p - 1] + 4 * img[p] - 2 * img[p + 1] + img[p + w - 1] - 2 * img[p + w] + img[p + w + 1])); }
  const sr = pct(lap, .5) / .6745 / 6, sub = []; for (let i = 0; i < w * h; i += 7) sub.push(img[i]); const lo = pct(sub, .005), hi = pct(sub, .995), rg = Math.max(hi - lo, 1e-4), snr = rg / Math.max(sr, 1e-5);
  const s0 = opt.smooth || (snr > 70 ? .6 : snr > 35 ? .9 : snr > 18 ? 1.4 : 2.1), g = blur(img, w, h, s0); say(.15);
  const bg = opt.bg ? blur(opt.bg, w, h, 1) : lighting(g, w, h); say(.35);
  let c = new Float32Array(w * h), dark = 0, bright = 0; for (let i = 0; i < w * h; i++) c[i] = (g[i] - bg[i]) / rg;
  const ab = []; for (let i = 0; i < w * h; i += 5) ab.push(Math.abs(c[i])); const n0 = Math.max(1.4826 * pct(ab, .4) * .8, .002); for (let i = 0; i < w * h; i += 3) { const v = c[i]; if (v < -5 * n0) dark -= v; else if (v > 5 * n0) bright += v; }
  const pol = opt.polarity === 'auto' ? (dark >= bright ? 'dark' : 'bright') : opt.polarity, s = c; for (let i = 0; i < w * h; i++) s[i] = pol === 'dark' ? -(g[i] - bg[i]) / Math.max(bg[i] - lo * .5, .2 * rg) : c[i];
  const strong = [], ns = []; for (let i = 0; i < w * h; i += 3) { if (s[i] > 6 * n0) strong.push(s[i]); if (Math.abs(s[i]) < 4 * n0) ns.push(Math.abs(s[i])); }
  const noise = Math.max(1.4826 * pct(ns, .5), .0015), Q = strong.length ? pct(strong, .9) : 1, Tm = Math.max(5 * noise, Q * (.34 - .28 * opt.sens));
  const lm = localMax(s, w, h, clamp(Math.round(Math.max(w, h) / 350), 2, 5)), m = new Uint8Array(w * h); for (let i = 0; i < w * h; i++) m[i] = s[i] > Tm && s[i] > .5 * lm[i] ? 1 : 0; say(.5);
  const S = { s, w, h, noise }, minD = opt.minD || 4, cs = components(m, w, h, true).list, lab = components(m, w, h, true).L, found = [], minA = PI * minD * minD / 4 * .3; let done = 0;
  for (const q of cs) { done++; if (!(done % 40)) say(.5 + .45 * done / cs.length); if (q.a < Math.max(3, minA)) continue;
    const pad = 3 + Math.round(.08 * Math.min(q.x1 - q.x0, q.y1 - q.y0)), X0 = q.x0 - pad, Y0 = q.y0 - pad, W = q.x1 - q.x0 + 1 + 2 * pad, H = q.y1 - q.y0 + 1 + 2 * pad; let b = new Uint8Array(W * H);
    for (let y = q.y0; y <= q.y1; y++) for (let x = q.x0; x <= q.x1; x++) if (lab[y * w + x] === q.id) b[(y - Y0) * W + x - X0] = 1;
    const F = fill(b, W, H, X0, Y0, w, h); b = F.o; let dt = edt(b, W, H), jobs = [[b, dt]], rin = 0, A = 0; for (let i = 0; i < W * H; i++) { if (dt[i] > rin) rin = dt[i]; if (b[i]) A++; }
    /* walls, pipes and needles: cut thin parts away, keep the round pieces that hang on them */
    if (Math.max(W, H) > 8 * rin && (Math.max(W, H) > .3 * Math.max(w, h) || A < .3 * W * H) && rin > 4) { const ro = .7 * rin, k = dt.map(v => v > ro ? 0 : 1), d2 = edt(k, W, H), t = b.map((v, i) => v && d2[i] <= ro ? 1 : 0), cc = components(t, W, H, false); jobs = cc.list.filter(c => c.a > 30).slice(0, 40).map(c => { const u = t.map((v, i) => cc.L[i] === c.id ? 1 : 0); return [u, edt(u, W, H)]; }); }
    for (const [bb, dd] of jobs) { const r = split(bb, W, H, dd, opt, F.cores); if (!r) continue; for (const o of r.list) { const e = mk(o.e.x + X0, o.e.y + Y0, o.e.a + .5, o.e.b + .5, o.e.th); const z = measure(e, o, r, S, opt, X0, Y0); if (z) { z.core = F.cores.length > 0; if (jobs.length > 1) z.conf *= .8; found.push(z); } } } }
  /* blurred or tiny single bubbles: correct the size with the blur model */
  const ok1 = found.filter(q => q && !q.shared && q.conf > .5), sharp = ok1.filter(q => q.blur < .12 * q.d / 2), A0 = pct((sharp.length > 4 ? sharp : ok1).map(q => q.am), sharp.length > 4 && pol === 'dark' ? .8 : .95);
  if (opt.deblur !== false && A0 > 0) for (const q of found) if (q && !q.shared && !q.edge && q.blur > (pol === 'dark' ? .07 : .04) * req(q.e)) { const k = deblur(q.e, q.blur, S, A0) * req(q.e) / (q.d / 2); q.a *= k; q.b *= k; q.d *= k; q.area *= k * k; if (q.poly) q.poly = q.poly.map(p => [q.x + (p[0] - q.x) * k, q.y + (p[1] - q.y) * k]); }
  /* the same bubble found twice: keep the better one */
  let list = found.filter(Boolean).sort((a, b) => (b.conf > .45) - (a.conf > .45) || b.d - a.d), res = []; for (const q of list) if (!res.some(p => hyp(p.x - q.x, p.y - q.y) < .5 * Math.min(p.d, q.d) && Math.min(p.d, q.d) / Math.max(p.d, q.d) > .7 && overlapIn(q.e, p.e) > .8 || !q.shared && q.d < p.d && (q.conf < .7 || !q.core) && hyp(p.x - q.x, p.y - q.y) < p.a && overlapIn(q.e, p.e) > .85)) res.push(q);
  const all = res.filter(q => q.d >= minD && (!opt.maxD || q.d <= opt.maxD) && q.conf > .12).sort((a, b) => b.d - a.d); all.forEach((q, i) => { q.id = i + 1; delete q.e; delete q.am; delete q.core; });
  return { w, h, bubbles: all, polarity: pol, noise, snr: Q / noise, smooth: s0, ms: Date.now() - T0 }; }
/* fill the bright core of a bubble, but leave the gap that several touching bubbles enclose */
function fill(b, W, H, X0, Y0, w, h) { const o = Uint8Array.from(b), wall = [], cores = [];
  const side = (n, at, put) => { let a = -1, z = -1; for (let i = 0; i < n; i++) if (b[at(i)]) { if (a < 0) a = i; z = i; } if (a >= 0 && z - a < .3 * Math.min(w, h)) for (let i = a; i <= z; i++) if (!o[put(i)]) { o[put(i)] = 1; wall.push(put(i)); } };
  if (X0 < 0) side(H, i => i * W - X0, i => i * W - X0 - 1); if (Y0 < 0) side(W, i => -Y0 * W + i, i => (-Y0 - 1) * W + i); if (X0 + W > w) side(H, i => i * W + w - 1 - X0, i => i * W + w - X0); if (Y0 + H > h) side(W, i => (h - 1 - Y0) * W + i, i => (h - Y0) * W + i);
  const inv = new Uint8Array(W * H); for (let i = 0; i < W * H; i++) inv[i] = o[i] ? 0 : 1; const holes = components(inv, W, H, false);
  for (const c of holes.list) { if (c.x0 === 0 || c.y0 === 0 || c.x1 === W - 1 || c.y1 === H - 1) continue; let ok = c.a < 12, X = 0, Y = 0; const bw = c.x1 - c.x0 + 3, bh = c.y1 - c.y0 + 3, t = new Uint8Array(bw * bh); for (let y = c.y0; y <= c.y1; y++) for (let x = c.x0; x <= c.x1; x++) if (holes.L[y * W + x] === c.id) { t[(y - c.y0 + 1) * bw + x - c.x0 + 1] = 1; X += x; Y += y; } if (!ok) { const p = outline(t, bw, bh); ok = c.a / (hullArea(p) + p.length / 2 + 1) > .84 && (Math.max(bw, bh) < .2 * Math.min(w, h) || Math.max(bw, bh) < .7 * Math.min(w, h) && c.a < .88 * (bw - 2) * (bh - 2)); } if (ok) { for (let y = c.y0; y <= c.y1; y++) for (let x = c.x0; x <= c.x1; x++) if (holes.L[y * W + x] === c.id) o[y * W + x] = 1; if (c.a > 3) cores.push({ x: X / c.a, y: Y / c.a, a: c.a }); } }
  for (const i of wall) o[i] = 0; const mx = cores.reduce((s, c) => Math.max(s, c.a), 0); return { o, cores: cores.filter(c => c.a > .02 * mx) }; }
const wrap = (D, i, n) => D[((i % n) + n) % n];
function loop(R, fix) { /* closed outline from the edge offsets; missing ones are bridged, outliers removed */
  const n = R.pts.length, D = R.pts.map(p => p.ok ? p.d : null); for (let i = 0; i < n; i++) if (D[i] == null) { let a = 1, b = 1; while (a < n && !wrap(R.pts, i - a, n).ok) a++; while (b < n && !wrap(R.pts, i + b, n).ok) b++; const u = wrap(R.pts, i - a, n).d ?? 0, v = wrap(R.pts, i + b, n).d ?? 0; D[i] = u + (v - u) * a / (a + b); }
  const M = D.map((_, i) => [-2, -1, 0, 1, 2].map(j => wrap(D, i + j, n)).sort((x, y) => x - y)[2]); return R.pts.map((p, i) => { const d = (wrap(M, i - 1, n) + 2 * M[i] + wrap(M, i + 1, n)) / 4 + fix; return [p.px + p.nx * d, p.py + p.ny * d]; }); }
function moments(P) { let A = 0, x = 0, y = 0, xx = 0, yy = 0, xy = 0; const n = P.length, ox = P[0][0], oy = P[0][1]; for (let i = 0; i < n; i++) { const a = P[i][0] - ox, b = P[i][1] - oy, c = P[(i + 1) % n][0] - ox, d = P[(i + 1) % n][1] - oy, k = a * d - c * b; A += k; x += (a + c) * k; y += (b + d) * k; xx += (a * a + a * c + c * c) * k; yy += (b * b + b * d + d * d) * k; xy += (a * d + 2 * a * b + 2 * c * d + c * b) * k; } A /= 2; if (Math.abs(A) < 1e-6) return null; x /= 6 * A; y /= 6 * A; xx = xx / (12 * A) - x * x; yy = yy / (12 * A) - y * y; xy = xy / (24 * A) - x * y; const t = (xx + yy) / 2, q = hyp((xx - yy) / 2, xy), a = 2 * Math.sqrt(t + q), b = 2 * Math.sqrt(Math.max(t - q, 1e-6)); A = Math.abs(A); const k = Math.sqrt(A / (PI * a * b)); return { A, e: mk(x + ox, y + oy, a * k, b * k, .5 * Math.atan2(2 * xy, xx - yy)) }; }
function measure(e, o, r, S, opt, X0, Y0) { let R = null, E = e, own = null; const tolr = () => Math.max(.45, .03 * req(E));
  if (r.single) { const N = clamp(Math.round(o.P.length / 1.2), 48, 240), Q = refine(along(o.P.map(p => [p[0] + X0, p[1] + Y0]), N), req(e), S, Math.max(3, .5 * r.rin), Math.max(2.5, .3 * r.rin)); if (Q.sup > .6 && Q.tot > .97) { const sg = Math.min(Q.sig, .5 * req(e)), P = loop(Q, sg * sg / (2 * req(e))), m = moments(P); if (m && m.A > .5 * PI * e.a * e.b && m.A < 1.8 * PI * e.a * e.b) { R = Q; E = m.e; own = { P, A: m.A * (2 * PI / N) / Math.sin(2 * PI / N) }; } } }
  if (!own) for (let it = 0; it < 2; it++) { R = refine(across(E), req(E), S, Math.max(3.5, .34 * E.b), Math.max(3, .24 * E.b)); const P = [], W = []; for (const p of R.pts) if (p.ok) { P.push([p.px + p.nx * p.d, p.py + p.ny * p.d]); W.push(p.lo > .3 * p.am ? .5 : 1); } if (P.length < 8 || R.sup < .25) break; const f = fit(P, E, { tol: tolr(), prior: .4, w: W }); if (!f || Math.abs(Math.log(req(f) / req(e))) > .35 || hyp(f.x - e.x, f.y - e.y) > .5 * req(e)) break; E = f; }
  const Z = own ? own.P : R.pts.filter(p => p.ok).map(p => [p.px + p.nx * p.d, p.py + p.ny * p.d]); let res = o.res; if (Z.length > 7) { let z = 0; for (const p of Z) z += Math.min(.3 * req(E), dist(E, p[0], p[1])) ** 2; res = Math.sqrt(z / Z.length) / req(E); }
  /* blur makes a small round edge look smaller at half height by sigma^2 / (2 r) */
  const sig = Math.min(R.sig || 0, .5 * req(E)), fix = own ? 0 : sig * sig / (2 * req(E)), A = own ? own.A : PI * (E.a + fix) * (E.b + fix), poly = own && res > .012 ? own.P : null;
  const a = E.a + fix, b = E.b + fix, d = 2 * Math.sqrt(A / PI), ext = hyp(a * E.c, b * E.s), eyt = hyp(a * E.s, b * E.c), edge = E.x - ext < 1.5 || E.y - eyt < 1.5 || E.x + ext > S.w - 2.5 || E.y + eyt > S.h - 2.5;
  const vis = 1 - clamp(res / (own ? .3 : .16), 0, 1), con = clamp((R.am || 0) / (9 * S.noise + .02), 0, 1), sup = clamp((R.sup - .15) / .6, 0, 1); let conf = Math.pow(sup, .6) * (.35 + .65 * vis) * (.4 + .6 * con);
  if (a / b > 5) conf *= .4; if (r.single && r.sol < .8) conf *= .55; if (own && r.sol < .62) conf *= .5; if (o.out > .35) conf *= R.sup > .85 && E.a < .12 * Math.min(S.w, S.h) ? .8 : .15; if (E.a > .5 * Math.min(S.w, S.h)) conf *= .5; if (R.tot < .45) conf *= .6; if (E.x < 0 || E.y < 0 || E.x > S.w || E.y > S.h) conf *= .5;
  return { e: E, x: E.x, y: E.y, a, b, th: E.th, d, area: A, ar: a / b, conf, edge, shared: !r.single, blur: sig, am: R.am || 0, sharp: clamp(1 - 2.5 * sig / d, 0, 1), res, poly }; }

/* ---------- numbers for a set of bubbles ---------- */
function stats(B, o) { /* o: {scale: length per pixel, w, h, area: pixels in all pictures, edge: false to skip the frame correction} */
  o = o || {}; const k = o.scale || 1, use = B.filter(b => !b.edge), n = use.length; if (!n) return { n: 0, cut: B.length };
  const D = use.map(b => b.d * k), W = use.map(b => { const fw = b.fw || o.w, fh = b.fh || o.h; if (!fw || o.edge === false) return 1; const ex = 2 * hyp(b.a * Math.cos(b.th), b.b * Math.sin(b.th)), ey = 2 * hyp(b.a * Math.sin(b.th), b.b * Math.cos(b.th)); return fw * fh / (Math.max(fw - ex, .1 * fw) * Math.max(fh - ey, .1 * fh)); });
  const sum = f => D.reduce((s, d, i) => s + W[i] * f(d, i), 0), N = sum(() => 1), m1 = sum(d => d) / N, m2 = sum(d => d * d) / N, m3 = sum(d => d ** 3) / N, m4 = sum(d => d ** 4) / N;
  const ord = D.map((d, i) => i).sort((a, b) => D[a] - D[b]), q = (p, f) => { const t = sum(f); let c = 0, pd = 0, pc = 0; for (const i of ord) { c += W[i] * f(D[i]); if (c >= p * t) { return pc ? pd + (D[i] - pd) * (p * t - pc) / (c - pc) : D[i]; } pd = D[i]; pc = c; } return D[ord[n - 1]]; };
  /* bootstrap 95 % range, fixed seed so that the same picture always gives the same numbers */
  let z = 12345; const rnd = () => (z = (z * 1103515245 + 12345) % 2147483648) / 2147483648, b1 = [], b3 = []; if (n > 4) for (let t = 0; t < 400; t++) { let a = 0, b = 0, c = 0, e = 0; for (let i = 0; i < n; i++) { const j = Math.floor(rnd() * n), d = D[j], w = W[j]; e += w; a += w * d; b += w * d * d; c += w * d ** 3; } b1.push(a / e); b3.push(c / b); }
  const lm = sum(d => Math.log(d)) / N, ls = Math.sqrt(sum(d => (Math.log(d) - lm) ** 2) / N), A = (o.area || (o.w && o.h ? o.w * o.h : 0)) * k * k;
  return { n, cut: B.length - n, mean: m1, sd: Math.sqrt(Math.max(0, m2 - m1 * m1) * (n > 1 ? n / (n - 1) : 1)), d32: m3 / m2, d43: m4 / m3, d30: Math.cbrt(m3), med: q(.5, () => 1), v10: q(.1, d => d ** 3), v50: q(.5, d => d ** 3), v90: q(.9, d => d ** 3), min: D[ord[0]], max: D[ord[n - 1]], ar: sum((d, i) => use[i].ar) / N, ciMean: b1.length ? [pct(b1, .025), pct(b1, .975)] : null, ci32: b3.length ? [pct(b3, .025), pct(b3, .975)] : null, gm: Math.exp(lm), gs: Math.exp(ls), perArea: A ? N / A : 0, cover: A ? B.reduce((s, b) => s + (b.edge ? .5 : 1) * b.area * k * k, 0) / A : 0, D, W }; }

/* one bubble at a point the user clicks: best closed outline around that point */
function pick(img, w, h, x, y, options) { const o = Object.assign({}, DEF, options), r = Math.round((o.reach || 90)), x0 = clamp(Math.round(x) - r, 0, w - 8), y0 = clamp(Math.round(y) - r, 0, h - 8), W = Math.min(w - x0, 2 * r), H = Math.min(h - y0, 2 * r), t = new Float32Array(W * H); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) t[j * W + i] = img[(y0 + j) * w + x0 + i];
  let best = null; for (const sens of [.5, .75, .95]) { const q = detect(t, W, H, Object.assign({}, o, { sens })); for (const b of q.bubbles) if (inside(mk(b.x, b.y, b.a, b.b, b.th), x - x0, y - y0) && (!best || b.conf > best.conf + .05)) best = b; } if (best) { best.x += x0; best.y += y0; if (best.poly) best.poly = best.poly.map(p => [p[0] + x0, p[1] + y0]); best.edge = best.x - best.a < 1 || best.y - best.a < 1 || best.x + best.a > w - 2 || best.y + best.a > h - 2; } return best; }

const API = { detect, stats, pick, blur, fit, mk, dist };
if (typeof module !== 'undefined' && module.exports) module.exports = API;
else if (typeof document === 'undefined' && root.postMessage) root.onmessage = ev => { const m = ev.data; try { const img = new Float32Array(m.img); if (m.bg) m.opt.bg = new Float32Array(m.bg); const r = m.pick ? pick(img, m.w, m.h, m.pick[0], m.pick[1], m.opt) : detect(img, m.w, m.h, m.opt, p => root.postMessage({ id: m.id, p })); root.postMessage({ id: m.id, r }); } catch (e) { root.postMessage({ id: m.id, err: String(e && e.message || e) }); } };
else root.BubbleEngine = API;
})(typeof self !== 'undefined' ? self : this);
