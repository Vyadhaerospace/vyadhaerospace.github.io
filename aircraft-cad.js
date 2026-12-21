/* Vyadh Aircraft CAD: page logic and 3D view. Geometry and analysis come from wing-core.js (window.WingCAD). */
import * as THREE from './three.module.min.js?v=4d8e72af';
import { OrbitControls } from './OrbitControls.js?v=d3108a6a';
import { RoomEnvironment } from './RoomEnvironment.js?v=b5259152';

const W = window.WingCAD, $ = id => document.getElementById(id), D2R = Math.PI / 180;
const n = (v, d) => v == null || !isFinite(v) ? '–' : (v < 0 ? '−' : '') + Math.abs(v).toFixed(d);
const clone = o => JSON.parse(JSON.stringify(o));
let D, PRE = 'trainer', BASE, A, PARTS = [];

/* ---------- parameters and controls ---------- */
const SL = {   /* id: [group, key, relative range or null, absolute unit] */
  w_b: ['wing', 'b', [0.5, 1.8], 'm'], w_cr: ['wing', 'cr', [0.5, 1.8], 'm'], w_lam: ['wing', 'lam', null, ''], w_sweep: ['wing', 'sweep', null, '°'], w_dih: ['wing', 'dih', null, '°'], w_twist: ['wing', 'twist', null, '°'],
  h_arm: ['ht', 'arm', [0.6, 1.6], 'm'], h_b: ['ht', 'b', [0.5, 1.8], 'm'], h_cr: ['ht', 'cr', [0.5, 1.8], 'm'], h_sweep: ['ht', 'sweep', null, '°'],
  v_h: ['vt', 'h', [0.5, 1.8], 'm'], v_cr: ['vt', 'cr', [0.5, 1.8], 'm'], v_sweep: ['vt', 'sweep', null, '°'],
  f_d: ['fus', 'd', [0.6, 1.6], 'm'], f_nose: ['fus', 'nose', [0.5, 1.6], 'm']
};
const AF = { w_root: ['wing', 'root'], w_tip: ['wing', 'tip'], h_af: ['ht', 'af'], v_af: ['vt', 'af'] };
const len = v => Math.abs(v) < 5e-4 ? '0 m' : Math.abs(v) >= 10 ? n(v, 2) + ' m' : Math.abs(v) >= 1 ? n(v, 3) + ' m' : n(v * 1000, 0) + ' mm';
function ranges() {
  for (const id in SL) { const [g, k, r] = SL[id]; if (!r) continue; const e = $(id), b = BASE[g][k]; e.min = +(b * r[0]).toPrecision(3); e.max = +(b * r[1]).toPrecision(3); e.step = +(b / 200).toPrecision(2); }
}
function toControls() {
  for (const id in SL) { const [g, k] = SL[id]; $(id).value = D[g][k]; }
  for (const id in AF) { const [g, k] = AF[id]; $(id).value = D[g][k]; }
  seg('w_pos', D.wing.pos); seg('h_t', D.ht.t ? '1' : '0'); seg('preset', PRE); $('f_show').checked = D.fus.show;
  labels();
}
function labels() {
  for (const id in SL) { const [g, k, , u] = SL[id], v = D[g][k]; $(id + 'v').textContent = u === 'm' ? len(v) : u === '°' ? n(v, 1) + '°' : n(v, 2); }
}
function seg(id, v) { $(id).querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === String(v)))); }
function load(name) { PRE = name; BASE = W.PRESETS[name]; D = clone(BASE); ranges(); toControls(); }

/* state from the URL, otherwise the trainer */
(function () {
  let ok = false;
  try { const q = new URLSearchParams(location.search).get('d'); if (q) { const o = JSON.parse(decodeURIComponent(escape(atob(q)))); if (o && W.PRESETS[o.p] && o.wing && o.ht && o.vt && o.fus) { PRE = o.p; BASE = W.PRESETS[o.p]; D = { wing: o.wing, ht: o.ht, vt: o.vt, fus: o.fus }; ranges(); toControls(); ok = true; } } } catch (e) { }
  if (!ok) load('trainer');
})();

for (const id in SL) $(id).addEventListener('input', e => { const [g, k] = SL[id]; D[g][k] = parseFloat(e.target.value); labels(); schedule(); });
for (const id in AF) $(id).addEventListener('input', e => { const v = e.target.value.replace(/\D/g, ''); if (v.length === 4 && +v.slice(2) >= 1) { const [g, k] = AF[id]; D[g][k] = v; schedule(); } });
$('w_pos').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; D.wing.pos = b.dataset.v; seg('w_pos', b.dataset.v); schedule(); });
$('h_t').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; D.ht.t = b.dataset.v === '1'; seg('h_t', b.dataset.v); schedule(); });
$('f_show').addEventListener('change', e => { D.fus.show = e.target.checked; schedule(); });
$('preset').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; load(b.dataset.v); schedule(true); });
document.querySelectorAll('.tabs button').forEach(b => b.addEventListener('click', () => {
  document.querySelectorAll('.tabs button').forEach(x => x.setAttribute('aria-selected', String(x === b)));
  document.querySelectorAll('.pane').forEach(p => p.hidden = p.id !== 'p-' + b.dataset.p);
}));

/* ---------- 3D ---------- */
const canvas = $('gl'), stage = $('stage'), vp = canvas.parentElement;
let renderer = null;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); } catch (e) { stage.classList.add('no-webgl'); }
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(32, 1, 0.01, 2000), root = new THREE.Group();
root.rotation.x = -Math.PI / 2; scene.add(root);           /* model axes: x aft, y right wing, z up */
scene.add(new THREE.HemisphereLight(0xE4EEFF, 0x2D3036, 0.55));
const key = new THREE.DirectionalLight(0xfff6ea, 2.4); scene.add(key); scene.add(key.target);
const rim = new THREE.DirectionalLight(0x9CC6EE, 0.7); scene.add(rim);
/* painted finish: clear-coated white with a navy and amber cheatline; the fin is navy */
const paint = (c, r) => new THREE.MeshPhysicalMaterial({ color: c, roughness: r, metalness: 0.0, clearcoat: 1, clearcoatRoughness: 0.12 });
const MAT = {
  wing: paint(0xE9EDF1, 0.38),
  'horizontal tail': paint(0xE9EDF1, 0.38),
  'vertical tail': paint(0x3E434B, 0.32),
  fuselage: paint(0xFFFFFF, 0.32)
};
const meshes = new THREE.Group(), marks = new THREE.Group(), dress = new THREE.Group(); root.add(meshes); root.add(marks); root.add(dress);
let ground = null, prop = null;
let grid = null, controls = null, fitR = 1, center = new THREE.Vector3(), view = 'iso';
if (renderer) {
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.75;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02;
  controls = new OrbitControls(camera, canvas); controls.enableDamping = true; controls.dampingFactor = 0.08; controls.enableZoom = false; controls.rotateSpeed = 0.6;
  /* wheel zooms only when the page is not being scrolled past: hold Ctrl, or pinch on a touchpad */
  canvas.addEventListener('wheel', e => { if (!e.ctrlKey) return; e.preventDefault(); zoom(e.deltaY > 0 ? 1.1 : 0.9); }, { passive: false });
  let pinch = 0; canvas.addEventListener('touchmove', e => { if (e.touches.length !== 2) { pinch = 0; return; } const d = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY); if (pinch) zoom(pinch / d); pinch = d; }, { passive: true });
}
function zoom(f) { if (!controls) return; const o = camera.position.clone().sub(controls.target); const l = Math.min(fitR * 8, Math.max(fitR * 0.6, o.length() * f)); camera.position.copy(controls.target).add(o.setLength(l)); }
function geom(M) {
  let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(M.v, 3)); g.setIndex(M.f); g.computeVertexNormals();
  if (M.name === 'fuselage') {
    /* cylindrical texture coordinates: u along the fuselage, v around it with the seam under the belly */
    const R = D.fus.d / 2, xN = -D.fus.nose, xT = D.ht.arm + Math.max(D.ht.cr, D.vt.cr) * 1.08, L = xT - xN;
    g = g.toNonIndexed(); const P = g.attributes.position.array, uv = new Float32Array(P.length / 3 * 2);
    for (let i = 0; i < P.length / 3; i += 3) {
      const vs = [];
      for (let k = 0; k < 3; k++) { const x = P[3 * (i + k)], y = P[3 * (i + k) + 1], z = P[3 * (i + k) + 2], uf = (x - xN) / L, w = Math.max(0, (uf - 0.6) / 0.4), zc = uf > 0.6 ? R * 0.55 * w * w : 0;
        uv[2 * (i + k)] = uf; vs.push(0.5 - Math.atan2(y, (z - zc) / 1.05) / (2 * Math.PI)); }
      if (Math.max(...vs) - Math.min(...vs) > 0.5) for (let k = 0; k < 3; k++) if (vs[k] < 0.5) vs[k] += 1;
      for (let k = 0; k < 3; k++) uv[2 * (i + k) + 1] = vs[k];
    }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  }
  return g;
}
function livery(pre) {
  const c = document.createElement('canvas'), W = 2048, H = 1024; c.width = W; c.height = H; const x = c.getContext('2d'), Y = v => (1 - v) * H, U = u => u * W;
  x.fillStyle = '#F6F7F9'; x.fillRect(0, 0, W, H);
  x.fillStyle = '#C8CED6'; x.fillRect(0, Y(0.11), W, Y(0) - Y(0.11)); x.fillRect(0, Y(1), W, Y(0.89) - Y(1));
  const band = (v0, v1, col) => { x.fillStyle = col; x.fillRect(U(0.05), Y(v1), W, Y(v0) - Y(v1)); };
  band(0.20, 0.232, '#3E434B'); band(0.192, 0.198, '#F5A623'); band(0.768, 0.80, '#3E434B'); band(0.802, 0.808, '#F5A623');
  x.strokeStyle = 'rgba(110,122,136,.32)'; x.lineWidth = 2;
  for (let u = 0.08; u < 0.97; u += 0.07) { x.beginPath(); x.moveTo(U(u), 0); x.lineTo(U(u), H); x.stroke(); }
  [0.14, 0.36, 0.64, 0.86].forEach(v => { x.beginPath(); x.moveTo(0, Y(v)); x.lineTo(W, Y(v)); x.stroke(); });
  const glass = '#212428';
  if (pre === 'jet') {
    for (let u = 0.24; u < 0.58; u += 0.032) [0.262, 0.738].forEach(v => { x.fillStyle = glass; x.beginPath(); x.ellipse(U(u), Y(v), 13, 19, 0, 0, 7); x.fill(); });
    /* one wrap-around windshield with frames, then the side cockpit windows */
    x.fillStyle = glass; x.beginPath(); x.moveTo(U(0.1), Y(0.31)); x.lineTo(U(0.118), Y(0.36)); x.lineTo(U(0.118), Y(0.64)); x.lineTo(U(0.1), Y(0.69)); x.lineTo(U(0.088), Y(0.66)); x.lineTo(U(0.098), Y(0.5)); x.lineTo(U(0.088), Y(0.34)); x.closePath(); x.fill();
    x.strokeStyle = '#D9DEE4'; x.lineWidth = 5; [0.42, 0.5, 0.58].forEach(v => { x.beginPath(); x.moveTo(U(0.09), Y(v)); x.lineTo(U(0.12), Y(v)); x.stroke(); });
    [0.29, 0.71].forEach(v => { x.fillStyle = glass; x.beginPath(); x.moveTo(U(0.122), Y(v - 0.02)); x.lineTo(U(0.15), Y(v - 0.02)); x.lineTo(U(0.147), Y(v + 0.035)); x.lineTo(U(0.124), Y(v + 0.045)); x.closePath(); x.fill(); });
  }
  if (pre === 'trainer') { x.fillStyle = glass;
    [0.31, 0.69].forEach(v => { x.beginPath(); x.roundRect ? x.roundRect(U(0.2), Y(v + 0.055), U(0.12), Y(v - 0.03) - Y(v + 0.055), 18) : x.rect(U(0.2), Y(v + 0.055), U(0.12), Y(v - 0.03) - Y(v + 0.055)); x.fill(); });
    x.beginPath(); x.moveTo(U(0.16), Y(0.38)); x.lineTo(U(0.2), Y(0.36)); x.lineTo(U(0.2), Y(0.64)); x.lineTo(U(0.16), Y(0.62)); x.closePath(); x.fill(); }
  if (pre !== 'uav') {
    x.font = '700 64px Archivo, Arial, sans-serif'; x.fillStyle = '#3E434B'; x.textBaseline = 'middle'; x.textAlign = 'center';
    x.save(); x.translate(U(0.75), Y(0.285)); x.scale(-1, 1); x.fillText('VT-VYD', 0, 0); x.restore();
    x.save(); x.translate(U(0.75), Y(0.715)); x.scale(1, -1); x.fillText('VT-VYD', 0, 0); x.restore();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}
let liveryFor = '';
function dressUp() {
  /* parts that make the model look like a real aircraft; they are not part of the exported geometry */
  dress.children.slice().forEach(o => { dress.remove(o); o.traverse(m => { if (m.geometry) m.geometry.dispose(); }); }); prop = null;
  if (!D.fus.show) return;
  const R = D.fus.d / 2, xN = -D.fus.nose, xT = D.ht.arm + Math.max(D.ht.cr, D.vt.cr) * 1.08, L = xT - xN;
  const metal = new THREE.MeshStandardMaterial({ color: 0xA9B1BA, metalness: 0.85, roughness: 0.3 }), dark = new THREE.MeshStandardMaterial({ color: 0x23272D, metalness: 0.3, roughness: 0.55 }), rubber = new THREE.MeshStandardMaterial({ color: 0x15171A, roughness: 0.9 });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x1B1D20, roughness: 0.04, metalness: 0.1, clearcoat: 1, transparent: true, opacity: 0.82 });
  const add = (m, x, y, z) => { m.position.set(x, y, z); m.castShadow = true; dress.add(m); return m; };
  const along = g => { g.rotateZ(Math.PI / 2); return g; };   /* cylinder axis from model y to model x */
  if (PRE === 'trainer' || PRE === 'uav') {
    prop = new THREE.Group(); const pusher = PRE === 'uav', px = pusher ? xT + R * 0.25 : xN - R * 0.08, dia = (PRE === 'uav' ? 2.2 : 2.6) * R;
    const sp = new THREE.Mesh(new THREE.ConeGeometry(R * 0.26, R * 0.55, 32), PRE === 'uav' ? dark : paint(0x3E434B, 0.3)); sp.rotation.z = pusher ? -Math.PI / 2 : Math.PI / 2; sp.position.x = pusher ? R * 0.22 : -R * 0.22; prop.add(sp);
    [0, Math.PI].forEach(a => { const b = new THREE.Mesh(new THREE.BoxGeometry(R * 0.045, dia / 2 * 0.92, R * 0.17), dark); b.position.y = dia / 4; const h = new THREE.Group(); h.add(b); b.rotation.y = 0.35; h.rotation.x = a; prop.add(h); });
    const disc = new THREE.Mesh(new THREE.CircleGeometry(dia / 2, 48), new THREE.MeshBasicMaterial({ color: 0x8C96A3, transparent: true, opacity: 0.1, depthWrite: false, side: THREE.DoubleSide })); disc.rotation.y = Math.PI / 2; prop.add(disc);
    add(prop, px, 0, pusher ? R * 0.35 : 0);
  }
  if (PRE === 'trainer') {
    const rod = (a, b, r) => { const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b), m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, va.distanceTo(vb), 10), metal); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), vb.clone().sub(va).normalize()); add(m, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); };
    const wheel = (x0, y0, z0, r) => { add(new THREE.Mesh(new THREE.CylinderGeometry(r, r, r * 0.55, 28), rubber), x0, y0, z0); add(new THREE.Mesh(new THREE.CylinderGeometry(r * 0.45, r * 0.45, r * 0.6, 20), metal), x0, y0, z0); };
    const xm = D.wing.cr * 0.55, gy = R * 1.45, zw = -R * 2.0, rw = R * 0.3;
    [1, -1].forEach(sg => { rod([xm, sg * R * 0.45, -R * 0.85], [xm, sg * gy, zw], R * 0.045); wheel(xm, sg * gy, zw, rw); });
    const xn = xN + L * 0.1; rod([xn, 0, -R * 0.8], [xn, 0, zw + rw * 0.2], R * 0.05); wheel(xn, 0, zw + (rw - R * 0.24), R * 0.24);
  }
  if (PRE === 'glider') { const c = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2), glass); c.rotation.x = Math.PI / 2; c.scale.set(L * 0.13, R * 0.8, R * 0.62); add(c, xN + L * 0.2, 0, R * 0.42); }
  if (PRE === 'jet') {
    [1, -1].forEach(sg => {
      const nl = L * 0.2, nr = R * 0.4, cx = xN + L * 0.68, cy = sg * (R + nr * 1.25), cz = R * 0.3;
      const nac = new THREE.Mesh(along(new THREE.CylinderGeometry(nr, nr * 0.82, nl, 36, 1, true)), paint(0xE9EDF1, 0.35)); nac.material.side = THREE.DoubleSide; add(nac, cx, cy, cz);
      const lip = new THREE.Mesh(new THREE.TorusGeometry(nr * 0.97, nr * 0.07, 12, 40), metal); lip.rotation.y = Math.PI / 2; add(lip, cx - nl / 2, cy, cz);
      const fan = new THREE.Mesh(new THREE.CircleGeometry(nr * 0.92, 36), dark); fan.rotation.y = -Math.PI / 2; add(fan, cx - nl / 2 + nr * 0.25, cy, cz);
      const noz = new THREE.Mesh(new THREE.CircleGeometry(nr * 0.7, 30), new THREE.MeshStandardMaterial({ color: 0x0B0D10, roughness: 0.9 })); noz.rotation.y = Math.PI / 2; add(noz, cx + nl / 2 - nr * 0.05, cy, cz);
      const py = new THREE.Mesh(new THREE.BoxGeometry(nl * 0.45, Math.abs(cy) - R * 0.8, nr * 0.25), paint(0xE9EDF1, 0.35)); add(py, cx + nl * 0.05, sg * (R * 0.8 + (Math.abs(cy) - R * 0.8) / 2), cz);
    });
  }
}
function groundAt(y) {
  if (!ground) { ground = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShadowMaterial({ opacity: 0.28 })); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground); }
  ground.scale.set(fitR * 12, fitR * 12, 1); ground.position.set(center.x, y, center.z);
  const sc = key.shadow.camera, e = fitR * 1.6; sc.left = -e; sc.right = e; sc.top = e; sc.bottom = -e; sc.near = 0.01; sc.far = fitR * 20; sc.updateProjectionMatrix(); key.target.position.copy(center);
}
function bar(a, b, r, color, opacity) {   /* a thin box from a to b (model axes) */
  const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b), L = va.distanceTo(vb);
  const m = new THREE.Mesh(new THREE.BoxGeometry(L, r, r), new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity: opacity || 1, depthTest: opacity >= 1 }));
  m.position.copy(va).add(vb).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), vb.clone().sub(va).normalize()); return m;
}
const TAGS = {};
function rebuildScene() {
  if (!renderer) return;
  meshes.children.forEach(m => m.geometry.dispose()); meshes.clear();
  marks.children.forEach(m => { m.geometry.dispose(); m.material.dispose(); }); marks.clear();
  if (liveryFor !== PRE) { if (MAT.fuselage.map) MAT.fuselage.map.dispose(); MAT.fuselage.map = livery(PRE); MAT.fuselage.needsUpdate = true; liveryFor = PRE; }
  PARTS.forEach(M => { const m = new THREE.Mesh(geom(M), MAT[M.name]); m.castShadow = true; meshes.add(m); });
  dressUp();
  const w = D.wing, R = D.fus.d / 2, zW = { low: -0.55 * R, mid: 0, high: 0.62 * R }[w.pos], tr = (+w.root.slice(2) / 100) * A.W.mac * 0.55;
  const zm = zW + A.W.ymac * Math.tan(w.dih * D2R) + tr, s = Math.max(D.wing.b, 1) * 0.004;
  [1, -1].forEach(sg => marks.add(bar([A.W.xmac, sg * A.W.ymac, zm], [A.W.xmac + A.W.mac, sg * A.W.ymac, zm], s * 1.6, 0x7DE3C3, 1)));
  const rr = D.fus.show ? R * 1.08 : D.wing.b * 0.05;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(rr, s * 1.4, 8, 48), new THREE.MeshBasicMaterial({ color: 0xFFD666 }));
  ring.position.set(A.xnp, 0, 0); ring.rotation.y = Math.PI / 2; marks.add(ring);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(rr * 1.02, rr * 1.02, Math.max(1e-3, A.cgAft - A.cgFwd), 40, 1, true), new THREE.MeshBasicMaterial({ color: 0x7DB8F0, transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false }));
  band.position.set((A.cgFwd + A.cgAft) / 2, 0, 0); band.rotation.z = Math.PI / 2; marks.add(band);
  TAGS.mac = [A.W.xmac + A.W.mac, -A.W.ymac, zm]; TAGS.np = [A.xnp, 0, rr]; TAGS.cg = [(A.cgFwd + A.cgAft) / 2, 0, -rr];
  marks.visible = $('marks').checked;
  /* fit */
  const box = new THREE.Box3().setFromObject(meshes), sph = box.getBoundingSphere(new THREE.Sphere());
  const first = !grid; center.copy(sph.center); const oldR = fitR; fitR = sph.radius;
  if (grid) { scene.remove(grid); grid.geometry.dispose(); }
  const gs = Math.pow(10, Math.ceil(Math.log10(fitR * 3)));
  grid = new THREE.GridHelper(gs, 20, 0x464B53, 0x303339); grid.material.transparent = true; grid.material.opacity = 0.55;
  const db = new THREE.Box3().setFromObject(dress), onWheels = PRE === 'trainer' && D.fus.show && !db.isEmpty();
  grid.position.set(center.x, onWheels ? db.min.y : box.min.y - fitR * 0.25, center.z); scene.add(grid); groundAt(grid.position.y + 0.001);
  if (first || Math.abs(oldR - fitR) / fitR > 0.35) setView(view, !first); else controls.target.copy(center);
  key.position.set(center.x - fitR * 3, center.y + fitR * 5, center.z + fitR * 4); rim.position.set(center.x + fitR * 4, center.y + fitR * 2, center.z - fitR * 4);
  $('tris').textContent = PARTS.reduce((s, p) => s + p.f.length / 3, 0).toLocaleString('en-IN') + ' triangles · drag to turn · Ctrl + scroll or pinch to zoom';
}
let tween = null;
function setView(v, smooth) {
  view = v; seg('view', v); if (!controls) return;
  const dirs = { iso: [-0.85, 0.55, 0.95], top: [0.012, 1, 0], front: [-1, 0.04, 0], side: [0, 0.04, 1] }, d = new THREE.Vector3(...dirs[v]).normalize();
  const vf = camera.fov * D2R, hf = 2 * Math.atan(Math.tan(vf / 2) * camera.aspect), dist = fitR / Math.sin(Math.min(vf, hf) / 2) * (v === 'iso' ? 0.8 : 0.9);
  const to = center.clone().add(d.multiplyScalar(dist));
  if (smooth && !matchMedia('(prefers-reduced-motion: reduce)').matches) tween = { from: camera.position.clone(), to, t0: performance.now(), tf: controls.target.clone() };
  else { camera.position.copy(to); controls.target.copy(center); }
}
$('view').addEventListener('click', e => { const b = e.target.closest('button'); if (b) setView(b.dataset.v, true); });
$('marks').addEventListener('change', e => { marks.visible = e.target.checked; });
function size() {
  if (!renderer) return; const w = vp.clientWidth, h = vp.clientHeight;
  renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
}
const tmp = new THREE.Vector3();
function placeTag(id, p) {
  const el = $(id); if (!p || !marks.visible) { el.style.display = 'none'; return; }
  tmp.set(...p).applyMatrix4(root.matrixWorld).project(camera);
  if (tmp.z > 1) { el.style.display = 'none'; return; }
  el.style.display = 'block'; el.style.transform = `translate(${(tmp.x + 1) / 2 * vp.clientWidth + 10}px,${(1 - tmp.y) / 2 * vp.clientHeight - 11}px)`;
}
let visible = true;
if ('IntersectionObserver' in window) new IntersectionObserver(es => { visible = es[0].isIntersecting; }).observe(vp);
function frame(now) {
  requestAnimationFrame(frame);
  if (!renderer || !visible) return;
  if (tween) { const f = Math.min(1, (now - tween.t0) / 650), e = f < 0.5 ? 4 * f * f * f : 1 - Math.pow(-2 * f + 2, 3) / 2;
    camera.position.lerpVectors(tween.from, tween.to, e); controls.target.lerpVectors(tween.tf, center, e); if (f >= 1) tween = null; }
  if (prop && !matchMedia('(prefers-reduced-motion: reduce)').matches) prop.rotation.x += 0.55;
  controls.update(); renderer.render(scene, camera);
  placeTag('t_mac', TAGS.mac); placeTag('t_np', TAGS.np); placeTag('t_cg', TAGS.cg);
}

/* ---------- numbers ---------- */
function tiles() {
  const w = A.W, pct = x => n((x - w.xmac) / w.mac * 100, 1) + '% MAC';
  $('out').innerHTML =
    `<div><span>Wing area and aspect ratio</span><b>${n(w.S, w.S < 10 ? 3 : 2)} m²</b><small>Aspect ratio ${n(w.AR, 2)} · span ${len(D.wing.b)} · tip chord ${len(w.ct)}</small></div>` +
    `<div><span>Mean aerodynamic chord</span><b>${len(w.mac)}</b><small>At ${len(w.ymac)} from the centreline, leading edge ${len(w.xmac)} aft of the root LE</small></div>` +
    `<div><span>Wing lift slope</span><b>${n(A.aw * D2R, 4)} per deg</b><small>${n(A.aw, 3)} per rad · quarter-chord sweep ${n(w.sweepQC, 1)}°</small></div>` +
    `<div><span>Tail volume coefficients</span><b>V<sub>H</sub> ${n(A.VH, 3)}</b><small>V<sub>V</sub> ${n(A.VV, 4)} · tail arm ${len(A.lt)} · tailplane ${n(A.H.S, A.H.S < 1 ? 3 : 2)} m²</small></div>` +
    `<div><span>Neutral point</span><b>${len(A.xnp)}</b><small>Aft of the wing root leading edge · ${pct(A.xnp)} · dε/dα ${n(A.deda, 3)}</small></div>` +
    `<div><span>CG range, 15% to 5% static margin</span><b>${len(A.cgFwd)} to ${len(A.cgAft)}</b><small>Aft of the wing root leading edge · ${pct(A.cgFwd)} to ${pct(A.cgAft)}</small></div>`;
  const msgs = [];
  if (A.VH < 0.3) msgs.push('The tailplane is small for this wing (V<sub>H</sub> below 0.3), so the CG range is very short. Most aircraft use 0.4 to 1.0.');
  if (A.VV < 0.02) msgs.push('The fin is small (V<sub>V</sub> below 0.02); directional stability may be weak.');
  if (D.wing.twist > 0) msgs.push('Positive twist (wash-in) raises the tip angle, so the tips stall first.');
  if (D.wing.lam < 0.35 && D.wing.sweep > 25) msgs.push('Low taper with high sweep loads the tips: watch for tip stall and pitch-up.');
  if (A.W.AR > 25) msgs.push('A very high aspect ratio: check wing bending and flutter.');
  $('warn').innerHTML = msgs.join(' '); $('warn').hidden = !msgs.length;
  const q = new URLSearchParams({ hac: 0.25, h: +(A.hn - 0.10).toFixed(4), VH: +A.VH.toFixed(4), at: +A.at.toFixed(3), aw: +A.aw.toFixed(3), de: +A.deda.toFixed(3), eta: 0.9 });
  $('toCalc').href = 'static-margin-calculator.html?' + q.toString();
}

/* ---------- 2D drawings ---------- */
function fit2(cv, ratio) {
  const r = Math.min(2, devicePixelRatio || 1), w = cv.parentElement.clientWidth - 0, h = Math.round(w * ratio);
  cv.width = Math.round(w * r); cv.height = Math.round(h * r); cv.style.height = h + 'px';
  const g = cv.getContext('2d'); g.setTransform(r, 0, 0, r, 0, 0); g.clearRect(0, 0, w, h); return { g, w, h };
}
const FONT = s => s + 'px Archivo,system-ui,sans-serif';
function fusR(u, R) { let r; if (u < 0.18) r = R * Math.sqrt(1 - Math.pow(1 - u / 0.18, 2)); else if (u < 0.6) r = R; else { const v = (u - 0.6) / 0.4; r = R * (1 - 0.82 * v * v * (3 - 2 * v)); } return Math.max(r, R * 0.04); }
function drawPlan() {
  const cv = $('plan'), { g, w, h } = fit2(cv, 0.62), P = D.wing, T = D.ht, s = P.b / 2, R = D.fus.d / 2;
  const xN = -D.fus.nose, xT = T.arm + Math.max(T.cr, D.vt.cr) * 1.08, Lx = xT - xN;
  const sc = Math.min((w - 40) / P.b, (h - 64) / Lx), ox = w / 2, oy = 30 - xN * sc;
  const X = y => ox + y * sc, Y = x => oy + x * sc;
  const plan = (p, x0) => { const t = Math.tan(p.sweep * D2R), ct = p.cr * p.lam, hs = p.b / 2; return [[x0, 0], [x0 + hs * t, hs], [x0 + hs * t + ct, hs], [x0 + p.cr, 0], [x0 + hs * t + ct, -hs], [x0 + hs * t, -hs]]; };
  const poly = (pts, fill, stroke) => { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(X(p[1]), Y(p[0])) : g.moveTo(X(p[1]), Y(p[0]))); g.closePath(); g.fillStyle = fill; g.fill(); g.strokeStyle = stroke; g.lineWidth = 1.3; g.stroke(); };
  if (D.fus.show) { const pts = []; for (let k = 0; k <= 60; k++) { const u = 0.5 * (1 - Math.cos(Math.PI * k / 60)); pts.push([xN + u * Lx, fusR(u, R)]); } for (let k = 60; k >= 0; k--) { const u = 0.5 * (1 - Math.cos(Math.PI * k / 60)); pts.push([xN + u * Lx, -fusR(u, R)]); } poly(pts, '#F3F6FA', '#8796A8'); }
  poly(plan(T, T.arm), 'rgba(31,111,184,.10)', '#1F6FB8'); poly(plan(P, 0), 'rgba(31,111,184,.14)', '#1F6FB8');
  /* CG band, neutral point, MAC */
  g.fillStyle = 'rgba(125,184,240,.45)'; g.fillRect(X(-s * 0.35), Y(A.cgFwd), s * 0.7 * sc, Math.max(1.5, (A.cgAft - A.cgFwd) * sc));
  g.strokeStyle = '#D4A017'; g.lineWidth = 2; g.beginPath(); g.moveTo(X(-s * 0.42), Y(A.xnp)); g.lineTo(X(s * 0.42), Y(A.xnp)); g.stroke();
  g.strokeStyle = '#1E9E7A'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(X(A.W.ymac), Y(A.W.xmac)); g.lineTo(X(A.W.ymac), Y(A.W.xmac + A.W.mac)); g.stroke();
  g.fillStyle = '#1E9E7A'; g.beginPath(); g.arc(X(A.W.ymac), Y(A.xacw), 3.5, 0, 7); g.fill();
  /* legend */
  g.font = FONT(11.5); g.textAlign = 'left'; let lx = 8; const ly = h - 12;
  const key = (draw, text) => { draw(lx, ly); g.fillStyle = '#4E6277'; g.fillText(text, lx + 20, ly + 4); lx += 28 + g.measureText(text).width; };
  key((x, y) => { g.strokeStyle = '#1E9E7A'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 14, y); g.stroke(); }, 'MAC ' + len(A.W.mac));
  key((x, y) => { g.strokeStyle = '#D4A017'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 14, y); g.stroke(); }, 'Neutral point ' + len(A.xnp));
  key((x, y) => { g.fillStyle = 'rgba(125,184,240,.6)'; g.fillRect(x, y - 4, 14, 8); }, 'CG range ' + len(A.cgFwd) + ' to ' + len(A.cgAft));
  /* span dimension */
  g.strokeStyle = '#4E6277'; g.lineWidth = 1; g.beginPath(); g.moveTo(X(-s), 14); g.lineTo(X(s), 14); g.moveTo(X(-s), 9); g.lineTo(X(-s), 19); g.moveTo(X(s), 9); g.lineTo(X(s), 19); g.stroke();
  g.fillStyle = '#fff'; const lab = 'span ' + len(P.b); g.font = FONT(12); const tw = g.measureText(lab).width; g.fillRect(ox - tw / 2 - 5, 6, tw + 10, 16);
  g.fillStyle = '#222529'; g.textAlign = 'center'; g.fillText(lab, ox, 18);

}
function drawSec() {
  const cv = $('sec'), { g, w, h } = fit2(cv, 0.5), P = D.wing, rA = W.naca(P.root, 60), tA = W.naca(P.tip, 60);
  const sc = (w - 40) / P.cr, ox = 20 + 0.25 * P.cr * sc, oy = h * 0.52;
  const draw = (af, c, tw, fill, stroke) => { const ct = Math.cos(tw * D2R), st = Math.sin(tw * D2R); g.beginPath();
    af.loop.forEach((p, i) => { const dx = (p[0] - 0.25) * c, dz = p[1] * c, x = dx * ct + dz * st, z = -dx * st + dz * ct; i ? g.lineTo(ox + x * sc, oy - z * sc) : g.moveTo(ox + x * sc, oy - z * sc); });
    g.closePath(); g.fillStyle = fill; g.fill(); g.strokeStyle = stroke; g.lineWidth = 1.5; g.stroke(); };
  g.strokeStyle = 'rgba(50,54,59,.2)'; g.setLineDash([5, 5]); g.beginPath(); g.moveTo(10, oy); g.lineTo(w - 10, oy); g.stroke(); g.setLineDash([]);
  draw(rA, P.cr, 0, 'rgba(31,111,184,.10)', '#1F6FB8'); draw(tA, P.cr * P.lam, P.twist, 'rgba(30,158,122,.14)', '#1E9E7A');
  g.fillStyle = '#222529'; g.beginPath(); g.arc(ox, oy, 3, 0, 7); g.fill();
  g.font = FONT(12.5); g.textAlign = 'left';
  g.fillStyle = '#1F6FB8'; g.fillText(`Root: NACA ${rA.code}, chord ${len(P.cr)}, ${n(rA.t * 100, 0)}% thick`, 12, 22);
  g.fillStyle = '#1E9E7A'; g.fillText(`Tip: NACA ${tA.code}, chord ${len(P.cr * P.lam)}, twist ${n(P.twist, 2)}°`, 12, 42);
  g.fillStyle = '#8796A8'; g.font = FONT(11); g.fillText('Dot: quarter-chord point, the twist axis', 12, h - 10);
}

/* ---------- rebuild loop ---------- */
let pending = false;
function schedule() { if (pending) return; pending = true; requestAnimationFrame(() => { pending = false; update(); }); }
function update() {
  A = W.analyze(D); PARTS = W.build(D, false);
  tiles(); rebuildScene(); drawPlan(); drawSec();
  window.dispatchEvent(new CustomEvent('cad:update', { detail: { D, A } }));
}

/* ---------- export ---------- */
function slug() { return 'vyadh-' + PRE + '-' + Math.round(D.wing.b * 100) / 100 + 'm'; }
function save(name, data, type) {
  const b = new Blob([data], { type }), a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 800);
  window.VyadhFX && VyadhFX.toast && VyadhFX.toast('Saved ' + name);
}
function loadPdf() { return window.jspdf ? Promise.resolve() : new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'jspdf.umd.min.js'; s.onload = ok; s.onerror = no; document.head.appendChild(s); }); }
async function pdf() {
  await loadPdf(); const { jsPDF } = window.jspdf, d = new jsPDF({ unit: 'mm', format: 'a4' }), w = A.W, today = new Date().toISOString().slice(0, 10);
  d.setFont('helvetica', 'bold'); d.setFontSize(16); d.text('Aircraft design sheet', 15, 18);
  d.setFont('helvetica', 'normal'); d.setFontSize(9.5); d.setTextColor(90); d.text('Vyadh Aerospace Aircraft CAD  |  ' + today + '  |  based on: ' + W.PRESETS[PRE].name, 15, 24); d.setTextColor(0);
  let y = 30;
  if (renderer) {
    renderer.render(scene, camera); const o = document.createElement('canvas'); o.width = canvas.width; o.height = canvas.height; const c = o.getContext('2d');
    const gr = c.createRadialGradient(o.width / 2, o.height * 0.18, 0, o.width / 2, o.height * 0.18, o.width * 0.75); gr.addColorStop(0, '#3D424A'); gr.addColorStop(0.55, '#1F2226'); gr.addColorStop(1, '#121315');
    c.fillStyle = gr; c.fillRect(0, 0, o.width, o.height); c.drawImage(canvas, 0, 0);
    const img = o.toDataURL('image/jpeg', 0.9), r = o.height / o.width, iw = 180; d.addImage(img, 'JPEG', 15, y, iw, iw * r); y += iw * r + 5; }
  const pc = $('plan'), pr = pc.height / pc.width, pw = 100; d.addImage(pc.toDataURL('image/png'), 'PNG', 15, y, pw, pw * pr);
  const L = (v, dd) => (v < 0 ? '-' : '') + Math.abs(v).toFixed(dd);
  const rows = [['Wing span', L(D.wing.b, 3) + ' m'], ['Root / tip chord', L(D.wing.cr, 3) + ' / ' + L(w.ct, 3) + ' m'], ['Wing area', L(w.S, 3) + ' m²'], ['Aspect ratio', L(w.AR, 2)], ['Taper ratio', L(D.wing.lam, 2)],
    ['LE / c/4 sweep', L(D.wing.sweep, 1) + '° / ' + L(w.sweepQC, 1) + '°'], ['Dihedral, tip twist', L(D.wing.dih, 1) + '°, ' + L(D.wing.twist, 2) + '°'], ['Airfoils root / tip', 'NACA ' + D.wing.root + ' / ' + D.wing.tip],
    ['MAC', L(w.mac, 3) + ' m at y = ' + L(w.ymac, 3) + ' m'], ['MAC leading edge', L(w.xmac, 3) + ' m aft of root LE'], ['Wing lift slope', L(A.aw, 3) + ' /rad'], ['Tailplane area', L(A.H.S, 3) + ' m²'],
    ['Tail arm', L(A.lt, 3) + ' m'], ['V_H / V_V', L(A.VH, 3) + ' / ' + L(A.VV, 4)], ['Tail lift slope', L(A.at, 3) + ' /rad'], ['Downwash de/da', L(A.deda, 3)],
    ['Neutral point', L(A.xnp, 3) + ' m (' + L(A.hn * 100, 1) + '% MAC)'], ['CG range (SM 15% to 5%)', L(A.cgFwd, 3) + ' to ' + L(A.cgAft, 3) + ' m']];
  d.setFontSize(9); let ty = y + 2;
  rows.forEach(r => { d.setTextColor(90); d.text(r[0], 120, ty); d.setTextColor(0); d.text(r[1], 195, ty, { align: 'right' }); ty += 5.2; });
  d.setFontSize(8); d.setTextColor(110);
  d.text('Positions are measured aft of the wing root leading edge. Neutral point from wing and tail only (no fuselage terms); tail efficiency 0.9; DATCOM lift slopes at low speed.', 15, 284, { maxWidth: 180 });
  d.text('Made with vyadhaerospace.online/aircraft-cad.html', 15, 292);
  d.save(slug() + '-design-sheet.pdf');
}
document.querySelectorAll('[data-x]').forEach(b => b.addEventListener('click', async () => {
  const x = b.dataset.x, sc = 1000 * +$('scale').value;
  if (x === 'stl') save(slug() + '.stl', W.stl(W.build(D, true), sc), 'model/stl');
  if (x === 'obj') save(slug() + '.obj', W.obj(W.build(D, true), sc), 'text/plain');
  if (x === 'dxf') save(slug() + '-planform.dxf', W.dxf(D, A), 'application/dxf');
  if (x === 'dat') { save('naca' + D.wing.root + '-root.dat', W.datFile(D.wing.root), 'text/plain'); if (D.wing.tip !== D.wing.root) setTimeout(() => save('naca' + D.wing.tip + '-tip.dat', W.datFile(D.wing.tip), 'text/plain'), 400); }
  if (x === 'pdf') { b.disabled = true; try { await pdf(); } catch (e) { window.VyadhFX && VyadhFX.toast && VyadhFX.toast('The PDF could not be made. Check your connection and try again.'); } b.disabled = false; }
  if (x === 'link') { const s = btoa(unescape(encodeURIComponent(JSON.stringify(Object.assign({ p: PRE }, D))))), u = location.origin + location.pathname + '?d=' + encodeURIComponent(s);
    navigator.clipboard && navigator.clipboard.writeText(u).then(() => window.VyadhFX && VyadhFX.toast && VyadhFX.toast('Link copied')); }
}));

/* ---------- start ---------- */
let rz = 0;
addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { size(); drawPlan(); drawSec(); }, 120); });
size(); update(); requestAnimationFrame(frame);
window.vyCadReady = true;
