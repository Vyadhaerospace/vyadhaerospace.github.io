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
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, SMALL ? 1.25 : 1.75)); renderer.shadowMap.autoUpdate = false; renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.92; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(), pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.6;
  scene.background = tex(4, 256, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#1C1E22'); gr.addColorStop(1, '#090A0B'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  const camera = new THREE.PerspectiveCamera(36, 2, 0.05, 300), controls = new OrbitControls(camera, cv); controls.enableDamping = true; controls.enablePan = false; controls.maxPolarAngle = Math.PI * 0.53;
  cv.addEventListener('wheel', e => { if (!e.ctrlKey && !e.metaKey) e.stopImmediatePropagation(); }, { capture: true });
  scene.add(new THREE.HemisphereLight(0xD8E0EA, 0x15130F, 0.32));
  const key = new THREE.DirectionalLight(0xFFF1E0, 1.5); key.position.set(-6, 12, 9); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.03; Object.assign(key.shadow.camera, { left: -14, right: 14, top: 8, bottom: -8, near: 1, far: 40 }); scene.add(key);
  const rim = new THREE.DirectionalLight(0xA9C4E6, 0.35); rim.position.set(8, 6, -8); scene.add(rim);
  const spot = new THREE.SpotLight(0xF5F8FC, 9, 4, 0.9, 0.85, 1.4); spot.position.set(0.1, HW - 0.06, 0.55); spot.target.position.set(0.1, -HW, 0.2); scene.add(spot, spot.target);
  /* lab floor */
  const ft = tex(512, 512, (g, w, h) => { g.fillStyle = '#2B2F34'; g.fillRect(0, 0, w, h); for (let i = 0; i < 420; i++) { const x = Math.random() * w, y = Math.random() * h, r = 10 + Math.random() * 34, gr = g.createRadialGradient(x, y, 0, x, y, r), c = Math.random() < 0.5 ? '255,255,255' : '0,0,0'; gr.addColorStop(0, `rgba(${c},.022)`); gr.addColorStop(1, `rgba(${c},0)`); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); } for (let i = 0; i < 9000; i++) { const c = 30 + Math.random() * 40 | 0; g.fillStyle = `rgba(${c},${c + 2},${c + 4},.25)`; g.fillRect(Math.random() * w, Math.random() * h, 1, 1); } });
  ft.wrapS = ft.wrapT = THREE.RepeatWrapping; ft.repeat.set(8, 8);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshStandardMaterial({ map: ft, roughness: 0.62, metalness: 0.0, envMapIntensity: 0.5 })); floor.rotation.x = -Math.PI / 2; floor.position.y = -2.35; floor.receiveShadow = true; scene.add(floor);
  { const stripe = new THREE.MeshStandardMaterial({ map: tex(512, 16, (g, w, h) => { g.fillStyle = '#B8962E'; g.fillRect(0, 0, w, h); for (let i = 0; i < 700; i++) { g.fillStyle = 'rgba(43,47,52,.55)'; g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 3, 1); } }), roughness: 0.75, transparent: true, opacity: 0.8 }); stripe.map.wrapS = THREE.RepeatWrapping; stripe.map.repeat.set(6, 1);
    [-1, 1].forEach(sz => { const m = new THREE.Mesh(new THREE.PlaneGeometry(17, 0.05), stripe); m.rotation.x = -Math.PI / 2; m.position.set(X0 + 2.5, -2.346, sz * (ZH + 0.8)); scene.add(m); }); }
  /* materials */
  const paint = new THREE.MeshPhysicalMaterial({ color: 0x6B747D, roughness: 0.58, metalness: 0.25, clearcoat: 0.12, side: THREE.DoubleSide }), dark = new THREE.MeshStandardMaterial({ color: 0x1A1F26, roughness: 0.6, metalness: 0.3 });
  const steel = new THREE.MeshPhysicalMaterial({ color: 0xA9B0B7, metalness: 0.9, roughness: 0.38 }), blue = new THREE.MeshPhysicalMaterial({ color: 0x2C3138, roughness: 0.48, metalness: 0.45, clearcoat: 0.15 });
  const glass = new THREE.MeshStandardMaterial({ color: 0xDDEEFF, metalness: 0.1, roughness: 0.04, transparent: true, opacity: 0.1, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 1.4 });
  const T = {}; /* test section: floor, ceiling and far wall (black backdrop with a chord grid), glass near wall */
  const back = tex(1024, 512, (g, w, h) => { g.fillStyle = '#090A0B'; g.fillRect(0, 0, w, h); const gr = g.createRadialGradient(w * 0.42, h * 0.5, 10, w * 0.42, h * 0.5, w * 0.55); gr.addColorStop(0, 'rgba(70,75,83,.35)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); for (let i = 0; i < 9000; i++) { const c = 10 + Math.random() * 10 | 0; g.fillStyle = `rgba(${c},${c},${c + 3},.5)`; g.fillRect(Math.random() * w, Math.random() * h, 1, 1); } g.strokeStyle = 'rgba(200,215,230,.18)'; g.lineWidth = 2; for (let x = 0; x <= w; x += w / 12) { g.beginPath(); g.moveTo(x, h - 14); g.lineTo(x, h); g.stroke(); } });
  const farW = new THREE.Mesh(new THREE.PlaneGeometry(LT, 2 * HW), new THREE.MeshStandardMaterial({ map: back, color: 0x3A3A3A, roughness: 1, envMapIntensity: 0.15 })); farW.position.set(X0 + LT / 2, 0, -ZH); scene.add(farW);
  const fl = block(LT, 0.08, 2 * ZH + 0.16, new THREE.MeshStandardMaterial({ color: 0x0D0F12, roughness: 0.85, metalness: 0.1, envMapIntensity: 0.3 })); fl.position.set(X0 + LT / 2, -HW - 0.04, 0); scene.add(fl);
  const ce = block(LT, 0.08, 2 * ZH + 0.16, paint); ce.position.set(X0 + LT / 2, HW + 0.04, 0); scene.add(ce);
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
  T.tt = []; [ZH - 0.001, -ZH + 0.001].forEach((z, k) => { const d = new THREE.Mesh(new THREE.CircleGeometry(0.85, 64), new THREE.MeshStandardMaterial({ map: tex(512, 512, (g, w, h) => { g.fillStyle = k ? '#0E1013' : 'rgba(52,56,62,0.0)'; g.fillRect(0, 0, w, h); g.strokeStyle = k ? 'rgba(200,210,220,.28)' : 'rgba(220,232,243,.22)'; g.lineWidth = 1.5; g.beginPath(); g.arc(w / 2, h / 2, w / 2 - 6, 0, 7); g.stroke(); g.font = '400 14px Archivo, system-ui'; g.fillStyle = k ? 'rgba(200,210,220,.35)' : 'rgba(0,0,0,0)'; g.textAlign = 'center'; for (let a = -30; a <= 30; a += 5) { const r = w / 2 - 6, t = Math.PI - a * Math.PI / 180, x1 = w / 2 + Math.cos(t) * r, y1 = h / 2 + Math.sin(t) * r, x2 = w / 2 + Math.cos(t) * (r - (a % 10 ? 14 : 26)), y2 = h / 2 + Math.sin(t) * (r - (a % 10 ? 14 : 26)); g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); if (!(a % 10)) g.fillText(a + '°', w / 2 + Math.cos(t) * (r - 50), h / 2 + Math.sin(t) * (r - 50) + 9); } }), transparent: true, roughness: 0.6, side: THREE.DoubleSide, depthWrite: false })); d.position.set(0, 0, z); scene.add(d); T.tt.push(d); });
  const ttRing = new THREE.Mesh(new THREE.TorusGeometry(0.86, 0.009, 6, 96), new THREE.MeshStandardMaterial({ color: 0x1E2227, metalness: 0.6, roughness: 0.4 })); ttRing.position.set(0, 0, -ZH + 0.004); scene.add(ttRing);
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
  T.instr = new THREE.Group(); scene.add(T.instr);
  /* manometer bank outside the glass, force balance read-out */
  T.mano = new THREE.Group(); { const BW = 1.9, board = block(BW, 2.3, 0.05, new THREE.MeshStandardMaterial({ map: tex(768, 928, (g, w, h) => { g.fillStyle = '#ECEBE6'; g.fillRect(0, 0, w, h); const y0 = 70, y1 = h - 90; g.strokeStyle = 'rgba(20,24,30,.16)'; g.lineWidth = 1; for (let k = 0; k <= 50; k++) { const y = y1 - (y1 - y0) * k / 50; g.beginPath(); g.moveTo(44, y); g.lineTo(w - 44, y); g.stroke(); }
      g.strokeStyle = '#22262C'; g.fillStyle = '#22262C'; g.font = '13px Archivo, system-ui'; for (let k = 0; k <= 100; k++) { const y = y1 - (y1 - y0) * k / 100, L = k % 10 ? (k % 5 ? 8 : 13) : 20; g.lineWidth = k % 10 ? 1 : 1.6; [[6, 6 + L], [w - 6 - L, w - 6]].forEach(([p, q]) => { g.beginPath(); g.moveTo(p, y); g.lineTo(q, y); g.stroke(); }); if (!(k % 10)) g.fillText(String(k * 2), 26, y + 4); }
      g.font = '600 15px Archivo, system-ui'; g.fillStyle = '#3A3F46'; g.fillText('MULTI-TUBE MANOMETER', 44, 38); g.font = '13px Archivo, system-ui'; g.fillText('cm of liquid, 22 taps', w - 180, 38); }), roughness: 0.55 }));
    T.mano.add(board); const al = new THREE.MeshStandardMaterial({ color: 0xB9BEC3, metalness: 0.85, roughness: 0.35 }); [[0, 1.17, BW + 0.08, 0.05], [0, -1.17, BW + 0.08, 0.05]].forEach(([x, y, w, h]) => { const r = block(w, h, 0.08, al); r.position.set(x, y, 0.01); T.mano.add(r); }); [-1, 1].forEach(sx => { const r = block(0.05, 2.38, 0.08, al); r.position.set(sx * (BW / 2 + 0.02), 0, 0.01); T.mano.add(r); });
    const leg = block(0.06, 1.6, 0.06, dark); leg.position.set(-0.8, -1.9, -0.05); T.mano.add(leg); const leg2 = leg.clone(); leg2.position.x = 0.8; T.mano.add(leg2); const ft2 = block(0.5, 0.04, 0.5, dark); ft2.position.set(-0.8, -2.7, -0.05); T.mano.add(ft2); const ft3 = ft2.clone(); ft3.position.x = 0.8; T.mano.add(ft3);
    T.tubes = []; const NT = 22, tm = new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.22, roughness: 0.05, metalness: 0, clearcoat: 1, depthWrite: false }), lm = new THREE.MeshStandardMaterial({ color: 0x8E1C1C, roughness: 0.25, emissive: 0x1A0202 });
    for (let i = 0; i < NT; i++) { const x = -0.78 + 1.56 * (i + 0.5) / NT, t = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 1.9, 10, 1, true), tm); t.position.set(x, -0.02, 0.05); T.mano.add(t);
      const liq = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 1, 8), lm); liq.position.set(x, 0, 0.05); T.mano.add(liq); T.tubes.push({ liq, cur: 0.5, tgt: 0.5 }); }
    const res = block(1.7, 0.12, 0.14, al); res.position.set(0, -1.04, 0.06); T.mano.add(res); }
  T.mano.position.set(5.15, -0.42, ZH + 0.95); T.mano.rotation.y = -0.5; T.mano.scale.setScalar(0.8); T.instr.add(T.mano);
  T.disp = { cv: document.createElement('canvas') }; T.disp.cv.width = 512; T.disp.cv.height = 256; T.disp.tex = new THREE.CanvasTexture(T.disp.cv); T.disp.tex.colorSpace = THREE.SRGBColorSpace;
  { const bal = new THREE.Group(), box = block(1.3, 0.75, 0.5, dark); bal.add(box); const scr = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 0.58), new THREE.MeshBasicMaterial({ map: T.disp.tex })); scr.position.z = 0.251; bal.add(scr);
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.6, 12), steel); col.position.y = -0.67; bal.add(col); bal.position.set(-2.1, -1.45, ZH + 0.9); bal.rotation.y = 0.35; T.instr.add(bal); }
  /* control desk: two monitors show the page's live pressure plot and lift curve */
  T.mons = []; { const desk = new THREE.Group(), top = block(2.1, 0.06, 0.9, new THREE.MeshStandardMaterial({ color: 0x3A3F46, roughness: 0.6 })); top.position.y = 0.78; desk.add(top);
    [[-0.95, -0.38], [0.95, -0.38], [-0.95, 0.38], [0.95, 0.38]].forEach(([x, z]) => { const l = block(0.05, 0.78, 0.05, dark); l.position.set(x, 0.39, z); desk.add(l); });
    ['cp', 'cla'].forEach((id, k) => { const c = document.getElementById(id); if (!c) return; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const mon = new THREE.Group(), bz = block(0.98, 0.44, 0.04, dark); mon.add(bz); const sc = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.38), new THREE.MeshBasicMaterial({ map: t, toneMapped: false })); sc.position.z = 0.021; mon.add(sc); const st = block(0.04, 0.3, 0.04, dark); st.position.y = -0.33; mon.add(st);
      mon.position.set(-0.5 + k * 1.02, 1.3, -0.1); mon.rotation.y = (k ? -0.12 : 0.12); desk.add(mon); T.mons.push(t); });
    desk.position.set(-3.4, -2.35, ZH + 1.6); desk.rotation.y = 0.45; T.instr.add(desk); }
  /* tubing from the turntable to the manometer: a loose bundle of thin clear vinyl tubes down the wall and along the floor */
  { const P = [[0.02, -0.62, ZH + 0.03], [0.08, -1.05, ZH + 0.12], [0.2, -1.9, ZH + 0.2], [0.55, -2.31, ZH + 0.35], [2.6, -2.32, ZH + 0.7], [4.6, -2.3, ZH + 0.85], [4.95, -1.8, ZH + 1.0], [5.1, -1.32, ZH + 1.02]];
    const vm = new THREE.MeshPhysicalMaterial({ color: 0xDCE3E8, transparent: true, opacity: 0.32, roughness: 0.2, clearcoat: 0.6, depthWrite: false });
    for (let k = 0; k < 9; k++) { const a = k / 9 * Math.PI * 2, r = 0.012 + 0.006 * (k % 3), c2 = new THREE.CatmullRomCurve3(P.map((p, i) => new THREE.Vector3(p[0] + Math.cos(a) * r * (i ? 1 : 0.4), p[1] + (i > 2 && i < 6 ? Math.abs(Math.sin(a)) * 0.006 : Math.sin(a) * r), p[2] + Math.sin(a + 1) * r)));
      T.instr.add(new THREE.Mesh(new THREE.TubeGeometry(c2, 70, 0.0055, 6), vm)); } }
  /* smoke filaments and separated wake */
  T.smoke = new THREE.Group(); scene.add(T.smoke);
  /* smoke: soft gaussian filaments whose density puffs drift downstream and thin out as the smoke diffuses */
  const NOISE = 'float h1(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); } float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h1(i), h1(i+vec2(1.0,0.0)), f.x), mix(h1(i+vec2(0.0,1.0)), h1(i+vec2(1.0,1.0)), f.x), f.y); }';
  const VS = 'attribute float s; attribute float e; attribute float k; varying float vS; varying float vE; varying float vK; void main(){ vS = s; vE = e; vK = k; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }';
  const smokeMat = (prof, gain, f1, f2) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { t: { value: 0 } }, vertexShader: VS,
    fragmentShader: 'uniform float t; varying float vS; varying float vE; varying float vK; ' + NOISE + ' void main(){ float p = exp(-vE * vE * ' + prof + '); float n = 0.6 * vn(vec2(vS * ' + f1 + ' - t * 2.2, vK * 7.3)) + 0.4 * vn(vec2(vS * ' + f2 + ' - t * 5.0, vK * 3.1 + 9.0)); float dens = (0.25 + 1.05 * n) * (0.7 + 0.3 * h1(vec2(vK, 1.7))); float dif = 1.0 / (1.0 + max(0.0, vS - 1.5) * 0.9); float fade = smoothstep(0.0, 0.25, vS) * (1.0 - smoothstep(2.8, 4.4, vS)); gl_FragColor = vec4(vec3(0.93, 0.95, 0.98) * p * dens * dif * fade * ' + gain + ', 1.0); }' });
  T.smat = smokeMat('5.0', '0.68', '5.0', '13.0'); T.hmat = smokeMat('2.6', '0.085', '3.0', '8.0');
  const NW = RM ? 0 : 900, wpos = new Float32Array(NW * 3), wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.BufferAttribute(wpos, 3));
  T.wake = new THREE.Points(wg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { px: { value: 1 } }, vertexShader: 'uniform float px; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); gl_PointSize = px * 90.0 / -mv.z; gl_Position = projectionMatrix * mv; }', fragmentShader: 'void main(){ vec2 d = gl_PointCoord - 0.5; float r = dot(d,d); if (r > 0.25) discard; float a = exp(-r * 12.0) * 0.05; gl_FragColor = vec4(vec3(0.92,0.94,0.97) * a, a); }' })); T.wake.frustumCulled = false; scene.add(T.wake);
  T.wP = new Float32Array(NW * 4); T.NW = NW;
  G = { renderer, scene, camera, controls, cv, T, key: '', t: 0, last: 0, fitted: false, fr: 0, lay: { smoke: true, tufts: true, cp: false, instr: true } };
  new ResizeObserver(size).observe(cv.parentNode); size();
  new IntersectionObserver(e => { visible = e[0].isIntersecting; }).observe(cv);
  requestAnimationFrame(loop); return true;
}
function size() { if (!G || G.cv.hidden) return; const w = G.cv.parentNode.clientWidth; if (!w) return; const fs = document.querySelector('.lfx-fs'), h = fs ? Math.max(260, innerHeight - (innerWidth <= 900 ? 230 : 150)) : Math.round(w < 700 ? w * 0.9 : w * 550 / 1200);
  G.cv.style.height = h + 'px'; G.renderer.setSize(w, h, false); if (G.vig) Object.assign(G.vig.style, { top: G.cv.offsetTop + 'px', left: G.cv.offsetLeft + 'px', width: G.cv.offsetWidth + 'px', height: h + 'px' }); G.camera.aspect = w / h; G.camera.updateProjectionMatrix(); G.T.wake.material.uniforms.px.value = h / 500 * Math.min(devicePixelRatio || 1, 2); if (!G.fitted) fit(); }
function fit(keep) { const v = VIEWS.side, c = keep && G.fitted ? G.controls.target.clone() : new THREE.Vector3(...v[1]), tv = Math.tan(G.camera.fov * Math.PI / 360), base = Math.max(1.9 / tv, (SMALL ? 3.0 : 3.7) / (tv * G.camera.aspect)), dist = keep && G.fitted ? G.camera.position.distanceTo(G.controls.target) : base * v[3], dir = keep && G.fitted ? G.camera.position.clone().sub(G.controls.target).normalize() : new THREE.Vector3(...v[2]).normalize();
  G.controls.target.copy(c); G.camera.position.copy(c).add(dir.multiplyScalar(dist)); G.controls.minDistance = Math.min(2.6, dist * 0.8); G.controls.maxDistance = base * 2.6; G.controls.minAzimuthAngle = -1.1; G.controls.maxAzimuthAngle = 1.1; G.controls.update(); G.fitted = true; }

/* ---------- model, filaments, readouts ---------- */
function velAt(R, x, y) { const { N, X, Y, L, C, S, q, g, a } = R; let u = Math.cos(a), v = Math.sin(a);
  for (let j = 0; j < N; j++) { const dx = x - X[j], dy = y - Y[j], xp = dx * C[j] + dy * S[j], yp = -dx * S[j] + dy * C[j], r1 = Math.hypot(xp, yp) || 1e-9, r2 = Math.hypot(xp - L[j], yp) || 1e-9, us = Math.log(r1 / r2) / (2 * Math.PI), vs = (Math.atan2(yp, xp - L[j]) - Math.atan2(yp, xp)) / (2 * Math.PI), U = q[j] * us - g * vs, V = q[j] * vs + g * us; u += U * C[j] - V * S[j]; v += U * S[j] + V * C[j]; }
  return [u, v]; }
function inside(R, x, y) { const { X, Y } = R; let c = false; for (let i = 0, j = X.length - 2; i < X.length - 1; j = i++) if (((Y[i] > y) !== (Y[j] > y)) && (x < (X[j] - X[i]) * (y - Y[i]) / (Y[j] - Y[i]) + X[i])) c = !c; return c; }
function buildModel(W) {
  const T = G.T; T.model.clear(); const geo = W.geo, sh = new THREE.Shape(); geo.X.forEach((x, i) => { const p = [x - 0.25, geo.Y[i]]; i ? sh.lineTo(p[0], p[1]) : sh.moveTo(p[0], p[1]); });
  const g = new THREE.ExtrudeGeometry(sh, { depth: 2 * ZH - 0.01, bevelEnabled: false, curveSegments: 1 }); g.translate(0, 0, -ZH + 0.005);
  const m = new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ color: 0xC4CAD0, metalness: 0.88, roughness: 0.3, clearcoat: 0.25, clearcoatRoughness: 0.4 })); m.castShadow = m.receiveShadow = true; T.model.add(m); T.body = m;
  { const P = g.attributes.position, near = new Int16Array(P.count), np = geo.X.length - 1; for (let v = 0; v < P.count; v++) { const x = P.getX(v) + 0.25, y = P.getY(v); let bi = 0, bd = 9; for (let i = 0; i <= np; i++) { const d = (geo.X[i] - x) ** 2 + (geo.Y[i] - y) ** 2; if (d < bd) { bd = d; bi = i; } } near[v] = Math.min(bi, np - 1); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(P.count * 3).fill(1), 3)); T.near = near; }
  /* pressure taps along the mid-span: small dark dots */
  const tapM = new THREE.MeshBasicMaterial({ color: 0x15191E }); T.taps = [];
  const N = geo.X.length - 1, half = N / 2; for (let k = 0; k < 20; k++) { const up = k >= 10, xc = [0.02, 0.05, 0.1, 0.2, 0.3, 0.4, 0.5, 0.65, 0.8, 0.92][k % 10]; let best = 0, bd = 9; for (let i = up ? half : 0; i < (up ? N : half); i++) { const xm = (geo.X[i] + geo.X[i + 1]) / 2; if (Math.abs(xm - xc) < bd) { bd = Math.abs(xm - xc); best = i; } }
    const d = new THREE.Mesh(new THREE.CircleGeometry(0.012, 10), tapM), xm = (geo.X[best] + geo.X[best + 1]) / 2 - 0.25, ym = (geo.Y[best] + geo.Y[best + 1]) / 2; d.position.set(xm, ym + (up ? 0.002 : -0.002), 0.3); d.rotation.x = up ? -Math.PI / 2 : Math.PI / 2; T.model.add(d); T.taps.push(best); }
  /* wool tufts on the upper surface, the oldest way to see separation in a tunnel */
  T.tufts = []; const tg = new THREE.CylinderGeometry(0.0038, 0.0028, 0.075, 5); tg.rotateZ(-Math.PI / 2); tg.translate(0.0375, 0, 0);
  const tm = new THREE.MeshStandardMaterial({ color: 0xB3372A, roughness: 0.95 }), knot = new THREE.SphereGeometry(0.0045, 6, 4);
  [0.15, 0.3, 0.45, 0.6, 0.75, 0.88].forEach(xc => { let bi = half, bd = 9; for (let i = half; i < N; i++) { const d = Math.abs(geo.X[i] - xc); if (d < bd) { bd = d; bi = i; } }
    const sl = Math.atan2(geo.Y[bi + 1] - geo.Y[bi - 1], geo.X[bi + 1] - geo.X[bi - 1]);
    [-0.7, -0.15, 0.6].forEach(z => { const pv = new THREE.Group(); pv.position.set(geo.X[bi] - 0.25, geo.Y[bi] + 0.004, z); const t = new THREE.Mesh(tg, tm); t.castShadow = true; pv.add(t); pv.add(new THREE.Mesh(knot, tm)); pv.visible = G.lay.tufts; T.model.add(pv); T.tufts.push({ pv, x: xc, sl, ph: Math.random() * 6.28, f: 9 + Math.random() * 7 }); }); });
}
function buildSmoke(W) {
  const T = G.T; T.smoke.children.forEach(o => o.geometry.dispose()); T.smoke.clear(); const R = W.R, ca = Math.cos(R.a), sa = Math.sin(R.a);
  /* body frame (chord along x) to tunnel frame: rotate by -alpha about the quarter chord */
  const toW = (x, y) => [(x - 0.25) * ca + y * sa, -(x - 0.25) * sa + y * ca], toB = (X, Y) => [X * ca - Y * sa + 0.25, X * sa + Y * ca];
  const NL = SMALL ? 13 : 17, x0 = X0 + 1.05;
  for (let k = 0; k < NL; k++) { const q = -1 + 2 * k / (NL - 1), y0 = 0.8 * Math.sign(q) * Math.pow(Math.abs(q), 1.15); let X = x0, Y = y0, s = 0; const pts = [], ss = [];
    for (let n = 0; n < 900; n++) { pts.push(X, Y, 0.3); ss.push(s); const b = toB(X, Y); if (inside(R, b[0], b[1])) break; const v = velAt(R, b[0], b[1]), vw = [v[0] * ca + v[1] * sa, -v[0] * sa + v[1] * ca], sp = Math.hypot(vw[0], vw[1]) || 1, h = Math.min(0.012, 0.03 / sp) * (Math.abs(X) < 0.9 && Math.abs(Y) < 0.4 ? 1 : 2.5);
      X += vw[0] * h; Y += vw[1] * h; s += sp * h; if (X > X0 + LT - 0.3) break; }
    const n = pts.length / 3; if (n < 3) continue;
    const ribbon = (w0, mat, grow) => { const P = new Float32Array(n * 6), Sa = new Float32Array(n * 2), E = new Float32Array(n * 2), K = new Float32Array(n * 2).fill(k + 0.37), idx = [];
      for (let i = 0; i < n; i++) { const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), tx = pts[b * 3] - pts[a * 3], ty = pts[b * 3 + 1] - pts[a * 3 + 1], l = Math.hypot(tx, ty) || 1, w = w0 * (1 + grow * Math.max(0, ss[i] - 2.2)), nx = -ty / l * w, ny = tx / l * w;
        P.set([pts[i * 3] + nx, pts[i * 3 + 1] + ny, 0.3, pts[i * 3] - nx, pts[i * 3 + 1] - ny, 0.3], i * 6); Sa[i * 2] = Sa[i * 2 + 1] = ss[i]; E[i * 2] = 1; E[i * 2 + 1] = -1; if (i < n - 1) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('s', new THREE.BufferAttribute(Sa, 1)); g.setAttribute('e', new THREE.BufferAttribute(E, 1)); g.setAttribute('k', new THREE.BufferAttribute(K, 1)); g.setIndex(idx); const m = new THREE.Mesh(g, mat); m.frustumCulled = false; T.smoke.add(m); };
    ribbon(0.0095, T.smat, 0.35); ribbon(0.032, T.hmat, 0.6); }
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
  const g = T.disp.cv.getContext('2d'), f = (v, d) => isFinite(v) ? v.toFixed(d) : '–'; g.fillStyle = '#0E0F11'; g.fillRect(0, 0, 512, 256); g.fillStyle = '#7E8B98'; g.font = '500 20px Archivo, system-ui'; g.fillText('3-COMPONENT BALANCE', 24, 36); g.fillStyle = '#3DDC97'; g.beginPath(); g.arc(486, 30, 6, 0, 7); g.fill();
  [['LIFT', f(W.L, 1), 'N'], ['DRAG', f(W.D, 2), 'N'], ['AoA', f(W.a, 1), '°'], ['SPEED', f(W.Vinf, 1), 'm/s']].forEach(([l, v, u], i) => { const x = 24 + (i % 2) * 244, y = 92 + (i >> 1) * 92; g.fillStyle = '#7E8B98'; g.font = '500 17px Archivo, system-ui'; g.fillText(l, x, y - 30); g.fillStyle = '#EEF2F6'; g.font = '600 40px Archivo, system-ui'; g.fillText(v, x, y + 12); const vw = g.measureText(v).width; g.fillStyle = '#7E8B98'; g.font = '500 18px Archivo, system-ui'; g.fillText(u, x + vw + 8, y + 12); }); T.disp.tex.needsUpdate = true;
}
const CPMAP = [[-2.5, [0.07, 0.18, 0.62]], [-1.5, [0.14, 0.42, 0.9]], [-0.75, [0.45, 0.72, 0.98]], [-0.2, [0.86, 0.92, 0.97]], [0, [0.96, 0.96, 0.94]], [0.4, [0.98, 0.72, 0.5]], [1, [0.78, 0.12, 0.1]]];
function cpRGB(c) { c = Math.max(-2.5, Math.min(1, c)); for (let i = 1; i < CPMAP.length; i++) if (c <= CPMAP[i][0]) { const a = CPMAP[i - 1], b = CPMAP[i], u = (c - a[0]) / (b[0] - a[0]); return a[1].map((v, j) => v + (b[1][j] - v) * u); } return CPMAP[CPMAP.length - 1][1]; }
function cpColour(W) { const T = G.T, m = T.body; if (!m) return; const on = G.lay.cp, M = m.material; M.vertexColors = on; M.color.set(on ? 0xffffff : 0xC4CAD0); M.metalness = on ? 0 : 0.88; M.roughness = on ? 0.55 : 0.3; M.clearcoat = on ? 0 : 0.25; M.needsUpdate = true; if (G.ui) G.ui.querySelector('.cpl').style.display = on ? '' : 'none'; if (!on) return;
  const C = m.geometry.attributes.color, cp = W.R.Cp; for (let v = 0; v < C.count; v++) { const c = cpRGB(cp[T.near[v]]); C.setXYZ(v, Math.pow(c[0], 2.2), Math.pow(c[1], 2.2), Math.pow(c[2], 2.2)); } C.needsUpdate = true; }
function update() {
  const W = window.WTView; if (!G || !W) return; const T = G.T;
  if (W.code !== G.code) { G.code = W.code; buildModel(W); G.aC = -W.R.a; G.built = 0; }
  G.aT = -W.R.a; G.dirty = true; readouts(W); cpColour(W); G.renderer.shadowMap.needsUpdate = true;
}
function loop(ts) { requestAnimationFrame(loop); if (!G || !visible || document.hidden || G.cv.hidden) { if (G) G.last = ts; return; }
  { const m = G.T.tt[0].material, o = Math.max(0.12, Math.min(1, (G.camera.position.z - ZH - 1.05) / 1.5)); if (Math.abs(m.opacity - o) > 0.01) m.opacity = o; }
  const dt = Math.min(0.05, (ts - G.last) / 1000 || 0.016); G.last = ts; G.t += dt; const T = G.T;
  /* the model swings smoothly to the new angle; the smoke is recomputed at most a few times a second while you drag */
  if (G.aT != null) { const da = G.aT - G.aC; G.aC += RM ? da : da * Math.min(1, dt * 9); T.model.rotation.z = G.aC; T.tt.forEach(d => d.rotation.z = G.aC); if (Math.abs(da) > 1e-4 && G.fr++ % 4 === 0) G.renderer.shadowMap.needsUpdate = true; }
  if (G.dirty && ts - (G.built || 0) > 140 && window.WTView) { G.dirty = false; G.built = ts; buildSmoke(window.WTView); T.smoke.visible = T.wake.visible = G.lay.smoke; }
  if (G.fly) { const f = G.fly, u = Math.min(1, (ts - f.t0) / f.ms), e = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; G.camera.position.lerpVectors(f.p0, f.p1, e); G.controls.target.lerpVectors(f.c0, f.c1, e); if (u >= 1) G.fly = null; }
  if (T.tufts && (G.fr % 3 === 0)) G.renderer.shadowMap.needsUpdate = true;
  G.fr = (G.fr || 0) + 1;
  if (!RM) { T.smat.uniforms.t.value = T.hmat.uniforms.t.value = G.t; T.fan.userData.rot.rotation.x += dt * (4 + (window.WTView ? window.WTView.Vinf / 6 : 4)); if (G.lay.smoke) stepWake(dt); }
  if (T.tufts && window.WTView && G.lay.tufts) { const W = window.WTView, sep = W.cl >= 0 && W.V && W.V.sepU != null ? W.V.sepU : 2; T.tufts.forEach(q => { const p = q.pv;
      if (q.x < sep - 0.02) { const w = RM ? 0 : 0.04 * Math.sin(G.t * q.f + q.ph); p.rotation.set(0, w, q.sl + w * 0.5); }
      else { const d = Math.min(1, (q.x - sep + 0.05) * 3), t = RM ? 0 : G.t; p.rotation.set(Math.sin(t * q.f * 0.6 + q.ph) * 0.9 * d, Math.sin(t * q.f + q.ph * 2) * 1.2 * d, q.sl + d * (0.6 + 0.9 * Math.sin(t * q.f * 0.8 + q.ph) + (Math.sin(t * 2.1 + q.ph) > 0.6 ? 1.6 : 0))); } }); }
  T.tubes.forEach(tb => { tb.cur += (tb.tgt - tb.cur) * Math.min(1, dt * 3); const h = Math.max(0.02, tb.cur * 1.8); tb.liq.scale.y = h; tb.liq.position.y = -0.97 + h / 2; });
  G.controls.update(); G.renderer.render(G.scene, G.camera); }
const VIEWS = { side: ['Side', [0.4, SMALL ? 0.12 : -0.12, 0.3], [-0.14, 0.11, 1], SMALL ? 0.56 : 0.78], up: ['Upstream', [0.1, -0.1, 0.4], [-0.85, 0.22, 1], 0.9], down: ['Wake', [0.9, -0.1, 0.3], [0.9, 0.25, 1], 0.85], close: ['Close-up', [0.15, SMALL ? 0.16 : 0.05, 0.3], [-0.12, 0.12, 1], SMALL ? 0.36 : 0.42], high: ['Overview', [1.2, -0.6, 0], [0.25, 0.75, 1], 2.3], inst: ['Instruments', [1.5, -1.0, 2.0], [-0.12, 0.26, 1], 1.05] };
function flyTo(k) { const v = VIEWS[k], tv = Math.tan(G.camera.fov * Math.PI / 360), base = Math.max(1.9 / tv, (SMALL ? 3.0 : 3.7) / (tv * G.camera.aspect)), c1 = new THREE.Vector3(...v[1]), p1 = c1.clone().add(new THREE.Vector3(...v[2]).normalize().multiplyScalar(base * v[3]));
  G.controls.minDistance = Math.min(2.6, base * v[3] * 0.8); G.controls.maxPolarAngle = k === 'high' ? Math.PI * 0.45 : Math.PI * 0.53;
  G.fly = { t0: performance.now(), ms: RM ? 1 : 900, p0: G.camera.position.clone(), p1, c0: G.controls.target.clone(), c1 }; G.view = k; ui(); }
function ui() {
  const box = G.cv.parentNode; let el = G.ui;
  if (!el) { el = G.ui = document.createElement('div'); el.className = 't3o';
    el.innerHTML = '<div class="cams" role="group" aria-label="Camera">' + Object.entries(VIEWS).map(([k, v]) => `<button type="button" data-c="${k}">${v[0]}</button>`).join('') + '</div><div class="lays" role="group" aria-label="Show">' + [['smoke', 'Smoke'], ['tufts', 'Tufts'], ['cp', 'Pressure colours'], ['instr', 'Instruments']].map(([k, l]) => `<button type="button" data-l="${k}">${l}</button>`).join('') + '</div><div class="cpl" style="display:none"><span>C<sub>p</sub> −2.5</span><i></i><span>+1</span></div>';
    box.appendChild(el); const st = document.createElement('style');
    st.textContent = '.t3o{position:absolute;right:58px;top:10px;z-index:4;display:flex;flex-direction:column;align-items:flex-end;gap:6px;max-width:calc(100% - 70px)}.t3o>div{display:flex;gap:4px;flex-wrap:wrap;justify-content:flex-end;background:rgba(10,12,14,0.828);padding:4px;border-radius:10px;backdrop-filter:blur(6px)}.t3o button{font:500 12.5px Archivo,system-ui,sans-serif;color:#DBD9D4;background:transparent;border:0;border-radius:7px;padding:6px 10px;cursor:pointer;transition:background .2s,color .2s}.t3o button:hover{color:#FFFFFF;background:rgba(232,163,61,0.18)}.t3o button[aria-pressed=true]{background:#464B53;color:#FFFFFF}.t3o .lays button[aria-pressed=true]{background:rgba(125,227,195,0.22);color:#9FD3BF}.t3o button:focus-visible{outline:2px solid #7DE3C3}.t3o .cpl{align-items:center;gap:8px;font:500 12px Archivo,system-ui;color:#DBD9D4;padding:6px 10px}.t3o .cpl i{display:block;width:140px;height:9px;border-radius:5px;background:linear-gradient(90deg,#122E9E,#246BE6,#F2C27A,#252A31,#20252B,#FAB880,#C71F1A)}@media (max-width:1100px) and (min-width:701px){.t3o{top:76px}}@media (max-width:700px){.t3o{left:6px;right:6px;top:6px;bottom:auto;align-items:stretch;max-width:none;gap:4px}.t3o>div{flex-wrap:nowrap;overflow-x:auto;justify-content:flex-start;scrollbar-width:none;padding:3px}.t3o>div::-webkit-scrollbar{display:none}.t3o button{white-space:nowrap;padding:5px 8px;font-size:12px}.t3o .cpl{padding:4px 8px;font-size:11px}.t3o .cpl i{flex:1}}';
    document.head.appendChild(st);
    el.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.c) flyTo(b.dataset.c); if (b.dataset.l) { const k = b.dataset.l; G.lay[k] = !G.lay[k]; apply(); ui(); } }); }
  el.style.display = G.cv.hidden ? 'none' : ''; if (!G.vig) { const v = G.vig = document.createElement('div'); v.setAttribute('aria-hidden', 'true'); v.style.cssText = 'position:absolute;pointer-events:none;border-radius:inherit;background:radial-gradient(ellipse 75% 70% at 50% 48%,rgba(10,12,14,0) 55%,rgba(10,12,14,0.483) 100%)'; G.cv.after(v); size(); } G.vig.style.display = G.cv.hidden ? 'none' : ''; el.querySelectorAll('[data-c]').forEach(b => b.setAttribute('aria-pressed', b.dataset.c === G.view)); el.querySelectorAll('[data-l]').forEach(b => b.setAttribute('aria-pressed', !!G.lay[b.dataset.l]));
}
function apply() { const T = G.T; T.smoke.visible = T.wake.visible = G.lay.smoke; (T.tufts || []).forEach(q => q.pv.visible = G.lay.tufts); T.instr.visible = G.lay.instr; if (window.WTView) cpColour(window.WTView); G.renderer.shadowMap.needsUpdate = true; }
function start() { if (G) { update(); ui(); return; } if (!init()) return; G.view = 'side'; update(); ui(); new MutationObserver(() => ui()).observe(G.cv, { attributes: true, attributeFilter: ['hidden'] }); addEventListener('wt-change', update); addEventListener('labfs', () => { size(); fit(true); });
  window.WT3D = { snapshot() { G.renderer.render(G.scene, G.camera); return G.cv.toDataURL('image/jpeg', 0.88); }, size }; }
addEventListener('wt-3d', start);
if (window.WTView && window.WTView.show3d) start();
