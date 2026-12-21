/* Vyadh VSA-1 concept: the passenger cabin in 3D. 16 rows of four leather seats, two each side of the aisle, small
   windows cut in the sidewall (as on Concorde, since the cabin is pressurised for 17 km), overhead bins, a Machmeter on
   the front bulkhead and lavatories at the back. Outside the windows the sky is computed for the altitude: the horizon
   dips by acos(R/(R+h)), the zenith darkens as the air thins, and the sea and clouds slide past at the ground speed.
   Play the flight: gate, subsonic climb, transonic acceleration over the sea, supersonic climb and Mach 1.7 cruise. */
import * as THREE from './three.module.min.js?v=4d8e72af';
import { RoundedBoxGeometry } from './RoundedBoxGeometry.js?v=e8211bd7';
import { seated, standing, peopleMaterials, PALETTE, rng } from './people3d.js?v=66153410';
import { makePost } from './sstpost.js?v=d6a45d68';
import { passengers, standing as standingReal, hostess, PASSENGERS } from './realpeople.js?v=c4367431';

const $ = id => document.getElementById(id), RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const ROWS = 16, PITCH = 0.97, Z0 = 2.4, L = Z0 + (ROWS - 1) * PITCH + 1.75, SEATX = { A: -1.05, B: -0.5, C: 0.5, D: 1.05 };
const WIN = { w: 0.2, h: 0.28, y: 1.06 }, WZ = -0.15; /* window centre, ahead of the seated eye */

/* ---------- the flight: standard atmosphere, Mach and altitude along a typical VSA-1 sector over the sea ---------- */
function isa(hkm) { const h = hkm * 1000, T = h < 11000 ? 288.15 - 0.0065 * h : 216.65, p = h < 11000 ? 101325 * Math.pow(T / 288.15, 5.2559) : 22632 * Math.exp(-(h - 11000) / 6341.6); return { T, p, a: Math.sqrt(1.4 * 287.05 * T) }; }
const KEYS = [[0, 0, 0, 'At the gate'], [0.07, 0, 0, 'Taxi to the runway'], [0.08, 0, 0.0, 'Take-off roll'], [0.12, 0.4, 0.3, 'Take-off'], [0.34, 9.5, 0.95, 'Subsonic climb'], [0.42, 11, 1.0, 'Through Mach 1 over the sea'], [0.5, 12, 1.25, 'Transonic acceleration'], [0.68, 17, 1.7, 'Supersonic climb'], [1, 17, 1.7, 'Cruise at Mach 1.7']];
function flight(t) {
  let i = 1; while (i < KEYS.length - 1 && KEYS[i][0] < t) i++;
  const a = KEYS[i - 1], b = KEYS[i], f = Math.min(1, Math.max(0, (t - a[0]) / Math.max(1e-6, b[0] - a[0]))), s = f * f * (3 - 2 * f);
  const h = a[1] + (b[1] - a[1]) * s, M = a[2] + (b[2] - a[2]) * s, at = isa(h);
  const ph = t < 0.03 ? KEYS[0][3] : t >= 0.995 ? KEYS[KEYS.length - 1][3] : b[3];
  return { t, h, M, T: at.T, p: at.p, V: M * at.a, Tw: at.T * (1 + 0.89 * 0.2 * M * M), hor: Math.sqrt(2 * 6371 * h + h * h), cab: h < 1.8 ? h : 1.8, ph };
}

/* attitude along the flight: level at the gate, the nose lifts at rotation, a steep initial climb, then a few degrees */
const ATT = [[0, 0], [0.105, 0], [0.13, 11], [0.24, 8], [0.36, 5], [0.42, 3], [0.5, 4], [0.68, 3.5], [0.78, 2.5], [1, 2.5]];
function attitude(t) { let i = 1; while (i < ATT.length - 1 && ATT[i][0] < t) i++; const a = ATT[i - 1], b = ATT[i], f = Math.min(1, Math.max(0, (t - a[0]) / (b[0] - a[0]))); return a[1] + (b[1] - a[1]) * f * f * (3 - 2 * f); }
/* what the flight deck tells the cabin, shown as captions while the flight plays */
const SAY = [[0, 0.075, 'Cabin crew, doors to automatic. Please fasten your seat belts.'], [0.075, 0.15, 'Take-off. The nose lifts at about 370 km/h.'],
  [0.15, 0.34, 'Climbing out over the sea. The seat-belt sign stays on through the clouds.'], [0.34, 0.405, 'The seat-belt sign is off. We are accelerating towards the speed of sound.'],
  [0.405, 0.5, 'Mach 1. There is no bang in here: the boom trails behind us, and over the sea it reaches no one.'], [0.5, 0.68, 'Supersonic climb to 17 km. Look up through the window: the sky is turning dark blue.'],
  [0.68, 1.01, 'Cruising at Mach 1.7, about 1,800 km/h, twice as high as today\'s airliners. You can see the curve of the Earth.']];

/* ---------- cabin sound, made in the browser (no audio files): engine rumble, air noise and the cabin chime ---------- */
let AU = null;
function soundStart() {
  if (AU) { AU.ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  const ctx = new AC(), sr = ctx.sampleRate, noise = brown => { const b = ctx.createBuffer(1, sr * 4, sr), d = b.getChannelData(0); let l = 0, p0 = 0, p1 = 0, p2 = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; if (brown) { l = (l + 0.02 * w) / 1.02; d[i] = l * 3.5; } else { p0 = 0.99765 * p0 + w * 0.099; p1 = 0.963 * p1 + w * 0.2965; p2 = 0.57 * p2 + w * 1.0527; d[i] = (p0 + p1 + p2 + w * 0.1848) * 0.11; } } const s = ctx.createBufferSource(); s.buffer = b; s.loop = true; return s; };
  const master = ctx.createGain(); master.gain.value = 0; master.connect(ctx.destination);
  const chain = (src, type, freq, q) => { const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q || 0.7; const g = ctx.createGain(); g.gain.value = 0; src.connect(f); f.connect(g); g.connect(master); src.start(); return { f, g }; };
  /* cabin noise: a low boundary-layer roar (pink noise, most energy below 600 Hz) over a deeper rumble, as recorded in airliner cabins */
  const rumble = chain(noise(true), 'lowpass', 170), air = chain(noise(false), 'lowpass', 620, 0.5);
  const eng = ctx.createOscillator(); eng.type = 'triangle'; eng.frequency.value = 60; const engC = chain(eng, 'lowpass', 210);
  master.gain.setTargetAtTime(0.7, ctx.currentTime, 0.6);
  AU = { ctx, master, rumble, air, eng, engC, bump: 0 };
}
function soundStop() { if (AU) AU.ctx.suspend(); }
function soundLevels(f, now) {
  if (!AU || AU.ctx.state !== 'running') return; const t = f.t, c = AU.ctx.currentTime;
  let r = 0.08, a = 0.04, e = 0, ef = 60;
  if (t >= 0.075 && t < 0.125) { const k = (t - 0.075) / 0.05; r = 0.5 + 0.12 * k; a = 0.12 + 0.12 * k; e = 0.09; ef = 70 + 50 * k; }
  else if (t >= 0.125 && t < 0.42) { r = 0.4 - 0.12 * (t - 0.125) / 0.3; a = 0.22; e = 0.06; ef = 115; }
  else if (t >= 0.42) { r = 0.22 - 0.06 * Math.min(1, (t - 0.42) / 0.3); a = 0.17 + 0.05 * Math.min(1, f.M / 1.7); e = 0.035; ef = 110; }
  /* runway joints thump under the wheels on the take-off roll, faster as the speed builds */
  if (t > 0.08 && t < 0.12) { AU.bump += f.V * 0.0016; if (AU.bump > 1) { AU.bump = 0; AU.rumble.g.gain.setValueAtTime(r + 0.3, c); } }
  AU.rumble.g.gain.setTargetAtTime(r, c, 0.12); AU.air.g.gain.setTargetAtTime(a, c, 0.4); AU.engC.g.gain.setTargetAtTime(e * 0.55, c, 0.5); AU.eng.frequency.setTargetAtTime(ef, c, 0.8);
}
function chime() { if (!AU || AU.ctx.state !== 'running') return; const c = AU.ctx.currentTime; [[1046.5, 0], [784, 0.42]].forEach(([fr, d]) => { const o = AU.ctx.createOscillator(), g = AU.ctx.createGain(); o.type = 'sine'; o.frequency.value = fr; g.gain.setValueAtTime(0, c + d); g.gain.linearRampToValueAtTime(0.22, c + d + 0.015); g.gain.exponentialRampToValueAtTime(0.0008, c + d + 1.6); o.connect(g); g.connect(AU.master); o.start(c + d); o.stop(c + d + 1.7); }); }

/* ---------- textures drawn once ---------- */
function glowTex() { const [c, g] = canvas(128, 128), r = g.createRadialGradient(64, 64, 4, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,0)'); r.addColorStop(0.3, 'rgba(255,255,255,0)'); r.addColorStop(0.42, 'rgba(255,255,255,.7)'); r.addColorStop(0.62, 'rgba(255,255,255,.28)'); r.addColorStop(1, 'rgba(255,255,255,0)'); /* a ring, so the glow sits on the lining and not over the view */ g.fillStyle = r; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); }
function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }

/* cross-section of the cabin lining (right half, from the floor edge up to the centre of the ceiling); mirrored for the left */
const HALF = [[1.33, 0], [1.45, 0.3], [1.52, 0.72], [1.53, 1.05], [1.5, 1.38], [1.42, 1.62], [1.28, 1.84], [1.02, 2.0], [0.6, 2.09], [0, 2.12]];
function profile(n) {
  const right = new THREE.CatmullRomCurve3(HALF.map(([x, y]) => new THREE.Vector3(x, y, 0)), false, 'centripetal').getPoints(n);
  /* one arch: up the left wall from the floor, over the ceiling, down the right wall (the floor itself is not part of it) */
  const left = right.map(p => new THREE.Vector3(-p.x, p.y, 0)), pts = left.concat(right.slice().reverse().slice(1)); let s = [0]; for (let i = 1; i < pts.length; i++) s.push(s[i - 1] + pts[i].distanceTo(pts[i - 1]));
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
  cg.strokeStyle = 'rgba(0,0,0,.07)'; cg.lineWidth = 3; for (let r = 0; r <= ROWS + 2; r += 2) { const y = V(Z0 - 0.4 + r * PITCH); cg.beginPath(); cg.moveTo(U(cl[0]), y); cg.lineTo(U(cl[1]), y); cg.stroke(); }
  /* soft shading where the sidewall meets the floor and under the bins; seams at the dado and above the windows */
  const band = (y0, y1, a0, a1, right) => { const u0 = U(uAt(P, y0, right)), u1 = U(uAt(P, y1, right)), g = cg.createLinearGradient(u0, 0, u1, 0); g.addColorStop(0, `rgba(30,34,44,${a0})`); g.addColorStop(1, `rgba(30,34,44,${a1})`); cg.fillStyle = g; cg.fillRect(Math.min(u0, u1), 0, Math.abs(u1 - u0), TH); };
  [false, true].forEach(right => { band(0.02, 0.4, 0.38, 0, right); band(1.36, 1.62, 0, 0.32, right); cg.fillStyle = 'rgba(90,90,90,.28)'; [0.45, 1.4].forEach(y => cg.fillRect(U(uAt(P, y, right)) - 1, 0, 2, TH)); });
  for (let i = 0; i < 9000; i++) { cg.fillStyle = `rgba(0,0,0,${Math.random() * 0.025})`; cg.fillRect(Math.random() * TW, Math.random() * TH, 2, 2); }
  [false, true].forEach(right => { const uc = uAt(P, WIN.y, right), uw = WIN.h + 0.016, zw = WIN.w + 0.016; /* the hole is a little larger than the reveal, which covers its edge */ for (let r = 0; r < ROWS; r++) { const zc = Z0 + r * PITCH + WZ;
    const x0 = U(uc - uw / 2), x1 = U(uc + uw / 2), y0 = V(zc - zw / 2), y1 = V(zc + zw / 2), rx = Math.min(x1 - x0, y1 - y0) * 0.22;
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
    const cu = x.createLinearGradient(X(-0.38), 0, X(0.38), 0); for (let k = 0; k <= 12; k++) cu.addColorStop(k / 12, k % 2 ? '#3E434B' : '#464B53'); x.fillStyle = cu; x.fillRect(X(-0.38), Y(1.95), X(0.38) - X(-0.38), Y(0) - Y(1.95));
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
        float th=clamp(h/17.,0.,1.);vec3 zen=mix(vec3(.18,.42,.86),vec3(.01,.03,.15),pow(th,.7)),hor=mix(vec3(.80,.87,.95),vec3(.60,.75,.93),th);
        float sg=pow(max(dot(d,sun),0.),400.)*3.+pow(max(dot(d,sun),0.),8.)*.25;
        vec3 c;
        if(e>-dip){float t=clamp((e+dip)/(1.5708+dip),0.,1.);c=mix(hor,zen,pow(t,mix(.55,.2,th)));c+=vec3(.22,.27,.32)*exp(-(e+dip)*70.)*th; /* the bright haze along the Earth's limb */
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
  /* soft light and reflections from a simple model of the cabin (ceiling light, bright windows, dark floor), turned into an
     environment map once: leather, plastics and screens pick up the windows and the light strip as they do in a real cabin */
  { const pm = new THREE.PMREMGenerator(renderer), es = new THREE.Scene(), B = (w, h, d, x, y, z, col, k, side) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(k), side: side || THREE.FrontSide })); m.position.set(x, y, z); es.add(m); };
    B(3.2, 2.3, 20, 0, 1.1, 0, 0xB9B1A4, 0.55, THREE.BackSide); B(3.0, 0.02, 20, 0, -0.04, 0, 0x34383E, 1); B(0.5, 0.02, 17, 0, 2.2, 0, 0xFFF1DC, 2.6);
    for (let z = -8; z <= 8; z += 1) { B(0.02, 0.28, 0.2, 1.58, 1.06, z, 0xCFE2FF, 7); B(0.02, 0.28, 0.2, -1.58, 1.06, z, 0xCFE2FF, 5); }
    scene.environment = pm.fromScene(es, 0.02).texture; pm.dispose(); }
  const P = profile(26);
  const skyM = skyMaterial(), sky = new THREE.Mesh(new THREE.SphereGeometry(800, 48, 24), skyM); sky.renderOrder = -1; scene.add(sky);
  const wall = lining(P); scene.add(wall); scene.add(bulkhead(P, 0.001, true)); scene.add(bulkhead(P, L - 0.001, false));
  /* floor: woven carpet with an aisle runner, gold edge lines and floor-path lights */
  const [fc, fx] = canvas(512, 512); fx.fillStyle = '#464B53'; fx.fillRect(0, 0, 512, 512);
  for (let k = 0; k < 26000; k++) { fx.fillStyle = Math.random() < 0.5 ? `rgba(255,255,255,${Math.random() * 0.05})` : `rgba(0,0,0,${Math.random() * 0.12})`; fx.fillRect(Math.random() * 512, Math.random() * 512, 2, 1); }
  fx.strokeStyle = 'rgba(255,255,255,.035)'; fx.lineWidth = 1; for (let y = 0; y < 512; y += 32) for (let x = 0; x < 512; x += 32) { fx.beginPath(); fx.moveTo(x + 16, y + 4); fx.lineTo(x + 28, y + 16); fx.lineTo(x + 16, y + 28); fx.lineTo(x + 4, y + 16); fx.closePath(); fx.stroke(); }
  const AX = v => (v + 1.35) / 2.7 * 512; fx.fillStyle = 'rgba(92,106,134,.6)'; fx.fillRect(AX(-0.26), 0, AX(0.26) - AX(-0.26), 512);
  fx.fillStyle = 'rgba(201,162,74,.6)'; fx.fillRect(AX(-0.25), 0, 3, 512); fx.fillRect(AX(0.25) - 3, 0, 3, 512);
  const ft = new THREE.CanvasTexture(fc); ft.colorSpace = THREE.SRGBColorSpace; ft.wrapS = ft.wrapT = THREE.RepeatWrapping; ft.repeat.set(1, L / 2.7); ft.anisotropy = 8;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(2.7, L), new THREE.MeshStandardMaterial({ map: ft, roughness: 0.97 })); floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0.001, L / 2); scene.add(floor);
  const pathM = new THREE.MeshBasicMaterial({ color: 0x8FD3FF }); [-0.27, 0.27].forEach(x => { const s = new THREE.Mesh(new THREE.PlaneGeometry(0.012, L - 3), pathM); s.rotation.x = -Math.PI / 2; s.position.set(x, 0.004, L / 2); scene.add(s); });
  /* overhead bins: separate doors with rounded edges, a shadow gap between them and a latch, over a recessed body */
  const binL = L - 3.4, binZ0 = Z0 - 0.5, nDoor = Math.round(binL / (2 * PITCH)), doorL = binL / nDoor;
  const binBody = new THREE.Mesh(new RoundedBoxGeometry(0.46, 0.36, binL, 2, 0.04), new THREE.MeshStandardMaterial({ color: 0x4E4B47, roughness: 0.85 }));
  const doorM = new THREE.MeshPhysicalMaterial({ color: 0xF3F1EC, roughness: 0.42, clearcoat: 0.25, clearcoatRoughness: 0.5 }), latchM = new THREE.MeshStandardMaterial({ color: 0x5C636E, metalness: 0.6, roughness: 0.35 });
  const doors = new THREE.InstancedMesh(new RoundedBoxGeometry(0.5, 0.38, doorL - 0.024, 4, 0.05), doorM, nDoor * 2), latches = new THREE.InstancedMesh(new RoundedBoxGeometry(0.02, 0.03, 0.16, 2, 0.008), latchM, nDoor * 2);
  { const m = new THREE.Matrix4(); let n = 0; [-1, 1].forEach(sd => { const b = binBody.clone(); b.position.set(sd * 1.12, 1.78, binZ0 + binL / 2); scene.add(b);
    for (let i = 0; i < nDoor; i++) { const zc = binZ0 + (i + 0.5) * doorL; m.makeTranslation(sd * 1.1, 1.78, zc); doors.setMatrixAt(n, m); m.makeTranslation(sd * 0.853, 1.62, zc); latches.setMatrixAt(n, m); n++; } }); }
  scene.add(doors, latches);
  /* passenger service units under the bins: row number, two reading lights and the seat-belt sign for every row */
  const psuLen = binL, [pc, px] = canvas(128, 2048), [pe, pex] = canvas(128, 2048), PZ = z => (binZ0 + psuLen - z) / psuLen * 2048;
  px.fillStyle = '#E9E6E0'; px.fillRect(0, 0, 128, 2048); pex.fillStyle = '#000'; pex.fillRect(0, 0, 128, 2048);
  for (let r = 0; r < ROWS; r++) { const y = PZ(Z0 + r * PITCH - 0.1); px.fillStyle = 'rgba(0,0,0,.12)'; px.fillRect(0, PZ(Z0 + r * PITCH + 0.38), 128, 2);
    [34, 62].forEach(cx => { px.fillStyle = '#C8C4BC'; px.beginPath(); px.arc(cx, y, 7, 0, 7); px.fill(); pex.fillStyle = '#5A4A30'; pex.beginPath(); pex.arc(cx, y, 5, 0, 7); pex.fill(); });
    px.fillStyle = '#3D424A'; px.font = '600 15px Archivo, system-ui, sans-serif'; px.textAlign = 'center'; px.fillText(String(r + 1), 96, y + 5);
    px.fillStyle = '#282B30'; px.fillRect(86, y + 12, 22, 10); }
  const pt = new THREE.CanvasTexture(pc), pet = new THREE.CanvasTexture(pe); pt.colorSpace = pet.colorSpace = THREE.SRGBColorSpace;
  const beltY = Array.from({ length: ROWS }, (_, r) => PZ(Z0 + r * PITCH - 0.1));
  const belt = on => { beltY.forEach(y => { pex.fillStyle = on ? '#FFB347' : '#202327'; pex.fillRect(88, y + 14, 18, 6); }); pet.needsUpdate = true; }; belt(false);
  const psuM = new THREE.MeshStandardMaterial({ map: pt, emissiveMap: pet, emissive: 0xffffff, emissiveIntensity: 1.2, roughness: 0.6 });
  [-1, 1].forEach(sd => { const p = new THREE.Mesh(new THREE.PlaneGeometry(0.42, psuLen), psuM); p.rotation.x = Math.PI / 2; p.position.set(sd * 1.1, 1.588, binZ0 + psuLen / 2); scene.add(p);
    const lip = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.02, binL), new THREE.MeshBasicMaterial({ color: 0xFFE7C4 })); lip.position.set(sd * 0.84, 1.6, binZ0 + binL / 2); scene.add(lip); });
  /* ceiling light strip */
  const strip = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.01, L - 2.2), new THREE.MeshBasicMaterial({ color: 0xFFF1DC })); strip.position.set(0, 2.1, L / 2); scene.add(strip);
  /* window reveals: a short plastic tunnel behind each hole, so the windows have depth; blinds at different heights */
  const tun = new THREE.Shape(); const tw = WIN.w / 2 + 0.012, tz = WIN.h / 2 + 0.012, r0 = 0.075; tun.moveTo(-tw + r0, -tz); tun.lineTo(tw - r0, -tz); tun.quadraticCurveTo(tw, -tz, tw, -tz + r0); tun.lineTo(tw, tz - r0); tun.quadraticCurveTo(tw, tz, tw - r0, tz); tun.lineTo(-tw + r0, tz); tun.quadraticCurveTo(-tw, tz, -tw, tz - r0); tun.lineTo(-tw, -tz + r0); tun.quadraticCurveTo(-tw, -tz, -tw + r0, -tz);
  const hole = new THREE.Path(), hw = WIN.w / 2 - 0.002, hz = WIN.h / 2 - 0.002, r1 = 0.07; hole.moveTo(-hw + r1, -hz); hole.lineTo(hw - r1, -hz); hole.quadraticCurveTo(hw, -hz, hw, -hz + r1); hole.lineTo(hw, hz - r1); hole.quadraticCurveTo(hw, hz, hw - r1, hz); hole.lineTo(-hw + r1, hz); hole.quadraticCurveTo(-hw, hz, -hw, hz - r1); hole.lineTo(-hw, -hz + r1); hole.quadraticCurveTo(-hw, -hz, -hw + r1, -hz); tun.holes.push(hole);
  const ringG = new THREE.ExtrudeGeometry(tun, { depth: 0.07, bevelEnabled: false, curveSegments: 18 });
  const frameM = new THREE.MeshStandardMaterial({ color: 0xF2E6D3, emissive: 0x3A3024, roughness: 0.55, side: THREE.DoubleSide });
  /* a flat bezel round each window, standing just proud of the curved sidewall, an outer pane with a faint reflection,
     and a handle along the bottom of each blind */
  const rrect = (P0, w, h, r) => { P0.moveTo(-w + r, -h); P0.lineTo(w - r, -h); P0.quadraticCurveTo(w, -h, w, -h + r); P0.lineTo(w, h - r); P0.quadraticCurveTo(w, h, w - r, h); P0.lineTo(-w + r, h); P0.quadraticCurveTo(-w, h, -w, h - r); P0.lineTo(-w, -h + r); P0.quadraticCurveTo(-w, -h, -w + r, -h); return P0; };
  const bez = rrect(new THREE.Shape(), WIN.w / 2 + 0.036, WIN.h / 2 + 0.036, 0.1); bez.holes.push(rrect(new THREE.Path(), WIN.w / 2 - 0.002, WIN.h / 2 - 0.002, 0.07));
  const bezelG = new THREE.ShapeGeometry(bez, 18), bezelM = new THREE.MeshStandardMaterial({ color: 0xF2E6D3, emissive: 0x4A3E2E, roughness: 0.5, side: THREE.DoubleSide }); /* warm bounce light from the cabin */
  const paneM = new THREE.MeshPhysicalMaterial({ color: 0xCFE0EE, roughness: 0.04, metalness: 0, transparent: true, opacity: 0.1, depthWrite: false, side: THREE.DoubleSide });
  const bezels = new THREE.InstancedMesh(bezelG, bezelM, ROWS * 2), panes = new THREE.InstancedMesh(new THREE.ShapeGeometry(rrect(new THREE.Shape(), WIN.w / 2, WIN.h / 2, 0.07), 12), paneM, ROWS * 2);
  const handles = new THREE.InstancedMesh(new THREE.BoxGeometry(0.008, 0.009, WIN.w - 0.05), new THREE.MeshStandardMaterial({ color: 0xD9D2C4, roughness: 0.45 }), ROWS * 2);
  const frames = new THREE.InstancedMesh(ringG, frameM, ROWS * 2), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e3 = new THREE.Euler(), v3 = new THREE.Vector3(), s3 = new THREE.Vector3(1, 1, 1);
  const shadeM = new THREE.MeshStandardMaterial({ color: 0xF4ECDF, emissive: 0x40362A, roughness: 0.75, side: THREE.DoubleSide }), shades = new THREE.InstancedMesh(new THREE.PlaneGeometry(WIN.w - 0.006, 1), shadeM, ROWS * 2);
  const BLIND = { '1': [0.55, 0, 1, 0.35, 0, 0.6, 0, 0, 0.45, 1, 0, 0.3, 0, 0, 0.7, 0], '-1': [0, 0, 0.3, 0, 0, 0, 0.5, 0, 0, 0, 0.25, 0, 0, 0, 0, 0.4] };
  const shadeAt = {}, glowM = new THREE.SpriteMaterial({ map: glowTex(), color: 0xDCEBFF, transparent: true, opacity: 0.2, depthWrite: false, blending: THREE.AdditiveBlending });
  let k = 0, ks = 0; [-1, 1].forEach(sd => { const xw = 1.528 * sd; for (let r = 0; r < ROWS; r++) { const zc = Z0 + r * PITCH + WZ; e3.set(0, sd * Math.PI / 2, 0); q.setFromEuler(e3); v3.set(xw - sd * 0.02, WIN.y, zc); m4.compose(v3, q, s3); frames.setMatrixAt(k++, m4);
    v3.set(sd * 1.506, WIN.y, zc); m4.compose(v3, q, s3); bezels.setMatrixAt(k - 1, m4); v3.set(sd * 1.582, WIN.y, zc); m4.compose(v3, q, s3); panes.setMatrixAt(k - 1, m4);
    const f = BLIND[sd][r]; if (f > 0) { e3.set(0, -sd * Math.PI / 2, 0); q.setFromEuler(e3); const hgt = f * (WIN.h - 0.01); v3.set(sd * 1.547, WIN.y + WIN.h / 2 - 0.005 - hgt / 2, zc); m4.compose(v3, q, new THREE.Vector3(1, hgt, 1)); const sm = m4.clone(); shades.setMatrixAt(ks, sm); m4.makeTranslation(sd * 1.54, WIN.y + WIN.h / 2 - 0.005 - hgt, zc); handles.setMatrixAt(ks, m4); shadeAt[sd + '_' + (r + 1)] = { i: ks, s: sm, h: m4.clone() }; ks++; }
    /* daylight blooming round each window on the lining */
    const gl = new THREE.Sprite(glowM); gl.position.set(sd * 1.47, WIN.y, zc); const gs = 0.62 * (1 - 0.6 * f); gl.scale.set(gs, gs * 1.15, 1); scene.add(gl); } });
  shades.count = handles.count = ks; panes.renderOrder = 1; scene.add(frames, shades, bezels, panes, handles);
  /* seats: a sculpted leather back (side profile extruded across the seat, with rounded edges), cushion and armrests,
     a composite back shell with tray table and seat pocket, a flight-information screen and a linen headrest cover */
  const navy = new THREE.Color(0x303339), tan = new THREE.Color(0x9A6E45), N = ROWS * 4;
  const prof = new THREE.Shape(); prof.moveTo(0.035, 0.5); prof.bezierCurveTo(0.0, 0.6, -0.015, 0.7, 0.005, 0.8); prof.bezierCurveTo(0.025, 0.92, 0.045, 1.04, 0.05, 1.12);
  prof.bezierCurveTo(0.03, 1.18, 0.045, 1.28, 0.085, 1.31); prof.bezierCurveTo(0.12, 1.335, 0.16, 1.32, 0.172, 1.27); prof.lineTo(0.112, 0.52); prof.bezierCurveTo(0.1, 0.49, 0.05, 0.48, 0.035, 0.5);
  const backG = new THREE.ExtrudeGeometry(prof, { depth: 0.4, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.022, bevelSegments: 4, curveSegments: 14 }); backG.translate(0, 0, -0.2); backG.rotateY(-Math.PI / 2); backG.computeVertexNormals();
  /* headrest cover: a thin strip that follows the top of the back, 2.6 cm outside the leather */
  const hp = prof.getPoints(14), top = [], ctr = new THREE.Vector2(0.1, 1.2); let on = false;
  for (const p of hp) { if (!on && p.y > 1.12 && p.x < 0.08) on = true; if (on) { top.push(p); if (p.x > 0.17 && p.y < 1.28) break; } }
  const off = (d) => top.map((p, i) => { const a = top[Math.max(0, i - 1)], b = top[Math.min(top.length - 1, i + 1)], n = new THREE.Vector2(b.y - a.y, -(b.x - a.x)).normalize(); if (n.dot(p.clone().sub(ctr)) < 0) n.negate(); return p.clone().addScaledVector(n, d); });
  const o1 = off(0.025), o2 = off(0.031), cs = new THREE.Shape(o1.concat(o2.reverse())), coverG = new THREE.ExtrudeGeometry(cs, { depth: 0.3, bevelEnabled: false, curveSegments: 4 }); coverG.translate(0, 0, -0.15); coverG.rotateY(-Math.PI / 2); coverG.computeVertexNormals();
  /* back shell texture */
  const [sc, sx] = canvas(512, 896), SY = 896 / 0.66, SX = 512 / 0.38; let gr = sx.createLinearGradient(0, 0, 0, 896); gr.addColorStop(0, '#3A414D'); gr.addColorStop(1, '#262B34'); sx.fillStyle = gr; sx.fillRect(0, 0, 512, 896);
  sx.fillStyle = '#0E0F10'; rr(sx, 256 - 0.135 * SX, 0.33 * SY - 0.16 * SY - 0.0875 * SY, 0.27 * SX, 0.175 * SY, 10); sx.fill();
  sx.strokeStyle = 'rgba(255,255,255,.10)'; sx.lineWidth = 3; rr(sx, 256 - 0.17 * SX, 0.37 * SY, 0.34 * SX, 0.2 * SY, 16); sx.stroke();
  sx.fillStyle = '#4A525F'; rr(sx, 256 - 0.035 * SX, 0.37 * SY - 6, 0.07 * SX, 14, 6); sx.fill();
  sx.fillStyle = 'rgba(0,0,0,.25)'; rr(sx, 256 - 0.16 * SX, 0.6 * SY, 0.32 * SX, 0.055 * SY, 10); sx.fill(); sx.fillStyle = 'rgba(255,255,255,.08)'; sx.fillRect(256 - 0.15 * SX, 0.6 * SY + 6, 0.3 * SX, 3);
  for (let i = 0; i < 1400; i++) { sx.fillStyle = `rgba(255,255,255,${Math.random() * 0.03})`; sx.fillRect(Math.random() * 512, Math.random() * 896, 1, 1); }
  const shellT = new THREE.CanvasTexture(sc); shellT.colorSpace = THREE.SRGBColorSpace; shellT.anisotropy = 4;
  const [scr, scx] = canvas(512, 320), scrT = new THREE.CanvasTexture(scr); scrT.colorSpace = THREE.SRGBColorSpace;
  const leather = new THREE.MeshPhysicalMaterial({ roughness: 0.5, metalness: 0, clearcoat: 0.25, clearcoatRoughness: 0.55, sheen: 0.3, sheenRoughness: 0.6 }), coverM = new THREE.MeshStandardMaterial({ color: 0xEDEFF2, roughness: 0.92, side: THREE.DoubleSide });
  const shellM = new THREE.MeshPhysicalMaterial({ map: shellT, roughness: 0.38, clearcoat: 0.5, clearcoatRoughness: 0.3 }), metalM = new THREE.MeshStandardMaterial({ color: 0xA4ADB8, metalness: 0.8, roughness: 0.32 }), screenM = new THREE.MeshBasicMaterial({ map: scrT, toneMapped: false, color: 0xdddddd });
  const parts = { back: [backG, leather, 1, true], cush: [new RoundedBoxGeometry(0.44, 0.12, 0.46, 4, 0.05), leather, 1, true], arm: [new RoundedBoxGeometry(0.045, 0.05, 0.4, 3, 0.02), leather, 2, true], leg: [new THREE.BoxGeometry(0.03, 0.4, 0.03), metalM, 2, false],
    cover: [coverG, coverM, 1, false], shell: [new THREE.PlaneGeometry(0.38, 0.66), shellM, 1, false], screen: [new THREE.PlaneGeometry(0.25, 0.155), screenM, 1, false] };
  const I = {}; for (const key in parts) { const [g, m, per, col] = parts[key]; const im = new THREE.InstancedMesh(g, m, N * per); scene.add(im); I[key] = { im, col, n: 0 }; }
  const put = (o, x, y, z, rx, c) => { e3.set(rx || 0, 0, 0); q.setFromEuler(e3); v3.set(x, y, z); m4.compose(v3, q, s3); o.im.setMatrixAt(o.n, m4); if (o.col) o.im.setColorAt(o.n, c); o.n++; };
  const zFace = y => 0.112 + (y - 0.52) * 0.08 + 0.025, slope = Math.atan(0.08);
  for (let r = 1; r <= ROWS; r++) for (const c of 'ABCD') { const x = SEATX[c], z = Z0 + (r - 1) * PITCH, cl = r === 1 ? tan : navy;
    put(I.back, x, 0, z, 0, cl); put(I.cush, x, 0.46, z - 0.21, 0.07, cl); put(I.cover, x, 0, z, 0);
    put(I.arm, x - 0.255, 0.66, z - 0.16, 0, cl); put(I.arm, x + 0.255, 0.66, z - 0.16, 0, cl); put(I.leg, x - 0.17, 0.2, z - 0.12, 0); put(I.leg, x + 0.17, 0.2, z - 0.12, 0);
    put(I.shell, x, 0.88, z + zFace(0.88) + 0.002, slope); put(I.screen, x, 1.04, z + zFace(1.04) + 0.006, slope); }
  { const [cc, cx] = canvas(128, 192), r = cx.createRadialGradient(64, 96, 10, 64, 96, 92); r.addColorStop(0, 'rgba(0,0,0,.85)'); r.addColorStop(0.6, 'rgba(0,0,0,.45)'); r.addColorStop(1, 'rgba(0,0,0,0)'); cx.fillStyle = r; cx.fillRect(0, 0, 128, 192);
    const cs = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.66, 0.95).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cc), transparent: true, opacity: 0.6, depthWrite: false }), N); let n = 0;
    for (let r = 1; r <= ROWS; r++) for (const c of 'ABCD') { m4.makeTranslation(SEATX[c], 0.003, Z0 + (r - 1) * PITCH - 0.1); cs.setMatrixAt(n++, m4); } cs.renderOrder = 1; scene.add(cs); }
  Object.values(I).forEach(o => { o.im.count = o.n; o.im.instanceMatrix.needsUpdate = true; if (o.im.instanceColor) o.im.instanceColor.needsUpdate = true; });
  /* people: passengers in about six seats out of ten, and the cabin crew: one serving from a trolley in the aisle,
     one in the front galley. Faceless figures with real proportions, as in architectural renderings. */
  const PM = peopleMaterials(), rand = rng(17), STY = ['short', 'long', 'short', 'bun', 'short'], GEO = {}, PAX = {}, pick = a => a[Math.floor(rand() * a.length)];
  const seats = []; for (let r = 1; r <= ROWS; r++) for (const c of 'ABCD') if (`${r}${c}` !== '9D' && (rand() < 0.6 || ['8C', '8D', '9C', '10C', '10D'].includes(`${r}${c}`))) seats.push({ id: `${r}${c}`, r, c, st: pick(STY) });
  const byStyle = {}; seats.forEach(s => (byStyle[s.st] = byStyle[s.st] || []).push(s));
  const figs = [];
  for (const st in byStyle) { GEO[st] = seated(st); const list = byStyle[st], parts = {};
    for (const part in GEO[st]) { const im = new THREE.InstancedMesh(GEO[st][part], PM[part], list.length); im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(list.length * 3), 3); parts[part] = im; scene.add(im); figs.push(im); }
    list.forEach((s, i) => { const k = 0.94 + rand() * 0.1; e3.set(0, (rand() - 0.5) * 0.22, 0); q.setFromEuler(e3); v3.set(SEATX[s.c], 0, Z0 + (s.r - 1) * PITCH); m4.compose(v3, q, new THREE.Vector3(k, k, k));
      const col = { top: pick(PALETTE.top), legs: pick(PALETTE.legs), skin: pick(PALETTE.skin), hair: rand() < 0.15 ? 0x8C8780 : pick(PALETTE.hair.slice(0, 4)), shoes: pick(PALETTE.shoes) };
      for (const part in parts) { parts[part].setMatrixAt(i, m4); parts[part].setColorAt(i, new THREE.Color(col[part])); }
      PAX[s.id] = { parts, i, m: m4.clone() }; }); }
  /* crew uniform: navy with a saffron scarf */
  const crew = (opts, colors) => { const g = new THREE.Group(), geo = standing(opts); for (const part in geo) { const m = PM[part].clone(); m.color.set(colors[part]); if (part === 'accent') { m.roughness = 0.35; m.metalness = 0.05; } g.add(new THREE.Mesh(geo[part], m)); }
    if (!geo.accent) { const sc = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.018, 8, 18), new THREE.MeshStandardMaterial({ color: 0xF28C28, roughness: 0.5 })); sc.rotation.x = Math.PI / 2; sc.position.set(0, 1.42, -0.01); g.add(sc); } return g; };
  const NAVYU = 0x2E3137;
  /* the cabin crew: a tailored navy uniform with a saffron silk scarf and hat band */
  const fa = crew({ arms: 'push', dress: 'skirt', hairStyle: 'bun', crew: true, h: 1.02 }, { top: NAVYU, legs: NAVYU, skin: 0xB98663, hair: 0x120D0A, shoes: 0x0E0E10, accent: 0xF28C28, hat: NAVYU }); fa.rotation.y = Math.PI; scene.add(fa);
  const fa2 = crew({ arms: 'side', dress: 'trousers', hairStyle: 'short' }, { top: NAVYU, legs: NAVYU, skin: 0x8D5A3B, hair: 0x1E1714, shoes: 0x141414 }); fa2.position.set(0.62, 0, 1.15); fa2.rotation.y = Math.PI + 0.5; scene.add(fa2);
  /* the service trolley: brushed aluminium, drawers, a handle bar, cups and a bottle on top */
  const [tc, tx] = canvas(256, 512); tx.fillStyle = '#B9BEC5'; tx.fillRect(0, 0, 256, 512); for (let i = 0; i < 4; i++) { tx.strokeStyle = 'rgba(40,45,52,.45)'; tx.lineWidth = 3; tx.strokeRect(14, 40 + i * 112, 228, 100); tx.fillStyle = '#4A5059'; tx.fillRect(108, 80 + i * 112, 40, 10); }
  for (let i = 0; i < 4000; i++) { tx.fillStyle = `rgba(255,255,255,${Math.random() * 0.06})`; tx.fillRect(Math.random() * 256, Math.random() * 512, 1 + Math.random() * 6, 1); }
  const tT = new THREE.CanvasTexture(tc); tT.colorSpace = THREE.SRGBColorSpace;
  const trolley = new THREE.Group(), alu = new THREE.MeshStandardMaterial({ map: tT, metalness: 0.55, roughness: 0.35 });
  const tb = new THREE.Mesh(new RoundedBoxGeometry(0.3, 0.98, 0.76, 3, 0.02), alu); tb.position.y = 0.52; trolley.add(tb);
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.32, 10), new THREE.MeshStandardMaterial({ color: 0x2B3038, metalness: 0.4, roughness: 0.4 })); bar.rotation.z = Math.PI / 2; bar.position.set(0, 0.98, -0.4); trolley.add(bar);
  const cupM = new THREE.MeshStandardMaterial({ color: 0xF5F3EE, roughness: 0.5 }); for (let i = 0; i < 6; i++) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.028, 0.09, 14), cupM); c.position.set(-0.08 + (i % 2) * 0.16, 1.06, -0.25 + Math.floor(i / 2) * 0.12); trolley.add(c); }
  const bot = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.26, 14), new THREE.MeshPhysicalMaterial({ color: 0xA9D3F0, roughness: 0.1, transmission: 0, transparent: true, opacity: 0.7 })); bot.position.set(0.05, 1.14, 0.2); trolley.add(bot);
  scene.add(trolley);
  const svc = { row: 3, t: 0, fa, trolley };
  /* Machmeter on the front bulkhead */
  const [mc, mx] = canvas(1024, 256), mt = new THREE.CanvasTexture(mc); mt.colorSpace = THREE.SRGBColorSpace;
  const meter = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.275), new THREE.MeshBasicMaterial({ map: mt, toneMapped: false })); meter.position.set(0, 1.7, 0.01); scene.add(meter);
  /* light: warm cabin lighting under the bins, sky light, and daylight from the windows on the right. Each open window
     throws a soft patch of sunlight on the carpet: the window outline projected along the sun direction to the floor
     (drawn as a glow, which is cheaper and works on every phone, unlike real shadow maps) */
  const hemi = new THREE.HemisphereLight(0xDDE8FF, 0x4A4E58, 0.55); scene.add(hemi);
  const sdir = new THREE.Vector3(-0.8, -0.54, -0.3).normalize(), sunL = new THREE.DirectionalLight(0xFFF2DE, 0.9); sunL.position.copy(sdir).multiplyScalar(-10); scene.add(sunL);
  const [gc, gx] = canvas(128, 128); { const g = gx.createRadialGradient(64, 64, 10, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.55, 'rgba(255,255,255,.85)'); g.addColorStop(1, 'rgba(255,255,255,0)'); gx.fillStyle = g; gx.fillRect(0, 0, 128, 128); }
  const patchT = new THREE.CanvasTexture(gc), patchM = new THREE.MeshBasicMaterial({ map: patchT, color: 0xFFD9A6, transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
  const pPos = [], pUv = [], pIdx = []; let pn = 0;
  for (let r = 0; r < ROWS; r++) { const f = BLIND['1'][r]; if (f >= 0.95) continue; const zc = Z0 + r * PITCH + WZ, yTop = WIN.y + WIN.h / 2 - f * WIN.h, yBot = WIN.y - WIN.h / 2;
    const corner = (y, z) => { const t = y / -sdir.y; return [1.53 + sdir.x * t, 0.004, z + sdir.z * t]; };
    [[yBot, zc - WIN.w / 2, 0, 0], [yBot, zc + WIN.w / 2, 1, 0], [yTop, zc + WIN.w / 2, 1, 1], [yTop, zc - WIN.w / 2, 0, 1]].forEach(([y, z, u, v]) => { pPos.push(...corner(y, z)); pUv.push(u, v); });
    pIdx.push(pn, pn + 1, pn + 2, pn, pn + 2, pn + 3); pn += 4; }
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(pPos, 3)); pg.setAttribute('uv', new THREE.Float32BufferAttribute(pUv, 2)); pg.setIndex(pIdx);
  const patches = new THREE.Mesh(pg, patchM); patches.renderOrder = 2; scene.add(patches);
  const cab = []; for (let i = 0; i < 6; i++) { const pl = new THREE.PointLight(0xFFE8CC, 2.0, 7, 1.5); pl.position.set(0, 1.95, 1.6 + i * (L - 3.2) / 5); scene.add(pl); cab.push(pl); }
  G = { renderer, scene, camera, cv, sky, skyM, meter, mx, mt, cab, hemi, strip, pathM, sunL, patchM, scx, scrT, belt, beltOn: false, shades, handles, shadeAt, openRow: null, PAX, paxHidden: null, svc, keys: {}, walkZ: L - 2.2, bob: 0, yaw: 0, pitch: -0.06, pos: new THREE.Vector3(0, 1.62, L - 1.3), tgt: null, t: 0, play: false, view: 'aisle', seat: '9D', off: new THREE.Vector2(), last: 0 };
  /* real people replace the figures as soon as their files arrive (Rocketbox avatars, baked offline); if anything fails the figures stay */
  (async () => { try {
    const types = innerWidth < 761 ? PASSENGERS.slice(0, 5) : PASSENGERS;
    const RP = await passengers(scene, seats.map(s => ({ id: s.id, m: PAX[s.id].m.clone() })), types, (n, k) => (n * 5 + 2) % k);
    figs.forEach(im => scene.remove(im)); G.PAX = RP; if (G.paxHidden) { const id = G.paxHidden; G.paxHidden = null; ownSeat(id); }
    const H = await hostess(); fa.children.forEach(c => { c.visible = false; }); H.root.rotation.y = Math.PI; fa.add(H.root); G.host = H;
    const st = await standingReal('Business_Male_02'); fa2.children.forEach(c => { c.visible = false; }); st.rotation.y = Math.PI; fa2.add(st);
    G.dirty = true;
  } catch (e) { console.warn('cabin people', e); } })();
  /* camera finish on laptops and desktops: contact shading where seats meet the floor and the bins meet the ceiling, a soft bloom on the windows */
  if (innerWidth >= 761 && !matchMedia('(pointer: coarse)').matches) { G.sky.traverse(o => { o.userData.noAO = true; }); G.post = makePost(renderer, scene, camera, { ao: true, aoParams: { radius: 0.32, thickness: 0.6, distanceFallOff: 1 }, aoAmount: 1, bloom: { strength: 0.22, radius: 0.45, threshold: 1.7 }, vignette: 0.26 }); }
  if (location.search.includes('dbg3d')) window.__cab = G; addEventListener('resize', size); size(); controls(); return true;
}
function size() { if (!G) return; const fs = G.cv.closest('.vfs-on'), w = G.cv.clientWidth || 900, h = fs ? Math.max(200, G.cv.clientHeight) : Math.round(w * (innerWidth < 700 ? 0.8 : 0.5)); G.renderer.setSize(w, h, false); if (G.post) G.post.setSize(w, h); G.camera.aspect = w / h; G.camera.updateProjectionMatrix(); }

/* look around by dragging; views move the eye smoothly */
function controls() {
  let drag = null; const cv = G.cv;
  cv.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, yaw: G.yaw, pitch: G.pitch }; cv.setPointerCapture(e.pointerId); cv.style.cursor = 'grabbing'; });
  cv.addEventListener('pointermove', e => { if (!drag) return; const k = 0.0055; G.yaw = drag.yaw + (e.clientX - drag.x) * k; G.pitch = Math.max(-0.7, Math.min(0.6, drag.pitch + (e.clientY - drag.y) * k)); G.tgt = null; });
  const end = () => { drag = null; cv.style.cursor = 'grab'; }; cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
}
function seatEye(id, win) {
  const r = Math.min(ROWS, Math.max(1, parseInt(id, 10) || 9)), c = (id.slice(-1) || 'D').toUpperCase(), x = SEATX[c] || 1.05, z = Z0 + (r - 1) * PITCH + 0.12, side = x > 0 ? 1 : -1;
  const zs = Z0 + (r - 1) * PITCH;
  if (win) { const px = side * 1.08, pz = zs + 0.12, dx = side * 1.506 - px, dz = zs + WZ - pz; return { pos: new THREE.Vector3(px, 1.12, pz), yaw: -side * Math.atan2(Math.abs(dx), -dz), pitch: -0.03 }; }
  return { pos: new THREE.Vector3(x + side * 0.02, 1.13, zs - 0.06), yaw: -side * 0.12, pitch: -0.14 };
}
function ownBlind(id) {
  const o = G.openRow && G.shadeAt[G.openRow]; if (o) { G.shades.setMatrixAt(o.i, o.s); G.handles.setMatrixAt(o.i, o.h); }
  const r = Math.min(ROWS, Math.max(1, parseInt(id, 10) || 9)), c = (id.slice(-1) || 'D').toUpperCase(), key = ((SEATX[c] || 1) > 0 ? 1 : -1) + '_' + r, n = G.shadeAt[key];
  if (n) { const z = new THREE.Matrix4().makeScale(0, 0, 0); G.shades.setMatrixAt(n.i, z); G.handles.setMatrixAt(n.i, z); }
  G.openRow = key; G.shades.instanceMatrix.needsUpdate = G.handles.instanceMatrix.needsUpdate = true;
}
function ownSeat(id) {
  const o = G.paxHidden && G.PAX[G.paxHidden]; if (o) for (const p in o.parts) { o.parts[p].setMatrixAt(o.i, o.m); o.parts[p].instanceMatrix.needsUpdate = true; }
  const n = G.PAX[id]; if (n) { const z = new THREE.Matrix4().makeScale(0, 0, 0); for (const p in n.parts) { n.parts[p].setMatrixAt(n.i, z); n.parts[p].instanceMatrix.needsUpdate = true; } }
  G.paxHidden = id;
}
function go(view) {
  if (!G) return; G.view = view; if (view !== 'aisle' && view !== 'walk') { ownBlind(G.seat); ownSeat(G.seat); }
  const pad = document.getElementById('c3pad'); if (pad) pad.hidden = view !== 'walk'; const hint = document.querySelector('.c3-hint'); if (hint) hint.textContent = view === 'walk' ? 'W/S or ↑/↓ to walk, A/D to turn, drag to look' : 'Drag to look around'; G.cv.parentNode.classList.toggle('walking', view === 'walk');
  if (view === 'walk') { G.tgt = { pos: new THREE.Vector3(0, 1.62, G.walkZ), yaw: 0, pitch: -0.04 }; document.querySelectorAll('#c3view button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === view))); return; }
  const v = view === 'aisle' ? { pos: new THREE.Vector3(0, 1.62, L - 1.3), yaw: 0, pitch: -0.06 } : seatEye(G.seat, view === 'window');
  G.tgt = v; document.querySelectorAll('#c3view button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === view)));
}

function meterDraw(f) {
  const x = G.mx, W = 1024, H = 256; x.fillStyle = '#0A0B0C'; x.fillRect(0, 0, W, H); x.strokeStyle = '#393D44'; x.lineWidth = 6; x.strokeRect(3, 3, W - 6, H - 6);
  x.fillStyle = '#7DE3C3'; x.font = '600 34px Archivo, system-ui, sans-serif'; x.textAlign = 'left'; x.fillText('MACH', 40, 80); x.font = '300 120px Archivo, system-ui, sans-serif'; x.fillText(f.M.toFixed(2), 34, 200);
  x.fillStyle = '#C9D7E5'; x.font = '500 34px Archivo, system-ui, sans-serif'; const col = (lab, v, X) => { x.fillStyle = '#7F94AA'; x.font = '500 26px Archivo, system-ui, sans-serif'; x.fillText(lab, X, 84); x.fillStyle = '#EAF2FA'; x.font = '400 54px Archivo, system-ui, sans-serif'; x.fillText(v, X, 160); };
  col('ALTITUDE', (Math.round(f.h * 100) * 10).toLocaleString('en-IN') + ' m', 390); col('OUTSIDE', Math.round(f.T - 273.15) + ' °C', 690); x.fillStyle = '#7F94AA'; x.font = '500 26px Archivo, system-ui, sans-serif'; x.fillText('GROUND SPEED ' + Math.round(f.V * 3.6).toLocaleString('en-IN') + ' km/h', 390, 222);
  if (G.beltOn) { x.fillStyle = '#FFB347'; rr(x, 776, 186, 214, 50, 10); x.fill(); x.fillStyle = '#1A1206'; x.font = '600 26px Archivo, system-ui, sans-serif'; x.fillText('SEAT BELTS', 800, 221); }
  G.mt.needsUpdate = true;
}
/* the seat-back screen: the flight-information page, redrawn as the flight plays */
function screenDraw(f) {
  const x = G.scx, W = 512, H = 320, g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#25282D'); g.addColorStop(1, '#121416'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.fillStyle = 'rgba(125,227,195,.9)'; x.font = '600 17px Archivo, system-ui, sans-serif'; x.textAlign = 'left'; x.fillText('VSA-1  ·  FLIGHT INFORMATION', 24, 36);
  x.fillStyle = '#8FA6BF'; x.font = '500 15px Archivo, system-ui, sans-serif'; x.fillText(f.ph, 24, 62);
  x.fillStyle = '#FFFFFF'; x.font = '300 86px Archivo, system-ui, sans-serif'; x.fillText(f.M.toFixed(2), 20, 150); x.fillStyle = '#8FA6BF'; x.font = '500 16px Archivo, system-ui, sans-serif'; x.fillText('MACH', 26, 174);
  const row = (lab, v, y) => { x.fillStyle = '#8FA6BF'; x.font = '500 14px Archivo, system-ui, sans-serif'; x.fillText(lab, 280, y); x.fillStyle = '#EAF2FA'; x.font = '400 26px Archivo, system-ui, sans-serif'; x.fillText(v, 280, y + 28); };
  row('ALTITUDE', (Math.round(f.h * 100) * 10).toLocaleString('en-IN') + ' m', 96); row('GROUND SPEED', Math.round(f.V * 3.6).toLocaleString('en-IN') + ' km/h', 150); row('OUTSIDE', Math.round(f.T - 273.15) + ' °C', 204);
  x.fillStyle = 'rgba(255,255,255,.14)'; x.fillRect(24, 268, W - 48, 6); x.fillStyle = '#7DE3C3'; x.fillRect(24, 268, (W - 48) * f.t, 6);
  x.save(); x.translate(24 + (W - 48) * f.t, 271); x.fillStyle = '#FFFFFF'; x.beginPath(); x.moveTo(9, 0); x.lineTo(-6, -6); x.lineTo(-3, 0); x.lineTo(-6, 6); x.closePath(); x.fill(); x.restore();
  x.fillStyle = '#6F86A0'; x.font = '500 12px Archivo, system-ui, sans-serif'; x.fillText('GATE', 24, 298); x.textAlign = 'right'; x.fillText('CRUISE', W - 24, 298);
  G.scrT.needsUpdate = true;
}
function apply(f) {
  const u = G.skyM.uniforms; u.h.value = f.h; u.land.value = f.t < 0.2 ? 1 : 0;
  const cruise = Math.min(1, Math.max(0, (f.t - 0.15) / 0.3)), day = 1 - 0.25 * Math.min(1, f.h / 17);
  /* boarding: warm white; cruise: dimmer, cooler mood lighting */
  const warm = new THREE.Color(0xFFE6C6), cool = new THREE.Color(0xC9D8FF), c = warm.clone().lerp(cool, cruise);
  const dimTO = f.t > 0.06 && f.t < 0.16 ? 0.55 : 1; /* cabin lights are dimmed for take-off, so eyes are ready for the dark outside */
  G.cab.forEach(l => { l.color.copy(c); l.intensity = (2.4 - 0.7 * cruise) * dimTO; }); G.strip.material.color.copy(c); G.hemi.intensity = 0.55 * day;
  const beltOn = f.t >= 0.035 && f.t < 0.36; if (beltOn !== G.beltOn) { G.belt(beltOn); if (G.play) chime(); G.beltOn = beltOn; }
  meterDraw(f); screenDraw(f);
  const cap = $('c3cap'); if (cap) { const line = G.play ? SAY.find(([a, b]) => f.t >= a && f.t < b) : null; const txt = line ? line[2] : ''; if (cap.dataset.t !== txt) { cap.dataset.t = txt; cap.hidden = !txt; if (txt) cap.querySelector('span').textContent = txt; } }
  G.sunL.intensity = 0.7 + 0.5 * Math.min(1, f.h / 17); G.patchM.opacity = 0.22 + 0.16 * Math.min(1, f.h / 17); /* thinner, clearer air above the weather: harder sunlight */
  const s = $('c3stats'); if (s) s.innerHTML = [['Flight', f.ph], ['Mach', f.M.toFixed(2)], ['Altitude', (Math.round(f.h * 100) * 10).toLocaleString('en-IN') + ' m'], ['Outside air', Math.round(f.T - 273.15) + ' °C, ' + (f.p / 1000).toFixed(f.p < 1e4 ? 1 : 0) + ' kPa'],
    ['Ground speed', Math.round(f.V * 3.6).toLocaleString('en-IN') + ' km/h'], ['Skin by the window', Math.round(f.Tw - 273.15) + ' °C'], ['Horizon', f.h > 0.05 ? Math.round(f.hor) + ' km away' : 'hidden by the terminal'], ['Cabin altitude', (Math.round(f.cab * 100) * 10).toLocaleString('en-IN') + ' m']]
    .map(([a, b]) => `<div><span>${a}</span><b>${b}</b></div>`).join('');
  const ph = $('c3t'); if (ph && document.activeElement !== ph) ph.value = Math.round(f.t * 1000);
}
function frame(now) {
  requestAnimationFrame(frame); if (!G || document.hidden || !vis) return;
  const dt = G.last ? Math.min(0.05, (now - G.last) / 1000) : 0.016; G.last = now;
  if (G.play) { G.t = Math.min(1, G.t + dt / 75); if (G.t >= 1) { G.play = false; $('c3play').textContent = 'Play the flight again'; } }
  const f = flight(G.t); if (G.play || G.dirty) { apply(f); G.dirty = false; }
  /* the ground slides past at the ground speed (km per second), seen from the cabin */
  G.off.y += (f.V / 1000) * dt * (RM ? 0 : 1) * (f.t < 0.08 ? 0 : 1); G.skyM.uniforms.off.value.set(G.off.x, G.off.y);
  if (G.tgt) { const k = 1 - Math.exp(-dt * 4); G.pos.lerp(G.tgt.pos, k); G.yaw += (G.tgt.yaw - G.yaw) * k; G.pitch += (G.tgt.pitch - G.pitch) * k; if (G.pos.distanceTo(G.tgt.pos) < 0.002 && Math.abs(G.tgt.yaw - G.yaw) < 0.002) G.tgt = null; }
  /* cabin service: the trolley stops at a row for a few seconds, then rolls on to the next; it waits if you are close */
  { const S = G.svc, hold = 9, move = 3, cyc = hold + move, fz0 = Z0 + (S.row - 1) * PITCH - 0.32, near = G.view === 'walk' && Math.abs(G.pos.z - (fz0 + 0.5)) < 1.9;
    if (!RM && !near) S.t += dt; if (S.t >= cyc) { S.t -= cyc; S.row = S.row >= 14 ? 3 : S.row + 1; }
    const ph = S.t, u = ph < hold ? 0 : (ph - hold) / move, e = u * u * (3 - 2 * u), fz = Z0 + (S.row - 1) * PITCH - 0.32 + PITCH * e;
    S.fa.position.set(0, u > 0 && u < 1 ? 0.008 * Math.abs(Math.sin(ph * 7)) : 0, fz); S.trolley.position.set(0, 0, fz + 0.8); S.fa.rotation.z = u > 0 ? 0 : 0.012 * Math.sin(now * 0.0011); if (G.host) G.host.step(dt, u > 0 && u < 1); }
  /* walking the aisle: forward and back along it, turning on the spot; the trolley blocks the way */
  if (G.view === 'walk' && !G.tgt) { const k = G.keys, fw = (k.f ? 1 : 0) - (k.b ? 1 : 0), tw = (k.r ? 1 : 0) - (k.l ? 1 : 0);
    G.yaw -= tw * 1.7 * dt;
    if (fw) { const tz = G.svc.trolley.position.z, nz = Math.min(L - 0.7, Math.max(1.5, G.pos.z - Math.cos(G.yaw) * fw * 1.25 * dt)); if (!(nz > tz - 1.35 && nz < tz + 0.62)) G.pos.z = nz; G.bob += dt * 8.5; G.walkZ = G.pos.z; }
    G.pos.x = 0; G.pos.y = 1.62 + (RM ? 0 : 0.014 * Math.sin(G.bob)); }
  /* the aircraft's attitude tilts the world outside the windows; light turbulence while climbing through the clouds,
     glass-smooth above the weather; a rumble through the floor on the take-off roll */
  const s1 = now * 0.001, bumpy = !RM && f.h > 0.3 && f.h < 7 ? 1 : 0, calm = RM ? 0 : 0.06;
  const tp = (bumpy * 0.45 + calm) * (Math.sin(s1 * 1.7) * 0.6 + Math.sin(s1 * 4.1 + 1) * 0.3 + Math.sin(s1 * 9.3) * 0.1), tr = (bumpy * 0.6 + calm) * (Math.sin(s1 * 1.3 + 2) * 0.6 + Math.sin(s1 * 3.7) * 0.4);
  G.sky.rotation.set(-(attitude(f.t) + tp) * Math.PI / 180, 0, tr * Math.PI / 180);
  const roll = f.t > 0.08 && f.t < 0.12 && !RM, shake = roll ? 0.003 * Math.sin(now * 0.09) + 0.0015 * Math.sin(now * 0.23) : bumpy ? 0.0025 * tp : 0;
  soundLevels(f, now);
  G.camera.position.set(G.pos.x, G.pos.y + shake, G.pos.z); const d = new THREE.Vector3(-Math.sin(G.yaw) * Math.cos(G.pitch), Math.sin(G.pitch), -Math.cos(G.yaw) * Math.cos(G.pitch));
  G.camera.lookAt(G.camera.position.clone().add(d)); G.sky.position.copy(G.camera.position);
  if (G.post) G.post.render(now / 1000); else G.renderer.render(G.scene, G.camera);
}
let vis = false;
function start() {
  if (G || !$('cab3')) return; if (!init()) { $('cab3').closest('.c3').hidden = true; return; }
  G.dirty = true; G.t = 0.9; G.view = 'window'; go('window');
  $('c3play').onclick = () => { if (G.t >= 1) G.t = 0; G.play = !G.play; G.dirty = true; $('c3play').textContent = G.play ? 'Pause' : 'Play the flight'; };
  $('c3t').addEventListener('input', () => { G.t = +$('c3t').value / 1000; G.play = false; $('c3play').textContent = 'Play the flight'; G.dirty = true; });
  document.querySelectorAll('#c3view button').forEach(b => b.onclick = () => go(b.dataset.v));
  const KM = { ArrowUp: 'f', KeyW: 'f', ArrowDown: 'b', KeyS: 'b', ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r' };
  addEventListener('keydown', e => { const a = document.activeElement; if (!G || G.view !== 'walk' || !vis || (a && /INPUT|TEXTAREA|SELECT/.test(a.tagName))) return; const k = KM[e.code]; if (k) { G.keys[k] = true; e.preventDefault(); } });
  addEventListener('keyup', e => { const k = KM[e.code]; if (k && G) G.keys[k] = false; });
  document.querySelectorAll('#c3pad button').forEach(b => { const k = b.dataset.k, on = v => e => { e.preventDefault(); G.keys[k] = v; }; b.addEventListener('pointerdown', on(true)); ['pointerup', 'pointerleave', 'pointercancel'].forEach(t => b.addEventListener(t, on(false))); });
  const sb = $('c3snd'); if (sb) sb.onclick = () => { const on = sb.getAttribute('aria-pressed') !== 'true'; sb.setAttribute('aria-pressed', String(on)); sb.textContent = on ? 'Sound on' : 'Sound off'; G.sound = on; on ? soundStart() : soundStop(); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) soundStop(); else if (G.sound && vis) soundStart(); });
  addEventListener('vy:seat', e => { G.seat = e.detail; go(G.view === 'aisle' ? 'seat' : G.view); });
  requestAnimationFrame(frame);
}
/* build only when the cabin comes near the screen */
const io = new IntersectionObserver(es => { vis = es[0].isIntersecting; if (vis) start(); if (G && G.sound) vis ? soundStart() : soundStop(); }, { rootMargin: '300px' }); if ($('cab3')) io.observe($('cab3'));
window.vyCabin3D = true;
