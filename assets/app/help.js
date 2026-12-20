/* Kurze Anleitungen für das Fragezeichen oben in jedem Tool.
   Schlüssel = Dateiname der Tool-Seite (wie "current" in Shell).
   WICHTIG: Bei jeder Änderung an einem Tool (Reiter, Knöpfe, Abläufe) diesen Text mit anpassen.
   Aufbau: intro (ein Satz), steps (Liste aus [Überschrift, Text]), tips (optional, kurze Hinweise). */

/* Bedienung je nach Gerät: Touch (Handy, Tablet), Maus (PC) oder beides (Laptop mit Touchscreen).
   dv(touch, maus) liefert den passenden Text, bei "beides" stehen beide Fassungen da. */
const mq = q => typeof matchMedia === 'function' && matchMedia(q).matches;
const coarse = mq('(any-pointer:coarse)'), fine = mq('(any-pointer:fine)') && mq('(any-hover:hover)');
export const DEV = coarse && !fine ? 'touch' : fine && !coarse ? 'mouse' : coarse && fine ? 'both' : 'mouse';
export const dv = (t, m) => DEV === 'touch' ? t : DEV === 'mouse' ? m : t + ' Am PC: ' + m;
/* Die allgemeinen Hilfetexte sind mit "Tippen" geschrieben; am PC werden die Wörter zu "Klicken" */
const MOUSE = [[/Tippen/g, 'Klicken'], [/Tippe/g, 'Klicke'], [/tippen/g, 'klicken'], [/tippe/g, 'klicke'], [/tippst/g, 'klickst'], [/antippen/g, 'anklicken'], [/antippst/g, 'anklickst'], [/Antippen/g, 'Anklicken']];
export const tr = s => DEV !== 'mouse' ? s : MOUSE.reduce((a, [r, w]) => a.replace(r, w), s);

const ZOOM_SHORT = dv('Mit − und + über der Seite oder mit zwei Fingern auseinander- und zusammenziehen.', 'Mit − und + über der Seite oder mit Strg + Mausrad.');
const ZOOM = dv('Über dem Dokument vergrößerst du mit − und + oder mit zwei Fingern. Wischen verschiebt, „Einpassen“ zeigt wieder alles.', 'Über dem Dokument vergrößerst du mit − und + oder mit Strg + Mausrad. Ziehen oder das Mausrad verschiebt, „Einpassen“ zeigt wieder alles.');

export const HELP = {
  'qr-code.html': {
    intro: 'Hier machst du QR-Codes für Links, WLAN, Kontakte und mehr.',
    steps: [
      ['Inhalt', 'Wähle oben die Art, zum Beispiel Link oder WLAN, und trag die Angaben ein. Die Vorschau zeigt den Code sofort.'],
      ['Stil und Logo', 'Unter „Stil“ änderst du Farben und Muster, unter „Logo“ setzt du ein Bild in die Mitte.'],
      ['Mehrere', 'Hier machst du viele Codes auf einmal, eine Zeile ergibt einen Code.'],
      ['Speichern', '„PNG speichern“ lädt das Bild. Unter „Export“ gibt es SVG für den Druck.'],
    ],
    tips: ['Auf dem Handy teilst du den Code mit dem Teilen-Knopf direkt in andere Apps.', 'Dunkel auf hell liest sich am besten. Teste den Code vor dem Druck mit deinem Handy.', 'WLAN-Passwörter werden nie gespeichert.'],
  },
  'rechnungsgenerator.html': {
    intro: 'Hier schreibst du eine Rechnung und speicherst sie als PDF.',
    steps: [
      ['Von und Kunde', 'Trag deine Angaben und die deines Kunden ein.'],
      ['Beleg', 'Nummer, Datum und Art des Belegs, zum Beispiel Rechnung oder Angebot.'],
      ['Posten', 'Füge Leistungen mit Menge und Preis hinzu. Die Summen rechnet das Tool selbst.'],
      ['Zahlung', 'IBAN, Zahlungsziel, Skonto und auf Wunsch ein Überweisungs-QR-Code.'],
      ['Speichern', '„PDF speichern“ erstellt die Rechnung. Unter „Mehr“ sicherst du alle Angaben als Datei für die nächste Rechnung.'],
    ],
    tips: ['Tippe die kleine Vorschau an, dann siehst du sie groß. ' + ZOOM, 'Tippe in der Vorschau auf eine Zeile, um sie direkt zu korrigieren.', 'Leere Felder erscheinen nicht im Dokument.', 'Ob deine Rechnung alle Pflichtangaben enthält, prüfst du bitte selbst.'],
  },
  'pdf-werkzeug.html': {
    intro: 'Hier fügst du PDFs zusammen, ordnest Seiten, stempelst und verkleinerst.',
    steps: [
      ['Ordnen', 'Wähle mehrere PDFs, bring sie mit den Pfeilen ↑ und ↓ in die richtige Reihenfolge und speichere sie als eine Datei.'],
      ['Seiten', 'Tippe Seiten in der Vorschau an, um sie zu wählen. „Auswahl speichern“ behält nur diese Seiten, außerdem kannst du sie drehen oder umordnen.'],
      ['Stempel', 'Setzt Seitenzahlen oder ein Wasserzeichen auf die Seiten.'],
      ['Info und Klein', '„Info“ zeigt und ändert, wer die PDF erstellt hat. „Klein“ macht die Datei kleiner.'],
    ],
    tips: ['Gespeichert wird immer eine neue Datei, das Original bleibt unverändert.', 'Was du unter „Seiten“ drehst oder umordnest, gilt auch in „Stempel“, „Info“, „Klein“ und „Ordnen“. „Zurücksetzen“ macht es rückgängig.'],
  },
  'pdf-bearbeiten.html': {
    intro: 'Hier schreibst, zeichnest und unterschreibst du in einer PDF.',
    steps: [
      ['Text', 'Reiter „Text“ wählen, dann auf die Stelle der Seite tippen. Unter der Seite erscheint ein Feld, dort schreibst du. „Fertig“ schließt es.'],
      ['Stift und Marker', 'Mit dem Finger auf der Seite zeichnen oder Text farbig hervorheben. Im Experten-Modus gibt es Linie, Pfeil, Rahmen und Schwärzen.'],
      ['Unterschrift', 'Unter „Name“ malst du deine Unterschrift, tippst auf „Übernehmen“ und dann auf die Stelle der Seite.'],
      ['Ändern und löschen', 'Tippe einen Eintrag kurz an, er wird blau umrandet. Dann kannst du ihn ziehen, mit − und + oder dem runden Griff in der Ecke in der Größe ändern oder löschen. Einen ausgewählten Text tippst du noch einmal an, um ihn zu ändern.'],
      ['Speichern', '„Speichern“ lädt eine neue PDF. Unter „Seite“ gibst du ihr einen Namen oder öffnest eine andere PDF. Das Original bleibt unverändert.'],
    ],
    tips: ['„Breite“ und „Ganze Seite“ unter der Seite wechseln die Ansicht. Zoom: ' + ZOOM_SHORT,, dv('Ist bei Stift oder Marker der Schalter „Finger verschiebt die Seite“ an, kannst du die Seite verschieben, statt zu zeichnen.', 'Ist bei Stift oder Marker der Schalter „Nicht zeichnen, nur die Seite verschieben“ an, kannst du die Seite mit dem Mausrad verschieben, ohne zu zeichnen.'),
      'Einen Marker oder ein Schwärzen-Feld ziehst du am runden Griff in der Ecke in Breite und Höhe unabhängig auf, mit − und + bleibt das Verhältnis gleich.',
      'Ohne gewähltes Werkzeug (Reiter unten) passiert beim Tippen auf die Seite nichts, nur vorhandene Einträge lassen sich auswählen.', 'Vorhandenen Text in der PDF kann das Tool nicht ändern, nur etwas darüber setzen.'],
  },
  'text-erkennen.html': {
    intro: 'Hier machst du aus Fotos und Scans kopierbaren Text.',
    steps: [
      ['Quelle', 'Wähle ein Foto, einen Scan oder eine PDF. Auf dem Handy kannst du auch direkt fotografieren.'],
      ['Aufbereiten', 'Fotos rückt das Tool selbst gerade, gleicht Schatten aus und glättet gewölbte Zeilen. Die Vorschau zeigt, was gelesen wird. Sieht sie falsch aus, schalte unter „Quelle“ „Foto aufbereiten“ aus.'],
      ['Sprache', 'Wähle die Sprache des Textes. Bei gemischten Texten nimm „Beides“.'],
      ['Comic', 'Bei Comics wähle unter „Quelle“ bei „Was ist auf dem Bild?“ „Comic“. Das Tool sucht die Sprechblasen, umrandet sie in der Vorschau rot und liest jede für sich. Jede Blase wird ein eigener Absatz.'],
      ['Text erkennen', 'Tippe auf „Text erkennen“. Beim ersten Mal lädt das Tool die Sprachdaten, das dauert etwas.'],
      ['Rechtschreibung', 'Unter „Sprache“ wählst du bei „Rechtschreibung“: „Aus“, „Prüfen“ oder „Auto“. Bei „Prüfen“ tippst du danach unter „Text“ auf „Wörter prüfen“. Du siehst jedes unsichere Wort im Foto und wählst einen Vorschlag, „So lassen“ oder schreibst es selbst. „Alle übernehmen“ nimmt für den Rest jeweils den ersten Vorschlag. „Auto“ ersetzt eindeutige Lesefehler gleich, den Rest prüfst du genauso.'],
      ['Text und Export', 'Unter „Text“ korrigierst und kopierst du das Ergebnis. Unter „Export“ speicherst du es als Textdatei oder durchsuchbare PDF.'],
    ],
    tips: [ZOOM, 'Das ganze Blatt aufs Foto, scharf und ohne Spiegelung. Handschrift wird schlecht erkannt.', 'Bei PDFs wird nichts aufbereitet, sie werden so gelesen, wie sie sind.', 'Namen und seltene Wörter stehen oft nicht in der Wortliste. Bei „Prüfen“ entscheidest du selbst, bei „Auto“ ändert das Tool nur eindeutige Fälle.', 'Dieses Tool wird noch überarbeitet.'],
  },
  'dokument-scanner.html': {
    intro: 'Hier fotografierst du Blätter und speicherst sie als saubere PDF.',
    steps: [
      ['Seiten', 'Tippe auf „Kamera“ oder „Galerie“. Jedes Foto wird eine Seite. Mit ✕ in der Liste oder dem Papierkorb neben „1 von 2“ löschst du eine Seite, mit ↑ und ↓ ordnest du sie um.'],
      ['Ecken', 'Das Tool sucht die Ecken des Blatts selbst. Stimmen sie nicht, zieh die vier Punkte auf die Ecken. Eine Lupe zeigt die Stelle unter deinem Finger.'],
      ['Look', 'Wähle, wie der Scan aussehen soll, zum Beispiel Scan, Farbe oder Grau.'],
      ['PDF', 'Wähle Papiergröße und Qualität, gib der Datei einen Namen und tippe auf „PDF speichern“.'],
    ],
    tips: [ZOOM, 'Am besten von oben fotografieren, bei gutem Licht, auf einem dunklen Tisch.'],
  },
  'video-werkzeug.html': {
    intro: 'Hier kürzt und verkleinerst du Videos, nimmst den Ton heraus oder machst ein GIF.',
    steps: [
      ['Video', 'Wähle ein Video von deinem Gerät.'],
      ['Kürzen', 'Lege Anfang und Ende des Ausschnitts fest.'],
      ['Klein', 'Wähle, wie klein das Video werden soll, zum Beispiel für Chat oder Mail.'],
      ['Ton und GIF', 'Unter „Ton“ behältst oder entfernst du den Ton oder speicherst ihn allein. Unter „GIF“ wird aus dem Ausschnitt ein kurzes GIF.'],
    ],
    tips: ['Lass das Tool beim Speichern offen, das Video wird dabei einmal abgespielt.', 'In manchen Browsern, etwa Firefox auf Android, und bei HDR-Videos bleiben die Bilder schwarz. Probiere dann Chrome oder einen PC.', 'Dieses Tool wird noch überarbeitet.'],
  },
  'bild-kompressor.html': {
    intro: 'Hier verkleinerst, drehst und schneidest du Bilder zu.',
    steps: [
      ['Bilder', 'Wähle ein oder mehrere Bilder. Mit ✕ in der Liste nimmst du eines wieder heraus.'],
      ['Ändern', 'Drehen, zuschneiden oder einen Text ins Bild setzen.'],
      ['Stärke', 'Wähle, wie stark verkleinert wird. Im Experten-Modus stellst du Format, Größe und Qualität selbst ein.'],
      ['Speichern', 'Speichere ein Bild einzeln oder alle als ZIP.'],
    ],
    tips: [ZOOM, 'Beim Verkleinern fallen versteckte Angaben wie Aufnahmeort und Kameradaten weg.'],
  },
  'heic-zu-jpg.html': {
    intro: 'Hier machst du aus iPhone-Fotos (HEIC) normale JPG-Bilder.',
    steps: [
      ['Fotos', 'Wähle ein oder mehrere HEIC-Fotos.'],
      ['Qualität', 'Wähle, wie groß und scharf die Bilder werden sollen.'],
      ['Speichern', 'Speichere ein Foto einzeln oder alle als ZIP.'],
    ],
    tips: ['Mit dem Plus-Knopf unten links fügst du weitere Fotos hinzu, mit ✕ nimmst du eines heraus.', 'Im Experten-Modus legst du fest, ob Aufnahmedaten und Ort im Foto bleiben.'],
  },
  'bild-pdf.html': {
    intro: 'Hier machst du aus Bildern eine PDF oder aus einer PDF Bilder.',
    steps: [
      ['Zu PDF', 'Wähle Bilder, ordne sie und speichere sie als eine PDF.'],
      ['Zu Bild', 'Wähle eine PDF. Jede Seite wird ein Bild, mehrere Seiten kommen als ZIP.'],
    ],
    tips: ['Mit den Pfeilen ↑ und ↓ änderst du die Reihenfolge der Bilder, mit ✕ nimmst du eines heraus. Mit dem Plus-Knopf unten links fügst du weitere hinzu.'],
  },
  'passwort-generator.html': {
    intro: 'Hier erzeugst du sichere Passwörter und prüfst eigene.',
    steps: [
      ['Zeichen', 'Ein zufälliges Passwort. Wähle Länge und Zeichenarten.'],
      ['Wörter', 'Eine Passphrase aus einfachen Wörtern, leichter zu merken.'],
      ['PIN', 'Eine Zahlenfolge ohne einfache Reihen.'],
      ['Prüfen', 'Zeigt, wie stark ein Passwort ungefähr ist.'],
    ],
    tips: ['Nichts wird gespeichert oder gesendet.', 'Nimm für jedes Konto ein eigenes Passwort.'],
  },
  'wort-zaehler.html': {
    intro: 'Hier zählst du Wörter und Zeichen und siehst die Lesezeit.',
    steps: [
      ['Text', 'Schreib oder füge deinen Text ein.'],
      ['Zahlen und Zeit', 'Wörter, Zeichen, Sätze und die ungefähre Lese- und Sprechzeit.'],
      ['Limit', 'Zeigt, wie viel noch frei ist, etwa für einen Beitrag mit Zeichengrenze.'],
      ['Ändern und Wörter', '„Ändern“ wendet etwas auf den ganzen Text an, zum Beispiel alles groß oder klein. „Wörter“ zeigt die häufigsten Wörter.'],
    ],
    tips: ['Mit dem Pfeil-Knopf machst du die letzte Änderung rückgängig, der Papierkorb leert das Feld.'],
  },
  'einheiten-umrechner.html': {
    intro: 'Hier rechnest du Einheiten um, zum Beispiel Länge, Gewicht oder Verbrauch.',
    steps: [
      ['Umrechnen', 'Wähle unter „Was?“ die Art, trag einen Wert ein und wähle die Einheiten.'],
      ['Alle', 'Zeigt deinen Wert in allen Einheiten. Tippe eine Zeile an, dann wird sie zum Ziel.'],
      ['Häufig', 'Oft gebrauchte Paare, Tippen übernimmt sie.'],
    ],
    tips: ['Mit dem Kopieren-Knopf legst du das Ergebnis in die Zwischenablage. Der Pfeil-Knopf tauscht „von“ und „nach“.'],
  },
  'datumsrechner.html': {
    intro: 'Hier rechnest du mit Tagen und Daten.',
    steps: [
      ['Differenz', 'Wie viele Tage, Wochen oder Werktage liegen zwischen zwei Daten.'],
      ['Alter', 'Wie alt jemand an einem Stichtag ist.'],
      ['+ / −', 'Welches Datum ergibt sich, wenn du Tage dazu zählst oder abziehst.'],
      ['Tag und Frei', '„Tag“ zeigt Wochentag und Kalenderwoche. Unter „Frei“ wählst du dein Bundesland für die Feiertage.'],
    ],
    tips: ['Feiertage, die nur in einzelnen Gemeinden gelten, fehlen. Alle Angaben ohne Gewähr.'],
  },
  'prozent-rechner.html': {
    intro: 'Hier rechnest du Prozente, Rabatte und Mehrwertsteuer.',
    steps: [
      ['% von', 'Wie viel sind zum Beispiel 19 % von 250.'],
      ['Anteil', 'Wie viel Prozent ist ein Teil vom Ganzen.'],
      ['Änderung', 'Um wie viel Prozent hat sich ein Wert geändert.'],
      ['Preis und Mehr', '„Preis“ rechnet Rabatt, Aufschlag und Mehrwertsteuer. Unter „Mehr“ gibt es weitere Rechner.'],
    ],
  },
  'json-formatter.html': {
    intro: 'Hier machst du JSON lesbar und prüfst es.',
    steps: [
      ['Format und Mini', 'Füge JSON ein. „Format“ macht es übersichtlich, „Mini“ entfernt alle Leerzeichen.'],
      ['Prüfen', 'Zeigt, ob das JSON gültig ist, und markiert die Stelle eines Fehlers.'],
      ['CSV', 'Macht aus JSON eine Tabelle und aus einer Tabelle wieder JSON.'],
      ['Datei und Pfad', '„Datei“ öffnet und speichert JSON-Dateien. „Pfad“ holt nur einen Teil heraus.'],
    ],
    tips: ['Mit dem Kopieren-Knopf neben dem Ergebnis legst du es in die Zwischenablage.'],
  },
};

export const HELP_ALL = [dv('Unten wechselst du mit den Reitern die Funktion. Tippe einen Reiter an, dann öffnen sich seine Optionen. Tippe ihn noch einmal an, dann schließen sie sich wieder und du siehst mehr vom Dokument.', 'Mit den Reitern wählst du die Funktion, ihre Optionen stehen darunter. Ein Reiter ist immer offen.'), 'Der Schalter „Experte“ oben rechts blendet weitere Einstellungen ein.', 'Alles läuft auf deinem Gerät. Deine Dateien und Eingaben werden nicht hochgeladen.', 'Geladene Dateien bleiben nur, solange diese Seite offen ist. Wenn du zurückgehst oder die Seite schließt, werden sie gelöscht. Dann kommt vorher eine Rückfrage.', 'Funktioniert etwas nicht? Im Menü ⋯ findest du „Fehler melden“.'];
