/* Vyadh Aerospike Nozzle Lab: the physics, with no drawing. window.VSpike.
   Ideal contour: Angelino's method. The flow turns round the cowl lip in a centred Prandtl–Meyer fan; each Mach line
   from the lip ends on the plug where the stream tube between lip and plug has the isentropic area for that Mach number.
   For a linear (two-dimensional) plug this is the exact simple-wave solution; for an annular plug it is the usual close
   approximation to a full method-of-characteristics design.
   Thrust: momentum and pressure at the sonic line, plus the pressure on the plug wall, plus the base. Off design the wall
   pressure is taken as the ideal value until it falls to ambient, and ambient after that (the outer jet boundary is free
   and recompresses the flow), which is what gives the plug its altitude compensation.
   Base: open wake at low altitude (base pressure = ambient); closed wake at high altitude, where the recirculating base
   flow acts as a fluid plug carrying part of the thrust of the removed tip. Base bleed fills it out, up to about 2% of
   the flow, as reported in tests (Tomita et al. 1998–99; Wang et al., BUAA). */
(function () {
  const g0 = 9.80665;
  const PROPS = {
    lh2: { name: 'LOX / LH₂', of: 6.0, cstar: 2330, g: 1.20, note: 'O/F 6.0' },
    ch4: { name: 'LOX / CH₄', of: 3.5, cstar: 1860, g: 1.18, note: 'O/F 3.5' },
    rp1: { name: 'LOX / RP-1', of: 2.6, cstar: 1780, g: 1.20, note: 'O/F 2.6' }
  };
  const mk = g => {
    const gm = (g - 1) / 2, ex = g / (g - 1);
    const ptp = M => Math.pow(1 + gm * M * M, ex);                                     // p0/p
    const AR = M => (1 / M) * Math.pow((2 / (g + 1)) * (1 + gm * M * M), (g + 1) / (2 * (g - 1)));
    const nu = M => { if (M <= 1) return 0; const a = Math.sqrt((g + 1) / (g - 1)), b = Math.sqrt(M * M - 1); return a * Math.atan(b / a) - Math.atan(b); };
    const mu = M => Math.asin(Math.min(1, 1 / M));
    const nuMax = (Math.sqrt((g + 1) / (g - 1)) - 1) * Math.PI / 2;
    const Mnu = v => { if (v <= 0) return 1; let lo = 1, hi = 80; for (let k = 0; k < 70; k++) { const m = (lo + hi) / 2; nu(m) < v ? lo = m : hi = m; } return (lo + hi) / 2; };
    const Mar = a => { let lo = 1, hi = 60; for (let k = 0; k < 70; k++) { const m = (lo + hi) / 2; AR(m) < a ? lo = m : hi = m; } return (lo + hi) / 2; };
    const Mp = pr => Math.sqrt(Math.max(0, (Math.pow(pr, -1 / ex) - 1) / gm));         // Mach for p/p0 = pr
    const Gam = Math.sqrt(g) * Math.pow(2 / (g + 1), (g + 1) / (2 * (g - 1)));
    const pStar = Math.pow(2 / (g + 1), ex);                                            // p*/p0
    const cfMom = pr => Gam * Math.sqrt(2 * g / (g - 1) * (1 - Math.pow(Math.max(pr, 0), 1 / ex)));
    return { g, ptp, AR, nu, mu, nuMax, Mnu, Mar, Mp, Gam, pStar, cfMom };
  };

  /* ideal plug contour, lip at (0, 1); x downstream, r (or h, linear) from the axis (plane of symmetry) */
  /* Mi > 1: part of the expansion happens inside the thrusters (internal–external expansion), so the external fan
     starts at Mi and the thrusters lean over less. Mi = 1: a pure external-expansion plug with a sonic throat at the lip. */
  function contour(G, eps, lin, Mi = 1, n = 160) {
    const Me = G.Mar(eps), ne = G.nu(Me), ni = G.nu(Mi), pts = [];
    for (let k = 0; k <= n; k++) {
      const v = ni + (ne - ni) * Math.pow(k / n, 1.35), M = k ? G.Mnu(v) : Mi, m = G.mu(M), a = ne - G.nu(M) + m;
      const q = G.AR(M) * Math.sin(a) / (eps * Math.sin(m));
      let r = lin ? 1 - q : Math.sqrt(Math.max(0, 1 - q)); if (k === n) r = 0;
      const x = Math.abs(Math.tan(a)) < 1e-9 ? 0 : (1 - r) / Math.tan(a);
      pts.push({ x, r, M, a, th: ne - G.nu(M), p: 1 / G.ptp(M) });
    }
    return { Me, ne, Mi, ni, thi: ne - ni, pts, L: pts[n].x, xs: pts[0].x, rs: pts[0].r };
  }

  /* everything about one design at one ambient pressure ratio pa/pc */
  function design(o) {
    const P = PROPS[o.prop] || PROPS.lh2, G = mk(P.g), lin = o.kind === 'linear', eps = o.eps, ei = Math.min(Math.max(1, o.ei || 1), eps * 0.9);
    const C = contour(G, eps, lin, ei > 1.0001 ? G.Mar(ei) : 1), pts = C.pts, L = C.L;
    /* truncation: keep the plug up to x = tr·L (tr = 1: full length) */
    const tr = Math.min(1, Math.max(0.05, o.tr)), xc = tr * L;
    let ic = pts.findIndex(p => p.x >= xc); if (ic < 1) ic = pts.length - 1;
    const pA = pts[ic - 1], pB = pts[ic], f = (xc - pA.x) / Math.max(1e-12, pB.x - pA.x);
    const cut = tr >= 0.999 ? pts[pts.length - 1] : { x: xc, r: pA.r + f * (pB.r - pA.r), M: pA.M + f * (pB.M - pA.M), p: pA.p + f * (pB.p - pA.p) };
    const plug = pts.slice(0, ic).concat([cut]);
    const sq = r => lin ? r : r * r;                    // projected area per A_exit
    /* tip thrust lost by cutting, at vacuum, per pc·A* */
    let tip = 0; for (let i = ic; i < pts.length; i++) { const a = i === ic ? cut : pts[i - 1], b = pts[i]; tip += eps * 0.5 * (a.p + b.p) * (sq(a.r) - sq(b.r)); }
    const Ab = sq(cut.r);                                // base area per A_exit
    const bleed = Math.max(0, o.bleed || 0), fill = Math.min(1, bleed / 0.02);
    const etaB = 0.5 + 0.42 * Math.pow(fill, 0.8);       // share of the removed tip's thrust the closed wake recovers
    const pbc = Ab > 1e-6 ? etaB * tip / (eps * Ab) : 0; // closed-wake base pressure / pc
    const gap = o.kind === 'cluster' ? Math.max(0, 1 - (o.cover || 0.8)) : 0;
    const etaCl = 1 - 0.055 * gap;                       // clustered modules: loss in proportion to the gaps between them
    const Lfull = L, Lc = xc - Math.min(0, C.xs);        // plug length from the shoulder to the cut

    /* across the first Mach line (lip to plug shoulder) the flow is uniform at Mi, turned inward by thi:
       momentum ṁV cos thi plus (p − pa) on its projected area. For Mi = 1 this is ((γ+1)p* − pa) cos θ at the sonic line. */
    const pi_ = 1 / G.ptp(C.Mi), Api = eps * (sq(1) - sq(C.rs));
    const pe0 = 1 / G.ptp(C.Me), Ftf = pa => G.g * pi_ * C.Mi * C.Mi * ei * Math.cos(C.thi) + (pi_ - pa) * Api;
    const wallF = (list, pa) => { let F = 0; for (let i = 1; i < list.length; i++) { const a = list[i - 1], b = list[i]; F += eps * (0.5 * (Math.max(a.p, pa) + Math.max(b.p, pa)) - pa) * (sq(a.r) - sq(b.r)); } return F; };
    const rAt = x => { if (x >= L) return 0; if (x <= pts[0].x) return pts[0].r; let i = 1; while (pts[i].x < x) i++; const a = pts[i - 1], b = pts[i]; return a.r + (x - a.x) / (b.x - a.x) * (b.r - a.r); };
    /* overexpanded (pa > pe): the jet boundary leaves the lip at ambient pressure and turns inward; the waves it reflects
       land back on the plug as compressions just downstream of the point where the wall pressure has fallen to ambient.
       A full-length plug then delivers close to the ideal thrust for that ambient pressure, less a compensation loss
       that grows to 3.5 % at strong overexpansion. The recompression load is spread over the plug from that point for as
       far again; a cut inside that stretch keeps only its share. */
    function recomp(pa) {
      if (pa <= pe0) return { D: 0, frac: 0, xa: L, xl: L, dp: 0 };
      const T = G.cfMom(pa) * (1 - 0.035 * (1 - pe0 / pa)), Cp = Ftf(pa) + wallF(pts, pa), D = Math.max(0, T - Cp);
      let ia = pts.findIndex(q => q.p <= pa); if (ia < 0) ia = pts.length - 1;
      const xa = pts[ia].x, xl = Math.min(L, xa + (xa - C.xs)), ra = rAt(xa), rl = rAt(xl), A1 = Math.max(1e-9, sq(ra) - sq(rl));
      const kept = cut.x > xa ? Math.max(0, sq(ra) - sq(Math.max(cut.r, rl))) : 0;
      return { D, frac: Math.min(1, kept / A1), xa, xl, dp: D / (eps * A1) };
    }
    function at(pa) {                                     // pa = ambient / chamber pressure
      const Ft = Ftf(pa), Fw = wallF(plug, pa), rc = recomp(pa), Fr = rc.D * rc.frac;
      const open = pa >= pbc, pb = open ? pa : pbc, Fb = eps * (pb - pa) * Ab;
      const k = etaCl / (1 + bleed);                      // bleed is extra flow with no momentum of its own except through the base
      return { cf: (Ft + Fw + Fr + Fb) * k, Ft: Ft * k, Fw: (Fw + Fr) * k, Fb: Fb * k, open, pb, rc };
    }
    /* wall pressure along the plug at an ambient pressure, ideal and as modelled */
    function wall(pa) { const rc = recomp(pa); return plug.map(q => { const u = (q.x - rc.xa) / Math.max(1e-9, rc.xl - rc.xa); return { x: q.x, r: q.r, p: q.p, pe: Math.max(q.p, pa) + (u >= 0 && u <= 1 ? rc.dp * 1.5708 * Math.sin(Math.PI * u) : 0) }; }); }
    /* the comparisons */
    const pe = 1 / G.ptp(C.Me), lam = 0.985;               // 80 % Rao bell, same area ratio
    function bell(pa) {
      /* Schmucker separation criterion: p_sep / pa = (1.88 M − 1)^−0.64 */
      const crit = e => { const M = G.Mar(e), p = 1 / G.ptp(M); return p / pa - Math.pow(1.88 * M - 1, -0.64); };
      if (crit(eps) >= 0) return { cf: lam * G.cfMom(pe) + (pe - pa) * eps, sep: false, es: eps };
      let lo = 1.01, hi = eps; if (crit(lo) < 0) lo = 1.0001;
      for (let k = 0; k < 60; k++) { const m = (lo + hi) / 2; crit(m) >= 0 ? lo = m : hi = m; }
      const es = lo, ps = 1 / G.ptp(G.Mar(es));
      return { cf: lam * G.cfMom(ps) + (ps - pa) * es, sep: true, es };
    }
    const ideal = pa => G.cfMom(pa);                     // perfectly expanded at every altitude
    return { P, G, C, eps, ei, lin, tr, cut, plug, tip, Ab, pbc, etaB, gap, etaCl, bleed, Lfull, Lc, xc, pe, at, bell, ideal, wall, recomp };
  }

  /* standard atmosphere to 86 km (US 1976): pressure in Pa */
  function patm(h) {
    const L = [[0, 288.15, -0.0065, 101325], [11000, 216.65, 0, 22632.06], [20000, 216.65, 0.001, 5474.889], [32000, 228.65, 0.0028, 868.0187], [47000, 270.65, 0, 110.9063], [51000, 270.65, -0.0028, 66.93887], [71000, 214.65, -0.002, 3.956420], [84852, 186.946, 0, 0.3734]];
    if (h >= 100000) return 0.032; let i = L.length - 1; while (i > 0 && h < L[i][0]) i--;
    const [h0, T0, a, p0] = L[i], gR = 9.80665 * 0.0289644 / 8.31446;
    return a === 0 ? p0 * Math.exp(-gR * (h - h0) / T0) : p0 * Math.pow(T0 / (T0 + a * (h - h0)), gR / a);
  }
  /* altitude where the ambient pressure is p (Pa) */
  function hFor(p) { let lo = 0, hi = 100000; for (let k = 0; k < 60; k++) { const m = (lo + hi) / 2; patm(m) > p ? lo = m : hi = m; } return (lo + hi) / 2; }

  window.VSpike = { PROPS, mk, contour, design, patm, hFor, g0 };
})();
