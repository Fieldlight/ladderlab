/* LadderLab HMI: a small PanelView-style display editor + runtime + grader steps.
   doc = { screens: [ { name: 'Main', objs: [ { id, type, x, y, w, h, ...props } ] } ] } */
(function (G) {
  const COLORS = { gray: '#B8B8B8', green: '#22CC22', red: '#E02020', amber: '#FFB000', yellow: '#F0F000', blue: '#3070F0', white: '#FFFFFF', black: '#202020' };
  const COLOR_KEYS = Object.keys(COLORS);
  const T = {
    mpb: { label: 'Momentary Push Button', short: 'Momentary PB', w: 110, h: 44, props: [['caption', 'Caption', 'text', 'Start'], ['tag', 'Write tag (1 while pressed)', 'tag', ''], ['color', 'Colour', 'color', 'green']] },
    tpb: { label: 'Maintained Push Button', short: 'Maintained PB', w: 110, h: 44, props: [['caption', 'Caption', 'text', 'Auto'], ['tag', 'Write tag (toggles 0/1)', 'tag', ''], ['color', 'Colour when on', 'color', 'amber']] },
    ind: { label: 'Indicator (lamp)', short: 'Indicator', w: 110, h: 40, props: [['caption', 'Caption', 'text', 'Running'], ['tag', 'Read tag (BOOL)', 'tag', ''], ['onColor', 'On colour', 'color', 'green'], ['offColor', 'Off colour', 'color', 'gray'], ['onText', 'On text', 'text', ''], ['offText', 'Off text', 'text', '']] },
    msi: { label: 'Multistate Indicator', short: 'Multistate', w: 140, h: 40, props: [['tag', 'Read tag (DINT)', 'tag', ''], ['states', 'States (value=Text:colour; ...)', 'states', '0=Stopped:gray;1=Running:green;2=Faulted:red']] },
    nd: { label: 'Numeric Display', short: 'Num Display', w: 120, h: 40, props: [['caption', 'Label', 'text', 'Count'], ['tag', 'Read tag', 'tag', ''], ['decimals', 'Decimal places', 'num', '0'], ['units', 'Units', 'text', '']] },
    ne: { label: 'Numeric Entry', short: 'Num Entry', w: 130, h: 40, props: [['caption', 'Label', 'text', 'Setpoint'], ['tag', 'Write tag', 'tag', ''], ['min', 'Minimum', 'num', '0'], ['max', 'Maximum', 'num', '100'], ['decimals', 'Decimal places', 'num', '0']] },
    bar: { label: 'Bar Graph', short: 'Bar Graph', w: 50, h: 140, props: [['caption', 'Label', 'text', 'Level'], ['tag', 'Read tag', 'tag', ''], ['min', 'Minimum', 'num', '0'], ['max', 'Maximum', 'num', '100'], ['color', 'Fill colour', 'color', 'blue']] },
    txt: { label: 'Text', short: 'Text', w: 160, h: 26, props: [['caption', 'Text', 'text', 'Label'], ['size', 'Font size', 'num', '14']] },
    alm: { label: 'Alarm Banner', short: 'Alarm Banner', w: 300, h: 36, props: [['caption', 'Alarm message', 'text', 'HIGH LEVEL'], ['tag', 'Trigger tag (BOOL)', 'tag', ''], ['ackTag', 'Acknowledge writes tag (optional)', 'tag', '']] },
    goto: { label: 'Goto Display Button', short: 'Goto Display', w: 110, h: 36, props: [['caption', 'Caption', 'text', 'Setup'], ['target', 'Display to open', 'screen', '']] },
  };
  const ORDER = ['mpb', 'tpb', 'ind', 'msi', 'nd', 'ne', 'bar', 'txt', 'alm', 'goto'];
  const SCREEN_W = 640, SCREEN_H = 400;

  function newDoc() { return { screens: [{ name: 'Main', objs: [] }] }; }
  function clone(d) { return JSON.parse(JSON.stringify(d)); }
  function nextId(doc) { let m = 0; doc.screens.forEach((s) => s.objs.forEach((o) => { m = Math.max(m, o.id || 0); })); return m + 1; }
  function newObj(doc, type, x, y) {
    const t = T[type];
    const o = { id: nextId(doc), type, x: Math.round(x), y: Math.round(y), w: t.w, h: t.h };
    t.props.forEach(([k, , , def]) => { o[k] = def; });
    return o;
  }
  function allObjs(doc) { const r = []; (doc && doc.screens || []).forEach((s) => s.objs.forEach((o) => r.push({ o, screen: s.name }))); return r; }
  function parseStates(s) {
    return String(s || '').split(';').map((x) => x.trim()).filter(Boolean).map((x) => {
      const m = /^(-?\d+)\s*=\s*([^:]*)(?::\s*(\w+))?$/.exec(x);
      return m ? { v: Number(m[1]), text: m[2].trim(), color: (m[3] || 'gray').toLowerCase() } : null;
    }).filter(Boolean);
  }
  function fmtNum(v, dec) { const d = Math.max(0, Math.min(4, Number(dec) || 0)); return (Number(v) || 0).toFixed(d); }
  // What an object shows for a value: { text, color }
  function look(o, val) {
    if (o.type === 'ind') return val ? { text: o.onText || o.caption, color: o.onColor } : { text: o.offText || o.caption, color: o.offColor };
    if (o.type === 'msi') { const s = parseStates(o.states).find((x) => x.v === Number(val)); return s ? { text: s.text, color: s.color } : { text: 'State ' + val, color: 'gray' }; }
    if (o.type === 'nd') return { text: fmtNum(val, o.decimals) + (o.units ? ' ' + o.units : ''), color: 'white' };
    if (o.type === 'tpb') return { text: o.caption, color: val ? o.color : 'gray' };
    return { text: o.caption || '', color: o.color || 'gray' };
  }
  function entryOk(o, v) { return !(v < Number(o.min) || v > Number(o.max)); }

  // ---------- grader steps ----------
  const TYPE_ALIAS = { button: 'mpb', momentary: 'mpb', maintained: 'tpb', toggle: 'tpb', indicator: 'ind', lamp: 'ind', multistate: 'msi', display: 'nd', entry: 'ne', bargraph: 'bar', text: 'txt', alarm: 'alm' };
  function cmd(doc, c, arg, ctx) {
    const parts = arg.trim().split(/\s+/);
    const find = (type, tag, key) => allObjs(doc).filter(({ o }) => o.type === type && String(o[key || 'tag'] || '') === tag);
    const nameOf = (t) => T[t].label;
    if (c === 'hmi_press' || c === 'hmi_hold' || c === 'hmi_release') {
      const tag = parts[0];
      if (!find('mpb', tag).length) return 'no Momentary Push Button on the HMI writes ' + tag;
      if (c === 'hmi_press') { ctx.sim.set(tag, 1); ctx.run(200); ctx.sim.set(tag, 0); ctx.run(100); }
      else ctx.sim.set(tag, c === 'hmi_hold' ? 1 : 0);
      return true;
    }
    if (c === 'hmi_toggle') {
      const tag = parts[0];
      if (!find('tpb', tag).length) return 'no Maintained Push Button on the HMI writes ' + tag;
      ctx.sim.set(tag, ctx.sim.get(tag) ? 0 : 1); ctx.run(100);
      return true;
    }
    if (c === 'hmi_enter') {
      const [tag, vs] = parts[0].split('=');
      const objs = find('ne', tag);
      if (!objs.length) return 'no Numeric Entry on the HMI writes ' + tag;
      const v = Number(vs);
      if (objs.some(({ o }) => entryOk(o, v))) ctx.sim.set(tag, v);
      ctx.run(50);
      return true;
    }
    if (c === 'hmi_ack') {
      const tag = parts[0];
      if (!find('alm', tag, 'ackTag').length) return 'no Alarm Banner acknowledges with ' + tag;
      ctx.sim.set(tag, 1); ctx.run(200); ctx.sim.set(tag, 0); ctx.run(100);
      return true;
    }
    if (c === 'hmi_has') {
      // hmi_has <type> <tag|-> [prop=value | prop~text | screen=Name] ...
      const type = TYPE_ALIAS[parts[0]] || parts[0];
      if (!T[type]) return 'bad test step';
      const key = type === 'goto' ? 'target' : 'tag';
      let objs = parts[1] === '-' ? allObjs(doc).filter(({ o }) => o.type === type) : find(type, parts[1], key);
      const what = nameOf(type) + (parts[1] !== '-' ? (type === 'goto' ? ' that opens ' : ' for ') + parts[1] : '');
      if (!objs.length) return 'the HMI has no ' + what;
      for (const p of parts.slice(2)) {
        const m = /^(\w+)(=|~|<=|>=)(.*)$/.exec(p);
        if (!m) return 'bad test step';
        const [, k, op, want] = m;
        const w = /tag$/i.test(k) || k === 'target' ? want : want.replace(/_/g, ' ');
        const okOne = ({ o, screen }) => {
          const got = k === 'screen' ? screen : String(o[k] === undefined ? '' : o[k]);
          if (op === '=') return got.toLowerCase() === w.toLowerCase() || (Number(got) === Number(w) && got !== '' && w !== '');
          if (op === '~') return got.toLowerCase().includes(w.toLowerCase());
          if (op === '<=') return Number(got) <= Number(w);
          return Number(got) >= Number(w);
        };
        const left = objs.filter(okOne);
        if (!left.length) {
          const show = objs.map(({ o, screen }) => (k === 'screen' ? screen : (o[k] === undefined || o[k] === '' ? '(blank)' : o[k]))).join(', ');
          return 'the ' + what + ' should have ' + (k === 'screen' ? 'display' : k) + ' ' + (op === '~' ? 'containing ' : op === '=' ? '' : op + ' ') + '"' + w + '" (it is ' + show + ')';
        }
        objs = left;
      }
      return true;
    }
    if (c === 'hmi_screen') return doc.screens.some((s) => s.name.toLowerCase() === parts[0].toLowerCase()) ? true : 'the HMI has no display named ' + parts[0];
    if (c === 'hmi_nav') {
      const from = doc.screens.find((s) => s.name.toLowerCase() === parts[0].toLowerCase());
      if (!from) return 'the HMI has no display named ' + parts[0];
      return from.objs.some((o) => o.type === 'goto' && String(o.target).toLowerCase() === parts[1].toLowerCase()) ? true : 'display ' + parts[0] + ' has no Goto Display button that opens ' + parts[1];
    }
    if (c === 'hmi_shows') {
      // hmi_shows <tag> <text>  - an indicator / multistate bound to tag currently shows text
      const tag = parts[0], want = parts.slice(1).join(' ').replace(/_/g, ' ').toLowerCase();
      const objs = allObjs(doc).filter(({ o }) => (o.type === 'ind' || o.type === 'msi' || o.type === 'nd') && o.tag === tag);
      if (!objs.length) return 'the HMI has no indicator for ' + tag;
      const val = ctx.sim.get(tag);
      const got = objs.map(({ o }) => look(o, val).text);
      return got.some((g) => String(g).toLowerCase() === want) ? true : 'with ' + tag + ' = ' + val + ' the HMI shows "' + got.join('", "') + '" instead of "' + want + '"';
    }
    if (c === 'hmi_color') {
      const tag = parts[0], want = (parts[1] || '').toLowerCase();
      const objs = allObjs(doc).filter(({ o }) => (o.type === 'ind' || o.type === 'msi' || o.type === 'tpb') && o.tag === tag);
      if (!objs.length) return 'the HMI has no indicator for ' + tag;
      const val = ctx.sim.get(tag);
      const got = objs.map(({ o }) => look(o, val).color);
      return got.includes(want) ? true : 'with ' + tag + ' = ' + val + ' the indicator is ' + got.join('/') + ' instead of ' + want;
    }
    return 'unknown test step ' + c;
  }

  // ---------- rendering (design + runtime) ----------
  // opts: { h, design, screen, sel, get(tag), set(tag, v), onSelect(id), onChange(id, patch), onProps(id), onGoto(name), onEntry(o), onCtx(ev, id) }
  function render(doc, opts) {
    const h = opts.h;
    const scr = doc.screens.find((s) => s.name === opts.screen) || doc.screens[0];
    const box = h('div', { class: 'hmiscreen' + (opts.design ? ' design' : ' runtime'), style: 'width:' + SCREEN_W + 'px;height:' + SCREEN_H + 'px' });
    box.append(h('div', { class: 'hmititle' }, (scr ? scr.name : '') + (opts.design ? '  (design)' : '')));
    const live = [];
    (scr ? scr.objs : []).forEach((o) => {
      const el = h('div', { class: 'ho ho-' + o.type + (opts.design && opts.sel === o.id ? ' sel' : ''), style: 'left:' + o.x + 'px;top:' + o.y + 'px;width:' + o.w + 'px;height:' + o.h + 'px', title: opts.design ? T[o.type].label + (o.tag ? ' - ' + o.tag : o.target ? ' - ' + o.target : '') + '\nDouble-click for properties' : '' });
      const upd = () => {
        const val = o.tag ? opts.get(o.tag) : 0;
        if (o.type === 'mpb' || o.type === 'goto') { el.textContent = o.caption; el.style.background = COLORS[o.color] || '#d4d0c8'; }
        else if (o.type === 'tpb') { const l = look(o, opts.design ? 0 : val); el.textContent = l.text; el.style.background = COLORS[l.color]; el.classList.toggle('down', !opts.design && !!val); }
        else if (o.type === 'ind' || o.type === 'msi') { const l = look(o, opts.design ? (o.type === 'ind' ? 1 : (parseStates(o.states)[0] || {}).v) : val); el.textContent = l.text; el.style.background = COLORS[l.color] || '#999'; el.style.color = ['black', 'blue', 'red', 'green'].includes(l.color) ? '#fff' : '#000'; }
        else if (o.type === 'nd') { el.innerHTML = ''; el.append(h('span', { class: 'hl' }, o.caption), h('span', { class: 'hv' }, opts.design ? fmtNum(0, o.decimals) + (o.units ? ' ' + o.units : '') : look(o, val).text)); }
        else if (o.type === 'ne') { el.innerHTML = ''; el.append(h('span', { class: 'hl' }, o.caption), h('span', { class: 'hv ent' }, opts.design ? '[' + o.min + '..' + o.max + ']' : fmtNum(val, o.decimals))); }
        else if (o.type === 'bar') {
          el.innerHTML = '';
          const f = Math.max(0, Math.min(1, ((opts.design ? (Number(o.max) - Number(o.min)) * 0.6 + Number(o.min) : Number(val) || 0) - Number(o.min)) / ((Number(o.max) - Number(o.min)) || 1)));
          el.append(h('div', { class: 'bfill', style: 'height:' + (f * 100) + '%;background:' + (COLORS[o.color] || '#36c') }), h('div', { class: 'bl' }, o.caption));
        }
        else if (o.type === 'txt') { el.textContent = o.caption; el.style.fontSize = (Number(o.size) || 14) + 'px'; }
        else if (o.type === 'alm') {
          const on = opts.design ? true : !!val;
          el.innerHTML = '';
          el.classList.toggle('on', on);
          el.append(h('span', null, on ? '\u26a0 ' + o.caption : 'No active alarms'));
          if (o.ackTag) {
            const ab = h('span', { class: 'ack' }, 'Ack');
            if (!opts.design) ab.addEventListener('mousedown', (ev) => { ev.preventDefault(); ev.stopPropagation(); opts.set(o.ackTag, 1); setTimeout(() => opts.set(o.ackTag, 0), 250); });
            el.append(ab);
          }
        }
      };
      upd();
      if (!opts.design) live.push(upd);
      if (opts.design) {
        el.addEventListener('mousedown', (ev) => {
          if (ev.button !== 0) return;
          ev.preventDefault(); ev.stopPropagation();
          opts.onSelect(o.id);
          const rs = ev.target.classList.contains('rsz');
          const x0 = ev.clientX, y0 = ev.clientY, ox = o.x, oy = o.y, ow = o.w, oh = o.h;
          const sc = box.getBoundingClientRect().width / SCREEN_W || 1;
          let moved = false;
          const mv = (e) => {
            const dx = (e.clientX - x0) / sc, dy = (e.clientY - y0) / sc;
            if (Math.abs(dx) + Math.abs(dy) > 2) moved = true;
            const g = (v) => Math.round(v / 5) * 5;
            if (rs) { o._w = Math.max(20, g(ow + dx)); o._h = Math.max(16, g(oh + dy)); el.style.width = o._w + 'px'; el.style.height = o._h + 'px'; }
            else { o._x = Math.max(0, Math.min(SCREEN_W - o.w, g(ox + dx))); o._y = Math.max(20, Math.min(SCREEN_H - o.h, g(oy + dy))); el.style.left = o._x + 'px'; el.style.top = o._y + 'px'; }
          };
          const up = () => {
            document.removeEventListener('mousemove', mv); document.removeEventListener('mouseup', up);
            const patch = {};
            ['x', 'y', 'w', 'h'].forEach((k) => { if (o['_' + k] !== undefined) { patch[k] = o['_' + k]; delete o['_' + k]; } });
            if (moved && Object.keys(patch).length) opts.onChange(o.id, patch);
          };
          document.addEventListener('mousemove', mv); document.addEventListener('mouseup', up);
        });
        el.addEventListener('dblclick', (ev) => { ev.stopPropagation(); opts.onProps(o.id); });
        el.addEventListener('contextmenu', (ev) => { ev.preventDefault(); ev.stopPropagation(); opts.onSelect(o.id); opts.onCtx(ev, o.id); });
        if (opts.sel === o.id) el.append(h('span', { class: 'rsz' }));
      } else {
        if (o.type === 'mpb') {
          el.addEventListener('mousedown', (ev) => {
            ev.preventDefault();
            if (!o.tag) return;
            opts.set(o.tag, 1); el.classList.add('down');
            const t0 = performance.now();
            const up = () => { document.removeEventListener('mouseup', up); setTimeout(() => { opts.set(o.tag, 0); el.classList.remove('down'); }, Math.max(0, 150 - (performance.now() - t0))); };
            document.addEventListener('mouseup', up);
          });
        } else if (o.type === 'tpb') el.addEventListener('click', () => { if (o.tag) opts.set(o.tag, opts.get(o.tag) ? 0 : 1); });
        else if (o.type === 'ne') el.addEventListener('click', () => { if (o.tag) opts.onEntry(o); });
        else if (o.type === 'goto') el.addEventListener('click', () => opts.onGoto(o.target));
      }
      box.append(el);
    });
    if (opts.design) box.addEventListener('mousedown', (ev) => { if (ev.target === box || ev.target.classList.contains('hmititle')) opts.onSelect(null); });
    return { el: box, update() { live.forEach((f) => f()); } };
  }

  G.LLHMI = { T, ORDER, COLORS, COLOR_KEYS, SCREEN_W, SCREEN_H, newDoc, newObj, clone, allObjs, parseStates, look, entryOk, cmd, render, fmtNum };
  if (typeof module !== 'undefined') module.exports = G.LLHMI;
})(typeof window !== 'undefined' ? window : globalThis);
