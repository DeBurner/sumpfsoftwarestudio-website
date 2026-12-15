/* HEIC: Aufnahmedaten (EXIF) lesen, bereinigen und in ein JPEG einsetzen. Ohne Oberfläche, ohne Netz. */
(function (root) {
  'use strict';
  var u32 = function (b, o) { return ((b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]) >>> 0; };
  var u16 = function (b, o) { return (b[o] << 8) | b[o + 1]; };
  var uN = function (b, o, n) { var v = 0; for (var i = 0; i < n; i++) v = v * 256 + b[o + i]; return v; };
  var str = function (b, o, n) { var s = ''; for (var i = 0; i < n; i++) s += String.fromCharCode(b[o + i]); return s; };

  function boxes(b, start, end) {
    var out = [], p = start;
    while (p + 8 <= end) {
      var size = u32(b, p), type = str(b, p + 4, 4), hdr = 8;
      if (size === 1) { size = uN(b, p + 8, 8); hdr = 16; } else if (size === 0) size = end - p;
      if (size < hdr || p + size > end) break;
      out.push({type: type, start: p + hdr, end: p + size}); p += size;
    }
    return out;
  }
  /* Ist es eine HEIF-Datei (ftyp mit heic, heix, mif1 ...)? */
  function isHeif(b) {
    if (b.length < 16 || str(b, 4, 4) !== 'ftyp') return false;
    var brands = [str(b, 8, 4)], size = Math.min(u32(b, 0), b.length);
    for (var p = 16; p + 4 <= size; p += 4) brands.push(str(b, p, 4));
    return brands.some(function (x) { return /^(heic|heix|hevc|hevx|heim|heis|mif1|msf1|avif)$/.test(x); });
  }
  /* Liefert die TIFF-Daten des EXIF-Blocks (Uint8Array) oder null */
  function extractExif(b) {
    var meta = boxes(b, 0, b.length).filter(function (x) { return x.type === 'meta'; })[0]; if (!meta) return null;
    var kids = boxes(b, meta.start + 4, meta.end), exifId = -1, iloc = null;
    kids.forEach(function (k) {
      if (k.type === 'iinf') {
        var v = b[k.start], p = k.start + 4 + (v === 0 ? 2 : 4);
        boxes(b, p, k.end).forEach(function (inf) {
          if (inf.type !== 'infe') return; var ver = b[inf.start], q = inf.start + 4;
          if (ver >= 2) { var id; if (ver === 2) { id = u16(b, q); q += 2; } else { id = u32(b, q); q += 4; } q += 2; if (str(b, q, 4) === 'Exif') exifId = id; }
        });
      } else if (k.type === 'iloc') iloc = k;
    });
    if (exifId < 0 || !iloc) return null;
    var ver = b[iloc.start], p = iloc.start + 4, os = b[p] >> 4, ls = b[p] & 15, bs = b[p + 1] >> 4, ix = ver > 0 ? (b[p + 1] & 15) : 0; p += 2;
    var count; if (ver < 2) { count = u16(b, p); p += 2; } else { count = u32(b, p); p += 4; }
    for (var i = 0; i < count; i++) {
      var id; if (ver < 2) { id = u16(b, p); p += 2; } else { id = u32(b, p); p += 4; }
      var cm = 0; if (ver > 0) { cm = u16(b, p) & 15; p += 2; }
      p += 2; var base = uN(b, p, bs); p += bs; var ec = u16(b, p); p += 2;
      for (var j = 0; j < ec; j++) {
        if (ver > 0 && ix > 0) p += ix;
        var off = uN(b, p, os); p += os; var len = uN(b, p, ls); p += ls;
        if (id === exifId && cm === 0 && len > 8) {
          var s = base + off; if (s + len > b.length) return null;
          var skip = u32(b, s), t = s + 4 + skip; if (t + 8 > s + len) return null;
          return b.slice(t, s + len);
        }
      }
    }
    return null;
  }

  /* Hilfen für die TIFF-Struktur des EXIF-Blocks (wird kopiert, Original bleibt unverändert) */
  function reader(t) {
    var le = t[0] === 0x49 && t[1] === 0x49; if (!le && !(t[0] === 0x4d && t[1] === 0x4d)) return null;
    var r16 = function (o) { return le ? t[o] | (t[o + 1] << 8) : (t[o] << 8) | t[o + 1]; };
    var r32 = function (o) { return le ? ((t[o + 3] << 24) | (t[o + 2] << 16) | (t[o + 1] << 8) | t[o]) >>> 0 : u32(t, o); };
    var w16 = function (o, v) { if (le) { t[o] = v & 255; t[o + 1] = v >> 8; } else { t[o] = v >> 8; t[o + 1] = v & 255; } };
    if (r16(2) !== 42) return null;
    return {r16: r16, r32: r32, w16: w16, ifd0: r32(4)};
  }
  var TSIZE = {1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 7: 1, 9: 4, 10: 8};
  function entries(t, R, ifd) {
    var out = [];
    if (ifd + 2 > t.length) return out; var n = R.r16(ifd);
    for (var i = 0; i < n && ifd + 2 + i * 12 + 12 <= t.length; i++) { var o = ifd + 2 + i * 12; out.push({o: o, tag: R.r16(o), type: R.r16(o + 2), count: R.r32(o + 4), val: o + 8}); }
    return out;
  }
  /* Orientierung auf 1 setzen (die Pixel sind schon richtig gedreht) und, je nach Wunsch, Ortsdaten löschen */
  function prepareExif(tiff, dropGps) {
    var t = new Uint8Array(tiff), R = reader(t); if (!R) return null;
    entries(t, R, R.ifd0).forEach(function (e) {
      if (e.tag === 0x0112 && e.type === 3) R.w16(e.val, 1);
      if (e.tag === 0x8825 && dropGps) {
        var g = R.r32(e.val);
        entries(t, R, g).forEach(function (ge) {
          var size = (TSIZE[ge.type] || 1) * ge.count;
          if (size > 4) { var d = R.r32(ge.val); for (var k = 0; k < size && d + k < t.length; k++) t[d + k] = 0; }
        });
        var n = R.r16(g), end = Math.min(t.length, g + 2 + n * 12 + 4);
        for (var k = g; k < end; k++) t[k] = 0;
        R.w16(e.o, 0xFFFF); R.w16(e.o + 2, 1);
        for (var q = 0; q < 4; q++) t[e.val + q] = 0;
      }
    });
    return t;
  }
  function hasGps(tiff) {
    var t = new Uint8Array(tiff), R = reader(t); if (!R) return false;
    return entries(t, R, R.ifd0).some(function (e) { return e.tag === 0x8825; });
  }
  /* JPEG-Bytes mit EXIF-Block (APP1) direkt nach dem Dateianfang. Gibt null zurück, wenn der Block zu groß ist. */
  function injectExif(jpeg, tiff) {
    if (jpeg[0] !== 0xFF || jpeg[1] !== 0xD8) return null;
    var len = 2 + 6 + tiff.length; if (len > 65535) return null;
    var out = new Uint8Array(jpeg.length + 2 + len); out.set(jpeg.subarray(0, 2), 0);
    out[2] = 0xFF; out[3] = 0xE1; out[4] = len >> 8; out[5] = len & 255;
    out.set([0x45, 0x78, 0x69, 0x66, 0, 0], 6); out.set(tiff, 12); out.set(jpeg.subarray(2), 12 + tiff.length);
    return out;
  }
  var API = {isHeif: isHeif, extractExif: extractExif, prepareExif: prepareExif, hasGps: hasGps, injectExif: injectExif};
  root.HEIC = API;
  if (typeof module !== 'undefined') module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
