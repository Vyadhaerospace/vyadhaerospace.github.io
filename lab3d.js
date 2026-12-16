/* Shared 3D stage for Vyadh virtual labs: studio lighting, reflections, soft shadows, orbit controls, pause off-screen. */
import * as THREE from './three.module.min.js?v=4d8e72af';
import { OrbitControls } from './OrbitControls.js?v=d3108a6a';
import { RoomEnvironment } from './RoomEnvironment.js?v=b5259152';

export { THREE };
export function makeStage(canvas, o = {}) {
  const mobile = innerWidth < 760, reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, mobile ? 1.5 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = o.exposure || 1.05;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(renderer), 0.04).texture;
  const camera = new THREE.PerspectiveCamera(o.fov || 35, 2, 0.01, 200);
  camera.position.set(...(o.cam || [3, 2, 4]));
  const hemi = new THREE.HemisphereLight(0xcfe6ff, 0x0b1a2c, 0.6); scene.add(hemi);
  const key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(4, 7, 3); key.castShadow = true;
  key.shadow.mapSize.set(mobile ? 1024 : 2048, mobile ? 1024 : 2048); key.shadow.camera.near = 0.5; key.shadow.camera.far = 30;
  const sc = o.shadowSize || 3; Object.assign(key.shadow.camera, { left: -sc, right: sc, top: sc, bottom: -sc }); key.shadow.radius = 4; key.shadow.bias = -0.0004; scene.add(key);
  const rim = new THREE.DirectionalLight(0x7de3c3, 0.9); rim.position.set(-5, 3, -4); scene.add(rim);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true; controls.dampingFactor = 0.07; controls.enablePan = false; controls.enableZoom = false;
  controls.target.set(...(o.target || [0, 0, 0])); controls.minDistance = o.minDist || 1; controls.maxDistance = o.maxDist || 12;
  controls.maxPolarAngle = o.maxPolar || Math.PI * 0.62; controls.autoRotate = !reduce && o.autoRotate !== false; controls.autoRotateSpeed = o.autoRotateSpeed || 0.6;
  let idle = 0; controls.addEventListener('start', () => { controls.autoRotate = false; idle = performance.now(); });
  controls.addEventListener('end', () => { idle = performance.now(); });
  /* touch: let the page scroll with one finger; rotate with one finger only after a horizontal drag */
  canvas.style.touchAction = 'pan-y';
  let ground = null;
  if (o.ground !== false) {
    ground = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ opacity: 0.35 }));
    ground.rotation.x = -Math.PI / 2; ground.position.y = o.groundY || 0; ground.receiveShadow = true; scene.add(ground);
    if (o.grid !== false) { const g = new THREE.GridHelper(20, 40, 0x2e5c8a, 0x1b3a5c); g.position.y = (o.groundY || 0) + 0.001; g.material.transparent = true; g.material.opacity = 0.35; scene.add(g); }
  }
  const frames = [];
  function resize() { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
  new ResizeObserver(resize).observe(canvas); resize();
  let visible = true, last = performance.now(), running = false;
  new IntersectionObserver(e => { visible = e[0].isIntersecting; if (visible) start(); }).observe(canvas);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) start(); });
  function loop(now) {
    if (!visible || document.hidden) { running = false; return; }
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!controls.autoRotate && o.autoRotate !== false && !reduce && idle && now - idle > 6000) controls.autoRotate = true;
    frames.forEach(f => f(dt, now / 1000)); controls.update(); renderer.render(scene, camera);
    requestAnimationFrame(loop);
  }
  function start() { if (!running) { running = true; last = performance.now(); requestAnimationFrame(loop); } }
  start();
  return { THREE, scene, camera, renderer, controls, key, ground, reduce, mobile, onFrame: f => frames.push(f), render: () => renderer.render(scene, camera),
    frameTo(radius, centerY = 0) { const d = radius / Math.sin((camera.fov * Math.PI / 180) / 2) * (camera.aspect < 1.2 ? 1.5 : 1.08); const dir = camera.position.clone().sub(controls.target).normalize(); controls.target.set(0, centerY, 0); camera.position.copy(dir.multiplyScalar(d)).add(controls.target); controls.minDistance = d * 0.45; controls.maxDistance = d * 2.4; } };
}
/* small helpers */
export function glowTexture(THREE, inner = 'rgba(255,255,255,1)', outer = 'rgba(255,255,255,0)') {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, inner); r.addColorStop(1, outer); g.fillStyle = r; g.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
export function disposeGroup(g) { g.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) [].concat(o.material).forEach(m => { if (m.map) m.map.dispose(); m.dispose(); }); }); }
