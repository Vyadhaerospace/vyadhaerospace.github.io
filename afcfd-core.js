/* Vyadh Aerospace · Airfoil CFD Studio core.
   Airfoil geometry (NACA 4/5 digit, .dat upload), structured C-grid with y+ wall-spacing design,
   mesh-quality checks, OpenFOAM polyMesh + case writer, zip writer, log and coefficient readers, GCI.
   Runs in the browser (window.VAF) and in node (module.exports) so the same code is tested against OpenFOAM. */
(function (root) {
  'use strict';
  const PI = Math.PI;

  /* ---------- airfoil geometry ---------- */
  function thick(x, t) { return 5 * t * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x * x * x - 0.1036 * x * x * x * x); }
  function camber4(m, p) { return x => { if (m === 0 || p === 0) return [0, 0]; return x < p ? [m / (p * p) * (2 * p * x - x * x), 2 * m / (p * p) * (p - x)] : [m / ((1 - p) * (1 - p)) * (1 - 2 * p + 2 * p * x - x * x), 2 * m / ((1 - p) * (1 - p)) * (p - x)]; }; }
  const N5 = { 1: [0.0580, 361.4], 2: [0.1260, 51.64], 3: [0.2025, 15.957], 4: [0.2900, 6.643], 5: [0.3910, 3.230] };
  function camber5(L, P) { const [m, k1] = N5[P], s = (L * 0.15) / 0.3; return x => x < m ? [s * k1 / 6 * (x * x * x - 3 * m * x * x + m * m * (3 - m) * x), s * k1 / 6 * (3 * x * x - 6 * m * x + m * m * (3 - m))] : [s * k1 * m * m * m / 6 * (1 - x), -s * k1 * m * m * m / 6]; }
  /* dense closed loop: lower TE -> LE -> upper TE */
  function fromCamber(cf, t, n) {
    n = n || 1200; const up = [], lo = [];
    for (let k = 0; k <= n; k++) { const b = PI * k / n, x = 0.5 * (1 - Math.cos(b)), [yc, dy] = cf(x), yt = thick(x, t), th = Math.atan(dy); up.push([x - yt * Math.sin(th), yc + yt * Math.cos(th)]); lo.push([x + yt * Math.sin(th), yc - yt * Math.cos(th)]); }
    return lo.reverse().concat(up.slice(1));
  }
  function naca(code) {
    code = String(code).replace(/\D/g, '');
    if (code.length === 4) { const m = +code[0] / 100, p = +code[1] / 10, t = +code.slice(2) / 100; if (t <= 0 || t > 0.4 || (m > 0 && p === 0)) throw new Error('NACA 4-digit: thickness 1-40% and a camber position when cambered'); return { name: 'NACA ' + code, loop: fromCamber(camber4(m, p), t) }; }
    if (code.length === 5) { const L = +code[0], P = +code[1], Q = +code[2], t = +code.slice(3) / 100; if (Q !== 0 || !N5[P] || L < 1 || t <= 0) throw new Error('NACA 5-digit: standard (non-reflexed) series like 23012 only'); return { name: 'NACA ' + code, loop: fromCamber(camber5(L, P), t) }; }
    throw new Error('Type a 4-digit (e.g. 2412) or 5-digit (e.g. 23012) NACA code');
  }
  /* coordinates file: Selig (TE->upper->LE->lower->TE) or Lednicer (counts line, then upper LE->TE, then lower LE->TE) */
  function parseDat(text) {
    const rows = []; let name = '';
    text.split(/\r?\n/).forEach(l => { const m = l.trim().split(/[\s,;]+/).map(Number); if (m.length >= 2 && m.every(v => isFinite(v)) && l.trim()) rows.push([m[0], m[1]]); else if (!rows.length && l.trim() && !name) name = l.trim().slice(0, 60); });
    if (rows.length < 10) throw new Error('Could not find enough x y pairs in the file');
    let pts = rows;
    if (rows[0][0] > 1.5 && rows[0][1] > 1.5) { const nu = Math.round(rows[0][0]), u = rows.slice(1, 1 + nu), l = rows.slice(1 + nu); pts = u.slice().reverse().concat(l.slice(1)); }
    /* chord line: TE = mid of first/last point, LE = farthest point from TE */
    const n = pts.length, te = [(pts[0][0] + pts[n - 1][0]) / 2, (pts[0][1] + pts[n - 1][1]) / 2]; let li = 0, dm = 0;
    pts.forEach((p, i) => { const d = Math.hypot(p[0] - te[0], p[1] - te[1]); if (d > dm) { dm = d; li = i; } });
    const le = pts[li], c = dm, ang = Math.atan2(te[1] - le[1], te[0] - le[0]), ca = Math.cos(-ang), sa = Math.sin(-ang);
    let q = pts.map(p => { const x = p[0] - le[0], y = p[1] - le[1]; return [(x * ca - y * sa) / c, (x * sa + y * ca) / c]; });
    /* orient as lower TE -> LE -> upper TE */
    const before = q.slice(0, li + 1), mean = before.reduce((s, p) => s + p[1], 0) / before.length;
    if (mean > 0) q = q.reverse();
    /* close the trailing edge: move both TE points to their mid point */
    const a = q[0], b = q[q.length - 1], mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], gap = Math.hypot(a[0] - b[0], a[1] - b[1]);
    /* close the gap smoothly: shift each surface by an amount growing linearly from the LE to the TE */
    let lei = 0; q.forEach((p, i) => { if (p[0] < q[lei][0]) lei = i; });
    const dl = [a[0] - mid[0], a[1] - mid[1]], du = [b[0] - mid[0], b[1] - mid[1]];
    q = q.map((p, i) => { const d = i <= lei ? dl : du, w = Math.max(0, Math.min(1, p[0])); return [p[0] - d[0] * w, p[1] - d[1] * w]; });
    return { name: name || 'Uploaded airfoil', loop: resampleLoop(q, 1600), teGap: gap };
  }
  /* centripetal Catmull-Rom resample of a polyline by arc length */
  function resampleLoop(p, n) {
    const s = [0]; for (let i = 1; i < p.length; i++) s.push(s[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
    const L = s[s.length - 1], out = []; let k = 1;
    for (let j = 0; j <= n; j++) { const t = L * j / n; while (k < p.length - 1 && s[k] < t) k++; const i = k - 1, u = (t - s[i]) / Math.max(1e-12, s[k] - s[i]), P0 = p[Math.max(0, i - 1)], P1 = p[i], P2 = p[k], P3 = p[Math.min(p.length - 1, k + 1)];
      const cr = (a, b, c, d) => 0.5 * ((2 * b) + (-a + c) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (-a + 3 * b - 3 * c + d) * u * u * u); out.push([cr(P0[0], P1[0], P2[0], P3[0]), cr(P0[1], P1[1], P2[1], P3[1])]); }
    return out;
  }

  /* ---------- flow conditions and wall spacing ---------- */
  function flow(o) {
    const nu = o.nu || 1.5e-5, c = o.chord || 1, U = o.U != null ? o.U : (o.Re * nu / c), Re = U * c / nu;
    const Cf = 0.026 / Math.pow(Re, 1 / 7), ut = U * Math.sqrt(Cf / 2), y1 = (o.yplus || 1) * nu / ut; /* centre of first cell */
    return { U, nu, c, Re, Cf, utau: ut, ycentre: y1, dy1: 2 * y1 };
  }
  function geomSum(d1, r, n) { return Math.abs(r - 1) < 1e-9 ? d1 * n : d1 * (Math.pow(r, n) - 1) / (r - 1); }
  function solveRatio(d1, n, L) { if (d1 * n >= L) return 1; let lo = 1 + 1e-9, hi = 2; while (geomSum(d1, hi, n) < L) hi *= 1.5; for (let k = 0; k < 200; k++) { const m = (lo + hi) / 2; if (geomSum(d1, m, n) < L) lo = m; else hi = m; } return (lo + hi) / 2; }
  function cellsForRatio(d1, r, L) { return Math.ceil(Math.log(1 + L * (r - 1) / d1) / Math.log(r)); }

  /* ---------- surface distribution ---------- */
  function sideArc(pts) { const s = [0]; for (let i = 1; i < pts.length; i++) s.push(s[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); return s; }
  function at(pts, s, t) { let k = 1; while (k < s.length - 1 && s[k] < t) k++; const u = (t - s[k - 1]) / Math.max(1e-15, s[k] - s[k - 1]); return [pts[k - 1][0] + (pts[k][0] - pts[k - 1][0]) * u, pts[k - 1][1] + (pts[k][1] - pts[k - 1][1]) * u]; }
  /* N cells along one side from LE (s=0) to TE (s=L); spacing grows linearly from both ends up to hmax */
  function distribute(L, N, le, te) {
    const h = s => Math.min(16, le + 9 * s, te + 9 * (L - s)), M = 4000, G = [0];
    for (let k = 1; k <= M; k++) { const a = L * (k - 1) / M, b = L * k / M; G.push(G[k - 1] + (b - a) * 0.5 * (1 / h(a) + 1 / h(b))); }
    const out = [0]; let k = 1;
    for (let j = 1; j < N; j++) { const g = G[M] * j / N; while (G[k] < g) k++; const u = (g - G[k - 1]) / (G[k] - G[k - 1]); out.push(L * (k - 1 + u) / M); }
    out.push(L); return out;
  }

  /* ---------- C-grid ---------- */
  function cgrid(af, o) {
    const fl = flow(o), Ns = o.ns || 128, Nw = o.nw || 64, NJ = o.nj || 128, R = o.farfield || 100, Lw = o.wake || R, leC = o.le || 1, teC = o.te || 1.6;
    const loop = af.loop; let li = 0; loop.forEach((p, i) => { if (p[0] < loop[li][0]) li = i; });
    const lower = loop.slice(0, li + 1).reverse(), upper = loop.slice(li); /* both LE -> TE */
    const sl = sideArc(lower), su = sideArc(upper), dl = distribute(sl[sl.length - 1], Ns, leC, teC), du = distribute(su[su.length - 1], Ns, leC, teC);
    const lowPts = dl.map(t => at(lower, sl, t)).reverse(), upPts = du.map(t => at(upper, su, t)); /* lower TE->LE, upper LE->TE */
    const surf = lowPts.concat(upPts.slice(1)); /* 2Ns+1 points */
    const TE = [(surf[0][0] + surf[2 * Ns][0]) / 2, (surf[0][1] + surf[2 * Ns][1]) / 2]; surf[0] = TE.slice(); surf[2 * Ns] = TE.slice();
    const hTE = 0.5 * (Math.hypot(surf[1][0] - TE[0], surf[1][1] - TE[1]) + Math.hypot(surf[2 * Ns - 1][0] - TE[0], surf[2 * Ns - 1][1] - TE[1]));
    const hLE = Math.hypot(surf[Ns + 1][0] - surf[Ns][0], surf[Ns + 1][1] - surf[Ns][1]);
    /* wake: from the TE along the bisector, turning to the free stream when wake-aligned */
    const rw = solveRatio(hTE, Nw, Lw), bis = (() => { const a = [surf[1][0] - TE[0], surf[1][1] - TE[1]], b = [surf[2 * Ns - 1][0] - TE[0], surf[2 * Ns - 1][1] - TE[1]], la = Math.hypot(...a), lb = Math.hypot(...b), v = [-(a[0] / la + b[0] / lb), -(a[1] / la + b[1] / lb)], lv = Math.hypot(...v) || 1; return [v[0] / lv, v[1] / lv]; })();
    const aw = o.wakeAligned ? (o.alpha || 0) * PI / 180 : 0, fs = [Math.cos(aw), Math.sin(aw)], wake = [TE.slice()]; let s = 0, p = TE.slice();
    for (let k = 1; k <= Nw; k++) { const ds = hTE * Math.pow(rw, k - 1), t = Math.min(1, (s + ds / 2) / 1.0), w = t * t * (3 - 2 * t), d = [bis[0] * (1 - w) + fs[0] * w, bis[1] * (1 - w) + fs[1] * w], ld = Math.hypot(...d); p = [p[0] + d[0] / ld * ds, p[1] + d[1] / ld * ds]; s += ds; wake.push(p.slice()); }
    const A = wake.slice().reverse().concat(surf.slice(1), wake.slice(1)); /* NI points: lower wake (outlet->TE), surface, upper wake (TE->outlet) */
    const NI = A.length, iT0 = Nw, iT1 = Nw + 2 * Ns;
    /* outward normals */
    const nrm = A.map((q, i) => { const a = A[Math.max(0, i - 1)], b = A[Math.min(NI - 1, i + 1)]; let t = [b[0] - a[0], b[1] - a[1]]; const l = Math.hypot(...t); return [-t[1] / l, t[0] / l]; });
    for (let i = 0; i < Nw; i++) { nrm[i] = [0, -1]; nrm[NI - 1 - i] = [0, 1]; } /* wake cut: exactly vertical so both sides match */
    { const nb = [nrm[iT0 + 1][0] + nrm[iT0 - 1][0], nrm[iT0 + 1][1] + nrm[iT0 - 1][1]], l = Math.hypot(...nb); nrm[iT0] = [nb[0] / l, nb[1] / l]; const nc = [nrm[iT1 - 1][0] + nrm[iT1 + 1][0], nrm[iT1 - 1][1] + nrm[iT1 + 1][1]], l2 = Math.hypot(...nc); nrm[iT1] = [nc[0] / l2, nc[1] / l2]; }
    /* smooth only the surface normals next to the trailing edge; wake normals stay exactly at right angles to the cut */
    for (let pass = 0; pass < 4; pass++) { const c = nrm.map(v => v.slice()); for (let i = Math.max(1, iT0 - 12); i <= iT1 + 12 && i < NI - 1; i++) { if (i > iT0 + 12 && i < iT1 - 12) continue; const v = [c[i - 1][0] + 2 * c[i][0] + c[i + 1][0], c[i - 1][1] + 2 * c[i][1] + c[i + 1][1]], l = Math.hypot(...v); nrm[i] = [v[0] / l, v[1] / l]; } }
    /* outer C boundary: lines y = -R / +R over the wake, half circle round the front centred on the TE */
    /* outer points by a parameter u along the C curve (bottom line, half circle, top line), then smoothed so that
       the spacing on the outer boundary changes gradually instead of jumping at the trailing edge */
    const xEnd = Math.max(A[0][0], A[NI - 1][0]), Lb = xEnd - TE[0], U = 2 * Lb + PI * R;
    const cpt = u => { if (u <= Lb) return [xEnd - u, TE[1] - R]; if (u >= Lb + PI * R) return [TE[0] + (u - Lb - PI * R), TE[1] + R]; const phi = 1.5 * PI - (u - Lb) / R; return [TE[0] + R * Math.cos(phi), TE[1] + R * Math.sin(phi)]; };
    let uo = A.map((q, i) => { if (i <= iT0) return Math.max(0, Math.min(Lb, xEnd - q[0])); if (i >= iT1) return Lb + PI * R + Math.max(0, Math.min(Lb, q[0] - TE[0])); const lowSide = i <= iT0 + Ns, f = lowSide ? (i - iT0) / Ns : (i - iT0 - Ns) / Ns; return Lb + (lowSide ? f : 1 + f) * 0.5 * PI * R; });
    uo[0] = 0; uo[NI - 1] = U; for (let pass = 0; pass < (o.outerSmooth != null ? o.outerSmooth : 400); pass++) { const c = uo.slice(); for (let i = 1; i < NI - 1; i++) uo[i] = c[i] + 0.5 * (0.5 * (c[i - 1] + c[i + 1]) - c[i]); }
    const O = uo.map(cpt);
    /* wall-normal spacing and blending from orthogonal extrusion to straight lines to the outer boundary */
    const r = solveRatio(fl.dy1, NJ, R);
    /* first-cell height per column: the wall value on the airfoil, growing along the wake (0.2% of the distance from the TE, at most a quarter of the local wake spacing) */
    const dy1i = A.map((q, i) => { if (i > iT0 && i < iT1) return fl.dy1; const m = i <= iT0 ? i : NI - 1 - i, xs = Math.hypot(q[0] - TE[0], q[1] - TE[1]), hi = Math.hypot(A[Math.min(NI - 1, m + 1)][0] - A[Math.max(0, m - 1)][0], A[Math.min(NI - 1, m + 1)][1] - A[Math.max(0, m - 1)][1]) / 2; return Math.max(fl.dy1, Math.min((o.wakeGrow || 0) * xs, 0.25 * hi)); });
    const dcol = dy1i.map(a => { const rr = solveRatio(a, NJ, R), out = []; for (let j = 0; j <= NJ; j++) out.push(geomSum(a, rr, j)); return out; }), d = dcol[iT0 + Ns];
    /* where neighbouring normals converge (the corner at the trailing edge), extrusion lines would cross:
       limit the orthogonal layer there to a fraction of the crossing distance */
    const L0 = o.orthoLayer || 0.04, Dc = new Float64Array(NI).fill(1e9);
    for (let i = 0; i < NI - 1; i++) { const sx = A[i + 1][0] - A[i][0], sy = A[i + 1][1] - A[i][1], sl = Math.hypot(sx, sy), rate = (sx * (nrm[i + 1][0] - nrm[i][0]) + sy * (nrm[i + 1][1] - nrm[i][1])) / sl; if (rate < 0) { const dc = sl / -rate; Dc[i] = Math.min(Dc[i], dc); Dc[i + 1] = Math.min(Dc[i + 1], dc); } }
    let Li = Array.from(Dc, v => Math.min(L0, 0.3 * v));
    if ((o.blend || 'smooth') === 'global') { const m = Math.max(2e-3, Math.min(...Li)); Li = Li.map(() => m); }
    else { let lg = Li.map(v => Math.log(v)); for (let pass = 0; pass < 3; pass++) lg = lg.map((v, i) => Math.min(v, lg[Math.max(0, i - 3)], lg[Math.min(NI - 1, i + 3)])); for (let pass = 0; pass < (o.blendPasses || 60); pass++) lg = lg.map((v, i) => Math.min(v, 0.25 * (lg[Math.max(0, i - 1)] + 2 * v + lg[Math.min(NI - 1, i + 1)]))); Li = lg.map(Math.exp); }
    const X = new Float64Array(NI * (NJ + 1)), Y = new Float64Array(NI * (NJ + 1));
    for (let i = 0; i < NI; i++) { const la = Math.log(Li[i]), lb = Math.log(Math.min(0.6 * R, 25 * Li[i])), a = A[i], n = nrm[i];
      const dd = dcol[i]; for (let j = 0; j <= NJ; j++) { const sg = dd[j] / dd[NJ], t = dd[j] <= 0 ? 0 : Math.max(0, Math.min(1, (Math.log(dd[j]) - la) / (lb - la))), w = t * t * (3 - 2 * t), k = j * NI + i; X[k] = a[0] + n[0] * dd[j] * (1 - w) + (O[i][0] - a[0]) * sg * w; Y[k] = a[1] + n[1] * dd[j] * (1 - w) + (O[i][1] - a[1]) * sg * w; } }
    /* the two sides of the wake cut must be the same points */
    for (let i = 0; i <= iT0; i++) { const k = i, m = NI - 1 - i; X[m] = X[k]; Y[m] = Y[k]; }
    return { name: af.name, NI, NJ, Ns, Nw, iT0, iT1, X, Y, TE, flow: fl, ratioJ: r, ratioW: rw, hTE, hLE, R, Lw, cells: (NI - 1) * NJ, surf };
  }

  /* ---------- quality ---------- */
  function quality(g) {
    const { NI, NJ, X, Y, iT0, iT1 } = g, P = (i, j) => [X[j * NI + i], Y[j * NI + i]];
    const nc = (NI - 1) * NJ, cx = new Float64Array(nc), cy = new Float64Array(nc), area = new Float64Array(nc);
    let neg = 0, minA = 1e30, arMax = 0, arWall = 0;
    for (let j = 0; j < NJ; j++) for (let i = 0; i < NI - 1; i++) {
      const a = P(i, j), b = P(i + 1, j), c = P(i + 1, j + 1), dd = P(i, j + 1), k = j * (NI - 1) + i;
      const A2 = 0.5 * ((a[0] * b[1] - b[0] * a[1]) + (b[0] * c[1] - c[0] * b[1]) + (c[0] * dd[1] - dd[0] * c[1]) + (dd[0] * a[1] - a[0] * dd[1]));
      area[k] = A2; cx[k] = (a[0] + b[0] + c[0] + dd[0]) / 4; cy[k] = (a[1] + b[1] + c[1] + dd[1]) / 4; if (A2 <= 0) neg++; minA = Math.min(minA, Math.abs(A2));
      const e = [Math.hypot(b[0] - a[0], b[1] - a[1]), Math.hypot(c[0] - b[0], c[1] - b[1]), Math.hypot(dd[0] - c[0], dd[1] - c[1]), Math.hypot(a[0] - dd[0], a[1] - dd[1])], ar = Math.max(...e) / Math.min(...e); if (ar > arMax) arMax = ar; if (j === 0 && ar > arWall) arWall = ar;
    }
    /* non-orthogonality and skewness on internal faces, OpenFOAM style */
    let noMax = 0, noSum = 0, nf = 0, skMax = 0, noBad = 0, worst = null;
    const face = (c1, c2, p1, p2) => {
      const ex = p2[0] - p1[0], ey = p2[1] - p1[1], nx = ey, ny = -ex, dx = cx[c2] - cx[c1], dy = cy[c2] - cy[c1], ln = Math.hypot(nx, ny), ld = Math.hypot(dx, dy);
      const cs = Math.abs(nx * dx + ny * dy) / (ln * ld), ang = Math.acos(Math.min(1, cs)) * 180 / PI; noSum += ang; nf++; if (ang > noMax) { noMax = ang; worst = [(p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2]; } if (ang > 70) noBad++;
      /* skewness: distance from face centre to where the centre-to-centre line crosses the face, over the centre distance */
      const fm = [(p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2], den = ex * dy - ey * dx; if (Math.abs(den) > 1e-30) { const t = ((p1[0] - cx[c1]) * ey - (p1[1] - cy[c1]) * ex) / (-den) * -1, ix = cx[c1] + dx * t, iy = cy[c1] + dy * t, sk = Math.hypot(ix - fm[0], iy - fm[1]) / ld; if (sk > skMax) skMax = sk; }
    };
    for (let j = 0; j < NJ; j++) for (let i = 1; i < NI - 1; i++) face(j * (NI - 1) + i - 1, j * (NI - 1) + i, P(i, j), P(i, j + 1));
    for (let j = 1; j < NJ; j++) for (let i = 0; i < NI - 1; i++) face((j - 1) * (NI - 1) + i, j * (NI - 1) + i, P(i, j), P(i + 1, j));
    for (let i = 0; i < iT0; i++) face(i, NI - 2 - i, P(i, 0), P(i + 1, 0));
    /* growth ratios between neighbouring cells */
    let grJ = 0, grI = 0; for (let j = 1; j < NJ; j++) for (let i = 0; i < NI - 1; i += 4) { const a = Math.abs(area[(j - 1) * (NI - 1) + i]), b = Math.abs(area[j * (NI - 1) + i]), q = Math.max(a / b, b / a); /* area ratio in j is close to the spacing ratio */ if (q > grJ) grJ = q; }
    for (let j = 0; j < NJ; j += 4) for (let i = 1; i < NI - 1; i++) { const a = Math.abs(area[j * (NI - 1) + i - 1]), b = Math.abs(area[j * (NI - 1) + i]), q = Math.max(a / b, b / a); if (q > grI) grI = q; }
    return { cells: nc, negative: neg, minArea: minA, aspectMax: arMax, aspectWall: arWall, nonOrthoMax: noMax, nonOrthoAvg: noSum / nf, nonOrthoBad: noBad, skewMax: skMax, growthJ: grJ, growthI: grI, worstAt: worst };
  }
  /* plain-language checks with one-click fixes */
  function advise(g, q, o) {
    const out = [], add = (level, title, what, fix) => out.push({ level, title, what, fix });
    if (q.negative) add('bad', 'Folded cells: ' + q.negative, 'Some cells are turned inside out, so the solver cannot run. This happens when grid lines cross, usually near the trailing edge or when the far field is very close.', { label: 'Use a thinner orthogonal layer and more normal cells', set: { orthoLayer: 0.02, nj: Math.round(g.NJ * 1.25) } });
    else add('ok', 'No folded cells', 'Every cell has a positive area.');
    if (g.ratioJ > 1.25) add('bad', 'Normal growth ratio ' + g.ratioJ.toFixed(3), 'Each cell away from the wall is more than 25% taller than the one below it. The boundary layer and the wake are then smeared and drag is usually too high.', { label: 'Add normal cells for a 1.15 ratio', set: { nj: cellsForRatio(g.flow.dy1, 1.15, g.R) } });
    else if (g.ratioJ > 1.18) add('warn', 'Normal growth ratio ' + g.ratioJ.toFixed(3), 'Acceptable, but 1.1 to 1.15 resolves the boundary layer better.', { label: 'Add normal cells for a 1.15 ratio', set: { nj: cellsForRatio(g.flow.dy1, 1.15, g.R) } });
    else add('ok', 'Normal growth ratio ' + g.ratioJ.toFixed(3), 'Smooth growth away from the wall.');
    if (g.ratioW > 1.25) add('warn', 'Wake growth ratio ' + g.ratioW.toFixed(3), 'Wake cells grow quickly, so the wake diffuses numerically. Drag needs a resolved wake behind the trailing edge.', { label: 'Add wake cells', set: { nw: Math.round(g.Nw * 1.4) } });
    else add('ok', 'Wake growth ratio ' + g.ratioW.toFixed(3), 'The wake is resolved downstream of the trailing edge.');
    if (q.nonOrthoMax > 70) add('bad', 'Non-orthogonality ' + q.nonOrthoMax.toFixed(1) + '°', 'Face normals and cell-centre lines are far apart somewhere. OpenFOAM needs extra correctors and may diverge.', { label: 'Thicken the orthogonal layer', set: { orthoLayer: 0.08 } });
    else if (q.nonOrthoMax > 45) add('warn', 'Non-orthogonality ' + q.nonOrthoMax.toFixed(1) + '°', 'Fine for steady runs; the case already uses corrected Laplacian schemes.');
    else add('ok', 'Non-orthogonality ' + q.nonOrthoMax.toFixed(1) + '°', 'Grid lines leave the wall at right angles.');
    if (q.skewMax > 4) add('warn', 'Skewness ' + q.skewMax.toFixed(2), 'Some faces are far off the line between cell centres; gradients there are less accurate.', { label: 'More surface points', set: { ns: Math.round(g.Ns * 1.3) } });
    else add('ok', 'Skewness ' + q.skewMax.toFixed(2), 'Below the OpenFOAM limit of 4.');
    const yp = o.yplus || 1;
    if (yp > 5 && yp < 30) add('warn', 'y⁺ ' + yp + ' is in the buffer layer', 'Neither a wall-resolved nor a wall-function treatment is accurate between y⁺ 5 and 30. Choose about 1 (resolve the wall) or 30 to 100 (wall functions).', { label: 'Resolve the wall (y⁺ = 1)', set: { yplus: 1 } });
    else add('ok', 'Wall spacing for y⁺ ≈ ' + yp, 'First cell height ' + g.flow.dy1.toExponential(2) + ' m, estimated from a flat-plate skin-friction law.');
    if (g.R < 40) add('warn', 'Far field at ' + g.R + ' chords', 'Close boundaries change lift by a few percent. 100 chords or more is standard for validation.', { label: 'Far field 100 chords', set: { farfield: 100 } });
    return out;
  }

  /* ---------- OpenFOAM writer ---------- */
  const hdr = (cls, obj, loc, note) => `/*--------------------------------*- C++ -*----------------------------------*\\\n  Written by Vyadh Aerospace Airfoil CFD Studio, vyadhaerospace.online\n\\*---------------------------------------------------------------------------*/\nFoamFile\n{\n    version     2.0;\n    format      ascii;\n    class       ${cls};\n${note ? `    note        "${note}";\n` : ''}${loc ? `    location    "${loc}";\n` : ''}    object      ${obj};\n}\n// * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * * //\n\n`;
  const fmt = v => { const s = (+v.toPrecision(9)).toString(); return s; };
  function polyMesh(g, depth) {
    depth = depth || 1; const { NI, NJ, X, Y, iT0, iT1 } = g, NC = NI - 1;
    /* point ids: wake-cut points on the upper side reuse the lower ids */
    const id = new Int32Array(NI * (NJ + 1)).fill(-1); let np = 0;
    for (let j = 0; j <= NJ; j++) for (let i = 0; i < NI; i++) { if (j === 0 && i >= iT1) { id[i] = id[NI - 1 - i]; continue; } id[j * NI + i] = np++; }
    const px = new Float64Array(np), py = new Float64Array(np);
    for (let k = 0; k < NI * (NJ + 1); k++) { const p = id[k]; px[p] = X[k]; py[p] = Y[k]; }
    const cell = (i, j) => j * NC + i, nc = NC * NJ, cxy = c => { const i = c % NC, j = (c - i) / NC, k = [j * NI + i, j * NI + i + 1, (j + 1) * NI + i + 1, (j + 1) * NI + i]; let x = 0, y = 0; k.forEach(q => { x += X[q]; y += Y[q]; }); return [x / 4, y / 4]; };
    const internal = [], bWall = [], bFar = [], bEmpty = [];
    /* in-plane edge (pa -> pb) between owner o and neighbour n (or boundary); oriented so the normal points away from o */
    const edgeFace = (pa, pb, o) => { const c = cxy(o), mx = (px[pa] + px[pb]) / 2 - c[0], my = (py[pa] + py[pb]) / 2 - c[1], ex = px[pb] - px[pa], ey = py[pb] - py[pa]; /* face (pa, pb, pb', pa') has normal along (ey, -ex) */ return (ey * mx - ex * my) >= 0 ? [pa, pb, pb + np, pa + np] : [pb, pa, pa + np, pb + np]; };
    for (let j = 0; j < NJ; j++) for (let i = 0; i < NC; i++) {
      const c = cell(i, j);
      if (i + 1 < NC) internal.push([c, cell(i + 1, j), edgeFace(id[j * NI + i + 1], id[(j + 1) * NI + i + 1], c)]); else bFar.push([c, edgeFace(id[j * NI + i + 1], id[(j + 1) * NI + i + 1], c)]);
      if (i === 0) bFar.push([c, edgeFace(id[j * NI], id[(j + 1) * NI], c)]);
      if (j + 1 < NJ) internal.push([c, cell(i, j + 1), edgeFace(id[(j + 1) * NI + i], id[(j + 1) * NI + i + 1], c)]); else bFar.push([c, edgeFace(id[(j + 1) * NI + i], id[(j + 1) * NI + i + 1], c)]);
      if (j === 0) { if (i >= iT0 && i < iT1) bWall.push([c, edgeFace(id[i], id[i + 1], c)]); else if (i < iT0) internal.push([c, cell(NC - 1 - i, 0), edgeFace(id[i], id[i + 1], c)]); }
      /* front (z = 0, normal -z) and back (z = depth, normal +z) */
      const q = [id[j * NI + i], id[j * NI + i + 1], id[(j + 1) * NI + i + 1], id[(j + 1) * NI + i]], a2 = (px[q[1]] - px[q[0]]) * (py[q[3]] - py[q[0]]) - (py[q[1]] - py[q[0]]) * (px[q[3]] - px[q[0]]);
      const ccw = a2 > 0 ? q : q.slice().reverse(); bEmpty.push([c, [ccw[0], ccw[3], ccw[2], ccw[1]]]); bEmpty.push([c, ccw.map(v => v + np)]);
    }
    internal.forEach(f => { if (f[0] > f[1]) { const t = f[0]; f[0] = f[1]; f[1] = t; f[2] = [f[2][1], f[2][0], f[2][3], f[2][2]]; } });
    internal.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const faces = [], owner = [], nb = [];
    internal.forEach(f => { faces.push(f[2]); owner.push(f[0]); nb.push(f[1]); });
    const patches = [['aerofoil', 'wall', bWall], ['farfield', 'patch', bFar], ['frontAndBack', 'empty', bEmpty]], bnd = []; let start = faces.length;
    patches.forEach(([n, t, L]) => { bnd.push([n, t, L.length, start]); L.forEach(f => { faces.push(f[1]); owner.push(f[0]); }); start += L.length; });
    const nF = faces.length, nI = internal.length, note = `nPoints:${2 * np}  nCells:${nc}  nFaces:${nF}  nInternalFaces:${nI}`;
    const lines = []; for (let k = 0; k < np; k++) lines.push(`(${fmt(px[k])} ${fmt(py[k])} 0)`); for (let k = 0; k < np; k++) lines.push(`(${fmt(px[k])} ${fmt(py[k])} ${depth})`);
    const files = {};
    files['points'] = hdr('vectorField', 'points', 'constant/polyMesh') + `${2 * np}\n(\n${lines.join('\n')}\n)\n`;
    files['faces'] = hdr('faceList', 'faces', 'constant/polyMesh') + `${nF}\n(\n${faces.map(f => '4(' + f.join(' ') + ')').join('\n')}\n)\n`;
    files['owner'] = hdr('labelList', 'owner', 'constant/polyMesh', note) + `${nF}\n(\n${owner.join('\n')}\n)\n`;
    files['neighbour'] = hdr('labelList', 'neighbour', 'constant/polyMesh', note) + `${nI}\n(\n${nb.join('\n')}\n)\n`;
    files['boundary'] = hdr('polyBoundaryMesh', 'boundary', 'constant/polyMesh') + `${bnd.length}\n(\n${bnd.map(([n, t, c, s]) => `    ${n}\n    {\n        type            ${t};\n${t === 'wall' ? '        inGroups        List<word> 1(wall);\n' : ''}        nFaces          ${c};\n        startFace       ${s};\n    }`).join('\n')}\n)\n`;
    return { files, nPoints: 2 * np, nCells: nc, nFaces: nF, nInternal: nI };
  }

  /* free-stream turbulence (NASA Turbulence Modeling Resource practice) */
  function turbInflow(fl, model) { const I = 0.00052, k = 1.5 * Math.pow(I * fl.U, 2), nutR = 0.009, om = k / (nutR * fl.nu); return model === 'SA' ? { nuTilda: 3 * fl.nu, nut: 0.21 * fl.nu } : { k, omega: om, nut: nutR * fl.nu }; }
  function caseFiles(g, c) {
    /* c: { alpha, model: 'kOmegaSST'|'SA', iters, depth } */
    const fl = g.flow, a = c.alpha * PI / 180, U = [fl.U * Math.cos(a), fl.U * Math.sin(a)], T = turbInflow(fl, c.model), D = c.depth || 1, SA = c.model === 'SA';
    const v = x => `(${fmt(x[0])} ${fmt(x[1])} 0)`, f = {};
    const field = (cls, obj, dim, internal, bc) => hdr(cls, obj, '0') + `dimensions      ${dim};\n\ninternalField   ${internal};\n\nboundaryField\n{\n${bc}\n    frontAndBack\n    {\n        type            empty;\n    }\n}\n`;
    const bc = (name, body) => `    ${name}\n    {\n${body.split('\n').map(l => '        ' + l).join('\n')}\n    }\n`;
    f['0/U'] = field('volVectorField', 'U', '[0 1 -1 0 0 0 0]', `uniform ${v(U)}`, bc('aerofoil', 'type            noSlip;') + bc('farfield', `type            freestreamVelocity;\nfreestreamValue uniform ${v(U)};\nvalue           uniform ${v(U)};`));
    f['0/p'] = field('volScalarField', 'p', '[0 2 -2 0 0 0 0]', 'uniform 0', bc('aerofoil', 'type            zeroGradient;') + bc('farfield', 'type            freestreamPressure;\nfreestreamValue uniform 0;\nvalue           uniform 0;'));
    const io = (val) => `type            inletOutlet;\ninletValue      uniform ${fmt(val)};\nvalue           uniform ${fmt(val)};`;
    if (SA) {
      f['0/nuTilda'] = field('volScalarField', 'nuTilda', '[0 2 -1 0 0 0 0]', `uniform ${fmt(T.nuTilda)}`, bc('aerofoil', 'type            fixedValue;\nvalue           uniform 0;') + bc('farfield', io(T.nuTilda)));
      f['0/nut'] = field('volScalarField', 'nut', '[0 2 -1 0 0 0 0]', `uniform ${fmt(T.nut)}`, bc('aerofoil', 'type            nutUSpaldingWallFunction;\nvalue           uniform 0;') + bc('farfield', `type            calculated;\nvalue           uniform ${fmt(T.nut)};`));
    } else {
      f['0/k'] = field('volScalarField', 'k', '[0 2 -2 0 0 0 0]', `uniform ${fmt(T.k)}`, bc('aerofoil', 'type            kqRWallFunction;\nvalue           uniform 0;') + bc('farfield', io(T.k)));
      f['0/omega'] = field('volScalarField', 'omega', '[0 0 -1 0 0 0 0]', `uniform ${fmt(T.omega)}`, bc('aerofoil', `type            omegaWallFunction;\nvalue           uniform ${fmt(T.omega)};`) + bc('farfield', io(T.omega)));
      f['0/nut'] = field('volScalarField', 'nut', '[0 2 -1 0 0 0 0]', `uniform ${fmt(T.nut)}`, bc('aerofoil', 'type            nutUSpaldingWallFunction;\nvalue           uniform 0;') + bc('farfield', `type            calculated;\nvalue           uniform ${fmt(T.nut)};`));
    }
    f['constant/transportProperties'] = hdr('dictionary', 'transportProperties', 'constant') + `transportModel  Newtonian;\n\nnu              ${fmt(fl.nu)};\n`;
    f['constant/physicalProperties'] = hdr('dictionary', 'physicalProperties', 'constant') + `viscosityModel  constant;\n\nnu              [0 2 -1 0 0 0 0] ${fmt(fl.nu)};\n`;
    const turb = `simulationType  RAS;\n\nRAS\n{\n    RASModel        ${SA ? 'SpalartAllmaras' : 'kOmegaSST'};\n    model           ${SA ? 'SpalartAllmaras' : 'kOmegaSST'};\n    turbulence      on;\n    printCoeffs     on;\n}\n`;
    f['constant/turbulenceProperties'] = hdr('dictionary', 'turbulenceProperties', 'constant') + turb;
    f['constant/momentumTransport'] = hdr('dictionary', 'momentumTransport', 'constant') + turb;
    const lift = v([-Math.sin(a), Math.cos(a)]), drag = v([Math.cos(a), Math.sin(a)]), it = c.iters || 4000, tq = c.upwindTurb ? 'upwind' : 'limitedLinear 1';
    f['system/controlDict'] = hdr('dictionary', 'controlDict', 'system') + `application     simpleFoam;\n\nstartFrom       latestTime;\nstartTime       0;\nstopAt          endTime;\nendTime         ${it};\ndeltaT          1;\nwriteControl    timeStep;\nwriteInterval   ${Math.max(250, Math.round(it / 4))};\npurgeWrite      2;\nwriteFormat     ascii;\nwritePrecision  8;\nwriteCompression off;\ntimeFormat      general;\ntimePrecision   6;\nrunTimeModifiable true;\n\nfunctions\n{\n    forceCoeffs1\n    {\n        type            forceCoeffs;\n        libs            ("libforces.so");\n        writeControl    timeStep;\n        writeInterval   1;\n        log             yes;\n        patches         (aerofoil);\n        rho             rhoInf;\n        rhoInf          1;\n        liftDir         ${lift};\n        dragDir         ${drag};\n        CofR            (0.25 0 0);\n        pitchAxis       (0 0 1);\n        magUInf         ${fmt(fl.U)};\n        lRef            1;\n        Aref            ${D};\n    }\n\n    residuals1\n    {\n        type            solverInfo;\n        libs            ("libutilityFunctionObjects.so");\n        fields          (U p${SA ? ' nuTilda' : ' k omega'});\n        writeControl    timeStep;\n        writeInterval   1;\n    }\n\n    yPlus1\n    {\n        type            yPlus;\n        libs            ("libfieldFunctionObjects.so");\n        writeControl    writeTime;\n    }\n\n    settle\n    {\n        type            runTimeControl;\n        libs            ("libutilityFunctionObjects.so");\n        conditions\n        {\n            forcesSettled\n            {\n                type            average;\n                functionObject  forceCoeffs1;\n                fields          (Cl Cd);\n                tolerance       ${c.settle || 2e-5};\n                window          300;\n                windowType      approximate;\n            }\n        }\n    }\n}\n`;
    f['system/fvSchemes'] = hdr('dictionary', 'fvSchemes', 'system') + `ddtSchemes\n{\n    default         steadyState;\n}\n\ngradSchemes\n{\n    default         Gauss linear;\n    grad(U)         cellLimited Gauss linear 1;\n}\n\ndivSchemes\n{\n    default         none;\n    div(phi,U)      bounded Gauss linearUpwind grad(U);\n    div(phi,k)      bounded Gauss ${tq};\n    div(phi,omega)  bounded Gauss ${tq};\n    div(phi,nuTilda) bounded Gauss ${tq};\n    div((nuEff*dev2(T(grad(U))))) Gauss linear;\n}\n\nlaplacianSchemes\n{\n    default         Gauss linear limited corrected 0.5;\n}\n\ninterpolationSchemes\n{\n    default         linear;\n}\n\nsnGradSchemes\n{\n    default         limited corrected 0.5;\n}\n\nwallDist\n{\n    method          meshWave;\n}\n`;
    f['system/fvSolution'] = hdr('dictionary', 'fvSolution', 'system') + `solvers\n{\n    p\n    {\n        solver          GAMG;\n        smoother        GaussSeidel;\n        tolerance       1e-08;\n        relTol          0.05;\n    }\n\n    Phi\n    {\n        $p;\n    }\n\n    "(U|k|omega|nuTilda)"\n    {\n        solver          smoothSolver;\n        smoother        symGaussSeidel;\n        tolerance       1e-09;\n        relTol          0.1;\n    }\n}\n\nSIMPLE\n{\n    nNonOrthogonalCorrectors 1;\n    consistent      yes;\n    residualControl\n    {\n        p               1e-6;\n        U               1e-7;\n        "(k|omega|nuTilda)" 1e-7;\n    }\n}\n\npotentialFlow\n{\n    nNonOrthogonalCorrectors 3;\n}\n\nrelaxationFactors\n{\n    equations\n    {\n        U               ${c.relaxU || 0.7};\n        ".*"            ${c.relaxT || 0.6};\n    }\n}\n`;
    return f;
  }
  function readme(g, list, info) {
    const fl = g.flow;
    return `Airfoil CFD Studio case pack: ${g.name}\nMade at https://vyadhaerospace.online/airfoil-cfd.html\n\nFlow: U = ${fl.U.toFixed(3)} m/s, nu = ${fl.nu}, chord = 1 m, Re = ${fl.Re.toExponential(3)}\nMesh: C-grid ${g.NI - 1} x ${g.NJ} = ${g.cells} cells, far field ${g.R} chords, first cell ${fl.dy1.toExponential(3)} m (y+ about ${info.yplus})\nCases: ${list.join(', ')}\n\nHow to run (OpenFOAM v1912 or newer from openfoam.com, Linux, macOS, WSL or Docker):\n  chmod +x Allrun && ./Allrun          runs every case in the queue, one after the other\n  ./Allrun 4                           same, with 4 processor cores per case\n  ./Allrun-independence                (only in an independence pack) runs coarse, medium and fine\n\nEach case stops by itself when lift and drag have settled (runTimeControl), or at the iteration limit.\nResults: cases/<name>/postProcessing/forceCoeffs1/0/ (forceCoeffs.dat or coefficient.dat)\nsummary.csv is written at the end with the last Cl, Cd and Cm of each case.\n\nBack in the browser: drop the coefficient files and log.simpleFoam files into the Studio to plot\nconvergence, compare with NASA wind-tunnel data and, for an independence pack, get the grid\nconvergence index (GCI).\n\nOpenFOAM is a registered trade mark of OpenCFD Ltd. This pack is not approved or endorsed by OpenCFD.\n`;
  }
  const allrun = (names, meshOf) => `#!/bin/sh\n# Runs every case in the queue. Usage: ./Allrun [cores]\ncd "\${0%/*}" || exit 1\nNP=\${1:-1}\nSOLVER=simpleFoam\ncommand -v simpleFoam >/dev/null 2>&1 || { echo "OpenFOAM is not loaded. Source its etc/bashrc first."; exit 1; }\necho "case,Cl,Cd,Cm,iterations" > summary.csv\nfor c in ${names.join(' ')}; do\n  echo "=== $c ==="\n  mkdir -p cases/$c/constant\n  rm -rf cases/$c/constant/polyMesh\n  cp -r mesh/${'$'}(cat cases/$c/MESH)/polyMesh cases/$c/constant/polyMesh\n  ( cd cases/$c || exit 1\n    checkMesh > log.checkMesh 2>&1\n    potentialFoam -writephi > log.potentialFoam 2>&1 || potentialFoam -writePhi > log.potentialFoam 2>&1\n    if [ "$NP" -gt 1 ]; then\n      printf 'FoamFile{version 2.0;format ascii;class dictionary;object decomposeParDict;}\\nnumberOfSubdomains %s;\\nmethod scotch;\\n' "$NP" > system/decomposeParDict\n      decomposePar -force > log.decomposePar 2>&1\n      mpirun -np "$NP" $SOLVER -parallel > log.simpleFoam 2>&1\n      reconstructPar -latestTime > log.reconstructPar 2>&1\n    else\n      $SOLVER > log.simpleFoam 2>&1\n    fi\n    f=$(ls postProcessing/forceCoeffs1/*/coefficient.dat postProcessing/forceCoeffs1/*/forceCoeffs.dat 2>/dev/null | tail -1)\n    if [ -n "$f" ]; then\n      awk -v c=$c 'BEGIN{ic=0} /^#/{ if ($0 ~ /Cl/) { n=split(substr($0,2),h," "); for(i=1;i<=n;i++){ if(h[i]=="Cl")il=i; if(h[i]=="Cd")id=i; if(h[i]=="Cm")im=i; if(h[i]=="Time")it=i } } next } {l=$0} END{ n=split(l,v," "); print c","v[il]","v[id]","v[im]","v[it] }' "$f" >> ../../summary.csv\n    fi\n  )\ndone\ncat summary.csv\n`;
  /* whole pack: mesh(es) + one folder per queued case */
  function pack(meshes, queue, info) {
    const files = {}, names = [];
    Object.entries(meshes).forEach(([mk, g]) => { const pm = polyMesh(g, 1); Object.entries(pm.files).forEach(([n, t]) => { files[`mesh/${mk}/polyMesh/${n}`] = t; }); });
    queue.forEach(q => { const g = meshes[q.mesh], name = q.name; names.push(name); const cf = caseFiles(g, q); Object.entries(cf).forEach(([n, t]) => { files[`cases/${name}/${n}`] = t; }); files[`cases/${name}/MESH`] = q.mesh + '\n'; });
    const g0 = meshes[queue[0].mesh];
    files['Allrun'] = allrun(names);
    if (info.independence) files['Allrun-independence'] = `#!/bin/sh\ncd "\${0%/*}" || exit 1\n./Allrun "$@"\necho "Use the three rows of summary.csv in the Studio's independence check."\n`;
    files['README.txt'] = readme(g0, names, info);
    return files;
  }

  /* ---------- zip (store or deflate through a supplied compressor) ---------- */
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc32(b) { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
  async function zip(files, deflate, root) {
    const enc = new TextEncoder(), parts = [], cen = []; let off = 0; const exec = /^(Allrun|Allrun-independence)$/;
    for (const [name0, text] of Object.entries(files)) {
      const name = enc.encode((root ? root + '/' : '') + name0), raw = typeof text === 'string' ? enc.encode(text) : text, crc = crc32(raw); let data = raw, method = 0;
      if (deflate && raw.length > 256) { const d = await deflate(raw); if (d.length < raw.length) { data = d; method = 8; } }
      const lh = new DataView(new ArrayBuffer(30)); lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true); lh.setUint16(8, method, true); lh.setUint16(10, 0, true); lh.setUint16(12, 0x21, true); lh.setUint32(14, crc, true); lh.setUint32(18, data.length, true); lh.setUint32(22, raw.length, true); lh.setUint16(26, name.length, true); lh.setUint16(28, 0, true);
      parts.push(new Uint8Array(lh.buffer), name, data);
      const ch = new DataView(new ArrayBuffer(46)); ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 0x0314, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true); ch.setUint16(10, method, true); ch.setUint16(12, 0, true); ch.setUint16(14, 0x21, true); ch.setUint32(16, crc, true); ch.setUint32(20, data.length, true); ch.setUint32(24, raw.length, true); ch.setUint16(28, name.length, true); ch.setUint32(38, ((exec.test(name0) ? 0o100755 : 0o100644) << 16) >>> 0, true); ch.setUint32(42, off, true);
      cen.push(new Uint8Array(ch.buffer), name); off += 30 + name.length + data.length;
    }
    const cs = cen.reduce((s, b) => s + b.length, 0), n = Object.keys(files).length, e = new DataView(new ArrayBuffer(22)); e.setUint32(0, 0x06054b50, true); e.setUint16(8, n, true); e.setUint16(10, n, true); e.setUint32(12, cs, true); e.setUint32(16, off, true);
    return parts.concat(cen, [new Uint8Array(e.buffer)]);
  }

  /* ---------- readers for results the user brings back ---------- */
  function readCoeffs(text) {
    let names = null; const rows = [];
    text.split(/\r?\n/).forEach(l => { if (/^#/.test(l)) { const h = l.replace(/^#\s*/, '').trim().split(/\s+/); if (h.indexOf('Cl') >= 0 && h.indexOf('Cd') >= 0) names = h; return; } const v = l.trim().split(/\s+/).map(Number); if (v.length > 2 && v.every(isFinite)) rows.push(v); });
    if (!rows.length) throw new Error('No numeric rows found'); if (!names) names = rows[0].length >= 6 ? ['Time', 'Cm', 'Cd', 'Cl', 'Cl(f)', 'Cl(r)'] : ['Time', 'Cm', 'Cd', 'Cl'];
    const col = k => { const i = names.indexOf(k); return i < 0 ? null : rows.map(r => r[i]); };
    return { it: col('Time') || rows.map((r, i) => i), Cl: col('Cl'), Cd: col('Cd'), Cm: col('Cm') };
  }
  function readLog(text) {
    const res = {}, it = [], forces = { it: [], Cl: [], Cd: [] }, issues = []; let t = null, bound = 0, cont = [];
    const lines = text.split(/\r?\n/);
    for (const l of lines) {
      let m;
      if ((m = /^Time = (\S+)/.exec(l))) { t = +m[1]; it.push(t); continue; }
      if ((m = /Solving for (\w+), Initial residual = ([-\d.eE+naNinf]+)/.exec(l)) && t != null) { const k = m[1]; (res[k] = res[k] || { it: [], r: [] }); if (res[k].it[res[k].it.length - 1] !== t) { res[k].it.push(t); res[k].r.push(+m[2]); } continue; }
      if ((m = /\bCl\s*[:=]\s*([-\d.eE+]+)/.exec(l)) && t != null) { const cd = /\bCd\s*[:=]\s*([-\d.eE+]+)/.exec(l); if (cd) { forces.it.push(t); forces.Cl.push(+m[1]); forces.Cd.push(+cd[1]); } }
      if ((m = /^bounding (k|omega|nuTilda|epsilon), min: ([-\d.eE+]+) max: ([-\d.eE+]+) average: ([-\d.eE+]+)/.exec(l)) && Math.abs(+m[2]) > 0.01 * Math.abs(+m[4])) bound++; /* only clipping that matters next to the mean value */
      if ((m = /time step continuity errors : sum local = ([\d.eE+-]+)/.exec(l))) cont.push(+m[1]);
    }
    const fatal = /FOAM FATAL (IO )?ERROR[\s\S]{0,600}/.exec(text), fpe = /sigFpe::sigHandler|Floating point exception(?! trapping)|\bnan\b/i.test(text), conv = /SIMPLE solution converged in (\d+)/.exec(text), stopped = /runTimeControl|Stopping calculation|Conditions satisfied/i.exec(text);
    const last = k => res[k] ? res[k].r[res[k].r.length - 1] : null, first = k => res[k] ? Math.max(...res[k].r.slice(0, 20)) : null;
    if (fatal) { const msg = fatal[0].replace(/\s+/g, ' ').slice(0, 400); let why = 'OpenFOAM stopped with an error before solving.', fix = [];
      if (/keyword|entry/i.test(msg)) { why = 'A setting the solver needs is missing or named differently in your OpenFOAM version.'; fix.push({ label: 'Check the version note in README.txt', act: 'readme' }); }
      if (/cannot find file|Cannot open/i.test(msg)) { why = 'A file is missing, often the mesh: run ./Allrun from the pack folder so it copies the mesh into each case.'; }
      if (/Unknown.*Model|Unknown.*Type|Unknown function type/i.test(msg)) { why = 'A model or boundary type is not in your OpenFOAM build. Packs target openfoam.com v1912 and newer.'; }
      issues.push({ level: 'bad', title: 'Fatal error', what: why, detail: msg, fix }); }
    const grew = Object.keys(res).some(k => { const r = res[k].r; return r.length > 50 && r[r.length - 1] > 10 * Math.min(...r.slice(0, Math.min(200, r.length))) && r[r.length - 1] > 1e-2; });
    if (fpe || grew) issues.push({ level: 'bad', title: 'The solution blew up', what: 'The residuals grew without limit, so the numbers stopped describing a real flow. It usually starts in the first few hundred iterations, when the flow jumps from the uniform start to the flow round the wing, or in badly shaped cells.', fix: [{ label: 'Gentler relaxation (0.5 / 0.4)', set: { relaxU: 0.5, relaxT: 0.4 } }, { label: 'Use first-order upwind for turbulence', set: { upwindTurb: true } }, { label: 'Open mesh checks', act: 'mesh' }] });
    if (bound > Math.max(20, 0.05 * it.length)) { const lpp = last('p'), settled = !fatal && !fpe && !grew && lpp != null && lpp < 5e-4;
      issues.push(settled ? { level: 'ok', title: `Turbulence clipped in a few cells (${bound} times)`, what: 'k, omega or nuTilda went negative in a few cells and OpenFOAM clipped them. With residuals this low and steady forces it is harmless; it is common next to a sharp trailing edge.' }
        : { level: 'warn', title: `Turbulence clipped hard ${bound} times`, what: 'k, omega or nuTilda keep going strongly negative while the solution is not settling. A mesh region or the relaxation is too aggressive.', fix: [{ label: 'Gentler relaxation (0.6 / 0.5)', set: { relaxU: 0.6, relaxT: 0.5 } }, { label: 'First-order upwind for turbulence', set: { upwindTurb: true } }] }); }
    if (!fatal && !fpe && !grew) { const lp = last('p'); if (conv) issues.push({ level: 'ok', title: `Converged in ${conv[1]} iterations`, what: 'All residuals fell below their targets.' });
      else if (stopped) issues.push({ level: 'ok', title: 'Stopped when forces settled', what: 'Lift and drag stopped changing within the tolerance, so the run ended itself.' });
      else if (lp != null && lp > 1e-3) issues.push({ level: 'warn', title: 'Not converged yet', what: 'The pressure residual is still ' + lp.toExponential(1) + '. Run longer, or check whether lift is still drifting.', fix: [{ label: 'Double the iteration limit', set: { iters: 8000 } }] });
      else issues.push({ level: 'ok', title: 'Ran to the iteration limit', what: 'Residuals fell by ' + (first('p') && lp ? Math.round(Math.log10(first('p') / lp)) : '?') + ' orders. Check that Cl and Cd have flattened.' }); }
    return { iters: it.length, last: it.length ? it[it.length - 1] : 0, residuals: res, forces, issues, bounding: bound, continuity: cont };
  }
  /* grid convergence index (Roache / Celik et al. 2008), fine to coarse f1, f2, f3 with refinement ratio r */
  function gci(f1, f2, f3, r) {
    const e21 = f2 - f1, e32 = f3 - f2; if (e21 === 0) return { p: NaN, fext: f1, gci: 0, note: 'Fine and medium are identical.' };
    const s = Math.sign(e32 / e21); let p = Math.abs(Math.log(Math.abs(e32 / e21))) / Math.log(r);
    for (let k = 0; k < 50; k++) { const q = Math.log((Math.pow(r, p) - s) / (Math.pow(r, p) - s)); p = Math.abs(Math.log(Math.abs(e32 / e21)) + q) / Math.log(r); }
    const fext = (Math.pow(r, p) * f1 - f2) / (Math.pow(r, p) - 1), ea = Math.abs((f1 - f2) / f1), G = 1.25 * ea / (Math.pow(r, p) - 1);
    return { p, fext, gci: G, monotone: e32 / e21 > 0, note: e32 / e21 > 0 ? 'Monotone convergence' : 'Oscillating convergence: treat the band with care' };
  }

  /* NASA TM 4074 (Ladson 1988), NACA 0012, Re 6 million, M 0.15, transition tripped, 80 grit.
     From the NASA Turbulence Modeling Resource validation set. */
  const LADSON = [[-4.04, -.4417, .00871], [-2.14, -.2385, .00800], [-.05, -.0126, .00809], [2.05, .2125, .00816], [4.04, .4316, .00823], [6.09, .6546, .00885], [8.30, .8873, .01050], [10.12, 1.0707, .01201], [11.13, 1.1685, .01239], [12.12, 1.2605, .01332], [13.08, 1.3455, .01503], [14.22, 1.4365, .01625], [15.26, 1.5129, .01900], [16.30, 1.5739, .02218], [17.13, 1.6116, .02560], [18.02, .9967, .18785], [19.08, 1.1358, .27292]];
  function ladsonAt(a) { const L = LADSON; if (a < L[0][0] || a > 17.13) return null; for (let i = 1; i < L.length; i++) if (a <= L[i][0]) { const u = (a - L[i - 1][0]) / (L[i][0] - L[i - 1][0]); return { cl: L[i - 1][1] + u * (L[i][1] - L[i - 1][1]), cd: L[i - 1][2] + u * (L[i][2] - L[i - 1][2]) }; } return null; }

  const API = { naca, parseDat, flow, solveRatio, cellsForRatio, cgrid, quality, advise, polyMesh, caseFiles, pack, zip, crc32, readCoeffs, readLog, gci, LADSON, ladsonAt };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.VAF = API;
})(typeof self !== 'undefined' ? self : this);
