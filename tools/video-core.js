/* Video-Werkzeug: Rechenkern ohne Oberfläche (Zeit, Größen, Bitraten, WAV- und GIF-Schreiber ohne Fremdcode).
   Läuft im Browser (window.VID) und in Node (module.exports). */
(function (root) {
  'use strict';

  /* Zeit: 83.5 -> "1:23,5"; Eingabe "1:23,5", "83.5", "1:02:03" */
  function fmtTime(s) {
    s = Math.max(0, +s || 0); const m = Math.floor(s / 60), r = s - m * 60;
    const h = Math.floor(m / 60), mm = m % 60, rs = (Math.round(r * 10) / 10).toFixed(1).replace('.', ',');
    const pad = rs.length < 4 ? '0' + rs : rs;
    return h ? h + ':' + String(mm).padStart(2, '0') + ':' + pad : mm + ':' + pad;
  }
  function parseTime(str) {
    const t = String(str == null ? '' : str).trim().replace(',', '.'); if (!t) return NaN;
    const p = t.split(':'); if (p.length > 3 || p.some(x => !/^\d+(\.\d+)?$/.test(x))) return NaN;
    return p.reduce((a, x) => a * 60 + parseFloat(x), 0);
  }

  /* Zielgröße: kurze Kante höchstens `short`, beide Seiten gerade (Encoder mögen das) */
  function scaleDims(w, h, short) {
    const k = short ? Math.min(1, short / Math.min(w, h)) : 1, ev = n => Math.max(2, Math.round(n * k / 2) * 2);
    return [ev(w), ev(h)];
  }
  /* Bitrate in Bit/s: grob nach Pixelzahl und Stufe; target = MB für die ganze Datei (überschreibt) */
  const LEVELS = {chat: {short: 480, bps: 800e3}, mail: {short: 720, bps: 1800e3}, best: {short: 1080, bps: 5e6}};
  function bitrate(level, w, h, dur, targetMB, audio) {
    const abps = audio === false ? 0 : 96e3;
    if (targetMB > 0 && dur > 0) return Math.max(100e3, Math.round(targetMB * 8e6 / dur - abps));
    const L = LEVELS[level] || LEVELS.mail, ref = (L.short * L.short * 16 / 9);
    return Math.round(Math.max(150e3, Math.min(L.bps * 1.2, L.bps * (w * h) / ref)));
  }
  const estimateBytes = (bps, dur, audio) => Math.round((bps + (audio === false ? 0 : 96e3)) * dur / 8);

  /* WAV (16 Bit) aus Kanälen (Float32, -1..1) */
  function wav(chs, rate) {
    const n = chs[0].length, c = chs.length, data = n * c * 2, b = new Uint8Array(44 + data), v = new DataView(b.buffer);
    const s = (o, t) => { for (let i = 0; i < t.length; i++) b[o + i] = t.charCodeAt(i); };
    s(0, 'RIFF'); v.setUint32(4, 36 + data, true); s(8, 'WAVE'); s(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, c, true);
    v.setUint32(24, rate, true); v.setUint32(28, rate * c * 2, true); v.setUint16(32, c * 2, true); v.setUint16(34, 16, true); s(36, 'data'); v.setUint32(40, data, true);
    let o = 44; for (let i = 0; i < n; i++) for (let k = 0; k < c; k++) { const x = Math.max(-1, Math.min(1, chs[k][i])); v.setInt16(o, x < 0 ? x * 32768 : x * 32767, true); o += 2; }
    return b;
  }

  /* GIF: Farbpalette (Median Cut) über alle Bilder, dann LZW */
  function palette(frames, nColors) {
    const px = []; const step = Math.max(1, Math.floor(frames.reduce((a, f) => a + f.data.length / 4, 0) / 60000));
    frames.forEach(f => { for (let i = 0, k = 0; i < f.data.length; i += 4, k++) if (k % step === 0) px.push([f.data[i], f.data[i + 1], f.data[i + 2]]); });
    let boxes = [px]; const want = Math.max(2, Math.min(256, nColors));
    while (boxes.length < want) {
      let bi = -1, best = 0, bc = 0;
      boxes.forEach((b, i) => { if (b.length < 2) return; for (let c = 0; c < 3; c++) { let lo = 255, hi = 0; b.forEach(p => { if (p[c] < lo) lo = p[c]; if (p[c] > hi) hi = p[c]; }); const r = (hi - lo) * Math.sqrt(b.length); if (r > best) { best = r; bi = i; bc = c; } } });
      if (bi < 0) break; const b = boxes[bi].sort((x, y) => x[bc] - y[bc]), mid = b.length >> 1; boxes.splice(bi, 1, b.slice(0, mid), b.slice(mid));
    }
    const pal = boxes.filter(b => b.length).map(b => { const s = [0, 0, 0]; b.forEach(p => { s[0] += p[0]; s[1] += p[1]; s[2] += p[2]; }); return [Math.round(s[0] / b.length), Math.round(s[1] / b.length), Math.round(s[2] / b.length)]; });
    return pal.length ? pal : [[0, 0, 0], [255, 255, 255]];
  }
  function indexFrame(f, pal, cache) {
    const out = new Uint8Array(f.data.length / 4);
    for (let i = 0, k = 0; i < f.data.length; i += 4, k++) {
      const r = f.data[i], g = f.data[i + 1], b = f.data[i + 2], key = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3); let ix = cache[key];
      if (ix < 0) { let bd = 1e9; for (let j = 0; j < pal.length; j++) { const dr = r - pal[j][0], dg = g - pal[j][1], db = b - pal[j][2], d = dr * dr + dg * dg + db * db; if (d < bd) { bd = d; ix = j; } } cache[key] = ix; }
      out[k] = ix;
    }
    return out;
  }
  function lzw(idx, minBits) {
    const clear = 1 << minBits, eoi = clear + 1, out = []; let dict = new Map(), next = eoi + 1, size = minBits + 1, cur = 0, nb = 0, buf = [];
    const put = code => { cur |= code << nb; nb += size; while (nb >= 8) { buf.push(cur & 255); cur >>= 8; nb -= 8; } };
    put(clear); let prefix = idx[0];
    for (let i = 1; i < idx.length; i++) {
      const c = idx[i], key = prefix * 256 + c, hit = dict.get(key);
      if (hit !== undefined) { prefix = hit; continue; }
      put(prefix);
      if (next < 4096) { dict.set(key, next++); if (next > (1 << size) && size < 12) size++; }
      else { put(clear); dict = new Map(); next = eoi + 1; size = minBits + 1; }
      prefix = c;
    }
    put(prefix); put(eoi); if (nb > 0) buf.push(cur & 255);
    for (let i = 0; i < buf.length; i += 255) { const n = Math.min(255, buf.length - i); out.push(n); for (let j = 0; j < n; j++) out.push(buf[i + j]); }
    out.push(0); return out;
  }
  /* frames: [{data: RGBA, w, h}], delayMs je Bild */
  function gif(frames, delayMs, nColors) {
    const w = frames[0].w, h = frames[0].h, pal = palette(frames, nColors || 256);
    let bits = 1; while ((1 << bits) < pal.length) bits++; const size = 1 << bits, o = [];
    const u16 = n => [n & 255, (n >> 8) & 255]; 'GIF89a'.split('').forEach(c => o.push(c.charCodeAt(0)));
    o.push(...u16(w), ...u16(h), 0x80 | ((bits - 1) << 4) | (bits - 1), 0, 0);
    for (let i = 0; i < size; i++) o.push(...(pal[i] || [0, 0, 0]));
    o.push(0x21, 0xFF, 11); 'NETSCAPE2.0'.split('').forEach(c => o.push(c.charCodeAt(0))); o.push(3, 1, 0, 0, 0);
    const cache = new Int16Array(32768).fill(-1), d = Math.max(2, Math.round(delayMs / 10));
    frames.forEach(f => { const idx = indexFrame(f, pal, cache), mb = Math.max(2, bits);
      o.push(0x21, 0xF9, 4, 0, ...u16(d), 0, 0, 0x2C, 0, 0, 0, 0, ...u16(w), ...u16(h), 0, mb); const l = lzw(idx, mb); for (let i = 0; i < l.length; i++) o.push(l[i]); });
    o.push(0x3B); return Uint8Array.from(o);
  }

  const api = {fmtTime, parseTime, scaleDims, bitrate, estimateBytes, LEVELS, wav, gif, palette};
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.VID = api;
})(typeof window !== 'undefined' ? window : globalThis);
