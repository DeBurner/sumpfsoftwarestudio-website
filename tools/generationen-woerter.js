/* Wörterbuch des Generationen-Übersetzers. Ungeprüft, zum Ausprobieren.
   Eine Zeile je Paar, links immer Jung:   jung = boomer
     |   mehrere Möglichkeiten, es wird zufällig eine gewählt
     ~   weitere Schreibweise, wird nur erkannt, nie ausgegeben
     +   Eigenschaftswort mit Endungen (cool, coole, cooler, coolen ...)
     °   Eigenschaftswort, das nie eine Endung bekommt (prima, mega)
     *   bis zu fünf beliebige Wörter, werden mitgenommen
   "="  gilt in beide Richtungen, ">" nur Jung nach Boomer, "<" nur Boomer nach Jung. */
(function (root) {
  root.GENWOERTER = `
# Wendungen mit geänderter Satzform
bin * lost = steh * auf dem Schlauch ~ stehe * auf dem Schlauch
bist * lost = stehst * auf dem Schlauch
ist * lost = steht * auf dem Schlauch
hat mich geghostet ~ hat mich geghosted = hat mich sitzen lassen
heute nur chillen > heute nur die Beine hochlegen
chill mal = leg mal die Beine hoch | bleib mal auf dem Teppich | lass die Kirche im Dorf
mein Crush = meine Flamme
dein Crush = deine Flamme
der Crush = die Flamme
ein Crush ~ einen Crush = eine Flamme
mein Fit ~ mein Outfit = meine Kluft
dein Fit ~ dein Outfit = deine Kluft
bro, du > Kumpel, du
ein cooler Typ > ein toller Hecht | ein dufter Kerl

# Eigenschaftswörter
cool+ > dufte+ | knorke° | prima° | astrein+
stark+ > allerhand° | astrein+ | prima°
geil+ > dufte+ | spitze° | erste Sahne
mega° > klasse° | prima°
nice+ > prima° | reizend+
krass+ > allerhand° | unerhört+
wild+ > allerhand° | ein dicker Hund
fire° > dufte+ | spitze°
lit° > knorke° | eine Wucht
insane° > nicht zu fassen | sagenhaft+
sick° > astrein+ | sagenhaft+
crazy° > verrückt+ | toll+
baba° > erste Sahne | spitze°
weird+ > komisch+ | sonderbar+
wholesome° > herzig+ | goldig+
iconic° > legendär+ | unvergesslich+
mid° > so lala | mittelprächtig+
random° > x-beliebig+
stabil+ > anständig+ | solide+
korrekt+ > anständig+
chillig+ > gemütlich+
goofy° > plemplem° | albern+
sus° > nicht ganz koscher | verdächtig+
cringe° > unmöglich+ | zum Fremdschämen
lost° > auf dem Schlauch
delulu° > auf dem Holzweg | nicht ganz bei Trost
< nice = prima ~ klasse
< fire = dufte ~ spitze
< lit = knorke
< clean+ = astrein+ | schnieke°
< insane = sagenhaft
< fancy° = piekfein

# Kleine Wörter
lowkey ~ low key ~ loki > so ein klein wenig | irgendwie
highkey > und wie | aber so was von
literally > wirklich und wahrhaftig
real > wo du recht hast, hast du recht
for real ~ forreal ~ fr > ohne Witz
isso ~ is so ~ issso > so sieht's aus
same > dito
ok ~ okay > na schön | alles klar
nein > nichts da
nope = Pustekuchen
sorry > Verzeihung | nichts für ungut
omg > ach du liebe Güte | ach du grüne Neune
wtf > was zum Kuckuck
idk > ich hab keinen blassen Schimmer
lol > zum Schießen
tmi > so genau wollte ich's nicht wissen
afk > bin mal kurz weg
gg > gut gebrüllt, Löwe

# Ausrufe und Anreden
Digga ~ Digger ~ Diggah ~ Diga = Mensch Meier | alter Schwede
Bro ~ Bruh = Kumpel
bratan > Kumpel
brudi ~ brudda > Spezi
bestie > Busenfreund
babo > Häuptling
sheesh ~ shish = Donnerwetter | heiliger Strohsack
wallah ~ walla ~ wallahi > großes Ehrenwort
yallah ~ yalla ~ jalla > zack, zack
tschüsch ~ tschüüsch > na, na, na
was geht > na, wie isses
ehre > Hut ab
ehrenlos > eine Frechheit
no cap ~ nocap = ohne Flachs | ganz ohne Schmu
cap > Flunkerei
das crazy > ach, was du nicht sagst
nicht dein Ernst > ich glaub, mein Schwein pfeift
ich bin tot > ich lach mich kaputt | ich schmeiß mich weg
lass ihn kochen ~ lasst ihn kochen > lass den mal machen

# Menschen
Rizzler > Charmeur
GOAT > der Größte
MVP > das beste Pferd im Stall
Noob > blutiger Anfänger | Grünschnabel
Tryhard = Streber
Hater > Miesepeter
Simp > Pantoffelheld
NPC = Schlafmütze | Trantüte
Sigma ~ ein Sigma = ein toller Hecht ~ toller Hecht
ein Lauch > eine halbe Portion
Lauch = halbe Portion
Opfer > Flasche
Macker > Spezi
Yapper = Quasselstrippe
Ehrenmann = feiner Kerl
bussin = eine Wucht

# Dinge und Begriffe
Rizz = Schlag bei den Damen
Aura = das gewisse Etwas
Para = Moneten | Zaster | Knete | Kohle | Mäuse | Kies
Fit ~ Outfit = Kluft
Drip > schick in Schale
Swag > das gewisse Etwas
Flex > Angabe
Beef > Zoff
Tea > Tratsch
Tea spillen > aus dem Nähkästchen plaudern
Hype > Rummel
Vibe > Stimmung
Fake > Mogelpackung
Red Flag > Warnzeichen
Green Flag > gutes Omen
Side Eye > schiefer Blick
Glow-up ~ Glowup > Verjüngungskur
Ragebait > Aufreger
Peak > das Nonplusultra
Crashout > Wutausbruch
Rage > Tobsuchtsanfall
Brainrot > viereckige Augen
Skibidi > papperlapapp
Gucci > alles paletti
ein W > ein Volltreffer
ein L > eine Schlappe
Schere > geht auf meine Kappe
Situationship > nichts Halbes und nichts Ganzes
Touch grass > geh mal an die frische Luft
Sneaker = Treter
Kippe = Glimmstängel
Party = Sause
< Party = Schwof
Snitch = Petze

# Verben
slay = erste Sahne
safe = todsicher
cooked > erledigt | geliefert
chillen = die Beine hochlegen
chillt = legt die Beine hoch
chill > ruh dich aus
ghosten = sitzen lassen
geghostet ~ geghosted > sitzen gelassen
flexen > auf die Pauke hauen | angeben
flext > haut auf die Pauke | gibt an
haten > herziehen | meckern
hatet > zieht her | meckert
feiern > dufte finden
feier > find dufte
supporten > unter die Arme greifen
triggert > bringt auf die Palme
triggern > auf die Palme bringen
flasht > haut vom Hocker
yappen = quasseln
yappt = quasselt
grinden = pauken | büffeln
hustlen = malochen | schuften
skippen = schwänzen
dancen = schwofen
dippen = verduften | die Fliege machen
canceln > in die Wüste schicken
stalken > hinterherschnüffeln
gönn dir > lass es dir gut gehen
shippen > verkuppeln wollen

# Nur Boomer nach Jung: Redewendungen
< wild = ein dicker Hund
< bussin = eine Wucht
< slay = erste Sahne
< System crasht = Schwein pfeift
< alles safe = alles in Butter
< die Party ist peak = da steppt der Bär
< einen Blackout = Tomaten auf den Augen
< komplett delulu = nicht alle Tassen im Schrank
< einen Crush = Schmetterlinge im Bauch
< nicht mein Problem = das ist nicht mein Bier
< ich bin lost = ich verstehe nur Bahnhof ~ ich versteh nur Bahnhof
< Realtalk = Butter bei die Fische ~ Tacheles
< delulu = auf dem Holzweg
< safe = aus dem Schneider
< Lauch = halbe Portion
< Sigma = toller Hecht
< Action = Remmidemmi ~ Halligalli
< Quatsch = Kokolores ~ Mumpitz ~ Firlefanz
< Boomer = Spießer
< alt = Schnee von gestern ~ alter Käse
< basic = null acht fünfzehn
< juckt mich nicht = das ist mir Wurst
< jeder Random = Hinz und Kunz
< alles Gucci = alles paletti
< das ist der Punkt = da liegt der Hund begraben
< cringe sein = ins Fettnäpfchen treten
< spoilern = die Katze aus dem Sack lassen
< nerven = auf den Keks gehen
< kein Bock mehr = die Nase voll
< lucky = Schwein gehabt
< lost sein = den Faden verlieren
< verarschen = auf den Arm nehmen
< cappen = einen Bären aufbinden
< du schaffst das = Hals- und Beinbruch
< bleib stabil = halt die Ohren steif
< komm zum Punkt = red nicht um den heißen Brei
< Schiss kriegen = kalte Füße bekommen
< aufgeben = die Flinte ins Korn werfen
< verknallt = auf Wolke sieben
< ghosten = den Kopf in den Sand stecken
< verkacken = einen Bock schießen
< hyper sein = Hummeln im Hintern haben
< hängen lassen = im Regen stehen lassen ~ im Stich lassen
< supporten = unter die Arme greifen
< durch sein = auf dem Zahnfleisch gehen
< chillen = auf der faulen Haut liegen
< down sein = Trübsal blasen
< salty = eingeschnappt
< auf Rage = auf hundertachtzig
< träum weiter = das kannst du dir abschminken
< Tea spillen = aus dem Nähkästchen plaudern
< Noob sein = grün hinter den Ohren sein
< laggen = eine lange Leitung haben
< jetzt hab ich's gecheckt = der Groschen ist gefallen
< yallah = ab durch die Mitte
< premium = vom Feinsten
< broke sein = am Hungertuch nagen
`;
})(typeof window !== 'undefined' ? window : globalThis);
