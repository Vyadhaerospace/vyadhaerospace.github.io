/* Vyadh Heat Transfer Lab, 3D. Fins: a heat sink on a chip, seen as a thermal camera would see it (or as real metal),
   with a fan or a rising plume. Exchangers: a double pipe or shell-and-tube unit cut open, both streams flowing and
   coloured by their computed temperature; a radiator core for crossflow. Data from window.HeatView. */
import * as THREE from './three.module.min.js?v=4d8e72af';
import { OrbitControls } from './OrbitControls.js?v=d3108a6a';
import { RoomEnvironment } from './RoomEnvironment.js?v=b5259152';

const $ = id => document.getElementById(id), RM = matchMedia('(prefers-reduced-motion: reduce)').matches, SMALL = innerWidth < 760, K0 = 273.15;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, u) => a + (b - a) * u;
const IRON = [[0, [8, 6, 24]], [0.18, [58, 8, 110]], [0.38, [168, 20, 96]], [0.58, [230, 84, 20]], [0.78, [252, 178, 24]], [1, [255, 250, 220]]];
const FLOW = [[0, [40, 96, 214]], [0.3, [120, 190, 240]], [0.55, [230, 230, 225]], [0.75, [250, 160, 70]], [1, [220, 50, 38]]];
function pal(P, k) { k = clamp(k, 0, 1); for (let i = 1; i < P.length; i++) if (k <= P[i][0]) { const a = P[i - 1], b = P[i], u = (k - a[0]) / (b[0] - a[0]); return a[1].map((v, j) => (v + (b[1][j] - v) * u) / 255); } return P[P.length - 1][1].map(v => v / 255); }
const CUT = Math.PI * 1.5;
let G = null, visible = true;

function tex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
function tag(text) { const c = document.createElement('canvas'); c.width = 256; c.height = 72; const g = c.getContext('2d'); g.fillStyle = 'rgba(18,19,21,.82)'; g.beginPath(); g.roundRect(2, 6, 252, 60, 12); g.fill(); g.fillStyle = '#fff'; g.font = '600 26px Archivo, system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 128, 37);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true })); s.scale.set(1.5, 0.42, 1); s.renderOrder = 10; return s; }
function dispose(g) { g.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) [].concat(o.material).forEach(m => { if (m.map) m.map.dispose(); m.dispose(); }); }); }

function init() {
  const cv = $('c3'); let renderer; try { renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, preserveDrawingBuffer: true }); } catch (e) { cv.hidden = true; return false; }
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, SMALL ? 1.5 : 2)); renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(), pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.9;
  scene.background = tex(4, 256, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#2D3136'); gr.addColorStop(1, '#16171A'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  const camera = new THREE.PerspectiveCamera(34, 2, 0.05, 200), controls = new OrbitControls(camera, cv); controls.enableDamping = true; controls.enablePan = false; controls.maxPolarAngle = Math.PI * 0.52;
  cv.addEventListener('wheel', e => { if (!e.ctrlKey && !e.metaKey) e.stopImmediatePropagation(); }, { capture: true });
  scene.add(new THREE.HemisphereLight(0xD3E2F5, 0x1A1712, 0.6));
  const key = new THREE.DirectionalLight(0xFFF4E6, 2.2); key.position.set(-6, 10, 7); key.castShadow = true; key.shadow.mapSize.set(SMALL ? 1024 : 2048, SMALL ? 1024 : 2048); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02;
  Object.assign(key.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 0.5, far: 40 }); scene.add(key);
  const rim = new THREE.DirectionalLight(0x8FB8FF, 0.9); rim.position.set(7, 5, -6); scene.add(rim);
  const ft = tex(512, 512, (g, w, h) => { const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); gr.addColorStop(0, '#3B4047'); gr.addColorStop(0.5, '#282B30'); gr.addColorStop(1, '#16171A'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(160,190,230,.05)'; for (let i = 0; i <= w; i += 8) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, h); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(w, i); g.stroke(); } });
  const floor = new THREE.Mesh(new THREE.CircleGeometry(40, 64), new THREE.MeshStandardMaterial({ map: ft, roughness: 0.7, metalness: 0.1 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  /* particles shared by both modes */
  const NP = RM ? 0 : (SMALL ? 900 : 2200), pos = new Float32Array(NP * 3), col = new Float32Array(NP * 3), pg = new THREE.BufferGeometry();
  pg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); pg.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const pmat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { px: { value: 1 }, sz: { value: 26 } },
    vertexShader: 'attribute vec3 color; varying vec3 vC; uniform float px; uniform float sz; void main(){ vC = color; vec4 mv = modelViewMatrix * vec4(position,1.0); gl_PointSize = px * sz / -mv.z; gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'varying vec3 vC; void main(){ vec2 d = gl_PointCoord - 0.5; float r = dot(d,d); if (r > 0.25) discard; float a = smoothstep(0.25, 0.0, r) * 0.8; gl_FragColor = vec4(vC * a, a); }' });
  const pts = new THREE.Points(pg, pmat); pts.frustumCulled = false; scene.add(pts);
  G = { renderer, scene, camera, controls, cv, floor, obj: null, key: '', NP, pos, col, pg, pmat, P: new Float32Array(NP * 4), fan: null, t: 0, last: 0 };
  new ResizeObserver(size).observe(cv.parentNode); size();
  new IntersectionObserver(e => { visible = e[0].isIntersecting; }).observe(cv);
  requestAnimationFrame(loop); return true;
}
function size() { if (!G) return; const w = G.cv.parentNode.clientWidth; if (!w) return; const fs = document.querySelector('.lfx-fs'), h = fs ? Math.max(240, innerHeight - (innerWidth <= 900 ? 230 : 150)) : Math.round(w < 700 ? w * 0.85 : Math.min(560, w * 0.5)); G.cv.style.height = h + 'px'; G.renderer.setSize(w, h, false); G.camera.aspect = w / h; G.camera.updateProjectionMatrix(); G.pmat.uniforms.px.value = h / 400 * Math.min(devicePixelRatio || 1, 2); }

/* ---------- heat sink on a chip ---------- */
function buildSink(V) {
  const S = V.S, R = V.R, grp = new THREE.Group(), u = 0.1, W = S.W * u, L = S.L * u, N = R.N, pin = S.shape === 'pin', thick = pin ? S.D * u : S.t * u, baseH = 0.5;
  const metalCol = { al: 0xC9CED4, cu: 0xC87A4A, brass: 0xC9A649, steel: 0x9EA5AD }[S.metal];
  const real = new THREE.MeshPhysicalMaterial({ color: metalCol, metalness: 0.88, roughness: S.metal === 'al' ? 0.36 : 0.28, clearcoat: 0.15, envMapIntensity: 1.5 });
  const therm = thermMat();
  const pcb = new THREE.Mesh(new THREE.BoxGeometry(W * 1.8, 0.16, W * 1.6), new THREE.MeshStandardMaterial({ map: tex(512, 512, (g, w, h) => { g.fillStyle = '#0E5A3A'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(210,180,90,.75)'; g.lineWidth = 2; for (let i = 0; i < 70; i++) { g.beginPath(); let x = Math.random() * w, y = Math.random() * h; g.moveTo(x, y); for (let k = 0; k < 4; k++) { if (k % 2) x += (Math.random() - 0.5) * 160; else y += (Math.random() - 0.5) * 160; g.lineTo(x, y); } g.stroke(); } for (let i = 0; i < 40; i++) { g.fillStyle = '#C8B060'; g.beginPath(); g.arc(Math.random() * w, Math.random() * h, 4, 0, 7); g.fill(); } }), roughness: 0.55 }));
  pcb.position.y = 0.08; pcb.receiveShadow = true; grp.add(pcb);
  const pcbT = new THREE.Mesh(pcb.geometry, new THREE.MeshBasicMaterial({ color: new THREE.Color(...pal(IRON, 0.06)) })); pcbT.position.copy(pcb.position); grp.add(pcbT);
  const chip = new THREE.Mesh(new THREE.BoxGeometry(W * 0.7, 0.22, W * 0.7), new THREE.MeshStandardMaterial({ color: 0x1B1F24, roughness: 0.4, metalness: 0.3 })); chip.position.y = 0.27; grp.add(chip);
  const chipT = new THREE.Mesh(chip.geometry, new THREE.MeshBasicMaterial({ color: new THREE.Color(...pal(IRON, 1)) })); chipT.position.copy(chip.position); grp.add(chipT);
  /* board parts: capacitors and chokes, warm in the thermal view but well below the chip */
  const compsR = new THREE.Group(), compsT = new THREE.Group(), capM = new THREE.MeshPhysicalMaterial({ color: 0x23272E, roughness: 0.35, clearcoat: 0.8 }), capTop = new THREE.MeshStandardMaterial({ color: 0xB8C0C8, metalness: 0.9, roughness: 0.3 }), chokeM = new THREE.MeshStandardMaterial({ color: 0x3B3F45, roughness: 0.55, metalness: 0.4 });
  const warm = k => new THREE.MeshBasicMaterial({ color: new THREE.Color(...pal(IRON, k)) }), R0 = W * 0.62;
  for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2 + 0.3, x = Math.cos(a) * W * 0.78, z = Math.sin(a) * W * 0.7; if (Math.abs(x) < W * 0.58 && Math.abs(z) < W * 0.58) continue;
    const big = k % 2 === 0, h = big ? W * 0.16 : W * 0.06, r = big ? W * 0.05 : W * 0.05, cb = W * 0.1;
    if (big) { const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 20), capM); c.position.set(x, 0.16 + h / 2, z); c.castShadow = true; compsR.add(c); const t = new THREE.Mesh(new THREE.CircleGeometry(r * 0.95, 20), capTop); t.rotation.x = -Math.PI / 2; t.position.set(x, 0.161 + h, z); compsR.add(t); }
    else { const c = new THREE.Mesh(new THREE.BoxGeometry(cb, h, cb), chokeM); c.position.set(x, 0.16 + h / 2, z); c.castShadow = true; compsR.add(c); }
    const ct = new THREE.Mesh(big ? new THREE.CylinderGeometry(r, r, h, 20) : new THREE.BoxGeometry(cb, h, cb), warm(big ? 0.22 : 0.4)); ct.position.set(x, 0.16 + h / 2, z); compsT.add(ct); }
  grp.add(compsR, compsT);
  const y0 = 0.38, base = new THREE.Mesh(new THREE.BoxGeometry(W, baseH, W, 1, 1, 1), real); base.position.y = y0 + baseH / 2; base.castShadow = true; grp.add(base);
  const bg = new THREE.BoxGeometry(W, baseH, W), bc = pal(IRON, 0.985), bcs = []; for (let i = 0; i < bg.attributes.position.count; i++) bcs.push(...bc); bg.setAttribute('color', new THREE.Float32BufferAttribute(bcs, 3)); const baseT = new THREE.Mesh(bg, therm); baseT.position.copy(base.position); grp.add(baseT);
  /* one fin geometry, coloured along its height by the computed temperature */
  const geo = pin ? new THREE.CylinderGeometry(thick / 2, thick / 2, L, 14, 24) : new THREE.BoxGeometry(W * 0.98, L, thick, 1, 24, 1);
  geo.translate(0, L / 2, 0); const cs = [], p = geo.attributes.position, Tb = S.Tb + K0, Ta = S.Ta + K0;
  for (let i = 0; i < p.count; i++) { const T = R.r.T(clamp(p.getY(i) / L, 0, 1) * R.fi.L), c = pal(IRON, (T - Ta) / Math.max(1, Tb - Ta)); cs.push(...c); }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(cs, 3));
  const pos = []; if (pin) { const n = Math.ceil(Math.sqrt(N)), sp = W / n; for (let i = 0; i < n && pos.length < N; i++) for (let j = 0; j < n && pos.length < N; j++) pos.push([-W / 2 + sp * (i + 0.5), -W / 2 + sp * (j + 0.5)]); }
  else { const sp = W / N; for (let i = 0; i < N; i++) pos.push([0, -W / 2 + sp * (i + 0.5)]); }
  const mk = m => { const im = new THREE.InstancedMesh(geo, m, pos.length), M4 = new THREE.Matrix4(); pos.forEach((q, i) => { M4.makeTranslation(q[0], y0 + baseH, q[1]); im.setMatrixAt(i, M4); }); im.castShadow = true; grp.add(im); return im; };
  const finsR = mk(real), finsT = mk(therm);
  /* forced convection: an axial fan on one side; natural convection: nothing, the plume rises */
  let fan = null; const forced = S.h >= 30;
  if (forced) {
    fan = new THREE.Group(); const fr = new THREE.Mesh(new THREE.BoxGeometry(0.3, L + baseH, W), new THREE.MeshStandardMaterial({ color: 0x15181c, roughness: 0.6 })); fan.add(fr);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(Math.min(L + baseH, W) * 0.42, 0.04, 8, 48), new THREE.MeshStandardMaterial({ color: 0x2a2f36 })); ring.rotation.y = Math.PI / 2; ring.position.x = 0.16; fan.add(ring);
    const rot = new THREE.Group(), bladeM = new THREE.MeshStandardMaterial({ color: 0x23272d, roughness: 0.5, side: THREE.DoubleSide }), rr = Math.min(L + baseH, W) * 0.4;
    for (let k = 0; k < 7; k++) { const b = new THREE.Mesh(new THREE.PlaneGeometry(rr * 0.85, rr * 0.38), bladeM); b.position.set(0, rr * 0.52, 0); b.rotation.x = 0.5; const h = new THREE.Group(); h.add(b); h.rotation.x = k / 7 * Math.PI * 2; rot.add(h); }
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(rr * 0.3, rr * 0.3, 0.12, 24), new THREE.MeshStandardMaterial({ color: 0x111316 })); hub.rotation.z = Math.PI / 2; rot.add(hub);
    rot.position.x = 0.2; fan.add(rot); fan.userData.rot = rot; fan.position.set(-W / 2 - 0.35, y0 + (L + baseH) / 2, 0); grp.add(fan);
  }
  G.scene.add(grp); G.floor.position.y = 0;
  return { grp, finsR, finsT, base, baseT, pcb, pcbT, chip, chipT, compsR, compsT, W, L, y0, baseH, fan, forced, center: new THREE.Vector3(0, y0 + L * 0.45, 0), size: Math.max(W * 1.9, L * 1.8) };
}
function setSinkView(o, thermal) { o.compsR.visible = !thermal; o.compsT.visible = thermal; o.finsR.visible = o.base.visible = o.pcb.visible = o.chip.visible = !thermal; o.finsT.visible = o.baseT.visible = o.pcbT.visible = o.chipT.visible = thermal; if (o.fan) o.fan.visible = true; }
/* thermal camera look: palette colour with a gentle shade so fins stay readable */
function thermMat() { return new THREE.ShaderMaterial({ vertexColors: true,
  vertexShader: ['varying vec3 vC;', 'varying vec3 vN;', 'void main(){', ' vC = color;', ' mat4 m = modelMatrix;', '#ifdef USE_INSTANCING', ' m = modelMatrix * instanceMatrix;', '#endif', ' vN = normalize(mat3(m) * normal);', ' gl_Position = projectionMatrix * viewMatrix * m * vec4(position, 1.0);', '}'].join('\n'),
  fragmentShader: 'varying vec3 vC; varying vec3 vN; void main(){ vec3 n = normalize(vN); float s = 0.7 + 0.26 * max(dot(n, normalize(vec3(0.55, 0.75, 0.35))), 0.0) + 0.06 * n.y; gl_FragColor = vec4(vC * s, 1.0); }' }); }

/* ---------- heat exchangers ---------- */
function buildHX(V) {
  const S = V.S, grp = new THREE.Group(), Lv = 9, yC = 1.6, steel = new THREE.MeshPhysicalMaterial({ color: 0xA9B1BA, metalness: 0.9, roughness: 0.3, side: THREE.DoubleSide }), cut = new THREE.MeshStandardMaterial({ color: 0xA8342C, roughness: 0.6 });
  const copper = new THREE.MeshPhysicalMaterial({ color: 0xC87A4A, metalness: 1, roughness: 0.28, side: THREE.DoubleSide }), shellPaint = new THREE.MeshPhysicalMaterial({ color: 0x7F93A6, metalness: 0.35, roughness: 0.45, clearcoat: 0.4, side: THREE.DoubleSide }), paint = new THREE.MeshPhysicalMaterial({ color: 0x464B53, roughness: 0.4, clearcoat: 0.5 });
  const lath = (r, x0, x1, m, full, y, z) => { const g = new THREE.CylinderGeometry(r, r, x1 - x0, 64, 1, true, 0, full ? Math.PI * 2 : CUT); g.rotateZ(-Math.PI / 2); const me = new THREE.Mesh(g, m); me.position.set((x0 + x1) / 2, y == null ? yC : y, z || 0); me.castShadow = true; grp.add(me); return me; };
  const o = { grp, Lv, yC, ports: [], center: new THREE.Vector3(0, yC, 0), size: 7.6, w: Lv + 4, h: 5 };
  if (S.type === 'cross') {
    /* radiator: vertical tubes with fin plates, tanks top and bottom, air crossing horizontally */
    const Wd = 6, Ht = 3.2, core = new THREE.Group(); core.position.y = yC; grp.add(core);
    const finM = new THREE.MeshStandardMaterial({ color: 0xB8BEC6, metalness: 0.8, roughness: 0.35, side: THREE.DoubleSide });
    for (let i = 0; i < 26; i++) { const t = new THREE.Mesh(new THREE.BoxGeometry(0.08, Ht, 0.5), new THREE.MeshStandardMaterial({ color: 0xD1D6DC, metalness: 0.7, roughness: 0.35 })); t.position.set(-Wd / 2 + (i + 0.5) * Wd / 26, 0, 0); core.add(t); }
    for (let j = 0; j < 40; j++) { const f = new THREE.Mesh(new THREE.PlaneGeometry(Wd, 0.5), finM); f.rotation.x = -Math.PI / 2; f.position.y = -Ht / 2 + (j + 0.5) * Ht / 40; core.add(f); }
    [1, -1].forEach(s => { const tk = new THREE.Mesh(new THREE.BoxGeometry(Wd + 0.2, 0.45, 0.7), new THREE.MeshStandardMaterial({ color: 0x1D2126, roughness: 0.5 })); tk.position.y = s * (Ht / 2 + 0.22); core.add(tk); });
    o.radiator = { Wd, Ht }; o.w = Wd + 2; o.h = Ht + 3; o.center.set(0, yC + 0.3, 0);
    o.ports = [[new THREE.Vector3(-Wd / 2 - 0.4, yC + Ht / 2 + 0.5, 0), 'hi'], [new THREE.Vector3(Wd / 2 + 0.4, yC - Ht / 2 - 0.5, 0), 'ho'], [new THREE.Vector3(0, yC + Ht / 2 + 1.1, -1.4), 'ci'], [new THREE.Vector3(0, yC + Ht / 2 + 1.1, 1.4), 'co']];
  } else {
    const shell = S.type === 'shell', Rs = shell ? 1.0 : 0.62, Ri = 0.3;
    lath(Rs, -Lv / 2, Lv / 2, steel); lath(Rs + 0.05, -Lv / 2, Lv / 2, shellPaint);
    /* cut faces of the shell wall */
    [0, CUT].forEach(a => { const pl = new THREE.Mesh(new THREE.PlaneGeometry(Lv, 0.05), cut); pl.position.set(0, yC - (Rs + 0.025) * Math.sin(a), (Rs + 0.025) * Math.cos(a)); pl.rotation.x = a === 0 ? -Math.PI / 2 : 0; grp.add(pl); });
    const tubes = shell ? [[0, 0], ...Array.from({ length: 6 }, (_, k) => [Math.cos(k * Math.PI / 3) * 0.55, Math.sin(k * Math.PI / 3) * 0.55])] : [[0, 0]];
    o.tubes = tubes; o.Rt = shell ? 0.17 : Ri; o.Rs = Rs;
    tubes.forEach(([a, b]) => lath(o.Rt, -Lv / 2 - 0.3, Lv / 2 + 0.3, copper, false, yC + a, b));
    if (shell) { for (let k = 1; k < 6; k++) { const ba = new THREE.Mesh(new THREE.CircleGeometry(Rs * 0.98, 48, k % 2 ? 0.35 : Math.PI + 0.35, Math.PI * 1.25), new THREE.MeshStandardMaterial({ color: 0x8F969E, metalness: 0.7, roughness: 0.4, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })); ba.rotation.y = Math.PI / 2; ba.position.set(-Lv / 2 + k * Lv / 6, yC, 0); grp.add(ba); } }
    /* end caps (channel heads) and nozzles */
    [-1, 1].forEach(s => { const cap = new THREE.Mesh(new THREE.SphereGeometry(Rs + 0.05, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), paint); cap.rotation.z = -s * Math.PI / 2; cap.scale.y = 0.45; cap.position.set(s * (Lv / 2 + 0.3), yC, 0); grp.add(cap);
      const fl = new THREE.Mesh(new THREE.CylinderGeometry(Rs + 0.16, Rs + 0.16, 0.12, 48), steel); fl.rotation.z = Math.PI / 2; fl.position.set(s * (Lv / 2 + 0.3), yC, 0); grp.add(fl);
      const tn = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.9, 24), steel); tn.rotation.z = Math.PI / 2; tn.position.set(s * (Lv / 2 + 0.95), yC, 0); grp.add(tn);
      const sn = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.7, 24), steel); sn.position.set(s * (Lv / 2 - 0.7), yC + Rs + 0.35, 0); grp.add(sn);
      const sad = new THREE.Mesh(new THREE.BoxGeometry(0.3, yC - Rs + 0.2, Rs * 1.6), paint); sad.position.set(s * Lv * 0.32, (yC - Rs + 0.2) / 2, 0); sad.castShadow = true; grp.add(sad); });
    const counter = S.type !== 'parallel';
    o.ports = [[new THREE.Vector3(-(Lv / 2 + 0.9), yC + 0.7, 0), 'hi'], [new THREE.Vector3(Lv / 2 + 0.9, yC + 0.7, 0), 'ho'], [new THREE.Vector3((counter ? 1 : -1) * (Lv / 2 - 0.7), yC + Rs + 1.0, 0), 'ci'], [new THREE.Vector3((counter ? -1 : 1) * (Lv / 2 - 0.7), yC + Rs + 1.0, 0), 'co']];
  }
  o.tags = o.ports.map(([p, k]) => { const t = tag(''); t.position.copy(p); grp.add(t); return { t, k }; });
  G.scene.add(grp); return o;
}
function setTags(o, V) {
  const r = V.R.r, S = V.S, txt = { hi: `Hot in ${Math.round(S.Thi)} °C`, ho: `Hot out ${Math.round(r.Tho - K0)} °C`, ci: `Cold in ${Math.round(S.Tci)} °C`, co: `Cold out ${Math.round(r.Tco - K0)} °C` };
  o.tags.forEach(({ t, k }) => { const c = t.material.map.image, g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height); g.fillStyle = k[0] === 'h' ? 'rgba(150,40,30,.9)' : 'rgba(70,75,83,.9)'; g.beginPath(); g.roundRect(2, 6, 252, 60, 12); g.fill(); g.fillStyle = '#fff'; g.font = '600 26px Archivo, system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt[k], 128, 37); t.material.map.needsUpdate = true; });
}

/* ---------- particles ---------- */
function seedAll() { for (let i = 0; i < G.NP; i++) seed(i, Math.random()); }
function seed(i, s) { const P = G.P; P[i * 4] = s; P[i * 4 + 1] = Math.random(); P[i * 4 + 2] = Math.random() * Math.PI * 2; P[i * 4 + 3] = Math.random() < 0.5 ? 0 : 1; }
function stepParticles(dt) {
  const V = window.HeatView, o = G.obj; if (!V || !o || !G.NP) return; const P = G.P, pos = G.pos, col = G.col, S = V.S;
  if (V.S.mode === 'fin') {
    const W = o.W, L = o.L, y0 = o.y0 + o.baseH, Tb = S.Tb, Ta = S.Ta;
    for (let i = 0; i < G.NP; i++) {
      let s = P[i * 4] + dt * (o.forced ? 0.35 + S.h / 400 : 0.12); if (s > 1) { s = 0; seed(i, 0); } P[i * 4] = s; const a = P[i * 4 + 1], b = P[i * 4 + 2] / (Math.PI * 2);
      let x, y, z, heat;
      if (o.forced) { x = -W / 2 - 0.2 + s * (W + 1.4); y = y0 + a * L * 1.05; z = -W / 2 + b * W; heat = clamp((x + W / 2) / W, 0, 1) * (1 - a * 0.6); }
      else { const r0 = b * W * 0.5; x = Math.cos(P[i * 4 + 2]) * r0 * (1 - s * 0.3); z = Math.sin(P[i * 4 + 2]) * r0 * (1 - s * 0.3); y = y0 + a * L + s * L * 1.6; heat = (1 - a * 0.7) * (1 - s); }
      const T = Ta + (Tb - Ta) * 0.75 * heat, c = pal(FLOW, (T - Ta) / Math.max(1, Tb - Ta) * 0.9 + 0.05);
      pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z; col[i * 3] = c[0] * 0.8; col[i * 3 + 1] = c[1] * 0.8; col[i * 3 + 2] = c[2] * 0.8;
    }
  } else {
    const r = V.R.r, Lv = o.Lv, yC = o.yC, Tlo = S.Tci, Thi = S.Thi, k = T => (T - K0 - Tlo) / Math.max(1, Thi - Tlo), counter = S.type !== 'parallel';
    const prof = (u, hot) => { if (r.prof) { const j = Math.min(r.prof.length - 1, Math.round(u * (r.prof.length - 1))); return r.prof[j][hot ? 1 : 2]; } return hot ? lerp(S.Thi + K0, r.Tho, u) : lerp(S.Tci + K0, r.Tco, u); };
    for (let i = 0; i < G.NP; i++) {
      let s = P[i * 4] + dt * 0.12; if (s > 1) { s = 0; seed(i, 0); } P[i * 4] = s; const hot = P[i * 4 + 3] < 0.5, a = P[i * 4 + 1], th = P[i * 4 + 2];
      let x, y, z, T;
      if (o.radiator) { const R2 = o.radiator; if (hot) { x = -R2.Wd / 2 + (Math.floor(a * 26) + 0.5) * R2.Wd / 26; y = yC + R2.Ht / 2 - s * R2.Ht; z = (Math.cos(th) * 0.18); T = prof(s, true); } else { x = -R2.Wd / 2 + a * R2.Wd; y = yC - R2.Ht / 2 + ((th / 6.283) % 1) * R2.Ht; z = -1.4 + s * 2.8; T = lerp(S.Tci + K0, r.Tco, clamp((z + 0.3) / 0.6, 0, 1)); } }
      else if (hot) { const tb = o.tubes[Math.floor(a * o.tubes.length) % o.tubes.length], rr = Math.sqrt(P[i * 4 + 1] * 7 % 1) * o.Rt * 0.85; x = -Lv / 2 + s * Lv; y = yC + tb[0] + Math.sin(th) * rr; z = tb[1] + Math.cos(th) * rr; T = prof(s, true); }
      else { const u = counter ? 1 - s : s, rr = o.Rt + 0.04 + a * (o.Rs - o.Rt - 0.08); x = -Lv / 2 + u * Lv; const wob = o.tubes.length > 1 ? Math.sin(u * Math.PI * 6) * 0.35 : 0; y = yC + Math.sin(th) * rr + wob * 0.3; z = Math.cos(th) * rr; if (o.tubes.length > 1 && Math.hypot(y - yC, z) < o.Rt + 0.62 && Math.hypot(y - yC, z) > 0.3) { y += 0; } T = prof(u, false); }
      const c = pal(FLOW, k(T)); pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z; col[i * 3] = c[0]; col[i * 3 + 1] = c[1]; col[i * 3 + 2] = c[2];
    }
  }
  G.pg.attributes.position.needsUpdate = G.pg.attributes.color.needsUpdate = true;
}

/* ---------- view and loop ---------- */
function fit(o, keep) {
  const asp = G.camera.aspect, dir = keep && G.fitted ? G.camera.position.clone().sub(G.controls.target).normalize() : (window.HeatView.S.mode === 'fin' ? new THREE.Vector3(1.15, 0.8, 0.62) : new THREE.Vector3(0.32, 0.5, 1)).normalize();
  const tv = Math.tan(G.camera.fov * Math.PI / 360), w = o.w || o.size, h = o.h || o.size, dist = Math.max(h / 2 / tv, w / 2 / (tv * asp)) * (o.w ? 1.12 : 0.95);
  G.controls.target.copy(o.center); G.camera.position.copy(o.center).add(dir.multiplyScalar(dist)); G.controls.minDistance = dist * 0.3; G.controls.maxDistance = dist * 2.5; G.controls.update(); G.fitted = true;
}
function update() {
  const V = window.HeatView; if (!V || !G) return; const S = V.S;
  const k = S.mode === 'fin' ? ['fin', S.shape, S.metal, S.L, S.D, S.t, V.R.N, S.W, S.h >= 30, S.tip, S.h, S.Tb, S.Ta].join(',') : ['hx', S.type].join(',');
  if (k !== G.key) { const modeChanged = !G.key || G.key.split(',')[0] !== k.split(',')[0] || (S.mode === 'hx' && G.key !== k); G.key = k; if (G.obj) { G.scene.remove(G.obj.grp); dispose(G.obj.grp); } G.obj = S.mode === 'fin' ? buildSink(V) : buildHX(V); seedAll(); if (modeChanged || !G.fitted) fit(G.obj); }
  G.pmat.uniforms.sz.value = S.mode === 'fin' ? 26 : 48; const bl = S.mode === 'fin' ? THREE.AdditiveBlending : THREE.NormalBlending; if (G.pmat.blending !== bl) { G.pmat.blending = bl; G.pmat.needsUpdate = true; }
  if (S.mode === 'fin') setSinkView(G.obj, S.view === 'thermal');
  else setTags(G.obj, V);
  $('leg').innerHTML = S.mode === 'fin' ? (S.view === 'thermal' ? `<b>Thermal camera</b><i class="iron"></i><span><em>${S.Ta} °C</em><em>${S.Tb} °C</em></span>` : '<b>Real metal</b><span>Switch to the thermal camera to see the temperature.</span>') : `<b>Fluid temperature</b><i class="flow"></i><span><em>${S.Tci} °C</em><em>${S.Thi} °C</em></span>`;
}
function spots() {
  const V = window.HeatView, o = G.obj, box = G.cv.parentNode; let el = G.spots;
  if (!el) { el = G.spots = document.createElement('div'); el.className = 'tspots'; el.innerHTML = '<div class="sp"><i></i><b></b></div><div class="sp"><i></i><b></b></div><div class="cam">REC ● ε 0.95</div>'; box.appendChild(el); const st = document.createElement('style'); st.textContent = '.tspots{position:absolute;inset:0;pointer-events:none;z-index:3}.tspots .sp{position:absolute;transform:translate(-50%,-50%);display:flex;align-items:center;gap:6px}.tspots .sp i{width:22px;height:22px;border:2px solid #343A42;border-radius:50%;box-shadow:0 0 0 1px rgba(0,0,0,0.625);position:relative}.tspots .sp i:before,.tspots .sp i:after{content:"";position:absolute;background:#1C2026;left:50%;top:-7px;width:2px;height:34px;margin-left:-1px}.tspots .sp i:after{transform:rotate(90deg)}.tspots .sp b{font:600 12.5px Archivo,system-ui;color:#FFFFFF;background:rgba(10,12,14,0.6325);padding:2px 7px;border-radius:5px;transform:translateX(14px)}.tspots .cam{position:absolute;right:58px;top:12px;font:600 12px Archivo,system-ui;color:#FF6B5B;letter-spacing:.04em;background:rgba(10,12,14,0.5175);padding:3px 8px;border-radius:5px}@media (max-width:640px){.tspots .cam{display:none}}'; document.head.appendChild(st); }
  const on = V && V.S.mode === 'fin' && V.S.view === 'thermal' && o && o.finsT; el.style.display = on ? '' : 'none'; if (!on) return;
  const r = G.cv.getBoundingClientRect(), b = box.getBoundingClientRect(), K0 = 273.15, pts = [[new THREE.Vector3(o.W * 0.5, o.y0 + o.baseH * 0.5, o.W * 0.5), V.S.Tb], [new THREE.Vector3(o.W * 0.3, o.y0 + o.baseH + o.L, o.W * 0.5), V.R.r.Ttip - K0]];
  el.querySelectorAll('.sp').forEach((sp, k) => { const p = pts[k][0].clone().project(G.camera); sp.style.left = (r.left - b.left + (p.x + 1) / 2 * r.width) + 'px'; sp.style.top = (r.top - b.top + (1 - p.y) / 2 * r.height) + 'px'; sp.querySelector('b').textContent = (k ? 'Fin tip ' : 'Base ') + pts[k][1].toFixed(1) + ' °C'; sp.style.visibility = p.z < 1 ? 'visible' : 'hidden'; });
}
function loop(ts) {
  requestAnimationFrame(loop); if (!G || !visible || document.hidden) { if (G) G.last = ts; return; }
  const dt = Math.min(0.05, (ts - G.last) / 1000 || 0.016); G.last = ts; G.t += dt;
  if (!RM) { stepParticles(dt); if (G.obj && G.obj.fan) G.obj.fan.userData.rot.rotation.x += dt * (6 + (window.HeatView.S.h || 60) / 20); }
  G.controls.update(); G.renderer.render(G.scene, G.camera); spots();
}
function start() {
  if (G) return; if (!init()) return; update(); addEventListener('heat-change', update);
  addEventListener('labfs', () => { size(); if (G.obj) fit(G.obj, true); });
  window.Heat3D = { snapshot() { G.renderer.render(G.scene, G.camera); return G.cv.toDataURL('image/jpeg', 0.88); }, controls: () => G.controls, camera: () => G.camera };
}
if (window.HeatView) start(); else addEventListener('heat-change', start, { once: true });
