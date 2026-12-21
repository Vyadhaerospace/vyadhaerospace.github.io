/* Vyadh Composites Lab, 3D: an exploded ply stack with the real fibre direction of every ply, or a tabbed test coupon
   in the wedge grips of a universal testing machine (a four-point bend rig for bending). Colours show how close each
   ply is to failing; cracks appear as plies fail and the coupon snaps when the fibres break. Data: window.CompView. */
import * as THREE from './three.module.min.js?v=4d8e72af';
import { OrbitControls } from './OrbitControls.js?v=d3108a6a';
import { RoomEnvironment } from './RoomEnvironment.js?v=b5259152';

const $ = id => document.getElementById(id), RM = matchMedia('(prefers-reduced-motion: reduce)').matches, SMALL = innerWidth < 760;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const HEAT = [[0, [39, 71, 217]], [0.25, [31, 182, 232]], [0.5, [60, 208, 112]], [0.75, [242, 212, 58]], [1, [232, 64, 44]]];
function heat(k) { k = clamp(k, 0, 1); for (let i = 1; i < HEAT.length; i++) if (k <= HEAT[i][0]) { const a = HEAT[i - 1], b = HEAT[i], u = (k - a[0]) / (b[0] - a[0]); return new THREE.Color(...a[1].map((v, j) => (v + (b[1][j] - v) * u) / 255)); } return new THREE.Color(232 / 255, 64 / 255, 44 / 255); }

/* fibre textures: fine tows along the texture x axis, with the sheen and colour of each fibre */
const TEX = {};
function fibreTex(kind) {
  if (TEX[kind]) return TEX[kind];
  const S = 512, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d');
  const base = { carbon: [28, 30, 34], glass: [214, 222, 214], kevlar: [214, 172, 52] }[kind], var_ = kind === 'carbon' ? 34 : 22;
  g.fillStyle = `rgb(${base})`; g.fillRect(0, 0, S, S);
  for (let y = 0; y < S; y += 2) { const d = (Math.random() - 0.5) * var_ + (kind === 'carbon' ? 10 * Math.sin(y * 0.09) : 0); g.fillStyle = `rgba(${base.map(v => clamp(v + d, 0, 255) | 0)},.9)`; g.fillRect(0, y, S, 1 + (Math.random() < 0.3 ? 1 : 0)); }
  g.globalAlpha = kind === 'glass' ? 0.25 : 0.18; g.strokeStyle = kind === 'carbon' ? '#7d848d' : '#ffffff'; g.lineWidth = 1;
  for (let k = 0; k < 140; k++) { const y = Math.random() * S; g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= S; x += 32) g.lineTo(x, y + Math.sin(x * 0.02 + k) * 1.2); g.stroke(); }
  g.globalAlpha = 1;
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; TEX[kind] = t; return t;
}
function plyTex(kind, angle, rx, ry) { const t = fibreTex(kind).clone(); t.needsUpdate = true; t.center.set(0.5, 0.5); t.rotation = angle * Math.PI / 180; t.repeat.set(rx, ry); return t; }
function label(text, sub) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64; const g = c.getContext('2d');
  g.fillStyle = 'rgba(18,19,21,.78)'; g.beginPath(); g.roundRect(2, 8, 252, 48, 10); g.fill();
  g.fillStyle = '#fff'; g.font = '600 24px Archivo, system-ui, sans-serif'; g.textBaseline = 'middle'; g.fillText(text, 14, 32);
  if (sub) { g.fillStyle = '#9FB6CC'; g.font = '20px Archivo, system-ui, sans-serif'; g.fillText(sub, 132, 33); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true })); s.scale.set(0.64, 0.16, 1); s.renderOrder = 10; return s;
}
/* crack overlay: transverse lines along the fibres of cracked plies, drawn on a transparent canvas */
function crackTex(angles, n, broken) {
  const S = 512, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d');
  angles.forEach((a, i) => { const t = a * Math.PI / 180, dx = Math.cos(t), dy = -Math.sin(t); g.strokeStyle = `rgba(255,255,255,${0.55 + 0.1 * (i % 3)})`; g.lineWidth = 1.4;
    for (let k = 0; k < n; k++) { const ox = (Math.random() - 0.2) * S * 1.4, oy = Math.random() * S, L = S * (0.15 + Math.random() * 0.5); g.beginPath(); g.moveTo(ox, oy); for (let s = 0; s <= L; s += 12) g.lineTo(ox + dx * s + (Math.random() - 0.5) * 2, oy + dy * s + (Math.random() - 0.5) * 2); g.stroke(); } });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

let G = null, visible = true;
function init() {
  const cv = $('c3'); let renderer; try { renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, preserveDrawingBuffer: true }); } catch (e) { cv.hidden = true; return false; }
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, SMALL ? 1.5 : 2)); renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(), pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.85;
  const bc = document.createElement('canvas'); bc.width = 4; bc.height = 256; const bx = bc.getContext('2d'), bg = bx.createLinearGradient(0, 0, 0, 256); bg.addColorStop(0, '#2F3339'); bg.addColorStop(0.6, '#1F2125'); bg.addColorStop(1, '#16171A'); bx.fillStyle = bg; bx.fillRect(0, 0, 4, 256);
  const bt = new THREE.CanvasTexture(bc); bt.colorSpace = THREE.SRGBColorSpace; scene.background = bt;
  const camera = new THREE.PerspectiveCamera(34, 2, 0.02, 100), controls = new OrbitControls(camera, cv); controls.enableDamping = true; controls.enablePan = false; controls.maxPolarAngle = Math.PI * 0.52;
  cv.addEventListener('wheel', e => { if (!e.ctrlKey && !e.metaKey) e.stopImmediatePropagation(); }, { capture: true });
  scene.add(new THREE.HemisphereLight(0xCFE0F5, 0x1A1712, 0.55));
  const key = new THREE.DirectionalLight(0xFFF4E6, 2.2); key.position.set(-3, 6, 4); key.castShadow = true; key.shadow.mapSize.set(SMALL ? 1024 : 2048, SMALL ? 1024 : 2048); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02;
  const kc = key.shadow.camera; kc.left = -4; kc.right = 4; kc.top = 4; kc.bottom = -4; kc.near = 0.5; kc.far = 20; scene.add(key);
  const rim = new THREE.DirectionalLight(0x8FB8FF, 0.9); rim.position.set(4, 3, -4); scene.add(rim);
  const fill = new THREE.DirectionalLight(0xFFFFFF, 0.6); fill.position.set(1, 2, 6); scene.add(fill);
  const fc = document.createElement('canvas'); fc.width = fc.height = 512; const fx = fc.getContext('2d'), fg = fx.createRadialGradient(256, 256, 0, 256, 256, 256); fg.addColorStop(0, '#3B4047'); fg.addColorStop(0.5, '#282B30'); fg.addColorStop(1, '#16171A'); fx.fillStyle = fg; fx.fillRect(0, 0, 512, 512);
  fx.strokeStyle = 'rgba(160,190,230,.05)'; for (let i = 0; i <= 512; i += 8) { fx.beginPath(); fx.moveTo(i, 0); fx.lineTo(i, 512); fx.stroke(); fx.beginPath(); fx.moveTo(0, i); fx.lineTo(512, i); fx.stroke(); }
  const ft = new THREE.CanvasTexture(fc); ft.colorSpace = THREE.SRGBColorSpace;
  const floor = new THREE.Mesh(new THREE.CircleGeometry(16, 64), new THREE.MeshStandardMaterial({ map: ft, roughness: 0.7, metalness: 0.15 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  G = { renderer, scene, camera, controls, cv, floor, stack: null, rig: null, mode: '', key: '', t: 0, last: 0, cracks: '', broken: false, gap: 0 };
  new ResizeObserver(size).observe(cv.parentNode); size();
  new IntersectionObserver(e => { visible = e[0].isIntersecting; }).observe(cv);
  requestAnimationFrame(loop); return true;
}
function size() { if (!G) return; const w = G.cv.parentNode.clientWidth, h = Math.round(w < 700 ? w * 0.9 : Math.min(560, w * 0.52)); if (!w) return; G.cv.style.height = h + 'px'; G.renderer.setSize(w, h, false); G.camera.aspect = w / h; G.camera.updateProjectionMatrix(); fitView(true); }

/* ---------- exploded ply stack ---------- */
function buildStack(V) {
  if (G.stack) { G.scene.remove(G.stack); G.stack.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) [].concat(o.material).forEach(m => { if (m.map) m.map.dispose(); m.dispose(); }); }); }
  const grp = new THREE.Group(), n = V.P.plies.length, kind = V.P.mats[0].kind || 'carbon', th = 0.03, gap = clamp(1.5 / n, 0.03, 0.14), W = 2.4, D = 1.2, step = clamp(1.1 / n, 0.03, 0.16);
  const plies = [];
  V.P.plies.forEach((a, k) => {
    const y = (n - 1 - k) * (th + gap), side = new THREE.MeshStandardMaterial({ color: 0x3a4250, roughness: 0.6, metalness: 0.1, emissive: 0x000000 });
    const top = new THREE.MeshPhysicalMaterial({ map: plyTex(kind, a, 3, 1.5), roughness: kind === 'carbon' ? 0.32 : 0.45, metalness: kind === 'carbon' ? 0.25 : 0, clearcoat: 0.6, clearcoatRoughness: 0.25, transparent: kind === 'glass', opacity: kind === 'glass' ? 0.9 : 1 });
    const bot = new THREE.MeshStandardMaterial({ color: 0x20262e, roughness: 0.7 });
    const off = k * step, m = new THREE.Mesh(new THREE.BoxGeometry(W, th, D), [side, side, top, bot, side, side]); m.position.set(-off * 0.6, y, off); m.castShadow = true; m.receiveShadow = true; grp.add(m);
    const ck = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })); ck.rotation.x = -Math.PI / 2; ck.position.set(-off * 0.6, y + th / 2 + 0.001, off); grp.add(ck);
    const lb = label(`Ply ${k + 1}`, `${a > 0 ? '+' : ''}${a}°`), ls = clamp((th + gap) / 0.19, 0.45, 1); lb.scale.set(0.64 * ls, 0.16 * ls, 1); lb.position.set(W / 2 + 0.1 + 0.34 * ls - k * step * 0.6, y, D / 2 + k * step); grp.add(lb);
    plies.push({ m, side, top, ck, lb, y, a });
  });
  /* load arrows along x */
  const arrows = new THREE.Group(); grp.add(arrows);
  const top = (n - 1) * (th + gap), mid = top / 2;
  grp.position.y = -mid + 0.9; G.scene.add(grp); G.floor.position.y = -mid + 0.9 - 0.35;
  G.stack = grp; G.stackP = { plies, arrows, W, D, mid, top, cx: -(n - 1) * step * 0.3, cz: (n - 1) * step / 2 };
  setArrows(V);
}
function setArrows(V) {
  const A = G.stackP.arrows; A.clear(); const t = V.S.load, W = G.stackP.W, y = G.stackP.mid, col = 0xF5A623;
  const arr = (o, d, len) => { const a = new THREE.ArrowHelper(d.clone().normalize(), o, len, col, len * 0.3, len * 0.18); A.add(a); };
  if (t === 'tension' || t === 'compression' || t === 'vessel') { const s = t === 'compression' ? -1 : 1; [-1, 1].forEach(e => [-0.3, 0, 0.3].forEach(z => arr(new THREE.Vector3(e * (W / 2 + (s > 0 ? 0.05 : 0.45)), y, z), new THREE.Vector3(e * s, 0, 0), 0.4))); }
  if (t === 'vessel') [-1, 1].forEach(e => [-0.6, 0, 0.6].forEach(x => arr(new THREE.Vector3(x, y, e * (G.stackP.D / 2 + 0.05)), new THREE.Vector3(0, 0, e), 0.5)));
  if (t === 'shear') { arr(new THREE.Vector3(-0.9, y, -G.stackP.D / 2 - 0.12), new THREE.Vector3(1, 0, 0), 1.8); arr(new THREE.Vector3(0.9, y, G.stackP.D / 2 + 0.12), new THREE.Vector3(-1, 0, 0), 1.8); }
  if (t === 'bending') [-1, 1].forEach(e => { const c = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.018, 8, 40, Math.PI * 1.4), new THREE.MeshBasicMaterial({ color: col })); c.position.set(e * (W / 2 + 0.25), y, 0); c.rotation.y = 0; c.rotation.z = e > 0 ? -0.6 : Math.PI - 0.8; A.add(c); });
}
function updateStack(V) {
  const ev = V.P.prog.events, lam = V.lam;
  G.stackP.plies.forEach((p, k) => {
    const pp = V.R ? V.R.plies[k] : null, fi = pp ? 1 / Math.max(1e-6, Math.min(pp[0].R, pp[1].R)) : 0, hit = ev.filter(e => e.ply === k && e.load <= lam + 1e-9), broke = hit.some(e => e.mode === 'fibre');
    p.side.color.copy(heat(fi)).multiplyScalar(0.55); p.side.emissive.copy(heat(fi)).multiplyScalar(0.35 + 0.4 * clamp(fi, 0, 1));
    const crackedNow = hit.length > 0, key = crackedNow ? (broke ? 'b' : 'c') : '';
    if (p.ckKey !== key) { p.ckKey = key; if (p.ck.material.map) p.ck.material.map.dispose(); p.ck.material.map = key ? crackTex([p.a], broke ? 26 : 14, broke) : null; p.ck.material.opacity = key ? 1 : 0; p.ck.material.needsUpdate = true; }
    p.m.position.y = p.y + (broke ? 0.03 : 0); p.top.emissive = p.top.emissive || new THREE.Color(); p.top.emissive.setRGB(broke ? 0.35 : 0, 0, 0);
  });
}

/* ---------- universal testing machine with a tabbed coupon ---------- */
function buildRig(V) {
  if (G.rig) { G.scene.remove(G.rig.grp); G.rig.grp.traverse(o => { if (o.geometry) o.geometry.dispose(); }); }
  const grp = new THREE.Group(), kind = V.P.mats[0].kind || 'carbon', bend = V.S.load === 'bending';
  const paint = new THREE.MeshPhysicalMaterial({ color: 0x464B53, roughness: 0.4, metalness: 0.2, clearcoat: 0.6 }), chrome = new THREE.MeshPhysicalMaterial({ color: 0xDDE3EA, roughness: 0.12, metalness: 1 });
  const steel = new THREE.MeshStandardMaterial({ color: 0x8C949C, roughness: 0.35, metalness: 0.9 }), dark = new THREE.MeshStandardMaterial({ color: 0x23282F, roughness: 0.6, metalness: 0.4 });
  const tabM = new THREE.MeshStandardMaterial({ color: 0x9FB89A, roughness: 0.55 });
  const faceTex = plyTex(kind, V.P.plies[0], 0.6, 6), coupM = new THREE.MeshPhysicalMaterial({ map: faceTex, roughness: kind === 'carbon' ? 0.3 : 0.45, metalness: kind === 'carbon' ? 0.25 : 0, clearcoat: 0.7, clearcoatRoughness: 0.2, emissive: 0x000000 });
  const edgeM = new THREE.MeshStandardMaterial({ color: 0x2A3038, roughness: 0.6, emissive: 0x000000 }), mats = [edgeM, edgeM, edgeM, edgeM, coupM, coupM];
  const crackM = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
  const box = (w, h, d, m, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; grp.add(o); return o; };
  const R = { grp, coupM, edgeM, bend, halves: [], upper: new THREE.Group(), cracks: [] };
  if (!bend) {
    const L = 2.5, Wd = 0.25, T = Math.max(0.03, V.P.L.h * 0.025), y0 = 0.9;
    box(3.2, 0.36, 1.3, paint, 0, 0.18, 0); box(3.2, 0.12, 1.3, dark, 0, 0.42, 0);
    [-1.3, 1.3].forEach(x => { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 5.0, 28), chrome); c.position.set(x, 2.9, 0); c.castShadow = true; grp.add(c); });
    box(0.7, 0.42, 0.5, steel, 0, y0 - 0.05, 0); box(0.24, 0.4, 0.42, dark, 0, y0 + 0.36, 0);
    /* coupon: two halves meeting at mid-length, glass tabs at the ends */
    const half = (s) => { const g = new THREE.Group(); const m = new THREE.Mesh(new THREE.BoxGeometry(Wd, L / 2, T), mats); m.position.y = s * L / 4; m.castShadow = true; g.add(m);
      const tb = new THREE.Mesh(new THREE.BoxGeometry(Wd * 1.02, 0.5, T * 2.6), tabM); tb.position.y = s * (L / 2 - 0.25); g.add(tb);
      const ck = new THREE.Mesh(new THREE.PlaneGeometry(Wd, L / 2), crackM); ck.position.set(0, s * L / 4, T / 2 + 0.002); g.add(ck);
      return { g, m, ck }; };
    const lo = half(-1), hi = half(1); lo.g.position.y = y0 + 0.36 + L / 2 - 0.25; hi.g.position.y = lo.g.position.y; grp.add(lo.g); R.upper.add(hi.g); R.halves = [lo, hi]; R.cracks = [lo.ck, hi.ck];
    const yTop = lo.g.position.y + L / 2 - 0.25 + 0.04;
    const ug = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.4, 0.42), dark); ug.position.set(0, yTop + 0.2, 0); ug.castShadow = true; R.upper.add(ug);
    const ub = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.42, 0.5), steel); ub.position.set(0, yTop + 0.6, 0); ub.castShadow = true; R.upper.add(ub);
    const lc = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.22, 32), chrome); lc.position.set(0, yTop + 0.92, 0); R.upper.add(lc);
    const ch = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.34, 0.6), paint); ch.position.set(0, yTop + 1.2, 0); ch.castShadow = true; R.upper.add(ch);
    [-1.3, 1.3].forEach(x => { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.36, 24), steel); b.position.set(x, yTop + 1.2, 0); R.upper.add(b); });
    grp.add(R.upper); R.L = L; R.T = T; R.mid = lo.g.position.y; R.yTop = yTop;
    /* serrated jaw lines on the grips */
    [y0 + 0.36, yTop + 0.2].forEach(y => { for (let k = -3; k <= 3; k++) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.245, 0.006, 0.43), steel); l.position.set(0, y + k * 0.05, 0); (y > y0 + 1 ? R.upper : grp).add(l); } });
    R.center = new THREE.Vector3(0, R.mid + 0.3, 0); R.size = 4.4;
  } else {
    /* four-point bend: coupon on two support rollers on pedestals, loaded by two noses from the crosshead */
    const L = 2.4, Wd = 0.3, T = Math.max(0.04, V.P.L.h * 0.03), yS = 1.0;
    box(3.0, 0.24, 1.0, paint, 0, 0.12, 0);
    [-0.95, 0.95].forEach(x => { box(0.18, yS - 0.36, 0.5, steel, x, 0.24 + (yS - 0.36) / 2, 0); const r = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.5, 24), chrome); r.rotation.x = Math.PI / 2; r.position.set(x, yS - 0.06, 0); r.castShadow = true; grp.add(r); });
    const segs = 60, geo = new THREE.BoxGeometry(L, T, Wd, segs, 1, 1), m = new THREE.Mesh(geo, mats); m.position.y = yS + T / 2; m.castShadow = true; grp.add(m);
    R.beam = m; R.base = geo.attributes.position.array.slice(); R.L = L; R.T = T;
    [-0.35, 0.35].forEach(x => { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.5, 24), chrome); r.rotation.x = Math.PI / 2; r.position.set(x, yS + T + 0.06, 0); r.castShadow = true; R.upper.add(r);
      const a = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.16, 0.5), steel); a.position.set(x, yS + T + 0.18, 0); R.upper.add(a); });
    const nb = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.16, 0.5), steel); nb.position.set(0, yS + T + 0.32, 0); nb.castShadow = true; R.upper.add(nb);
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.6, 24), chrome); rod.position.set(0, yS + T + 0.7, 0); R.upper.add(rod);
    const lc = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.22, 32), dark); lc.position.set(0, yS + T + 1.05, 0); R.upper.add(lc);
    grp.add(R.upper); R.center = new THREE.Vector3(0, yS + 0.15, 0); R.size = 2.9;
  }
  G.scene.add(grp); G.rig = R; G.floor.position.y = 0;
}
function updateRig(V) {
  const R = G.rig, fr = V.frac, ev = V.P.prog.events, lam = V.lam, fin = V.P.prog.final, broke = fin && fin.mode === 'fibre' && lam >= fin.load - 1e-9;
  const kk = clamp(fr, 0, 1), hc = heat(broke ? 1 : kk);
  R.coupM.emissive.copy(hc).multiplyScalar(0.05 + 0.16 * kk); R.edgeM.emissive.copy(hc).multiplyScalar(0.45);
  const cracked = ev.filter(e => e.load <= lam + 1e-9 && e.mode !== 'fibre'), ckKey = cracked.map(e => e.ply).join(',') + (broke ? 'b' : '');
  if (G.cracks !== ckKey && R.cracks.length) { G.cracks = ckKey; R.cracks.forEach(c => { if (c.material.map) c.material.map.dispose(); }); const tex = ckKey ? crackTex(cracked.map(e => e.angle), 10 + cracked.length * 4, broke) : null; R.cracks[0].material.map = tex; R.cracks[0].material.opacity = tex ? 0.85 : 0; R.cracks[0].material.needsUpdate = true; }
  if (!R.bend) {
    R.target = couponStretch(V);
    if (broke && !G.broken) { G.broken = true; addBroom(R); } else if (!broke && G.broken) { G.broken = false; if (R.broom) { R.broom.forEach(b => b.parent.remove(b)); R.broom = null; } }
  } else {
    /* bend the beam: an exaggerated deflected shape, zero at the supports, overhangs lifting */
    const wmax = 0.12 * clamp(fr, 0, 1.05) * (broke ? 1.35 : 1), pos = R.beam.geometry.attributes.position, b = R.base;
    for (let i = 0; i < pos.count; i++) { const x = b[i * 3]; pos.setY(i, b[i * 3 + 1] - wmax * (1 - (x / 0.95) * (x / 0.95))); }
    pos.needsUpdate = true; R.beam.geometry.computeVertexNormals(); R.upper.position.y = -wmax * (1 - 0.35 * 0.35 / (0.95 * 0.95));
  }
}
function couponStretch(V) {          /* exaggerated stretch of the gauge length, and the extra opening once it breaks */
  const fin = V.P.prog.final, broke = fin && fin.mode === 'fibre' && V.lam >= fin.load - 1e-9, lamS = broke ? fin.load : V.lam;
  const e = Math.abs((V.R ? (V.R.e0[0] || V.R.e0[1] || V.R.e0[2]) : 0) * (V.lam > 0 ? lamS / V.lam : 0));
  return { s: clamp(e * 10, 0, 0.16), open: broke ? 0.24 : 0 };
}
function applyStretch(R, s, open) {
  const L = R.L, [lo, hi] = R.halves;
  [lo, hi].forEach((h, i) => { const sg = i ? 1 : -1; h.m.scale.y = 1 + s; h.m.position.y = sg * (L / 2 - L / 4 * (1 + s)); h.ck.scale.y = 1 + s; h.ck.position.y = h.m.position.y; });
  R.upper.position.y = s * L + open;
}
function addBroom(R) {
  const mat = new THREE.LineBasicMaterial({ color: 0xBFC6CE }), list = [];
  R.halves.forEach((h, i) => { const pts = [], s = i ? -1 : 1, y = 0; for (let k = 0; k < 70; k++) { const x = (Math.random() - 0.5) * 0.24, z = (Math.random() - 0.5) * R.T, l = 0.02 + Math.random() * 0.09; pts.push(new THREE.Vector3(x, y, z), new THREE.Vector3(x + (Math.random() - 0.5) * 0.03, y + s * l, z)); }
    const ls = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), mat); ls.position.y = i ? -0.001 : 0.001; h.g.add(ls); list.push(ls); });
  R.broom = list;
}

/* ---------- view ---------- */
function fitView(keep) {
  const V = window.CompView; if (!V || !G) return; const mode = V.S.view; if (mode === 'stack' ? !G.stack : !G.rig) return;
  const tgt = mode === 'stack' ? new THREE.Vector3(0.25 + G.stackP.cx, G.stack.position.y + G.stackP.mid, G.stackP.cz) : G.rig.center.clone();
  const size = mode === 'stack' ? 3.4 : G.rig.size, dir = mode === 'stack' ? new THREE.Vector3(0.75, 0.75, 1.15).normalize() : (G.rig && G.rig.bend ? new THREE.Vector3(0.4, 0.45, 1).normalize() : new THREE.Vector3(0.42, 0.16, 1).normalize());
  const asp = G.camera.aspect, dist = size / (2 * Math.tan(G.camera.fov * Math.PI / 360)) / Math.min(1, asp * 0.9) * (mode === 'stack' ? 1 : 0.9);
  G.controls.target.copy(tgt); G.camera.position.copy(tgt).add(dir.multiplyScalar(dist)); G.controls.minDistance = dist * 0.4; G.controls.maxDistance = dist * 2.4; G.controls.update();
}
function update() {
  const V = window.CompView; if (!V || !G) return;
  const lk = V.P.key + V.S.view + V.S.load;
  if (lk !== G.key) {
    const rigType = V.S.view + (V.S.load === 'bending' ? 'b' : ''), modeChanged = G.mode !== rigType; G.key = lk; G.mode = rigType; G.cracks = ''; G.broken = false; G.st = G.op = 0;
    if (V.S.view === 'stack') { if (G.rig) G.rig.grp.visible = false; buildStack(V); G.stack.visible = true; }
    else { if (G.stack) G.stack.visible = false; buildRig(V); G.rig.grp.visible = true; }
    if (modeChanged || !G.fitted) { fitView(); G.fitted = true; }
  }
  if (V.S.view === 'stack') updateStack(V); else updateRig(V);
  $('leg').hidden = false;
}
function loop(ts) {
  requestAnimationFrame(loop); if (!G || !visible || document.hidden) return;
  const V = window.CompView; if (V && V.S.view === 'coupon' && G.rig && !G.rig.bend && G.rig.target) { const T = G.rig.target, k = RM ? 1 : 0.18; G.st = (G.st || 0) + (T.s - (G.st || 0)) * k; G.op = (G.op || 0) + (T.open - (G.op || 0)) * k; applyStretch(G.rig, G.st, G.op); }
  G.controls.update(); G.renderer.render(G.scene, G.camera);
}
function start() {
  if (G) return; if (!init()) return;
  update(); addEventListener('comp-change', update); addEventListener('comp-view', () => { G.key = ''; update(); });
  window.Comp3D = { snapshot() { G.renderer.render(G.scene, G.camera); return G.cv.toDataURL('image/jpeg', 0.88); } };
}
if (window.CompView) start(); else addEventListener('comp-change', start, { once: true });
