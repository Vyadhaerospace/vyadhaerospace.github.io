/* Vyadh wind tunnel, 3D view: an open-return low-speed tunnel. Bell-mouth and honeycomb, glass-walled test
   section with the 2D model on turntables, a smoke rake whose filaments follow the computed flow, separated wake
   behind the separation point, pressure taps piped to a multi-tube manometer, a force balance read-out, a wake rake,
   diffuser and fan. Data from window.WTView (panel method + boundary layer). */
import * as THREE from './three.module.min.js?v=4d8e72af';
import { OrbitControls } from './OrbitControls.js?v=d3108a6a';
import { RoomEnvironment } from './RoomEnvironment.js?v=b5259152';

const $ = id => document.getElementById(id), RM = matchMedia('(prefers-reduced-motion: reduce)').matches, SMALL = innerWidth < 760;
const HW = 1.1, LT = 6.4, X0 = -2.6, ZH = 1.1; /* test section half height/width, length, start x, half span */
let G = null, visible = true;

function tex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
function block(w, h, d, mat) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.castShadow = m.receiveShadow = true; return m; }
/* a square duct whose half-width follows profile(u), u along x from xa to xb */
function duct(xa, xb, prof, mat, n) { const pts = []; n = n || 40; for (let i = 0; i <= n; i++) { const u = i / n; pts.push(new THREE.Vector2(prof(u) * Math.SQRT2, xa + (xb - xa) * u)); }
  const g = new THREE.LatheGeometry(pts, 4); g.rotateY(Math.PI / 4); g.rotateZ(-Math.PI / 2); const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; return m; }

function init() {
  const cv = $('cv3'); let renderer; try { renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, preserveDrawingBuffer: true }); } catch (e) { return false; }
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, SMALL ? 1.5 : 2)); renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(), pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.75;
  scene.background = tex(4, 256, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#1C2B3D'); gr.addColorStop(1, '#0B1520'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  const camera = new THREE.PerspectiveCamera(36, 2, 0.05, 300), controls = new OrbitControls(camera, cv); controls.enableDamping = true; controls.enablePan = false; controls.maxPolarAngle = Math.PI * 0.53;
  cv.addEventListener('wheel', e => { if (!e.ctrlKey && !e.metaKey) e.stopImmediatePropagation(); }, { capture: true });
  scene.add(new THREE.HemisphereLight(0xDDE7F5, 0x1A1712, 0.5));
  const key = new THREE.DirectionalLight(0xFFF2E2, 1.9); key.position.set(-6, 12, 9); key.castShadow = true; key.shadow.mapSize.set(SMALL ? 1024 : 2048, SMALL ? 1024 : 2048); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.03; Object.assign(key.shadow.camera, { left: -14, right: 14, top: 8, bottom: -8, near: 1, far: 40 }); scene.add(key);
  const rim = new THREE.DirectionalLight(0x9DC2FF, 0.7); rim.position.set(8, 6, -8); scene.add(rim);
  const spot = new THREE.SpotLight(0xF6F9FF, 14, 8, 0.5, 0.6, 1.2); spot.position.set(0.2, HW + 2.2, 0.4); spot.target.position.set(0.2, 0, 0.2); scene.add(spot, spot.target);
  /* lab floor */
  const ft = tex(512, 512, (g, w, h) => { g.fillStyle = '#26303B'; g.fillRect(0, 0, w, h); for (let i = 0; i < 4000; i++) { const c = 40 + Math.random() * 18 | 0; g.fillStyle = `rgba(${c},${c + 6},${c + 12},.35)`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); } g.strokeStyle = 'rgba(255,255,255,.06)'; g.lineWidth = 2; for (let i = 0; i <= w; i += 128) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, h); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(w, i); g.stroke(); } });
  ft.wrapS = ft.wrapT = THREE.RepeatWrapping; ft.repeat.set(10, 10);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshStandardMaterial({ map: ft, roughness: 0.85, metalness: 0.05 })); floor.rotation.x = -Math.PI / 2; floor.position.y = -2.35; floor.receiveShadow = true; scene.add(floor);
  { const stripe = new THREE.MeshStandardMaterial({ map: tex(256, 32, (g, w, h) => { for (let x = -h; x < w; x += 32) { g.fillStyle = '#E2B33C'; g.beginPath(); g.moveTo(x, h); g.lineTo(x + 16, h); g.lineTo(x + 16 + h, 0); g.lineTo(x + h, 0); g.fill(); g.fillStyle = '#1A1A1A'; g.beginPath(); g.moveTo(x + 16, h); g.lineTo(x + 32, h); g.lineTo(x + 32 + h, 0); g.lineTo(x + 16 + h, 0); g.fill(); } }), roughness: 0.7 }); stripe.map.wrapS = THREE.RepeatWrapping; stripe.map.repeat.set(30, 1);
    [-1, 1].forEach(sz => { const m = new THREE.Mesh(new THREE.PlaneGeometry(17, 0.12), stripe); m.rotation.x = -Math.PI / 2; m.position.set(X0 + 2.5, -2.345, sz * (ZH + 0.75)); scene.add(m); }); }
  /* materials */
  const paint = new THREE.MeshPhysicalMaterial({ color: 0x8C99A6, roughness: 0.5, metalness: 0.35, clearcoat: 0.4, side: THREE.DoubleSide }), dark = new THREE.MeshStandardMaterial({ color: 0x1A1F26, roughness: 0.6, metalness: 0.3 });
  const steel = new THREE.MeshPhysicalMaterial({ color: 0xB8C0C8, metalness: 0.85, roughness: 0.35 }), blue = new THREE.MeshPhysicalMaterial({ color: 0x24507A, roughness: 0.4, clearcoat: 0.5 });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0xDDEEFF, metalness: 0, roughness: 0.04, transmission: 0.92, transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false });
  const T = {}; /* test section: floor, ceiling and far wall (black backdrop with a chord grid), glass near wall */
  const back = tex(1024, 512, (g, w, h) => { g.fillStyle = '#050608'; g.fillRect(0, 0, w, h); const gr = g.createRadialGradient(w * 0.42, h * 0.5, 10, w * 0.42, h * 0.5, w * 0.55); gr.addColorStop(0, 'rgba(60,72,90,.35)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); for (let i = 0; i < 9000; i++) { const c = 10 + Math.random() * 10 | 0; g.fillStyle = `rgba(${c},${c},${c + 3},.5)`; g.fillRect(Math.random() * w, Math.random() * h, 1, 1); } g.strokeStyle = 'rgba(200,215,230,.18)'; g.lineWidth = 2; for (let x = 0; x <= w; x += w / 12) { g.beginPath(); g.moveTo(x, h - 14); g.lineTo(x, h); g.stroke(); } });
  const farW = new THREE.Mesh(new THREE.PlaneGeometry(LT, 2 * HW), new THREE.MeshStandardMaterial({ map: back, roughness: 0.9 })); farW.position.set(X0 + LT / 2, 0, -ZH); scene.add(farW);
  const fl = block(LT, 0.08, 2 * ZH + 0.16, new THREE.MeshStandardMaterial({ color: 0x14181D, roughness: 0.7, metalness: 0.2 })); fl.position.set(X0 + LT / 2, -HW - 0.04, 0); scene.add(fl);
  const ce = block(LT, 0.08, 2 * ZH + 0.16, paint); ce.position.set(X0 + LT / 2, HW + 0.04, 0); scene.add(ce);
  for (let i = 0; i < 3; i++) { const led = new THREE.Mesh(new THREE.PlaneGeometry(LT * 0.8, 0.08), new THREE.MeshBasicMaterial({ color: 0xF4F8FF })); led.rotation.x = Math.PI / 2; led.position.set(X0 + LT / 2, HW - 0.002, -0.6 + i * 0.6); scene.add(led); }
  const gw = new THREE.Mesh(new THREE.PlaneGeometry(LT, 2 * HW), glass); gw.position.set(X0 + LT / 2, 0, ZH); gw.renderOrder = 5; scene.add(gw);
  /* window frame on the glass side */
  [[0, HW + 0.06, LT + 0.2, 0.12], [0, -HW - 0.06, LT + 0.2, 0.12]].forEach(([x, y, w, h]) => { const b = block(w, h, 0.1, blue); b.position.set(X0 + LT / 2 + x, y, ZH + 0.03); scene.add(b); });
  [X0 - 0.05, X0 + LT + 0.05].forEach(x => { const b = block(0.14, 2 * HW + 0.24, 0.12, blue); b.position.set(x, 0, ZH + 0.03); scene.add(b); const b2 = b.clone(); b2.position.z = -ZH - 0.03; scene.add(b2); });
  /* contraction with honeycomb, diffuser, fan */
  const con = duct(X0 - 3.4, X0, u => HW + 0.06 + 1.55 * Math.pow(1 - u, 2) * (1 - 0.35 * u) + (u < 0.06 ? 0.12 * (1 - u / 0.06) : 0), paint); scene.add(con);
  const hc = new THREE.Mesh(new THREE.PlaneGeometry(2 * (HW + 1.7), 2 * (HW + 1.7)), new THREE.MeshStandardMaterial({ map: tex(512, 512, (g, w, h) => { g.fillStyle = '#9AA3AC'; g.fillRect(0, 0, w, h); g.strokeStyle = '#2A3038'; g.lineWidth = 2; const r = 9; for (let y = 0, row = 0; y < h + r; y += r * 1.5, row++) for (let x = (row % 2) * r * 0.866; x < w + r; x += r * 1.732) { g.beginPath(); for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3 + Math.PI / 6; g.lineTo(x + r * Math.cos(a), y + r * Math.sin(a)); } g.closePath(); g.stroke(); } }), roughness: 0.6, metalness: 0.4, side: THREE.DoubleSide }));
  hc.rotation.y = Math.PI / 2; hc.position.x = X0 - 3.35; scene.add(hc);
  const dif = duct(X0 + LT, X0 + LT + 4.2, u => HW + 0.06 + 0.55 * u, paint); scene.add(dif);
  const flange = (x, hw) => { const g = new THREE.Group(), t = 0.07, d = 0.12; [[0, hw + t / 2, 2 * hw + 2 * t, t], [0, -hw - t / 2, 2 * hw + 2 * t, t]].forEach(([, y, w, h]) => { const b = block(d, h, w, steel); b.position.set(0, y, 0); g.add(b); }); [-1, 1].forEach(sz => { const b = block(d, 2 * hw, t, steel); b.position.set(0, 0, sz * (hw + t / 2)); g.add(b); }); g.position.x = x; scene.add(g); };
  flange(X0 - 0.02, HW + 0.08); flange(X0 + LT + 0.02, HW + 0.08); flange(X0 + LT + 4.2, HW + 0.62); flange(X0 - 3.4, HW + 1.7);
  { const lip = new THREE.Mesh(new THREE.TorusGeometry((HW + 1.78) * Math.SQRT2, 0.12, 10, 4), paint); lip.rotation.set(0, Math.PI / 2, Math.PI / 4); lip.position.x = X0 - 3.45; scene.add(lip); }
  const fanX = X0 + LT + 4.3, fanR = HW + 0.5, fan = new THREE.Group(); { const ring = new THREE.Mesh(new THREE.TorusGeometry(fanR + 0.05, 0.1, 10, 64), blue); ring.rotation.y = Math.PI / 2; fan.add(ring);
    const hub = new THREE.Mesh(new THREE.SphereGeometry(0.32, 24, 16), dark); hub.scale.x = 1.6; fan.add(hub); const rot = new THREE.Group(), bm = new THREE.MeshStandardMaterial({ color: 0x2B3036, roughness: 0.45, metalness: 0.5, side: THREE.DoubleSide });
    for (let k = 0; k < 8; k++) { const b = new THREE.Mesh(new THREE.PlaneGeometry(0.45, fanR * 0.9), bm); b.position.y = fanR * 0.5; b.rotation.y = 0.55; const h = new THREE.Group(); h.add(b); h.rotation.x = k / 8 * Math.PI * 2; rot.add(h); } fan.add(rot); fan.userData.rot = rot;
    const motor = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.9, 24), dark); motor.rotation.z = Math.PI / 2; motor.position.x = 0.7; fan.add(motor); }
  fan.position.x = fanX; scene.add(fan); T.fan = fan;
  /* stands */
  [X0 - 2.6, X0 + 0.5, X0 + LT - 0.5, X0 + LT + 3.4].forEach(x => { const h = x < X0 ? 2.35 - (HW + 1.1) : x > X0 + LT + 1 ? 2.35 - (HW + 0.45) : 2.35 - HW; [-1, 1].forEach(s => { const l = block(0.12, h, 0.12, dark); l.position.set(x, -2.35 + h / 2, s * (ZH - 0.2)); scene.add(l); }); });
  /* turntables (rotate with the angle of attack) */
  T.tt = []; [ZH - 0.001, -ZH + 0.001].forEach((z, k) => { const d = new THREE.Mesh(new THREE.CircleGeometry(0.85, 64), new THREE.MeshStandardMaterial({ map: tex(512, 512, (g, w, h) => { g.fillStyle = k ? '#15191E' : 'rgba(40,52,66,0.0)'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(220,232,243,.75)'; g.lineWidth = 3; g.beginPath(); g.arc(w / 2, h / 2, w / 2 - 6, 0, 7); g.stroke(); g.font = '600 26px Archivo, system-ui'; g.fillStyle = 'rgba(220,232,243,.9)'; g.textAlign = 'center'; for (let a = -30; a <= 30; a += 5) { const r = w / 2 - 6, t = Math.PI - a * Math.PI / 180, x1 = w / 2 + Math.cos(t) * r, y1 = h / 2 + Math.sin(t) * r, x2 = w / 2 + Math.cos(t) * (r - (a % 10 ? 14 : 26)), y2 = h / 2 + Math.sin(t) * (r - (a % 10 ? 14 : 26)); g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); if (!(a % 10)) g.fillText(a + '°', w / 2 + Math.cos(t) * (r - 50), h / 2 + Math.sin(t) * (r - 50) + 9); } }), transparent: true, roughness: 0.6, side: THREE.DoubleSide, depthWrite: false })); d.position.set(0, 0, z); scene.add(d); T.tt.push(d); });
  const ttRing = new THREE.Mesh(new THREE.TorusGeometry(0.86, 0.035, 8, 64), steel); ttRing.position.set(0, 0, ZH + 0.02); scene.add(ttRing);
  /* pitot-static probe and speed display, wake rake */
  const pit = new THREE.Group(); { const st = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.5, 12), steel); st.position.y = -0.25; pit.add(st); const tb = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.45, 12), steel); tb.rotation.z = Math.PI / 2; tb.position.set(-0.2, -0.5, 0); pit.add(tb); }
  pit.position.set(X0 + 0.9, HW, -0.6); scene.add(pit);
  T.rake = new THREE.Group(); { const strut = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.5, 0.12), steel); T.rake.add(strut); for (let i = 0; i < 13; i++) { const t = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.22, 8), steel); t.rotation.z = Math.PI / 2; t.position.set(-0.12, -0.6 + i * 0.1, 0); T.rake.add(t); } const post = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, HW - 0.75, 10), steel); post.position.y = -0.75 - (HW - 0.75) / 2; T.rake.add(post); }
  T.rake.position.set(X0 + LT - 1.1, 0, -0.45); scene.add(T.rake);
  /* smoke rake upstream */
  T.smokeRake = new THREE.Group(); { const strut = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2 * HW, 0.14), steel); T.smokeRake.add(strut); }
  T.smokeRake.position.set(X0 + 0.35, 0, 0); scene.add(T.smokeRake);
  /* model holder (rotates with alpha) */
  T.model = new THREE.Group(); scene.add(T.model);
  /* manometer bank outside the glass, force balance read-out */
  T.mano = new THREE.Group(); { const board = block(2.6, 2.3, 0.06, new THREE.MeshStandardMaterial({ map: tex(1024, 900, (g, w, h) => { g.fillStyle = '#F3F1EA'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(30,50,80,.35)'; g.fillStyle = '#334'; g.font = '22px Archivo, system-ui'; for (let y = 60, k = 0; y <= h - 60; y += 39, k++) { g.lineWidth = k % 5 ? 1 : 2; g.beginPath(); g.moveTo(40, y); g.lineTo(w - 40, y); g.stroke(); } g.font = '600 30px Archivo, system-ui'; g.fillText('MULTI-TUBE MANOMETER', 300, 40); }), roughness: 0.8 }));
    T.mano.add(board); const leg = block(0.08, 1.6, 0.08, dark); leg.position.set(-1.1, -1.9, 0); T.mano.add(leg); const leg2 = leg.clone(); leg2.position.x = 1.1; T.mano.add(leg2);
    T.tubes = []; const NT = 22, tm = new THREE.MeshPhysicalMaterial({ color: 0xffffff, transmission: 0.9, transparent: true, opacity: 0.35, roughness: 0.05, depthWrite: false });
    for (let i = 0; i < NT; i++) { const x = -1.15 + 2.3 * (i + 0.5) / NT, t = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.9, 12, 1, true), tm); t.position.set(x, -0.02, 0.06); T.mano.add(t);
      const liq = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1, 10), new THREE.MeshStandardMaterial({ color: i === 0 || i === NT - 1 ? 0x2E6FA8 : i < NT / 2 ? 0xC0392B : 0xD9822B, roughness: 0.3 })); liq.position.set(x, 0, 0.06); T.mano.add(liq); T.tubes.push({ liq, cur: 0.5, tgt: 0.5 }); }
    const res = block(2.4, 0.16, 0.2, dark); res.position.set(0, -1.05, 0.06); T.mano.add(res); }
  T.mano.position.set(3.7, -0.35, ZH + 1.2); T.mano.rotation.y = -0.62; T.mano.scale.setScalar(0.85); scene.add(T.mano);
  T.disp = { cv: document.createElement('canvas') }; T.disp.cv.width = 512; T.disp.cv.height = 256; T.disp.tex = new THREE.CanvasTexture(T.disp.cv); T.disp.tex.colorSpace = THREE.SRGBColorSpace;
  { const bal = new THREE.Group(), box = block(1.3, 0.75, 0.5, dark); bal.add(box); const scr = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 0.58), new THREE.MeshBasicMaterial({ map: T.disp.tex })); scr.position.z = 0.251; bal.add(scr);
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.6, 12), steel); col.position.y = -0.67; bal.add(col); bal.position.set(-2.1, -1.45, ZH + 0.9); bal.rotation.y = 0.35; scene.add(bal); }
  /* control desk: two monitors show the page's live pressure plot and lift curve */
  T.mons = []; { const desk = new THREE.Group(), top = block(2.1, 0.06, 0.9, new THREE.MeshStandardMaterial({ color: 0x3A3F46, roughness: 0.6 })); top.position.y = 0.78; desk.add(top);
    [[-0.95, -0.38], [0.95, -0.38], [-0.95, 0.38], [0.95, 0.38]].forEach(([x, z]) => { const l = block(0.05, 0.78, 0.05, dark); l.position.set(x, 0.39, z); desk.add(l); });
    ['cp', 'cla'].forEach((id, k) => { const c = document.getElementById(id); if (!c) return; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const mon = new THREE.Group(), bz = block(0.98, 0.44, 0.04, dark); mon.add(bz); const sc = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.38), new THREE.MeshBasicMaterial({ map: t, toneMapped: false })); sc.position.z = 0.021; mon.add(sc); const st = block(0.04, 0.3, 0.04, dark); st.position.y = -0.33; mon.add(st);
      mon.position.set(-0.5 + k * 1.02, 1.3, -0.1); mon.rotation.y = (k ? -0.12 : 0.12); desk.add(mon); T.mons.push(t); });
    desk.position.set(-3.4, -2.35, ZH + 1.6); desk.rotation.y = 0.45; scene.add(desk); }
  /* tubing from the turntable to the manometer */
  { const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, -0.3, ZH + 0.05), new THREE.Vector3(0.3, -1.4, ZH + 0.4), new THREE.Vector3(2.2, -1.6, ZH + 0.9), new THREE.Vector3(3.2, -1.3, ZH + 1.45)]);
    for (let k = 0; k < 4; k++) { const off = new THREE.Vector3((k - 1.5) * 0.04, 0, 0), c2 = new THREE.CatmullRomCurve3(curve.points.map(p => p.clone().add(off))); const m = new THREE.Mesh(new THREE.TubeGeometry(c2, 48, 0.014, 6), new THREE.MeshStandardMaterial({ color: [0xE8E2D0, 0xC0392B, 0xD9822B, 0x2E6FA8][k], roughness: 0.5 })); scene.add(m); } }
  /* smoke filaments and separated wake */
  T.smoke = new THREE.Group(); scene.add(T.smoke);
  T.hmat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { t: { value: 0 } },
    vertexShader: 'attribute float s; attribute float e; varying float vS; varying float vE; void main(){ vS = s; vE = e; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform float t; varying float vS; varying float vE; void main(){ float edge = 1.0 - abs(vE); float puff = 0.8 + 0.2 * sin(vS * 9.0 - t * 5.0); float fade = smoothstep(0.0, 0.3, vS) * (1.0 - smoothstep(2.6, 4.0, vS)); gl_FragColor = vec4(vec3(0.85,0.9,1.0) * edge * edge * puff * fade * 0.13, 1.0); }' });
  T.smat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 } },
    vertexShader: 'attribute float s; varying float vS; void main(){ vS = s; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    side: THREE.DoubleSide, fragmentShader: 'uniform float t; varying float vS; void main(){ float puff = 0.78 + 0.22 * sin(vS * 22.0 - t * 8.0); float fade = smoothstep(0.0, 0.2, vS) * (1.0 - smoothstep(2.6, 4.4, vS)); gl_FragColor = vec4(vec3(0.97,0.98,1.0) * puff * fade, 1.0); }' });
  const NW = RM ? 0 : 900, wpos = new Float32Array(NW * 3), wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.BufferAttribute(wpos, 3));
  T.wake = new THREE.Points(wg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { px: { value: 1 } }, vertexShader: 'uniform float px; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); gl_PointSize = px * 90.0 / -mv.z; gl_Position = projectionMatrix * mv; }', fragmentShader: 'void main(){ vec2 d = gl_PointCoord - 0.5; float r = dot(d,d); if (r > 0.25) discard; float a = exp(-r * 12.0) * 0.07; gl_FragColor = vec4(vec3(0.9,0.93,1.0) * a, a); }' })); T.wake.frustumCulled = false; scene.add(T.wake);
  T.wP = new Float32Array(NW * 4); T.NW = NW;
  G = { renderer, scene, camera, controls, cv, T, key: '', t: 0, last: 0, fitted: false };
  new ResizeObserver(size).observe(cv.parentNode); size();
  new IntersectionObserver(e => { visible = e[0].isIntersecting; }).observe(cv);
  requestAnimationFrame(loop); return true;
}
function size() { if (!G || G.cv.hidden) return; const w = G.cv.parentNode.clientWidth; if (!w) return; const fs = document.querySelector('.lfx-fs'), h = fs ? Math.max(260, innerHeight - (innerWidth <= 900 ? 230 : 150)) : Math.round(w < 700 ? w * 0.9 : w * 550 / 1200);
  G.cv.style.height = h + 'px'; G.renderer.setSize(w, h, false); G.camera.aspect = w / h; G.camera.updateProjectionMatrix(); G.T.wake.material.uniforms.px.value = h / 500 * Math.min(devicePixelRatio || 1, 2); if (!G.fitted) fit(); }
function fit(keep) { const c = new THREE.Vector3(0.45, -0.2, 0.5), dir = keep && G.fitted ? G.camera.position.clone().sub(G.controls.target).normalize() : new THREE.Vector3(-0.2, 0.16, 1).normalize(), tv = Math.tan(G.camera.fov * Math.PI / 360), dist = Math.max(1.9 / tv, (SMALL ? 3.0 : 3.7) / (tv * G.camera.aspect));
  G.controls.target.copy(c); G.camera.position.copy(c).add(dir.multiplyScalar(dist)); G.controls.minDistance = 2.6; G.controls.maxDistance = dist * 2.2; G.controls.minAzimuthAngle = -1.1; G.controls.maxAzimuthAngle = 1.1; G.controls.update(); G.fitted = true; }

/* ---------- model, filaments, readouts ---------- */
function velAt(R, x, y) { const { N, X, Y, L, C, S, q, g, a } = R; let u = Math.cos(a), v = Math.sin(a);
  for (let j = 0; j < N; j++) { const dx = x - X[j], dy = y - Y[j], xp = dx * C[j] + dy * S[j], yp = -dx * S[j] + dy * C[j], r1 = Math.hypot(xp, yp) || 1e-9, r2 = Math.hypot(xp - L[j], yp) || 1e-9, us = Math.log(r1 / r2) / (2 * Math.PI), vs = (Math.atan2(yp, xp - L[j]) - Math.atan2(yp, xp)) / (2 * Math.PI), U = q[j] * us - g * vs, V = q[j] * vs + g * us; u += U * C[j] - V * S[j]; v += U * S[j] + V * C[j]; }
  return [u, v]; }
function inside(R, x, y) { const { X, Y } = R; let c = false; for (let i = 0, j = X.length - 2; i < X.length - 1; j = i++) if (((Y[i] > y) !== (Y[j] > y)) && (x < (X[j] - X[i]) * (y - Y[i]) / (Y[j] - Y[i]) + X[i])) c = !c; return c; }
function buildModel(W) {
  const T = G.T; T.model.clear(); const geo = W.geo, sh = new THREE.Shape(); geo.X.forEach((x, i) => { const p = [x - 0.25, geo.Y[i]]; i ? sh.lineTo(p[0], p[1]) : sh.moveTo(p[0], p[1]); });
  const g = new THREE.ExtrudeGeometry(sh, { depth: 2 * ZH - 0.01, bevelEnabled: false, curveSegments: 1 }); g.translate(0, 0, -ZH + 0.005);
  const m = new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ color: 0xE9EDF1, metalness: 0.55, roughness: 0.28, clearcoat: 0.6 })); m.castShadow = m.receiveShadow = true; T.model.add(m);
  /* pressure taps along the mid-span: small dark dots */
  const tapM = new THREE.MeshBasicMaterial({ color: 0x15191E }); T.taps = [];
  const N = geo.X.length - 1, half = N / 2; for (let k = 0; k < 20; k++) { const up = k >= 10, xc = [0.02, 0.05, 0.1, 0.2, 0.3, 0.4, 0.5, 0.65, 0.8, 0.92][k % 10]; let best = 0, bd = 9; for (let i = up ? half : 0; i < (up ? N : half); i++) { const xm = (geo.X[i] + geo.X[i + 1]) / 2; if (Math.abs(xm - xc) < bd) { bd = Math.abs(xm - xc); best = i; } }
    const d = new THREE.Mesh(new THREE.CircleGeometry(0.012, 10), tapM), xm = (geo.X[best] + geo.X[best + 1]) / 2 - 0.25, ym = (geo.Y[best] + geo.Y[best + 1]) / 2; d.position.set(xm, ym + (up ? 0.002 : -0.002), 0.3); d.rotation.x = up ? -Math.PI / 2 : Math.PI / 2; T.model.add(d); T.taps.push(best); }
  /* wool tufts on the upper surface, the oldest way to see separation in a tunnel */
  T.tufts = []; const tg = new THREE.CylinderGeometry(0.007, 0.005, 0.1, 6); tg.rotateZ(-Math.PI / 2); tg.translate(0.05, 0, 0);
  const tm = new THREE.MeshStandardMaterial({ color: 0xFF4A2E, roughness: 0.8, emissive: 0x3A0800 }), knot = new THREE.SphereGeometry(0.006, 8, 6);
  [0.12, 0.25, 0.38, 0.5, 0.62, 0.74, 0.86].forEach(xc => { let bi = half, bd = 9; for (let i = half; i < N; i++) { const d = Math.abs(geo.X[i] - xc); if (d < bd) { bd = d; bi = i; } }
    const sl = Math.atan2(geo.Y[bi + 1] - geo.Y[bi - 1], geo.X[bi + 1] - geo.X[bi - 1]);
    [-0.85, -0.6, -0.1, 0.55, 0.8].forEach(z => { const pv = new THREE.Group(); pv.position.set(geo.X[bi] - 0.25, geo.Y[bi] + 0.004, z); const t = new THREE.Mesh(tg, tm); t.castShadow = true; pv.add(t); pv.add(new THREE.Mesh(knot, tm)); T.model.add(pv); T.tufts.push({ pv, x: xc, sl, ph: Math.random() * 6.28, f: 9 + Math.random() * 7 }); }); });
}
function buildSmoke(W) {
  const T = G.T; T.smoke.children.forEach(o => o.geometry.dispose()); T.smoke.clear(); const R = W.R, ca = Math.cos(R.a), sa = Math.sin(R.a);
  /* body frame (chord along x) to tunnel frame: rotate by -alpha about the quarter chord */
  const toW = (x, y) => [(x - 0.25) * ca + y * sa, -(x - 0.25) * sa + y * ca], toB = (X, Y) => [X * ca - Y * sa + 0.25, X * sa + Y * ca];
  const NL = SMALL ? 15 : 23, x0 = X0 + 1.05;
  for (let k = 0; k < NL; k++) { const q = -1 + 2 * k / (NL - 1), y0 = 0.78 * Math.sign(q) * Math.pow(Math.abs(q), 1.35); let X = x0, Y = y0, s = 0; const pts = [], ss = [];
    for (let n = 0; n < 900; n++) { pts.push(X, Y, 0.3); ss.push(s); const b = toB(X, Y); if (inside(R, b[0], b[1])) break; const v = velAt(R, b[0], b[1]), vw = [v[0] * ca + v[1] * sa, -v[0] * sa + v[1] * ca], sp = Math.hypot(vw[0], vw[1]) || 1, h = Math.min(0.012, 0.03 / sp) * (Math.abs(X) < 0.9 && Math.abs(Y) < 0.4 ? 1 : 2.5);
      X += vw[0] * h; Y += vw[1] * h; s += sp * h; if (X > X0 + LT - 0.3) break; }
    const n = pts.length / 3; if (n < 3) continue;
    const ribbon = (w0, mat, grow) => { const P = new Float32Array(n * 6), Sa = new Float32Array(n * 2), E = new Float32Array(n * 2), idx = [];
      for (let i = 0; i < n; i++) { const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), tx = pts[b * 3] - pts[a * 3], ty = pts[b * 3 + 1] - pts[a * 3 + 1], l = Math.hypot(tx, ty) || 1, w = w0 * (1 + grow * Math.max(0, ss[i] - 2.2)), nx = -ty / l * w, ny = tx / l * w;
        P.set([pts[i * 3] + nx, pts[i * 3 + 1] + ny, 0.3, pts[i * 3] - nx, pts[i * 3 + 1] - ny, 0.3], i * 6); Sa[i * 2] = Sa[i * 2 + 1] = ss[i]; E[i * 2] = 1; E[i * 2 + 1] = -1; if (i < n - 1) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('s', new THREE.BufferAttribute(Sa, 1)); g.setAttribute('e', new THREE.BufferAttribute(E, 1)); g.setIndex(idx); const m = new THREE.Mesh(g, mat); m.frustumCulled = false; T.smoke.add(m); };
    ribbon(0.0055, T.smat, 0.3); ribbon(0.024, T.hmat, 0.45); }
  /* separation point in tunnel frame, for the wake */
  const V = W.V, suc = R.cl >= 0, sep = suc ? V.sepU : V.sepL; T.sep = null;
  if (sep != null && sep < 0.97) { const geo = W.geo, N = geo.X.length - 1, half = N / 2; let best = 0, bd = 9; for (let i = suc ? half : 0; i < (suc ? N : half); i++) { const xm = (geo.X[i] + geo.X[i + 1]) / 2; if (Math.abs(xm - sep) < bd) { bd = Math.abs(xm - sep); best = i; } }
    const p = toW((geo.X[best] + geo.X[best + 1]) / 2, (geo.Y[best] + geo.Y[best + 1]) / 2), te = toW(1, 0); T.sep = { p, te, h: (1 - sep), sgn: suc ? 1 : -1 }; }
  seedWake(true);
}
function seedWake(all) { const T = G.T; for (let i = 0; i < T.NW; i++) if (all || T.wP[i * 4 + 3] <= 0) { T.wP[i * 4] = Math.random(); T.wP[i * 4 + 1] = Math.random(); T.wP[i * 4 + 2] = Math.random() * 6.28; T.wP[i * 4 + 3] = all ? Math.random() * 2 : 2; } }
function stepWake(dt) { const T = G.T, pos = T.wake.geometry.attributes.position.array; if (!T.sep) { T.wake.visible = false; return; } T.wake.visible = true; const S = T.sep;
  for (let i = 0; i < T.NW; i++) { const k = i * 4; T.wP[k + 3] -= dt; if (T.wP[k + 3] <= 0) { T.wP[k] = 0; T.wP[k + 1] = Math.random(); T.wP[k + 2] = Math.random() * 6.28; T.wP[k + 3] = 2; }
    T.wP[k] += dt * 0.45; const u = T.wP[k], spread = S.h * 0.55 + u * (0.25 + S.h), jit = Math.sin(T.wP[k + 2] + G.t * 6 + u * 9) * 0.04 * (0.3 + u);
    const bx = S.p[0] + (S.te[0] - S.p[0]) * Math.min(1, u * 2) + Math.max(0, u - 0.5) * 3.6, by = S.p[1] + (S.te[1] - S.p[1]) * Math.min(1, u * 2) + S.sgn * T.wP[k + 1] * spread * 0.6 + jit;
    pos[i * 3] = bx; pos[i * 3 + 1] = by; pos[i * 3 + 2] = 0.3 + (Math.random() - 0.5) * 0.04; }
  T.wake.geometry.attributes.position.needsUpdate = true; }
function readouts(W) {
  G.T.mons.forEach(t => t.needsUpdate = true);
  const T = G.T, R = W.R, cp = R.Cp; T.taps.forEach((pi, k) => { const v = Math.max(-1.2, Math.min(1.9, -cp[pi])); T.tubes[k + 1].tgt = 0.4 + v * 0.3; });
  T.tubes[0].tgt = 0.4; T.tubes[T.tubes.length - 1].tgt = 0.4 - 0.3;
  const g = T.disp.cv.getContext('2d'), f = (v, d) => isFinite(v) ? v.toFixed(d) : '–'; g.fillStyle = '#0A1A10'; g.fillRect(0, 0, 512, 256); g.fillStyle = '#7CFFB0'; g.font = '600 30px "Courier New", monospace';
  g.fillText('FORCE BALANCE', 24, 44); g.font = '28px "Courier New", monospace'; g.fillText(`LIFT  ${f(W.L, 1).padStart(8)} N`, 24, 96); g.fillText(`DRAG  ${f(W.D, 2).padStart(8)} N`, 24, 136); g.fillText(`AoA   ${f(W.a, 1).padStart(8)} deg`, 24, 176); g.fillText(`V     ${f(W.Vinf, 1).padStart(8)} m/s`, 24, 216); T.disp.tex.needsUpdate = true;
}
function update() {
  const W = window.WTView; if (!G || !W) return; const T = G.T;
  if (W.code !== G.code) { G.code = W.code; buildModel(W); }
  T.model.rotation.z = -W.R.a; T.tt.forEach(d => d.rotation.z = -W.R.a);
  buildSmoke(W); readouts(W);
}
function loop(ts) { requestAnimationFrame(loop); if (!G || !visible || document.hidden || G.cv.hidden) { if (G) G.last = ts; return; }
  const dt = Math.min(0.05, (ts - G.last) / 1000 || 0.016); G.last = ts; G.t += dt; const T = G.T;
  if (!RM) { T.smat.uniforms.t.value = T.hmat.uniforms.t.value = G.t; T.fan.userData.rot.rotation.x += dt * (4 + (window.WTView ? window.WTView.Vinf / 6 : 4)); stepWake(dt); }
  if (T.tufts && window.WTView) { const W = window.WTView, sep = W.cl >= 0 && W.V && W.V.sepU != null ? W.V.sepU : 2; T.tufts.forEach(q => { const p = q.pv;
      if (q.x < sep - 0.02) { const w = RM ? 0 : 0.04 * Math.sin(G.t * q.f + q.ph); p.rotation.set(0, w, q.sl + w * 0.5); }
      else { const d = Math.min(1, (q.x - sep + 0.05) * 3), t = RM ? 0 : G.t; p.rotation.set(Math.sin(t * q.f * 0.6 + q.ph) * 0.9 * d, Math.sin(t * q.f + q.ph * 2) * 1.2 * d, q.sl + d * (0.6 + 0.9 * Math.sin(t * q.f * 0.8 + q.ph) + (Math.sin(t * 2.1 + q.ph) > 0.6 ? 1.6 : 0))); } }); }
  T.tubes.forEach(tb => { tb.cur += (tb.tgt - tb.cur) * Math.min(1, dt * 3); const h = Math.max(0.02, tb.cur * 1.8); tb.liq.scale.y = h; tb.liq.position.y = -0.97 + h / 2; });
  G.controls.update(); G.renderer.render(G.scene, G.camera); }
function start() { if (G) { update(); return; } if (!init()) return; update(); addEventListener('wt-change', update); addEventListener('labfs', () => { size(); fit(true); });
  window.WT3D = { snapshot() { G.renderer.render(G.scene, G.camera); return G.cv.toDataURL('image/jpeg', 0.88); }, size }; }
addEventListener('wt-3d', start);
if (window.WTView && window.WTView.show3d) start();
