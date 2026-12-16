/* Text aus Bild: Rechenkern ohne Oberfläche. Nachbearbeitung des erkannten Textes und Bau einer durchsuchbaren PDF.
   Läuft im Browser (window.OCR) und in Node (module.exports). */
(function (root) {
  'use strict';
  const MAXLEN = 5e6;

  /* Aufräumen: Silbentrennung am Zeilenende auflösen, Zeilenumbrüche im Absatz zu Leerzeichen */
  function tidy(text, o) {
    o = o || {}; let t = String(text == null ? '' : text).slice(0, MAXLEN).replace(/\r\n?/g, '\n');
    if (o.dehyphen) t = t.replace(/(\p{L})[-­]\n(\p{Ll})/gu, '$1$2');
    if (o.join) t = t.split(/\n{2,}/).map(p => p.replace(/\s*\n\s*/g, ' ').trim()).filter(Boolean).join('\n\n');
    if (o.trim !== false) t = t.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
    return t;
  }
  function stats(text) {
    const t = String(text || '').trim();
    return {chars: t.length, words: t ? (t.match(/\S+/g) || []).length : 0, lines: t ? t.split('\n').length : 0};
  }

  /* Wörter mit Position aus dem Ergebnis von Tesseract holen (blocks > paragraphs > lines > words) */
  function words(data) {
    const out = [];
    ((data && data.blocks) || []).forEach(b => (b.paragraphs || []).forEach(p => (p.lines || []).forEach(l => (l.words || []).forEach(w => {
      if (w && w.text && w.bbox && w.text.trim()) out.push({text: w.text, x0: w.bbox.x0, y0: w.bbox.y0, x1: w.bbox.x1, y1: w.bbox.y1, conf: w.confidence}); }))));
    return out;
  }
  /* mittlere Sicherheit (0 bis 100) */
  function confidence(ws) { return ws.length ? Math.round(ws.reduce((a, w) => a + (w.conf || 0), 0) / ws.length) : 0; }

  /* Zeichen, die die PDF-Schrift Helvetica nicht kann, fallen weg */
  function encodable(font, s) {
    let out = '';
    for (const ch of s) { try { font.encodeText(ch); out += ch; } catch (e) { /* Zeichen weglassen */ } }
    return out;
  }

  /* pages: [{img: Uint8Array (JPEG), wpx, hpx, words: [...]}], dpi: Auflösung der Bilder.
     Ergebnis: PDF-Bytes mit Seitenbild und unsichtbarem Text darüber. */
  async function searchablePdf(PL, pages, dpi) {
    const doc = await PL.PDFDocument.create(), font = await doc.embedFont(PL.StandardFonts.Helvetica), k = 72 / (dpi || 200);
    for (const p of pages) {
      const W = p.wpx * k, H = p.hpx * k, pg = doc.addPage([W, H]), im = await doc.embedJpg(p.img);
      pg.drawImage(im, {x: 0, y: 0, width: W, height: H});
      (p.words || []).forEach(w => {
        const s = encodable(font, w.text); if (!s) return;
        const bw = (w.x1 - w.x0) * k, bh = (w.y1 - w.y0) * k; let size = Math.max(2, bh * 0.85);
        const tw = font.widthOfTextAtSize(s, size); if (tw > bw && bw > 0) size = Math.max(2, size * bw / tw);
        pg.drawText(s, {x: w.x0 * k, y: H - w.y1 * k + bh * 0.2, size, font, opacity: 0});
      });
    }
    doc.setCreator('Sumpfsoftwarestudio, Text aus Bild'); doc.setProducer('pdf-lib');
    return doc.save();
  }

  /* Sprechblasen finden (Comics): helle, fast farblose Flächen, die rundum geschlossen sind und innen viele kleine
     dunkle Flecken (Buchstaben) enthalten. img: {data, width, height} (RGBA, am besten schon aufgehellt).
     Ergebnis: [{x, y, w, h, mask}] in Pixeln von img, mask = Uint8Array(w*h) mit 1 = innerhalb der Blase. */
  function bubbles(img, o) {
    o = o || {}; const {width: W, height: H, data: d} = img, N = W * H;
    const v = new Uint8Array(N), lite = new Uint8Array(N);
    const hist = new Uint32Array(256);
    for (let j = 0, i = 0; j < N; j++, i += 4) { const r = d[i], g = d[i + 1], b = d[i + 2], mx = Math.max(r, g, b), mn = Math.min(r, g, b); v[j] = mx; if (mx - mn < 28) hist[mx]++; }
    let tot = 0; for (let k = 0; k < 256; k++) tot += hist[k];
    let c = 0, p90 = 255; for (let k = 0; k < 256; k++) { c += hist[k]; if (c >= tot * 0.9) { p90 = k; break; } }
    const T = Math.max(150, p90 - 30);
    for (let j = 0, i = 0; j < N; j++, i += 4) { const mx = v[j], mn = Math.min(d[i], d[i + 1], d[i + 2]); lite[j] = mx >= T && mx - mn < 34 ? 1 : 0; }
    /* zusammenhängende helle Flächen */
    const lab = new Int32Array(N).fill(-1), comps = [], st = new Int32Array(N);
    for (let j0 = 0; j0 < N; j0++) {
      if (!lite[j0] || lab[j0] >= 0) continue;
      const id = comps.length; let sp = 0, n = 0, x0 = W, y0 = H, x1 = 0, y1 = 0, edge = 0; st[sp++] = j0; lab[j0] = id;
      while (sp) { const j = st[--sp], x = j % W, y = (j - x) / W; n++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (x === 0 || y === 0 || x === W - 1 || y === H - 1) edge++;
        if (x > 0 && lite[j - 1] && lab[j - 1] < 0) { lab[j - 1] = id; st[sp++] = j - 1; } if (x < W - 1 && lite[j + 1] && lab[j + 1] < 0) { lab[j + 1] = id; st[sp++] = j + 1; }
        if (y > 0 && lite[j - W] && lab[j - W] < 0) { lab[j - W] = id; st[sp++] = j - W; } if (y < H - 1 && lite[j + W] && lab[j + W] < 0) { lab[j + W] = id; st[sp++] = j + W; } }
      comps.push({id, n, x0, y0, x1, y1, edge});
    }
    const out = [], minA = N * (o.minArea || 0.002), maxA = N * (o.maxArea || 0.3);
    for (const cp of comps) {
      if (cp.n < minA || cp.n > maxA) continue;
      const w = cp.x1 - cp.x0 + 1, h = cp.y1 - cp.y0 + 1; if (w < 20 || h < 12 || w / h > 8 || h / w > 6) continue;
      /* Innenseite: alles im Rahmen, was nicht von außen erreichbar ist */
      const m = new Uint8Array(w * h), outside = new Uint8Array(w * h); let sp = 0;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (lab[(y + cp.y0) * W + x + cp.x0] === cp.id) m[y * w + x] = 1;
      const push = k => { if (!m[k] && !outside[k]) { outside[k] = 1; st[sp++] = k; } };
      for (let x = 0; x < w; x++) { push(x); push((h - 1) * w + x); } for (let y = 0; y < h; y++) { push(y * w); push(y * w + w - 1); }
      while (sp) { const k = st[--sp], x = k % w, y = (k - x) / w; if (x > 0) push(k - 1); if (x < w - 1) push(k + 1); if (y > 0) push(k - w); if (y < h - 1) push(k + w); }
      let inside = 0, holes = 0; for (let k = 0; k < w * h; k++) if (!outside[k]) { inside++; if (!m[k]) holes++; }
      const fill = inside / (w * h), hr = holes / inside;
      if (fill < 0.45 || hr < 0.02 || hr > 0.45) continue;
      /* Löcher zählen: Buchstaben sind viele kleine Flecken */
      const seen = new Uint8Array(w * h); let blobs = 0, small = 0;
      for (let k0 = 0; k0 < w * h; k0++) {
        if (outside[k0] || m[k0] || seen[k0]) continue; let n = 0; sp = 0; st[sp++] = k0; seen[k0] = 1;
        while (sp) { const k = st[--sp], x = k % w, y = (k - x) / w; n++;
          const nb = [x > 0 ? k - 1 : -1, x < w - 1 ? k + 1 : -1, y > 0 ? k - w : -1, y < h - 1 ? k + w : -1];
          for (const q of nb) if (q >= 0 && !outside[q] && !m[q] && !seen[q]) { seen[q] = 1; st[sp++] = q; } }
        blobs++; if (n < inside * 0.02) small++;
      }
      if (small < (o.minLetters || 10) || small < blobs * 0.6) continue;
      const mask = new Uint8Array(w * h); for (let k = 0; k < w * h; k++) mask[k] = outside[k] ? 0 : 1;
      out.push({x: cp.x0, y: cp.y0, w, h, mask, letters: small});
    }
    return order(out);
  }
  /* Lesereihenfolge: von oben nach unten in Bändern, darin von links nach rechts */
  function order(bs) {
    const left = bs.slice().sort((a, b) => a.y - b.y), rows = [];
    for (const b of left) { const r = rows.find(r => b.y < r.bottom - Math.min(r.h, b.h) * 0.5); if (r) { r.items.push(b); r.bottom = Math.max(r.bottom, b.y + b.h); } else rows.push({items: [b], bottom: b.y + b.h, h: b.h}); }
    return rows.flatMap(r => r.items.sort((a, b) => a.x - b.x));
  }
  /* Text einer Blase: Zeilen zu einem Satz, Trennstriche am Zeilenende bleiben (Ananas-Lieferungen) */
  function bubbleText(t) {
    return String(t || '').replace(/\r/g, '').split('\n').map(l => l.split(/\s+/).filter(z => !/^[|/\\()[\]{}_~=<>»«'"`.,:;-]+$/.test(z) || /^(\.\.\.|…)$/.test(z)).join(' ').trim()).filter(Boolean).reduce((a, l) => !a ? l : /\p{L}[-­]$/u.test(a) ? a + l : a + ' ' + l, '').replace(/\.\.[-–]/g, '...');
  }

  /* Schräglage schätzen (Grad): Bei der richtigen Drehung liegen die dunklen Punkte in scharfen Zeilen,
     die Zeilensummen schwanken also am stärksten. pts: [[x, y], ...] dunkler Punkte. */
  function skew(pts, h, max, step) {
    max = max || 10; step = step || 0.5; let best = 0, bv = -1;
    for (let a = -max; a <= max + 1e-9; a += step) {
      const t = Math.tan(a * Math.PI / 180), rows = new Float32Array(h * 2 + 4);
      for (const [x, y] of pts) { const yy = Math.round(y - x * t) + h; if (yy >= 0 && yy < rows.length) rows[yy]++; }
      let v = 0; for (let i = 0; i < rows.length; i++) v += rows[i] * rows[i];
      if (v > bv * 1.0001) { bv = v; best = a; }
    }
    return best;
  }

  const api = {tidy, stats, words, confidence, searchablePdf, encodable, bubbles, bubbleText, skew};
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.OCR = api;
})(typeof window !== 'undefined' ? window : globalThis);
