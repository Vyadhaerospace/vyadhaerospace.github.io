/* VSA-1 souvenir boarding pass, drawn in the browser on a canvas.
   Two sizes: 'wide' 1600x900 (WhatsApp, LinkedIn, X) and 'story' 1080x1920 (Instagram and WhatsApp status).
   Every pass carries the line that it is a souvenir and not a ticket. */
(function () {
  var LOGO_VB = [43.2, 38.1, 540.4, 126.5], LOGO = new Path2D('M220.62 62.88 L133.25 125.38 L161.62 154.38 L171.25 155.25 L177.00 150.00Z M218.38 55.62 L124.88 84.12 L81.25 76.12 L111.75 104.88 L136.88 109.12Z M45.25 40.75 L64.75 59.00 L124.12 73.00 L216.75 47.88 L231.12 41.75 L227.62 40.25Z M561.75 130.00 L560.88 131.12 L560.75 135.38 L560.88 161.00 L561.75 161.62 L581.12 161.38 L581.50 157.50 L580.50 156.12 L568.50 156.12 L567.25 154.88 L567.25 149.88 L567.88 148.25 L578.25 148.12 L579.00 147.50 L579.00 143.38 L578.25 142.62 L568.00 142.50 L567.25 141.38 L567.38 136.38 L568.50 135.50 L580.62 135.62 L581.50 134.50 L581.12 130.50 L580.38 129.88Z M301.88 130.12 L301.12 131.25 L301.38 161.25 L321.12 161.50 L321.50 157.25 L320.38 156.00 L308.50 156.12 L307.75 155.38 L307.88 148.50 L308.50 148.00 L318.62 147.88 L319.38 147.25 L319.62 143.38 L318.62 142.75 L308.50 142.75 L307.62 141.62 L307.62 136.50 L308.75 135.50 L320.88 135.50 L321.62 134.62 L321.25 130.50 L319.88 129.88Z M501.88 130.25 L500.62 129.75 L495.88 129.88 L494.38 131.00 L493.88 133.88 L485.12 157.12 L484.12 158.50 L484.12 161.38 L489.75 161.50 L492.00 156.12 L493.75 154.75 L504.38 154.88 L506.38 157.88 L507.50 161.38 L514.00 161.38 L512.62 155.88 L506.62 142.00 L503.75 133.38Z M498.62 138.38 L499.88 139.38 L502.75 148.38 L501.25 149.50 L495.38 149.38 L494.62 148.38 L496.50 142.50Z M473.50 132.12 L468.62 130.00 L454.38 129.88 L453.38 130.38 L452.88 132.00 L452.88 160.75 L453.50 161.62 L459.50 161.25 L459.75 152.50 L460.88 151.12 L470.12 150.62 L475.12 147.38 L476.62 144.38 L477.38 140.38 L476.50 136.25Z M459.62 136.25 L461.12 135.50 L468.25 136.12 L470.25 138.75 L470.12 142.75 L468.25 144.50 L466.00 145.38 L460.62 145.38 L459.62 143.38Z M335.50 130.12 L334.88 131.25 L335.12 161.25 L340.50 161.62 L341.25 161.12 L341.25 151.50 L342.12 150.38 L343.88 150.25 L346.12 151.38 L352.12 161.25 L359.00 161.62 L358.75 159.75 L352.62 150.00 L352.75 149.00 L357.00 145.25 L358.50 142.12 L358.62 137.75 L356.38 133.12 L351.25 130.12Z M341.25 136.12 L342.38 135.38 L349.50 136.00 L351.88 139.00 L351.38 141.75 L349.12 144.12 L342.00 144.12 L341.25 143.38Z M276.75 130.25 L275.25 129.75 L270.25 129.88 L269.38 130.50 L258.00 160.50 L258.25 161.50 L264.50 161.38 L266.88 155.62 L268.75 154.75 L279.00 154.88 L280.00 155.88 L282.12 161.38 L288.62 161.50 L288.75 160.25Z M273.25 137.88 L275.00 140.62 L277.38 148.62 L276.12 149.50 L270.12 149.50 L269.25 148.00 L271.12 143.62 L271.50 140.75Z M534.62 129.38 L529.75 130.50 L524.38 134.62 L521.38 140.25 L520.62 147.50 L521.62 152.25 L523.62 156.00 L526.00 158.62 L530.25 161.25 L537.62 162.50 L543.12 161.25 L545.50 160.00 L550.00 154.75 L550.25 153.00 L549.12 152.12 L545.38 151.25 L544.25 151.75 L541.62 154.88 L538.50 156.50 L533.88 156.25 L530.12 153.62 L527.88 150.12 L527.38 144.25 L528.00 140.88 L531.75 136.50 L535.00 135.38 L538.00 135.38 L540.38 136.25 L544.50 140.50 L549.50 139.88 L550.12 137.75 L546.25 132.62 L543.75 130.75 L538.50 129.38Z M385.62 129.38 L380.25 130.75 L376.50 133.38 L373.88 136.38 L371.50 142.38 L371.38 150.12 L374.25 156.12 L378.12 159.75 L381.25 161.38 L388.38 162.50 L393.38 161.50 L395.38 160.50 L400.00 156.50 L402.25 153.12 L403.75 148.75 L403.88 143.75 L402.12 138.25 L399.88 134.75 L397.25 132.25 L393.25 130.12Z M386.62 135.25 L390.25 135.50 L393.12 136.88 L395.25 139.38 L396.62 143.50 L396.38 149.50 L395.25 152.25 L393.00 154.62 L388.25 156.75 L384.75 156.50 L380.88 154.00 L377.62 148.25 L377.75 143.38 L379.50 139.50 L382.38 136.62Z M425.25 129.25 L420.25 130.62 L417.00 133.38 L415.25 136.50 L415.38 141.75 L416.88 144.38 L419.25 146.38 L422.75 147.88 L430.62 149.50 L433.00 151.88 L432.75 154.38 L429.50 156.62 L426.12 156.75 L422.38 155.12 L419.62 151.62 L414.62 152.00 L414.00 153.88 L415.50 157.50 L418.62 160.25 L421.62 161.50 L427.62 162.50 L433.38 161.38 L436.62 159.62 L438.62 157.00 L439.88 151.50 L438.38 147.75 L435.00 144.62 L430.62 142.88 L423.62 141.50 L421.62 139.62 L421.50 137.38 L424.00 135.50 L428.38 135.25 L431.25 136.50 L433.75 139.62 L438.62 139.38 L439.12 137.75 L437.25 133.38 L434.00 130.62 L431.00 129.62Z M453.12 40.38 L452.50 41.38 L452.75 107.88 L454.00 108.50 L482.75 108.25 L486.88 107.88 L491.25 106.62 L496.88 104.00 L501.62 100.38 L507.38 93.75 L510.12 88.38 L511.62 81.00 L512.50 79.25 L512.50 69.88 L510.12 60.25 L506.25 53.25 L502.25 48.50 L499.12 45.88 L493.88 43.00 L486.00 40.50Z M466.75 51.75 L479.12 51.62 L485.25 53.00 L489.62 55.25 L492.00 57.25 L496.12 62.75 L497.75 66.88 L498.38 72.12 L497.75 81.88 L493.62 90.00 L491.75 92.12 L487.25 95.25 L483.50 96.62 L475.50 97.38 L468.38 97.50 L466.25 96.38 L465.88 52.62Z M402.50 40.62 L400.50 44.00 L397.62 53.00 L377.88 104.38 L377.38 107.88 L378.62 108.50 L390.62 108.38 L392.38 105.00 L395.50 95.75 L397.12 94.50 L421.38 94.38 L423.75 95.00 L428.38 108.00 L430.38 108.50 L442.12 108.25 L442.38 106.88 L427.75 68.88 L419.25 46.12 L418.88 43.75 L417.25 40.62Z M409.38 56.00 L410.38 56.62 L412.62 62.25 L415.38 71.50 L418.88 80.12 L419.12 82.38 L418.38 82.88 L400.88 83.00 L400.25 82.50 L402.62 74.12 L406.38 65.25Z M580.62 40.38 L568.38 40.25 L567.88 40.75 L567.75 66.25 L567.12 67.25 L538.25 67.38 L537.50 66.12 L537.50 41.00 L535.88 40.25 L524.12 40.62 L524.00 107.62 L524.62 108.50 L536.38 108.50 L537.38 108.00 L537.62 79.88 L538.38 79.12 L567.12 79.25 L567.75 80.25 L567.75 107.62 L569.38 108.62 L579.75 108.50 L581.12 107.88 L581.25 41.12Z M384.62 40.25 L371.00 40.50 L354.62 67.12 L352.88 65.88 L337.25 40.38 L323.62 40.62 L323.62 41.75 L330.25 53.38 L347.00 80.75 L347.50 83.00 L347.38 107.62 L347.88 108.25 L359.38 108.62 L360.50 107.88 L360.75 82.38 L361.38 79.75 L385.00 42.00Z M254.75 40.38 L254.38 41.62 L278.12 107.62 L281.12 108.62 L293.50 108.38 L296.12 103.12 L299.00 93.50 L300.00 92.00 L309.12 64.88 L317.12 43.62 L317.38 40.50 L304.75 40.25 L304.12 40.75 L296.50 61.88 L293.75 71.25 L292.62 73.12 L291.38 78.12 L290.25 79.88 L290.00 82.25 L287.62 89.12 L286.50 90.12 L285.50 89.50 L268.62 41.12 L267.25 40.25Z');
  var C = { ink: '#222529', mute: '#5B6E82', faint: '#8C9BAD', line: 'rgba(34,37,41,.13)', navy: '#26292D', paper: '#FBFAF6', strip: '#F3EEE4', saffron: '#E8801C', teal: '#0E8A6A', land: '#B4462B', sky: '#A9D2FF', sea: '#E9F0F7', landFill: '#D3DCE6' };
  var G = { paper: '#FCF7EC', strip: '#F2E7CF', sea: '#F3ECDD', landFill: '#E2D6BC' };
  var SITE = 'vyadhaerospace.online/boarding-pass';
  var MU = Math.asin(1 / 1.7);

  function font(ctx, w, s, wide) { ctx.font = w + ' ' + s + 'px Archivo, system-ui, sans-serif'; try { ctx.fontStretch = wide ? 'semi-expanded' : 'normal'; } catch (e) {} }
  function spacing(ctx, px) { try { ctx.letterSpacing = px + 'px'; } catch (e) {} }
  function rr(ctx, x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function fit(ctx, text, w, size, min, wt, wide) { var s = size; font(ctx, wt, s, wide); while (ctx.measureText(text).width > w && s > min) { s -= 1; font(ctx, wt, s, wide); } if (ctx.measureText(text).width > w) { while (text.length > 1 && ctx.measureText(text + '\u2026').width > w) text = text.slice(0, -1); text += '\u2026'; } return text; }
  function label(ctx, t, x, y, col, size) { font(ctx, 600, size || 15); spacing(ctx, 2.2); ctx.fillStyle = col || C.faint; ctx.fillText(t.toUpperCase(), x, y); spacing(ctx, 0); }
  function wrap(ctx, text, max) { var words = text.split(' '), out = [], line = ''; words.forEach(function (w) { var t = line ? line + ' ' + w : w; if (ctx.measureText(t).width > max && line) { out.push(line); line = w; } else line = t; }); out.push(line); return out; }
  function hm(min) { return Math.floor(min / 60) + ' h ' + String(min % 60).padStart(2, '0') + ' min'; }
  function seat(name, a, b) { var s = (name || '').trim().toUpperCase() + a + b, h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } h >>>= 0; return (2 + h % 13) + 'ABCD'[(h >>> 8) % 4]; }

  function sky(ctx, W, H) {
    var g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#1A1C1F'); g.addColorStop(0.5, '#2D3136'); g.addColorStop(0.82, '#393E45'); g.addColorStop(1, '#191B1E');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    var r = ctx.createRadialGradient(W * 0.86, H * 0.2, 0, W * 0.86, H * 0.2, Math.max(W, H) * 0.7); r.addColorStop(0, 'rgba(240,160,104,.30)'); r.addColorStop(0.45, 'rgba(240,160,104,.08)'); r.addColorStop(1, 'rgba(240,160,104,0)');
    ctx.fillStyle = r; ctx.fillRect(0, 0, W, H);
    return g;
  }
  function plane(ctx, img, x, y, w, glow) {
    if (!img || !img.width) return;
    var h = w * img.height / img.width, nx = x + w * 0.997, ny = y + h * 0.858, L = w * 0.62;
    [1, -1].forEach(function (s) {
      var gx = nx - L * Math.cos(MU), gy = ny + s * L * Math.sin(MU), lg = ctx.createLinearGradient(nx, ny, gx, gy);
      lg.addColorStop(0, 'rgba(169,210,255,' + (glow ? 0.55 : 0.4) + ')'); lg.addColorStop(1, 'rgba(169,210,255,0)');
      ctx.strokeStyle = lg; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(nx, ny); ctx.lineTo(gx, gy); ctx.stroke();
    });
    ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 18; ctx.drawImage(img, x, y, w, h); ctx.restore();
  }
  function logo(ctx, x, y, h, col) { var k = h / LOGO_VB[3]; ctx.save(); ctx.translate(x, y); ctx.scale(k, k); ctx.translate(-LOGO_VB[0], -LOGO_VB[1]); ctx.fillStyle = col; ctx.fill(LOGO, 'evenodd'); ctx.restore(); return LOGO_VB[2] * k; }
  function goldFill(ctx, x0, y0, x1, y1) { var g = ctx.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, '#A9802F'); g.addColorStop(0.35, '#E9CD86'); g.addColorStop(0.55, '#F7E7B5'); g.addColorStop(0.8, '#C49A45'); g.addColorStop(1, '#9A7329'); return g; }

  function map(ctx, o, x, y, w, h, gold) {
    var P = o.pts, x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    P.forEach(function (p) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); });
    var cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, sw = Math.max(x1 - x0, 70) * 1.5, sh = Math.max(y1 - y0, 70) * 1.5;
    var k = Math.min(w / sw, h / sh);
    ctx.save(); rr(ctx, x, y, w, h, 16); ctx.clip();
    ctx.fillStyle = gold ? G.sea : C.sea; ctx.fillRect(x, y, w, h);
    ctx.save(); ctx.translate(x + w / 2, y + h / 2); ctx.scale(k, k); ctx.translate(-cx, -cy);
    if (o.landPath) { ctx.fillStyle = gold ? G.landFill : C.landFill; ctx.fill(o.landPath); }
    ctx.restore();
    var T = function (p) { return [x + w / 2 + (p[0] - cx) * k, y + h / 2 + (p[1] - cy) * k]; };
    var n = P.length - 1, step = o.land.length / n;
    for (var i = 0; i < n; i++) {
      var onLand = o.land.charAt(Math.min(o.land.length - 1, Math.floor((i + 0.5) * step))) === '1', a = T(P[i]), b = T(P[i + 1]);
      ctx.strokeStyle = onLand ? C.land : C.teal; ctx.lineWidth = onLand ? 3 : 5; ctx.lineCap = 'round';
      ctx.setLineDash(onLand ? [2, 9] : []); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
    }
    ctx.setLineDash([]);
    [[P[0], o.a.code], [P[n], o.b.code]].forEach(function (q, i) {
      var t = T(q[0]); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(t[0], t[1], 8, 0, 7); ctx.fill();
      ctx.fillStyle = C.navy; ctx.beginPath(); ctx.arc(t[0], t[1], 5, 0, 7); ctx.fill();
      font(ctx, 700, 16); ctx.fillStyle = C.ink; var tw = ctx.measureText(q[1]).width, lx = t[0] + 12, ly = t[1] + 6;
      if (lx + tw > x + w - 8) lx = t[0] - 12 - tw; ctx.fillText(q[1], lx, ly);
    });
    ctx.restore();
    ctx.strokeStyle = C.line; ctx.lineWidth = 1.5; rr(ctx, x, y, w, h, 16); ctx.stroke();
  }
  function key(ctx, x, y) {
    font(ctx, 500, 15); ctx.lineWidth = 4; ctx.strokeStyle = C.teal; ctx.beginPath(); ctx.moveTo(x, y - 5); ctx.lineTo(x + 26, y - 5); ctx.stroke();
    ctx.fillStyle = C.mute; ctx.fillText('Mach 1.7 over sea', x + 34, y); var w = ctx.measureText('Mach 1.7 over sea').width + 58;
    ctx.lineWidth = 3; ctx.strokeStyle = C.land; ctx.setLineDash([2, 7]); ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x + w, y - 5); ctx.lineTo(x + w + 26, y - 5); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillText('Mach 0.95 over land', x + w + 34, y);
  }
  function qr(ctx, url, x, y, s) {
    if (typeof qrcode !== 'function') return;
    var q = qrcode(0, 'M'); q.addData(url); q.make(); var n = q.getModuleCount(), m = s / (n + 2);
    ctx.fillStyle = '#fff'; ctx.fillRect(x, y, s, s); ctx.fillStyle = C.navy;
    for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) if (q.isDark(r, c)) ctx.fillRect(Math.round(x + (c + 1) * m), Math.round(y + (r + 1) * m), Math.ceil(m), Math.ceil(m));
  }
  function codes(ctx, o, x, w, base, size, gold) {
    font(ctx, 600, size, true); while (size > 40 && ctx.measureText(o.a.code + o.b.code).width + size * 1.7 > w) { size -= 2; font(ctx, 600, size, true); } ctx.fillStyle = C.ink; ctx.textAlign = 'left'; ctx.fillText(o.a.code, x, base);
    var aw = ctx.measureText(o.a.code).width; ctx.textAlign = 'right'; ctx.fillText(o.b.code, x + w, base);
    var bw = ctx.measureText(o.b.code).width; ctx.textAlign = 'left';
    var l0 = x + aw + 26, l1 = x + w - bw - 26, ly = base - size * 0.36;
    ctx.strokeStyle = gold ? '#B48A3A' : C.faint; ctx.lineWidth = 2; ctx.setLineDash([3, 8]); ctx.beginPath(); ctx.moveTo(l0, ly); ctx.lineTo(l1, ly); ctx.stroke(); ctx.setLineDash([]);
    var px = (l0 + l1) / 2; ctx.save(); ctx.translate(px, ly); ctx.fillStyle = gold ? '#B48A3A' : C.saffron;
    var sc = size / 52; ctx.scale(sc, sc); ctx.fill(new Path2D('M14 0L5 -1.6 -2 -2 -7.5 -9 -10 -9 -6.6 -2 -11 -1.7 -13.2 -5 -14.8 -5 -13.4 0 -14.8 5 -13.2 5 -11 1.7 -6.6 2 -10 9 -7.5 9 -2 2 5 1.6Z')); ctx.restore();
    font(ctx, 600, Math.round(size * 0.155)); spacing(ctx, 1.5); ctx.fillStyle = gold ? '#9A7329' : C.teal; ctx.textAlign = 'center'; ctx.fillText('MACH 1.7', px, ly - size * 0.3); ctx.textAlign = 'left'; spacing(ctx, 0);
    font(ctx, 400, Math.round(size * 0.24)); ctx.fillStyle = C.mute; ctx.fillText(o.a.name, x, base + size * 0.42); ctx.textAlign = 'right'; ctx.fillText(o.b.name, x + w, base + size * 0.42); ctx.textAlign = 'left';
  }
  function field(ctx, lab, val, x, y, w, size, col, gold) { label(ctx, lab, x, y, gold ? '#A08550' : C.faint, size > 34 ? 15 : 14); var t = fit(ctx, val, w, size, 16, 500); ctx.fillStyle = col || C.ink; ctx.fillText(t, x, y + size + 10); }
  function strip(ctx, x, y, w, h, gold, lines) {
    ctx.fillStyle = gold ? G.strip : C.strip; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = C.ink; var lh = lines.size * 1.35, ty = y + (h - lh * lines.rows.length) / 2 + lines.size;
    lines.rows.forEach(function (r, i) { var cx = x + lines.pad; r.forEach(function (seg) { font(ctx, seg[0] ? 700 : 400, lines.size); ctx.fillStyle = seg[0] ? C.ink : C.mute; ctx.fillText(seg[1], cx, ty + i * lh); cx += ctx.measureText(seg[1]).width; }); });
  }
  var NOT_TICKET_B = 'Souvenir pass. Not a ticket. ', NOT_TICKET = 'VSA-1 is a design concept by Vyadh Aerospace. No flights are scheduled, booked or sold.';

  function card(lc, X, Y, CW, CH, R, gold) { lc.save(); rr(lc, X, Y, CW, CH, R); lc.fillStyle = gold ? G.paper : C.paper; lc.fill(); lc.clip(); }
  function finish(ctx, layer, notches, r) {
    var lc = layer.getContext('2d'); lc.restore(); lc.save(); lc.globalCompositeOperation = 'destination-out';
    notches.forEach(function (p) { lc.beginPath(); lc.arc(p[0], p[1], r, 0, 7); lc.fill(); }); lc.restore();
    ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 50; ctx.shadowOffsetY = 24; ctx.drawImage(layer, 0, 0); ctx.restore();
  }
  function stubHead(lc, o, x, y, gold, big) {
    if (gold) {
      label(lc, 'Flyer number', x, y, '#A08550', 14);
      lc.fillStyle = goldFill(lc, x, y + 10, x + 260, y + 80); font(lc, 600, big, true); lc.fillText('\u2116 ' + String(o.gold.n).padStart(4, '0'), x, y + big + 6);
    } else {
      label(lc, 'Route', x, y, null, 14); var t = fit(lc, o.a.code + ' \u2013 ' + o.b.code, 280, big * 0.82, 24, 600, true); lc.fillStyle = C.ink; lc.fillText(t, x, y + big + 2);
    }
  }

  function drawWide(ctx, o, layer) {
    var W = 1600, H = 900, gold = !!o.gold, name = (o.name || '').trim().toUpperCase();
    sky(ctx, W, H);
    plane(ctx, o.img, 880, 38, 640, gold);
    logo(ctx, 80, 62, 40, '#fff');
    var head = o.a.name + ' to ' + o.b.name; font(ctx, 300, 58, true); head = fit(ctx, head, 780, 58, 40, 300, true); ctx.fillStyle = '#fff'; ctx.fillText(head, 80, 176);
    font(ctx, 400, 30); ctx.fillStyle = C.sky; ctx.fillText(hm(o.tv) + ' at Mach 1.7, ' + hm(o.ts - o.tv).replace(/^0 h /, '') + ' sooner than today', 80, 224);
    var X = 80, Y = 270, CW = 1440, CH = 562, SX = X + 1080, HB = 92, lc = layer.getContext('2d');
    lc.setTransform(1, 0, 0, 1, 0, 0); lc.clearRect(0, 0, W, H); lc.textBaseline = 'alphabetic';
    card(lc, X, Y, CW, CH, 26, gold);
    lc.fillStyle = gold ? goldFill(lc, X, Y, X + CW, Y + HB) : C.navy; lc.fillRect(X, Y, CW, HB);
    var hcol = gold ? C.navy : '#fff';
    var lw = logo(lc, X + 44, Y + 27, 38, hcol);
    font(lc, 500, 22); lc.fillStyle = gold ? 'rgba(38,41,45,.8)' : C.sky; lc.fillText(gold ? 'Founding Flyer pass' : 'Souvenir boarding pass', X + 44 + lw + 28, Y + 54);
    font(lc, 700, 26, true); lc.fillStyle = hcol; lc.textAlign = 'right'; lc.fillText('VSA-1', SX - 40, Y + 56); lc.textAlign = 'left';
    label(lc, gold ? 'Founding Flyer' : 'Souvenir', SX + 40, Y + 53, gold ? 'rgba(38,41,45,.75)' : C.sky, 16);
    var bx = X + 48, by = Y + HB;
    codes(lc, o, bx, 560, by + 124, 96, gold);
    field(lc, 'Passenger', name || 'YOUR NAME', bx, by + 222, 430, 34, name ? C.ink : C.faint, gold);
    field(lc, 'Seat', o.seat, bx + 460, by + 222, 100, 34, null, gold);
    lc.fillStyle = C.line; lc.fillRect(bx, by + 296, 560, 1.5);
    field(lc, 'VSA-1', hm(o.tv), bx, by + 330, 180, 30, gold ? '#8A6420' : C.teal, gold);
    field(lc, 'Today', hm(o.ts), bx + 196, by + 330, 180, 30, C.mute, gold);
    field(lc, 'You save', hm(o.ts - o.tv), bx + 392, by + 330, 170, 30, C.ink, gold);
    map(lc, o, bx + 600, by + 30, 384, 300, gold);
    key(lc, bx + 600, by + 372);
    font(lc, 400, 15); lc.fillStyle = C.faint; lc.fillText(o.km.toLocaleString('en-IN') + ' km, cruise at 17 km altitude', bx + 600, by + 400);
    lc.strokeStyle = 'rgba(34,37,41,.22)'; lc.lineWidth = 2; lc.setLineDash([2, 10]); lc.beginPath(); lc.moveTo(SX, Y + HB + 30); lc.lineTo(SX, Y + CH - 86); lc.stroke(); lc.setLineDash([]);
    var sx = SX + 40, sw = CW - (SX - X) - 80;
    stubHead(lc, o, sx, by + 52, gold, 58);
    field(lc, 'Passenger', name || 'YOUR NAME', sx, by + 158, sw, 24, name ? C.ink : C.faint, gold);
    field(lc, 'Seat', o.seat, sx, by + 236, 110, 30, null, gold);
    qr(lc, o.url, sx + sw - 112, by + 222, 112);
    font(lc, 500, 15); lc.fillStyle = C.mute; lc.textAlign = 'right'; lc.fillText('Scan to make yours', sx + sw, by + 358); lc.textAlign = 'left';
    strip(lc, X, Y + CH - 58, CW, 58, gold, { size: 19, pad: 48, rows: [[[1, NOT_TICKET_B], [0, NOT_TICKET]]] });
    finish(ctx, layer, [[SX, Y], [SX, Y + CH]], 20);
    font(ctx, 400, 22); ctx.fillStyle = '#B8C8D8'; ctx.fillText(SITE, 80, 872);
    ctx.textAlign = 'right'; ctx.fillStyle = '#7F93A8'; ctx.fillText(gold ? 'Thank you for backing India\u2019s supersonic airliner' : 'Make your own pass', W - 80, 872); ctx.textAlign = 'left';
  }

  function drawStory(ctx, o, layer) {
    var W = 1080, H = 1920, gold = !!o.gold, name = (o.name || '').trim().toUpperCase();
    sky(ctx, W, H);
    font(ctx, 300, 70, true); var L = wrap(ctx, o.a.name + ' to ' + o.b.name, W - 160), hy = 260 + (L.length - 1) * 80;
    plane(ctx, o.img, 70, hy + 140, 960, gold);
    logo(ctx, 80, 100, 48, '#fff');
    font(ctx, 300, 70, true); ctx.fillStyle = '#fff'; L.forEach(function (l, i) { ctx.fillText(l, 80, 260 + i * 80); });
    font(ctx, 400, 36); ctx.fillStyle = C.sky; ctx.fillText(hm(o.tv) + ' at Mach 1.7', 80, hy + 62);
    font(ctx, 400, 30); ctx.fillStyle = '#B8C8D8'; ctx.fillText(hm(o.ts - o.tv) + ' sooner than today', 80, hy + 108);
    var X = 70, Y = 730, CW = 940, CH = 1110, HB = 112, lc = layer.getContext('2d');
    lc.setTransform(1, 0, 0, 1, 0, 0); lc.clearRect(0, 0, W, H); lc.textBaseline = 'alphabetic';
    card(lc, X, Y, CW, CH, 32, gold);
    lc.fillStyle = gold ? goldFill(lc, X, Y, X + CW, Y + HB) : C.navy; lc.fillRect(X, Y, CW, HB);
    var hcol = gold ? C.navy : '#fff';
    logo(lc, X + 50, Y + 34, 44, hcol);
    font(lc, 500, 24); lc.fillStyle = gold ? 'rgba(38,41,45,.8)' : C.sky; lc.textAlign = 'right'; lc.fillText(gold ? 'Founding Flyer pass' : 'Souvenir boarding pass', X + CW - 50, Y + 66); lc.textAlign = 'left';
    var bx = X + 56, bw = CW - 112, by = Y + HB, PY = by + 712;
    codes(lc, o, bx, bw, by + 156, 132, gold);
    field(lc, 'Passenger', name || 'YOUR NAME', bx, by + 262, 560, 40, name ? C.ink : C.faint, gold);
    field(lc, 'Seat', o.seat, bx + 640, by + 262, 180, 40, null, gold);
    lc.fillStyle = C.line; lc.fillRect(bx, by + 350, bw, 1.5);
    field(lc, 'VSA-1', hm(o.tv), bx, by + 392, 260, 34, gold ? '#8A6420' : C.teal, gold);
    field(lc, 'Today', hm(o.ts), bx + 286, by + 392, 260, 34, C.mute, gold);
    field(lc, 'You save', hm(o.ts - o.tv), bx + 572, by + 392, 256, 34, C.ink, gold);
    map(lc, o, bx, by + 466, bw, 170, gold);
    key(lc, bx, by + 668);
    lc.strokeStyle = 'rgba(34,37,41,.22)'; lc.lineWidth = 2; lc.setLineDash([2, 10]); lc.beginPath(); lc.moveTo(X + 40, PY); lc.lineTo(X + CW - 40, PY); lc.stroke(); lc.setLineDash([]);
    stubHead(lc, o, bx, PY + 54, gold, 66);
    font(lc, 500, 19); lc.fillStyle = C.mute; lc.fillText('Scan to make yours', bx, PY + 172);
    qr(lc, o.url, X + CW - 56 - 150, PY + 28, 150);
    strip(lc, X, Y + CH - 80, CW, 80, gold, { size: 20, pad: 56, rows: [[[1, NOT_TICKET_B], [0, 'VSA-1 is a design concept by Vyadh Aerospace.']], [[0, 'No flights are scheduled, booked or sold.']]] });
    finish(ctx, layer, [[X, PY], [X + CW, PY]], 22);
    font(ctx, 400, 26); ctx.fillStyle = '#B8C8D8'; ctx.textAlign = 'center'; ctx.fillText(SITE, W / 2, 1886); ctx.textAlign = 'left';
  }

  window.VPass = {
    seat: seat, hm: hm,
    size: function (fmt) { return fmt === 'story' ? [1080, 1920] : [1600, 900]; },
    draw: function (canvas, o) {
      var s = this.size(o.fmt); if (canvas.width !== s[0]) canvas.width = s[0]; if (canvas.height !== s[1]) canvas.height = s[1];
      var ctx = canvas.getContext('2d'); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, s[0], s[1]); ctx.textBaseline = 'alphabetic';
      var layer = canvas.__layer || (canvas.__layer = document.createElement('canvas')); layer.width = s[0]; layer.height = s[1];
      (o.fmt === 'story' ? drawStory : drawWide)(ctx, o, layer);
    }
  };
})();
