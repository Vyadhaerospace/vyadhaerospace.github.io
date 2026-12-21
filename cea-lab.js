/* Rocket propellant calculator page: controls, background worker, nozzle picture, charts, CEA-style output. Uses cea-core.js (VCEA). */
(function () {
  'use strict';
  const $ = id => document.getElementById(id), V = window.VCEA, G0 = 9.80665, BAR = 1e5;
  const FONT = 'Archivo, system-ui, -apple-system, "Segoe UI", sans-serif';
  const n = (x, d) => (x == null || !isFinite(x)) ? '–' : (+x).toFixed(d);
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const FUELS = ['LH2', 'LCH4', 'RP1', 'ETOH', 'MMH', 'N2H4'], OXS = ['LOX', 'N2O4', 'N2O', 'H2O2'];
  const DEF = { 'LH2/LOX': 6, 'LCH4/LOX': 3.4, 'RP1/LOX': 2.6, 'ETOH/LOX': 1.5, 'MMH/LOX': 1.4, 'N2H4/LOX': 0.9, 'MMH/N2O4': 2, 'N2H4/N2O4': 1.3, 'RP1/N2O4': 3.6, 'ETOH/N2O': 4.5, 'RP1/N2O': 7, 'RP1/H2O2': 7, 'ETOH/H2O2': 4 };
  const S = { fuel: 'LH2', ox: 'LOX', of: 6, pc: 120, eps: 25, pa: 1.01325, mode: 'no', col: 'T' };
  const q = new URLSearchParams(location.search);
  if (FUELS.includes(q.get('f'))) S.fuel = q.get('f'); if (OXS.includes(q.get('ox'))) S.ox = q.get('ox');
  ['of', 'pc', 'eps', 'pa'].forEach(k => { const v = parseFloat(q.get(k)); if (isFinite(v)) S[k] = v; });
  if (['no', 'throat', 'chamber'].includes(q.get('mode'))) S.mode = q.get('mode');
  if (!q.get('of')) S.of = def();
  function def() { const k = S.fuel + '/' + S.ox; return DEF[k] || +(0.8 * V.stoich(S.fuel, S.ox)).toFixed(2); }
  const ofRange = () => { const st = V.stoich(S.fuel, S.ox), step = st < 2.5 ? 0.01 : st < 12 ? 0.05 : 0.1, r = v => Math.round(v / step) * step; return { st, min: Math.max(step, r(st * 0.22), Math.ceil(V.minOF(S.fuel, S.ox) * 1.1 / step) * step), max: r(st * 1.6), step }; };
  const clampOF = () => { const R = ofRange(); S.of = Math.min(R.max, Math.max(R.min, S.of)); };
  clampOF();

  /* ---------- worker (falls back to the page thread) ---------- */
  let W = null, rid = 0, busy = false, queued = null;
  try {
    const src = [...document.scripts].map(s => s.src).filter(u => /cea-(thermo|core)\.js/.test(u));
    const code = `importScripts(${src.map(u => JSON.stringify(u)).join(',')});
let sw = 0; onmessage = e => { if (e.data.sweep) sw = e.data.id; run(e.data); };
function run(m) { const V = self.VCEA, o = m.o;
  try { const r = V.rocket(Object.assign({}, o, { stations: 1, curve: 1 })); postMessage({ id: m.id, k: 'main', r });
    const other = o.frozen === 'no' ? 'chamber' : 'no', r2 = V.rocket(Object.assign({}, o, { frozen: other, curve: 1 })); postMessage({ id: m.id, k: 'alt', mode: other, curve: r2.curve });
  } catch (err) { postMessage({ id: m.id, k: 'err', msg: String(err) }); return; }
  if (!m.sweep) return; const pts = m.sweep, res = []; let i = 0;
  const step = () => { if (sw !== m.id) return; const t0 = Date.now();
    while (i < pts.length && Date.now() - t0 < 30) { const of = pts[i++]; try { const r = V.rocket(Object.assign({}, o, { of })); res.push([of, r.ispV]); postMessage({ id: m.id, k: 'sw', of, ispV: r.ispV, ispA: r.ispA, Tc: r.c.T, soot: r.soot }); } catch (e) { } }
    if (i < pts.length) { setTimeout(step, 0); return; }
    /* refine the best mixture ratio: golden section between the grid neighbours of the best point */
    let j = 0; res.forEach((q, k) => { if (q[1] > res[j][1]) j = k; });
    let a = res[Math.max(0, j - 1)][0], b = res[Math.min(res.length - 1, j + 1)][0]; const f = x => V.rocket(Object.assign({}, o, { of: x })).ispV, g = 0.6180339887;
    let x1 = b - g * (b - a), x2 = a + g * (b - a), f1 = f(x1), f2 = f(x2);
    for (let k = 0; k < 14; k++) { if (f1 > f2) { b = x2; x2 = x1; f2 = f1; x1 = b - g * (b - a); f1 = f(x1); } else { a = x1; x1 = x2; f1 = f2; x2 = a + g * (b - a); f2 = f(x2); } }
    postMessage({ id: m.id, k: 'swdone', best: f1 > f2 ? [x1, f1] : [x2, f2] }); };
  setTimeout(step, 0); }`;
    if (src.length === 2 && window.Worker) { W = new Worker(URL.createObjectURL(new Blob([code], { type: 'text/javascript' }))); W.onmessage = e => got(e.data); W.onerror = () => { W = null; }; }
  } catch (e) { W = null; }
  const opts = () => ({ fuel: S.fuel, ox: S.ox, of: S.of, pc: S.pc * BAR, eps: S.eps, pa: S.pa * BAR, frozen: S.mode });
  let needSweep = true, sweepKey = '';
  function request() {
    const key = [S.fuel, S.ox, S.pc, S.eps, S.pa, S.mode].join('|'); if (key !== sweepKey) { needSweep = true; sweepKey = key; }
    const m = { id: ++rid, o: opts() };
    if (needSweep) { const R = ofRange(), pts = []; for (let i = 0; i <= 28; i++) pts.push(R.min + (R.max - R.min) * i / 28); m.sweep = pts; SW = []; swDone = false; BEST = null; needSweep = false; }
    if (busy) { queued = Object.assign(queued || {}, m); if (m.sweep) queued.sweep = m.sweep; return; }
    send(m);
  }
  function send(m) {
    busy = true; $('st').classList.add('busy'); if (m.sweep) swId = m.id;
    if (W) { W.postMessage(m); return; }
    setTimeout(() => { const o = m.o; try { got({ id: m.id, k: 'main', r: V.rocket(Object.assign({}, o, { stations: 1, curve: 1 })) }); const other = o.frozen === 'no' ? 'chamber' : 'no'; got({ id: m.id, k: 'alt', mode: other, curve: V.rocket(Object.assign({}, o, { frozen: other, curve: 1 })).curve });
      if (m.sweep) { m.sweep.forEach(of => { const r = V.rocket(Object.assign({}, o, { of })); got({ id: m.id, k: 'sw', of, ispV: r.ispV, ispA: r.ispA, Tc: r.c.T, soot: r.soot }); }); got({ id: m.id, k: 'swdone' }); } } catch (e) { got({ id: m.id, k: 'err', msg: String(e) }); } }, 10);
  }
  let R = null, ALT = null, SW = [], swDone = false, mainId = 0, swId = -1, BEST = null;
  function got(d) {
    if (d.k === 'main' || d.k === 'err') { busy = false; $('st').classList.remove('busy'); if (queued) { const m = queued; queued = null; m.id = ++rid; send(m); } }
    if (d.k === 'err') { $('verdict').textContent = 'This mixture could not be solved. Try a mixture ratio nearer the middle of the range.'; return; }
    if (d.id < mainId && d.k === 'main') return;
    if (d.k === 'main') { mainId = d.id; R = d.r; ALT = null; target(); outputs(); table(); chartB(); }
    else if (d.k === 'alt' && d.id === mainId) { ALT = d; chartB(); }
    else if (d.k === 'sw' && d.id === swId) { SW.push(d); SW.sort((a, b) => a.of - b.of); chartAq(); }
    else if (d.k === 'swdone' && d.id === swId) { swDone = true; BEST = d.best ? { of: d.best[0], ispV: d.best[1] } : SW.reduce((a, c) => c.ispV > a.ispV ? c : a); chartAq(); bestNote(); }
  }

  /* ---------- controls ---------- */
  const chips = (el, list, key) => { el.innerHTML = list.map(k => `<button type="button" data-v="${k}" aria-pressed="${S[key] === k}">${V.PROP[k].short}</button>`).join('');
    el.onclick = e => { const b = e.target.closest('button'); if (!b) return; S[key] = b.dataset.v; [...el.children].forEach(c => c.setAttribute('aria-pressed', c === b)); S.of = def(); clampOF(); syncSliders(); request(); }; };
  chips($('fuel'), FUELS, 'fuel'); chips($('ox'), OXS, 'ox');
  const segs = (el, key, fn) => { [...el.querySelectorAll('button')].forEach(b => b.setAttribute('aria-pressed', S[key] === b.dataset.v)); el.onclick = e => { const b = e.target.closest('button'); if (!b) return; S[key] = b.dataset.v; [...el.querySelectorAll('button')].forEach(c => c.setAttribute('aria-pressed', c === b)); fn(); }; };
  segs($('mode'), 'mode', request); segs($('col'), 'col', () => { if (RM) draw(); });
  const EPS0 = Math.log(2), EPS1 = Math.log(300), eps2s = e => Math.round((Math.log(e) - EPS0) / (EPS1 - EPS0) * 1000), s2eps = v => { const e = Math.exp(EPS0 + (EPS1 - EPS0) * v / 1000); return e < 10 ? Math.round(e * 10) / 10 : Math.round(e); };
  function syncSliders() {
    const r = ofRange(), of = $('of'); of.min = r.min; of.max = r.max; of.step = r.step; of.value = S.of; $('pc').value = S.pc; $('eps').value = eps2s(S.eps); $('pa').value = S.pa; labels();
  }
  function labels() {
    const r = ofRange(), phi = r.st / S.of; $('ofv').textContent = n(S.of, r.step < 0.05 ? 2 : r.step < 0.1 ? 2 : 1);
    $('ofs').textContent = `Stoichiometric ${n(r.st, 2)}. Equivalence ratio ${n(phi, 2)}: ${phi > 1.02 ? 'fuel-rich' : phi < 0.98 ? 'oxidiser-rich' : 'stoichiometric'}.`;
    $('pcv').textContent = `${n(S.pc, 0)} bar`; $('epsv').textContent = n(S.eps, S.eps < 10 ? 1 : 0); $('pav').textContent = S.pa < 0.0005 ? 'vacuum' : `${n(S.pa, 3)} bar`;
  }
  const onIn = (id, f) => $(id).addEventListener('input', () => { f(+$(id).value); labels(); request(); });
  onIn('of', v => S.of = v); onIn('pc', v => S.pc = v); onIn('eps', v => S.eps = s2eps(v)); onIn('pa', v => S.pa = v);
  document.querySelectorAll('[data-pa]').forEach(b => b.onclick = () => { S.pa = +b.dataset.pa; syncSliders(); request(); });
  $('best').onclick = () => { if (!swDone || !BEST) { flash('Still sweeping the mixture ratio, one moment…'); return; } const b = BEST, st = ofRange().step; S.of = +(Math.round(b.of / st) * st).toFixed(2); syncSliders(); request(); flash(`Best vacuum Isp at O/F ${n(S.of, 2)}: ${n(b.ispV / G0, 1)} s`); };
  $('copy').onclick = () => { const u = new URL(location.href.split('?')[0]); u.search = new URLSearchParams({ f: S.fuel, ox: S.ox, of: S.of, pc: S.pc, eps: S.eps, pa: S.pa, mode: S.mode }).toString(); navigator.clipboard && navigator.clipboard.writeText(u.toString()).then(() => flash('Link copied'), () => flash(u.toString())); };
  let ft = 0; function flash(t) { const f = $('flash'); f.textContent = t; f.classList.add('on'); clearTimeout(ft); ft = setTimeout(() => f.classList.remove('on'), 2600); }

  /* ---------- outputs ---------- */
  const PN = k => V.PROP[k].short;
  function outputs() {
    const r = R, cs = r.cstar, iv = r.ispV / G0, ia = r.ispA / G0, mode = { no: 'shifting equilibrium', throat: 'composition frozen at the throat', chamber: 'composition frozen in the chamber' }[S.mode];
    const pa2 = (S.pa < 0.0005 ? 1.01325 : S.pa) * BAR, ia2 = r.ispV - pa2 / (r.e.rho * r.e.u);
    const cell = (t, v, s, cls) => `<div${cls ? ` class="${cls}"` : ''}><span>${t}</span><b>${v}</b><small>${s}</small></div>`;
    $('out').innerHTML = cell('Chamber temperature', `${n(r.c.T, 0)} K`, `molar mass ${n(r.c.M * 1000, 2)} kg/kmol`) + cell('Characteristic velocity c*', `${n(cs, 0)} m/s`, 'p<sub>c</sub>A<sub>t</sub>/ṁ') +
      cell('Specific impulse, vacuum', `${n(iv, 1)} s`, `${n(r.ispV, 0)} m/s`, 'good') + cell(S.pa < 0.0005 ? 'Specific impulse at sea level' : `Specific impulse at ${n(S.pa, 3)} bar`, `${n(ia2 / G0, 1)} s`, r.e.p < 0.4 * pa2 ? 'exit far below ambient: would separate' : `exit pressure ${fmtP(r.e.p)}`, r.e.p < 0.4 * pa2 ? 'bad' : '') +
      cell('Thrust coefficient C<sub>F</sub>', n(r.CF, 4), `vacuum; ${n(r.CFa, 4)} at ambient`) + cell('Exit Mach number', n(r.e.mach, 3), `exit velocity ${n(r.e.u, 0)} m/s`) + cell('Exit temperature', `${n(r.e.T, 0)} K`, `throat ${n(r.t.T, 0)} K`) + cell('Isentropic exponent γ<sub>s</sub>', n(r.c.gs, 4), `chamber; ${n(r.e.gs, 4)} at exit`);
    let v = `${PN(S.ox)} / ${PN(S.fuel)} at O/F ${n(S.of, 2)} (${r.phi > 1.02 ? 'fuel-rich' : r.phi < 0.98 ? 'oxidiser-rich' : 'stoichiometric'}) burns at ${n(r.c.T, 0)} K and ${n(S.pc, 0)} bar. Expanded to an area ratio of ${n(S.eps, S.eps < 10 ? 1 : 0)} with ${mode}, it gives ${n(iv, 1)} s in vacuum.`;
    if (r.cold) v += ` <span class="warn">The gas cools to about 200 K, the edge of the thermodynamic data, at an area ratio of ${n(r.eps, 0)}; the results are for that exit. Water would condense well before this.</span>`;
    if (r.soot > 1) v += ' <span class="warn">Solid carbon (soot) would form at this mixture. This calculator includes gases only, so treat these numbers as rough.</span>';
    $('verdict').innerHTML = v;
  }
  const fmtP = p => p >= BAR ? `${n(p / BAR, 2)} bar` : p >= 1000 ? `${n(p / 1000, 1)} kPa` : `${n(p, 0)} Pa`;
  function bestNote() { if (!BEST) return; const b = BEST; $('bestv').textContent = `Best vacuum Isp here: ${n(b.ispV / G0, 1)} s at O/F ${n(b.of, 2)}`; }
  const SPEC = { H2O: 'H₂O', H2: 'H₂', O2: 'O₂', CO2: 'CO₂', N2: 'N₂', HO2: 'HO₂', H2O2: 'H₂O₂', CH4: 'CH₄', NO2: 'NO₂', N2O: 'N₂O', NH3: 'NH₃', CH3: 'CH₃', NH2: 'NH₂' };
  const sp = k => SPEC[k] || k;
  function rows() {
    const r = R, P = [r.c, r.t, r.e];
    return [['Pressure', 'bar', P.map(x => n(x.p / BAR, 4))], ['Temperature', 'K', P.map(x => n(x.T, 2))], ['Density', 'kg/m³', P.map(x => x.rho >= 0.1 ? n(x.rho, 4) : x.rho.toExponential(4))],
      ['Enthalpy', 'kJ/kg', P.map(x => n(x.h / 1000, 2))], ['Entropy', 'kJ/(kg·K)', P.map(x => n(x.s / 1000, 4))], ['Molar mass', 'kg/kmol', P.map(x => n(x.M * 1000, 3))],
      ['c<sub>p</sub> (frozen)', 'kJ/(kg·K)', P.map(x => n(x.cp / 1000, 4))], ['γ (frozen)', '', P.map(x => n(x.gf, 4))], ['γ<sub>s</sub> (isentropic)', '', P.map(x => n(x.gs, 4))],
      ['Speed of sound', 'm/s', P.map(x => n(x.a, 1))], ['Mach number', '', P.map(x => n(x.mach, 3))]];
  }
  function table() {
    const r = R, H = '<thead><tr><th></th><th></th><th>Chamber</th><th>Throat</th><th>Exit</th></tr></thead>';
    $('tP').innerHTML = H + '<tbody>' + rows().map(([a, u, v]) => `<tr><th>${a}</th><td class="u">${u}</td>${v.map(x => `<td>${x}</td>`).join('')}</tr>`).join('') + '</tbody>';
    $('tF').innerHTML = `<tbody><tr><th>Area ratio A<sub>e</sub>/A<sub>t</sub></th><td>${n(r.eps, 3)}</td></tr><tr><th>Characteristic velocity c*</th><td>${n(r.cstar, 1)} m/s</td></tr><tr><th>Thrust coefficient C<sub>F</sub>, vacuum</th><td>${n(r.CF, 4)}</td></tr>
      <tr><th>Specific impulse, vacuum</th><td>${n(r.ispV, 1)} m/s · ${n(r.ispV / G0, 2)} s</td></tr><tr><th>Specific impulse at ${S.pa < 0.0005 ? 'vacuum' : n(S.pa, 4) + ' bar'}</th><td>${n(r.ispA, 1)} m/s · ${n(r.ispA / G0, 2)} s</td></tr>
      <tr><th>Throat pressure ratio p<sub>t</sub>/p<sub>c</sub></th><td>${n(r.t.p / (S.pc * BAR), 4)}</td></tr><tr><th>Exit pressure ratio p<sub>e</sub>/p<sub>c</sub></th><td>${(r.e.p / (S.pc * BAR)).toExponential(4)}</td></tr></tbody>`;
    const ks = Object.keys(Object.assign({}, r.c.X, r.t.X, r.e.X)).filter(k => Math.max(r.c.X[k] || 0, r.t.X[k] || 0, r.e.X[k] || 0) > 5e-6).sort((a, b) => (r.c.X[b] || 0) - (r.c.X[a] || 0));
    const fx = x => x == null || x < 5e-6 ? '–' : x >= 1e-3 ? n(x, 5) : x.toExponential(2);
    $('tX').innerHTML = '<thead><tr><th>Mole fraction</th><th>Chamber</th><th>Throat</th><th>Exit</th></tr></thead><tbody>' + ks.map(k => `<tr><th>${sp(k)}</th><td>${fx(r.c.X[k])}</td><td>${fx(r.t.X[k])}</td><td>${fx(r.e.X[k])}</td></tr>`).join('') + '</tbody>';
  }
  $('ctext').onclick = () => {
    if (!R) return; const r = R, pad = (s, w) => (s + '').padStart(w), L = [];
    L.push('VYADH ROCKET PROPELLANT CALCULATOR  (equilibrium method of NASA RP-1311)', `${V.PROP[S.ox].name} / ${V.PROP[S.fuel].name}   O/F = ${n(S.of, 4)}   Pc = ${n(S.pc, 2)} bar   Ae/At = ${n(S.eps, 3)}`,
      `Expansion: ${{ no: 'shifting equilibrium', throat: 'frozen at throat', chamber: 'frozen at chamber' }[S.mode]}`, '', '                      CHAMBER       THROAT         EXIT');
    rows().forEach(([a, u, v]) => L.push((a.replace(/<[^>]+>/g, '') + (u ? ', ' + u : '')).padEnd(22) + v.map(x => pad(x, 13)).join('')));
    L.push('', `Ae/At ${n(r.eps, 3)}   CSTAR ${n(r.cstar, 1)} m/s   CF ${n(r.CF, 4)}   Ivac ${n(r.ispV, 1)} m/s (${n(r.ispV / G0, 2)} s)   Isp(${n(S.pa, 4)} bar) ${n(r.ispA, 1)} m/s`, '', 'MOLE FRACTIONS        CHAMBER       THROAT         EXIT');
    Object.keys(r.c.X).sort((a, b) => r.c.X[b] - r.c.X[a]).forEach(k => L.push(k.padEnd(22) + [r.c.X[k], r.t.X[k], r.e.X[k]].map(x => pad(x == null ? '-' : x.toExponential(4), 13)).join('')));
    L.push('', 'vyadhaerospace.online/rocket-propellant-calculator.html');
    const t = L.join('\n'); navigator.clipboard && navigator.clipboard.writeText(t).then(() => flash('Report copied as text'), () => flash('Copy failed'));
  };

  /* ---------- nozzle picture ---------- */
  const cv = $('noz'), cx = cv.getContext('2d'); let dpr = 1, CW = 1200, CH = 700;
  const NG = 140; let prof = null, from = null, t0 = 0; const TW = 520;
  /* the gas along the nozzle on a fixed grid of positions (so new results can be tweened) */
  function target() {
    const r = R, st = r.st, eps = S.eps, geo = shape(eps), aT = r.t.a / Math.sqrt(r.t.gf * V.R / r.t.M * r.t.T), aE = r.e.a / Math.sqrt(r.e.gf * V.R / r.e.M * r.e.T);
    const xs = st.map(s => xAt(geo, s.eps, !!s.sub)), lpT = Math.log(r.t.p), lpE = Math.log(r.e.p);
    const mach = st.map(s => { const k = s.sub ? aT : aT + (aE - aT) * (Math.log(s.p) - lpT) / (lpE - lpT || 1); return s.u / (Math.sqrt(s.gf * V.R / s.M * s.T) * k); });
    const ks = {}; st.forEach(s => Object.keys(s.X).forEach(k => { ks[k] = Math.max(ks[k] || 0, s.X[k]); })); const top = Object.keys(ks).filter(k => ks[k] > 1e-4).sort((a, b) => ks[b] - ks[a]).slice(0, 8);
    const P = { eps, T: [], u: [], m: [], X: {}, top, Lt: geo.Lt };
    top.forEach(k => P.X[k] = []);
    for (let i = 0; i < NG; i++) { const x = geo.Lt * i / (NG - 1); let j = 0; while (j < xs.length - 2 && xs[j + 1] < x) j++; const a = xs[j], b = xs[j + 1], f = Math.min(1, Math.max(0, b > a ? (x - a) / (b - a) : 0)), L = (A, B) => A + (B - A) * f;
      P.T.push(L(st[j].T, st[j + 1].T)); P.u.push(L(st[j].u, st[j + 1].u)); P.m.push(L(mach[j], mach[j + 1]));
      top.forEach(k => P.X[k].push(Math.log10(Math.max(1e-6, L(st[j].X[k] || 1e-7, st[j + 1].X[k] || 1e-7))))); }
    P.tags = { c: { T: r.c.T, p: r.c.p }, t: { T: r.t.T, x: geo.x0 }, e: { T: r.e.T, m: r.e.mach, p: r.e.p }, pe: r.e.p, pa: S.pa * BAR };
    from = cur(); prof = P; t0 = performance.now(); if (RM) { from = null; draw(); }
  }
  function cur() { if (!prof) return null; const k = from ? Math.min(1, (performance.now() - t0) / TW) : 1; if (k >= 1 || !from) return prof; const e = 1 - Math.pow(1 - k, 3), L = (A, B) => A.map((v, i) => v + (B[i] - v) * e);
    const X = {}; prof.top.forEach(s => X[s] = from.X[s] ? L(from.X[s], prof.X[s]) : prof.X[s]);
    return Object.assign({}, prof, { eps: Math.exp(Math.log(from.eps) + (Math.log(prof.eps) - Math.log(from.eps)) * e), T: L(from.T, prof.T), u: L(from.u, prof.u), m: L(from.m, prof.m), X, Lt: from.Lt + (prof.Lt - from.Lt) * e }); }
  /* nozzle contour in throat radii: chamber (contraction ratio 3), 30° convergence, bell-like divergence */
  function shape(eps) { const Rc = Math.sqrt(3), Re = Math.sqrt(eps), Lc = 1.3, Lv = (Rc - 1) / Math.tan(Math.PI / 6), x0 = Lc + Lv, Ld = 0.8 * (Re - 1) / Math.tan(15 * Math.PI / 180) + 0.4;
    const r = x => x <= Lc ? Rc : x <= x0 ? 1 + (Rc - 1) * (0.5 + 0.5 * Math.cos(Math.PI * (x - Lc) / Lv)) : (s => 1 + (Re - 1) * (s * (2 - s) * 0.75 + 0.25 * s))(Math.min(1, (x - x0) / Ld));
    return { Rc, Re, Lc, Lv, x0, Ld, Lt: x0 + Ld, r, Rmax: Math.max(Rc, Re) }; }
  function xAt(g, eps, sub) { const rr = Math.sqrt(eps); if (sub) { if (rr >= g.Rc) return 0; let a = g.Lc, b = g.x0; for (let k = 0; k < 40; k++) { const m = (a + b) / 2; if (g.r(m) > rr) a = m; else b = m; } return (a + b) / 2; }
    if (rr <= 1) return g.x0; let a = g.x0, b = g.Lt; for (let k = 0; k < 40; k++) { const m = (a + b) / 2; if (g.r(m) < rr) a = m; else b = m; } return (a + b) / 2; }
  const CMAP = { T: [[0, '#1B1F5E'], [0.22, '#4B2991'], [0.42, '#A3307E'], [0.6, '#E0533A'], [0.78, '#F59E2E'], [0.92, '#FCE38A'], [1, '#FFFBEA']], m: [[0, '#393D44'], [0.25, '#1F6FB8'], [0.5, '#2BA6A0'], [0.75, '#8CCB5E'], [1, '#F3E96B']], u: [[0, '#34383E'], [0.3, '#3A4FB0'], [0.6, '#5BA4E6'], [0.85, '#A8E0F5'], [1, '#F2FBFF']] };
  const RANGE = { T: [300, 3800], m: [0, 6], u: [0, 5000] };
  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  function cmap(k, v) { const st = CMAP[k], [a, b] = RANGE[k], t = Math.max(0, Math.min(1, (v - a) / (b - a))); let i = 0; while (i < st.length - 2 && st[i + 1][0] < t) i++; const f = (t - st[i][0]) / (st[i + 1][0] - st[i][0]), A = hex(st[i][1]), B = hex(st[i + 1][1]); return `rgb(${A.map((c, j) => Math.round(c + (B[j] - c) * f)).join(',')})`; }
  function layout() {
    const w = cv.clientWidth || 900; dpr = Math.min(2, window.devicePixelRatio || 1); const ratio = w < 560 ? 0.98 : w < 900 ? 0.72 : 0.58;
    const Wd = Math.round(w * dpr), Hd = Math.round(w * ratio * dpr); if (cv.width !== Wd || cv.height !== Hd) { cv.width = Wd; cv.height = Hd; } CW = Wd; CH = Hd;
  }
  /* particles: position along the axis (throat radii) and across (fraction of the local radius) */
  const PT = Array.from({ length: 420 }, () => ({ x: Math.random() * 40, s: (Math.random() * 2 - 1) * 0.92, a: Math.random() }));
  let last = 0, vis = true;
  function draw(now) {
    const P = cur(); if (!P) return; const g = shape(P.eps), u = cx; u.setTransform(1, 0, 0, 1, 0, 0); u.clearRect(0, 0, CW, CH);
    const k = dpr, small = CW < 560 * k, L = (small ? 40 : 56) * k, Rr = (small ? 70 : 110) * k, top = 30 * k, Hn = CH * 0.56, cy = top + (Hn - top) / 2;
    const sc = Math.min((CW - L - Rr) / g.Lt, (Hn - top - 10 * k) / (2 * g.Rmax)), X = x => L + x * sc, xe = X(g.Lt);
    const at = (arr, x) => { const f = Math.max(0, Math.min(1, x / g.Lt)) * (NG - 1), i = Math.min(NG - 2, Math.floor(f)); return arr[i] + (arr[i + 1] - arr[i]) * (f - i); };
    const key = S.col, A = key === 'T' ? P.T : key === 'm' ? P.m : P.u;
    /* plume: underexpanded spreads, overexpanded narrows */
    const ratio = P.tags.pa > 0 ? P.tags.pe / P.tags.pa : 50, spread = Math.max(-0.35, Math.min(0.9, Math.log10(ratio) * 0.35)), Re = g.Re * sc, Lp = CW - xe;
    if (Lp > 4) { const gr = u.createLinearGradient(xe, 0, CW, 0); gr.addColorStop(0, cmap(key, A[NG - 1]).replace('rgb', 'rgba').replace(')', ',.55)')); gr.addColorStop(1, 'rgba(25,27,29,0)'); u.fillStyle = gr;
      u.beginPath(); u.moveTo(xe, cy - Re); u.bezierCurveTo(xe + Lp * 0.4, cy - Re * (1 + spread), xe + Lp * 0.7, cy - Re * (1 + spread * 1.2), CW, cy - Re * (1 + spread * 1.1)); u.lineTo(CW, cy + Re * (1 + spread * 1.1)); u.bezierCurveTo(xe + Lp * 0.7, cy + Re * (1 + spread * 1.2), xe + Lp * 0.4, cy + Re * (1 + spread), xe, cy + Re); u.closePath(); u.fill(); }
    /* gas inside the nozzle, coloured along the axis */
    const path = () => { u.beginPath(); u.moveTo(X(0), cy - g.r(0) * sc); for (let i = 1; i <= 160; i++) { const x = g.Lt * i / 160; u.lineTo(X(x), cy - g.r(x) * sc); } for (let i = 160; i >= 0; i--) { const x = g.Lt * i / 160; u.lineTo(X(x), cy + g.r(x) * sc); } u.closePath(); };
    const gr = u.createLinearGradient(X(0), 0, xe, 0); for (let i = 0; i < NG; i += 4) gr.addColorStop(i / (NG - 1), cmap(key, A[i])); gr.addColorStop(1, cmap(key, A[NG - 1]));
    path(); u.fillStyle = gr; u.fill();
    const sh = u.createLinearGradient(0, cy - g.Rmax * sc, 0, cy + g.Rmax * sc); sh.addColorStop(0, 'rgba(0,0,0,.28)'); sh.addColorStop(0.5, 'rgba(255,255,255,.06)'); sh.addColorStop(1, 'rgba(0,0,0,.28)'); u.fillStyle = sh; u.fill();
    /* particles as short streaks, length by velocity */
    const umax = Math.max(...P.u) || 1, dt = now && last ? Math.min(0.05, (now - last) / 1000) : 0; last = now || 0;
    u.save(); u.beginPath(); u.rect(X(0) + 3 * k, 0, CW, Hn); u.clip(); u.lineCap = 'round';
    PT.forEach(p => { const xg = Math.min(p.x, g.Lt), uu = p.x > g.Lt ? P.u[NG - 1] : at(P.u, xg), v = (0.35 + 7.5 * uu / umax) * (small ? 0.8 : 1);
      p.x += v * dt * 2.2 * g.Lt / 18; if (p.x > g.Lt + Lp / sc) { p.x = Math.random() * 0.3; p.s = (Math.random() * 2 - 1) * 0.92; }
      const rr = p.x <= g.Lt ? g.r(p.x) : g.Re * (1 + spread * Math.min(1, (p.x - g.Lt) * sc / Lp)), y = cy + p.s * rr * sc, x = X(p.x), len = Math.max(1.5 * k, uu / umax * 14 * k);
      const fade = p.x > g.Lt ? Math.max(0, 1 - (p.x - g.Lt) * sc / Lp) : 1; u.strokeStyle = `rgba(255,255,255,${(0.22 + 0.4 * p.a) * fade})`; u.lineWidth = 1.4 * k; u.beginPath(); u.moveTo(x - len, y); u.lineTo(x, y); u.stroke(); });
    u.restore();
    /* walls */
    u.lineWidth = 5 * k; u.strokeStyle = '#B9C6D3'; u.lineJoin = 'round';
    [-1, 1].forEach(sg => { u.beginPath(); u.moveTo(X(0), cy + sg * g.r(0) * sc); for (let i = 1; i <= 160; i++) { const x = g.Lt * i / 160; u.lineTo(X(x), cy + sg * g.r(x) * sc); } u.stroke(); });
    u.strokeStyle = '#7F93A8'; u.lineWidth = 6 * k; u.beginPath(); u.moveTo(X(0), cy - g.Rc * sc - 2 * k); u.lineTo(X(0), cy + g.Rc * sc + 2 * k); u.stroke();
    u.setLineDash([5 * k, 6 * k]); u.strokeStyle = 'rgba(255,255,255,.25)'; u.lineWidth = 1 * k; u.beginPath(); u.moveTo(X(0), cy); u.lineTo(CW, cy); u.stroke(); u.setLineDash([]);
    /* labels */
    u.font = `${(small ? 10.5 : 12) * k}px ${FONT}`; const tag = (x, y, t, al) => { const w = u.measureText(t).width + 12 * k; const x0 = al === 'r' ? x - w : al === 'c' ? x - w / 2 : x; u.fillStyle = 'rgba(18,19,21,.78)'; u.beginPath(); u.roundRect ? u.roundRect(x0, y - 15 * k, w, 21 * k, 6 * k) : u.rect(x0, y - 15 * k, w, 21 * k); u.fill(); u.fillStyle = '#E6EEF6'; u.textAlign = 'left'; u.fillText(t, x0 + 6 * k, y); };
    const tg = P.tags, yT = Math.max(16 * k, cy - g.Rmax * sc - 4 * k);
    tag(X(0), Math.max(16 * k, cy - g.Rc * sc - 10 * k), small ? `${n(tg.c.T, 0)} K` : `Chamber ${n(tg.c.T, 0)} K · ${n(tg.c.p / BAR, 0)} bar`, 'l');
    if (!small || g.x0 * sc > 120 * k) tag(X(g.x0), cy + 1 * sc + 26 * k, small ? 'Mach 1' : `Throat ${n(tg.t.T, 0)} K · Mach 1`, 'c');
    tag(Math.min(CW - 4 * k, xe + 6 * k), Math.min(Hn - 8 * k, cy + g.Re * sc + 22 * k), `Exit ${n(tg.e.T, 0)} K · Mach ${n(tg.e.m, 2)}`, xe + 160 * k > CW ? 'r' : 'l');
    /* colour bar */
    const bw = (small ? 110 : 170) * k, bx = CW - bw - 12 * k, by = 12 * k; const lg = u.createLinearGradient(bx, 0, bx + bw, 0); CMAP[key].forEach(([o, c]) => lg.addColorStop(o, c)); u.fillStyle = lg; u.fillRect(bx, by, bw, 6 * k);
    u.fillStyle = '#C9D7E5'; u.font = `${10.5 * k}px ${FONT}`; u.textAlign = 'left'; const [ra, rb] = RANGE[key], unit = { T: ' K', m: '', u: ' m/s' }[key]; u.fillText(`${ra}${unit}`, bx, by + 19 * k); u.textAlign = 'right'; u.fillText(`${key === 'm' ? 'Mach ' : ''}${rb}${unit}`, bx + bw, by + 19 * k);
    /* species along the nozzle, aligned with the picture */
    const y0 = Hn + 26 * k, y1 = CH - 30 * k, lo = -4, Y = v => y1 - (Math.max(lo, v) - lo) / (0 - lo) * (y1 - y0);
    u.strokeStyle = 'rgba(201,215,229,.12)'; u.lineWidth = 1 * k; u.fillStyle = '#8FA7BE'; u.font = `${10.5 * k}px ${FONT}`; u.textAlign = 'right';
    for (let e = lo; e <= 0; e++) { u.beginPath(); u.moveTo(L, Y(e)); u.lineTo(xe, Y(e)); u.stroke(); u.fillText(e === 0 ? '1' : '10' + ['⁻¹', '⁻²', '⁻³', '⁻⁴'][-e - 1], L - 6 * k, Y(e) + 4 * k); }
    u.setLineDash([3 * k, 4 * k]); u.beginPath(); u.moveTo(X(g.x0), y0 - 8 * k); u.lineTo(X(g.x0), y1); u.stroke(); u.setLineDash([]);
    u.textAlign = 'left'; if (X(g.x0) - X(0) > 95 * k) u.fillText('chamber', X(0), y1 + 16 * k); u.textAlign = 'center'; u.fillText('throat', X(g.x0), y1 + 16 * k); u.textAlign = 'right'; u.fillText('exit', xe, y1 + 16 * k);
    u.textAlign = 'left'; u.fillStyle = '#C9D7E5'; u.font = `${11.5 * k}px ${FONT}`; u.fillText('Mole fractions along the nozzle', L, y0 - 10 * k);
    const COLS = ['#7DB8F0', '#F5A623', '#B48CFF', '#5FD3A8', '#F26D6D', '#E8C27A', '#9FB6CC', '#F28FD0'], lab = [];
    const labL = [];
    P.top.forEach((s, i) => { const a = P.X[s]; u.strokeStyle = COLS[i % 8]; u.lineWidth = 2 * k; u.beginPath(); for (let j = 0; j < NG; j++) { const x = X(g.Lt * j / (NG - 1)), y = Y(a[j]); j ? u.lineTo(x, y) : u.moveTo(x, y); } u.stroke();
      if (a[NG - 1] > lo + 0.05) lab.push({ s, y: Y(a[NG - 1]), c: COLS[i % 8] }); else labL.push({ s, y: Y(a[0]) - 5 * k, c: COLS[i % 8] }); });
    const spreadL = (arr, d) => { arr.sort((a, b) => a.y - b.y); for (let i = 1; i < arr.length; i++) if (arr[i].y - arr[i - 1].y < d) arr[i].y = arr[i - 1].y + d; };
    spreadL(lab, 13 * k); spreadL(labL, 12 * k);
    u.font = `${11 * k}px ${FONT}`; u.textAlign = 'left'; lab.forEach(l => { u.fillStyle = l.c; u.fillText(sp(l.s), xe + 6 * k, l.y + 4 * k); });
    labL.forEach((l, i) => { u.fillStyle = l.c; u.fillText(sp(l.s), X(0) + 4 * k + (i % 2) * 0, l.y); });
  }
  function loop(now) { if (vis) draw(now); requestAnimationFrame(loop); }
  new IntersectionObserver(es => es.forEach(e => vis = e.isIntersecting)).observe(cv);
  const resize = () => { layout(); fitC(); if (R) { chartA(); chartB(); } if (RM) draw(); };
  window.addEventListener('resize', resize);

  /* ---------- charts ---------- */
  function nice(a, b) { const span = b - a, raw = span / 5, p = Math.pow(10, Math.floor(Math.log10(raw))), st = [1, 2, 2.5, 5, 10].map(k => k * p).find(k => span / k <= 6) || 10 * p, o = []; for (let v = Math.ceil(a / st - 1e-9) * st; v <= b + 1e-9; v += st) o.push(+v.toFixed(6)); return o; }
  function axes(c, x0, x1, y0, y1, xl, yl, o) {
    o = o || {}; const g = c.getContext('2d'), W = c.width, H = c.height, L = 56, B = 42, T0 = 36, Rr = o.r2 ? 56 : 16; g.clearRect(0, 0, W, H); g.font = `12px ${FONT}`; g.fillStyle = '#4E6277'; g.strokeStyle = 'rgba(50,54,59,.12)'; g.lineWidth = 1;
    const lx = o.logx, tx = x => lx ? Math.log10(x) : x, X0 = tx(x0), X1 = tx(x1);
    const X = x => L + (tx(x) - X0) / (X1 - X0) * (W - L - Rr), Y = y => H - B - (y - y0) / (y1 - y0) * (H - B - T0);
    nice(y0, y1).forEach(y => { g.beginPath(); g.moveTo(L, Y(y)); g.lineTo(W - Rr, Y(y)); g.stroke(); g.textAlign = 'right'; g.fillText(n(y, o.yd || 0), L - 6, Y(y) + 4); });
    (o.xt || nice(x0, x1)).forEach(x => { g.textAlign = 'center'; g.fillText(o.xf ? o.xf(x) : n(x, o.xd == null ? 1 : o.xd), X(x), H - B + 16); });
    g.fillText(xl, (L + W - Rr) / 2, H - 6); g.save(); g.translate(14, (T0 + H - B) / 2); g.rotate(-Math.PI / 2); g.fillText(yl, 0, 0); g.restore();
    return { g, X, Y, W, H, L, B, T0, Rr };
  }
  const line = (g, X, Y, pts, c, w, dash) => { g.strokeStyle = c; g.lineWidth = w; g.setLineDash(dash || []); g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y))); g.stroke(); g.setLineDash([]); };
  const dot = (g, x, y, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, 5.5, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke(); };
  const legend = (g, x, y, items) => { g.font = `12px ${FONT}`; g.textAlign = 'left'; let xx = x; items.forEach(([t, c, dash]) => { const yy = y, x = xx; xx += 24 + g.measureText(t).width + 18; g.strokeStyle = c; g.lineWidth = 2.6; g.setLineDash(dash || []); g.beginPath(); g.moveTo(x, yy - 4); g.lineTo(x + 18, yy - 4); g.stroke(); g.setLineDash([]); g.fillStyle = '#4E6277'; g.fillText(t, x + 24, yy); }); };
  function fitC() { ['chA', 'chB'].forEach(id => { const c = $(id), w = c.clientWidth || 640, Wd = w < 520 ? 460 : 640, H = Math.round(Wd * 0.625); if (c.width !== Wd) { c.width = Wd; c.height = H; } }); }
  let qa = 0; const chartAq = () => { if (!qa) qa = requestAnimationFrame(() => { qa = 0; chartA(); }); };
  function chartA() {
    const c = $('chA'), Rg = ofRange(); if (!SW.length) { c.getContext('2d').clearRect(0, 0, c.width, c.height); return; }
    const iv = SW.map(s => s.ispV / G0), ia = S.pa > 0.0005 ? SW.map(s => s.ispA / G0) : [], all = iv.concat(ia), lo = Math.floor((Math.min(...all) - 5) / 10) * 10, hi = Math.ceil((Math.max(...all) + 5) / 10) * 10;
    const { g, X, Y, W, H, L, B, T0, Rr } = axes(c, Rg.min, Rg.max, lo, hi, 'Mixture ratio O/F', 'Specific impulse (s)', { r2: 1, xd: Rg.max < 3 ? 1 : 0 });
    const Tlo = Math.floor(Math.min(...SW.map(s => s.Tc)) / 500) * 500, Thi = Math.ceil(Math.max(...SW.map(s => s.Tc)) / 500) * 500, YT = t => H - B - (t - Tlo) / (Thi - Tlo) * (H - B - T0);
    g.fillStyle = '#8A9BAD'; g.textAlign = 'left'; nice(Tlo, Thi).forEach(t => g.fillText(n(t, 0), W - Rr + 6, YT(t) + 4)); g.save(); g.translate(W - 8, (T0 + H - B) / 2); g.rotate(Math.PI / 2); g.textAlign = 'center'; g.fillText('Chamber temperature (K)', 0, 0); g.restore();
    const soot = SW.filter(s => s.soot > 1); if (soot.length) { g.fillStyle = 'rgba(176,58,46,.07)'; const xs = X(Rg.min), xe = X(Math.max(...soot.map(s => s.of))); g.fillRect(xs, T0, xe - xs, H - B - T0); g.fillStyle = '#B03A2E'; g.textAlign = 'left'; g.fillText('soot forms', xs + 6, H - B - 26); }
    g.strokeStyle = 'rgba(78,98,119,.45)'; g.setLineDash([4, 4]); g.beginPath(); g.moveTo(X(Rg.st), T0); g.lineTo(X(Rg.st), H - B); g.stroke(); g.setLineDash([]); g.fillStyle = '#4E6277'; g.textAlign = 'left'; g.fillText('stoichiometric', X(Rg.st) + 4, H - B - 8);
    g.strokeStyle = '#9AA9B8'; g.lineWidth = 1.6; g.setLineDash([6, 4]); g.beginPath(); SW.forEach((s, i) => i ? g.lineTo(X(s.of), YT(s.Tc)) : g.moveTo(X(s.of), YT(s.Tc))); g.stroke(); g.setLineDash([]);
    line(g, X, Y, SW.map(s => [s.of, s.ispV / G0]), '#7B3FB8', 2.8); if (ia.length) line(g, X, Y, SW.map(s => [s.of, s.ispA / G0]), '#D9822B', 2.4);
    if (R && Math.abs(R.of - S.of) < 1e-9) { dot(g, X(S.of), Y(R.ispV / G0), '#7B3FB8'); if (ia.length) dot(g, X(S.of), Y(R.ispA / G0), '#D9822B'); }
    if (swDone && BEST) { const b = BEST; g.fillStyle = '#7B3FB8'; g.textAlign = 'center'; g.fillText('best', X(b.of), Y(b.ispV / G0) - 10); }
    legend(g, L, 16, [['Vacuum', '#7B3FB8']].concat(ia.length ? [[`At ${n(S.pa, 2)} bar`, '#D9822B']] : []).concat([['Chamber temperature', '#9AA9B8', [6, 4]]]));
  }
  function chartB() {
    const c = $('chB'); if (!R || !R.curve) return; const sh = S.mode === 'no' ? R.curve : ALT && ALT.mode === 'no' ? ALT.curve : null, fr = S.mode === 'chamber' ? R.curve : ALT && ALT.mode === 'chamber' ? ALT.curve : null;
    const all = [].concat(sh || [], fr || []).filter(p => p[0] >= 1.5 && p[0] <= 320).map(p => p[1] / G0); if (!all.length) return;
    const lo = Math.floor((Math.min(...all) - 5) / 20) * 20, hi = Math.ceil((Math.max(...all) + 5) / 20) * 20;
    const { g, X, Y, L, B, H, T0 } = axes(c, 1.5, 300, lo, hi, 'Nozzle area ratio Aₑ/Aₜ', 'Specific impulse in vacuum (s)', { logx: 1, xt: [2, 5, 10, 20, 50, 100, 200], xf: x => n(x, 0) });
    const cut = a => a.filter(p => p[0] >= 1.5 && p[0] <= 300).map(p => [p[0], p[1] / G0]);
    if (fr) line(g, X, Y, cut(fr), '#D9822B', 2.4); if (sh) line(g, X, Y, cut(sh), '#7B3FB8', 2.8);
    if (S.mode === 'throat') dot(g, X(S.eps), Y(R.ispV / G0), '#1F6FB8'); else dot(g, X(S.eps), Y(R.ispV / G0), S.mode === 'no' ? '#7B3FB8' : '#D9822B');
    legend(g, L, 16, [['Shifting equilibrium', '#7B3FB8'], ['Frozen in the chamber', '#D9822B']].concat(S.mode === 'throat' ? [['This run: frozen at throat', '#1F6FB8']] : []));
    if (sh && fr) { const f = p => { const a = cut(p); let i = 0; while (i < a.length - 2 && a[i + 1][0] < S.eps) i++; return a[i] ? a[i][1] + (a[i + 1][1] - a[i][1]) * (Math.log(S.eps / a[i][0]) / Math.log(a[i + 1][0] / a[i][0])) : NaN; };
      const d = f(sh) - f(fr); if (isFinite(d)) $('gap').textContent = `At an area ratio of ${n(S.eps, 0)}, letting the composition shift adds ${n(d, 1)} s (${n(d / f(fr) * 100, 1)}%).`; }
  }

  /* ---------- lab record ---------- */
  window.LabRecordData = function () {
    if (!R) return null; const r = R, pair = `${V.PROP[S.ox].name} / ${V.PROP[S.fuel].name}`, iv = r.ispV / G0, mode = { no: 'shifting equilibrium', throat: 'frozen at the throat', chamber: 'frozen in the chamber' }[S.mode];
    const swr = SW.filter((s, i) => i % 2 === 0).map(s => [n(s.of, 2), n(ofRange().st / s.of, 2), n(s.Tc, 0), n(s.ispV / G0, 1), S.pa > 0.0005 ? n(s.ispA / G0, 1) : '–']);
    const fig = (c, cap, mw) => ({ src: c.toDataURL('image/png'), fmt: 'PNG', w: c.width, h: c.height, caption: cap, maxW: mw });
    return { page: 'rocket-propellant-calculator.html', file: `Lab record - ${pair} O-F ${n(S.of, 2)}`, short: `${pair}: equilibrium combustion and nozzle expansion`,
      title: `Theoretical rocket performance of ${pair} by chemical equilibrium`,
      aim: `To find the equilibrium combustion temperature and composition of ${pair} at a mixture ratio of ${n(S.of, 2)} and ${n(S.pc, 0)} bar, and the theoretical characteristic velocity, thrust coefficient and specific impulse for a nozzle of area ratio ${n(S.eps, 1)} with ${mode}.`,
      apparatus: [`Propellants: ${V.PROP[S.fuel].name} (enthalpy of formation ${n(V.PROP[S.fuel].hf / 1000, 3)} kJ/mol at ${n(V.PROP[S.fuel].T, 2)} K) and ${V.PROP[S.ox].name} (${n(V.PROP[S.ox].hf / 1000, 3)} kJ/mol at ${n(V.PROP[S.ox].T, 2)} K)`,
        `Chamber pressure ${n(S.pc, 1)} bar; infinite-area chamber; nozzle area ratio ${n(S.eps, 2)}; ambient pressure ${n(S.pa, 4)} bar`, '22 gaseous species of H, O, C and N with NASA 7-coefficient thermodynamic data',
        'Rocket propellant calculator at vyadhaerospace.online (Gibbs energy minimisation by element potentials, method of NASA RP-1311)'],
      theory: ['At constant temperature and pressure a gas mixture settles where its Gibbs energy is least, subject to conservation of each element. With Lagrange multipliers π_{k} for the elements, the mole numbers satisfy, for every species j:',
        { f: 'μ_{j}/RT = g°_{j}/RT + ln(n_{j}/n) + ln(p/p°) = Σ_{k} a_{kj} π_{k}' }, 'Newton iteration on ln n_{j}, π_{k} and ln n solves these with the element balances Σ_{j} a_{kj}n_{j} = b_{k}. Combustion at constant pressure keeps the enthalpy of the reactants, so the chamber temperature is found from:',
        { f: 'h(T_{c}, p_{c}) = Σ w_{i} h_{f,i}' }, 'The nozzle expands the gas at constant entropy. The velocity follows from the enthalpy drop, the throat is where the mass flux is largest, and the area ratio from continuity:',
        { f: 'u = √(2(h_{c} − h)),   A/A_{t} = (ρu)_{t}/(ρu)' }, { f: 'c* = p_{c}A_{t}/ṁ,   I_{sp} = u_{e} + (p_{e} − p_{a})A_{e}/ṁ' }],
      procedure: ['Open the rocket propellant calculator and choose the fuel and the oxidiser.', 'Set the mixture ratio O/F, the chamber pressure and the nozzle area ratio.', 'Choose shifting or frozen composition in the nozzle and the ambient pressure.', 'Record the chamber, throat and exit properties and the performance.', 'Sweep the mixture ratio and note where the specific impulse is largest.'],
      observations: [{ caption: `Chamber, throat and exit (${mode})`, head: ['Property', 'Unit', 'Chamber', 'Throat', 'Exit'], widths: [1.4, 1, 1, 1, 1], rows: rows().map(([a, u, v]) => [a.replace(/<sub>(.*?)<\/sub>/g, '_{$1}'), u, ...v]) },
        { caption: 'Effect of mixture ratio', head: ['O/F', 'φ', 'T_{c} (K)', 'I_{sp,vac} (s)', 'I_{sp} at p_{a} (s)'], widths: [1, 1, 1, 1, 1], rows: swr }],
      figures: [fig(cv, 'Temperature along the nozzle, with the mole fractions of the main species', 170), fig($('chA'), 'Specific impulse and chamber temperature against mixture ratio', 140)],
      calc: [`Equilibrium chamber: T_{c} = ${n(r.c.T, 1)} K, molar mass ${n(r.c.M * 1000, 3)} kg/kmol, γ_{s} = ${n(r.c.gs, 4)}.`, `Throat at the largest mass flux: p_{t}/p_{c} = ${n(r.t.p / (S.pc * BAR), 4)}, T_{t} = ${n(r.t.T, 1)} K, Mach ${n(r.t.mach, 4)}.`,
        `c* = p_{c}/(ρu)_{t} = ${n(r.cstar, 1)} m/s.`, `Exit at A_{e}/A_{t} = ${n(r.eps, 2)}: p_{e} = ${fmtP(r.e.p)}, T_{e} = ${n(r.e.T, 1)} K, u_{e} = ${n(r.e.u, 1)} m/s, Mach ${n(r.e.mach, 3)}.`,
        `I_{sp,vac} = ${n(r.ispV, 1)} m/s = ${n(iv, 2)} s; C_{F} = I_{sp,vac}/c* = ${n(r.CF, 4)}. At ${n(S.pa, 4)} bar: ${n(r.ispA / G0, 2)} s.`],
      result: [`Chamber temperature ${n(r.c.T, 0)} K, c* ${n(r.cstar, 0)} m/s, vacuum specific impulse ${n(iv, 1)} s (${mode}).`, swDone && BEST ? (b => `Best vacuum specific impulse ${n(b.ispV / G0, 1)} s at O/F ${n(b.of, 2)}, ${b.of < 0.97 * ofRange().st ? 'fuel-rich of' : 'near'} stoichiometric (${n(ofRange().st, 2)}).`)(BEST) : ''].filter(Boolean),
      conclusion: ['The highest specific impulse comes at a fuel-rich mixture: the lighter exhaust raises the exhaust velocity more than the lower temperature lowers it.', 'Dissociated species (H, OH, O) recombine as the gas expands and give back heat, so shifting equilibrium predicts more impulse than frozen flow. Real nozzles lie between the two.'],
      errors: ['Ideal gas, adiabatic, one-dimensional flow; no friction, heat loss or incomplete mixing (real engines reach about 92 to 98% of these values).', 'Only gaseous species of H, O, C and N; solid carbon is flagged but not included.', 'Infinite-area chamber (no Rayleigh loss in a finite chamber).'],
      viva: [['Why do engines run fuel-rich?', 'The exhaust velocity scales with √(T/M). Excess hydrogen lowers the mean molar mass of the exhaust faster than it lowers the temperature, so the impulse peaks before stoichiometric.'],
        ['What is the difference between shifting and frozen expansion?', 'In shifting flow the composition stays in equilibrium as the gas cools, so radicals recombine and release heat; in frozen flow it does not change after the chamber or the throat. Shifting gives an upper bound, frozen a lower one.'],
        ['Why is the throat not at p_{c}/2?', 'The throat is where the mass flux ρu is largest. For a perfect gas this gives p_{t}/p_{c} = (2/(γ+1))^{γ/(γ−1)}, about 0.57 for γ ≈ 1.2.'],
        ['What does c* measure?', 'The combustion performance alone: it depends on the chamber temperature and the gas properties, not on the nozzle.']] };
  };

  /* ---------- start ---------- */
  syncSliders(); layout(); fitC(); request(); requestAnimationFrame(loop);
})();
