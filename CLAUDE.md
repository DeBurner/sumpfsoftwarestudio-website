# Sumpfsoftwarestudio: Arbeitsanweisungen

Statische Website sumpfsoftwarestudio.de von Sebastian Buhl (Wiesbaden), gehostet auf GitHub Pages (`main` = live, `CNAME` = Domain, kein Build-Schritt). Die E-Mail-Adresse liegt auf der zweiten Domain sumpfsoftware.de (`info@sumpfsoftware.de`), beide gehören dem Inhaber.

Der Inhaber spricht Deutsch und delegiert technische Entscheidungen ("Aufwand darf komplex sein"). Antworten, Texte auf der Seite und Commit-Nachrichten auf Deutsch, in einfachen Worten, ohne Fachjargon.

## Grundprinzipien (nicht verhandelbar)

- **Alles clientseitig.** Keine Server, kein Konto, keine Cookies, kein Tracking, keine Analyse, keine Anfragen an Dritte (keine CDNs, keine Fremd-Schriften). Dateien und Eingaben verlassen das Gerät nie.
- **Sicherheitsregel (CSP) in jeder Seite:** `<meta http-equiv="Content-Security-Policy">` direkt nach `charset` (Wortlaut wie in `tools/qr-code.html`). Erlaubt nur die eigene Domain plus `blob:`/`data:` und `'wasm-unsafe-eval'`. Darum keine Inline-Skripte (`<script>…</script>`, `onclick=`) und kein `eval`; Code immer in eigene `.js`-Dateien. Neue Seiten bekommen die Zeile mit, Tests achten auf `securitypolicyviolation`.
- **Alle Skripte und Schriften liegen im Repo** (`assets/app/vendor`, `tools/lib`, `assets/fonts`) mit Lizenztexten. **Jede fremde Bibliothek, Schrift, Wortliste oder Sprachdatei kommt im selben Commit mit Urheber, Lizenz und Link auf den Lizenztext auf `software.html`** ("Verwendete Software", verlinkt in den Fußzeilen und im Tool-Menü). Auch Bausteine, die in einer Bibliothek stecken (z. B. libde265 in libheif, Leptonica in tesseract.js-core).
- **Handy zuerst.** Jedes Tool wirkt auf dem Handy wie eine bildschirmfüllende App: kein Wischen, keine Zeilenumbrüche im Layout, Knöpfe für Funktionen. Auf dem PC gleiche Logik (Vorschau links, Optionen rechts).
- **Einfach vor Experte.** Standardansicht schlank (Schalter "Experte" oben rechts blendet mehr ein).
- **Keine Werbung in den Tools.** Der Ixilotl-Hinweis (`banner.js`) läuft nur auf den Inhaltsseiten, höchstens einmal pro Besuch und alle 7 Tage, sofort schließbar.

## Aufbau

- `index.html`, `datenschutz.html`, `impressum.html`, `grundsaetze.html`, `wer-sind-wir.html`, `404.html`: Inhaltsseiten, Stil in `style.css`. Die Startseite zeigt die Tools als quadratische Kacheln (`.apps` / `.app-tile`, 2x2 auf dem Handy, 4 in einer Reihe ab 900 px).
- `assets/app/app.js` und `app.css`: gemeinsame App-Shell (Preact + htm, lokal, ohne Build). `Shell({title,current,back,bar,stage,tabs,panels,tab,setTab,full,onBack})`, Bausteine `Icon, Field, Text, Area, Pick, Seg, Swatch, Range, Toggle`, `useToast()`, `register(swPath)`, Menü (Tools, Info-Seiten, "Gespeicherte Daten löschen", "Fehler melden").
- `simulationen.html` (Menüpunkt "Simulationen") stellt die Simulationen vor, jede liegt als eigene Seite in `simulationen/` (eigener Look, eigene Schriften in `simulationen/fonts`, keine App-Shell). Neue Simulation: Seite und `.js` dort, Karte mit Vorschaubild `.webp` (800x500), `sitemap.xml`, `datenschutz.html`.
- `tools/<name>.html`: dünne Hülle (`<div id="app">`, Kernskripte, `<script type="module" src="<name>-app.js">`, Manifest-Link, `viewport-fit=cover,interactive-widget=resizes-content`). Vorlage: `tools/qr-code.html`.
- `tools/<name>-app.js`: die App (UI). Rechenkerne liegen getrennt und ohne UI: `qr-core.js` (`window.QR`), `zip-store.js` (`ZipStore`), `invoice-core.js` (`window.INV`), pdf-lib global `PDFLib`, pdf.js dynamisch aus `tools/lib/`.
- `tools/<name>.webmanifest`: PWA je Tool. `sw.js` (Root): Service Worker, Seiten network-first, Dateien stale-while-revalidate, Cache-Name `sw-apps-vN`. Alles unter `tools/lib/` liegt in einem eigenen, dauerhaften Cache `sw-lib-v1` (cache-first, wird beim Hochzählen von `sw-apps-vN` nicht gelöscht). Neue große Bibliotheken deshalb unter neuem Dateinamen ablegen, nicht überschreiben.
- Gemeinsame Helfer der Tool-Apps: `tools/common.js` (`save`, `copyText`, `parseNum`, `fmtNum`, `fmtBytes`, `rd`/`wr` für `sw-`-Schlüssel). Weitere Tools: `heic-zu-jpg` (`heic-core.js`, libheif in `tools/lib`, lädt erst beim ersten Foto), `bild-pdf`, `passwort-generator`, `wort-zaehler`, `einheiten-umrechner`, `datumsrechner`, `prozent-rechner`, `json-formatter` (jeweils `<name>-core.js` ohne UI, testbar in Node). Außerdem `pdf-bearbeiten` (`pdfedit-core.js`, `window.PDFEDIT`, Unterschrift nur mit Zustimmung `sw-pdf-sign`), `text-erkennen` (`ocr-core.js`, Tesseract.js 7 in `tools/lib/tesseract/`, nur die SIMD-Kern-Variante, Optionen `cacheMethod:'none'`, `workerBlobURL:false`, Browser ohne SIMD bekommen eine Meldung); Rechtschreib-Hilfe in `spell-core.js` (`window.SPELL`, Wortlisten `tools/lib/words/<sprache>-vN.txt` aus FrequencyWords, CC BY-SA 4.0, "!" = nie vorschlagen, lädt erst bei Gebrauch) und `video-werkzeug` (`video-core.js`, MediaRecorder und eigener GIF-Encoder, kein FFmpeg wegen GPL), `dokument-scanner` (`scan-core.js`, `window.SCAN`: Ecken finden über Otsu-Schwelle, größte Fläche, Hülle und Kanten-Geraden, Perspektive, Scan-Look; kein Modell, keine Bibliothek außer pdf-lib).
- `_geparkt/<name>/`: fertige, aber nicht veröffentlichte Tools. Ordner mit `_` liefert GitHub Pages (Jekyll) nicht aus, solange es keine `.nojekyll` gibt. Wieder einschalten: siehe `LESEN.md` im Ordner. Aktuell geparkt: Hintergrund entfernen (zu viel Datenverkehr, 59 MB je Nutzer). Es werden vorerst nur Tools veröffentlicht, die wenig Datenverkehr erzeugen.
- Weitere: `report.js` ("Fehler melden" als kleiner Footer-Link, öffnet nur `mailto:`), `wipe.js` (`window.swWipe()`), `banner.js/.css`.

## App-Muster (so sehen alle Tools aus)

- Raster `100dvh`: Kopfzeile (Zurück, Titel, "Experte", Menü ⋯), **Bühne** (Vorschau/Arbeitsfläche + ein Hauptknopf), **Bottom-Sheet** mit den Optionen, **Dock** unten mit den Funktionsreitern (Icon über kurzem Label, maximal 5 bis 6 Reiter, Labels kurz, sonst schneiden sie ab). Erneutes Antippen eines offenen Reiters schließt das Sheet (nur Handy).
- Ab 900 px: Bühne links, Dock + Sheet rechts (440 px), immer ein Reiter offen.
- Feste Grid-Spalten, `min-width:0` auf Kindern der Bühne, nie Umbrüche der Hauptleiste. Eigenes Scrollen nur im Sheet.
- Farben (CSS-Variablen): `--bg #efe9e0`, `--surface #f8f5ef`, `--ink #22261f`, `--moss-d #244a37` (Hauptfarbe/Knöpfe), Linien `#d9d0c1`. Schrift Instrument Sans, Zahlen/Meldungen DM Mono. Ecken 14 bis 20 px, ruhig, keine Schatten außer beim Hover.
- **Dokument-Ansicht (`DocView` in `assets/app/app.js`):** Alle Tools mit Arbeitsfläche (PDF bearbeiten, Scanner, Text aus Bild, Bild, Rechnung in der Vollansicht) zeigen das Dokument darin: Zoom-Leiste (−, Prozent, +, Einpassen) über dem Dokument, Zwei-Finger-Zoom, Strg+Mausrad, Wischen zum Verschieben. `zoom` ist ein Vielfaches der eingepassten Größe, das Tool skaliert über die CSS-Variable `--z` (Breite = eingepasste Breite mal `--z`, Container-Abfragen auf dem `.work`). Neue Tools mit Arbeitsfläche nutzen `DocView` statt eigener Zoom-Regler. Scrollbalken links und unten sind vorgemerkt, noch nicht gebaut.
- Rückmeldung immer sichtbar: `useToast()` (OK-Meldungen verschwinden nach 6 s, Fehler bleiben), deaktivierte Knöpfe grau statt unsichtbar.
- Texte: Du-Form, kurz, ohne Ausrufezeichen, Fehlermeldungen sagen, was zu tun ist.
- **Hilfe (Fragezeichen in der Kopfzeile):** Jedes Tool hat eine kurze Anleitung in `assets/app/help.js` (Schlüssel = Dateiname wie `current`, Aufbau `intro`, `steps`, `tips`). `Shell` zeigt das Fragezeichen nur, wenn es einen Eintrag gibt. **Die Hilfe immer aktuell halten:** Bei jeder Änderung an Reitern, Knöpfen oder Abläufen eines Tools den Text dort im selben Commit anpassen, bei neuen Tools einen Eintrag anlegen. Nur beschreiben, was es wirklich gibt (Reiter- und Knopfnamen wörtlich).
- Icons: nur die SVG-Pfade in `P` in `assets/app/app.js` (24er Raster, Strich 1,8). Neue Icons dort ergänzen.

## Daten im Browser (Datenschutz!)

- Alle Speicherschlüssel beginnen mit `sw-` (z. B. `sw-qr-opts`, `sw-inv-draft`), sonst werden sie von "Gespeicherte Daten löschen" nicht erfasst.
- Eingaben nur speichern, wenn nötig und möglichst nur mit Zustimmung ("merken"-Schalter). Passwörter nie speichern.
- Funktionen "Daten sichern/laden" als lokale `.json` (nichts senden), beim Laden alles validieren.
- **Jede neue Speicherung, jede neue Datei- oder Datenverarbeitung und jede neue Browser-API muss in `datenschutz.html` stehen** (Abschnitt Tools/Speicherung), inklusive Rechtsgrundlage (§ 25 Abs. 2 Nr. 2 TDDDG für Speicherung zur Bereitstellung der Funktion). Stand-Datum oben anpassen. Danach die Anwaltsliste (Claude Docs "Fragen an den Anwalt: Datenschutz sumpfsoftwarestudio.de") und `grundsaetze.html` auf Widersprüche prüfen.
- Keine Rechtsberatung geben. Rechtliche Aussagen, die nicht verifiziert sind (z. B. Verträge mit Dienstleistern), nicht in Texte schreiben.

## Neues Tool anlegen (Checkliste)

1. `tools/<name>.html` aus `qr-code.html` kopieren (Titel, Beschreibung, `apple-mobile-web-app-title`, Manifest, Skripte anpassen).
2. Rechenkern `tools/<name>-core.js` ohne UI schreiben (testbar), UI in `tools/<name>-app.js` mit `Shell`. Hauptknopf je Funktion, Optionen im Sheet, Modus-Schlüssel `sw-<name>-mode`.
3. Hilfe-Eintrag in `assets/app/help.js` anlegen.
3a. `tools/<name>.webmanifest` aus `qr.webmanifest` ableiten.
4. `sw.js`: neue Dateien in `CORE` aufnehmen und den Cache-Namen hochzählen (`sw-apps-vN`).
5. `NAV` in `assets/app/app.js` (Menü) ergänzen.
6. Startseite: neue `<a class="app-tile">` in `index.html` (Icon-Badge, Name, eine kurze Zeile) und Eintrag in der Footer-Liste "Tools"; Überschrift "Zwölf Werkzeuge" (Anzahl) anpassen. 2x2-Raster bleibt, bei ungerader Zahl letzte Kachel nicht strecken.
7. `datenschutz.html`, ggf. `grundsaetze.html`, `wer-sind-wir.html` aktualisieren (Anzahl der Tools, Speicherungen).
8. Testen (siehe unten), dann Branch pushen und fragen, ob live gestellt werden soll.

## Test-Workflow

- Server: `python3 -m http.server 8123` im Repo-Root, danach nur diesen Prozess beenden (`kill $(cat pidfile)`).
- Playwright ist vorinstalliert (`NODE_PATH=$(npm root -g) node skript.js`, `chromium.launch()` ohne Optionen). Skripte und Screenshots ins Scratchpad, nicht ins Repo.
- Pflicht: Viewports 360x740, 320x568 und 1280x800; `scrollWidth <= innerWidth` (kein seitlicher Überlauf), keine `pageerror`/Konsolenfehler, Screenshot ansehen. Downloads über `page.waitForEvent('download')` prüfen. Funktionen mit Dateien (PDF, Bilder, ZIP) wirklich ausführen.
- Was nicht getestet werden konnte (echtes Handy, Service Worker/Offline, Installation als PWA), im PR und in der Antwort ehrlich so benennen.

## Vorschau für den Inhaber (Handy)

- Der Inhaber testet am Handy. Dafür einen **privaten Artifact** als Vorschau veröffentlichen (`publish_files`, `mode: replace`, Staging-Ordner spiegelt das Repo-Layout `assets/app/*`, `assets/fonts/*`, `tools/*`, `tools/lib/*`). Hub-`index.html` mit Tool-Knöpfen oben und `<iframe>` darunter.
- In der Vorschau `back = '#'` in `Shell` setzen (sonst lädt der Zurück-Pfeil den Hub in den iframe und das Menü verdoppelt sich). Das gilt nur für die Vorschau, nie im Repo.
- In der Vorschau gehen nicht: Downloads, Links im Menü, Service Worker/Offline. Das dem Inhaber dazusagen.

## Git und Veröffentlichung

- Entwickelt wird auf dem zugewiesenen Branch (`claude/...`), nie direkt auf `main`. Commit-Nachrichten Deutsch, Trailer wie in der Sitzungsvorgabe. Keine Modellkennung in Commits oder PRs.
- **PR nur auf ausdrückliche Bitte** ("stell live", "Lad es ins Netz"). Ablauf dann: Branch pushen, PR per `gh api` anlegen (Layout: kurze Beschreibung, "Getestet", "Nicht getestet"), mit `merge_method=merge` zusammenführen, nach ca. 50 s `gh api "repos/DeBurner/sumpfsoftwarestudio-website/actions/runs?per_page=1"` prüfen (`completed`/`success`).
- Nach jedem Merge zuerst `git fetch` und `origin/main` in den Branch mergen (andere Sitzungen können dazwischen gemergt haben).
- Die Live-Seite ist aus der Sitzung nicht abrufbar (Proxy), deshalb Deployment über die Actions-Läufe prüfen. Nutzer bitten, bei altem Stand einmal neu zu laden (Service Worker).
- Nichts löschen, was nicht selbst angelegt wurde.
- Notfallplan (Claude Docs "Notfallplan sumpfsoftwarestudio.de"): Vorsorge, Fälle A bis D, Plan B (bevorzugt Hetzner Webhosting S, Alternative Cloudflare Pages bei gezielten Angriffen). Bei Änderungen an Hosting, Domain oder großen Dateien prüfen, ob der Plan noch stimmt.
- `testauftrage.md` im Repo-Root ist die Prüfliste für den Inhaber, bewusst nicht im Git (`.git/info/exclude`). Neue Funktionen dort als Prüfpunkt ergänzen.

## Gelernte Fallen

- Bild/Bühne zu breit: `.stage{grid-template-columns:minmax(0,1fr)}` und `.stage>*{min-width:0}`.
- Dock-Labels kurz halten ("Beleg" statt "Rechnung"), sonst abgeschnitten.
- Beim Wechsel der Funktion alte Toasts leeren und Listen mit `key` neu aufbauen (sonst bleibt Scrollposition/Meldung).
- Rechnungs-PDF: Zeilenabstand und Trennlinien in `invoice-core.js` (`buildPdf`) rechnen mit Grundlinien; eine Linie liegt bei `y+12` nach `y-=h`, sonst läuft sie durch den nächsten Posten.
- Doppeltipp-Zoom/Vollansicht der Rechnungsvorschau: Logik in `invoice-app.js` (`onPreview`, `leave`); einfacher Tipp wartet 290 ms, um Doppeltipp zu erkennen.
- Vorschau-Größe in Tools mit Arbeitsfläche (PDF bearbeiten, Text aus Bild, Video): CSS-Container-Abfragen (`container-type:size` nur auf der jeweiligen Arbeitsfläche, z. B. `.pewrk`, nie global auf `.work`), sonst springt die Seite beim Öffnen des Sheets.
- Große Dateien nicht über GitHub-Releases ausliefern: die Downloads kommen ohne CORS-Freigabe, der Browser darf sie nicht laden (getestet). Codeberg als Hoster scheidet aus (verbietet seit 2026 überwiegend KI-geschriebene Projekte).
- KI-Tools: Nicht das Modell, sondern die Laufzeit ist das Gewicht (MediaPipe-WASM 14,7 MB, onnxruntime-web 15 MB). Vor jedem KI-Tool die Gesamtgröße je Nutzer ausrechnen.
- Bildschirmtastatur: `app.js` setzt `html.kb`, wenn ein Textfeld den Fokus hat und die sichtbare Höhe deutlich schrumpft. CSS blendet dann auf dem Handy Dock und Bühne (Fokus im Sheet) bzw. das Sheet (Fokus auf der Bühne) aus. Sonst überlappen die Knöpfe der Bühne das Sheet.
- Tools mit Arbeitsfläche auf dem Handy: Seite auf volle Breite (scrollbar) statt ganz einpassen, und nach dem Setzen eines Elements das Sheet schließen (`setTab(null)`), sonst bleibt nur ein schmaler Streifen.
- Sicherheitsprüfung der Umgebung blockiert manchmal lange Inline-Heredocs mit Browser-API-Namen: Patch-Skripte lieber als Datei im Scratchpad anlegen und ausführen.
