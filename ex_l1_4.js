(function (G) {
  const X = G.LLX, A = X.add.bind(X);

  // ======================= LEVEL 1 =======================
  X.level(1, 'Contacts & Coils', 'XIC, XIO, OTE. How field devices map to bits.');

  A({ title: 'Your first rung: pushbutton lamp', diff: 1,
    brief: 'Turn on Test_Lamp while the Test_PB pushbutton is held. Release it and the lamp goes off.',
    concept: 'XIC (Examine If Closed) is true when its bit is 1. OTE (Output Energize) writes the rung condition to its bit every scan.',
    hints: ['A rung reads left to right: conditions first, output last.', 'Use XIC on the input and OTE on the output.', 'XIC(Test_PB)OTE(Test_Lamp);'],
    io: [['Test_PB', 'pbNO', 'Lamp test pushbutton'], ['Test_Lamp', 'lamp', 'Lamp test indicator', { color: 'white' }]],
    solution: 'XIC(Test_PB)OTE(Test_Lamp);',
    tests: [['Lamp off at rest', 'wait 100;expect Test_Lamp=0'], ['Lamp on while pressed', 'press Test_PB;wait 100;expect Test_Lamp=1'], ['Lamp off when released', 'press Test_PB;wait 100;release Test_PB;wait 100;expect Test_Lamp=0']] });

  A({ title: 'Selector switch runs a fan', diff: 1,
    brief: 'A two-position selector switch (Fan_SS) is a maintained device: it stays where you put it. Run Exhaust_Fan whenever the switch is ON.',
    concept: 'Maintained devices (selector switches) hold their state; momentary devices (pushbuttons) spring back.',
    hints: ['Same pattern as the last rung.', 'The switch drives an XIC.', 'XIC(Fan_SS)OTE(Exhaust_Fan);'],
    io: [['Fan_SS', 'sw', 'Fan selector switch'], ['Exhaust_Fan', 'motor', 'Exhaust fan starter']],
    solution: 'XIC(Fan_SS)OTE(Exhaust_Fan);',
    tests: [['Fan off with switch OFF', 'wait 100;expect Exhaust_Fan=0'], ['Fan on with switch ON', 'on Fan_SS;wait 100;expect Exhaust_Fan=1'], ['Fan stops when switched OFF', 'on Fan_SS;wait 100;off Fan_SS;wait 100;expect Exhaust_Fan=0']] });

  A({ title: 'Door closed indicator', diff: 1,
    brief: 'A limit switch (Door_LS) closes when the cabinet door is shut. Light the green Door_Closed lamp when the door is shut.',
    concept: 'Sensors and limit switches are just bits to the PLC. A closed contact = 1.',
    hints: ['The limit switch is 1 when the door is shut.', 'XIC on the limit switch.', 'XIC(Door_LS)OTE(Door_Closed);'],
    io: [['Door_LS', 'sens', 'Door limit switch (closed = door shut)'], ['Door_Closed', 'lamp', 'Door closed lamp', { color: 'green' }]],
    solution: 'XIC(Door_LS)OTE(Door_Closed);',
    tests: [['Lamp off with door open', 'wait 100;expect Door_Closed=0'], ['Lamp on with door shut', 'on Door_LS;wait 100;expect Door_Closed=1']] });

  A({ title: 'XIO: lamp when NOT pressed', diff: 1,
    brief: 'Ready_Lamp must be ON at rest and turn OFF while Busy_PB is pressed.',
    concept: 'XIO (Examine If Open) is the opposite of XIC: it is true when its bit is 0.',
    hints: ['You want the rung true when the bit is 0.', 'Use XIO.', 'XIO(Busy_PB)OTE(Ready_Lamp);'],
    io: [['Busy_PB', 'pbNO', 'Busy pushbutton'], ['Ready_Lamp', 'lamp', 'Ready lamp', { color: 'green' }]],
    solution: 'XIO(Busy_PB)OTE(Ready_Lamp);',
    tests: [['Lamp on at rest', 'wait 100;expect Ready_Lamp=1'], ['Lamp off while pressed', 'press Busy_PB;wait 100;expect Ready_Lamp=0'], ['Lamp back on after release', 'press Busy_PB;wait 100;release Busy_PB;wait 100;expect Ready_Lamp=1']] });

  A({ title: 'Door OPEN warning', diff: 1,
    brief: 'Using the same door switch (closed = door shut), turn on the amber Door_Open_Lamp when the door is open.',
    concept: 'The instruction you pick depends on what the bit means, not on what you want to call the lamp.',
    hints: ['Door open means Door_LS = 0.', 'Which instruction is true for a 0 bit?', 'XIO(Door_LS)OTE(Door_Open_Lamp);'],
    io: [['Door_LS', 'sens', 'Door limit switch (closed = door shut)'], ['Door_Open_Lamp', 'lamp', 'Door open warning', { color: 'amber' }]],
    solution: 'XIO(Door_LS)OTE(Door_Open_Lamp);',
    tests: [['Lamp on with door open', 'wait 100;expect Door_Open_Lamp=1'], ['Lamp off with door shut', 'on Door_LS;wait 100;expect Door_Open_Lamp=0']] });

  A({ title: 'Normally-closed stop button', diff: 2,
    brief: 'Stop buttons are wired normally closed (N.C.) for safety: the input is 1 when NOT pressed and 0 when pressed (or when a wire breaks). Turn on Healthy_Lamp while the Stop_PB is NOT being pressed.',
    concept: 'N.C. field wiring inverts the logic. A healthy N.C. stop reads 1, so you examine it with XIC.',
    hints: ['Watch the Stop_PB input LED: it is lit at rest.', 'At rest the bit is 1, so XIC is true.', 'XIC(Stop_PB)OTE(Healthy_Lamp);'],
    io: [['Stop_PB', 'pbNC', 'Stop pushbutton (N.C.)'], ['Healthy_Lamp', 'lamp', 'Stop circuit healthy', { color: 'green' }]],
    solution: 'XIC(Stop_PB)OTE(Healthy_Lamp);',
    tests: [['Lamp on at rest', 'wait 100;expect Healthy_Lamp=1'], ['Lamp off while Stop pressed', 'press Stop_PB;wait 100;expect Healthy_Lamp=0']] });

  A({ title: 'Two rungs, two outputs', diff: 2,
    brief: 'Run_SS turns on both the Pump_Motor and the green Pump_Running lamp. Write two rungs, one per output.',
    concept: 'Every output gets its own rung (for now). The PLC scans rungs top to bottom, every scan.',
    hints: ['Add a second rung with the Rung button.', 'Both rungs start with XIC(Run_SS).', 'XIC(Run_SS)OTE(Pump_Motor);  XIC(Run_SS)OTE(Pump_Running);'],
    io: [['Run_SS', 'sw', 'Pump run selector'], ['Pump_Motor', 'motor', 'Pump motor starter'], ['Pump_Running', 'lamp', 'Pump running lamp', { color: 'green' }]],
    solution: 'XIC(Run_SS)OTE(Pump_Motor);\nXIC(Run_SS)OTE(Pump_Running);',
    tests: [['Both off', 'wait 100;expect Pump_Motor=0;expect Pump_Running=0'], ['Both on', 'on Run_SS;wait 100;expect Pump_Motor=1;expect Pump_Running=1']] });

  A({ title: 'Green / red status pair', diff: 2,
    brief: 'Machine_On_SS selects ON or OFF. Show the green On_Lamp when ON and the red Off_Lamp when OFF. Exactly one lamp is lit at any time.',
    concept: 'XIC and XIO on the same bit always give opposite results.',
    hints: ['One rung with XIC, one with XIO.', 'Both examine Machine_On_SS.', 'XIC(Machine_On_SS)OTE(On_Lamp);  XIO(Machine_On_SS)OTE(Off_Lamp);'],
    io: [['Machine_On_SS', 'sw', 'Machine on/off selector'], ['On_Lamp', 'lamp', 'Machine on', { color: 'green' }], ['Off_Lamp', 'lamp', 'Machine off', { color: 'red' }]],
    solution: 'XIC(Machine_On_SS)OTE(On_Lamp);\nXIO(Machine_On_SS)OTE(Off_Lamp);',
    tests: [['OFF shows red only', 'wait 100;expect On_Lamp=0;expect Off_Lamp=1'], ['ON shows green only', 'on Machine_On_SS;wait 100;expect On_Lamp=1;expect Off_Lamp=0']] });

  A({ title: 'High level alarm horn', diff: 2,
    brief: 'A float switch (High_Level_LS) closes when a tank is too full. Sound Alarm_Horn and light the red High_Level_Lamp while it is closed.',
    concept: 'Alarms are usually just a sensor examined and an output energized.',
    hints: ['Two rungs.', 'Both examine the float switch with XIC.', 'XIC(High_Level_LS)OTE(Alarm_Horn);  XIC(High_Level_LS)OTE(High_Level_Lamp);'],
    io: [['High_Level_LS', 'sens', 'High level float switch'], ['Alarm_Horn', 'horn', 'Alarm horn'], ['High_Level_Lamp', 'lamp', 'High level lamp', { color: 'red' }]],
    solution: 'XIC(High_Level_LS)OTE(Alarm_Horn);\nXIC(High_Level_LS)OTE(High_Level_Lamp);',
    tests: [['Quiet when normal', 'wait 100;expect Alarm_Horn=0;expect High_Level_Lamp=0'], ['Alarm on high level', 'on High_Level_LS;wait 100;expect Alarm_Horn=1;expect High_Level_Lamp=1']] });

  A({ title: 'Tank empty indicator', diff: 2,
    brief: 'A level probe (Liquid_Present) is 1 when liquid covers it. Light the amber Tank_Empty lamp when there is NO liquid at the probe.',
    concept: 'Think about the bit, then choose XIC or XIO.',
    hints: ['Empty means Liquid_Present = 0.', 'Use XIO.', 'XIO(Liquid_Present)OTE(Tank_Empty);'],
    io: [['Liquid_Present', 'sens', 'Low level probe (1 = liquid present)'], ['Tank_Empty', 'lamp', 'Tank empty lamp', { color: 'amber' }]],
    solution: 'XIO(Liquid_Present)OTE(Tank_Empty);',
    tests: [['Lamp on when dry', 'wait 100;expect Tank_Empty=1'], ['Lamp off with liquid', 'on Liquid_Present;wait 100;expect Tank_Empty=0']] });

  A({ title: 'Photo-eye blocked lamp', diff: 2,
    brief: 'A photo-eye (PE_Blocked) turns on when a box blocks it. Light the blue Box_Here lamp while a box is in front of the eye.',
    concept: 'Photo-eyes, prox sensors and limit switches are all discrete inputs.',
    hints: ['One rung.', 'XIC the photo-eye.', 'XIC(PE_Blocked)OTE(Box_Here);'],
    io: [['PE_Blocked', 'sens', 'Photo-eye blocked'], ['Box_Here', 'lamp', 'Box present lamp', { color: 'blue' }]],
    solution: 'XIC(PE_Blocked)OTE(Box_Here);',
    tests: [['Off when clear', 'wait 100;expect Box_Here=0'], ['On when blocked', 'on PE_Blocked;wait 100;expect Box_Here=1'], ['Off when box passes', 'on PE_Blocked;wait 100;off PE_Blocked;wait 100;expect Box_Here=0']] });

  A({ title: 'Jog button', diff: 2,
    brief: 'Jogging means the motor runs only while the button is held, for positioning. Make Jog_PB jog the Conveyor_Motor.',
    concept: 'A momentary pushbutton directly driving an output gives "hold to run" behaviour.',
    hints: ['No latching here.', 'XIC on the jog button.', 'XIC(Jog_PB)OTE(Conveyor_Motor);'],
    io: [['Jog_PB', 'pbNO', 'Jog pushbutton'], ['Conveyor_Motor', 'motor', 'Conveyor motor']],
    solution: 'XIC(Jog_PB)OTE(Conveyor_Motor);',
    tests: [['Runs while held', 'press Jog_PB;wait 500;expect Conveyor_Motor=1'], ['Stops on release', 'press Jog_PB;wait 300;release Jog_PB;wait 100;expect Conveyor_Motor=0']] });

  A({ title: 'Valve closes when switch is ON', diff: 2,
    brief: 'A spring-return valve (Bypass_Valve) must be energized (open) normally, and de-energized when the Maint_SS maintenance switch is turned ON.',
    concept: 'Outputs can follow the inverse of an input.',
    hints: ['Energized when the switch is OFF (0).', 'XIO.', 'XIO(Maint_SS)OTE(Bypass_Valve);'],
    io: [['Maint_SS', 'sw', 'Maintenance selector'], ['Bypass_Valve', 'valve', 'Bypass solenoid valve']],
    solution: 'XIO(Maint_SS)OTE(Bypass_Valve);',
    tests: [['Valve open normally', 'wait 100;expect Bypass_Valve=1'], ['Valve closed in maintenance', 'on Maint_SS;wait 100;expect Bypass_Valve=0']] });

  A({ title: 'Internal bits', diff: 3,
    brief: 'Good programs separate inputs from outputs with internal tags. Copy Start_SS into the internal BOOL Run_Request in rung 0, then drive Mixer_Motor from Run_Request in rung 1.',
    concept: 'Internal (memory) BOOL tags work like relays that have no wiring. They are created in Controller Tags.',
    hints: ['Rung 0 writes Run_Request, rung 1 reads it.', 'Run_Request is already in the tag list.', 'XIC(Start_SS)OTE(Run_Request);  XIC(Run_Request)OTE(Mixer_Motor);'],
    io: [['Start_SS', 'sw', 'Mixer start selector'], ['Mixer_Motor', 'motor', 'Mixer motor']],
    tags: [['Run_Request', 'BOOL', 'Mixer run request']],
    solution: 'XIC(Start_SS)OTE(Run_Request);\nXIC(Run_Request)OTE(Mixer_Motor);',
    tests: [['Request follows switch', 'on Start_SS;wait 100;expect Run_Request=1'], ['Motor follows request', 'on Start_SS;wait 100;expect Mixer_Motor=1'], ['All off', 'wait 100;expect Mixer_Motor=0;expect Run_Request=0']] });

  A({ title: 'Low air pressure alarm', diff: 3,
    brief: 'Low_Air_PS is a pressure switch wired N.C. that OPENS when air pressure drops too low (it reads 0 on low air). Light the red Low_Air_Lamp on low pressure.',
    concept: 'Fail-safe wiring: a broken wire looks the same as an alarm, so the PLC alarms on a wiring fault too.',
    hints: ['Low air makes the input 0.', 'Use XIO.', 'XIO(Low_Air_PS)OTE(Low_Air_Lamp);'],
    io: [['Low_Air_PS', 'sensNC', 'Air pressure OK switch (opens on low air)'], ['Low_Air_Lamp', 'lamp', 'Low air alarm', { color: 'red' }]],
    solution: 'XIO(Low_Air_PS)OTE(Low_Air_Lamp);',
    tests: [['No alarm with good air', 'wait 100;expect Low_Air_Lamp=0'], ['Alarm on low air', 'off Low_Air_PS;wait 100;expect Low_Air_Lamp=1']] });

  A({ title: 'Three sensors, three indicators', diff: 3,
    brief: 'A parts tray has three nest sensors. Light Nest1_Lamp, Nest2_Lamp and Nest3_Lamp when the matching nest has a part.',
    concept: 'Programs are built from many small, simple rungs.',
    hints: ['Three rungs.', 'One XIC/OTE pair per nest.', 'XIC(Nest1_Prox)OTE(Nest1_Lamp); ... and so on.'],
    io: [['Nest1_Prox', 'sens', 'Nest 1 part sensor'], ['Nest2_Prox', 'sens', 'Nest 2 part sensor'], ['Nest3_Prox', 'sens', 'Nest 3 part sensor'], ['Nest1_Lamp', 'lamp', 'Nest 1 full', { color: 'green' }], ['Nest2_Lamp', 'lamp', 'Nest 2 full', { color: 'green' }], ['Nest3_Lamp', 'lamp', 'Nest 3 full', { color: 'green' }]],
    solution: 'XIC(Nest1_Prox)OTE(Nest1_Lamp);\nXIC(Nest2_Prox)OTE(Nest2_Lamp);\nXIC(Nest3_Prox)OTE(Nest3_Lamp);',
    tests: [['Only nest 2', 'on Nest2_Prox;wait 100;expect Nest1_Lamp=0;expect Nest2_Lamp=1;expect Nest3_Lamp=0'], ['Nests 1 and 3', 'on Nest1_Prox;on Nest3_Prox;wait 100;expect Nest1_Lamp=1;expect Nest2_Lamp=0;expect Nest3_Lamp=1']] });

  A({ title: 'Outputs as conditions', diff: 3,
    brief: 'Horn_SS sounds the Warning_Horn. The amber Beacon must light whenever the horn is on. Use the output bit Warning_Horn as the condition for the beacon.',
    concept: 'Any bit, including an output, can be examined by XIC/XIO.',
    hints: ['Rung 1 examines Warning_Horn.', 'XIC(Warning_Horn) drives the beacon.', 'XIC(Horn_SS)OTE(Warning_Horn);  XIC(Warning_Horn)OTE(Beacon);'],
    io: [['Horn_SS', 'sw', 'Horn selector'], ['Warning_Horn', 'horn', 'Warning horn'], ['Beacon', 'lamp', 'Amber beacon', { color: 'amber' }]],
    solution: 'XIC(Horn_SS)OTE(Warning_Horn);\nXIC(Warning_Horn)OTE(Beacon);',
    tests: [['Beacon with horn', 'on Horn_SS;wait 100;expect Warning_Horn=1;expect Beacon=1'], ['Both off', 'wait 100;expect Beacon=0']] });

  A({ title: 'Scan order matters', diff: 3,
    brief: 'The starter program reads Step_Done before it is written, which delays the lamp by one scan. Re-order the rungs so Step_Done is written FIRST (rung 0) and Done_Lamp is driven after it.',
    concept: 'Rungs execute top to bottom. A bit written lower down is only seen by rungs above it on the next scan.',
    hints: ['Use Cut/Paste or retype the rungs.', 'The rung writing Step_Done goes first.', 'XIC(Cycle_SS)OTE(Step_Done);  XIC(Step_Done)OTE(Done_Lamp);'],
    io: [['Cycle_SS', 'sw', 'Cycle selector'], ['Done_Lamp', 'lamp', 'Step done lamp', { color: 'green' }]],
    tags: [['Step_Done', 'BOOL', 'Step complete bit']],
    starter: 'XIC(Step_Done)OTE(Done_Lamp);\nXIC(Cycle_SS)OTE(Step_Done);',
    solution: 'XIC(Cycle_SS)OTE(Step_Done);\nXIC(Step_Done)OTE(Done_Lamp);',
    tests: [['Lamp follows in the same scan', 'on Cycle_SS;wait 10;expect Done_Lamp=1'], ['Off', 'wait 100;expect Done_Lamp=0']] });

  A({ title: 'Inspection station status', diff: 3,
    brief: 'An inspection station has Part_Present and Label_OK sensors. Light the blue Part_Lamp when a part is present, the red No_Label_Lamp when Label_OK is off, and drive the internal bit Station_Busy from Part_Present.',
    concept: 'Combine everything from this level: XIC, XIO, internal bits, multiple rungs.',
    hints: ['Three rungs.', 'No label means Label_OK = 0.', 'XIC(Part_Present)OTE(Part_Lamp); XIO(Label_OK)OTE(No_Label_Lamp); XIC(Part_Present)OTE(Station_Busy);'],
    io: [['Part_Present', 'sens', 'Part present sensor'], ['Label_OK', 'sens', 'Label detected sensor'], ['Part_Lamp', 'lamp', 'Part present', { color: 'blue' }], ['No_Label_Lamp', 'lamp', 'No label', { color: 'red' }]],
    tags: [['Station_Busy', 'BOOL', 'Station busy']],
    solution: 'XIC(Part_Present)OTE(Part_Lamp);\nXIO(Label_OK)OTE(No_Label_Lamp);\nXIC(Part_Present)OTE(Station_Busy);',
    tests: [['Part with label', 'on Part_Present;on Label_OK;wait 100;expect Part_Lamp=1;expect No_Label_Lamp=0;expect Station_Busy=1'], ['Empty, no label', 'wait 100;expect Part_Lamp=0;expect No_Label_Lamp=1;expect Station_Busy=0']] });

  A({ title: 'Level 1 project: garage control panel', diff: 3,
    brief: 'Garage panel: Light_SS turns on Garage_Light. Overhead_Door_LS (closed = door down) shows the amber Door_Up_Lamp when the door is UP. Holding Horn_PB sounds Horn. Healthy_Lamp shows that the N.C. Panel_Stop is not pressed.',
    concept: 'Review: maintained vs momentary inputs, N.O. vs N.C. wiring, XIC vs XIO.',
    hints: ['Four independent rungs.', 'Door up means Overhead_Door_LS = 0. Panel_Stop is N.C.', 'XIC(Light_SS)OTE(Garage_Light); XIO(Overhead_Door_LS)OTE(Door_Up_Lamp); XIC(Horn_PB)OTE(Horn); XIC(Panel_Stop)OTE(Healthy_Lamp);'],
    io: [['Light_SS', 'sw', 'Light switch'], ['Overhead_Door_LS', 'sens', 'Door down limit switch'], ['Horn_PB', 'pbNO', 'Horn pushbutton'], ['Panel_Stop', 'pbNC', 'Panel stop (N.C.)'], ['Garage_Light', 'lamp', 'Garage light', { color: 'white' }], ['Door_Up_Lamp', 'lamp', 'Door up', { color: 'amber' }], ['Horn', 'horn', 'Horn'], ['Healthy_Lamp', 'lamp', 'Panel healthy', { color: 'green' }]],
    solution: 'XIC(Light_SS)OTE(Garage_Light);\nXIO(Overhead_Door_LS)OTE(Door_Up_Lamp);\nXIC(Horn_PB)OTE(Horn);\nXIC(Panel_Stop)OTE(Healthy_Lamp);',
    tests: [['At rest', 'on Overhead_Door_LS;wait 100;expect Garage_Light=0;expect Door_Up_Lamp=0;expect Horn=0;expect Healthy_Lamp=1'], ['Light on', 'on Light_SS;wait 100;expect Garage_Light=1'], ['Door up', 'off Overhead_Door_LS;wait 100;expect Door_Up_Lamp=1'], ['Horn held', 'press Horn_PB;wait 100;expect Horn=1'], ['Stop pressed', 'press Panel_Stop;wait 100;expect Healthy_Lamp=0']] });

  // ======================= LEVEL 2 =======================
  X.level(2, 'Series, Parallel & Branches', 'AND/OR logic, branches, seal-in circuits, interlocks.');

  A({ title: 'Two-hand press (AND)', diff: 2,
    brief: 'A press may only close while BOTH Left_Hand_PB and Right_Hand_PB are held. Energize Press_Valve only when both are pressed.',
    concept: 'Instructions in series = AND. Every instruction must be true for power to reach the output.',
    hints: ['Put two XICs one after another.', 'XIC, XIC, OTE.', 'XIC(Left_Hand_PB)XIC(Right_Hand_PB)OTE(Press_Valve);'],
    io: [['Left_Hand_PB', 'pbNO', 'Left palm button'], ['Right_Hand_PB', 'pbNO', 'Right palm button'], ['Press_Valve', 'valve', 'Press down valve']],
    solution: 'XIC(Left_Hand_PB)XIC(Right_Hand_PB)OTE(Press_Valve);',
    tests: [['Left only', 'press Left_Hand_PB;wait 100;expect Press_Valve=0'], ['Right only', 'press Right_Hand_PB;wait 100;expect Press_Valve=0'], ['Both', 'press Left_Hand_PB;press Right_Hand_PB;wait 100;expect Press_Valve=1']] });

  A({ title: 'Doorbell from two doors (OR)', diff: 2,
    brief: 'Ring the Doorbell when either Front_PB or Back_PB is pressed.',
    concept: 'A branch puts instructions in parallel = OR. Power can flow down either leg.',
    hints: ['Insert a Branch, then put one XIC on each leg.', 'The OTE goes after the branch closes.', '[XIC(Front_PB),XIC(Back_PB)]OTE(Doorbell);'],
    io: [['Front_PB', 'pbNO', 'Front door button'], ['Back_PB', 'pbNO', 'Back door button'], ['Doorbell', 'horn', 'Doorbell']],
    solution: '[XIC(Front_PB),XIC(Back_PB)]OTE(Doorbell);',
    tests: [['Front', 'press Front_PB;wait 100;expect Doorbell=1'], ['Back', 'press Back_PB;wait 100;expect Doorbell=1'], ['Neither', 'wait 100;expect Doorbell=0']] });

  A({ title: 'Auto fan with thermostat', diff: 2,
    brief: 'Run Cooling_Fan when Auto_SS is ON AND the Temp_High thermostat is closed.',
    concept: 'Series logic is how you add permissives (conditions that must all be met).',
    hints: ['Two conditions in series.', 'XIC(Auto_SS)XIC(Temp_High)...', 'XIC(Auto_SS)XIC(Temp_High)OTE(Cooling_Fan);'],
    io: [['Auto_SS', 'sw', 'Auto selector'], ['Temp_High', 'sens', 'Thermostat (closed = hot)'], ['Cooling_Fan', 'motor', 'Cooling fan']],
    solution: 'XIC(Auto_SS)XIC(Temp_High)OTE(Cooling_Fan);',
    tests: [['Hot but not auto', 'on Temp_High;wait 100;expect Cooling_Fan=0'], ['Auto and hot', 'on Auto_SS;on Temp_High;wait 100;expect Cooling_Fan=1'], ['Auto, cool', 'on Auto_SS;wait 100;expect Cooling_Fan=0']] });

  A({ title: 'Machine ready (AND with NOT)', diff: 3,
    brief: 'Light Ready_Lamp when Guard_Closed is on, Air_OK is on and Fault is NOT on.',
    concept: 'Mix XIC and XIO in series to build "this AND that AND NOT the other".',
    hints: ['Three instructions in series.', 'Fault uses XIO.', 'XIC(Guard_Closed)XIC(Air_OK)XIO(Fault)OTE(Ready_Lamp);'],
    io: [['Guard_Closed', 'sens', 'Guard closed switch'], ['Air_OK', 'sens', 'Air pressure OK'], ['Fault', 'sens', 'Drive fault contact'], ['Ready_Lamp', 'lamp', 'Machine ready', { color: 'green' }]],
    solution: 'XIC(Guard_Closed)XIC(Air_OK)XIO(Fault)OTE(Ready_Lamp);',
    tests: [['All good', 'on Guard_Closed;on Air_OK;wait 100;expect Ready_Lamp=1'], ['Fault present', 'on Guard_Closed;on Air_OK;on Fault;wait 100;expect Ready_Lamp=0'], ['Guard open', 'on Air_OK;wait 100;expect Ready_Lamp=0']] });

  A({ title: 'Any of three sensors (3-leg OR)', diff: 3,
    brief: 'Sound Smoke_Alarm when any of Smoke_1, Smoke_2 or Smoke_3 detects smoke.',
    concept: 'A branch can have more than two legs. Use "Add Branch Level" to add a leg.',
    hints: ['Insert a branch and add a third level.', 'One XIC per leg.', '[XIC(Smoke_1),XIC(Smoke_2),XIC(Smoke_3)]OTE(Smoke_Alarm);'],
    io: [['Smoke_1', 'sens', 'Detector 1'], ['Smoke_2', 'sens', 'Detector 2'], ['Smoke_3', 'sens', 'Detector 3'], ['Smoke_Alarm', 'horn', 'Smoke alarm']],
    solution: '[XIC(Smoke_1),XIC(Smoke_2),XIC(Smoke_3)]OTE(Smoke_Alarm);',
    tests: [['Detector 3', 'on Smoke_3;wait 100;expect Smoke_Alarm=1'], ['Detector 2', 'on Smoke_2;wait 100;expect Smoke_Alarm=1'], ['None', 'wait 100;expect Smoke_Alarm=0']] });

  A({ title: 'Hand / Auto pump', diff: 3,
    brief: 'Sump_Pump runs when Hand_SS is ON, OR when Auto_SS is ON and the Sump_High float is up.',
    concept: 'Series inside a branch leg: legs can contain several instructions.',
    hints: ['Leg 1: Hand. Leg 2: Auto AND high level.', 'Two instructions on the second leg.', '[XIC(Hand_SS),XIC(Auto_SS)XIC(Sump_High)]OTE(Sump_Pump);'],
    io: [['Hand_SS', 'sw', 'Hand selector'], ['Auto_SS', 'sw', 'Auto selector'], ['Sump_High', 'sens', 'Sump high float'], ['Sump_Pump', 'motor', 'Sump pump']],
    solution: '[XIC(Hand_SS),XIC(Auto_SS)XIC(Sump_High)]OTE(Sump_Pump);',
    tests: [['Hand', 'on Hand_SS;wait 100;expect Sump_Pump=1'], ['Auto, low', 'on Auto_SS;wait 100;expect Sump_Pump=0'], ['Auto, high', 'on Auto_SS;on Sump_High;wait 100;expect Sump_Pump=1'], ['High, not auto', 'on Sump_High;wait 100;expect Sump_Pump=0']] });

  A({ title: 'Stairway light (XOR)', diff: 4,
    brief: 'A stairway light has a switch at the top (Top_SS) and bottom (Bottom_SS). Flipping either switch changes the light. The light is on when exactly ONE switch is on.',
    concept: 'Exclusive OR from contacts: (A AND NOT B) OR (NOT A AND B).',
    hints: ['Two legs.', 'Leg 1: XIC Top, XIO Bottom. Leg 2: the reverse.', '[XIC(Top_SS)XIO(Bottom_SS),XIO(Top_SS)XIC(Bottom_SS)]OTE(Stair_Light);'],
    io: [['Top_SS', 'sw', 'Top switch'], ['Bottom_SS', 'sw', 'Bottom switch'], ['Stair_Light', 'lamp', 'Stair light', { color: 'white' }]],
    solution: '[XIC(Top_SS)XIO(Bottom_SS),XIO(Top_SS)XIC(Bottom_SS)]OTE(Stair_Light);',
    tests: [['Both off', 'wait 100;expect Stair_Light=0'], ['Top only', 'on Top_SS;wait 100;expect Stair_Light=1'], ['Bottom only', 'on Bottom_SS;wait 100;expect Stair_Light=1'], ['Both on', 'on Top_SS;on Bottom_SS;wait 100;expect Stair_Light=0']] });

  A({ title: '2-out-of-3 voting', diff: 4,
    brief: 'Three redundant level switches (LS_A, LS_B, LS_C). Trip Overfill_Trip when at least TWO of them are on.',
    concept: 'Voting logic: AB OR AC OR BC.',
    hints: ['Three legs, two contacts on each.', 'Each leg is one pair.', '[XIC(LS_A)XIC(LS_B),XIC(LS_A)XIC(LS_C),XIC(LS_B)XIC(LS_C)]OTE(Overfill_Trip);'],
    io: [['LS_A', 'sens', 'Level switch A'], ['LS_B', 'sens', 'Level switch B'], ['LS_C', 'sens', 'Level switch C'], ['Overfill_Trip', 'lamp', 'Overfill trip', { color: 'red' }]],
    solution: '[XIC(LS_A)XIC(LS_B),XIC(LS_A)XIC(LS_C),XIC(LS_B)XIC(LS_C)]OTE(Overfill_Trip);',
    tests: [['One switch', 'on LS_B;wait 100;expect Overfill_Trip=0'], ['A+C', 'on LS_A;on LS_C;wait 100;expect Overfill_Trip=1'], ['B+C', 'on LS_B;on LS_C;wait 100;expect Overfill_Trip=1'], ['All three', 'on LS_A;on LS_B;on LS_C;wait 100;expect Overfill_Trip=1']] });

  A({ title: 'Parallel outputs', diff: 3,
    brief: 'When Wash_SS is ON, energize both Water_Valve and Soap_Pump from ONE rung by branching the outputs.',
    concept: 'Logix allows branches around output instructions, so one condition can drive several outputs.',
    hints: ['Put the branch at the right end of the rung.', 'One OTE on each leg.', 'XIC(Wash_SS)[OTE(Water_Valve),OTE(Soap_Pump)];'],
    io: [['Wash_SS', 'sw', 'Wash selector'], ['Water_Valve', 'valve', 'Water valve'], ['Soap_Pump', 'motor', 'Soap pump']],
    solution: 'XIC(Wash_SS)[OTE(Water_Valve),OTE(Soap_Pump)];',
    tests: [['Wash on', 'on Wash_SS;wait 100;expect Water_Valve=1;expect Soap_Pump=1'], ['Wash off', 'wait 100;expect Water_Valve=0;expect Soap_Pump=0']] });

  A({ title: 'Seal-in circuit (N.O. stop)', diff: 4,
    brief: 'Pressing Start_PB starts Motor and it KEEPS running after Start is released. Pressing Stop_PB (a N.O. button here) stops it.',
    concept: 'The seal-in (holding) circuit: the output bit, in parallel with Start, holds the rung true.',
    hints: ['Branch: Start OR Motor itself.', 'Stop is N.O., so it must be XIO to break the rung when pressed.', '[XIC(Start_PB),XIC(Motor)]XIO(Stop_PB)OTE(Motor);'],
    io: [['Start_PB', 'pbNO', 'Start'], ['Stop_PB', 'pbNO', 'Stop (N.O.)'], ['Motor', 'motor', 'Motor starter']],
    solution: '[XIC(Start_PB),XIC(Motor)]XIO(Stop_PB)OTE(Motor);',
    tests: [['Off at start', 'wait 100;expect Motor=0'], ['Latches', 'tap Start_PB;wait 500;expect Motor=1'], ['Stops', 'tap Start_PB;wait 200;tap Stop_PB;wait 200;expect Motor=0']] });

  A({ title: 'Seal-in with N.C. stop (Rockwell standard)', diff: 4,
    brief: 'Same circuit, but Stop_PB is wired N.C. like a real machine. Start_PB starts Conveyor, Stop_PB stops it.',
    concept: 'With an N.C. stop the bit is 1 at rest, so the stop is examined with XIC. A broken stop wire stops the machine: fail-safe.',
    hints: ['Start OR Conveyor in a branch.', 'XIC on the N.C. stop.', '[XIC(Start_PB),XIC(Conveyor)]XIC(Stop_PB)OTE(Conveyor);'],
    io: [['Start_PB', 'pbNO', 'Start'], ['Stop_PB', 'pbNC', 'Stop (N.C.)'], ['Conveyor', 'motor', 'Conveyor motor']],
    solution: X.seal('Start_PB', 'Stop_PB', 'Conveyor'),
    tests: X.sealTests('Start_PB', 'Stop_PB', 'Conveyor') });

  A({ title: 'Seal-in with overload', diff: 4,
    brief: 'Add motor protection: the overload relay contact OL_OK is N.C. (1 when healthy, 0 when tripped). Pump starts on Start_PB, stops on Stop_PB (N.C.) OR an overload trip.',
    concept: 'Every condition that must stop the motor goes in series after the seal branch.',
    hints: ['Add the overload in series with the stop.', 'XIC(OL_OK).', '[XIC(Start_PB),XIC(Pump)]XIC(Stop_PB)XIC(OL_OK)OTE(Pump);'],
    io: [['Start_PB', 'pbNO', 'Start'], ['Stop_PB', 'pbNC', 'Stop (N.C.)'], ['OL_OK', 'sensNC', 'Overload relay healthy'], ['Pump', 'motor', 'Pump starter']],
    solution: '[XIC(Start_PB),XIC(Pump)]XIC(Stop_PB)XIC(OL_OK)OTE(Pump);',
    tests: X.sealTests('Start_PB', 'Stop_PB', 'Pump').concat([['Overload trip stops pump', 'tap Start_PB;wait 200;off OL_OK;wait 100;expect Pump=0'], ['No restart while tripped', 'off OL_OK;tap Start_PB;wait 100;expect Pump=0']]) });

  A({ title: 'Two control stations', diff: 4,
    brief: 'A long conveyor has two stations. Either Start_1 or Start_2 starts Belt. Either Stop_1 or Stop_2 (both N.C.) stops it.',
    concept: 'Starts go in parallel (OR). Stops go in series (any one breaks the rung).',
    hints: ['Three legs in the start branch: Start_1, Start_2, Belt.', 'Both stops in series.', '[XIC(Start_1),XIC(Start_2),XIC(Belt)]XIC(Stop_1)XIC(Stop_2)OTE(Belt);'],
    io: [['Start_1', 'pbNO', 'Start station 1'], ['Start_2', 'pbNO', 'Start station 2'], ['Stop_1', 'pbNC', 'Stop station 1'], ['Stop_2', 'pbNC', 'Stop station 2'], ['Belt', 'motor', 'Belt motor']],
    solution: '[XIC(Start_1),XIC(Start_2),XIC(Belt)]XIC(Stop_1)XIC(Stop_2)OTE(Belt);',
    tests: [['Start 2 then stop 1', 'tap Start_2;wait 200;expect Belt=1;tap Stop_1;wait 100;expect Belt=0'], ['Start 1 then stop 2', 'tap Start_1;wait 200;expect Belt=1;tap Stop_2;wait 100;expect Belt=0']] });

  A({ title: 'Run and stopped lamps', diff: 4,
    brief: 'Seal in Mixer with Start_PB / Stop_PB (N.C.). Show green Running_Lamp while Mixer runs and red Stopped_Lamp while it is stopped.',
    concept: 'Status lamps should examine the output bit, not the buttons.',
    hints: ['Rung 0 is the seal-in.', 'Rungs 1 and 2 examine Mixer with XIC and XIO.', 'Seal-in, then XIC(Mixer)OTE(Running_Lamp); XIO(Mixer)OTE(Stopped_Lamp);'],
    io: [['Start_PB', 'pbNO', 'Start'], ['Stop_PB', 'pbNC', 'Stop (N.C.)'], ['Mixer', 'motor', 'Mixer motor'], ['Running_Lamp', 'lamp', 'Running', { color: 'green' }], ['Stopped_Lamp', 'lamp', 'Stopped', { color: 'red' }]],
    solution: X.seal('Start_PB', 'Stop_PB', 'Mixer') + '\nXIC(Mixer)OTE(Running_Lamp);\nXIO(Mixer)OTE(Stopped_Lamp);',
    tests: [['Stopped state', 'wait 100;expect Stopped_Lamp=1;expect Running_Lamp=0'], ['Running state', 'tap Start_PB;wait 200;expect Running_Lamp=1;expect Stopped_Lamp=0'], ['Stop again', 'tap Start_PB;wait 200;tap Stop_PB;wait 100;expect Stopped_Lamp=1']] });

  A({ title: 'Run vs Jog', diff: 5,
    brief: 'Run_PB starts a sealed run (internal Run_Latch), Stop_PB (N.C.) stops it. Jog_PB runs Saw_Motor only while held and must NOT seal in. Saw_Motor = Run_Latch OR Jog_PB.',
    concept: 'Seal the internal bit, not the output, so jogging cannot latch the motor.',
    hints: ['Rung 0: seal-in on Run_Latch.', 'Rung 1: [XIC(Run_Latch),XIC(Jog_PB)]OTE(Saw_Motor).', X.seal('Run_PB', 'Stop_PB', 'Run_Latch') + ' [XIC(Run_Latch),XIC(Jog_PB)]OTE(Saw_Motor);'],
    io: [['Run_PB', 'pbNO', 'Run'], ['Jog_PB', 'pbNO', 'Jog'], ['Stop_PB', 'pbNC', 'Stop (N.C.)'], ['Saw_Motor', 'motor', 'Saw motor']],
    tags: [['Run_Latch', 'BOOL', 'Run latched']],
    solution: X.seal('Run_PB', 'Stop_PB', 'Run_Latch') + '\n[XIC(Run_Latch),XIC(Jog_PB)]OTE(Saw_Motor);',
    tests: [['Jog runs while held', 'press Jog_PB;wait 200;expect Saw_Motor=1'], ['Jog does not seal', 'tap Jog_PB;wait 300;expect Saw_Motor=0'], ['Run seals', 'tap Run_PB;wait 300;expect Saw_Motor=1'], ['Stop', 'tap Run_PB;wait 200;tap Stop_PB;wait 100;expect Saw_Motor=0']] });

  A({ title: 'Forward / reverse interlock', diff: 5,
    brief: 'A hoist has Up_PB and Down_PB starts with a common Stop_PB (N.C.). Hoist_Up and Hoist_Down each seal in, but each must be blocked while the other runs (electrical interlock).',
    concept: 'Interlocking: put an XIO of the opposite output in each rung so both can never be on together.',
    hints: ['Two seal-in rungs.', 'Add XIO(Hoist_Down) to the Up rung and XIO(Hoist_Up) to the Down rung.', '[XIC(Up_PB),XIC(Hoist_Up)]XIC(Stop_PB)XIO(Hoist_Down)OTE(Hoist_Up);'],
    io: [['Up_PB', 'pbNO', 'Up'], ['Down_PB', 'pbNO', 'Down'], ['Stop_PB', 'pbNC', 'Stop (N.C.)'], ['Hoist_Up', 'motor', 'Hoist up contactor'], ['Hoist_Down', 'motor', 'Hoist down contactor']],
    solution: '[XIC(Up_PB),XIC(Hoist_Up)]XIC(Stop_PB)XIO(Hoist_Down)OTE(Hoist_Up);\n[XIC(Down_PB),XIC(Hoist_Down)]XIC(Stop_PB)XIO(Hoist_Up)OTE(Hoist_Down);',
    tests: [['Up seals', 'tap Up_PB;wait 200;expect Hoist_Up=1;expect Hoist_Down=0'], ['Down blocked while up', 'tap Up_PB;wait 200;tap Down_PB;wait 200;expect Hoist_Down=0;expect Hoist_Up=1'], ['Stop then down', 'tap Up_PB;wait 200;tap Stop_PB;wait 100;tap Down_PB;wait 200;expect Hoist_Down=1;expect Hoist_Up=0']] });

  A({ title: 'Nested branches', diff: 5,
    brief: 'Pump runs when Hand_SS is on, OR when Auto_SS is on AND (Low_Level is on OR Test_PB is held).',
    concept: 'Branches can be nested inside branch legs.',
    hints: ['Leg 2 contains Auto then a branch.', 'Nested branch: [XIC(Low_Level),XIC(Test_PB)].', '[XIC(Hand_SS),XIC(Auto_SS)[XIC(Low_Level),XIC(Test_PB)]]OTE(Pump);'],
    io: [['Hand_SS', 'sw', 'Hand'], ['Auto_SS', 'sw', 'Auto'], ['Low_Level', 'sens', 'Low level switch'], ['Test_PB', 'pbNO', 'Test button'], ['Pump', 'motor', 'Pump']],
    solution: '[XIC(Hand_SS),XIC(Auto_SS)[XIC(Low_Level),XIC(Test_PB)]]OTE(Pump);',
    tests: [['Hand', 'on Hand_SS;wait 100;expect Pump=1'], ['Auto low', 'on Auto_SS;on Low_Level;wait 100;expect Pump=1'], ['Auto test', 'on Auto_SS;press Test_PB;wait 100;expect Pump=1'], ['Test without auto', 'press Test_PB;wait 100;expect Pump=0'], ['Auto only', 'on Auto_SS;wait 100;expect Pump=0']] });

  A({ title: 'Permissive: hydraulics first', diff: 5,
    brief: 'Hyd_Pump seals in with Hyd_Start / Hyd_Stop (N.C.). Clamp_Valve may only energize while Clamp_PB is held AND Hyd_Pump is running.',
    concept: 'A permissive is an interlock that must be true before something else is allowed.',
    hints: ['Seal-in for the pump.', 'Second rung: Clamp_PB AND Hyd_Pump.', 'XIC(Clamp_PB)XIC(Hyd_Pump)OTE(Clamp_Valve);'],
    io: [['Hyd_Start', 'pbNO', 'Hydraulic start'], ['Hyd_Stop', 'pbNC', 'Hydraulic stop'], ['Clamp_PB', 'pbNO', 'Clamp'], ['Hyd_Pump', 'motor', 'Hydraulic pump'], ['Clamp_Valve', 'valve', 'Clamp valve']],
    solution: X.seal('Hyd_Start', 'Hyd_Stop', 'Hyd_Pump') + '\nXIC(Clamp_PB)XIC(Hyd_Pump)OTE(Clamp_Valve);',
    tests: [['Clamp blocked with pump off', 'press Clamp_PB;wait 100;expect Clamp_Valve=0'], ['Clamp allowed', 'tap Hyd_Start;wait 200;press Clamp_PB;wait 100;expect Clamp_Valve=1'], ['Pump keeps running', 'tap Hyd_Start;wait 500;expect Hyd_Pump=1']] });

  A({ title: 'Jam stop with override', diff: 5,
    brief: 'Infeed seals in on Start_PB / Stop_PB (N.C.). The motor output Infeed_Motor runs only while the infeed is sealed in AND Jam_PE is clear, unless Override_KS (key switch) is on.',
    concept: 'Separate the "run command" (seal-in) from the output conditions.',
    hints: ['Seal an internal Run_Cmd.', 'Output: Run_Cmd AND (NOT Jam OR Override).', 'XIC(Run_Cmd)[XIO(Jam_PE),XIC(Override_KS)]OTE(Infeed_Motor);'],
    io: [['Start_PB', 'pbNO', 'Start'], ['Stop_PB', 'pbNC', 'Stop'], ['Jam_PE', 'sens', 'Jam photo-eye (blocked = jam)'], ['Override_KS', 'sw', 'Override key switch'], ['Infeed_Motor', 'motor', 'Infeed motor']],
    tags: [['Run_Cmd', 'BOOL', 'Infeed run command']],
    solution: X.seal('Start_PB', 'Stop_PB', 'Run_Cmd') + '\nXIC(Run_Cmd)[XIO(Jam_PE),XIC(Override_KS)]OTE(Infeed_Motor);',
    tests: [['Runs', 'tap Start_PB;wait 200;expect Infeed_Motor=1'], ['Jam pauses', 'tap Start_PB;wait 200;on Jam_PE;wait 100;expect Infeed_Motor=0'], ['Resumes after jam clears', 'tap Start_PB;on Jam_PE;wait 200;off Jam_PE;wait 100;expect Infeed_Motor=1'], ['Override', 'tap Start_PB;on Jam_PE;on Override_KS;wait 100;expect Infeed_Motor=1']] });

  A({ title: 'Lamp test', diff: 5,
    brief: 'Panel lamps: Power_Lamp follows Power_OK, Fault_Lamp follows Fault_In, Run_Lamp follows Run_FB. Holding Lamp_Test_PB lights ALL three so the operator can check bulbs.',
    concept: 'A common OR condition added to many rungs.',
    hints: ['Three rungs, each a 2-leg branch.', 'Lamp_Test_PB is the second leg in each.', '[XIC(Power_OK),XIC(Lamp_Test_PB)]OTE(Power_Lamp);'],
    io: [['Power_OK', 'sens', 'Power OK'], ['Fault_In', 'sens', 'Fault contact'], ['Run_FB', 'sens', 'Run feedback'], ['Lamp_Test_PB', 'pbNO', 'Lamp test'], ['Power_Lamp', 'lamp', 'Power', { color: 'white' }], ['Fault_Lamp', 'lamp', 'Fault', { color: 'red' }], ['Run_Lamp', 'lamp', 'Run', { color: 'green' }]],
    solution: '[XIC(Power_OK),XIC(Lamp_Test_PB)]OTE(Power_Lamp);\n[XIC(Fault_In),XIC(Lamp_Test_PB)]OTE(Fault_Lamp);\n[XIC(Run_FB),XIC(Lamp_Test_PB)]OTE(Run_Lamp);',
    tests: [['Normal', 'on Power_OK;wait 100;expect Power_Lamp=1;expect Fault_Lamp=0;expect Run_Lamp=0'], ['Lamp test', 'press Lamp_Test_PB;wait 100;expect Power_Lamp=1;expect Fault_Lamp=1;expect Run_Lamp=1']] });

  A({ title: 'Airlock doors', diff: 5,
    brief: 'A clean-room airlock: Open_A_PB opens Door_A (hold to open) only if Door_B_Closed is on. Open_B_PB opens Door_B only if Door_A_Closed is on. Both doors can never be open together.',
    concept: 'Interlocks using feedback sensors rather than output bits.',
    hints: ['Two rungs.', 'Each door checks the OTHER door\'s closed switch.', 'XIC(Open_A_PB)XIC(Door_B_Closed)OTE(Door_A);'],
    io: [['Open_A_PB', 'pbNO', 'Open door A'], ['Open_B_PB', 'pbNO', 'Open door B'], ['Door_A_Closed', 'sens', 'Door A closed'], ['Door_B_Closed', 'sens', 'Door B closed'], ['Door_A', 'valve', 'Door A opener'], ['Door_B', 'valve', 'Door B opener']],
    solution: 'XIC(Open_A_PB)XIC(Door_B_Closed)OTE(Door_A);\nXIC(Open_B_PB)XIC(Door_A_Closed)OTE(Door_B);',
    tests: [['A opens when B shut', 'on Door_B_Closed;on Door_A_Closed;press Open_A_PB;wait 100;expect Door_A=1'], ['A blocked when B open', 'on Door_A_Closed;press Open_A_PB;wait 100;expect Door_A=0'], ['B opens when A shut', 'on Door_A_Closed;on Door_B_Closed;press Open_B_PB;wait 100;expect Door_B=1']] });

  A({ title: 'Tank fill between two levels', diff: 6,
    brief: 'Fill_Valve opens when the level drops below Low_LS (Low_LS off) and stays open until High_LS turns on, then closes and waits until the level falls below Low_LS again.',
    concept: 'A seal-in driven by sensors gives two-level (hysteresis) control.',
    hints: ['Start condition: NOT Low_LS. Seal with Fill_Valve. Stop: High_LS.', 'XIO the high switch to break the seal.', '[XIO(Low_LS),XIC(Fill_Valve)]XIO(High_LS)OTE(Fill_Valve);'],
    io: [['Low_LS', 'sens', 'Low level switch (on = liquid above)'], ['High_LS', 'sens', 'High level switch (on = full)'], ['Fill_Valve', 'valve', 'Fill valve']],
    solution: '[XIO(Low_LS),XIC(Fill_Valve)]XIO(High_LS)OTE(Fill_Valve);',
    tests: [['Empty tank fills', 'wait 100;expect Fill_Valve=1'], ['Keeps filling above low', 'wait 100;on Low_LS;wait 100;expect Fill_Valve=1'], ['Stops at high', 'wait 100;on Low_LS;on High_LS;wait 100;expect Fill_Valve=0'], ['Waits while between', 'on Low_LS;on High_LS;wait 100;off High_LS;wait 100;expect Fill_Valve=0']] });

  A({ title: 'Level 2 project: paint booth', diff: 6,
    brief: 'Exhaust_Fan seals in with Fan_Start / Fan_Stop (N.C.). The Spray_Valve energizes only while Trigger_PB is held, the fan is running and the Booth_Door_Closed switch is on. Ready_Lamp lights when the fan runs and the door is closed. Door_Lamp (amber) shows the door is open.',
    concept: 'Combine seal-ins, permissives and status lamps into one small machine.',
    hints: ['Four rungs.', 'Spray needs three conditions in series.', 'XIC(Trigger_PB)XIC(Exhaust_Fan)XIC(Booth_Door_Closed)OTE(Spray_Valve);'],
    io: [['Fan_Start', 'pbNO', 'Fan start'], ['Fan_Stop', 'pbNC', 'Fan stop'], ['Trigger_PB', 'pbNO', 'Spray trigger'], ['Booth_Door_Closed', 'sens', 'Booth door closed'], ['Exhaust_Fan', 'motor', 'Exhaust fan'], ['Spray_Valve', 'valve', 'Spray valve'], ['Ready_Lamp', 'lamp', 'Ready', { color: 'green' }], ['Door_Lamp', 'lamp', 'Door open', { color: 'amber' }]],
    solution: X.seal('Fan_Start', 'Fan_Stop', 'Exhaust_Fan') + '\nXIC(Trigger_PB)XIC(Exhaust_Fan)XIC(Booth_Door_Closed)OTE(Spray_Valve);\nXIC(Exhaust_Fan)XIC(Booth_Door_Closed)OTE(Ready_Lamp);\nXIO(Booth_Door_Closed)OTE(Door_Lamp);',
    tests: [['Spray blocked without fan', 'on Booth_Door_Closed;press Trigger_PB;wait 100;expect Spray_Valve=0'], ['Spray OK', 'on Booth_Door_Closed;tap Fan_Start;wait 200;press Trigger_PB;wait 100;expect Spray_Valve=1;expect Ready_Lamp=1'], ['Door open blocks spray', 'tap Fan_Start;wait 200;press Trigger_PB;wait 100;expect Spray_Valve=0;expect Door_Lamp=1'], ['Fan stops', 'tap Fan_Start;wait 200;tap Fan_Stop;wait 100;expect Exhaust_Fan=0']] });

  A({ title: 'Priority selector', diff: 6,
    brief: 'Three requests (Req_1, Req_2, Req_3) share one resource. Grant_1 when Req_1 is on. Grant_2 when Req_2 is on and Req_1 is off. Grant_3 when Req_3 is on and neither Req_1 nor Req_2 is on. Only one grant at a time.',
    concept: 'Priority logic using XIO to block lower-priority requests.',
    hints: ['Three rungs.', 'Lower priority rungs XIO the higher requests.', 'XIC(Req_3)XIO(Req_1)XIO(Req_2)OTE(Grant_3);'],
    io: [['Req_1', 'sw', 'Request 1 (highest)'], ['Req_2', 'sw', 'Request 2'], ['Req_3', 'sw', 'Request 3 (lowest)'], ['Grant_1', 'lamp', 'Grant 1', { color: 'green' }], ['Grant_2', 'lamp', 'Grant 2', { color: 'green' }], ['Grant_3', 'lamp', 'Grant 3', { color: 'green' }]],
    solution: 'XIC(Req_1)OTE(Grant_1);\nXIC(Req_2)XIO(Req_1)OTE(Grant_2);\nXIC(Req_3)XIO(Req_1)XIO(Req_2)OTE(Grant_3);',
    tests: [['All requesting', 'on Req_1;on Req_2;on Req_3;wait 100;expect Grant_1=1;expect Grant_2=0;expect Grant_3=0'], ['2 and 3', 'on Req_2;on Req_3;wait 100;expect Grant_2=1;expect Grant_3=0'], ['3 alone', 'on Req_3;wait 100;expect Grant_3=1']] });

  A({ title: 'Drain valve control', diff: 6,
    brief: 'A settling tank drains when full. Drain_Valve opens when High_LS turns on and stays open until Low_LS turns off (tank empty). Drain_Lamp (blue) shows draining. Drain_Inhibit_SS blocks draining.',
    concept: 'Seal-in with sensors plus an inhibit permissive.',
    hints: ['Start: High_LS. Seal: Drain_Valve. Stop: NOT Low_LS.', 'Put XIO(Drain_Inhibit_SS) in series.', '[XIC(High_LS),XIC(Drain_Valve)]XIC(Low_LS)XIO(Drain_Inhibit_SS)OTE(Drain_Valve);'],
    io: [['High_LS', 'sens', 'High level'], ['Low_LS', 'sens', 'Low level (on = liquid)'], ['Drain_Inhibit_SS', 'sw', 'Drain inhibit'], ['Drain_Valve', 'valve', 'Drain valve'], ['Drain_Lamp', 'lamp', 'Draining', { color: 'blue' }]],
    solution: '[XIC(High_LS),XIC(Drain_Valve)]XIC(Low_LS)XIO(Drain_Inhibit_SS)OTE(Drain_Valve);\nXIC(Drain_Valve)OTE(Drain_Lamp);',
    tests: [['Starts when full', 'on Low_LS;on High_LS;wait 100;expect Drain_Valve=1;expect Drain_Lamp=1'], ['Keeps draining below high', 'on Low_LS;on High_LS;wait 100;off High_LS;wait 100;expect Drain_Valve=1'], ['Stops when empty', 'on Low_LS;on High_LS;wait 100;off High_LS;off Low_LS;wait 100;expect Drain_Valve=0'], ['Inhibit', 'on Drain_Inhibit_SS;on Low_LS;on High_LS;wait 100;expect Drain_Valve=0']] });

  A({ title: 'Level 2 project: two-pump booster', diff: 7,
    brief: 'Pump_1 and Pump_2 each seal in with their own Start (P1_Start, P2_Start) and share a common Stop_All (N.C.). Each pump also has its own N.C. overload (P1_OL_OK, P2_OL_OK). Pump_2 is only allowed to start while Pump_1 runs (lead/lag). Common_Alarm lights if either overload is tripped.',
    concept: 'Everything so far: seal-ins, multiple stops, permissives and OR alarms.',
    hints: ['Pump_2\'s start leg needs Pump_1 too, but its seal must also drop if Pump_1 stops.', 'Put XIC(Pump_1) in series after the seal branch for Pump_2.', '[XIO(P1_OL_OK),XIO(P2_OL_OK)]OTE(Common_Alarm);'],
    io: [['P1_Start', 'pbNO', 'Pump 1 start'], ['P2_Start', 'pbNO', 'Pump 2 start'], ['Stop_All', 'pbNC', 'Stop all'], ['P1_OL_OK', 'sensNC', 'Pump 1 overload OK'], ['P2_OL_OK', 'sensNC', 'Pump 2 overload OK'], ['Pump_1', 'motor', 'Pump 1'], ['Pump_2', 'motor', 'Pump 2'], ['Common_Alarm', 'lamp', 'Common alarm', { color: 'red' }]],
    solution: '[XIC(P1_Start),XIC(Pump_1)]XIC(Stop_All)XIC(P1_OL_OK)OTE(Pump_1);\n[XIC(P2_Start),XIC(Pump_2)]XIC(Stop_All)XIC(P2_OL_OK)XIC(Pump_1)OTE(Pump_2);\n[XIO(P1_OL_OK),XIO(P2_OL_OK)]OTE(Common_Alarm);',
    tests: [['P2 blocked alone', 'tap P2_Start;wait 200;expect Pump_2=0'], ['Lead then lag', 'tap P1_Start;wait 200;tap P2_Start;wait 200;expect Pump_1=1;expect Pump_2=1'], ['P1 trip drops both', 'tap P1_Start;wait 200;tap P2_Start;wait 200;off P1_OL_OK;wait 100;expect Pump_1=0;expect Pump_2=0;expect Common_Alarm=1'], ['Stop all', 'tap P1_Start;wait 200;tap P2_Start;wait 200;tap Stop_All;wait 100;expect Pump_1=0;expect Pump_2=0']] });

  // ======================= LEVEL 3 =======================
  X.level(3, 'Timers: TON / TOF / RTO', 'Timer structures, .PRE/.ACC, status bits EN/TT/DN, cascades.');

  A({ title: 'On-delay lamp (TON)', diff: 3,
    brief: 'When Delay_SS turns ON, light Delayed_Lamp 3 seconds later. Turning the switch OFF turns the lamp off immediately. Use the TIMER tag Lamp_Delay.',
    concept: 'TON times while its rung is true. .DN turns on when .ACC reaches .PRE (in milliseconds). A false rung resets the timer.',
    hints: ['Rung 0: XIC(Delay_SS)TON(Lamp_Delay,3000,0).', 'Rung 1 examines Lamp_Delay.DN.', 'XIC(Delay_SS)TON(Lamp_Delay,3000,0);  XIC(Lamp_Delay.DN)OTE(Delayed_Lamp);'],
    io: [['Delay_SS', 'sw', 'Start delay switch'], ['Delayed_Lamp', 'lamp', 'Delayed lamp', { color: 'green' }]],
    tags: [['Lamp_Delay', 'TIMER', 'Lamp on-delay']],
    solution: 'XIC(Delay_SS)TON(Lamp_Delay,3000,0);\nXIC(Lamp_Delay.DN)OTE(Delayed_Lamp);',
    tests: [['Not yet at 2.8 s', 'on Delay_SS;wait 2800;expect Delayed_Lamp=0'], ['On at 3.2 s', 'on Delay_SS;wait 3200;expect Delayed_Lamp=1'], ['Off immediately', 'on Delay_SS;wait 3200;off Delay_SS;wait 50;expect Delayed_Lamp=0']] });

  A({ title: 'Press and hold to activate', diff: 3,
    brief: 'To avoid accidental starts, Hold_PB must be held for 2 seconds before Activate turns on. Releasing early restarts the 2 s wait.',
    concept: 'A TON on a momentary button = "hold for time" function. Releasing resets .ACC to 0.',
    hints: ['TON driven by the button.', 'Output from .DN.', 'XIC(Hold_PB)TON(Hold_Timer,2000,0); XIC(Hold_Timer.DN)OTE(Activate);'],
    io: [['Hold_PB', 'pbNO', 'Hold to activate'], ['Activate', 'lamp', 'Activated', { color: 'green' }]],
    tags: [['Hold_Timer', 'TIMER', 'Hold timer']],
    solution: 'XIC(Hold_PB)TON(Hold_Timer,2000,0);\nXIC(Hold_Timer.DN)OTE(Activate);',
    tests: [['Short press does nothing', 'press Hold_PB;wait 1500;release Hold_PB;wait 100;expect Activate=0'], ['Long hold activates', 'press Hold_PB;wait 2200;expect Activate=1'], ['Restart after early release', 'press Hold_PB;wait 1500;release Hold_PB;wait 100;press Hold_PB;wait 1000;expect Activate=0']] });

  A({ title: 'Jam detection', diff: 3,
    brief: 'Boxes normally pass PE_Jam in under 4 s. If the eye stays blocked for 4 s or more, light the red Jam_Lamp.',
    concept: 'TONs filter out normal short events and alarm on abnormal long ones.',
    hints: ['Time how long the eye is blocked.', 'TON on PE_Jam, preset 4000.', 'XIC(PE_Jam)TON(Jam_Timer,4000,0); XIC(Jam_Timer.DN)OTE(Jam_Lamp);'],
    io: [['PE_Jam', 'sens', 'Jam photo-eye'], ['Jam_Lamp', 'lamp', 'Jam', { color: 'red' }]],
    tags: [['Jam_Timer', 'TIMER', 'Jam timer']],
    solution: 'XIC(PE_Jam)TON(Jam_Timer,4000,0);\nXIC(Jam_Timer.DN)OTE(Jam_Lamp);',
    tests: [['Normal box', 'on PE_Jam;wait 1500;off PE_Jam;wait 100;expect Jam_Lamp=0'], ['Jam', 'on PE_Jam;wait 4300;expect Jam_Lamp=1']] });

  A({ title: 'Off-delay lamp (TOF)', diff: 4,
    brief: 'Porch_Light turns on immediately when Motion_Sensor sees something, and stays on for 5 s after motion stops.',
    concept: 'TOF: .DN goes on instantly when the rung is true and stays on for .PRE ms after the rung goes false.',
    hints: ['TOF on the sensor.', 'Light from .DN.', 'XIC(Motion_Sensor)TOF(Light_Timer,5000,0); XIC(Light_Timer.DN)OTE(Porch_Light);'],
    io: [['Motion_Sensor', 'sens', 'Motion sensor'], ['Porch_Light', 'lamp', 'Porch light', { color: 'white' }]],
    tags: [['Light_Timer', 'TIMER', 'Light off-delay']],
    solution: 'XIC(Motion_Sensor)TOF(Light_Timer,5000,0);\nXIC(Light_Timer.DN)OTE(Porch_Light);',
    tests: [['Instant on', 'on Motion_Sensor;wait 50;expect Porch_Light=1'], ['Still on 4.5 s after', 'on Motion_Sensor;wait 100;off Motion_Sensor;wait 4500;expect Porch_Light=1'], ['Off after 5 s', 'on Motion_Sensor;wait 100;off Motion_Sensor;wait 5300;expect Porch_Light=0']] });

  A({ title: 'Cooling fan run-on', diff: 4,
    brief: 'Rung 0 (given) seals in Spindle. Add rungs so Cooling_Fan runs whenever Spindle runs AND for 10 s after it stops.',
    concept: 'TOF is the classic "run-on" timer.',
    hints: ['TOF driven by Spindle.', 'Fan from the TOF .DN.', 'XIC(Spindle)TOF(Fan_RunOn,10000,0); XIC(Fan_RunOn.DN)OTE(Cooling_Fan);'],
    io: [['Start_PB', 'pbNO', 'Start'], ['Stop_PB', 'pbNC', 'Stop'], ['Spindle', 'motor', 'Spindle motor'], ['Cooling_Fan', 'motor', 'Cooling fan']],
    tags: [['Fan_RunOn', 'TIMER', 'Fan run-on timer']],
    starter: '// Spindle seal-in (given)\n' + X.seal('Start_PB', 'Stop_PB', 'Spindle'),
    solution: X.seal('Start_PB', 'Stop_PB', 'Spindle') + '\nXIC(Spindle)TOF(Fan_RunOn,10000,0);\nXIC(Fan_RunOn.DN)OTE(Cooling_Fan);',
    tests: [['Fan with spindle', 'tap Start_PB;wait 200;expect Cooling_Fan=1'], ['Fan runs on', 'tap Start_PB;wait 200;tap Stop_PB;wait 9000;expect Cooling_Fan=1;expect Spindle=0'], ['Fan stops', 'tap Start_PB;wait 200;tap Stop_PB;wait 10500;expect Cooling_Fan=0']] });

  A({ title: 'Flasher (two TONs)', diff: 5,
    brief: 'While Flash_SS is ON, Beacon flashes: 0.5 s on, 0.5 s off. Use two timers, Flash_Off and Flash_On, that reset each other.',
    concept: 'Two cross-coupled TONs make an oscillator. Timer A times; when done it starts timer B; when B is done it resets A.',
    hints: ['Rung 0: XIC(Flash_SS)XIO(Flash_On.DN)TON(Flash_Off,500,0).', 'Rung 1: XIC(Flash_Off.DN)TON(Flash_On,500,0). Beacon from Flash_Off.DN.', 'XIC(Flash_SS)XIO(Flash_On.DN)TON(Flash_Off,500,0); XIC(Flash_Off.DN)TON(Flash_On,500,0); XIC(Flash_Off.DN)OTE(Beacon);'],
    io: [['Flash_SS', 'sw', 'Flash enable'], ['Beacon', 'lamp', 'Beacon', { color: 'amber' }]],
    tags: [['Flash_Off', 'TIMER', 'Off-time timer'], ['Flash_On', 'TIMER', 'On-time timer']],
    solution: 'XIC(Flash_SS)XIO(Flash_On.DN)TON(Flash_Off,500,0);\nXIC(Flash_Off.DN)TON(Flash_On,500,0);\nXIC(Flash_Off.DN)OTE(Beacon);',
    tests: [['Off first half second', 'on Flash_SS;wait 300;expect Beacon=0'], ['On second half second', 'on Flash_SS;wait 750;expect Beacon=1'], ['Off again', 'on Flash_SS;wait 1250;expect Beacon=0'], ['On again', 'on Flash_SS;wait 1750;expect Beacon=1'], ['Stays off when disabled', 'wait 1750;expect Beacon=0']] });

  A({ title: 'Conveyor start delay (warning horn)', diff: 5,
    brief: 'Start_PB latches Motor_Run (Stop_PB N.C., EStop_OK N.C.). The conveyor must not start until operators are warned: wait 5 s, then run Conveyor_Motor. Sound Warning_Horn WHILE the delay is timing.',
    concept: 'TON status bits: .EN = rung true, .TT = timing (EN and not DN), .DN = done.',
    hints: ['Seal-in, then XIC(Motor_Run)TON(Start_Delay,5000,0).', 'Horn from .TT, conveyor from .DN.', 'XIC(Start_Delay.TT)OTE(Warning_Horn);'],
    io: [['Start_PB', 'pbNO', 'Start pushbutton'], ['Stop_PB', 'pbNC', 'Stop pushbutton'], ['EStop_OK', 'estop', 'E-Stop healthy'], ['Conveyor_Motor', 'motor', 'Conveyor contactor'], ['Warning_Horn', 'horn', 'Warning horn']],
    tags: [['Motor_Run', 'BOOL', 'Motor run latch'], ['Start_Delay', 'TIMER', 'Pre-start delay']],
    starter: '// Rung 0: Motor run seal-in. Start is N.O., Stop is wired N.C.\n[XIC(Start_PB),XIC(Motor_Run)]XIC(Stop_PB)XIC(EStop_OK)OTE(Motor_Run);\n// Rung 1: 5 second pre-start warning delay\nXIC(Motor_Run)TON(Start_Delay,5000,0);\n// Rung 2: run conveyor once delay is done\nXIC(Start_Delay.DN)OTE(Conveyor_Motor);\n// Rung 3: YOUR TASK. Energize Warning_Horn while Start_Delay is timing\n;',
    solution: '[XIC(Start_PB),XIC(Motor_Run)]XIC(Stop_PB)XIC(EStop_OK)OTE(Motor_Run);\nXIC(Motor_Run)TON(Start_Delay,5000,0);\nXIC(Start_Delay.DN)OTE(Conveyor_Motor);\nXIC(Start_Delay.TT)OTE(Warning_Horn);',
    tests: [['Start latches Motor_Run', 'tap Start_PB;wait 200;expect Motor_Run=1'], ['Stop drops Motor_Run', 'tap Start_PB;wait 200;tap Stop_PB;wait 100;expect Motor_Run=0'], ['Horn while timing', 'tap Start_PB;wait 2000;expect Warning_Horn=1;expect Conveyor_Motor=0'], ['Conveyor after 5 s, horn off', 'tap Start_PB;wait 5300;expect Conveyor_Motor=1;expect Warning_Horn=0'], ['E-Stop drops everything', 'tap Start_PB;wait 5300;press EStop_OK;wait 100;expect Conveyor_Motor=0;expect Warning_Horn=0']] });

  A({ title: 'Run-hour meter (RTO)', diff: 5,
    brief: 'Track how long Compressor has been running. While Comp_SS is on, Compressor runs. After 10 s of TOTAL run time (even across stops), light Service_Lamp. Reset_PB clears the meter.',
    concept: 'RTO keeps .ACC when its rung goes false. Only a RES instruction clears it.',
    hints: ['XIC(Comp_SS)OTE(Compressor); XIC(Compressor)RTO(Run_Hours,10000,0).', 'XIC(Reset_PB)RES(Run_Hours).', 'XIC(Run_Hours.DN)OTE(Service_Lamp);'],
    io: [['Comp_SS', 'sw', 'Compressor switch'], ['Reset_PB', 'pbNO', 'Reset meter'], ['Compressor', 'motor', 'Compressor'], ['Service_Lamp', 'lamp', 'Service due', { color: 'amber' }]],
    tags: [['Run_Hours', 'TIMER', 'Run-time meter']],
    solution: 'XIC(Comp_SS)OTE(Compressor);\nXIC(Compressor)RTO(Run_Hours,10000,0);\nXIC(Run_Hours.DN)OTE(Service_Lamp);\nXIC(Reset_PB)RES(Run_Hours);',
    tests: [['Retains time across stops', 'on Comp_SS;wait 6000;off Comp_SS;wait 2000;on Comp_SS;wait 4300;expect Service_Lamp=1'], ['Not before 10 s total', 'on Comp_SS;wait 6000;off Comp_SS;wait 2000;on Comp_SS;wait 3000;expect Service_Lamp=0'], ['Reset clears', 'on Comp_SS;wait 10300;off Comp_SS;tap Reset_PB;wait 100;expect Service_Lamp=0;expect Run_Hours.ACC=0']] });

  A({ title: 'Stairwell timer light', diff: 4,
    brief: 'Tapping Stair_PB turns on Stair_Light for 8 s, then it goes off. Tapping again while on restarts the 8 s.',
    concept: 'TOF on a momentary button gives a fixed "on time" after release.',
    hints: ['TOF on the button.', 'Light from .DN.', 'XIC(Stair_PB)TOF(Stair_Timer,8000,0); XIC(Stair_Timer.DN)OTE(Stair_Light);'],
    io: [['Stair_PB', 'pbNO', 'Stair light button'], ['Stair_Light', 'lamp', 'Stair light', { color: 'white' }]],
    tags: [['Stair_Timer', 'TIMER', 'Stair light timer']],
    solution: 'XIC(Stair_PB)TOF(Stair_Timer,8000,0);\nXIC(Stair_Timer.DN)OTE(Stair_Light);',
    tests: [['On after tap', 'tap Stair_PB;wait 7000;expect Stair_Light=1'], ['Off after 8 s', 'tap Stair_PB;wait 8300;expect Stair_Light=0'], ['Retrigger', 'tap Stair_PB;wait 6000;tap Stair_PB;wait 6000;expect Stair_Light=1']] });

  A({ title: 'Purge before ignition', diff: 5,
    brief: 'Burner_SS starts a 4 s air purge. Purge_Fan runs whenever Burner_SS is on. Purge_Lamp lights during the purge only, and Ignition energizes when the purge is complete.',
    concept: 'Use .TT and .DN to drive different steps from one timer.',
    hints: ['One TON driven by Burner_SS.', 'Purge_Lamp from .TT, Ignition from .DN.', 'XIC(Burner_SS)[OTE(Purge_Fan),TON(Purge_Timer,4000,0)];'],
    io: [['Burner_SS', 'sw', 'Burner on'], ['Purge_Fan', 'motor', 'Combustion air fan'], ['Purge_Lamp', 'lamp', 'Purging', { color: 'amber' }], ['Ignition', 'valve', 'Ignition transformer']],
    tags: [['Purge_Timer', 'TIMER', 'Purge timer']],
    solution: 'XIC(Burner_SS)[OTE(Purge_Fan),TON(Purge_Timer,4000,0)];\nXIC(Purge_Timer.TT)OTE(Purge_Lamp);\nXIC(Purge_Timer.DN)OTE(Ignition);',
    tests: [['Purging', 'on Burner_SS;wait 2000;expect Purge_Fan=1;expect Purge_Lamp=1;expect Ignition=0'], ['Ignite', 'on Burner_SS;wait 4300;expect Purge_Lamp=0;expect Ignition=1;expect Purge_Fan=1'], ['Off', 'on Burner_SS;wait 4300;off Burner_SS;wait 100;expect Ignition=0;expect Purge_Fan=0']] });

  A({ title: 'Fixed-length pulse', diff: 5,
    brief: 'A tap on Fire_PB must fire Kicker for exactly 1 s, no matter how short the tap was.',
    concept: 'Seal the output and use the timer done bit to break the seal.',
    hints: ['Seal-in: [XIC(Fire_PB),XIC(Kicker)]XIO(Kick_Timer.DN)OTE(Kicker).', 'Timer driven by Kicker.', 'XIC(Kicker)TON(Kick_Timer,1000,0);'],
    io: [['Fire_PB', 'pbNO', 'Fire kicker'], ['Kicker', 'valve', 'Kicker solenoid']],
    tags: [['Kick_Timer', 'TIMER', 'Kick length']],
    solution: '[XIC(Fire_PB),XIC(Kicker)]XIO(Kick_Timer.DN)OTE(Kicker);\nXIC(Kicker)TON(Kick_Timer,1000,0);',
    tests: [['On during pulse', 'tap Fire_PB;wait 600;expect Kicker=1'], ['Off after 1 s', 'tap Fire_PB;wait 1100;expect Kicker=0']] });

  A({ title: 'Sequential motor start', diff: 5,
    brief: 'Line_Start (N.O.) / Line_Stop (N.C.) seal in Line_Run. Motor_1 starts immediately, Motor_2 starts 2 s later, Motor_3 2 s after Motor_2. Stop drops all at once.',
    concept: 'Cascaded timers: each step starts the next timer.',
    hints: ['Seal Line_Run. Motor_1 from Line_Run.', 'TON T2 from Motor_1, TON T3 from Motor_2.', 'XIC(Motor_1)TON(T2,2000,0); XIC(T2.DN)OTE(Motor_2); XIC(Motor_2)TON(T3,2000,0); XIC(T3.DN)OTE(Motor_3);'],
    io: [['Line_Start', 'pbNO', 'Line start'], ['Line_Stop', 'pbNC', 'Line stop'], ['Motor_1', 'motor', 'Motor 1'], ['Motor_2', 'motor', 'Motor 2'], ['Motor_3', 'motor', 'Motor 3']],
    tags: [['Line_Run', 'BOOL', 'Line run'], ['T2', 'TIMER', 'Motor 2 delay'], ['T3', 'TIMER', 'Motor 3 delay']],
    solution: X.seal('Line_Start', 'Line_Stop', 'Line_Run') + '\nXIC(Line_Run)OTE(Motor_1);\nXIC(Motor_1)TON(T2,2000,0);\nXIC(T2.DN)OTE(Motor_2);\nXIC(Motor_2)TON(T3,2000,0);\nXIC(T3.DN)OTE(Motor_3);',
    tests: [['Motor 1 only', 'tap Line_Start;wait 1000;expect Motor_1=1;expect Motor_2=0;expect Motor_3=0'], ['Motors 1 and 2', 'tap Line_Start;wait 2600;expect Motor_2=1;expect Motor_3=0'], ['All three', 'tap Line_Start;wait 4600;expect Motor_3=1'], ['Stop all', 'tap Line_Start;wait 4600;tap Line_Stop;wait 100;expect Motor_1=0;expect Motor_2=0;expect Motor_3=0']] });

  A({ title: 'Motor feedback watchdog', diff: 6,
    brief: 'Agitator_SS commands Agitator. Its auxiliary contact Agitator_Aux should close within 3 s. If commanded and no feedback for 3 s, light Fail_Lamp AND drop the Agitator output. Turning the switch off clears the fault.',
    concept: 'Command vs feedback: a TON on "commanded AND not running" detects failure.',
    hints: ['XIC(Agitator_SS)XIO(Agitator_Aux)TON(FB_Timer,3000,0).', 'Fail from .DN. Add XIO(Fail_Lamp) into the output rung.', 'XIC(Agitator_SS)XIO(Fail_Lamp)OTE(Agitator);'],
    io: [['Agitator_SS', 'sw', 'Agitator switch'], ['Agitator_Aux', 'sens', 'Starter aux contact'], ['Agitator', 'motor', 'Agitator starter'], ['Fail_Lamp', 'lamp', 'Fail to start', { color: 'red' }]],
    tags: [['FB_Timer', 'TIMER', 'Feedback timer']],
    solution: 'XIC(Agitator_SS)XIO(Agitator_Aux)TON(FB_Timer,3000,0);\n[XIC(FB_Timer.DN),XIC(Fail_Lamp)]XIC(Agitator_SS)OTE(Fail_Lamp);\nXIC(Agitator_SS)XIO(Fail_Lamp)OTE(Agitator);',
    tests: [['Good start', 'on Agitator_SS;wait 500;on Agitator_Aux;wait 3000;expect Agitator=1;expect Fail_Lamp=0'], ['Fail', 'on Agitator_SS;wait 3300;expect Fail_Lamp=1;expect Agitator=0'], ['Clears when switched off', 'on Agitator_SS;wait 3300;off Agitator_SS;wait 100;expect Fail_Lamp=0']] });

  A({ title: 'Hand dryer', diff: 4,
    brief: 'Dryer_Fan and Heater run while Hand_Sensor sees hands and for 3 s after they leave.',
    concept: 'One TOF can drive several outputs.',
    hints: ['TOF on the sensor.', 'Branch two OTEs from .DN.', 'XIC(Hand_Sensor)TOF(Dry_Timer,3000,0); XIC(Dry_Timer.DN)[OTE(Dryer_Fan),OTE(Heater)];'],
    io: [['Hand_Sensor', 'sens', 'IR hand sensor'], ['Dryer_Fan', 'motor', 'Fan'], ['Heater', 'valve', 'Heater contactor']],
    tags: [['Dry_Timer', 'TIMER', 'Run-on']],
    solution: 'XIC(Hand_Sensor)TOF(Dry_Timer,3000,0);\nXIC(Dry_Timer.DN)[OTE(Dryer_Fan),OTE(Heater)];',
    tests: [['Running', 'on Hand_Sensor;wait 100;expect Dryer_Fan=1;expect Heater=1'], ['Run-on', 'on Hand_Sensor;wait 100;off Hand_Sensor;wait 2500;expect Dryer_Fan=1'], ['Stops', 'on Hand_Sensor;wait 100;off Hand_Sensor;wait 3300;expect Dryer_Fan=0;expect Heater=0']] });

  A({ title: 'Door warning flasher', diff: 5,
    brief: 'Door_Open_PB and Door_Close_PB jog the gate (Gate_Open / Gate_Close outputs, hold to run, interlocked). While the gate moves, Gate_Beacon flashes 0.5 s on / 0.5 s off.',
    concept: 'Reuse the flasher, gated by an OR of the two motion outputs.',
    hints: ['Gate rungs: XIC(Door_Open_PB)XIO(Gate_Close)OTE(Gate_Open), and the reverse.', 'Flasher enable = Gate_Open OR Gate_Close.', '[XIC(Gate_Open),XIC(Gate_Close)]XIO(F_On.DN)TON(F_Off,500,0); XIC(F_Off.DN)TON(F_On,500,0); XIC(F_Off.DN)OTE(Gate_Beacon);'],
    io: [['Door_Open_PB', 'pbNO', 'Open'], ['Door_Close_PB', 'pbNO', 'Close'], ['Gate_Open', 'motor', 'Gate open'], ['Gate_Close', 'motor', 'Gate close'], ['Gate_Beacon', 'lamp', 'Beacon', { color: 'amber' }]],
    tags: [['F_Off', 'TIMER', 'Flash off'], ['F_On', 'TIMER', 'Flash on']],
    solution: 'XIC(Door_Open_PB)XIO(Gate_Close)OTE(Gate_Open);\nXIC(Door_Close_PB)XIO(Gate_Open)OTE(Gate_Close);\n[XIC(Gate_Open),XIC(Gate_Close)]XIO(F_On.DN)TON(F_Off,500,0);\nXIC(F_Off.DN)TON(F_On,500,0);\nXIC(F_Off.DN)OTE(Gate_Beacon);',
    tests: [['Opening', 'press Door_Open_PB;wait 200;expect Gate_Open=1'], ['Beacon flashes on', 'press Door_Open_PB;wait 750;expect Gate_Beacon=1'], ['Beacon flashes off', 'press Door_Open_PB;wait 1250;expect Gate_Beacon=0'], ['No beacon at rest', 'wait 800;expect Gate_Beacon=0']] });

  A({ title: 'Two-speed start', diff: 5,
    brief: 'Fan_SS starts the fan on Low_Speed. After 3 s it switches to High_Speed (Low_Speed off). Never both at once.',
    concept: 'A TON .DN with XIC and XIO selects between two outputs.',
    hints: ['TON on Fan_SS.', 'Low = Fan_SS AND NOT DN; High = DN.', 'XIC(Fan_SS)XIO(Speed_Timer.DN)OTE(Low_Speed); XIC(Speed_Timer.DN)OTE(High_Speed);'],
    io: [['Fan_SS', 'sw', 'Fan switch'], ['Low_Speed', 'motor', 'Low speed contactor'], ['High_Speed', 'motor', 'High speed contactor']],
    tags: [['Speed_Timer', 'TIMER', 'Speed change timer']],
    solution: 'XIC(Fan_SS)TON(Speed_Timer,3000,0);\nXIC(Fan_SS)XIO(Speed_Timer.DN)OTE(Low_Speed);\nXIC(Speed_Timer.DN)OTE(High_Speed);',
    tests: [['Low first', 'on Fan_SS;wait 1500;expect Low_Speed=1;expect High_Speed=0'], ['High later', 'on Fan_SS;wait 3300;expect Low_Speed=0;expect High_Speed=1'], ['Off', 'on Fan_SS;wait 3300;off Fan_SS;wait 100;expect High_Speed=0;expect Low_Speed=0']] });

  A({ title: 'Star-delta starter', diff: 6,
    brief: 'Start_PB / Stop_PB (N.C.) seal in Main_Contactor. Star_Contactor is on for the first 3 s, then it drops and Delta_Contactor picks up. Star and Delta must never be on together.',
    concept: 'Reduced-voltage starting is a classic timer exercise. Interlock the two contactors.',
    hints: ['TON on Main_Contactor.', 'Star = Main AND NOT DN AND NOT Delta. Delta = DN AND NOT Star.', 'XIC(Main_Contactor)XIO(SD_Timer.DN)XIO(Delta_Contactor)OTE(Star_Contactor);'],
    io: [['Start_PB', 'pbNO', 'Start'], ['Stop_PB', 'pbNC', 'Stop'], ['Main_Contactor', 'motor', 'Main contactor'], ['Star_Contactor', 'motor', 'Star contactor'], ['Delta_Contactor', 'motor', 'Delta contactor']],
    tags: [['SD_Timer', 'TIMER', 'Star time']],
    solution: X.seal('Start_PB', 'Stop_PB', 'Main_Contactor') + '\nXIC(Main_Contactor)TON(SD_Timer,3000,0);\nXIC(Main_Contactor)XIO(SD_Timer.DN)XIO(Delta_Contactor)OTE(Star_Contactor);\nXIC(SD_Timer.DN)XIO(Star_Contactor)OTE(Delta_Contactor);',
    tests: [['Star first', 'tap Start_PB;wait 1500;expect Star_Contactor=1;expect Delta_Contactor=0;expect Main_Contactor=1'], ['Delta after 3 s', 'tap Start_PB;wait 3300;expect Star_Contactor=0;expect Delta_Contactor=1'], ['Stop', 'tap Start_PB;wait 3300;tap Stop_PB;wait 100;expect Delta_Contactor=0;expect Main_Contactor=0']] });

  A({ title: 'Car wash cycle', diff: 6,
    brief: 'Wash_Start (N.O.) starts a one-shot cycle: Soap valve 4 s, then Rinse valve 4 s, then Dryer 4 s, then everything stops until the next start. Use an internal Cycle bit sealed in and dropped when the last timer finishes.',
    concept: 'Cascaded TONs make a fixed-time sequence.',
    hints: ['Seal Cycle with XIO(Dry_T.DN) as the stop.', 'Soap_T from Cycle; Rinse_T from Soap_T.DN; Dry_T from Rinse_T.DN.', 'Soap = Cycle AND NOT Soap_T.DN; Rinse = Soap_T.DN AND NOT Rinse_T.DN; Dryer = Rinse_T.DN AND NOT Dry_T.DN.'],
    io: [['Wash_Start', 'pbNO', 'Start wash'], ['Soap', 'valve', 'Soap valve'], ['Rinse', 'valve', 'Rinse valve'], ['Dryer', 'motor', 'Dryer blower']],
    tags: [['Cycle', 'BOOL', 'Cycle running'], ['Soap_T', 'TIMER', 'Soap time'], ['Rinse_T', 'TIMER', 'Rinse time'], ['Dry_T', 'TIMER', 'Dry time']],
    solution: '[XIC(Wash_Start),XIC(Cycle)]XIO(Dry_T.DN)OTE(Cycle);\nXIC(Cycle)TON(Soap_T,4000,0);\nXIC(Soap_T.DN)TON(Rinse_T,4000,0);\nXIC(Rinse_T.DN)TON(Dry_T,4000,0);\nXIC(Cycle)XIO(Soap_T.DN)OTE(Soap);\nXIC(Soap_T.DN)XIO(Rinse_T.DN)OTE(Rinse);\nXIC(Rinse_T.DN)XIO(Dry_T.DN)OTE(Dryer);',
    tests: [['Soap', 'tap Wash_Start;wait 2000;expect Soap=1;expect Rinse=0;expect Dryer=0'], ['Rinse', 'tap Wash_Start;wait 6000;expect Soap=0;expect Rinse=1'], ['Dry', 'tap Wash_Start;wait 10000;expect Rinse=0;expect Dryer=1'], ['Done', 'tap Wash_Start;wait 13000;expect Dryer=0;expect Soap=0;expect Cycle=0']] });

  A({ title: 'Anti-short-cycle compressor', diff: 6,
    brief: 'A fridge compressor (Compressor) runs while Thermostat calls for cooling, BUT after it stops it must stay off for at least 5 s before it can restart, to protect the motor.',
    concept: 'Use a TOF on the compressor to create a "lockout" window after it stops.',
    hints: ['TOF driven by Compressor; while .TT is true we are in the lockout window.', 'Compressor = Thermostat AND NOT lockout.TT.', 'XIC(Compressor)TOF(Lockout,5000,0); XIC(Thermostat)XIO(Lockout.TT)OTE(Compressor);'],
    io: [['Thermostat', 'sens', 'Thermostat calling'], ['Compressor', 'motor', 'Compressor']],
    tags: [['Lockout', 'TIMER', 'Restart lockout']],
    solution: 'XIC(Compressor)TOF(Lockout,5000,0);\nXIC(Thermostat)XIO(Lockout.TT)OTE(Compressor);',
    tests: [['Runs on demand', 'on Thermostat;wait 200;expect Compressor=1'], ['Locked out after stop', 'on Thermostat;wait 200;off Thermostat;wait 1000;on Thermostat;wait 1000;expect Compressor=0'], ['Restarts after 5 s', 'on Thermostat;wait 200;off Thermostat;wait 1000;on Thermostat;wait 4500;expect Compressor=1']] });

  A({ title: 'Self-silencing horn', diff: 6,
    brief: 'When Overtemp turns on, Alarm_Lamp stays lit while the condition is present, but Alarm_Horn only sounds for the first 10 s.',
    concept: 'TON .TT is "on for the first PRE ms while the rung is true".',
    hints: ['TON on Overtemp, preset 10000.', 'Horn from .TT.', 'XIC(Overtemp)TON(Horn_Timer,10000,0); XIC(Horn_Timer.TT)OTE(Alarm_Horn); XIC(Overtemp)OTE(Alarm_Lamp);'],
    io: [['Overtemp', 'sens', 'Over-temperature switch'], ['Alarm_Lamp', 'lamp', 'Alarm', { color: 'red' }], ['Alarm_Horn', 'horn', 'Horn']],
    tags: [['Horn_Timer', 'TIMER', 'Horn time']],
    solution: 'XIC(Overtemp)TON(Horn_Timer,10000,0);\nXIC(Horn_Timer.TT)OTE(Alarm_Horn);\nXIC(Overtemp)OTE(Alarm_Lamp);',
    tests: [['Horn early', 'on Overtemp;wait 5000;expect Alarm_Horn=1;expect Alarm_Lamp=1'], ['Horn silent later', 'on Overtemp;wait 10500;expect Alarm_Horn=0;expect Alarm_Lamp=1']] });

  A({ title: 'Oven ready delay', diff: 5,
    brief: 'Oven_SS turns on the Heater. Ready_Lamp lights when Temp_OK has been continuously on for 5 s (temperature stable). If Temp_OK drops, the 5 s starts again.',
    concept: 'A TON as a "stable for" filter.',
    hints: ['XIC(Oven_SS)OTE(Heater).', 'TON on Oven_SS AND Temp_OK.', 'XIC(Oven_SS)XIC(Temp_OK)TON(Stable,5000,0); XIC(Stable.DN)OTE(Ready_Lamp);'],
    io: [['Oven_SS', 'sw', 'Oven on'], ['Temp_OK', 'sens', 'At temperature'], ['Heater', 'valve', 'Heater'], ['Ready_Lamp', 'lamp', 'Ready', { color: 'green' }]],
    tags: [['Stable', 'TIMER', 'Stable timer']],
    solution: 'XIC(Oven_SS)OTE(Heater);\nXIC(Oven_SS)XIC(Temp_OK)TON(Stable,5000,0);\nXIC(Stable.DN)OTE(Ready_Lamp);',
    tests: [['Heater', 'on Oven_SS;wait 100;expect Heater=1'], ['Ready', 'on Oven_SS;on Temp_OK;wait 5300;expect Ready_Lamp=1'], ['Dip restarts', 'on Oven_SS;on Temp_OK;wait 4000;off Temp_OK;wait 100;on Temp_OK;wait 3000;expect Ready_Lamp=0']] });

  A({ title: 'Interval dosing pump', diff: 6,
    brief: 'While Dose_Enable is on, Dosing_Pump runs 2 s, then rests 4 s, repeating. It starts with the 4 s rest.',
    concept: 'An asymmetric flasher: two timers with different presets.',
    hints: ['Rest_T (4000) restarts when Run_T is done.', 'Run_T (2000) is driven by Rest_T.DN.', 'XIC(Dose_Enable)XIO(Run_T.DN)TON(Rest_T,4000,0); XIC(Rest_T.DN)TON(Run_T,2000,0); XIC(Rest_T.DN)OTE(Dosing_Pump);'],
    io: [['Dose_Enable', 'sw', 'Dosing enable'], ['Dosing_Pump', 'motor', 'Dosing pump']],
    tags: [['Rest_T', 'TIMER', 'Rest time'], ['Run_T', 'TIMER', 'Run time']],
    solution: 'XIC(Dose_Enable)XIO(Run_T.DN)TON(Rest_T,4000,0);\nXIC(Rest_T.DN)TON(Run_T,2000,0);\nXIC(Rest_T.DN)OTE(Dosing_Pump);',
    tests: [['Resting', 'on Dose_Enable;wait 3000;expect Dosing_Pump=0'], ['Running', 'on Dose_Enable;wait 5000;expect Dosing_Pump=1'], ['Resting again', 'on Dose_Enable;wait 7000;expect Dosing_Pump=0'], ['Second dose', 'on Dose_Enable;wait 11000;expect Dosing_Pump=1']] });

  A({ title: 'Fill with timeout', diff: 7,
    brief: 'Fill_Start (N.O.) opens Fill_Valve (sealed). It closes when Tank_Full turns on. If the tank is not full within 8 s, close the valve and latch-on Fill_Fault (sealed) until Fault_Reset is pressed. A new fill cannot start while faulted.',
    concept: 'Supervising a process with a timeout timer.',
    hints: ['TON on Fill_Valve, preset 8000.', 'Valve seal breaks on Tank_Full, timeout DN or fault.', 'Fault seal: [XIC(Fill_TO.DN),XIC(Fill_Fault)]XIO(Fault_Reset)OTE(Fill_Fault);'],
    io: [['Fill_Start', 'pbNO', 'Start fill'], ['Fault_Reset', 'pbNO', 'Fault reset'], ['Tank_Full', 'sens', 'Tank full switch'], ['Fill_Valve', 'valve', 'Fill valve'], ['Fill_Fault', 'lamp', 'Fill timeout', { color: 'red' }]],
    tags: [['Fill_TO', 'TIMER', 'Fill timeout']],
    solution: '[XIC(Fill_Start),XIC(Fill_Valve)]XIO(Tank_Full)XIO(Fill_TO.DN)XIO(Fill_Fault)OTE(Fill_Valve);\nXIC(Fill_Valve)TON(Fill_TO,8000,0);\n[XIC(Fill_TO.DN),XIC(Fill_Fault)]XIO(Fault_Reset)OTE(Fill_Fault);',
    tests: [['Normal fill', 'tap Fill_Start;wait 3000;expect Fill_Valve=1;on Tank_Full;wait 100;expect Fill_Valve=0;expect Fill_Fault=0'], ['Timeout', 'tap Fill_Start;wait 8300;expect Fill_Valve=0;expect Fill_Fault=1'], ['Blocked while faulted', 'tap Fill_Start;wait 8300;tap Fill_Start;wait 200;expect Fill_Valve=0'], ['Reset', 'tap Fill_Start;wait 8300;tap Fault_Reset;wait 100;expect Fill_Fault=0;tap Fill_Start;wait 200;expect Fill_Valve=1']] });

  A({ title: 'Traffic light (one way)', diff: 6,
    brief: 'While Traffic_SS is on: Green 5 s, Yellow 2 s, Red 5 s, repeat. Exactly one lamp lit at a time.',
    concept: 'A repeating cascade: the last timer resets the first.',
    hints: ['G_T from Traffic_SS AND NOT R_T.DN; Y_T from G_T.DN; R_T from Y_T.DN.', 'Green = Traffic_SS AND NOT G_T.DN, Yellow = G_T.DN AND NOT Y_T.DN, Red = Y_T.DN.', 'XIC(Traffic_SS)XIO(R_T.DN)TON(G_T,5000,0); XIC(G_T.DN)TON(Y_T,2000,0); XIC(Y_T.DN)TON(R_T,5000,0);'],
    io: [['Traffic_SS', 'sw', 'Signal enable'], ['Green', 'lamp', 'Green', { color: 'green' }], ['Yellow', 'lamp', 'Yellow', { color: 'amber' }], ['Red', 'lamp', 'Red', { color: 'red' }]],
    tags: [['G_T', 'TIMER', 'Green time'], ['Y_T', 'TIMER', 'Yellow time'], ['R_T', 'TIMER', 'Red time']],
    solution: 'XIC(Traffic_SS)XIO(R_T.DN)TON(G_T,5000,0);\nXIC(G_T.DN)TON(Y_T,2000,0);\nXIC(Y_T.DN)TON(R_T,5000,0);\nXIC(Traffic_SS)XIO(G_T.DN)OTE(Green);\nXIC(G_T.DN)XIO(Y_T.DN)OTE(Yellow);\nXIC(Y_T.DN)OTE(Red);',
    tests: [['Green', 'on Traffic_SS;wait 2000;expect Green=1;expect Yellow=0;expect Red=0'], ['Yellow', 'on Traffic_SS;wait 6000;expect Green=0;expect Yellow=1;expect Red=0'], ['Red', 'on Traffic_SS;wait 9000;expect Yellow=0;expect Red=1'], ['Green again', 'on Traffic_SS;wait 13500;expect Green=1;expect Red=0']] });

  A({ title: 'Pedestrian crossing', diff: 7,
    brief: 'Car_Green is on normally. Walk_Request (N.O.) latches an internal Request. 3 s after the request, Car_Green goes off and Car_Yellow is on for 2 s, then Car_Red and Walk_Lamp for 6 s, then back to green and the request clears.',
    concept: 'A triggered sequence (not free-running) with a sealed request bit.',
    hints: ['Seal Request, dropped by the last timer done bit.', 'Chain: Req_T 3000 -> Yel_T 2000 -> Walk_T 6000.', 'Car_Green = NOT Req_T.DN; Car_Yellow = Req_T.DN AND NOT Yel_T.DN; Car_Red and Walk_Lamp = Yel_T.DN.'],
    io: [['Walk_Request', 'pbNO', 'Walk button'], ['Car_Green', 'lamp', 'Car green', { color: 'green' }], ['Car_Yellow', 'lamp', 'Car yellow', { color: 'amber' }], ['Car_Red', 'lamp', 'Car red', { color: 'red' }], ['Walk_Lamp', 'lamp', 'Walk', { color: 'white' }]],
    tags: [['Request', 'BOOL', 'Crossing requested'], ['Req_T', 'TIMER', 'Request delay'], ['Yel_T', 'TIMER', 'Yellow'], ['Walk_T', 'TIMER', 'Walk time']],
    solution: '[XIC(Walk_Request),XIC(Request)]XIO(Walk_T.DN)OTE(Request);\nXIC(Request)TON(Req_T,3000,0);\nXIC(Req_T.DN)TON(Yel_T,2000,0);\nXIC(Yel_T.DN)TON(Walk_T,6000,0);\nXIO(Req_T.DN)OTE(Car_Green);\nXIC(Req_T.DN)XIO(Yel_T.DN)OTE(Car_Yellow);\nXIC(Yel_T.DN)[OTE(Car_Red),OTE(Walk_Lamp)];',
    tests: [['Green normally', 'wait 1000;expect Car_Green=1;expect Walk_Lamp=0'], ['Still green 2 s after request', 'tap Walk_Request;wait 2000;expect Car_Green=1'], ['Yellow', 'tap Walk_Request;wait 4000;expect Car_Green=0;expect Car_Yellow=1'], ['Walk', 'tap Walk_Request;wait 7000;expect Car_Red=1;expect Walk_Lamp=1;expect Car_Yellow=0'], ['Back to green', 'tap Walk_Request;wait 12000;expect Car_Green=1;expect Walk_Lamp=0;expect Request=0']] });

  A({ title: 'Elevator door dwell', diff: 6,
    brief: 'Door_Open_PB opens the door (Door_Open_Cmd sealed). The door stays open 4 s, then the command drops. While open, Door_Edge (safety edge) being on restarts the 4 s.',
    concept: 'Reset a running TON by breaking its rung.',
    hints: ['Seal the command, broken by Dwell.DN.', 'TON rung: XIC(Door_Open_Cmd)XIO(Door_Edge).', '[XIC(Door_Open_PB),XIC(Door_Open_Cmd)]XIO(Dwell.DN)OTE(Door_Open_Cmd); XIC(Door_Open_Cmd)XIO(Door_Edge)TON(Dwell,4000,0);'],
    io: [['Door_Open_PB', 'pbNO', 'Door open button'], ['Door_Edge', 'sens', 'Safety edge'], ['Door_Open_Cmd', 'valve', 'Door operator open']],
    tags: [['Dwell', 'TIMER', 'Door dwell']],
    solution: '[XIC(Door_Open_PB),XIC(Door_Open_Cmd)]XIO(Dwell.DN)OTE(Door_Open_Cmd);\nXIC(Door_Open_Cmd)XIO(Door_Edge)TON(Dwell,4000,0);',
    tests: [['Opens', 'tap Door_Open_PB;wait 2000;expect Door_Open_Cmd=1'], ['Closes after 4 s', 'tap Door_Open_PB;wait 4300;expect Door_Open_Cmd=0'], ['Edge restarts dwell', 'tap Door_Open_PB;wait 3000;on Door_Edge;wait 500;off Door_Edge;wait 3000;expect Door_Open_Cmd=1']] });

  A({ title: 'Two-direction traffic light', diff: 8,
    brief: 'While Signal_SS is on: NS_Green 5 s, NS_Yellow 2 s, then EW_Green 5 s, EW_Yellow 2 s, repeat. NS_Red is on whenever NS is not green or yellow; same for EW_Red.',
    concept: 'Four cascaded timers in a loop, with derived red lamps.',
    hints: ['T1..T4 = 5000, 2000, 5000, 2000; T1 rung XIO(T4.DN).', 'NS_Green = Signal_SS AND NOT T1.DN; NS_Yellow = T1.DN AND NOT T2.DN; EW_Green = T2.DN AND NOT T3.DN; EW_Yellow = T3.DN.', 'NS_Red = Signal_SS AND NOT NS_Green AND NOT NS_Yellow.'],
    io: [['Signal_SS', 'sw', 'Signals on'], ['NS_Green', 'lamp', 'N/S green', { color: 'green' }], ['NS_Yellow', 'lamp', 'N/S yellow', { color: 'amber' }], ['NS_Red', 'lamp', 'N/S red', { color: 'red' }], ['EW_Green', 'lamp', 'E/W green', { color: 'green' }], ['EW_Yellow', 'lamp', 'E/W yellow', { color: 'amber' }], ['EW_Red', 'lamp', 'E/W red', { color: 'red' }]],
    tags: [['T1', 'TIMER', 'NS green'], ['T2', 'TIMER', 'NS yellow'], ['T3', 'TIMER', 'EW green'], ['T4', 'TIMER', 'EW yellow']],
    solution: 'XIC(Signal_SS)XIO(T4.DN)TON(T1,5000,0);\nXIC(T1.DN)TON(T2,2000,0);\nXIC(T2.DN)TON(T3,5000,0);\nXIC(T3.DN)TON(T4,2000,0);\nXIC(Signal_SS)XIO(T1.DN)OTE(NS_Green);\nXIC(T1.DN)XIO(T2.DN)OTE(NS_Yellow);\nXIC(T2.DN)XIO(T3.DN)OTE(EW_Green);\nXIC(T3.DN)OTE(EW_Yellow);\nXIC(Signal_SS)XIO(NS_Green)XIO(NS_Yellow)OTE(NS_Red);\nXIC(Signal_SS)XIO(EW_Green)XIO(EW_Yellow)OTE(EW_Red);',
    tests: [['NS green', 'on Signal_SS;wait 2000;expect NS_Green=1;expect EW_Red=1;expect NS_Red=0'], ['NS yellow', 'on Signal_SS;wait 6000;expect NS_Yellow=1;expect EW_Red=1'], ['EW green', 'on Signal_SS;wait 9000;expect EW_Green=1;expect NS_Red=1;expect EW_Red=0'], ['EW yellow', 'on Signal_SS;wait 13000;expect EW_Yellow=1;expect NS_Red=1'], ['Back to NS', 'on Signal_SS;wait 16000;expect NS_Green=1']] });

  A({ title: 'Level 3 project: parking garage ventilation', diff: 8,
    brief: 'CO_High from a gas detector starts Vent_Fan immediately, and the fan runs at least 10 s after CO clears. If CO_High stays on for 15 s continuously, sound CO_Horn and flash CO_Beacon (0.5 s on/off) while CO_High is on. Fan_Test_PB runs the fan while held.',
    concept: 'TOF run-on, TON alarm delay and a flasher working together.',
    hints: ['Fan: [XIC(Fan_RunOn.DN),XIC(Fan_Test_PB)]OTE(Vent_Fan) with XIC(CO_High)TOF(Fan_RunOn,10000,0).', 'Alarm: XIC(CO_High)TON(CO_Alarm_T,15000,0).', 'Flasher enabled by CO_Alarm_T.DN; horn from CO_Alarm_T.DN.'],
    io: [['CO_High', 'sens', 'CO detector high'], ['Fan_Test_PB', 'pbNO', 'Fan test'], ['Vent_Fan', 'motor', 'Ventilation fan'], ['CO_Horn', 'horn', 'CO horn'], ['CO_Beacon', 'lamp', 'CO beacon', { color: 'red' }]],
    tags: [['Fan_RunOn', 'TIMER', 'Fan run-on'], ['CO_Alarm_T', 'TIMER', 'CO alarm delay'], ['Fl_Off', 'TIMER', 'Flash off'], ['Fl_On', 'TIMER', 'Flash on']],
    solution: 'XIC(CO_High)TOF(Fan_RunOn,10000,0);\n[XIC(Fan_RunOn.DN),XIC(Fan_Test_PB)]OTE(Vent_Fan);\nXIC(CO_High)TON(CO_Alarm_T,15000,0);\nXIC(CO_Alarm_T.DN)OTE(CO_Horn);\nXIC(CO_Alarm_T.DN)XIO(Fl_On.DN)TON(Fl_Off,500,0);\nXIC(Fl_Off.DN)TON(Fl_On,500,0);\nXIC(Fl_Off.DN)OTE(CO_Beacon);',
    tests: [['Fan on CO', 'on CO_High;wait 100;expect Vent_Fan=1;expect CO_Horn=0'], ['Run-on', 'on CO_High;wait 2000;off CO_High;wait 9000;expect Vent_Fan=1'], ['Fan stops', 'on CO_High;wait 2000;off CO_High;wait 10500;expect Vent_Fan=0'], ['Horn after 15 s', 'on CO_High;wait 15300;expect CO_Horn=1'], ['Beacon flashes', 'on CO_High;wait 15750;expect CO_Beacon=1;wait 500;expect CO_Beacon=0'], ['Test button', 'press Fan_Test_PB;wait 100;expect Vent_Fan=1']] });

  // ======================= LEVEL 4 =======================
  X.level(4, 'Latch, Unlatch & One-shots', 'OTL/OTU retentive outputs, ONS, OSR, OSF, toggles and alarms.');

  A({ title: 'Start/stop with OTL and OTU', diff: 3,
    brief: 'Use latch/unlatch instead of a seal-in: Start_PB latches Fan_Motor, Stop_PB (N.C.) unlatches it.',
    concept: 'OTL sets a bit and leaves it set. OTU clears it. The bit keeps its value when the rung goes false.',
    hints: ['Two rungs.', 'Stop is N.C.: pressing it makes the bit 0, so use XIO.', 'XIC(Start_PB)OTL(Fan_Motor); XIO(Stop_PB)OTU(Fan_Motor);'],
    io: [['Start_PB', 'pbNO', 'Start'], ['Stop_PB', 'pbNC', 'Stop'], ['Fan_Motor', 'motor', 'Fan motor']],
    solution: 'XIC(Start_PB)OTL(Fan_Motor);\nXIO(Stop_PB)OTU(Fan_Motor);',
    tests: X.sealTests('Start_PB', 'Stop_PB', 'Fan_Motor') });

  A({ title: 'Latched alarm with reset', diff: 3,
    brief: 'A brief Over_Pressure event must latch the red Pressure_Alarm lamp on. It stays on after the pressure is normal until Alarm_Reset is pressed.',
    concept: 'Latched alarms make sure short events are not missed.',
    hints: ['OTL from the sensor.', 'OTU from the reset button.', 'XIC(Over_Pressure)OTL(Pressure_Alarm); XIC(Alarm_Reset)OTU(Pressure_Alarm);'],
    io: [['Over_Pressure', 'sens', 'Over-pressure switch'], ['Alarm_Reset', 'pbNO', 'Alarm reset'], ['Pressure_Alarm', 'lamp', 'Pressure alarm', { color: 'red' }]],
    solution: 'XIC(Over_Pressure)OTL(Pressure_Alarm);\nXIC(Alarm_Reset)OTU(Pressure_Alarm);',
    tests: [['Latches', 'on Over_Pressure;wait 100;off Over_Pressure;wait 500;expect Pressure_Alarm=1'], ['Resets', 'on Over_Pressure;wait 100;off Over_Pressure;tap Alarm_Reset;wait 100;expect Pressure_Alarm=0']] });

  A({ title: 'Reset only when healthy', diff: 4,
    brief: 'Like the last exercise, but Alarm_Reset must only clear Temp_Alarm if the High_Temp condition has gone away.',
    concept: 'Add conditions to the unlatch rung.',
    hints: ['XIO the condition on the reset rung.', 'XIC(Alarm_Reset)XIO(High_Temp)OTU(Temp_Alarm).', 'XIC(High_Temp)OTL(Temp_Alarm); XIC(Alarm_Reset)XIO(High_Temp)OTU(Temp_Alarm);'],
    io: [['High_Temp', 'sens', 'High temperature'], ['Alarm_Reset', 'pbNO', 'Reset'], ['Temp_Alarm', 'lamp', 'Temp alarm', { color: 'red' }]],
    solution: 'XIC(High_Temp)OTL(Temp_Alarm);\nXIC(Alarm_Reset)XIO(High_Temp)OTU(Temp_Alarm);',
    tests: [['Cannot reset while hot', 'on High_Temp;wait 100;press Alarm_Reset;wait 100;expect Temp_Alarm=1'], ['Reset when cool', 'on High_Temp;wait 100;off High_Temp;tap Alarm_Reset;wait 100;expect Temp_Alarm=0']] });

  A({ title: 'Unlatch has priority', diff: 4,
    brief: 'If someone holds both Start_PB and Stop_PB (N.C.), Press_Motor must be OFF. Order your OTL and OTU rungs so the unlatch wins.',
    concept: 'With OTL/OTU the LAST rung to write the bit in the scan wins.',
    hints: ['Put the OTU rung after the OTL rung.', 'The final state of the scan is what goes to the output card.', 'XIC(Start_PB)OTL(Press_Motor); XIO(Stop_PB)OTU(Press_Motor);'],
    io: [['Start_PB', 'pbNO', 'Start'], ['Stop_PB', 'pbNC', 'Stop'], ['Press_Motor', 'motor', 'Press motor']],
    starter: 'XIO(Stop_PB)OTU(Press_Motor);\nXIC(Start_PB)OTL(Press_Motor);',
    solution: 'XIC(Start_PB)OTL(Press_Motor);\nXIO(Stop_PB)OTU(Press_Motor);',
    tests: [['Both held = off', 'press Start_PB;press Stop_PB;wait 100;expect Press_Motor=0'], ['Normal start', 'tap Start_PB;wait 200;expect Press_Motor=1']] });

  A({ title: 'Push-on / push-off (ONS toggle)', diff: 5,
    brief: 'One button, Toggle_PB, alternately turns Light on and off with each press. Holding the button must not make it flicker.',
    concept: 'ONS (One Shot) passes power for exactly ONE scan when its rung goes true. Its storage bit remembers the last state.',
    hints: ['Make a one-scan pulse: XIC(Toggle_PB)ONS(Toggle_Storage)OTE(Toggle_Pulse).', 'Flip-flop: [XIC(Toggle_Pulse)XIO(Light), XIO(Toggle_Pulse)XIC(Light)]OTE(Light).', 'XIC(Toggle_PB)ONS(Toggle_Storage)OTE(Toggle_Pulse); [XIC(Toggle_Pulse)XIO(Light),XIO(Toggle_Pulse)XIC(Light)]OTE(Light);'],
    io: [['Toggle_PB', 'pbNO', 'Toggle button'], ['Light', 'lamp', 'Light', { color: 'white' }]],
    tags: [['Toggle_Storage', 'BOOL', 'ONS storage'], ['Toggle_Pulse', 'BOOL', 'One-scan pulse']],
    solution: 'XIC(Toggle_PB)ONS(Toggle_Storage)OTE(Toggle_Pulse);\n[XIC(Toggle_Pulse)XIO(Light),XIO(Toggle_Pulse)XIC(Light)]OTE(Light);',
    tests: [['First press on', 'tap Toggle_PB;wait 100;expect Light=1'], ['Second press off', 'tap Toggle_PB;wait 100;tap Toggle_PB;wait 100;expect Light=0'], ['Holding does not flicker', 'press Toggle_PB;wait 2000;expect Light=1'], ['Third press on', 'pulse Toggle_PB 3;wait 100;expect Light=1']] });

  A({ title: 'Count presses with ONS + latches', diff: 4,
    brief: 'A ring-out bell: each press of Bell_PB should only latch Bell_Rang once. Use ONS so that holding the button latches Bell_Rang on the rising edge; Bell_Clear unlatches it. Also turn on Bell while the button is held.',
    concept: 'ONS in front of OTL means the latch only happens on the edge.',
    hints: ['XIC(Bell_PB)OTE(Bell).', 'XIC(Bell_PB)ONS(Bell_OS)OTL(Bell_Rang).', 'XIC(Bell_Clear)OTU(Bell_Rang);'],
    io: [['Bell_PB', 'pbNO', 'Bell button'], ['Bell_Clear', 'pbNO', 'Clear'], ['Bell', 'horn', 'Bell'], ['Bell_Rang', 'lamp', 'Bell rang', { color: 'amber' }]],
    tags: [['Bell_OS', 'BOOL', 'ONS storage']],
    solution: 'XIC(Bell_PB)OTE(Bell);\nXIC(Bell_PB)ONS(Bell_OS)OTL(Bell_Rang);\nXIC(Bell_Clear)OTU(Bell_Rang);',
    tests: [['Latched on edge', 'tap Bell_PB;wait 100;expect Bell_Rang=1'], ['Clear while held does not re-latch', 'press Bell_PB;wait 100;press Bell_Clear;wait 100;release Bell_Clear;wait 100;expect Bell_Rang=0;expect Bell=1']] });

  A({ title: 'OSR rising-edge pulse', diff: 5,
    brief: 'Each time Part_Sensor sees a new part, add the part to a tally by pulsing Tally_Pulse for one scan using OSR, and latch the green Part_Seen lamp. Part_Clear unlatches Part_Seen.',
    concept: 'OSR(Storage, Output) is an output-type one-shot: its Output bit is on for one scan on a false-to-true transition, and the rest of the rung keeps going.',
    hints: ['XIC(Part_Sensor)OSR(Part_OS,Tally_Pulse).', 'XIC(Tally_Pulse)OTL(Part_Seen).', 'XIC(Part_Clear)OTU(Part_Seen);'],
    io: [['Part_Sensor', 'sens', 'Part sensor'], ['Part_Clear', 'pbNO', 'Clear'], ['Part_Seen', 'lamp', 'Part seen', { color: 'green' }]],
    tags: [['Part_OS', 'BOOL', 'OSR storage'], ['Tally_Pulse', 'BOOL', 'One-scan pulse']],
    solution: 'XIC(Part_Sensor)OSR(Part_OS,Tally_Pulse);\nXIC(Tally_Pulse)OTL(Part_Seen);\nXIC(Part_Clear)OTU(Part_Seen);',
    tests: [['Pulse is one scan', 'on Part_Sensor;wait 100;expect Tally_Pulse=0;expect Part_Seen=1'], ['Clear while part present stays clear', 'on Part_Sensor;wait 100;tap Part_Clear;wait 100;expect Part_Seen=0'], ['Next part latches again', 'on Part_Sensor;wait 100;tap Part_Clear;off Part_Sensor;wait 100;on Part_Sensor;wait 100;expect Part_Seen=1']] });

  A({ title: 'OSF: box has passed', diff: 5,
    brief: 'When a box LEAVES the photo-eye Box_PE (falling edge), latch Box_Passed. Box_Reset unlatches it. Nothing must happen while the box is still in front of the eye.',
    concept: 'OSF gives a one-scan pulse on a true-to-false transition of its rung.',
    hints: ['XIC(Box_PE)OSF(Box_OS,Box_Left).', 'XIC(Box_Left)OTL(Box_Passed).', 'XIC(Box_Reset)OTU(Box_Passed);'],
    io: [['Box_PE', 'sens', 'Box photo-eye'], ['Box_Reset', 'pbNO', 'Reset'], ['Box_Passed', 'lamp', 'Box passed', { color: 'blue' }]],
    tags: [['Box_OS', 'BOOL', 'OSF storage'], ['Box_Left', 'BOOL', 'Falling edge pulse']],
    solution: 'XIC(Box_PE)OSF(Box_OS,Box_Left);\nXIC(Box_Left)OTL(Box_Passed);\nXIC(Box_Reset)OTU(Box_Passed);',
    tests: [['Not while blocked', 'on Box_PE;wait 300;expect Box_Passed=0'], ['Latch on exit', 'on Box_PE;wait 300;off Box_PE;wait 100;expect Box_Passed=1'], ['Reset', 'on Box_PE;wait 300;off Box_PE;wait 100;tap Box_Reset;wait 100;expect Box_Passed=0']] });

  A({ title: 'Alarm with acknowledge', diff: 6,
    brief: 'Low_Oil latches Oil_Alarm (internal). While Oil_Alarm is latched and not yet acknowledged, Alarm_Horn sounds. Ack_PB silences the horn (latch Acked). Oil_Lamp is on while Oil_Alarm is latched. Reset_PB clears Oil_Alarm and Acked only when Low_Oil is gone.',
    concept: 'The common ISA alarm pattern: latch, acknowledge, reset.',
    hints: ['XIC(Low_Oil)OTL(Oil_Alarm); XIC(Ack_PB)XIC(Oil_Alarm)OTL(Acked).', 'Horn = Oil_Alarm AND NOT Acked.', 'XIC(Reset_PB)XIO(Low_Oil)[OTU(Oil_Alarm),OTU(Acked)];'],
    io: [['Low_Oil', 'sens', 'Low oil switch'], ['Ack_PB', 'pbNO', 'Acknowledge'], ['Reset_PB', 'pbNO', 'Reset'], ['Alarm_Horn', 'horn', 'Horn'], ['Oil_Lamp', 'lamp', 'Low oil', { color: 'red' }]],
    tags: [['Oil_Alarm', 'BOOL', 'Oil alarm latched'], ['Acked', 'BOOL', 'Acknowledged']],
    solution: 'XIC(Low_Oil)OTL(Oil_Alarm);\nXIC(Ack_PB)XIC(Oil_Alarm)OTL(Acked);\nXIC(Reset_PB)XIO(Low_Oil)[OTU(Oil_Alarm),OTU(Acked)];\nXIC(Oil_Alarm)XIO(Acked)OTE(Alarm_Horn);\nXIC(Oil_Alarm)OTE(Oil_Lamp);',
    tests: [['Horn sounds', 'on Low_Oil;wait 100;expect Alarm_Horn=1;expect Oil_Lamp=1'], ['Ack silences', 'on Low_Oil;wait 100;tap Ack_PB;wait 100;expect Alarm_Horn=0;expect Oil_Lamp=1'], ['Reset blocked while low', 'on Low_Oil;wait 100;tap Ack_PB;tap Reset_PB;wait 100;expect Oil_Lamp=1'], ['Reset clears', 'on Low_Oil;wait 100;tap Ack_PB;off Low_Oil;tap Reset_PB;wait 100;expect Oil_Lamp=0;expect Alarm_Horn=0']] });

  A({ title: 'Toggle with OSR', diff: 5,
    brief: 'Same push-on/push-off function, now using OSR: Mode_PB toggles Auto_Mode (and Auto_Lamp follows it).',
    concept: 'OSR outputs the pulse on a separate bit, so it can go straight into the toggle logic.',
    hints: ['XIC(Mode_PB)OSR(Mode_OS,Mode_Pulse).', 'Flip-flop on Auto_Mode.', '[XIC(Mode_Pulse)XIO(Auto_Mode),XIO(Mode_Pulse)XIC(Auto_Mode)]OTE(Auto_Mode); XIC(Auto_Mode)OTE(Auto_Lamp);'],
    io: [['Mode_PB', 'pbNO', 'Auto mode toggle'], ['Auto_Lamp', 'lamp', 'Auto mode', { color: 'blue' }]],
    tags: [['Mode_OS', 'BOOL', 'OSR storage'], ['Mode_Pulse', 'BOOL', 'Pulse'], ['Auto_Mode', 'BOOL', 'Auto mode']],
    solution: 'XIC(Mode_PB)OSR(Mode_OS,Mode_Pulse);\n[XIC(Mode_Pulse)XIO(Auto_Mode),XIO(Mode_Pulse)XIC(Auto_Mode)]OTE(Auto_Mode);\nXIC(Auto_Mode)OTE(Auto_Lamp);',
    tests: [['On', 'tap Mode_PB;wait 100;expect Auto_Lamp=1'], ['Off', 'pulse Mode_PB 2;wait 100;expect Auto_Lamp=0'], ['Held', 'press Mode_PB;wait 1000;expect Auto_Lamp=1']] });

  A({ title: 'Auto relock door', diff: 5,
    brief: 'Code_OK (pulse from a keypad) latches Door_Unlock. The door relocks automatically 5 s later. Lock_PB relocks immediately.',
    concept: 'A timer can unlatch an OTL.',
    hints: ['XIC(Code_OK)OTL(Door_Unlock).', 'XIC(Door_Unlock)TON(Relock_T,5000,0).', '[XIC(Relock_T.DN),XIC(Lock_PB)]OTU(Door_Unlock);'],
    io: [['Code_OK', 'pbNO', 'Keypad code OK'], ['Lock_PB', 'pbNO', 'Lock now'], ['Door_Unlock', 'valve', 'Door strike']],
    tags: [['Relock_T', 'TIMER', 'Relock timer']],
    solution: 'XIC(Code_OK)OTL(Door_Unlock);\nXIC(Door_Unlock)TON(Relock_T,5000,0);\n[XIC(Relock_T.DN),XIC(Lock_PB)]OTU(Door_Unlock);',
    tests: [['Unlocked', 'tap Code_OK;wait 3000;expect Door_Unlock=1'], ['Relocks', 'tap Code_OK;wait 5300;expect Door_Unlock=0'], ['Manual lock', 'tap Code_OK;wait 1000;tap Lock_PB;wait 100;expect Door_Unlock=0']] });

  A({ title: 'Fill / drain mutual exclusion', diff: 5,
    brief: 'Fill_PB latches Fill_Valve and unlatches Drain_Valve. Drain_PB latches Drain_Valve and unlatches Fill_Valve. Stop_PB (N.C.) unlatches both.',
    concept: 'One rung can latch one bit and unlatch another (parallel outputs).',
    hints: ['XIC(Fill_PB)[OTL(Fill_Valve),OTU(Drain_Valve)].', 'Same for drain.', 'XIO(Stop_PB)[OTU(Fill_Valve),OTU(Drain_Valve)];'],
    io: [['Fill_PB', 'pbNO', 'Fill'], ['Drain_PB', 'pbNO', 'Drain'], ['Stop_PB', 'pbNC', 'Stop'], ['Fill_Valve', 'valve', 'Fill valve'], ['Drain_Valve', 'valve', 'Drain valve']],
    solution: 'XIC(Fill_PB)[OTL(Fill_Valve),OTU(Drain_Valve)];\nXIC(Drain_PB)[OTL(Drain_Valve),OTU(Fill_Valve)];\nXIO(Stop_PB)[OTU(Fill_Valve),OTU(Drain_Valve)];',
    tests: [['Fill', 'tap Fill_PB;wait 100;expect Fill_Valve=1;expect Drain_Valve=0'], ['Switch to drain', 'tap Fill_PB;tap Drain_PB;wait 100;expect Fill_Valve=0;expect Drain_Valve=1'], ['Stop', 'tap Drain_PB;tap Stop_PB;wait 100;expect Drain_Valve=0']] });

  A({ title: 'Multiple faults, common reset', diff: 5,
    brief: 'Three faults (Motor_Fault, Air_Fault, Guard_Fault) each latch their own lamp (Motor_F_Lamp, Air_F_Lamp, Guard_F_Lamp). Fault_Reset clears each lamp only if its fault input is gone. Any_Fault is on while any lamp is lit.',
    concept: 'Repeat the pattern cleanly; summarize with an OR rung.',
    hints: ['Two rungs per fault (latch, conditional unlatch).', 'Any_Fault: three-leg branch.', '[XIC(Motor_F_Lamp),XIC(Air_F_Lamp),XIC(Guard_F_Lamp)]OTE(Any_Fault);'],
    io: [['Motor_Fault', 'sens', 'Motor fault'], ['Air_Fault', 'sens', 'Air fault'], ['Guard_Fault', 'sens', 'Guard fault'], ['Fault_Reset', 'pbNO', 'Reset'], ['Motor_F_Lamp', 'lamp', 'Motor fault', { color: 'red' }], ['Air_F_Lamp', 'lamp', 'Air fault', { color: 'red' }], ['Guard_F_Lamp', 'lamp', 'Guard fault', { color: 'red' }], ['Any_Fault', 'horn', 'Fault horn']],
    solution: 'XIC(Motor_Fault)OTL(Motor_F_Lamp);\nXIC(Fault_Reset)XIO(Motor_Fault)OTU(Motor_F_Lamp);\nXIC(Air_Fault)OTL(Air_F_Lamp);\nXIC(Fault_Reset)XIO(Air_Fault)OTU(Air_F_Lamp);\nXIC(Guard_Fault)OTL(Guard_F_Lamp);\nXIC(Fault_Reset)XIO(Guard_Fault)OTU(Guard_F_Lamp);\n[XIC(Motor_F_Lamp),XIC(Air_F_Lamp),XIC(Guard_F_Lamp)]OTE(Any_Fault);',
    tests: [['Air latches', 'on Air_Fault;wait 100;off Air_Fault;wait 100;expect Air_F_Lamp=1;expect Any_Fault=1'], ['Partial reset', 'on Air_Fault;on Guard_Fault;wait 100;off Air_Fault;tap Fault_Reset;wait 100;expect Air_F_Lamp=0;expect Guard_F_Lamp=1'], ['All clear', 'on Motor_Fault;wait 100;off Motor_Fault;tap Fault_Reset;wait 100;expect Any_Fault=0']] });

  A({ title: 'First-out annunciator', diff: 7,
    brief: 'Three trips (Trip_A, Trip_B, Trip_C) each latch their own alarm bit (Alm_A, Alm_B, Alm_C). The FIRST one to occur also latches its First_A / First_B / First_C lamp; later trips do not set a first-out. Reset_PB clears everything.',
    concept: 'First-out logic: a first-out may only latch if no first-out is already set.',
    hints: ['Latch Alm_x from Trip_x.', 'First_A latches from Trip_A only if First_B and First_C are off.', 'XIC(Reset_PB)[OTU(Alm_A),OTU(Alm_B),OTU(Alm_C),OTU(First_A),OTU(First_B),OTU(First_C)];'],
    io: [['Trip_A', 'sens', 'Trip A'], ['Trip_B', 'sens', 'Trip B'], ['Trip_C', 'sens', 'Trip C'], ['Reset_PB', 'pbNO', 'Reset'], ['First_A', 'lamp', 'First out A', { color: 'red' }], ['First_B', 'lamp', 'First out B', { color: 'red' }], ['First_C', 'lamp', 'First out C', { color: 'red' }]],
    tags: [['Alm_A', 'BOOL', 'Alarm A'], ['Alm_B', 'BOOL', 'Alarm B'], ['Alm_C', 'BOOL', 'Alarm C']],
    solution: 'XIC(Trip_A)OTL(Alm_A);\nXIC(Trip_B)OTL(Alm_B);\nXIC(Trip_C)OTL(Alm_C);\nXIC(Trip_A)XIO(First_B)XIO(First_C)OTL(First_A);\nXIC(Trip_B)XIO(First_A)XIO(First_C)OTL(First_B);\nXIC(Trip_C)XIO(First_A)XIO(First_B)OTL(First_C);\nXIC(Reset_PB)[OTU(Alm_A),OTU(Alm_B),OTU(Alm_C),OTU(First_A),OTU(First_B),OTU(First_C)];',
    tests: [['B first then A', 'on Trip_B;wait 100;on Trip_A;wait 100;expect First_B=1;expect First_A=0;expect Alm_A=1'], ['C first', 'on Trip_C;wait 100;on Trip_B;wait 100;expect First_C=1;expect First_B=0'], ['Reset', 'on Trip_C;wait 100;off Trip_C;tap Reset_PB;wait 100;expect First_C=0;expect Alm_C=0'], ['New first after reset', 'on Trip_C;wait 100;off Trip_C;tap Reset_PB;on Trip_A;wait 100;expect First_A=1']] });

  A({ title: 'One cycle per press', diff: 6,
    brief: 'Cycle_PB starts a 3 s Stamp cycle (Stamp output on for 3 s). Holding the button down must NOT start a second cycle when the first ends; the operator must release and press again.',
    concept: 'ONS in front of a latch stops a held button from retriggering.',
    hints: ['XIC(Cycle_PB)ONS(Cycle_OS)OTL(Stamp).', 'XIC(Stamp)TON(Stamp_T,3000,0); XIC(Stamp_T.DN)OTU(Stamp).', 'ONS + OTL + TON + OTU.'],
    io: [['Cycle_PB', 'pbNO', 'Cycle start'], ['Stamp', 'valve', 'Stamp cylinder']],
    tags: [['Cycle_OS', 'BOOL', 'ONS storage'], ['Stamp_T', 'TIMER', 'Stamp time']],
    solution: 'XIC(Cycle_PB)ONS(Cycle_OS)OTL(Stamp);\nXIC(Stamp)TON(Stamp_T,3000,0);\nXIC(Stamp_T.DN)OTU(Stamp);',
    tests: [['Cycle runs', 'tap Cycle_PB;wait 2000;expect Stamp=1'], ['Cycle ends', 'tap Cycle_PB;wait 3300;expect Stamp=0'], ['Held button does not repeat', 'press Cycle_PB;wait 3300;expect Stamp=0;wait 1000;expect Stamp=0'], ['New press runs again', 'tap Cycle_PB;wait 3300;tap Cycle_PB;wait 500;expect Stamp=1']] });

  A({ title: 'Reject gate pulse', diff: 6,
    brief: 'When Bad_Part turns on, fire Reject_Gate for 0.5 s once per part, even if the part sits under the sensor.',
    concept: 'Edge-triggered latch plus timer = clean pulse per event.',
    hints: ['XIC(Bad_Part)ONS(Bad_OS)OTL(Reject_Gate).', 'TON on Reject_Gate, 500 ms.', 'XIC(Reject_T.DN)OTU(Reject_Gate);'],
    io: [['Bad_Part', 'sens', 'Bad part sensor'], ['Reject_Gate', 'valve', 'Reject gate']],
    tags: [['Bad_OS', 'BOOL', 'ONS storage'], ['Reject_T', 'TIMER', 'Gate time']],
    solution: 'XIC(Bad_Part)ONS(Bad_OS)OTL(Reject_Gate);\nXIC(Reject_Gate)TON(Reject_T,500,0);\nXIC(Reject_T.DN)OTU(Reject_Gate);',
    tests: [['Fires', 'on Bad_Part;wait 300;expect Reject_Gate=1'], ['Once only', 'on Bad_Part;wait 1500;expect Reject_Gate=0'], ['Next part', 'on Bad_Part;wait 800;off Bad_Part;wait 100;on Bad_Part;wait 200;expect Reject_Gate=1']] });

  A({ title: 'Manual / auto mode select', diff: 5,
    brief: 'Auto_PB latches Auto_Mode and unlatches Manual_Mode. Manual_PB does the opposite. At power-up nothing is selected. Auto_Lamp and Manual_Lamp show the mode. In Auto, Pump follows Level_Call; in Manual, Pump follows Pump_Jog.',
    concept: 'Latched modes control which logic is in charge.',
    hints: ['Two latch rungs.', 'Pump = (Auto_Mode AND Level_Call) OR (Manual_Mode AND Pump_Jog).', '[XIC(Auto_Mode)XIC(Level_Call),XIC(Manual_Mode)XIC(Pump_Jog)]OTE(Pump);'],
    io: [['Auto_PB', 'pbNO', 'Auto'], ['Manual_PB', 'pbNO', 'Manual'], ['Level_Call', 'sens', 'Level call'], ['Pump_Jog', 'pbNO', 'Pump jog'], ['Pump', 'motor', 'Pump'], ['Auto_Lamp', 'lamp', 'Auto', { color: 'blue' }], ['Manual_Lamp', 'lamp', 'Manual', { color: 'amber' }]],
    tags: [['Auto_Mode', 'BOOL', 'Auto'], ['Manual_Mode', 'BOOL', 'Manual']],
    solution: 'XIC(Auto_PB)[OTL(Auto_Mode),OTU(Manual_Mode)];\nXIC(Manual_PB)[OTL(Manual_Mode),OTU(Auto_Mode)];\nXIC(Auto_Mode)OTE(Auto_Lamp);\nXIC(Manual_Mode)OTE(Manual_Lamp);\n[XIC(Auto_Mode)XIC(Level_Call),XIC(Manual_Mode)XIC(Pump_Jog)]OTE(Pump);',
    tests: [['Nothing at power up', 'on Level_Call;wait 100;expect Pump=0;expect Auto_Lamp=0'], ['Auto', 'tap Auto_PB;on Level_Call;wait 100;expect Pump=1;expect Auto_Lamp=1'], ['Jog ignored in auto', 'tap Auto_PB;press Pump_Jog;wait 100;expect Pump=0'], ['Manual jog', 'tap Manual_PB;press Pump_Jog;wait 100;expect Pump=1;expect Manual_Lamp=1;expect Auto_Lamp=0']] });

  A({ title: 'E-stop with reset required', diff: 6,
    brief: 'Start_PB latches Line_Run. Stop_PB (N.C.) unlatches it. The E-stop (EStop_OK, N.C. mushroom) unlatches Line_Run AND latches EStop_Tripped. Line cannot start while EStop_Tripped is set. Reset_PB clears EStop_Tripped only when the E-stop is pulled out (EStop_OK = 1).',
    concept: 'Machines must never restart by themselves after an E-stop. A reset is required.',
    hints: ['XIO(EStop_OK)[OTU(Line_Run),OTL(EStop_Tripped)].', 'Start rung: XIC(Start_PB)XIO(EStop_Tripped)OTL(Line_Run).', 'XIC(Reset_PB)XIC(EStop_OK)OTU(EStop_Tripped);'],
    io: [['Start_PB', 'pbNO', 'Start'], ['Stop_PB', 'pbNC', 'Stop'], ['EStop_OK', 'estop', 'E-stop healthy'], ['Reset_PB', 'pbNO', 'Reset'], ['Line_Run', 'motor', 'Line run'], ['EStop_Lamp', 'lamp', 'E-stop tripped', { color: 'red' }]],
    tags: [['EStop_Tripped', 'BOOL', 'E-stop tripped']],
    solution: 'XIC(Start_PB)XIO(EStop_Tripped)OTL(Line_Run);\nXIO(Stop_PB)OTU(Line_Run);\nXIO(EStop_OK)[OTU(Line_Run),OTL(EStop_Tripped)];\nXIC(Reset_PB)XIC(EStop_OK)OTU(EStop_Tripped);\nXIC(EStop_Tripped)OTE(EStop_Lamp);',
    tests: [['Run', 'tap Start_PB;wait 100;expect Line_Run=1'], ['E-stop trips', 'tap Start_PB;press EStop_OK;wait 100;expect Line_Run=0;expect EStop_Lamp=1'], ['No restart after pulling E-stop', 'tap Start_PB;press EStop_OK;wait 100;release EStop_OK;tap Start_PB;wait 100;expect Line_Run=0'], ['Reset then start', 'press EStop_OK;wait 100;release EStop_OK;tap Reset_PB;tap Start_PB;wait 100;expect Line_Run=1;expect EStop_Lamp=0'], ['Reset ignored while pressed', 'press EStop_OK;wait 100;tap Reset_PB;wait 100;expect EStop_Lamp=1']] });

  A({ title: 'Door chime on close', diff: 5,
    brief: 'When the freezer door closes (Door_Closed goes from 0 to 1) sound Chime for 1 s.',
    concept: 'Detect the edge, latch, time, unlatch.',
    hints: ['Rising edge of Door_Closed.', 'XIC(Door_Closed)ONS(Door_OS)OTL(Chime).', 'XIC(Chime)TON(Chime_T,1000,0); XIC(Chime_T.DN)OTU(Chime);'],
    io: [['Door_Closed', 'sens', 'Door closed switch'], ['Chime', 'horn', 'Chime']],
    tags: [['Door_OS', 'BOOL', 'Storage'], ['Chime_T', 'TIMER', 'Chime time']],
    solution: 'XIC(Door_Closed)ONS(Door_OS)OTL(Chime);\nXIC(Chime)TON(Chime_T,1000,0);\nXIC(Chime_T.DN)OTU(Chime);',
    tests: [['Chimes', 'on Door_Closed;wait 500;expect Chime=1'], ['Stops', 'on Door_Closed;wait 1300;expect Chime=0'], ['Silent when opened', 'on Door_Closed;wait 1300;off Door_Closed;wait 300;expect Chime=0']] });

  A({ title: 'Auto-stop after run time', diff: 6,
    brief: 'Start_PB latches Mixer. The mixer stops automatically after 10 s of running, or immediately with Stop_PB (N.C.). Done_Lamp latches on when the mix completes normally and clears at the next start.',
    concept: 'Distinguish a normal end from an operator stop.',
    hints: ['XIC(Mixer)TON(Mix_T,10000,0).', 'XIC(Mix_T.DN)[OTU(Mixer),OTL(Done_Lamp)].', 'XIC(Start_PB)[OTL(Mixer),OTU(Done_Lamp)]; XIO(Stop_PB)OTU(Mixer);'],
    io: [['Start_PB', 'pbNO', 'Start'], ['Stop_PB', 'pbNC', 'Stop'], ['Mixer', 'motor', 'Mixer'], ['Done_Lamp', 'lamp', 'Mix done', { color: 'green' }]],
    tags: [['Mix_T', 'TIMER', 'Mix time']],
    solution: 'XIC(Start_PB)[OTL(Mixer),OTU(Done_Lamp)];\nXIO(Stop_PB)OTU(Mixer);\nXIC(Mixer)TON(Mix_T,10000,0);\nXIC(Mix_T.DN)[OTU(Mixer),OTL(Done_Lamp)];',
    tests: [['Running', 'tap Start_PB;wait 5000;expect Mixer=1;expect Done_Lamp=0'], ['Done', 'tap Start_PB;wait 10300;expect Mixer=0;expect Done_Lamp=1'], ['Operator stop = not done', 'tap Start_PB;wait 3000;tap Stop_PB;wait 100;expect Mixer=0;expect Done_Lamp=0'], ['Restart clears done', 'tap Start_PB;wait 10300;tap Start_PB;wait 100;expect Done_Lamp=0;expect Mixer=1']] });

  A({ title: 'Lead/lag alternation', diff: 7,
    brief: 'Two pumps share duty. Each time Pump_Call turns OFF (falling edge), toggle Lead_Is_2 so the other pump leads next time. While Pump_Call is on, run Pump_1 if Lead_Is_2 is off, otherwise Pump_2.',
    concept: 'Toggle on a falling edge with OSF.',
    hints: ['XIC(Pump_Call)OSF(Call_OS,Call_Fell).', 'Toggle Lead_Is_2 with the flip-flop pattern on Call_Fell.', 'XIC(Pump_Call)XIO(Lead_Is_2)OTE(Pump_1); XIC(Pump_Call)XIC(Lead_Is_2)OTE(Pump_2);'],
    io: [['Pump_Call', 'sens', 'Pump call'], ['Pump_1', 'motor', 'Pump 1'], ['Pump_2', 'motor', 'Pump 2']],
    tags: [['Call_OS', 'BOOL', 'OSF storage'], ['Call_Fell', 'BOOL', 'Call ended'], ['Lead_Is_2', 'BOOL', 'Pump 2 leads']],
    solution: 'XIC(Pump_Call)OSF(Call_OS,Call_Fell);\n[XIC(Call_Fell)XIO(Lead_Is_2),XIO(Call_Fell)XIC(Lead_Is_2)]OTE(Lead_Is_2);\nXIC(Pump_Call)XIO(Lead_Is_2)OTE(Pump_1);\nXIC(Pump_Call)XIC(Lead_Is_2)OTE(Pump_2);',
    tests: [['First call pump 1', 'on Pump_Call;wait 100;expect Pump_1=1;expect Pump_2=0'], ['Second call pump 2', 'on Pump_Call;wait 100;off Pump_Call;wait 100;on Pump_Call;wait 100;expect Pump_1=0;expect Pump_2=1'], ['Third call pump 1', 'on Pump_Call;wait 100;off Pump_Call;wait 100;on Pump_Call;wait 100;off Pump_Call;wait 100;on Pump_Call;wait 100;expect Pump_1=1']] });

  A({ title: 'Step through lamps with one button', diff: 7,
    brief: 'Each press of Step_PB moves a single lit lamp along: off -> Lamp_1 -> Lamp_2 -> Lamp_3 -> Lamp_1 -> ... Only one lamp is ever lit.',
    concept: 'Using a one-shot pulse to move a latched "token" from bit to bit. Careful: use the state from BEFORE this scan\'s changes.',
    hints: ['Make Step_Pulse with ONS. Copy old states to Was_1/Was_2/Was_3 at the top of the scan... or decide each move from the current bits in a careful order.', 'Simplest: handle Lamp_3 first, then Lamp_2, then Lamp_1, then "none lit", each rung clearing the pulse bit (OTU Step_Pulse) so only one move happens.', 'XIC(Step_Pulse)XIC(Lamp_3)[OTU(Lamp_3),OTL(Lamp_1),OTU(Step_Pulse)];  ...  XIC(Step_Pulse)XIO(Lamp_1)XIO(Lamp_2)XIO(Lamp_3)[OTL(Lamp_1),OTU(Step_Pulse)];'],
    io: [['Step_PB', 'pbNO', 'Step'], ['Lamp_1', 'lamp', 'Lamp 1', { color: 'green' }], ['Lamp_2', 'lamp', 'Lamp 2', { color: 'amber' }], ['Lamp_3', 'lamp', 'Lamp 3', { color: 'red' }]],
    tags: [['Step_OS', 'BOOL', 'ONS storage'], ['Step_Pulse', 'BOOL', 'Step pulse']],
    solution: 'XIC(Step_PB)ONS(Step_OS)OTE(Step_Pulse);\nXIC(Step_Pulse)XIC(Lamp_3)[OTU(Lamp_3),OTL(Lamp_1),OTU(Step_Pulse)];\nXIC(Step_Pulse)XIC(Lamp_2)[OTU(Lamp_2),OTL(Lamp_3),OTU(Step_Pulse)];\nXIC(Step_Pulse)XIC(Lamp_1)[OTU(Lamp_1),OTL(Lamp_2),OTU(Step_Pulse)];\nXIC(Step_Pulse)XIO(Lamp_1)XIO(Lamp_2)XIO(Lamp_3)[OTL(Lamp_1),OTU(Step_Pulse)];',
    tests: [['First press', 'tap Step_PB;wait 100;expect Lamp_1=1;expect Lamp_2=0'], ['Second press', 'pulse Step_PB 2;wait 100;expect Lamp_1=0;expect Lamp_2=1;expect Lamp_3=0'], ['Third press', 'pulse Step_PB 3;wait 100;expect Lamp_3=1;expect Lamp_2=0'], ['Wraps', 'pulse Step_PB 4;wait 100;expect Lamp_1=1;expect Lamp_3=0']] });

  A({ title: 'Level 4 project: machine guard monitor', diff: 8,
    brief: 'Cycle_Start (N.O.) latches Machine_Run only if Guard_Closed is on and no Guard_Fault is latched. Opening the guard while running unlatches Machine_Run and latches Guard_Fault. Guard_Lamp flashes 0.5 s on/off while Guard_Fault is set. Reset_PB clears Guard_Fault only with the guard closed. Stop_PB (N.C.) stops normally without a fault.',
    concept: 'Latches, edge logic, timers and permissives in one machine.',
    hints: ['Fault rung: XIC(Machine_Run)XIO(Guard_Closed)[OTU(Machine_Run),OTL(Guard_Fault)].', 'Start rung: XIC(Cycle_Start)XIC(Guard_Closed)XIO(Guard_Fault)OTL(Machine_Run).', 'Flasher enabled by Guard_Fault; Guard_Lamp from the off-timer .DN.'],
    io: [['Cycle_Start', 'pbNO', 'Cycle start'], ['Stop_PB', 'pbNC', 'Stop'], ['Reset_PB', 'pbNO', 'Reset'], ['Guard_Closed', 'sens', 'Guard closed'], ['Machine_Run', 'motor', 'Machine run'], ['Guard_Lamp', 'lamp', 'Guard fault', { color: 'red' }]],
    tags: [['Guard_Fault', 'BOOL', 'Guard fault'], ['GF_Off', 'TIMER', 'Flash off'], ['GF_On', 'TIMER', 'Flash on']],
    solution: 'XIC(Cycle_Start)XIC(Guard_Closed)XIO(Guard_Fault)OTL(Machine_Run);\nXIO(Stop_PB)OTU(Machine_Run);\nXIC(Machine_Run)XIO(Guard_Closed)[OTU(Machine_Run),OTL(Guard_Fault)];\nXIC(Reset_PB)XIC(Guard_Closed)OTU(Guard_Fault);\nXIC(Guard_Fault)XIO(GF_On.DN)TON(GF_Off,500,0);\nXIC(GF_Off.DN)TON(GF_On,500,0);\nXIC(GF_Off.DN)OTE(Guard_Lamp);',
    tests: [['No start with guard open', 'tap Cycle_Start;wait 100;expect Machine_Run=0'], ['Start', 'on Guard_Closed;tap Cycle_Start;wait 100;expect Machine_Run=1'], ['Guard opened = fault', 'on Guard_Closed;tap Cycle_Start;wait 100;off Guard_Closed;wait 100;expect Machine_Run=0;expect Guard_Fault=1'], ['Lamp flashes', 'on Guard_Closed;tap Cycle_Start;wait 100;off Guard_Closed;wait 750;expect Guard_Lamp=1;wait 500;expect Guard_Lamp=0'], ['Reset needs guard closed', 'on Guard_Closed;tap Cycle_Start;wait 100;off Guard_Closed;wait 100;tap Reset_PB;wait 100;expect Guard_Fault=1;on Guard_Closed;tap Reset_PB;wait 100;expect Guard_Fault=0'], ['Normal stop no fault', 'on Guard_Closed;tap Cycle_Start;wait 100;tap Stop_PB;wait 100;expect Machine_Run=0;expect Guard_Fault=0']] });

  A({ title: 'Retentive latches vs OTE', diff: 6,
    brief: 'Demonstrate the difference: Pulse_PB both energizes Follow_Lamp (OTE) and latches Memory_Lamp (OTL). Clear_PB unlatches Memory_Lamp. Then add Count_Up: on each rising edge of Pulse_PB while Memory_Lamp is already on, latch Second_Press.',
    concept: 'OTE follows its rung; OTL remembers. Combine with a one-shot to detect "pressed again".',
    hints: ['Edge first: XIC(Pulse_PB)ONS(P_OS)OTE(P_Edge) at the top.', 'XIC(P_Edge)XIC(Memory_Lamp)OTL(Second_Press) must come BEFORE the rung that latches Memory_Lamp.', 'XIC(Clear_PB)[OTU(Memory_Lamp),OTU(Second_Press)];'],
    io: [['Pulse_PB', 'pbNO', 'Pulse'], ['Clear_PB', 'pbNO', 'Clear'], ['Follow_Lamp', 'lamp', 'Follow', { color: 'white' }], ['Memory_Lamp', 'lamp', 'Memory', { color: 'blue' }], ['Second_Press', 'lamp', 'Pressed twice', { color: 'green' }]],
    tags: [['P_OS', 'BOOL', 'Storage'], ['P_Edge', 'BOOL', 'Rising edge']],
    solution: 'XIC(Pulse_PB)ONS(P_OS)OTE(P_Edge);\nXIC(P_Edge)XIC(Memory_Lamp)OTL(Second_Press);\nXIC(Pulse_PB)OTE(Follow_Lamp);\nXIC(Pulse_PB)OTL(Memory_Lamp);\nXIC(Clear_PB)[OTU(Memory_Lamp),OTU(Second_Press)];',
    tests: [['Follow vs memory', 'tap Pulse_PB;wait 100;expect Follow_Lamp=0;expect Memory_Lamp=1;expect Second_Press=0'], ['Second press', 'pulse Pulse_PB 2;wait 100;expect Second_Press=1'], ['Clear', 'pulse Pulse_PB 2;tap Clear_PB;wait 100;expect Second_Press=0;expect Memory_Lamp=0']] });

  A({ title: 'Conveyor index with edge', diff: 7,
    brief: 'Index_PB starts one index move: Index_Motor runs until the Index_Prox sensor sees the NEXT dog (rising edge of Index_Prox). The motor starts while still on the current dog, so only a new rising edge may stop it. Stop_PB (N.C.) aborts.',
    concept: 'Edge detection prevents the starting position from immediately stopping the move.',
    hints: ['XIC(Index_PB)OTL(Index_Motor).', 'XIC(Index_Prox)ONS(Prox_OS)OTU(Index_Motor) catches only new arrivals.', 'But ONS storage is already set if the dog was present at start... that is exactly what you want.'],
    io: [['Index_PB', 'pbNO', 'Index'], ['Stop_PB', 'pbNC', 'Stop'], ['Index_Prox', 'sens', 'Index position prox', { init: 1 }], ['Index_Motor', 'motor', 'Index drive']],
    tags: [['Prox_OS', 'BOOL', 'ONS storage']],
    solution: 'XIC(Index_PB)OTL(Index_Motor);\nXIC(Index_Prox)ONS(Prox_OS)OTU(Index_Motor);\nXIO(Stop_PB)OTU(Index_Motor);',
    tests: [['Starts on a dog', 'wait 100;tap Index_PB;wait 200;expect Index_Motor=1'], ['Leaves dog keeps running', 'wait 100;tap Index_PB;wait 100;off Index_Prox;wait 500;expect Index_Motor=1'], ['Stops at next dog', 'wait 100;tap Index_PB;wait 100;off Index_Prox;wait 500;on Index_Prox;wait 100;expect Index_Motor=0'], ['Abort', 'wait 100;tap Index_PB;wait 100;tap Stop_PB;wait 100;expect Index_Motor=0']] });
})(typeof window !== 'undefined' ? window : globalThis);
