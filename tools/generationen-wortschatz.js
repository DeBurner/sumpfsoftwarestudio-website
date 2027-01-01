/* Zuordnungen zu den 500 häufigsten Wörtern: Wort | Alpha | Boomer. Leer = kein echtes Gegenstück, bleibt stehen.
   Hauptwörter als "Geschlecht Einzahl Mehrzahl". "+" = Eigenschaftswort wird gebeugt. Von Hand, noch nicht geprüft. */
(function (root) {
  root.WORTSCHATZ = {
    nomen: `
Mann||m Kerl Kerle
Kind||m Knirps Knirpse
Arbeit|m Hustle Hustles|f Maloche Malochen
Geschichte|f Story Storys|
Spiel|n Game Games|
Familie||f Sippe Sippen
Polizei||f Polente Polenten
Kopf||f Rübe Rüben
Team|f Squad Squads|f Truppe Truppen
Vater|m Dad Dads|m Vati Vatis
Mutter|f Mom Moms|f Mutti Muttis
Junge||m Bengel Bengel
Mädchen||n Fräulein Fräulein
Foto|n Pic Pics|n Lichtbild Lichtbilder
Sohn||m Filius Filius
Tochter||n Töchterchen Töchterchen
Bruder|m Bro Bros|
Fehler|m Fail Fails|m Schnitzer Schnitzer
Typ|m Dude Dudes|m Kerl Kerle
Schüler||m Pennäler Pennäler
Zeitung||n Blatt Blätter
Firma||m Laden Läden
Arzt||m Doktor Doktoren
Angst||n Muffensausen Muffensausen
Wohnung||f Bude Buden
Internet||n Netz Netze`,
    verben: `
spielen|zocken|
sprechen|yappen|quasseln
lesen||schmökern
fahren||kutschieren
lieben|feiern|vergöttern
zahlen||blechen
sitzen||hocken
erklären||verklickern
verkaufen||verscherbeln
vergessen||verschwitzen
werfen||pfeffern
wohnen||hausen`,
    adjektive: `
neu+|fresh|nagelneu+
leicht+|easy|kinderleicht+
klein+|mini|klitzeklein+
alt+||steinalt+
stark+|stabil+|bärenstark+
schnell+||fix+;flott+
schlimm+|cursed|übel+
falsch+||daneben
langsam+||gemächlich+`
  };
})(typeof window !== 'undefined' ? window : globalThis);
