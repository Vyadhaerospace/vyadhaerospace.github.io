/* Vyadh CFD results viewer, data core (VVTK): reads VTK files as written by OpenFOAM (foamToVTK), SU2 and ParaView,
   extracts the outer surface of a volume mesh and cuts slices through it. Runs in a web worker or in the page.
   Legacy .vtk (versions 2 to 5.1, ASCII or binary), XML .vtu/.vtp/.vts (ascii, base64 or appended raw, zlib compressed or not). */
(function (G) {
  'use strict';
  const TD = new TextDecoder('latin1'), LE = new Uint8Array(new Uint16Array([1]).buffer)[0] === 1;
  /* ---------- numbers from text ---------- */
  function numbers(u8, pos, count, out) {
    /* reads `count` numbers starting at byte pos; returns the new pos. Fast path for plain decimals. */
    let i = pos, k = 0; const n = u8.length;
    while (k < count) {
      let c = u8[i]; while (i < n && (c === 32 || c === 10 || c === 13 || c === 9)) c = u8[++i];
      if (i >= n) throw new Error('The file ends early: expected ' + count + ' numbers, found ' + k);
      let s = i; while (i < n && (c = u8[i]) !== 32 && c !== 10 && c !== 13 && c !== 9) i++;
      out[k++] = num(u8, s, i);
    }
    return i;
  }
  function num(u8, s, e) {
    let i = s, sg = 1, v = 0, c = u8[i];
    if (c === 45) { sg = -1; i++; } else if (c === 43) i++;
    let any = false; while (i < e && (c = u8[i]) >= 48 && c <= 57) { v = v * 10 + c - 48; i++; any = true; }
    if (i < e && u8[i] === 46) { i++; let f = 0.1; while (i < e && (c = u8[i]) >= 48 && c <= 57) { v += (c - 48) * f; f *= 0.1; i++; any = true; } }
    if (i < e && (u8[i] === 101 || u8[i] === 69)) { i++; let es = 1, ev = 0; if (u8[i] === 45) { es = -1; i++; } else if (u8[i] === 43) i++; while (i < e && (c = u8[i]) >= 48 && c <= 57) { ev = ev * 10 + c - 48; i++; } v *= Math.pow(10, es * ev); }
    if (!any || i !== e) { const t = TD.decode(u8.subarray(s, e)).toLowerCase(); if (t.includes('nan')) return NaN; if (t.includes('inf')) return t[0] === '-' ? -Infinity : Infinity; const f = parseFloat(t); if (isNaN(f)) throw new Error('Not a number in the file: "' + t.slice(0, 20) + '"'); return f; }
    return sg * v;
  }
  const SIZE = { bit: 0, unsigned_char: 1, char: 1, unsigned_short: 2, short: 2, unsigned_int: 4, int: 4, unsigned_long: 8, long: 8, float: 4, double: 8, vtktypeint64: 8, vtktypeuint64: 8, vtkidtype: 4,
    Int8: 1, UInt8: 1, Int16: 2, UInt16: 2, Int32: 4, UInt32: 4, Int64: 8, UInt64: 8, Float32: 4, Float64: 8 };
  /* read n values of a type from bytes (little or big endian) into a Float64Array or Int32Array-like plain typed array */
  function binary(u8, pos, n, type, little, out) {
    const sz = SIZE[type]; if (!sz) throw new Error('Data type "' + type + '" is not supported');
    const T = String(type).toLowerCase(), TA = { float: Float32Array, float32: Float32Array, double: Float64Array, float64: Float64Array, int: Int32Array, int32: Int32Array, unsigned_int: Uint32Array, uint32: Uint32Array, short: Int16Array, int16: Int16Array, unsigned_short: Uint16Array, uint16: Uint16Array, char: Int8Array, int8: Int8Array, unsigned_char: Uint8Array, uint8: Uint8Array }[T];
    if (little && TA && LE) { out.set(new TA(u8.slice(pos, pos + n * sz).buffer)); return pos + n * sz; }
    const dv = new DataView(u8.buffer, u8.byteOffset + pos, n * sz);
    for (let i = 0; i < n; i++) { const o = i * sz; let v;
      if (T === 'float' || T === 'float32') v = dv.getFloat32(o, little); else if (T === 'double' || T === 'float64') v = dv.getFloat64(o, little);
      else if (sz === 1) v = T.startsWith('u') ? dv.getUint8(o) : dv.getInt8(o); else if (sz === 2) v = T.startsWith('u') ? dv.getUint16(o, little) : dv.getInt16(o, little);
      else if (sz === 4) v = T.startsWith('u') ? dv.getUint32(o, little) : dv.getInt32(o, little); else v = Number(T.includes('uint') || T === 'unsigned_long' || T === 'vtktypeuint64' ? dv.getBigUint64(o, little) : dv.getBigInt64(o, little));
      out[i] = v; }
    return pos + n * sz;
  }

  /* ---------- legacy .vtk ---------- */
  function legacy(u8, name) {
    let p = 0; const n = u8.length;
    const line = () => { let s = p; while (p < n && u8[p] !== 10) p++; const t = TD.decode(u8.subarray(s, p)).replace(/\r$/, ''); p++; return t; };
    const word = () => { while (p < n && (u8[p] <= 32)) p++; let s = p; while (p < n && u8[p] > 32) p++; return TD.decode(u8.subarray(s, p)); };
    const restLine = () => { let s = p; while (p < n && u8[p] !== 10) p++; const t = TD.decode(u8.subarray(s, p)).trim(); p++; return t; };
    const head = line(); if (!/^# *vtk DataFile Version/i.test(head)) throw new Error('This is not a legacy VTK file (first line should start with "# vtk DataFile Version")');
    line(); const fmt = line().trim().toUpperCase(), BIN = fmt === 'BINARY';
    const arr = (count, type, Typed) => { const out = new (Typed || Float64Array)(count);
      if (BIN) { p = binary(u8, p, count, type, false, out); while (p < n && (u8[p] === 10 || u8[p] === 13 || u8[p] === 32)) p++; } else p = numbers(u8, p, count, out); return out; };
    const B = { name, pts: null, types: null, offsets: null, conn: null, pd: {}, cd: {}, dims: null };
    let kind = '', attr = null, attrN = 0, dims = null, origin = [0, 0, 0], spacing = [1, 1, 1], xyz = [];
    const polys = [];
    while (p < n) {
      const w = word(); if (!w) break; const W = w.toUpperCase();
      if (W === 'DATASET') { kind = word().toUpperCase(); restLine(); }
      else if (W === 'POINTS') { const np = +word(), t = word(); restLine(); B.pts = arr(np * 3, t); }
      else if (W === 'DIMENSIONS') { dims = [+word(), +word(), +word()]; restLine(); }
      else if (W === 'ORIGIN') { origin = [+word(), +word(), +word()]; restLine(); }
      else if (W === 'SPACING' || W === 'ASPECT_RATIO') { spacing = [+word(), +word(), +word()]; restLine(); }
      else if (/^[XYZ]_COORDINATES$/.test(W)) { const c = +word(), t = word(); restLine(); xyz['XYZ'.indexOf(W[0])] = arr(c, t); }
      else if (W === 'CELLS' || W === 'POLYGONS' || W === 'TRIANGLE_STRIPS' || W === 'LINES' || W === 'VERTICES') {
        const a = +word(), b = +word(); restLine();
        let offsets, conn;
        /* version 5.1: OFFSETS / CONNECTIVITY */
        const save = p, nx = word().toUpperCase();
        if (nx === 'OFFSETS') { const t = word(); restLine(); const o = arr(a, t); word(); const t2 = word(); restLine(); const cn = arr(b, t2); offsets = Int32Array.from(o); conn = Int32Array.from(cn); }
        else { p = save; const raw = arr(b, 'int'); offsets = new Int32Array(a + 1); conn = new Int32Array(b - a); let q = 0, c = 0; for (let i = 0; i < a; i++) { const k = raw[q++]; offsets[i] = c; for (let j = 0; j < k; j++) conn[c++] = raw[q++]; } offsets[a] = c; }
        if (W === 'CELLS') { B.offsets = offsets; B.conn = conn; } else polys.push({ W, offsets, conn });
      }
      else if (W === 'CELL_TYPES') { const c = +word(); restLine(); B.types = Uint8Array.from(arr(c, 'int')); }
      else if (W === 'CELL_DATA' || W === 'POINT_DATA') { attr = W === 'CELL_DATA' ? B.cd : B.pd; attrN = +word(); restLine(); }
      else if (W === 'SCALARS') { const nm = word(), t = word(), rest = restLine(); const nc = rest ? +rest : 1; const lw = word(); if (lw.toUpperCase() === 'LOOKUP_TABLE') restLine(); else throw new Error('Expected LOOKUP_TABLE after SCALARS ' + nm);
        attr[nm] = { nc, data: Float32Array.from(arr(attrN * nc, t)) }; }
      else if (W === 'VECTORS' || W === 'NORMALS') { const nm = word(), t = word(); restLine(); attr[nm] = { nc: 3, data: Float32Array.from(arr(attrN * 3, t)) }; }
      else if (W === 'TENSORS') { const nm = word(), t = word(); restLine(); attr[nm] = { nc: 9, data: Float32Array.from(arr(attrN * 9, t)) }; }
      else if (W === 'TEXTURE_COORDINATES') { const nm = word(), d = +word(), t = word(); restLine(); arr(attrN * d, t); void nm; }
      else if (W === 'COLOR_SCALARS') { const nm = word(), nv = +word(); restLine(); if (BIN) { p += attrN * nv; while (p < n && u8[p] <= 32) p++; } else arr(attrN * nv, 'float'); void nm; }
      else if (W === 'LOOKUP_TABLE') { word(); const c = +word(); restLine(); if (BIN) { p += c * 4; while (p < n && u8[p] <= 32) p++; } else arr(c * 4, 'float'); }
      else if (W === 'FIELD') { word(); const na = +word(); restLine();
        for (let i = 0; i < na; i++) { const nm = word(); if (nm.toUpperCase() === 'METADATA') { skipMeta(); i--; continue; } const nc = +word(), nt = +word(), t = word(); restLine();
          if (t.toLowerCase() === 'string') throw new Error('String arrays are not supported'); const d = arr(nc * nt, t); if (attr && nt === attrN) attr[nm] = { nc, data: Float32Array.from(d) }; } }
      else if (W === 'METADATA') skipMeta();
      else if (/^[-+0-9.]/.test(w)) { /* stray number at the end of a section */ }
      else restLine();
    }
    function skipMeta() { restLine(); while (p < n) { const s = p; const l = restLine(); if (!l) break; void s; } }
    /* build cells for structured kinds */
    if (kind === 'STRUCTURED_POINTS' && dims) { const [nx, ny, nz] = dims; B.pts = new Float64Array(nx * ny * nz * 3); let q = 0; for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { B.pts[q++] = origin[0] + i * spacing[0]; B.pts[q++] = origin[1] + j * spacing[1]; B.pts[q++] = origin[2] + k * spacing[2]; } }
    if (kind === 'RECTILINEAR_GRID' && dims) { const [nx, ny, nz] = dims, X = xyz[0] || [0], Y = xyz[1] || [0], Z = xyz[2] || [0]; B.pts = new Float64Array(nx * ny * nz * 3); let q = 0; for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { B.pts[q++] = X[i]; B.pts[q++] = Y[j]; B.pts[q++] = Z[k]; } }
    if ((kind === 'STRUCTURED_POINTS' || kind === 'RECTILINEAR_GRID' || kind === 'STRUCTURED_GRID') && dims) structuredCells(B, dims);
    if (kind === 'POLYDATA') polyCells(B, polys);
    if (!B.pts) throw new Error('No points found in ' + name);
    return finish(B);
  }
  function structuredCells(B, dims) {
    const [nx, ny, nz] = dims, id = (i, j, k) => i + nx * (j + ny * k), T = [], C = [];
    const cx = Math.max(1, nx - 1), cy = Math.max(1, ny - 1), cz = Math.max(1, nz - 1), d3 = [nx, ny, nz].filter(v => v > 1).length;
    for (let k = 0; k < cz; k++) for (let j = 0; j < cy; j++) for (let i = 0; i < cx; i++) {
      if (d3 === 3) { T.push(12); C.push(id(i, j, k), id(i + 1, j, k), id(i + 1, j + 1, k), id(i, j + 1, k), id(i, j, k + 1), id(i + 1, j, k + 1), id(i + 1, j + 1, k + 1), id(i, j + 1, k + 1)); }
      else if (d3 === 2) { const a = nx > 1 ? [1, 0, 0] : [0, 1, 0], b = nz > 1 ? [0, 0, 1] : [0, 1, 0]; const o = (u, v) => id(i + a[0] * u + b[0] * v, j + a[1] * u + b[1] * v, k + a[2] * u + b[2] * v); T.push(9); C.push(o(0, 0), o(1, 0), o(1, 1), o(0, 1)); }
    }
    B.types = Uint8Array.from(T); B.conn = Int32Array.from(C); const per = d3 === 3 ? 8 : 4; B.offsets = new Int32Array(T.length + 1); for (let i = 0; i <= T.length; i++) B.offsets[i] = i * per;
  }
  function polyCells(B, polys) {
    const T = [], O = [0], C = [];
    polys.forEach(({ W, offsets, conn }) => { const nc = offsets.length - 1;
      for (let i = 0; i < nc; i++) { const a = offsets[i], b = offsets[i + 1], k = b - a;
        if (W === 'TRIANGLE_STRIPS') { for (let j = 0; j + 2 < k; j++) { T.push(5); if (j % 2) C.push(conn[a + j + 1], conn[a + j], conn[a + j + 2]); else C.push(conn[a + j], conn[a + j + 1], conn[a + j + 2]); O.push(C.length); } continue; }
        T.push(W === 'POLYGONS' ? (k === 3 ? 5 : k === 4 ? 9 : 7) : W === 'LINES' ? 4 : 2); for (let j = a; j < b; j++) C.push(conn[j]); O.push(C.length); } });
    B.types = Uint8Array.from(T); B.offsets = Int32Array.from(O); B.conn = Int32Array.from(C);
  }
  function finish(B) {
    B.pts = Float32Array.from(B.pts); const np = B.pts.length / 3;
    if (!B.types) { B.types = new Uint8Array(0); B.offsets = new Int32Array(1); B.conn = new Int32Array(0); }
    if (B.offsets.length !== B.types.length + 1) throw new Error('The cell list and the cell types do not match');
    for (let i = 0; i < B.conn.length; i++) if (B.conn[i] < 0 || B.conn[i] >= np) throw new Error('A cell refers to point ' + B.conn[i] + ', but the file has ' + np + ' points');
    const nc = B.types.length; [['pd', np], ['cd', nc]].forEach(([k, m]) => Object.keys(B[k]).forEach(a => { if (B[k][a].data.length !== m * B[k][a].nc) delete B[k][a]; }));
    return B;
  }

  /* ---------- XML .vtu / .vtp / .vts ---------- */
  function xmlTree(text) {
    const root = { tag: '#', at: {}, ch: [], text: '' }, st = [root], re = /<(\/?)([A-Za-z_][\w.-]*)((?:\s+[\w:.-]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>|<\?[\s\S]*?\?>|<!--[\s\S]*?-->/g; let m, last = 0;
    while ((m = re.exec(text))) { const top = st[st.length - 1]; if (m.index > last) top.text += text.slice(last, m.index); last = re.lastIndex; if (!m[2]) continue;
      if (m[1]) { if (st.length > 1) st.pop(); continue; }
      const at = {}; m[3].replace(/([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g, (_, k, a, b) => { at[k] = a != null ? a : b; });
      const node = { tag: m[2], at, ch: [], text: '' }; top.ch.push(node); if (!m[4]) st.push(node); }
    return root;
  }
  const find = (n, tag) => n.ch.find(c => c.tag === tag), all = (n, tag) => n.ch.filter(c => c.tag === tag);
  const b64 = s => { s = s.replace(/[^A-Za-z0-9+/=]/g, ''); if (typeof atob === 'function') { const bin = atob(s), o = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) o[i] = bin.charCodeAt(i); return o; } return Uint8Array.from(Buffer.from(s, 'base64')); };
  async function inflate(u8) { const ds = new DecompressionStream('deflate'), w = ds.writable.getWriter(); w.write(u8); w.close(); return new Uint8Array(await new Response(ds.readable).arrayBuffer()); }
  async function xml(u8, name) {
    let ai = -1; { const pat = [60, 65, 112, 112, 101, 110, 100, 101, 100, 68, 97, 116, 97]; outer: for (let i = 0; i + pat.length < u8.length; i++) { if (u8[i] !== 60) continue; for (let j = 1; j < pat.length; j++) if (u8[i + j] !== pat[j]) continue outer; ai = i; break; } }
    let text, app = null, appEnc = 'raw';
    if (ai >= 0) { const tagEnd = u8.indexOf(62, ai); const tag = TD.decode(u8.subarray(ai, tagEnd + 1)); appEnc = (/encoding="(\w+)"/.exec(tag) || [, 'raw'])[1]; const us = u8.indexOf(95, tagEnd); app = u8.subarray(us + 1); text = TD.decode(u8.subarray(0, ai)); }
    else text = TD.decode(u8);
    const tree = xmlTree(text), F = find(tree, 'VTKFile'); if (!F) throw new Error('This is not a VTK XML file (no VTKFile element)');
    const little = (F.at.byte_order || 'LittleEndian') === 'LittleEndian', hType = F.at.header_type || 'UInt32', hs = SIZE[hType], comp = !!F.at.compressor && F.at.compressor !== '';
    if (comp && !/ZLib/i.test(F.at.compressor)) throw new Error('Compression "' + F.at.compressor + '" is not supported; write the file uncompressed or with zlib');
    const rdH = (u, o) => Number(hs === 8 ? new DataView(u.buffer, u.byteOffset + o, 8).getBigUint64(0, little) : new DataView(u.buffer, u.byteOffset + o, 4).getUint32(0, little));
    async function payload(u, o) { /* raw bytes holding a header and data at offset o; returns the data bytes */
      if (!comp) { const nb = rdH(u, o); return u.subarray(o + hs, o + hs + nb); }
      const nb = rdH(u, o), bs = rdH(u, o + hs), lbs = rdH(u, o + 2 * hs); let q = o + (3 + nb) * hs; const parts = []; let tot = 0;
      for (let i = 0; i < nb; i++) { const cs = rdH(u, o + (3 + i) * hs); const d = await inflate(u.subarray(q, q + cs)); q += cs; parts.push(d); tot += d.length; }
      void bs; void lbs; const out = new Uint8Array(tot); let k = 0; parts.forEach(d => { out.set(d, k); k += d.length; }); return out; }
    async function b64payload(s) { s = s.replace(/[^A-Za-z0-9+/=]/g, '');
      if (!comp) { const h = b64(s.slice(0, Math.ceil(hs / 3) * 4)), nb = rdH(h, 0); return payload(b64(s.slice(0, Math.ceil((hs + nb) / 3) * 4)), 0); }
      const h0 = b64(s.slice(0, Math.ceil(3 * hs / 3) * 4)); const nb = rdH(h0, 0), hb = (3 + nb) * hs, hl = Math.ceil(hb / 3) * 4, hdr = b64(s.slice(0, hl));
      let tot = 0; for (let i = 0; i < nb; i++) tot += rdH(hdr, (3 + i) * hs); const data = b64(s.slice(hl, hl + Math.ceil(tot / 3) * 4)), u = new Uint8Array(hb + data.length); u.set(hdr.subarray(0, hb)); u.set(data, hb); return payload(u, 0); }
    let appText = null;
    async function readArray(D, count) {
      const type = D.at.type, nc = +(D.at.NumberOfComponents || 1), f = D.at.format || 'ascii', n = count != null ? count * nc : null;
      let bytes;
      if (f === 'ascii') { const t = new TextEncoder().encode(D.text); const tmp = []; let p = 0; const one = [0]; while (true) { while (p < t.length && t[p] <= 32) p++; if (p >= t.length) break; p = numbers(t, p, 1, one); tmp.push(one[0]); } return { nc, data: Float64Array.from(tmp) }; }
      if (f === 'binary') bytes = await b64payload(D.text);
      else if (f === 'appended') { const off = +D.at.offset; if (!app) throw new Error('Appended data is missing'); if (appEnc === 'base64') { if (appText == null) appText = TD.decode(app).replace(/<\/AppendedData>[\s\S]*$/, ''); bytes = await b64payload(appText.slice(off)); } else bytes = await payload(app, off); }
      else throw new Error('Data format "' + f + '" is not supported');
      const sz = SIZE[type]; const m = Math.floor(bytes.length / sz), out = new Float64Array(m), al = new Uint8Array(bytes); binary(al, 0, m, type, little, out); void n; return { nc, data: out };
    }
    const kind = F.at.type, K = find(F, kind); if (!K) throw new Error('No ' + kind + ' element in ' + name);
    if (!['UnstructuredGrid', 'PolyData', 'StructuredGrid'].includes(kind)) throw new Error(kind + ' files are not supported yet (use UnstructuredGrid .vtu, PolyData .vtp or StructuredGrid .vts)');
    const blocks = [];
    for (const P of all(K, 'Piece')) {
      const B = { name: name + (all(K, 'Piece').length > 1 ? ' (' + (blocks.length + 1) + ')' : ''), pts: null, types: null, offsets: null, conn: null, pd: {}, cd: {} };
      const np = +P.at.NumberOfPoints, PT = find(P, 'Points'); B.pts = (await readArray(find(PT, 'DataArray'), np)).data;
      if (kind === 'UnstructuredGrid') { const C = find(P, 'Cells'), arr = nm => C.ch.find(d => d.at.Name === nm);
        const cn = (await readArray(arr('connectivity'))).data, of = (await readArray(arr('offsets'))).data, ty = (await readArray(arr('types'))).data;
        B.conn = Int32Array.from(cn); B.types = Uint8Array.from(ty); B.offsets = new Int32Array(of.length + 1); for (let i = 0; i < of.length; i++) B.offsets[i + 1] = of[i];
        if (arr('faces')) B.poly = { faces: Int32Array.from((await readArray(arr('faces'))).data), fo: Int32Array.from((await readArray(arr('faceoffsets'))).data) }; }
      else if (kind === 'PolyData') { const polys = [];
        for (const [tag, W] of [['Polys', 'POLYGONS'], ['Strips', 'TRIANGLE_STRIPS']]) { const S = find(P, tag); if (!S || !+(P.at['NumberOf' + tag] || 0)) continue; const arr = nm => S.ch.find(d => d.at.Name === nm);
          const cn = Int32Array.from((await readArray(arr('connectivity'))).data), of = (await readArray(arr('offsets'))).data, o = new Int32Array(of.length + 1); for (let i = 0; i < of.length; i++) o[i + 1] = of[i]; polys.push({ W, offsets: o, conn: cn }); }
        polyCells(B, polys); }
      else { const ext = (P.at.Extent || K.at.WholeExtent).trim().split(/\s+/).map(Number); structuredCells(B, [ext[1] - ext[0] + 1, ext[3] - ext[2] + 1, ext[5] - ext[4] + 1]); }
      for (const [tag, key] of [['PointData', 'pd'], ['CellData', 'cd']]) { const D = find(P, tag); if (!D) continue; for (const A of all(D, 'DataArray')) { if (!A.at.Name || A.at.type === 'String') continue; try { const r = await readArray(A); B[key][A.at.Name] = { nc: r.nc, data: Float32Array.from(r.data) }; } catch (e) { /* skip unreadable array */ } } }
      blocks.push(finish(B));
    }
    return blocks;
  }
  async function parse(name, buf) {
    const u8 = new Uint8Array(buf); let s = 0; while (s < u8.length && u8[s] <= 32) s++;
    if (u8[s] === 60) return xml(u8, name);
    if (u8[s] === 35) return [legacy(u8, name)];
    throw new Error(name + ' is not a VTK file this viewer can read (legacy .vtk, or XML .vtu, .vtp, .vts)');
  }

  /* ---------- outer surface ---------- */
  const FACES = { 10: [[0, 1, 3], [1, 2, 3], [2, 0, 3], [0, 2, 1]], 12: [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]],
    13: [[0, 1, 2], [3, 5, 4], [0, 3, 4, 1], [1, 4, 5, 2], [2, 5, 3, 0]], 14: [[0, 3, 2, 1], [0, 1, 4], [1, 2, 4], [2, 3, 4], [3, 0, 4]] };
  FACES[11] = FACES[12].map(f => f.map(i => [0, 1, 3, 2, 4, 5, 7, 6][i])); /* voxel numbering */
  const LIN = { 24: 10, 25: 12, 26: 13, 27: 14, 29: 12, 32: 13, 33: 12, 22: 5, 23: 9, 28: 9, 30: 5, 69: 5, 70: 9, 71: 10, 72: 12 }; /* quadratic and Lagrange cells: corner nodes only */
  function cellNodes(B, c) { const a = B.offsets[c]; let t = B.types[c]; t = LIN[t] || t; return { t, a, n: B.offsets[c + 1] - a }; }
  function surface(B) {
    const np = B.pts.length / 3, nc = B.types.length, head = new Int32Array(np).fill(-1);
    let cap = 1 << 16, fc = new Int32Array(cap), fl = new Uint8Array(cap), k2 = new Int32Array(cap), k3 = new Int32Array(cap), nx = new Int32Array(cap), dup = new Uint8Array(cap), nf = 0;
    const grow = () => { cap *= 2; const g = (A, T) => { const b = new T(cap); b.set(A); return b; }; fc = g(fc, Int32Array); fl = g(fl, Uint8Array); k2 = g(k2, Int32Array); k3 = g(k3, Int32Array); nx = g(nx, Int32Array); dup = g(dup, Uint8Array); };
    const tri = [], tc = [], s = [0, 0, 0, 0], E = new Map(), ed = []; let poly = 0, skipped = 0, d3 = 0;
    const emit = (ids, c) => { for (let j = 1; j + 1 < ids.length; j++) { tri.push(ids[0], ids[j], ids[j + 1]); tc.push(c); }
      for (let j = 0; j < ids.length; j++) { let a = ids[j], b = ids[(j + 1) % ids.length]; if (a > b) { const x = a; a = b; b = x; } const k = a * np + b; if (!E.has(k)) { E.set(k, 1); ed.push(a, b); } } };
    for (let c = 0; c < nc; c++) {
      const { t, a, n } = cellNodes(B, c), FS = FACES[t];
      if (FS) { d3++;
        for (let f = 0; f < FS.length; f++) { const F = FS[f], m = F.length; for (let j = 0; j < m; j++) s[j] = B.conn[a + F[j]]; if (m === 3) s[3] = 2147483647;
          /* sort 4 */ for (let i = 1; i < 4; i++) { const v = s[i]; let j = i - 1; while (j >= 0 && s[j] > v) { s[j + 1] = s[j]; j--; } s[j + 1] = v; }
          let e = head[s[0]], hit = -1; while (e >= 0) { if (k2[e] === s[1] && k3[e] === s[2]) { hit = e; break; } e = nx[e]; }
          if (hit >= 0) { dup[hit] = 1; continue; }
          if (nf >= cap) grow(); fc[nf] = c; fl[nf] = f; k2[nf] = s[1]; k3[nf] = s[2]; nx[nf] = head[s[0]]; head[s[0]] = nf; dup[nf] = 0; nf++; } }
      else if (t === 5 || t === 9 || t === 7) { const ids = []; for (let j = 0; j < (t === 5 ? 3 : t === 9 ? 4 : n); j++) ids.push(B.conn[a + j]); emit(ids, c); }
      else if (t === 8) emit([0, 1, 3, 2].map(j => B.conn[a + j]), c);
      else if (t === 42) poly++; else skipped++;
    }
    for (let f = 0; f < nf; f++) if (!dup[f]) { const c = fc[f], { t, a } = cellNodes(B, c); emit(FACES[t][fl[f]].map(j => B.conn[a + j]), c); }
    const T = tri.length / 3, pos = new Float32Array(T * 9), pid = Int32Array.from(tri), cid = Int32Array.from(tc);
    for (let i = 0; i < tri.length; i++) { const q = tri[i] * 3; pos[i * 3] = B.pts[q]; pos[i * 3 + 1] = B.pts[q + 1]; pos[i * 3 + 2] = B.pts[q + 2]; }
    const edges = new Float32Array(ed.length * 3); for (let i = 0; i < ed.length; i++) { const q = ed[i] * 3; edges[i * 3] = B.pts[q]; edges[i * 3 + 1] = B.pts[q + 1]; edges[i * 3 + 2] = B.pts[q + 2]; }
    return { pos, pid, cid, edges, poly, skipped, d3 };
  }

  /* ---------- slice by a plane: cells split into tetrahedra, marching tetrahedra ---------- */
  const TETS = { 10: [[0, 1, 2, 3]], 12: [[0, 1, 2, 6], [0, 2, 3, 6], [0, 3, 7, 6], [0, 7, 4, 6], [0, 4, 5, 6], [0, 5, 1, 6]], 13: [[0, 1, 2, 3], [1, 2, 3, 4], [2, 3, 4, 5]], 14: [[0, 1, 2, 4], [0, 2, 3, 4]] };
  TETS[11] = TETS[12].map(f => f.map(i => [0, 1, 3, 2, 4, 5, 7, 6][i]));
  function slice(B, nrm, d0) {
    const P = B.pts, np = P.length / 3, d = new Float32Array(np), nc = B.types.length;
    for (let i = 0; i < np; i++) d[i] = P[3 * i] * nrm[0] + P[3 * i + 1] * nrm[1] + P[3 * i + 2] * nrm[2] - d0;
    const pos = [], ia = [], ib = [], tt = [], cid = [];
    const vert = (a, b) => { const t = d[a] / (d[a] - d[b]); ia.push(a); ib.push(b); tt.push(t); for (let k = 0; k < 3; k++) pos.push(P[3 * a + k] + (P[3 * b + k] - P[3 * a + k]) * t); };
    for (let c = 0; c < nc; c++) {
      const { t, a, n } = cellNodes(B, c), TS = TETS[t]; if (!TS) continue;
      let mn = Infinity, mx = -Infinity; for (let j = 0; j < n && j < 8; j++) { const v = d[B.conn[a + j]]; if (v < mn) mn = v; if (v > mx) mx = v; } if (mn > 0 || mx <= 0) continue;
      for (const T4 of TS) { const v = T4.map(j => B.conn[a + j]), neg = v.filter(i => d[i] <= 0), pz = v.filter(i => d[i] > 0);
        if (!neg.length || !pz.length) continue;
        if (neg.length === 1 || pz.length === 1) { const one = neg.length === 1 ? neg[0] : pz[0], o = neg.length === 1 ? pz : neg; vert(one, o[0]); vert(one, o[1]); vert(one, o[2]); cid.push(c); }
        else { vert(neg[0], pz[0]); vert(neg[0], pz[1]); vert(neg[1], pz[1]); cid.push(c); vert(neg[0], pz[0]); vert(neg[1], pz[1]); vert(neg[1], pz[0]); cid.push(c); } }
    }
    return { pos: Float32Array.from(pos), ia: Int32Array.from(ia), ib: Int32Array.from(ib), t: Float32Array.from(tt), cid: Int32Array.from(cid) };
  }
  /* ---------- find the cell holding each of a set of points (for plot over line) ---------- */
  function grid(B) {
    if (B.grid) return B.grid; const P = B.pts, nc = B.types.length, bb = bounds(P), n = Math.max(1, Math.min(96, Math.round(Math.cbrt(nc) / 1.5)));
    const ext = [0, 1, 2].map(k => Math.max(1e-30, bb[2 * k + 1] - bb[2 * k])), D = [n, n, n].map((v, k) => ext[k] < 1e-9 * Math.max(...ext) ? 1 : v);
    const bin = (v, k) => Math.max(0, Math.min(D[k] - 1, Math.floor((v - bb[2 * k]) / ext[k] * D[k])));
    const lo = new Int32Array(nc * 3), hi = new Int32Array(nc * 3), cnt = new Int32Array(D[0] * D[1] * D[2] + 1);
    for (let c = 0; c < nc; c++) { const { t, a, n: m } = cellNodes(B, c); if (!TETS[t]) { lo[3 * c] = 1; hi[3 * c] = 0; continue; }
      const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity]; for (let j = 0; j < m && j < 8; j++) { const q = B.conn[a + j] * 3; for (let k = 0; k < 3; k++) { const v = P[q + k]; if (v < mn[k]) mn[k] = v; if (v > mx[k]) mx[k] = v; } }
      for (let k = 0; k < 3; k++) { lo[3 * c + k] = bin(mn[k], k); hi[3 * c + k] = bin(mx[k], k); }
      for (let z = lo[3 * c + 2]; z <= hi[3 * c + 2]; z++) for (let y = lo[3 * c + 1]; y <= hi[3 * c + 1]; y++) for (let x = lo[3 * c]; x <= hi[3 * c]; x++) cnt[x + D[0] * (y + D[1] * z) + 1]++; }
    for (let i = 1; i < cnt.length; i++) cnt[i] += cnt[i - 1]; const list = new Int32Array(cnt[cnt.length - 1]), fill = cnt.slice(0, -1);
    for (let c = 0; c < nc; c++) { if (lo[3 * c] > hi[3 * c]) continue; for (let z = lo[3 * c + 2]; z <= hi[3 * c + 2]; z++) for (let y = lo[3 * c + 1]; y <= hi[3 * c + 1]; y++) for (let x = lo[3 * c]; x <= hi[3 * c]; x++) list[fill[x + D[0] * (y + D[1] * z)]++] = c; }
    return (B.grid = { bb, ext, D, cnt, list, bin });
  }
  function locate(B, pts) {
    const g = grid(B), P = B.pts, n = pts.length / 3, cell = new Int32Array(n).fill(-1), ids = new Int32Array(4 * n), w = new Float32Array(4 * n);
    for (let i = 0; i < n; i++) { const x = pts[3 * i], y = pts[3 * i + 1], z = pts[3 * i + 2], tol = 1e-6;
      if (x < g.bb[0] - tol * g.ext[0] || x > g.bb[1] + tol * g.ext[0] || y < g.bb[2] - tol * g.ext[1] || y > g.bb[3] + tol * g.ext[1] || z < g.bb[4] - tol * g.ext[2] || z > g.bb[5] + tol * g.ext[2]) continue;
      const b = g.bin(x, 0) + g.D[0] * (g.bin(y, 1) + g.D[1] * g.bin(z, 2));
      search: for (let q = g.cnt[b]; q < g.cnt[b + 1]; q++) { const c = g.list[q], { t, a } = cellNodes(B, c);
        for (const T4 of TETS[t]) { const v = T4.map(j => B.conn[a + j]), p0 = 3 * v[0];
          const m = [0, 1, 2].map(r => [P[3 * v[1] + r] - P[p0 + r], P[3 * v[2] + r] - P[p0 + r], P[3 * v[3] + r] - P[p0 + r]]), rhs = [x - P[p0], y - P[p0 + 1], z - P[p0 + 2]];
          const det = m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]); if (Math.abs(det) < 1e-300) continue;
          const sol = [0, 1, 2].map(col => { const mm = m.map((row, r) => row.map((e, k) => k === col ? rhs[r] : e)); return (mm[0][0] * (mm[1][1] * mm[2][2] - mm[1][2] * mm[2][1]) - mm[0][1] * (mm[1][0] * mm[2][2] - mm[1][2] * mm[2][0]) + mm[0][2] * (mm[1][0] * mm[2][1] - mm[1][1] * mm[2][0])) / det; });
          const l0 = 1 - sol[0] - sol[1] - sol[2], e = -1e-7; if (l0 < e || sol[0] < e || sol[1] < e || sol[2] < e) continue;
          cell[i] = c; ids.set(v, 4 * i); w.set([l0, sol[0], sol[1], sol[2]], 4 * i); break search; } } }
    return { cell, ids, w };
  }
  function bounds(P) { const b = [Infinity, -Infinity, Infinity, -Infinity, Infinity, -Infinity]; for (let i = 0; i < P.length; i += 3) for (let k = 0; k < 3; k++) { const v = P[i + k]; if (v < b[2 * k]) b[2 * k] = v; if (v > b[2 * k + 1]) b[2 * k + 1] = v; } return b; }
  function typeCount(B) { const m = {}; B.types.forEach(t => { m[t] = (m[t] || 0) + 1; }); return m; }

  /* ---------- demo: exact potential flow round a sphere, written as a binary legacy VTK file ---------- */
  function demo() {
    const a = 0.5, Uinf = 1, NR = 22, NT = 30, NP = 44, R1 = 4, r = i => a * Math.pow(R1 / a, Math.pow(i / NR, 1.15));
    const pts = [], idx = (i, j, k) => j === 0 ? poleA[i] : j === NT ? poleB[i] : ring[i][j][k % NP];
    const poleA = [], poleB = [], ring = [];
    for (let i = 0; i <= NR; i++) { const R = r(i); poleA[i] = pts.length / 3; pts.push(R, 0, 0); ring[i] = [];
      for (let j = 1; j < NT; j++) { const th = Math.PI * j / NT; ring[i][j] = []; for (let k = 0; k < NP; k++) { const ph = 2 * Math.PI * k / NP; ring[i][j][k] = pts.length / 3; pts.push(R * Math.cos(th), R * Math.sin(th) * Math.cos(ph), R * Math.sin(th) * Math.sin(ph)); } }
      poleB[i] = pts.length / 3; pts.push(-R, 0, 0); }
    const cells = [], types = [];
    for (let i = 0; i < NR; i++) for (let j = 0; j < NT; j++) for (let k = 0; k < NP; k++) {
      if (j === 0) { cells.push([idx(i, 0, 0), idx(i, 1, k), idx(i, 1, k + 1), idx(i + 1, 0, 0), idx(i + 1, 1, k), idx(i + 1, 1, k + 1)]); types.push(13); }
      else if (j === NT - 1) { cells.push([idx(i, j, k), idx(i, NT, 0), idx(i, j, k + 1), idx(i + 1, j, k), idx(i + 1, NT, 0), idx(i + 1, j, k + 1)]); types.push(13); }
      else { cells.push([idx(i, j, k), idx(i, j, k + 1), idx(i, j + 1, k + 1), idx(i, j + 1, k), idx(i + 1, j, k), idx(i + 1, j, k + 1), idx(i + 1, j + 1, k + 1), idx(i + 1, j + 1, k)]); types.push(12); } }
    const vel = (x, y, z) => { const R = Math.hypot(x, y, z), a3 = a * a * a / (R * R * R), ct = x / R, st = Math.hypot(y, z) / R, ur = Uinf * ct * (1 - a3), ut = -Uinf * st * (1 + a3 / 2), cp = Math.hypot(y, z) > 1e-12 ? [y / Math.hypot(y, z), z / Math.hypot(y, z)] : [0, 0];
      return [ur * ct - ut * st, (ur * st + ut * ct) * cp[0], (ur * st + ut * ct) * cp[1]]; };
    const np = pts.length / 3, nc = cells.length, pU = [], pp = [];
    for (let q = 0; q < np; q++) { const u = vel(pts[3 * q], pts[3 * q + 1], pts[3 * q + 2]); pU.push(...u); pp.push(0.5 * (Uinf * Uinf - (u[0] * u[0] + u[1] * u[1] + u[2] * u[2]))); }
    const cU = [], cpp = []; cells.forEach(cl => { let x = 0, y = 0, z = 0; cl.forEach(q => { x += pts[3 * q]; y += pts[3 * q + 1]; z += pts[3 * q + 2]; }); x /= cl.length; y /= cl.length; z /= cl.length; const u = vel(x, y, z); cU.push(...u); cpp.push(0.5 * (Uinf * Uinf - (u[0] * u[0] + u[1] * u[1] + u[2] * u[2]))); });
    /* binary legacy writer, big-endian, like foamToVTK -legacy */
    const parts = [], enc = s => parts.push(new TextEncoder().encode(s)), f32 = a => { const b = new DataView(new ArrayBuffer(a.length * 4)); a.forEach((v, i) => b.setFloat32(i * 4, v, false)); parts.push(new Uint8Array(b.buffer)); enc('\n'); }, i32 = a => { const b = new DataView(new ArrayBuffer(a.length * 4)); a.forEach((v, i) => b.setInt32(i * 4, v, false)); parts.push(new Uint8Array(b.buffer)); enc('\n'); };
    enc('# vtk DataFile Version 2.0\nPotential flow round a sphere (exact), Vyadh demo\nBINARY\nDATASET UNSTRUCTURED_GRID\n');
    enc(`POINTS ${np} float\n`); f32(pts);
    const flat = []; cells.forEach(cl => flat.push(cl.length, ...cl)); enc(`CELLS ${nc} ${flat.length}\n`); i32(flat);
    enc(`CELL_TYPES ${nc}\n`); i32(types);
    enc(`CELL_DATA ${nc}\nFIELD attributes 2\np 1 ${nc} float\n`); f32(cpp); enc(`U 3 ${nc} float\n`); f32(cU);
    enc(`POINT_DATA ${np}\nFIELD attributes 2\np 1 ${np} float\n`); f32(pp); enc(`U 3 ${np} float\n`); f32(pU);
    const join = P => { let L = 0; P.forEach(p => L += p.length); const out = new Uint8Array(L); let o = 0; P.forEach(p => { out.set(p, o); o += p.length; }); return out.buffer; };
    const vol = join(parts.splice(0));
    /* the wall patch, as foamToVTK writes it: polygons on the sphere with point data */
    const wp = [], map = new Map(); for (let j = 0; j <= NT; j++) for (let k = 0; k < (j === 0 || j === NT ? 1 : NP); k++) { const g = idx(0, j, k); if (!map.has(g)) { map.set(g, wp.length / 3); wp.push(pts[3 * g], pts[3 * g + 1], pts[3 * g + 2]); } }
    const L = g => map.get(g), poly = [];
    for (let j = 0; j < NT; j++) for (let k = 0; k < NP; k++) { if (j === 0) poly.push([L(idx(0, 0, 0)), L(idx(0, 1, k + 1)), L(idx(0, 1, k))]); else if (j === NT - 1) poly.push([L(idx(0, j, k)), L(idx(0, j, k + 1)), L(idx(0, NT, 0))]); else poly.push([L(idx(0, j, k)), L(idx(0, j, k + 1)), L(idx(0, j + 1, k + 1)), L(idx(0, j + 1, k))]); }
    const wpp = [], wU = []; for (let q = 0; q < wp.length / 3; q++) { const u = vel(wp[3 * q], wp[3 * q + 1], wp[3 * q + 2]); wU.push(...u); wpp.push(0.5 * (Uinf * Uinf - (u[0] * u[0] + u[1] * u[1] + u[2] * u[2]))); }
    const fl = []; poly.forEach(c => fl.push(c.length, ...c));
    enc('# vtk DataFile Version 2.0\nsphere wall patch, Vyadh demo\nBINARY\nDATASET POLYDATA\n'); enc(`POINTS ${wp.length / 3} float\n`); f32(wp); enc(`POLYGONS ${poly.length} ${fl.length}\n`); i32(fl);
    enc(`POINT_DATA ${wp.length / 3}\nFIELD attributes 2\np 1 ${wp.length / 3} float\n`); f32(wpp); enc(`U 3 ${wp.length / 3} float\n`); f32(wU);
    return [{ name: 'sphere-flow_internal.vtk', buf: vol }, { name: 'sphere-wall.vtk', buf: join(parts) }];
  }
  G.VVTK = { parse, surface, slice, locate, bounds, typeCount, demo };
})(typeof window !== 'undefined' ? window : self);
