/*! (c) 2026 Vyadh Aerospace Private Limited. All rights reserved. Copying is not permitted: https://vyadhaerospace.online/terms.html */
(function () {
  "use strict";
  var T = window.TT, D = Math.PI / 180, $ = function (i) { return document.getElementById(i); };
  var SUP = [
    ["M", "Test-section Mach number", "", 3, 1.5, 3.5, 0.05], ["H", "Test section, square side", "mm", 25, 15, 60, 1], ["p0", "Settling-chamber pressure", "bar absolute", 5, 1.5, 12, 0.1],
    ["Lt", "Test-section length", "mm", 60, 30, 200, 5], ["mg", "Second throat, opening above the starting limit", "%", 25, 0, 40, 1], ["V", "Air tank volume", "litres", 500, 50, 3000, 50],
    ["pt", "Air tank pressure", "bar gauge", 10, 4, 30, 0.5], ["fad", "Compressor free air delivery", "litres/min", 300, 50, 3000, 50], ["w", "Wedge model half angle", "degrees", 10, 3, 15, 1]];
  var SUB = [
    ["V", "Air speed in the test section", "m/s", 30, 5, 45, 1], ["a", "Test section, square side", "mm", 150, 100, 300, 5], ["Lt", "Test-section length", "mm", 400, 200, 1000, 10],
    ["CR", "Contraction area ratio", "", 7.11, 4, 12, 0.01], ["Df", "Fan diameter", "mm", 250, 130, 630, 10], ["ang", "Diffuser, full cone angle", "degrees", 6, 3, 12, 0.5],
    ["nS", "Number of screens", "", 2, 0, 4, 1], ["beta", "Screen open area", "%", 62, 45, 75, 1], ["eta", "Fan and motor efficiency", "%", 50, 25, 75, 1]];
  var last = {};
  function f(x, n) { return x == null || !isFinite(x) ? "–" : (Math.abs(x) < Math.pow(10, -n) / 2 ? 0 : x).toLocaleString("en-IN", { minimumFractionDigits: n, maximumFractionDigits: n }).replace("-", "\u2212"); }
  function form(id, list) {
    $(id).innerHTML = list.map(function (q) {
      var k = id + "_" + q[0], a = ' min="' + q[4] + '" max="' + q[5] + '" step="' + q[6] + '" value="' + q[3] + '"';
      return '<div class="f"><label for="' + k + '">' + q[1] + (q[2] ? "<small>" + q[2] + "</small>" : "") + '</label><input id="' + k + '" type="number" inputmode="decimal"' + a + '><input class="rg" type="range" tabindex="-1" aria-label="' + q[1] + ' slider"' + a + "></div>";
    }).join("");
    list.forEach(function (q) {
      var n = $(id + "_" + q[0]), r = n.nextSibling;
      n.addEventListener("input", function () { r.value = n.value; draw(id); });
      n.addEventListener("change", function () { var v = parseFloat(n.value); if (!isFinite(v)) v = q[3]; v = Math.min(q[5], Math.max(q[4], v)); n.value = v; r.value = v; draw(id); });
      r.addEventListener("input", function () { n.value = r.value; draw(id); });
    });
  }
  function vals(id, list) { var o = {}; list.forEach(function (q) { var v = parseFloat($(id + "_" + q[0]).value); if (!isFinite(v)) v = q[3]; o[q[0]] = Math.min(q[5], Math.max(q[4], v)); }); return o; }
  function supIn(v) {
    var kmin = 1 / T.nsP0(v.M) / T.AAs(v.M);
    return { M: v.M, H: v.H / 1e3, W: v.H / 1e3, p0: v.p0 * 1e5, T0: 300, Lt: v.Lt / 1e3, k2: Math.min(1, kmin * (1 + v.mg / 100)), tankV: v.V / 1e3, tankP: v.pt * 1e5 + T.PATM, fad: v.fad / 6e4, wedge: v.w * D, dpReg: 1e5 };
  }
  function subIn(v) { return { V: v.V, a: v.a / 1e3, Lt: v.Lt / 1e3, CR: v.CR, hc: 0.006, hct: 0.0003, hct2: 1.5e-5, hcL: 0.05, beta: v.beta / 100, dw: 0.00025, nS: v.nS, Df: v.Df / 1e3, ang: v.ang * D, eta: v.eta / 100, T: 300, p: T.PATM, chord: v.a / 3e3 }; }
  function out(id, rows) { $(id).innerHTML = rows.map(function (r) { return "<div><span>" + r[0] + "</span><b>" + r[1] + "</b></div>"; }).join(""); }
  function checks(id, list) { $(id).innerHTML = list.map(function (c) { return '<li class="' + (c[0] ? "ok" : "no") + '"><i aria-hidden="true">' + (c[0] ? "✓" : "!") + "</i><span><b>" + c[1] + "</b> " + c[2] + "</span></li>"; }).join(""); }
  function table(id, rows) { $(id).innerHTML = "<tr><th>Part</th><th>Size</th><th>Notes</th></tr>" + rows.map(function (r) { return "<tr><td>" + r[0] + "</td><td>" + r[1] + "</td><td>" + r[2] + "</td></tr>"; }).join(""); }

  /* side view. secs: [name, length m, y0 half height, y1 half height, shape, colour]; ex: how many times heights are stretched */
  function side(id, secs, ex, desc, extra) {
    var tot = 0, hm = 0; secs.forEach(function (s) { tot += s[1]; hm = Math.max(hm, s[2], s[3]); });
    var W = 1080, pad = 14, sc = (W - 2 * pad) / tot, cy = 66 + hm * sc * ex, H = cy + hm * sc * ex + 74, x = pad, g = "", up = [], dn = [], tx = "", row = 0;
    secs.forEach(function (s) {
      var w = s[1] * sc, n = 24, i, a = [], b = [], y, yy;
      for (i = 0; i <= n; i++) { y = s[4] ? s[4](i / n) : s[2] + (s[3] - s[2]) * i / n; yy = y * sc * ex; a.push((x + w * i / n).toFixed(1) + "," + (cy - yy).toFixed(1)); b.unshift((x + w * i / n).toFixed(1) + "," + (cy + yy).toFixed(1)); }
      g += '<polygon points="' + a.concat(b).join(" ") + '" fill="' + s[5] + '"/>'; up = up.concat(a); dn = dn.concat(b.slice().reverse());
      var small = w < 92; row = small ? 1 - row : 0; var ty = small && row ? 20 : 40, mx = x + w / 2;
      tx += '<line x1="' + mx.toFixed(1) + '" x2="' + mx.toFixed(1) + '" y1="' + (ty + 5) + '" y2="' + (cy - (s[4] ? s[4](0.5) : (s[2] + s[3]) / 2) * sc * ex - 5).toFixed(1) + '" stroke="#6b6f76" stroke-width="1"/>';
      tx += '<text x="' + mx.toFixed(1) + '" y="' + ty + '" text-anchor="middle" fill="#ECE8E1" font-size="14">' + s[0] + "</text>";
      var by = H - 40; tx += '<path d="M' + (x + 1).toFixed(1) + " " + by + "V" + (by + 8) + "M" + (x + 1).toFixed(1) + " " + (by + 4) + "H" + (x + w - 1).toFixed(1) + "M" + (x + w - 1).toFixed(1) + " " + by + "V" + (by + 8) + '" stroke="#8C877E" fill="none"/>';
      if (w > 26) tx += '<text x="' + mx.toFixed(1) + '" y="' + (by + (small && row ? 38 : 24)) + '" text-anchor="middle" fill="#B3AEA4" font-size="13">' + f(s[1] * 1000, 0) + "</text>";
      x += w;
    });
    $(id).innerHTML = '<svg viewBox="0 0 ' + W + " " + H.toFixed(0) + '" role="img" aria-label="' + desc + '">' + g + '<polyline points="' + up.join(" ") + '" fill="none" stroke="#ECE8E1" stroke-width="2.4"/><polyline points="' + dn.join(" ") + '" fill="none" stroke="#ECE8E1" stroke-width="2.4"/>' + (extra ? extra(function (m) { return pad + m * sc; }, cy, sc * ex) : "") + tx + "</svg>";
  }
  function chart(M, p0) {
    var W = Math.max(300, Math.min(700, $("s_ch").clientWidth - 40 || 640)), H = W < 480 ? 290 : 330, L = 52, B = 44, R = 14, Tp = 14, x = function (m) { return L + (m - 1.5) / 2 * (W - L - R); }, y = function (v) { return H - B - Math.log(v) / Math.log(100) * (H - B - Tp); }, s = "";
    [1, 2, 5, 10, 20, 50, 100].forEach(function (v) { s += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y(v) + '" y2="' + y(v) + '" stroke="rgba(233,230,223,.12)"/><text x="' + (L - 8) + '" y="' + (y(v) + 4) + '" text-anchor="end" font-size="13" fill="#B3AEA4">' + v + "</text>"; });
    [1.5, 2, 2.5, 3, 3.5].forEach(function (m) { s += '<text x="' + x(m) + '" y="' + (H - B + 20) + '" text-anchor="middle" font-size="13" fill="#B3AEA4">' + m + "</text>"; });
    s += '<text x="' + (L + W - R) / 2 + '" y="' + (H - 6) + '" text-anchor="middle" font-size="13" fill="#B3AEA4">Test-section Mach number</text>';
    [[function (m) { return T.p0p(m); }, "#E5685A", "Open exit, no shock"], [function (m) { return T.p0p(m) / T.nsP(m); }, "#F2C27A", "Shock at the exit"], [function (m) { return 1 / T.nsP0(m); }, "#5DBB8A", "Shock and diffuser"]].forEach(function (c) {
      var p = []; for (var m = 1.5; m <= 3.501; m += 0.05) p.push(x(m).toFixed(1) + "," + y(c[0](m) * 1.01325).toFixed(1));
      s += '<polyline points="' + p.join(" ") + '" fill="none" stroke="' + c[1] + '" stroke-width="2.6"/>';
    });
    s += '<circle cx="' + x(M) + '" cy="' + y(p0) + '" r="6.5" fill="#ECE8E1" stroke="#1C2026" stroke-width="2"/><text x="' + (x(M) + (M > 2.6 ? -11 : 11)) + '" y="' + (y(p0) - 9) + '" text-anchor="' + (M > 2.6 ? "end" : "start") + '" font-size="14" fill="#ECE8E1">Your tunnel</text>';
    $("s_ch").innerHTML = '<svg viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Ideal settling-chamber pressure in bar needed at each Mach number, for three kinds of exit">' + s + '</svg><div class="lg3"><span><i style="background:#E5685A"></i>Open exit, no shock</span><span><i style="background:#F2C27A"></i>Shock at the exit</span><span><i style="background:#5DBB8A"></i>Shock and diffuser</span></div>';
  }
  function drawSup() {
    var v = vals("s", SUP), r = T.supersonic(supIn(v)), h = v.H / 2e3, th = r.throatH / 2, w = r.wall, L = r.nozL; last.sup = { v: v, r: r };
    var noz = function (t) { var X = t * L, i = 1; while (i < w.length - 1 && w[i][0] < X) i++; var a = w[i - 1], b = w[i]; return a[1] + (b[1] - a[1]) * (X - a[0]) / (b[0] - a[0]); };
    var secs = [["Settling chamber", r.Lset, r.hSet / 2, r.hSet / 2, null, "#24405a"], ["Contraction", r.Lcon, 0, 0, function (t) { return th + (r.hSet / 2 - th) * T.poly5(t); }, "#2b4d66"], ["Nozzle", L, 0, 0, noz, "#8a5a2a"], ["Test section", r.Lt, h, h, null, "#b5752c"]];
    if (r.Lc2 > 1e-4) secs.push(["Ramp", r.Lc2, h, r.th2 / 2, null, "#a5642a"]);
    secs.push(["Second throat", r.Lth2, r.th2 / 2, r.th2 / 2, null, "#7d5636"], ["Diffuser", r.Ld, r.th2 / 2, r.hEx / 2, null, "#2f5a58"]);
    var xs = r.Lset + r.Lcon + L + r.Lt + r.Lc2;
    side("s_dr", secs, 2, "Side view of the supersonic tunnel from the settling chamber to the exit", function (X, cy, k) {
      var x0 = X(xs + r.Lth2 * 0.12), x1 = X(xs + r.Lth2 * 0.95), yy = r.th2 / 2 * k, s = "", n = 6; if (!(r.startsP && r.starts2)) return "";
      for (var i = 0; i < n; i++) { var a = x0 + (x1 - x0) * i / n, b = x0 + (x1 - x0) * (i + 0.8) / n; s += '<path d="M' + a + " " + (cy - yy) + "L" + b + " " + (cy + yy) + "M" + a + " " + (cy + yy) + "L" + b + " " + (cy - yy) + '" stroke="#F2C27A" stroke-width="' + (2 - i * 0.25) + '" opacity="' + (0.9 - i * 0.12) + '"/>'; }
      return s;
    });
    out("s_out", [["Nozzle throat height", f(r.throatH * 1e3, 2) + " mm"], ["Second throat height", f(r.th2 * 1e3, 1) + " mm"], ["Ideal starting pressure", f(r.p0start / 1e5, 2) + " bar"], ["Air flow", f(r.mdot * 1e3, 0) + " g/s"], ["Run time from the tank", f(r.tRun, 1) + " s"], ["Tank refill time", f(r.tFill / 60, 1) + " min"], ["Air speed", f(r.V, 0) + " m/s"], ["Test-section temperature", f(r.T - 273.15, 0) + " °C"], ["Test-section pressure", f(r.p / 1e3, 1) + " kPa"], ["Reynolds number per metre", f(r.ReM / 1e6, 0) + " million"], ["Longest wedge model", f(r.modelMax * 1e3, 1) + " mm"], ["Duct length", f(r.total * 1e3, 0) + " mm"]]);
    var tankOK = v.pt * 1e5 + T.PATM > r.tankEnd;
    checks("s_chk", [
      [r.startsP, r.startsP ? "Pressure is enough to start." : "Pressure is too low to start.", r.startsP ? "You have " + f(r.margin, 2) + " times the ideal starting pressure" + (r.margin < 1.4 ? ". Wall friction and the model use some of that, so aim for 1.4 or more." : ", which leaves room for wall friction and the model.") : "Mach " + f(v.M, 2) + " needs at least " + f(r.p0start / 1e5, 2) + " bar before any losses."],
      [r.k2 >= Math.min(1, r.k2min * 1.099), r.k2 >= Math.min(1, r.k2min * 1.099) ? "The second throat can swallow the starting shock." : "The second throat is too close to the limit.", "It is " + f(r.k2 * 100, 1) + "% of the test-section height. The ideal limit is " + f(r.k2min * 100, 1) + "%, and the wall layers and the model need room on top of that."],
      [tankOK && r.tRun >= 5, !tankOK ? "Tank pressure is too low." : r.tRun >= 5 ? "Run time is long enough to take readings." : "Run time is short.", tankOK ? "The tank holds " + f(r.tRun, 1) + " s of air before it falls to " + f(r.tankEnd / 1e5, 1) + " bar absolute." : "It must stay at least 1 bar above the settling chamber."],
      [r.modelMax != null, r.beta ? "A " + f(v.w, 0) + "° wedge makes a " + f(r.beta / D, 1) + "° shock." : "The shock is detached from this wedge.", r.beta ? "Keep the model under " + f(r.modelMax * 1e3, 1) + " mm long and " + f(r.modelT * 1e3, 1) + " mm thick so the tunnel still starts." : "Use a smaller angle at this Mach number."]]);
    table("s_parts", [
      ["Nozzle and throat blocks, 2", f((r.Lcon + L) * 1e3, 0) + " × " + f(v.H, 0) + " mm wide", "Aluminium, CNC or wire cut from the profile below. Hold the throat to ±0.02 mm: at Mach " + f(v.M, 1) + " an error of 0.05 mm in throat height moves the Mach number by about " + f(Math.abs(T.Msup(r.areaRatio * r.throatH / (r.throatH + 5e-5)) - v.M), 2) + "."],
      ["Test-section windows, 2", f(v.Lt, 0) + " × " + f(v.H, 0) + " mm clear", "Each window carries " + f(r.window, 0) + " N if the tunnel fails to start and fills to full pressure. Size it for that with a safety factor."],
      ["Second throat and diffuser blocks, 2", f((r.Lc2 + r.Lth2 + r.Ld) * 1e3, 0) + " mm long", "6° ramps, a throat 4 test-section heights long, then 3.5° walls. Make the blocks adjustable if you can."],
      ["Settling chamber", f(r.hSet * 1e3, 0) + " × " + f(v.H, 0) + " mm bore, " + f(r.Lset * 1e3, 0) + " mm long", "With a perforated plate and two screens, a pressure tap and a thermocouple."],
      ["Air tank", f(v.V, 0) + " litres at " + f(v.pt, 1) + " bar gauge", "Buy a certified pressure vessel with a safety valve. Do not make one."],
      ["Dryer", "Dew point −40 °C or lower", "The test section is at " + f(r.T - 273.15, 0) + " °C. Damp air condenses there and spoils the Mach number."],
      ["Fast valve and regulator", f(r.mdot * 1e3, 0) + " g/s at " + f(v.p0, 1) + " bar", "Quarter-turn ball valve, then a dome-loaded regulator. Fit a relief valve on the settling chamber."],
      ["Exhaust silencer", "Open area at least " + f(r.hEx * v.H / 1e3 * 1e4 * 2, 0) + " cm²", "Runs are very loud. Everyone in the room needs ear protection."],
      ["Sensors", "3 pressure taps, 1 pitot, 1 thermocouple", "Settling chamber, test-section wall and diffuser exit. The Mach number comes from the first two."]]);
    chart(v.M, v.p0);
  }
  var MOT = [0.09, 0.12, 0.18, 0.25, 0.37, 0.55, 0.75, 1.1, 1.5, 2.2, 3, 4, 5.5, 7.5, 11, 15];
  function drawSub() {
    var v = vals("u", SUB), o = subIn(v), r = T.subsonic(o), a = o.a, b = r.inlet, ok = r.AR > 1.02; last.sub = { v: v, r: r, o: o };
    var D1 = Math.sqrt(4 * a * a / Math.PI);
    side("u_dr", [["Honeycomb", 0.1 * b + o.hcL, b / 2, b / 2, null, "#33505f"], ["Screens and settling", r.Ls, b / 2, b / 2, null, "#24405a"], ["Contraction", r.Lcon, 0, 0, function (t) { return a / 2 + (b - a) / 2 * T.poly5(t); }, "#2b5a73"], ["Test section", o.Lt, a / 2, a / 2, null, "#b5752c"], ["Diffuser", Math.max(r.Ld, 0.02), a / 2, o.Df / 2, null, "#2f5a58"], ["Fan", 0.5 * o.Df, o.Df / 2, o.Df / 2, null, "#4a4458"]], 1, "Side view of the subsonic tunnel from the inlet to the fan");
    var need = r.shaft / 1000 * 1.3, mot = MOT.filter(function (m) { return m >= need; })[0];
    out("u_out", [["Inlet, square side", f(b * 1e3, 0) + " mm"], ["Total length", f(r.total * 1e3, 0) + " mm"], ["Air flow", f(r.Q * 3600, 0) + " m³/h"], ["Fan total pressure rise", f(r.dp, 0) + " Pa"], ["Power into the air", f(r.air, 0) + " W"], ["Motor, next standard size", mot ? f(mot, 2) + " kW" : "over 15 kW"], ["Dynamic pressure", f(r.q, 0) + " Pa"], ["Water manometer reading", f(r.water, 1) + " mm"], ["Energy ratio", f(r.er, 2)], ["Reynolds number, model chord " + f(o.chord * 1e3, 0) + " mm", f(r.chordRe / 1e3, 0) + " thousand"], ["Wall layer at test-section end", f(r.delta * 1e3, 1) + " mm"], ["Even flow in the middle", f(r.core * 1e3, 0) + " mm"]]);
    checks("u_chk", [
      [ok && v.ang <= 7, !ok ? "The fan is smaller than the test section." : v.ang <= 7 ? "The diffuser should stay attached." : "The diffuser is likely to separate.", ok ? "It opens at " + f(v.ang, 1) + "° full cone angle over " + f(r.Ld * 1e3, 0) + " mm. Stay at 7° or less." : "Pick a fan wider than " + f(D1 * 1e3, 0) + " mm."],
      [v.CR >= 6 && v.CR <= 10, v.CR >= 6 && v.CR <= 10 ? "The contraction ratio is in the usual range." : v.CR < 6 ? "The contraction ratio is low." : "The contraction is large for a bench.", "Small tunnels normally use 6 to 10. A larger one gives smoother air but a bigger inlet."],
      [v.beta >= 57 && v.nS > 0, v.nS === 0 ? "There are no screens." : v.beta >= 57 ? "The screens are open enough." : "The screens are too dense.", v.nS === 0 ? "Fit at least one, or the speed will be uneven." : "Below 57% open area the jets through the mesh merge and make the flow uneven."],
      [r.core / a >= 0.8, r.core / a >= 0.8 ? "Most of the test section is even flow." : "The wall layers take up too much of the test section.", f(100 * r.core / a, 0) + "% of the width is outside the wall layers at the far end."]]);
    table("u_parts", [
      ["Inlet lip", "Radius " + f(0.1 * b * 1e3, 0) + " mm", "Half-round foam or 3D-printed strips around the " + f(b * 1e3, 0) + " mm inlet."],
      ["Honeycomb", f(b * 1e3, 0) + " × " + f(b * 1e3, 0) + " × 50 mm, 6 mm cells", "Length is 8 cell widths. Paper or plastic drinking straws also work for a first build."],
      ["Screens", f(v.nS, 0) + " of " + f(v.beta, 0) + "% open area, 0.25 mm wire", "On separate frames so they can be cleaned. Loss coefficient " + f(r.kScreen, 2) + " each."],
      ["Contraction", f(b * 1e3, 0) + " to " + f(a * 1e3, 0) + " mm over " + f(r.Lcon * 1e3, 0) + " mm", "Bend 3 mm ply or acrylic over ribs cut from the profile below."],
      ["Test section", f(a * 1e3, 0) + " × " + f(a * 1e3, 0) + " × " + f(v.Lt, 0) + " mm", "Clear acrylic, 8 to 10 mm. Pitot-static port upstream and a turntable for the model. Without tapered walls the speed rises " + f(r.accel * 100, 1) + "% along it."],
      ["Model", "Up to " + f(o.chord * 1e3, 0) + " mm chord, full span", "One third of the height keeps a 12% thick airfoil at 10° under about 10% blockage."],
      ["Diffuser", f(a * 1e3, 0) + " mm square to " + f(v.Df, 0) + " mm round, " + f(Math.max(0, r.Ld) * 1e3, 0) + " mm", "Join to the fan with a flexible sleeve, so vibration does not reach the balance."],
      ["Fan", f(r.Q * 3600, 0) + " m³/h at " + f(Math.max(10, 10 * Math.ceil(r.dp * (1 - r.k.exit / r.K) * 0.13))) + " Pa static", "Includes at least 30% margin. Fan catalogues list static pressure, which leaves out the " + f(r.dp * r.k.exit / r.K, 0) + " Pa carried away by the moving air. Axial or in-line duct fan with a variable-speed drive and a bolted guard on both sides, no gap over 8 mm."],
      ["Instruments", "Pitot-static tube, " + f(Math.ceil(r.q * 1.5 / 250) * 250, 0) + " Pa sensor", "Add a two-component load-cell balance for lift and drag."]]);
    var ks = [["Honeycomb and inlet", r.k.honeycomb + r.k.inlet], ["Screens", r.k.screens], ["Contraction", r.k.contraction], ["Test section", r.k.test], ["Diffuser", r.k.diffuser], ["Air thrown out at the fan", r.k.exit]], mx = Math.max.apply(null, ks.map(function (k) { return k[1]; }));
    $("u_loss").innerHTML = ks.map(function (k) { return '<div><span>' + k[0] + '</span><i><u style="width:' + (100 * k[1] / mx).toFixed(1) + '%"></u></i><b>' + f(100 * k[1] / r.K, 0) + "%</b></div>"; }).join("");
  }
  function draw(id) { if (id !== "u") drawSup(); if (id !== "s") drawSub(); }
  function save(name, text, type) { var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type: type })); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000); }
  /* full wall profiles in mm, y measured from the centreline */
  function supProfile() {
    var r = last.sup.r, p = [], i, t, th = r.throatH / 2, L = r.nozL, hT;
    for (i = 0; i < 40; i++) { t = i / 40; p.push([-r.Lcon * (1 - t), th + (r.hSet / 2 - th) * T.poly5(t)]); }
    r.wall.forEach(function (w) { p.push([w[0], w[1] + r.allow * w[2]]); }); hT = p[p.length - 1][1];
    p.push([L + r.Lt, hT], [L + r.Lt + r.Lc2, r.th2 / 2], [L + r.Lt + r.Lc2 + r.Lth2, r.th2 / 2], [L + r.Lt + r.Lc2 + r.Lth2 + r.Ld, r.hEx / 2]);
    return p.map(function (q) { return [q[0] * 1e3, q[1] * 1e3]; });
  }
  function subProfile() { var l = last.sub, p = [], i, t, a = l.o.a / 2, b = l.r.inlet / 2; for (i = 0; i <= 50; i++) { t = i / 50; p.push([t * l.r.Lcon * 1e3, (a + (b - a) * T.poly5(t)) * 1e3]); } return p; }
  function csv(p, head) { return head + "\nx_mm,y_from_centreline_mm\n" + p.map(function (q) { return q[0].toFixed(4) + "," + q[1].toFixed(4); }).join("\n") + "\n"; }
  function dxf(p) {
    var s = "0\nSECTION\n2\nHEADER\n9\n$ACADVER\n1\nAC1009\n9\n$INSUNITS\n70\n4\n0\nENDSEC\n0\nSECTION\n2\nENTITIES\n";
    [1, -1].forEach(function (g) { s += "0\nPOLYLINE\n8\nWALL\n66\n1\n70\n0\n10\n0.0\n20\n0.0\n30\n0.0\n"; p.forEach(function (q) { s += "0\nVERTEX\n8\nWALL\n10\n" + q[0].toFixed(5) + "\n20\n" + (g * q[1]).toFixed(5) + "\n30\n0.0\n"; }); s += "0\nSEQEND\n8\nWALL\n"; });
    return s + "0\nENDSEC\n0\nEOF\n";
  }
  window.TTUI = { supProfile: supProfile, subProfile: subProfile, csv: csv, dxf: dxf, last: last, draw: draw };
  function tab(n, push) { ["sup", "sub"].forEach(function (k) { var on = k === n; $("pane_" + k).hidden = !on; $("tab_" + k).setAttribute("aria-selected", on); $("tab_" + k).tabIndex = on ? 0 : -1; }); if (n === "sup" && last.sup) chart(last.sup.v.M, last.sup.v.p0); if (push) try { history.replaceState(null, "", n === "sup" ? "#supersonic" : "#subsonic"); } catch (e) {} }
  form("s", SUP); form("u", SUB);
  $("tab_sup").onclick = function () { tab("sup", 1); }; $("tab_sub").onclick = function () { tab("sub", 1); };
  $("tab_sup").parentNode.addEventListener("keydown", function (e) { if (e.key === "ArrowRight" || e.key === "ArrowLeft") { var n = $("pane_sup").hidden ? "sup" : "sub"; tab(n, 1); $("tab_" + n).focus(); } });
  $("s_csv").onclick = function () { save("vyadh-mach-" + last.sup.v.M + "-profile.csv", csv(supProfile(), "# Vyadh Aerospace supersonic tunnel wall, Mach " + last.sup.v.M + ", boundary-layer allowance included, throat at x = 0"), "text/csv"); };
  $("s_dxf").onclick = function () { save("vyadh-mach-" + last.sup.v.M + "-profile.dxf", dxf(supProfile()), "application/dxf"); };
  $("u_csv").onclick = function () { save("vyadh-contraction-profile.csv", csv(subProfile(), "# Vyadh Aerospace subsonic tunnel contraction wall"), "text/csv"); };
  $("u_dxf").onclick = function () { save("vyadh-contraction-profile.dxf", dxf(subProfile()), "application/dxf"); };
  [["s_reset", "s", SUP], ["u_reset", "u", SUB]].forEach(function (q) { $(q[0]).onclick = function () { q[2].forEach(function (k) { var n = $(q[1] + "_" + k[0]); n.value = k[3]; n.nextSibling.value = k[3]; }); draw(); }; });
  function fromHash() { tab(location.hash === "#subsonic" ? "sub" : "sup"); } addEventListener("hashchange", fromHash); addEventListener("resize", function () { chart(last.sup.v.M, last.sup.v.p0); }); fromHash(); draw();
})();
