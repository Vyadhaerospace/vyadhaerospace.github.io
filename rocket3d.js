/* Vyadh Rocket Lab: 3D launch scene. The rocket is built from the design inputs; the flight follows the page's simulation (stateAt). */
import { makeStage, glowTexture, disposeGroup } from './lab3d.js?v=8f6210c3';
import { RoomEnvironment } from './RoomEnvironment.js?v=b5259152';
const cv = document.getElementById('f3');
try {
  const S = makeStage(cv, { cam: [1.3, 0.75, 1.6], fov: 40, ground: false, autoRotateSpeed: 0.5, maxPolar: Math.PI * 0.53, exposure: 1.0, shadowSize: 3 });
  const { THREE, scene, camera, controls } = S;
  camera.far = 4000; camera.updateProjectionMatrix();
  /* instrumented launch range at dusk: graded sky, measured ground, range rings, distant ridges */
  const skyU = { top: { value: new THREE.Color(0x0b2341) }, mid: { value: new THREE.Color(0x2a5d8f) }, bot: { value: new THREE.Color(0xe7a874) } };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1800, 48, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyU,
    vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'uniform vec3 top,mid,bot;varying vec3 p;void main(){float h=clamp(p.y,0.,1.);float sun=pow(max(0.,dot(normalize(vec3(-.8,.05,-.6)),p)),6.);vec3 c=mix(bot,mid,smoothstep(0.,.18,h));c=mix(c,top,smoothstep(.18,.75,h));c+=vec3(1.,.62,.32)*sun*.55*(1.-smoothstep(0.,.3,h));gl_FragColor=vec4(c,1.);}' }));
  scene.add(sky); scene.fog = new THREE.Fog(0x8d8a8f, 120, 1500);
  S.key.color.setHex(0xffd2a6); S.key.intensity = 2.4; S.key.position.set(-6, 3.2, -4.5);
  scene.add(new THREE.HemisphereLight(0x9cc6ee, 0x2a2420, 0.55));
  /* ground: dry grass and scrub on a field, patchy in colour like a real launch site */
  const gc = document.createElement('canvas'); gc.width = gc.height = 1024; const gx = gc.getContext('2d'); gx.fillStyle = '#6b6243'; gx.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 260; i++) { const r = 30 + Math.random() * 120, x = Math.random() * 1024, y = Math.random() * 1024, g2 = gx.createRadialGradient(x, y, 0, x, y, r), c = [[88, 86, 52], [120, 104, 66], [74, 80, 46], [104, 92, 60]][i % 4]; g2.addColorStop(0, `rgba(${c},.45)`); g2.addColorStop(1, `rgba(${c},0)`); gx.fillStyle = g2; gx.fillRect(x - r, y - r, 2 * r, 2 * r); }
  for (let i = 0; i < 60000; i++) { const v = Math.random(); gx.fillStyle = v < .4 ? `rgba(40,38,26,${.12 + Math.random() * .2})` : v < .75 ? `rgba(150,136,92,${.08 + Math.random() * .14})` : `rgba(96,108,60,${.08 + Math.random() * .16})`; const x = Math.random() * 1024, y = Math.random() * 1024; gx.fillRect(x, y, 1, 2 + Math.random() * 3); }
  const gt = new THREE.CanvasTexture(gc); gt.wrapS = gt.wrapT = THREE.RepeatWrapping; gt.repeat.set(700, 700); gt.colorSpace = THREE.SRGBColorSpace; gt.anisotropy = 8;
  /* large-scale patches so the field does not tile into a flat pattern in the distance */
  const mc = document.createElement('canvas'); mc.width = mc.height = 256; const mx = mc.getContext('2d'); mx.fillStyle = '#d8d8d8'; mx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 90; i++) { const r = 10 + Math.random() * 40, x = Math.random() * 256, y = Math.random() * 256, v = Math.random() < .5 ? 120 : 255, g3 = mx.createRadialGradient(x, y, 0, x, y, r); g3.addColorStop(0, `rgba(${v},${v},${v},.5)`); g3.addColorStop(1, `rgba(${v},${v},${v},0)`); mx.fillStyle = g3; mx.fillRect(x - r, y - r, 2 * r, 2 * r); }
  const mt = new THREE.CanvasTexture(mc); mt.wrapS = mt.wrapT = THREE.RepeatWrapping; mt.repeat.set(26, 26); mt.channel = 0;
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000), new THREE.MeshStandardMaterial({ map: gt, aoMap: mt, aoMapIntensity: 1, roughness: .96 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  /* gravel launch area with a steel blast deflector, a tripod pad, the launch controller on its cable, and safety cones */
  const pc = document.createElement('canvas'); pc.width = pc.height = 512; const px = pc.getContext('2d'); const pg = px.createRadialGradient(256, 256, 0, 256, 256, 256); pg.addColorStop(0, 'rgba(92,90,84,1)'); pg.addColorStop(.75, 'rgba(98,94,82,.95)'); pg.addColorStop(1, 'rgba(98,94,82,0)'); px.fillStyle = pg; px.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 26000; i++) { const x = Math.random() * 512, y = Math.random() * 512, d = Math.hypot(x - 256, y - 256); if (d > 250) continue; const v = 70 + Math.random() * 110; px.fillStyle = `rgba(${v | 0},${(v * .97) | 0},${(v * .9) | 0},${.5 * (1 - d / 256)})`; px.fillRect(x, y, 1.5 + Math.random() * 2, 1.5 + Math.random() * 2); }
  const pt = new THREE.CanvasTexture(pc); pt.colorSpace = THREE.SRGBColorSpace; pt.anisotropy = 8;
  const pad = new THREE.Mesh(new THREE.CircleGeometry(2.2, 64), new THREE.MeshStandardMaterial({ map: pt, roughness: .95, transparent: true })); pad.rotation.x = -Math.PI / 2; pad.position.y = .003; pad.receiveShadow = true; scene.add(pad);
  { const ctl = new THREE.Group(), boxM = new THREE.MeshStandardMaterial({ color: 0x2c3138, roughness: .5, metalness: .3 }), red = new THREE.MeshStandardMaterial({ color: 0xc0392b, roughness: .4, emissive: 0x400000 });
    const bx = new THREE.Mesh(new THREE.BoxGeometry(.16, .07, .1), boxM); bx.position.y = .035; bx.castShadow = true; ctl.add(bx);
    const bt = new THREE.Mesh(new THREE.CylinderGeometry(.014, .014, .02, 16), red); bt.position.set(.03, .075, 0); ctl.add(bt);
    const key = new THREE.Mesh(new THREE.BoxGeometry(.012, .02, .03), new THREE.MeshStandardMaterial({ color: 0xd8b13a, metalness: .8, roughness: .3 })); key.position.set(-.04, .078, 0); ctl.add(key);
    ctl.position.set(-4.6, 0, 3.4); ctl.rotation.y = .6; scene.add(ctl);
    const pts = []; for (let i = 0; i <= 40; i++) { const u = i / 40; pts.push(new THREE.Vector3(-4.6 * u + Math.sin(u * 9) * .25 * (1 - u) * u * 4, .006, 3.4 * u + Math.cos(u * 7) * .2 * u * (1 - u) * 4)); }
    scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0x111316 })));
    const coneM = new THREE.MeshStandardMaterial({ color: 0xff6a1a, roughness: .55 }), bandM = new THREE.MeshStandardMaterial({ color: 0xf2f2f2, roughness: .4 });
    [[3.2, 2.4], [-3.4, -2.2], [2.6, -3.3], [-1.8, 3.9]].forEach(([x, z]) => { const c = new THREE.Group(); const cn = new THREE.Mesh(new THREE.ConeGeometry(.07, .28, 20), coneM); cn.position.y = .15; cn.castShadow = true; c.add(cn);
      const bd = new THREE.Mesh(new THREE.CylinderGeometry(.042, .05, .05, 20), bandM); bd.position.y = .17; c.add(bd); const ft = new THREE.Mesh(new THREE.BoxGeometry(.18, .015, .18), coneM); ft.position.y = .008; c.add(ft); c.position.set(x, 0, z); scene.add(c); }); }
  /* range rings with distance labels */
  const ringM = new THREE.MeshBasicMaterial({ color: 0xe8e2cc, transparent: true, opacity: .14, depthWrite: false });
  const label = (txt) => { const c = document.createElement('canvas'); c.width = 256; c.height = 64; const x = c.getContext('2d'); x.font = '500 34px Archivo, system-ui, sans-serif'; x.fillStyle = 'rgba(200,225,250,.85)'; x.textAlign = 'center'; x.fillText(txt, 128, 44); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false })); };
  [25, 50, 100].forEach(r => { const m = new THREE.Mesh(new THREE.RingGeometry(r - .06 * (1 + r / 25), r + .06 * (1 + r / 25), 160), ringM); m.rotation.x = -Math.PI / 2; m.position.y = .01; scene.add(m);
    const l = label(r + ' m'); l.scale.set(r * .16, r * .04, 1); l.position.set(r * .7071, r * .025, r * .7071); scene.add(l); });
  /* two ridge lines on the horizon, lighter with distance */
  const rnd = (a => () => (a = (a * 16807) % 2147483647) / 2147483647)(7);
  [[1450, 0x2b3446, 70, 150], [1150, 0x1c2433, 40, 95]].forEach(([R, c, h0, h1]) => { const n = 220, pos = [], idx = []; let y = h0;
    for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2; y = Math.max(h0 * .4, Math.min(h1, y + (rnd() - .5) * 22)); pos.push(Math.cos(a) * R, -2, Math.sin(a) * R, Math.cos(a) * R, y, Math.sin(a) * R); if (i < n) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } }
    const gm = new THREE.BufferGeometry(); gm.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); gm.setIndex(idx);
    scene.add(new THREE.Mesh(gm, new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide, fog: true }))); });
  /* sun low on the horizon */
  const sunS = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(THREE, 'rgba(255,236,200,1)', 'rgba(255,150,80,0)'), transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
  sunS.position.set(-1100, 60, -830); sunS.scale.set(260, 260, 1); scene.add(sunS);
  /* launch rail and blast plate */
  const steel = new THREE.MeshStandardMaterial({ color: 0xb9c4cf, metalness: .9, roughness: .3 });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(.05, .07, .045, 24), new THREE.MeshStandardMaterial({ color: 0x3a4652, metalness: .5, roughness: .5 })); base.position.y = .0225; base.castShadow = base.receiveShadow = true; scene.add(base);
  [0, 2.1, 4.2].forEach(a => { const leg = new THREE.Mesh(new THREE.CylinderGeometry(.009, .009, .46, 10), new THREE.MeshStandardMaterial({ color: 0x3a4652, metalness: .6, roughness: .4 })); leg.position.set(Math.cos(a) * .2, .03, Math.sin(a) * .2); leg.rotation.set(0, -a, Math.PI / 2 - .12); leg.castShadow = true; scene.add(leg);
    const ft = new THREE.Mesh(new THREE.CylinderGeometry(.025, .025, .008, 16), new THREE.MeshStandardMaterial({ color: 0x23282f })); ft.position.set(Math.cos(a) * .42, .004, Math.sin(a) * .42); scene.add(ft); });
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, .006, 20), steel); plate.position.y = .045; scene.add(plate);
  let rail = null;
  /* rocket */
  const bodyTex = (() => { const c = document.createElement('canvas'); c.width = 512; c.height = 1024; const g = c.getContext('2d'); g.fillStyle = '#F2F4F7'; g.fillRect(0, 0, 512, 1024);
    g.strokeStyle = 'rgba(120,128,140,.16)'; g.lineWidth = 2; for (let k = -6; k < 12; k++) { g.beginPath(); g.moveTo(0, k * 110); g.lineTo(512, k * 110 + 160); g.stroke(); }
    [[0, 0], [256, 1]].forEach(([x, q]) => { g.fillStyle = '#14181d'; g.fillRect(x + (q ? 0 : 128), 170, 128, 120); g.fillRect(x + (q ? 128 : 0), 290, 128, 120); });
    g.save(); g.translate(384, 700); g.rotate(-Math.PI / 2); g.fillStyle = '#1F5E99'; g.font = '700 54px Archivo, Arial, sans-serif'; g.textAlign = 'center'; g.fillText('VYADH', 0, 0); g.fillStyle = '#E0452E'; g.fillRect(-120, 18, 240, 8); g.restore();
    for (let i = 0; i < 3000; i++) { g.fillStyle = `rgba(${Math.random() < .5 ? '255,255,255' : '90,96,110'},.03)`; g.fillRect(Math.random() * 512, Math.random() * 1024, 2, 2); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; })();
  const M = { body: new THREE.MeshPhysicalMaterial({ map: bodyTex, roughness: .35, clearcoat: .7 }), nose: new THREE.MeshPhysicalMaterial({ color: 0xe0452e, roughness: .3, clearcoat: .8 }),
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
    const lug = new THREE.Mesh(new THREE.CylinderGeometry(r * .16, r * .16, Math.max(.025, Lb * .12), 12, 1, true), new THREE.MeshStandardMaterial({ color: 0xd9dde2, roughness: .5, side: THREE.DoubleSide })); lug.position.set(r * 1.16, Lb * .45, 0); rocket.add(lug);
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
  const SM = 6000, sPos = new Float32Array(SM * 3), sA = new Float32Array(SM), sS = new Float32Array(SM), sAge = new Float32Array(SM).fill(99); let sHead = 0;
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sPos, 3)); sg.setAttribute('a', new THREE.BufferAttribute(sA, 1)); sg.setAttribute('s', new THREE.BufferAttribute(sS, 1));
  const smokeTex = glowTexture(THREE, 'rgba(255,255,255,1)', 'rgba(255,255,255,0)');
  const smoke = new THREE.Points(sg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { map: { value: smokeTex }, scale: { value: 600 } },
    vertexShader: 'attribute float a;attribute float s;varying float va;uniform float scale;void main(){va=a;vec4 mv=modelViewMatrix*vec4(position,1.);gl_PointSize=min(400.,s*scale/-mv.z);gl_Position=projectionMatrix*mv;}',
    fragmentShader: 'uniform sampler2D map;varying float va;void main(){vec4 t=texture2D(map,gl_PointCoord);gl_FragColor=vec4(vec3(.93,.94,.96),t.a*va);}' }));
  smoke.frustumCulled = false; scene.add(smoke);
  function emit(p, burn) { const i = sHead++ % SM; sPos[i * 3] = p.x + (Math.random() - .5) * R0; sPos[i * 3 + 1] = p.y; sPos[i * 3 + 2] = p.z + (Math.random() - .5) * R0; sAge[i] = 0; sS[i] = burn ? .09 : .06; sA[i] = burn ? .75 : .4; }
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
    if (!still && (st.phase === 'burn' || st.phase === 'coast') && t > lastT) { const seg = Math.max(.02, Math.abs(st.v || 0) * (t - lastT)), n = Math.min(90, Math.ceil(seg / (burn ? .025 : .06))); for (let k = 0; k < n; k++) { emit(tmp.set(x, base + h - (k / n) * seg - R0 * 2, 0), burn); } }
    lastT = t;
    /* sky darkens with altitude */
    const k = Math.min(1, h / 1500); skyU.top.value.setRGB(.043 * (1 - .5 * k), .137 * (1 - .5 * k), .255 * (1 - .45 * k)); skyU.mid.value.setRGB(.165 * (1 - .4 * k), .365 * (1 - .4 * k), .56 * (1 - .35 * k));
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
    for (let i = 0; i < SM; i++) { if (sAge[i] > 30) continue; sAge[i] += dt; sS[i] += dt * 1.4; sA[i] *= Math.pow(.8, dt); sPos[i * 3 + 1] += dt * .15; if (sA[i] < .01) sAge[i] = 99; }
    sg.attributes.a.needsUpdate = sg.attributes.s.needsUpdate = sg.attributes.position.needsUpdate = true;
    smoke.material.uniforms.scale.value = cv.clientHeight * 1.2;
  });
  /* studio side view for the design drawing: the same model, lit like a product shot, drawn to the drawing's scale */
  let studio = null;
  function side(s, m) {
    if (!rocket || !I0) return null;
    const mm = .001, I = I0, Lt = (I.Ln + I.Lb) * mm, ext = I.d / 2 + I.span + m, W = Math.round((I.Ln + I.Lb + 2 * m) * s), H = Math.round(2 * ext * s);
    if (W < 20 || H < 10 || W > 4096 || H > 2048) return null;
    if (!studio) {
      const c = document.createElement('canvas'), rr = new THREE.WebGLRenderer({ canvas: c, antialias: true, alpha: true, preserveDrawingBuffer: true });
      rr.outputColorSpace = THREE.SRGBColorSpace; rr.toneMapping = THREE.ACESFilmicToneMapping; rr.toneMappingExposure = 1.05; rr.setClearColor(0x000000, 0);
      const sc = new THREE.Scene(), pm = new THREE.PMREMGenerator(rr); sc.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; sc.environmentIntensity = 0.8;
      sc.add(new THREE.HemisphereLight(0xffffff, 0x8a99ab, 0.7)); const k = new THREE.DirectionalLight(0xffffff, 1.7); k.position.set(0.2, 1, 1.1); sc.add(k);
      const rim = new THREE.DirectionalLight(0xcfe2ff, 0.7); rim.position.set(-0.6, -0.5, -0.8); sc.add(rim);
      studio = { rr, sc, c, cam: new THREE.OrthographicCamera(-1, 1, 1, -1, -10, 10), holder: new THREE.Group() }; studio.cam.position.set(0, 0, 5); sc.add(studio.holder);
    }
    const { rr, sc, cam, holder } = studio; holder.clear();
    const body = rocket.clone(false); rocket.children.forEach(ch => { if (ch !== flame && ch !== flameCore && ch !== flameLight) body.add(ch.clone()); });
    body.rotation.set(0, Math.PI - 0.3, 0); const tilt = new THREE.Group(); tilt.add(body); tilt.rotation.z = -Math.PI / 2; tilt.position.x = -Lt / 2; holder.add(tilt);
    const ex = (Lt / 2 + m * mm), ey = ext * mm; cam.left = -ex; cam.right = ex; cam.top = ey; cam.bottom = -ey; cam.updateProjectionMatrix();
    rr.setPixelRatio(1); rr.setSize(W, H, false); rr.render(sc, cam);
    return { img: studio.c, x: -m * s, w: W, h: H };
  }
  let key = '';
  window.Rocket3D = {
    side,
    design(I, R) { const k = JSON.stringify([I.d, I.Ln, I.Lb, I.nose, I.N, I.Cr, I.Ct, I.span, I.sweep, I.rail, I.chute]); Rs = R; if (k !== key) { key = k; build(I, R); } clearSmoke(); place(0, { h: 0, x: 0, phase: 'pad' }, true); camera.position.set(1.0, .4, 1.3); },
    show(t, st, still) { if (!rocket) return; if (still) { clearSmoke(); lastT = 0; } place(t, st, still); },
    snapshot() { S.render(); return cv.toDataURL('image/jpeg', .9); }
  };
  document.getElementById('fc').style.display = 'none'; cv.style.display = 'block';
  document.dispatchEvent(new Event('rocket3d'));
} catch (e) { console.warn('3D launch unavailable', e); cv.style.display = 'none'; }
