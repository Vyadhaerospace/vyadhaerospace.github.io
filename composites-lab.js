/* Vyadh Composites Lab: page logic. Physics in composite-core.js (window.VComp); 3D in composite3d.js (window.CompView). */
(function () {
  const $ = id => document.getElementById(id), C = window.VComp, reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const f = (v, d) => isFinite(v) ? Number(v).toLocaleString('en-IN', { minimumFractionDigits: d, maximumFractionDigits: d }) : '–';
  const g3 = v => { if (!isFinite(v)) return '–'; const a = Math.abs(v); if (a === 0) return '0'; if (a >= 1e5 || a < 1e-2) { const e = Math.floor(Math.log10(a)); return (v / Math.pow(10, e)).toFixed(3) + '×10' + String(e).replace(/-/g, '⁻').replace(/\d/g, d => '⁰¹²³⁴⁵⁶⁷⁸⁹'[d]); } return v.toFixed(a >= 100 ? 0 : a >= 10 ? 1 : 2); };
  const LAYUPS = [
    ['ud', 'Unidirectional', '[0_8]'], ['cp', 'Cross-ply', '[0/90]2s'], ['ap', 'Angle-ply ±45', '[±45]2s'],
    ['qi', 'Quasi-isotropic', '[0/±45/90]s'], ['sk', 'Wing skin 50/40/10', '[45/0/-45/0/90/0/45/-45]s'], ['un', 'Unsymmetric', '[0_4/90_4]']];
  const LOADS = { tension: { Nx: 1 }, compression: { Nx: -1 }, shear: { Nxy: 1 }, vessel: { Nx: 1, Ny: 2 }, bending: { Mx: 1 } };
  const LNAME = { tension: 'tension along x', compression: 'compression along x', shear: 'in-plane shear', vessel: 'pressure-vessel loading (hoop twice the axial)', bending: 'bending about the y axis' };
  const KEYS = ['E1', 'E2', 'G12', 'v12', 'Xt', 'Xc', 'Yt', 'Yc', 'S', 't'];
  const KL = { E1: ['E₁', 'GPa', 1000], E2: ['E₂', 'GPa', 1000], G12: ['G₁₂', 'GPa', 1000], v12: ['ν₁₂', '', 1], Xt: ['Xₜ', 'MPa', 1], Xc: ['X꜀', 'MPa', 1], Yt: ['Yₜ', 'MPa', 1], Yc: ['Y꜀', 'MPa', 1], S: ['S', 'MPa', 1], t: ['ply t', 'mm', 1] };
  const S = { mat: 'im7', props: Object.assign({}, C.MATS.im7), lay: 'qi', txt: '[0/±45/90]s', load: 'tension', u: 0.6, crit: 'tw', view: 'stack' };
  let P = null, R = null;                                     /* P: laminate + progressive; R: analysis at the current load */

  /* ---------- controls ---------- */
  function seg(id, items, cur, cb) {
    $(id).innerHTML = items.map(([v, l]) => `<button type="button" data-v="${v}" aria-pressed="${v === cur}">${l}</button>`).join('');
    $(id).querySelectorAll('button').forEach(b => b.onclick = () => { $(id).querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); cb(b.dataset.v); });
  }
  seg('mat', [['im7', 'Carbon IM7'], ['t300', 'Carbon T300'], ['glass', 'E-glass'], ['kevlar', 'Kevlar 49']], S.mat, v => { S.mat = v; S.props = Object.assign({}, C.MATS[v]); propsUI(); run(true); });
  seg('lay', LAYUPS.map(l => [l[0], l[1]]), S.lay, v => { S.lay = v; S.txt = LAYUPS.find(l => l[0] === v)[2]; $('ltxt').value = S.txt; run(true); });
  seg('ld', [['tension', 'Tension'], ['compression', 'Compression'], ['shear', 'Shear'], ['vessel', 'Pressure tank'], ['bending', 'Bending']], S.load, v => { S.load = v; run(true); });
  seg('crit', [['tw', 'Tsai-Wu'], ['max', 'Maximum stress']], S.crit, v => { S.crit = v; run(true); });
  seg('view', [['stack', 'Ply stack'], ['coupon', 'Test coupon']], S.view, v => { S.view = v; dispatchEvent(new Event('comp-view')); });
  $('ltxt').value = S.txt;
  $('lapply').onclick = () => { S.txt = $('ltxt').value; S.lay = ''; $('lay').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', 'false')); run(true); };
  $('ltxt').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); $('lapply').click(); } });
  $('amt').addEventListener('input', () => { S.u = +$('amt').value / 100; stopTest(); run(false); });
  function propsUI() {
    $('props').innerHTML = KEYS.map(k => `<label>${KL[k][0]}${KL[k][1] ? ` <small>${KL[k][1]}</small>` : ''}<input type="number" step="any" data-k="${k}" value="${+(S.props[k] / KL[k][2]).toPrecision(4)}"></label>`).join('');
    $('props').querySelectorAll('input').forEach(i => i.addEventListener('change', () => { const v = parseFloat(i.value); if (isFinite(v) && v > 0) S.props[i.dataset.k] = v * KL[i.dataset.k][2]; run(true); }));
    $('src').textContent = `${C.MATS[S.mat].name}: typical textbook values for a unidirectional ply (Kaw; Daniel and Ishai). Use your supplier's data for design.`;
  }
  propsUI();

  /* ---------- solve ---------- */
  function run(rebuild) {
    const pl = C.parseLayup(S.txt);
    if (pl.err) { $('lerr').textContent = pl.err; $('lerr').hidden = false; return; } $('lerr').hidden = true;
    const plies = pl.plies, mats = plies.map(() => S.props), t = plies.map(() => S.props.t), dir = LOADS[S.load];
    if (rebuild || !P || P.key !== S.txt + S.load + S.crit + JSON.stringify(S.props)) {
      const L = C.laminate(plies, mats, t), prog = C.progressive(plies, mats, t, dir, S.crit);
      P = { key: S.txt + S.load + S.crit + JSON.stringify(S.props), plies, mats, t, L, prog, dir };
    }
    const lamF = P.prog.final ? P.prog.final.load : 1, lam = S.u * lamF, mag = P.prog.mag, ld = {};
    Object.keys(P.dir).forEach(k => ld[k] = P.dir[k] / mag * lam);
    R = C.analyse(P.L, P.plies, P.mats, ld, S.crit);
    show(lam); window.CompView = { S, P, R, lam, ld, frac: S.u }; dispatchEvent(new Event('comp-change'));
    clearTimeout(run.sv); run.sv = setTimeout(save, 900);
  }
  const isM = () => S.load === 'bending', unit = () => isM() ? 'N·m/m' : 'MPa', valOf = lam => { const pr = P.prog, im = pr.main, d = Object.values(P.dir)[0]; return lam * (im < 3 ? 1 / pr.h : 1) * (([P.dir.Nx, P.dir.Ny, P.dir.Nxy, P.dir.Mx, P.dir.My, P.dir.Mxy][im] || 0) / pr.mag); };
  function show(lam) {
    const L = P.L, e = L.eff, pr = P.prog, fp = pr.first, fn = pr.final, cur = valOf(lam), wt = L.mass;
    $('vamt').textContent = `${f(Math.abs(cur), isM() ? 1 : 0)} ${unit()}`;
    $('ptxt').textContent = `${P.plies.length} plies, ${f(L.h, 2)} mm thick: ${P.plies.map(a => (a > 0 ? '+' : '') + a).join(' / ')}`;
    const crit = R && R.crit, critPly = crit ? crit.ply : -1;
    $('hud').innerHTML = [`<span class="k">${S.load === 'bending' ? 'Moment' : 'Average stress'} ${f(Math.abs(cur), isM() ? 1 : 0)} ${unit()}</span>`,
      R ? `<span>Strength ratio ${R.R > 99 ? '> 99' : f(R.R, 2)}</span>` : '', crit ? `<span>Critical: ply ${critPly + 1} (${P.plies[critPly]}°), ${crit.mode}</span>` : ''].join('');
    const flags = L.flags, typ = [flags.symmetric ? 'symmetric' : 'not symmetric (it will bend and twist under in-plane load)', flags.balanced ? 'balanced' : 'not balanced (shear couples to stretching)', flags.quasiIso ? 'quasi-isotropic' : ''].filter(Boolean).join(', ');
    const al = { E: 73100, rho: 2780 };
    const cells = [
      ['Stiffness along x, Eₓ', f(e.Ex / 1000, 1) + ' GPa', `across, E_y ${f(e.Ey / 1000, 1)} GPa`],
      ['Shear modulus, Gₓᵧ', f(e.Gxy / 1000, 2) + ' GPa', `Poisson's ratio νₓᵧ ${f(e.vxy, 3)}`],
      ['Bending stiffness, Eₓ flexural', f(e.Exb / 1000, 1) + ' GPa', 'from D₁₁: outer plies count most'],
      ['First ply failure', fp ? `${f(Math.abs(fp.value), isM() ? 1 : 0)} ${unit()}` : '–', fp ? `ply ${fp.ply + 1} (${fp.angle}°), ${fp.mode} cracking` : ''],
      ['Final failure', fn ? `${f(Math.abs(fn.value), isM() ? 1 : 0)} ${unit()}` : '–', fn ? (fn.mode === 'fibre' ? `fibres break in ply ${fn.ply + 1} (${fn.angle}°)` : `the last ply cracks (${fn.mode})`) : ''],
      ['Mass', f(wt, 2) + ' kg/m²', `specific stiffness ${f(e.Ex / (wt / L.h * 1000) / (al.E / al.rho), 1)}× aluminium`],
      ['Laminate type', flags.quasiIso ? 'Quasi-isotropic' : flags.symmetric && flags.balanced ? 'Symmetric, balanced' : flags.symmetric ? 'Symmetric' : 'Unsymmetric', typ]];
    $('out').innerHTML = cells.map((c, i) => `<div${i === 6 ? ' class="wide"' : ''}><span>${c[0]}</span><b>${c[1]}</b><small>${c[2]}</small></div>`).join('');
    /* ply table */
    $('pt').innerHTML = '<tr><th>Ply</th><th>Angle</th><th>σ₁ MPa</th><th>σ₂ MPa</th><th>τ₁₂ MPa</th><th>Ratio</th><th>Mode</th></tr>' + (R ? R.plies.map((pp, k) => {
      const w = pp[0].R < pp[1].R ? pp[0] : pp[1], st = P.prog.events.find(ev => ev.ply === k && ev.load <= lam + 1e-9);
      return `<tr class="${k === critPly ? 'crit' : ''}"><td>${k + 1}</td><td>${P.plies[k]}°</td><td>${f(w.s12[0], 0)}</td><td>${f(w.s12[1], 1)}</td><td>${f(w.s12[2], 1)}</td><td class="${w.R < 1 ? 'bad' : w.R < 1.5 ? 'warn' : 'ok'}">${w.R > 99 ? '> 99' : f(w.R, 2)}</td><td>${st ? (st.mode === 'fibre' ? 'broken' : 'cracked') : w.mode}</td></tr>`; }).join('') : '');
    /* ABD */
    const fm = M => M.map(r => `<tr>${r.map(v => `<td>${g3(Math.abs(v) < 1e-9 * Math.abs(M[0][0]) ? 0 : v)}</td>`).join('')}</tr>`).join('');
    $('abd').innerHTML = `<p class="mh">A (N/mm)</p><table class="mx">${fm(L.A)}</table><p class="mh">B (N)</p><table class="mx">${fm(L.B.map(r => r.map(v => Math.abs(v) < 1e-9 * Math.abs(L.A[0][0]) ? 0 : v)))}</table><p class="mh">D (N·mm)</p><table class="mx">${fm(L.D)}</table>`;
    /* failure sequence */
    $('seq').innerHTML = pr.events.length ? pr.events.map((ev, i) => `<li class="${ev.mode === 'fibre' ? 'bad' : 'warn'}"><b>${f(Math.abs(ev.value), isM() ? 1 : 0)} ${unit()}: ply ${ev.ply + 1} (${ev.angle}°) ${ev.mode === 'fibre' ? 'fibres break' : ev.mode === 'shear' ? 'cracks in shear' : 'matrix cracks'}</b><span>${i === 0 ? 'First ply failure. ' : ''}${ev.mode === 'fibre' ? 'The laminate can no longer carry the load.' : 'The cracked ply loses its transverse and shear stiffness; the others take its share.'}</span></li>`).join('') : '<li><b>No failure found</b><span>Under this load no ply reaches its strength.</span></li>';
    drawCurve(lam); drawThick(); drawPolar();
  }

  /* ---------- charts ---------- */
  function axes(g, W, H, l, r, t, b, xr, yr, xl, yl) {
    g.clearRect(0, 0, W, H); g.font = '12px Archivo, system-ui, sans-serif'; g.lineWidth = 1;
    const X = v => l + (v - xr[0]) / (xr[1] - xr[0]) * (W - l - r), Y = v => t + (1 - (v - yr[0]) / (yr[1] - yr[0])) * (H - t - b);
    g.strokeStyle = '#E3EAF2'; g.fillStyle = '#5B6B7C';
    ticks(Math.min(yr[0], yr[1]), Math.max(yr[0], yr[1]), 6).forEach(v => { g.beginPath(); g.moveTo(l, Y(v)); g.lineTo(W - r, Y(v)); g.stroke(); g.textAlign = 'right'; g.fillText(+v.toFixed(3), l - 6, Y(v) + 4); });
    ticks(xr[0], xr[1], 7).forEach(v => { g.beginPath(); g.moveTo(X(v), t); g.lineTo(X(v), H - b); g.stroke(); g.textAlign = 'center'; g.fillText(+v.toFixed(4), X(v), H - b + 16); });
    g.fillStyle = '#334'; g.textAlign = 'center'; g.fillText(xl, (l + W - r) / 2, H - 6); g.save(); g.translate(13, (t + H - b) / 2); g.rotate(-Math.PI / 2); g.fillText(yl, 0, 0); g.restore();
    return [X, Y];
  }
  function ticks(a, b, n) { if (b <= a) b = a + 1; const s = Math.pow(10, Math.floor(Math.log10((b - a) / n))), st = [1, 2, 5, 10].map(k => k * s).find(k => (b - a) / k <= n) || 10 * s, o = []; for (let v = Math.ceil(a / st) * st; v <= b + 1e-9; v += st) o.push(+v.toFixed(8)); return o; }
  function drawCurve(lam) {
    const c = $('sc'), g = c.getContext('2d'), W = c.width, H = c.height, pr = P.prog, cv = pr.curve.map(p => [Math.abs(p[0]) * (isM() ? 1 : 100), Math.abs(p[1])]);
    if (cv.length < 2) { g.clearRect(0, 0, W, H); return; }
    const xm = Math.max(...cv.map(p => p[0])) * 1.12 || 1, ym = Math.max(...cv.map(p => p[1])) * 1.15 || 1;
    const [X, Y] = axes(g, W, H, 58, 16, 16, 40, [0, xm], [0, ym], isM() ? 'Curvature κₓ (1/mm)' : 'Strain (%)', isM() ? 'Moment per width (N·m/m)' : 'Average stress (MPa)');
    g.beginPath(); cv.forEach((p, i) => i ? g.lineTo(X(p[0]), Y(p[1])) : g.moveTo(X(p[0]), Y(p[1]))); g.strokeStyle = '#1F5E99'; g.lineWidth = 2.5; g.stroke();
    pr.events.forEach((ev, i) => { const x = Math.abs(ev.strain) * (isM() ? 1 : 100), y = Math.abs(ev.value); g.fillStyle = ev.mode === 'fibre' ? '#C0392B' : '#E0874A'; g.beginPath(); g.arc(X(x), Y(y), 5, 0, 7); g.fill();
      if (i === 0 || i === pr.events.length - 1) { g.fillStyle = '#0F2236'; g.font = '600 12px Archivo, system-ui'; g.textAlign = X(x) > W * 0.7 ? 'right' : 'left'; g.fillText(i === pr.events.length - 1 && ev.mode === 'fibre' ? 'fibres break' : i === 0 ? 'first ply cracks' : 'last ply cracks', X(x) + (X(x) > W * 0.7 ? -8 : 8), Y(y) - 8); } });
    /* current load on the curve */
    const v = Math.abs(valOf(lam)); if (v > 0) { g.strokeStyle = 'rgba(31,94,153,.35)'; g.setLineDash([4, 4]); g.beginPath(); g.moveTo(X(0), Y(v)); g.lineTo(W - 16, Y(v)); g.stroke(); g.setLineDash([]);
      let px = 0; for (let i = 1; i < cv.length; i++) if (cv[i][1] >= v - 1e-9 && cv[i - 1][1] <= v + 1e-9) { const a = cv[i - 1], b = cv[i], u = b[1] > a[1] ? (v - a[1]) / (b[1] - a[1]) : 1; px = a[0] + (b[0] - a[0]) * u; break; }
      if (v <= Math.max(...cv.map(p => p[1]))) { g.fillStyle = '#0F2236'; g.beginPath(); g.arc(X(px), Y(v), 6, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(X(px), Y(v), 2.5, 0, 7); g.fill(); } }
  }
  function drawThick() {
    const c = $('tc'), g = c.getContext('2d'), W = c.width, H = c.height; g.clearRect(0, 0, W, H); if (!R) return;
    const L = P.L, vals = R.plies.flatMap(pp => pp.flatMap(p => p.s12)), mx = Math.max(10, ...vals.map(Math.abs)) * 1.1;
    const [X, Y] = axes(g, W, H, 58, 16, 16, 40, [-mx, mx], [L.h / 2, -L.h / 2], 'Stress in the ply axes (MPa)', 'z through the thickness (mm)');
    /* ply bands */
    P.plies.forEach((a, k) => { g.fillStyle = k % 2 ? 'rgba(15,34,54,.035)' : 'rgba(15,34,54,0)'; g.fillRect(X(-mx), Y(L.z[k]), X(mx) - X(-mx), Y(L.z[k + 1]) - Y(L.z[k])); });
    g.strokeStyle = '#9AA8B6'; g.beginPath(); g.moveTo(X(0), Y(L.h / 2)); g.lineTo(X(0), Y(-L.h / 2)); g.stroke();
    [['#1F5E99', 0, 'σ₁ along the fibres'], ['#E0874A', 1, 'σ₂ across'], ['#16A37F', 2, 'τ₁₂ shear']].forEach(([col, j, lb], q) => {
      g.strokeStyle = col; g.lineWidth = 2.2; g.beginPath(); R.plies.forEach((pp, k) => { const a = pp[0], b = pp[1]; if (k) g.lineTo(X(a.s12[j]), Y(a.z)); else g.moveTo(X(a.s12[j]), Y(a.z)); g.lineTo(X(b.s12[j]), Y(b.z)); }); g.stroke();
      g.fillStyle = col; g.font = '12px Archivo, system-ui'; g.textAlign = 'left'; g.fillText(lb, 66 + q * 150, 30);
    });
  }
  function drawPolar() {
    const c = $('pc'), g = c.getContext('2d'), W = c.width, H = c.height; g.clearRect(0, 0, W, H);
    const pts = C.polar(P.L, 180), mx = Math.max(...pts.map(p => p[1])), cx = W / 2, cy = H / 2 + 6, rr = Math.min(W, H) / 2 - 30;
    g.font = '12px Archivo, system-ui'; g.strokeStyle = '#E3EAF2'; g.fillStyle = '#5B6B7C'; g.textAlign = 'center';
    [0.25, 0.5, 0.75, 1].forEach(q => { g.beginPath(); g.arc(cx, cy, rr * q, 0, 7); g.stroke(); });
    for (let a = 0; a < 180; a += 30) { const t = a * Math.PI / 180; g.beginPath(); g.moveTo(cx - rr * Math.cos(t), cy + rr * Math.sin(t)); g.lineTo(cx + rr * Math.cos(t), cy - rr * Math.sin(t)); g.stroke(); g.fillText(a + '°', cx + (rr + 16) * Math.cos(t), cy - (rr + 16) * Math.sin(t) + 4); }
    g.textAlign = 'right'; g.fillStyle = '#334'; g.fillText(`Outer ring ${f(mx / 1000, 1)} GPa`, W - 10, 18);
    g.beginPath(); pts.concat(pts.map(p => [p[0] + 180, p[1]])).forEach((p, i) => { const t = p[0] * Math.PI / 180, r = p[1] / mx * rr, x = cx + r * Math.cos(t), y = cy - r * Math.sin(t); i ? g.lineTo(x, y) : g.moveTo(x, y); });
    g.closePath(); g.fillStyle = 'rgba(31,94,153,.12)'; g.fill(); g.strokeStyle = '#1F5E99'; g.lineWidth = 2.2; g.stroke();
  }

  /* ---------- test: ramp the load to final failure ---------- */
  let anim = 0, t0 = 0;
  function stopTest() { if (anim) cancelAnimationFrame(anim); anim = 0; $('go').textContent = 'Run the test'; dispatchEvent(new CustomEvent('comp-test', { detail: { on: false } })); }
  $('go').onclick = () => {
    if (anim) { stopTest(); return; }
    if (S.view !== 'coupon') { $('view').querySelector('[data-v=coupon]').click(); }
    $('go').textContent = 'Stop'; t0 = performance.now(); const dur = reduce ? 1 : 6500; let lastEv = -1;
    dispatchEvent(new CustomEvent('comp-test', { detail: { on: true } }));
    const step = ts => {
      const u = Math.min(1.04, (ts - t0) / dur * 1.04); S.u = u; $('amt').value = Math.min(120, u * 100); run(false);
      const lam = u * (P.prog.final ? P.prog.final.load : 1), evs = P.prog.events, k = evs.filter(e => e.load <= lam + 1e-9).length - 1;
      if (k > lastEv && k >= 0) { lastEv = k; const ev = evs[k]; flash(`${f(Math.abs(ev.value), isM() ? 1 : 0)} ${unit()}: ply ${ev.ply + 1} (${ev.angle}°) ${ev.mode === 'fibre' ? 'fibres break. The coupon fails.' : 'cracks.'}`); }
      if (u < 1.04) anim = requestAnimationFrame(step); else { anim = 0; $('go').textContent = 'Run it again'; }
    };
    anim = requestAnimationFrame(step);
  };
  function flash(t) { const e = $('flash'); e.textContent = t; e.classList.add('on'); clearTimeout(flash.t); flash.t = setTimeout(() => e.classList.remove('on'), 2600); }

  /* try buttons */
  document.querySelectorAll('[data-try]').forEach(b => b.onclick = () => {
    const k = b.dataset.try; stopTest();
    const pick = (id, v) => { const el = $(id).querySelector(`[data-v="${v}"]`); if (el) el.click(); };
    if (k === 'cross') { pick('mat', 'glass'); pick('lay', 'cp'); pick('ld', 'tension'); }
    if (k === 'shear') { pick('lay', 'ud'); pick('ld', 'shear'); setTimeout(() => pick('lay', 'ap'), 1600); }
    if (k === 'unsym') { pick('lay', 'un'); pick('ld', 'tension'); }
    if (k === 'tank') { pick('mat', 'im7'); S.txt = '[±55]3s'; $('ltxt').value = S.txt; $('lapply').click(); pick('ld', 'vessel'); }
    $('stageWrap').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  });

  function save() { try { const L = P.L, pr = P.prog; localStorage.setItem('vyadh_lab_comp', JSON.stringify({ t: 'Composite laminate analysis', d: `Analysed a ${P.plies.length}-ply ${S.txt} ${C.MATS[S.mat].name} laminate under ${LNAME[S.load]}\nPredicted Ex ${f(L.eff.Ex / 1000, 1)} GPa and first ply failure at ${pr.first ? f(Math.abs(pr.first.value), 0) : '–'} ${unit()}\nFollowed the ply-by-ply failure sequence to final failure`, at: new Date().toISOString().slice(0, 10) })); } catch (e) {} }

  /* ---------- lab record (see labrecord.js) ---------- */
  window.LabRecordData = function () {
    if (!P || !R) return null; const L = P.L, e = L.eff, pr = P.prog, m = S.props, n = (v, d) => v == null || !isFinite(v) ? '–' : (v < 0 ? '−' : '') + Math.abs(v).toFixed(d);
    const fig = (id, cap, mw) => { const cv = $(id); return { src: cv.toDataURL('image/png'), fmt: 'PNG', w: cv.width, h: cv.height, caption: cap, maxW: mw }; };
    const snap = window.Comp3D && Comp3D.snapshot ? Comp3D.snapshot() : null;
    const mat = C.MATS[S.mat].name, lname = LNAME[S.load];
    return { page: 'composites-lab.html', file: `Lab record - Laminate ${S.txt}`, short: 'Composite laminate analysis', title: `Stiffness and strength of a ${S.txt} ${mat} laminate`,
      aim: `To find the stiffness matrices, effective elastic constants and the ply stresses of a ${P.plies.length}-ply ${S.txt} ${mat} laminate by classical lamination theory, and to predict its first-ply and final failure under ${lname} with the ${S.crit === 'tw' ? 'Tsai-Wu' : 'maximum stress'} criterion.`,
      apparatus: ['Vyadh Composites Lab (classical lamination theory with ply-discount progressive failure)', `${mat} unidirectional plies, ${n(m.t, 3)} mm thick`, `${S.crit === 'tw' ? 'Tsai-Wu criterion with F₁₂ = −½√(F₁₁F₂₂)' : 'Maximum stress criterion'}`],
      theory: ['A unidirectional ply is orthotropic. In its own axes (1 along the fibres, 2 across) its plane-stress stiffness is the reduced stiffness matrix Q:',
        { f: 'Q₁₁ = E₁/(1 − ν₁₂ν₂₁),  Q₂₂ = E₂/(1 − ν₁₂ν₂₁),  Q₁₂ = ν₁₂E₂/(1 − ν₁₂ν₂₁),  Q₆₆ = G₁₂' },
        'Rotated to the laminate axes by its angle θ, the ply stiffness becomes Q̄(θ). Summing the plies through the thickness gives the laminate stiffness matrices:',
        { f: 'A = Σ Q̄ₖ(zₖ − zₖ₋₁),  B = ½ Σ Q̄ₖ(zₖ² − zₖ₋₁²),  D = ⅓ Σ Q̄ₖ(zₖ³ − zₖ₋₁³)' },
        'The running loads N and moments M produce mid-plane strains ε⁰ and curvatures κ:',
        { f: '[N; M] = [A B; B D] [ε⁰; κ],   ε(z) = ε⁰ + zκ' },
        'The strain at every ply is rotated into the ply axes, the ply stresses follow from Q, and a failure criterion gives the strength ratio R, the factor by which the load can grow before the ply fails.',
        S.crit === 'tw' ? { f: 'F₁σ₁ + F₂σ₂ + F₁₁σ₁² + F₂₂σ₂² + F₆₆τ₁₂² + 2F₁₂σ₁σ₂ = 1' } : { f: 'σ₁ < Xₜ or X꜀,  σ₂ < Yₜ or Y꜀,  |τ₁₂| < S' },
        'After a ply cracks in the matrix its transverse and shear stiffness are set close to zero (ply discount) and the load is raised again, until fibres break.'],
      procedure: ['Open the Composites Lab at vyadhaerospace.online/composites-lab.html.', `Choose ${mat} and enter the layup ${S.txt}.`, `Choose ${lname} and the ${S.crit === 'tw' ? 'Tsai-Wu' : 'maximum stress'} criterion.`, 'Record the ply properties, the A, B and D matrices and the effective constants.', 'Run the test and record the load at each ply failure.'],
      observations: [{ caption: 'Ply properties', head: ['Property', 'Value'], widths: [2, 1.2], left: [0], rows: [['E₁, E₂, G₁₂', `${n(m.E1 / 1000, 1)}, ${n(m.E2 / 1000, 2)}, ${n(m.G12 / 1000, 2)} GPa`], ['ν₁₂', n(m.v12, 2)], ['Xₜ, X꜀', `${n(m.Xt, 0)}, ${n(m.Xc, 0)} MPa`], ['Yₜ, Y꜀, S', `${n(m.Yt, 0)}, ${n(m.Yc, 0)}, ${n(m.S, 0)} MPa`], ['Ply thickness', n(m.t, 3) + ' mm']] },
        { caption: 'Laminate stiffness', head: ['Matrix', 'Row 1', 'Row 2', 'Row 3'], widths: [0.8, 1.4, 1.4, 1.4], left: [0], rows: [['A (N/mm)', ...L.A.map(r => r.map(v => g3(v)).join(', '))], ['B (N)', ...L.B.map(r => r.map(v => g3(Math.abs(v) < 1e-6 ? 0 : v)).join(', '))], ['D (N·mm)', ...L.D.map(r => r.map(v => g3(v)).join(', '))]] },
        { caption: 'Ply stresses at the applied load', head: ['Ply', 'θ', 'σ₁ (MPa)', 'σ₂ (MPa)', 'τ₁₂ (MPa)', 'R'], rows: R.plies.map((pp, k) => { const w = pp[0].R < pp[1].R ? pp[0] : pp[1]; return [k + 1, P.plies[k] + '°', n(w.s12[0], 1), n(w.s12[1], 1), n(w.s12[2], 1), n(Math.min(w.R, 999), 2)]; }) },
        { caption: 'Failure sequence', head: ['Step', 'Load', 'Ply', 'Mode'], rows: pr.events.map((ev, i) => [i + 1, `${n(Math.abs(ev.value), isM() ? 1 : 0)} ${unit()}`, `${ev.ply + 1} (${ev.angle}°)`, ev.mode]) }],
      figures: [...(snap ? [{ src: snap, fmt: 'JPEG', w: 1600, h: 800, caption: 'The laminate in the lab', maxW: 170 }] : []), fig('sc', isM() ? 'Moment against curvature with ply failures' : 'Stress against strain with ply failures', 130), fig('tc', 'Ply stresses through the thickness', 130), fig('pc', 'In-plane stiffness Eₓ against direction', 100)],
      calc: [`Laminate thickness h = ${P.plies.length} × ${n(m.t, 3)} = ${n(L.h, 3)} mm.`, `Q₁₁ = ${n(C.Qmat(m).Q11, 0)} MPa, Q₂₂ = ${n(C.Qmat(m).Q22, 0)} MPa, Q₁₂ = ${n(C.Qmat(m).Q12, 0)} MPa, Q₆₆ = ${n(m.G12, 0)} MPa.`,
        `A₁₁ = ${g3(L.A[0][0])} N/mm, A₂₂ = ${g3(L.A[1][1])} N/mm, A₁₂ = ${g3(L.A[0][1])} N/mm, A₆₆ = ${g3(L.A[2][2])} N/mm.`,
        `Eₓ = 1/(h a₁₁) = ${n(e.Ex / 1000, 2)} GPa, E_y = ${n(e.Ey / 1000, 2)} GPa, Gₓᵧ = ${n(e.Gxy / 1000, 2)} GPa, νₓᵧ = ${n(e.vxy, 3)}.`,
        pr.first ? `First ply failure: ply ${pr.first.ply + 1} (${pr.first.angle}°) in ${pr.first.mode} at ${n(Math.abs(pr.first.value), isM() ? 1 : 0)} ${unit()}.` : 'No ply failure found.',
        pr.final ? `Final failure: ${pr.final.mode === 'fibre' ? 'fibre fracture' : pr.final.mode} in ply ${pr.final.ply + 1} (${pr.final.angle}°) at ${n(Math.abs(pr.final.value), isM() ? 1 : 0)} ${unit()}.` : ''].filter(Boolean),
      result: [`Eₓ = ${n(e.Ex / 1000, 2)} GPa, E_y = ${n(e.Ey / 1000, 2)} GPa, Gₓᵧ = ${n(e.Gxy / 1000, 2)} GPa, νₓᵧ = ${n(e.vxy, 3)}.`, pr.first ? `First ply failure at ${n(Math.abs(pr.first.value), isM() ? 1 : 0)} ${unit()}; final failure at ${pr.final ? n(Math.abs(pr.final.value), isM() ? 1 : 0) : '–'} ${unit()}.` : ''].filter(Boolean),
      conclusion: [`The ${L.flags.symmetric ? 'symmetric' : 'unsymmetric'} laminate ${L.flags.symmetric ? 'has B = 0, so in-plane loads cause no bending' : 'has B ≠ 0, so an in-plane load also bends and twists it'}.`, pr.events.length > 1 ? `Damage starts well before final failure: the first ply cracks at ${n(Math.abs(pr.first.value) / Math.abs(pr.final.value) * 100, 0)}% of the final load, which is why designers often limit working loads to first ply failure.` : 'The laminate fails at the first ply failure.'],
      errors: ['Classical lamination theory assumes thin plies in plane stress, perfect bonding and straight normals; it ignores interlaminar stresses at free edges.', 'Ply properties are typical values; real values depend on fibre volume fraction, cure and environment.', 'Ply discount sets cracked-ply stiffness to near zero at once; real cracking is gradual.'],
      viva: [['Why are most aerospace laminates symmetric?', 'A symmetric layup has B = 0, so in-plane loads and curing shrinkage do not bend or twist the panel.'], ['What does a balanced laminate avoid?', 'With equal +θ and −θ plies, A₁₆ and A₂₆ vanish, so a pull along x does not cause in-plane shear distortion.'], ['Why does a 90° ply crack first in a cross-ply under tension?', 'It is loaded across its fibres, where the strength Yₜ is only a few per cent of Xₜ, so its matrix cracks at a much lower strain.'], ['What is a quasi-isotropic laminate?', 'A layup such as [0/±45/90]s whose in-plane stiffness is the same in every direction, although its bending stiffness is not.']] };
  };
  run(true);
})();
