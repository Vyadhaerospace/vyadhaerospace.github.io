/* Homepage hero: the Vyadh VSA-1 concept supersonic airliner at Mach 1.7, rendered live. */
import * as THREE from './three.module.min.js';
import { buildSST, radius } from './sst3d.js';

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
renderer.toneMappingExposure = 1.08;
renderer.localClippingEnabled = true;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 400);

/* ---------- lights: low sun from the front, cool sky fill ---------- */
scene.add(new THREE.HemisphereLight(0xcfe2ff, 0x0b0d12, 0.55));
const sun = new THREE.DirectionalLight(0xfff1de, 2.6); sun.position.set(6, 9, 12); scene.add(sun);
const rim = new THREE.DirectionalLight(0x8fc2ff, 2.2); rim.position.set(-9, 3, -8); scene.add(rim);
const under = new THREE.DirectionalLight(0x6f9cd6, 0.6); under.position.set(0, -8, 4); scene.add(under);

/* ---------- aircraft ---------- */
const scanPlane = new THREE.Plane(new THREE.Vector3(1, 0, 0), 100);
const sst = buildSST({ clip: [scanPlane], trail: innerWidth < 761 ? 700 : 1500, coneLen: 9 });
const rig = new THREE.Group(), yaw = new THREE.Group(), pitch = new THREE.Group(), roll = new THREE.Group();
rig.add(yaw); yaw.add(pitch); pitch.add(roll); roll.add(sst.root); scene.add(rig);
yaw.rotation.y = -0.5; pitch.rotation.z = 0.13; roll.rotation.x = 0.3;
// scan ring that travels from nose to tail during the reveal
const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.012, 8, 96), new THREE.MeshBasicMaterial({ color: 0xbfe6ff, transparent: true, opacity: 0, depthWrite: false }));
ring.rotation.y = Math.PI / 2; sst.root.add(ring);

/* ---------- Earth's limb far below: we are at 55,000 ft ---------- */
const earthMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false,
  uniforms: { uI: { value: 0 } },
  vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vec4 mv=modelViewMatrix*vec4(position,1.); vN=normalize(normalMatrix*normal); vV=normalize(-mv.xyz); gl_Position=projectionMatrix*mv; }',
  fragmentShader: 'uniform float uI; varying vec3 vN; varying vec3 vV; void main(){ float f=1.-max(dot(vN,vV),0.); float glow=pow(f,5.)*1.6; vec3 base=vec3(0.02,0.07,0.14); vec3 air=vec3(0.28,0.62,1.0);\n' +
    ' vec3 c=base*(0.6+0.4*f)+air*glow; float a=uI*(0.92); gl_FragColor=vec4(c,a); }'
});
const earth = new THREE.Mesh(new THREE.SphereGeometry(1, 128, 64), earthMat); scene.add(earth);
const haze = new THREE.Mesh(new THREE.SphereGeometry(1.012, 128, 64), new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.BackSide, blending: THREE.AdditiveBlending, uniforms: { uI: { value: 0 } },
  vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vec4 mv=modelViewMatrix*vec4(position,1.); vN=normalize(normalMatrix*normal); vV=normalize(-mv.xyz); gl_Position=projectionMatrix*mv; }',
  fragmentShader: 'uniform float uI; varying vec3 vN; varying vec3 vV; void main(){ float f=pow(1.-abs(dot(vN,vV)),3.); gl_FragColor=vec4(vec3(0.35,0.7,1.)*f*0.9*uI,f*uI); }'
})); scene.add(haze);

/* ---------- stars ---------- */
const sN = innerWidth < 761 ? 320 : 600, sPos = new Float32Array(sN * 3);
for (let i = 0; i < sN; i++) { sPos[i * 3] = (Math.random() - 0.5) * 150; sPos[i * 3 + 1] = (Math.random() - 0.2) * 80; sPos[i * 3 + 2] = -60 - Math.random() * 40; }
const sGeo = new THREE.BufferGeometry(); sGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
const stars = new THREE.Points(sGeo, new THREE.PointsMaterial({ size: 0.16, color: 0x9fb2c9, transparent: true, opacity: 0.5, depthWrite: false }));
scene.add(stars);

/* ---------- callouts: what we analyse on this aircraft ---------- */
const A = sst.anchors;
const CALL = [
  { t: 'Low-boom nose', s: 'Sonic boom shaping', p: A.nose, dx: 10, dy: -96 },
  { t: 'Area-ruled fuselage', s: 'Wave drag at Mach 1.7', p: A.waist, dx: -60, dy: -120 },
  { t: 'Spike inlets', s: 'Shock-on-lip inlet design', p: A.inlet, dx: 30, dy: 128 },
  { t: 'Cranked delta wing', s: 'Supersonic and take-off lift', p: A.wing, dx: 250, dy: 58 },
];
CALL.forEach(c => {
  c.line = document.createElementNS('http://www.w3.org/2000/svg', 'polyline'); svg.appendChild(c.line);
  c.dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle'); c.dot.setAttribute('r', '2.5'); svg.appendChild(c.dot);
  c.el = document.createElement('div'); c.el.className = 'callout'; c.el.innerHTML = `<b>${c.t}</b><span>${c.s}</span>`; labelsEl.appendChild(c.el);
});
const v3 = new THREE.Vector3();
function project(p) { v3.copy(p); sst.root.localToWorld(v3); v3.project(camera); return { x: (v3.x * 0.5 + 0.5) * W, y: (-v3.y * 0.5 + 0.5) * H }; }

/* ---------- layout ---------- */
let W = 1, H = 1, mobile = false, base = new THREE.Vector3();
function layout() {
  mobile = hero.clientWidth < 761;
  const stage = Math.round(Math.min(340, Math.max(240, hero.clientWidth * 0.5 + 110)));
  if (mobile) hero.style.setProperty('--stage', stage + 'px'); else hero.style.removeProperty('--stage');
  W = hero.clientWidth; H = hero.clientHeight;
  renderer.setSize(W, H, false); camera.aspect = W / H;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  const dist = 26;
  camera.position.set(0, 0, dist); camera.lookAt(0, 0, 0); camera.updateProjectionMatrix();
  const visH = 2 * dist * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), visW = visH * camera.aspect;
  const s = mobile ? Math.min(visW * 0.088, (stage / H) * visH * 0.21) : Math.min(visW * 0.052, visH * 0.085);
  rig.scale.setScalar(s);
  base.set(mobile ? 0.02 * visW : visW * 0.2, mobile ? visH * (0.5 - (60 + stage * 0.5) / H) : visH * 0.05, 0);
  rig.position.copy(base);
  // Earth: a big sphere whose top edge sits low in the frame, far behind the aircraft
  const d2 = dist + 60, vH2 = 2 * d2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), R = vH2 * 3.2;
  earth.scale.setScalar(R); haze.scale.setScalar(R);
  earth.position.set(-vH2 * camera.aspect * 0.15, -vH2 * (mobile ? 0.36 : 0.44) - R, -60); haze.position.copy(earth.position);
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
const nW = new THREE.Vector3(), pW = new THREE.Vector3();
function frame() {
  if (!running) return;
  const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime;
  intro = Math.min(1, intro + dt / 2.8);
  const e = ease(intro);

  // scan reveal along the aircraft, nose to tail
  const xs = 5.3 - 10.9 * e;
  sst.root.updateMatrixWorld(true);
  nW.set(1, 0, 0).transformDirection(sst.root.matrixWorld); pW.set(xs, 0, 0); sst.root.localToWorld(pW);
  scanPlane.normal.copy(nW); scanPlane.constant = -nW.dot(pW);
  if (intro >= 1) scanPlane.constant = 1e4;
  const rr = Math.max(radius(Math.min(4.95, Math.max(-4.95, xs))), 0.05) + 0.06; ring.position.x = xs; ring.scale.setScalar(rr);
  ring.material.opacity = intro < 1 ? 0.9 * Math.sin(Math.PI * Math.min(1, intro * 1.04)) : 0;
  sst.setWire(0.04 + 0.32 * (1 - e) + 0.03 * Math.sin(t * 0.8));
  const shock = Math.min(1, Math.max(0, (intro - 0.7) / 0.3));
  sst.setShock(shock * 0.9); earthMat.uniforms.uI.value = haze.material.uniforms.uI.value = Math.min(1, intro * 1.6);
  if (intro > 0.75) sst.update(t, dt);

  // gentle flight motion and pointer parallax
  if (!reduce) { rig.position.y = base.y + Math.sin(t * 0.55) * 0.12; roll.rotation.x = 0.3 + Math.sin(t * 0.37) * 0.035; pitch.rotation.z = 0.13 + Math.sin(t * 0.29) * 0.015; }
  mx += (tx - mx) * 0.04; my += (ty - my) * 0.04;
  camera.position.x = mx * 2.4; camera.position.y = -my * 1.5; camera.lookAt(0, 0, 0);
  stars.position.x = -mx * 1.6; stars.position.y = my * 1.1;

  renderer.render(scene, camera);

  // callouts (desktop only), kept clear of the headline column
  const show = !mobile && intro > 0.62;
  CALL.forEach((c, i) => {
    const a = project(c.p), lx = Math.max(W * 0.52, Math.min(W - 210, a.x + c.dx)), ly = Math.max(96, Math.min(H - 70, a.y + c.dy));
    const vis = show && a.x > 0 && a.x < W && a.y > 70 && a.y < H - 30;
    const op = vis ? Math.min(1, (intro - 0.62 - i * 0.06) / 0.18) : 0;
    c.line.setAttribute('points', `${a.x},${a.y} ${lx},${ly + 4} ${lx + 8},${ly + 4}`);
    c.dot.setAttribute('cx', a.x); c.dot.setAttribute('cy', a.y);
    c.line.style.opacity = c.dot.style.opacity = Math.max(0, op);
    c.el.style.opacity = Math.max(0, op); c.el.style.transform = `translate(${lx + 8}px, ${ly - 14}px)`;
  });
  if (!reduce) requestAnimationFrame(frame);
}
new IntersectionObserver(es => { const v = es[0].isIntersecting; if (v && !running) { running = true; clock.getDelta(); requestAnimationFrame(frame); } else if (!v) running = false; }).observe(hero);
if (reduce) { intro = 1; sst.update(2, 0.5); frame(); } else requestAnimationFrame(frame);
hero.classList.add('ready3d');
window.__heroFrame = () => frame();
