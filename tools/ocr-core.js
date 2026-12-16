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

  const api = {tidy, stats, words, confidence, searchablePdf, encodable};
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.OCR = api;
})(typeof window !== 'undefined' ? window : globalThis);
