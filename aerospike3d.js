/* Vyadh Aerospike Nozzle Lab, 3D view: the engine built from the lab's own contour (lathed for annular and clustered
   plugs, extruded for the linear plug), its thrusters, and a plume whose outer boundary is the computed jet boundary at
   the chosen altitude. The sky darkens with altitude. Data from aerospike-lab.js (window.SpikeView). */
import * as THREE from './three.module.min.js?v=4d8e72af';
import { OrbitControls } from './OrbitControls.js?v=d3108a6a';
import { RoomEnvironment } from './RoomEnvironment.js?v=b5259152';

const $ = id => document.getElementById(id), SV = () => window.SpikeView;
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
let G = null, ver = -1;

function init() {
  const cv = $('s3'); let renderer; try { renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true }); } catch (e) { return false; }
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, innerWidth < 760 ? 1.5 : 2)); renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
  const scene = new THREE.Scene(), pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.7;
  const sky = document.createElement('canvas'); sky.width = 4; sky.height = 256; const skyTex = new THREE.CanvasTexture(sky); skyTex.colorSpace = THREE.SRGBColorSpace; scene.background = skyTex;
  const camera = new THREE.PerspectiveCamera(34, 2, 0.01, 200), controls = new OrbitControls(camera, cv); controls.enableDamping = true; controls.autoRotate = !RM; controls.autoRotateSpeed = 0.6;
  scene.add(new THREE.HemisphereLight(0xCFDDF0, 0x2A2F38, 0.8)); const sun = new THREE.DirectionalLight(0xFFF1DE, 2.2); sun.position.set(4, 6, 5); scene.add(sun);
  const rim = new THREE.DirectionalLight(0x9CC8FF, 0.9); rim.position.set(-5, -2, -4); scene.add(rim);
  const eng = new THREE.Group(); scene.add(eng);
  const plumeMat = new THREE.ShaderMaterial({
    uniforms: { t: { value: 0 }, over: { value: 0 }, len: { value: 4 }, hot: { value: new THREE.Color(0xFFB36B) }, cold: { value: new THREE.Color(0x6FA8FF) }, k: { value: 1 } },
    vertexShader: 'varying vec3 vP;varying vec3 vN;varying vec3 vV;void main(){vP=position;vN=normalize(normalMatrix*normal);vec4 mv=modelViewMatrix*vec4(position,1.);vV=normalize(-mv.xyz);gl_Position=projectionMatrix*mv;}',
    fragmentShader: 'uniform float t,over,len,k;uniform vec3 hot,cold;varying vec3 vP;varying vec3 vN;varying vec3 vV;void main(){float s=clamp(-vP.y/len,0.,1.);float rim=pow(1.-abs(dot(vN,vV)),1.6);float cell=over*0.35*(0.5+0.5*sin(28.*s-t*3.));float a=(0.38*(1.-s)+0.06)*(0.3+0.7*rim)*(1.+cell)*k;vec3 c=mix(hot,cold,smoothstep(0.,1.,s*1.2));gl_FragColor=vec4(c*(0.85+cell),a);}',
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide
  });
  G = { renderer, scene, camera, controls, eng, plumeMat, skyTex, sky, cv, t0: performance.now() };
  addEventListener('resize', size); size(); return true;
}
function size() { if (!G) return; const w = G.cv.clientWidth || 800, h = Math.round(w * (innerWidth < 700 ? 0.78 : 0.5)); G.renderer.setSize(w, h, false); G.camera.aspect = w / h; G.camera.updateProjectionMatrix(); }
function paintSky(alt) {
  const x = G.sky.getContext('2d'), gr = x.createLinearGradient(0, 0, 0, 256), f = Math.exp(-alt / 10);
  const top = `rgb(${Math.round(4 + 40 * f)},${Math.round(8 + 80 * f)},${Math.round(20 + 140 * f)})`, bot = `rgb(${Math.round(8 + 150 * f)},${Math.round(14 + 160 * f)},${Math.round(30 + 170 * f)})`;
  gr.addColorStop(0, top); gr.addColorStop(1, bot); x.fillStyle = gr; x.fillRect(0, 0, 4, 256); G.skyTex.needsUpdate = true;
}
const metal = (c, r) => new THREE.MeshStandardMaterial({ color: c, metalness: 0.85, roughness: r == null ? 0.32 : r });
function disposeGroup(g) { g.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material && o.material !== G.plumeMat) o.material.dispose(); }); while (g.children.length) g.remove(g.children[0]); }

function build() {
  const v = SV(); if (!v || !G) return; ver = v.ver; disposeGroup(G.eng); paintSky(v.S.alt);
  const D = v.D, re = v.geo.re, C = D.C, lin = D.lin, plug = D.plug, thr = v.thr, eng = G.eng;
  /* engine axis along −y (the jet goes down); x in the lab's units × re */
  const X = x => -x * re;
  const copper = new THREE.MeshStandardMaterial({ color: 0xC28158, metalness: 0.6, roughness: 0.36 }), steel = metal(0x9AA7B6, 0.3), dark = metal(0x4B5563, 0.5);
  if (!lin) {
    /* plug: shoulder, contour, base disc; plus the upstream body */
    const pr = [new THREE.Vector2(0.0001, -(C.xs - 0.9) * re)].concat([new THREE.Vector2(C.rs * 0.94 * re, -(C.xs - 0.9) * re), new THREE.Vector2(C.rs * re, -(C.xs - 0.1) * re)]);
    plug.forEach(p => pr.push(new THREE.Vector2(Math.max(0.0001, p.r * re), X(p.x)))); pr.push(new THREE.Vector2(0.0001, X(D.cut.x)));
    const pm = new THREE.Mesh(new THREE.LatheGeometry(pr, 96), copper); eng.add(pm);
    if (D.Ab > 1e-4) { const disc = new THREE.Mesh(new THREE.CircleGeometry(D.cut.r * re * 0.999, 64), dark); disc.rotation.x = Math.PI / 2; disc.position.y = X(D.cut.x) - 0.001; eng.add(disc); }
    /* thrusters */
    const len = thr.len * re, hc = thr.hc * re, he = thr.he * re, ht = thr.ht * re;
    if (v.S.kind === 'annular') {
      /* one continuous ring chamber, lathed from the thruster section */
      const at = (u, w) => { const p = [thr.mid[0] - thr.d[0] * u + thr.ni[0] * w, thr.mid[1] - thr.d[1] * u + thr.ni[1] * w]; return new THREE.Vector2(p[1] * re, X(p[0])); };
      const t = 0.05, sec = [at(0, -thr.he - t * 0.4), at(thr.Ldiv, -thr.ht - t), at(thr.Ldiv + thr.Lcv, -thr.hc - t), at(thr.len + t, -thr.hc - t), at(thr.len + t, thr.hc + t), at(thr.Ldiv + thr.Lcv, thr.hc + t), at(thr.Ldiv, thr.ht + t), at(0, thr.he + t * 0.4), at(0, -thr.he - t * 0.4)];
      eng.add(new THREE.Mesh(new THREE.LatheGeometry(sec, 128), steel));
    } else {
      /* separate modules round the lip, each leaning toward the axis: radial size from the section, width from the coverage */
      const N = v.S.N, cover = v.S.cover;
      for (let i = 0; i < N; i++) {
        const a = i / N * Math.PI * 2, er = new THREE.Vector3(Math.cos(a), 0, Math.sin(a)), tg = new THREE.Vector3(-Math.sin(a), 0, Math.cos(a));
        const flow = new THREE.Vector3(0, -Math.cos(thr.th), 0).addScaledVector(er, -Math.sin(thr.th)), up = flow.clone().negate(), nr = new THREE.Vector3().crossVectors(tg, up);
        const wt = cover * 2 * Math.PI * thr.mid[1] * re / N, exitC = er.clone().multiplyScalar(thr.mid[1] * re).add(new THREE.Vector3(0, X(thr.mid[0]), 0));
        const grp = new THREE.Group(); grp.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(tg, up, nr)); grp.position.copy(exitC);
        const body = new THREE.Mesh(new THREE.BoxGeometry(wt, len, 2 * hc), steel); body.position.y = len / 2 + 0.002 * re; grp.add(body);
        const noz = new THREE.Mesh(new THREE.BoxGeometry(wt * 1.0, thr.Ldiv * re, 2 * he * 1.06), steel); noz.position.y = thr.Ldiv * re / 2; grp.add(noz);
        const glow = new THREE.Mesh(new THREE.PlaneGeometry(wt * 0.94, 2 * he), new THREE.MeshBasicMaterial({ color: 0xFFC890, transparent: true, opacity: 0.9, side: THREE.DoubleSide })); glow.rotation.x = Math.PI / 2; glow.position.y = -0.001 * re; grp.add(glow);
        eng.add(grp);
      }
    }
    /* plume: lathe of the jet boundary */
    const jp = v.jet.map(([x, r]) => new THREE.Vector2(Math.max(0.0005, Math.min(r, 1.9) * re), X(x)));
    const plume = new THREE.Mesh(new THREE.LatheGeometry(jp, 72), G.plumeMat); plume.userData.plume = true; eng.add(plume);
  } else {
    /* linear plug: two ramps extruded across the width, side plates, thruster cells along each ramp */
    const W = v.geo.W, sh = new THREE.Shape();     const pts = [[(C.xs - 0.45), 0], [(C.xs - 0.45), C.rs * 0.94], [C.xs - 0.1, C.rs]].concat(plug.map(p => [p.x, p.r])).concat([[D.cut.x, 0]]);
    const full = pts.concat(pts.slice(1, -1).reverse().map(([x, r]) => [x, -r]));
    sh.moveTo(full[0][1] * re, X(full[0][0])); full.slice(1).forEach(([x, r]) => sh.lineTo(r * re, X(x)));
    const ex = new THREE.ExtrudeGeometry(sh, { depth: W, bevelEnabled: false, steps: 1 }); ex.translate(0, 0, -W / 2);
    eng.add(new THREE.Mesh(ex, copper));
    /* side plates follow the ramp profile, so the ramps stay visible */
    const plate = new THREE.ShapeGeometry(sh); [-1, 1].forEach(sd => { const m = new THREE.Mesh(plate, metal(0x56606E, 0.45)); m.material.side = THREE.DoubleSide; m.position.z = sd * (W / 2 + 0.004 * re); m.scale.set(1.04, 1, 1); eng.add(m); });
    const N = Math.max(2, Math.round(v.S.N / 2)), cw = W / N * 0.94, len = thr.len * re;
    [-1, 1].forEach(sd => { for (let i = 0; i < N; i++) {
      const er = new THREE.Vector3(sd, 0, 0), tg = new THREE.Vector3(0, 0, 1), flow = new THREE.Vector3(0, -Math.cos(thr.th), 0).addScaledVector(er, -Math.sin(thr.th)), up = flow.clone().negate(), nr = new THREE.Vector3().crossVectors(tg, up);
      const grp = new THREE.Group(); grp.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(tg, up, nr)); grp.position.set(sd * thr.mid[1] * re, X(thr.mid[0]), -W / 2 + (i + 0.5) * W / N);
      const box = new THREE.Mesh(new THREE.BoxGeometry(cw, len, 2 * thr.hc * re), steel); box.position.y = len / 2 + 0.002 * re; grp.add(box);
      const gl = new THREE.Mesh(new THREE.PlaneGeometry(cw * 0.92, 2 * thr.he * re), new THREE.MeshBasicMaterial({ color: 0xFFC890, transparent: true, opacity: 0.9, side: THREE.DoubleSide })); gl.rotation.x = Math.PI / 2; gl.position.y = -0.001 * re; grp.add(gl);
      eng.add(grp); } });
    const ps = new THREE.Shape(), jb = v.jet.map(([x, r]) => [x, Math.min(r, 1.9)]); ps.moveTo(jb[0][1] * re, X(jb[0][0])); jb.forEach(([x, r]) => ps.lineTo(r * re, X(x))); jb.slice().reverse().forEach(([x, r]) => ps.lineTo(-r * re, X(x)));
    const pg = new THREE.ExtrudeGeometry(ps, { depth: W * 0.98, bevelEnabled: false }); pg.translate(0, 0, -W * 0.49); const pmesh = new THREE.Mesh(pg, G.plumeMat); pmesh.userData.plume = true; eng.add(pmesh);
  }
  /* plume look: brighter and with shock cells when overexpanded, wide and faint in vacuum */
  const u = G.plumeMat.uniforms; u.over.value = v.over ? 1 : 0; u.len.value = Math.max(0.5, -X(v.jet[v.jet.length - 1][0])); u.k.value = v.over ? 1 : Math.max(0.3, 1 - v.S.alt / 60);
  /* camera frames the engine */
  const box = new THREE.Box3(); eng.updateMatrixWorld(true); eng.children.forEach(o => { if (!o.userData.plume) box.expandByObject(o); }); const c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3()).length() * 1.15;
  c.y -= s * (lin ? 0.08 : 0.16); /* leave room below for the plume */
  if (!G.framed || G.framedKey !== (lin ? 'l' : 'a') + Math.round(re * 10)) { G.camera.position.set(c.x + s * (lin ? 0.55 : 0.95), c.y + s * (lin ? 0.15 : 0.5), c.z + s * (lin ? 1.25 : 1.05)); G.controls.target.copy(c); G.framed = true; G.framedKey = (lin ? 'l' : 'a') + Math.round(re * 10); }
  G.controls.update();
}
function frame() {
  requestAnimationFrame(frame); if (!G || $('s3').hidden || document.hidden) return; const v = SV(); if (v && v.ver !== ver) build();
  G.plumeMat.uniforms.t.value = (performance.now() - G.t0) / 1000; G.controls.update(); G.renderer.render(G.scene, G.camera);
}
function start() { if (G) { size(); return; } if (!init()) { $('s3').hidden = true; return; } build(); requestAnimationFrame(frame); }
addEventListener('spike:view', () => { if (!$('s3').hidden) start(); });
addEventListener('spike:change', () => { if (G && !$('s3').hidden) build(); });
if (!$('s3').hidden) start();
window.vySpike3D = true;
