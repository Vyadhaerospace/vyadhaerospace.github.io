/* Camera-like finish for the 3D scenes: soft contact shadows (ambient occlusion), a little lens bloom on the sun and
   bright highlights, filmic tone mapping, a gentle lens vignette and fine film grain. Also loads a real photographed sky
   (HDR panorama, CC0 from Poly Haven) for light and reflections. Quality drops itself on slow graphics chips. */
import * as THREE from './three.module.min.js?v=4d8e72af';
import { EffectComposer, RenderPass, ShaderPass, GTAOPass, UnrealBloomPass, OutputPass, RGBELoader } from './sstpp.js?v=5869fd83';

const FILM = {
  uniforms: { tDiffuse: { value: null }, t: { value: 0 }, vig: { value: 0.22 }, grain: { value: 0.028 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: 'uniform sampler2D tDiffuse; uniform float t,vig,grain; varying vec2 vUv;\n' +
    'float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }\n' +
    'void main(){ vec2 d=vUv-.5; vec3 c=texture2D(tDiffuse,vUv).rgb; c*=1.-vig*smoothstep(.18,.62,length(d*vec2(1.,.8)));\n' +
    ' float n=(h(gl_FragCoord.xy+fract(t*7.13)*97.)+h(gl_FragCoord.yx*1.37+fract(t*3.71)*53.))-1.; c+=n*grain*(1.-.55*c); gl_FragColor=vec4(c,1.); }'
};

/* the photographed sky: background, light and reflections */
export function loadSky(renderer, url) {
  return new Promise((ok, bad) => new RGBELoader().load(url, tex => {
    tex.mapping = THREE.EquirectangularReflectionMapping;
    const pm = new THREE.PMREMGenerator(renderer), env = pm.fromEquirectangular(tex).texture; pm.dispose();
    ok({ tex, env });
  }, undefined, bad));
}

export function makePost(renderer, scene, camera, o = {}) {
  const Q = location.search; if (/noao/.test(Q)) o.ao = false; if (/nobloom/.test(Q)) o.bloom = false;
  const s = renderer.getSize(new THREE.Vector2()), pr = renderer.getPixelRatio();
  const rt = new THREE.WebGLRenderTarget(s.x * pr, s.y * pr, { type: THREE.HalfFloatType, samples: renderer.capabilities.isWebGL2 ? 4 : 0 });
  const comp = new EffectComposer(renderer, rt);
  comp.addPass(new RenderPass(scene, camera));
  let ao = null, bloom = null;
  if (o.ao) {
    ao = new GTAOPass(scene, camera, Math.round(s.x * pr * 0.75), Math.round(s.y * pr * 0.75));
    ao.updateGtaoMaterial(Object.assign({ radius: 0.5, distanceExponent: 1, thickness: 1, scale: 1, samples: 12, distanceFallOff: 1 }, o.aoParams || {}));
    ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 4, normalPhi: 4, radius: 8, radiusExponent: 1.4, rings: 2, samples: 16 });
    ao.blendIntensity = o.aoAmount == null ? 1 : o.aoAmount;
    const sz = ao.setSize.bind(ao); ao.setSize = (w, h) => sz(Math.max(2, Math.round(w * 0.75)), Math.max(2, Math.round(h * 0.75))); /* three-quarter resolution: clean edges at about half the cost */
    /* glows, sun patches, sprites and the sky dome do not shade anything */
    ao.overrideVisibility = function () { const c = this._visibilityCache; this.scene.traverse(x => { c.set(x, x.visible); const m = x.material;
      if (x.isPoints || x.isLine || x.isSprite || x.userData.noAO || (m && !Array.isArray(m) && (m.transparent || m.depthWrite === false))) x.visible = false; }); };
    /* the depth and normal pass sees each surface as drawn: cut-out holes (the windows in the sidewall) stay holes, and a
       thin two-sided panel always shows its normal towards the camera, whichever way its triangles are wound */
    const NV = 'uniform mat3 uvT; varying vec2 vUv; varying vec3 vN, vV; void main(){ vec3 n=normal, p=position;\n#ifdef USE_INSTANCING\n n=mat3(instanceMatrix)*n; p=(instanceMatrix*vec4(p,1.)).xyz;\n#endif\n vN=normalMatrix*n; vec4 mv=modelViewMatrix*vec4(p,1.); vV=mv.xyz; vUv=(uvT*vec3(uv,1.)).xy; gl_Position=projectionMatrix*mv; }';
    const NF = 'uniform sampler2D aMap; uniform float cut; varying vec2 vUv; varying vec3 vN, vV; void main(){\n#ifdef CUT\n if(texture2D(aMap,vUv).g<cut) discard;\n#endif\n vec3 n=normalize(vN); if(dot(n,-vV)<0.) n=-n; gl_FragColor=vec4(n*.5+.5,1.); }';
    const nm = ao.normalMaterial, mats = new Map(), cuts = new WeakMap();
    const nmat = (side, m) => { const c = m && m.alphaTest > 0 && m.alphaMap; let n = c ? cuts.get(m) : mats.get(side); if (n) return n;
      n = new THREE.ShaderMaterial({ side, defines: c ? { CUT: 1 } : {}, uniforms: { aMap: { value: c ? m.alphaMap : null }, cut: { value: c ? m.alphaTest : 0.5 }, uvT: { value: c ? m.alphaMap.matrix : new THREE.Matrix3() } }, vertexShader: NV, fragmentShader: NF });
      if (c) cuts.set(m, n); else mats.set(side, n); return n; };
    const ro = ao.renderOverride.bind(ao), sw = [];
    ao.renderOverride = function (r, mat, rt, cc, ca) {
      if (mat !== nm) return ro(r, mat, rt, cc, ca);
      this.scene.traverse(x => { const m = x.material; if (!x.isMesh || !x.visible || !m || Array.isArray(m)) return; sw.push(x, m); x.material = nmat(m.side, m); });
      const oc = r.getClearColor(new THREE.Color()), oa = r.getClearAlpha(), ac = r.autoClear;
      r.setRenderTarget(rt); r.autoClear = false; r.setClearColor(cc); r.setClearAlpha(ca); r.clear(); r.render(this.scene, this.camera); r.autoClear = ac; r.setClearColor(oc); r.setClearAlpha(oa);
      for (let i = 0; i < sw.length; i += 2) sw[i].material = sw[i + 1]; sw.length = 0;
    };
    const dbg = /aoout=(\d)/.exec(Q); if (dbg) ao.output = +dbg[1];
    comp.addPass(ao);
  }
  if (o.bloom !== false) { const b = o.bloom || {}; bloom = new UnrealBloomPass(new THREE.Vector2(s.x / 2, s.y / 2), b.strength || 0.3, b.radius || 0.55, b.threshold || 1.3); comp.addPass(bloom); }
  comp.addPass(new OutputPass());
  const film = new ShaderPass(FILM); if (o.vignette != null) film.uniforms.vig.value = o.vignette; comp.addPass(film);
  /* if the graphics chip cannot keep up, drop the occlusion first, then the bloom, then the whole finish */
  let n = 0, acc = 0, last = 0, stage = 0, off = false; const KEEP = /[?&]hq/.test(location.search); if (/[?&]nopost/.test(location.search)) off = true;
  const P = {
    get on() { return !off; },
    render(t) {
      const now = performance.now(); if (last) { const d = now - last; if (d < 200) { acc += d; n++; } } last = now;
      if (n >= 90 && !KEEP) { const avg = acc / n; n = 0; acc = 0;
        if (avg > 24) { if (stage === 0 && ao) { ao.enabled = false; stage = 1; } else if (stage <= 1 && bloom) { bloom.enabled = false; stage = 2; } else { off = true; } }
        else stage = Math.max(stage, 0); }
      if (off) { renderer.render(scene, camera); return; }
      film.uniforms.t.value = t || now / 1000; comp.render();
    },
    setSize(w, h) { comp.setPixelRatio(renderer.getPixelRatio()); comp.setSize(w, h); },
    pause() { last = 0; },
    ao, bloom, comp
  };
  return P;
}
