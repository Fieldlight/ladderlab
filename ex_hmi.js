/* HMI Programming mode: build operator screens (PanelView style) for PLC programs.
   The grader presses your HMI buttons, types into your entries and reads your indicators. */
(function (G) {
  const R = G.LLREG.hmi;
  const HM = G.LLHMI;
  const A = R.add;
  const L = (...r) => r.join('\n');
  // build an HMI doc: D(['Main', [O(...), ...]], ['Setup', [...]])
  const O = (type, x, y, p) => Object.assign({ type, x, y }, p || {});
  function D(...screens) {
    const doc = { screens: [] };
    let id = 1;
    for (const [name, objs] of screens) {
      doc.screens.push({ name, objs: objs.map((o) => {
        const t = HM.T[o.type];
        const full = { id: id++, type: o.type, x: o.x, y: o.y, w: o.w || t.w, h: o.h || t.h };
        t.props.forEach(([k, , , def]) => { full[k] = def; });
        return Object.assign(full, o, { id: full.id });
      }) });
    }
    return doc;
  }
  const SEAL_HMI = '[XIC(Start_PB),XIC(HMI_Start),XIC(Motor)]XIC(Stop_PB)XIO(HMI_Stop)OTE(Motor);';
  const MOTOR_IO = [['Start_PB', 'pbNO', 'Local start'], ['Stop_PB', 'pbNC', 'Local stop'], ['Motor', 'motor', 'Pump motor']];

  // ===================================================================
  R.level(1, 'First Screens', 'Place objects on the display, connect them to tags, and set their captions and colours. The PLC program is already written.');
  A({ title: 'A running indicator', diff: 1,
    brief: 'The pump is started and stopped from the local push buttons (I/O Simulator). Give the operator a status lamp: add an Indicator connected to Motor, caption PUMP, On colour green, Off colour gray. Go Online and try it.',
    concept: 'HMI objects read controller tags. An indicator shows a BOOL as a coloured lamp.',
    hints: ['Pick Indicator from the HMI palette and click it onto the screen.', 'Double-click it to open its properties and set the Read tag to Motor.', 'Set On colour = green, Off colour = gray, Caption = PUMP.'],
    req: ['Indicator - tag Motor, caption PUMP, on colour green, off colour gray'],
    io: MOTOR_IO, tags: [['HMI_Start', 'BOOL', 'HMI start (not used yet)'], ['HMI_Stop', 'BOOL', 'HMI stop (not used yet)']],
    starter: SEAL_HMI, solution: SEAL_HMI,
    hmiSolution: D(['Main', [O('ind', 40, 60, { tag: 'Motor', caption: 'PUMP', onColor: 'green', offColor: 'gray' })]]),
    tests: [['Indicator exists for Motor', 'hmi_has ind Motor caption=PUMP onColor=green offColor=gray'], ['Shows gray when stopped, green when running', 'hmi_color Motor gray;tap Start_PB;wait 200;hmi_color Motor green']] });

  A({ title: 'Start and stop from the HMI', diff: 2,
    brief: 'The ladder already accepts HMI_Start and HMI_Stop (look at the rung). Add two Momentary Push Buttons: START (green) writing HMI_Start and STOP (red) writing HMI_Stop. Keep the PUMP indicator.',
    concept: 'Momentary HMI buttons write 1 while pressed and 0 when released - the ladder treats them like push buttons.',
    hints: ['Momentary Push Button: the write tag is set to 1 while you hold it.', 'Notice the ladder uses XIO(HMI_Stop) - the HMI stop is a normally-open bit, unlike the hard-wired NC stop.', 'Two buttons: START -> HMI_Start (green), STOP -> HMI_Stop (red).'],
    req: ['Momentary PB START (green) -> HMI_Start', 'Momentary PB STOP (red) -> HMI_Stop', 'Indicator PUMP for Motor'],
    io: MOTOR_IO, tags: [['HMI_Start', 'BOOL', 'HMI start button'], ['HMI_Stop', 'BOOL', 'HMI stop button']],
    starter: SEAL_HMI, solution: SEAL_HMI,
    hmiStarter: D(['Main', [O('ind', 40, 60, { tag: 'Motor', caption: 'PUMP' })]]),
    hmiSolution: D(['Main', [O('ind', 40, 60, { tag: 'Motor', caption: 'PUMP' }), O('mpb', 200, 60, { tag: 'HMI_Start', caption: 'START', color: 'green' }), O('mpb', 330, 60, { tag: 'HMI_Stop', caption: 'STOP', color: 'red' })]]),
    tests: [['HMI START runs the pump', 'hmi_press HMI_Start;wait 200;expect Motor=1'], ['HMI STOP stops it', 'hmi_press HMI_Start;wait 200;hmi_press HMI_Stop;wait 200;expect Motor=0'], ['Colours', 'hmi_has mpb HMI_Start color=green;hmi_has mpb HMI_Stop color=red'], ['Indicator kept', 'hmi_has ind Motor']] });

  A({ title: 'Auto / Manual selector', diff: 2,
    brief: 'The sump pump runs on the level switch in Auto, or from the Jog push button in Manual. Auto_Mode is set from the HMI: add a Maintained Push Button "AUTO" writing Auto_Mode (amber when on), and an indicator for Sump_Pump.',
    concept: 'A maintained (toggle) HMI button holds its value - like a selector switch on the screen.',
    hints: ['Maintained Push Button: each press toggles the tag 0 <-> 1.', 'Write tag: Auto_Mode. Colour when on: amber.', 'Indicator: Sump_Pump.'],
    req: ['Maintained PB AUTO -> Auto_Mode (amber when on)', 'Indicator for Sump_Pump'],
    io: [['Level_High', 'sens', 'Sump high level'], ['Jog_PB', 'pbNO', 'Manual jog'], ['Sump_Pump', 'motor', 'Sump pump']], tags: [['Auto_Mode', 'BOOL', 'Auto selected (HMI)']],
    starter: '[XIC(Auto_Mode)XIC(Level_High),XIO(Auto_Mode)XIC(Jog_PB)]OTE(Sump_Pump);', solution: '[XIC(Auto_Mode)XIC(Level_High),XIO(Auto_Mode)XIC(Jog_PB)]OTE(Sump_Pump);',
    hmiSolution: D(['Main', [O('tpb', 40, 60, { tag: 'Auto_Mode', caption: 'AUTO', color: 'amber' }), O('ind', 200, 60, { tag: 'Sump_Pump', caption: 'PUMP' })]]),
    tests: [['Toggle to Auto: level runs the pump', 'hmi_toggle Auto_Mode;on Level_High;wait 200;expect Sump_Pump=1'], ['Toggle back to Manual: jog only', 'hmi_toggle Auto_Mode;hmi_toggle Auto_Mode;on Level_High;wait 200;expect Sump_Pump=0;press Jog_PB;wait 200;expect Sump_Pump=1'], ['Button colour', 'hmi_has tpb Auto_Mode color=amber;hmi_has ind Sump_Pump']] });

  A({ title: 'Show a count', diff: 2,
    brief: 'Parts are counted into Part_Count (DINT) by the ladder. Add a Numeric Display for Part_Count with label "Parts" and units "pcs", and a Momentary Push Button "RESET" writing HMI_Reset (the ladder clears the count).',
    concept: 'Numeric displays read integer or REAL tags and can show units and decimals.',
    hints: ['Numeric Display: Read tag Part_Count, Label Parts, Units pcs, 0 decimals.', 'Momentary PB: RESET -> HMI_Reset.', 'Test it online: toggle Part_PE in the I/O Simulator.'],
    req: ['Numeric Display Parts -> Part_Count, units pcs', 'Momentary PB RESET -> HMI_Reset'],
    io: [['Part_PE', 'sens', 'Part sensor']], tags: [['Part_Count', 'DINT', 'Parts counted'], ['Part_OS', 'BOOL', 'ONS storage'], ['HMI_Reset', 'BOOL', 'HMI reset']],
    starter: L('XIC(Part_PE)ONS(Part_OS)ADD(Part_Count,1,Part_Count);', 'XIC(HMI_Reset)MOV(0,Part_Count);'), solution: L('XIC(Part_PE)ONS(Part_OS)ADD(Part_Count,1,Part_Count);', 'XIC(HMI_Reset)MOV(0,Part_Count);'),
    hmiSolution: D(['Main', [O('nd', 40, 60, { tag: 'Part_Count', caption: 'Parts', units: 'pcs' }), O('mpb', 200, 60, { tag: 'HMI_Reset', caption: 'RESET', color: 'gray' })]]),
    tests: [['Shows the count with units', 'pulse Part_PE 3;wait 50;hmi_shows Part_Count 3_pcs'], ['Reset from the HMI', 'pulse Part_PE 2;hmi_press HMI_Reset;wait 50;expect Part_Count=0'], ['Label', 'hmi_has nd Part_Count caption~Parts']] });

  A({ title: 'Motor faceplate', diff: 3,
    brief: 'Build a complete motor faceplate: a Text title containing "Conveyor 1", START (green) -> HMI_Start, STOP (red) -> HMI_Stop, a RUNNING indicator for Motor (green), and an OVERLOAD indicator for OL_Tripped (on colour red, off colour gray, on text TRIPPED, off text OK).',
    concept: 'A faceplate groups everything for one machine: commands, status and faults.',
    hints: ['Text object: caption "Conveyor 1".', 'Two indicators: Motor (green) and OL_Tripped (red, on text TRIPPED / off text OK).', 'The ladder already stops the motor on OL_Tripped.'],
    req: ['Text containing "Conveyor 1"', 'START (green) -> HMI_Start, STOP (red) -> HMI_Stop', 'Indicator Motor (green)', 'Indicator OL_Tripped: red, TRIPPED / OK'],
    io: MOTOR_IO.concat([['OL_Tripped', 'sens', 'Overload tripped']]), tags: [['HMI_Start', 'BOOL', 'HMI start'], ['HMI_Stop', 'BOOL', 'HMI stop']],
    starter: '[XIC(Start_PB),XIC(HMI_Start),XIC(Motor)]XIC(Stop_PB)XIO(HMI_Stop)XIO(OL_Tripped)OTE(Motor);', solution: '[XIC(Start_PB),XIC(HMI_Start),XIC(Motor)]XIC(Stop_PB)XIO(HMI_Stop)XIO(OL_Tripped)OTE(Motor);',
    hmiSolution: D(['Main', [O('txt', 30, 30, { caption: 'Conveyor 1', size: 20 }), O('mpb', 30, 80, { tag: 'HMI_Start', caption: 'START', color: 'green' }), O('mpb', 160, 80, { tag: 'HMI_Stop', caption: 'STOP', color: 'red' }), O('ind', 30, 140, { tag: 'Motor', caption: 'RUNNING', onColor: 'green' }), O('ind', 160, 140, { tag: 'OL_Tripped', caption: 'OVERLOAD', onColor: 'red', offColor: 'gray', onText: 'TRIPPED', offText: 'OK' })]]),
    tests: [['Title', 'hmi_has txt - caption~Conveyor_1'], ['Commands work', 'hmi_press HMI_Start;wait 200;expect Motor=1;hmi_press HMI_Stop;wait 200;expect Motor=0'], ['Overload indicator', 'hmi_shows OL_Tripped OK;on OL_Tripped;wait 100;hmi_shows OL_Tripped TRIPPED;hmi_color OL_Tripped red'], ['Running indicator', 'hmi_has ind Motor onColor=green']] });

  // ===================================================================
  R.level(2, 'Values & Setpoints', 'Numeric entries with limits, bar graphs and multistate indicators. Operators type values; your limits stop bad ones.');
  A({ title: 'Timer preset from the HMI', diff: 3,
    brief: 'The cook time is set by the operator in seconds: Cook_Time_s (DINT). The ladder converts it to ms for the timer. Add a Numeric Entry for Cook_Time_s labelled "Cook time s" with limits 1 to 60, and an indicator for Cook_Done. Values outside the limits must be refused.',
    concept: 'Entry limits are the first line of defence against typing errors.',
    hints: ['Numeric Entry: Write tag Cook_Time_s, Minimum 1, Maximum 60.', 'Online, click the entry to type a value.', 'Indicator: Cook_Done.'],
    req: ['Numeric Entry Cook_Time_s, min 1, max 60', 'Indicator Cook_Done'],
    io: [['Cook_SS', 'sw', 'Cook'], ['Heater', 'valve', 'Heater']], tags: [['Cook_Time_s', 'DINT', 'Cook time (s)', 10], ['Cook_Timer', 'TIMER', 'Cook timer'], ['Cook_Done', 'BOOL', 'Cooking done']],
    starter: L('MUL(Cook_Time_s,1000,Cook_Timer.PRE);', 'XIC(Cook_SS)TON(Cook_Timer,10000,0);', 'XIC(Cook_SS)XIO(Cook_Timer.DN)OTE(Heater);', 'XIC(Cook_Timer.DN)OTE(Cook_Done);'), solution: L('MUL(Cook_Time_s,1000,Cook_Timer.PRE);', 'XIC(Cook_SS)TON(Cook_Timer,10000,0);', 'XIC(Cook_SS)XIO(Cook_Timer.DN)OTE(Heater);', 'XIC(Cook_Timer.DN)OTE(Cook_Done);'),
    hmiSolution: D(['Main', [O('ne', 40, 60, { tag: 'Cook_Time_s', caption: 'Cook time s', min: 1, max: 60 }), O('ind', 220, 60, { tag: 'Cook_Done', caption: 'DONE' })]]),
    tests: [['Entry sets the time', 'hmi_enter Cook_Time_s=3;on Cook_SS;wait 2500;expect Cook_Done=0;wait 800;expect Cook_Done=1'], ['Out-of-range values refused', 'hmi_enter Cook_Time_s=20;hmi_enter Cook_Time_s=100;expect Cook_Time_s=20;hmi_enter Cook_Time_s=0;expect Cook_Time_s=20'], ['Limits set', 'hmi_has ne Cook_Time_s min=1 max=60;hmi_has ind Cook_Done']] });

  A({ title: 'Tank level bar graph', diff: 3,
    brief: 'A real tank (machine view) is controlled by the ladder. Give the operator a picture of the level: a Bar Graph for Tank_Pct (0-100, blue) labelled "Level", plus a Numeric Display of Tank_Pct with 1 decimal and units %.',
    concept: 'Bar graphs make trends visible at a glance; displays give the exact value.',
    hints: ['Bar Graph: tag Tank_Pct, min 0, max 100, colour blue.', 'Numeric Display: Tank_Pct, Decimal places 1, Units %.', 'Go online and watch the tank fill and drain.'],
    req: ['Bar Graph Tank_Pct 0-100', 'Numeric Display Tank_Pct, 1 decimal, units %'],
    io: [['Tank_Raw', 'ain', 'Level transmitter'], ['Fill_Valve', 'valve', 'Fill valve']], tags: [['Tank_Pct', 'REAL', 'Level %']],
    plant: { type: 'tank', map: { fill: 'Fill_Valve', lt: 'Tank_Raw' }, cfg: { level0: 30, demand: 3, inlets: [{ role: 'fill', rate: 8, label: 'Supply' }], lt: {} } },
    starter: L('SCP(Tank_Raw,0,32767,0.0,100.0,Tank_Pct);', '[LES(Tank_Pct,40.0),XIC(Fill_Valve)]LES(Tank_Pct,60.0)OTE(Fill_Valve);'), solution: L('SCP(Tank_Raw,0,32767,0.0,100.0,Tank_Pct);', '[LES(Tank_Pct,40.0),XIC(Fill_Valve)]LES(Tank_Pct,60.0)OTE(Fill_Valve);'),
    hmiSolution: D(['Main', [O('bar', 40, 60, { tag: 'Tank_Pct', caption: 'Level', min: 0, max: 100, color: 'blue' }), O('nd', 120, 60, { tag: 'Tank_Pct', caption: 'Level', decimals: 1, units: '%' })]]),
    tests: [['Bar graph 0-100', 'hmi_has bar Tank_Pct min=0 max=100'], ['Display with 1 decimal and %', 'hmi_has nd Tank_Pct decimals=1 units=%'], ['Bar graph colour', 'hmi_has bar Tank_Pct color=blue']] });

  A({ title: 'Multistate machine status', diff: 3,
    brief: 'The ladder puts the machine state into Machine_State: 0 = stopped, 1 = running, 2 = faulted. Add a Multistate Indicator for it showing "Stopped" (gray), "Running" (green) and "Faulted" (red). Keep the START/STOP buttons working.',
    concept: 'One multistate object replaces several lamps: each value has its own text and colour.',
    hints: ['Multistate Indicator: Read tag Machine_State.', 'States: 0=Stopped:gray;1=Running:green;2=Faulted:red', 'Check the spelling: the grader reads the text the operator would see.'],
    req: ['Multistate for Machine_State: 0 Stopped gray, 1 Running green, 2 Faulted red', 'START -> HMI_Start, STOP -> HMI_Stop'],
    io: [['Fault_In', 'sens', 'Drive fault'], ['Motor', 'motor', 'Motor']], tags: [['HMI_Start', 'BOOL', ''], ['HMI_Stop', 'BOOL', ''], ['Machine_State', 'DINT', '0 stopped / 1 running / 2 faulted']],
    starter: L('[XIC(HMI_Start),XIC(Motor)]XIO(HMI_Stop)XIO(Fault_In)OTE(Motor);', 'MOV(0,Machine_State);', 'XIC(Motor)MOV(1,Machine_State);', 'XIC(Fault_In)MOV(2,Machine_State);'), solution: L('[XIC(HMI_Start),XIC(Motor)]XIO(HMI_Stop)XIO(Fault_In)OTE(Motor);', 'MOV(0,Machine_State);', 'XIC(Motor)MOV(1,Machine_State);', 'XIC(Fault_In)MOV(2,Machine_State);'),
    hmiStarter: D(['Main', [O('mpb', 40, 60, { tag: 'HMI_Start', caption: 'START', color: 'green' }), O('mpb', 170, 60, { tag: 'HMI_Stop', caption: 'STOP', color: 'red' })]]),
    hmiSolution: D(['Main', [O('mpb', 40, 60, { tag: 'HMI_Start', caption: 'START', color: 'green' }), O('mpb', 170, 60, { tag: 'HMI_Stop', caption: 'STOP', color: 'red' }), O('msi', 40, 130, { tag: 'Machine_State', states: '0=Stopped:gray;1=Running:green;2=Faulted:red' })]]),
    tests: [['Stopped', 'hmi_shows Machine_State Stopped;hmi_color Machine_State gray'], ['Running', 'hmi_press HMI_Start;wait 100;hmi_shows Machine_State Running;hmi_color Machine_State green'], ['Faulted', 'on Fault_In;wait 100;hmi_shows Machine_State Faulted;hmi_color Machine_State red']] });

  A({ title: 'Write the status logic yourself', diff: 4,
    brief: 'This time the ladder has no status logic. Add rungs so Pump_State is 0 = Off, 1 = Running, 2 = Overload (Overload input has priority), then build a Multistate Indicator showing Off (gray), Running (green), Overload (red), and an HMI START/STOP pair.',
    concept: 'HMI and PLC work together: the controller computes the state, the HMI only displays it.',
    hints: ['MOV(0,Pump_State); then XIC(Pump)MOV(1,Pump_State); then XIC(Overload)MOV(2,Pump_State); - later rungs win.', 'States: 0=Off:gray;1=Running:green;2=Overload:red', 'START -> HMI_Start, STOP -> HMI_Stop.'],
    req: ['Ladder: Pump_State 0/1/2', 'Multistate Pump_State: Off / Running / Overload', 'START -> HMI_Start, STOP -> HMI_Stop'],
    io: [['Overload', 'sens', 'Overload tripped'], ['Pump', 'motor', 'Pump']], tags: [['HMI_Start', 'BOOL', ''], ['HMI_Stop', 'BOOL', ''], ['Pump_State', 'DINT', 'Pump state for the HMI']],
    starter: '[XIC(HMI_Start),XIC(Pump)]XIO(HMI_Stop)XIO(Overload)OTE(Pump);', solution: L('[XIC(HMI_Start),XIC(Pump)]XIO(HMI_Stop)XIO(Overload)OTE(Pump);', 'MOV(0,Pump_State);', 'XIC(Pump)MOV(1,Pump_State);', 'XIC(Overload)MOV(2,Pump_State);'),
    hmiSolution: D(['Main', [O('mpb', 40, 60, { tag: 'HMI_Start', caption: 'START', color: 'green' }), O('mpb', 170, 60, { tag: 'HMI_Stop', caption: 'STOP', color: 'red' }), O('msi', 40, 130, { tag: 'Pump_State', states: '0=Off:gray;1=Running:green;2=Overload:red' })]]),
    tests: [['Off', 'wait 100;hmi_shows Pump_State Off'], ['Running', 'hmi_press HMI_Start;wait 100;expect Pump_State=1;hmi_shows Pump_State Running'], ['Overload wins', 'hmi_press HMI_Start;on Overload;wait 100;expect Pump_State=2;hmi_shows Pump_State Overload;hmi_color Pump_State red']] });

  // ===================================================================
  R.level(3, 'HMI + Ladder', 'Now you write the ladder that the screen needs, as well as the screen.');
  A({ title: 'Add HMI control to a hard-wired motor', diff: 4,
    brief: 'The fan is controlled from hard-wired Start_PB / Stop_PB (NC). Add HMI control: change the rung so momentary HMI_Start also starts it and HMI_Stop (a normally-open HMI bit) also stops it. Then build START / STOP buttons and a FAN indicator.',
    concept: 'Hard-wired and HMI commands in one seal-in - note the HMI stop is examined with XIO, the NC hard-wired stop with XIC.',
    hints: ['Add XIC(HMI_Start) as another start branch.', 'Add XIO(HMI_Stop) in series with XIC(Stop_PB).', '[XIC(Start_PB),XIC(HMI_Start),XIC(Fan)]XIC(Stop_PB)XIO(HMI_Stop)OTE(Fan);'],
    req: ['Ladder: HMI_Start starts, HMI_Stop stops', 'START -> HMI_Start, STOP -> HMI_Stop, indicator for Fan'],
    io: [['Start_PB', 'pbNO', 'Start'], ['Stop_PB', 'pbNC', 'Stop'], ['Fan', 'motor', 'Fan']], tags: [['HMI_Start', 'BOOL', 'HMI start'], ['HMI_Stop', 'BOOL', 'HMI stop']],
    starter: '[XIC(Start_PB),XIC(Fan)]XIC(Stop_PB)OTE(Fan);', solution: '[XIC(Start_PB),XIC(HMI_Start),XIC(Fan)]XIC(Stop_PB)XIO(HMI_Stop)OTE(Fan);',
    hmiSolution: D(['Main', [O('mpb', 40, 60, { tag: 'HMI_Start', caption: 'START', color: 'green' }), O('mpb', 170, 60, { tag: 'HMI_Stop', caption: 'STOP', color: 'red' }), O('ind', 300, 60, { tag: 'Fan', caption: 'FAN' })]]),
    tests: [['HMI start', 'hmi_press HMI_Start;wait 200;expect Fan=1'], ['HMI stop', 'tap Start_PB;wait 200;hmi_press HMI_Stop;wait 200;expect Fan=0'], ['Hard-wired still works', 'tap Start_PB;wait 200;expect Fan=1;tap Stop_PB;wait 200;expect Fan=0'], ['Indicator', 'hmi_has ind Fan']] });

  A({ title: 'Hand / Off / Auto from the HMI', diff: 5,
    brief: 'Three momentary buttons HAND, OFF, AUTO write HMI_Hand, HMI_Off, HMI_Auto. In ladder, each one MOVes 1, 0 or 2 into Pump_Mode. The pump runs in Hand (1) always, in Auto (2) when Level_Call is on, never in Off (0). Show the mode with a Multistate Indicator (0=OFF, 1=HAND, 2=AUTO) and the pump with an indicator.',
    concept: 'Mode selection through the HMI: commands set a mode register in the PLC, the logic uses the register.',
    hints: ['XIC(HMI_Hand)MOV(1,Pump_Mode); XIC(HMI_Off)MOV(0,Pump_Mode); XIC(HMI_Auto)MOV(2,Pump_Mode);', '[EQU(Pump_Mode,1),EQU(Pump_Mode,2)XIC(Level_Call)]OTE(Pump);', 'Multistate states: 0=OFF:gray;1=HAND:amber;2=AUTO:green'],
    req: ['Momentary HAND / OFF / AUTO -> HMI_Hand / HMI_Off / HMI_Auto', 'Ladder: Pump_Mode 0/1/2 and the pump rung', 'Multistate Pump_Mode: OFF / HAND / AUTO', 'Indicator for Pump'],
    io: [['Level_Call', 'sens', 'Level call'], ['Pump', 'motor', 'Pump']], tags: [['HMI_Hand', 'BOOL', ''], ['HMI_Off', 'BOOL', ''], ['HMI_Auto', 'BOOL', ''], ['Pump_Mode', 'DINT', '0 off / 1 hand / 2 auto']],
    starter: '', solution: L('XIC(HMI_Hand)MOV(1,Pump_Mode);', 'XIC(HMI_Off)MOV(0,Pump_Mode);', 'XIC(HMI_Auto)MOV(2,Pump_Mode);', '[EQU(Pump_Mode,1),EQU(Pump_Mode,2)XIC(Level_Call)]OTE(Pump);'),
    hmiSolution: D(['Main', [O('mpb', 40, 60, { tag: 'HMI_Hand', caption: 'HAND', color: 'amber' }), O('mpb', 170, 60, { tag: 'HMI_Off', caption: 'OFF', color: 'gray' }), O('mpb', 300, 60, { tag: 'HMI_Auto', caption: 'AUTO', color: 'green' }), O('msi', 40, 130, { tag: 'Pump_Mode', states: '0=OFF:gray;1=HAND:amber;2=AUTO:green' }), O('ind', 220, 130, { tag: 'Pump', caption: 'PUMP' })]]),
    tests: [['Hand runs the pump', 'hmi_press HMI_Hand;wait 100;expect Pump=1;hmi_shows Pump_Mode HAND'], ['Auto follows the level', 'hmi_press HMI_Auto;wait 100;expect Pump=0;on Level_Call;wait 100;expect Pump=1;hmi_shows Pump_Mode AUTO'], ['Off', 'hmi_press HMI_Hand;hmi_press HMI_Off;wait 100;expect Pump=0;hmi_shows Pump_Mode OFF'], ['Pump indicator', 'hmi_has ind Pump']] });

  A({ title: 'Batch size from the HMI', diff: 6,
    brief: 'A real conveyor (machine view) delivers boxes to an operator at the end. Batch_Size (entered on the HMI, limits 1-20) sets how many boxes per batch: MOV it into Box_Count.PRE. START / STOP / RESET buttons (HMI_Start / HMI_Stop / HMI_Reset) control the line, which stops when the batch is complete. Show Box_Count.ACC on a Numeric Display and a "BATCH DONE" indicator for Box_Count.DN.',
    concept: 'Operator-entered values feed instruction parameters - with the HMI limits guarding the range.',
    hints: ['MOV(Batch_Size,Box_Count.PRE); then XIC(PE_End)CTU(Box_Count,5,0);', '[XIC(HMI_Start),XIC(Conveyor)]XIO(HMI_Stop)XIO(Box_Count.DN)OTE(Conveyor); XIC(HMI_Reset)RES(Box_Count);', 'Numeric Entry Batch_Size min 1 max 20; Numeric Display Box_Count.ACC; Indicator Box_Count.DN.'],
    req: ['Numeric Entry Batch_Size 1-20', 'START / STOP / RESET -> HMI_Start / HMI_Stop / HMI_Reset', 'Numeric Display Box_Count.ACC', 'Indicator Box_Count.DN'],
    io: [['PE_End', 'sens', 'Box at end'], ['Conveyor', 'motor', 'Belt motor']], tags: [['Batch_Size', 'DINT', 'Boxes per batch (HMI)', 5], ['Box_Count', 'COUNTER', 'Boxes in batch'], ['HMI_Start', 'BOOL', ''], ['HMI_Stop', 'BOOL', ''], ['HMI_Reset', 'BOOL', '']],
    plant: { type: 'conveyor', map: { run: 'Conveyor', pe_end: 'PE_End' }, cfg: { end: 'stop', takeAway: 1500, feed: { every: 2000, first: 300 }, sensors: [{ role: 'pe_end', x: 95 }] } },
    starter: '', solution: L('MOV(Batch_Size,Box_Count.PRE);', '[XIC(HMI_Start),XIC(Conveyor)]XIO(HMI_Stop)XIO(Box_Count.DN)OTE(Conveyor);', 'XIC(PE_End)CTU(Box_Count,5,0);', 'XIC(HMI_Reset)RES(Box_Count);'),
    hmiSolution: D(['Main', [O('ne', 40, 50, { tag: 'Batch_Size', caption: 'Batch size', min: 1, max: 20 }), O('mpb', 40, 110, { tag: 'HMI_Start', caption: 'START', color: 'green' }), O('mpb', 170, 110, { tag: 'HMI_Stop', caption: 'STOP', color: 'red' }), O('mpb', 300, 110, { tag: 'HMI_Reset', caption: 'RESET', color: 'gray' }), O('nd', 40, 180, { tag: 'Box_Count.ACC', caption: 'Boxes' }), O('ind', 200, 180, { tag: 'Box_Count.DN', caption: 'BATCH DONE', onColor: 'amber' })]]),
    tests: [['A batch of 3 from the HMI', 'hmi_enter Batch_Size=3;hmi_press HMI_Start;wait 16000;expect M.delivered=3;expect D.Conveyor=0'], ['Limits refuse 50', 'hmi_enter Batch_Size=50;expect Batch_Size=5'], ['Displays', 'hmi_has nd Box_Count.ACC;hmi_has ind Box_Count.DN;hmi_has mpb HMI_Reset']] });

  // ===================================================================
  R.level(4, 'Alarms', 'Alarm banners tell the operator what is wrong. Acknowledge buttons tell the PLC the operator has seen it.');
  A({ title: 'High level alarm banner', diff: 3,
    brief: 'The ladder sets High_Level_Alm when the tank is too full. Add an Alarm Banner triggered by High_Level_Alm with the message "HIGH LEVEL IN TANK 1".',
    concept: 'An alarm banner stays hidden until its trigger bit is on.',
    hints: ['Alarm Banner: Trigger tag High_Level_Alm.', 'Message: HIGH LEVEL IN TANK 1.', 'Go Online and set High_Level_LS in the I/O Simulator.'],
    req: ['Alarm Banner High_Level_Alm, message contains HIGH LEVEL'],
    io: [['High_Level_LS', 'sens', 'High level switch']], tags: [['High_Level_Alm', 'BOOL', 'High level alarm']],
    starter: 'XIC(High_Level_LS)OTE(High_Level_Alm);', solution: 'XIC(High_Level_LS)OTE(High_Level_Alm);',
    hmiSolution: D(['Main', [O('alm', 40, 40, { tag: 'High_Level_Alm', caption: 'HIGH LEVEL IN TANK 1' })]]),
    tests: [['Banner configured', 'hmi_has alm High_Level_Alm caption~HIGH_LEVEL']] });

  A({ title: 'Alarm with acknowledge', diff: 5,
    brief: 'Low_Oil latches Oil_Alarm and sounds Alarm_Horn. The operator acknowledges from the banner: give the banner an Acknowledge tag HMI_Ack. In ladder, HMI_Ack silences the horn (latch Oil_Acked); the alarm itself clears only when Low_Oil is off AND it has been acknowledged. A new alarm sounds the horn again.',
    concept: 'Acknowledge vs reset: ack silences, the condition clearing resets.',
    hints: ['XIC(Low_Oil)OTL(Oil_Alarm); XIC(Oil_Alarm)XIC(HMI_Ack)OTL(Oil_Acked);', 'XIO(Low_Oil)XIC(Oil_Acked)[OTU(Oil_Alarm),OTU(Oil_Acked)]; XIC(Oil_Alarm)XIO(Oil_Acked)OTE(Alarm_Horn);', 'Banner: trigger Oil_Alarm, Acknowledge tag HMI_Ack.'],
    req: ['Alarm Banner Oil_Alarm with ack tag HMI_Ack', 'Ladder: ack silences, alarm clears when healthy and acknowledged'],
    io: [['Low_Oil', 'sens', 'Low oil switch'], ['Alarm_Horn', 'horn', 'Horn']], tags: [['Oil_Alarm', 'BOOL', 'Low oil alarm'], ['Oil_Acked', 'BOOL', 'Acknowledged'], ['HMI_Ack', 'BOOL', 'HMI acknowledge']],
    starter: 'XIC(Low_Oil)OTL(Oil_Alarm);', solution: L('XIC(Low_Oil)OTL(Oil_Alarm);', 'XIC(Oil_Alarm)XIC(HMI_Ack)OTL(Oil_Acked);', 'XIO(Low_Oil)XIC(Oil_Acked)[OTU(Oil_Alarm),OTU(Oil_Acked)];', 'XIC(Oil_Alarm)XIO(Oil_Acked)OTE(Alarm_Horn);'),
    hmiSolution: D(['Main', [O('alm', 40, 40, { tag: 'Oil_Alarm', caption: 'LOW OIL', ackTag: 'HMI_Ack' })]]),
    tests: [['Horn on alarm', 'on Low_Oil;wait 100;expect Alarm_Horn=1'], ['Ack silences, alarm stays while low', 'on Low_Oil;wait 100;hmi_ack HMI_Ack;expect Alarm_Horn=0;expect Oil_Alarm=1'], ['Clears when healthy and acked', 'on Low_Oil;wait 100;hmi_ack HMI_Ack;off Low_Oil;wait 100;expect Oil_Alarm=0'], ['Not acked: stays after clearing', 'on Low_Oil;wait 100;off Low_Oil;wait 100;expect Oil_Alarm=1;expect Alarm_Horn=1']] });

  A({ title: 'Two alarms, one screen', diff: 4,
    brief: 'Add two Alarm Banners: "LOW AIR PRESSURE" for Low_Air_Alm and "MOTOR OVERLOAD" for OL_Alm, each acknowledged with HMI_Ack. Also add an indicator for Any_Alarm (on colour red).',
    concept: 'Each alarm gets its own clear message - "Fault" on its own tells the operator nothing.',
    hints: ['Two banners, one per trigger tag.', 'Both can use HMI_Ack as the acknowledge tag.', 'Indicator: Any_Alarm, on colour red.'],
    req: ['Banner LOW AIR PRESSURE -> Low_Air_Alm (ack HMI_Ack)', 'Banner MOTOR OVERLOAD -> OL_Alm (ack HMI_Ack)', 'Indicator Any_Alarm, red'],
    io: [['Low_Air', 'sens', 'Low air'], ['Overload', 'sens', 'Overload']], tags: [['Low_Air_Alm', 'BOOL', ''], ['OL_Alm', 'BOOL', ''], ['Any_Alarm', 'BOOL', ''], ['HMI_Ack', 'BOOL', 'HMI acknowledge']],
    starter: L('XIC(Low_Air)OTE(Low_Air_Alm);', 'XIC(Overload)OTE(OL_Alm);', '[XIC(Low_Air_Alm),XIC(OL_Alm)]OTE(Any_Alarm);'), solution: L('XIC(Low_Air)OTE(Low_Air_Alm);', 'XIC(Overload)OTE(OL_Alm);', '[XIC(Low_Air_Alm),XIC(OL_Alm)]OTE(Any_Alarm);'),
    hmiSolution: D(['Main', [O('alm', 20, 30, { tag: 'Low_Air_Alm', caption: 'LOW AIR PRESSURE', ackTag: 'HMI_Ack' }), O('alm', 20, 75, { tag: 'OL_Alm', caption: 'MOTOR OVERLOAD', ackTag: 'HMI_Ack' }), O('ind', 20, 130, { tag: 'Any_Alarm', caption: 'ALARM', onColor: 'red' })]]),
    tests: [['Low air banner', 'hmi_has alm Low_Air_Alm caption~LOW_AIR ackTag=HMI_Ack'], ['Overload banner', 'hmi_has alm OL_Alm caption~OVERLOAD ackTag=HMI_Ack'], ['Any alarm indicator', 'on Overload;wait 100;hmi_color Any_Alarm red']] });

  // ===================================================================
  R.level(5, 'Navigation', 'Real HMIs have several displays. Goto Display buttons move between them.');
  A({ title: 'A setup display', diff: 4,
    brief: 'Add a second display called Setup (use "+ Display"). Put a Numeric Entry for Speed_SP (0-100) on Setup. Main needs a Goto Display button that opens Setup, and Setup needs one that goes back to Main. Main also shows Speed_SP on a Numeric Display.',
    concept: 'Keep the main display for running the machine; put settings on their own display.',
    hints: ['"+ Display" on the HMI tabs adds a screen; name it Setup.', 'Goto Display button: Display to open = Setup. On Setup another one opens Main.', 'Numeric Entry Speed_SP on Setup (min 0, max 100), Numeric Display Speed_SP on Main.'],
    req: ['Display named Setup', 'Goto Setup on Main, Goto Main on Setup', 'Numeric Entry Speed_SP 0-100 on Setup', 'Numeric Display Speed_SP on Main'],
    io: [['Run_SS', 'sw', 'Run'], ['Drive_Ref', 'aout', 'Drive speed reference']], tags: [['Speed_SP', 'REAL', 'Speed setpoint %', 50]],
    starter: L('XIC(Run_SS)MOV(Speed_SP,Drive_Ref);', 'XIO(Run_SS)MOV(0.0,Drive_Ref);'), solution: L('XIC(Run_SS)MOV(Speed_SP,Drive_Ref);', 'XIO(Run_SS)MOV(0.0,Drive_Ref);'),
    hmiSolution: D(['Main', [O('nd', 40, 60, { tag: 'Speed_SP', caption: 'Speed', units: '%' }), O('goto', 40, 340, { caption: 'Setup', target: 'Setup' })]], ['Setup', [O('ne', 40, 60, { tag: 'Speed_SP', caption: 'Speed SP', min: 0, max: 100 }), O('goto', 40, 340, { caption: 'Main', target: 'Main' })]]),
    tests: [['Setup display exists', 'hmi_screen Setup'], ['Navigation both ways', 'hmi_nav Main Setup;hmi_nav Setup Main'], ['Entry on Setup with limits', 'hmi_has ne Speed_SP screen=Setup min=0 max=100'], ['Display on Main', 'hmi_has nd Speed_SP screen=Main'], ['It drives the speed', 'hmi_enter Speed_SP=75;on Run_SS;wait 100;expect Drive_Ref=75']] });

  A({ title: 'Overview, tank and alarm displays', diff: 5,
    brief: 'Make three displays: Main (overview), Tank and Alarms. Main has Goto buttons to both others; each of them has a Goto back to Main. Tank shows a Bar Graph of Tank_Pct (0-100). Alarms has an Alarm Banner for High_Alm ("HIGH LEVEL"). Main shows an indicator for High_Alm (red).',
    concept: 'A display hierarchy: an overview with drill-down displays.',
    hints: ['Add displays named Tank and Alarms.', 'Main: Goto Tank, Goto Alarms. Tank and Alarms: Goto Main.', 'The tests also check which display each object is on.'],
    req: ['Displays Main, Tank, Alarms with Goto buttons', 'Bar Graph Tank_Pct on Tank', 'Alarm Banner High_Alm on Alarms', 'Indicator High_Alm (red) on Main'],
    io: [['Level_Raw', 'ain', 'Level transmitter']], tags: [['Tank_Pct', 'REAL', 'Level %'], ['High_Alm', 'BOOL', 'High level alarm']],
    starter: L('SCP(Level_Raw,0,32767,0.0,100.0,Tank_Pct);', 'GRT(Tank_Pct,90.0)OTE(High_Alm);'), solution: L('SCP(Level_Raw,0,32767,0.0,100.0,Tank_Pct);', 'GRT(Tank_Pct,90.0)OTE(High_Alm);'),
    hmiSolution: D(['Main', [O('ind', 40, 60, { tag: 'High_Alm', caption: 'HIGH', onColor: 'red' }), O('goto', 40, 340, { caption: 'Tank', target: 'Tank' }), O('goto', 170, 340, { caption: 'Alarms', target: 'Alarms' })]], ['Tank', [O('bar', 40, 60, { tag: 'Tank_Pct', caption: 'Level', min: 0, max: 100 }), O('goto', 40, 340, { caption: 'Main', target: 'Main' })]], ['Alarms', [O('alm', 40, 60, { tag: 'High_Alm', caption: 'HIGH LEVEL' }), O('goto', 40, 340, { caption: 'Main', target: 'Main' })]]),
    tests: [['Displays', 'hmi_screen Tank;hmi_screen Alarms'], ['Navigation', 'hmi_nav Main Tank;hmi_nav Main Alarms;hmi_nav Tank Main;hmi_nav Alarms Main'], ['Objects on the right displays', 'hmi_has bar Tank_Pct screen=Tank;hmi_has alm High_Alm screen=Alarms caption~HIGH;hmi_has ind High_Alm screen=Main onColor=red']] });

  // ===================================================================
  R.level(6, 'HMI Projects', 'Complete operator interfaces for the virtual machines: ladder and screens together.');
  A({ title: 'Packing line operator station', diff: 7,
    brief: 'The packing line ladder is written (look at the tags). Build its HMI on one display: START / STOP / RESET (HMI_Start, HMI_Stop, HMI_Reset); a Multistate for Line_State (0=Stopped gray, 1=Running green, 2=Jammed red, 3=Batch done amber); a Numeric Display of Box_Count.ACC; a Numeric Entry for Batch_Size (1-20); and an Alarm Banner for Jam_Alarm ("CONVEYOR JAM").',
    concept: 'A real operator station: commands, state, counts, a setpoint and an alarm - all wired to one program.',
    hints: ['Look at Line_State in the ladder to see which number means what.', 'Five kinds of object - check the requirement list as you go.', 'Test it online: jam a box in the machine view and RESET from your HMI.'],
    req: ['START / STOP / RESET buttons', 'Multistate Line_State: Stopped / Running / Jammed / Batch done', 'Numeric Display Box_Count.ACC', 'Numeric Entry Batch_Size 1-20', 'Alarm Banner Jam_Alarm "CONVEYOR JAM"'],
    io: [['PE_Jam', 'sens', 'Jam eye'], ['PE_End', 'sens', 'Box at end'], ['Conveyor', 'motor', 'Belt motor']],
    tags: [['HMI_Start', 'BOOL', ''], ['HMI_Stop', 'BOOL', ''], ['HMI_Reset', 'BOOL', ''], ['Run_Latch', 'BOOL', 'Line running'], ['Jam_Timer', 'TIMER', ''], ['Jam_Alarm', 'BOOL', 'Jam alarm'], ['Box_Count', 'COUNTER', 'Batch count'], ['Batch_Size', 'DINT', 'Boxes per batch', 6], ['Line_State', 'DINT', '0 stopped 1 running 2 jammed 3 batch done']],
    plant: { type: 'conveyor', map: { run: 'Conveyor', jam: 'PE_Jam', end: 'PE_End' }, cfg: { end: 'stop', takeAway: 1500, feed: { every: 2000, first: 300 }, sensors: [{ role: 'jam', x: 50 }, { role: 'end', x: 95 }], jamAt: 50 } },
    starter: L('MOV(Batch_Size,Box_Count.PRE);', '[XIC(HMI_Start),XIC(Run_Latch)]XIO(HMI_Stop)XIO(Jam_Alarm)XIO(Box_Count.DN)OTE(Run_Latch);', 'XIC(Run_Latch)OTE(Conveyor);', 'XIC(Conveyor)XIC(PE_Jam)TON(Jam_Timer,1500,0);', 'XIC(Jam_Timer.DN)OTL(Jam_Alarm);', 'XIC(HMI_Reset)[OTU(Jam_Alarm),RES(Box_Count)];', 'XIC(PE_End)CTU(Box_Count,6,0);', 'MOV(0,Line_State);', 'XIC(Run_Latch)MOV(1,Line_State);', 'XIC(Box_Count.DN)MOV(3,Line_State);', 'XIC(Jam_Alarm)MOV(2,Line_State);'),
    solution: L('MOV(Batch_Size,Box_Count.PRE);', '[XIC(HMI_Start),XIC(Run_Latch)]XIO(HMI_Stop)XIO(Jam_Alarm)XIO(Box_Count.DN)OTE(Run_Latch);', 'XIC(Run_Latch)OTE(Conveyor);', 'XIC(Conveyor)XIC(PE_Jam)TON(Jam_Timer,1500,0);', 'XIC(Jam_Timer.DN)OTL(Jam_Alarm);', 'XIC(HMI_Reset)[OTU(Jam_Alarm),RES(Box_Count)];', 'XIC(PE_End)CTU(Box_Count,6,0);', 'MOV(0,Line_State);', 'XIC(Run_Latch)MOV(1,Line_State);', 'XIC(Box_Count.DN)MOV(3,Line_State);', 'XIC(Jam_Alarm)MOV(2,Line_State);'),
    hmiSolution: D(['Main', [O('txt', 20, 28, { caption: 'Packing Line', size: 18 }), O('mpb', 20, 70, { tag: 'HMI_Start', caption: 'START', color: 'green' }), O('mpb', 150, 70, { tag: 'HMI_Stop', caption: 'STOP', color: 'red' }), O('mpb', 280, 70, { tag: 'HMI_Reset', caption: 'RESET', color: 'gray' }), O('msi', 20, 140, { tag: 'Line_State', states: '0=Stopped:gray;1=Running:green;2=Jammed:red;3=Batch done:amber' }), O('nd', 200, 140, { tag: 'Box_Count.ACC', caption: 'Boxes' }), O('ne', 360, 140, { tag: 'Batch_Size', caption: 'Batch', min: 1, max: 20 }), O('alm', 20, 340, { tag: 'Jam_Alarm', caption: 'CONVEYOR JAM' })]]),
    tests: [['Run a batch of 4 from the HMI', 'hmi_enter Batch_Size=4;hmi_press HMI_Start;wait 1000;hmi_shows Line_State Running;wait 16000;expect M.delivered=4;hmi_shows Line_State Batch_done'], ['Jam shows, RESET recovers', 'hmi_press HMI_Start;act jam;wait 6000;hmi_shows Line_State Jammed;act unjam;hmi_press HMI_Reset;hmi_press HMI_Start;wait 1000;hmi_shows Line_State Running'], ['Alarm banner and displays', 'hmi_has alm Jam_Alarm caption~JAM;hmi_has nd Box_Count.ACC;hmi_has ne Batch_Size min=1 max=20']] });

  A({ title: 'Tank station HMI', diff: 7,
    brief: 'A tank with a level transmitter and a fill valve. Write the ladder AND the HMI: scale Tank_Raw to Tank_Pct; in Auto (maintained AUTO button -> Auto_Mode) fill below Start_Lvl and stop at Stop_Lvl (both entered on the HMI, 0-100); in Manual, a momentary FILL button (HMI_Fill) opens the valve while held. High_Alm above 90 %. HMI: AUTO button, FILL button, Bar Graph and Numeric Display of Tank_Pct, two entries, a FILL VALVE indicator and a "HIGH LEVEL" banner.',
    concept: 'A full single-loop operator interface with mode, manual control, setpoints and an alarm.',
    hints: ['SCP(Tank_Raw,0,32767,0.0,100.0,Tank_Pct); GRT(Tank_Pct,90.0)OTE(High_Alm);', '[XIC(Auto_Mode)[LES(Tank_Pct,Start_Lvl),XIC(Fill_Valve)LES(Tank_Pct,Stop_Lvl)],XIO(Auto_Mode)XIC(HMI_Fill)]OTE(Fill_Valve);', 'HMI: tpb Auto_Mode, mpb HMI_Fill, bar + nd Tank_Pct, ne Start_Lvl and Stop_Lvl (0-100), ind Fill_Valve, alm High_Alm.'],
    req: ['Ladder: scaling, auto with entered levels, manual fill, high alarm', 'Maintained AUTO -> Auto_Mode; momentary FILL -> HMI_Fill', 'Bar Graph and Numeric Display Tank_Pct', 'Entries Start_Lvl and Stop_Lvl, 0-100', 'Indicator Fill_Valve; banner High_Alm'],
    io: [['Tank_Raw', 'ain', 'Level transmitter'], ['Fill_Valve', 'valve', 'Fill valve']],
    tags: [['Tank_Pct', 'REAL', 'Level %'], ['Auto_Mode', 'BOOL', 'Auto (HMI)'], ['HMI_Fill', 'BOOL', 'Manual fill (HMI)'], ['Start_Lvl', 'REAL', 'Auto start level %', 30], ['Stop_Lvl', 'REAL', 'Auto stop level %', 70], ['High_Alm', 'BOOL', 'High level alarm']],
    plant: { type: 'tank', map: { fill: 'Fill_Valve', lt: 'Tank_Raw' }, cfg: { level0: 50, demand: 3, inlets: [{ role: 'fill', rate: 8, label: 'Supply' }], lt: {} } },
    starter: '', solution: L('SCP(Tank_Raw,0,32767,0.0,100.0,Tank_Pct);', 'GRT(Tank_Pct,90.0)OTE(High_Alm);', '[XIC(Auto_Mode)[LES(Tank_Pct,Start_Lvl),XIC(Fill_Valve)LES(Tank_Pct,Stop_Lvl)],XIO(Auto_Mode)XIC(HMI_Fill)]OTE(Fill_Valve);'),
    hmiSolution: D(['Main', [O('tpb', 20, 40, { tag: 'Auto_Mode', caption: 'AUTO', color: 'amber' }), O('mpb', 150, 40, { tag: 'HMI_Fill', caption: 'FILL', color: 'blue' }), O('bar', 300, 40, { tag: 'Tank_Pct', caption: 'Level', min: 0, max: 100 }), O('nd', 380, 40, { tag: 'Tank_Pct', caption: 'Level', decimals: 1, units: '%' }), O('ne', 20, 120, { tag: 'Start_Lvl', caption: 'Start %', min: 0, max: 100 }), O('ne', 20, 170, { tag: 'Stop_Lvl', caption: 'Stop %', min: 0, max: 100 }), O('ind', 380, 100, { tag: 'Fill_Valve', caption: 'FILL VALVE' }), O('alm', 20, 340, { tag: 'High_Alm', caption: 'HIGH LEVEL' })]]),
    tests: [['Auto holds between the entered levels', 'hmi_enter Start_Lvl=40;hmi_enter Stop_Lvl=60;hmi_toggle Auto_Mode;wait 40000;expect M.level>=37;expect M.level<=63;wait 8000;expect M.level>=37;expect M.level<=63;expect M.overflowMs=0'], ['Manual fill while held', 'hmi_hold HMI_Fill;wait 2000;expect Fill_Valve=1;hmi_release HMI_Fill;wait 100;expect Fill_Valve=0'], ['High alarm', 'hmi_hold HMI_Fill;wait 15000;expect High_Alm=1;hmi_has alm High_Alm caption~HIGH'], ['Objects', 'hmi_has bar Tank_Pct;hmi_has nd Tank_Pct;hmi_has ne Start_Lvl min=0 max=100;hmi_has ne Stop_Lvl min=0 max=100;hmi_has ind Fill_Valve']] });

  A({ title: 'Oven HMI', diff: 8,
    brief: 'Final HMI project on the oven. Ladder: scale Oven_Raw (0-400 \u00b0C) to Oven_Temp; with Oven_On (maintained HMI button) hold Temp_SP \u00b15 (SP_Lo/SP_Hi); latch Trip_Alm at 250 \u00b0C (heater off), HMI_Reset clears it only below 200 \u00b0C; Ready when within \u00b18 \u00b0C of the setpoint for 10 s. HMI: ON button, Temp_SP entry limited 50-240, temperature display (1 decimal, \u00b0C), HEATER and READY indicators, trip banner "OVER TEMPERATURE" and a RESET button.',
    concept: 'Process HMI: setpoint limits and a trip work together to keep the process safe.',
    hints: ['SUB(Temp_SP,5.0,SP_Lo); ADD(Temp_SP,5.0,SP_Hi); then the thermostat with XIC(Oven_On)XIO(Trip_Alm).', 'GEQ(Oven_Temp,250.0)OTL(Trip_Alm); XIC(HMI_Reset)LES(Oven_Temp,200.0)OTU(Trip_Alm);', 'SUB(Oven_Temp,Temp_SP,Dev); LIM(-8.0,Dev,8.0)TON(Ready_Timer,10000,0); XIC(Ready_Timer.DN)OTE(Ready);'],
    req: ['Ladder: scaling, thermostat, trip with safe reset, ready', 'Maintained ON -> Oven_On; momentary RESET -> HMI_Reset', 'Numeric Entry Temp_SP 50-240', 'Display Oven_Temp 1 decimal, units \u00b0C', 'Indicators Heater and Ready; banner Trip_Alm'],
    io: [['Oven_Raw', 'ain', 'Temperature transmitter'], ['Heater', 'valve', 'Heater contactor']],
    tags: [['Oven_Temp', 'REAL', 'Temperature \u00b0C'], ['Oven_On', 'BOOL', 'Oven on (HMI)'], ['HMI_Reset', 'BOOL', 'Reset (HMI)'], ['Temp_SP', 'REAL', 'Setpoint \u00b0C', 180], ['SP_Lo', 'REAL', ''], ['SP_Hi', 'REAL', ''], ['Trip_Alm', 'BOOL', 'Over-temperature trip'], ['Dev', 'REAL', 'Temp - SP'], ['Ready_Timer', 'TIMER', ''], ['Ready', 'BOOL', 'At temperature']],
    plant: { type: 'oven', map: { heat: 'Heater', tt: 'Oven_Raw' }, cfg: { sp: 180 } },
    starter: '', solution: L('SCP(Oven_Raw,0,32767,0.0,400.0,Oven_Temp);', 'SUB(Temp_SP,5.0,SP_Lo);', 'ADD(Temp_SP,5.0,SP_Hi);', 'GEQ(Oven_Temp,250.0)OTL(Trip_Alm);', 'XIC(HMI_Reset)LES(Oven_Temp,200.0)OTU(Trip_Alm);', '[LES(Oven_Temp,SP_Lo),XIC(Heater)]XIC(Oven_On)XIO(Trip_Alm)LES(Oven_Temp,SP_Hi)OTE(Heater);', 'SUB(Oven_Temp,Temp_SP,Dev);', 'LIM(-8.0,Dev,8.0)TON(Ready_Timer,10000,0);', 'XIC(Ready_Timer.DN)OTE(Ready);'),
    hmiSolution: D(['Main', [O('tpb', 20, 40, { tag: 'Oven_On', caption: 'ON', color: 'green' }), O('mpb', 150, 40, { tag: 'HMI_Reset', caption: 'RESET', color: 'gray' }), O('ne', 20, 110, { tag: 'Temp_SP', caption: 'Setpoint', min: 50, max: 240 }), O('nd', 200, 110, { tag: 'Oven_Temp', caption: 'Temp', decimals: 1, units: '\u00b0C' }), O('ind', 20, 170, { tag: 'Heater', caption: 'HEATER', onColor: 'amber' }), O('ind', 150, 170, { tag: 'Ready', caption: 'READY' }), O('alm', 20, 340, { tag: 'Trip_Alm', caption: 'OVER TEMPERATURE', ackTag: '' })]]),
    tests: [['Heats to the entered setpoint and goes Ready', 'hmi_enter Temp_SP=150;hmi_toggle Oven_On;wait 100000;expect M.temp>=140;expect M.temp<=162;expect Ready=1'], ['Setpoint limits refuse 300', 'hmi_enter Temp_SP=300;expect Temp_SP=180;hmi_has ne Temp_SP min=50 max=240'], ['Objects', 'hmi_has nd Oven_Temp decimals=1;hmi_has ind Heater;hmi_has ind Ready;hmi_has alm Trip_Alm caption~TEMPERATURE;hmi_has mpb HMI_Reset']] });

  if (typeof module !== 'undefined') module.exports = R;
})(typeof window !== 'undefined' ? window : globalThis);
