/* Minimaler QR-Code-Encoder (Byte-Modus, UTF-8, Version 1-40, Fehlerkorrektur L/M/Q/H).
   Läuft komplett im Browser, keine externen Abhängigkeiten. */
(function (root) {
  'use strict';
  var ECC_PER_BLOCK = [
    [-1, 7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28, 28, 28, 30, 30, 26, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
    [-1, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26, 26, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28],
    [-1, 13, 22, 18, 26, 18, 24, 18, 22, 20, 24, 28, 26, 24, 20, 30, 24, 28, 28, 26, 30, 28, 30, 30, 30, 30, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
    [-1, 17, 28, 22, 16, 22, 28, 26, 26, 24, 28, 24, 28, 22, 24, 24, 30, 28, 28, 26, 28, 30, 24, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30]
  ];
  var NUM_BLOCKS = [
    [-1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8, 8, 9, 9, 10, 12, 12, 12, 13, 14, 15, 16, 17, 18, 19, 19, 20, 21, 22, 24, 25],
    [-1, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16, 17, 17, 18, 20, 21, 23, 25, 26, 28, 29, 31, 33, 35, 37, 38, 40, 43, 45, 47, 49],
    [-1, 1, 1, 2, 2, 4, 4, 6, 6, 8, 8, 8, 10, 12, 16, 12, 17, 16, 18, 21, 20, 23, 23, 25, 27, 29, 34, 34, 35, 38, 40, 43, 45, 48, 51, 53, 56, 59, 62, 65, 68],
    [-1, 1, 1, 2, 4, 4, 4, 5, 6, 8, 8, 11, 11, 16, 16, 18, 16, 19, 21, 25, 25, 25, 34, 30, 32, 35, 37, 40, 42, 45, 48, 51, 54, 57, 60, 63, 66, 70, 74, 77, 81]
  ];
  var LEVELS = { L: 0, M: 1, Q: 2, H: 3 };
  var FORMAT_BITS = [1, 0, 3, 2];

  function rawModules(ver) {
    var r = (16 * ver + 128) * ver + 64;
    if (ver >= 2) {
      var n = Math.floor(ver / 7) + 2;
      r -= (25 * n - 10) * n - 55;
      if (ver >= 7) r -= 36;
    }
    return r;
  }
  function dataCodewords(ver, ecl) {
    return Math.floor(rawModules(ver) / 8) - ECC_PER_BLOCK[ecl][ver] * NUM_BLOCKS[ecl][ver];
  }
  function gfMul(x, y) {
    var z = 0;
    for (var i = 7; i >= 0; i--) {
      z = (z << 1) ^ ((z >>> 7) * 0x11D);
      z ^= ((y >>> i) & 1) * x;
    }
    return z;
  }
  function rsDivisor(deg) {
    var r = [], i, j;
    for (i = 0; i < deg; i++) r.push(0);
    r[deg - 1] = 1;
    var root = 1;
    for (i = 0; i < deg; i++) {
      for (j = 0; j < deg; j++) {
        r[j] = gfMul(r[j], root);
        if (j + 1 < deg) r[j] ^= r[j + 1];
      }
      root = gfMul(root, 2);
    }
    return r;
  }
  function rsRemainder(data, div) {
    var r = div.map(function () { return 0; });
    data.forEach(function (b) {
      var f = b ^ r.shift();
      r.push(0);
      div.forEach(function (c, i) { r[i] ^= gfMul(c, f); });
    });
    return r;
  }
  function utf8(str) {
    var s = unescape(encodeURIComponent(str)), out = [];
    for (var i = 0; i < s.length; i++) out.push(s.charCodeAt(i));
    return out;
  }
  function bit(x, i) { return ((x >>> i) & 1) !== 0; }

  function encode(text, level) {
    var ecl = LEVELS[level || 'M'];
    var bytes = utf8(text);
    var ver, usedBits;
    for (ver = 1; ver <= 40; ver++) {
      usedBits = 4 + (ver <= 9 ? 8 : 16) + bytes.length * 8;
      if (usedBits <= dataCodewords(ver, ecl) * 8) break;
    }
    if (ver > 40) throw new Error('Der Inhalt ist zu lang für einen QR-Code.');

    var bits = [];
    function put(val, len) { for (var i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1); }
    put(4, 4);
    put(bytes.length, ver <= 9 ? 8 : 16);
    bytes.forEach(function (b) { put(b, 8); });
    var capBits = dataCodewords(ver, ecl) * 8;
    put(0, Math.min(4, capBits - bits.length));
    while (bits.length % 8) bits.push(0);
    for (var pad = 0xEC; bits.length < capBits; pad ^= 0xEC ^ 0x11) put(pad, 8);
    var data = [];
    for (var i = 0; i < bits.length; i += 8) {
      var v = 0;
      for (var k = 0; k < 8; k++) v = (v << 1) | bits[i + k];
      data.push(v);
    }

    // Blöcke, Fehlerkorrektur, Verschränkung
    var nb = NUM_BLOCKS[ecl][ver], eccLen = ECC_PER_BLOCK[ecl][ver];
    var raw = Math.floor(rawModules(ver) / 8);
    var numShort = nb - raw % nb, shortLen = Math.floor(raw / nb);
    var div = rsDivisor(eccLen), blocks = [], pos = 0, b;
    for (b = 0; b < nb; b++) {
      var len = shortLen - eccLen + (b < numShort ? 0 : 1);
      var dat = data.slice(pos, pos + len);
      pos += len;
      var ecc = rsRemainder(dat, div);
      if (b < numShort) dat.push(0);
      blocks.push(dat.concat(ecc));
    }
    var all = [];
    for (i = 0; i < blocks[0].length; i++) {
      for (b = 0; b < nb; b++) {
        if (i !== shortLen - eccLen || b >= numShort) all.push(blocks[b][i]);
      }
    }

    // Matrix aufbauen
    var size = ver * 4 + 17, mod = [], fn = [], y, x;
    for (y = 0; y < size; y++) {
      mod.push(new Array(size).fill(false));
      fn.push(new Array(size).fill(false));
    }
    function set(px, py, v) { mod[py][px] = v; fn[py][px] = true; }
    for (i = 0; i < size; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
    function finder(cx, cy) {
      for (var dy = -4; dy <= 4; dy++) for (var dx = -4; dx <= 4; dx++) {
        var d = Math.max(Math.abs(dx), Math.abs(dy)), xx = cx + dx, yy = cy + dy;
        if (xx >= 0 && xx < size && yy >= 0 && yy < size) set(xx, yy, d !== 2 && d !== 4);
      }
    }
    finder(3, 3); finder(size - 4, 3); finder(3, size - 4);
    var align = [];
    if (ver > 1) {
      var n = Math.floor(ver / 7) + 2;
      var step = ver === 32 ? 26 : Math.ceil((ver * 4 + 4) / (n * 2 - 2)) * 2;
      align = [6];
      for (var p = size - 7; align.length < n; p -= step) align.splice(1, 0, p);
    }
    for (i = 0; i < align.length; i++) for (var j = 0; j < align.length; j++) {
      if ((i === 0 && j === 0) || (i === 0 && j === align.length - 1) || (i === align.length - 1 && j === 0)) continue;
      for (var ay = -2; ay <= 2; ay++) for (var ax = -2; ax <= 2; ax++) {
        set(align[i] + ax, align[j] + ay, Math.max(Math.abs(ax), Math.abs(ay)) !== 1);
      }
    }
    function formatBits(mask) {
      var d = FORMAT_BITS[ecl] << 3 | mask, rem = d;
      for (var q = 0; q < 10; q++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
      var f = (d << 10 | rem) ^ 0x5412, q2;
      for (q2 = 0; q2 <= 5; q2++) set(8, q2, bit(f, q2));
      set(8, 7, bit(f, 6)); set(8, 8, bit(f, 7)); set(7, 8, bit(f, 8));
      for (q2 = 9; q2 < 15; q2++) set(14 - q2, 8, bit(f, q2));
      for (q2 = 0; q2 < 8; q2++) set(size - 1 - q2, 8, bit(f, q2));
      for (q2 = 8; q2 < 15; q2++) set(8, size - 15 + q2, bit(f, q2));
      set(8, size - 8, true);
    }
    formatBits(0);
    if (ver >= 7) {
      var r = ver;
      for (i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1F25);
      var vb = ver << 12 | r;
      for (i = 0; i < 18; i++) {
        var a = size - 11 + i % 3, c = Math.floor(i / 3);
        set(a, c, bit(vb, i)); set(c, a, bit(vb, i));
      }
    }

    // Daten einsetzen
    var idx = 0;
    for (var right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (var vert = 0; vert < size; vert++) {
        for (j = 0; j < 2; j++) {
          x = right - j;
          y = ((right + 1) & 2) === 0 ? size - 1 - vert : vert;
          if (!fn[y][x] && idx < all.length * 8) {
            mod[y][x] = bit(all[idx >>> 3], 7 - (idx & 7));
            idx++;
          }
        }
      }
    }

    function applyMask(m) {
      for (var yy = 0; yy < size; yy++) for (var xx = 0; xx < size; xx++) {
        var inv;
        switch (m) {
          case 0: inv = (xx + yy) % 2 === 0; break;
          case 1: inv = yy % 2 === 0; break;
          case 2: inv = xx % 3 === 0; break;
          case 3: inv = (xx + yy) % 3 === 0; break;
          case 4: inv = (Math.floor(xx / 3) + Math.floor(yy / 2)) % 2 === 0; break;
          case 5: inv = xx * yy % 2 + xx * yy % 3 === 0; break;
          case 6: inv = (xx * yy % 2 + xx * yy % 3) % 2 === 0; break;
          default: inv = ((xx + yy) % 2 + xx * yy % 3) % 2 === 0;
        }
        if (!fn[yy][xx] && inv) mod[yy][xx] = !mod[yy][xx];
      }
    }
    function penalty() {
      var score = 0, yy, xx, run, dark = 0;
      for (yy = 0; yy < size; yy++) {
        run = 1;
        for (xx = 1; xx < size; xx++) {
          if (mod[yy][xx] === mod[yy][xx - 1]) { run++; if (run === 5) score += 3; else if (run > 5) score++; } else run = 1;
        }
      }
      for (xx = 0; xx < size; xx++) {
        run = 1;
        for (yy = 1; yy < size; yy++) {
          if (mod[yy][xx] === mod[yy - 1][xx]) { run++; if (run === 5) score += 3; else if (run > 5) score++; } else run = 1;
        }
      }
      for (yy = 0; yy < size - 1; yy++) for (xx = 0; xx < size - 1; xx++) {
        var c = mod[yy][xx];
        if (c === mod[yy][xx + 1] && c === mod[yy + 1][xx] && c === mod[yy + 1][xx + 1]) score += 3;
      }
      for (yy = 0; yy < size; yy++) for (xx = 0; xx < size; xx++) if (mod[yy][xx]) dark++;
      score += Math.floor(Math.abs(dark * 20 - size * size * 10) / (size * size)) * 10;
      return score;
    }
    var best = 0, bestScore = Infinity;
    for (var m = 0; m < 8; m++) {
      applyMask(m); formatBits(m);
      var s = penalty();
      if (s < bestScore) { bestScore = s; best = m; }
      applyMask(m);
    }
    applyMask(best); formatBits(best);
    return { size: size, version: ver, modules: mod };
  }

  function xmlEsc(t) {
    return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function isFinder(qr, x, y) {
    var n = qr.size;
    return (x < 8 && y < 8) || (x >= n - 8 && y < 8) || (x < 8 && y >= n - 8);
  }

  /* Optionen: fg, bg, border (Module Rand), caption (Text darunter), style ('square' | 'rounded' | 'dots'),
     logo ({img, frac} für Canvas, {href, frac} für SVG). Die Suchecken bleiben immer eckig, damit Scanner sicher lesen. */
  function toSvg(qr, o) {
    o = o || {};
    var fg = o.fg || '#000', bg = o.bg || '#fff', border = o.border === undefined ? 4 : o.border;
    var caption = (o.caption || '').trim(), style = o.style || 'square', logo = o.logo;
    var d = [], extraShapes = [], total = qr.size + border * 2;
    for (var y = 0; y < qr.size; y++) for (var x = 0; x < qr.size; x++) {
      if (!qr.modules[y][x]) continue;
      var px = x + border, py = y + border;
      if (style === 'square' || isFinder(qr, x, y)) d.push('M' + px + ',' + py + 'h1v1h-1z');
      else if (style === 'dots') extraShapes.push('<circle cx="' + (px + 0.5) + '" cy="' + (py + 0.5) + '" r="0.46"/>');
      else extraShapes.push('<rect x="' + (px + 0.04) + '" y="' + (py + 0.04) + '" width="0.92" height="0.92" rx="0.32"/>');
    }
    var fs = 0, extra = 0, text = '';
    if (caption) {
      fs = Math.min(2, (total - 2) / (caption.length * 0.58));
      extra = fs * 2.4;
      text = '<text x="' + (total / 2) + '" y="' + (total + extra / 2 + fs * 0.35 - 0.4).toFixed(2) + '" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-size="' + fs.toFixed(2) + '" fill="' + fg + '">' + xmlEsc(caption) + '</text>';
    }
    var logoSvg = '';
    if (logo && logo.href) {
      var side = qr.size * logo.frac, pad = 0.8, cx = total / 2, cy = total / 2;
      logoSvg = '<rect x="' + (cx - side / 2 - pad).toFixed(2) + '" y="' + (cy - side / 2 - pad).toFixed(2) + '" width="' + (side + pad * 2).toFixed(2) + '" height="' + (side + pad * 2).toFixed(2) + '" rx="1.2" fill="' + bg + '"/>' +
        '<image href="' + xmlEsc(logo.href) + '" x="' + (cx - side / 2).toFixed(2) + '" y="' + (cy - side / 2).toFixed(2) + '" width="' + side.toFixed(2) + '" height="' + side.toFixed(2) + '" preserveAspectRatio="xMidYMid meet"/>';
    }
    var h = total + extra;
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + total + ' ' + h.toFixed(2) + '"' + (style === 'square' ? ' shape-rendering="crispEdges"' : '') + '>' +
      '<rect width="100%" height="100%" fill="' + bg + '"/><g fill="' + fg + '"><path d="' + d.join('') + '"/>' + extraShapes.join('') + '</g>' + logoSvg + text + '</svg>';
  }

  function toCanvas(qr, canvas, px, o) {
    o = o || {};
    var fg = o.fg || '#000', bg = o.bg || '#fff', border = o.border === undefined ? 4 : o.border;
    var caption = (o.caption || '').trim(), style = o.style || 'square', logo = o.logo;
    var total = qr.size + border * 2, scale = Math.max(1, Math.floor(px / total));
    var w = total * scale, fs = 0, extra = 0, font = 'Arial, Helvetica, sans-serif';
    if (caption) {
      var c0 = canvas.getContext('2d');
      fs = Math.max(10, Math.round(w * 0.06));
      c0.font = fs + 'px ' + font;
      while (fs > 10 && c0.measureText(caption).width > w - 4 * scale) { fs -= 1; c0.font = fs + 'px ' + font; }
      extra = Math.round(fs * 2.4);
    }
    canvas.width = w; canvas.height = w + extra;
    var ctx = canvas.getContext('2d');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = fg;
    for (var y = 0; y < qr.size; y++) for (var x = 0; x < qr.size; x++) {
      if (!qr.modules[y][x]) continue;
      var X = (x + border) * scale, Y = (y + border) * scale;
      if (style === 'square' || isFinder(qr, x, y)) ctx.fillRect(X, Y, scale, scale);
      else if (style === 'dots') { ctx.beginPath(); ctx.arc(X + scale / 2, Y + scale / 2, scale * 0.46, 0, 6.2832); ctx.fill(); }
      else { roundRect(ctx, X + scale * 0.04, Y + scale * 0.04, scale * 0.92, scale * 0.92, scale * 0.32); ctx.fill(); }
    }
    if (logo && logo.img) {
      var iw = logo.img.naturalWidth || 300, ih = logo.img.naturalHeight || 300;
      var side = qr.size * scale * logo.frac, pad = scale * 0.8, cx = w / 2, cy = w / 2;
      ctx.fillStyle = bg;
      roundRect(ctx, cx - side / 2 - pad, cy - side / 2 - pad, side + pad * 2, side + pad * 2, scale * 1.2); ctx.fill();
      var k = Math.min(side / iw, side / ih), dw = iw * k, dh = ih * k;
      ctx.drawImage(logo.img, cx - dw / 2, cy - dh / 2, dw, dh);
      ctx.fillStyle = fg;
    }
    if (caption) {
      ctx.font = fs + 'px ' + font; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(caption, w / 2, w + extra / 2 - Math.round(fs * 0.2));
    }
  }
  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }

  root.QR = { encode: encode, toSvg: toSvg, toCanvas: toCanvas };
  if (typeof module !== 'undefined') module.exports = root.QR;
})(typeof window !== 'undefined' ? window : globalThis);
