/* Supersonic programme page: the Vyadh VSA-1 concept at 17 km above a sea of clouds, at dusk. Drag to turn, pick a view. */
import * as THREE from './three.module.min.js?v=4d8e72af';
import { OrbitControls } from './OrbitControls.js?v=d3108a6a';
import { buildSST, buildSky } from './sst3d.js?v=f8dfe008';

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
const look = new THREE.Vector3();
const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 4000);
const VIEWS = { cruise: [8.6, 8.8, 12.6], side: [0.3, 1.6, 18.5], top: [0.6, 19, 1.2], front: [15.5, 4.2, 8.5], rear: [-12, 6.5, 10.5] };
camera.position.fromArray(VIEWS.cruise);

const sky = buildSky({ palette: 'dusk', sunAz: 2.55, lite, k: 3, cloudY: -260, speed: 1.1 }); /* the cloud deck far below, as it is from 17 km */
scene.add(sky.group);
scene.environment = sky.envMap(renderer);
const sunC = new THREE.Color().setRGB(...sky.palette.sun);
const sun = new THREE.DirectionalLight(sunC, 3.3); sun.position.copy(sky.sunDir).multiplyScalar(30); scene.add(sun);
scene.add(new THREE.HemisphereLight(0x9cc0ff, 0xf0d6c0, 0.2));
{ const rim = new THREE.DirectionalLight(0x9fc4ff, 0.6); rim.position.copy(sky.sunDir).multiplyScalar(-30).add(new THREE.Vector3(0, 6, 0)); scene.add(rim); }

const sst = buildSST({ coneLen: 10, lite, trailColor: 0xffe4c8 });
const tilt = new THREE.Group(); tilt.add(sst.root); scene.add(tilt);
/* self-shadowing from the low sun on larger screens: the wing shades the nacelles, the fin and wing shade the body */
if (!lite) {
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -6.5, right: 6.5, top: 6.5, bottom: -6.5, near: 10, far: 50 }); sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; sun.shadow.radius = 3;
  sst.root.traverse(o => { if (o.isMesh && !o.material.transparent && !(o.material.isShaderMaterial)) { o.castShadow = true; o.receiveShadow = true; } });
}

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
  if (!VIEWS[name]) return;
  if (tour) endTour(true);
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
  // wide screens: the aircraft takes the same share of the width at any height, right of the title
  const big = W > 1600;
  if (wide) camera.setViewOffset(W, H, -W * (big ? 0.265 : 0.25), -H * 0.04, W, H); else camera.clearViewOffset();
  camera.fov = wide ? Math.min(50, 2 * Math.atan((big ? 0.68 : 0.6) / asp) * 180 / Math.PI) : (asp < 0.9 ? 46 : 36);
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
  if (ct) {
    const q = Math.min(1, (now - ct.t0) / ct.d), k = q < 0.5 ? 4 * q ** 3 : 1 - Math.pow(-2 * q + 2, 3) / 2;
    camera.position.lerpVectors(ct.p0, ct.p1, k);
    const r = camera.position.length(); camera.position.multiplyScalar((r + ct.lift * Math.sin(Math.PI * k)) / r);
    look.lerpVectors(ct.l0, ct.l1, k);
    if (q >= 1) { const done = ct.done; ct = null; if (done) done(); }
  }
  if (!tween && !ct && !tour) controls.update(dt);
  camera.lookAt(look);
  sky.update(reduce ? 0 : t, camera);
  renderer.render(scene, camera);
  placeMark();
  requestAnimationFrame(frame);
}
/* ---------- guided walk-around: the camera flies to each part and a card explains it ---------- */
const STOPS = [
  { a: 'cockpit', d: [0.4, 0, 0], o: [2.6, 1.0, 3.4], t: 'A long, slender nose',
    x: 'The nose tapers over almost a third of the aircraft. Spreading the pressure rise over that length makes the nose shock weaker, so less of it reaches the ground as a boom.' },
  { a: 'wing', d: [0.9, 0, -0.9], o: [1.6, 6.4, 2.6], t: 'Ogee delta wing',
    x: 'A thin, curved delta like Concorde\u2019s. Its leading edge sweeps back further than the Mach cone, which keeps wave drag low at Mach 1.7. At low speed it makes strong vortex lift for take-off and landing.',
    l: ['See the Mach cone', '#physics'] },
  { a: 'waist', d: [0, 0, 0], o: [0.6, 0.9, 5.4], t: 'A waist where the wing is thickest',
    x: 'The body narrows slightly where the wing is deepest. This is the area rule: if the total cross-section grows and shrinks smoothly from nose to tail, wave drag falls.' },
  { a: 'inlet', d: [0, 0, 0], o: [3.6, -1.0, 2.1], t: 'Four engines with spike inlets',
    x: 'Each intake has a centre spike. Its oblique shocks slow the air from Mach 1.7 to below the speed of sound before the fan, with little loss of pressure. The engines cruise without afterburners.',
    l: ['Try it in the inlet lab', 'supersonic-inlet.html'] },
  { a: 'cabin', d: [0.6, 0, 0], o: [1.2, 1.9, 4.8], t: '60 to 72 seats, two by two',
    x: 'Two seats on each side of the aisle, so every seat is by a window or the aisle. At 17 km the sky overhead is a deep, dark blue.',
    l: ['Get your boarding pass', 'boarding-pass.html'] },
  { a: 'fin', d: [0, -0.2, 0], o: [-3.4, 1.3, 3.9], t: 'One fin and no tailplane',
    x: 'Like other delta-wing aircraft, VSA-1 needs no horizontal tail. Control surfaces on the wing\u2019s trailing edge, called elevons, handle both pitch and roll.' }
];
const tourEl = document.getElementById('tour'), mark = document.getElementById('tmark');
let tour = null, ct = null, markOn = false, markP = new THREE.Vector3();
function flyTo(pos, tgt, d, done) {
  ct = { p0: camera.position.clone(), p1: pos, l0: look.clone(), l1: tgt, t0: performance.now(), d: reduce ? 1 : d, lift: Math.min(4, camera.position.distanceTo(pos) * 0.25), done };
  tween = null;
}
function anchorWorld(name) { tilt.updateMatrixWorld(true); return sst.root.localToWorld(sst.anchors[name].clone()); }
function showStop(i) {
  const s = STOPS[i]; tour.i = i; markOn = false; if (mark) mark.classList.remove('on');
  const p = anchorWorld(s.a); markP.copy(p);
  const tgt = p.clone().add(new THREE.Vector3(...s.d));
  flyTo(tgt.clone().add(new THREE.Vector3(...s.o)), tgt, 1700, () => { markOn = true; if (mark) mark.classList.add('on'); });
  document.getElementById('tNo').textContent = i + 1;
  document.getElementById('tTitle').textContent = s.t;
  document.getElementById('tText').textContent = s.x;
  const ln = document.getElementById('tLink'); if (s.l) { ln.textContent = s.l[0]; ln.href = s.l[1]; ln.hidden = false; } else ln.hidden = true;
  document.getElementById('tPrev').disabled = i === 0;
  document.getElementById('tNext').textContent = i === STOPS.length - 1 ? 'Finish' : 'Next';
  tourEl.querySelectorAll('.tdots i').forEach((d, j) => d.classList.toggle('on', j === i));
}
function startTour() {
  if (!tourEl) return;
  tour = { i: 0 }; controls.autoRotate = false; controls.enabled = false;
  stage.classList.add('touring', 'used'); tourEl.hidden = false; showStop(0);
  setTimeout(() => document.getElementById('tNext').focus({ preventScroll: true }), 60);
}
function endTour(silent) {
  if (!tour) return; tour = null; markOn = false; if (mark) mark.classList.remove('on');
  stage.classList.remove('touring'); tourEl.hidden = true;
  if (!silent) flyTo(new THREE.Vector3().fromArray(VIEWS.cruise), new THREE.Vector3(), 1600, () => { controls.enabled = !coarse; });
  else { look.set(0, 0, 0); controls.enabled = !coarse; }
  controls.target.set(0, 0, 0);
  const go = document.getElementById('tourGo'); if (go && !silent) go.focus({ preventScroll: true });
}
function placeMark() {
  if (!mark) return;
  if (!markOn) return;
  const v = markP.clone().project(camera), r = canvas.getBoundingClientRect();
  mark.style.transform = 'translate(' + ((v.x + 1) / 2 * r.width).toFixed(1) + 'px,' + ((1 - v.y) / 2 * r.height).toFixed(1) + 'px)';
}
if (tourEl) {
  const go = document.getElementById('tourGo'); if (go) go.addEventListener('click', startTour);
  document.getElementById('tNext').addEventListener('click', () => { if (!tour) return; if (tour.i < STOPS.length - 1) showStop(tour.i + 1); else endTour(); });
  document.getElementById('tPrev').addEventListener('click', () => { if (tour && tour.i > 0) showStop(tour.i - 1); });
  document.getElementById('tEnd').addEventListener('click', () => endTour());
  addEventListener('keydown', e => { if (!tour) return; if (e.key === 'Escape') endTour(); else if (e.key === 'ArrowRight') document.getElementById('tNext').click(); else if (e.key === 'ArrowLeft') document.getElementById('tPrev').click(); });
  if (/[?&#]tour\b/.test(location.search + location.hash)) setTimeout(startTour, 900);
}

requestAnimationFrame(frame);
stage.classList.add('ready');
window.__sstFrame = () => renderer.render(scene, camera);
