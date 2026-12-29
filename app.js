/* LadderLab application: ladder editor, simulator UI, exercises, persistence. */
(function () {
  'use strict';
  const LL = window.LL, EXR = window.LLX;
  const I = LL.I;
  const $ = (id) => document.getElementById(id);
  const h = (tag, attrs, ...kids) => {
    const e = document.createElement(tag);
    if (attrs) for (const k in attrs) {
      const v = attrs[k];
      if (v === undefined || v === null || v === false) continue;
      if (k === 'class') e.className = v;
      else if (k === 'style') e.style.cssText = v;
      else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else if (k === 'html') e.innerHTML = v;
      else e.setAttribute(k, v === true ? '' : v);
    }
    for (const c of kids.flat()) if (c !== null && c !== undefined && c !== false) e.append(c.nodeType ? c : document.createTextNode(String(c)));
    return e;
  };
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const DT = 10; // scan time ms

  // ---------- Instruction help text ----------
  const HELP = {
    XIC: 'True when the bit is 1 (ON). Think "is it closed / on?".',
    XIO: 'True when the bit is 0 (OFF). Think "is it open / off?".',
    OTE: 'Writes the rung condition to the bit: 1 when the rung is true, 0 when false.',
    OTL: 'Sets the bit to 1 when the rung is true. It stays 1 until an OTU clears it.',
    OTU: 'Clears the bit to 0 when the rung is true.',
    ONS: 'Passes a true rung for exactly one scan on a false-to-true transition. Needs its own storage bit.',
    OSR: 'Sets the Output Bit for one scan when the rung goes false-to-true.',
    OSF: 'Sets the Output Bit for one scan when the rung goes true-to-false.',
    TON: 'Timer On Delay: while the rung is true ACC counts up in ms; DN turns on when ACC reaches PRE. Resets when the rung goes false. EN = rung true, TT = timing.',
    TOF: 'Timer Off Delay: DN is on while the rung is true and stays on for PRE ms after the rung goes false.',
    RTO: 'Retentive Timer On: like TON but keeps ACC when the rung goes false. Clear it with RES.',
    CTU: 'Count Up: ACC +1 on each false-to-true rung transition. DN when ACC >= PRE.',
    CTD: 'Count Down: ACC -1 on each false-to-true rung transition. DN when ACC >= PRE.',
    RES: 'Reset a TIMER or COUNTER: clears ACC and the status bits.',
    EQU: 'True when Source A = Source B.', NEQ: 'True when Source A is not equal to Source B.',
    GRT: 'True when Source A > Source B.', GEQ: 'True when Source A >= Source B.',
    LES: 'True when Source A < Source B.', LEQ: 'True when Source A <= Source B.',
    LIM: 'True when Low Limit <= Test <= High Limit (circular if Low > High).',
    ADD: 'Dest = Source A + Source B.', SUB: 'Dest = Source A - Source B.', MUL: 'Dest = Source A * Source B.',
    DIV: 'Dest = Source A / Source B. Integer operands give an integer result (truncated).',
    MOD: 'Dest = remainder of Source A / Source B.', NEG: 'Dest = -Source.', ABS: 'Dest = |Source|.',
    CPT: 'Dest = Expression. Use + - * / MOD, brackets, ABS() SQR() TRN() and tag names.',
    MOV: 'Copies Source into Dest.', CLR: 'Sets Dest to 0.',
    AND: 'Dest = A AND B, bit by bit.', OR: 'Dest = A OR B, bit by bit.', XOR: 'Dest = A XOR B, bit by bit.', NOT: 'Dest = NOT Source, bit by bit.',
    SCP: 'Scales Input linearly from (Input Min..Input Max) to (Scaled Min..Scaled Max).',
    JSR: 'Executes another routine of the program, then returns. Input Par: use 0.',
    AFI: 'Always False: makes the rung false. Handy for disabling a rung while testing.',
    NOP: 'No operation: does nothing.',
  };
  const FAV = ['XIC', 'XIO', 'OTE', 'OTL', 'OTU', 'ONS', 'TON', 'TOF', 'CTU', 'RES', 'EQU', 'GRT', 'MOV', 'ADD'];
  const CATS = ['Favorites', 'Bit', 'Timer/Counter', 'Input/Output', 'Compare', 'Compute/Math', 'Move/Logical', 'Program Control'];
  const LIT_DEF = { TON: ['?', '1000', '0'], TOF: ['?', '1000', '0'], RTO: ['?', '1000', '0'], CTU: ['?', '10', '0'], CTD: ['?', '10', '0'], JSR: ['?', '0'] };

  // ---------- State ----------
  let S = { progress: {}, programs: {}, cur: '1.1', unlockAll: false, hints: {}, solShown: {} };
  let ex = null;            // current exercise
  let prog = null;          // { routines: {name: rungs[]}, order: [], userTags: [] }
  let curRoutine = 'MainRoutine';
  let centerTab = 'routine'; // 'routine' | 'tags'
  let sel = null;           // selection
  let undoStack = [], redoStack = [];
  let clipboard = null;
  let sim = null, running = false, loopId = 0, lastT = 0, acc = 0;
  let ioState = {};         // input device states when offline/online: name -> {pressed|value}
  let latched = {};
  let errs = [];            // verify errors
  let liveNodes = [];
  let defs = [], defByName = {};
  let palCat = 'Favorites';
  let bTabL = 'io', bTabR = 'grader';
  let graderResult = null, searchResult = null;
  let dirty = false, edits = false;
  let dragging = null;
  let saveTimer = 0;
  let editingOp = null;
  let outDevs = [];

  // ---------- Persistence ----------
  const API = 'api/state';
  let desktop = false; // true when served by the LadderLab desktop app (progress file on disk)
  async function loadState() {
    let data = null;
    try {
      const r = await fetch(API, { cache: 'no-store' });
      if (r.ok && /json/.test(r.headers.get('content-type') || '')) { data = await r.json(); desktop = true; }
    } catch (e) { /* web version: browser storage only */ }
    if (!data || !Object.keys(data).length) { try { data = JSON.parse(localStorage.getItem('ladderlab') || 'null'); } catch (e) { data = null; } }
    if (data && typeof data === 'object') S = Object.assign(S, data);
  }
  function saveNow() {
    clearTimeout(saveTimer);
    storeProgram();
    const body = JSON.stringify(S);
    try { localStorage.setItem('ladderlab', body); } catch (e) { /* ignore */ }
    if (desktop) fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body }).catch(() => {});
    dirty = false;
  }
  function saveSoon() { dirty = true; clearTimeout(saveTimer); saveTimer = setTimeout(saveNow, 600); }
  function storeProgram() {
    if (!ex || !prog) return;
    const r = {};
    for (const n of prog.order) r[n] = LL.routineText(prog.routines[n]);
    S.programs[ex.id] = { routines: r, order: prog.order.slice(), userTags: prog.userTags.slice() };
  }

  // ---------- Exercises ----------
  const byId = {};
  EXR.list.forEach((e) => { byId[e.id] = e; });
  function levelStats(lv) {
    const L = EXR.levels.find((l) => l.n === lv);
    const done = L.ex.filter((e) => S.progress[e.id] && S.progress[e.id].passed).length;
    return { done, total: L.ex.length };
  }
  function levelUnlocked(lv) {
    if (S.unlockAll || lv === 1) return true;
    const p = levelStats(lv - 1);
    return levelUnlocked(lv - 1) && p.done >= Math.ceil(p.total * 0.8);
  }
  function totalPassed() { return EXR.list.filter((e) => S.progress[e.id] && S.progress[e.id].passed).length; }

  function starterProgram(e) {
    const names = [];
    const add = (n) => { if (!names.includes(n)) names.push(n); };
    add('MainRoutine');
    Object.keys(e.starter || {}).forEach(add);
    Object.keys(e.solution || {}).forEach(add);
    const routines = {};
    for (const n of names) routines[n] = LL.parseRoutine((e.starter && e.starter[n]) || '');
    return { routines, order: names, userTags: [] };
  }
  function ensureRungs() { for (const n of prog.order) if (!prog.routines[n].length) prog.routines[n].push({ comment: '', elems: [] }); }

  function loadExercise(id, opts) {
    if (running) goOffline();
    if (ex && prog) storeProgram();
    ex = byId[id] || EXR.list[0];
    S.cur = ex.id;
    const saved = S.programs[ex.id];
    prog = null;
    if (saved && !(opts && opts.fresh)) {
      try {
        const routines = {};
        for (const n of saved.order) routines[n] = LL.parseRoutine(saved.routines[n] || '');
        prog = { routines, order: saved.order.slice(), userTags: (saved.userTags || []).slice() };
      } catch (err) { prog = null; }
    }
    if (!prog) prog = starterProgram(ex);
    ensureRungs();
    curRoutine = 'MainRoutine';
    centerTab = 'routine';
    sel = null; undoStack = []; redoStack = [];
    graderResult = null; edits = false;
    ioState = {}; latched = {};
    rebuildDefs();
    renderAll();
    saveSoon();
  }

  // Physical I/O points of the simulated chassis (what an alias tag can point at)
  const IO_POINTS = [].concat(
    Array.from({ length: 16 }, (_, i) => ({ a: 'Local:1:I.Data.' + i, type: 'BOOL', mod: '[1] DI' })),
    Array.from({ length: 16 }, (_, i) => ({ a: 'Local:2:O.Data.' + i, type: 'BOOL', mod: '[2] DO' })),
    Array.from({ length: 8 }, (_, i) => ({ a: 'Local:3:I.Ch' + i + 'Data', type: 'DINT', mod: '[3] AI' })),
    Array.from({ length: 8 }, (_, i) => ({ a: 'Local:4:O.Ch' + i + 'Data', type: 'REAL', mod: '[4] AO' })));
  const isPhys = (a) => /^Local:/.test(a || '');
  let reqDefs = [], reqByName = {};
  function manual() { return !!S.manualTags; }
  // Does a user-created tag match the exercise's required tag? Returns '' when it does, else the problem.
  function tagProblem(req, ut) {
    if (!ut) return 'not created yet';
    if (ut.type !== req.type) return 'Data Type should be ' + req.type + ' (it is ' + ut.type + ')';
    if (isPhys(req.alias) && (ut.alias || '') !== req.alias) return ut.alias ? 'should be an alias for ' + req.alias + ' (it points at ' + ut.alias + ')' : 'should be an alias for ' + req.alias;
    if (!isPhys(req.alias) && ut.alias) return 'should be a base tag (no alias)';
    return '';
  }
  function tagIssues() {
    if (!manual()) return [];
    const out = [];
    for (const rq of reqDefs) {
      const ut = prog.userTags.find((t) => t.name === rq.name);
      const pr = tagProblem(rq, ut);
      if (pr) out.push({ routine: 'Controller Tags', msg: "Tag '" + rq.name + "' " + pr + '.' });
    }
    return out;
  }
  function rebuildDefs() {
    reqDefs = LL.buildTagDefs(ex, []);
    reqByName = {};
    reqDefs.forEach((d) => { reqByName[d.name] = d; });
    if (manual()) {
      defs = prog.userTags.map((t) => {
        const rq = reqByName[t.name];
        if (rq && !tagProblem(rq, t)) return Object.assign({}, rq, { desc: t.desc || rq.desc, user: true, mapped: true });
        return { name: t.name, type: t.type, desc: t.desc || '', alias: t.alias || '', init: 0, io: 'int', kind: 'user', user: true };
      });
    } else {
      defs = LL.buildTagDefs(ex, prog.userTags);
      defs.forEach((d) => { if (d.kind === 'user') d.user = true; });
    }
    defByName = {};
    defs.forEach((d) => { defByName[d.name] = d; });
    const dl = $('tagList');
    dl.innerHTML = '';
    const names = [];
    for (const d of defs) {
      names.push(d.name);
      if (d.type === 'TIMER') ['DN', 'TT', 'EN', 'ACC', 'PRE'].forEach((m) => names.push(d.name + '.' + m));
      if (d.type === 'COUNTER') ['DN', 'CU', 'CD', 'ACC', 'PRE', 'OV', 'UN'].forEach((m) => names.push(d.name + '.' + m));
    }
    for (const n of prog.order) names.push(n);
    names.forEach((n) => dl.append(h('option', { value: n })));
  }
  function tagTypes() { const o = {}; defs.forEach((d) => { o[d.name] = { type: d.type }; }); return o; }
  function doVerify() {
    try { errs = LL.verify(prog.routines, tagTypes()); } catch (e) { errs = [{ routine: curRoutine, rung: 0, msg: e.message }]; }
    return errs;
  }

  // ---------- Undo ----------
  function snapshot() {
    const r = {};
    for (const n of prog.order) r[n] = LL.routineText(prog.routines[n]);
    return JSON.stringify({ r, order: prog.order, userTags: prog.userTags, cur: curRoutine });
  }
  function restore(js) {
    const o = JSON.parse(js);
    const routines = {};
    for (const n of o.order) routines[n] = LL.parseRoutine(o.r[n]);
    prog.routines = routines; prog.order = o.order; prog.userTags = o.userTags;
    curRoutine = prog.order.includes(o.cur) ? o.cur : 'MainRoutine';
    ensureRungs();
    sel = null;
    rebuildDefs();
  }
  function mutate(fn) {
    if (running) { flash('Go offline (Program mode) to edit the program.'); return false; }
    const before = snapshot();
    const res = fn();
    if (res === false) return false;
    undoStack.push(before);
    if (undoStack.length > 200) undoStack.shift();
    redoStack = [];
    edits = true;
    afterEdit();
    return true;
  }
  function afterEdit() { rebuildDefs(); renderLadder(); renderBottom(); renderOrg(); updateStatus(); saveSoon(); }
  function undo() { if (running || !undoStack.length) return; redoStack.push(snapshot()); restore(undoStack.pop()); afterEdit(); renderTabs(); }
  function redo() { if (running || !redoStack.length) return; undoStack.push(snapshot()); restore(redoStack.pop()); afterEdit(); renderTabs(); }

  // ---------- Structure helpers ----------
  function rungs() { return prog.routines[curRoutine]; }
  function newInstr(op) {
    const d = I[op];
    const args = (LIT_DEF[op] || d.ot.map((t) => (t === 'lit' ? '0' : '?'))).slice();
    return { t: 'i', op, args };
  }
  function containsArr(elem, arr) {
    if (!elem || elem.t !== 'b') return false;
    for (const l of elem.legs) { if (l === arr) return true; for (const e of l) if (containsArr(e, arr)) return true; }
    return false;
  }
  function findParentBranch(elems, arr) {
    for (const e of elems) {
      if (e.t !== 'b') continue;
      if (e.legs.includes(arr)) return e;
      for (const l of e.legs) { const r = findParentBranch(l, arr); if (r) return r; }
    }
    return null;
  }
  function normalize(elems) {
    for (let i = 0; i < elems.length; i++) {
      const e = elems[i];
      if (e.t !== 'b') continue;
      e.legs.forEach(normalize);
      if (e.legs.length === 0) { elems.splice(i, 1); i--; }
      else if (e.legs.length === 1) { elems.splice(i, 1, ...e.legs[0]); i--; }
    }
  }
  function firstOutputIndex(arr) {
    let k = arr.length;
    while (k > 0 && arr[k - 1].t === 'i' && I[arr[k - 1].op].kind === 'out') k--;
    // also treat a trailing branch made only of outputs as output area
    while (k > 0 && arr[k - 1].t === 'b' && arr[k - 1].legs.every((l) => l.length && l.every((x) => x.t === 'i' && I[x.op].kind === 'out'))) k--;
    return k;
  }
  // insertion target from selection: {arr, idx, ri}
  function insertTarget(kind) {
    if (!sel) {
      const rs = rungs();
      const ri = rs.length - 1;
      const arr = rs[ri].elems;
      return { ri, arr, idx: kind === 'in' ? firstOutputIndex(arr) : arr.length };
    }
    if (sel.type === 'gap') return { ri: sel.ri, arr: sel.arr, idx: sel.idx };
    if (sel.type === 'elem') return { ri: sel.ri, arr: sel.arr, idx: sel.idx + 1 };
    const arr = rungs()[sel.ri].elems;
    return { ri: sel.ri, arr, idx: kind === 'in' ? firstOutputIndex(arr) : arr.length };
  }
  function insertInstr(op) {
    let target, created;
    const ok = mutate(() => {
      const t = insertTarget(I[op].kind);
      created = newInstr(op);
      t.arr.splice(t.idx, 0, created);
      target = t;
      sel = { type: 'elem', ri: t.ri, arr: t.arr, idx: t.idx };
    });
    if (ok && created.args.length) setTimeout(() => startOpEdit(created, 0), 0);
  }
  function insertElems(list) {
    mutate(() => {
      const kind = list.every((e) => e.t === 'i' && I[e.op].kind === 'out') ? 'out' : 'in';
      const t = insertTarget(kind);
      t.arr.splice(t.idx, 0, ...list);
      sel = { type: 'elem', ri: t.ri, arr: t.arr, idx: t.idx + list.length - 1 };
    });
  }
  function addBranch() {
    mutate(() => {
      if (sel && sel.type === 'elem') {
        const el = sel.arr[sel.idx];
        const br = { t: 'b', legs: [[el], []] };
        sel.arr.splice(sel.idx, 1, br);
        sel = { type: 'gap', ri: sel.ri, arr: br.legs[1], idx: 0 };
        return;
      }
      const t = insertTarget('in');
      const br = { t: 'b', legs: [[], []] };
      t.arr.splice(t.idx, 0, br);
      sel = { type: 'gap', ri: t.ri, arr: br.legs[0], idx: 0 };
    });
  }
  function addBranchLevel() {
    if (!sel || sel.type === 'rung') { flash('Select an instruction inside a branch (or the branch) first.'); return; }
    const rung = rungs()[sel.ri];
    let br = null;
    if (sel.type === 'elem' && sel.arr[sel.idx].t === 'b') br = sel.arr[sel.idx];
    else br = findParentBranch(rung.elems, sel.arr);
    if (!br) { flash('The selection is not inside a branch. Use Branch first.'); return; }
    mutate(() => { const leg = []; br.legs.push(leg); sel = { type: 'gap', ri: sel.ri, arr: leg, idx: 0 }; });
  }
  function addRung(after) {
    mutate(() => {
      const rs = rungs();
      const at = after === undefined ? (sel ? sel.ri + 1 : rs.length) : after;
      rs.splice(at, 0, { comment: '', elems: [] });
      sel = { type: 'rung', ri: at };
    });
  }
  function deleteSel() {
    if (!sel) return;
    mutate(() => {
      const rs = rungs();
      if (sel.type === 'rung') {
        rs.splice(sel.ri, 1);
        if (!rs.length) rs.push({ comment: '', elems: [] });
        sel = { type: 'rung', ri: Math.min(sel.ri, rs.length - 1) };
        return;
      }
      const rung = rs[sel.ri];
      if (sel.type === 'elem') {
        sel.arr.splice(sel.idx, 1);
        normalize(rung.elems);
        sel = { type: 'rung', ri: sel.ri };
        return;
      }
      if (sel.type === 'gap') {
        const br = findParentBranch(rung.elems, sel.arr);
        if (br && sel.arr.length === 0) {
          br.legs.splice(br.legs.indexOf(sel.arr), 1);
          normalize(rung.elems);
          sel = { type: 'rung', ri: sel.ri };
          return;
        }
        return false;
      }
      return false;
    });
  }
  function copySel(cut) {
    if (!sel) return;
    const rs = rungs();
    if (sel.type === 'rung') clipboard = { kind: 'rung', data: JSON.parse(JSON.stringify(LL.cloneRoutines({ x: [rs[sel.ri]] }).x[0])) };
    else if (sel.type === 'elem') clipboard = { kind: 'elem', data: LL.cloneElems([sel.arr[sel.idx]]) };
    else return;
    flash('Copied ' + (clipboard.kind === 'rung' ? 'rung' : 'instruction') + '.');
    if (cut) deleteSel();
  }
  function paste() {
    if (!clipboard) return;
    if (clipboard.kind === 'rung') {
      mutate(() => {
        const rs = rungs();
        const at = sel ? sel.ri + 1 : rs.length;
        const r = JSON.parse(JSON.stringify(clipboard.data));
        rs.splice(at, 0, { comment: r.comment, elems: r.elems });
        sel = { type: 'rung', ri: at };
      });
    } else insertElems(LL.cloneElems(clipboard.data));
  }
  function moveElem(src, target) {
    // src: {arr, idx, ri}; target: {arr, idx, ri}
    const el = src.arr[src.idx];
    if (el.t === 'b' && (containsArr(el, target.arr))) { flash('A branch cannot be moved inside itself.'); return; }
    mutate(() => {
      const rs = rungs();
      src.arr.splice(src.idx, 1);
      let idx = target.idx;
      if (src.arr === target.arr && src.idx < idx) idx--;
      target.arr.splice(idx, 0, el);
      normalize(rs[src.ri].elems);
      if (target.ri !== src.ri) normalize(rs[target.ri].elems);
      const ni = target.arr.indexOf(el);
      sel = ni >= 0 ? { type: 'elem', ri: target.ri, arr: target.arr, idx: ni } : { type: 'rung', ri: target.ri };
    });
  }

  // ---------- Ladder rendering ----------
  function descOf(op) {
    const base = String(op || '').split('.')[0];
    const d = defByName[base];
    return d ? d : null;
  }
  function opClass(a) { return 'opd' + (a === '?' || a === '' ? ' q' : ''); }
  function errorRungs() {
    const set = new Set();
    errs.forEach((e) => { if (e.routine === curRoutine) set.add(e.rung); });
    return set;
  }

  function renderLadder() {
    const wrap = $('ladderWrap');
    const scroll = wrap.scrollTop, scrollL = wrap.scrollLeft;
    wrap.innerHTML = '';
    liveNodes = [];
    if (centerTab === 'tags') { wrap.append(renderTagEditor()); return; }
    doVerify();
    const eset = errorRungs();
    const lad = h('div', { class: 'ladder' + (running ? ' running' : '') });
    const rs = rungs();
    rs.forEach((rung, ri) => {
      const rsel = sel && sel.ri === ri;
      const rw = h('div', { class: 'rungwrap' + (rsel && sel.type === 'rung' ? ' sel' : '') });
      if (rung.comment || (rsel && !running)) {
        const cm = h('div', { class: 'rcm' + (rung.comment ? '' : ' ph0'), title: 'Double-click to edit the rung comment' }, rung.comment || 'Double-click to add a rung comment');
        cm.addEventListener('dblclick', (ev) => { ev.stopPropagation(); editComment(ri); });
        cm.addEventListener('click', (ev) => { ev.stopPropagation(); select({ type: 'rung', ri }); });
        rw.append(cm);
      }
      const rn = h('div', { class: 'rn', title: 'Click: select rung. Double-click: edit rung as text.' }, String(ri));
      if (eset.has(ri)) rn.append(h('span', { class: 'e', title: errs.filter((e) => e.routine === curRoutine && e.rung === ri).map((e) => e.msg).join('\n') }, 'e'));
      rn.addEventListener('click', (ev) => { ev.stopPropagation(); select({ type: 'rung', ri }); });
      rn.addEventListener('dblclick', (ev) => { ev.stopPropagation(); editRungText(ri); });
      rn.addEventListener('contextmenu', (ev) => { ev.preventDefault(); select({ type: 'rung', ri }); rungMenu(ev, ri); });
      const row = h('div', { class: 'rung' }, rn, h('div', { class: 'rail' }), renderSeq(rung.elems, ri, true), h('div', { class: 'rail' }));
      row.addEventListener('click', () => select({ type: 'rung', ri }));
      row.addEventListener('contextmenu', (ev) => { if (ev.defaultPrevented) return; ev.preventDefault(); select({ type: 'rung', ri }); rungMenu(ev, ri); });
      rw.append(row);
      lad.append(rw);
    });
    lad.append(h('div', { class: 'end' }, '(End)'));
    wrap.append(lad);
    wrap.scrollTop = scroll; wrap.scrollLeft = scrollL;
    updateLive();
  }

  function renderSeq(arr, ri, top) {
    const seq = h('div', { class: top ? 'seq' : 'legin', style: top ? '' : 'display:flex;align-items:flex-start;flex:1' });
    const fillAt = firstOutputIndex(arr);
    for (let i = 0; i <= arr.length; i++) {
      if (i === fillAt) seq.append(gapNode(arr, i, ri, true));
      else seq.append(gapNode(arr, i, ri, false));
      if (i < arr.length) seq.append(renderElem(arr, i, ri));
    }
    return seq;
  }
  function gapNode(arr, idx, ri, fill) {
    const isSel = sel && sel.type === 'gap' && sel.arr === arr && sel.idx === idx;
    const g = h('div', { class: 'gap' + (fill ? ' fill' : '') + (isSel ? ' sel' : '') });
    g.addEventListener('click', (ev) => { ev.stopPropagation(); select({ type: 'gap', ri, arr, idx }); });
    g.addEventListener('dragover', (ev) => { if (running) return; ev.preventDefault(); g.classList.add('dropok'); });
    g.addEventListener('dragleave', () => g.classList.remove('dropok'));
    g.addEventListener('drop', (ev) => {
      ev.preventDefault(); ev.stopPropagation(); g.classList.remove('dropok');
      const tgt = { ri, arr, idx };
      if (dragging && dragging.kind === 'move') { moveElem(dragging, tgt); dragging = null; return; }
      const op = ev.dataTransfer.getData('text/plain');
      sel = { type: 'gap', ri, arr, idx };
      if (op === '__BRANCH') addBranch();
      else if (I[op]) insertInstr(op);
      dragging = null;
    });
    return g;
  }

  function renderElem(arr, idx, ri) {
    const e = arr[idx];
    const isSel = sel && sel.type === 'elem' && sel.arr === arr && sel.idx === idx;
    if (e.t === 'b') {
      const br = h('div', { class: 'br' + (isSel ? ' sel' : '') });
      e.legs.forEach((leg) => {
        const lg = h('div', { class: 'leg' }, renderSeq(leg, ri, false));
        lg.addEventListener('click', (ev) => {
          if (ev.target === lg) { ev.stopPropagation(); select({ type: 'elem', ri, arr, idx }); }
        });
        br.append(lg);
      });
      br.addEventListener('contextmenu', (ev) => { if (ev.target.closest('.ins')) return; ev.preventDefault(); ev.stopPropagation(); select({ type: 'elem', ri, arr, idx }); elemMenu(ev, e); });
      return br;
    }
    const d = I[e.op];
    let node;
    if (d.box || e.op === 'NOP') node = renderBox(e, d);
    else node = renderCell(e, d);
    const wrap = h('div', { class: 'ins' + (isSel ? ' sel' : ''), draggable: running ? null : 'true', title: e.op + ' - ' + d.name });
    wrap.append(node);
    wrap.addEventListener('click', (ev) => { ev.stopPropagation(); select({ type: 'elem', ri, arr, idx }); });
    wrap.addEventListener('dblclick', (ev) => {
      ev.stopPropagation();
      const o = ev.target.closest('.opd');
      startOpEdit(e, o ? Number(o.dataset.k) : 0);
    });
    wrap.addEventListener('contextmenu', (ev) => { ev.preventDefault(); ev.stopPropagation(); select({ type: 'elem', ri, arr, idx }); elemMenu(ev, e); });
    wrap.addEventListener('dragstart', (ev) => {
      if (running) { ev.preventDefault(); return; }
      dragging = { kind: 'move', arr, idx, ri };
      ev.dataTransfer.setData('text/plain', '__MOVE');
      ev.dataTransfer.effectAllowed = 'move';
      ev.stopPropagation();
    });
    wrap.addEventListener('dragend', () => { dragging = null; });
    liveNodes.push({ e, node: wrap });
    e._node = wrap;
    return wrap;
  }

  function renderCell(e, d) {
    const a = e.args[0];
    const df = descOf(a);
    let sym;
    switch (e.op) {
      case 'XIC': sym = '\u2500] [\u2500'; break;
      case 'XIO': sym = '\u2500]/[\u2500'; break;
      case 'OTE': sym = '\u2500( )\u2500'; break;
      case 'OTL': sym = '\u2500(L)\u2500'; break;
      case 'OTU': sym = '\u2500(U)\u2500'; break;
      case 'ONS': sym = '\u2500[ONS]\u2500'; break;
      case 'RES': sym = '\u2500(RES)\u2500'; break;
      case 'AFI': sym = '\u2500[AFI]\u2500'; break;
      default: sym = '\u2500[' + e.op + ']\u2500';
    }
    const c = h('div', { class: 'cell' });
    c.append(h('div', { class: 'ds' }, df && df.desc ? df.desc : ''));
    if (d.ops.length) c.append(h('div', { class: 'op' }, h('span', { class: opClass(a), 'data-k': 0 }, a || '?')));
    c.append(h('div', { class: 'sym' }, sym));
    if (df && df.alias && String(a).indexOf('.') < 0) c.append(h('div', { class: 'al' }, '<' + df.alias + '>'));
    return c;
  }

  function renderBox(e, d) {
    const c = h('div', { class: 'boxcell' });
    const box = h('div', { class: 'box' + (d.st ? ' hasst' : '') });
    box.append(h('div', { class: 'bt' }, h('b', null, e.op), h('span', null, d.name)));
    const rows = h('div', { class: 'rows' });
    const live = [];
    d.ops.forEach((name, k) => {
      const a = e.args[k] === undefined ? '?' : e.args[k];
      const row = h('div', { class: 'row' }, h('span', { class: 'k' }, name), h('span', { class: opClass(a), 'data-k': k }, a));
      rows.append(row);
      const ot = d.ot[k];
      if (d.st && (name === 'Preset' || name === 'Accum')) {
        const lv = h('span', { class: 'lv' });
        row.append(lv);
        live.push({ el: lv, ref: e.args[0] + '.' + (name === 'Preset' ? 'PRE' : 'ACC') });
      } else if ((ot === 'num' || ot === 'dest') && a && !LL.NUM_RE.test(a) && a !== '?') {
        const lv = h('div', { class: 'row lvr' });
        rows.append(lv);
        live.push({ el: lv, ref: a });
        const df = descOf(a);
        if (df && df.desc && k === 0 && d.ops.length <= 3) { /* keep compact */ }
      }
    });
    box.append(rows);
    if (d.st) {
      const stb = h('div', { class: 'stb' });
      d.st.forEach((s) => { const sp = h('span', null, s); stb.append(sp); live.push({ el: sp, ref: e.args[0] + '.' + s, bit: true }); });
      box.append(stb);
    }
    if (e.op === 'OSR' || e.op === 'OSF') live.push({ el: null });
    c.append(box);
    e._live = live;
    return c;
  }

  function fmt(v, type) {
    if (v === undefined) return '';
    if (type === 'REAL' || !Number.isInteger(v)) {
      const s = Number(v).toFixed(3).replace(/\.?0+$/, '');
      return s.indexOf('.') < 0 ? s + '.0' : s;
    }
    return String(v);
  }
  function refType(r) { const x = LL.resolve(sim ? sim.tags : {}, r); return x.kind === 'tag' ? x.type : 'DINT'; }

  function elemTrue(e) {
    if (!sim) return false;
    const d = I[e.op];
    if (e.op === 'XIC') return sim.get(e.args[0]) === 1;
    if (e.op === 'XIO') return sim.get(e.args[0]) === 0;
    if (['OTE', 'OTL', 'OTU'].includes(e.op)) return sim.get(e.args[0]) === 1;
    if (e.op === 'ONS') return !!e._out;
    if (d.kind === 'in') return !!e._out;
    return !!e._in;
  }
  function updateLive() {
    for (const ln of liveNodes) {
      const e = ln.e;
      ln.node.classList.toggle('on', running && elemTrue(e));
      if (e._live) for (const L of e._live) {
        if (!L.el) continue;
        if (!running || !sim) { if (L.bit) L.el.classList.remove('on'); else L.el.textContent = ''; continue; }
        const v = sim.get(L.ref);
        if (L.bit) L.el.classList.toggle('on', v === 1);
        else L.el.textContent = v === undefined ? '' : fmt(v, refType(L.ref));
      }
    }
  }

  // ---------- Selection & editing ----------
  function select(s) {
    sel = s;
    renderLadder();
    updateStatus();
  }
  function startOpEdit(e, k) {
    if (running) { flash('Go offline to edit operands.'); return; }
    const d = I[e.op];
    if (!d.ops.length) return;
    const node = e._node;
    if (!node) return;
    const span = node.querySelector('.opd[data-k="' + k + '"]');
    if (!span) return;
    const wrapEl = $('ladderWrap');
    const r = span.getBoundingClientRect(), wr = wrapEl.getBoundingClientRect();
    const inp = h('input', { type: 'text', class: 'opedit', list: d.ot[k] === 'lit' || d.ot[k] === 'expr' ? null : 'tagList', value: e.args[k] === '?' ? '' : e.args[k], spellcheck: 'false' });
    inp.style.left = (r.left - wr.left + wrapEl.scrollLeft - 2) + 'px';
    inp.style.top = (r.top - wr.top + wrapEl.scrollTop - 2) + 'px';
    inp.style.width = Math.max(130, r.width + 30) + 'px';
    if (d.ot[k] === 'expr') inp.style.width = '260px';
    wrapEl.append(inp);
    editingOp = inp;
    inp.focus(); inp.select();
    let done = false;
    const finish = (commit, next) => {
      if (done) return; done = true;
      const v = inp.value.trim();
      inp.remove(); editingOp = null;
      if (commit && v !== e.args[k]) {
        mutate(() => { e.args[k] = v === '' ? '?' : v; });
      } else renderLadder();
      if (commit && next !== undefined) {
        const nk = k + next;
        if (nk >= 0 && nk < d.ops.length) setTimeout(() => startOpEdit(e, nk), 0);
      }
      $('ladderWrap').focus({ preventScroll: true });
    };
    inp.addEventListener('keydown', (ev) => {
      ev.stopPropagation();
      if (ev.key === 'Enter') { ev.preventDefault(); finish(true); }
      else if (ev.key === 'Escape') { ev.preventDefault(); finish(false); }
      else if (ev.key === 'Tab') { ev.preventDefault(); finish(true, ev.shiftKey ? -1 : 1); }
    });
    inp.addEventListener('blur', () => finish(true));
  }
  function editComment(ri) {
    if (running) { flash('Go offline to edit.'); return; }
    const rung = rungs()[ri];
    const ta = h('textarea', { rows: 4, style: 'width:460px' });
    ta.value = rung.comment || '';
    dialog({ title: 'Rung Comment - Rung ' + ri, body: h('div', null, h('div', null, 'Describe what this rung does:'), ta), focus: ta,
      buttons: [{ label: 'OK', pri: true, act: () => { const v = ta.value.replace(/\r/g, '').trim(); if (v !== rung.comment) mutate(() => { rung.comment = v; }); } }, { label: 'Cancel' }] });
  }
  function editRungText(ri) {
    if (running) { flash('Go offline to edit.'); return; }
    const rung = rungs()[ri];
    const inp = h('textarea', { rows: 3, style: 'width:600px', spellcheck: 'false' });
    inp.value = LL.rungText(rung);
    const err = h('div', { class: 'err' });
    dialog({ title: 'Edit Rung ' + ri + ' (neutral text)', body: h('div', null,
      h('div', null, 'Type the rung in Logix neutral text, e.g. ', h('span', { class: 'mono' }, '[XIC(Start),XIC(Motor)]XIO(Stop)OTE(Motor);')), inp, err), focus: inp,
      buttons: [{ label: 'Accept', pri: true, act: () => {
        let el;
        try { el = LL.parseRung(inp.value.trim() || ';'); } catch (ex2) { err.textContent = ex2.message; return false; }
        mutate(() => { rung.elems = el; sel = { type: 'rung', ri }; });
      } }, { label: 'Cancel' }] });
  }

  // ---------- Context menus ----------
  function popup(ev, items) {
    closeMenus();
    const m = h('div', { class: 'menu ctx' });
    items.forEach((it) => {
      if (it === '-') { m.append(h('div', { class: 'sep' })); return; }
      const dis = it.dis;
      const row = h('div', { class: 'it' + (dis ? ' dis' : '') }, it.label, it.sc ? h('span', { class: 'sc' }, it.sc) : null);
      row.addEventListener('mousedown', (e2) => e2.stopPropagation());
      row.addEventListener('click', () => { if (dis) return; closeMenus(); it.act(); });
      m.append(row);
    });
    document.body.append(m);
    const w = m.offsetWidth, hh = m.offsetHeight;
    m.style.left = Math.min(ev.clientX, innerWidth - w - 4) + 'px';
    m.style.top = Math.min(ev.clientY, innerHeight - hh - 4) + 'px';
  }
  function rungMenu(ev, ri) {
    popup(ev, [
      { label: 'Add Rung Above', act: () => addRung(ri), dis: running },
      { label: 'Add Rung Below', act: () => addRung(ri + 1), dis: running },
      '-',
      { label: 'Edit Rung Comment...', act: () => editComment(ri), dis: running },
      { label: 'Edit Rung as Text...', sc: 'Enter', act: () => editRungText(ri), dis: running },
      '-',
      { label: 'Cut Rung', sc: 'Ctrl+X', act: () => copySel(true), dis: running },
      { label: 'Copy Rung', sc: 'Ctrl+C', act: () => copySel(false) },
      { label: 'Paste', sc: 'Ctrl+V', act: paste, dis: running || !clipboard },
      { label: 'Delete Rung', sc: 'Del', act: deleteSel, dis: running },
    ]);
  }
  function elemMenu(ev, e) {
    const items = [];
    if (e.t === 'i') {
      I[e.op].ot.forEach((ot, k) => {
        if (['lit', 'routine', 'expr'].includes(ot)) return;
        const base = String(e.args[k] || '').split('.')[0];
        if (/^[A-Za-z_][A-Za-z0-9_]*$/.test(base) && !defByName[base] && !running) items.push({ label: "New Tag '" + base + "'...", act: () => newTagDialog({ name: base, type: opType(ot) }) });
      });
      items.push({ label: 'Edit Operand', sc: 'Enter', act: () => startOpEdit(e, 0), dis: running || !I[e.op].ops.length });
      items.push({ label: 'Instruction Help', sc: 'F1', act: () => showHelp(e.op) });
      items.push('-');
    }
    items.push({ label: 'Wrap in Branch', act: addBranch, dis: running });
    items.push({ label: 'Add Branch Level', act: addBranchLevel, dis: running });
    items.push('-');
    items.push({ label: 'Cut', sc: 'Ctrl+X', act: () => copySel(true), dis: running });
    items.push({ label: 'Copy', sc: 'Ctrl+C', act: () => copySel(false) });
    items.push({ label: 'Paste After', sc: 'Ctrl+V', act: paste, dis: running || !clipboard });
    items.push({ label: 'Delete', sc: 'Del', act: deleteSel, dis: running });
    popup(ev, items);
  }

  // ---------- Dialogs ----------
  function dialog(o) {
    const bg = h('div', { class: 'modal-bg' });
    const close = () => { bg.remove(); document.removeEventListener('keydown', onKey, true); };
    const btns = h('div', { class: 'dbtns' });
    (o.buttons || [{ label: 'OK', pri: true }]).forEach((b) => {
      const bt = h('button', { type: 'button', class: 'b' + (b.pri ? ' pri' : '') }, b.label);
      bt.addEventListener('click', () => { if (b.act && b.act() === false) return; close(); });
      btns.append(bt);
    });
    const xc = h('span', { class: 'xc' }, '\u00d7');
    xc.addEventListener('click', close);
    const dlg = h('div', { class: 'dlg', style: o.width ? 'width:' + o.width + 'px' : '' }, h('div', { class: 'dt' }, o.title || 'LadderLab', xc), h('div', { class: 'dbody' }, o.body), btns);
    bg.append(dlg);
    document.body.append(bg);
    const onKey = (ev) => {
      if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); close(); }
      else if (ev.key === 'Enter' && !(ev.target.tagName === 'TEXTAREA' && !ev.ctrlKey)) {
        ev.preventDefault(); ev.stopPropagation();
        const p = (o.buttons || [{ pri: true }]).find((b) => b.pri);
        if (p && p.act && p.act() === false) return;
        close();
      }
      else ev.stopPropagation();
    };
    document.addEventListener('keydown', onKey, true);
    setTimeout(() => { (o.focus || btns.querySelector('.b')).focus(); }, 0);
    return close;
  }
  function msgBox(title, text) { dialog({ title, body: h('div', { style: 'max-width:520px;white-space:' + (typeof text === 'string' ? 'pre-line' : 'normal') }, text) }); }
  function confirmBox(title, text, yes) { dialog({ title, body: h('div', { style: 'max-width:480px' }, text), buttons: [{ label: 'Yes', pri: true, act: yes }, { label: 'No' }] }); }

  function showHelp(op) {
    const ops = Object.keys(I);
    const body = h('div', { style: 'width:640px' });
    const tbl = h('table', { class: 'tt helptbl' }, h('thead', null, h('tr', null, h('th', null, 'Instr'), h('th', null, 'Name'), h('th', null, 'Operands'), h('th', null, 'What it does'))));
    const tb = h('tbody');
    ops.forEach((k) => {
      const d = I[k];
      const tr = h('tr', { class: k === op ? 'sel' : '' }, h('td', { class: 'mono' }, h('b', null, k)), h('td', null, d.name), h('td', { style: 'white-space:normal' }, d.ops.join(', ') || '-'), h('td', { style: 'white-space:normal' }, HELP[k] || ''));
      tb.append(tr);
    });
    tbl.append(tb);
    body.append(h('div', { style: 'max-height:62vh;overflow:auto' }, tbl));
    dialog({ title: 'Instruction Help', body, width: 700 });
    if (op) setTimeout(() => { const r = body.querySelector('tr.sel'); if (r) r.scrollIntoView({ block: 'center' }); }, 30);
  }

  // ---------- Tag editor ----------
  function renderTagEditor() {
    const box = h('div', { style: 'padding:6px' });
    const bar = h('div', { style: 'display:flex;gap:6px;align-items:center;margin-bottom:6px' },
      h('b', null, 'Controller Tags - TRAINER_CTRL (controller)'),
      h('button', { type: 'button', class: 'b', onclick: () => newTagDialog(), disabled: running ? true : null }, 'New Tag...'),
      h('span', { style: 'color:#666' }, running ? 'Values are live. Click a BOOL value to toggle it.' : manual() ? 'Create the tags listed in the Exercise Brief. Double-click a tag to edit it.' : 'Exercise tags are fixed. Tags you add can be edited or deleted.'));
    box.append(bar);
    const tbl = h('table', { class: 'tt' }, h('thead', null, h('tr', null, ['Name', 'Value', 'Data Type', 'Alias For', 'Description', ''].map((x) => h('th', null, x)))));
    const tb = h('tbody');
    defs.forEach((d) => {
      const vtd = h('td', { class: 'mono' });
      if (running && sim) {
        const t = sim.tags[d.name];
        if (t && typeof t.val === 'object') vtd.textContent = Object.entries(t.val).map(([k, v]) => k + '=' + v).join(' ');
        else if (t) { vtd.textContent = fmt(t.val, d.type); if (d.type === 'BOOL') { vtd.style.cursor = 'pointer'; vtd.addEventListener('click', () => { sim.set(d.name, t.val ? 0 : 1); renderLadder(); }); } }
      }
      d._vtd = vtd;
      const del = d.user && !running ? h('span', { class: 'x', title: 'Delete tag' }, '\u2716') : '';
      if (del) del.addEventListener('click', () => { mutate(() => { prog.userTags = prog.userTags.filter((t) => t.name !== d.name); }); renderBrief(); });
      const ut = prog.userTags.find((t) => t.name === d.name);
      const shownAlias = ut ? (ut.alias || '') : (isPhys(d.alias) ? d.alias : '');
      const tr = h('tr', { class: d.user && !running ? 'clk' : '', title: d.user && !running ? 'Double-click to edit' : '' }, h('td', { class: 'mono' }, d.name), vtd, h('td', null, d.type), h('td', { class: 'mono' }, shownAlias), h('td', null, d.desc), h('td', null, del));
      if (ut) tr.addEventListener('dblclick', () => newTagDialog(null, ut));
      tb.append(tr);
    });
    tbl.append(tb);
    box.append(tbl);
    return box;
  }
  // New Tag / Edit Tag dialog (Studio 5000 style: Base or Alias tag)
  function newTagDialog(preset, editTag) {
    if (running) return;
    preset = preset || {};
    const src = editTag || preset;
    const nm = h('input', { type: 'text', style: 'width:220px', spellcheck: 'false', value: src.name || '', disabled: editTag ? true : null });
    const kind = h('select', null, h('option', { value: 'base' }, 'Base'), h('option', { value: 'alias' }, 'Alias'));
    const al = h('select', { style: 'width:220px' }, h('option', { value: '' }, '(choose an I/O point)'),
      ['[1] DI', '[2] DO', '[3] AI', '[4] AO'].map((m) => h('optgroup', { label: m + ' - ' + { '[1] DI': '1756-IB16 digital in', '[2] DO': '1756-OB16 digital out', '[3] AI': '1756-IF8 analog in', '[4] AO': '1756-OF8 analog out' }[m] },
        IO_POINTS.filter((pt) => pt.mod === m).map((pt) => {
          const used = prog.userTags.find((t) => t.alias === pt.a && (!editTag || t.name !== editTag.name));
          return h('option', { value: pt.a }, pt.a + (used ? '  (used by ' + used.name + ')' : ''));
        }))));
    const ty = h('select', null, LL.TYPES.map((t) => h('option', { value: t }, t)));
    const ds = h('input', { type: 'text', style: 'width:300px', value: src.desc || '' });
    const err = h('div', { class: 'err' });
    const alRow = h('div', null, h('label', null, 'Alias For:'), al);
    kind.value = src.alias ? 'alias' : 'base';
    al.value = src.alias || '';
    ty.value = src.type || 'BOOL';
    const sync = () => {
      alRow.style.display = kind.value === 'alias' ? '' : 'none';
      const pt = IO_POINTS.find((x) => x.a === al.value);
      if (kind.value === 'alias' && pt) { ty.value = pt.type; ty.disabled = true; } else ty.disabled = kind.value === 'alias';
    };
    kind.addEventListener('change', sync); al.addEventListener('change', sync); sync();
    dialog({ title: editTag ? 'Tag Properties - ' + editTag.name : 'New Tag', body: h('div', { style: 'width:340px' },
      h('label', null, 'Name:'), nm, h('label', null, 'Type:'), kind, alRow, h('label', null, 'Data Type:'), ty, h('label', null, 'Description:'), ds,
      h('div', { style: 'color:#666;margin-top:6px' }, 'Scope: TRAINER_CTRL (controller). An Alias tag gives a physical I/O point a meaningful name.'), err), focus: editTag ? ds : nm,
      buttons: [{ label: editTag ? 'OK' : 'Create', pri: true, act: () => {
        const n = nm.value.trim();
        if (!/^[A-Za-z_][A-Za-z0-9_]{0,39}$/.test(n)) { err.textContent = 'Names start with a letter or _ and contain only letters, digits and _.'; return false; }
        if (!editTag && (defByName[n] || prog.routines[n] || prog.userTags.find((t) => t.name === n))) { err.textContent = "'" + n + "' already exists."; return false; }
        const isAl = kind.value === 'alias';
        if (isAl && !al.value) { err.textContent = 'Choose the I/O point this alias points at.'; return false; }
        const t = { name: n, type: isAl ? IO_POINTS.find((x) => x.a === al.value).type : ty.value, desc: ds.value.trim() };
        if (isAl) t.alias = al.value;
        mutate(() => {
          if (editTag) { const i = prog.userTags.findIndex((x) => x.name === editTag.name); if (i >= 0) prog.userTags[i] = t; }
          else prog.userTags.push(t);
        });
        renderBrief();
      } }, { label: 'Cancel' }] });
  }
  function opType(ot) { return { bit: 'BOOL', wbit: 'BOOL', timer: 'TIMER', counter: 'COUNTER', tc: 'TIMER' }[ot] || 'DINT'; }
  function addRoutineDialog() {
    if (running) return;
    const nm = h('input', { type: 'text', style: 'width:220px', spellcheck: 'false' });
    const err = h('div', { class: 'err' });
    dialog({ title: 'New Routine', body: h('div', null, h('label', null, 'Name:'), nm, h('div', { style: 'color:#666;margin-top:4px' }, 'Type: Ladder Diagram. In: MainProgram.'), err), focus: nm,
      buttons: [{ label: 'OK', pri: true, act: () => {
        const n = nm.value.trim();
        if (!/^[A-Za-z_][A-Za-z0-9_]{0,39}$/.test(n)) { err.textContent = 'Invalid name.'; return false; }
        if (prog.routines[n] || defByName[n]) { err.textContent = "'" + n + "' already exists."; return false; }
        mutate(() => { prog.routines[n] = [{ comment: '', elems: [] }]; prog.order.push(n); curRoutine = n; centerTab = 'routine'; sel = null; });
        renderTabs();
      } }, { label: 'Cancel' }] });
  }
  function deleteRoutine(n) {
    if (running || n === 'MainRoutine') return;
    confirmBox('Delete Routine', "Delete routine '" + n + "'?", () => {
      mutate(() => { delete prog.routines[n]; prog.order = prog.order.filter((x) => x !== n); if (curRoutine === n) curRoutine = 'MainRoutine'; sel = null; });
      renderTabs();
    });
  }

  // ---------- Center tabs / organizer ----------
  function renderTabs() {
    const t = $('rtabs');
    t.innerHTML = '';
    prog.order.forEach((n) => {
      const tab = h('span', { class: 'tab' + (centerTab === 'routine' && curRoutine === n ? ' on' : ''), title: 'Routine ' + n }, n);
      tab.addEventListener('click', () => openRoutine(n));
      t.append(tab);
    });
    const tt = h('span', { class: 'tab' + (centerTab === 'tags' ? ' on' : '') }, 'Controller Tags');
    tt.addEventListener('click', () => { centerTab = 'tags'; renderTabs(); renderLadder(); renderOrg(); });
    t.append(tt);
    const add = h('span', { class: 'tab', title: 'Add a new routine' }, '+ Routine');
    add.addEventListener('click', addRoutineDialog);
    t.append(add);
  }
  function openRoutine(n) { curRoutine = n; centerTab = 'routine'; sel = null; renderTabs(); renderLadder(); renderOrg(); updateStatus(); }

  function renderOrg() {
    const t = $('orgTree');
    t.innerHTML = '';
    const node = (lvl, label, opts) => {
      opts = opts || {};
      const n = h('div', { class: 'n' + (opts.sel ? ' sel' : ''), style: 'padding-left:' + (3 + lvl * 14) + 'px', title: opts.title || '' }, h('span', { class: 'tg' }, opts.tg || ''), h('span', { class: 'ic' }, opts.ic || ''), label);
      if (opts.click) n.addEventListener('click', opts.click);
      if (opts.ctx) n.addEventListener('contextmenu', opts.ctx);
      t.append(n);
    };
    node(0, 'Controller TRAINER_CTRL', { tg: '\u229f', ic: '\u25a3' });
    node(1, 'Controller Tags', { ic: '\u2630', sel: centerTab === 'tags', click: () => { centerTab = 'tags'; renderTabs(); renderLadder(); renderOrg(); } });
    node(1, 'Controller Fault Handler', { ic: '\u25a1' });
    node(1, 'Power-Up Handler', { ic: '\u25a1' });
    node(0, 'Tasks', { tg: '\u229f', ic: '\u25a4' });
    node(1, 'MainTask (Continuous)', { tg: '\u229f', ic: '\u21bb' });
    node(2, 'MainProgram', { tg: '\u229f', ic: '\u25a6' });
    node(3, 'Parameters and Local Tags', { ic: '\u2630' });
    prog.order.forEach((n) => node(3, n, { ic: '\u2261', sel: centerTab === 'routine' && curRoutine === n, click: () => openRoutine(n),
      title: n === 'MainRoutine' ? 'Main routine (always scanned)' : 'Subroutine: runs only when called by JSR',
      ctx: (ev) => { ev.preventDefault(); popup(ev, [{ label: 'Open', act: () => openRoutine(n) }, { label: 'New Routine...', act: addRoutineDialog, dis: running }, { label: 'Delete Routine', act: () => deleteRoutine(n), dis: running || n === 'MainRoutine' }]); } }));
    node(0, 'Motion Groups', { tg: '\u229e', ic: '\u25a4' });
    node(0, 'I/O Configuration', { tg: '\u229f', ic: '\u25a4' });
    node(1, 'Backplane', { tg: '\u229f', ic: '\u25ad' });
    const cnt = (k) => defs.filter((d) => k(d)).length;
    node(2, '[0] TRAINER_CTRL', { ic: '\u25a3' });
    node(2, '[1] 1756-IB16 DI (' + cnt((d) => d.alias.startsWith('Local:1')) + ' used)', { ic: '\u25ad' });
    node(2, '[2] 1756-OB16 DO (' + cnt((d) => d.alias.startsWith('Local:2')) + ' used)', { ic: '\u25ad' });
    node(2, '[3] 1756-IF8 AI (' + cnt((d) => d.alias.startsWith('Local:3')) + ' used)', { ic: '\u25ad' });
    node(2, '[4] 1756-OF8 AO (' + cnt((d) => d.alias.startsWith('Local:4')) + ' used)', { ic: '\u25ad' });
  }

  const openLevels = new Set();
  function renderExTree() {
    const t = $('exTree');
    const sc = t.scrollTop;
    t.innerHTML = '';
    EXR.levels.forEach((L) => {
      const st = levelStats(L.n);
      const un = levelUnlocked(L.n);
      const open = openLevels.has(L.n);
      const n = h('div', { class: 'n' + (un ? '' : ' dimmed'), title: L.blurb + (un ? '' : '\nLocked: pass 80% of the previous level (or Exercises > Unlock All Levels).') },
        h('span', { class: 'tg' }, open ? '\u229f' : '\u229e'), h('span', { class: 'ic' + (un ? '' : ' lock') }, un ? '\u25a4' : '\u25a0'), 'Level ' + L.n + ' - ' + L.name, h('span', { class: 'cnt' }, st.done + '/' + st.total));
      n.addEventListener('click', () => { if (open) openLevels.delete(L.n); else openLevels.add(L.n); renderExTree(); });
      t.append(n);
      if (!open) return;
      L.ex.forEach((e) => {
        const p = S.progress[e.id];
        const mark = p && p.passed ? (p.assisted ? h('span', { class: 'ic ast', title: 'Passed after viewing the solution' }, '\u2713') : h('span', { class: 'ic ok', title: 'Passed' }, '\u2713')) : h('span', { class: 'ic' }, un ? '\u00b7' : '');
        const r = h('div', { class: 'n' + (ex && ex.id === e.id ? ' sel' : '') + (un ? '' : ' dimmed'), style: 'padding-left:20px', title: e.title + ' (difficulty ' + e.diff + '/10)' }, mark, e.id + ' ' + e.title);
        r.addEventListener('click', () => {
          if (!un) { msgBox('Level locked', 'Pass at least 80% of Level ' + (L.n - 1) + ' to unlock Level ' + L.n + '. (Or use Exercises > Unlock All Levels.)'); return; }
          loadExercise(e.id);
        });
        t.append(r);
      });
    });
    t.scrollTop = sc;
    $('exCount').textContent = totalPassed() + ' / ' + EXR.list.length;
  }

  // ---------- Brief ----------
  function renderBrief() {
    const b = $('brief');
    b.innerHTML = '';
    $('briefId').textContent = 'Ex ' + ex.id;
    const p = S.progress[ex.id] || {};
    const L = EXR.levels.find((l) => l.n === ex.level);
    const box = h('div', { class: 'brief' });
    box.append(h('h2', null, 'Exercise ' + ex.id + ' - ' + ex.title));
    box.append(h('div', { class: 'meta' }, h('span', null, 'Level ' + L.n + ': ' + L.name), h('span', { class: 'stars', title: 'Difficulty ' + ex.diff + '/10' }, '\u2605'.repeat(Math.ceil(ex.diff / 2)) + '\u2606'.repeat(5 - Math.ceil(ex.diff / 2))),
      p.passed ? h('span', { class: 'badge ' + (p.assisted ? 'ast' : 'ok') }, p.assisted ? 'Passed (assisted)' : 'Passed') : h('span', { class: 'badge' }, p.attempts ? 'Attempted ' + p.attempts + 'x' : 'Not attempted')));
    box.append(h('fieldset', { class: 'gb' }, h('legend', null, 'Scenario'), h('p', null, ex.brief)));
    if (ex.concept) box.append(h('div', { class: 'concept' }, h('b', null, 'Concept: '), ex.concept));
    // tags table
    const man = manual();
    const tbl = h('table', { class: 'tt iotbl' }, h('thead', null, h('tr', null, man ? h('th', null, '') : null, h('th', null, 'Name'), h('th', null, 'Data Type'), h('th', null, 'Alias For'))));
    const tb = h('tbody');
    let made = 0;
    reqDefs.forEach((d) => {
      const pr = man ? tagProblem(d, prog.userTags.find((t) => t.name === d.name)) : '';
      if (man && !pr) made++;
      const st = man ? h('td', { class: pr ? 'fail' : 'pass', title: pr || 'Created correctly' }, pr ? (pr === 'not created yet' ? '\u25cb' : '\u2716') : '\u2714') : null;
      tb.append(h('tr', { title: d.desc + (pr ? '\n' + pr : '') }, st, h('td', null, d.name, d.desc ? h('div', { class: 'dsc' }, d.desc) : null), h('td', null, d.type), h('td', { class: 'mono' }, isPhys(d.alias) ? d.alias : (man ? '' : d.alias || ''))));
    });
    tbl.append(tb);
    const legend = man ? 'Tags to create (' + made + '/' + reqDefs.length + ' done)' : 'Controller Tags (already created)';
    const gbt = h('fieldset', { class: 'gb' }, h('legend', null, legend), tbl);
    if (man) {
      const nb = h('button', { type: 'button', class: 'b', style: 'margin-top:4px', disabled: running ? true : null }, 'New Tag...');
      nb.addEventListener('click', () => newTagDialog());
      gbt.append(h('div', { style: 'color:#555;margin-top:4px' }, 'Create each tag with this name and Data Type. I/O tags are aliases for the module point shown. '), nb);
    }
    box.append(gbt);
    if (prog.order.length > 1) box.append(h('div', { style: 'color:#555' }, 'Routines in this program: ' + prog.order.join(', ')));
    // hints
    const nh = S.hints[ex.id] || 0;
    const hb = h('fieldset', { class: 'gb' }, h('legend', null, 'Hints (' + nh + '/' + (ex.hints || []).length + ')'));
    (ex.hints || []).slice(0, nh).forEach((t, i) => hb.append(h('div', { class: 'hint' }, h('b', null, (i + 1) + '. '), t)));
    const hbtn = h('button', { type: 'button', class: 'b', style: 'margin-top:4px', disabled: nh >= (ex.hints || []).length ? true : null }, nh ? 'Show next hint' : 'Show a hint');
    hbtn.addEventListener('click', () => { S.hints[ex.id] = nh + 1; renderBrief(); saveSoon(); });
    hb.append(hbtn);
    box.append(hb);
    // solution
    const sb = h('fieldset', { class: 'gb' }, h('legend', null, 'Solution'));
    if (S.solShown[ex.id]) {
      for (const n of Object.keys(ex.solution)) {
        if (Object.keys(ex.solution).length > 1) sb.append(h('div', { style: 'margin-top:4px;font-weight:bold' }, n));
        sb.append(h('div', { class: 'soln' }, ex.solution[n]));
      }
      const lb = h('button', { type: 'button', class: 'b', style: 'margin-top:4px' }, 'Load into editor');
      lb.addEventListener('click', () => confirmBox('Load solution', 'Replace your program with the model solution' + (manual() ? ' and create any missing tags' : '') + '? (You can Undo.) The exercise will count as "assisted" when you pass it.', () => {
        mutate(() => {
          for (const n of Object.keys(ex.solution)) {
            prog.routines[n] = LL.parseRoutine(ex.solution[n]);
            if (!prog.order.includes(n)) prog.order.push(n);
          }
          ensureRungs(); sel = null;
          if (manual()) for (const rq of reqDefs) {
            if (prog.userTags.find((t) => t.name === rq.name)) continue;
            const t = { name: rq.name, type: rq.type, desc: rq.desc };
            if (isPhys(rq.alias)) t.alias = rq.alias;
            prog.userTags.push(t);
          }
        });
        S.progress[ex.id] = Object.assign({}, S.progress[ex.id], { usedSolution: true });
        renderTabs();
      }));
      sb.append(lb);
    } else {
      const sbt = h('button', { type: 'button', class: 'b' }, 'Show Solution');
      sbt.addEventListener('click', () => confirmBox('Show solution', 'Have a real go first - the hints help a lot. Show the model solution anyway?', () => { S.solShown[ex.id] = true; renderBrief(); saveSoon(); }));
      sb.append(sbt, h('span', { style: 'color:#666;margin-left:6px' }, 'Any working program passes.'));
    }
    box.append(sb);
    const idx = EXR.list.indexOf(ex);
    const back = h('button', { type: 'button', class: 'b', disabled: idx <= 0 ? true : null }, '\u25c4 Back');
    back.addEventListener('click', () => gotoIdx(idx - 1));
    const next = h('button', { type: 'button', class: 'b', disabled: idx >= EXR.list.length - 1 ? true : null }, 'Next \u25ba');
    next.addEventListener('click', () => gotoIdx(idx + 1));
    const sub = h('button', { type: 'button', class: 'b pri' }, 'Submit to Grader');
    sub.addEventListener('click', submit);
    box.append(h('div', { class: 'navrow' }, back, sub, next));
    b.append(box);
  }
  function gotoIdx(i) {
    const e = EXR.list[i];
    if (!e) return;
    if (!levelUnlocked(e.level)) { msgBox('Level locked', 'Pass at least 80% of Level ' + (e.level - 1) + ' to unlock Level ' + e.level + '.'); return; }
    openLevels.add(e.level);
    loadExercise(e.id);
  }

  // ---------- Bottom panes ----------
  function renderBottom() {
    const tl = $('bTabsL'), tr = $('bTabsR');
    tl.innerHTML = ''; tr.innerHTML = '';
    const nerr = errs.length;
    [['io', 'I/O Simulator'], ['watch', 'Watch'], ['errors', 'Errors' + (nerr ? ' (' + nerr + ')' : '')]].forEach(([k, l]) => {
      const t = h('span', { class: 'tab' + (bTabL === k ? ' on' : '') }, l);
      t.addEventListener('click', () => { bTabL = k; renderBottom(); });
      tl.append(t);
    });
    [['grader', 'Grader Results'], ['search', 'Search Results']].forEach(([k, l]) => {
      const t = h('span', { class: 'tab' + (bTabR === k ? ' on' : '') }, l);
      t.addEventListener('click', () => { bTabR = k; renderBottom(); });
      tr.append(t);
    });
    const bl = $('bBodyL');
    bl.innerHTML = '';
    if (bTabL === 'io') bl.append(renderIO());
    else if (bTabL === 'watch') bl.append(renderWatch());
    else bl.append(renderErrors());
    const br = $('bBodyR');
    br.innerHTML = '';
    br.append(bTabR === 'grader' ? renderGrader() : renderSearch());
    updateLiveBottom();
  }
  function renderErrors() {
    if (!errs.length) return h('div', { class: 'msg' }, 'No errors. ', running ? '' : 'Verify checks every routine; rungs with problems show a red "e".');
    const tbl = h('table', { class: 'tt' }, h('thead', null, h('tr', null, h('th', null, 'Routine'), h('th', null, 'Rung'), h('th', null, 'Error'))));
    const tb = h('tbody');
    errs.forEach((e) => {
      const r = h('tr', { class: 'clk' }, h('td', null, e.routine || ''), h('td', null, e.rung !== undefined ? String(e.rung) : ''), h('td', { style: 'white-space:normal' }, e.msg));
      r.addEventListener('click', () => { if (e.routine && prog.routines[e.routine]) { curRoutine = e.routine; centerTab = 'routine'; renderTabs(); select({ type: 'rung', ri: e.rung || 0 }); } });
      tb.append(r);
    });
    tbl.append(tb);
    return tbl;
  }
  function renderWatch() {
    const tbl = h('table', { class: 'tt' }, h('thead', null, h('tr', null, ['Name', 'Value', 'Type', 'Description'].map((x) => h('th', null, x)))));
    const tb = h('tbody');
    defs.forEach((d) => {
      const vtd = h('td', { class: 'mono' });
      d._wtd = vtd;
      if (d.type === 'BOOL') {
        vtd.style.cursor = 'pointer';
        vtd.title = running ? 'Click to toggle' : '';
        vtd.addEventListener('click', () => { if (running && sim) { sim.set(d.name, sim.get(d.name) ? 0 : 1); updateLiveBottom(); } });
      }
      tb.append(h('tr', null, h('td', { class: 'mono' }, d.name), vtd, h('td', null, d.type), h('td', null, d.desc)));
    });
    tbl.append(tb);
    return tbl;
  }
  function renderGrader() {
    if (!graderResult) return h('div', { class: 'msg' }, 'Press "Submit to Grader" (F8) to run the automatic tests for this exercise. Your program is tested in a separate simulated controller.');
    if (graderResult.verifyErrors.length) {
      const d = h('div');
      d.append(h('div', { class: 'gr-sum fail' }, 'Verify failed - fix these first:'));
      graderResult.verifyErrors.forEach((e) => d.append(h('div', { class: 'msg' }, (e.routine ? e.routine + (e.rung !== undefined ? ' rung ' + e.rung : '') + ': ' : '') + e.msg)));
      return d;
    }
    const ok = graderResult.results.filter((r) => r.pass).length, n = graderResult.results.length;
    const d = h('div');
    d.append(h('div', { class: 'gr-sum ' + (ok === n ? 'pass' : 'fail') }, ok + ' of ' + n + ' tests passed' + (ok === n ? ' - exercise complete!' : '')));
    const tbl = h('table', { class: 'tt' });
    const tb = h('tbody');
    graderResult.results.forEach((r) => tb.append(h('tr', null, h('td', { class: r.pass ? 'pass' : 'fail' }, r.pass ? 'PASS' : 'FAIL'), h('td', { style: 'white-space:normal' }, r.name, r.pass ? '' : h('div', { style: 'color:#555' }, r.msg)))));
    tbl.append(tb);
    d.append(tbl);
    return d;
  }
  function renderSearch() {
    const inp = h('input', { type: 'text', placeholder: 'Tag or instruction...', style: 'width:150px', spellcheck: 'false' });
    const go = () => { doSearch(inp.value.trim()); };
    inp.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') go(); });
    const top = h('div', { style: 'padding:4px;display:flex;gap:4px' }, inp, h('button', { type: 'button', class: 'b', onclick: go }, 'Find All'));
    const d = h('div', null, top);
    if (searchResult) {
      inp.value = searchResult.q;
      if (!searchResult.hits.length) d.append(h('div', { class: 'msg' }, 'No matches.'));
      const tb = h('tbody');
      searchResult.hits.forEach((hh) => {
        const r = h('tr', { class: 'clk' }, h('td', null, hh.routine + ' rung ' + hh.rung), h('td', { class: 'mono' }, hh.text));
        r.addEventListener('click', () => { curRoutine = hh.routine; centerTab = 'routine'; renderTabs(); select({ type: 'rung', ri: hh.rung }); });
        tb.append(r);
      });
      d.append(h('table', { class: 'tt' }, tb));
    }
    setTimeout(() => { if (bTabR === 'search' && !searchResult) inp.focus(); }, 0);
    return d;
  }
  function doSearch(q) {
    const hits = [];
    if (q) {
      const ql = q.toLowerCase();
      for (const n of prog.order) prog.routines[n].forEach((r, i) => {
        LL.walk(r.elems, (e) => {
          if (e.t !== 'i') return;
          if (e.op.toLowerCase() === ql || e.args.some((a) => a.toLowerCase() === ql || a.toLowerCase().split('.')[0] === ql || a.toLowerCase().includes(ql))) hits.push({ routine: n, rung: i, text: e.op + '(' + e.args.join(',') + ')' });
        });
      });
    }
    searchResult = { q, hits };
    bTabR = 'search';
    renderBottom();
  }

  // ---------- I/O simulator ----------
  function inVal(d) {
    const s = ioState[d.name];
    if (['pbNO', 'pbNC', 'estop'].includes(d.kind)) return LL.pressVal(d, !!(s && s.pressed));
    if (s && s.value !== undefined) return s.value;
    return d.init || 0;
  }
  function pushInput(d) { if (running && sim) sim.set(d.name, inVal(d)); }
  function renderIO() {
    // In create-tags mode the field devices are still wired to the modules; a device only reaches
    // the program once a correct alias tag exists for its I/O point.
    const pick = (dir) => (manual() ? reqDefs.filter((d) => d.io === dir).map((d) => defByName[d.name] && defByName[d.name].mapped ? defByName[d.name] : Object.assign({}, d, { unmapped: true })) : defs.filter((d) => d.io === dir));
    const ins = pick('in'), outs = pick('out');
    outDevs = [];
    const wrap = h('div');
    const box = h('div', { class: 'iosim' });
    const gi = h('fieldset', { class: 'iogrp' }, h('legend', null, 'Field Inputs'));
    const go = h('fieldset', { class: 'iogrp' }, h('legend', null, 'Field Outputs'));
    const di = h('div', { class: 'devs' }), dout = h('div', { class: 'devs' });
    ins.forEach((d) => di.append(inputDev(d)));
    outs.forEach((d) => dout.append(outputDev(d)));
    if (!ins.length) di.append(h('span', { style: 'color:#777' }, '(none)'));
    if (!outs.length) dout.append(h('span', { style: 'color:#777' }, '(none)'));
    gi.append(di); go.append(dout);
    box.append(gi, go);
    wrap.append(box);
    wrap.append(h('div', { class: 'iohint' }, running ? 'Controller in Run mode: operate the inputs. Ctrl+click a push button to latch it pressed.' : 'Go Online (F5) to run your program, then operate the inputs here.'));
    return wrap;
  }
  function devWrap(d, w) {
    if (d.unmapped) {
      const where = isPhys(d.alias) ? d.alias : 'HMI ' + d.type;
      return h('div', { class: 'dev unmapped', title: 'No tag for this device yet. Create tag ' + d.name + (isPhys(d.alias) ? ' as an alias for ' + d.alias : ' (' + d.type + ')') + '.' }, w, h('div', { class: 'dn' }, where), h('div', { class: 'dd' }, d.desc + ' - no tag'));
    }
    return h('div', { class: 'dev', title: d.name + ' (' + d.alias + ')' }, w, h('div', { class: 'dn' }, d.name), d.desc ? h('div', { class: 'dd' }, d.desc) : null);
  }
  function inputDev(d) {
    const s = ioState[d.name] || (ioState[d.name] = {});
    let w;
    if (d.kind === 'pbNO' || d.kind === 'pbNC') {
      w = h('div', { class: 'btnpb ' + (d.kind === 'pbNO' ? 'no' : 'nc') + (s.pressed ? ' pressed' : '') + (latched[d.name] ? ' latched' : '') }, d.kind === 'pbNO' ? 'NO' : 'NC');
      const set = (p) => { s.pressed = p; w.classList.toggle('pressed', p); pushInput(d); };
      w.addEventListener('mousedown', (ev) => {
        ev.preventDefault();
        if (ev.ctrlKey) { latched[d.name] = !latched[d.name]; w.classList.toggle('latched', latched[d.name]); set(latched[d.name]); return; }
        if (latched[d.name]) { latched[d.name] = false; w.classList.remove('latched'); }
        set(true);
        const t0 = performance.now();
        const up = () => {
          document.removeEventListener('mouseup', up);
          // hold at least 150 ms so a quick click is seen by several scans
          const rest = Math.max(0, 150 - (performance.now() - t0));
          setTimeout(() => { if (!latched[d.name]) set(false); }, rest);
        };
        document.addEventListener('mouseup', up);
      });
    } else if (d.kind === 'estop') {
      w = h('div', { class: 'estop' + (s.pressed ? ' pressed' : ''), title: 'Click to push in, click again to twist out' }, 'STOP');
      w.addEventListener('click', () => { s.pressed = !s.pressed; w.classList.toggle('pressed', s.pressed); pushInput(d); });
    } else if (d.kind === 'sw') {
      const sw = h('div', { class: 'selsw' + (inVal(d) ? ' on' : '') });
      w = h('div', { style: 'display:flex;flex-direction:column;align-items:center' }, sw, h('div', { class: 'swlbl' }, h('span', null, 'OFF'), h('span', null, 'ON')));
      sw.addEventListener('click', () => { s.value = inVal(d) ? 0 : 1; sw.classList.toggle('on', !!s.value); pushInput(d); });
    } else if (d.kind === 'sens' || d.kind === 'sensNC') {
      w = h('div', { class: 'sensor' + (inVal(d) ? ' on' : ''), title: 'Click to toggle the sensor' }, h('span', { class: 'sl' }), inVal(d) ? 'ON' : 'OFF');
      w.addEventListener('click', () => { s.value = inVal(d) ? 0 : 1; w.classList.toggle('on', !!s.value); w.lastChild.textContent = s.value ? 'ON' : 'OFF'; pushInput(d); });
    } else if (d.kind === 'ain') {
      const rng = h('input', { type: 'range', min: 0, max: 32767, step: 1, value: inVal(d) });
      const num = h('input', { type: 'number', min: 0, max: 32767, value: inVal(d) });
      const upd = (v) => { v = Math.max(0, Math.min(32767, Math.round(Number(v) || 0))); s.value = v; rng.value = v; num.value = v; pushInput(d); };
      rng.addEventListener('input', () => upd(rng.value));
      num.addEventListener('change', () => upd(num.value));
      num.addEventListener('keydown', (e) => e.stopPropagation());
      w = h('div', { class: 'ain' }, rng, num);
    } else if (d.kind === 'num') {
      const num = h('input', { type: 'number', value: inVal(d), step: d.type === 'REAL' ? 'any' : '1' });
      num.addEventListener('change', () => { let v = Number(num.value) || 0; if (d.type !== 'REAL') v = Math.round(v); s.value = v; pushInput(d); });
      num.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') num.dispatchEvent(new Event('change')); });
      w = h('div', { class: 'num' }, num);
    } else w = h('div', null, '?');
    return devWrap(d, w);
  }
  const LAMP = { white: '#FFFFF0', green: '#20E020', red: '#FF3030', amber: '#FFB000', blue: '#3080FF' };
  function outputDev(d) {
    let w;
    if (d.kind === 'lamp') w = h('div', { class: 'lamp' });
    else if (d.kind === 'motor') w = h('div', { class: 'motor' }, h('span', null, 'M'));
    else if (d.kind === 'horn') w = h('div', { class: 'horn' }, '\u25c4)');
    else if (d.kind === 'valve') w = h('div', { class: 'valve', html: '<svg viewBox="0 0 40 26"><line x1="20" y1="2" x2="20" y2="13" stroke="#333" stroke-width="2"/><rect x="13" y="1" width="14" height="6" fill="#ccc" stroke="#333"/><polygon points="4,7 20,13 4,19" fill="#bbb" stroke="#333"/><polygon points="36,7 20,13 36,19" fill="#bbb" stroke="#333"/></svg>' });
    else if (d.kind === 'aout') w = h('div', { style: 'display:flex;flex-direction:column;align-items:center;gap:2px' }, h('div', { class: 'bar' }, h('div')), h('div', { class: 'disp' }, '0.0'));
    else if (d.kind === 'disp') w = h('div', { class: 'disp' }, '0');
    else w = h('div', null, '?');
    d._ow = w;
    outDevs.push(d);
    return devWrap(d, w);
  }
  function updateLiveBottom() {
    const val = (d) => (d.unmapped ? 0 : running && sim ? sim.get(d.name) : (d.io === 'in' ? inVal(d) : 0));
    for (const d of outDevs.concat(defs.filter((x) => outDevs.indexOf(x) < 0))) {
      if (d._ow && d._ow.isConnected) {
        const v = val(d);
        const w = d._ow;
        if (d.kind === 'lamp') { w.style.background = v ? (LAMP[d.opt.color] || LAMP.amber) : '#888'; w.style.boxShadow = v ? '0 0 10px ' + (LAMP[d.opt.color] || LAMP.amber) : ''; }
        else if (d.kind === 'motor' || d.kind === 'horn' || d.kind === 'valve') w.classList.toggle('on', !!v);
        else if (d.kind === 'aout') { const pct = Math.max(0, Math.min(100, Number(v) || 0)); w.firstChild.firstChild.style.width = (Math.max(0, Math.min(10, Number(v) || 0)) * 10) + '%'; w.lastChild.textContent = fmt(Number(v) || 0, 'REAL'); void pct; }
        else if (d.kind === 'disp') w.textContent = fmt(v || 0, d.type);
      }
      if (d._wtd && d._wtd.isConnected) {
        if (running && sim) {
          const t = sim.tags[d.name];
          const txt = t && typeof t.val === 'object' ? Object.entries(t.val).filter(([k]) => ['PRE', 'ACC', 'EN', 'TT', 'DN', 'CU', 'CD'].includes(k)).map(([k, v]) => k + '=' + v).join(' ') : fmt(t ? t.val : 0, d.type);
          if (d._wtd.textContent !== txt) d._wtd.textContent = txt;
          d._wtd.classList.toggle('v1', d.type === 'BOOL' && t && t.val === 1);
        } else { d._wtd.textContent = ''; d._wtd.classList.remove('v1'); }
      }
      if (d._vtd && d._vtd.isConnected && running && sim) {
        const t = sim.tags[d.name];
        if (t) { const txt = typeof t.val === 'object' ? Object.entries(t.val).map(([k, v]) => k + '=' + v).join(' ') : fmt(t.val, d.type); if (d._vtd.textContent !== txt) d._vtd.textContent = txt; }
      }
    }
  }

  // ---------- Controller (simulation) ----------
  function goOnline(fresh) {
    if (editingOp) editingOp.blur();
    doVerify();
    if (errs.length) {
      bTabL = 'errors';
      renderBottom(); renderLadder();
      msgBox('Download failed', 'The program has ' + errs.length + ' error(s). Fix them before downloading (see the Errors tab; rungs with errors are marked with a red "e").');
      return;
    }
    if (!sim || fresh || !running) {
      sim = new LL.Sim(prog.routines, defs);
      for (const d of defs) if (d.io === 'in') sim.set(d.name, inVal(d));
    }
    running = true;
    sel = sel && sel.type === 'rung' ? sel : null;
    lastT = performance.now(); acc = 0;
    cancelAnimationFrame(loopId);
    loopId = requestAnimationFrame(loop);
    if (bTabL === 'errors') bTabL = 'io';
    renderLadder(); renderBottom(); updateStatus(); renderPalette();
    flash('Downloaded. Controller in Remote Run.');
  }
  function goOffline() {
    running = false;
    cancelAnimationFrame(loopId);
    renderLadder(); renderBottom(); updateStatus(); renderPalette();
  }
  let lastUi = 0;
  function loop(now) {
    if (!running) return;
    let el = now - lastT; lastT = now;
    if (el > 250) el = 250;
    acc += el;
    let n = 0;
    while (acc >= DT && n < 40) { sim.scan(DT); acc -= DT; n++; if (sim.fault) break; }
    if (sim.fault) {
      running = false;
      updateStatus();
      msgBox('Major fault', 'The controller faulted: ' + sim.fault + '. It is now in Program mode.');
      goOffline();
      return;
    }
    if (now - lastUi > 30) { updateLive(); updateLiveBottom(); lastUi = now; }
    loopId = requestAnimationFrame(loop);
  }

  // ---------- Grader ----------
  function submit() {
    if (editingOp) editingOp.blur();
    const ti = tagIssues();
    const res = ti.length ? { verifyErrors: ti, results: [] } : LL.runTests(prog.routines, ex, prog.userTags, DT);
    graderResult = res;
    bTabR = 'grader';
    const p = S.progress[ex.id] = Object.assign({ attempts: 0 }, S.progress[ex.id]);
    p.attempts = (p.attempts || 0) + 1;
    const all = !res.verifyErrors.length && res.results.length && res.results.every((r) => r.pass);
    if (all) {
      const first = !p.passed;
      if (!p.passed || (p.assisted && !p.usedSolution)) p.assisted = !!p.usedSolution;
      p.passed = true;
      if (first) p.when = Date.now();
      saveNow();
      renderBottom(); renderExTree(); renderBrief(); updateStatus();
      const idx = EXR.list.indexOf(ex);
      const nxt = EXR.list[idx + 1];
      const lvDone = levelStats(ex.level);
      const body = h('div', { style: 'max-width:440px' }, h('div', { class: 'bigok' }, h('span', { class: 'tick' }, '\u2714'), 'Exercise ' + ex.id + ' passed!'),
        h('p', null, 'All ' + res.results.length + ' tests passed' + (p.assisted ? ' (assisted - you viewed the solution).' : '.')),
        h('p', null, 'Level ' + ex.level + ': ' + lvDone.done + ' / ' + lvDone.total + ' complete.' + (nxt && nxt.level !== ex.level && !levelUnlocked(nxt.level) ? ' Pass ' + Math.ceil(lvDone.total * 0.8) + ' to unlock the next level.' : '')));
      dialog({ title: 'Grader', body, buttons: nxt ? [{ label: 'Next Exercise \u25ba', pri: true, act: () => gotoIdx(idx + 1) }, { label: 'Stay Here' }] : [{ label: 'OK', pri: true }] });
    } else {
      saveSoon();
      renderBottom(); renderBrief();
      flash(res.verifyErrors.length ? 'Grader: verify errors.' : 'Grader: ' + res.results.filter((r) => r.pass).length + ' / ' + res.results.length + ' tests passed.');
    }
  }

  // ---------- Palette ----------
  function renderPalette() {
    const tabs = $('palTabs');
    tabs.innerHTML = '';
    CATS.forEach((c) => {
      const t = h('span', { class: 'tab' + (c === palCat ? ' on' : '') }, c);
      t.addEventListener('click', () => { palCat = c; renderPalette(); });
      tabs.append(t);
    });
    const body = $('palBody');
    body.innerHTML = '';
    const mk = (label, title, act, drag) => {
      const b = h('button', { type: 'button', class: 'ib' + (drag && !I[drag] ? ' struct' : ''), title, draggable: drag ? 'true' : null, disabled: running ? true : null }, label);
      b.addEventListener('click', act);
      if (drag) b.addEventListener('dragstart', (ev) => { dragging = { kind: 'new' }; ev.dataTransfer.setData('text/plain', drag); ev.dataTransfer.effectAllowed = 'copy'; });
      body.append(b);
      return b;
    };
    mk('\u22a2\u22a3 Rung', 'Add a new rung (Ctrl+R)', () => addRung());
    mk('\u2290 Branch', 'Add a branch, or wrap the selected instruction in a branch (Ctrl+B)', addBranch, '__BRANCH');
    mk('\u2290+ Level', 'Add a branch level (leg) to the branch around the selection', addBranchLevel);
    body.append(h('span', { class: 'tb-sep' }));
    let ops;
    if (palCat === 'Favorites') ops = FAV;
    else if (palCat === 'Input/Output') ops = [];
    else ops = Object.keys(I).filter((k) => I[k].cat === palCat);
    if (palCat === 'Input/Output') body.append(h('span', { style: 'color:#666;padding:3px' }, 'Real I/O is aliased into tags (Local:1:I.Data.n etc.) - use XIC/XIO/OTE on those tags. Message (MSG) instructions are not simulated.'));
    ops.forEach((k) => mk(k, k + ' - ' + I[k].name + (HELP[k] ? '\n' + HELP[k] : ''), () => insertInstr(k), k));
  }

  // ---------- Menus ----------
  function closeMenus() { document.querySelectorAll('.menu').forEach((m) => m.remove()); document.querySelectorAll('.menubar .mi.open').forEach((m) => m.classList.remove('open')); }
  const MENUS = () => [
    ['File', [
      { label: 'New (reset exercise to starter)', act: resetExercise },
      { label: 'Save', sc: 'Ctrl+S', act: () => { saveNow(); flash('Saved.'); } },
      '-',
      { label: 'Export Program Text...', act: exportText },
      { label: 'Import Program Text...', act: importText, dis: running },
      '-',
      { label: 'Back Up Progress to File...', act: backupProgress },
      { label: 'Restore Progress from File...', act: restoreProgress, dis: running },
    ].concat(desktop ? ['-', { label: 'Exit', act: () => { saveNow(); fetch('api/quit', { method: 'POST' }).catch(() => {}); setTimeout(() => window.close(), 200); } }] : [])],
    ['Edit', [
      { label: 'Undo', sc: 'Ctrl+Z', act: undo, dis: running || !undoStack.length },
      { label: 'Redo', sc: 'Ctrl+Y', act: redo, dis: running || !redoStack.length },
      '-',
      { label: 'Cut', sc: 'Ctrl+X', act: () => copySel(true), dis: running || !sel },
      { label: 'Copy', sc: 'Ctrl+C', act: () => copySel(false), dis: !sel },
      { label: 'Paste', sc: 'Ctrl+V', act: paste, dis: running || !clipboard },
      { label: 'Delete', sc: 'Del', act: deleteSel, dis: running || !sel },
      '-',
      { label: 'Add Rung', sc: 'Ctrl+R', act: () => addRung(), dis: running },
      { label: 'Add Branch', sc: 'Ctrl+B', act: addBranch, dis: running },
      { label: 'Add Branch Level', act: addBranchLevel, dis: running },
      { label: 'Edit Rung Comment...', act: () => editComment(sel ? sel.ri : 0), dis: running },
      { label: 'Edit Rung as Text...', sc: 'Enter', act: () => editRungText(sel ? sel.ri : 0), dis: running },
    ]],
    ['View', [
      { label: 'Controller Tags', act: () => { centerTab = 'tags'; renderTabs(); renderLadder(); renderOrg(); } },
      { label: 'I/O Simulator', act: () => { bTabL = 'io'; renderBottom(); } },
      { label: 'Watch', act: () => { bTabL = 'watch'; renderBottom(); } },
      { label: 'Errors', act: () => { bTabL = 'errors'; renderBottom(); } },
      { label: 'Grader Results', act: () => { bTabR = 'grader'; renderBottom(); } },
    ]],
    ['Search', [
      { label: 'Find...', sc: 'Ctrl+F', act: () => { searchResult = null; bTabR = 'search'; renderBottom(); } },
      { label: 'Cross Reference Selected Tag', act: () => { const e = sel && sel.type === 'elem' ? sel.arr[sel.idx] : null; if (e && e.t === 'i' && e.args[0]) doSearch(e.args[0].split('.')[0]); } },
    ]],
    ['Logic', [
      { label: 'Verify Routine', act: verifyCmd },
      { label: 'Add Routine...', act: addRoutineDialog, dis: running },
      { label: 'New Tag...', act: () => newTagDialog(), dis: running },
    ]],
    ['Communications', [
      { label: running ? 'Go Offline' : 'Go Online', sc: 'F5', act: () => (running ? goOffline() : goOnline(true)) },
      { label: 'Download', act: () => goOnline(true) },
      { label: 'Program Mode', act: goOffline, dis: !running },
      { label: 'Run Mode', act: () => goOnline(false), dis: running },
    ]],
    ['Tools', [
      { label: 'Instruction Help', sc: 'F1', act: () => showHelp(sel && sel.type === 'elem' && sel.arr[sel.idx].t === 'i' ? sel.arr[sel.idx].op : null) },
      { label: 'Reset All Progress...', act: resetAll },
    ]],
    ['Exercises', [
      { label: 'Submit to Grader', sc: 'F8', act: submit },
      { label: 'Next Exercise', sc: 'Ctrl+\u2192', act: () => gotoIdx(EXR.list.indexOf(ex) + 1) },
      { label: 'Previous Exercise', sc: 'Ctrl+\u2190', act: () => gotoIdx(EXR.list.indexOf(ex) - 1) },
      { label: 'Next Unsolved Exercise', act: nextUnsolved },
      '-',
      { label: 'Unlock All Levels', chk: S.unlockAll, act: () => { S.unlockAll = !S.unlockAll; saveSoon(); renderExTree(); } },
      { label: 'Tags Already Created', chk: !S.manualTags, act: () => setManual(false) },
      { label: 'Create Tags Myself (Studio 5000 style)', chk: !!S.manualTags, act: () => setManual(true) },
      { label: 'Reset This Exercise', act: resetExercise },
    ]],
    ['Window', [
      { label: 'MainRoutine', act: () => openRoutine('MainRoutine') },
      { label: 'Controller Tags', act: () => { centerTab = 'tags'; renderTabs(); renderLadder(); renderOrg(); } },
    ]],
    ['Help', [
      { label: 'How to Use LadderLab', act: showHowTo },
      { label: 'Instruction Help', sc: 'F1', act: () => showHelp() },
      { label: 'Keyboard Shortcuts', act: showKeys },
      '-',
      { label: 'About LadderLab', act: () => msgBox('About LadderLab', 'LadderLab Logix Trainer\n300 ladder logic exercises in 12 levels, with a Logix-style editor and a simulated controller.\nNot affiliated with Rockwell Automation. Studio 5000 and Logix are trademarks of their owners.') },
    ]],
  ];
  function renderMenubar() {
    const mb = $('menubar');
    mb.innerHTML = '';
    MENUS().forEach(([name]) => {
      const mi = h('span', { class: 'mi' }, name);
      const open = () => {
        closeMenus();
        mi.classList.add('open');
        const items = MENUS().find((m) => m[0] === name)[1];
        const m = h('div', { class: 'menu' });
        items.forEach((it) => {
          if (it === '-') { m.append(h('div', { class: 'sep' })); return; }
          const row = h('div', { class: 'it' + (it.dis ? ' dis' : '') + (it.chk ? ' chk' : '') }, it.label, it.sc ? h('span', { class: 'sc' }, it.sc) : null);
          row.addEventListener('mousedown', (e) => e.stopPropagation());
          row.addEventListener('click', () => { if (it.dis) return; closeMenus(); it.act(); });
          m.append(row);
        });
        const r = mi.getBoundingClientRect();
        m.style.left = r.left + 'px'; m.style.top = r.bottom + 'px';
        document.body.append(m);
      };
      mi.addEventListener('mousedown', (e) => { e.stopPropagation(); if (mi.classList.contains('open')) closeMenus(); else open(); });
      mi.addEventListener('mouseenter', () => { if (document.querySelector('.menubar .mi.open') && !mi.classList.contains('open')) open(); });
      mb.append(mi);
    });
  }

  function setManual(on) {
    if (!!S.manualTags === on) return;
    if (running) goOffline();
    const apply = () => {
      S.manualTags = on;
      rebuildDefs(); renderAll(); saveSoon();
      flash(on ? 'Create Tags Myself: build the tag database from the Exercise Brief.' : 'Tags Already Created: the exercise tags are created for you.');
    };
    if (on && !S.seenManual) {
      S.seenManual = true;
      dialog({ title: 'Create Tags Myself', body: h('div', { style: 'max-width:480px;line-height:1.5' },
        h('p', null, 'Every exercise now starts with an empty tag database, like a new Studio 5000 project.'),
        h('p', null, 'Create each tag listed under "Tags to create" in the Exercise Brief (the New Tag button, or right-click an undefined operand in a rung). I/O tags are Alias tags for a module point, e.g. Start_PB -> Local:1:I.Data.0. Internal tags, timers and counters are Base tags.'),
        h('p', null, 'The I/O Simulator only reaches your program once the matching alias tag exists. The grader checks your tags before it runs the tests.'),
        h('p', null, 'Exercises > Tags Already Created switches back at any time; tags you created are kept.')),
        buttons: [{ label: 'OK', pri: true, act: apply }, { label: 'Cancel' }] });
    } else apply();
  }
  function verifyCmd() {
    doVerify();
    bTabL = 'errors';
    renderLadder(); renderBottom();
    flash(errs.length ? 'Verify: ' + errs.length + ' error(s).' : 'Verify complete: 0 errors, 0 warnings.');
  }
  function resetExercise() {
    confirmBox('Reset exercise', 'Replace your program for ' + ex.id + ' with the starting program? (You can Undo.)', () => {
      const st = starterProgram(ex);
      mutate(() => { prog.routines = st.routines; prog.order = st.order; prog.userTags = []; curRoutine = 'MainRoutine'; ensureRungs(); sel = null; });
      renderTabs();
    });
  }
  function resetAll() {
    confirmBox('Reset all progress', 'Erase ALL progress and saved programs for every exercise? This cannot be undone.', () => {
      S.progress = {}; S.programs = {}; S.hints = {}; S.solShown = {};
      loadExercise('1.1', { fresh: true });
      saveNow();
    });
  }
  function nextUnsolved() {
    const i0 = EXR.list.indexOf(ex);
    for (let k = 1; k <= EXR.list.length; k++) {
      const e = EXR.list[(i0 + k) % EXR.list.length];
      if (!(S.progress[e.id] && S.progress[e.id].passed) && levelUnlocked(e.level)) { openLevels.add(e.level); loadExercise(e.id); return; }
    }
    msgBox('All done', 'No unsolved exercises available.');
  }
  function exportText() {
    let txt = '';
    for (const n of prog.order) txt += '// ===== Routine ' + n + ' =====\n' + LL.routineText(prog.routines[n]) + '\n\n';
    const ta = h('textarea', { rows: 16, style: 'width:640px', readonly: true, spellcheck: 'false' });
    ta.value = txt;
    dialog({ title: 'Program Text - ' + ex.id, body: h('div', null, 'Neutral text of every routine (select and copy):', ta), focus: ta, width: 680 });
  }
  function importText() {
    const sel0 = h('select', null, prog.order.map((n) => h('option', { value: n }, n)));
    sel0.value = curRoutine;
    const ta = h('textarea', { rows: 14, style: 'width:640px', spellcheck: 'false' });
    ta.value = LL.routineText(rungs());
    const err = h('div', { class: 'err' });
    dialog({ title: 'Import Routine Text', width: 680, body: h('div', null, h('div', null, 'Routine: ', sel0, ' - one rung per line ending with ";", comments start with //'), ta, err), focus: ta,
      buttons: [{ label: 'Replace Routine', pri: true, act: () => {
        let rs;
        try { rs = LL.parseRoutine(ta.value); } catch (e) { err.textContent = e.message; return false; }
        mutate(() => { prog.routines[sel0.value] = rs; ensureRungs(); curRoutine = sel0.value; sel = null; });
        renderTabs();
      } }, { label: 'Cancel' }] });
  }
  function backupProgress() {
    saveNow();
    const blob = new Blob([JSON.stringify(S, null, 1)], { type: 'application/json' });
    const a = h('a', { href: URL.createObjectURL(blob), download: 'ladderlab-progress-' + new Date().toISOString().slice(0, 10) + '.json' });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    flash('Progress backup downloaded.');
  }
  function restoreProgress() {
    const inp = h('input', { type: 'file', accept: '.json,application/json', style: 'display:none' });
    inp.addEventListener('change', () => {
      const f = inp.files[0];
      if (!f) return;
      f.text().then((t) => {
        let o;
        try { o = JSON.parse(t); } catch (e) { msgBox('Restore failed', 'That file is not a LadderLab progress backup.'); return; }
        if (!o || typeof o !== 'object' || !o.progress) { msgBox('Restore failed', 'That file is not a LadderLab progress backup.'); return; }
        confirmBox('Restore progress', 'Replace your current progress with the backup (' + Object.keys(o.progress).filter((k) => o.progress[k].passed).length + ' exercises passed)?', () => {
          ex = null; prog = null;
          S = Object.assign({ progress: {}, programs: {}, cur: '1.1', unlockAll: false, hints: {}, solShown: {} }, o);
          loadExercise(byId[S.cur] ? S.cur : '1.1');
          saveNow();
          flash('Progress restored.');
        });
      });
    });
    document.body.append(inp); inp.click(); setTimeout(() => inp.remove(), 60000);
  }
  function showKeys() {
    msgBox('Keyboard Shortcuts', h('table', { class: 'tt' }, h('tbody', null, [
      ['Ctrl+Z / Ctrl+Y', 'Undo / Redo'], ['Ctrl+S', 'Save'], ['Delete', 'Delete selected instruction / rung / empty branch leg'],
      ['Ctrl+C / X / V', 'Copy / Cut / Paste instruction or rung'], ['Ctrl+R', 'Add rung'], ['Ctrl+B', 'Add branch / wrap selection in branch'],
      ['Enter', 'Edit operand (instruction selected) or rung text (rung selected)'], ['Tab (while editing)', 'Next operand'],
      ['F5', 'Go Online / Offline'], ['F8', 'Submit to Grader'], ['F1', 'Instruction Help'], ['Ctrl+F', 'Search'], ['Ctrl+Left / Right', 'Previous / next exercise'],
      ['Up / Down', 'Select previous / next rung'],
    ].map(([a, b]) => h('tr', null, h('td', { class: 'mono' }, a), h('td', null, b))))));
  }
  function showHowTo() {
    msgBox('How to Use LadderLab', h('div', { style: 'max-width:560px;line-height:1.5' },
      h('p', null, h('b', null, '1. Read the brief'), ' on the right. The tags you need already exist (see the Controller Tags table).'),
      h('p', null, h('b', null, '2. Build the rungs'), ': click a spot on a rung (a blue marker appears), then click an instruction in the palette - or drag it onto the rung. Double-click an operand to type the tag name (autocomplete helps). Use Branch to make parallel paths and "+ Level" to add more legs. Double-click a rung number to type the rung as text, e.g. XIC(Start)OTE(Motor);'),
      h('p', null, h('b', null, '3. Test it'), ': press Go Online (F5). Operate the push buttons, switches and sensors in the I/O Simulator; true instructions turn green. Go Offline to edit again.'),
      h('p', null, h('b', null, '4. Submit'), ' (F8): the grader runs automatic tests. Pass to tick the exercise off. Pass 80% of a level to unlock the next one.'),
      h('p', null, 'Stuck? Hints reveal one step at a time. Show Solution is there too, but the exercise then counts as "assisted".'),
      desktop ? null : h('p', null, h('b', null, 'Saving: '), 'your progress is saved in this browser on this computer. Use File > Back Up Progress to keep a copy or move it to another computer.')));
  }

  // ---------- Status ----------
  function updateStatus() {
    $('stMode').textContent = running ? 'Rem Run' : 'Rem Prog';
    $('stMode').style.color = running ? '#007000' : '#000';
    $('stEdits').textContent = edits ? 'Edits' : 'No Edits';
    $('ledRun').className = 'led' + (running ? ' g' : '');
    $('ledIO').className = 'led' + (running ? ' g' : '');
    $('ledFault').className = 'led' + (sim && sim.fault ? ' r' : '');
    $('ledOk').className = 'led ' + (sim && sim.fault ? 'r' : 'g');
    const bo = $('btnOnline');
    bo.textContent = running ? 'Go Offline' : 'Go Online';
    bo.className = 'b ' + (running ? 'stop' : 'go');
    $('btnUndo').disabled = running || !undoStack.length;
    $('btnRedo').disabled = running || !redoStack.length;
    $('btnNew').disabled = running;
    $('sbMode').textContent = running ? 'Online - Remote Run' : 'Offline - Program';
    const rs = prog.routines[curRoutine] || [];
    $('sbRung').textContent = centerTab === 'tags' ? 'Controller Tags' : (sel ? 'Rung ' + sel.ri + ' of ' + rs.length : rs.length + ' rung(s)') + ' - ' + curRoutine;
    $('sbProg').textContent = totalPassed() + ' / ' + EXR.list.length + ' passed';
    $('capTitle').textContent = 'LadderLab Logix Trainer - TRAINER_CTRL [' + curRoutine + ' - Ex ' + ex.id + ' ' + ex.title + ']';
    document.title = 'LadderLab - Ex ' + ex.id + ' ' + ex.title;
    $('capRight').textContent = running ? 'RUN' : 'PROG';
  }
  let flashT = 0;
  function flash(t) { $('sbMsg').textContent = t; clearTimeout(flashT); flashT = setTimeout(() => { $('sbMsg').textContent = 'Ready'; }, 5000); }

  function renderAll() {
    renderMenubar(); renderPalette(); renderTabs(); renderOrg(); openLevels.add(ex.level); renderExTree(); renderBrief(); renderLadder(); renderBottom(); updateStatus();
    const selNode = document.querySelector('#exTree .n.sel');
    if (selNode) selNode.scrollIntoView({ block: 'nearest' });
  }

  // ---------- Keyboard ----------
  document.addEventListener('keydown', (ev) => {
    if (document.querySelector('.modal-bg')) return;
    const tag = ev.target.tagName;
    const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
    const k = ev.key;
    if (k === 'F5') { ev.preventDefault(); running ? goOffline() : goOnline(true); return; }
    if (k === 'F8') { ev.preventDefault(); submit(); return; }
    if (k === 'F1') { ev.preventDefault(); showHelp(sel && sel.type === 'elem' && sel.arr[sel.idx].t === 'i' ? sel.arr[sel.idx].op : null); return; }
    if (ev.ctrlKey && (k === 's' || k === 'S')) { ev.preventDefault(); saveNow(); flash('Saved.'); return; }
    if (typing) return;
    if (ev.ctrlKey && (k === 'z' || k === 'Z')) { ev.preventDefault(); undo(); return; }
    if (ev.ctrlKey && (k === 'y' || k === 'Y')) { ev.preventDefault(); redo(); return; }
    if (ev.ctrlKey && (k === 'c' || k === 'C')) { ev.preventDefault(); copySel(false); return; }
    if (ev.ctrlKey && (k === 'x' || k === 'X')) { ev.preventDefault(); copySel(true); return; }
    if (ev.ctrlKey && (k === 'v' || k === 'V')) { ev.preventDefault(); paste(); return; }
    if (ev.ctrlKey && (k === 'r' || k === 'R')) { ev.preventDefault(); addRung(); return; }
    if (ev.ctrlKey && (k === 'b' || k === 'B')) { ev.preventDefault(); addBranch(); return; }
    if (ev.ctrlKey && (k === 't' || k === 'T')) { ev.preventDefault(); newTagDialog(); return; }
    if (ev.ctrlKey && (k === 'f' || k === 'F')) { ev.preventDefault(); searchResult = null; bTabR = 'search'; renderBottom(); return; }
    if (ev.ctrlKey && k === 'ArrowRight') { ev.preventDefault(); gotoIdx(EXR.list.indexOf(ex) + 1); return; }
    if (ev.ctrlKey && k === 'ArrowLeft') { ev.preventDefault(); gotoIdx(EXR.list.indexOf(ex) - 1); return; }
    if (centerTab !== 'routine') return;
    if (k === 'Delete' || k === 'Backspace') { ev.preventDefault(); deleteSel(); return; }
    if (k === 'Enter' && sel) {
      ev.preventDefault();
      if (sel.type === 'elem' && sel.arr[sel.idx].t === 'i') startOpEdit(sel.arr[sel.idx], 0);
      else editRungText(sel.ri);
      return;
    }
    if (k === 'ArrowDown' || k === 'ArrowUp') {
      ev.preventDefault();
      const n = rungs().length;
      const ri = sel ? sel.ri + (k === 'ArrowDown' ? 1 : -1) : 0;
      select({ type: 'rung', ri: Math.max(0, Math.min(n - 1, ri)) });
      return;
    }
    if (k === 'Escape') { closeMenus(); select(null); }
  });
  document.addEventListener('mousedown', (ev) => { if (!ev.target.closest('.menu')) closeMenus(); });
  window.addEventListener('blur', closeMenus);
  window.addEventListener('beforeunload', () => { if (dirty) saveNow(); });
  $('ladderWrap').addEventListener('click', (ev) => { if (ev.target.id === 'ladderWrap' || ev.target.classList.contains('ladder')) select(null); });

  // toolbar
  $('btnNew').addEventListener('click', resetExercise);
  $('btnSave').addEventListener('click', () => { saveNow(); flash('Saved.'); });
  $('btnUndo').addEventListener('click', undo);
  $('btnRedo').addEventListener('click', redo);
  $('btnVerify').addEventListener('click', verifyCmd);
  $('btnOnline').addEventListener('click', () => (running ? goOffline() : goOnline(true)));
  $('btnDownload').addEventListener('click', () => goOnline(true));
  $('btnSubmit').addEventListener('click', submit);
  $('statusBox').addEventListener('click', () => (running ? goOffline() : goOnline(false)));

  // bottom pane splitter
  (function () {
    const sp = $('splitter'), bp = $('bottomPane');
    const apply = (hgt) => { bp.style.height = Math.max(90, Math.min(window.innerHeight - 320, hgt)) + 'px'; };
    if (S.ui && S.ui.bottomH) apply(S.ui.bottomH);
    sp.addEventListener('mousedown', (ev) => {
      ev.preventDefault();
      const y0 = ev.clientY, h0 = bp.offsetHeight;
      const mv = (e) => apply(h0 - (e.clientY - y0));
      const up = () => { document.removeEventListener('mousemove', mv); document.removeEventListener('mouseup', up); S.ui = Object.assign({}, S.ui, { bottomH: bp.offsetHeight }); saveSoon(); };
      document.addEventListener('mousemove', mv); document.addEventListener('mouseup', up);
    });
    window.LLApp_applySplit = apply;
  })();

  // periodic save safety
  setInterval(() => { if (dirty) saveNow(); }, 15000);

  // expose for testing
  window.LLApp = { get state() { return S; }, loadExercise, submit, goOnline, goOffline, get prog() { return prog; }, get sim() { return sim; } };

  loadState().then(() => {
    if (S.ui && S.ui.bottomH && window.LLApp_applySplit) window.LLApp_applySplit(S.ui.bottomH);
    const first = byId[S.cur] ? S.cur : '1.1';
    loadExercise(first);
    if (!Object.keys(S.progress).length && !S.seenHelp) { S.seenHelp = true; setTimeout(showHowTo, 300); }
  });
})();
