/* Renders photo-style side views of the three flight-lab aircraft once, with three.js, for the 2D flight scene.
   Sets window.ACSPR = { light, trainer, jet } with the image, the CG and elevator positions in pixels, and the length in pixels. */
import * as THREE from './three.module.min.js?v=4d8e72af';
import { RoomEnvironment } from './RoomEnvironment.js?v=b5259152';
import { buildAircraft } from './aircraft-model.js?v=93b1b243';
const W = window.WingCAD;
const JT = { name: 'Jet trainer', wing: { b: 10.4, cr: 2.5, lam: 0.42, sweep: 14, dih: 3, twist: -2, root: '2412', tip: '2410', pos: 'low' }, ht: { b: 4.4, cr: 1.25, lam: 0.5, sweep: 24, af: '0010', arm: 5.2, t: false }, vt: { h: 2.0, cr: 1.9, lam: 0.5, sweep: 40, af: '0010' }, fus: { d: 1.3, nose: 3.8, show: true } };
const MAP = { light: ['trainer', W && W.PRESETS.trainer], trainer: ['jettrainer', JT], jet: ['jet', W && W.PRESETS.jet] };
function make() {
  let renderer; try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); } catch (e) { return; }
  const big = innerWidth > 760, PW = big ? 1400 : 900, PH = Math.round(PW * 0.42);
  renderer.setPixelRatio(1); renderer.setSize(PW, PH, false); renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene(), pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.8;
  scene.add(new THREE.HemisphereLight(0xDCEBFF, 0x55674A, 0.7)); const sun = new THREE.DirectionalLight(0xfff3e0, 2.6); sun.position.set(-3, 6, -4); scene.add(sun);
  const out = {};
  for (const key in MAP) {
    const [pre, D0] = MAP[key]; if (!D0) continue; const D = JSON.parse(JSON.stringify(D0)), ac = buildAircraft(THREE, W, D, pre);
    scene.add(ac.root); ac.root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(ac.root), c = box.getCenter(new THREE.Vector3()), r = box.getSize(new THREE.Vector3()).length() / 2;
    const cam = new THREE.PerspectiveCamera(13, PW / PH, 0.1, 1000), dir = new THREE.Vector3(-Math.sin(16 * Math.PI / 180), Math.sin(7 * Math.PI / 180), -Math.cos(16 * Math.PI / 180)).normalize();
    const dist = r / Math.sin(13 * Math.PI / 360) * 0.98; cam.position.copy(c).add(dir.multiplyScalar(dist)); cam.lookAt(c);
    renderer.render(scene, cam);
    const cv = document.createElement('canvas'); cv.width = PW; cv.height = PH; cv.getContext('2d').drawImage(renderer.domElement, 0, 0);
    /* key points, model axes (x aft, z up) to pixels */
    const P = (x, y, z) => { const v = new THREE.Vector3(x, y, z).applyMatrix4(ac.root.matrixWorld).project(cam); return [(v.x + 1) / 2 * PW, (1 - v.y) / 2 * PH]; };
    const parts = W.build(D, false), ht = parts.find(p => p.name === 'horizontal tail'), fu = parts.find(p => p.name === 'fuselage');
    let te = -1e9, tz = 0, xn = 1e9, xt = -1e9; for (let i = 0; i < ht.v.length; i += 3) if (ht.v[i] > te && Math.abs(ht.v[i + 1]) < D.ht.b * 0.1) { te = ht.v[i]; tz = ht.v[i + 2]; }
    for (let i = 0; i < fu.v.length; i += 3) { xn = Math.min(xn, fu.v[i]); xt = Math.max(xt, fu.v[i]); }
    const cg = (ac.A.cgFwd + ac.A.cgAft) / 2, a = P(xn, 0, 0), b = P(xt, 0, 0);
    out[key] = { img: cv, w: PW, h: PH, cg: P(cg, 0, 0), te: P(te, 0, tz), len: Math.hypot(b[0] - a[0], b[1] - a[1]) };
    scene.remove(ac.root); ac.root.traverse(m => { if (m.geometry) m.geometry.dispose(); if (m.material && m.material.map) m.material.map.dispose(); });
  }
  renderer.dispose(); renderer.forceContextLoss && renderer.forceContextLoss();
  window.ACSPR = out; window.dispatchEvent(new Event('acspr'));
}
if (document.fonts && document.fonts.ready) document.fonts.ready.then(make); else make();
