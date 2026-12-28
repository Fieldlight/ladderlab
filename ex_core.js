/* Exercise registry + helpers */
(function (G) {
  const X = G.LLX = { levels: [], list: [] };
  X.level = function (n, name, blurb) { X.cur = { n, name, blurb, ex: [] }; X.levels.push(X.cur); };
  X.add = function (o) {
    o.level = X.cur.n;
    o.num = X.cur.ex.length + 1;
    o.id = X.cur.n + '.' + o.num;
    o.tests = (o.tests || []).map((t) => (Array.isArray(t) ? { name: t[0], script: t[1] } : t));
    if (typeof o.solution === 'string') o.solution = { MainRoutine: o.solution };
    if (typeof o.starter === 'string') o.starter = { MainRoutine: o.starter };
    X.cur.ex.push(o);
    X.list.push(o);
    return o;
  };
  // seal-in helper: [XIC(start),XIC(out)]XIC(stop)OTE(out);
  X.seal = (start, stop, out, extra) => '[XIC(' + start + '),XIC(' + out + ')]XIC(' + stop + ')' + (extra || '') + 'OTE(' + out + ');';
  // standard seal-in tests for NC stop
  X.sealTests = (start, stop, out) => [
    [out + ' off at power-up', 'wait 200;expect ' + out + '=0'],
    ['Tap ' + start + ' latches ' + out, 'tap ' + start + ';wait 200;expect ' + out + '=1'],
    [out + ' stays on after ' + start + ' released', 'tap ' + start + ';wait 1000;expect ' + out + '=1'],
    ['Tap ' + stop + ' drops ' + out, 'tap ' + start + ';wait 200;tap ' + stop + ';wait 200;expect ' + out + '=0'],
    [stop + ' held beats ' + start, 'press ' + stop + ';press ' + start + ';wait 200;expect ' + out + '=0'],
  ];
  if (typeof module !== 'undefined') module.exports = X;
})(typeof window !== 'undefined' ? window : globalThis);
