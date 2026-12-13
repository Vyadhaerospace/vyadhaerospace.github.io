/* Vyadh FX: celebration confetti, friendly toasts and a reading-progress bar. */
(function(){
  var reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
  var COLS=['#7DB8F0','#7DE3C3','#FFC56E','#A5CFF6','#2E8FE0','#FF8FA3'];
  window.VyadhFX={
    confetti:function(x,y,n){if(reduce)return;var c=document.createElement('canvas'),d=devicePixelRatio||1,W=innerWidth,H=innerHeight;c.width=W*d;c.height=H*d;c.style.cssText='position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:9999';document.body.appendChild(c);var g=c.getContext('2d');g.scale(d,d);
      x=x==null?W/2:x;y=y==null?H*0.35:y;n=n||140;var P=[];for(var i=0;i<n;i++){var a=Math.random()*Math.PI*2,s=4+Math.random()*7;P.push({x:x,y:y,vx:Math.cos(a)*s,vy:Math.sin(a)*s-5,r:Math.random()*Math.PI,vr:(Math.random()-.5)*.3,w:6+Math.random()*6,h:3+Math.random()*4,c:COLS[i%COLS.length]})}
      var t0=performance.now();(function f(t){var k=(t-t0)/1800;g.clearRect(0,0,W,H);P.forEach(function(p){p.vy+=0.22;p.vx*=0.99;p.x+=p.vx;p.y+=p.vy;p.r+=p.vr;g.save();g.globalAlpha=Math.max(0,1-k);g.translate(p.x,p.y);g.rotate(p.r);g.fillStyle=p.c;g.fillRect(-p.w/2,-p.h/2,p.w,p.h);g.restore()});if(k<1)requestAnimationFrame(f);else c.remove()})(t0)},
    toast:function(msg){var t=document.createElement('div');t.className='vtoast';t.setAttribute('role','status');t.textContent=msg;document.body.appendChild(t);requestAnimationFrame(function(){t.classList.add('on')});setTimeout(function(){t.classList.remove('on');setTimeout(function(){t.remove()},400)},3200)}
  };

  /* time-limited content: data-until hides after the date, data-after shows only after it */
  var now=Date.now();
  document.querySelectorAll('[data-until]').forEach(function(e){if(now>Date.parse(e.getAttribute('data-until')))e.style.display='none'});
  document.querySelectorAll('[data-after]').forEach(function(e){if(now<=Date.parse(e.getAttribute('data-after')))e.style.display='none'});
  /* GATE 2027 countdown pill, dismissible, hidden on the GATE and checkout pages */
  (function(){var S=Date.parse('2027-02-06T00:00:00+05:30'),E=Date.parse('2027-02-21T23:59:59+05:30');
    if(now>E||/(gate|activate|verify|download)\.html/.test(location.pathname))return;
    try{if(now-(+localStorage.getItem('vyadh_gpill_x')||0)<3*864e5)return}catch(e){}
    var st=document.createElement('style');st.textContent='.gpill{position:fixed;left:16px;bottom:16px;z-index:60;display:flex;align-items:center;gap:10px;max-width:calc(100% - 32px);padding:8px 8px 8px 16px;border-radius:999px;background:#0C2A4A;color:#fff;box-shadow:0 18px 40px -18px rgba(7,20,38,.7);font:500 14px/1.3 inherit;opacity:0;transform:translateY(16px);transition:opacity .5s,transform .5s cubic-bezier(.2,.7,.1,1)}.gpill.on{opacity:1;transform:none}.gpill a{color:#fff;text-decoration:none}.gpill a b{background:linear-gradient(90deg,#A5D4FF,#7DE3C3);-webkit-background-clip:text;background-clip:text;color:transparent}.gpill a em{font-style:normal;color:#A5D4FF;margin-left:6px}.gpill button{border:0;background:rgba(255,255,255,.12);color:#fff;width:28px;height:28px;border-radius:50%;cursor:pointer;font-size:16px;line-height:1;flex:none}.gpill button:hover{background:rgba(255,255,255,.22)}@media (max-width:560px){.gpill{left:12px;right:12px;bottom:12px;justify-content:space-between}}@media (prefers-reduced-motion:reduce){.gpill{transition:none}}';
    document.head.appendChild(st);var d=Math.ceil((S-now)/864e5),p=document.createElement('div');p.className='gpill';
    p.innerHTML='<a href="gate.html">'+(d>0?'<b>GATE 2027 in '+d+' day'+(d>1?'s':'')+'.</b> Free daily test':'<b>GATE 2027 is on.</b> Last-minute practice')+'<em>Start →</em></a><button aria-label="Hide this">×</button>';
    p.querySelector('button').onclick=function(){p.classList.remove('on');setTimeout(function(){p.remove()},500);try{localStorage.setItem('vyadh_gpill_x',Date.now())}catch(e){}};
    setTimeout(function(){document.body.appendChild(p);requestAnimationFrame(function(){requestAnimationFrame(function(){p.classList.add('on')})})},4000)})();
  var b=document.createElement('div');b.className='vprog';document.body.appendChild(b);
  var tick=false;function upd(){var h=document.documentElement.scrollHeight-innerHeight;b.style.transform='scaleX('+(h>0?Math.min(1,scrollY/h):0)+')';tick=false}
  addEventListener('scroll',function(){if(!tick){tick=true;requestAnimationFrame(upd)}},{passive:true});upd();
})();
