/* LadderLab Factory Builder: build your own conveyor scenes, wire their devices to PLC tags and
   program them in ladder. A scene is a grid of objects; the "factory" plant simulates it.
   Scene: { name, w, h, objs: [ {id, t, x, y, dir, ...} ], panel: [ {tag, kind, label, color} ] }
   Object types: conv (belt), emit (box emitter), eye (sensor), push (pusher), stop (stopper),
   bin (box sink), light (stack light). Directions: 0 = +x (east), 1 = +y (south), 2 = west, 3 = north. */
(function (G) {
  'use strict';
  const F = {};
  const DV = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const key = (x, y) => x + ',' + y;
  const HALF = 0.3; // box half size in cells
  const KINDS = { S: 'standard box', T: 'tall box', R: 'red box', M: 'metal part' };
  F.KINDS = KINDS;

  // ------------------------------------------------------------------ object types
  F.TYPES = {
    conv: { label: 'Conveyor', short: 'Conveyor', tip: 'Belt conveyor. Output tag runs it (optional reverse tag).', def: () => ({ len: 4, dir: 0, speed: 1, tag: '', revTag: '', always: false }) },
    emit: { label: 'Emitter', short: 'Emitter', tip: 'Drops boxes onto the conveyor below it.', def: () => ({ every: 3, first: 0.5, pattern: 'S', max: 0, tag: '' }) },
    eye: { label: 'Sensor', short: 'Sensor', tip: 'Photo-eye, high photo-eye, colour or metal sensor. Input tag.', def: () => ({ kind: 'any', nc: false, tag: '', axis: 'auto' }) },
    push: { label: 'Pusher', short: 'Pusher', tip: 'Pneumatic pusher. Put it beside a belt, facing it. Output tag extends it.', def: () => ({ dir: 1, tag: '', outTag: '', inTag: '', time: 0.4 }) },
    stop: { label: 'Stopper', short: 'Stopper', tip: 'Pop-up stopper on a belt. Output tag raises it.', def: () => ({ tag: '', inv: false }) },
    bin: { label: 'Bin', short: 'Bin', tip: 'Collects boxes and counts them by type.', def: () => ({ name: '' }) },
    light: { label: 'Stack light', short: 'Stack light', tip: 'Red / amber / green tower light. Output tags.', def: () => ({ red: '', amber: '', green: '' }) },
  };
  F.ORDER = ['conv', 'emit', 'eye', 'push', 'stop', 'bin', 'light'];
  const EYE_KINDS = { any: 'Photo-eye (any box)', tall: 'High photo-eye (tall boxes)', red: 'Colour sensor (red boxes)', metal: 'Inductive sensor (metal parts)' };
  F.EYE_KINDS = EYE_KINDS;

  F.cells = function (o) {
    if (o.t !== 'conv') return [[o.x, o.y]];
    const d = DV[o.dir || 0], out = [];
    for (let i = 0; i < (o.len || 1); i++) out.push([o.x + d[0] * i, o.y + d[1] * i]);
    return out;
  };
  F.newScene = (w, h) => ({ name: 'My factory', w: w || 16, h: h || 10, objs: [], panel: [], nextId: 1 });
  F.clone = (o) => JSON.parse(JSON.stringify(o));
  function index(sc) {
    const I = { conv: new Map(), bin: new Map(), convs: [], emit: [], eyes: [], push: [], stops: [], bins: [], lights: [] };
    for (const o of sc.objs) {
      if (o.t === 'conv') { I.convs.push(o); for (const [x, y] of F.cells(o)) I.conv.set(key(x, y), o); }
      else if (o.t === 'bin') { I.bins.push(o); I.bin.set(key(o.x, o.y), o); }
      else if (o.t === 'emit') I.emit.push(o);
      else if (o.t === 'eye') I.eyes.push(o);
      else if (o.t === 'push') I.push.push(o);
      else if (o.t === 'stop') I.stops.push(o);
      else if (o.t === 'light') I.lights.push(o);
    }
    return I;
  }
  F.index = index;
  function eyeAxis(o, I) { if (o.axis && o.axis !== 'auto') return o.axis; const c = I.conv.get(key(o.x, o.y)); return c && (c.dir % 2 === 1) ? 'x' : 'y'; }
  F.eyeAxis = eyeAxis;
  const binName = (o) => o.name || ('Bin_' + o.id);

  // ------------------------------------------------------------------ I/O mapping
  // roles: <id>.run .rev (conv), .on (emit), .eye, .ext .out .in (push), .up (stop), .r .a .g (light)
  function roles(sc) {
    const R = [];
    const add = (role, tag, kind, desc, opt) => { if (tag) R.push({ role, tag, kind, desc, opt }); };
    for (const o of sc.objs) {
      if (o.t === 'conv') { add(o.id + '.run', o.tag, 'motor', 'Conveyor run'); add(o.id + '.rev', o.revTag, 'motor', 'Conveyor reverse'); }
      else if (o.t === 'emit') add(o.id + '.on', o.tag, 'motor', 'Emitter enable');
      else if (o.t === 'eye') add(o.id + '.eye', o.tag, o.nc ? 'sensNC' : 'sens', EYE_KINDS[o.kind || 'any'] + (o.nc ? ' (NC)' : ''));
      else if (o.t === 'push') { add(o.id + '.ext', o.tag, 'valve', 'Pusher extend'); add(o.id + '.out', o.outTag, 'sens', 'Pusher extended limit'); add(o.id + '.in', o.inTag, 'sens', 'Pusher retracted limit'); }
      else if (o.t === 'stop') add(o.id + '.up', o.tag, 'valve', o.inv ? 'Stopper lower' : 'Stopper raise');
      else if (o.t === 'light') { add(o.id + '.r', o.red, 'lamp', 'Stack light red', { color: 'red' }); add(o.id + '.a', o.amber, 'lamp', 'Stack light amber', { color: 'amber' }); add(o.id + '.g', o.green, 'lamp', 'Stack light green', { color: 'green' }); }
    }
    return R;
  }
  const INK = ['pbNO', 'pbNC', 'sw', 'estop', 'sens', 'sensNC'];
  F.ioList = function (sc) {
    const io = [];
    const seen = new Set();
    for (const p of sc.panel || []) { if (!p.tag || seen.has(p.tag)) continue; seen.add(p.tag); io.push([p.tag, p.kind, p.label || '', p.kind === 'lamp' ? { color: p.color || 'green' } : undefined]); }
    for (const r of roles(sc)) { if (seen.has(r.tag)) continue; seen.add(r.tag); io.push([r.tag, r.kind, r.desc, r.opt]); }
    return io;
  };
  F.plantSpec = function (sc) {
    const map = {};
    for (const r of roles(sc)) if (!(r.tag in map)) map[r.role] = r.tag;
    return { type: 'factory', map, cfg: { scene: sc } };
  };
  const ID_RE = /^[A-Za-z_][A-Za-z0-9_]{0,39}$/;
  F.ID_RE = ID_RE;
  F.problems = function (sc) {
    const P = [];
    const I = index(sc);
    const tags = {};
    const note = (tag, what) => { if (!tag) return; if (!ID_RE.test(tag)) P.push('"' + tag + '" is not a valid tag name (letters, digits, _ ; start with a letter)'); (tags[tag] = tags[tag] || []).push(what); };
    for (const p of sc.panel || []) note(p.tag, 'panel ' + (p.label || p.kind));
    for (const r of roles(sc)) note(r.tag, r.desc);
    for (const t in tags) if (tags[t].length > 1) P.push('Tag ' + t + ' is used twice (' + tags[t].join(', ') + ')');
    const io = F.ioList(sc);
    const nin = io.filter((x) => INK.includes(x[1])).length, nout = io.length - nin;
    if (nin > 16) P.push(nin + ' input tags - the input module has 16 points');
    if (nout > 16) P.push(nout + ' output tags - the output module has 16 points');
    const names = {};
    for (const b of I.bins) { if (b.name && !ID_RE.test(b.name)) P.push('Bin name "' + b.name + '" must be a simple name like Reject'); const n = binName(b); if (names[n]) P.push('Two bins are called ' + n); names[n] = 1; }
    for (const c of I.convs) for (const [x, y] of F.cells(c)) { const o = I.conv.get(key(x, y)); if (o !== c) P.push('Conveyors ' + (c.tag || c.id) + ' and ' + (o.tag || o.id) + ' overlap'); if (x < 0 || y < 0 || x >= sc.w || y >= sc.h) { P.push('Conveyor ' + (c.tag || c.id) + ' runs off the floor'); break; } }
    for (const p of I.push) { const d = DV[p.dir || 0]; if (!I.conv.get(key(p.x + d[0], p.y + d[1]))) P.push('Pusher ' + (p.tag || p.id) + ' is not facing a conveyor (rotate it)'); if (I.conv.get(key(p.x, p.y))) P.push('Pusher ' + (p.tag || p.id) + ' stands on a conveyor - put it beside the belt'); }
    for (const e of I.emit) if (!I.conv.get(key(e.x, e.y))) P.push('Emitter ' + (e.tag || e.id) + ' is not above a conveyor (boxes will fall on the floor)');
    for (const s of I.stops) if (!I.conv.get(key(s.x, s.y))) P.push('Stopper ' + (s.tag || s.id) + ' is not on a conveyor');
    return Array.from(new Set(P));
  };

  // ------------------------------------------------------------------ plant model
  function rng(seed) { let a = (seed >>> 0) || 7; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function plateRect(p, e) {
    // returns {x0,x1,y0,y1} of the pusher plate (in cells) for extension e
    const d = DV[p.dir || 0], cx = p.x + 0.5, cy = p.y + 0.5;
    const base = 0.5 - 0.12, front = 0.5 + e * 1.1;
    const a0 = Math.min(base, front), a1 = Math.max(base, front);
    if (d[0]) { const xs = [cx + d[0] * a0, cx + d[0] * a1]; return { x0: Math.min(...xs), x1: Math.max(...xs), y0: cy - 0.45, y1: cy + 0.45, front: cx + d[0] * front }; }
    const ys = [cy + d[1] * a0, cy + d[1] * a1];
    return { x0: cx - 0.45, x1: cx + 0.45, y0: Math.min(...ys), y1: Math.max(...ys), front: cy + d[1] * front };
  }
  F.plateRect = plateRect;
  const overlapR = (b, x, y, r) => x + HALF > r.x0 && x - HALF < r.x1 && y + HALF > r.y0 && y - HALF < r.y1;
  const P = {
    title: 'Factory',
    defaults: { scene: null },
    inputs(c) { const sc = c.scene; const out = []; for (const r of roles(sc)) if (INK.includes(r.kind)) out.push(r.role); return out; },
    create(c) {
      const I = index(c.scene);
      return { I, boxes: [], nextId: 1, t: 0, cs: {}, cp: {}, pe: {}, su: {}, et: {}, en: {}, eh: {}, last: {}, rnd: rng(12345), v: { fed: 0, fell: 0, delivered: 0, conflictMs: 0, onBelt: 0 } };
    },
    sense(c, st, io) {
      const I = st.I;
      for (const o of I.eyes) {
        const ax = eyeAxis(o, I), cx = o.x + 0.5, cy = o.y + 0.5;
        const hit = st.boxes.some((b) => !b.floor && match(o.kind, b.k) && (ax === 'y' ? Math.abs(b.x - cx) < HALF && b.y > o.y - HALF && b.y < o.y + 1 + HALF : Math.abs(b.y - cy) < HALF && b.x > o.x - HALF && b.x < o.x + 1 + HALF));
        if (hit && !st.eh[o.id] && o.tag) st.v['cnt_' + o.tag] = (st.v['cnt_' + o.tag] || 0) + 1;
        st.eh[o.id] = hit;
        io.set(o.id + '.eye', o.nc ? (hit ? 0 : 1) : (hit ? 1 : 0));
      }
      for (const p of I.push) { const e = st.pe[p.id] || 0; io.set(p.id + '.out', e >= 0.97 ? 1 : 0); io.set(p.id + '.in', e <= 0.03 ? 1 : 0); }
    },
    step(c, st, io, dt) {
      const I = st.I, s = dt / 1000, sc = c.scene;
      st.t += dt;
      for (const cv of I.convs) {
        const run = cv.always || io.out(cv.id + '.run') ? 1 : 0, rev = cv.revTag && io.out(cv.id + '.rev') ? 1 : 0;
        let sp = 0;
        if (run && rev) st.v.conflictMs += dt; else if (run) sp = cv.speed || 1; else if (rev) sp = -(cv.speed || 1);
        st.cs[cv.id] = sp;
        st.cp[cv.id] = (st.cp[cv.id] || 0) + sp * s;
        if (sp && cv.tag) st.v['run_' + cv.tag] = (st.v['run_' + cv.tag] || 0) + dt;
      }
      for (const p of I.push) {
        const on = p.tag && io.out(p.id + '.ext');
        const e0 = st.pe[p.id] || 0, e = clamp(e0 + (on ? 1 : -1) * s / (p.time || 0.4), 0, 1);
        if (e0 < 0.5 && e >= 0.5 && p.tag) st.v['push_' + p.tag] = (st.v['push_' + p.tag] || 0) + 1;
        st.pe[p.id] = e;
      }
      for (const g of I.stops) { const o = g.tag ? (io.out(g.id + '.up') ? 1 : 0) : 0; st.su[g.id] = g.inv ? 1 - o : o; }
      for (const e of I.emit) {
        if (e.tag && !io.out(e.id + '.on')) continue;
        if (st.et[e.id] === undefined) st.et[e.id] = e.first !== undefined ? e.first : 0.5;
        st.et[e.id] -= s;
        st.en[e.id] = st.en[e.id] || 0;
        if (st.et[e.id] > 0 || (e.max && st.en[e.id] >= e.max)) continue;
        const cx = e.x + 0.5, cy = e.y + 0.5;
        if (st.boxes.some((b) => !b.floor && Math.abs(b.x - cx) < 0.68 && Math.abs(b.y - cy) < 0.68)) { st.et[e.id] = 0.05; continue; }
        const pat = (e.pattern || 'S').toUpperCase().replace(/[^STRM?]/g, '') || 'S';
        let k = pat[st.en[e.id] % pat.length];
        if (k === '?') k = 'STRM'[Math.floor(st.rnd() * 4)];
        st.boxes.push({ id: st.nextId++, x: cx, y: cy, k, floor: false, ft: 0, push: 0 });
        st.en[e.id]++; st.v.fed++;
        st.et[e.id] = e.every || 3;
      }
      // boxes on belts: front boxes first
      const live = st.boxes.filter((b) => !b.floor && !b.gone);
      const vel = new Map();
      for (const b of live) {
        const cv = I.conv.get(key(Math.floor(b.x), Math.floor(b.y)));
        if (!cv) { vel.set(b, null); continue; }
        const sp = st.cs[cv.id] || 0, d = DV[cv.dir || 0];
        let vx = d[0] * sp, vy = d[1] * sp;
        if (sp && b.push <= 0) {
          if (d[0]) vy += clamp((Math.floor(b.y) + 0.5 - b.y) * 4, -1, 1) * Math.abs(sp) * 0.8;
          else vx += clamp((Math.floor(b.x) + 0.5 - b.x) * 4, -1, 1) * Math.abs(sp) * 0.8;
        }
        vel.set(b, [vx, vy, cv]);
      }
      live.sort((a, b) => { const va = vel.get(a), vb = vel.get(b); return (vb ? b.x * vb[0] + b.y * vb[1] : 0) - (va ? a.x * va[0] + a.y * va[1] : 0); });
      for (const b of live) {
        const v = vel.get(b);
        if (!v) continue;
        const [vx, vy] = v;
        if (!vx && !vy) continue;
        let nx = b.x + vx * s, ny = b.y + vy * s;
        let blocked = false;
        for (const o of live) {
          if (o === b) continue;
          if (Math.abs(nx - o.x) < 2 * HALF + 0.02 && Math.abs(ny - o.y) < 2 * HALF + 0.02 && ((o.x - b.x) * vx + (o.y - b.y) * vy) > 0) { blocked = true; break; }
        }
        if (!blocked) for (const p of I.push) {
          const e = st.pe[p.id] || 0; if (e < 0.02) continue;
          const r = plateRect(p, e);
          if (overlapR(b, nx, ny, r) && !overlapR(b, b.x, b.y, r)) { blocked = true; break; }
        }
        if (blocked) continue;
        for (const g of I.stops) {
          if (!st.su[g.id]) continue;
          const gc = I.conv.get(key(g.x, g.y)); if (!gc) continue;
          const horiz = DV[gc.dir || 0][0] !== 0;
          if (horiz && Math.abs(vx) > 1e-6 && Math.abs(b.y - (g.y + 0.5)) < 0.5) {
            const blade = g.x + 0.5, sg = Math.sign(vx);
            const f0 = b.x + sg * HALF, f1 = nx + sg * HALF;
            if (sg * (blade - f0) >= -1e-6 && sg * (f1 - blade) > 0) nx = blade - sg * HALF;
          } else if (!horiz && Math.abs(vy) > 1e-6 && Math.abs(b.x - (g.x + 0.5)) < 0.5) {
            const blade = g.y + 0.5, sg = Math.sign(vy);
            const f0 = b.y + sg * HALF, f1 = ny + sg * HALF;
            if (sg * (blade - f0) >= -1e-6 && sg * (f1 - blade) > 0) ny = blade - sg * HALF;
          }
        }
        b.x = nx; b.y = ny;
      }
      // pushers move boxes
      for (const p of I.push) {
        const e = st.pe[p.id] || 0; if (e < 0.02) continue;
        const r = plateRect(p, e), d = DV[p.dir || 0];
        for (const b of live) {
          if (!overlapR(b, b.x, b.y, r)) continue;
          if (d[0]) b.x = d[0] > 0 ? Math.max(b.x, r.front + HALF) : Math.min(b.x, r.front - HALF);
          else b.y = d[1] > 0 ? Math.max(b.y, r.front + HALF) : Math.min(b.y, r.front - HALF);
          b.push = 0.3;
        }
      }
      // supports: bins, belts, floor
      for (const b of live) {
        if (b.push > 0) b.push -= s;
        const cx = Math.floor(b.x), cy = Math.floor(b.y);
        let bin = I.bin.get(key(cx, cy));
        const onBelt = I.conv.get(key(cx, cy));
        if (!bin && !onBelt) bin = I.bins.find((q) => b.x > q.x - 0.35 && b.x < q.x + 1.35 && b.y > q.y - 0.35 && b.y < q.y + 1.35); // hopper mouth
        if (bin) { absorb(st, bin, b); continue; }
        if (!onBelt) { b.floor = true; b.ft = 0; st.v.fell++; }
        if (b.x < -1 || b.y < -1 || b.x > sc.w + 1 || b.y > sc.h + 1) b.gone = true;
      }
      for (const b of st.boxes) if (b.floor) { b.ft += s; if (b.ft > 6) b.gone = true; }
      st.boxes = st.boxes.filter((b) => !b.gone);
      st.v.onBelt = st.boxes.filter((b) => !b.floor).length;
    },
    actions: [{ id: 'take', label: 'Take boxes off belt ends' }, { id: 'clear', label: 'Remove all boxes' }, { id: 'drop', label: 'Drop a box at each emitter' }],
    act(c, st, id) {
      const I = st.I;
      if (id === 'clear') st.boxes = [];
      else if (id === 'take') {
        st.boxes = st.boxes.filter((b) => {
          if (b.floor) return true;
          const cv = I.conv.get(key(Math.floor(b.x), Math.floor(b.y))); if (!cv) return true;
          const cl = F.cells(cv), last = cl[cl.length - 1], d = DV[cv.dir || 0];
          const ex = last[0] + 0.5 + d[0] * 0.5, ey = last[1] + 0.5 + d[1] * 0.5;
          if ((ex - b.x) * d[0] + (ey - b.y) * d[1] < 1.5) { st.v.taken = (st.v.taken || 0) + 1; return false; }
          return true;
        });
      } else if (id === 'drop') {
        for (const e of I.emit) { const cx = e.x + 0.5, cy = e.y + 0.5; if (!st.boxes.some((b) => !b.floor && Math.abs(b.x - cx) < 0.68 && Math.abs(b.y - cy) < 0.68)) { st.boxes.push({ id: st.nextId++, x: cx, y: cy, k: ((e.pattern || 'S').toUpperCase().replace(/[^STRM]/g, '') || 'S')[0], floor: false, ft: 0, push: 0 }); st.v.fed++; } }
      }
    },
    view(c, labels) { return liveView(c.scene, labels); },
  };
  function match(kind, k) { return !kind || kind === 'any' ? true : kind === 'tall' ? k === 'T' : kind === 'red' ? k === 'R' : kind === 'metal' ? k === 'M' : true; }
  function absorb(st, bin, b) {
    b.gone = true;
    const n = binName(bin);
    st.v.delivered++;
    st.v['in_' + n] = (st.v['in_' + n] || 0) + 1;
    st.v['in_' + n + '_' + b.k] = (st.v['in_' + n + '_' + b.k] || 0) + 1;
    if (st.last[n] !== undefined) { const g = st.t - st.last[n]; st.v['gap_' + n] = st.v['gap_' + n] === undefined ? g : Math.min(st.v['gap_' + n], g); }
    st.last[n] = st.t;
  }
  F.P = P;
  F.binName = binName;
  if (G.LLPlants) G.LLPlants.P.factory = P;

  // ------------------------------------------------------------------ 2D drawing (shared by the live view and the editor)
  const CP = 36; // px per cell
  F.CP = CP;
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const BOXC = { S: '#c9a066', T: '#a8783e', R: '#d0402f', M: '#8fa3b8' };
  F.BOXC = BOXC;
  function svgScene(sc, o) {
    o = o || {};
    const W = sc.w * CP, H = sc.h * CP, I = index(sc);
    let s = '<rect x="0" y="0" width="' + W + '" height="' + H + '" fill="#dfe3e6"/>';
    for (let x = 0; x <= sc.w; x++) s += '<line x1="' + x * CP + '" y1="0" x2="' + x * CP + '" y2="' + H + '" stroke="#c6ccd1" stroke-width="1"/>';
    for (let y = 0; y <= sc.h; y++) s += '<line x1="0" y1="' + y * CP + '" x2="' + W + '" y2="' + y * CP + '" stroke="#c6ccd1" stroke-width="1"/>';
    const lab = (x, y, t, a) => '<text x="' + x + '" y="' + y + '" font-size="9" text-anchor="' + (a || 'middle') + '" fill="#123" style="paint-order:stroke" stroke="#fff" stroke-width="2.5">' + esc(t) + '</text>';
    const order = ['bin', 'conv', 'stop', 'eye', 'push', 'emit', 'light'];
    for (const t of order) for (const ob of sc.objs.filter((q) => q.t === t)) {
      const sel = o.sel === ob.id;
      const X = ob.x * CP, Y = ob.y * CP;
      let g = '';
      if (t === 'conv') {
        const cl = F.cells(ob), d = DV[ob.dir || 0];
        const xs = cl.map((c) => c[0]), ys = cl.map((c) => c[1]);
        const x0 = Math.min(...xs) * CP, y0 = Math.min(...ys) * CP, w = (Math.max(...xs) - Math.min(...xs) + 1) * CP, hh = (Math.max(...ys) - Math.min(...ys) + 1) * CP;
        const horiz = !!d[0];
        g += '<rect x="' + (x0 + (horiz ? 0 : 3)) + '" y="' + (y0 + (horiz ? 3 : 0)) + '" width="' + (w - (horiz ? 0 : 6)) + '" height="' + (hh - (horiz ? 6 : 0)) + '" fill="#3567a6" rx="2"/>';
        g += '<rect data-k="cv_' + ob.id + '" x="' + (x0 + (horiz ? 0 : 6)) + '" y="' + (y0 + (horiz ? 6 : 0)) + '" width="' + (w - (horiz ? 0 : 12)) + '" height="' + (hh - (horiz ? 12 : 0)) + '" fill="#34383d"/>';
        let ch = '';
        for (const [cx, cy] of cl) { const mx = (cx + 0.5) * CP, my = (cy + 0.5) * CP; const ang = (ob.dir || 0) * 90; ch += '<path d="M-5,-7 L4,0 L-5,7" transform="translate(' + mx + ',' + my + ') rotate(' + ang + ')" fill="none" stroke="#8a9096" stroke-width="2"/>'; }
        g += '<g data-k="ch_' + ob.id + '">' + ch + '</g>';
        const st0 = cl[0];
        g += '<rect x="' + ((st0[0] + 0.5) * CP - d[0] * CP * 0.5 - 5 + (d[1] ? CP * 0.42 : 0)) + '" y="' + ((st0[1] + 0.5) * CP - d[1] * CP * 0.5 - 5 + (d[0] ? CP * 0.42 : 0)) + '" width="10" height="10" fill="#777" stroke="#333"/>';
        if (ob.tag || ob.always) g += lab(x0 + w / 2, y0 + (horiz ? 11 : hh / 2), (ob.tag || 'always on') + (ob.revTag ? ' / ' + ob.revTag : ''));
        if (sel) g += '<rect x="' + (x0 - 2) + '" y="' + (y0 - 2) + '" width="' + (w + 4) + '" height="' + (hh + 4) + '" fill="none" stroke="#ff8c00" stroke-width="2.5" stroke-dasharray="5 3"/>';
      } else {
        if (t === 'bin') g += '<rect x="' + (X + 3) + '" y="' + (Y + 3) + '" width="' + (CP - 6) + '" height="' + (CP - 6) + '" fill="#a6844f" stroke="#5c4320" stroke-width="2"/><rect x="' + (X + 8) + '" y="' + (Y + 8) + '" width="' + (CP - 16) + '" height="' + (CP - 16) + '" fill="#6b5130"/><text data-k="bn_' + ob.id + '" x="' + (X + CP / 2) + '" y="' + (Y + CP / 2 + 4) + '" font-size="11" font-weight="bold" text-anchor="middle" fill="#fff">0</text>' + lab(X + CP / 2, Y + CP + 9, binName(ob));
        else if (t === 'emit') g += '<rect x="' + (X + 2) + '" y="' + (Y + 2) + '" width="' + (CP - 4) + '" height="' + (CP - 4) + '" fill="rgba(120,180,90,0.35)" stroke="#3d7a22" stroke-width="2" stroke-dasharray="4 2"/><text x="' + (X + CP / 2) + '" y="' + (Y + 13) + '" font-size="9" font-weight="bold" text-anchor="middle" fill="#245010">EMIT</text>' + lab(X + CP / 2, Y + CP - 4, (ob.pattern || 'S') + ' / ' + (ob.every || 3) + 's');
        else if (t === 'eye') {
          const ax = eyeAxis(ob, I), cx = X + CP / 2, cy = Y + CP / 2;
          const col = { any: '#f0c000', tall: '#ff7a00', red: '#c040ff', metal: '#20a0c0' }[ob.kind || 'any'];
          if (ax === 'y') g += '<rect x="' + (cx - 4) + '" y="' + (Y - 4) + '" width="8" height="7" fill="' + col + '" stroke="#333"/><rect x="' + (cx - 3) + '" y="' + (Y + CP - 3) + '" width="6" height="6" fill="#ddd" stroke="#333"/><line data-k="ey_' + ob.id + '" x1="' + cx + '" y1="' + (Y + 3) + '" x2="' + cx + '" y2="' + (Y + CP - 3) + '" stroke="#e44" stroke-width="1" stroke-dasharray="3 2" opacity="0.5"/>';
          else g += '<rect x="' + (X - 4) + '" y="' + (cy - 4) + '" width="7" height="8" fill="' + col + '" stroke="#333"/><rect x="' + (X + CP - 3) + '" y="' + (cy - 3) + '" width="6" height="6" fill="#ddd" stroke="#333"/><line data-k="ey_' + ob.id + '" x1="' + (X + 3) + '" y1="' + cy + '" x2="' + (X + CP - 3) + '" y2="' + cy + '" stroke="#e44" stroke-width="1" stroke-dasharray="3 2" opacity="0.5"/>';
          if (ob.tag) g += lab(ax === 'y' ? cx + 2 : X + CP / 2, ax === 'y' ? Y - 7 : cy - 7, ob.tag);
        } else if (t === 'push') {
          const d = DV[ob.dir || 0], cx = X + CP / 2, cy = Y + CP / 2;
          g += '<rect x="' + (X + 6) + '" y="' + (Y + 6) + '" width="' + (CP - 12) + '" height="' + (CP - 12) + '" fill="#6a8fb8" stroke="#234" rx="3"/>';
          g += '<path d="M-4,-5 L4,0 L-4,5" transform="translate(' + cx + ',' + cy + ') rotate(' + (ob.dir || 0) * 90 + ')" fill="#fff"/>';
          g += '<rect data-k="pp_' + ob.id + '" x="0" y="0" width="0" height="0" fill="#9cf" stroke="#234"/>';
          if (ob.tag) g += d[1] ? lab(cx, d[1] > 0 ? Y - 3 : Y + CP + 9, ob.tag) : lab(cx, Y - 3, ob.tag);
        } else if (t === 'stop') {
          const gc = I.conv.get(key(ob.x, ob.y)), horiz = !gc || DV[gc.dir || 0][0] !== 0;
          g += horiz ? '<rect data-k="sg_' + ob.id + '" x="' + (X + CP / 2 - 2.5) + '" y="' + (Y + 4) + '" width="5" height="' + (CP - 8) + '" fill="#999" stroke="#333"/>' : '<rect data-k="sg_' + ob.id + '" x="' + (X + 4) + '" y="' + (Y + CP / 2 - 2.5) + '" width="' + (CP - 8) + '" height="5" fill="#999" stroke="#333"/>';
          if (ob.tag) g += lab(X + CP / 2, Y + CP + 9, ob.tag);
        } else if (t === 'light') {
          g += '<circle cx="' + (X + CP / 2) + '" cy="' + (Y + CP / 2) + '" r="14" fill="#444" stroke="#222"/>';
          [['r', '#e33', -8], ['a', '#fb0', 0], ['g', '#3c3', 8]].forEach(([k, c, dx]) => { g += '<circle data-k="lt_' + ob.id + k + '" cx="' + (X + CP / 2 + dx) + '" cy="' + (Y + CP / 2) + '" r="3.6" fill="#555" data-on="' + c + '"/>'; });
          g += lab(X + CP / 2, Y + CP + 9, [ob.red, ob.amber, ob.green].filter(Boolean).join('/') || 'light');
        }
        if (sel) g += '<rect x="' + (X - 1) + '" y="' + (Y - 1) + '" width="' + (CP + 2) + '" height="' + (CP + 2) + '" fill="none" stroke="#ff8c00" stroke-width="2.5" stroke-dasharray="5 3"/>';
      }
      if (ob.lock && o.edit) g += '<text x="' + (X + 3) + '" y="' + (Y + 10) + '" font-size="9">\ud83d\udd12</text>';
      s += '<g data-id="' + ob.id + '">' + g + '</g>';
    }
    s += '<g data-k="boxes"></g>';
    if (o.ghost) s += o.ghost;
    return { W, H, s };
  }
  F.svgScene = svgScene;
  function applyDyn(q, sc, st, io) {
    if (!st) return;
    const I = st.I;
    for (const cv of I.convs) { const r = q('cv_' + cv.id); if (r) r.setAttribute('fill', st.cs[cv.id] ? '#2f3c33' : '#34383d'); const ch = q('ch_' + cv.id); if (ch) ch.setAttribute('stroke-opacity', '1'); if (ch) { for (const p of ch.children) p.setAttribute('stroke', st.cs[cv.id] > 0 ? '#5fd35f' : st.cs[cv.id] < 0 ? '#f0a030' : '#8a9096'); } }
    for (const e of I.eyes) { const l = q('ey_' + e.id); if (l) { const hit = st.eh[e.id]; l.setAttribute('stroke-width', hit ? 3 : 1); l.setAttribute('opacity', hit ? 1 : 0.5); l.setAttribute('stroke-dasharray', hit ? '' : '3 2'); } }
    for (const p of I.push) { const r = q('pp_' + p.id); if (!r) continue; const e = st.pe[p.id] || 0; const R = plateRect(p, e); const d = DV[p.dir || 0]; const tw = 0.14; let x0 = R.x0, x1 = R.x1, y0 = R.y0, y1 = R.y1; if (d[0]) { if (d[0] > 0) x0 = Math.max(x0, x1 - tw); else x1 = Math.min(x1, x0 + tw); } else { if (d[1] > 0) y0 = Math.max(y0, y1 - tw); else y1 = Math.min(y1, y0 + tw); } r.setAttribute('x', x0 * CP); r.setAttribute('y', y0 * CP); r.setAttribute('width', Math.max(1, (x1 - x0) * CP)); r.setAttribute('height', Math.max(1, (y1 - y0) * CP)); r.setAttribute('fill', e > 0.03 ? '#4aa3ff' : '#9cf'); }
    for (const g of I.stops) { const r = q('sg_' + g.id); if (r) r.setAttribute('fill', st.su[g.id] ? '#e33' : '#999'); }
    for (const b of I.bins) { const t = q('bn_' + b.id); if (t) t.textContent = String(st.v['in_' + binName(b)] || 0); }
    for (const l of I.lights) for (const k of ['r', 'a', 'g']) { const c = q('lt_' + l.id + k); const role = l.id + '.' + k; if (c) c.setAttribute('fill', io && io.out(role) ? c.getAttribute('data-on') : '#555'); }
    const bx = q('boxes');
    if (bx) {
      let s = '';
      for (const b of st.boxes) {
        const w = HALF * 2 * CP, x = (b.x - HALF) * CP, y = (b.y - HALF) * CP;
        s += '<rect x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + w + '" height="' + w + '" fill="' + BOXC[b.k] + '" stroke="' + (b.floor ? '#c00' : '#432') + '" stroke-width="' + (b.floor ? 2 : 1) + '"' + (b.floor ? ' opacity="0.7"' : '') + '/>';
        if (b.k === 'T') s += '<rect x="' + (x + 4).toFixed(1) + '" y="' + (y + 4).toFixed(1) + '" width="' + (w - 8) + '" height="' + (w - 8) + '" fill="none" stroke="#5a3d18"/>';
      }
      bx.innerHTML = s;
    }
  }
  F.applyDyn = applyDyn;
  function liveView(sc) {
    const d = document.createElement('div');
    const r = svgScene(sc, {});
    d.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + r.W + ' ' + (r.H + 16) + '" preserveAspectRatio="xMidYMid meet" class="plantsvg">' + r.s + '<text data-k="info" x="4" y="' + (r.H + 12) + '" font-size="10" fill="#333"></text></svg>';
    const el = d.firstChild;
    const q = (k) => el.querySelector('[data-k="' + k + '"]');
    return { el, update(st, io) { applyDyn(q, sc, st, io); const t = q('info'); if (t) t.textContent = infoText(st); } };
  }
  function infoText(st) { return 'Boxes fed ' + st.v.fed + '   on belts ' + st.v.onBelt + '   in bins ' + st.v.delivered + (st.v.fell ? '   fell on the floor ' + st.v.fell : '') + (st.v.conflictMs ? '   RUN + REVERSE CONFLICT' : ''); }
  F.infoText = infoText;

  // ------------------------------------------------------------------ scene editor
  // F.editor({ scene, h, readOnly(): bool, onChange(), flash(msg), confirm(title, text, yes), resetScene(), sandbox })
  let ED = null;
  F.tool = 'select';
  F.setTool = function (t) { F.tool = t; if (ED) ED.render(); };
  F.editor = function (o) {
    const h = o.h;
    const sc = o.scene;
    const E = ED = { sel: null, drag: null, undo: [], redo: [], o };
    const el = h('div', { class: 'fb-ed' });
    const bar = h('div', { class: 'fb-bar' });
    const svgBox = h('div', { class: 'fb-svg' });
    const props = h('div', { class: 'fb-props' });
    el.append(bar, h('div', { class: 'fb-body' }, svgBox, props));
    let svg = null, q = null;
    const ro = () => !!o.readOnly();
    function snap() { E.undo.push(JSON.stringify(sc)); if (E.undo.length > 60) E.undo.shift(); E.redo = []; }
    function restore(js) { const v = JSON.parse(js); for (const k of Object.keys(sc)) delete sc[k]; Object.assign(sc, v); }
    E.undoOp = () => { if (ro() || !E.undo.length) return; E.redo.push(JSON.stringify(sc)); restore(E.undo.pop()); E.sel = null; changed(); };
    E.redoOp = () => { if (ro() || !E.redo.length) return; E.undo.push(JSON.stringify(sc)); restore(E.redo.pop()); E.sel = null; changed(); };
    function changed() { E.render(); o.onChange(); }
    const byId = (id) => sc.objs.find((x) => x.id === id);
    function uniq(base) { const used = new Set(); for (const r of roles(sc)) used.add(r.tag); for (const p of sc.panel) used.add(p.tag); for (const b of sc.objs) if (b.t === 'bin') used.add(b.name); let n = 1; while (used.has(base + n)) n++; return base + n; }
    function place(t, x, y) {
      const ob = Object.assign({ id: 'o' + (sc.nextId = (sc.nextId || sc.objs.length + 1)) }, F.TYPES[t].def(), { t, x, y });
      sc.nextId++;
      while (sc.objs.some((z) => z.id === ob.id)) ob.id = 'o' + (sc.nextId++);
      const I = index(sc);
      if (t === 'conv') ob.tag = uniq('Conveyor');
      else if (t === 'eye') ob.tag = uniq('PE');
      else if (t === 'push') { ob.tag = uniq('Pusher'); const near = [0, 1, 2, 3].find((d) => I.conv.get(key(x + DV[d][0], y + DV[d][1]))); if (near !== undefined) ob.dir = near; }
      else if (t === 'stop') ob.tag = uniq('Stopper');
      else if (t === 'bin') ob.name = uniq('Bin');
      else if (t === 'light') { ob.green = uniq('Green_Light'); }
      snap();
      sc.objs.push(ob);
      E.sel = ob.id;
      if (!o.keepTool) F.tool = 'select';
      changed();
    }
    function cellAt(ev) {
      const pt = svg.createSVGPoint(); pt.x = ev.clientX; pt.y = ev.clientY;
      const p = pt.matrixTransform(svg.getScreenCTM().inverse());
      return [Math.floor(p.x / CP), Math.floor(p.y / CP), p.x / CP, p.y / CP];
    }
    function hit(cx, cy) {
      const cand = sc.objs.filter((b) => F.cells(b).some(([x, y]) => x === cx && y === cy));
      const pri = ['light', 'emit', 'eye', 'stop', 'push', 'bin', 'conv'];
      cand.sort((a, b) => pri.indexOf(a.t) - pri.indexOf(b.t));
      if (E.sel && cand.length > 1) { const i = cand.findIndex((c) => c.id === E.sel); if (i >= 0 && E.cycle) return cand[(i + 1) % cand.length]; }
      return cand[0] || null;
    }
    E.render = function () {
      // toolbar
      bar.innerHTML = '';
      const tb = (lbl, title, on, fn, dis) => { const b = h('button', { type: 'button', class: 'b' + (on ? ' on' : ''), title, disabled: dis ? true : null }, lbl); b.addEventListener('click', fn); bar.append(b); return b; };
      tb('\u2196 Select', 'Select and drag objects', F.tool === 'select', () => F.setTool('select'));
      for (const t of F.ORDER) tb('+ ' + F.TYPES[t].short, F.TYPES[t].tip + ' Click a floor cell to place it.', F.tool === t, () => F.setTool(t), ro());
      bar.append(h('span', { class: 'tb-sep' }));
      const s0 = E.sel && byId(E.sel);
      tb('\u21bb Rotate', 'Rotate the selected object (R)', false, rotate, ro() || !s0 || s0.lock || !['conv', 'push'].includes(s0.t));
      tb('\u2716 Delete', 'Delete the selected object (Del)', false, del, ro() || !s0 || s0.lock);
      tb('Undo', 'Undo scene change (Ctrl+Z)', false, E.undoOp, ro() || !E.undo.length);
      tb('Redo', 'Redo (Ctrl+Y)', false, E.redoOp, ro() || !E.redo.length);
      if (o.resetScene) tb(o.sandbox ? 'Clear / reset scene...' : 'Reset scene...', 'Go back to the starting scene of this exercise', false, () => o.resetScene(), ro());
      if (ro()) bar.append(h('span', { class: 'fb-ro' }, 'Online: the scene is running. Go Offline to edit it.'));
      // svg
      const r = svgScene(sc, { sel: E.sel, edit: true });
      svgBox.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + r.W + ' ' + r.H + '" width="' + r.W + '" height="' + r.H + '" class="fb-canvas' + (F.tool !== 'select' ? ' placing' : '') + '">' + r.s + '<rect data-k="hover" x="0" y="0" width="' + CP + '" height="' + CP + '" fill="rgba(255,140,0,0.25)" stroke="#ff8c00" visibility="hidden" pointer-events="none"/></svg>';
      svg = svgBox.firstChild;
      q = (k) => svg.querySelector('[data-k="' + k + '"]');
      svg.addEventListener('pointerdown', down);
      svg.addEventListener('pointermove', move);
      svg.addEventListener('pointerup', up);
      svg.addEventListener('pointerleave', () => { const hv = q('hover'); if (hv) hv.setAttribute('visibility', 'hidden'); });
      if (E.liveSt) applyDyn(q, sc, E.liveSt, E.liveIo);
      renderProps();
    };
    function down(ev) {
      const ae = document.activeElement;
      if (ae && ae !== document.body && ae.blur) { ae.blur(); if (svg !== svgBox.firstChild) return; } // commit an edited field first
      if (ro()) return;
      const [cx, cy, fx, fy] = cellAt(ev);
      if (cx < 0 || cy < 0 || cx >= sc.w || cy >= sc.h) return;
      if (F.tool !== 'select') { place(F.tool, cx, cy); return; }
      E.cycle = E.lastCell && E.lastCell[0] === cx && E.lastCell[1] === cy;
      E.lastCell = [cx, cy];
      const ob = hit(cx, cy);
      E.sel = ob ? ob.id : null;
      if (ob && !ob.lock) { E.drag = { id: ob.id, x0: ob.x, y0: ob.y, cx, cy, moved: false }; svg.setPointerCapture(ev.pointerId); }
      void fx; void fy;
      E.render();
    }
    function move(ev) {
      const [cx, cy] = cellAt(ev);
      if (!E.drag) { const hv = q('hover'); if (hv && F.tool !== 'select' && !ro()) { hv.setAttribute('x', cx * CP); hv.setAttribute('y', cy * CP); hv.setAttribute('visibility', 'visible'); } return; }
      const ob = byId(E.drag.id); if (!ob) return;
      const nx = clamp(E.drag.x0 + cx - E.drag.cx, 0, sc.w - 1), ny = clamp(E.drag.y0 + cy - E.drag.cy, 0, sc.h - 1);
      if (nx !== ob.x || ny !== ob.y) {
        if (!E.drag.moved) { snap(); E.drag.moved = true; }
        ob.x = nx; ob.y = ny;
        const r = svgScene(sc, { sel: E.sel, edit: true });
        svg.innerHTML = r.s + '<rect data-k="hover" x="0" y="0" width="' + CP + '" height="' + CP + '" fill="none" visibility="hidden"/>';
      }
    }
    function up() { if (E.drag) { const m = E.drag.moved; E.drag = null; if (m) changed(); } }
    function rotate() { const ob = E.sel && byId(E.sel); if (!ob || ob.lock || ro() || !['conv', 'push'].includes(ob.t)) return; snap(); ob.dir = ((ob.dir || 0) + 1) % 4; changed(); }
    function del() { const ob = E.sel && byId(E.sel); if (!ob || ob.lock || ro()) return; snap(); sc.objs = sc.objs.filter((x) => x !== ob); E.sel = null; changed(); }
    E.key = function (ev) {
      const k = ev.key;
      if (ev.ctrlKey && (k === 'z' || k === 'Z')) { ev.preventDefault(); E.undoOp(); return true; }
      if (ev.ctrlKey && (k === 'y' || k === 'Y')) { ev.preventDefault(); E.redoOp(); return true; }
      if (k === 'Delete' || k === 'Backspace') { ev.preventDefault(); del(); return true; }
      if (k === 'r' || k === 'R') { rotate(); return true; }
      if (k === 'Escape') { F.tool = 'select'; E.sel = null; E.render(); return true; }
      const arrows = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
      if (arrows[k]) { const ob = E.sel && byId(E.sel); if (ob && !ob.lock && !ro()) { ev.preventDefault(); snap(); ob.x = clamp(ob.x + arrows[k][0], 0, sc.w - 1); ob.y = clamp(ob.y + arrows[k][1], 0, sc.h - 1); changed(); } return true; }
      return false;
    };
    // ---- properties panel
    function field(label, inp, tip) { return h('label', { class: 'fb-f', title: tip || '' }, h('span', null, label), inp); }
    function txt(ob, k, ph, lock) {
      const i = h('input', { type: 'text', value: ob[k] || '', placeholder: ph || '(none)', spellcheck: 'false', disabled: lock || ro() ? true : null });
      i.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') i.blur(); });
      i.addEventListener('change', () => { const v = i.value.trim(); if (v && !ID_RE.test(v)) { o.flash('"' + v + '" is not a valid name: letters, digits and _, starting with a letter.'); i.value = ob[k] || ''; return; } snap(); ob[k] = v; changed(); });
      return i;
    }
    function num(ob, k, min, max, step, lock) {
      const i = h('input', { type: 'number', value: ob[k], min, max, step, disabled: lock || ro() ? true : null });
      i.addEventListener('keydown', (e) => e.stopPropagation());
      i.addEventListener('change', () => { let v = parseFloat(i.value); if (!isFinite(v)) v = ob[k]; v = clamp(v, min, max); snap(); ob[k] = v; changed(); });
      return i;
    }
    function sel(ob, k, opts, lock) {
      const s = h('select', { disabled: lock || ro() ? true : null }, Object.entries(opts).map(([v, l]) => h('option', { value: v }, l)));
      s.value = String(ob[k] === undefined ? Object.keys(opts)[0] : ob[k]);
      s.addEventListener('change', () => { snap(); ob[k] = /^\d+$/.test(s.value) ? +s.value : s.value; changed(); });
      return s;
    }
    function chk(ob, k, lock) { const c = h('input', { type: 'checkbox', disabled: lock || ro() ? true : null }); c.checked = !!ob[k]; c.addEventListener('change', () => { snap(); ob[k] = c.checked; changed(); }); return c; }
    const DIRS = { 0: '\u2192 East', 1: '\u2193 South', 2: '\u2190 West', 3: '\u2191 North' };
    function renderProps() {
      props.innerHTML = '';
      const ob = E.sel && byId(E.sel);
      if (ob) {
        const T = F.TYPES[ob.t], L = !!ob.lock;
        props.append(h('div', { class: 'fb-ph' }, T.label + (L ? '  \ud83d\udd12 part of the exercise' : '')), h('div', { class: 'fb-tip' }, T.tip));
        const add = (...x) => props.append(...x);
        if (ob.t === 'conv') add(field('Run tag (output)', txt(ob, 'tag', 'e.g. Conveyor1', L)), field('Reverse tag (output)', txt(ob, 'revTag', '(optional)', L)), field('Length (cells)', num(ob, 'len', 1, 30, 1, L)), field('Direction', sel(ob, 'dir', DIRS, L)), field('Speed (cells/s)', num(ob, 'speed', 0.25, 3, 0.25, L)), field('Always running', chk(ob, 'always', L), 'Runs without a PLC output (handy for feeding a scene)'));
        else if (ob.t === 'emit') add(field('Every (s)', num(ob, 'every', 0.5, 60, 0.5, L)), field('First box after (s)', num(ob, 'first', 0, 60, 0.5, L)), field('Pattern', txt2(ob, L), 'S = box, T = tall box, R = red box, M = metal part, ? = random. Repeats, e.g. SST'), field('Max boxes (0 = no limit)', num(ob, 'max', 0, 999, 1, L)), field('Enable tag (output)', txt(ob, 'tag', '(always on)', L)));
        else if (ob.t === 'eye') add(field('Input tag', txt(ob, 'tag', 'e.g. PE1', L)), field('Sensor type', sel(ob, 'kind', EYE_KINDS, L)), field('Normally closed (NC)', chk(ob, 'nc', L), 'NC: the input is ON while nothing is detected'), field('Beam', sel(ob, 'axis', { auto: 'Across the belt', x: 'East - west', y: 'North - south' }, L)));
        else if (ob.t === 'push') add(field('Extend tag (output)', txt(ob, 'tag', 'e.g. Pusher1', L)), field('Pushes towards', sel(ob, 'dir', DIRS, L)), field('Extended limit (input)', txt(ob, 'outTag', '(optional)', L)), field('Retracted limit (input)', txt(ob, 'inTag', '(optional)', L)), field('Stroke time (s)', num(ob, 'time', 0.1, 3, 0.1, L)));
        else if (ob.t === 'stop') add(field('Output tag', txt(ob, 'tag', 'e.g. Stopper1', L)), field('Output lowers it (spring up)', chk(ob, 'inv', L), 'Off: the output raises the stopper. On: the stopper is up until the output lowers it.'));
        else if (ob.t === 'bin') add(field('Bin name', txt(ob, 'name', 'e.g. Reject', L), 'Used for the counts, e.g. M.in_Reject'));
        else if (ob.t === 'light') add(field('Red tag', txt(ob, 'red', '(none)', L)), field('Amber tag', txt(ob, 'amber', '(none)', L)), field('Green tag', txt(ob, 'green', '(none)', L)));
        props.append(h('div', { class: 'fb-tip' }, 'Cell ' + ob.x + ', ' + ob.y + (L ? '' : '. Drag to move, arrow keys nudge, R rotates, Del deletes.')));
      } else {
        props.append(h('div', { class: 'fb-ph' }, sc.name || 'Scene'));
        if (o.sandbox && !ro()) {
          const nm = h('input', { type: 'text', value: sc.name || '' });
          nm.addEventListener('keydown', (e) => e.stopPropagation());
          nm.addEventListener('change', () => { snap(); sc.name = nm.value.slice(0, 40); changed(); });
          props.append(field('Scene name', nm), field('Width (cells)', num(sc, 'w', 8, 30, 1)), field('Depth (cells)', num(sc, 'h', 6, 20, 1)));
        }
        props.append(h('div', { class: 'fb-tip' }, F.tool === 'select' ? 'Click an object to edit it, or pick an object type above and click the floor to place it.' : 'Click a floor cell to place the ' + F.TYPES[F.tool].label.toLowerCase() + '.'));
        // operator panel
        props.append(h('div', { class: 'fb-ph', style: 'margin-top:8px' }, 'Operator panel'));
        const PK = { pbNO: 'Push button (NO)', pbNC: 'Push button (NC)', sw: 'Selector switch', estop: 'E-stop (NC)', lamp: 'Pilot lamp' };
        const lockP = !!sc.panelLock;
        (sc.panel || []).forEach((p, i) => {
          const row = h('div', { class: 'fb-prow' });
          const tg = txt(p, 'tag', 'Tag', lockP);
          const kd = sel(p, 'kind', PK, lockP);
          const lb = h('input', { type: 'text', value: p.label || '', placeholder: 'label', disabled: lockP || ro() ? true : null, style: 'width:70px' });
          lb.addEventListener('keydown', (e) => e.stopPropagation());
          lb.addEventListener('change', () => { snap(); p.label = lb.value; changed(); });
          row.append(tg, kd, lb);
          if (p.kind === 'lamp') row.append(sel(p, 'color', { green: 'green', red: 'red', amber: 'amber', blue: 'blue', white: 'white' }, lockP));
          if (!lockP && !ro()) { const x = h('button', { type: 'button', class: 'b', title: 'Remove' }, '\u2716'); x.addEventListener('click', () => { snap(); sc.panel.splice(i, 1); changed(); }); row.append(x); }
          props.append(row);
        });
        if (!ro()) { const ab = h('button', { type: 'button', class: 'b', style: 'margin-top:3px' }, '+ Panel device'); ab.addEventListener('click', () => { snap(); sc.panel.push({ tag: uniq('PB'), kind: 'pbNO', label: '' }); changed(); }); props.append(ab); }
        props.append(h('div', { class: 'fb-tip' }, 'Panel devices appear in the Operator Panel of the Machine View. Every tag you name here or on an object becomes an I/O tag of the controller.'));
      }
      const pr = F.problems(sc);
      if (pr.length) props.append(h('div', { class: 'fb-ph', style: 'margin-top:8px;color:#b00000' }, 'Check the scene'), h('ul', { class: 'fb-prob' }, pr.slice(0, 8).map((x) => h('li', null, x))));
      const io = F.ioList(sc);
      const nin = io.filter((x) => INK.includes(x[1])).length;
      props.append(h('div', { class: 'fb-tip', style: 'margin-top:6px' }, 'I/O: ' + nin + ' inputs, ' + (io.length - nin) + ' outputs (16 + 16 available).'));
    }
    function txt2(ob, L) {
      const i = h('input', { type: 'text', value: ob.pattern || 'S', disabled: L || ro() ? true : null, style: 'text-transform:uppercase' });
      i.addEventListener('keydown', (e) => e.stopPropagation());
      i.addEventListener('change', () => { const v = i.value.toUpperCase().replace(/[^STRM?]/g, '').slice(0, 24) || 'S'; snap(); ob.pattern = v; changed(); });
      return i;
    }
    E.live = function (st, io) {
      E.liveSt = st; E.liveIo = io;
      if (svg && svg.isConnected) applyDyn(q, sc, st, io);
    };
    E.render();
    return el;
  };
  F.key = (ev) => (ED ? ED.key(ev) : false);
  F.live = (st, io) => { if (ED) ED.live(st, io); };
  F.clearLive = () => { if (ED) { ED.liveSt = null; ED.liveIo = null; } };

  // ------------------------------------------------------------------ 3D view
  const U = 5; // three.js units per cell
  const BH = 4.2; // belt top height
  function build3d(pl) {
    const T = G.THREE, K = G.LLPlants3D.kit, sc = pl.c.scene;
    // frame the camera on the objects (whole floor if empty)
    let bx0 = 0, by0 = 0, bx1 = sc.w, by1 = sc.h;
    if (sc.objs.length) { const cs = [].concat(...sc.objs.map((o) => F.cells(o))); bx0 = Math.min(...cs.map((c) => c[0])) - 1; bx1 = Math.max(...cs.map((c) => c[0])) + 2; by0 = Math.min(...cs.map((c) => c[1])) - 1; by1 = Math.max(...cs.map((c) => c[1])) + 2; }
    const span = Math.max(6, bx1 - bx0, (by1 - by0) * 1.5) * U;
    const tgt = [((bx0 + bx1) / 2 - sc.w / 2) * U, 2, ((by0 + by1) / 2 - sc.h / 2) * U];
    const V = K.baseView({ home: { target: tgt, r: span * 0.8 + 6, theta: 0, phi: 0.9, aspect: 1.9 }, shadow: Math.max(sc.w, sc.h) * U * 0.6 });
    const S = V.scene, mesh = K.mesh, mat = K.mat;
    const X = (x) => (x - sc.w / 2) * U, Z = (y) => (y - sc.h / 2) * U;
    const root = new T.Group(); S.add(root);
    const M = { frame: mat(0x3567a6, { metalness: 0.3, roughness: 0.5 }), dark: mat(0x2c3036, { roughness: 0.6 }), steel: mat(0xa9b1ba, { metalness: 0.45, roughness: 0.35 }), leg: mat(0x6c737b, { metalness: 0.3 }), bin: mat(0x8a6d3b, { roughness: 0.8 }), cyl: mat(0x6a8fb8, { metalness: 0.4, roughness: 0.4 }), plate: mat(0xc8d0d8, { metalness: 0.5 }), emit: mat(0x4c8a2e, { roughness: 0.6 }), glass: mat(0x9fd09f, { transparent: true, opacity: 0.25, depthWrite: false }), floorMark: mat(0xf0c419, { roughness: 0.6 }) };
    const BM = {}; for (const k in BOXC) BM[k] = mat(new T.Color(BOXC[k]).getHex(), k === 'M' ? { metalness: 0.6, roughness: 0.3 } : { roughness: 0.75 });
    const box = (w, hh, d, m, x, y, z) => { const o = mesh(new T.BoxGeometry(w, hh, d), m); o.position.set(x, y, z); return o; };
    const I = index(sc);
    // floor area marking
    const fm = mesh(new T.PlaneGeometry(sc.w * U, sc.h * U), mat(0xb4bac0, { roughness: 0.95 }), { r: [-Math.PI / 2, 0, 0], noCast: true }); fm.position.y = 0.03; root.add(fm);
    for (const [x0, z0, x1, z1] of [[0, 0, sc.w, 0], [0, sc.h, sc.w, sc.h], [0, 0, 0, sc.h], [sc.w, 0, sc.w, sc.h]]) { const w = Math.abs(x1 - x0) * U + 0.6, d = Math.abs(z1 - z0) * U + 0.6; root.add(box(w, 0.05, d, M.floorMark, (X(x0) + X(x1)) / 2, 0.06, (Z(z0) + Z(z1)) / 2)); }
    // belts
    const belts = {};
    for (const cv of I.convs) {
      const g = new T.Group();
      const cl = F.cells(cv), L = cv.len * U;
      const c0 = cl[0];
      g.position.set(X(c0[0] + 0.5), 0, Z(c0[1] + 0.5));
      g.rotation.y = -(cv.dir || 0) * Math.PI / 2;
      const cv2 = document.createElement('canvas'); cv2.width = 64; cv2.height = 16;
      const cg = cv2.getContext('2d'); cg.fillStyle = '#2b2e32'; cg.fillRect(0, 0, 64, 16); cg.fillStyle = '#3d4248'; cg.fillRect(0, 0, 12, 16); cg.fillStyle = '#23262a'; cg.fillRect(12, 0, 2, 16);
      const tex = new T.CanvasTexture(cv2); tex.wrapS = tex.wrapT = T.RepeatWrapping; tex.repeat.set(cv.len * 2, 1);
      const W = U * 0.78;
      g.add(box(L, 0.4, W, [M.dark, M.dark, mat(0xffffff, { map: tex, roughness: 0.9 }), M.dark, M.dark, M.dark], L / 2 - U / 2, BH - 0.2, 0));
      for (const s of [-1, 1]) g.add(box(L + 0.6, 1.2, 0.35, M.frame, L / 2 - U / 2, BH - 0.35, s * (W / 2 + 0.18)));
      for (let i = 0; i < cv.len; i += 2) for (const s of [-1, 1]) g.add(box(0.5, BH - 0.8, 0.5, M.frame, i * U, (BH - 0.8) / 2, s * (W / 2 - 0.3)));
      for (const s of [-1, 1]) g.add(box(0.5, BH - 0.8, 0.5, M.frame, (cv.len - 1) * U + U / 2 - 0.4, (BH - 0.8) / 2, s * (W / 2 - 0.3)));
      g.add(box(1.4, 1.4, 1.8, M.leg, -U / 2 + 0.7, BH - 1.6, W / 2 + 1.0));
      root.add(g);
      belts[cv.id] = { tex };
      if (cv.tag) V.label(cv.tag + (cv.revTag ? ' / ' + cv.revTag : ''), [X(c0[0] + 0.5), BH + 3.2, Z(c0[1] + 0.5)], { scale: 0.8 });
    }
    // bins
    const binL = {};
    for (const b of I.bins) {
      const x = X(b.x + 0.5), z = Z(b.y + 0.5), w = U * 0.9, hh = BH - 0.8, th = 0.3;
      root.add(box(w, 0.3, w, M.bin, x, 0.15, z));
      for (const s of [-1, 1]) { root.add(box(th, hh, w, M.bin, x + s * (w / 2 - th / 2), hh / 2, z)); root.add(box(w, hh, th, M.bin, x, hh / 2, z + s * (w / 2 - th / 2))); }
      binL[b.id] = V.label(binName(b) + ': 0', [x, hh + 2.6, z], { scale: 0.8 });
    }
    // eyes
    const eyes = {};
    for (const e of I.eyes) {
      const ax = eyeAxis(e, I), cx = X(e.x + 0.5), cz = Z(e.y + 0.5);
      const hgt = BH + (e.kind === 'tall' ? 4.2 : 1.6);
      const col = { any: 0xf0c000, tall: 0xff7a00, red: 0xc040ff, metal: 0x20a0c0 }[e.kind || 'any'];
      const ends = ax === 'y' ? [[cx, cz - U * 0.55], [cx, cz + U * 0.55]] : [[cx - U * 0.55, cz], [cx + U * 0.55, cz]];
      ends.forEach(([x, z], i) => { root.add(box(0.35, hgt, 0.35, M.leg, x, hgt / 2, z)); root.add(box(0.8, 0.8, 0.8, i ? M.steel : mat(col), x, hgt, z)); });
      const bm = mat(0xff2020, { emissive: 0xff0000, emissiveIntensity: 0.2, transparent: true, opacity: 0.35 });
      const len = U * 1.1;
      const beam = mesh(new T.CylinderGeometry(0.08, 0.08, len, 6), bm, { noCast: true });
      beam.position.set(cx, hgt, cz);
      if (ax === 'y') beam.rotation.x = Math.PI / 2; else beam.rotation.z = Math.PI / 2;
      root.add(beam);
      eyes[e.id] = bm;
      if (e.tag) V.label(e.tag, [ends[0][0], hgt + 2, ends[0][1]], { scale: 0.7 });
    }
    // pushers
    const pushers = {};
    for (const p of I.push) {
      const d = DV[p.dir || 0], cx = X(p.x + 0.5), cz = Z(p.y + 0.5);
      const g = new T.Group(); g.position.set(cx, 0, cz); g.rotation.y = -(p.dir || 0) * Math.PI / 2; root.add(g);
      g.add(box(0.6, BH + 0.5, 1.4, M.leg, -U * 0.3, (BH + 0.5) / 2, 0));
      const body = mesh(new T.CylinderGeometry(0.7, 0.7, U * 0.7, 16), M.cyl); body.rotation.z = Math.PI / 2; body.position.set(-U * 0.05, BH + 1.0, 0); g.add(body);
      const rod = mesh(new T.CylinderGeometry(0.25, 0.25, 1, 10), M.steel); rod.rotation.z = Math.PI / 2; g.add(rod);
      const plate = box(0.5, 1.8, U * 0.9, M.plate, 0, BH + 1.0, 0); g.add(plate);
      pushers[p.id] = { rod, plate, d };
      if (p.tag) V.label(p.tag, [cx - d[0] * 1.5, BH + 4, cz - d[1] * 1.5], { scale: 0.7 });
    }
    // stoppers
    const stops = {};
    for (const s of I.stops) {
      const gc = I.conv.get(key(s.x, s.y)), horiz = !gc || DV[gc.dir || 0][0] !== 0;
      const bl = box(horiz ? 0.4 : U * 0.8, 1.6, horiz ? U * 0.8 : 0.4, mat(0xd03a2f, { roughness: 0.5 }), X(s.x + 0.5), BH - 0.6, Z(s.y + 0.5));
      root.add(bl);
      stops[s.id] = bl;
      if (s.tag) V.label(s.tag, [X(s.x + 0.5), BH + 3, Z(s.y + 0.5) + U * 0.6], { scale: 0.7 });
    }
    // emitters
    for (const e of I.emit) {
      const x = X(e.x + 0.5), z = Z(e.y + 0.5), w = U * 0.85, top = BH + 7;
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) root.add(box(0.3, top, 0.3, M.emit, x + sx * w / 2, top / 2, z + sz * w / 2));
      root.add(box(w + 0.3, 2.2, w + 0.3, M.glass, x, top, z));
      root.add(box(w + 0.6, 0.3, w + 0.6, M.emit, x, top + 1.25, z));
    }
    // stack lights
    const lights = {};
    for (const l of I.lights) {
      const x = X(l.x + 0.5), z = Z(l.y + 0.5);
      root.add(box(0.4, 7, 0.4, M.leg, x, 3.5, z));
      lights[l.id] = {};
      [['g', 0x22c55e, 7.8], ['a', 0xf59e0b, 9.2], ['r', 0xef4444, 10.6]].forEach(([k, c, y]) => { const m = mat(c, { emissive: c, emissiveIntensity: 0, transparent: true, opacity: 0.85 }); const o = mesh(new T.CylinderGeometry(0.8, 0.8, 1.3, 16), m); o.position.set(x, y, z); root.add(o); lights[l.id][k] = m; });
    }
    // boxes
    const boxes = new Map();
    const geoS = new T.BoxGeometry(HALF * 2 * U, HALF * 2 * U * 0.9, HALF * 2 * U), geoT = new T.BoxGeometry(HALF * 2 * U, HALF * 2 * U * 1.7, HALF * 2 * U);
    V.update = function (st, io) {
      for (const cv of I.convs) { const b = belts[cv.id]; if (b) b.tex.offset.x = -(((st.cp[cv.id] || 0) * 2) % 1); }
      for (const e of I.eyes) { const m = eyes[e.id]; const hitv = st.eh[e.id]; m.opacity = hitv ? 0.95 : 0.3; m.emissiveIntensity = hitv ? 1 : 0.2; }
      for (const p of I.push) { const P2 = pushers[p.id], e = st.pe[p.id] || 0; const fr = U * (0.5 + e * 1.1) - 0.25; P2.plate.position.x = fr; P2.rod.scale.y = Math.max(0.01, fr - U * 0.1); P2.rod.position.set((fr + U * 0.1) / 2, BH + 1.0, 0); }
      for (const s of I.stops) stops[s.id].position.y = st.su[s.id] ? BH + 0.5 : BH - 1.1;
      for (const b of I.bins) binL[b.id].set(binName(b) + ': ' + (st.v['in_' + binName(b)] || 0));
      for (const l of I.lights) for (const k of ['r', 'a', 'g']) lights[l.id][k].emissiveIntensity = io && io.out(l.id + '.' + k) ? 1 : 0;
      const seen = new Set();
      for (const b of st.boxes) {
        seen.add(b.id);
        let o = boxes.get(b.id);
        if (!o) { o = mesh(b.k === 'T' ? geoT : geoS, BM[b.k] || BM.S); boxes.set(b.id, o); root.add(o); }
        const hh = (b.k === 'T' ? 1.7 : 0.9) * HALF * 2 * U;
        o.position.set(X(b.x), (b.floor ? 0 : BH) + hh / 2, Z(b.y));
        o.rotation.set(b.floor ? 0.25 : 0, b.floor ? 0.6 : 0, b.floor ? 0.15 : 0);
      }
      for (const [id, o] of boxes) if (!seen.has(id)) { root.remove(o); boxes.delete(id); }
      V.info.textContent = infoText(st);
      V.dirty = true;
    };
    return V;
  }
  F.build3d = build3d;
  if (G.LLPlants3D && G.LLPlants3D.addBuilder) G.LLPlants3D.addBuilder('factory', build3d);

  // derive an exercise's I/O tags and machine from a scene
  F.sync = function (ex, sc) { ex.io = F.ioList(sc); ex.plant = F.plantSpec(sc); return ex; };
  G.LLFactory = F;
  if (typeof module !== 'undefined') module.exports = F;
})(typeof window !== 'undefined' ? window : globalThis);
