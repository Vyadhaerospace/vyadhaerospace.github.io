/* People for the VSA-1 scenes: seated passengers, cabin crew and ground crew, in the faceless "mannequin" style used in
   architectural renderings (real proportions, plain fabrics, no faces). Each figure is a few capsules merged into one
   geometry per material (clothes, trousers or skirt, skin, hair, shoes, accent), so a whole cabin draws as instances.
   Units are metres; a figure faces -z, with its origin on the seat reference point (seated) or between the feet. */
import * as THREE from './three.module.min.js?v=4d8e72af';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

/* merge geometries (position and normal only) into one non-indexed geometry */
export function merge(list) {
  const gs = list.map(g => (g.index ? g.toNonIndexed() : g));
  let n = 0; gs.forEach(g => (n += g.attributes.position.count));
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3); let o = 0;
  gs.forEach(g => { pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); o += g.attributes.position.count; });
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.computeBoundingSphere(); return out;
}
/* a limb: a capsule from a to b, with an elliptical section (sx across, sz front to back) */
function limb(a, b, r, sx = 1, sz = 1) {
  const d = b.clone().sub(a), len = d.length(), g = new THREE.CapsuleGeometry(r, Math.max(0.001, len), 5, 12);
  g.scale(sx, 1, sz); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()));
  const m = a.clone().add(b).multiplyScalar(0.5); g.translate(m.x, m.y, m.z); return g;
}
function ball(c, r, sx = 1, sy = 1, sz = 1) { const g = new THREE.SphereGeometry(r, 20, 14); g.scale(sx, sy, sz); g.translate(c.x, c.y, c.z); return g; }
function box(c, w, h, d, r = 0.02) { const g = new THREE.BoxGeometry(w, h, d, 2, 2, 2); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { /* soften the corners a little */ const x = p.getX(i), y = p.getY(i), z = p.getZ(i); p.setXYZ(i, x * (1 - r * (Math.abs(y) / h)), y, z * (1 - r * (Math.abs(y) / h))); } g.computeVertexNormals(); g.translate(c.x, c.y, c.z); return g; }
/* a head: skull, jaw, nose and ears, so it reads as a person rather than a ball */
function headGeo(c) {
  const p = [ball(c, 0.094, 0.88, 1.1, 1.06), ball(V(c.x, c.y - 0.042, c.z - 0.018), 0.064, 0.9, 0.8, 0.98),
    ball(V(c.x, c.y - 0.018, c.z - 0.094), 0.012, 0.85, 1.35, 1.0), ball(V(c.x - 0.084, c.y - 0.004, c.z + 0.008), 0.021, 0.45, 1.25, 0.8), ball(V(c.x + 0.084, c.y - 0.004, c.z + 0.008), 0.021, 0.45, 1.25, 0.8)];
  return merge(p);
}
/* the upper body: a lathed torso, wider at the chest than at the waist, flattened front to back */
function torso(base, h, lean = 0, fitted = false) {
  const pr = (fitted ? [[0.001, 0], [0.132, 0.02], [0.106, 0.13 * h / 0.42], [0.1, 0.19 * h / 0.42], [0.124, 0.29 * h / 0.42], [0.13, 0.34 * h / 0.42], [0.112, 0.41 * h / 0.42], [0.045, h], [0.001, h + 0.005]] : [[0.001, 0], [0.122, 0.02], [0.118, 0.12 * h / 0.42], [0.132, 0.24 * h / 0.42], [0.148, 0.33 * h / 0.42], [0.128, 0.4 * h / 0.42], [0.05, h], [0.001, h + 0.005]]).map(([r, y]) => new THREE.Vector2(r, y));
  const g = new THREE.LatheGeometry(pr, 24); g.scale(1.24, 1, 0.74); g.rotateX(lean); g.translate(base.x, base.y, base.z); g.computeVertexNormals(); return g;
}
/* hair: the top and back of the head, with the hairline above the forehead; long hair falls to the shoulders, a bun sits at the back */
function hair(c, r, style) {
  const parts = [], cap = new THREE.SphereGeometry(r * 1.0, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.55); cap.rotateX(0.55); cap.scale(0.95, 1.12, 1.1); cap.translate(c.x, c.y + 0.006, c.z + 0.004); parts.push(cap);
  if (style === 'long') parts.push(limb(V(c.x, c.y, c.z + 0.05), V(c.x, c.y - 0.17, c.z + 0.08), r * 0.78, 1.25, 0.55));
  if (style === 'bun') parts.push(ball(V(c.x, c.y + 0.02, c.z + 0.11), 0.05, 1, 0.9, 1));
  return merge(parts);
}

/* a passenger sitting back in a seat (the seat back's front face is near z = 0, the cushion top at 0.52 m) */
export function seated(style) {
  const sh = 0.19, head = V(0, 1.23, -0.085);
  const top = merge([torso(V(0, 0.58, -0.12), 0.44, -0.04), limb(V(-sh + 0.03, 0.99, -0.1), V(sh - 0.03, 0.99, -0.1), 0.062),
    limb(V(-sh, 0.98, -0.1), V(-0.215, 0.73, -0.18), 0.048), limb(V(sh, 0.98, -0.1), V(0.215, 0.73, -0.18), 0.048),
    limb(V(-0.215, 0.72, -0.19), V(-0.232, 0.695, -0.37), 0.041), limb(V(0.215, 0.72, -0.19), V(0.232, 0.695, -0.37), 0.041)]);
  const legs = merge([limb(V(-0.095, 0.58, -0.12), V(-0.1, 0.6, -0.5), 0.074), limb(V(0.095, 0.58, -0.12), V(0.1, 0.6, -0.5), 0.074),
    limb(V(-0.1, 0.57, -0.52), V(-0.1, 0.11, -0.58), 0.053), limb(V(0.1, 0.57, -0.52), V(0.1, 0.11, -0.58), 0.053)]);
  const skin = merge([limb(V(0, 1.03, -0.095), V(0, 1.14, -0.09), 0.043), headGeo(head),
    ball(V(-0.232, 0.692, -0.41), 0.04, 0.85, 0.6, 1.35), ball(V(0.232, 0.692, -0.41), 0.04, 0.85, 0.6, 1.35)]);
  const shoes = merge([box(V(-0.1, 0.045, -0.64), 0.1, 0.08, 0.25), box(V(0.1, 0.045, -0.64), 0.1, 0.08, 0.25)]);
  return { top, legs, skin, hair: hair(head, 0.1, style), shoes };
}

/* a person standing; arms: 'side' (at rest), 'push' (both hands forward at waist height, as behind a trolley) or
   'point' (one arm out, marshalling); dress: 'trousers' or 'skirt'. The cabin-crew cut ('crew') is slimmer and fitted:
   a tailored jacket, a pencil skirt, sheer stockings, low heels, a neat bun and a small pillbox hat with a band. */
export function standing({ arms = 'side', dress = 'trousers', hairStyle = 'short', h = 1.0, crew = false } = {}) {
  const head = V(0, 1.6, 0), hip = 0.92, ar = crew ? 0.04 : 0.047, fr = crew ? 0.034 : 0.04;
  const armL = arms === 'push' ? [V(-0.19, 1.37, 0), V(-0.23, 1.13, -0.14), V(-0.19, 1.0, -0.4)] : arms === 'point' ? [V(-0.2, 1.37, 0), V(-0.5, 1.38, -0.12), V(-0.78, 1.4, -0.2)] : [V(-0.2, 1.37, 0), V(-0.24, 1.1, 0.02), V(-0.25, 0.86, -0.02)];
  const armR = arms === 'push' ? [V(0.19, 1.37, 0), V(0.23, 1.13, -0.14), V(0.19, 1.0, -0.4)] : [V(0.2, 1.37, 0), V(0.24, 1.1, 0.02), V(0.25, 0.86, -0.02)];
  const top = [torso(V(0, crew ? 0.95 : 0.94, 0), crew ? 0.45 : 0.46, 0, crew), limb(V(-0.16, 1.37, 0), V(0.16, 1.37, 0), crew ? 0.052 : 0.06),
    limb(armL[0], armL[1], ar), limb(armL[1], armL[2], fr), limb(armR[0], armR[1], ar), limb(armR[1], armR[2], fr)];
  const skinParts = [limb(V(0, 1.4, 0), V(0, 1.52, 0), crew ? 0.037 : 0.043), headGeo(head), ball(armL[2], 0.038, 0.85, 1.2, 0.7), ball(armR[2], 0.038, 0.85, 1.2, 0.7)];
  let legs;
  if (dress === 'skirt') {
    /* pencil skirt to just below the knee; the legs below it are in sheer stockings (skin) */
    const sk = new THREE.CylinderGeometry(0.15, 0.125, 0.56, 28, 1, false); sk.scale(1.12, 1, 0.86); sk.translate(0, 0.69, 0); legs = merge([sk]);
    skinParts.push(limb(V(-0.07, 0.48, 0), V(-0.065, 0.11, 0.01), 0.043, 1, 1.05), limb(V(0.07, 0.48, 0), V(0.065, 0.11, 0.01), 0.043, 1, 1.05));
  } else legs = merge([limb(V(-0.095, hip, 0), V(-0.095, 0.09, 0), 0.068), limb(V(0.095, hip, 0), V(0.095, 0.09, 0), 0.068), limb(V(-0.12, hip + 0.02, 0), V(0.12, hip + 0.02, 0), 0.1, 1, 0.8)]);
  const skin = merge(skinParts);
  /* shoes: low court heels for the crew, flat shoes otherwise */
  const shoes = crew ? merge([box(V(-0.065, 0.035, -0.06), 0.075, 0.06, 0.22), box(V(0.065, 0.035, -0.06), 0.075, 0.06, 0.22), box(V(-0.065, 0.03, 0.05), 0.03, 0.06, 0.03), box(V(0.065, 0.03, 0.05), 0.03, 0.06, 0.03)])
    : merge([box(V(-0.095, 0.04, -0.05), 0.1, 0.08, 0.26), box(V(0.095, 0.04, -0.05), 0.1, 0.08, 0.26)]);
  const out = { top: merge(top), legs, skin, hair: hair(head, 0.1, hairStyle), shoes };
  if (crew) {
    /* a silk scarf knotted at the side of the neck, the hat band, and the pillbox hat itself, tilted forward a little */
    const knot = ball(V(0.055, 1.41, -0.06), 0.03, 1.1, 0.8, 0.7), ring = new THREE.TorusGeometry(0.052, 0.016, 8, 20); ring.rotateX(Math.PI / 2); ring.translate(0, 1.425, -0.005);
    const tail = limb(V(0.06, 1.4, -0.07), V(0.085, 1.33, -0.09), 0.016, 1.6, 0.5);
    const hatG = new THREE.CylinderGeometry(0.068, 0.072, 0.055, 28); hatG.rotateX(-0.22); hatG.translate(0.012, head.y + 0.108, head.z - 0.012);
    const band = new THREE.CylinderGeometry(0.0735, 0.0735, 0.014, 28, 1, true); band.rotateX(-0.22); band.translate(0.012, head.y + 0.088, head.z - 0.008);
    out.accent = merge([ring, knot, tail, band]); out.hat = merge([hatG]);
  }
  if (h !== 1) Object.values(out).forEach(g => g.scale(h, h, h));
  return out;
}

/* materials shared by every figure: matte fabric, skin, hair, shoes; colours come per instance */
export function peopleMaterials() {
  const m = (r, extra) => new THREE.MeshStandardMaterial(Object.assign({ roughness: r, metalness: 0 }, extra));
  return { top: m(0.86), legs: m(0.9), skin: m(0.55), hair: m(0.6), shoes: m(0.35), accent: m(0.45), hat: m(0.8) };
}
export const PALETTE = {
  skin: [0x8D5A3B, 0x9E6B4A, 0xB07A55, 0x7A4A2E, 0xC48E6A, 0x6B4028, 0xA87452, 0xD3A07E],
  hair: [0x16110E, 0x1E1714, 0x2A1E17, 0x3B2A1E, 0x5A5550, 0x8C8780, 0x111111],
  top: [0x3D424A, 0x6B7380, 0xC9C2B5, 0x7A2E35, 0x3F5A4B, 0xE8E4DC, 0x282B30, 0x8A6A4A, 0x4B5A78, 0xB5543A, 0xF0EDE6, 0x575E6B],
  legs: [0x23272E, 0x3A4250, 0x5A4E42, 0x363A40, 0x1C1F24, 0x6B6458],
  shoes: [0x1A1A1A, 0x3A2A20, 0x2A2A2E, 0xE6E2DA]
};
/* a seeded random, so every visitor sees the same cabin */
export function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
