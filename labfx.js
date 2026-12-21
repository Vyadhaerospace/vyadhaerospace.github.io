/* Vyadh labs: full screen, zoom and game mode, shared by every lab page.
   Loaded in <head> so it can note which canvases are WebGL (zoom them through their orbit controls) and which are
   2D (zoom them by scaling). Game mode puts the lab in full screen with missions, XP and levels. */
(function () {
  'use strict';
  var gc = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (t, o) { var c = gc.call(this, t, o); if (c && !this.__vt) this.__vt = String(t); return c; };
  var PAGE = location.pathname.split('/').pop() || 'index.html', RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var st, box, target, z2 = 1, fsOn = false, gameOn = false, M = [], mi = 0, poll = 0, flags = {}, ui = {};
  var ICON = {
    zin: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21M10.5 7.5v6M7.5 10.5h6"/></svg>',
    zout: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21M7.5 10.5h6"/></svg>',
    fs: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
    fsx: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/></svg>',
    game: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8h12a4 4 0 0 1 3.9 4.9l-1 4.3a2.4 2.4 0 0 1-4.1 1.1L14.6 16H9.4l-2.2 2.3a2.4 2.4 0 0 1-4.1-1.1l-1-4.3A4 4 0 0 1 6 8z"/><path d="M8 11v3M6.5 12.5h3M15.5 12h.01M17.5 13.5h.01"/></svg>'
  };
  var CSS = '.lfx-ctl{position:absolute;right:10px;top:50%;transform:translateY(-50%);display:flex;flex-direction:column;gap:6px;z-index:6}' +
    '.lfx-ctl button{width:38px;height:38px;display:grid;place-items:center;border-radius:10px;border:1px solid rgba(232,163,61,0.35);background:rgba(10,12,14,0.897);color:#E9E8E6;cursor:pointer;backdrop-filter:blur(6px);transition:background .2s,transform .15s}' +
    '.lfx-ctl button:hover{background:rgba(10,12,14,1)}.lfx-ctl button:active{transform:scale(.94)}.lfx-ctl button:focus-visible{outline:2px solid #7DE3C3;outline-offset:2px}.lfx-ctl .lfx-g{background:rgba(245,166,35,0.92);color:#1A1408;border-color:transparent}.lfx-ctl .lfx-g:hover{background:#FFC25C}' +
    '.lfx-fs{background:#20252B!important;overflow:auto!important;padding:12px!important;margin:0!important;max-width:none!important;width:100%!important;box-sizing:border-box!important}' +
    '.lfx-fs.lfx-fake{position:fixed!important;inset:0!important;z-index:9990!important;height:100%!important}' +
    '.lfx-fs.lab{grid-template-columns:330px minmax(0,1fr)!important;align-items:start!important}' +
    '.lfx-fs>aside,.lfx-fs>.panel{position:sticky;top:0;max-height:calc(100vh - 24px);overflow:auto}' +
    '.lfx-fs canvas.lfx-big{height:calc(100vh - 150px)!important;width:100%!important;object-fit:contain;touch-action:none!important}' +
    '.lfx-on .lfx-fs .stage{border-radius:12px}.lfx-hint.on{display:block}' +
    '@media (max-width:900px){.lfx-fs.lab{grid-template-columns:minmax(0,1fr)!important}.lfx-fs.lab>section{order:-1}.lfx-fs>aside,.lfx-fs>.panel{position:static;max-height:none}.lfx-fs canvas.lfx-big{height:calc(100vh - 230px)!important}.lfx-fs{padding:6px!important}}' +
    '.lfx-bar{grid-column:1/-1;border-radius:12px;margin-bottom:8px;display:none;align-items:center;gap:12px;flex-wrap:wrap;padding:9px 14px;background:linear-gradient(90deg,#2F3338,#40454C);color:#F1F0EE;font-size:14px;border-bottom:1px solid #464B53}' +
    '.lfx-game .lfx-bar{display:flex}.lfx-bar .m{flex:1 1 260px;min-width:0}.lfx-bar .m b{font-weight:600;color:#FFD27A;margin-right:6px}.lfx-bar .m span{color:#E9E8E6}' +
    '.lfx-bar .x{display:flex;gap:8px;align-items:center;font-size:13px;color:#BBB7B0}.lfx-bar .x em{font-style:normal;color:#FFD27A;font-weight:600}' +
    '.lfx-bar button{font:inherit;font-size:12.5px;color:#E9E8E6;background:rgba(10,12,14,0.69);border:1px solid #E8A33D;border-radius:8px;padding:5px 10px;cursor:pointer}.lfx-bar button:hover{border-color:#343A42}' +
    '.lfx-dots{display:flex;gap:4px}.lfx-dots i{width:9px;height:9px;border-radius:50%;background:#464B53}.lfx-dots i.d{background:#7FB5A3}.lfx-dots i.c{background:#FFD27A}' +
    '.lfx-hint{grid-column:1/-1;border-radius:10px;margin:-4px 0 8px;display:none;padding:8px 14px;background:#23262A;color:#D6D4CF;font-size:13px;border-bottom:1px solid #3C4148}.lfx-hint.on{display:block}' +
    '.lfx-win{position:absolute;left:50%;top:42%;transform:translate(-50%,-50%) scale(.9);background:rgba(10,12,14,1);color:#FFFFFF;border:1px solid #FFD27A;border-radius:16px;padding:18px 26px;text-align:center;z-index:8;opacity:0;pointer-events:none;transition:opacity .3s,transform .3s;max-width:86%}' +
    '.lfx-win.on{opacity:1;transform:translate(-50%,-50%) scale(1)}.lfx-win b{display:block;font-size:22px;font-weight:600;color:#FFD27A}.lfx-win span{display:block;font-size:14px;color:#E9E8E6;margin-top:4px}' +
    '.lfx-conf{position:absolute;inset:0;pointer-events:none;z-index:7}' +
    '@media (prefers-reduced-motion:reduce){.lfx-win,.lfx-ctl button{transition:none}}';

  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function bigCanvas(root) { var best = null, a = 0; root.querySelectorAll('canvas').forEach(function (c) { var r = c.getBoundingClientRect(), ar = r.width * r.height; if (ar > a) { a = ar; best = c; } }); return best; }
  function canvases() { return [].slice.call(box.querySelectorAll('canvas')).filter(function (c) { return !c.hidden && c.offsetParent !== null && !c.classList.contains('lfx-conf'); }); }
  function main3d() { return canvases().find(function (c) { return /webgl/.test(c.__vt || ''); }); }
  /* a page can hold more than one stage (marked data-lfx-stage); each gets its own controls, and every action first
     switches the shared state to the stage it came from. Stages in a hidden tab are set up when LabFX.scan() runs. */
  var KEY = PAGE, once = false;
  function use(S) { st = S.st; box = S.box; target = S.target; ui = S.ui; KEY = S.key; }
  function init() {
    var marked = [].slice.call(document.querySelectorAll('[data-lfx-stage]'));
    window.LabFX = { scan: init };
    if (marked.length) { marked.forEach(function (m) { if (!m.__lfx && m.offsetParent !== null) setup(m, m.getAttribute('data-lfx-page') || PAGE); }); return; }
    if (st) return;
    var s0 = document.querySelector('#stageWrap, .stage, #stage');
    if (!s0) { var c = bigCanvas(document.querySelector('main') || document.body); if (!c || c.getBoundingClientRect().width < 280) return; s0 = c.parentElement; }
    setup(s0, PAGE);
  }
  function setup(s0, key) {
    st = s0; ui = {}; KEY = key;
    var bc = bigCanvas(st); if (!bc) return;
    box = st.querySelector('.cv') || bc.parentElement;
    target = null; for (var e = st.parentElement; e && e !== document.body && e.tagName !== 'MAIN'; e = e.parentElement) if (e.querySelector(':scope > aside, :scope > .panel')) { target = e; break; }
    if (!target) { target = el('div', 'lfx-wrap'); st.parentNode.insertBefore(target, st); target.appendChild(st); }
    if (!once) { var s = el('style'); s.textContent = CSS; document.head.appendChild(s); }
    if (getComputedStyle(box).position === 'static') box.style.position = 'relative';
    var ctl = el('div', 'lfx-ctl'); ctl.setAttribute('role', 'group'); ctl.setAttribute('aria-label', 'View controls');
    ctl.innerHTML = '<button type="button" data-a="in" aria-label="Zoom in" title="Zoom in">' + ICON.zin + '</button><button type="button" data-a="out" aria-label="Zoom out" title="Zoom out">' + ICON.zout + '</button>' +
      '<button type="button" data-a="fs" aria-label="Full screen" title="Full screen">' + ICON.fs + '</button><button type="button" class="lfx-g" data-a="game" aria-label="Game mode: missions and XP" title="Game mode: missions and XP">' + ICON.game + '</button>';
    box.appendChild(ctl); ui.ctl = ctl;
    var S = { st: st, box: box, target: target, ui: ui, key: KEY }; st.__lfx = S;
    ctl.addEventListener('click', function (ev) { var b = ev.target.closest('button'); if (!b) return; var a = b.dataset.a; if (fsOn && st !== S.st) return; use(S);
      if (a === 'in' || a === 'out') { zoom(a === 'in' ? 1 : -1); flags.zoom = true; }
      if (a === 'fs') fsOn ? exitFS() : enterFS();
      if (a === 'game') gameOn ? stopGame() : startGame(); });
    /* in full screen the wheel zooms without ctrl; pinch works through touch-action: none */
    target.addEventListener('wheel', function (ev) {
      if (!fsOn || st !== S.st || !ev.isTrusted || ev.ctrlKey || !(ev.target instanceof HTMLCanvasElement) || !box.contains(ev.target)) return;
      ev.preventDefault(); ev.stopImmediatePropagation(); flags.zoom = true;
      if (/webgl/.test(ev.target.__vt || '')) ev.target.dispatchEvent(new WheelEvent('wheel', { deltaY: ev.deltaY * (ev.deltaMode ? 3.3 : 0.1), deltaMode: 0, ctrlKey: true, clientX: ev.clientX, clientY: ev.clientY, bubbles: true, cancelable: true }));
      else { z2 = Math.max(1, Math.min(4, z2 * (ev.deltaY < 0 ? 1.1 : 0.91))); apply2d(); }
    }, { capture: true, passive: false });
    var down = null, bx = box; bx.addEventListener('pointerdown', function (ev) { if (ev.target instanceof HTMLCanvasElement) down = [ev.clientX, ev.clientY]; });
    addEventListener('pointerup', function () { down = null; });
    bx.addEventListener('pointermove', function (ev) { if (down && Math.hypot(ev.clientX - down[0], ev.clientY - down[1]) > 50) flags.rotate = true; });
    if (!once) {
    document.addEventListener('input', function () { flags.change = true; }, true); document.addEventListener('change', function () { flags.change = true; }, true); document.addEventListener('click', function (ev) { if (ev.target.closest('aside button, .panel button, .seg button, .tb button')) flags.change = true; }, true);
    document.addEventListener('click', function (ev) { if (ev.target.closest('[data-try]')) flags.tried = true; }, true);
    document.addEventListener('fullscreenchange', function () { if (!document.fullscreenElement && fsOn && !target.classList.contains('lfx-fake')) exitFS(true); });
    addEventListener('keydown', function (ev) { if (ev.key === 'Escape' && fsOn && target.classList.contains('lfx-fake')) exitFS(); });
    }
    once = true;
    /* game strip and the win banner */
    ui.bar = el('div', 'lfx-bar'); ui.bar.setAttribute('role', 'status'); ui.hint = el('div', 'lfx-hint'); target.insertBefore(ui.hint, target.firstChild); target.insertBefore(ui.bar, target.firstChild);
    ui.win = el('div', 'lfx-win'); box.appendChild(ui.win);
  }
  function zoom(dir) {
    var c = main3d();
    if (c) { var r = c.getBoundingClientRect(), n = 0; (function step() { c.dispatchEvent(new WheelEvent('wheel', { deltaY: -dir * 14, deltaMode: 0, ctrlKey: true, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, bubbles: true, cancelable: true })); if (++n < (RM ? 1 : 6)) requestAnimationFrame(step); })(); }
    else { z2 = Math.max(1, Math.min(4, z2 * (dir > 0 ? 1.25 : 0.8))); apply2d(); }
  }
  function apply2d() { if (getComputedStyle(box).overflow !== 'hidden') box.style.overflow = 'hidden'; canvases().forEach(function (c) { if (/webgl/.test(c.__vt || '')) return; c.style.transformOrigin = '50% 50%'; c.style.transform = z2 > 1.001 ? 'scale(' + z2.toFixed(3) + ')' : ''; }); }
  function fire() { var f = function () { dispatchEvent(new Event('resize')); dispatchEvent(new Event('labfs')); }; requestAnimationFrame(f); setTimeout(f, 300); }
  function markBig() { var w = box.clientWidth; canvases().forEach(function (c) { if (c.getBoundingClientRect().width >= w * 0.55) c.classList.add('lfx-big'); }); }
  function enterFS() {
    fsOn = true; target.classList.add('lfx-fs'); document.documentElement.classList.add('lfx-on'); markBig();
    var ios = /iP(hone|od)/.test(navigator.userAgent), p = !ios && target.requestFullscreen ? target.requestFullscreen({ navigationUI: 'hide' }) : null;
    var fake = function () { target.classList.add('lfx-fake'); document.body.style.overflow = 'hidden'; fire(); };
    if (p && p.then) p.then(fire, fake); else fake();
    setIcon(true);
  }
  function exitFS(fromEvent) {
    fsOn = false; if (!fromEvent && document.fullscreenElement) document.exitFullscreen().catch(function () {});
    target.classList.remove('lfx-fs', 'lfx-fake'); document.documentElement.classList.remove('lfx-on'); document.body.style.overflow = '';
    [].slice.call(target.querySelectorAll('canvas.lfx-big')).forEach(function (c) { c.classList.remove('lfx-big'); });
    if (gameOn) stopGame(true); setIcon(false); fire(); st.scrollIntoView({ block: 'start' }); scrollBy(0, -80);
  }
  function setIcon(on) { var b = ui.ctl.querySelector('[data-a="fs"]'); b.innerHTML = on ? ICON.fsx : ICON.fs; b.setAttribute('aria-label', on ? 'Exit full screen' : 'Full screen'); b.title = on ? 'Exit full screen (Esc)' : 'Full screen'; }

  /* ---------- game mode ---------- */
  var LEVELS = ['Trainee', 'Junior engineer', 'Engineer', 'Senior engineer', 'Lead engineer', 'Chief engineer', 'Chief scientist'];
  function store() { try { return JSON.parse(localStorage.getItem('vyadh_game')) || { xp: 0, done: {} }; } catch (e) { return { xp: 0, done: {} }; } }
  function save(g) { try { localStorage.setItem('vyadh_game', JSON.stringify(g)); } catch (e) {} }
  function lvl(xp) { var l = Math.floor(xp / 300); return { n: l + 1, name: LEVELS[Math.min(l, LEVELS.length - 1)], next: (l + 1) * 300 }; }
  function missions() {
    var list = [], has3d = !!main3d();
    if (has3d) list.push({ id: 'rotate', t: 'Look around', g: 'Drag the model to turn it and see it from another side.', h: 'Press on the 3D view and drag. On a phone, use one finger.', c: function () { return flags.rotate; } });
    list.push({ id: 'zoom', t: 'Get closer', g: 'Zoom in on the detail with the magnifier button or your mouse wheel.', h: 'The + button on the right edge of the view, or the wheel in full screen. Pinch on a phone.', c: function () { return flags.zoom; } });
    var spec = (window.LabChallenges && window.LabChallenges.length ? window.LabChallenges : SPEC[KEY]) || [];
    if (!spec.length) spec = [{ id: 'change', t: 'Change the design', g: 'Change any setting in the panel and watch the result update.', h: 'Every slider and button in the panel re-runs the analysis.', c: function () { return flags.change; } },
      { id: 'try', t: 'Run an experiment', g: 'Pick one of the "Things to try" below the lab.', h: 'Leave full screen with Esc, scroll down to Things to try, and press Show me.', c: function () { return flags.tried; } }];
    return list.concat(spec);
  }
  function startGame() { if (!fsOn) enterFS(); gameOn = true; target.classList.add('lfx-game'); M = missions(); var g = store(); mi = M.findIndex(function (m) { return !g.done[KEY + '#' + m.id]; }); if (mi < 0) mi = M.length; flags.rotate = flags.zoom = false; render(); clearInterval(poll); poll = setInterval(check, 400); }
  function stopGame(keepFS) { gameOn = false; target.classList.remove('lfx-game'); ui.hint.classList.remove('on'); clearInterval(poll); if (!keepFS && fsOn) exitFS(); }
  function render() {
    var g = store(), L = lvl(g.xp), dots = M.map(function (m, i) { return '<i class="' + (g.done[KEY + '#' + m.id] ? 'd' : i === mi ? 'c' : '') + '"></i>'; }).join('');
    var m = M[mi], txt = m ? '<b>Mission ' + (mi + 1) + ' of ' + M.length + ': ' + m.t + '</b><span>' + m.g + '</span>' : '<b>Lab mastered</b><span>Every mission here is done. Try another lab to keep levelling up.</span>';
    ui.bar.innerHTML = '<div class="m">' + txt + '</div><div class="lfx-dots" aria-hidden="true">' + dots + '</div><div class="x"><em>★ ' + g.xp + ' XP</em> Level ' + L.n + ', ' + L.name + '</div>' +
      (m ? '<button type="button" data-g="hint">Hint</button><button type="button" data-g="skip">Skip</button>' : '<button type="button" data-g="reset">Play again</button>') + '<button type="button" data-g="quit">Exit game</button>';
    ui.hint.textContent = m ? m.h : ''; ui.hint.classList.remove('on');
    var S0 = st.__lfx; ui.bar.querySelectorAll('button').forEach(function (b) { b.onclick = function () { if (S0) use(S0); var a = b.dataset.g; if (a === 'hint') ui.hint.classList.toggle('on'); if (a === 'skip') { mi = next(mi); render(); } if (a === 'quit') stopGame(); if (a === 'reset') { var s = store(); M.forEach(function (x) { delete s.done[KEY + '#' + x.id]; }); save(s); mi = 0; flags = {}; render(); } }; });
  }
  function next(i) { var g = store(); for (var k = 1; k <= M.length; k++) { var j = (i + k) % M.length; if (!g.done[KEY + '#' + M[j].id]) return j; } return M.length; }
  function check() {
    var m = M[mi]; if (!m) return; var ok = false; try { ok = !!m.c(); } catch (e) { ok = false; }
    if (!ok) return; var g = store(), key = KEY + '#' + m.id; if (!g.done[key]) { g.done[key] = 1; g.xp += 100; save(g); }
    var L0 = lvl(g.xp - 100), L1 = lvl(g.xp); ui.win.innerHTML = '<b>Mission complete</b><span>' + m.t + ': +100 XP</span>' + (L1.n > L0.n ? '<span>Level up: ' + L1.name + '</span>' : ''); ui.win.classList.add('on'); confetti();
    mi = next(mi); render(); setTimeout(function () { ui.win.classList.remove('on'); }, 2400);
  }
  function confetti() {
    if (RM) return; var c = el('canvas', 'lfx-conf'), r = box.getBoundingClientRect(); c.width = r.width; c.height = r.height; box.appendChild(c); var g = c.getContext('2d'), P = [], cols = ['#FFD27A', '#7DE3C3', '#7DB8F0', '#FF9F5B', '#fff'];
    for (var i = 0; i < 110; i++) P.push({ x: r.width / 2, y: r.height * 0.42, vx: (Math.random() - 0.5) * 9, vy: -Math.random() * 9 - 2, a: Math.random() * 6, s: 4 + Math.random() * 5, c: cols[i % 5] });
    var t0 = performance.now(); (function f(t) { var dt = 1; g.clearRect(0, 0, c.width, c.height); P.forEach(function (p) { p.vy += 0.25 * dt; p.x += p.vx; p.y += p.vy; p.a += 0.2; g.save(); g.translate(p.x, p.y); g.rotate(p.a); g.fillStyle = p.c; g.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); g.restore(); }); if (t - t0 < 1800) requestAnimationFrame(f); else c.remove(); })(t0);
  }

  /* ---------- missions for each lab: they read the state each lab publishes ---------- */
  function V(n) { return window[n] || {}; }
  var SPEC = {
    'jet-engine-simulator.html': [
      { id: 'ab80', t: 'Light the afterburner', g: 'Make at least 80 kN of thrust with the afterburner on.', h: 'Start from the afterburning preset, raise the air mass flow or the afterburner temperature Tt7.', c: function () { var J = V('JetView'); return J.ok && J.I.ab && J.R.F >= 80000; } },
      { id: 'tsfc', t: 'Fuel saver', g: 'Bring the fuel consumption (TSFC) below 16 mg/N·s.', h: 'A high bypass ratio and a high overall pressure ratio are what airliners use.', c: function () { var J = V('JetView'); return J.ok && J.R.TSFC > 0 && J.R.TSFC < 16; } },
      { id: 'bpr', t: 'Airliner fan', g: 'Design a turbofan with a bypass ratio of 8 or more that still makes thrust.', h: 'Raise the bypass ratio slider; keep the fan pressure ratio around 1.4 to 1.7.', c: function () { var J = V('JetView'); return J.ok && J.I.bpr >= 8 && J.R.F > 0; } },
      { id: 'm2', t: 'Go supersonic', g: 'Fly at Mach 2 or faster with a convergent-divergent nozzle.', h: 'Set flight Mach to 2 and choose the con-di nozzle.', c: function () { var J = V('JetView'); return J.ok && J.I.M0 >= 2 && J.I.noz === 'cd' && J.R.F > 0; } },
      { id: 'hot', t: 'Hot section', g: 'Run the turbine inlet at 1800 K or hotter.', h: 'The turbine inlet temperature Tt4 sets how much work the core can make.', c: function () { var J = V('JetView'); return J.ok && J.I.Tt4 >= 1800; } }],
    'composites-lab.html': [
      { id: 'qi', t: 'Same in every direction', g: 'Make a quasi-isotropic laminate: the stiffness plot becomes a circle.', h: 'Try [0/±45/90]s.', c: function () { var C = V('CompView'); return C.P && C.P.L && C.P.L.flags && C.P.L.flags.quasiIso; } },
      { id: 'unsym', t: 'Warp it', g: 'Make an unsymmetric layup, so stretching also bends it.', h: 'Put all the 0° plies on one side, for example [0/0/90/90].', c: function () { var C = V('CompView'); return C.P && C.P.L && C.P.L.flags && C.P.L.flags.symmetric === false; } },
      { id: 'mat', t: 'Change the fibre', g: 'Switch the ply material to glass or Kevlar.', h: 'The material buttons are at the top of the panel.', c: function () { var C = V('CompView'); return C.S && C.S.mat && C.S.mat !== 'im7' && C.S.mat !== 't300'; } },
      { id: 'break', t: 'Break the coupon', g: 'Take the load past final failure.', h: 'Drag the load slider above 100%, or press Run the test.', c: function () { var C = V('CompView'); return C.S && C.S.u >= 1; } }],
    'heat-transfer-lab.html': [
      { id: 'q250', t: 'Cool a gaming CPU', g: 'Make the heat sink remove 250 W or more.', h: 'More fins, longer fins, copper, or a stronger fan (higher h).', c: function () { var H = V('HeatView'); return H.S && H.S.mode === 'fin' && H.R && H.R.sk && H.R.sk.q >= 250; } },
      { id: 'eta90', t: 'Efficient fins', g: 'Get the fin efficiency to 90% or more while removing at least 100 W.', h: 'Short, thick fins of a good conductor are efficient. Then add more of them.', c: function () { var H = V('HeatView'); return H.S && H.S.mode === 'fin' && H.R.r.eta >= 0.9 && H.R.sk.q >= 100; } },
      { id: 'rth', t: 'Low resistance', g: 'Bring the thermal resistance below 0.2 K/W.', h: 'Resistance falls with more surface and higher h.', c: function () { var H = V('HeatView'); return H.S && H.S.mode === 'fin' && H.R.sk.Rth < 0.2; } },
      { id: 'eps', t: 'Effective exchanger', g: 'Switch to the heat exchanger and reach 85% effectiveness.', h: 'Counterflow, a longer tube, or a higher U all raise NTU.', c: function () { var H = V('HeatView'); return H.S && H.S.mode === 'hx' && H.R.r.eps >= 0.85; } },
      { id: 'cross', t: 'Temperature cross', g: 'Get the cold water out hotter than the hot oil leaves.', h: 'Counterflow, a long tube, and less cold flow than hot.', c: function () { var H = V('HeatView'); return H.S && H.S.mode === 'hx' && H.R.r.Tco > H.R.r.Tho; } }],
    'vibration-lab.html': [
      { id: 'res', t: 'Find resonance', g: 'Drive the rig within 3% of its natural frequency.', h: 'Choose Force, then set the excitation frequency equal to fₙ, or press Sweep.', c: function () { var Q = V('VibView'); return Q.S && Q.S.mode !== 'free' && Math.abs(Q.R.r - 1) < 0.03; } },
      { id: 'mag20', t: 'Make it ring', g: 'Push the magnification above 20 with a harmonic force.', h: 'At resonance the magnification is about 1/(2ζ): lower the damping.', c: function () { var Q = V('VibView'); return Q.S && Q.S.mode === 'force' && !Q.R.p.abs.on && Q.R.X * Q.S.k / Q.S.F0 >= 20; } },
      { id: 'tame', t: 'Tame the resonance', g: 'At resonance (r within 5% of 1), keep the amplitude below 2 mm.', h: 'More damping, a stiffer spring, or a tuned absorber.', c: function () { var Q = V('VibView'); return Q.S && Q.S.mode !== 'free' && Math.abs(Q.R.r - 1) < 0.05 && Q.R.X < 0.002; } },
      { id: 'iso', t: 'Isolate the floor', g: 'With base excitation, let less than 20% of the motion through.', h: 'Isolation needs r well above √2: a soft spring or a faster shake.', c: function () { var Q = V('VibView'); return Q.S && Q.S.mode === 'base' && Q.R.X / Q.R.p.Y < 0.2; } },
      { id: 'abs', t: 'Absorber at work', g: 'Use a tuned absorber to cut the amplitude at resonance by 90%.', h: 'Tick the absorber, keep its tuning at 1 and its damping low, and drive at fₙ.', c: function () { var Q = V('VibView'); return Q.S && Q.R.p.abs.on && Math.abs(Q.R.r - 1) < 0.05 && Q.R.st && Q.R.X < 0.1 * Q.R.st.X; } },
      { id: 'crit', t: 'Critical damping', g: 'Release the mass with ζ = 1.', h: 'Choose Free and set the damping ratio to 1.000.', c: function () { var Q = V('VibView'); return Q.S && Q.S.mode === 'free' && Math.abs(Q.S.zeta - 1) < 0.011; } }],
    'aerodynamics-lab.html': [
      { id: 'read', t: 'First reading', g: 'Start the tunnel and take a full set of readings.', h: 'Set the fan in the panel, then press Take reading above the test section.', c: function () { var A = V('AeroLabView'), S = A.S; return !!(S && S.runs && Object.keys(S.runs).some(function (k) { return S.runs[k].length; })); } },
      { id: 'cyl', t: 'Flow round a cylinder', g: 'Choose the circular cylinder and take readings at three fan settings.', h: 'Experiment 2, then Take reading at three different fan frequencies.', c: function () { var S = V('AeroLabView').S; return !!(S && S.exp === 'cyl' && S.runs.cyl.length >= 3); } },
      { id: 'stall', t: 'Stall the airfoil', g: 'In the NACA 0012 experiment, take a reading at 14 degrees or more.', h: 'Experiment 3, raise the angle in the panel to 14 degrees, then Take reading.', c: function () { var S = V('AeroLabView').S; return !!(S && S.runs.af0.some(function (r) { return (r.a || 0) >= 14; })); } },
      { id: 'solve', t: 'Work it out', g: 'Answer every question in Work it out correctly.', h: 'Leave full screen with Esc. Type each value from your own readings, then press Check my answers.', c: function () { var q = document.querySelectorAll('#ask .m'), ok = document.querySelectorAll('#ask .m.ok'); return q.length > 0 && ok.length === q.length; } }],
    'wind-tunnel.html': [
      { id: 'stall', t: 'Stall the wing', g: 'Raise the angle of attack until the flow separates and the lift falls.', h: 'Push the angle past the maximum lift shown in the results; watch the orange separated region grow.', c: function () { var W = V('WTView'); return W.V && W.V.f < 0.8; } },
      { id: 'ld', t: 'Glider wing', g: 'Find a setting with a lift-to-drag ratio above 100.', h: 'A cambered section such as NACA 4412 at a moderate angle and a higher Reynolds number (more speed or a longer chord).', c: function () { var W = V('WTView'); return W.cd > 0 && W.cl / W.cd > 100; } },
      { id: 'zl', t: 'Zero lift', g: 'Find the negative angle where a cambered airfoil makes no lift.', h: 'Choose NACA 2412 or 4412 and lower the angle until C_l is close to zero.', c: function () { var W = V('WTView'); return W.code && W.code[0] !== '0' && W.a < 0 && Math.abs(W.cl) < 0.02; } },
      { id: 'trip', t: 'Trip the boundary layer', g: 'Fit the trip strip and see the drag rise.', h: 'Boundary layer: Tripped 5%.', c: function () { var W = V('WTView'); return W.trip; } },
      { id: 'sweep', t: 'Run a test', g: 'Run a full angle sweep and log the balance.', h: 'Press Run an angle sweep under the settings.', c: function () { var W = V('WTView'); return W.swept; } },
      { id: 'd3', t: 'Inside the tunnel', g: 'Open the 3D tunnel and look at the manometer bank.', h: 'Press 3D tunnel in the view buttons on the tunnel.', c: function () { var W = V('WTView'); return W.show3d; } }],
    'cfd-lab.html': [
      { id: 'conv', t: 'Converge', g: 'Run a solution until the residual falls by a factor of a million.', h: 'Press Run and watch the residual chart.', c: function () { var Q = V('CfdView'); return Q.R && Q.R.d.converged; } },
      { id: 'ghia', t: 'Match the benchmark', g: 'At Re 400, get the primary vortex within 2% of Ghia et al.', h: 'Re 400 on the 65 or 129 grid with the central scheme.', c: function () { var Q = V('CfdView'); return Q.R && Q.S.Re === 400 && Math.abs(Q.R.vx.psi / -0.113909 - 1) < 0.02; } },
      { id: 'diff', t: 'Spot numerical diffusion', g: 'Make the upwind scheme give a vortex at least 10% weaker than Ghia at Re 1000.', h: 'Upwind, Re 1000, coarse grid.', c: function () { var Q = V('CfdView'); return Q.R && Q.S.beta === 0 && Q.S.Re === 1000 && Q.R.vx.psi / -0.117929 < 0.9; } },
      { id: 'fine', t: 'Go fine', g: 'Solve Re 1000 on the 129 × 129 grid.', h: 'It takes about ten seconds: watch the residuals.', c: function () { var Q = V('CfdView'); return Q.R && Q.S.Re === 1000 && Q.S.N === 129 && Q.R.d.converged; } },
      { id: 'pres', t: 'Find the high pressure', g: 'Show the pressure field: where does the lid flow pile up?', h: 'Choose Pressure in the field buttons, then point at the top-right corner.', c: function () { var Q = V('CfdView'); return Q.S && Q.S.field === 'pres'; } },
      { id: 'piv', t: 'Into the lab', g: 'Open the 3D experiment and watch the laser-lit particles.', h: 'Press 3D experiment in the view buttons.', c: function () { var Q = V('CfdView'); return Q.v3; } },
      { id: 'gci', t: 'Prove grid independence', g: 'Run a mesh study with a GCI below 1%.', h: 'Leave full screen, scroll to the mesh study and run it.', c: function () { var Q = V('CfdView'); return Q.gci != null && Q.gci < 0.01; } }]
  };
  var ready = function (f) { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', f); else f(); };
  ready(function () { setTimeout(init, 0); });
})();
