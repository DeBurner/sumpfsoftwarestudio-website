/* Share-Knopf der Leiste "Folge uns auf": Teilen-Menü des Geräts, sonst Link in die Zwischenablage. Nichts wird gespeichert oder gesendet. */
(function () {
  var b = document.querySelector("[data-teilen]");
  if (!b) return;
  var m = document.querySelector("[data-teilen-meldung]");
  function sag(t) { if (!m) { var x = b.querySelector("[data-teilen-text]") || b; if (!b.dataset.o) b.dataset.o = x.textContent; x.textContent = t; clearTimeout(sag.t); sag.t = setTimeout(function () { x.textContent = b.dataset.o; }, 3000); return; } if (m) { m.textContent = t; clearTimeout(sag.t); sag.t = setTimeout(function () { m.textContent = ""; }, 6000); } }
  b.addEventListener("click", function () {
    var d = { title: document.title, text: b.getAttribute("data-text") || "", url: b.getAttribute("data-url") || location.href };
    if (navigator.share) {
      navigator.share(d).catch(function () {});
    } else if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(d.url).then(function () { sag(b.getAttribute("data-ok")); }, function () { sag(d.url); });
    } else { sag(d.url); }
  });
})();
