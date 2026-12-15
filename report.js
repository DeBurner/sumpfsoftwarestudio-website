/* "Fehler melden": öffnet das Mailprogramm mit vorbereitetem Text. Nichts wird automatisch gesendet. */
(function(){
  var ADDR='info@sumpfsoftware.de';
  var css=document.createElement('style');
  css.textContent='.sw-report{display:inline-block;color:inherit;opacity:.75;font-size:.85rem;text-decoration:underline;text-underline-offset:3px;margin:0 0 0 14px}'+
  '.sw-report:hover{opacity:1}.sw-report:focus-visible{outline:2px solid currentColor;outline-offset:3px;opacity:1}'+
  '.sw-report--solo{display:block;text-align:center;margin:18px 0 calc(78px + env(safe-area-inset-bottom))}@media print{.sw-report{display:none}}';
  document.head.appendChild(css);
  var a=document.createElement('a');
  a.className='sw-report';a.href='mailto:'+ADDR;
  a.setAttribute('aria-label','Fehler melden (öffnet dein Mailprogramm mit vorbereiteter Nachricht)');
  a.textContent='Fehler melden';
  a.addEventListener('click',function(e){
    var d=document.documentElement,mode=document.body&&document.body.getAttribute('data-mode');
    var tool=(document.title||'').replace(/\s*[–-]\s*Sumpfsoftwarestudio\s*$/,'')||'Startseite';
    var L=[
      'Hallo,','','ich habe auf '+tool+' einen Fehler gefunden.','',
      'Was ist passiert?','(bitte hier beschreiben)','',
      'Was hast du erwartet?','','',
      '--- Automatisch eingetragene Angaben ---',
      'Du kannst jede Zeile bis zur Endmarke löschen, bevor du die Mail abschickst.',
      'Es werden keine Dateien, Bilder, Eingaben oder Inhalte aus dem Tool mitgeschickt.','',
      'Seite: '+tool,
      'Adresse: '+location.href.split('#')[0].split('?')[0],
      'Modus: '+(mode||'-'),
      'Browser: '+navigator.userAgent,
      'Sprache: '+(navigator.language||'-'),
      'Fenstergröße: '+innerWidth+' x '+innerHeight+' (Bildschirm '+screen.width+' x '+screen.height+')',
      'Zeit: '+new Date().toLocaleString('de-DE'),
      '--- Ende der Angaben ---'
    ];
    var url='mailto:'+ADDR+'?subject='+encodeURIComponent('Fehler: '+tool)+'&body='+encodeURIComponent(L.join('\r\n'));
    a.href=url;
    e.preventDefault();
    window.location.href=url;
  });
  var host=document.querySelector('footer nav[aria-label="Rechtliches"]')||document.querySelector('footer nav')||document.querySelector('footer');
  if(host){host.appendChild(a)}else{a.className+=' sw-report--solo';document.body.appendChild(a)}
  /* Alle anderen mailto-Links (Kontaktadresse) öffnen das Mailprogramm ebenfalls direkt. */
  document.addEventListener('click',function(e){
    var l=e.target.closest&&e.target.closest('a[href^="mailto:"]');
    if(!l||l===a||e.defaultPrevented)return;
    e.preventDefault();window.location.href=l.getAttribute('href');
  });
})();
