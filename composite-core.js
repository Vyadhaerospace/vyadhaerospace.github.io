/* Vyadh Composites Lab: classical lamination theory for a laminate of unidirectional plies.
   Units: moduli and stresses in MPa, lengths in mm, running loads N in N/mm, moments M in N·mm/mm.
   Plies are numbered from the top (z = -h/2) to the bottom (z = +h/2), the usual textbook convention. */
(function (G) {
  /* typical textbook properties of unidirectional plies (Kaw, Mechanics of Composite Materials; Daniel and Ishai) */
  var MATS = {
    t300: { name: 'Carbon/epoxy T300/5208', E1: 181000, E2: 10300, G12: 7170, v12: 0.28, Xt: 1500, Xc: 1500, Yt: 40, Yc: 246, S: 68, rho: 1600, t: 0.125, kind: 'carbon' },
    im7: { name: 'Carbon/epoxy IM7/8552', E1: 161000, E2: 11400, G12: 5170, v12: 0.32, Xt: 2560, Xc: 1590, Yt: 73, Yc: 185, S: 90, rho: 1570, t: 0.131, kind: 'carbon' },
    glass: { name: 'E-glass/epoxy', E1: 38600, E2: 8270, G12: 4140, v12: 0.26, Xt: 1062, Xc: 610, Yt: 31, Yc: 118, S: 72, rho: 1800, t: 0.125, kind: 'glass' },
    kevlar: { name: 'Kevlar 49/epoxy', E1: 80000, E2: 5500, G12: 2200, v12: 0.34, Xt: 1400, Xc: 335, Yt: 30, Yc: 158, S: 49, rho: 1380, t: 0.125, kind: 'kevlar' }
  };
  var D2R = Math.PI / 180;

  /* "[0/±45/90]s", "[0/90]2s", "0/45/-45/90 s", "[0_2/±30]" -> list of angles in degrees, top to bottom */
  function parseLayup(txt) {
    var raw = String(txt || '').trim().replace(/[−–]/g, '-').replace(/\+\s*-/g, '±').replace(/-\s*\+/g, '∓'), body = raw, rep = 1, sym = false, m;
    if ((m = raw.match(/^\[(.*)\]\s*(\d*)\s*(s?)$/i))) { body = m[1]; rep = m[2] ? parseInt(m[2], 10) : 1; sym = !!m[3]; }
    else if ((m = raw.match(/^(.*?)\s+(\d*)\s*s$/i))) { body = m[1]; rep = m[2] ? parseInt(m[2], 10) : 1; sym = true; }
    else if ((m = raw.match(/^(.*?)s$/i))) { body = m[1]; sym = true; }
    var parts = body.replace(/\s+/g, '').split('/').filter(Boolean), out = [];
    if (!parts.length) return { err: 'Enter ply angles separated by slashes, for example [0/±45/90]s.' };
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i], cnt = 1, mc = p.match(/^(.*?)_(\d+)$/); if (mc) { p = mc[1]; cnt = parseInt(mc[2], 10); }
      var pm = p[0] === '±' ? 1 : p[0] === '∓' ? -1 : 0, v = Number(pm ? p.slice(1) : p);
      if (p === '' || !isFinite(v) || Math.abs(v) > 90) return { err: 'Could not read the ply angle "' + parts[i] + '". Use angles from -90 to 90, for example [0/±45/90]s.' };
      for (var k = 0; k < cnt; k++) { if (pm) out.push(pm * v, -pm * v); else out.push(v); }
    }
    var one = []; for (var r = 0; r < Math.min(rep, 16); r++) one = one.concat(out);
    var all = sym ? one.concat(one.slice().reverse()) : one;
    if (all.length > 64) return { err: 'That layup has ' + all.length + ' plies; the lab takes up to 64.' };
    return { plies: all, sym: sym };
  }
  function Qmat(m) {
    var v21 = m.v12 * m.E2 / m.E1, d = 1 - m.v12 * v21;
    return { Q11: m.E1 / d, Q22: m.E2 / d, Q12: m.v12 * m.E2 / d, Q66: m.G12 };
  }
  function Qbar(Q, th) {
    var c = Math.cos(th * D2R), s = Math.sin(th * D2R), c2 = c * c, s2 = s * s, c4 = c2 * c2, s4 = s2 * s2, cs = c * s;
    var Q11 = Q.Q11, Q22 = Q.Q22, Q12 = Q.Q12, Q66 = Q.Q66;
    return [
      [Q11 * c4 + 2 * (Q12 + 2 * Q66) * s2 * c2 + Q22 * s4, (Q11 + Q22 - 4 * Q66) * s2 * c2 + Q12 * (s4 + c4), (Q11 - Q12 - 2 * Q66) * c2 * cs - (Q22 - Q12 - 2 * Q66) * s2 * cs],
      [(Q11 + Q22 - 4 * Q66) * s2 * c2 + Q12 * (s4 + c4), Q11 * s4 + 2 * (Q12 + 2 * Q66) * s2 * c2 + Q22 * c4, (Q11 - Q12 - 2 * Q66) * s2 * cs - (Q22 - Q12 - 2 * Q66) * c2 * cs],
      [(Q11 - Q12 - 2 * Q66) * c2 * cs - (Q22 - Q12 - 2 * Q66) * s2 * cs, (Q11 - Q12 - 2 * Q66) * s2 * cs - (Q22 - Q12 - 2 * Q66) * c2 * cs, (Q11 + Q22 - 2 * Q12 - 2 * Q66) * s2 * c2 + Q66 * (s4 + c4)]];
  }
  function inv(A) {                                                       /* Gauss-Jordan inverse of a small square matrix */
    var n = A.length, M = A.map(function (r, i) { return r.concat(Array.from({ length: n }, function (_, j) { return i === j ? 1 : 0; })); });
    for (var c = 0; c < n; c++) {
      var p = c; for (var r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
      if (Math.abs(M[p][c]) < 1e-14) return null; var t = M[c]; M[c] = M[p]; M[p] = t;
      var d = M[c][c]; for (var j = 0; j < 2 * n; j++) M[c][j] /= d;
      for (r = 0; r < n; r++) if (r !== c) { var f = M[r][c]; if (f) for (j = 0; j < 2 * n; j++) M[r][j] -= f * M[c][j]; }
    }
    return M.map(function (r) { return r.slice(n); });
  }
  function mul(A, x) { return A.map(function (r) { return r.reduce(function (s, v, j) { return s + v * x[j]; }, 0); }); }

  /* the laminate: ABD, its inverse and the effective engineering constants */
  function laminate(plies, mats, t) {
    var n = plies.length, h = 0, i, j, k; for (k = 0; k < n; k++) h += t[k];
    var A = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], B = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], D = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], z = [-h / 2], QB = [];
    for (k = 0; k < n; k++) {
      z.push(z[k] + t[k]); var q = Qbar(Qmat(mats[k]), plies[k]); QB.push(q);
      var z0 = z[k], z1 = z[k + 1];
      for (i = 0; i < 3; i++) for (j = 0; j < 3; j++) { A[i][j] += q[i][j] * (z1 - z0); B[i][j] += q[i][j] * (z1 * z1 - z0 * z0) / 2; D[i][j] += q[i][j] * (z1 * z1 * z1 - z0 * z0 * z0) / 3; }
    }
    var ABD = [0, 1, 2].map(function (r) { return A[r].concat(B[r]); }).concat([0, 1, 2].map(function (r) { return B[r].concat(D[r]); }));
    var abd = inv(ABD), a = abd ? [0, 1, 2].map(function (r) { return abd[r].slice(0, 3); }) : null, d = abd ? [3, 4, 5].map(function (r) { return abd[r].slice(3, 6); }) : null;
    var nA = Math.max(Math.abs(A[0][0]), Math.abs(A[1][1])), nB = Math.max.apply(null, B.map(function (r) { return Math.max.apply(null, r.map(Math.abs)); }));
    var eff = a ? { Ex: 1 / (h * a[0][0]), Ey: 1 / (h * a[1][1]), Gxy: 1 / (h * a[2][2]), vxy: -a[0][1] / a[0][0], vyx: -a[0][1] / a[1][1], Exb: 12 / (h * h * h * d[0][0]), Eyb: 12 / (h * h * h * d[1][1]) } : null;
    var tol = 1e-6;
    var flags = { symmetric: nB < tol * nA * h, balanced: Math.abs(A[0][2]) < tol * nA && Math.abs(A[1][2]) < tol * nA,
      quasiIso: Math.abs(A[0][0] - A[1][1]) < 1e-4 * nA && Math.abs(A[0][2]) < 1e-4 * nA && Math.abs(A[1][2]) < 1e-4 * nA && Math.abs(A[2][2] - (A[0][0] - A[0][1]) / 2) < 1e-4 * nA };
    var mass = 0; for (k = 0; k < n; k++) mass += mats[k].rho * t[k] * 1e-3;       /* kg/m² */
    return { n: n, h: h, z: z, A: A, B: B, D: D, ABD: ABD, abd: abd, QB: QB, eff: eff, flags: flags, mass: mass };
  }

  /* strains, ply stresses (global and material axes) and failure at the top and bottom of every ply */
  function strength(m, sig, crit) {
    var s1 = sig[0], s2 = sig[1], t = sig[2];
    if (crit === 'max') {                                                  /* maximum stress: smallest ratio wins */
      var r1 = s1 > 0 ? m.Xt / s1 : s1 < 0 ? m.Xc / -s1 : Infinity, r2 = s2 > 0 ? m.Yt / s2 : s2 < 0 ? m.Yc / -s2 : Infinity, r6 = t ? m.S / Math.abs(t) : Infinity;
      var R = Math.min(r1, r2, r6); return { R: R, mode: R === r1 ? 'fibre' : R === r2 ? 'matrix' : 'shear' };
    }
    var F1 = 1 / m.Xt - 1 / m.Xc, F2 = 1 / m.Yt - 1 / m.Yc, F11 = 1 / (m.Xt * m.Xc), F22 = 1 / (m.Yt * m.Yc), F66 = 1 / (m.S * m.S), F12 = -0.5 * Math.sqrt(F11 * F22);
    var a = F11 * s1 * s1 + F22 * s2 * s2 + F66 * t * t + 2 * F12 * s1 * s2, b = F1 * s1 + F2 * s2, Rr;
    if (a < 1e-30) Rr = b > 0 ? 1 / b : Infinity; else Rr = (-b + Math.sqrt(b * b + 4 * a)) / (2 * a);
    /* the mode is the stress component that uses the largest share of its own strength */
    var u1 = Math.abs(s1) / (s1 >= 0 ? m.Xt : m.Xc), u2 = Math.abs(s2) / (s2 >= 0 ? m.Yt : m.Yc), u6 = Math.abs(t) / m.S, mx = Math.max(u1, u2, u6);
    return { R: Rr, mode: mx === u1 ? 'fibre' : mx === u2 ? 'matrix' : 'shear' };
  }
  function analyse(L, plies, mats, load, crit) {
    var NM = [load.Nx || 0, load.Ny || 0, load.Nxy || 0, load.Mx || 0, load.My || 0, load.Mxy || 0];
    if (!L.abd) return null;
    var ek = mul(L.abd, NM), e0 = ek.slice(0, 3), kap = ek.slice(3, 6), out = [], Rmin = Infinity, crit0 = null;
    for (var k = 0; k < L.n; k++) {
      var c = Math.cos(plies[k] * D2R), s = Math.sin(plies[k] * D2R), pts = [];
      [L.z[k], L.z[k + 1]].forEach(function (zz, w) {
        var ex = e0[0] + zz * kap[0], ey = e0[1] + zz * kap[1], gxy = e0[2] + zz * kap[2];
        var sg = mul(L.QB[k], [ex, ey, gxy]);
        var s1 = c * c * sg[0] + s * s * sg[1] + 2 * c * s * sg[2], s2 = s * s * sg[0] + c * c * sg[1] - 2 * c * s * sg[2], t12 = -c * s * sg[0] + c * s * sg[1] + (c * c - s * s) * sg[2];
        var e1 = c * c * ex + s * s * ey + c * s * gxy, e2 = s * s * ex + c * c * ey - c * s * gxy, g12 = -2 * c * s * ex + 2 * c * s * ey + (c * c - s * s) * gxy;
        var st = strength(mats[k], [s1, s2, t12], crit);
        pts.push({ z: zz, eps: [ex, ey, gxy], sig: sg, s12: [s1, s2, t12], e12: [e1, e2, g12], R: st.R, mode: st.mode });
        if (st.R < Rmin) { Rmin = st.R; crit0 = { ply: k, at: w ? 'bottom' : 'top', mode: st.mode }; }
      });
      out.push(pts);
    }
    return { e0: e0, kap: kap, plies: out, R: Rmin, crit: crit0, NM: NM };
  }

  /* progressive failure by ply discount: raise the load in proportion; a ply failing in the matrix or in shear loses
     its transverse and shear stiffness and the laminate carries on; the first fibre failure ends the test. */
  function progressive(plies, mats0, t, load, crit) {
    var mats = mats0.map(function (m) { return Object.assign({}, m); }), keys = ['Nx', 'Ny', 'Nxy', 'Mx', 'My', 'Mxy'];
    var dir = keys.map(function (k) { return load[k] || 0; }), mag = Math.hypot.apply(null, dir) || 1, U = {}, im = 0;
    keys.forEach(function (k, i) { U[k] = dir[i] / mag; if (Math.abs(dir[i]) > Math.abs(dir[im])) im = i; });
    var h = t.reduce(function (a, b) { return a + b; }, 0), sc = (im < 3 ? 1 / h : 1) * (dir[im] / mag), lam = 0, curve = [[0, 0]], events = [], state = plies.map(function () { return ''; });
    for (var step = 0; step < plies.length * 2 + 2; step++) {
      var L = laminate(plies, mats, t), r = analyse(L, plies, mats, U, crit); if (!r) break;
      var slope = r.e0.concat(r.kap)[im];
      if (lam > 0) curve.push([lam * slope, lam * sc]);
      var best = Infinity, bk = -1, bmode = '';
      r.plies.forEach(function (pp, k) { pp.forEach(function (p) { if (p.R < best) { best = p.R; bk = k; bmode = p.mode; } }); });
      if (bk < 0 || !isFinite(best) || best > 1e12) break;
      lam = Math.max(lam, best); curve.push([lam * slope, lam * sc]);
      events.push({ load: lam, ply: bk, angle: plies[bk], mode: bmode, value: lam * sc, strain: lam * slope });
      if (bmode === 'fibre') break;
      state[bk] = bmode; var m = mats[bk]; m.E2 *= 1e-3; m.G12 *= 1e-3; m.v12 *= 1e-3; m.Yt = m.Yc = m.S = 1e12;
    }
    return { curve: curve, events: events, state: state, first: events[0] || null, final: events.length ? events[events.length - 1] : null, main: im, h: h, mag: mag };
  }

  /* in-plane stiffness of the laminate when it is rotated by phi: Ex(phi) from the transformed compliance */
  function polar(L, steps) {
    if (!L.abd) return []; var a = [0, 1, 2].map(function (r) { return L.abd[r].slice(0, 3); }), out = [];
    for (var i = 0; i <= steps; i++) {
      var ph = 180 * i / steps * D2R, c = Math.cos(ph), s = Math.sin(ph);
      var a11 = a[0][0] * c * c * c * c + (2 * a[0][1] + a[2][2]) * s * s * c * c + a[1][1] * s * s * s * s + 2 * a[0][2] * c * c * c * s + 2 * a[1][2] * c * s * s * s;
      out.push([180 * i / steps, 1 / (L.h * a11)]);
    }
    return out;
  }
  var api = { MATS: MATS, parseLayup: parseLayup, Qmat: Qmat, Qbar: Qbar, laminate: laminate, analyse: analyse, strength: strength, progressive: progressive, polar: polar, inv: inv };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else G.VComp = api;
})(this);
