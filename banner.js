/* Ixilotl-Hinweis: pro Besuch höchstens einmal, erst nach ein paar Sekunden oder beim Scrollen, schließbar (30 Tage Ruhe). */
(function(){
  var el=document.querySelector('.ixi-banner');if(!el)return;
  var HIDE='sw-ixi-hide',SEEN='sw-ixi-seen',DAYS=30;
  function get(s,k){try{return s.getItem(k)}catch(e){return null}}
  function put(s,k,v){try{s.setItem(k,v)}catch(e){}}
  if(+get(localStorage,HIDE)>Date.now()||get(sessionStorage,SEEN)){el.remove();return}
  var x=document.createElement('button');
  x.type='button';x.className='ixi-x';x.setAttribute('aria-label','Hinweis schließen');x.textContent='✕';
  el.appendChild(x);
  function close(){
    el.classList.remove('ixi-in');document.documentElement.classList.remove('ixi-on');
    put(localStorage,HIDE,String(Date.now()+DAYS*864e5));
    setTimeout(function(){el.remove()},300);
  }
  x.addEventListener('click',close);
  var shown=false;
  function show(){
    if(shown)return;shown=true;put(sessionStorage,SEEN,'1');
    window.removeEventListener('scroll',onScroll);
    el.classList.add('ixi-in');document.documentElement.classList.add('ixi-on');
  }
  function onScroll(){var h=document.documentElement.scrollHeight-innerHeight;if(h>0&&scrollY/h>.35)show()}
  window.addEventListener('scroll',onScroll,{passive:true});
  setTimeout(show,9000);
})();
