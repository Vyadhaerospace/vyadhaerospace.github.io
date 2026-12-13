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
  var b=document.createElement('div');b.className='vprog';document.body.appendChild(b);
  var tick=false;function upd(){var h=document.documentElement.scrollHeight-innerHeight;b.style.transform='scaleX('+(h>0?Math.min(1,scrollY/h):0)+')';tick=false}
  addEventListener('scroll',function(){if(!tick){tick=true;requestAnimationFrame(upd)}},{passive:true});upd();
})();
