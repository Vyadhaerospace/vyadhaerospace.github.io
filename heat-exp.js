/* Heat transfer lab: the university experiments. Heat transfer from a pin fin in natural and forced convection, and the
   double-pipe heat exchanger in parallel and counter flow (LMTD and effectiveness-NTU). Built on the lab kit (labkit.js). */
(function () {
'use strict';
const V = window.VLK, { num, sig, read } = V, g0 = 9.81;
/* ---------- property fits ---------- */
const air = TK => { const rho = 101325 / (287.05 * TK), mu = 1.716e-5 * (TK / 273.15) ** 1.5 * 383.55 / (TK + 110.4), k = 2.414e-2 * (TK / 273.15) ** 1.5 * 467.15 / (TK + 194), cp = 1007; return { rho, mu, k, cp, nu: mu / rho, Pr: mu * cp / k, al: k / (rho * cp) }; };
const water = T => { const rho = 1000 * (1 - (T + 288.9414) / (508929.2 * (T + 68.12963)) * (T - 3.9863) ** 2), mu = 2.414e-5 * 10 ** (247.8 / (T + 133.15)), k = 0.5706 + 1.756e-3 * T - 6.46e-6 * T * T, cp = 4181; return { rho, mu, k, cp, nu: mu / rho, Pr: mu * cp / k }; };

/* ---------- 1. pin fin ---------- */
const FIN = { d: 0.0127, L: 0.15, kN: 110, xs: [0, 0.0375, 0.075, 0.1125, 0.15], duct: [0.15, 0.1], d0: 0.06, Cd: 0.64, Rh: 400 };
const finTheta = (m, hmk, L, x) => (Math.cosh(m * (L - x)) + hmk * Math.sinh(m * (L - x))) / (Math.cosh(m * L) + hmk * Math.sinh(m * L));
const finG = (h, k, d, L) => { const P = Math.PI * d, A = Math.PI * d * d / 4, m = Math.sqrt(h * P / (k * A)), M = Math.sqrt(h * P * k * A), hmk = h / (m * k); return { m, M, hmk, G: M * (Math.tanh(m * L) + hmk) / (1 + hmk * Math.tanh(m * L)) }; };
function hForced(Vel, TfK, d) { const a = air(TfK), Re = Vel * d / a.nu; const [C, n] = Re < 4 ? [0.989, 0.33] : Re < 40 ? [0.911, 0.385] : Re < 4000 ? [0.683, 0.466] : Re < 40000 ? [0.193, 0.618] : [0.027, 0.805];
  const Nu = C * Re ** n * a.Pr ** (1 / 3); return { h: Nu * a.k / d, Re, Nu, C, n, a }; }
function hNatural(dT, TfK, d) { const a = air(TfK), Ra = g0 / TfK * Math.max(dT, 0.1) * d ** 3 / (a.nu * a.al); const Nu = (0.6 + 0.387 * Ra ** (1 / 6) / (1 + (0.559 / a.Pr) ** (9 / 16)) ** (8 / 27)) ** 2; return { h: Nu * a.k / d, Ra, Nu, a }; }
/* duct velocity from the orifice manometer */
const velOf = (dh, Ta) => { const a = air(Ta + 273.15), dp = 1000 * g0 * dh / 1000, Q = FIN.Cd * Math.PI * FIN.d0 ** 2 / 4 * Math.sqrt(2 * dp / a.rho); return Q / (FIN.duct[0] * FIN.duct[1]); };
function finState(B, s) {
  const Ta = B.Ta, Vel = s.mode === 'forced' ? B.vmax * s.fan / 100 : 0, P = (s.volt) ** 2 / FIN.Rh;
  let Tb = Ta + 40, h = 10, iter = 0, st;
  for (; iter < 60; iter++) { const Tm = Ta + 0.6 * (Tb - Ta), TfK = (Tm + Ta) / 2 + 273.15; const c = s.mode === 'forced' ? hForced(Vel, TfK, FIN.d) : hNatural(Tm - Ta, TfK, FIN.d); h = c.h * B.hf;
    st = finG(h, B.k, FIN.d, FIN.L); const nb = Ta + P / (B.Gl + st.G); if (Math.abs(nb - Tb) < 1e-6) { Tb = nb; break; } Tb = 0.5 * (Tb + nb); }
  return { Ta, Tb, h, Vel, P, st, T: FIN.xs.map(x => Ta + (Tb - Ta) * finTheta(st.m, st.hmk, FIN.L, x)) };
}
function run1(B, s) {
  const F = finState(B, s), key = B.roll + '|fin|' + s.mode + '|' + s.fan + '|' + s.volt;
  const T = F.T.map((t, i) => read(t + B.tc[i], 0.15, 0.1, key + '|T' + i)), Ta = read(F.Ta + B.tc[5], 0.15, 0.1, key + '|Ta');
  const dh = s.mode === 'forced' ? Math.max(1, read((() => { const a = air(Ta + 273.15), Q = F.Vel * FIN.duct[0] * FIN.duct[1], v0 = Q / (FIN.Cd * Math.PI * FIN.d0 ** 2 / 4); return a.rho * v0 * v0 / 2 / (1000 * g0) * 1000; })(), 0.6, 1, key + '|dh')) : 0;
  const Vm = read(s.volt, 0.4, 1, key + '|V'), I = read(Vm / FIN.Rh, 0.002, 0.01, key + '|I');
  return { T, Ta, dh, Vm, I, mode: s.mode, F };
}
function fitH(R) { const thb = R.T[0] - R.Ta, err = h => { const st = finG(h, FIN.kN, FIN.d, FIN.L); let e = 0; FIN.xs.forEach((x, i) => { if (i) e += (R.Ta + thb * finTheta(st.m, st.hmk, FIN.L, x) - R.T[i]) ** 2; }); return e; };
  let a = Math.log(1), b = Math.log(600); for (let i = 0; i < 80; i++) { const c = a + (b - a) * 0.382, d = a + (b - a) * 0.618; if (err(Math.exp(c)) < err(Math.exp(d))) b = d; else a = c; } return Math.exp((a + b) / 2); }
function solve1(R) {
  const Tm = R.T.reduce((a, b) => a + b, 0) / R.T.length, TfK = (Tm + R.Ta) / 2 + 273.15, a = air(TfK), thb = R.T[0] - R.Ta;
  let Vel = 0, c; if (R.mode === 'forced') { Vel = velOf(R.dh, R.Ta); c = hForced(Vel, TfK, FIN.d); } else c = hNatural(Tm - R.Ta, TfK, FIN.d);
  const h = c.h, st = finG(h, FIN.kN, FIN.d, FIN.L), mL = st.m * FIN.L, Lc = FIN.L + FIN.d / 4, eta = Math.tanh(st.m * Lc) / (st.m * Lc), Q = st.G * thb;
  const hf = fitH(R), sf = finG(hf, FIN.kN, FIN.d, FIN.L);
  return { Tm, Tf: TfK - 273.15, a, Vel, Re: c.Re, Ra: c.Ra, Nu: c.Nu, C: c.C, n: c.n, h, m: st.m, mL, eta, Q, thb, Tth: FIN.xs.map(x => R.Ta + thb * finTheta(st.m, st.hmk, FIN.L, x)), hf, mf: sf.m, Pin: R.Vm * R.I };
}

/* ---------- 2. double-pipe heat exchanger ---------- */
const HX = { di: 0.0127, do: 0.0159, Do: 0.022, L: 3.0, kw: 385 };
function nuTube(Re, Pr, lam) { if (Re < 2300) return lam; const f = (0.790 * Math.log(Re) - 1.64) ** -2, gn = R => (f / 8) * (R - 1000) * Pr / (1 + 12.7 * Math.sqrt(f / 8) * (Pr ** (2 / 3) - 1));
  if (Re < 3000) { const w = (Re - 2300) / 700; return lam * (1 - w) + gn(3000) * w; } return gn(Re); }
const epsNTU = (N, Cr, counter) => counter ? (Math.abs(1 - Cr) < 1e-6 ? N / (1 + N) : (1 - Math.exp(-N * (1 - Cr))) / (1 - Cr * Math.exp(-N * (1 - Cr)))) : (1 - Math.exp(-N * (1 + Cr))) / (1 + Cr);
function hxState(B, s) {
  const Thi = B.Thi[s.heat], Tci = B.Tci, counter = s.flow === 'counter', Vh = s.qh / 60000 * B.fq[0], Vc = s.qc / 60000 * B.fq[1];
  let Tho = Thi - 5, Tco = Tci + 3, U = 500, r;
  for (let it = 0; it < 40; it++) { const wh = water((Thi + Tho) / 2), wc = water((Tci + Tco) / 2), mh = Vh * wh.rho, mc = Vc * wc.rho, Ch = mh * wh.cp, Cc = mc * wc.cp;
    const Ai = Math.PI * HX.di ** 2 / 4, Aa = Math.PI / 4 * (HX.Do ** 2 - HX.do ** 2), Dh = HX.Do - HX.do;
    const Rei = Vh / Ai * HX.di / wh.nu, Rea = Vc / Aa * Dh / wc.nu, lam = (nfd, D, Re, Pr) => { const Gz = D / HX.L * Re * Pr; return nfd + 0.0668 * Gz / (1 + 0.04 * Gz ** (2 / 3)); };
    const hi = nuTube(Rei, wh.Pr, lam(3.66, HX.di, Rei, wh.Pr)) * wh.k / HX.di, ho = nuTube(Rea, wc.Pr, lam(5.6, Dh, Rea, wc.Pr)) * wc.k / Dh;
    const Ao = Math.PI * HX.do * HX.L; U = 1 / (HX.do / (HX.di * hi) + HX.do * Math.log(HX.do / HX.di) / (2 * HX.kw) + B.Rf + 1 / ho);
    const Cmin = Math.min(Ch, Cc), Cr = Cmin / Math.max(Ch, Cc), N = U * Ao / Cmin, e = epsNTU(N, Cr, counter), Q = e * Cmin * (Thi - Tci);
    Tho = Thi - Q / Ch; Tco = Tci + Q / Cc; r = { Thi, Tho, Tci, Tco, mh, mc, Ch, Cc, U, Q, e, N, Cr, Cmin, Rei, Rea, hi, ho, Ao, counter }; }
  return r;
}
function run2(B, s) {
  const H = hxState(B, s), key = B.roll + '|hx|' + s.flow + '|' + s.qh + '|' + s.qc + '|' + s.heat;
  const T = [H.Thi, H.Tho, H.Tci, H.Tco].map((t, i) => read(t + B.tc[i], 0.12, 0.1, key + '|T' + i));
  const th = read(water(H.Thi).rho * 1e-3 / H.mh, 0.25, 0.1, key + '|th'), tc = read(water(H.Tci).rho * 1e-3 / H.mc, 0.25, 0.1, key + '|tc');
  return { T, th, tc, flow: s.flow, H };
}
function solve2(R) {
  const [Thi, Tho, Tci, Tco] = R.T, counter = R.flow === 'counter', wh = water((Thi + Tho) / 2), wc = water((Tci + Tco) / 2);
  const mh = wh.rho * 1e-3 / R.th, mc = wc.rho * 1e-3 / R.tc, Qh = mh * wh.cp * (Thi - Tho), Qc = mc * wc.cp * (Tco - Tci), Q = (Qh + Qc) / 2;
  const d1 = counter ? Thi - Tco : Thi - Tci, d2 = counter ? Tho - Tci : Tho - Tco, lm = Math.abs(d1 - d2) < 1e-9 ? d1 : (d1 - d2) / Math.log(d1 / d2);
  const Ao = Math.PI * HX.do * HX.L, U = Q / (Ao * lm), Ch = mh * wh.cp, Cc = mc * wc.cp, Cmin = Math.min(Ch, Cc), Cr = Cmin / Math.max(Ch, Cc), e = Q / (Cmin * (Thi - Tci)), N = U * Ao / Cmin;
  return { mh, mc, Qh, Qc, Q, d1, d2, lm, Ao, U, Ch, Cc, Cmin, Cr, e, N, eth: epsNTU(N, Cr, counter), bal: (Qh - Qc) / Qh };
}
function profile(H, n = 120) { const UP = H.U * Math.PI * HX.do, dx = HX.L / n; let Th = H.Thi, Tc = H.counter ? H.Tco : H.Tci; const out = [[0, Th, Tc]];
  for (let i = 0; i < n; i++) { const q = UP * (Th - Tc) * dx; Th -= q / H.Ch; Tc += (H.counter ? -1 : 1) * q / H.Cc; out.push([(i + 1) * dx, Th, Tc]); } return out; }

function bench(roll) {
  const r = V.rng(V.h32('heat|' + roll)), dev = s => 1 + s * (r() - 0.5) * 2;
  return { roll, k: FIN.kN * dev(0.05), hf: 0.86 + 0.28 * r(), Gl: 0.35 * dev(0.15), Ta: 27 + 6 * r(), vmax: 7.5 * dev(0.05), tc: [0, 0, 0, 0, 0, 0].map(() => 0.35 * (r() - 0.5) * 2),
    Thi: { lo: 55 * dev(0.02), hi: 66 * dev(0.02) }, Tci: 26 + 6 * r(), fq: [dev(0.03), dev(0.03)], Rf: 1e-4 + 2e-4 * r() };
}

/* ---------- drawing ---------- */
function drawFin(g, W, H, X) {
  const { K, s, B, t, MOB } = X; K.bg(W, H); const F = finState(B, s);
  const dx0 = W * (MOB ? 0.12 : 0.06), dx1 = W * (MOB ? 0.94 : 0.62), dy0 = H * 0.2, dy1 = H * 0.72;
  /* duct (cut-away) */
  g.fillStyle = '#0E2A44'; g.fillRect(dx0, dy0, dx1 - dx0, dy1 - dy0); g.strokeStyle = '#5F7790'; g.lineWidth = 6; g.strokeRect(dx0, dy0, dx1 - dx0, dy1 - dy0);
  /* air streaks */
  if (s.mode === 'forced') { g.strokeStyle = 'rgba(159,200,240,.35)'; g.lineWidth = 1.5; const sp = F.Vel * 40; for (let i = 0; i < 26; i++) { const y = dy0 + 12 + (i * 37 % (dy1 - dy0 - 24)), x = dx0 + ((t * sp + i * 97) % (dx1 - dx0)); g.beginPath(); g.moveTo(x, y); g.lineTo(Math.max(dx0, x - 26), y); g.stroke(); } }
  else { g.strokeStyle = 'rgba(245,196,106,.22)'; g.lineWidth = 1.5; for (let i = 0; i < 10; i++) { const x = dx0 + 120 + i * 26, ph = (t * 18 + i * 13) % 80; g.beginPath(); g.moveTo(x, (dy0 + dy1) / 2 - 10 - ph); g.lineTo(x + 4 * Math.sin(t * 2 + i), (dy0 + dy1) / 2 - 30 - ph); g.stroke(); } }
  /* heater block on the wall and the fin */
  const fy = (dy0 + dy1) / 2, fx0 = dx0 + 4, flen = (dx1 - dx0) * 0.78, fd = MOB ? 18 : 16;
  g.fillStyle = '#7A2E1C'; g.fillRect(dx0 - 54, fy - 46, 54, 92); K.text('Heater', dx0 - 52, fy + 64, { size: 12, c: '#C9D8E6' });
  for (let i = 0; i < 80; i++) { const xf = i / 80, Tl = F.Ta + (F.Tb - F.Ta) * finTheta(F.st.m, F.st.hmk, FIN.L, xf * FIN.L); g.fillStyle = K.heat(Tl, F.Ta, F.Ta + 90); g.fillRect(fx0 + xf * flen, fy - fd / 2, flen / 80 + 1, fd); }
  FIN.xs.forEach((x, i) => { const px = fx0 + x / FIN.L * flen - (i === 4 ? 4 : 0); g.fillStyle = '#F5C46A'; g.beginPath(); g.arc(px, fy - fd / 2 - 2, 4, 0, 7); g.fill(); K.text('T' + (i + 1), px, fy - fd / 2 - 12, { size: 13, align: 'center', c: '#F5C46A' }); });
  g.fillStyle = '#9FB6CC'; g.beginPath(); g.arc(dx0 + 40, dy0 + 26, 4, 0, 7); g.fill(); K.text('T6 air', dx0 + 50, dy0 + 31, { size: 13, c: '#9FB6CC' });
  K.text(s.mode === 'forced' ? 'Air from the blower →' : 'Blower off: natural convection', dx0 + 10, dy1 + 26, { size: 13 });
  if (!MOB) { /* manometer */ const mx = W * 0.7, my = H * 0.24, mh = H * 0.48, dh = s.mode === 'forced' ? Math.min(mh * 0.45, (air(F.Ta + 273.15).rho * (F.Vel * FIN.duct[0] * FIN.duct[1] / (FIN.Cd * Math.PI * FIN.d0 ** 2 / 4)) ** 2 / 2 / (1000 * g0)) * 1000 * 1.6) : 0;
    g.strokeStyle = '#B9C7D6'; g.lineWidth = 2; g.strokeRect(mx, my, 14, mh); g.strokeRect(mx + 40, my, 14, mh); g.beginPath(); g.moveTo(mx, my + mh); g.lineTo(mx + 54, my + mh); g.stroke();
    g.fillStyle = 'rgba(80,150,230,.75)'; g.fillRect(mx + 2, my + mh / 2 + dh / 2, 10, mh / 2 - dh / 2 - 2); g.fillRect(mx + 42, my + mh / 2 - dh / 2, 10, mh / 2 + dh / 2 - 2); K.text('Orifice manometer', mx - 20, my - 10, { size: 13 });
    /* temperature indicator */ const ch = Math.floor(t / 1.6) % 6, val = ch < 5 ? F.T[ch] + B.tc[ch] : F.Ta + B.tc[5]; K.lcd(W * 0.79, H * 0.26, 220, num(val, 1) + ' °C', `Temperature indicator · channel T${ch + 1}`);
    K.lcd(W * 0.79, H * 0.46, 220, num(s.volt, 0) + ' V', 'Voltmeter'); K.lcd(W * 0.79, H * 0.64, 220, num(s.volt / FIN.Rh, 2) + ' A', 'Ammeter'); }
  else { const ch = Math.floor(t / 1.6) % 6, val = ch < 5 ? F.T[ch] + B.tc[ch] : F.Ta + B.tc[5]; K.lcd(W * 0.1, H * 0.82, 300, num(val, 1) + ' °C', `Channel T${ch + 1}`); }
}
function drawHX(g, W, H, X) {
  const { K, s, B, t, MOB } = X; K.bg(W, H); const Hs = hxState(B, s), P = profile(Hs, 60);
  const x0 = W * (MOB ? 0.2 : 0.08), x1 = W * (MOB ? 0.8 : 0.7), yc = H * 0.42, ro = MOB ? 46 : 52, ri = MOB ? 20 : 22, Tlo = Math.min(Hs.Tci, 20), Thi = Hs.Thi + 5;
  for (let i = 0; i < 60; i++) { const xa = x0 + (x1 - x0) * i / 60, w = (x1 - x0) / 60 + 1; g.fillStyle = K.heat(P[i][2], Tlo, Thi); g.fillRect(xa, yc - ro, w, ro - ri); g.fillRect(xa, yc + ri, w, ro - ri); g.fillStyle = K.heat(P[i][1], Tlo, Thi); g.fillRect(xa, yc - ri + 3, w, 2 * ri - 6); }
  g.strokeStyle = '#B9C7D6'; g.lineWidth = 3; g.strokeRect(x0, yc - ro, x1 - x0, 2 * ro); g.strokeStyle = '#D8A86A'; g.lineWidth = 3; [yc - ri, yc + ri].forEach(y => { g.beginPath(); g.moveTo(x0 - 40, y); g.lineTo(x1 + 40, y); g.stroke(); });
  /* flow arrows */ const arr = (x, y, dir, c) => { g.fillStyle = c; g.beginPath(); g.moveTo(x + 9 * dir, y); g.lineTo(x - 7 * dir, y - 6); g.lineTo(x - 7 * dir, y + 6); g.fill(); };
  for (let i = 0; i < 8; i++) { const f = ((t * 0.25 + i / 8) % 1); arr(x0 + (x1 - x0) * f, yc, 1, 'rgba(255,255,255,.75)'); const fc = Hs.counter ? 1 - f : f; arr(x0 + (x1 - x0) * fc, yc - (ro + ri) / 2, Hs.counter ? -1 : 1, 'rgba(10,30,60,.7)'); arr(x0 + (x1 - x0) * fc, yc + (ro + ri) / 2, Hs.counter ? -1 : 1, 'rgba(10,30,60,.7)'); }
  const lab = (x, y, txt) => K.text(txt, x, y, { size: 14, align: 'center', c: '#DCE8F3' });
  lab(x0 - 10, yc - ro - 18, `Hot in ${num(Hs.Thi + B.tc[0], 1)} °C`); lab(x1 + 10, yc - ro - 18, `Hot out ${num(Hs.Tho + B.tc[1], 1)} °C`);
  if (Hs.counter) { lab(x1 + 10, yc + ro + 30, `Cold in ${num(Hs.Tci + B.tc[2], 1)} °C`); lab(x0 - 10, yc + ro + 30, `Cold out ${num(Hs.Tco + B.tc[3], 1)} °C`); } else { lab(x0 - 10, yc + ro + 30, `Cold in ${num(Hs.Tci + B.tc[2], 1)} °C`); lab(x1 + 10, yc + ro + 30, `Cold out ${num(Hs.Tco + B.tc[3], 1)} °C`); }
  /* measuring jars */ const jar = (jx, jy, tsec, txt) => { const f = (t % tsec) / tsec, jh = 110, jw = 54; g.strokeStyle = '#B9C7D6'; g.lineWidth = 2; g.strokeRect(jx, jy, jw, jh); g.fillStyle = 'rgba(90,160,230,.65)'; g.fillRect(jx + 2, jy + jh - (jh - 4) * f, jw - 4, (jh - 4) * f - 2); for (let k = 1; k < 5; k++) { g.beginPath(); g.moveTo(jx + jw - 12, jy + jh - k * jh / 5); g.lineTo(jx + jw, jy + jh - k * jh / 5); g.stroke(); } K.text(txt, jx + jw / 2, jy + jh + 22, { size: 13, align: 'center' }); };
  if (!MOB) { const th = 1e-3 * water(Hs.Thi).rho / Hs.mh, tc = 1e-3 * water(Hs.Tci).rho / Hs.mc; jar(W * 0.78, H * 0.18, th, `Hot: ${num(th, 1)} s per litre`); jar(W * 0.88, H * 0.18, tc, `Cold: ${num(tc, 1)} s per litre`); }
  K.text(`${Hs.counter ? 'Counter' : 'Parallel'} flow · copper tube ${HX.di * 1000}/${num(HX.do * 1000, 1)} mm in a ${HX.Do * 1000} mm pipe, ${num(HX.L, 1)} m (drawn as one straight length)`, 14, H - 14, { size: 13, c: '#7F9BB6' });
}

V.lab({
  key: 'heat', title: 'Heat Transfer Lab', heading: 'University lab experiments',
  intro: 'Two experiments of the B.Tech heat transfer laboratory: a brass pin fin in a duct with a blower, and a double-pipe heat exchanger. Thermocouple, manometer and flow readings for your own roll number, with the calculations checked.',
  bench, benchText: B => `<span>Pin fin <b>brass, Ø12.7 × 150 mm</b></span><span>Fin k <b>110 W/m K (handbook)</b></span><span>Room air <b>${num(B.Ta, 1)} °C</b></span><span>Exchanger <b>3.0 m, copper inner tube</b></span>`,
  exps: {
    fin: { guide: { setup: 'Start with forced convection, the blower at 60% and 100 V on the heater. Later, try natural convection and other blower settings.', graphs: 'The second graph fills up as you test more blower settings.' }, sfx: s => s.mode === 'forced' ? { loop: 'fan', shape: () => [0.4 + 0.6 * s.fan / 100, s.fan / 100], end: 'beep', preview: q => q.mode === 'forced' ? ['fan', 0.4 + 0.6 * q.fan / 100, q.fan / 100] : null } : { start: 'click', end: 'beep' },
      no: 1, short: 'Pin fin', title: 'Heat transfer from a pin fin in natural and forced convection',
      aim: 'To find the temperature distribution along a pin fin, the heat transfer coefficient from the standard correlations, the fin efficiency and the heat it transfers, in natural and in forced convection, and to compare the measured temperatures with fin theory.',
      apparatus: ['Brass pin fin, 12.7 mm diameter and 150 mm long, in a 150 × 100 mm duct', 'Band heater at the fin base with a dimmerstat, voltmeter and ammeter', 'Five thermocouples along the fin (T1 at the base, T5 at the tip) and one in the duct air (T6), digital indicator 0.1 °C', 'Blower with an orifice of 60 mm diameter (C_d = 0.64) and a water manometer'],
      theory: ['A fin with heat loss from its tip has the temperature distribution', { f: 'θ/θ_b = [cosh m(L − x) + (h/mk) sinh m(L − x)] / [cosh mL + (h/mk) sinh mL],   m = √(hP/kA) = √(4h/kd)' }, 'Forced convection across the cylinder (Hilpert), with properties at the film temperature:', { f: 'Nu = C Re^n Pr^{1/3},   C = 0.683, n = 0.466 for 40 < Re < 4000;   0.193, 0.618 for 4000 < Re < 40000' }, 'Natural convection from a horizontal cylinder (Churchill and Chu):', { f: 'Nu = {0.60 + 0.387 Ra^{1/6} / [1 + (0.559/Pr)^{9/16}]^{8/27}}²' }, 'The duct velocity comes from the orifice manometer:', { f: 'V = C_d a₀ √(2 g Δh ρ_w/ρ_a) / A_duct' }, 'Fin efficiency with the corrected length L_c = L + d/4, and the heat from the fin:', { f: 'η = tanh(mL_c)/(mL_c),   Q = √(hPkA) θ_b tanh(mL_c)' }],
      procedure: ['Switch on the heater and set the voltage. For forced convection, start the blower and set its damper.', 'Wait for steady state: the readings change by less than 0.2 °C in five minutes.', 'Note T1 to T6, the voltmeter, the ammeter and the manometer.', 'Work out the film temperature and look up the air properties there.', 'Work out h from the correlation, then m, η and Q.', 'Compare the measured temperatures with the fin theory.', 'Repeat at other blower settings.'],
      viva: [['Why is the measured temperature curve not exactly the theory curve?', 'The correlation gives an average h for an ideal cylinder in an infinite stream; the duct, the heater block and the turbulence of the blower change the real h by 10 to 25%.'], ['What does fin efficiency mean?', 'The heat the fin actually transfers divided by the heat it would transfer if all of it were at the base temperature.'], ['Why use a corrected length?', 'Adding d/4 to the length lets the formula for a fin with an insulated tip account for the heat lost from the real tip.'], ['Why does forced convection lower the base temperature?', 'The same heater power is carried away by a much larger h, so a smaller temperature difference is enough.'], ['When is a fin worth adding?', 'When hA/kP is well below 1, so that the fin conducts heat outward faster than its surface can pass it to the air.']],
      controls: [{ id: 'mode', type: 'seg', label: 'Convection', opts: [['natural', 'Natural'], ['forced', 'Forced']], def: 'forced' }, { id: 'fan', type: 'range', label: 'Blower damper opening', min: 20, max: 100, step: 10, def: 60, fmt: v => v + '%', small: 'Only used in forced convection.' }, { id: 'volt', type: 'range', label: 'Heater voltage', min: 60, max: 130, step: 10, def: 100, fmt: v => v + ' V' }],
      runKeys: s => s.mode === 'forced' ? ['mode', 'fan', 'volt'] : ['mode', 'volt'], button: 'Take steady readings', taken: 'Steady-state readings recorded.', recordMs: 1200,
      live: (B, s) => { const F = finState(B, s); return { label: 'Base', value: num(F.Tb, 1) + ' °C', sub: s.mode === 'forced' ? `air ${num(F.Vel, 2)} m/s` : 'blower off', state: 'Steady state' }; },
      run: run1, solve: solve1, label: s => s.mode === 'forced' ? `forced, ${s.fan}%, ${s.volt} V` : `natural, ${s.volt} V`,
      table(R, Q, { c, f }) { return { head: ['Station', 'x (mm)', 'Measured T (°C)', 'θ = T − T₆ (°C)', 'Theory T (°C)'], rows: R.T.map((T, i) => ['T' + (i + 1), f(FIN.xs[i] * 1000, 1), f(T, 1), c(T - R.Ta, 1), c(Q.Tth[i], 1)]).concat([['T6 (air)', '', f(R.Ta, 1), '', '']]), hl: 0,
        caption: `Heater ${num(R.Vm, 0)} V, ${num(R.I, 2)} A.${R.mode === 'forced' ? ` Manometer Δh = ${num(R.dh, 0)} mm of water.` : ' Blower off.'} Air at the film temperature ${num(Q.Tf, 1)} °C: ν = ${sig(Q.a.nu, 4)} m²/s, k = ${num(Q.a.k, 5)} W/m K, Pr = ${num(Q.a.Pr, 3)}.` }; },
      results: (R, Q, { H }) => [[R.mode === 'forced' ? 'Air velocity, Reynolds' : 'Rayleigh number', H(R.mode === 'forced' ? `${num(Q.Vel, 2)} m/s, ${num(Q.Re, 0)}` : sig(Q.Ra, 4)), R.mode === 'forced' ? 'from the orifice' : 'at the film temperature'], ['h (correlation)', H(num(Q.h, 1) + ' W/m² K'), `h from your temperatures ${H(num(Q.hf, 1))}`], ['Fin efficiency', H(num(Q.eta * 100, 1) + '%'), `mL = ${H(num(Q.mL, 3))}`], ['Heat from the fin', H(num(Q.Q, 2) + ' W'), `heater input ${num(Q.Pin, 1)} W`]],
      asks(R, Q) { const out = []; if (R.mode === 'forced') out.push({ k: 'V', q: 'Air velocity in the duct', u: 'm/s, from the manometer', a: Q.Vel, rel: 0.02, hint: 'V = 0.64 × (π/4)(0.06)² × √(2 × 9.81 × Δh × 1000/ρ_air) / (0.15 × 0.10), with Δh in metres and ρ_air at T6.' }, { k: 'Re', q: 'Reynolds number of the fin', u: 'V d / ν at the film temperature', a: Q.Re, rel: 0.03, hint: 'Re = V × 0.0127 / ν, with ν from the caption.' });
        else out.push({ k: 'Ra', q: 'Rayleigh number', u: 'g β ΔT d³/(ν α), β = 1/T_f (K), ΔT = T_mean − T₆', a: Q.Ra, rel: 0.05, hint: 'Ra = Gr × Pr; T_mean is the average of T1 to T5, and α = ν/Pr.' });
        out.push({ k: 'h', q: 'Heat transfer coefficient h', u: 'W/m² K, from the correlation', a: Q.h, rel: 0.05, hint: R.mode === 'forced' ? `Nu = ${Q.C} Re^${Q.n} Pr^(1/3), h = Nu k / d.` : 'Churchill–Chu: Nu = {0.60 + 0.387 Ra^(1/6)/[1 + (0.559/Pr)^(9/16)]^(8/27)}², h = Nu k/d.' },
          { k: 'eta', q: 'Fin efficiency', u: '%, with L_c = L + d/4 and k = 110 W/m K', a: Q.eta * 100, rel: 0.03, abs: 0.6, hint: 'm = √(4h/(k d)), η = tanh(m L_c)/(m L_c).' },
          { k: 'Q', q: 'Heat transferred by the fin', u: 'W', a: Q.Q, rel: 0.06, hint: 'Q = √(h P k A) θ_b tanh(m L_c), P = πd, A = πd²/4, θ_b = T1 − T6.' }); return out; },
      graphs(R, Q, { all }) { const empty = [{ h: 'Temperature along the fin', xl: 'x (mm)', yl: 'T (°C)', s: [], xr: [0, 150], yr: [20, 100] }, { h: 'h against air velocity', xl: 'V (m/s)', yl: 'h (W/m² K)', s: [], xr: [0, 8], yr: [0, 100] }]; if (!R) return empty;
        const th = [], fit = [], st = finG(Q.h, FIN.kN, FIN.d, FIN.L), sf = finG(Q.hf, FIN.kN, FIN.d, FIN.L); for (let x = 0; x <= 0.15001; x += 0.003) { th.push([x * 1000, R.Ta + Q.thb * finTheta(st.m, st.hmk, FIN.L, x)]); fit.push([x * 1000, R.Ta + Q.thb * finTheta(sf.m, sf.hmk, FIN.L, x)]); }
        const fr = all.filter(o => o.s.mode === 'forced'), cor = []; if (fr.length) { const Tf = Q.Tf + 273.15; for (let v = 0.5; v <= 8.01; v += 0.25) cor.push([v, hForced(v, Tf, FIN.d).h]); }
        return [{ h: 'Temperature along the fin', xl: 'Distance from the base x (mm)', yl: 'Temperature T (°C)', legR: true, s: [{ k: 'line', c: COL().th, w: 1.4, dash: [5, 4], p: th, lab: `Fin theory, correlation h = ${num(Q.h, 1)}` }, { k: 'line', c: COL().mdl, w: 1.3, dash: [2, 3], p: fit, lab: `Best fit to your readings, h = ${num(Q.hf, 1)}` }, { k: 'pt', c: COL().you, p: R.T.map((T, i) => [FIN.xs[i] * 1000, T]), lab: 'Your thermocouples' }, { k: 'line', c: '#9FB6CC', w: 1, dash: [1, 3], p: [[0, R.Ta], [150, R.Ta]], lab: 'Air, T6' }], cap: 'The correlation gives an average h for an ideal cylinder; the h that best fits your thermocouples is the one this fin really has in this duct.' },
          { h: 'h against air velocity', xl: 'Duct air velocity V (m/s)', yl: 'h (W/m² K)', x0: 1, y0: 1, legB: true, legR: true, s: [{ k: 'line', c: COL().th, w: 1.4, dash: [5, 4], p: cor, lab: 'Hilpert correlation' }, { k: 'pt', c: COL().you, p: fr.map(o => [o.Q.Vel, o.Q.hf]), lab: 'h fitted to your temperatures' }, { k: 'sq', c: COL().amb, p: all.filter(o => o.s.mode === 'natural').map(o => [0, o.Q.hf]), lab: 'Natural convection' }], cap: 'Take readings at several blower settings: h rises roughly as V^0.47, the Hilpert exponent in this Reynolds-number range.' }]; },
      record: (R, Q) => ({ calc: [`Film temperature T_f = (T_mean + T6)/2 = (${num(Q.Tm, 2)} + ${num(R.Ta, 1)})/2 = ${num(Q.Tf, 2)} °C; ν = ${sig(Q.a.nu, 4)} m²/s, k = ${num(Q.a.k, 5)} W/m K, Pr = ${num(Q.a.Pr, 3)}.`,
          R.mode === 'forced' ? `V = ${num(Q.Vel, 3)} m/s from Δh = ${num(R.dh, 0)} mm; Re = ${num(Q.Re, 0)}; Nu = ${Q.C} Re^${Q.n} Pr^(1/3) = ${num(Q.Nu, 2)}.` : `Ra = ${sig(Q.Ra, 4)}; Churchill–Chu Nu = ${num(Q.Nu, 3)}.`,
          `h = Nu k/d = ${num(Q.h, 2)} W/m² K; m = √(4h/kd) = ${num(Q.m, 3)} /m; L_c = 153.2 mm; η = tanh(mL_c)/(mL_c) = ${num(Q.eta, 4)}.`, `Q = √(hPkA) θ_b tanh(mL_c) = ${num(Q.Q, 3)} W with θ_b = ${num(Q.thb, 1)} °C.`],
        result: [`h = ${num(Q.h, 1)} W/m² K from the correlation (${num(Q.hf, 1)} W/m² K fitted to the temperatures); fin efficiency ${num(Q.eta * 100, 1)}%; heat from the fin ${num(Q.Q, 2)} W.`],
        conclusion: ['The temperature falls along the fin as fin theory predicts; forced convection makes it fall faster and lowers the efficiency.', 'Correlations predict h only to within about 20%; the temperatures measured on the fin give its real value.'], errors: ['Thermocouple calibration and contact.', 'Heat lost from the heater block, so the fin does not get all the input power.', 'Flow in the duct is not the uniform stream the correlation assumes.'] }) },

    hx: { guide: { setup: 'Run parallel flow first, then counter flow with the same flow rates, to compare them fairly.' }, sfx: s => ({ loop: 'water', shape: () => [0.55 + 0.1 * (s.qh + s.qc), (s.qh + s.qc) / 8], end: 'beep', preview: q => ['water', 0.55 + 0.1 * (q.qh + q.qc), (q.qh + q.qc) / 8] }),
      no: 2, short: 'Double-pipe heat exchanger', title: 'Double-pipe heat exchanger in parallel and counter flow',
      aim: 'To find the overall heat transfer coefficient, the logarithmic mean temperature difference and the effectiveness of a double-pipe heat exchanger in parallel flow and in counter flow, and to compare them with the effectiveness-NTU relations.',
      apparatus: ['Double-pipe exchanger: copper tube 12.7 mm ID, 15.9 mm OD, inside a 22 mm ID GI pipe; two hairpin passes, 3.0 m in all, lagged', 'Hot water from a thermostatic geyser through the inner tube; cold tap water through the annulus', 'Valves to switch the cold water between parallel and counter flow', 'Four thermocouples at the inlets and outlets, 0.1 °C', 'Measuring jar (1 litre) and stopwatch for the flow rates'],
      theory: ['The heat given up by the hot water and taken up by the cold water:', { f: 'Q_h = ṁ_h c_p (T_hi − T_ho),   Q_c = ṁ_c c_p (T_co − T_ci)' }, 'With the end temperature differences ΔT₁ and ΔT₂ (parallel: T_hi − T_ci and T_ho − T_co; counter: T_hi − T_co and T_ho − T_ci):', { f: 'LMTD = (ΔT₁ − ΔT₂) / ln(ΔT₁/ΔT₂),   U = Q / (A_o LMTD),   A_o = π d_o L' }, 'Effectiveness and the number of transfer units:', { f: 'ε = Q / [C_min (T_hi − T_ci)],   NTU = U A_o / C_min,   C_r = C_min/C_max' }, { f: 'parallel: ε = [1 − e^{−NTU(1 + C_r)}]/(1 + C_r);   counter: ε = [1 − e^{−NTU(1 − C_r)}]/[1 − C_r e^{−NTU(1 − C_r)}]' }],
      procedure: ['Start the cold water and set it to parallel flow. Switch on the geyser.', 'Set the hot and cold flow rates. Wait until the four temperatures are steady.', 'Note the four temperatures and time the collection of 1 litre of each stream.', 'Switch the cold water to counter flow, keep the flow rates, and repeat.', 'Work out Q, LMTD, U and ε for both arrangements.'],
      viva: [['Why is counter flow more effective?', 'The temperature difference stays more uniform along the exchanger, and the cold water can leave hotter than the hot water leaves.'], ['Why do Q_h and Q_c differ?', 'Heat lost to the room, and the small errors of four thermocouples on differences of a few degrees.'], ['Which resistance controls U here?', 'The annulus: the cold water flows slowly in it, often in laminar flow, so its h is far lower than that inside the tube.'], ['What is the effectiveness limit of a parallel-flow exchanger?', '1/(1 + C_r): with equal heat capacity rates it can never exceed 50%.']],
      controls: [{ id: 'flow', type: 'seg', label: 'Arrangement', opts: [['parallel', 'Parallel flow'], ['counter', 'Counter flow']], def: 'parallel' }, { id: 'qh', type: 'range', label: 'Hot water flow', min: 1, max: 4, step: 0.5, def: 2, fmt: v => num(v, 1) + ' L/min' }, { id: 'qc', type: 'range', label: 'Cold water flow', min: 1, max: 4, step: 0.5, def: 2.5, fmt: v => num(v, 1) + ' L/min' }, { id: 'heat', type: 'seg', label: 'Geyser thermostat', opts: [['lo', 'Low'], ['hi', 'High']], def: 'hi' }],
      button: 'Take steady readings', taken: 'Temperatures and flow timings recorded.', recordMs: 1200,
      live: (B, s) => { const H = hxState(B, s); return { label: 'Duty', value: num(H.Q, 0) + ' W', sub: `ε ${num(H.e * 100, 1)}%`, state: s.flow === 'counter' ? 'Counter flow' : 'Parallel flow' }; },
      run: run2, solve: solve2, label: s => `${s.flow}, hot ${num(s.qh, 1)}, cold ${num(s.qc, 1)} L/min, ${s.heat === 'hi' ? 'high' : 'low'}`,
      table(R, Q, { c, f }) { const [a, b, cc, d] = R.T; return { head: ['Quantity', 'Hot water', 'Cold water'], rows: [['Inlet temperature (°C)', f(a, 1), f(cc, 1)], ['Outlet temperature (°C)', f(b, 1), f(d, 1)], ['Time for 1 litre (s)', f(R.th, 1), f(R.tc, 1)], ['Mass flow (kg/s)', c(Q.mh, 5), c(Q.mc, 5)], ['Heat (W)', c(Q.Qh, 1), c(Q.Qc, 1)], ['Heat capacity rate (W/K)', c(Q.Ch, 2), c(Q.Cc, 2)]], hl: 4,
        caption: `${R.flow === 'counter' ? 'Counter' : 'Parallel'} flow. c_p = 4181 J/kg K; density from the mean temperature of each stream.` }; },
      results: (R, Q, { H }) => [['Heat duty', H(num(Q.Q, 0) + ' W'), `balance ${H(num(Q.bal * 100, 1))}%`], ['LMTD', H(num(Q.lm, 2) + ' °C'), `ΔT₁ = ${H(num(Q.d1, 1))}, ΔT₂ = ${H(num(Q.d2, 1))}`], ['Overall U', H(num(Q.U, 0) + ' W/m² K'), 'on the outer area of the tube'], ['Effectiveness', H(num(Q.e * 100, 1) + '%'), `ε-NTU gives ${H(num(Q.eth * 100, 1))}% at NTU ${H(num(Q.N, 3))}`]],
      asks: (R, Q) => [{ k: 'mh', q: 'Hot water mass flow', u: 'kg/s', a: Q.mh, rel: 0.01, hint: 'ṁ = ρ × 0.001 m³ / time; ρ ≈ 983 kg/m³ near 60 °C (use your stream’s mean temperature).' },
        { k: 'Qh', q: 'Heat given up by the hot water', u: 'W', a: Q.Qh, rel: 0.02, hint: 'Q_h = ṁ_h × 4181 × (T_hi − T_ho).' },
        { k: 'lm', q: 'LMTD', u: '°C', a: Q.lm, rel: 0.01, hint: R.flow === 'counter' ? 'Counter: ΔT₁ = T_hi − T_co, ΔT₂ = T_ho − T_ci.' : 'Parallel: ΔT₁ = T_hi − T_ci, ΔT₂ = T_ho − T_co.' },
        { k: 'U', q: 'Overall heat transfer coefficient', u: 'W/m² K, with Q = (Q_h + Q_c)/2 and A_o = π × 0.0159 × 3.0', a: Q.U, rel: 0.03, hint: 'U = Q / (A_o × LMTD), A_o = 0.1499 m².' },
        { k: 'e', q: 'Effectiveness', u: '%', a: Q.e * 100, rel: 0.03, hint: 'ε = Q / [C_min (T_hi − T_ci)], C_min the smaller of ṁc_p for the two streams.' }],
      graphs(R, Q, { all, B, s }) { if (!R) return [{ h: 'Temperatures along the exchanger', xl: 'x (m)', yl: 'T (°C)', s: [], xr: [0, 1.6], yr: [20, 70] }, { h: 'Effectiveness against NTU', xl: 'NTU', yl: 'ε', s: [], xr: [0, 1], yr: [0, 1] }];
        const Hh = Object.assign({}, R.H, { Thi: R.T[0], Tci: R.T[2], Ch: Q.Ch, Cc: Q.Cc, U: Q.U, Tco: R.T[3] });
        let P; if (R.flow === 'counter') { let lo = R.T[2], hi = R.T[0]; for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; Hh.Tco = m; const pr = profile(Hh); if (pr[pr.length - 1][2] > R.T[2]) hi = m; else lo = m; } } P = profile(Hh);
        const cr = Q.Cr, cP = [], cC = []; for (let n = 0; n <= 1.5; n += 0.02) { cP.push([n, epsNTU(n, cr, false)]); cC.push([n, epsNTU(n, cr, true)]); }
        return [{ h: `Temperatures along the exchanger · ${R.flow} flow`, xl: 'Distance along the hot stream x (m)', yl: 'Temperature (°C)', legR: true, s: [{ k: 'line', c: COL().pub, w: 1.6, p: P.map(p => [p[0], p[1]]), lab: 'Hot water (with your U)' }, { k: 'line', c: COL().you, w: 1.6, p: P.map(p => [p[0], p[2]]), lab: 'Cold water' }, { k: 'pt', c: COL().pub, p: [[0, R.T[0]], [HX.L, R.T[1]]], lab: 'Your hot readings' }, { k: 'sq', c: COL().you, p: R.flow === 'counter' ? [[0, R.T[3]], [HX.L, R.T[2]]] : [[0, R.T[2]], [HX.L, R.T[3]]], lab: 'Your cold readings' }], cap: 'The curves come from your own U and flow rates. In counter flow the two lines stay nearly parallel; in parallel flow they close in on each other.' },
          { h: 'Effectiveness against NTU', xl: 'NTU = U A_o / C_min', yl: 'Effectiveness ε', xr: [0, 1.5], yr: [0, 1], legB: false, s: [{ k: 'line', c: COL().mdl, w: 1.5, p: cC, lab: `Counter flow, C_r = ${num(cr, 2)}` }, { k: 'line', c: COL().amb, w: 1.5, dash: [5, 4], p: cP, lab: 'Parallel flow' }, { k: 'pt', c: COL().mdl, p: all.filter(o => o.s.flow === 'counter').map(o => [o.Q.N, o.Q.e]), lab: 'Your counter-flow runs' }, { k: 'sq', c: COL().amb, p: all.filter(o => o.s.flow === 'parallel').map(o => [o.Q.N, o.Q.e]), lab: 'Your parallel-flow runs' }], cap: 'Curves for the heat capacity ratio of the selected run. Runs at other flow rates have their own C_r, so their points sit near, not exactly on, these curves.' }]; },
      record: (R, Q) => ({ calc: [`ṁ_h = ${num(Q.mh, 5)} kg/s, ṁ_c = ${num(Q.mc, 5)} kg/s.`, `Q_h = ${num(Q.Qh, 1)} W, Q_c = ${num(Q.Qc, 1)} W, mean Q = ${num(Q.Q, 1)} W.`, `ΔT₁ = ${num(Q.d1, 2)} °C, ΔT₂ = ${num(Q.d2, 2)} °C, LMTD = ${num(Q.lm, 3)} °C.`, `U = Q/(A_o LMTD) = ${num(Q.Q, 1)}/(${num(Q.Ao, 4)} × ${num(Q.lm, 3)}) = ${num(Q.U, 1)} W/m² K.`, `ε = Q/[C_min(T_hi − T_ci)] = ${num(Q.e, 4)}; NTU = ${num(Q.N, 4)}, C_r = ${num(Q.Cr, 3)}; ε-NTU relation gives ${num(Q.eth, 4)}.`],
        result: [`${R.flow === 'counter' ? 'Counter' : 'Parallel'} flow: U = ${num(Q.U, 0)} W/m² K, LMTD = ${num(Q.lm, 2)} °C, effectiveness ${num(Q.e * 100, 1)}%.`],
        conclusion: ['Counter flow transfers more heat for the same flows and area than parallel flow.', 'The measured effectiveness follows the ε-NTU relation for the arrangement used.'], errors: ['Thermocouple errors on temperature differences of a few degrees.', 'Timing the litre by hand.', 'Heat lost from the lagged pipe to the room.'] }) }
  },
  checks() {
    const out = [], B = bench('CHECK');
    out.push(['Air at 300 K: ν and Pr', '1.589 × 10⁻⁵, 0.707', `${sig(air(300).nu * 1e5, 4)} × 10⁻⁵, ${num(air(300).Pr, 3)}`, 'Incropera, Table A.4']);
    out.push(['Water at 60 °C: μ and k', '4.66 × 10⁻⁴, 0.654', `${num(water(60).mu * 1e4, 2)} × 10⁻⁴, ${num(water(60).k, 3)}`, 'Incropera, Table A.6']);
    { const st = finG(30, 110, 0.0127, 0.15); out.push(['Fin heat, insulated tip: √(hPkA) θ tanh mL, h = 30, θ = 50', '—', num(Math.sqrt(30 * Math.PI * 0.0127 * 110 * Math.PI * 0.0127 ** 2 / 4) * 50 * Math.tanh(st.m * 0.15), 3) + ' W', 'Incropera eq. 3.81']); }
    { const R = run1(B, { mode: 'forced', fan: 60, volt: 100 }), Q = solve1(R); out.push(['h fitted to the fin temperatures recovers the bench’s real h', num(R.F.h, 1) + ' W/m² K', num(Q.hf, 1) + ' W/m² K', 'least squares on fin theory']); }
    out.push(['Counter flow, C_r = 1, NTU = 1', '0.5000', num(epsNTU(1, 1, true), 4), 'Incropera eq. 11.29']);
    out.push(['Parallel flow, C_r = 0.5, NTU = 1', '0.5179', num(epsNTU(1, 0.5, false), 4), 'Incropera eq. 11.28a']);
    { const R = run2(B, { flow: 'counter', qh: 2, qc: 2.5, heat: 'hi' }), Q = solve2(R); out.push(['Exchanger U from LMTD recovers the bench’s U', num(R.H.U, 0) + ' W/m² K', num(Q.U, 0) + ' W/m² K', 'energy balance with thermocouple errors']); }
    return out; },
  checkNote: 'Property fits are checked against handbook tables, the formulas against their textbook forms, and the experiments against the bench they were run on.'
});
function COL() { return V.COL; }
const lab = V.labs[V.labs.length - 1]; lab.exps.fin.draw = drawFin; lab.exps.hx.draw = drawHX;
})();
