/* Vyadh Truss Lab core: 2D pin-jointed truss by the direct stiffness method, with reactions, member stresses,
   Euler buckling, a determinacy count and an independent method-of-joints solver for checking. SI units (N, m, Pa). */
(function (G) {
  'use strict';
  function gauss(A, b) {
    /* dense Gaussian elimination with partial pivoting; returns null when the matrix is singular */
    var n = b.length, M = A.map(function (r, i) { return r.slice().concat([b[i]]); }), scale = 0, i, j, k;
    for (i = 0; i < n; i++) for (j = 0; j < n; j++) scale = Math.max(scale, Math.abs(M[i][j]));
    var tol = (scale || 1) * 1e-11;
    for (k = 0; k < n; k++) {
      var p = k, best = Math.abs(M[k][k]);
      for (i = k + 1; i < n; i++) if (Math.abs(M[i][k]) > best) { best = Math.abs(M[i][k]); p = i; }
      if (best < tol) return null;
      if (p !== k) { var t = M[p]; M[p] = M[k]; M[k] = t; }
      for (i = k + 1; i < n; i++) { var f = M[i][k] / M[k][k]; if (f === 0) continue; for (j = k; j <= n; j++) M[i][j] -= f * M[k][j]; }
    }
    var x = new Array(n);
    for (i = n - 1; i >= 0; i--) { var s = M[i][n]; for (j = i + 1; j < n; j++) s -= M[i][j] * x[j]; x[i] = s / M[i][i]; }
    return x;
  }
  function geom(m, nodes) { var a = nodes[m.a], b = nodes[m.b], dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy); return { L: L, c: dx / L, s: dy / L }; }
  function tube(D, t) { var d = Math.max(0, D - 2 * t); return { A: Math.PI / 4 * (D * D - d * d), I: Math.PI / 64 * (Math.pow(D, 4) - Math.pow(d, 4)) }; }
  /* model: nodes [{x,y,sx,sy,px,py}] (sx/sy true = restrained, loads in N), members [{a,b}], E, A, I, fy */
  function solve(md) {
    var N = md.nodes.length, nd = 2 * N, K = [], F = new Array(nd).fill(0), i, j;
    for (i = 0; i < nd; i++) K.push(new Array(nd).fill(0));
    var G = md.members.map(function (m) { return geom(m, md.nodes); });
    md.members.forEach(function (m, e) {
      var g = G[e], k = md.E * md.A / g.L, c = g.c, s = g.s, d = [2 * m.a, 2 * m.a + 1, 2 * m.b, 2 * m.b + 1], v = [-c, -s, c, s];
      for (i = 0; i < 4; i++) for (j = 0; j < 4; j++) K[d[i]][d[j]] += k * v[i] * v[j];
    });
    md.nodes.forEach(function (p, q) { F[2 * q] = p.px || 0; F[2 * q + 1] = p.py || 0; });
    var free = []; md.nodes.forEach(function (p, q) { if (!p.sx) free.push(2 * q); if (!p.sy) free.push(2 * q + 1); });
    var Kf = free.map(function (r) { return free.map(function (c) { return K[r][c]; }); }), Ff = free.map(function (r) { return F[r]; });
    var uf = free.length ? gauss(Kf, Ff) : [];
    var nr = 2 * N - free.length, m = md.members.length;
    var det = { m: m, r: nr, j: N, degree: m + nr - 2 * N };
    if (!uf) return { ok: false, det: det, G: G };
    var u = new Array(nd).fill(0); free.forEach(function (r, k) { u[r] = uf[k]; });
    var forces = md.members.map(function (mm, e) { var g = G[e]; return md.E * md.A / g.L * (g.c * (u[2 * mm.b] - u[2 * mm.a]) + g.s * (u[2 * mm.b + 1] - u[2 * mm.a + 1])); });
    var R = new Array(nd).fill(0); for (i = 0; i < nd; i++) { var s = -F[i]; for (j = 0; j < nd; j++) s += K[i][j] * u[j]; R[i] = s; }
    var reactions = md.nodes.map(function (p, q) { return { x: p.sx ? R[2 * q] : 0, y: p.sy ? R[2 * q + 1] : 0 }; });
    var resid = 0; md.nodes.forEach(function (p, q) { if (!p.sx) resid = Math.max(resid, Math.abs(R[2 * q])); if (!p.sy) resid = Math.max(resid, Math.abs(R[2 * q + 1])); });
    var members = md.members.map(function (mm, e) {
      var Nf = forces[e], L = G[e].L, Pcr = Math.PI * Math.PI * md.E * md.I / (L * L), sig = Nf / md.A;
      return { N: Nf, L: L, sigma: sig, fosY: Math.abs(Nf) > 1e-9 ? md.fy * md.A / Math.abs(Nf) : Infinity, Pcr: Pcr, fosB: Nf < -1e-9 ? Pcr / -Nf : Infinity, strain: sig / md.E };
    });
    return { ok: true, u: u, members: members, reactions: reactions, det: det, G: G, resid: resid };
  }
  /* independent check for determinate trusses: equilibrium of every joint, unknowns = member forces and reactions */
  function joints(md) {
    var N = md.nodes.length, m = md.members.length, rx = [];
    md.nodes.forEach(function (p, q) { if (p.sx) rx.push([q, 0]); if (p.sy) rx.push([q, 1]); });
    var n = m + rx.length; if (n !== 2 * N) return null;
    var A = [], b = [], i; for (i = 0; i < 2 * N; i++) { A.push(new Array(n).fill(0)); b.push(0); }
    md.members.forEach(function (mm, e) { var g = geom(mm, md.nodes); A[2 * mm.a][e] += g.c; A[2 * mm.a + 1][e] += g.s; A[2 * mm.b][e] -= g.c; A[2 * mm.b + 1][e] -= g.s; });
    rx.forEach(function (r, k) { A[2 * r[0] + r[1]][m + k] = 1; });
    md.nodes.forEach(function (p, q) { b[2 * q] = -(p.px || 0); b[2 * q + 1] = -(p.py || 0); });
    var x = gauss(A, b); return x ? x.slice(0, m) : null;
  }
  var API = { solve: solve, joints: joints, tube: tube, gauss: gauss };
  if (typeof module !== 'undefined') module.exports = API; else G.VTruss = API;
})(typeof window !== 'undefined' ? window : globalThis);
