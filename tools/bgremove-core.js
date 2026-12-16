/* Hintergrund entfernen: Rechenkern ohne Oberfläche (Vorverarbeitung für das Modell, Maske, Kante, Hintergrund einsetzen).
   Läuft im Browser (window.BG) und in Node (module.exports). Masken sind Uint8Array mit 0 (weg) bis 255 (bleibt). */
(function (root) {
  'use strict';
  const MEAN = [0.485, 0.456, 0.406], STD = [0.229, 0.224, 0.225];

  /* RGBA (S x S) -> Tensor 1x3xSxS, wie das Modell es erwartet (durch größten Wert teilen, dann Mittelwert und Streuung) */
  function tensor(rgba, S) {
    const n = S * S, out = new Float32Array(3 * n); let mx = 1;
    for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) if (rgba[i * 4 + c] > mx) mx = rgba[i * 4 + c];
    for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) out[c * n + i] = (rgba[i * 4 + c] / mx - MEAN[c]) / STD[c];
    return out;
  }
  /* Ausgabe des Modells (Gleitkomma) auf 0..255 strecken */
  function normalizeMask(f) {
    let lo = Infinity, hi = -Infinity; for (let i = 0; i < f.length; i++) { if (f[i] < lo) lo = f[i]; if (f[i] > hi) hi = f[i]; }
    const k = hi > lo ? 255 / (hi - lo) : 0, o = new Uint8Array(f.length); for (let i = 0; i < f.length; i++) o[i] = Math.max(0, Math.min(255, Math.round((f[i] - lo) * k)));
    return o;
  }
  /* Maske mit weicher Interpolation auf andere Größe bringen */
  function resizeMask(m, sw, sh, dw, dh) {
    if (sw === dw && sh === dh) return m.slice();
    const o = new Uint8Array(dw * dh), xr = sw / dw, yr = sh / dh;
    for (let y = 0; y < dh; y++) {
      const fy = Math.max(0, (y + 0.5) * yr - 0.5), y0 = Math.min(sh - 1, fy | 0), y1 = Math.min(sh - 1, y0 + 1), wy = fy - y0;
      for (let x = 0; x < dw; x++) {
        const fx = Math.max(0, (x + 0.5) * xr - 0.5), x0 = Math.min(sw - 1, fx | 0), x1 = Math.min(sw - 1, x0 + 1), wx = fx - x0;
        o[y * dw + x] = (m[y0 * sw + x0] * (1 - wx) + m[y0 * sw + x1] * wx) * (1 - wy) + (m[y1 * sw + x0] * (1 - wx) + m[y1 * sw + x1] * wx) * wy + 0.5;
      }
    }
    return o;
  }

  /* Pinselstrich auf die Maske malen. stroke: {pts: [[x,y],..] in Bildpunkten, r: Radius, v: 0 oder 255, hard: 0..1}; scale = Maskenpunkte je Bildpunkt */
  function paintStroke(mask, w, h, st, scale) {
    const s = scale || 1, r = Math.max(0.5, st.r * s), hard = st.hard == null ? 0.5 : st.hard, pts = st.pts;
    const dab = (cx, cy) => {
      const x0 = Math.max(0, Math.floor(cx - r)), x1 = Math.min(w - 1, Math.ceil(cx + r)), y0 = Math.max(0, Math.floor(cy - r)), y1 = Math.min(h - 1, Math.ceil(cy + r));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / r; if (d > 1) continue;
        const a = d <= hard ? 1 : 1 - (d - hard) / (1 - hard + 1e-6), i = y * w + x; mask[i] = Math.round(mask[i] + (st.v - mask[i]) * a);
      }
    };
    for (let k = 0; k < pts.length; k++) {
      const [x, y] = pts[k]; dab(x * s, y * s);
      if (k) { const [px, py] = pts[k - 1], len = Math.hypot(x - px, y - py) * s, steps = Math.ceil(len / Math.max(1, r * 0.4)); for (let j = 1; j < steps; j++) dab((px + (x - px) * j / steps) * s, (py + (y - py) * j / steps) * s); }
    }
  }

  /* Rand bearbeiten. shrink: Rand nach innen (Pixel), soft: Weichzeichnen (Pixel), contrast: schärft den Übergang (0..1) */
  function boxMin(m, w, h, r) {
    if (r < 1) return m; const t = new Uint8Array(m.length), o = new Uint8Array(m.length);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let v = 255; for (let k = Math.max(0, x - r); k <= Math.min(w - 1, x + r); k++) { const q = m[y * w + k]; if (q < v) v = q; } t[y * w + x] = v; }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let v = 255; for (let k = Math.max(0, y - r); k <= Math.min(h - 1, y + r); k++) { const q = t[k * w + x]; if (q < v) v = q; } o[y * w + x] = v; }
    return o;
  }
  function boxBlur(m, w, h, r) {
    if (r < 1) return m; const t = new Float32Array(m.length), o = new Uint8Array(m.length), d = 2 * r + 1;
    for (let y = 0; y < h; y++) { let s = 0; for (let k = -r; k <= r; k++) s += m[y * w + Math.min(w - 1, Math.max(0, k))]; for (let x = 0; x < w; x++) { t[y * w + x] = s / d; s += m[y * w + Math.min(w - 1, x + r + 1)] - m[y * w + Math.max(0, x - r)]; } }
    for (let x = 0; x < w; x++) { let s = 0; for (let k = -r; k <= r; k++) s += t[Math.min(h - 1, Math.max(0, k)) * w + x]; for (let y = 0; y < h; y++) { o[y * w + x] = s / d + 0.5; s += t[Math.min(h - 1, y + r + 1) * w + x] - t[Math.max(0, y - r) * w + x]; } }
    return o;
  }
  function refine(mask, w, h, o) {
    o = o || {}; let m = mask;
    const c = o.contrast == null ? 0.35 : o.contrast;
    if (c > 0) { m = new Uint8Array(mask.length); const lo = 128 - 128 * (1 - c) - 1, hi = 128 + 127 * (1 - c) + 1; for (let i = 0; i < mask.length; i++) { const t = Math.max(0, Math.min(1, (mask[i] - lo) / (hi - lo))); m[i] = Math.round(t * t * (3 - 2 * t) * 255); } }
    if (o.shrink > 0) m = boxMin(m, w, h, Math.round(o.shrink));
    if (o.soft > 0) m = boxBlur(m, w, h, Math.round(o.soft));
    return m;
  }

  /* Bild und Maske zusammensetzen. bg: null = durchsichtig, {type:'color', c:[r,g,b]}, {type:'grad', a:[r,g,b], b:[r,g,b]}, {type:'rgba', data} (fertiges Hintergrundbild gleicher Größe) */
  function composite(rgba, mask, w, h, bg) {
    const out = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) {
      let br = 0, bgc = 0, bb = 0; if (bg && bg.type === 'color') { br = bg.c[0]; bgc = bg.c[1]; bb = bg.c[2]; }
      if (bg && bg.type === 'grad') { const t = h > 1 ? y / (h - 1) : 0; br = bg.a[0] + (bg.b[0] - bg.a[0]) * t; bgc = bg.a[1] + (bg.b[1] - bg.a[1]) * t; bb = bg.a[2] + (bg.b[2] - bg.a[2]) * t; }
      for (let x = 0; x < w; x++) {
        const i = y * w + x, p = i * 4, a = mask[i] / 255;
        if (!bg) { out[p] = rgba[p]; out[p + 1] = rgba[p + 1]; out[p + 2] = rgba[p + 2]; out[p + 3] = mask[i]; continue; }
        if (bg.type === 'rgba') { br = bg.data[p]; bgc = bg.data[p + 1]; bb = bg.data[p + 2]; }
        out[p] = rgba[p] * a + br * (1 - a); out[p + 1] = rgba[p + 1] * a + bgc * (1 - a); out[p + 2] = rgba[p + 2] * a + bb * (1 - a); out[p + 3] = 255;
      }
    }
    return out;
  }
  const hex = s => { const m = /^#?([0-9a-f]{6})$/i.exec(s || ''); if (!m) return [255, 255, 255]; const n = parseInt(m[1], 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
  /* Größe so verkleinern, dass die längere Kante max nicht überschreitet */
  const fit = (w, h, max) => { const k = Math.min(1, max / Math.max(w, h)); return [Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k))]; };

  const api = {tensor, normalizeMask, resizeMask, paintStroke, refine, composite, hex, fit};
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.BG = api;
})(typeof window !== 'undefined' ? window : globalThis);
