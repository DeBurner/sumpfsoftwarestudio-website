/* Datumsrechnung ohne Oberfläche. Alle Daten sind reine Kalendertage (UTC-Mitternacht), damit Sommerzeit nichts verschiebt. */
(function (root) {
  'use strict';
  var DAY = 86400000;
  function mk(y, m, d) { var t = new Date(0); t.setUTCFullYear(y, m - 1, d); return t; }
  function parse(s) {                      /* "2026-12-15" */
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || '')); if (!m) return null;
    var y = +m[1], mo = +m[2], d = +m[3], t = mk(y, mo, d);
    return (t.getUTCFullYear() === y && t.getUTCMonth() === mo - 1 && t.getUTCDate() === d) ? t : null;
  }
  function iso(t) { return String(t.getUTCFullYear()).padStart(4, '0') + '-' + String(t.getUTCMonth() + 1).padStart(2, '0') + '-' + String(t.getUTCDate()).padStart(2, '0'); }
  function today() { var n = new Date(); return mk(n.getFullYear(), n.getMonth() + 1, n.getDate()); }
  function dim(y, m) { return mk(y, m + 2, 0).getUTCDate(); }                    /* m = 0..11 */
  function days(a, b) { return Math.round((b - a) / DAY); }
  function addDays(t, n) { return new Date(t.getTime() + n * DAY); }
  function addMonths(t, n) {
    var y = t.getUTCFullYear(), m = t.getUTCMonth() + n, d = t.getUTCDate();
    y += Math.floor(m / 12); m = ((m % 12) + 12) % 12;
    return mk(y, m + 1, Math.min(d, dim(y, m)));
  }
  /* Kalendarische Differenz a <= b in Jahren, Monaten, Tagen */
  function ymd(a, b) {
    var n = (b.getUTCFullYear() - a.getUTCFullYear()) * 12 + b.getUTCMonth() - a.getUTCMonth();
    if (addMonths(a, n) > b) n--;
    return {y: Math.floor(n / 12), m: n % 12, d: days(addMonths(a, n), b)};
  }
  function easter(y) {
    var a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3),
      h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451),
      mo = Math.floor((h + l - 7 * m + 114) / 31), da = ((h + l - 7 * m + 114) % 31) + 1;
    return mk(y, mo, da);
  }
  var cache = {};
  var LAENDER = [['DE', 'Nur bundesweite Feiertage'], ['BW', 'Baden-Württemberg'], ['BY', 'Bayern'], ['BE', 'Berlin'], ['BB', 'Brandenburg'], ['HB', 'Bremen'], ['HH', 'Hamburg'],
    ['HE', 'Hessen'], ['MV', 'Mecklenburg-Vorpommern'], ['NI', 'Niedersachsen'], ['NW', 'Nordrhein-Westfalen'], ['RP', 'Rheinland-Pfalz'], ['SL', 'Saarland'],
    ['SN', 'Sachsen'], ['ST', 'Sachsen-Anhalt'], ['SH', 'Schleswig-Holstein'], ['TH', 'Thüringen']];
  function land(l) { return l === true || !l ? 'DE' : String(l); }
  /* Gesetzliche Feiertage als {iso: Name}. land = Kürzel eines Bundeslands, sonst nur die bundesweiten.
     Nicht enthalten: Feiertage, die nur in einzelnen Gemeinden gelten (zum Beispiel Mariä Himmelfahrt in Bayern, Augsburger Friedensfest). */
  function holidays(y, l) {
    l = land(l); var key = y + l; if (cache[key]) return cache[key];
    var e = easter(y), s = {};
    function add(t, name, only) { if (!only || only.indexOf(l) >= 0) s[iso(t)] = name; }
    add(mk(y, 1, 1), 'Neujahr'); add(mk(y, 1, 6), 'Heilige Drei Könige', ['BW', 'BY', 'ST']);
    if (y >= 2019) add(mk(y, 3, 8), 'Internationaler Frauentag', ['BE'].concat(y >= 2023 ? ['MV'] : []));
    add(addDays(e, -2), 'Karfreitag'); add(addDays(e, 1), 'Ostermontag'); add(mk(y, 5, 1), 'Tag der Arbeit');
    add(addDays(e, 39), 'Christi Himmelfahrt'); add(addDays(e, 50), 'Pfingstmontag');
    add(addDays(e, 60), 'Fronleichnam', ['BW', 'BY', 'HE', 'NW', 'RP', 'SL']);
    add(mk(y, 8, 15), 'Mariä Himmelfahrt', ['SL']);
    if (y >= 2019) add(mk(y, 9, 20), 'Weltkindertag', ['TH']);
    add(mk(y, 10, 3), 'Tag der Deutschen Einheit');
    add(mk(y, 10, 31), 'Reformationstag', ['BB', 'MV', 'SN', 'ST', 'TH'].concat(y >= 2018 ? ['HB', 'HH', 'NI', 'SH'] : []));
    add(mk(y, 11, 1), 'Allerheiligen', ['BW', 'BY', 'NW', 'RP', 'SL']);
    var bb = mk(y, 11, 22); while (bb.getUTCDay() !== 3) bb = addDays(bb, -1);
    add(bb, 'Buß- und Bettag', ['SN']);
    add(mk(y, 12, 25), '1. Weihnachtstag'); add(mk(y, 12, 26), '2. Weihnachtstag');
    return cache[key] = s;
  }
  function isWork(t, hol) {
    var w = t.getUTCDay(); if (w === 0 || w === 6) return false;
    return !(hol && holidays(t.getUTCFullYear(), hol)[iso(t)]);
  }
  /* Werktage von a (einschließlich) bis b (ausschließlich); b < a ergibt negativ */
  function workdays(a, b, withHol) {
    var sign = 1; if (b < a) { var x = a; a = b; b = x; sign = -1; }
    var n = days(a, b), full = Math.floor(n / 7), cnt = full * 5, cur = addDays(a, full * 7), i;
    for (i = 0; i < n - full * 7; i++) { if (isWork(cur, false)) cnt++; cur = addDays(cur, 1); }
    if (withHol) {
      for (var y = a.getUTCFullYear(); y <= b.getUTCFullYear(); y++) {
        var h = holidays(y, withHol); Object.keys(h).forEach(function (k) { var t = parse(k); if (t >= a && t < b && isWork(t, false)) cnt--; });
      }
    }
    return sign * cnt;
  }
  function addWork(t, n, withHol) {
    var step = n < 0 ? -1 : 1, left = Math.abs(n), cur = t;
    while (left > 0) { cur = addDays(cur, step); if (isWork(cur, withHol)) left--; }
    return cur;
  }
  function isoWeek(t) {
    var d = new Date(t.getTime()), wd = (d.getUTCDay() + 6) % 7; d.setUTCDate(d.getUTCDate() - wd + 3);
    var first = new Date(Date.UTC(d.getUTCFullYear(), 0, 4)); first.setUTCDate(first.getUTCDate() - ((first.getUTCDay() + 6) % 7) + 3);
    return {week: 1 + Math.round((d - first) / (7 * DAY)), year: d.getUTCFullYear()};
  }
  var WT = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
  var MON = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
  function long(t) { return WT[t.getUTCDay()] + ', ' + t.getUTCDate() + '. ' + MON[t.getUTCMonth()] + ' ' + t.getUTCFullYear(); }
  function short(t) { return String(t.getUTCDate()).padStart(2, '0') + '.' + String(t.getUTCMonth() + 1).padStart(2, '0') + '.' + t.getUTCFullYear(); }
  /* Alter: geboren a, Stichtag b */
  function age(a, b) {
    var r = ymd(a, b), next = mk(b.getUTCFullYear(), a.getUTCMonth() + 1, Math.min(a.getUTCDate(), dim(b.getUTCFullYear(), a.getUTCMonth())));
    if (next <= b && !(next.getTime() === b.getTime())) { var y = b.getUTCFullYear() + 1; next = mk(y, a.getUTCMonth() + 1, Math.min(a.getUTCDate(), dim(y, a.getUTCMonth()))); }
    return {y: r.y, m: r.m, d: r.d, total: days(a, b), next: next, untilNext: days(b, next), nextAge: next.getUTCFullYear() - a.getUTCFullYear()};
  }
  /* Infos zu einem Tag */
  function info(t) {
    var y = t.getUTCFullYear(), start = mk(y, 1, 1), leap = dim(y, 1) === 29, w = isoWeek(t), n = days(start, t) + 1;
    return {weekday: WT[t.getUTCDay()], week: w.week, weekYear: w.year, dayOfYear: n, daysInYear: leap ? 366 : 365, daysLeft: (leap ? 366 : 365) - n,
      quarter: Math.floor(t.getUTCMonth() / 3) + 1, leap: leap, easter: easter(y)};
  }
  /* Nächster Feiertag ab t (einschließlich) */
  function nextHoliday(t, l) {
    for (var y = t.getUTCFullYear(); y <= t.getUTCFullYear() + 1; y++) {
      var h = holidays(y, l), ks = Object.keys(h).sort();
      for (var i = 0; i < ks.length; i++) { var d = parse(ks[i]); if (d >= t) return {date: d, name: h[ks[i]]}; }
    }
    return null;
  }
  var API = {LAENDER: LAENDER, info: info, nextHoliday: nextHoliday, parse: parse, iso: iso, today: today, days: days, addDays: addDays, addMonths: addMonths, ymd: ymd, easter: easter, holidays: holidays,
    workdays: workdays, addWork: addWork, isoWeek: isoWeek, long: long, short: short, age: age, WT: WT, dim: dim};
  root.DATUM = API;
  if (typeof module !== 'undefined') module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
