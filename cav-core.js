/* Vyadh CFD Lab: lid-driven cavity solver (self.VCav), shared by the web worker and the tests.
   Incompressible Navier-Stokes in stream function-vorticity form on a uniform N x N grid:
     laplacian(psi) = -w,   u w_x + v w_y = (1/Re) laplacian(w),   u = psi_y, v = -psi_x
   Steady state by coupled iteration: SOR for psi, Gauss-Seidel for w with first-order upwind coefficients and a
   deferred correction to second-order central differences (blend beta: 0 = upwind, 1 = central), Thom's wall vorticity.
   Ghia, Ghia and Shin (1982) centreline data included for validation. */
(function (G) {
  var GHIA = {
    y: [1, 0.9766, 0.9688, 0.9609, 0.9531, 0.8516, 0.7344, 0.6172, 0.5, 0.4531, 0.2813, 0.1719, 0.1016, 0.0703, 0.0625, 0.0547, 0],
    u: { 100: [1, 0.84123, 0.78871, 0.73722, 0.68717, 0.23151, 0.00332, -0.13641, -0.20581, -0.2109, -0.15662, -0.1015, -0.06434, -0.04775, -0.04192, -0.03717, 0],
      400: [1, 0.75837, 0.68439, 0.61756, 0.55892, 0.29093, 0.16256, 0.02135, -0.11477, -0.17119, -0.32726, -0.24299, -0.14612, -0.10338, -0.09266, -0.08186, 0],
      1000: [1, 0.65928, 0.57492, 0.51117, 0.46604, 0.33304, 0.18719, 0.05702, -0.0608, -0.10648, -0.27805, -0.38289, -0.2973, -0.2222, -0.20196, -0.18109, 0] },
    x: [1, 0.9688, 0.9609, 0.9531, 0.9453, 0.9063, 0.8594, 0.8047, 0.5, 0.2344, 0.2266, 0.1563, 0.0938, 0.0781, 0.0703, 0.0625, 0],
    v: { 100: [0, -0.05906, -0.07391, -0.08864, -0.10313, -0.16914, -0.22445, -0.24533, 0.05454, 0.17527, 0.17507, 0.16077, 0.12317, 0.1089, 0.10091, 0.09233, 0],
      400: [0, -0.12146, -0.15663, -0.19254, -0.22847, -0.23827, -0.44993, -0.38598, 0.05186, 0.30174, 0.30203, 0.28124, 0.22965, 0.2092, 0.19713, 0.1836, 0],
      1000: [0, -0.21388, -0.27669, -0.33714, -0.39188, -0.5155, -0.42665, -0.31966, 0.02526, 0.32235, 0.33075, 0.37095, 0.32627, 0.30353, 0.29012, 0.27485, 0] },
    vortex: { 100: [-0.103423, 0.6172, 0.7344], 400: [-0.113909, 0.5547, 0.6055], 1000: [-0.117929, 0.5313, 0.5625] }
  };
  function create(N, Re, beta) {
    var n = N * N, s = { N: N, Re: Re, h: 1 / (N - 1), beta: beta == null ? 1 : beta, psi: new Float64Array(n), w: new Float64Array(n), it: 0, res: [], resW: 1, resP: 1 };
    s.omega = 2 / (1 + Math.sin(Math.PI / (N - 1)));
    return s;
  }
  /* one outer iteration: psi sweeps, wall vorticity, one vorticity sweep. Returns normalised residuals */
  function iterate(s, sweeps) {
    var N = s.N, h = s.h, h2 = h * h, psi = s.psi, w = s.w, om = s.omega, D = 1 / (s.Re * h2), b = s.beta, i, j, k, dpsi = 0, aw = 0.6;
    for (var q = 0; q < (sweeps || 2); q++) for (j = 1; j < N - 1; j++) for (i = 1; i < N - 1; i++) {
      k = j * N + i; var nv = 0.25 * (psi[k + 1] + psi[k - 1] + psi[k + N] + psi[k - N] + h2 * w[k]), d = om * (nv - psi[k]); psi[k] += d; if (q === 0) dpsi += d * d;
    }
    /* Thom's formula on the walls, lid (top, j = N-1) moving at u = 1 */
    for (i = 0; i < N; i++) {
      k = i; w[k] += aw * (-2 * psi[k + N] / h2 - w[k]);
      k = (N - 1) * N + i; w[k] += aw * (-2 * psi[k - N] / h2 - 2 / h - w[k]);
    }
    for (j = 1; j < N - 1; j++) { k = j * N; w[k] += aw * (-2 * psi[k + 1] / h2 - w[k]); k = j * N + N - 1; w[k] += aw * (-2 * psi[k - 1] / h2 - w[k]); }
    var r2 = 0, rw = 0.9;
    for (j = 1; j < N - 1; j++) for (i = 1; i < N - 1; i++) {
      k = j * N + i; var u = (psi[k + N] - psi[k - N]) / (2 * h), v = -(psi[k + 1] - psi[k - 1]) / (2 * h);
      var aE = D + Math.max(-u, 0) / h, aW = D + Math.max(u, 0) / h, aN = D + Math.max(-v, 0) / h, aS = D + Math.max(v, 0) / h, aP = aE + aW + aN + aS;
      var cc = u * (w[k + 1] - w[k - 1]) / (2 * h) + v * (w[k + N] - w[k - N]) / (2 * h);
      var cu = (u > 0 ? u * (w[k] - w[k - 1]) : u * (w[k + 1] - w[k])) / h + (v > 0 ? v * (w[k] - w[k - N]) : v * (w[k + N] - w[k])) / h;
      var res = D * (w[k + 1] + w[k - 1] + w[k + N] + w[k - N] - 4 * w[k]) - cc; r2 += res * res;
      var nw = (aE * w[k + 1] + aW * w[k - 1] + aN * w[k + N] + aS * w[k - N] - b * (cc - cu)) / aP;
      w[k] += rw * (nw - w[k]);
    }
    s.it++; s.resW = Math.sqrt(r2 / ((N - 2) * (N - 2))) / (D * 2 / h); s.resP = Math.sqrt(dpsi / ((N - 2) * (N - 2))) / h2;
    return s;
  }
  /* run until converged or out of iterations; cb(s) every 'every' iterations; returns s */
  function solve(s, opt) {
    opt = opt || {}; var tol = opt.tol || 1e-6, max = opt.max || 200000, every = opt.every || 50, r0 = null;
    while (s.it < max) {
      iterate(s, opt.sweeps || 2);
      if (s.it % every === 0) { if (r0 == null) r0 = Math.max(s.resW, 1e-30); s.res.push([s.it, s.resW / r0, s.resP]); if (opt.cb && opt.cb(s) === false) break; if (s.resW / r0 < tol && s.it > 200) { s.converged = true; break; } }
      if (!isFinite(s.resW)) { s.diverged = true; break; }
    }
    return s;
  }
  function vel(s) {
    var N = s.N, h = s.h, psi = s.psi, u = new Float64Array(N * N), v = new Float64Array(N * N), i, j, k;
    for (j = 0; j < N; j++) for (i = 0; i < N; i++) { k = j * N + i;
      u[k] = j === N - 1 ? 1 : j === 0 ? 0 : (psi[k + N] - psi[k - N]) / (2 * h);
      v[k] = i === 0 || i === N - 1 || j === 0 || j === N - 1 ? 0 : -(psi[k + 1] - psi[k - 1]) / (2 * h); }
    return { u: u, v: v };
  }
  /* bilinear sample of a nodal field at (x, y) in [0, 1] */
  function sample(f, N, x, y) { var gx = Math.min(N - 1.000001, Math.max(0, x * (N - 1))), gy = Math.min(N - 1.000001, Math.max(0, y * (N - 1))), i = Math.floor(gx), j = Math.floor(gy), a = gx - i, b = gy - j, k = j * N + i;
    return (1 - a) * (1 - b) * f[k] + a * (1 - b) * f[k + 1] + (1 - a) * b * f[k + N] + a * b * f[k + N + 1]; }
  /* primary vortex: minimum of psi refined by a quadratic fit */
  function vortex(s) { var N = s.N, psi = s.psi, m = 0, mk = 0, k; for (k = 0; k < N * N; k++) if (psi[k] < m) { m = psi[k]; mk = k; }
    var i = mk % N, j = (mk - i) / N, h = s.h, x = i * h, y = j * h;
    if (i > 0 && i < N - 1 && j > 0 && j < N - 1) { var fx = (psi[mk + 1] - psi[mk - 1]) / 2, fxx = psi[mk + 1] - 2 * psi[mk] + psi[mk - 1], fy = (psi[mk + N] - psi[mk - N]) / 2, fyy = psi[mk + N] - 2 * psi[mk] + psi[mk - N];
      var dx = fxx > 0 ? -fx / fxx : 0, dy = fyy > 0 ? -fy / fyy : 0; x += dx * h; y += dy * h; m = m - 0.5 * (fx * fx / (fxx || 1) + fy * fy / (fyy || 1)); }
    return { psi: m, x: x, y: y }; }
  /* the largest positive psi in a corner region (secondary eddies) */
  function eddy(s, x0, x1, y0, y1) { var N = s.N, best = { psi: 0, x: NaN, y: NaN }; for (var j = Math.round(y0 * (N - 1)); j <= Math.round(y1 * (N - 1)); j++) for (var i = Math.round(x0 * (N - 1)); i <= Math.round(x1 * (N - 1)); i++) { var p = s.psi[j * N + i]; if (p > best.psi) best = { psi: p, x: i * s.h, y: j * s.h }; } return best; }
  function centre(s) { var V = vel(s), N = s.N, U = GHIA.y.map(function (y) { return sample(V.u, N, 0.5, y); }), W = GHIA.x.map(function (x) { return sample(V.v, N, x, 0.5); }); return { u: U, v: W, uc: sample(V.u, N, 0.5, 0.5) }; }
  /* grid convergence index from three grids (Celik et al. 2008), r constant, fine = f1 */
  function gci(f1, f2, f3, r) { var e32 = f3 - f2, e21 = f2 - f1, p = Math.abs(Math.log(Math.abs(e32 / e21)) / Math.log(r)), ext = (Math.pow(r, p) * f1 - f2) / (Math.pow(r, p) - 1), ea = Math.abs((f1 - f2) / f1);
    return { p: p, ext: ext, ea: ea, gci: 1.25 * ea / (Math.pow(r, p) - 1), gci32: 1.25 * Math.abs((f2 - f3) / f2) / (Math.pow(r, p) - 1), oscill: e32 * e21 < 0 }; }
  /* pressure by integrating the steady momentum equations from the cavity centre,
     p_x = -(u u_x + v u_y) - (1/Re) w_y,  p_y = -(u v_x + v v_y) + (1/Re) w_x;  Cp = 2(p - p_centre).
     The centre row is integrated along x, then every column along y (trapezoidal rule). */
  function pressure(s) {
    var N = s.N, h = s.h, V = vel(s), u = V.u, v = V.v, w = s.w, Re = s.Re, px = new Float64Array(N * N), py = new Float64Array(N * N), p = new Float64Array(N * N), i, j, k, m = (N - 1) / 2;
    for (j = 1; j < N - 1; j++) for (i = 1; i < N - 1; i++) { k = j * N + i;
      var ux = (u[k + 1] - u[k - 1]) / (2 * h), uy = (u[k + N] - u[k - N]) / (2 * h), vx = (v[k + 1] - v[k - 1]) / (2 * h), vy = (v[k + N] - v[k - N]) / (2 * h), wx = (w[k + 1] - w[k - 1]) / (2 * h), wy = (w[k + N] - w[k - N]) / (2 * h);
      px[k] = -(u[k] * ux + v[k] * uy) - wy / Re; py[k] = -(u[k] * vx + v[k] * vy) + wx / Re; }
    for (i = m + 1; i < N - 1; i++) { k = m * N + i; p[k] = p[k - 1] + 0.5 * h * (px[k] + px[k - 1]); }
    for (i = m - 1; i > 0; i--) { k = m * N + i; p[k] = p[k + 1] - 0.5 * h * (px[k] + px[k + 1]); }
    for (i = 1; i < N - 1; i++) { for (j = m + 1; j < N - 1; j++) { k = j * N + i; p[k] = p[k - N] + 0.5 * h * (py[k] + py[k - N]); } for (j = m - 1; j > 0; j--) { k = j * N + i; p[k] = p[k + N] - 0.5 * h * (py[k] + py[k + N]); } }
    for (i = 0; i < N; i++) { p[i] = p[i + N]; p[(N - 1) * N + i] = p[(N - 2) * N + i]; } for (j = 0; j < N; j++) { p[j * N] = p[j * N + 1]; p[j * N + N - 1] = p[j * N + N - 2]; }
    var c = p[m * N + m]; for (k = 0; k < N * N; k++) p[k] = 2 * (p[k] - c);
    return p;
  }
  G.VCav = { GHIA: GHIA, pressure: pressure, create: create, iterate: iterate, solve: solve, vel: vel, sample: sample, vortex: vortex, eddy: eddy, centre: centre, gci: gci };
})(typeof self !== 'undefined' ? self : this);
