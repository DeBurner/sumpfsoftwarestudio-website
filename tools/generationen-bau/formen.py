"""Baut tools/generationen-formen.js aus zwei freien Datensätzen.

Formen:     de.danielnaber:german-pos-dict 1.2.4 (Maven Central), CC BY-SA 4.0, Grundlage Morphy.
            Entpackt mit morfologik.tools.DictDecompile (german.dict -> german.input).
Häufigkeit: wordfreq 3.1.1 (PyPI), Daten CC BY-SA 4.0. Datei wordfreq/data/large_de.msgpack.gz.

Aufruf: python3 formen.py german.input large_de.msgpack.gz ../generationen-formen.js
"""
import collections, gzip, json, os, sys
import msgpack

lexikon, haeufig, ziel = sys.argv[1:4]
ANZAHL = {'SUB': 8000, 'VER': 2500, 'ADJ': 2500}

freq = {}
with gzip.open(haeufig) as f:
    for i, woerter in enumerate(msgpack.load(f, raw=False)[1:]):   # Eimer i = 10^(-i/100)
        for w in woerter:
            freq[w] = 10 ** (-i / 100)

# Füllwörter zählen nicht für die Rangfolge ("ich" soll nicht das Hauptwort "Ich" nach oben spülen)
FUELL = set('''ich du er sie es wir ihr mich dich ihn uns euch mir dir ihm ihnen man
ein eine einer eines einem einen kein keine keinen mein meine meinen dein deine sein seine seinen unser
der die das den dem des wer was wie wo wann warum und oder aber denn weil wenn dass ob als
in an auf aus bei mit nach von vor zu um über unter für ohne gegen durch bis seit
nicht nein ja doch noch schon nur auch so da hier dort dann nun mal sehr'''.split())

formen = collections.defaultdict(lambda: collections.defaultdict(list))   # (Art, Grundwort) -> Merkmal -> Formen
for zeile in open(lexikon, encoding='utf-8'):
    grund, form, tags = zeile.rstrip('\n').split('_')
    t = tags.split(':')
    if t[0] in ANZAHL:
        formen[t[0], grund][tuple(t[1:])].append(form)
    elif t[0] in ('PRO', 'ART', 'PRP', 'KON', 'ADV'):
        FUELL.add(form.lower())

teilen = collections.Counter()      # wie viele Grundwörter beanspruchen dieselbe Schreibung
je_eintrag = {}
for k, m in formen.items():
    je_eintrag[k] = {f.lower() for l in m.values() for f in l}
    teilen.update(je_eintrag[k])
wert = {k: sum(freq.get(f, 0) / teilen[f] for f in fs if f not in FUELL) for k, fs in je_eintrag.items()}

def kurz(l, grund=''):
    """Bei mehreren Schreibungen: die Grundform, sonst die häufigste."""
    if not l:
        return ''
    return max(l, key=lambda f: (f == grund, f[:1] == grund[:1], freq.get(f.lower(), 0), len(f)))

def eins(m, *will, ohne=(), grund=''):
    l = [f for t, fs in m.items() if all(w in t for w in will) and not any(o in t for o in ohne) for f in fs]
    return kurz(l, grund)

def hauptwort(grund, m):
    g = [x for x in ('MAS', 'FEM', 'NEU') for t in m if x in t and 'SIN' in t]
    geschlecht = max(set(g), key=g.count)[0].lower() if g else 'p'
    reihe = [eins(m, k, z, grund=grund) for z in ('SIN', 'PLU') for k in ('NOM', 'GEN', 'DAT', 'AKK')]
    return geschlecht, reihe

def zeitwort(grund, m):
    reihe = [eins(m, p, z, zeit, grund=grund) for zeit in ('PRÄ', 'PRT') for p, z in (('1', 'SIN'), ('2', 'SIN'), ('3', 'SIN'), ('1', 'PLU'), ('2', 'PLU'))]
    reihe += [eins(m, 'IMP', 'SIN'), eins(m, 'IMP', 'PLU'), eins(m, 'PA2'), eins(m, 'EIZ')]
    for i in (0, 5):   # 1. Person: lieber "besuche" als "besuch"
        if reihe[i] + 'e' in [f for fs in m.values() for f in fs]:
            reihe[i] += 'e'
    reihe = [f.lower() for f in reihe]
    alle = {f.lower() for fs in m.values() for f in fs}
    if reihe[10].endswith('e') and reihe[10][:-1].lower() in alle:   # "räum" statt "räume"
        reihe[10] = reihe[10][:-1]
    eiz = reihe[-1]
    vorsilbe = 0
    for i in range(2, len(eiz) - 3):
        if eiz[i:i + 2] == 'zu' and eiz[:i] + eiz[i + 2:] == grund:
            vorsilbe = i
            break
    return str(vorsilbe), reihe

def eigenschaft(grund, m):
    # Stämme ohne Endung: Grundstufe, Komparativ, Höchststufe
    komp = eins(m, 'KOM', 'SOL', 'NOM', 'SIN', 'FEM')
    sup = eins(m, 'SUP', 'SOL', 'NOM', 'SIN', 'FEM')
    gru = eins(m, 'GRU', 'SOL', 'NOM', 'SIN', 'FEM')
    return '', [gru[:-1] if gru else '', komp[:-1] if komp else '', sup[:-1] if sup else '']

BAU = {'SUB': hauptwort, 'VER': zeitwort, 'ADJ': eigenschaft}
muster, nummer, daten = [], {}, {}
for art, n in ANZAHL.items():
    top = sorted((k for k in formen if k[0] == art and wert[k] > 0), key=lambda k: -wert[k])[:n]
    zeilen = []
    for _, grund in top:   # häufigste zuerst
        kenn, reihe = BAU[art](grund, formen[art, grund])
        if not any(reihe):
            continue
        stamm = os.path.commonprefix([grund] + [f for f in reihe if f])
        schluessel = ','.join(f[len(stamm):] if f else '-' for f in reihe)
        if schluessel not in nummer:
            nummer[schluessel] = len(muster)
            muster.append(schluessel)
        zeilen.append(f'{stamm}|{grund[len(stamm):]}|{kenn}|{nummer[schluessel]}')
    daten[art] = '\n'.join(zeilen)
    print(art, len(zeilen), file=sys.stderr)

js = f'''/* Erzeugt von generationen-bau/formen.py. Nicht von Hand ändern.
   Formen: german-pos-dict 1.2.4 (LanguageTool, Grundlage Morphy). Häufigkeit: wordfreq 3.1.1.
   Diese Datei steht unter CC BY-SA 4.0: https://creativecommons.org/licenses/by-sa/4.0/deed.de */
(function (root) {{
  const M = {json.dumps(muster, ensure_ascii=False, separators=(",", ":"))};
  const D = {json.dumps(daten, ensure_ascii=False, separators=(",", ":"))};
  const karte = art => new Map(D[art].split('\\n').map(z => {{
    const [stamm, rest, kenn, nr] = z.split('|');
    return [stamm + rest, {{kenn, formen: M[+nr].split(',').map(e => e === '-' ? '' : stamm + e)}}];
  }}));
  root.FORMEN = {{
    nomen: karte('SUB'),      /* kenn m/f/n/p; Formen: Einzahl nom gen dat akk, Mehrzahl nom gen dat akk */
    verben: karte('VER'),     /* kenn Länge der Vorsilbe; Formen: Gegenwart ich du er wir ihr, Vergangenheit ebenso, Befehl Einz./Mehrz., Partizip, zu-Form */
    adjektive: karte('ADJ')   /* Stämme: Grundstufe, Komparativ, Höchststufe */
  }};
}})(typeof window !== 'undefined' ? window : globalThis);
'''
open(ziel, 'w', encoding='utf-8').write(js)
