/* LadderLab engine: neutral-text rung parser, Logix-style instruction set, scan simulator, grader. */
(function (G) {
  'use strict';

  // ---------- Instruction catalogue ----------
  // kind: 'in' (condition), 'out' (output, passes rung condition through), box: drawn as a box.
  // ops: operand names; ot: operand types (bit, timer, counter, tc, num, dest, lit, routine, expr)
  const I = {
    XIC: { name: 'Examine If Closed', kind: 'in', ops: ['Bit'], ot: ['bit'], cat: 'Bit' },
    XIO: { name: 'Examine If Open', kind: 'in', ops: ['Bit'], ot: ['bit'], cat: 'Bit' },
    OTE: { name: 'Output Energize', kind: 'out', ops: ['Bit'], ot: ['wbit'], cat: 'Bit' },
    OTL: { name: 'Output Latch', kind: 'out', ops: ['Bit'], ot: ['wbit'], cat: 'Bit' },
    OTU: { name: 'Output Unlatch', kind: 'out', ops: ['Bit'], ot: ['wbit'], cat: 'Bit' },
    ONS: { name: 'One Shot', kind: 'in', ops: ['Storage Bit'], ot: ['wbit'], cat: 'Bit' },
    OSR: { name: 'One Shot Rising', kind: 'out', box: true, ops: ['Storage Bit', 'Output Bit'], ot: ['wbit', 'wbit'], cat: 'Bit' },
    OSF: { name: 'One Shot Falling', kind: 'out', box: true, ops: ['Storage Bit', 'Output Bit'], ot: ['wbit', 'wbit'], cat: 'Bit' },
    TON: { name: 'Timer On Delay', kind: 'out', box: true, ops: ['Timer', 'Preset', 'Accum'], ot: ['timer', 'lit', 'lit'], st: ['EN', 'TT', 'DN'], cat: 'Timer/Counter' },
    TOF: { name: 'Timer Off Delay', kind: 'out', box: true, ops: ['Timer', 'Preset', 'Accum'], ot: ['timer', 'lit', 'lit'], st: ['EN', 'TT', 'DN'], cat: 'Timer/Counter' },
    RTO: { name: 'Retentive Timer On', kind: 'out', box: true, ops: ['Timer', 'Preset', 'Accum'], ot: ['timer', 'lit', 'lit'], st: ['EN', 'TT', 'DN'], cat: 'Timer/Counter' },
    CTU: { name: 'Count Up', kind: 'out', box: true, ops: ['Counter', 'Preset', 'Accum'], ot: ['counter', 'lit', 'lit'], st: ['CU', 'DN'], cat: 'Timer/Counter' },
    CTD: { name: 'Count Down', kind: 'out', box: true, ops: ['Counter', 'Preset', 'Accum'], ot: ['counter', 'lit', 'lit'], st: ['CD', 'DN'], cat: 'Timer/Counter' },
    RES: { name: 'Reset', kind: 'out', ops: ['Structure'], ot: ['tc'], cat: 'Timer/Counter' },
    EQU: { name: 'Equal', kind: 'in', box: true, ops: ['Source A', 'Source B'], ot: ['num', 'num'], cat: 'Compare' },
    NEQ: { name: 'Not Equal', kind: 'in', box: true, ops: ['Source A', 'Source B'], ot: ['num', 'num'], cat: 'Compare' },
    GRT: { name: 'Greater Than (A>B)', kind: 'in', box: true, ops: ['Source A', 'Source B'], ot: ['num', 'num'], cat: 'Compare' },
    GEQ: { name: 'Grtr Than or Eql (A>=B)', kind: 'in', box: true, ops: ['Source A', 'Source B'], ot: ['num', 'num'], cat: 'Compare' },
    LES: { name: 'Less Than (A<B)', kind: 'in', box: true, ops: ['Source A', 'Source B'], ot: ['num', 'num'], cat: 'Compare' },
    LEQ: { name: 'Less Than or Eql (A<=B)', kind: 'in', box: true, ops: ['Source A', 'Source B'], ot: ['num', 'num'], cat: 'Compare' },
    LIM: { name: 'Limit Test (CIRC)', kind: 'in', box: true, ops: ['Low Limit', 'Test', 'High Limit'], ot: ['num', 'num', 'num'], cat: 'Compare' },
    ADD: { name: 'Add', kind: 'out', box: true, ops: ['Source A', 'Source B', 'Dest'], ot: ['num', 'num', 'dest'], cat: 'Compute/Math' },
    SUB: { name: 'Subtract', kind: 'out', box: true, ops: ['Source A', 'Source B', 'Dest'], ot: ['num', 'num', 'dest'], cat: 'Compute/Math' },
    MUL: { name: 'Multiply', kind: 'out', box: true, ops: ['Source A', 'Source B', 'Dest'], ot: ['num', 'num', 'dest'], cat: 'Compute/Math' },
    DIV: { name: 'Divide', kind: 'out', box: true, ops: ['Source A', 'Source B', 'Dest'], ot: ['num', 'num', 'dest'], cat: 'Compute/Math' },
    MOD: { name: 'Modulo', kind: 'out', box: true, ops: ['Source A', 'Source B', 'Dest'], ot: ['num', 'num', 'dest'], cat: 'Compute/Math' },
    NEG: { name: 'Negate', kind: 'out', box: true, ops: ['Source', 'Dest'], ot: ['num', 'dest'], cat: 'Compute/Math' },
    ABS: { name: 'Absolute Value', kind: 'out', box: true, ops: ['Source', 'Dest'], ot: ['num', 'dest'], cat: 'Compute/Math' },
    CPT: { name: 'Compute', kind: 'out', box: true, ops: ['Dest', 'Expression'], ot: ['dest', 'expr'], cat: 'Compute/Math' },
    MOV: { name: 'Move', kind: 'out', box: true, ops: ['Source', 'Dest'], ot: ['num', 'dest'], cat: 'Move/Logical' },
    CLR: { name: 'Clear', kind: 'out', box: true, ops: ['Dest'], ot: ['dest'], cat: 'Move/Logical' },
    AND: { name: 'Bitwise And', kind: 'out', box: true, ops: ['Source A', 'Source B', 'Dest'], ot: ['num', 'num', 'dest'], cat: 'Move/Logical' },
    OR: { name: 'Bitwise Inclusive Or', kind: 'out', box: true, ops: ['Source A', 'Source B', 'Dest'], ot: ['num', 'num', 'dest'], cat: 'Move/Logical' },
    XOR: { name: 'Bitwise Exclusive Or', kind: 'out', box: true, ops: ['Source A', 'Source B', 'Dest'], ot: ['num', 'num', 'dest'], cat: 'Move/Logical' },
    NOT: { name: 'Bitwise Not', kind: 'out', box: true, ops: ['Source', 'Dest'], ot: ['num', 'dest'], cat: 'Move/Logical' },
    SCP: { name: 'Scale w/ Parameters', kind: 'out', box: true, ops: ['Input', 'Input Min', 'Input Max', 'Scaled Min', 'Scaled Max', 'Output'], ot: ['num', 'num', 'num', 'num', 'num', 'dest'], cat: 'Compute/Math' },
    JSR: { name: 'Jump To Subroutine', kind: 'out', box: true, ops: ['Routine Name', 'Input Par'], ot: ['routine', 'lit'], cat: 'Program Control' },
    AFI: { name: 'Always False', kind: 'in', ops: [], ot: [], cat: 'Program Control' },
    NOP: { name: 'No Operation', kind: 'out', ops: [], ot: [], cat: 'Program Control' },
  };

  const STRUCT = {
    TIMER: { PRE: 'DINT', ACC: 'DINT', EN: 'BOOL', TT: 'BOOL', DN: 'BOOL' },
    COUNTER: { PRE: 'DINT', ACC: 'DINT', CU: 'BOOL', CD: 'BOOL', DN: 'BOOL', OV: 'BOOL', UN: 'BOOL' },
  };
  const TYPES = ['BOOL', 'DINT', 'REAL', 'TIMER', 'COUNTER'];

  // ---------- Neutral text parser ----------
  // Rung: XIC(A)[XIC(B),XIO(C)]OTE(D);
  function parseRung(text) {
    let s = text.trim();
    if (s.endsWith(';')) s = s.slice(0, -1);
    let p = 0;
    function ws() { while (p < s.length && /\s/.test(s[p])) p++; }
    function seq(stops) {
      const out = [];
      for (;;) {
        ws();
        if (p >= s.length || stops.includes(s[p])) return out;
        if (s[p] === '[') {
          p++;
          const legs = [seq([',', ']'])];
          ws();
          while (s[p] === ',') { p++; legs.push(seq([',', ']'])); ws(); }
          if (s[p] !== ']') throw new Error('Missing ] to close branch');
          p++;
          out.push({ t: 'b', legs });
          continue;
        }
        const m = /^[A-Za-z_][A-Za-z0-9_]*/.exec(s.slice(p));
        if (!m) throw new Error("Unexpected '" + s[p] + "' at position " + (p + 1));
        const op = m[0].toUpperCase();
        p += m[0].length;
        ws();
        const args = [];
        if (s[p] === '(') {
          p++;
          let depth = 0, cur = '';
          for (;;) {
            if (p >= s.length) throw new Error('Missing ) after ' + op);
            const c = s[p++];
            if (c === '(') { depth++; cur += c; }
            else if (c === ')') { if (depth === 0) break; depth--; cur += c; }
            else if (c === ',' && depth === 0) { args.push(cur.trim()); cur = ''; }
            else cur += c;
          }
          if (cur.trim() !== '' || args.length) args.push(cur.trim());
        }
        if (!I[op]) throw new Error('Unknown instruction ' + op);
        out.push({ t: 'i', op, args });
      }
    }
    const elems = seq([]);
    if (p < s.length) throw new Error("Unexpected '" + s[p] + "'");
    return elems;
  }

  function seqText(elems) {
    return elems.map((e) => e.t === 'b'
      ? '[' + e.legs.map(seqText).join(',') + ']'
      : e.op + '(' + e.args.join(',') + ')').join('');
  }
  function rungText(r) { return seqText(r.elems) + ';'; }

  function parseRoutine(text) {
    // rungs separated by ';' at depth 0 (respecting parens/brackets); comments: lines starting with //
    const rungs = [];
    let comment = [];
    let buf = '';
    const lines = text.split(/\r?\n/);
    for (const line of lines) {
      const t = line.trim();
      if (t.startsWith('//')) { comment.push(t.slice(2).trim()); continue; }
      buf += ' ' + t;
      let idx;
      while ((idx = buf.indexOf(';')) >= 0) {
        const part = buf.slice(0, idx).trim();
        buf = buf.slice(idx + 1);
        rungs.push({ comment: comment.join('\n'), elems: part ? parseRung(part) : [] });
        comment = [];
      }
    }
    if (buf.trim()) rungs.push({ comment: comment.join('\n'), elems: parseRung(buf) });
    return rungs;
  }
  function routineText(rungs) {
    return rungs.map((r) => (r.comment ? r.comment.split('\n').map((c) => '// ' + c).join('\n') + '\n' : '') + rungText(r)).join('\n');
  }

  function cloneElems(e) { return JSON.parse(JSON.stringify(e, (k, v) => (k[0] === '_' ? undefined : v))); }

  // ---------- Tag database ----------
  function newVal(type, init) {
    if (type === 'TIMER') return Object.assign({ PRE: 0, ACC: 0, EN: 0, TT: 0, DN: 0 }, init || {});
    if (type === 'COUNTER') return Object.assign({ PRE: 0, ACC: 0, CU: 0, CD: 0, DN: 0, OV: 0, UN: 0 }, init || {});
    if (type === 'REAL') return Number(init || 0);
    return Number(init || 0) | 0;
  }

  const NUM_RE = /^[-+]?(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?$/;

  function resolve(tags, operand) {
    // -> {kind:'lit', v} | {kind:'tag', tag, member, bit, type}
    const s = String(operand || '').trim();
    if (NUM_RE.test(s)) return { kind: 'lit', v: Number(s), type: /[.eE]/.test(s) ? 'REAL' : 'DINT' };
    const parts = s.split('.');
    const name = parts[0];
    const t = tags[name];
    if (!t) return { kind: 'err', msg: s === '' || s === '?' ? 'Operand not set (?)' : "Tag '" + name + "' is not defined" };
    if (parts.length === 1) return { kind: 'tag', tag: t, type: t.type };
    if (parts.length > 2) return { kind: 'err', msg: "Bad operand '" + s + "'" };
    const m = parts[1].toUpperCase();
    if (/^\d+$/.test(m)) {
      if (t.type !== 'DINT') return { kind: 'err', msg: "Bit address '" + s + "' needs a DINT tag" };
      const b = Number(m);
      if (b > 31) return { kind: 'err', msg: 'Bit number must be 0-31' };
      return { kind: 'tag', tag: t, bit: b, type: 'BOOL' };
    }
    const st = STRUCT[t.type];
    if (!st || !st[m]) return { kind: 'err', msg: "'" + parts[1] + "' is not a member of " + t.type + " tag '" + name + "'" };
    return { kind: 'tag', tag: t, member: m, type: st[m] };
  }
  function rd(r) {
    if (r.kind === 'lit') return r.v;
    const t = r.tag;
    if (r.bit !== undefined) return (t.val >>> r.bit) & 1;
    if (r.member) return t.val[r.member];
    if (typeof t.val === 'object') return 0;
    return t.val;
  }
  function roundEven(x) {
    const f = Math.floor(x), d = x - f;
    if (d > 0.5) return f + 1;
    if (d < 0.5) return f;
    return f % 2 === 0 ? f : f + 1;
  }
  function wr(r, v) {
    if (r.kind !== 'tag') return;
    const t = r.tag;
    if (r.bit !== undefined) {
      if (v) t.val = (t.val | (1 << r.bit)) | 0; else t.val = (t.val & ~(1 << r.bit)) | 0;
      return;
    }
    const type = r.type;
    let nv;
    if (type === 'BOOL') nv = v ? 1 : 0;
    else if (type === 'REAL') nv = Number(v);
    else nv = Number.isInteger(v) ? (v | 0) : (roundEven(v) | 0);
    if (r.member) t.val[r.member] = nv; else t.val = nv;
  }

  // ---------- CPT expression ----------
  function evalExpr(tags, expr) {
    const s = expr;
    let p = 0;
    function ws() { while (p < s.length && /\s/.test(s[p])) p++; }
    function prim() {
      ws();
      if (s[p] === '(') { p++; const v = add(); ws(); if (s[p] !== ')') throw new Error('Missing )'); p++; return v; }
      if (s[p] === '-') { p++; return -prim(); }
      const m = /^[A-Za-z_][A-Za-z0-9_]*(\.[A-Za-z0-9_]+)?|^(\d+\.?\d*|\.\d+)/.exec(s.slice(p));
      if (!m) throw new Error('Bad expression near "' + s.slice(p, p + 6) + '"');
      p += m[0].length;
      const word = m[0].toUpperCase();
      ws();
      if (['ABS', 'SQR', 'SQRT', 'TRN'].includes(word) && s[p] === '(') {
        p++; const v = add(); ws(); if (s[p] !== ')') throw new Error('Missing )'); p++;
        if (word === 'ABS') return Math.abs(v);
        if (word === 'TRN') return Math.trunc(v);
        return Math.sqrt(v);
      }
      const r = resolve(tags, m[0]);
      if (r.kind === 'err') throw new Error(r.msg);
      return rd(r);
    }
    function mul() {
      let v = prim();
      for (;;) {
        ws();
        if (s[p] === '*') { p++; v *= prim(); }
        else if (s[p] === '/') { p++; const d = prim(); v = d === 0 ? 0 : v / d; }
        else if (/^MOD\b/i.test(s.slice(p))) { p += 3; const d = prim(); v = d === 0 ? 0 : v % d; }
        else return v;
      }
    }
    function add() {
      let v = mul();
      for (;;) {
        ws();
        if (s[p] === '+') { p++; v += mul(); }
        else if (s[p] === '-') { p++; v -= mul(); }
        else return v;
      }
    }
    const v = add();
    ws();
    if (p < s.length) throw new Error('Unexpected "' + s.slice(p) + '" in expression');
    return v;
  }
  function exprTags(expr) {
    const out = [];
    const re = /[A-Za-z_][A-Za-z0-9_]*(\.[A-Za-z0-9_]+)?/g;
    let m;
    while ((m = re.exec(expr))) {
      const w = m[0].toUpperCase();
      if (['ABS', 'SQR', 'SQRT', 'TRN', 'MOD'].includes(w)) continue;
      out.push(m[0]);
    }
    return out;
  }

  // ---------- Verify ----------
  function verify(routines, tags) {
    const errs = [];
    const names = Object.keys(routines);
    for (const rn of names) {
      routines[rn].forEach((rung, i) => {
        walk(rung.elems, (e) => {
          if (e.t === 'b') {
            if (e.legs.length < 2) errs.push({ routine: rn, rung: i, msg: 'Branch needs at least 2 legs' });
            return;
          }
          const d = I[e.op];
          if (e.args.length !== d.ops.length) {
            errs.push({ routine: rn, rung: i, msg: e.op + ' needs ' + d.ops.length + ' operand(s)' });
            return;
          }
          d.ot.forEach((ot, k) => {
            const a = e.args[k];
            const where = e.op + ' ' + d.ops[k];
            if (ot === 'lit') { if (!NUM_RE.test(a)) errs.push({ routine: rn, rung: i, msg: where + ' must be a number' }); return; }
            if (ot === 'routine') {
              if (!routines[a]) errs.push({ routine: rn, rung: i, msg: "Routine '" + a + "' does not exist" });
              else if (a === rn) errs.push({ routine: rn, rung: i, msg: 'A routine cannot JSR to itself' });
              return;
            }
            if (ot === 'expr') {
              try { const tmp = {}; for (const k2 in tags) tmp[k2] = { type: tags[k2].type, val: newVal(tags[k2].type) }; evalExpr(tmp, a || ''); }
              catch (ex) { errs.push({ routine: rn, rung: i, msg: 'CPT expression: ' + ex.message }); }
              if (!a) errs.push({ routine: rn, rung: i, msg: 'CPT expression is empty' });
              return;
            }
            const r = resolve(tags, a);
            if (r.kind === 'err') { errs.push({ routine: rn, rung: i, msg: where + ': ' + r.msg }); return; }
            const ty = r.type;
            const bad = (m) => errs.push({ routine: rn, rung: i, msg: where + ': ' + m });
            if (ot === 'bit' && ty !== 'BOOL') bad("'" + a + "' is " + ty + ', expected BOOL');
            if (ot === 'wbit') { if (r.kind === 'lit') bad('cannot write to a number'); else if (ty !== 'BOOL') bad("'" + a + "' is " + ty + ', expected BOOL'); }
            if (ot === 'timer' && ty !== 'TIMER') bad("'" + a + "' is " + ty + ', expected TIMER');
            if (ot === 'counter' && ty !== 'COUNTER') bad("'" + a + "' is " + ty + ', expected COUNTER');
            if (ot === 'tc' && ty !== 'TIMER' && ty !== 'COUNTER') bad("'" + a + "' must be a TIMER or COUNTER");
            if (ot === 'num' && (ty === 'TIMER' || ty === 'COUNTER')) bad("use a member such as '" + a + ".ACC'");
            if (ot === 'dest') {
              if (r.kind === 'lit') bad('destination cannot be a number');
              else if (ty === 'TIMER' || ty === 'COUNTER') bad("use a member such as '" + a + ".PRE'");
              else if (ty === 'BOOL') bad('destination must be DINT or REAL');
            }
          });
        });
      });
    }
    return errs;
  }

  function walk(elems, fn) {
    for (const e of elems) { fn(e); if (e.t === 'b') e.legs.forEach((l) => walk(l, fn)); }
  }

  // ---------- Simulator ----------
  class Sim {
    constructor(routines, tagDefs) {
      this.routines = routines;
      this.tagDefs = tagDefs; // [{name,type,init,...}]
      this.reset();
    }
    reset() {
      this.tags = {};
      for (const d of this.tagDefs) this.tags[d.name] = { name: d.name, type: d.type, val: newVal(d.type, d.init) };
      this.time = 0;
      this.fault = null;
      this.cache = new Map();
      // preload presets/accums from instructions (like a download)
      for (const rn in this.routines) {
        for (const rung of this.routines[rn]) {
          walk(rung.elems, (e) => {
            if (e.t !== 'i') return;
            if (['TON', 'TOF', 'RTO', 'CTU', 'CTD'].includes(e.op)) {
              const t = this.tags[e.args[0]];
              if (t && typeof t.val === 'object') {
                if (NUM_RE.test(e.args[1] || '')) t.val.PRE = Number(e.args[1]) | 0;
                if (NUM_RE.test(e.args[2] || '')) t.val.ACC = Number(e.args[2]) | 0;
              }
            }
          });
        }
      }
    }
    ref(op) {
      let r = this.cache.get(op);
      if (!r) { r = resolve(this.tags, op); this.cache.set(op, r); }
      return r;
    }
    get(name) { const r = resolve(this.tags, name); return r.kind === 'err' ? undefined : rd(r); }
    set(name, v) { const r = resolve(this.tags, name); if (r.kind !== 'err') wr(r, v); }
    scan(dt) {
      this.dt = dt;
      this.time += dt;
      this.depth = 0;
      if (this.routines.MainRoutine) this.runRoutine('MainRoutine');
    }
    runRoutine(name) {
      const rungs = this.routines[name];
      if (!rungs) { this.fault = 'JSR to missing routine ' + name; return; }
      if (++this.depth > 16) { this.fault = 'Subroutine nesting too deep'; this.depth--; return; }
      for (const r of rungs) { r._in = true; r._out = this.seq(r.elems, true); }
      this.depth--;
    }
    seq(elems, c) {
      for (const e of elems) {
        e._in = c;
        if (e.t === 'b') {
          let any = false;
          for (const l of e.legs) { const o = this.seq(l, c); l._out = o; if (o) any = true; }
          c = any;
        } else {
          c = this.exec(e, c);
        }
        e._out = c;
      }
      return c;
    }
    exec(e, c) {
      const a = e.args;
      const R = (k) => this.ref(a[k]);
      const V = (k) => rd(this.ref(a[k]));
      switch (e.op) {
        case 'XIC': return c && !!V(0);
        case 'XIO': return c && !V(0);
        case 'OTE': wr(R(0), c); return c;
        case 'OTL': if (c) wr(R(0), 1); return c;
        case 'OTU': if (c) wr(R(0), 0); return c;
        case 'ONS': { const s = V(0); wr(R(0), c); return c && !s; }
        case 'OSR': { const s = V(0); wr(R(1), c && !s); wr(R(0), c); return c; }
        case 'OSF': { const s = V(0); wr(R(1), !c && s); wr(R(0), c); return c; }
        case 'TON': case 'TOF': case 'RTO': this.timer(e.op, R(0), c); return c;
        case 'CTU': case 'CTD': {
          const r = R(0); if (r.kind !== 'tag') return c;
          const t = r.tag.val;
          const m = e.op === 'CTU' ? 'CU' : 'CD';
          if (c && !t[m]) {
            if (e.op === 'CTU') { if (t.ACC === 2147483647) { t.ACC = -2147483648; t.OV = 1; } else t.ACC++; }
            else { if (t.ACC === -2147483648) { t.ACC = 2147483647; t.UN = 1; } else t.ACC--; }
          }
          t[m] = c ? 1 : 0;
          t.DN = t.ACC >= t.PRE ? 1 : 0;
          return c;
        }
        case 'RES': {
          if (c) {
            const r = R(0); if (r.kind !== 'tag') return c;
            const t = r.tag.val;
            if (r.tag.type === 'TIMER') { t.ACC = 0; t.EN = 0; t.TT = 0; t.DN = 0; }
            else { t.ACC = 0; t.DN = 0; t.OV = 0; t.UN = 0; }
          }
          return c;
        }
        case 'EQU': return c && V(0) === V(1);
        case 'NEQ': return c && V(0) !== V(1);
        case 'GRT': return c && V(0) > V(1);
        case 'GEQ': return c && V(0) >= V(1);
        case 'LES': return c && V(0) < V(1);
        case 'LEQ': return c && V(0) <= V(1);
        case 'LIM': {
          const lo = V(0), t = V(1), hi = V(2);
          return c && (lo <= hi ? (t >= lo && t <= hi) : (t >= lo || t <= hi));
        }
        case 'ADD': if (c) wr(R(2), V(0) + V(1)); return c;
        case 'SUB': if (c) wr(R(2), V(0) - V(1)); return c;
        case 'MUL': if (c) wr(R(2), V(0) * V(1)); return c;
        case 'DIV': if (c) {
          const d = V(1), dst = R(2);
          if (d === 0) { wr(dst, 0); return c; }
          const intOps = this.isInt(R(0)) && this.isInt(R(1)) && dst.type !== 'REAL';
          wr(dst, intOps ? Math.trunc(V(0) / d) : V(0) / d);
        } return c;
        case 'MOD': if (c) { const d = V(1); wr(R(2), d === 0 ? 0 : V(0) % d); } return c;
        case 'NEG': if (c) wr(R(1), -V(0)); return c;
        case 'ABS': if (c) wr(R(1), Math.abs(V(0))); return c;
        case 'CPT': if (c) { try { wr(R(0), evalExpr(this.tags, a[1])); } catch (ex) { this.fault = ex.message; } } return c;
        case 'MOV': if (c) wr(R(1), V(0)); return c;
        case 'CLR': if (c) wr(R(0), 0); return c;
        case 'AND': if (c) wr(R(2), (V(0) & V(1)) | 0); return c;
        case 'OR': if (c) wr(R(2), (V(0) | V(1)) | 0); return c;
        case 'XOR': if (c) wr(R(2), (V(0) ^ V(1)) | 0); return c;
        case 'NOT': if (c) wr(R(1), ~V(0)); return c;
        case 'SCP': if (c) {
          const x = V(0), x0 = V(1), x1 = V(2), y0 = V(3), y1 = V(4);
          wr(R(5), x1 === x0 ? y0 : (x - x0) * (y1 - y0) / (x1 - x0) + y0);
        } return c;
        case 'JSR': if (c) this.runRoutine(a[0]); return c;
        case 'AFI': return false;
        case 'NOP': return c;
      }
      return c;
    }
    isInt(r) { return r.kind === 'lit' ? Number.isInteger(r.v) : r.type !== 'REAL'; }
    timer(op, r, c) {
      if (r.kind !== 'tag') return;
      const t = r.tag.val;
      const dt = this.dt;
      if (op === 'TON') {
        if (c) {
          t.EN = 1;
          if (!t.DN) { t.ACC += dt; if (t.ACC >= t.PRE) { t.ACC = t.PRE; t.DN = 1; } }
          t.TT = t.DN ? 0 : 1;
        } else { t.EN = 0; t.TT = 0; t.DN = 0; t.ACC = 0; }
      } else if (op === 'TOF') {
        if (c) { t.EN = 1; t.TT = 0; t.DN = 1; t.ACC = 0; }
        else {
          t.EN = 0;
          if (t.DN) { t.ACC += dt; if (t.ACC >= t.PRE) { t.ACC = t.PRE; t.DN = 0; t.TT = 0; } else t.TT = 1; }
          else t.TT = 0;
        }
      } else { // RTO
        if (c) {
          t.EN = 1;
          if (!t.DN) { t.ACC += dt; if (t.ACC >= t.PRE) { t.ACC = t.PRE; t.DN = 1; } }
          t.TT = t.DN ? 0 : 1;
        } else { t.EN = 0; t.TT = 0; if (t.ACC >= t.PRE && t.PRE >= 0) t.DN = 1; }
      }
    }
  }

  // ---------- Exercise helpers / grader ----------
  const IN_KINDS = ['pbNO', 'pbNC', 'estop', 'sw', 'sens', 'sensNC', 'ain', 'num'];
  function buildTagDefs(ex, userTags) {
    const defs = [];
    let di = 0, doo = 0, ai = 0, ao = 0;
    for (const io of ex.io || []) {
      const [name, kind, desc, opt] = io;
      const o = opt || {};
      let type = 'BOOL', alias = '', init = 0, dir = IN_KINDS.includes(kind) ? 'in' : 'out';
      if (kind === 'ain') { type = 'DINT'; alias = 'Local:3:I.Ch' + (ai++) + 'Data'; init = o.init || 0; }
      else if (kind === 'num') { type = o.real ? 'REAL' : 'DINT'; alias = 'HMI entry'; init = o.init || 0; }
      else if (kind === 'aout') { type = 'REAL'; alias = 'Local:4:O.Ch' + (ao++) + 'Data'; }
      else if (kind === 'disp') { type = o.real ? 'REAL' : 'DINT'; alias = 'HMI display'; }
      else if (dir === 'in') { alias = 'Local:1:I.Data.' + (di++); init = (kind === 'pbNC' || kind === 'estop' || kind === 'sensNC') ? 1 : 0; if (o.init !== undefined) init = o.init; }
      else { alias = 'Local:2:O.Data.' + (doo++); }
      defs.push({ name, type, desc: desc || '', alias, init, io: dir, kind, opt: o });
    }
    for (const t of ex.tags || []) {
      const [name, type, desc, init] = t;
      defs.push({ name, type, desc: desc || '', alias: '', init: init, io: 'int', kind: 'int' });
    }
    for (const t of userTags || []) {
      if (!defs.find((d) => d.name === t.name)) defs.push({ name: t.name, type: t.type, desc: t.desc || '', alias: '', init: 0, io: 'int', kind: 'user' });
    }
    return defs;
  }

  function pressVal(def, pressed) {
    if (!def) return pressed ? 1 : 0;
    if (def.kind === 'pbNC' || def.kind === 'estop' || def.kind === 'sensNC') return pressed ? 0 : 1;
    return pressed ? 1 : 0;
  }

  // opts.env(defs) may return a field environment (virtual machine, wiring faults, HMI) that sits
  // between the test script and the controller. Without it the tests drive the tags directly.
  function runTests(routines, ex, userTags, dt, opts) {
    dt = dt || 10;
    const defs = buildTagDefs(ex, userTags);
    const byName = {};
    defs.forEach((d) => { byName[d.name] = d; });
    const results = [];
    let errs;
    try { errs = verify(routines, Object.fromEntries(defs.map((d) => [d.name, { type: d.type }]))); }
    catch (e) { errs = [{ msg: e.message }]; }
    if (errs.length) return { verifyErrors: errs, results: [] };
    for (const test of ex.tests) {
      const sim = new Sim(cloneRoutines(routines), defs);
      const env = opts && opts.env ? opts.env(defs) : null;
      let pass = true, msg = '';
      const run = (ms) => {
        const n = Math.max(1, Math.round(ms / dt));
        for (let k = 0; k < n; k++) { if (env) env.pre(sim, dt); sim.scan(dt); if (env) env.post(sim, dt); if (sim.fault) return; }
      };
      const wr = (n, v) => { if (env && env.isField(n)) env.setField(n, v); else sim.set(n, v); };
      run(dt);
      const steps = test.script.split(';').map((x) => x.trim()).filter(Boolean);
      for (const st of steps) {
        const [cmd, ...rest] = st.split(/\s+/);
        const arg = rest.join(' ');
        if (cmd === 'wait') run(Number(arg));
        else if (cmd === 'press') wr(arg, pressVal(byName[arg], true));
        else if (cmd === 'release') wr(arg, pressVal(byName[arg], false));
        else if (cmd === 'tap') { wr(arg, pressVal(byName[arg], true)); run(100); wr(arg, pressVal(byName[arg], false)); run(100); }
        else if (cmd === 'pulse') {
          const [nm, cnt] = rest; const n = Number(cnt || 1);
          for (let k = 0; k < n; k++) { wr(nm, pressVal(byName[nm], true)); run(60); wr(nm, pressVal(byName[nm], false)); run(60); }
        }
        else if (cmd === 'on') wr(arg, 1);
        else if (cmd === 'off') wr(arg, 0);
        else if (cmd === 'set') { const [n, v] = arg.split('='); wr(n.trim(), Number(v)); }
        else if (env && env.cmd && cmd !== 'expect') {
          const r = env.cmd(cmd, arg, { sim, run, wr });
          if (r !== true) { pass = false; msg = typeof r === 'string' ? r : 'bad test step ' + st; break; }
        }
        else if (cmd === 'expect') {
          const m = /^(\S+?)\s*(>=|<=|!=|=|>|<|~)\s*(\S+)$/.exec(arg);
          if (!m) { pass = false; msg = 'bad test step ' + st; break; }
          const [, n, opr, vs] = m;
          const v = Number(vs);
          const got = env && env.owns(n) ? env.get(n) : sim.get(n);
          let ok;
          if (got === undefined) ok = false;
          else if (opr === '=') ok = got === v || Math.abs(got - v) < 1e-6;
          else if (opr === '!=') ok = got !== v;
          else if (opr === '>') ok = got > v;
          else if (opr === '<') ok = got < v;
          else if (opr === '>=') ok = got >= v;
          else if (opr === '<=') ok = got <= v;
          else ok = Math.abs(got - v) <= Math.max(0.05, Math.abs(v) * 0.01);
          if (!ok) {
            pass = false;
            const shown = got === undefined ? '(missing tag)' : (Number.isInteger(got) ? got : got.toFixed(3));
            msg = 'expected ' + n + ' ' + opr + ' ' + vs + ' but it was ' + shown + ' at t=' + (sim.time / 1000).toFixed(2) + ' s';
            break;
          }
        }
        if (sim.fault) { pass = false; msg = 'Controller fault: ' + sim.fault; break; }
      }
      results.push({ name: test.name, pass, msg });
    }
    return { verifyErrors: [], results };
  }

  function cloneRoutines(rs) {
    const o = {};
    for (const k in rs) o[k] = rs[k].map((r) => ({ comment: r.comment, elems: cloneElems(r.elems) }));
    return o;
  }

  G.LL = { I, STRUCT, TYPES, parseRung, parseRoutine, rungText, routineText, seqText, verify, Sim, buildTagDefs, runTests, pressVal, resolve, rd, walk, cloneElems, cloneRoutines, NUM_RE, IN_KINDS };
  if (typeof module !== 'undefined') module.exports = G.LL;
})(typeof window !== 'undefined' ? window : globalThis);
