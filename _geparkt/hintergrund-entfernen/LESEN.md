# Geparkt: Hintergrund entfernen

Dieses Tool ist fertig gebaut und getestet, aber nicht veröffentlicht. Der Ordner beginnt mit `_`, deshalb liefert GitHub Pages (Jekyll) ihn nicht aus. Voraussetzung: Es gibt keine Datei `.nojekyll` im Wurzelordner. Bitte prüfen, bevor man eine anlegt.

Grund: Das KI-Modell (44 MB) und onnxruntime (15 MB) erzeugen beim ersten Benutzen etwa 59 MB Datenverkehr je Nutzer. GitHub Pages erlaubt etwa 100 GB im Monat (weich). Siehe Absprache vom 16.12.2026.

## Wieder einschalten

1. Inhalt von `tools/` aus diesem Ordner zurück nach `tools/` im Wurzelordner verschieben (`hintergrund-entfernen.html`, `bgremove-*.js`, `bgremove.webmanifest`, `lib/ort/`, `lib/models/`).
2. `sw.js`: die vier Dateien wieder in `CORE` aufnehmen, Cache-Name hochzählen.
3. `assets/app/app.js`: Eintrag `['Hintergrund entfernen','hintergrund-entfernen.html']` in `NAV`.
4. `index.html`: Kachel (Name „Hintergrund“, Zeile „Motive freistellen, mit KI im Browser.“), Footer-Eintrag, Zahl der Werkzeuge.
5. `datenschutz.html`: Absatz zu Hintergrund entfernen (Modell Silueta Apache-2.0, onnxruntime-web MIT, Cache über den Service Worker, § 25 Abs. 2 Nr. 2 TDDDG, Einfügen aus der Zwischenablage mit Strg+V).
6. Anwaltsliste: Herkunft der Modell-Gewichte (U-2-Net über rembg, npm-Paket eines Dritten) und Namensnennung.
7. Ideen vorher: kleineres Modell (Quantisierung), anderer Hoster ohne Datenlimit.

Hinweis: Die HTML-Datei enthält bereits die Sicherheitsregel (Content Security Policy) wie alle Seiten. Vor dem Einschalten prüfen, dass das Modell und onnxruntime damit ohne Meldung `securitypolicyviolation` laden.
