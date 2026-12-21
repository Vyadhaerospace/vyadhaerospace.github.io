/* Vyadh Jet Engine Simulator, 3D cutaway. The engine is built from the cycle in jet-core.js: the bypass ratio sets
   the fan size, the pressure ratios set the number of compressor stages, and the turbine stages follow the work
   they must supply. A quarter of every casing is cut away (cut faces in red, as on display engines). The spools
   turn, the combustor burns, and particles carry the gas through the engine coloured by its total temperature.
   Data from window.JetView, set by the page on every change. */
import * as THREE from './three.module.min.js?v=4d8e72af';
import { OrbitControls } from './OrbitControls.js?v=d3108a6a';
import { RoomEnvironment } from './RoomEnvironment.js?v=b5259152';

const $ = id => document.getElementById(id), RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const SMALL = innerWidth < 760, CUT0 = 0, CUT = Math.PI * 1.5;          /* lathe sweep: the quarter facing the viewer is removed */
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, u) => a + (b - a) * u;
let G = null, key = '', pendingKey = '', lastBuild = 0, visible = true;

/* ---------- colour of gas by total temperature, same scale as the schematic ---------- */
const TC = [[0, [60, 120, 215]], [0.11, [105, 180, 240]], [0.23, [196, 222, 236]], [0.34, [255, 214, 120]], [0.52, [255, 150, 70]], [0.75, [225, 70, 50]], [1, [255, 235, 210]]];
function tcol(T) {
  const k = clamp((T - 220) / 1700, 0, 1);
  for (let i = 1; i < TC.length; i++) if (k <= TC[i][0]) { const a = TC[i - 1], b = TC[i], u = (k - a[0]) / (b[0] - a[0]); return a[1].map((v, j) => (v + (b[1][j] - v) * u) / 255); }
  return TC[TC.length - 1][1].map(v => v / 255);
}

/* ---------- materials, shared and never rebuilt ---------- */
function canvasTex(w, h, draw, rep) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); } return t; }
function makeMaterials() {
  const spiral = canvasTex(256, 256, (x, w, h) => { x.fillStyle = '#20262E'; x.fillRect(0, 0, w, h); x.strokeStyle = '#F2F4F6'; x.lineWidth = 26; x.lineCap = 'round'; x.beginPath(); x.moveTo(-20, h + 20); x.bezierCurveTo(w * 0.25, h * 0.6, w * 0.55, h * 0.35, w + 20, -20); x.stroke(); });
  const liner = canvasTex(512, 64, (x, w, h) => { x.fillStyle = '#9A9590'; x.fillRect(0, 0, w, h); for (let i = 0; i < 24; i++) { const cx = (i + 0.5) * w / 24; x.fillStyle = '#2A1A10'; x.beginPath(); x.arc(cx, h * 0.55, 5, 0, 7); x.fill(); x.beginPath(); x.arc(cx + w / 48, h * 0.25, 3, 0, 7); x.fill(); } for (let k = 0; k < 900; k++) { x.fillStyle = `rgba(${120 + Math.random() * 60 | 0},${80 + Math.random() * 40 | 0},50,.18)`; x.fillRect(Math.random() * w, Math.random() * h, 3, 1); } });
  const linerGlow = canvasTex(512, 64, (x, w, h) => { x.fillStyle = '#000'; x.fillRect(0, 0, w, h); for (let i = 0; i < 24; i++) { const cx = (i + 0.5) * w / 24; x.fillStyle = '#FF8A30'; x.beginPath(); x.arc(cx, h * 0.55, 5, 0, 7); x.fill(); x.beginPath(); x.arc(cx + w / 48, h * 0.25, 3, 0, 7); x.fill(); } });
  const acoustic = canvasTex(256, 256, (x, w, h) => { x.fillStyle = '#5E6873'; x.fillRect(0, 0, w, h); x.fillStyle = 'rgba(30,36,44,.55)'; for (let i = 0; i < w; i += 8) for (let j = (i / 8) % 2 * 4; j < h; j += 8) { x.beginPath(); x.arc(i + 2, j + 2, 1.2, 0, 7); x.fill(); } }, [24, 3]);
  const P = (o) => new THREE.MeshPhysicalMaterial(Object.assign({ side: THREE.DoubleSide }, o));
  return {
    paint: P({ color: 0xE9EDF1, roughness: 0.32, metalness: 0, clearcoat: 0.7, clearcoatRoughness: 0.18 }),
    acoustic: P({ map: acoustic, roughness: 0.85, metalness: 0.1 }),
    titan: P({ color: 0xC6CDD4, roughness: 0.32, metalness: 0.85 }),
    fan: P({ color: 0xBCC5CE, roughness: 0.3, metalness: 0.78, clearcoat: 0.35, clearcoatRoughness: 0.2 }),
    steel: P({ color: 0xB0B7BF, roughness: 0.36, metalness: 0.85 }),
    casing: P({ color: 0x939CA5, roughness: 0.42, metalness: 0.75 }),
    hotCase: P({ color: 0x8C7A69, roughness: 0.5, metalness: 0.85 }),
    nickel: P({ color: 0x9B8E82, roughness: 0.36, metalness: 0.9, emissive: 0xFF4A10, emissiveIntensity: 0 }),
    nickel2: P({ color: 0x8F8880, roughness: 0.4, metalness: 0.9, emissive: 0xFF4A10, emissiveIntensity: 0 }),
    dark: P({ color: 0x45484F, roughness: 0.45, metalness: 0.8 }),
    hub: P({ color: 0x7C858E, roughness: 0.38, metalness: 0.95 }),
    cut: P({ color: 0xA8342C, roughness: 0.6, metalness: 0.05 }),
    spinner: P({ map: spiral, roughness: 0.3, metalness: 0.6, clearcoat: 0.5 }),
    liner: P({ map: liner, roughness: 0.55, metalness: 0.7, emissive: 0xFFFFFF, emissiveMap: linerGlow, emissiveIntensity: 0 }),
    stand: P({ color: 0xE0A526, roughness: 0.48, metalness: 0.2 }),
    standD: P({ color: 0x2B3036, roughness: 0.6, metalness: 0.5 }),
    copper: P({ color: 0xB87333, roughness: 0.35, metalness: 1 })
  };
}

/* ---------- geometry helpers: lathe around the X axis, with the viewer-facing quarter removed ---------- */
function toX(g) { g.rotateZ(-Math.PI / 2); return g; }                    /* lathe axis Y -> engine axis X */
function bevel(pts, e) {                                                   /* keep corners crisp under smooth lathe normals */
  const o = [];
  pts.forEach((p, i) => {
    if (i === 0 || i === pts.length - 1) { o.push(p); return; }
    const a = pts[i - 1], b = pts[i + 1], da = Math.hypot(p[0] - a[0], p[1] - a[1]), db = Math.hypot(b[0] - p[0], b[1] - p[1]);
    const ta = Math.min(e, da * 0.3) / da, tb = Math.min(e, db * 0.3) / db;
    o.push([p[0] + (a[0] - p[0]) * ta, p[1] + (a[1] - p[1]) * ta], [p[0] + (b[0] - p[0]) * tb, p[1] + (b[1] - p[1]) * tb]);
  });
  return o;
}
function lathe(pts, seg, full) {                                           /* pts: [x, r] along the surface */
  const v = pts.map(p => new THREE.Vector2(Math.max(1e-4, p[1]), p[0]));
  return toX(new THREE.LatheGeometry(v, seg, full ? 0 : CUT0, full ? Math.PI * 2 : CUT));
}
function cap(poly, phi) {                                                  /* the flat red face where a solid is cut */
  const sh = new THREE.Shape(poly.map(p => new THREE.Vector2(p[0], p[1]))), g = new THREE.ShapeGeometry(sh), a = g.attributes.position;
  for (let i = 0; i < a.count; i++) { const u = a.getX(i), r = a.getY(i); a.setXYZ(i, u, -r * Math.sin(phi), r * Math.cos(phi)); }
  g.computeVertexNormals(); return g;
}
/* a solid of revolution between an outer and an inner surface, both given front to back as [x, r] */
function shell(grp, outer, inner, mat, opt) {
  opt = opt || {}; const seg = opt.seg || (SMALL ? 56 : 96), full = !!opt.full;
  const loop = outer.concat(inner.slice().reverse()), closed = loop.concat([loop[0]]);
  const m = new THREE.Mesh(lathe(bevel(closed, opt.bev || 0.006), seg, full), mat); m.castShadow = true; grp.add(m);
  if (!full && !opt.nocap) { const cm = opt.capMat || G.M.cut; grp.add(new THREE.Mesh(cap(loop, CUT0), cm), new THREE.Mesh(cap(loop, CUT0 + CUT), cm)); }
  return m;
}
const RING = new THREE.Matrix4().set(0, 0, 1, 0, 0, -1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1);
function ring(grp, x, r, tube, mat, arc, rot) { const g = new THREE.TorusGeometry(r, tube, 6, SMALL ? 40 : 72, arc == null ? CUT : arc).applyMatrix4(RING), m = new THREE.Mesh(g, mat); m.position.x = x; m.rotation.x = rot || 0; m.castShadow = true; grp.add(m); return m; }
function surf(grp, pts, mat, opt) { opt = opt || {}; const m = new THREE.Mesh(lathe(pts, opt.seg || (SMALL ? 56 : 96), opt.full), mat); m.castShadow = !opt.noShadow; grp.add(m); return m; }

/* one blade: twisted, cambered plate from hub to tip; span along +Z at angle 0 (the instance rotates it round X) */
function bladeGeo(xc, rh, rt, o) {
  const ns = o.ns || 6, nc = 5, pos = [], idx = [];
  for (let j = 0; j <= ns; j++) {
    const s = j / ns, r = lerp(rh, rt, s), st = lerp(o.sh, o.st, Math.pow(s, o.tw || 1)) * Math.PI / 180, ch = lerp(o.ch, o.ct, s), sw = (o.sweep || 0) * Math.pow(s, 1.6);
    for (let i = 0; i <= nc; i++) {
      const u = i / nc, a = ch * (u - 0.5), t = (o.cam || 0.08) * ch * (4 * u * (1 - u) - 0.5) * (o.dir || 1);
      const ax = a * Math.cos(st) - t * Math.sin(st), tg = (a * Math.sin(st) + t * Math.cos(st)) * (o.dir || 1);
      pos.push(xc + ax + sw, -tg, r);
    }
  }
  for (let j = 0; j < ns; j++) for (let i = 0; i < nc; i++) { const a = j * (nc + 1) + i, b = a + 1, c = a + nc + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
function bladeRow(grp, xc, rh, rt, n, mat, o) {
  n = Math.max(6, Math.round(n * (SMALL ? 0.6 : 1)));
  const im = new THREE.InstancedMesh(bladeGeo(xc, rh, rt, o), mat, n), q = new THREE.Quaternion(), m4 = new THREE.Matrix4(), ax = new THREE.Vector3(1, 0, 0), one = new THREE.Vector3(1, 1, 1), zero = new THREE.Vector3();
  for (let k = 0; k < n; k++) { q.setFromAxisAngle(ax, (k + (o.ph || 0)) / n * Math.PI * 2); m4.compose(zero, q, one); im.setMatrixAt(k, m4); }
  im.castShadow = true; grp.add(im); return im;
}

/* ---------- the engine plan from the cycle ---------- */
function plan(I, R) {
  const a = R.alpha, pc = R.pc, pf = R.pf, RC = 0.5, P = { a, fan: a > 0, micro: a === 0 && pc <= 5.2, ab: !!R.ab, cd: !R.conv, RC };
  if (P.fan) {
    P.Rf = RC * clamp(Math.sqrt(1 + a) * 0.86, 1.25, 3.1);
    P.nF = a < 1.5 ? clamp(Math.ceil(Math.log(pf) / Math.log(1.5)), 1, 3) : 1;
    P.nL = a >= 3 ? 3 : 0;
    P.nH = clamp(Math.round(Math.log(pc / (pf * (P.nL ? 1.6 : 1))) / Math.log(1.32)), 3, 12);
    P.nHT = pc > 30 ? 2 : 1; P.nLT = a >= 3 ? clamp(Math.round(2 + a * 0.4), 3, 7) : 1;
  } else if (!P.micro) {
    P.nH = clamp(Math.round(Math.log(pc) / Math.log(1.25)), 3, 17); P.nHT = pc > 8 ? 3 : pc > 5 ? 2 : 1; P.nLT = 0;
  }
  P.r98 = R.conv ? 1 : clamp(Math.sqrt(R.n9 ? R.n9.ratio : 1), 1, 1.9);   /* exit-to-throat radius ratio of the core nozzle */
  return P;
}

/* ---------- build the engine ---------- */
function build(I, R) {
  const P = plan(I, R), M = G.M, eng = new THREE.Group(), LP = new THREE.Group(), HP = new THREE.Group(), RC = P.RC;
  eng.add(LP, HP);
  const out = { P, eng, LP, HP, labels: [], core: [], byp: [], flames: [], hot: [] };
  const node = (arr, x, rh, rt, k) => arr.push({ x, rh, rt, k });           /* k: which temperature/speed zone */
  if (P.micro) buildMicro(out, I, R); else if (P.fan) buildFan(out, I, R); else buildJet(out, I, R);
  /* display stand: two cradles and a base frame, sized to the engine */
  const fl = -out.rmax - 0.32, st = new THREE.Group(), xs = out.cradles;
  xs.forEach(([x, r]) => {
    const w = Math.PI * 0.62; ring(st, x, r + 0.03, 0.028, M.stand, w, Math.PI / 2 - w / 2);
    const yTop = -Math.sqrt(Math.pow(r + 0.03, 2) - Math.pow(0.55 * r, 2));
    [-1, 1].forEach(s => { const h = yTop - fl, post = new THREE.Mesh(new THREE.BoxGeometry(0.07, h, 0.07), M.stand); post.position.set(x, fl + h / 2, s * r * 0.55); post.castShadow = true; st.add(post); });
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.05, r * 1.6 + 0.3), M.standD); foot.position.set(x, fl + 0.025, 0); foot.castShadow = true; st.add(foot);
  });
  [-1, 1].forEach(s => { const L = Math.abs(xs[1][0] - xs[0][0]) + 0.2, rail = new THREE.Mesh(new THREE.BoxGeometry(L, 0.05, 0.07), M.standD); rail.position.set((xs[0][0] + xs[1][0]) / 2, fl + 0.05, s * (Math.max(xs[0][1], xs[1][1]) * 0.8 + 0.15)); st.add(rail); });
  eng.add(st); out.floor = fl;
  return out;
}

/* turbofan: fan in a nacelle, booster, high-pressure compressor, annular combustor, HP and LP turbines, two nozzles */
function buildFan(o, I, R) {
  const { P, eng, LP, HP } = o, M = G.M, RC = P.RC, Rf = P.Rf, hi = P.a >= 3, rhF = (hi ? 0.3 : 0.36) * Rf;
  const rs = Math.sqrt(rhF * rhF + (Rf * Rf - rhF * rhF) / (1 + P.a));    /* splitter: divides core and bypass air */
  /* axial stations */
  const fanCh = hi ? 0.3 * Rf : 0.22 * Rf, fanGap = 0.12 * Rf;
  let x = 0; const fanX = [];
  for (let k = 0; k < P.nF; k++) { fanX.push(x + fanCh / 2); x += fanCh + (k < P.nF - 1 ? fanGap : 0); }
  const fanEnd = x, xSpl = fanEnd + 0.1 * Rf, xOGV = fanEnd + (hi ? 0.38 : 0.16) * Rf;
  let xc = xSpl + 0.05; const bX = []; for (let k = 0; k < P.nL; k++) { bX.push(xc + 0.07); xc += 0.2 * RC; }
  const kL = hi ? 0.78 : 1, xH0 = xc + (P.nL ? 0.5 : 0.2) * RC, sH = 0.24 * RC * kL, hX = []; for (let k = 0; k < P.nH; k++) hX.push(xH0 + sH * (k + 0.35));
  const xH1 = xH0 + sH * P.nH, xB0 = xH1 + 0.16 * RC, xB1 = xB0 + 0.85 * RC * kL, tX = [];
  let xt = xB1 + 0.06; for (let k = 0; k < P.nHT; k++) { tX.push(xt + 0.08); xt += 0.3 * RC; }
  const xT1 = xt, xL0 = xT1 + 0.16 * RC, lX = []; xt = xL0; for (let k = 0; k < P.nLT; k++) { lX.push(xt + 0.09); xt += 0.3 * RC * kL; }
  const xL1 = xt, xN = xL1 + 0.75 * RC, xPlug = xN + 0.62 * RC, xByE = hi ? xH1 + 0.35 * RC : xL1 + 0.1 * RC;
  /* radii along the core */
  const rLo = hi ? 1.42 * RC : 1.12 * RC, r9 = 0.98 * RC;
  const coreN = [[0, rhF, rs], [xSpl, rhF * 1.08, rs * 0.99]];
  if (P.nL) coreN.push([xc, rs * 0.74, rs * 0.97]);
  coreN.push([xH0, 0.56 * RC, RC], [xH1, 0.84 * RC, 0.94 * RC], [xB0, 0.66 * RC, 1.1 * RC], [xB1, 0.8 * RC, 1.0 * RC], [xT1, 0.8 * RC, 1.04 * RC], [xL0, 0.8 * RC, 1.1 * RC], [xL1, 0.74 * RC, rLo], [xN, 0.5 * RC, r9]);
  const rAt = (arr, x, j) => { if (x <= arr[0][0]) return arr[0][j]; for (let i = 1; i < arr.length; i++) if (x <= arr[i][0]) { const u = (x - arr[i - 1][0]) / (arr[i][0] - arr[i - 1][0]); return lerp(arr[i - 1][j], arr[i][j], u); } return arr[arr.length - 1][j]; };
  const rh = x => rAt(coreN, x, 1), rt = x => rAt(coreN, x, 2);
  const rCCmax = Math.max(rs * 1.02, 1.2 * RC, rLo + 0.05);
  const cc = [[xSpl - 0.02, rs], [xSpl + 0.25 * RC, rs * 1.05], [xOGV, Math.max(rs * 1.1, rCCmax * 0.96)], [xH1, rCCmax], [xL0, rCCmax * 0.98], [xN, r9 + 0.03]];
  const rCC = x => rAt(cc, x, 1);
  /* hub, spinner and plug */
  const hubPts = []; for (let i = 0; i <= 40; i++) { const xx = lerp(fanEnd, xN, i / 40); hubPts.push([xx, rh(xx) - 0.004]); }
  hubPts.push([xN + 0.25 * RC, 0.4 * RC], [xPlug, 0.02]);
  surf(eng, [[fanEnd, 0.001]].concat([[fanEnd, rhF * 0.99]]).concat(hubPts), M.hub, { full: true });
  const spn = []; for (let i = 0; i <= 16; i++) { const u = i / 16, xx = lerp(-0.42 * Rf * (hi ? 1 : 0.8), fanEnd, u); spn.push([xx, rhF * Math.pow(Math.sin(Math.min(1, u * 1.25) * Math.PI / 2), 0.8)]); }
  spn[0][1] = 0.002; LP.add(new THREE.Mesh(lathe(spn, SMALL ? 48 : 72, true), M.spinner)); LP.children[LP.children.length - 1].castShadow = true;
  /* fan blades and bypass outlet guide vanes */
  fanX.forEach((fx, k) => {
    bladeRow(LP, fx, rh(fx) * 0.98, Rf * 0.992, hi ? 22 : 26 + k * 4, M.fan, { sh: 22, st: 62, ch: fanCh * 0.95, ct: fanCh * (hi ? 1.05 : 0.8), sweep: hi ? 0.08 * Rf : 0, cam: 0.1, ns: 9, tw: 0.8 });
    if (k < P.nF - 1) bladeRow(eng, fx + fanCh / 2 + fanGap / 2, rh(fx) * 1.02, Rf * 0.99, 40, M.titan, { sh: -18, st: -14, ch: fanGap * 0.7, ct: fanGap * 0.7, dir: -1 });
  });
  bladeRow(eng, xOGV, rCC(xOGV) + 0.01, Rf * 1.0 - 0.012, hi ? 44 : 36, M.titan, { sh: -12, st: -10, ch: 0.12 * Rf, ct: 0.13 * Rf, dir: -1, ns: 4 });
  bladeRow(eng, xSpl + 0.04, rh(xSpl + 0.04) + 0.006, rt(xSpl + 0.04) - 0.006, 40, M.titan, { sh: -14, st: -14, ch: 0.05, ct: 0.05, dir: -1, ns: 3 });
  /* booster (low-pressure compressor) on the fan shaft */
  bX.forEach((bx, k) => { bladeRow(LP, bx, rh(bx) + 0.004, rt(bx) - 0.006, 48 + k * 4, M.titan, { sh: 40, st: 52, ch: 0.07, ct: 0.06, ns: 4 }); bladeRow(eng, bx + 0.1 * RC, rh(bx + 0.1 * RC) + 0.004, rt(bx + 0.1 * RC) - 0.004, 56, M.steel, { sh: -30, st: -30, ch: 0.05, ct: 0.05, dir: -1, ns: 3 }); });
  /* high-pressure compressor: blades get shorter as the air is squeezed */
  hX.forEach((hx, k) => { const n = Math.round(lerp(36, 64, k / Math.max(1, P.nH - 1))); bladeRow(HP, hx, rh(hx) + 0.003, rt(hx) - 0.004, n, M.steel, { sh: 36, st: 50, ch: 0.075 * RC, ct: 0.065 * RC, ns: 4, ph: k * 0.37 }); bladeRow(eng, hx + sH * 0.5, rh(hx + sH * 0.5) + 0.003, rt(hx + sH * 0.5) - 0.003, n + 8, M.titan, { sh: -32, st: -32, ch: 0.06 * RC, ct: 0.06 * RC, dir: -1, ns: 3 }); });
  buildCombustor(o, xB0, xB1, rh, rt);
  /* turbines: nozzle guide vanes then rotors; the first stages run hottest */
  tX.forEach((tx, k) => { bladeRow(eng, tx - 0.05, rh(tx - 0.05) + 0.003, rt(tx - 0.05) - 0.003, 40, k ? M.nickel2 : M.nickel, { sh: -55, st: -55, ch: 0.08 * RC, ct: 0.08 * RC, dir: -1, ns: 3, cam: 0.18 }); bladeRow(HP, tx + 0.05, rh(tx + 0.05) + 0.003, rt(tx + 0.05) - 0.004, 60, k ? M.nickel2 : M.nickel, { sh: 52, st: 60, ch: 0.07 * RC, ct: 0.06 * RC, ns: 4, cam: 0.2 }); });
  lX.forEach((lx, k) => { bladeRow(eng, lx - 0.05, rh(lx - 0.05) + 0.003, rt(lx - 0.05) - 0.003, 60, M.nickel2, { sh: -48, st: -48, ch: 0.08 * RC, ct: 0.09 * RC, dir: -1, ns: 4, cam: 0.16 }); bladeRow(LP, lx + 0.06, rh(lx + 0.06) + 0.003, rt(lx + 0.06) - 0.004, 72 + k * 6, M.nickel2, { sh: 45, st: 58, ch: 0.07 * RC, ct: 0.07 * RC, ns: 5, cam: 0.18 }); });
  /* core casing + core cowl: one cut solid between the gas path and the bypass duct */
  const ci = [], co = []; for (let i = 0; i <= 48; i++) { const xx = lerp(xSpl, xN, i / 48); ci.push([xx, rt(xx) + 0.004]); co.push([xx, Math.max(rt(xx) + 0.02, rCC(xx))]); }
  co[0] = [xSpl - 0.03, rs]; ci[0] = [xSpl, rs - 0.006];
  shell(eng, co, ci, M.casing, { bev: 0.004 });
  /* nacelle: painted outside, acoustic lining inside */
  const lip = -0.55 * Rf, ni = [], no = [];
  for (let i = 0; i <= 40; i++) { const u = i / 40, xx = lerp(lip, xByE, u); let r;
    if (xx < -0.05 * Rf) { const v = (xx - lip) / (-0.05 * Rf - lip); r = Rf * (1.0 - 0.06 * Math.sin(v * Math.PI) + 0.012 * (1 - v)); }
    else if (xx < xOGV + 0.1 * Rf) r = Rf * 1.006; else r = lerp(Rf * 1.006, rCC(xByE) + (Rf - rCC(xOGV)) * 0.62, (xx - xOGV - 0.1 * Rf) / (xByE - xOGV - 0.1 * Rf));
    ni.push([xx, r]); }
  const rMax = Rf * 1.16;
  for (let i = 0; i <= 40; i++) { const u = i / 40, xx = lerp(lip, xByE, u), v = clamp((xx - lip) / (0.45 * Rf), 0, 1); no.push([xx, i === 0 ? ni[0][1] + 0.01 : lerp(ni[0][1] + 0.05 * Rf, rMax, Math.sin(v * Math.PI / 2)) - Math.pow(clamp((xx - xOGV) / (xByE - xOGV), 0, 1), 2) * (rMax - ni[40][1] - 0.012)]); }
  no[40][1] = ni[40][1] + 0.006;
  const nac = shell(eng, no, ni, M.paint, { bev: 0.01 });
  surf(eng, ni.slice(2, 30).map(p => [p[0], p[1] - 0.002]), M.acoustic, { noShadow: true });
  /* core nozzle and the cowl lip; plug from the hub */
  o.rmax = rMax; o.len = xPlug - lip; o.x0 = lip; o.x1 = xPlug; o.xN = xN; o.r9 = r9; o.xByE = xByE; o.rBy = [rCC(xByE), ni[40][1]];
  o.cradles = [[0.3 * Rf, rMax], [Math.min(xT1, xByE + 0.4), rCC(Math.min(xT1, xByE + 0.4))]];
  o.top = x => x < xByE ? no[Math.round(clamp((x - lip) / (xByE - lip), 0, 1) * 40)][1] : rCC(x);
  /* gas paths for the particles: [x, rh, rt, zone] */
  const T = R, V = zoneV(R);
  o.core = [[lip, rhF * 0.6, rs, 0], [0, rhF, rs, 0], [fanEnd, rh(fanEnd), rs, 1], ...coreN.slice(1).map((n, i) => n.concat([0]))];
  o.core.forEach(n => { const x = n[0]; n[3] = x <= fanEnd ? (x < 0 ? 0 : 1) : x < xH0 ? 1 : x <= xH1 ? 2 : x <= xB1 ? 3 : x <= xT1 ? 4 : x <= xL1 ? 5 : 6; });
  o.core.push([xN + 2.4 * r9, 0.0, r9 * 1.25, 7]);
  o.byp = [[lip, rs, Rf * 0.98, 0], [fanEnd, rs * 1.02, Rf * 0.99, 8], [xOGV, rCC(xOGV) + 0.01, Rf * 0.99, 8], [xByE, o.rBy[0] + 0.01, o.rBy[1] - 0.01, 9], [xByE + 3 * (o.rBy[1] - o.rBy[0]) + 1.2, o.rBy[0] * 0.9, o.rBy[1] * 1.08, 10]];
  o.labels = [[fanX[0], 'Fan', '13'], [(xH0 + xH1) / 2, 'HP compressor', '3'], [(xB0 + xB1) / 2, 'Combustor', '4'], [(tX[0] + xT1) / 2, 'HP turbine', ''], [(xL0 + xL1) / 2, 'LP turbine', '5'], [xN, 'Core nozzle', '9']];
}

/* single-spool axial turbojet, with an afterburner and variable nozzle when reheat is on */
function buildJet(o, I, R) {
  const { P, eng, LP, HP } = o, M = G.M, RC = P.RC;
  const xIn = -0.9 * RC, xC0 = 0.25 * RC, sC = 0.2 * RC, cX = []; for (let k = 0; k < P.nH; k++) cX.push(xC0 + sC * (k + 0.35));
  const xC1 = xC0 + sC * P.nH, xB0 = xC1 + 0.2 * RC, xB1 = xB0 + 1.05 * RC, tX = []; let xt = xB1 + 0.06; for (let k = 0; k < P.nHT; k++) { tX.push(xt + 0.08); xt += 0.3 * RC; }
  const xT1 = xt, ab = P.ab || P.cd;                                        /* reheat engines carry the long jet pipe */
  const xA0 = xT1 + 0.5 * RC, xA1 = ab ? xA0 + (P.ab ? 2.6 : 1.4) * RC : xA0, rA = 1.1 * RC;
  const r8 = 0.8 * RC * (P.ab ? 1.12 : 1), r9 = r8 * P.r98, xN8 = xA1 + 0.45 * RC, xN9 = xN8 + (P.cd ? 0.55 * RC * (P.r98 - 0.9) + 0.2 * RC : 0);
  const coreN = [[xIn, 0.0, 0.95 * RC], [0, 0.4 * RC, RC], [xC0, 0.46 * RC, RC], [xC1, 0.8 * RC, 0.92 * RC], [xB0, 0.62 * RC, 1.12 * RC], [xB1, 0.74 * RC, 0.98 * RC], [xT1, 0.72 * RC, 1.08 * RC], [xA0, 0.3 * RC, rA * 0.98]];
  if (ab) coreN.push([xA1, 0.02, rA]);
  coreN.push([xN8, 0.0, r8]); if (P.cd) coreN.push([xN9, 0.0, r9]);
  const rAt = (arr, x, j) => { if (x <= arr[0][0]) return arr[0][j]; for (let i = 1; i < arr.length; i++) if (x <= arr[i][0]) { const u = (x - arr[i - 1][0]) / (arr[i][0] - arr[i - 1][0]); return lerp(arr[i - 1][j], arr[i][j], u); } return arr[arr.length - 1][j]; };
  const rh = x => rAt(coreN, x, 1), rt = x => rAt(coreN, x, 2);
  /* nose bullet and hub, tail cone */
  const nose = []; for (let i = 0; i <= 14; i++) { const u = i / 14; nose.push([lerp(-0.55 * RC, xC0, u), 0.46 * RC * Math.pow(Math.sin(Math.min(1, u * 1.2) * Math.PI / 2), 0.7)]); } nose[0][1] = 0.002;
  surf(eng, nose, M.titan, { full: true });
  const hub = []; for (let i = 0; i <= 30; i++) { const xx = lerp(xC0, xT1, i / 30); hub.push([xx, rh(xx) - 0.004]); } hub.push([xA0 - 0.1 * RC, 0.32 * RC], [xA0 + 0.25 * RC, 0.02]);
  surf(eng, hub, M.hub, { full: true });
  /* inlet guide vanes, compressor, combustor, turbine */
  bladeRow(eng, 0.12 * RC, 0.4 * RC, RC - 0.004, 24, M.titan, { sh: -6, st: -10, ch: 0.12 * RC, ct: 0.12 * RC, dir: -1, ns: 4 });
  cX.forEach((cx, k) => { const n = Math.round(lerp(26, 56, k / Math.max(1, P.nH - 1))); bladeRow(HP, cx, rh(cx) + 0.003, rt(cx) - 0.004, n, k < 3 ? M.titan : M.steel, { sh: 34, st: 52, ch: 0.09 * RC, ct: 0.075 * RC, ns: 5, ph: k * 0.41 }); bladeRow(eng, cx + sC * 0.5, rh(cx + sC * 0.5) + 0.003, rt(cx + sC * 0.5) - 0.003, n + 6, M.steel, { sh: -30, st: -30, ch: 0.06 * RC, ct: 0.06 * RC, dir: -1, ns: 3 }); });
  buildCombustor(o, xB0, xB1, rh, rt);
  tX.forEach((tx, k) => { bladeRow(eng, tx - 0.05, rh(tx - 0.05) + 0.003, rt(tx - 0.05) - 0.003, 40, k ? M.nickel2 : M.nickel, { sh: -55, st: -55, ch: 0.08 * RC, ct: 0.08 * RC, dir: -1, ns: 3, cam: 0.18 }); bladeRow(HP, tx + 0.05, rh(tx + 0.05) + 0.003, rt(tx + 0.05) - 0.004, 56, k ? M.nickel2 : M.nickel, { sh: 52, st: 60, ch: 0.07 * RC, ct: 0.065 * RC, ns: 4, cam: 0.2 }); });
  /* casing: compressor in titanium, hot section darker; flanges at the module joints */
  const ci = [], co = [], t = 0.045;
  for (let i = 0; i <= 50; i++) { const xx = lerp(xIn, xN8 - 0.45 * RC, i / 50); ci.push([xx, rt(xx) + 0.004]); co.push([xx, rt(xx) + t + (xx > xC1 && xx < xT1 ? 0.025 : 0)]); }
  ci[0][1] = 0.95 * RC; co[0][1] = 0.95 * RC + 0.03;
  const split = ci.findIndex(p => p[0] > xC1 + 0.05);
  shell(eng, co.slice(0, split + 1), ci.slice(0, split + 1), M.casing, { bev: 0.004 });
  shell(eng, co.slice(split), ci.slice(split), M.hotCase, { bev: 0.004 });
  [xC0 - 0.02, xC1 + 0.05, xB1 + 0.02, xT1 + 0.04, ab ? xA1 - 0.02 : xT1 + 0.04].forEach(fx => ring(eng, fx, rt(fx) + t + (fx > xC1 && fx < xT1 + 0.1 ? 0.03 : 0.006), 0.012, M.dark));
  /* afterburner: spray ring, flame holders (V-gutters), cooling liner */
  if (P.ab) {
    [0.45, 0.7].forEach((fr, i) => ring(eng, xA0 + 0.35 * RC + i * 0.04, rA * fr, 0.014, M.steel));
    ring(eng, xA0 + 0.12 * RC, rA * 0.85, 0.008, M.copper);
    surf(eng, [[xA0 + 0.2 * RC, rA * 0.97], [xA1, rA * 0.97]], M.liner, { noShadow: true });
    o.abX = [xA0 + 0.35 * RC, xA1];
  }
  /* nozzle: convergent ring, or convergent-divergent petals opened to the computed area ratio */
  const nz = [[xN8 - 0.45 * RC, rt(xN8 - 0.45 * RC) + t], [xN8, r8 + 0.03]]; if (P.cd) nz.push([xN9, r9 + 0.018]);
  const nzi = [[xN8 - 0.45 * RC, rt(xN8 - 0.45 * RC) + 0.004], [xN8, r8]]; if (P.cd) nzi.push([xN9, r9]);
  shell(eng, nz, nzi, M.dark, { bev: 0.004 });
  o.rmax = Math.max(RC * 1.2, rA + 0.1); o.x0 = xIn - 0.1; o.x1 = P.cd ? xN9 : xN8; o.xN = o.x1; o.r9 = P.cd ? r9 : r8; o.len = o.x1 - o.x0;
  o.cradles = [[xC0 + 0.4 * RC, rt(xC0 + 0.4 * RC) + t + 0.01], [xT1 + 0.3 * RC, rt(xT1 + 0.3 * RC) + t + 0.01]];
  o.top = x => rt(clamp(x, xIn, o.x1)) + t;
  o.core = coreN.map(n => [n[0], n[1], n[2], 0]); o.core.forEach(n => { const x = n[0]; n[3] = x < xC0 ? 0 : x <= xC1 ? 2 : x <= xB1 ? 3 : x <= xT1 ? 5 : ab && x <= xA1 ? 11 : 6; });
  o.core.push([o.x1 + (P.ab ? 4.5 : 2.8) * o.r9, 0, o.r9 * 1.3, 7]);
  o.labels = [[(xC0 + xC1) / 2, 'Compressor', '3'], [(xB0 + xB1) / 2, 'Combustor', '4'], [(tX[0] + xT1) / 2, 'Turbine', '5'], ...(ab ? [[(xA0 + xA1) / 2, P.ab ? 'Afterburner' : 'Jet pipe', P.ab ? '7' : '']] : []), [o.x1, P.cd ? 'Con-di nozzle' : 'Nozzle', '9']];
}

/* micro turbojet: centrifugal impeller, radial diffuser, annular combustor, one axial turbine */
function buildMicro(o, I, R) {
  const { P, eng, HP } = o, M = G.M, RC = P.RC;
  const x0 = 0, xi = 0.42 * RC, rhi = 0.16 * RC, rti = 0.5 * RC, rex = 0.95 * RC;
  const hubC = s => [x0 + xi * Math.sin(s * Math.PI / 2), rhi + (rex - rhi) * (1 - Math.cos(s * Math.PI / 2))];
  const shrC = s => [x0 + 0.24 * RC * Math.sin(s * Math.PI / 2), rti + (rex - rti) * (1 - Math.cos(s * Math.PI / 2))];
  /* impeller blades: built in polar form along the meridional path, with backswept wrap */
  const n = SMALL ? 8 : 12, bl = [];
  for (let b = 0; b < 2; b++) {
    const pos = [], idx = [], ns = 14, nh = 3, wrap = b ? 0.55 : 0.75, s0 = b ? 0.3 : 0;
    for (let i = 0; i <= ns; i++) { const s = lerp(s0, 1, i / ns); for (let j = 0; j <= nh; j++) { const h = hubC(s), sh = shrC(s), u = j / nh, xx = lerp(h[0], sh[0], u), rr = lerp(h[1], sh[1], u), th = wrap * Math.pow(s, 1.7); pos.push(xx, -rr * Math.sin(th), rr * Math.cos(th)); } }
    for (let i = 0; i < ns; i++) for (let j = 0; j < nh; j++) { const a = i * (nh + 1) + j, c = a + nh + 1; idx.push(a, c, a + 1, a + 1, c, c + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    const im = new THREE.InstancedMesh(g, M.titan, n), q = new THREE.Quaternion(), m4 = new THREE.Matrix4(), one = new THREE.Vector3(1, 1, 1), z = new THREE.Vector3(), ax = new THREE.Vector3(1, 0, 0);
    for (let k = 0; k < n; k++) { q.setFromAxisAngle(ax, (k + b * 0.5) / n * Math.PI * 2); m4.compose(z, q, one); im.setMatrixAt(k, m4); }
    im.castShadow = true; HP.add(im);
  }
  const hp = []; for (let i = 0; i <= 20; i++) hp.push(hubC(i / 20)); hp.unshift([-0.18 * RC, 0.01], [-0.1 * RC, rhi * 0.8]); hp.push([xi + 0.02, rex * 0.98], [xi + 0.06, 0.2 * RC]);
  const ih = new THREE.Mesh(lathe(hp, SMALL ? 40 : 64, true), M.titan); ih.castShadow = true; HP.add(ih);
  /* diffuser vanes, outer casing, combustor, nozzle guide vanes, turbine, exhaust cone */
  bladeRow(eng, xi - 0.06 * RC, rex * 1.06, rex * 1.32, 22, M.steel, { sh: 70, st: 70, ch: 0.1 * RC, ct: 0.1 * RC, ns: 2, cam: 0.1 });
  const xB0 = xi + 0.25 * RC, xB1 = xB0 + 1.4 * RC, xT = xB1 + 0.18 * RC, xN = xT + 0.55 * RC, rTi = 0.36 * RC, rTo = 0.62 * RC;
  const coreN = [[-0.6 * RC, 0.0, 0.52 * RC], [x0, rhi, rti], [x0 + 0.2 * RC, 0.5 * RC, 0.85 * RC], [xi, rex, rex * 1.1], [xB0, 0.98 * RC, 1.3 * RC], [xB1 - 0.2 * RC, 0.95 * RC, 1.3 * RC], [xB1, 0.6 * RC, 0.9 * RC], [xT, rTi, rTo], [xN, 0.18 * RC, 0.55 * RC]];
  const rAt = (x, j) => { if (x <= coreN[0][0]) return coreN[0][j]; for (let i = 1; i < coreN.length; i++) if (x <= coreN[i][0]) { const u = (x - coreN[i - 1][0]) / (coreN[i][0] - coreN[i - 1][0]); return lerp(coreN[i - 1][j], coreN[i][j], u); } return coreN[coreN.length - 1][j]; };
  buildCombustor(o, xB0 + 0.08 * RC, xB1 - 0.12 * RC, x => 0.98 * RC, x => 1.3 * RC);
  bladeRow(eng, xT - 0.07 * RC, rTi, rTo, 22, M.nickel, { sh: -60, st: -60, ch: 0.1 * RC, ct: 0.1 * RC, dir: -1, ns: 3, cam: 0.2 });
  bladeRow(HP, xT + 0.06 * RC, rTi, rTo - 0.004, 32, M.nickel, { sh: 55, st: 62, ch: 0.08 * RC, ct: 0.07 * RC, ns: 4, cam: 0.22 });
  surf(eng, [[xT - 0.2 * RC, 0.34 * RC], [xT + 0.15 * RC, 0.35 * RC], [xN, 0.15 * RC], [xN + 0.08 * RC, 0.01]], M.dark, { full: true });
  const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.07 * RC, 0.07 * RC, xT - xi, 16), M.steel); sh.rotation.z = Math.PI / 2; sh.position.x = (xT + xi) / 2; HP.add(sh);
  const shroud = []; for (let i = 0; i <= 16; i++) { const p = shrC(i / 16); shroud.push([p[0] - 0.008, p[1] + 0.008]); }
  const outer = [[-0.6 * RC, 0.56 * RC], [-0.3 * RC, 0.6 * RC], [x0, 0.62 * RC], [xi - 0.15 * RC, 1.42 * RC], [xB0, 1.4 * RC], [xB1, 1.38 * RC], [xT, 0.7 * RC], [xN, 0.62 * RC]];
  const inner = [[-0.6 * RC, 0.52 * RC], [x0 - 0.02, 0.51 * RC], ...shroud.slice(1, 15), [xi - 0.02, rex * 1.06], [xi + 0.05 * RC, 1.34 * RC], [xB0, 1.36 * RC], [xB1, 1.34 * RC], [xT, rTo + 0.006], [xN, 0.57 * RC]];
  shell(eng, outer, inner, M.casing, { bev: 0.004 });
  surf(eng, [[x0 - 0.6 * RC, 0.56 * RC], [x0 - 0.72 * RC, 0.66 * RC]], M.titan);                       /* bellmouth lip */
  o.rmax = 1.45 * RC; o.x0 = -0.75 * RC; o.x1 = xN + 0.08 * RC; o.xN = xN; o.r9 = 0.57 * RC; o.len = o.x1 - o.x0;
  o.cradles = [[x0 + 0.1, 0.62 * RC], [xT, 0.72 * RC]]; o.top = x => x < x0 ? 0.62 * RC : x < xT ? 1.42 * RC : 0.68 * RC;
  o.core = coreN.map((n, i) => [n[0], n[1], n[2], i < 1 ? 0 : i < 4 ? 2 : i < 6 ? 3 : i < 8 ? 5 : 6]);
  o.core.push([xN + 2.8 * 0.57 * RC, 0, 0.75 * RC, 7]);
  o.labels = [[0.15 * RC, 'Centrifugal compressor', '3'], [(xB0 + xB1) / 2, 'Combustor', '4'], [xT, 'Turbine', '5'], [xN, 'Nozzle', '9']];
}

/* annular combustor: liner with dilution holes, fuel nozzles in the dome, and the flame between the liners */
function buildCombustor(o, x0, x1, rh, rt) {
  const M = G.M, xm = (x0 + x1) / 2, ri = rh(x0 + 0.02) + 0.18 * (rt(x0 + 0.02) - rh(x0 + 0.02)), ro = rt(x0 + 0.02) - 0.16 * (rt(x0 + 0.02) - rh(x0 + 0.02)), ri1 = rh(x1) + 0.08 * (rt(x1) - rh(x1)), ro1 = rt(x1) - 0.08 * (rt(x1) - rh(x1)), rm = (ri + ro) / 2, hh = (ro - ri) / 2;
  const dome = []; for (let i = 0; i <= 12; i++) { const a = Math.PI * i / 12; dome.push([x0 + 0.02 + hh * 0.7 * (1 - Math.sin(a)), rm - hh * Math.cos(a)]); }
  const prof = [[x1, ri1], [lerp(x0, x1, 0.4), ri], ...dome, [lerp(x0, x1, 0.4), ro], [x1, ro1]];
  surf(o.eng, prof, M.liner, { noShadow: true });
  const flame = new THREE.Mesh(lathe([[x0 + hh * 0.5, rm], [lerp(x0, x1, 0.25), rm - hh * 0.55], [lerp(x0, x1, 0.65), (ri1 + ri) / 2 + 0.01], [x1, ri1 + 0.01], [x1, ro1 - 0.01], [lerp(x0, x1, 0.65), (ro1 + ro) / 2 - 0.01], [lerp(x0, x1, 0.25), rm + hh * 0.55], [x0 + hh * 0.5, rm + 0.001]], SMALL ? 48 : 80), G.flameMat);
  o.eng.add(flame); o.flames.push(flame);
  const nN = SMALL ? 12 : 20, fn = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.012, 0.016, 0.08, 8).rotateZ(Math.PI / 2), M.copper, nN), q = new THREE.Quaternion(), m4 = new THREE.Matrix4(), ax = new THREE.Vector3(1, 0, 0), one = new THREE.Vector3(1, 1, 1);
  for (let k = 0; k < nN; k++) { const a = k / nN * Math.PI * 2; q.setFromAxisAngle(ax, a); m4.compose(new THREE.Vector3(x0 - 0.01, -rm * Math.sin(a), rm * Math.cos(a)), q, one); fn.setMatrixAt(k, m4); }
  o.eng.add(fn); o.comb = { x: xm, r: rm };
}
function out9(o, xN, r9) {
  const M = G.M, RC = o.P.RC, n = [[xN - 0.5 * RC, r9 + 0.11], [xN, r9 + 0.012]], ni = [[xN - 0.5 * RC, r9 + 0.06], [xN, r9]];
  shell(o.eng, n, ni, M.hotCase, { bev: 0.003 });
}
/* typical gas speed in each zone, m/s, from the cycle */
function zoneV(R) { return [Math.max(R.V0, 140), 170, 150, 45, 260, 300, Math.max(R.V9, 200), Math.max(R.V9, 200), Math.max(R.V19, 150), Math.max(R.V19, 150), Math.max(R.V19, 150), 160]; }
function zoneT(R) { return [R.Tt0, R.Tt13 || R.Tt2, R.Tt3, R.Tt4, (R.Tt4 + R.Tt5) / 2, R.Tt5, R.Tt9, Math.max(R.T0, R.T9 * 0.6 + R.T0 * 0.4), R.Tt13 || R.Tt2, R.Tt13 || R.Tt2, R.T0 * 0.5 + (R.T19 || R.T0) * 0.5, R.Tt7]; }

/* ---------- particles: gas carried along the two flow paths ---------- */
function initParticles() {
  const N = RM ? 0 : (SMALL ? 1100 : 2600), pos = new Float32Array(N * 3), col = new Float32Array(N * 3), alp = new Float32Array(N), size = new Float32Array(N);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('alpha', new THREE.BufferAttribute(alp, 1)); g.setAttribute('size', new THREE.BufferAttribute(size, 1));
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { px: { value: 1 } },
    vertexShader: 'attribute vec3 color; attribute float alpha; attribute float size; uniform float px; varying vec3 vC; varying float vA; void main(){ vC = color; vA = alpha; vec4 mv = modelViewMatrix * vec4(position,1.0); gl_PointSize = size * px * 34.0 / -mv.z; gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'varying vec3 vC; varying float vA; void main(){ vec2 d = gl_PointCoord - 0.5; float r = dot(d,d); if(r > 0.25) discard; float a = smoothstep(0.25, 0.0, r) * vA; gl_FragColor = vec4(vC * a, a); }' });
  const pts = new THREE.Points(g, mat); pts.frustumCulled = false;
  const S = { N, pos, col, alp, size, path: new Uint8Array(N), s: new Float32Array(N), f: new Float32Array(N), th: new Float32Array(N), g, pts, mat };
  return S;
}
function pathOf(nodes) {                                                   /* arc length along the mid-line of a flow path */
  const L = [0]; for (let i = 1; i < nodes.length; i++) { const a = nodes[i - 1], b = nodes[i]; L.push(L[i - 1] + Math.hypot(b[0] - a[0], (b[1] + b[2]) / 2 - (a[1] + a[2]) / 2)); }
  return { n: nodes, L, total: L[L.length - 1] };
}
function seed(S, k, fresh) {
  const E = G.E, by = E.byp.total > 0 && Math.random() < E.share; S.path[k] = by ? 1 : 0;
  const p = by ? E.byp : E.core; S.s[k] = fresh ? Math.random() * p.total * 0.92 : Math.random() * 0.04 * p.total;
  S.f[k] = 0.08 + Math.random() * 0.84; S.th[k] = Math.random() * Math.PI * 2; S.size[k] = 0.6 + Math.random() * 0.8;
}
function stepParticles(dt) {
  const S = G.S, E = G.E; if (!S.N || !E) return;
  const V = E.V, T = E.T, vk = 0.0021 * E.scale;
  for (let k = 0; k < S.N; k++) {
    const p = S.path[k] ? E.byp : E.core; if (!p.total) { seed(S, k, true); continue; }
    let i = 1; while (i < p.L.length - 1 && S.s[k] > p.L[i]) i++;
    const a = p.n[i - 1], b = p.n[i], u = clamp((S.s[k] - p.L[i - 1]) / Math.max(1e-6, p.L[i] - p.L[i - 1]), 0, 1);
    const v = lerp(V[a[3]], V[b[3]], u), x = lerp(a[0], b[0], u), rh = lerp(a[1], b[1], u), rt = lerp(a[2], b[2], u), r = rh + (rt - rh) * S.f[k];
    S.s[k] += v * vk * dt;
    if (S.s[k] >= p.total) { seed(S, k, false); continue; }
    const c = tcol(lerp(T[a[3]], T[b[3]], u)), out = b[3] === 7 || b[3] === 10, fade = out ? 1 - u : 1;
    S.pos[k * 3] = x; S.pos[k * 3 + 1] = -r * Math.sin(S.th[k]); S.pos[k * 3 + 2] = r * Math.cos(S.th[k]);
    S.col[k * 3] = c[0]; S.col[k * 3 + 1] = c[1]; S.col[k * 3 + 2] = c[2]; S.alp[k] = (S.path[k] ? 0.42 : 0.7) * fade;
  }
  S.g.attributes.position.needsUpdate = S.g.attributes.color.needsUpdate = S.g.attributes.alpha.needsUpdate = true; S.g.attributes.size.needsUpdate = true;
}

/* ---------- exhaust plume: additive shells, brighter and longer with reheat ---------- */
function plumeMat() {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uPow: { value: 0 }, uTime: { value: 0 }, c0: { value: new THREE.Color() }, c1: { value: new THREE.Color() } },
    vertexShader: 'varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
    fragmentShader: `uniform float uPow; uniform float uTime; uniform vec3 c0; uniform vec3 c1; varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      void main(){ float x = vUv.y; float face = pow(abs(dot(normalize(vN), normalize(vV))), 1.4);
        float fl = 0.85 + 0.15 * sin(uTime * 41.0 + x * 31.0) * sin(uTime * 19.0 - x * 9.0);
        float a = (1.0 - smoothstep(0.05, 1.0, x)) * face * fl * uPow; vec3 col = mix(c0, c1, smoothstep(0.0, 0.8, x)); gl_FragColor = vec4(col * a, a); }` });
}
function setPlume(o, R) {
  const P = G.Pl, r9 = o.r9, ab = !!R.ab, hot = clamp((R.Tt9 - 700) / 1300, 0, 1), pw = ab ? 1 : hot * 0.35;
  const L = ab ? 7 * r9 + R.V9 / 220 * r9 : (2.2 + R.V9 / 400) * r9;
  const sh = (len, r0, r1, k) => { const pts = []; for (let i = 0; i <= 24; i++) { const u = i / 24; pts.push(new THREE.Vector2(lerp(r0, r1, Math.pow(u, 0.8)) * (1 - 0.15 * Math.sin(u * Math.PI)), u * len)); } const g = new THREE.LatheGeometry(pts, 48); g.rotateZ(-Math.PI / 2); return g; };
  P.outer.geometry.dispose(); P.inner.geometry.dispose(); P.outer.geometry = sh(L, r9 * 0.98, r9 * 1.5); P.inner.geometry = sh(L * 0.62, r9 * 0.7, r9 * 0.2);
  P.outer.position.x = P.inner.position.x = o.xN + 0.003;
  const c9 = tcol(R.Tt9);
  if (ab) { P.outerM.uniforms.c0.value.setRGB(1, 0.7, 0.35); P.outerM.uniforms.c1.value.setRGB(1, 0.3, 0.08); P.innerM.uniforms.c0.value.setRGB(1, 0.95, 0.85); P.innerM.uniforms.c1.value.setRGB(1, 0.62, 0.3); }
  else { P.outerM.uniforms.c0.value.setRGB(c9[0], c9[1] * 0.8, c9[2] * 0.6); P.outerM.uniforms.c1.value.setRGB(c9[0] * 0.6, c9[1] * 0.4, c9[2] * 0.3); P.innerM.uniforms.c0.value.setRGB(c9[0], c9[1], c9[2]); P.innerM.uniforms.c1.value.setRGB(c9[0], c9[1] * 0.7, c9[2] * 0.5); }
  P.outerM.uniforms.uPow.value = pw * (ab ? 1.5 : 1); P.innerM.uniforms.uPow.value = pw * (ab ? 2.0 : 0.8);
  /* shock diamonds when the jet leaves supersonic or under-expanded */
  const under = R.P9 / R.P0, show = ab && (R.M9 > 1.05 || under > 1.4);
  const sp = r9 * clamp(R.M9 > 1 ? 1.2 * Math.sqrt(R.M9 * R.M9 - 1) + 0.6 : 1.3, 1.2, 2.6);
  P.dia.forEach((d, i) => { d.position.set(o.xN + sp * (i + 0.7), 0, 0); d.scale.set(r9 * 0.55, r9 * 0.42 * (1 - i * 0.1), r9 * 0.42 * (1 - i * 0.1)); d.material.uniforms.op.value = show ? 0.9 * (1 - i / 5) : 0; d.visible = show; });
  G.glow.position.set(o.xN + r9 * 2.5, 0, 0); G.glow.intensity = ab ? 14 : 0;
}

/* ---------- labels: component names and station temperatures over the engine ---------- */
function makeLabels(o, R) {
  const box = $('lb3'); box.innerHTML = '';
  const T = { '13': R.Tt13, '3': R.Tt3, '4': R.Tt4, '5': R.Tt5, '7': R.Tt7, '9': R.Tt9 };
  const SH = { 'HP compressor': 'HPC', 'HP turbine': 'HPT', 'LP turbine': 'LPT', 'Core nozzle': 'Nozzle', 'Centrifugal compressor': 'Compressor', 'Con-di nozzle': 'Nozzle' }, narrow = (G.W || 800) < 700;
  o.labelEls = o.labels.map(([x, name, st], i) => { if (narrow && SH[name]) name = SH[name]; const d = document.createElement('div'); d.className = 'l'; d.innerHTML = `<span><b>${name}</b>${st && T[st] ? `<i>station ${st}, ${Math.round(T[st])} K</i>` : ''}</span>`; box.appendChild(d); return { d, x, h: i % 2 }; });
}
const V3 = new THREE.Vector3();
function placeLabels() {
  const o = G.E && G.E.o; if (!o || !o.labelEls || !G.cv.clientWidth) return; const w = G.cv.clientWidth, h = G.cv.clientHeight, cr = G.cv.getBoundingClientRect();
  const hud = document.querySelector('.hud'), hr = hud && getComputedStyle(hud).position === 'absolute' ? hud.getBoundingClientRect() : null;
  const box = hr ? { l: hr.left - cr.left - 8, r: hr.right - cr.left + 8, b: hr.bottom - cr.top + 6 } : null, gap = w < 700 ? 24 : 40, th = w < 700 ? 20 : 40;
  const proj = (x, y, z) => { V3.set(x, y, z).project(G.camera); return { ok: V3.z < 1 && Math.abs(V3.x) < 1.05 && Math.abs(V3.y) < 1.05, x: (V3.x + 1) / 2 * w, y: (1 - V3.y) / 2 * h }; };
  const shown = [];
  o.labelEls.forEach(L => { const p = proj(L.x, o.top(L.x) + 0.02, 0); L.d.style.display = p.ok ? '' : 'none'; if (p.ok) { L.sx = p.x; L.sy = p.y; L.w = L.d.offsetWidth || 90; shown.push(L); } });
  shown.sort((a, b) => a.sx - b.sx);
  const base = Math.min(...shown.map(L => L.sy)), up = w < 700 ? [-1e9, -1e9, -1e9, -1e9] : [-1e9, -1e9, -1e9], dn = [-1e9, -1e9], low = [];
  shown.forEach(L => {
    let r = up.findIndex(v => L.sx - L.w / 2 > v + 10); if (r < 0) r = up.indexOf(Math.min(...up));
    const pad = L.sy - base + 12 + r * gap, top = L.sy - pad - th;
    if (box && top < box.b && L.sx + L.w / 2 > box.l && L.sx - L.w / 2 < box.r) { low.push(L); return; }
    up[r] = L.sx + L.w / 2; L.d.classList.remove('lo'); L.d.style.left = L.sx + 'px'; L.d.style.top = L.sy + 'px'; L.d.style.paddingBottom = pad + 'px'; L.d.style.paddingTop = '0';
  });
  /* labels that would sit under the readouts go below the engine, on its near lower side */
  const lowY = low.map(L => { const r = o.top(L.x) * 0.98; const p = proj(L.x, -r * 0.6, r * 0.8); L.lx = p.x; L.ly = p.y; return p.y; }), bot = Math.max(...lowY, 0);
  low.forEach(L => { let r = dn.findIndex(v => L.lx - L.w / 2 > v + 10); if (r < 0) r = 0; dn[r] = L.lx + L.w / 2;
    L.d.classList.add('lo'); L.d.style.left = L.lx + 'px'; L.d.style.top = L.ly + 'px'; L.d.style.paddingBottom = '0'; L.d.style.paddingTop = (bot - L.ly + 12 + r * gap) + 'px'; });
}

/* ---------- scene ---------- */
function init() {
  const cv = $('e3'); let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true }); } catch (e) { return false; }
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, SMALL ? 1.5 : 2)); renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(), pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.9;
  const bg = canvasTex(4, 256, (x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#282B30'); g.addColorStop(0.55, '#1C1E22'); g.addColorStop(1, '#101113'); x.fillStyle = g; x.fillRect(0, 0, w, h); });
  scene.background = bg; scene.fog = new THREE.Fog(0x18191C, 14, 40);
  const camera = new THREE.PerspectiveCamera(32, 2, 0.02, 200), controls = new OrbitControls(camera, cv); controls.enableDamping = true; controls.maxPolarAngle = Math.PI * 0.53; controls.enablePan = false;
  cv.addEventListener('wheel', e => { if (!e.ctrlKey && !e.metaKey) e.stopImmediatePropagation(); }, { capture: true });
  scene.add(new THREE.HemisphereLight(0xC4D4E8, 0x1A1712, 0.55));
  const key = new THREE.DirectionalLight(0xFFF3E2, 2.2); key.position.set(-4, 7, 6); key.castShadow = true; key.shadow.mapSize.set(SMALL ? 1024 : 2048, SMALL ? 1024 : 2048); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02; scene.add(key, key.target);
  const rim = new THREE.DirectionalLight(0x7FB2FF, 1.1); rim.position.set(6, 3, -6); scene.add(rim);
  const fill = new THREE.DirectionalLight(0xFFFFFF, 0.35); fill.position.set(2, -1, 7); scene.add(fill);
  /* studio floor that fades into the background */
  const ft = canvasTex(512, 512, (x, w, h) => { const g = x.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); g.addColorStop(0, '#393D44'); g.addColorStop(0.12, '#292D31'); g.addColorStop(0.4, '#1A1C1F'); g.addColorStop(1, '#18191C'); x.fillStyle = g; x.fillRect(0, 0, w, h); x.strokeStyle = 'rgba(160,190,230,.05)'; x.lineWidth = 1; for (let i = 0; i <= w; i += 4) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, h); x.stroke(); x.beginPath(); x.moveTo(0, i); x.lineTo(w, i); x.stroke(); } });
  const floor = new THREE.Mesh(new THREE.CircleGeometry(60, 64), new THREE.MeshStandardMaterial({ map: ft, roughness: 0.62, metalness: 0.2 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const flameMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uPow: { value: 0 }, uTime: { value: 0 } },
    vertexShader: 'varying vec2 vUv; varying vec3 vP; void main(){ vUv = uv; vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `uniform float uPow; uniform float uTime; varying vec2 vUv; varying vec3 vP;
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
      void main(){ float ang = atan(vP.y, vP.z); float q = n(vec2(ang * 9.0, vP.x * 14.0 - uTime * 6.0)) * 0.6 + n(vec2(ang * 23.0, vP.x * 30.0 - uTime * 11.0)) * 0.4;
        float a = uPow * (0.35 + 0.75 * q) * (1.0 - smoothstep(0.55, 1.0, vUv.y) * 0.5); vec3 c = mix(vec3(1.0, 0.42, 0.1), vec3(1.0, 0.9, 0.6), q * q); gl_FragColor = vec4(c * a, a); }` });
  const comb = new THREE.PointLight(0xFF7A2E, 0, 1.6, 2); scene.add(comb);
  const glow = new THREE.PointLight(0xFF8A3D, 0, 8, 2); scene.add(glow);
  const Pl = { outerM: plumeMat(), innerM: plumeMat(), dia: [] }; Pl.outer = new THREE.Mesh(new THREE.BufferGeometry(), Pl.outerM); Pl.inner = new THREE.Mesh(new THREE.BufferGeometry(), Pl.innerM); scene.add(Pl.outer, Pl.inner);
  for (let i = 0; i < 5; i++) { const d = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { op: { value: 0 } }, vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }', fragmentShader: 'uniform float op; varying vec3 vN; varying vec3 vV; void main(){ float f = pow(max(dot(normalize(vN), normalize(vV)), 0.0), 2.5) * op; gl_FragColor = vec4(vec3(1.0, 0.93, 0.78) * f, f); }' })); d.material.opacity = 0; Pl.dia.push(d); scene.add(d); }
  G = { renderer, scene, camera, controls, key, cv, M: null, flameMat, comb, glow, Pl, E: null, last: 0, t: 0, fitted: '' };
  G.M = makeMaterials(); G.S = initParticles(); scene.add(G.S.pts);
  new ResizeObserver(size).observe(cv.parentNode); size();
  new IntersectionObserver(e => { visible = e[0].isIntersecting; }).observe(cv);
  controls.addEventListener('change', placeLabels);
  requestAnimationFrame(loop);
  return true;
}
function size() { if (!G) return; const w = G.cv.parentNode.clientWidth, h = Math.round(w < 700 ? w * 0.8 : w / 2.36); if (!w) return; G.W = w; G.H = h; G.cv.style.height = h + 'px'; G.renderer.setSize(w, h, false); G.camera.aspect = w / h; G.camera.updateProjectionMatrix(); setPx(); if (G.E) fit(G.E.o, true); }
function setPx() { G.S.mat.uniforms.px.value = (G.H || 400) / 400 * Math.min(devicePixelRatio || 1, 2) * (G.E ? clamp(G.E.o.len / 5, 0.3, 1.4) : 1); }
function fit(o, keepDir) {
  const cam = G.camera, W = G.W, H = G.H; if (!W || !H) return; const wide = W >= 700, ext = o.P.ab ? 4.5 * o.r9 : o.r9 * 0.8;
  if (!isFinite(cam.position.x)) keepDir = false;
  const dir = keepDir && G.fitted ? cam.position.clone().sub(G.controls.target).normalize() : new THREE.Vector3(-0.36, 0.34, 1).normalize();
  const tgt = new THREE.Vector3((o.x0 + o.x1 + ext) / 2, 0, 0), corners = [];
  [o.x0, o.x1 + ext].forEach(x => [-o.rmax, o.rmax].forEach(y => [-o.rmax, o.rmax].forEach(z => corners.push(new THREE.Vector3(x, y, z)))));
  corners.push(new THREE.Vector3(tgt.x, o.floor, 0));
  cam.clearViewOffset(); let dist = o.len * 1.6;
  for (let it = 0; it < 4; it++) {
    cam.position.copy(tgt).add(dir.clone().multiplyScalar(dist)); cam.lookAt(tgt); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
    let x0 = 9, x1 = -9, y0 = 9, y1 = -9; corners.forEach(c => { const p = c.clone().project(cam); x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); });
    const s = Math.max((x1 - x0) / (wide ? 1.62 : 1.72), (y1 - y0) / (wide ? 1.42 : 1.4)); dist *= s;
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, th = Math.tan(cam.fov * Math.PI / 360), right = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 0), up = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 1);
    tgt.add(right.multiplyScalar(cx * dist * th * cam.aspect)).add(up.multiplyScalar(cy * dist * th));
  }
  G.controls.target.copy(tgt); cam.position.copy(tgt).add(dir.clone().multiplyScalar(dist));
  const w = W, h = H; cam.setViewOffset(w, h, wide ? -w * 0.05 : 0, -h * (wide ? 0.13 : 0.17), w, h);
  G.controls.minDistance = dist * 0.3; G.controls.maxDistance = dist * 2.2; G.controls.update();
  G.scene.fog.near = dist * 1.1; G.scene.fog.far = dist * 3.2;
  const ks = Math.max(o.len, 2) * 1.2; G.key.position.set(tgt.x - ks * 0.4, ks * 1.1, ks * 0.9); G.key.target.position.set(tgt.x, 0, 0); const c = G.key.shadow.camera; c.left = -ks; c.right = ks; c.top = ks; c.bottom = -ks; c.near = 0.1; c.far = ks * 5; c.updateProjectionMatrix();
  G.fitted = 'y'; placeLabels();
}

/* rebuild the engine when its shape changes; otherwise only colours, speeds and flame */
function update() {
  const J = window.JetView; if (!J || !G) return; const I = J.I, R = J.R;
  if (!J.ok || !R) { if (G.E) { G.E.power = 0.15; } return; }
  const P = plan(I, R), k = [P.fan ? 'f' : P.micro ? 'm' : 'j', P.fan ? Math.round(P.Rf * 20) : 0, P.nF, P.nL, P.nH, P.nHT, P.nLT, P.ab ? 1 : 0, P.cd ? 1 : 0, Math.round(P.r98 * 10)].join(',');
  const now = performance.now();
  if (k !== key) { if (now - lastBuild < 140) { pendingKey = k; clearTimeout(update.t); update.t = setTimeout(update, 160); return; } key = k; lastBuild = now; rebuild(I, R); }
  const E = G.E; E.V = zoneV(R); E.T = zoneT(R); E.share = R.alpha > 0 ? clamp(R.alpha / (1 + R.alpha) * 0.85, 0.2, 0.85) : 0; E.power = 1;
  const heat = clamp((R.Tt4 - 900) / 1100, 0, 1);
  G.M.nickel.emissiveIntensity = 0.03 + heat * 0.4; G.M.nickel2.emissiveIntensity = heat * 0.06; G.M.liner.emissiveIntensity = 0.4 + heat * 1.6; G.flameMat.uniforms.uPow.value = 0.25 + heat * 0.9;
  G.comb.intensity = 0.6 + heat * 2.2; if (E.o.comb) G.comb.position.set(E.o.comb.x, E.o.comb.r * 0.5, E.o.comb.r * 0.5);
  setPlume(E.o, R); makeLabels(E.o, R); placeLabels();
  E.spin = clamp(0.5 + R.F / Math.max(1, I.mdot) / 900, 0.6, 1.6);
}
function rebuild(I, R) {
  const sc = G.scene;
  if (G.E) { sc.remove(G.E.o.eng); G.E.o.eng.traverse(m => { if (m.geometry) m.geometry.dispose(); }); }
  const o = build(I, R); o.eng.position.y = 0; sc.add(o.eng);
  /* floor sits under the stand */
  sc.children.find(c => c.geometry && c.geometry.type === 'CircleGeometry').position.y = o.floor;
  G.E = { o, core: pathOf(o.core), byp: pathOf(o.byp), V: zoneV(R), T: zoneT(R), share: 0, spin: 1, power: 1, scale: o.len / 5 };
  for (let k = 0; k < G.S.N; k++) seed(G.S, k, true);
  setPx();
  fit(o, !!G.fitted && G.lastType === o.P.fan + '' + o.P.micro); G.lastType = o.P.fan + '' + o.P.micro;
}
function loop(ts) {
  requestAnimationFrame(loop);
  if (!G || !visible || !$('stage').classList.contains('v3') || document.hidden) { G && (G.last = ts); return; }
  const dt = Math.min(0.05, (ts - G.last) / 1000 || 0.016); G.last = ts; G.t += dt;
  const E = G.E;
  if (E && !RM) { const w = 3.2 * E.spin * E.power; E.o.LP.rotation.x -= w * dt; E.o.HP.rotation.x -= w * 1.7 * dt; stepParticles(dt); }
  G.flameMat.uniforms.uTime.value = G.t; G.Pl.outerM.uniforms.uTime.value = G.Pl.innerM.uniforms.uTime.value = G.t;
  if (E && E.o.P.ab) G.glow.intensity = 12 + 3 * Math.sin(G.t * 30) * Math.sin(G.t * 17);
  G.controls.update(); G.renderer.render(G.scene, G.camera);
}
function start() {
  if (G) return; if (!init()) { const s = $('stage'); s.classList.remove('v3'); return; }
  update(); addEventListener('jet-change', update); addEventListener('jet-view', () => { size(); if (G.E) { fit(G.E.o, true); makeLabels(G.E.o, window.JetView.R); } placeLabels(); });
}
if (window.JetView) start(); else addEventListener('jet-change', start, { once: true });
