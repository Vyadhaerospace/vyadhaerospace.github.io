/* Vyadh Orbit Lab: controls, the 3D view (three.js), the ground track, the Hohmann planner and the lab record.
   The orbital mechanics is in orbit-core.js (window.VOrbit). */
import * as THREE from './three.module.min.js?v=4d8e72af';
import { OrbitControls } from './OrbitControls.js?v=d3108a6a';

const O = window.VOrbit, D = O.D, RE = O.RE, $ = id => document.getElementById(id);
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const FONT = 'Archivo, system-ui, -apple-system, "Segoe UI", sans-serif';
const n = (v, d) => (v == null || !isFinite(v)) ? '–' : Number(v).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
const GS = { name: 'Bengaluru', lat: 12.97 * D, lon: 77.59 * D };
/* The simulation starts at the real date and time the page was opened: Earth's rotation from mean sidereal time,
   the Sun from the low-precision formula of the Astronomical Almanac (good to about 0.01 degree). */
const EPOCH = Date.now(), JD0 = EPOCH / 86400000 + 2440587.5;
const GMST0 = ((((280.46061837 + 360.98564736629 * (JD0 - 2451545.0)) % 360) + 360) % 360) * D;
function sunECI(tt) { const nd = JD0 + tt / 86400 - 2451545.0, L = (280.460 + 0.9856474 * nd) * D, g = (357.528 + 0.9856003 * nd) * D, lam = L + (1.915 * Math.sin(g) + 0.020 * Math.sin(2 * g)) * D, eps = (23.439 - 0.0000004 * nd) * D; return [Math.cos(lam), Math.cos(eps) * Math.sin(lam), Math.sin(eps) * Math.sin(lam)]; }
const GR = (r, tt) => O.ground(r, tt, GMST0);
const EMIN = 10 * D;

const PRESETS = {
  iss: { name: 'ISS-like orbit', hp: 415, ha: 422, i: 51.64, raan: 30, argp: 0 },
  sso: { name: 'Sun-synchronous, 700 km', hp: 700, ha: 700, i: 98.19, raan: 20, argp: 0 },
  mol: { name: 'Molniya', hp: 600, ha: 39750, i: 63.43, raan: 60, argp: 270 },
  gps: { name: 'GPS-like, 20,180 km', hp: 20180, ha: 20180, i: 55, raan: 0, argp: 0 },
  geo: { name: 'Geostationary', hp: 35786, ha: 35786, i: 0, raan: 0, argp: 0 },
  gto: { name: 'Geostationary transfer', hp: 180, ha: 35786, i: 20, raan: 40, argp: 180 }
};
const SL = [
  { k: 'hp', label: 'Perigee altitude', min: 150, max: 40000, log: 1, f: v => n(v, 0) + ' km' },
  { k: 'ha', label: 'Apogee altitude', min: 150, max: 60000, log: 1, f: v => n(v, 0) + ' km' },
  { k: 'i', label: 'Inclination', min: 0, max: 180, step: 0.01, f: v => n(v, 2) + '°', help: 'Above 90° the satellite flies westward (retrograde).' },
  { k: 'raan', label: 'Right ascension of the ascending node', min: 0, max: 360, step: 0.5, f: v => n(v, 1) + '°' },
  { k: 'argp', label: 'Argument of perigee', min: 0, max: 360, step: 0.5, f: v => n(v, 1) + '°' }
];
let S = {}, EL = null, t = 0, speed = 300, playing = !RM, last = 0, passes = null, bakeTrack = true;

/* ---------- state ---------- */
function setPreset(k) { S = Object.assign({ preset: k, j2: true }, PRESETS[k]); if (k === 'sso') { const e = O.elements(el0()); S.i = O.ssoInclination(e.a, e.e) / D; } }
function el0() { return { hp: S.hp, ha: S.ha, i: S.i * D, raan: S.raan * D, argp: S.argp * D, M0: 0 }; }
function fromURL() {
  const q = new URLSearchParams(location.search); if (!q.has('hp')) return false;
  setPreset('iss'); S.preset = '';
  SL.forEach(s => { const v = parseFloat(q.get(s.k)); if (isFinite(v)) S[s.k] = Math.min(s.max, Math.max(s.min, v)); });
  if (S.ha < S.hp) S.ha = S.hp; S.j2 = q.get('j2') !== '0'; return true;
}
function link() { const q = new URLSearchParams({ j2: S.j2 ? 1 : 0 }); SL.forEach(s => q.set(s.k, +(+S[s.k]).toPrecision(6))); return location.origin + location.pathname + '?' + q.toString(); }

/* ---------- controls ---------- */
const toX = (s, v) => s.log ? Math.round(1000 * Math.log(v / s.min) / Math.log(s.max / s.min)) : v;
const fromX = (s, x) => s.log ? s.min * Math.pow(s.max / s.min, x / 1000) : +x;
$('sliders').innerHTML = SL.map(s => `<div class="sl"><label for="s_${s.k}">${s.label} <b id="v_${s.k}"></b></label><input id="s_${s.k}" type="range" ${s.log ? 'min="0" max="1000" step="1"' : `min="${s.min}" max="${s.max}" step="${s.step}"`}>${s.help ? `<small>${s.help}</small>` : ''}</div>`).join('');
SL.forEach(s => $('s_' + s.k).addEventListener('input', e => {
  let v = fromX(s, e.target.value); if (s.log) v = v < 1000 ? Math.round(v) : Math.round(v / 10) * 10;
  S[s.k] = v; if (s.k === 'hp' && S.ha < v) S.ha = v; if (s.k === 'ha' && S.hp > v) S.hp = v;
  S.preset = ''; toControls(); update(false);
}));
function toControls() {
  SL.forEach(s => { $('s_' + s.k).value = toX(s, S[s.k]); $('v_' + s.k).textContent = s.f(S[s.k]); });
  document.querySelectorAll('#pre button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === S.preset));
  document.querySelectorAll('#j2 button').forEach(b => b.setAttribute('aria-pressed', (b.dataset.v === '1') === S.j2));
}
function seg(id, fn) { $(id).addEventListener('click', e => { const b = e.target.closest('button'); if (b) fn(b.dataset.v); }); }
seg('pre', v => { setPreset(v); toControls(); update(true); });
seg('j2', v => { S.j2 = v === '1'; S.preset = ''; toControls(); update(false); });
const SP = { min: 1, max: 300000 };
$('spd').addEventListener('input', e => { speed = SP.min * Math.pow(SP.max / SP.min, e.target.value / 1000); spdLabel(); });
function spdLabel() { $('spdv').textContent = speed < 100 ? n(speed, 0) + '×' : speed < 10000 ? n(Math.round(speed / 10) * 10, 0) + '×' : n(speed / 1000, 0) + ',000×'; }
function setSpeed(v) { speed = Math.min(SP.max, Math.max(SP.min, v)); $('spd').value = Math.round(1000 * Math.log(speed / SP.min) / Math.log(SP.max / SP.min)); spdLabel(); }
$('follow').addEventListener('click', () => setFollow(!(G3 && G3.follow)));
$('play').addEventListener('click', () => { playing = !playing; $('play').textContent = playing ? 'Pause' : 'Play'; });
$('sso').addEventListener('click', () => { const e = O.elements(el0()), i = O.ssoInclination(e.a, e.e); if (i == null) { flash('No inclination makes this orbit sun-synchronous: it is too high. Lower the apogee below about 5,900 km.'); return; } S.i = i / D; S.j2 = true; S.preset = ''; toControls(); update(false); flash(`Inclination set to ${n(S.i, 2)}°: the node now turns 0.986° a day, with the Sun.`); });
$('frz').addEventListener('click', () => { S.i = S.i > 90 ? 180 - O.CRIT / D : O.CRIT / D; S.j2 = true; S.preset = ''; toControls(); update(false); flash(`Inclination set to ${n(S.i, 2)}°: the perigee no longer drifts.`); });
$('reset').addEventListener('click', () => { setPreset(S.preset || 'iss'); toControls(); update(true); });
$('copy').addEventListener('click', () => { const u = link(); (navigator.clipboard ? navigator.clipboard.writeText(u) : Promise.reject()).then(() => flash('Link copied.'), () => prompt('Copy this link', u)); });
function flash(tx) { const m = $('flash'); m.textContent = tx; m.classList.add('on'); clearTimeout(m._t); m._t = setTimeout(() => m.classList.remove('on'), 4500); }

/* ---------- solve ---------- */
function update(reframe) {
  EL = O.elements(el0()); t = 0;
  setSpeed(Math.max(30, EL.T / 22));
  outputs(); scanPasses(); checks(); bakeTrack = true;
  if (G3) { if (reframe) { if (G3.follow) setFollow(false); else frame(); } else buildTube(); }
  drawMap(); hohDraw();
}
function scanPasses() {
  let c = 0, inv = false, first = null;
  for (let s = 0; s <= 86400; s += 20) { const st = O.state(EL, s, S.j2), g = GR(st.r, s), v = O.elevation(g.ecef, GS.lat, GS.lon) > EMIN; if (v && !inv) { c++; if (first == null) first = s; } inv = v; }
  passes = { count: c, first };
}
function outputs() {
  const e = EL, dn = e.raanDot / D * 86400, dw = e.argpDot / D * 86400, sso = Math.abs(dn - 0.9856) < 0.01;
  const hmax = e.ra - RE, fp = O.footprint(e.rp, EMIN) * RE, fpa = O.footprint(e.ra, EMIN) * RE;
  const T = [
    ['Orbital period', e.T < 7200 ? n(e.T / 60, 2) + ' min' : n(e.T / 3600, 3) + ' h', n(86400 / e.T, 2) + ' revolutions a day'],
    ['Speed', n(e.vp, 3) + ' km/s', e.e > 1e-4 ? 'At perigee; ' + n(e.va, 3) + ' km/s at apogee' : 'Circular orbit'],
    ['Size and shape', 'a = ' + n(e.a, 0) + ' km', 'e = ' + n(e.e, 4) + (hmax > 34000 ? '' : '')],
    ['Node drift from J2', (dn > 0 ? '+' : '') + n(dn, 3) + '°/day', !S.j2 ? 'Switched off in the view' : sso ? '<span class="lv lv1">Sun-synchronous</span>' : Math.abs(dn) < 0.01 ? 'The orbit plane stays put' : dn < 0 ? 'The orbit plane turns westward' : 'The orbit plane turns eastward'],
    ['Perigee drift from J2', (dw > 0 ? '+' : '') + n(dw, 3) + '°/day', !S.j2 ? 'Switched off in the view' : e.e < 1e-4 ? 'No perigee to drift: circular' : Math.abs(dw) < 0.01 ? '<span class="lv lv1">Frozen perigee</span>' : 'Perigee moves around the orbit'],
    ['Highest latitude', n(S.i > 90 ? 180 - S.i : S.i, 2) + '°', S.i > 90 ? 'Retrograde orbit' : S.i < 0.01 ? 'Stays over the equator' : 'The ground track reaches ±' + n(S.i > 90 ? 180 - S.i : S.i, 1) + '°'],
    ['Coverage radius', n(fp, 0) + ' km', e.e > 1e-4 ? 'At perigee; ' + n(fpa, 0) + ' km at apogee. 10° elevation' : 'On the ground, for 10° elevation'],
    ['Passes over ' + GS.name, n(passes ? passes.count : 0, 0), 'In the first 24 hours, above 10° elevation']
  ];
  $('out').innerHTML = T.map(x => `<div><span>${x[0]}</span><b>${x[1]}</b><small>${x[2]}</small></div>`).join('');
}

/* ---------- land outlines: unwrap across the date line, close polar polygons, draw three copies ---------- */
function landPath(x, X, Y) {
  x.beginPath();
  LAND.forEach(poly => {
    const u = []; let off = 0, prev = null;
    poly.forEach(p => { let lo = p[0] + off; if (prev != null) { while (lo - prev > 180) { off -= 360; lo -= 360; } while (prev - lo > 180) { off += 360; lo += 360; } } u.push([lo, p[1]]); prev = lo; });
    if (Math.abs(u[u.length - 1][0] - u[0][0]) > 300) { const pl = u.reduce((a, p) => a + p[1], 0) < 0 ? -90 : 90; u.push([u[u.length - 1][0], pl], [u[0][0], pl]); }
    [-360, 0, 360].forEach(sh => { u.forEach((p, k) => k ? x.lineTo(X(p[0] + sh), Y(p[1])) : x.moveTo(X(p[0] + sh), Y(p[1]))); x.closePath(); });
  });
}

/* ---------- 3D view ---------- */
let G3 = null;
const S3 = (x, y, z) => new THREE.Vector3(x / RE, z / RE, -y / RE);
function labelSprite(text, color) {
  const c = document.createElement('canvas'), cx = c.getContext('2d'), fs = 44; cx.font = `500 ${fs}px ${FONT}`;
  const w = Math.ceil(cx.measureText(text).width) + 36; c.width = w; c.height = fs + 26;
  cx.font = `500 ${fs}px ${FONT}`; cx.fillStyle = 'rgba(15,16,18,.72)'; cx.beginPath(); cx.roundRect ? cx.roundRect(0, 0, w, c.height, 14) : cx.rect(0, 0, w, c.height); cx.fill();
  cx.fillStyle = color; cx.textBaseline = 'middle'; cx.fillText(text, 18, c.height / 2 + 2);
  const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, depthTest: false, transparent: true, sizeAttenuation: false }));
  const h = 0.034; sp.scale.set(h * w / c.height, h, 1); sp.center.set(-0.08, 0.5); sp.renderOrder = 10; return sp;
}
function glowTex(r, g, b) { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), gr = x.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, `rgba(${r},${g},${b},1)`); gr.addColorStop(0.25, `rgba(${r},${g},${b},.55)`); gr.addColorStop(1, `rgba(${r},${g},${b},0)`); x.fillStyle = gr; x.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
function satelliteModel() {
  /* a small Earth-observation satellite: gold-foil bus, two solar wings, a downward antenna. Not to scale. */
  const g = new THREE.Group(), gold = new THREE.MeshStandardMaterial({ color: 0xD4A94E, metalness: 0.6, roughness: 0.38 }), grey = new THREE.MeshStandardMaterial({ color: 0x9AA3AD, metalness: 0.7, roughness: 0.4 }), white = new THREE.MeshStandardMaterial({ color: 0xE8ECEF, metalness: 0.1, roughness: 0.5, side: THREE.DoubleSide });
  const c = document.createElement('canvas'); c.width = 256; c.height = 80; const x = c.getContext('2d'); x.fillStyle = '#282B30'; x.fillRect(0, 0, 256, 80);
  for (let i = 0; i < 16; i++) for (let j = 0; j < 5; j++) { const gr = x.createLinearGradient(i * 16, j * 16, i * 16 + 15, j * 16 + 15); gr.addColorStop(0, '#464B53'); gr.addColorStop(1, '#363A40'); x.fillStyle = gr; x.fillRect(i * 16 + 1, j * 16 + 1, 14, 14); }
  const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace;
  const cell = new THREE.MeshStandardMaterial({ map: tx, metalness: 0.25, roughness: 0.3, side: THREE.DoubleSide });
  g.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1.3), gold));
  const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 4.8, 6), grey); boom.rotation.z = Math.PI / 2; g.add(boom);
  [-1, 1].forEach(sx => { const w = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.04, 1.0), cell); w.position.x = sx * 2.35; g.add(w); });
  const dish = new THREE.Mesh(new THREE.SphereGeometry(0.42, 20, 8, 0, Math.PI * 2, 0, 0.85), white); dish.rotation.x = Math.PI / 2; dish.position.z = -0.95; g.add(dish);
  const feed = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.5, 6), grey); feed.rotation.x = Math.PI / 2; feed.position.z = -0.9; g.add(feed);
  return g;
}
function earthTexture(land) {
  const W = 2048, H = 1024, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  const oc = x.createLinearGradient(0, 0, 0, H); oc.addColorStop(0, '#373B42'); oc.addColorStop(0.5, '#2D3036'); oc.addColorStop(1, '#373B42'); x.fillStyle = oc; x.fillRect(0, 0, W, H);
  const X = lo => (lo + 180) / 360 * W, Y = la => (90 - la) / 180 * H;
  landPath(x, X, Y);
  x.fillStyle = '#4C7A63'; x.fill('evenodd'); x.strokeStyle = 'rgba(190,225,205,.55)'; x.lineWidth = 1.4; x.stroke();
  x.globalCompositeOperation = 'source-atop'; const ic = x.createLinearGradient(0, 0, 0, H); ic.addColorStop(0, 'rgba(225,236,242,.95)'); ic.addColorStop(0.14, 'rgba(225,236,242,.55)'); ic.addColorStop(0.24, 'rgba(225,236,242,0)'); ic.addColorStop(0.78, 'rgba(225,236,242,0)'); ic.addColorStop(0.86, 'rgba(225,236,242,.7)'); ic.addColorStop(1, 'rgba(225,236,242,.95)'); x.fillStyle = ic; x.fillRect(0, 0, W, H);
  x.globalCompositeOperation = 'source-over'; x.strokeStyle = 'rgba(200,225,245,.10)'; x.lineWidth = 1.2;
  for (let lo = -180; lo <= 180; lo += 30) { x.beginPath(); x.moveTo(X(lo), 0); x.lineTo(X(lo), H); x.stroke(); }
  for (let la = -60; la <= 60; la += 30) { x.beginPath(); x.moveTo(0, Y(la)); x.lineTo(W, Y(la)); x.stroke(); }
  x.strokeStyle = 'rgba(245,166,35,.35)'; x.beginPath(); x.moveTo(0, Y(0)); x.lineTo(W, Y(0)); x.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function init3D(land) {
  const cv = $('v3'); let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, preserveDrawingBuffer: true }); } catch (e) { $('nogl').hidden = false; return; }
  const mobile = innerWidth < 760; renderer.setPixelRatio(Math.min(devicePixelRatio || 1, mobile ? 1.5 : 2)); renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(0x0C0D0E, 1);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(40, 2, 0.01, 2000);
  const controls = new OrbitControls(camera, cv); controls.enableDamping = true; controls.dampingFactor = 0.08; controls.minDistance = 1.5; controls.maxDistance = 60; controls.enablePan = false;
  scene.add(new THREE.AmbientLight(0x9bb4d0, 0.22)); const sun = new THREE.DirectionalLight(0xfff4e6, 3.0); scene.add(sun);
  const earthshine = new THREE.PointLight(0x5d86c0, 1.4, 0, 0); scene.add(earthshine); /* light reflected up from Earth onto the satellite */
  /* stars: two brightness classes with slightly different colours */
  const rnd = (a => () => (a = (a * 16807) % 2147483647) / 2147483647)(7);
  [[2600, 1.1, 0.55], [260, 2.2, 0.9]].forEach(([N, size, op]) => { const sp = [], cl = [];
    for (let k = 0; k < N; k++) { const u = rnd() * 2 - 1, th = rnd() * Math.PI * 2, s = Math.sqrt(1 - u * u), w = rnd(); sp.push(800 * s * Math.cos(th), 800 * u, 800 * s * Math.sin(th)); cl.push(0.78 + 0.22 * w, 0.82 + 0.12 * w, 1 - 0.25 * w * w); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); sg.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3));
    scene.add(new THREE.Points(sg, new THREE.PointsMaterial({ vertexColors: true, size, sizeAttenuation: false, transparent: true, opacity: op, depthWrite: false }))); });
  /* Earth: NASA Blue Marble by day, NASA city lights by night, sunglint on the oceans */
  const big = !mobile && renderer.capabilities.maxTextureSize >= 4096, loader = new THREE.TextureLoader(), aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const blank = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); blank.needsUpdate = true;
  const EU = { dayMap: { value: earthTexture(land) }, nightMap: { value: blank }, waterMap: { value: blank }, sunDir: { value: new THREE.Vector3(1, 0, 0) } };
  const load = (url, key, srgb) => loader.load(url, tx => { if (srgb) tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = aniso; EU[key].value = tx; });
  load(big ? 'earth-day-4k.jpg' : 'earth-day-2k.jpg', 'dayMap', true); load('earth-lights-2k.jpg', 'nightMap', true); load('earth-water-1k.png', 'waterMap', false);
  const earth = new THREE.Mesh(new THREE.SphereGeometry(1, 160, 80), new THREE.ShaderMaterial({ uniforms: EU,
    vertexShader: 'varying vec2 vUv; varying vec3 vN; varying vec3 vP; void main(){ vUv = uv; vN = normalize(mat3(modelMatrix) * normal); vec4 wp = modelMatrix * vec4(position, 1.0); vP = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }',
    fragmentShader: `uniform sampler2D dayMap; uniform sampler2D nightMap; uniform sampler2D waterMap; uniform vec3 sunDir; varying vec2 vUv; varying vec3 vN; varying vec3 vP;
      void main(){ vec3 N = normalize(vN), S = normalize(sunDir), V = normalize(cameraPosition - vP);
        vec3 day = texture2D(dayMap, vUv).rgb, night = texture2D(nightMap, vUv).rgb; float w = texture2D(waterMap, vUv).r;
        float ndl = dot(N, S), lit = smoothstep(-0.10, 0.22, ndl);
        vec3 col = day * (0.03 + 1.2 * max(ndl, 0.0));
        vec3 H = normalize(S + V); col += vec3(1.0, 0.92, 0.8) * pow(max(dot(N, H), 0.0), 260.0) * w * 0.9 * lit;
        col += night * 2.2 * (1.0 - lit);
        float fr = pow(1.0 - max(dot(N, V), 0.0), 3.0); col += vec3(0.25, 0.5, 1.0) * fr * (0.05 + 0.85 * smoothstep(-0.25, 0.35, ndl)) * 0.75;
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }` })); scene.add(earth);
  const atm = new THREE.Mesh(new THREE.SphereGeometry(1.04, 96, 48), new THREE.ShaderMaterial({ side: THREE.BackSide, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, uniforms: { sunDir: EU.sunDir },
    vertexShader: 'varying vec3 vW; varying vec3 vV; void main(){ vec4 wp = modelMatrix * vec4(position, 1.0); vW = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - wp.xyz); gl_Position = projectionMatrix * viewMatrix * wp; }',
    fragmentShader: 'uniform vec3 sunDir; varying vec3 vW; varying vec3 vV; void main(){ float f = pow(1.0 - abs(dot(vW, vV)), 2.6); float d = smoothstep(-0.35, 0.3, dot(vW, normalize(sunDir))); gl_FragColor = vec4(0.32, 0.6, 1.0, 1.0) * f * (0.1 + 1.2 * d); }' }));
  scene.add(atm);
  /* the Sun, far away in its real direction */
  const sunG = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(255, 236, 200), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: false })); sunG.scale.set(0.1, 0.1, 1); scene.add(sunG);
  const sunC = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(255, 255, 250), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: false })); sunC.scale.set(0.022, 0.022, 1); scene.add(sunC);
  /* equatorial plane */
  const eqRing = new THREE.Mesh(new THREE.RingGeometry(1.06, 3, 128), new THREE.MeshBasicMaterial({ color: 0x7DB8F0, transparent: true, opacity: 0.05, side: THREE.DoubleSide, depthWrite: false }));
  eqRing.rotation.x = -Math.PI / 2; scene.add(eqRing);
  const eqLine = new THREE.LineLoop(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0xF5A623, transparent: true, opacity: 0.45 })); scene.add(eqLine);
  /* orbit, trail, satellite, markers */
  const orbitG = new THREE.Group(); orbitG.matrixAutoUpdate = false; scene.add(orbitG);
  const orbit = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: 0x7DB8F0, transparent: true, opacity: 0.85 })); orbitG.add(orbit);
  const TR = 160, trailG = new THREE.BufferGeometry(); trailG.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(TR * 3), 3));
  const tc = new Float32Array(TR * 3); for (let k = 0; k < TR; k++) { const a = k / (TR - 1); tc[3 * k] = 0.49 + 0.5 * a; tc[3 * k + 1] = 0.89 * a + 0.2 * (1 - a); tc[3 * k + 2] = 0.76 * a + 0.35 * (1 - a); }
  trailG.setAttribute('color', new THREE.Float32BufferAttribute(tc, 3));
  const trail = new THREE.Line(trailG, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 1 })); scene.add(trail);
  const sat = satelliteModel(); scene.add(sat);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(125, 227, 195), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: false }));
  halo.scale.set(0.05, 0.05, 1); halo.material.opacity = 0.55; scene.add(halo);
  const nadir = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), new THREE.LineDashedMaterial({ color: 0x7DE3C3, dashSize: 0.04, gapSize: 0.04, transparent: true, opacity: 0.6 })); scene.add(nadir);
  const dot = (c, r) => new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), new THREE.MeshBasicMaterial({ color: c }));
  const peri = dot(0x2BB58F, 1), apo = dot(0xF5A623, 1), node = dot(0xF5A623, 1); orbitG.add(peri, apo); scene.add(node);
  const lp = labelSprite('Perigee', '#7DE3C3'), la = labelSprite('Apogee', '#F5C46B'), ln = labelSprite('Ascending node', '#F5C46B'); orbitG.add(lp, la); scene.add(ln);
  const nodeLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), new THREE.LineDashedMaterial({ color: 0xF5A623, dashSize: 0.06, gapSize: 0.05, transparent: true, opacity: 0.55 })); scene.add(nodeLine);
  const gsDot = dot(0xF5C46B, 0.012); earth.add(gsDot);
  const gp = new THREE.Vector3(Math.cos(GS.lat) * Math.cos(GS.lon), Math.sin(GS.lat), -Math.cos(GS.lat) * Math.sin(GS.lon)); gsDot.position.copy(gp.clone().multiplyScalar(1.003));
  G3 = { renderer, scene, camera, controls, earth, sun, sunG, sunC, EU, eqRing, eqLine, orbitG, orbit, trail, sat, halo, nadir, peri, apo, node, lp, la, ln, nodeLine, cv, visible: true, dist: 5 };
  const ro = new ResizeObserver(resize3); ro.observe(cv.parentNode); resize3();
  if ('IntersectionObserver' in window) new IntersectionObserver(es => { G3.visible = es[0].isIntersecting; }).observe(cv);
  frame();
}
function resize3() { if (!G3) return; const w = G3.cv.parentNode.clientWidth, h = Math.round(w < 640 ? w * 0.95 : Math.min(560, w * 0.56)); G3.cv.style.height = h + 'px'; G3.renderer.setSize(w, h, false); G3.camera.aspect = w / h; G3.camera.updateProjectionMatrix(); }
function frame() {
  if (!G3) return; const ecc = EL.e > 0.2, fit = (ecc ? EL.a : EL.ra) / RE, asp = Math.min(1, G3.camera.aspect), d = Math.max(4.4, fit * (ecc ? 3.7 : 3.0)) / asp;
  const c = ecc ? (() => { const p = O.state(EL, 0, false), u = O.state(EL, EL.T / 2, false); return S3((p.r[0] + u.r[0]) / 2, (p.r[1] + u.r[1]) / 2, (p.r[2] + u.r[2]) / 2); })() : new THREE.Vector3();
  /* look at the orbit plane from about 30 degrees above it, broadside to the line of apsides, with north up */
  const cO = Math.cos(EL.raan), sO = Math.sin(EL.raan), ci = Math.cos(EL.i), si = Math.sin(EL.i), cw = Math.cos(EL.argp), sw = Math.sin(EL.argp);
  const b = new THREE.Vector3(-cO * sw - sO * cw * ci, cw * si, -(-sO * sw + cO * cw * ci)), nrm = new THREE.Vector3(sO * si, ci, cO * si);
  if (b.y < 0) b.negate(); const dir = nrm.clone().multiplyScalar(0.5).add(b.multiplyScalar(0.87)).add(new THREE.Vector3(0.12, 0.08, 0.12)).normalize();
  G3.dist = d; G3.controls.target.copy(c); G3.camera.position.copy(c).add(dir.multiplyScalar(d)); G3.controls.update();
  const ringR = Math.min(6.5, Math.max(1.5, EL.a / RE * 0.8)); G3.eqRing.geometry.dispose(); G3.eqRing.geometry = new THREE.RingGeometry(1.06, ringR, 160);
  const pts = []; for (let k = 0; k < 128; k++) { const a = k / 128 * Math.PI * 2; pts.push(new THREE.Vector3(ringR * Math.cos(a), 0, ringR * Math.sin(a))); } G3.eqLine.geometry.dispose(); G3.eqLine.geometry = new THREE.BufferGeometry().setFromPoints(pts);
  buildTube();
}
function setFollow(on) {
  if (!G3) return; G3.follow = on; $('follow').setAttribute('aria-pressed', on);
  if (on) { const st = O.state(EL, t, S.j2), v = S3(st.r[0], st.r[1], st.r[2]), up = v.clone().normalize(), vel = new THREE.Vector3(st.v[0], st.v[2], -st.v[1]).normalize();
    const sc = 0.0016; G3.sat.scale.setScalar(sc); G3.camera.near = 0.0004; G3.camera.updateProjectionMatrix(); G3.controls.minDistance = sc * 3; [G3.halo, G3.orbitG, G3.trail, G3.nadir, G3.node, G3.ln, G3.nodeLine, G3.eqRing, G3.eqLine].forEach(o => { o.visible = false; });
    G3.controls.target.copy(v); G3.camera.position.copy(v).add(up.multiplyScalar(sc * 6)).add(vel.multiplyScalar(-sc * 7)); G3.controls.update(); }
  else { G3.camera.near = 0.01; G3.camera.updateProjectionMatrix(); G3.controls.minDistance = 1.5; [G3.halo, G3.orbitG, G3.trail, G3.nadir, G3.eqRing, G3.eqLine].forEach(o => { o.visible = true; }); frame(); }
}
function buildTube() {
  /* the ellipse in its own (perifocal) frame; orientation is applied to the group every frame */
  const N = 360, pts = []; for (let k = 0; k < N; k++) { const nu = k / N * Math.PI * 2, rr = EL.p / (1 + EL.e * Math.cos(nu)) / RE; pts.push(new THREE.Vector3(rr * Math.cos(nu), rr * Math.sin(nu), 0)); }
  const curve = new THREE.CatmullRomCurve3(pts, true), rad = 0.0028 * G3.dist; G3.orbit.geometry.dispose(); G3.orbit.geometry = new THREE.TubeGeometry(curve, 720, rad, 6, true);
  const ms = 0.009 * G3.dist; G3.peri.scale.setScalar(ms); G3.apo.scale.setScalar(ms); G3.node.scale.setScalar(ms * 0.9);
  G3.peri.position.set(EL.rp / RE, 0, 0); G3.apo.position.set(-EL.ra / RE, 0, 0); G3.lp.position.copy(G3.peri.position); G3.la.position.copy(G3.apo.position);
  if (!G3.follow) G3.sat.scale.setScalar(0.013 * Math.max(1, G3.dist / 5));
}
function buildOrbitStatic() { if (G3) buildTube(); }
function orbitAt(tt) {
  const raan = EL.raan + (S.j2 ? EL.raanDot * tt : 0), w = EL.argp + (S.j2 ? EL.argpDot * tt : 0);
  const c1 = O.state({ a: 1, e: 0, p: 1, n: 1, i: EL.i, raan, argp: w, M0: 0 }, 0, false).r, c2 = (() => { const cO = Math.cos(raan), sO = Math.sin(raan), ci = Math.cos(EL.i), si = Math.sin(EL.i), cw = Math.cos(w), sw = Math.sin(w); return [-cO * sw - sO * cw * ci, -sO * sw + cO * cw * ci, cw * si]; })();
  const P = v => new THREE.Vector3(v[0], v[2], -v[1]), a = P(c1), b = P(c2), cN = new THREE.Vector3().crossVectors(a, b);
  G3.orbitG.matrix.makeBasis(a, b, cN); G3.orbitG.matrixWorldNeedsUpdate = true;
  const ecc = EL.e > 0.005, incl = S.i > 0.2 && S.i < 179.8;
  G3.peri.visible = G3.apo.visible = G3.lp.visible = G3.la.visible = ecc;
  G3.node.visible = G3.ln.visible = G3.nodeLine.visible = incl && !G3.follow;
  if (incl) { const R = nu => EL.p / (1 + EL.e * Math.cos(nu)) / RE, an = new THREE.Vector3(Math.cos(raan), 0, -Math.sin(raan)), rA = R(-w), rD = R(Math.PI - w);
    G3.node.position.copy(an).multiplyScalar(rA); G3.ln.position.copy(G3.node.position); G3.nodeLine.geometry.setFromPoints([an.clone().multiplyScalar(rA), an.clone().multiplyScalar(-rD)]); G3.nodeLine.computeLineDistances(); }
}
function render3(tt, st) {
  if (!G3 || !G3.visible) return;
  orbitAt(tt); G3.earth.rotation.y = GMST0 + O.WE * tt;
  const se = sunECI(tt), sd = new THREE.Vector3(se[0], se[2], -se[1]).normalize(); G3.sun.position.copy(sd).multiplyScalar(10); G3.EU.sunDir.value.copy(sd);
  G3.sunG.position.copy(sd).multiplyScalar(700); G3.sunC.position.copy(G3.sunG.position);
  const v = S3(st.r[0], st.r[1], st.r[2]); G3.sat.position.copy(v); G3.halo.position.copy(v);
  /* nadir-pointing attitude: antenna to Earth, solar wings along the orbit normal */
  const zA = v.clone().normalize(), vv = new THREE.Vector3(st.v[0], st.v[2], -st.v[1]), xA = new THREE.Vector3().crossVectors(zA, vv).normalize(), yA = new THREE.Vector3().crossVectors(zA, xA);
  G3.sat.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(xA, yA, zA));
  if (G3.follow) { const d = v.clone().sub(G3.controls.target); G3.controls.target.copy(v); G3.camera.position.add(d); }
  G3.nadir.geometry.setFromPoints([v, v.clone().normalize()]); G3.nadir.computeLineDistances();
  const arr = G3.trail.geometry.attributes.position.array, span = Math.min(EL.T * 0.22, 5400);
  for (let k = 0; k < 160; k++) { const s = O.state(EL, tt - span * (1 - k / 159), S.j2), q = S3(s.r[0], s.r[1], s.r[2]); arr[3 * k] = q.x; arr[3 * k + 1] = q.y; arr[3 * k + 2] = q.z; }
  G3.trail.geometry.attributes.position.needsUpdate = true; G3.trail.geometry.computeBoundingSphere();
  G3.controls.update(); G3.renderer.render(G3.scene, G3.camera);
}

/* ---------- ground track ---------- */
const MAP = $('map'), mctx = MAP.getContext('2d'); let LAND = [], landCv = null, MW = 1200, MH = 600;
function mapSize() { const dpr = Math.min(2, devicePixelRatio || 1); MAP.width = MW * dpr; MAP.height = MH * dpr; mctx.setTransform(dpr, 0, 0, dpr, 0, 0); landCv = null; }
const MX = lo => (lo / D + 180) / 360 * MW, MY = la => (90 - la / D) / 180 * MH;
const DAYIMG = new Image(), NIGHTIMG = new Image(); let imgOK = false, nightOK = false;
DAYIMG.onload = () => { imgOK = true; landCv = null; }; NIGHTIMG.onload = () => { nightOK = true; };
DAYIMG.src = 'earth-day-2k.jpg'; NIGHTIMG.src = 'earth-lights-2k.jpg';
function bakeLand() {
  landCv = document.createElement('canvas'); const dpr = Math.min(2, devicePixelRatio || 1); landCv.width = MW * dpr; landCv.height = MH * dpr; const x = landCv.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0);
  const X = lo => (lo + 180) / 360 * MW, Y = la => (90 - la) / 180 * MH;
  if (imgOK) { x.drawImage(DAYIMG, 0, 0, MW, MH); x.fillStyle = 'rgba(12,13,15,.18)'; x.fillRect(0, 0, MW, MH); }
  else { const bg = x.createLinearGradient(0, 0, 0, MH); bg.addColorStop(0, '#25282C'); bg.addColorStop(0.5, '#202327'); bg.addColorStop(1, '#25282C'); x.fillStyle = bg; x.fillRect(0, 0, MW, MH);
    landPath(x, X, Y); x.fillStyle = '#2B4B4A'; x.fill('evenodd'); x.strokeStyle = 'rgba(160,205,190,.45)'; x.lineWidth = 0.8; x.stroke(); }
  x.strokeStyle = 'rgba(220,235,250,.13)'; x.lineWidth = 1; x.font = `12px ${FONT}`; x.fillStyle = 'rgba(225,238,250,.7)'; x.textBaseline = 'top';
  for (let lo = -180; lo <= 180; lo += 30) { x.beginPath(); x.moveTo(X(lo) + .5, 0); x.lineTo(X(lo) + .5, MH); x.stroke(); if (lo > -180 && lo < 180) { x.textAlign = 'center'; x.fillText((lo === 0 ? '0' : Math.abs(lo) + (lo < 0 ? '°W' : '°E')), X(lo), MH - 18); } }
  for (let la = -60; la <= 60; la += 30) { x.beginPath(); x.moveTo(0, Y(la) + .5); x.lineTo(MW, Y(la) + .5); x.stroke(); x.textAlign = 'left'; x.fillText(la === 0 ? '0' : Math.abs(la) + (la < 0 ? '°S' : '°N'), 6, Y(la) + 3); }
  x.strokeStyle = 'rgba(245,166,35,.4)'; x.beginPath(); x.moveTo(0, Y(0) + .5); x.lineTo(MW, Y(0) + .5); x.stroke();
}
/* the part of the map where the Sun is below elevation h, as a closed path */
function nightPath(c, tt, h) {
  const se = sunECI(tt), g = GR(se, tt), ls = g.lat, lo0 = g.lon, A = Math.sin(ls), sh = Math.sin(h); c.beginPath();
  for (let k = 0; k <= 180; k++) { const lo = -Math.PI + k / 180 * 2 * Math.PI, B = Math.cos(ls) * Math.cos(lo - lo0), R = Math.hypot(A, B), del = Math.atan2(B, A);
    const as = Math.asin(Math.max(-1, Math.min(1, sh / R))), wr = a => Math.atan2(Math.sin(a), Math.cos(a)), c1 = wr(as - del), c2 = wr(Math.PI - as - del);
    let la = Math.abs(c1) <= Math.PI / 2 ? c1 : c2; la = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, la)); k ? c.lineTo(MX(lo), MY(la)) : c.moveTo(MX(lo), MY(la)); }
  const pole = ls > 0 ? -Math.PI / 2 : Math.PI / 2; c.lineTo(MX(Math.PI), MY(pole)); c.lineTo(MX(-Math.PI), MY(pole)); c.closePath();
}
function polyWrap(c, pts) { /* pts: [lon, lat] radians; break the line where it wraps */ c.beginPath(); let pl = null; pts.forEach(p => { const x = MX(p[0]), y = MY(p[1]); if (pl == null || Math.abs(p[0] - pl) > Math.PI) c.moveTo(x, y); else c.lineTo(x, y); pl = p[0]; }); }
function drawMap(tt, st) {
  if (!EL) return; if (tt == null) tt = t; if (!st) st = O.state(EL, tt, S.j2);
  if (!landCv) bakeLand(); const c = mctx; c.drawImage(landCv, 0, 0, MW, MH);
  /* night side with city lights, and a twilight band */
  c.save(); nightPath(c, tt, 0); c.fillStyle = 'rgba(10,11,12,.42)'; c.fill(); nightPath(c, tt, -12 * D); c.fillStyle = 'rgba(10,11,12,.3)'; c.fill();
  if (nightOK) { nightPath(c, tt, -6 * D); c.clip(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.9; c.drawImage(NIGHTIMG, 0, 0, MW, MH); }
  c.restore();
  { const se = sunECI(tt), g = GR(se, tt), sx = MX(g.lon), sy = MY(g.lat), gl = c.createRadialGradient(sx, sy, 0, sx, sy, 14); gl.addColorStop(0, 'rgba(255,236,170,.95)'); gl.addColorStop(1, 'rgba(255,200,90,0)'); c.fillStyle = gl; c.beginPath(); c.arc(sx, sy, 14, 0, 7); c.fill(); }
  const T = EL.T, nOrb = T < 3 * 3600 ? 3 : T < 13 * 3600 ? 2 : 1, past = nOrb * T, step = Math.max(10, T / 260);
  const pts = []; for (let s = tt - past; s <= tt; s += step) { const q = O.state(EL, s, S.j2), g = GR(q.r, s); pts.push([g.lon, g.lat, s]); }
  const g0 = GR(st.r, tt); pts.push([g0.lon, g0.lat, tt]);
  /* future, dashed */
  const fut = []; for (let s = tt; s <= tt + T * 0.5; s += step) { const q = O.state(EL, s, S.j2), g = GR(q.r, s); fut.push([g.lon, g.lat]); }
  c.setLineDash([5, 6]); c.strokeStyle = 'rgba(125,184,240,.55)'; c.lineWidth = 1.4; polyWrap(c, fut); c.stroke(); c.setLineDash([]);
  /* past, fading with age */
  for (let k = 1; k < pts.length; k++) { const a = pts[k - 1], b = pts[k]; if (Math.abs(b[0] - a[0]) > Math.PI) continue; const age = (tt - b[2]) / past; c.strokeStyle = `rgba(125,227,195,${0.95 - 0.8 * age})`; c.lineWidth = 2.2 - 1.2 * age; c.beginPath(); c.moveTo(MX(a[0]), MY(a[1])); c.lineTo(MX(b[0]), MY(b[1])); c.stroke(); }
  /* coverage circle */
  const lam = O.footprint(st.rad, EMIN), fp = [];
  for (let k = 0; k <= 120; k++) { const az = k / 120 * Math.PI * 2, la2 = Math.asin(Math.sin(g0.lat) * Math.cos(lam) + Math.cos(g0.lat) * Math.sin(lam) * Math.cos(az)), lo2 = g0.lon + Math.atan2(Math.sin(az) * Math.sin(lam) * Math.cos(g0.lat), Math.cos(lam) - Math.sin(g0.lat) * Math.sin(la2)); fp.push([((lo2 + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI, la2]); }
  c.strokeStyle = 'rgba(245,166,35,.8)'; c.lineWidth = 1.3; polyWrap(c, fp); c.stroke();
  /* ground station */
  const el = O.elevation(g0.ecef, GS.lat, GS.lon), inView = el > EMIN;
  c.fillStyle = inView ? '#F5A623' : '#DCE8F3'; c.beginPath(); c.arc(MX(GS.lon), MY(GS.lat), 4.5, 0, 7); c.fill();
  if (inView) { c.strokeStyle = 'rgba(245,166,35,.9)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(MX(GS.lon), MY(GS.lat)); c.lineTo(MX(g0.lon), MY(g0.lat)); c.stroke(); }
  c.font = `13px ${FONT}`; c.fillStyle = '#DCE8F3'; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText(GS.name, MX(GS.lon) + 9, MY(GS.lat) + 1);
  /* satellite */
  const sx = MX(g0.lon), sy = MY(g0.lat), gl = c.createRadialGradient(sx, sy, 0, sx, sy, 16); gl.addColorStop(0, 'rgba(125,227,195,.9)'); gl.addColorStop(1, 'rgba(125,227,195,0)');
  c.fillStyle = gl; c.beginPath(); c.arc(sx, sy, 16, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(sx, sy, 4, 0, 7); c.fill();
  $('gsv').innerHTML = inView ? `<span class="lv lv1">${GS.name} can see it, elevation ${n(el / D, 0)}°</span>` : `<span class="lv lv0">Below ${GS.name}'s horizon</span>`;
  return { g0, el };
}

/* ---------- loop ---------- */
let mapTick = 0;
function hud(st, g) {
  const dd = Math.floor(t / 86400), hh = Math.floor(t % 86400 / 3600), mm = Math.floor(t % 3600 / 60), ss = Math.floor(t % 60), v = Math.hypot(st.v[0], st.v[1], st.v[2]);
  const when = new Date(EPOCH + t * 1000).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false });
  const se = sunECI(t), rs = st.r[0] * se[0] + st.r[1] * se[1] + st.r[2] * se[2], perp = Math.sqrt(Math.max(0, st.rad * st.rad - rs * rs)), shadow = rs < 0 && perp < RE;
  $('hud').innerHTML = `<span class="k">${when} IST</span><span class="${shadow ? 'sh' : 'su'}">${shadow ? 'In Earth’s shadow' : 'In sunlight'}</span><span>T+ ${dd ? dd + ' d ' : ''}${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}</span><span>Altitude ${n(st.rad - RE, 0)} km</span><span>Speed ${n(v, 3)} km/s</span><span>${n(Math.abs(g.lat / D), 1)}°${g.lat >= 0 ? 'N' : 'S'} ${n(Math.abs(g.lon / D), 1)}°${g.lon >= 0 ? 'E' : 'W'}</span>`;
}
function loop(now) {
  const dt = last ? Math.min(0.1, (now - last) / 1000) : 0; last = now;
  if (playing && EL) t += dt * speed;
  if (EL) { const st = O.state(EL, t, S.j2), g = GR(st.r, t); render3(t, st); if ((mapTick++ % 2) === 0 || !playing) drawMap(t, st); hud(st, g); }
  requestAnimationFrame(loop);
}

/* ---------- Hohmann planner ---------- */
const HS = { h1: 300, h2: 35786, di: 0 };
const HSL = [{ k: 'h1', label: 'Start: circular orbit at', min: 150, max: 40000, log: 1, f: v => n(v, 0) + ' km' }, { k: 'h2', label: 'Target: circular orbit at', min: 150, max: 400000, log: 1, f: v => n(v, 0) + ' km' }, { k: 'di', label: 'Plane change, done at the second burn', min: 0, max: 60, step: 0.1, f: v => n(v, 1) + '°' }];
$('hsl').innerHTML = HSL.map(s => `<div class="sl"><label for="h_${s.k}">${s.label} <b id="hv_${s.k}"></b></label><input id="h_${s.k}" type="range" ${s.log ? 'min="0" max="1000" step="1"' : `min="${s.min}" max="${s.max}" step="${s.step}"`}></div>`).join('');
HSL.forEach(s => $('h_' + s.k).addEventListener('input', e => { let v = fromX(s, e.target.value); if (s.log) v = Math.round(v); HS[s.k] = v; hohUI(); hohDraw(); }));
function hohUI() { HSL.forEach(s => { $('h_' + s.k).value = toX(s, HS[s.k]); $('hv_' + s.k).textContent = s.f(HS[s.k]); }); }
seg('hpre', v => { if (v === 'geo') Object.assign(HS, { h1: 300, h2: 35786, di: 0 }); if (v === 'shar') Object.assign(HS, { h1: 300, h2: 35786, di: 13.7 }); if (v === 'cape') Object.assign(HS, { h1: 300, h2: 35786, di: 28.5 }); hohUI(); hohDraw(); });
let HR = null;
function hohDraw() {
  const r1 = RE + HS.h1, r2 = RE + HS.h2, h = O.hohmann(r1, r2, HS.di * D); HR = h;
  const sep = O.hohmann(r1, r2, 0).total + h.planeOnly;
  $('htab').innerHTML = `<tr><th>Burn</th><th>Δv</th><th>Speed before → after</th></tr>
   <tr><td>1. Leave the start orbit</td><td>${n(h.dv1, 3)} km/s</td><td>${n(h.v1, 3)} → ${n(h.vp, 3)} km/s</td></tr>
   <tr><td>2. Circularise${HS.di > 0 ? ' and turn the plane' : ''}</td><td>${n(h.dv2, 3)} km/s</td><td>${n(h.va, 3)} → ${n(h.v2, 3)} km/s</td></tr>
   <tr><td><b>Total</b></td><td><b>${n(h.total, 3)} km/s</b></td><td>Transfer time ${h.tof < 86400 ? n(h.tof / 3600, 2) + ' h' : n(h.tof / 86400, 2) + ' days'}</td></tr>` +
   (HS.di > 0 ? `<tr><td colspan="3" class="nb">Turning the plane as a separate burn in the target orbit would cost ${n(h.planeOnly, 3)} km/s, a total of ${n(sep, 3)} km/s. Combining it with the second burn saves ${n(sep - h.total, 3)} km/s.</td></tr>` : '');
  const cv = $('hoh'), dpr = Math.min(2, devicePixelRatio || 1), W = 640, H = 420, fk = cv.clientWidth && cv.clientWidth < 480 ? 1.75 : 1; cv.width = W * dpr; cv.height = H * dpr; const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.fillStyle = '#0F1012'; c.fillRect(0, 0, W, H);
  const big = Math.max(r1, r2), s = 175 / big, cx = W / 2, cy = H / 2 + 6;
  const lin = Math.max(r1, r2) / Math.min(r1, r2) < 20, sc = r => lin ? r * s : 175 * Math.log(r / RE * 1.4) / Math.log(big / RE * 1.4);
  c.fillStyle = '#464B53'; c.beginPath(); c.arc(cx, cy, Math.max(4, sc(RE)), 0, 7); c.fill();
  c.lineWidth = 1.6; c.strokeStyle = 'rgba(125,184,240,.75)'; c.beginPath(); c.arc(cx, cy, sc(r1), 0, 7); c.stroke();
  c.strokeStyle = 'rgba(245,166,35,.75)'; c.beginPath(); c.arc(cx, cy, sc(r2), 0, 7); c.stroke();
  /* transfer ellipse: perigee on the right at r1, apogee on the left at r2 */
  const Ntr = 200, path = []; for (let k = 0; k <= Ntr; k++) { const ang = k / Ntr * Math.PI * 2, nu = ang + (r2 >= r1 ? 0 : Math.PI), rr = h.at * (1 - h.e * h.e) / (1 + h.e * Math.cos(nu)); path.push([cx + sc(rr) * Math.cos(ang), cy - sc(rr) * Math.sin(ang)]); }
  c.lineWidth = 2.4; c.strokeStyle = '#7DE3C3'; c.beginPath(); path.slice(0, Ntr / 2 + 1).forEach((p, k) => k ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.stroke();
  c.setLineDash([5, 6]); c.lineWidth = 1.2; c.strokeStyle = 'rgba(125,227,195,.4)'; c.beginPath(); path.slice(Ntr / 2).forEach((p, k) => k ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.stroke(); c.setLineDash([]);
  const b1 = path[0], b2 = path[Ntr / 2];
  [[b1, '1', h.dv1], [b2, '2', h.dv2]].forEach(([p, lb, dv]) => { c.fillStyle = '#F5A623'; c.beginPath(); c.arc(p[0], p[1], 6, 0, 7); c.fill(); c.fillStyle = '#2A1300'; c.font = `600 10px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(lb, p[0], p[1] + 0.5);
    c.font = `${13 * fk}px ${FONT}`; c.fillStyle = '#DCE8F3'; c.textAlign = p[0] > cx ? 'left' : 'right'; c.fillText(`Δv ${n(dv, 3)} km/s`, p[0] + (p[0] > cx ? 12 : -12), p[1] - 16 * fk); });
  c.font = `${12.5 * fk}px ${FONT}`; c.textAlign = 'left'; c.textBaseline = 'top'; c.fillStyle = '#9FB6CC';
  c.fillText(`Start ${n(HS.h1, 0)} km`, 14, 14); c.fillStyle = '#F5C46B'; c.fillText(`Target ${n(HS.h2, 0)} km`, 14, 14 + 18 * fk); c.fillStyle = '#7DE3C3'; c.fillText('Transfer orbit', 14, 14 + 36 * fk);
  if (!lin) { c.fillStyle = '#8FA6BD'; c.textAlign = 'right'; c.fillText('Radii on a log scale', W - 14, 14); }
}

/* ---------- checks ---------- */
function checks() {
  const e = EL; let res = 0, eE = 0, hE = 0;
  for (let k = 0; k < 720; k++) { const tt = k * e.T / 720, s = O.state(e, tt, false), r = Math.hypot(...s.r), v = Math.hypot(...s.v);
    let d = s.E - e.e * Math.sin(s.E) - s.M; d -= Math.round(d / (2 * Math.PI)) * 2 * Math.PI; res = Math.max(res, Math.abs(d)); eE = Math.max(eE, Math.abs((v * v / 2 - O.MU / r) / e.energy - 1));
    const hx = s.r[1] * s.v[2] - s.r[2] * s.v[1], hy = s.r[2] * s.v[0] - s.r[0] * s.v[2], hz = s.r[0] * s.v[1] - s.r[1] * s.v[0]; hE = Math.max(hE, Math.abs(Math.hypot(hx, hy, hz) / e.h - 1)); }
  const s7 = O.elements({ hp: 700, ha: 700, i: 0, raan: 0, argp: 0 }), iS = O.ssoInclination(s7.a, s7.e) / D;
  const aG = Math.cbrt(O.MU * Math.pow(86164.0905 / (2 * Math.PI), 2)), hg = O.hohmann(RE + 300, RE + 35786, 0);
  const rows = [
    ['Kepler’s equation E − e sin E = M, largest residual over your orbit', res.toExponential(1) + ' rad', res < 1e-12],
    ['Energy v²/2 − μ/r along your orbit, largest relative error', eE.toExponential(1), eE < 1e-10],
    ['Angular momentum |r × v| along your orbit, largest relative error', hE.toExponential(1), hE < 1e-10],
    ['Sun-synchronous inclination at 700 km (textbook 98.19°)', n(iS, 2) + '°', Math.abs(iS - 98.19) < 0.01],
    ['Geostationary radius from the sidereal day (42,164 km)', n(aG, 0) + ' km', Math.abs(aG - 42164) < 1],
    ['Hohmann transfer, 300 km to geostationary (Curtis: 3.893 km/s)', n(hg.total, 3) + ' km/s', Math.abs(hg.total - 3.893) < 0.001],
    ['Critical inclination, where the perigee stops drifting (63.43°)', n(O.CRIT / D, 2) + '°', Math.abs(O.CRIT / D - 63.435) < 0.001]
  ];
  CK = rows;
  $('chk').innerHTML = '<tr><th>Check</th><th>Result</th><th></th></tr>' + rows.map(r => `<tr><td>${r[0]}</td><td>${r[1]}</td><td>${r[2] ? '<span class="ok">Pass</span>' : '<span class="bad">Check</span>'}</td></tr>`).join('');
}
let CK = [];

/* ---------- things to try ---------- */
document.querySelectorAll('[data-try]').forEach(b => b.addEventListener('click', () => {
  const v = b.dataset.try;
  if (v === 'drift') { setPreset('iss'); toControls(); update(true); setSpeed(20000); }
  if (v === 'sso') { setPreset('sso'); toControls(); update(true); setSpeed(250000); }
  if (v === 'mol') { setPreset('mol'); toControls(); update(true); }
  if (v === 'geo') { setPreset('geo'); toControls(); update(true); setSpeed(6000); }
  playing = true; $('play').textContent = 'Pause'; $('stageWrap').scrollIntoView({ behavior: RM ? 'auto' : 'smooth', block: 'center' });
}));

/* ---------- lab record ---------- */
window.LabRecordData = function () {
  if (!EL) return null; const e = EL, nm = S.preset ? PRESETS[S.preset].name : 'Custom orbit';
  const rows = []; for (let k = 0; k <= 12; k++) { const tt = e.T * k / 12, s = O.state(e, tt, false), g = GR(s.r, tt), v = Math.hypot(...s.v); rows.push([n(tt / 60, 2), n(s.M / D, 2), n(s.E / D, 2), n(s.nu / D, 2), n(s.rad, 1), n(s.rad - RE, 1), n(v, 4), n(g.lat / D, 2), n(g.lon / D, 2)]); }
  const fig = (c, cap) => ({ src: c.toDataURL('image/png'), fmt: 'PNG', w: c.width, h: c.height, caption: cap, maxW: 160 });
  const figs = [fig(MAP, 'Ground track with the coverage circle at 10° elevation'), fig($('hoh'), 'Hohmann transfer')];
  return { page: 'orbit-lab.html', file: `Lab record - ${nm}`, short: nm,
    title: `Orbit determination and ground track of a satellite: ${nm.toLowerCase()}`,
    aim: 'To find the period, speeds, energy and J2 drift rates of a satellite orbit from its classical orbital elements, to trace its ground track, and to plan a Hohmann transfer between circular orbits.',
    apparatus: ['Vyadh orbit lab: two-body motion with the secular J2 drift of the node, perigee and mean anomaly; Kepler’s equation solved by Newton–Raphson',
      `Earth model: μ = 398,600.4418 km³/s², R_{E} = 6,378.137 km, J_{2} = 1.08263 × 10^{−3}, ω_{E} = 7.2921 × 10^{−5} rad/s`,
      `Orbit: perigee ${n(S.hp, 0)} km, apogee ${n(S.ha, 0)} km, i = ${n(S.i, 2)}°, Ω = ${n(S.raan, 1)}°, ω = ${n(S.argp, 1)}°`],
    theory: ['For a two-body orbit with perigee and apogee radii r_{p} and r_{a}:', { f: 'a = (r_{p} + r_{a})/2,   e = (r_{a} − r_{p})/(r_{a} + r_{p}),   T = 2π √(a³/μ)' },
      'The speed anywhere on the orbit follows from the vis-viva equation:', { f: 'v² = μ (2/r − 1/a)' },
      'Position at a given time comes from Kepler’s equation, solved for the eccentric anomaly E:', { f: 'M = n t = E − e sin E,   tan(ν/2) = √((1+e)/(1−e)) tan(E/2)' },
      'Earth’s equatorial bulge (J_{2}) turns the orbit plane and the perigee at steady rates:', { f: 'Ω̇ = −(3/2) n J_{2} (R_{E}/p)² cos i,   ω̇ = (3/4) n J_{2} (R_{E}/p)² (5 cos² i − 1)' },
      'A Hohmann transfer between circular orbits uses two tangential burns:', { f: 'Δv_{1} = √(μ/r_{1}) (√(2r_{2}/(r_{1}+r_{2})) − 1),   Δv_{2} = √(μ/r_{2}) (1 − √(2r_{1}/(r_{1}+r_{2})))' }],
    procedure: ['Open the orbit lab at vyadhaerospace.online/orbit-lab.html.', 'Set the perigee and apogee altitudes, the inclination, the node and the argument of perigee listed above.', 'Record the period, speeds and J2 drift rates.', 'Record the position over one orbit at thirteen equal time steps.', 'Set the start and target orbits in the Hohmann planner and record the two burns.'],
    observations: [{ caption: 'Position over one orbit (two-body, without J2)', head: ['t (min)', 'M (°)', 'E (°)', 'ν (°)', 'r (km)', 'h (km)', 'v (km/s)', 'Lat (°)', 'Lon (°)'], widths: [0.8, 0.8, 0.8, 0.8, 1, 0.9, 0.9, 0.8, 0.8], rows },
      { caption: 'Hohmann transfer', head: ['Quantity', 'Value'], widths: [2, 1], left: [0], rows: [['Start altitude', n(HS.h1, 0) + ' km'], ['Target altitude', n(HS.h2, 0) + ' km'], ['Plane change', n(HS.di, 1) + '°'], ['Δv_{1}', n(HR.dv1, 4) + ' km/s'], ['Δv_{2}', n(HR.dv2, 4) + ' km/s'], ['Total Δv', n(HR.total, 4) + ' km/s'], ['Transfer time', n(HR.tof / 3600, 3) + ' h']] },
      { caption: 'Checks', head: ['Check', 'Result'], widths: [2.6, 1.2], left: [0, 1], rows: CK.map(r => [r[0], r[1]]) }],
    figures: figs,
    calc: [`a = (${n(e.rp, 1)} + ${n(e.ra, 1)})/2 = ${n(e.a, 1)} km;  e = ${n(e.e, 5)}.`,
      `T = 2π √(${n(e.a, 1)}³/398,600.4418) = ${n(e.T, 1)} s = ${n(e.T / 60, 2)} min.`,
      `v_{p} = √(μ(2/r_{p} − 1/a)) = ${n(e.vp, 4)} km/s;  v_{a} = ${n(e.va, 4)} km/s.`,
      `Specific energy ε = −μ/2a = ${n(e.energy, 3)} km²/s².`,
      `Ω̇ = ${n(e.raanDot / D * 86400, 4)}°/day;  ω̇ = ${n(e.argpDot / D * 86400, 4)}°/day.`],
    result: [`Period ${n(e.T / 60, 2)} min, perigee speed ${n(e.vp, 3)} km/s, apogee speed ${n(e.va, 3)} km/s.`, `Node drift ${n(e.raanDot / D * 86400, 3)}°/day and perigee drift ${n(e.argpDot / D * 86400, 3)}°/day from J2.`, `Hohmann transfer ${n(HS.h1, 0)} km to ${n(HS.h2, 0)} km${HS.di ? ' with a ' + n(HS.di, 1) + '° plane change' : ''}: total Δv ${n(HR.total, 3)} km/s, transfer time ${n(HR.tof / 3600, 2)} h.`],
    conclusion: ['The computed values agree with the closed-form results, and the checks show that energy and angular momentum stay constant along the two-body orbit. J2 changes only the orientation of the orbit, not its size or shape.'],
    errors: ['Only the secular (average) J2 effect is modelled; short-period J2 terms, higher harmonics, drag, the Moon and the Sun are not.', 'Latitude is geocentric, not geodetic; the difference is up to about 0.19°.', 'Earth’s orientation uses mean sidereal time and the Sun a low-precision almanac formula; precession, nutation and polar motion are ignored.'],
    viva: [['What is a sun-synchronous orbit?', 'One whose node turns 0.986° a day, the same rate as the Sun moves along the ecliptic, so the satellite passes over each place at the same local time.'],
      ['Why does the Molniya orbit use 63.4°?', 'At the critical inclination 5 cos² i − 1 = 0, so J2 does not move the perigee and the apogee stays over the northern hemisphere.'],
      ['Why is it cheaper to change the plane at apogee?', 'The speed is lowest there, and the Δv for a plane change is proportional to the speed.'],
      ['What sets the period of an orbit?', 'Only the semi-major axis: T = 2π √(a³/μ).'],
      ['Why do launches from Sriharikota need a plane change for geostationary orbit?', 'A launch cannot reach an inclination lower than the site latitude, 13.7°, so the orbit plane must be turned to the equator later.']] };
};

/* ---------- start ---------- */
if (!fromURL()) setPreset('iss');
toControls(); hohUI(); mapSize();
EL = O.elements(el0()); scanPasses(); outputs(); checks(); hohDraw();
setSpeed(Math.max(30, EL.T / 22)); $('play').textContent = playing ? 'Pause' : 'Play';
fetch('land.json').then(r => r.json()).catch(() => []).then(land => {
  LAND = land || []; landCv = null;
  try { init3D(LAND); } catch (e) { $('nogl').hidden = false; }
  drawMap(); requestAnimationFrame(loop); window.vyOrbitReady = true;
});
