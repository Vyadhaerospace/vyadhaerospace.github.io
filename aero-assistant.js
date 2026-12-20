/* Aero Assistant: answers from Vyadh's checked notes and tested simulation code. Runs in the browser. */
(function () {
  'use strict';
  const D = window.AA; if (!D) return;
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const BR = { all: 'All subjects', aero: 'Aerodynamics', prop: 'Propulsion', struct: 'Structures', flight: 'Flight mechanics', space: 'Space', cfd: 'CFD and heat transfer' };
  const START = {
    all: ['Which turbulence model should I use?', 'Python code for a lid-driven cavity', 'What is specific impulse?', 'Euler buckling formula'],
    aero: ['How does a wing produce lift?', 'Normal shock relations', 'Why are wings swept?', 'Code for NACA 2412 coordinates'],
    prop: ['What is specific impulse?', 'Over-expanded nozzle', 'Rocket equation', 'Python code for a rocket nozzle'],
    struct: ['Cantilever deflection formula', 'Euler buckling', 'Rule of mixtures for composites', 'Beam finite element code'],
    flight: ['What is static margin?', 'Phugoid mode', 'Turn radius formula', 'Simulate the phugoid in Python'],
    space: ['Orbital velocity at 400 km', 'Hohmann transfer', 'Sun-synchronous orbit', 'Orbit propagation code'],
    cfd: ['What y+ should I use?', 'Is my CFD solution converged?', 'CFL condition', 'Python code for 1-D heat conduction']
  };
  const STOP = new Set('a an the of and or to in on for is are was what which how why when do does i my me we you it its at by with from be this that can should use using give get show tell about please explain define definition formula equation value'.split(' '));
  const CODEW = /\b(code|python|matlab|script|program|simulat\w*|solver|implement|notebook|colab|numpy)\b/;
  const BLOCK = /(https?:\/\/|www\.|\.com\b|\.in\b|@[a-z0-9_]{3,}|\b\d{10}\b|\+91|\b(sex|sexy|porn|nude|nudes|xxx|fuck|bitch|chutiya|madarchod|bhenchod|randi|gaand|lund|dating|girlfriend|boyfriend)\b)/i;
  let branch = 'all';

  const norm = s => ' ' + String(s).toLowerCase().replace(/[−–]/g, '-').replace(/[^a-z0-9+*\/]+/g, ' ').replace(/\s+/g, ' ').trim() + ' ';
  const stem = w => (w.length > 3 && w.endsWith('s') && !w.endsWith('ss')) ? w.slice(0, -1) : w;
  const toks = s => norm(s).trim().split(' ').filter(w => w && !STOP.has(w)).map(stem);
  function prep(list) {
    list.forEach(e => {
      e._p = e.k.map(norm);
      e._t = new Set(toks(e.t + ' ' + e.k.join(' ')));
    });
  }
  prep(D.kb); prep(D.tpl);
  function score(e, q, qt) {
    let s = 0;
    e._p.forEach(p => { if (q.includes(p)) s += 1 + 2 * p.trim().split(' ').length; });
    qt.forEach(w => { if (e._t.has(w)) s += 1; });
    if (branch !== 'all' && e.b === branch) s *= 1.4;
    return s;
  }
  function rank(list, q) {
    const nq = norm(q), qt = [...new Set(toks(q))];
    return list.map(e => [score(e, nq, qt), e]).filter(x => x[0] > 0).sort((a, b) => b[0] - a[0]);
  }

  // ---------- rendering ----------
  const log = $('aalog');
  function push(html, who) {
    const d = document.createElement('div');
    d.className = 'msg ' + who; d.innerHTML = html;
    log.appendChild(d);
    requestAnimationFrame(() => { d.classList.add('in'); });
    const top = who === 'bot' ? Math.max(0, d.offsetTop - 12) : log.scrollHeight;
    log.scrollTo({ top, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    return d;
  }
  const chip = (txt, act) => `<button type="button" class="chip" data-ask="${esc(act || txt)}">${esc(txt)}</button>`;
  const links = l => l.length ? '<div class="go">' + l.map(([h, t]) => `<a href="${esc(h)}">${esc(t)}</a>`).join('') + '</div>' : '';

  function answer(e, extra) {
    let h = `<p class="tag">${BR[e.b]}</p><h3>${esc(e.t)}</h3><p>${e.a}</p>`;
    if (e.f) h += `<div class="fx">${e.f}</div>`;
    h += links(e.l);
    if (extra) h += extra;
    push(h, 'bot');
  }
  function hl(code) {
    return esc(code).split('\n').map(line => {
      const i = line.indexOf('#');
      if (i < 0) return line;
      const before = line.slice(0, i);
      if ((before.match(/&quot;/g) || []).length % 2) return line;   // # inside a string
      return before + '<span class="cm">' + line.slice(i) + '</span>';
    }).join('\n');
  }
  function render(t, vals) {
    let c = t.code; t.p.forEach(p => { c = c.split('{{' + p.n + '}}').join(vals[p.n]); }); return c;
  }
  function check(p, v) {
    v = String(v).trim();
    if (p.kind === 'sel') return p.opts.includes(v) ? null : 'choose one of the options';
    if (p.kind === 'naca') {
      if (!/^\d{4}$/.test(v)) return 'four digits, for example 2412';
      if (+v[0] > 0 && +v[1] === 0) return 'with camber, the second digit (camber position) cannot be 0';
      if (+v.slice(2) < 1 || +v.slice(2) > 40) return 'thickness (last two digits) between 01 and 40';
      return null;
    }
    if (!/^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(v)) return 'enter a number';
    const x = +v;
    if (p.lo !== null && x < p.lo) return 'at least ' + p.lo;
    if (p.hi !== null && x > p.hi) return 'at most ' + p.hi;
    if (['n', 'ne', 'nx', 'N', 'norb'].includes(p.n) && !Number.isInteger(x)) return 'a whole number';
    if (p.n === 'ne' && x % 2) return 'an even number';
    if (/odd/.test(p.l) && x % 2 === 0) return 'an odd number';
    return null;
  }

  function codeCard(t) {
    const vals = {}; t.p.forEach(p => { vals[p.n] = p.v; });
    const uid = 'c' + Math.random().toString(36).slice(2, 8);
    const fields = t.p.map(p => {
      const id = uid + p.n;
      const inp = p.kind === 'sel'
        ? `<select id="${id}" data-n="${p.n}">${p.opts.map(o => `<option${o === p.v ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select>`
        : `<input id="${id}" data-n="${p.n}" type="text" inputmode="${p.kind === 'naca' ? 'numeric' : 'decimal'}" value="${esc(p.v)}" autocomplete="off">`;
      return `<label for="${id}"><span>${esc(p.l)}${p.u ? ` <em>${esc(p.u)}</em>` : ''}</span>${inp}<small class="er" aria-live="polite"></small></label>`;
    }).join('');
    const d = push(`<p class="tag">${BR[t.b]} · Python code</p><h3>${esc(t.t)}</h3><p>${esc(t.d)}</p>
      <form class="pf" novalidate>${fields}</form>
      <div class="cbar"><span>Python 3 with numpy and matplotlib. Runs as it is in Google Colab.</span><span class="cb"><button type="button" class="b3 cp">Copy code</button><button type="button" class="b3 dl">Download .py</button></span></div>
      <pre class="code"><code></code></pre>
      <details class="out"><summary>What it prints with the default values</summary><pre>${esc(t.out)}</pre></details>`, 'bot');
    const codeEl = d.querySelector('code'), note = d.querySelector('.out summary');
    function upd() {
      let ok = true;
      d.querySelectorAll('[data-n]').forEach(el => {
        const p = t.p.find(q => q.n === el.dataset.n), err = check(p, el.value);
        el.nextElementSibling.textContent = err || ''; el.setAttribute('aria-invalid', err ? 'true' : 'false');
        if (err) ok = false; else vals[p.n] = String(el.value).trim();
      });
      if (!ok) return;
      codeEl.innerHTML = hl(render(t, vals));
      const def = t.p.every(p => vals[p.n] === p.v);
      note.textContent = def ? 'What it prints with these values' : 'What it prints with the default values (yours will differ)';
    }
    d.querySelector('form').addEventListener('input', upd);
    d.querySelector('.cp').onclick = e => {
      const b = e.currentTarget;
      navigator.clipboard.writeText(codeEl.textContent).then(() => { b.textContent = 'Copied'; setTimeout(() => { b.textContent = 'Copy code'; }, 1600); });
    };
    d.querySelector('.dl').onclick = () => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([codeEl.textContent], { type: 'text/x-python' }));
      a.download = 'vyadh_' + t.id + '.py'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    };
    upd();
  }

  function listCode(b) {
    const ts = D.tpl.filter(t => b === 'all' || t.b === b);
    push(`<p>Here is the simulation code I can write for you${b === 'all' ? '' : ' in ' + BR[b].toLowerCase()}. Pick one and set its inputs:</p><div class="chips">${ts.map(t => chip(t.t, 'code: ' + t.id)).join('')}</div>`, 'bot');
  }

  function ask(q) {
    q = String(q || '').trim(); if (!q) return;
    if (q.startsWith('code: ')) { const t = D.tpl.find(x => x.id === q.slice(6)); if (t) { push(esc(t.t), 'me'); codeCard(t); } return; }
    if (q.startsWith('kb: ')) { const e = D.kb.find(x => x.id === q.slice(4)); if (e) { push(esc(e.t), 'me'); answer(e, more(e)); } return; }
    push(esc(q), 'me');
    if (BLOCK.test(q)) {
      push('<p>This assistant answers technical questions on aerospace and mechanical engineering only. Links, phone numbers and personal topics are not accepted.</p>', 'bot'); return;
    }
    if (/^\s*(hi|hello|hey|namaste|hii+|good (morning|evening|afternoon))\b/i.test(q) && q.split(/\s+/).length < 4) {
      push(`<p>Hello. Ask a question on ${branch === 'all' ? 'any aerospace subject' : BR[branch].toLowerCase()}, or ask for simulation code. For example:</p><div class="chips">${START[branch].map(x => chip(x)).join('')}</div>`, 'bot'); return;
    }
    const wantsCode = CODEW.test(q.toLowerCase());
    const rk = rank(D.kb, q), rt = rank(D.tpl, q);
    if (wantsCode) {
      if (/\bmatlab\b/i.test(q)) push('<p>The code here is Python, which runs free in Google Colab. It uses plain numpy arrays, so it translates to MATLAB almost line by line.</p>', 'bot');
      if (rt.length && rt[0][0] >= 3) { codeCard(rt[0][1]); return; }
      listCode(branch); return;
    }
    if (rk.length && rk[0][0] >= 3) {
      const e = rk[0][1];
      let extra = '';
      const close = rk.slice(1, 4).filter(x => x[0] >= Math.max(3, rk[0][0] * 0.5)).map(x => x[1]);
      const tp = rt.length && rt[0][0] >= 5 ? rt[0][1] : null;
      if (close.length || tp) extra = '<div class="chips rel"><span>Related:</span>' + close.map(x => chip(x.t, 'kb: ' + x.id)).join('') + (tp ? chip('Python code: ' + tp.t, 'code: ' + tp.id) : '') + '</div>';
      answer(e, extra); return;
    }
    if (rt.length && rt[0][0] >= 5) { codeCard(rt[0][1]); return; }
    const near = rk.slice(0, 3).map(x => x[1]);
    const subj = encodeURIComponent('Question for the Aero Assistant'), body = encodeURIComponent(q.slice(0, 500));
    push(`<p>I do not have a checked answer for that yet, and I would rather say so than guess.</p>
      ${near.length ? '<div class="chips"><span>Closest topics:</span>' + near.map(x => chip(x.t, 'kb: ' + x.id)).join('') + '</div>' : '<div class="chips">' + START[branch].map(x => chip(x)).join('') + '</div>'}
      <p class="small">Send us the question and we will add a checked answer: <a href="mailto:info@vyadhaerospace.online?subject=${subj}&amp;body=${body}">email it to Vyadh</a>, or ask other students in <a href="discussion.html">Vyadh Discussion</a>.</p>`, 'bot');
  }
  function more(e) {
    const tp = rank(D.tpl, e.t + ' ' + e.k.join(' '))[0];
    return tp && tp[0] >= 6 ? '<div class="chips rel">' + chip('Python code: ' + tp[1].t, 'code: ' + tp[1].id) + '</div>' : '';
  }

  // ---------- controls ----------
  function setBranch(b, quiet) {
    branch = b;
    document.querySelectorAll('#aabr button').forEach(x => x.setAttribute('aria-pressed', x.dataset.b === b ? 'true' : 'false'));
    if (!quiet) push(`<p>${b === 'all' ? 'All subjects' : BR[b]}: ask anything, or try one of these.</p><div class="chips">${START[b].map(x => chip(x)).join('')}</div>`, 'bot');
    $('aaq').placeholder = b === 'all' ? 'Ask an aerospace question, or ask for Python code' : 'Ask about ' + BR[b].toLowerCase();
    $('aacount').textContent = (b === 'all' ? D.kb.length : D.kb.filter(e => e.b === b).length) + ' checked answers · ' + (b === 'all' ? D.tpl.length : D.tpl.filter(t => t.b === b).length) + ' code generators';
  }
  $('aabr').innerHTML = Object.keys(BR).map(b => `<button type="button" data-b="${b}" aria-pressed="false">${BR[b]}</button>`).join('');
  $('aabr').addEventListener('click', e => { const b = e.target.closest('button'); if (b && b.dataset.b !== branch) setBranch(b.dataset.b); });
  document.addEventListener('click', e => {
    const c = e.target.closest('[data-ask]'); if (!c) return;
    ask(c.dataset.ask);
  });
  $('aaform').addEventListener('submit', e => { e.preventDefault(); const v = $('aaq').value; $('aaq').value = ''; ask(v); });
  $('aacode').addEventListener('click', () => listCode(branch));
  setBranch('all', true);
  push(`<p>Ask a question on aerodynamics, propulsion, structures, flight mechanics, space or CFD, or ask for Python code for a simulation. Answers come from Vyadh's checked notes, each with its formula and a link to the matching lab. If a question is outside them, I will tell you instead of guessing.</p><div class="chips">${START.all.map(x => chip(x)).join('')}</div>`, 'bot');
  const q0 = new URLSearchParams(location.search).get('q'); if (q0) ask(q0.slice(0, 200));
})();
