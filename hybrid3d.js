/* Vyadh Hybrid Rocket Lab, test-stand view: the motor, built to the dimensions in the lab, firing on a static test
   stand. Plume length and brightness follow the computed thrust; shock diamonds appear when the exit is far from
   ambient pressure; smoke is a particle system. Data from hybrid-lab.js (window.HybridView). */
import * as THREE from './three.module.min.js?v=4d8e72af';
import { OrbitControls } from './OrbitControls.js?v=d3108a6a';
import { RoomEnvironment } from './RoomEnvironment.js?v=b5259152';

const $ = id => document.getElementById(id), HV = () => window.HybridView;
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
let G = null, on = false, key = '';

function softDot() { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.5, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); return t; }
function init() {
  const cv = $('h3'); let renderer; try { renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true }); } catch (e) { return false; }
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, innerWidth < 760 ? 1.5 : 2)); renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.95;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(), pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.45;
  /* dusk sky over a test range */
  const sk = document.createElement('canvas'); sk.width = 4; sk.height = 256; const sx = sk.getContext('2d'), gr = sx.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, '#16263F'); gr.addColorStop(0.5, '#4B5E7C'); gr.addColorStop(0.78, '#B28A72'); gr.addColorStop(1, '#D9A77E'); sx.fillStyle = gr; sx.fillRect(0, 0, 4, 256);
  const bt = new THREE.CanvasTexture(sk); bt.colorSpace = THREE.SRGBColorSpace; scene.background = bt; scene.fog = new THREE.Fog(0x8E8079, 12, 60);
  const camera = new THREE.PerspectiveCamera(36, 2, 0.02, 400), controls = new OrbitControls(camera, cv); controls.enableDamping = true; controls.maxPolarAngle = Math.PI * 0.49;
  scene.add(new THREE.HemisphereLight(0xB9C6DA, 0x4A3E36, 0.55)); const sun = new THREE.DirectionalLight(0xFFD7B0, 1.6); sun.position.set(-6, 5, -4); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0005; scene.add(sun); scene.add(sun.target);
  /* ground: packed earth with a concrete test pad */
  const gc = document.createElement('canvas'); gc.width = gc.height = 256; const gx = gc.getContext('2d'); gx.fillStyle = '#7A6A58'; gx.fillRect(0, 0, 256, 256);
  for (let k = 0; k < 3000; k++) { const v = 80 + Math.random() * 70; gx.fillStyle = `rgba(${v | 0},${v * 0.86 | 0},${v * 0.7 | 0},.35)`; gx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2); }
  const gt = new THREE.CanvasTexture(gc); gt.colorSpace = THREE.SRGBColorSpace; gt.wrapS = gt.wrapT = THREE.RepeatWrapping; gt.repeat.set(40, 40);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshStandardMaterial({ map: gt, roughness: 1 })); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  const pc = document.createElement('canvas'); pc.width = pc.height = 256; const px = pc.getContext('2d'); px.fillStyle = '#A9A6A0'; px.fillRect(0, 0, 256, 256);
  for (let k = 0; k < 2500; k++) { const v = 140 + Math.random() * 60; px.fillStyle = `rgba(${v | 0},${v | 0},${(v * 0.97) | 0},.3)`; px.fillRect(Math.random() * 256, Math.random() * 256, 1.5, 1.5); }
  px.strokeStyle = 'rgba(70,70,70,.5)'; px.lineWidth = 2; px.strokeRect(1, 1, 254, 254);
  const ptx = new THREE.CanvasTexture(pc); ptx.colorSpace = THREE.SRGBColorSpace; ptx.wrapS = ptx.wrapT = THREE.RepeatWrapping; ptx.repeat.set(3, 2);
  const pad = new THREE.Mesh(new THREE.BoxGeometry(6, 0.12, 4), new THREE.MeshStandardMaterial({ map: ptx, roughness: 0.95 })); pad.position.y = 0.06; pad.receiveShadow = true; scene.add(pad);
  const rig = new THREE.Group(); scene.add(rig);
  /* plume: two additive lathe shells (outer flame, inner core), shock diamonds and a light that flickers with the thrust */
  const plumeMat = (c0, c1, k) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uPow: { value: 0 }, uTime: { value: 0 }, c0: { value: new THREE.Color(c0) }, c1: { value: new THREE.Color(c1) }, k: { value: k } },
    vertexShader: 'varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
    fragmentShader: `uniform float uPow; uniform float uTime; uniform vec3 c0; uniform vec3 c1; uniform float k; varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      void main(){ float x = vUv.y; float face = pow(abs(dot(normalize(vN), normalize(vV))), 1.6);
        float fl = 0.82 + 0.18 * sin(uTime * 47.0 + x * 37.0) * sin(uTime * 23.0 - x * 11.0);
        float a = (1.0 - smoothstep(0.15, 1.0, x)) * face * fl * uPow * k; vec3 col = mix(c0, c1, smoothstep(0.0, 0.7, x));
        gl_FragColor = vec4(col * a, a); }` });
  const outerM = plumeMat('#FFE0A8', '#FF5A1F', 1.5), innerM = plumeMat('#FFFFFF', '#FFC870', 2.0);
  const outer = new THREE.Mesh(new THREE.BufferGeometry(), outerM), inner = new THREE.Mesh(new THREE.BufferGeometry(), innerM); scene.add(outer, inner);
  const diamonds = []; for (let i = 0; i < 4; i++) { const d = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), new THREE.MeshBasicMaterial({ color: 0xFFF1C9, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })); scene.add(d); diamonds.push(d); }
  const glow = new THREE.PointLight(0xFF8A3D, 0, 0, 2); scene.add(glow);
  /* smoke: soft sprites that drift downstream, rise, grow and fade */
  const NS = RM ? 0 : (innerWidth < 760 ? 260 : 480), pos = new Float32Array(NS * 3), siz = new Float32Array(NS), alp = new Float32Array(NS), vel = new Float32Array(NS * 3), age = new Float32Array(NS).fill(1e9), life = new Float32Array(NS);
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); sg.setAttribute('size', new THREE.BufferAttribute(siz, 1)); sg.setAttribute('alpha', new THREE.BufferAttribute(alp, 1));
  const smoke = new THREE.Points(sg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { map: { value: softDot() } },
    vertexShader: 'attribute float size; attribute float alpha; varying float vA; void main(){ vA = alpha; vec4 mv = modelViewMatrix * vec4(position,1.0); gl_PointSize = size * 420.0 / -mv.z; gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform sampler2D map; varying float vA; void main(){ vec4 t = texture2D(map, gl_PointCoord); gl_FragColor = vec4(vec3(0.82, 0.8, 0.78), t.a * vA); }' }));
  smoke.frustumCulled = false; scene.add(smoke);
  G = { renderer, scene, camera, controls, sun, rig, outer, inner, outerM, innerM, diamonds, glow, smoke, S: { pos, siz, alp, vel, age, life, NS, next: 0 }, cv, last: 0, geo: null };
  new ResizeObserver(size).observe(cv.parentNode); size();
  requestAnimationFrame(loop);
  return true;
}
function size() { if (!G) return; const w = G.cv.parentNode.clientWidth, h = Math.round(w < 640 ? w * 0.82 : w * 0.45); G.cv.style.height = h + 'px'; G.renderer.setSize(w, h, false); G.camera.aspect = w / h; G.camera.updateProjectionMatrix(); }
const alu = new THREE.MeshStandardMaterial({ color: 0xC4CBD2, metalness: 0.92, roughness: 0.28 }), steel = new THREE.MeshStandardMaterial({ color: 0x5E666E, metalness: 0.8, roughness: 0.42 }),
  graphite = new THREE.MeshStandardMaterial({ color: 0x2E3237, metalness: 0.35, roughness: 0.55, side: THREE.DoubleSide }), paintY = new THREE.MeshStandardMaterial({ color: 0xD9A321, metalness: 0.2, roughness: 0.5 });
function box(w, h, d, m, x, y, z) { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = b.receiveShadow = true; return b; }
function rod(a, b, r, m) { const L = a.distanceTo(b), c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, L, 12), m); c.position.copy(a).add(b).multiplyScalar(0.5); c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()); c.castShadow = true; return c; }
function build() {
  const V = HV(); if (!G || !V) return; const S = V.S(); const k2 = [S.pair, S.L, S.Do, S.Dt, S.eps, S.oxMass].join('|'); if (k2 === key) return; key = k2;
  G.rig.children.slice().forEach(o => { G.rig.remove(o); o.traverse(m => m.geometry && m.geometry.dispose()); });
  const Ro = S.Do / 2000 + 0.006, Lc = S.L + 0.22, rt = S.Dt / 2000, re = rt * Math.sqrt(S.eps), H = Math.max(0.55, Ro * 2 + 0.35), x0 = -Lc / 2;
  /* casing with forward closure and bolt ring */
  const cas = new THREE.Mesh(new THREE.CylinderGeometry(Ro, Ro, Lc, 48), alu); cas.rotation.z = Math.PI / 2; cas.position.set(0, H, 0); cas.castShadow = true; G.rig.add(cas);
  [x0, -x0].forEach(x => { const r = new THREE.Mesh(new THREE.CylinderGeometry(Ro * 1.08, Ro * 1.08, 0.025, 48), steel); r.rotation.z = Math.PI / 2; r.position.set(x, H, 0); r.castShadow = true; G.rig.add(r); });
  const cap = new THREE.Mesh(new THREE.SphereGeometry(Ro, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2), steel); cap.rotation.z = Math.PI / 2; cap.scale.set(1, 0.45, 1); cap.position.set(x0, H, 0); G.rig.add(cap);
  /* convergent-divergent nozzle, turned as a lathe profile */
  const conv = Math.max(0.01, (Ro * 0.85 - rt) / Math.tan(40 * Math.PI / 180)), div = Math.max(0.01, (re - rt) / Math.tan(15 * Math.PI / 180)), pts = [];
  pts.push(new THREE.Vector2(Ro * 0.85, 0), new THREE.Vector2(rt, conv), new THREE.Vector2(re, conv + div), new THREE.Vector2(re + 0.004, conv + div), new THREE.Vector2(rt + 0.008, conv), new THREE.Vector2(Ro * 0.95, 0));
  const noz = new THREE.Mesh(new THREE.LatheGeometry(pts, 48), graphite); noz.rotation.z = -Math.PI / 2; noz.position.set(-x0, H, 0); noz.castShadow = true; G.rig.add(noz);
  const xe = -x0 + conv + div; G.geo = { H, xe, re, Ro, x0 };
  /* stand: two yellow A-frames on a base, clamp rings and a load cell behind the forward closure */
  [-Lc * 0.3, Lc * 0.3].forEach(x => { [-1, 1].forEach(s => G.rig.add(rod(new THREE.Vector3(x, 0.12, s * (Ro + 0.3)), new THREE.Vector3(x, H - Ro, 0), 0.022, paintY)));
    const ring = new THREE.Mesh(new THREE.TorusGeometry(Ro * 1.04, 0.012, 10, 40), steel); ring.rotation.y = Math.PI / 2; ring.position.set(x, H, 0); G.rig.add(ring); });
  G.rig.add(box(Lc * 0.9, 0.04, 2 * (Ro + 0.36), steel, 0, 0.14, 0));
  G.rig.add(box(0.06, Ro * 1.3, Ro * 1.3, steel, x0 - Ro * 0.45 - 0.06, H, 0)); G.rig.add(box(0.05, 0.05, 0.05, paintY, x0 - Ro * 0.45 - 0.12, H, 0));
  G.rig.add(box(0.08, H + Ro, 0.12, paintY, x0 - Ro * 0.45 - 0.2, (H + Ro) / 2 + 0.12, 0));
  /* oxidizer tank beside the stand, sized from the load: liquid N2O about 750 kg/m3, gaseous oxygen about 200 kg/m3 at 150 bar */
  const n2o = S.pair.indexOf('n2o') === 0, Vt = S.oxMass / (n2o ? 750 : 200) * 1.25, rT = Math.max(0.05, Math.cbrt(Vt / (4 * Math.PI))), hT = 4 * rT, tx = x0 - 0.5, tz = -(Ro + 0.55);
  const tmat = new THREE.MeshStandardMaterial({ color: n2o ? 0xE9EDF1 : 0x2D3A2E, metalness: 0.4, roughness: 0.35 });
  const tank = new THREE.Mesh(new THREE.CylinderGeometry(rT, rT, hT, 32), tmat); tank.position.set(tx, 0.12 + hT / 2 + rT * 0.2, tz); tank.castShadow = true; G.rig.add(tank);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(rT, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), tmat); dome.position.set(tx, 0.12 + hT + rT * 0.2, tz); G.rig.add(dome);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(rT * 1.005, rT * 1.005, hT * 0.12, 32), new THREE.MeshStandardMaterial({ color: n2o ? 0x2B5FA8 : 0xEDEDED, roughness: 0.5 })); band.position.set(tx, 0.12 + hT * 0.8, tz); G.rig.add(band);
  const top = new THREE.Vector3(tx, 0.12 + hT + rT * 1.2, tz), mid = new THREE.Vector3(x0 - 0.15, H + Ro + 0.12, tz * 0.4), inj = new THREE.Vector3(x0 - Ro * 0.2, H + Ro * 0.6, 0);
  G.rig.add(rod(new THREE.Vector3(tx, 0.12 + hT + rT, tz), top, 0.008, steel), rod(top, mid, 0.006, steel), rod(mid, inj, 0.006, steel));
  const valve = box(0.05, 0.035, 0.035, new THREE.MeshStandardMaterial({ color: 0x2BB58F, roughness: 0.4 }), (top.x + mid.x) / 2, (top.y + mid.y) / 2, (top.z + mid.z) / 2); G.rig.add(valve);
  /* plume geometry in units of the exit radius; scaled each frame */
  const prof = (wide) => { const p = []; for (let i = 0; i <= 24; i++) { const s = i / 24; p.push(new THREE.Vector2(1 + (wide ? 1.6 : 0.5) * s + (wide ? 0.25 : 0.08) * Math.sin(Math.PI * Math.min(1, s * 3)), s)); } return p; };
  G.outer.geometry.dispose(); G.outer.geometry = new THREE.LatheGeometry(prof(true), 40); G.inner.geometry.dispose(); G.inner.geometry = new THREE.LatheGeometry(prof(false), 40);
  [G.outer, G.inner].forEach(m => { m.rotation.z = -Math.PI / 2; m.position.set(xe, H, 0); });
  /* camera and shadows */
  const span = Lc + Math.max(0.5, re * 70) + 1, c = new THREE.Vector3(span * 0.2, H * 0.9, 0);
  G.sun.target.position.copy(c); const sc = G.sun.shadow.camera; sc.left = -span; sc.right = span; sc.top = span; sc.bottom = -span; sc.far = 40; sc.updateProjectionMatrix();
  const d = new THREE.Vector3(-0.3, 0.22, 1).normalize(); G.camera.position.copy(c).add(d.multiplyScalar(span * 1.3 / Math.min(1, G.camera.aspect))); G.controls.target.copy(c); G.controls.update();
}
function loop(now) {
  requestAnimationFrame(loop); if (!on || !G) return;
  const dt = G.last ? Math.min(0.05, (now - G.last) / 1000) : 0; G.last = now; build();
  const V = HV(), R = V.R(), st = V.at(V.t()), firing = V.playing() && st.F > 0, pw = firing ? Math.sqrt(Math.max(0, st.F) / (R.Fmax || 1)) : 0, g = G.geo;
  const len = (16 + 24 * pw) * g.re * 2 * (V.S().amb === 'vac' ? 1.5 : 1), wide = V.S().amb === 'vac' ? 2.2 : 1;
  [G.outer, G.inner].forEach((m, i) => { m.visible = firing; m.scale.set(g.re * (i ? 0.85 : 1) * wide, len * (i ? 0.55 : 1), g.re * (i ? 0.85 : 1) * wide); });
  G.outerM.uniforms.uPow.value = pw; G.innerM.uniforms.uPow.value = pw; G.outerM.uniforms.uTime.value = G.innerM.uniforms.uTime.value = now / 1000;
  const pe = R.s.pe[Math.min(R.s.pe.length - 1, Math.max(0, Math.round(V.t() / R.tb * (R.s.pe.length - 1))))] || 101325, diam = firing && V.S().amb !== 'vac' && st.Pc / 101325 > 3;
  G.diamonds.forEach((d, i) => { d.visible = diam; if (!diam) return; const sp = g.re * 2 * (pe < 101325 ? 1.1 : 1.5); d.position.set(g.xe + sp * (0.8 + i * 1.05), g.H, 0); d.scale.set(g.re * 0.95, g.re * 0.7, g.re * 0.7); d.material.opacity = 0.9 * pw * (1 - i / 4.5) * (0.85 + 0.15 * Math.sin(now / 30 + i)); });
  G.glow.position.set(g.xe + len * 0.15, g.H, 0); G.glow.intensity = firing ? (4 + 14 * pw) * (0.85 + 0.15 * Math.sin(now / 21)) : 0;
  /* smoke */
  const P = G.S; if (P.NS) { const emit = firing ? Math.round(3 + 7 * pw) : 0;
    for (let e = 0; e < emit; e++) { const i = P.next; P.next = (P.next + 1) % P.NS; P.age[i] = 0; P.life[i] = 2.5 + Math.random() * 2.5;
      P.pos[3 * i] = g.xe + len * (0.55 + 0.4 * Math.random()); P.pos[3 * i + 1] = g.H + (Math.random() - 0.5) * g.re * 3; P.pos[3 * i + 2] = (Math.random() - 0.5) * g.re * 3;
      P.vel[3 * i] = (1.2 + 2.2 * pw) * (0.6 + 0.6 * Math.random()); P.vel[3 * i + 1] = 0.15 + 0.25 * Math.random(); P.vel[3 * i + 2] = (Math.random() - 0.5) * 0.5; }
    for (let i = 0; i < P.NS; i++) { if (P.age[i] > P.life[i]) { P.alp[i] = 0; continue; } P.age[i] += dt; const f = P.age[i] / P.life[i];
      P.vel[3 * i] *= 1 - 0.9 * dt; P.vel[3 * i + 1] += 0.12 * dt; P.pos[3 * i] += P.vel[3 * i] * dt; P.pos[3 * i + 1] += P.vel[3 * i + 1] * dt; P.pos[3 * i + 2] += P.vel[3 * i + 2] * dt;
      P.siz[i] = g.re * 8 + f * Math.max(0.6, len * 0.8); P.alp[i] = 0.42 * Math.sin(Math.PI * Math.min(1, f * 1.2)) * (1 - f); }
    G.smoke.geometry.attributes.position.needsUpdate = G.smoke.geometry.attributes.size.needsUpdate = G.smoke.geometry.attributes.alpha.needsUpdate = true; }
  G.controls.update(); G.renderer.render(G.scene, G.camera);
}
function show(v) {
  on = v; $('stage').hidden = v; $('h3').hidden = !v; document.querySelectorAll('#hview button').forEach(b => b.setAttribute('aria-pressed', String((b.dataset.v === '3') === v)));
  if (v) { if (!G && !init()) { on = false; $('stage').hidden = false; $('h3').hidden = true; return; } key = ''; size(); build(); }
}
$('hview').addEventListener('click', ev => { const b = ev.target.closest('button'); if (b) show(b.dataset.v === '3'); });
window.vyHybrid3D = true;
