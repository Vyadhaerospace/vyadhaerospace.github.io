/* Vyadh Rocket Lab: 3D launch scene. The rocket is built from the design inputs; the flight follows the page's simulation (stateAt). */
import { makeStage, glowTexture, disposeGroup } from './lab3d.js?v=8f6210c3';
const cv = document.getElementById('f3');
try {
  const S = makeStage(cv, { cam: [1.3, 0.75, 1.6], fov: 40, ground: false, autoRotateSpeed: 0.5, maxPolar: Math.PI * 0.53, exposure: 1.0, shadowSize: 3 });
  const { THREE, scene, camera, controls } = S;
  camera.far = 4000; camera.updateProjectionMatrix();
  /* sky dome with altitude-dependent gradient */
  const skyU = { top: { value: new THREE.Color(0x2c6fb3) }, bot: { value: new THREE.Color(0xbfdcf2) } };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1800, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: skyU,
    vertexShader: 'varying float h;void main(){h=normalize(position).y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'uniform vec3 top,bot;varying float h;void main(){gl_FragColor=vec4(mix(bot,top,pow(clamp(h*1.4+.05,0.,1.),.7)),1.);}' }));
  scene.add(sky); scene.fog = new THREE.Fog(0xbfdcf2, 60, 1500);
  /* ground: procedural grass texture */
  const gc = document.createElement('canvas'); gc.width = gc.height = 256; const gx = gc.getContext('2d'); gx.fillStyle = '#4f7d3a'; gx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 5000; i++) { const v = Math.random(); gx.fillStyle = `rgba(${v < .5 ? '38,74,30' : '120,160,80'},${0.15 + Math.random() * 0.25})`; gx.fillRect(Math.random() * 256, Math.random() * 256, 1 + Math.random() * 2, 2 + Math.random() * 3); }
  const gt = new THREE.CanvasTexture(gc); gt.wrapS = gt.wrapT = THREE.RepeatWrapping; gt.repeat.set(1200, 1200); gt.colorSpace = THREE.SRGBColorSpace; gt.anisotropy = 8;
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000), new THREE.MeshStandardMaterial({ map: gt, roughness: 1 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  /* field details: mown launch square, trees, distant hills */
  const pad = new THREE.Mesh(new THREE.CircleGeometry(6, 48), new THREE.MeshStandardMaterial({ color: 0x6e9a52, roughness: 1 })); pad.rotation.x = -Math.PI / 2; pad.position.y = 0.002; pad.receiveShadow = true; scene.add(pad);
  const treeM = new THREE.MeshStandardMaterial({ color: 0x2f5a2a, roughness: .9 }), trunkM = new THREE.MeshStandardMaterial({ color: 0x5a4030 });
  const rnd = (a => () => (a = (a * 16807) % 2147483647) / 2147483647)(7);
  for (let i = 0; i < 70; i++) { const a = rnd() * 6.283, r = 25 + rnd() * 160, h = 4 + rnd() * 6; const t = new THREE.Group();
    const c = new THREE.Mesh(new THREE.ConeGeometry(h * .32, h, 8), treeM); c.position.y = h * .65; c.castShadow = true; t.add(c);
    const tr = new THREE.Mesh(new THREE.CylinderGeometry(.15, .2, h * .3, 6), trunkM); tr.position.y = h * .15; t.add(tr); t.position.set(Math.cos(a) * r, 0, Math.sin(a) * r); scene.add(t); }
  const hillM = new THREE.MeshStandardMaterial({ color: 0x5b7f6a, roughness: 1 });
  for (let i = 0; i < 24; i++) { const a = i / 24 * 6.283 + rnd() * .2, h = 25 + rnd() * 55; const m = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 8, 0, 6.283, 0, Math.PI / 2), hillM); m.scale.set(140 + rnd() * 120, h, 120); m.position.set(Math.cos(a) * 1200, 0, Math.sin(a) * 1200); scene.add(m); }
  /* launch rail and blast plate */
  const steel = new THREE.MeshStandardMaterial({ color: 0xb9c4cf, metalness: .9, roughness: .3 });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(.22, .26, .04, 24), new THREE.MeshStandardMaterial({ color: 0x3a4652, metalness: .5, roughness: .5 })); base.position.y = .02; base.castShadow = base.receiveShadow = true; scene.add(base);
  [0, 2.1, 4.2].forEach(a => { const leg = new THREE.Mesh(new THREE.BoxGeometry(.34, .012, .03), new THREE.MeshStandardMaterial({ color: 0x3a4652 })); leg.position.set(Math.cos(a) * .2, .006, Math.sin(a) * .2); leg.rotation.y = -a; leg.castShadow = true; scene.add(leg); });
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, .006, 20), steel); plate.position.y = .045; scene.add(plate);
  let rail = null;
  /* rocket */
  const M = { body: new THREE.MeshPhysicalMaterial({ color: 0xf3f6fa, roughness: .35, clearcoat: .7 }), nose: new THREE.MeshPhysicalMaterial({ color: 0xe0452e, roughness: .3, clearcoat: .8 }),
    fin: new THREE.MeshPhysicalMaterial({ color: 0x1f5e99, roughness: .35, clearcoat: .6 }), noz: new THREE.MeshStandardMaterial({ color: 0x2a2f36, metalness: .6, roughness: .4 }),
    band: new THREE.MeshStandardMaterial({ color: 0x0f2236, roughness: .5 }) };
  const glow = glowTexture(THREE, 'rgba(255,240,200,1)', 'rgba(255,120,40,0)');
  let rocket = null, flame = null, flameCore = null, flameLight = null, chute = null, cord = null, L = .3, R0 = .0124, I0, Rs;
  function build(I, R) {
    if (rocket) { scene.remove(rocket); disposeGroup(rocket); }
    if (chute) { scene.remove(chute); disposeGroup(chute); chute = null; }
    I0 = I; Rs = R; const mm = .001, r = I.d / 2 * mm, Ln = I.Ln * mm, Lb = I.Lb * mm; L = Ln + Lb; R0 = r;
    rocket = new THREE.Group(); scene.add(rocket);
    /* body + nose by lathe; y = 0 at the aft end */
    const nose = [], N = 40; for (let k = 0; k <= N; k++) { const u = k / N, x = Ln * u; let y; if (I.nose === 'cone') y = r * u; else if (I.nose === 'parabolic') y = r * (2 * u - u * u); else { const rho = (r * r + Ln * Ln) / (2 * r); y = Math.sqrt(Math.max(0, rho * rho - Math.pow(Ln - x, 2))) + r - rho; } nose.push(new THREE.Vector2(Math.max(0.0002, y), L - x)); }
    nose.reverse();
    const ng = new THREE.LatheGeometry(nose, 40); const nm = new THREE.Mesh(ng, M.nose); rocket.add(nm);
    const bm = new THREE.Mesh(new THREE.CylinderGeometry(r, r, Lb, 40, 1, true), M.body); bm.position.y = Lb / 2; rocket.add(bm);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.01, r * 1.01, Lb * .04, 40, 1, true), M.band); band.position.y = Lb * .62; rocket.add(band);
    const noz = new THREE.Mesh(new THREE.CylinderGeometry(r * .55, r * .7, r * .6, 24), M.noz); noz.position.y = -r * .25; rocket.add(noz);
    /* fins */
    const Cr = I.Cr * mm, Ct = I.Ct * mm, sp = I.span * mm, sw = I.sweep * mm, th = Math.max(.0015, r * .12);
    const sh = new THREE.Shape(); sh.moveTo(0, Cr); sh.lineTo(sp, Cr - sw); sh.lineTo(sp, Cr - sw - Ct); sh.lineTo(0, 0); sh.closePath();
    const fg = new THREE.ExtrudeGeometry(sh, { depth: th, bevelEnabled: true, bevelThickness: th * .3, bevelSize: th * .3, bevelSegments: 2 }); fg.translate(0, 0, -th / 2);
    for (let k = 0; k < I.N; k++) { const f = new THREE.Mesh(fg, M.fin); const g = new THREE.Group(); f.position.x = r * .98; g.add(f); g.rotation.y = k / I.N * Math.PI * 2 + .3; rocket.add(g); }
    rocket.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    /* exhaust flame: additive sprites + light */
    flame = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); flame.scale.set(r * 6, r * 14, 1); rocket.add(flame);
    flameCore = new THREE.Mesh(new THREE.ConeGeometry(r * .5, r * 6, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0xfff1c8, transparent: true, opacity: .9, depthWrite: false, blending: THREE.AdditiveBlending }));
    flameCore.rotation.x = Math.PI; rocket.add(flameCore);
    flameLight = new THREE.PointLight(0xffa040, 0, 6, 2); flameLight.position.y = -r * 3; rocket.add(flameLight);
    /* launch rail sized to the input */
    if (rail) { scene.remove(rail); rail.geometry.dispose(); }
    rail = new THREE.Mesh(new THREE.CylinderGeometry(.0025, .0025, I.rail, 8), steel); rail.position.set(r + .004, .045 + I.rail / 2, 0); rail.castShadow = true; scene.add(rail);
    /* parachute: striped canopy + shroud lines */
    chute = new THREE.Group(); const D = Math.max(.15, (I.chute || 30) / 100), cg = new THREE.SphereGeometry(D / 2, 24, 8, 0, Math.PI * 2, 0, Math.PI / 2.4);
    const col = [], c1 = new THREE.Color(0xe0874a), c2 = new THREE.Color(0xffe1a8); for (let i = 0; i < cg.attributes.position.count; i++) { const p = cg.attributes.position; const a = Math.atan2(p.getZ(i), p.getX(i)); const c = Math.floor((a + Math.PI) / (Math.PI / 4)) % 2 ? c1 : c2; col.push(c.r, c.g, c.b); }
    cg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); cg.scale(1, .55, 1);
    const canopy = new THREE.Mesh(cg, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .8 })); canopy.castShadow = true; canopy.position.y = D * .9; chute.add(canopy);
    const lp = []; const rim = D / 2 * Math.sin(Math.PI / 2.4), rimY = D * .9 + D / 2 * Math.cos(Math.PI / 2.4) * .55; for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283; lp.push(0, 0, 0, Math.cos(a) * rim, rimY, Math.sin(a) * rim); }
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3)); chute.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0xe9eef4 })));
    chute.visible = false; scene.add(chute);
    if (!cord) { const cgm = new THREE.BufferGeometry(); cgm.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 0], 3)); cord = new THREE.Line(cgm, new THREE.LineBasicMaterial({ color: 0xdfe6ee })); cord.frustumCulled = false; scene.add(cord); }
    place(0, { h: 0, x: 0, phase: 'pad' }, true);
  }
  /* smoke trail: custom points with per-particle size and alpha */
  const SM = 2400, sPos = new Float32Array(SM * 3), sA = new Float32Array(SM), sS = new Float32Array(SM), sAge = new Float32Array(SM).fill(99); let sHead = 0;
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sPos, 3)); sg.setAttribute('a', new THREE.BufferAttribute(sA, 1)); sg.setAttribute('s', new THREE.BufferAttribute(sS, 1));
  const smokeTex = glowTexture(THREE, 'rgba(255,255,255,1)', 'rgba(255,255,255,0)');
  const smoke = new THREE.Points(sg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { map: { value: smokeTex }, scale: { value: 600 } },
    vertexShader: 'attribute float a;attribute float s;varying float va;uniform float scale;void main(){va=a;vec4 mv=modelViewMatrix*vec4(position,1.);gl_PointSize=min(400.,s*scale/-mv.z);gl_Position=projectionMatrix*mv;}',
    fragmentShader: 'uniform sampler2D map;varying float va;void main(){vec4 t=texture2D(map,gl_PointCoord);gl_FragColor=vec4(vec3(.93,.94,.96),t.a*va);}' }));
  smoke.frustumCulled = false; scene.add(smoke);
  function emit(p, burn) { const i = sHead++ % SM; sPos[i * 3] = p.x + (Math.random() - .5) * R0; sPos[i * 3 + 1] = p.y; sPos[i * 3 + 2] = p.z + (Math.random() - .5) * R0; sAge[i] = 0; sS[i] = burn ? .07 : .045; sA[i] = burn ? .8 : .45; }
  function clearSmoke() { sAge.fill(99); sA.fill(0); sg.attributes.a.needsUpdate = true; }
  let lastT = 0, flying = false, lastSt = null;
  const tmp = new THREE.Vector3();
  function place(t, st, still) {
    const h = st.h, x = st.x || 0, base = .05;
    rocket.position.set(x, base + h, 0); rocket.rotation.set(0, rocket.rotation.y, 0);
    const burn = st.phase === 'burn' && !still, chuteOn = st.phase === 'chute' || st.phase === 'landed';
    flame.visible = flameCore.visible = burn; flameLight.intensity = burn ? 3 : 0;
    if (burn) { const fl = .85 + Math.random() * .3; flame.scale.set(R0 * 7 * fl, R0 * 18 * fl, 1); flame.position.y = -R0 * 7; flameCore.position.y = -R0 * 3.5; flameCore.scale.y = fl; }
    if (chuteOn) {
      const ej = Rs.ej || { t: Rs.tApo }, open = Math.min(1, (t - ej.t) / 1.2);
      chute.visible = true; chute.scale.setScalar(Math.max(.05, open));
      if (st.phase === 'landed') { rocket.rotation.z = Math.PI / 2.1; rocket.position.y = R0 + .002; chute.position.set(x + L * 1.4, .01, .1); chute.rotation.set(0, 0, 0); chute.scale.set(1, .12, 1); }
      else { const sw = Math.sin(t * 2) * .18; rocket.rotation.z = .35 + sw * .5; chute.position.set(x, base + h + L * 1.6, 0); chute.rotation.set(0, t * .3, sw * .4); }
      const cp = cord.geometry.attributes.position; tmp.set(0, L * .9, 0).applyEuler(rocket.rotation).add(rocket.position); cp.setXYZ(0, tmp.x, tmp.y, tmp.z); cp.setXYZ(1, chute.position.x, chute.position.y, chute.position.z); cp.needsUpdate = true; cord.visible = true;
    } else { chute.visible = false; cord.visible = false; }
    /* trail */
    if (!still && (st.phase === 'burn' || st.phase === 'coast') && t > lastT) { const seg = Math.max(.02, Math.abs(st.v || 0) * (t - lastT)), n = Math.min(40, Math.ceil(seg / (burn ? .06 : .2))); for (let k = 0; k < n; k++) { emit(tmp.set(x, base + h - (k / n) * seg - R0 * 2, 0), burn); } }
    lastT = t;
    /* sky darkens with altitude */
    const k = Math.min(1, h / 1500); skyU.top.value.setRGB(.17 - .1 * k, .44 - .2 * k, .7 - .2 * k); skyU.bot.value.setRGB(.75 - .2 * k, .86 - .2 * k, .95 - .15 * k);
    /* camera */
    if (still) { flying = false; controls.enabled = true; controls.target.set(0, L * .6, 0); if (!controls.autoRotate && !S.reduce) controls.autoRotate = true; return; }
    flying = true; controls.enabled = false; controls.autoRotate = false;
    const look = rocket.position.clone(); look.y += L * .5;
    const desc = chuteOn && st.phase !== 'landed';
    if (desc) look.y += L * .7;
    const dist = st.phase === 'landed' ? 1.4 : desc ? 1.8 + chute.scale.x * .6 : 1.3 + Math.min(2.5, h * .006), ang = .9 + t * .06;
    const dy = st.phase === 'landed' ? .5 : desc ? -dist * .3 : (h < 2 ? .15 : dist * .28);
    camera.position.set(look.x + Math.cos(ang) * dist, Math.max(.25, look.y + dy), look.z + Math.sin(ang) * dist); controls.target.copy(look);
    lastSt = st;
  }
  S.onFrame(dt => {
    for (let i = 0; i < SM; i++) { if (sAge[i] > 30) continue; sAge[i] += dt; sS[i] += dt * .9; sA[i] *= Math.pow(.75, dt); sPos[i * 3 + 1] += dt * .15; if (sA[i] < .01) sAge[i] = 99; }
    sg.attributes.a.needsUpdate = sg.attributes.s.needsUpdate = sg.attributes.position.needsUpdate = true;
    smoke.material.uniforms.scale.value = cv.clientHeight * 1.2;
  });
  let key = '';
  window.Rocket3D = {
    design(I, R) { const k = JSON.stringify([I.d, I.Ln, I.Lb, I.nose, I.N, I.Cr, I.Ct, I.span, I.sweep, I.rail, I.chute]); Rs = R; if (k !== key) { key = k; build(I, R); } clearSmoke(); place(0, { h: 0, x: 0, phase: 'pad' }, true); camera.position.set(1.0, .4, 1.3); },
    show(t, st, still) { if (!rocket) return; if (still) { clearSmoke(); lastT = 0; } place(t, st, still); },
    snapshot() { S.render(); return cv.toDataURL('image/jpeg', .9); }
  };
  document.getElementById('fc').style.display = 'none'; cv.style.display = 'block';
  document.dispatchEvent(new Event('rocket3d'));
} catch (e) { console.warn('3D launch unavailable', e); cv.style.display = 'none'; }
