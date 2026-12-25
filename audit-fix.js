/* Master audit fix: Escape closes menus, remove injected email pills. */
(function(){
 function clean(){document.querySelectorAll('a,button,div,span').forEach(function(e){var t=(e.textContent||'').trim();if((t==='Send email'||t.indexOf('stillj046@gmail.com')>-1)&&e.children.length===0){var p=e.closest('a,button')||e;p.remove();}});}
 clean();
 document.addEventListener('keydown',function(ev){
  if(ev.key!=='Escape')return;
  document.querySelectorAll('#menu.open,#siteMenu,.menu.open,.cl-panel.open,.bold-overlay.open,.mobile-menu.open,.menu-panel:not([hidden])').forEach(function(p){
    if(p.id==='siteMenu'&&!document.body.classList.contains('menuOpen')&&!p.classList.contains('open'))return;
    p.classList.remove('open'); if(p.classList.contains('menu-panel'))p.hidden=true;
  });
  document.body.classList.remove('menu-open','menuOpen','cl-open','nav-open');
  document.querySelectorAll('[aria-expanded="true"]').forEach(function(b){if(/menu/i.test(b.getAttribute('aria-label')||'')||/menu/i.test(b.id))b.setAttribute('aria-expanded','false');});
  document.querySelectorAll('.menu-btn.open,.menuBtn.open,#menuBtn.open').forEach(function(b){b.classList.remove('open');});
 });
})();

/* Half page menu links go straight to section 2026-12-23 */
(function(){
 var panels=[].slice.call(document.querySelectorAll('#menu,.cl-panel'));
 if(!panels.length)return;
 var wasHidden=panels.map(function(p){return p.hasAttribute('hidden')});
 function closeAll(){
  panels.forEach(function(p,i){p.classList.remove('open');if(wasHidden[i])p.hidden=true;p.setAttribute('aria-hidden','true')});
  document.body.classList.remove('menu-open','menuOpen','cl-open','nav-open');
  document.body.style.overflow='';document.documentElement.style.overflow='';
  document.querySelectorAll('#burger,#menuBtn,.cl-burger,.burger,.menu-btn').forEach(function(b){b.classList.remove('open');b.setAttribute('aria-expanded','false')});
 }
 panels.forEach(function(p){
  p.querySelectorAll('a[href^="#"]').forEach(function(a){
   a.addEventListener('click',function(ev){
    var id=a.getAttribute('href');if(!id||id.length<2)return;
    var target=document.querySelector(id);if(!target)return;
    ev.preventDefault();ev.stopPropagation();ev.stopImmediatePropagation();closeAll();
    function jump(){var h=document.querySelector('header');var off=h?Math.min(h.getBoundingClientRect().height+8,96):76;var y=target.getBoundingClientRect().top+window.scrollY-off;window.scrollTo({top:Math.max(0,y),behavior:'instant'})}
    jump();try{history.pushState(null,'',id)}catch(e){}
    [140,380,800].forEach(function(ms){setTimeout(jump,ms)});
   },true);
  });
 });
 document.addEventListener('keydown',function(ev){if(ev.key==='Escape')closeAll()});
})();
