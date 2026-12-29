/* Troubleshooting mode.
   kind 'diagnose': a working program on a machine with a hidden field fault. Find it with the I/O module LEDs,
                    the tag monitor, forces and trends, then report the cause. (tests = symptom checks used by the self-check.)
   kind 'fix':      the program has a bug. Find it and fix it; the grader runs tests as usual. */
(function (G) {
  const R = G.LLREG.ts;
  const A = R.add;
  const L = (...r) => r.join('\n');
  const Q = (q, options, answer, explain) => ({ q, options, answer, explain });
  const SEAL = L('[XIC(Start_PB),XIC(Motor)]XIC(Stop_PB)OTE(Motor);', 'XIC(Motor)OTE(Run_Lamp);');
  const SEAL_IO = [['Start_PB', 'pbNO', 'Start'], ['Stop_PB', 'pbNC', 'Stop'], ['Motor', 'motor', 'Pump motor'], ['Run_Lamp', 'lamp', 'Running', { color: 'green' }]];

  // ===================================================================
  R.level(1, 'Input Faults', 'Read the input module LEDs. If the LED does not follow the field device, the problem is in the field - not in the program.');
  A({ kind: 'diagnose', title: 'Start button does nothing', diff: 1,
    brief: 'Work order: "Pump will not start. Pressing START does nothing. It worked yesterday." The program has not been changed. Go online, operate the panel, and watch the I/O Modules tab and the rung.',
    concept: 'First check: does the input LED light when the device operates? No LED = field problem.',
    hints: ['Open the I/O Modules tab, then press Start_PB.', 'Point Local:1:I.Data.0 (Start_PB) - does its LED light?', 'The rung is fine: the PLC simply never sees the button.'],
    io: SEAL_IO, starter: SEAL, faults: [{ type: 'in_off', tag: 'Start_PB' }],
    question: Q('What is wrong?', ['The motor overload has tripped', 'Start_PB circuit is open (failed contact or broken wire) - its input LED never lights', 'The seal-in rung is programmed wrongly', 'The output module point for Motor has failed'], 1, 'Pressing Start never turns on the input LED for Local:1:I.Data.0, so no signal reaches the module. The rung logic is irrelevant until the input works. Next step on the real machine: meter the button contact and the wire to terminal 0.'),
    tests: [['Start runs the pump', 'tap Start_PB;wait 500;expect D.Motor=1']] });

  A({ kind: 'diagnose', title: 'Pump will not start - nobody pressing Stop', diff: 2,
    brief: 'Work order: "Pump will not start, and the RUN lamp never comes on." Operators swear nobody is touching the STOP button. Investigate.',
    concept: 'A normally-closed stop is fail-safe: a broken wire looks exactly like Stop being pressed.',
    hints: ['A normally-closed Stop_PB should have its LED ON while nobody presses it.', 'Look at Local:1:I.Data.1 before pressing anything.', 'XIC(Stop_PB) is false - the rung cannot be true.'],
    io: SEAL_IO, starter: SEAL, faults: [{ type: 'in_off', tag: 'Stop_PB' }],
    question: Q('What is wrong?', ['The Start button contact is worn out', 'The Stop circuit is open (broken wire or failed NC contact) - its LED is off although Stop is not pressed', 'The program uses XIC instead of XIO for the stop button', 'The pump contactor coil is burnt out'], 1, 'A healthy NC stop circuit keeps its input on. Here the Stop_PB LED is off even at rest, so the PLC sees a permanent stop. This is why stops are wired NC: a broken wire stops the machine instead of making it impossible to stop.'),
    tests: [['Start runs the pump', 'tap Start_PB;wait 500;expect D.Motor=1']] });

  A({ kind: 'diagnose', title: 'High level horn will not stop', diff: 2,
    brief: 'Work order: "High level alarm horn sounds non-stop, but the tank is nearly empty." The level switch (High_Level_LS) is shown in the I/O Simulator in its real (low) position.',
    concept: 'If an input LED is ON while the field device is OFF, the input circuit is shorted or the device has failed on.',
    hints: ['The field device (I/O Simulator) shows the switch OFF.', 'What does the input LED say?', 'Compare the Alarm_Horn output LED too - the PLC is turning it on.'],
    io: [['High_Level_LS', 'sens', 'High level switch'], ['Alarm_Horn', 'horn', 'Alarm horn'], ['High_Lamp', 'lamp', 'High level', { color: 'red' }]],
    starter: L('XIC(High_Level_LS)OTE(Alarm_Horn);', 'XIC(High_Level_LS)OTE(High_Lamp);'), faults: [{ type: 'in_on', tag: 'High_Level_LS' }],
    question: Q('What is wrong?', ['The horn output is stuck on (welded relay)', 'The high level switch has failed closed or its wiring is shorted - the input LED is on with the tank low', 'The program uses XIO instead of XIC', 'The tank really is full'], 1, 'The output LED and the Alarm_Horn tag are on, so the PLC is commanding the horn because it sees High_Level_LS = 1. The input LED is on while the switch is not made - a shorted cable or a failed (stuck) switch.'),
    tests: [['Horn quiet with the tank low', 'wait 500;expect D.Alarm_Horn=0']] });

  A({ kind: 'diagnose', title: 'Hoist goes the wrong way', diff: 3,
    brief: 'Work order: "After the pendant cable was replaced, pressing UP lowers the hook and DOWN raises it." Nothing else was touched.',
    concept: 'Swapped input wires show up as the "wrong" LED lighting. Swapped motor phases would show the right LED and right output, but wrong motion.',
    hints: ['Press Up_PB and watch which input LED lights.', 'Is it terminal 0 (Up_PB) or terminal 1 (Down_PB)?', 'The outputs follow the program correctly from what the inputs say.'],
    io: [['Up_PB', 'pbNO', 'Up'], ['Down_PB', 'pbNO', 'Down'], ['Hoist_Up', 'motor', 'Hoist up'], ['Hoist_Down', 'motor', 'Hoist down']],
    starter: L('XIC(Up_PB)XIO(Down_PB)OTE(Hoist_Up);', 'XIC(Down_PB)XIO(Up_PB)OTE(Hoist_Down);'), faults: [{ type: 'in_swap', tag: 'Up_PB', with: 'Down_PB' }],
    question: Q('What is wrong?', ['The hoist motor phases are swapped', 'The Up and Down pendant wires are swapped at the input module', 'The program has the outputs reversed', 'The up/down interlock is missing'], 1, 'Pressing Up lights the LED for terminal 1 (Down_PB). The PLC correctly runs Hoist_Down for what it sees. If the motor phases were swapped, Up_PB and Hoist_Up would turn on normally and only the motion would be wrong.'),
    tests: [['Up raises', 'press Up_PB;wait 200;expect D.Hoist_Up=1']] });

  A({ kind: 'diagnose', title: 'Guard switch replaced last night', diff: 3,
    brief: 'Work order: "Since the guard switch was replaced, the machine runs with the guard OPEN and will not run with it closed." The program has not changed. (Guard_Closed should be ON when the guard is closed.)',
    concept: 'A replacement part with the wrong contact type (NC instead of NO) inverts the signal.',
    hints: ['Toggle Guard_Closed in the I/O Simulator and watch its LED.', 'Is the LED on when the guard is open?', 'A broken wire would keep the LED off all the time.'],
    io: [['Guard_Closed', 'sens', 'Guard closed'], ['Run_SS', 'sw', 'Run'], ['Machine', 'motor', 'Machine'], ['Guard_Lamp', 'lamp', 'Guard open', { color: 'amber' }]],
    starter: L('XIC(Run_SS)XIC(Guard_Closed)OTE(Machine);', 'XIO(Guard_Closed)OTE(Guard_Lamp);'), faults: [{ type: 'in_invert', tag: 'Guard_Closed' }],
    question: Q('What is wrong?', ['The new guard switch is the wrong contact type (NC instead of NO) - its LED is on when the guard is open', 'The guard switch wire is broken', 'The program should use XIO(Guard_Closed)', 'The Machine output is welded on'], 0, 'The LED is the inverse of the guard position, so the switch contact is the opposite type. Fit the correct NO switch - never "fix" the program to match the wrong part, because safety reasoning depends on the right contact type.'),
    tests: [['Guard closed: runs', 'on Run_SS;on Guard_Closed;wait 300;expect D.Machine=1'], ['Guard open: stopped', 'on Run_SS;wait 300;expect D.Machine=0']] });

  // ===================================================================
  R.level(2, 'Output Faults', 'If the output LED is on but the device does nothing, the fault is downstream of the module. If the device runs with the LED off, something outside the PLC is powering it.');
  A({ kind: 'diagnose', title: 'PLC says the pump is running', diff: 2,
    brief: 'Work order: "Pump will not run. The HMI shows RUNNING." Start and Stop work normally in the program.',
    concept: 'Output LED on + device off = fuse, wiring, contactor coil or the device itself.',
    hints: ['Start the pump and check the Motor tag and the output LED (Local:2:O.Data.0).', 'Both are on - so the PLC is doing its job.', 'Compare with the field device in the I/O Simulator.'],
    io: SEAL_IO, starter: SEAL, faults: [{ type: 'out_dead', tag: 'Motor' }],
    question: Q('What is wrong?', ['The Start button is faulty', 'The program never turns the Motor output on', 'Fault after the output module: blown fuse, open wire or failed contactor coil - the output LED is on but the motor does not run', 'The input module has failed'], 2, 'The Motor tag and its output LED are both on, so the controller and module are commanding the pump. The break is in the field circuit: check the output fuse, the wire to the contactor, and the coil.'),
    tests: [['Pump runs', 'tap Start_PB;wait 500;expect D.Motor=1']] });

  A({ kind: 'diagnose', title: 'Will not stop', diff: 3,
    brief: 'Work order: "Pressing STOP turns the RUNNING lamp off, but the pump keeps running!" Make sure the plant is safe (in real life: isolate it!), then find the cause.',
    concept: 'Device on with the output LED off: a welded contactor or a parallel feed - the PLC cannot stop it.',
    hints: ['Press Stop and look at the Motor tag and Local:2:O.Data.0.', 'The PLC output is off.', 'Something else is keeping the motor energised.'],
    io: SEAL_IO, starter: SEAL, faults: [{ type: 'out_on', tag: 'Motor' }],
    question: Q('What is wrong?', ['The Stop button is stuck', 'The seal-in contact is programmed wrongly', 'The motor contactor contacts are welded (or the motor is fed from elsewhere) - the output is off but the motor runs', 'The Run lamp bulb has failed'], 2, 'The PLC dropped the output and its LED is off, yet the motor runs. The contactor main contacts have welded. This is why safety stops must not rely on a single PLC output: real E-stop circuits use monitored safety contactors.'),
    tests: [['Stop stops the pump', 'tap Start_PB;wait 300;tap Stop_PB;wait 500;expect D.Motor=0']] });

  A({ kind: 'diagnose', title: 'Wrong lamp lights', diff: 3,
    brief: 'Work order: "Since the stack light was replaced, RED lights when the machine is running and GREEN when it is faulted."',
    concept: 'Compare the output LED with the device that actually energises.',
    hints: ['Run the machine: which output tag is on? Which LED?', 'Then look at which lamp actually lights in the I/O Simulator.', 'The program and module agree with each other.'],
    io: [['Run_SS', 'sw', 'Run'], ['Fault_In', 'sens', 'Fault'], ['Green_Lamp', 'lamp', 'Running', { color: 'green' }], ['Red_Lamp', 'lamp', 'Fault', { color: 'red' }]],
    starter: L('XIC(Run_SS)XIO(Fault_In)OTE(Green_Lamp);', 'XIC(Fault_In)OTE(Red_Lamp);'), faults: [{ type: 'out_swap', tag: 'Green_Lamp', with: 'Red_Lamp' }],
    question: Q('What is wrong?', ['The program drives the wrong tag', 'The two lamp wires are swapped at the output module', 'The input wires are swapped', 'The output module has failed'], 1, 'Green_Lamp is on and so is its LED (Local:2:O.Data.0), but the red lamp lights. The field wires for terminals 0 and 1 are swapped. Correct the wiring, and the drawings if they are wrong too.'),
    tests: [['Running: green', 'on Run_SS;wait 300;expect D.Green_Lamp=1;expect D.Red_Lamp=0']] });

  A({ kind: 'diagnose', title: 'Fan never runs - prove it with a force', diff: 4,
    brief: 'Work order: "Panel cooling fan never runs, cabinet is hot." The fan should run when Panel_Hot (thermostat) is on. In the I/O Simulator set Panel_Hot ON (the cabinet IS hot). Use a FORCE on the Fan output (right-click it in the I/O Modules tab) to prove whether the fan circuit works, then find the real cause. Remove your forces afterwards!',
    concept: 'Forcing an output proves the output circuit; forcing an input proves the logic. Forces bypass the program - remove them when done.',
    hints: ['Right-click the Fan output LED > Force On. Does the fan run?', 'If it does, the output side is fine - so why is the program not turning it on?', 'Look at the Panel_Hot input LED while the thermostat is on.'],
    io: [['Panel_Hot', 'sens', 'Panel thermostat'], ['Fan', 'motor', 'Cooling fan']],
    starter: 'XIC(Panel_Hot)OTE(Fan);', faults: [{ type: 'in_off', tag: 'Panel_Hot' }],
    question: Q('What is wrong?', ['The fan motor is burnt out', 'The Fan output point has failed', 'The thermostat circuit is open - forcing Fan on runs the fan, but the Panel_Hot LED never lights', 'The rung should use XIO(Panel_Hot)'], 2, 'Forcing Fan on runs the fan, so the output, wiring and motor are healthy. The program would turn the fan on if Panel_Hot were 1 - and its LED stays off even with the thermostat made. The thermostat or its wiring is open.'),
    tests: [['Hot: fan runs', 'on Panel_Hot;wait 300;expect D.Fan=1']] });

  // ===================================================================
  R.level(3, 'Program Bugs', 'The wiring is fine this time - the program has a mistake. Find it with the rung highlighting and the Watch tab, fix it, then Submit.');
  A({ kind: 'fix', title: 'Motor chatters', diff: 2,
    brief: 'Bug report: "As soon as the controller goes to Run, the pump contactor buzzes on and off, even before START is pressed." Fix the program so Start/Stop work as a normal seal-in.',
    concept: 'A seal-in uses XIC of the output, not XIO - XIO(Motor) makes the output toggle every scan.',
    hints: ['Go online and look at rung 0 - which instruction keeps flipping?', 'The seal-in branch examines Motor with the wrong instruction.', '[XIC(Start_PB),XIC(Motor)]XIC(Stop_PB)OTE(Motor);'],
    io: SEAL_IO, starter: L('[XIC(Start_PB),XIO(Motor)]XIC(Stop_PB)OTE(Motor);', 'XIC(Motor)OTE(Run_Lamp);'), solution: SEAL,
    tests: [['Off until Start', 'wait 500;expect S.Motor.rises=0'], ['Start latches', 'tap Start_PB;wait 1000;expect Motor=1;expect S.Motor.rises=1'], ['Stop', 'tap Start_PB;wait 300;tap Stop_PB;wait 300;expect Motor=0']] });

  A({ kind: 'fix', title: 'Horn ignores the high level', diff: 3,
    brief: 'Bug report: "The horn sounds for low air pressure but NOT for high level." Both should sound Alarm_Horn.',
    concept: 'Two OTEs on one tag: the last rung wins every scan. Combine the conditions in one rung with a branch.',
    hints: ['Search for Alarm_Horn (Ctrl+F) - how many rungs write it?', 'The second OTE writes 0 whenever Low_Air is off, overwriting rung 0.', '[XIC(High_Level),XIC(Low_Air)]OTE(Alarm_Horn);'],
    io: [['High_Level', 'sens', 'High level'], ['Low_Air', 'sens', 'Low air pressure'], ['Alarm_Horn', 'horn', 'Alarm horn']],
    starter: L('XIC(High_Level)OTE(Alarm_Horn);', 'XIC(Low_Air)OTE(Alarm_Horn);'), solution: '[XIC(High_Level),XIC(Low_Air)]OTE(Alarm_Horn);',
    tests: [['High level sounds the horn', 'on High_Level;wait 200;expect Alarm_Horn=1'], ['Low air sounds the horn', 'on Low_Air;wait 200;expect Alarm_Horn=1'], ['Quiet when healthy', 'wait 200;expect Alarm_Horn=0']] });

  A({ kind: 'fix', title: 'No start-up warning', diff: 3,
    brief: 'Bug report: "The conveyor is supposed to sound the horn for 5 seconds before starting, but it starts straight away." Fix it.',
    concept: 'Logix timer presets are in milliseconds.',
    hints: ['Go online and watch the timer box when you press Start.', 'What is the preset?', 'TON(Warn_Timer,5000,0)'],
    io: [['Start_PB', 'pbNO', 'Start'], ['Stop_PB', 'pbNC', 'Stop'], ['Conveyor', 'motor', 'Conveyor'], ['Horn', 'horn', 'Warning horn']],
    tags: [['Run_Req', 'BOOL', 'Run requested'], ['Warn_Timer', 'TIMER', 'Warning time']],
    starter: L('[XIC(Start_PB),XIC(Run_Req)]XIC(Stop_PB)OTE(Run_Req);', 'XIC(Run_Req)TON(Warn_Timer,5,0);', 'XIC(Run_Req)XIO(Warn_Timer.DN)OTE(Horn);', 'XIC(Warn_Timer.DN)OTE(Conveyor);'),
    solution: L('[XIC(Start_PB),XIC(Run_Req)]XIC(Stop_PB)OTE(Run_Req);', 'XIC(Run_Req)TON(Warn_Timer,5000,0);', 'XIC(Run_Req)XIO(Warn_Timer.DN)OTE(Horn);', 'XIC(Warn_Timer.DN)OTE(Conveyor);'),
    tests: [['Horn for 5 s first', 'tap Start_PB;wait 3000;expect Horn=1;expect Conveyor=0'], ['Then the conveyor runs', 'tap Start_PB;wait 5500;expect Horn=0;expect Conveyor=1']] });

  A({ kind: 'fix', title: 'Reject counter stuck at zero', diff: 4,
    brief: 'Bug report: "Good parts are counted, but the reject counter never moves." Both counters use a one-shot.',
    concept: 'Every ONS needs its own storage bit; sharing one makes the second one-shot never fire.',
    hints: ['Compare the two ONS instructions.', 'They use the same storage bit.', 'Give the reject rung its own bit: ONS(Bad_OS).'],
    io: [['Good_PE', 'sens', 'Good part'], ['Bad_PE', 'sens', 'Reject part'], ['Good_Count', 'disp', 'Good'], ['Bad_Count', 'disp', 'Rejects']],
    tags: [['Good_OS', 'BOOL', 'ONS storage'], ['Bad_OS', 'BOOL', 'ONS storage (spare)']],
    starter: L('XIC(Good_PE)ONS(Good_OS)ADD(Good_Count,1,Good_Count);', 'XIC(Bad_PE)ONS(Good_OS)ADD(Bad_Count,1,Bad_Count);'),
    solution: L('XIC(Good_PE)ONS(Good_OS)ADD(Good_Count,1,Good_Count);', 'XIC(Bad_PE)ONS(Bad_OS)ADD(Bad_Count,1,Bad_Count);'),
    tests: [['Good parts', 'pulse Good_PE 3;wait 50;expect Good_Count=3'], ['Rejects', 'pulse Bad_PE 2;wait 50;expect Bad_Count=2'], ['Mixed', 'pulse Good_PE 2;pulse Bad_PE 2;wait 50;expect Good_Count=2;expect Bad_Count=2']] });

  A({ kind: 'fix', title: 'Alarm never comes on', diff: 4,
    brief: 'Bug report: "Over-temperature alarm lamp never lights, even with the oven tripped." It should latch on Over_Temp and clear with Reset_PB.',
    concept: 'Mixing OTL with OTE on the same bit: the OTE writes 0 every scan its rung is false.',
    hints: ['Watch Temp_Alarm while Over_Temp is on - is it on for even one scan?', 'Rung 1 uses OTE - so it writes 0 whenever Reset_PB is not pressed.', 'Use OTU in the reset rung.'],
    io: [['Over_Temp', 'sens', 'Over temperature'], ['Reset_PB', 'pbNO', 'Reset'], ['Temp_Alarm', 'lamp', 'Over-temp alarm', { color: 'red' }]],
    starter: L('XIC(Over_Temp)OTL(Temp_Alarm);', 'XIC(Reset_PB)OTE(Temp_Alarm);'), solution: L('XIC(Over_Temp)OTL(Temp_Alarm);', 'XIC(Reset_PB)OTU(Temp_Alarm);'),
    tests: [['Latches', 'on Over_Temp;wait 100;off Over_Temp;wait 200;expect Temp_Alarm=1'], ['Reset clears', 'on Over_Temp;wait 100;off Over_Temp;tap Reset_PB;wait 100;expect Temp_Alarm=0']] });

  A({ kind: 'fix', title: 'Low level alarm on a full tank', diff: 3,
    brief: 'Bug report: "LOW LEVEL alarm is on when the tank is full and off when it is empty." Tank_Level is in %. The alarm should be on below 20 %.',
    concept: 'Compare direction: LES(A,B) is true when A < B.',
    hints: ['Set Tank_Level to 90 and watch the compare instruction.', 'GRT is "greater than".', 'LES(Tank_Level,20)OTE(Low_Alarm);'],
    io: [['Tank_Level', 'num', 'Tank level %', { init: 50 }], ['Low_Alarm', 'lamp', 'Low level', { color: 'amber' }]],
    starter: 'GRT(Tank_Level,20)OTE(Low_Alarm);', solution: 'LES(Tank_Level,20)OTE(Low_Alarm);',
    tests: [['Empty: alarm', 'set Tank_Level=10;wait 100;expect Low_Alarm=1'], ['Full: no alarm', 'set Tank_Level=90;wait 100;expect Low_Alarm=0']] });

  A({ kind: 'fix', title: 'Alarm routine never runs', diff: 4,
    brief: 'Bug report: "None of the alarms work since the program was reorganised into routines." The Alarms routine looks correct...',
    concept: 'A subroutine only runs if a JSR calls it - check the call tree from MainRoutine.',
    hints: ['Open the Alarms routine while online: are its rungs ever highlighted?', 'Only MainRoutine is scanned automatically.', 'Add JSR(Alarms,0) to MainRoutine.'],
    io: [['Start_PB', 'pbNO', 'Start'], ['Stop_PB', 'pbNC', 'Stop'], ['Overload', 'sens', 'Overload tripped'], ['Motor', 'motor', 'Motor'], ['Alarm_Lamp', 'lamp', 'Alarm', { color: 'red' }]],
    starter: { MainRoutine: '[XIC(Start_PB),XIC(Motor)]XIC(Stop_PB)XIO(Alarm_Lamp)OTE(Motor);', Alarms: 'XIC(Overload)OTE(Alarm_Lamp);' },
    solution: { MainRoutine: L('JSR(Alarms,0);', '[XIC(Start_PB),XIC(Motor)]XIC(Stop_PB)XIO(Alarm_Lamp)OTE(Motor);'), Alarms: 'XIC(Overload)OTE(Alarm_Lamp);' },
    tests: [['Overload lights the alarm', 'on Overload;wait 100;expect Alarm_Lamp=1'], ['Overload stops the motor', 'tap Start_PB;wait 200;on Overload;wait 200;expect Motor=0']] });

  // ===================================================================
  R.level(4, 'Intermittent Faults & Trends', 'Some faults come and go too fast to see. Add tags to the Trend tab and look at the recording.');
  const CNT_PLANT = { type: 'conveyor', map: { run: 'Conveyor', pe: 'Box_PE' }, cfg: { feed: { every: 2500, first: 300 }, sensors: [{ role: 'pe', x: 60 }] } };
  A({ kind: 'diagnose', title: 'Counter counts too many boxes', diff: 4,
    brief: 'Work order: "Box counter is reading about three times the real count." Run the conveyor (Run_SS), add Box_PE and Box_Total to the Trend, and watch boxes pass the eye.',
    concept: 'A sensor that flickers while a part is present creates extra rising edges - the trend shows it, the LED may be too fast to see.',
    hints: ['Trend tab: tick Box_PE, run for a few boxes.', 'Is Box_PE one clean pulse per box?', 'Compare with the box in the machine view.'],
    io: [['Run_SS', 'sw', 'Run'], ['Box_PE', 'sens', 'Box eye'], ['Conveyor', 'motor', 'Belt'], ['Box_Total', 'disp', 'Box count']],
    tags: [['Box_OS', 'BOOL', 'ONS storage']],
    plant: CNT_PLANT, starter: L('XIC(Run_SS)OTE(Conveyor);', 'XIC(Box_PE)ONS(Box_OS)ADD(Box_Total,1,Box_Total);'), faults: [{ type: 'in_chatter', tag: 'Box_PE', period: 120, drop: 30 }],
    question: Q('What is wrong?', ['The program counts with ADD instead of CTU', 'The photo-eye signal flickers while a box is in front of it (dirty lens, misalignment or loose wire)', 'The conveyor runs too fast', 'The input module is counting by itself'], 1, 'The trend shows Box_PE dropping out several times while one box blocks the beam. Each drop-out gives a new rising edge. Clean and align the eye, check the connector - and a short debounce timer in the program makes the count robust.'),
    tests: [['One count per box', 'on Run_SS;wait 15000;expect Box_Total<=6']] });

  A({ kind: 'diagnose', title: 'Random cylinder timeout faults', diff: 5,
    brief: 'Work order: "Clamp station keeps faulting with EXTEND TIMEOUT. Air pressure checked - OK." The program faults if Extended_LS is not made within 1.5 s. Watch the machine view and trend Extend and Extended_LS.',
    concept: 'Comparing the real motion (machine view) with the sensor signal (trend) separates mechanical from sensor problems.',
    hints: ['Trend Extend, Extended_LS and Fault_Lamp, then Start a stroke.', 'In the machine view, when does the cylinder reach the end?', 'How long after that does Extended_LS turn on?'],
    io: [['Start_PB', 'pbNO', 'Start'], ['Reset_PB', 'pbNO', 'Reset'], ['Extended_LS', 'sens', 'Extended'], ['Retracted_LS', 'sens', 'Retracted', { init: 1 }], ['Extend', 'valve', 'Extend solenoid'], ['Fault_Lamp', 'lamp', 'Fault', { color: 'red' }]],
    tags: [['Ext_Timer', 'TIMER', 'Extend watchdog']],
    plant: { type: 'pneumatic', map: { A_ext: 'Extend', A_out: 'Extended_LS', A_in: 'Retracted_LS' }, cfg: { cyl: [{ id: 'A', stroke: 800, label: 'Clamp' }] } },
    starter: L('XIC(Start_PB)XIO(Fault_Lamp)XIC(Retracted_LS)OTL(Extend);', 'XIC(Extended_LS)OTU(Extend);', 'XIC(Extend)TON(Ext_Timer,1500,0);', 'XIC(Ext_Timer.DN)OTL(Fault_Lamp);', 'XIC(Fault_Lamp)OTU(Extend);', 'XIC(Reset_PB)OTU(Fault_Lamp);'),
    faults: [{ type: 'in_late', tag: 'Extended_LS', ms: 900 }],
    question: Q('What is wrong?', ['Low air pressure makes the cylinder slow', 'The Extended_LS reed switch is badly positioned / slow - the cylinder is fully out about a second before the switch turns on', 'The timeout preset is far too short', 'The Extend solenoid valve is sticking'], 1, 'The machine view shows the cylinder reaching the end in 0.8 s, but the trend shows Extended_LS arriving almost a second later. A slow valve or low air would slow the motion itself. Reposition the reed switch so it makes at the true end of stroke.'),
    tests: [['Normal stroke, no fault', 'tap Start_PB;wait 3000;expect Fault_Lamp=0;expect M.A_strokes=1']] });

  A({ kind: 'diagnose', title: 'Commissioning: valves mixed up?', diff: 4,
    brief: 'You are commissioning a new tank. Before running any logic, check the outputs: FORCE Fill_Valve on (right-click it in the I/O Modules tab) and watch which valve opens in the machine view. Then do the same for Drain_Valve. Remove the forces when you are done.',
    concept: 'Output checkout with forces: prove every output drives the right device before you trust the program.',
    hints: ['Right-click Fill_Valve > Force On. Which valve symbol turns green?', 'Remove that force, then force Drain_Valve.', 'The forces show what the field wiring really does.'],
    io: [['Fill_PB', 'pbNO', 'Fill'], ['Drain_PB', 'pbNO', 'Drain'], ['Fill_Valve', 'valve', 'Fill valve'], ['Drain_Valve', 'valve', 'Drain valve']],
    plant: { type: 'tank', map: { fill: 'Fill_Valve', drain: 'Drain_Valve' }, cfg: { level0: 50, inlets: [{ role: 'fill', rate: 6, label: 'Supply' }], outlets: [{ role: 'drain', rate: 6 }] } },
    starter: L('XIC(Fill_PB)OTE(Fill_Valve);', 'XIC(Drain_PB)OTE(Drain_Valve);'), faults: [{ type: 'out_swap', tag: 'Fill_Valve', with: 'Drain_Valve' }],
    question: Q('What did the output check find?', ['Everything is wired correctly', 'The Fill and Drain valve wires are swapped - forcing Fill_Valve opens the drain', 'The fill valve is stuck closed', 'The drain valve is stuck open'], 1, 'Forcing Fill_Valve opened the drain valve (and the level fell). The two field wires are swapped. This is exactly what an I/O checkout with forces is for - finding it before the first batch.'),
    tests: [['Fill raises the level', 'press Fill_PB;wait 3000;expect M.level>55']] });

  A({ kind: 'diagnose', title: 'Mixer trips now and then', diff: 5,
    brief: 'Work order: "Mixer stops by itself once in a while, then restarts fine." The motor stops if OL_OK (overload contact, NC: 1 = healthy) drops. Run it (Start_PB) for a while with OL_OK and Motor in the Trend.',
    concept: 'Short drop-outs on a safety contact stop the machine - the trend proves the input dropped while the overload never really tripped.',
    hints: ['Trend OL_OK and Motor.', 'Look for short dips in OL_OK just before Motor drops.', 'A real overload trip stays tripped until it is reset.'],
    io: [['Start_PB', 'pbNO', 'Start'], ['Stop_PB', 'pbNC', 'Stop'], ['OL_OK', 'sensNC', 'Overload OK'], ['Motor', 'motor', 'Mixer motor'], ['Run_Lamp', 'lamp', 'Running', { color: 'green' }]],
    starter: L('[XIC(Start_PB),XIC(Motor)]XIC(Stop_PB)XIC(OL_OK)OTE(Motor);', 'XIC(Motor)OTE(Run_Lamp);'), faults: [{ type: 'in_chatter', tag: 'OL_OK', period: 7000, drop: 40 }],
    question: Q('What is wrong?', ['The motor is genuinely overloaded', 'A loose connection on the overload contact circuit - OL_OK drops for a few milliseconds, which unlatches the motor', 'The stop button is worn', 'The program needs an OTL instead of the seal-in'], 1, 'OL_OK dips briefly and recovers by itself; a real thermal overload would stay tripped. The seal-in correctly drops on the dip. Tighten and check the overload auxiliary contact wiring.'),
    tests: [['Runs for 30 s', 'tap Start_PB;wait 30000;expect D.Motor=1']] });

  // ===================================================================
  R.level(5, 'Machine Faults', 'Faults on the virtual machines. Compare what the machine really does with what the PLC sees and commands.');
  const CV = (sensors, extra) => ({ type: 'conveyor', map: Object.assign({ run: 'Conveyor' }, extra), cfg: { end: 'stop', feed: { every: 2500, first: 300 }, sensors } });
  A({ kind: 'diagnose', title: 'Boxes grinding against the end stop', diff: 3,
    brief: 'Work order: "Conveyor keeps running with a box against the end stop - belt slipping, burning smell." The program stops the belt when PE_End sees a box.',
    concept: 'The machine view shows the box at the eye; the input LED shows whether the PLC knows.',
    hints: ['Run it and wait for a box to reach the end.', 'Is the PE_End LED on?', 'Conveyor stays on because XIO(PE_End) stays true.'],
    io: [['Run_SS', 'sw', 'Run'], ['PE_End', 'sens', 'Box at end'], ['Conveyor', 'motor', 'Belt motor'], ['Box_Waiting', 'lamp', 'Box waiting', { color: 'amber' }]],
    plant: CV([{ role: 'pe_end', x: 95 }], { pe_end: 'PE_End' }),
    starter: L('XIC(Run_SS)XIO(PE_End)OTE(Conveyor);', 'XIC(PE_End)OTE(Box_Waiting);'), faults: [{ type: 'in_off', tag: 'PE_End' }],
    question: Q('What is wrong?', ['The conveyor contactor is welded', 'The end photo-eye is not detecting (misaligned, dirty or failed) - a box is in front of it but its LED stays off', 'The program is missing the stop condition', 'The run switch is stuck on'], 1, 'The Conveyor output is ON because the PLC never sees PE_End. A welded contactor would show the output OFF. Clean / realign the eye and check its LED responds to a hand in the beam.'),
    tests: [['Belt stops at the end', 'on Run_SS;wait 8000;expect D.Conveyor=0']] });

  A({ kind: 'diagnose', title: 'Tank keeps running low', diff: 3,
    brief: 'Work order: "Tank level keeps falling and the LOW alarm comes on. The fill valve shows OPEN on the HMI." The program fills below Low_LS until High_LS.',
    concept: 'Output LED on, machine not responding: valve, air/power supply to the valve, or the wire.',
    hints: ['Watch Fill_Valve: tag, output LED, and the valve symbol in the machine view.', 'The PLC is asking for fill.', 'Nothing flows.'],
    io: [['Low_LS', 'sens', 'Low (20%)'], ['High_LS', 'sens', 'High (80%)'], ['Fill_Valve', 'valve', 'Fill valve'], ['Low_Alarm', 'lamp', 'Low level', { color: 'red' }]],
    plant: { type: 'tank', map: { fill: 'Fill_Valve', low: 'Low_LS', high: 'High_LS' }, cfg: { level0: 50, demand: 3, inlets: [{ role: 'fill', rate: 8, label: 'Water' }], switches: [{ role: 'low', at: 20 }, { role: 'high', at: 80 }] } },
    starter: L('[XIO(Low_LS),XIC(Fill_Valve)]XIO(High_LS)OTE(Fill_Valve);', 'XIO(Low_LS)OTE(Low_Alarm);'), faults: [{ type: 'out_dead', tag: 'Fill_Valve' }],
    question: Q('What is wrong?', ['The low level switch has failed', 'The fill valve does not open although the PLC output is on (valve coil, fuse or wiring)', 'The program closes the valve too early', 'The demand is higher than the supply'], 1, 'Fill_Valve is on in the PLC and on the module, but the machine view shows the valve closed and no flow. Check the output fuse, the valve coil and connector.'),
    tests: [['Level held up', 'wait 40000;expect M.minLevel>=15']] });

  A({ kind: 'diagnose', title: 'Door motor stalls at the top', diff: 4,
    brief: 'Work order: "Door opens but the motor keeps humming at the top until someone presses STOP." The door should stop at Open_LS.',
    concept: 'Position switches: confirm the LED changes when the machine reaches the position.',
    hints: ['Open the door and watch it arrive at the top in the machine view.', 'Does the Open_LS LED come on?', 'Motor_Up stays on because XIO(Open_LS) stays true.'],
    io: [['Open_PB', 'pbNO', 'Open'], ['Close_PB', 'pbNO', 'Close'], ['Stop_PB', 'pbNC', 'Stop'], ['Open_LS', 'sens', 'Open limit'], ['Closed_LS', 'sens', 'Closed limit', { init: 1 }], ['Motor_Up', 'motor', 'Motor up'], ['Motor_Down', 'motor', 'Motor down']],
    plant: { type: 'door', map: { up: 'Motor_Up', down: 'Motor_Down', open_ls: 'Open_LS', closed_ls: 'Closed_LS' }, cfg: { start: 0 } },
    starter: L('[XIC(Open_PB),XIC(Motor_Up)]XIC(Stop_PB)XIO(Open_LS)XIO(Motor_Down)OTE(Motor_Up);', '[XIC(Close_PB),XIC(Motor_Down)]XIC(Stop_PB)XIO(Closed_LS)XIO(Motor_Up)OTE(Motor_Down);'),
    faults: [{ type: 'in_off', tag: 'Open_LS' }],
    question: Q('What is wrong?', ['The up contactor is welded', 'The open limit switch is not operating (out of adjustment or failed) - the door is at the top but Open_LS stays off', 'The Stop button is faulty', 'The program needs a timer to stop the motor'], 1, 'Motor_Up stays on in the PLC because Open_LS never turns on, even with the door fully open. Adjust the limit cam or replace the switch - a timer would only hide the fault.'),
    tests: [['Stops at the top', 'tap Open_PB;wait 7000;expect M.overUpMs<=100']] });

  A({ kind: 'diagnose', title: 'Elevator crashed into the top', diff: 5,
    brief: 'Work order: "Car went straight past floor 2 and hit the top buffer." A two-floor elevator: Call_2 drives up until F2_LS.',
    concept: 'Every stop depends on one sensor - check it responds as the car passes.',
    hints: ['Reset the controller (Download) and Call 2 while watching the input LEDs.', 'Does F2_LS ever turn on?', 'Compare with F1_LS when the car leaves floor 1.'],
    io: [['Call_1', 'pbNO', 'Call floor 1'], ['Call_2', 'pbNO', 'Call floor 2'], ['F1_LS', 'sens', 'At floor 1', { init: 1 }], ['F2_LS', 'sens', 'At floor 2'], ['Hoist_Up', 'motor', 'Hoist up'], ['Hoist_Down', 'motor', 'Hoist down']],
    plant: { type: 'elevator', map: { up: 'Hoist_Up', down: 'Hoist_Down', f1: 'F1_LS', f2: 'F2_LS' }, cfg: { floors: 2 } },
    starter: L('[XIC(Call_2),XIC(Hoist_Up)]XIO(F2_LS)XIO(Hoist_Down)OTE(Hoist_Up);', '[XIC(Call_1),XIC(Hoist_Down)]XIO(F1_LS)XIO(Hoist_Up)OTE(Hoist_Down);'),
    faults: [{ type: 'in_off', tag: 'F2_LS' }],
    question: Q('What is wrong?', ['The hoist brake failed', 'The floor 2 switch is not detecting the car - F2_LS never turns on', 'The program should use a timer to stop at floor 2', 'The up and down outputs are swapped'], 1, 'F1_LS turns off as the car leaves, but F2_LS never comes on as it passes, so Hoist_Up is never dropped. Real lifts also have independent final limit switches wired into the safety circuit for exactly this reason.'),
    tests: [['Stops at floor 2', 'tap Call_2;wait 5000;expect M.crashes=0;expect M.at=2']] });

  A({ kind: 'fix', title: 'Door motor fights itself', diff: 4,
    brief: 'Bug report: "If someone presses OPEN and CLOSE together, both motor contactors pull in and the breaker trips." Fix the program so the door can never be driven both ways. Check it on the machine.',
    concept: 'Forward/reverse circuits need interlocks: each direction examines the other output with XIO.',
    hints: ['Press Open and Close together and watch both rungs.', 'Neither rung looks at the other motor.', 'Add XIO(Motor_Down) to the up rung and XIO(Motor_Up) to the down rung.'],
    io: [['Open_PB', 'pbNO', 'Open'], ['Close_PB', 'pbNO', 'Close'], ['Stop_PB', 'pbNC', 'Stop'], ['Open_LS', 'sens', 'Open limit'], ['Closed_LS', 'sens', 'Closed limit', { init: 1 }], ['Motor_Up', 'motor', 'Motor up'], ['Motor_Down', 'motor', 'Motor down']],
    plant: { type: 'door', map: { up: 'Motor_Up', down: 'Motor_Down', open_ls: 'Open_LS', closed_ls: 'Closed_LS' }, cfg: { start: 0.5 } },
    starter: L('[XIC(Open_PB),XIC(Motor_Up)]XIC(Stop_PB)XIO(Open_LS)OTE(Motor_Up);', '[XIC(Close_PB),XIC(Motor_Down)]XIC(Stop_PB)XIO(Closed_LS)OTE(Motor_Down);'),
    solution: L('[XIC(Open_PB),XIC(Motor_Up)]XIC(Stop_PB)XIO(Open_LS)XIO(Motor_Down)OTE(Motor_Up);', '[XIC(Close_PB),XIC(Motor_Down)]XIC(Stop_PB)XIO(Closed_LS)XIO(Motor_Up)OTE(Motor_Down);'),
    tests: [['Never both', 'press Open_PB;press Close_PB;wait 500;release Open_PB;release Close_PB;wait 500;expect M.bothMs=0'], ['Opens', 'tap Open_PB;wait 4000;expect M.pos=100'], ['Closes', 'tap Close_PB;wait 4000;expect M.pos=0']] });

  // ===================================================================
  R.level(6, 'Analog Faults', 'Analog signals fail in their own ways: stuck at a value, offset, or scaled wrongly. Compare the raw counts with the real process.');
  const LT_TANK = { type: 'tank', map: { fill: 'Fill_Valve', lt: 'Tank_Raw' }, cfg: { level0: 50, demand: 3, inlets: [{ role: 'fill', rate: 8, label: 'Supply' }], lt: {} } };
  A({ kind: 'diagnose', title: 'Tank overflowing in Auto', diff: 4,
    brief: 'Work order: "Tank overflows in Auto. The HMI shows 0 % level." The program fills below 40 % and stops above 60 % (scaled from Tank_Raw).',
    concept: 'A raw value stuck at the bottom of the range usually means a dead transmitter or an open loop.',
    hints: ['Watch Tank_Raw in the Watch tab while the tank fills.', 'Does the raw value change at all?', 'Compare with the real level in the machine view.'],
    io: [['Auto_SS', 'sw', 'Auto', { init: 1 }], ['Tank_Raw', 'ain', 'Level transmitter'], ['Fill_Valve', 'valve', 'Fill valve'], ['Tank_Pct', 'disp', 'Level %', { real: true }]],
    plant: LT_TANK, starter: L('SCP(Tank_Raw,0,32767,0.0,100.0,Tank_Pct);', '[LES(Tank_Pct,40.0),XIC(Fill_Valve)]XIC(Auto_SS)LES(Tank_Pct,60.0)OTE(Fill_Valve);'),
    faults: [{ type: 'ain_fixed', tag: 'Tank_Raw', value: 0 }],
    question: Q('What is wrong?', ['The SCP scaling is wrong', 'The level transmitter (or its loop wiring) has failed - Tank_Raw is stuck at 0 while the tank is full', 'The fill valve is stuck open', 'The demand has stopped'], 1, 'Tank_Raw never moves from 0 although the real level rises, so the PLC thinks the tank is empty and keeps filling. A good program also checks for this: an under-range raw value (see Ladder exercise 9.6, broken wire detection) should stop the fill and raise an alarm.'),
    tests: [['No overflow', 'wait 30000;expect M.overflowMs=0']] });

  A({ kind: 'diagnose', title: 'Product coming out under-baked', diff: 5,
    brief: 'Work order: "Bake quality is poor - product under-cooked, although the oven display shows 180 \u00b0C." The thermometer in the machine view is the real oven temperature.',
    concept: 'Compare the PLC value with an independent reference: an offset error shifts every reading by the same amount.',
    hints: ['Before turning the oven on: what does Oven_Temp read at room temperature (20 \u00b0C)?', 'Turn it on and compare Oven_Temp with the machine-view thermometer.', 'Is the difference constant?'],
    io: [['Oven_SS', 'sw', 'Oven on'], ['Oven_Raw', 'ain', 'Temperature transmitter'], ['Heater', 'valve', 'Heater contactor'], ['Oven_Temp', 'disp', 'Temperature \u00b0C', { real: true }]],
    plant: { type: 'oven', map: { heat: 'Heater', tt: 'Oven_Raw' }, cfg: { sp: 180 } },
    starter: L('SCP(Oven_Raw,0,32767,0.0,400.0,Oven_Temp);', '[LES(Oven_Temp,175.0),XIC(Heater)]XIC(Oven_SS)LES(Oven_Temp,185.0)OTE(Heater);'),
    faults: [{ type: 'ain_offset', tag: 'Oven_Raw', add: 4915 }],
    question: Q('What is wrong?', ['The heater element is too weak', 'The temperature transmitter reads about 60 \u00b0C too high (calibration offset) - it shows about 80 \u00b0C at room temperature', 'The setpoint is programmed wrongly', 'The oven door is open'], 1, 'At room temperature Oven_Temp reads about 80 \u00b0C - a constant +60 \u00b0C error - so the oven controls at a real 120 \u00b0C. Recalibrate or replace the transmitter; do not "fix" it by changing the setpoint.'),
    tests: [['Real oven reaches 170 \u00b0C', 'on Oven_SS;wait 100000;expect M.temp>=170']] });

  A({ kind: 'fix', title: 'Temperature reads a quarter of the real value', diff: 4,
    brief: 'Bug report: "Oven display shows 45 \u00b0C when the oven thermometer says 180 \u00b0C, and the oven overheats." The transmitter is 0-400 \u00b0C for 0-32767 counts. Fix the scaling so the oven holds 175-185 \u00b0C.',
    concept: 'SCP parameters must match the transmitter range on its data sheet.',
    hints: ['Look at the SCP instruction parameters.', 'Scaled Max should be the top of the transmitter range.', 'SCP(Oven_Raw,0,32767,0.0,400.0,Oven_Temp);'],
    io: [['Oven_SS', 'sw', 'Oven on'], ['Oven_Raw', 'ain', 'Temperature transmitter'], ['Heater', 'valve', 'Heater contactor'], ['Oven_Temp', 'disp', 'Temperature \u00b0C', { real: true }]],
    plant: { type: 'oven', map: { heat: 'Heater', tt: 'Oven_Raw' }, cfg: { sp: 180 } },
    starter: L('SCP(Oven_Raw,0,32767,0.0,100.0,Oven_Temp);', '[LES(Oven_Temp,175.0),XIC(Heater)]XIC(Oven_SS)LES(Oven_Temp,185.0)OTE(Heater);'),
    solution: L('SCP(Oven_Raw,0,32767,0.0,400.0,Oven_Temp);', '[LES(Oven_Temp,175.0),XIC(Heater)]XIC(Oven_SS)LES(Oven_Temp,185.0)OTE(Heater);'),
    tests: [['Reads room temperature', 'wait 500;expect Oven_Temp~20'], ['Holds about 180 \u00b0C', 'on Oven_SS;wait 120000;expect M.maxTemp<=192;expect M.temp>=170;expect M.temp<=190']] });

  if (typeof module !== 'undefined') module.exports = R;
})(typeof window !== 'undefined' ? window : globalThis);
