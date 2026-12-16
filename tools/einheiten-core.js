/* Einheiten-Umrechnung ohne Oberfläche. Faktor = Menge der Basiseinheit pro Einheit. */
(function (root) {
  'use strict';
  var CATS = [
    {id: 'laenge', name: 'Länge', base: 'm', units: [
      ['km', 'Kilometer', 1000], ['m', 'Meter', 1], ['dm', 'Dezimeter', 0.1], ['cm', 'Zentimeter', 0.01], ['mm', 'Millimeter', 0.001],
      ['mi', 'Meile', 1609.344], ['yd', 'Yard', 0.9144], ['ft', 'Fuß', 0.3048], ['in', 'Zoll (Inch)', 0.0254], ['sm', 'Seemeile', 1852]],
     quick: [['cm', 'in'], ['m', 'ft'], ['km', 'mi'], ['mm', 'in']]},
    {id: 'gewicht', name: 'Gewicht', base: 'kg', units: [
      ['t', 'Tonne', 1000], ['kg', 'Kilogramm', 1], ['g', 'Gramm', 0.001], ['mg', 'Milligramm', 0.000001],
      ['lb', 'Pfund (lb)', 0.45359237], ['oz', 'Unze (oz)', 0.028349523125], ['st', 'Stone', 6.35029318], ['pfd', 'Pfund (500 g)', 0.5], ['ct', 'Karat', 0.0002]],
     quick: [['kg', 'lb'], ['g', 'oz'], ['kg', 'st'], ['g', 'pfd']]},
    {id: 'temp', name: 'Temperatur', special: true, units: [['C', 'Grad Celsius (°C)'], ['F', 'Grad Fahrenheit (°F)'], ['K', 'Kelvin (K)']],
     quick: [['C', 'F'], ['F', 'C'], ['C', 'K']]},
    {id: 'volumen', name: 'Volumen', base: 'l', units: [
      ['m3', 'Kubikmeter', 1000], ['l', 'Liter', 1], ['dl', 'Deziliter', 0.1], ['cl', 'Zentiliter', 0.01], ['ml', 'Milliliter', 0.001],
      ['gal', 'Gallone (US)', 3.785411784], ['galuk', 'Gallone (UK)', 4.54609], ['qt', 'Quart (US)', 0.946352946], ['pt', 'Pint (US)', 0.473176473], ['floz', 'Flüssigunze (US)', 0.0295735295625], ['cup', 'Cup (US)', 0.2365882365], ['tbsp', 'Esslöffel (15 ml)', 0.015], ['tsp', 'Teelöffel (5 ml)', 0.005]],
     quick: [['l', 'gal'], ['ml', 'floz'], ['l', 'cup'], ['ml', 'tbsp']]},
    {id: 'flaeche', name: 'Fläche', base: 'm2', units: [
      ['km2', 'Quadratkilometer', 1e6], ['ha', 'Hektar', 10000], ['a', 'Ar', 100], ['m2', 'Quadratmeter', 1], ['cm2', 'Quadratzentimeter', 0.0001],
      ['sqmi', 'Quadratmeile', 2589988.110336], ['ac', 'Acre', 4046.8564224], ['sqft', 'Quadratfuß', 0.09290304], ['sqin', 'Quadratzoll', 0.00064516]],
     quick: [['m2', 'sqft'], ['ha', 'ac'], ['km2', 'sqmi'], ['m2', 'ha']]},
    {id: 'tempo', name: 'Geschwindigkeit', base: 'ms', units: [
      ['kmh', 'km/h', 1 / 3.6], ['ms', 'm/s', 1], ['mph', 'mph (Meilen/h)', 0.44704], ['kn', 'Knoten', 1852 / 3600], ['fts', 'ft/s', 0.3048]],
     quick: [['kmh', 'mph'], ['kmh', 'ms'], ['kn', 'kmh']]},
    {id: 'daten', name: 'Daten', base: 'B', units: [
      ['bit', 'Bit', 0.125], ['B', 'Byte', 1], ['KB', 'Kilobyte (1000 B)', 1e3], ['MB', 'Megabyte', 1e6], ['GB', 'Gigabyte', 1e9], ['TB', 'Terabyte', 1e12],
      ['KiB', 'Kibibyte (1024 B)', 1024], ['MiB', 'Mebibyte', 1048576], ['GiB', 'Gibibyte', 1073741824], ['TiB', 'Tebibyte', 1099511627776]],
     quick: [['GB', 'MB'], ['MB', 'KB'], ['GB', 'GiB'], ['MB', 'MiB']]},
    {id: 'zeit', name: 'Zeit', base: 's', units: [
      ['w', 'Woche', 604800], ['d', 'Tag', 86400], ['h', 'Stunde', 3600], ['min', 'Minute', 60], ['s', 'Sekunde', 1], ['ms2', 'Millisekunde', 0.001]],
     quick: [['h', 'min'], ['d', 'h'], ['w', 'd'], ['min', 's']]},
    {id: 'druck', name: 'Druck', base: 'Pa', units: [
      ['bar', 'Bar', 1e5], ['mbar', 'Millibar', 100], ['hpa', 'Hektopascal', 100], ['kpa', 'Kilopascal', 1000], ['mpa', 'Megapascal', 1e6], ['pa', 'Pascal', 1],
      ['psi', 'psi (Pfund pro Zoll²)', 6894.757293168], ['atm', 'Atmosphäre', 101325], ['mmhg', 'mmHg (Torr)', 133.322387415], ['inhg', 'inHg', 3386.38864]],
     quick: [['bar', 'psi'], ['hpa', 'inhg'], ['bar', 'kpa'], ['atm', 'bar']]},
    {id: 'energie', name: 'Energie', base: 'J', units: [
      ['kwh', 'Kilowattstunde', 3.6e6], ['wh', 'Wattstunde', 3600], ['mj', 'Megajoule', 1e6], ['kj', 'Kilojoule', 1000], ['j', 'Joule', 1],
      ['kcal', 'Kilokalorie (kcal)', 4184], ['cal', 'Kalorie (cal)', 4.184], ['btu', 'BTU', 1055.05585262]],
     quick: [['kcal', 'kj'], ['kwh', 'mj'], ['wh', 'kj'], ['btu', 'kwh']]},
    {id: 'leistung', name: 'Leistung', base: 'W', units: [
      ['mw', 'Megawatt', 1e6], ['kw', 'Kilowatt', 1000], ['w', 'Watt', 1], ['ps', 'PS (Pferdestärke)', 735.49875], ['hp', 'hp (mechanisch)', 745.69987158], ['btuh', 'BTU pro Stunde', 0.29307107]],
     quick: [['ps', 'kw'], ['kw', 'ps'], ['hp', 'kw'], ['btuh', 'w']]},
    {id: 'verbrauch', name: 'Spritverbrauch', special: 'cons', units: [['l100', 'Liter pro 100 km'], ['kml', 'km pro Liter'], ['mpgus', 'mpg (US)'], ['mpguk', 'mpg (UK)']],
     quick: [['l100', 'mpgus'], ['mpgus', 'l100'], ['l100', 'mpguk'], ['l100', 'kml']]}
  ];
  var MPG_US = 235.214583333, MPG_UK = 282.480936;
  function cat(id) { for (var i = 0; i < CATS.length; i++) if (CATS[i].id === id) return CATS[i]; return null; }
  function toK(v, u) { return u === 'C' ? v + 273.15 : u === 'F' ? (v - 32) * 5 / 9 + 273.15 : v; }
  function fromK(k, u) { return u === 'C' ? k - 273.15 : u === 'F' ? (k - 273.15) * 9 / 5 + 32 : k; }
  function toL100(v, u) { return u === 'l100' ? v : u === 'kml' ? 100 / v : u === 'mpgus' ? MPG_US / v : MPG_UK / v; }
  function fromL100(l, u) { return u === 'l100' ? l : u === 'kml' ? 100 / l : u === 'mpgus' ? MPG_US / l : MPG_UK / l; }
  function convert(catId, value, from, to) {
    var c = cat(catId); if (!c || typeof value !== 'number' || !isFinite(value)) return NaN;
    if (c.special === 'cons') { if (value <= 0) return NaN; return fromL100(toL100(value, from), to); }
    if (c.special) { var k = toK(value, from); if (k < 0) return NaN; return fromK(k, to); }
    var f = null, t = null;
    c.units.forEach(function (u) { if (u[0] === from) f = u[2]; if (u[0] === to) t = u[2]; });
    if (f == null || t == null) return NaN;
    return value * f / t;
  }
  function all(catId, value, from) { var c = cat(catId); return c.units.map(function (u) { return {id: u[0], name: u[1], value: convert(catId, value, from, u[0])}; }); }
  var API = {CATS: CATS, cat: cat, convert: convert, all: all};
  root.UNITS = API;
  if (typeof module !== 'undefined') module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
