/* Dokument-Scanner: Rechenkern ohne Oberfläche (window.SCAN, in Node als Modul testbar).
   Bilder sind Objekte {data: Uint8ClampedArray (RGBA), width, height} wie ImageData.
   Ecken finden, Bild gerade rücken (Perspektive) und Scan-Look: alles eigener Code, keine KI, kein Modell. */
(function (root) {
  'use strict';
  const clamp = v => v < 0 ? 0 : v > 255 ? 255 : v;

  function gray(img) {
    const {data, width, height} = img, g = new Float32Array(width * height);
    for (let i = 0, j = 0; j < g.length; i += 4, j++) g[j] = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    return g;
  }
  /* Kastenweichzeichner, getrennt nach Zeilen und Spalten */
  function boxBlur(src, w, h, r) {
    if (r < 1) return src;
    const tmp = new Float32Array(w * h), out = new Float32Array(w * h), n = 2 * r + 1;
    for (let y = 0; y < h; y++) {
      let s = 0; const o = y * w;
      for (let x = -r; x <= r; x++) s += src[o + Math.min(w - 1, Math.max(0, x))];
      for (let x = 0; x < w; x++) { tmp[o + x] = s / n; s += src[o + Math.min(w - 1, x + r + 1)] - src[o + Math.max(0, x - r)]; }
    }
    for (let x = 0; x < w; x++) {
      let s = 0;
      for (let y = -r; y <= r; y++) s += tmp[Math.min(h - 1, Math.max(0, y)) * w + x];
      for (let y = 0; y < h; y++) { out[y * w + x] = s / n; s += tmp[Math.min(h - 1, y + r + 1) * w + x] - tmp[Math.max(0, y - r) * w + x]; }
    }
    return out;
  }
  function otsu(g) {
    const hist = new Float64Array(256); for (let i = 0; i < g.length; i++) hist[g[i] | 0]++;
    let sum = 0; for (let i = 0; i < 256; i++) sum += i * hist[i];
    let wB = 0, sB = 0, best = 0, t = 128;
    for (let i = 0; i < 256; i++) {
      wB += hist[i]; if (!wB) continue; const wF = g.length - wB; if (!wF) break;
      sB += i * hist[i]; const mB = sB / wB, mF = (sum - sB) / wF, v = wB * wF * (mB - mF) * (mB - mF);
      if (v > best) { best = v; t = i; }
    }
    return t;
  }
  /* größte zusammenhängende Fläche einer Maske (4er-Nachbarschaft) */
  function largest(mask, w, h) {
    const lab = new Int32Array(w * h), stack = new Int32Array(w * h); let bestId = 0, bestN = 0, id = 0;
    for (let s = 0; s < mask.length; s++) {
      if (!mask[s] || lab[s]) continue; id++; let n = 0, sp = 0; stack[sp++] = s; lab[s] = id;
      while (sp) {
        const p = stack[--sp], x = p % w; n++;
        if (x > 0 && mask[p - 1] && !lab[p - 1]) { lab[p - 1] = id; stack[sp++] = p - 1; }
        if (x < w - 1 && mask[p + 1] && !lab[p + 1]) { lab[p + 1] = id; stack[sp++] = p + 1; }
        if (p >= w && mask[p - w] && !lab[p - w]) { lab[p - w] = id; stack[sp++] = p - w; }
        if (p < w * (h - 1) && mask[p + w] && !lab[p + w]) { lab[p + w] = id; stack[sp++] = p + w; }
      }
      if (n > bestN) { bestN = n; bestId = id; }
    }
    return {lab, id: bestId, n: bestN};
  }
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  function hull(pts) {
    pts = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]); if (pts.length < 3) return pts;
    const lo = [], up = [];
    for (const p of pts) { while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
    for (let i = pts.length - 1; i >= 0; i--) { const p = pts[i]; while (up.length >= 2 && cross(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); }
    up.pop(); lo.pop(); return lo.concat(up);
  }
  const tri = (a, b, c) => Math.abs(cross(a, b, c)) / 2;
  function polyArea(q) { let s = 0; for (let i = 0; i < q.length; i++) { const a = q[i], b = q[(i + 1) % q.length]; s += a[0] * b[1] - b[0] * a[1]; } return Math.abs(s) / 2; }
  /* Viereck mit der größten Fläche aus den Punkten der Hülle */
  function bestQuad(H) {
    let P = H; if (P.length > 64) { const st = P.length / 64; P = Array.from({length: 64}, (_, i) => H[Math.floor(i * st)]); }
    const n = P.length; if (n < 4) return null; let best = -1, q = null;
    for (let i = 0; i < n; i++) for (let k = i + 2; k < n; k++) {
      let b1 = -1, j1 = -1, b2 = -1, l1 = -1;
      for (let j = i + 1; j < k; j++) { const a = tri(P[i], P[j], P[k]); if (a > b1) { b1 = a; j1 = j; } }
      for (let l = k + 1; l < n + i; l++) { const a = tri(P[i], P[k], P[l % n]); if (a > b2) { b2 = a; l1 = l % n; } }
      if (j1 < 0 || l1 < 0) continue; if (b1 + b2 > best) { best = b1 + b2; q = [P[i], P[j1], P[k], P[l1]]; }
    }
    return q;
  }
  /* Ecken sortieren: oben links, oben rechts, unten rechts, unten links */
  function order(q) {
    const cx = q.reduce((s, p) => s + p[0], 0) / 4, cy = q.reduce((s, p) => s + p[1], 0) / 4;
    const s = q.slice().sort((a, b) => Math.atan2(a[1] - cy, a[0] - cx) - Math.atan2(b[1] - cy, b[0] - cx));
    let k = 0, m = Infinity; s.forEach((p, i) => { const v = p[0] + p[1]; if (v < m) { m = v; k = i; } });
    return [0, 1, 2, 3].map(i => s[(k + i) % 4]);
  }
  const DEF = [[0.06, 0.06], [0.94, 0.06], [0.94, 0.94], [0.06, 0.94]];

  /* Ecken genauer machen: an jede Kante eine Gerade durch die Randpunkte legen, Ecken = Schnittpunkte */
  function fitLine(pts) {
    let mx = 0, my = 0; for (const p of pts) { mx += p[0]; my += p[1]; } mx /= pts.length; my /= pts.length;
    let sxx = 0, syy = 0, sxy = 0; for (const p of pts) { const dx = p[0] - mx, dy = p[1] - my; sxx += dx * dx; syy += dy * dy; sxy += dx * dy; }
    const ang = 0.5 * Math.atan2(2 * sxy, sxx - syy); return {p: [mx, my], d: [Math.cos(ang), Math.sin(ang)]};
  }
  function meet(a, b) {
    const den = a.d[0] * b.d[1] - a.d[1] * b.d[0]; if (Math.abs(den) < 1e-6) return null;
    const t = ((b.p[0] - a.p[0]) * b.d[1] - (b.p[1] - a.p[1]) * b.d[0]) / den; return [a.p[0] + t * a.d[0], a.p[1] + t * a.d[1]];
  }
  function refine(q, edge, w, h) {
    const tol = Math.max(3, Math.hypot(w, h) * 0.02), lines = [];
    for (let i = 0; i < 4; i++) {
      const A = q[i], B = q[(i + 1) % 4], L = Math.hypot(B[0] - A[0], B[1] - A[1]); if (L < 8) return q;
      const ux = (B[0] - A[0]) / L, uy = (B[1] - A[1]) / L, sel = [];
      for (const p of edge) { const px = p[0] - A[0], py = p[1] - A[1], t = (px * ux + py * uy) / L, dd = Math.abs(px * uy - py * ux); if (t > 0.08 && t < 0.92 && dd < tol) sel.push(p); }
      lines.push(sel.length >= 12 ? fitLine(sel) : {p: A, d: [ux, uy]});
    }
    const out = [];
    for (let i = 0; i < 4; i++) { const c = meet(lines[(i + 3) % 4], lines[i]); if (!c || Math.hypot(c[0] - q[i][0], c[1] - q[i][1]) > tol * 2.5) return q; out.push(c); }
    return out;
  }

  /* Dokument im (verkleinerten) Bild suchen. Ergebnis: Ecken in 0..1 und ob sicher gefunden */
  function detect(img) {
    const w = img.width, h = img.height, N = w * h, g = boxBlur(boxBlur(gray(img), w, h, 2), w, h, 2);
    const tries = [];
    const t = otsu(g);
    tries.push(Uint8Array.from(g, v => v > t ? 1 : 0));
    tries.push(Uint8Array.from(g, v => v <= t ? 1 : 0));
    let res = null;
    for (const mask of tries) {
      const {lab, id, n} = largest(mask, w, h); if (n < N * 0.15) continue;
      const pts = [];
      for (let y = 0; y < h; y++) {
        let a = -1, b = -1; const o = y * w;
        for (let x = 0; x < w; x++) if (lab[o + x] === id) { if (a < 0) a = x; b = x; }
        if (a >= 0) { pts.push([a, y]); if (b !== a) pts.push([b + 1, y]); }
      }
      let q = bestQuad(hull(pts)); if (!q) continue;
      const edge = [];
      for (let p = 0; p < N; p++) {
        if (lab[p] !== id) continue; const x = p % w, y = (p - x) / w;
        if (x === 0 || y === 0 || x === w - 1 || y === h - 1 || lab[p - 1] !== id || lab[p + 1] !== id || lab[p - w] !== id || lab[p + w] !== id) edge.push([x + 0.5, y + 0.5]);
      }
      q = refine(order(q), edge, w, h);
      const qa = polyArea(q), fill = n / qa, cover = qa / N;
      // Fläche muss fast rechteckig ausgefüllt sein und darf nicht einfach das ganze Bild sein
      const touches = q.filter(p => p[0] <= 1 || p[1] <= 1 || p[0] >= w - 2 || p[1] >= h - 2).length;
      const score = fill > 0.85 && cover > 0.2 && cover < 0.985 && touches < 4 ? fill * (1 + cover) : 0;
      if (score && (!res || score > res.score)) res = {score, q};
    }
    if (!res) return {quad: DEF.map(p => p.slice()), found: false};
    return {quad: order(res.q).map(p => [Math.min(1, Math.max(0, p[0] / w)), Math.min(1, Math.max(0, p[1] / h))]), found: true};
  }

  /* 3x3-Matrix, die die Punkte src[i] auf dst[i] abbildet */
  function homography(src, dst) {
    const A = [], b = [];
    for (let i = 0; i < 4; i++) {
      const [x, y] = src[i], [u, v] = dst[i];
      A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.push(u);
      A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); b.push(v);
    }
    for (let c = 0; c < 8; c++) {
      let p = c; for (let r = c + 1; r < 8; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
      if (Math.abs(A[p][c]) < 1e-12) throw new Error('Die Ecken liegen auf einer Linie.');
      [A[c], A[p]] = [A[p], A[c]]; [b[c], b[p]] = [b[p], b[c]];
      for (let r = 0; r < 8; r++) if (r !== c) { const f = A[r][c] / A[c][c]; for (let k = c; k < 8; k++) A[r][k] -= f * A[c][k]; b[r] -= f * b[c]; }
    }
    const m = b.map((v, i) => v / A[i][i]); return [m[0], m[1], m[2], m[3], m[4], m[5], m[6], m[7], 1];
  }
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  /* Größe des geraden Ergebnisses aus den Ecken (in Pixeln des Quellbildes), lange Seite höchstens maxSide */
  function outSize(q, maxSide) {
    let w = Math.max(dist(q[0], q[1]), dist(q[3], q[2])), h = Math.max(dist(q[0], q[3]), dist(q[1], q[2]));
    const k = maxSide && Math.max(w, h) > maxSide ? maxSide / Math.max(w, h) : 1;
    return [Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k))];
  }
  /* Bild gerade rücken: Ecken q (Pixel im Quellbild) werden zu einem Rechteck W x H */
  function warp(src, q, W, H) {
    const M = homography([[0, 0], [W, 0], [W, H], [0, H]], q), out = new Uint8ClampedArray(W * H * 4), d = src.data, sw = src.width, sh = src.height;
    for (let y = 0; y < H; y++) {
      const yy = y + 0.5;
      for (let x = 0; x < W; x++) {
        const xx = x + 0.5, z = M[6] * xx + M[7] * yy + 1;
        let sx = (M[0] * xx + M[1] * yy + M[2]) / z - 0.5, sy = (M[3] * xx + M[4] * yy + M[5]) / z - 0.5;
        if (sx < 0) sx = 0; else if (sx > sw - 1) sx = sw - 1; if (sy < 0) sy = 0; else if (sy > sh - 1) sy = sh - 1;
        const x0 = sx | 0, y0 = sy | 0, x1 = Math.min(sw - 1, x0 + 1), y1 = Math.min(sh - 1, y0 + 1), fx = sx - x0, fy = sy - y0;
        const i00 = (y0 * sw + x0) * 4, i10 = (y0 * sw + x1) * 4, i01 = (y1 * sw + x0) * 4, i11 = (y1 * sw + x1) * 4, o = (y * W + x) * 4;
        for (let c = 0; c < 3; c++) {
          const a = d[i00 + c] + (d[i10 + c] - d[i00 + c]) * fx, b = d[i01 + c] + (d[i11 + c] - d[i01 + c]) * fx;
          out[o + c] = a + (b - a) * fy;
        }
        out[o + 3] = 255;
      }
    }
    return {data: out, width: W, height: H};
  }
  /* um 90 Grad drehen (k mal im Uhrzeigersinn) */
  function rotate(img, k) {
    k = ((k % 4) + 4) % 4; if (!k) return img;
    const {data, width: w, height: h} = img, W = k === 2 ? w : h, H = k === 2 ? h : w, out = new Uint8ClampedArray(W * H * 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let X, Y; if (k === 1) { X = h - 1 - y; Y = x; } else if (k === 2) { X = w - 1 - x; Y = h - 1 - y; } else { X = y; Y = w - 1 - x; }
      const i = (y * w + x) * 4, o = (Y * W + X) * 4; out[o] = data[i]; out[o + 1] = data[i + 1]; out[o + 2] = data[i + 2]; out[o + 3] = 255;
    }
    return {data: out, width: W, height: H};
  }

  /* Helligkeit des Papiers schätzen: verkleinern, Schrift wegfiltern (Maximum), weichzeichnen */
  function background(g, w, h) {
    const f = Math.max(1, Math.round(Math.max(w, h) / 160)), sw = Math.ceil(w / f), sh = Math.ceil(h / f), s = new Float32Array(sw * sh);
    for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) {
      let m = 0; for (let yy = y * f; yy < Math.min(h, y * f + f); yy++) for (let xx = x * f; xx < Math.min(w, x * f + f); xx++) { const v = g[yy * w + xx]; if (v > m) m = v; }
      s[y * sw + x] = m;
    }
    let cur = s;
    for (let it = 0; it < 3; it++) { // Maximum über die Nachbarn: dunkle Schrift verschwindet
      const n = new Float32Array(sw * sh);
      for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) {
        let m = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < sw && Y < sh) { const v = cur[Y * sw + X]; if (v > m) m = v; } }
        n[y * sw + x] = m;
      }
      cur = n;
    }
    cur = boxBlur(boxBlur(cur, sw, sh, 2), sw, sh, 2);
    return {s: cur, sw, sh, f};
  }
  function bgAt(B, x, y) {
    const fx = Math.min(B.sw - 1, Math.max(0, (x + 0.5) / B.f - 0.5)), fy = Math.min(B.sh - 1, Math.max(0, (y + 0.5) / B.f - 0.5));
    const x0 = fx | 0, y0 = fy | 0, x1 = Math.min(B.sw - 1, x0 + 1), y1 = Math.min(B.sh - 1, y0 + 1), ax = fx - x0, ay = fy - y0, s = B.s;
    const a = s[y0 * B.sw + x0] + (s[y0 * B.sw + x1] - s[y0 * B.sw + x0]) * ax, b = s[y1 * B.sw + x0] + (s[y1 * B.sw + x1] - s[y1 * B.sw + x0]) * ax;
    return a + (b - a) * ay;
  }
  /* Untere und obere Grenze (Perzentile) für den Tonwert-Ausgleich */
  function levels(vals, lo, hi) {
    const hist = new Uint32Array(256); for (let i = 0; i < vals.length; i++) hist[vals[i] | 0]++;
    const n = vals.length; let a = 0, b = 255, c = 0;
    for (let i = 0; i < 256; i++) { c += hist[i]; if (c >= n * lo) { a = i; break; } }
    c = 0; for (let i = 255; i >= 0; i--) { c += hist[i]; if (c >= n * hi) { b = i; break; } }
    return b - a < 40 ? [0, 255] : [a, b];
  }

  /* Look anwenden: scan (Papier weiß, Farben bleiben), color (nur Tonwerte), gray, bw (Schwarz-Weiß), none.
     o.bright und o.contrast von -50 bis 50 */
  function filter(img, mode, o) {
    o = o || {}; const {width: w, height: h} = img, d = img.data, out = new Uint8ClampedArray(d.length), N = w * h;
    const br = (o.bright || 0) * 2.2, ct = 1 + (o.contrast || 0) / 60;
    const fin = v => clamp((v - 128) * ct + 128 + br);
    if (mode === 'none') { for (let i = 0; i < d.length; i += 4) { out[i] = fin(d[i]); out[i + 1] = fin(d[i + 1]); out[i + 2] = fin(d[i + 2]); out[i + 3] = 255; } return {data: out, width: w, height: h}; }
    const g = gray(img);
    if (mode === 'scan' || mode === 'bw') {
      const B = background(g, w, h), ng = new Float32Array(N), gain = new Float32Array(N);
      for (let y = 0, j = 0; y < h; y++) for (let x = 0; x < w; x++, j++) { const bg = Math.max(30, bgAt(B, x, y)); gain[j] = 255 / bg; ng[j] = Math.min(255, g[j] * gain[j]); }
      if (mode === 'bw') {
        let t = otsu(ng); t = Math.min(215, Math.max(150, t + 12 - (o.bright || 0) * 0.6));
        for (let j = 0, i = 0; j < N; j++, i += 4) { const v = ng[j] > t ? 255 : 0; out[i] = out[i + 1] = out[i + 2] = v; out[i + 3] = 255; }
        return {data: out, width: w, height: h};
      }
      const [lo] = levels(ng, 0.02, 0.0), k = 255 / Math.max(60, 245 - lo);
      for (let j = 0, i = 0; j < N; j++, i += 4) {
        for (let c = 0; c < 3; c++) { const v = Math.min(255, d[i + c] * gain[j]); out[i + c] = fin((v - lo) * k); }
        out[i + 3] = 255;
      }
      return {data: out, width: w, height: h};
    }
    const [a, b] = levels(g, 0.01, 0.01), k = 255 / (b - a);
    for (let j = 0, i = 0; j < N; j++, i += 4) {
      if (mode === 'gray') { const v = fin((g[j] - a) * k); out[i] = out[i + 1] = out[i + 2] = v; }
      else for (let c = 0; c < 3; c++) out[i + c] = fin((d[i + c] - a) * k);
      out[i + 3] = 255;
    }
    return {data: out, width: w, height: h};
  }

  /* Gewölbte Zeilen glätten (zum Beispiel Buchseiten): Das Bild wird in senkrechte Streifen geteilt. Für jeden Streifen
     zählt das Tool die dunklen Punkte je Zeile und sucht, um wie viel der Nachbarstreifen nach oben oder unten versetzt ist.
     Danach wird jede Spalte um ihren Versatz zurückgeschoben. Gibt das Bild und den größten Versatz in Pixeln zurück. */
  function straighten(img, o) {
    o = o || {}; const {width: w, height: h, data: d} = img, S = o.strips || 24, D = o.max || Math.round(h * 0.03), g = gray(img);
    let sum = 0; for (let j = 0; j < w * h; j++) sum += g[j]; const t = sum / (w * h) - 40;
    const sw = w / S, prof = [];
    for (let s = 0; s < S; s++) {
      const p = new Float32Array(h), x0 = Math.round(s * sw), x1 = Math.round((s + 1) * sw);
      for (let y = 0; y < h; y++) { let c = 0; for (let x = x0, j = y * w + x0; x < x1; x++, j++) if (g[j] < t) c++; p[y] = c; }
      const q = new Float32Array(h); for (let y = 0; y < h; y++) { let a = 0, n = 0; for (let k = -2; k <= 2; k++) { const yy = y + k; if (yy >= 0 && yy < h) { a += p[yy]; n++; } } q[y] = a / n; }
      let m = 0; for (let y = 0; y < h; y++) m += q[y]; m /= h; let e = 0; for (let y = 0; y < h; y++) { q[y] -= m; e += q[y] * q[y]; }
      prof.push({q, e});
    }
    /* Zeilenabstand schätzen: Der Versatz zwischen zwei Nachbarstreifen muss deutlich kleiner sein, sonst rutscht er eine Zeile weiter */
    const corr = (a, b, dd) => { let c = 0; for (let y = Math.max(0, -dd); y < Math.min(h, h - dd); y++) c += a[y] * b[y + dd]; return c; };
    let pitch = 0; { const all = new Float32Array(h); prof.forEach(p => { for (let y = 0; y < h; y++) all[y] += p.q[y]; });
      const c0 = corr(all, all, 0), L = Math.floor(h / 6); let l = 1;
      while (l < L && corr(all, all, l) > 0.3 * c0) l++;
      let bv = -Infinity; for (; l < L; l++) { const c = corr(all, all, l); if (c > bv) { bv = c; pitch = l; } }
      if (bv < 0.15 * c0) pitch = 0; }
    if (!pitch) return {img, shift: 0, dbg: o.debug ? {pitch: 0} : undefined};
    const lim = Math.max(2, Math.min(D, Math.round(pitch * 0.3)));
    const step = new Float32Array(S), ok = new Uint8Array(S);
    for (let s = 0; s + 1 < S; s++) {
      const a = prof[s], b = prof[s + 1]; if (a.e < 1e-3 || b.e < 1e-3) continue;
      let best = 0, bv = -Infinity;
      for (let dd = -lim; dd <= lim; dd++) { const c = corr(a.q, b.q, dd); if (c > bv) { bv = c; best = dd; } }
      if (Math.abs(best) < lim && bv / Math.sqrt(a.e * b.e) > 0.5) { step[s] = best; ok[s] = 1; }
    }
    const off = new Float32Array(S); for (let s = 1; s < S; s++) off[s] = off[s - 1] + (ok[s - 1] ? step[s - 1] : 0);
    const sorted = Array.from(off).sort((a, b) => a - b), med = sorted[S >> 1]; for (let s = 0; s < S; s++) off[s] -= med;
    const sm = off.map((v, s) => (off[Math.max(0, s - 1)] + 2 * v + off[Math.min(S - 1, s + 1)]) / 4);
    let mx = 0; for (let s = 0; s < S; s++) mx = Math.max(mx, Math.abs(sm[s]));
    const dbg = o.debug ? {pitch, lim, off: Array.from(sm).map(v => Math.round(v)), ok: Array.from(ok).join('')} : undefined;
    if (mx < 2) return {img, shift: mx, dbg};
    const out = new Uint8ClampedArray(d.length), col = new Float32Array(w);
    for (let x = 0; x < w; x++) { const f = (x + 0.5) / sw - 0.5, i = Math.max(0, Math.min(S - 1, Math.floor(f))), j = Math.min(S - 1, i + 1), u = Math.max(0, Math.min(1, f - i)); col[x] = sm[i] * (1 - u) + sm[j] * u; }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const sy = y + col[x], y0 = Math.floor(sy), v = sy - y0, k = (y * w + x) * 4;
      if (y0 < 0 || y0 + 1 >= h) { out[k] = out[k + 1] = out[k + 2] = out[k + 3] = 255; continue; }
      const a = (y0 * w + x) * 4, b = a + w * 4;
      for (let c = 0; c < 3; c++) out[k + c] = d[a + c] * (1 - v) + d[b + c] * v;
      out[k + 3] = 255;
    }
    return {img: {data: out, width: w, height: h}, shift: mx, dbg};
  }

  const api = {refine, fitLine, boxBlur, otsu, hull, bestQuad, order, detect, homography, outSize, warp, rotate, filter, straighten, polyArea, DEF};
  if (typeof module === 'object' && module.exports) module.exports = api; else root.SCAN = api;
})(typeof self !== 'undefined' ? self : this);
