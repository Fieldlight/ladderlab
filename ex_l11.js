(function (G) {
  const X = G.LLX, A = X.add.bind(X);
  const S = (n) => 'EQU(Step,' + n + ')';
  const go = (from, cond, to) => S(from) + cond + 'MOV(' + to + ',Step);';
  const stepTag = ['Step', 'DINT', 'Sequence step number'];

  X.level(11, 'Sequencers & State Machines', 'Step numbers, transitions, step timers, aborts, faults and pneumatic sequences.');

  A({ title: 'Your first step sequence', diff: 5,
    brief: 'Use a DINT Step. Step 0 = idle. Start_PB moves to Step 10, where Fill_Valve is on. When Tank_Full turns on, go back to Step 0.',
    concept: 'A sequencer is a number that says "where we are". Transition rungs: EQU(Step,current) AND condition -> MOV(next,Step). Output rungs: EQU(Step,n) -> OTE.',
    hints: ['EQU(Step,0)XIC(Start_PB)MOV(10,Step).', 'EQU(Step,10)XIC(Tank_Full)MOV(0,Step).', 'EQU(Step,10)OTE(Fill_Valve).'],
    io: [['Start_PB', 'pbNO', 'Start'], ['Tank_Full', 'sens', 'Tank full'], ['Fill_Valve', 'valve', 'Fill valve']],
    tags: [stepTag],
    solution: go(0, 'XIC(Start_PB)', 10) + '\n' + go(10, 'XIC(Tank_Full)', 0) + '\n' + S(10) + 'OTE(Fill_Valve);',
    tests: [['Idle', 'wait 100;expect Fill_Valve=0;expect Step=0'], ['Filling', 'tap Start_PB;wait 100;expect Step=10;expect Fill_Valve=1'], ['Full', 'tap Start_PB;wait 100;on Tank_Full;wait 100;expect Step=0;expect Fill_Valve=0']] });

  A({ title: 'Fill, heat, drain', diff: 6,
    brief: 'Step 0 idle -> Start_PB -> Step 10 Fill_Valve until Tank_Full -> Step 20 Heater for 5 s (Heat_T) -> Step 30 Drain_Valve until Tank_Empty is on -> Step 0.',
    concept: 'Step timers: a TON enabled by EQU(Step,n). Its .DN is the transition.',
    hints: ['EQU(Step,20)TON(Heat_T,5000,0).', 'EQU(Step,20)XIC(Heat_T.DN)MOV(30,Step).', 'Output rungs: one per step.'],
    io: [['Start_PB', 'pbNO', 'Start'], ['Tank_Full', 'sens', 'Tank full'], ['Tank_Empty', 'sens', 'Tank empty', { init: 1 }], ['Fill_Valve', 'valve', 'Fill'], ['Heater', 'valve', 'Heater'], ['Drain_Valve', 'valve', 'Drain']],
    tags: [stepTag, ['Heat_T', 'TIMER', 'Heat time']],
    solution: [go(0, 'XIC(Start_PB)', 10), go(10, 'XIC(Tank_Full)', 20), S(20) + 'TON(Heat_T,5000,0);', go(20, 'XIC(Heat_T.DN)', 30), go(30, 'XIC(Tank_Empty)', 0), S(10) + 'OTE(Fill_Valve);', S(20) + 'OTE(Heater);', S(30) + 'OTE(Drain_Valve);'].join('\n'),
    tests: [['Fill', 'off Tank_Empty;tap Start_PB;wait 100;expect Fill_Valve=1'], ['Heat', 'off Tank_Empty;tap Start_PB;on Tank_Full;wait 2000;expect Heater=1;expect Fill_Valve=0'], ['Drain', 'off Tank_Empty;tap Start_PB;on Tank_Full;wait 5300;expect Drain_Valve=1;expect Heater=0'], ['Done', 'off Tank_Empty;tap Start_PB;on Tank_Full;wait 5300;off Tank_Full;on Tank_Empty;wait 100;expect Step=0;expect Drain_Valve=0']] });

  A({ title: 'Step indicator lamps', diff: 5,
    brief: 'A 3-step demo sequence advanced by Next_PB: 0 -> 10 -> 20 -> 30 -> 0. Lamps Step10_Lamp, Step20_Lamp, Step30_Lamp show the active step, and Idle_Lamp shows step 0. Each press advances only one step.',
    concept: 'One-shot advancing: without ONS, one press would race through every step in consecutive scans.',
    hints: ['XIC(Next_PB)ONS(Next_OS)OTE(Next_Pulse).', 'EQU(Step,0)XIC(Next_Pulse)MOV(10,Step) etc. - but beware: the next rung sees Step=10 and the pulse still on, so it would cascade.', 'Fix: each transition rung also OTU(Next_Pulse) in a branch: [MOV(20,Step),OTU(Next_Pulse)].'],
    io: [['Next_PB', 'pbNO', 'Next'], ['Idle_Lamp', 'lamp', 'Idle', { color: 'white' }], ['Step10_Lamp', 'lamp', 'Step 10', { color: 'green' }], ['Step20_Lamp', 'lamp', 'Step 20', { color: 'green' }], ['Step30_Lamp', 'lamp', 'Step 30', { color: 'green' }]],
    tags: [stepTag, ['Next_OS', 'BOOL', 'Storage'], ['Next_Pulse', 'BOOL', 'Pulse']],
    solution: 'XIC(Next_PB)ONS(Next_OS)OTE(Next_Pulse);\n' + [[0, 10], [10, 20], [20, 30], [30, 0]].map(([a, b]) => S(a) + 'XIC(Next_Pulse)[MOV(' + b + ',Step),OTU(Next_Pulse)];').join('\n') + '\n' + S(0) + 'OTE(Idle_Lamp);\n' + S(10) + 'OTE(Step10_Lamp);\n' + S(20) + 'OTE(Step20_Lamp);\n' + S(30) + 'OTE(Step30_Lamp);',
    tests: [['Idle', 'wait 100;expect Idle_Lamp=1'], ['One press = one step', 'tap Next_PB;wait 100;expect Step10_Lamp=1;expect Step=10'], ['Three', 'pulse Next_PB 3;wait 100;expect Step30_Lamp=1'], ['Wrap', 'pulse Next_PB 4;wait 100;expect Idle_Lamp=1']] });

  A({ title: 'Drill press cycle', diff: 6,
    brief: 'Cycle_PB (with Part_Present) starts: 10 Clamp until Clamped; 20 Clamp + Drill_Down until Drill_Bottom; 30 Clamp + Drill_Up until Drill_Top; 40 unclamp (Clamp off) for 1 s (Unclamp_T); then 0.',
    concept: 'Outputs that stay on across several steps use a branch of EQUs.',
    hints: ['Clamp = Step 10, 20 or 30: [EQU(Step,10),EQU(Step,20),EQU(Step,30)]OTE(Clamp).', 'Spindle_Motor also runs in steps 20 and 30.', 'EQU(Step,40)TON(Unclamp_T,1000,0).'],
    io: [['Cycle_PB', 'pbNO', 'Cycle start'], ['Part_Present', 'sens', 'Part present'], ['Clamped', 'sens', 'Clamp closed'], ['Drill_Bottom', 'sens', 'Drill at bottom'], ['Drill_Top', 'sens', 'Drill at top', { init: 1 }], ['Clamp', 'valve', 'Clamp'], ['Spindle_Motor', 'motor', 'Spindle'], ['Drill_Down', 'valve', 'Feed down'], ['Drill_Up', 'valve', 'Feed up']],
    tags: [stepTag, ['Unclamp_T', 'TIMER', 'Unclamp time']],
    solution: [go(0, 'XIC(Cycle_PB)XIC(Part_Present)', 10), go(10, 'XIC(Clamped)', 20), go(20, 'XIC(Drill_Bottom)', 30), go(30, 'XIC(Drill_Top)', 40), S(40) + 'TON(Unclamp_T,1000,0);', go(40, 'XIC(Unclamp_T.DN)', 0), '[EQU(Step,10),EQU(Step,20),EQU(Step,30)]OTE(Clamp);', '[EQU(Step,20),EQU(Step,30)]OTE(Spindle_Motor);', S(20) + 'OTE(Drill_Down);', S(30) + 'OTE(Drill_Up);'].join('\n'),
    tests: [['Needs part', 'tap Cycle_PB;wait 100;expect Clamp=0'], ['Clamp', 'on Part_Present;tap Cycle_PB;wait 100;expect Clamp=1;expect Drill_Down=0'], ['Drill down', 'on Part_Present;tap Cycle_PB;on Clamped;off Drill_Top;wait 100;expect Drill_Down=1;expect Spindle_Motor=1'], ['Drill up', 'on Part_Present;tap Cycle_PB;on Clamped;off Drill_Top;wait 100;on Drill_Bottom;wait 100;expect Drill_Up=1;expect Drill_Down=0'], ['Unclamp and finish', 'on Part_Present;tap Cycle_PB;on Clamped;off Drill_Top;wait 100;on Drill_Bottom;wait 100;off Drill_Bottom;on Drill_Top;wait 500;expect Clamp=0;expect Spindle_Motor=0;wait 700;expect Step=0']] });

  A({ title: 'Washing machine', diff: 6,
    brief: 'Start_PB (with Door_Locked): 10 Fill until Water_Full; 20 Agitate 5 s; 30 Drain until Water_Empty (Drain_Pump); 40 Spin 4 s (Spin_Motor and Drain_Pump); then 0. Door_Lock output is on in every step except 0.',
    concept: 'NEQ(Step,0) for "any active step".',
    hints: ['NEQ(Step,0)OTE(Door_Lock).', 'Two step timers.', 'Drain_Pump: [EQU(Step,30),EQU(Step,40)].'],
    io: [['Start_PB', 'pbNO', 'Start'], ['Door_Locked', 'sens', 'Door closed'], ['Water_Full', 'sens', 'Water full'], ['Water_Empty', 'sens', 'Water empty', { init: 1 }], ['Door_Lock', 'valve', 'Door lock'], ['Fill_Valve', 'valve', 'Fill'], ['Agitator', 'motor', 'Agitator'], ['Drain_Pump', 'motor', 'Drain pump'], ['Spin_Motor', 'motor', 'Spin']],
    tags: [stepTag, ['Wash_T', 'TIMER', 'Wash time'], ['Spin_T', 'TIMER', 'Spin time']],
    solution: [go(0, 'XIC(Start_PB)XIC(Door_Locked)', 10), go(10, 'XIC(Water_Full)', 20), S(20) + 'TON(Wash_T,5000,0);', go(20, 'XIC(Wash_T.DN)', 30), go(30, 'XIC(Water_Empty)', 40), S(40) + 'TON(Spin_T,4000,0);', go(40, 'XIC(Spin_T.DN)', 0), 'NEQ(Step,0)OTE(Door_Lock);', S(10) + 'OTE(Fill_Valve);', S(20) + 'OTE(Agitator);', '[EQU(Step,30),EQU(Step,40)]OTE(Drain_Pump);', S(40) + 'OTE(Spin_Motor);'].join('\n'),
    tests: [['Door required', 'tap Start_PB;wait 100;expect Fill_Valve=0'], ['Fill', 'on Door_Locked;off Water_Empty;tap Start_PB;wait 100;expect Fill_Valve=1;expect Door_Lock=1'], ['Wash', 'on Door_Locked;off Water_Empty;tap Start_PB;on Water_Full;wait 2000;expect Agitator=1'], ['Drain then spin', 'on Door_Locked;off Water_Empty;tap Start_PB;on Water_Full;wait 5300;expect Drain_Pump=1;off Water_Full;on Water_Empty;wait 1000;expect Spin_Motor=1;expect Drain_Pump=1'], ['Finished', 'on Door_Locked;off Water_Empty;tap Start_PB;on Water_Full;wait 5300;off Water_Full;on Water_Empty;wait 4500;expect Step=0;expect Door_Lock=0']] });

  A({ title: 'Traffic light as a state machine', diff: 6,
    brief: 'While Signal_SS is on: Step 10 Green 5 s -> 20 Yellow 2 s -> 30 Red 5 s -> 10. When Signal_SS turns off, go to Step 0 (all off). From 0, Signal_SS on goes to 10.',
    concept: 'Looping state machines and a global "go home" transition.',
    hints: ['One timer per step: EQU(Step,10)TON(G_T,5000,0) ...', 'XIO(Signal_SS)MOV(0,Step) as the LAST transition rung.', 'EQU(Step,0)XIC(Signal_SS)MOV(10,Step).'],
    io: [['Signal_SS', 'sw', 'Signal on'], ['Green', 'lamp', 'Green', { color: 'green' }], ['Yellow', 'lamp', 'Yellow', { color: 'amber' }], ['Red', 'lamp', 'Red', { color: 'red' }]],
    tags: [stepTag, ['G_T', 'TIMER', 'Green'], ['Y_T', 'TIMER', 'Yellow'], ['R_T', 'TIMER', 'Red']],
    solution: [go(0, 'XIC(Signal_SS)', 10), S(10) + 'TON(G_T,5000,0);', go(10, 'XIC(G_T.DN)', 20), S(20) + 'TON(Y_T,2000,0);', go(20, 'XIC(Y_T.DN)', 30), S(30) + 'TON(R_T,5000,0);', go(30, 'XIC(R_T.DN)', 10), 'XIO(Signal_SS)MOV(0,Step);', S(10) + 'OTE(Green);', S(20) + 'OTE(Yellow);', S(30) + 'OTE(Red);'].join('\n'),
    tests: [['Green', 'on Signal_SS;wait 2000;expect Green=1'], ['Yellow', 'on Signal_SS;wait 6000;expect Yellow=1'], ['Red', 'on Signal_SS;wait 9000;expect Red=1'], ['Loop', 'on Signal_SS;wait 13500;expect Green=1'], ['Off', 'on Signal_SS;wait 6000;off Signal_SS;wait 100;expect Step=0;expect Yellow=0']] });

  A({ title: 'Garage door state machine', diff: 7,
    brief: 'States: 0 Closed, 10 Opening (Motor_Up until Open_LS), 20 Open, 30 Closing (Motor_Down until Closed_LS). The single Door_PB: in 0 -> 10, in 20 -> 30, in 10 -> 20 (stop and treat as open), in 30 -> 10 (reverse). Photo_Eye blocked while closing -> 10. Each press is one event.',
    concept: 'Event-driven state machine with one button: use a one-shot and make sure each pulse causes only one transition.',
    hints: ['Pulse: XIC(Door_PB)ONS(Door_OS)OTE(Door_Pulse).', 'Each transition rung that uses Door_Pulse also OTU(Door_Pulse) so later rungs cannot use it again.', 'EQU(Step,30)XIC(Photo_Eye)MOV(10,Step).'],
    io: [['Door_PB', 'pbNO', 'Door button'], ['Open_LS', 'sens', 'Fully open'], ['Closed_LS', 'sens', 'Fully closed', { init: 1 }], ['Photo_Eye', 'sens', 'Safety eye blocked'], ['Motor_Up', 'motor', 'Motor up'], ['Motor_Down', 'motor', 'Motor down']],
    tags: [stepTag, ['Door_OS', 'BOOL', 'Storage'], ['Door_Pulse', 'BOOL', 'Pulse']],
    solution: ['XIC(Door_PB)ONS(Door_OS)OTE(Door_Pulse);', S(0) + 'XIC(Door_Pulse)[MOV(10,Step),OTU(Door_Pulse)];', S(10) + 'XIC(Door_Pulse)[MOV(20,Step),OTU(Door_Pulse)];', S(20) + 'XIC(Door_Pulse)[MOV(30,Step),OTU(Door_Pulse)];', S(30) + 'XIC(Door_Pulse)[MOV(10,Step),OTU(Door_Pulse)];', go(10, 'XIC(Open_LS)', 20), go(30, 'XIC(Closed_LS)', 0), go(30, 'XIC(Photo_Eye)', 10), S(10) + 'OTE(Motor_Up);', S(30) + 'OTE(Motor_Down);'].join('\n'),
    tests: [['Open', 'tap Door_PB;wait 100;expect Motor_Up=1'], ['Fully open', 'tap Door_PB;off Closed_LS;on Open_LS;wait 100;expect Motor_Up=0;expect Step=20'], ['Close', 'tap Door_PB;off Closed_LS;on Open_LS;wait 100;tap Door_PB;off Open_LS;wait 100;expect Motor_Down=1'], ['Reverse on eye', 'tap Door_PB;off Closed_LS;on Open_LS;wait 100;tap Door_PB;off Open_LS;wait 100;on Photo_Eye;wait 100;expect Motor_Up=1;expect Motor_Down=0'], ['Stop mid-opening', 'tap Door_PB;off Closed_LS;wait 300;tap Door_PB;wait 100;expect Motor_Up=0;expect Step=20']] });

  A({ title: 'Batch mixer by weight', diff: 7,
    brief: 'Start_PB: 10 Valve_A until Weight >= 40; 20 Valve_B until Weight >= 70; 30 Mixer 6 s; 40 Discharge_Valve until Weight <= 2; then 0. Weight is from a scale (HMI number for testing).',
    concept: 'Compare instructions as step transitions.',
    hints: ['EQU(Step,10)GEQ(Weight,40)MOV(20,Step).', 'EQU(Step,40)LEQ(Weight,2)MOV(0,Step).', 'One output rung per step.'],
    io: [['Start_PB', 'pbNO', 'Start'], ['Weight', 'num', 'Scale kg'], ['Valve_A', 'valve', 'Ingredient A'], ['Valve_B', 'valve', 'Ingredient B'], ['Mixer', 'motor', 'Mixer'], ['Discharge_Valve', 'valve', 'Discharge']],
    tags: [stepTag, ['Mix_T', 'TIMER', 'Mix time']],
    solution: [go(0, 'XIC(Start_PB)', 10), go(10, 'GEQ(Weight,40)', 20), go(20, 'GEQ(Weight,70)', 30), S(30) + 'TON(Mix_T,6000,0);', go(30, 'XIC(Mix_T.DN)', 40), go(40, 'LEQ(Weight,2)', 0), S(10) + 'OTE(Valve_A);', S(20) + 'OTE(Valve_B);', S(30) + 'OTE(Mixer);', S(40) + 'OTE(Discharge_Valve);'].join('\n'),
    tests: [['A', 'tap Start_PB;wait 100;expect Valve_A=1'], ['B', 'tap Start_PB;set Weight=41;wait 100;expect Valve_B=1;expect Valve_A=0'], ['Mix', 'tap Start_PB;set Weight=41;wait 100;set Weight=72;wait 3000;expect Mixer=1'], ['Discharge and end', 'tap Start_PB;set Weight=41;wait 100;set Weight=72;wait 6300;expect Discharge_Valve=1;set Weight=1;wait 100;expect Step=0']] });

  A({ title: 'Stop returns to idle', diff: 6,
    brief: 'Add an abort to a 3-step conveyor sequence: Start_PB: 10 Infeed 3 s, 20 Process 3 s, 30 Outfeed 3 s, 0. Stop_PB (N.C.) at any time returns to Step 0 immediately, all outputs off.',
    concept: 'A global abort transition overrides all others: put it LAST so it wins.',
    hints: ['Timers per step.', 'XIO(Stop_PB)MOV(0,Step) as the last transition.', 'Outputs follow steps, so they all drop at Step 0.'],
    io: [['Start_PB', 'pbNO', 'Start'], ['Stop_PB', 'pbNC', 'Stop'], ['Infeed', 'motor', 'Infeed'], ['Process', 'motor', 'Process'], ['Outfeed', 'motor', 'Outfeed']],
    tags: [stepTag, ['T10', 'TIMER', 'Step 10'], ['T20', 'TIMER', 'Step 20'], ['T30', 'TIMER', 'Step 30']],
    solution: [go(0, 'XIC(Start_PB)', 10), S(10) + 'TON(T10,3000,0);', go(10, 'XIC(T10.DN)', 20), S(20) + 'TON(T20,3000,0);', go(20, 'XIC(T20.DN)', 30), S(30) + 'TON(T30,3000,0);', go(30, 'XIC(T30.DN)', 0), 'XIO(Stop_PB)MOV(0,Step);', S(10) + 'OTE(Infeed);', S(20) + 'OTE(Process);', S(30) + 'OTE(Outfeed);'].join('\n'),
    tests: [['Runs', 'tap Start_PB;wait 4000;expect Process=1'], ['Abort', 'tap Start_PB;wait 4000;tap Stop_PB;wait 100;expect Process=0;expect Step=0'], ['Restart from beginning', 'tap Start_PB;wait 4000;tap Stop_PB;tap Start_PB;wait 100;expect Infeed=1']] });

  A({ title: 'Step timeout fault', diff: 7,
    brief: 'Start_PB: Step 10 extends a cylinder (Extend) until Extended_LS. If that takes longer than 3 s, go to Step 99 (fault): Fault_Lamp on, Extend off. Otherwise Step 20 holds 1 s then Step 0. Reset_PB in Step 99 returns to 0.',
    concept: 'Every step that waits for a sensor should have a watchdog timeout.',
    hints: ['EQU(Step,10)TON(Ext_TO,3000,0).', 'EQU(Step,10)XIC(Ext_TO.DN)MOV(99,Step).', 'EQU(Step,99)XIC(Reset_PB)MOV(0,Step).'],
    io: [['Start_PB', 'pbNO', 'Start'], ['Reset_PB', 'pbNO', 'Reset'], ['Extended_LS', 'sens', 'Extended'], ['Extend', 'valve', 'Extend valve'], ['Fault_Lamp', 'lamp', 'Fault', { color: 'red' }]],
    tags: [stepTag, ['Ext_TO', 'TIMER', 'Extend timeout'], ['Hold_T', 'TIMER', 'Hold']],
    solution: [go(0, 'XIC(Start_PB)', 10), S(10) + 'TON(Ext_TO,3000,0);', go(10, 'XIC(Extended_LS)', 20), go(10, 'XIC(Ext_TO.DN)', 99), S(20) + 'TON(Hold_T,1000,0);', go(20, 'XIC(Hold_T.DN)', 0), go(99, 'XIC(Reset_PB)', 0), S(10) + 'OTE(Extend);', S(99) + 'OTE(Fault_Lamp);'].join('\n'),
    tests: [['Good', 'tap Start_PB;wait 1000;on Extended_LS;wait 1300;expect Step=0;expect Fault_Lamp=0'], ['Timeout', 'tap Start_PB;wait 3300;expect Step=99;expect Fault_Lamp=1;expect Extend=0'], ['Reset', 'tap Start_PB;wait 3300;tap Reset_PB;wait 100;expect Step=0']] });

  A({ title: 'Pause and resume', diff: 7,
    brief: 'Start_PB: Step 10 Heater for 6 s, Step 20 Cooling_Fan for 4 s, then 0. Hold_SS pauses: outputs off and timers keep their time (use RTO), and no transitions happen. Releasing Hold_SS continues. Reset the RTOs when the step is left.',
    concept: 'RTOs as step timers allow pause/resume.',
    hints: ['EQU(Step,10)XIO(Hold_SS)RTO(Heat_T,6000,0).', 'Transition: EQU(Step,10)XIC(Heat_T.DN)[MOV(20,Step),RES(Heat_T)].', 'Outputs: EQU(Step,10)XIO(Hold_SS)OTE(Heater).'],
    io: [['Start_PB', 'pbNO', 'Start'], ['Hold_SS', 'sw', 'Hold'], ['Heater', 'valve', 'Heater'], ['Cooling_Fan', 'motor', 'Cooling fan']],
    tags: [stepTag, ['Heat_T', 'TIMER', 'Heat time (RTO)'], ['Cool_T', 'TIMER', 'Cool time (RTO)']],
    solution: [go(0, 'XIC(Start_PB)', 10), S(10) + 'XIO(Hold_SS)RTO(Heat_T,6000,0);', S(10) + 'XIC(Heat_T.DN)[MOV(20,Step),RES(Heat_T)];', S(20) + 'XIO(Hold_SS)RTO(Cool_T,4000,0);', S(20) + 'XIC(Cool_T.DN)[MOV(0,Step),RES(Cool_T)];', S(10) + 'XIO(Hold_SS)OTE(Heater);', S(20) + 'XIO(Hold_SS)OTE(Cooling_Fan);'].join('\n'),
    tests: [['Heating', 'tap Start_PB;wait 3000;expect Heater=1'], ['Paused', 'tap Start_PB;wait 3000;on Hold_SS;wait 5000;expect Heater=0;expect Step=10'], ['Resume keeps time', 'tap Start_PB;wait 3000;on Hold_SS;wait 5000;off Hold_SS;wait 3300;expect Cooling_Fan=1'], ['Second cycle full time', 'tap Start_PB;wait 10500;tap Start_PB;wait 5000;expect Heater=1']] });

  A({ title: 'Single-step mode', diff: 7,
    brief: 'A 3-step sequence (10 Lamp_A 2 s, 20 Lamp_B 2 s, 30 Lamp_C 2 s, then 0) started with Start_PB. When Step_Mode_SS is on, each timed transition also requires a press of Step_PB (one-shot) before advancing.',
    concept: 'Commissioning aid: single-step through a sequence.',
    hints: ['Permit = NOT Step_Mode_SS OR Step_Pulse: make an internal Advance_OK bit.', '[XIO(Step_Mode_SS),XIC(Step_Pulse)]OTE(Advance_OK).', 'Transitions: EQU(Step,10)XIC(TA.DN)XIC(Advance_OK)MOV(20,Step); reverse order so a pulse cannot cascade.'],
    io: [['Start_PB', 'pbNO', 'Start'], ['Step_Mode_SS', 'sw', 'Single step mode'], ['Step_PB', 'pbNO', 'Step'], ['Lamp_A', 'lamp', 'A', { color: 'green' }], ['Lamp_B', 'lamp', 'B', { color: 'amber' }], ['Lamp_C', 'lamp', 'C', { color: 'red' }]],
    tags: [stepTag, ['TA', 'TIMER', 'A'], ['TB', 'TIMER', 'B'], ['TC', 'TIMER', 'C'], ['Step_OS', 'BOOL', 'Storage'], ['Step_Pulse', 'BOOL', 'Pulse'], ['Advance_OK', 'BOOL', 'Advance permitted']],
    solution: ['XIC(Step_PB)ONS(Step_OS)OTE(Step_Pulse);', '[XIO(Step_Mode_SS),XIC(Step_Pulse)]OTE(Advance_OK);', S(10) + 'TON(TA,2000,0);', S(20) + 'TON(TB,2000,0);', S(30) + 'TON(TC,2000,0);', go(30, 'XIC(TC.DN)XIC(Advance_OK)', 0), go(20, 'XIC(TB.DN)XIC(Advance_OK)', 30), go(10, 'XIC(TA.DN)XIC(Advance_OK)', 20), go(0, 'XIC(Start_PB)', 10), S(10) + 'OTE(Lamp_A);', S(20) + 'OTE(Lamp_B);', S(30) + 'OTE(Lamp_C);'].join('\n'),
    tests: [['Auto mode runs', 'tap Start_PB;wait 2500;expect Lamp_B=1'], ['Waits in step mode', 'on Step_Mode_SS;tap Start_PB;wait 5000;expect Lamp_A=1;expect Step=10'], ['Step press advances once', 'on Step_Mode_SS;tap Start_PB;wait 2500;tap Step_PB;wait 100;expect Lamp_B=1;wait 3000;expect Lamp_B=1']] });

  A({ title: 'Bottle capper', diff: 7,
    brief: 'Auto_SS on: Step 10 Conveyor runs until Bottle_PE sees a bottle. Step 20 Capper_Down until Down_LS. Step 30 Twist 1 s (Twist output, capper still down). Step 40 Capper_Up until Up_LS. Then back to 10 (the conveyor moves the capped bottle away). Turning Auto_SS off goes to 0 from step 10 only (finish the cap first).',
    concept: 'A continuous cyclic machine with a clean stop point.',
    hints: ['From 0: Auto_SS -> 10.', 'EQU(Step,10)XIO(Auto_SS)MOV(0,Step).', 'Capper_Down in steps 20 and 30.'],
    io: [['Auto_SS', 'sw', 'Auto'], ['Bottle_PE', 'sens', 'Bottle at capper'], ['Down_LS', 'sens', 'Capper down'], ['Up_LS', 'sens', 'Capper up', { init: 1 }], ['Conveyor', 'motor', 'Conveyor'], ['Capper_Down', 'valve', 'Capper down'], ['Twist', 'motor', 'Twist motor'], ['Capper_Up', 'valve', 'Capper up']],
    tags: [stepTag, ['Twist_T', 'TIMER', 'Twist time']],
    solution: [go(0, 'XIC(Auto_SS)', 10), go(10, 'XIC(Bottle_PE)', 20), go(10, 'XIO(Auto_SS)', 0), go(20, 'XIC(Down_LS)', 30), S(30) + 'TON(Twist_T,1000,0);', go(30, 'XIC(Twist_T.DN)', 40), go(40, 'XIC(Up_LS)', 10), S(10) + 'OTE(Conveyor);', '[EQU(Step,20),EQU(Step,30)]OTE(Capper_Down);', S(30) + 'OTE(Twist);', S(40) + 'OTE(Capper_Up);'].join('\n'),
    tests: [['Conveying', 'on Auto_SS;wait 100;expect Conveyor=1'], ['Capping', 'on Auto_SS;wait 100;on Bottle_PE;off Up_LS;wait 100;expect Conveyor=0;expect Capper_Down=1'], ['Twist', 'on Auto_SS;wait 100;on Bottle_PE;off Up_LS;wait 100;on Down_LS;wait 500;expect Twist=1;expect Capper_Down=1'], ['Up and away', 'on Auto_SS;wait 100;on Bottle_PE;off Up_LS;wait 100;on Down_LS;wait 1200;off Down_LS;expect Capper_Up=1;on Up_LS;off Bottle_PE;wait 100;expect Conveyor=1'], ['Stop point', 'on Auto_SS;wait 100;on Bottle_PE;off Up_LS;wait 100;off Auto_SS;wait 100;expect Capper_Down=1']] });

  A({ title: 'Height sorter', diff: 7,
    brief: 'Auto_SS runs the Belt (step 10). When a box reaches Check_PE (step 10 -> 20), wait 0.3 s to read Tall_PE: if Tall_PE is on go to step 30 (Pusher_B 1 s), else step 40 (Pusher_A 1 s). Then back to 10. The belt stops in steps 20, 30, 40.',
    concept: 'Branching sequences: a decision step with two possible next steps.',
    hints: ['EQU(Step,20)TON(Read_T,300,0).', 'EQU(Step,20)XIC(Read_T.DN)XIC(Tall_PE)MOV(30,Step) and ...XIO(Tall_PE)MOV(40,Step).', 'Each push step has its own timer.'],
    io: [['Auto_SS', 'sw', 'Auto'], ['Check_PE', 'sens', 'Box at check'], ['Tall_PE', 'sens', 'Tall box eye'], ['Belt', 'motor', 'Belt'], ['Pusher_A', 'valve', 'Pusher lane A (short)'], ['Pusher_B', 'valve', 'Pusher lane B (tall)']],
    tags: [stepTag, ['Read_T', 'TIMER', 'Settle'], ['PA_T', 'TIMER', 'Push A'], ['PB_T', 'TIMER', 'Push B']],
    solution: [go(0, 'XIC(Auto_SS)', 10), go(10, 'XIO(Auto_SS)', 0), go(10, 'XIC(Check_PE)', 20), S(20) + 'TON(Read_T,300,0);', go(20, 'XIC(Read_T.DN)XIC(Tall_PE)', 30), go(20, 'XIC(Read_T.DN)XIO(Tall_PE)', 40), S(30) + 'TON(PB_T,1000,0);', S(40) + 'TON(PA_T,1000,0);', go(30, 'XIC(PB_T.DN)', 10), go(40, 'XIC(PA_T.DN)', 10), S(10) + 'OTE(Belt);', S(30) + 'OTE(Pusher_B);', S(40) + 'OTE(Pusher_A);'].join('\n'),
    tests: [['Belt', 'on Auto_SS;wait 100;expect Belt=1'], ['Short box', 'on Auto_SS;wait 100;on Check_PE;wait 600;expect Pusher_A=1;expect Pusher_B=0;expect Belt=0'], ['Tall box', 'on Auto_SS;wait 100;on Check_PE;on Tall_PE;wait 600;expect Pusher_B=1'], ['Back to belt', 'on Auto_SS;wait 100;on Check_PE;wait 600;off Check_PE;wait 1000;expect Belt=1']] });

  A({ title: 'Pneumatic A+ B+ B- A-', diff: 7,
    brief: 'Two cylinders with end switches (A_Out, A_In, B_Out, B_In). Cycle_PB runs: A extends (A_Extend) until A_Out, B extends (B_Extend) until B_Out, B retracts (B_Extend off) until B_In, A retracts until A_In, done. Single-solenoid valves: the cylinder extends while its output is on.',
    concept: 'Pneumatic sequence notation: A+ = A extends, A- = A retracts.',
    hints: ['Steps 10 (A+), 20 (B+), 30 (B-), 40 (A-).', 'A_Extend is on in steps 10, 20, 30.', 'B_Extend is on in step 20 only.'],
    io: [['Cycle_PB', 'pbNO', 'Cycle'], ['A_Out', 'sens', 'A extended'], ['A_In', 'sens', 'A retracted', { init: 1 }], ['B_Out', 'sens', 'B extended'], ['B_In', 'sens', 'B retracted', { init: 1 }], ['A_Extend', 'valve', 'A solenoid'], ['B_Extend', 'valve', 'B solenoid']],
    tags: [stepTag],
    solution: [go(0, 'XIC(Cycle_PB)XIC(A_In)XIC(B_In)', 10), go(10, 'XIC(A_Out)', 20), go(20, 'XIC(B_Out)', 30), go(30, 'XIC(B_In)', 40), go(40, 'XIC(A_In)', 0), '[EQU(Step,10),EQU(Step,20),EQU(Step,30)]OTE(A_Extend);', S(20) + 'OTE(B_Extend);'].join('\n'),
    tests: [['A+', 'tap Cycle_PB;wait 100;expect A_Extend=1;expect B_Extend=0'], ['B+', 'tap Cycle_PB;off A_In;on A_Out;wait 100;expect B_Extend=1;expect A_Extend=1'], ['B-', 'tap Cycle_PB;off A_In;on A_Out;wait 100;off B_In;on B_Out;wait 100;expect B_Extend=0;expect A_Extend=1'], ['A-', 'tap Cycle_PB;off A_In;on A_Out;wait 100;off B_In;on B_Out;wait 100;off B_Out;on B_In;wait 100;expect A_Extend=0;off A_Out;on A_In;wait 100;expect Step=0']] });

  A({ title: 'Pneumatic A+ B+ A- B-', diff: 7,
    brief: 'Same cylinders, different order: A+ B+ A- B-. Note that in step 30 (A-) cylinder B must stay extended.',
    concept: 'Each output is on for the set of steps where the cylinder should be out.',
    hints: ['Steps 10 (A+), 20 (B+), 30 (A-), 40 (B-).', 'A_Extend: steps 10, 20. B_Extend: steps 20, 30.', 'Transitions on the matching end switches.'],
    io: [['Cycle_PB', 'pbNO', 'Cycle'], ['A_Out', 'sens', 'A extended'], ['A_In', 'sens', 'A retracted', { init: 1 }], ['B_Out', 'sens', 'B extended'], ['B_In', 'sens', 'B retracted', { init: 1 }], ['A_Extend', 'valve', 'A solenoid'], ['B_Extend', 'valve', 'B solenoid']],
    tags: [stepTag],
    solution: [go(0, 'XIC(Cycle_PB)XIC(A_In)XIC(B_In)', 10), go(10, 'XIC(A_Out)', 20), go(20, 'XIC(B_Out)', 30), go(30, 'XIC(A_In)', 40), go(40, 'XIC(B_In)', 0), '[EQU(Step,10),EQU(Step,20)]OTE(A_Extend);', '[EQU(Step,20),EQU(Step,30)]OTE(B_Extend);'].join('\n'),
    tests: [['A+', 'tap Cycle_PB;wait 100;expect A_Extend=1'], ['A- keeps B out', 'tap Cycle_PB;off A_In;on A_Out;wait 100;off B_In;on B_Out;wait 100;expect A_Extend=0;expect B_Extend=1'], ['B-', 'tap Cycle_PB;off A_In;on A_Out;wait 100;off B_In;on B_Out;wait 100;off A_Out;on A_In;wait 100;expect B_Extend=0;off B_Out;on B_In;wait 100;expect Step=0']] });

  A({ title: 'Repeat the cycle N times', diff: 7,
    brief: 'Cycles (HMI) sets how many times a 2-step cycle runs: Step 10 Press_Down 1 s, Step 20 Press_Up 1 s. After step 20, add 1 to Done_Count; if Done_Count < Cycles go to 10, else go to 0. Start_PB clears Done_Count and starts.',
    concept: 'Loop counters inside a sequence.',
    hints: ['EQU(Step,0)XIC(Start_PB)[CLR(Done_Count),MOV(10,Step)].', 'At the end of step 20: ADD 1 then compare in the same rung or next rungs.', 'EQU(Step,20)XIC(Up_T.DN)ADD(Done_Count,1,Done_Count)MOV(30,Step); then a decision step 30.'],
    io: [['Start_PB', 'pbNO', 'Start'], ['Cycles', 'num', 'Cycles to run', { init: 3 }], ['Press_Down', 'valve', 'Press down'], ['Press_Up', 'valve', 'Press up'], ['Done_Count', 'disp', 'Cycles done']],
    tags: [stepTag, ['Dn_T', 'TIMER', 'Down time'], ['Up_T', 'TIMER', 'Up time']],
    solution: [S(0) + 'XIC(Start_PB)[CLR(Done_Count),MOV(10,Step)];', S(10) + 'TON(Dn_T,1000,0);', go(10, 'XIC(Dn_T.DN)', 20), S(20) + 'TON(Up_T,1000,0);', S(20) + 'XIC(Up_T.DN)ADD(Done_Count,1,Done_Count)MOV(30,Step);', go(30, 'LES(Done_Count,Cycles)', 10), go(30, 'GEQ(Done_Count,Cycles)', 0), S(10) + 'OTE(Press_Down);', S(20) + 'OTE(Press_Up);'].join('\n'),
    tests: [['Second cycle', 'tap Start_PB;wait 2600;expect Press_Down=1;expect Done_Count=1'], ['Three then stop', 'tap Start_PB;wait 7000;expect Done_Count=3;expect Step=0'], ['Five', 'set Cycles=5;tap Start_PB;wait 11000;expect Done_Count=5']] });

  A({ title: 'Parallel actions in one step', diff: 7,
    brief: 'Step 20 runs Heater and Stirrer together. Leave step 20 only when BOTH Temp_OK is on AND the stirring time (Stir_T, 4 s) is done. Step 10 (Fill until Full_LS) before, step 30 (Drain until Empty_LS) after.',
    concept: 'Simultaneous actions converge with an AND transition.',
    hints: ['EQU(Step,20)TON(Stir_T,4000,0).', 'EQU(Step,20)XIC(Temp_OK)XIC(Stir_T.DN)MOV(30,Step).', 'Both outputs on in step 20.'],
    io: [['Start_PB', 'pbNO', 'Start'], ['Full_LS', 'sens', 'Full'], ['Empty_LS', 'sens', 'Empty', { init: 1 }], ['Temp_OK', 'sens', 'At temperature'], ['Fill_Valve', 'valve', 'Fill'], ['Heater', 'valve', 'Heater'], ['Stirrer', 'motor', 'Stirrer'], ['Drain_Valve', 'valve', 'Drain']],
    tags: [stepTag, ['Stir_T', 'TIMER', 'Stir time']],
    solution: [go(0, 'XIC(Start_PB)', 10), go(10, 'XIC(Full_LS)', 20), S(20) + 'TON(Stir_T,4000,0);', go(20, 'XIC(Temp_OK)XIC(Stir_T.DN)', 30), go(30, 'XIC(Empty_LS)', 0), S(10) + 'OTE(Fill_Valve);', S(20) + '[OTE(Heater),OTE(Stirrer)];', S(30) + 'OTE(Drain_Valve);'].join('\n'),
    tests: [['Both run', 'off Empty_LS;tap Start_PB;on Full_LS;wait 500;expect Heater=1;expect Stirrer=1'], ['Time done, not hot', 'off Empty_LS;tap Start_PB;on Full_LS;wait 5000;expect Step=20'], ['Hot, time not done', 'off Empty_LS;tap Start_PB;on Full_LS;on Temp_OK;wait 2000;expect Step=20'], ['Both done', 'off Empty_LS;tap Start_PB;on Full_LS;on Temp_OK;wait 4300;expect Drain_Valve=1']] });

  A({ title: 'Skip a step by recipe', diff: 7,
    brief: 'Wash sequence: 10 Wash 3 s, 20 Rinse 3 s, 30 Dry 3 s, then 0. If Recipe = 2 (quick), skip Rinse: go from 10 straight to 30.',
    concept: 'Conditional jumps in a sequencer.',
    hints: ['EQU(Step,10)XIC(Wash_T.DN)EQU(Recipe,2)MOV(30,Step).', 'EQU(Step,10)XIC(Wash_T.DN)NEQ(Recipe,2)MOV(20,Step).', 'Timers per step.'],
    io: [['Start_PB', 'pbNO', 'Start'], ['Recipe', 'num', 'Recipe (2 = quick)', { init: 1 }], ['Wash', 'valve', 'Wash'], ['Rinse', 'valve', 'Rinse'], ['Dry', 'motor', 'Dryer']],
    tags: [stepTag, ['Wash_T', 'TIMER', 'Wash'], ['Rinse_T', 'TIMER', 'Rinse'], ['Dry_T', 'TIMER', 'Dry']],
    solution: [go(0, 'XIC(Start_PB)', 10), S(10) + 'TON(Wash_T,3000,0);', go(10, 'XIC(Wash_T.DN)NEQ(Recipe,2)', 20), go(10, 'XIC(Wash_T.DN)EQU(Recipe,2)', 30), S(20) + 'TON(Rinse_T,3000,0);', go(20, 'XIC(Rinse_T.DN)', 30), S(30) + 'TON(Dry_T,3000,0);', go(30, 'XIC(Dry_T.DN)', 0), S(10) + 'OTE(Wash);', S(20) + 'OTE(Rinse);', S(30) + 'OTE(Dry);'].join('\n'),
    tests: [['Normal rinse', 'tap Start_PB;wait 4000;expect Rinse=1'], ['Quick skips rinse', 'set Recipe=2;tap Start_PB;wait 4000;expect Rinse=0;expect Dry=1'], ['Quick finishes early', 'set Recipe=2;tap Start_PB;wait 6500;expect Step=0']] });

  A({ title: 'Homing before start', diff: 7,
    brief: 'A slide must be at home (Home_LS) before cycling. Start_PB: if Home_LS is on go to 20 (Work: Slide_Fwd until Fwd_LS, then 30 Slide_Rev until Home_LS, then 0). If not home, go to 10 first (Slide_Rev until Home_LS, then 20).',
    concept: 'Homing sequences guarantee a known starting position.',
    hints: ['Two transitions from 0: one with XIC(Home_LS), one with XIO(Home_LS).', 'Slide_Rev in steps 10 and 30.', 'Slide_Fwd in step 20.'],
    io: [['Start_PB', 'pbNO', 'Start'], ['Home_LS', 'sens', 'Home'], ['Fwd_LS', 'sens', 'Forward end'], ['Slide_Fwd', 'motor', 'Slide forward'], ['Slide_Rev', 'motor', 'Slide reverse']],
    tags: [stepTag],
    solution: [go(0, 'XIC(Start_PB)XIC(Home_LS)', 20), go(0, 'XIC(Start_PB)XIO(Home_LS)', 10), go(10, 'XIC(Home_LS)', 20), go(20, 'XIC(Fwd_LS)', 30), go(30, 'XIC(Home_LS)', 0), '[EQU(Step,10),EQU(Step,30)]OTE(Slide_Rev);', S(20) + 'OTE(Slide_Fwd);'].join('\n'),
    tests: [['Not home: homes first', 'tap Start_PB;wait 100;expect Slide_Rev=1;expect Slide_Fwd=0'], ['Then works', 'tap Start_PB;wait 100;on Home_LS;wait 100;expect Slide_Fwd=1'], ['From home', 'on Home_LS;tap Start_PB;wait 100;expect Slide_Fwd=1'], ['Return', 'on Home_LS;tap Start_PB;wait 100;off Home_LS;on Fwd_LS;wait 100;expect Slide_Rev=1;off Fwd_LS;on Home_LS;wait 100;expect Step=0']] });

  A({ title: 'Automatic batches', diff: 8,
    brief: 'Auto_SS on runs batches back-to-back: 10 Fill until Full_LS, 20 Mix 3 s, 30 Empty until Empty_LS (on), then count the batch (Batch_Count +1) and if Batch_Count < Batch_Target start again at 10, else go to 0 and light All_Done. Turning Auto_SS off stops at the end of the current batch. Reset_PB clears the count.',
    concept: 'A sequence that loops, counts and has a soft-stop.',
    hints: ['Decision step 40 after emptying.', 'EQU(Step,40)LES(Batch_Count,Batch_Target)XIC(Auto_SS)MOV(10,Step).', 'Otherwise MOV(0,Step); All_Done = GEQ(Batch_Count,Batch_Target).'],
    io: [['Auto_SS', 'sw', 'Auto'], ['Reset_PB', 'pbNO', 'Reset count'], ['Full_LS', 'sens', 'Full'], ['Empty_LS', 'sens', 'Empty', { init: 1 }], ['Batch_Target', 'num', 'Batches', { init: 2 }], ['Fill_Valve', 'valve', 'Fill'], ['Mixer', 'motor', 'Mixer'], ['Empty_Valve', 'valve', 'Empty'], ['Batch_Count', 'disp', 'Batches done'], ['All_Done', 'lamp', 'All done', { color: 'green' }]],
    tags: [stepTag, ['Mix_T', 'TIMER', 'Mix']],
    solution: [go(0, 'XIC(Auto_SS)LES(Batch_Count,Batch_Target)', 10), go(10, 'XIC(Full_LS)', 20), S(20) + 'TON(Mix_T,3000,0);', go(20, 'XIC(Mix_T.DN)', 30), S(30) + 'XIC(Empty_LS)ADD(Batch_Count,1,Batch_Count)MOV(40,Step);', go(40, 'LES(Batch_Count,Batch_Target)XIC(Auto_SS)', 10), S(40) + '[GEQ(Batch_Count,Batch_Target),XIO(Auto_SS)]MOV(0,Step);', 'XIC(Reset_PB)CLR(Batch_Count);', 'GEQ(Batch_Count,Batch_Target)OTE(All_Done);', S(10) + 'OTE(Fill_Valve);', S(20) + 'OTE(Mixer);', S(30) + 'OTE(Empty_Valve);'].join('\n'),
    tests: [['First fill', 'off Empty_LS;on Auto_SS;wait 100;expect Fill_Valve=1'], ['Second batch starts', 'off Empty_LS;on Auto_SS;on Full_LS;wait 3300;off Full_LS;on Empty_LS;wait 50;off Empty_LS;wait 100;expect Batch_Count=1;expect Fill_Valve=1'], ['All done', 'off Empty_LS;on Auto_SS;on Full_LS;wait 3300;off Full_LS;on Empty_LS;wait 50;off Empty_LS;on Full_LS;wait 3300;off Full_LS;on Empty_LS;wait 100;expect Batch_Count=2;expect All_Done=1;expect Step=0']] });

  A({ title: 'Watchdog on every step', diff: 8,
    brief: 'One common Step_Timer measures time in the current step. Detect a step change by comparing Step with Last_Step: when different, RES the timer and copy Step into Last_Step. If any active step (not 0, not 99) lasts more than 5 s, go to 99 (Seq_Fault). Sequence: Start_PB -> 10 Lift until Up_LS -> 20 Lower until Down_LS -> 0. Reset_PB from 99 -> 0.',
    concept: 'A generic step watchdog instead of one timer per step.',
    hints: ['NEQ(Step,Last_Step)[RES(Step_Timer),MOV(Step,Last_Step)].', 'NEQ(Step,0)NEQ(Step,99)TON(Step_Timer,5000,0).', 'XIC(Step_Timer.DN)MOV(99,Step).'],
    io: [['Start_PB', 'pbNO', 'Start'], ['Reset_PB', 'pbNO', 'Reset'], ['Up_LS', 'sens', 'Up'], ['Down_LS', 'sens', 'Down', { init: 1 }], ['Lift', 'motor', 'Lift up'], ['Lower', 'motor', 'Lift down'], ['Seq_Fault', 'lamp', 'Sequence fault', { color: 'red' }]],
    tags: [stepTag, ['Last_Step', 'DINT', 'Previous step'], ['Step_Timer', 'TIMER', 'Time in step']],
    solution: [go(0, 'XIC(Start_PB)', 10), go(10, 'XIC(Up_LS)', 20), go(20, 'XIC(Down_LS)', 0), go(99, 'XIC(Reset_PB)', 0), 'NEQ(Step,Last_Step)[RES(Step_Timer),MOV(Step,Last_Step)];', 'NEQ(Step,0)NEQ(Step,99)TON(Step_Timer,5000,0);', 'XIC(Step_Timer.DN)MOV(99,Step);', S(10) + 'OTE(Lift);', S(20) + 'OTE(Lower);', S(99) + 'OTE(Seq_Fault);'].join('\n'),
    tests: [['Normal', 'tap Start_PB;off Down_LS;wait 3000;on Up_LS;wait 3000;off Up_LS;on Down_LS;wait 100;expect Step=0'], ['Step 20 timeout uses fresh timer', 'tap Start_PB;off Down_LS;wait 4000;on Up_LS;wait 4000;expect Step=20;wait 1300;expect Seq_Fault=1'], ['Reset', 'tap Start_PB;wait 5300;expect Seq_Fault=1;tap Reset_PB;wait 100;expect Step=0']] });

  A({ title: 'Dual-head filler', diff: 8,
    brief: 'Two filling heads alternate. Step 10: index conveyor (Index) 1 s. Step 20: if Fill_Next_A is off fill head A (Head_A) 2 s, else head B (Head_B) 2 s (steps 30/40). After each fill, toggle Fill_Next_A and go back to 10. Runs while Auto_SS is on; off goes to 0 from step 10.',
    concept: 'Alternation inside a sequence.',
    hints: ['Decision step 20: XIO(Fill_Next_A) -> 30, XIC(Fill_Next_A) -> 40.', 'In step 30 end: [MOV(10,Step),OTL(Fill_Next_A)]; step 40 end: [MOV(10,Step),OTU(Fill_Next_A)].', 'Index timer in step 10, transitions only when Auto_SS still on.'],
    io: [['Auto_SS', 'sw', 'Auto'], ['Index', 'motor', 'Index conveyor'], ['Head_A', 'valve', 'Fill head A'], ['Head_B', 'valve', 'Fill head B']],
    tags: [stepTag, ['Fill_Next_A', 'BOOL', 'Next fill is B'], ['Idx_T', 'TIMER', 'Index time'], ['FA_T', 'TIMER', 'Fill A'], ['FB_T', 'TIMER', 'Fill B']],
    solution: [go(0, 'XIC(Auto_SS)', 10), S(10) + 'TON(Idx_T,1000,0);', go(10, 'XIC(Idx_T.DN)', 20), go(10, 'XIO(Auto_SS)', 0), go(20, 'XIO(Fill_Next_A)', 30), go(20, 'XIC(Fill_Next_A)', 40), S(30) + 'TON(FA_T,2000,0);', S(40) + 'TON(FB_T,2000,0);', S(30) + 'XIC(FA_T.DN)[MOV(10,Step),OTL(Fill_Next_A)];', S(40) + 'XIC(FB_T.DN)[MOV(10,Step),OTU(Fill_Next_A)];', S(10) + 'OTE(Index);', S(30) + 'OTE(Head_A);', S(40) + 'OTE(Head_B);'].join('\n'),
    tests: [['Index', 'on Auto_SS;wait 500;expect Index=1'], ['Head A first', 'on Auto_SS;wait 2000;expect Head_A=1'], ['Head B second', 'on Auto_SS;wait 5200;expect Head_B=1;expect Head_A=0'], ['A again', 'on Auto_SS;wait 8400;expect Head_A=1']] });

  A({ title: 'Three ingredients with tolerance', diff: 8,
    brief: 'Start_PB: dose 3 ingredients into a scale (Scale_kg, HMI). Step 10 Valve_1 until Scale_kg >= Target_1. Step 20 Valve_2 until Scale_kg >= Target_1 + Target_2 (compute Cum_2 with ADD). Step 30 Valve_3 until >= Cum_2 + Target_3 (Cum_3). Step 40 check: if Scale_kg is within Cum_3 ± 2 -> 50 (Accept lamp, wait for Ack_PB -> 0); else 99 (Reject lamp, Ack_PB -> 0).',
    concept: 'Cumulative targets and an end-of-batch quality check.',
    hints: ['ADD(Target_1,Target_2,Cum_2)ADD(Cum_2,Target_3,Cum_3) every scan; SUB/ADD for Cum_3 - 2 and Cum_3 + 2.', 'EQU(Step,40)LIM(Lo_Tol,Scale_kg,Hi_Tol)MOV(50,Step).', 'EQU(Step,40)with the opposite -> 99.'],
    io: [['Start_PB', 'pbNO', 'Start'], ['Ack_PB', 'pbNO', 'Acknowledge'], ['Scale_kg', 'num', 'Scale kg'], ['Target_1', 'num', 'Ingredient 1 kg', { init: 10 }], ['Target_2', 'num', 'Ingredient 2 kg', { init: 20 }], ['Target_3', 'num', 'Ingredient 3 kg', { init: 5 }], ['Valve_1', 'valve', 'Valve 1'], ['Valve_2', 'valve', 'Valve 2'], ['Valve_3', 'valve', 'Valve 3'], ['Accept', 'lamp', 'Accept', { color: 'green' }], ['Reject', 'lamp', 'Reject', { color: 'red' }]],
    tags: [stepTag, ['Cum_2', 'DINT', 'Target after 2'], ['Cum_3', 'DINT', 'Target after 3'], ['Lo_Tol', 'DINT', 'Low tolerance'], ['Hi_Tol', 'DINT', 'High tolerance']],
    solution: ['ADD(Target_1,Target_2,Cum_2)ADD(Cum_2,Target_3,Cum_3)SUB(Cum_3,2,Lo_Tol)ADD(Cum_3,2,Hi_Tol);', go(0, 'XIC(Start_PB)', 10), go(10, 'GEQ(Scale_kg,Target_1)', 20), go(20, 'GEQ(Scale_kg,Cum_2)', 30), go(30, 'GEQ(Scale_kg,Cum_3)', 40), go(40, 'LIM(Lo_Tol,Scale_kg,Hi_Tol)', 50), S(40) + 'XIO(Accept)LES(Scale_kg,Lo_Tol)MOV(99,Step);', S(40) + 'GRT(Scale_kg,Hi_Tol)MOV(99,Step);', S(50) + 'XIC(Ack_PB)MOV(0,Step);', S(99) + 'XIC(Ack_PB)MOV(0,Step);', S(10) + 'OTE(Valve_1);', S(20) + 'OTE(Valve_2);', S(30) + 'OTE(Valve_3);', S(50) + 'OTE(Accept);', S(99) + 'OTE(Reject);'].join('\n'),
    tests: [['Valve 1', 'tap Start_PB;wait 100;expect Valve_1=1'], ['Valve 2', 'tap Start_PB;set Scale_kg=10;wait 100;expect Valve_2=1'], ['Valve 3', 'tap Start_PB;set Scale_kg=10;wait 100;set Scale_kg=30;wait 100;expect Valve_3=1'], ['Accept', 'tap Start_PB;set Scale_kg=10;wait 100;set Scale_kg=30;wait 100;set Scale_kg=36;wait 100;expect Accept=1'], ['Reject overshoot', 'tap Start_PB;set Scale_kg=10;wait 100;set Scale_kg=30;wait 100;set Scale_kg=40;wait 100;expect Reject=1;tap Ack_PB;wait 100;expect Step=0']] });

  A({ title: 'Two-floor elevator', diff: 8,
    brief: 'States: 10 At floor 1 (door may open), 20 Moving up (Hoist_Up until Floor2_LS), 30 At floor 2, 40 Moving down (Hoist_Down until Floor1_LS). Call_2 (button at floor 2 or in car) from 10 -> 20. Call_1 from 30 -> 40. On arrival (10 or 30), Door_Open is on for 3 s (Door_T). Calls are ignored while the door is open. Start in step 10.',
    concept: 'A state machine with arrival actions.',
    hints: ['Initialize Step to 10: tag initial value 10.', 'EQU(Step,10)TON(Door1_T,3000,0); Door open while not done.', 'Transitions from 10 only when Door1_T.DN.'],
    io: [['Call_1', 'pbNO', 'Call floor 1'], ['Call_2', 'pbNO', 'Call floor 2'], ['Floor1_LS', 'sens', 'At floor 1', { init: 1 }], ['Floor2_LS', 'sens', 'At floor 2'], ['Hoist_Up', 'motor', 'Hoist up'], ['Hoist_Down', 'motor', 'Hoist down'], ['Door_Open', 'valve', 'Door operator']],
    tags: [['Step', 'DINT', 'Elevator state', 10], ['Door1_T', 'TIMER', 'Door at 1'], ['Door2_T', 'TIMER', 'Door at 2']],
    solution: [S(10) + 'TON(Door1_T,3000,0);', S(30) + 'TON(Door2_T,3000,0);', go(10, 'XIC(Door1_T.DN)XIC(Call_2)', 20), go(20, 'XIC(Floor2_LS)', 30), go(30, 'XIC(Door2_T.DN)XIC(Call_1)', 40), go(40, 'XIC(Floor1_LS)', 10), S(20) + 'OTE(Hoist_Up);', S(40) + 'OTE(Hoist_Down);', '[EQU(Step,10)XIO(Door1_T.DN),EQU(Step,30)XIO(Door2_T.DN)]OTE(Door_Open);'].join('\n'),
    tests: [['Door open at start', 'wait 1000;expect Door_Open=1'], ['Call ignored while door open', 'wait 500;tap Call_2;wait 3000;expect Step=10'], ['Go up', 'wait 3200;tap Call_2;wait 100;expect Hoist_Up=1'], ['Arrive floor 2', 'wait 3200;tap Call_2;off Floor1_LS;on Floor2_LS;wait 100;expect Hoist_Up=0;expect Door_Open=1'], ['Back down', 'wait 3200;tap Call_2;off Floor1_LS;on Floor2_LS;wait 3300;tap Call_1;wait 100;expect Hoist_Down=1']] });

  A({ title: 'Stop at end of cycle', diff: 7,
    brief: 'Cycle: 10 Clamp 1 s, 20 Weld 2 s, 30 Unclamp 1 s, repeat while Run_SS is on. Turning Run_SS off finishes the current cycle and stops at 0. Cycle_Stop_Lamp flashes... keep simple: Stopping_Lamp is on while Run_SS is off but the step is not yet 0.',
    concept: 'End-of-cycle stop is the normal "soft" stop on automatic machines.',
    hints: ['From 30: XIC(Run_SS) -> 10, XIO(Run_SS) -> 0.', 'From 0: XIC(Run_SS) -> 10.', 'XIO(Run_SS)NEQ(Step,0)OTE(Stopping_Lamp).'],
    io: [['Run_SS', 'sw', 'Run'], ['Clamp', 'valve', 'Clamp'], ['Weld', 'valve', 'Weld'], ['Stopping_Lamp', 'lamp', 'Stopping', { color: 'amber' }]],
    tags: [stepTag, ['C_T', 'TIMER', 'Clamp'], ['W_T', 'TIMER', 'Weld'], ['U_T', 'TIMER', 'Unclamp']],
    solution: [go(0, 'XIC(Run_SS)', 10), S(10) + 'TON(C_T,1000,0);', go(10, 'XIC(C_T.DN)', 20), S(20) + 'TON(W_T,2000,0);', go(20, 'XIC(W_T.DN)', 30), S(30) + 'TON(U_T,1000,0);', go(30, 'XIC(U_T.DN)XIC(Run_SS)', 10), go(30, 'XIC(U_T.DN)XIO(Run_SS)', 0), '[EQU(Step,10),EQU(Step,20)]OTE(Clamp);', S(20) + 'OTE(Weld);', 'XIO(Run_SS)NEQ(Step,0)OTE(Stopping_Lamp);'].join('\n'),
    tests: [['Weld', 'on Run_SS;wait 2000;expect Weld=1;expect Clamp=1'], ['Repeats', 'on Run_SS;wait 4600;expect Clamp=1;expect Step=10'], ['Finishes cycle', 'on Run_SS;wait 2000;off Run_SS;wait 100;expect Weld=1;expect Stopping_Lamp=1;wait 2500;expect Step=0;expect Stopping_Lamp=0']] });

  A({ title: 'Recipe-driven step times', diff: 8,
    brief: 'Heat-treat: 10 Heat, 20 Soak, 30 Quench, then 0. Step times come from the HMI in seconds (Heat_s, Soak_s, Quench_s). Load each timer preset by MUL x1000 into the timer .PRE. One generic timer Step_T is fine: load its preset when entering each step.',
    concept: 'Data-driven sequences: one timer, preset loaded per step.',
    hints: ['Use a step-change detector (NEQ Step, Last_Step) to RES the timer and load .PRE.', 'EQU(Step,10)MUL(Heat_s,1000,Step_T.PRE) etc. every scan is also OK.', 'NEQ(Step,0)TON(Step_T,0,0) and transitions on Step_T.DN.'],
    io: [['Start_PB', 'pbNO', 'Start'], ['Heat_s', 'num', 'Heat s', { init: 3 }], ['Soak_s', 'num', 'Soak s', { init: 2 }], ['Quench_s', 'num', 'Quench s', { init: 1 }], ['Furnace', 'valve', 'Furnace'], ['Soak_Lamp', 'lamp', 'Soaking', { color: 'amber' }], ['Quench_Valve', 'valve', 'Quench']],
    tags: [stepTag, ['Last_Step', 'DINT', 'Previous step'], ['Step_T', 'TIMER', 'Step timer']],
    solution: [go(0, 'XIC(Start_PB)', 10), 'NEQ(Step,Last_Step)[RES(Step_T),MOV(Step,Last_Step)];', S(10) + 'MUL(Heat_s,1000,Step_T.PRE);', S(20) + 'MUL(Soak_s,1000,Step_T.PRE);', S(30) + 'MUL(Quench_s,1000,Step_T.PRE);', 'NEQ(Step,0)TON(Step_T,0,0);', go(30, 'XIC(Step_T.DN)', 0), go(20, 'XIC(Step_T.DN)', 30), go(10, 'XIC(Step_T.DN)', 20), '[EQU(Step,10),EQU(Step,20)]OTE(Furnace);', S(20) + 'OTE(Soak_Lamp);', S(30) + 'OTE(Quench_Valve);'].join('\n'),
    tests: [['Heat', 'tap Start_PB;wait 2500;expect Step=10'], ['Soak', 'tap Start_PB;wait 4000;expect Soak_Lamp=1'], ['Quench', 'tap Start_PB;wait 5700;expect Quench_Valve=1'], ['Done', 'tap Start_PB;wait 6600;expect Step=0'], ['Longer heat', 'set Heat_s=5;tap Start_PB;wait 4000;expect Step=10']] });

  A({ title: 'Level 11 project: automatic car wash', diff: 9,
    brief: 'Car_In_PE detects a car; Start_PB (with car present) begins: 10 Pre-soak (Soap_Valve) 3 s; 20 Brushes (Brush_Motor + Water_Valve) 4 s; 30 Rinse (Water_Valve) 3 s; 40 Dry (Dryer) 3 s; 50 Exit: Exit_Light (green) until Car_In_PE clears, then 0. Stop_PB (N.C.) or Car_In_PE lost during steps 10-40 goes to 99 (fault: Fault_Lamp, all off) until Reset_PB. Entrance_Light (green) shows ready (step 0 and no car).',
    concept: 'A complete state machine with normal flow, exit handshake and fault state.',
    hints: ['Fault transition: LIM(10,Step,40)XIO(Car_In_PE)MOV(99,Step) and XIO(Stop_PB)NEQ(Step,0)MOV(99,Step).', 'One timer per timed step.', 'Water_Valve in steps 20 and 30.'],
    io: [['Start_PB', 'pbNO', 'Start'], ['Stop_PB', 'pbNC', 'Stop'], ['Reset_PB', 'pbNO', 'Reset'], ['Car_In_PE', 'sens', 'Car in bay'], ['Soap_Valve', 'valve', 'Soap'], ['Brush_Motor', 'motor', 'Brushes'], ['Water_Valve', 'valve', 'Water'], ['Dryer', 'motor', 'Dryer'], ['Exit_Light', 'lamp', 'Exit', { color: 'green' }], ['Entrance_Light', 'lamp', 'Enter', { color: 'green' }], ['Fault_Lamp', 'lamp', 'Fault', { color: 'red' }]],
    tags: [stepTag, ['T10', 'TIMER', 'Soak'], ['T20', 'TIMER', 'Brush'], ['T30', 'TIMER', 'Rinse'], ['T40', 'TIMER', 'Dry']],
    solution: [go(0, 'XIC(Start_PB)XIC(Car_In_PE)', 10), S(10) + 'TON(T10,3000,0);', go(10, 'XIC(T10.DN)', 20), S(20) + 'TON(T20,4000,0);', go(20, 'XIC(T20.DN)', 30), S(30) + 'TON(T30,3000,0);', go(30, 'XIC(T30.DN)', 40), S(40) + 'TON(T40,3000,0);', go(40, 'XIC(T40.DN)', 50), go(50, 'XIO(Car_In_PE)', 0), 'LIM(10,Step,40)XIO(Car_In_PE)MOV(99,Step);', 'XIO(Stop_PB)NEQ(Step,0)MOV(99,Step);', go(99, 'XIC(Reset_PB)', 0), S(10) + 'OTE(Soap_Valve);', S(20) + 'OTE(Brush_Motor);', '[EQU(Step,20),EQU(Step,30)]OTE(Water_Valve);', S(40) + 'OTE(Dryer);', S(50) + 'OTE(Exit_Light);', S(0) + 'XIO(Car_In_PE)OTE(Entrance_Light);', S(99) + 'OTE(Fault_Lamp);'].join('\n'),
    tests: [['Ready', 'wait 100;expect Entrance_Light=1'], ['Needs car', 'tap Start_PB;wait 100;expect Soap_Valve=0'], ['Brushes', 'on Car_In_PE;tap Start_PB;wait 4000;expect Brush_Motor=1;expect Water_Valve=1'], ['Exit', 'on Car_In_PE;tap Start_PB;wait 13300;expect Exit_Light=1;off Car_In_PE;wait 100;expect Step=0'], ['Car leaves early', 'on Car_In_PE;tap Start_PB;wait 2000;off Car_In_PE;wait 100;expect Fault_Lamp=1;expect Soap_Valve=0'], ['Stop and reset', 'on Car_In_PE;tap Start_PB;wait 2000;tap Stop_PB;wait 100;expect Step=99;tap Reset_PB;wait 100;expect Step=0']] });

  A({ title: 'Conveyor tracking with steps', diff: 8,
    brief: 'A paint conveyor: when a part reaches Part_PE (step 0 -> 10, conveyor keeps running), wait 2 s of travel (Travel_T) to reach the spray gun: step 20 sprays (Spray_Gun) for 1.5 s, step 30 waits for Exit_PE then 0. The Conveyor runs in every step while Line_SS is on. If Line_SS turns off, timers must pause (use RTO for travel and spray, RES on step exit).',
    concept: 'Position tracking by time, paused when the conveyor stops.',
    hints: ['EQU(Step,10)XIC(Line_SS)RTO(Travel_T,2000,0).', 'Transition with [MOV(20,Step),RES(Travel_T)].', 'Spray only while Line_SS on: EQU(Step,20)XIC(Line_SS)OTE(Spray_Gun).'],
    io: [['Line_SS', 'sw', 'Line run'], ['Part_PE', 'sens', 'Part at infeed'], ['Exit_PE', 'sens', 'Part at exit'], ['Conveyor', 'motor', 'Conveyor'], ['Spray_Gun', 'valve', 'Spray gun']],
    tags: [stepTag, ['Travel_T', 'TIMER', 'Travel (RTO)'], ['Spray_T', 'TIMER', 'Spray (RTO)']],
    solution: [go(0, 'XIC(Part_PE)', 10), S(10) + 'XIC(Line_SS)RTO(Travel_T,2000,0);', S(10) + 'XIC(Travel_T.DN)[MOV(20,Step),RES(Travel_T)];', S(20) + 'XIC(Line_SS)RTO(Spray_T,1500,0);', S(20) + 'XIC(Spray_T.DN)[MOV(30,Step),RES(Spray_T)];', go(30, 'XIC(Exit_PE)', 0), 'XIC(Line_SS)OTE(Conveyor);', S(20) + 'XIC(Line_SS)OTE(Spray_Gun);'].join('\n'),
    tests: [['Spray after travel', 'on Line_SS;tap Part_PE;wait 2300;expect Spray_Gun=1'], ['Pause holds position', 'on Line_SS;tap Part_PE;wait 1000;off Line_SS;wait 3000;on Line_SS;wait 500;expect Spray_Gun=0;wait 600;expect Spray_Gun=1'], ['Finish', 'on Line_SS;tap Part_PE;wait 4000;expect Step=30;tap Exit_PE;wait 100;expect Step=0']] });
})(typeof window !== 'undefined' ? window : globalThis);
