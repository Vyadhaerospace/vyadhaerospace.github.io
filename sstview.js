/* Supersonic programme page: the Vyadh VSA-1 concept at 17 km above a sea of clouds, at dusk. Drag to turn, pick a view. */
import * as THREE from './three.module.min.js?v=4d8e72af';
import { OrbitControls } from './OrbitControls.js?v=d3108a6a';
import { buildSST, buildSky } from './sst3d.js?v=abddaa5e';

const canvas = document.getElementById('sst');
const stage = document.getElementById('stage');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const coarse = matchMedia('(pointer: coarse)').matches;
const lite = innerWidth < 761 || coarse;

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
} catch (e) { stage.classList.add('no-webgl'); throw e; }
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, lite ? 1.4 : 1.75));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.95;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 1200);
const VIEWS = { cruise: [8.6, 8.8, 12.6], side: [0.3, 1.6, 18.5], top: [0.6, 19, 1.2], front: [15.5, 4.2, 8.5], rear: [-12, 6.5, 10.5] };
camera.position.fromArray(VIEWS.cruise);

const sky = buildSky({ palette: 'dusk', sunAz: 2.55, lite, cloudY: -9, speed: 1.1 });
scene.add(sky.group);
scene.environment = sky.envMap(renderer);
const sunC = new THREE.Color().setRGB(...sky.palette.sun);
const sun = new THREE.DirectionalLight(sunC, 2.6); sun.position.copy(sky.sunDir).multiplyScalar(30); scene.add(sun);
scene.add(new THREE.HemisphereLight(0x9cc0ff, 0xf0d6c0, 0.35));

const sst = buildSST({ coneLen: 10, lite, trailColor: 0xffe4c8 });
const tilt = new THREE.Group(); tilt.add(sst.root); scene.add(tilt);

const controls = new OrbitControls(camera, canvas);
controls.enableZoom = false; controls.enablePan = false; controls.enableDamping = true; controls.dampingFactor = 0.08;
controls.rotateSpeed = 0.55; controls.minPolarAngle = 0.05; controls.maxPolarAngle = 1.72;
controls.autoRotate = !reduce; controls.autoRotateSpeed = 0.35;
if (coarse) { controls.enabled = false; canvas.style.touchAction = 'pan-y'; }
let idle; const pauseAuto = () => { controls.autoRotate = false; clearTimeout(idle); if (!reduce) idle = setTimeout(() => controls.autoRotate = true, 7000); };
controls.addEventListener('start', () => { pauseAuto(); stage.classList.add('used'); tween = null; });

/* ---------- camera views ---------- */
let tween = null;
function goView(name) {
  const to = new THREE.Vector3().fromArray(VIEWS[name]);
  const s0 = new THREE.Spherical().setFromVector3(camera.position), s1 = new THREE.Spherical().setFromVector3(to);
  let dth = s1.theta - s0.theta; if (dth > Math.PI) dth -= 2 * Math.PI; if (dth < -Math.PI) dth += 2 * Math.PI;
  tween = { s0, dth, s1, t0: performance.now(), d: reduce ? 1 : 1600 }; pauseAuto();
  document.querySelectorAll('[data-view]').forEach(b => b.setAttribute('aria-pressed', b.dataset.view === name ? 'true' : 'false'));
}
document.querySelectorAll('[data-view]').forEach(b => b.addEventListener('click', () => goView(b.dataset.view)));

/* ---------- toggles and Mach ---------- */
const state = { shock: 1, trails: true };
document.querySelectorAll('[data-sst]').forEach(b => {
  b.addEventListener('click', () => {
    const k = b.dataset.sst, on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', on);
    if (k === 'shock') state.shock = on ? 1 : 0;
    if (k === 'trails') { state.trails = on; sst.setTrails(on); }
  });
});
const mach = document.getElementById('mach'), mOut = document.getElementById('mOut'), aOut = document.getElementById('aOut');
function setM() {
  const M = +mach.value; sst.setMach(M);
  mOut.textContent = M.toFixed(2); aOut.textContent = (Math.asin(1 / M) * 180 / Math.PI).toFixed(1) + '°';
  mach.style.setProperty('--p', ((M - mach.min) / (mach.max - mach.min) * 100).toFixed(1) + '%');
}
mach.addEventListener('input', setM); setM();

/* ---------- size: on wide screens the aircraft sits right of the title ---------- */
function resize() {
  const r = canvas.getBoundingClientRect(), W = Math.round(r.width), H = Math.round(r.height);
  if (!W || !H) return;
  renderer.setSize(W, H, false);
  camera.aspect = W / H;
  const wide = W > 900, asp = W / H;
  if (wide) camera.setViewOffset(W, H, -W * (asp > 1.8 ? 0.22 : 0.17), -H * 0.04, W, H); else camera.clearViewOffset();
  camera.fov = wide ? (asp > 1.8 ? 33 : 29) : (asp < 0.9 ? 46 : 36);
  camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(canvas); resize();

/* ---------- loop ---------- */
let visible = true, last = performance.now(), t = 0, intro = 0, shockI = 0;
const tmp = new THREE.Spherical();
new IntersectionObserver(es => { visible = es[0].isIntersecting; if (visible) { last = performance.now(); requestAnimationFrame(frame); } }, { threshold: 0.02 }).observe(canvas);
document.addEventListener('visibilitychange', () => { if (!document.hidden && visible) { last = performance.now(); requestAnimationFrame(frame); } });

function frame(now) {
  if (!visible || document.hidden) return;
  const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
  intro = Math.min(1, intro + dt / 1.8);
  const e = 1 - Math.pow(1 - intro, 3);
  shockI += ((state.shock ? 0.75 : 0) * e - shockI) * Math.min(1, dt * 4);
  sst.setShock(shockI);
  if (tween) {
    tween.t = Math.min(1, (now - tween.t0) / tween.d); const k = tween.t < 0.5 ? 4 * tween.t ** 3 : 1 - Math.pow(-2 * tween.t + 2, 3) / 2;
    tmp.set(tween.s0.radius + (tween.s1.radius - tween.s0.radius) * k, tween.s0.phi + (tween.s1.phi - tween.s0.phi) * k, tween.s0.theta + tween.dth * k);
    camera.position.setFromSpherical(tmp); if (tween.t >= 1) tween = null;
  }
  // a gentle float, as if flying through smooth air
  tilt.position.y = reduce ? 0 : Math.sin(t * 0.7) * 0.07;
  tilt.rotation.x = 0.16 + (reduce ? 0 : Math.sin(t * 0.45) * 0.02);
  tilt.rotation.z = reduce ? 0 : Math.sin(t * 0.33) * 0.01;
  sst.update(t, reduce ? 0.6 : dt);
  if (!tween) controls.update(dt);
  camera.lookAt(0, 0, 0);
  sky.update(reduce ? 0 : t, camera);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
stage.classList.add('ready');
window.__sstFrame = () => renderer.render(scene, camera);
