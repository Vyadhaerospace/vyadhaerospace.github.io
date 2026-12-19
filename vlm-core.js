/* Vyadh Aircraft CAD: vortex-lattice aerodynamics for the wing and the horizontal tail (window.VVLM).
   Horseshoe vortices on the quarter-chord line of each panel, control points at three-quarter chord (Katz & Plotkin),
   cosine spacing across the span, NACA 4-digit camber through the boundary condition, twist, sweep and dihedral.
   Lift from Kutta–Joukowski on the bound vortices; induced drag in the Trefftz plane; pitching moment about a chosen
   reference. Incompressible and inviscid: no fuselage, no stall, no profile drag. Units: metres, x aft, y right, z up. */
(function (G) {
  'use strict';
  const D2R = Math.PI / 180, FP = 1 / (4 * Math.PI);
  function camber(code) { code = String(code || '0012').replace(/\D/g, '').padStart(4, '0').slice(-4); const m = +code[0] / 100; let p = +code[1] / 10; if (m > 0 && p === 0) p = 0.4; return { m, p }; }
  const slope = (cb, x) => cb.m <= 0 ? 0 : x < cb.p ? 2 * cb.m / (cb.p * cb.p) * (cb.p - x) : 2 * cb.m / ((1 - cb.p) * (1 - cb.p)) * (cb.p - x);

  /* panels of one surface. o: {id, b, cr, lam, sweep (LE, deg), dih, twist (tip, deg), inc (deg), x0, z0, root, tip, ns, nc} */
  function surface(o) {
    const hb = o.b / 2, tL = Math.tan(o.sweep * D2R), tD = Math.tan((o.dih || 0) * D2R), cR = camber(o.root), cT = camber(o.tip), P = [], N = o.ns;
    const st = y => { const e = Math.min(1, Math.abs(y) / hb); return { xle: o.x0 + Math.abs(y) * tL + (o.chordFn ? 0.25 * o.cr * (1 - o.chordFn(e)) : 0), c: o.chordFn ? o.cr * o.chordFn(e) : o.cr * (1 - (1 - o.lam) * e), z: o.z0 + Math.abs(y) * tD, tw: (o.inc || 0) + (o.twist || 0) * e, e }; };
    const pt = (S, f, y) => { const dx = (f - 0.25) * S.c, t = S.tw * D2R; return [S.xle + 0.25 * S.c + dx * Math.cos(t), y, S.z - dx * Math.sin(t)]; };
    const ys = []; for (let k = 0; k <= N; k++) ys.push(-hb * Math.cos(Math.PI * k / N));
    for (let k = 0; k < N; k++) {
      const ya = ys[k], yb = ys[k + 1], ym = -hb * Math.cos(Math.PI * (k + 0.5) / N), /* semicircle midpoint: the right control point for cosine spacing */ A = st(ya), B = st(yb), M = st(ym);
      for (let j = 0; j < o.nc; j++) {
        const f0 = j / o.nc, fq = f0 + 0.25 / o.nc, f3 = f0 + 0.75 / o.nc;
        const a = pt(A, fq, ya), b = pt(B, fq, yb), cp = pt(M, f3, ym);
        const phi = M.tw * D2R - Math.atan(slope(cR, f3) * (1 - M.e) + slope(cT, f3) * M.e), gm = Math.sign(ym) * Math.atan(tD);
        P.push({ a, b, cp, n: [Math.sin(phi), -Math.sin(gm) * Math.cos(phi), Math.cos(gm) * Math.cos(phi)], strip: k, j, ym, c: M.c, dy: yb - ya, ds: Math.hypot(yb - ya, b[2] - a[2]), id: o.id });
      }
    }
    return { P, ys, N, nc: o.nc, id: o.id, S: o.b * o.cr * (1 + o.lam) / 2 };
  }
  /* velocity at P from a straight vortex segment A→B of unit strength */
  function seg(P, A, B, out) {
    const r1x = P[0] - A[0], r1y = P[1] - A[1], r1z = P[2] - A[2], r2x = P[0] - B[0], r2y = P[1] - B[1], r2z = P[2] - B[2];
    const cx = r1y * r2z - r1z * r2y, cy = r1z * r2x - r1x * r2z, cz = r1x * r2y - r1y * r2x, c2 = cx * cx + cy * cy + cz * cz;
    const l1 = Math.sqrt(r1x * r1x + r1y * r1y + r1z * r1z), l2 = Math.sqrt(r2x * r2x + r2y * r2y + r2z * r2z);
    if (c2 < 1e-12 || l1 < 1e-9 || l2 < 1e-9) return;
    const r0x = B[0] - A[0], r0y = B[1] - A[1], r0z = B[2] - A[2], k = FP / c2 * ((r0x * r1x + r0y * r1y + r0z * r1z) / l1 - (r0x * r2x + r0y * r2y + r0z * r2z) / l2);
    out[0] += k * cx; out[1] += k * cy; out[2] += k * cz;
  }
  function horseshoe(P, p, far, out) { const Af = [p.a[0] + far, p.a[1], p.a[2]], Bf = [p.b[0] + far, p.b[1], p.b[2]]; seg(P, Af, p.a, out); seg(P, p.a, p.b, out); seg(P, p.b, Bf, out); }
  function solveLin(A, b) {
    const n = b.length; for (let c = 0; c < n; c++) { let m = c; for (let r = c + 1; r < n; r++) if (Math.abs(A[r][c]) > Math.abs(A[m][c])) m = r; [A[c], A[m]] = [A[m], A[c]]; [b[c], b[m]] = [b[m], b[c]];
      const pv = A[c][c]; for (let r = c + 1; r < n; r++) { const f = A[r][c] / pv; if (!f) continue; const Ar = A[r], Ac = A[c]; for (let k = c; k < n; k++) Ar[k] -= f * Ac[k]; b[r] -= f * b[c]; } }
    const x = new Array(n); for (let r = n - 1; r >= 0; r--) { let s = b[r]; for (let k = r + 1; k < n; k++) s -= A[r][k] * x[k]; x[r] = s / A[r][r]; } return x;
  }

  /* build once per geometry: the influence matrix is factorised implicitly by solving for unit cases */
  function model(surfs, ref) {
    const P = [].concat(...surfs.map(s => s.P)), n = P.length, far = 1e4 * Math.max(1, ref.b), A = [];
    for (let i = 0; i < n; i++) { const row = new Array(n), pi = P[i]; for (let j = 0; j < n; j++) { const v = [0, 0, 0]; horseshoe(pi.cp, P[j], far, v); row[j] = v[0] * pi.n[0] + v[1] * pi.n[1] + v[2] * pi.n[2]; } A.push(row); }
    /* the circulation is linear in the angle of attack: solve for α = 0 and for a small α, then superpose */
    /* the right-hand side is −(cos α nx + sin α nz), so two solutions give every angle exactly */
    const gc = solveLin(A.map(r => r.slice()), P.map(p => -p.n[0])), gs = solveLin(A.map(r => r.slice()), P.map(p => -p.n[2]));
    return { surfs, P, n, ref, gc, gs };
  }
  /* loads at angle of attack α (deg). ref: {S, c, b, x} */
  function loads(Mo, al) {
    const { P, ref, surfs } = Mo, ar = al * D2R, ca = Math.cos(ar), sa = Math.sin(ar), V = [ca, 0, sa];
    const g = Mo.gc.map((v, i) => ca * v + sa * Mo.gs[i]);
    let L = 0, Mm = 0, perS = {}; const strips = {};
    P.forEach((p, i) => { const lx = p.b[0] - p.a[0], ly = p.b[1] - p.a[1], lz = p.b[2] - p.a[2];
      const F = [g[i] * (V[1] * lz - V[2] * ly), g[i] * (V[2] * lx - V[0] * lz), g[i] * (V[0] * ly - V[1] * lx)], lift = -F[0] * sa + F[2] * ca, xm = (p.a[0] + p.b[0]) / 2;
      L += lift; Mm += -(xm - ref.x) * lift; perS[p.id] = (perS[p.id] || 0) + lift;
      const key = p.id + ':' + p.strip; (strips[key] = strips[key] || { id: p.id, ym: p.ym, c: p.c, ds: p.ds, dy: p.dy, G: 0, z: (p.a[2] + p.b[2]) / 2, ny: p.n[1], nz: p.n[2], dcp: [] }).G += g[i];
      strips[key].dcp[p.j] = g[i] / (p.c / Mo.surfs.find(s => s.id === p.id).nc); /* ×2 gives ΔCp */ });
    /* Trefftz plane: trailing vortices at the strip edges as 2D point vortices */
    const S = Object.values(strips), tv = [];
    surfs.forEach(s => { const list = S.filter(t => t.id === s.id).sort((a, b) => a.ym - b.ym); for (let e = 0; e <= list.length; e++) { const gl = e > 0 ? list[e - 1].G : 0, gr = e < list.length ? list[e].G : 0; const y = s.ys[e], z = e > 0 ? list[e - 1].z : list[0].z; tv.push([y, z, gl - gr]); } });
    let Di = 0; S.forEach(t => { let vy = 0, vz = 0; tv.forEach(([y, z, Gv]) => { const dy = t.ym - y, dz = t.z - z, r2 = dy * dy + dz * dz; if (r2 < 1e-12) return; vy += -Gv * dz / (2 * Math.PI * r2); vz += Gv * dy / (2 * Math.PI * r2); }); t.w = vy * t.ny + vz * t.nz; Di += -0.5 * t.G * t.w * t.ds; });
    const q = 0.5, CL = L / (q * ref.S), CDi = Di / (q * ref.S), Cm = Mm / (q * ref.S * ref.c);
    return { al, CL, CDi, Cm, e: CL * CL / (Math.PI * (ref.b * ref.b / ref.S) * Math.max(CDi, 1e-12)), strips: S, perS: Object.fromEntries(Object.entries(perS).map(([k2, v]) => [k2, v / (q * ref.S)])) };
  }
  G.VVLM = { surface, model, loads };
})(window);
