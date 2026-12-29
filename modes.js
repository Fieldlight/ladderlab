/* Field environment for the Virtual Machines, Troubleshooting and HMI modes.
   Sits between the field (operator devices, a virtual machine) and the controller's tags:
     field device -> [wiring fault] -> input terminal (module LED) -> [force] -> input tag
     output tag -> [force] -> output terminal (module LED) -> [wiring/device fault] -> field device -> machine */
(function (G) {
  const PL = G.LLPlants;
  function make(ex, defs, opts) {
    opts = opts || {};
    const byName = {};
    defs.forEach((d) => { byName[d.name] = d; });
    const ins = defs.filter((d) => d.io === 'in'), outs = defs.filter((d) => d.io === 'out');
    const labels = {};
    const plant = ex.plant ? PL.instance(ex.plant) : null;
    const roleOf = {};
    if (plant) for (const r in plant.map) { roleOf[plant.map[r]] = r; labels[r] = plant.map[r]; }
    if (plant) plant.labels = labels;
    const plantTags = new Set(plant ? plant.inputs.map((r) => plant.map[r]).filter(Boolean) : []);
    const faults = (opts.faults || ex.faults || []).slice();
    const E = {
      plant, faults, byName, plantTags,
      field: {}, plantIn: {}, term: {}, outTerm: {}, dev: {}, raw: {},
      forces: {}, forcesOn: true, t: 0,
      isField(n) { return !!(byName[n] && byName[n].io === 'in'); },
      isPlantIn(n) { return plantTags.has(n); },
      setField(n, v) { E.field[n] = v; },
      owns(n) { return /^(M|D|L|H|S)\./.test(n); },
      stat: {},
      get(n) {
        const k = n.slice(2);
        if (n[0] === 'M') { if (!plant) return undefined; const v = plant.st.v[k]; return v === undefined ? 0 : Number(v); }
        if (n[0] === 'D') return Number(E.dev[k] || 0);
        if (n[0] === 'L') return Number((byName[k] && byName[k].io === 'in' ? E.term[k] : E.outTerm[k]) || 0);
        if (n[0] === 'H' && opts.hmiGet) return opts.hmiGet(k);
        if (n[0] === 'S') { const [t, f] = k.split('.'); const s = E.stat[t]; return s ? Number(s[f] || 0) : 0; }
        return undefined;
      },
      hasForces() { return Object.keys(E.forces).length > 0; },
      io: null,
    };
    function faultIn(name, raw) {
      let v = raw;
      for (const f of faults) {
        if (f.tag !== name && f.with !== name) continue;
        if (f.type === 'in_off' && f.tag === name) v = 0;
        else if (f.type === 'in_on' && f.tag === name) v = 1;
        else if (f.type === 'in_invert' && f.tag === name) v = v ? 0 : 1;
        else if (f.type === 'in_swap') v = E.raw[f.tag === name ? f.with : f.tag] || 0;
        else if (f.type === 'in_chatter' && f.tag === name) { if (v && (E.t % f.period) < f.drop) v = 0; }
        else if (f.type === 'in_late' && f.tag === name) { /* sensor responds late */
          const k = '_late' + name; const st = E[k] || (E[k] = { v: raw, t: 0, want: raw });
          if (raw !== st.want) { st.want = raw; st.t = 0; }
          st.t += 10; if (st.t >= f.ms) st.v = st.want; v = st.v;
        }
        else if (f.type === 'ain_fixed' && f.tag === name) v = f.value;
        else if (f.type === 'ain_offset' && f.tag === name) v = Math.max(0, Math.min(32767, v + f.add));
      }
      return v;
    }
    function faultOut(name, v) {
      let o = v;
      for (const f of faults) {
        if (f.type === 'out_dead' && f.tag === name) o = 0;
        else if (f.type === 'out_on' && f.tag === name) o = 1;
        else if (f.type === 'out_swap' && (f.tag === name || f.with === name)) o = E.outTerm[f.tag === name ? f.with : f.tag] || 0;
        else if (f.type === 'out_late' && f.tag === name) {
          const k = '_olate' + name; const st = E[k] || (E[k] = { v, t: 0, want: v });
          if (v !== st.want) { st.want = v; st.t = 0; }
          st.t += 10; if (st.t >= f.ms) st.v = st.want; o = st.v;
        }
      }
      return o;
    }
    // what the plant sees
    E.io = {
      out(role) { const t = plant && plant.map[role]; return t ? (E.dev[t] || 0) : 0; },
      set(role, v) { const t = plant && plant.map[role]; if (t) E.plantIn[t] = v; },
      inVal(role) { const t = plant && plant.map[role]; return t ? (E.term[t] || 0) : 0; },
    };
    E.pre = function (sim, dt) {
      if (plant) plant.T.sense(plant.c, plant.st, E.io);
      for (const d of ins) {
        let raw;
        if (plantTags.has(d.name)) raw = E.plantIn[d.name] || 0;
        else raw = E.field[d.name] !== undefined ? E.field[d.name] : (d.init || 0);
        E.raw[d.name] = raw;
      }
      for (const d of ins) {
        const term = faultIn(d.name, E.raw[d.name]);
        E.term[d.name] = term;
        const val = E.forcesOn && E.forces[d.name] !== undefined ? E.forces[d.name] : term;
        sim.set(d.name, val);
      }
    };
    E.post = function (sim, dt) {
      E.t += dt;
      for (const d of outs) {
        let v = sim.get(d.name);
        if (E.forcesOn && E.forces[d.name] !== undefined) { v = E.forces[d.name]; sim.set(d.name, v); }
        E.outTerm[d.name] = v;
      }
      for (const d of outs) {
        const v = E.dev[d.name] = faultOut(d.name, E.outTerm[d.name]);
        const s = E.stat[d.name] || (E.stat[d.name] = { rises: 0, onMs: 0, last: 0 });
        if (v && !s.last) s.rises++;
        if (v) s.onMs += dt;
        s.last = v ? 1 : 0;
      }
      if (plant) plant.T.step(plant.c, plant.st, E.io, dt);
    };
    E.act = function (id) { if (plant) plant.T.act(plant.c, plant.st, id); };
    E.cmd = function (cmd, arg, ctx) {
      if (cmd === 'act') { E.act(arg.trim()); return true; }
      if (cmd === 'expectlog') {
        const want = arg.trim();
        const got = plant && plant.st.log ? plant.st.log.join(',') : '';
        return got === want ? true : 'expected the machine to move ' + want + ' but it moved ' + (got || '(nothing)');
      }
      if (cmd === 'fault') { const [type, tag, w] = arg.split(/\s+/); faults.push({ type, tag, with: w }); return true; }
      if (cmd === 'until') {
        // until <cond> <maxms>  - run until condition true (or fail)
        const m = /^(\S+?)\s*(>=|<=|!=|=|>|<)\s*(\S+)\s+(\d+)$/.exec(arg.trim());
        if (!m) return 'bad until step';
        const [, n, op, vs, ms] = m; const v = Number(vs);
        const get = () => (E.owns(n) ? E.get(n) : ctx.sim.get(n));
        const ok = () => { const g = get(); return op === '=' ? g === v : op === '!=' ? g !== v : op === '>' ? g > v : op === '<' ? g < v : op === '>=' ? g >= v : g <= v; };
        let t = 0;
        while (!ok() && t < Number(ms)) { ctx.run(10); t += 10; }
        if (!ok()) return 'waited ' + (Number(ms) / 1000) + ' s for ' + n + ' ' + op + ' ' + vs + ' but it was ' + get();
        return true;
      }
      if (opts.hmiCmd) return opts.hmiCmd(cmd, arg, ctx, E);
      return 'unknown test step ' + cmd;
    };
    return E;
  }
  G.LLEnv = { make };
  if (typeof module !== 'undefined') module.exports = G.LLEnv;
})(typeof window !== 'undefined' ? window : globalThis);
