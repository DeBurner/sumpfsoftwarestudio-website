/* Übersetzungslogik ohne Oberfläche (window.GEN), auch in Node testbar. */
(function (root) {
  const WORT = /[\p{L}\p{N}']+|\*/gu;
  const norm = w => w.toLocaleLowerCase('de-DE').replace(/(\p{L})\1{2,}/gu, '$1$1');
  const muster = s => (s.match(WORT) || []).map(w => w === '*' ? '*' : norm(w));

  /* dir: 'jb' (Jung nach Boomer) oder 'bj' */
  function regeln(text, dir) {
    const out = [], gesehen = new Set();
    for (const roh of text.split('\n')) {
      let z = roh.trim();
      if (!z || z[0] === '#') continue;
      let nur = null;
      if (z.startsWith('< ')) { nur = 'bj'; z = z.slice(2); }
      const m = z.match(/^(.*?) ([=>]) (.*)$/);
      if (!m) throw new Error('Unlesbare Zeile: ' + roh);
      if (m[2] === '>') nur = 'jb';
      if (nur && nur !== dir) continue;
      /* Zeilen mit "<" stehen andersherum: boomer = jung */
      const [links, rechts] = [m[1], m[3]].map(s => s.split('|').map(x => x.trim()));
      const [jung, boomer] = nur === 'bj' && roh.trim()[0] === '<' ? [rechts, links] : [links, rechts];
      const [von, nach] = dir === 'jb' ? [jung, boomer] : [boomer, jung];
      for (const v of von) {
        const p = muster(v), key = p.join(' ');
        if (p.length && !gesehen.has(key)) { gesehen.add(key); out.push({p, nach: nach[0]}); }
      }
    }
    const fest = r => r.p.filter(x => x !== '*').length;
    return out.sort((a, b) => fest(b) - fest(a));
  }

  /* Passt das Muster ab Wort i? Gibt das Ende und die Lücke zurück. Satzzeichen trennen. */
  function passt(p, t, i) {
    let j = i, luecke = null;
    const dicht = k => k === i || /^[\s\-]*$/.test(t[k].davor);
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

  /* Gibt Textstücke zurück: {t: Text, neu: wurde ersetzt} */
  function uebersetze(text, rs) {
    const t = []; let pos = 0;
    for (const m of text.matchAll(/[\p{L}\p{N}']+/gu)) {
      t.push({w: m[0], n: norm(m[0]), davor: text.slice(pos, m.index)});
      pos = m.index + m[0].length;
    }
    const rest = text.slice(pos), teile = [];
    const add = (s, neu) => { if (s) teile.push({t: s, neu: !!neu}); };
    for (let i = 0; i < t.length;) {
      let r = null, hit = null;
      for (const x of rs) { hit = passt(x.p, t, i); if (hit) { r = x; break; } }
      add(t[i].davor);
      if (!r) { add(t[i].w); i++; continue; }
      let nach = r.nach;
      if (hit.luecke) {
        const [a, b] = hit.luecke, mitte = t.slice(a, b).map((x, k) => (k ? x.davor : '') + x.w).join('');
        nach = nach.replace('*', mitte).replace(/ {2,}/g, ' ');
      }
      const satzanfang = i === 0 || /[.!?…]\s*["„“»]?$/.test(t[i].davor);
      if (satzanfang && /^\p{Lu}/u.test(t[i].w)) nach = nach[0].toLocaleUpperCase('de-DE') + nach.slice(1);
      add(nach, true);
      i = hit.ende;
    }
    add(rest);
    return teile;
  }

  const WUERZE = {
    jb: ['sag ich dir!', 'mein lieber Scholli!', 'jawoll!', 'so was aber auch!', 'wie man so schön sagt.'],
    bj: ['no cap.', 'Digga.', 'safe.', 'Bro.', 'fr.']
  };
  /* Hängt ein zufälliges Anhängsel an den letzten Satz. */
  function wuerze(s, dir, zufall = Math.random) {
    const basis = s.trim().replace(/[.!]+$/, '');
    if (!basis || basis.endsWith('?')) return '';
    const liste = WUERZE[dir].filter(w => !basis.toLowerCase().includes(w.slice(0, -1).toLowerCase()));
    return ', ' + liste[Math.floor(zufall() * liste.length)];
  }

  root.GEN = {regeln, uebersetze, wuerze, norm};
})(typeof window !== 'undefined' ? window : globalThis);
