/* Vyadh compressible flow core.
   2D Euler equations on the GPU (WebGL2, float textures): finite volume, MUSCL reconstruction of
   primitive variables with the van Leer limiter, HLLC Riemann solver (HLLE across strong shocks to avoid
   the carbuncle), two-stage SSP Runge-Kutta in time. Solid walls use local reflection about the true wall
   normal, so inclined ramps behave as slip walls instead of staircases.
   Units: freestream density 1, freestream speed of sound 1, cell size 1. */
(function () {
  const VS = `#version 300 es
in vec2 p;out vec2 uv;void main(){uv=p*.5+.5;gl_Position=vec4(p,0,1);}`;
  const COMMON = `#version 300 es
precision highp float;precision highp int;precision highp sampler2D;
uniform float g;
vec4 prim(vec4 U){float r=max(U.x,1e-5);float u=U.y/r,v=U.z/r;float p=max((g-1.)*(U.w-.5*r*(u*u+v*v)),1e-5);return vec4(r,u,v,p);}
vec4 cons(vec4 W){return vec4(W.x,W.x*W.y,W.x*W.z,W.w/(g-1.)+.5*W.x*(W.y*W.y+W.z*W.z));}
`;
  const STEP = COMMON + `
uniform sampler2D A,B,S;uniform float a0,b0,dt,pb;uniform vec4 Winf;uniform ivec2 N;uniform int exLo,exHi,top,bot,axi,xin;uniform float shk,damp;
out vec4 o;
bool sol(ivec2 c){if(c.x<0||c.y<0||c.x>=N.x||c.y>=N.y)return false;return texelFetch(S,c,0).r>.5;}
vec2 nrm(ivec2 c){return texelFetch(S,c,0).gb;}
/* far-field boundary from Riemann invariants (used when the free stream is at incidence): inflow takes the free-stream
   entropy and tangential velocity, outflow keeps the interior ones, and the outgoing wave leaves without reflecting */
vec4 farfield(vec4 w,vec2 n){float ci=sqrt(g*w.w/w.x),cf=sqrt(g*Winf.w/Winf.x),vi=w.y*n.x+w.z*n.y,vf=Winf.y*n.x+Winf.z*n.y;
  if(vf<=-cf)return Winf;if(vi>=ci)return w;
  float Rp=vi+2.*ci/(g-1.),Rm=vf-2.*cf/(g-1.),vn=.5*(Rp+Rm),cb=max(.25*(g-1.)*(Rp-Rm),1e-3);
  vec4 r=vn<0.?Winf:w;float s=r.w/pow(r.x,g),rho=pow(cb*cb/(g*s),1./(g-1.));vec2 t=vec2(-n.y,n.x);float ut=r.y*t.x+r.z*t.y;vec2 v=vn*n+ut*t;
  return vec4(rho,v.x,v.y,rho*cb*cb/g);}
vec4 Wat(ivec2 c){
  if(c.x<0)return Winf;
  if(xin>0&&c.y>=N.y)return farfield(prim(texelFetch(A,ivec2(clamp(c.x,0,N.x-1),N.y-1),0)),vec2(0.,1.));
  if(c.y>=N.y&&top==1)return Winf;
  if(c.y<0&&bot==1)return Winf;
  /* free stream at incidence: ahead of the body the lower edge is open, inflow or outflow by the sign of v */
  if(c.y<0&&c.x<xin)return farfield(prim(texelFetch(A,ivec2(max(c.x,0),0),0)),vec2(0.,-1.));
  if(c.y<0&&bot==2)c.y=0;
  bool fv=false;if(c.y<0){c.y=-1-c.y;fv=true;}
  if(c.y>=N.y)c.y=N.y-1;
  bool ex=c.x>=N.x;if(ex)c.x=N.x-1;
  vec4 w=prim(texelFetch(A,c,0));
  if(ex&&pb>0.&&c.y>=exLo&&c.y<=exHi){w.w=pb;if(w.y<0.){w.y=0.;w.z=0.;}}
  if(fv)w.z=-w.z;
  return w;}
vec4 refl(vec4 w,vec2 n){float vn=w.y*n.x+w.z*n.y;w.y-=2.*vn*n.x;w.z-=2.*vn*n.y;return w;}
vec4 vl(vec4 a,vec4 b){vec4 r=vec4(0);for(int k=0;k<4;k++){float x=a[k],y=b[k];r[k]=x*y>0.?2.*x*y/(x+y):0.;}return r;}
/* flux through a face whose normal is the x axis of the rotated frame: W=(rho,un,ut,p) */
vec4 hllc(vec4 L,vec4 R,bool hlle){
  float cL=sqrt(g*L.w/L.x),cR=sqrt(g*R.w/R.x);
  float EL=L.w/(g-1.)+.5*L.x*(L.y*L.y+L.z*L.z),ER=R.w/(g-1.)+.5*R.x*(R.y*R.y+R.z*R.z);
  float SL=min(L.y-cL,R.y-cR),SR=max(L.y+cL,R.y+cR);
  vec4 FL=vec4(L.x*L.y,L.x*L.y*L.y+L.w,L.x*L.y*L.z,L.y*(EL+L.w));
  vec4 FR=vec4(R.x*R.y,R.x*R.y*R.y+R.w,R.x*R.y*R.z,R.y*(ER+R.w));
  if(SL>=0.)return FL;if(SR<=0.)return FR;
  vec4 UL=vec4(L.x,L.x*L.y,L.x*L.z,EL),UR=vec4(R.x,R.x*R.y,R.x*R.z,ER);
  vec4 Fe=(SR*FL-SL*FR+SL*SR*(UR-UL))/(SR-SL);if(hlle)return Fe;
  float dd=L.x*(SL-L.y)-R.x*(SR-R.y);if(abs(dd)<1e-9)return Fe;
  float ss=(R.w-L.w+L.x*L.y*(SL-L.y)-R.x*R.y*(SR-R.y))/dd;
  if(ss>=0.){float k=L.x*(SL-L.y)/(SL-ss);vec4 Us=k*vec4(1.,ss,L.z,EL/L.x+(ss-L.y)*(ss+L.w/(L.x*(SL-L.y))));return FL+SL*(Us-UL);}
  float k=R.x*(SR-R.y)/(SR-ss);vec4 Us=k*vec4(1.,ss,R.z,ER/R.x+(ss-R.y)*(ss+R.w/(R.x*(SR-R.y))));return FR+SR*(Us-UR);}
vec4 rot(vec4 w,bool y){return y?vec4(w.x,w.z,w.y,w.w):w;}
bool bad(vec4 w){return w.x<=1e-5||w.w<=1e-5;}
/* net flux difference F(i+1/2)-F(i-1/2) along direction d, in conserved (mass, x-mom, y-mom, energy) form */
vec4 dir(ivec2 ij,ivec2 d,vec4 Wc,bool y,float shk,bool fo){
  bool p1=sol(ij+d),p2=sol(ij+2*d),m1=sol(ij-d),m2=sol(ij-2*d);
  vec4 Wp1r=p1?Wc:Wat(ij+d),Wm1r=m1?Wc:Wat(ij-d);
  vec4 Wp1=Wp1r,Wm1=Wm1r,Wp2=(p1||p2)?Wc:Wat(ij+2*d),Wm2=(m1||m2)?Wc:Wat(ij-2*d);
  if(p1){vec2 n=nrm(ij+d);Wp1=refl(Wc,n);Wp2=m1?refl(Wc,n):refl(Wm1r,n);}else if(p2){Wp2=refl(Wp1r,nrm(ij+2*d));}
  if(m1){vec2 n=nrm(ij-d);Wm1=refl(Wc,n);Wm2=p1?refl(Wc,n):refl(Wp1r,n);}else if(m2){Wm2=refl(Wm1r,nrm(ij-2*d));}
  vec4 dc=vl(Wc-Wm1,Wp1-Wc);
  vec4 aL=Wc+.5*dc,bR=Wc-.5*dc;
  vec4 aR=Wp1-.5*vl(Wp1-Wc,Wp2-Wp1),bL=Wm1+.5*vl(Wm1-Wm2,Wc-Wm1);
  if(fo){aL=Wc;bR=Wc;aR=Wp1;bL=Wm1;}
  if(bad(aL)||bad(bR)){aL=Wc;bR=Wc;}if(bad(aR))aR=Wp1;if(bad(bL))bL=Wm1;
  bool h=shk>.5;
  vec4 Fp=rot(hllc(rot(aL,y),rot(aR,y),h),y),Fm=rot(hllc(rot(bL,y),rot(bR,y),h),y);
  return Fp-Fm;}
void main(){ivec2 ij=ivec2(gl_FragCoord.xy);vec4 U0=texelFetch(B,ij,0);
  if(sol(ij)){o=U0;return;}
  vec4 Ua=texelFetch(A,ij,0),Wc=prim(Ua);
  /* strong-shock sensor: pressure jumps in the neighbourhood switch faces in the other direction to HLLE */
  float pc=Wc.w,pxp=Wat(ij+ivec2(1,0)).w,pxm=Wat(ij-ivec2(1,0)).w,pyp=Wat(ij+ivec2(0,1)).w,pym=Wat(ij-ivec2(0,1)).w;
  float sx=max(abs(pxp-pc)/min(pxp,pc),abs(pxm-pc)/min(pxm,pc)),sy=max(abs(pyp-pc)/min(pyp,pc),abs(pym-pc)/min(pym,pc));
  float sh=max(sx,sy)>shk?1.:0.;bool fo=length(Wc.yz)<damp*sqrt(g*Wc.w/Wc.x);
  vec4 L=-dir(ij,ivec2(1,0),Wc,false,sh,fo)-dir(ij,ivec2(0,1),Wc,true,sh,fo);
  if(axi==1){float r=float(ij.y)+.5;L-=vec4(Wc.x*Wc.z,Wc.x*Wc.y*Wc.z,Wc.x*Wc.z*Wc.z,Wc.z*(Ua.w+Wc.w))/r;}
  vec4 U=Ua+dt*L;
  if(any(isnan(U))||any(isinf(U))||U.x<=1e-4||(g-1.)*(U.w-.5*(U.y*U.y+U.z*U.z)/U.x)<=1e-4)U=Ua;
  o=a0*U0+b0*U;}`;
  const SHOW = COMMON + `
in vec2 uv;out vec4 o;uniform sampler2D A,S;uniform ivec2 N;uniform int mode;uniform float lo,hi,sk,ptinf;uniform vec2 view0,view1;
vec3 ramp(float t){t=clamp(t,0.,1.);
  vec3 c0=vec3(.035,.09,.20),c1=vec3(.10,.33,.68),c2=vec3(.20,.68,.86),c3=vec3(.62,.90,.74),c4=vec3(.99,.84,.36),c5=vec3(.97,.50,.22),c6=vec3(.80,.18,.16);
  float s=t*6.;if(s<1.)return mix(c0,c1,s);if(s<2.)return mix(c1,c2,s-1.);if(s<3.)return mix(c2,c3,s-2.);if(s<4.)return mix(c3,c4,s-3.);if(s<5.)return mix(c4,c5,s-4.);return mix(c5,c6,s-5.);}
float q(vec4 W){float c=sqrt(g*W.w/W.x);float M=length(W.yz)/c;
  if(mode==0)return M;if(mode==1)return W.w*g;if(mode==3){float T=1.+.5*(g-1.)*M*M;return W.w*pow(T,g/(g-1.))/ptinf;}return W.x;}
vec4 W(ivec2 c){c=clamp(c,ivec2(0),N-1);return prim(texelFetch(A,c,0));}
void main(){vec2 f=mix(view0,view1,uv)*vec2(N)-.5;ivec2 c=ivec2(floor(f));vec2 t=f-vec2(c);
  ivec2 cc=clamp(ivec2(floor(f+.5)),ivec2(0),N-1);
  if(texelFetch(S,cc,0).r>.5){o=vec4(.13,.17,.22,1);return;}
  if(mode==2){float r=W(cc).x,gx=W(cc+ivec2(1,0)).x-W(cc-ivec2(1,0)).x,gy=W(cc+ivec2(0,1)).x-W(cc-ivec2(0,1)).x;
    if(texelFetch(S,cc+ivec2(1,0),0).r>.5||texelFetch(S,cc-ivec2(1,0),0).r>.5)gx=0.;if(texelFetch(S,cc+ivec2(0,1),0).r>.5||texelFetch(S,cc-ivec2(0,1),0).r>.5)gy=0.;
    float s=exp(-sk*length(vec2(gx,gy))/r);o=vec4(mix(vec3(.02,.06,.13),vec3(.93,.96,1.),s),1);return;}
  /* bilinear blend of fluid neighbours for a smooth picture */
  float v=0.,wsum=0.;for(int k=0;k<4;k++){ivec2 o2=ivec2(k&1,k>>1);ivec2 n=clamp(c+o2,ivec2(0),N-1);if(texelFetch(S,n,0).r>.5)continue;
    float w=(o2.x==1?t.x:1.-t.x)*(o2.y==1?t.y:1.-t.y)+1e-4;v+=w*q(W(n));wsum+=w;}
  v/=max(wsum,1e-6);o=vec4(ramp((v-lo)/(hi-lo)),1);}`;

  function compile(gl, type, src) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; }
  function program(gl, fs) { const p = gl.createProgram(); gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, VS)); gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, fs)); gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); const u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); } return { p, u }; }

  /* Geometry: rasterise closed polygons (cell units) into a solid mask with outward wall normals. */
  function geometry(nx, ny, polys) {
    const S = new Float32Array(nx * ny * 4), solid = new Uint8Array(nx * ny), edges = [];
    polys.forEach(P => { for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; if (a[0] !== b[0] || a[1] !== b[1]) edges.push([a[0], a[1], b[0], b[1]]); } });
    for (let j = 0; j < ny; j++) { const y = j + 0.5, xs = [];
      for (const e of edges) { const [x1, y1, x2, y2] = e; if ((y1 > y) !== (y2 > y)) xs.push(x1 + (y - y1) * (x2 - x1) / (y2 - y1)); }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) { const i0 = Math.max(0, Math.ceil(xs[k] - 0.5)), i1 = Math.min(nx - 1, Math.floor(xs[k + 1] - 0.5)); for (let i = i0; i <= i1; i++) solid[j * nx + i] ^= 1; } }
    return finish(nx, ny, solid, (i, j) => { const x = i + 0.5, y = j + 0.5; let best = 1e9, bx = 0, by = 0;
      for (const [x1, y1, x2, y2] of edges) { const dx = x2 - x1, dy = y2 - y1, L2 = dx * dx + dy * dy || 1e-9; let t = ((x - x1) * dx + (y - y1) * dy) / L2; t = t < 0 ? 0 : t > 1 ? 1 : t;
        const px = x1 + t * dx, py = y1 + t * dy, d = (px - x) * (px - x) + (py - y) * (py - y); if (d < best) { best = d; bx = px - x; by = py - y; if (d < 1e-10) { bx = dy; by = -dx; } } }
      const l = Math.hypot(bx, by) || 1; return [bx / l, by / l]; }, S);
  }
  /* Normals for a free-form mask (sketches): from the gradient of a smoothed mask. */
  function maskGeometry(nx, ny, solid) {
    const S = new Float32Array(nx * ny * 4), sm = new Float32Array(nx * ny), R = 3;
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { let s = 0, w = 0; for (let b = -R; b <= R; b++) for (let a = -R; a <= R; a++) { const ii = i + a, jj = j + b; if (ii < 0 || jj < 0 || ii >= nx || jj >= ny) continue; const k = Math.exp(-(a * a + b * b) / 4); s += k * solid[jj * nx + ii]; w += k; } sm[j * nx + i] = s / w; }
    return finish(nx, ny, solid, (i, j) => { const at = (a, b) => sm[Math.min(ny - 1, Math.max(0, b)) * nx + Math.min(nx - 1, Math.max(0, a))];
      const gx = -(at(i + 1, j) - at(i - 1, j)), gy = -(at(i, j + 1) - at(i, j - 1)), l = Math.hypot(gx, gy); return l > 1e-6 ? [gx / l, gy / l] : [1, 0]; }, S);
  }
  function finish(nx, ny, solid, normalAt, S) {
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const k = j * nx + i; if (!solid[k]) continue; S[k * 4] = 1;
      let near = false; for (let b = -2; b <= 2 && !near; b++) for (let a = -2; a <= 2; a++) { const ii = i + a, jj = j + b; if (ii >= 0 && jj >= 0 && ii < nx && jj < ny && !solid[jj * nx + ii]) { near = true; break; } }
      if (near) { const n = normalAt(i, j); S[k * 4 + 1] = n[0]; S[k * 4 + 2] = n[1]; } }
    return { S, solid };
  }

  function create(canvas, opt) {
    const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true, premultipliedAlpha: false });
    if (!gl || !gl.getExtension('EXT_color_buffer_float')) throw new Error('WebGL2 float textures are not available on this device.');
    const g = opt.gamma || 1.4; let nx = opt.nx, ny = opt.ny;
    const step = program(gl, STEP), show = program(gl, SHOW);
    const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    let tex = [], fbo = [], solidTex = null, cur = 0, M = 2, pb = 0, exit = [0, -1], top = 0, bot = 0, axi = 0, fa = 0, xin = 0, steps = 0, solidMask = null;
    const tx = (data) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, nx, ny, 0, gl.RGBA, gl.FLOAT, data); return t; };
    function alloc() { tex.forEach(t => gl.deleteTexture(t)); fbo.forEach(f => gl.deleteFramebuffer(f)); tex = []; fbo = [];
      for (let i = 0; i < 3; i++) { tex.push(tx(null)); const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex[i], 0); fbo.push(f); } }
    const Winf = () => [1, M * Math.cos(fa), M * Math.sin(fa), 1 / g], Uinf = () => { const W = Winf(); return [W[0], W[0] * W[1], W[0] * W[2], W[3] / (g - 1) + 0.5 * W[0] * (W[1] * W[1] + W[2] * W[2])]; };
    const H = () => 1 / (g - 1) + 0.5 * M * M;
    function reset() { const U = Uinf(), d = new Float32Array(nx * ny * 4); for (let k = 0; k < nx * ny; k++) d.set(U, k * 4);
      gl.bindTexture(gl.TEXTURE_2D, tex[0]); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, nx, ny, 0, gl.RGBA, gl.FLOAT, d); cur = 0; steps = 0; }
    function setGeometry(geo, size) { if (size && (size[0] !== nx || size[1] !== ny)) { nx = size[0]; ny = size[1]; alloc(); }
      if (solidTex) gl.deleteTexture(solidTex); solidTex = tx(geo.S); solidMask = geo.solid; }
    function pass(src, base, out, a0, b0, dt) { const u = step.u; gl.bindFramebuffer(gl.FRAMEBUFFER, fbo[out]); gl.viewport(0, 0, nx, ny); gl.useProgram(step.p);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex[src]); gl.uniform1i(u.A, 0);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tex[base]); gl.uniform1i(u.B, 1);
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, solidTex); gl.uniform1i(u.S, 2);
      gl.uniform1f(u.g, g); gl.uniform1f(u.a0, a0); gl.uniform1f(u.b0, b0); gl.uniform1f(u.dt, dt); gl.uniform1f(u.pb, pb); gl.uniform4fv(u.Winf, Winf());
      gl.uniform2i(u.N, nx, ny); gl.uniform1i(u.exLo, exit[0]); gl.uniform1i(u.exHi, exit[1]); gl.uniform1i(u.top, top); gl.uniform1i(u.bot, bot); gl.uniform1i(u.xin, xin); gl.uniform1i(u.axi, axi); gl.uniform1f(u.shk, opt.shock == null ? 0.12 : opt.shock); gl.uniform1f(u.damp, opt.damp || 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
    function run(n) { const dt = (opt.cfl || 0.8) / (2 * Math.sqrt(g * H()));
      for (let s = 0; s < n; s++) { const a = cur, b = (cur + 1) % 3, c = (cur + 2) % 3; pass(a, a, b, 0, 1, dt); pass(b, a, c, 0.5, 0.5, dt); cur = c; steps++; } }
    function render(mode, lo, hi, view) { const u = show.u; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height); gl.useProgram(show.p);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex[cur]); gl.uniform1i(u.A, 0); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, solidTex); gl.uniform1i(u.S, 1);
      gl.uniform1f(u.g, g); gl.uniform2i(u.N, nx, ny); gl.uniform1i(u.mode, mode); gl.uniform1f(u.lo, lo); gl.uniform1f(u.hi, hi); gl.uniform1f(u.sk, opt.schlieren || 6); gl.uniform1f(u.ptinf, Math.pow(1 + 0.5 * (g - 1) * M * M, g / (g - 1)) / g);
      const v = view || [0, 0, 1, 1]; gl.uniform2f(u.view0, v[0], v[1]); gl.uniform2f(u.view1, v[2], v[3]); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
    let buf = null;
    function read() { if (!buf || buf.length !== nx * ny * 4) buf = new Float32Array(nx * ny * 4); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo[cur]); gl.readPixels(0, 0, nx, ny, gl.RGBA, gl.FLOAT, buf); return buf; }
    alloc();
    return {
      gl, get nx() { return nx; }, get ny() { return ny; }, get steps() { return steps; }, get M() { return M; }, gamma: g,
      setGeometry, reset, run, render, read, solid: () => solidMask,
      setMach(m) { M = m; }, setAxi(a) { axi = a ? 1 : 0; }, setBack(p, lo, hi) { pb = p; exit = [lo, hi]; }, setEdges(t, b) { top = t; bot = b; }, setFlowAngle(a, x) { fa = a || 0; xin = fa ? Math.max(1, x | 0) : 0; },
      prim(U, k) { const r = U[k], u = U[k + 1] / r, v = U[k + 2] / r, p = (g - 1) * (U[k + 3] - 0.5 * r * (u * u + v * v)); return [r, u, v, p]; },
      lose() { const e = gl.getExtension('WEBGL_lose_context'); if (e) e.loseContext(); }
    };
  }
  window.VEuler = { create, geometry, maskGeometry };
})();
