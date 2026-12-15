/* Kleine gemeinsame Helfer der Tool-Apps (ohne Abhängigkeiten, ohne Netz). */
export const Fragment = ({children}) => children;
export const fmtBytes = b => b < 1024 ? b + ' B' : b < 1048576 ? Math.round(b / 1024) + ' KB' : (b / 1048576).toFixed(2).replace('.', ',') + ' MB';
export const baseName = n => n.replace(/\.[^.]+$/, '');
export const rd = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
export const wr = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };

export function save(blob, name) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

/* In die Zwischenablage kopieren (nur schreiben, nie lesen). Gibt true zurück, wenn es geklappt hat. */
export async function copyText(t) {
  try { if (navigator.clipboard && window.isSecureContext) { await navigator.clipboard.writeText(t); return true; } } catch (e) {}
  try {
    const a = document.createElement('textarea'); a.value = t; a.setAttribute('readonly', ''); a.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0';
    document.body.appendChild(a); a.select(); a.setSelectionRange(0, t.length); const ok = document.execCommand('copy'); a.remove(); return ok;
  } catch (e) { return false; }
}

/* Zahlen in deutscher Schreibweise lesen: "1.234,56", "12,5", "1234.5", "-3". Leer oder unlesbar = NaN. */
export function parseNum(s) {
  s = String(s == null ? '' : s).trim().replace(/[\s '’]/g, '').replace(/^\+/, '');
  if (!s || !/^-?[\d.,]+$/.test(s)) return NaN;
  const dots = (s.match(/\./g) || []).length, commas = (s.match(/,/g) || []).length;
  if (commas > 1 && dots === 0) return NaN;
  if (commas === 1) s = s.replace(/\./g, '').replace(',', '.');
  else if (dots > 1) { if (!/^-?\d{1,3}(\.\d{3})+$/.test(s)) return NaN; s = s.replace(/\./g, ''); }
  else if (dots === 1 && /^-?\d{1,3}\.\d{3}$/.test(s)) s = s.replace('.', '');
  const n = Number(s);
  return isFinite(n) ? n : NaN;
}
/* Zahl schön ausgeben, höchstens d Nachkommastellen, deutsche Schreibweise. */
export function fmtNum(n, d = 2) {
  if (!isFinite(n)) return '–';
  if (Math.abs(n) < 1e-12) n = 0;
  const abs = Math.abs(n);
  if (abs !== 0 && (abs >= 1e15 || abs < 1e-6)) return n.toExponential(Math.min(d, 6)).replace('.', ',').replace('e+', ' · 10^').replace('e', ' · 10^');
  return new Intl.NumberFormat('de-DE', {maximumFractionDigits: d}).format(+n.toFixed(Math.min(d, 12)));
}
