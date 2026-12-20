/* Real people for the VSA-1 cabin: Microsoft Rocketbox avatars (MIT licence), posed and baked offline.
   Passengers are static seated meshes in a compact 16-bit format (px_*.bin) drawn as instances; the flight
   attendant is a skinned glTF so her legs can walk while she pushes the trolley. */
import * as THREE from './three.module.min.js?v=4d8e72af';
import { GLTFLoader } from './sstpp.js?v=b511e4c8';

const TL = new THREE.TextureLoader(), NOHAIR = new Set(['Male_Adult_11', 'Male_Adult_14', 'Business_Male_06']);   /* these three have no hair-card texture */
function tex(url, aniso) {
  return new Promise(ok => TL.load(url, t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso || 4; ok(t); }, undefined, () => ok(null)));
}
function mat(name, map) {
  const m = new THREE.MeshStandardMaterial({ map, roughness: name === 'head' ? 0.6 : 0.82, metalness: 0 });
  if (name === 'opacity') { m.alphaTest = 0.42; m.side = THREE.DoubleSide; m.roughness = 0.55; }
  return m;
}
/* px_*.bin: [u32 json length][json][16-bit positions and uvs within bounds, 8-bit normals, 16/32-bit indices] */
async function bin(url) {
  const ab = await (await fetch(url)).arrayBuffer(), jl = new DataView(ab).getUint32(0, true);
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(ab, 4, jl))), base = 4 + jl, out = {};
  for (const p of head.parts) {
    const qp = new Uint16Array(ab, base + p.p, p.nv * 3), qn = new Int8Array(ab, base + p.n, p.nv * 4), qu = new Uint16Array(ab, base + p.u, p.nv * 2);
    const P = new Float32Array(p.nv * 3), N = new Float32Array(p.nv * 3), U = new Float32Array(p.nv * 2), [u0, u1, v0, v1] = p.uv;
    for (let i = 0; i < p.nv; i++) {
      for (let k = 0; k < 3; k++) { P[i * 3 + k] = p.mn[k] + qp[i * 3 + k] / 65535 * p.sz[k]; N[i * 3 + k] = qn[i * 4 + k] / 127; }
      U[i * 2] = u0 + qu[i * 2] / 65535 * (u1 - u0); U[i * 2 + 1] = v0 + qu[i * 2 + 1] / 65535 * (v1 - v0);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2));
    g.setIndex(new THREE.BufferAttribute(p.i32 ? new Uint32Array(ab, base + p.i, p.ni) : new Uint16Array(ab, base + p.i, p.ni), 1));
    g.computeBoundingSphere(); out[p.name] = g;
  }
  return out;
}
export const PASSENGERS = ['Female_Adult_15', 'Male_Adult_02', 'Female_Adult_05', 'Business_Male_06', 'Female_Adult_02', 'Male_Adult_07',
  'Business_Female_01', 'Male_Adult_14', 'Female_Adult_09', 'Male_Adult_11', 'Female_Adult_14'];

/* seats: [{ id, m: Matrix4 }]; the seat frame has the floor at y = 0 and the person facing -z.
   Returns { [seatId]: { parts: { name: InstancedMesh }, i, m } } in the same shape as the figures it replaces. */
export async function passengers(scene, seats, types, pick) {
  const kinds = await Promise.all(types.map(async t => {
    const [geo, body, head, opacity] = await Promise.all([bin(`px_${t}_sit.bin`), tex(`px_${t}_body.webp`), tex(`px_${t}_head.webp`), NOHAIR.has(t) ? null : tex(`px_${t}_opacity.webp`)]);
    return { t, geo, maps: { body, head, opacity } };
  }));
  const by = kinds.map(() => []); seats.forEach((s, n) => by[pick(n, kinds.length)].push(s));
  const PAX = {};
  kinds.forEach((k, ki) => {
    const list = by[ki]; if (!list.length) return; const parts = {};
    for (const name in k.geo) {
      const im = new THREE.InstancedMesh(k.geo[name], mat(name, k.maps[name]), list.length);
      im.castShadow = false; im.receiveShadow = false; im.frustumCulled = false; parts[name] = im; scene.add(im);
    }
    list.forEach((s, i) => { for (const name in parts) parts[name].setMatrixAt(i, s.m); PAX[s.id] = { parts, i, m: s.m.clone() }; });
  });
  return PAX;
}
/* a standing figure baked with the feet at the origin, facing +z */
export async function standing(t) {
  const [geo, body, head, opacity] = await Promise.all([bin(`px_${t}_stand.bin`), tex(`px_${t}_body.webp`), tex(`px_${t}_head.webp`), tex(`px_${t}_opacity.webp`)]);
  const g = new THREE.Group(), maps = { body, head, opacity };
  for (const name in geo) g.add(new THREE.Mesh(geo[name], mat(name, maps[name])));
  return g;
}
/* the flight attendant: navy pinstripe suit, saffron silk scarf, pillbox hat. Faces +z, feet at the origin. */
export async function hostess() {
  const [gl, body, head, opacity] = await Promise.all([new GLTFLoader().loadAsync('crew_f.glb'), tex('crew_f_body.webp', 8), tex('crew_f_head.webp', 8), tex('crew_f_opacity.webp', 8)]);
  const root = gl.scene, maps = { crew_body: body, crew_head: head, crew_opacity: opacity }, bones = {};
  root.traverse(x => {
    if (x.isBone) bones[x.name] = x;
    if (x.isMesh) { x.frustumCulled = false; const k = maps[x.name];
      if (k) { const n = x.name.slice(5); x.material = mat(n, k); }
      else if (x.material && x.material.name === 'saffron') { x.material.roughness = 0.5; } }
  });
  /* walking: swing the thighs and knees about the body's side-to-side axis */
  const L = ['Bip01_L_Thigh', 'Bip01_R_Thigh', 'Bip01_L_Calf', 'Bip01_R_Calf'].map(n => bones[n]);
  const rest = L.map(b => b ? b.quaternion.clone() : null), q = new THREE.Quaternion(), pw = new THREE.Quaternion(), bw = new THREE.Quaternion();
  const side = new THREE.Vector3(1, 0, 0);
  function swing(i, ang) {
    const b = L[i]; if (!b) return; b.quaternion.copy(rest[i]); if (!ang) return;
    b.parent.updateWorldMatrix(true, false); b.parent.getWorldQuaternion(pw); b.updateWorldMatrix(false, false); b.getWorldQuaternion(bw);
    const ax = side.clone().applyQuaternion(root.getWorldQuaternion(new THREE.Quaternion()));
    q.setFromAxisAngle(ax, ang); b.quaternion.copy(pw.invert().multiply(q.multiply(bw)));
  }
  let ph = 0, amt = 0;
  function step(dt, moving) {
    amt += ((moving ? 1 : 0) - amt) * Math.min(1, dt * 6); if (amt < 0.002 && !moving) { amt = 0; }
    ph += dt * 6.2 * (0.4 + amt);
    const s = Math.sin(ph) * 0.42 * amt;
    swing(0, s); swing(1, -s); swing(2, Math.max(0, -Math.sin(ph - 0.9)) * 0.55 * amt); swing(3, Math.max(0, Math.sin(ph - 0.9)) * 0.55 * amt);
  }
  return { root, bones, step };
}
