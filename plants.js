/* LadderLab virtual machines ("plants"): physics models + animated SVG views.
   A plant reads the PLC's field outputs through io.out(role) and writes its sensors with io.set(role, v).
   Each exercise maps roles to its own tag names: ex.plant = { type, map: { role: 'Tag_Name' }, cfg: {...} }. */
(function (G) {
  const P = {};
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const NS = 'http://www.w3.org/2000/svg';
  function rng(seed) {
    let a = (seed >>> 0) || 7;
    return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  function svgView(w, hgt, inner) {
    const d = document.createElement('div');
    d.innerHTML = '<svg xmlns="' + NS + '" viewBox="0 0 ' + w + ' ' + hgt + '" preserveAspectRatio="xMidYMid meet" class="plantsvg">' + inner + '</svg>';
    const el = d.firstChild;
    const q = (k) => el.querySelector('[data-k="' + k + '"]');
    return { el, q };
  }
  const attr = (n, o) => { if (n) for (const k in o) n.setAttribute(k, o[k]); };
  const LED = (on, col) => (on ? (col || '#20E020') : '#555');
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const motorSym = (k, x, y, lbl) => '<g data-k="' + k + '"><circle cx="' + x + '" cy="' + y + '" r="13" fill="#999" stroke="#333" stroke-width="1.5"/><text x="' + x + '" y="' + (y + 4) + '" text-anchor="middle" font-size="12" font-weight="bold" fill="#222">M</text></g>' + (lbl ? '<text x="' + x + '" y="' + (y + 26) + '" text-anchor="middle" font-size="9" fill="#333">' + esc(lbl) + '</text>' : '');
  const valveSym = (k, x, y, lbl, vert) => '<g data-k="' + k + '" transform="translate(' + x + ',' + y + ')' + (vert ? ' rotate(90)' : '') + '"><polygon points="-10,-7 0,0 -10,7" fill="#bbb" stroke="#333"/><polygon points="10,-7 0,0 10,7" fill="#bbb" stroke="#333"/><line x1="0" y1="0" x2="0" y2="-10" stroke="#333"/><rect x="-5" y="-15" width="10" height="6" fill="#ccc" stroke="#333"/></g>' + (lbl ? '<text x="' + x + '" y="' + (y + (vert ? 22 : 20)) + '" text-anchor="middle" font-size="9" fill="#333">' + esc(lbl) + '</text>' : '');
  function setMotor(q, k, on) { const g = q(k); if (g) g.firstChild.setAttribute('fill', on ? '#3c3' : '#999'); }
  function setValve(q, k, on) { const g = q(k); if (g) { g.children[0].setAttribute('fill', on ? '#3c3' : '#bbb'); g.children[1].setAttribute('fill', on ? '#3c3' : '#bbb'); } }

  // =====================================================================
  // CONVEYOR: belt, boxes, photo-eyes, diverters, bin or end stop
  // roles: run, rev, sensors[].role, diverters[].role, enc
  // =====================================================================
  P.conveyor = {
    title: 'Conveyor',
    defaults: { len: 100, speed: 20, boxW: 8, end: 'bin', sensors: [], diverters: [], feed: null, encStep: 2, takeAway: 0 },
    inputs(c) { return c.sensors.map((s) => s.role).concat(c.enc ? ['enc'] : []); },
    create(c) {
      return { boxes: [], beltPos: 0, fed: 0, feedT: c.feed ? (c.feed.first || 500) : 0, pending: [], nextId: 1, jamArmed: false, dpos: {}, atEndMs: 0,
        v: { delivered: 0, diverted: 0, fed: 0, onBelt: 0, tallDelivered: 0, shortDelivered: 0, tallDiverted: 0, shortDiverted: 0, redDelivered: 0, redDiverted: 0, jams: 0, conflictMs: 0, stallMs: 0, runMs: 0, emptyRunMs: 0, jamRunMs: 0, revMs: 0, wrongDiv: 0 } };
    },
    boxFor(c, st, kind) {
      const pat = c.feed && c.feed.pattern;
      let k = kind;
      if (!k && pat) k = pat[st.fed % pat.length];
      return { id: st.nextId++, x: c.boxW / 2, tall: k === 'T', red: k === 'R', jam: false, divAt: null };
    },
    step(c, st, io, dt) {
      const run = io.out('run') ? 1 : 0, rev = io.out('rev') ? 1 : 0;
      let v = 0;
      if (run && rev) st.v.conflictMs += dt;
      else if (run) v = c.speed; else if (rev) { v = -c.speed; st.v.revMs += dt; }
      const ds = v * dt / 1000;
      if (v) { st.v.runMs += dt; if (!st.boxes.length) st.v.emptyRunMs += dt; if (st.boxes.some((b) => b.jam)) st.v.jamRunMs += dt; }
      st.beltPos += ds;
      const w = c.boxW;
      if (ds > 0) {
        st.boxes.sort((a, b) => b.x - a.x);
        for (let i = 0; i < st.boxes.length; i++) {
          const b = st.boxes[i];
          if (b.jam) continue;
          let t = b.x + ds;
          if (i > 0) t = Math.min(t, st.boxes[i - 1].x - w - 0.4);
          if (c.end === 'stop') t = Math.min(t, c.len - w / 2);
          if (st.jamArmed && b.x < c.jamAt && t >= c.jamAt) { t = c.jamAt; b.jam = true; st.jamArmed = false; st.v.jams++; }
          b.x = Math.max(b.x, t);
        }
      } else if (ds < 0) {
        st.boxes.sort((a, b) => a.x - b.x);
        for (let i = 0; i < st.boxes.length; i++) {
          const b = st.boxes[i];
          if (b.jam) continue;
          let t = b.x + ds;
          if (i > 0) t = Math.max(t, st.boxes[i - 1].x + w + 0.4);
          t = Math.max(t, w / 2);
          b.x = Math.min(b.x, t);
        }
      }
      // diverters (pushers across the belt)
      for (const d of c.diverters) {
        const on = io.out(d.role) ? 1 : 0;
        const p = st.dpos[d.role] || 0;
        st.dpos[d.role] = clamp(p + (on ? 1 : -1) * dt / 200, 0, 1);
        if (st.dpos[d.role] > 0.6) {
          for (const b of st.boxes.slice()) {
            if (Math.abs(b.x - d.x) <= w / 2 + 0.5 && !b.jam) {
              st.boxes.splice(st.boxes.indexOf(b), 1);
              st.v.diverted++;
              if (b.tall) st.v.tallDiverted++; else st.v.shortDiverted++;
              if (b.red) st.v.redDiverted++;
              st.v['div_' + d.role] = (st.v['div_' + d.role] || 0) + 1;
              if (d.want && !d.want(b)) st.v.wrongDiv++;
            }
          }
        }
      }
      // end of belt
      if (c.end === 'bin') {
        for (const b of st.boxes.slice()) if (b.x - w / 2 > c.len) {
          st.boxes.splice(st.boxes.indexOf(b), 1);
          st.v.delivered++;
          if (b.tall) st.v.tallDelivered++; else st.v.shortDelivered++;
          if (b.red) st.v.redDelivered++;
        }
      } else {
        const atEnd = st.boxes.find((b) => b.x >= c.len - w - 2);
        if (atEnd && c.takeAway) {
          st.atEndMs += dt;
          if (st.atEndMs >= c.takeAway) { st.boxes.splice(st.boxes.indexOf(atEnd), 1); st.v.delivered++; if (atEnd.tall) st.v.tallDelivered++; else st.v.shortDelivered++; st.atEndMs = 0; }
        } else st.atEndMs = 0;
      }
      // feeding
      const space = () => !st.boxes.some((b) => b.x < w * 1.6);
      if (st.pending.length && space()) { const k = st.pending.shift(); st.boxes.push(this.boxFor(c, st, k)); st.v.fed++; }
      if (c.feed) {
        st.feedT -= dt;
        if (st.feedT <= 0 && st.fed < (c.feed.count || 1e9)) {
          if (space()) { st.boxes.push(this.boxFor(c, st)); st.fed++; st.v.fed++; st.feedT = c.feed.every; }
        }
      }
      if (c.end === 'stop' && v > 0 && st.boxes.some((b) => b.x >= c.len - w / 2 - 0.01)) st.v.stallMs += dt;
      st.v.onBelt = st.boxes.length;
    },
    sense(c, st, io) {
      const w = c.boxW;
      for (const s of c.sensors) {
        const hit = st.boxes.some((b) => Math.abs(b.x - s.x) <= w / 2 && (s.kind === 'tall' ? b.tall : s.kind === 'red' ? b.red : true));
        io.set(s.role, s.nc ? (hit ? 0 : 1) : (hit ? 1 : 0));
      }
      if (c.enc) io.set('enc', Math.floor(Math.abs(st.beltPos) / c.encStep) % 2);
    },
    actions: [
      { id: 'box', label: 'Add box' }, { id: 'tall', label: 'Add tall box', show: (c) => c.sensors.some((s) => s.kind === 'tall') }, { id: 'red', label: 'Add red box', show: (c) => c.sensors.some((s) => s.kind === 'red') },
      { id: 'jam', label: 'Jam next box', show: (c) => c.jamAt !== undefined }, { id: 'unjam', label: 'Clear jam', show: (c) => c.jamAt !== undefined }, { id: 'take', label: 'Take box off end', show: (c) => c.end === 'stop' }, { id: 'clear', label: 'Clear belt' },
    ],
    act(c, st, id) {
      if (id === 'box') st.pending.push('S');
      else if (id === 'tall') st.pending.push('T');
      else if (id === 'red') st.pending.push('R');
      else if (id === 'jam') st.jamArmed = true;
      else if (id === 'unjam') { st.boxes.forEach((b) => { b.jam = false; }); st.jamArmed = false; }
      else if (id === 'take') { const b = st.boxes.find((x) => x.x >= c.len - c.boxW - 2); if (b) { st.boxes.splice(st.boxes.indexOf(b), 1); st.v.delivered++; } }
      else if (id === 'clear') st.boxes = [];
    },
    view(c, labels) {
      const X0 = 70, X1 = 560, S = (X1 - X0) / c.len, BY = 130;
      let s = '<rect x="0" y="0" width="640" height="210" fill="#EEF3F8"/>';
      s += '<rect x="' + (X0 - 40) + '" y="' + (BY - 52) + '" width="34" height="52" fill="#d8d0b8" stroke="#776"/><text x="' + (X0 - 23) + '" y="' + (BY - 56) + '" text-anchor="middle" font-size="9">Infeed</text>';
      s += '<rect x="' + X0 + '" y="' + BY + '" width="' + (X1 - X0) + '" height="12" fill="#333"/>';
      s += '<line data-k="stripes" x1="' + X0 + '" y1="' + (BY + 6) + '" x2="' + X1 + '" y2="' + (BY + 6) + '" stroke="#777" stroke-width="10" stroke-dasharray="4 10"/>';
      for (let x = X0; x <= X1; x += 49) s += '<circle cx="' + x + '" cy="' + (BY + 6) + '" r="6" fill="#aaa" stroke="#444"/>';
      s += '<rect x="' + X0 + '" y="' + (BY + 12) + '" width="' + (X1 - X0) + '" height="40" fill="none"/>';
      for (let x = X0 + 20; x < X1; x += 120) s += '<line x1="' + x + '" y1="' + (BY + 12) + '" x2="' + x + '" y2="' + (BY + 50) + '" stroke="#666" stroke-width="3"/>';
      s += motorSym('motor', X0 + 6, BY + 66, labels.run || 'Motor');
      s += '<text data-k="dir" x="' + (X0 + 30) + '" y="' + (BY + 70) + '" font-size="12" fill="#070"></text>';
      if (c.end === 'bin') s += '<path d="M' + (X1 + 8) + ' ' + (BY + 18) + ' l6 50 h48 l6 -50 z" fill="#c9b27c" stroke="#665"/><text data-k="bin" x="' + (X1 + 38) + '" y="' + (BY + 48) + '" text-anchor="middle" font-size="12" font-weight="bold">0</text><text x="' + (X1 + 38) + '" y="' + (BY + 82) + '" text-anchor="middle" font-size="9">Delivered</text>';
      else s += '<rect x="' + X1 + '" y="' + (BY - 30) + '" width="6" height="42" fill="#555"/><text x="' + (X1 + 10) + '" y="' + (BY - 20) + '" font-size="9">End stop</text><text data-k="bin" x="' + (X1 + 10) + '" y="' + (BY - 6) + '" font-size="10" font-weight="bold">0</text>';
      s += '<g data-k="boxes"></g>';
      c.sensors.forEach((se, i) => {
        const x = X0 + se.x * S, ey = se.kind === 'tall' ? BY - 38 : BY - 10;
        s += '<line x1="' + x + '" y1="' + (BY - 60) + '" x2="' + x + '" y2="' + BY + '" stroke="#bbb" stroke-dasharray="2 3"/>';
        s += '<rect x="' + (x - 5) + '" y="' + (ey - 5) + '" width="10" height="10" fill="' + (se.kind === 'red' ? '#d0a0ff' : '#ffd040') + '" stroke="#333"/><circle data-k="se' + i + '" cx="' + x + '" cy="' + ey + '" r="3" fill="#555"/>';
        s += '<text x="' + x + '" y="' + (BY - 64 - (i % 2) * 10) + '" text-anchor="middle" font-size="9" fill="#123">' + esc(labels[se.role] || se.role) + '</text>';
      });
      c.diverters.forEach((d, i) => {
        const x = X0 + d.x * S;
        s += '<rect x="' + (x - 9) + '" y="' + (BY + 16) + '" width="18" height="14" fill="#68a" stroke="#234"/><rect data-k="dv' + i + '" x="' + (x - 7) + '" y="' + (BY - 2) + '" width="14" height="0" fill="#9cf" stroke="#234"/>';
        s += '<text x="' + x + '" y="' + (BY + 40) + '" text-anchor="middle" font-size="9">' + esc(labels[d.role] || d.role) + '</text><text data-k="dvc' + i + '" x="' + x + '" y="' + (BY + 51) + '" text-anchor="middle" font-size="9" font-weight="bold">0</text>';
      });
      s += '<text data-k="info" x="8" y="14" font-size="10" fill="#333"></text>';
      const v = svgView(640, 210, s);
      return {
        el: v.el,
        update(st, io) {
          const run = io.out('run'), rev = io.out('rev');
          setMotor(v.q, 'motor', run || rev);
          v.q('dir').textContent = run && rev ? 'CONFLICT' : run ? '\u25ba\u25ba' : rev ? '\u25c4\u25c4 REV' : '';
          v.q('stripes').setAttribute('stroke-dashoffset', String(-st.beltPos * S));
          let bx = '';
          for (const b of st.boxes) {
            const bh = b.tall ? 46 : 26, x = X0 + (b.x - c.boxW / 2) * S;
            bx += '<rect x="' + x.toFixed(1) + '" y="' + (BY - bh) + '" width="' + (c.boxW * S - 1).toFixed(1) + '" height="' + bh + '" fill="' + (b.red ? '#d44' : b.tall ? '#b98a4a' : '#c9a066') + '" stroke="' + (b.jam ? '#f00' : '#654') + '" stroke-width="' + (b.jam ? 3 : 1) + '"/>';
            if (b.jam) bx += '<text x="' + (x + 4) + '" y="' + (BY - bh - 4) + '" font-size="10" fill="#c00" font-weight="bold">JAM</text>';
          }
          v.q('boxes').innerHTML = bx;
          c.sensors.forEach((se, i) => { const val = io.inVal(se.role); const hit = se.nc ? !val : !!val; v.q('se' + i).setAttribute('fill', hit ? '#f22' : '#555'); });
          c.diverters.forEach((d, i) => { const p = st.dpos[d.role] || 0; attr(v.q('dv' + i), { y: BY - 2 - p * 34, height: p * 34 }); v.q('dvc' + i).textContent = String(st.v['div_' + d.role] || 0); });
          v.q('bin').textContent = String(st.v.delivered);
          v.q('info').textContent = 'Boxes fed ' + st.v.fed + '   on belt ' + st.boxes.length + (st.pending.length ? '   waiting ' + st.pending.length : '') + (st.v.jams ? '   jams ' + st.v.jams : '');
        },
      };
    },
  };

  // =====================================================================
  // TANK: inlets, outlets/pumps, level switches, level transmitter, mixer
  // =====================================================================
  P.tank = {
    title: 'Tank',
    defaults: { level0: 0, inlets: [], outlets: [], switches: [], demand: 0, inflow: 0, lt: null, mixer: false, cap: 100 },
    inputs(c) { return c.switches.map((s) => s.role).concat(c.lt ? ['lt'] : []).concat((c.aux || []).map((a) => a.role)); },
    create(c) { return { level: c.level0, storm: 0, mixAngle: 0, rnd: rng(c.seed || 11), v: { level: c.level0, maxLevel: c.level0, minLevel: c.level0, overflowMs: 0, spilled: 0, dryMs: 0, mixMs: 0, mixDryMs: 0, conflictMs: 0, pumpStarts: 0 }, pumpOn: {} }; },
    step(c, st, io, dt) {
      const s = dt / 1000;
      let d = 0;
      let anyIn = false, anyOut = false;
      for (const i of c.inlets) if (io.out(i.role)) { d += i.rate * s; anyIn = true; st.v['in_' + i.role] = (st.v['in_' + i.role] || 0) + i.rate * s; }
      d += (c.inflow + st.storm) * s;
      if (st.storm) { st.stormT -= dt; if (st.stormT <= 0) st.storm = 0; }
      for (const o of c.outlets) {
        const on = io.out(o.role) ? 1 : 0;
        if (on && !st.pumpOn[o.role]) { st.v.pumpStarts++; st.v['starts_' + o.role] = (st.v['starts_' + o.role] || 0) + 1; }
        st.pumpOn[o.role] = on;
        if (on) {
          anyOut = true;
          st.v['run_' + o.role] = (st.v['run_' + o.role] || 0) + dt;
          if (st.level > 0.3) d -= o.rate * s; else if (o.pump) st.v.dryMs += dt;
        }
      }
      if (c.demand && st.level > 0) d -= c.demand * s;
      if (anyIn && anyOut && c.noFillAndDrain) st.v.conflictMs += dt;
      st.level += d;
      if (st.level > c.cap) { st.v.spilled += st.level - c.cap; st.v.overflowMs += dt; st.level = c.cap; }
      if (st.level < 0) st.level = 0;
      if (c.mixer) {
        const m = io.out('mixer');
        if (m) { st.mixAngle += dt * 0.6; if (st.level >= (c.mixMin || 20)) st.v.mixMs += dt; else st.v.mixDryMs += dt; }
      }
      st.v.level = Math.round(st.level * 10) / 10;
      st.v.maxLevel = Math.max(st.v.maxLevel, st.level);
      st.v.minLevel = Math.min(st.v.minLevel, st.level);
    },
    sense(c, st, io) {
      for (const sw of c.switches) { const on = st.level >= sw.at ? 1 : 0; io.set(sw.role, sw.nc ? 1 - on : on); }
      if (c.lt) {
        const noise = c.lt.noise ? (st.rnd() - 0.5) * c.lt.noise : 0;
        io.set('lt', clamp(Math.round((st.level + noise) / c.cap * 32767), 0, 32767));
      }
      for (const a of c.aux || []) io.set(a.role, io.out(a.of) ? 1 : 0);
    },
    actions: [
      { id: 'drain20', label: 'Drain 20% (bucket)' }, { id: 'fill20', label: 'Add 20%' },
      { id: 'storm', label: 'Storm (big inflow)', show: (c) => c.inflow > 0 },
    ],
    act(c, st, id) {
      if (id === 'drain20') st.level = Math.max(0, st.level - 20);
      else if (id === 'fill20') st.level = Math.min(c.cap, st.level + 20);
      else if (id === 'storm') { st.storm = c.inflow * (c.stormX || 3); st.stormT = c.stormMs || 10000; }
    },
    view(c, labels) {
      const TX = 230, TY = 40, TW = 170, TH = 150;
      let s = '<rect x="0" y="0" width="640" height="210" fill="#EEF3F8"/>';
      s += '<rect x="' + TX + '" y="' + TY + '" width="' + TW + '" height="' + TH + '" fill="#fff" stroke="#345" stroke-width="3" rx="6"/>';
      s += '<rect data-k="liq" x="' + (TX + 2) + '" y="' + (TY + TH) + '" width="' + (TW - 4) + '" height="0" fill="#5aa0e8" opacity=".85"/>';
      s += '<text data-k="lvl" x="' + (TX + TW / 2) + '" y="' + (TY + TH / 2) + '" text-anchor="middle" font-size="18" font-weight="bold" fill="#123">0%</text>';
      s += '<text data-k="spill" x="' + (TX + TW / 2) + '" y="' + (TY - 6) + '" text-anchor="middle" font-size="12" font-weight="bold" fill="#c00"></text>';
      c.inlets.forEach((i, k) => {
        const y = TY + 8 + k * 26;
        s += '<line x1="40" y1="' + y + '" x2="' + (TX) + '" y2="' + y + '" stroke="#678" stroke-width="6"/><line data-k="inf' + k + '" x1="40" y1="' + y + '" x2="' + TX + '" y2="' + y + '" stroke="#5aa0e8" stroke-width="3" stroke-dasharray="6 6" opacity="0"/>';
        s += valveSym('iv' + k, 130, y, labels[i.role] || i.role);
        s += '<text x="40" y="' + (y - 6) + '" font-size="9">' + esc(i.label || 'Supply') + '</text>';
      });
      if (c.inflow) s += '<line x1="' + (TX + 40) + '" y1="10" x2="' + (TX + 40) + '" y2="' + TY + '" stroke="#7a6" stroke-width="6"/><text x="' + (TX + 48) + '" y="18" font-size="9">Inflow</text>';
      c.outlets.forEach((o, k) => {
        const y = TY + TH - 10 - k * 28;
        s += '<line x1="' + (TX + TW) + '" y1="' + y + '" x2="610" y2="' + y + '" stroke="#678" stroke-width="6"/><line data-k="otf' + k + '" x1="' + (TX + TW) + '" y1="' + y + '" x2="610" y2="' + y + '" stroke="#5aa0e8" stroke-width="3" stroke-dasharray="6 6" opacity="0"/>';
        s += o.pump ? motorSym('ov' + k, 520, y, labels[o.role] || o.role) : valveSym('ov' + k, 520, y, labels[o.role] || o.role);
      });
      c.switches.forEach((sw, k) => {
        const y = TY + TH - sw.at / c.cap * TH;
        s += '<line x1="' + (TX - 14) + '" y1="' + y + '" x2="' + (TX + 6) + '" y2="' + y + '" stroke="#333" stroke-width="2"/><circle data-k="sw' + k + '" cx="' + (TX - 20) + '" cy="' + y + '" r="5" fill="#555" stroke="#222"/>';
        s += '<text x="' + (TX - 30) + '" y="' + (y + 3) + '" text-anchor="end" font-size="9">' + esc(labels[sw.role] || sw.role) + ' (' + sw.at + '%)</text>';
      });
      if (c.lt) s += '<rect x="' + (TX + TW - 40) + '" y="' + (TY - 22) + '" width="34" height="18" fill="#fd6" stroke="#333"/><text x="' + (TX + TW - 23) + '" y="' + (TY - 9) + '" text-anchor="middle" font-size="9">LT</text><text data-k="ltv" x="' + (TX + TW + 2) + '" y="' + (TY - 9) + '" font-size="9" fill="#333"></text>';
      if (c.mixer) {
        s += motorSym('mixm', TX + TW / 2 - 40, TY - 14, '');
        s += '<line x1="' + (TX + TW / 2 - 40) + '" y1="' + TY + '" x2="' + (TX + TW / 2 - 40) + '" y2="' + (TY + TH - 30) + '" stroke="#555" stroke-width="3"/><g data-k="blade" transform="translate(' + (TX + TW / 2 - 40) + ',' + (TY + TH - 30) + ')"><rect x="-22" y="-3" width="44" height="6" fill="#666"/></g>';
        s += '<text x="' + (TX + TW / 2 - 60) + '" y="' + (TY - 30) + '" font-size="9">' + esc(labels.mixer || 'Mixer') + '</text>';
      }
      const v = svgView(640, 210, s);
      return {
        el: v.el,
        update(st, io) {
          const hgt = st.level / c.cap * (TH - 4);
          attr(v.q('liq'), { y: TY + TH - 2 - hgt, height: hgt });
          v.q('lvl').textContent = st.level.toFixed(1) + '%';
          v.q('spill').textContent = st.v.overflowMs > 0 && st.level >= c.cap - 0.01 ? 'OVERFLOWING!' : (st.v.spilled > 0 ? 'Spilled ' + st.v.spilled.toFixed(1) + '%' : '');
          c.inlets.forEach((i, k) => { const on = io.out(i.role); setValve(v.q, 'iv' + k, on); v.q('inf' + k).setAttribute('opacity', on ? '1' : '0'); v.q('inf' + k).setAttribute('stroke-dashoffset', String(-(performance.now() / 30) % 12)); });
          c.outlets.forEach((o, k) => { const on = io.out(o.role); if (o.pump) setMotor(v.q, 'ov' + k, on); else setValve(v.q, 'ov' + k, on); v.q('otf' + k).setAttribute('opacity', on && st.level > 0.3 ? '1' : '0'); v.q('otf' + k).setAttribute('stroke-dashoffset', String(-(performance.now() / 30) % 12)); });
          c.switches.forEach((sw, k) => { v.q('sw' + k).setAttribute('fill', st.level >= sw.at ? '#20E020' : '#555'); });
          if (c.lt) v.q('ltv').textContent = String(io.inVal('lt'));
          if (c.mixer) { setMotor(v.q, 'mixm', io.out('mixer')); v.q('blade').setAttribute('transform', 'translate(' + (TX + TW / 2 - 40) + ',' + (TY + TH - 30) + ') scale(' + Math.cos(st.mixAngle / 100).toFixed(2) + ',1)'); }
        },
      };
    },
  };

  // =====================================================================
  // PNEUMATIC STATION: cylinders with reed switches, part, spindle
  // cyl: [{id, ext, ret, out, in, stroke(ms), label}]  role names are '<id>_ext' etc.
  // rules: 'drill' (A=clamp, B=drill head, spindle) | 'press' (A=press) | 'none'
  // =====================================================================
  P.pneumatic = {
    title: 'Pneumatic station',
    defaults: { cyl: [], rules: 'none', part: false, partEvery: 800, autoPart: true, slow: 1 },
    inputs(c) {
      const r = [];
      c.cyl.forEach((y) => { if (y.out !== false) r.push(y.id + '_out'); if (y.in !== false) r.push(y.id + '_in'); });
      if (c.part) r.push('part');
      return r;
    },
    create(c) {
      const st = { pos: {}, part: c.part && c.autoPart ? { done: false } : null, partT: 0, spin: 0, log: [], v: { done: 0, airStrokes: 0, unclamped: 0, crashes: 0, conflictMs: 0 }, wasEnd: {}, wasHome: {} };
      c.cyl.forEach((y) => { st.pos[y.id] = 0; st.v[y.id + '_strokes'] = 0; st.v[y.id + '_pos'] = 0; });
      return st;
    },
    step(c, st, io, dt) {
      for (const y of c.cyl) {
        const ex = io.out(y.id + '_ext') ? 1 : 0;
        const dbl = !!y.ret;
        const re = dbl ? (io.out(y.id + '_ret') ? 1 : 0) : 0;
        let dir = 0;
        if (dbl) { if (ex && re) st.v.conflictMs += dt; else if (ex) dir = 1; else if (re) dir = -1; }
        else dir = ex ? 1 : -1;
        if (c.stuck === y.id) dir = 0;
        st.pos[y.id] = clamp(st.pos[y.id] + dir * dt / (y.stroke * (c.slow || 1)), 0, 1);
        const atEnd = st.pos[y.id] >= 0.999, atHome = st.pos[y.id] <= 0.001;
        if (atEnd && !st.wasEnd[y.id]) { st.v[y.id + '_strokes']++; st.log.push(y.id + '+'); this.onEnd(c, st, y.id, io); }
        if (atHome && st.wasHome[y.id] === false) st.log.push(y.id + '-');
        st.wasEnd[y.id] = atEnd; st.wasHome[y.id] = atHome;
        st.v[y.id + '_pos'] = Math.round(st.pos[y.id] * 100);
      }
      if (c.spindle) { if (io.out('spindle')) st.spin += dt; }
      // part done / eject
      if (st.part && st.part.done) {
        const home = c.cyl.every((y) => st.pos[y.id] <= 0.001);
        if (home) { st.part = null; st.v.done++; st.partT = c.partEvery; }
      }
      if (!st.part && c.part && c.autoPart) { st.partT -= dt; if (st.partT <= 0) st.part = { done: false }; }
    },
    onEnd(c, st, id, io) {
      if (c.rules === 'drill' && id === 'B') {
        if (!st.part) st.v.airStrokes++;
        else if (st.pos.A < 0.99) st.v.unclamped++;
        else if (c.spindle && !io.out('spindle')) st.v.crashes++;
        else st.part.done = true;
      } else if (c.rules === 'press' && id === (c.tool || 'A')) {
        if (!st.part) st.v.airStrokes++; else st.part.done = true;
      }
    },
    sense(c, st, io) {
      for (const y of c.cyl) {
        if (y.out !== false) io.set(y.id + '_out', st.pos[y.id] >= 0.999 && c.deadSwitch !== y.id + '_out' ? 1 : 0);
        if (y.in !== false) io.set(y.id + '_in', st.pos[y.id] <= 0.001 && c.deadSwitch !== y.id + '_in' ? 1 : 0);
      }
      if (c.part) io.set('part', st.part ? 1 : 0);
    },
    actions: [{ id: 'load', label: 'Load part', show: (c) => c.part }, { id: 'remove', label: 'Remove part', show: (c) => c.part }, { id: 'lowair', label: 'Low air pressure on/off', show: (c) => c.lowAir }],
    act(c, st, id) {
      if (id === 'load' && !st.part) st.part = { done: false };
      else if (id === 'remove') { st.part = null; st.partT = Infinity; }
      else if (id === 'lowair') { c.slow = c.slow > 1 ? 1 : 6; st.lowAir = c.slow > 1; }
    },
    view(c, labels) {
      let s = '<rect x="0" y="0" width="640" height="210" fill="#EEF3F8"/><rect x="180" y="160" width="300" height="14" fill="#889" stroke="#445"/>';
      s += '<rect data-k="part" x="300" y="122" width="60" height="38" fill="#7b9" stroke="#354"/><text data-k="ptxt" x="330" y="146" text-anchor="middle" font-size="10"></text>';
      const geo = {};
      c.cyl.forEach((y, i) => {
        const vert = c.rules === 'drill' ? y.id === 'B' : c.rules === 'press' ? y.id === (c.tool || 'A') : i % 2 === 1;
        geo[y.id] = vert;
        if (vert) {
          const x = c.rules === 'none' ? 160 + i * 120 : 330;
          s += '<rect x="' + (x - 14) + '" y="8" width="28" height="62" fill="#ccd" stroke="#334"/><rect data-k="rod' + y.id + '" x="' + (x - 4) + '" y="70" width="8" height="2" fill="#aaa" stroke="#334"/>';
          s += '<g data-k="tool' + y.id + '"><rect x="' + (x - 16) + '" y="0" width="32" height="10" fill="#668" stroke="#223"/>' + (c.rules === 'drill' ? '<polygon points="' + (x - 4) + ',10 ' + (x + 4) + ',10 ' + x + ',24" fill="#999" stroke="#333"/>' : '') + '</g>';
          s += '<circle data-k="ri' + y.id + '" cx="' + (x + 20) + '" cy="14" r="4" fill="#555"/><circle data-k="ro' + y.id + '" cx="' + (x + 20) + '" cy="62" r="4" fill="#555"/>';
          s += '<text x="' + (x + 28) + '" y="17" font-size="9">' + esc(labels[y.id + '_in'] || '') + '</text><text x="' + (x + 28) + '" y="65" font-size="9">' + esc(labels[y.id + '_out'] || '') + '</text>';
          s += '<text x="' + (x - 20) + '" y="40" text-anchor="end" font-size="10" font-weight="bold">' + esc(y.label || ('Cyl ' + y.id)) + '</text>';
          s += '<text x="' + (x - 20) + '" y="52" text-anchor="end" font-size="9">' + esc([labels[y.id + '_ext'], labels[y.id + '_ret']].filter(Boolean).join(' / ')) + '</text>';
        } else {
          const yy = 141;
          s += '<rect x="40" y="' + (yy - 14) + '" width="90" height="28" fill="#ccd" stroke="#334"/><rect data-k="rod' + y.id + '" x="130" y="' + (yy - 4) + '" width="2" height="8" fill="#aaa" stroke="#334"/>';
          s += '<g data-k="tool' + y.id + '"><rect x="0" y="' + (yy - 18) + '" width="10" height="36" fill="#668" stroke="#223"/></g>';
          s += '<circle data-k="ri' + y.id + '" cx="46" cy="' + (yy - 20) + '" r="4" fill="#555"/><circle data-k="ro' + y.id + '" cx="124" cy="' + (yy - 20) + '" r="4" fill="#555"/>';
          s += '<text x="40" y="' + (yy - 30) + '" font-size="9">' + esc(labels[y.id + '_in'] || '') + '</text><text x="100" y="' + (yy - 40) + '" font-size="9">' + esc(labels[y.id + '_out'] || '') + '</text>';
          s += '<text x="85" y="' + (yy + 28) + '" text-anchor="middle" font-size="10" font-weight="bold">' + esc(y.label || ('Cyl ' + y.id)) + '</text>';
          s += '<text x="85" y="' + (yy + 40) + '" text-anchor="middle" font-size="9">' + esc([labels[y.id + '_ext'], labels[y.id + '_ret']].filter(Boolean).join(' / ')) + '</text>';
        }
      });
      if (c.spindle) s += motorSym('spm', 400, 30, labels.spindle || 'Spindle');
      if (c.part) s += '<circle data-k="pp" cx="300" cy="190" r="4" fill="#555"/><text x="308" y="193" font-size="9">' + esc(labels.part || 'Part sensor') + '</text>';
      s += '<text data-k="info" x="480" y="200" font-size="10" fill="#333"></text>';
      const v = svgView(640, 210, s);
      return {
        el: v.el,
        update(st, io) {
          for (const y of c.cyl) {
            const p = st.pos[y.id];
            if (geo[y.id]) {
              const x = c.rules === 'none' ? 160 + c.cyl.indexOf(y) * 120 : 330;
              const len = 2 + p * 40;
              attr(v.q('rod' + y.id), { height: len });
              v.q('tool' + y.id).setAttribute('transform', 'translate(0,' + (72 + len - 2) + ')');
              void x;
            } else {
              const len = 2 + p * 150;
              attr(v.q('rod' + y.id), { width: len });
              v.q('tool' + y.id).setAttribute('transform', 'translate(' + (130 + len) + ',0)');
            }
            v.q('ri' + y.id).setAttribute('fill', LED(io.inVal(y.id + '_in')));
            v.q('ro' + y.id).setAttribute('fill', LED(io.inVal(y.id + '_out')));
          }
          if (c.spindle) setMotor(v.q, 'spm', io.out('spindle'));
          const pt = v.q('part');
          pt.setAttribute('opacity', st.part ? '1' : '0.15');
          v.q('ptxt').textContent = st.part ? (st.part.done ? 'DONE' : 'PART') : '';
          if (c.part) v.q('pp').setAttribute('fill', LED(io.inVal('part')));
          v.q('info').textContent = (st.lowAir ? 'LOW AIR  ' : '') + 'Parts done: ' + st.v.done + (st.v.crashes ? '  crashes: ' + st.v.crashes : '') + (st.v.unclamped ? '  unclamped: ' + st.v.unclamped : '');
        },
      };
    },
  };

  // =====================================================================
  // DOOR: garage door / gate with limits, photo-eye, obstacle
  // =====================================================================
  P.door = {
    title: 'Overhead door',
    defaults: { travel: 5000, start: 0 },
    inputs(c) { return ['open_ls', 'closed_ls', 'eye'].filter((r) => c.has[r]); },
    create(c) { return { pos: c.start, obstacle: false, wasTop: c.start >= 1, wasBot: c.start <= 0, v: { pos: c.start * 100, hits: 0, bothMs: 0, overUpMs: 0, overDownMs: 0, opens: 0, closes: 0 } }; },
    step(c, st, io, dt) {
      const up = io.out('up') ? 1 : 0, dn = io.out('down') ? 1 : 0;
      let dir = 0;
      if (up && dn) st.v.bothMs += dt; else if (up) dir = 1; else if (dn) dir = -1;
      if (dir > 0 && st.pos >= 1) st.v.overUpMs += dt;
      if (dir < 0 && st.pos <= 0) st.v.overDownMs += dt;
      let np = clamp(st.pos + dir * dt / c.travel, 0, 1);
      if (st.obstacle && dir < 0 && np < 0.35) { if (st.pos >= 0.35) st.v.hits++; np = 0.35; }
      st.pos = np;
      const top = st.pos >= 0.999, bot = st.pos <= 0.001;
      if (top && !st.wasTop) st.v.opens++;
      if (bot && !st.wasBot) st.v.closes++;
      st.wasTop = top; st.wasBot = bot;
      st.v.pos = Math.round(st.pos * 100);
    },
    sense(c, st, io) {
      io.set('open_ls', st.pos >= 0.999 ? 1 : 0);
      io.set('closed_ls', st.pos <= 0.001 ? 1 : 0);
      io.set('eye', st.obstacle ? 1 : 0);
    },
    actions: [{ id: 'car', label: 'Car drives under door' }, { id: 'nocar', label: 'Car leaves' }],
    act(c, st, id) { if (id === 'car') st.obstacle = true; else if (id === 'nocar') st.obstacle = false; },
    view(c, labels) {
      let s = '<rect x="0" y="0" width="640" height="210" fill="#EEF3F8"/><rect x="170" y="20" width="300" height="180" fill="#d9d2c3" stroke="#665"/><rect x="200" y="40" width="240" height="160" fill="#333"/>';
      s += '<g data-k="door">';
      for (let i = 0; i < 4; i++) s += '<rect x="200" y="' + (40 + i * 40) + '" width="240" height="40" fill="#e8e8ee" stroke="#889"/>';
      s += '</g><rect x="200" y="20" width="240" height="20" fill="#d9d2c3"/>';
      s += '<g data-k="car" opacity="0"><rect x="250" y="160" width="140" height="30" rx="8" fill="#c33"/><rect x="275" y="140" width="80" height="24" rx="6" fill="#d55"/><circle cx="280" cy="192" r="9" fill="#222"/><circle cx="360" cy="192" r="9" fill="#222"/></g>';
      s += '<line data-k="beam" x1="200" y1="185" x2="440" y2="185" stroke="#f33" stroke-width="1.5" stroke-dasharray="4 3"/><rect x="190" y="180" width="10" height="10" fill="#fd4" stroke="#333"/><rect x="440" y="180" width="10" height="10" fill="#fd4" stroke="#333"/>';
      s += motorSym('mot', 320, 10, '');
      s += '<circle data-k="lo" cx="460" cy="44" r="5" fill="#555"/><text x="470" y="47" font-size="9">' + esc(labels.open_ls || 'Open limit') + '</text>';
      s += '<circle data-k="lc" cx="460" cy="196" r="5" fill="#555"/><text x="470" y="199" font-size="9">' + esc(labels.closed_ls || 'Closed limit') + '</text>';
      s += '<text x="470" y="186" font-size="9">' + esc(labels.eye || '') + '</text>';
      if (c.has.beacon) s += '<circle data-k="bc" cx="150" cy="40" r="9" fill="#555" stroke="#333"/><text x="150" y="62" text-anchor="middle" font-size="9">' + esc(labels.beacon) + '</text>';
      s += '<text data-k="arr" x="40" y="110" font-size="22" fill="#070"></text><text x="40" y="130" font-size="9">' + esc((labels.up || 'Up') + ' / ' + (labels.down || 'Down')) + '</text>';
      s += '<text data-k="info" x="8" y="14" font-size="10"></text>';
      const v = svgView(640, 210, s);
      return {
        el: v.el,
        update(st, io) {
          v.q('door').setAttribute('transform', 'translate(0,' + (-st.pos * 150) + ')');
          v.q('car').setAttribute('opacity', st.obstacle ? '1' : '0');
          v.q('beam').setAttribute('opacity', st.obstacle ? '0.25' : '1');
          const up = io.out('up'), dn = io.out('down');
          setMotor(v.q, 'mot', up || dn);
          v.q('arr').textContent = up && dn ? '\u26a0 BOTH' : up ? '\u25b2 UP' : dn ? '\u25bc DOWN' : '';
          v.q('lo').setAttribute('fill', LED(st.pos >= 0.999));
          v.q('lc').setAttribute('fill', LED(st.pos <= 0.001));
          if (c.has.beacon) v.q('bc').setAttribute('fill', io.out('beacon') ? '#FFB000' : '#555');
          v.q('info').textContent = 'Door ' + Math.round(st.pos * 100) + '% open' + (st.v.hits ? '   HIT THE CAR x' + st.v.hits : '') + (st.v.overUpMs + st.v.overDownMs > 300 ? '   motor stalled against the stop' : '');
        },
      };
    },
  };

  // =====================================================================
  // TRAFFIC: two-way intersection with queues, pedestrian, car sensor
  // roles: ns_r ns_y ns_g ew_r ew_y ew_g walk, input ew_car
  // =====================================================================
  P.traffic = {
    title: 'Intersection',
    defaults: { nsEvery: 2500, ewEvery: 4000, depart: 1000, ewStart: 2500 },
    inputs(c) { return c.has.ew_car ? ['ew_car'] : []; },
    create(c) { return { q: { ns: [], ew: [] }, t: 0, nextNS: 500, nextEW: c.ewStart, dep: { ns: 0, ew: 0 }, moving: [], v: { nsPassed: 0, ewPassed: 0, conflictMs: 0, darkMs: 0, multiMs: 0, walkConflictMs: 0, walkMs: 0, maxWaitNS: 0, maxWaitEW: 0, redRun: 0 } }; },
    step(c, st, io, dt) {
      st.t += dt;
      const L = (p) => ({ r: io.out(p + '_r'), y: io.out(p + '_y'), g: io.out(p + '_g') });
      const ns = L('ns'), ew = c.has.ew_r ? L('ew') : { r: 1, y: 0, g: 0 };
      if ((ns.g || ns.y) && (ew.g || ew.y)) st.v.conflictMs += dt;
      const cnt = (x) => (x.r ? 1 : 0) + (x.y ? 1 : 0) + (x.g ? 1 : 0);
      if (cnt(ns) === 0 || cnt(ew) === 0) st.v.darkMs += dt;
      if (cnt(ns) > 1 || cnt(ew) > 1) st.v.multiMs += dt;
      if (c.has.walk) { const w = io.out('walk'); if (w) { st.v.walkMs += dt; if (ns.g || ns.y) st.v.walkConflictMs += dt; } }
      if (st.t >= st.nextNS && c.nsEvery) { st.q.ns.push(st.t); st.nextNS += c.nsEvery; }
      if (st.t >= st.nextEW && c.ewEvery) { st.q.ew.push(st.t); st.nextEW += c.ewEvery; }
      for (const [d, lamp] of [['ns', ns], ['ew', ew]]) {
        st.dep[d] -= dt;
        if (lamp.g && st.q[d].length && st.dep[d] <= 0) { st.q[d].shift(); st.v[d + 'Passed']++; st.dep[d] = c.depart; st.moving.push({ d, t: 0 }); }
        const w = st.q[d].length ? st.t - st.q[d][0] : 0;
        const k = d === 'ns' ? 'maxWaitNS' : 'maxWaitEW';
        if (w > st.v[k]) st.v[k] = w;
      }
      st.moving.forEach((m) => { m.t += dt; });
      st.moving = st.moving.filter((m) => m.t < 1500);
      st.v.nsQueue = st.q.ns.length; st.v.ewQueue = st.q.ew.length;
    },
    sense(c, st, io) { io.set('ew_car', st.q.ew.length ? 1 : 0); },
    actions: [{ id: 'ewcar', label: 'Car arrives on side road' }, { id: 'nscar', label: 'Car arrives on main road' }],
    act(c, st, id) { if (id === 'ewcar') st.q.ew.push(st.t); else if (id === 'nscar') st.q.ns.push(st.t); },
    view(c, labels) {
      let s = '<rect x="0" y="0" width="640" height="210" fill="#9c9"/><rect x="280" y="0" width="80" height="210" fill="#555"/><rect x="0" y="70" width="640" height="70" fill="#555"/>';
      s += '<line x1="320" y1="0" x2="320" y2="70" stroke="#ff0" stroke-dasharray="8 6"/><line x1="320" y1="140" x2="320" y2="210" stroke="#ff0" stroke-dasharray="8 6"/><line x1="0" y1="105" x2="280" y2="105" stroke="#ff0" stroke-dasharray="8 6"/><line x1="360" y1="105" x2="640" y2="105" stroke="#ff0" stroke-dasharray="8 6"/>';
      s += '<line x1="324" y1="146" x2="358" y2="146" stroke="#fff" stroke-width="3"/><line x1="274" y1="108" x2="274" y2="138" stroke="#fff" stroke-width="3"/>';
      if (c.has.walk) for (let i = 0; i < 6; i++) s += '<rect x="' + (284 + i * 13) + '" y="150" width="8" height="18" fill="#eee"/>';
      const head = (k, x, y, lbl) => '<rect x="' + x + '" y="' + y + '" width="18" height="50" rx="3" fill="#222"/><circle data-k="' + k + 'r" cx="' + (x + 9) + '" cy="' + (y + 9) + '" r="6" fill="#400"/><circle data-k="' + k + 'y" cx="' + (x + 9) + '" cy="' + (y + 25) + '" r="6" fill="#430"/><circle data-k="' + k + 'g" cx="' + (x + 9) + '" cy="' + (y + 41) + '" r="6" fill="#030"/><text x="' + (x + 9) + '" y="' + (y + 62) + '" text-anchor="middle" font-size="9" fill="#012">' + lbl + '</text>';
      s += head('ns', 380, 150, 'Main road');
      if (c.has.ew_r) s += head('ew', 225, 10, 'Side road');
      if (c.has.walk) s += '<rect x="230" y="160" width="40" height="22" fill="#222"/><text data-k="walk" x="250" y="175" text-anchor="middle" font-size="10" fill="#444">WALK</text>';
      if (c.has.ew_car) s += '<circle data-k="loop" cx="262" cy="125" r="5" fill="#555"/><text x="200" y="128" font-size="9" fill="#fff">' + esc(labels.ew_car || 'Car sensor') + '</text>';
      s += '<g data-k="cars"></g><text data-k="info" x="8" y="200" font-size="10" fill="#012"></text>';
      const v = svgView(640, 210, s);
      return {
        el: v.el,
        update(st, io) {
          const set = (k, on, col, off) => { const n = v.q(k); if (n) n.setAttribute('fill', on ? col : off); };
          set('nsr', io.out('ns_r'), '#f22', '#400'); set('nsy', io.out('ns_y'), '#fb0', '#430'); set('nsg', io.out('ns_g'), '#2e2', '#030');
          if (c.has.ew_r) { set('ewr', io.out('ew_r'), '#f22', '#400'); set('ewy', io.out('ew_y'), '#fb0', '#430'); set('ewg', io.out('ew_g'), '#2e2', '#030'); }
          if (c.has.walk) v.q('walk').setAttribute('fill', io.out('walk') ? '#fff' : '#444');
          if (c.has.ew_car) v.q('loop').setAttribute('fill', LED(io.inVal('ew_car')));
          let cs = '';
          st.q.ns.slice(0, 5).forEach((_, i) => { cs += '<rect x="327" y="' + (152 + i * 30) + '" width="24" height="26" rx="4" fill="#36c"/>'; });
          st.q.ew.slice(0, 8).forEach((_, i) => { cs += '<rect x="' + (240 - i * 34) + '" y="112" width="30" height="22" rx="4" fill="#c63"/>'; });
          st.moving.forEach((m) => { const p = m.t / 1500; if (m.d === 'ns') cs += '<rect x="327" y="' + (150 - p * 170) + '" width="24" height="26" rx="4" fill="#36c"/>'; else cs += '<rect x="' + (250 + p * 400) + '" y="112" width="30" height="22" rx="4" fill="#c63"/>'; });
          v.q('cars').innerHTML = cs;
          v.q('info').textContent = 'Main road passed ' + st.v.nsPassed + ' (waiting ' + st.q.ns.length + ')   Side road passed ' + st.v.ewPassed + ' (waiting ' + st.q.ew.length + ')' + (st.v.conflictMs ? '   CONFLICT!' : '');
        },
      };
    },
  };

  // =====================================================================
  // OVEN: heater (on/off or %), fan, door, temperature transmitter, overtemp switch
  // =====================================================================
  P.oven = {
    title: 'Oven',
    defaults: { amb: 20, power: 6, loss: 0.012, span: 400, otAt: 260, sp: 180, band: 10 },
    inputs(c) { return ['tt', 'door', 'ot', 'tsw'].filter((r) => c.has[r]); },
    create(c) { return { T: c.amb, E: c.amb, door: false, inBand: false, v: { temp: c.amb, maxTemp: c.amb, otMs: 0, inBandMs: 0, doorHeatMs: 0, heaterMs: 0, fanMs: 0 } }; },
    step(c, st, io, dt) {
      const s = dt / 1000;
      let q = 0;
      if (c.has.heat) q = io.out('heat') ? 1 : 0;
      if (c.has.heat_pct) q = clamp(Number(io.out('heat_pct')) || 0, 0, 100) / 100;
      if (q > 0) st.v.heaterMs += dt;
      const fan = c.has.fan && io.out('fan') ? 1 : 0;
      if (fan) st.v.fanMs += dt;
      if (q > 0 && st.door) st.v.doorHeatMs += dt;
      st.E += (q * c.power * 3 - (st.E - st.T) * 0.35) * s;
      const loss = c.loss * (fan ? 1.6 : 1) * (st.door ? 4 : 1);
      st.T += ((st.E - st.T) * 0.12 - (st.T - c.amb) * loss) * s;
      if (st.T > c.otAt) st.v.otMs += dt;
      if (Math.abs(st.T - c.sp) <= c.band) { st.v.inBandMs += dt; }
      st.v.temp = Math.round(st.T * 10) / 10;
      st.v.maxTemp = Math.max(st.v.maxTemp, st.T);
    },
    sense(c, st, io) {
      io.set('tt', clamp(Math.round(st.T / c.span * 32767), 0, 32767));
      io.set('door', st.door ? 0 : 1);
      io.set('ot', st.T >= c.otAt ? 1 : 0);
      io.set('tsw', st.T >= c.tswAt ? 1 : 0);
    },
    actions: [{ id: 'door', label: 'Open / close door', show: (c) => c.has.door }, { id: 'cold', label: 'Load cold product (-40 \u00b0C)' }],
    act(c, st, id) { if (id === 'door') st.door = !st.door; else if (id === 'cold') { st.T = Math.max(c.amb, st.T - 40); st.E = Math.max(c.amb, st.E - 20); } },
    view(c, labels) {
      let s = '<rect x="0" y="0" width="640" height="210" fill="#EEF3F8"/><rect x="170" y="25" width="260" height="170" rx="8" fill="#bbb" stroke="#444" stroke-width="2"/><rect x="190" y="45" width="220" height="130" fill="#2a2a2a"/>';
      for (let i = 0; i < 4; i++) s += '<rect data-k="el' + i + '" x="205" y="' + (60 + i * 30) + '" width="190" height="6" rx="3" fill="#533"/>';
      s += '<g data-k="door"><rect x="190" y="45" width="220" height="130" fill="#99a" stroke="#333" opacity=".85"/><rect x="390" y="95" width="10" height="30" fill="#333"/></g>';
      s += '<rect x="470" y="30" width="16" height="150" rx="8" fill="#fff" stroke="#333"/><rect data-k="merc" x="474" y="176" width="8" height="0" fill="#e22"/><text data-k="tv" x="495" y="110" font-size="16" font-weight="bold">20\u00b0C</text>';
      s += '<line data-k="spl" x1="464" x2="492" y1="0" y2="0" stroke="#06c" stroke-width="2"/><text data-k="spt" x="495" y="0" font-size="9" fill="#06c"></text>';
      if (c.has.fan) s += '<g data-k="fan" transform="translate(110,60)"><circle r="20" fill="#ccc" stroke="#333"/><rect x="-18" y="-3" width="36" height="6" fill="#555"/><rect x="-3" y="-18" width="6" height="36" fill="#555"/></g><text x="110" y="94" text-anchor="middle" font-size="9">' + esc(labels.fan || 'Fan') + '</text>';
      s += '<text x="110" y="150" text-anchor="middle" font-size="9">' + esc(labels.heat || labels.heat_pct || 'Heater') + '</text><text data-k="hv" x="110" y="166" text-anchor="middle" font-size="11" font-weight="bold"></text>';
      s += '<text data-k="info" x="8" y="14" font-size="10"></text>';
      const v = svgView(640, 210, s);
      return {
        el: v.el,
        update(st, io) {
          const g = clamp((st.E - c.amb) / 300, 0, 1);
          const col = 'rgb(' + Math.round(80 + 175 * g) + ',' + Math.round(40 + 120 * g * g) + ',40)';
          for (let i = 0; i < 4; i++) v.q('el' + i).setAttribute('fill', col);
          v.q('door').setAttribute('transform', st.door ? 'translate(250,0) scale(0.15,1)' : '');
          const f = clamp(st.T / c.span, 0, 1);
          attr(v.q('merc'), { y: 176 - f * 142, height: f * 142 });
          v.q('tv').textContent = st.T.toFixed(1) + '\u00b0C';
          const sy = 176 - clamp(c.sp / c.span, 0, 1) * 142;
          attr(v.q('spl'), { y1: sy, y2: sy }); attr(v.q('spt'), { y: sy + 3 }); v.q('spt').textContent = 'target ' + c.sp;
          if (c.has.fan) { const on = io.out('fan'); v.q('fan').setAttribute('transform', 'translate(110,60) rotate(' + (on ? (performance.now() / 3) % 360 : 0) + ')'); }
          v.q('hv').textContent = c.has.heat_pct ? (Number(io.out('heat_pct')) || 0).toFixed(0) + '%' : (io.out('heat') ? 'ON' : 'OFF');
          v.q('info').textContent = (st.door ? 'DOOR OPEN   ' : '') + 'Max ' + st.v.maxTemp.toFixed(0) + '\u00b0C' + (st.v.otMs > 0 ? '   OVER-TEMPERATURE' : '');
        },
      };
    },
  };

  // =====================================================================
  // ELEVATOR: N floors, hoist up/down, door, floor switches
  // =====================================================================
  P.elevator = {
    title: 'Elevator',
    defaults: { floors: 3, speed: 0.4, doorTime: 800, start: 0 },
    inputs(c) { const r = []; for (let i = 1; i <= c.floors; i++) if (c.has['f' + i]) r.push('f' + i); if (c.has.door_closed) r.push('door_closed'); return r; },
    create(c) { const v = { pos: c.start + 1, at: c.start + 1, crashes: 0, bothMs: 0, moveDoorMs: 0, trips: 0 }; for (let i = 1; i <= c.floors; i++) v['opens_f' + i] = 0; return { pos: c.start, door: 0, wasOpen: false, wasMoving: false, v }; },
    step(c, st, io, dt) {
      const up = io.out('up') ? 1 : 0, dn = io.out('down') ? 1 : 0;
      let dir = 0;
      if (up && dn) st.v.bothMs += dt; else if (up) dir = 1; else if (dn) dir = -1;
      if (dir && st.door > 0.05) st.v.moveDoorMs += dt;
      st.pos += dir * c.speed * dt / 1000;
      const top = c.floors - 1;
      if (st.pos > top + 0.2) { st.pos = top + 0.2; st.v.crashes++; }
      if (st.pos < -0.2) { st.pos = -0.2; st.v.crashes++; }
      if (dir && !st.wasMoving) st.v.trips++;
      st.wasMoving = !!dir;
      const want = c.has.door && io.out('door') ? 1 : 0;
      st.door = clamp(st.door + (want ? 1 : -1) * dt / c.doorTime, 0, 1);
      const fl = Math.round(st.pos);
      const atFloor = Math.abs(st.pos - fl) <= 0.04 && !dir;
      st.v.at = atFloor ? fl + 1 : 0;
      const open = st.door > 0.95;
      if (open && !st.wasOpen && atFloor) st.v['opens_f' + (fl + 1)]++;
      st.wasOpen = open;
      st.v.pos = Math.round((st.pos + 1) * 100) / 100;
    },
    sense(c, st, io) {
      for (let i = 1; i <= c.floors; i++) io.set('f' + i, Math.abs(st.pos - (i - 1)) <= 0.04 ? 1 : 0);
      io.set('door_closed', st.door <= 0.02 ? 1 : 0);
    },
    actions: [],
    act() {},
    view(c, labels) {
      const H = 180 / c.floors;
      let s = '<rect x="0" y="0" width="640" height="210" fill="#EEF3F8"/><rect x="240" y="15" width="160" height="185" fill="#ddd" stroke="#555"/><rect x="290" y="15" width="60" height="185" fill="#999"/>';
      for (let i = 0; i < c.floors; i++) {
        const y = 200 - (i + 1) * H;
        s += '<line x1="240" y1="' + (y + H) + '" x2="400" y2="' + (y + H) + '" stroke="#555" stroke-width="2"/><text x="250" y="' + (y + H / 2 + 4) + '" font-size="12" font-weight="bold">' + (i + 1) + '</text>';
        s += '<circle data-k="fs' + (i + 1) + '" cx="410" cy="' + (y + H - 6) + '" r="4" fill="#555"/><text x="418" y="' + (y + H - 3) + '" font-size="9">' + esc(labels['f' + (i + 1)] || '') + '</text>';
      }
      s += '<g data-k="car"><rect x="294" y="0" width="52" height="' + (H - 4) + '" fill="#e9e2c6" stroke="#333" stroke-width="2"/><rect data-k="dl" x="296" y="2" width="24" height="' + (H - 8) + '" fill="#889"/><rect data-k="dr" x="320" y="2" width="24" height="' + (H - 8) + '" fill="#889"/></g>';
      s += '<text data-k="arr" x="440" y="40" font-size="20" fill="#070"></text><text x="440" y="56" font-size="9">' + esc((labels.up || 'Up') + ' / ' + (labels.down || 'Down')) + '</text>';
      s += '<text data-k="info" x="8" y="14" font-size="10"></text>';
      const v = svgView(640, 210, s);
      return {
        el: v.el,
        update(st, io) {
          const y = 200 - (st.pos + 1) * H + 2;
          v.q('car').setAttribute('transform', 'translate(0,' + y.toFixed(1) + ')');
          const dw = 24 * (1 - st.door * 0.9);
          attr(v.q('dl'), { width: dw }); attr(v.q('dr'), { x: 344 - dw, width: dw });
          for (let i = 1; i <= c.floors; i++) v.q('fs' + i).setAttribute('fill', LED(Math.abs(st.pos - (i - 1)) <= 0.04));
          const up = io.out('up'), dn = io.out('down');
          v.q('arr').textContent = up && dn ? '\u26a0' : up ? '\u25b2' : dn ? '\u25bc' : '';
          v.q('info').textContent = 'Car at ' + (st.pos + 1).toFixed(2) + (st.v.crashes ? '   OVERTRAVEL CRASH' : '') + (st.v.moveDoorMs > 0 ? '   moved with door open!' : '');
        },
      };
    },
  };

  // ---------- generic wrapper ----------
  function instance(spec, labelOf) {
    const T = P[spec.type];
    const c = Object.assign({}, JSON.parse(JSON.stringify(T.defaults)), spec.cfg || {});
    if (spec.cfg && spec.cfg.diverters) c.diverters = spec.cfg.diverters; // keep functions
    c.has = {};
    for (const k in spec.map || {}) c.has[k] = true;
    const st = T.create(c);
    return { T, c, st, map: spec.map || {}, inputs: T.inputs(c), labels: labelOf || {} };
  }
  G.LLPlants = { P, instance, rng };
  if (typeof module !== 'undefined') module.exports = G.LLPlants;
})(typeof window !== 'undefined' ? window : globalThis);
