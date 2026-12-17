/* Vyadh Wing CAD: geometry kernel. NACA 4-digit sections, lofted lifting surfaces with twist, sweep and dihedral,
   a body of revolution for the fuselage, closed triangle meshes with consistent outward normals, planform analysis
   (area, aspect ratio, mean aerodynamic chord, lift-curve slope, tail volume, neutral point) and exporters for
   STL, OBJ, DXF and Selig .dat. Units: metres. Axes: x aft, y to the right wing tip, z up. No dependencies. */
(function (G) {
  'use strict';
  var D2R = Math.PI / 180;

  /* ---------- NACA 4-digit section, Selig order: TE -> upper -> LE -> lower -> TE (closed trailing edge) ---------- */
  function naca(code, N) {
    N = N || 40; code = String(code || '0012').replace(/\D/g, '').padStart(4, '0').slice(-4);
    var m = +code[0] / 100, p = +code[1] / 10, t = +code.slice(2) / 100, up = [], lo = [], j;
    if (t <= 0) t = 0.01;
    if (m > 0 && p === 0) p = 0.4;
    for (j = 0; j <= N; j++) {
      var x = 0.5 * (1 - Math.cos(Math.PI * j / N)); /* cosine spacing, j=0 at LE */
      var yt = 5 * t * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x * x * x - 0.1036 * x * x * x * x);
      var yc = 0, dy = 0;
      if (m > 0) { if (x < p) { yc = m / (p * p) * (2 * p * x - x * x); dy = 2 * m / (p * p) * (p - x); } else { yc = m / ((1 - p) * (1 - p)) * (1 - 2 * p + 2 * p * x - x * x); dy = 2 * m / ((1 - p) * (1 - p)) * (p - x); } }
      var th = Math.atan(dy);
      up.push([x - yt * Math.sin(th), yc + yt * Math.cos(th)]); lo.push([x + yt * Math.sin(th), yc - yt * Math.cos(th)]);
    }
    var loop = [];
    for (j = N; j >= 0; j--) loop.push(up[j]);          /* TE ... LE along the upper surface */
    for (j = 1; j < N; j++) loop.push(lo[j]);           /* just after LE ... just before TE along the lower surface */
    return { code: code, N: N, loop: loop, m: m, p: p, t: t };   /* loop has 2N points; loop[0] is the TE, loop[N] the LE */
  }
  function datFile(code, N) {
    var a = naca(code, N || 60), s = 'NACA ' + a.code + '\n';
    a.loop.concat([a.loop[0]]).forEach(function (q) { s += ' ' + q[0].toFixed(6) + '  ' + q[1].toFixed(6) + '\n'; });
    return s;
  }

  /* ---------- trapezoidal planform analysis ---------- */
  function planform(b, cr, lam, sweepLE) {
    var S = b * cr * (1 + lam) / 2, AR = b * b / S, mac = 2 / 3 * cr * (1 + lam + lam * lam) / (1 + lam), ymac = b / 6 * (1 + 2 * lam) / (1 + lam);
    var tLE = Math.tan(sweepLE * D2R), tn = function (f) { return tLE - 4 * f / AR * (1 - lam) / (1 + lam); };
    return { S: S, AR: AR, mac: mac, ymac: ymac, xmac: ymac * tLE, ct: cr * lam, sweepQC: Math.atan(tn(0.25)) / D2R, sweepHC: Math.atan(tn(0.5)) / D2R };
  }
  /* lift-curve slope per radian, DATCOM/Helmbold form, incompressible, section efficiency 0.95 */
  function liftSlope(AR, sweepHC) { var k = 0.95, t = Math.tan(sweepHC * D2R); return 2 * Math.PI * AR / (2 + Math.sqrt(4 + AR * AR / (k * k) * (1 + t * t))); }

  function analyze(D) {
    var w = D.wing, h = D.ht, W = planform(w.b, w.cr, w.lam, w.sweep), H = planform(h.b, h.cr, h.lam, h.sweep);
    var aw = liftSlope(W.AR, W.sweepHC), at = liftSlope(H.AR, H.sweepHC), deda = Math.min(0.9, 2 * aw / (Math.PI * W.AR));
    var xacw = W.xmac + 0.25 * W.mac, xact = h.arm + H.xmac + 0.25 * H.mac, lt = xact - xacw, VH = H.S * lt / (W.S * W.mac), eta = 0.9;
    var hn = 0.25 + eta * VH * (at / aw) * (1 - deda), xnp = W.xmac + hn * W.mac;
    var V = D.vt, Vp = planform(2 * V.h, V.cr, V.lam, V.sweep), Sv = Vp.S / 2, lv = finX(D) + Vp.xmac + 0.25 * Vp.mac - xacw;
    return { W: W, H: H, aw: aw, at: at, deda: deda, xacw: xacw, xact: xact, lt: lt, VH: VH, eta: eta, hn: hn, xnp: xnp,
      cgFwd: xnp - 0.15 * W.mac, cgAft: xnp - 0.05 * W.mac, Sv: Sv, VV: Sv * lv / (W.S * w.b), lv: lv };
  }

  /* ---------- meshing ---------- */
  function Mesh(name) { this.name = name; this.v = []; this.f = []; }
  Mesh.prototype.add = function (p) { this.v.push(p[0], p[1], p[2]); return this.v.length / 3 - 1; };
  Mesh.prototype.tri = function (a, b, c) { if (a !== b && b !== c && a !== c) this.f.push(a, b, c); };

  /* a lifting surface from a list of stations; each station: {x, y, z, c, tw (deg, about quarter chord), u (0..1 root->tip blend), vert} */
  function surface(name, stations, afA, afB) {
    var M = new Mesh(name), n = afA.loop.length, rings = [];
    stations.forEach(function (s) {
      var ring = [], ct = Math.cos(s.tw * D2R), st = Math.sin(s.tw * D2R);
      for (var i = 0; i < n; i++) {
        var px = afA.loop[i][0] * (1 - s.u) + afB.loop[i][0] * s.u, pz = afA.loop[i][1] * (1 - s.u) + afB.loop[i][1] * s.u;
        var dx = (px - 0.25) * s.c, dz = pz * s.c;
        /* positive twist = nose up: rotate in the x–z plane about the quarter chord */
        var rx = 0.25 * s.c + dx * ct + dz * st, rz = -dx * st + dz * ct;
        ring.push(M.add(s.vert ? [s.x + rx, s.y + rz, s.z] : [s.x + rx, s.y, s.z + rz]));
      }
      rings.push(ring);
    });
    for (var k = 0; k + 1 < rings.length; k++) for (var i = 0; i < n; i++) {
      var a = rings[k][i], b = rings[k][(i + 1) % n], c = rings[k + 1][(i + 1) % n], d = rings[k + 1][i];
      M.tri(a, b, c); M.tri(a, c, d);
    }
    var N = (n / 2) | 0;
    [rings[0], rings[rings.length - 1]].forEach(function (r) {
      /* strip cap pairing upper and lower points at the same chord index */
      var U = function (j) { return r[(N - j + n) % n]; }, L = function (j) { return r[(N + j) % n]; };
      for (var j = 0; j < N; j++) {
        if (j === 0) M.tri(U(0), U(1), L(1));
        else if (j === N - 1) M.tri(U(j), U(N), L(j));
        else { M.tri(U(j), U(j + 1), L(j + 1)); M.tri(U(j), L(j + 1), L(j)); }
      }
    });
    return orient(M);
  }
  function spanStations(s, nHalf, full, f) {
    var out = [], k;
    for (k = -nHalf; k <= nHalf; k++) { if (!full && k < 0) continue; var e = Math.sin(Math.PI / 2 * k / nHalf); out.push(f(e)); }
    return out;
  }
  function wingMesh(name, P, x0, z0, afR, afT, nHalf) {
    var s = P.b / 2, tl = Math.tan(P.sweep * D2R), td = Math.tan((P.dih || 0) * D2R);
    return surface(name, spanStations(s, nHalf, true, function (e) {
      var a = Math.abs(e), y = e * s; return { x: x0 + a * s * tl, y: y, z: z0 + a * s * td, c: P.cr * (1 - (1 - P.lam) * a), tw: (P.twist || 0) * a, u: a };
    }), afR, afT);
  }
  function finMesh(name, P, x0, z0, af, n) {
    var tl = Math.tan(P.sweep * D2R), st = [];
    for (var k = 0; k <= n; k++) { var a = k / n; st.push({ x: x0 + a * P.h * tl, y: 0, z: z0 + a * P.h, c: P.cr * (1 - (1 - P.lam) * a), tw: 0, u: a, vert: true }); }
    return surface(name, st, af, af);
  }
  /* fuselage: smooth body of revolution with an upswept tail cone */
  function fuselageMesh(F, xNose, xTail, nx, nt) {
    var M = new Mesh('fuselage'), L = xTail - xNose, R = F.d / 2, rings = [];
    for (var k = 0; k <= nx; k++) {
      var u = 0.5 * (1 - Math.cos(Math.PI * k / nx)), x = xNose + u * L, r, zc = 0;
      if (u < 0.18) r = R * Math.sqrt(1 - Math.pow(1 - u / 0.18, 2)) ;
      else if (u < 0.6) r = R;
      else { var v = (u - 0.6) / 0.4; r = R * (1 - 0.82 * v * v * (3 - 2 * v)); zc = R * 0.55 * v * v; }
      r = Math.max(r, R * 0.04);
      var ring = [];
      for (var j = 0; j < nt; j++) { var a = 2 * Math.PI * j / nt; ring.push(M.add([x, r * Math.cos(a), zc + r * Math.sin(a) * 1.05])); }
      rings.push(ring);
    }
    for (k = 0; k < nx; k++) for (var j = 0; j < nt; j++) { var a1 = rings[k][j], b1 = rings[k][(j + 1) % nt], c1 = rings[k + 1][(j + 1) % nt], d1 = rings[k + 1][j]; M.tri(a1, b1, c1); M.tri(a1, c1, d1); }
    var nose = M.add([xNose, 0, 0]), tail = M.add([xTail, 0, R * 0.55]);
    for (j = 0; j < nt; j++) { M.tri(nose, rings[0][(j + 1) % nt], rings[0][j]); M.tri(tail, rings[nx][j], rings[nx][(j + 1) % nt]); }
    return orient(M);
  }

  /* make every shared edge run in opposite directions in its two triangles, then point the normals outward */
  function orient(M) {
    var f = M.f, nt = f.length / 3, E = new Map(), key = function (a, b) { return a < b ? a + ',' + b : b + ',' + a; }, t, e;
    for (t = 0; t < nt; t++) for (e = 0; e < 3; e++) { var k = key(f[3 * t + e], f[3 * t + (e + 1) % 3]); (E.get(k) || E.set(k, []).get(k)).push(t); }
    var seen = new Uint8Array(nt), dir = function (t, a, b) { for (var e = 0; e < 3; e++) if (f[3 * t + e] === a && f[3 * t + (e + 1) % 3] === b) return 1; return 0; };
    for (var s0 = 0; s0 < nt; s0++) {
      if (seen[s0]) continue; seen[s0] = 1; var q = [s0];
      while (q.length) {
        t = q.pop();
        for (e = 0; e < 3; e++) {
          var a = f[3 * t + e], b = f[3 * t + (e + 1) % 3], nb = E.get(key(a, b));
          for (var i = 0; i < nb.length; i++) { var u = nb[i]; if (u === t || seen[u]) continue;
            if (dir(u, a, b)) { var tmp = f[3 * u + 1]; f[3 * u + 1] = f[3 * u + 2]; f[3 * u + 2] = tmp; }
            seen[u] = 1; q.push(u); }
        }
      }
    }
    if (volume(M) < 0) for (t = 0; t < nt; t++) { var tmp2 = f[3 * t + 1]; f[3 * t + 1] = f[3 * t + 2]; f[3 * t + 2] = tmp2; }
    return M;
  }
  function volume(M) {
    var v = M.v, f = M.f, s = 0;
    for (var i = 0; i < f.length; i += 3) {
      var a = 3 * f[i], b = 3 * f[i + 1], c = 3 * f[i + 2];
      s += v[a] * (v[b + 1] * v[c + 2] - v[b + 2] * v[c + 1]) - v[a + 1] * (v[b] * v[c + 2] - v[b + 2] * v[c]) + v[a + 2] * (v[b] * v[c + 1] - v[b + 1] * v[c]);
    }
    return s / 6;
  }
  function closed(M) { /* every edge used exactly twice, in opposite directions */
    var E = new Map(), f = M.f;
    for (var i = 0; i < f.length; i += 3) for (var e = 0; e < 3; e++) { var a = f[i + e], b = f[i + (e + 1) % 3], k = a + ',' + b; if (E.has(k)) return false; E.set(k, 1); }
    for (var k2 of E.keys()) { var p = k2.split(','); if (!E.has(p[1] + ',' + p[0])) return false; }
    return true;
  }

  function finX(D) { var h = D.ht, v = D.vt; return h.t ? h.arm - v.h * Math.tan(v.sweep * D2R) * 0.94 + 0.1 * v.cr * v.lam : h.arm - 0.05 * v.cr; }
  function build(D, fine) {
    var nW = fine ? 28 : 18, nA = fine ? 40 : 28, w = D.wing, h = D.ht, v = D.vt, R = D.fus.d / 2;
    var zW = { low: -0.55 * R, mid: 0, high: 0.62 * R }[w.pos || 'mid'];
    var parts = [wingMesh('wing', w, 0, zW, naca(w.root, nA), naca(w.tip, nA), nW)];
    var finZ = R * 0.55 + R * 0.1, zT = R * 0.25;
    parts.push(wingMesh('horizontal tail', h, h.arm, h.t ? finZ + v.h * 0.985 : zT, naca(h.af, nA), naca(h.af, nA), Math.max(8, nW / 2 | 0)));
    parts.push(finMesh('vertical tail', v, finX(D), finZ - R * 0.3, naca(v.af, nA), Math.max(6, nW / 3 | 0)));
    if (D.fus.show) {
      var xN = -D.fus.nose, xT = h.arm + Math.max(h.cr, v.cr) * 1.08;
      parts.push(fuselageMesh(D.fus, xN, xT, fine ? 60 : 40, fine ? 36 : 24));
    }
    return parts;
  }

  /* ---------- exporters ---------- */
  function stl(parts, scale) {
    var nt = parts.reduce(function (s, p) { return s + p.f.length / 3; }, 0), buf = new ArrayBuffer(84 + 50 * nt), dv = new DataView(buf), o = 84;
    var head = 'Vyadh Aerospace Wing CAD - units: millimetres'; for (var i = 0; i < head.length; i++) dv.setUint8(i, head.charCodeAt(i));
    dv.setUint32(80, nt, true);
    parts.forEach(function (M) {
      var v = M.v, f = M.f;
      for (var t = 0; t < f.length; t += 3) {
        var a = 3 * f[t], b = 3 * f[t + 1], c = 3 * f[t + 2];
        var ux = v[b] - v[a], uy = v[b + 1] - v[a + 1], uz = v[b + 2] - v[a + 2], wx = v[c] - v[a], wy = v[c + 1] - v[a + 1], wz = v[c + 2] - v[a + 2];
        var nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx, l = Math.hypot(nx, ny, nz) || 1;
        dv.setFloat32(o, nx / l, true); dv.setFloat32(o + 4, ny / l, true); dv.setFloat32(o + 8, nz / l, true); o += 12;
        [a, b, c].forEach(function (q) { dv.setFloat32(o, v[q] * scale, true); dv.setFloat32(o + 4, v[q + 1] * scale, true); dv.setFloat32(o + 8, v[q + 2] * scale, true); o += 12; });
        dv.setUint16(o, 0, true); o += 2;
      }
    });
    return buf;
  }
  function obj(parts, scale) {
    var s = '# Vyadh Aerospace Wing CAD, units: millimetres\n', base = 1;
    parts.forEach(function (M) {
      s += 'o ' + M.name.replace(/\s+/g, '_') + '\n';
      for (var i = 0; i < M.v.length; i += 3) s += 'v ' + (M.v[i] * scale).toFixed(3) + ' ' + (M.v[i + 1] * scale).toFixed(3) + ' ' + (M.v[i + 2] * scale).toFixed(3) + '\n';
      for (var t = 0; t < M.f.length; t += 3) s += 'f ' + (M.f[t] + base) + ' ' + (M.f[t + 1] + base) + ' ' + (M.f[t + 2] + base) + '\n';
      base += M.v.length / 3;
    });
    return s;
  }
  /* top view (planform) of wing and horizontal tail, plus the MAC lines, as DXF R12 polylines in millimetres */
  function dxf(D, A) {
    var L = [], k = 1000;
    var poly = function (pts, layer) { L.push('0', 'POLYLINE', '8', layer, '66', '1', '70', '1'); pts.forEach(function (p) { L.push('0', 'VERTEX', '8', layer, '10', (p[1] * k).toFixed(3), '20', (-p[0] * k).toFixed(3)); }); L.push('0', 'SEQEND'); };
    var line = function (a, b, layer) { L.push('0', 'LINE', '8', layer, '10', (a[1] * k).toFixed(3), '20', (-a[0] * k).toFixed(3), '11', (b[1] * k).toFixed(3), '21', (-b[0] * k).toFixed(3)); };
    var plan = function (P, x0) { var s = P.b / 2, t = Math.tan(P.sweep * D2R), ct = P.cr * P.lam;
      return [[x0, 0], [x0 + s * t, s], [x0 + s * t + ct, s], [x0 + P.cr, 0], [x0 + s * t + ct, -s], [x0 + s * t, -s]]; };
    L.push('0', 'SECTION', '2', 'ENTITIES');
    poly(plan(D.wing, 0), 'WING'); poly(plan(D.ht, D.ht.arm), 'TAIL');
    line([A.W.xmac, A.W.ymac], [A.W.xmac + A.W.mac, A.W.ymac], 'MAC'); line([A.W.xmac, -A.W.ymac], [A.W.xmac + A.W.mac, -A.W.ymac], 'MAC');
    line([A.xnp, -0.6], [A.xnp, 0.6], 'NEUTRAL_POINT'); line([A.cgFwd, -0.4], [A.cgFwd, 0.4], 'CG_LIMITS'); line([A.cgAft, -0.4], [A.cgAft, 0.4], 'CG_LIMITS');
    L.push('0', 'ENDSEC', '0', 'EOF');
    return L.join('\n') + '\n';
  }

  var PRESETS = {
    trainer: { name: 'Light trainer, high wing', wing: { b: 10.0, cr: 1.6, lam: 0.7, sweep: 0, dih: 1.5, twist: -2, root: '2412', tip: '2412', pos: 'high' }, ht: { b: 3.4, cr: 1.0, lam: 0.75, sweep: 4, af: '0012', arm: 4.6, t: false }, vt: { h: 1.4, cr: 1.2, lam: 0.55, sweep: 30, af: '0010' }, fus: { d: 1.2, nose: 1.9, show: true } },
    glider: { name: 'Sailplane', wing: { b: 15.0, cr: 1.0, lam: 0.4, sweep: 1, dih: 3, twist: -2.5, root: '4415', tip: '4412', pos: 'mid' }, ht: { b: 2.6, cr: 0.6, lam: 0.6, sweep: 6, af: '0010', arm: 4.4, t: true }, vt: { h: 1.2, cr: 1.0, lam: 0.55, sweep: 22, af: '0012' }, fus: { d: 0.7, nose: 1.6, show: true } },
    jet: { name: 'Business jet, T-tail', wing: { b: 13.4, cr: 2.9, lam: 0.42, sweep: 18, dih: 2.5, twist: -3, root: '2415', tip: '2410', pos: 'low' }, ht: { b: 4.5, cr: 1.4, lam: 0.5, sweep: 28, af: '0010', arm: 7.2, t: true }, vt: { h: 2.3, cr: 2.2, lam: 0.62, sweep: 40, af: '0010' }, fus: { d: 1.7, nose: 6.0, show: true } },
    uav: { name: 'Small fixed-wing UAV', wing: { b: 2.4, cr: 0.3, lam: 0.7, sweep: 0, dih: 2, twist: -1.5, root: '4412', tip: '2412', pos: 'high' }, ht: { b: 0.72, cr: 0.2, lam: 0.8, sweep: 0, af: '0009', arm: 0.95, t: false }, vt: { h: 0.26, cr: 0.24, lam: 0.6, sweep: 25, af: '0009' }, fus: { d: 0.14, nose: 0.38, show: true } }
  };

  var API = { finX: finX, naca: naca, datFile: datFile, planform: planform, liftSlope: liftSlope, analyze: analyze, build: build, volume: volume, closed: closed, stl: stl, obj: obj, dxf: dxf, PRESETS: PRESETS };
  if (typeof module !== 'undefined') module.exports = API; else G.WingCAD = API;
})(typeof window !== 'undefined' ? window : globalThis);
