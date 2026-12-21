/* Vyadh Vibration Lab, 3D test rig: a steel mass on guide rods, a helical spring and a dashpot on a bed (or a shaker
   table for base excitation), an unbalanced motor or a force actuator on top, an optional tuned absorber, and a
   chart-recorder drum that the mass draws its own trace on. Integrated live with the same RK4 as the charts. */
import * as THREE from './three.module.min.js?v=4d8e72af';
import { OrbitControls } from './OrbitControls.js?v=d3108a6a';
import { RoomEnvironment } from './RoomEnvironment.js?v=b5259152';

const $ = id => document.getElementById(id), RM = matchMedia('(prefers-reduced-motion: reduce)').matches, SMALL = innerWidth < 760;
const YT = 0.9, SPR = 1.3, MH = 0.6, YM = YT + 0.1 + SPR + MH / 2, DRX = 2.45;
let G = null, visible = true;

function tex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
function tag(text) { const c = document.createElement('canvas'); c.width = 256; c.height = 64; const g = c.getContext('2d'); g.font = '500 25px Archivo, system-ui, sans-serif'; const w = Math.min(250, g.measureText(text).width + 30); g.fillStyle = 'rgba(18,19,21,.78)'; g.beginPath(); g.roundRect((256 - w) / 2, 8, w, 48, 10); g.fill(); g.fillStyle = '#E8F0F7'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 128, 33);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true })); s.scale.set(0.95, 0.24, 1); s.renderOrder = 10; return s; }
/* helix that can be stretched without squashing its wire: keep each vertex's offset from the coil centre line */
function spring(R, wire, turns, col) {
  const pts = [], N = turns * 48; for (let i = 0; i <= N; i++) { const u = i / N, a = u * turns * Math.PI * 2, end = Math.min(1, Math.min(u, 1 - u) * turns * 1.6); pts.push(new THREE.Vector3(R * Math.cos(a), (u * 0.88 + 0.06) + (u < 0.5 ? -1 : 1) * (1 - end) * 0.04, R * Math.sin(a))); }
  const curve = new THREE.CatmullRomCurve3(pts), seg = N * 2, geo = new THREE.TubeGeometry(curve, seg, wire, 10, false), P = geo.attributes.position, cy = new Float32Array(P.count), off = new Float32Array(P.count);
  for (let i = 0; i <= seg; i++) { const y = curve.getPointAt(i / seg).y; for (let j = 0; j <= 10; j++) { const v = i * 11 + j; cy[v] = y; off[v] = P.getY(v) - y; } }
  const m = new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({ color: col || 0x2E3238, metalness: 0.9, roughness: 0.32, clearcoat: 0.5 })); m.castShadow = true;
  m.userData.setLen = L => { for (let v = 0; v < P.count; v++) P.setY(v, cy[v] * L + off[v]); P.needsUpdate = true; geo.computeBoundingSphere(); };
  return m;
}
function block(w, h, d, r, mat) { const s = new THREE.Shape(), x = w / 2 - r, y = d / 2 - r; s.moveTo(-x, -d / 2); s.lineTo(x, -d / 2); s.quadraticCurveTo(w / 2, -d / 2, w / 2, -y); s.lineTo(w / 2, y); s.quadraticCurveTo(w / 2, d / 2, x, d / 2); s.lineTo(-x, d / 2); s.quadraticCurveTo(-w / 2, d / 2, -w / 2, y); s.lineTo(-w / 2, -y); s.quadraticCurveTo(-w / 2, -d / 2, -x, -d / 2);
  const g = new THREE.ExtrudeGeometry(s, { depth: h - 0.04, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 2, curveSegments: 6 }); g.rotateX(-Math.PI / 2); g.translate(0, -h / 2 + 0.02, 0); const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; return m; }

function init() {
  const cv = $('c3'); let renderer; try { renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, preserveDrawingBuffer: true }); } catch (e) { cv.hidden = true; return false; }
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, SMALL ? 1.5 : 2)); renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(), pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.95;
  scene.background = tex(4, 256, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#2D3136'); gr.addColorStop(1, '#16171A'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  const camera = new THREE.PerspectiveCamera(34, 2, 0.05, 200), controls = new OrbitControls(camera, cv); controls.enableDamping = true; controls.enablePan = false; controls.maxPolarAngle = Math.PI * 0.52;
  cv.addEventListener('wheel', e => { if (!e.ctrlKey && !e.metaKey) e.stopImmediatePropagation(); }, { capture: true });
  scene.add(new THREE.HemisphereLight(0xD3E2F5, 0x1A1712, 0.55));
  const key = new THREE.DirectionalLight(0xFFF4E6, 2.3); key.position.set(-5, 9, 7); key.castShadow = true; key.shadow.mapSize.set(SMALL ? 1024 : 2048, SMALL ? 1024 : 2048); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02; Object.assign(key.shadow.camera, { left: -6, right: 6, top: 7, bottom: -3, near: 0.5, far: 30 }); scene.add(key);
  const rim = new THREE.DirectionalLight(0x8FB8FF, 0.9); rim.position.set(6, 5, -6); scene.add(rim);
  const ft = tex(512, 512, (g, w, h) => { const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); gr.addColorStop(0, '#3B4047'); gr.addColorStop(0.5, '#282B30'); gr.addColorStop(1, '#16171A'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(160,190,230,.05)'; for (let i = 0; i <= w; i += 8) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, h); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(w, i); g.stroke(); } });
  const floor = new THREE.Mesh(new THREE.CircleGeometry(30, 64), new THREE.MeshStandardMaterial({ map: ft, roughness: 0.7, metalness: 0.1 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);

  const brushed = tex(512, 512, (g, w, h) => { g.fillStyle = '#9AA2AB'; g.fillRect(0, 0, w, h); for (let i = 0; i < 2600; i++) { const y = Math.random() * h, l = 40 + Math.random() * 200, c = 140 + Math.random() * 60 | 0; g.strokeStyle = `rgba(${c},${c + 4},${c + 10},.22)`; g.beginPath(); g.moveTo(Math.random() * w, y); g.lineTo(Math.random() * w + l, y + (Math.random() - 0.5)); g.stroke(); } });
  const steel = new THREE.MeshPhysicalMaterial({ color: 0xF4F6F8, map: brushed, metalness: 0.72, roughness: 0.34, clearcoat: 0.3, envMapIntensity: 1.6 });
  const chrome = new THREE.MeshPhysicalMaterial({ color: 0xF2F4F6, metalness: 1, roughness: 0.08 }), paint = new THREE.MeshPhysicalMaterial({ color: 0x393D44, roughness: 0.42, clearcoat: 0.6, clearcoatRoughness: 0.3 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1B1F24, roughness: 0.5, metalness: 0.4 }), alu = new THREE.MeshPhysicalMaterial({ color: 0xC4CAD0, metalness: 0.85, roughness: 0.38 }), orange = new THREE.MeshPhysicalMaterial({ color: 0xE0874A, roughness: 0.35, clearcoat: 0.6 });
  const R = {};
  /* bed: a painted pedestal, or an electrodynamic shaker for base excitation */
  R.bed = block(2.2, YT, 1.6, 0.06, paint); R.bed.position.y = YT / 2; scene.add(R.bed);
  R.shaker = new THREE.Group(); { const body = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.82, YT - 0.12, 48), paint); body.position.y = (YT - 0.12) / 2 + 0.06; body.castShadow = true; R.shaker.add(body);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.8, 0.03, 8, 48), alu); ring.rotation.x = Math.PI / 2; ring.position.y = YT - 0.08; R.shaker.add(ring);
    [-1, 1].forEach(sx => { const y = block(0.16, 0.7, 0.5, 0.03, dark); y.position.set(sx * 0.95, 0.35, 0); R.shaker.add(y); });
    const foot = block(2.2, 0.12, 1.3, 0.04, dark); foot.position.y = 0.06; R.shaker.add(foot); }
  scene.add(R.shaker);
  R.table = new THREE.Group(); { const t = block(1.9, 0.1, 1.3, 0.04, alu); R.table.add(t); for (let i = -2; i <= 2; i++) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.02, 12), dark); b.position.set(i * 0.4, 0.06, 0.5); R.table.add(b); const b2 = b.clone(); b2.position.z = -0.5; R.table.add(b2); } }
  R.table.position.y = YT + 0.05; scene.add(R.table);
  /* frame: two columns behind, a top plate, two polished guide rods */
  [-1, 1].forEach(sx => { const c = block(0.16, 4.2 - 0.0, 0.16, 0.02, alu); c.position.set(sx * 1.0, 2.1, -0.72); scene.add(c); });
  const top = block(2.3, 0.14, 1.65, 0.04, alu); top.position.set(0, 4.25, -0.1); scene.add(top);
  [-1, 1].forEach(sx => { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 4.25 - YT, 20), chrome); r.position.set(sx * 0.66, (4.25 + YT) / 2, 0); r.castShadow = true; scene.add(r); });
  /* spring and damper */
  R.spring = spring(0.27, 0.034, 8); R.spring.position.set(-0.16, YT + 0.1, 0); scene.add(R.spring);
  R.damp = new THREE.Group(); { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.8, 28), new THREE.MeshPhysicalMaterial({ color: 0xB8862E, metalness: 0.8, roughness: 0.3 })); b.position.y = 0.4; b.castShadow = true; R.damp.add(b);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.05, 28), dark); cap.position.y = 0.8; R.damp.add(cap); }
  R.damp.position.set(0.42, YT + 0.1, 0); scene.add(R.damp);
  R.rod = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.3, 16), chrome); R.rod.castShadow = true; scene.add(R.rod);
  /* the mass: brushed steel block with linear bearings and a name plate */
  R.mass = new THREE.Group(); { const m = block(1.6, MH, 1.0, 0.06, steel); R.mass.add(m);
    [-1, 1].forEach(sx => { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, MH + 0.12, 24), dark); b.position.x = sx * 0.66; R.mass.add(b); });
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.22), new THREE.MeshStandardMaterial({ map: tex(256, 112, (g, w, h) => { g.fillStyle = '#222529'; g.fillRect(0, 0, w, h); g.fillStyle = '#E8F0F7'; g.font = '600 46px Archivo, system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('m', w / 2, h / 2); }), roughness: 0.4, metalness: 0.2 }));
    plate.position.set(-0.2, 0, 0.511); R.mass.add(plate);
    R.massLbl = plate; }
  scene.add(R.mass);
  /* pen arm from the mass to the drum */
  R.arm = new THREE.Group(); { const a = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, DRX - 0.42 - 0.8, 10), alu); a.rotation.z = Math.PI / 2; a.position.x = 0.8 + (DRX - 0.42 - 0.8) / 2; R.arm.add(a);
    const pen = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.12, 12), new THREE.MeshStandardMaterial({ color: 0xC0392B })); pen.rotation.z = Math.PI / 2; pen.position.x = DRX - 0.46; R.arm.add(pen); }
  scene.add(R.arm);
  /* chart recorder drum */
  const paper = document.createElement('canvas'); paper.width = 1024; paper.height = 256; const pg = paper.getContext('2d'); pg.fillStyle = '#FBFAF4'; pg.fillRect(0, 0, 1024, 256);
  const ptex = new THREE.CanvasTexture(paper); ptex.colorSpace = THREE.SRGBColorSpace; ptex.anisotropy = 8;
  R.drum = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.3, 64, 1, true), new THREE.MeshStandardMaterial({ map: ptex, roughness: 0.85, side: THREE.DoubleSide })); R.drum.position.set(DRX, YM, 0); scene.add(R.drum);
  [-1, 1].forEach(sy => { const e = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.04, 64), dark); e.position.set(DRX, YM + sy * 0.67, 0); scene.add(e); });
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, YM + 0.67, 16), alu); post.position.set(DRX, (YM + 0.67) / 2, 0); scene.add(post);
  const foot2 = block(0.8, 0.08, 0.8, 0.04, dark); foot2.position.set(DRX, 0.04, 0); scene.add(foot2);
  R.paper = { cv: paper, g: pg, tex: ptex, rot: 0, last: null };
  /* force actuator arrow, unbalanced motor, tuned absorber */
  R.arrow = new THREE.Group(); { const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1, 14), orange); sh.position.y = 0.5; R.arrow.add(sh); const hd = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.22, 20), orange); hd.position.y = 1.1; R.arrow.add(hd); R.arrow.userData = { sh, hd }; }
  scene.add(R.arrow);
  R.motor = new THREE.Group(); { const body = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.42, 32), new THREE.MeshPhysicalMaterial({ color: 0x2E6FA8, roughness: 0.4, clearcoat: 0.5 })); body.rotation.x = Math.PI / 2; body.position.y = 0.2; R.motor.add(body);
    const ft2 = block(0.38, 0.06, 0.4, 0.02, dark); ft2.position.y = 0.03; R.motor.add(ft2);
    const disc = new THREE.Group(), d = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.04, 40), alu); d.rotation.x = Math.PI / 2; disc.add(d);
    const wgt = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.07, 20), new THREE.MeshStandardMaterial({ color: 0xC0392B, roughness: 0.4 })); wgt.rotation.x = Math.PI / 2; wgt.position.set(0.13, 0, 0.01); disc.add(wgt);
    disc.position.set(0, 0.2, 0.24); R.motor.add(disc); R.disc = disc; }
  scene.add(R.motor);
  R.absS = spring(0.1, 0.018, 6, 0x5A3A1E); scene.add(R.absS);
  R.absM = block(0.42, 0.24, 0.42, 0.03, new THREE.MeshPhysicalMaterial({ color: 0xC9A649, metalness: 0.9, roughness: 0.3 })); scene.add(R.absM);
  /* oscilloscope on a cart: channel 1 the mass, channel 2 the excitation */
  { const sc = document.createElement('canvas'); sc.width = 512; sc.height = 320; const st = new THREE.CanvasTexture(sc); st.colorSpace = THREE.SRGBColorSpace; R.scope = { cv: sc, g: sc.getContext('2d'), tex: st, buf: new Float32Array(400), ex: new Float32Array(400), n: 0, acc: 0 };
    const cart = new THREE.Group(), top = block(1.3, 0.06, 0.8, 0.02, dark); top.position.y = 1.1; cart.add(top); const shelf = block(1.3, 0.05, 0.8, 0.02, dark); shelf.position.y = 0.35; cart.add(shelf);
    [[-0.6, -0.35], [0.6, -0.35], [-0.6, 0.35], [0.6, 0.35]].forEach(([x, z]) => { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.1, 10), alu); l.position.set(x, 0.55, z); cart.add(l); const w = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.04, 16), dark); w.rotation.x = Math.PI / 2; w.position.set(x, 0.06, z); cart.add(w); });
    const body = block(1.15, 0.72, 0.5, 0.02, new THREE.MeshPhysicalMaterial({ color: 0xD9DEE4, roughness: 0.5, clearcoat: 0.3 })); body.position.y = 1.5; cart.add(body);
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.74, 0.46), new THREE.MeshBasicMaterial({ map: st, toneMapped: false })); scr.position.set(-0.15, 1.52, 0.285); cart.add(scr);
    for (let k = 0; k < 6; k++) { const kn = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.03, 16), dark); kn.rotation.x = Math.PI / 2; kn.position.set(0.36 + (k % 2) * 0.12, 1.7 - Math.floor(k / 2) * 0.14, 0.29); cart.add(kn); }
    const amp = block(1.0, 0.3, 0.45, 0.02, dark); amp.position.y = 0.55; cart.add(amp); const led = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.08), new THREE.MeshBasicMaterial({ color: 0x39FF6A })); led.position.set(-0.25, 0.58, 0.252); cart.add(led);
    cart.position.set(-2.35, 0, 0.35); cart.rotation.y = 0.55; scene.add(cart);
    const acc = block(0.12, 0.1, 0.12, 0.02, new THREE.MeshStandardMaterial({ color: 0x2E6FA8, roughness: 0.4, metalness: 0.4 })); acc.position.set(-0.62, MH / 2 + 0.05, 0.36); R.mass.add(acc); }
  /* labels */
  R.tags = {}; if (!SMALL) [['mass', 'Mass m'], ['spring', 'Spring k'], ['damp', 'Damper c'], ['drum', 'Chart drum'], ['bed', 'Shaker'], ['abs', 'Absorber'], ['mot', 'Unbalanced motor'], ['frc', 'Force F(t)']].forEach(([k, t]) => { const s = tag(t); scene.add(s); R.tags[k] = s; });
  G = { renderer, scene, camera, controls, cv, R, q: [0, 0, 0, 0], phi: 0, simT: 0, last: 0, fitted: false };
  new ResizeObserver(size).observe(cv.parentNode); size();
  new IntersectionObserver(e => { visible = e[0].isIntersecting; }).observe(cv);
  requestAnimationFrame(loop); return true;
}
function size() { if (!G) return; const w = G.cv.parentNode.clientWidth; if (!w) return; const fs = document.querySelector('.lfx-fs'), h = fs ? Math.max(240, innerHeight - (innerWidth <= 900 ? 230 : 150)) : Math.round(w < 700 ? w * 1.05 : Math.min(560, w * 0.52)); G.cv.style.height = h + 'px'; G.renderer.setSize(w, h, false); G.camera.aspect = w / h; G.camera.updateProjectionMatrix(); if (!G.fitted) fit(); }
function fit(keep) {
  const asp = G.camera.aspect, tv = Math.tan(G.camera.fov * Math.PI / 360), c = new THREE.Vector3(0.15, 2.1, 0), w = 6.0, h = 4.6, dist = Math.max(h / 2 / tv, w / 2 / (tv * asp)) * 1.12;
  const dir = keep && G.fitted ? G.camera.position.clone().sub(G.controls.target).normalize() : new THREE.Vector3(0.42, 0.26, 1).normalize();
  G.controls.target.copy(c); G.camera.position.copy(c).add(dir.multiplyScalar(dist)); G.controls.minDistance = dist * 0.35; G.controls.maxDistance = dist * 2.2; G.controls.update(); G.fitted = true;
}
function clearPaper(c0, c1) { const P = G.R.paper, g = P.g; for (let c = c0; c < c1; c++) { const x = ((c % 1024) + 1024) % 1024; g.fillStyle = '#FBFAF4'; g.fillRect(x, 0, 1, 256); if (x % 32 === 0) { g.fillStyle = 'rgba(31,111,184,.25)'; g.fillRect(x, 0, 1, 256); } } g.fillStyle = 'rgba(31,111,184,.25)'; for (let y = 0; y <= 256; y += 32) for (let c = c0; c < c1; c++) g.fillRect(((c % 1024) + 1024) % 1024, y === 256 ? 255 : y, 1, 1); g.fillStyle = 'rgba(31,111,184,.5)'; for (let c = c0; c < c1; c++) g.fillRect(((c % 1024) + 1024) % 1024, 127, 1, 1); }
function reset() {
  const V = window.VibView; if (!G || !V) return; const p = V.R.p; G.q = p.mode === 'free' ? [p.x0, 0, p.x0, 0] : [0, 0, 0, 0]; G.phi = 0; G.simT = 0;
  clearPaper(0, 1024); G.R.paper.last = null; G.R.paper.tex.needsUpdate = true;
}
function place(x1, x2, y, vis) {
  const R = G.R, V = window.VibView, S = V.S, p = V.R.p, absOn = p.abs.on, k = 10 * vis, yb = S.mode === 'base' ? y * k : 0, m = clamp(x1 * k, -0.95, 0.95), a = clamp(x2 * k, m - 0.5, m + 0.5);
  R.table.position.y = YT + 0.05 + yb;
  const top = YM + m - MH / 2; R.spring.position.y = YT + 0.1 + yb; R.spring.userData.setLen(top - (YT + 0.1 + yb));
  R.damp.position.y = YT + 0.1 + yb; R.rod.position.set(0.42, top - 0.65, 0);
  R.mass.position.y = YM + m; R.arm.position.y = YM + m;
  const onTop = YM + m + MH / 2; R.motor.position.set(-0.36, onTop, 0); R.arrow.position.set(-0.36, onTop, 0);
  R.absS.position.set(0.36, onTop, 0); const aBot = onTop + 0.55 + (a - m); R.absS.userData.setLen(aBot - onTop); R.absM.position.set(0.36, aBot + 0.12, 0);
  const T = R.tags; if (T.mass) { T.mass.position.set(-1.25, YM + m + 0.05, 0.55); T.spring.position.set(-0.85, YT + 0.1 + yb + (top - YT - 0.1 - yb) * 0.5, 0.45); T.damp.position.set(0.95, YT + 0.75 + yb, 0.5); T.drum.position.set(DRX, YM + 0.95, 0.3); T.bed.position.set(-1.35, 0.5, 0.75); T.abs.position.set(0.95, aBot + 0.25, 0.3); T.mot.position.set(-1.1, onTop + 0.5, 0.3); T.frc.position.set(-1.0, onTop + 0.85, 0.3); }
  return m;
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function update() {
  const V = window.VibView; if (!V || !G) return; const S = V.S, p = V.R.p, R = G.R, absOn = p.abs.on;
  R.bed.visible = S.mode !== 'base'; R.shaker.visible = S.mode === 'base'; R.motor.visible = S.mode === 'unbal'; R.arrow.visible = S.mode === 'force';
  R.absS.visible = R.absM.visible = absOn;
  const T = R.tags; if (T.bed) { T.bed.visible = S.mode === 'base'; T.abs.visible = absOn; T.mot.visible = S.mode === 'unbal'; T.frc.visible = S.mode === 'force'; }
  const pk = V.R.peakRef * 10, vis = pk > 0.6 ? 0.6 / pk : pk < 0.3 ? 0.45 / pk : 1; G.vis = Math.min(vis, 4000);
  const note = $('mag'); if (note) note.textContent = (G.vis > 1.05 ? `Motion drawn ${G.vis < 10 ? G.vis.toFixed(1) : Math.round(G.vis)}× larger` : G.vis < 0.95 ? `Motion drawn at ${Math.round(100 * G.vis)}% scale` : 'Motion at true scale') + (V.slow > 1.05 ? `, ${V.slow < 10 ? V.slow.toFixed(1) : Math.round(V.slow)}× slower` : '');
}
function loop(ts) {
  requestAnimationFrame(loop); if (!G || !visible || document.hidden) { if (G) G.last = ts; return; }
  const V = window.VibView, dtR = Math.min(0.05, (ts - G.last) / 1000 || 0.016); G.last = ts; if (!V) return;
  const VV = window.VVib, p = V.R.p, s = V.R.s, w = V.R.w, R = G.R;
  if (!RM) {
    let dt = dtR / V.slow; const per = 2 * Math.PI / Math.max(s.wn, w || 0, s.wa || 0), hmax = per / 60, n = Math.min(400, Math.ceil(dt / hmax)), h = dt / n;
    for (let i = 0; i < n; i++) { const te = w ? G.phi / w : G.simT; VV.step(p, s, w, te, G.q, h); G.phi += w * h; G.simT += h; }
    if (!G.q.every(isFinite)) G.q = [0, 0, 0, 0];
  }
  const e = VV.forcing(p, s, w || 1, w ? G.phi / w : 0), m = place(G.q[0], G.q[2], e.y, G.vis || 1);
  if (p.mode === 'unbal') R.disc.rotation.z = G.phi;
  if (p.mode === 'force') { const u = p.F0 ? e.F / p.F0 : 0, L = Math.max(0.02, Math.abs(u) * 0.75); R.arrow.userData.sh.scale.y = L; R.arrow.userData.sh.position.y = u >= 0 ? L / 2 + 0.05 : L / 2 + 0.25; R.arrow.userData.hd.position.y = u >= 0 ? L + 0.15 : 0.14; R.arrow.userData.hd.rotation.z = u >= 0 ? 0 : Math.PI; }
  /* drum turns once every 6 s of shown time; the pen writes where it touches */
  const P = R.paper, d = dtR * (2 * Math.PI / 6); if (!RM) { P.rot += d; R.drum.rotation.y = P.rot; }
  const u = (((1.5 * Math.PI - P.rot) / (2 * Math.PI)) % 1 + 1) % 1, col = u * 1024, yy = 128 - m / 0.65 * 120;
  if (P.last) { let c0 = P.last[0], dc = col - c0; if (dc > 512) dc -= 1024; if (dc < -512) dc += 1024; const ahead = Math.round(col - 10), from = Math.round(col - 1);
    clearPaper(Math.min(ahead, from) - 30, Math.min(ahead, from)); P.g.strokeStyle = '#1F3F8F'; P.g.lineWidth = 2.2; P.g.beginPath(); P.g.moveTo(c0, P.last[1]); P.g.lineTo(c0 + dc, yy); P.g.stroke(); if (c0 + dc < 0) { P.g.beginPath(); P.g.moveTo(c0 + 1024, P.last[1]); P.g.lineTo(c0 + dc + 1024, yy); P.g.stroke(); } P.tex.needsUpdate = true; }
  P.last = [col, yy];
  const Sc = R.scope; if (Sc && !RM) { Sc.acc += dtR; const step = 6 / 400; while (Sc.acc >= step) { Sc.acc -= step; Sc.buf.copyWithin(0, 1); Sc.ex.copyWithin(0, 1); Sc.buf[399] = m; Sc.ex[399] = p.mode === 'base' ? e.y * 10 * (G.vis || 1) : p.mode === 'free' ? 0 : (p.F0 || p.me) ? Math.sin(G.phi) * 0.5 : 0; }
    if ((Sc.n = (Sc.n + 1) % 2) === 0) { const g = Sc.g; g.fillStyle = '#061009'; g.fillRect(0, 0, 512, 320); g.strokeStyle = 'rgba(120,200,140,.18)'; g.lineWidth = 1; for (let x = 0; x <= 512; x += 51.2) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 320); g.stroke(); } for (let y = 0; y <= 320; y += 40) { g.beginPath(); g.moveTo(0, y); g.lineTo(512, y); g.stroke(); }
      const tr = (b, col) => { g.strokeStyle = col; g.lineWidth = 2.4; g.beginPath(); for (let i = 0; i < 400; i++) { const x = i / 399 * 512, y = 160 - b[i] / 0.95 * 140; i ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); };
      if (p.mode !== 'free') tr(Sc.ex, '#F5D547'); tr(Sc.buf, '#5CFF8A'); g.fillStyle = '#5CFF8A'; g.font = '600 18px "Courier New", monospace'; g.fillText('CH1 mass', 10, 22); if (p.mode !== 'free') { g.fillStyle = '#F5D547'; g.fillText('CH2 drive', 130, 22); }
      g.fillStyle = '#9FE8B4'; g.fillText((p.mode === 'free' ? s.fn : w / 6.2832).toFixed(2) + ' Hz', 380, 22); Sc.tex.needsUpdate = true; } }
  G.controls.update(); G.renderer.render(G.scene, G.camera);
}
function start() {
  if (G) return; if (!init()) return; update(); reset(); addEventListener('vib-change', update); addEventListener('vib-reset', reset);
  addEventListener('labfs', () => { size(); fit(true); });
  window.Vib3D = { snapshot() { G.renderer.render(G.scene, G.camera); return G.cv.toDataURL('image/jpeg', 0.88); }, controls: () => G.controls, camera: () => G.camera };
}
if (window.VibView) start(); else addEventListener('vib-change', start, { once: true });
