/* Vyadh wind tunnel lab, free run: any NACA 4-digit airfoil in the tunnel. Panel method and boundary layer are in wt-core.js;
   the 3D tunnel is wt3d.js. Shares the page with the lab experiments (aerolab.js). */
(function () {
const $=id=>document.getElementById(id);
/* ---------- geometry ---------- */
const {naca4,panelPrep,panelAt,panelSolve}=VWT;
/* body-frame velocity field for the two base flows, computed once per airfoil (on the GPU when possible) */
let FG=null;
function fieldGPU(P,F){try{if(FG===false)return false;if(!FG){const cv=document.createElement('canvas'),gl=cv.getContext('webgl2');if(!gl||!gl.getExtension('EXT_color_buffer_float')){FG=false;return false}
    const sh=(t,src)=>{const o=gl.createShader(t);gl.shaderSource(o,src);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(o));return o},pr=gl.createProgram();
    gl.attachShader(pr,sh(gl.VERTEX_SHADER,'#version 300 es\nin vec2 p;void main(){gl_Position=vec4(p,0,1);}'));
    gl.attachShader(pr,sh(gl.FRAGMENT_SHADER,`#version 300 es
precision highp float;uniform sampler2D T;uniform int N;uniform vec4 box;uniform vec2 gq;out vec4 o;
void main(){float x=box.x+gl_FragCoord.x*box.z,y=box.y+gl_FragCoord.y*box.w;vec2 a=vec2(1,0),c=vec2(0,1);
 for(int j=0;j<2048;j++){if(j>=N)break;vec4 p0=texelFetch(T,ivec2(j,0),0),p1=texelFetch(T,ivec2(j,1),0);float C=p0.w,S=p1.x,L=p0.z,dx=x-p0.x,dy=y-p0.y,xp=dx*C+dy*S,yp=-dx*S+dy*C;
  float us=0.0795774715*log((xp*xp+yp*yp+1e-20)/((xp-L)*(xp-L)+yp*yp+1e-20)),vs=0.159154943*atan(yp*L,xp*(xp-L)+yp*yp);
  float U=p1.y*us-gq.x*vs,V=p1.y*vs+gq.x*us;a+=vec2(U*C-V*S,U*S+V*C);U=p1.z*us-gq.y*vs;V=p1.z*vs+gq.y*us;c+=vec2(U*C-V*S,U*S+V*C);}
 o=vec4(a,c);}`));gl.bindAttribLocation(pr,0,'p');gl.linkProgram(pr);if(!gl.getProgramParameter(pr,gl.LINK_STATUS))throw new Error('link');
    const vb=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
    FG={gl,cv,pr,u:n=>gl.getUniformLocation(pr,n)}}
  const {gl,cv,pr}=FG,{N}=P,n=F.NXb*F.NYb;cv.width=F.NXb;cv.height=F.NYb;
  const pd=new Float32Array(N*2*4);for(let j=0;j<N;j++){pd.set([P.X[j],P.Y[j],P.L[j],P.C[j]],j*4);pd.set([P.S[j],P.qx[j],P.qy[j],0],(N+j)*4)}
  const tex=(w,h,d)=>{const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,w,h,0,gl.RGBA,gl.FLOAT,d);return t};
  const tp=tex(N,2,pd),to=tex(F.NXb,F.NYb,null),fb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,to,0);
  gl.viewport(0,0,F.NXb,F.NYb);gl.useProgram(pr);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tp);gl.uniform1i(FG.u('T'),0);gl.uniform1i(FG.u('N'),N);
  gl.uniform4f(FG.u('box'),F.BX0,F.BY0,(F.BX1-F.BX0)/F.NXb,(F.BY1-F.BY0)/F.NYb);gl.uniform2f(FG.u('gq'),P.gx,P.gy);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
  const out=new Float32Array(n*4);gl.readPixels(0,0,F.NXb,F.NYb,gl.RGBA,gl.FLOAT,out);gl.deleteTexture(tp);gl.deleteTexture(to);gl.deleteFramebuffer(fb);
  if(!isFinite(out[0]))return false;for(let k=0;k<n;k++){F.ux[k]=out[k*4];F.vx[k]=out[k*4+1];F.uy[k]=out[k*4+2];F.vy[k]=out[k*4+3]}return true}catch(e){console.warn(e);FG=false;return false}}
function bodyField(P){const BX0=-0.98,BX1=2.08,BY0=-1.08,BY1=1.08,NXb=190,NYb=134,n=NXb*NYb,F={BX0,BX1,BY0,BY1,NXb,NYb,ux:new Float32Array(n),vx:new Float32Array(n),uy:new Float32Array(n),vy:new Float32Array(n),inb:new Uint8Array(n)};
  const {N,X,Y,L,C,S,qx,gx,qy,gy}=P,ymax=Math.max(...Y.map(Math.abs))+0.01;
  for(let jj=0;jj<NYb;jj++)for(let ii=0;ii<NXb;ii++){const x=BX0+(ii+0.5)/NXb*(BX1-BX0),y=BY0+(jj+0.5)/NYb*(BY1-BY0);if(x>-0.01&&x<1.01&&Math.abs(y)<ymax&&inside(P,x,y))F.inb[jj*NXb+ii]=1}
  if(fieldGPU(P,F))return F;
  for(let jj=0;jj<NYb;jj++)for(let ii=0;ii<NXb;ii++){const k=jj*NXb+ii;if(F.inb[k])continue;const x=BX0+(ii+0.5)/NXb*(BX1-BX0),y=BY0+(jj+0.5)/NYb*(BY1-BY0);
    let a=1,b=0,c=0,d=1;for(let j=0;j<N;j++){const dx=x-X[j],dy=y-Y[j],xp=dx*C[j]+dy*S[j],yp=-dx*S[j]+dy*C[j],xq=xp-L[j];
      const us=0.0795774715*Math.log((xp*xp+yp*yp+1e-20)/(xq*xq+yp*yp+1e-20)),vs=0.159154943*Math.atan2(yp*L[j],xp*xq+yp*yp);
      let U=qx[j]*us-gx*vs,V=qx[j]*vs+gx*us;a+=U*C[j]-V*S[j];b+=U*S[j]+V*C[j];U=qy[j]*us-gy*vs;V=qy[j]*vs+gy*us;c+=U*C[j]-V*S[j];d+=U*S[j]+V*C[j]}
    F.ux[k]=a;F.vx[k]=b;F.uy[k]=c;F.vy[k]=d}
  return F}
function velAt(R,x,y){const {N,X,Y,L,C,S,q,g,a}=R;let u=Math.cos(a),v=Math.sin(a);
  for(let j=0;j<N;j++){const dx=x-X[j],dy=y-Y[j],xp=dx*C[j]+dy*S[j],yp=-dx*S[j]+dy*C[j];const r1=Math.hypot(xp,yp)||1e-9,r2=Math.hypot(xp-L[j],yp)||1e-9;
    const us=Math.log(r1/r2)/(2*Math.PI),vs=(Math.atan2(yp,xp-L[j])-Math.atan2(yp,xp))/(2*Math.PI);
    const U=q[j]*us-g*vs,V=q[j]*vs+g*us;u+=U*C[j]-V*S[j];v+=U*S[j]+V*C[j]}return [u,v]}
function inside(R,x,y){const {X,Y}=R;let c=false;for(let i=0,j=X.length-2;i<X.length-1;j=i++){if(((Y[i]>y)!==(Y[j]>y))&&(x<(X[j]-X[i])*(y-Y[i])/(Y[j]-Y[i])+X[i]))c=!c}return c}
/* ---------- field + drawing ---------- */
const cv=$('cv'),ctx=cv.getContext('2d'),W=cv.width,H=cv.height,X0=-0.62,X1=1.78,Y0=-0.55,Y1=0.55;
const sx=x=>(x-X0)/(X1-X0)*W,sy=y=>H-(y-Y0)/(Y1-Y0)*H;
const PC=0.25;let CA=1,SA=0;const toBody=(x,y)=>{const dx=x-PC;return [dx*CA-y*SA+PC,dx*SA+y*CA]},toDisp=(x,y)=>{const dx=x-PC;return [dx*CA+y*SA+PC,-dx*SA+y*CA]};
let GX=150,GY=70;let R=null,geo=null,field=null,bg=document.createElement('canvas');bg.width=GX;bg.height=GY;
function cmap(cp){const s=Math.max(-1,Math.min(1,cp<0?cp/1.6:cp));const st=[[-1,[130,210,255]],[-0.5,[44,122,214]],[0,[13,34,58]],[0.5,[196,104,48]],[1,[255,196,120]]];
  for(let i=0;i<4;i++){const [a,ca]=st[i],[b,cb]=st[i+1];if(s<=b){const f=(s-a)/(b-a);return ca.map((v,k)=>Math.round(v+(cb[k]-v)*f))}}return st[4][1]}
let BF=null,PR=null;
function buildField(){GX=150;GY=70;bg.width=GX;bg.height=GY;const u=new Float32Array(GX*GY),v=new Float32Array(GX*GY),inb=new Uint8Array(GX*GY),img=bg.getContext('2d').createImageData(GX,GY);
  const F=BF,ca=Math.cos(R.a),sa=Math.sin(R.a),fx=F.NXb/(F.BX1-F.BX0),fy=F.NYb/(F.BY1-F.BY0);const YM=Math.max(...R.Y.map(Math.abs))+0.01;
  for(let j=0;j<GY;j++)for(let i=0;i<GX;i++){const x=X0+(i+0.5)/GX*(X1-X0),y=Y1-(j+0.5)/GY*(Y1-Y0),k=j*GX+i;
    const bp=toBody(x,y);if(bp[0]>-0.01&&bp[0]<1.01&&Math.abs(bp[1])<YM&&inside(R,bp[0],bp[1])){inb[k]=1;img.data.set([13,34,58,255],k*4);continue}
    const fi=(bp[0]-F.BX0)*fx-0.5,fj=(bp[1]-F.BY0)*fy-0.5,i0=Math.max(0,Math.min(F.NXb-2,Math.floor(fi))),j0=Math.max(0,Math.min(F.NYb-2,Math.floor(fj))),tx=Math.min(1,Math.max(0,fi-i0)),ty=Math.min(1,Math.max(0,fj-j0));
    let wb;const q=j0*F.NXb+i0;
    if(F.inb[q]||F.inb[q+1]||F.inb[q+F.NXb]||F.inb[q+F.NXb+1])wb=velAt(R,bp[0],bp[1]);
    else{const L2=(A)=>A[q]*(1-tx)*(1-ty)+A[q+1]*tx*(1-ty)+A[q+F.NXb]*(1-tx)*ty+A[q+F.NXb+1]*tx*ty;wb=[ca*L2(F.ux)+sa*L2(F.uy),ca*L2(F.vx)+sa*L2(F.vy)]}
    const w=[wb[0]*CA+wb[1]*SA,-wb[0]*SA+wb[1]*CA];u[k]=w[0];v[k]=w[1];
    const c=cmap(1-(w[0]*w[0]+w[1]*w[1]));img.data.set([c[0],c[1],c[2],255],k*4)}
  for(let pass=0;pass<2;pass++)for(let j=0;j<GY;j++)for(let i=0;i<GX;i++){const k=j*GX+i;if(!inb[k])continue;let r=0,g=0,b=0,n=0;
    for(const [di,dj] of [[1,0],[-1,0],[0,1],[0,-1]]){const ii=i+di,jj=j+dj;if(ii<0||jj<0||ii>=GX||jj>=GY)continue;const kk=jj*GX+ii;if(inb[kk]&&pass===0)continue;r+=img.data[kk*4];g+=img.data[kk*4+1];b+=img.data[kk*4+2];n++}
    if(n)img.data.set([r/n,g/n,b/n,255],k*4)}
  bg.getContext('2d').putImageData(img,0,0);field={u,v,inb}}
function samp(x,y){const fi=(x-X0)/(X1-X0)*GX-0.5,fj=(Y1-y)/(Y1-Y0)*GY-0.5;const i=Math.floor(fi),j=Math.floor(fj);if(i<0||j<0||i>=GX-1||j>=GY-1)return null;
  const a=fi-i,b=fj-j,k=j*GX+i;if(field.inb[k]||field.inb[k+1]||field.inb[k+GX]||field.inb[k+GX+1])return null;
  const f=arr=>arr[k]*(1-a)*(1-b)+arr[k+1]*a*(1-b)+arr[k+GX]*(1-a)*b+arr[k+GX+1]*a*b;return [f(field.u),f(field.v)]}
const NP=matchMedia('(max-width:700px)').matches?420:900,P=[];
function seed(p,first){p.x=first?X0+Math.random()*(X1-X0):X0+Math.random()*0.05;p.y=Y0+Math.random()*(Y1-Y0);p.h=[];p.age=0}
for(let i=0;i<NP;i++){const p={};seed(p,true);P.push(p)}
let VIEW='both';const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
/* streaklines: particles leave fading trails on their own layer, like smoke in a real tunnel */
const TR=document.createElement('canvas');TR.width=W;TR.height=H;const tctx=TR.getContext('2d');let trailReset=true;
function staticLines(){tctx.clearRect(0,0,W,H);tctx.lineWidth=1.1;tctx.strokeStyle=VIEW==='flow'?'rgba(150,205,255,.8)':'rgba(240,248,255,.7)';
  for(let k=0;k<46;k++){let x=X0+0.002,y=Y0+(k+0.5)/46*(Y1-Y0);tctx.beginPath();tctx.moveTo(sx(x),sy(y));for(let n=0;n<700;n++){const v=samp(x,y);if(!v)break;x+=v[0]*0.004;y+=v[1]*0.004;tctx.lineTo(sx(x),sy(y));if(x>X1-0.01)break}tctx.stroke()}}
function draw(){if(cv.hidden||!cv.offsetParent){if(!reduce)requestAnimationFrame(draw);return}ctx.imageSmoothingEnabled=true;if(VIEW==='flow'){ctx.fillStyle='#121416';ctx.fillRect(0,0,W,H)}else{ctx.drawImage(bg,0,0,W,H);if(VIEW==='both'){ctx.fillStyle='rgba(18,20,22,.14)';ctx.fillRect(0,0,W,H)}}
  if(VIEW!=='press'){
    if(reduce){staticLines()}else{
      if(trailReset){tctx.clearRect(0,0,W,H);trailReset=false}
      tctx.globalCompositeOperation='destination-out';tctx.fillStyle='rgba(0,0,0,.075)';tctx.fillRect(0,0,W,H);tctx.globalCompositeOperation='source-over';
      tctx.lineCap='round';tctx.lineWidth=1.15;tctx.strokeStyle=VIEW==='flow'?'rgba(150,205,255,.9)':'rgba(240,248,255,.62)';tctx.beginPath();const dt=0.0042;
      for(const p of P){const x0=p.x,y0=p.y;let ok=true;for(let s=0;s<2;s++){const v1=samp(p.x,p.y);if(!v1){ok=false;break}const xm=p.x+v1[0]*dt/2,ym=p.y+v1[1]*dt/2,v2=samp(xm,ym);if(!v2){ok=false;break}p.x+=v2[0]*dt;p.y+=v2[1]*dt}
        if(!ok||p.x>X1-0.01){seed(p,false);continue}tctx.moveTo(sx(x0),sy(y0));tctx.lineTo(sx(p.x),sy(p.y))}
      tctx.stroke()}
    ctx.drawImage(TR,0,0)}
  ctx.beginPath();for(let i=0;i<R.X.length;i++){const d=toDisp(R.X[i],R.Y[i]);i?ctx.lineTo(sx(d[0]),sy(d[1])):ctx.moveTo(sx(d[0]),sy(d[1]))}ctx.closePath();const ag=ctx.createLinearGradient(0,sy(0.12),0,sy(-0.12));ag.addColorStop(0,'#5E7389');ag.addColorStop(.45,'#3D4249');ag.addColorStop(1,'#1F2226');ctx.fillStyle=ag;ctx.fill();ctx.strokeStyle='rgba(230,238,246,.9)';ctx.lineWidth=1.3;ctx.stroke();
  if(VS&&geo){const n=(geo.X.length-1)/2,near=(x,up)=>{let bi=up?n:0,bd=9;for(let i=up?n:0;i<=(up?2*n:n);i++){const d=Math.abs(geo.X[i]-x);if(d<bd){bd=d;bi=i}}return bi};
    const sep=VS.sepU!=null&&VS.sepU<0.97&&VS.cl>=0?VS.sepU:null;
    if(sep!=null){const i0=near(sep,true),pts=[];for(let i=i0;i<=2*n;i++)pts.push([geo.X[i],geo.Y[i]]);const te=pts[pts.length-1],H=(1-sep)*0.45,env=[];for(let k=0;k<=12;k++){const d=k/12*0.9,u=Math.min(1,(geo.X[i0]+d*1.2-geo.X[i0])/(1-geo.X[i0]+1e-6));env.push([geo.X[i0]+(te[0]+d-geo.X[i0])*Math.min(1,k/4+0.25),geo.Y[i0]+0.01+H*Math.sqrt(k/12)*(1+d)])}
      ctx.beginPath();pts.forEach((p,i)=>{const d=toDisp(p[0],p[1]);i?ctx.lineTo(sx(d[0]),sy(d[1])):ctx.moveTo(sx(d[0]),sy(d[1]))});{const d=toDisp(te[0]+0.9,te[1]-0.02);ctx.lineTo(sx(d[0]),sy(d[1]))}
      for(let k=env.length-1;k>=0;k--){const d=toDisp(env[k][0],env[k][1]);ctx.lineTo(sx(d[0]),sy(d[1]))}ctx.closePath();const wg=ctx.createLinearGradient(sx(toDisp(geo.X[i0],0)[0]),0,sx(toDisp(te[0]+0.9,0)[0]),0);wg.addColorStop(0,'rgba(255,190,120,.34)');wg.addColorStop(1,'rgba(255,190,120,0)');ctx.fillStyle=wg;ctx.fill();
      const ds=toDisp(geo.X[i0],geo.Y[i0]);ctx.fillStyle='#FFB070';ctx.beginPath();ctx.arc(sx(ds[0]),sy(ds[1]),5,0,7);ctx.fill();ctx.font='600 13px Archivo,system-ui,sans-serif';ctx.fillText('separation',sx(ds[0])+8,sy(ds[1])-10)}
    [[VS.trU,true],[VS.trL,false]].forEach(([x,up])=>{if(x==null)return;const i=near(x,up),d=toDisp(geo.X[i],geo.Y[i]);ctx.fillStyle='#7DE3C3';ctx.beginPath();ctx.arc(sx(d[0]),sy(d[1]),4.5,0,7);ctx.fill();ctx.font='12px Archivo,system-ui,sans-serif';ctx.fillText('transition',sx(d[0])+7,sy(d[1])+(up?-8:16))})}
  // lift arrow at quarter chord
  const ax=sx(0.25),ay=sy(0.02),len=Math.max(-1.6,Math.min(2.2,VS?VS.cl:R.cl))*90;const ex=ax,ey=ay-len;
  ctx.strokeStyle='#7DF0B0';ctx.fillStyle='#7DF0B0';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(ax,ay);ctx.lineTo(ex,ey);ctx.stroke();
  const ang=Math.atan2(ey-ay,ex-ax);ctx.beginPath();ctx.moveTo(ex,ey);ctx.lineTo(ex-12*Math.cos(ang-0.4),ey-12*Math.sin(ang-0.4));ctx.lineTo(ex-12*Math.cos(ang+0.4),ey-12*Math.sin(ang+0.4));ctx.closePath();ctx.fill();
  ctx.font='600 15px Archivo,system-ui,sans-serif';ctx.fillText('Lift',ex+8,ey);
  // free-stream arrow
  ctx.strokeStyle='rgba(255,255,255,.7)';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(sx(-0.55),sy(-0.42));ctx.lineTo(sx(-0.55)+60,sy(-0.42));ctx.stroke();ctx.fillStyle='rgba(255,255,255,.8)';ctx.font='12px Archivo,system-ui,sans-serif';ctx.fillText('Wind '+fmt(+$('V').value,0)+' m/s',sx(-0.55),sy(-0.42)+18);ctx.beginPath();ctx.moveTo(sx(-0.55)+60,sy(-0.42));ctx.lineTo(sx(-0.55)+52,sy(-0.42)-5);ctx.lineTo(sx(-0.55)+52,sy(-0.42)+5);ctx.closePath();ctx.fill();
  if(!reduce)requestAnimationFrame(draw)}
/* ---------- plots ---------- */
function axes(g,w,h,xl,yl,xr,yr,fx,fy){g.clearRect(0,0,w,h);g.font='11px Archivo,system-ui,sans-serif';g.strokeStyle='rgba(50,54,59,.12)';g.fillStyle='#4E6277';
  const L=40,B=24,T=10,Rr=10,X=v=>L+(v-xr[0])/(xr[1]-xr[0])*(w-L-Rr),Y=v=>h-B-(v-yr[0])/(yr[1]-yr[0])*(h-B-T);
  fx.forEach(v=>{g.beginPath();g.moveTo(X(v),T);g.lineTo(X(v),h-B);g.stroke();g.textAlign='center';g.fillText(v,X(v),h-8)});
  fy.forEach(v=>{g.beginPath();g.moveTo(L,Y(v));g.lineTo(w-Rr,Y(v));g.stroke();g.textAlign='right';g.fillText(+v.toFixed(2),L-5,Y(v)+4)});
  g.save();g.translate(11,(h-B)/2);g.rotate(-Math.PI/2);g.textAlign='center';g.fillText(yl,0,0);g.restore();g.textAlign='right';g.fillText(xl,w-Rr,h-B-4);return [X,Y]}
function ticks(a,b){const s=(b-a)/4,p=Math.pow(10,Math.floor(Math.log10(s))),m=s/p,st=(m<1.5?1:m<3.5?2:5)*p,o=[];for(let v=Math.ceil(a/st)*st;v<=b+1e-9;v+=st)o.push(+v.toFixed(6));return o}
function plotCp(){const c=$('cp'),g=c.getContext('2d'),w=c.width,h=c.height,N=R.N,half=N/2;let mn=-1,mx=1;R.Cp.forEach(v=>{mn=Math.min(mn,-v);mx=Math.max(mx,-v)});
  const [X,Y]=axes(g,w,h,'x/c','−Cp',[0,1],[mn,mx],[0,0.25,0.5,0.75,1],ticks(mn,mx));
  [[0,half,'#E08A2E'],[half,N,'#1F6FB8']].forEach(([a,b,col])=>{g.strokeStyle=col;g.lineWidth=2;g.beginPath();for(let i=a;i<b;i++){const px=X(R.xm[i]),py=Y(-R.Cp[i]);i===a?g.moveTo(px,py):g.lineTo(px,py)}g.stroke()})}
let curve=null;
function plotCl(){const c=$('cla'),g=c.getContext('2d'),w=c.width,h=c.height;const as=curve.map(p=>p[0]),cs=curve.map(p=>p[1]),th=as.map(a=>2*Math.PI*(a-A0)*Math.PI/180);
  const mn=Math.min(...cs,...th),mx=Math.max(...cs,...th);const [X,Y]=axes(g,w,h,'α (deg)','Cl',[as[0],as[as.length-1]],[mn,mx],ticks(as[0],as[as.length-1]),ticks(mn,mx));
  g.strokeStyle='#8796A8';g.setLineDash([5,4]);g.lineWidth=1.5;g.beginPath();as.forEach((a,i)=>i?g.lineTo(X(a),Y(th[i])):g.moveTo(X(a),Y(th[i])));g.stroke();g.setLineDash([]);
  g.strokeStyle='#9AA8B6';g.lineWidth=1.6;g.beginPath();curve.forEach((p,i)=>i?g.lineTo(X(p[0]),Y(p[1])):g.moveTo(X(p[0]),Y(p[1])));g.stroke();
  g.strokeStyle='#1F6FB8';g.lineWidth=2.4;g.beginPath();curveV.forEach((p,i)=>i?g.lineTo(X(p[0]),Y(p[1])):g.moveTo(X(p[0]),Y(p[1])));g.stroke();
  g.strokeStyle='#222529';g.lineWidth=1.5;LOG.forEach(p=>{g.beginPath();g.arc(X(p[0]),Y(p[1]),3.5,0,7);g.stroke()});
  const a=+$('aoa').value;g.fillStyle='#C0392B';g.beginPath();g.arc(X(a),Y(VS.cl),5,0,7);g.fill()}
function plotPol(){const c=$('pol'),g=c.getContext('2d'),w=c.width,h=c.height,cds=curveV.map(p=>p[2]).filter(v=>v<0.12),cls=curveV.map(p=>p[1]),xm=Math.min(0.12,Math.max(...cds)*1.05);
  const [X,Y]=axes(g,w,h,'Cd','Cl',[0,xm],[Math.min(...cls),Math.max(...cls)*1.05],ticks(0,xm),ticks(Math.min(...cls),Math.max(...cls)));
  let best=[0,0,0];curveV.forEach(p=>{if(p[2]>0&&p[1]/p[2]>best[2])best=[p[2],p[1],p[1]/p[2]]});
  g.strokeStyle='#16A37F';g.setLineDash([4,4]);g.lineWidth=1.3;g.beginPath();g.moveTo(X(0),Y(0));g.lineTo(X(Math.min(xm,best[0]*2.2)),Y(best[1]*Math.min(xm,best[0]*2.2)/best[0]));g.stroke();g.setLineDash([]);
  g.strokeStyle='#1F6FB8';g.lineWidth=2.4;g.beginPath();let st=false;curveV.forEach(p=>{if(p[2]>xm){st=false;return}st?g.lineTo(X(p[2]),Y(p[1])):g.moveTo(X(p[2]),Y(p[1]));st=true});g.stroke();
  g.strokeStyle='#222529';g.lineWidth=1.5;LOG.forEach(p=>{if(p[2]<=xm){g.beginPath();g.arc(X(p[2]),Y(p[1]),3.5,0,7);g.stroke()}});
  g.fillStyle='#16A37F';g.textAlign='left';g.font='11px Archivo,system-ui,sans-serif';g.fillText('best L/D '+best[2].toFixed(0),X(best[0])+6,Y(best[1])+12);
  if(VS.cd<=xm){g.fillStyle='#C0392B';g.beginPath();g.arc(X(VS.cd),Y(VS.cl),5,0,7);g.fill()}}
function plotBL(){const c=$('blp'),g=c.getContext('2d'),w=c.width,h=c.height,[X,Y]=axes(g,w,h,'x/c','H',[0,1],[1,3.2],[0,0.25,0.5,0.75,1],[1,1.5,2,2.5,3]);
  g.strokeStyle='#E08A2E';g.setLineDash([3,3]);g.beginPath();g.moveTo(X(0),Y(2.4));g.lineTo(X(1),Y(2.4));g.stroke();g.setLineDash([]);g.fillStyle='#B9652E';g.textAlign='right';g.fillText('turbulent separation',X(1)-4,Y(2.4)-5);
  [[VS.L,'#E08A2E'],[VS.U,'#1F6FB8']].forEach(([o,col])=>{g.strokeStyle=col;g.lineWidth=2;g.beginPath();let st=false;for(let i=0;i<o.x.length;i++){const H=Math.min(3.2,o.H[i]);if(!(H>0))continue;st?g.lineTo(X(o.x[i]),Y(H)):g.moveTo(X(o.x[i]),Y(H));st=true}g.stroke();
    if(o.tr!=null){g.fillStyle=col;g.beginPath();g.arc(X(o.tr),Y(1.12),4,0,7);g.fill()}});
  g.fillStyle='#4E6277';g.textAlign='left';g.fillText('dots: transition',X(0.02),Y(1.12)-8)}
/* ---------- thin airfoil zero-lift angle ---------- */
let A0=0;function thinA0(geo){const {m,p}=geo;if(m===0)return 0;let s=0;const n=2000;for(let k=0;k<n;k++){const th=(k+0.5)/n*Math.PI,x=(1-Math.cos(th))/2,dy=x<p?2*m/(p*p)*(p-x):2*m/((1-p)**2)*(p-x);s+=dy*(Math.cos(th)-1)*(Math.PI/n)}return -(1/Math.PI)*s*180/Math.PI}
/* ---------- run ---------- */
const fmt=(v,d)=>v==null||!isFinite(v)?'–':v.toLocaleString('en-IN',{minimumFractionDigits:d,maximumFractionDigits:d});
let lastCode='',VS=null,curveV=[],curveVK='',TRIP=false,LOG=[];
function run(fast){let code=$('code').value.replace(/\D/g,'').padStart(4,'0').slice(0,4);if(+code.slice(2)<1)code=code.slice(0,2)+'12';
  if(+code[0]>0&&+code[1]===0)code=code[0]+'4'+code.slice(2);
  const a=+$('aoa').value;$('aoaV').textContent=a.toFixed(1)+'°';
  if(code!==lastCode){geo=naca4(code,80);A0=thinA0(geo);PR=panelPrep(geo);BF=bodyField(PR);curve=[];for(let x=-8;x<=18;x+=1)curve.push([x,panelAt(PR,x).cl]);lastCode=code;
    document.querySelectorAll('#presets button').forEach(b=>b.classList.toggle('on',b.dataset.c===code))}
  R=panelAt(PR,a);CA=Math.cos(R.a);SA=Math.sin(R.a);buildField();
  const V=+$('V').value,c=+$('c').value,rho=+$('alt').value,mu=1.81e-5,Re=rho*V*c/mu,Lp=0.5*rho*V*V*c*R.cl;
  const VO={trip:TRIP?0.05:null,a0:A0*Math.PI/180};VS=VWT.viscous(R,Re,VO);const vk=code+'|'+Math.round(Re/1e3)+'|'+TRIP;
  if(vk!==curveVK){curveVK=vk;curveV=[];for(let x=-10;x<=24;x+=0.5){const r=panelAt(PR,x),v=VWT.viscous(r,Re,VO);curveV.push([x,v.cl,v.cd])}}
  const mx=curveV.reduce((m,p)=>p[1]>m[1]?p:m,[0,-9]),Cd=VS.cd,cl=VS.cl,q=0.5*rho*V*V,LpV=q*c*cl,Dp=q*c*Cd;
  const th=2*Math.PI*(a-A0)*Math.PI/180,stall=a>mx[0]+0.25&&VS.f<0.97;
  $('oCl').textContent=fmt(cl,4);$('oCm').textContent=fmt(R.cm,4);$('oTh').textContent=fmt(R.cl,2)+' / '+fmt(th,2);$('oA0').textContent=fmt(A0,2)+'°';
  $('oL').textContent=fmt(LpV,1)+' N';$('oRe').textContent=Re>=1e5?(Re/1e6).toFixed(2)+' ×10⁶':fmt(Re,0);$('oCd').textContent=fmt(Cd,4);$('oLD').textContent=fmt(cl/Cd,1);
  const xs=v=>v==null?'none':fmt(v*100,0)+'%';$('oTr').textContent=xs(VS.trU)+' / '+xs(VS.trL);$('oSep').textContent=VS.sepU==null||VS.sepU>0.97?'attached':fmt(VS.sepU*100,0)+'% chord';
  $('oMax').textContent=fmt(mx[1],2)+' at '+fmt(mx[0],1)+'°';$('oD').textContent=fmt(Dp,2)+' N';
  $('hCl').textContent=fmt(cl,3);$('hA').textContent=a.toFixed(1)+'°';$('hL').textContent=fmt(LpV,1)+' N';
  const wn=$('wwarn');if(stall){wn.textContent=`Stalled: the boundary layer separates at ${fmt(VS.sepU*100,0)}% chord and the lift has dropped ${fmt((1-cl/(R.cl*VS.K||1))*100,0)}% below attached flow.`;wn.style.display='block'}else if(VS.f<0.97){wn.textContent=`Trailing-edge separation is creeping forward (${fmt(VS.sepU*100,0)}% chord): the lift curve is bending over towards stall at about ${fmt(mx[0],1)}°.`;wn.style.display='block'}else wn.style.display='none';
  plotCp();plotCl();plotPol();plotBL();if(reduce)draw();
  window.WTView=Object.assign(window.WTView||{},{geo,R,V:VS,code,a,Vinf:V,Re,q,c,rho,L:LpV,D:Dp,cl,cd:Cd,clmax:mx[1],astall:mx[0],trip:TRIP});dispatchEvent(new Event('wt-change'));
  if(!fast){clearTimeout(run.sv);run.sv=setTimeout(()=>{try{localStorage.setItem('vyadh_lab_wind',JSON.stringify({t:'Airfoil aerodynamics study (panel method)',d:`Analysed the NACA ${code} airfoil with a vortex-panel method at ${a.toFixed(1)}° angle of attack\nComputed a lift coefficient of ${fmt(R.cl,3)} and the pressure distribution, against ${fmt(th,3)} from thin-airfoil theory\nFound a zero-lift angle of ${fmt(A0,2)}° and compared the lift curve with theory`,at:new Date().toISOString().slice(0,10)}))}catch(e){}},800)}}
const PRE=['0006','0012','0018','2412','4412','4415','6409','2408'];
$('presets').innerHTML=PRE.map(c=>`<button type="button" data-c="${c}">NACA ${c}</button>`).join('');
document.querySelectorAll('#presets button').forEach(b=>b.onclick=()=>{$('code').value=b.dataset.c;run()});
let tmr;['code','V','c','alt'].forEach(id=>$(id).addEventListener('input',()=>{clearTimeout(tmr);tmr=setTimeout(run,120)}));
let busy=false;$('aoa').addEventListener('input',()=>{if(busy)return;busy=true;requestAnimationFrame(()=>{run(true);busy=false})});$('aoa').addEventListener('change',()=>run(false));
document.querySelectorAll('.view button').forEach(b=>b.onclick=()=>{const v=b.dataset.v;document.querySelectorAll('.view button').forEach(x=>x.setAttribute('aria-pressed',x===b));
  const d3=v==='3d';cv.hidden=d3;$('cv3').hidden=!d3;document.querySelector('.legend').style.display=d3?'none':'';if(d3){window.WTView.show3d=true;dispatchEvent(new Event('wt-3d'));if(window.WT3D)WT3D.size();return}VIEW=v;trailReset=true;if(reduce)draw()});
document.querySelectorAll('#trip button').forEach(b=>b.onclick=()=>{TRIP=b.dataset.v==='trip';document.querySelectorAll('#trip button').forEach(x=>{x.setAttribute('aria-pressed',x===b);x.style.background=x===b?'var(--ink)':'#fff';x.style.color=x===b?'#fff':''});run()});
document.querySelector('#trip button[data-v="free"]').style.background='var(--ink)';document.querySelector('#trip button[data-v="free"]').style.color='#fff';
let swT=0;$('sweep').onclick=()=>{if(swT){clearInterval(swT);swT=0;$('sweep').textContent='Run an angle sweep';$('sweep').classList.remove('on');return}
  LOG=[];let x=-6;$('aoa').value=x;$('sweep').textContent='Stop the sweep';$('sweep').classList.add('on');
  swT=setInterval(()=>{$('aoa').value=x;run(true);LOG.push([x,VS.cl,VS.cd]);plotCl();plotPol();x+=1;if(x>22){clearInterval(swT);swT=0;$('sweep').textContent='Run an angle sweep';$('sweep').classList.remove('on');window.WTView.swept=true;run()}},reduce?60:420)};
/* ---------- lab record (see labrecord.js) ---------- */
(window.LabRecordSources=window.LabRecordSources||{}).wt=function(){if(!R||!PR||!geo)return null;
  const n=(v,d)=>v==null||!isFinite(v)?'–':(v<0?'−':'')+Math.abs(v).toFixed(d),code=lastCode,a=+$('aoa').value,V=+$('V').value,c=+$('c').value,rho=+$('alt').value,mu=1.81e-5;
  const q=0.5*rho*V*V,Re=rho*V*c/mu,tc=geo.t,lam=Re<=5e5,Cd=VS.cd,TR=v=>v==null?'none':n(v,3);
  const th=x=>2*Math.PI*(x-A0)*Math.PI/180,sweep=[];for(let x=-4;x<=20;x+=2){const r=panelAt(PR,x),v=VWT.viscous(r,Re,{trip:TRIP?0.05:null,a0:A0*Math.PI/180});sweep.push([x,r.cl,th(x),r.cm,q*c*v.cl,v.cl,v.cd])}
  const s1=sweep.find(r=>r[0]===-2),s2=sweep.find(r=>r[0]===8),slope=(s2[1]-s1[1])/10,slopeR=slope*180/Math.PI;
  let aL0=null;for(let i=1;i<curve.length;i++){const [x0,y0]=curve[i-1],[x1,y1]=curve[i];if(y0<=0&&y1>0){aL0=x0+(0-y0)/(y1-y0)*(x1-x0);break}}
  const N=R.N,half=N/2,surf=(i0,i1)=>{const o=[];for(let i=i0;i<i1;i++)o.push([R.xm[i],R.Cp[i]]);return o.sort((p,r)=>p[0]-r[0])},lo=surf(0,half),up=surf(half,N);
  const at=(S,x)=>{for(let i=1;i<S.length;i++)if(S[i][0]>=x){const [x0,y0]=S[i-1],[x1,y1]=S[i];return y0+(y1-y0)*(x-x0)/(x1-x0)}return S[S.length-1][1]};
  const XS=[0.025,0.05,0.1,0.2,0.3,0.4,0.5,0.6,0.7,0.8,0.9,0.95],cpRows=XS.map(x=>[x.toFixed(3),n(at(up,x),3),n(at(lo,x),3),n(at(lo,x)-at(up,x),3)]);
  const pk=up.reduce((m,p)=>p[1]<m[1]?p:m,[0,9]),Ma=V/340.3,cl=R.cl,thA=th(a),Lp=q*c*cl,sym=geo.m===0;
  const fig=(id,fmt)=>{const cv=$(id);return {src:cv.toDataURL(fmt==='JPEG'?'image/jpeg':'image/png',0.88),fmt:fmt||'PNG',w:cv.width,h:cv.height}};
  const camber=sym?'a symmetric section (no camber)':`maximum camber ${n(geo.m*100,0)}% of the chord at ${n(geo.p*10,0)}0% chord`;
  return {page:'wind-tunnel.html',file:`Lab record - NACA ${code} airfoil`,short:`NACA ${code} airfoil: pressure distribution and lift`,
   title:`Pressure distribution, lift, drag and stall of a NACA ${code} airfoil`,
   aim:`To determine the surface pressure distribution and the lift coefficient of a NACA ${code} airfoil at different angles of attack, and to compare the lift curve with thin-airfoil theory.`,
   apparatus:[`Vyadh virtual wind tunnel (Hess–Smith panel method with ${N} panels and the Kutta condition)`,`NACA ${code} airfoil: ${camber}, thickness ${n(tc*100,0)}% of the chord`,`Chord c = ${n(c,3)} m, free-stream speed V_{∞} = ${n(V,1)} m/s, air density ρ = ${n(rho,3)} kg/m³, viscosity μ = 1.81 × 10^{−5} Pa·s`],
   theory:[`An airfoil produces lift by turning the oncoming air. The flow speeds up over the upper surface and slows on the lower surface, so the pressure above is lower than below. Outside the thin boundary layer the flow is nearly inviscid and incompressible, so it can be modelled as a potential flow.`,
    `In the panel method the airfoil surface is divided into straight panels. Each panel carries a source of constant strength, and all panels carry the same vortex strength γ. The strengths are found by requiring the flow to be tangent to the surface at every panel midpoint, together with the Kutta condition: the flow must leave the sharp trailing edge smoothly, with equal speeds on the upper and lower surfaces. Once the surface speed V_{t} is known, Bernoulli's equation gives the pressure coefficient:`,
    {f:'C_{p} = (p − p_{∞}) / (½ρV_{∞}^{2}) = 1 − (V_{t} / V_{∞})^{2}'},
    `The lift and pitching-moment coefficients follow by integrating the pressure over the surface. By the Kutta–Joukowski theorem the lift per unit span is also L' = ρV_{∞}Γ, where Γ is the circulation round the airfoil.`,
    {f:"C_{L} = L' / (½ρV_{∞}^{2}c)",note:'Lift coefficient per unit span (two-dimensional).'},
    `Thin-airfoil theory replaces the airfoil by its camber line. It predicts a lift-curve slope of 2π per radian (0.1097 per degree) and a zero-lift angle α_{L0} that depends only on the camber line z(x):`,
    {f:'C_{L} = 2π(α − α_{L0})'},
    {f:'α_{L0} = −(1/π) ∫ (dz/dx)(cos θ − 1) dθ,   from θ = 0 to π',note:'where x = (c/2)(1 − cos θ). For a symmetric airfoil α_{L0} = 0.'},
    `The four-digit NACA section has maximum camber m at chordwise position p and thickness t, all as fractions of the chord. The thickness distribution is`,
    {f:'y_{t} = 5t(0.2969√x − 0.1260x − 0.3516x^{2} + 0.2843x^{3} − 0.1036x^{4})'},
    `The Reynolds number compares inertia with viscosity and sets the state of the boundary layer. The profile drag, which the inviscid panel method cannot give, is estimated from flat-plate skin friction with a thickness form factor:`,
    {f:'Re = ρV_{∞}c / μ'},
    {f:lam?'C_{f} = 1.328 / √Re   (laminar)':'C_{f} = 0.455 / (log_{10} Re)^{2.58}   (turbulent)'},
    {f:'θ²(s) = (0.45/Re) U_{e}^{−6} ∫ U_{e}^{5} ds   (laminar, Thwaites)'},
    `Transition is predicted with Michel's criterion, or forced by a trip strip. The turbulent layer is followed with Head's entrainment method; it separates when the shape factor H = δ*/θ reaches 2.4. The profile drag comes from the momentum thickness at the trailing edge (Squire and Young):`,
    {f:'C_{d} = 2θ_{TE}(U_{e,TE}/V_{∞})^{(H_{TE}+5)/2},   summed over both surfaces'},
    `Past separation the lift follows Kirchhoff's flat-plate relation with the attached fraction f of the chord: C_{N} = C_{N,attached}((1 + √f)/2)^{2}. This produces the stall.`],
   procedure:[`Open the virtual wind tunnel at vyadhaerospace.online/wind-tunnel.html.`,`Enter the airfoil code NACA ${code}.`,`Set the wind speed to ${n(V,1)} m/s, the chord to ${n(c,3)} m and the air density to ${n(rho,3)} kg/m³.`,
    `Set the angle of attack to −4° and record the lift coefficient C_{L}, the moment coefficient C_{m,c/4} and the lift per unit span.`,`Increase the angle of attack in steps of 2° up to 12°, recording the same readings at each step (Table 1).`,
    `Set the angle of attack to ${n(a,1)}° and record the pressure coefficient on the upper and lower surfaces at the chordwise stations of Table 2.`,`Plot C_{L} against α together with the thin-airfoil line, and plot −C_{p} against x/c for both surfaces.`],
   observations:[{caption:`Lift and moment of NACA ${code} against angle of attack (V_{∞} = ${n(V,1)} m/s, c = ${n(c,3)} m)`,head:['Sr. no.','α (deg)','C_{L} inviscid','C_{L} thin airfoil','C_{L} viscous','C_{D}','C_{m,c/4}',"L' (N/m)"],widths:[0.6,0.7,1.1,1.1,1.1,1,1,1],
     rows:sweep.map((r,i)=>[i+1,n(r[0],1),n(r[1],4),n(r[2],4),n(r[5],4),n(r[6],5),n(r[3],4),n(r[4],2)])},
    {caption:`Boundary layer at α = ${n(a,1)}° (Re = ${(Re/1e6).toFixed(3)} × 10^{6}, ${TRIP?'tripped at 5% chord':'free transition'})`,head:['Quantity','Upper surface','Lower surface'],widths:[1.6,1.2,1.2],left:[0],rows:[['Transition x/c',TR(VS.trU),TR(VS.trL)],['Turbulent separation x/c',VS.sepU==null||VS.sepU>0.97?'none':n(VS.sepU,3),VS.sepL==null||VS.sepL>0.97?'none':n(VS.sepL,3)],['Momentum thickness θ/c at 0.97c',n(VS.te[0].th,5),n(VS.te[1].th,5)],['Shape factor H there',n(VS.te[0].H,3),n(VS.te[1].H,3)]]},
    {caption:`Pressure coefficient on the surfaces at α = ${n(a,1)}°`,head:['x/c','C_{p} upper surface','C_{p} lower surface','ΔC_{p} (lower − upper)'],rows:cpRows,note:'ΔC_{p} is the local loading; its area under the curve, taken along the chord, gives the normal-force coefficient.'}],
   figures:[{...fig('cv','JPEG'),caption:`Streamlines and surface pressure around NACA ${code} at α = ${n(a,1)}°`},{...fig('cp'),caption:`Pressure distribution −C_{p} against x/c at α = ${n(a,1)}° (blue: upper surface, orange: lower surface)`,maxW:140},{...fig('cla'),caption:'Lift curve: panel method (line) and thin-airfoil theory (dashed)',maxW:140}],
   calc:[`Dynamic pressure: q = ½ρV_{∞}^{2} = 0.5 × ${n(rho,3)} × ${n(V,1)}^{2} = ${n(q,1)} Pa.`,
    `Reynolds number: Re = ρV_{∞}c/μ = ${n(rho,3)} × ${n(V,1)} × ${n(c,3)} / (1.81 × 10^{−5}) = ${(Re/1e6).toFixed(3)} × 10^{6}, so the boundary layer is ${lam?'mostly laminar':'turbulent over most of the chord'}.`,
    `Thin-airfoil lift at α = ${n(a,1)}°: C_{L} = 2π(α − α_{L0}) = 2π × (${n(a,2)} − (${n(A0,2)})) × π/180 = ${n(thA,4)}. The panel method gives ${n(cl,4)}.`,
    `Lift per unit span at α = ${n(a,1)}°: L' = qcC_{L} = ${n(q,1)} × ${n(c,3)} × ${n(cl,4)} = ${n(Lp,2)} N/m.`,
    `Lift-curve slope from Table 1 between −2° and 8°: a = (${n(s2[1],4)} − (${n(s1[1],4)})) / 10 = ${n(slope,4)} per degree = ${n(slopeR,3)} per radian, against 2π = 6.283 per radian.`,
    `Zero-lift angle from the panel method, by interpolating the lift curve to C_{L} = 0: α_{L0} = ${n(aL0,2)}°. Thin-airfoil theory gives ${n(A0,2)}°.`,
    `Boundary layer at α = ${n(a,1)}°: transition at ${TR(VS.trU)} (upper) and ${TR(VS.trL)} (lower). Squire-Young drag C_{d} = ${n(Cd,5)} (friction and form ${n(VS.cdf,5)}${VS.cdp>1e-5?`, separated pressure drag ${n(VS.cdp,5)}`:''}), so L/D = ${n(VS.cl/Cd,1)}.`,
    `Maximum lift from the viscous lift curve: C_{L,max} = ${n(window.WTView.clmax,3)} at α = ${n(window.WTView.astall,1)}°.`],
   result:[`Lift coefficient at α = ${n(a,1)}°: ${n(cl,4)} (panel method), ${n(thA,4)} (thin-airfoil theory).`,`Lift-curve slope: ${n(slope,4)} per degree (${n(slopeR,3)} per radian).`,`Zero-lift angle: ${n(aL0,2)}° (panel method), ${n(A0,2)}° (thin-airfoil theory).`,
    `Moment coefficient about the quarter chord: ${n(R.cm,4)} at α = ${n(a,1)}°.`,`Lowest surface pressure: C_{p} = ${n(pk[1],3)} on the upper surface at x/c = ${n(pk[0],3)}.`,`Reynolds number ${(Re/1e6).toFixed(3)} × 10^{6}; C_{d} = ${n(Cd,4)}, L/D = ${n(VS.cl/Cd,1)}; C_{L,max} = ${n(window.WTView.clmax,2)} at ${n(window.WTView.astall,1)}°.`],
   conclusion:[`The lift coefficient of the NACA ${code} rises linearly with angle of attack over the range tested, with a slope of ${n(slopeR,3)} per radian. This is ${n(Math.abs(slopeR/(2*Math.PI)-1)*100,1)}% ${slopeR>2*Math.PI?'above':'below'} the thin-airfoil value of 2π${slopeR>2*Math.PI?`, because a section of finite thickness (here ${n(tc*100,0)}%) raises the inviscid lift-curve slope slightly`:''}.`,
    sym?`Being symmetric, the airfoil gives no lift at zero angle of attack, and its moment about the quarter chord stays close to zero: the quarter chord is close to its aerodynamic centre.`:`The camber makes the airfoil lift at zero angle of attack, so the zero-lift angle is negative (${n(aL0,2)}°), in close agreement with thin-airfoil theory. The nearly constant, negative moment about the quarter chord is the nose-down moment typical of positive camber.`,
    `The pressure distribution shows a strong suction peak near the leading edge of the upper surface. Most of the lift comes from this suction on the upper surface rather than from the pressure rise on the lower surface.`],
   errors:[`The boundary layer is computed from the inviscid surface speed and does not feed back on it (one-way coupling), so separation and stall are estimates; thin sections that stall from the leading edge are not captured.`,`The flow is treated as incompressible. At ${n(V,1)} m/s the Mach number is ${n(Ma,3)}, ${Ma<0.3?'well within the incompressible range (below about 0.3)':'above about 0.3, where compressibility starts to matter'}.`,
    `The airfoil is two-dimensional (infinite span), so there are no tip vortices or induced drag.`,`Transition by Michel's criterion assumes a smooth model in a low-turbulence tunnel.`,`The surface is represented by ${N} straight panels; finer panelling changes C_{L} by well under 1%.`],
   viva:[['What is the Kutta condition and why is it needed?','Potential flow allows any amount of circulation round an airfoil. The Kutta condition picks the one value seen in a real flow: the flow leaves the sharp trailing edge smoothly with equal speeds on both surfaces. It therefore fixes the circulation and the lift.'],
    ['Why is the zero-lift angle of a cambered airfoil negative?','The camber already turns the flow downward, so the airfoil makes lift at zero angle of attack. It must be pitched nose-down to a negative angle before the lift becomes zero. A symmetric airfoil has a zero-lift angle of zero.'],
    ['Where does C_{p} = 1 occur, and what does it mean?','At the stagnation point, where the flow comes to rest and the static pressure equals the free-stream total pressure. It lies near the leading edge, moving onto the lower surface as the angle of attack increases.'],
    ['Why is the measured lift-curve slope of a real airfoil below 2π per radian?','The boundary layer thickens over the rear of the upper surface, which reduces the effective camber and the circulation. Measured slopes are typically 0.095 to 0.105 per degree, against 0.1097 from thin-airfoil theory.'],
    ['What causes stall?','The adverse pressure gradient behind the suction peak grows with angle of attack until the turbulent boundary layer separates. The separated region spreads forward from the trailing edge, the effective camber falls, and the lift drops.'],
    ['What is the aerodynamic centre?','The point about which the pitching moment does not change with angle of attack. Thin-airfoil theory places it at the quarter chord, which is why moments are quoted about c/4.']]}};
/* ---------- Pro ---------- */
function needPro(){if(VyadhPro.has('tools'))return false;$('pro').showModal();return true}
$('csv').onclick=()=>{if(needPro())return;let s='panel,x_mid,y_mid,surface,Cp,Vt_over_Vinf\n';const half=R.N/2;for(let i=0;i<R.N;i++)s+=`${i+1},${R.xm[i].toFixed(6)},${R.ym[i].toFixed(6)},${i<half?'lower':'upper'},${R.Cp[i].toFixed(6)},${R.Vt[i].toFixed(6)}\n`;
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([s],{type:'text/csv'}));a.download=`NACA${lastCode}-alpha${$('aoa').value}-Cp.csv`;a.click()};
$('pdf').onclick=async()=>{if(needPro())return;const b=$('pdf');b.disabled=true;b.textContent='Preparing…';
  try{await new Promise((ok,no)=>{if(window.jspdf)return ok();const s=document.createElement('script');s.src='jspdf.umd.min.js';s.onload=ok;s.onerror=no;document.head.appendChild(s)});
  const {jsPDF}=window.jspdf,d=new jsPDF({unit:'mm',format:'a4'});const a=+$('aoa').value;
  d.setFillColor(7,20,38);d.rect(0,0,210,24,'F');d.setTextColor(255);d.setFont('helvetica','bold');d.setFontSize(14);d.text('Virtual Wind Tunnel Report',14,11);d.setFont('helvetica','normal');d.setFontSize(9.5);d.text(`NACA ${lastCode}  |  angle of attack ${a.toFixed(1)} deg  |  ${new Date().toLocaleDateString('en-IN')}`,14,18);
  d.addImage(cv.toDataURL('image/jpeg',0.9),'JPEG',14,30,182,182*H/W);let y=30+182*H/W+8;d.setTextColor(15,34,54);
  const rows=[['Lift coefficient Cl (panel method)',R.cl.toFixed(4)],['Moment coefficient Cm about c/4',R.cm.toFixed(4)],['Thin-airfoil Cl',$('oTh').textContent],['Zero-lift angle (thin airfoil)',$('oA0').textContent.replace('°',' deg')],['Wind speed / chord / density',`${$('V').value} m/s / ${$('c').value} m / ${$('alt').value} kg/m3`],['Reynolds number',$('oRe').textContent.replace('×10⁶','x10^6')],['Lift per metre span',$('oL').textContent],['Drag coefficient Cd (boundary layer)',$('oCd').textContent],['L/D',$('oLD').textContent],['Viscous Cl / max Cl',`${VS.cl.toFixed(4)} / ${$('oMax').textContent.replace('°',' deg')}`],['Transition upper / lower',$('oTr').textContent]];
  d.setFontSize(10);rows.forEach((r,i)=>{if(i%2){d.setFillColor(244,248,251);d.rect(14,y-4.5,182,7,'F')}d.text(r[0],16,y);d.text(String(r[1]),194,y,{align:'right'});y+=7});
  y+=4;d.addImage($('cp').toDataURL('image/png'),'PNG',14,y,88,88*220/560);d.addImage($('cla').toDataURL('image/png'),'PNG',108,y,88,88*220/560);y+=88*220/560+8;
  d.setFontSize(8.5);d.setTextColor(78,98,119);d.text(d.splitTextToSize('Method: Hess-Smith source and vortex panel method with 160 panels and the Kutta condition; lift and moment from surface pressure integration. Boundary layer: Thwaites (laminar), Michel transition, Head (turbulent), Squire-Young drag; stall from trailing-edge separation with the Kirchhoff relation. One-way coupled estimates.',182),14,y);
  d.setFontSize(7.5);d.setTextColor(135,150,168);d.text('Vyadh Aerospace Virtual Wind Tunnel  |  vyadhaerospace.online/wind-tunnel.html',14,290);d.save(`Wind tunnel - NACA ${lastCode} - ${a} deg.pdf`)}catch(e){}
  b.disabled=false;b.textContent='PDF report'};
try{const q=new URLSearchParams(location.search),c=(q.get('naca')||'').replace(/\D/g,''),g=parseFloat(q.get('a'));if(c.length===4)$('code').value=c;if(isFinite(g))$('aoa').value=Math.max(-8,Math.min(18,g))}catch(e){}
run();if(!reduce)requestAnimationFrame(draw);

/* guided walkthrough of the free run, and the sounds of the tunnel */
document.addEventListener('DOMContentLoaded', function () {
  var F = window.VLabFX, host = document.getElementById('fgx'); if (!F || !host) return;
  var q = function (s) { return document.querySelector(s); }, a0 = 0, v0 = '';
  var steps = function () { a0 = +$('aoa').value; v0 = (q('.view button[aria-pressed="true"]') || {}).dataset ? q('.view button[aria-pressed="true"]').dataset.v : ''; return [
    { el: function () { return $('code').closest('.row'); }, title: 'Choose an airfoil', text: 'Type any NACA 4-digit code, or pick one of the presets above it. In 2412 the 2 is the camber in per cent of the chord, the 4 is where the camber peaks in tenths of the chord, and 12 is the thickness in per cent.', before: function () { $('code').focus({ preventScroll: true }); } },
    { el: function () { return q('#paneFree .aoa'); }, title: 'Set the angle of attack', text: 'Tilt the model. The stagnation point moves under the nose, the suction peak grows on the upper surface, and the lift follows.', wait: function () { return Math.abs(+$('aoa').value - a0) >= 2; }, doText: 'Move the angle by at least 2 degrees.' },
    { el: function () { return q('#paneFree .tun'); }, title: 'Watch the flow', text: 'Streamlines bend round the airfoil and the colours show the pressure: blue is suction, orange is high pressure. Past the stall an orange region marks where the flow has left the upper surface.', block: 'start' },
    { el: function () { return q('#paneFree .view'); }, title: 'Change the view', text: 'See the streamlines alone, the pressure field, or the 3D tunnel with its smoke filaments, manometer bank and force balance.', wait: function () { var b = q('.view button[aria-pressed="true"]'); return b && b.dataset.v !== v0; }, doText: 'Pick another view.' },
    { el: function () { return $('sweep'); }, title: 'Run an angle sweep', text: 'The model tilts from &minus;6&deg; to 22&deg; and the balance is logged at every degree, as in a real tunnel test. The open dots on the lift curve and the polar are your sweep.', wait: function () { return !!(window.WTView && WTView.swept); }, doText: 'Press the green button and let the sweep finish.' },
    { el: function () { return q('#paneFree .out'); }, title: 'Read the results', text: 'Viscous and inviscid lift, moment, drag, L/D, where the boundary layer turns turbulent and where it separates, and the maximum lift.' },
    { el: function () { return q('#paneFree .plots'); }, title: 'The graphs', text: 'The pressure distribution on both surfaces, and the lift curve with the boundary layer, the inviscid panel method and thin-airfoil theory side by side.', block: 'start' },
    { el: function () { return q('#paneFree .lrp'); }, title: 'Lab record', text: 'One click turns this run into a lab record PDF: aim, theory, procedure, your readings, graphs, result and viva questions.' }]; };
  host.append(F.guide.button('Guide me through it', function () { F.guide.start(steps(), { title: 'Wind tunnel, free run', endTitle: 'You have flown the airfoil', endText: 'Try a thicker or more cambered section and compare the stall. For the course experiments, open Lab experiments at the top.' }); }));
  /* the fan during a sweep, the balance clicking at each angle */
  var sw = $('sweep'), loopStop = null;
  sw.addEventListener('click', function () { setTimeout(function () { if (!sw.classList.contains('on') || loopStop) return; loopStop = F.sound.run({ start: 'click', loop: 'fan' }, 60000);
    var w = setInterval(function () { if (sw.classList.contains('on')) return; clearInterval(w); if (loopStop) { loopStop(); loopStop = null; } }, 150); }, 0); });
  document.querySelectorAll('#paneFree .view button, #presets button, #trip button').forEach(function (b) { b.addEventListener('click', function () { F.sound.play('select'); }); });
});
})();
