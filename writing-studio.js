/* Vyadh Writing Studio: compare a draft with its sources, format references, check a report's structure.
   Everything runs on this device. Only the optional DOI lookup sends the DOI to Crossref. */
(function () {
  'use strict';
  const $ = id => document.getElementById(id), esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const store = { get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } } };

  /* ---------- tabs ---------- */
  const tabs = [...document.querySelectorAll('[role=tab]')];
  function showTab(t) { tabs.forEach(b => { const on = b === t; b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; $(b.getAttribute('aria-controls')).hidden = !on; }); }
  tabs.forEach((b, i) => { b.onclick = () => showTab(b); b.onkeydown = e => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (d) { const n = tabs[(i + d + tabs.length) % tabs.length]; showTab(n); n.focus(); } }; });
  const hash = location.hash.replace('#', ''); const ht = tabs.find(b => b.getAttribute('aria-controls') === 'p-' + hash); if (ht) showTab(ht);

  /* ---------- text tools ---------- */
  const STOP = new Set('a an the and or but if of to in on at by for with from as is are was were be been being this that these those it its it\'s which who whom whose what when where why how than then so such not no nor can could may might shall should will would do does did has have had having into onto over under between among about above below after before during through per via also more most less least very each other both all any some only own same too just there their they them we our you your he she his her i me my us one two three'.split(' '));
  const stem = w => w.length > 5 && w.endsWith('ing') ? w.slice(0, -3) : w.length > 4 && w.endsWith('ed') ? w.slice(0, -2) : w.length > 4 && w.endsWith('es') ? w.slice(0, -2) : w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w;
  function words(text) { const out = [], re = /[\p{L}\p{N}]+(?:['’][\p{L}]+)?/gu; let m; while ((m = re.exec(text))) out.push({ w: stem(m[0].toLowerCase().replace(/’/g, "'")), s: m.index, e: m.index + m[0].length }); return out; }
  function sentences(text) { const out = [], re = /[^.!?\n]+(?:[.!?]+["”’)\]]*|\n|$)/g; let m; while ((m = re.exec(text))) { if (!m[0].trim()) { if (re.lastIndex === m.index) re.lastIndex++; continue; } out.push({ s: m.index, e: m.index + m[0].length, t: m[0] }); } return out; }

  /* ---------- 1. check against sources ---------- */
  const N = 6, COLS = ['#2F7FD0', '#C2410C', '#7B3FB8', '#0F8A5F', '#B8860B', '#BE185D'];
  let SRC = store.get('vy_ws_src', []); if (!SRC.length) SRC = [{ name: 'Source 1', text: '' }];
  function srcUI() {
    $('srcs').innerHTML = SRC.map((s, i) => `<div class="src"><div class="sh"><span class="dot" style="background:${COLS[i % COLS.length]}"></span><input type="text" value="${esc(s.name)}" data-i="${i}" data-k="name" aria-label="Name of source ${i + 1}">${SRC.length > 1 ? `<button type="button" class="x" data-del="${i}" aria-label="Remove source ${i + 1}">Remove</button>` : ''}</div>
      <textarea rows="5" data-i="${i}" data-k="text" placeholder="Paste the text of a paper, book section or web page you used" aria-label="Text of source ${i + 1}">${esc(s.text)}</textarea></div>`).join('');
  }
  $('srcs').addEventListener('input', e => { const i = +e.target.dataset.i, k = e.target.dataset.k; if (k) { SRC[i][k] = e.target.value; store.set('vy_ws_src', SRC); } });
  $('srcs').addEventListener('click', e => { const d = e.target.dataset.del; if (d != null) { SRC.splice(+d, 1); store.set('vy_ws_src', SRC); srcUI(); } });
  $('addsrc').onclick = () => { if (SRC.length >= 6) return; SRC.push({ name: 'Source ' + (SRC.length + 1), text: '' }); srcUI(); };
  $('draft').value = store.get('vy_ws_draft', ''); $('draft').addEventListener('input', () => store.set('vy_ws_draft', $('draft').value));
  srcUI();
  const CITE = /\(([A-Z][\p{L}'’-]+(?: et al\.?)?(?:,? (?:and|&) [A-Z][\p{L}'’-]+)?,? (?:\d{4}|n\.d\.)[a-z]?(?:[,;][^)]{0,40})?)\)|\[\d+(?:\s*[-–,]\s*\d+)*\]/u;
  function check() {
    const D = $('draft').value; if (!D.trim()) { $('res').innerHTML = '<p class="empty">Paste your draft first.</p>'; return; }
    const srcs = SRC.filter(s => s.text.trim()); if (!srcs.length) { $('res').innerHTML = '<p class="empty">Paste the text of at least one source you used.</p>'; return; }
    const dw = words(D), owner = new Int16Array(dw.length).fill(-1), sw = srcs.map(s => words(s.text));
    /* exact passages: shared runs of N words, ignoring runs made almost only of common words */
    sw.forEach((W, si) => { const set = new Map(); for (let i = 0; i + N <= W.length; i++) { let st = 0; for (let k = 0; k < N; k++) if (STOP.has(W[i + k].w)) st++; if (st >= N - 1) continue; const key = W.slice(i, i + N).map(x => x.w).join(' '); if (!set.has(key)) set.set(key, i); }
      for (let i = 0; i + N <= dw.length; i++) { const key = dw.slice(i, i + N).map(x => x.w).join(' '); if (set.has(key)) for (let k = 0; k < N; k++) if (owner[i + k] < 0) owner[i + k] = si; } });
    const P = []; for (let i = 0; i < dw.length;) { if (owner[i] < 0) { i++; continue; } let j = i; while (j + 1 < dw.length && owner[j + 1] === owner[i]) j++; P.push({ si: owner[i], a: i, b: j, s: dw[i].s, e: dw[j].e }); i = j + 1; }
    /* classify: inside quotation marks? cited in the same sentence? */
    const SS = sentences(D);
    P.forEach(p => { const before = D.slice(Math.max(0, p.s - 400), p.s), after = D.slice(p.e, p.e + 400), inside = D.slice(p.s, p.e);
      const open = (before.match(/"/g) || []).length % 2 === 1 || before.lastIndexOf('“') > before.lastIndexOf('”');
      p.quoted = open && (/["”]/.test(inside.slice(-3)) || /^[^.!?]{0,120}["”]/.test(after));
      const sen = SS.find(s => s.s <= p.s && s.e >= p.s) || { s: p.s, e: p.e }, tail = D.slice(sen.s, Math.max(sen.e, p.e) + 60);
      p.cited = CITE.test(tail);
      p.kind = p.quoted && p.cited ? 'ok' : p.cited ? 'noquote' : 'nocite'; });
    /* close paraphrase: draft sentences that share most of their content words with one source sentence */
    const content = t => { const s = new Set(); words(t).forEach(x => { if (!STOP.has(x.w) && x.w.length > 2) s.add(x.w); }); return s; };
    const srcSent = srcs.map(s => sentences(s.text).map(q => ({ ...q, c: content(q.t) })).filter(q => q.c.size >= 5));
    const close = [];
    SS.forEach(s => { const c = content(s.t); if (c.size < 6) return; const wi0 = dw.findIndex(x => x.s >= s.s), wi1 = dw.findIndex(x => x.s >= s.e); const span = dw.slice(wi0, wi1 < 0 ? dw.length : wi1); const covered = span.filter((x, k) => owner[wi0 + k] >= 0).length / Math.max(1, span.length); if (covered > 0.5) return;
      let best = null; srcSent.forEach((L, si) => L.forEach(q => { let inter = 0; c.forEach(w => { if (q.c.has(w)) inter++; }); const j = inter / (c.size + q.c.size - inter); if (j >= 0.45 && (!best || j > best.j)) best = { si, j, q }; }));
      if (best) close.push({ s: s.s, e: s.e, ...best, cited: CITE.test(s.t) }); });
    /* totals */
    const nw = dw.length, matched = [...owner].filter(o => o >= 0).length, per = srcs.map((s, si) => [...owner].filter(o => o === si).length);
    const closeW = close.reduce((a, c) => a + words(D.slice(c.s, c.e)).length, 0);
    render(D, srcs, P, close, nw, matched, per, closeW);
  }
  function render(D, srcs, P, close, nw, matched, per, closeW) {
    const marks = []; P.forEach((p, i) => marks.push({ s: p.s, e: p.e, html: t => `<mark class="m ${p.kind}" style="--c:${COLS[p.si % COLS.length]}" data-p="${i}" tabindex="0">${t}</mark>` }));
    close.forEach((c, i) => { let pieces = [[c.s, c.e]]; P.forEach(p => { pieces = pieces.flatMap(([a, z]) => p.e <= a || p.s >= z ? [[a, z]] : [[a, p.s], [p.e, z]].filter(([x, y]) => D.slice(x, y).trim().length > 1)); });
      pieces.forEach(([a, z]) => marks.push({ s: a, e: z, html: t => `<mark class="m close" style="--c:${COLS[c.si % COLS.length]}" data-c="${i}" tabindex="0">${t}</mark>` })); });
    marks.sort((a, b) => a.s - b.s); let h = '', k = 0; marks.forEach(m => { if (m.s < k) return; h += esc(D.slice(k, m.s)); h += m.html(esc(D.slice(m.s, m.e))); k = m.e; }); h += esc(D.slice(k));
    const pc = x => (100 * x / Math.max(1, nw)).toFixed(1) + '%', nNoCite = P.filter(p => p.kind === 'nocite').length, nNoQ = P.filter(p => p.kind === 'noquote').length, nOk = P.filter(p => p.kind === 'ok').length;
    $('res').innerHTML = `<div class="sum"><div><span>Words in passages found in your sources</span><b>${pc(matched)}</b><small>${matched} of ${nw} words, in ${P.length} passage${P.length === 1 ? '' : 's'}</small></div>
      <div><span>Sentences close to a source sentence</span><b>${close.length}</b><small>${closeW} words: rewrite these in your own words and cite</small></div>
      <div class="${nNoCite ? 'bad' : ''}"><span>Copied passages with no citation</span><b>${nNoCite}</b><small>${nNoQ} more are cited but not in quotation marks; ${nOk} are quoted and cited</small></div></div>
      <div class="bars">${srcs.map((s, si) => `<div class="bar"><span><i style="background:${COLS[si % COLS.length]}"></i>${esc(s.name)}</span><div><em style="width:${(100 * per[si] / Math.max(1, nw)).toFixed(1)}%;background:${COLS[si % COLS.length]}"></em></div><b>${pc(per[si])}</b></div>`).join('')}</div>
      <div class="key"><span><mark class="m nocite" style="--c:#B3AEA4">copied, no citation</mark></span><span><mark class="m noquote" style="--c:#B3AEA4">cited, needs quotation marks</mark></span><span><mark class="m ok" style="--c:#B3AEA4">quoted and cited</mark></span><span><mark class="m close" style="--c:#B3AEA4">close to a source sentence</mark></span></div>
      <div class="two"><div class="doc" id="doc">${h}</div><aside class="side" id="side"><p class="empty">Click a highlighted passage to see where it comes from and what to do.</p></aside></div>`;
    const side = $('side'), show = el => { if (!el) return; const p = el.dataset.p != null ? P[+el.dataset.p] : null, c = el.dataset.c != null ? close[+el.dataset.c] : null, src = srcs[(p || c).si];
      if (p) { const W = words(src.text), dw = words(D), key = dw.slice(p.a, Math.min(p.b + 1, p.a + N)).map(x => x.w).join(' '); let at = -1; for (let i = 0; i + N <= W.length; i++) if (W.slice(i, i + N).map(x => x.w).join(' ') === key) { at = i; break; }
        const s0 = at >= 0 ? W[Math.max(0, at - 12)].s : 0, s1 = at >= 0 ? W[Math.min(W.length - 1, at + (p.b - p.a) + 12)].e : 0, a0 = at >= 0 ? W[at].s : 0, a1 = at >= 0 ? W[Math.min(W.length - 1, at + (p.b - p.a))].e : 0;
        const advice = { nocite: 'These words appear in your source and there is no citation in the sentence. Either put them in quotation marks with a citation, or say it in your own words and still cite the source.', noquote: 'You cite the source, but these are its exact words. Put them in quotation marks, or rewrite the idea in your own words.', ok: 'Quoted and cited. Keep direct quotes short and few; most of a report should be in your own words.' }[p.kind];
        side.innerHTML = `<h3>${esc(src.name)}</h3><p class="adv">${advice}</p><p class="ctx">…${esc(src.text.slice(s0, a0))}<mark>${esc(src.text.slice(a0, a1))}</mark>${esc(src.text.slice(a1, s1))}…</p>`; }
      else side.innerHTML = `<h3>${esc(src.name)}</h3><p class="adv">This sentence shares ${Math.round(c.j * 100)}% of its key words with a sentence in the source. ${c.cited ? 'It is cited; check that the wording and sentence pattern are really your own.' : 'Cite the source, and rewrite the sentence so the wording and structure are your own.'}</p><p class="ctx">${esc(c.q.t.trim())}</p>`;
      side.classList.add('on'); };
    $('doc').addEventListener('click', e => show(e.target.closest('mark'))); $('doc').addEventListener('keydown', e => { if (e.key === 'Enter') show(e.target.closest('mark')); });
  }
  $('run').onclick = check;
  $('clr').onclick = () => { $('draft').value = ''; store.set('vy_ws_draft', ''); SRC = [{ name: 'Source 1', text: '' }]; store.set('vy_ws_src', SRC); srcUI(); $('res').innerHTML = ''; };
  $('ex').onclick = () => { $('draft').value = EX.draft; SRC = EX.src.map(s => ({ ...s })); srcUI(); check(); };
  const EX = { draft: 'Supersonic inlets slow the incoming air through a series of shock waves before it reaches the engine. A normal shock at high Mach number wastes a large part of the total pressure, so external compression inlets use one or more oblique shocks first. The total pressure recovery of the inlet is defined as the ratio of the stagnation pressure delivered to the engine face to the free-stream stagnation pressure (Seddon and Goldsmith, 1999). When the engine needs less air than the inlet captures, the terminal shock is pushed forward and spills air around the cowl lip, which produces additive drag. Off-design operation therefore matters as much as the design point.',
    src: [{ name: 'Inlet textbook', text: 'The total pressure recovery of the inlet is defined as the ratio of the stagnation pressure delivered to the engine face to the free-stream stagnation pressure. It is the single most important measure of inlet performance, because every per cent of recovery lost costs roughly one per cent of engine thrust.' },
      { name: 'Lecture notes', text: 'If the engine demands less airflow than the inlet can capture, the terminal shock moves forward and spills air around the cowl lip, producing additive drag. This subcritical operation is stable over a range, but too far forward the inlet may buzz.' }] };

  /* ---------- 2. references ---------- */
  const TYPES = { article: 'Journal article', conf: 'Conference paper', book: 'Book', report: 'Report', thesis: 'Thesis', web: 'Web page' };
  let REFS = store.get('vy_ws_refs', []), STYLE = store.get('vy_ws_style', 'apa');
  const F = () => ({ type: $('rt').value, authors: $('ra').value, year: $('ry').value, title: $('rti').value, cont: $('rc').value, vol: $('rv').value, no: $('rn').value, pages: $('rp').value, pub: $('rpub').value, doi: $('rd').value.replace(/^https?:\/\/(dx\.)?doi\.org\//i, '').trim(), url: $('ru').value.trim(), place: $('rpl').value });
  function people(s) { return s.split(/;|\band\b|&/).map(x => x.trim()).filter(Boolean).map(x => { let last, first; if (x.includes(',')) { [last, first] = x.split(',').map(t => t.trim()); } else { const p = x.split(/\s+/); last = p.pop(); first = p.join(' '); } const ini = (first || '').split(/[\s.-]+/).filter(Boolean).map(t => t[0].toUpperCase() + '.'); return { last, ini }; }); }
  const pp = p => p.replace(/\s*[-–]\s*/, '–');
  function fmt(r, st) {
    const A = people(r.authors).map(a => ({ last: esc(a.last), ini: a.ini.map(esc) })), T = r.title.replace(/\.$/, ''), doi = r.doi ? `https://doi.org/${r.doi}` : r.url;
    if (st === 'apa') { const au = A.length === 0 ? '' : A.length === 1 ? `${A[0].last}, ${A[0].ini.join(' ')}` : A.length <= 20 ? A.slice(0, -1).map(a => `${a.last}, ${a.ini.join(' ')}`).join(', ') + `, & ${A[A.length - 1].last}, ${A[A.length - 1].ini.join(' ')}` : A.slice(0, 19).map(a => `${a.last}, ${a.ini.join(' ')}`).join(', ') + `, … ${A[A.length - 1].last}, ${A[A.length - 1].ini.join(' ')}`;
      const y = `(${r.year || 'n.d.'})`;
      if (r.type === 'article') return `${au} ${y}. ${esc(T)}. <i>${esc(r.cont)}</i>${r.vol ? `, <i>${esc(r.vol)}</i>` : ''}${r.no ? `(${esc(r.no)})` : ''}${r.pages ? `, ${esc(pp(r.pages))}` : ''}.${doi ? ' ' + esc(doi) : ''}`;
      if (r.type === 'conf') return `${au} ${y}. ${esc(T)}. In <i>${esc(r.cont)}</i>${r.pages ? ` (pp. ${esc(pp(r.pages))})` : ''}.${r.pub ? ' ' + esc(r.pub) + '.' : ''}${doi ? ' ' + esc(doi) : ''}`;
      if (r.type === 'book') return `${au} ${y}. <i>${esc(T)}</i>.${r.pub ? ' ' + esc(r.pub) + '.' : ''}${doi ? ' ' + esc(doi) : ''}`;
      if (r.type === 'report') return `${au} ${y}. <i>${esc(T)}</i>${r.no ? ` (Report No. ${esc(r.no)})` : ''}.${r.pub ? ' ' + esc(r.pub) + '.' : ''}${doi ? ' ' + esc(doi) : ''}`;
      if (r.type === 'thesis') return `${au} ${y}. <i>${esc(T)}</i> [Doctoral thesis, ${esc(r.pub)}].${doi ? ' ' + esc(doi) : ''}`;
      return `${au} ${y}. <i>${esc(T)}</i>.${r.pub ? ' ' + esc(r.pub) + '.' : ''}${r.url ? ' ' + esc(r.url) : ''}`; }
    const ie = A.map(a => `${a.ini.join(' ')} ${a.last}`), list = ie.length > 6 ? ie[0] + ' et al.' : ie.length > 1 ? ie.slice(0, -1).join(', ') + (ie.length > 2 ? ',' : '') + ' and ' + ie[ie.length - 1] : ie[0] || '';
    if (st === 'ieee') {
      if (r.type === 'article') return `${list}, “${esc(T)},” <i>${esc(r.cont)}</i>${r.vol ? `, vol. ${esc(r.vol)}` : ''}${r.no ? `, no. ${esc(r.no)}` : ''}${r.pages ? `, pp. ${esc(pp(r.pages))}` : ''}, ${esc(r.year)}${r.doi ? `, doi: ${esc(r.doi)}` : ''}.`;
      if (r.type === 'conf') return `${list}, “${esc(T)},” in <i>${esc(r.cont)}</i>${r.place ? `, ${esc(r.place)}` : ''}, ${esc(r.year)}${r.pages ? `, pp. ${esc(pp(r.pages))}` : ''}${r.doi ? `, doi: ${esc(r.doi)}` : ''}.`;
      if (r.type === 'book') return `${list}, <i>${esc(T)}</i>.${r.place ? ' ' + esc(r.place) + ':' : ''} ${esc(r.pub)}, ${esc(r.year)}.`;
      if (r.type === 'report') return `${list}, “${esc(T)},” ${esc(r.pub)}${r.place ? `, ${esc(r.place)}` : ''}, ${r.no ? `Rep. ${esc(r.no)}, ` : ''}${esc(r.year)}.`;
      if (r.type === 'thesis') return `${list}, “${esc(T)},” Ph.D. thesis, ${esc(r.pub)}${r.place ? `, ${esc(r.place)}` : ''}, ${esc(r.year)}.`;
      return `${list}, “${esc(T)}.” ${esc(r.pub)}. ${r.url ? `[Online]. Available: ${esc(r.url)}` : ''}`; }
    /* AIAA */
    const aa = A.map((a, i) => i === 0 ? `${a.last}, ${a.ini.join(' ')}` : `${a.ini.join(' ')} ${a.last}`), al = aa.length > 1 ? aa.slice(0, -1).join(', ') + ', and ' + aa[aa.length - 1] : aa[0] || '';
    if (r.type === 'article') return `${al}, “${esc(T)},” <i>${esc(r.cont)}</i>${r.vol ? `, Vol. ${esc(r.vol)}` : ''}${r.no ? `, No. ${esc(r.no)}` : ''}, ${esc(r.year)}${r.pages ? `, pp. ${esc(pp(r.pages))}` : ''}.${r.doi ? ` https://doi.org/${esc(r.doi)}` : ''}`;
    if (r.type === 'conf') return `${al}, “${esc(T)},” <i>${esc(r.cont)}</i>${r.no ? `, AIAA Paper ${esc(r.no)}` : ''}, ${esc(r.year)}.${r.doi ? ` https://doi.org/${esc(r.doi)}` : ''}`;
    if (r.type === 'book') return `${al}, <i>${esc(T)}</i>, ${esc(r.pub)}${r.place ? `, ${esc(r.place)}` : ''}, ${esc(r.year)}.`;
    if (r.type === 'report') return `${al}, “${esc(T)},” ${esc(r.pub)}${r.no ? ` ${esc(r.no)}` : ''}, ${esc(r.year)}.`;
    if (r.type === 'thesis') return `${al}, “${esc(T)},” Ph.D. Dissertation, ${esc(r.pub)}, ${esc(r.year)}.`;
    return `${al}, “${esc(T)},” ${esc(r.pub)}, ${esc(r.year)}. ${esc(r.url)}`;
  }
  function refUI() {
    const sorted = STYLE === 'apa' ? [...REFS].sort((a, b) => (people(a.authors)[0] || { last: '' }).last.localeCompare((people(b.authors)[0] || { last: '' }).last)) : REFS;
    $('rlist').innerHTML = REFS.length ? `<ol class="${STYLE === 'apa' ? 'apa' : 'num'}">${sorted.map(r => `<li><span>${fmt(r, STYLE)}</span><button type="button" class="x" data-rdel="${REFS.indexOf(r)}" aria-label="Remove">Remove</button></li>`).join('')}</ol>` : '<p class="empty">Your list is empty. Add a reference above or look one up by its DOI.</p>';
    [...$('rst').querySelectorAll('button')].forEach(b => b.setAttribute('aria-pressed', b.dataset.v === STYLE)); prev();
  }
  function prev() { const r = F(); $('rprev').innerHTML = r.title ? fmt(r, STYLE) : '<span class="empty">The formatted reference appears here.</span>'; const T = $('rt').value; document.querySelectorAll('[data-for]').forEach(el => { el.hidden = !el.dataset.for.split(' ').includes(T); }); }
  ['rt', 'ra', 'ry', 'rti', 'rc', 'rv', 'rn', 'rp', 'rpub', 'rd', 'ru', 'rpl'].forEach(id => $(id).addEventListener('input', prev));
  $('rst').onclick = e => { const b = e.target.closest('button'); if (!b) return; STYLE = b.dataset.v; store.set('vy_ws_style', STYLE); refUI(); };
  $('radd').onclick = () => { const r = F(); if (!r.title || !r.authors) { $('rmsg').textContent = 'Add at least the authors and the title.'; return; } REFS.push(r); store.set('vy_ws_refs', REFS); $('rmsg').textContent = 'Added.'; refUI(); };
  $('rlist').onclick = e => { const d = e.target.dataset.rdel; if (d != null) { REFS.splice(+d, 1); store.set('vy_ws_refs', REFS); refUI(); } };
  $('rcopy').onclick = () => { const t = [...$('rlist').querySelectorAll('li span')].map((s, i) => (STYLE === 'apa' ? '' : `[${i + 1}] `) + s.textContent).join('\n'); navigator.clipboard && navigator.clipboard.writeText(t).then(() => { $('rmsg').textContent = 'Copied ' + REFS.length + ' references.'; }); };
  $('rdoi').onclick = async () => { const d = $('rd').value.replace(/^https?:\/\/(dx\.)?doi\.org\//i, '').trim(); if (!/^10\.\d{4,9}\/\S+$/.test(d)) { $('rmsg').textContent = 'Enter a DOI such as 10.2514/1.B38714.'; return; }
    $('rmsg').textContent = 'Looking up ' + d + ' at Crossref…';
    try { const r = await fetch('https://api.crossref.org/works/' + encodeURIComponent(d)); if (!r.ok) throw new Error(r.status === 404 ? 'Crossref does not know this DOI.' : 'Crossref answered ' + r.status + '.'); const m = (await r.json()).message;
      const ty = m.type === 'journal-article' ? 'article' : /proceedings/.test(m.type) ? 'conf' : /book/.test(m.type) ? 'book' : m.type === 'report' ? 'report' : m.type === 'dissertation' ? 'thesis' : 'article';
      $('rt').value = ty; $('ra').value = (m.author || []).map(a => `${a.family || a.name || ''}, ${a.given || ''}`.replace(/, $/, '')).join('; ');
      const dp = (m.issued && m.issued['date-parts'] && m.issued['date-parts'][0]) || (m.published && m.published['date-parts'][0]) || []; $('ry').value = dp[0] || '';
      $('rti').value = (m.title || [''])[0].replace(/<[^>]+>/g, ''); $('rc').value = (m['container-title'] || [''])[0]; $('rv').value = m.volume || ''; $('rn').value = m.issue || ''; $('rp').value = m.page || ''; $('rpub').value = m.publisher || ''; $('rd').value = d; $('ru').value = m.URL || '';
      $('rmsg').textContent = 'Filled in from Crossref. Check the details before you add it.'; prev(); }
    catch (e) { $('rmsg').textContent = (e.message || 'The lookup failed.') + ' You can type the details instead.'; } };
  refUI();

  /* ---------- 3. report check ---------- */
  const SECT = [['Abstract', /^(abstract|summary)$/i], ['Introduction', /^introduction$/i], ['Literature review', /^(literature review|background|related work)$/i], ['Method', /^(method(ology|s)?|approach|experimental (set-?up|method)|numerical (method|set-?up)|materials and methods)$/i],
    ['Results', /^results?( and discussion)?$/i], ['Discussion', /^(discussion|results and discussion)$/i], ['Conclusion', /^(conclusions?|concluding remarks|summary and conclusions?)$/i], ['References', /^(references|bibliography|works cited)$/i]];
  $('rep').value = store.get('vy_ws_rep', ''); $('rep').addEventListener('input', () => store.set('vy_ws_rep', $('rep').value));
  $('rrun').onclick = () => {
    const T = $('rep').value; if (!T.trim()) { $('rres').innerHTML = '<p class="empty">Paste your report first.</p>'; return; }
    const lines = T.split(/\n/); let off = 0; const heads = [];
    lines.forEach(l => { const t = l.trim().replace(/^(\d+(\.\d+)*\.?|[IVX]+\.)\s+/, '').replace(/[:.]$/, ''); if (t && t.length < 60 && !/[.?!]\s/.test(t)) { const s = SECT.find(([, re]) => re.test(t)); if (s) heads.push({ name: s[0], at: off, line: l.trim() }); } off += l.length + 1; });
    const nw = t => (t.match(/[\p{L}\p{N}]+/gu) || []).length;
    const secs = heads.map((h, i) => ({ ...h, words: nw(T.slice(h.at + h.line.length, i + 1 < heads.length ? heads[i + 1].at : T.length)) }));
    const have = n => secs.some(s => s.name === n || (n === 'Discussion' && s.name === 'Results' && /discussion/i.test(s.line)) || (n === 'Results' && /results/i.test(s.line)));
    const need = ['Abstract', 'Introduction', 'Method', 'Results', 'Discussion', 'Conclusion', 'References'];
    const refAt = secs.find(s => s.name === 'References'), body = refAt ? T.slice(0, refAt.at) : T, refs = refAt ? T.slice(refAt.at + refAt.line.length) : '';
    /* numbered citations */
    const cites = []; (body.match(/\[(\d+(?:\s*[-–,]\s*\d+)*)\]/g) || []).forEach(m => m.slice(1, -1).split(',').forEach(part => { const r = part.split(/[-–]/).map(x => +x.trim()); if (r.length === 2) for (let k = r[0]; k <= r[1]; k++) cites.push(k); else cites.push(r[0]); }));
    const first = []; cites.forEach(c => { if (!first.includes(c)) first.push(c); }); const order = first.every((c, i) => c === i + 1);
    const refN = (refs.match(/^\s*\[?(\d+)[\].]\s+\S/gm) || []).map(x => +x.match(/\d+/)[0]), maxR = refN.length ? Math.max(...refN) : 0;
    const missing = first.filter(c => refN.length && !refN.includes(c)), unused = refN.filter(n => !first.includes(n));
    const authorYear = (body.match(/\([A-Z][\p{L}'’-]+(?: et al\.)?,? \d{4}[a-z]?\)/gu) || []).length;
    /* figures and tables */
    const prose = body.replace(/^\s*(?:Fig\.|Figure|Table)\s*\d+\s*[:.].*$/gm, '');
    const figRef = new Set((prose.match(/\b(?:Fig\.|Figure)\s*(\d+)/g) || []).map(x => +x.match(/\d+/)[0])), figCap = new Set((T.match(/^\s*(?:Fig\.|Figure)\s*(\d+)\s*[:.]/gm) || []).map(x => +x.match(/\d+/)[0]));
    const tabRef = new Set((prose.match(/\bTable\s*(\d+)/g) || []).map(x => +x.match(/\d+/)[0])), tabCap = new Set((T.match(/^\s*Table\s*(\d+)\s*[:.]/gm) || []).map(x => +x.match(/\d+/)[0]));
    const capNotRef = [...figCap].filter(n => !figRef.has(n)).map(n => 'Figure ' + n).concat([...tabCap].filter(n => !tabRef.has(n)).map(n => 'Table ' + n));
    /* long sentences */
    const SS = sentences(prose).map(s => ({ t: s.t.trim(), n: nw(s.t) })).filter(s => s.n >= 4), longS = SS.filter(s => s.n > 40), avg = SS.reduce((a, s) => a + s.n, 0) / Math.max(1, SS.length);
    const row = (ok, t, d) => `<li class="${ok === true ? 'ok' : ok === false ? 'no' : 'na'}"><b>${t}</b>${d ? `<span>${d}</span>` : ''}</li>`;
    $('rres').innerHTML = `<div class="sum"><div><span>Words</span><b>${nw(T).toLocaleString('en-IN')}</b><small>${SS.length} sentences, ${avg.toFixed(1)} words on average</small></div><div><span>Sections found</span><b>${secs.length}</b><small>${secs.map(s => s.name).join(', ') || 'no standard headings found'}</small></div><div class="${longS.length ? 'bad' : ''}"><span>Sentences over 40 words</span><b>${longS.length}</b><small>split them for clarity</small></div></div>
      <ul class="chk">${need.map(n => row(have(n), n, have(n) ? (secs.find(s => s.name === n) ? secs.find(s => s.name === n).words + ' words' : 'with Results') : 'no heading found')).join('')}
      ${first.length ? row(order, 'Numbered citations in order of first use', order ? `[1] to [${first.length}]` : 'first uses run ' + first.slice(0, 12).join(', ') + (first.length > 12 ? '…' : '') + '; IEEE and AIAA number them in order of first citation') : authorYear ? row(true, 'Author–year citations', authorYear + ' found') : row(false, 'Citations', 'no [1] or (Author, 2020) citations found in the text')}
      ${refN.length ? row(!missing.length && !unused.length, 'Every citation has a reference and every reference is cited', [missing.length ? 'cited but not listed: ' + missing.join(', ') : '', unused.length ? 'listed but never cited: ' + unused.join(', ') : ''].filter(Boolean).join('; ') || refN.length + ' references, numbered to ' + maxR) : ''}
      ${figCap.size || tabCap.size ? row(!capNotRef.length, 'Every figure and table is referred to in the text', capNotRef.length ? 'not referred to: ' + capNotRef.join(', ') : figCap.size + ' figures, ' + tabCap.size + ' tables') : row(null, 'Figures and tables', 'no captions like "Figure 1:" or "Table 1." found')}</ul>
      ${longS.length ? `<h3>Long sentences</h3><ol class="ls">${longS.slice(0, 8).map(s => `<li><span>${s.n} words</span> ${esc(s.t.slice(0, 260))}${s.t.length > 260 ? '…' : ''}</li>`).join('')}</ol>` : ''}`;
  };
})();
