/* PDF bearbeiten ohne Oberfläche: Einträge (Text, Strich, Markierung, Form, Bild) in eine PDF schreiben.
   Koordinaten der Einträge: Punkte aus Sicht des Betrachters, Ursprung oben links, y nach unten.
   Das gilt auch für gedrehte Seiten, der Kern rechnet auf die echten Seitenkoordinaten um. */
(function (root) {
  'use strict';
  function lib() { return root.PDFLib || require('./lib/pdf-lib.min.js'); }
  var FONTS = {sans: ['Helvetica', 'HelveticaBold'], serif: ['TimesRoman', 'TimesRomanBold'], mono: ['Courier', 'CourierBold']};
  var ASC = 0.8, LEAD = 1.2;                         /* Grundlinie und Zeilenabstand relativ zur Schriftgröße */

  function hex(c) { var m = /^#?([0-9a-f]{6})$/i.exec(c || ''), n = m ? parseInt(m[1], 16) : 0; return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; }
  function vis(pg) {
    var W = pg.getWidth(), H = pg.getHeight(), r = ((pg.getRotation().angle % 360) + 360) % 360, sw = r % 180 !== 0;
    return {W: W, H: H, r: r, Wv: sw ? H : W, Hv: sw ? W : H};
  }
  /* Punkt (x rechts, y unten, Betrachtersicht) -> Punkt auf der echten Seite */
  function nat(v, x, y) {
    var Y = v.Hv - y;
    if (v.r === 0) return {x: x, y: Y};
    if (v.r === 90) return {x: v.W - Y, y: x};
    if (v.r === 180) return {x: v.W - x, y: v.H - Y};
    return {x: Y, y: v.H - x};
  }
  function textLines(a) { return String(a.text == null ? '' : a.text).split(/\r?\n/); }

  /* Prüft vorab, ob alle Zeichen der Texte in der gewählten Schrift darstellbar sind. Gibt eine Meldung oder null. */
  async function checkText(annots) {
    var PL = lib(), doc = await PL.PDFDocument.create(), cache = {}, bad = null;
    for (var i = 0; i < annots.length && !bad; i++) {
      var a = annots[i]; if (a.t !== 'text') continue;
      var key = (FONTS[a.font] || FONTS.sans)[a.bold ? 1 : 0];
      var f = cache[key] || (cache[key] = await doc.embedFont(PL.StandardFonts[key]));
      for (var ch of textLines(a).join('')) { try { f.encodeText(ch); } catch (e) { bad = ch; break; } }
    }
    return bad ? 'Das Zeichen „' + bad + '“ lässt sich in dieser Schrift nicht speichern. Nimm Buchstaben, Ziffern und übliche Satzzeichen.' : null;
  }

  async function apply(doc, annots, o) {
    var PL = lib(), rgb = PL.rgb, deg = PL.degrees, fonts = {}, pages = doc.getPages(), flat = (o && o.flat) || {};
    /* Seiten mit Schwärzung werden durch ein Bild ersetzt, damit der Text darunter wirklich weg ist */
    for (var k in flat) {
      var ix = +k, f0 = flat[k], img0 = await doc.embedJpg(f0.bytes);
      doc.removePage(ix); var np = doc.insertPage(ix, [f0.w, f0.h]); np.drawImage(img0, {x: 0, y: 0, width: f0.w, height: f0.h});
    }
    pages = doc.getPages();
    async function font(a) {
      var key = (FONTS[a.font] || FONTS.sans)[a.bold ? 1 : 0];
      return fonts[key] || (fonts[key] = await doc.embedFont(PL.StandardFonts[key]));
    }
    for (var i = 0; i < annots.length; i++) {
      var a = annots[i], pg = pages[a.p]; if (!pg || a.t === 'redact') continue;
      var v = vis(pg), col = rgb.apply(null, hex(a.color));
      if (a.t === 'text') {
        var f = await font(a), size = Math.min(144, Math.max(4, +a.size || 14));
        textLines(a).forEach(function (ln, li) {
          if (!ln) return;
          var p = nat(v, a.x, a.y + size * ASC + li * size * LEAD);
          pg.drawText(ln, {x: p.x, y: p.y, size: size, font: f, color: col, rotate: deg(v.r)});
        });
      } else if (a.t === 'ink') {
        var pts = a.pts || [], w = Math.max(0.5, +a.w || 2), cap = PL.LineCapStyle.Round;
        if (pts.length === 1) { var q = nat(v, pts[0][0], pts[0][1]); pg.drawCircle({x: q.x, y: q.y, size: w / 2, color: col}); }
        for (var j = 1; j < pts.length; j++) {
          var s = nat(v, pts[j - 1][0], pts[j - 1][1]), e = nat(v, pts[j][0], pts[j][1]);
          pg.drawLine({start: s, end: e, thickness: w, color: col, lineCap: cap});
        }
      } else if (a.t === 'hl' || a.t === 'rect') {
        var bl = nat(v, a.x, a.y + a.h), opt = {x: bl.x, y: bl.y, width: a.w, height: a.h, rotate: deg(v.r)};
        if (a.t === 'hl') { opt.color = col; opt.opacity = Math.min(1, Math.max(0.05, a.alpha == null ? 0.35 : a.alpha)); }
        else { opt.borderColor = col; opt.borderWidth = Math.max(0.5, +a.w2 || 2); }
        pg.drawRectangle(opt);
      } else if (a.t === 'line') {
        var th = Math.max(0.5, +a.w2 || 2), s2 = nat(v, a.x1, a.y1), e2 = nat(v, a.x2, a.y2), cap2 = PL.LineCapStyle.Round;
        pg.drawLine({start: s2, end: e2, thickness: th, color: col, lineCap: cap2});
        if (a.arrow) {
          var ang = Math.atan2(a.y2 - a.y1, a.x2 - a.x1), L = Math.max(8, th * 4);
          [0.45, -0.45].forEach(function (d) {
            var hx = a.x2 - L * Math.cos(ang - d), hy = a.y2 - L * Math.sin(ang - d);
            pg.drawLine({start: nat(v, hx, hy), end: e2, thickness: th, color: col, lineCap: cap2});
          });
        }
      } else if (a.t === 'img') {
        var im = await doc.embedPng(a.png), b2 = nat(v, a.x, a.y + a.h);
        pg.drawImage(im, {x: b2.x, y: b2.y, width: a.w, height: a.h, rotate: deg(v.r)});
      }
    }
  }

  /* Formularfelder lesen: [{name, type: text|check|choice, value, options}] */
  async function listFields(bytes) {
    var PL = lib(), doc = await PL.PDFDocument.load(bytes), out = [];
    try {
      doc.getForm().getFields().forEach(function (f) {
        var name = f.getName();
        if (f instanceof PL.PDFTextField) out.push({name: name, type: 'text', value: f.getText() || '', multi: !!f.isMultiline()});
        else if (f instanceof PL.PDFCheckBox) out.push({name: name, type: 'check', value: f.isChecked()});
        else if (f instanceof PL.PDFDropdown) out.push({name: name, type: 'choice', value: (f.getSelected()[0]) || '', options: f.getOptions()});
        else if (f instanceof PL.PDFRadioGroup) out.push({name: name, type: 'choice', value: f.getSelected() || '', options: f.getOptions()});
      });
    } catch (e) {}
    return out;
  }
  function fillFields(doc, values) {
    var form = doc.getForm(), n = 0;
    Object.keys(values || {}).forEach(function (name) {
      var v = values[name], f;
      try { f = form.getField(name); } catch (e) { return; }
      var PL = lib();
      try {
        if (f instanceof PL.PDFTextField) f.setText(String(v)); else if (f instanceof PL.PDFCheckBox) { if (v) f.check(); else f.uncheck(); }
        else if ((f instanceof PL.PDFDropdown || f instanceof PL.PDFRadioGroup) && v !== '') f.select(String(v));
        n++;
      } catch (e) {}
    });
    return n;
  }

  /* Kompletter Ablauf: Bytes rein, Bytes raus. o: {flat, fields} */
  async function save(bytes, annots, o) {
    var PL = lib(), doc = await PL.PDFDocument.load(bytes);
    if (o && o.fields) fillFields(doc, o.fields);
    await apply(doc, annots || [], o);
    return doc.save();
  }

  var API = {apply: apply, save: save, checkText: checkText, listFields: listFields, fillFields: fillFields, nat: nat, vis: vis, ASC: ASC, LEAD: LEAD, FONTS: FONTS};
  root.PDFEDIT = API;
  if (typeof module !== 'undefined') module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
