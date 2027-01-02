/*! (c) 2026 Vyadh Aerospace Private Limited. All rights reserved. Copying is not permitted: https://vyadhaerospace.online/terms.html */
import * as T from "./three.module.min.js?v=4d8e72af";
import { OrbitControls } from "./OrbitControls.js?v=d3108a6a";
import { RoomEnvironment } from "./RoomEnvironment.js?v=b5259152";
const still = matchMedia("(prefers-reduced-motion: reduce)").matches, phone = innerWidth < 760;
// colour, metalness, roughness, opacity
const M = { alu: [0xc3c9ce, .85, .38], alud: [0x8d969d, .8, .45], steel: [0x777f87, .9, .42], bolt: [0xa9adb0, .95, .3], paint: [0x2f6f8f, .25, .5], red: [0xe5685a, .2, .5], clear: [0x9fd3e6, 0, .08, .28], guard: [0xa9cfe0, 0, .1, .13], rubber: [0xe8a33d, 0, .75], dark: [0x30363d, .5, .6], wool: [0xd9c27a, 0, 1], ply: [0xc79d68, 0, .7], ply2: [0xd9b683, 0, .7], comb: [0xe2dccb, 0, .9], mesh: [0xaab2b8, .8, .5, .5], foot: [0x22272d, .1, .8] };
// name pattern, material, take-apart move: [x, outward in y, outward in z] in mm
const SETS = {
  sup: { file: "tabletop-mach3.bin", rules: [
    [/^Nozzle block/, "alu", [0, 0, 75], .95], [/^Second throat/, "alu", [0, 0, 75], .8], [/^Seal cord, (noz|dif|blo)/, "rubber", [0, 24, 75]], [/^Wedge model/, "red", [0, 0, 0]], [/^Wedge pin/, "bolt", [0, 40, 0]],
    [/^Side plate/, "alud", [0, 110, 0]], [/^Window O|cushion/, "rubber", [0, 150, 0]], [/^Window frame screw/, "bolt", [0, 255, 0]], [/^Window frame/, "steel", [0, 220, 0]], [/^Window$/, "clear", [0, 180, 0]],
    [/^Clamp bolt/, "bolt", [0, 230, 0]], [/^(Washer|Nut) M8/, "bolt", [0, 190, 0]], [/^Dowel/, "bolt", [0, 165, 0]], [/^Tap|^Plug/, "red", [0, 40, 40]],
    [/^Gasket, duct/, "rubber", [-60, 0, 0]], [/^Inlet end|^Counter|^Fixed foot|^Foot screw/, "steel", [-120, 0, 0]], [/^Gasket/, "rubber", [-170, 0, 0]], [/^Settling|^Pressure sensor|^Temperature|^Relief/, "paint", [-200, 0, 0]], [/^Perforated plate/, "bolt", [-260, 0, 0]], [/^Reducer/, "paint", [-300, 0, 0]], [/^Pressure reg/, "dark", [-360, 0, 0]], [/^Main valve/, "red", [-420, 0, 0]], [/^Bleed spool/, "paint", [-500, 0, 0]], [/^Pressure gauge|^Gauge|^Bleed/, "bolt", [-500, 0, 0]], [/^Guard switch|^Switch screw|^Key screw/, "red", [0, 330, 0]],
    [/M16/, "bolt", [-230, 0, 0]], [/^Clear guard/, "guard", [0, 330, 0]], [/^Muffler (lining)/, "wool", [330, 0, 0]], [/^Perforated liner/, "bolt", [250, 0, 0]], [/^Muffler back/, "dark", [480, 0, 0]], [/^Muffler/, "dark", [160, 0, 0]],
    [/^Duct saddle|^Hold|^Stud|^Pipe cradle/, "steel", [0, 0, -60]], [/^Rating/, "bolt", [0, 120, 0]], [/^Frame|^Corner|^Slot|^Bench/, "alud", [0, 0, -110]]],
    hide: /^Clear guard/, whole: [-40, 0, -10, 1230, [-.45, .4, 1]], close: [150, 0, 0, 380, [-.35, .3, 1]] },
  sub: { file: "tabletop-30ms.bin", rules: [
    [/^Inlet lip/, "ply2", [-330, 0, 0]], [/^Honeycomb core/, "comb", [-230, 0, 0]], [/^Screen mesh/, "mesh", [-130, 0, 0]], [/^Screen half|^Settling|^Flange, 500/, "ply", [-130, 0, 0]], [/^Contraction panel/, "ply2", [-60, 0, 0]], [/^Contraction rib/, "ply", [-60, 0, 0]], [/^Flange, 250/, "ply", [0, 0, 0]],
    [/^Test-section end/, "ply", [0, 0, 0]], [/^Test-section floor/, "ply2", [0, 0, -60]], [/^Test-section side/, "clear", [0, 120, 0]], [/^Test-section lid/, "clear", [0, 0, 170]], [/^Lid|^Latch|^Wing|^Pitot/, "bolt", [0, 0, 170]], [/^Window|^Bar screw|^Locating/, "bolt", [0, 120, 0]],
    [/^NACA/, "red", [0, 0, 0]], [/^Model rod/, "bolt", [0, 0, 0]], [/^Turntable plug/, "clear", [0, 200, 0]], [/^Turntable|^Rod coup|^Thumb|^Clamp bolt/, "dark", [0, 240, 0]],
    [/^Diffuser (mid|out)/, "ply", [110, 0, 0]], [/^Diffuser/, "ply2", [110, 0, 0]], [/^Square/, "bolt", [220, 0, 0]], [/^Flexible|^Sleeve/, "foot", [290, 0, 0]], [/^Fan rotor/, "red", [400, 0, 0]], [/^Flanged spigot/, "bolt", [350, 0, 0]], [/^Guard (bolt|nut)/, "bolt", [400, 0, 0]], [/^Fan guard/, "bolt", [400, 0, 0]], [/^Axial|^Fan|^Finger|^Strap|^Barrel|^Rubber/, "dark", [400, 0, 0]], [/^Bar end cap/, "foot", [0, 0, -120]], [/^Mains/, "red", [0, 60, -120]],
    [/^Levelling/, "foot", [0, 0, -120]], [/^Aluminium|^Corner|^Slot/, "alud", [0, 0, -120]], [/^Speed/, "dark", [0, 60, -120]], [/^Emergency/, "red", [0, 80, -60]], [/./, "bolt", [0, 0, 0]]],
    hide: /^$/, whole: [440, 0, -470, 1680, [-.34, .26, 1]], close: [190, 0, 0, 620, [-.35, .3, 1]] } };
const views = {};
async function load(u) {
  const r = await fetch(u); if (!r.ok) throw new Error(r.status);
  const b = await r.arrayBuffer(), n = new DataView(b).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n)));
  let p = 4 + n; const al = x => x + 3 & ~3;
  for (const h of H) { const q = new Uint16Array(b, p, h.v * 3); p = al(p + h.v * 6); const I = h.w === 2 ? new Uint16Array(b, p, h.t * 3) : new Uint32Array(b, p, h.t * 3); p = al(p + h.t * 3 * h.w);
    const P = new Float32Array(h.v * 3); for (let i = 0; i < q.length; i++) P[i] = h.o[i % 3] + q[i] * h.s;
    const g = new T.BufferGeometry; g.setAttribute("position", new T.BufferAttribute(P, 3)); g.setIndex(new T.BufferAttribute(I, 1)); g.computeVertexNormals(); g.computeBoundingBox(); g.computeBoundingSphere(); h.g = g }
  return H }
function make(id, k) {
  const S = SETS[k], box = document.getElementById(id), cv = box.querySelector("canvas"), lab = box.querySelector(".v3n"), R = new T.WebGLRenderer({ canvas: cv, antialias: true, alpha: true });
  R.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); R.localClippingEnabled = true; R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = .95;
  const sc = new T.Scene, pm = new T.PMREMGenerator(R); sc.environment = pm.fromScene(new RoomEnvironment, .04).texture; sc.environmentIntensity = .62;
  const key = new T.DirectionalLight(0xfff1dc, 2.1); key.position.set(-700, 1500, 1200); sc.add(key); const fl = new T.DirectionalLight(0xa9c8ff, .5); fl.position.set(900, 300, -900); sc.add(fl);
  const cam = new T.PerspectiveCamera(28, 2, 10, 20000), ct = new OrbitControls(cam, cv); ct.enableDamping = !still; ct.dampingFactor = .09; ct.enableZoom = false; ct.minDistance = 250; ct.maxDistance = 9000; cv.style.touchAction = "pan-y";
  const root = new T.Group; root.rotation.x = -Math.PI / 2; sc.add(root); const clip = new T.Plane(new T.Vector3(0, 0, -1), 0), items = []; let want = 0, ap = 0, view = "whole", cut = false, go = null, hl = null, live = false, raf = 0;
  const poke = () => { if (!raf && live) raf = requestAnimationFrame(tick) }, mt = new T.Matrix4, ts = new T.Matrix4;
  function place() { for (const it of items) { it.h.m.forEach((m, i) => { mt.set(...m, 0, 0, 0, 1); const [dx, dy, dz] = it.mv, c = it.cen[i]; ts.makeTranslation(dx * ap, (Math.abs(c[1]) < 1 ? 0 : Math.sign(c[1])) * dy * ap, (dz < 0 ? 1 : Math.abs(c[2]) < 1 ? 0 : Math.sign(c[2])) * dz * ap); mt.premultiply(ts); it.ms.forEach(o => o.setMatrixAt(i, mt)) }); it.ms.forEach(o => { o.instanceMatrix.needsUpdate = true; o.boundingSphere = null }) } }
  function cams(v) { const [x, y, z, r, d] = S[v], a = cam.aspect, f = Math.tan(cam.fov * Math.PI / 360), t = new T.Vector3(x, z, -y), D = r / (f * Math.min(a, 2.4)) * (1 + (v === "whole" ? .42 : .9) * want), n = new T.Vector3(...d).normalize(); return { t, p: t.clone().addScaledVector(n, D) } }
  function fly(v, now) { const g = cams(v); if (now || still) { ct.target.copy(g.t); cam.position.copy(g.p); go = null } else go = { a: ct.target.clone(), b: cam.position.clone(), ...g, s: performance.now() }; poke() }
  function look() { for (const it of items) { it.ms[0].visible = !(S.hide.test(it.h.n) && (view === "close" || cut)); it.ms[1].visible = cut && !it.cl && it.ms[0].visible; it.mat.clippingPlanes = cut ? [clip] : null; it.mat.needsUpdate = true } poke() }
  function size() { const w = box.clientWidth, h = Math.round(Math.min(560, Math.max(300, w * (w < 700 ? .78 : .5)))); if (!w) return; cv.style.height = h + "px"; R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); fly(view, true) }
  function tick(t) { raf = 0; let more = ct.update(); if (Math.abs(want - ap) > .002) { ap = still ? want : ap + (want - ap) * .12; place(); more = true } else if (ap !== want) { ap = want; place() }
    if (go) { const u = Math.min(1, (t - go.s) / 700), e = 1 - (1 - u) ** 3; ct.target.lerpVectors(go.a, go.t, e); cam.position.lerpVectors(go.b, go.p, e); if (u >= 1) go = null; more = true }
    R.render(sc, cam); if (more) poke() }
  ct.addEventListener("change", poke); ct.addEventListener("start", () => { go = null });
  const ray = new T.Raycaster, pt = new T.Vector2; let down = null;
  function pick(e) { const b = cv.getBoundingClientRect(); pt.set((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2); ray.setFromCamera(pt, cam); let hit = null;
    for (const h of ray.intersectObjects(items.filter(i => i.ms[0].visible).map(i => i.ms[0]), false)) { if (cut && h.point.z > .01) continue; const it = h.object.userData; if (it.cl && hit === null) { hit = it; continue } if (it.cl) continue; if (!hit || hit.cl) hit = it; break }
    if (hit !== hl) { if (hl) hl.mat.emissive.setHex(0); hl = hit; if (hl) hl.mat.emissive.setHex(hl.cl ? 0x1d3a44 : 0x3a2608); poke() } lab.textContent = hit ? hit.h.n + (hit.h.m.length > 1 ? " × " + hit.qty : "") : phone ? "Tap a part for its name. Drag to turn." : "Point at a part for its name. Drag to turn." }
  cv.addEventListener("pointermove", e => { if (e.pointerType === "mouse" && !e.buttons) pick(e) }); cv.addEventListener("pointerdown", e => down = [e.clientX, e.clientY]); cv.addEventListener("pointerup", e => { if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 6) pick(e) });
  cv.addEventListener("wheel", e => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); zoom(Math.exp(e.deltaY * .002)) }, { passive: false });
  const zoom = s => { const v = cam.position.clone().sub(ct.target).multiplyScalar(s), l = v.length(); if (l > 250 && l < 9000) { cam.position.copy(ct.target).add(v); go = null; poke() } };
  box.addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; const a = b.dataset.a;
    if (a === "whole" || a === "close") { view = a; box.querySelectorAll("[data-a=whole],[data-a=close]").forEach(x => x.setAttribute("aria-pressed", x === b)); look(); fly(view) }
    else if (a === "cut") { cut = !cut; b.setAttribute("aria-pressed", cut); look() }
    else if (a === "apart") { want = want ? 0 : 1; b.setAttribute("aria-pressed", !!want); fly(view) }
    else if (a === "in") zoom(.8); else if (a === "out") zoom(1.25) });
  const api = views[k] = { box, size, state: () => ({ n: items.length, view, cut, ap, want }), pick };
  load(S.file + (box.dataset.v ? "?v=" + box.dataset.v : "")).then(H => {
    const v = new T.Vector3, qty = {}; H.forEach(h => qty[h.n] = (qty[h.n] || 0) + h.m.length);
    for (const h of H) { const ru = S.rules.find(r => r[0].test(h.n)) || [0, "steel", [0, 0, 0]], [c, me, ro, op] = M[ru[1]], mat = new T.MeshStandardMaterial({ color: c, metalness: me, roughness: ro, transparent: !!op, opacity: op || 1, depthWrite: !op, side: op ? T.DoubleSide : T.FrontSide }), bk = new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(ru[3] || .62), side: T.BackSide, clippingPlanes: [clip], polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
      const ms = [mat, bk].map(m => { const o = new T.InstancedMesh(h.g, m, h.m.length); root.add(o); return o }), it = { h, mat, ms, mv: ru[2], cl: !!op, qty: qty[h.n] }; ms[0].userData = it; ms[1].visible = false; if (op) ms[0].renderOrder = 2;
      h.g.boundingBox.getCenter(v); const C = v.clone(); it.cen = h.m.map(m => { mt.set(...m, 0, 0, 0, 1); const q = C.clone().applyMatrix4(mt); return [q.x, q.y, q.z] }); items.push(it) }
    place(); box.classList.add("on"); lab.textContent = phone ? "Tap a part for its name. Drag to turn." : "Point at a part for its name. Drag to turn."; size(); look() }).catch(() => { box.classList.add("off"); lab.textContent = "The 3D model could not load. Reload the page to try again." });
  new IntersectionObserver(e => { live = e[0].isIntersecting; poke() }).observe(cv); new ResizeObserver(() => { const w = box.clientWidth; if (w && w !== api.w) { api.w = w; size() } }).observe(box) }
const ok = (() => { try { return !!document.createElement("canvas").getContext("webgl2") } catch { return false } })();
document.querySelectorAll(".v3").forEach(b => { if (!ok) { b.classList.add("off"); b.querySelector(".v3n").textContent = "This browser cannot show 3D. The pictures and tables below hold the same design."; return }
  new IntersectionObserver((e, o) => { if (e[0].isIntersecting) { o.disconnect(); make(b.id, b.dataset.k) } }, { rootMargin: "400px" }).observe(b) });
window.TT3D = views;
