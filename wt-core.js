/* Vyadh wind tunnel core (window.VWT): NACA 4-digit geometry, Hess-Smith panel method, and a viscous
   boundary-layer analysis for transition, separation, drag and stall. Shared by the page, the 3D tunnel and the tests. */
(function (G) {
function naca4(code,n){const m=+code[0]/100,p=+code[1]/10,t=+code.slice(2)/100,X=[],Y=[],xs=[],U=[],Lw=[];
  for(let i=0;i<=n;i++){const b=Math.PI*i/n,x=(1-Math.cos(b))/2;const yt=5*t*(0.2969*Math.sqrt(x)-0.1260*x-0.3516*x*x+0.2843*x**3-0.1036*x**4);
    let yc=0,dy=0;if(m>0){if(x<p){yc=m/(p*p)*(2*p*x-x*x);dy=2*m/(p*p)*(p-x)}else{yc=m/((1-p)**2)*((1-2*p)+2*p*x-x*x);dy=2*m/((1-p)**2)*(p-x)}}
    const th=Math.atan(dy);U.push([x-yt*Math.sin(th),yc+yt*Math.cos(th)]);Lw.push([x+yt*Math.sin(th),yc-yt*Math.cos(th)])}
  for(let i=n;i>=0;i--){X.push(Lw[i][0]);Y.push(Lw[i][1])}for(let i=1;i<=n;i++){X.push(U[i][0]);Y.push(U[i][1])}return {X,Y,m,p,t}}
/* ---------- Hess-Smith panel method ---------- */
/* Panel method (constant-strength sources + one vortex, Kutta condition). The solution is linear in
   cos(alpha) and sin(alpha), so each airfoil is solved once for two base flows and any angle is a combination. */
function panelPrep(geo){const {X,Y}=geo,N=X.length-1;
  const xm=[],ym=[],L=[],C=[],S=[];for(let j=0;j<N;j++){const dx=X[j+1]-X[j],dy=Y[j+1]-Y[j];xm.push((X[j]+X[j+1])/2);ym.push((Y[j]+Y[j+1])/2);L.push(Math.hypot(dx,dy));C.push(dx/L[j]);S.push(dy/L[j])}
  const Ss=new Float64Array(N*N*2),Vs=new Float64Array(N*N*2);
  for(let i=0;i<N;i++)for(let j=0;j<N;j++){let us,vs;if(i===j){us=0;vs=0.5}else{const dx=xm[i]-X[j],dy=ym[i]-Y[j],xp=dx*C[j]+dy*S[j],yp=-dx*S[j]+dy*C[j];
      const r1=Math.hypot(xp,yp),r2=Math.hypot(xp-L[j],yp);us=Math.log(r1/r2)/(2*Math.PI);vs=(Math.atan2(yp,xp-L[j])-Math.atan2(yp,xp))/(2*Math.PI)}
    const k=(i*N+j)*2;Ss[k]=us*C[j]-vs*S[j];Ss[k+1]=us*S[j]+vs*C[j];const uv=-vs,vv=us;Vs[k]=uv*C[j]-vv*S[j];Vs[k+1]=uv*S[j]+vv*C[j]}
  const M=N+1,A=Array.from({length:M},()=>new Float64Array(M+2));
  const nx=i=>-S[i],ny=i=>C[i],tx=i=>C[i],ty=i=>S[i];
  for(let i=0;i<N;i++){let gv=0;for(let j=0;j<N;j++){const k=(i*N+j)*2;A[i][j]=Ss[k]*nx(i)+Ss[k+1]*ny(i);gv+=Vs[k]*nx(i)+Vs[k+1]*ny(i)}A[i][N]=gv;A[i][M]=-nx(i);A[i][M+1]=-ny(i)}
  {let gv=0;for(let j=0;j<N;j++){const k0=j*2,k1=((N-1)*N+j)*2;A[N][j]=Ss[k0]*tx(0)+Ss[k0+1]*ty(0)+Ss[k1]*tx(N-1)+Ss[k1+1]*ty(N-1);gv+=Vs[k0]*tx(0)+Vs[k0+1]*ty(0)+Vs[k1]*tx(N-1)+Vs[k1+1]*ty(N-1)}
   A[N][N]=gv;A[N][M]=-(tx(0)+tx(N-1));A[N][M+1]=-(ty(0)+ty(N-1))}
  for(let c=0;c<M;c++){let p=c;for(let r=c+1;r<M;r++)if(Math.abs(A[r][c])>Math.abs(A[p][c]))p=r;[A[c],A[p]]=[A[p],A[c]];
    for(let r=c+1;r<M;r++){const f=A[r][c]/A[c][c];if(f)for(let k=c;k<M+2;k++)A[r][k]-=f*A[c][k]}}
  const sol=[new Float64Array(M),new Float64Array(M)];for(let t=0;t<2;t++)for(let r=M-1;r>=0;r--){let s=A[r][M+t];for(let k=r+1;k<M;k++)s-=A[r][k]*sol[t][k];sol[t][r]=s/A[r][r]}
  return {N,X,Y,xm,ym,L,C,S,Ss,Vs,qx:sol[0].slice(0,N),gx:sol[0][N],qy:sol[1].slice(0,N),gy:sol[1][N]}}
function panelAt(P,aDeg){const {N,X,Y,xm,ym,L,C,S,Ss,Vs}=P,a=aDeg*Math.PI/180,ca=Math.cos(a),sa=Math.sin(a);
  const q=new Float64Array(N);for(let j=0;j<N;j++)q[j]=ca*P.qx[j]+sa*P.qy[j];const g=ca*P.gx+sa*P.gy,Cp=[],Vt=[];
  for(let i=0;i<N;i++){const tx=C[i],ty=S[i];let v=ca*tx+sa*ty;for(let j=0;j<N;j++){const k=(i*N+j)*2;v+=q[j]*(Ss[k]*tx+Ss[k+1]*ty)+g*(Vs[k]*tx+Vs[k+1]*ty)}Vt.push(v);Cp.push(1-v*v)}
  let Fx=0,Fy=0,Mz=0;for(let i=0;i<N;i++){const fx=Cp[i]*S[i]*L[i],fy=-Cp[i]*C[i]*L[i];Fx+=fx;Fy+=fy;Mz+=(xm[i]-0.25)*fy-ym[i]*fx}
  return {N,X,Y,xm,ym,L,C,S,q,g,Cp,Vt,cl:Fy*ca-Fx*sa,cm:-Mz,a}}
function panelSolve(geo,aDeg){return panelAt(panelPrep(geo),aDeg)}

/* ---------- viscous boundary layer (one-way coupled to the panel solution) ----------
   Thwaites for the laminar part, Michel's criterion (or laminar separation, or a trip) for transition,
   Head's entrainment method with Ludwieg-Tillmann skin friction for the turbulent part, Squire-Young for drag.
   Separation of the turbulent layer (H > 2.4) moves the trailing-edge separation point forward; lift and drag
   past separation follow Kirchhoff's flat-plate relation as used in the Beddoes-Leishman model. All lengths per unit chord. */
function thwH(l){return l>=0?2.61-3.75*l+5.24*l*l:2.088+0.0731/(l+0.14)}
function thwL(l){return l>=0?0.22+1.57*l-1.8*l*l:0.22+1.402*l+0.018*l/(l+0.107)}
function H1ofH(H){return H<=1.6?3.3+0.8234*Math.pow(H-1.1,-1.287):3.3+1.5501*Math.pow(H-0.6778,-3.064)}
function HofH1(H1){H1=Math.max(H1,3.32);return H1>=5.3?1.1+Math.pow((H1-3.3)/0.8234,-1/1.287):0.6778+Math.pow((H1-3.3)/1.5501,-1/3.064)}
function surfaces(R){const {N,Vt,xm,ym,L}=R;let k=-1;for(let i=Math.floor(N*0.25);i<Math.ceil(N*0.75);i++)if(Vt[i-1]<0&&Vt[i]>=0){k=i;break}
  if(k<0){let m=1e9;for(let i=1;i<N;i++)if(Math.abs(Vt[i])<m){m=Math.abs(Vt[i]);k=i}}
  const d=(i,j)=>Math.hypot(xm[i]-xm[j],ym[i]-ym[j]),t=-Vt[k-1]/(Vt[k]-Vt[k-1]||1e-12),gap=d(k-1,k);
  const up={i:[],s:[],ue:[],x:[]},lo={i:[],s:[],ue:[],x:[]};
  let s=(1-t)*gap;for(let i=k;i<N;i++){if(i>k)s+=d(i,i-1);up.i.push(i);up.s.push(s);up.ue.push(Math.max(Vt[i],1e-6));up.x.push(xm[i])}
  s=t*gap;for(let i=k-1;i>=0;i--){if(i<k-1)s+=d(i,i+1);lo.i.push(i);lo.s.push(s);lo.ue.push(Math.max(-Vt[i],1e-6));lo.x.push(xm[i])}
  return {up,lo,k}}
function march(S,Re,trip,Hs){Hs=Hs||2.4;const n=S.s.length,s=S.s,ue=S.ue,du=new Float64Array(n),out={x:S.x.slice(),s:s.slice(),ue:ue.slice(),th:new Float64Array(n),H:new Float64Array(n),cf:new Float64Array(n),ds:new Float64Array(n),tr:null,lsep:null,sep:null,turb:new Uint8Array(n)};
  for(let i=0;i<n;i++){const a=Math.max(0,i-1),b=Math.min(n-1,i+1);du[i]=(ue[b]-ue[a])/(s[b]-s[a]||1e-9)}
  let I=0.5*Math.pow(ue[0],5)*s[0],i=0,lam=true;
  for(;i<n;i++){if(i>0)I+=0.5*(Math.pow(ue[i],5)+Math.pow(ue[i-1],5))*(s[i]-s[i-1]);
    let th2=0.45/Re*I/Math.pow(ue[i],6);if(i===0&&du[0]>1e-3)th2=0.075/(Re*du[0]);
    const th=Math.sqrt(th2),l=Math.max(-0.1,Math.min(0.1,th2*Re*du[i])),H=thwH(l),rt=Re*ue[i]*th,rx=Math.max(1,Re*ue[i]*s[i]);
    out.th[i]=th;out.H[i]=H;out.cf[i]=2*thwL(l)/Math.max(rt,1e-9);out.ds[i]=H*th;
    const michel=rt>=1.174*(1+22400/rx)*Math.pow(rx,0.46),lsep=th2*Re*du[i]<-0.09,tripped=trip!=null&&S.x[i]>=trip&&i>2;
    if(michel||lsep||tripped){if(lsep){out.lsep=S.x[i];out.rds=Re*ue[i]*H*th;}out.tr=S.x[i];out.trBy=tripped&&!michel&&!lsep?'trip':lsep?'laminar separation':'natural';break}}
  if(i>=n){out.tr=null;return out}
  let th=out.th[i],H=out.H[i]>1.4?1.4:out.H[i],H1=H1ofH(Math.max(H,1.3));out.H[i]=H;out.turb[i]=1;
  const rhs=(u,dudx,th,H1)=>{const H=HofH1(H1),rt=Math.max(Re*u*th,50),cf=0.246*Math.pow(10,-0.678*H)*Math.pow(rt,-0.268),dth=cf/2-(H+2)*th/u*dudx,F=0.0306*Math.pow(Math.max(H1-3,1e-6),-0.6169),dH1=(u*F-H1*(th*dudx+u*dth))/(u*th);return [dth,dH1,cf,H]};
  for(let j=i+1;j<n;j++){const h=s[j]-s[j-1],m=Math.max(1,Math.ceil(h/0.004));let sep=false;
    for(let q=0;q<m;q++){const f0=q/m,f1=(q+0.5)/m,u0=ue[j-1]+(ue[j]-ue[j-1])*f0,u1=ue[j-1]+(ue[j]-ue[j-1])*f1,dd=(ue[j]-ue[j-1])/(h||1e-9),hh=h/m;
      if(out.sep!=null){th+=hh*(-(Hs+2)*th/u0*dd);continue}
      const k1=rhs(u0,dd,th,H1),t2=th+hh/2*k1[0],h2=H1+hh/2*k1[1],k2=rhs(u1,dd,t2,h2);th+=hh*k2[0];H1=Math.max(3.32,H1+hh*k2[1]);
      if(HofH1(H1)>=Hs&&!sep){sep=true;out.sep=S.x[j-1]+(S.x[j]-S.x[j-1])*f0}}
    const rr=rhs(ue[j],du[j],th,H1);out.th[j]=th;out.H[j]=out.sep!=null?Hs:rr[3];out.cf[j]=out.sep!=null?0:rr[2];out.ds[j]=out.H[j]*th;out.turb[j]=1}
  return out}
function viscous(R,Re,opt){opt=opt||{};const {up,lo}=surfaces(R),Hs=opt.hs||VWT.HS,U=march(up,Re,opt.trip,Hs),Lw=march(lo,Re,opt.trip,Hs);
  const te=o=>{let n=o.th.length-1;while(n>1&&o.x[n]>(opt.xte||VWT.XTE))n--;return {th:o.th[n],H:Math.min(o.H[n],Hs),ue:o.ue[n],ds:o.ds[n]}},a=te(U),b=te(Lw);
  const sy=t=>2*t.th*Math.pow(t.ue,(t.H+5)/2),cdf=sy(a)+sy(b);
  /* the surface carrying the suction separates first; f = attached fraction of the chord */
  const suc=R.cl>=0?U:Lw,f=Math.max(0.02,Math.min(1,1-(opt.m||VWT.M)*(1-(suc.sep!=null?suc.sep:1)))),al=R.a,a0=opt.a0||0;
  const K=Math.max(0.75,1-(opt.kd||VWT.KD)*1.4*(a.th+b.th)),cla=R.cl*K,fk=Math.pow((1+Math.sqrt(f))/2,2),Cn=cla*fk,Cc=cla*(al-a0)*Math.sqrt(f);
  const cl=Cn*Math.cos(al)+Cc*Math.sin(al),cdp=Math.max(0,Cn*Math.sin(al)-Cc*Math.cos(al)),cd=cdf+cdp;
  return {cl,cd,cdf,cdp,f,K,U,L:Lw,trU:U.tr,trL:Lw.tr,sepU:U.sep,sepL:Lw.sep,te:[a,b]}}

const VWT=G.VWT={naca4,panelPrep,panelAt,panelSolve,surfaces,march,viscous,KD:2,HS:2.4,M:2,XTE:0.97};
})(typeof window!=='undefined'?window:globalThis);
