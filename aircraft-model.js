/* Vyadh aircraft model: builds a painted 3D aircraft (lofted from wing-core.js geometry) with livery, propeller,
   landing gear, canopy and engines. Shared by the flight dynamics lab; the CAD lab has its own copy for editing. */
export function buildAircraft(THREE, W, D, PRE) {
  const paint = (c, r) => new THREE.MeshPhysicalMaterial({ color: c, roughness: r, metalness: 0.0, clearcoat: 1, clearcoatRoughness: 0.12 });
  const MAT = { wing: paint(0xE9EDF1, 0.38), 'horizontal tail': paint(0xE9EDF1, 0.38), 'vertical tail': paint(0x3E434B, 0.32), fuselage: paint(0xFFFFFF, 0.32) };
  const root = new THREE.Group(), meshes = new THREE.Group(), dress = new THREE.Group(); root.rotation.x = -Math.PI / 2; root.add(meshes); root.add(dress);
  let prop = null;
  function geom(M) {
    let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(M.v, 3)); g.setIndex(M.f); g.computeVertexNormals();
    if (M.name === 'fuselage') {
      /* cylindrical texture coordinates: u along the fuselage, v around it with the seam under the belly */
      const R = D.fus.d / 2, xN = -D.fus.nose, xT = D.ht.arm + Math.max(D.ht.cr, D.vt.cr) * 1.08, L = xT - xN;
      g = g.toNonIndexed(); const P = g.attributes.position.array, uv = new Float32Array(P.length / 3 * 2);
      for (let i = 0; i < P.length / 3; i += 3) {
        const vs = [];
        for (let k = 0; k < 3; k++) { const x = P[3 * (i + k)], y = P[3 * (i + k) + 1], z = P[3 * (i + k) + 2], uf = (x - xN) / L, w = Math.max(0, (uf - 0.6) / 0.4), zc = uf > 0.6 ? R * 0.55 * w * w : 0;
          uv[2 * (i + k)] = uf; vs.push(0.5 - Math.atan2(y, (z - zc) / 1.05) / (2 * Math.PI)); }
        if (Math.max(...vs) - Math.min(...vs) > 0.5) for (let k = 0; k < 3; k++) if (vs[k] < 0.5) vs[k] += 1;
        for (let k = 0; k < 3; k++) uv[2 * (i + k) + 1] = vs[k];
      }
      g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    }
    return g;
  }
  function livery(pre) {
    const c = document.createElement('canvas'), W = 2048, H = 1024; c.width = W; c.height = H; const x = c.getContext('2d'), Y = v => (1 - v) * H, U = u => u * W;
    x.fillStyle = '#F6F7F9'; x.fillRect(0, 0, W, H);
    x.fillStyle = '#C8CED6'; x.fillRect(0, Y(0.11), W, Y(0) - Y(0.11)); x.fillRect(0, Y(1), W, Y(0.89) - Y(1));
    const band = (v0, v1, col) => { x.fillStyle = col; x.fillRect(U(0.05), Y(v1), W, Y(v0) - Y(v1)); };
    band(0.20, 0.232, '#3E434B'); band(0.192, 0.198, '#F5A623'); band(0.768, 0.80, '#3E434B'); band(0.802, 0.808, '#F5A623');
    x.strokeStyle = 'rgba(110,122,136,.32)'; x.lineWidth = 2;
    for (let u = 0.08; u < 0.97; u += 0.07) { x.beginPath(); x.moveTo(U(u), 0); x.lineTo(U(u), H); x.stroke(); }
    [0.14, 0.36, 0.64, 0.86].forEach(v => { x.beginPath(); x.moveTo(0, Y(v)); x.lineTo(W, Y(v)); x.stroke(); });
    const glass = '#212428';
    if (pre === 'jet') {
      for (let u = 0.24; u < 0.58; u += 0.032) [0.262, 0.738].forEach(v => { x.fillStyle = glass; x.beginPath(); x.ellipse(U(u), Y(v), 13, 19, 0, 0, 7); x.fill(); });
      /* one wrap-around windshield with frames, then the side cockpit windows */
      x.fillStyle = glass; x.beginPath(); x.moveTo(U(0.1), Y(0.31)); x.lineTo(U(0.118), Y(0.36)); x.lineTo(U(0.118), Y(0.64)); x.lineTo(U(0.1), Y(0.69)); x.lineTo(U(0.088), Y(0.66)); x.lineTo(U(0.098), Y(0.5)); x.lineTo(U(0.088), Y(0.34)); x.closePath(); x.fill();
      x.strokeStyle = '#D9DEE4'; x.lineWidth = 5; [0.42, 0.5, 0.58].forEach(v => { x.beginPath(); x.moveTo(U(0.09), Y(v)); x.lineTo(U(0.12), Y(v)); x.stroke(); });
      [0.29, 0.71].forEach(v => { x.fillStyle = glass; x.beginPath(); x.moveTo(U(0.122), Y(v - 0.02)); x.lineTo(U(0.15), Y(v - 0.02)); x.lineTo(U(0.147), Y(v + 0.035)); x.lineTo(U(0.124), Y(v + 0.045)); x.closePath(); x.fill(); });
    }
    if (pre === 'trainer') { x.fillStyle = glass;
      [0.31, 0.69].forEach(v => { x.beginPath(); x.roundRect ? x.roundRect(U(0.2), Y(v + 0.055), U(0.12), Y(v - 0.03) - Y(v + 0.055), 18) : x.rect(U(0.2), Y(v + 0.055), U(0.12), Y(v - 0.03) - Y(v + 0.055)); x.fill(); });
      x.beginPath(); x.moveTo(U(0.16), Y(0.38)); x.lineTo(U(0.2), Y(0.36)); x.lineTo(U(0.2), Y(0.64)); x.lineTo(U(0.16), Y(0.62)); x.closePath(); x.fill(); }
    if (pre !== 'uav') {
      x.font = '700 64px Archivo, Arial, sans-serif'; x.fillStyle = '#3E434B'; x.textBaseline = 'middle'; x.textAlign = 'center';
      x.save(); x.translate(U(0.75), Y(0.285)); x.scale(-1, 1); x.fillText('VT-VYD', 0, 0); x.restore();
      x.save(); x.translate(U(0.75), Y(0.715)); x.scale(1, -1); x.fillText('VT-VYD', 0, 0); x.restore();
    }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
  }
  let liveryFor = '';
  function dressUp() {
    /* parts that make the model look like a real aircraft; they are not part of the exported geometry */
    dress.children.slice().forEach(o => { dress.remove(o); o.traverse(m => { if (m.geometry) m.geometry.dispose(); }); }); prop = null;
    if (!D.fus.show) return;
    const R = D.fus.d / 2, xN = -D.fus.nose, xT = D.ht.arm + Math.max(D.ht.cr, D.vt.cr) * 1.08, L = xT - xN;
    const metal = new THREE.MeshStandardMaterial({ color: 0xA9B1BA, metalness: 0.85, roughness: 0.3 }), dark = new THREE.MeshStandardMaterial({ color: 0x23272D, metalness: 0.3, roughness: 0.55 }), rubber = new THREE.MeshStandardMaterial({ color: 0x15171A, roughness: 0.9 });
    const glass = new THREE.MeshPhysicalMaterial({ color: 0x1B1D20, roughness: 0.04, metalness: 0.1, clearcoat: 1, transparent: true, opacity: 0.82 });
    const add = (m, x, y, z) => { m.position.set(x, y, z); m.castShadow = true; dress.add(m); return m; };
    const along = g => { g.rotateZ(Math.PI / 2); return g; };   /* cylinder axis from model y to model x */
    if (PRE === 'trainer' || PRE === 'uav') {
      prop = new THREE.Group(); const pusher = PRE === 'uav', px = pusher ? xT + R * 0.25 : xN - R * 0.08, dia = (PRE === 'uav' ? 2.2 : 2.6) * R;
      const sp = new THREE.Mesh(new THREE.ConeGeometry(R * 0.26, R * 0.55, 32), PRE === 'uav' ? dark : paint(0x3E434B, 0.3)); sp.rotation.z = pusher ? -Math.PI / 2 : Math.PI / 2; sp.position.x = pusher ? R * 0.22 : -R * 0.22; prop.add(sp);
      [0, Math.PI].forEach(a => { const b = new THREE.Mesh(new THREE.BoxGeometry(R * 0.045, dia / 2 * 0.92, R * 0.17), dark); b.position.y = dia / 4; const h = new THREE.Group(); h.add(b); b.rotation.y = 0.35; h.rotation.x = a; prop.add(h); });
      const disc = new THREE.Mesh(new THREE.CircleGeometry(dia / 2, 48), new THREE.MeshBasicMaterial({ color: 0x8C96A3, transparent: true, opacity: 0.1, depthWrite: false, side: THREE.DoubleSide })); disc.rotation.y = Math.PI / 2; prop.add(disc);
      add(prop, px, 0, pusher ? R * 0.35 : 0);
    }
    if (PRE === 'trainer') {
      const rod = (a, b, r) => { const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b), m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, va.distanceTo(vb), 10), metal); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), vb.clone().sub(va).normalize()); add(m, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); };
      const wheel = (x0, y0, z0, r) => { add(new THREE.Mesh(new THREE.CylinderGeometry(r, r, r * 0.55, 28), rubber), x0, y0, z0); add(new THREE.Mesh(new THREE.CylinderGeometry(r * 0.45, r * 0.45, r * 0.6, 20), metal), x0, y0, z0); };
      const xm = D.wing.cr * 0.55, gy = R * 1.45, zw = -R * 2.0, rw = R * 0.3;
      [1, -1].forEach(sg => { rod([xm, sg * R * 0.45, -R * 0.85], [xm, sg * gy, zw], R * 0.045); wheel(xm, sg * gy, zw, rw); });
      const xn = xN + L * 0.1; rod([xn, 0, -R * 0.8], [xn, 0, zw + rw * 0.2], R * 0.05); wheel(xn, 0, zw + (rw - R * 0.24), R * 0.24);
    }
    if (PRE === 'glider') { const c = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2), glass); c.rotation.x = Math.PI / 2; c.scale.set(L * 0.13, R * 0.8, R * 0.62); add(c, xN + L * 0.2, 0, R * 0.42); }
    if (PRE === 'jet') {
      [1, -1].forEach(sg => {
        const nl = L * 0.2, nr = R * 0.4, cx = xN + L * 0.68, cy = sg * (R + nr * 1.25), cz = R * 0.3;
        const nac = new THREE.Mesh(along(new THREE.CylinderGeometry(nr, nr * 0.82, nl, 36, 1, true)), paint(0xE9EDF1, 0.35)); nac.material.side = THREE.DoubleSide; add(nac, cx, cy, cz);
        const lip = new THREE.Mesh(new THREE.TorusGeometry(nr * 0.97, nr * 0.07, 12, 40), metal); lip.rotation.y = Math.PI / 2; add(lip, cx - nl / 2, cy, cz);
        const fan = new THREE.Mesh(new THREE.CircleGeometry(nr * 0.92, 36), dark); fan.rotation.y = -Math.PI / 2; add(fan, cx - nl / 2 + nr * 0.25, cy, cz);
        const noz = new THREE.Mesh(new THREE.CircleGeometry(nr * 0.7, 30), new THREE.MeshStandardMaterial({ color: 0x0B0D10, roughness: 0.9 })); noz.rotation.y = Math.PI / 2; add(noz, cx + nl / 2 - nr * 0.05, cy, cz);
        const py = new THREE.Mesh(new THREE.BoxGeometry(nl * 0.45, Math.abs(cy) - R * 0.8, nr * 0.25), paint(0xE9EDF1, 0.35)); add(py, cx + nl * 0.05, sg * (R * 0.8 + (Math.abs(cy) - R * 0.8) / 2), cz);
      });
    }
  }
  function groundAt(y) {
    if (!ground) { ground = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShadowMaterial({ opacity: 0.28 })); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground); }
    ground.scale.set(fitR * 12, fitR * 12, 1); ground.position.set(center.x, y, center.z);
    const sc = key.shadow.camera, e = fitR * 1.6; sc.left = -e; sc.right = e; sc.top = e; sc.bottom = -e; sc.near = 0.01; sc.far = fitR * 20; sc.updateProjectionMatrix(); key.target.position.copy(center);
  }
  
  function livery(pre) {
    const c = document.createElement('canvas'), W = 2048, H = 1024; c.width = W; c.height = H; const x = c.getContext('2d'), Y = v => (1 - v) * H, U = u => u * W;
    x.fillStyle = '#F6F7F9'; x.fillRect(0, 0, W, H);
    x.fillStyle = '#C8CED6'; x.fillRect(0, Y(0.11), W, Y(0) - Y(0.11)); x.fillRect(0, Y(1), W, Y(0.89) - Y(1));
    const band = (v0, v1, col) => { x.fillStyle = col; x.fillRect(U(0.05), Y(v1), W, Y(v0) - Y(v1)); };
    band(0.20, 0.232, '#3E434B'); band(0.192, 0.198, '#F5A623'); band(0.768, 0.80, '#3E434B'); band(0.802, 0.808, '#F5A623');
    x.strokeStyle = 'rgba(110,122,136,.32)'; x.lineWidth = 2;
    for (let u = 0.08; u < 0.97; u += 0.07) { x.beginPath(); x.moveTo(U(u), 0); x.lineTo(U(u), H); x.stroke(); }
    [0.14, 0.36, 0.64, 0.86].forEach(v => { x.beginPath(); x.moveTo(0, Y(v)); x.lineTo(W, Y(v)); x.stroke(); });
    const glass = '#212428';
    if (pre === 'jet') {
      for (let u = 0.24; u < 0.58; u += 0.032) [0.262, 0.738].forEach(v => { x.fillStyle = glass; x.beginPath(); x.ellipse(U(u), Y(v), 13, 19, 0, 0, 7); x.fill(); });
      /* one wrap-around windshield with frames, then the side cockpit windows */
      x.fillStyle = glass; x.beginPath(); x.moveTo(U(0.1), Y(0.31)); x.lineTo(U(0.118), Y(0.36)); x.lineTo(U(0.118), Y(0.64)); x.lineTo(U(0.1), Y(0.69)); x.lineTo(U(0.088), Y(0.66)); x.lineTo(U(0.098), Y(0.5)); x.lineTo(U(0.088), Y(0.34)); x.closePath(); x.fill();
      x.strokeStyle = '#D9DEE4'; x.lineWidth = 5; [0.42, 0.5, 0.58].forEach(v => { x.beginPath(); x.moveTo(U(0.09), Y(v)); x.lineTo(U(0.12), Y(v)); x.stroke(); });
      [0.29, 0.71].forEach(v => { x.fillStyle = glass; x.beginPath(); x.moveTo(U(0.122), Y(v - 0.02)); x.lineTo(U(0.15), Y(v - 0.02)); x.lineTo(U(0.147), Y(v + 0.035)); x.lineTo(U(0.124), Y(v + 0.045)); x.closePath(); x.fill(); });
    }
    if (pre === 'trainer') { x.fillStyle = glass;
      [0.31, 0.69].forEach(v => { x.beginPath(); x.roundRect ? x.roundRect(U(0.2), Y(v + 0.055), U(0.12), Y(v - 0.03) - Y(v + 0.055), 18) : x.rect(U(0.2), Y(v + 0.055), U(0.12), Y(v - 0.03) - Y(v + 0.055)); x.fill(); });
      x.beginPath(); x.moveTo(U(0.16), Y(0.38)); x.lineTo(U(0.2), Y(0.36)); x.lineTo(U(0.2), Y(0.64)); x.lineTo(U(0.16), Y(0.62)); x.closePath(); x.fill(); }
    if (pre !== 'uav') {
      x.font = '700 64px Archivo, Arial, sans-serif'; x.fillStyle = '#3E434B'; x.textBaseline = 'middle'; x.textAlign = 'center';
      x.save(); x.translate(U(0.75), Y(0.285)); x.scale(-1, 1); x.fillText('VT-VYD', 0, 0); x.restore();
      x.save(); x.translate(U(0.75), Y(0.715)); x.scale(1, -1); x.fillText('VT-VYD', 0, 0); x.restore();
    }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
  }
  
  function dressUp() {
    /* parts that make the model look like a real aircraft; they are not part of the exported geometry */
    dress.children.slice().forEach(o => { dress.remove(o); o.traverse(m => { if (m.geometry) m.geometry.dispose(); }); }); prop = null;
    if (!D.fus.show) return;
    const R = D.fus.d / 2, xN = -D.fus.nose, xT = D.ht.arm + Math.max(D.ht.cr, D.vt.cr) * 1.08, L = xT - xN;
    const metal = new THREE.MeshStandardMaterial({ color: 0xA9B1BA, metalness: 0.85, roughness: 0.3 }), dark = new THREE.MeshStandardMaterial({ color: 0x23272D, metalness: 0.3, roughness: 0.55 }), rubber = new THREE.MeshStandardMaterial({ color: 0x15171A, roughness: 0.9 });
    const glass = new THREE.MeshPhysicalMaterial({ color: 0x1B1D20, roughness: 0.04, metalness: 0.1, clearcoat: 1, transparent: true, opacity: 0.82 });
    const add = (m, x, y, z) => { m.position.set(x, y, z); m.castShadow = true; dress.add(m); return m; };
    const along = g => { g.rotateZ(Math.PI / 2); return g; };   /* cylinder axis from model y to model x */
    if (PRE === 'trainer' || PRE === 'uav') {
      prop = new THREE.Group(); const pusher = PRE === 'uav', px = pusher ? xT + R * 0.25 : xN - R * 0.08, dia = (PRE === 'uav' ? 2.2 : 2.6) * R;
      const sp = new THREE.Mesh(new THREE.ConeGeometry(R * 0.26, R * 0.55, 32), PRE === 'uav' ? dark : paint(0x3E434B, 0.3)); sp.rotation.z = pusher ? -Math.PI / 2 : Math.PI / 2; sp.position.x = pusher ? R * 0.22 : -R * 0.22; prop.add(sp);
      [0, Math.PI].forEach(a => { const b = new THREE.Mesh(new THREE.BoxGeometry(R * 0.045, dia / 2 * 0.92, R * 0.17), dark); b.position.y = dia / 4; const h = new THREE.Group(); h.add(b); b.rotation.y = 0.35; h.rotation.x = a; prop.add(h); });
      const disc = new THREE.Mesh(new THREE.CircleGeometry(dia / 2, 48), new THREE.MeshBasicMaterial({ color: 0x8C96A3, transparent: true, opacity: 0.1, depthWrite: false, side: THREE.DoubleSide })); disc.rotation.y = Math.PI / 2; prop.add(disc);
      add(prop, px, 0, pusher ? R * 0.35 : 0);
    }
    if (PRE === 'trainer') {
      const rod = (a, b, r) => { const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b), m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, va.distanceTo(vb), 10), metal); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), vb.clone().sub(va).normalize()); add(m, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); };
      const wheel = (x0, y0, z0, r) => { add(new THREE.Mesh(new THREE.CylinderGeometry(r, r, r * 0.55, 28), rubber), x0, y0, z0); add(new THREE.Mesh(new THREE.CylinderGeometry(r * 0.45, r * 0.45, r * 0.6, 20), metal), x0, y0, z0); };
      const xm = D.wing.cr * 0.55, gy = R * 1.45, zw = -R * 2.0, rw = R * 0.3;
      [1, -1].forEach(sg => { rod([xm, sg * R * 0.45, -R * 0.85], [xm, sg * gy, zw], R * 0.045); wheel(xm, sg * gy, zw, rw); });
      const xn = xN + L * 0.1; rod([xn, 0, -R * 0.8], [xn, 0, zw + rw * 0.2], R * 0.05); wheel(xn, 0, zw + (rw - R * 0.24), R * 0.24);
    }
    if (PRE === 'glider') { const c = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2), glass); c.rotation.x = Math.PI / 2; c.scale.set(L * 0.13, R * 0.8, R * 0.62); add(c, xN + L * 0.2, 0, R * 0.42); }
    if (PRE === 'jet') {
      [1, -1].forEach(sg => {
        const nl = L * 0.2, nr = R * 0.4, cx = xN + L * 0.68, cy = sg * (R + nr * 1.25), cz = R * 0.3;
        const nac = new THREE.Mesh(along(new THREE.CylinderGeometry(nr, nr * 0.82, nl, 36, 1, true)), paint(0xE9EDF1, 0.35)); nac.material.side = THREE.DoubleSide; add(nac, cx, cy, cz);
        const lip = new THREE.Mesh(new THREE.TorusGeometry(nr * 0.97, nr * 0.07, 12, 40), metal); lip.rotation.y = Math.PI / 2; add(lip, cx - nl / 2, cy, cz);
        const fan = new THREE.Mesh(new THREE.CircleGeometry(nr * 0.92, 36), dark); fan.rotation.y = -Math.PI / 2; add(fan, cx - nl / 2 + nr * 0.25, cy, cz);
        const noz = new THREE.Mesh(new THREE.CircleGeometry(nr * 0.7, 30), new THREE.MeshStandardMaterial({ color: 0x0B0D10, roughness: 0.9 })); noz.rotation.y = Math.PI / 2; add(noz, cx + nl / 2 - nr * 0.05, cy, cz);
        const py = new THREE.Mesh(new THREE.BoxGeometry(nl * 0.45, Math.abs(cy) - R * 0.8, nr * 0.25), paint(0xE9EDF1, 0.35)); add(py, cx + nl * 0.05, sg * (R * 0.8 + (Math.abs(cy) - R * 0.8) / 2), cz);
      });
    }
  }
  
  const A = W.analyze(D), PARTS = W.build(D, true);
  MAT.fuselage.map = livery(PRE);
  PARTS.forEach(M => { const m = new THREE.Mesh(geom(M), MAT[M.name]); meshes.add(m); });
  dressUp();
  if (PRE === 'jettrainer' && D.fus.show) {
    /* tandem bubble canopy, side intakes and the jet nozzle at the tail */
    const R = D.fus.d / 2, xN = -D.fus.nose, xT = D.ht.arm + Math.max(D.ht.cr, D.vt.cr) * 1.08, L = xT - xN;
    const glass = new THREE.MeshPhysicalMaterial({ color: 0x1B1D20, roughness: 0.04, metalness: 0.1, clearcoat: 1, transparent: true, opacity: 0.85 });
    const c = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 20, 0, Math.PI * 2, 0, Math.PI / 2), glass); c.rotation.x = Math.PI / 2; c.scale.set(L * 0.17, R * 0.85, R * 0.7); c.position.set(xN + L * 0.24, 0, R * 0.55); dress.add(c);
    const dark = new THREE.MeshStandardMaterial({ color: 0x1A1D22, roughness: 0.7, metalness: 0.4 });
    const noz = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.42, R * 0.48, R * 0.5, 28, 1, true), new THREE.MeshStandardMaterial({ color: 0x5A6068, metalness: 0.9, roughness: 0.35, side: THREE.DoubleSide })); noz.rotation.z = Math.PI / 2; noz.position.set(xT - R * 0.05, 0, R * 0.5); dress.add(noz);
    const hole = new THREE.Mesh(new THREE.CircleGeometry(R * 0.42, 28), dark); hole.rotation.y = Math.PI / 2; hole.position.set(xT + R * 0.18, 0, R * 0.5); dress.add(hole);
    [1, -1].forEach(sg => { const it = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12, 0, Math.PI), paint(0xF2F4F6, 0.35)); it.scale.set(L * 0.12, R * 0.38, R * 0.32); it.rotation.x = sg > 0 ? 0 : Math.PI; it.position.set(xN + L * 0.42, sg * R * 0.82, 0); dress.add(it);
      const mouth = new THREE.Mesh(new THREE.CircleGeometry(R * 0.26, 20), dark); mouth.rotation.y = -Math.PI / 2; mouth.position.set(xN + L * 0.42 - L * 0.115, sg * R * 0.98, 0); dress.add(mouth); });
  }
  return { root, meshes, dress, A, get prop() { return prop; } };
}
