/* Vyadh Flow Studio: 2D lattice-Boltzmann (D2Q9) flow solver on the GPU (WebGL2).
   BGK collision with a Smagorinsky sub-grid model, halfway bounce-back on solids,
   equilibrium inlet, zero-gradient outlet, free-slip top and bottom.
   Forces on the body by momentum exchange. Smoke is advected by the flow. */
(function (G) {
  const VS = `#version 300 es
in vec2 a;out vec2 uv;void main(){uv=a*.5+.5;gl_Position=vec4(a,0.,1.);}`;
  const HEAD = `#version 300 es
precision highp float;precision highp int;precision highp sampler2D;
const ivec2 C[9]=ivec2[9](ivec2(0,0),ivec2(1,0),ivec2(0,1),ivec2(-1,0),ivec2(0,-1),ivec2(1,1),ivec2(-1,1),ivec2(-1,-1),ivec2(1,-1));
const int OP[9]=int[9](0,3,4,1,2,7,8,5,6);
const int MY[9]=int[9](0,1,4,3,2,8,7,6,5);
const float W[9]=float[9](.4444444444,.1111111111,.1111111111,.1111111111,.1111111111,.0277777778,.0277777778,.0277777778,.0277777778);
uniform sampler2D T0,T1,T2,M;uniform ivec2 N;
float F(ivec2 p,int i){if(i<4)return texelFetch(T0,p,0)[i];if(i<8)return texelFetch(T1,p,0)[i-4];return texelFetch(T2,p,0).r;}
bool S(ivec2 p){return texelFetch(M,p,0).r>.5;}
float EQ(int i,float r,vec2 u){float cu=dot(vec2(C[i]),u);return W[i]*r*(1.+3.*cu+4.5*cu*cu-1.5*dot(u,u));}
`;
  const INIT = HEAD + `uniform vec2 U;layout(location=0)out vec4 o0;layout(location=1)out vec4 o1;layout(location=2)out vec4 o2;
void main(){ivec2 p=ivec2(gl_FragCoord.xy);vec2 u=U;
 u.y+=.004*sin(float(p.x)*.05)*exp(-pow((float(p.y)-float(N.y)*.5)/(float(N.y)*.2),2.));
 if(S(p))u=vec2(0);float f[9];for(int i=0;i<9;i++)f[i]=EQ(i,1.,u);
 o0=vec4(f[0],f[1],f[2],f[3]);o1=vec4(f[4],f[5],f[6],f[7]);o2=vec4(f[8],1.,u);}`;
  const STEP = HEAD + `uniform vec2 U;uniform float tau,cs;layout(location=0)out vec4 o0;layout(location=1)out vec4 o1;layout(location=2)out vec4 o2;
void main(){ivec2 p=ivec2(gl_FragCoord.xy);
 if(S(p)){o0=vec4(W[0],W[1],W[2],W[3]);o1=vec4(W[4],W[5],W[6],W[7]);o2=vec4(W[8],1.,0.,0.);return;}
 if(p.x==0||p.x==N.x-1){/* velocity inlet (density from inside) and constant-pressure outlet (velocity from inside) */
  vec4 nb=texelFetch(T2,ivec2(p.x==0?1:N.x-2,p.y),0);float rb=1.;vec2 ub=p.x==0?U:nb.zw;float g[9];for(int i=0;i<9;i++)g[i]=EQ(i,rb,ub);
  o0=vec4(g[0],g[1],g[2],g[3]);o1=vec4(g[4],g[5],g[6],g[7]);o2=vec4(g[8],rb,ub);return;}
 float f[9];
 for(int i=0;i<9;i++){ivec2 q=p-C[i];
  if(q.x<0){f[i]=EQ(i,1.,U);continue;}
  if(q.y<0||q.y>=N.y){f[i]=F(p,MY[i]);continue;}
  if(q.x>=N.x){f[i]=F(p,i);continue;}
  if(S(q)){f[i]=F(p,OP[i]);continue;}
  f[i]=F(q,i);}
 float r=0.;vec2 m=vec2(0.);for(int i=0;i<9;i++){r+=f[i];m+=vec2(C[i])*f[i];}
 r=clamp(r,.6,1.6);vec2 u=m/r;float um=length(u);if(um>.3)u*=.3/um;
 float fe[9];float pxx=0.,pyy=0.,pxy=0.;
 for(int i=0;i<9;i++){fe[i]=EQ(i,r,u);float d=f[i]-fe[i];vec2 c=vec2(C[i]);pxx+=c.x*c.x*d;pyy+=c.y*c.y*d;pxy+=c.x*c.y*d;}
 float Q=sqrt(pxx*pxx+pyy*pyy+2.*pxy*pxy);
 float te=.5*(tau+sqrt(tau*tau+25.456*cs*cs*Q/r));
 /* regularized collision: keep only the physical (second-order) part of the non-equilibrium, which removes grid-scale noise */
 for(int i=0;i<9;i++){vec2 c=vec2(C[i]);float fneq=W[i]*4.5*((c.x*c.x-.3333333)*pxx+(c.y*c.y-.3333333)*pyy+2.*c.x*c.y*pxy);f[i]=fe[i]+(1.-1./te)*fneq;}
 /* absorbing layers: relax towards the free stream near the inlet and outlet so pressure waves leave the domain */
 float xf=float(p.x),Li=float(N.x)*.04,Lo=float(N.x)*.12,sg=0.;
 if(xf<Li)sg=.25*pow(1.-xf/Li,2.);if(xf>float(N.x)-Lo)sg=.25*pow((xf-float(N.x)+Lo)/Lo,2.);
 if(sg>0.)for(int i=0;i<9;i++)f[i]=mix(f[i],EQ(i,1.,U),sg);
 o0=vec4(f[0],f[1],f[2],f[3]);o1=vec4(f[4],f[5],f[6],f[7]);o2=vec4(f[8],r,u);}`;
  const FORCE = HEAD + `out vec4 o;
void main(){int x=int(gl_FragCoord.x);vec2 acc=vec2(0.);
 for(int y=0;y<2048;y++){if(y>=N.y)break;ivec2 q=ivec2(x,y);if(S(q))continue;
  for(int i=1;i<9;i++){ivec2 n=q+C[i];if(n.x<0||n.y<0||n.x>=N.x||n.y>=N.y)continue;if(S(n))acc+=2.*vec2(C[i])*F(q,i);}}
 o=vec4(acc,0.,1.);}`;
  const COPY = HEAD + `out vec4 o;void main(){ivec2 p=ivec2(gl_FragCoord.xy);vec4 t=texelFetch(T2,p,0);o=vec4(t.z,t.w,t.y,S(p)?1.:0.);}`;
  const DYE = `#version 300 es
precision highp float;uniform sampler2D D,V;uniform vec2 Nf;uniform float k,t,lines;in vec2 uv;out vec4 o;
void main(){vec4 s=texture(V,uv);if(s.a>.5){o=vec4(0.);return;}
 vec4 d=texture(D,uv-s.xy*k/Nf);d*=pow(.99985,k);
 vec2 px=uv*Nf;if(px.x<2.5){float sp=Nf.y/lines;float m=mod(px.y+sp*.5,sp);d.r=smoothstep(2.2,.6,abs(m-sp*.5));if(mod(t,240.)<k*1.01)d.g=1.;}
 o=d;}`;
  const DRAW = `#version 300 es
precision highp float;uniform sampler2D V,D,M;uniform vec2 Nf;uniform float U0,mode;in vec2 uv;out vec4 o;
vec3 ramp(float x){x=clamp(x,0.,1.6);
 vec3 c0=vec3(.04,.12,.23),c1=vec3(.12,.37,.6),c2=vec3(.18,.56,.88),c3=vec3(.49,.89,.76),c4=vec3(1.,.77,.43),c5=vec3(.88,.27,.18);
 if(x<.5)return mix(c0,c1,x/.5);if(x<.95)return mix(c1,c2,(x-.5)/.45);if(x<1.15)return mix(c2,c3,(x-.95)/.2);if(x<1.35)return mix(c3,c4,(x-1.15)/.2);return mix(c4,c5,(x-1.35)/.25);}
vec3 div(float x){vec3 n=vec3(.18,.56,.88),z=vec3(.03,.08,.15),p=vec3(.94,.48,.24);x=clamp(x,-1.,1.);return x<0.?mix(z,n,pow(-x,.7)):mix(z,p,pow(x,.7));}
void main(){vec4 s=texture(V,uv);vec2 e=1./Nf;float sp=length(s.xy)/U0;vec3 c;
 if(mode<.5){vec4 d=texture(D,uv);c=mix(vec3(.027,.078,.15),vec3(.06,.17,.3),clamp(sp,0.,1.3)*.6);c=mix(c,vec3(.92,.95,.98),clamp(d.r,0.,1.)*.9);c+=vec3(.25,.6,.55)*clamp(d.g,0.,1.)*.35;}
 else if(mode<1.5)c=ramp(sp);
 else if(mode<2.5){vec2 h=e*1.5;float w=((texture(V,uv+vec2(h.x,0)).y-texture(V,uv-vec2(h.x,0)).y)-(texture(V,uv+vec2(0,h.y)).x-texture(V,uv-vec2(0,h.y)).x))/1.5;c=div(w/U0*6.);}
 else{vec2 h=e*1.2;float r=(s.z*2.+texture(V,uv+vec2(h.x,0)).z+texture(V,uv-vec2(h.x,0)).z+texture(V,uv+vec2(0,h.y)).z+texture(V,uv-vec2(0,h.y)).z)/6.;float cp=(r-1.)/3./(.5*U0*U0);c=div(cp*.8);}
 float m=texture(M,uv).r;c=mix(c,vec3(.86,.9,.95),smoothstep(.35,.65,m));o=vec4(c,1.);}`;

  function Solver(canvas, NX, NY) {
    const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true, premultipliedAlpha: false });
    if (!gl) throw new Error('WebGL2 not available');
    if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('Float render targets not available');
    gl.getExtension('OES_texture_float_linear');
    this.gl = gl; this.NX = NX; this.NY = NY; this.steps = 0; this.U0 = 0.08; this.tau = 0.55; this.cs = 0.14; this.L = 24;
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
    const vs = sh(gl.VERTEX_SHADER, VS);
    const prog = fs => { const p = gl.createProgram(); gl.attachShader(p, vs); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs)); gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); const u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); } return { p, u }; };
    this.P = { init: prog(INIT), step: prog(STEP), force: prog(FORCE), copy: prog(COPY), dye: prog(DYE), draw: prog(DRAW) };
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const tex = (w, h, ifmt, fmt, type, lin) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, ifmt, w, h, 0, fmt, type, null);
      const f = lin ? gl.LINEAR : gl.NEAREST; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, f); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, f); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; };
    const fbo = ts => { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); ts.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0)); gl.drawBuffers(ts.map((_, i) => gl.COLOR_ATTACHMENT0 + i));
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('Framebuffer incomplete'); return f; };
    const F32 = () => tex(NX, NY, gl.RGBA32F, gl.RGBA, gl.FLOAT, false), F16 = () => tex(NX, NY, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, true);
    this.A = [F32(), F32(), F32()]; this.B = [F32(), F32(), F32()]; this.fa = fbo(this.A); this.fb = fbo(this.B);
    this.Vt = F16(); this.fv = fbo([this.Vt]); this.D0 = F16(); this.D1 = F16(); this.fd0 = fbo([this.D0]); this.fd1 = fbo([this.D1]);
    this.Ft = tex(NX, 1, gl.RGBA32F, gl.RGBA, gl.FLOAT, false); this.ff = fbo([this.Ft]);
    this.M = tex(NX, NY, gl.R8, gl.RED, gl.UNSIGNED_BYTE, true);
    this.fbuf = new Float32Array(NX * 4);
    this.reset();
  }
  Solver.prototype = {
    bind(prog, texs) { const gl = this.gl; gl.useProgram(prog.p); let k = 0; for (const name in texs) { if (!prog.u[name]) continue; gl.activeTexture(gl.TEXTURE0 + k); gl.bindTexture(gl.TEXTURE_2D, texs[name]); gl.uniform1i(prog.u[name], k); k++; } if (prog.u.N) gl.uniform2i(prog.u.N, this.NX, this.NY); },
    quad(fb, w, h) { const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, w, h); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); },
    setMask(cnv) { const gl = this.gl; gl.bindTexture(gl.TEXTURE_2D, this.M); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, cnv); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); },
    reset() { const gl = this.gl; this.bind(this.P.init, { M: this.M }); gl.uniform2f(this.P.init.u.U, 0, 0); this.quad(this.fa, this.NX, this.NY);
      for (const f of [this.fd0, this.fd1]) { gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); } this.steps = 0; this.dyeT = 0; },
    uNow() { return this.U0 * Math.min(1, this.steps / 600); },
    step(n) { const gl = this.gl, P = this.P.step; for (let k = 0; k < n; k++) { const src = this.A;
      this.bind(P, { T0: src[0], T1: src[1], T2: src[2], M: this.M }); gl.uniform2f(P.u.U, this.uNow(), 0); gl.uniform1f(P.u.tau, this.tau); gl.uniform1f(P.u.cs, this.cs);
      this.quad(this.fb, this.NX, this.NY); [this.A, this.B] = [this.B, this.A]; [this.fa, this.fb] = [this.fb, this.fa]; this.steps++; } },
    advect(n) { const gl = this.gl; this.bind(this.P.copy, { T2: this.A[2], M: this.M }); this.quad(this.fv, this.NX, this.NY);
      const P = this.P.dye; this.bind(P, { D: this.D0, V: this.Vt }); gl.uniform2f(P.u.Nf, this.NX, this.NY); gl.uniform1f(P.u.k, n); gl.uniform1f(P.u.t, this.dyeT); gl.uniform1f(P.u.lines, Math.max(10, Math.round(this.NY / 9)));
      this.dyeT += n; this.quad(this.fd1, this.NX, this.NY); [this.D0, this.D1] = [this.D1, this.D0]; [this.fd0, this.fd1] = [this.fd1, this.fd0]; },
    forces() { const gl = this.gl; this.bind(this.P.force, { T0: this.A[0], T1: this.A[1], T2: this.A[2], M: this.M }); this.quad(this.ff, this.NX, 1);
      gl.readPixels(0, 0, this.NX, 1, gl.RGBA, gl.FLOAT, this.fbuf); let fx = 0, fy = 0; for (let i = 0; i < this.NX; i++) { fx += this.fbuf[i * 4]; fy += this.fbuf[i * 4 + 1]; } return { fx, fy }; },
    draw(mode) { const gl = this.gl, P = this.P.draw; this.bind(P, { V: this.Vt, D: this.D0, M: this.M }); gl.uniform2f(P.u.Nf, this.NX, this.NY); gl.uniform1f(P.u.U0, this.U0); gl.uniform1f(P.u.mode, mode);
      this.quad(null, gl.drawingBufferWidth, gl.drawingBufferHeight); },
    /* velocity, density at a grid cell (y measured from the top, like the drawing) */
    probe(x, y) { const gl = this.gl, b = new Float32Array(4); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fa); gl.readBuffer(gl.COLOR_ATTACHMENT2); gl.readPixels(x | 0, (this.NY - 1 - y) | 0, 1, 1, gl.RGBA, gl.FLOAT, b); gl.readBuffer(gl.COLOR_ATTACHMENT0); return { rho: b[1], ux: b[2], uy: b[3] }; },
    setRe(Re, L) { this.L = Math.max(2, L); const nu = this.U0 * this.L / Math.max(1, Re); this.tau = Math.max(0.5005, 3 * nu + 0.5); this.nu = nu; }
  };
  G.VCFD = { Solver };
})(window);
