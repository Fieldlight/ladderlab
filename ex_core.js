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
  // Separate exercise registries for the other trainer modes (ids get a prefix: M1.1, T1.1, H1.1)
  X.registry = function (prefix) {
    const R = { prefix, levels: [], list: [] };
    R.level = function (n, name, blurb) { R.cur = { n, name, blurb, ex: [] }; R.levels.push(R.cur); };
    R.add = function (o) {
      o.level = R.cur.n;
      o.num = R.cur.ex.length + 1;
      o.id = prefix + R.cur.n + '.' + o.num;
      o.tests = (o.tests || []).map((t) => (Array.isArray(t) ? { name: t[0], script: t[1] } : t));
      if (typeof o.solution === 'string') o.solution = { MainRoutine: o.solution };
      if (typeof o.starter === 'string') o.starter = { MainRoutine: o.starter };
      R.cur.ex.push(o);
      R.list.push(o);
      return o;
    };
    return R;
  };
  G.LLREG = { vm: X.registry('M'), ts: X.registry('T'), hmi: X.registry('H') };
  if (typeof module !== 'undefined') module.exports = X;
})(typeof window !== 'undefined' ? window : globalThis);
