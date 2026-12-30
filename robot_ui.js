/* LadderLab robot programming mode: program editor, teach pendant, I/O, frames and a 3D robot cell.
   Uses LLRobot (robot_core.js), LLRobotEx (robot_ex.js) and the shared 3D kit from plants3d.js.
   The arm and both languages are generic teaching versions, not a copy of any maker's controller. */
(function (G) {
  'use strict';
  const R = G.LLRobot, X = G.LLRobotEx;
  const UI = {};
  let ctx = null, rootEl = null, hidden = [];
  let ex = null, lang = 'fanuc', prog = null, sim = null, code = null;
  let curProg = 'MAIN', tab = 'pendant', view = null, view2d = null;
  let raf = 0, lastT = 0, acc = 0, lastUi = 0;
  let jogHold = null, jogMode = 'joint', jogPct = 10, jogMsg = '', jogMsgT = 0;
  let grade = null, errTimer = 0, openLv = new Set(), selFrame = { k: 'uf', n: 1 }, tp3 = {};
  let showPath = true;
  const E = {};
  const D = Math.PI / 180;
  const h = (...a) => ctx.h(...a);
  const t = (s) => R.txt(lang, s);
  const F = () => lang === 'fanuc';
  const st = () => { const S = ctx.state(); S.robot = S.robot || {}; const r = S.robot; r.lang = r.lang || 'fanuc'; r.cur = r.cur || X.list[0].id; r.progs = r.progs || {}; r.passed = r.passed || {}; r.hints = r.hints || {}; r.sol = r.sol || {}; r.progs.fanuc = r.progs.fanuc || {}; r.progs.kuka = r.progs.kuka || {}; r.passed.fanuc = r.passed.fanuc || {}; r.passed.kuka = r.passed.kuka || {}; return r; };
  const LANGS = [['fanuc', 'FANUC-style TP'], ['kuka', 'KUKA-style KRL']];
  const langName = (l) => LANGS.find((x) => x[0] === (l || lang))[1];
  const AX = () => (F() ? ['J1', 'J2', 'J3', 'J4', 'J5', 'J6'] : ['A1', 'A2', 'A3', 'A4', 'A5', 'A6']);
  const CART = () => (F() ? ['X', 'Y', 'Z', 'W', 'P', 'R'] : ['X', 'Y', 'Z', 'A', 'B', 'C']);
  const CKEY = () => (F() ? ['x', 'y', 'z', 'w', 'p', 'r'] : ['x', 'y', 'z', 'r', 'p', 'w']);
  const COORD = () => (F() ? [['joint', 'JOINT'], ['world', 'WORLD'], ['user', 'USER'], ['tool', 'TOOL']] : [['joint', 'AXES'], ['world', 'WORLD'], ['user', 'BASE'], ['tool', 'TOOL']]);
  const fmt = (v, d) => (Math.abs(v) < 1e-9 ? 0 : v).toFixed(d === undefined ? 1 : d);
  const sigName = (k, n) => (F() ? k + '[' + n + ']' : (k === 'DI' || k === 'RI' ? '$IN[' : '$OUT[') + n + ']');

  // ------------------------------------------------------------------ progress
  function passed(id, l) { const p = st().passed[l || lang][id]; return p && p.passed ? p : null; }
  function passedAny(id) { return passed(id, 'fanuc') || passed(id, 'kuka'); }
  function totalPassed() { return X.list.filter((e) => passed(e.id)).length; }
  function levelUnlocked(n) {
    if (n === 1 || ctx.state().unlockAll) return true;
    const L = X.levels.find((l) => l.n === n - 1);
    const done = L.ex.filter((e) => passedAny(e.id)).length;
    return done >= Math.ceil(L.ex.length * 0.8) && levelUnlocked(n - 1);
  }
  function getProg(e, l) {
    const P = st().progs[l];
    if (!P[e.id]) P[e.id] = X.makeProg(e, l);
    return P[e.id];
  }

  // ------------------------------------------------------------------ enter / leave
  UI.active = false;
  UI.enter = function (c) {
    ctx = c;
    if (UI.active) return;
    UI.active = true;
    const app = document.getElementById('app');
    hidden = [app.querySelector(':scope > .toolbar'), app.querySelector(':scope > .main')];
    hidden.forEach((x) => { x.style.display = 'none'; });
    rootEl = h('div', { class: 'rb-root' });
    app.insertBefore(rootEl, app.querySelector(':scope > .statusbar'));
    lang = st().lang;
    buildLayout();
    document.addEventListener('keydown', onKey);
    loadEx(X.byId[st().cur] ? st().cur : X.list[0].id);
    lastT = performance.now();
    raf = requestAnimationFrame(loop);
  };
  UI.leave = function () {
    if (!UI.active) return;
    UI.active = false;
    cancelAnimationFrame(raf);
    document.removeEventListener('keydown', onKey);
    if (view) { view.dispose(); view = null; }
    view2d = null;
    rootEl.remove(); rootEl = null;
    hidden.forEach((x) => { x.style.display = ''; });
    jogHold = null;
  };
  UI.refresh = function () { if (UI.active) loadEx(st().cur); };

  // ------------------------------------------------------------------ layout
  function btn(label, title, fn, cls) { const b = h('button', { type: 'button', class: 'b' + (cls ? ' ' + cls : ''), title }, label); b.addEventListener('click', fn); return b; }
  function buildLayout() {
    rootEl.innerHTML = '';
    // toolbar
    E.lang = h('select', { title: 'Robot language' }, LANGS.map(([k, l]) => h('option', { value: k }, l)));
    E.lang.value = lang;
    E.lang.addEventListener('change', () => setLang(E.lang.value));
    E.mode = h('select', { title: 'Trainer mode' }, ctx.modes().map(([k, l]) => h('option', { value: k }, l)));
    E.mode.value = 'robot';
    E.mode.addEventListener('change', () => ctx.setMode(E.mode.value));
    E.bRun = btn('Run', 'Run the program from the top (F5). Resumes when held.', runBtn, 'go');
    E.bStep = btn('Step', 'Run one line at a time (F6)', stepBtn);
    E.bHold = btn('Hold', 'Pause the program (F7)', () => sim.hold());
    E.bAbort = btn('Abort', 'Stop the program', () => { sim.abort(); flash('Program aborted.'); });
    E.bReset = btn('Reset Alarm', 'Clear the alarm', () => { sim.resetAlarm(); flash('Alarm reset.'); });
    E.ov = h('input', { type: 'range', min: 1, max: 100, value: 100, style: 'width:90px', title: 'Speed override' });
    E.ovL = h('span', { class: 'mono', style: 'width:34px;display:inline-block' }, '100%');
    E.ov.addEventListener('input', () => { sim.override = +E.ov.value; E.ovL.textContent = E.ov.value + '%'; });
    E.t1 = h('select', { title: 'Operating mode. T1 = reduced speed (max 250 mm/s) for testing.' }, h('option', { value: 'auto' }, 'AUTO'), h('option', { value: 't1' }, 'T1 (250 mm/s)'));
    E.t1.addEventListener('change', () => { sim.t1 = E.t1.value === 't1'; });
    E.state = h('span', { class: 'rb-state' }, 'IDLE');
    rootEl.append(h('div', { class: 'toolbar rb-tb' },
      h('div', { class: 'tb-col' },
        h('div', { class: 'tb-row' }, btn('New', 'Reset this exercise to its starting program', resetEx), btn('Save', 'Save progress (Ctrl+S)', () => { ctx.saveNow(); flash('Saved.'); }), h('span', { class: 'tb-sep' }), btn('Check Program', 'Compile and list errors', checkBtn), E.bRun, E.bStep, E.bHold, E.bAbort, E.bReset, btn('Reset Cell', 'Put the parts back and restart the conveyors', () => { if (sim.state === 'run') return; sim.resetCell(); flash('Cell reset.'); }), h('span', { class: 'tb-sep' }), btn('Submit to Grader', 'Run the automatic tests (F8)', submit, 'pri')),
        h('div', { class: 'tb-row' }, h('span', null, 'Mode:'), E.mode, h('span', { style: 'margin-left:6px' }, 'Language:'), E.lang, h('span', { style: 'margin-left:6px' }, 'Override:'), E.ov, E.ovL, E.t1, h('span', { style: 'margin-left:6px' }, 'State:'), E.state))));
    // main
    E.progs = h('div', { class: 'pb tree' });
    E.exTree = h('div', { class: 'pb tree' });
    E.exCount = h('span', { class: 'r' });
    E.progH = h('span', null, 'Programs');
    const colL = h('div', { class: 'col-l' }, h('section', { class: 'panel', style: 'max-height:42%' }, h('div', { class: 'ph' }, E.progH), E.progs), h('section', { class: 'panel', style: 'flex:1' }, h('div', { class: 'ph' }, 'Robot Exercises ', E.exCount), E.exTree));
    // editor
    E.gut = h('div', { class: 'rb-gut' });
    E.hl = h('pre', { class: 'rb-hl', 'aria-hidden': 'true' });
    E.cur = h('div', { class: 'rb-cur' });
    E.ta = h('textarea', { class: 'rb-ta', spellcheck: 'false', wrap: 'off', autocapitalize: 'off', autocomplete: 'off', 'aria-label': 'Robot program' });
    E.ta.addEventListener('input', onEdit);
    E.ta.addEventListener('scroll', syncScroll);
    E.ta.addEventListener('keydown', (e) => { if (e.key === 'Tab') { e.preventDefault(); document.execCommand('insertText', false, '  '); } });
    E.ta.addEventListener('click', updateCursorInfo); E.ta.addEventListener('keyup', updateCursorInfo);
    E.errs = h('div', { class: 'rb-errs' });
    E.edTitle = h('span', null, 'MAIN');
    E.edInfo = h('span', { class: 'r' });
    const editor = h('section', { class: 'panel rb-edp' }, h('div', { class: 'ph' }, E.edTitle, E.edInfo), h('div', { class: 'rb-ed' }, E.gut, h('div', { class: 'rb-area' }, E.hl, E.cur, E.ta)), E.errs);
    E.v3 = h('div', { class: 'rb-3d' });
    const viewP = h('section', { class: 'panel rb-vp' }, h('div', { class: 'ph' }, 'Robot Cell (3D)', h('label', { class: 'r', style: 'font-weight:normal' }, (() => { const c = h('input', { type: 'checkbox', checked: showPath ? true : null }); c.addEventListener('change', () => { showPath = c.checked; }); return c; })(), ' show TCP path')), E.v3);
    E.tabs = h('div', { class: 'tabs' });
    E.tb = h('div', { class: 'tb rb-tbody' });
    const bottom = h('div', { class: 'rb-bottom tpane' }, E.tabs, E.tb);
    const colC = h('div', { class: 'col-c' }, h('div', { class: 'rb-top' }, editor, viewP), bottom);
    E.brief = h('div', { class: 'pb' });
    E.briefId = h('span', { class: 'r' });
    const colR = h('div', { class: 'col-r' }, h('section', { class: 'panel', style: 'flex:1' }, h('div', { class: 'ph' }, 'Exercise Brief', E.briefId), E.brief));
    rootEl.append(h('div', { class: 'main rb-main' }, colL, colC, colR));
  }

  // ------------------------------------------------------------------ exercise loading
  function loadEx(id) {
    if (sim && sim.state === 'run') sim.abort();
    jogHold = null;
    ex = X.byId[id];
    st().cur = id;
    lang = st().lang;
    if (E.lang) E.lang.value = lang;
    prog = getProg(ex, lang);
    curProg = 'MAIN';
    grade = null;
    openLv.add(ex.level);
    newSim();
    renderAll();
    if (E.ta) E.ta.scrollTop = 0;
    ctx.saveSoon();
  }
  function newSim() {
    sim = R.createSim({ ex, lang, prog, live: true });
    sim.override = E.ov ? +E.ov.value : 100;
    sim.t1 = E.t1 ? E.t1.value === 't1' : false;
    recompile();
    if (view) { view.dispose(); view = null; }
    view2d = null;
    E.v3.innerHTML = '';
    const P3 = G.LLPlants3D;
    if (P3 && P3.supported()) {
      E.v3.append(h('div', { class: 'plant3d loading' }, 'Loading 3D view...'));
      const mySim = sim;
      P3.load((ok) => {
        if (!UI.active || mySim !== sim) return;
        E.v3.innerHTML = '';
        if (ok) { view = cellView(sim); E.v3.append(view.el); view.activate(); }
        else { view2d = topView(sim); E.v3.append(view2d.el); }
      });
    } else { view2d = topView(sim); E.v3.append(view2d.el); }
  }
  function setLang(l) {
    if (l === lang) return;
    if (sim.state === 'run' || sim.state === 'pause') sim.abort();
    st().lang = l;
    loadEx(ex.id);
    flash('Language: ' + langName(l) + '. Each language keeps its own programs and progress.');
  }
  function renderAll() { renderPrograms(); renderExTree(); renderEditor(); renderBrief(); renderTabs(); renderBody(); renderMenuState(); updateStatus(); }
  function renderMenuState() { if (ctx.renderMenubar) ctx.renderMenubar(); }

  // ------------------------------------------------------------------ programs panel
  function progText() { return prog.programs[F() ? curProg : 'MAIN'].text; }
  function setProgText(v) { prog.programs[F() ? curProg : 'MAIN'].text = v; }
  function renderPrograms() {
    E.progs.innerHTML = '';
    if (F()) {
      E.progH.textContent = 'Programs (TP)';
      const names = Object.keys(prog.programs).sort((a, b) => (a === 'MAIN' ? -1 : b === 'MAIN' ? 1 : a.localeCompare(b)));
      names.forEach((n) => {
        const np = Object.keys(prog.programs[n].pos || {}).length;
        const row = h('div', { class: 'n' + (n === curProg ? ' sel' : ''), title: 'Open ' + n }, h('span', { class: 'ic' }, '\u25a4'), n + (n === (prog.main || 'MAIN') ? '  (main)' : ''), h('span', { class: 'cnt' }, np + ' P[]'));
        row.addEventListener('click', () => { curProg = n; renderPrograms(); renderEditor(); renderBody(); });
        E.progs.append(row);
      });
      const bar = h('div', { style: 'display:flex;gap:3px;padding:4px 2px' },
        btn('New...', 'Create a new program (for CALL)', newProgDlg),
        btn('Delete', 'Delete the selected program', () => { if (curProg === 'MAIN') { ctx.msgBox('Delete', 'MAIN cannot be deleted.'); return; } ctx.confirmBox('Delete program', 'Delete program ' + curProg + ' and its positions?', () => { delete prog.programs[curProg]; curProg = 'MAIN'; changed(); renderAll(); }); }));
      E.progs.append(bar);
    } else {
      E.progH.textContent = 'MAIN.SRC  (DEFs)';
      const re = /^[ \t]*(?:GLOBAL[ \t]+)?DEF[ \t]+([A-Za-z_]\w*)[ \t]*\(([^)]*)\)/gim;
      const txt = prog.programs.MAIN.text;
      let m;
      while ((m = re.exec(txt))) {
        const line = txt.slice(0, m.index).split('\n').length;
        const row = h('div', { class: 'n', title: 'Go to line ' + line }, h('span', { class: 'ic' }, '\u25a4'), m[1] + '(' + m[2].trim() + ')', h('span', { class: 'cnt' }, 'line ' + line));
        row.addEventListener('click', () => gotoLine(line));
        E.progs.append(row);
      }
      E.progs.append(h('div', { style: 'color:#666;padding:4px 3px;white-space:normal' }, 'All DEFs are in one file. Add a sub-program with DEF NAME() ... END below the END of MAIN. Points are in the data list (Positions tab).'));
    }
  }
  function newProgDlg() {
    const inp = h('input', { type: 'text', value: '', style: 'width:200px;text-transform:uppercase', maxlength: 16 });
    ctx.dialog({ title: 'New Program', body: h('div', null, h('div', null, 'Program name (letters, digits, _):'), inp), focus: inp, buttons: [{ label: 'OK', pri: true, act: () => {
      const n = inp.value.trim().toUpperCase();
      if (!/^[A-Z][A-Z0-9_]{0,15}$/.test(n)) { ctx.msgBox('New Program', 'Use a name that starts with a letter, e.g. PICK.'); return false; }
      if (prog.programs[n]) { ctx.msgBox('New Program', n + ' already exists.'); return false; }
      prog.programs[n] = { text: '! ' + n + '\n', pos: {} }; curProg = n; changed(); renderAll(); return true;
    } }, { label: 'Cancel' }] });
  }

  // ------------------------------------------------------------------ exercise tree
  function renderExTree() {
    E.exTree.innerHTML = '';
    E.exCount.textContent = totalPassed() + '/' + X.list.length + ' (' + (F() ? 'TP' : 'KRL') + ')';
    for (const L of X.levels) {
      const un = levelUnlocked(L.n);
      const done = L.ex.filter((e) => passed(e.id)).length;
      const open = openLv.has(L.n);
      const row = h('div', { class: 'n' + (un ? '' : ' dimmed'), title: L.intro }, h('span', { class: 'tg' }, open ? '\u2212' : '+'), h('span', { class: 'ic' }, un ? '\ud83d\udcc1' : '\ud83d\udd12'), 'Level ' + L.n + ': ' + L.title, h('span', { class: 'cnt' }, done + '/' + L.ex.length));
      row.addEventListener('click', () => { if (open) openLv.delete(L.n); else openLv.add(L.n); renderExTree(); });
      E.exTree.append(row);
      if (!open) continue;
      for (const e of L.ex) {
        const p = passed(e.id);
        const r2 = h('div', { class: 'n' + (e === ex ? ' sel' : '') + (un ? '' : ' dimmed'), style: 'padding-left:22px', title: un ? t(e.scen) : 'Pass 80% of the previous level to unlock' },
          h('span', { class: 'ic ' + (p ? (p.assisted ? 'ast' : 'ok') : 'lock') }, p ? '\u2714' : un ? '\u25cb' : '\ud83d\udd12'), e.id + ' ' + e.title);
        r2.addEventListener('click', () => { if (!un) { flash('Locked: pass 80% of Level ' + (L.n - 1) + ' first (or Exercises > Unlock all levels).'); return; } loadEx(e.id); });
        E.exTree.append(r2);
      }
    }
    const s = E.exTree.querySelector('.n.sel');
    if (s) s.scrollIntoView({ block: 'nearest' });
  }

  // ------------------------------------------------------------------ editor
  const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  const RE_F = /(!.*$|\/\/.*$)|("[^"]*")|\b(J|L|C)(?=\s+(?:P|PR)\[)|\b(IF|THEN|ELSE|ENDIF|JMP|LBL|CALL|WAIT|FOR|TO|DOWNTO|ENDFOR|SELECT|END|PAUSE|ABORT|AND|OR|NOT|ON|OFF|PULSE|Offset|Tool_Offset|UFRAME_NUM|UTOOL_NUM|UFRAME|UTOOL|TIMER|TIMEOUT|MESSAGE|OVERRIDE|UALM|START|STOP|RESET|FINE|CNT\d*|LPOS|JPOS|DIV|MOD|max_speed)\b|\b((?:DI|DO|RI|RO|F|R|PR|P|TIMER)\[[^\]]*\](?:\[[^\]]*\])?)|(\b\d+(?:\.\d+)?(?:%|mm\/sec|sec|deg\/sec|cm\/min)?)/gi;
  const RE_K = /(;.*$)|("[^"]*")|\b(PTP|LIN|CIRC|PTP_REL|LIN_REL)\b|\b(DEF|END|DECL|GLOBAL|INT|REAL|BOOL|CHAR|E6POS|E6AXIS|POS|AXIS|FRAME|IF|THEN|ELSE|ENDIF|FOR|TO|STEP|ENDFOR|WHILE|ENDWHILE|REPEAT|UNTIL|LOOP|ENDLOOP|EXIT|SWITCH|CASE|DEFAULT|ENDSWITCH|WAIT|SEC|HALT|RETURN|TRUE|FALSE|AND|OR|NOT|EXOR|CONT|C_PTP|C_DIS|C_VEL|C_ORI|Vel|PULSE|BAS|PDAT\d*|CPDAT\d*|IN|OUT|B_AND|B_OR)\b|(\$[A-Za-z_]+(?:\[[^\]]*\])?(?:\.[A-Za-z]+)?)|(\b\d+(?:\.\d+)?\b)/gi;
  function hlLine(s) {
    const re = F() ? RE_F : RE_K;
    re.lastIndex = 0;
    let out = '', i = 0, m;
    while ((m = re.exec(s))) {
      if (m[0] === '') { re.lastIndex++; continue; }
      out += esc(s.slice(i, m.index));
      const cls = m[1] ? 'c-cm' : m[2] ? 'c-str' : m[3] ? 'c-mv' : m[4] ? 'c-kw' : m[5] ? 'c-io' : 'c-num';
      out += '<span class="' + cls + '">' + esc(m[0]) + '</span>';
      i = m.index + m[0].length;
    }
    return out + esc(s.slice(i));
  }
  function renderEditor() {
    const v = progText();
    if (E.ta.value !== v) E.ta.value = v;
    E.edTitle.textContent = F() ? curProg + '  (' + langName() + ')' : 'MAIN.SRC  (' + langName() + ')';
    E.ta.readOnly = sim.state === 'run' || sim.state === 'pause';
    E.ta.classList.toggle('ro', E.ta.readOnly);
    paintEditor();
  }
  function paintEditor() {
    const lines = E.ta.value.split('\n');
    E.hl.innerHTML = lines.map(hlLine).join('\n') + '\n';
    const errLines = {};
    for (const e of errors()) if (!F() || e.prog === curProg) (errLines[e.line] = errLines[e.line] || []).push(e.msg);
    E.gut.innerHTML = '';
    const frag = document.createDocumentFragment();
    lines.forEach((_, i) => { const n = i + 1; const er = errLines[n]; frag.append(h('div', { class: er ? 'er' : '', title: er ? er.join('\n') : '' }, er ? '\u2716 ' + n : (F() ? n + ':' : String(n)))); });
    frag.append(h('div', { style: 'height:40px' }));
    E.gut.append(frag);
    syncScroll();
    renderErrs();
  }
  function errors() { return (code && code.errors) || []; }
  function renderErrs() {
    E.errs.innerHTML = '';
    const es = errors();
    if (!es.length) { E.errs.append(h('span', { class: 'okm' }, '\u2714 No errors')); return; }
    es.slice(0, 6).forEach((e) => {
      const r = h('div', { class: 'erm', title: 'Go to line' }, '\u2716 ' + (F() ? e.prog + ' ' : '') + 'line ' + e.line + ': ' + e.msg);
      r.addEventListener('click', () => { if (F() && e.prog && prog.programs[e.prog] && e.prog !== curProg) { curProg = e.prog; renderPrograms(); renderEditor(); } gotoLine(e.line); });
      E.errs.append(r);
    });
    if (es.length > 6) E.errs.append(h('div', null, '... ' + (es.length - 6) + ' more'));
  }
  function syncScroll() {
    E.hl.style.transform = 'translate(' + (-E.ta.scrollLeft) + 'px,' + (-E.ta.scrollTop) + 'px)';
    E.gut.scrollTop = E.ta.scrollTop;
    placeCur();
  }
  const LH = 16, PADT = 4;
  function placeCur() {
    const show = sim && sim.line && (sim.state === 'run' || sim.state === 'pause' || sim.state === 'alarm') && (!F() || sim.prog === curProg);
    if (!show) { E.cur.style.display = 'none'; return; }
    E.cur.style.display = 'block';
    E.cur.style.top = (PADT + (sim.line - 1) * LH - E.ta.scrollTop) + 'px';
    E.cur.className = 'rb-cur' + (sim.state === 'alarm' ? ' al' : sim.state === 'pause' ? ' ps' : '');
  }
  function gotoLine(n) {
    const lines = E.ta.value.split('\n');
    let p = 0;
    for (let i = 0; i < n - 1 && i < lines.length; i++) p += lines[i].length + 1;
    E.ta.focus();
    E.ta.setSelectionRange(p, p + (lines[n - 1] || '').length);
    const top = PADT + (n - 1) * LH;
    if (top < E.ta.scrollTop || top > E.ta.scrollTop + E.ta.clientHeight - 30) E.ta.scrollTop = Math.max(0, top - E.ta.clientHeight / 2);
    updateCursorInfo();
  }
  function cursorLine() { return E.ta.value.slice(0, E.ta.selectionStart).split('\n').length; }
  function lineText(n) { return E.ta.value.split('\n')[n - 1] || ''; }
  function updateCursorInfo() { E.edInfo.textContent = 'Line ' + cursorLine() + ' / ' + E.ta.value.split('\n').length; }
  function onEdit() {
    setProgText(E.ta.value);
    paintEditor();
    updateCursorInfo();
    clearTimeout(errTimer);
    errTimer = setTimeout(() => { recompile(); paintEditor(); if (!F()) renderPrograms(); }, 350);
    changed();
  }
  function recompile() {
    try { code = R.compile(lang, prog); } catch (e) { code = { errors: [{ prog: curProg, line: 1, msg: e.message }], routines: {} }; }
    if (sim.state !== 'run' && sim.state !== 'pause') sim.load(code);
  }
  function insertText(text, atLineEnd) {
    E.ta.focus();
    if (atLineEnd) {
      const v = E.ta.value, p = E.ta.selectionStart;
      let e = v.indexOf('\n', p); if (e < 0) e = v.length;
      E.ta.setSelectionRange(e, e);
      text = '\n' + text;
    }
    if (!document.execCommand('insertText', false, text)) E.ta.setRangeText(text, E.ta.selectionStart, E.ta.selectionEnd, 'end');
    onEdit();
  }
  function changed() { ctx.saveSoon(); }

  // ------------------------------------------------------------------ run control
  function checkBtn() {
    recompile(); paintEditor();
    flash(errors().length ? 'Check: ' + errors().length + ' error(s).' : 'Check: no errors.');
  }
  function canStart() {
    recompile(); paintEditor();
    if (errors().length) { flash('Fix the errors first.'); return false; }
    if (sim.state === 'alarm') { flash('Reset the alarm first.'); return false; }
    return true;
  }
  function runBtn() {
    if (sim.state === 'pause') { sim.resume(false); renderEditor(); return; }
    if (sim.state === 'run') return;
    if (!canStart()) return;
    sim.resetCell();
    sim.load(code);
    if (sim.start(prog.main || 'MAIN')) { flash('Running ' + (F() ? prog.main || 'MAIN' : 'MAIN()') + '.'); if (F()) curProg = prog.main || 'MAIN'; renderPrograms(); renderEditor(); }
  }
  function stepBtn() {
    if (sim.state === 'pause') { sim.resume(true); return; }
    if (sim.state === 'run') { sim.hold(); return; }
    if (!canStart()) return;
    sim.resetCell();
    sim.load(code);
    if (sim.start(prog.main || 'MAIN', { step: true })) { flash('Step mode: press Step for each line.'); if (F()) curProg = prog.main || 'MAIN'; renderPrograms(); renderEditor(); }
  }
  function resetEx() {
    ctx.confirmBox('New', 'Replace your ' + langName() + ' program, points and frames for ' + ex.id + ' with the starting version?', () => {
      st().progs[lang][ex.id] = X.makeProg(ex, lang);
      loadEx(ex.id);
      flash('Exercise reset.');
    });
  }

  // ------------------------------------------------------------------ grading
  function submit() {
    if (sim.state === 'run') { flash('Stop the program before submitting.'); return; }
    let res;
    if (ex.live) res = R.gradeLive(ex, sim);
    else {
      recompile();
      flash('Grading...');
      try { res = R.runGrade(ex, lang, prog); } catch (e) { res = { ok: false, items: [{ ok: false, d: 'Grader', why: e.message }] }; }
    }
    grade = res;
    const P = st().passed[lang];
    const was = P[ex.id];
    if (res.ok) {
      P[ex.id] = { passed: true, assisted: !!(st().sol[lang + ex.id] || (was && was.assisted)), t: Date.now() };
      flash('PASSED ' + ex.id + ' (' + langName() + ')');
    } else { P[ex.id] = Object.assign({}, was || {}, { attempts: ((was && was.attempts) || 0) + 1 }); if (was && was.passed) P[ex.id].passed = true; flash('Not yet - see the Grader results in the brief.'); }
    ctx.saveSoon();
    renderBrief(); renderExTree(); updateStatus();
    const gb = E.brief.querySelector('.rb-grade');
    if (gb) gb.scrollIntoView({ block: 'nearest' });
    if (res.ok) {
      const i = X.list.indexOf(ex), nx = X.list[i + 1];
      ctx.dialog({ title: 'Exercise passed', body: h('div', { style: 'max-width:420px;line-height:1.5' }, h('p', null, h('b', null, ex.id + ' ' + ex.title), ' passed in ' + langName() + '.'), res.time ? h('p', null, 'Program time in the grader: ' + res.time.toFixed(1) + ' s') : null, h('p', { style: 'color:#555' }, 'Try it in the other language too - the same task in ' + langName(F() ? 'kuka' : 'fanuc') + ' (switch with the Language box).')),
        buttons: nx && levelUnlocked(nx.level) ? [{ label: 'Next exercise', pri: true, act: () => loadEx(nx.id) }, { label: 'Stay here' }] : [{ label: 'OK', pri: true }] });
    }
  }

  // ------------------------------------------------------------------ brief
  function renderBrief() {
    const b = E.brief; b.innerHTML = '';
    E.briefId.textContent = 'Ex ' + ex.id;
    const L = X.levels.find((l) => l.n === ex.level);
    const p = st().passed[lang][ex.id] || {};
    const other = passed(ex.id, F() ? 'kuka' : 'fanuc');
    const box = h('div', { class: 'brief' });
    box.append(h('h2', null, ex.id + ' - ' + ex.title));
    box.append(h('div', { class: 'meta' }, h('span', null, 'Level ' + L.n + ': ' + L.title), h('span', { class: 'badge' }, langName()),
      p.passed ? h('span', { class: 'badge ' + (p.assisted ? 'ast' : 'ok') }, p.assisted ? 'Passed (assisted)' : 'Passed') : h('span', { class: 'badge' }, p.attempts ? 'Attempted ' + p.attempts + 'x' : 'Not attempted'),
      other ? h('span', { class: 'badge ok', title: 'Passed in the other language' }, '\u2714 ' + (F() ? 'KRL' : 'TP')) : null));
    box.append(h('fieldset', { class: 'gb' }, h('legend', null, 'Scenario'), h('p', null, t(ex.scen))));
    if (ex.concept) box.append(h('div', { class: 'concept' }, h('b', null, 'Concept: '), t(ex.concept)));
    box.append(h('fieldset', { class: 'gb' }, h('legend', null, 'Your task'), h('ol', { class: 'rb-task' }, (ex.task || []).map((x) => h('li', null, t(x))))));
    if (ex.live) box.append(h('div', { class: 'hint' }, 'This exercise is done by hand with the teach pendant (Pendant tab below the editor). The grader checks the live robot.'));
    // grader
    const gb = h('fieldset', { class: 'gb rb-grade' }, h('legend', null, 'Grader'));
    const items = grade ? grade.items : (ex.tests || []).map((x) => ({ d: typeof x.d === 'function' ? x.d(lang) : x.d, ok: null }));
    const ul = h('div', { class: 'rb-tests' });
    items.forEach((it) => ul.append(h('div', { class: it.ok === null ? '' : it.ok ? 'pass' : 'fail' }, it.ok === null ? '\u25cb ' : it.ok ? '\u2714 ' : '\u2716 ', t(it.d), it.why ? h('div', { class: 'why' }, t(it.why)) : null)));
    gb.append(ul);
    if (grade && grade.time) gb.append(h('div', { style: 'color:#555;margin-top:3px' }, 'Grader run: ' + grade.time.toFixed(1) + ' s simulated'));
    const sb = btn('Submit to Grader', 'Run the automatic tests (F8)', submit, 'pri'); sb.style.marginTop = '4px';
    gb.append(sb);
    box.append(gb);
    // hints
    const nh = st().hints[ex.id] || 0;
    const hb = h('fieldset', { class: 'gb' }, h('legend', null, 'Hints (' + nh + '/' + (ex.hints || []).length + ')'));
    (ex.hints || []).slice(0, nh).forEach((x, i) => hb.append(h('div', { class: 'hint' }, h('b', null, (i + 1) + '. '), t(x))));
    const hbt = btn(nh ? 'Show next hint' : 'Show a hint', '', () => { st().hints[ex.id] = nh + 1; ctx.saveSoon(); renderBrief(); });
    hbt.style.marginTop = '4px'; if (nh >= (ex.hints || []).length) hbt.disabled = true;
    hb.append(hbt);
    box.append(hb);
    // solution
    const sl = h('fieldset', { class: 'gb' }, h('legend', null, 'Solution'));
    const sk = lang + ex.id;
    if (st().sol[sk]) {
      if (ex.live) {
        sl.append(h('div', { class: 'hint' }, 'The robot can show you: it moves straight to the answer (the exercise then counts as assisted).'));
        sl.append(btn('Demonstrate on the robot', '', () => { if (sim.state === 'run') return; ex.solve(sim); flash('Demonstrated. Submit to see the result.'); }));
      } else {
        const sp = X.solutionProg(ex, lang);
        for (const n of Object.keys(sp.programs)) {
          if (F() && Object.keys(sp.programs).length > 1) sl.append(h('div', { style: 'margin-top:4px;font-weight:bold' }, n));
          sl.append(h('div', { class: 'soln' }, sp.programs[n].text));
        }
        if (ex.solFrames) sl.append(h('div', { class: 'hint' }, 'Frames in the solution: ' + Object.entries(ex.solFrames.uf || {}).map(([n, f]) => (F() ? 'UFRAME ' : 'BASE_DATA ') + n + ' = ' + CART().map((c, i) => c + ' ' + fmt(f[CKEY()[i]])).join(', ')).join('; ')));
        if (ex.solPts) sl.append(h('div', { class: 'hint' }, 'The solution also teaches: ' + ex.solPts.map((q) => (F() ? 'P[' + q[0] + ']' : 'P' + q[0]) + ' at (' + q[2].d.slice(0, 3).join(', ') + ')').join(', ')));
        const lb = btn('Load into editor', 'Replace your program with the model solution', () => ctx.confirmBox('Load solution', 'Replace your ' + langName() + ' program, points and frames with the model solution?', () => { st().progs[lang][ex.id] = X.solutionProg(ex, lang); loadEx(ex.id); }));
        lb.style.marginTop = '4px';
        sl.append(lb);
      }
    } else {
      const s = btn('Show solution', 'The exercise will count as "assisted"', () => ctx.confirmBox('Show solution', 'Show the model solution? When you pass this exercise in ' + langName() + ' it will count as "assisted".', () => { st().sol[sk] = true; ctx.saveSoon(); renderBrief(); }));
      sl.append(s);
    }
    box.append(sl);
    const i = X.list.indexOf(ex);
    const prev = btn('\u25c0 Previous', '', () => { if (i > 0) loadEx(X.list[i - 1].id); }); if (i === 0) prev.disabled = true;
    const nx = X.list[i + 1];
    const next = btn('Next \u25b6', '', () => { if (nx && levelUnlocked(nx.level)) loadEx(nx.id); else flash('The next level is locked.'); }); if (!nx) next.disabled = true;
    box.append(h('div', { class: 'navrow' }, prev, next));
    b.append(box);
  }

  // ------------------------------------------------------------------ bottom tabs
  const TABS = () => [['pendant', 'Teach Pendant'], ['pos', 'Positions'], ['io', 'I/O'], ['reg', F() ? 'Registers' : 'Variables'], ['frames', 'Frames'], ['msg', 'Messages']];
  function renderTabs() {
    E.tabs.innerHTML = '';
    TABS().forEach(([k, l]) => { const x = h('div', { class: 'tab' + (tab === k ? ' on' : '') }, l); x.addEventListener('click', () => { tab = k; renderTabs(); renderBody(); }); E.tabs.append(x); });
  }
  function renderBody() {
    E.tb.innerHTML = '';
    E.live = {};
    ({ pendant: pendantTab, pos: posTab, io: ioTab, reg: regTab, frames: framesTab, msg: msgTab })[tab]();
    liveUpdate(true);
  }
  // --- pendant
  function pendantTab() {
    const el = h('div', { class: 'rb-pend' });
    const coords = h('div', { class: 'rb-seg' });
    COORD().forEach(([k, l]) => { const b = h('button', { type: 'button', class: 'b' + (jogMode === k ? ' on' : '') }, l); b.addEventListener('click', () => { jogMode = k; renderBody(); }); coords.append(b); });
    const spd = h('div', { class: 'rb-seg' });
    [1, 10, 50, 100].forEach((p) => { const b = h('button', { type: 'button', class: 'b' + (jogPct === p ? ' on' : '') }, p + '%'); b.addEventListener('click', () => { jogPct = p; renderBody(); }); spd.append(b); });
    const grid = h('div', { class: 'rb-jog' });
    const names = jogMode === 'joint' ? AX() : CART();
    const order = jogMode === 'joint' || F() ? [0, 1, 2, 3, 4, 5] : [0, 1, 2, 5, 4, 3];
    E.live.jv = [];
    names.forEach((n, i) => {
      const ax = order[i];
      const mk = (dir, lbl) => {
        const b = h('button', { type: 'button', class: 'b jb', title: 'Hold to jog ' + n + (dir > 0 ? ' +' : ' -') }, lbl);
        const stop = () => { jogHold = null; b.classList.remove('on'); };
        b.addEventListener('pointerdown', (e) => { e.preventDefault(); b.setPointerCapture(e.pointerId); jogHold = { mode: jogMode, axis: ax, dir }; b.classList.add('on'); });
        b.addEventListener('pointerup', stop); b.addEventListener('pointercancel', stop); b.addEventListener('lostpointercapture', stop);
        return b;
      };
      const v = h('span', { class: 'mono jv' }, '');
      E.live.jv.push(v);
      grid.append(mk(-1, '\u2212'), h('span', { class: 'jn' }, n), v, mk(1, '+'));
    });
    E.live.pmsg = h('div', { class: 'rb-pmsg' });
    E.live.grip = btn('Gripper', 'Open / close the gripper (' + t('{GRIP}') + ')', () => { if (sim.state === 'run') return; sim.setGrip(!sim.sig.RO[1]); });
    if (sim.cell.tool === 'pen') E.live.grip.disabled = true;
    const rec = btn(F() ? 'POINT' : 'Record', F() ? 'Insert a joint move to the current position (new P[n]) after the cursor line' : 'Insert a PTP move to the current position (new point) after the cursor line', recordPoint);
    const tu = btn(F() ? 'TOUCHUP' : 'Touch Up', 'Store the current position in the point used on the cursor line', touchUp);
    const mv = btn('Move To', 'Move slowly to the point on the cursor line (jog speed)', moveToLine);
    const hm = btn('Home', 'Move slowly to home', () => { const m = sim.moveTo({ t: 'jnt', v: R.HOME.slice() }, Math.max(jogPct, 10)); if (m) flash(m); });
    const ufSel = h('select', { title: 'User frame for USER jogging and teaching' }, [0, 1, 2, 3, 4, 5].map((n) => h('option', { value: n }, (F() ? 'UF ' : 'BASE ') + n)));
    ufSel.value = sim.uf; ufSel.addEventListener('change', () => { if (sim.state === 'run') return; try { if (+ufSel.value) sim.ufF(+ufSel.value); sim.uf = +ufSel.value; } catch (e) { flash(e.message); ufSel.value = sim.uf; } liveUpdate(true); });
    const utSel = h('select', { title: 'Tool frame for jogging and teaching' }, [1, 2, 3].map((n) => h('option', { value: n }, (F() ? 'UT ' : 'TOOL ') + n)));
    utSel.value = sim.ut; utSel.addEventListener('change', () => { if (sim.state === 'run') return; try { sim.toolF(+utSel.value); sim.ut = +utSel.value; } catch (e) { flash(e.message); utSel.value = sim.ut; } liveUpdate(true); });
    E.live.ufSel = ufSel; E.live.utSel = utSel;
    const rd = h('table', { class: 'tt rb-rd' });
    const tb = h('tbody');
    E.live.rdJ = []; E.live.rdC = [];
    for (let i = 0; i < 6; i++) { const a = h('td', { class: 'mono' }), c = h('td', { class: 'mono' }); E.live.rdJ.push(a); E.live.rdC.push(c); tb.append(h('tr', null, h('th', null, AX()[i]), a, h('th', null, CART()[i]), c)); }
    rd.append(h('thead', null, h('tr', null, h('th', { colspan: 2 }, 'Axes (deg)'), h('th', { colspan: 2 }, 'TCP'))), tb);
    E.live.frm = h('div', { style: 'color:#555;margin-top:2px' });
    el.append(
      h('div', { class: 'rb-pc' }, h('div', null, h('b', null, 'Coordinates'), coords), h('div', null, h('b', null, 'Jog speed'), spd), h('div', null, h('b', null, 'Frames'), h('div', { style: 'display:flex;gap:3px' }, ufSel, utSel)), h('div', null, h('b', null, 'Gripper'), E.live.grip)),
      h('div', { class: 'rb-pc' }, grid, E.live.pmsg),
      h('div', { class: 'rb-pc' }, rd, E.live.frm),
      h('div', { class: 'rb-pc rb-pbtn' }, h('b', null, 'Teach'), rec, tu, mv, hm, h('div', { style: 'color:#666;white-space:normal;max-width:150px' }, 'Put the editor cursor on a motion line first.')));
    E.tb.append(el);
  }
  function targetOnLine(n) {
    const s = lineText(n);
    if (F()) { const m = /\b(P|PR)\[(\d+)/i.exec(s); return m ? { kind: m[1].toUpperCase(), n: +m[2] } : null; }
    const m = /\b(?:PTP|LIN|CIRC)\s+([A-Za-z_]\w*)/i.exec(s);
    return m ? { kind: 'P', name: m[1].toUpperCase() } : null;
  }
  function posStore() { return F() ? prog.programs[curProg].pos : prog.programs.MAIN.pos; }
  function getTarget(tg) {
    if (!tg) return null;
    if (F()) return tg.kind === 'PR' ? prog.pr[tg.n] : posStore()[tg.n];
    return tg.name === 'HOME' ? (posStore().HOME || { t: 'jnt', v: R.HOME.slice() }) : posStore()[tg.name];
  }
  function recordPoint() {
    if (sim.state === 'run' || sim.state === 'pause') { flash('Abort the program first.'); return; }
    const ps = posStore();
    let n = 2;
    if (F()) { while (ps[n]) n++; } else { while (ps['P' + n]) n++; }
    const pv = sim.posNow('cart');
    if (F()) { ps[n] = pv; insertText('J P[' + n + '] 100% FINE', true); }
    else { ps['P' + n] = pv; insertText('PTP P' + n + ' Vel=100 % PDAT' + n, true); }
    flash('Recorded ' + (F() ? 'P[' + n + ']' : 'P' + n) + ' at the current position.');
    renderBody();
  }
  function touchUp() {
    if (sim.state === 'run' || sim.state === 'pause') { flash('Abort the program first.'); return; }
    const tg = targetOnLine(cursorLine());
    if (!tg) { flash('The cursor line has no point to touch up.'); return; }
    const ps = posStore();
    const old = getTarget(tg);
    const pv = old && old.t === 'jnt' ? sim.posNow('jnt') : sim.posNow('cart');
    if (old && old.cmt) pv.cmt = old.cmt;
    if (F()) { if (tg.kind === 'PR') { delete pv.uf; delete pv.ut; prog.pr[tg.n] = pv; } else ps[tg.n] = pv; }
    else ps[tg.name] = pv;
    recompile(); paintEditor();
    changed();
    flash('Touched up ' + (F() ? tg.kind + '[' + tg.n + ']' : tg.name) + '.');
    renderBody();
  }
  function moveToLine() {
    const tg = targetOnLine(cursorLine());
    const pv = getTarget(tg);
    if (!pv) { flash(tg ? 'That point has no position yet.' : 'Put the cursor on a motion line.'); return; }
    const m = sim.moveTo(pv, Math.max(jogPct, 10));
    if (m) flash(m);
  }
  // --- positions
  function posRow(name, pv, onChange, extra) {
    const isJ = pv.t === 'jnt';
    const labels = isJ ? AX() : CART();
    const keys = isJ ? [0, 1, 2, 3, 4, 5] : CKEY();
    const tds = labels.map((l, i) => {
      const v = isJ ? pv.v[i] : pv.v[keys[i]];
      const inp = h('input', { type: 'number', step: 'any', value: fmt(v, 1), class: 'rb-num', title: l });
      inp.addEventListener('keydown', (e) => e.stopPropagation());
      inp.addEventListener('change', () => { const x = parseFloat(inp.value); if (!isFinite(x)) return; if (isJ) pv.v[i] = x; else pv.v[keys[i]] = x; onChange(); });
      return h('td', null, inp);
    });
    const mv = btn('Move to', 'Move slowly to this point', () => { const m = sim.moveTo(pv, Math.max(jogPct, 10)); if (m) flash(m); });
    return h('tr', null, h('td', { class: 'mono' }, h('b', null, name), pv.cmt ? ' ' + pv.cmt : ''), h('td', null, isJ ? 'joint' : 'cart' + (F() && pv.uf !== undefined ? ' UF' + pv.uf + ' UT' + pv.ut : '')), tds, h('td', null, mv, extra || null));
  }
  function posTab() {
    const el = h('div', { style: 'padding:3px' });
    const ps = posStore();
    const cols = h('tr', null, h('th', null, 'Point'), h('th', null, 'Type'), ['1', '2', '3', '4', '5', '6'].map((_, i) => h('th', null, AX()[i] + ' / ' + CART()[i])), h('th', null, ''));
    const tbl = h('table', { class: 'tt' }, h('thead', null, cols));
    const tb = h('tbody');
    const keys = Object.keys(ps).sort((a, b) => (F() ? a - b : (a === 'HOME' ? -1 : b === 'HOME' ? 1 : a.localeCompare(b, undefined, { numeric: true }))));
    if (!F() && !ps.HOME) tb.append(posRow('HOME', { t: 'jnt', v: R.HOME.slice() }, () => {}));
    keys.forEach((k) => {
      const del = btn('\u2716', 'Delete this point', () => ctx.confirmBox('Delete point', 'Delete ' + (F() ? 'P[' + k + ']' : k) + '?', () => { delete ps[k]; recompile(); paintEditor(); changed(); renderBody(); }));
      tb.append(posRow(F() ? 'P[' + k + ']' : k, ps[k], () => { recompile(); changed(); }, del));
    });
    if (!keys.length) tb.append(h('tr', null, h('td', { colspan: 9, style: 'color:#666' }, 'No points yet. Jog the robot and press ' + (F() ? 'POINT' : 'Record') + ' on the Teach Pendant.')));
    tbl.append(tb);
    el.append(h('div', { style: 'margin:2px 0 4px;color:#555' }, F() ? 'Positions of program ' + curProg + ' (P[] belong to one program). Cartesian values are in the user frame they were taught in.' : 'Data list of MAIN.SRC (E6POS / E6AXIS points). Cartesian values are relative to the $BASE active when the program uses them.'), tbl);
    if (F()) {
      const t2 = h('table', { class: 'tt', style: 'margin-top:6px' }, h('thead', null, h('tr', null, h('th', null, 'Position register'), h('th', null, 'Type'), [0, 1, 2, 3, 4, 5].map((i) => h('th', null, AX()[i] + ' / ' + CART()[i])), h('th', null, ''))));
      const b2 = h('tbody');
      Object.keys(prog.pr).sort((a, b) => a - b).forEach((k) => b2.append(posRow('PR[' + k + ']', prog.pr[k], () => changed())));
      const add = btn('+ PR', 'Add a position register (zeros)', () => { let n = 1; while (prog.pr[n]) n++; prog.pr[n] = { t: 'cart', v: { x: 0, y: 0, z: 0, w: 0, p: 0, r: 0 } }; changed(); renderBody(); });
      t2.append(b2);
      el.append(t2, h('div', { style: 'margin-top:3px' }, add, h('span', { style: 'color:#555;margin-left:6px' }, 'Position registers are shared by all programs. These are the values at the start of a run.')));
    }
    E.tb.append(el);
  }
  // --- I/O
  function ioNames() {
    const c = ex.cell, n = { DI: {}, DO: {} };
    (c.feeders || []).forEach((f) => { if (f.di) n.DI[f.di] = 'Part at the pick point'; if (f.badDi) n.DI[f.badDi] = 'Part is bad (sensor)'; (f.typeDi || []).forEach((d, b) => { n.DI[d] = 'Part type bit ' + b; }); });
    if (c.machine) { n.DI[c.machine.readyDi] = 'Machine ready (door open)'; n.DI[c.machine.doneDi] = 'Machining done'; n.DO[c.machine.startDo] = 'Start machine (pulse)'; }
    if (c.camera) { n.DI[c.camera.di] = 'Camera result ready'; n.DI[c.camera.badDi] = 'Camera: part is bad'; }
    (c.lights || []).forEach((l) => { n.DO[l.do] = l.label; });
    (c.buttons || []).forEach((b) => { n.DI[b.di] = b.label + ' (button)'; });
    const x = c.ioNames || {};
    Object.assign(n.DI, x.DI || {}); Object.assign(n.DO, x.DO || {});
    return n;
  }
  function ioTab() {
    const el = h('div', { class: 'rb-io' });
    const names = ioNames();
    E.live.leds = [];
    const mk = (title, list) => {
      const tb = h('tbody');
      list.forEach(([k, n, desc, clickable]) => {
        const led = h('span', { class: 'led' });
        E.live.leds.push([led, k, n]);
        const tr = h('tr', { class: clickable ? 'clk' : '', title: clickable ? 'Click to switch the output (not while running)' : '' }, h('td', null, led), h('td', { class: 'mono' }, sigName(k, n)), h('td', null, desc));
        if (clickable) tr.addEventListener('click', () => { if (sim.state === 'run') { flash('The program controls the outputs while it runs.'); return; } if (k === 'RO') sim.setGrip(!sim.sig.RO[1]); else sim.sig[k][n] = sim.sig[k][n] ? 0 : 1; });
        tb.append(tr);
      });
      return h('div', { class: 'rb-iocol' }, h('table', { class: 'tt' }, h('thead', null, h('tr', null, h('th', null, ''), h('th', null, title), h('th', null, 'Signal'))), tb));
    };
    const ins = [['RI', 1, 'Gripper: part gripped', false]], outs = [['RO', 1, 'Gripper: close', true]];
    const usedDI = new Set(Object.keys(names.DI).map(Number)), usedDO = new Set(Object.keys(names.DO).map(Number));
    for (let i = 1; i <= 16; i++) { if (F() || i > 1) { if (usedDI.has(i) || i <= 8) ins.push(['DI', i, names.DI[i] || '-', false]); if (usedDO.has(i) || i <= 8) outs.push(['DO', i, names.DO[i] || '-', true]); } }
    if (!F()) { ins[0][2] = 'Gripper: part gripped'; outs[0][2] = 'Gripper: close'; }
    el.append(mk('Inputs', ins), mk('Outputs', outs));
    const bt = h('div', { class: 'rb-iocol' }, h('b', null, 'Cell buttons'));
    (ex.cell.buttons || []).forEach((b) => {
      const x = h('button', { type: 'button', class: 'b', style: 'display:block;margin:4px 0' }, b.label);
      x.addEventListener('pointerdown', () => sim.setIn(b.di, 1));
      const up = () => sim.setIn(b.di, 0);
      x.addEventListener('pointerup', up); x.addEventListener('pointerleave', up);
      bt.append(x);
    });
    if (!(ex.cell.buttons || []).length) bt.append(h('div', { style: 'color:#666' }, 'No buttons in this cell.'));
    bt.append(h('div', { style: 'color:#666;margin-top:6px;white-space:normal' }, F() ? 'RO[1]/RI[1] are the robot (end-of-arm) signals for the gripper. DI/DO go to the cell.' : '$OUT[1] closes the gripper and $IN[1] says a part is gripped. The other $IN/$OUT go to the cell.'));
    el.append(bt);
    E.tb.append(el);
  }
  // --- registers / variables
  function regTab() {
    const el = h('div', { style: 'padding:3px;display:flex;gap:10px;align-items:flex-start' });
    if (F()) {
      const tb = h('tbody');
      E.live.regs = [];
      for (let n = 1; n <= 10; n++) {
        const inp = h('input', { type: 'number', step: 'any', class: 'rb-num', value: (prog.regs && prog.regs[n]) || 0 });
        inp.addEventListener('keydown', (e) => e.stopPropagation());
        inp.addEventListener('change', () => { prog.regs = prog.regs || {}; const v = parseFloat(inp.value) || 0; if (v) prog.regs[n] = v; else delete prog.regs[n]; sim.regs[n] = v; changed(); });
        const live = h('td', { class: 'mono' });
        E.live.regs.push([live, n]);
        tb.append(h('tr', null, h('td', { class: 'mono' }, 'R[' + n + ']'), h('td', null, inp), live));
      }
      el.append(h('table', { class: 'tt', style: 'width:auto' }, h('thead', null, h('tr', null, h('th', null, 'Register'), h('th', null, 'Start value'), h('th', null, 'Now'))), tb),
        h('div', { style: 'color:#555;max-width:340px;white-space:normal' }, 'Numeric registers R[1]-R[10]. The start value is loaded each time the program is run from the top. "Now" shows the value while it runs.'));
    } else {
      E.live.vars = h('div', { class: 'mono rb-vars' });
      el.append(E.live.vars, h('div', { style: 'color:#555;max-width:340px;white-space:normal' }, 'Variables of the running DEF (DECL ...) and of the data list. They appear while the program runs and keep their last values when it ends.'));
    }
    E.tb.append(el);
  }
  // --- frames
  function framesTab() {
    const el = h('div', { class: 'rb-fr' });
    const fr = prog.frames;
    const mkTbl = (k, max, title) => {
      const tb = h('tbody');
      for (let n = 1; n <= max; n++) {
        const f = fr[k][n];
        const sel = selFrame.k === k && selFrame.n === n;
        const tr = h('tr', { class: 'clk' + (sel ? ' rb-fsel' : '') });
        tr.append(h('td', { class: 'mono' }, (k === 'uf' ? (F() ? 'UFRAME ' : 'BASE_DATA[') : (F() ? 'UTOOL ' : 'TOOL_DATA[')) + n + (F() ? '' : ']')));
        CKEY().forEach((key, i) => {
          const inp = h('input', { type: 'number', step: 'any', class: 'rb-num', value: f ? fmt(f[key], 1) : '', placeholder: '-', title: CART()[i] });
          inp.addEventListener('keydown', (e) => e.stopPropagation());
          inp.addEventListener('change', () => { const x = parseFloat(inp.value); fr[k][n] = fr[k][n] || { x: 0, y: 0, z: 0, w: 0, p: 0, r: 0 }; fr[k][n][key] = isFinite(x) ? x : 0; changed(); flash((k === 'uf' ? (F() ? 'UFRAME ' : 'BASE_DATA ') : (F() ? 'UTOOL ' : 'TOOL_DATA ')) + n + ' changed.'); });
          tr.append(h('td', null, inp));
        });
        const clr = f ? btn('Clear', 'Remove this frame', () => { delete fr[k][n]; changed(); renderBody(); }) : null;
        tr.append(h('td', null, clr));
        tr.addEventListener('click', (e) => { if (e.target.tagName === 'INPUT' || e.target.tagName === 'BUTTON') return; selFrame = { k, n }; renderBody(); });
        tb.append(tr);
      }
      return h('div', null, h('b', null, title), h('table', { class: 'tt' }, h('thead', null, h('tr', null, h('th', null, ''), CART().map((c) => h('th', null, c)), h('th', null, ''))), tb));
    };
    const note = h('div', { style: 'color:#555;margin-top:6px;white-space:normal' }, F() ? 'X Y Z in mm, W P R = rotation about X, Y, Z in degrees. User frames are relative to the world, tool frames to the faceplate (tool Z = approach direction).' : 'X Y Z in mm, A B C = rotation about Z, Y, X in degrees. Bases are relative to the world, tools to the flange (tool X = approach direction).');
    el.append(h('div', { class: 'rb-frcol' }, mkTbl('uf', 4, F() ? 'User frames' : 'Base frames'), mkTbl('ut', 2, 'Tool frames')));
    // 3-point teach
    const uf = selFrame.k === 'uf' ? selFrame.n : 1;
    const key = lang + ex.id + ':' + uf;
    const tp = tp3[key] = tp3[key] || {};
    const mkRec = (k, lbl) => { const b = btn((tp[k] ? '\u2714 ' : '') + lbl, 'Store the TCP position (active tool) for this point', () => { tp[k] = sim.tcpWorld().t.slice(); renderBody(); }); return b; };
    const calc = btn('Calculate and save', 'Build the frame from the three points', () => {
      if (!tp.o || !tp.x || !tp.y) { flash('Record all three points first.'); return; }
      const xv = R.vs(tp.x, tp.o), yv = R.vs(tp.y, tp.o);
      if (R.vl(xv) < 20) { flash('The X point is too close to the origin.'); return; }
      const xa = R.vk(xv, 1 / R.vl(xv));
      const cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
      let za = cr(xa, yv);
      if (R.vl(za) < 10) { flash('The Y point is on the X line - pick a point to the side.'); return; }
      za = R.vk(za, 1 / R.vl(za));
      const ya = cr(za, xa);
      const Rm = [[xa[0], ya[0], za[0]], [xa[1], ya[1], za[1]], [xa[2], ya[2], za[2]]];
      const p = R.Fpose({ R: Rm, t: tp.o.slice() });
      for (const k2 in p) p[k2] = Math.round(p[k2] * 100) / 100;
      fr.uf[uf] = p;
      delete tp3[key];
      changed(); renderBody();
      flash((F() ? 'UFRAME ' : 'BASE_DATA ') + uf + ' taught: ' + CART().map((c, i) => c + ' ' + fmt(p[CKEY()[i]])).join(' '));
    });
    el.append(h('div', { class: 'rb-frcol rb-tp3' }, h('b', null, '3-point teach: ' + (F() ? 'UFRAME ' : 'BASE_DATA ') + uf), h('div', { style: 'color:#555;white-space:normal;margin:3px 0' }, 'Jog the tool point onto each point and record it. Select a user frame row on the left to teach another frame.'),
      mkRec('o', 'Record Origin'), mkRec('x', 'Record X direction'), mkRec('y', 'Record Y side'), calc, btn('Clear points', '', () => { delete tp3[key]; renderBody(); }), note));
    E.tb.append(el);
  }
  // --- messages
  function msgTab() {
    E.live.msgs = h('div', { class: 'rb-msgs mono' });
    E.tb.append(E.live.msgs);
  }

  // ------------------------------------------------------------------ live update
  let lastMsgN = -1;
  function liveUpdate(force) {
    const L = E.live || {};
    if (L.jv) {
      if (jogMode === 'joint') L.jv.forEach((v, i) => { v.textContent = fmt(sim.j[i], 2); });
      else { try { const p = R.Fpose(jogMode === 'user' ? sim.tcpIn() : sim.tcpWorld()); const k = CKEY(); L.jv.forEach((v, i) => { v.textContent = fmt(p[k[i]], 1); }); } catch (e) { L.jv.forEach((v) => { v.textContent = '-'; }); } }
    }
    if (L.rdJ) {
      L.rdJ.forEach((v, i) => { v.textContent = fmt(sim.j[i], 2); });
      try { const p = R.Fpose(sim.tcpIn()); const k = CKEY(); L.rdC.forEach((v, i) => { v.textContent = fmt(p[k[i]], 1); }); } catch (e) { L.rdC.forEach((v) => { v.textContent = '-'; }); }
      L.frm.textContent = 'TCP in ' + (sim.uf ? (F() ? 'UFRAME ' : 'BASE ') + sim.uf : 'world') + ', tool ' + sim.ut;
      L.grip.textContent = sim.sig.RO[1] ? 'Open gripper' : 'Close gripper';
      if (L.ufSel && +L.ufSel.value !== sim.uf) L.ufSel.value = sim.uf;
      if (L.utSel && +L.utSel.value !== sim.ut) L.utSel.value = sim.ut;
      L.pmsg.textContent = pendantInfo();
    }
    if (L.leds) L.leds.forEach(([led, k, n]) => { const v = k === 'RI' || k === 'RO' ? sim.sig[k][1] : sim.sig[k][n]; led.className = 'led' + (v ? (k === 'DO' || k === 'RO' ? ' y' : ' g') : ''); });
    if (L.regs) L.regs.forEach(([td, n]) => { td.textContent = fmt(sim.regs[n] || 0, 3).replace(/\.?0+$/, ''); });
    if (L.vars) {
      const rows = [];
      const fr = sim.stack[sim.stack.length - 1];
      const show = (n, v) => { if (!v) return; const x = v.val; rows.push(n + ' = ' + (x && typeof x === 'object' ? (x.unset ? '(no value)' : x.t === 'jnt' ? '{' + x.v.map((a, i) => 'A' + (i + 1) + ' ' + fmt(a)).join(', ') + '}' : '{' + CART().map((c, i) => c + ' ' + fmt(x.v[CKEY()[i]])).join(', ') + '}') : String(x))); };
      if (fr && fr.vars) for (const n in fr.vars) show((fr.name || '') + '.' + n, fr.vars[n]);
      if (sim.data) for (const n in sim.data) if (n !== 'XHOME' && !(sim.data[n].val && typeof sim.data[n].val === 'object')) show(n, sim.data[n]);
      const txt = rows.join('\n') || '(no variables - run the program)';
      if (L.vars.textContent !== txt) L.vars.textContent = txt;
    }
    if (L.msgs && (force || sim.msgs.length + sim.events.length !== lastMsgN)) {
      lastMsgN = sim.msgs.length + sim.events.length;
      const items = sim.msgs.slice(-40).map((m) => fmt(m.t, 2) + 's  ' + m.text);
      const al = sim.events.filter((e) => e.e === 'alarm' || e.e === 'crash').slice(-10).map((e) => fmt(e.t, 2) + 's  ALARM ' + (e.text || ''));
      L.msgs.textContent = items.concat(al).join('\n') || 'No messages.';
    }
  }
  function pendantInfo() {
    if (sim.state === 'alarm') return 'ALARM: ' + (sim.alarm ? sim.alarm.text : '');
    if (jogMsg) return jogMsg;
    const c = sim.cell;
    if (c.tool !== 'pen') {
      const p = sim.physTip('grip');
      if (sim.grip.held) return 'Holding a part.';
      for (const q of sim.parts) { if (q.gone || q.held) continue; const dx = p[0] - q.x, dy = p[1] - q.y; if (Math.abs(dx) < 40 && Math.abs(dy) < 40 && p[2] < q.z + q.h + 60 && p[2] > q.z - 5) { const ok = Math.abs(dx) < 12 && Math.abs(dy) < 12 && p[2] <= q.z + q.h - 4 && p[2] >= q.z + q.h - 32; return ok ? 'Part between the fingers - you can close the gripper.' : 'Near a part: offset X ' + fmt(dx) + ' Y ' + fmt(dy) + ', TCP ' + fmt(p[2] - (q.z + q.h)) + ' mm from its top (grip at about -20).'; } }
    }
    if (c.targets && c.targets.length) {
      const p = sim.physTip(c.tool === 'pen' ? 'pen' : 'grip');
      let best = null;
      for (const tg of c.targets) { const d = Math.hypot(p[0] - tg.x, p[1] - tg.y, p[2] - tg.z); if (!best || d < best.d) best = { d, tg }; }
      return 'Nearest target ' + best.tg.label + ': ' + fmt(best.d) + ' mm';
    }
    if (c.tool === 'pen' || c.tool === 'dual') { const p = sim.physTip('pen'); let top = null; for (const b of c.boxes) if (Math.abs(p[0] - b.x) <= b.w / 2 && Math.abs(p[1] - b.y) <= b.d / 2) top = Math.max(top === null ? -1e9 : top, b.surf !== undefined ? b.surf : (b.z0 || 0) + b.h); if (top !== null && p[2] - top < 80) return Math.abs(p[2] - top) <= 1.5 ? 'Pen touches the table.' : 'Pen ' + fmt(p[2] - top) + ' mm above the table.'; }
    return jogHold ? '' : 'Hold a + / - key to jog.';
  }
  function updateStatus() {
    const s = sim.state;
    const nm = { idle: 'IDLE', run: 'RUNNING', pause: 'PAUSED', alarm: 'ALARM', jogmove: 'MOVING' }[s] || s.toUpperCase();
    E.state.textContent = nm + (sim.line && (s === 'run' || s === 'pause' || s === 'alarm') ? '  ' + (F() ? sim.prog : 'MAIN') + ' line ' + sim.line : '');
    E.state.className = 'rb-state ' + s;
    E.bRun.textContent = s === 'pause' ? 'Resume' : 'Run';
    E.bRun.disabled = s === 'run' || s === 'alarm';
    E.bStep.disabled = s === 'alarm';
    E.bHold.disabled = s !== 'run';
    E.bAbort.disabled = !(s === 'run' || s === 'pause');
    E.bReset.disabled = s !== 'alarm';
    const sb = (id, v) => { const x = document.getElementById(id); if (x) x.textContent = v; };
    sb('sbRung', ex.id + ' - ' + langName());
    sb('sbMode', nm + (sim.t1 ? ' - T1' : ' - AUTO') + ' - ' + sim.override + '%');
    sb('sbProg', totalPassed() + ' / ' + X.list.length + ' passed (' + (F() ? 'TP' : 'KRL') + ')');
    const cap = document.getElementById('capTitle');
    if (cap) cap.textContent = 'LadderLab - Robot Programming - ' + langName() + ' [Ex ' + ex.id + ' ' + ex.title + ']';
    document.title = 'LadderLab - Robot ' + ex.id + ' ' + ex.title;
    const cr = document.getElementById('capRight');
    if (cr) cr.textContent = s === 'run' ? 'RUN' : s === 'alarm' ? 'ALARM' : '';
  }

  // ------------------------------------------------------------------ main loop
  let lastState = '';
  function loop(now) {
    if (!UI.active) return;
    raf = requestAnimationFrame(loop);
    let dt = Math.min(0.1, (now - lastT) / 1000);
    lastT = now;
    acc += dt;
    let n = 0;
    while (acc >= 0.02 && n < 8) {
      acc -= 0.02; n++;
      if (jogHold) { const m = sim.jog(jogHold.mode, jogHold.axis, jogHold.dir, jogPct, 0.02); if (m) { jogMsg = m; jogMsgT = now; } }
      sim.tick(0.02);
    }
    if (acc > 0.1) acc = 0;
    if (jogMsg && now - jogMsgT > 2500) jogMsg = '';
    if (view) view.sync(sim, showPath);
    if (view2d) view2d.sync(sim);
    if (sim.state !== lastState) {
      const was = lastState; lastState = sim.state;
      if (sim.state === 'alarm') { flash('ALARM: ' + (sim.alarm ? sim.alarm.text : '')); if (tab !== 'pendant' && tab !== 'msg') { /* keep the user's tab */ } }
      if (was === 'run' && sim.state === 'idle' && sim.ended) flash('Program ended (' + fmt(sim.endT - sim.runStart, 1) + ' s). Submit to Grader when you are happy with it.');
      renderEditor();
      updateStatus();
    }
    if (F() && sim.prog && sim.prog !== curProg && (sim.state === 'run' || sim.state === 'pause') && prog.programs[sim.prog]) { curProg = sim.prog; renderPrograms(); renderEditor(); }
    placeCur();
    if (sim.state === 'run' && sim.line) {
      const top = PADT + (sim.line - 1) * LH;
      if ((!F() || sim.prog === curProg) && (top < E.ta.scrollTop || top > E.ta.scrollTop + E.ta.clientHeight - 20)) E.ta.scrollTop = Math.max(0, top - E.ta.clientHeight / 3);
    }
    if (now - lastUi > 100) { lastUi = now; liveUpdate(false); updateStatus(); }
  }
  function flash(t2) { ctx.flash(t2); }

  // ------------------------------------------------------------------ keyboard
  function onKey(ev) {
    if (document.querySelector('.modal-bg')) return;
    const k = ev.key;
    if (k === 'F5') { ev.preventDefault(); if (sim.state === 'run') sim.hold(); else runBtn(); return; }
    if (k === 'F6') { ev.preventDefault(); stepBtn(); return; }
    if (k === 'F7') { ev.preventDefault(); sim.hold(); return; }
    if (k === 'F8') { ev.preventDefault(); submit(); return; }
    if (ev.ctrlKey && (k === 's' || k === 'S')) { ev.preventDefault(); ctx.saveNow(); flash('Saved.'); }
  }

  // ------------------------------------------------------------------ menus
  UI.menus = function (base) {
    const run = sim && sim.state === 'run';
    return [
      ['File', [
        { label: 'New (reset exercise to starter)', act: resetEx },
        { label: 'Save', sc: 'Ctrl+S', act: () => { ctx.saveNow(); flash('Saved.'); } },
        '-',
        { label: 'Export Program Text...', act: exportText },
        { label: 'Import Program Text...', act: importText, dis: run },
        '-',
      ].concat(base.file)],
      base.mode,
      ['Program', [
        { label: 'Check Program', act: checkBtn },
        { label: 'Run / Resume', sc: 'F5', act: runBtn, dis: run },
        { label: 'Step', sc: 'F6', act: stepBtn },
        { label: 'Hold', sc: 'F7', act: () => sim.hold(), dis: !run },
        { label: 'Abort', act: () => sim.abort() },
        { label: 'Reset Alarm', act: () => sim.resetAlarm(), dis: !sim || sim.state !== 'alarm' },
        { label: 'Reset Cell', act: () => { if (!run) sim.resetCell(); } },
        '-',
        { label: 'Submit to Grader', sc: 'F8', act: submit },
      ]],
      ['Robot', LANGS.map(([k, l]) => ({ label: 'Language: ' + l, chk: lang === k, act: () => { E.lang.value = k; setLang(k); } })).concat(['-',
        { label: 'Unlock all levels', chk: !!ctx.state().unlockAll, act: () => { ctx.state().unlockAll = !ctx.state().unlockAll; ctx.saveSoon(); renderExTree(); } }])],
      ['Help', [
        { label: 'Robot Mode Guide', act: showGuide },
        { label: 'FANUC-style TP Reference', act: () => showRef('fanuc') },
        { label: 'KUKA-style KRL Reference', act: () => showRef('kuka') },
        '-',
      ].concat(base.help)],
    ];
  };
  function exportText() {
    const txt = F() ? Object.keys(prog.programs).map((n) => '/PROG ' + n + '\n' + prog.programs[n].text.replace(/\s+$/, '') + '\n/END').join('\n\n') : prog.programs.MAIN.text;
    const a = h('a', { href: URL.createObjectURL(new Blob([txt], { type: 'text/plain' })), download: ex.id.replace('.', '_') + (F() ? '_TP.txt' : '_MAIN.src') });
    document.body.append(a); a.click(); setTimeout(() => a.remove(), 1000);
  }
  function importText() {
    const inp = h('input', { type: 'file', accept: '.txt,.src,.ls,text/plain', style: 'display:none' });
    inp.addEventListener('change', () => {
      const f = inp.files[0]; if (!f) return;
      f.text().then((txt) => {
        if (F()) {
          const parts = txt.split(/^\/PROG\s+/m).filter((x) => x.trim());
          if (parts.length > 1 || /^\/PROG/m.test(txt)) {
            for (const p of parts) { const nm = p.split('\n')[0].trim().toUpperCase(); const body = p.split('\n').slice(1).join('\n').replace(/\/END\s*$/m, ''); prog.programs[nm] = { text: body, pos: (prog.programs[nm] || {}).pos || {} }; }
          } else prog.programs[curProg].text = txt;
        } else prog.programs.MAIN.text = txt;
        recompile(); renderAll(); changed(); flash('Imported ' + f.name + '.');
      });
    });
    document.body.append(inp); inp.click(); setTimeout(() => inp.remove(), 60000);
  }
  function showGuide() {
    ctx.msgBox('Robot Programming Mode', h('div', { style: 'max-width:600px;line-height:1.5' },
      h('p', null, 'Program a 6-axis industrial robot arm in a simulated cell. Every exercise can be done in two languages: a FANUC-style teach pendant language (TP) and a KUKA-style KRL. Switch with the Language box - each language keeps its own programs and progress.'),
      h('p', null, h('b', null, 'Editor'), ' (top left): write the program. Check Program lists errors; Run (F5) runs it in the 3D cell; Step (F6) runs one line at a time; Hold (F7) pauses. The yellow bar shows the line being executed.'),
      h('p', null, h('b', null, 'Teach Pendant'), ' tab: jog the robot axis by axis (' + (F() ? 'JOINT' : 'AXES') + ') or in straight lines (WORLD, USER/BASE, TOOL). Hold a + / - key. ' + (F() ? 'POINT' : 'Record') + ' inserts a motion line to where the robot is; ' + (F() ? 'TOUCHUP' : 'Touch Up') + ' stores the current position in the point on the cursor line.'),
      h('p', null, h('b', null, 'Positions, I/O, Registers/Variables, Frames'), ' tabs show and edit the program data. Frames has the user/base and tool frames and a 3-point frame teach.'),
      h('p', null, h('b', null, 'Grader'), ': Submit (F8) runs your program in a fresh cell and checks the result. Alarms (collisions, dropped parts, frame mismatch, unreachable points) fail the run.'),
      h('p', null, h('b', null, '3D view'), ': drag to rotate, right-drag to pan, wheel to zoom, double-click to reset.'),
      h('p', { style: 'color:#555' }, 'This is a teaching simulator. The arm is a generic 6-axis robot: its dimensions, axis zero positions, limits and speeds are generic and not those of any real robot model. The two languages are simplified subsets modelled on FANUC TP and KUKA KRL; this is not either company\'s software and is not affiliated with them. FANUC and KUKA are trademarks of their owners.')));
  }
  function showRef(l) {
    const rows = l === 'fanuc' ? [
      ['J P[1] 100% FINE', 'Joint move to P[1] at 100% joint speed, stop exactly (FINE)'],
      ['L P[2] 250mm/sec CNT50', 'Linear move at 250 mm/s, round the corner (CNT0-100)'],
      ['C P[3]  (newline)  : P[4] 200mm/sec FINE', 'Circle through P[3] to P[4]'],
      ['J P[2] 100% FINE Offset,PR[1]', 'Move to P[2] shifted by PR[1] (Tool_Offset,PR[n] in tool coordinates)'],
      ['UFRAME_NUM=1  UTOOL_NUM=2', 'Select user frame / tool frame'],
      ['RO[1]=ON  DO[3]=OFF  DO[4]=PULSE,0.5sec', 'Outputs (RO[1] = gripper here)'],
      ['WAIT DI[2]=ON   WAIT 0.50(sec)   WAIT R[1]>3', 'Wait for a condition or time'],
      ['R[1]=R[1]+1   R[2]=DI[4]+DI[5]*2', 'Registers and maths (+ - * / DIV MOD)'],
      ['PR[2,3]=R[1]*50   PR[1]=LPOS   PR[3]=P[2]', 'Position registers (element 1-6 = X Y Z W P R)'],
      ['LBL[10]  JMP LBL[10]', 'Labels and jumps'],
      ['IF R[1]<5,JMP LBL[1]   IF DI[3]=ON,CALL REJECT', 'One-line IF'],
      ['IF (DI[3]=ON AND R[1]>0) THEN ... ELSE ... ENDIF', 'Block IF'],
      ['SELECT R[2]=1,JMP LBL[1]  /  =2,CALL B  /  ELSE,JMP LBL[9]', 'Multi-way branch'],
      ['FOR R[1]=1 TO 5 ... ENDFOR', 'Counted loop (DOWNTO counts down)'],
      ['CALL PICK   END   PAUSE   ABORT', 'Sub-programs and program control'],
      ['TIMER[1]=START / STOP / RESET', 'Timers (read TIMER[1] in seconds)'],
      ['! comment     // line disabled', 'Comments'],
    ] : [
      ['DEF MAIN() ... END', 'Main program. Sub-programs: DEF PICK() ... END below it, call with PICK()'],
      ['DECL INT N   DECL REAL X   DECL BOOL OK   DECL E6POS APP', 'Variables (at the top of a DEF)'],
      ['PTP P1 Vel=100 % PDAT1', 'Point-to-point (joint) move'],
      ['LIN P2 Vel=0.25 m/s CPDAT1', 'Linear move'],
      ['CIRC P3, P4 Vel=0.2 m/s CPDAT2', 'Circle through P3 (auxiliary) to P4'],
      ['PTP P2 CONT ...   LIN P3 C_DIS', 'Approximate (round) the point instead of stopping'],
      ['PTP {X 600, Y 0, Z 500, A 0, B 90, C 0}   PTP {A1 45}', 'Aggregate (inline) positions'],
      ['LIN_REL {Z 120}   PTP_REL {A1 10}', 'Relative moves'],
      ['APP = P3   APP.Z = P3.Z + 120', 'Copy and change positions'],
      ['$TOOL = TOOL_DATA[2]   $BASE = BASE_DATA[1]   $BASE = $NULLFRAME', 'Select tool and base'],
      ['$OUT[1] = TRUE   PULSE($OUT[4], TRUE, 0.5)', 'Outputs ($OUT[1] = gripper here)'],
      ['WAIT FOR $IN[2]   WAIT SEC 0.5', 'Wait for a condition or time'],
      ['IF $IN[3] == FALSE THEN ... ELSE ... ENDIF', 'IF (compare with ==, <>, <, >)'],
      ['FOR I = 1 TO 5 STEP 1 ... ENDFOR', 'Counted loop'],
      ['WHILE ... ENDWHILE   REPEAT ... UNTIL ...   LOOP ... EXIT ... ENDLOOP', 'Other loops'],
      ['SWITCH N  CASE 1  ...  CASE 2, 3  ...  DEFAULT  ...  ENDSWITCH', 'Multi-way branch'],
      ['$VEL.CP = 0.5   $OV_PRO = 50   HALT   RETURN', 'System variables and control'],
      ['; comment', 'Comments'],
    ];
    ctx.msgBox((l === 'fanuc' ? 'FANUC-style TP' : 'KUKA-style KRL') + ' quick reference', h('div', { style: 'max-width:680px' },
      h('table', { class: 'tt' }, h('tbody', null, rows.map(([a, b]) => h('tr', null, h('td', { class: 'mono', style: 'white-space:pre-wrap' }, a), h('td', { style: 'white-space:normal' }, b))))),
      h('p', { style: 'color:#555' }, 'A simplified teaching subset. Real controllers have many more instructions, options and safety settings.')));
  }

  // ------------------------------------------------------------------ 3D cell view
  const COLORS = { blue: 0x2f6fd6, red: 0xd0402f, green: 0x2f9e44, yellow: 0xe0b020, silver: 0xb8c0c8 };
  const SC = 0.05;
  function cellView(S0) {
    const T = G.THREE, K = G.LLPlants3D.kit;
    const V = K.baseView({ home: { target: [32, 15, 2], r: 125, theta: 0.78, phi: 0.98, aspect: 1.5 }, shadow: 60 });
    const root = new T.Group();
    root.rotation.x = -Math.PI / 2;
    root.scale.set(SC, SC, SC);
    V.scene.add(root);
    const mat = K.mat, mesh = K.mesh;
    const W3 = (x, y, z) => [x * SC, z * SC, -y * SC];
    const box = (w, d, hh, m, x, y, z) => { const o = mesh(new T.BoxGeometry(w, d, hh), m); o.position.set(x, y, z); return o; };
    const cylZ = (r, hh, m, x, y, z) => { const o = mesh(new T.CylinderGeometry(r, r, hh, 28), m); o.rotation.x = Math.PI / 2; o.position.set(x, y, z); return o; };
    const cylY = (r, w, m, x, y, z) => { const o = mesh(new T.CylinderGeometry(r, r, w, 28), m); o.position.set(x, y, z); return o; };
    const cylX = (r, l, m, x, y, z) => { const o = mesh(new T.CylinderGeometry(r, r, l, 24), m); o.rotation.z = Math.PI / 2; o.position.set(x, y, z); return o; };
    const M = {
      body: mat(0xdfe3e7, { metalness: 0.15, roughness: 0.45 }), joint: mat(0x3a4048, { roughness: 0.5 }), acc: mat(0x2d5f9a, { roughness: 0.5 }), steel: mat(0xa9b1ba, { metalness: 0.45, roughness: 0.35 }),
      table: mat(0xc9b48f, { roughness: 0.8 }), leg: mat(0x6c737b, { metalness: 0.3 }), belt: mat(0x2b2e32, { roughness: 0.9 }), frame: mat(0x3567a6, { metalness: 0.3, roughness: 0.5 }),
      bin: mat(0x8a6d3b, { roughness: 0.8 }), pallet: mat(0xb08a55, { roughness: 0.9 }), block: mat(0x8d949c, { roughness: 0.6 }), fence: mat(0xf0c419, { roughness: 0.6 }),
      glass: mat(0x9fb8cc, { transparent: true, opacity: 0.28, roughness: 0.1, depthWrite: false }), mach: mat(0x7f8b96, { metalness: 0.3, roughness: 0.5 }), cone: mat(0xd83b2f, { roughness: 0.5 }), pen: mat(0x1d4ed8, { roughness: 0.4 }),
    };
    // ---- static cell
    const cell = S0.cell;
    for (const b of cell.boxes) {
      const z0 = b.z0 || 0, top = z0 + b.h;
      if (b.kind === 'conveyor') {
        root.add(box(b.w, b.d, 20, M.belt, b.x, b.y, top - 10));
        for (const s of [-1, 1]) root.add(box(b.w + 20, 12, 40, M.frame, b.x, b.y + s * (b.d / 2 + 6), top - 14));
        for (const lx of [b.x - b.w / 2 + 40, b.x + b.w / 2 - 40]) for (const s of [-1, 1]) root.add(box(30, 30, top - 30, M.frame, lx, b.y + s * (b.d / 2 - 20), (top - 30) / 2));
        for (let rx = b.x - b.w / 2 + 30; rx < b.x + b.w / 2; rx += 60) root.add(cylX(9, 1, M.steel, rx, b.y, top - 1));
      } else if (b.kind === 'bin') {
        const th = 8;
        root.add(box(b.w, b.d, th, M.bin, b.x, b.y, z0 + 25));
        for (const s of [-1, 1]) { root.add(box(th, b.d, b.h, M.bin, b.x + s * (b.w / 2 - th / 2), b.y, z0 + b.h / 2)); root.add(box(b.w, th, b.h, M.bin, b.x, b.y + s * (b.d / 2 - th / 2), z0 + b.h / 2)); }
      } else if (b.kind === 'pallet') {
        for (let i = 0; i < 5; i++) root.add(box(b.w, b.d / 5 - 6, 8, M.pallet, b.x, b.y - b.d / 2 + (i + 0.5) * b.d / 5, top - 4));
        for (const s of [-1, 0, 1]) root.add(box(b.w, 30, b.h - 8, M.pallet, b.x, b.y + s * (b.d / 2 - 15), z0 + (b.h - 8) / 2));
      } else if (b.kind === 'camera') {
        root.add(box(40, 40, b.h - 20, M.leg, b.x - 70, b.y, (b.h - 20) / 2));
        root.add(box(110, 40, 20, M.leg, b.x - 30, b.y, b.h - 10));
        root.add(box(60, 60, 50, M.joint, b.x, b.y, b.h - 45));
        root.add(cylZ(18, 16, M.acc, b.x, b.y, b.h - 2));
      } else if (b.kind === 'fixture') {
        root.add(box(b.w, b.d, b.h - 40, M.mach, b.x, b.y, (b.h - 40) / 2));
        for (const s of [-1, 1]) root.add(box(b.w, 22, 40, M.steel, b.x, b.y + s * 42, b.h - 20));
      } else if (b.kind === 'block') {
        root.add(box(b.w, b.d, b.h, M.block, b.x, b.y, z0 + b.h / 2));
        if (z0 > 0) root.add(box(b.w + 40, b.d + 40, z0, M.leg, b.x, b.y, z0 / 2));
      } else {
        root.add(box(b.w, b.d, 30, M.table, b.x, b.y, top - 15));
        for (const sx of [-1, 1]) for (const sy of [-1, 1]) root.add(box(40, 40, top - 30, M.leg, b.x + sx * (b.w / 2 - 30), b.y + sy * (b.d / 2 - 30), (top - 30) / 2));
      }
      if (b.label && b.kind !== 'block') V.label(b.label, W3(b.x, b.y - b.d / 2 - 20, top + 30), { scale: 0.8 });
    }
    // where is the surface at x,y
    const surf = (x, y) => { let top = 0; for (const b of cell.boxes) if (Math.abs(x - b.x) <= b.w / 2 && Math.abs(y - b.y) <= b.d / 2) top = Math.max(top, b.surf !== undefined && b.bin ? b.surf : (b.z0 || 0) + b.h); return top; };
    const lineM = new T.LineBasicMaterial({ color: 0x1f3f8f });
    const addLine = (pts, m, loop) => { const g = new T.BufferGeometry().setFromPoints(pts.map((p) => new T.Vector3(p[0], p[1], p[2]))); const l = loop ? new T.LineLoop(g, m || lineM) : new T.Line(g, m || lineM); root.add(l); return l; };
    for (const z of cell.zones) {
      const zt = surf(z.x, z.y) + 0.8;
      const yaw = (z.yaw || 0) * D, c = Math.cos(yaw), s = Math.sin(yaw);
      const rp = (dx, dy) => [z.x + c * dx - s * dy, z.y + s * dx + c * dy, zt];
      if (z.circle) { const pts = []; for (let i = 0; i < 64; i++) { const a = i / 64 * 2 * Math.PI; pts.push([z.x + z.circle * Math.cos(a), z.y + z.circle * Math.sin(a), zt]); } addLine(pts, new T.LineBasicMaterial({ color: 0x8a96a3 }), true); continue; }
      if (z.line) { addLine([[z.x, z.y - z.d / 2, zt], [z.x, z.y + z.d / 2, zt]], new T.LineBasicMaterial({ color: 0x8a96a3 })); continue; }
      if (z.cross) { const m = new T.LineBasicMaterial({ color: 0xc02020 }); addLine([[z.x - 10, z.y, zt + 0.3], [z.x + 10, z.y, zt + 0.3]], m); addLine([[z.x, z.y - 10, zt + 0.3], [z.x, z.y + 10, zt + 0.3]], m); V.label(z.label, W3(z.x + 14, z.y + 14, zt + 25), { scale: 0.55 }); continue; }
      if (z.plate) { const pl = mesh(new T.PlaneGeometry(z.w, z.d), mat(0xf4f1e6, { roughness: 0.9 }), { noCast: true }); pl.position.set(z.x, z.y, zt - 0.4); pl.rotation.z = yaw; root.add(pl); continue; }
      if (z.hatch) { const pl = mesh(new T.PlaneGeometry(z.w, z.d), mat(0xf0c419, { transparent: true, opacity: 0.22, depthWrite: false }), { noCast: true }); pl.position.set(z.x, z.y, zt + 1.5); root.add(pl); addLine([rp(-z.w / 2, -z.d / 2), rp(z.w / 2, -z.d / 2), rp(z.w / 2, z.d / 2), rp(-z.w / 2, z.d / 2)].map((p) => [p[0], p[1], p[2] + 1.5]), new T.LineBasicMaterial({ color: 0xb08000 }), true); if (z.label) V.label(z.label, W3(z.x - z.w / 2 + 110, z.y - z.d / 2 + 40, zt + 40), { scale: 0.6 }); continue; }
      addLine([rp(-z.w / 2, -z.d / 2), rp(z.w / 2, -z.d / 2), rp(z.w / 2, z.d / 2), rp(-z.w / 2, z.d / 2)], z.outline ? new T.LineBasicMaterial({ color: 0x8a96a3 }) : lineM, true);
      if (z.label && !z.outline) V.label(z.label, W3(z.x - z.w / 2 + 8, z.y - z.d / 2 + 8, zt + 25), { scale: 0.55 });
    }
    for (const tg of cell.targets) {
      const top = surf(tg.x, tg.y), hh = tg.z - top;
      const c = mesh(new T.ConeGeometry(28, hh, 24), M.cone);
      c.rotation.x = Math.PI / 2; c.position.set(tg.x, tg.y, top + hh / 2);
      root.add(c);
      if (tg.label) V.label(tg.label, W3(tg.x, tg.y, tg.z + 40), { scale: 0.6 });
    }
    // lamps
    const lamps = (cell.lights || []).map((l) => {
      root.add(cylZ(10, 420, M.leg, l.x, l.y, 210));
      const col = { green: 0x22c55e, red: 0xef4444, amber: 0xf59e0b }[l.color] || 0xf59e0b;
      const lm = mat(col, { emissive: col, emissiveIntensity: 0, transparent: true, opacity: 0.85 });
      root.add(cylZ(28, 60, lm, l.x, l.y, 450));
      V.label(l.label, W3(l.x, l.y, 520), { scale: 0.6 });
      return { l, lm };
    });
    // machine enclosure
    let mach = null;
    if (cell.machine) {
      const mb = cell.machine.box;
      const g = new T.Group(); root.add(g);
      const hh = mb.h, z0 = mb.z0 || 0;
      g.add(box(mb.w, 20, hh, M.mach, mb.x, mb.y + mb.d / 2 - 10, z0 + hh / 2));
      g.add(box(mb.w, 20, hh, M.mach, mb.x, mb.y - mb.d / 2 + 10, z0 + hh / 2));
      g.add(box(20, mb.d, hh, M.mach, mb.x + mb.w / 2 - 10, mb.y, z0 + hh / 2));
      g.add(box(20, mb.d, hh, M.glass, mb.x - mb.w / 2 + 10, mb.y, z0 + hh / 2));
      const roofA = box(mb.w, mb.d / 2, 16, M.steel, mb.x, mb.y - mb.d / 4, z0 + hh + 8);
      const roofB = box(mb.w, mb.d / 2, 16, M.steel, mb.x, mb.y + mb.d / 4, z0 + hh + 8);
      g.add(roofA, roofB);
      const stM = mat(0x22c55e, { emissive: 0x22c55e, emissiveIntensity: 0 });
      g.add(box(40, 40, 40, stM, mb.x + mb.w / 2 - 30, mb.y + mb.d / 2 - 30, z0 + hh + 36));
      V.label('machine', W3(mb.x, mb.y - mb.d / 2 - 30, z0 + hh + 60), { scale: 0.8 });
      mach = { mb, roofA, roofB, stM };
    }
    // safety fence posts (decoration, out of reach)
    for (const [x, y, w, d] of [[390, -720, 1640, 30], [390, 720, 1640, 30], [-430, 0, 30, 1470], [1210, 0, 30, 1470]]) { const tp = mesh(new T.PlaneGeometry(w, d), M.fence, { noCast: true }); tp.position.set(x, y, 1.5); root.add(tp); }
    // ---- robot
    const A = R.ARM;
    const g0 = new T.Group(); root.add(g0);
    g0.add(cylZ(190, 40, M.joint, 0, 0, 20));
    g0.add(cylZ(160, 120, M.body, 0, 0, 100));
    const g1 = new T.Group(); g0.add(g1);
    g1.add(cylZ(150, 60, M.acc, 0, 0, 190));
    g1.add(box(300, 250, 230, M.body, 70, 0, 330));
    g1.add(cylY(105, 280, M.joint, A.a1, 0, A.d1));
    const g2 = new T.Group(); g2.position.set(A.a1, 0, A.d1); g1.add(g2);
    g2.add(box(150, 150, A.a2, M.body, 0, 0, A.a2 / 2));
    g2.add(box(150, 20, A.a2 - 120, M.acc, 0, 82, A.a2 / 2));
    const g3 = new T.Group(); g3.position.set(0, 0, A.a2); g2.add(g3);
    g3.add(cylY(95, 230, M.joint, 0, 0, 0));
    g3.add(box(200, 200, 180, M.body, -40, 0, A.a3 - 40));
    g3.add(box(150, 150, 150, M.joint, -200, 0, A.a3));
    const g4 = new T.Group(); g4.position.set(0, 0, A.a3); g3.add(g4);
    g4.add(cylX(70, 420, M.body, 260, 0, 0));
    g4.add(box(160, 140, 30, M.acc, 260, 0, 72));
    for (const s of [-1, 1]) g4.add(box(160, 30, 110, M.body, A.d4 - 50, s * 65, 0));
    const g5 = new T.Group(); g5.position.set(A.d4, 0, 0); g4.add(g5);
    g5.add(cylY(52, 120, M.joint, 0, 0, 0));
    const g6 = new T.Group(); g5.add(g6);
    g6.add(cylX(46, 70, M.body, 35, 0, 0));
    g6.add(cylX(40, 30, M.steel, A.d6 - 15, 0, 0));
    // tool (in flange coordinates, origin on the flange face)
    const tool = new T.Group(); tool.position.set(A.d6, 0, 0); g6.add(tool);
    const fingers = [];
    const tl = cell.tools;
    if (cell.tool !== 'pen') {
      tool.add(box(70, 120, 70, M.joint, 35, 0, 0));
      for (const s of [-1, 1]) { const f = box(90, 12, 36, M.steel, tl.grip[0] - 30, s * 40, 0); tool.add(f); fingers.push([f, s]); }
    }
    if (cell.tool === 'pen' || cell.tool === 'dual') {
      const p = tl.pen;
      const lat = Math.hypot(p[1], p[2]);
      const ang = Math.atan2(p[1], p[2]);
      const pg = new T.Group(); pg.rotation.x = -ang; tool.add(pg);
      if (lat > 1) pg.add(box(30, 40, lat + 30, M.leg, 20, 0, lat / 2));
      const len = p[0];
      const start = lat > 1 ? 30 : 0;
      pg.add(cylX(14, len - start - 30, M.pen, start + (len - start - 30) / 2, 0, lat));
      const tip = mesh(new T.ConeGeometry(14, 30, 16), M.joint); tip.rotation.z = Math.PI / 2; tip.position.set(len - 15, 0, lat); pg.add(tip);
    }
    // ---- dynamic: parts, marks, trail, frames
    const parts = new Map();
    const partGeo = new T.BoxGeometry(1, 1, 1);
    const marksM = new T.LineBasicMaterial({ color: 0x0b2a8f });
    let marksObj = null, marksN = -1;
    const trailM = new T.LineBasicMaterial({ color: 0xff7a00, transparent: true, opacity: 0.8 });
    const trailG = new T.BufferGeometry(); trailG.setAttribute('position', new T.BufferAttribute(new Float32Array(3 * 2000), 3)); trailG.setDrawRange(0, 0);
    const trailObj = new T.Line(trailG, trailM); trailObj.frustumCulled = false; root.add(trailObj);
    let trailN = -1, trailT = 0;
    const triad = (len) => { const g = new T.Group(); [[0xe11d48, [len, 0, 0]], [0x16a34a, [0, len, 0]], [0x2563eb, [0, 0, len]]].forEach(([c, e]) => { const geo = new T.BufferGeometry().setFromPoints([new T.Vector3(0, 0, 0), new T.Vector3(e[0], e[1], e[2])]); const l = new T.Line(geo, new T.LineBasicMaterial({ color: c, depthTest: false })); l.renderOrder = 5; g.add(l); }); root.add(g); return g; };
    const ufTri = triad(140), tcpTri = triad(70);
    const setFrame = (obj, f) => { const m = new T.Matrix4(); const r = f.R; m.set(r[0][0], r[0][1], r[0][2], f.t[0], r[1][0], r[1][1], r[1][2], f.t[1], r[2][0], r[2][1], r[2][2], f.t[2], 0, 0, 0, 1); obj.matrixAutoUpdate = false; obj.matrix.copy(m); obj.matrixWorldNeedsUpdate = true; };
    const alarmL = V.label('', W3(400, 0, 1500), { always: true, bg: 'rgba(255,230,230,0.92)', color: '#900', border: '#c00', scale: 1.2 });
    V.sync = function (S, path) {
      const j = S.j.map((x) => x * D);
      g1.rotation.z = j[0]; g2.rotation.y = j[1]; g3.rotation.y = -j[2]; g4.rotation.x = j[3]; g5.rotation.y = -j[4]; g6.rotation.x = j[5];
      for (const [f, s] of fingers) f.position.y = s * (31 + 30 * S.grip.pos);
      // parts
      const seen = new Set();
      for (const q of S.parts) {
        if (q.gone) continue;
        seen.add(q.id);
        let o = parts.get(q.id);
        if (!o) { o = mesh(partGeo, mat(COLORS[q.color] || COLORS.blue, { roughness: 0.55 })); o.userData.color = q.color; root.add(o); parts.set(q.id, o); }
        if (o.userData.color !== q.color) { o.material.color.setHex(COLORS[q.color] || COLORS.blue); o.userData.color = q.color; }
        let f;
        if (q.held) { const hf = S.heldFrame(q); f = { R: hf.R, t: R.va(hf.t, R.mv(hf.R, [0, 0, q.h / 2])) }; }
        else { const c = Math.cos((q.yaw || 0) * D), s = Math.sin((q.yaw || 0) * D); f = { R: [[c, -s, 0], [s, c, 0], [0, 0, 1]], t: [q.x, q.y, q.z + q.h / 2] }; }
        setFrame(o, f);
        o.matrix.multiply(new T.Matrix4().makeScale(q.w, q.d, q.h));
      }
      for (const [id, o] of parts) if (!seen.has(id)) { root.remove(o); o.material.dispose(); parts.delete(id); }
      // pen marks
      if (S.marks.length !== marksN) {
        marksN = S.marks.length;
        if (marksObj) { root.remove(marksObj); marksObj.geometry.dispose(); }
        const pts = [];
        for (let i = 1; i < S.marks.length; i++) { const a = S.marks[i - 1], b = S.marks[i]; if (!a.up && !b.up) pts.push(new T.Vector3(a.x, a.y, a.z + 1), new T.Vector3(b.x, b.y, b.z + 1)); }
        marksObj = new T.LineSegments(new T.BufferGeometry().setFromPoints(pts), marksM); marksObj.frustumCulled = false;
        root.add(marksObj);
      }
      // tcp path
      trailObj.visible = !!path;
      const now = performance.now();
      if (path && (S.trail.length !== trailN) && now - trailT > 120) {
        trailN = S.trail.length; trailT = now;
        const arr = trailG.attributes.position.array;
        const tr = S.trail, n = Math.min(2000, tr.length), s0 = tr.length - n;
        for (let i = 0; i < n; i++) { const q = tr[s0 + i]; arr[i * 3] = q[1]; arr[i * 3 + 1] = q[2]; arr[i * 3 + 2] = q[3]; }
        trailG.attributes.position.needsUpdate = true; trailG.setDrawRange(0, n);
      }
      // frames
      try { if (S.uf) { setFrame(ufTri, S.ufF(S.uf)); ufTri.visible = true; } else ufTri.visible = false; setFrame(tcpTri, S.tcpWorld()); tcpTri.visible = true; } catch (e) { tcpTri.visible = false; ufTri.visible = false; }
      // lamps, machine
      for (const L of lamps) L.lm.emissiveIntensity = S.sig.DO[L.l.do] ? 0.9 : 0;
      if (mach && S.cell.machine) { const Mm = S.cell.machine, o = Mm.door; mach.roofA.position.y = mach.mb.y - mach.mb.d / 4 - o * mach.mb.d * 0.45; mach.roofB.position.y = mach.mb.y + mach.mb.d / 4 + o * mach.mb.d * 0.45; mach.stM.emissiveIntensity = Mm.st === 'run' ? 0.9 : 0; mach.stM.color.setHex(Mm.st === 'done' ? 0xf59e0b : 0x22c55e); mach.stM.emissive.setHex(Mm.st === 'done' ? 0xf59e0b : 0x22c55e); if (Mm.st === 'done') mach.stM.emissiveIntensity = 0.9; }
      alarmL.set(S.state === 'alarm' && S.alarm ? 'ALARM' : '');
      alarmL.sprite.visible = S.state === 'alarm';
      let info = '';
      try { const p = R.Fpose(S.tcpIn()); const k = CKEY(); info = (S.uf ? (F() ? 'UF' : 'BASE') + S.uf + ' ' : '') + CART().slice(0, 3).map((c, i) => c + ' ' + fmt(p[k[i]])).join('  '); } catch (e) { info = ''; }
      V.info.textContent = (S.state === 'alarm' && S.alarm ? 'ALARM: ' + S.alarm.text + '   ' : '') + 'TCP ' + info + (S.grip.held ? '   holding part' : '');
      V.info.style.color = S.state === 'alarm' ? '#b00000' : '';
      V.dirty = true;
    };
    V.sync(S0, true);
    return V;
  }

  // ------------------------------------------------------------------ 2D fallback (no WebGL)
  function topView(S0) {
    const cv = h('canvas', { class: 'rb-2d', width: 640, height: 420 });
    const el = h('div', { class: 'plant3d' }, cv, h('div', { class: 'p3info' }, 'Top view (3D not available in this browser)'));
    const g = cv.getContext('2d');
    const sx = (x) => 40 + (x + 250) * 0.4, sy = (y) => 210 - y * 0.32;
    return {
      el,
      sync(S) {
        g.fillStyle = '#dfe7ef'; g.fillRect(0, 0, cv.width, cv.height);
        for (const b of S.cell.boxes) { g.fillStyle = b.kind === 'conveyor' ? '#555' : b.kind === 'bin' ? '#8a6d3b' : b.kind === 'pallet' ? '#b08a55' : '#c9b48f'; g.fillRect(sx(b.x - b.w / 2), sy(b.y + b.d / 2), b.w * 0.4, b.d * 0.32); }
        g.strokeStyle = '#1f3f8f';
        for (const z of S.cell.zones) g.strokeRect(sx(z.x - z.w / 2), sy(z.y + z.d / 2), z.w * 0.4, z.d * 0.32);
        for (const q of S.parts) if (!q.gone) { const p = q.held ? S.heldFrame(q).t : [q.x, q.y]; g.fillStyle = '#' + (COLORS[q.color] || COLORS.blue).toString(16).padStart(6, '0'); g.fillRect(sx(p[0] - q.w / 2), sy(p[1] + q.d / 2), q.w * 0.4, q.d * 0.32); }
        g.strokeStyle = '#0b2a8f'; g.beginPath();
        for (let i = 1; i < S.marks.length; i++) { const a = S.marks[i - 1], b = S.marks[i]; if (!a.up && !b.up) { g.moveTo(sx(a.x), sy(a.y)); g.lineTo(sx(b.x), sy(b.y)); } }
        g.stroke();
        const f = R.fk(S.j);
        g.strokeStyle = '#333'; g.lineWidth = 6; g.beginPath(); g.moveTo(sx(0), sy(0)); g.lineTo(sx(f.el[0]), sy(f.el[1])); g.lineTo(sx(f.wc[0]), sy(f.wc[1])); g.lineTo(sx(f.flange.t[0]), sy(f.flange.t[1])); g.stroke(); g.lineWidth = 1;
        const tp = S.physTip(S.cell.tool === 'pen' ? 'pen' : 'grip');
        g.fillStyle = '#e11d48'; g.beginPath(); g.arc(sx(tp[0]), sy(tp[1]), 4, 0, 7); g.fill();
        g.fillStyle = '#123'; g.fillText('Z ' + tp[2].toFixed(0) + ' mm' + (S.state === 'alarm' && S.alarm ? '   ALARM: ' + S.alarm.text : ''), 8, cv.height - 8);
      },
    };
  }

  UI.test = { sim: () => sim, prog: () => prog, ex: () => ex, loadEx, setLang, run: runBtn, step: stepBtn, submit, grade: () => grade, tab: (k) => { tab = k; renderTabs(); renderBody(); }, jog: (m, a, d) => { jogMode = m; jogHold = d ? { mode: m, axis: a, dir: d } : null; }, view: () => view };
  G.LLRobotUI = UI;
})(window);
