/* Virtual Machines mode: LadderLab exercises redone on animated machines.
   Sensors are driven by the machine; the grader runs your program against the machine model. */
(function (G) {
  const R = G.LLREG.vm;
  const A = R.add;
  const L = (...rungs) => rungs.join('\n');
  const S = (n) => 'EQU(Step,' + n + ')';
  const stepTag = ['Step', 'DINT', 'Sequence step'];

  // ===================================================================
  R.level(1, 'Conveyor', 'A belt conveyor with an infeed, photo-eyes and a delivery bin. Boxes only move when your program runs the motor.');
  const CONV = (cfg, map) => ({ type: 'conveyor', map, cfg });
  A({ title: 'Jog the conveyor', diff: 1, based: '1.12',
    brief: 'Boxes drop onto the belt from the infeed. Make the belt run only while Jog_PB is held, so the operator can inch boxes along. Hold Jog in the operator panel and watch the boxes travel into the bin.',
    concept: 'An output follows an input: XIC drives OTE. Here the output is a real motor that moves product.',
    hints: ['One rung is enough.', 'XIC(Jog_PB) examines the button.', 'XIC(Jog_PB)OTE(Conveyor_Motor);'],
    io: [['Jog_PB', 'pbNO', 'Jog'], ['Conveyor_Motor', 'motor', 'Belt motor']],
    plant: CONV({ feed: { every: 2500, first: 200 } }, { run: 'Conveyor_Motor' }),
    solution: 'XIC(Jog_PB)OTE(Conveyor_Motor);',
    tests: [['Holding Jog delivers a box', 'press Jog_PB;wait 6500;expect M.delivered>=1'], ['Releasing Jog stops the belt', 'press Jog_PB;wait 2000;release Jog_PB;wait 300;expect D.Conveyor_Motor=0;wait 4000;expect M.delivered=0'], ['Belt idle without Jog', 'wait 3000;expect M.runMs=0']] });

  A({ title: 'Start / stop the conveyor', diff: 2, based: '2.11',
    brief: 'Tap Start_PB to run the conveyor continuously; tap Stop_PB (normally closed) to stop it. Running_Lamp shows the belt is running. Boxes arrive every 2.5 s.',
    concept: 'The seal-in circuit with a normally-closed stop, now driving a real belt.',
    hints: ['Branch Start_PB with the motor contact to hold it on.', 'The NC stop button reads 1 when not pressed, so examine it with XIC.', '[XIC(Start_PB),XIC(Conveyor)]XIC(Stop_PB)OTE(Conveyor); then XIC(Conveyor)OTE(Running_Lamp);'],
    io: [['Start_PB', 'pbNO', 'Start'], ['Stop_PB', 'pbNC', 'Stop'], ['Conveyor', 'motor', 'Belt motor'], ['Running_Lamp', 'lamp', 'Running', { color: 'green' }]],
    plant: CONV({ feed: { every: 2500, first: 300 } }, { run: 'Conveyor' }),
    solution: L('[XIC(Start_PB),XIC(Conveyor)]XIC(Stop_PB)OTE(Conveyor);', 'XIC(Conveyor)OTE(Running_Lamp);'),
    tests: [['Start keeps the belt running', 'tap Start_PB;wait 12000;expect M.delivered>=3;expect Running_Lamp=1'], ['Stop halts the belt', 'tap Start_PB;wait 3000;tap Stop_PB;wait 4000;expect D.Conveyor=0;expect M.delivered=0;expect Running_Lamp=0'], ['Stop held beats Start', 'press Stop_PB;tap Start_PB;wait 1000;expect D.Conveyor=0']] });

  A({ title: 'Stop when a box reaches the end', diff: 2, based: '1.11',
    brief: 'This belt ends at a fixed stop instead of a bin. With Run_SS on, run the belt - but stop it as soon as PE_End sees a box at the end, so boxes do not grind against the stop. Box_Waiting lights while a box waits. When the operator takes the box off (button in the machine view), the belt restarts by itself.',
    concept: 'A photo-eye used as a permissive: XIO(PE_End) in series with the run switch.',
    hints: ['Two rungs: the motor and the lamp.', 'The motor needs Run_SS on AND no box at the end.', 'XIC(Run_SS)XIO(PE_End)OTE(Conveyor); XIC(PE_End)OTE(Box_Waiting);'],
    io: [['Run_SS', 'sw', 'Run'], ['PE_End', 'sens', 'Box at end'], ['Conveyor', 'motor', 'Belt motor'], ['Box_Waiting', 'lamp', 'Box waiting', { color: 'amber' }]],
    plant: CONV({ end: 'stop', feed: { every: 2500, first: 300 }, sensors: [{ role: 'pe_end', x: 95 }] }, { run: 'Conveyor', pe_end: 'PE_End' }),
    solution: L('XIC(Run_SS)XIO(PE_End)OTE(Conveyor);', 'XIC(PE_End)OTE(Box_Waiting);'),
    tests: [['Belt stops at the end eye', 'on Run_SS;wait 8000;expect Box_Waiting=1;expect D.Conveyor=0;expect M.stallMs<100'], ['Taking the box restarts the belt', 'on Run_SS;wait 8000;act take;wait 500;expect D.Conveyor=1;expect M.delivered=1;expect Box_Waiting=0'], ['Run switch off: belt stopped', 'wait 3000;expect D.Conveyor=0']] });

  A({ title: 'Jam detection', diff: 4, based: '3.3',
    brief: 'A box can jam in front of PE_Jam (use "Jam next box" in the machine view). Boxes normally block the eye for under half a second. If the eye stays blocked for 2 s while the belt is running, latch Jam_Lamp and stop the belt (Run_SS on runs it). After clearing the jam, the operator presses Reset_PB to unlatch the alarm and the belt runs again.',
    concept: 'A TON as a "stuck" detector - only timed while the belt runs - plus a latched alarm with reset.',
    hints: ['XIC(Conveyor)XIC(PE_Jam)TON(Jam_Timer,2000,0); - timing only while running stops a stopped belt looking jammed.', 'XIC(Jam_Timer.DN)OTL(Jam_Lamp); XIC(Reset_PB)OTU(Jam_Lamp);', 'XIC(Run_SS)XIO(Jam_Lamp)OTE(Conveyor);'],
    io: [['Run_SS', 'sw', 'Run'], ['Reset_PB', 'pbNO', 'Reset'], ['PE_Jam', 'sens', 'Jam eye'], ['Conveyor', 'motor', 'Belt motor'], ['Jam_Lamp', 'lamp', 'Jam', { color: 'red' }]],
    tags: [['Jam_Timer', 'TIMER', 'Jam timer']],
    plant: CONV({ feed: { every: 2500, first: 300 }, sensors: [{ role: 'pe_jam', x: 50 }], jamAt: 50 }, { run: 'Conveyor', pe_jam: 'PE_Jam' }),
    solution: L('XIC(Conveyor)XIC(PE_Jam)TON(Jam_Timer,2000,0);', 'XIC(Jam_Timer.DN)OTL(Jam_Lamp);', 'XIC(Reset_PB)OTU(Jam_Lamp);', 'XIC(Run_SS)XIO(Jam_Lamp)OTE(Conveyor);'),
    tests: [['Normal boxes: no alarm', 'on Run_SS;wait 12000;expect Jam_Lamp=0;expect M.delivered>=3'], ['A jam stops the belt within 2 s', 'on Run_SS;act jam;wait 5000;expect M.jams=1;expect Jam_Lamp=1;expect D.Conveyor=0;expect M.jamRunMs<=2300'], ['Clear + Reset restarts', 'on Run_SS;act jam;wait 5000;act unjam;tap Reset_PB;wait 3000;expect Jam_Lamp=0;expect D.Conveyor=1;expect M.delivered>=1'], ['Alarm stays latched until Reset', 'on Run_SS;act jam;wait 5000;act unjam;wait 3000;expect Jam_Lamp=1']] });

  A({ title: 'Count a batch of five', diff: 4, based: '5.6',
    brief: 'Start_PB / Stop_PB (NC) run the belt. An operator takes each box off the end. Count boxes arriving at PE_End with Box_Count (CTU, preset 5). After the 5th box the belt stops and Batch_Done lights. Reset_PB resets the count so a new batch can be started.',
    concept: 'CTU counts rising edges from a real sensor; its .DN bit breaks the motor seal-in.',
    hints: ['XIC(PE_End)CTU(Box_Count,5,0);', 'Put XIO(Box_Count.DN) in series in the seal-in rung.', 'XIC(Box_Count.DN)OTE(Batch_Done); XIC(Reset_PB)RES(Box_Count);'],
    io: [['Start_PB', 'pbNO', 'Start'], ['Stop_PB', 'pbNC', 'Stop'], ['Reset_PB', 'pbNO', 'Reset count'], ['PE_End', 'sens', 'Box at end'], ['Conveyor', 'motor', 'Belt motor'], ['Batch_Done', 'lamp', 'Batch done', { color: 'amber' }]],
    tags: [['Box_Count', 'COUNTER', 'Boxes in batch']],
    plant: CONV({ end: 'stop', takeAway: 1500, feed: { every: 2000, first: 300 }, sensors: [{ role: 'pe_end', x: 95 }] }, { run: 'Conveyor', pe_end: 'PE_End' }),
    solution: L('[XIC(Start_PB),XIC(Conveyor)]XIC(Stop_PB)XIO(Box_Count.DN)OTE(Conveyor);', 'XIC(PE_End)CTU(Box_Count,5,0);', 'XIC(Box_Count.DN)OTE(Batch_Done);', 'XIC(Reset_PB)RES(Box_Count);'),
    tests: [['Exactly five boxes, then stop', 'tap Start_PB;wait 22000;expect M.delivered=5;expect Batch_Done=1;expect D.Conveyor=0'], ['Reset allows a new batch', 'tap Start_PB;wait 16000;tap Reset_PB;tap Start_PB;wait 4000;expect D.Conveyor=1;expect Batch_Done=0'], ['Stop works mid-batch', 'tap Start_PB;wait 6000;tap Stop_PB;wait 3000;expect D.Conveyor=0;expect Batch_Done=0']] });

  A({ title: 'Kick tall boxes off the line', diff: 6, based: '4.16',
    brief: 'Tall_PE (mounted high, at 30 on the belt) only sees tall boxes. The pusher is 40 units further on - 2 s of travel at belt speed. Run the belt with Run_SS. When a tall box passes Tall_PE, wait about 1.9 s, then fire Pusher for 0.5 s to push it off. Short boxes must go to the bin. (Tall boxes are never back to back.)',
    concept: 'Tracking a part by time: a one-shot starts a delay timer equal to the travel time, then a pulse timer drives the actuator.',
    hints: ['XIC(Tall_PE)ONS(Tall_ONS)OTL(Tall_Seen); remembers the tall box.', 'XIC(Tall_Seen)TON(Travel_Timer,1900,0); then XIC(Travel_Timer.DN)TON(Kick_Timer,500,0);', 'XIC(Travel_Timer.DN)XIO(Kick_Timer.DN)OTE(Pusher); XIC(Kick_Timer.DN)OTU(Tall_Seen);'],
    io: [['Run_SS', 'sw', 'Run'], ['Tall_PE', 'sens', 'Tall box eye'], ['Conveyor', 'motor', 'Belt motor'], ['Pusher', 'valve', 'Pusher']],
    tags: [['Tall_ONS', 'BOOL', 'One-shot storage'], ['Tall_Seen', 'BOOL', 'Tall box on its way'], ['Travel_Timer', 'TIMER', 'Travel delay'], ['Kick_Timer', 'TIMER', 'Pusher pulse']],
    plant: CONV({ feed: { every: 2200, first: 300, pattern: 'SSTSTS' }, sensors: [{ role: 'pe_tall', x: 30, kind: 'tall' }], diverters: [{ role: 'pusher', x: 70 }] }, { run: 'Conveyor', pe_tall: 'Tall_PE', pusher: 'Pusher' }),
    solution: L('XIC(Run_SS)OTE(Conveyor);', 'XIC(Tall_PE)ONS(Tall_ONS)OTL(Tall_Seen);', 'XIC(Tall_Seen)TON(Travel_Timer,1900,0);', 'XIC(Travel_Timer.DN)TON(Kick_Timer,500,0);', 'XIC(Travel_Timer.DN)XIO(Kick_Timer.DN)OTE(Pusher);', 'XIC(Kick_Timer.DN)OTU(Tall_Seen);'),
    tests: [['Tall boxes pushed off, short boxes delivered', 'on Run_SS;wait 30000;expect M.tallDiverted>=3;expect M.tallDelivered=0;expect M.shortDiverted=0;expect M.shortDelivered>=6'], ['Pusher not firing all the time', 'on Run_SS;wait 30000;expect S.Pusher.onMs<=3000']] });

  // ===================================================================
  R.level(2, 'Tank', 'A process tank with valves, pumps, level switches and a level transmitter. Overflow and dry-running are recorded.');
  const TANK = (cfg, map) => ({ type: 'tank', map, cfg });
  A({ title: 'Tank empty indicator', diff: 1, based: '1.10',
    brief: 'The tank is being drawn off by the process. Liquid_Present (a level switch near the bottom) is on while there is liquid above it. Light Tank_Empty when the switch is off. The Fill_PB rung is already written - top the tank up and watch the lamp go out.',
    concept: 'XIO: a lamp that shows the absence of a signal.',
    hints: ['Add a second rung.', 'XIO is true when the bit is 0.', 'XIO(Liquid_Present)OTE(Tank_Empty);'],
    io: [['Fill_PB', 'pbNO', 'Fill (hold)'], ['Liquid_Present', 'sens', 'Low level switch'], ['Fill_Valve', 'valve', 'Fill valve'], ['Tank_Empty', 'lamp', 'Tank empty', { color: 'red' }]],
    plant: TANK({ level0: 40, demand: 2, inlets: [{ role: 'fill', rate: 8, label: 'Water' }], switches: [{ role: 'present', at: 5 }] }, { fill: 'Fill_Valve', present: 'Liquid_Present' }),
    starter: 'XIC(Fill_PB)OTE(Fill_Valve);',
    solution: L('XIC(Fill_PB)OTE(Fill_Valve);', 'XIO(Liquid_Present)OTE(Tank_Empty);'),
    tests: [['Liquid present: lamp off', 'wait 1000;expect Tank_Empty=0'], ['Runs dry: lamp on', 'wait 21000;expect M.level<5;expect Tank_Empty=1'], ['Refill: lamp off', 'wait 21000;press Fill_PB;wait 3000;expect Tank_Empty=0']] });

  A({ title: 'Keep the tank between two levels', diff: 3, based: '2.22',
    brief: 'The process draws liquid continuously. Open Fill_Valve when the level drops below Low_LS, and keep it open until High_LS is reached - then close it until the level is low again. The tank must never overflow or run dry.',
    concept: 'A seal-in on the fill valve gives hysteresis: fill from low all the way to high.',
    hints: ['XIO(Low_LS) starts filling.', 'Seal in with XIC(Fill_Valve); stop with XIO(High_LS).', '[XIO(Low_LS),XIC(Fill_Valve)]XIO(High_LS)OTE(Fill_Valve);'],
    io: [['Low_LS', 'sens', 'Low level (20%)'], ['High_LS', 'sens', 'High level (80%)'], ['Fill_Valve', 'valve', 'Fill valve']],
    plant: TANK({ level0: 50, demand: 3, inlets: [{ role: 'fill', rate: 8, label: 'Water' }], switches: [{ role: 'low', at: 20 }, { role: 'high', at: 80 }] }, { fill: 'Fill_Valve', low: 'Low_LS', high: 'High_LS' }),
    solution: '[XIO(Low_LS),XIC(Fill_Valve)]XIO(High_LS)OTE(Fill_Valve);',
    tests: [['Two minutes: no overflow, never dry', 'wait 120000;expect M.overflowMs=0;expect M.minLevel>=15;expect M.maxLevel<=85'], ['Fills all the way up to high', 'wait 60000;expect M.maxLevel>=79']] });

  A({ title: 'Sump pump with high-high alarm', diff: 4, based: '12.1',
    brief: 'Water runs into a sump. Start Sump_Pump at High_LS (70%) and run it until Low_LS (15%) goes off - never run the pump dry. Sound Alarm_Horn while HighHigh_LS (90%) is on. Try the Storm button in the machine view: the inflow becomes bigger than the pump.',
    concept: 'Pump-down control (start high, stop low) plus an independent alarm rung.',
    hints: ['[XIC(High_LS),XIC(Sump_Pump)]XIC(Low_LS)OTE(Sump_Pump);', 'XIC(Low_LS) stops the pump when the level falls below the low switch.', 'XIC(HighHigh_LS)OTE(Alarm_Horn);'],
    io: [['Low_LS', 'sens', 'Low (15%)'], ['High_LS', 'sens', 'High (70%)'], ['HighHigh_LS', 'sens', 'High-high (90%)'], ['Sump_Pump', 'motor', 'Sump pump'], ['Alarm_Horn', 'horn', 'High-high alarm']],
    plant: TANK({ level0: 30, inflow: 2, stormX: 5, stormMs: 20000, outlets: [{ role: 'pump', rate: 6, pump: true }], switches: [{ role: 'low', at: 15 }, { role: 'high', at: 70 }, { role: 'hh', at: 90 }] }, { pump: 'Sump_Pump', low: 'Low_LS', high: 'High_LS', hh: 'HighHigh_LS' }),
    solution: L('[XIC(High_LS),XIC(Sump_Pump)]XIC(Low_LS)OTE(Sump_Pump);', 'XIC(HighHigh_LS)OTE(Alarm_Horn);'),
    tests: [['Pumps down repeatedly, never dry', 'wait 120000;expect M.dryMs=0;expect M.overflowMs=0;expect M.pumpStarts>=2;expect M.maxLevel<=75'], ['Storm: horn at high-high', 'act storm;until Alarm_Horn=1 15000;expect M.level>=89'], ['Horn stops after the storm', 'act storm;wait 45000;expect Alarm_Horn=0']] });

  A({ title: 'Fill and drain, never both', diff: 4, based: '4.12',
    brief: 'Fill_PB starts filling (seal-in) until High_LS; Drain_PB starts draining until Low_LS goes off. Stop_PB (NC) stops both. Filling and draining must never happen at the same time - a request for the other is ignored until the first finishes.',
    concept: 'Two seal-ins with mutual interlocks and limit switches that end each action.',
    hints: ['[XIC(Fill_PB),XIC(Fill_Valve)]XIC(Stop_PB)XIO(High_LS)XIO(Drain_Valve)OTE(Fill_Valve);', 'The drain rung is the mirror image, ended by XIC(Low_LS).', 'Each rung examines the other valve with XIO.'],
    io: [['Fill_PB', 'pbNO', 'Fill'], ['Drain_PB', 'pbNO', 'Drain'], ['Stop_PB', 'pbNC', 'Stop'], ['Low_LS', 'sens', 'Low (5%)'], ['High_LS', 'sens', 'High (90%)'], ['Fill_Valve', 'valve', 'Fill valve'], ['Drain_Valve', 'valve', 'Drain valve']],
    plant: TANK({ level0: 50, noFillAndDrain: true, inlets: [{ role: 'fill', rate: 8, label: 'Supply' }], outlets: [{ role: 'drain', rate: 8 }], switches: [{ role: 'low', at: 5 }, { role: 'high', at: 90 }] }, { fill: 'Fill_Valve', drain: 'Drain_Valve', low: 'Low_LS', high: 'High_LS' }),
    solution: L('[XIC(Fill_PB),XIC(Fill_Valve)]XIC(Stop_PB)XIO(High_LS)XIO(Drain_Valve)OTE(Fill_Valve);', '[XIC(Drain_PB),XIC(Drain_Valve)]XIC(Stop_PB)XIC(Low_LS)XIO(Fill_Valve)OTE(Drain_Valve);'),
    tests: [['Fill stops at high', 'tap Fill_PB;wait 12000;expect M.overflowMs=0;expect Fill_Valve=0;expect M.maxLevel>=89'], ['Drain stops at low', 'tap Drain_PB;wait 12000;expect Drain_Valve=0;expect M.level>=2;expect M.level<=6'], ['Never both open', 'tap Fill_PB;wait 1000;tap Drain_PB;wait 1000;expect M.conflictMs=0;expect Fill_Valve=1;expect Drain_Valve=0'], ['Stop closes the valve', 'tap Fill_PB;wait 1000;tap Stop_PB;wait 500;expect Fill_Valve=0']] });

  A({ title: 'Analog level control', diff: 5, based: '9.7',
    brief: 'The level transmitter sends Tank_Raw (0-32767 for 0-100%). Scale it into Tank_Pct (REAL). With Auto_SS on, open Fill_Valve below 40% and close it above 60%. With Auto off, the valve stays closed.',
    concept: 'SCP turns raw counts into engineering units; compares with a seal-in give a dead band.',
    hints: ['SCP(Tank_Raw,0,32767,0.0,100.0,Tank_Pct);', 'Start filling with LES(Tank_Pct,40.0), seal in with XIC(Fill_Valve).', '[LES(Tank_Pct,40.0),XIC(Fill_Valve)]XIC(Auto_SS)LES(Tank_Pct,60.0)OTE(Fill_Valve);'],
    io: [['Auto_SS', 'sw', 'Auto'], ['Tank_Raw', 'ain', 'Level transmitter'], ['Fill_Valve', 'valve', 'Fill valve'], ['Tank_Pct', 'disp', 'Level %', { real: true }]],
    plant: TANK({ level0: 30, demand: 3, inlets: [{ role: 'fill', rate: 8, label: 'Supply' }], lt: { noise: 0 } }, { fill: 'Fill_Valve', lt: 'Tank_Raw' }),
    solution: L('SCP(Tank_Raw,0,32767,0.0,100.0,Tank_Pct);', '[LES(Tank_Pct,40.0),XIC(Fill_Valve)]XIC(Auto_SS)LES(Tank_Pct,60.0)OTE(Fill_Valve);'),
    tests: [['Tank_Pct matches the real level', 'wait 1000;expect Tank_Pct~27'], ['Auto holds 40-60%', 'on Auto_SS;wait 30000;expect M.level>=38;expect M.level<=62;wait 7000;expect M.level>=38;expect M.level<=62;wait 9000;expect M.level>=38;expect M.level<=62;expect M.maxLevel<=62'], ['Auto off: valve closed', 'wait 2000;expect Fill_Valve=0']] });

  A({ title: 'Fill, mix, drain batch', diff: 6, based: '11.2',
    brief: 'Tap Start_PB to run one batch: step 10 fill (Fill_Valve) until High_LS; step 20 run Mixer for 5 s; step 30 drain (Drain_Valve) until Low_LS goes off; back to step 0 (idle). The mixer must never run with the blades out of the liquid.',
    concept: 'A step sequence (Step DINT) on a real tank: transitions wait for real sensors.',
    hints: ['XIC(Start_PB)EQU(Step,0)MOV(10,Step); EQU(Step,10)XIC(High_LS)MOV(20,Step);', 'EQU(Step,20)TON(Mix_Timer,5000,0); EQU(Step,20)XIC(Mix_Timer.DN)MOV(30,Step); EQU(Step,30)XIO(Low_LS)MOV(0,Step);', 'Outputs: EQU(Step,10)OTE(Fill_Valve); EQU(Step,20)OTE(Mixer); EQU(Step,30)OTE(Drain_Valve);'],
    io: [['Start_PB', 'pbNO', 'Start batch'], ['High_LS', 'sens', 'Full (80%)'], ['Low_LS', 'sens', 'Empty (2%)'], ['Fill_Valve', 'valve', 'Fill'], ['Mixer', 'motor', 'Mixer'], ['Drain_Valve', 'valve', 'Drain']],
    tags: [stepTag, ['Mix_Timer', 'TIMER', 'Mix time']],
    plant: TANK({ level0: 0, mixer: true, mixMin: 20, inlets: [{ role: 'fill', rate: 10, label: 'Ingredients' }], outlets: [{ role: 'drain', rate: 10 }], switches: [{ role: 'low', at: 2 }, { role: 'high', at: 80 }] }, { fill: 'Fill_Valve', drain: 'Drain_Valve', mixer: 'Mixer', low: 'Low_LS', high: 'High_LS' }),
    solution: L('XIC(Start_PB)' + S(0) + 'MOV(10,Step);', S(10) + 'XIC(High_LS)MOV(20,Step);', S(20) + 'TON(Mix_Timer,5000,0);', S(20) + 'XIC(Mix_Timer.DN)MOV(30,Step);', S(30) + 'XIO(Low_LS)MOV(0,Step);', S(10) + 'OTE(Fill_Valve);', S(20) + 'OTE(Mixer);', S(30) + 'OTE(Drain_Valve);'),
    tests: [['One full batch', 'tap Start_PB;wait 25000;expect M.mixMs>=4800;expect M.mixDryMs=0;expect M.overflowMs=0;expect M.level<3;expect Drain_Valve=0'], ['Idle until Start', 'wait 5000;expect M.level=0;expect Fill_Valve=0'], ['Start again runs another batch', 'tap Start_PB;wait 25000;tap Start_PB;wait 3000;expect Fill_Valve=1']] });

  // ===================================================================
  R.level(3, 'Pneumatic Station', 'Air cylinders with reed switches at each end, a part fixture and a drill spindle. Cylinders take real time to stroke.');
  const PN = (cfg, map) => ({ type: 'pneumatic', map, cfg });
  const PRESS = { cyl: [{ id: 'A', stroke: 800, label: 'Press' }], rules: 'press', tool: 'A', part: true };
  const PRESSMAP = { A_ext: 'Press_Valve', A_out: 'Press_Down_LS', A_in: 'Press_Up_LS' };
  A({ title: 'Two-hand press', diff: 2, based: '2.1',
    brief: 'A single-solenoid press cylinder (spring return) presses a part on the fixture. It may only come down while BOTH Left_PB and Right_PB are held - letting go of either returns it. Press one part.',
    concept: 'AND logic for safety: both hands are on the buttons, so neither is under the press.',
    hints: ['Two XICs in series.', 'Spring return: when Press_Valve turns off the cylinder goes back up.', 'XIC(Left_PB)XIC(Right_PB)OTE(Press_Valve);'],
    io: [['Left_PB', 'pbNO', 'Left hand'], ['Right_PB', 'pbNO', 'Right hand'], ['Press_Down_LS', 'sens', 'Press down'], ['Press_Up_LS', 'sens', 'Press up', { init: 1 }], ['Press_Valve', 'valve', 'Press solenoid']],
    plant: PN(PRESS, PRESSMAP),
    solution: 'XIC(Left_PB)XIC(Right_PB)OTE(Press_Valve);',
    tests: [['One hand does nothing', 'press Left_PB;wait 2000;expect M.A_strokes=0'], ['Both hands press a part', 'press Left_PB;press Right_PB;wait 1500;release Left_PB;release Right_PB;wait 1500;expect M.done=1'], ['Letting go returns the press', 'press Left_PB;press Right_PB;wait 400;release Right_PB;wait 1200;expect Press_Up_LS=1;expect M.A_strokes=0']] });

  A({ title: 'One stroke per press', diff: 3, based: '4.15',
    brief: 'Tap Cycle_PB to make one complete stroke: the press goes down to Press_Down_LS and comes back up by itself. Holding the button must still give only one stroke. A new stroke can only start from the top.',
    concept: 'ONS turns a held button into one start; OTL/OTU with the end switch makes a full stroke.',
    hints: ['XIC(Cycle_PB)ONS(Cycle_ONS)XIC(Press_Up_LS)OTL(Press_Valve);', 'XIC(Press_Down_LS)OTU(Press_Valve);', 'Without the ONS, a held button restarts the press every time it returns to the top.'],
    io: [['Cycle_PB', 'pbNO', 'Cycle'], ['Press_Down_LS', 'sens', 'Press down'], ['Press_Up_LS', 'sens', 'Press up', { init: 1 }], ['Press_Valve', 'valve', 'Press solenoid']],
    tags: [['Cycle_ONS', 'BOOL', 'One-shot storage']],
    plant: PN(PRESS, PRESSMAP),
    solution: L('XIC(Cycle_PB)ONS(Cycle_ONS)XIC(Press_Up_LS)OTL(Press_Valve);', 'XIC(Press_Down_LS)OTU(Press_Valve);'),
    tests: [['A tap makes one full stroke', 'tap Cycle_PB;wait 3000;expect M.A_strokes=1;expect M.done=1;expect Press_Valve=0'], ['Holding the button: still one stroke', 'press Cycle_PB;wait 5000;expect M.A_strokes=1'], ['Two taps, two parts', 'tap Cycle_PB;wait 3000;tap Cycle_PB;wait 3000;expect M.A_strokes=2;expect M.done=2']] });

  A({ title: 'Press with a dwell', diff: 4, based: '3.1',
    brief: 'Same press, but the part needs to be held under pressure: after Press_Down_LS is made, keep the press down for 1.5 s (Dwell_Timer), then return. One stroke per tap of Cycle_PB.',
    concept: 'A TON started by a limit switch holds an action for a set time.',
    hints: ['Start the stroke as in the last exercise.', 'XIC(Press_Down_LS)TON(Dwell_Timer,1500,0);', 'XIC(Dwell_Timer.DN)OTU(Press_Valve);'],
    io: [['Cycle_PB', 'pbNO', 'Cycle'], ['Press_Down_LS', 'sens', 'Press down'], ['Press_Up_LS', 'sens', 'Press up', { init: 1 }], ['Press_Valve', 'valve', 'Press solenoid']],
    tags: [['Cycle_ONS', 'BOOL', 'One-shot storage'], ['Dwell_Timer', 'TIMER', 'Dwell']],
    plant: PN(PRESS, PRESSMAP),
    solution: L('XIC(Cycle_PB)ONS(Cycle_ONS)XIC(Press_Up_LS)OTL(Press_Valve);', 'XIC(Press_Down_LS)TON(Dwell_Timer,1500,0);', 'XIC(Dwell_Timer.DN)OTU(Press_Valve);'),
    tests: [['Holds down for 1.5 s', 'tap Cycle_PB;until Press_Down_LS=1 3000;wait 1300;expect Press_Valve=1;wait 400;expect Press_Valve=0'], ['Part done after the stroke', 'tap Cycle_PB;wait 4500;expect M.done=1;expect Press_Up_LS=1']] });

  A({ title: 'Clamp and drill', diff: 6, based: '11.4',
    brief: 'Drill a hole in each part: with a part present and the drill up, Cycle_PB starts. Step 10: Clamp until Clamped_LS. Step 20: Spindle_Motor on and Drill_Down until Drill_Bottom. Step 30: drill up (spindle still on, clamp still on) until Drill_Top. Then back to step 0 - the clamp releases and the part is ejected. Drilling without the spindle running breaks the bit; drilling an unclamped part throws it.',
    concept: 'A machine sequence where every step waits for a real sensor, and outputs are on in more than one step.',
    hints: ['Transitions: XIC(Cycle_PB)XIC(Part_Present)XIC(Drill_Top)EQU(Step,0)MOV(10,Step); then 10->20 on Clamped_LS, 20->30 on Drill_Bottom, 30->0 on Drill_Top.', 'Clamp is on in steps 10, 20 and 30: [EQU(Step,10),EQU(Step,20),EQU(Step,30)]OTE(Clamp);', 'Spindle in 20 and 30; Drill_Down in step 20 only.'],
    io: [['Cycle_PB', 'pbNO', 'Cycle start'], ['Part_Present', 'sens', 'Part in fixture'], ['Clamped_LS', 'sens', 'Clamped'], ['Drill_Bottom', 'sens', 'Drill at bottom'], ['Drill_Top', 'sens', 'Drill at top', { init: 1 }], ['Clamp', 'valve', 'Clamp'], ['Spindle_Motor', 'motor', 'Spindle'], ['Drill_Down', 'valve', 'Drill down']],
    tags: [stepTag],
    plant: PN({ cyl: [{ id: 'A', stroke: 500, label: 'Clamp', in: false }, { id: 'B', stroke: 1200, label: 'Drill' }], rules: 'drill', part: true, spindle: true }, { A_ext: 'Clamp', A_out: 'Clamped_LS', B_ext: 'Drill_Down', B_out: 'Drill_Bottom', B_in: 'Drill_Top', spindle: 'Spindle_Motor', part: 'Part_Present' }),
    solution: L('XIC(Cycle_PB)XIC(Part_Present)XIC(Drill_Top)' + S(0) + 'MOV(10,Step);', S(10) + 'XIC(Clamped_LS)MOV(20,Step);', S(20) + 'XIC(Drill_Bottom)MOV(30,Step);', S(30) + 'XIC(Drill_Top)MOV(0,Step);', '[' + S(10) + ',' + S(20) + ',' + S(30) + ']OTE(Clamp);', '[' + S(20) + ',' + S(30) + ']OTE(Spindle_Motor);', S(20) + 'OTE(Drill_Down);'),
    tests: [['One part drilled correctly', 'tap Cycle_PB;wait 6000;expect M.done=1;expect M.crashes=0;expect M.unclamped=0'], ['No part: no cycle', 'act remove;wait 100;tap Cycle_PB;wait 3000;expect M.B_strokes=0;expect Clamp=0'], ['Two parts', 'tap Cycle_PB;wait 6000;tap Cycle_PB;wait 6000;expect M.done=2;expect M.crashes=0']] });

  A({ title: 'Stroke timeout fault', diff: 6, based: '11.10',
    brief: 'Start_PB extends the cylinder (Extend) from Retracted_LS; when Extended_LS is made it retracts. If Extended_LS is not reached within 2 s, latch Fault_Lamp and retract. While faulted Start is ignored; Reset_PB clears the fault. Use "Low air pressure" in the machine view to make the cylinder too slow.',
    concept: 'A watchdog timer on a motion: real machines detect actions that never finish.',
    hints: ['XIC(Start_PB)XIO(Fault_Lamp)XIC(Retracted_LS)OTL(Extend); XIC(Extended_LS)OTU(Extend);', 'XIC(Extend)TON(Ext_Timer,2000,0); XIC(Ext_Timer.DN)OTL(Fault_Lamp);', 'XIC(Fault_Lamp)OTU(Extend); XIC(Reset_PB)OTU(Fault_Lamp);'],
    io: [['Start_PB', 'pbNO', 'Start'], ['Reset_PB', 'pbNO', 'Reset'], ['Extended_LS', 'sens', 'Extended'], ['Retracted_LS', 'sens', 'Retracted', { init: 1 }], ['Extend', 'valve', 'Extend solenoid'], ['Fault_Lamp', 'lamp', 'Fault', { color: 'red' }]],
    tags: [['Ext_Timer', 'TIMER', 'Extend watchdog']],
    plant: PN({ cyl: [{ id: 'A', stroke: 800, label: 'Cylinder' }], lowAir: true }, { A_ext: 'Extend', A_out: 'Extended_LS', A_in: 'Retracted_LS' }),
    solution: L('XIC(Start_PB)XIO(Fault_Lamp)XIC(Retracted_LS)OTL(Extend);', 'XIC(Extended_LS)OTU(Extend);', 'XIC(Extend)TON(Ext_Timer,2000,0);', 'XIC(Ext_Timer.DN)OTL(Fault_Lamp);', 'XIC(Fault_Lamp)OTU(Extend);', 'XIC(Reset_PB)OTU(Fault_Lamp);'),
    tests: [['Normal stroke, no fault', 'tap Start_PB;wait 3000;expect M.A_strokes=1;expect Fault_Lamp=0;expect Retracted_LS=1'], ['Low air: fault after 2 s, retracts', 'act lowair;tap Start_PB;wait 2500;expect Fault_Lamp=1;expect Extend=0;wait 6000;expect Retracted_LS=1;expect M.A_strokes=0'], ['Start ignored until Reset', 'act lowair;tap Start_PB;wait 8000;act lowair;tap Start_PB;wait 500;expect Extend=0;tap Reset_PB;tap Start_PB;wait 1500;expect M.A_strokes=1']] });

  A({ title: 'Two cylinders: A+ B+ B- A-', diff: 7, based: '11.15',
    brief: 'Cycle_PB (from home: A_In and B_In made) runs one sequence: extend A, then extend B, retract B, retract A. Each move waits for its reed switch. Both are single-solenoid cylinders: A_Extend and B_Extend on = extended.',
    concept: 'Pneumatic sequence notation; the machine log shows exactly which order your cylinders moved in.',
    hints: ['Steps 10 (A out), 20 (B out), 30 (B back), 40 (A back).', 'A_Extend is on in steps 10, 20 and 30; B_Extend only in 20.', 'Transitions: 10->20 on A_Out, 20->30 on B_Out, 30->40 on B_In, 40->0 on A_In.'],
    io: [['Cycle_PB', 'pbNO', 'Cycle'], ['A_Out', 'sens', 'A extended'], ['A_In', 'sens', 'A retracted', { init: 1 }], ['B_Out', 'sens', 'B extended'], ['B_In', 'sens', 'B retracted', { init: 1 }], ['A_Extend', 'valve', 'A solenoid'], ['B_Extend', 'valve', 'B solenoid']],
    tags: [stepTag],
    plant: PN({ cyl: [{ id: 'A', stroke: 700, label: 'Cyl A' }, { id: 'B', stroke: 700, label: 'Cyl B' }] }, { A_ext: 'A_Extend', A_out: 'A_Out', A_in: 'A_In', B_ext: 'B_Extend', B_out: 'B_Out', B_in: 'B_In' }),
    solution: L('XIC(Cycle_PB)' + S(0) + 'XIC(A_In)XIC(B_In)MOV(10,Step);', S(10) + 'XIC(A_Out)MOV(20,Step);', S(20) + 'XIC(B_Out)MOV(30,Step);', S(30) + 'XIC(B_In)MOV(40,Step);', S(40) + 'XIC(A_In)MOV(0,Step);', '[' + S(10) + ',' + S(20) + ',' + S(30) + ']OTE(A_Extend);', S(20) + 'OTE(B_Extend);'),
    tests: [['Moves A+ B+ B- A-', 'tap Cycle_PB;wait 6000;expectlog A+,B+,B-,A-'], ['Idle without Cycle', 'wait 2000;expect A_Extend=0;expect B_Extend=0'], ['Two cycles', 'tap Cycle_PB;wait 6000;tap Cycle_PB;wait 6000;expectlog A+,B+,B-,A-,A+,B+,B-,A-']] });

  // ===================================================================
  R.level(4, 'Overhead Door', 'A motorised overhead door with open/closed limit switches, a safety photo-eye across the opening, and a car that can drive under it.');
  const DOOR = (cfg, map) => ({ type: 'door', map, cfg });
  const DIO = [['Open_PB', 'pbNO', 'Open'], ['Close_PB', 'pbNO', 'Close'], ['Stop_PB', 'pbNC', 'Stop']];
  A({ title: 'Open and close with limits', diff: 3, based: '2.16',
    brief: 'Tap Open_PB to run Motor_Up until Open_LS; tap Close_PB to run Motor_Down until Closed_LS. Stop_PB (NC) stops the door anywhere. The motor must never be driven both ways at once and must stop at the limits (no stalling against the stops).',
    concept: 'Forward/reverse seal-ins with electrical interlocks, ended by limit switches.',
    hints: ['[XIC(Open_PB),XIC(Motor_Up)]XIC(Stop_PB)XIO(Open_LS)XIO(Motor_Down)OTE(Motor_Up);', 'The close rung mirrors it with Closed_LS and XIO(Motor_Up).', 'The door starts closed, so Closed_LS is on at power-up.'],
    io: DIO.concat([['Open_LS', 'sens', 'Open limit'], ['Closed_LS', 'sens', 'Closed limit', { init: 1 }], ['Motor_Up', 'motor', 'Motor up'], ['Motor_Down', 'motor', 'Motor down']]),
    plant: DOOR({ start: 0 }, { up: 'Motor_Up', down: 'Motor_Down', open_ls: 'Open_LS', closed_ls: 'Closed_LS' }),
    solution: L('[XIC(Open_PB),XIC(Motor_Up)]XIC(Stop_PB)XIO(Open_LS)XIO(Motor_Down)OTE(Motor_Up);', '[XIC(Close_PB),XIC(Motor_Down)]XIC(Stop_PB)XIO(Closed_LS)XIO(Motor_Up)OTE(Motor_Down);'),
    tests: [['Opens fully and stops at the limit', 'tap Open_PB;wait 7000;expect M.pos=100;expect Motor_Up=0;expect M.overUpMs<=50'], ['Closes fully', 'tap Open_PB;wait 7000;tap Close_PB;wait 7000;expect M.pos=0;expect Motor_Down=0;expect M.overDownMs<=50'], ['Stop halts mid-travel', 'tap Open_PB;wait 2000;tap Stop_PB;wait 1000;expect Motor_Up=0;expect M.pos<60;expect M.pos>20'], ['Never both directions', 'tap Open_PB;wait 1000;tap Close_PB;wait 500;expect M.bothMs=0;expect Motor_Down=0']] });

  A({ title: 'Safety reverse on the photo-eye', diff: 5, based: '12.15',
    brief: 'The door starts open. Add the safety photo-eye: the door must not start closing while Photo_Eye is blocked, and if the beam is broken while closing, stop and re-open fully (latch Reopen; clear it at Open_LS or when Stop is pressed). Try "Car drives under door" while it closes.',
    concept: 'Safety reversal: a latched "re-open" request overrides the normal close.',
    hints: ['First rung: XIC(Motor_Down)XIC(Photo_Eye)OTL(Reopen);', 'Close rung gets XIO(Photo_Eye); the open rung gets an extra branch XIC(Reopen).', '[XIC(Open_LS),XIO(Stop_PB)]OTU(Reopen);'],
    io: DIO.concat([['Open_LS', 'sens', 'Open limit', { init: 1 }], ['Closed_LS', 'sens', 'Closed limit'], ['Photo_Eye', 'sens', 'Beam blocked'], ['Motor_Up', 'motor', 'Motor up'], ['Motor_Down', 'motor', 'Motor down']]),
    tags: [['Reopen', 'BOOL', 'Safety re-open request']],
    plant: DOOR({ start: 1 }, { up: 'Motor_Up', down: 'Motor_Down', open_ls: 'Open_LS', closed_ls: 'Closed_LS', eye: 'Photo_Eye' }),
    solution: L('XIC(Motor_Down)XIC(Photo_Eye)OTL(Reopen);', '[XIC(Close_PB),XIC(Motor_Down)]XIC(Stop_PB)XIO(Closed_LS)XIO(Photo_Eye)XIO(Motor_Up)OTE(Motor_Down);', '[XIC(Open_PB),XIC(Reopen),XIC(Motor_Up)]XIC(Stop_PB)XIO(Open_LS)XIO(Motor_Down)OTE(Motor_Up);', '[XIC(Open_LS),XIO(Stop_PB)]OTU(Reopen);'),
    tests: [['Normal close', 'tap Close_PB;wait 7000;expect M.pos=0'], ['Car under the closing door: reverses', 'tap Close_PB;wait 1500;act car;wait 7000;expect M.hits=0;expect M.pos=100'], ['Will not close onto a parked car', 'act car;tap Close_PB;wait 3000;expect M.hits=0;expect M.pos=100'], ['Can close again after the car leaves', 'tap Close_PB;wait 1500;act car;wait 6000;act nocar;tap Close_PB;wait 7000;expect M.pos=0']] });

  A({ title: 'Warning beacon and close delay', diff: 5, based: '3.15',
    brief: 'The door starts open. Close_PB sets Close_Req; the beacon flashes for 3 s (Warn_Timer) before Motor_Down starts, then keeps flashing while closing. Opening also flashes the beacon. Flash 0.5 s on / 0.5 s off with two timers (Flash_A, Flash_B). Stop_PB cancels.',
    concept: 'A pre-movement warning: delay the motion with a TON, and use a free-running flasher.',
    hints: ['[XIC(Close_PB),XIC(Close_Req)]XIC(Stop_PB)XIO(Closed_LS)XIO(Motor_Up)OTE(Close_Req); XIC(Close_Req)TON(Warn_Timer,3000,0); XIC(Warn_Timer.DN)OTE(Motor_Down);', 'Flasher: XIO(Flash_B.DN)TON(Flash_A,500,0); XIC(Flash_A.DN)TON(Flash_B,500,0);', '[XIC(Motor_Up),XIC(Close_Req)]XIO(Flash_A.DN)OTE(Beacon);'],
    io: DIO.concat([['Open_LS', 'sens', 'Open limit', { init: 1 }], ['Closed_LS', 'sens', 'Closed limit'], ['Motor_Up', 'motor', 'Motor up'], ['Motor_Down', 'motor', 'Motor down'], ['Beacon', 'lamp', 'Warning beacon', { color: 'amber' }]]),
    tags: [['Close_Req', 'BOOL', 'Close requested'], ['Warn_Timer', 'TIMER', 'Pre-warning'], ['Flash_A', 'TIMER', 'Flasher on'], ['Flash_B', 'TIMER', 'Flasher off']],
    plant: DOOR({ start: 1 }, { up: 'Motor_Up', down: 'Motor_Down', open_ls: 'Open_LS', closed_ls: 'Closed_LS', beacon: 'Beacon' }),
    solution: L('[XIC(Close_PB),XIC(Close_Req)]XIC(Stop_PB)XIO(Closed_LS)XIO(Motor_Up)OTE(Close_Req);', 'XIC(Close_Req)TON(Warn_Timer,3000,0);', 'XIC(Warn_Timer.DN)OTE(Motor_Down);', '[XIC(Open_PB),XIC(Motor_Up)]XIC(Stop_PB)XIO(Open_LS)XIO(Close_Req)OTE(Motor_Up);', 'XIO(Flash_B.DN)TON(Flash_A,500,0);', 'XIC(Flash_A.DN)TON(Flash_B,500,0);', '[XIC(Motor_Up),XIC(Close_Req)]XIO(Flash_A.DN)OTE(Beacon);'),
    tests: [['Waits 3 s with the beacon flashing', 'tap Close_PB;wait 1000;expect Motor_Down=0;expect M.pos=100;wait 2500;expect Motor_Down=1;expect S.Beacon.rises>=3'], ['Closes fully, beacon stops', 'tap Close_PB;wait 9500;expect M.pos=0;wait 600;expect Beacon=0'], ['Flashes while opening', 'tap Close_PB;wait 9500;tap Open_PB;wait 3000;expect Motor_Up=1;expect S.Beacon.rises>=8'], ['Stop cancels the close', 'tap Close_PB;wait 1000;tap Stop_PB;wait 3000;expect Motor_Down=0;expect M.pos=100']] });

  A({ title: 'One-button door', diff: 7, based: '11.7',
    brief: 'Like a home garage remote: one button, Door_PB. Step 0 = stopped, 10 = opening, 20 = closing. A press while stopped: opens if Closed_LS, closes if Open_LS; if stopped half-way it goes the opposite way to last time (Last_Up). A press while moving stops it. Opening ends at Open_LS, closing at Closed_LS. The photo-eye blocked while closing reverses to opening.',
    concept: 'A state machine with memory of the last direction, driven by an edge from a single button.',
    hints: ['XIC(Door_PB)ONS(PB_ONS)OTE(PB_Edge); then FIRST the stop rung: NEQ(Step,0)XIC(PB_Edge)[MOV(0,Step),OTU(PB_Edge)]; (OTU consumes the edge so the start rungs do not see it).', 'EQU(Step,0)XIC(PB_Edge)[XIC(Closed_LS),XIO(Open_LS)XIO(Last_Up)]MOV(10,Step); and the mirror rung to 20 with [XIC(Open_LS),XIO(Closed_LS)XIC(Last_Up)].', 'End of travel and safety: EQU(Step,10)XIC(Open_LS)MOV(0,Step); EQU(Step,20)XIC(Closed_LS)MOV(0,Step); EQU(Step,20)XIC(Photo_Eye)MOV(10,Step); EQU(Step,10)OTL(Last_Up); EQU(Step,20)OTU(Last_Up);'],
    io: [['Door_PB', 'pbNO', 'Door button'], ['Open_LS', 'sens', 'Open limit'], ['Closed_LS', 'sens', 'Closed limit', { init: 1 }], ['Photo_Eye', 'sens', 'Beam blocked'], ['Motor_Up', 'motor', 'Motor up'], ['Motor_Down', 'motor', 'Motor down']],
    tags: [stepTag, ['PB_ONS', 'BOOL', 'One-shot storage'], ['PB_Edge', 'BOOL', 'Button pressed this scan'], ['Last_Up', 'BOOL', 'Last move was up']],
    plant: DOOR({ start: 0 }, { up: 'Motor_Up', down: 'Motor_Down', open_ls: 'Open_LS', closed_ls: 'Closed_LS', eye: 'Photo_Eye' }),
    solution: L('XIC(Door_PB)ONS(PB_ONS)OTE(PB_Edge);', 'NEQ(Step,0)XIC(PB_Edge)[MOV(0,Step),OTU(PB_Edge)];', S(0) + 'XIC(PB_Edge)[XIC(Closed_LS),XIO(Open_LS)XIO(Last_Up)]MOV(10,Step);', S(0) + 'XIC(PB_Edge)[XIC(Open_LS),XIO(Closed_LS)XIC(Last_Up)]MOV(20,Step);', S(10) + 'XIC(Open_LS)MOV(0,Step);', S(20) + 'XIC(Closed_LS)MOV(0,Step);', S(20) + 'XIC(Photo_Eye)MOV(10,Step);', S(10) + 'OTL(Last_Up);', S(20) + 'OTU(Last_Up);', S(10) + 'OTE(Motor_Up);', S(20) + 'OTE(Motor_Down);'),
    tests: [['Press opens the closed door', 'tap Door_PB;wait 6000;expect M.pos=100;expect Motor_Up=0'], ['Press again closes it', 'tap Door_PB;wait 6000;tap Door_PB;wait 6000;expect M.pos=0'], ['Press while moving stops', 'tap Door_PB;wait 2000;tap Door_PB;wait 1000;expect Motor_Up=0;expect M.pos<70;expect M.pos>20'], ['Next press goes the other way', 'tap Door_PB;wait 2000;tap Door_PB;wait 500;tap Door_PB;wait 6000;expect M.pos=0'], ['Eye reverses a closing door', 'tap Door_PB;wait 6000;tap Door_PB;wait 1500;act car;wait 6000;expect M.hits=0;expect M.pos=100']] });

  A({ title: 'Automatic close after 10 s', diff: 6, based: '3.9',
    brief: 'Start from the safety-reverse door (the door starts closed here). Once the door is fully open, close it automatically after 10 s (Auto_Close timer). While the photo-eye is blocked the timer must not run, so a parked car holds the door open.',
    concept: 'Timers with permissive conditions: the eye resets the countdown.',
    hints: ['XIC(Open_LS)XIO(Photo_Eye)TON(Auto_Close,10000,0);', 'Add XIC(Auto_Close.DN) as another branch of the close rung start.', 'Keep the photo-eye reverse from the earlier exercise.'],
    io: DIO.concat([['Open_LS', 'sens', 'Open limit'], ['Closed_LS', 'sens', 'Closed limit', { init: 1 }], ['Photo_Eye', 'sens', 'Beam blocked'], ['Motor_Up', 'motor', 'Motor up'], ['Motor_Down', 'motor', 'Motor down']]),
    tags: [['Reopen', 'BOOL', 'Safety re-open request'], ['Auto_Close', 'TIMER', 'Auto-close delay']],
    plant: DOOR({ start: 0 }, { up: 'Motor_Up', down: 'Motor_Down', open_ls: 'Open_LS', closed_ls: 'Closed_LS', eye: 'Photo_Eye' }),
    starter: L('XIC(Motor_Down)XIC(Photo_Eye)OTL(Reopen);', '[XIC(Close_PB),XIC(Motor_Down)]XIC(Stop_PB)XIO(Closed_LS)XIO(Photo_Eye)XIO(Motor_Up)OTE(Motor_Down);', '[XIC(Open_PB),XIC(Reopen),XIC(Motor_Up)]XIC(Stop_PB)XIO(Open_LS)XIO(Motor_Down)OTE(Motor_Up);', '[XIC(Open_LS),XIO(Stop_PB)]OTU(Reopen);'),
    solution: L('XIC(Open_LS)XIO(Photo_Eye)TON(Auto_Close,10000,0);', 'XIC(Motor_Down)XIC(Photo_Eye)OTL(Reopen);', '[XIC(Close_PB),XIC(Auto_Close.DN),XIC(Motor_Down)]XIC(Stop_PB)XIO(Closed_LS)XIO(Photo_Eye)XIO(Motor_Up)OTE(Motor_Down);', '[XIC(Open_PB),XIC(Reopen),XIC(Motor_Up)]XIC(Stop_PB)XIO(Open_LS)XIO(Motor_Down)OTE(Motor_Up);', '[XIC(Open_LS),XIO(Stop_PB)]OTU(Reopen);'),
    tests: [['Closes by itself 10 s after opening', 'tap Open_PB;wait 13000;expect M.pos=100;wait 9000;expect M.pos=0'], ['A parked car holds it open', 'tap Open_PB;wait 6000;act car;wait 15000;expect M.pos=100;act nocar;wait 17000;expect M.pos=0;expect M.hits=0']] });

  // ===================================================================
  R.level(5, 'Traffic Intersection', 'A crossroads with signal heads, a pedestrian crossing and a car detector. Cars queue on red and go on green; conflicts are recorded.');
  const TRF = (cfg, map) => ({ type: 'traffic', map, cfg });
  A({ title: 'One-way traffic light', diff: 3, based: '3.24',
    brief: 'Only the main road is signalled here. With Traffic_SS on, cycle Green 6 s, Yellow 2 s, Red 4 s, repeat. With the switch off show Red. Exactly one lamp must be lit at all times.',
    concept: 'Cascaded timers that reset themselves give a repeating sequence.',
    hints: ['XIC(Traffic_SS)XIO(Red_Timer.DN)TON(Green_Timer,6000,0); then Yellow_Timer from Green_Timer.DN, Red_Timer from Yellow_Timer.DN.', 'Green = Traffic_SS and not Green_Timer.DN; Yellow = Green_Timer.DN and not Yellow_Timer.DN.', '[XIC(Yellow_Timer.DN),XIO(Traffic_SS)]OTE(Red);'],
    io: [['Traffic_SS', 'sw', 'Signals on'], ['Green', 'lamp', 'Green', { color: 'green' }], ['Yellow', 'lamp', 'Yellow', { color: 'amber' }], ['Red', 'lamp', 'Red', { color: 'red' }]],
    tags: [['Green_Timer', 'TIMER', ''], ['Yellow_Timer', 'TIMER', ''], ['Red_Timer', 'TIMER', '']],
    plant: TRF({ ewEvery: 0 }, { ns_r: 'Red', ns_y: 'Yellow', ns_g: 'Green' }),
    solution: L('XIC(Traffic_SS)XIO(Red_Timer.DN)TON(Green_Timer,6000,0);', 'XIC(Green_Timer.DN)TON(Yellow_Timer,2000,0);', 'XIC(Yellow_Timer.DN)TON(Red_Timer,4000,0);', 'XIC(Traffic_SS)XIO(Green_Timer.DN)OTE(Green);', 'XIC(Green_Timer.DN)XIO(Yellow_Timer.DN)OTE(Yellow);', '[XIC(Yellow_Timer.DN),XIO(Traffic_SS)]OTE(Red);'),
    tests: [['Green 6, yellow 2, red 4', 'on Traffic_SS;wait 3000;expect Green=1;wait 4000;expect Yellow=1;wait 2000;expect Red=1;wait 3500;expect Green=1'], ['Traffic flows, always one lamp', 'on Traffic_SS;wait 30000;expect M.nsPassed>=8;expect M.darkMs=0;expect M.multiMs=0'], ['Switch off: red', 'wait 1000;expect Red=1;expect Green=0']] });

  A({ title: 'Two-way intersection', diff: 5, based: '6.17',
    brief: 'Signal both roads from one 16 s Cycle timer (free-running while Signal_SS is on): main road (NS) green 0-6 s, yellow 6-8 s, red 8-16 s; side road (EW) red 0-8 s, green 8-14 s, yellow 14-16 s. With the switch off both show red. Never green or yellow on both roads at once.',
    concept: 'One timer, many stages: compare the accumulator with LES / LIM / GEQ.',
    hints: ['XIC(Signal_SS)XIO(Cycle.DN)TON(Cycle,16000,0);', 'XIC(Signal_SS)LES(Cycle.ACC,6000)OTE(NS_Green); LIM(6000,Cycle.ACC,7999)OTE(NS_Yellow);', 'Include ACC = 16000 (the done scan) in EW_Yellow: LIM(14000,Cycle.ACC,16000). EW_Red is LES(Cycle.ACC,8000).'],
    io: [['Signal_SS', 'sw', 'Signals on'], ['NS_Green', 'lamp', 'Main green', { color: 'green' }], ['NS_Yellow', 'lamp', 'Main yellow', { color: 'amber' }], ['NS_Red', 'lamp', 'Main red', { color: 'red' }], ['EW_Green', 'lamp', 'Side green', { color: 'green' }], ['EW_Yellow', 'lamp', 'Side yellow', { color: 'amber' }], ['EW_Red', 'lamp', 'Side red', { color: 'red' }]],
    tags: [['Cycle', 'TIMER', 'Cycle timer']],
    plant: TRF({}, { ns_r: 'NS_Red', ns_y: 'NS_Yellow', ns_g: 'NS_Green', ew_r: 'EW_Red', ew_y: 'EW_Yellow', ew_g: 'EW_Green' }),
    solution: L('XIC(Signal_SS)XIO(Cycle.DN)TON(Cycle,16000,0);', 'XIC(Signal_SS)LES(Cycle.ACC,6000)OTE(NS_Green);', 'LIM(6000,Cycle.ACC,7999)OTE(NS_Yellow);', '[GEQ(Cycle.ACC,8000),XIO(Signal_SS)]OTE(NS_Red);', 'LIM(8000,Cycle.ACC,13999)OTE(EW_Green);', 'LIM(14000,Cycle.ACC,16000)OTE(EW_Yellow);', 'LES(Cycle.ACC,8000)OTE(EW_Red);'),
    tests: [['No conflicts, never dark', 'on Signal_SS;wait 60000;expect M.conflictMs=0;expect M.darkMs=0;expect M.multiMs=0'], ['Both roads get traffic through', 'on Signal_SS;wait 60000;expect M.nsPassed>=10;expect M.ewPassed>=6'], ['Phase timing', 'on Signal_SS;wait 3000;expect NS_Green=1;expect EW_Red=1;wait 7000;expect EW_Green=1;expect NS_Red=1']] });

  A({ title: 'Pedestrian crossing on request', diff: 6, based: '3.25',
    brief: 'The main road rests on green. Walk_Request latches Ped_Waiting. Once the cars have had at least 5 s of green (Min_Green), latch Cycle_On: Car_Yellow for 2 s, then Car_Red with Walk_Lamp for 5 s, then unlatch both bits and go back to green. The walk lamp must never be on while cars have green or yellow.',
    concept: 'A latched request served by a timed sequence, with a minimum-green guard.',
    hints: ['XIC(Walk_Request)OTL(Ped_Waiting); XIO(Cycle_On)TON(Min_Green,5000,0); XIC(Ped_Waiting)XIC(Min_Green.DN)OTL(Cycle_On);', 'Unlatch BEFORE the yellow timer rung so the lamps change cleanly: XIC(Walk_Timer.DN)[OTU(Ped_Waiting),OTU(Cycle_On)]; then XIC(Cycle_On)TON(Yellow_Timer,2000,0); XIC(Yellow_Timer.DN)TON(Walk_Timer,5000,0);', 'Car_Green: XIO(Cycle_On). Car_Yellow: XIC(Yellow_Timer.TT). Car_Red and Walk_Lamp: XIC(Yellow_Timer.DN).'],
    io: [['Walk_Request', 'pbNO', 'Walk button'], ['Car_Green', 'lamp', 'Green', { color: 'green' }], ['Car_Yellow', 'lamp', 'Yellow', { color: 'amber' }], ['Car_Red', 'lamp', 'Red', { color: 'red' }], ['Walk_Lamp', 'lamp', 'WALK', { color: 'white' }]],
    tags: [['Ped_Waiting', 'BOOL', 'Pedestrian waiting'], ['Cycle_On', 'BOOL', 'Crossing cycle running'], ['Min_Green', 'TIMER', 'Minimum green'], ['Yellow_Timer', 'TIMER', ''], ['Walk_Timer', 'TIMER', '']],
    plant: TRF({ ewEvery: 0, nsEvery: 2000 }, { ns_r: 'Car_Red', ns_y: 'Car_Yellow', ns_g: 'Car_Green', walk: 'Walk_Lamp' }),
    solution: L('XIC(Walk_Request)OTL(Ped_Waiting);', 'XIO(Cycle_On)TON(Min_Green,5000,0);', 'XIC(Ped_Waiting)XIC(Min_Green.DN)OTL(Cycle_On);', 'XIC(Walk_Timer.DN)[OTU(Ped_Waiting),OTU(Cycle_On)];', 'XIC(Cycle_On)TON(Yellow_Timer,2000,0);', 'XIC(Yellow_Timer.DN)TON(Walk_Timer,5000,0);', 'XIO(Cycle_On)OTE(Car_Green);', 'XIC(Yellow_Timer.TT)OTE(Car_Yellow);', 'XIC(Yellow_Timer.DN)OTE(Car_Red);', 'XIC(Yellow_Timer.DN)OTE(Walk_Lamp);'),
    tests: [['Green until someone asks', 'wait 10000;expect Car_Green=1;expect Walk_Lamp=0'], ['Yellow 2 s, then walk 5 s', 'wait 6000;tap Walk_Request;wait 1000;expect Car_Yellow=1;wait 1500;expect Walk_Lamp=1;expect Car_Red=1;wait 5000;expect Car_Green=1;expect Walk_Lamp=0;expect M.walkConflictMs=0'], ['Minimum green between crossings', 'wait 6000;tap Walk_Request;wait 8000;tap Walk_Request;wait 3000;expect Car_Green=1;wait 2000;expect Car_Yellow=1']] });

  A({ title: 'Side road on demand', diff: 7, based: '11.6',
    brief: 'The main road (NS) rests on green. When EW_Car (a detector loop on the side road) sees a waiting car and the main road has had at least 8 s of green: step 10 NS yellow 2 s, step 20 EW green 5 s, step 30 EW yellow 2 s, back to step 0. Use "Car arrives on side road" in the machine view.',
    concept: 'An actuated (demand-driven) signal: a state machine that only cycles when a sensor asks.',
    hints: ['EQU(Step,0)TON(NS_Min,8000,0); EQU(Step,0)XIC(NS_Min.DN)XIC(EW_Car)MOV(10,Step);', 'One timer per step: EQU(Step,10)TON(T10,2000,0); EQU(Step,10)XIC(T10.DN)MOV(20,Step); and so on.', 'NS_Red is GEQ(Step,20); EW_Red is LES(Step,20).'],
    io: [['EW_Car', 'sens', 'Side road car detector'], ['NS_Green', 'lamp', 'Main green', { color: 'green' }], ['NS_Yellow', 'lamp', 'Main yellow', { color: 'amber' }], ['NS_Red', 'lamp', 'Main red', { color: 'red' }], ['EW_Green', 'lamp', 'Side green', { color: 'green' }], ['EW_Yellow', 'lamp', 'Side yellow', { color: 'amber' }], ['EW_Red', 'lamp', 'Side red', { color: 'red' }]],
    tags: [stepTag, ['NS_Min', 'TIMER', 'Main road minimum green'], ['T10', 'TIMER', ''], ['T20', 'TIMER', ''], ['T30', 'TIMER', '']],
    plant: TRF({ ewEvery: 0, nsEvery: 2000 }, { ns_r: 'NS_Red', ns_y: 'NS_Yellow', ns_g: 'NS_Green', ew_r: 'EW_Red', ew_y: 'EW_Yellow', ew_g: 'EW_Green', ew_car: 'EW_Car' }),
    solution: L(S(0) + 'TON(NS_Min,8000,0);', S(0) + 'XIC(NS_Min.DN)XIC(EW_Car)MOV(10,Step);', S(10) + 'TON(T10,2000,0);', S(10) + 'XIC(T10.DN)MOV(20,Step);', S(20) + 'TON(T20,5000,0);', S(20) + 'XIC(T20.DN)MOV(30,Step);', S(30) + 'TON(T30,2000,0);', S(30) + 'XIC(T30.DN)MOV(0,Step);', S(0) + 'OTE(NS_Green);', S(10) + 'OTE(NS_Yellow);', 'GEQ(Step,20)OTE(NS_Red);', S(20) + 'OTE(EW_Green);', S(30) + 'OTE(EW_Yellow);', 'LES(Step,20)OTE(EW_Red);'),
    tests: [['No side-road car: main stays green', 'wait 20000;expect NS_Green=1;expect EW_Red=1'], ['A side-road car gets a green', 'wait 9000;act ewcar;wait 1000;expect NS_Yellow=1;wait 2500;expect EW_Green=1;wait 8000;expect NS_Green=1;expect M.ewPassed=1;expect M.conflictMs=0'], ['Main road keeps 8 s minimum green', 'act ewcar;wait 5000;expect NS_Green=1;wait 4000;expect NS_Yellow=1']] });

  // ===================================================================
  R.level(6, 'Industrial Oven', 'An electric oven with a heating element, a temperature transmitter (0-32767 = 0-400 \u00b0C), a circulation fan and a door switch. It heats with real thermal lag.');
  const OVEN = (cfg, map) => ({ type: 'oven', map, cfg });
  const SCALE = 'SCP(Oven_Raw,0,32767,0.0,400.0,Oven_Temp);';
  A({ title: 'Oven thermostat', diff: 4, based: '6.8',
    brief: 'Scale Oven_Raw into Oven_Temp (REAL, \u00b0C). With Oven_SS on, hold the oven at 180 \u00b0C: Heater on below 175, off above 185. Watch the temperature keep rising a little after the heater turns off - that is thermal lag.',
    concept: 'On/off control with a dead band on a real thermal process.',
    hints: ['SCP(Oven_Raw,0,32767,0.0,400.0,Oven_Temp);', 'Heater starts on LES(Oven_Temp,175.0) and seals in until 185.', '[LES(Oven_Temp,175.0),XIC(Heater)]XIC(Oven_SS)LES(Oven_Temp,185.0)OTE(Heater);'],
    io: [['Oven_SS', 'sw', 'Oven on'], ['Oven_Raw', 'ain', 'Temperature transmitter'], ['Heater', 'valve', 'Heater contactor'], ['Oven_Temp', 'disp', 'Temperature \u00b0C', { real: true }]],
    plant: OVEN({ sp: 180 }, { heat: 'Heater', tt: 'Oven_Raw' }),
    solution: L(SCALE, '[LES(Oven_Temp,175.0),XIC(Heater)]XIC(Oven_SS)LES(Oven_Temp,185.0)OTE(Heater);'),
    tests: [['Reads the temperature', 'wait 500;expect Oven_Temp~20'], ['Heats up and holds about 180 \u00b0C', 'on Oven_SS;wait 120000;expect M.maxTemp<=192;expect M.temp>=170;expect M.temp<=190;expect M.inBandMs>=40000'], ['Off: heater off', 'wait 5000;expect Heater=0']] });

  A({ title: 'Door interlock and fan run-on', diff: 5, based: '3.5',
    brief: 'Same thermostat, but the Heater may only be on while Door_Closed. The circulation Fan runs while Oven_SS is on, and keeps running after the oven is switched off until the oven has cooled below 50 \u00b0C. Use "Open / close door" in the machine view.',
    concept: 'Safety permissives and a condition-based run-on (cool-down) instead of a fixed timer.',
    hints: ['Add XIC(Door_Closed) in series with the heater rung.', 'Fan: [XIC(Oven_SS),GRT(Oven_Temp,50.0)]OTE(Fan);', 'Opening the door also cools the oven much faster.'],
    io: [['Oven_SS', 'sw', 'Oven on'], ['Door_Closed', 'sens', 'Door closed', { init: 1 }], ['Oven_Raw', 'ain', 'Temperature transmitter'], ['Heater', 'valve', 'Heater contactor'], ['Fan', 'motor', 'Circulation fan'], ['Oven_Temp', 'disp', 'Temperature \u00b0C', { real: true }]],
    plant: OVEN({ sp: 180 }, { heat: 'Heater', tt: 'Oven_Raw', fan: 'Fan', door: 'Door_Closed' }),
    starter: L(SCALE, '[LES(Oven_Temp,175.0),XIC(Heater)]XIC(Oven_SS)LES(Oven_Temp,185.0)OTE(Heater);'),
    solution: L(SCALE, '[LES(Oven_Temp,175.0),XIC(Heater)]XIC(Oven_SS)XIC(Door_Closed)LES(Oven_Temp,185.0)OTE(Heater);', '[XIC(Oven_SS),GRT(Oven_Temp,50.0)]OTE(Fan);'),
    tests: [['Opening the door cuts the heater', 'on Oven_SS;wait 20000;act door;wait 500;expect Heater=0;expect M.doorHeatMs<=50'], ['Fan runs with the oven', 'on Oven_SS;wait 2000;expect Fan=1'], ['Fan runs on until below 50 \u00b0C', 'on Oven_SS;wait 30000;off Oven_SS;wait 2000;expect Fan=1;act door;until Fan=0 300000;expect M.temp<=51']] });

  A({ title: 'Over-temperature trip', diff: 6, based: '4.3',
    brief: 'The operator enters Temp_SP. The thermostat holds Temp_SP \u00b15 \u00b0C (SP_Lo / SP_Hi). If Oven_Temp reaches 250 \u00b0C, latch Trip_Lamp and keep the heater off. Reset_PB clears the trip only once the oven is below 200 \u00b0C. Try entering 300 for the setpoint.',
    concept: 'A high-limit trip that protects the process from a bad setpoint, with reset only when safe.',
    hints: ['SUB(Temp_SP,5.0,SP_Lo); ADD(Temp_SP,5.0,SP_Hi);', 'GEQ(Oven_Temp,250.0)OTL(Trip_Lamp); XIC(Reset_PB)LES(Oven_Temp,200.0)OTU(Trip_Lamp);', '[LES(Oven_Temp,SP_Lo),XIC(Heater)]XIC(Oven_SS)XIO(Trip_Lamp)LES(Oven_Temp,SP_Hi)OTE(Heater);'],
    io: [['Oven_SS', 'sw', 'Oven on'], ['Reset_PB', 'pbNO', 'Reset trip'], ['Temp_SP', 'num', 'Setpoint \u00b0C', { real: true, init: 180 }], ['Oven_Raw', 'ain', 'Temperature transmitter'], ['Heater', 'valve', 'Heater contactor'], ['Trip_Lamp', 'lamp', 'Over-temperature trip', { color: 'red' }], ['Oven_Temp', 'disp', 'Temperature \u00b0C', { real: true }]],
    tags: [['SP_Lo', 'REAL', 'Setpoint - 5'], ['SP_Hi', 'REAL', 'Setpoint + 5']],
    plant: OVEN({ sp: 180, otAt: 260 }, { heat: 'Heater', tt: 'Oven_Raw' }),
    solution: L(SCALE, 'SUB(Temp_SP,5.0,SP_Lo);', 'ADD(Temp_SP,5.0,SP_Hi);', 'GEQ(Oven_Temp,250.0)OTL(Trip_Lamp);', 'XIC(Reset_PB)LES(Oven_Temp,200.0)OTU(Trip_Lamp);', '[LES(Oven_Temp,SP_Lo),XIC(Heater)]XIC(Oven_SS)XIO(Trip_Lamp)LES(Oven_Temp,SP_Hi)OTE(Heater);'),
    tests: [['180 \u00b0C: no trip', 'on Oven_SS;wait 100000;expect Trip_Lamp=0;expect M.temp>=170'], ['Setpoint 300: trips at 250, heater off', 'set Temp_SP=300;on Oven_SS;until Trip_Lamp=1 150000;wait 100;expect Heater=0;wait 20000;expect M.maxTemp<=275'], ['Reset refused while hot, accepted below 200', 'set Temp_SP=300;on Oven_SS;until Trip_Lamp=1 150000;tap Reset_PB;expect Trip_Lamp=1;act door;until Oven_Temp<190 300000;tap Reset_PB;expect Trip_Lamp=0']] });

  A({ title: 'Proportional heater control', diff: 7, based: '9.13',
    brief: 'This oven has a thyristor heater: Heater_Pct (REAL analog output, 0-100 %). With Auto_SS on, Heater_Pct = Gain x (Temp_SP - Oven_Temp), limited to 0..100. With Auto off, 0 %. Watch it settle a little below the setpoint - proportional-only control always leaves an offset.',
    concept: 'Proportional control: output proportional to the error, clamped to the actuator range.',
    hints: ['SUB(Temp_SP,Oven_Temp,Error); MUL(Error,Gain,Out_Raw);', 'Clamp: GRT(Out_Raw,100.0)MOV(100.0,Out_Raw); LES(Out_Raw,0.0)MOV(0.0,Out_Raw);', 'XIC(Auto_SS)MOV(Out_Raw,Heater_Pct); XIO(Auto_SS)MOV(0.0,Heater_Pct);'],
    io: [['Auto_SS', 'sw', 'Auto'], ['Oven_Raw', 'ain', 'Temperature transmitter'], ['Heater_Pct', 'aout', 'Heater power %'], ['Oven_Temp', 'disp', 'Temperature \u00b0C', { real: true }]],
    tags: [['Temp_SP', 'REAL', 'Setpoint \u00b0C', 180], ['Gain', 'REAL', 'Proportional gain', 5], ['Error', 'REAL', 'SP - PV'], ['Out_Raw', 'REAL', 'Unclamped output']],
    plant: OVEN({ sp: 180 }, { heat_pct: 'Heater_Pct', tt: 'Oven_Raw' }),
    solution: L(SCALE, 'SUB(Temp_SP,Oven_Temp,Error);', 'MUL(Error,Gain,Out_Raw);', 'GRT(Out_Raw,100.0)MOV(100.0,Out_Raw);', 'LES(Out_Raw,0.0)MOV(0.0,Out_Raw);', 'XIC(Auto_SS)MOV(Out_Raw,Heater_Pct);', 'XIO(Auto_SS)MOV(0.0,Heater_Pct);'),
    tests: [['Full power when cold', 'on Auto_SS;wait 2000;expect Heater_Pct=100'], ['Settles near the setpoint', 'on Auto_SS;wait 150000;expect M.temp>=165;expect M.temp<=182;expect M.maxTemp<=195'], ['Auto off: 0 %', 'wait 1000;expect Heater_Pct=0']] });

  A({ title: 'Ready when stable', diff: 6, based: '3.21',
    brief: 'The thermostat is written. Light Ready_Lamp only after Oven_Temp has stayed within 172-188 \u00b0C for 10 s continuously. Loading cold product (machine view) must drop Ready straight away.',
    concept: 'A TON with a window condition: "stable for N seconds".',
    hints: ['LIM(172.0,Oven_Temp,188.0) is true inside the window.', 'LIM(172.0,Oven_Temp,188.0)TON(Stable_Timer,10000,0);', 'XIC(Stable_Timer.DN)OTE(Ready_Lamp);'],
    io: [['Oven_SS', 'sw', 'Oven on'], ['Oven_Raw', 'ain', 'Temperature transmitter'], ['Heater', 'valve', 'Heater contactor'], ['Ready_Lamp', 'lamp', 'Ready', { color: 'green' }], ['Oven_Temp', 'disp', 'Temperature \u00b0C', { real: true }]],
    tags: [['Stable_Timer', 'TIMER', 'Stability timer']],
    plant: OVEN({ sp: 180 }, { heat: 'Heater', tt: 'Oven_Raw' }),
    starter: L(SCALE, '[LES(Oven_Temp,175.0),XIC(Heater)]XIC(Oven_SS)LES(Oven_Temp,185.0)OTE(Heater);'),
    solution: L(SCALE, '[LES(Oven_Temp,175.0),XIC(Heater)]XIC(Oven_SS)LES(Oven_Temp,185.0)OTE(Heater);', 'LIM(172.0,Oven_Temp,188.0)TON(Stable_Timer,10000,0);', 'XIC(Stable_Timer.DN)OTE(Ready_Lamp);'),
    tests: [['Not ready while heating up', 'on Oven_SS;wait 45000;expect Ready_Lamp=0'], ['Ready once stable', 'on Oven_SS;wait 100000;expect Ready_Lamp=1'], ['Cold product drops Ready', 'on Oven_SS;wait 100000;act cold;wait 200;expect Ready_Lamp=0']] });

  // ===================================================================
  R.level(7, 'Elevator', 'An elevator car in a shaft with floor switches, a hoist motor (up/down) and a car door. Driving past the end floors crashes the car.');
  const LIFT = (cfg, map) => ({ type: 'elevator', map, cfg });
  A({ title: 'Two-floor elevator', diff: 4, based: '11.25',
    brief: 'The car starts at floor 1. Call_2 drives Hoist_Up until F2_LS; Call_1 drives Hoist_Down until F1_LS. Never run both directions. Calls for the floor the car is already at do nothing.',
    concept: 'Seal-ins ended by position switches move a real load between two stops.',
    hints: ['[XIC(Call_2),XIC(Hoist_Up)]XIO(F2_LS)XIO(Hoist_Down)OTE(Hoist_Up);', 'Mirror it for Hoist_Down with F1_LS.', 'The floor switch is only made for a short distance - your rung must drop out the moment it turns on.'],
    io: [['Call_1', 'pbNO', 'Call floor 1'], ['Call_2', 'pbNO', 'Call floor 2'], ['F1_LS', 'sens', 'At floor 1', { init: 1 }], ['F2_LS', 'sens', 'At floor 2'], ['Hoist_Up', 'motor', 'Hoist up'], ['Hoist_Down', 'motor', 'Hoist down']],
    plant: LIFT({ floors: 2 }, { up: 'Hoist_Up', down: 'Hoist_Down', f1: 'F1_LS', f2: 'F2_LS' }),
    solution: L('[XIC(Call_2),XIC(Hoist_Up)]XIO(F2_LS)XIO(Hoist_Down)OTE(Hoist_Up);', '[XIC(Call_1),XIC(Hoist_Down)]XIO(F1_LS)XIO(Hoist_Up)OTE(Hoist_Down);'),
    tests: [['Call 2: car goes up and stops at 2', 'tap Call_2;wait 4000;expect M.at=2;expect Hoist_Up=0'], ['Call 1 brings it back', 'tap Call_2;wait 4000;tap Call_1;wait 4000;expect M.at=1'], ['No overtravel, never both', 'tap Call_2;wait 4000;tap Call_1;wait 4000;expect M.crashes=0;expect M.bothMs=0'], ['Call for the current floor: no move', 'tap Call_1;wait 2000;expect M.trips=0']] });

  A({ title: 'Door opens at each floor', diff: 6, based: '3.26',
    brief: 'Now the car has a door. Latch calls (Req_1, Req_2) so a call pressed while the door is open is remembered. On arrival (Running falls - use OSF) set Door_Req: Door_Open for 3 s (Dwell). The hoist may only run with Door_Closed and no Door_Req. Clear a request when the car is at that floor.',
    concept: 'Request memory, an arrival edge (OSF) and a door interlock - moving with the door open is never allowed.',
    hints: ['XIC(Call_1)OTL(Req_1); XIC(F1_LS)OTU(Req_1); same for floor 2.', 'XIC(Req_2)XIO(F2_LS)XIC(Door_Closed)XIO(Door_Req)XIO(Hoist_Down)OTE(Hoist_Up); [XIC(Hoist_Up),XIC(Hoist_Down)]OTE(Running);', 'XIC(Running)OSF(Run_SB,Arrived); XIC(Arrived)OTL(Door_Req); XIC(Door_Req)TON(Dwell,3000,0); XIC(Dwell.DN)OTU(Door_Req); XIC(Door_Req)OTE(Door_Open);'],
    io: [['Call_1', 'pbNO', 'Call floor 1'], ['Call_2', 'pbNO', 'Call floor 2'], ['F1_LS', 'sens', 'At floor 1', { init: 1 }], ['F2_LS', 'sens', 'At floor 2'], ['Door_Closed', 'sens', 'Door closed', { init: 1 }], ['Hoist_Up', 'motor', 'Hoist up'], ['Hoist_Down', 'motor', 'Hoist down'], ['Door_Open', 'valve', 'Door operator']],
    tags: [['Req_1', 'BOOL', 'Call 1 waiting'], ['Req_2', 'BOOL', 'Call 2 waiting'], ['Running', 'BOOL', 'Hoist running'], ['Run_SB', 'BOOL', 'OSF storage'], ['Arrived', 'BOOL', 'Arrival pulse'], ['Door_Req', 'BOOL', 'Door cycle'], ['Dwell', 'TIMER', 'Door dwell']],
    plant: LIFT({ floors: 2 }, { up: 'Hoist_Up', down: 'Hoist_Down', f1: 'F1_LS', f2: 'F2_LS', door: 'Door_Open', door_closed: 'Door_Closed' }),
    solution: L('XIC(Call_1)OTL(Req_1);', 'XIC(Call_2)OTL(Req_2);', 'XIC(F1_LS)OTU(Req_1);', 'XIC(F2_LS)OTU(Req_2);', 'XIC(Req_2)XIO(F2_LS)XIC(Door_Closed)XIO(Door_Req)XIO(Hoist_Down)OTE(Hoist_Up);', 'XIC(Req_1)XIO(F1_LS)XIC(Door_Closed)XIO(Door_Req)XIO(Hoist_Up)OTE(Hoist_Down);', '[XIC(Hoist_Up),XIC(Hoist_Down)]OTE(Running);', 'XIC(Running)OSF(Run_SB,Arrived);', 'XIC(Arrived)OTL(Door_Req);', 'XIC(Door_Req)TON(Dwell,3000,0);', 'XIC(Dwell.DN)OTU(Door_Req);', 'XIC(Door_Req)OTE(Door_Open);'),
    tests: [['Door opens on arrival at 2', 'tap Call_2;wait 3600;expect Door_Open=1;expect M.opens_f2=1'], ['Door closes after 3 s', 'tap Call_2;wait 7500;expect Door_Open=0;expect Door_Closed=1'], ['A call made while the door is open is served, safely', 'tap Call_2;wait 3000;tap Call_1;wait 9000;expect M.moveDoorMs=0;expect M.at=1']] });

  A({ title: 'Three-floor elevator', diff: 8, based: '12.14',
    brief: 'Three floors. Latch Req_1..Req_3 from the calls; track Floor (1-3) from the floor switches. Stopping at a floor with a request clears it and starts a 2 s door cycle (Door_Req / Dwell / Door_Open). Go up while there is a request above Floor, down while there is one below - keep going in the same direction (interlock with the other motor). The hoist only runs with Door_Closed and no door cycle.',
    concept: 'Direction decisions from a remembered floor and latched requests - the core of every lift controller.',
    hints: ['XIC(F2_LS)XIC(Req_2)[OTL(Door_Req),OTU(Req_2)]; for each floor, before the motor rungs.', 'XIO(Door_Req)XIC(Door_Closed)[XIC(Req_3)LES(Floor,3),XIC(Req_2)LES(Floor,2)]XIO(Hoist_Down)OTE(Hoist_Up);', 'Down: [XIC(Req_1)GRT(Floor,1),XIC(Req_2)GRT(Floor,2)]. Floor: XIC(F1_LS)MOV(1,Floor) etc.'],
    io: [['Call_1', 'pbNO', 'Call floor 1'], ['Call_2', 'pbNO', 'Call floor 2'], ['Call_3', 'pbNO', 'Call floor 3'], ['F1_LS', 'sens', 'At floor 1', { init: 1 }], ['F2_LS', 'sens', 'At floor 2'], ['F3_LS', 'sens', 'At floor 3'], ['Door_Closed', 'sens', 'Door closed', { init: 1 }], ['Hoist_Up', 'motor', 'Hoist up'], ['Hoist_Down', 'motor', 'Hoist down'], ['Door_Open', 'valve', 'Door operator'], ['Floor', 'disp', 'Floor']],
    tags: [['Req_1', 'BOOL', ''], ['Req_2', 'BOOL', ''], ['Req_3', 'BOOL', ''], ['Door_Req', 'BOOL', 'Door cycle'], ['Dwell', 'TIMER', 'Door dwell']],
    plant: LIFT({ floors: 3 }, { up: 'Hoist_Up', down: 'Hoist_Down', f1: 'F1_LS', f2: 'F2_LS', f3: 'F3_LS', door: 'Door_Open', door_closed: 'Door_Closed' }),
    solution: L('XIC(Call_1)OTL(Req_1);', 'XIC(Call_2)OTL(Req_2);', 'XIC(Call_3)OTL(Req_3);', 'XIC(F1_LS)MOV(1,Floor);', 'XIC(F2_LS)MOV(2,Floor);', 'XIC(F3_LS)MOV(3,Floor);', 'XIC(F1_LS)XIC(Req_1)[OTL(Door_Req),OTU(Req_1)];', 'XIC(F2_LS)XIC(Req_2)[OTL(Door_Req),OTU(Req_2)];', 'XIC(F3_LS)XIC(Req_3)[OTL(Door_Req),OTU(Req_3)];', 'XIC(Door_Req)TON(Dwell,2000,0);', 'XIC(Dwell.DN)OTU(Door_Req);', 'XIC(Door_Req)OTE(Door_Open);', 'XIO(Door_Req)XIC(Door_Closed)[XIC(Req_3)LES(Floor,3),XIC(Req_2)LES(Floor,2)]XIO(Hoist_Down)OTE(Hoist_Up);', 'XIO(Door_Req)XIC(Door_Closed)[XIC(Req_1)GRT(Floor,1),XIC(Req_2)GRT(Floor,2)]XIO(Hoist_Up)OTE(Hoist_Down);'),
    tests: [['Call 3 from floor 1', 'tap Call_3;wait 6500;expect M.at=3;expect Floor=3'], ['Stops at 2 on the way up', 'tap Call_3;wait 500;tap Call_2;wait 10500;expect M.opens_f2=1;expect M.at=3'], ['Down again, door always closed when moving', 'tap Call_3;wait 9000;tap Call_1;wait 12000;expect M.at=1;expect M.moveDoorMs=0;expect M.crashes=0']] });

  // ===================================================================
  R.level(8, 'Production Line', 'Bigger conveyor projects: encoder tracking and a complete packing line with a stack light.');
  A({ title: 'Encoder-tracked colour reject', diff: 8, based: '12.10',
    brief: 'Red boxes must be pushed off at the pusher (50 units after Red_PE). Time-based tracking breaks when the belt stops, so use the belt Encoder: one pulse per 5 units of travel. On every encoder pulse shift Track (DINT) left one bit (MUL 2, AND 4095) and copy Red_PE into bit 0. The pusher is 10 pulses downstream: Pusher = Track.10. Run_SS runs the belt - try stopping it while boxes are between the sensor and the pusher.',
    concept: 'Shift-register tracking clocked by an encoder - position-based, so it survives stops and speed changes.',
    hints: ['XIC(Encoder)ONS(Enc_OS)OTE(Shift);', 'XIC(Shift)MUL(Track,2,Track)AND(Track,4095,Track); XIC(Shift)XIC(Red_PE)OTL(Track.0);', 'XIC(Track.10)OTE(Pusher);'],
    io: [['Run_SS', 'sw', 'Run'], ['Encoder', 'sens', 'Belt encoder'], ['Red_PE', 'sens', 'Red box sensor'], ['Conveyor', 'motor', 'Belt motor'], ['Pusher', 'valve', 'Reject pusher'], ['Track', 'disp', 'Tracking word']],
    tags: [['Enc_OS', 'BOOL', 'ONS storage'], ['Shift', 'BOOL', 'Shift pulse']],
    plant: CONV({ feed: { every: 1500, first: 300, pattern: 'SRSSRR' }, enc: true, encStep: 2.5, sensors: [{ role: 'red', x: 20, kind: 'red' }], diverters: [{ role: 'pusher', x: 70, want: (b) => b.red }] }, { run: 'Conveyor', red: 'Red_PE', pusher: 'Pusher', enc: 'Encoder' }),
    solution: L('XIC(Run_SS)OTE(Conveyor);', 'XIC(Encoder)ONS(Enc_OS)OTE(Shift);', 'XIC(Shift)MUL(Track,2,Track)AND(Track,4095,Track);', 'XIC(Shift)XIC(Red_PE)OTL(Track.0);', 'XIC(Track.10)OTE(Pusher);'),
    tests: [['Red boxes rejected, others delivered', 'on Run_SS;wait 30000;expect M.redDiverted>=5;expect M.redDelivered=0;expect M.wrongDiv=0;expect M.delivered>=6'], ['Tracking survives a belt stop', 'on Run_SS;wait 5200;off Run_SS;wait 3000;on Run_SS;wait 20000;expect M.wrongDiv=0;expect M.redDelivered=0;expect M.redDiverted>=3']] });

  A({ title: 'Packing line project', diff: 8, based: '5.22',
    brief: 'Put it all together. Start_PB / Stop_PB (NC) run the line (Run_Latch drives Conveyor). Jam: PE_Jam blocked 1.5 s while running latches Jam_Alarm and stops the line. Batch: count boxes at PE_End (Box_Count, 6); at 6 the line stops. Reset_PB clears the jam alarm and the count; Start is then needed again. Stack light: Stack_Green while running, Stack_Red on a jam, Stack_Amber when the batch is complete.',
    concept: 'A small but complete machine: run latch, two stop conditions, counting, alarms and a stack light.',
    hints: ['[XIC(Start_PB),XIC(Run_Latch)]XIC(Stop_PB)XIO(Jam_Alarm)XIO(Box_Count.DN)OTE(Run_Latch);', 'XIC(Conveyor)XIC(PE_Jam)TON(Jam_Timer,1500,0); XIC(Jam_Timer.DN)OTL(Jam_Alarm); XIC(PE_End)CTU(Box_Count,6,0);', 'XIC(Reset_PB)[OTU(Jam_Alarm),RES(Box_Count)];'],
    io: [['Start_PB', 'pbNO', 'Start'], ['Stop_PB', 'pbNC', 'Stop'], ['Reset_PB', 'pbNO', 'Reset'], ['PE_Jam', 'sens', 'Jam eye'], ['PE_End', 'sens', 'Box at end'], ['Conveyor', 'motor', 'Belt motor'], ['Stack_Green', 'lamp', 'Running', { color: 'green' }], ['Stack_Amber', 'lamp', 'Batch complete', { color: 'amber' }], ['Stack_Red', 'lamp', 'Jam', { color: 'red' }]],
    tags: [['Run_Latch', 'BOOL', 'Line running'], ['Jam_Timer', 'TIMER', 'Jam detect'], ['Jam_Alarm', 'BOOL', 'Jam alarm'], ['Box_Count', 'COUNTER', 'Batch count']],
    plant: CONV({ end: 'stop', takeAway: 1500, feed: { every: 2000, first: 300 }, sensors: [{ role: 'jam', x: 50 }, { role: 'end', x: 95 }], jamAt: 50 }, { run: 'Conveyor', jam: 'PE_Jam', end: 'PE_End' }),
    solution: L('[XIC(Start_PB),XIC(Run_Latch)]XIC(Stop_PB)XIO(Jam_Alarm)XIO(Box_Count.DN)OTE(Run_Latch);', 'XIC(Run_Latch)OTE(Conveyor);', 'XIC(Conveyor)XIC(PE_Jam)TON(Jam_Timer,1500,0);', 'XIC(Jam_Timer.DN)OTL(Jam_Alarm);', 'XIC(Reset_PB)[OTU(Jam_Alarm),RES(Box_Count)];', 'XIC(PE_End)CTU(Box_Count,6,0);', 'XIC(Conveyor)OTE(Stack_Green);', 'XIC(Jam_Alarm)OTE(Stack_Red);', 'XIC(Box_Count.DN)OTE(Stack_Amber);'),
    tests: [['A batch of 6, then amber and stop', 'tap Start_PB;wait 25000;expect M.delivered=6;expect Stack_Amber=1;expect D.Conveyor=0;expect Stack_Green=0'], ['Jam: red, stop, reset and restart', 'tap Start_PB;act jam;wait 6000;expect Stack_Red=1;expect D.Conveyor=0;expect M.jamRunMs<=1700;act unjam;tap Reset_PB;tap Start_PB;wait 2000;expect D.Conveyor=1;expect Stack_Red=0'], ['Stop button', 'tap Start_PB;wait 3000;tap Stop_PB;wait 500;expect D.Conveyor=0;expect Stack_Green=0']] });

  if (typeof module !== 'undefined') module.exports = R;
})(typeof window !== 'undefined' ? window : globalThis);
