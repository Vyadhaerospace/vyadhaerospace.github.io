/* Vyadh Drone Design Studio: real-time 3D drone (Three.js). Rebuilds from the sizing results; drag to rotate, scroll to zoom. */
import { makeStage, glowTexture, disposeGroup } from './lab3d.js?v=8f6210c3';
import { RoundedBoxGeometry } from './RoundedBoxGeometry.js?v=e8211bd7';
const cv = document.getElementById('d3');
try {
  const S = makeStage(cv, { cam: [1.6, 1.05, 2.1], fov: 32, groundY: 0, shadowSize: 2, autoRotateSpeed: 0.7, exposure: 1.1 });
  const { THREE, scene } = S;
  const M = {
    carbon: new THREE.MeshPhysicalMaterial({ color: 0x1a222c, roughness: 0.38, metalness: 0.2, clearcoat: 0.8, clearcoatRoughness: 0.25 }),
    shell: new THREE.MeshPhysicalMaterial({ color: 0x48525e, roughness: 0.42, metalness: 0.15, clearcoat: 0.7, clearcoatRoughness: 0.3 }),
    accent: new THREE.MeshStandardMaterial({ color: 0x2e8fe0, roughness: 0.35, metalness: 0.3 }),
    motor: new THREE.MeshStandardMaterial({ color: 0x9aa7b5, roughness: 0.25, metalness: 0.95 }),
    bell: new THREE.MeshStandardMaterial({ color: 0x2b3a4a, roughness: 0.3, metalness: 0.85 }),
    batt: new THREE.MeshStandardMaterial({ color: 0x24292f, roughness: 0.55, metalness: 0.15 }),
    label: new THREE.MeshStandardMaterial({ color: 0x8d99a6, roughness: 0.5, metalness: 0.4 }),
    strap: new THREE.MeshStandardMaterial({ color: 0x0b0f14, roughness: 0.9 }),
    blade: new THREE.MeshStandardMaterial({ color: 0x0d1117, roughness: 0.45, metalness: 0.1, side: THREE.DoubleSide }),
    bladeTip: new THREE.MeshStandardMaterial({ color: 0x5b6672, roughness: 0.5, side: THREE.DoubleSide }),
    disc: new THREE.MeshBasicMaterial({ color: 0xdfe8f2, transparent: true, opacity: 0.11, depthWrite: false, side: THREE.DoubleSide }),
    ring: new THREE.MeshBasicMaterial({ color: 0xdfe8f2, transparent: true, opacity: 0.1, depthWrite: false }),
    cargo: new THREE.MeshStandardMaterial({ color: 0xc98a4b, roughness: 0.85 }),
    tape: new THREE.MeshStandardMaterial({ color: 0xe8d8b8, roughness: 0.7 }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0x0a1320, roughness: 0.05, metalness: 0.2, clearcoat: 1 }),
    ledF: new THREE.MeshBasicMaterial({ color: 0x7de3c3 }), ledR: new THREE.MeshBasicMaterial({ color: 0xff5a4a })
  };
  const glow = glowTexture(THREE, 'rgba(255,255,255,1)', 'rgba(255,255,255,0)');
  const blur = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), r = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    r.addColorStop(0, 'rgba(255,255,255,0)'); r.addColorStop(0.18, 'rgba(255,255,255,.25)'); r.addColorStop(0.75, 'rgba(255,255,255,.55)'); r.addColorStop(0.95, 'rgba(255,255,255,.8)'); r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r; g.fillRect(0, 0, 256, 256); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  M.disc.map = blur; M.disc.needsUpdate = true;
  let drone = null, rotors = [], leds = [], wash = null, washData = null, cur = null, hover = 0.5;
  function bladeGeo(R, chord) {
    /* tapered, twisted blade from hub to tip */
    const seg = 14, pos = [], idx = [];
    for (let i = 0; i <= seg; i++) {
      const r = 0.12 * R + (R * 0.88) * i / seg, u = i / seg, c = chord * (1 - 0.55 * u) * (u < 0.15 ? 0.6 + u * 2.7 : 1), tw = (0.42 - 0.3 * u);
      const ca = Math.cos(tw), sa = Math.sin(tw);
      pos.push(r, -c / 2 * sa, -c / 2 * ca, r, c / 2 * sa, c / 2 * ca);
      if (i < seg) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
  }
  function build(I, R) {
    if (drone) { scene.remove(drone); disposeGroup(drone); }
    rotors = []; leds = [];
    drone = new THREE.Group(); scene.add(drone);
    const n = I.n, D = I.D * 0.0254, Rarm = Math.max(R.diag / 2000, D * 0.9), span = Rarm + D / 2;
    const bw = Math.max(0.05, Rarm * 0.36), bh = Math.max(0.022, Rarm * 0.1), armT = Math.max(0.012, D * 0.07);
    hover = Math.max(0.18, span * 0.55);
    /* body: lower carbon plate + shell canopy */
    const plate = new THREE.Mesh(new RoundedBoxGeometry(bw * 2, bh * 0.22, bw * 1.6, 3, bh * 0.08), M.carbon); drone.add(plate);
    const shell = new THREE.Mesh(new RoundedBoxGeometry(bw * 1.7, bh * 0.9, bw * 1.35, 5, bh * 0.4), M.shell); shell.position.y = bh * 0.55; drone.add(shell);
    const stripe = new THREE.Mesh(new RoundedBoxGeometry(bw * 1.72, bh * 0.12, bw * 1.37, 2, bh * 0.05), M.accent); stripe.position.y = bh * 0.3; drone.add(stripe);
    /* battery strapped on top */
    const bl = bw * 1.25 * Math.min(1.25, 0.7 + R.battFrac), bwid = bw * 0.62, bht = bh * Math.min(1.4, 0.55 + R.battFrac * 1.6);
    const batt = new THREE.Mesh(new RoundedBoxGeometry(bl, bht, bwid, 3, bht * 0.12), M.batt); batt.position.y = bh * 1.0 + bht / 2; drone.add(batt);
    const lab = new THREE.Mesh(new THREE.BoxGeometry(bl * 0.4, bht * 0.5, bwid * 1.005), M.label); lab.position.copy(batt.position); lab.position.x = -bl * 0.2; drone.add(lab);
    [-0.25, 0.25].forEach(f => { const s = new THREE.Mesh(new THREE.BoxGeometry(bl * 0.07, bht * 1.08, bwid * 1.08), M.strap); s.position.set(bl * f, batt.position.y, 0); drone.add(s); });
    /* front camera nose */
    const cam = new THREE.Mesh(new THREE.SphereGeometry(bh * 0.42, 24, 16), M.glass); cam.position.set(bw * 0.86, bh * 0.45, 0); drone.add(cam);
    /* arms, motors, rotors */
    for (let k = 0; k < n; k++) {
      const a = Math.PI * 2 * k / n + (n === 4 ? Math.PI / 4 : 0), x = Math.cos(a) * Rarm, z = Math.sin(a) * Rarm;
      const len = Rarm - bw * 0.45;
      const arm = new THREE.Mesh(new RoundedBoxGeometry(len, armT * 0.7, armT * 1.2, 2, armT * 0.2), M.carbon);
      arm.position.set(Math.cos(a) * (bw * 0.45 + len / 2), 0, Math.sin(a) * (bw * 0.45 + len / 2)); arm.rotation.y = -a; drone.add(arm);
      const mr = Math.max(0.011, D * 0.075), mh = mr * 1.3;
      const stator = new THREE.Mesh(new THREE.CylinderGeometry(mr * 1.08, mr * 1.08, mh * 0.35, 28), M.carbon); stator.position.set(x, armT * 0.35 + mh * 0.17, z); drone.add(stator);
      const bell = new THREE.Mesh(new THREE.CylinderGeometry(mr, mr, mh, 28, 1, false), M.bell); bell.position.set(x, armT * 0.35 + mh * 0.35 + mh / 2, z); drone.add(bell);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(mr * 0.35, mr * 0.45, mh * 0.35, 16), M.motor); cap.position.set(x, bell.position.y + mh * 0.6, z); drone.add(cap);
      /* landing leg under every other arm */
      if (k % (n / 2 >= 3 ? 2 : 1) === 0) {
        const legH = hover * 0.55; const leg = new THREE.Mesh(new THREE.CylinderGeometry(armT * 0.22, armT * 0.3, legH, 10), M.carbon);
        leg.position.set(Math.cos(a) * (bw * 0.45 + len * 0.55), -legH / 2, Math.sin(a) * (bw * 0.45 + len * 0.55)); drone.add(leg);
        const foot = new THREE.Mesh(new THREE.SphereGeometry(armT * 0.38, 12, 8), M.strap); foot.position.copy(leg.position); foot.position.y = -legH; drone.add(foot);
      }
      /* LED on motor arm end: front green, rear red */
      const led = new THREE.Mesh(new THREE.SphereGeometry(armT * 0.28, 10, 8), Math.cos(a) > 0 ? M.ledF : M.ledR);
      led.position.set(Math.cos(a) * (Rarm - mr * 1.4), -armT * 0.45, Math.sin(a) * (Rarm - mr * 1.4)); drone.add(led);
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: Math.cos(a) > 0 ? 0x7de3c3 : 0xff5a4a, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      sp.scale.setScalar(armT * 1.6); sp.position.copy(led.position); drone.add(sp); leds.push(sp);
      /* rotor */
      const rot = new THREE.Group(); rot.position.set(x, cap.position.y + mh * 0.2, z); drone.add(rot);
      const hub = new THREE.Group(); rot.add(hub);
      const bg = bladeGeo(D / 2, D * 0.11), dir = k % 2 ? 1 : -1;
      for (let b = 0; b < 2; b++) { const bm = new THREE.Mesh(bg, M.blade); bm.rotation.y = b * Math.PI; bm.scale.z = dir; bm.castShadow = true; hub.add(bm);
        const tip = new THREE.Mesh(new THREE.BoxGeometry(D * 0.05, D * 0.006, D * 0.05), M.bladeTip); tip.position.set(Math.cos(b * Math.PI) * D * 0.47, 0, -Math.sin(b * Math.PI) * D * 0.47); hub.add(tip); }
      const disc = new THREE.Mesh(new THREE.CircleGeometry(D / 2, 48), M.disc); disc.rotation.x = -Math.PI / 2; rot.add(disc);
      const ring = new THREE.Mesh(new THREE.RingGeometry(D / 2 * 0.985, D / 2, 64), M.ring); ring.rotation.x = -Math.PI / 2; rot.add(ring);
      rotors.push({ hub, dir, disc, x, z, y: rot.position.y });
    }
    /* payload: gimbal camera for small payloads, cargo box for heavy */
    if (I.payload > 0) {
      const frac = I.payload / (I.dry + I.payload);
      if (I.payload < 400) {
        const yoke = new THREE.Mesh(new THREE.TorusGeometry(bh * 0.6, bh * 0.08, 8, 24, Math.PI), M.carbon); yoke.position.set(bw * 0.55, -bh * 0.55, 0); yoke.rotation.z = Math.PI; drone.add(yoke);
        const g = new THREE.Mesh(new THREE.SphereGeometry(bh * 0.5, 24, 16), M.bell); g.position.set(bw * 0.55, -bh * 0.75, 0); drone.add(g);
        const lens = new THREE.Mesh(new THREE.CylinderGeometry(bh * 0.25, bh * 0.25, bh * 0.25, 20), M.glass); lens.rotation.z = Math.PI / 2; lens.position.set(bw * 0.55 + bh * 0.48, -bh * 0.75, 0); drone.add(lens);
      } else {
        const s = Math.min(bw * 1.4, bw * (0.6 + frac * 1.6));
        const box = new THREE.Mesh(new RoundedBoxGeometry(s, s * 0.75, s, 2, s * 0.04), M.cargo); box.position.y = -bh * 0.5 - s * 0.55; drone.add(box);
        const t1 = new THREE.Mesh(new THREE.BoxGeometry(s * 1.01, s * 0.76, s * 0.12), M.tape); t1.position.copy(box.position); drone.add(t1);
        const t2 = new THREE.Mesh(new THREE.BoxGeometry(s * 0.12, s * 0.76, s * 1.01), M.tape); t2.position.copy(box.position); drone.add(t2);
      }
    }
    drone.traverse(o => { if (o.isMesh && o.material !== M.disc && o.material !== M.ring) { o.castShadow = true; o.receiveShadow = true; } });
    /* downwash particles */
    if (wash) { scene.remove(wash); wash.geometry.dispose(); }
    const per = S.mobile ? 70 : 140, N = per * n, pos = new Float32Array(N * 3); washData = new Float32Array(N * 4);
    for (let i = 0; i < N; i++) { washData[i * 4] = i % n; washData[i * 4 + 1] = Math.sqrt(Math.random()) * D / 2 * 0.92; washData[i * 4 + 2] = Math.random() * 6.283; washData[i * 4 + 3] = Math.random(); }
    const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    wash = new THREE.Points(wg, new THREE.PointsMaterial({ color: 0xc9dcef, size: Math.max(0.003, D * 0.02), map: glow, transparent: true, opacity: 0.2, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true }));
    wash.frustumCulled = false; scene.add(wash);
    cur = { I, R, D, span };
    S.frameTo(span * 0.78, hover * 0.8); S.key.shadow.camera.left = S.key.shadow.camera.bottom = -span * 1.6; S.key.shadow.camera.right = S.key.shadow.camera.top = span * 1.6; S.key.shadow.camera.updateProjectionMatrix();
  }
  S.onFrame((dt, t) => {
    if (!drone || !cur) return;
    const reduce = S.reduce, bob = reduce ? 0 : Math.sin(t * 1.6) * cur.span * 0.025;
    drone.position.y = hover + bob; drone.rotation.z = reduce ? 0 : Math.sin(t * 0.9) * 0.025; drone.rotation.x = reduce ? 0 : Math.cos(t * 0.7) * 0.02;
    /* visible spin: real rpm aliases, so show a fast but readable speed scaled by rpm */
    const w = reduce ? 0 : Math.min(60, 8 + cur.R.rpmH / 300);
    rotors.forEach(r => { r.hub.rotation.y += r.dir * w * dt; });
    M.disc.opacity = reduce ? 0.12 : 0.18 + Math.min(0.1, cur.R.rpmH / 100000);
    leds.forEach((l, i) => l.material.opacity = 0.55 + 0.45 * Math.max(0, Math.sin(t * 6 + i)));
    /* downwash */
    const p = wash.geometry.attributes.position.array, vs = Math.min(3.5, 0.5 + cur.R.vi / 6) * cur.span * 0.6, n = rotors.length, fall = hover * 1.05;
    for (let i = 0; i < washData.length / 4; i++) {
      let f = washData[i * 4 + 3]; if (!reduce) f += dt * vs / fall; if (f > 1) { f -= 1; washData[i * 4 + 2] = Math.random() * 6.283; }
      washData[i * 4 + 3] = f; const r = rotors[washData[i * 4] % n], rr = washData[i * 4 + 1] * (1 - 0.25 * f), a = washData[i * 4 + 2] + f * 2.2 * r.dir;
      p[i * 3] = r.x + Math.cos(a) * rr; p[i * 3 + 1] = drone.position.y + r.y - 0.01 - f * fall * 0.95; p[i * 3 + 2] = r.z + Math.sin(a) * rr;
      if (p[i * 3 + 1] < 0.002) { p[i * 3] += (p[i * 3] - r.x) * (0.002 - p[i * 3 + 1]) * 40; p[i * 3 + 1] = 0.003; }
    }
    wash.geometry.attributes.position.needsUpdate = true; wash.material.opacity = 0.5 * (reduce ? 0.4 : 1);
  });
  let key = '';
  window.Drone3D = {
    update(I, R) { const k = [I.n, I.D, I.payload, I.dry, Math.round(R.diag), Math.round(R.battFrac * 50)].join(); if (k !== key) { key = k; build(I, R); } else cur = Object.assign(cur, { I, R }); },
    snapshot() { S.render(); return cv.toDataURL('image/jpeg', 0.9); }
  };
  document.getElementById('dc').style.display = 'none'; cv.style.display = 'block';
  document.dispatchEvent(new Event('drone3d'));
} catch (e) { console.warn('3D drone unavailable', e); cv.style.display = 'none'; }
