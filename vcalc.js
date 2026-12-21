/* Vyadh virtual scientific calculator, laid out like the on-screen calculator of computer-based exams.
   VCalc.open() shows it as a floating, draggable window; VCalc.mount(el) puts it inside a page. */
(function () {
  var KEYS = [
    ['sinh', 'f:sinh('], ['cosh', 'f:cosh('], ['tanh', 'f:tanh('], ['MC', 'mc'], ['MR', 'mr'], ['MS', 'ms'], ['M+', 'm+'],
    ['sin\u207b\u00b9', 'f:asin('], ['cos\u207b\u00b9', 'f:acos('], ['tan\u207b\u00b9', 'f:atan('], ['(', 't:('], [')', 't:)'], ['\u2190', 'bs'], ['C', 'clr'],
    ['sin', 'f:sin('], ['cos', 'f:cos('], ['tan', 'f:tan('], ['7', 'n:7'], ['8', 'n:8'], ['9', 'n:9'], ['\u00f7', 'o:/'],
    ['ln', 'f:ln('], ['log', 'f:log('], ['10\u02e3', 'f:10^('], ['4', 'n:4'], ['5', 'n:5'], ['6', 'n:6'], ['\u00d7', 'o:*'],
    ['e\u02e3', 'f:e^('], ['x\u00b2', 't:^2'], ['\u221a', 'f:sqrt('], ['1', 'n:1'], ['2', 'n:2'], ['3', 'n:3'], ['\u2212', 'o:-'],
    ['x\u02b8', 'o:^'], ['\u221b', 'f:cbrt('], ['1/x', 'inv'], ['0', 'n:0'], ['.', 'n:.'], ['\u00b1', 'neg'], ['+', 'o:+'],
    ['\u03c0', 'c:\u03c0'], ['e', 'c:e'], ['n!', 't:!'], ['|x|', 'f:abs('], ['mod', 'o: mod '], ['Exp', 'n:E'], ['=', 'eq']
  ];
  var CSS = '.vc{width:356px;max-width:calc(100vw - 16px);background:#252A31;border:1px solid #464C54;border-radius:6px;box-shadow:0 18px 50px -12px rgba(0,0,0,0.5625);font:13px Arial,Helvetica,sans-serif;color:#ECE8E1;user-select:none;-webkit-user-select:none}' +
    '.vc.fl{position:fixed;z-index:200;left:calc(50% - 178px);top:90px}' +
    '.vc-h{display:flex;align-items:center;justify-content:space-between;background:#E8A33D;color:#1A1408;padding:7px 10px;border-radius:5px 5px 0 0;cursor:move;touch-action:none}' +
    '.vc-h b{font-weight:700;font-size:13px}.vc-h button{background:none;border:0;color:#FFFFFF;font-size:20px;line-height:1;cursor:pointer;padding:0 4px}' +
    '.vc-b{padding:10px}.vc-d{background:#1C2026;border:1px solid #464C54;border-radius:3px;padding:6px 8px;margin-bottom:8px;text-align:right;min-height:54px}' +
    '.vc-ex{font-size:13px;color:#B3AEA4;min-height:17px;word-break:break-all;font-family:Consolas,Menlo,monospace}.vc-out{font-size:22px;font-weight:700;margin-top:3px;word-break:break-all;font-family:Consolas,Menlo,monospace}' +
    '.vc-m{display:flex;gap:14px;align-items:center;margin-bottom:8px;font-size:12.5px}.vc-m label{display:flex;gap:4px;align-items:center;cursor:pointer}.vc-m .mem{margin-left:auto;color:#B3AEA4}' +
    '.vc-k{display:grid;grid-template-columns:repeat(7,1fr);gap:4px}' +
    '.vc-k button{font:12.5px Arial,Helvetica,sans-serif;height:32px;border:1px solid #343A42;border-radius:3px;background:linear-gradient(#1C2026,#252A31);color:#ECE8E1;cursor:pointer;padding:0}' +
    '.vc-k button:hover{background:linear-gradient(#1C2026,#2B313A)}.vc-k button:active{background:#C9D5E3}' +
    '.vc-k button.n{font-weight:700;font-size:14px}.vc-k button.eq{background:linear-gradient(#F2C27A,#E8A33D);color:#1A1408;border-color:#E8A33D}.vc-k button.cl{color:#E36A63;font-weight:700}' +
    '.vc-k button:focus-visible,.vc-h button:focus-visible{outline:2px solid #E8A33D;outline-offset:1px}';
  var styled = false;
  function addCss() { if (styled) return; styled = true; var s = document.createElement('style'); s.textContent = CSS; document.head.appendChild(s); }

  /* ---- a small, safe expression parser (no eval) ---- */
  function fact(n) { if (n < 0 || n !== Math.floor(n)) throw 0; if (n > 170) return Infinity; var r = 1; for (var i = 2; i <= n; i++) r *= i; return r; }
  function evaluate(src, deg) {
    var s = src.replace(/\u00d7/g, '*').replace(/\u00f7/g, '/').replace(/\u2212/g, '-'), i = 0;
    var toR = function (x) { return deg ? x * Math.PI / 180 : x; }, frR = function (x) { return deg ? x * 180 / Math.PI : x; };
    var F = { sin: function (x) { return Math.sin(toR(x)); }, cos: function (x) { return Math.cos(toR(x)); }, tan: function (x) { return Math.tan(toR(x)); },
      asin: function (x) { return frR(Math.asin(x)); }, acos: function (x) { return frR(Math.acos(x)); }, atan: function (x) { return frR(Math.atan(x)); },
      sinh: Math.sinh, cosh: Math.cosh, tanh: Math.tanh, ln: Math.log, log: Math.log10, sqrt: Math.sqrt, cbrt: Math.cbrt, abs: Math.abs };
    function ws() { while (s[i] === ' ') i++; }
    function peek(t) { ws(); return s.substr(i, t.length) === t; }
    function expr() { var v = term(); for (;;) { if (peek('+')) { i++; v += term(); } else if (peek('-')) { i++; v -= term(); } else return v; } }
    function term() { var v = unary(); for (;;) { if (peek('*')) { i++; v *= unary(); } else if (peek('/')) { i++; v /= unary(); } else if (peek('mod')) { i += 3; var m = unary(); v = v - m * Math.floor(v / m); } else return v; } }
    function unary() { if (peek('-')) { i++; return -unary(); } if (peek('+')) { i++; return unary(); } return power(); }
    function power() { var b = post(); if (peek('^')) { i++; return Math.pow(b, unary()); } return b; }
    function post() { var v = prim(); while (peek('!')) { i++; v = fact(v); } return v; }
    function prim() {
      ws();
      if (peek('(')) { i++; var v = expr(); if (peek(')')) i++; return v; }
      for (var k in F) if (s.substr(i, k.length + 1) === k + '(') { i += k.length + 1; var a = expr(); if (peek(')')) i++; return F[k](a); }
      if (peek('\u03c0')) { i++; return Math.PI; }
      var m = /^(\d+\.?\d*|\.\d+)(E[-+]?\d+)?/.exec(s.slice(i));
      if (m) { i += m[0].length; return parseFloat(m[0]); }
      if (peek('e')) { i++; return Math.E; }
      throw 0;
    }
    var r = expr(); ws(); if (i < s.length) throw 0; return r;
  }
  function fmt(v) {
    if (!isFinite(v)) return isNaN(v) ? 'Error' : (v > 0 ? 'Infinity' : '-Infinity');
    if (v === 0) return '0';
    var a = Math.abs(v); if (a >= 1e12 || a < 1e-9) return v.toExponential(9).replace(/\.?0+e/, 'e');
    return String(parseFloat(v.toPrecision(12)));
  }

  function build(floating) {
    addCss();
    var el = document.createElement('div'); el.className = 'vc' + (floating ? ' fl' : '');
    el.setAttribute('role', floating ? 'dialog' : 'group'); el.setAttribute('aria-label', 'Scientific calculator');
    el.innerHTML = '<div class="vc-h"><b>Scientific Calculator</b>' + (floating ? '<button type="button" aria-label="Close calculator">\u00d7</button>' : '') + '</div>' +
      '<div class="vc-b"><div class="vc-d"><div class="vc-ex" aria-live="polite"></div><div class="vc-out">0</div></div>' +
      '<div class="vc-m"><label><input type="radio" name="vcam' + Math.random().toString(36).slice(2, 6) + '" value="deg" checked>Deg</label><label><input type="radio" name="vcam" value="rad">Rad</label><span class="mem"></span></div>' +
      '<div class="vc-k"></div></div>';
    var rads = el.querySelectorAll('.vc-m input'); rads[1].name = rads[0].name;
    var ex = el.querySelector('.vc-ex'), out = el.querySelector('.vc-out'), memEl = el.querySelector('.vc-m .mem'), keys = el.querySelector('.vc-k');
    var st = { e: '', done: false, last: 0, mem: 0, deg: true };
    KEYS.forEach(function (k) { var b = document.createElement('button'); b.type = 'button'; b.textContent = k[0]; b.dataset.k = k[1];
      if (/^n:\d$|^n:\.$/.test(k[1])) b.className = 'n'; if (k[1] === 'eq') b.className = 'eq'; if (k[1] === 'clr') b.className = 'cl'; keys.appendChild(b); });
    function show() { ex.textContent = st.e.replace(/\*/g, '\u00d7').replace(/\//g, '\u00f7'); memEl.textContent = st.mem ? 'M = ' + fmt(st.mem) : ''; }
    function calc() { try { return evaluate(st.e, st.deg); } catch (e) { return NaN; } }
    function press(k) {
      var t = k.slice(0, 2), v = k.slice(2);
      if (st.done && (t === 'n:' || t === 'f:' || t === 'c:' || k === 't:(')) { st.e = ''; st.done = false; }
      if (st.done && (t === 'o:' || k === 't:^2' || k === 't:!')) { st.e = fmt(st.last); st.done = false; }
      if (t === 'n:' || t === 'f:' || t === 'c:' || t === 't:') st.e += v;
      else if (t === 'o:') st.e += v;
      else if (k === 'bs') { st.done = false; st.e = st.e.replace(/(sinh\(|cosh\(|tanh\(|asin\(|acos\(|atan\(|sqrt\(|cbrt\(|abs\(|sin\(|cos\(|tan\(|log\(|ln\(|10\^\(|e\^\(| mod |.)$/, ''); }
      else if (k === 'clr') { st.e = ''; st.done = false; out.textContent = '0'; }
      else if (k === 'neg') { st.e = st.e ? '-(' + (st.done ? fmt(st.last) : st.e) + ')' : '-'; st.done = false; }
      else if (k === 'inv') { st.e = '1/(' + (st.done ? fmt(st.last) : st.e || '0') + ')'; st.done = false; var r0 = calc(); out.textContent = fmt(r0); st.last = r0; st.done = true; }
      else if (k === 'eq') { if (!st.e) return; var r = calc(); out.textContent = fmt(r); if (isFinite(r)) st.last = r; st.done = true; }
      else if (k === 'mc') st.mem = 0;
      else if (k === 'mr') { if (st.done) { st.e = ''; st.done = false; } st.e += fmt(st.mem); }
      else if (k === 'ms') st.mem = st.done ? st.last : (isFinite(calc()) ? calc() : st.mem);
      else if (k === 'm+') st.mem += st.done ? st.last : (isFinite(calc()) ? calc() : 0);
      show();
    }
    keys.addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) press(b.dataset.k); });
    rads.forEach(function (r) { r.addEventListener('change', function () { st.deg = rads[0].checked; }); });
    el.addEventListener('keydown', function (e) {
      var m = { Enter: 'eq', '=': 'eq', Backspace: 'bs', Escape: floating ? null : 'clr', '+': 'o:+', '-': 'o:-', '*': 'o:*', '/': 'o:/', '^': 'o:^', '(': 't:(', ')': 't:)', '.': 'n:.', '!': 't:!' };
      if (/^\d$/.test(e.key)) { press('n:' + e.key); e.preventDefault(); } else if (m[e.key]) { press(m[e.key]); e.preventDefault(); }
    });
    el.tabIndex = -1;
    if (floating) {
      var h = el.querySelector('.vc-h'), dx = 0, dy = 0, drag = false;
      h.addEventListener('pointerdown', function (e) { if (e.target.closest('button')) return; drag = true; var r = el.getBoundingClientRect(); dx = e.clientX - r.left; dy = e.clientY - r.top; h.setPointerCapture(e.pointerId); });
      h.addEventListener('pointermove', function (e) { if (!drag) return; el.style.left = Math.max(0, Math.min(innerWidth - 60, e.clientX - dx)) + 'px'; el.style.top = Math.max(0, Math.min(innerHeight - 40, e.clientY - dy)) + 'px'; });
      h.addEventListener('pointerup', function () { drag = false; });
      h.querySelector('button').addEventListener('click', function () { el.hidden = true; });
      el.addEventListener('keydown', function (e) { if (e.key === 'Escape') el.hidden = true; });
    }
    el._press = press;
    el._set = function (expr) { st.e = expr; st.done = false; press('eq'); };
    return el;
  }
  var floatEl = null;
  window.VCalc = {
    evaluate: evaluate,
    open: function () { if (!floatEl) { floatEl = build(true); document.body.appendChild(floatEl); } floatEl.hidden = false; floatEl.focus({ preventScroll: true }); return floatEl; },
    toggle: function () { if (floatEl && !floatEl.hidden) floatEl.hidden = true; else this.open(); },
    close: function () { if (floatEl) floatEl.hidden = true; },
    mount: function (host) { var e = build(false); host.appendChild(e); return e; }
  };
})();
