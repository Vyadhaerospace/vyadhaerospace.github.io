/* Vyadh VSA-1 concept supersonic airliner: procedural three.js model shared by the homepage hero and the programme page.
   Model axis: +x is the nose (x = +5), tail at x = -5, +y up, z is the span. One unit is about 6 m at full scale.
   Lofted fuselage with an upswept tail, an ogee wing and fin with real airfoil thickness, four nacelles with spike inlets,
   clear-coated paint with a printed livery, a Mach cone and soft contrails. */
import * as THREE from "./three.module.min.js?v=4d8e72af";

export const SPEC = { L: 10, M: 1.7 };
const R0 = 0.3;

/* fuselage radius: long ogive nose, area-ruled cabin (waisted where the wing is thickest), tapered tail */
export function radius(x) {
  const s = (5 - x) / 10;
  if (s <= 0) return 0;
  if (s < 0.3) { const u = s / 0.3; return R0 * Math.pow(1 - Math.pow(1 - u, 2), 0.72); }
  const waist = 0.07 * Math.exp(-Math.pow((s - 0.62) / 0.1, 2));
  if (s < 0.8) return R0 * (1 - waist);
  const u = (s - 0.8) / 0.2; return R0 * (1 - waist) * (1 - 0.8 * Math.pow(u, 1.6));
}
/* centre line: slight nose droop, upswept tail cone */
function centre(s) { let y = 0; if (s < 0.1) y -= 0.03 * Math.pow(1 - s / 0.1, 2); if (s > 0.74) y += 0.15 * Math.pow((s - 0.74) / 0.26, 1.9); return y; }
/* the underside rises faster than the top in the tail (rotation clearance), like a real airliner */
function underside(s) { return s > 0.7 ? 1 - 0.5 * Math.pow((s - 0.7) / 0.3, 1.3) : 1; }

/* u around the body: 0 bottom, 0.25 left side (-z), 0.5 top, 0.75 right side (+z) */
function bodyPoint(s, u, out) {
  const x = 5 - 10 * s, r = Math.max(radius(x), 0.0006), phi = -Math.PI / 2 - 2 * Math.PI * u;
  const c = Math.cos(phi), sn = Math.sin(phi), n = 2.15;
  const a = r * 1.04 * (sn < 0 ? underside(s) : 1), b = r * 0.965;
  out.set(x, centre(s) + a * Math.sign(sn) * Math.pow(Math.abs(sn), 2 / n), b * Math.sign(c) * Math.pow(Math.abs(c), 2 / n));
  return out;
}

const MARK = 'M220.62 62.88 L133.25 125.38 L161.62 154.38 L171.25 155.25 L177.00 150.00Z M218.38 55.62 L124.88 84.12 L81.25 76.12 L111.75 104.88 L136.88 109.12Z M45.25 40.75 L64.75 59.00 L124.12 73.00 L216.75 47.88 L231.12 41.75 L227.62 40.25Z';
const NAVY = '#13304D', SAFFRON = '#F28C28', PAINT = '#F4F6F9';

/* livery printed on the fuselage: canvas x = u (around), canvas y = s (nose at the top) */
function liveryTexture() {
  const W = 1024, H = 4096, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  const X = u => u * W, Y = s => s * H;
  g.fillStyle = PAINT; g.fillRect(0, 0, W, H);
  // soft belly tone
  const bg = g.createLinearGradient(0, 0, W, 0);
  bg.addColorStop(0, '#d7dee8'); bg.addColorStop(0.1, '#e6ebf1'); bg.addColorStop(0.18, 'rgba(244,246,249,0)');
  bg.addColorStop(0.82, 'rgba(244,246,249,0)'); bg.addColorStop(0.9, '#e6ebf1'); bg.addColorStop(1, '#d7dee8');
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  // brand ribbon: navy sweep from the belly behind the wing up to the tail, edged in saffron (both sides)
  const ribbon = side => {
    const m = u => side > 0 ? u : 1 - u, lo = [], hi = [];
    for (let k = 0; k <= 40; k++) {
      const s = 0.46 + 0.54 * k / 40, t = (s - 0.46) / 0.54;
      const edge = 1.0 - 0.36 * Math.pow(t, 1.35), w = 0.2 * Math.pow(t, 0.85);
      lo.push([X(m(Math.min(1, edge + 0.02))), Y(s)]); hi.push([X(m(edge - w)), Y(s)]);
    }
    g.fillStyle = NAVY; g.beginPath(); lo.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); hi.slice().reverse().forEach(p => g.lineTo(p[0], p[1])); g.closePath(); g.fill();
    g.strokeStyle = SAFFRON; g.lineWidth = 7; g.beginPath(); hi.forEach((p, i) => { const q = [p[0] + (side > 0 ? -9 : 9), p[1]]; i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); }); g.stroke();
  };
  ribbon(1); ribbon(-1);
  // passenger windows: one row each side
  [0.731, 0.269].forEach(u => {
    for (let s = 0.235; s < 0.655; s += 0.0118) {
      g.fillStyle = '#1d2733'; g.beginPath(); g.roundRect(X(u) - 9, Y(s) - 7, 18, 14, 6); g.fill();
      g.fillStyle = 'rgba(160,190,220,.35)'; g.fillRect(X(u) - 6, Y(s) - 5, 4, 10);
    }
  });
  // doors and a few panel seams
  g.strokeStyle = 'rgba(52,64,80,.45)'; g.lineWidth = 2.5;
  [[0.212, 0.73], [0.212, 0.27], [0.672, 0.73], [0.672, 0.27]].forEach(([s, u]) => { g.beginPath(); g.roundRect(X(u) - 22, Y(s) - 30, 44, 60, 8); g.stroke(); });
  g.strokeStyle = 'rgba(52,64,80,.12)'; g.lineWidth = 2;
  [0.18, 0.3, 0.42, 0.54, 0.66, 0.78].forEach(s => { g.beginPath(); g.moveTo(0, Y(s)); g.lineTo(W, Y(s)); g.stroke(); });
  // fine structure: frames, stringers and rivet rows, kept faint so the paint still reads clean
  g.strokeStyle = 'rgba(52,64,80,.06)'; g.lineWidth = 1.5;
  for (let s = 0.16; s < 0.86; s += 0.026) { g.beginPath(); g.moveTo(0, Y(s)); g.lineTo(W, Y(s)); g.stroke(); }
  [0.08, 0.16, 0.36, 0.64, 0.84, 0.92].forEach(u => { g.beginPath(); g.moveTo(X(u), Y(0.15)); g.lineTo(X(u), Y(0.86)); g.stroke(); });
  g.fillStyle = 'rgba(52,64,80,.16)';
  [0.3, 0.42, 0.54].forEach(s => { for (let x = 0; x < W; x += 9) { g.beginPath(); g.arc(x, Y(s) + 4, 0.9, 0, 7); g.fill(); } });
  // belly: antenna patches, drain masts and the main gear doors
  g.fillStyle = 'rgba(60,70,84,.5)'; [[0.3, 0.012], [0.5, 0.988], [0.58, 0.012]].forEach(([s, u]) => g.fillRect(X(u) - 10, Y(s) - 14, 20, 28));
  g.strokeStyle = 'rgba(52,64,80,.3)'; g.lineWidth = 2; [0.04, 0.96].forEach(u => { g.beginPath(); g.roundRect(X(u) - 34, Y(0.6), 68, Y(0.075), 10); g.stroke(); });
  // soft occlusion where the wing meets the body
  [0.18, 0.82].forEach(u => { const gr = g.createLinearGradient(X(u - 0.06), 0, X(u + 0.06), 0); gr.addColorStop(0, 'rgba(40,50,64,0)'); gr.addColorStop(0.5, 'rgba(40,50,64,.16)'); gr.addColorStop(1, 'rgba(40,50,64,0)'); g.fillStyle = gr; g.fillRect(X(u - 0.06), Y(0.3), X(0.12), Y(0.68)); });
  // paint grain
  for (let k = 0; k < 9000; k++) { const v = Math.random() < 0.5 ? '255,255,255' : '90,100,115'; g.fillStyle = `rgba(${v},.035)`; g.fillRect(Math.random() * W, Math.random() * H, 2, 2); }
  // flight deck glazing: two front panes, two side panes each side and small eyebrow windows, glass with a sky reflection, painted frames
  const pane = pts => { const gr = g.createLinearGradient(0, Y(0.115), 0, Y(0.134)); gr.addColorStop(0, '#3a536b'); gr.addColorStop(0.35, '#132130'); gr.addColorStop(1, '#0b131c');
    g.beginPath(); pts.forEach(([u, s], i) => i ? g.lineTo(X(u), Y(s)) : g.moveTo(X(u), Y(s))); g.closePath(); g.fillStyle = gr; g.fill(); g.strokeStyle = '#05080c'; g.lineWidth = 2.5; g.stroke(); };
  pane([[0.43, 0.1165], [0.496, 0.1165], [0.496, 0.1285], [0.418, 0.1285]]); pane([[0.504, 0.1165], [0.57, 0.1165], [0.582, 0.1285], [0.504, 0.1285]]);
  [-1, 1].forEach(sd => { const m = u => 0.5 + sd * (u - 0.5);
    pane([[m(0.424), 0.1172], [m(0.362), 0.1205], [m(0.352), 0.1315], [m(0.412), 0.1295]]);
    pane([[m(0.356), 0.1215], [m(0.318), 0.1245], [m(0.316), 0.1335], [m(0.347), 0.1325]]); });
  g.fillStyle = 'rgba(220,235,250,.28)'; [[0.45, 0.119], [0.52, 0.119]].forEach(([u, s]) => { g.beginPath(); g.ellipse(X(u), Y(s), 18, 6, 0, 0, 7); g.fill(); });
  // wordmark and registration; each side is drawn so it reads from tail to nose
  const words = (u, s, text, size, weight, color, spacing, side) => {
    g.save(); g.translate(X(u), Y(s)); g.rotate(side > 0 ? -Math.PI / 2 : Math.PI / 2);
    g.fillStyle = color; g.font = `${weight} ${size}px Archivo, Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    if (g.letterSpacing !== undefined) g.letterSpacing = spacing + 'px';
    g.fillText(text, 0, 0); g.restore();
  };
  words(0.688, 0.36, 'VYADH', 76, 700, NAVY, 26, 1); words(0.312, 0.36, 'VYADH', 76, 700, NAVY, 26, -1);
  words(0.64, 0.36, 'AEROSPACE', 30, 600, SAFFRON, 14, 1); words(0.36, 0.36, 'AEROSPACE', 30, 600, SAFFRON, 14, -1);
  words(0.705, 0.83, 'VT-VSA', 30, 600, 'rgba(244,246,249,.9)', 6, 1); words(0.295, 0.83, 'VT-VSA', 30, 600, 'rgba(244,246,249,.9)', 6, -1);
  // small Indian flag ahead of the wordmark
  [[0.7, 1], [0.3, -1]].forEach(([u, side]) => {
    g.save(); g.translate(X(u), Y(0.25)); g.rotate(side > 0 ? -Math.PI / 2 : Math.PI / 2);
    const w = 54, h = 36; [['#FF9933', 0], ['#FFFFFF', 1], ['#138808', 2]].forEach(([col, i]) => { g.fillStyle = col; g.fillRect(-w / 2, -h / 2 + i * h / 3, w, h / 3); });
    g.strokeStyle = '#000080'; g.lineWidth = 1.6; g.beginPath(); g.arc(0, 0, 5, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = 'rgba(0,0,0,.15)'; g.lineWidth = 1; g.strokeRect(-w / 2, -h / 2, w, h); g.restore();
  });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
/* wing skin: spars, ribs, access panels, a bare leading-edge strip and three elevons per side with hinge gaps.
   Canvas x = chord (LE 0 to TE 1), canvas y = span (tip at the top). */
function wingTexture(top, lite) {
  const W = lite ? 1024 : 2048, H = lite ? 512 : 1024, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  const X = xi => xi * W, Y = sp => (1 - sp) * H;
  g.fillStyle = top ? '#F4F6F9' : '#DCE2E9'; g.fillRect(0, 0, W, H);
  const le = g.createLinearGradient(0, 0, X(0.05), 0); le.addColorStop(0, top ? '#C9D0D8' : '#BCC4CD'); le.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = le; g.fillRect(0, 0, X(0.05), H);
  g.fillStyle = top ? '#EDF0F4' : '#D3DAE2'; [[0.06, 0.36], [0.36, 0.66], [0.66, 0.96]].forEach(([a, b]) => g.fillRect(X(0.845), Y(b), X(1) - X(0.845), Y(a) - Y(b)));
  g.strokeStyle = 'rgba(48,58,72,.11)'; g.lineWidth = 2;
  [0.14, 0.32, 0.52, 0.7].forEach(xi => { g.beginPath(); g.moveTo(X(xi), Y(0.02)); g.lineTo(X(xi), Y(0.99)); g.stroke(); });
  for (let sp = 0.08; sp < 1; sp += 0.09) { g.beginPath(); g.moveTo(X(0.03), Y(sp)); g.lineTo(X(0.84), Y(sp)); g.stroke(); }
  g.strokeStyle = 'rgba(48,58,72,.22)'; [[0.22, 0.2], [0.42, 0.34], [0.6, 0.5], [0.42, 0.66], [0.26, 0.8]].forEach(([xi, sp]) => { g.beginPath(); g.roundRect(X(xi), Y(sp) - 16, 70, 32, 6); g.stroke(); });
  g.strokeStyle = 'rgba(40,48,60,.55)'; g.lineWidth = 3; g.beginPath(); g.moveTo(X(0.845), Y(0.06)); g.lineTo(X(0.845), Y(0.96)); g.stroke();
  [0.06, 0.36, 0.66, 0.96].forEach(sp => { g.beginPath(); g.moveTo(X(0.845), Y(sp)); g.lineTo(X(1), Y(sp)); g.stroke(); });
  g.fillStyle = 'rgba(48,58,72,.18)'; for (let sp = 0.08; sp < 0.96; sp += 0.06) { g.beginPath(); g.arc(X(0.86), Y(sp), 3, 0, 7); g.fill(); }
  { const gr = g.createLinearGradient(0, Y(0), 0, Y(0.07)); gr.addColorStop(0, 'rgba(40,50,64,.18)'); gr.addColorStop(1, 'rgba(40,50,64,0)'); g.fillStyle = gr; g.fillRect(0, Y(0.07), W, Y(0) - Y(0.07)); }
  if (!top) { [0.26, 0.45].forEach(sp => { const gr = g.createLinearGradient(X(0.7), 0, X(1), 0); gr.addColorStop(0, 'rgba(70,70,74,0)'); gr.addColorStop(1, 'rgba(70,70,74,.22)'); g.fillStyle = gr; g.fillRect(X(0.7), Y(sp + 0.05), X(0.3), Y(sp - 0.05) - Y(sp + 0.05)); }); }
  for (let k = 0; k < (lite ? 3000 : 9000); k++) { const v = Math.random() < 0.5 ? '255,255,255' : '90,100,115'; g.fillStyle = `rgba(${v},.035)`; g.fillRect(Math.random() * W, Math.random() * H, 2, 2); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
/* fin livery: navy with the Vyadh mark and a saffron leading edge; u = chord (LE 0 to TE 1), v = height */
function finTexture(mirror) {
  const S = 1024, c = document.createElement('canvas'); c.width = S; c.height = S; const g = c.getContext('2d');
  g.fillStyle = NAVY; g.fillRect(0, 0, S, S);
  const gr = g.createLinearGradient(0, S, 0, 0); gr.addColorStop(0, 'rgba(255,255,255,.05)'); gr.addColorStop(1, 'rgba(0,0,0,.12)'); g.fillStyle = gr; g.fillRect(0, 0, S, S);
  g.fillStyle = SAFFRON; g.fillRect(0, 0, 46, S);
  g.fillStyle = PAINT; g.fillRect(0, S - 70, S, 70);
  g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 4; g.beginPath(); g.moveTo(S * 0.74, 40); g.lineTo(S * 0.74, S - 70); g.stroke(); g.beginPath(); g.moveTo(S * 0.74, S * 0.5); g.lineTo(S, S * 0.5); g.stroke();
  g.strokeStyle = 'rgba(255,255,255,.06)'; g.lineWidth = 2; [0.3, 0.52].forEach(x => { g.beginPath(); g.moveTo(S * x, 30); g.lineTo(S * x, S - 70); g.stroke(); }); for (let y = 140; y < S - 80; y += 160) { g.beginPath(); g.moveTo(46, y); g.lineTo(S * 0.74, y); g.stroke(); }
  g.save(); if (mirror) { g.translate(S, 0); g.scale(-1, 1); }
  g.translate(S * 0.47, S * 0.44); g.scale(2.2, 2.2); g.translate(-138, -98); g.fillStyle = '#F4F6F9'; g.fill(new Path2D(MARK), 'evenodd');
  g.restore();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function glowTexture(inner, outer) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, inner); gr.addColorStop(0.4, outer); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/* smooth function through (s, value) points, sampled from a Catmull-Rom curve */
function curveFn(points) {
  const cv = new THREE.SplineCurve(points.map(p => new THREE.Vector2(p[0], p[1]))), smp = cv.getPoints(400);
  return s => { if (s <= smp[0].x) return smp[0].y; for (let i = 1; i < smp.length; i++) if (smp[i].x >= s) { const a = smp[i - 1], b = smp[i], k = (s - a.x) / Math.max(1e-9, b.x - a.x); return a.y + (b.y - a.y) * k; } return smp[smp.length - 1].y; };
}
/* make triangle winding face outward: if the probe vertex normal points the wrong way, flip every triangle */
function orient(geo, probe, want) {
  geo.computeVertexNormals();
  const n = new THREE.Vector3().fromBufferAttribute(geo.attributes.normal, probe);
  if (n.dot(want) < 0) { const idx = geo.index.array; for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; } geo.index.needsUpdate = true; geo.computeVertexNormals(); }
  return geo;
}

/* lofted fuselage */
function fuselageGeometry(NS, NA) {
  const pos = [], uv = [], idx = [], p = new THREE.Vector3();
  for (let i = 0; i <= NS; i++) {
    const s = Math.pow(i / NS, 1.25);
    for (let j = 0; j <= NA; j++) { const u = j / NA; bodyPoint(s, u, p); pos.push(p.x, p.y, p.z); uv.push(u, 1 - s); }
  }
  const row = NA + 1;
  for (let i = 0; i < NS; i++) for (let j = 0; j < NA; j++) { const a = i * row + j, b = a + row, c = a + 1, d = b + 1; idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  orient(g, Math.round(NS * 0.5) * row + Math.round(NA * 0.5), new THREE.Vector3(0, 1, 0));
  // weld the seam normals under the belly
  const n = g.attributes.normal;
  for (let i = 0; i <= NS; i++) { const a = i * row, b = a + NA; const x = n.getX(a) + n.getX(b), y = n.getY(a) + n.getY(b), z = n.getZ(a) + n.getZ(b), l = Math.hypot(x, y, z) || 1; n.setXYZ(a, x / l, y / l, z / l); n.setXYZ(b, x / l, y / l, z / l); }
  return g;
}

/* a lifting surface with a thin supersonic section. place(x, s, h) returns the 3D point for chord position x,
   span position s and thickness offset h. Two material groups: 0 for the +h side, 1 for the -h side. */
function liftingSurface({ le, te, span, tc, place, NS = 48, NC = 40, wantPlus }) {
  const pos = [], uv = [], P = new THREE.Vector3();
  const prof = xi => { const f = Math.pow(xi, 0.55) * (1 - xi); return f / 0.3654 * 0.5; };
  const sides = [1, -1];
  sides.forEach(sd => {
    for (let j = 0; j <= NS; j++) {
      const s = span * (1 - Math.pow(1 - j / NS, 1.15)), xl = le(s), xt = te(s), cch = xl - xt, t = tc(s / span);
      for (let i = 0; i <= NC; i++) {
        const xi = 0.5 - 0.5 * Math.cos(Math.PI * i / NC), x = xl - xi * cch, h = sd * t * cch * prof(xi);
        P.copy(place(x, s, h)); pos.push(P.x, P.y, P.z); uv.push(xi, j / NS);
      }
    }
  });
  const row = NC + 1, half = (NS + 1) * row, plus = [], minus = [], tip = [];
  for (let j = 0; j < NS; j++) for (let i = 0; i < NC; i++) {
    const a = j * row + i, b = a + 1, c = a + row, d = c + 1; plus.push(a, b, c, b, d, c);
    const a2 = half + a, b2 = a2 + 1, c2 = a2 + row, d2 = c2 + 1; minus.push(a2, c2, b2, b2, c2, d2);
  }
  for (let i = 0; i < NC; i++) { const a = NS * row + i, b = a + 1, c = half + NS * row + i, d = c + 1; tip.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(plus.concat(tip, minus)); g.addGroup(0, plus.length + tip.length, 0); g.addGroup(plus.length + tip.length, minus.length, 1);
  orient(g, Math.round(NS * 0.4) * row + Math.round(NC * 0.4), wantPlus);
  return g;
}

export function buildSST(opts = {}) {
  const clip = opts.clip || [];
  const root = new THREE.Group(); root.name = 'VSA-1';
  const paint = (extra = {}) => new THREE.MeshPhysicalMaterial(Object.assign({ color: 0xffffff, metalness: 0.05, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.08, clippingPlanes: clip, envMapIntensity: 0.85 }, extra));
  const skin = paint({ map: liveryTexture() });
  const wingTop = paint({ map: wingTexture(true, opts.lite) }), wingBot = paint({ map: wingTexture(false, opts.lite), roughness: 0.42, clearcoat: 0.6 });
  const finA = paint({ map: finTexture(false), clearcoat: 0.6, roughness: 0.42, envMapIntensity: 0.7 }), finB = paint({ map: finTexture(true), clearcoat: 0.6, roughness: 0.42, envMapIntensity: 0.7 });
  const metal = new THREE.MeshPhysicalMaterial({ color: 0xc9ced6, metalness: 1, roughness: 0.22, clippingPlanes: clip, envMapIntensity: 1.2 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x0d1117, metalness: 0.4, roughness: 0.55, clippingPlanes: clip, side: THREE.DoubleSide });
  const burnt = new THREE.MeshPhysicalMaterial({ color: 0x5b5f66, metalness: 1, roughness: 0.38, clippingPlanes: clip });

  /* fuselage */
  const fgeo = fuselageGeometry(opts.lite ? 150 : 220, opts.lite ? 72 : 112);
  const fuselage = new THREE.Mesh(fgeo, skin); root.add(fuselage);

  /* ogee wing, low on the body, with slight droop toward the tips */
  const wle = curveFn([[0, 2.1], [0.22, 1.2], [0.42, 0.2], [0.7, -0.8], [1.1, -1.8], [1.6, -2.78], [2.1, -3.58], [2.42, -4.04]]);
  const wte = curveFn([[0, -4.8], [0.8, -4.72], [1.6, -4.55], [2.42, -4.32]]);
  const wingGroup = new THREE.Group(); root.add(wingGroup);
  [1, -1].forEach(sd => {
    const geo = liftingSurface({ le: wle, te: wte, span: 2.42, tc: k => 0.034 - 0.012 * k, NS: opts.lite ? 36 : 56, NC: opts.lite ? 30 : 44,
      place: (x, s, h) => new THREE.Vector3(x, -0.15 - 0.05 * Math.pow(s / 2.42, 2) + h, sd * s), wantPlus: new THREE.Vector3(0, 1, 0) });
    wingGroup.add(new THREE.Mesh(geo, [wingTop, wingBot]));
  });
  const wing = wingGroup;

  /* swept fin, rising from the upswept tail */
  const fle = curveFn([[0, -2.55], [0.5, -3.3], [1.0, -4.0], [1.42, -4.5]]), fte = curveFn([[0, -5.0], [0.7, -4.97], [1.42, -4.9]]);
  const finGeo = liftingSurface({ le: fle, te: fte, span: 1.42, tc: k => 0.05 - 0.016 * k, NS: 30, NC: 32,
    place: (x, s, h) => new THREE.Vector3(x, 0.14 + s, h), wantPlus: new THREE.Vector3(0, 0, 1) });
  const fin = new THREE.Mesh(finGeo, [finA, finB]); root.add(fin);

  /* four nacelles under the wing: sharp lip, polished spike, dark intake, nozzle */
  const nL = 1.72, prof = [];
  for (let i = 0; i <= 40; i++) { const t = i / 40; let r;
    if (t < 0.32) r = 0.104 + 0.036 * Math.sin(Math.PI / 2 * t / 0.32); else if (t < 0.8) r = 0.14; else r = 0.14 - 0.03 * Math.pow((t - 0.8) / 0.2, 1.4);
    prof.push(new THREE.Vector2(r, (1 - t) * nL)); }
  const nGeo = new THREE.LatheGeometry(prof.reverse(), 64); nGeo.rotateZ(-Math.PI / 2);
  const inner = new THREE.LatheGeometry([new THREE.Vector2(0.1, nL - 0.5), new THREE.Vector2(0.101, nL)], 48); inner.rotateZ(-Math.PI / 2);
  const spikeGeo = new THREE.LatheGeometry([new THREE.Vector2(0.0005, nL + 0.16), new THREE.Vector2(0.03, nL + 0.06), new THREE.Vector2(0.062, nL - 0.1), new THREE.Vector2(0.066, nL - 0.4), new THREE.Vector2(0.0005, nL - 0.45)], 40); spikeGeo.rotateZ(-Math.PI / 2);
  const lipGeo = new THREE.TorusGeometry(0.104, 0.0045, 8, 64); lipGeo.rotateY(Math.PI / 2); lipGeo.translate(nL, 0, 0);
  const nozGeo = new THREE.LatheGeometry([new THREE.Vector2(0.0005, 0.12), new THREE.Vector2(0.098, 0.12), new THREE.Vector2(0.11, 0.0)], 48); nozGeo.rotateZ(-Math.PI / 2);
  const pylonGeo = liftingSurface({ le: () => 0.95, te: () => -0.05, span: 0.13, tc: () => 0.12, NS: 4, NC: 18, place: (x, s, h) => new THREE.Vector3(x, s, h), wantPlus: new THREE.Vector3(0, 0, 1) });
  const engines = [];
  [[0.64, -4.86], [1.1, -4.8]].forEach(([z, x0]) => [1, -1].forEach(sd => {
    const g = new THREE.Group(); g.position.set(x0, -0.345, sd * z);
    g.add(new THREE.Mesh(nGeo, wingTop)); g.add(new THREE.Mesh(inner, dark)); g.add(new THREE.Mesh(spikeGeo, metal)); g.add(new THREE.Mesh(lipGeo, metal)); g.add(new THREE.Mesh(nozGeo, burnt));
    const py = new THREE.Mesh(pylonGeo, [wingTop, wingTop]); py.position.set(0.45, 0.12, 0); py.scale.y = 0.52; g.add(py);
    root.add(g); engines.push(g);
  }));

  /* surface mesh overlay (CFD view) */
  const wireMat = new THREE.LineBasicMaterial({ color: 0x9fd2ff, transparent: true, opacity: 0, depthWrite: false });
  const wire = new THREE.Group(); root.add(wire);
  wire.add(new THREE.LineSegments(new THREE.WireframeGeometry(fuselageGeometry(46, 28)), wireMat));

  /* Mach cone from the nose (half-angle asin(1/M)) and a weaker tail cone */
  const mu = Math.asin(1 / SPEC.M), coneLen = opts.coneLen || 9;
  const coneMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { uT: { value: 0 }, uI: { value: 0 }, uC: { value: new THREE.Color(0xbfe4ff) } },
    vertexShader: 'varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main(){ vUv=uv; vec4 mv=modelViewMatrix*vec4(position,1.); vN=normalize(normalMatrix*normal); vV=normalize(-mv.xyz); gl_Position=projectionMatrix*mv; }',
    fragmentShader: 'uniform float uT; uniform float uI; uniform vec3 uC; varying vec2 vUv; varying vec3 vN; varying vec3 vV;\n' +
      'void main(){ float along=vUv.y; float fall=pow(along,1.5)*(1.-smoothstep(0.02,0.0,along)); float rim=pow(1.-abs(dot(vN,vV)),3.);\n' +
      ' float bands=0.72+0.28*sin(along*60.-uT*4.); float a=uI*fall*(0.04+0.5*rim)*bands; gl_FragColor=vec4(uC*a,a); }'
  });
  const coneGeo = new THREE.ConeGeometry(coneLen * Math.tan(mu), coneLen, 128, 24, true);
  coneGeo.translate(0, -coneLen / 2, 0); coneGeo.rotateZ(-Math.PI / 2);
  const machCone = new THREE.Mesh(coneGeo, coneMat); machCone.position.x = 5.02; root.add(machCone);
  const tailGeo = new THREE.ConeGeometry(coneLen * 0.5 * Math.tan(mu), coneLen * 0.5, 96, 12, true);
  tailGeo.translate(0, -coneLen * 0.25, 0); tailGeo.rotateZ(-Math.PI / 2);
  const tailCone = new THREE.Mesh(tailGeo, coneMat); tailCone.position.x = -4.75; tailCone.scale.setScalar(0.85); root.add(tailCone);

  /* soft contrail ribbons from the nozzles, lit by the low sun */
  const trails = new THREE.Group(); root.add(trails);
  const ribMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uI: { value: 0 }, uT: { value: 0 }, uC: { value: new THREE.Color(opts.trailColor || 0xfff1e2) } },
    vertexShader: 'varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main(){ vUv=uv; vec4 mv=modelViewMatrix*vec4(position,1.); vN=normalize(normalMatrix*normal); vV=normalize(-mv.xyz); gl_Position=projectionMatrix*mv; }',
    fragmentShader: 'uniform float uI; uniform float uT; uniform vec3 uC; varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main(){ float y=vUv.y; float core=pow(abs(dot(vN,vV)),2.);\n' +
      ' float start=smoothstep(1.,0.985,y); float a=uI*pow(y,3.)*start*core*(0.85+0.15*sin((1.-y)*30.+uT*5.))*0.32; gl_FragColor=vec4(uC*a,a); }' });
  const ribGeo = new THREE.CylinderGeometry(0.06, 0.42, 16, 28, 24, true); ribGeo.translate(0, -8, 0); ribGeo.rotateZ(-Math.PI / 2);
  engines.forEach(e => { const m = new THREE.Mesh(ribGeo, ribMat); m.position.copy(e.position).add(new THREE.Vector3(-0.12, 0, 0)); trails.add(m); });
  const exhaust = engines.map(e => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture('rgba(255,236,214,1)', 'rgba(255,150,80,.45)'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    s.position.copy(e.position).add(new THREE.Vector3(-0.1, 0, 0)); s.scale.set(0.3, 0.22, 1); root.add(s); return s; });

  /* navigation lights, anti-collision beacons and strobes; blade antennas */
  const lamp = (col, x, y, z, sz) => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(col, col.replace(/[\d.]+\)$/, '0.35)')), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    sp.position.set(x, y, z); sp.scale.set(sz, sz, 1); root.add(sp); const b = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(col.replace(/rgba?\(([^)]*)\)/, (m, a) => 'rgb(' + a.split(',').slice(0, 3).join(',') + ')')) })); b.position.set(x, y, z); root.add(b); return sp; };
  const navR = lamp('rgba(255,60,48,1)', -4.12, -0.2, -2.44, 0.34), navG = lamp('rgba(70,255,120,1)', -4.12, -0.2, 2.44, 0.34), tailW = lamp('rgba(255,255,255,1)', -4.92, 1.5, 0, 0.22);
  const strobes = [lamp('rgba(255,255,255,1)', -4.2, -0.2, -2.45, 0.6), lamp('rgba(255,255,255,1)', -4.2, -0.2, 2.45, 0.6)];
  const beacons = [lamp('rgba(255,40,30,1)', -0.6, centre(0.56) + radius(-0.6) * 1.06, 0, 0.42), lamp('rgba(255,40,30,1)', 0.4, centre(0.46) - radius(0.4) * 1.08, 0, 0.42)];
  const antMat = new THREE.MeshStandardMaterial({ color: 0x3a414b, metalness: 0.5, roughness: 0.45, clippingPlanes: clip });
  const ash = new THREE.Shape(); ash.moveTo(0, 0); ash.lineTo(0.16, 0); ash.lineTo(0.06, 0.1); ash.lineTo(0.02, 0.1); ash.closePath();
  const ag = new THREE.ExtrudeGeometry(ash, { depth: 0.008, bevelEnabled: false }); ag.translate(0, 0, -0.004);
  [[1.4, 1], [-1.6, 1], [0.9, -1]].forEach(([x, up]) => { const m = new THREE.Mesh(ag, antMat); const r = radius(x); m.position.set(x - 0.08, centre((5 - x) / 10) + up * r * 1.0, 0); if (up < 0) m.rotation.x = Math.PI; root.add(m); });
  [strobes, beacons].forEach(a => a.forEach(sp => sp.material.opacity = 0));

  /* named points for callouts (model coordinates) */
  const anchors = {
    nose: new THREE.Vector3(4.3, 0.0, 0), cockpit: new THREE.Vector3(3.6, 0.17, 0),
    inlet: new THREE.Vector3(-3.1, -0.345, 1.1), wing: new THREE.Vector3(-3.4, -0.2, 2.05), cabin: new THREE.Vector3(0.0, 0.2, 0.25),
    waist: new THREE.Vector3(-1.2, 0.05, radius(-1.2)), fin: new THREE.Vector3(-4.4, 1.15, 0.02), cone: new THREE.Vector3(1.0, 2.6, 0)
  };

  let trailI = 0;
  function update(t, dt) {
    coneMat.uniforms.uT.value = t;
    trailI = Math.min(1, trailI + dt / 1.2);
    exhaust.forEach((s, i) => s.material.opacity = trailI * (0.7 + 0.3 * Math.sin(t * 24 + i * 1.7)));
    ribMat.uniforms.uI.value = trailI; ribMat.uniforms.uT.value = t;
    const ph = t % 1.25, fl = ph < 0.045 || (ph > 0.16 && ph < 0.2) ? 1 : 0; strobes.forEach(sp => sp.material.opacity = fl);
    const bp = (t + 0.4) % 1.0; beacons.forEach((sp, i) => sp.material.opacity = Math.max(0, 1 - Math.abs(((bp + i * 0.5) % 1) - 0.1) / 0.08));
    navR.material.opacity = navG.material.opacity = 0.85; tailW.material.opacity = 0.7;
  }
  return { root, fuselage, wing, fin, engines, wire, wireMat, machCone, tailCone, coneMat, trails, anchors, update,
    setMach(M) { const k = Math.tan(Math.asin(1 / M)) / Math.tan(mu); machCone.scale.set(1, k, k); tailCone.scale.set(0.85, 0.85 * k, 0.85 * k); },
    setShock(v) { coneMat.uniforms.uI.value = v; }, setWire(v) { wireMat.opacity = v; wire.visible = v > 0.003; }, setTrails(on) { trails.visible = on; exhaust.forEach(s => s.visible = on); } };
}

/* ---------- sky at 17 km: gradient sky, low sun and a moving sea of clouds far below ---------- */
const PALETTES = {
  dusk: { zen: [0.03, 0.08, 0.2], up: [0.12, 0.28, 0.52], hor: [0.98, 0.7, 0.48], sun: [1.0, 0.78, 0.52], cloudLit: [1.0, 0.86, 0.72], cloudShade: [0.36, 0.42, 0.58], sunEl: 0.1 },
  twilight: { zen: [0.01, 0.026, 0.07], up: [0.035, 0.09, 0.2], hor: [0.58, 0.42, 0.4], sun: [0.98, 0.64, 0.42], cloudLit: [0.72, 0.62, 0.62], cloudShade: [0.08, 0.12, 0.22], sunEl: 0.04 },
  night: { zen: [0.006, 0.016, 0.045], up: [0.02, 0.06, 0.14], hor: [0.36, 0.3, 0.36], sun: [0.95, 0.62, 0.42], cloudLit: [0.42, 0.42, 0.52], cloudShade: [0.06, 0.09, 0.16], sunEl: 0.035 }
};
const SKY_FN = 'uniform vec3 uZen; uniform vec3 uUp; uniform vec3 uHor; uniform vec3 uSunC; uniform vec3 uSun;\n' +
  'vec3 skyCol(vec3 d){ float e=d.y; vec3 c=mix(uHor,uUp,smoothstep(0.0,0.28,e)); c=mix(c,uZen,smoothstep(0.28,0.95,e));\n' +
  ' float s=max(dot(d,uSun),0.); float az=max(dot(normalize(vec3(d.x,0.,d.z)),normalize(vec3(uSun.x,0.,uSun.z))),0.);\n' +
  ' c+=uSunC*(pow(s,12.)*0.38+pow(az,8.)*0.16*(1.-smoothstep(0.,0.22,abs(e)))); c+=vec3(1.,0.95,0.85)*smoothstep(0.9993,0.9998,s)*6.; c+=uSunC*pow(s,180.)*1.2;\n' +
  ' if(e<0.) c=mix(c,uHor*0.55+uSunC*0.1,smoothstep(0.,-0.25,e)); return c; }\n';

export function buildSky(opts = {}) {
  const P = PALETTES[opts.palette || 'dusk'], v3 = a => new THREE.Vector3(a[0], a[1], a[2]), K = opts.k || 1;
  const az = opts.sunAz != null ? opts.sunAz : 2.4;
  const sunDir = new THREE.Vector3(Math.cos(az) * Math.cos(P.sunEl), Math.sin(P.sunEl), Math.sin(az) * Math.cos(P.sunEl)).normalize();
  const common = { uZen: { value: v3(P.zen) }, uUp: { value: v3(P.up) }, uHor: { value: v3(P.hor) }, uSunC: { value: v3(P.sun) }, uSun: { value: sunDir } };
  const group = new THREE.Group();
  const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: common,
    vertexShader: 'varying vec3 vD; void main(){ vD=normalize(position); vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.); gl_Position=p.xyww; }',
    fragmentShader: SKY_FN + 'varying vec3 vD; void main(){ gl_FragColor=vec4(skyCol(normalize(vD)),1.); }' });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(400 * K, 48, 24), skyMat); sky.renderOrder = -2; group.add(sky);
  const oct = opts.lite ? 4 : 5;
  const cloudMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false,
    uniforms: Object.assign({ uK: { value: K }, uT: { value: 0 }, uLit: { value: v3(P.cloudLit) }, uShade: { value: v3(P.cloudShade) }, uSpeed: { value: opts.speed || 0.9 }, uCam: { value: new THREE.Vector3() } }, common),
    vertexShader: 'varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: SKY_FN + 'uniform float uK; uniform float uT; uniform vec3 uLit; uniform vec3 uShade; uniform float uSpeed; uniform vec3 uCam; varying vec3 vW;\n' +
      'float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }\n' +
      'float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }\n' +
      'float fbm(vec2 p){ float a=0.5, s=0.; for(int i=0;i<' + oct + ';i++){ s+=a*n(p); p=p*2.03+vec2(17.1,9.2); a*=0.5; } return s; }\n' +
      'float fb3(vec2 p){ float a=0.5, s=0.; for(int i=0;i<3;i++){ s+=a*n(p); p=p*2.03+vec2(17.1,9.2); a*=0.5; } return s*1.14; }\n' +
      'void main(){ vec2 q=vW.xz*0.055/uK+vec2(uT*uSpeed*0.06,0.); q+=0.7*vec2(fb3(q*0.45),fb3(q*0.45+vec2(3.1,1.7))); float d=fbm(q)+0.07*(n(q*7.3)-0.5); float d2=fb3(q+uSun.xz*0.14)+(d-fb3(q));\n' +
      ' float cov=smoothstep(0.46,0.6,d); float lit=clamp(0.5+(d-d2)*6.,0.,1.); float top=smoothstep(0.55,0.8,d);\n' +
      ' vec3 c=mix(uShade,uLit,lit*0.9+0.1)*(0.66+0.5*top); vec3 gap=uShade*0.42; c=mix(gap,c,cov);\n' +
      ' vec3 dir=normalize(vW-uCam); float dist=length(vW.xz-uCam.xz); float fog=smoothstep(35.*uK,240.*uK,dist);\n' +
      ' c=mix(c,skyCol(normalize(vec3(dir.x,-0.015,dir.z))),fog); float edge=1.-smoothstep(260.*uK,300.*uK,dist); gl_FragColor=vec4(c,edge); }' });
  const clouds = new THREE.Mesh(new THREE.PlaneGeometry(620 * K, 620 * K, 1, 1).rotateX(-Math.PI / 2), cloudMat);
  clouds.position.y = opts.cloudY != null ? opts.cloudY : -9; clouds.renderOrder = -1; group.add(clouds);
  function update(t, camera) { cloudMat.uniforms.uT.value = t; sky.position.copy(camera.position); clouds.position.x = camera.position.x; clouds.position.z = camera.position.z; cloudMat.uniforms.uCam.value.copy(camera.position); }
  /* environment map for reflections on the paint, from a copy of the same sky with a bright cloud floor */
  function envMap(renderer) {
    const es = new THREE.Scene();
    es.add(new THREE.Mesh(new THREE.SphereGeometry(50, 48, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: Object.assign({ uLit: { value: v3(P.cloudLit) }, uShade: { value: v3(P.cloudShade) } }, common),
      vertexShader: 'varying vec3 vD; void main(){ vD=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: SKY_FN + 'uniform vec3 uLit; uniform vec3 uShade; varying vec3 vD; void main(){ vec3 d=normalize(vD); vec3 c=skyCol(d); if(d.y<-0.02){ c=mix(uShade,uLit,0.35+0.4*max(dot(normalize(vec3(d.x,0.,d.z)),normalize(vec3(uSun.x,0.,uSun.z))),0.)); c=mix(c,uHor,smoothstep(-0.2,-0.02,d.y)*0.6); } gl_FragColor=vec4(c,1.); }' })));
    const pm = new THREE.PMREMGenerator(renderer), rt = pm.fromScene(es, 0.02); pm.dispose(); return rt.texture;
  }
  return { group, sky, clouds, sunDir, palette: P, update, envMap };
}

/* top-view silhouette used in 2D diagrams (nose toward +x) */
export const PLANE_PATH = 'M12 0C10.5-.55 7-1 3.2-1.15L-1-1.3-5.6-6.3-7.6-6.4-8.2-1.35-10.8-1-11.3 0-10.8 1-8.2 1.35-7.6 6.4-5.6 6.3-1 1.3 3.2 1.15C7 1 10.5.55 12 0Z';
