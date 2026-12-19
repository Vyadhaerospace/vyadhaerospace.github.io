/* Vyadh VSA-1 concept: the passenger cabin in 3D. 16 rows of four leather seats, two each side of the aisle, small
   windows cut in the sidewall (as on Concorde, since the cabin is pressurised for 17 km), overhead bins, a Machmeter on
   the front bulkhead and lavatories at the back. Outside the windows the sky is computed for the altitude: the horizon
   dips by acos(R/(R+h)), the zenith darkens as the air thins, and the sea and clouds slide past at the ground speed.
   Play the flight: gate, subsonic climb, transonic acceleration over the sea, supersonic climb and Mach 1.7 cruise. */
import * as THREE from './three.module.min.js?v=4d8e72af';
import { RoundedBoxGeometry } from './RoundedBoxGeometry.js?v=e8211bd7';

const $ = id => document.getElementById(id), RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const ROWS = 16, PITCH = 0.97, Z0 = 2.4, L = Z0 + (ROWS - 1) * PITCH + 1.75, SEATX = { A: -1.05, B: -0.5, C: 0.5, D: 1.05 };
const WIN = { w: 0.2, h: 0.28, y: 1.06 };

/* ---------- the flight: standard atmosphere, Mach and altitude along a typical VSA-1 sector over the sea ---------- */
function isa(hkm) { const h = hkm * 1000, T = h < 11000 ? 288.15 - 0.0065 * h : 216.65, p = h < 11000 ? 101325 * Math.pow(T / 288.15, 5.2559) : 22632 * Math.exp(-(h - 11000) / 6341.6); return { T, p, a: Math.sqrt(1.4 * 287.05 * T) }; }
const KEYS = [[0, 0, 0, 'At the gate'], [0.08, 0, 0.0, 'Take-off roll'], [0.12, 0.4, 0.3, 'Take-off'], [0.34, 9.5, 0.95, 'Subsonic climb'], [0.42, 11, 1.0, 'Through Mach 1 over the sea'], [0.5, 12, 1.25, 'Transonic acceleration'], [0.68, 17, 1.7, 'Supersonic climb'], [1, 17, 1.7, 'Cruise at Mach 1.7']];
function flight(t) {
  let i = 1; while (i < KEYS.length - 1 && KEYS[i][0] < t) i++;
  const a = KEYS[i - 1], b = KEYS[i], f = Math.min(1, Math.max(0, (t - a[0]) / Math.max(1e-6, b[0] - a[0]))), s = f * f * (3 - 2 * f);
  const h = a[1] + (b[1] - a[1]) * s, M = a[2] + (b[2] - a[2]) * s, at = isa(h);
  const ph = t < 0.04 ? KEYS[0][3] : t >= 0.995 ? KEYS[7][3] : b[3];
  return { t, h, M, T: at.T, p: at.p, V: M * at.a, Tw: at.T * (1 + 0.89 * 0.2 * M * M), hor: Math.sqrt(2 * 6371 * h + h * h), cab: h < 1.8 ? h : 1.8, ph };
}

/* ---------- textures drawn once ---------- */
function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }

/* cross-section of the cabin lining (right half, from the floor edge up to the centre of the ceiling); mirrored for the left */
const HALF = [[1.33, 0], [1.45, 0.3], [1.52, 0.72], [1.53, 1.05], [1.5, 1.38], [1.42, 1.62], [1.28, 1.84], [1.02, 2.0], [0.6, 2.09], [0, 2.12]];
function profile(n) {
  const right = new THREE.CatmullRomCurve3(HALF.map(([x, y]) => new THREE.Vector3(x, y, 0)), false, 'centripetal').getPoints(n);
  const left = right.slice().reverse().map(p => new THREE.Vector3(-p.x, p.y, 0));
  const pts = left.concat(right.slice(1)); let s = [0]; for (let i = 1; i < pts.length; i++) s.push(s[i - 1] + pts[i].distanceTo(pts[i - 1]));
  return { pts, s, len: s[s.length - 1] };
}
/* arc length (u) where the lining passes a given height, on the right side */
function uAt(P, y, right) { const n = P.pts.length; for (let i = 1; i < n; i++) { const a = P.pts[i - 1], b = P.pts[i]; if (right ? a.x <= 0 || b.x <= 0 : a.x >= 0 || b.x >= 0) continue; if ((a.y - y) * (b.y - y) <= 0 && a.y !== b.y && Math.max(a.y, b.y) < 1.7) { const f = (y - a.y) / (b.y - a.y); return P.s[i - 1] + f * (P.s[i] - P.s[i - 1]); } } return 0; }

function lining(P) {
  /* one long shell: u around the section, v along the cabin; window holes come from an alpha map */
  const nz = 2, pos = [], uv = [], nrm = [], idx = [], n = P.pts.length;
  for (let k = 0; k < nz; k++) { const z = k * L; for (let i = 0; i < n; i++) { const p = P.pts[i]; pos.push(p.x, p.y, z); uv.push(P.s[i] / P.len, z / L);
    const a = P.pts[Math.max(0, i - 1)], b = P.pts[Math.min(n - 1, i + 1)], tx = b.x - a.x, ty = b.y - a.y, l = Math.hypot(tx, ty) || 1; nrm.push(ty / l, -tx / l, 0); } }
  for (let i = 0; i < n - 1; i++) { const a = i, b = i + 1, c = n + i, d = n + i + 1; idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3)); g.setIndex(idx);
  /* colour and alpha: panels, window reveals and holes */
  const TW = 1024, TH = 4096, [cc, cg] = canvas(TW, TH), [ac, ag] = canvas(TW, TH), U = u => u / P.len * TW, V = z => z / L * TH;
  cg.fillStyle = '#ECE8E1'; cg.fillRect(0, 0, TW, TH); ag.fillStyle = '#fff'; ag.fillRect(0, 0, TW, TH);
  const dado = [uAt(P, 0.45, false), uAt(P, 0.45, true)]; cg.fillStyle = '#C9CDD4'; cg.fillRect(0, 0, U(dado[0]), TH); cg.fillRect(U(dado[1]), 0, TW - U(dado[1]), TH);
  const cl = [uAt(P, 1.58, false), uAt(P, 1.58, true)], grd = cg.createLinearGradient(U(cl[0]), 0, U(cl[1]), 0); grd.addColorStop(0, '#F3F1EC'); grd.addColorStop(0.5, '#FAFAF8'); grd.addColorStop(1, '#F3F1EC'); cg.fillStyle = grd; cg.fillRect(U(cl[0]), 0, U(cl[1]) - U(cl[0]), TH);
  cg.strokeStyle = 'rgba(120,120,120,.18)'; cg.lineWidth = 2; for (let r = 0; r <= ROWS + 2; r++) { const y = V(Z0 - 0.4 + r * PITCH); cg.beginPath(); cg.moveTo(0, y); cg.lineTo(U(cl[0]), y); cg.moveTo(U(cl[1]), y); cg.lineTo(TW, y); cg.stroke(); }
  [false, true].forEach(right => { const uc = uAt(P, WIN.y, right), uw = WIN.h, zw = WIN.w; for (let r = 0; r < ROWS; r++) { const zc = Z0 + r * PITCH + 0.22;
    const x0 = U(uc - uw / 2), x1 = U(uc + uw / 2), y0 = V(zc - zw / 2), y1 = V(zc + zw / 2), rx = Math.min(x1 - x0, y1 - y0) * 0.42;
    /* reveal: a lighter bevel with a soft shadow round the hole */
    cg.fillStyle = 'rgba(0,0,0,.07)'; rr(cg, x0 - 9, y0 - 9, x1 - x0 + 18, y1 - y0 + 18, rx + 8); cg.fill();
    cg.fillStyle = '#F8F7F3'; rr(cg, x0 - 6, y0 - 6, x1 - x0 + 12, y1 - y0 + 12, rx + 5); cg.fill();
    ag.fillStyle = '#000'; rr(ag, x0, y0, x1 - x0, y1 - y0, rx); ag.fill(); } });
  const map = new THREE.CanvasTexture(cc), alpha = new THREE.CanvasTexture(ac); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8; map.flipY = false; alpha.flipY = false; /* v runs with z */
  return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map, alphaMap: alpha, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.82, metalness: 0 }));
}

/* bulkhead: the section filled in, with a door opening (front: galley curtain, back: two lavatory doors) */
function bulkhead(P, z, front) {
  const sh = new THREE.Shape(); P.pts.forEach((p, i) => i ? sh.lineTo(p.x, p.y) : sh.moveTo(p.x, p.y)); sh.lineTo(P.pts[0].x, 0);
  const g = new THREE.ShapeGeometry(sh, 24); const [c, x] = canvas(1024, 768), W = 1024, H = 768, X = v => (v + 1.6) / 3.2 * W, Y = v => H - v / 2.2 * H;
  x.fillStyle = '#E6E2DA'; x.fillRect(0, 0, W, H);
  if (front) {
    const cu = x.createLinearGradient(X(-0.38), 0, X(0.38), 0); for (let k = 0; k <= 12; k++) cu.addColorStop(k / 12, k % 2 ? '#25365A' : '#2F4470'); x.fillStyle = cu; x.fillRect(X(-0.38), Y(1.95), X(0.38) - X(-0.38), Y(0) - Y(1.95));
    x.fillStyle = '#C9A24A'; x.fillRect(X(-0.4), Y(1.97), X(0.4) - X(-0.4), 6);
    x.fillStyle = '#D6D1C7'; x.fillRect(X(-1.5), Y(1.0), X(-0.5) - X(-1.5), 8); x.fillRect(X(0.5), Y(1.0), X(1.5) - X(0.5), 8);
  } else {
    [-0.62, 0.62].forEach(cx0 => { x.fillStyle = '#D3CEC4'; rr(x, X(cx0 - 0.33), Y(1.92), X(cx0 + 0.33) - X(cx0 - 0.33), Y(0) - Y(1.92), 10); x.fill();
      x.fillStyle = '#B9B3A7'; x.fillRect(X(cx0 + 0.2), Y(1.0), 10, 40); x.fillStyle = '#4F6B8F'; x.font = '600 26px Archivo, system-ui, sans-serif'; x.textAlign = 'center'; x.fillText('Lavatory', X(cx0), Y(1.55)); });
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const uv = g.attributes.position; const uva = new Float32Array(uv.count * 2); for (let i = 0; i < uv.count; i++) { uva[2 * i] = (uv.getX(i) + 1.6) / 3.2; uva[2 * i + 1] = uv.getY(i) / 2.2; } g.setAttribute('uv', new THREE.BufferAttribute(uva, 2));
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: t, roughness: 0.75, side: THREE.DoubleSide })); m.position.z = z; return m;
}

/* the sky outside, from the altitude: horizon dip, zenith colour, haze, sea and a cloud deck below */
function skyMaterial() {
  return new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false,
    uniforms: { h: { value: 0 }, off: { value: new THREE.Vector2() }, sun: { value: new THREE.Vector3(0.6, 0.35, -0.7).normalize() }, land: { value: 1 } },
    vertexShader: 'varying vec3 vD;void main(){vD=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform float h,land;uniform vec2 off;uniform vec3 sun;varying vec3 vD;
      float hs(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y);}
      float fbm(vec2 p){float s=0.,a=.5;for(int k=0;k<5;k++){s+=a*ns(p);p*=2.03;a*=.5;}return s;}
      void main(){vec3 d=normalize(vD);float e=asin(clamp(d.y,-1.,1.)),R=6371.,dip=acos(R/(R+max(h,.001)));
        float th=clamp(h/17.,0.,1.);vec3 zen=mix(vec3(.18,.42,.86),vec3(.02,.06,.24),pow(th,.8)),hor=mix(vec3(.80,.87,.95),vec3(.58,.72,.90),th);
        float sg=pow(max(dot(d,sun),0.),400.)*3.+pow(max(dot(d,sun),0.),8.)*.25;
        vec3 c;
        if(e>-dip){float t=clamp((e+dip)/(1.5708+dip),0.,1.);c=mix(hor,zen,pow(t,mix(.55,.35,th)));
          if(h<2.5&&d.y>.02){float dc=(2.5-h)/d.y;vec2 p=d.xz*dc*.35+off*.35;float cl=smoothstep(.5,.75,fbm(p));c=mix(c,vec3(.96),cl*.85*exp(-dc/40.));}
          c+=vec3(1.,.95,.85)*sg;}
        else{float sd=max(sin(-e-dip*.92),.0008),dist=h/sd;vec2 p=d.xz*dist+off;
          vec3 g=land>.5?mix(vec3(.30,.36,.24),vec3(.52,.48,.38),ns(p*.6)):mix(vec3(.04,.16,.30),vec3(.06,.22,.38),fbm(p*2.));
          if(land>.5)g=mix(g,vec3(.45,.47,.50),smoothstep(.48,.5,ns(p*.15))*.4);
          float hz=1.-exp(-dist/mix(25.,160.,th));c=mix(g,hor*.96,hz);
          if(h>3.){float dc=(h-2.5)/sd;vec2 q=d.xz*dc*.35+off*.35;float cl=smoothstep(.52,.78,fbm(q));c=mix(c,mix(vec3(.97),hor,1.-exp(-dc/120.)),cl*.9*(1.-hz*.6));}
          c+=vec3(1.,.95,.85)*sg*.3;}
        gl_FragColor=vec4(c,1.);}` });
}

let G = null;
function init() {
  const cv = $('cab3'); let renderer; try { renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true }); } catch (e) { return false; }
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, innerWidth < 760 ? 1.5 : 1.75)); renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(62, 2, 0.02, 2000);
  const P = profile(26);
  const skyM = skyMaterial(), sky = new THREE.Mesh(new THREE.SphereGeometry(800, 48, 24), skyM); sky.renderOrder = -1; scene.add(sky);
  const wall = lining(P); scene.add(wall); scene.add(bulkhead(P, 0.001, true)); scene.add(bulkhead(P, L - 0.001, false));
  /* floor: carpet with an aisle runner and floor-path lights */
  const [fc, fx] = canvas(256, 1024); fx.fillStyle = '#2A3346'; fx.fillRect(0, 0, 256, 1024); for (let k = 0; k < 2600; k++) { fx.fillStyle = `rgba(255,255,255,${Math.random() * 0.05})`; fx.fillRect(Math.random() * 256, Math.random() * 1024, 2, 2); }
  fx.fillStyle = '#34405A'; fx.fillRect(96, 0, 64, 1024); const ft = new THREE.CanvasTexture(fc); ft.colorSpace = THREE.SRGBColorSpace;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(2.7, L), new THREE.MeshStandardMaterial({ map: ft, roughness: 0.95 })); floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0.001, L / 2); scene.add(floor);
  const pathM = new THREE.MeshBasicMaterial({ color: 0x8FD3FF }); [-0.27, 0.27].forEach(x => { const s = new THREE.Mesh(new THREE.PlaneGeometry(0.012, L - 3), pathM); s.rotation.x = -Math.PI / 2; s.position.set(x, 0.004, L / 2); scene.add(s); });
  /* overhead bins with seams and reading lights */
  const [bc, bx] = canvas(64, 1024); bx.fillStyle = '#F4F2EE'; bx.fillRect(0, 0, 64, 1024); bx.fillStyle = 'rgba(0,0,0,.18)'; for (let r = 0; r <= 9; r++) bx.fillRect(0, Math.round(r / 9 * 1023), 64, 2);
  const bt = new THREE.CanvasTexture(bc); bt.colorSpace = THREE.SRGBColorSpace;
  const binL = L - 3.4, binG = new RoundedBoxGeometry(0.5, 0.38, binL, 3, 0.05); const binM = new THREE.MeshStandardMaterial({ color: 0xF4F2EE, roughness: 0.55, map: bt });
  [-1, 1].forEach(sd => { const b = new THREE.Mesh(binG, binM); b.position.set(sd * 1.1, 1.78, Z0 - 0.5 + binL / 2); scene.add(b);
    const lip = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.02, binL), new THREE.MeshBasicMaterial({ color: 0xFFE7C4 })); lip.position.set(sd * 0.84, 1.6, Z0 - 0.5 + binL / 2); scene.add(lip); });
  /* ceiling light strip */
  const strip = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.01, L - 2.2), new THREE.MeshBasicMaterial({ color: 0xFFF1DC })); strip.position.set(0, 2.1, L / 2); scene.add(strip);
  /* window reveals: a short plastic tunnel behind each hole, so the windows have depth */
  const tun = new THREE.Shape(); const tw = WIN.w / 2 + 0.012, tz = WIN.h / 2 + 0.012, r0 = 0.075; tun.moveTo(-tw + r0, -tz); tun.lineTo(tw - r0, -tz); tun.quadraticCurveTo(tw, -tz, tw, -tz + r0); tun.lineTo(tw, tz - r0); tun.quadraticCurveTo(tw, tz, tw - r0, tz); tun.lineTo(-tw + r0, tz); tun.quadraticCurveTo(-tw, tz, -tw, tz - r0); tun.lineTo(-tw, -tz + r0); tun.quadraticCurveTo(-tw, -tz, -tw + r0, -tz);
  const hole = new THREE.Path(), hw = WIN.w / 2 - 0.002, hz = WIN.h / 2 - 0.002, r1 = 0.07; hole.moveTo(-hw + r1, -hz); hole.lineTo(hw - r1, -hz); hole.quadraticCurveTo(hw, -hz, hw, -hz + r1); hole.lineTo(hw, hz - r1); hole.quadraticCurveTo(hw, hz, hw - r1, hz); hole.lineTo(-hw + r1, hz); hole.quadraticCurveTo(-hw, hz, -hw, hz - r1); hole.lineTo(-hw, -hz + r1); hole.quadraticCurveTo(-hw, -hz, -hw + r1, -hz); tun.holes.push(hole);
  const ringG = new THREE.ExtrudeGeometry(tun, { depth: 0.07, bevelEnabled: false, curveSegments: 6 }); ringG.translate(0, 0, 0);
  /* a frame only: shell of the tunnel = outer extrusion with the inner part culled by drawing it from inside */
  const frameM = new THREE.MeshStandardMaterial({ color: 0xE4E1DA, roughness: 0.6, side: THREE.DoubleSide });
  const frames = new THREE.InstancedMesh(ringG, frameM, ROWS * 2), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e3 = new THREE.Euler(), v3 = new THREE.Vector3(), s3 = new THREE.Vector3(1, 1, 1);
  let k = 0; [-1, 1].forEach(sd => { const xw = 1.528 * sd; for (let r = 0; r < ROWS; r++) { const zc = Z0 + r * PITCH + 0.22; e3.set(0, sd * Math.PI / 2, Math.PI / 2 * 0); q.setFromEuler(e3); v3.set(xw - sd * 0.02, WIN.y, zc); m4.compose(v3, q, s3); frames.setMatrixAt(k++, m4); } });
  scene.add(frames);
  /* seats: instanced parts */
  const navy = new THREE.Color(0x22324F), tan = new THREE.Color(0xA27A4C), N = ROWS * 4;
  const leather = new THREE.MeshStandardMaterial({ roughness: 0.48, metalness: 0.05 }), cover = new THREE.MeshStandardMaterial({ color: 0xD7DCE3, roughness: 0.85 }), metalM = new THREE.MeshStandardMaterial({ color: 0x9AA4B1, metalness: 0.7, roughness: 0.35 });
  const parts = [[new RoundedBoxGeometry(0.5, 0.13, 0.5, 3, 0.05), leather, true], [new RoundedBoxGeometry(0.5, 0.74, 0.13, 3, 0.05), leather, true], [new RoundedBoxGeometry(0.42, 0.2, 0.14, 2, 0.04), cover, false],
    [new RoundedBoxGeometry(0.055, 0.06, 0.46, 2, 0.02), leather, true], [new THREE.BoxGeometry(0.035, 0.36, 0.035), metalM, false], [new THREE.PlaneGeometry(0.2, 0.13), new THREE.MeshBasicMaterial({ color: 0x0E2A48 }), false]];
  const inst = parts.map(([g, m, col]) => { const im = new THREE.InstancedMesh(g, m, N * (g.parameters && g.parameters.width === 0.055 ? 2 : g.parameters && g.parameters.height === 0.36 ? 2 : 1)); scene.add(im); return { im, col, n: 0 }; });
  const put = (o, x, y, z, rx, c) => { e3.set(rx || 0, 0, 0); q.setFromEuler(e3); v3.set(x, y, z); m4.compose(v3, q, s3); o.im.setMatrixAt(o.n, m4); if (o.col) o.im.setColorAt(o.n, c); o.n++; };
  for (let r = 1; r <= ROWS; r++) for (const c of 'ABCD') { const x = SEATX[c], z = Z0 + (r - 1) * PITCH, cl = r === 1 ? tan : navy, tilt = -0.2;
    put(inst[0], x, 0.46, z, 0, cl); put(inst[1], x, 0.88, z + 0.27, tilt, cl); put(inst[2], x, 1.2, z + 0.33, tilt, cl);
    put(inst[3], x - 0.28, 0.63, z + 0.02, 0, cl); put(inst[3], x + 0.28, 0.63, z + 0.02, 0, cl); put(inst[4], x - 0.18, 0.2, z, 0); put(inst[4], x + 0.18, 0.2, z, 0);
    const sc = inst[5]; e3.set(tilt, Math.PI, 0); q.setFromEuler(e3); v3.set(x, 1.0, z + 0.35); m4.compose(v3, q, s3); sc.im.setMatrixAt(sc.n++, m4); }
  inst.forEach(o => { o.im.count = o.n; o.im.instanceMatrix.needsUpdate = true; if (o.im.instanceColor) o.im.instanceColor.needsUpdate = true; });
  /* Machmeter on the front bulkhead */
  const [mc, mx] = canvas(1024, 256), mt = new THREE.CanvasTexture(mc); mt.colorSpace = THREE.SRGBColorSpace;
  const meter = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.275), new THREE.MeshBasicMaterial({ map: mt, toneMapped: false })); meter.position.set(0, 1.7, 0.01); scene.add(meter);
  /* light: cool daylight through the windows, warm cabin lighting under the bins */
  const hemi = new THREE.HemisphereLight(0xDDE8FF, 0x5A5E68, 1.25); scene.add(hemi);
  const sunL = new THREE.DirectionalLight(0xFFF4E6, 0.6); sunL.position.set(3, 2, -2); scene.add(sunL);
  const cab = []; for (let i = 0; i < 6; i++) { const pl = new THREE.PointLight(0xFFE8CC, 2.4, 7, 1.5); pl.position.set(0, 1.95, 1.6 + i * (L - 3.2) / 5); scene.add(pl); cab.push(pl); }
  G = { renderer, scene, camera, cv, sky, skyM, meter, mx, mt, cab, hemi, strip, pathM, yaw: 0, pitch: -0.06, pos: new THREE.Vector3(0, 1.62, L - 1.3), tgt: null, t: 0, play: false, view: 'aisle', seat: '9D', off: new THREE.Vector2(), last: 0 };
  addEventListener('resize', size); size(); controls(); return true;
}
function size() { if (!G) return; const w = G.cv.clientWidth || 900, h = Math.round(w * (innerWidth < 700 ? 0.8 : 0.5)); G.renderer.setSize(w, h, false); G.camera.aspect = w / h; G.camera.updateProjectionMatrix(); }

/* look around by dragging; views move the eye smoothly */
function controls() {
  let drag = null; const cv = G.cv;
  cv.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, yaw: G.yaw, pitch: G.pitch }; cv.setPointerCapture(e.pointerId); cv.style.cursor = 'grabbing'; });
  cv.addEventListener('pointermove', e => { if (!drag) return; const k = 0.0055; G.yaw = drag.yaw + (e.clientX - drag.x) * k; G.pitch = Math.max(-0.7, Math.min(0.6, drag.pitch + (e.clientY - drag.y) * k)); G.tgt = null; });
  const end = () => { drag = null; cv.style.cursor = 'grab'; }; cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
}
function seatEye(id, win) {
  const r = Math.min(ROWS, Math.max(1, parseInt(id, 10) || 9)), c = (id.slice(-1) || 'D').toUpperCase(), x = SEATX[c] || 1.05, z = Z0 + (r - 1) * PITCH + 0.12, side = x > 0 ? 1 : -1;
  if (win) { const zw = Z0 + (r - 1) * PITCH + 0.22; return { pos: new THREE.Vector3(side * 1.08, 1.11, zw + 0.3), yaw: -side * 1.32, pitch: -0.02 }; }
  return { pos: new THREE.Vector3(x * 0.96, 1.16, z + 0.12), yaw: -side * 0.18, pitch: -0.1 };
}
function go(view) {
  if (!G) return; G.view = view;
  const v = view === 'aisle' ? { pos: new THREE.Vector3(0, 1.62, L - 1.3), yaw: 0, pitch: -0.06 } : seatEye(G.seat, view === 'window');
  G.tgt = v; document.querySelectorAll('#c3view button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === view)));
}

function meterDraw(f) {
  const x = G.mx, W = 1024, H = 256; x.fillStyle = '#05090F'; x.fillRect(0, 0, W, H); x.strokeStyle = '#26364D'; x.lineWidth = 6; x.strokeRect(3, 3, W - 6, H - 6);
  x.fillStyle = '#7DE3C3'; x.font = '600 34px Archivo, system-ui, sans-serif'; x.textAlign = 'left'; x.fillText('MACH', 40, 80); x.font = '300 120px Archivo, system-ui, sans-serif'; x.fillText(f.M.toFixed(2), 34, 200);
  x.fillStyle = '#C9D7E5'; x.font = '500 34px Archivo, system-ui, sans-serif'; const col = (lab, v, X) => { x.fillStyle = '#7F94AA'; x.font = '500 26px Archivo, system-ui, sans-serif'; x.fillText(lab, X, 84); x.fillStyle = '#EAF2FA'; x.font = '400 54px Archivo, system-ui, sans-serif'; x.fillText(v, X, 160); };
  col('ALTITUDE', (Math.round(f.h * 100) * 10).toLocaleString('en-IN') + ' m', 390); col('OUTSIDE', Math.round(f.T - 273.15) + ' °C', 690); x.fillStyle = '#7F94AA'; x.font = '500 26px Archivo, system-ui, sans-serif'; x.fillText('GROUND SPEED ' + Math.round(f.V * 3.6).toLocaleString('en-IN') + ' km/h', 390, 222);
  G.mt.needsUpdate = true;
}
function apply(f) {
  const u = G.skyM.uniforms; u.h.value = f.h; u.land.value = f.t < 0.2 ? 1 : 0;
  const cruise = Math.min(1, Math.max(0, (f.t - 0.15) / 0.3)), day = 1 - 0.25 * Math.min(1, f.h / 17);
  /* boarding: warm white; cruise: dimmer, cooler mood lighting */
  const warm = new THREE.Color(0xFFE6C6), cool = new THREE.Color(0xC9D8FF), c = warm.clone().lerp(cool, cruise);
  G.cab.forEach(l => { l.color.copy(c); l.intensity = 2.4 - 0.7 * cruise; }); G.strip.material.color.copy(c); G.hemi.intensity = 1.25 * day;
  meterDraw(f);
  const s = $('c3stats'); if (s) s.innerHTML = [['Flight', f.ph], ['Mach', f.M.toFixed(2)], ['Altitude', (Math.round(f.h * 100) * 10).toLocaleString('en-IN') + ' m'], ['Outside air', Math.round(f.T - 273.15) + ' °C, ' + (f.p / 1000).toFixed(f.p < 1e4 ? 1 : 0) + ' kPa'],
    ['Ground speed', Math.round(f.V * 3.6).toLocaleString('en-IN') + ' km/h'], ['Skin by the window', Math.round(f.Tw - 273.15) + ' °C'], ['Horizon', f.h > 0.05 ? Math.round(f.hor) + ' km away' : 'hidden by the terminal'], ['Cabin altitude', (Math.round(f.cab * 100) * 10).toLocaleString('en-IN') + ' m']]
    .map(([a, b]) => `<div><span>${a}</span><b>${b}</b></div>`).join('');
  const ph = $('c3t'); if (ph && document.activeElement !== ph) ph.value = Math.round(f.t * 1000);
}
function frame(now) {
  requestAnimationFrame(frame); if (!G || document.hidden || !vis) return;
  const dt = G.last ? Math.min(0.05, (now - G.last) / 1000) : 0.016; G.last = now;
  if (G.play) { G.t = Math.min(1, G.t + dt / 42); if (G.t >= 1) { G.play = false; $('c3play').textContent = 'Play the flight again'; } }
  const f = flight(G.t); if (G.play || G.dirty) { apply(f); G.dirty = false; }
  /* the ground slides past at the ground speed (km per second), seen from the cabin */
  G.off.y += (f.V / 1000) * dt * (RM ? 0 : 1) * (f.t < 0.08 ? 0 : 1); G.skyM.uniforms.off.value.set(G.off.x, G.off.y);
  if (G.tgt) { const k = 1 - Math.exp(-dt * 4); G.pos.lerp(G.tgt.pos, k); G.yaw += (G.tgt.yaw - G.yaw) * k; G.pitch += (G.tgt.pitch - G.pitch) * k; if (G.pos.distanceTo(G.tgt.pos) < 0.002 && Math.abs(G.tgt.yaw - G.yaw) < 0.002) G.tgt = null; }
  /* slight vibration on the take-off roll only */
  const shake = f.t > 0.08 && f.t < 0.12 && !RM ? 0.002 * Math.sin(now * 0.09) : 0;
  G.camera.position.set(G.pos.x, G.pos.y + shake, G.pos.z); const d = new THREE.Vector3(-Math.sin(G.yaw) * Math.cos(G.pitch), Math.sin(G.pitch), -Math.cos(G.yaw) * Math.cos(G.pitch));
  G.camera.lookAt(G.camera.position.clone().add(d)); G.sky.position.copy(G.camera.position);
  G.renderer.render(G.scene, G.camera);
}
let vis = false;
function start() {
  if (G || !$('cab3')) return; if (!init()) { $('cab3').closest('.c3').hidden = true; return; }
  G.dirty = true; G.t = 0.9; G.view = 'window'; go('window');
  $('c3play').onclick = () => { if (G.t >= 1) G.t = 0; G.play = !G.play; $('c3play').textContent = G.play ? 'Pause' : 'Play the flight'; };
  $('c3t').addEventListener('input', () => { G.t = +$('c3t').value / 1000; G.play = false; $('c3play').textContent = 'Play the flight'; G.dirty = true; });
  document.querySelectorAll('#c3view button').forEach(b => b.onclick = () => go(b.dataset.v));
  addEventListener('vy:seat', e => { G.seat = e.detail; go(G.view === 'aisle' ? 'seat' : G.view); });
  requestAnimationFrame(frame);
}
/* build only when the cabin comes near the screen */
const io = new IntersectionObserver(es => { vis = es[0].isIntersecting; if (vis) start(); }, { rootMargin: '300px' }); if ($('cab3')) io.observe($('cab3'));
window.vyCabin3D = true;
