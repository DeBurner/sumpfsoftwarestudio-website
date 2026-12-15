/* "Gespeicherte Daten löschen": entfernt nur das, was diese Website auf diesem Gerät abgelegt hat
   (Einstellungen, Entwürfe, Verlauf, Offline-Kopien). Nichts davon verlässt dein Gerät. */
window.swWipe=async function(){
  [localStorage,sessionStorage].forEach(function(s){try{Object.keys(s).filter(function(k){return k.indexOf('sw-')===0}).forEach(function(k){s.removeItem(k)})}catch(e){}});
  try{if(window.caches){var ks=await caches.keys();await Promise.all(ks.filter(function(k){return k.indexOf('sw-')===0}).map(function(k){return caches.delete(k)}))}}catch(e){}
  try{if(navigator.serviceWorker){var rs=await navigator.serviceWorker.getRegistrations();await Promise.all(rs.map(function(r){return r.unregister()}))}}catch(e){}
};
