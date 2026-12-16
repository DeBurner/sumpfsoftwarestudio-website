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
    /* Zwei Rabatte hintereinander */
    doppelt: function (preis, p1, p2) {
      if (bad(preis) || bad(p1) || bad(p2)) return null;
      var neu = preis * (1 - p1 / 100) * (1 - p2 / 100);
      return {neu: neu, gespart: preis - neu, gesamt: preis === 0 ? 0 : (1 - neu / preis) * 100};
    },
    /* Einkaufspreis und Verkaufspreis: Gewinn, Marge (vom Verkauf) und Aufschlag (auf den Einkauf) */
    marge: function (ek, vk) {
      if (bad(ek) || bad(vk)) return null;
      if (vk === 0) return {fehler: 'Der Verkaufspreis darf nicht 0 sein.'};
      if (ek === 0) return {fehler: 'Der Einkaufspreis darf nicht 0 sein.'};
      return {gewinn: vk - ek, marge: (vk - ek) / vk * 100, aufschlag: (vk - ek) / ek * 100};
    },
    /* Zinseszins mit Startkapital, Zins pro Jahr, Jahren und monatlicher Sparrate (Einzahlung am Monatsende) */
    zins: function (k, p, jahre, rate) {
      if (bad(k) || bad(p) || bad(jahre) || bad(rate)) return null;
      if (jahre < 0 || jahre > 100) return {fehler: 'Die Laufzeit muss zwischen 0 und 100 Jahren liegen.'};
      var r = Math.pow(1 + p / 100, 1 / 12) - 1, n = Math.round(jahre * 12), end = k, einz = k, i;
      for (i = 0; i < n; i++) { end = end * (1 + r) + rate; einz += rate; }
      return {ende: end, eingezahlt: einz, zinsen: end - einz};
    },
    /* Rechnung teilen mit Trinkgeld */
    teilen: function (betrag, tip, personen) {
      if (bad(betrag) || bad(tip) || bad(personen)) return null;
      if (personen < 1 || personen !== Math.floor(personen)) return {fehler: 'Die Zahl der Personen muss eine ganze Zahl ab 1 sein.'};
      var t = betrag * tip / 100, g = betrag + t; return {trinkgeld: t, gesamt: g, proKopf: g / personen};
    },
    /* a ist p % von ? (Grundwert gesucht) */
    grundwert: function (a, p) {
      if (bad(a) || bad(p)) return null; if (p === 0) return {fehler: 'Bei 0 % lässt sich der Grundwert nicht bestimmen.'};
      return {basis: a / p * 100};
    }
  };
  root.PCT = P;
  if (typeof module !== 'undefined') module.exports = P;
})(typeof window !== 'undefined' ? window : globalThis);
