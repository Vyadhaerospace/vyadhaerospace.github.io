/* Homepage hero: the Vyadh VSA-1 concept supersonic airliner at Mach 1.7, 17 km above a sea of clouds at twilight. */
import * as THREE from './three.module.min.js?v=4d8e72af';
import { buildSST, buildSky } from './sst3d.js?v=95ddefae';

const canvas = document.getElementById('hero3d');
const hero = document.getElementById('top');
const svg = document.getElementById('callouts');
const labelsEl = document.getElementById('labels');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const lite = innerWidth < 761 || matchMedia('(pointer: coarse)').matches;

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
} catch (e) { hero.classList.add('no-webgl'); throw e; }
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, lite ? 1.3 : 1.6));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 4000);

/* ---------- sky, clouds far below, and light from the low sun ---------- */
const sky = buildSky({ palette: 'twilight', sunAz: -2.2, k: 4, cloudY: -46, speed: 1.4, lite });
scene.add(sky.group);
scene.environment = sky.envMap(renderer);
const sun = new THREE.DirectionalLight(new THREE.Color().setRGB(...sky.palette.sun), 3.3); sun.position.copy(sky.sunDir).multiplyScalar(40).add(new THREE.Vector3(0, 12, 20)); scene.add(sun);
scene.add(new THREE.HemisphereLight(0x8fb4ff, 0x2a2430, 0.22));
{ const rim = new THREE.DirectionalLight(0x9fc4ff, 0.7); rim.position.copy(sky.sunDir).multiplyScalar(-40).add(new THREE.Vector3(0, 8, 0)); scene.add(rim); }

/* ---------- aircraft ---------- */
const sst = buildSST({ coneLen: 9, lite, trailColor: 0xffd9bd });
const rig = new THREE.Group(), yaw = new THREE.Group(), pitch = new THREE.Group(), roll = new THREE.Group();
rig.add(yaw); yaw.add(pitch); pitch.add(roll); roll.add(sst.root); scene.add(rig);
yaw.rotation.y = -0.5; pitch.rotation.z = 0.1; roll.rotation.x = 0.34;

/* ---------- callouts: what we analyse on this aircraft ---------- */
const A = sst.anchors;
const CALL = [
  { t: 'Low-boom nose', s: 'Sonic boom shaping', p: A.nose, dx: 10, dy: -96 },
  { t: 'Area-ruled fuselage', s: 'Wave drag at Mach 1.7', p: A.waist, dx: -60, dy: -120 },
  { t: 'Spike inlets', s: 'Shock-on-lip inlet design', p: A.inlet, dx: 30, dy: 128 },
  { t: 'Ogee delta wing', s: 'Supersonic and take-off lift', p: A.wing, dx: 250, dy: 58 },
];
CALL.forEach(c => {
  c.line = document.createElementNS('http://www.w3.org/2000/svg', 'polyline'); svg.appendChild(c.line);
  c.dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle'); c.dot.setAttribute('r', '2.5'); svg.appendChild(c.dot);
  c.el = document.createElement('div'); c.el.className = 'callout'; c.el.innerHTML = `<b>${c.t}</b><span>${c.s}</span>`; labelsEl.appendChild(c.el);
});
const v3 = new THREE.Vector3();
function project(p) { v3.copy(p); sst.root.localToWorld(v3); v3.project(camera); return { x: (v3.x * 0.5 + 0.5) * W, y: (-v3.y * 0.5 + 0.5) * H }; }

/* ---------- layout ---------- */
let W = 1, H = 1, mobile = false, base = new THREE.Vector3(), scale = 1;
function layout() {
  mobile = hero.clientWidth < 761;
  const stage = Math.round(Math.min(340, Math.max(240, hero.clientWidth * 0.5 + 110)));
  if (mobile) hero.style.setProperty('--stage', stage + 'px'); else hero.style.removeProperty('--stage');
  W = hero.clientWidth; H = hero.clientHeight;
  renderer.setSize(W, H, false); camera.aspect = W / H;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  const dist = 26;
  camera.position.set(0, 3.2, dist); camera.lookAt(0, 0, 0); camera.updateProjectionMatrix();
  const visH = 2 * dist * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), visW = visH * camera.aspect;
  scale = mobile ? Math.min(visW * 0.088, (stage / H) * visH * 0.21) : Math.min(visW * 0.052, visH * 0.085);
  rig.scale.setScalar(scale);
  base.set(mobile ? 0.02 * visW : visW * 0.2, mobile ? visH * (0.5 - (60 + stage * 0.5) / H) : visH * 0.05, 0);
  rig.position.copy(base);
  hero.classList.toggle('mob3d', mobile);
}
addEventListener('resize', layout); layout();

/* ---------- interaction ---------- */
let mx = 0, my = 0, tx = 0, ty = 0;
hero.addEventListener('pointermove', e => { const r = hero.getBoundingClientRect(); tx = (e.clientX - r.left) / r.width - 0.5; ty = (e.clientY - r.top) / r.height - 0.5; });

/* ---------- loop ---------- */
const clock = new THREE.Clock();
let running = true, intro = reduce ? 1 : 0; const t0 = performance.now();
const ease = t => 1 - Math.pow(1 - t, 3);
function frame() {
  if (!running) return;
  const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime;
  intro = reduce ? 1 : Math.min(1, (performance.now() - t0) / 2600);
  const e = ease(intro);

  // the aircraft glides in from the right and settles; the shock cone appears as it does
  rig.position.x = base.x + (1 - e) * scale * 6;
  rig.position.y = base.y + (reduce ? 0 : Math.sin(t * 0.55) * 0.12) - (1 - e) * scale * 0.8;
  if (!reduce) { roll.rotation.x = 0.34 + Math.sin(t * 0.37) * 0.035; pitch.rotation.z = 0.1 + Math.sin(t * 0.29) * 0.015; }
  sst.setShock(Math.max(0, (intro - 0.55) / 0.45) * 0.8);
  sst.update(t, reduce ? 0.6 : dt);

  mx += (tx - mx) * 0.04; my += (ty - my) * 0.04;
  camera.position.x = mx * 2.4; camera.position.y = 3.2 - my * 1.5; camera.lookAt(0, 0, 0);
  sky.update(reduce ? 0 : t, camera);
  renderer.render(scene, camera);

  // callouts (desktop only), kept clear of the headline column
  const show = !mobile && intro > 0.7;
  CALL.forEach((c, i) => {
    const a = project(c.p), lx = Math.max(W * 0.52, Math.min(W - 210, a.x + c.dx)), ly = Math.max(96, Math.min(H - 70, a.y + c.dy));
    const vis = show && a.x > 0 && a.x < W && a.y > 70 && a.y < H - 30;
    const op = vis ? Math.min(1, (intro - 0.7 - i * 0.05) / 0.15) : 0;
    c.line.setAttribute('points', `${a.x},${a.y} ${lx},${ly + 4} ${lx + 8},${ly + 4}`);
    c.dot.setAttribute('cx', a.x); c.dot.setAttribute('cy', a.y);
    c.line.style.opacity = c.dot.style.opacity = Math.max(0, op);
    c.el.style.opacity = Math.max(0, op); c.el.style.transform = `translate(${lx + 8}px, ${ly - 14}px)`;
  });
  if (!reduce) requestAnimationFrame(frame);
}
new IntersectionObserver(es => { const v = es[0].isIntersecting; if (v && !running) { running = true; clock.getDelta(); requestAnimationFrame(frame); } else if (!v) running = false; }).observe(hero);
if (reduce) { intro = 1; frame(); } else requestAnimationFrame(frame);
hero.classList.add('ready3d');
window.__heroFrame = () => frame();
