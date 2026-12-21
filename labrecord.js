/* Vyadh lab records: a complete experiment write-up built from the student's own readings in a virtual lab,
   in the format colleges ask for. Each lab page defines window.LabRecordData() and has a button with data-labrec.
   A watermarked preview is free; the clean copy is unlocked once per browser ('labrec'). */
(function () {
  'use strict';
  const ME = 'vyadh_labrec_me', KEY = 'vyadh_pro_labrec';
  const load = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.appendChild(s); });
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const paid = () => { try { return !!localStorage.getItem(KEY) } catch (e) { return false } };
  const me = () => { try { return JSON.parse(localStorage.getItem(ME) || '{}') } catch (e) { return {} } };

  /* ---------------- dialog ---------------- */
  let dlg = null, btnRef = null;
  function render() {
    const m = me(), pay = (btnRef && btnRef.dataset.pay) || 'shop.html', ok = paid();
    const today = new Date().toISOString().slice(0, 10);
    dlg.innerHTML = `<button class="x" type="button" aria-label="Close">×</button>
      <div class="mh"><h2>Lab record</h2><p class="lrs">A complete experiment write-up from your own readings in this lab: aim, theory, procedure, observation tables, graphs, calculations, result and viva questions.</p></div>
      <div class="mb"><form class="lrf" novalidate>
        <label>Your name<input name="name" autocomplete="name" maxlength="60" value="${esc(m.name)}"></label>
        <div class="two"><label>Roll number<input name="roll" maxlength="30" value="${esc(m.roll)}"></label><label>Experiment no.<input name="no" maxlength="8" inputmode="numeric" value="${esc(m.no)}"></label></div>
        <label>College<input name="college" autocomplete="organization" maxlength="90" value="${esc(m.college)}"></label>
        <div class="two"><label>Course and semester<input name="course" maxlength="60" placeholder="B.Tech Aerospace, Sem 5" value="${esc(m.course)}"></label><label>Date<input type="date" name="date" value="${esc(m.date || today)}"></label></div>
      </form>
      ${ok ? `<button class="btn btn-primary" type="button" data-go="clean">Download lab record (PDF)</button>
              <p class="note">Clean lab records are unlocked in this browser for every Vyadh virtual lab.</p>`
           : `<a class="btn btn-primary" data-go="pay" href="${esc(pay)}" target="_blank" rel="noopener">Unlock clean records for ₹49</a>
              <button class="btn btn-ghost" type="button" data-go="preview">Download a free preview</button>
              <p class="note">₹49 once unlocks clean lab records from every Vyadh virtual lab in this browser. Payment opens in a new tab, so your readings here stay as they are. The free preview has a watermark on every page.</p>`}
      <p class="lrerr" role="alert"></p></div>`;
    dlg.querySelector('.x').onclick = () => dlg.close();
    const save = () => { const o = {}; dlg.querySelectorAll('.lrf input').forEach(i => o[i.name] = i.value.trim()); try { localStorage.setItem(ME, JSON.stringify(o)) } catch (e) { } return o };
    dlg.querySelectorAll('.lrf input').forEach(i => i.addEventListener('change', save));
    dlg.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', async ev => {
      const go = b.dataset.go, who = save();
      if (go === 'pay') return;
      ev.preventDefault();
      const err = dlg.querySelector('.lrerr'); err.textContent = '';
      const keep = b.textContent; b.disabled = true; b.textContent = 'Preparing your record…';
      try { await make(who, go === 'preview'); window.VyadhFX && VyadhFX.confetti && go === 'clean' && VyadhFX.confetti() }
      catch (e) { err.textContent = e && e.user ? e.message + '.' : 'The record could not be made (' + (e && e.message || e) + '). Run the lab once more, then try again.'; }
      b.disabled = false; b.textContent = keep;
    }));
  }
  function open(btn) {
    btnRef = btn;
    if (!dlg) { dlg = document.createElement('dialog'); dlg.className = 'modal lrd'; document.body.appendChild(dlg); }
    render(); dlg.showModal();
  }
  /* unlocking happens in another tab: refresh the dialog when it lands */
  window.addEventListener('storage', e => { if (e.key === KEY && dlg && dlg.open) render(); });
  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-labrec]'); if (b) { e.preventDefault(); open(b); } });

  /* ---------------- PDF ---------------- */
  async function make(who, preview) {
    const srcKey = btnRef && btnRef.dataset ? btnRef.dataset.labrec : '', fn = (srcKey && window.LabRecordSources && window.LabRecordSources[srcKey]) || window.LabRecordData;
    if (typeof fn !== 'function') { const e = new Error('This lab has no record yet'); e.user = true; throw e; }
    const D = fn();
    const user = m => { const e = new Error(m); e.user = true; return e; };
    if (!D) throw user('Run the lab first, then make the record');
    if (D.error) throw user(D.error);
    if (!window.jspdf) await load('jspdf.umd.min.js');
    if (!window.LABFONT) await load('labfont.js');
    const { jsPDF } = window.jspdf, doc = new jsPDF({ unit: 'mm', format: 'a4' });
    doc.addFileToVFS('Cardo-Regular.ttf', LABFONT.r); doc.addFont('Cardo-Regular.ttf', 'Cardo', 'normal');
    doc.addFileToVFS('Cardo-Bold.ttf', LABFONT.b); doc.addFont('Cardo-Bold.ttf', 'Cardo', 'bold');
    doc.addFileToVFS('Cardo-Italic.ttf', LABFONT.i); doc.addFont('Cardo-Italic.ttf', 'Cardo', 'italic');
    const W = 210, H = 297, ML = 20, MR = 20, MT = 20, MB = 22, CW = W - ML - MR, INK = [18, 24, 32], GREY = [92, 104, 118];
    let y = MT, eq = 0, tb = 0, fg = 0, sec = 0;
    const LH = fs => fs * 0.3528 * 1.38;
    const font = (st, fs, col) => { doc.setFont('Cardo', st || 'normal'); doc.setFontSize(fs || 11); doc.setTextColor(...(col || INK)); };
    const page = () => { doc.addPage(); y = MT + 6; };
    const need = h => { if (y + h > H - MB) page(); };
    /* light markup: x_{sub} and x^{sup} */
    const parse = s => { const o = [], re = /([_^])\{([^}]*)\}/g; let i = 0, m; s = String(s); while ((m = re.exec(s))) { if (m.index > i) o.push([s.slice(i, m.index), 0]); o.push([m[2], m[1] === '_' ? 1 : 2]); i = re.lastIndex; } if (i < s.length) o.push([s.slice(i), 0]); return o; };
    const rw = (s, fs) => { let w = 0; for (const [t, k] of parse(s)) { doc.setFontSize(k ? fs * 0.68 : fs); w += doc.getTextWidth(t); } doc.setFontSize(fs); return w; };
    const rdraw = (s, x, yy, fs) => { let cx = x; for (const [t, k] of parse(s)) { doc.setFontSize(k ? fs * 0.68 : fs); doc.text(t, cx, yy + (k === 1 ? fs * 0.3528 * 0.28 : k === 2 ? -fs * 0.3528 * 0.36 : 0)); cx += doc.getTextWidth(t); } doc.setFontSize(fs); return cx - x; };
    const wrap = (s, fs, maxW) => { const out = []; let line = ''; for (const w of String(s).split(' ')) { const t = line ? line + ' ' + w : w; if (line && rw(t, fs) > maxW) { out.push(line); line = w; } else line = t; } if (line) out.push(line); return out; };
    function para(s, o) {
      o = o || {}; const fs = o.fs || 11, ind = o.indent || 0; font(o.style, fs, o.color);
      const lines = wrap(s, fs, CW - ind);
      lines.forEach((ln, i) => { need(LH(fs)); const x = ML + ind + (i === 0 && o.first ? 0 : 0); if (o.center) rdraw(ln, ML + (CW - rw(ln, fs)) / 2, y + LH(fs) * 0.78, fs); else rdraw(ln, x, y + LH(fs) * 0.78, fs); y += LH(fs); });
      y += o.after == null ? 2.2 : o.after;
    }
    function heading(t) { need(16); y += 3; font('bold', 13); sec++; doc.text(`${sec}. ${t}`, ML, y + 5); y += 9; }
    function list(items, numbered) {
      items.forEach((it, i) => { font('normal', 11); const lab = numbered ? (i + 1) + '.' : '•', lines = wrap(it, 11, CW - 8);
        lines.forEach((ln, k) => { need(LH(11)); if (k === 0) doc.text(lab, ML + 1, y + LH(11) * 0.78); rdraw(ln, ML + 8, y + LH(11) * 0.78, 11); y += LH(11); }); y += 1.2; });
      y += 1.5;
    }
    function formula(f, note) {
      eq++; need(10); font('italic', 12.5); const w = rw(f, 12.5); rdraw(f, ML + (CW - w) / 2, y + 6, 12.5);
      font('normal', 11); doc.text(`(${eq})`, ML + CW, y + 6, { align: 'right' }); y += 9;
      if (note) para(note, { fs: 10, color: GREY, after: 2 });
    }
    function block(items) { (items || []).forEach(it => { if (typeof it === 'string') para(it); else if (it.f) formula(it.f, it.note); else if (it.list) list(it.list, it.numbered); }); }
    function table(T) {
      tb++; const n = T.head.length, fs = T.fs || 10, rh = 6.6;
      let wd = T.widths || Array(n).fill(1); const sw = wd.reduce((a, b) => a + b, 0); wd = wd.map(v => v / sw * CW);
      const cap = `Table ${tb}: ${T.caption}`;
      const head = () => { let x = ML; doc.setFillColor(232, 238, 245); doc.rect(ML, y, CW, rh + 1.4, 'F'); font('bold', fs);
        T.head.forEach((h, i) => { let f = fs; while (rw(h, f) > wd[i] - 2 && f > 6.5) f -= 0.5; doc.setFontSize(f); const w = rw(h, f); rdraw(h, x + (wd[i] - w) / 2, y + rh * 0.72 + 0.7, f); x += wd[i]; });
        doc.setDrawColor(150, 162, 176); doc.setLineWidth(0.25); doc.rect(ML, y, CW, rh + 1.4); y += rh + 1.4; };
      const full = 10 + (rh + 1.4) + rh * T.rows.length + 6; need(full < 95 ? full : rh * 4 + 12); font('bold', 10.5); para(cap, { fs: 10.5, style: 'bold', center: true, after: 1.2 }); head();
      T.rows.forEach((r, ri) => {
        if (y + rh > H - MB) { page(); head(); }
        let x = ML; font('normal', fs);
        if (ri % 2) { doc.setFillColor(246, 248, 251); doc.rect(ML, y, CW, rh, 'F'); }
        r.forEach((c, i) => { const s = String(c); let f = fs; while (rw(s, f) > wd[i] - 2 && f > 6.5) f -= 0.5; doc.setFontSize(f); const w = rw(s, f), left = T.left && T.left.includes(i);
          rdraw(s, left ? x + 1.6 : x + (wd[i] - w) / 2, y + rh * 0.7, f); x += wd[i]; });
        doc.setDrawColor(205, 212, 220); doc.setLineWidth(0.15); doc.line(ML, y + rh, ML + CW, y + rh); y += rh;
      });
      doc.setDrawColor(150, 162, 176); doc.setLineWidth(0.25); doc.line(ML, y, ML + CW, y);
      y += 3; if (T.note) para(T.note, { fs: 9.5, color: GREY, after: 2 }); y += 2;
    }
    function figure(F) {
      fg++; let w = Math.min(F.maxW || 150, CW), h = w * F.h / F.w; if (h > 105) { h = 105; w = h * F.w / F.h; }
      need(h + 12); doc.addImage(F.src, F.fmt || 'PNG', ML + (CW - w) / 2, y, w, h, undefined, 'FAST'); doc.setDrawColor(215, 221, 228); doc.setLineWidth(0.2); doc.rect(ML + (CW - w) / 2, y, w, h);
      y += h + 2.5; para(`Fig. ${fg}: ${F.caption}`, { fs: 10, style: 'italic', center: true, after: 4 });
    }

    /* page 1: title block */
    const dt = who.date ? who.date.split('-').reverse().join('-') : new Date().toLocaleDateString('en-GB').replace(/\//g, '-');
    if (who.college) { para(who.college, { fs: 15, style: 'bold', center: true, after: 0.5 }); }
    if (who.course) para(who.course, { fs: 11.5, center: true, after: 0.5, color: GREY });
    y += 1.5; doc.setDrawColor(40, 52, 66); doc.setLineWidth(0.6); doc.line(ML, y, ML + CW, y); doc.setLineWidth(0.2); doc.line(ML, y + 1.1, ML + CW, y + 1.1); y += 6;
    font('bold', 12); doc.text(`Experiment No. ${who.no || '____'}`, ML, y + 4); font('normal', 11.5); doc.text(`Date: ${dt}`, ML + CW, y + 4, { align: 'right' }); y += 9;
    para(D.title, { fs: 16.5, style: 'bold', center: true, after: 3 });
    /* student box */
    const bx = [['Name', who.name || ''], ['Roll number', who.roll || '']], by = y;
    doc.setDrawColor(150, 162, 176); doc.setLineWidth(0.25); doc.rect(ML, by, CW, 9);
    font('normal', 10.5, GREY); doc.text('Name', ML + 3, by + 6); doc.text('Roll number', ML + CW * 0.64, by + 6);
    font('bold', 11.5); doc.text(bx[0][1] || '', ML + 16, by + 6); doc.text(bx[1][1] || '', ML + CW * 0.64 + 22, by + 6);
    doc.line(ML + CW * 0.62, by, ML + CW * 0.62, by + 9); y = by + 14;

    heading('Aim'); para(D.aim);
    heading('Apparatus and software'); list(D.apparatus);
    heading('Theory'); block(D.theory);
    heading('Procedure'); list(D.procedure, true);
    { const T0 = (D.observations || [])[0]; if (T0) { const h0 = 16 + 8 + 6.6 * T0.rows.length + 8; need(h0 < 95 ? h0 + 14 : 48); } heading('Observations'); (D.observations || []).forEach(table); }
    if (D.figures && D.figures.length) { const F0 = D.figures[0]; let w0 = Math.min(F0.maxW || 150, CW), h0 = w0 * F0.h / F0.w; if (h0 > 105) h0 = 105; need(h0 + 32); heading(D.figHead || 'Graphs and flow pictures'); D.figures.forEach(figure); }
    heading('Calculations'); block(D.calc);
    heading('Result'); list(D.result);
    heading('Conclusion'); block(D.conclusion);
    heading('Sources of error and limitations'); list(D.errors);
    need(40); heading('Viva voce');
    D.viva.forEach((q, i) => { need(18); para(`Q${i + 1}. ${q[0]}`, { style: 'bold', after: 0.8 }); para(`Ans. ${q[1]}`, { after: 3 }); });
    /* signatures */
    need(34); y += 16; doc.setDrawColor(60, 70, 82); doc.setLineWidth(0.3);
    doc.line(ML, y, ML + 55, y); doc.line(ML + CW - 55, y, ML + CW, y); font('normal', 10.5, GREY);
    doc.text('Signature of the student', ML, y + 5); doc.text('Signature of the faculty', ML + CW, y + 5, { align: 'right' });
    doc.text('Marks / grade: ________', ML + CW / 2, y + 5, { align: 'center' });

    /* header, footer and preview watermark on every page */
    const N = doc.getNumberOfPages(), site = 'vyadhaerospace.online/' + (D.page || '');
    for (let p = 1; p <= N; p++) {
      doc.setPage(p);
      doc.setDrawColor(200, 207, 215); doc.setLineWidth(0.2); doc.line(ML, H - 14, ML + CW, H - 14);
      font('normal', 8.5, GREY); doc.text(`Performed on Vyadh Aerospace Virtual Labs  ·  ${site}`, ML, H - 9.5); doc.text(`Page ${p} of ${N}`, ML + CW, H - 9.5, { align: 'right' });
      if (p > 1) { font('italic', 9, GREY); doc.text(`Exp. ${who.no || ''}  ${D.short || ''}`.trim(), ML, 12); if (who.name) doc.text(who.name, ML + CW, 12, { align: 'right' }); doc.line(ML, 14, ML + CW, 14); }
      if (preview) {
        doc.saveGraphicsState(); doc.setGState(new doc.GState({ opacity: 0.2 }));
        font('bold', 80, [176, 48, 43]); doc.text('PREVIEW', W / 2 - 56, H * 0.36 + 44, { angle: 38 }); doc.text('PREVIEW', W / 2 - 56, H * 0.78 + 44, { angle: 38 });
        doc.restoreGraphicsState();
        doc.saveGraphicsState(); doc.setGState(new doc.GState({ opacity: 0.55 }));
        font('bold', 9, [176, 48, 43]); doc.text(`Preview copy. Unlock the clean record at ${site}`, W / 2, 7, { align: 'center' });
        doc.restoreGraphicsState();
      }
    }
    const nm = (D.file || 'Lab record') + (who.name ? ' - ' + who.name : '') + (preview ? ' (preview)' : '');
    doc.save(nm.replace(/[^\w .()-]+/g, ' ').replace(/\s+/g, ' ').trim() + '.pdf');
  }
  window.LabRecord = { open, make };
})();
