/* Vyadh CFD results viewer: opens VTK results (OpenFOAM foamToVTK, SU2, ParaView) in the browser with three.js.
   Files are read on this device in a web worker (vtk-core.js); nothing is uploaded. */
import * as THREE from './three.module.min.js?v=4d8e72af';
import { OrbitControls } from './OrbitControls.js?v=d3108a6a';
const $ = id => document.getElementById(id), RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const FONT = 'Archivo, system-ui, -apple-system, "Segoe UI", sans-serif';
const fmt = v => { if (!isFinite(v)) return '–'; const a = Math.abs(v); return a !== 0 && (a < 1e-3 || a >= 1e5) ? v.toExponential(3) : (+v.toPrecision(5)).toString(); };

/* ---------- worker ---------- */
const coreURL = [...document.scripts].map(s => s.src).find(u => /vtk-core\.js/.test(u));
const wcode = `importScripts(${JSON.stringify(coreURL)}); const V = self.VVTK, BL = [];
onmessage = async e => { const m = e.data;
  if (m.op === 'load') { const out = [];
    for (const f of m.files) { try { postMessage({ op: 'progress', text: 'Reading ' + f.name + '…' }); const bs = await V.parse(f.name, f.buf);
      for (const B of bs) { postMessage({ op: 'progress', text: 'Building the surface of ' + B.name + '…' }); const s = V.surface(B), id = BL.length; BL.push(B);
        const pd = B.pd, cd = B.cd; B.pd = {}; B.cd = {};
        out.push({ id, name: B.name, np: B.pts.length / 3, nc: B.types.length, types: V.typeCount(B), bounds: V.bounds(B.pts), pd, cd, surf: s }); } }
      catch (err) { out.push({ error: f.name + ': ' + (err.message || err) }); } }
    const tr = []; out.forEach(b => { if (b.surf) { tr.push(b.surf.pos.buffer, b.surf.pid.buffer, b.surf.cid.buffer, b.surf.edges.buffer); [b.pd, b.cd].forEach(D => Object.values(D).forEach(a => tr.push(a.data.buffer))); } });
    postMessage({ op: 'loaded', blocks: out }, tr); }
  else if (m.op === 'slice') { const parts = []; m.ids.forEach(id => { const B = BL[id]; if (B) { const s = V.slice(B, m.n, m.d); parts.push({ id, s }); } });
    const tr = []; parts.forEach(p => tr.push(p.s.pos.buffer, p.s.ia.buffer, p.s.ib.buffer, p.s.t.buffer, p.s.cid.buffer)); postMessage({ op: 'slice', seq: m.seq, parts }, tr); }
  else if (m.op === 'line') { const parts = []; m.ids.forEach(id => { const B = BL[id]; if (B) parts.push({ id, r: V.locate(B, m.pts) }); }); postMessage({ op: 'line', seq: m.seq, parts }); }
  else if (m.op === 'clear') BL.length = 0; };`;
const W = new Worker(URL.createObjectURL(new Blob([wcode], { type: 'text/javascript' })));
W.onmessage = e => { const m = e.data; if (m.op === 'progress') status(m.text); else if (m.op === 'loaded') loaded(m.blocks); else if (m.op === 'slice') sliced(m); else if (m.op === 'line') lined(m); };
W.onerror = e => status('The reader stopped: ' + (e.message || 'out of memory?') + ' Try a smaller file.', true);

/* ---------- three.js scene ---------- */
const cv = $('vw'), renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, preserveDrawingBuffer: true }); renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
renderer.localClippingEnabled = true;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 2, 0.001, 1e6), controls = new OrbitControls(camera, cv); controls.enableDamping = !RM;
scene.add(new THREE.HemisphereLight(0xffffff, 0x8899aa, 1.6)); const key = new THREE.DirectionalLight(0xffffff, 1.3); camera.add(key); key.position.set(0.4, 0.6, 1); scene.add(camera);
const root = new THREE.Group(); scene.add(root);
const bgTop = new THREE.Color('#1B1D20'), bgBot = new THREE.Color('#383C43');
{ const c = document.createElement('canvas'); c.width = 2; c.height = 256; const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#' + bgTop.getHexString()); gr.addColorStop(1, '#' + bgBot.getHexString()); g.fillStyle = gr; g.fillRect(0, 0, 2, 256); scene.background = new THREE.CanvasTexture(c); }
const marker = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffffff })); marker.visible = false; scene.add(marker);
let need = true, demoNext = false; const kick = () => { need = true; };
controls.addEventListener('change', kick);
function size() { const w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); kick(); }
new ResizeObserver(size).observe(cv);
function frame() { requestAnimationFrame(frame); if (controls.enableDamping) controls.update(); if (need) { renderer.render(scene, camera); need = false; legend(); } }
requestAnimationFrame(frame);

/* ---------- state ---------- */
const S = { line: false, lax: 1, la: 0.5, lb: 0.5, lineSeq: 0, blocks: [], field: null, comp: 'mag', cmap: 'cool', auto: true, lo: 0, hi: 1, mode: 'surf', opacity: 1, slice: false, axis: 2, sp: 0.5, sliceSeq: 0, outer: true };
const CM = { cool: ['#3B4CC0', '#6688EE', '#AAC7FD', '#DDDDDD', '#F7B89C', '#E7745B', '#B40426'], viridis: ['#440154', '#46327E', '#365C8D', '#277F8E', '#1FA187', '#4AC16D', '#A0DA39', '#FDE725'],
  jet: ['#00007F', '#0000FF', '#007FFF', '#00FFFF', '#7FFF7F', '#FFFF00', '#FF7F00', '#FF0000', '#7F0000'], hot: ['#000000', '#5C0B0B', '#B32C0B', '#E8740F', '#F6C343', '#FFFFFF'], gray: ['#111111', '#EEEEEE'] };
let LUT = null; function buildLUT() { const st = CM[S.cmap].map(h => new THREE.Color(h)); LUT = new Float32Array(256 * 3); for (let i = 0; i < 256; i++) { const f = i / 255 * (st.length - 1), k = Math.min(st.length - 2, Math.floor(f)), t = f - k, c = st[k].clone().lerp(st[k + 1], t); LUT[i * 3] = c.r; LUT[i * 3 + 1] = c.g; LUT[i * 3 + 2] = c.b; } }
buildLUT();
const fieldKeys = () => { const m = new Map(); S.blocks.forEach(b => { [['P', b.pd], ['C', b.cd]].forEach(([k, D]) => Object.keys(D).forEach(n => { const id = k + ':' + n; if (!m.has(id)) m.set(id, { id, name: n, at: k, nc: D[n].nc }); })); }); return [...m.values()]; };
const comp = (a, i, nc) => { if (nc === 1) return a[i]; const o = i * nc; if (S.comp === 'mag' || nc !== 3 && S.comp !== 'mag' && +S.comp >= nc) { let s = 0; for (let k = 0; k < nc; k++) s += a[o + k] * a[o + k]; return Math.sqrt(s); } return a[o + +S.comp]; };
function arr(b) { if (!S.field) return null; const [k, n] = [S.field.slice(0, 1), S.field.slice(2)]; const D = (k === 'P' ? b.pd : b.cd)[n]; return D ? { at: k, ...D } : null; }

/* ---------- loading ---------- */
function status(t, bad) { const s = $('vstat'); s.textContent = t; s.classList.toggle('bad', !!bad); s.hidden = !t; }
async function open(files) {
  const list = [...files].filter(f => /\.(vtk|vtu|vtp|vts)$/i.test(f.name)); const other = [...files].length - list.length;
  if (!list.length) { status(other ? 'None of these is a VTK file. Open .vtk, .vtu, .vtp or .vts files (in OpenFOAM, run foamToVTK).' : '', true); return; }
  status('Reading ' + list.length + ' file' + (list.length > 1 ? 's' : '') + '…'); $('drop').hidden = true;
  const fs = []; for (const f of list) fs.push({ name: f.name, buf: await f.arrayBuffer() });
  W.postMessage({ op: 'load', files: fs }, fs.map(f => f.buf));
}
function loaded(bl) {
  const errs = bl.filter(b => b.error).map(b => b.error), ok = bl.filter(b => !b.error);
  ok.forEach(b => { b.visible = true; S.blocks.push(b); build(b); });
  if (!S.blocks.length) { status(errs.join(' · ') || 'Nothing to show.', true); $('drop').hidden = false; return; }
  status(errs.length ? errs.join(' · ') : '', !!errs.length);
  const keys = fieldKeys(); if (!S.field || !keys.find(k => k.id === S.field)) { const pick = keys.find(k => k.at === 'P' && /^p$/i.test(k.name)) || keys.find(k => /^p/i.test(k.name)) || keys.find(k => k.at === 'P') || keys[0]; S.field = pick ? pick.id : null; S.comp = 'mag'; }
  panel(); recolor(); fit(); info();
  if (demoNext) { demoNext = false; camera.position.lerp(controls.target, 0.6); controls.update(); S.slice = true; S.axis = 2; S.sp = 0.5; $('slon').checked = true; $('slx').hidden = false; $('slp').value = 0.5; [...$('slax').children].forEach(c => c.setAttribute('aria-pressed', c.dataset.v === '2')); }
  if (S.slice) doSlice();
  if (S.line) doLine();
  $('vtools').hidden = false;
}
function build(b) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(b.surf.pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(b.surf.pos.length), 3)); g.computeVertexNormals();
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
  b.mesh = new THREE.Mesh(g, mat); b.mesh.userData.b = b; b.mesh.userData.kind = 'surf';
  const eg = new THREE.BufferGeometry(); eg.setAttribute('position', new THREE.BufferAttribute(b.surf.edges, 3));
  b.lines = new THREE.LineSegments(eg, new THREE.LineBasicMaterial({ color: 0x1B1D20, transparent: true, opacity: 0.45 }));
  b.grp = new THREE.Group(); b.grp.add(b.mesh, b.lines); root.add(b.grp); b.scal = new Float32Array(b.surf.pos.length / 3);
}
/* ---------- colouring ---------- */
function values(b, part) { /* scalar per vertex of the surface (part='surf') or of the slice */
  const A = arr(b), nV = part === 'surf' ? b.surf.pos.length / 3 : b.sl.pos.length / 3, out = part === 'surf' ? b.scal : (b.sl.scal || (b.sl.scal = new Float32Array(nV)));
  if (!A) { out.fill(NaN); return out; }
  if (part === 'surf') { if (A.at === 'P') for (let v = 0; v < nV; v++) out[v] = comp(A.data, b.surf.pid[v], A.nc); else for (let v = 0; v < nV; v++) out[v] = comp(A.data, b.surf.cid[(v / 3) | 0], A.nc); }
  else { const s = b.sl; if (A.at === 'P') for (let v = 0; v < nV; v++) { const x = comp(A.data, s.ia[v], A.nc), y = comp(A.data, s.ib[v], A.nc); out[v] = x + (y - x) * s.t[v]; } else for (let v = 0; v < nV; v++) out[v] = comp(A.data, s.cid[(v / 3) | 0], A.nc); }
  return out;
}
function recolor() {
  const vis = S.blocks.filter(b => b.visible); vis.forEach(b => { values(b, 'surf'); if (b.sl) values(b, 'slice'); });
  if (S.auto) { let lo = Infinity, hi = -Infinity; vis.forEach(b => { const use = S.slice && b.sl ? [b.sl.scal] : [b.scal]; if (S.slice && b.sl && S.outer) use.push(b.scal); use.forEach(a => { for (let i = 0; i < a.length; i++) { const v = a[i]; if (v < lo) lo = v; if (v > hi) hi = v; } }); });
    if (!isFinite(lo)) { lo = 0; hi = 1; } if (hi - lo < 1e-30 * Math.max(1, Math.abs(hi))) { hi = lo + (Math.abs(lo) || 1) * 1e-6; } S.lo = lo; S.hi = hi; $('rlo').value = fmt(lo); $('rhi').value = fmt(hi); }
  const paint = (scal, col) => { const k = 255 / (S.hi - S.lo); for (let i = 0; i < scal.length; i++) { const v = scal[i]; if (!isFinite(v)) { col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = 0.72; continue; } const j = Math.max(0, Math.min(255, Math.round((v - S.lo) * k))) * 3; col[i * 3] = LUT[j]; col[i * 3 + 1] = LUT[j + 1]; col[i * 3 + 2] = LUT[j + 2]; } };
  S.blocks.forEach(b => { const ca = b.mesh.geometry.getAttribute('color'); paint(b.scal, ca.array); ca.needsUpdate = true; if (b.sm) { const c2 = b.sm.geometry.getAttribute('color'); paint(b.sl.scal, c2.array); c2.needsUpdate = true; } });
  style(); kick(); if (S.line) plotLine();
}
function style() {
  const slicing = S.slice && S.blocks.some(q => q.sl);
  S.blocks.forEach(b => { b.grp.visible = b.visible; const m = b.mesh.material, op = slicing && b.surf.d3 ? (S.outer ? Math.min(S.opacity, 0.18) : 0) : S.opacity;
    m.transparent = op < 1; m.opacity = op; m.depthWrite = op >= 1; b.mesh.visible = S.mode !== 'wire' && op > 0; b.lines.visible = S.mode !== 'surf' && !(slicing && b.surf.d3); b.lines.material.opacity = S.mode === 'wire' ? 0.9 : 0.45; b.lines.material.color.set(S.mode === 'wire' ? 0xC9D7E5 : 0x1B1D20); m.needsUpdate = true;
    if (b.sm) b.sm.visible = S.slice && b.visible; });
  kick();
}
/* ---------- legend (drawn on a 2D canvas over the view) ---------- */
function legend() {
  const c = $('leg'), dpr = Math.min(2, devicePixelRatio || 1), w = c.clientWidth, h = c.clientHeight; if (c.width !== w * dpr) { c.width = w * dpr; c.height = h * dpr; }
  const g = c.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h); if (!S.field || !S.blocks.length) return;
  const f = fieldKeys().find(k => k.id === S.field); if (!f) return; const bw = Math.min(260, w - 40), x = 16, y = h - 44;
  const gr = g.createLinearGradient(x, 0, x + bw, 0); CM[S.cmap].forEach((col, i, a) => gr.addColorStop(i / (a.length - 1), col)); g.fillStyle = 'rgba(18,19,21,.72)'; g.beginPath(); g.roundRect ? g.roundRect(x - 10, y - 26, bw + 20, 62, 8) : g.rect(x - 10, y - 26, bw + 20, 62); g.fill();
  g.fillStyle = gr; g.fillRect(x, y, bw, 9); g.fillStyle = '#E6EEF6'; g.font = `12.5px ${FONT}`; g.textAlign = 'left';
  g.fillText(`${f.name}${f.nc > 1 ? (S.comp === 'mag' ? ' magnitude' : ' ' + 'XYZ'[+S.comp]) : ''} (${f.at === 'P' ? 'point' : 'cell'} data)`, x, y - 8);
  g.font = `11.5px ${FONT}`; g.fillStyle = '#C9D7E5'; [0, 0.5, 1].forEach(t => { g.textAlign = t === 0 ? 'left' : t === 1 ? 'right' : 'center'; g.fillText(fmt(S.lo + (S.hi - S.lo) * t), x + bw * t, y + 23); });
}
/* ---------- camera ---------- */
function bbox() { const b = [Infinity, -Infinity, Infinity, -Infinity, Infinity, -Infinity]; S.blocks.filter(q => q.visible).forEach(q => { for (let k = 0; k < 6; k++) b[k] = k % 2 ? Math.max(b[k], q.bounds[k]) : Math.min(b[k], q.bounds[k]); }); return b; }
function fit(dir) {
  const b = bbox(); if (!isFinite(b[0])) return; const c = new THREE.Vector3((b[0] + b[1]) / 2, (b[2] + b[3]) / 2, (b[4] + b[5]) / 2), L = Math.hypot(b[1] - b[0], b[3] - b[2], b[5] - b[4]) || 1;
  const ext = [b[1] - b[0], b[3] - b[2], b[5] - b[4]], thin = ext.indexOf(Math.min(...ext)), flat = Math.min(...ext) < 0.05 * Math.max(...ext);
  dir = dir || (flat ? ['x', 'y', 'z'][thin] : 'iso');
  const D = { x: [1, 0, 0], '-x': [-1, 0, 0], y: [0, 1, 0], '-y': [0, -1, 0], z: [0, 0, 1], '-z': [0, 0, -1], iso: [1, 0.8, 1.2] }[dir], v = new THREE.Vector3(...D).normalize();
  camera.up.set(0, dir === 'y' || dir === '-y' ? 0 : 1, dir === 'y' || dir === '-y' ? -1 : 0); camera.near = L / 1000; camera.far = L * 100; camera.updateProjectionMatrix();
  camera.position.copy(c).addScaledVector(v, L / 2 / Math.tan(camera.fov * Math.PI / 360) * 1.05 * Math.max(1, 1 / camera.aspect)); controls.target.copy(c); controls.update(); marker.scale.setScalar(L * 0.006); kick();
}
/* ---------- slice ---------- */
let sliceBusy = false, slicePending = false;
function doSlice() {
  const ids = S.blocks.filter(b => b.visible && b.surf.d3).map(b => b.id); if (!ids.length) { $('slmsg').textContent = 'Slices need volume cells; these files hold surfaces only.'; return; } $('slmsg').textContent = '';
  if (sliceBusy) { slicePending = true; return; } sliceBusy = true;
  const b = bbox(), n = [0, 0, 0]; n[S.axis] = 1; const d = b[2 * S.axis] + (b[2 * S.axis + 1] - b[2 * S.axis]) * S.sp; $('spv').textContent = `${'xyz'[S.axis]} = ${fmt(d)}`;
  W.postMessage({ op: 'slice', ids, n, d, seq: ++S.sliceSeq });
}
function sliced(m) {
  sliceBusy = false; S.blocks.forEach(b => { if (b.sm) { b.grp.remove(b.sm); b.sm.geometry.dispose(); b.sm = null; b.sl = null; } });
  m.parts.forEach(({ id, s }) => { const b = S.blocks.find(q => q.id === id); if (!b || !s.pos.length) return; b.sl = s;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(s.pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(s.pos.length), 3)); g.computeVertexNormals();
    b.sm = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })); b.sm.userData.b = b; b.sm.userData.kind = 'slice'; b.grp.add(b.sm); });
  recolor(); if (slicePending) { slicePending = false; doSlice(); }
}
/* ---------- probe ---------- */
const ray = new THREE.Raycaster(); let down = null;
cv.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; });
cv.addEventListener('pointerup', e => { if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 4) return; const r = cv.getBoundingClientRect();
  ray.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1), camera);
  const objs = []; S.blocks.forEach(b => { if (!b.visible) return; if (b.sm && b.sm.visible) objs.push(b.sm); if (b.mesh.visible && b.mesh.material.opacity > 0.5) objs.push(b.mesh); });
  const hit = ray.intersectObjects(objs, false)[0]; if (!hit) { marker.visible = false; $('probe').hidden = true; kick(); return; }
  const b = hit.object.userData.b, sc = hit.object.userData.kind === 'surf' ? b.scal : b.sl.scal, f = hit.face, P = hit.object.geometry.getAttribute('position'), V3 = i => new THREE.Vector3().fromBufferAttribute(P, i);
  const bc = new THREE.Triangle(V3(f.a), V3(f.b), V3(f.c)).getBarycoord(hit.point, new THREE.Vector3()) || new THREE.Vector3(1 / 3, 1 / 3, 1 / 3);
  const v = sc[f.a] * bc.x + sc[f.b] * bc.y + sc[f.c] * bc.z, k = fieldKeys().find(q => q.id === S.field), p = hit.point;
  marker.position.copy(p); marker.visible = true; $('probe').hidden = false;
  $('probe').innerHTML = `<b>${k ? k.name : 'value'}${k && k.nc > 1 ? (S.comp === 'mag' ? ' magnitude' : ' ' + 'XYZ'[+S.comp]) : ''} = ${fmt(v)}</b><span>at (${fmt(p.x)}, ${fmt(p.y)}, ${fmt(p.z)}) on ${hit.object.userData.kind === 'surf' ? 'the surface' : 'the slice'} of ${b.name}</span>`; kick(); });

/* ---------- plot over line ---------- */
let LN = null, lineBusy = false, linePending = false; const NL = 300;
const lineObj = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0xFFC56E, depthTest: false, transparent: true })); lineObj.renderOrder = 10; lineObj.visible = false; scene.add(lineObj);
function linePts() { const b = bbox(), A = S.lax, o = [0, 1, 2].filter(k => k !== A), pts = new Float64Array(3 * NL), q = [0, 0, 0];
  q[o[0]] = b[2 * o[0]] + (b[2 * o[0] + 1] - b[2 * o[0]]) * S.la; q[o[1]] = b[2 * o[1]] + (b[2 * o[1] + 1] - b[2 * o[1]]) * S.lb;
  for (let i = 0; i < NL; i++) { const t = i / (NL - 1); q[A] = b[2 * A] + (b[2 * A + 1] - b[2 * A]) * t; pts.set(q, 3 * i); }
  $('lnal').textContent = `${'xyz'[o[0]]} = ${fmt(q[o[0]])}`; $('lnbl').textContent = `${'xyz'[o[1]]} = ${fmt(q[o[1]])}`; return pts; }
function doLine() { const ids = S.blocks.filter(b => b.visible && b.surf.d3).map(b => b.id); if (!ids.length) { $('lninfo').textContent = 'Plot over line needs volume cells; these files hold surfaces only.'; return; }
  if (lineBusy) { linePending = true; return; } lineBusy = true; const pts = linePts(); LN = { pts, parts: null };
  lineObj.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array([pts[0], pts[1], pts[2], pts[3 * NL - 3], pts[3 * NL - 2], pts[3 * NL - 1]]), 3)); lineObj.geometry.computeBoundingSphere(); lineObj.visible = true; kick();
  W.postMessage({ op: 'line', ids, pts, seq: ++S.lineSeq }); }
function lined(m) { lineBusy = false; if (LN) LN.parts = m.parts; plotLine(); if (linePending) { linePending = false; doLine(); } }
function lineValues() { if (!LN || !LN.parts) return null; const out = new Float64Array(NL).fill(NaN);
  for (const { id, r } of LN.parts) { const b = S.blocks.find(q => q.id === id); if (!b || !b.visible) continue; const A = arr(b); if (!A) continue;
    for (let i = 0; i < NL; i++) { if (!isNaN(out[i]) || r.cell[i] < 0) continue; if (A.at === 'P') { let v = 0; for (let k = 0; k < 4; k++) v += comp(A.data, r.ids[4 * i + k], A.nc) * r.w[4 * i + k]; out[i] = v; } else out[i] = comp(A.data, r.cell[i], A.nc); } }
  return out; }
function plotLine() { const c = $('chL'), g = c.getContext('2d'), Wd = c.width, H = c.height; g.clearRect(0, 0, Wd, H); const v = lineValues(); if (!v) return;
  const x = Array.from({ length: NL }, (_, i) => LN.pts[3 * i + S.lax]), ok = [...v].filter(isFinite); if (!ok.length) { $('lninfo').textContent = 'The line misses the mesh. Move it with the two sliders.'; return; }
  let lo = Math.min(...ok), hi = Math.max(...ok); if (hi - lo < 1e-30) { lo -= 1; hi += 1; } const pad = (hi - lo) * 0.06; lo -= pad; hi += pad;
  const L = 64, R = 16, T = 14, B = 40, X = t => L + (t - x[0]) / (x[NL - 1] - x[0] || 1) * (Wd - L - R), Y = t => H - B - (t - lo) / (hi - lo) * (H - B - T);
  g.font = `12px ${FONT}`; g.fillStyle = '#4E6277'; g.strokeStyle = 'rgba(50,54,59,.12)'; g.lineWidth = 1;
  const ticks = (a, z, n) => { const raw = (z - a) / n, p = Math.pow(10, Math.floor(Math.log10(raw))), st = [1, 2, 2.5, 5, 10].map(k => k * p).find(k => (z - a) / k <= n + 1) || 10 * p, o = []; for (let t = Math.ceil(a / st) * st; t <= z + 1e-12 * Math.abs(z); t += st) o.push(+t.toPrecision(12)); return o; };
  ticks(lo, hi, 5).forEach(t => { g.beginPath(); g.moveTo(L, Y(t)); g.lineTo(Wd - R, Y(t)); g.stroke(); g.textAlign = 'right'; g.fillText(fmt(t), L - 6, Y(t) + 4); });
  ticks(Math.min(x[0], x[NL - 1]), Math.max(x[0], x[NL - 1]), 6).forEach(t => { g.textAlign = 'center'; g.fillText(fmt(t), X(t), H - B + 16); });
  const f = fieldKeys().find(q => q.id === S.field); g.fillText(`${'xyz'[S.lax]}`, (L + Wd - R) / 2, H - 6);
  g.strokeStyle = '#2F7FD0'; g.lineWidth = 2.4; g.beginPath(); let pen = false; for (let i = 0; i < NL; i++) { if (!isFinite(v[i])) { pen = false; continue; } if (pen) g.lineTo(X(x[i]), Y(v[i])); else { g.moveTo(X(x[i]), Y(v[i])); pen = true; } } g.stroke();
  $('lninfo').textContent = `${f ? f.name : ''}${f && f.nc > 1 ? (S.comp === 'mag' ? ' magnitude' : ' ' + 'XYZ'[+S.comp]) : ''} along ${'xyz'[S.lax]}, ${ok.length} of ${NL} points inside the mesh. Range ${fmt(Math.min(...ok))} to ${fmt(Math.max(...ok))}.`; }
/* ---------- panel ---------- */
function panel() {
  const keys = fieldKeys(), sel = $('fld'); sel.innerHTML = keys.map(k => `<option value="${k.id}"${k.id === S.field ? ' selected' : ''}>${k.name} · ${k.at === 'P' ? 'point' : 'cell'}${k.nc > 1 ? ' · ' + k.nc + ' comp.' : ''}</option>`).join('') || '<option>No arrays</option>';
  const f = keys.find(k => k.id === S.field), c = $('cmp'); c.hidden = !f || f.nc === 1;
  if (f && f.nc > 1) c.innerHTML = '<button type="button" data-v="mag">Magnitude</button>' + Array.from({ length: Math.min(3, f.nc) }, (_, i) => `<button type="button" data-v="${i}">${'XYZ'[i]}</button>`).join('');
  [...c.querySelectorAll('button')].forEach(b => b.setAttribute('aria-pressed', b.dataset.v === S.comp));
  $('blk').innerHTML = S.blocks.map(b => `<label class="bk"><input type="checkbox" data-id="${b.id}"${b.visible ? ' checked' : ''}><span>${esc(b.name)}</span><small>${b.nc.toLocaleString('en-IN')} cells</small></label>`).join('');
}
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const TN = { 1: 'vertices', 3: 'lines', 5: 'triangles', 7: 'polygons', 8: 'pixels', 9: 'quads', 10: 'tetrahedra', 11: 'voxels', 12: 'hexahedra', 13: 'prisms', 14: 'pyramids', 42: 'polyhedra (not drawn)' };
function info() {
  $('info').innerHTML = S.blocks.map(b => { const rg = (D, at) => Object.keys(D).map(n => { const a = D[n]; let lo = Infinity, hi = -Infinity; const m = a.data.length / a.nc; for (let i = 0; i < m; i++) { const v = comp.call(null, a.data, i, a.nc); if (v < lo) lo = v; if (v > hi) hi = v; } return `<tr><td>${esc(n)}</td><td>${at}</td><td>${a.nc}</td><td>${fmt(lo)}</td><td>${fmt(hi)}</td></tr>`; }).join('');
    const save = S.comp; S.comp = 'mag'; const rows = rg(b.pd, 'point') + rg(b.cd, 'cell'); S.comp = save;
    return `<div class="ib"><h3>${esc(b.name)}</h3><p>${b.np.toLocaleString('en-IN')} points, ${b.nc.toLocaleString('en-IN')} cells: ${Object.entries(b.types).map(([t, n]) => `${n.toLocaleString('en-IN')} ${TN[t] || 'type ' + t}`).join(', ')}. Bounds x ${fmt(b.bounds[0])} to ${fmt(b.bounds[1])}, y ${fmt(b.bounds[2])} to ${fmt(b.bounds[3])}, z ${fmt(b.bounds[4])} to ${fmt(b.bounds[5])}.</p>
      ${rows ? `<div class="tw"><table class="t"><thead><tr><th>Array</th><th>Data on</th><th>Comp.</th><th>Min</th><th>Max (magnitude)</th></tr></thead><tbody>${rows}</tbody></table></div>` : ''}</div>`; }).join('');
}
$('fld').onchange = e => { S.field = e.target.value; S.comp = 'mag'; S.auto = true; $('auto').checked = true; panel(); recolor(); };
$('cmp').onclick = e => { const b = e.target.closest('button'); if (!b) return; S.comp = b.dataset.v; S.auto = true; $('auto').checked = true; panel(); recolor(); };
$('cmap').onchange = e => { S.cmap = e.target.value; buildLUT(); recolor(); };
$('auto').onchange = e => { S.auto = e.target.checked; recolor(); };
['rlo', 'rhi'].forEach(id => $(id).addEventListener('change', () => { const lo = parseFloat($('rlo').value), hi = parseFloat($('rhi').value); if (isFinite(lo) && isFinite(hi) && hi > lo) { S.auto = false; $('auto').checked = false; S.lo = lo; S.hi = hi; recolor(); } }));
$('mode').onclick = e => { const b = e.target.closest('button'); if (!b) return; S.mode = b.dataset.v; [...$('mode').children].forEach(c => c.setAttribute('aria-pressed', c === b)); style(); };
$('op').oninput = e => { S.opacity = +e.target.value; style(); };
$('slon').onchange = e => { S.slice = e.target.checked; $('slx').hidden = !S.slice; if (S.slice) doSlice(); else { recolor(); } };
$('slax').onclick = e => { const b = e.target.closest('button'); if (!b) return; S.axis = +b.dataset.v; [...$('slax').children].forEach(c => c.setAttribute('aria-pressed', c === b)); doSlice(); };
$('slp').oninput = e => { S.sp = +e.target.value; doSlice(); };
$('outer').onchange = e => { S.outer = e.target.checked; recolor(); };
$('blk').onchange = e => { const id = +e.target.dataset.id, b = S.blocks.find(q => q.id === id); if (b) { b.visible = e.target.checked; recolor(); if (S.slice) doSlice(); if (S.line) doLine(); } };
$('lnon').onchange = e => { S.line = e.target.checked; $('lnx').hidden = !S.line; $('lncard').hidden = !S.line; lineObj.visible = S.line; kick(); if (S.line) doLine(); };
$('lnax').onclick = e => { const b = e.target.closest('button'); if (!b) return; S.lax = +b.dataset.v; [...$('lnax').children].forEach(c => c.setAttribute('aria-pressed', c === b)); doLine(); };
$('lna').oninput = e => { S.la = +e.target.value; doLine(); }; $('lnb').oninput = e => { S.lb = +e.target.value; doLine(); };
$('lncsv').onclick = () => { const v = lineValues(); if (!v) return; const f = fieldKeys().find(q => q.id === S.field), nm = (f ? f.name : 'value') + (f && f.nc > 1 ? (S.comp === 'mag' ? '_mag' : '_' + 'xyz'[+S.comp]) : '');
  const rows = ['x,y,z,' + nm]; for (let i = 0; i < NL; i++) rows.push([LN.pts[3 * i], LN.pts[3 * i + 1], LN.pts[3 * i + 2], isFinite(v[i]) ? v[i] : ''].join(','));
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([rows.join('\n')], { type: 'text/csv' })); a.download = 'plot-over-line.csv'; a.click(); };
document.querySelectorAll('[data-view]').forEach(b => b.onclick = () => fit(b.dataset.view));
$('shot').onclick = () => { renderer.render(scene, camera); const c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height; const g = c.getContext('2d'); g.drawImage(cv, 0, 0); g.drawImage($('leg'), 0, 0, c.width, c.height);
  g.fillStyle = 'rgba(255,255,255,.55)'; g.font = `${12 * c.width / cv.clientWidth}px ${FONT}`; g.textAlign = 'right'; g.fillText('vyadhaerospace.online', c.width - 12, c.height - 12);
  const a = document.createElement('a'); a.href = c.toDataURL('image/png'); a.download = 'cfd-result.png'; a.click(); };
$('clear').onclick = () => { S.blocks.forEach(b => { root.remove(b.grp); b.mesh.geometry.dispose(); b.lines.geometry.dispose(); if (b.sm) b.sm.geometry.dispose(); }); S.blocks = []; S.field = null; W.postMessage({ op: 'clear' }); marker.visible = false; $('probe').hidden = true; $('info').innerHTML = ''; $('blk').innerHTML = ''; $('vtools').hidden = true; $('drop').hidden = false; LN = null; lineObj.visible = false; status(''); kick(); };
const pick = $('file'); $('openf').onclick = () => pick.click(); $('open2').onclick = () => pick.click(); pick.onchange = () => { open(pick.files); pick.value = ''; };
$('demo').onclick = () => { status('Writing the demo files…'); $('drop').hidden = true; const fs = window.VVTK.demo(); demoNext = true; W.postMessage({ op: 'load', files: fs }, fs.map(f => f.buf)); };
const st = $('stage'); ['dragenter', 'dragover'].forEach(t => st.addEventListener(t, e => { e.preventDefault(); st.classList.add('over'); })); ['dragleave', 'drop'].forEach(t => st.addEventListener(t, e => { e.preventDefault(); st.classList.remove('over'); }));
st.addEventListener('drop', e => { if (e.dataTransfer && e.dataTransfer.files.length) open(e.dataTransfer.files); });
if (new URLSearchParams(location.search).get('demo') === '1') $('demo').click();
window.VViewer = { S, fit, recolor, doSlice, doLine, lineValues: () => lineValues() };
