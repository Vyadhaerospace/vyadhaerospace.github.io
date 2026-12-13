import * as THREE from './three.module.min.js';

const canvas = document.getElementById('hero3d');
const hero = document.getElementById('top');
const svg = document.getElementById('callouts');
const labelsEl = document.getElementById('labels');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
} catch (e) { hero.classList.add('no-webgl'); throw e; }
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, innerWidth < 761 ? 1.25 : 1.5));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.localClippingEnabled = true;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 200);

/* ---------- lights ---------- */
scene.add(new THREE.HemisphereLight(0xbfd4ff, 0x0b0d12, 0.35));
const key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(-6, 8, 10); scene.add(key);
const rim = new THREE.DirectionalLight(0x9cc8ff, 2.6); rim.position.set(8, 4, -8); scene.add(rim);
const rim2 = new THREE.DirectionalLight(0xffffff, 0.8); rim2.position.set(-8, -2, -6); scene.add(rim2);
const fireLight = new THREE.PointLight(0xff8a3d, 18, 9, 2); scene.add(fireLight);

/* ---------- vehicle ---------- */
const V = (x, y) => new THREE.Vector2(x, y);
const rig = new THREE.Group();     // tilt + placement (does not spin)
const spin = new THREE.Group();    // spins about the vehicle axis
rig.add(spin); scene.add(rig);

const scanPlane = new THREE.Plane(new THREE.Vector3(0, -1, 0), -100);
const clip = [scanPlane];

const white = new THREE.MeshStandardMaterial({ color: 0xe6e9ee, metalness: 0.25, roughness: 0.42, clippingPlanes: clip });
const dark = new THREE.MeshStandardMaterial({ color: 0x1b1f26, metalness: 0.6, roughness: 0.35, clippingPlanes: clip });
const metal = new THREE.MeshStandardMaterial({ color: 0x5b6270, metalness: 0.9, roughness: 0.28, clippingPlanes: clip, side: THREE.DoubleSide });

const MARK = 'M220.62 62.88 L133.25 125.38 L161.62 154.38 L171.25 155.25 L177.00 150.00Z M218.38 55.62 L124.88 84.12 L81.25 76.12 L111.75 104.88 L136.88 109.12Z M45.25 40.75 L64.75 59.00 L124.12 73.00 L216.75 47.88 L231.12 41.75 L227.62 40.25Z';
function bodyTex(label) {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 1024; const g = c.getContext('2d');
  g.fillStyle = '#eceef1'; g.fillRect(0, 0, 2048, 1024);
  g.strokeStyle = 'rgba(60,70,85,.18)'; g.lineWidth = 2;
  for (let x = 0; x < 2048; x += 256) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 1024); g.stroke(); }
  for (let y = 128; y < 1024; y += 256) { g.beginPath(); g.moveTo(0, y); g.lineTo(2048, y); g.stroke(); }
  if (label) {
    // brand mark above the lettering
    const mk = new Path2D(MARK); g.save(); g.translate(1024 - 40, 120); g.rotate(-Math.PI / 2); g.scale(0.62, 0.62); g.translate(-138, -98); g.fillStyle = '#18344D'; g.fill(mk, 'evenodd'); g.restore();
    g.save(); g.translate(1024 - 40, 560); g.rotate(-Math.PI / 2); g.fillStyle = '#18344D';
    g.font = '600 150px Archivo, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    if (g.letterSpacing !== undefined) g.letterSpacing = '22px';
    g.fillText(label, 0, 0); g.restore();
    g.fillStyle = '#18344D'; g.fillRect(1024 + 70, 260, 10, 560);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
const stage1 = new THREE.MeshStandardMaterial({ map: bodyTex('VYADH'), metalness: 0.2, roughness: 0.45, clippingPlanes: clip });
const stage2 = new THREE.MeshStandardMaterial({ map: bodyTex(''), metalness: 0.2, roughness: 0.45, clippingPlanes: clip });

function lathe(pts, mat, seg = 96) { const m = new THREE.Mesh(new THREE.LatheGeometry(pts, seg), mat); spin.add(m); return m; }

// first stage (hybrid motor case)
lathe([V(0, 0.0), V(0.62, 0.0), V(0.62, 5.2), V(0, 5.2)], stage1);
// interstage
lathe([V(0, 5.2), V(0.62, 5.2), V(0.56, 5.65), V(0, 5.65)], dark);
// upper stage
lathe([V(0, 5.65), V(0.56, 5.65), V(0.56, 7.55), V(0, 7.55)], stage2);
// payload fairing (wider, ogive nose)
const fair = [V(0, 7.55), V(0.56, 7.55), V(0.66, 7.75), V(0.66, 8.95)];
for (let i = 1; i <= 24; i++) { const t = i / 24, y = 8.95 + t * 1.55, r = 0.66 * Math.sqrt(Math.max(0, 1 - t * t)) * (1 - 0.08 * t); fair.push(V(Math.max(r, 0.0001), y)); }
fair.push(V(0, 10.5));
lathe(fair, white);
// stage bands
[[0.25, 0.628], [2.6, 0.628], [4.95, 0.628], [7.3, 0.568], [7.72, 0.668]].forEach(([y, r]) => {
  const b = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.09, 96, 1, true), dark); b.position.y = y; spin.add(b);
});
// nozzle bell
const bell = [];
for (let i = 0; i <= 20; i++) { const t = i / 20; bell.push(V(0.28 + 0.27 * Math.pow(t, 0.7), -t * 0.95)); }
lathe(bell, metal);
lathe([V(0, 0), V(0.34, 0), V(0.3, -0.06), V(0, -0.06)], dark);
// strap-on boosters
const boosterPts = [V(0, 0.15), V(0.24, 0.15), V(0.24, 3.0)];
for (let i = 1; i <= 12; i++) { const t = i / 12; boosterPts.push(V(Math.max(0.24 * Math.sqrt(1 - t * t), 0.001), 3.0 + t * 0.75)); }
boosterPts.push(V(0, 3.75));
const bGeo = new THREE.LatheGeometry(boosterPts, 48);
const bBell = []; for (let i = 0; i <= 10; i++) { const t = i / 10; bBell.push(V(0.12 + 0.1 * Math.pow(t, 0.7), 0.15 - t * 0.38)); }
const bBellGeo = new THREE.LatheGeometry(bBell, 32);
const boosters = [];
for (let k = 0; k < 4; k++) {
  const a = k * Math.PI / 2 + Math.PI / 4, g = new THREE.Group();
  g.add(new THREE.Mesh(bGeo, white)); g.add(new THREE.Mesh(bBellGeo, metal));
  const strut = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, 0.06), dark); strut.position.set(-0.2, 2.6, 0); g.add(strut);
  const strut2 = strut.clone(); strut2.position.y = 0.6; g.add(strut2);
  g.position.set(0.86 * Math.cos(a), 0, -0.86 * Math.sin(a)); g.rotation.y = a; spin.add(g); boosters.push(g);
}
// CFD surface mesh overlay
const meshPts = [V(0.63, -0.02), V(0.63, 5.2), V(0.57, 5.65), V(0.57, 7.55), V(0.67, 7.75), V(0.67, 8.95)];
for (let i = 1; i <= 10; i++) { const t = i / 10; meshPts.push(V(Math.max(0.67 * Math.sqrt(1 - t * t) * (1 - 0.08 * t), 0.001), 8.95 + t * 1.55)); }
const wire = new THREE.LineSegments(new THREE.WireframeGeometry(new THREE.LatheGeometry(meshPts, 36)),
  new THREE.LineBasicMaterial({ color: 0x9fd2ff, transparent: true, opacity: 0.0, depthWrite: false }));
spin.add(wire);
// scan ring
const ring = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.012, 8, 128), new THREE.MeshBasicMaterial({ color: 0xbfe6ff, transparent: true, opacity: 0 }));
ring.rotation.x = Math.PI / 2; rig.add(ring);

/* ---------- exhaust ---------- */
function glowTex(inner, outer) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, inner); gr.addColorStop(0.35, outer); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const N = innerWidth < 761 ? 1300 : 2400;
const pGeo = new THREE.BufferGeometry();
const pos = new Float32Array(N * 3), col = new Float32Array(N * 3), life = new Float32Array(N), vel = new Float32Array(N * 3);
pGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
pGeo.setAttribute('color', new THREE.BufferAttribute(col, 3));
const pMat = new THREE.PointsMaterial({ size: 0.26, map: glowTex('rgba(255,255,255,1)', 'rgba(255,190,120,.5)'), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true });
const plume = new THREE.Points(pGeo, pMat); rig.add(plume);
function respawn(i, pre) {
  const a = Math.random() * Math.PI * 2, r = Math.random() * 0.42;
  pos[i * 3] = Math.cos(a) * r; pos[i * 3 + 1] = -0.95; pos[i * 3 + 2] = Math.sin(a) * r;
  vel[i * 3] = Math.cos(a) * r * 0.5; vel[i * 3 + 1] = -(9 + Math.random() * 5); vel[i * 3 + 2] = Math.sin(a) * r * 0.5;
  life[i] = pre ? Math.random() : 0;
  if (pre) { for (let k = 0; k < 3; k++) pos[i * 3 + k] += vel[i * 3 + k] * life[i] * 0.45; }
}
for (let i = 0; i < N; i++) respawn(i, true);
const hot = new THREE.Color(0xfff6e8), mid = new THREE.Color(0xffb15c), cool = new THREE.Color(0x5a2410), tmp = new THREE.Color();
// plume envelope (shader cone)
const coneGeo = new THREE.CylinderGeometry(0.5, 1.5, 9, 64, 32, true); coneGeo.translate(0, -4.5 - 0.95, 0);
const coneMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  uniforms: { uT: { value: 0 }, uI: { value: 0 } },
  vertexShader: `varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main(){ vUv=uv; vec4 mv=modelViewMatrix*vec4(position,1.); vN=normalize(normalMatrix*normal); vV=normalize(-mv.xyz); gl_Position=projectionMatrix*mv; }`,
  fragmentShader: `uniform float uT; uniform float uI; varying vec2 vUv; varying vec3 vN; varying vec3 vV;
    float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
    float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
    void main(){ float y=vUv.y; float along=pow(y,1.6); float rim=pow(abs(dot(vN,vV)),1.8);
      float flick=n(vec2(vUv.x*12.,y*6.+uT*9.))*0.6+0.4; float cells=0.75+0.25*sin(y*38.-uT*2.);
      vec3 c=mix(vec3(1.0,0.42,0.12),vec3(1.0,0.93,0.8),pow(y,3.));
      float a=along*rim*flick*cells*uI*1.25; gl_FragColor=vec4(c*a,a); }`
});
const cone = new THREE.Mesh(coneGeo, coneMat); rig.add(cone);
const bConeGeo = new THREE.CylinderGeometry(0.2, 0.6, 4.2, 32, 16, true); bConeGeo.translate(0, -2.1 - 0.23, 0);
boosters.forEach(b => { const m = new THREE.Mesh(bConeGeo, coneMat); b.add(m);
  const gl = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex('rgba(255,250,240,1)', 'rgba(255,150,70,.55)'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  gl.position.y = -0.4; gl.scale.set(0.7, 0.9, 1); b.add(gl); b.userData.glow = gl; });
// shock diamonds + core glow
const diamonds = [];
const dTex = glowTex('rgba(255,255,255,1)', 'rgba(190,225,255,.5)');
for (let i = 0; i < 5; i++) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  s.position.y = -1.35 - i * 0.78; const sc = 0.95 - i * 0.12; s.scale.set(sc, sc * 1.25, 1); rig.add(s); diamonds.push(s);
}
const core = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex('rgba(255,250,240,1)', 'rgba(255,140,60,.6)'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
core.position.y = -1.1; core.scale.set(1.6, 1.6, 1); rig.add(core);

/* ---------- stars ---------- */
const sN = innerWidth < 761 ? 380 : 700, sPos = new Float32Array(sN * 3);
for (let i = 0; i < sN; i++) { sPos[i * 3] = (Math.random() - 0.5) * 120; sPos[i * 3 + 1] = (Math.random() - 0.5) * 70; sPos[i * 3 + 2] = -30 - Math.random() * 40; }
const sGeo = new THREE.BufferGeometry(); sGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
const stars = new THREE.Points(sGeo, new THREE.PointsMaterial({ size: 0.12, color: 0x9fb2c9, transparent: true, opacity: 0.55, depthWrite: false }));
scene.add(stars);

/* ---------- callouts ---------- */
const CALL = [
  { t: 'Payload fairing', s: 'Aerodynamic loads and heating', y: 8.6, r: 0.66 },
  { t: 'Upper stage', s: 'Vacuum nozzle performance', y: 6.6, r: 0.56 },
  { t: 'Interstage', s: 'Stage separation flow', y: 5.42, r: 0.6 },
  { t: 'Hybrid rocket motor', s: 'Combustion stability and DDT risk', y: 3.2, r: 0.62 },
  { t: 'Nozzle and plume', s: 'Shock-cell structure', y: -0.6, r: 0.5 },
];
CALL.forEach(c => {
  c.line = document.createElementNS('http://www.w3.org/2000/svg', 'polyline'); svg.appendChild(c.line);
  c.dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle'); c.dot.setAttribute('r', '2.5'); svg.appendChild(c.dot);
  c.el = document.createElement('div'); c.el.className = 'callout'; c.el.innerHTML = `<b>${c.t}</b><span>${c.s}</span>`; labelsEl.appendChild(c.el);
});
const v3 = new THREE.Vector3();
function project(x, y) { v3.set(x, y, 0); rig.localToWorld(v3); v3.project(camera); return { x: (v3.x * 0.5 + 0.5) * W, y: (-v3.y * 0.5 + 0.5) * H }; }

/* ---------- layout ---------- */
let W = 1, H = 1, mobile = false;
function layout() {
  mobile = hero.clientWidth < 761;
  const stage = Math.round(Math.min(380, Math.max(280, hero.clientWidth * 0.55 + 140)));
  if (mobile) hero.style.setProperty('--stage', stage + 'px'); else hero.style.removeProperty('--stage');
  W = hero.clientWidth; H = hero.clientHeight;
  renderer.setSize(W, H, false); camera.aspect = W / H;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  const dist = 26;
  camera.position.set(0, 0, dist); camera.lookAt(0, 0, 0); camera.updateProjectionMatrix();
  const visH = 2 * dist * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), visW = visH * camera.aspect;
  const upp = visH / H; // world units per CSS pixel
  const tilt = mobile ? -0.42 : -0.36, s = mobile ? (stage * 0.8 * upp) / 10.8 : Math.min(visH / 17.5, visW / 15);
  rig.scale.setScalar(s); rig.rotation.set(0.05, 0, tilt);
  // place the vehicle's mid-point (local y = 4.2) at the target
  const target = mobile ? new THREE.Vector2((0.56 - 0.5) * visW, (0.5 - (70 + stage * 0.5) / H) * visH) : new THREE.Vector2(visW * 0.2, visH * 0.04);
  const c = new THREE.Vector3(0, 4.2 * s, 0).applyEuler(rig.rotation);
  rig.position.set(target.x - c.x, target.y - c.y, 0);
  hero.classList.toggle('mob3d', mobile);
}
addEventListener('resize', layout); layout();

/* ---------- interaction ---------- */
let mx = 0, my = 0, tx = 0, ty = 0;
hero.addEventListener('pointermove', e => { const r = hero.getBoundingClientRect(); tx = (e.clientX - r.left) / r.width - 0.5; ty = (e.clientY - r.top) / r.height - 0.5; });

/* ---------- loop ---------- */
const clock = new THREE.Clock();
let running = true, intro = reduce ? 1 : 0;
const ease = t => 1 - Math.pow(1 - t, 3);
function frame() {
  if (!running) return;
  const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime;
  intro = Math.min(1, intro + dt / 2.6);
  const e = ease(intro);

  // scan reveal (world y), bottom to top
  const base = rig.localToWorld(new THREE.Vector3(0, -1.2, 0)).y, top = rig.localToWorld(new THREE.Vector3(0, 10.8, 0)).y;
  const hY = base + (top - base) * e; scanPlane.constant = hY;
  const ringLocal = rig.worldToLocal(new THREE.Vector3(0, hY, 0)); ring.position.y = ringLocal.y;
  ring.material.opacity = intro < 1 ? 0.9 * Math.sin(Math.PI * Math.min(1, intro * 1.05)) : 0;
  wire.material.opacity = 0.05 + 0.3 * (1 - e) + 0.04 * Math.sin(t * 0.8);

  if (!reduce) spin.rotation.y += dt * 0.18;
  mx += (tx - mx) * 0.04; my += (ty - my) * 0.04;
  camera.position.x = mx * 2.2; camera.position.y = -my * 1.4; camera.lookAt(0, 0, 0);
  stars.position.x = -mx * 1.5; stars.position.y = my * 1;

  // exhaust
  const ig = Math.min(1, Math.max(0, (intro - 0.15) / 0.4));
  for (let i = 0; i < N; i++) {
    life[i] += dt * (1.4 + (i % 7) * 0.08);
    if (life[i] >= 1) respawn(i, false);
    const k = life[i];
    pos[i * 3] += vel[i * 3] * dt * (1 + k * 2); pos[i * 3 + 1] += vel[i * 3 + 1] * dt * 0.45; pos[i * 3 + 2] += vel[i * 3 + 2] * dt * (1 + k * 2);
    if (k < 0.25) tmp.copy(hot).lerp(mid, k / 0.25); else tmp.copy(mid).lerp(cool, Math.min(1, (k - 0.25) / 0.75));
    const fade = (1 - k) * (1 - k) * ig * 0.55; col[i * 3] = tmp.r * fade; col[i * 3 + 1] = tmp.g * fade; col[i * 3 + 2] = tmp.b * fade;
  }
  pGeo.attributes.position.needsUpdate = true; pGeo.attributes.color.needsUpdate = true;
  diamonds.forEach((d, i) => { d.material.opacity = ig * (0.75 - i * 0.12) * (0.82 + 0.18 * Math.sin(t * 22 + i * 1.7)); });
  core.material.opacity = ig * (0.9 + 0.1 * Math.sin(t * 30)); boosters.forEach((b, i) => b.userData.glow.material.opacity = ig * (0.85 + 0.15 * Math.sin(t * 27 + i))); coneMat.uniforms.uT.value = t; coneMat.uniforms.uI.value = ig;
  const fl = rig.localToWorld(new THREE.Vector3(0, -1.6, 0)); fireLight.position.copy(fl); fireLight.intensity = ig * (16 + 4 * Math.sin(t * 25));

  renderer.render(scene, camera);

  // callouts follow the right-hand silhouette
  const show = !mobile && intro > 0.55;
  CALL.forEach((c, i) => {
    const a = project(c.r, c.y), lx = Math.min(W - 230, a.x + 120 + (i % 2) * 18), ly = a.y;
    const vis = show && a.y > 90 && a.y < H - 40;
    const op = vis ? Math.min(1, (intro - 0.55 - i * 0.06) / 0.2) : 0;
    c.line.setAttribute('points', `${a.x + 6},${a.y} ${a.x + 40},${ly} ${lx - 8},${ly}`);
    c.dot.setAttribute('cx', a.x + 6); c.dot.setAttribute('cy', a.y);
    c.line.style.opacity = c.dot.style.opacity = Math.max(0, op);
    c.el.style.opacity = Math.max(0, op); c.el.style.transform = `translate(${lx}px, ${ly - 18}px)`;
  });
  if (!reduce) requestAnimationFrame(frame);
}
new IntersectionObserver(es => { const v = es[0].isIntersecting; if (v && !running) { running = true; clock.getDelta(); requestAnimationFrame(frame); } else if (!v) running = false; }).observe(hero);
if (reduce) { intro = 1; spin.rotation.y = 0.6; frame(); } else requestAnimationFrame(frame);
hero.classList.add('ready3d');
window.__heroFrame = () => frame();
