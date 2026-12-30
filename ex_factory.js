/* Factory Builder mode: sandboxes and build challenges. Each exercise has a starting scene
   (objects marked lock are part of the exercise and cannot be changed). The I/O tags come from
   the scene, so they change as you add devices. Tests only read the machine (M.*) and the
   panel/locked tags, so any device names you choose work. */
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
  R.level(1, 'Sandbox', 'Free build floors - no grader. Place conveyors, emitters, sensors, pushers, stoppers, bins and stack lights, name their I/O tags, then program them in ladder and Go Online.');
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

  // ===================================================================
  R.level(2, 'Run the line', 'The scene is built for you - program it. Conveyors, sensors and bins with a lock are part of the exercise.');
  const S21 = scene('Start / stop', 14, 7, [emit(1, 3), conv(1, 3, 10, 0, 'Conveyor'), bin(11, 3, 'Bin')], [pb('Start_PB', 'Start'), pbNC('Stop_PB', 'Stop'), lamp('Running_Lamp', 'Running', 'green')]);
  A({ title: 'Start / stop the conveyor', diff: 2,
    brief: 'Boxes drop onto the conveyor from the emitter. Tap Start_PB to run the belt continuously and Stop_PB (normally closed) to stop it. Running_Lamp is on while the belt runs. The boxes travel into the bin at the end.',
    concept: 'The seal-in circuit drives a real belt: stop it and the boxes stop where they are.',
    hints: ['Seal in the motor output: [XIC(Start_PB),XIC(Conveyor)] then the stop.', 'The NC stop reads 1 when not pressed: XIC(Stop_PB).', '[XIC(Start_PB),XIC(Conveyor)]XIC(Stop_PB)OTE(Conveyor); XIC(Conveyor)OTE(Running_Lamp);'],
    scene: S21,
    solution: L('[XIC(Start_PB),XIC(Conveyor)]XIC(Stop_PB)OTE(Conveyor);', 'XIC(Conveyor)OTE(Running_Lamp);'),
    tests: [['Start delivers boxes', 'tap Start_PB;wait 19000;expect M.in_Bin>=3;expect Running_Lamp=1'], ['Stop halts the belt', 'tap Start_PB;wait 3000;tap Stop_PB;wait 12000;expect D.Conveyor=0;expect M.in_Bin=0;expect Running_Lamp=0'], ['Stop held beats Start', 'press Stop_PB;tap Start_PB;wait 1000;expect D.Conveyor=0']] });

  A({ title: 'Do not drop boxes', diff: 3,
    brief: 'This belt has no bin at the end - an operator takes each box off by hand (use "Take boxes off belt ends" in the Machine View). With Run_SS on, run the belt, but stop it while PE_End sees a box so nothing falls on the floor. Box_Waiting lights while a box waits. When the box is taken the belt starts again by itself.',
    concept: 'A photo-eye as a permissive: XIO(PE_End) in series with the run switch.',
    hints: ['The starter runs the belt with Run_SS only - try it and watch the boxes fall.', 'Add XIO(PE_End) to the motor rung.', 'XIC(Run_SS)XIO(PE_End)OTE(Conveyor); XIC(PE_End)OTE(Box_Waiting);'],
    scene: scene('Hand take-off', 13, 7, [emit(1, 3), conv(1, 3, 10, 0, 'Conveyor'), eye(10, 3, 'PE_End')], [sw('Run_SS', 'Run'), lamp('Box_Waiting', 'Box waiting', 'amber')]),
    starter: 'XIC(Run_SS)OTE(Conveyor);',
    solution: L('XIC(Run_SS)XIO(PE_End)OTE(Conveyor);', 'XIC(PE_End)OTE(Box_Waiting);'),
    tests: [['Nothing falls off the end', 'on Run_SS;wait 25000;expect M.fell=0;expect Box_Waiting=1;expect D.Conveyor=0'], ['Taking the box restarts the belt', 'on Run_SS;wait 25000;act take;wait 300;expect D.Conveyor=1;expect Box_Waiting=0'], ['Keeps working', 'on Run_SS;wait 14000;act take;wait 14000;act take;wait 14000;expect M.fell=0;expect M.taken>=2'], ['Off without Run_SS', 'wait 3000;expect D.Conveyor=0']] });

  A({ title: 'Jog forward and reverse', diff: 3,
    brief: 'The emitter drops boxes in the middle of a reversible belt with a bin at each end. Holding Jog_Fwd runs the belt forward (Conv_Fwd, towards the Right bin); holding Jog_Rev runs it in reverse (Conv_Rev, Left bin). The motor starter must never get both commands - if both buttons are held, nothing runs.',
    concept: 'Interlocking: each direction is blocked by the other button and by the other output.',
    hints: ['The starter has no interlock: hold both buttons and the machine reports a run + reverse conflict.', 'Put XIO(Jog_Rev)XIO(Conv_Rev) in the forward rung.', 'XIC(Jog_Fwd)XIO(Jog_Rev)XIO(Conv_Rev)OTE(Conv_Fwd); XIC(Jog_Rev)XIO(Jog_Fwd)XIO(Conv_Fwd)OTE(Conv_Rev);'],
    scene: scene('Reversing belt', 14, 7, [bin(0, 3, 'Left'), conv(1, 3, 12, 0, 'Conv_Fwd', { revTag: 'Conv_Rev' }), emit(6, 3, { every: 2.5 }), bin(13, 3, 'Right')], [pb('Jog_Fwd', 'Jog fwd'), pb('Jog_Rev', 'Jog rev')]),
    starter: L('XIC(Jog_Fwd)OTE(Conv_Fwd);', 'XIC(Jog_Rev)OTE(Conv_Rev);'),
    solution: L('XIC(Jog_Fwd)XIO(Jog_Rev)XIO(Conv_Rev)OTE(Conv_Fwd);', 'XIC(Jog_Rev)XIO(Jog_Fwd)XIO(Conv_Fwd)OTE(Conv_Rev);'),
    tests: [['Forward jog goes right', 'press Jog_Fwd;wait 9000;expect M.in_Right>=1;expect M.in_Left=0'], ['Reverse jog goes left', 'press Jog_Rev;wait 9000;expect M.in_Left>=1;expect M.in_Right=0'], ['Both buttons: nothing runs', 'press Jog_Fwd;press Jog_Rev;wait 2000;expect M.conflictMs=0;expect D.Conv_Fwd=0;expect D.Conv_Rev=0'], ['Idle without a button', 'wait 3000;expect D.Conv_Fwd=0;expect D.Conv_Rev=0']] });

  A({ title: 'Corner transfer with run-on', diff: 4,
    brief: 'The Infeed belt hands its boxes over to the Outfeed belt at a corner. Start_PB / Stop_PB (NC) start and stop the line (use an internal Line_Run bit). Infeed runs while the line runs. Outfeed runs while the line runs AND for 4 s after it stops, so the corner is always cleared.',
    concept: 'An off-delay timer (TOF) keeps the downstream belt running after the upstream one stops.',
    hints: ['Seal in Line_Run with Start / Stop, then XIC(Line_Run)OTE(Infeed);', 'TOF(Runon_Timer,4000,0) on XIC(Line_Run): its .DN bit stays on for 4 s after the rung goes false.', 'XIC(Line_Run)TOF(Runon_Timer,4000,0); XIC(Runon_Timer.DN)OTE(Outfeed);'],
    scene: scene('Corner', 12, 10, [emit(1, 2), conv(1, 2, 8, 0, 'Infeed'), conv(9, 2, 6, 1, 'Outfeed'), bin(9, 8, 'Bin')], [pb('Start_PB', 'Start'), pbNC('Stop_PB', 'Stop')]),
    tags: [['Line_Run', 'BOOL', 'Line running'], ['Runon_Timer', 'TIMER', 'Outfeed run-on']],
    starter: L('[XIC(Start_PB),XIC(Line_Run)]XIC(Stop_PB)OTE(Line_Run);', 'XIC(Line_Run)OTE(Infeed);'),
    solution: L('[XIC(Start_PB),XIC(Line_Run)]XIC(Stop_PB)OTE(Line_Run);', 'XIC(Line_Run)OTE(Infeed);', 'XIC(Line_Run)TOF(Runon_Timer,4000,0);', 'XIC(Runon_Timer.DN)OTE(Outfeed);'),
    tests: [['Boxes get round the corner', 'tap Start_PB;wait 25000;expect M.in_Bin>=3;expect M.fell=0'], ['Outfeed runs on for 4 s', 'tap Start_PB;wait 5000;tap Stop_PB;wait 1000;expect D.Infeed=0;expect D.Outfeed=1;wait 3800;expect D.Outfeed=0'], ['Stop held beats Start', 'press Stop_PB;tap Start_PB;wait 500;expect D.Infeed=0;expect D.Outfeed=0']] });

  A({ title: 'Release one box at a time', diff: 5,
    brief: 'Boxes queue up against a pop-up stopper (Gate_Up raises it). The belt runs while Run_SS is on. The gate is up normally. Each tap of Release_PB lowers the gate for 0.5 s - just long enough for the front box to pass but not the one behind it, which is touching it.',
    concept: 'A one-shot (ONS) starts a pulse timer; the timer length is set by the machine, not by the button.',
    hints: ['If the gate stays down while the button is held, several boxes slip through.', 'XIC(Release_PB)ONS(Rel_ONS)OTL(Releasing); XIC(Releasing)TON(Release_Timer,500,0); XIC(Release_Timer.DN)OTU(Releasing);', 'XIC(Run_SS)OTE(Conveyor); XIO(Releasing)OTE(Gate_Up);'],
    scene: scene('Escapement', 14, 7, [emit(1, 3, { every: 2 }), conv(1, 3, 10, 0, 'Conveyor'), stop(6, 3, 'Gate_Up'), bin(11, 3, 'Bin')], [sw('Run_SS', 'Run'), pb('Release_PB', 'Release')]),
    tags: [['Rel_ONS', 'BOOL', 'One-shot storage'], ['Releasing', 'BOOL', 'Gate down'], ['Release_Timer', 'TIMER', 'Gate down time']],
    starter: L('XIC(Run_SS)OTE(Conveyor);', 'XIO(Release_PB)OTE(Gate_Up);'),
    solution: L('XIC(Run_SS)OTE(Conveyor);', 'XIC(Release_PB)ONS(Rel_ONS)OTL(Releasing);', 'XIC(Releasing)TON(Release_Timer,500,0);', 'XIC(Release_Timer.DN)OTU(Releasing);', 'XIO(Releasing)OTE(Gate_Up);'),
    tests: [['Gate holds the queue', 'on Run_SS;wait 15000;expect M.in_Bin=0;expect D.Gate_Up=1'], ['One box per tap', 'on Run_SS;wait 15000;tap Release_PB;wait 6000;expect M.in_Bin=1;tap Release_PB;wait 6000;expect M.in_Bin=2'], ['A long press still releases one box', 'on Run_SS;wait 15000;press Release_PB;wait 2500;release Release_PB;wait 5000;expect M.in_Bin=1']] });

  // ===================================================================
  R.level(3, 'Build and sort', 'Now you add the devices yourself: place sensors and pushers on the scene, name their tags, and write the program. The grader only looks at where the boxes end up, so any tag names work.');
  const S31 = scene('Count a batch', 14, 7, [emit(1, 3), conv(1, 3, 10, 0, 'Conveyor'), bin(11, 3, 'Bin')], [pb('Start_PB', 'Start'), pbNC('Stop_PB', 'Stop'), pb('Reset_PB', 'Reset'), lamp('Batch_Done', 'Batch done', 'amber')]);
  A({ title: 'Count a batch of five', diff: 4,
    brief: 'There is no sensor on this line yet. Add a photo-eye near the end of the belt (Scene tab: + Sensor, then click a belt cell) and give it a tag name such as PE_Count. Start_PB / Stop_PB (NC) run the belt. Count the boxes with Box_Count (CTU, preset 5); when the 5th box has been counted, stop the belt and light Batch_Done, so the 6th box stays on the belt. Reset_PB resets the count; then Start runs the next batch.',
    concept: 'Adding a field device: place it, name its tag, use the tag in the program.',
    hints: ['Place the sensor in one of the last belt cells. Its tag then appears in Controller Tags as an input.', 'XIC(PE_Count)CTU(Box_Count,5,0); XIC(Box_Count.DN)OTE(Batch_Done);', 'Add XIO(Box_Count.DN) to the conveyor seal-in, and XIC(Reset_PB)RES(Box_Count);'],
    scene: S31, solScene: plus(S31, [eye(10, 3, 'PE_Count', {}, false)]),
    tags: [['Box_Count', 'COUNTER', 'Boxes in this batch']],
    solution: L('[XIC(Start_PB),XIC(Conveyor)]XIC(Stop_PB)XIO(Box_Count.DN)OTE(Conveyor);', 'XIC(PE_Count)CTU(Box_Count,5,0);', 'XIC(Box_Count.DN)OTE(Batch_Done);', 'XIC(Reset_PB)RES(Box_Count);'),
    tests: [['Five boxes, then stop', 'tap Start_PB;wait 45000;expect M.in_Bin>=4;expect M.in_Bin<=5;expect Batch_Done=1;expect D.Conveyor=0'], ['Reset starts a new batch', 'tap Start_PB;wait 45000;tap Reset_PB;tap Start_PB;wait 12000;expect Batch_Done=0;expect M.in_Bin>=6'], ['Stop works mid-batch', 'tap Start_PB;wait 6000;tap Stop_PB;wait 3000;expect D.Conveyor=0;expect Batch_Done=0']] });

  const S32 = scene('Tall box reject', 15, 8, [emit(1, 3, { pattern: 'SST' }), conv(1, 3, 12, 0, 'Conveyor'), bin(13, 3, 'Good'), bin(8, 4, 'Reject')], [sw('Run_SS', 'Run')]);
  A({ title: 'Kick out the tall boxes', diff: 5,
    brief: 'Every third box is a tall box, which must go into the Reject bin beside the belt. Build the reject station: a High photo-eye (+ Sensor, type "High photo-eye") in the belt cell next to the Reject bin, and a pusher on the other side of the belt facing the bin (+ Pusher; Rotate until its arrow points at the belt). The belt runs with Run_SS. When the high eye sees a tall box, extend the pusher for 0.6 s.',
    concept: 'Sensor type matters: a high photo-eye only sees products taller than the rest.',
    hints: ['Pusher in cell (8, 2) pushing south, high eye in belt cell (8, 3). Watch the cell numbers in the properties panel.', 'XIC(PE_Tall)OTL(Pusher_Tall); XIC(Pusher_Tall)TON(Kick_Timer,600,0); XIC(Kick_Timer.DN)OTU(Pusher_Tall);', 'And XIC(Run_SS)OTE(Conveyor);'],
    scene: S32, solScene: plus(S32, [eye(8, 3, 'PE_Tall', { kind: 'tall' }, false), push(8, 2, 1, 'Pusher_Tall', {}, false)]),
    tags: [['Kick_Timer', 'TIMER', 'Pusher stroke time']],
    starter: 'XIC(Run_SS)OTE(Conveyor);',
    solution: L('XIC(Run_SS)OTE(Conveyor);', 'XIC(PE_Tall)OTL(Pusher_Tall);', 'XIC(Pusher_Tall)TON(Kick_Timer,600,0);', 'XIC(Kick_Timer.DN)OTU(Pusher_Tall);'),
    tests: [['Tall boxes are rejected', 'on Run_SS;wait 40000;expect M.in_Reject_T>=3;expect M.in_Good_T=0;expect M.fell=0'], ['Standard boxes go through', 'on Run_SS;wait 40000;expect M.in_Reject_S=0;expect M.in_Good_S>=6']] });

  const S33 = scene('Red box reject', 15, 8, [emit(1, 4, { pattern: 'SRS' }), conv(1, 4, 12, 0, 'Conveyor'), bin(13, 4, 'Good'), bin(8, 3, 'Red')], [sw('Run_SS', 'Run')]);
  A({ title: 'Red boxes, with limit switches', diff: 6,
    brief: 'Red boxes go into the Red bin on the north side of the belt. Place a Colour sensor and a pusher south of the belt pushing north. This time give the pusher its limit switches: name an Extended limit tag (e.g. Pusher_Out) and a Retracted limit tag (e.g. Pusher_In) in its properties. Extend the pusher when a red box is seen and retract it as soon as the extended limit is made - no timer. The belt runs with Run_SS.',
    concept: 'Feedback from limit switches: the cylinder decides when the stroke is done, not a guessed time.',
    hints: ['Pusher in cell (8, 5) facing north, colour sensor in belt cell (8, 4).', 'XIC(PE_Red)OTL(Pusher_Red); XIC(Pusher_Out)OTU(Pusher_Red);', 'Only fire again when the pusher is back: XIC(PE_Red)XIC(Pusher_In)OTL(Pusher_Red);'],
    scene: S33, solScene: plus(S33, [eye(8, 4, 'PE_Red', { kind: 'red' }, false), push(8, 5, 3, 'Pusher_Red', { outTag: 'Pusher_Out', inTag: 'Pusher_In' }, false)]),
    starter: 'XIC(Run_SS)OTE(Conveyor);',
    solution: L('XIC(Run_SS)OTE(Conveyor);', 'XIC(PE_Red)XIC(Pusher_In)OTL(Pusher_Red);', 'XIC(Pusher_Out)OTU(Pusher_Red);'),
    tests: [['Red boxes are rejected', 'on Run_SS;wait 40000;expect M.in_Red_R>=3;expect M.in_Good_R=0;expect M.fell=0'], ['Other boxes go through', 'on Run_SS;wait 40000;expect M.in_Red_S=0;expect M.in_Good_S>=6']] });

  const S34 = scene('Three-way sort', 17, 9, [emit(1, 4, { pattern: 'SMR', every: 2.5 }), conv(1, 4, 13, 0, 'Conveyor'), bin(6, 5, 'Metal'), bin(10, 3, 'Red'), bin(14, 4, 'Good')], [sw('Run_SS', 'Run'), lamp('Running_Lamp', 'Running', 'green')]);
  A({ title: 'Three-way sort', diff: 7,
    brief: 'A mix of standard boxes, red boxes and metal parts. Metal parts go into the Metal bin (south side), red boxes into the Red bin (north side), everything else to Good at the end. Build two stations - an inductive sensor with a pusher, and a colour sensor with a pusher - and program them. Run_SS runs the belt and lights Running_Lamp.',
    concept: 'Several stations on one line, each with its own sensor, actuator and timing.',
    hints: ['Metal station: inductive sensor in belt cell (6, 4), pusher at (6, 3) pushing south. Red station: colour sensor at (10, 4), pusher at (10, 5) pushing north.', 'Each station is the same three rungs: latch on the sensor, time the stroke, unlatch.', 'Use two timers (Metal_Timer, Red_Timer) of about 600 ms.'],
    scene: S34, solScene: plus(S34, [eye(6, 4, 'PE_Metal', { kind: 'metal' }, false), push(6, 3, 1, 'Pusher_Metal', {}, false), eye(10, 4, 'PE_Red', { kind: 'red' }, false), push(10, 5, 3, 'Pusher_Red', {}, false)]),
    tags: [['Metal_Timer', 'TIMER', 'Metal pusher stroke'], ['Red_Timer', 'TIMER', 'Red pusher stroke']],
    starter: L('XIC(Run_SS)OTE(Conveyor);', 'XIC(Conveyor)OTE(Running_Lamp);'),
    solution: L('XIC(Run_SS)OTE(Conveyor);', 'XIC(Conveyor)OTE(Running_Lamp);', 'XIC(PE_Metal)OTL(Pusher_Metal);', 'XIC(Pusher_Metal)TON(Metal_Timer,600,0);', 'XIC(Metal_Timer.DN)OTU(Pusher_Metal);', 'XIC(PE_Red)OTL(Pusher_Red);', 'XIC(Pusher_Red)TON(Red_Timer,600,0);', 'XIC(Red_Timer.DN)OTU(Pusher_Red);'),
    tests: [['Metal parts sorted', 'on Run_SS;wait 45000;expect M.in_Metal_M>=4;expect M.in_Metal_S=0;expect M.in_Metal_R=0'], ['Red boxes sorted', 'on Run_SS;wait 45000;expect M.in_Red_R>=4;expect M.in_Red_S=0;expect M.in_Red_M=0'], ['Only standard boxes reach the end', 'on Run_SS;wait 45000;expect M.in_Good_S>=4;expect M.in_Good_M=0;expect M.in_Good_R=0;expect M.fell=0;expect Running_Lamp=1']] });

  // ===================================================================
  R.level(4, 'Line control', 'Whole-line logic: zones, status lights, the E-stop and counting.');
  const S41 = scene('Accumulation', 13, 7, [emit(1, 3, { every: 2 }), conv(1, 3, 5, 0, 'Zone1'), conv(6, 3, 5, 0, 'Zone2')], [sw('Run_SS', 'Run')]);
  A({ title: 'Accumulation zones', diff: 6,
    brief: 'Two belts in a row; an operator takes boxes off the end of Zone2 ("Take boxes off belt ends"). Place a photo-eye at the end of each zone (last cell of Zone1 and of Zone2). With Run_SS on: Zone2 runs unless a box waits at its end eye. Zone1 keeps running to close up the gaps - it only stops when a box is at its own end eye AND Zone2 is stopped. Nothing may fall off the end.',
    concept: 'Zero-pressure accumulation: each zone decides from its own eye and the state of the zone after it.',
    hints: ['Eyes in cells (5, 3) and (10, 3).', 'XIC(Run_SS)XIO(PE_Z2)OTE(Zone2);', 'XIC(Run_SS)[XIO(PE_Z1),XIC(Zone2)]OTE(Zone1);'],
    scene: S41, solScene: plus(S41, [eye(5, 3, 'PE_Z1', {}, false), eye(10, 3, 'PE_Z2', {}, false)]),
    starter: L('XIC(Run_SS)OTE(Zone1);', 'XIC(Run_SS)OTE(Zone2);'),
    solution: L('XIC(Run_SS)XIO(PE_Z2)OTE(Zone2);', 'XIC(Run_SS)[XIO(PE_Z1),XIC(Zone2)]OTE(Zone1);'),
    tests: [['Nothing falls off', 'on Run_SS;wait 30000;expect M.fell=0;expect D.Zone2=0;expect D.Zone1=0'], ['Zone1 closes the gaps', 'on Run_SS;wait 9700;expect D.Zone2=0;expect D.Zone1=1'], ['Taking a box restarts Zone2', 'on Run_SS;wait 30000;act take;wait 300;expect D.Zone2=1'], ['Off without Run_SS', 'wait 3000;expect D.Zone1=0;expect D.Zone2=0']] });

  const S42 = scene('Complete cell', 16, 9, [emit(1, 4, { pattern: 'SST', every: 2.5, tag: 'Feeder' }), conv(1, 4, 12, 0, 'Conveyor'), bin(13, 4, 'Good'), bin(8, 5, 'Reject'), light(2, 2, 'Red_Light', 'Amber_Light', 'Green_Light')],
    [pb('Start_PB', 'Start'), pbNC('Stop_PB', 'Stop'), pb('Reset_PB', 'Reject bin emptied'), es('E_Stop', 'E-stop')]);
  A({ title: 'Complete cell', diff: 8,
    brief: 'Put it all together. Start_PB / Stop_PB (NC) run the line: Conveyor and the Feeder (the emitter only drops boxes while Feeder is on). E_Stop (NC) stops everything immediately and the line needs a new Start after it is released. Build a tall-box reject station (high eye + pusher into the Reject bin). Stack light: Green while running, Red while the E-stop is pressed, Amber when 3 or more boxes have been rejected ("empty the reject bin") until Reset_PB is pressed.',
    concept: 'A small but complete machine: run logic, safety, a station, counting and operator signals.',
    hints: ['Station: high eye at (8, 4), pusher at (8, 3) pushing south.', 'Line_Run seal-in: [XIC(Start_PB),XIC(Line_Run)]XIC(Stop_PB)XIC(E_Stop)OTE(Line_Run); then Conveyor, Feeder and Green_Light from Line_Run; XIO(E_Stop)OTE(Red_Light);', 'Count rejects: XIC(PE_Tall)CTU(Reject_Count,3,0); XIC(Reject_Count.DN)OTE(Amber_Light); XIC(Reset_PB)RES(Reject_Count);'],
    scene: S42, solScene: plus(S42, [eye(8, 4, 'PE_Tall', { kind: 'tall' }, false), push(8, 3, 1, 'Pusher_Tall', {}, false)]),
    tags: [['Line_Run', 'BOOL', 'Line running'], ['Kick_Timer', 'TIMER', 'Pusher stroke'], ['Reject_Count', 'COUNTER', 'Boxes rejected']],
    solution: L('[XIC(Start_PB),XIC(Line_Run)]XIC(Stop_PB)XIC(E_Stop)OTE(Line_Run);', 'XIC(Line_Run)OTE(Conveyor);', 'XIC(Line_Run)OTE(Feeder);', 'XIC(Line_Run)OTE(Green_Light);', 'XIO(E_Stop)OTE(Red_Light);', 'XIC(PE_Tall)OTL(Pusher_Tall);', 'XIC(Pusher_Tall)TON(Kick_Timer,600,0);', 'XIC(Kick_Timer.DN)OTU(Pusher_Tall);', 'XIC(PE_Tall)CTU(Reject_Count,3,0);', 'XIC(Reject_Count.DN)OTE(Amber_Light);', 'XIC(Reset_PB)RES(Reject_Count);'),
    tests: [['Sorts while running', 'tap Start_PB;wait 40000;expect M.in_Reject_T>=4;expect M.in_Good_T=0;expect M.in_Reject_S=0;expect M.fell=0;expect Green_Light=1'], ['Amber after 3 rejects, Reset clears it', 'tap Start_PB;wait 40000;expect Amber_Light=1;tap Reset_PB;wait 200;expect Amber_Light=0'], ['E-stop stops everything', 'tap Start_PB;wait 4000;press E_Stop;wait 300;expect D.Conveyor=0;expect D.Feeder=0;expect Red_Light=1;expect Green_Light=0;release E_Stop;wait 500;expect D.Conveyor=0;expect Red_Light=0'], ['Stop stops the feeder', 'tap Start_PB;wait 3000;tap Stop_PB;wait 300;expect Green_Light=0;expect D.Feeder=0;expect D.Conveyor=0']] });

  if (typeof module !== 'undefined') module.exports = R;
})(typeof window !== 'undefined' ? window : globalThis);
