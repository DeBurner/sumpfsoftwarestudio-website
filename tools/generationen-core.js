/* Übersetzungslogik ohne Oberfläche (window.GEN), auch in Node testbar. */
(function (root) {
  const WORT = /[\p{L}\p{N}']+|\*/gu;
  const norm = w => w.toLocaleLowerCase('de-DE').replace(/(\p{L})\1{2,}/gu, '$1$1');
  const muster = s => (s.match(WORT) || []).map(w => w === '*' ? '*' : norm(w));
  const ENDUNGEN = ['', 'e', 'er', 'es', 'en', 'em'];
  const beuge = (w, e) => !e ? w : w.endsWith('e') ? w + e.slice(1) : w + e;
  const teil = s => { const m = s.trim().match(/^(.*?)([+°]?)$/); return {w: m[1], art: m[2]}; };
  const seite = s => s.split('|').map(a => a.split('~').map(teil));

  /* dir: 'jb' (Jung nach Boomer) oder 'bj' */
  function regeln(text, dir) {
    const karte = new Map();
    const merke = (p, nach) => {
      const key = p.join(' ');
      if (!p.length) return;
      if (!karte.has(key)) karte.set(key, {p, nach: []});
      const r = karte.get(key);
      if (!r.nach.includes(nach)) r.nach.push(nach);
    };
    for (const roh of text.split('\n')) {
      let z = roh.trim();
      if (!z || z[0] === '#') continue;
      let nur = null;
      if (z.startsWith('< ')) { nur = 'bj'; z = z.slice(2); }
      const m = z.match(/^(.*?) ([=>]) (.*)$/);
      if (!m) throw new Error('Unlesbare Zeile: ' + roh);
      if (m[2] === '>') nur = 'jb';
      if (nur && nur !== dir) continue;
      const jung = seite(m[1]), boomer = seite(m[3]);
      const [von, nach] = dir === 'jb' ? [jung, boomer] : [boomer, jung];
      const ziele = nach.map(a => a[0]);
      for (const v of von.flat()) {
        for (const e of v.art === '+' ? ENDUNGEN : ['']) {
          /* Mit Endung kommen nur Eigenschaftswörter als Ziel in Frage */
          for (const z2 of ziele) {
            if (e && !z2.art) continue;
            merke(muster(beuge(v.w, e)), z2.art === '+' ? beuge(z2.w, e) : z2.w);
          }
        }
      }
    }
    const fest = r => r.p.filter(x => x !== '*').length;
    return [...karte.values()].sort((a, b) => fest(b) - fest(a));
  }

  /* Passt das Muster ab Wort i? Gibt das Ende und die Lücke zurück. Satzzeichen trennen. */
  function passt(p, t, i) {
    let j = i, luecke = null;
    const dicht = k => k === i || /^[\s\-,]*$/.test(t[k].davor) && (p.length > 3 || !t[k].davor.includes(','));
    for (let n = 0; n < p.length; n++) {
      if (p[n] === '*') {
        const start = j;
        while (j < t.length && j - start <= 5 && dicht(j) && t[j].n !== p[n + 1]) j++;
        luecke = [start, j];
        continue;
      }
      if (j >= t.length || !dicht(j) || t[j].n !== p[n]) return null;
      j++;
    }
    return {ende: j, luecke};
  }

  const zerlege = text => {
    const t = []; let pos = 0;
    for (const m of text.matchAll(/[\p{L}\p{N}']+/gu)) {
      t.push({w: m[0], n: norm(m[0]), davor: text.slice(pos, m.index)});
      pos = m.index + m[0].length;
    }
    return {t, rest: text.slice(pos)};
  };
  const gross = s => s.charAt(0).toLocaleUpperCase('de-DE') + s.slice(1);

  /* Gibt Textstücke zurück: {t: Text, neu: wurde ersetzt} */
  function uebersetze(text, rs, zufall = Math.random) {
    const {t, rest} = zerlege(text), teile = [];
    const add = (s, neu) => { if (s) teile.push({t: s, neu: !!neu}); };
    for (let i = 0; i < t.length;) {
      let r = null, hit = null;
      for (const x of rs) { hit = passt(x.p, t, i); if (hit) { r = x; break; } }
      add(t[i].davor);
      if (!r) { add(t[i].w); i++; continue; }
      let nach = r.nach[Math.floor(zufall() * r.nach.length)];
      if (hit.luecke) {
        const [a, b] = hit.luecke, mitte = t.slice(a, b).map((x, k) => (k ? x.davor : '') + x.w).join('');
        nach = nach.replace('*', mitte).replace(/ {2,}/g, ' ');
      }
      const satzanfang = i === 0 || /[.!?…]\s*["„“»]?$/.test(t[i].davor);
      if (satzanfang) nach = gross(nach);
      add(nach, true);
      i = hit.ende;
    }
    add(rest);
    return teile;
  }

  const EINSTIEG = {
    jb: ['Also wirklich:', 'Früher hieß das:', 'Hör mal:', 'Na, da schau her:', 'Ich sag mal so:'],
    bj: ['Digga,', 'Bro,', 'Okay, also:', 'Realtalk:', 'Kein Witz:']
  };
  const ANHANG = {
    jb: ['sag ich dir', 'mein lieber Scholli', 'jawoll', 'so was aber auch', 'wie man so schön sagt'],
    bj: ['no cap', 'Digga', 'safe', 'Bro', 'fr']
  };
  const VERSTAERKER = {jb: ['ja wohl', 'wirklich', 'wahrhaftig'], bj: ['lowkey', 'echt', 'literally']};
  const SCHON = /^(ja|echt|voll|wirklich|sehr|so|komplett|total|nicht|kein|keine|mega|lowkey|literally|ganz|wahrhaftig)$/i;
  /* Nach einem Einstieg mit Komma geht es klein weiter, aber nur bei Wörtern, die sicher keine Namen oder Hauptwörter sind */
  const KLEIN = /^(Das|Die|Der|Ein|Eine|Ich|Du|Er|Es|Wir|Ihr|Heute|Mein|Meine|Dein|Deine|Wie|Was|Da|Steh|Leg)(?![\p{L}])/u;

  /* Verkleidet die Übersetzung: Verstärker, Einstieg und Anhängsel. Gibt Textstücke zurück. */
  function verkleide(teile, dir, zufall = Math.random) {
    const out = teile.map(x => ({...x}));
    const alles = () => out.map(x => x.t).join('');
    if (!alles().trim()) return out;
    const wahl = liste => liste[Math.floor(zufall() * liste.length)];
    const neu = t => ({t, neu: false, extra: true});
    const frage = /\?\s*$/.test(alles());

    if (!frage && zufall() < 0.6) {
      for (let i = 0; i < out.length; i++) {
        if (!/(^|\s)(ist|sind|war|bin|bist)$/i.test(out[i].t)) continue;
        const danach = out.slice(i + 1).map(x => x.t).join('').trim().split(/[^\p{L}]+/u)[0];
        if (danach && !SCHON.test(danach)) out.splice(i + 1, 0, neu(' ' + wahl(VERSTAERKER[dir])));
        break;
      }
    }

    const art = zufall();
    let einstieg = art < 0.4 || art > 0.8 || frage;
    const anhang = !frage && (art >= 0.4 || !einstieg);
    if (/^\s*(Digga|Bro|Mensch|Alter|Kumpel|Also|Na,|Hör)/i.test(alles())) einstieg = false;
    if (einstieg) {
      const da = alles().toLowerCase();
      const e = wahl(EINSTIEG[dir].filter(x => !da.includes(x.replace(/[,:]$/, '').toLowerCase())));
      if (e.endsWith(',') && KLEIN.test(out[0].t)) out[0].t = out[0].t.charAt(0).toLowerCase() + out[0].t.slice(1);
      out.unshift(neu(e + ' '));
    }
    if (anhang || (!einstieg && !frage)) {
      const basis = alles().toLowerCase();
      const a = wahl(ANHANG[dir].filter(w => !basis.includes(w.toLowerCase())));
      const letzt = out[out.length - 1];
      const ende = (letzt.t.match(/[.!…]+\s*$/) || ['.'])[0].trim();
      letzt.t = letzt.t.replace(/[.!…]+\s*$/, '');
      out.push(neu(', ' + a + ende));
    }
    return out;
  }

  /* Wiederholbarer Zufall: gleicher Startwert, gleiche Auswahl (damit beim Tippen nichts springt) */
  function wuerfel(start) {
    let s = (start * 2654435761) >>> 0 || 1;
    return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  }

  root.GEN = {regeln, uebersetze, verkleide, wuerfel, norm};
})(typeof window !== 'undefined' ? window : globalThis);
