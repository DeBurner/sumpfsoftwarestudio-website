/* Prozentrechnung ohne Oberfläche. */
(function (root) {
  'use strict';
  var bad = function (x) { return typeof x !== 'number' || !isFinite(x); };
  var P = {
    /* p % von base */
    von: function (p, base) { if (bad(p) || bad(base)) return null; return {wert: base * p / 100, rest: base - base * p / 100, plus: base + base * p / 100}; },
    /* a ist wie viel Prozent von b */
    anteil: function (a, b) { if (bad(a) || bad(b)) return null; if (b === 0) return {fehler: 'Durch 0 lässt sich nicht teilen. Der Grundwert darf nicht 0 sein.'}; return {prozent: a / b * 100}; },
    /* Veränderung von a auf b in Prozent */
    aenderung: function (a, b) {
      if (bad(a) || bad(b)) return null;
      if (a === 0) return {fehler: 'Vom Startwert 0 lässt sich keine Veränderung in Prozent berechnen.'};
      return {prozent: (b - a) / Math.abs(a) * 100, diff: b - a};
    },
    /* Preis um p % senken (-1) oder erhöhen (+1) */
    preis: function (preis, p, vorzeichen) {
      if (bad(preis) || bad(p)) return null;
      var d = preis * p / 100; return {neu: preis + vorzeichen * d, diff: d};
    },
    /* netto -> brutto */
    brutto: function (netto, satz) { if (bad(netto) || bad(satz)) return null; var m = netto * satz / 100; return {netto: netto, steuer: m, brutto: netto + m}; },
    /* brutto -> netto */
    netto: function (brutto, satz) { if (bad(brutto) || bad(satz)) return null; var n = brutto / (1 + satz / 100); return {netto: n, steuer: brutto - n, brutto: brutto}; },
    /* a ist p % von ? (Grundwert gesucht) */
    grundwert: function (a, p) {
      if (bad(a) || bad(p)) return null; if (p === 0) return {fehler: 'Bei 0 % lässt sich der Grundwert nicht bestimmen.'};
      return {basis: a / p * 100};
    }
  };
  root.PCT = P;
  if (typeof module !== 'undefined') module.exports = P;
})(typeof window !== 'undefined' ? window : globalThis);
