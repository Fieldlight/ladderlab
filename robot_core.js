/* LadderLab robot core: generic 6-axis arm kinematics, FANUC-style TP and KUKA-style KRL
   compilers, interpreter, work-cell simulation and grader helpers. No DOM here. */
(function (G) {
  'use strict';
  const D = Math.PI / 180;
  // ------------------------------------------------------------------ math
  const rx = (a) => { const c = Math.cos(a), s = Math.sin(a); return [[1, 0, 0], [0, c, -s], [0, s, c]]; };
  const ry = (a) => { const c = Math.cos(a), s = Math.sin(a); return [[c, 0, s], [0, 1, 0], [-s, 0, c]]; };
  const rz = (a) => { const c = Math.cos(a), s = Math.sin(a); return [[c, -s, 0], [s, c, 0], [0, 0, 1]]; };
  function mm(A, B) { const C = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) C[i][j] = A[i][0] * B[0][j] + A[i][1] * B[1][j] + A[i][2] * B[2][j]; return C; }
  const mv = (A, v) => [A[0][0] * v[0] + A[0][1] * v[1] + A[0][2] * v[2], A[1][0] * v[0] + A[1][1] * v[1] + A[1][2] * v[2], A[2][0] * v[0] + A[2][1] * v[1] + A[2][2] * v[2]];
  const tr = (A) => [[A[0][0], A[1][0], A[2][0]], [A[0][1], A[1][1], A[2][1]], [A[0][2], A[1][2], A[2][2]]];
  const va = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const vs = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const vk = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
  const vd = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const vx = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const vl = (a) => Math.hypot(a[0], a[1], a[2]);
  const I3 = () => [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  const col = (R, i) => [R[0][i], R[1][i], R[2][i]];
  function wprR(w, p, r) { return mm(rz(r * D), mm(ry(p * D), rx(w * D))); }
  function Rwpr(R) {
    const p = Math.atan2(-R[2][0], Math.hypot(R[0][0], R[1][0]));
    let w, r;
    if (Math.abs(Math.cos(p)) < 1e-6) { w = 0; r = Math.atan2(-R[0][1], R[1][1]); } else { w = Math.atan2(R[2][1], R[2][2]); r = Math.atan2(R[1][0], R[0][0]); }
    return [w / D, p / D, r / D];
  }
  const fmul = (A, B) => ({ R: mm(A.R, B.R), t: va(mv(A.R, B.t), A.t) });
  const finv = (A) => { const Rt = tr(A.R); return { R: Rt, t: vk(mv(Rt, A.t), -1) }; };
  const poseF = (p) => ({ R: wprR(p.w || 0, p.p || 0, p.r || 0), t: [p.x || 0, p.y || 0, p.z || 0] });
  const Fpose = (f) => { const a = Rwpr(f.R); return { x: f.t[0], y: f.t[1], z: f.t[2], w: a[0], p: a[1], r: a[2] }; };
  const IDF = () => ({ R: I3(), t: [0, 0, 0] });
  function Rq(R) {
    const t0 = R[0][0] + R[1][1] + R[2][2]; let w, x, y, z, s;
    if (t0 > 0) { s = Math.sqrt(t0 + 1) * 2; w = 0.25 * s; x = (R[2][1] - R[1][2]) / s; y = (R[0][2] - R[2][0]) / s; z = (R[1][0] - R[0][1]) / s; }
    else if (R[0][0] > R[1][1] && R[0][0] > R[2][2]) { s = Math.sqrt(1 + R[0][0] - R[1][1] - R[2][2]) * 2; w = (R[2][1] - R[1][2]) / s; x = 0.25 * s; y = (R[0][1] + R[1][0]) / s; z = (R[0][2] + R[2][0]) / s; }
    else if (R[1][1] > R[2][2]) { s = Math.sqrt(1 + R[1][1] - R[0][0] - R[2][2]) * 2; w = (R[0][2] - R[2][0]) / s; x = (R[0][1] + R[1][0]) / s; y = 0.25 * s; z = (R[1][2] + R[2][1]) / s; }
    else { s = Math.sqrt(1 + R[2][2] - R[0][0] - R[1][1]) * 2; w = (R[1][0] - R[0][1]) / s; x = (R[0][2] + R[2][0]) / s; y = (R[1][2] + R[2][1]) / s; z = 0.25 * s; }
    return [w, x, y, z];
  }
  function qR(q) { const [w, x, y, z] = q; return [[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]]; }
  function slerp(a, b, t) {
    let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]; let bb = b;
    if (d < 0) { d = -d; bb = b.map((v) => -v); }
    if (d > 0.9995) { const r = a.map((v, i) => v + (bb[i] - v) * t); const n = Math.hypot(...r); return r.map((v) => v / n); }
    const th = Math.acos(d), s = Math.sin(th), k0 = Math.sin((1 - t) * th) / s, k1 = Math.sin(t * th) / s;
    return a.map((v, i) => v * k0 + bb[i] * k1);
  }
  function rotAngle(A, B) { const R = mm(tr(A), B); return Math.acos(Math.max(-1, Math.min(1, (R[0][0] + R[1][1] + R[2][2] - 1) / 2))) / D; }
  // rotation about an arbitrary unit axis
  function raxis(u, a) { const c = Math.cos(a), s = Math.sin(a), C = 1 - c, [x, y, z] = u; return [[c + x * x * C, x * y * C - z * s, x * z * C + y * s], [y * x * C + z * s, c + y * y * C, y * z * C - x * s], [z * x * C - y * s, z * y * C + x * s, c + z * z * C]]; }

  // ------------------------------------------------------------------ arm
  const ARM = { d1: 450, a1: 150, a2: 600, a3: 120, d4: 620, d6: 100 };
  const LIM = [[-170, 170], [-80, 120], [-120, 170], [-190, 190], [-130, 130], [-360, 360]];
  const VMAX = [170, 160, 180, 360, 360, 500];
  const HOME = [0, 0, 0, 0, -90, 0];
  const MF = [[0, 0, 1], [0, -1, 0], [1, 0, 0]];        // flange -> FANUC tool0 (tool Z out of the flange)
  function fk(j) {
    const R1 = rz(j[0] * D), sh = mv(R1, [ARM.a1, 0, ARM.d1]);
    const Ra = mm(R1, ry(j[1] * D)), el = va(sh, mv(Ra, [0, 0, ARM.a2]));
    const Rb = mm(Ra, ry(-j[2] * D)), wc = va(el, mv(Rb, [ARM.d4, 0, ARM.a3]));
    const Rc = mm(mm(mm(Rb, rx(j[3] * D)), ry(-j[4] * D)), rx(j[5] * D));
    return { sh, el, wc, flange: { R: Rc, t: va(wc, mv(Rc, [ARM.d6, 0, 0])) } };
  }
  const wrapNear = (a, ref) => { while (a - ref > 180) a -= 360; while (a - ref < -180) a += 360; return a; };
  const wrap = (a) => wrapNear(a, 0);
  function ik(fl, seed) {
    const Rc = fl.R, wc = vs(fl.t, vk(col(Rc, 0), ARM.d6));
    const L3 = Math.hypot(ARM.d4, ARM.a3), phi = Math.atan2(ARM.a3, ARM.d4);
    const base = Math.atan2(wc[1], wc[0]) / D;
    let best = null, bestC = Infinity, why = 'the position is out of reach';
    const W = [1.2, 1, 1, 0.5, 0.5, 0.3];
    for (const j1b of [base, base + 180]) {
      const j1 = j1b * D, rho = wc[0] * Math.cos(j1) + wc[1] * Math.sin(j1), u = rho - ARM.a1, v = wc[2] - ARM.d1;
      const c = (u * u + v * v - ARM.a2 * ARM.a2 - L3 * L3) / (2 * ARM.a2 * L3);
      if (c > 1 || c < -1) continue;
      for (const g of [Math.acos(c), -Math.acos(c)]) {
        const al = Math.atan2(v, u) + Math.atan2(L3 * Math.sin(g), ARM.a2 + L3 * Math.cos(g)), be = al - g;
        const j2 = 90 - al / D, psi = phi - be, j3 = j2 - psi / D;
        const R36 = mm(tr(mm(rz(j1), ry(psi))), Rc);
        const m00 = Math.max(-1, Math.min(1, R36[0][0])), b = Math.acos(m00);
        const wr = [];
        if (Math.sin(b) > 1e-3) { const a = Math.atan2(R36[1][0], -R36[2][0]), cc = Math.atan2(R36[0][1], R36[0][2]); wr.push([a, b, cc], [a + Math.PI, -b, cc + Math.PI]); }
        else if (m00 > 0) { const a = seed[3] * D; wr.push([a, 0, Math.atan2(-R36[1][2], R36[1][1]) - a]); }
        else { const a = seed[3] * D; wr.push([a, Math.PI, a - Math.atan2(R36[1][2], R36[1][1])]); }
        for (const [a, bb, cc] of wr) {
          const q = [wrapNear(j1b, seed[0]), wrap(j2), wrap(j3), wrapNear(a / D, seed[3]), wrap(-bb / D), wrapNear(cc / D, seed[5])];
          for (const i of [0, 3, 5]) { if (q[i] > LIM[i][1]) q[i] -= 360; if (q[i] < LIM[i][0]) q[i] += 360; }
          let ok = true;
          for (let i = 0; i < 6; i++) if (q[i] < LIM[i][0] - 1e-6 || q[i] > LIM[i][1] + 1e-6) { ok = false; why = 'J' + (i + 1) + ' would be past its limit (' + q[i].toFixed(0) + '\u00b0)'; break; }
          if (!ok) continue;
          let cost = 0;
          for (let i = 0; i < 6; i++) cost += W[i] * Math.abs(q[i] - seed[i]);
          if (cost < bestC) { bestC = cost; best = q; }
        }
      }
    }
    return best ? { ok: true, j: best } : { ok: false, why };
  }
  // language conventions: tool0 relative to the flange, and orientation names
  const LANG = {
    fanuc: { name: 'FANUC-style TP', short: 'FANUC', T0: MF, ori: ['W', 'P', 'R'], cart: ['X', 'Y', 'Z', 'W', 'P', 'R'], jn: ['J1', 'J2', 'J3', 'J4', 'J5', 'J6'], frames: { world: 'WORLD', user: 'USER', tool: 'TOOL', joint: 'JOINT' }, uf: 'UFRAME', ut: 'UTOOL' },
    kuka: { name: 'KUKA-style KRL', short: 'KUKA', T0: I3(), ori: ['A', 'B', 'C'], cart: ['X', 'Y', 'Z', 'A', 'B', 'C'], jn: ['A1', 'A2', 'A3', 'A4', 'A5', 'A6'], frames: { world: 'WORLD', user: 'BASE', tool: 'TOOL', joint: 'AXES' }, uf: 'BASE_DATA', ut: 'TOOL_DATA' },
  };
  // KUKA A,B,C = rotation about Z,Y,X  (same matrix as FANUC R,P,W)
  const kukaToPose = (o) => ({ x: o.X || 0, y: o.Y || 0, z: o.Z || 0, r: o.A || 0, p: o.B || 0, w: o.C || 0 });
  // tool frame (pose in tool0 coords) -> transform from flange
  function toolInFlange(lang, utPose) { return fmul({ R: LANG[lang].T0, t: [0, 0, 0] }, poseF(utPose || {})); }

  // ------------------------------------------------------------------ tokenizer + expressions
  function tokenize(s, kuka) {
    const T = [];
    let i = 0;
    while (i < s.length) {
      const c = s[i];
      if (c === ' ' || c === '\t') { i++; continue; }
      if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(s[i + 1] || ''))) { let j = i; while (j < s.length && /[0-9.]/.test(s[j])) j++; if (/[eE]/.test(s[j] || '') && /[-+0-9]/.test(s[j + 1] || '')) { j += 2; while (/[0-9]/.test(s[j] || '')) j++; } T.push({ t: 'n', v: parseFloat(s.slice(i, j)) }); i = j; continue; }
      if (/[A-Za-z_$#]/.test(c)) { let j = i + 1; while (j < s.length && /[A-Za-z0-9_$]/.test(s[j])) j++; T.push({ t: 'id', v: s.slice(i, j).toUpperCase() }); i = j; continue; }
      const two = s.slice(i, i + 2);
      if (['<=', '>=', '<>', '=='].includes(two)) { T.push({ t: 'op', v: two }); i += 2; continue; }
      if ('+-*/=<>()[],{}:.'.includes(c)) { T.push({ t: 'op', v: c }); i++; continue; }
      if (c === '"' || c === "'") { let j = i + 1; while (j < s.length && s[j] !== c) j++; T.push({ t: 's', v: s.slice(i + 1, j) }); i = j + 1; continue; }
      throw new Error('Unexpected character "' + c + '"');
    }
    void kuka;
    return T;
  }
  // generic Pratt-style expression parser. lang-specific primaries via cfg.prim
  function Parser(tokens, cfg) { this.T = tokens; this.i = 0; this.cfg = cfg; }
  Parser.prototype = {
    peek(o) { const t = this.T[this.i + (o || 0)]; return t; },
    is(v) { const t = this.T[this.i]; return t && (t.t === 'op' || t.t === 'id') && t.v === v; },
    eat(v) { if (this.is(v)) { this.i++; return true; } return false; },
    need(v) { if (!this.eat(v)) throw new Error('Expected "' + v + '"' + (this.peek() ? ' near "' + this.peek().v + '"' : ' at end of line')); },
    end() { return this.i >= this.T.length; },
    expr() { return this.or(); },
    or() { let a = this.and(); for (;;) { if (this.eat('OR')) a = { k: 'bin', o: 'OR', a, b: this.and() }; else if (this.eat('EXOR')) a = { k: 'bin', o: 'EXOR', a, b: this.and() }; else return a; } },
    and() { let a = this.not(); while (this.eat('AND')) a = { k: 'bin', o: 'AND', a, b: this.not() }; return a; },
    not() { if (this.eat('NOT')) return { k: 'un', o: 'NOT', a: this.not() }; return this.cmp(); },
    cmp() {
      const a = this.add();
      const t = this.peek();
      if (t && t.t === 'op' && ['=', '==', '<>', '<', '>', '<=', '>='].includes(t.v)) {
        if (this.cfg.kuka && t.v === '=') throw new Error('Use == to compare in KRL (a single = is an assignment)');
        if (!this.cfg.kuka && t.v === '==') throw new Error('Use = to compare in TP (not ==)');
        this.i++;
        return { k: 'bin', o: t.v === '=' ? '==' : t.v, a, b: this.add() };
      }
      return a;
    },
    add() { let a = this.mul(); for (;;) { if (this.eat('+')) a = { k: 'bin', o: '+', a, b: this.mul() }; else if (this.eat('-')) a = { k: 'bin', o: '-', a, b: this.mul() }; else return a; } },
    mul() { let a = this.un(); for (;;) { if (this.eat('*')) a = { k: 'bin', o: '*', a, b: this.un() }; else if (this.eat('/')) a = { k: 'bin', o: '/', a, b: this.un() }; else if (this.eat('DIV')) a = { k: 'bin', o: 'DIV', a, b: this.un() }; else if (this.eat('MOD')) a = { k: 'bin', o: 'MOD', a, b: this.un() }; else return a; } },
    un() { if (this.eat('-')) return { k: 'un', o: '-', a: this.un() }; if (this.eat('+')) return this.un(); return this.prim(); },
    prim() {
      const t = this.peek();
      if (!t) throw new Error('Expression is incomplete');
      if (t.t === 'n') { this.i++; return { k: 'num', v: t.v }; }
      if (this.eat('(')) { const e = this.expr(); this.need(')'); return e; }
      if (this.eat('NOT')) return { k: 'un', o: 'NOT', a: this.prim() };
      return this.cfg.prim(this, t);
    },
    int() { const t = this.peek(); if (!t || t.t !== 'n' || Math.floor(t.v) !== t.v) throw new Error('Expected an index number'); this.i++; return t.v; },
  };
  // FANUC primaries
  function fanucPrim(P, t) {
    if (t.t !== 'id') throw new Error('Unexpected "' + t.v + '"');
    P.i++;
    const v = t.v;
    if (v === 'ON') return { k: 'num', v: 1 };
    if (v === 'OFF') return { k: 'num', v: 0 };
    if (['R', 'DI', 'DO', 'RI', 'RO', 'F', 'PR', 'TIMER', 'AR'].includes(v)) {
      P.need('[');
      const n = P.int();
      if (v === 'PR' && P.eat(',')) { const c = P.int(); P.need(']'); if (c < 1 || c > 6) throw new Error('PR[' + n + ',' + c + ']: the element must be 1-6 (X,Y,Z,W,P,R)'); return { k: 'prc', n, c }; }
      P.need(']');
      if (v === 'R') return { k: 'R', n };
      if (v === 'TIMER') return { k: 'timer', n };
      if (v === 'PR') throw new Error('PR[' + n + '] is a position - use PR[' + n + ',1] for its X value');
      if (v === 'AR') throw new Error('AR[] arguments are not used in this trainer');
      return { k: 'sig', s: v, n };
    }
    throw new Error('Unknown item "' + v + '"');
  }
  // KUKA primaries
  function kukaPrim(P, t) {
    if (t.t === 's') { P.i++; return { k: 'str', v: t.v }; }
    if (t.t !== 'id') throw new Error('Unexpected "' + t.v + '"');
    P.i++;
    const v = t.v;
    if (v === 'TRUE') return { k: 'num', v: 1 };
    if (v === 'FALSE') return { k: 'num', v: 0 };
    if (v === '$IN' || v === '$OUT') { P.need('['); const n = P.int(); P.need(']'); return { k: 'sig', s: v === '$IN' ? 'IN' : 'OUT', n }; }
    if (v === '$VEL_AXIS' || v === '$TIMER') { P.need('['); const n = P.int(); P.need(']'); return { k: 'sys', name: v, n }; }
    if (v[0] === '$') { let name = v; if (P.eat('.')) { const f = P.peek(); P.i++; name += '.' + f.v; } return { k: 'sys', name }; }
    if (P.is('(')) throw new Error(v + '(...) - functions cannot be used inside expressions here');
    if (P.eat('.')) { const f = P.peek(); if (!f || f.t !== 'id') throw new Error('Expected a field name after "."'); P.i++; return { k: 'var', name: v, f: f.v }; }
    return { k: 'var', name: v };
  }
  function kukaAgg(P) {
    P.need('{');
    const o = {};
    if (P.peek() && P.peek(1) && P.peek(1).v === ':') { P.i += 2; }           // {E6POS: X 1, ...}
    while (!P.is('}')) {
      const k = P.peek();
      if (!k || k.t !== 'id') throw new Error('Expected a field name (X, Y, Z, A, B, C or A1..A6) in {...}');
      P.i++;
      if (!/^(X|Y|Z|A|B|C|S|T|A[1-6]|E[1-6])$/.test(k.v)) throw new Error('Unknown field "' + k.v + '" in {...}');
      o[k.v] = P.expr();
      if (!P.eat(',')) break;
    }
    P.need('}');
    return { k: 'agg', o };
  }
  function evalN(n, X) {
    switch (n.k) {
      case 'num': return n.v;
      case 'str': return n.v;
      case 'R': return X.regs[n.n] || 0;
      case 'timer': return X.timer(n.n);
      case 'sig': return X.getSig(n.s, n.n);
      case 'prc': return X.prComp(n.n, n.c);
      case 'var': return X.getVar(n.name, n.f);
      case 'sys': return X.getSys(n.name, n.n);
      case 'un': { const a = evalN(n.a, X); return n.o === '-' ? -a : (a ? 0 : 1); }
      case 'bin': {
        const a = evalN(n.a, X);
        if (n.o === 'AND' && !a) return 0;
        if (n.o === 'OR' && a) return 1;
        const b = evalN(n.b, X);
        switch (n.o) {
          case '+': return a + b; case '-': return a - b; case '*': return a * b;
          case '/': if (b === 0) throw new Error('Division by zero'); return a / b;
          case 'DIV': if (b === 0) throw new Error('Division by zero'); return Math.trunc(a / b);
          case 'MOD': if (b === 0) throw new Error('Division by zero'); return a % b;
          case '==': return Math.abs(a - b) < 1e-9 ? 1 : 0; case '<>': return Math.abs(a - b) < 1e-9 ? 0 : 1;
          case '<': return a < b ? 1 : 0; case '>': return a > b ? 1 : 0; case '<=': return a <= b + 1e-9 ? 1 : 0; case '>=': return a >= b - 1e-9 ? 1 : 0;
          case 'AND': return a && b ? 1 : 0; case 'OR': return a || b ? 1 : 0; case 'EXOR': return (!a) !== (!b) ? 1 : 0;
        }
      }
    }
    throw new Error('Cannot evaluate ' + n.k);
  }
  function exprVars(n, out) { if (!n || typeof n !== 'object') return out; if (n.k === 'var') out.push(n.name); for (const k of ['a', 'b']) if (n[k]) exprVars(n[k], out); if (n.o && n.k === 'agg') for (const f in n.o) exprVars(n.o[f], out); return out; }

  // ------------------------------------------------------------------ code builder (shared)
  function Builder(name, errors, prog) {
    this.name = name; this.code = []; this.errors = errors; this.prog = prog; this.stack = []; this.lbl = {}; this.line = 0;
  }
  Builder.prototype = {
    emit(o) { o.line = this.line; this.code.push(o); return this.code.length - 1; },
    err(msg) { this.errors.push({ prog: this.prog || this.name, line: this.line, msg }); },
    here() { return this.code.length; },
  };

  // ------------------------------------------------------------------ FANUC TP compiler
  function fanucExpr(s) { const P = new Parser(tokenize(s), { kuka: false, prim: fanucPrim }); const e = P.expr(); if (!P.end()) throw new Error('Unexpected "' + P.peek().v + '"'); return e; }
  function fanucPosRef(s) {
    const m = /^(P|PR)\[(\d+)\]$/.exec(s);
    if (!m) throw new Error('Expected P[n] or PR[n] but found "' + s + '"');
    return { k: m[1], n: +m[2] };
  }
  function parseSpeed(tok, kind) {
    if (tok === 'MAX_SPEED') return { u: 'max' };
    const m = /^(\d+(?:\.\d+)?)(%|MM\/SEC|CM\/MIN|INCH\/MIN|DEG\/SEC|SEC)$/.exec(tok);
    if (!m) throw new Error('Speed "' + tok + '" is not valid (e.g. 100% for J, 500mm/sec for L)');
    const v = parseFloat(m[1]), u = m[2];
    if (kind === 'J' && !(u === '%' || u === 'SEC')) throw new Error('A J (joint) move uses a % speed, e.g. J P[1] 100% FINE');
    if (kind !== 'J' && u === '%') throw new Error('An ' + kind + ' move uses mm/sec, e.g. L P[2] 500mm/sec FINE');
    if (u === '%' && (v <= 0 || v > 100)) throw new Error('Speed must be 1-100%');
    const mms = u === 'MM/SEC' ? v : u === 'CM/MIN' ? v * 10 / 60 : u === 'INCH/MIN' ? v * 25.4 / 60 : null;
    if (mms !== null && (mms <= 0 || mms > 2000)) throw new Error('Linear speed must be between 1 and 2000 mm/sec');
    return u === '%' ? { u: 'pct', v } : u === 'SEC' ? { u: 'sec', v } : u === 'DEG/SEC' ? { u: 'deg', v } : { u: 'mms', v: mms };
  }
  function fanucCompile(programs) {
    const out = { lang: 'fanuc', routines: {}, errors: [] };
    for (const name in programs) {
      const B = new Builder(name, out.errors, name);
      out.routines[name] = { name, code: B.code };
      compileFanucText(B, programs[name].text || '');
      for (const st of B.code) if (st.lbl !== undefined && B.lbl[st.lbl] === undefined) { B.line = st.line; B.err('JMP LBL[' + st.lbl + ']: there is no LBL[' + st.lbl + '] in this program'); }
      for (const st of B.code) if (st.lbl !== undefined) st.to = B.lbl[st.lbl];
    }
    for (const n in out.routines) for (const st of out.routines[n].code) if ((st.op === 'call') && !out.routines[st.name]) out.errors.push({ prog: n, line: st.line, msg: 'CALL ' + st.name + ': there is no program called ' + st.name });
    return out;
  }
  function compileFanucText(B, text) {
    const raw = text.split('\n');
    const stm = [];
    for (let i = 0; i < raw.length; i++) {
      let s = raw[i].replace(/\r/g, '');
      s = s.replace(/^\s*\d+\s*:/, '').replace(/;\s*$/, '').trim();
      if (/^\/POS/i.test(s)) break;
      if (!s || (s[0] === '/' && s[1] !== '/')) continue;
      if (s[0] === ':' && stm.length) { stm[stm.length - 1].s += ' ' + s; continue; }
      stm.push({ line: i + 1, s });
    }
    let sel = null;
    const closeSel = () => { if (!sel) return; for (const k of sel.ends) B.code[k].to = B.here(); sel = null; };
    for (const { line, s } of stm) {
      B.line = line;
      if (s.startsWith('//') || s[0] === '!') { B.emit({ op: 'nop' }); continue; }
      let S = s.replace(/\[\s*(\d+)\s*:[^\]]*\]/g, '[$1]');
      const msg = /^MESSAGE\[(.*)\]$/i.exec(S);
      if (msg) { closeSel(); B.emit({ op: 'msg', text: msg[1] }); continue; }
      S = S.toUpperCase().replace(/\s+/g, ' ').replace(/\s*,\s*/g, ',').replace(/\s*\[\s*/g, '[').replace(/\s*\]/g, ']').replace(/\s*=\s*/g, '=');
      try {
        // SELECT continuation
        let m;
        if (sel && (m = /^=([^,]+),(.+)$/.exec(S))) { selCase(B, sel, fanucExpr(m[1]), m[2]); continue; }
        if (sel && (m = /^ELSE,(.+)$/.exec(S))) { selCase(B, sel, null, m[1]); continue; }
        closeSel();
        if ((m = /^SELECT R\[(\d+)\]=([^,]+),(.+)$/.exec(S))) { sel = { reg: +m[1], ends: [] }; selCase(B, sel, fanucExpr(m[2]), m[3]); continue; }
        fanucStmt(B, S);
      } catch (e) { B.err(e.message); }
    }
    closeSel();
    if (B.stack.length) { B.line = stm.length ? stm[stm.length - 1].line : 1; B.err('Missing ' + (B.stack[B.stack.length - 1].k === 'for' ? 'ENDFOR' : 'ENDIF')); }
  }
  function selCase(B, sel, val, act) {
    let jz = null;
    if (val) jz = B.emit({ op: 'jz', cond: { k: 'bin', o: '==', a: { k: 'R', n: sel.reg }, b: val } });
    const m1 = /^JMP LBL\[(\d+)\]$/.exec(act), m2 = /^CALL ([A-Z_][A-Z0-9_]*)$/.exec(act);
    if (m1) B.emit({ op: 'jmp', lbl: +m1[1] });
    else if (m2) { B.emit({ op: 'call', name: m2[1] }); sel.ends.push(B.emit({ op: 'jmp', to: -1 })); }
    else throw new Error('SELECT needs JMP LBL[n] or CALL name after the comma');
    if (jz !== null) B.code[jz].to = B.here();
  }
  function fanucStmt(B, S) {
    let m;
    if ((m = /^LBL\[(\d+)\]$/.exec(S))) { if (B.lbl[m[1]] !== undefined) throw new Error('LBL[' + m[1] + '] is used twice'); B.lbl[m[1]] = B.here(); B.emit({ op: 'nop' }); return; }
    if ((m = /^JMP LBL\[(\d+)\]$/.exec(S))) { B.emit({ op: 'jmp', lbl: +m[1] }); return; }
    if ((m = /^CALL ([A-Z_][A-Z0-9_]*)(\(.*\))?$/.exec(S))) { B.emit({ op: 'call', name: m[1] }); return; }
    if (S === 'END') { B.emit({ op: 'ret' }); return; }
    if (S === 'PAUSE') { B.emit({ op: 'halt' }); return; }
    if (S === 'ABORT') { B.emit({ op: 'abort' }); return; }
    if ((m = /^UALM\[(\d+)\]$/.exec(S))) { B.emit({ op: 'alarm', text: 'User alarm UALM[' + m[1] + ']' }); return; }
    if ((m = /^OVERRIDE=(\d+)%$/.exec(S))) { B.emit({ op: 'override', v: { k: 'num', v: Math.min(100, Math.max(1, +m[1])) } }); return; }
    if ((m = /^(UFRAME_NUM|UTOOL_NUM)=(.+)$/.exec(S))) { B.emit({ op: 'fnum', kind: m[1] === 'UFRAME_NUM' ? 'uf' : 'ut', v: fanucExpr(m[2]) }); return; }
    if ((m = /^(UFRAME|UTOOL)\[(\d+)\]=PR\[(\d+)\]$/.exec(S))) { B.emit({ op: 'fset', kind: m[1] === 'UFRAME' ? 'uf' : 'ut', n: +m[2], pr: +m[3] }); return; }
    if ((m = /^TIMER\[(\d+)\]=(START|STOP|RESET)$/.exec(S))) { B.emit({ op: 'timer', n: +m[1], act: m[2] }); return; }
    if ((m = /^IF (.+),(JMP LBL\[(\d+)\]|CALL ([A-Z_][A-Z0-9_]*))$/.exec(S))) {
      const cond = fanucExpr(m[1]);
      if (m[3]) B.emit({ op: 'jnz', cond, lbl: +m[3] });
      else { const jz = B.emit({ op: 'jz', cond }); B.emit({ op: 'call', name: m[4] }); B.code[jz].to = B.here(); }
      return;
    }
    if ((m = /^IF (.+) THEN$/.exec(S))) { B.stack.push({ k: 'if', jz: B.emit({ op: 'jz', cond: fanucExpr(m[1]) }) }); return; }
    if (S === 'ELSE') { const t = B.stack[B.stack.length - 1]; if (!t || t.k !== 'if' || t.els) throw new Error('ELSE without IF ... THEN'); t.els = B.emit({ op: 'jmp', to: -1 }); B.code[t.jz].to = B.here(); return; }
    if (S === 'ENDIF') { const t = B.stack.pop(); if (!t || t.k !== 'if') throw new Error('ENDIF without IF ... THEN'); if (t.els !== undefined) B.code[t.els].to = B.here(); else B.code[t.jz].to = B.here(); B.emit({ op: 'nop' }); return; }
    if ((m = /^FOR R\[(\d+)\]=(.+) (TO|DOWNTO) (.+)$/.exec(S))) {
      const n = +m[1], down = m[3] === 'DOWNTO';
      B.emit({ op: 'assign', lv: { k: 'R', n }, e: fanucExpr(m[2]) });
      const top = B.here();
      const jz = B.emit({ op: 'jz', cond: { k: 'bin', o: down ? '>=' : '<=', a: { k: 'R', n }, b: fanucExpr(m[4]) } });
      B.stack.push({ k: 'for', n, down, top, jz });
      return;
    }
    if (S === 'ENDFOR') {
      const t = B.stack.pop(); if (!t || t.k !== 'for') throw new Error('ENDFOR without FOR');
      B.emit({ op: 'assign', lv: { k: 'R', n: t.n }, e: { k: 'bin', o: t.down ? '-' : '+', a: { k: 'R', n: t.n }, b: { k: 'num', v: 1 } } });
      B.emit({ op: 'jmp', to: t.top });
      B.code[t.jz].to = B.here();
      return;
    }
    if ((m = /^WAIT (.+)$/.exec(S))) {
      const a = m[1];
      let mm2;
      if ((mm2 = /^(\d+(?:\.\d+)?)(\(SEC\)|SEC)$/.exec(a.replace(/\s/g, '')))) { B.emit({ op: 'delay', e: { k: 'num', v: +mm2[1] } }); return; }
      if ((mm2 = /^R\[(\d+)\]$/.exec(a))) { B.emit({ op: 'delay', e: { k: 'R', n: +mm2[1] } }); return; }
      if (/TIMEOUT/.test(a)) throw new Error('WAIT ... TIMEOUT,LBL[] is not available in this trainer - use a loop with a TIMER or register instead');
      B.emit({ op: 'wait', cond: fanucExpr(a) });
      return;
    }
    if ((m = /^(J|L|C) (.+)$/.exec(S))) { fanucMotion(B, m[1], m[2]); return; }
    if ((m = /^(DO|RO|F)\[(\d+)\]=(.+)$/.exec(S))) {
      const sig = { s: m[1], n: +m[2] };
      const v = m[3];
      let pm;
      if ((pm = /^PULSE(?:,(\d+(?:\.\d+)?)SEC)?$/.exec(v.replace(/\s/g, '')))) { B.emit({ op: 'pulse', sig, t: { k: 'num', v: pm[1] ? +pm[1] : 0.5 } }); return; }
      B.emit({ op: 'set', sig, e: fanucExpr(v) });
      return;
    }
    if ((m = /^(DI|RI)\[(\d+)\]=/.exec(S))) throw new Error(m[1] + '[' + m[2] + '] is an input - the program can only read it');
    if ((m = /^R\[(\d+)\]=(.+)$/.exec(S))) { B.emit({ op: 'assign', lv: { k: 'R', n: +m[1] }, e: fanucExpr(m[2]) }); return; }
    if ((m = /^PR\[(\d+),(\d+)\]=(.+)$/.exec(S))) { const c = +m[2]; if (c < 1 || c > 6) throw new Error('PR element must be 1-6'); B.emit({ op: 'assign', lv: { k: 'prc', n: +m[1], c }, e: fanucExpr(m[3]) }); return; }
    if ((m = /^PR\[(\d+)\]=(.+)$/.exec(S))) {
      const n = +m[1], r = m[2];
      let q;
      if (r === 'LPOS' || r === 'JPOS') { B.emit({ op: 'pset', n, src: { k: r } }); return; }
      if ((q = /^(P|PR)\[(\d+)\]$/.exec(r))) { B.emit({ op: 'pset', n, src: { k: q[1], n: +q[2] } }); return; }
      if ((q = /^PR\[(\d+)\]([+-])PR\[(\d+)\]$/.exec(r))) { B.emit({ op: 'pset', n, src: { k: 'PRop', a: +q[1], o: q[2], b: +q[3] } }); return; }
      if ((q = /^(UFRAME|UTOOL)\[(\d+)\]$/.exec(r))) { B.emit({ op: 'pset', n, src: { k: q[1] === 'UFRAME' ? 'UF' : 'UT', n: +q[2] } }); return; }
      throw new Error('PR[' + n + ']= needs P[n], PR[n], LPOS, JPOS or PR[a]+PR[b]');
    }
    if ((m = /^\$(\w+)/.exec(S))) throw new Error('System variable $' + m[1] + ' is not used in this trainer');
    throw new Error('Unknown instruction "' + S + '"');
  }
  function fanucMotion(B, kind, rest) {
    const toks = rest.replace(/:/g, ' ').trim().split(' ').filter(Boolean);
    let i = 0;
    const tgt = fanucPosRef(toks[i++] || '');
    let via = null, end = tgt;
    if (kind === 'C') { if (!toks[i] || !/^(P|PR)\[/.test(toks[i])) throw new Error('A C (circular) move needs two positions: C P[2] P[3] 200mm/sec FINE'); via = tgt; end = fanucPosRef(toks[i++]); }
    if (!toks[i]) throw new Error('Missing speed (e.g. 100% or 500mm/sec)');
    let sp = toks[i++];
    if (/^\d/.test(sp) && toks[i] && /^(%|MM\/SEC|CM\/MIN|SEC|DEG\/SEC)$/.test(toks[i])) sp += toks[i++];
    const spd = parseSpeed(sp, kind);
    const term = toks[i++];
    if (!term) throw new Error('Missing FINE or CNT (e.g. FINE or CNT50)');
    let cnt;
    let tm;
    if (term === 'FINE') cnt = null;
    else if ((tm = /^CNT(\d+)$/.exec(term))) { cnt = Math.min(100, +tm[1]); }
    else if (term === 'CNT' && /^\d+$/.test(toks[i] || '')) cnt = Math.min(100, +toks[i++]);
    else throw new Error('Expected FINE or CNTn after the speed, found "' + term + '"');
    const o = { op: 'move', kind, tgt: end, via, spd, cnt };
    for (; i < toks.length; i++) {
      const t = toks[i];
      let q;
      if ((q = /^OFFSET,PR\[(\d+)\]$/.exec(t))) o.off = q[1] | 0;
      else if ((q = /^TOOL_OFFSET,PR\[(\d+)\]$/.exec(t))) o.toff = q[1] | 0;
      else if (/^ACC\d+$/.test(t) || t === 'WJNT') { /* accepted, no effect */ }
      else if (t === 'OFFSET') throw new Error('Use Offset,PR[n] (OFFSET CONDITION is not used in this trainer)');
      else throw new Error('Unknown motion option "' + t + '"');
    }
    B.emit(o);
  }

  // ------------------------------------------------------------------ KUKA KRL compiler
  const KTYPES = ['INT', 'REAL', 'BOOL', 'E6POS', 'POS', 'E6AXIS', 'AXIS', 'FRAME', 'CHAR'];
  function kukaParser(s) { return new Parser(tokenize(s, true), { kuka: true, prim: kukaPrim }); }
  function kukaExpr(s) { const P = kukaParser(s); const e = P.expr(); if (!P.end()) throw new Error('Unexpected "' + P.peek().v + '"'); return e; }
  function kukaValue(s) {
    const P = kukaParser(s);
    let e;
    if (P.is('{')) e = kukaAgg(P); else e = P.expr();
    if (!P.end()) throw new Error('Unexpected "' + P.peek().v + '"');
    return e;
  }
  function splitTop(s, ch) { const out = []; let d = 0, cur = ''; for (const c of s) { if (c === '{' || c === '(' || c === '[') d++; if (c === '}' || c === ')' || c === ']') d--; if (c === ch && d === 0) { out.push(cur); cur = ''; } else cur += c; } out.push(cur); return out.map((x) => x.trim()); }
  function kukaCompile(text, points) {
    const out = { lang: 'kuka', routines: {}, errors: [], globals: Object.keys(points || {}).map((k) => k.toUpperCase()) };
    const raw = (text || '').split('\n');
    let B = null, R = null;
    const globals = new Set(out.globals.concat(['HOME', 'XHOME']));
    const scope = () => R.vars;
    const checkVars = (e) => { for (const n of exprVars(e, [])) if (!scope()[n] && !globals.has(n)) throw new Error(n + ' is not declared (add e.g. DECL INT ' + n + ' at the top of the DEF)'); };
    const loops = [];
    for (let i = 0; i < raw.length; i++) {
      let s = raw[i].replace(/\r/g, '');
      const sc = s.indexOf(';');
      if (sc >= 0) s = s.slice(0, sc);
      s = s.trim();
      if (!s || s[0] === '&') continue;
      const U = s.toUpperCase();
      const line = i + 1;
      try {
        let m;
        if ((m = /^(GLOBAL\s+)?DEF\s+([A-Z_][A-Z0-9_]*)\s*\((.*)\)$/.exec(U))) {
          if (B) throw new Error('DEF ' + m[2] + ' inside DEF ' + B.name + ' - add END first');
          B = new Builder(m[2], out.errors, 'MAIN'); B.line = line;
          if (out.routines[m[2]]) throw new Error('DEF ' + m[2] + ' is defined twice');
          R = { name: m[2], code: B.code, params: [], vars: {} };
          out.routines[m[2]] = R;
          for (const p of m[3].split(',').map((x) => x.trim()).filter(Boolean)) {
            const pm = /^([A-Z_][A-Z0-9_]*)\s*:\s*(IN|OUT)$/.exec(p);
            if (!pm) throw new Error('Parameter "' + p + '" should look like NAME:IN');
            R.params.push(pm[1]); R.vars[pm[1]] = 'REAL';
          }
          continue;
        }
        if (/^DEFFCT\b/.test(U)) throw new Error('DEFFCT functions are not available in this trainer - use a DEF with parameters');
        if (!B) throw new Error('Code must be inside DEF NAME() ... END');
        B.line = line;
        if (U === 'END') {
          if (B.stack.length) throw new Error('Missing ' + ({ if: 'ENDIF', for: 'ENDFOR', while: 'ENDWHILE', repeat: 'UNTIL', loop: 'ENDLOOP', sw: 'ENDSWITCH' })[B.stack[B.stack.length - 1].k] + ' before END');
          B.emit({ op: 'ret' }); B = null; R = null; continue;
        }
        if ((m = /^(DECL\s+)?(GLOBAL\s+)?(INT|REAL|BOOL|E6POS|POS|E6AXIS|AXIS|FRAME|CHAR)\s+(.+)$/.exec(U))) {
          for (const part of splitTop(m[4], ',')) {
            const dm = /^([A-Z_][A-Z0-9_]*)\s*(?:=\s*(.+))?$/.exec(part);
            if (!dm) throw new Error('Bad declaration "' + part + '"');
            if (R.vars[dm[1]]) throw new Error(dm[1] + ' is declared twice');
            R.vars[dm[1]] = m[3];
            B.emit({ op: 'decl', name: dm[1], type: m[3], e: dm[2] ? kukaValue(dm[2]) : null });
          }
          continue;
        }
        if (/^BAS\s*\(/.test(U)) { B.emit({ op: 'nop' }); continue; }
        if ((m = /^(PTP|LIN|CIRC|PTP_REL|LIN_REL)\s+(.+)$/.exec(U))) { kukaMotion(B, m[1], m[2], checkVars); continue; }
        if ((m = /^WAIT\s+FOR\s+(.+)$/.exec(U))) { const e = kukaExpr(m[1]); checkVars(e); B.emit({ op: 'wait', cond: e }); continue; }
        if ((m = /^WAIT\s+SEC\s+(.+)$/.exec(U))) { const e = kukaExpr(m[1]); checkVars(e); B.emit({ op: 'delay', e }); continue; }
        if ((m = /^PULSE\s*\(\s*\$OUT\s*\[\s*(\d+)\s*\]\s*,\s*(TRUE|FALSE)\s*,\s*([^)]+)\)$/.exec(U))) { B.emit({ op: m[2] === 'TRUE' ? 'pulse' : 'pulseoff', sig: { s: 'OUT', n: +m[1] }, t: kukaExpr(m[3]) }); continue; }
        if ((m = /^IF\s+(.+)\s+THEN$/.exec(U))) { const e = kukaExpr(m[1]); checkVars(e); B.stack.push({ k: 'if', jz: B.emit({ op: 'jz', cond: e }) }); continue; }
        if (U === 'ELSE') { const t = B.stack[B.stack.length - 1]; if (!t || t.k !== 'if' || t.els !== undefined) throw new Error('ELSE without IF ... THEN'); t.els = B.emit({ op: 'jmp', to: -1 }); B.code[t.jz].to = B.here(); continue; }
        if (U === 'ENDIF') { const t = B.stack.pop(); if (!t || t.k !== 'if') throw new Error('ENDIF without IF'); B.code[t.els !== undefined ? t.els : t.jz].to = B.here(); B.emit({ op: 'nop' }); continue; }
        if ((m = /^FOR\s+([A-Z_][A-Z0-9_]*)\s*=\s*(.+?)\s+TO\s+(.+?)(?:\s+STEP\s+(.+))?$/.exec(U))) {
          const v = m[1];
          if (!scope()[v]) throw new Error(v + ' is not declared (DECL INT ' + v + ')');
          const a = kukaExpr(m[2]), b = kukaExpr(m[3]); checkVars(a); checkVars(b);
          const stp = m[4] ? evalN(kukaExpr(m[4]), {}) : 1;
          if (!stp) throw new Error('STEP must not be 0');
          B.emit({ op: 'assign', lv: { k: 'var', name: v }, e: a });
          const top = B.here();
          const jz = B.emit({ op: 'jz', cond: { k: 'bin', o: stp > 0 ? '<=' : '>=', a: { k: 'var', name: v }, b } });
          const L = { k: 'for', v, stp, top, jz, exits: [] }; B.stack.push(L); loops.push(L);
          continue;
        }
        if (U === 'ENDFOR') { const t = B.stack.pop(); if (!t || t.k !== 'for') throw new Error('ENDFOR without FOR'); loops.pop(); B.emit({ op: 'assign', lv: { k: 'var', name: t.v }, e: { k: 'bin', o: '+', a: { k: 'var', name: t.v }, b: { k: 'num', v: t.stp } } }); B.emit({ op: 'jmp', to: t.top }); B.code[t.jz].to = B.here(); t.exits.forEach((x) => { B.code[x].to = B.here(); }); continue; }
        if ((m = /^WHILE\s+(.+)$/.exec(U))) { const e = kukaExpr(m[1]); checkVars(e); const top = B.here(); const L = { k: 'while', top, jz: B.emit({ op: 'jz', cond: e }), exits: [] }; B.stack.push(L); loops.push(L); continue; }
        if (U === 'ENDWHILE') { const t = B.stack.pop(); if (!t || t.k !== 'while') throw new Error('ENDWHILE without WHILE'); loops.pop(); B.emit({ op: 'jmp', to: t.top }); B.code[t.jz].to = B.here(); t.exits.forEach((x) => { B.code[x].to = B.here(); }); continue; }
        if (U === 'REPEAT') { const L = { k: 'repeat', top: B.here(), exits: [] }; B.stack.push(L); loops.push(L); B.emit({ op: 'nop' }); continue; }
        if ((m = /^UNTIL\s+(.+)$/.exec(U))) { const t = B.stack.pop(); if (!t || t.k !== 'repeat') throw new Error('UNTIL without REPEAT'); loops.pop(); const e = kukaExpr(m[1]); checkVars(e); B.emit({ op: 'jz', cond: e, to: t.top }); t.exits.forEach((x) => { B.code[x].to = B.here(); }); continue; }
        if (U === 'LOOP') { const L = { k: 'loop', top: B.here(), exits: [] }; B.stack.push(L); loops.push(L); B.emit({ op: 'nop' }); continue; }
        if (U === 'ENDLOOP') { const t = B.stack.pop(); if (!t || t.k !== 'loop') throw new Error('ENDLOOP without LOOP'); loops.pop(); B.emit({ op: 'jmp', to: t.top }); t.exits.forEach((x) => { B.code[x].to = B.here(); }); continue; }
        if (U === 'EXIT') { const L = loops[loops.length - 1]; if (!L) throw new Error('EXIT is only allowed inside a loop'); L.exits.push(B.emit({ op: 'jmp', to: -1 })); continue; }
        if ((m = /^SWITCH\s+(.+)$/.exec(U))) { const e = kukaExpr(m[1]); checkVars(e); B.stack.push({ k: 'sw', e, ends: [], jz: null, open: false }); B.emit({ op: 'nop' }); continue; }
        if ((m = /^CASE\s+(.+)$/.exec(U)) || U === 'DEFAULT') {
          const t = B.stack[B.stack.length - 1]; if (!t || t.k !== 'sw') throw new Error((m ? 'CASE' : 'DEFAULT') + ' without SWITCH');
          if (t.open) t.ends.push(B.emit({ op: 'jmp', to: -1 }));
          if (t.jz !== null) B.code[t.jz].to = B.here();
          t.jz = null;
          if (m) { const vals = splitTop(m[1], ',').map(kukaExpr); let c = null; for (const v of vals) { const q = { k: 'bin', o: '==', a: t.e, b: v }; c = c ? { k: 'bin', o: 'OR', a: c, b: q } : q; } t.jz = B.emit({ op: 'jz', cond: c }); }
          t.open = true;
          continue;
        }
        if (U === 'ENDSWITCH') { const t = B.stack.pop(); if (!t || t.k !== 'sw') throw new Error('ENDSWITCH without SWITCH'); if (t.jz !== null) B.code[t.jz].to = B.here(); t.ends.forEach((x) => { B.code[x].to = B.here(); }); B.emit({ op: 'nop' }); continue; }
        if (U === 'HALT') { B.emit({ op: 'halt' }); continue; }
        if (U === 'RETURN') { B.emit({ op: 'ret' }); continue; }
        if ((m = /^([A-Z_][A-Z0-9_]*)\s*\((.*)\)$/.exec(U))) {
          const args = m[2].trim() ? splitTop(m[2], ',').map(kukaExpr) : [];
          args.forEach(checkVars);
          B.emit({ op: 'call', name: m[1], args });
          continue;
        }
        if ((m = /^([^=<>]+?)\s*=(?!=)\s*(.+)$/.exec(U))) { kukaAssign(B, m[1].trim(), m[2].trim(), scope(), globals, checkVars); continue; }
        throw new Error('Unknown statement "' + s + '"');
      } catch (e) { (B || { errors: out.errors }).errors = out.errors; out.errors.push({ prog: 'MAIN', line, msg: e.message }); }
    }
    if (B) out.errors.push({ prog: 'MAIN', line: raw.length, msg: 'DEF ' + B.name + ' has no END' });
    if (!out.routines.MAIN && !out.errors.length) out.errors.push({ prog: 'MAIN', line: 1, msg: 'The file needs DEF MAIN() ... END' });
    for (const n in out.routines) for (const st of out.routines[n].code) if (st.op === 'call') {
      const r = out.routines[st.name];
      if (!r) out.errors.push({ prog: 'MAIN', line: st.line, msg: st.name + '(): there is no DEF ' + st.name + '() in this file' });
      else if (r.params.length !== st.args.length) out.errors.push({ prog: 'MAIN', line: st.line, msg: st.name + '() needs ' + r.params.length + ' argument(s)' });
    }
    return out;
  }
  function kukaTarget(s, checkVars) {
    s = s.trim();
    if (s[0] === '{') { let d = 0, j = 0; for (; j < s.length; j++) { if (s[j] === '{') d++; if (s[j] === '}') { d--; if (!d) break; } } const e = kukaValue(s.slice(0, j + 1)); for (const f in e.o) checkVars(e.o[f]); return { e, rest: s.slice(j + 1).trim() }; }
    const m = /^([A-Z_$][A-Z0-9_]*)(.*)$/.exec(s);
    if (!m) throw new Error('Expected a point name or {...} after the motion keyword');
    if (m[1][0] !== '$') checkVars({ k: 'var', name: m[1] });
    return { e: { k: 'var', name: m[1] }, rest: m[2].trim() };
  }
  function kukaMotion(B, kw, rest, checkVars) {
    const kind = kw.startsWith('PTP') ? 'J' : kw === 'CIRC' ? 'C' : 'L';
    const rel = kw.endsWith('_REL');
    let via = null;
    let t = kukaTarget(rest, checkVars);
    if (kind === 'C') { if (!/^,/.test(t.rest)) throw new Error('CIRC needs an auxiliary point and an end point: CIRC P2, P3'); via = t.e; t = kukaTarget(t.rest.slice(1), checkVars); }
    const o = { op: 'move', kind, tgt: t.e, via, rel, cnt: null, spd: null };
    let r = t.rest;
    let m;
    if ((m = /VEL\s*=\s*([\d.]+)\s*(%|M\/S)/.exec(r))) {
      const v = parseFloat(m[1]);
      if (m[2] === '%') { if (kind !== 'J') throw new Error('LIN/CIRC speed is in m/s, e.g. Vel=0.5 m/s'); o.spd = { u: 'pct', v: Math.min(100, v) }; }
      else { if (kind === 'J') throw new Error('PTP speed is in %, e.g. Vel=100 %'); o.spd = { u: 'mms', v: Math.min(2000, v * 1000) }; }
      r = r.replace(m[0], ' ');
    }
    if ((m = /TOOL\s*\[\s*(\d+)\s*\](:\S+)?/.exec(r))) { o.tool = +m[1]; r = r.replace(m[0], ' '); }
    if ((m = /BASE\s*\[\s*(\d+)\s*\](:\S+)?/.exec(r))) { o.base = +m[1]; r = r.replace(m[0], ' '); }
    for (const tk of r.split(/\s+/).filter(Boolean)) {
      if (/^(C_PTP|C_DIS|C_VEL|C_ORI|CONT)$/.test(tk)) o.cnt = 100;
      else if (/^(C?P?DAT\w*|CPDAT\w*|DEFAULT|LDAT\w*|FDAT\w*)$/.test(tk)) { /* inline-form data set: ignored */ }
      else throw new Error('Unknown motion option "' + tk + '"');
    }
    B.emit(o);
  }
  function kukaAssign(B, lhs, rhs, vars, globals, checkVars) {
    let m;
    if ((m = /^\$OUT\s*\[\s*(\d+)\s*\]$/.exec(lhs))) { const e = kukaExpr(rhs); checkVars(e); B.emit({ op: 'set', sig: { s: 'OUT', n: +m[1] }, e }); return; }
    if ((m = /^\$IN\s*\[\s*(\d+)\s*\]$/.exec(lhs))) throw new Error('$IN[' + m[1] + '] is an input - the program can only read it');
    if ((m = /^\$VEL_AXIS\s*\[\s*(\d+)\s*\]$/.exec(lhs))) { B.emit({ op: 'sys', name: '$VEL_AXIS', n: +m[1], e: kukaExpr(rhs) }); return; }
    if (/^\$(VEL\.CP|OV_PRO|APO\.CDIS|APO\.CPTP|VEL\.ORI1|VEL\.ORI2|ACC\.CP)$/.test(lhs)) { const e = kukaExpr(rhs); checkVars(e); B.emit({ op: 'sys', name: lhs, e }); return; }
    if (lhs === '$TOOL' || lhs === '$BASE') {
      let q;
      const kind = lhs === '$TOOL' ? 'ut' : 'uf';
      if ((q = /^(TOOL_DATA|BASE_DATA)\s*\[\s*(\d+)\s*\]$/.exec(rhs))) { if ((q[1] === 'TOOL_DATA') !== (kind === 'ut')) throw new Error(lhs + ' must be set from ' + (kind === 'ut' ? 'TOOL_DATA[n]' : 'BASE_DATA[n]')); B.emit({ op: 'fnum', kind, v: { k: 'num', v: +q[2] } }); return; }
      if (rhs === '$NULLFRAME') { B.emit({ op: 'fnum', kind, v: { k: 'num', v: 0 } }); return; }
      throw new Error(lhs + ' = needs ' + (kind === 'ut' ? 'TOOL_DATA[n]' : 'BASE_DATA[n]') + ' or $NULLFRAME');
    }
    if (lhs[0] === '$') throw new Error('System variable ' + lhs + ' is not used in this trainer');
    if ((m = /^([A-Z_][A-Z0-9_]*)(?:\.([A-Z0-9]+))?$/.exec(lhs))) {
      if (!vars[m[1]] && !globals.has(m[1])) throw new Error(m[1] + ' is not declared (DECL ...)');
      let e;
      if (rhs === '$POS_ACT' || rhs === '$AXIS_ACT') e = { k: 'sys', name: rhs };
      else e = kukaValue(rhs);
      if (e.k === 'agg') { for (const f in e.o) checkVars(e.o[f]); } else checkVars(e);
      B.emit({ op: 'assign', lv: { k: 'var', name: m[1], f: m[2] || null }, e });
      return;
    }
    throw new Error('Cannot assign to "' + lhs + '"');
  }
  function compile(lang, prog) {
    if (lang === 'fanuc') { const p = {}; for (const n in prog.programs) p[n] = { text: prog.programs[n].text }; return fanucCompile(p); }
    return kukaCompile(prog.programs.MAIN.text, prog.programs.MAIN.pos);
  }

  // ------------------------------------------------------------------ positions
  // value: {t:'cart', v:{x,y,z,w,p,r}, uf, ut} | {t:'jnt', v:[6]}
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const CF = ['x', 'y', 'z', 'w', 'p', 'r'];
  const KF = { X: 'x', Y: 'y', Z: 'z', A: 'r', B: 'p', C: 'w' };

  // ------------------------------------------------------------------ cell + simulation
  const GRIP_TIME = 0.3, SETTLE = 0.1;
  function buildCell(def) {
    const c = clone({ boxes: def.boxes || [], zones: def.zones || [], targets: def.targets || [], lights: def.lights || [], buttons: def.buttons || [], machine: def.machine || null, camera: def.camera || null });
    c.tool = def.tool || 'gripper';
    c.tools = Object.assign({ grip: [150, 0, 0], pen: [200, 0, 0] }, def.tools || {});
    c.feeders = clone(def.feeders || []);
    c.outs = clone(def.outs || []);
    c.logic = def.logic || null;
    c.def = def;
    return c;
  }
  function boxTop(b) { return (b.z0 || 0) + b.h; }
  function inFoot(b, x, y, m) { m = m || 0; return Math.abs(x - b.x) <= b.w / 2 + m && Math.abs(y - b.y) <= b.d / 2 + m; }

  function createSim(opt) {
    const ex = opt.ex, lang = opt.lang;
    const L = LANG[lang];
    const S = {
      ex, lang, live: !!opt.live, t: 0, j: (ex.cell.start || HOME).slice(), state: 'idle', alarm: null, msgs: [], line: null, prog: null,
      sig: { DI: {}, DO: {}, RI: {}, RO: {}, F: {} }, regs: {}, pr: {}, timers: {}, override: 100, t1: false,
      vel: { cp: 500, axis: [100, 100, 100, 100, 100, 100] }, uf: 0, ut: 1,
      grip: { pos: 1, held: null, wasClosing: false }, parts: [], marks: [], trail: [], events: [], delivered: [], stack: [], mot: null, wt: null, pulses: [],
      calls: {}, nextId: 1, lastTipZ: 1e9, stepMode: false, pauseOnDone: false, pendingPause: false, frames: null, code: null, data: null, maxStmts: 0,
    };
    S.cell = buildCell(ex.cell);
    function resetCell() {
      S.cell = buildCell(ex.cell);
      S.parts = []; S.marks = []; S.delivered = []; S.grip = { pos: 1, held: null, wasClosing: false };
      for (const p of ex.cell.parts || []) addPart(p);
      S.cell.feeders.forEach((f) => { f.n = 0; f.wait = (f.first !== undefined ? f.first : 0.5); f.cur = null; });
      if (S.cell.machine) { const M = S.cell.machine; Object.assign(M, { st: 'idle', tm: 0, door: 1, part: null, lastStart: 0 }); if (M.busyAtStart) Object.assign(M, { st: 'run', tm: (M.cycle || 3) - M.busyAtStart, door: 0 }); }
      S.events = []; S.trail = [];
      S.sig.DI = {}; S.sig.RI = {};
      if (ex.cell.init) ex.cell.init(S);
      devices(0);
    }
    function addPart(p) {
      const w = p.w || 50, d = p.d || 50, h = p.h || 50;
      const part = { id: S.nextId++, x: p.x, y: p.y, z: 0, yaw: p.yaw || 0, w, d, h, color: p.color || 'blue', bad: !!p.bad, type: p.type || 0, slip: p.slip || 0, held: false, dropped: false, machined: false, moving: null, hist: [] };
      part.z = p.z !== undefined ? p.z : supportAt(part, p.x, p.y);
      S.parts.push(part);
      return part;
    }
    S.addPart = addPart;
    function supportAt(part, x, y) {
      let top = 0;
      for (const b of S.cell.boxes) if (!b.open && inFoot(b, x, y)) top = Math.max(top, b.surf !== undefined ? b.surf : boxTop(b));
      for (const q of S.parts) if (q !== part && !q.held && !q.gone && Math.abs(q.x - x) < q.w / 2 && Math.abs(q.y - y) < q.d / 2) top = Math.max(top, q.z + q.h);
      return top;
    }
    S.supportAt = supportAt;
    // frames: data copy (user-editable in live mode)
    function frameData() { return opt.prog.frames || { uf: {}, ut: {} }; }
    function ufF(n) { if (!n) return IDF(); const d = frameData().uf[n]; if (!d) throw new Error((lang === 'fanuc' ? 'UFRAME[' : 'BASE_DATA[') + n + '] is not set up'); return poseF(d); }
    function utPose(n) { if (!n) return {}; const d = frameData().ut[n]; if (!d) throw new Error((lang === 'fanuc' ? 'UTOOL[' : 'TOOL_DATA[') + n + '] is not set up'); return d; }
    function toolF(n) { return toolInFlange(lang, utPose(n)); }
    S.flange = () => fk(S.j).flange;
    S.tcpWorld = (utn) => fmul(fk(S.j).flange, toolF(utn === undefined ? S.ut : utn));
    S.tcpIn = (ufn, utn) => fmul(finv(ufF(ufn === undefined ? S.uf : ufn)), S.tcpWorld(utn));
    S.physTip = (which) => { const f = fk(S.j).flange; return va(f.t, mv(f.R, S.cell.tools[which || 'grip'])); };
    S.ufF = ufF; S.toolF = toolF; S.heldFrame = (q) => heldFrame(q);
    // --- signals
    function getSig(s, n) {
      if (lang === 'kuka') { if (s === 'IN') return n === 1 ? (S.sig.RI[1] || 0) : (S.sig.DI[n] || 0); if (s === 'OUT') return n === 1 ? (S.sig.RO[1] || 0) : (S.sig.DO[n] || 0); }
      return S.sig[s] ? (S.sig[s][n] || 0) : 0;
    }
    function setSig(s, n, v) {
      v = v ? 1 : 0;
      if (lang === 'kuka' && s === 'OUT') { if (n === 1) S.sig.RO[1] = v; else S.sig.DO[n] = v; }
      else S.sig[s][n] = v;
      S.events.push({ t: S.t, e: 'out', s: lang === 'kuka' ? (n === 1 ? 'RO' : 'DO') : s, n, v });
    }
    S.getSig = getSig; S.setSig = setSig;
    S.setIn = (n, v) => { S.sig.DI[n] = v ? 1 : 0; S.events.push({ t: S.t, e: 'in', n, v: v ? 1 : 0 }); };
    // --- runtime context for expressions
    const X = {
      regs: S.regs,
      timer: (n) => { const t = S.timers[n]; if (!t) return 0; return t.acc + (t.on ? S.t - t.t0 : 0); },
      getSig,
      prComp: (n, c) => { const p = S.pr[n]; if (!p) return 0; if (p.t === 'jnt') return p.v[c - 1]; return p.v[CF[c - 1]]; },
      getVar: (name, f) => {
        const v = lookVar(name);
        if (f) {
          if (!v || typeof v.val !== 'object') throw new Error(name + '.' + f + ': ' + name + ' is not a position');
          const pv = v.val;
          if (pv.t === 'jnt') { const k = /^A([1-6])$/.exec(f); if (!k) throw new Error(name + ' is an axis position - use A1..A6'); return pv.v[k[1] - 1]; }
          if (!KF[f]) throw new Error('Unknown field ' + f);
          return pv.v[KF[f]];
        }
        if (typeof v.val === 'object') throw new Error(name + ' is a position and cannot be used in a calculation');
        return v.val;
      },
      getSys: (name, n) => {
        if (name === '$VEL.CP') return S.vel.cp / 1000;
        if (name === '$VEL_AXIS') return S.vel.axis[n - 1];
        if (name === '$OV_PRO') return S.override;
        if (name === '$TIMER') return X.timer(n) * 1000;
        throw new Error(name + ' cannot be read here');
      },
    };
    function lookVar(name) {
      const fr = S.stack[S.stack.length - 1];
      if (fr && fr.vars && fr.vars[name]) return fr.vars[name];
      if (S.data && S.data[name]) return S.data[name];
      throw new Error(name + ' is not declared');
    }
    // evaluate a position expression to a position value
    function evalPos(e) {
      if (lang === 'fanuc') {
        if (e.k === 'P') { const fr = S.stack[S.stack.length - 1]; const pt = fr && fr.pos[e.n]; if (!pt) throw new Error('P[' + e.n + '] has not been recorded (no position data)'); return clone(pt); }
        if (e.k === 'PR') { const pt = S.pr[e.n]; if (!pt) throw new Error('PR[' + e.n + '] is not set'); return clone(pt); }
      } else {
        if (e.k === 'var') {
          if (e.name === 'HOME' || e.name === 'XHOME') { if (S.data && S.data.HOME) return clone(S.data.HOME.val); return { t: 'jnt', v: HOME.slice() }; }
          const v = lookVar(e.name);
          if (!v.val || typeof v.val !== 'object') throw new Error(e.name + ' is not a position');
          if (v.val.unset) throw new Error(e.name + ' has no value yet (it has not been taught or assigned)');
          return clone(v.val);
        }
        if (e.k === 'agg') return aggVal(e, null);
        if (e.k === 'sys' && e.name === '$POS_ACT') return { t: 'cart', v: Fpose(S.tcpIn()) };
        if (e.k === 'sys' && e.name === '$AXIS_ACT') return { t: 'jnt', v: S.j.slice() };
      }
      throw new Error('Not a position');
    }
    function aggVal(e, base) {
      const o = e.o;
      const keys = Object.keys(o);
      const isAx = keys.some((k) => /^A[1-6]$/.test(k));
      if (isAx) {
        const v = base && base.t === 'jnt' ? base.v.slice() : S.j.slice();
        for (const k of keys) { const m = /^A([1-6])$/.exec(k); if (m) v[m[1] - 1] = evalN(o[k], X); }
        return { t: 'jnt', v, partial: keys.length < 6 };
      }
      const v = base && base.t === 'cart' ? Object.assign({}, base.v) : { x: 0, y: 0, z: 0, w: 0, p: 0, r: 0 };
      const missing = ['X', 'Y', 'Z', 'A', 'B', 'C'].filter((k) => !(k in o));
      for (const k of keys) if (KF[k]) v[KF[k]] = evalN(o[k], X);
      return { t: 'cart', v, missing };
    }
    // world flange frame for a position value
    function posFlange(pv, utn, ufn) {
      if (pv.t === 'jnt') return { j: pv.v.slice(), fl: fk(pv.v).flange };
      if (lang === 'fanuc') {
        if (pv.uf !== undefined && pv.uf !== ufn) throw new Error('Position was recorded in UFRAME ' + pv.uf + ' but UFRAME_NUM=' + ufn + ' is active (frame mismatch)');
        if (pv.ut !== undefined && pv.ut !== utn) throw new Error('Position was recorded with UTOOL ' + pv.ut + ' but UTOOL_NUM=' + utn + ' is active (tool mismatch)');
      }
      const tcp = fmul(ufF(ufn), poseF(pv.v));
      return { fl: fmul(tcp, finv(toolF(utn))) };
    }
    S.posFlange = posFlange;
    // --- program control
    S.load = function (code, data) { S.code = code; S.data = data || null; };
    function makeFrame(name, args) {
      const rt = S.code.routines[name];
      const fr = { name, rt, pc: 0, pos: {}, vars: {} };
      if (lang === 'fanuc') {
        const pg = opt.prog.programs[name];
        fr.pos = pg ? pg.pos || {} : {};
      } else {
        (rt.params || []).forEach((p, i) => { fr.vars[p] = { type: 'REAL', val: args ? args[i] : 0 }; });
      }
      S.calls[name] = (S.calls[name] || 0) + 1;
      return fr;
    }
    function initData() {
      if (lang === 'kuka') {
        S.data = {};
        const pts = opt.prog.programs.MAIN.pos || {};
        for (const k in pts) S.data[k.toUpperCase()] = { type: pts[k].t === 'jnt' ? 'E6AXIS' : 'E6POS', val: clone(pts[k]) };
        if (!S.data.HOME) S.data.HOME = { type: 'E6AXIS', val: { t: 'jnt', v: HOME.slice() } };
        S.data.XHOME = S.data.HOME;
      }
    }
    S.start = function (name, opts2) {
      opts2 = opts2 || {};
      if (!S.code || S.code.errors.length) { S.msg('Fix the errors first (Check Program)'); return false; }
      if (!S.code.routines[name]) { S.msg('No program ' + name); return false; }
      S.alarm = null; S.mot = null; S.wt = null; S.stack = []; S.calls = {};
      if (opts2.fresh !== false) {
        for (const k in S.regs) delete S.regs[k];
        Object.assign(S.regs, clone((opt.prog.regs) || {}));
        S.pr = clone(opt.prog.pr || {});
        S.uf = lang === 'fanuc' ? 0 : 0; S.ut = 1; S.timers = {};
        S.vel = { cp: 500, axis: [100, 100, 100, 100, 100, 100] };
        S.override = S.live ? S.override : 100;
        initData();
      }
      S.stack.push(makeFrame(name));
      if (opts2.line) {
        const code = S.code.routines[name].code;
        const k = code.findIndex((s) => s.line >= opts2.line);
        S.stack[0].pc = k < 0 ? code.length : k;
      }
      S.state = 'run';
      S.stepMode = !!opts2.step;
      S.runStart = S.t;
      S.events.push({ t: S.t, e: 'start' });
      return true;
    };
    S.resume = function (step) { if (S.state === 'pause') { S.state = 'run'; S.stepMode = !!step; } };
    S.hold = function () { if (S.state === 'run') S.state = 'pause'; };
    S.abort = function () { S.state = 'idle'; S.mot = null; S.wt = null; S.stack = []; S.line = null; };
    S.resetAlarm = function () { if (S.state === 'alarm') { S.alarm = null; S.state = 'idle'; S.stack = []; S.mot = null; S.wt = null; } };
    S.msg = function (t) { S.msgs.push({ t: S.t, text: t }); if (S.msgs.length > 50) S.msgs.shift(); };
    function alarm(text) {
      if (S.state === 'alarm') return;
      S.alarm = { text, line: S.line, prog: S.prog, t: S.t };
      S.state = 'alarm'; S.mot = null; S.wt = null;
      S.events.push({ t: S.t, e: 'alarm', text });
      S.msg('ALARM: ' + text);
    }
    S.raise = alarm;
    function retFrame() {
      S.stack.pop();
      if (!S.stack.length) { S.state = 'idle'; S.ended = true; S.endT = S.t; S.events.push({ t: S.t, e: 'end' }); S.line = null; }
    }
    function nextIsMove() {
      const fr = S.stack[S.stack.length - 1];
      if (!fr) return false;
      const c = fr.rt.code;
      for (let k = fr.pc; k < c.length; k++) { if (c[k].op === 'nop' || c[k].op === 'decl') continue; return c[k].op === 'move'; }
      return false;
    }
    function exec(st) {
      switch (st.op) {
        case 'nop': return;
        case 'decl': {
          const fr = S.stack[S.stack.length - 1];
          let val;
          const isPos = ['E6POS', 'POS', 'FRAME', 'E6AXIS', 'AXIS'].includes(st.type);
          if (st.e) val = isPos ? (st.e.k === 'agg' ? aggVal(st.e, null) : evalPos(st.e)) : evalN(st.e, X);
          else val = isPos ? { t: st.type.includes('AXIS') ? 'jnt' : 'cart', v: st.type.includes('AXIS') ? S.j.slice() : { x: 0, y: 0, z: 0, w: 0, p: 0, r: 0 }, unset: true } : 0;
          if (st.type === 'INT' && typeof val === 'number') val = Math.round(val);
          fr.vars[st.name] = { type: st.type, val };
          return;
        }
        case 'assign': {
          const lv = st.lv;
          if (lv.k === 'R') { S.regs[lv.n] = evalN(st.e, X); return; }
          if (lv.k === 'prc') { const p = S.pr[lv.n] || (S.pr[lv.n] = { t: 'cart', v: { x: 0, y: 0, z: 0, w: 0, p: 0, r: 0 }, uf: S.uf, ut: S.ut }); const v = evalN(st.e, X); if (p.t === 'jnt') p.v[lv.c - 1] = v; else p.v[CF[lv.c - 1]] = v; return; }
          if (lv.k === 'var') {
            const v = lookVar(lv.name);
            const isPos = ['E6POS', 'POS', 'FRAME', 'E6AXIS', 'AXIS'].includes(v.type);
            if (lv.f) {
              if (!isPos) throw new Error(lv.name + ' is not a position');
              if (v.val.unset) { delete v.val.unset; }
              const n = evalN(st.e, X);
              if (v.val.t === 'jnt') { const k = /^A([1-6])$/.exec(lv.f); if (!k) throw new Error(lv.name + ' is an axis position - use A1..A6'); v.val.v[k[1] - 1] = n; }
              else { if (!KF[lv.f]) throw new Error('Unknown field ' + lv.f); v.val.v[KF[lv.f]] = n; }
              return;
            }
            if (isPos) {
              let pv = st.e.k === 'agg' ? aggVal(st.e, v.val && !v.val.unset ? v.val : null) : evalPos(st.e);
              if (pv.t === 'jnt' && !v.type.includes('AXIS')) pv = { t: 'cart', v: Fpose(fmul(finv(ufF(S.uf)), fmul(fk(pv.v).flange, toolF(S.ut)))) };
              if (pv.t === 'cart' && v.type.includes('AXIS')) throw new Error(lv.name + ' is an axis position (E6AXIS) - assign an axis value');
              delete pv.missing; delete pv.partial;
              v.val = pv;
              return;
            }
            let n = evalN(st.e, X);
            if (typeof n === 'object') throw new Error('Cannot store a position in ' + lv.name);
            if (v.type === 'INT') n = Math.round(n);
            if (v.type === 'BOOL') n = n ? 1 : 0;
            v.val = n;
            return;
          }
          return;
        }
        case 'pset': {
          const s = st.src;
          let val;
          if (s.k === 'LPOS') val = { t: 'cart', v: Fpose(S.tcpIn()), uf: S.uf, ut: S.ut };
          else if (s.k === 'JPOS') val = { t: 'jnt', v: S.j.slice() };
          else if (s.k === 'P' || s.k === 'PR') val = evalPos(s);
          else if (s.k === 'UF' || s.k === 'UT') { const d = (s.k === 'UF' ? frameData().uf : frameData().ut)[s.n] || {}; val = { t: 'cart', v: Object.assign({ x: 0, y: 0, z: 0, w: 0, p: 0, r: 0 }, d) }; }
          else if (s.k === 'PRop') {
            const a = S.pr[s.a], b = S.pr[s.b];
            if (!a || !b) throw new Error('PR[' + (!a ? s.a : s.b) + '] is not set');
            if (a.t !== b.t) throw new Error('Cannot combine a joint PR with a Cartesian PR');
            const sg = s.o === '+' ? 1 : -1;
            val = a.t === 'jnt' ? { t: 'jnt', v: a.v.map((x, i) => x + sg * b.v[i]) } : { t: 'cart', v: Object.fromEntries(CF.map((k) => [k, a.v[k] + sg * b.v[k]])), uf: a.uf, ut: a.ut };
          }
          if (val && val.t === 'cart' && (s.k === 'PRop' || s.k === 'UF' || s.k === 'UT')) { delete val.uf; delete val.ut; }
          S.pr[st.n] = val;
          return;
        }
        case 'set': setSig(st.sig.s, st.sig.n, evalN(st.e, X)); return;
        case 'pulse': setSig(st.sig.s, st.sig.n, 1); S.pulses.push({ s: st.sig.s, n: st.sig.n, until: S.t + evalN(st.t, X), v: 0 }); return;
        case 'pulseoff': setSig(st.sig.s, st.sig.n, 0); S.pulses.push({ s: st.sig.s, n: st.sig.n, until: S.t + evalN(st.t, X), v: 1 }); return;
        case 'wait': if (!evalN(st.cond, X)) S.wt = { cond: st.cond, since: S.t }; return;
        case 'delay': { const d = evalN(st.e, X); if (d > 0) S.wt = { until: S.t + d }; return; }
        case 'jmp': S.stack[S.stack.length - 1].pc = st.to; return;
        case 'jz': if (!evalN(st.cond, X)) S.stack[S.stack.length - 1].pc = st.to; return;
        case 'jnz': if (evalN(st.cond, X)) S.stack[S.stack.length - 1].pc = st.to; return;
        case 'call': {
          if (S.stack.length > 20) throw new Error('Too many nested CALLs (a program calls itself?)');
          const args = (st.args || []).map((a) => evalN(a, X));
          S.stack.push(makeFrame(st.name, args));
          return;
        }
        case 'ret': retFrame(); return;
        case 'halt': S.state = 'pause'; S.msg('Program paused (' + (lang === 'fanuc' ? 'PAUSE' : 'HALT') + ') - press Run to continue'); return;
        case 'abort': S.state = 'idle'; S.stack = []; S.ended = true; S.events.push({ t: S.t, e: 'abort' }); return;
        case 'alarm': alarm(st.text); return;
        case 'msg': S.msg(st.text); return;
        case 'override': S.override = evalN(st.v, X); return;
        case 'timer': { const t = S.timers[st.n] || (S.timers[st.n] = { acc: 0, on: false, t0: 0 }); if (st.act === 'START' && !t.on) { t.on = true; t.t0 = S.t; } else if (st.act === 'STOP' && t.on) { t.acc += S.t - t.t0; t.on = false; } else if (st.act === 'RESET') { t.acc = 0; t.t0 = S.t; } return; }
        case 'fnum': { const n = evalN(st.v, X); if (n) (st.kind === 'uf' ? ufF : toolF)(n); S[st.kind] = n; return; }
        case 'fset': { const p = S.pr[st.pr]; if (!p || p.t !== 'cart') throw new Error('PR[' + st.pr + '] must hold a Cartesian position'); const fd = frameData(); fd[st.kind][st.n] = Object.assign({}, p.v); return; }
        case 'sys': {
          const v = evalN(st.e, X);
          if (st.name === '$VEL.CP') { if (v <= 0 || v > 2) throw new Error('$VEL.CP must be 0.001 - 2 m/s'); S.vel.cp = v * 1000; }
          else if (st.name === '$VEL_AXIS') { if (st.n < 1 || st.n > 6) throw new Error('$VEL_AXIS[1..6]'); S.vel.axis[st.n - 1] = Math.max(1, Math.min(100, v)); }
          else if (st.name === '$OV_PRO') S.override = Math.max(1, Math.min(100, v));
          return;
        }
        case 'move': startMove(st); return;
      }
    }
    // --- motion
    function prof(m, t) {
      // returns s in [0,1] (distance fraction). trapezoid with accel time ta
      const Tc = m.Tc, ta = m.ta;
      const v = 1 / Tc;
      const a1 = m.aIn ? ta : 0, d1 = m.dOut ? ta : 0;
      const Tt = Tc + a1 / 2 + d1 / 2;
      if (t >= Tt) return 1;
      if (a1 && t < a1) return 0.5 * v * t * t / a1;
      const sA = a1 ? 0.5 * v * a1 : 0;
      const tCr = Tt - a1 - d1;
      if (t < a1 + tCr) return sA + v * (t - a1);
      const td = t - a1 - tCr;
      return sA + v * tCr + v * td - 0.5 * v * td * td / d1;
    }
    function circle(p0, p1, p2) {
      const a = vs(p1, p0), b = vs(p2, p0), n = vx(a, b), nl = vl(n);
      if (nl < 1e-3 * vl(a) * vl(b) || nl < 1) return null;
      const nn = vk(n, 1 / nl);
      const c = va(p0, vk(va(vk(vx(n, a), vd(b, b)), vk(vx(b, n), vd(a, a))), 1 / (2 * nl * nl)));
      const r = vl(vs(p0, c));
      const e1 = vk(vs(p0, c), 1 / r), e2 = vx(nn, e1);
      const ang = (p) => { const d = vs(p, c); let t = Math.atan2(vd(d, e2), vd(d, e1)); if (t < 0) t += 2 * Math.PI; return t; };
      const tv = ang(p1), te = ang(p2);
      if (tv > te) return null;
      return { c, r, e1, e2, te };
    }
    function startMove(st) {
      let utn = S.ut, ufn = S.uf;
      if (st.tool !== undefined) { toolF(st.tool); utn = S.ut = st.tool; }
      if (st.base !== undefined) { if (st.base) ufF(st.base); ufn = S.uf = st.base; }
      let pv;
      if (lang === 'kuka' && st.rel) {
        const d = aggVal(st.tgt, null);
        if (d.t === 'jnt') { const v = S.j.slice(); for (const k of Object.keys(st.tgt.o)) { const m = /^A([1-6])$/.exec(k); v[m[1] - 1] += evalN(st.tgt.o[k], X); } pv = { t: 'jnt', v }; }
        else { const cur = Fpose(S.tcpIn(ufn, utn)); const o = st.tgt.o; const v = Object.assign({}, cur); for (const k in o) if (KF[k]) v[KF[k]] += evalN(o[k], X); pv = { t: 'cart', v }; }
      } else pv = evalPos(st.tgt);
      if (lang === 'kuka' && pv.t === 'cart' && pv.missing && pv.missing.length) { const cur = Fpose(S.tcpIn(ufn, utn)); for (const k of pv.missing) pv.v[KF[k]] = cur[KF[k]]; }
      if (lang === 'fanuc' && st.off) {
        const o = S.pr[st.off];
        if (!o) throw new Error('Offset PR[' + st.off + '] is not set');
        if (o.t !== 'cart') throw new Error('Offset PR[' + st.off + '] must be Cartesian');
        if (pv.t === 'jnt') throw new Error('Offset needs a Cartesian position (P[] is a joint position)');
        for (const k of CF) pv.v[k] += o.v[k];
      }
      let fl;
      const tf = posFlange(pv, utn, ufn);
      fl = tf.fl;
      if (lang === 'fanuc' && st.toff) {
        const o = S.pr[st.toff];
        if (!o || o.t !== 'cart') throw new Error('Tool_Offset PR[' + st.toff + '] must be a Cartesian PR');
        const T = toolF(utn);
        const tcp = fmul(fl, T);
        fl = fmul(fmul(tcp, poseF(o.v)), finv(T));
        tf.j = null;
      }
      const ov = (S.override || 100) / 100;
      const m = { kind: st.kind, line: st.line, ta: st.kind === 'J' ? 0.25 : 0.3, aIn: !S.blendIn, dOut: true, cut: 0, settle: 0 };
      const blend = st.cnt && nextIsMove();
      if (blend) { m.dOut = false; }
      else if (st.cnt === null) m.settle = SETTLE;
      S.blendIn = false;
      if (st.kind === 'J') {
        let j1 = tf.j;
        if (!j1) { const r = ik(fl, S.j); if (!r.ok) throw new Error('Cannot reach the position: ' + r.why); j1 = r.j; }
        for (let i = 0; i < 6; i++) if (j1[i] < LIM[i][0] - 1e-6 || j1[i] > LIM[i][1] + 1e-6) throw new Error('J' + (i + 1) + ' limit: ' + j1[i].toFixed(1) + '\u00b0');
        let pct = st.spd ? (st.spd.u === 'pct' ? st.spd.v : 100) : 100;
        let Tc = 0;
        for (let i = 0; i < 6; i++) {
          const vi = VMAX[i] * (lang === 'kuka' && !st.spd ? S.vel.axis[i] : pct) / 100 * ov * (S.t1 ? 0.25 : 1);
          Tc = Math.max(Tc, Math.abs(j1[i] - S.j[i]) / vi);
        }
        if (st.spd && st.spd.u === 'sec') Tc = Math.max(Tc, st.spd.v / ov);
        m.j0 = S.j.slice(); m.j1 = j1; m.Tc = Math.max(Tc, 0.05);
        if (blend) m.cut = 0.25 * st.cnt / 100;
      } else {
        const T = toolF(utn);
        const tcp0 = fmul(fk(S.j).flange, T), tcp1 = fmul(fl, T);
        m.T = T; m.q0 = Rq(tcp0.R); m.q1 = Rq(tcp1.R); m.p0 = tcp0.t; m.p1 = tcp1.t;
        let dist = vl(vs(m.p1, m.p0));
        if (st.kind === 'C') {
          const pvv = evalPos(st.via);
          const vf = posFlange(pvv, utn, ufn).fl;
          const pv1 = fmul(vf, T).t;
          const cc = circle(m.p0, pv1, m.p1);
          if (!cc) throw new Error('Circular move: the three points are in a line or in the wrong order');
          m.circ = cc; dist = cc.r * cc.te;
        }
        const ang = rotAngle(tcp0.R, tcp1.R);
        let v = st.spd ? (st.spd.u === 'mms' ? st.spd.v : st.spd.u === 'max' ? 2000 : 0) : S.vel.cp;
        v = v * ov;
        if (S.t1) v = Math.min(v, 250);
        let Tc = v > 0 ? dist / v : 0;
        const rotv = (st.spd && st.spd.u === 'deg' ? st.spd.v : 180) * ov;
        Tc = Math.max(Tc, ang / rotv);
        if (st.spd && st.spd.u === 'sec') Tc = Math.max(Tc, st.spd.v / ov);
        m.Tc = Math.max(Tc, 0.05);
        if (blend) m.cut = Math.min(0.5, (st.cnt / 100) * 120 / Math.max(dist, 1));
      }
      if (m.aIn === false) { /* blending from previous move */ }
      m.Tt = m.Tc + (m.aIn ? m.ta / 2 : 0) + (m.dOut ? m.ta / 2 : 0);
      m.t = 0; m.blend = blend;
      S.mot = m;
    }
    function stepMotion(dt) {
      const m = S.mot;
      if (m.settling !== undefined) { m.settling -= dt; if (m.settling <= 0) endMotion(); return; }
      m.t += dt;
      const s = prof(m, m.t);
      let nj;
      if (m.kind === 'J') nj = m.j0.map((a, i) => a + (m.j1[i] - a) * s);
      else {
        let p;
        if (m.circ) { const th = m.circ.te * s; p = va(m.circ.c, va(vk(m.circ.e1, m.circ.r * Math.cos(th)), vk(m.circ.e2, m.circ.r * Math.sin(th)))); }
        else p = va(m.p0, vk(vs(m.p1, m.p0), s));
        const R = qR(slerp(m.q0, m.q1, s));
        const fl = fmul({ R, t: p }, finv(m.T));
        const r = ik(fl, S.j);
        if (!r.ok) { alarm('Linear move stopped: ' + r.why + ' (line ' + m.line + ')'); return; }
        if (dt > 0) for (let i = 0; i < 6; i++) { const w = Math.abs(r.j[i] - S.j[i]) / dt; if (w > VMAX[i] * 1.6 && Math.abs(r.j[i] - S.j[i]) > 2) { alarm('Near a singularity: J' + (i + 1) + ' would have to turn too fast on this linear move (line ' + m.line + '). Use a joint move or change the wrist orientation.'); return; } }
        nj = r.j;
      }
      S.j = nj;
      if (m.cut > 0 && s >= 1 - m.cut) { S.blendIn = true; endMotion(); return; }
      if (m.t >= m.Tt) { if (m.kind === 'J') S.j = m.j1.slice(); if (m.settle > 0) { m.settling = m.settle; return; } if (m.blend) S.blendIn = true; endMotion(); }
    }
    function endMotion() { S.mot = null; if (S.pauseOnDone) { S.pauseOnDone = false; S.state = 'pause'; } }
    // --- jogging + teach
    S.jog = function (mode, axis, dir, pct, dt) {
      if (S.state === 'run') return 'Program is running';
      if (S.state === 'alarm') return 'Reset the alarm first';
      const k = pct / 100;
      if (mode === 'joint') {
        const nj = S.j.slice();
        nj[axis] += dir * VMAX[axis] * 0.25 * k * dt;
        if (nj[axis] > LIM[axis][1] || nj[axis] < LIM[axis][0]) return 'J' + (axis + 1) + ' is at its limit';
        if (!safe(nj)) return S.lastHit;
        S.j = nj;
        return null;
      }
      const ufn = mode === 'user' ? S.uf : 0;
      const T = toolF(S.ut);
      const tcp = fmul(fk(S.j).flange, T);
      let R = tcp.R, p = tcp.t;
      const base = mode === 'tool' ? tcp.R : ufF(ufn).R;
      if (axis < 3) p = va(p, vk(col(base, axis), dir * 250 * k * dt));
      else R = mm(raxis(col(base, axis - 3), dir * 45 * k * dt * D), R);
      const fl = fmul({ R, t: p }, finv(T));
      const r = ik(fl, S.j);
      if (!r.ok) return 'Cannot jog further: ' + r.why;
      for (let i = 0; i < 6; i++) if (Math.abs(r.j[i] - S.j[i]) > Math.max(3, VMAX[i] * dt * 1.5)) return 'Near a singularity (J' + (i + 1) + ') - jog in JOINT mode to move away';
      if (!safe(r.j)) return S.lastHit;
      S.j = r.j;
      return null;
    };
    function safe(nj) { const old = S.j; S.j = nj; const hit = collide(true); S.j = old; S.lastHit = hit; return !hit; }
    S.moveTo = function (pv, pct) {
      if (S.state === 'run') return 'Program is running';
      try {
        const tf = posFlange(pv, pv.ut !== undefined ? pv.ut : S.ut, pv.uf !== undefined ? pv.uf : S.uf);
        let j1 = tf.j;
        if (!j1) { const r = ik(tf.fl, S.j); if (!r.ok) return 'Cannot reach: ' + r.why; j1 = r.j; }
        let Tc = 0;
        for (let i = 0; i < 6; i++) Tc = Math.max(Tc, Math.abs(j1[i] - S.j[i]) / (VMAX[i] * (pct || 10) / 100));
        S.mot = { kind: 'J', j0: S.j.slice(), j1, Tc: Math.max(Tc, 0.1), ta: 0.25, aIn: true, dOut: true, cut: 0, settle: 0, t: 0, manual: true };
        S.mot.Tt = S.mot.Tc + 0.25;
        S.state = S.state === 'alarm' ? 'alarm' : 'jogmove';
      } catch (e) { return e.message; }
      return null;
    };
    S.posNow = function (kind) {
      if (kind === 'jnt') return { t: 'jnt', v: S.j.map((x) => Math.round(x * 1000) / 1000) };
      const p = Fpose(S.tcpIn());
      for (const k of CF) p[k] = Math.round(p[k] * 1000) / 1000;
      const o = { t: 'cart', v: p };
      if (lang === 'fanuc') { o.uf = S.uf; o.ut = S.ut; }
      return o;
    };
    // --- devices + physics
    function devices(dt) {
      // pulses
      S.pulses = S.pulses.filter((p) => { if (S.t >= p.until) { setSig(p.s, p.n, p.v); return false; } return true; });
      for (const f of S.cell.feeders) {
        const at = S.parts.find((q) => !q.gone && !q.held && !q.moving && Math.hypot(q.x - f.x, q.y - f.y) < 30);
        const sliding = S.parts.find((q) => q.feeder === f && q.slide);
        if (!at && !sliding) {
          if (f.n < (f.count === undefined ? 1e9 : f.count)) {
            f.wait -= dt;
            if (f.wait <= 0) {
              const spec = (f.seq || [{}])[f.n % (f.seq || [{}]).length];
              const part = addPart(Object.assign({ x: f.x + (f.dx || 0), y: f.y + (f.dy || 0) }, spec));
              part.feeder = f;
              const mis = f.misplace && f.misplace[f.n];
              part.slide = { x0: f.x - (f.slideX || 0), y0: f.y - (f.slideY || 0), x1: f.x + (mis ? mis[0] : 0), y1: f.y + (mis ? mis[1] : 0), t: 0, T: f.slideT || 0 };
              part.x = part.slide.x0; part.y = part.slide.y0;
              f.n++;
              f.wait = f.delay === undefined ? 1 : f.delay;
            }
          }
        }
        const present = S.parts.find((q) => !q.gone && !q.held && !q.slide && Math.hypot(q.x - f.x, q.y - f.y) < 40);
        if (f.di) S.sig.DI[f.di] = present ? 1 : 0;
        if (f.badDi) S.sig.DI[f.badDi] = present && present.bad ? 1 : 0;
        if (f.typeDi) f.typeDi.forEach((di, b) => { S.sig.DI[di] = present && ((present.type >> b) & 1) ? 1 : 0; });
      }
      for (const q of S.parts) if (q.slide) {
        const sl = q.slide; sl.t += dt;
        const k = sl.T ? Math.min(1, sl.t / sl.T) : 1;
        q.x = sl.x0 + (sl.x1 - sl.x0) * k; q.y = sl.y0 + (sl.y1 - sl.y0) * k;
        if (k >= 1) { delete q.slide; q.z = supportAt(q, q.x, q.y); }
      }
      for (const o of S.cell.outs) {
        const z = S.cell.zones.find((zz) => zz.id === o.zone);
        for (const q of S.parts) {
          if (q.gone || q.held) continue;
          if (!q.moving && z && Math.abs(q.x - z.x) <= z.w / 2 && Math.abs(q.y - z.y) <= z.d / 2) q.moving = { o, d: 0, wait: 0.4 };
          if (q.moving && q.moving.o === o) {
            if (q.moving.wait > 0) { const tp = S.physTip('grip'); const near = Math.abs(tp[0] - q.x) < q.w / 2 + 25 && Math.abs(tp[1] - q.y) < q.d / 2 + 25 && tp[2] < q.z + q.h + 10; if (!near) q.moving.wait -= dt; continue; }
            const sp = (o.speed || 250) * dt;
            q.x += (o.dir ? o.dir[0] : 1) * sp; q.y += (o.dir ? o.dir[1] : 0) * sp; q.moving.d += sp;
            if (q.moving.d >= (o.len || 400)) { q.gone = true; S.delivered.push({ id: q.id, color: q.color, bad: q.bad, type: q.type, machined: q.machined, zone: o.zone, t: S.t }); S.events.push({ t: S.t, e: 'delivered', id: q.id, zone: o.zone }); }
          }
        }
      }
      const M = S.cell.machine;
      if (M) {
        const fx = S.cell.zones.find((zz) => zz.id === M.fixture);
        const inFix = S.parts.find((q) => !q.gone && !q.held && fx && Math.abs(q.x - fx.x) <= fx.w / 2 && Math.abs(q.y - fx.y) <= fx.d / 2);
        const start = getRawOut(M.startDo);
        if (M.st === 'idle' && start && !M.lastStart) {
          if (robotIn(M.box)) alarm('The machine was started with the robot inside it - the door closed on the arm');
          else if (!inFix) { S.events.push({ t: S.t, e: 'machine-empty' }); }
          else { M.st = 'run'; M.tm = 0; M.part = inFix; S.events.push({ t: S.t, e: 'machine-start' }); }
        }
        M.lastStart = start;
        if (M.st === 'run') {
          M.tm += dt;
          M.door = Math.max(0, M.door - dt * 2.5);
          if (robotIn(M.box) && M.door < 0.9) alarm('The robot entered the machine while it was running');
          if (M.tm >= (M.cycle || 3)) { M.st = 'done'; if (M.part) { M.part.machined = true; M.part.color = M.doneColor || 'silver'; } S.events.push({ t: S.t, e: 'machine-done' }); }
        } else M.door = Math.min(1, M.door + dt * 2.5);
        if (M.st === 'done' && (!inFix || inFix !== M.part)) M.st = 'idle';
        if (M.doneDi) S.sig.DI[M.doneDi] = M.st === 'done' && M.door >= 1 ? 1 : 0;
        if (M.readyDi) S.sig.DI[M.readyDi] = M.st === 'idle' && M.door >= 1 ? 1 : 0;
      }
      if (S.cell.camera) {
        const C = S.cell.camera;
        const hp = S.grip.held;
        const tip = S.physTip('grip');
        const over = hp && Math.abs(tip[0] - C.x) < 25 && Math.abs(tip[1] - C.y) < 25 && tip[2] > C.z + 40 && tip[2] < C.z + 260;
        const still = !S.mot;
        C.dwell = over && still ? (C.dwell || 0) + dt : 0;
        const done = C.dwell >= (C.time || 0.5);
        if (C.di) S.sig.DI[C.di] = done ? 1 : 0;
        if (C.badDi) S.sig.DI[C.badDi] = done && hp.bad ? 1 : 0;
        if (done && hp && !hp.inspected) { hp.inspected = true; S.events.push({ t: S.t, e: 'inspected', id: hp.id }); }
      }
      if (S.cell.logic) S.cell.logic(S, dt);
    }
    function getRawOut(n) { return S.sig.DO[n] || 0; }
    function robotIn(b) { if (!b) return false; const f = fk(S.j); for (const p of [S.physTip('grip'), f.flange.t, f.wc]) if (inFoot(b, p[0], p[1]) && p[2] < (b.z0 || 0) + b.h && p[2] > (b.z0 || 0)) return true; return false; }
    S.robotIn = robotIn;
    function gripper(dt) {
      const cmd = S.sig.RO[1] ? 1 : 0;
      const g = S.grip;
      if (!cmd && g.held) release();
      const target = cmd ? 0 : 1;
      const was = g.pos;
      const gt = S.cell.def.gripTime || GRIP_TIME;
      if (g.pos !== target) g.pos = target < g.pos ? Math.max(target, g.pos - dt / gt) : Math.min(target, g.pos + dt / GRIP_TIME);
      if (cmd && was > 0 && g.pos <= 0 && !g.held) tryGrasp();
      S.sig.RI[1] = g.held ? 1 : 0;
    }
    function gripFrame() { const f = fk(S.j).flange; return { R: f.R, t: va(f.t, mv(f.R, S.cell.tools.grip)) }; }
    function tryGrasp() {
      if (S.cell.tool === 'pen') return;
      const gf = gripFrame(), p = gf.t, a = col(gf.R, 0);
      let best = null;
      for (const q of S.parts) {
        if (q.gone || q.held || q.slide) continue;
        const top = q.z + q.h;
        if (Math.abs(p[0] - q.x) < 12 && Math.abs(p[1] - q.y) < 12 && p[2] <= top + 4 && p[2] >= top - 32) { if (!best || q.z > best.z) best = q; }
      }
      if (!best) { S.events.push({ t: S.t, e: 'grip-empty' }); return; }
      if (best.slip > 0) { best.slip--; S.events.push({ t: S.t, e: 'grip-empty', slip: true }); S.msg('The part slipped out of the gripper'); return; }
      if (a[2] > -0.93) { S.events.push({ t: S.t, e: 'grip-tilted' }); S.msg('Gripper closed but the tool is not vertical - the part slipped'); return; }
      const pf = { R: rz(best.yaw * D), t: [best.x, best.y, best.z] };
      best.rel = fmul(finv(gf), pf);
      best.held = true; best.moving = null;
      S.grip.held = best;
      S.events.push({ t: S.t, e: 'grip', id: best.id });
    }
    function heldFrame(q) { return fmul(gripFrame(), q.rel); }
    function release() {
      const q = S.grip.held; S.grip.held = null;
      const f = heldFrame(q);
      q.held = false;
      q.x = f.t[0]; q.y = f.t[1];
      q.yaw = Math.atan2(f.R[1][0], f.R[0][0]) / D;
      const bottom = f.t[2];
      const sup = supportAt(q, q.x, q.y);
      const drop = bottom - sup;
      const bin = S.cell.boxes.find((b) => b.bin && inFoot(b, q.x, q.y));
      q.z = sup;
      if (drop > 15 && !bin) { q.dropped = true; S.events.push({ t: S.t, e: 'drop', id: q.id, h: drop }); S.msg('Part dropped from ' + drop.toFixed(0) + ' mm'); }
      if (bin) { q.inBin = bin.id; q.z = bin.z0 + 10 + Math.random() * 0; }
      S.events.push({ t: S.t, e: 'release', id: q.id, x: q.x, y: q.y, z: q.z, drop });
    }
    function collide(probe) {
      const f = fk(S.j);
      if (f.wc[2] < 60 || f.flange.t[2] < 30) return 'The robot arm hit the floor';
      const tips = [['grip', S.physTip('grip')]];
      if (S.cell.tool !== 'gripper') tips.push(['pen', S.physTip('pen')]);
      const M = S.cell.machine;
      for (const b of S.cell.boxes) {
        if (b.open) continue;
        const top = b.surf !== undefined ? b.surf : boxTop(b);
        for (const [k, p] of tips) {
          if (k === 'grip' && S.cell.tool === 'pen') continue;
          if (inFoot(b, p[0], p[1]) && p[2] < top - (k === 'pen' ? 3 : 1) && p[2] > (b.z0 || 0) - 5) return (k === 'pen' ? 'The pen was pushed into the ' : 'The gripper hit the ') + (b.label || 'table');
        }
        for (const p of [f.flange.t, f.wc]) if (inFoot(b, p[0], p[1], 40) && p[2] < top + 40 && p[2] > (b.z0 || 0) - 5) return 'The robot wrist hit the ' + (b.label || 'table');
        const hq = S.grip.held;
        if (hq) { const hf = heldFrame(hq); if (inFoot(b, hf.t[0], hf.t[1], hq.w / 2 - 4) && hf.t[2] < top - 2 && hf.t[2] > (b.z0 || 0) - 5 - hq.h) return 'The part in the gripper hit the ' + (b.label || 'table'); }
      }
      if (M && M.door < 0.95 && robotIn(M.box) && !probe) return 'The robot is inside the machine while its door is closing';
      if (S.cell.tool !== 'pen') {
        const p = tips[0][1];
        for (const q of S.parts) {
          if (q.gone || q.held || q.slide) continue;
          const top = q.z + q.h;
          if (Math.abs(p[0] - q.x) < q.w / 2 + 10 && Math.abs(p[1] - q.y) < q.d / 2 + 10 && p[2] < top - 2 && p[2] > q.z - 5) {
            const centred = Math.abs(p[0] - q.x) < 12 && Math.abs(p[1] - q.y) < 12;
            if (!centred) return 'The gripper fingers landed on a part (not centred over it)';
            if (p[2] < top - 34) return 'The gripper pushed into a part (too low)';
            if (S.grip.pos < 0.5 && !S.grip.held && p[2] < S.lastTipZ - 0.05) return 'The gripper came down on a part while closed';
          }
        }
        const hq = S.grip.held;
        if (hq) {
          const hf = heldFrame(hq);
          for (const q of S.parts) { if (q === hq || q.gone || q.held || q.slide) continue; if (Math.abs(hf.t[0] - q.x) < (q.w + hq.w) / 2 - 4 && Math.abs(hf.t[1] - q.y) < (q.d + hq.d) / 2 - 4 && hf.t[2] < q.z + q.h - 2 && hf.t[2] + hq.h > q.z + 2) return 'The part in the gripper hit another part'; }
        }
      }
      void probe;
      return null;
    }
    function pen() {
      if (S.cell.tool === 'gripper') return;
      const p = S.physTip('pen');
      let top = null;
      for (const b of S.cell.boxes) if (inFoot(b, p[0], p[1])) top = Math.max(top === null ? -1e9 : top, b.surf !== undefined ? b.surf : boxTop(b));
      const on = top !== null && p[2] <= top + 1.5 && p[2] >= top - 3;
      const last = S.marks[S.marks.length - 1];
      if (on) {
        if (!last || last.up || Math.hypot(p[0] - last.x, p[1] - last.y) > 2) S.marks.push({ x: p[0], y: p[1], z: top, t: S.t });
      } else if (last && !last.up) S.marks.push({ up: true });
    }
    S.tick = function (dt) {
      S.t += dt;
      try {
        devices(dt);
        if (S.state === 'run' && !S.mot) {
          if (S.wt) {
            if (S.wt.until !== undefined ? S.t >= S.wt.until : evalN(S.wt.cond, X)) { S.wt = null; if (S.stepMode) S.state = 'pause'; }
          }
          let budget = 400;
          while (S.state === 'run' && !S.mot && !S.wt && budget-- > 0) {
            const fr = S.stack[S.stack.length - 1];
            if (!fr) { S.state = 'idle'; break; }
            const code = fr.rt.code;
            if (fr.pc >= code.length) { retFrame(); continue; }
            const st = code[fr.pc];
            S.line = st.line; S.prog = lang === 'fanuc' ? fr.name : 'MAIN';
            fr.pc++;
            exec(st);
            S.maxStmts++;
            if (S.stepMode && st.op !== 'nop' && st.op !== 'decl' && S.state === 'run') { if (S.mot) S.pauseOnDone = true; else if (!S.wt) S.state = 'pause'; break; }
          }
        }
      } catch (e) { alarm(e.message + (S.line ? ' (line ' + S.line + ')' : '')); }
      for (const k in S.timers) void k;
      if (S.mot && (S.state === 'run' || S.state === 'jogmove' || (S.state === 'pause' && S.pauseOnDone))) {
        if (S.state !== 'pause') { try { stepMotion(dt); } catch (e) { alarm(e.message); } }
        if (S.mot === null && S.state === 'jogmove') S.state = 'idle';
      }
      gripper(dt);
      if (S.state !== 'alarm') { const hit = collide(false); if (hit) { alarm(hit); S.events.push({ t: S.t, e: 'crash', text: hit }); } }
      pen();
      S.lastTipZ = S.physTip('grip')[2];
      const tp = S.physTip(S.cell.tool === 'pen' ? 'pen' : 'grip');
      const lt = S.trail[S.trail.length - 1];
      if (!lt || Math.hypot(tp[0] - lt[1], tp[1] - lt[2], tp[2] - lt[3]) > 1) { S.trail.push([S.t, tp[0], tp[1], tp[2]]); if (S.live && S.trail.length > 4000) S.trail.splice(0, 1000); }
      if (S.cell.tool === 'dual') { const pp = S.physTip('pen'); (S.trail2 = S.trail2 || []).push([S.t, pp[0], pp[1], pp[2]]); if (S.live && S.trail2.length > 4000) S.trail2.splice(0, 1000); }
    };
    S.setGrip = function (on) { if (S.state === 'run') return; S.sig.RO[1] = on ? 1 : 0; };
    S.resetCell = resetCell;
    resetCell();
    return S;
  }

  // ------------------------------------------------------------------ grading
  const H = {
    partsIn(S, zoneId, f) { const z = S.cell.zones.find((q) => q.id === zoneId); if (!z) return []; return S.parts.filter((q) => !q.gone && !q.held && Math.abs(q.x - z.x) <= z.w / 2 && Math.abs(q.y - z.y) <= z.d / 2 && (!f || f(q))); },
    delivered(S, zoneId, f) { return S.delivered.filter((d) => (!zoneId || d.zone === zoneId) && (!f || f(d))); },
    ev(S, e) { return S.events.filter((x) => x.e === e); },
    visited(trail, pts, tol) {
      let k = 0, i = 0;
      for (; i < trail.length && k < pts.length; i++) { const p = pts[k], q = trail[i]; if (Math.hypot(q[1] - p[0], q[2] - p[1], q[3] - p[2]) <= tol) k++; }
      return k;
    },
    nearest(trail, p) { let b = Infinity; for (const q of trail) b = Math.min(b, Math.hypot(q[1] - p[0], q[2] - p[1], q[3] - p[2])); return b; },
    atHome(S) { return S.j.every((v, i) => Math.abs(v - HOME[i]) < 0.5); },
    ended(S) { return !!S.ended; },
    outEvents(S, s, n, v) { return S.events.filter((x) => x.e === 'out' && x.s === s && x.n === n && (v === undefined || x.v === v)); },
  };
  function runGrade(ex, lang, prog, opts) {
    opts = opts || {};
    const res = { ok: true, items: [], time: 0 };
    const code = compile(lang, prog);
    if (code.errors.length) { res.ok = false; res.items.push({ ok: false, d: 'Program compiles', why: code.errors.slice(0, 3).map((e) => (e.prog && lang === 'fanuc' ? e.prog + ' ' : '') + 'line ' + e.line + ': ' + e.msg).join('; ') }); return res; }
    const scen = [].concat(ex.grade || [{}]);
    for (let si = 0; si < scen.length; si++) {
      const sc = scen[si];
      const S = createSim({ ex, lang, prog });
      S.load(code);
      if (sc.setup) sc.setup(S);
      S.start(prog.main || 'MAIN');
      const dt = 0.02, tMax = sc.tMax || ex.tMax || 90;
      const inputs = (sc.inputs || []).slice();
      while (S.t < tMax) {
        for (let k = inputs.length - 1; k >= 0; k--) if (S.t >= inputs[k][0]) { S.setIn(inputs[k][1], inputs[k][2]); inputs.splice(k, 1); }
        S.tick(dt);
        if (S.state === 'alarm') break;
        if (S.state === 'pause') { if (sc.pauseOk) S.resume(); else break; }
        if (S.state === 'idle' && !S.mot && !inputs.length && !sc.runOn) break;
        if (sc.until && sc.until(S)) break;
      }
      res.time = Math.max(res.time, S.t);
      const pre = scen.length > 1 ? (sc.name || 'Run ' + (si + 1)) + ': ' : '';
      if (S.alarm && !ex.allowAlarm) res.items.push({ ok: false, d: pre + 'No alarms', why: S.alarm.text });
      else if (S.state === 'pause' && !sc.pauseOk) res.items.push({ ok: false, d: pre + 'Program runs without pausing', why: 'the program paused' });
      for (const t of ex.tests || []) {
        let r;
        try { r = t.f(S, H, sc); } catch (e) { r = 'test error: ' + e.message; }
        const ok = r === true;
        res.items.push({ ok, d: pre + (typeof t.d === 'function' ? t.d(lang) : t.d), why: ok ? '' : (typeof r === 'string' ? r : '') });
      }
      res.sims = (res.sims || []).concat([S]);
    }
    res.ok = res.items.every((x) => x.ok);
    void opts;
    return res;
  }
  function gradeLive(ex, S) {
    const res = { ok: true, items: [] };
    for (const t of ex.tests || []) {
      let r;
      try { r = t.f(S, H, {}); } catch (e) { r = 'test error: ' + e.message; }
      res.items.push({ ok: r === true, d: typeof t.d === 'function' ? t.d(S.lang) : t.d, why: r === true ? '' : (typeof r === 'string' ? r : '') });
    }
    res.ok = res.items.every((x) => x.ok);
    return res;
  }
  // tool-down position for a TCP point: neutral -> language value
  function downPos(lang, x, y, z, yaw) {
    yaw = yaw || 0;
    if (lang === 'fanuc') return { t: 'cart', v: { x, y, z, w: 180, p: 0, r: yaw }, uf: 0, ut: 1 };
    return { t: 'cart', v: { x, y, z, w: 0, p: 90, r: yaw } };
  }
  function txt(lang, s) {
    if (typeof s !== 'string') return s;
    const F = lang === 'fanuc';
    return s.replace(/\[\[([\s\S]*?)\|\|([\s\S]*?)\]\](?!\])/g, (_, a, b) => (F ? a : b))
      .replace(/\{DI(\d+)\}/g, (_, n) => (F ? 'DI[' + n + ']' : '$IN[' + n + ']'))
      .replace(/\{DO(\d+)\}/g, (_, n) => (F ? 'DO[' + n + ']' : '$OUT[' + n + ']'))
      .replace(/\{GRIP\}/g, F ? 'RO[1]' : '$OUT[1]').replace(/\{GRIPPED\}/g, F ? 'RI[1]' : '$IN[1]')
      .replace(/\{ON\}/g, F ? 'ON' : 'TRUE').replace(/\{OFF\}/g, F ? 'OFF' : 'FALSE')
      .replace(/\{J\}/g, F ? 'J' : 'PTP').replace(/\{L\}/g, F ? 'L' : 'LIN').replace(/\{C\}/g, F ? 'C' : 'CIRC')
      .replace(/\{HOME\}/g, F ? 'P[1]' : 'HOME').replace(/\{P(\d+)\}/g, (_, n) => (F ? 'P[' + n + ']' : 'P' + n))
      .replace(/\{PR(\d+)\}/g, (_, n) => (F ? 'PR[' + n + ']' : 'P' + n))
      .replace(/\{UF\}/g, F ? 'UFRAME' : 'BASE').replace(/\{UT\}/g, F ? 'UTOOL' : 'TOOL');
  }
  G.LLRobot = { D, ARM, LIM, VMAX, HOME, LANG, fk, ik, fmul, finv, poseF, Fpose, wprR, Rwpr, mm, mv, rz, ry, rx, tr, col, va, vs, vk, vl, toolInFlange, compile, createSim, runGrade, gradeLive, H, downPos, txt, clone, kukaToPose };
  if (typeof module !== 'undefined') module.exports = G.LLRobot;
})(typeof window !== 'undefined' ? window : globalThis);
