/* Factory Builder mode: free sandbox floors (no grader). Each floor has a starting scene;
   the I/O tags come from the scene, so they change as you add devices. */
(function (G) {
  const R = G.LLREG.factory = G.LLX.registry('F');
  const A = R.add;
  const L = (...rungs) => rungs.join('\n');
  let n = 0;
  const id = () => 'x' + (++n);
  const lk = (o, lock) => (lock === false ? o : Object.assign(o, { lock: true }));
  const conv = (x, y, len, dir, tag, o, lock) => lk(Object.assign({ id: id(), t: 'conv', x, y, len, dir, speed: 1, tag: tag || '', revTag: '', always: false }, o || {}), lock);
  const emit = (x, y, o, lock) => lk(Object.assign({ id: id(), t: 'emit', x, y, every: 3, first: 0.5, pattern: 'S', max: 0, tag: '' }, o || {}), lock);
  const bin = (x, y, name, lock) => lk({ id: id(), t: 'bin', x, y, name }, lock);
  const eye = (x, y, tag, o, lock) => lk(Object.assign({ id: id(), t: 'eye', x, y, kind: 'any', nc: false, tag, axis: 'auto' }, o || {}), lock);
  const push = (x, y, dir, tag, o, lock) => lk(Object.assign({ id: id(), t: 'push', x, y, dir, tag, outTag: '', inTag: '', time: 0.4 }, o || {}), lock);
  const stop = (x, y, tag, o, lock) => lk(Object.assign({ id: id(), t: 'stop', x, y, tag, inv: false }, o || {}), lock);
  const light = (x, y, red, amber, green, lock) => lk({ id: id(), t: 'light', x, y, red: red || '', amber: amber || '', green: green || '' }, lock);
  const pb = (tag, label) => ({ tag, kind: 'pbNO', label });
  const pbNC = (tag, label) => ({ tag, kind: 'pbNC', label });
  const sw = (tag, label) => ({ tag, kind: 'sw', label });
  const es = (tag, label) => ({ tag, kind: 'estop', label });
  const lamp = (tag, label, color) => ({ tag, kind: 'lamp', label, color });
  const scene = (name, w, h, objs, panel, o) => Object.assign({ name, w, h, objs, panel: panel || [], nextId: 100, panelLock: true }, o || {});
  const plus = (sc, objs) => Object.assign(JSON.parse(JSON.stringify(sc)), { objs: JSON.parse(JSON.stringify(sc.objs)).concat(objs) });

  // ===================================================================
  R.level(1, 'Sandbox floors', 'Free build floors - no grader. Place conveyors, emitters, sensors, pushers, stoppers, bins and stack lights, name their I/O tags, then program them in ladder and Go Online.');
  R.cur.free = true;
  A({ title: 'Empty floor', diff: 1, sandbox: true,
    brief: 'An empty factory floor that is all yours. Open the Scene tab (above the editor), pick a part on the scene toolbar and click the floor to place it. Select a part to set its tag names in the panel on the right; every tag you name becomes a controller I/O tag. Then write your ladder logic in MainRoutine and Go Online (F5) - the Machine View tab shows your factory running in 3D.',
    concept: 'Build, wire, program, test - the same loop as commissioning a real line.',
    hints: ['Start simple: an emitter on top of a conveyor, with a bin at the far end. Name the conveyor tag (for example Conveyor1) and add a Start / Stop push button pair to the operator panel.', 'Boxes only move while their belt runs. A box that leaves the end of a belt with no bin or belt after it falls on the floor.', 'Tags for timers, counters and internal bits: create them in Controller Tags (or with New Tag...).'],
    scene: scene('My factory', 18, 11, [], [], { panelLock: false }), tests: [] });
  A({ title: 'Example line', diff: 1, sandbox: true,
    brief: 'A small working line to learn the tools on: Start / Stop run the conveyor, a photo-eye counts the boxes and the green light shows the line is running. The program is already written - Go Online (F5), press Start in the Operator Panel and watch it in the Machine View. Then change it: add a pusher and a second bin, sort the tall boxes (pattern S S T), add an amber light... Everything here can be edited.',
    concept: 'Read a working example first, then extend it.',
    hints: ['Select the emitter to change how often it drops boxes and which kinds (S standard, T tall, R red, M metal, ? random).', 'A pusher goes beside the belt facing it; a bin on the other side of the belt catches what it pushes.', 'Use a High photo-eye to see only tall boxes, a Colour sensor for red ones, an Inductive sensor for metal parts.'],
    scene: scene('Example line', 16, 9, [emit(1, 4, { pattern: 'SST' }, false), conv(1, 4, 12, 0, 'Conveyor', {}, false), eye(11, 4, 'PE_Count', {}, false), bin(13, 4, 'Good', false), light(3, 2, '', '', 'Green_Light', false)],
      [pb('Start_PB', 'Start'), pbNC('Stop_PB', 'Stop'), pb('Reset_PB', 'Reset count')], { panelLock: false }),
    tags: [['Box_Count', 'COUNTER', 'Boxes counted at PE_Count']],
    starter: L('[XIC(Start_PB),XIC(Conveyor)]XIC(Stop_PB)OTE(Conveyor);', 'XIC(Conveyor)OTE(Green_Light);', 'XIC(PE_Count)CTU(Box_Count,9999,0);', 'XIC(Reset_PB)RES(Box_Count);'),
    tests: [] });
  A({ title: 'Sorting yard', diff: 1, sandbox: true,
    brief: 'A long belt fed with a random mix of standard, tall, red and metal boxes, and plenty of room around it. Design your own sorting system: add sensors, pushers, side belts and bins. Nothing here is locked.',
    concept: 'Free design: choose sensors that can tell the products apart, and place pushers where the timing works.',
    hints: ['A beam is a line across the middle of its cell: a box is seen while its body crosses that line.', 'Fire a pusher when its sensor (placed in the same column) sees the box, and retract it after about 0.5 s or on its extended limit switch.', 'Side belts: a box pushed onto a belt running away from the main line is carried off - corners also work, a belt that ends on another belt hands its boxes over.'],
    scene: scene('Sorting yard', 20, 12, [emit(1, 5, { pattern: '?', every: 2.5 }, false), conv(1, 5, 16, 0, 'Main_Belt', {}, false), bin(17, 5, 'End', false)], [sw('Run_SS', 'Run')], { panelLock: false }),
    starter: 'XIC(Run_SS)OTE(Main_Belt);', tests: [] });

  if (typeof module !== 'undefined') module.exports = R;
})(typeof window !== 'undefined' ? window : globalThis);
