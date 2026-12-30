/* LadderLab application: ladder editor, simulator UI, exercises, persistence. */
(function () {
  'use strict';
  const LL = window.LL, LLX = window.LLX;
  const REG = { ladder: LLX, vm: window.LLREG.vm, ts: window.LLREG.ts, hmi: window.LLREG.hmi, factory: window.LLREG.factory };
  const FB = window.LLFactory;
  const MODES = [['ladder', 'Ladder Logic', 'Ladder Logic exercises'], ['vm', 'Virtual Machines', 'Program real (virtual) machines'], ['ts', 'Troubleshooting', 'Find faults on working systems'], ['hmi', 'HMI Programming', 'Build operator screens'], ['factory', 'Factory Builder', 'Build your own conveyor lines and program them'], ['robot', 'Robot Programming', 'Program a 6-axis robot arm (FANUC-style TP / KUKA-style KRL)']];
  const HM = window.LLHMI, ENV = window.LLEnv;
  let EXR = LLX;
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
  // other trainer modes
  let env = null;            // field environment (virtual machine, faults, forces) for non-ladder modes
  let forces = {};           // I/O forces: tag -> value
  let forcesOn = true;
  let hmiScreen = 'Main', hmiSel = null, hmiRT = null;
  let plantView = null, modLeds = [], trendCv = null;
  let trendBuf = [], trendSel = {}, trendFreeze = false, trendTick = 0;
  const tsPick = {};
  function mode() { return S.mode && REG[S.mode] ? S.mode : 'ladder'; }
  const RBX = () => window.LLRobotEx;
  const RUI = () => window.LLRobotUI;
  function cntOf(k) { return k === 'robot' ? (RBX() ? RBX().list.length : 0) : REG[k].list.length; }
  function lvlsOf(k) { return k === 'robot' ? (RBX() ? RBX().levels.length : 0) : REG[k].levels.length; }
  function curMode() { return S.robotOn ? 'robot' : mode(); }
  function isLad() { return mode() === 'ladder'; }
  function modeName(m) { return (MODES.find((x) => x[0] === (m || mode())) || MODES[0])[1]; }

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
    if (prog.hmi) S.programs[ex.id].hmi = HM.clone(prog.hmi);
    if (prog.scene) S.programs[ex.id].scene = FB.clone(prog.scene);
  }

  // ---------- Exercises ----------
  const byId = {};
  Object.values(REG).forEach((R) => R.list.forEach((e) => { byId[e.id] = e; }));
  function levelStats(lv) {
    const L = EXR.levels.find((l) => l.n === lv);
    const done = L.ex.filter((e) => S.progress[e.id] && S.progress[e.id].passed).length;
    return { done, total: L.ex.length };
  }
  function levelUnlocked(lv) {
    if (S.unlockAll || lv === 1) return true;
    const LV = EXR.levels.find((l) => l.n === lv);
    if (LV && LV.free) return true;
    const PV = EXR.levels.find((l) => l.n === lv - 1);
    if (PV && PV.free) return levelUnlocked(lv - 1);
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
    ex = byId[id] && EXR.list.includes(byId[id]) ? byId[id] : EXR.list[0];
    if (isLad()) S.cur = ex.id; else (S.curBy = S.curBy || {})[mode()] = ex.id;
    const saved = S.programs[ex.id];
    prog = null;
    if (saved && !(opts && opts.fresh)) {
      try {
        const routines = {};
        for (const n of saved.order) routines[n] = LL.parseRoutine(saved.routines[n] || '');
        prog = { routines, order: saved.order.slice(), userTags: (saved.userTags || []).slice() };
        if (saved.hmi) prog.hmi = HM.clone(saved.hmi);
      } catch (err) { prog = null; }
    }
    if (!prog) prog = starterProgram(ex);
    if (ex.scene) {
      prog.scene = FB.clone(saved && saved.scene && !(opts && opts.fresh) ? saved.scene : ex.scene);
      FB.sync(ex, prog.scene);
      FB.tool = 'select';
    }
    if (ex.hmiSolution && !prog.hmi) prog.hmi = HM.clone(ex.hmiStarter || HM.newDoc());
    ensureRungs();
    curRoutine = 'MainRoutine';
    centerTab = prog.hmi ? 'hmi' : prog.scene ? 'scene' : 'routine';
    hmiScreen = 'Main'; hmiSel = null;
    forces = {}; forcesOn = true; trendBuf = []; trendSel = {};
    if (!isLad()) {
      if (bTabL === 'machine' && !ex.plant) bTabL = 'io';
      if (ex.plant && (bTabL === 'io' || bTabL === 'watch')) bTabL = 'machine';
      if (!ex.plant && !bTabL) bTabL = 'io';
      LL.buildTagDefs(ex, []).filter((d) => d.io !== 'int').slice(0, 6).forEach((d) => { trendSel[d.name] = true; });
    } else if (['machine', 'modules', 'trend'].includes(bTabL)) bTabL = 'io';
    sim = null;
    sel = null; undoStack = []; redoStack = [];
    graderResult = null; edits = false;
    ioState = {}; latched = {};
    rebuildDefs();
    env = isLad() ? null : makeEnv();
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
  function manual() { return !!S.manualTags && isLad(); }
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
    return JSON.stringify({ r, order: prog.order, userTags: prog.userTags, cur: curRoutine, hmi: prog.hmi || null });
  }
  function restore(js) {
    const o = JSON.parse(js);
    const routines = {};
    for (const n of o.order) routines[n] = LL.parseRoutine(o.r[n]);
    prog.routines = routines; prog.order = o.order; prog.userTags = o.userTags;
    if (o.hmi) { prog.hmi = o.hmi; if (!prog.hmi.screens.find((x) => x.name === hmiScreen)) hmiScreen = prog.hmi.screens[0].name; }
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
    if (centerTab === 'hmi' && prog.hmi) { wrap.append(renderHmiEditor()); fitHmi(); return; }
    if (centerTab === 'scene' && prog.scene) { wrap.append(renderScene()); return; }
    hmiRT = null;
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
    tt.addEventListener('click', () => { centerTab = 'tags'; renderTabs(); renderLadder(); renderOrg(); renderPalette(); });
    t.append(tt);
    const add = h('span', { class: 'tab', title: 'Add a new routine' }, '+ Routine');
    add.addEventListener('click', addRoutineDialog);
    t.append(add);
    if (prog.scene) {
      t.append(h('span', { class: 'tab-gap' }));
      const sct = h('span', { class: 'tab hmitab' + (centerTab === 'scene' ? ' on' : ''), title: 'Build the factory scene: place conveyors, sensors, pushers and bins and name their I/O tags' }, '\u25a6 Scene');
      sct.addEventListener('click', openScene);
      t.append(sct);
    }
    if (prog.hmi) {
      t.append(h('span', { class: 'tab-gap' }));
      prog.hmi.screens.forEach((sc) => {
        const st = h('span', { class: 'tab hmitab' + (centerTab === 'hmi' && hmiScreen === sc.name ? ' on' : ''), title: 'HMI display ' + sc.name + ' (right-click to rename or delete)' }, '\u25a3 ' + sc.name);
        st.addEventListener('click', () => openHmi(sc.name));
        st.addEventListener('contextmenu', (ev) => { ev.preventDefault(); popup(ev, [{ label: 'Open', act: () => openHmi(sc.name) }, { label: 'Rename Display...', act: () => hmiScreenDialog(sc.name), dis: running }, { label: 'Delete Display', act: () => hmiDeleteScreen(sc.name), dis: running || prog.hmi.screens.length < 2 }]); });
        t.append(st);
      });
      const ad = h('span', { class: 'tab', title: 'Add an HMI display' }, '+ Display');
      ad.addEventListener('click', () => { if (!running) hmiScreenDialog(); });
      t.append(ad);
    }
  }
  function openScene() { centerTab = 'scene'; sel = null; renderTabs(); renderLadder(); renderOrg(); renderPalette(); updateStatus(); }
  function openRoutine(n) { const was = centerTab; curRoutine = n; centerTab = 'routine'; sel = null; renderTabs(); renderLadder(); renderOrg(); updateStatus(); if (was === 'hmi' || was === 'scene') renderPalette(); }
  function openHmi(n) { hmiScreen = n; centerTab = 'hmi'; hmiSel = null; renderTabs(); renderLadder(); renderOrg(); renderPalette(); updateStatus(); }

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
        h('span', { class: 'tg' }, open ? '\u229f' : '\u229e'), h('span', { class: 'ic' + (un ? '' : ' lock') }, un ? '\u25a4' : '\u25a0'), 'Level ' + L.n + ' - ' + L.name, h('span', { class: 'cnt' }, L.free ? '' : st.done + '/' + st.total));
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
    $('exCount').textContent = mode() === 'factory' ? 'Sandbox' : totalPassed() + ' / ' + EXR.list.length;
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
    if (ex.sandbox) box.append(h('div', { class: 'meta' }, h('span', null, 'Sandbox floor - no grader')));
    else box.append(h('div', { class: 'meta' }, h('span', null, 'Level ' + L.n + ': ' + L.name), h('span', { class: 'stars', title: 'Difficulty ' + ex.diff + '/10' }, '\u2605'.repeat(Math.ceil(ex.diff / 2)) + '\u2606'.repeat(5 - Math.ceil(ex.diff / 2))),
      p.passed ? h('span', { class: 'badge ' + (p.assisted ? 'ast' : 'ok') }, p.assisted ? 'Passed (assisted)' : 'Passed') : h('span', { class: 'badge' }, p.attempts ? 'Attempted ' + p.attempts + 'x' : 'Not attempted')));
    box.append(h('fieldset', { class: 'gb' }, h('legend', null, 'Scenario'), h('p', null, ex.brief)));
    if (ex.concept) box.append(h('div', { class: 'concept' }, h('b', null, 'Concept: '), ex.concept));
    briefModeExtras(box);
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
    if (ex.kind === 'diagnose' || ex.sandbox) { /* no solution box */ }
    else if (S.solShown[ex.id]) {
      if (ex.solScene) sb.append(h('div', { style: 'margin-bottom:4px;color:#333' }, h('b', null, 'Scene: '), sceneDiff(ex.scene, ex.solScene)));
      for (const n of Object.keys(ex.solution)) {
        if (Object.keys(ex.solution).length > 1) sb.append(h('div', { style: 'margin-top:4px;font-weight:bold' }, n));
        sb.append(h('div', { class: 'soln' }, ex.solution[n] || '(no rungs needed)'));
      }
      if (ex.hmiSolution) sb.append(h('div', { style: 'margin-top:4px;font-weight:bold' }, 'HMI'), h('div', { class: 'soln' }, hmiDescribe(ex.hmiSolution)));
      const lb = h('button', { type: 'button', class: 'b', style: 'margin-top:4px' }, 'Load into editor');
      lb.addEventListener('click', () => confirmBox('Load solution', 'Replace your program' + (ex.solScene ? ' and scene' : '') + ' with the model solution' + (manual() ? ' and create any missing tags' : '') + '? (You can Undo.) The exercise will count as "assisted" when you pass it.', () => {
        mutate(() => {
          for (const n of Object.keys(ex.solution)) {
            prog.routines[n] = LL.parseRoutine(ex.solution[n]);
            if (!prog.order.includes(n)) prog.order.push(n);
          }
          ensureRungs(); sel = null;
          if (ex.hmiSolution) { prog.hmi = HM.clone(ex.hmiSolution); hmiScreen = 'Main'; hmiSel = null; }
          if (ex.solScene && prog.scene) { replaceScene(ex.solScene); FB.sync(ex, prog.scene); rebuildDefs(); }
          if (manual()) for (const rq of reqDefs) {
            if (prog.userTags.find((t) => t.name === rq.name)) continue;
            const t = { name: rq.name, type: rq.type, desc: rq.desc };
            if (isPhys(rq.alias)) t.alias = rq.alias;
            prog.userTags.push(t);
          }
        });
        S.progress[ex.id] = Object.assign({}, S.progress[ex.id], { usedSolution: true });
        if (ex.solScene && prog.scene) { sceneChanged(); renderLadder(); }
        renderTabs();
      }));
      sb.append(lb);
    } else {
      const sbt = h('button', { type: 'button', class: 'b' }, 'Show Solution');
      sbt.addEventListener('click', () => confirmBox('Show solution', 'Have a real go first - the hints help a lot. Show the model solution anyway?', () => { S.solShown[ex.id] = true; renderBrief(); saveSoon(); }));
      sb.append(sbt, h('span', { style: 'color:#666;margin-left:6px' }, 'Any working program passes.'));
    }
    if (ex.kind !== 'diagnose' && !ex.sandbox) box.append(sb);
    const idx = EXR.list.indexOf(ex);
    const back = h('button', { type: 'button', class: 'b', disabled: idx <= 0 ? true : null }, '\u25c4 Back');
    back.addEventListener('click', () => gotoIdx(idx - 1));
    const next = h('button', { type: 'button', class: 'b', disabled: idx >= EXR.list.length - 1 ? true : null }, 'Next \u25ba');
    next.addEventListener('click', () => gotoIdx(idx + 1));
    const sub = h('button', { type: 'button', class: 'b pri' }, ex.kind === 'diagnose' ? 'Submit Diagnosis' : 'Submit to Grader');
    sub.addEventListener('click', submit);
    box.append(h('div', { class: 'navrow' }, back, ex.sandbox ? null : sub, next));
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
    $('bottomPane').classList.toggle('wide', !isLad());
    tl.innerHTML = ''; tr.innerHTML = '';
    const nerr = errs.length;
    const ltabs = isLad() ? [['io', 'I/O Simulator'], ['watch', 'Watch'], ['errors', 'Errors' + (nerr ? ' (' + nerr + ')' : '')]]
      : [].concat(ex.plant ? [['machine', 'Machine View']] : [], [['io', 'I/O Simulator'], ['modules', 'I/O Modules'], ['trend', 'Trend'], ['watch', 'Watch'], ['errors', 'Errors' + (nerr ? ' (' + nerr + ')' : '')]]);
    if (!ltabs.find((x) => x[0] === bTabL)) bTabL = ltabs[0][0];
    ltabs.forEach(([k, l]) => {
      const t = h('span', { class: 'tab' + (bTabL === k ? ' on' : '') }, l);
      t.addEventListener('click', () => { bTabL = k; renderBottom(); });
      tl.append(t);
    });
    if (ex.sandbox && bTabR === 'grader') bTabR = 'search';
    (ex.sandbox ? [['search', 'Search Results']] : [['grader', 'Grader Results'], ['search', 'Search Results']]).forEach(([k, l]) => {
      const t = h('span', { class: 'tab' + (bTabR === k ? ' on' : '') }, l);
      t.addEventListener('click', () => { bTabR = k; renderBottom(); });
      tr.append(t);
    });
    const bl = $('bBodyL');
    bl.innerHTML = '';
    plantView = null; modLeds = []; trendCv = null; machDevs = [];
    if (bTabL !== 'machine' || isLad()) machineBig = false;
    if (bTabL === 'io') bl.append(renderIO());
    else if (bTabL === 'machine') bl.append(renderMachine());
    else if (bTabL === 'modules') bl.append(renderModules());
    else if (bTabL === 'trend') bl.append(renderTrend());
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
  function pushInput(d) { if (env) env.setField(d.name, inVal(d)); else if (running && sim) sim.set(d.name, inVal(d)); }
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
    ins.forEach((d) => di.append(env && env.isPlantIn(d.name) ? machineDev(d) : inputDev(d)));
    outs.forEach((d) => dout.append(outputDev(d)));
    if (!ins.length) di.append(h('span', { style: 'color:#777' }, '(none)'));
    if (!outs.length) dout.append(h('span', { style: 'color:#777' }, '(none)'));
    gi.append(di); go.append(dout);
    box.append(gi, go);
    wrap.append(box);
    wrap.append(h('div', { class: 'iohint' }, (env && env.plant ? 'Sensors marked MACHINE are operated by the machine. ' : '') + (running ? 'Controller in Run mode: operate the inputs. Ctrl+click a push button to latch it pressed.' : 'Go Online (F5) to run your program, then operate the inputs here.')));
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
    const val = (d) => (d.unmapped ? 0 : env && running && d.io === 'out' ? (env.dev[d.name] || 0) : running && sim ? sim.get(d.name) : (d.io === 'in' ? inVal(d) : 0));
    updateModeLive();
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
    if (prog.scene && !running) { const pr = FB.problems(prog.scene); if (pr.length) flash('Scene check: ' + pr[0] + (pr.length > 1 ? ' (+' + (pr.length - 1) + ' more)' : '')); }
    if (!sim || fresh || !running) {
      sim = new LL.Sim(prog.routines, defs);
      for (const d of defs) if (d.io === 'in') sim.set(d.name, inVal(d));
      if (!isLad()) {
        env = makeEnv();
        for (const d of defs) if (d.io === 'in' && !env.isPlantIn(d.name)) env.setField(d.name, inVal(d));
        trendBuf = []; trendTick = 0;
      }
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
    while (acc >= DT && n < 40) {
      if (env) env.pre(sim, DT);
      sim.scan(DT);
      if (env) { env.post(sim, DT); if (++trendTick % 5 === 0) trendSample(); }
      acc -= DT; n++; if (sim.fault) break;
    }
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
    if (ex.kind === 'diagnose' && tsPick[ex.id] === undefined) { msgBox('Diagnosis', 'Choose your diagnosis in the Exercise Brief first (the "Your Diagnosis" box), then submit it.'); return; }
    if (ex.sandbox) { msgBox('Sandbox', 'This is a sandbox floor: there is no grader. Go Online (F5) and watch your factory in the Machine View.'); return; }
    const ti = tagIssues();
    if (prog.scene) FB.problems(prog.scene).forEach((m) => ti.push({ msg: 'Scene: ' + m }));
    let res;
    if (ex.kind === 'diagnose') {
      const ok = tsPick[ex.id] === ex.question.answer;
      res = { verifyErrors: [], results: [{ name: 'Diagnosis: ' + ex.question.options[tsPick[ex.id]], pass: ok, msg: ok ? '' : 'That is not the cause. Look at the evidence again: compare the field device, the module LED and the tag value.' }] };
      if (ok) S.progress[ex.id] = Object.assign({}, S.progress[ex.id], { answered: true });
    } else if (ti.length) res = { verifyErrors: ti, results: [] };
    else if (isLad()) res = LL.runTests(prog.routines, ex, prog.userTags, DT);
    else res = LL.runTests(prog.routines, ex, prog.userTags, DT, { env: (d) => ENV.make(ex, d, { hmiCmd: (c, a, ctx) => HM.cmd(prog.hmi || HM.newDoc(), c, a, ctx) }) });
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
        h('p', null, ex.kind === 'diagnose' ? 'Correct diagnosis.' : 'All ' + res.results.length + ' tests passed' + (p.assisted ? ' (assisted - you viewed the solution).' : '.')),
        ex.kind === 'diagnose' ? h('p', { style: 'color:#333' }, ex.question.explain) : null,
        h('p', null, 'Level ' + ex.level + ': ' + lvDone.done + ' / ' + lvDone.total + ' complete.' + (nxt && nxt.level !== ex.level && !levelUnlocked(nxt.level) ? ' Pass ' + Math.ceil(lvDone.total * 0.8) + ' to unlock the next level.' : '')));
      dialog({ title: 'Grader', body, buttons: nxt ? [{ label: 'Next Exercise \u25ba', pri: true, act: () => gotoIdx(idx + 1) }, { label: 'Stay Here' }] : [{ label: 'OK', pri: true }] });
    } else {
      saveSoon();
      renderBottom(); renderBrief();
      flash(res.verifyErrors.length ? 'Grader: verify errors.' : 'Grader: ' + res.results.filter((r) => r.pass).length + ' / ' + res.results.length + ' tests passed.');
    }
  }

  // =====================================================================
  // ---------- Trainer modes: Virtual Machines / Troubleshooting / HMI ----------
  // =====================================================================
  let machDevs = [];
  let machineBig = false;
  function makeEnv() {
    if (env && env.plant && env.plant._v3) { env.plant._v3.dispose(); env.plant._v3 = null; }
    const e = ENV.make(ex, defs, {});
    e.forces = forces; e.forcesOn = forcesOn;
    return e;
  }
  function startId() {
    const id = isLad() ? S.cur : (S.curBy || {})[mode()];
    return byId[id] && EXR.list.includes(byId[id]) ? id : EXR.list[0].id;
  }
  function applySplitForMode() {
    if (window.LLApp_applySplit) window.LLApp_applySplit(isLad() ? ((S.ui && S.ui.bottomH) || 216) : ((S.ui && S.ui.bottomH2) || 340));
  }
  const MODE_INTRO = {
    ladder: ['Ladder Logic', 'The original LadderLab course: 300 exercises in 12 levels. Inputs are operated by hand in the I/O Simulator. Your progress here is kept separately from the other modes.'],
    vm: ['Virtual Machines', 'The Ladder Logic exercises again, but now your program runs a machine: a conveyor, a tank, pneumatic cylinders, a door, traffic lights, an oven and an elevator. The machine operates its own sensors - photo-eyes see boxes, level switches see liquid, limit switches see the door - so your logic has to cope with real timing. Watch it in the Machine View tab (bottom pane) and use the machine buttons to add boxes, cause jams and so on. The grader runs your program against the same machine model. Each brief says which Ladder exercise it is based on.'],
    ts: ['Troubleshooting', 'Working systems with a hidden fault. Decide whether the problem is in the field (sensor, wiring, output device) or in the program. Your tools: the I/O Modules tab (module LEDs show what reaches the terminals), Watch, Trend (signal history) and I/O forces (right-click a module point). Diagnose exercises: choose the cause in the brief and Submit Diagnosis. Fix exercises: find the program bug, correct it and submit to the grader.'],
    factory: ['Factory Builder', 'Build your own conveyor lines on a factory floor and program them in ladder. The Scene tab (next to the routine tabs) is the builder: place conveyors, box emitters, photo-eyes and other sensors, pushers, stoppers, bins and stack lights, and add buttons and lamps to the operator panel. Every tag you name on a device becomes a controller I/O tag. Go Online to run it - the Machine View shows your factory in 3D. It is a free sandbox with no grader: start from an empty floor, a small example line or a sorting yard - each floor keeps its own scene and program.'],
    robot: ['Robot Programming', 'Program a 6-axis industrial robot arm in a 3D cell: jog it with the teach pendant, teach points, write motion and gripper programs, use I/O, registers, loops, palletizing, user and tool frames, and talk to a PLC and machines. Every exercise can be done in a FANUC-style teach pendant language (TP) or a KUKA-style KRL (Language box). The arm is a generic robot - its dimensions, axis zero positions and limits are not those of a real model - and the languages are simplified teaching subsets, not the makers\' software.'],
    hmi: ['HMI Programming', 'Build operator screens (PanelView style) for PLC programs. The HMI display tabs (\u25a3 Main) sit next to the routine tabs; while a display is open the toolbar palette shows HMI objects. Offline you design the display: drag objects, double-click for properties. Online the display runs: press your buttons, type into entries and watch the indicators. The grader presses your HMI buttons and checks what your indicators show.'],
  };
  function showModeIntro(m) {
    const [t, txt] = MODE_INTRO[m];
    msgBox(t + ' mode', h('div', { style: 'max-width:520px;line-height:1.5' }, h('p', null, txt), h('p', { style: 'color:#555' }, 'Switch modes with the Mode menu or the Mode box on the toolbar. Each mode remembers its own exercise and progress.')));
  }
  function showModesHelp() {
    msgBox('Trainer Modes', h('div', { style: 'max-width:560px;line-height:1.45' }, MODES.map(([k]) => h('p', null, h('b', null, MODE_INTRO[k][0] + (k === 'factory' ? ' (sandbox): ' : ' (' + cntOf(k) + ' exercises): ')), MODE_INTRO[k][1]))));
  }
  function robotCtx() {
    return { state: () => S, h, saveSoon, saveNow, msgBox, dialog, confirmBox, flash, setMode, renderMenubar, modes: () => MODES.map(([k, l]) => [k, l]) };
  }
  function enterRobot() {
    if (!RUI()) { msgBox('Robot Programming', 'The robot mode files are missing.'); return; }
    if (running) goOffline();
    storeProgram();
    closeMenus();
    S.robotOn = true;
    RUI().enter(robotCtx());
    renderMenubar();
    saveSoon();
    S.seenModes = S.seenModes || {};
    if (!S.seenModes.robot) { S.seenModes.robot = true; showModeIntro('robot'); }
  }
  function leaveRobot() {
    if (RUI() && RUI().active) RUI().leave();
    S.robotOn = false;
  }
  function setMode(m) {
    if (m === 'robot') { if (!S.robotOn || !RUI().active) enterRobot(); return; }
    if (S.robotOn) {
      leaveRobot();
      saveSoon();
      if (m === mode()) { renderAll(); applySplitForMode(); flash('Mode: ' + modeName(m)); return; }
    }
    if (!REG[m] || m === mode()) { updateStatus(); return; }
    if (running) goOffline();
    storeProgram();
    S.mode = m; EXR = REG[m];
    openLevels.clear();
    bTabL = 'io';
    ex = null; prog = null;
    loadExercise(startId());
    applySplitForMode();
    if (centerTab === 'hmi') fitHmi();
    saveSoon();
    flash('Mode: ' + modeName(m));
    S.seenModes = S.seenModes || {};
    if (m !== 'ladder' && !S.seenModes[m]) { S.seenModes[m] = true; showModeIntro(m); }
  }

  // ---------- brief extras ----------
  function briefModeExtras(box) {
    const m = mode();
    if (m === 'ladder') return;
    if (ex.based && byId[ex.based]) {
      const b = byId[ex.based];
      box.append(h('div', { class: 'based' }, '\u21b3 Based on Ladder exercise ' + b.id + ' - ' + b.title));
    }
    if (ex.plant && env && env.plant) {
      const ms = Array.from(env.plantTags);
      box.append(h('div', { class: 'concept' }, h('b', null, 'Machine: '), ms.length ? 'see the Machine View tab. The machine operates ' + ms.join(', ') + ' - you cannot click those; use the machine buttons (add box, jam, ...) to test your program.' : 'see the Machine View tab. Your outputs drive the machine; the operator devices are in the Operator Panel.'));
    }
    if (prog && prog.scene) {
      const sb = h('a', { href: '#', style: 'margin-left:4px' }, 'Open the Scene tab');
      sb.addEventListener('click', (e) => { e.preventDefault(); openScene(); });
      const lockd = ex.scene.objs.filter((o) => o.lock).length;
      box.append(h('div', { class: 'concept' }, h('b', null, 'Scene: '), prog.scene.objs.length + ' object(s)' + (lockd ? ', ' + lockd + ' locked (part of the exercise)' : '') + '. The I/O tags below come from the scene and change when you add or rename devices.', sb));
    }
    if (m === 'ts') box.append(h('div', { class: 'concept' }, h('b', null, 'Tools: '), 'I/O Modules tab (LEDs show what reaches the module terminals), Watch, Trend, and forces (right-click a module point). ', ex.kind === 'diagnose' ? h('b', null, 'The program is correct - find the fault in the field.') : h('b', null, 'The wiring is fine - the program has a bug. Fix it, test it, then Submit.')));
    if (ex.kind === 'diagnose') {
      const q = ex.question, p = S.progress[ex.id] || {};
      if (p.passed && tsPick[ex.id] === undefined) tsPick[ex.id] = q.answer;
      const fs = h('fieldset', { class: 'gb diag' }, h('legend', null, 'Your Diagnosis'), h('div', { style: 'margin-bottom:4px' }, h('b', null, q.q)));
      q.options.forEach((opt, i) => {
        const rb = h('input', { type: 'radio', name: 'diag' });
        rb.checked = tsPick[ex.id] === i;
        rb.addEventListener('change', () => { tsPick[ex.id] = i; });
        fs.append(h('label', { class: 'dopt' }, rb, h('span', null, opt)));
      });
      const sb = h('button', { type: 'button', class: 'b pri', style: 'margin-top:4px' }, 'Submit Diagnosis');
      sb.addEventListener('click', submit);
      fs.append(sb);
      if (p.passed) fs.append(h('div', { class: 'explain' }, h('b', null, 'Explanation: '), q.explain));
      box.append(fs);
    }
    if (ex.req) {
      const ul = h('ul', { class: 'req' });
      ex.req.forEach((x) => ul.append(h('li', null, x)));
      box.append(h('fieldset', { class: 'gb' }, h('legend', null, 'HMI Requirements'), ul, h('div', { style: 'color:#555' }, 'Build the display on the HMI tabs above the editor (\u25a3 Main). The grader presses your HMI buttons and reads your indicators.')));
    }
  }

  // ---------- factory scene ----------
  function sceneChanged() {
    FB.sync(ex, prog.scene);
    rebuildDefs();
    env = makeEnv();
    edits = true;
    renderBottom(); renderBrief(); renderOrg(); updateStatus();
    saveSoon();
  }
  function replaceScene(src) {
    const v = FB.clone(src);
    for (const k of Object.keys(prog.scene)) delete prog.scene[k];
    Object.assign(prog.scene, v);
  }
  function sceneDiff(a, b) {
    const ids = new Set(a.objs.map((o) => o.id));
    const add = b.objs.filter((o) => !ids.has(o.id));
    if (!add.length) return 'no changes';
    const DIRN = ['east', 'south', 'west', 'north'];
    return 'add ' + add.map((o) => {
      if (o.t === 'eye') return 'a ' + FB.EYE_KINDS[o.kind || 'any'].toLowerCase() + ' ' + o.tag + ' at (' + o.x + ', ' + o.y + ')';
      if (o.t === 'push') return 'a pusher ' + o.tag + ' at (' + o.x + ', ' + o.y + ') pushing ' + DIRN[o.dir] + (o.outTag ? ' with limits ' + o.outTag + ' / ' + o.inTag : '');
      return 'a ' + FB.TYPES[o.t].label.toLowerCase() + ' at (' + o.x + ', ' + o.y + ')';
    }).join('; ') + '.';
  }
  function renderScene() {
    const el = FB.editor({
      scene: prog.scene, h, sandbox: !!ex.sandbox,
      readOnly: () => running,
      onChange: sceneChanged,
      flash,
      resetScene: () => confirmBox(ex.sandbox ? 'Reset scene' : 'Reset scene', ex.sandbox && !ex.scene.objs.length ? 'Remove everything from the floor?' : 'Go back to the starting scene of this exercise? Your changes to the scene are lost (the program is kept).', () => { replaceScene(ex.scene); FB.tool = 'select'; sceneChanged(); renderLadder(); }),
    });
    if (running && env && env.plant) FB.live(env.plant.st, env.io); else FB.clearLive();
    return h('div', { class: 'fb-wrap' }, el);
  }
  function renderScenePalette(tabs, body) {
    tabs.append(h('span', { class: 'tab on' }, 'Scene Objects'));
    body.innerHTML = '';
    FB.ORDER.forEach((k) => {
      const t = FB.TYPES[k];
      const b = h('button', { type: 'button', class: 'ib struct' + (FB.tool === k ? ' on' : ''), title: t.tip + ' Then click the floor to place it.', disabled: running ? true : null }, t.short);
      b.addEventListener('click', () => { FB.setTool(k); renderPalette(); });
      body.append(b);
    });
    body.append(h('span', { class: 'tb-sep' }));
    const rb = h('button', { type: 'button', class: 'ib struct', title: 'Back to the ladder routine' }, '\u2261 MainRoutine');
    rb.addEventListener('click', () => openRoutine('MainRoutine'));
    body.append(rb);
  }

  // ---------- machine view ----------
  function machineDev(d) {
    const w = h('div', { class: 'sensor mach', title: 'Operated by the machine' }, h('span', { class: 'sl' }), d.kind === 'ain' ? '0' : 'OFF');
    d._mw = w;
    machDevs.push(d);
    return devWrap(d, h('div', { style: 'display:flex;flex-direction:column;align-items:center;gap:1px' }, w, h('div', { class: 'mtag' }, 'MACHINE')));
  }
  function renderMachine() {
    if (!env || !env.plant) return h('div', { class: 'msg' }, 'This exercise has no machine.');
    const pl = env.plant;
    const P3 = window.LLPlants3D;
    const can3d = !!(P3 && P3.hasPlant(pl) && P3.supported());
    const want3d = can3d && S.view3d !== false;
    let viewEl;
    if (want3d && !window.THREE) {
      viewEl = h('div', { class: 'plant3d loading' }, 'Loading 3D view...');
      P3.load((ok) => { if (!ok) { S.view3d = false; flash('3D view could not be loaded - showing 2D.'); } if (bTabL === 'machine') renderBottom(); });
    } else if (want3d) {
      if (!pl._v3) { pl._v3 = P3.view(pl); pl._v3.setLabels(S.view3dLabels !== false); }
      plantView = pl._v3;
      plantView.update(pl.st, env.io);
      plantView.activate();
      viewEl = plantView.el;
    } else {
      plantView = pl.T.view(pl.c, pl.labels);
      plantView.update(pl.st, env.io);
      viewEl = plantView.el;
    }
    const acts = h('div', { class: 'macts' });
    const tools = h('span', { class: 'mtools' });
    if (can3d) {
      const t3 = h('button', { type: 'button', class: 'b', title: 'Switch between the 3D and the 2D machine view' }, want3d ? '2D view' : '3D view');
      t3.addEventListener('click', () => { S.view3d = !want3d; saveSoon(); renderBottom(); });
      tools.append(t3);
      if (want3d && window.THREE) {
        const rv = h('button', { type: 'button', class: 'b', title: 'Reset the camera (or double-click the view)' }, 'Reset view');
        rv.addEventListener('click', () => plantView.resetView());
        const lb = h('input', { type: 'checkbox' });
        lb.checked = S.view3dLabels !== false;
        lb.addEventListener('change', () => { S.view3dLabels = lb.checked; plantView.setLabels(lb.checked); saveSoon(); });
        tools.append(rv, h('label', { class: 'mchk' }, lb, 'Labels'));
      }
    }
    const big = h('button', { type: 'button', class: 'b', title: machineBig ? 'Back to the bottom pane (Esc)' : 'Show the machine in a large window' }, machineBig ? 'Restore' : 'Enlarge');
    big.addEventListener('click', () => { machineBig = !machineBig; renderBottom(); });
    tools.append(big);
    pl.T.actions.filter((a) => !a.show || a.show(pl.c)).forEach((a) => {
      const b = h('button', { type: 'button', class: 'b', disabled: running ? null : true }, a.label);
      b.addEventListener('click', () => { if (env && running) { env.act(a.id); updateLiveBottom(); } });
      acts.append(b);
    });
    if (!running) acts.append(h('span', { style: 'color:#666' }, 'Go Online (F5) to start the machine.'));
    acts.append(tools);
    const mapped = new Set(Object.values(pl.map));
    outDevs = [];
    const dv = h('div', { class: 'devs' });
    defs.filter((d) => d.io === 'in' && !env.isPlantIn(d.name)).forEach((d) => dv.append(inputDev(d)));
    defs.filter((d) => d.io === 'out' && !mapped.has(d.name)).forEach((d) => dv.append(outputDev(d)));
    if (!dv.childNodes.length) dv.append(h('span', { style: 'color:#777' }, '(no panel devices)'));
    return h('div', { class: 'machine' + (machineBig ? ' big' : '') }, h('div', { class: 'mview' }, viewEl, acts), h('fieldset', { class: 'iogrp opanel' }, h('legend', null, 'Operator Panel'), dv));
  }

  // ---------- I/O modules + forces ----------
  function renderModules() {
    const wrap = h('div', { class: 'mods' });
    const N = (n, f) => Array.from({ length: n }, (_, i) => f(i));
    const mod = (slot, cat, title, pts, dir, analog) => {
      const card = h('div', { class: 'mod' + (analog ? ' an' : '') }, h('div', { class: 'mh' }, 'Slot ' + slot + ' ' + cat), h('div', { class: 'msub' }, title));
      pts.forEach((a, i) => {
        const d = defs.find((x) => x.alias === a);
        const led = h('span', { class: 'mled' });
        const row = h('div', { class: 'mpt' + (d ? '' : ' unused') }, h('span', { class: 'mn' }, String(i)), led, h('span', { class: 'mt' }, d ? d.name : ''), h('span', { class: 'mf' }));
        if (d) {
          modLeds.push({ row, led, d, dir, analog });
          row.title = a + ' = ' + d.name + (d.desc ? ' (' + d.desc + ')' : '') + '\nRight-click to force';
          row.addEventListener('contextmenu', (ev) => { ev.preventDefault(); forceMenu(ev, d, analog); });
        }
        card.append(row);
      });
      return card;
    };
    wrap.append(mod(1, '1756-IB16', '16 pt 24V DC input', N(16, (i) => 'Local:1:I.Data.' + i), 'in'),
      mod(2, '1756-OB16E', '16 pt 24V DC output', N(16, (i) => 'Local:2:O.Data.' + i), 'out'));
    if (defs.some((d) => /^Local:3/.test(d.alias))) wrap.append(mod(3, '1756-IF8', '8 ch analog input (raw)', N(8, (i) => 'Local:3:I.Ch' + i + 'Data'), 'in', true));
    if (defs.some((d) => /^Local:4/.test(d.alias))) wrap.append(mod(4, '1756-OF8', '8 ch analog output', N(8, (i) => 'Local:4:O.Ch' + i + 'Data'), 'out', true));
    return h('div', null, h('div', { class: 'iohint' }, 'Input LEDs show the field wiring at the terminal; output LEDs show what the module drives. Right-click a point to force it (yellow F). ' + (running ? '' : 'Go Online to see live I/O.')), wrap);
  }
  function setForce(n, v) {
    if (v === undefined) delete forces[n]; else forces[n] = v;
    if (env) { env.forces = forces; env.forcesOn = forcesOn; }
    flash(v === undefined ? 'Force removed from ' + n + '.' : n + ' forced to ' + v + '.');
    updateStatus(); updateLiveBottom();
  }
  function removeAllForces() { for (const k of Object.keys(forces)) delete forces[k]; updateStatus(); updateLiveBottom(); flash('All forces removed.'); }
  function forceMenu(ev, d, analog) {
    const has = forces[d.name] !== undefined;
    const items = analog ? [{ label: 'Force Value...', act: () => forceValue(d) }] : [{ label: 'Force On', act: () => setForce(d.name, 1) }, { label: 'Force Off', act: () => setForce(d.name, 0) }];
    popup(ev, items.concat([{ label: 'Remove Force', act: () => setForce(d.name, undefined), dis: !has }, '-', { label: 'Remove All Forces', act: removeAllForces, dis: !Object.keys(forces).length }]));
  }
  function forceValue(d) {
    const inp = h('input', { type: 'number', step: 'any', style: 'width:120px' });
    inp.value = forces[d.name] !== undefined ? forces[d.name] : 0;
    dialog({ title: 'Force ' + d.name, body: h('div', null, 'Force value for ' + d.name + (d.io === 'in' ? ' (raw counts 0-32767)' : '') + ': ', inp), focus: inp,
      buttons: [{ label: 'Force', pri: true, act: () => { const v = Number(inp.value); if (isNaN(v)) return false; setForce(d.name, v); } }, { label: 'Cancel' }] });
  }

  // ---------- trend ----------
  const TRC = ['#0050D0', '#D00000', '#008000', '#B05000', '#8000A0', '#007080', '#606000', '#D00070'];
  function trendNames() { return defs.filter((d) => d.type !== 'TIMER' && d.type !== 'COUNTER' && trendSel[d.name]).map((d) => d.name); }
  function trendSample() {
    if (trendFreeze || !sim) return;
    const v = {};
    for (const d of defs) if (d.type !== 'TIMER' && d.type !== 'COUNTER') v[d.name] = Number(sim.get(d.name)) || 0;
    trendBuf.push({ t: env ? env.t : 0, v });
    if (trendBuf.length > 600) trendBuf.shift();
  }
  function renderTrend() {
    const list = h('div', { class: 'trlist' });
    defs.filter((d) => d.type !== 'TIMER' && d.type !== 'COUNTER').forEach((d) => {
      const cb = h('input', { type: 'checkbox' });
      cb.checked = !!trendSel[d.name];
      cb.addEventListener('change', () => { if (cb.checked) trendSel[d.name] = true; else delete trendSel[d.name]; renderBottom(); });
      const i = trendNames().indexOf(d.name);
      list.append(h('label', { class: 'trl', title: d.desc }, cb, h('span', { class: 'sw', style: 'background:' + (i >= 0 ? TRC[i % TRC.length] : 'transparent') }), d.name));
    });
    const fr = h('input', { type: 'checkbox' });
    fr.checked = trendFreeze;
    fr.addEventListener('change', () => { trendFreeze = fr.checked; });
    const clr = h('button', { type: 'button', class: 'b' }, 'Clear');
    clr.addEventListener('click', () => { trendBuf = []; drawTrend(); });
    trendCv = h('canvas', { class: 'trcv' });
    const top = h('div', { class: 'trtop' }, h('label', null, fr, ' Freeze'), clr, h('span', { style: 'color:#666' }, 'Last 30 s of the controller tags, sampled every 50 ms. ' + (running ? '' : 'Go Online to record.')));
    setTimeout(drawTrend, 0);
    return h('div', { class: 'trend' }, list, h('div', { class: 'trright' }, top, trendCv));
  }
  function drawTrend() {
    const cv = trendCv;
    if (!cv || !cv.isConnected) return;
    const dpr = window.devicePixelRatio || 1;
    const W = cv.clientWidth, H = cv.clientHeight;
    if (!W || !H) return;
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    const g = cv.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
    const names = trendNames();
    const LX = 96, span = 30000;
    const tNow = trendBuf.length ? trendBuf[trendBuf.length - 1].t : 0;
    const t0 = Math.max(0, tNow - span);
    const X = (t) => LX + (W - LX - 6) * (t - t0) / span;
    g.strokeStyle = '#E4E4E4'; g.lineWidth = 1; g.font = '10px Tahoma, sans-serif'; g.fillStyle = '#888';
    for (let s = Math.ceil(t0 / 5000) * 5000; s <= tNow; s += 5000) { const x = X(s); g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H - 12); g.stroke(); g.fillText((s / 1000).toFixed(0) + ' s', x - 8, H - 2); }
    if (!names.length) { g.fillStyle = '#777'; g.fillText('Tick tags on the left to plot them.', LX + 10, 20); return; }
    const lane = (H - 14) / names.length;
    names.forEach((n, i) => {
      const y0 = i * lane, col = TRC[i % TRC.length];
      const d = defByName[n];
      const isB = d && d.type === 'BOOL';
      let lo = 0, hi = 1;
      if (!isB) { lo = Infinity; hi = -Infinity; for (const s of trendBuf) { const v = s.v[n]; if (v < lo) lo = v; if (v > hi) hi = v; } if (!isFinite(lo)) { lo = 0; hi = 1; } if (hi - lo < 1e-9) { hi = lo + 1; } }
      const Y = (v) => y0 + lane - 3 - (lane - 8) * (v - lo) / (hi - lo);
      g.strokeStyle = '#EEE'; g.beginPath(); g.moveTo(0, y0 + lane); g.lineTo(W, y0 + lane); g.stroke();
      g.fillStyle = col; g.font = 'bold 10px Tahoma, sans-serif';
      g.fillText(n.length > 15 ? n.slice(0, 14) + '\u2026' : n, 3, y0 + Math.min(lane / 2 + 4, 13));
      const last = trendBuf.length ? trendBuf[trendBuf.length - 1].v[n] : 0;
      g.font = '10px Tahoma, sans-serif'; g.fillStyle = '#444';
      if (lane > 22) g.fillText('= ' + (isB ? last : fmt(last, d ? d.type : 'DINT')) + (isB ? '' : '  [' + +lo.toFixed(1) + '..' + +hi.toFixed(1) + ']'), 3, y0 + Math.min(lane / 2 + 16, 25));
      g.strokeStyle = col; g.lineWidth = 1.5; g.beginPath();
      let first = true, py = 0;
      for (const s of trendBuf) {
        if (s.t < t0) continue;
        const x = X(s.t), y = Y(s.v[n]);
        if (first) { g.moveTo(x, y); first = false; } else { if (isB) g.lineTo(x, py); g.lineTo(x, y); }
        py = y;
      }
      g.stroke();
    });
  }

  // ---------- live updates for the mode panes ----------
  let lastTrendDraw = 0;
  function updateModeLive() {
    if (isLad()) return;
    if (plantView && env && env.plant && plantView.el.isConnected) plantView.update(env.plant.st, env.io);
    if (centerTab === 'scene' && prog && prog.scene && env && env.plant && running) FB.live(env.plant.st, env.io);
    for (const d of machDevs) {
      if (!d._mw || !d._mw.isConnected) continue;
      const v = env ? (env.raw[d.name] !== undefined ? env.raw[d.name] : (env.plantIn[d.name] || 0)) : 0;
      if (d.kind === 'ain') { const t = String(Math.round(v)); if (d._mw.lastChild.textContent !== t) d._mw.lastChild.textContent = t; d._mw.classList.toggle('on', v > 0); }
      else { const on = d.kind === 'sensNC' ? !v : !!v; d._mw.classList.toggle('on', !!v); const t = v ? 'ON' : 'OFF'; if (d._mw.lastChild.textContent !== t) d._mw.lastChild.textContent = t; void on; }
    }
    for (const m of modLeds) {
      if (!m.row.isConnected) continue;
      const v = !running || !env ? 0 : m.dir === 'in' ? env.term[m.d.name] : env.outTerm[m.d.name];
      if (m.analog) { const t = running ? fmt(Number(v) || 0, m.d.type) : ''; if (m.led.textContent !== t) m.led.textContent = t; }
      else m.led.classList.toggle('on', !!v);
      const f = forces[m.d.name];
      const ft = f !== undefined ? 'F' + (m.analog ? '=' + f : '') : '';
      if (m.row.lastChild.textContent !== ft) m.row.lastChild.textContent = ft;
      m.row.classList.toggle('forced', f !== undefined);
    }
    const now = performance.now();
    if (trendCv && running && now - lastTrendDraw > 90) { lastTrendDraw = now; drawTrend(); }
    if (hmiRT && running) hmiRT.update();
  }

  // ---------- HMI designer / runtime ----------
  function hmiObj(id) { for (const sc of prog.hmi.screens) { const o = sc.objs.find((x) => x.id === id); if (o) return o; } return null; }
  function hmiCurScreen() { return prog.hmi.screens.find((x) => x.name === hmiScreen) || prog.hmi.screens[0]; }
  function hmiDescribe(doc) {
    const out = [];
    doc.screens.forEach((sc) => {
      out.push('Display ' + sc.name + ':');
      sc.objs.forEach((o) => {
        const t = HM.T[o.type];
        let s = '  ' + t.short;
        if (o.caption && o.type !== 'msi') s += ' "' + o.caption + '"';
        if (o.tag) s += '  tag ' + o.tag;
        if (o.type === 'goto') s += '  opens ' + o.target;
        if (o.type === 'ne' || o.type === 'bar') s += '  ' + o.min + '..' + o.max;
        if (o.type === 'nd' && (Number(o.decimals) || o.units)) s += '  ' + o.decimals + ' dec ' + (o.units || '');
        if (o.type === 'msi') s += '  ' + o.states;
        if (o.type === 'ind') s += '  on ' + o.onColor + (o.onText ? ' "' + o.onText + '"' : '') + ' / off ' + o.offColor + (o.offText ? ' "' + o.offText + '"' : '');
        if (o.type === 'mpb' || o.type === 'tpb') s += '  ' + o.color;
        if (o.type === 'alm' && o.ackTag) s += '  ack ' + o.ackTag;
        out.push(s);
      });
    });
    return out.join('\n');
  }
  function renderHmiEditor() {
    const doc = prog.hmi;
    if (!doc.screens.find((x) => x.name === hmiScreen)) hmiScreen = doc.screens[0].name;
    const getv = (t) => (running && sim ? Number(sim.get(t)) || 0 : 0);
    const setv = (t, v) => { if (running && sim) sim.set(t, v); };
    hmiRT = HM.render(doc, { h, design: !running, screen: hmiScreen, sel: hmiSel, get: getv, set: setv,
      onSelect: (id) => {
        if (hmiSel === id) return;
        hmiSel = id;
        const once = () => { document.removeEventListener('mouseup', once); setTimeout(renderLadder, 0); };
        document.addEventListener('mouseup', once);
      },
      onChange: (id, patch) => { mutate(() => { Object.assign(hmiObj(id), patch); }); },
      onProps: (id) => hmiProps(id),
      onGoto: (n) => { if (doc.screens.find((x) => x.name === n)) openHmi(n); else flash('Display "' + n + '" does not exist.'); },
      onEntry: (o) => hmiEntry(o),
      onCtx: (ev, id) => popup(ev, [{ label: 'Properties...', act: () => hmiProps(id), dis: running }, { label: 'Duplicate', act: () => hmiDuplicate(id), dis: running }, { label: 'Bring to Front', act: () => hmiFront(id), dis: running }, '-', { label: 'Delete', sc: 'Del', act: () => hmiDelete(id), dis: running }]),
    });
    const head = h('div', { class: 'hmihead' }, h('b', null, (running ? 'Runtime' : 'Design') + ' - display "' + hmiScreen + '"'),
      h('span', null, running ? 'Operate the display like a PanelView terminal. Go Offline to edit it.' : 'Click an HMI object in the toolbar palette to add it. Drag to move, drag the corner to resize, double-click or Enter for properties, Del to delete.'));
    return h('div', { class: 'hmiwrap' }, head, h('div', { class: 'hmifit' }, h('div', { class: 'hmibezel' + (running ? ' rt' : '') }, hmiRT.el, h('div', { class: 'hmibrand' }, 'PanelTrainer 640'))));
  }
  // scale the HMI terminal so the whole display fits in the editor area
  function fitHmi() {
    const wrap = $('ladderWrap'), fit = wrap.querySelector('.hmifit');
    if (!fit) return;
    const bz = fit.firstChild;
    bz.style.transform = '';
    const top = fit.getBoundingClientRect().top - wrap.getBoundingClientRect().top;
    const s = Math.max(0.5, Math.min(1, (wrap.clientHeight - top - 8) / bz.offsetHeight, (wrap.clientWidth - 30) / bz.offsetWidth));
    bz.style.transform = s < 1 ? 'scale(' + s.toFixed(3) + ')' : '';
    fit.style.width = Math.ceil(bz.offsetWidth * s) + 'px';
    fit.style.height = Math.ceil(bz.offsetHeight * s) + 'px';
  }
  window.addEventListener('resize', () => { if (centerTab === 'hmi') fitHmi(); });
  function renderHmiPalette(tabs, body) {
    tabs.append(h('span', { class: 'tab on' }, 'HMI Objects'));
    body.innerHTML = '';
    HM.ORDER.forEach((k) => {
      const t = HM.T[k];
      const b = h('button', { type: 'button', class: 'ib struct', title: t.label + ' - click to add it to display ' + hmiScreen, disabled: running ? true : null }, t.short);
      b.addEventListener('click', () => hmiAdd(k));
      body.append(b);
    });
    body.append(h('span', { class: 'tb-sep' }));
    const nd = h('button', { type: 'button', class: 'ib struct', title: 'Add another display', disabled: running ? true : null }, '+ Display');
    nd.addEventListener('click', () => hmiScreenDialog());
    body.append(nd);
  }
  function hmiAdd(type) {
    if (running) { flash('Go offline to edit the HMI.'); return; }
    let id = null;
    mutate(() => {
      const sc = hmiCurScreen();
      const o = HM.newObj(prog.hmi, type, 0, 0);
      let fx = 20, fy = 30, found = false;
      for (let y = 30; y <= HM.SCREEN_H - o.h && !found; y += 10) for (let x = 20; x <= HM.SCREEN_W - o.w; x += 10) {
        if (!sc.objs.some((p) => x < p.x + p.w + 6 && p.x < x + o.w + 6 && y < p.y + p.h + 6 && p.y < y + o.h + 6)) { fx = x; fy = y; found = true; break; }
      }
      o.x = fx; o.y = fy;
      if (type === 'goto') { const other = prog.hmi.screens.find((x) => x.name !== sc.name); if (other) { o.target = other.name; o.caption = other.name; } }
      sc.objs.push(o);
      hmiSel = id = o.id;
    });
    if (id) setTimeout(() => hmiProps(id), 0);
  }
  function hmiDelete(id) { mutate(() => { prog.hmi.screens.forEach((sc) => { sc.objs = sc.objs.filter((o) => o.id !== id); }); hmiSel = null; }); }
  function hmiDuplicate(id) {
    mutate(() => {
      const o = hmiObj(id); if (!o) return false;
      const sc = prog.hmi.screens.find((x) => x.objs.includes(o));
      const c = HM.clone(o);
      c.id = Math.max(0, ...HM.allObjs(prog.hmi).map((x) => x.o.id)) + 1;
      c.x = Math.min(HM.SCREEN_W - c.w, c.x + 15); c.y = Math.min(HM.SCREEN_H - c.h, c.y + 15);
      sc.objs.push(c); hmiSel = c.id;
    });
  }
  function hmiFront(id) { mutate(() => { const sc = prog.hmi.screens.find((x) => x.objs.some((o) => o.id === id)); const o = sc.objs.find((x) => x.id === id); sc.objs = sc.objs.filter((x) => x !== o).concat([o]); }); }
  function hmiProps(id) {
    if (running) return;
    const o = hmiObj(id);
    if (!o) return;
    const t = HM.T[o.type];
    const fields = {};
    const tb = h('tbody');
    t.props.forEach(([k, label, kind]) => {
      let inp;
      if (kind === 'color') inp = h('select', null, HM.COLOR_KEYS.map((c) => h('option', { value: c }, c)));
      else if (kind === 'screen') inp = h('select', null, prog.hmi.screens.map((x) => h('option', { value: x.name }, x.name)));
      else if (kind === 'states') inp = h('textarea', { rows: 3, style: 'width:300px', spellcheck: 'false' });
      else inp = h('input', { type: kind === 'num' ? 'number' : 'text', step: kind === 'num' ? 'any' : null, style: 'width:220px', spellcheck: 'false', list: kind === 'tag' ? 'tagList' : null });
      inp.value = o[k] === undefined ? '' : o[k];
      inp.addEventListener('keydown', (e) => e.stopPropagation(), false);
      fields[k] = inp;
      tb.append(h('tr', null, h('td', { style: 'padding:2px 8px 2px 0' }, label), h('td', null, inp, kind === 'states' ? h('div', { style: 'color:#666' }, 'value=Text:colour separated by ;  e.g. 0=Stopped:gray;1=Running:green') : null)));
    });
    const err = h('div', { class: 'err' });
    const first = t.props.find(([, , kind]) => kind === 'tag');
    dialog({ title: t.label + ' Properties', width: 480,
      body: h('div', null, h('table', null, tb), h('div', { style: 'color:#666;margin-top:6px' }, 'Position ' + o.x + ', ' + o.y + '   Size ' + o.w + ' x ' + o.h + '   Colours: ' + HM.COLOR_KEYS.join(', ')), err),
      focus: fields[first ? first[0] : t.props[0][0]],
      buttons: [{ label: 'OK', pri: true, act: () => {
        const patch = {};
        for (const [k, label, kind] of t.props) {
          let v = fields[k].value;
          if (kind === 'tag') {
            v = v.trim();
            if (v && !defByName[v.split('.')[0]]) { err.textContent = label + ': tag "' + v + '" does not exist in this controller.'; return false; }
            if (!v && !/optional/.test(label)) { err.textContent = label + ': enter a tag.'; return false; }
          }
          if (kind === 'num') { if (v.trim() === '' || isNaN(Number(v))) { err.textContent = label + ': enter a number.'; return false; } v = Number(v); }
          patch[k] = v;
        }
        mutate(() => { Object.assign(hmiObj(id), patch); });
      } }, { label: 'Cancel' }] });
  }
  function hmiEntry(o) {
    const inp = h('input', { type: 'text', style: 'width:180px;font-size:16px;text-align:right', spellcheck: 'false' });
    inp.value = sim ? String(+Number(sim.get(o.tag)).toFixed(4)) : '0';
    const err = h('div', { class: 'err' });
    const pad = h('div', { class: 'keypad' });
    ['7', '8', '9', '4', '5', '6', '1', '2', '3', '0', '.', '-', '\u232b', 'Clr'].forEach((k) => {
      const b = h('button', { type: 'button', class: 'b' }, k);
      b.addEventListener('click', () => { if (k === '\u232b') inp.value = inp.value.slice(0, -1); else if (k === 'Clr') inp.value = ''; else inp.value += k; inp.focus(); });
      pad.append(b);
    });
    setTimeout(() => inp.select(), 10);
    dialog({ title: 'Numeric Entry - ' + (o.caption || o.tag), body: h('div', null, h('div', { style: 'margin-bottom:4px' }, 'Enter a value from ' + o.min + ' to ' + o.max), inp, pad, err), focus: inp,
      buttons: [{ label: 'Enter', pri: true, act: () => {
        const v = Number(inp.value);
        if (inp.value.trim() === '' || isNaN(v)) { err.textContent = 'Enter a number.'; return false; }
        if (!HM.entryOk(o, v)) { err.textContent = 'Out of range: the value must be ' + o.min + ' to ' + o.max + '.'; return false; }
        const d = defByName[o.tag.split('.')[0]];
        if (running && sim) sim.set(o.tag, d && d.type === 'REAL' && o.tag.indexOf('.') < 0 ? v : Math.round(v));
      } }, { label: 'Cancel' }] });
  }
  function hmiScreenDialog(old) {
    if (running) return;
    const inp = h('input', { type: 'text', style: 'width:200px', spellcheck: 'false' });
    inp.value = old || '';
    const err = h('div', { class: 'err' });
    dialog({ title: old ? 'Rename Display' : 'New Display', body: h('div', null, 'Display name: ', inp, err), focus: inp,
      buttons: [{ label: 'OK', pri: true, act: () => {
        const n = inp.value.trim();
        if (!/^[A-Za-z][A-Za-z0-9_ ]{0,19}$/.test(n)) { err.textContent = 'Use letters, digits, spaces or _ (max 20), starting with a letter.'; return false; }
        if (n !== old && prog.hmi.screens.some((x) => x.name.toLowerCase() === n.toLowerCase())) { err.textContent = 'There is already a display with that name.'; return false; }
        mutate(() => {
          if (old) {
            prog.hmi.screens.find((x) => x.name === old).name = n;
            HM.allObjs(prog.hmi).forEach(({ o }) => { if (o.type === 'goto' && o.target === old) o.target = n; });
          } else prog.hmi.screens.push({ name: n, objs: [] });
          hmiScreen = n; centerTab = 'hmi'; hmiSel = null;
        });
        renderTabs(); renderPalette();
      } }, { label: 'Cancel' }] });
  }
  function hmiDeleteScreen(n) {
    confirmBox('Delete display', 'Delete HMI display "' + n + '" and all its objects? (You can Undo.)', () => {
      mutate(() => { prog.hmi.screens = prog.hmi.screens.filter((x) => x.name !== n); if (hmiScreen === n) hmiScreen = prog.hmi.screens[0].name; });
      renderTabs();
    });
  }

  // ---------- Palette ----------
  function renderPalette() {
    const tabs = $('palTabs');
    tabs.innerHTML = '';
    if (centerTab === 'hmi' && prog && prog.hmi) { renderHmiPalette(tabs, $('palBody')); return; }
    if (centerTab === 'scene' && prog && prog.scene) { renderScenePalette(tabs, $('palBody')); return; }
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
  const MODE_MENU = () => ['Mode', MODES.map(([k, l, d]) => ({ label: l + (k === 'factory' ? '' : ' (' + cntOf(k) + ')') + '  - ' + d, chk: curMode() === k, act: () => setMode(k) })).concat(['-', { label: 'About the Modes...', act: showModesHelp }])];
  const ABOUT = () => ({ label: 'About LadderLab', act: () => msgBox('About LadderLab', 'LadderLab Logix Trainer\n' + MODES.map(([k, l]) => l + ': ' + (k === 'factory' ? 'sandbox with ' + cntOf(k) + ' starting floors' : cntOf(k) + ' exercises in ' + lvlsOf(k) + ' levels')).join('\n') + '\nA Logix-style editor, a simulated controller, virtual machines, an HMI designer, a factory builder and a robot cell.\n3D views use three.js (MIT licence, three.js authors).\nNot affiliated with Rockwell Automation, FANUC or KUKA. Studio 5000 and Logix are trademarks of Rockwell Automation; FANUC and KUKA are trademarks of their owners.') });
  const MENUS = () => (S.robotOn && RUI() && RUI().active ? RUI().menus({
    file: [{ label: 'Back Up Progress to File...', act: backupProgress }, { label: 'Restore Progress from File...', act: restoreProgress }].concat(desktop ? ['-', { label: 'Exit', act: () => { saveNow(); fetch('api/quit', { method: 'POST' }).catch(() => {}); setTimeout(() => window.close(), 200); } }] : []),
    mode: MODE_MENU(),
    help: [ABOUT()],
  }) : [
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
    MODE_MENU(),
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
    ].concat(isLad() ? [] : ['-',
      { label: 'Machine View', act: () => { bTabL = 'machine'; renderBottom(); }, dis: !ex.plant },
      { label: 'I/O Modules', act: () => { bTabL = 'modules'; renderBottom(); } },
      { label: 'Trend', act: () => { bTabL = 'trend'; renderBottom(); } },
      { label: 'HMI Displays', act: () => openHmi(hmiScreen), dis: !prog.hmi },
    ])],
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
    ].concat(isLad() ? [] : ['-',
      { label: 'Forces: Enable All I/O Forces', chk: forcesOn, act: () => { forcesOn = !forcesOn; if (env) env.forcesOn = forcesOn; updateStatus(); renderBottom(); } },
      { label: 'Forces: Remove All', act: removeAllForces, dis: !Object.keys(forces).length },
    ])],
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
      { label: 'Tags Already Created', chk: !S.manualTags, act: () => setManual(false), dis: !isLad() },
      { label: 'Create Tags Myself (Studio 5000 style)', chk: !!S.manualTags, act: () => setManual(true), dis: !isLad() },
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
      ABOUT(),
    ]],
  ]);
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
      mutate(() => { prog.routines = st.routines; prog.order = st.order; prog.userTags = []; curRoutine = 'MainRoutine'; ensureRungs(); sel = null; if (ex.hmiSolution) { prog.hmi = HM.clone(ex.hmiStarter || HM.newDoc()); hmiScreen = 'Main'; hmiSel = null; } });
      renderTabs();
    });
  }
  function resetAll() {
    confirmBox('Reset all progress', 'Erase ALL progress and saved programs for every exercise in every mode? This cannot be undone.', () => {
      S.progress = {}; S.programs = {}; S.hints = {}; S.solShown = {}; S.curBy = {}; S.cur = '1.1'; S.robot = {};
      loadExercise(EXR.list[0].id, { fresh: true });
      if (RUI() && RUI().active) RUI().refresh();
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
          leaveRobot();
          ex = null; prog = null;
          S = Object.assign({ progress: {}, programs: {}, cur: '1.1', unlockAll: false, hints: {}, solShown: {} }, o);
          EXR = REG[mode()];
          openLevels.clear();
          loadExercise(startId());
          applySplitForMode();
          if (S.robotOn) { S.robotOn = false; enterRobot(); } else renderMenubar();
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
      h('p', null, h('b', null, 'More modes: '), 'the Mode menu (or the Mode box on the toolbar) switches between Ladder Logic, Virtual Machines (the exercises again on animated machines), Troubleshooting (find faults with module LEDs, forces and trends), HMI Programming (build operator screens), Factory Builder (build your own conveyor lines and program them) and Robot Programming (program a 6-axis robot arm in FANUC-style TP or KUKA-style KRL). Each mode keeps its own progress.'),
      desktop ? null : h('p', null, h('b', null, 'Saving: '), 'your progress is saved in this browser on this computer. Use File > Back Up Progress to keep a copy or move it to another computer.')));
  }

  // ---------- Status ----------
  function updateStatus() {
    if (S.robotOn && RUI() && RUI().active) return;
    $('stMode').textContent = running ? 'Rem Run' : 'Rem Prog';
    $('stMode').style.color = running ? '#007000' : '#000';
    $('stEdits').textContent = edits ? 'Edits' : 'No Edits';
    const nf = Object.keys(forces).length;
    $('stForces').textContent = nf ? (forcesOn ? 'Forces On' : 'Forces Disabled') : 'No Forces';
    $('stForces').className = nf ? (forcesOn ? 'forces on' : 'forces dis') : 'forces';
    $('modeSel').value = mode();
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
    $('sbRung').textContent = centerTab === 'tags' ? 'Controller Tags' : centerTab === 'hmi' ? 'HMI display ' + hmiScreen + (running ? ' (runtime)' : ' (design)') : (sel ? 'Rung ' + sel.ri + ' of ' + rs.length : rs.length + ' rung(s)') + ' - ' + curRoutine;
    $('btnSubmit').style.display = ex && ex.sandbox ? 'none' : '';
    $('sbProg').textContent = mode() === 'factory' && !S.robotOn ? 'Sandbox' : totalPassed() + ' / ' + EXR.list.length + ' passed';
    $('capTitle').textContent = 'LadderLab Logix Trainer - ' + (isLad() ? '' : modeName() + ' - ') + 'TRAINER_CTRL [' + (centerTab === 'hmi' ? 'HMI ' + hmiScreen : curRoutine) + ' - Ex ' + ex.id + ' ' + ex.title + ']';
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
    if (S.robotOn) return;
    const tag = ev.target.tagName;
    const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
    const k = ev.key;
    if (k === 'F5') { ev.preventDefault(); running ? goOffline() : goOnline(true); return; }
    if (k === 'F8') { ev.preventDefault(); submit(); return; }
    if (k === 'F1') { ev.preventDefault(); showHelp(sel && sel.type === 'elem' && sel.arr[sel.idx].t === 'i' ? sel.arr[sel.idx].op : null); return; }
    if (ev.ctrlKey && (k === 's' || k === 'S')) { ev.preventDefault(); saveNow(); flash('Saved.'); return; }
    if (typing) return;
    if (centerTab === 'scene' && prog && prog.scene) {
      if (FB.key(ev)) return;
      if (!(ev.ctrlKey && (k === 'ArrowRight' || k === 'ArrowLeft'))) return;
    }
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
    if (k === 'Escape' && machineBig) { machineBig = false; renderBottom(); return; }
    if (centerTab === 'hmi') {
      if ((k === 'Delete' || k === 'Backspace') && hmiSel && !running) { ev.preventDefault(); hmiDelete(hmiSel); }
      if (k === 'Enter' && hmiSel && !running) { ev.preventDefault(); hmiProps(hmiSel); }
      if (k === 'Escape') { closeMenus(); hmiSel = null; renderLadder(); }
      return;
    }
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

    sp.addEventListener('mousedown', (ev) => {
      ev.preventDefault();
      const y0 = ev.clientY, h0 = bp.offsetHeight;
      const mv = (e) => apply(h0 - (e.clientY - y0));
      const up = () => { document.removeEventListener('mousemove', mv); document.removeEventListener('mouseup', up); S.ui = Object.assign({}, S.ui, { [isLad() ? 'bottomH' : 'bottomH2']: bp.offsetHeight }); saveSoon(); if (bTabL === 'trend') renderBottom(); if (centerTab === 'hmi') fitHmi(); };
      document.addEventListener('mousemove', mv); document.addEventListener('mouseup', up);
    });
    window.LLApp_applySplit = apply;
  })();

  // periodic save safety
  setInterval(() => { if (dirty) saveNow(); }, 15000);

  // expose for testing
  window.LLApp = { get state() { return S; }, get robot() { return RUI(); }, loadExercise, submit, goOnline, goOffline, setMode, get prog() { return prog; }, get sim() { return sim; }, get env() { return env; }, get ex() { return ex; }, pick: (i) => { tsPick[ex.id] = i; } };
  $('modeSel').innerHTML = '';
  MODES.forEach(([k, l]) => $('modeSel').append(h('option', { value: k }, l)));
  $('modeSel').addEventListener('change', () => setMode($('modeSel').value));

  loadState().then(() => {
    EXR = REG[mode()];
    applySplitForMode();
    loadExercise(startId());
    if (S.robotOn) { S.robotOn = false; enterRobot(); }
    if (!Object.keys(S.progress).length && !S.seenHelp) { S.seenHelp = true; setTimeout(showHowTo, 300); }
  });
})();
