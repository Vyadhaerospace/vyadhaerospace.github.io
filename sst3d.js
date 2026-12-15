/* Vyadh VSA-1 concept supersonic airliner: procedural three.js model shared by the homepage hero and the programme page.
   Model axis: +x is the nose (x = +5), tail at x = -5, +y up, z is the span. One unit is about 6.2 m at full scale. */
import * as THREE from './three.module.min.js';

export const SPEC = { L: 10, M: 1.7 };
const V2 = (a, b) => new THREE.Vector2(a, b);
const R0 = 0.3;

/* fuselage radius: ogive nose, area-ruled cabin (waisted where the wing is thickest), tapered tail */
export function radius(x) {
  const s = (5 - x) / 10;
  if (s <= 0) return 0;
  if (s < 0.28) { const u = s / 0.28; return R0 * Math.pow(1 - Math.pow(1 - u, 2), 0.75); }
  const waist = 0.075 * Math.exp(-Math.pow((s - 0.64) / 0.1, 2));
  if (s < 0.82) return R0 * (1 - waist);
  const u = (s - 0.82) / 0.18; return R0 * (1 - waist) * (1 - 0.86 * Math.pow(u, 1.5));
}

const MARK = 'M220.62 62.88 L133.25 125.38 L161.62 154.38 L171.25 155.25 L177.00 150.00Z M218.38 55.62 L124.88 84.12 L81.25 76.12 L111.75 104.88 L136.88 109.12Z M45.25 40.75 L64.75 59.00 L124.12 73.00 L216.75 47.88 L231.12 41.75 L227.62 40.25Z';

function liveryTexture() {
  const W = 2048, H = 1024, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  // base: warm white with a faint panel grid
  g.fillStyle = '#eef1f5'; g.fillRect(0, 0, W, H);
  g.strokeStyle = 'rgba(70,82,98,.10)'; g.lineWidth = 2;
  for (let y = 40; y < H; y += 74) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
  // u (canvas x): 0.5 top, 0.75 right side (+z), 0.25 left side (-z), 0/1 bottom.  v (canvas y): top = nose.
  const ux = u => u * W, vy = v => (1 - v) * H;
  // belly in light grey
  g.fillStyle = '#d9dee5'; g.fillRect(0, 0, ux(0.12), H); g.fillRect(ux(0.88), 0, W - ux(0.88), H);
  // navy cheat line and orange pin stripe on both sides
  [[0.795, 0.205]].forEach(([a, b]) => {
    g.fillStyle = '#18344D'; g.fillRect(ux(a) - 14, vy(0.86), 28, vy(0.1) - vy(0.86)); g.fillRect(ux(b) - 14, vy(0.86), 28, vy(0.1) - vy(0.86));
    g.fillStyle = '#F07A22'; g.fillRect(ux(a) + 20, vy(0.84), 7, vy(0.14) - vy(0.84)); g.fillRect(ux(b) - 27, vy(0.84), 7, vy(0.14) - vy(0.84));
  });
  // passenger windows: one row each side, cabin from v = 0.24 to 0.70
  g.fillStyle = '#24313f';
  for (let v = 0.25; v < 0.70; v += 0.0165) { [0.705, 0.295].forEach(u => { g.beginPath(); g.ellipse(ux(u), vy(v), 9, 6.5, 0, 0, Math.PI * 2); g.fill(); }); }
  // doors
  g.strokeStyle = 'rgba(40,52,66,.55)'; g.lineWidth = 3;
  [0.72, 0.235].forEach(v => [0.7, 0.3].forEach(u => g.strokeRect(ux(u) - 24, vy(v) - 30, 48, 60)));
  // flight deck windows (around the top, behind the nose)
  g.fillStyle = '#1b2633';
  g.beginPath(); g.moveTo(ux(0.36), vy(0.775)); g.lineTo(ux(0.64), vy(0.775)); g.lineTo(ux(0.6), vy(0.748)); g.lineTo(ux(0.4), vy(0.748)); g.closePath(); g.fill();
  // VYADH title on the right side (+z), reading towards the nose
  g.save(); g.translate(ux(0.648), vy(0.47)); g.rotate(-Math.PI / 2); g.fillStyle = 'rgba(24,52,77,.85)';
  g.font = '600 50px Archivo, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  if (g.letterSpacing !== undefined) g.letterSpacing = '10px';
  g.fillText('VYADH  AEROSPACE', 0, 0); g.restore();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function finLogoTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 512; const g = c.getContext('2d');
  g.translate(256, 250); g.scale(1.35, 1.35); g.translate(-138, -98); g.fillStyle = '#F4F6F9'; g.fill(new Path2D(MARK), 'evenodd');
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function glowTexture(inner, outer) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, inner); gr.addColorStop(0.4, outer); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/* thin lifting surface from a planform outline (points in the surface's own x, s plane) */
function surface(points, thick, mat) {
  const sh = new THREE.Shape(points.map(p => V2(p[0], p[1])));
  const geo = new THREE.ExtrudeGeometry(sh, { depth: thick, bevelEnabled: true, bevelThickness: thick * 0.45, bevelSize: thick * 0.6, bevelSegments: 3, curveSegments: 4 });
  geo.translate(0, 0, -thick / 2); geo.computeVertexNormals();
  return new THREE.Mesh(geo, mat);
}

export function buildSST(opts = {}) {
  const clip = opts.clip || [];
  const root = new THREE.Group(); root.name = 'VSA-1';
  const skin = new THREE.MeshStandardMaterial({ map: liveryTexture(), metalness: 0.28, roughness: 0.34, clippingPlanes: clip });
  const white = new THREE.MeshStandardMaterial({ color: 0xeef1f5, metalness: 0.25, roughness: 0.36, clippingPlanes: clip });
  const navy = new THREE.MeshStandardMaterial({ color: 0x18344d, metalness: 0.35, roughness: 0.4, clippingPlanes: clip });
  const metal = new THREE.MeshStandardMaterial({ color: 0x6f7886, metalness: 0.85, roughness: 0.3, clippingPlanes: clip, side: THREE.DoubleSide });
  const dark = new THREE.MeshStandardMaterial({ color: 0x141a22, metalness: 0.5, roughness: 0.5, clippingPlanes: clip, side: THREE.DoubleSide });

  /* fuselage */
  const pts = []; const NP = 120;
  for (let i = 0; i <= NP; i++) { const x = -5 + 10 * i / NP; pts.push(V2(Math.max(radius(x), 0.0005), x)); }
  const fgeo = new THREE.LatheGeometry(pts, 96); fgeo.rotateZ(-Math.PI / 2); fgeo.rotateX(Math.PI / 2);
  const fuselage = new THREE.Mesh(fgeo, skin); root.add(fuselage);

  /* cranked (ogee-like) delta wing, low on the fuselage */
  const half = [[1.65, 0], [0.25, 0.42], [-2.15, 1.52], [-3.5, 2.22], [-3.92, 2.3], [-4.18, 2.3], [-4.62, 0.34], [-4.66, 0]];
  const outline = half.concat(half.slice(1, -1).reverse().map(p => [p[0], -p[1]]));
  const wing = surface(outline, 0.05, white); wing.rotation.x = Math.PI / 2; wing.position.y = -0.17; root.add(wing);
  /* navy wing-tip and leading-edge accent */
  const tip = surface([[-3.5, 2.22], [-3.92, 2.3], [-4.18, 2.3], [-4.05, 1.98]], 0.056, navy); tip.rotation.x = Math.PI / 2; tip.position.y = -0.17; root.add(tip);
  const tip2 = surface([[-3.5, -2.22], [-4.05, -1.98], [-4.18, -2.3], [-3.92, -2.3]], 0.056, navy); tip2.rotation.x = Math.PI / 2; tip2.position.y = -0.17; root.add(tip2);

  /* vertical fin and small horizontal tail */
  const fin = surface([[-3.05, 0.12], [-4.3, 1.38], [-4.82, 1.38], [-5.0, 0.12]], 0.036, white); root.add(fin);
  const finCap = surface([[-4.22, 1.3], [-4.3, 1.38], [-4.82, 1.38], [-4.81, 1.3]], 0.04, navy); root.add(finCap);
  const logoMat = new THREE.MeshBasicMaterial({ map: finLogoTexture(), transparent: true, depthWrite: false, clippingPlanes: clip });
  const logoBg = surface([[-3.62, 0.62], [-4.12, 1.12], [-4.62, 1.12], [-4.72, 0.62]], 0.046, navy); root.add(logoBg);
  [1, -1].forEach(sd => { const p = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.62), logoMat); p.position.set(-4.24, 0.87, sd * 0.052); if (sd < 0) p.rotation.y = Math.PI; root.add(p); });
  const htail = surface([[-4.3, 0], [-4.82, 0.78], [-5.05, 0.78], [-5.02, 0]].concat([[-5.05, -0.78], [-4.82, -0.78]]), 0.03, white);
  htail.rotation.x = Math.PI / 2; htail.position.y = 0.02; root.add(htail);

  /* four engines with axisymmetric spike inlets, under the wing */
  const nac = []; const nL = 1.55;
  for (let i = 0; i <= 24; i++) { const t = i / 24, y = t * nL; let r;
    if (t < 0.12) r = 0.098 + 0.03 * (t / 0.12); else if (t < 0.86) r = 0.128 + 0.008 * Math.sin(Math.PI * (t - 0.12) / 0.74); else r = 0.128 - 0.012 * ((t - 0.86) / 0.14);
    nac.push(V2(r, y)); }
  const nGeo = new THREE.LatheGeometry(nac, 48); nGeo.rotateZ(-Math.PI / 2);
  const spike = [V2(0.0005, nL + 0.13), V2(0.045, nL - 0.02), V2(0.07, nL - 0.22), V2(0.07, nL - 0.5), V2(0.0005, nL - 0.5)];
  const sGeo = new THREE.LatheGeometry(spike, 32); sGeo.rotateZ(-Math.PI / 2);
  const noz = new THREE.LatheGeometry([V2(0.0005, 0.06), V2(0.088, 0.06), V2(0.096, 0.0), V2(0.0005, 0.0)], 32); noz.rotateZ(-Math.PI / 2);
  const engines = [];
  [[0.8, -4.62], [1.36, -4.5]].forEach(([z, x0]) => [1, -1].forEach(sd => {
    const g = new THREE.Group(); g.position.set(x0, -0.34, sd * z);
    g.add(new THREE.Mesh(nGeo, white)); g.add(new THREE.Mesh(sGeo, metal)); g.add(new THREE.Mesh(noz, dark));
    const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.12, 0.026), white); pylon.position.set(0.72, 0.13, 0); g.add(pylon);
    root.add(g); engines.push(g);
  }));

  /* CFD surface mesh overlay (for the "scan" reveal and the mesh view) */
  const wirePts = []; for (let i = 0; i <= 40; i++) { const x = -5 + 10 * i / 40; wirePts.push(V2(Math.max(radius(x) * 1.012, 0.0005), x)); }
  const wGeo = new THREE.LatheGeometry(wirePts, 28); wGeo.rotateZ(-Math.PI / 2);
  const wireMat = new THREE.LineBasicMaterial({ color: 0x9fd2ff, transparent: true, opacity: 0, depthWrite: false });
  const wire = new THREE.LineSegments(new THREE.WireframeGeometry(wGeo), wireMat); root.add(wire);
  const wingWire = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.ShapeGeometry(new THREE.Shape(outline.map(p => V2(p[0], p[1]))), 2)), wireMat);
  wingWire.rotation.x = Math.PI / 2; wingWire.position.y = -0.14; root.add(wingWire);

  /* Mach cone from the nose (half-angle asin(1/M)) and a weaker tail cone */
  const mu = Math.asin(1 / SPEC.M), coneLen = opts.coneLen || 9;
  const coneMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { uT: { value: 0 }, uI: { value: 0 }, uC: { value: new THREE.Color(0x8fd0ff) } },
    vertexShader: 'varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main(){ vUv=uv; vec4 mv=modelViewMatrix*vec4(position,1.); vN=normalize(normalMatrix*normal); vV=normalize(-mv.xyz); gl_Position=projectionMatrix*mv; }',
    fragmentShader: 'uniform float uT; uniform float uI; uniform vec3 uC; varying vec2 vUv; varying vec3 vN; varying vec3 vV;\n' +
      'void main(){ float along=vUv.y; float fall=pow(along,1.6); float rim=1.-abs(dot(vN,vV)); rim=pow(rim,2.2);\n' +
      ' float bands=0.6+0.4*sin(along*46.-uT*3.); float a=uI*fall*(0.10+0.55*rim)*bands; gl_FragColor=vec4(uC*a,a); }'
  });
  const coneGeo = new THREE.ConeGeometry(coneLen * Math.tan(mu), coneLen, 96, 24, true);
  coneGeo.translate(0, -coneLen / 2, 0); coneGeo.rotateZ(-Math.PI / 2);
  const machCone = new THREE.Mesh(coneGeo, coneMat); machCone.position.x = 5.02; root.add(machCone);
  const tailGeo = new THREE.ConeGeometry(coneLen * 0.55 * Math.tan(mu), coneLen * 0.55, 72, 12, true);
  tailGeo.translate(0, -coneLen * 0.275, 0); tailGeo.rotateZ(-Math.PI / 2);
  const tailCone = new THREE.Mesh(tailGeo, coneMat); tailCone.position.x = -4.6; tailCone.scale.setScalar(0.9); root.add(tailCone);

  /* contrails from the four nozzles */
  const trails = new THREE.Group(); root.add(trails);
  const NT = opts.trail || 1500, tPos = new Float32Array(NT * 3), tCol = new Float32Array(NT * 3), tLife = new Float32Array(NT);
  const tGeo = new THREE.BufferGeometry(); tGeo.setAttribute('position', new THREE.BufferAttribute(tPos, 3)); tGeo.setAttribute('color', new THREE.BufferAttribute(tCol, 3));
  const tMat = new THREE.PointsMaterial({ size: 0.27, map: glowTexture('rgba(255,255,255,1)', 'rgba(190,220,255,.45)'), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const trailPts = new THREE.Points(tGeo, tMat); trails.add(trailPts);
  const src = engines.map(e => e.position.clone().add(new THREE.Vector3(-0.02, 0, 0)));
  const spawn = (i, pre) => { const e = src[i % src.length]; tLife[i] = pre ? Math.random() : 0;
    tPos[i * 3] = e.x - (pre ? tLife[i] * 7 : 0); tPos[i * 3 + 1] = e.y + (Math.random() - 0.5) * 0.04; tPos[i * 3 + 2] = e.z + (Math.random() - 0.5) * 0.04; };
  for (let i = 0; i < NT; i++) spawn(i, true);
  const ribMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uI: { value: 0 }, uT: { value: 0 } },
    vertexShader: 'varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main(){ vUv=uv; vec4 mv=modelViewMatrix*vec4(position,1.); vN=normalize(normalMatrix*normal); vV=normalize(-mv.xyz); gl_Position=projectionMatrix*mv; }',
    fragmentShader: 'uniform float uI; uniform float uT; varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main(){ float y=vUv.y; float core=pow(abs(dot(vN,vV)),1.4);\n' +
      ' float a=uI*pow(y,2.2)*core*(0.82+0.18*sin((1.-y)*40.+uT*6.))*0.55; gl_FragColor=vec4(vec3(0.92,0.96,1.)*a,a); }' });
  const ribGeo = new THREE.CylinderGeometry(0.05, 0.2, 8, 24, 16, true); ribGeo.translate(0, -4, 0); ribGeo.rotateZ(-Math.PI / 2);
  engines.forEach(e => { const m = new THREE.Mesh(ribGeo, ribMat); m.position.copy(e.position).add(new THREE.Vector3(-0.02, 0, 0)); trails.add(m); });
  const exhaust = engines.map(e => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture('rgba(255,244,230,1)', 'rgba(255,160,90,.5)'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    s.position.copy(e.position).add(new THREE.Vector3(-0.08, 0, 0)); s.scale.set(0.34, 0.24, 1); root.add(s); return s; });

  /* named points for callouts (model coordinates) */
  const anchors = {
    nose: new THREE.Vector3(4.2, 0.1, 0), cockpit: new THREE.Vector3(2.7, radius(2.7) * 0.9, 0.06),
    inlet: new THREE.Vector3(-2.98, -0.34, 1.36), wing: new THREE.Vector3(-3.3, -0.15, 2.05), cabin: new THREE.Vector3(0.0, 0.2, 0.22),
    waist: new THREE.Vector3(-1.3, 0.05, radius(-1.3)), fin: new THREE.Vector3(-4.4, 1.15, 0.02), cone: new THREE.Vector3(1.0, 2.6, 0)
  };

  let trailI = 0;
  function update(t, dt) {
    coneMat.uniforms.uT.value = t;
    trailI = Math.min(1, trailI + dt / 1.2);
    for (let i = 0; i < NT; i++) {
      tLife[i] += dt * (0.55 + (i % 5) * 0.05); if (tLife[i] >= 1) spawn(i, false);
      const k = tLife[i]; tPos[i * 3] -= dt * 7.5; tPos[i * 3 + 1] += (Math.random() - 0.5) * dt * 0.08; tPos[i * 3 + 2] += (Math.random() - 0.5) * dt * 0.08 * (1 + k * 3);
      const a = trailI * (1 - k) * (k < 0.06 ? k / 0.06 : 1) * 0.3; tCol[i * 3] = a; tCol[i * 3 + 1] = a; tCol[i * 3 + 2] = a * 1.05;
    }
    tGeo.attributes.position.needsUpdate = true; tGeo.attributes.color.needsUpdate = true;
    exhaust.forEach((s, i) => s.material.opacity = trailI * (0.75 + 0.25 * Math.sin(t * 24 + i)));
    ribMat.uniforms.uI.value = trailI; ribMat.uniforms.uT.value = t;
  }
  return { root, fuselage, wing, fin, engines, wire, wireMat, machCone, tailCone, coneMat, trails, anchors, update,
    setMach(M) { const k = Math.tan(Math.asin(1 / M)) / Math.tan(mu); machCone.scale.set(1, k, k); tailCone.scale.set(0.9, 0.9 * k, 0.9 * k); },
    setShock(v) { coneMat.uniforms.uI.value = v; }, setWire(v) { wireMat.opacity = v; }, setTrails(on) { trails.visible = on; exhaust.forEach(s => s.visible = on); } };
}
