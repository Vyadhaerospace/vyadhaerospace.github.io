/* VSA-1 at the gate: the concept aircraft parked at full size (58 m) on a stand, with its landing gear down, the terminal,
   a jet bridge at the front door, a pushback tug, baggage carts, cones and ground crew. Walk round it at eye height:
   W A S D or the arrow keys, drag to look; near a part, a card says what it does. One unit is one metre. */
import * as THREE from './three.module.min.js?v=4d8e72af';
import { RoundedBoxGeometry } from './RoundedBoxGeometry.js?v=e8211bd7';
import { buildSST, radius } from './sst3d.js?v=9f4e087d';
import { standing, peopleMaterials, PALETTE } from './people3d.js?v=ba4c25e5';
import { makePost, loadSky } from './sstpost.js?v=d6a45d68';

const $ = id => document.getElementById(id), RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const coarse = matchMedia('(pointer: coarse)').matches, lite = innerWidth < 761 || coarse;
const S = 5.8, H0 = 3.6; /* model units to metres; height of the fuselage centre line above the apron */
const EYE = 1.68;
let G = null, vis = false;

function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function tex(c, rx = 1, ry = 1) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8; return t; }
const std = (color, r = 0.6, m = 0, extra) => new THREE.MeshStandardMaterial(Object.assign({ color, roughness: r, metalness: m }, extra));
function place(o, x, y, z, ry = 0) { o.position.set(x, y, z); o.rotation.y = ry; return o; }
/* a box between two points (for the jet bridge tunnel and the tow bar) */
function beam(a, b, w, h, mat) { const d = b.clone().sub(a), m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d.length()), mat); m.position.copy(a).add(b).multiplyScalar(0.5); m.lookAt(b); return m; }

/* ---------- textures ---------- */
function concrete() {
  const [c, g] = canvas(512, 512); g.fillStyle = '#A7A9A6'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 26000; i++) { const v = Math.random(); g.fillStyle = v < 0.5 ? `rgba(255,255,255,${Math.random() * 0.06})` : `rgba(40,40,40,${Math.random() * 0.07})`; g.fillRect(Math.random() * 512, Math.random() * 512, 2, 2); }
  for (let i = 0; i < 14; i++) { const x = Math.random() * 512, y = Math.random() * 512, r = 20 + Math.random() * 60, gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(60,60,56,.13)'); gr.addColorStop(1, 'rgba(60,60,56,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
  g.fillStyle = 'rgba(58,58,55,.34)'; [0, 256].forEach(p => { g.fillRect(p, 0, 2, 512); g.fillRect(0, p, 512, 2); }); /* slab joints every 5 m */
  return tex(c, 400 / 10, 400 / 10);
}
function asphalt() { const [c, g] = canvas(256, 256); g.fillStyle = '#55585C'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '255,255,255' : '0,0,0'},${Math.random() * 0.08})`; g.fillRect(Math.random() * 256, Math.random() * 256, 2, 2); } return tex(c, 300, 300); }
function facade() {
  const [c, g] = canvas(1024, 512), gr = g.createLinearGradient(0, 0, 0, 512); gr.addColorStop(0, '#9FB7CC'); gr.addColorStop(0.45, '#56708A'); gr.addColorStop(1, '#2E3E50'); g.fillStyle = gr; g.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 26; i++) { const x = Math.random() * 1024, y = 150 + Math.random() * 330, w = 30 + Math.random() * 120; g.fillStyle = `rgba(255,226,170,${0.08 + Math.random() * 0.12})`; g.fillRect(x, y, w, 18 + Math.random() * 40); }
  g.fillStyle = '#2A3036'; for (let x = 0; x <= 1024; x += 128) g.fillRect(x - 3, 0, 6, 512); [0, 128, 256, 384, 508].forEach(y => g.fillRect(0, y - 3, 1024, 7));
  return tex(c, 20, 1);
}
function tunnelTex() { const [c, g] = canvas(512, 256); g.fillStyle = '#C9CDD2'; g.fillRect(0, 0, 512, 256); g.fillStyle = '#5B7388'; g.fillRect(0, 70, 512, 80); g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(0, 74, 512, 14); g.fillStyle = '#9AA1A9'; for (let x = 0; x < 512; x += 64) g.fillRect(x, 0, 3, 256); return tex(c, 6, 1); }
function label(text, w, h, px, col = '#F2C230', bg = null) { const [c, g] = canvas(w, h); if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); } g.fillStyle = col; g.font = `700 ${px}px Archivo, Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h / 2 + 4); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }

/* ---------- landing gear, in metres, for the aircraft parked with its nose at +x ---------- */
function gear(scene) {
  const strutM = std(0xB8BEC6, 0.3, 0.85), tyreM = std(0x202123, 0.92), hubM = std(0xC9CED4, 0.35, 0.7), doorM = std(0xF1F3F6, 0.35, 0.05);
  /* a tyre with rounded shoulders and a flat tread, a recessed alloy rim with a lip, and a hub cap */
  const capM = std(0x8E949B, 0.3, 0.9);
  const wheel = (r, w) => { const g = new THREE.Group(), h = w / 2;
    const prof = [[0.62, -0.9], [0.8, -1], [0.93, -0.97], [0.99, -0.78], [1, -0.5], [1, 0.5], [0.99, 0.78], [0.93, 0.97], [0.8, 1], [0.62, 0.9]].map(([a, b]) => new THREE.Vector2(r * a, h * b));
    const t = new THREE.Mesh(new THREE.LatheGeometry(prof, 44), tyreM); t.rotation.x = Math.PI / 2; g.add(t);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.62, r * 0.62, w * 0.8, 32), hubM); rim.rotation.x = Math.PI / 2; g.add(rim);
    [-1, 1].forEach(sd => { const lip = new THREE.Mesh(new THREE.TorusGeometry(r * 0.61, r * 0.035, 8, 36), hubM); lip.position.z = sd * h * 0.86; g.add(lip); });
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.18, r * 0.24, w * 0.94, 20), capM); cap.rotation.x = Math.PI / 2; g.add(cap);
    return g; };
  /* nose gear: one long leg with twin wheels, below the flight deck */
  const xn = 17.4, yb = H0 - radius(xn / S) * S * 1.02, ng = new THREE.Group();
  ng.add(place(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, yb - 0.42, 16), strutM), 0, (yb + 0.42) / 2, 0));
  [-0.32, 0.32].forEach(z => ng.add(place(wheel(0.42, 0.3), 0, 0.42, z)));
  ng.add(place(new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.5, 0.06), strutM), 0.18, 1.0, 0));
  [-1, 1].forEach(sd => { const d = new THREE.Mesh(new RoundedBoxGeometry(1.8, 0.6, 0.04, 2, 0.015), doorM); place(d, -0.5, yb - 0.32, sd * 0.42); d.rotation.x = sd * 0.1; ng.add(d); });
  place(ng, xn, 0, 0); scene.add(ng);
  /* main gear: two legs with four-wheel bogies, under the wing roots */
  const xm = -12.8, ym = H0 - 0.95;
  [-1, 1].forEach(sd => { const mg = new THREE.Group();
    mg.add(place(new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.2, ym - 0.75, 18), strutM), 0, (ym + 0.75) / 2, 0));
    mg.add(place(new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.22, 0.24), strutM), 0, 0.62, 0));
    [-0.78, 0.78].forEach(x => [-0.45, 0.45].forEach(z => mg.add(place(wheel(0.58, 0.36), x, 0.58, z))));
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.0, 10), strutM); st.rotation.z = 0.9; mg.add(place(st, -0.7, 1.7, 0));
    const d = new THREE.Mesh(new RoundedBoxGeometry(1.7, 1.0, 0.05, 2, 0.02), doorM); mg.add(place(d, 0.2, ym - 0.55, sd * 0.34)); d.rotation.x = sd * 0.12;
    place(mg, xm, 0, sd * 2.7); scene.add(mg); });
}

/* ---------- the airport around the stand ---------- */
function airport(scene) {
  const ap = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), std(0xffffff, 0.92, 0, { map: concrete() })); ap.rotation.x = -Math.PI / 2; ap.position.set(-60, 0, 0); ap.receiveShadow = true; scene.add(ap);
  const as = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000), std(0xffffff, 0.95, 0, { map: asphalt() })); as.rotation.x = -Math.PI / 2; as.position.y = -0.02; scene.add(as);
  /* stand markings: yellow lead-in line on the centre line, the stop bar for the nose wheel, red equipment-restraint line, stand number */
  const yel = new THREE.MeshBasicMaterial({ color: 0xE9B92E }), red = new THREE.MeshBasicMaterial({ color: 0xC0392B }), wht = new THREE.MeshBasicMaterial({ color: 0xEDEDE8 });
  const line = (x0, z0, x1, z1, w, m) => { const dx = x1 - x0, dz = z1 - z0, l = Math.hypot(dx, dz), p = new THREE.Mesh(new THREE.PlaneGeometry(l, w), m); p.rotation.x = -Math.PI / 2; p.rotation.z = -Math.atan2(dz, dx); p.position.set((x0 + x1) / 2, 0.012, (z0 + z1) / 2); scene.add(p); };
  line(-150, 0, 47, 0, 0.18, yel); line(17.4, -2.2, 17.4, 2.2, 0.35, yel); line(18.2, -1.2, 18.2, 1.2, 0.15, yel);
  [[-48, -24, 52, -24], [-48, 24, 52, 24], [-48, -24, -48, 24], [52, -24, 52, -12], [52, 12, 52, 24]].forEach(([a, b, c, d]) => line(a, b, c, d, 0.25, red));
  for (let x = -140; x < -50; x += 6) line(x, -32, x + 3, -32, 0.15, wht);
  const num = new THREE.Mesh(new THREE.PlaneGeometry(9, 4.5), new THREE.MeshBasicMaterial({ map: label('14', 256, 128, 110), transparent: true })); num.rotation.x = -Math.PI / 2; num.rotation.z = Math.PI / 2; num.position.set(40, 0.013, 0); scene.add(num);
  /* terminal: a long glass building with a white roof overhang, ahead of the nose */
  const term = new THREE.Group(), glass = new THREE.MeshPhysicalMaterial({ map: facade(), roughness: 0.12, metalness: 0.35, clearcoat: 1, envMapIntensity: 1.2 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(36, 17, 260), [std(0xD8DADC, 0.7), std(0xD8DADC), std(0xD8DADC), std(0xD8DADC), std(0xD8DADC), std(0xD8DADC)]); body.position.set(18, 8.5, 0); term.add(body);
  const front = new THREE.Mesh(new THREE.PlaneGeometry(260, 14), glass); front.rotation.y = -Math.PI / 2; front.position.set(-0.05, 9.5, 0); term.add(front);
  term.add(place(new THREE.Mesh(new THREE.BoxGeometry(46, 0.8, 270), std(0xF2F3F4, 0.5)), 14, 17.4, 0)); term.add(place(new THREE.Mesh(new THREE.BoxGeometry(0.6, 2.5, 260), std(0x8D9399, 0.8)), -0.3, 1.25, 0));
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(14, 2.2), new THREE.MeshBasicMaterial({ map: label('GATE 14', 512, 80, 54, '#FFFFFF', '#14365C') })); sign.rotation.y = -Math.PI / 2; sign.position.set(-0.4, 15.4, -16); term.add(sign);
  place(term, 62, 0, 0); scene.add(term);
  /* jet bridge: rotunda by the terminal, two telescopic tunnels, a wheeled support and the cab at the front door (left side) */
  const jb = new THREE.Group(), tunM = std(0xffffff, 0.5, 0.2, { map: tunnelTex() }), grey = std(0x9EA5AD, 0.55, 0.3), dark = std(0x30363D, 0.8);
  const rot = new THREE.Vector3(56, 4.9, -17), cab = new THREE.Vector3(16.9, 4.15, -4.1), mid = cab.clone().lerp(rot, 0.48);
  jb.add(place(new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 3.4, 32), grey), rot.x, rot.y, rot.z)); jb.add(place(new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.6, rot.y - 1.7, 16), grey), rot.x, (rot.y - 1.7) / 2, rot.z));
  jb.add(beam(rot, mid.clone().add(new THREE.Vector3(-0.8, 0, 0.25)), 3.0, 3.1, tunM)); jb.add(beam(mid, cab.clone().add(new THREE.Vector3(1.4, 0.05, -1.6)), 2.7, 2.8, tunM));
  const sup = cab.clone().lerp(rot, 0.3); jb.add(place(new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, sup.y - 1.4, 12), grey), sup.x, (sup.y - 1.4) / 2 + 0.6, sup.z));
  jb.add(place(new THREE.Mesh(new RoundedBoxGeometry(2.6, 0.7, 1.4, 2, 0.1), std(0xE3B417, 0.5, 0.1)), sup.x, 0.55, sup.z)); [-0.8, 0.8].forEach(dx => jb.add(place(new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.3, 20).rotateX(Math.PI / 2), std(0x1B1C1E, 0.85)), sup.x + dx, 0.4, sup.z - 0.75)));
  const cb = new THREE.Mesh(new RoundedBoxGeometry(3.4, 3.1, 3.4, 2, 0.15), std(0xC9CDD2, 0.5, 0.2)); place(cb, cab.x, cab.y, cab.z); jb.add(cb);
  jb.add(place(new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.6, 0.8), dark), cab.x, cab.y - 0.1, cab.z + 1.9));
  scene.add(jb);
  /* pushback tug at the nose, with its tow bar on the nose gear */
  const tug = new THREE.Group(), tugM = std(0xE8E9EB, 0.45, 0.1), stripe = std(0xE3B417, 0.5);
  tug.add(place(new THREE.Mesh(new RoundedBoxGeometry(6.2, 1.3, 2.9, 3, 0.18), tugM), 0, 0.95, 0)); tug.add(place(new THREE.Mesh(new THREE.BoxGeometry(6.25, 0.22, 2.95), stripe), 0, 0.55, 0));
  tug.add(place(new THREE.Mesh(new RoundedBoxGeometry(1.5, 1.1, 2.5, 2, 0.1), new THREE.MeshPhysicalMaterial({ color: 0x1D2833, roughness: 0.1, metalness: 0.4 })), 1.8, 2.1, 0));
  [[-2.2, -1.45], [-2.2, 1.45], [2.2, -1.45], [2.2, 1.45]].forEach(([x, z]) => tug.add(place(new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.45, 24).rotateX(Math.PI / 2), std(0x1B1C1E, 0.85)), x, 0.55, z)));
  place(tug, 25.6, 0, 0); scene.add(tug);
  scene.add(beam(new THREE.Vector3(22.4, 0.6, 0), new THREE.Vector3(17.9, 0.45, 0), 0.16, 0.16, std(0xE3B417, 0.5)));
  /* belt loader at the rear cargo door, a baggage-cart train and a ground power unit, on the right side */
  const bl = beam(new THREE.Vector3(-4.5, 0.9, 7.4), new THREE.Vector3(-1.2, 2.55, 2.4), 1.1, 0.35, std(0x2B3038, 0.8)); scene.add(bl);
  scene.add(place(new THREE.Mesh(new RoundedBoxGeometry(4.2, 1.0, 1.9, 2, 0.12), std(0xE8E9EB, 0.5)), -5.4, 0.85, 8.3, -0.6));
  for (let i = 0; i < 3; i++) { const cart = new THREE.Group(), x = -9 - i * 3.6; cart.add(place(new THREE.Mesh(new RoundedBoxGeometry(3, 1.4, 1.6, 2, 0.06), std(0x5A6B80, 0.6)), 0, 1.1, 0)); cart.add(place(new THREE.Mesh(new THREE.BoxGeometry(3.05, 0.08, 1.7), std(0x2D3A4A, 0.6)), 0, 1.85, 0));
    [-1.1, 1.1].forEach(dx => [-0.6, 0.6].forEach(dz => cart.add(place(new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.15, 14).rotateX(Math.PI / 2), std(0x1B1C1E, 0.85)), dx, 0.22, dz))));
    for (let b = 0; b < 4; b++) cart.add(place(new THREE.Mesh(new RoundedBoxGeometry(0.7, 0.45, 0.45, 2, 0.06), std([0x1F2933, 0x7A2E35, 0x3F5A4B, 0x6B7380][b], 0.7)), -0.9 + b * 0.6, 1.95, 0));
    place(cart, x, 0, 10.2); scene.add(cart); }
  scene.add(place(new THREE.Mesh(new RoundedBoxGeometry(2.4, 1.6, 1.5, 2, 0.1), std(0x3D7A4E, 0.6)), 11, 0.85, 5.5));
  /* safety cones at the wing tips, the engines and the tail */
  const coneO = std(0xF26A1B, 0.6), coneW = std(0xF4F4F2, 0.5);
  [[-23.5, 15.6], [-23.5, -15.6], [-16.4, 5.2], [-16.4, -5.2], [-31.5, 0], [21.5, 1.6]].forEach(([x, z]) => { const c = new THREE.Group(); c.add(place(new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.72, 18), coneO), 0, 0.38, 0)); c.add(place(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.1, 18), coneW), 0, 0.42, 0)); c.add(place(new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.04, 0.42), coneO), 0, 0.02, 0)); place(c, x, 0, z); scene.add(c); });
  /* ground crew in hi-vis vests: the marshaller ahead of the nose, one by the belt loader, one by the tug */
  const PM = peopleMaterials(), crew = (opts, top, x, z, ry) => { const g = new THREE.Group(), geo = standing(opts); const col = { top, legs: 0x23272E, skin: PALETTE.skin[(x * 7 | 0) & 7], hair: 0x16110E, shoes: 0x1A1A1A }; for (const p in geo) { const m = PM[p].clone(); m.color.set(col[p]); const me = new THREE.Mesh(geo[p], m); me.castShadow = true; g.add(me); } place(g, x, 0, z, ry); scene.add(g); return g; };
  crew({ arms: 'point' }, 0xFF7A1A, 33, 3, Math.PI / 2); crew({ arms: 'side' }, 0xC7E23A, -6.8, 6.6, 2.4); crew({ arms: 'side' }, 0xFF7A1A, 28.6, -2.4, Math.PI / 2 + 0.3);
  /* the wider airport, in the haze: apron flood-light masts, a control tower and a hangar */
  for (let z = -90; z <= 90; z += 60) { const m = new THREE.Group(); m.add(place(new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.4, 30, 12), std(0xB0B6BC, 0.5, 0.4)), 0, 15, 0)); m.add(place(new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.2, 4), std(0x3A4048, 0.6)), 0, 30.4, 0)); place(m, 52, 0, z); scene.add(m); }
  const tw = new THREE.Group(); tw.add(place(new THREE.Mesh(new THREE.CylinderGeometry(3, 4, 52, 20), std(0xD8DADC, 0.7)), 0, 26, 0)); tw.add(place(new THREE.Mesh(new THREE.CylinderGeometry(7, 5.5, 5, 20), new THREE.MeshPhysicalMaterial({ color: 0x24364A, roughness: 0.1, metalness: 0.5 })), 0, 55, 0)); tw.add(place(new THREE.Mesh(new THREE.CylinderGeometry(7.6, 7.6, 0.8, 20), std(0xE8E9EB, 0.5)), 0, 58, 0)); place(tw, 150, 0, -230); scene.add(tw);
  const hg = new THREE.Mesh(new THREE.CylinderGeometry(40, 40, 120, 32, 1, false, 0, Math.PI), std(0xC9CED4, 0.7, 0.2)); hg.rotation.z = Math.PI / 2; hg.rotation.y = Math.PI / 2; hg.position.set(-260, 0, 260); scene.add(hg);
  return { tug };
}

/* ---------- daylight sky ---------- */
function sky(scene, renderer, sunDir) {
  const mat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { sun: { value: sunDir } },
    vertexShader: 'varying vec3 vD; void main(){ vD=normalize(position); vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.); gl_Position=p.xyww; }',
    fragmentShader: 'uniform vec3 sun; varying vec3 vD; void main(){ vec3 d=normalize(vD); float e=max(d.y,0.); vec3 zen=vec3(.16,.38,.76), hor=vec3(.74,.84,.94);\n' +
      ' vec3 c=mix(hor,zen,pow(e,.55)); float s=max(dot(d,sun),0.); c+=vec3(1.,.93,.8)*(pow(s,600.)*8.+pow(s,24.)*.25); if(d.y<0.) c=mix(hor*.92,vec3(.62,.66,.68),smoothstep(0.,-.2,d.y));\n' +
      ' float n=fract(sin(dot(floor(d.xz*40.+d.y*12.),vec2(12.9,78.2)))*43758.5); c+=(n-.5)*.004; gl_FragColor=vec4(c,1.); }' });
  const m = new THREE.Mesh(new THREE.SphereGeometry(2000, 48, 24), mat); m.renderOrder = -1; scene.add(m);
  /* environment map for reflections on the paint and the glass, from the same sky and a grey ground */
  const es = new THREE.Scene(); es.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), mat.clone())); const gp = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshBasicMaterial({ color: 0x7D8084 })); gp.rotation.x = -Math.PI / 2; gp.position.y = -3; es.add(gp);
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(es, 0.02).texture; pm.dispose();
  return m;
}

/* ---------- what each part does, shown when you walk up to it ---------- */
const SPOTS = [
  { k: 'nose', x: 24, z: 0, r: 11, t: 'Nose and flight deck', d: 'The long, slender nose keeps the bow shock weak: the first step to a quieter sonic boom. The flight deck windows sit just behind it.', at: [31, 9], look: [17, 3.4, 0] },
  { k: 'ngear', x: 17.4, z: 0, r: 6, t: 'Nose landing gear', d: 'Two wheels on a long leg, steered from the flight deck. The tug pushes the aircraft back from the gate by this leg.' },
  { k: 'mgear', x: -12.8, z: 2.7, r: 10, t: 'Main landing gear', d: 'Two legs with four-wheel bogies carry most of the weight. They are long so the tail stays clear when the nose lifts about 11 degrees at take-off.', at: [-5.5, -7], look: [-12.8, 1.2, -2.7] },
  { k: 'eng', x: -22, z: 5, r: 15, t: 'Engines and spike inlets', d: 'Four engines with spike inlets. At Mach 1.7 the spike sets up shock waves that slow the air to below the speed of sound before it reaches the fan.', at: [-9.5, -12.5], look: [-21, 2, -5] },
  { k: 'wing', x: -21, z: 12, r: 9, t: 'Ogee delta wing', d: 'Long, thin and swept. At low speed it makes lift from vortices over the leading edge; at Mach 1.7 its thinness keeps wave drag low. Stand under it: the trailing edge is 2.5 m above the apron.', at: [-14.5, -11.5], look: [-22, 3, -9] },
  { k: 'tail', x: -31, z: 0, r: 10, t: 'Tail and fin', d: 'The tail cone sweeps upwards, which keeps it clear of the runway when the nose lifts at take-off. The fin carries the Vyadh mark.', at: [-44, -14], look: [-28, 5, 0] },
  { k: 'bridge', x: 30, z: -10, r: 9, t: 'Jet bridge, front door', d: 'Passengers board at the front door on the left, as on every airliner. Inside: 64 seats, two each side of the aisle.', at: [31, -21], look: [17, 4, -4] }
];

/* ---------- set up ---------- */
function init() {
  const cv = $('ramp3'); let renderer; try { renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' }); } catch (e) { return false; }
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, lite ? 1.4 : 1.75)); renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, 2, 0.1, 4000);
  scene.fog = new THREE.Fog(0xBFCFDF, 180, 1400);
  /* morning sun, 10 degrees up, from the front left of the aircraft: matches the sun in the photographed sky */
  const sunDir = new THREE.Vector3(0.591, 0.174, -0.788).normalize(), skyMesh = sky(scene, renderer, sunDir);
  const sun = new THREE.DirectionalLight(new THREE.Color().setRGB(1, 0.82, 0.6), 6.2); sun.position.copy(sunDir).multiplyScalar(120); scene.add(sun);
  const hemi = new THREE.HemisphereLight(0xCFE0F5, 0x6F6A62, 0.9); scene.add(hemi);
  if (!lite) { renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); Object.assign(sun.shadow.camera, { left: -80, right: 80, top: 60, bottom: -60, near: 20, far: 300 }); sun.shadow.camera.updateProjectionMatrix(); sun.shadow.bias = -0.0002; sun.shadow.normalBias = 0.09; }
  /* the aircraft, at full size, parked: no shock cone or contrails, navigation lights on */
  const sst = buildSST({ lite, coneLen: 0.5 }); sst.setShock(0); sst.setTrails(false); sst.machCone.visible = sst.tailCone.visible = false;
  sst.root.scale.setScalar(S); sst.root.position.set(0, H0, 0); scene.add(sst.root); sst.root.traverse(o => { if (o.isSprite) o.scale.multiplyScalar(0.1); }); /* light glows sized for daylight at full scale */
  gear(scene); const A = airport(scene);
  scene.traverse(o => { if (o.isMesh && !o.material.transparent && !o.material.isShaderMaterial && o.geometry && !(o.geometry.parameters && o.geometry.parameters.width >= 3000)) { o.castShadow = true; o.receiveShadow = true; } });
  G = { renderer, scene, camera, cv, sst, A, pos: new THREE.Vector3(-6, EYE, -31), yaw: 0, pitch: -0.02, keys: {}, tgt: null, last: 0, t: 0, spot: null, engaged: false };
  aim(new THREE.Vector3(7, 4.4, 0), true);
  /* the photographed sky replaces the drawn one: real light and real reflections on the paint and the glass */
  loadSky(renderer, 'apron_sky.hdr').then(({ tex, env }) => { scene.remove(skyMesh); scene.background = tex; scene.backgroundIntensity = 1.0; scene.environment = env; hemi.intensity = 0.1;
    scene.traverse(o => { const m = o.material; if (m && m.isMeshStandardMaterial && !m.userData.envK) { m.userData.envK = 1; m.envMapIntensity *= 0.72; } });
    scene.fog.color.setRGB(0.80, 0.78, 0.66); scene.fog.near = 260; scene.fog.far = 1500; }).catch(() => {});
  if (!lite) G.post = makePost(renderer, scene, camera, { ao: true, aoParams: { radius: 1.4, distanceFallOff: 1, thickness: 2 }, bloom: { strength: 0.32, radius: 0.6, threshold: 1.5 } });
  addEventListener('resize', size); size(); controls(); return true;
}
function size() { if (!G) return; const fs = G.cv.closest('.vfs-on'), w = G.cv.clientWidth || 900, h = fs ? Math.max(200, G.cv.clientHeight) : Math.round(w * (innerWidth < 700 ? 0.95 : 0.52)); G.renderer.setSize(w, h, false); if (G.post) G.post.setSize(w, h); G.camera.aspect = w / h; G.camera.updateProjectionMatrix(); }
/* yaw and pitch that look from the current position (or a given one) at a point */
function aim(p, now, from) { const o = from || G.pos, d = p.clone().sub(o), yaw = Math.atan2(-d.x, -d.z), pitch = Math.asin(d.y / d.length()); if (now) { G.yaw = yaw; G.pitch = pitch; } return { yaw, pitch }; }
/* places you cannot walk through: under the fuselage, the gear legs, the engines, the tug, the terminal */
function blocked(x, z) {
  if (x > 59.5 || Math.abs(x) > 160 || Math.abs(z) > 160) return true;
  if (x > -27 && x < 24 && Math.abs(z) < 1.9) return true;
  if (Math.hypot(x - 17.4, z) < 0.9 || Math.hypot(x + 12.8, Math.abs(z) - 2.7) < 1.4) return true;
  if (x > -29 && x < -17 && ((Math.abs(z) > 2.7 && Math.abs(z) < 4.6) || (Math.abs(z) > 5.4 && Math.abs(z) < 7.4))) return true;
  if (x > 22 && x < 29 && Math.abs(z) < 1.8) return true;
  /* vehicles and the jet bridge: belt loader, baggage carts, power unit, bridge support and rotunda */
  if ((x > -7.8 && x < -0.8 && z > 2.2 && z < 9.6) || (x > -17.8 && x < -7.4 && z > 9 && z < 11.4)) return true;
  if (Math.hypot(x - 11, z - 5.5) < 1.7 || Math.hypot(x - 28.6, z + 8) < 1.7 || Math.hypot(x - 56, z + 17) < 3.2) return true;
  return false;
}
function controls() {
  const cv = G.cv; let drag = null;
  cv.addEventListener('pointerdown', e => { G.engaged = true; drag = { x: e.clientX, y: e.clientY, yaw: G.yaw, pitch: G.pitch }; cv.setPointerCapture(e.pointerId); cv.style.cursor = 'grabbing'; G.tgt = null; });
  cv.addEventListener('pointermove', e => { if (!drag) return; const k = 0.0045; G.yaw = drag.yaw + (e.clientX - drag.x) * k; G.pitch = Math.max(-0.9, Math.min(0.95, drag.pitch + (e.clientY - drag.y) * k)); });
  const end = () => { drag = null; cv.style.cursor = 'grab'; }; cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
  const KM = { KeyW: 'f', KeyS: 'b', KeyA: 'sl', KeyD: 'sr', ArrowUp: 'f', ArrowDown: 'b', ArrowLeft: 'l', ArrowRight: 'r' };
  addEventListener('keydown', e => { const a = document.activeElement; if (!vis || (a && /INPUT|TEXTAREA|SELECT/.test(a.tagName))) return; const k = KM[e.code]; if (!k) { if (e.key === 'Shift') G.keys.run = true; return; } if (e.code.startsWith('Arrow') && !G.engaged) return; G.keys[k] = true; G.tgt = null; e.preventDefault(); });
  addEventListener('keyup', e => { const k = KM[e.code]; if (k) G.keys[k] = false; if (e.key === 'Shift') G.keys.run = false; });
  document.querySelectorAll('#rppad button').forEach(b => { const k = b.dataset.k, on = v => e => { e.preventDefault(); G.engaged = true; G.keys[k] = v; G.tgt = null; }; b.addEventListener('pointerdown', on(true)); ['pointerup', 'pointerleave', 'pointercancel'].forEach(t => b.addEventListener(t, on(false))); });
  document.querySelectorAll('#rpgo button').forEach(b => b.onclick = () => { const s = SPOTS.find(x => x.k === b.dataset.go); if (!s) return; const to = new THREE.Vector3(s.at[0], EYE, s.at[1]), a = aim(new THREE.Vector3(...s.look), false, to); G.tgt = { pos: to, yaw: a.yaw, pitch: a.pitch }; G.engaged = true; });
}
function card(s) { const c = $('rpcard'); if (!c || G.spot === (s && s.k)) return; G.spot = s && s.k; c.hidden = !s; if (s) { c.querySelector('b').textContent = s.t; c.querySelector('span').textContent = s.d; } }

function frame(now) {
  requestAnimationFrame(frame); if (!G || document.hidden || !vis) return;
  const dt = G.last ? Math.min(0.05, (now - G.last) / 1000) : 0.016; G.last = now; G.t += dt;
  const k = G.keys, sp = (k.run ? 8 : 3.2) * dt;
  G.yaw += ((k.l ? 1 : 0) - (k.r ? 1 : 0)) * 1.5 * dt;
  const fw = (k.f ? 1 : 0) - (k.b ? 1 : 0), st = (k.sr ? 1 : 0) - (k.sl ? 1 : 0);
  if (fw || st) { const fx = -Math.sin(G.yaw), fz = -Math.cos(G.yaw), nx = G.pos.x + (fx * fw + -fz * st) * sp, nz = G.pos.z + (fz * fw + fx * st) * sp;
    if (!blocked(nx, nz)) { G.pos.x = nx; G.pos.z = nz; } else if (!blocked(nx, G.pos.z)) G.pos.x = nx; else if (!blocked(G.pos.x, nz)) G.pos.z = nz; G.bob = (G.bob || 0) + dt * (k.run ? 12 : 8.5); }
  if (G.tgt) { const a = 1 - Math.exp(-dt * 2.6); G.pos.lerp(G.tgt.pos, a); let dy = G.tgt.yaw - G.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); G.yaw += dy * a; G.pitch += (G.tgt.pitch - G.pitch) * a; if (G.pos.distanceTo(G.tgt.pos) < 0.05 && Math.abs(dy) < 0.01) G.tgt = null; }
  G.pos.y = EYE + ((fw || st) && !RM ? 0.03 * Math.sin(G.bob) : 0);
  const c = G.camera; c.position.copy(G.pos); c.lookAt(G.pos.x - Math.sin(G.yaw) * Math.cos(G.pitch), G.pos.y + Math.sin(G.pitch), G.pos.z - Math.cos(G.yaw) * Math.cos(G.pitch));
  G.sst.update(G.t, dt);
  let best = null, bd = 1e9; SPOTS.forEach(s => { const sym = /gear|eng|wing/.test(s.k) && s.k !== 'ngear', d = Math.hypot(G.pos.x - s.x, sym ? Math.abs(G.pos.z) - Math.abs(s.z) : G.pos.z - s.z); if (d < s.r && d < bd) { bd = d; best = s; } }); card(best);
  if (G.post) G.post.render(G.t); else G.renderer.render(G.scene, c);
}
function start() { if (G || !$('ramp3')) return; if (!init()) { $('ramp3').closest('.rp').hidden = true; return; } requestAnimationFrame(frame); }
const io = new IntersectionObserver(es => { vis = es[0].isIntersecting; if (vis) start(); else if (G) { G.engaged = false; G.keys = {}; } }, { rootMargin: '300px' });
if ($('ramp3')) io.observe($('ramp3'));
