/* Vyadh FX: friendly toasts and a reading-progress bar (confetti is switched off). */
(function(){
  var reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
  var COLS=['#7DB8F0','#7DE3C3','#FFC56E','#A5CFF6','#2E8FE0','#FF8FA3'];
  window.VyadhFX={
    confetti:function(x,y,n){return;/* no confetti: a calm, professional site */if(reduce)return;var c=document.createElement('canvas'),d=devicePixelRatio||1,W=innerWidth,H=innerHeight;c.width=W*d;c.height=H*d;c.style.cssText='position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:9999';document.body.appendChild(c);var g=c.getContext('2d');g.scale(d,d);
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
    /* only on browsing pages, never over a lab, calculator or form */
    if(now>E||!/(\/|index\.html|shop\.html|course\.html|airfoils\.html|naca-[0-9]+-airfoil\.html|engineering-calculators\.html)$/.test(location.pathname))return;
    try{if(now-(+localStorage.getItem('vyadh_gpill_x')||0)<3*864e5)return}catch(e){}
    var st=document.createElement('style');st.textContent='.gpill{position:fixed;left:16px;bottom:16px;z-index:60;display:flex;align-items:center;gap:10px;max-width:calc(100% - 32px);padding:8px 8px 8px 16px;border-radius:999px;background:#2D3136;color:#FFFFFF;box-shadow:0 18px 40px -18px rgba(0,0,0,0.7);font:500 14px/1.3 inherit;opacity:0;transform:translateY(16px);transition:opacity .5s,transform .5s cubic-bezier(.2,.7,.1,1)}.gpill.on{opacity:1;transform:none}.gpill a{color:#FFFFFF;text-decoration:none}.gpill a b{background:#E8A33D;-webkit-background-clip:text;background-clip:text;color:transparent}.gpill a em{font-style:normal;color:#F2C27A;margin-left:6px}.gpill button{border:0;background:rgba(255,255,255,0.12);color:#FFFFFF;width:28px;height:28px;border-radius:50%;cursor:pointer;font-size:16px;line-height:1;flex:none}.gpill button:hover{background:rgba(255,255,255,0.22)}@media (max-width:560px){.gpill{left:12px;right:12px;bottom:12px;justify-content:space-between}}@media (prefers-reduced-motion:reduce){.gpill{transition:none}}';
    document.head.appendChild(st);var d=Math.ceil((S-now)/864e5),p=document.createElement('div');p.className='gpill';
    p.innerHTML='<a href="gate.html">'+(d>0?'<b>GATE 2027 in '+d+' day'+(d>1?'s':'')+'.</b> Free daily test':'<b>GATE 2027 is on.</b> Last-minute practice')+'<em>Start →</em></a><button aria-label="Hide this">×</button>';
    p.querySelector('button').onclick=function(){p.classList.remove('on');setTimeout(function(){p.remove()},500);try{localStorage.setItem('vyadh_gpill_x',Date.now())}catch(e){}};
    setTimeout(function(){document.body.appendChild(p);requestAnimationFrame(function(){requestAnimationFrame(function(){p.classList.add('on')})});setTimeout(function(){p.classList.remove('on');setTimeout(function(){p.remove()},600)},14000)},4000)})();

  /* ---------- Motion layer: smooth scroll, instant pages, premium hover and reveal effects ---------- */
  (function(){
    var fine=matchMedia('(hover:hover) and (pointer:fine)').matches,home=!!document.querySelector('.hero');
    var css='html.lenis,html.lenis body{height:auto}html.lenis{scroll-behavior:auto!important}.lenis:not(.lenis-autoToggle).lenis-stopped{overflow:clip}.lenis [data-lenis-prevent]{overscroll-behavior:contain}.lenis.lenis-smooth iframe{pointer-events:none}'
      +'.spot{position:relative}.spot>.spl,.spot2>.spl{position:absolute;inset:0;border-radius:inherit;pointer-events:none;opacity:0;transition:opacity .35s ease;background:radial-gradient(380px circle at var(--mx,50%) var(--my,50%),rgba(232,163,61,0.11),rgba(125,227,195,0.05) 35%,transparent 60%);z-index:1}.spot:hover>.spl,.spot2:hover>.spl{opacity:1}'
      +'.mag{transition:transform .45s cubic-bezier(.2,.8,.1,1)}.mag.on{transition:transform .12s linear}'
      +'.tilt{transition:transform .5s cubic-bezier(.2,.8,.1,1),box-shadow .5s,border-color .3s;transform-style:preserve-3d;will-change:transform}.tilt.on{transition:transform .1s linear,box-shadow .5s,border-color .3s;box-shadow:0 26px 50px -30px rgba(0,0,0,0.5625)}'
      +'.btn:active{transform:scale(.97)!important;transition-duration:.08s!important}'
      +'.pagehead h1 .w{display:inline-block;overflow:hidden;vertical-align:top;padding-bottom:.12em;margin-bottom:-.12em}.pagehead h1 .w>span{display:inline-block;transform:translateY(108%);animation:vw .95s cubic-bezier(.16,.84,.12,1) forwards;animation-delay:calc(var(--i)*42ms + 60ms)}@keyframes vw{to{transform:none}}'
      +'@supports (animation-timeline:scroll()){.pagehead>.wrap{animation:vph linear both;animation-timeline:scroll(root);animation-range:0 380px}@keyframes vph{to{transform:translateY(70px);opacity:.15}}}'
      +'@media (prefers-reduced-motion:reduce){.pagehead h1 .w>span{animation:none;transform:none}.pagehead>.wrap{animation:none}.tilt,.mag{transform:none!important}}';
    var st=document.createElement('style');st.textContent=css;document.head.appendChild(st);
    /* instant page loads: prerender a page when the visitor hovers or starts to tap its link */
    try{if(HTMLScriptElement.supports&&HTMLScriptElement.supports('speculationrules')){var sr=document.createElement('script');sr.type='speculationrules';
      sr.textContent=JSON.stringify({prerender:[{where:{and:[{href_matches:'/*'},{not:{href_matches:'/activate.html*'}},{not:{href_matches:'/download.html*'}},{not:{href_matches:'/*.dat'}},{not:{selector_matches:'[target=_blank],[download]'}}]},eagerness:'moderate'}]});document.head.appendChild(sr)}}catch(e){}
    if(reduce)return;
    /* headline: words rise in one after another */
    document.querySelectorAll('.pagehead h1').forEach(function(h){if(h.children.length||h.dataset.split)return;h.dataset.split=1;var w=h.textContent.trim().split(/\s+/);h.setAttribute('aria-label',h.textContent.trim());
      h.innerHTML=w.map(function(x,i){return '<span class="w" aria-hidden="true"><span style="--i:'+i+'">'+x.replace(/&/g,'&amp;').replace(/</g,'&lt;')+'</span></span>'}).join(' ')});
    if(!fine)return;
    /* smooth inertial scrolling on desktop */
    var ls=document.createElement('script');ls.src='lenis.min.js';ls.onload=function(){try{
      document.querySelectorAll('dialog,.coords,.xwrap .side,[style*="overflow"]').forEach(function(e){e.setAttribute('data-lenis-prevent','')});
      window.lenis=new Lenis({autoRaf:true,lerp:0.11,wheelMultiplier:1,anchors:true,allowNestedScroll:true});
      new MutationObserver(function(){var open=document.querySelector('dialog[open]');if(open)window.lenis.stop();else window.lenis.start()}).observe(document.body,{subtree:true,attributes:true,attributeFilter:['open']});
    }catch(e){}};document.head.appendChild(ls);
    /* cursor spotlight and gentle 3D tilt on cards */
    var cards='.hc,.p,.mode,.card,.plan,.vcard,.box,.dx>div,.wt,.wtl,.selfpaced a,.sp a,.cap,.why>div';
    document.querySelectorAll(cards).forEach(function(c){if(c.closest('dialog')||c.querySelector('canvas,input,select,textarea,table')&&!c.matches('.p,.hc,.mode'))return;
      c.classList.add(getComputedStyle(c).position==='static'?'spot':'spot2');var l=document.createElement('span');l.className='spl';c.appendChild(l);
      var tilt=c.matches('.hc,.p,.wt,.wtl,.plan,.vcard,.selfpaced a,.sp a');if(tilt)c.classList.add('tilt');var raf=0;
      c.addEventListener('pointermove',function(ev){var r=c.getBoundingClientRect(),x=ev.clientX-r.left,y=ev.clientY-r.top;c.style.setProperty('--mx',x+'px');c.style.setProperty('--my',y+'px');
        if(!tilt||raf)return;raf=requestAnimationFrame(function(){raf=0;var rx=(0.5-y/r.height)*4,ry=(x/r.width-0.5)*5;c.classList.add('on');c.style.transform='perspective(900px) rotateX('+rx.toFixed(2)+'deg) rotateY('+ry.toFixed(2)+'deg) translateY(-3px)'})});
      c.addEventListener('pointerleave',function(){c.classList.remove('on');c.style.transform=''})});
    /* magnetic primary buttons */
    document.querySelectorAll('.btn-primary,.btn-light,a.cta,.newpill').forEach(function(b){if(b.closest('dialog,form,.xbar'))return;b.classList.add('mag');
      b.addEventListener('pointermove',function(ev){var r=b.getBoundingClientRect(),dx=ev.clientX-(r.left+r.width/2),dy=ev.clientY-(r.top+r.height/2);b.classList.add('on');b.style.transform='translate('+(dx*0.18).toFixed(1)+'px,'+(dy*0.28).toFixed(1)+'px)'});
      b.addEventListener('pointerleave',function(){b.classList.remove('on');b.style.transform=''})});
  })();
  var b=document.createElement('div');b.className='vprog';document.body.appendChild(b);
  var tick=false;function upd(){var h=document.documentElement.scrollHeight-innerHeight;b.style.transform='scaleX('+(h>0?Math.min(1,scrollY/h):0)+')';tick=false}
  addEventListener('scroll',function(){if(!tick){tick=true;requestAnimationFrame(upd)}},{passive:true});upd();
})();
/* Mobile menu for inner pages: one button opens all links */
(function(){var h=document.querySelector('header.top'),n=h&&h.querySelector('nav');if(!n||h.querySelector('.mbtn'))return;
  var B='<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>',X='<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  var b=document.createElement('button');b.className='mbtn';b.type='button';b.setAttribute('aria-label','Menu');b.setAttribute('aria-expanded','false');b.innerHTML=B;
  h.querySelector('.wrap').appendChild(b);h.classList.add('hasm');
  function set(o){h.classList.toggle('open',o);b.setAttribute('aria-expanded',o);b.innerHTML=o?X:B}
  b.onclick=function(){set(!h.classList.contains('open'))};
  n.addEventListener('click',function(e){if(e.target.closest('a'))set(false)});
  document.addEventListener('keydown',function(e){if(e.key==='Escape')set(false)});
  document.addEventListener('click',function(e){if(h.classList.contains('open')&&e.composedPath().indexOf(h)<0)set(false)});
})();
/* Visitor statistics (Google Analytics 4). Nothing loads until GA_ID is set. Counts page views,
   clicks on payment links (begin_checkout), Pro offers shown (pro_offer_view) and unlocked purchases (purchase). */
(function(){var GA_ID='G-BXXJNLYR82';window.vq=window.vq||[];
  if(!GA_ID||/^(localhost|127\.0\.0\.1)$/.test(location.hostname))return;
  window.dataLayer=window.dataLayer||[];window.gtag=function(){dataLayer.push(arguments)};gtag('js',new Date());gtag('config',GA_ID);
  var s=document.createElement('script');s.async=true;s.src='https://www.googletagmanager.com/gtag/js?id='+GA_ID;document.head.appendChild(s);
  function send(n,p){gtag('event',n,p||{})}
  window.vq.forEach(function(e){send(e[0],e[1])});window.vq.push=function(e){send(e[0],e[1]);return 0};
  document.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('a[href*="rzp.io"]');if(!a)return;var m=a.href.match(/rzp\/([\w-]+)/);send('begin_checkout',{item_id:m?m[1]:'payment',page_path:location.pathname})},true);
  if(window.HTMLDialogElement){var sm=HTMLDialogElement.prototype.showModal;HTMLDialogElement.prototype.showModal=function(){send('pro_offer_view',{dialog:this.id||'dialog',page_path:location.pathname});return sm.apply(this,arguments)}}
})();
/* Main menu dropdowns and site search (Ctrl K or /) */
(function(){
  var h=document.querySelector('header.top'),fine=matchMedia('(hover:hover) and (pointer:fine)').matches;
  if(h){var dds=[].slice.call(h.querySelectorAll('.dd')),tm=0;
    var close=function(ex){dds.forEach(function(d){if(d!==ex){d.classList.remove('open');d.querySelector('.ddb').setAttribute('aria-expanded','false')}})};
    var open=function(d){close(d);d.classList.add('open');d.querySelector('.ddb').setAttribute('aria-expanded','true');var m=d.querySelector('.ddm');m.style.marginLeft='';
      if(!h.classList.contains('open')){var r=m.getBoundingClientRect(),dx=r.left<10?10-r.left:r.right>innerWidth-10?innerWidth-10-r.right:0;if(dx)m.style.marginLeft=dx+'px'}};
    dds.forEach(function(d){var b=d.querySelector('.ddb');
      b.addEventListener('click',function(e){e.stopPropagation();d.classList.contains('open')?close():open(d)});
      if(fine){d.addEventListener('pointerenter',function(){if(h.classList.contains('open'))return;clearTimeout(tm);tm=setTimeout(function(){open(d)},60)});
        d.addEventListener('pointerleave',function(){if(h.classList.contains('open'))return;clearTimeout(tm);tm=setTimeout(close,200)})}
      d.addEventListener('keydown',function(e){if(e.key==='Escape'){close();b.focus()}})});
    document.addEventListener('click',function(e){if(!(e.target.closest&&e.target.closest('.dd')))close()});
    var mb=h.querySelector('.mbtn');if(mb){var ms=document.createElement('button');ms.type='button';ms.className='srch msrch';ms.setAttribute('aria-label','Search the site');
      ms.innerHTML='<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>';mb.parentNode.insertBefore(ms,mb)}}
  var idx=null,box=null,inp=null,ul=null,res=[],sel=0,last=null;
  var POP=['supersonic-inlet.html','cfd-simulator.html','wind-tunnel.html','gate.html','aerospace-jobs.html','engineering-calculators.html','jet-engine-simulator.html','airfoils.html'];
  var TAG={labs:'Lab',calc:'Calculator',learn:'Learn',careers:'Careers',shop:'Shop',home:'Home',more:'Page'};
  var esc=function(s){return String(s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})};
  var rx=function(s){return s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')};
  function hl(t,w){var s=esc(t);w.forEach(function(x){if(x.length>1)s=s.replace(new RegExp('('+rx(esc(x))+')','ig'),'<mark>$1</mark>')});return s}
  function render(){var q=inp.value.trim().toLowerCase(),w=q.split(/\s+/).filter(Boolean);
    if(!idx){ul.innerHTML='<li class="none">Loading…</li>';return}
    if(!w.length)res=POP.map(function(u){return idx.filter(function(e){return e.u===u})[0]}).filter(Boolean);
    else res=idx.map(function(e){var T=e.t.toLowerCase(),K=(e.k||'').toLowerCase(),D=e.d.toLowerCase(),U=e.u.toLowerCase(),s=0;
      for(var i=0;i<w.length;i++){var x=w[i],v=0;if(T.indexOf(x)===0)v=8;else if(new RegExp('\\b'+rx(x)).test(T))v=6;else if(T.indexOf(x)>=0)v=4;else if(K.indexOf(x)>=0)v=3;else if(U.indexOf(x)>=0)v=2;else if(D.indexOf(x)>=0)v=1;if(!v)return null;s+=v}
      if(e.s==='labs')s+=1.5;if(/^naca-/.test(e.u))s-=1;return {e:e,s:s}}).filter(Boolean).sort(function(a,b){return b.s-a.s}).slice(0,12).map(function(x){return x.e});
    sel=0;ul.innerHTML=(w.length?'':'<li class="hd">Popular</li>')+(res.length?res.map(function(e,i){return '<li><a href="'+e.u+'" role="option" aria-selected="'+(i===0)+'"><i>'+(TAG[e.s]||'')+'</i><b>'+hl(e.t,w)+'</b><span>'+esc(e.d)+'</span></a></li>'}).join(''):'<li class="none">Nothing found. Try “drone”, “NACA 2412”, “shock” or “GATE”.</li>')}
  function mark(){var a=ul.querySelectorAll('a');a.forEach(function(x,i){x.setAttribute('aria-selected',String(i===sel))});if(a[sel])a[sel].scrollIntoView({block:'nearest'})}
  function build(){box=document.createElement('div');box.className='vs';box.setAttribute('role','dialog');box.setAttribute('aria-modal','true');box.setAttribute('aria-label','Search the site');
    box.innerHTML='<div class="bx"><div class="in"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><input type="search" placeholder="Search labs, calculators, airfoils, GATE, jobs" aria-label="Search the site" autocomplete="off" spellcheck="false"><button class="x" type="button">Esc</button></div><ul role="listbox" data-lenis-prevent></ul><div class="ft">↑ ↓ to move · Enter to open · Esc to close</div></div>';
    document.body.appendChild(box);inp=box.querySelector('input');ul=box.querySelector('ul');
    box.addEventListener('click',function(e){if(e.target===box||e.target.closest('.x'))hide()});
    inp.addEventListener('input',render);
    inp.addEventListener('keydown',function(e){var n=ul.querySelectorAll('a').length;if(e.key==='ArrowDown'){sel=Math.min(n-1,sel+1);mark();e.preventDefault()}else if(e.key==='ArrowUp'){sel=Math.max(0,sel-1);mark();e.preventDefault()}
      else if(e.key==='Enter'){var a=ul.querySelectorAll('a')[sel];if(a){e.preventDefault();location.href=a.getAttribute('href')}}else if(e.key==='Escape')hide()});
    ul.addEventListener('pointermove',function(e){var a=e.target.closest('a');if(!a)return;var all=[].slice.call(ul.querySelectorAll('a'));var i=all.indexOf(a);if(i>=0&&i!==sel){sel=i;mark()}})}
  function show(){if(!box)build();last=document.activeElement;box.classList.add('open');inp.value='';render();setTimeout(function(){inp.focus()},20);if(window.lenis)window.lenis.stop();document.documentElement.style.overflow='hidden';
    if(!idx)fetch('search.json').then(function(r){return r.json()}).then(function(j){idx=j;render()}).catch(function(){ul.innerHTML='<li class="none">Search is not available offline.</li>'});
    window.vq=window.vq||[];window.vq.push(['event','search_open',{}])}
  function hide(){box.classList.remove('open');document.documentElement.style.overflow='';if(window.lenis)window.lenis.start();if(last&&last.focus)last.focus()}
  document.addEventListener('click',function(e){if(e.target.closest&&e.target.closest('.srch')){e.preventDefault();show()}});
  document.addEventListener('keydown',function(e){var t=e.target,typing=t&&(t.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
    if(((e.key==='k'||e.key==='K')&&(e.ctrlKey||e.metaKey))||(e.key==='/'&&!typing)){if(box&&box.classList.contains('open'))return;e.preventDefault();show()}});
})();
