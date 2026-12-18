/* Vyadh Truss Lab, 3D view: the solved truss as a steel bridge (two truss planes, cross ties, deck and bearings),
   members coloured by axial stress like an FEA results plot, with the deflected shape enlarged. Data from truss-lab.js. */
import * as THREE from './three.module.min.js?v=4d8e72af';
import { OrbitControls } from './OrbitControls.js?v=d3108a6a';
import { RoomEnvironment } from './RoomEnvironment.js?v=b5259152';

const $ = id => document.getElementById(id), TV = () => window.TrussView;
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const STOPS = [[0, [39, 71, 217]], [0.25, [31, 182, 232]], [0.5, [60, 208, 112]], [0.75, [242, 212, 58]], [1, [232, 64, 44]]];
function cmap(t) { t = Math.max(0, Math.min(1, t)); for (let i = 1; i < STOPS.length; i++) if (t <= STOPS[i][0]) { const a = STOPS[i - 1], b = STOPS[i], f = (t - a[0]) / (b[0] - a[0]); return new THREE.Color(...a[1].map((v, k) => (v + (b[1][k] - v) * f) / 255)); } return new THREE.Color(1, 0, 0); }
let G = null, on = false;
function init() {
  const cv = $('cv3'); let renderer; try { renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, preserveDrawingBuffer: true }); } catch (e) { return false; }
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, innerWidth < 760 ? 1.5 : 2)); renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(), pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.55;
  const sky = document.createElement('canvas'); sky.width = 4; sky.height = 256; const sx = sky.getContext('2d'), gr = sx.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#2F6DB0'); gr.addColorStop(0.62, '#9CC3E6'); gr.addColorStop(1, '#E3EEF6'); sx.fillStyle = gr; sx.fillRect(0, 0, 4, 256);
  const bt = new THREE.CanvasTexture(sky); bt.colorSpace = THREE.SRGBColorSpace; scene.background = bt; scene.fog = new THREE.Fog(0xD9E7F2, 60, 220);
  const camera = new THREE.PerspectiveCamera(34, 2, 0.05, 1000), controls = new OrbitControls(camera, cv); controls.enableDamping = true; controls.maxPolarAngle = Math.PI * 0.495;
  scene.add(new THREE.HemisphereLight(0xE6F0FF, 0x6A7556, 0.8)); const sun = new THREE.DirectionalLight(0xFFF2DE, 2.4); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0005; scene.add(sun); scene.add(sun.target);
  /* ground: grass with a gravel strip under the bridge */
  const gc = document.createElement('canvas'); gc.width = gc.height = 256; const gx = gc.getContext('2d'); gx.fillStyle = '#6F8452'; gx.fillRect(0, 0, 256, 256);
  for (let k = 0; k < 2600; k++) { const v = 90 + Math.random() * 60; gx.fillStyle = `rgba(${v * 0.75 | 0},${v | 0},${v * 0.55 | 0},.35)`; gx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2); }
  const gt = new THREE.CanvasTexture(gc); gt.colorSpace = THREE.SRGBColorSpace; gt.wrapS = gt.wrapT = THREE.RepeatWrapping; gt.repeat.set(60, 60);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), new THREE.MeshStandardMaterial({ map: gt, roughness: 1 })); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  const truss = new THREE.Group(); scene.add(truss);
  G = { renderer, scene, camera, controls, sun, ground, truss, cv, fitted: '' };
  new ResizeObserver(size).observe(cv.parentNode); size();
  const loop = () => { requestAnimationFrame(loop); if (!on) return; controls.update(); renderer.render(scene, camera); }; loop();
  return true;
}
function size() { if (!G) return; const w = G.cv.parentNode.clientWidth, h = Math.round(w < 640 ? w * 0.85 : w * 0.5); G.cv.style.height = h + 'px'; G.renderer.setSize(w, h, false); G.camera.aspect = w / h; G.camera.updateProjectionMatrix(); }
const steel = new THREE.MeshStandardMaterial({ color: 0x8C949C, metalness: 0.85, roughness: 0.38 }), concrete = new THREE.MeshStandardMaterial({ color: 0xB9B5AC, roughness: 0.92 }), dark = new THREE.MeshStandardMaterial({ color: 0x3B4046, metalness: 0.6, roughness: 0.5 });
function tube(a, b, r, mat) { const L = a.distanceTo(b), m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, L, 14), mat); m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()); m.castShadow = true; return m; }
function build() {
  if (!G || !TV()) return; const V = TV(), M = V.model(), R = V.result(), S = V.settings(), pre = V.preset();
  G.truss.children.slice().forEach(o => { G.truss.remove(o); o.traverse(m => { if (m.geometry) m.geometry.dispose(); if (m.material && m.material.userData.own) m.material.dispose(); }); });
  if (!M.nodes.length) return;
  const xs = M.nodes.map(p => p.x), ys = M.nodes.map(p => p.y), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), span = Math.max(1, x1 - x0);
  const ok = R && R.ok; let umax = 0; if (ok) M.nodes.forEach((p, j) => { umax = Math.max(umax, Math.hypot(R.u[2 * j], R.u[2 * j + 1])); });
  const e = V.anim() < 1 ? 1 - Math.pow(1 - V.anim(), 3) : 1, amp = ok && umax > 0 ? 0.045 * span / umax * V.scale() * e : 0;
  const bridge = pre === 'pratt' || pre === 'warren', wall = !bridge && M.nodes.filter(p => p.sup).length >= 2 && new Set(M.nodes.filter(p => p.sup).map(p => p.x)).size === 1;
  const W = Math.min(5, Math.max(1.6, span * 0.28)), lift = bridge ? 1.6 : wall ? 0.5 : 2.4, r = Math.max(0.06, S.D / 2000 * 1.6), zs = [-W / 2, W / 2];
  const P = (j, z) => { const p = M.nodes[j]; return new THREE.Vector3(p.x - (x0 + x1) / 2 + (ok ? R.u[2 * j] * amp : 0), p.y - y0 + lift + (ok ? R.u[2 * j + 1] * amp : 0), z); };
  let smax = 1; if (ok) smax = Math.max(1, ...R.members.map(m => Math.abs(m.sigma)));
  M.members.forEach((m, k) => {
    const col = ok ? cmap(0.5 + 0.5 * R.members[k].sigma / smax) : new THREE.Color(0x9aa3ad), mat = new THREE.MeshStandardMaterial({ color: col, metalness: 0.35, roughness: 0.45 }); mat.userData.own = true;
    zs.forEach(z => G.truss.add(tube(P(m.a, z), P(m.b, z), r, mat)));
  });
  /* gusset plates at the joints and cross ties between the two truss planes */
  M.nodes.forEach((p, j) => { zs.forEach(z => { const g = new THREE.Mesh(new THREE.SphereGeometry(r * 1.9, 14, 10), steel); g.position.copy(P(j, z)); g.castShadow = true; G.truss.add(g); });
    G.truss.add(tube(P(j, zs[0]), P(j, zs[1]), r * 0.55, steel)); });
  /* deck on the bottom chord of a bridge */
  if (bridge) { const deck = new THREE.Mesh(new THREE.BoxGeometry(span + 0.6, 0.25, W + 0.9), concrete); deck.position.set(0, lift - 0.32, 0); deck.castShadow = deck.receiveShadow = true; G.truss.add(deck);
    [-1, 1].forEach(s2 => { const rail = new THREE.Mesh(new THREE.BoxGeometry(span + 0.6, 0.08, 0.08), dark); rail.position.set(0, lift - 0.12, s2 * (W / 2 + 0.38)); G.truss.add(rail); }); }
  /* bearings and abutments, or a wall for a cantilever */
  M.nodes.forEach((p, j) => { if (!p.sup) return; const base = P(j, 0); base.x = p.x - (x0 + x1) / 2; base.y = p.y - y0 + lift;
    if (wall) return;
    const h = base.y - 0.45, ab = new THREE.Mesh(new THREE.BoxGeometry(1.3, Math.max(0.3, h), W + 1.4), concrete); ab.position.set(base.x, Math.max(0.3, h) / 2, 0); ab.castShadow = ab.receiveShadow = true; G.truss.add(ab);
    zs.forEach(z => { const b = p.sup === 'pin' ? new THREE.Mesh(new THREE.CylinderGeometry(0.0, 0.3, 0.4, 4), dark) : new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.5, 18), dark);
      if (p.sup !== 'pin') b.rotation.x = Math.PI / 2; b.position.set(base.x, base.y - 0.3, z); b.castShadow = true; G.truss.add(b); }); });
  if (wall) { const sx = M.nodes.find(p => p.sup).x - (x0 + x1) / 2, wl = new THREE.Mesh(new THREE.BoxGeometry(0.8, y1 - y0 + lift + 2, W + 3), concrete); wl.position.set(sx - 0.4 - r, (y1 - y0 + lift + 2) / 2, 0); wl.castShadow = wl.receiveShadow = true; G.truss.add(wl); }
  /* loads: orange arrows on both planes */
  const lmax = Math.max(1e-9, ...M.nodes.map(p => Math.hypot(p.fx || 0, p.fy || 0)));
  M.nodes.forEach((p, j) => { const f = new THREE.Vector3(p.fx || 0, p.fy || 0, 0); if (f.length() < 1e-9) return; const L = 0.9 + 0.9 * f.length() / lmax, d = f.clone().normalize();
    zs.forEach(z => { const tip = P(j, z).sub(d.clone().multiplyScalar(r * 2.2)), tail = tip.clone().sub(d.clone().multiplyScalar(L));
      const a = new THREE.ArrowHelper(d, tail, L, 0xF5A623, 0.32, 0.2); a.line.material.linewidth = 2; G.truss.add(a); }); });
  /* fit the camera and the shadow box once per truss shape */
  const key = pre + ':' + M.nodes.length + ':' + span.toFixed(1);
  const c = new THREE.Vector3(0, (y1 - y0) / 2 + lift, 0), rad = Math.hypot(span, y1 - y0 + lift, W) / 2 + 1;
  G.sun.position.set(-rad * 1.2, rad * 2.2, rad * 1.6); G.sun.target.position.copy(c); const sc = G.sun.shadow.camera; sc.left = -rad * 1.4; sc.right = rad * 1.4; sc.top = rad * 1.4; sc.bottom = -rad * 1.4; sc.far = rad * 8; sc.updateProjectionMatrix();
  if (G.fitted !== key) { G.fitted = key; const d = new THREE.Vector3(0.55, 0.32, 0.78).normalize(); G.camera.position.copy(c).add(d.multiplyScalar(rad / Math.sin(17 * Math.PI / 180) * 0.66 / Math.min(1, G.camera.aspect))); G.controls.target.copy(c); G.controls.update(); }
  legend(ok ? smax : 0, amp);
}
function legend(smax, amp) {
  const el = $('lg3'); if (!el) return;
  el.innerHTML = smax ? `<b>Axial stress, MPa</b><i></i><span><em>−${(smax / 1e6).toFixed(0)}</em><em>0</em><em>+${(smax / 1e6).toFixed(0)}</em></span><small>Compression · tension${amp ? ` · deflection ×${amp.toFixed(0)}` : ''}</small>` : '<b>No results</b><small>The truss is a mechanism</small>';
}
function show(v) {
  on = v; $('cv').hidden = v; $('cv3').hidden = !v; $('lg3').hidden = !v; document.querySelectorAll('#view3 button').forEach(b => b.setAttribute('aria-pressed', String((b.dataset.v === '3') === v)));
  document.querySelectorAll('#mode button').forEach(b => { b.disabled = v; }); $('hint').textContent = v ? 'Drag to turn the bridge, scroll or pinch to zoom. Switch to 2D to edit joints and members.' : $('hint').dataset.h || $('hint').textContent;
  if (v) { if (!G && !init()) { on = false; $('cv').hidden = false; $('cv3').hidden = true; return; } size(); build(); }
}
$('view3').addEventListener('click', ev => { const b = ev.target.closest('button'); if (!b) return; if (b.dataset.v === '2') $('hint').textContent = $('hint').dataset.h || ''; show(b.dataset.v === '3'); });
addEventListener('truss-change', () => { if (on) build(); });
addEventListener('truss-anim', () => { if (on) build(); });
window.vyTruss3D = true;
