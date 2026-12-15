/* Supersonic programme page: interactive 3D viewer of the Vyadh VSA-1 concept. */
import * as THREE from './three.module.min.js';
import { OrbitControls } from './OrbitControls.js';
import { buildSST } from './sst3d.js';

const canvas = document.getElementById('sst');
const stage = document.getElementById('stage');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const coarse = matchMedia('(pointer: coarse)').matches;

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
} catch (e) { stage.classList.add('no-webgl'); throw e; }
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, innerWidth < 761 ? 1.3 : 1.6));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 300);
camera.position.set(13.5, 6.2, 17.5);

scene.add(new THREE.HemisphereLight(0xd4e6ff, 0x0a0d14, 0.6));
const sun = new THREE.DirectionalLight(0xfff1de, 2.5); sun.position.set(7, 10, 11); scene.add(sun);
const rim = new THREE.DirectionalLight(0x8fc2ff, 2.0); rim.position.set(-9, 4, -9); scene.add(rim);
const under = new THREE.DirectionalLight(0x6f9cd6, 0.55); under.position.set(0, -8, 4); scene.add(under);

const sst = buildSST({ trail: coarse ? 800 : 1500, coneLen: 9 });
const tilt = new THREE.Group(); tilt.add(sst.root); scene.add(tilt);
tilt.position.y = 0.3;

/* design-review floor: a faint polar grid that fades out with distance */
const floorMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false,
  uniforms: { uI: { value: 0 } },
  vertexShader: 'varying vec2 vP; void main(){ vP=position.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: 'uniform float uI; varying vec2 vP; void main(){ float r=length(vP); float a=atan(vP.y,vP.x);\n' +
    ' float ring=1.-smoothstep(0.,0.035,abs(fract(r/1.5)-0.5)*1.5*2.-1.4); float rings=smoothstep(0.96,1.,1.-abs(fract(r/1.5+0.5)-0.5)*2.);\n' +
    ' float spokes=smoothstep(0.985,1.,1.-abs(fract(a/6.2831853*24.+0.5)-0.5)*2.)*smoothstep(1.5,3.,r);\n' +
    ' float fade=(1.-smoothstep(4.,13.,r)); float v=max(rings,spokes*0.7)*fade; gl_FragColor=vec4(vec3(0.55,0.78,1.)*v*0.32*uI, v*0.32*uI); }'
});
const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 30, 1, 1).rotateX(-Math.PI / 2), floorMat);
floor.position.y = -2.4; scene.add(floor);

/* soft stars far behind */
const sN = 500, sPos = new Float32Array(sN * 3);
for (let i = 0; i < sN; i++) {
  const th = Math.random() * Math.PI * 2, ph = Math.acos(Math.random() * 1.6 - 0.6), r = 90 + Math.random() * 40;
  sPos[i * 3] = r * Math.sin(ph) * Math.cos(th); sPos[i * 3 + 1] = r * Math.cos(ph); sPos[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th);
}
const sGeo = new THREE.BufferGeometry(); sGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
scene.add(new THREE.Points(sGeo, new THREE.PointsMaterial({ size: 0.35, color: 0x9fb2c9, transparent: true, opacity: 0.45, depthWrite: false })));

const controls = new OrbitControls(camera, canvas);
controls.enableZoom = false; controls.enablePan = false; controls.enableDamping = true; controls.dampingFactor = 0.08;
controls.rotateSpeed = 0.55; controls.minPolarAngle = 0.25; controls.maxPolarAngle = 2.1;
controls.autoRotate = !reduce; controls.autoRotateSpeed = 0.55;
controls.target.set(0, 0, 0);
if (coarse) { controls.enabled = false; canvas.style.touchAction = 'pan-y'; }
let idle; controls.addEventListener('start', () => { controls.autoRotate = false; clearTimeout(idle); stage.classList.add('used'); });
controls.addEventListener('end', () => { clearTimeout(idle); if (!reduce) idle = setTimeout(() => controls.autoRotate = true, 5000); });

/* ---------- controls in the page ---------- */
const state = { shock: 1, wire: 0, trails: true, M: 1.7 };
let shockI = 0, wireI = 0;
document.querySelectorAll('[data-sst]').forEach(b => {
  b.addEventListener('click', () => {
    const k = b.dataset.sst; const on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', on);
    if (k === 'shock') state.shock = on ? 1 : 0;
    if (k === 'wire') state.wire = on ? 1 : 0;
    if (k === 'trails') { state.trails = on; sst.setTrails(on); }
  });
});
const mach = document.getElementById('mach'), mOut = document.getElementById('mOut'), aOut = document.getElementById('aOut');
function setM() {
  state.M = +mach.value; sst.setMach(state.M);
  mOut.textContent = state.M.toFixed(2);
  aOut.textContent = (Math.asin(1 / state.M) * 180 / Math.PI).toFixed(1) + '°';
  mach.style.setProperty('--p', ((state.M - mach.min) / (mach.max - mach.min) * 100).toFixed(1) + '%');
}
mach.addEventListener('input', setM); setM();

/* ---------- size: on wide screens the aircraft sits right of the title ---------- */
let W = 0, H = 0;
function resize() {
  const r = canvas.getBoundingClientRect(); W = Math.round(r.width); H = Math.round(r.height);
  if (!W || !H) return;
  renderer.setSize(W, H, false);
  camera.aspect = W / H;
  const wide = W > 900, asp = W / H;
  if (wide) camera.setViewOffset(W, H, -W * (asp > 1.8 ? 0.23 : 0.18), H * 0.02, W, H); else camera.clearViewOffset();
  camera.fov = wide ? (asp > 1.8 ? 35 : 30) : (asp < 0.9 ? 48 : 38);
  camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(canvas); resize();

/* ---------- loop ---------- */
let visible = true, last = performance.now(), t = 0, intro = 0;
new IntersectionObserver(es => { visible = es[0].isIntersecting; if (visible) { last = performance.now(); requestAnimationFrame(frame); } }, { threshold: 0.02 }).observe(canvas);
document.addEventListener('visibilitychange', () => { if (!document.hidden && visible) { last = performance.now(); requestAnimationFrame(frame); } });

function frame(now) {
  if (!visible || document.hidden) return;
  const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
  intro = Math.min(1, intro + dt / 1.6);
  const e = 1 - Math.pow(1 - intro, 3);
  shockI += ((state.shock ? 0.9 : 0) * e - shockI) * Math.min(1, dt * 4);
  wireI += (state.wire * 0.55 - wireI) * Math.min(1, dt * 5);
  sst.setShock(shockI); sst.setWire(wireI);
  floorMat.uniforms.uI.value = e;
  tilt.position.y = 0.3 + (reduce ? 0 : Math.sin(t * 0.8) * 0.08);
  tilt.rotation.x = reduce ? 0 : Math.sin(t * 0.55) * 0.025;
  if (!reduce || intro < 1) sst.update(t, reduce ? 0 : dt);
  controls.update(dt);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
stage.classList.add('ready');
window.__sstFrame = () => renderer.render(scene, camera);
