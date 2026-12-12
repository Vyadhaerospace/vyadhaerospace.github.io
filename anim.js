/* Vyadh: gentle scroll reveals, sticky header shadow and result flashes. */
(function(){
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  var sel='main .card,main .box,main .mode,main .hc,main .p,main .step,main .why>div,main .how>div,main .intro>div,main .pattern,main .hist,main details,main .sec h2,main .cta,main .more h2,main .uploads>div,main .tabs,main .tool.on';
  var els=[].slice.call(document.querySelectorAll(sel)).filter(function(e){return !e.closest('dialog')});
  var vh=innerHeight;
  els.forEach(function(e){var r=e.getBoundingClientRect();if(r.top<vh*0.92)return;e.classList.add('ra')});
  if('IntersectionObserver' in window){
    var io=new IntersectionObserver(function(es){es.forEach(function(x){if(x.isIntersecting){var e=x.target,sib=[].slice.call(e.parentNode.children).filter(function(c){return c.classList.contains('ra')&&!c.classList.contains('in')});e.style.transitionDelay=Math.min(sib.indexOf(e),4)*70+'ms';e.classList.add('in');io.unobserve(e)}})},{rootMargin:'0px 0px -6% 0px'});
    els.forEach(function(e){if(e.classList.contains('ra'))io.observe(e)});
  }
  setTimeout(function(){els.forEach(function(e){e.classList.add('in')})},4000);
  var h=document.querySelector('header.top');if(h){var f=function(){h.classList.toggle('sc',scrollY>8)};addEventListener('scroll',f,{passive:true});f()}
  if('MutationObserver' in window){document.querySelectorAll('.out b,.res b').forEach(function(b){new MutationObserver(function(){b.classList.remove('flash');void b.offsetWidth;b.classList.add('flash')}).observe(b,{childList:true,characterData:true,subtree:true})})}
})();
