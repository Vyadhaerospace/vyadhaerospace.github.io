/* Vyadh CFD Lab, 3D experiment view: the lid-driven cavity as it is built in a laboratory. A glass tank of
   glycerine with a rubber belt running over its open top, a green laser sheet through the mid-plane, seeding
   particles lit by the sheet and carried by the computed velocity field, and a PIV camera on a tripod. */
import * as THREE from './three.module.min.js?v=4d8e72af';
import { OrbitControls } from './OrbitControls.js?v=d3108a6a';
import { RoomEnvironment } from './RoomEnvironment.js?v=b5259152';

const $ = id => document.getElementById(id), RM = matchMedia('(prefers-reduced-motion: reduce)').matches, SMALL = innerWidth < 760, D = 0.42;
let G = null, visible = true;
function tex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
function box(w, h, d, m) { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.castShadow = o.receiveShadow = true; return o; }
function sample(f, N, x, y) { const gx = Math.min(N - 1.000001, Math.max(0, x * (N - 1))), gy = Math.min(N - 1.000001, Math.max(0, y * (N - 1))), i = Math.floor(gx), j = Math.floor(gy), a = gx - i, b = gy - j, k = j * N + i; return (1 - a) * (1 - b) * f[k] + a * (1 - b) * f[k + 1] + (1 - a) * b * f[k + N] + a * b * f[k + N + 1]; }

function init() {
  const cv = $('cv3'); let renderer; try { renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, preserveDrawingBuffer: true }); } catch (e) { return false; }
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, SMALL ? 1.5 : 2)); renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.shadowMap.enabled = true;
  const scene = new THREE.Scene(), pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.45;
  scene.background = new THREE.Color(0x05090F);
  const camera = new THREE.PerspectiveCamera(34, 1, 0.02, 100), controls = new OrbitControls(camera, cv); controls.enableDamping = true; controls.enablePan = false; controls.maxPolarAngle = Math.PI * 0.55;
  cv.addEventListener('wheel', e => { if (!e.ctrlKey && !e.metaKey) e.stopImmediatePropagation(); }, { capture: true });
  scene.add(new THREE.HemisphereLight(0x9FB6D0, 0x101010, 0.35));
  const key = new THREE.DirectionalLight(0xFFF2E2, 0.9); key.position.set(-2, 4, 3); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); scene.add(key);
  /* dark lab bench */
  const bench = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), new THREE.MeshStandardMaterial({ map: tex(512, 512, (g, w, h) => { g.fillStyle = '#15191E'; g.fillRect(0, 0, w, h); for (let i = 0; i < 3000; i++) { const c = 26 + Math.random() * 14 | 0; g.fillStyle = `rgba(${c},${c},${c + 4},.5)`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); } }), roughness: 0.8 }));
  bench.rotation.x = -Math.PI / 2; bench.position.y = -0.62; bench.receiveShadow = true; scene.add(bench);
  const alu = new THREE.MeshPhysicalMaterial({ color: 0xBFC6CE, metalness: 0.85, roughness: 0.35 }), dark = new THREE.MeshStandardMaterial({ color: 0x15181C, roughness: 0.55, metalness: 0.3 });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0xE6F2FF, roughness: 0.03, transmission: 0.95, transparent: true, opacity: 0.09, side: THREE.DoubleSide, depthWrite: false });
  const T = {};
  /* tank: cavity is x, y in [0, 1], depth z in [-D/2, D/2]; glass walls and an aluminium frame */
  const tank = new THREE.Group(); tank.position.set(-0.5, -0.5, 0); scene.add(tank); T.tank = tank;
  [[0.5, 0.5, D / 2 + 0.01, 1.04, 1.04, 0.02], [0.5, 0.5, -D / 2 - 0.01, 1.04, 1.04, 0.02], [-0.01, 0.5, 0, 0.02, 1.04, D], [1.01, 0.5, 0, 0.02, 1.04, D], [0.5, -0.01, 0, 1.04, 0.02, D]].forEach(b => { const m = new THREE.Mesh(new THREE.BoxGeometry(b[3], b[4], b[5]), glass); m.position.set(b[0], b[1], b[2]); m.renderOrder = 3; tank.add(m); });
  const fluid = new THREE.Mesh(new THREE.BoxGeometry(1, 1, D), new THREE.MeshPhysicalMaterial({ color: 0x9CC8FF, transparent: true, opacity: 0.025, roughness: 0.1, depthWrite: false })); fluid.position.set(0.5, 0.5, 0); tank.add(fluid);
  const fr = (x, y, z, w, h, d) => { const b = box(w, h, d, alu); b.position.set(x, y, z); tank.add(b); };
  [-1, 1].forEach(sz => { fr(0.5, -0.04, sz * (D / 2 + 0.03), 1.12, 0.04, 0.04); fr(-0.04, 0.48, sz * (D / 2 + 0.03), 0.04, 1.0, 0.04); fr(1.04, 0.48, sz * (D / 2 + 0.03), 0.04, 1.0, 0.04); });
  [-1, 1].forEach(sx => fr(0.5 + sx * 0.54, -0.04, 0, 0.04, 0.04, D + 0.1));
  /* matte black card behind the tank, as in a PIV set-up, for contrast */
  const card = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.75), new THREE.MeshStandardMaterial({ color: 0x030405, roughness: 1 })); card.position.set(0.5, 0.42, -D / 2 - 0.2); tank.add(card);
  /* edge glow where the sheet meets the glass */
  [[0.5, 0.004, 1, 0.006], [0.004, 0.5, 0.006, 1], [0.996, 0.5, 0.006, 1]].forEach(([x, y, w, h]) => { const e = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: 0x39FF6A, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false })); e.position.set(x, y, 0); tank.add(e); });
  /* the lid: a belt over two rollers, its stripes moving at the lid speed */
  const beltT = tex(512, 64, (g, w, h) => { g.fillStyle = '#1C1F23'; g.fillRect(0, 0, w, h); g.fillStyle = '#E8E3D2'; for (let x = 0; x < w; x += 64) g.fillRect(x, 0, 18, h); }); beltT.wrapS = THREE.RepeatWrapping; beltT.repeat.set(3, 1);
  const beltM = new THREE.MeshStandardMaterial({ map: beltT, roughness: 0.7 }); T.beltT = beltT;
  const top = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.012, D + 0.06), beltM); top.position.set(0.5, 1.006, 0); tank.add(top);
  const bot = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.012, D + 0.06), beltM); bot.position.set(0.5, 1.15, 0); tank.add(bot);
  T.rollers = [-0.15, 1.15].map(x => { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, D + 0.12, 32), alu); r.rotation.x = Math.PI / 2; r.position.set(x, 1.078, 0); tank.add(r); return r; });
  const motor = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.22, 24), new THREE.MeshPhysicalMaterial({ color: 0x2E6FA8, roughness: 0.4, clearcoat: 0.5 })); motor.rotation.x = Math.PI / 2; motor.position.set(1.15, 1.078, D / 2 + 0.17); tank.add(motor);
  [-0.15, 1.15].forEach(x => { const p = box(0.04, 1.75, 0.04, alu); p.position.set(x, 0.32, -D / 2 - 0.1); tank.add(p); });
  /* laser sheet from below, at the mid-plane */
  const laser = new THREE.Group(), lb = box(0.16, 0.1, 0.32, dark); laser.add(lb); const optic = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.06, 20), alu); optic.position.y = 0.07; laser.add(optic);
  laser.position.set(0.5, -0.56, 0); tank.add(laser);
  const fan = new THREE.BufferGeometry(); fan.setAttribute('position', new THREE.Float32BufferAttribute([0.5, -0.5, 0, 0, 0, 0, 1, 0, 0], 3));
  const beam = new THREE.Mesh(fan, new THREE.MeshBasicMaterial({ color: 0x39FF6A, transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })); tank.add(beam);
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0x2BFF60, transparent: true, opacity: 0.05, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })); sheet.position.set(0.5, 0.5, 0); tank.add(sheet);
  /* seeding particles in the sheet */
  /* streak photograph: each particle is drawn as a short line along its velocity, like a long exposure */
  const NP = RM ? 600 : (SMALL ? 2000 : 3200), pos = new Float32Array(NP * 3), seg = new Float32Array(NP * 6), col = new Float32Array(NP * 6), life = new Float32Array(NP), pg = new THREE.BufferGeometry();
  for (let i = 0; i < NP; i++) { pos[i * 3] = Math.random(); pos[i * 3 + 1] = Math.random(); pos[i * 3 + 2] = (Math.random() - 0.5) * 0.012; life[i] = Math.random() * 8; }
  pg.setAttribute('position', new THREE.BufferAttribute(seg, 3)); pg.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const pts = new THREE.LineSegments(pg, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  pts.frustumCulled = false; tank.add(pts); T.pts = pts; T.pos = pos; T.seg = seg; T.col = col; T.life = life; T.NP = NP;
  /* PIV camera on a tripod */
  const cam = new THREE.Group(), body = box(0.22, 0.16, 0.2, dark); cam.add(body); const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.16, 24), dark); lens.rotation.x = Math.PI / 2; lens.position.z = -0.17; cam.add(lens);
  const glassL = new THREE.Mesh(new THREE.CircleGeometry(0.045, 24), new THREE.MeshPhysicalMaterial({ color: 0x223355, metalness: 0.2, roughness: 0.05, clearcoat: 1 })); glassL.position.z = -0.251; glassL.rotation.y = Math.PI; cam.add(glassL);
  [0, 2.1, 4.2].forEach(a => { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.01, 0.62, 8), alu); l.position.set(Math.sin(a) * 0.12, -0.38, Math.cos(a) * 0.12); l.rotation.set(Math.cos(a) * 0.3, 0, -Math.sin(a) * 0.3); cam.add(l); });
  cam.position.set(1.55, 0.05, 0.75); cam.rotation.y = 0.9; tank.add(cam);
  /* laptop on the bench with the processed vector field (the page's 2D field) */
  { const src = document.getElementById('cf'); if (src) { const t = new THREE.CanvasTexture(src); t.colorSpace = THREE.SRGBColorSpace; T.screen = t; const lap = new THREE.Group(), base = box(0.5, 0.02, 0.34, dark); lap.add(base); const lid = new THREE.Group(), bz = box(0.5, 0.33, 0.015, dark); bz.position.y = 0.165; lid.add(bz);
    const sc = new THREE.Mesh(new THREE.PlaneGeometry(0.47, 0.3), new THREE.MeshBasicMaterial({ map: t, toneMapped: false })); sc.position.set(0, 0.165, 0.009); lid.add(sc); lid.position.z = -0.16; lid.rotation.x = -0.25; lap.add(lid); lap.position.set(-0.75, -0.6, 0.55); lap.rotation.y = 0.55; tank.add(lap); } }
  G = { renderer, scene, camera, controls, cv, T, last: 0, fitted: false };
  new ResizeObserver(size).observe(cv.parentNode); size();
  new IntersectionObserver(e => { visible = e[0].isIntersecting; }).observe(cv);
  requestAnimationFrame(loop); return true;
}
function size() { if (!G || G.cv.hidden) return; const w = G.cv.parentNode.clientWidth; if (!w) return; const fs = document.querySelector('.lfx-fs'), h = fs ? Math.max(260, innerHeight - (innerWidth <= 900 ? 230 : 150)) : Math.round(Math.min(640, w < 700 ? w * 1.05 : w * 0.62));
  G.cv.style.height = h + 'px'; G.renderer.setSize(w, h, false); G.camera.aspect = w / h; G.camera.updateProjectionMatrix(); if (!G.fitted) fit(); }
function fit(keep) { const c = new THREE.Vector3(-0.05, 0.02, 0.15), dir = keep && G.fitted ? G.camera.position.clone().sub(G.controls.target).normalize() : new THREE.Vector3(0.3, 0.16, 1).normalize(), tv = Math.tan(G.camera.fov * Math.PI / 360), dist = Math.max(0.8 / tv, 1.05 / (tv * G.camera.aspect));
  G.controls.target.copy(c); G.camera.position.copy(c).add(dir.multiplyScalar(dist)); G.controls.minDistance = 0.6; G.controls.maxDistance = dist * 2.5; G.controls.update(); G.fitted = true; }
function loop(ts) { requestAnimationFrame(loop); if (!G || !visible || document.hidden || G.cv.hidden) { if (G) G.last = ts; return; }
  const dt = Math.min(0.05, (ts - G.last) / 1000 || 0.016); G.last = ts; const T = G.T, F = window.CfdField, sp = 0.3;
  if (!RM) { T.beltT.offset.x -= dt * sp * 3 / 1.3; T.rollers.forEach(r => r.rotation.y -= dt * sp / 0.075);
    if (F) { const N = F.N, p = T.pos, sg = T.seg, cl = T.col; for (let i = 0; i < T.NP; i++) { let x = p[i * 3], y = p[i * 3 + 1]; const u = sample(F.u, N, x, y), v = sample(F.v, N, x, y), xm = x + u * dt * sp * 0.5, ym = y + v * dt * sp * 0.5; x += sample(F.u, N, xm, ym) * dt * sp; y += sample(F.v, N, xm, ym) * dt * sp; T.life[i] -= dt;
      if (T.life[i] < 0 || x <= 0.003 || x >= 0.997 || y <= 0.003 || y >= 0.997) { x = 0.01 + Math.random() * 0.98; y = 0.01 + Math.random() * 0.98; T.life[i] = 4 + Math.random() * 6; } p[i * 3] = x; p[i * 3 + 1] = y;
      const L = 0.085, z = p[i * 3 + 2], fade = Math.min(1, T.life[i]), b = (0.5 + Math.min(0.6, Math.hypot(u, v) * 2.4)) * fade; sg.set([x, y, z, x - u * L, y - v * L, z], i * 6); cl.set([0.55 * b, b, 0.6 * b, 0, 0.1 * b, 0], i * 6); }
      T.pts.geometry.attributes.position.needsUpdate = true; T.pts.geometry.attributes.color.needsUpdate = true; } }
  if (T.screen && (G.sc = (G.sc || 0) + dt) > 0.25) { G.sc = 0; T.screen.needsUpdate = true; }
  G.controls.update(); G.renderer.render(G.scene, G.camera); }
function start() { if (G) { size(); return; } if (!init()) return; addEventListener('labfs', () => { size(); fit(true); }); window.Cav3D = { size, snapshot() { G.renderer.render(G.scene, G.camera); return G.cv.toDataURL('image/jpeg', 0.88); } }; }
addEventListener('cfd-3d', start);
