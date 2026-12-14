/* "Fehler melden": öffnet das Mailprogramm mit vorbereitetem Text. Nichts wird automatisch gesendet. */
(function(){
  var ADDR='info@sumpfsoftware.de';
  var css=document.createElement('style');
  css.textContent='.sw-report{position:fixed;right:14px;bottom:74px;z-index:60;display:inline-flex;align-items:center;gap:8px;min-height:44px;padding:8px 16px;border-radius:99px;background:#f8f5ef;color:#22261f;border:1.5px solid #2e5b44;font:600 .92rem/1.2 "Instrument Sans",system-ui,sans-serif;text-decoration:none;box-shadow:0 6px 18px rgba(34,38,31,.18);transition:transform .15s,background .15s,color .15s}'+
  '.sw-report:hover{transform:translateY(-2px);background:#2e5b44;color:#fff}.sw-report:active{transform:translateY(0)}'+
  '.sw-report:focus-visible{outline:3px solid #2e5b44;outline-offset:2px}.sw-report svg{width:18px;height:18px}'+
  '@media(max-width:560px){.sw-report{bottom:150px;right:10px;padding:8px 14px}}@media print{.sw-report{display:none}}';
  document.head.appendChild(css);
  var a=document.createElement('a');
  a.className='sw-report';a.href='mailto:'+ADDR;
  a.setAttribute('aria-label','Fehler melden (öffnet dein Mailprogramm mit vorbereiteter Nachricht)');
  a.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 9v4m0 4h.01"/><path d="M10.3 3.9 2.4 18a2 2 0 0 0 1.7 3h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/></svg>Fehler melden';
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
  document.body.appendChild(a);
  /* Alle anderen mailto-Links (Kontaktadresse) öffnen das Mailprogramm ebenfalls direkt. */
  document.addEventListener('click',function(e){
    var l=e.target.closest&&e.target.closest('a[href^="mailto:"]');
    if(!l||l===a||e.defaultPrevented)return;
    e.preventDefault();window.location.href=l.getAttribute('href');
  });
})();
