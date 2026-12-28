(function (G) {
  const X = G.LLX, A = X.add.bind(X);

  // ======================= LEVEL 5 =======================
  X.level(5, 'Counters: CTU / CTD / RES', 'Counting events, presets, resets, cascades and up/down counting.');

  A({ title: 'Count to five (CTU)', diff: 4,
    brief: 'Count boxes passing Box_PE. After 5 boxes light Batch_Done. Reset_PB resets the count.',
    concept: 'CTU adds 1 to .ACC on each false-to-true transition of its rung. .DN is on when .ACC >= .PRE. RES clears it.',
    hints: ['XIC(Box_PE)CTU(Box_Count,5,0).', 'XIC(Box_Count.DN)OTE(Batch_Done).', 'XIC(Reset_PB)RES(Box_Count);'],
    io: [['Box_PE', 'sens', 'Box photo-eye'], ['Reset_PB', 'pbNO', 'Reset count'], ['Batch_Done', 'lamp', 'Batch done', { color: 'green' }]],
    tags: [['Box_Count', 'COUNTER', 'Box counter']],
    solution: 'XIC(Box_PE)CTU(Box_Count,5,0);\nXIC(Box_Count.DN)OTE(Batch_Done);\nXIC(Reset_PB)RES(Box_Count);',
    tests: [['4 boxes', 'pulse Box_PE 4;wait 100;expect Batch_Done=0;expect Box_Count.ACC=4'], ['5 boxes', 'pulse Box_PE 5;wait 100;expect Batch_Done=1'], ['Reset', 'pulse Box_PE 6;tap Reset_PB;wait 100;expect Batch_Done=0;expect Box_Count.ACC=0']] });

  A({ title: 'CTU counts edges, not time', diff: 4,
    brief: 'Count presses of Count_PB in Press_Count (preset 3). Holding the button down counts as ONE press. Show Three_Lamp at 3 presses. Clear_PB resets.',
    concept: 'The counter has its own edge memory (.CU), so you do not need a one-shot in front of CTU.',
    hints: ['A plain XIC in front of CTU is enough.', 'Look at .CU in the Watch window while holding the button.', 'XIC(Count_PB)CTU(Press_Count,3,0); XIC(Press_Count.DN)OTE(Three_Lamp); XIC(Clear_PB)RES(Press_Count);'],
    io: [['Count_PB', 'pbNO', 'Count'], ['Clear_PB', 'pbNO', 'Clear'], ['Three_Lamp', 'lamp', 'Three presses', { color: 'amber' }]],
    tags: [['Press_Count', 'COUNTER', 'Press counter']],
    solution: 'XIC(Count_PB)CTU(Press_Count,3,0);\nXIC(Press_Count.DN)OTE(Three_Lamp);\nXIC(Clear_PB)RES(Press_Count);',
    tests: [['Held = one', 'press Count_PB;wait 2000;expect Press_Count.ACC=1'], ['Three presses', 'pulse Count_PB 3;wait 100;expect Three_Lamp=1']] });

  A({ title: 'Three strikes lockout', diff: 4,
    brief: 'Each Bad_Code pulse is a failed keypad attempt. After 3 failures latch out the keypad: Lockout lamp on. Only Supervisor_Key resets the counter. A Good_Code pulse while not locked out also resets the count.',
    concept: 'Reset from more than one place with a branch in front of RES.',
    hints: ['CTU on Bad_Code, preset 3.', 'Good code reset must be blocked when locked out.', '[XIC(Supervisor_Key),XIC(Good_Code)XIO(Fail_Count.DN)]RES(Fail_Count);'],
    io: [['Bad_Code', 'pbNO', 'Bad code entered'], ['Good_Code', 'pbNO', 'Good code entered'], ['Supervisor_Key', 'sw', 'Supervisor key'], ['Lockout', 'lamp', 'Keypad locked', { color: 'red' }]],
    tags: [['Fail_Count', 'COUNTER', 'Failed attempts']],
    solution: 'XIC(Bad_Code)CTU(Fail_Count,3,0);\nXIC(Fail_Count.DN)OTE(Lockout);\n[XIC(Supervisor_Key),XIC(Good_Code)XIO(Fail_Count.DN)]RES(Fail_Count);',
    tests: [['Two fails ok', 'pulse Bad_Code 2;wait 100;expect Lockout=0'], ['Good code clears', 'pulse Bad_Code 2;tap Good_Code;pulse Bad_Code 2;wait 100;expect Lockout=0'], ['Locked', 'pulse Bad_Code 3;wait 100;expect Lockout=1'], ['Good code cannot unlock', 'pulse Bad_Code 3;tap Good_Code;wait 100;expect Lockout=1'], ['Supervisor unlocks', 'pulse Bad_Code 3;on Supervisor_Key;wait 100;off Supervisor_Key;wait 100;expect Lockout=0']] });

  A({ title: 'Parking lot up/down count', diff: 5,
    brief: 'A 5-space lot. Car_In counts up, Car_Out counts down, both on the SAME counter Lot_Count (preset 5). Light Lot_Full when 5 cars are in. Show green Spaces_Free when not full.',
    concept: 'CTU and CTD can share one COUNTER tag to make an up/down counter.',
    hints: ['XIC(Car_In)CTU(Lot_Count,5,0); XIC(Car_Out)CTD(Lot_Count,5,0).', 'Full from .DN.', 'XIC(Lot_Count.DN)OTE(Lot_Full); XIO(Lot_Count.DN)OTE(Spaces_Free);'],
    io: [['Car_In', 'sens', 'Entry loop'], ['Car_Out', 'sens', 'Exit loop'], ['Lot_Full', 'lamp', 'FULL sign', { color: 'red' }], ['Spaces_Free', 'lamp', 'Spaces free', { color: 'green' }]],
    tags: [['Lot_Count', 'COUNTER', 'Cars in lot']],
    solution: 'XIC(Car_In)CTU(Lot_Count,5,0);\nXIC(Car_Out)CTD(Lot_Count,5,0);\nXIC(Lot_Count.DN)OTE(Lot_Full);\nXIO(Lot_Count.DN)OTE(Spaces_Free);',
    tests: [['Full', 'pulse Car_In 5;wait 100;expect Lot_Full=1;expect Spaces_Free=0'], ['One leaves', 'pulse Car_In 5;pulse Car_Out 1;wait 100;expect Lot_Full=0;expect Lot_Count.ACC=4'], ['Empty', 'wait 100;expect Spaces_Free=1']] });

  A({ title: 'Batch and push', diff: 5,
    brief: 'Count bottles on Bottle_PE. When 6 are counted, fire Case_Pusher for 1 s; when the pusher timer finishes, reset the counter automatically for the next case.',
    concept: 'Auto-reset: the end of the action resets the counter.',
    hints: ['CTU preset 6.', 'XIC(Case_Count.DN)TON(Push_T,1000,0). Pusher = DN AND NOT Push_T.DN.', 'XIC(Push_T.DN)RES(Case_Count);'],
    io: [['Bottle_PE', 'sens', 'Bottle eye'], ['Case_Pusher', 'valve', 'Case pusher']],
    tags: [['Case_Count', 'COUNTER', 'Bottles in case'], ['Push_T', 'TIMER', 'Push time']],
    solution: 'XIC(Bottle_PE)CTU(Case_Count,6,0);\nXIC(Case_Count.DN)TON(Push_T,1000,0);\nXIC(Case_Count.DN)XIO(Push_T.DN)OTE(Case_Pusher);\nXIC(Push_T.DN)RES(Case_Count);',
    tests: [['Not yet', 'pulse Bottle_PE 5;wait 100;expect Case_Pusher=0'], ['Push', 'pulse Bottle_PE 6;wait 300;expect Case_Pusher=1'], ['Auto reset', 'pulse Bottle_PE 6;wait 1300;expect Case_Pusher=0;expect Case_Count.ACC=0'], ['Second case', 'pulse Bottle_PE 6;wait 1300;pulse Bottle_PE 6;wait 300;expect Case_Pusher=1']] });

  A({ title: 'Stop at count', diff: 5,
    brief: 'Conveyor seals in on Start_PB / Stop_PB (N.C.). Count parts on Part_PE; when 10 are counted the conveyor stops and cannot restart until Reset_PB resets the count.',
    concept: 'Counter .DN as a stop condition.',
    hints: ['Add XIO(Part_Count.DN) to the seal-in.', 'CTU preset 10.', '[XIC(Start_PB),XIC(Conveyor)]XIC(Stop_PB)XIO(Part_Count.DN)OTE(Conveyor);'],
    io: [['Start_PB', 'pbNO', 'Start'], ['Stop_PB', 'pbNC', 'Stop'], ['Reset_PB', 'pbNO', 'Reset count'], ['Part_PE', 'sens', 'Part eye'], ['Conveyor', 'motor', 'Conveyor']],
    tags: [['Part_Count', 'COUNTER', 'Part counter']],
    solution: '[XIC(Start_PB),XIC(Conveyor)]XIC(Stop_PB)XIO(Part_Count.DN)OTE(Conveyor);\nXIC(Part_PE)CTU(Part_Count,10,0);\nXIC(Reset_PB)RES(Part_Count);',
    tests: [['Runs', 'tap Start_PB;pulse Part_PE 9;wait 100;expect Conveyor=1'], ['Stops at 10', 'tap Start_PB;pulse Part_PE 10;wait 100;expect Conveyor=0'], ['Cannot restart', 'tap Start_PB;pulse Part_PE 10;tap Start_PB;wait 100;expect Conveyor=0'], ['Reset allows restart', 'tap Start_PB;pulse Part_PE 10;tap Reset_PB;tap Start_PB;wait 100;expect Conveyor=1']] });

  A({ title: 'Cascaded counters', diff: 6,
    brief: '4 cans make a pack, 3 packs make a case. Count cans on Can_PE in Can_Count (4). Each time it is done, count a pack in Pack_Count (3) and reset Can_Count. Case_Full lights when 3 packs are done. Clear_PB resets both.',
    concept: 'One counter\'s .DN clocks the next counter.',
    hints: ['XIC(Can_Count.DN)CTU(Pack_Count,3,0).', 'Reset Can_Count from its own .DN AFTER the pack counter rung.', 'XIC(Can_Count.DN)RES(Can_Count);'],
    io: [['Can_PE', 'sens', 'Can eye'], ['Clear_PB', 'pbNO', 'Clear'], ['Case_Full', 'lamp', 'Case full', { color: 'green' }]],
    tags: [['Can_Count', 'COUNTER', 'Cans'], ['Pack_Count', 'COUNTER', 'Packs']],
    solution: 'XIC(Can_PE)CTU(Can_Count,4,0);\nXIC(Can_Count.DN)CTU(Pack_Count,3,0);\nXIC(Can_Count.DN)RES(Can_Count);\nXIC(Pack_Count.DN)OTE(Case_Full);\nXIC(Clear_PB)[RES(Can_Count),RES(Pack_Count)];',
    tests: [['One pack', 'pulse Can_PE 4;wait 100;expect Pack_Count.ACC=1;expect Can_Count.ACC=0'], ['11 cans', 'pulse Can_PE 11;wait 100;expect Case_Full=0;expect Pack_Count.ACC=2;expect Can_Count.ACC=3'], ['12 cans', 'pulse Can_PE 12;wait 100;expect Case_Full=1'], ['Clear', 'pulse Can_PE 12;tap Clear_PB;wait 100;expect Case_Full=0']] });

  A({ title: 'Maintenance cycle counter', diff: 5,
    brief: 'Each time a press completes a stroke, Stroke_Done pulses. After 20 strokes, light Lube_Due. Lube_Done_PB resets.',
    concept: 'Counters for preventive maintenance.',
    hints: ['CTU preset 20.', 'Lamp from DN.', 'XIC(Stroke_Done)CTU(Stroke_Count,20,0); XIC(Stroke_Count.DN)OTE(Lube_Due); XIC(Lube_Done_PB)RES(Stroke_Count);'],
    io: [['Stroke_Done', 'sens', 'Stroke complete'], ['Lube_Done_PB', 'pbNO', 'Lube done'], ['Lube_Due', 'lamp', 'Lube due', { color: 'amber' }]],
    tags: [['Stroke_Count', 'COUNTER', 'Strokes']],
    solution: 'XIC(Stroke_Done)CTU(Stroke_Count,20,0);\nXIC(Stroke_Count.DN)OTE(Lube_Due);\nXIC(Lube_Done_PB)RES(Stroke_Count);',
    tests: [['19', 'pulse Stroke_Done 19;wait 100;expect Lube_Due=0'], ['20', 'pulse Stroke_Done 20;wait 100;expect Lube_Due=1'], ['Reset', 'pulse Stroke_Done 20;tap Lube_Done_PB;wait 100;expect Lube_Due=0']] });

  A({ title: 'Room occupancy', diff: 5,
    brief: 'Enter_PE counts people in, Exit_PE counts them out (same counter Occupancy, preset 1). Room_Lights are on while at least one person is inside.',
    concept: 'With preset 1, .DN means "ACC >= 1" = someone is inside.',
    hints: ['CTU and CTD on Occupancy.', 'Preset 1.', 'XIC(Occupancy.DN)OTE(Room_Lights);'],
    io: [['Enter_PE', 'sens', 'Entry beam'], ['Exit_PE', 'sens', 'Exit beam'], ['Room_Lights', 'lamp', 'Lights', { color: 'white' }]],
    tags: [['Occupancy', 'COUNTER', 'People inside']],
    solution: 'XIC(Enter_PE)CTU(Occupancy,1,0);\nXIC(Exit_PE)CTD(Occupancy,1,0);\nXIC(Occupancy.DN)OTE(Room_Lights);',
    tests: [['Dark', 'wait 100;expect Room_Lights=0'], ['Two in one out', 'pulse Enter_PE 2;pulse Exit_PE 1;wait 100;expect Room_Lights=1'], ['All out', 'pulse Enter_PE 2;pulse Exit_PE 2;wait 100;expect Room_Lights=0']] });

  A({ title: 'Repeat a stroke N times', diff: 6,
    brief: 'Cycle_PB starts an automatic test: the Stroke valve cycles 1 s on, 1 s off, exactly 3 times, then stops. Use a counter on the Stroke output to end the test.',
    concept: 'Counters counting your own outputs.',
    hints: ['Seal Test_Run; it ends when Stroke_Count.DN is on AND the stroke has finished: [XIO(Stroke_Count.DN),XIC(Stroke)]. Reset the counter on Cycle_PB.', 'Flasher: XIC(Test_Run)XIO(On_T.DN)TON(Off_T,1000,0); XIC(Off_T.DN)TON(On_T,1000,0); Stroke = Off_T.DN.', 'XIC(Stroke)CTU(Stroke_Count,3,0);'],
    io: [['Cycle_PB', 'pbNO', 'Start test'], ['Stroke', 'valve', 'Stroke valve']],
    tags: [['Test_Run', 'BOOL', 'Test running'], ['Off_T', 'TIMER', 'Off time'], ['On_T', 'TIMER', 'On time'], ['Stroke_Count', 'COUNTER', 'Strokes']],
    solution: 'XIC(Cycle_PB)RES(Stroke_Count);\n[XIC(Cycle_PB),XIC(Test_Run)][XIO(Stroke_Count.DN),XIC(Stroke)]OTE(Test_Run);\nXIC(Test_Run)XIO(On_T.DN)TON(Off_T,1000,0);\nXIC(Off_T.DN)TON(On_T,1000,0);\nXIC(Off_T.DN)XIC(Test_Run)OTE(Stroke);\nXIC(Stroke)CTU(Stroke_Count,3,0);',
    tests: [['Stroke 1', 'tap Cycle_PB;wait 1500;expect Stroke=1'], ['Gap', 'tap Cycle_PB;wait 2000;expect Stroke=0'], ['Stroke 3', 'tap Cycle_PB;wait 5500;expect Stroke=1;expect Stroke_Count.ACC=3'], ['Ends', 'tap Cycle_PB;wait 9000;expect Stroke=0;expect Test_Run=0'], ['Restart', 'tap Cycle_PB;wait 9000;tap Cycle_PB;wait 1500;expect Stroke=1']] });

  A({ title: 'Consecutive rejects', diff: 6,
    brief: 'Line_Run is on while Line_SS is on, unless Line_Stopped is latched. Each Reject pulse counts; a Good_Part pulse resets the count. 3 rejects IN A ROW latch Line_Stopped. Reset_PB unlatches it and resets the count.',
    concept: 'Using RES to make the count "consecutive".',
    hints: ['CTU on Reject, RES on Good_Part.', 'XIC(Reject_Count.DN)OTL(Line_Stopped).', 'XIC(Line_SS)XIO(Line_Stopped)OTE(Line_Run);'],
    io: [['Line_SS', 'sw', 'Line on'], ['Reject', 'sens', 'Reject pulse'], ['Good_Part', 'sens', 'Good part pulse'], ['Reset_PB', 'pbNO', 'Reset'], ['Line_Run', 'motor', 'Line'], ['Stop_Lamp', 'lamp', 'Line stopped', { color: 'red' }]],
    tags: [['Reject_Count', 'COUNTER', 'Consecutive rejects'], ['Line_Stopped', 'BOOL', 'Stopped on rejects']],
    solution: 'XIC(Reject)CTU(Reject_Count,3,0);\nXIC(Good_Part)RES(Reject_Count);\nXIC(Reject_Count.DN)OTL(Line_Stopped);\nXIC(Reset_PB)[OTU(Line_Stopped),RES(Reject_Count)];\nXIC(Line_SS)XIO(Line_Stopped)OTE(Line_Run);\nXIC(Line_Stopped)OTE(Stop_Lamp);',
    tests: [['Not consecutive', 'on Line_SS;pulse Reject 2;pulse Good_Part 1;pulse Reject 2;wait 100;expect Line_Run=1'], ['Three in a row', 'on Line_SS;pulse Reject 3;wait 100;expect Line_Run=0;expect Stop_Lamp=1'], ['Reset', 'on Line_SS;pulse Reject 3;tap Reset_PB;wait 100;expect Line_Run=1;expect Stop_Lamp=0']] });

  A({ title: 'Production totals', diff: 5,
    brief: 'Count every Part_PE pulse in Shift_Total (preset 1000, never reset by the batch) and in Batch_Count (preset 8). Batch_Done lamp at 8; Batch_Reset resets only the batch. Shift_Reset resets only the shift total.',
    concept: 'Two counters on the same input for different purposes.',
    hints: ['Branch two CTUs after XIC(Part_PE)?', 'Branching output instructions works: XIC(Part_PE)[CTU(Shift_Total,1000,0),CTU(Batch_Count,8,0)].', 'Separate reset rungs.'],
    io: [['Part_PE', 'sens', 'Part eye'], ['Batch_Reset', 'pbNO', 'Batch reset'], ['Shift_Reset', 'pbNO', 'Shift reset'], ['Batch_Done', 'lamp', 'Batch done', { color: 'green' }]],
    tags: [['Shift_Total', 'COUNTER', 'Shift total'], ['Batch_Count', 'COUNTER', 'Batch count']],
    solution: 'XIC(Part_PE)[CTU(Shift_Total,1000,0),CTU(Batch_Count,8,0)];\nXIC(Batch_Count.DN)OTE(Batch_Done);\nXIC(Batch_Reset)RES(Batch_Count);\nXIC(Shift_Reset)RES(Shift_Total);',
    tests: [['Batch done', 'pulse Part_PE 8;wait 100;expect Batch_Done=1;expect Shift_Total.ACC=8'], ['Batch reset keeps total', 'pulse Part_PE 8;tap Batch_Reset;pulse Part_PE 3;wait 100;expect Batch_Count.ACC=3;expect Shift_Total.ACC=11'], ['Shift reset', 'pulse Part_PE 5;tap Shift_Reset;wait 100;expect Shift_Total.ACC=0;expect Batch_Count.ACC=5']] });

  A({ title: 'Blink N times', diff: 6,
    brief: 'When Doorbell_PB is tapped, Bell_Lamp blinks exactly 4 times (0.5 s on / 0.5 s off) then stops.',
    concept: 'A counter limits a flasher.',
    hints: ['Tap resets the counter and seals Blinking; Blinking drops once the counter is done and the 4th blink has ended: [XIO(Blink_Count.DN),XIC(Bell_Lamp)].', 'Flasher from Blinking; lamp from the off-timer DN.', 'XIC(Bell_Lamp)CTU(Blink_Count,4,0);'],
    io: [['Doorbell_PB', 'pbNO', 'Doorbell'], ['Bell_Lamp', 'lamp', 'Visual doorbell', { color: 'white' }]],
    tags: [['Blinking', 'BOOL', 'Blinking'], ['B_Off', 'TIMER', 'Off'], ['B_On', 'TIMER', 'On'], ['Blink_Count', 'COUNTER', 'Blinks']],
    solution: 'XIC(Doorbell_PB)RES(Blink_Count);\n[XIC(Doorbell_PB),XIC(Blinking)][XIO(Blink_Count.DN),XIC(Bell_Lamp)]OTE(Blinking);\nXIC(Blinking)XIO(B_On.DN)TON(B_Off,500,0);\nXIC(B_Off.DN)TON(B_On,500,0);\nXIC(B_Off.DN)XIC(Blinking)OTE(Bell_Lamp);\nXIC(Bell_Lamp)CTU(Blink_Count,4,0);',
    tests: [['Blink 1', 'tap Doorbell_PB;wait 650;expect Bell_Lamp=1'], ['Blink 4', 'tap Doorbell_PB;wait 3650;expect Bell_Lamp=1'], ['Done', 'tap Doorbell_PB;wait 5000;expect Bell_Lamp=0;wait 1000;expect Bell_Lamp=0']] });

  A({ title: 'Layer winding reverse', diff: 6,
    brief: 'A cable traverse counts revolutions on Rev_Prox. After 5 revolutions it toggles Traverse_Dir (OFF=left, ON=right) and resets the count. Run_SS enables counting.',
    concept: 'Counter done -> toggle -> reset.',
    hints: ['XIC(Run_SS)XIC(Rev_Prox)CTU(Rev_Count,5,0).', 'Toggle on DN, then RES in the same rung.', '[XIC(Rev_Count.DN)XIO(Traverse_Dir),XIO(Rev_Count.DN)XIC(Traverse_Dir)]OTE(Traverse_Dir); XIC(Rev_Count.DN)RES(Rev_Count);'],
    io: [['Run_SS', 'sw', 'Run'], ['Rev_Prox', 'sens', 'Revolution prox'], ['Traverse_Dir', 'lamp', 'Traverse right', { color: 'blue' }]],
    tags: [['Rev_Count', 'COUNTER', 'Revolutions']],
    solution: 'XIC(Run_SS)XIC(Rev_Prox)CTU(Rev_Count,5,0);\n[XIC(Rev_Count.DN)XIO(Traverse_Dir),XIO(Rev_Count.DN)XIC(Traverse_Dir)]OTE(Traverse_Dir);\nXIC(Rev_Count.DN)RES(Rev_Count);',
    tests: [['Left first', 'on Run_SS;pulse Rev_Prox 4;wait 100;expect Traverse_Dir=0'], ['Right after 5', 'on Run_SS;pulse Rev_Prox 5;wait 100;expect Traverse_Dir=1;expect Rev_Count.ACC=0'], ['Left after 10', 'on Run_SS;pulse Rev_Prox 10;wait 100;expect Traverse_Dir=0'], ['No count when off', 'pulse Rev_Prox 6;wait 100;expect Traverse_Dir=0']] });

  A({ title: 'Ticket gate with full lot', diff: 6,
    brief: 'A 3-space car park. Ticket_PB opens Gate (1.5 s pulse) only if the lot is not full. Entry_Loop counts cars in, Exit_Loop counts them out. Full_Sign lights when 3 are in.',
    concept: 'Combine an up/down counter with a timed pulse output.',
    hints: ['Up/down counter Cars, preset 3.', 'Gate seal: [XIC(Ticket_PB)XIO(Cars.DN),XIC(Gate)]XIO(Gate_T.DN)OTE(Gate).', 'XIC(Gate)TON(Gate_T,1500,0);'],
    io: [['Ticket_PB', 'pbNO', 'Ticket'], ['Entry_Loop', 'sens', 'Entry loop'], ['Exit_Loop', 'sens', 'Exit loop'], ['Gate', 'valve', 'Barrier gate'], ['Full_Sign', 'lamp', 'Full', { color: 'red' }]],
    tags: [['Cars', 'COUNTER', 'Cars in'], ['Gate_T', 'TIMER', 'Gate time']],
    solution: 'XIC(Entry_Loop)CTU(Cars,3,0);\nXIC(Exit_Loop)CTD(Cars,3,0);\nXIC(Cars.DN)OTE(Full_Sign);\n[XIC(Ticket_PB)XIO(Cars.DN),XIC(Gate)]XIO(Gate_T.DN)OTE(Gate);\nXIC(Gate)TON(Gate_T,1500,0);',
    tests: [['Gate opens', 'tap Ticket_PB;wait 1000;expect Gate=1'], ['Gate closes', 'tap Ticket_PB;wait 1700;expect Gate=0'], ['Full blocks gate', 'pulse Entry_Loop 3;tap Ticket_PB;wait 200;expect Gate=0;expect Full_Sign=1'], ['Space frees', 'pulse Entry_Loop 3;pulse Exit_Loop 1;tap Ticket_PB;wait 200;expect Gate=1']] });

  A({ title: 'Line speed check', diff: 7,
    brief: 'While Line_SS is on, a 5 s window timer repeats. Count Product_PE pulses in each window. At the end of a window, if fewer than 3 products were counted, latch Slow_Alarm. The counter resets every window. Ack_PB clears the alarm.',
    concept: 'Rate checking = counting events per time window.',
    hints: ['Self-resetting window: XIC(Line_SS)XIO(Window.DN)TON(Window,5000,0).', 'At the end (Window.DN): if NOT Prod_Count.DN then OTL(Slow_Alarm); then RES(Prod_Count).', 'XIC(Window.DN)XIO(Prod_Count.DN)OTL(Slow_Alarm); XIC(Window.DN)RES(Prod_Count);'],
    io: [['Line_SS', 'sw', 'Line running'], ['Product_PE', 'sens', 'Product eye'], ['Ack_PB', 'pbNO', 'Acknowledge'], ['Slow_Alarm', 'lamp', 'Line slow', { color: 'amber' }]],
    tags: [['Window', 'TIMER', '5 s window'], ['Prod_Count', 'COUNTER', 'Products in window']],
    solution: 'XIC(Line_SS)XIO(Window.DN)TON(Window,5000,0);\nXIC(Product_PE)CTU(Prod_Count,3,0);\nXIC(Window.DN)XIO(Prod_Count.DN)OTL(Slow_Alarm);\nXIC(Window.DN)RES(Prod_Count);\nXIC(Ack_PB)OTU(Slow_Alarm);',
    tests: [['Fast enough', 'on Line_SS;wait 500;pulse Product_PE 4;wait 4600;expect Slow_Alarm=0'], ['Too slow', 'on Line_SS;wait 500;pulse Product_PE 2;wait 4600;expect Slow_Alarm=1'], ['Ack', 'on Line_SS;wait 5200;off Line_SS;tap Ack_PB;wait 100;expect Slow_Alarm=0']] });

  A({ title: 'Setpoint with up/down buttons', diff: 6,
    brief: 'Up_PB and Down_PB adjust a counter Speed_Step (preset 5) used as a speed setting. Max_Lamp lights at step 5. Clamp it: Up does nothing at 5 and Down does nothing at 0 (use .DN and a second counter? no: block Down when ACC is 0 using a second counter Zero_Check? Simpler: block Up with .DN; block Down by XIO(At_Zero) where At_Zero is on when no presses are pending). For this exercise: block Up with .DN, and block Down with a CTU/CTD pair on a second counter Min_Guard preset 1 tracking the same presses.',
    concept: 'Clamping counters without compare instructions (next level makes this easier).',
    hints: ['Both counters count the same Up and Down presses.', 'Min_Guard.DN means ACC >= 1, i.e. not at zero.', 'XIC(Up_PB)XIO(Speed_Step.DN)[CTU(Speed_Step,5,0),CTU(Min_Guard,1,0)]; XIC(Down_PB)XIC(Min_Guard.DN)[CTD(Speed_Step,5,0),CTD(Min_Guard,1,0)];'],
    io: [['Up_PB', 'pbNO', 'Speed up'], ['Down_PB', 'pbNO', 'Speed down'], ['Max_Lamp', 'lamp', 'Max speed', { color: 'amber' }]],
    tags: [['Speed_Step', 'COUNTER', 'Speed step'], ['Min_Guard', 'COUNTER', 'Zero guard']],
    solution: 'XIC(Up_PB)XIO(Speed_Step.DN)[CTU(Speed_Step,5,0),CTU(Min_Guard,1,0)];\nXIC(Down_PB)XIC(Min_Guard.DN)[CTD(Speed_Step,5,0),CTD(Min_Guard,1,0)];\nXIC(Speed_Step.DN)OTE(Max_Lamp);',
    tests: [['Up three', 'pulse Up_PB 3;wait 100;expect Speed_Step.ACC=3'], ['Clamp at 5', 'pulse Up_PB 8;wait 100;expect Speed_Step.ACC=5;expect Max_Lamp=1'], ['Clamp at 0', 'pulse Up_PB 2;pulse Down_PB 4;wait 100;expect Speed_Step.ACC=0'], ['Down from max', 'pulse Up_PB 6;pulse Down_PB 1;wait 100;expect Speed_Step.ACC=4;expect Max_Lamp=0']] });

  A({ title: 'Dispenser empty', diff: 5,
    brief: 'A dispenser holds 5 items. Each Dispense_PB press runs Dispense_Motor for 0.5 s and counts one item. After 5 items, Empty_Lamp lights and further presses do nothing until Refill_PB resets the count.',
    concept: 'Counting your own operations to track stock.',
    hints: ['Pulse seal: [XIC(Dispense_PB)XIO(Disp_Count.DN),XIC(Dispense_Motor)]XIO(Disp_T.DN)OTE(Dispense_Motor).', 'XIC(Dispense_Motor)[TON(Disp_T,500,0),CTU(Disp_Count,5,0)].', 'XIC(Refill_PB)RES(Disp_Count);'],
    io: [['Dispense_PB', 'pbNO', 'Dispense'], ['Refill_PB', 'pbNO', 'Refilled'], ['Dispense_Motor', 'motor', 'Dispense motor'], ['Empty_Lamp', 'lamp', 'Empty', { color: 'red' }]],
    tags: [['Disp_T', 'TIMER', 'Dispense time'], ['Disp_Count', 'COUNTER', 'Items dispensed']],
    solution: '[XIC(Dispense_PB)XIO(Disp_Count.DN),XIC(Dispense_Motor)]XIO(Disp_T.DN)OTE(Dispense_Motor);\nXIC(Dispense_Motor)[TON(Disp_T,500,0),CTU(Disp_Count,5,0)];\nXIC(Disp_Count.DN)OTE(Empty_Lamp);\nXIC(Refill_PB)RES(Disp_Count);',
    tests: [['Dispense', 'tap Dispense_PB;wait 200;expect Dispense_Motor=1'], ['Pulse ends', 'tap Dispense_PB;wait 600;expect Dispense_Motor=0;expect Disp_Count.ACC=1'], ['Empty after 5', 'tap Dispense_PB;wait 600;tap Dispense_PB;wait 600;tap Dispense_PB;wait 600;tap Dispense_PB;wait 600;tap Dispense_PB;wait 600;expect Empty_Lamp=1;tap Dispense_PB;wait 200;expect Dispense_Motor=0'], ['Refill', 'tap Dispense_PB;wait 600;tap Dispense_PB;wait 600;tap Dispense_PB;wait 600;tap Dispense_PB;wait 600;tap Dispense_PB;wait 600;tap Refill_PB;wait 100;expect Empty_Lamp=0']] });

  A({ title: 'Count while enabled only', diff: 4,
    brief: 'Only count Bolt_Sensor pulses while Count_Enable is on. Show Ten_Bolts at 10.',
    concept: 'Conditions in front of a CTU gate the counting.',
    hints: ['Series XIC before CTU.', 'Preset 10.', 'XIC(Count_Enable)XIC(Bolt_Sensor)CTU(Bolt_Count,10,0); XIC(Bolt_Count.DN)OTE(Ten_Bolts);'],
    io: [['Count_Enable', 'sw', 'Enable counting'], ['Bolt_Sensor', 'sens', 'Bolt sensor'], ['Ten_Bolts', 'lamp', 'Ten bolts', { color: 'green' }]],
    tags: [['Bolt_Count', 'COUNTER', 'Bolts']],
    solution: 'XIC(Count_Enable)XIC(Bolt_Sensor)CTU(Bolt_Count,10,0);\nXIC(Bolt_Count.DN)OTE(Ten_Bolts);',
    tests: [['Disabled', 'pulse Bolt_Sensor 12;wait 100;expect Bolt_Count.ACC=0'], ['Enabled', 'on Count_Enable;pulse Bolt_Sensor 10;wait 100;expect Ten_Bolts=1']] });

  A({ title: 'Counting timer done pulses', diff: 6,
    brief: 'A soak tank needs 3 cycles of 2 s soak, controlled by a self-resetting timer Soak_T while Soak_SS is on. Count completed soaks in Soak_Count; after 3, turn off Soak_Heater and light Soak_Done.',
    concept: 'A self-resetting timer produces a one-scan DN pulse each period: perfect for a counter.',
    hints: ['XIC(Soak_SS)XIO(Soak_Count.DN)XIO(Soak_T.DN)TON(Soak_T,2000,0).', 'XIC(Soak_T.DN)CTU(Soak_Count,3,0).', 'Heater = Soak_SS AND NOT Soak_Count.DN.'],
    io: [['Soak_SS', 'sw', 'Soak on'], ['Soak_Heater', 'valve', 'Heater'], ['Soak_Done', 'lamp', 'Soak done', { color: 'green' }]],
    tags: [['Soak_T', 'TIMER', 'Soak period'], ['Soak_Count', 'COUNTER', 'Soak cycles']],
    solution: 'XIC(Soak_SS)XIO(Soak_Count.DN)XIO(Soak_T.DN)TON(Soak_T,2000,0);\nXIC(Soak_T.DN)CTU(Soak_Count,3,0);\nXIC(Soak_SS)XIO(Soak_Count.DN)OTE(Soak_Heater);\nXIC(Soak_Count.DN)OTE(Soak_Done);',
    tests: [['Heating', 'on Soak_SS;wait 3000;expect Soak_Heater=1;expect Soak_Count.ACC=1'], ['Done after 6 s', 'on Soak_SS;wait 6300;expect Soak_Heater=0;expect Soak_Done=1']] });

  A({ title: 'Odd one out: every 3rd part', diff: 6,
    brief: 'Divert every 3rd part for inspection: on the 3rd Part_PE pulse, latch Divert_Gate; when Gate_Clear (part reached the inspection lane) turns on, unlatch the gate. The counter resets itself after each 3rd part.',
    concept: 'A counter with preset N + self-reset = "every Nth".',
    hints: ['CTU preset 3.', 'XIC(Div_Count.DN)[OTL(Divert_Gate),RES(Div_Count)].', 'XIC(Gate_Clear)OTU(Divert_Gate);'],
    io: [['Part_PE', 'sens', 'Part eye'], ['Gate_Clear', 'sens', 'Part in inspection lane'], ['Divert_Gate', 'valve', 'Divert gate']],
    tags: [['Div_Count', 'COUNTER', 'Part counter']],
    solution: 'XIC(Part_PE)CTU(Div_Count,3,0);\nXIC(Div_Count.DN)[OTL(Divert_Gate),RES(Div_Count)];\nXIC(Gate_Clear)OTU(Divert_Gate);',
    tests: [['2 parts', 'pulse Part_PE 2;wait 100;expect Divert_Gate=0'], ['3rd part', 'pulse Part_PE 3;wait 100;expect Divert_Gate=1;expect Div_Count.ACC=0'], ['Cleared', 'pulse Part_PE 3;on Gate_Clear;wait 100;off Gate_Clear;pulse Part_PE 2;wait 100;expect Divert_Gate=0'], ['6th part', 'pulse Part_PE 3;tap Gate_Clear;pulse Part_PE 3;wait 100;expect Divert_Gate=1']] });

  A({ title: 'Level 5 project: bottling line', diff: 8,
    brief: 'Line_Start / Line_Stop (N.C.) seal Line_Run. Infeed conveyor (Infeed) runs while Line_Run and not filling. Bottles counted on Bottle_PE; after 4 bottles stop the infeed and run Filler for 3 s; then reset the count and resume. Count completed fills in Fill_Count; after 5 fills light Shift_Target and stop the line (unlatch the seal). Target_Reset resets the fill count.',
    concept: 'Counter-driven batching with a timed operation and a higher-level target.',
    hints: ['Filling = Bottle_Count.DN. Filler = Filling AND NOT Fill_T.DN, Fill_T on Filling.', 'XIC(Fill_T.DN)[RES(Bottle_Count),CTU(Fill_Count,5,0)].', 'Put XIO(Fill_Count.DN) in the Line_Run seal.'],
    io: [['Line_Start', 'pbNO', 'Line start'], ['Line_Stop', 'pbNC', 'Line stop'], ['Bottle_PE', 'sens', 'Bottle eye'], ['Target_Reset', 'pbNO', 'Reset target'], ['Infeed', 'motor', 'Infeed conveyor'], ['Filler', 'valve', 'Filler valves'], ['Shift_Target', 'lamp', 'Target reached', { color: 'green' }]],
    tags: [['Line_Run', 'BOOL', 'Line running'], ['Bottle_Count', 'COUNTER', 'Bottles at filler'], ['Fill_T', 'TIMER', 'Fill time'], ['Fill_Count', 'COUNTER', 'Fills']],
    solution: '[XIC(Line_Start),XIC(Line_Run)]XIC(Line_Stop)XIO(Fill_Count.DN)OTE(Line_Run);\nXIC(Line_Run)XIO(Bottle_Count.DN)OTE(Infeed);\nXIC(Bottle_PE)CTU(Bottle_Count,4,0);\nXIC(Bottle_Count.DN)TON(Fill_T,3000,0);\nXIC(Bottle_Count.DN)XIO(Fill_T.DN)OTE(Filler);\nXIC(Fill_T.DN)[RES(Bottle_Count),CTU(Fill_Count,5,0)];\nXIC(Fill_Count.DN)OTE(Shift_Target);\nXIC(Target_Reset)RES(Fill_Count);',
    tests: [['Infeed runs', 'tap Line_Start;wait 100;expect Infeed=1'], ['Fill after 4', 'tap Line_Start;pulse Bottle_PE 4;wait 500;expect Infeed=0;expect Filler=1'], ['Resume', 'tap Line_Start;pulse Bottle_PE 4;wait 3300;expect Filler=0;expect Infeed=1;expect Fill_Count.ACC=1'], ['Target', 'tap Line_Start;pulse Bottle_PE 4;wait 3300;pulse Bottle_PE 4;wait 3300;pulse Bottle_PE 4;wait 3300;pulse Bottle_PE 4;wait 3300;pulse Bottle_PE 4;wait 3300;expect Shift_Target=1;expect Line_Run=0;expect Infeed=0']] });

  A({ title: 'Reset on power-up value', diff: 5,
    brief: 'A CTD-only counter: Stock (preset 1) starts with 6 items (Accum operand 6 in the CTD instruction). Each Take_Item press counts down. Low_Stock lights when the count drops below 1 (counter not done).',
    concept: 'The Accum operand loads an initial value when the program is downloaded.',
    hints: ['CTD(Stock,1,6).', 'Low when NOT .DN.', 'XIC(Take_Item)CTD(Stock,1,6); XIO(Stock.DN)OTE(Low_Stock);'],
    io: [['Take_Item', 'pbNO', 'Take item'], ['Low_Stock', 'lamp', 'Out of stock', { color: 'red' }]],
    tags: [['Stock', 'COUNTER', 'Items in stock']],
    solution: 'XIC(Take_Item)CTD(Stock,1,6);\nXIO(Stock.DN)OTE(Low_Stock);',
    tests: [['5 taken', 'pulse Take_Item 5;wait 100;expect Low_Stock=0;expect Stock.ACC=1'], ['6 taken', 'pulse Take_Item 6;wait 100;expect Low_Stock=1']] });

  A({ title: 'Double-click detector', diff: 7,
    brief: 'Two presses of Select_PB within 1 s = double click: latch Double_Click lamp. A single press followed by nothing for 1 s does nothing. Clear_PB clears.',
    concept: 'Count edges inside a time window opened by the first edge.',
    hints: ['First press opens a 1 s window: seal Window_Open, dropped by Win_T.DN.', 'Count presses with Clicks (preset 2); reset Clicks when the window closes.', 'XIC(Clicks.DN)OTL(Double_Click);'],
    io: [['Select_PB', 'pbNO', 'Select button'], ['Clear_PB', 'pbNO', 'Clear'], ['Double_Click', 'lamp', 'Double click', { color: 'blue' }]],
    tags: [['Window_Open', 'BOOL', 'Window'], ['Win_T', 'TIMER', 'Window time'], ['Clicks', 'COUNTER', 'Clicks']],
    solution: 'XIC(Select_PB)CTU(Clicks,2,0);\n[XIC(Select_PB),XIC(Window_Open)]XIO(Win_T.DN)OTE(Window_Open);\nXIC(Window_Open)TON(Win_T,1000,0);\nXIC(Clicks.DN)OTL(Double_Click);\nXIO(Window_Open)XIO(Select_PB)RES(Clicks);\nXIC(Clear_PB)OTU(Double_Click);',
    tests: [['Double', 'pulse Select_PB 2;wait 100;expect Double_Click=1'], ['Slow presses', 'tap Select_PB;wait 1500;tap Select_PB;wait 100;expect Double_Click=0'], ['Clear', 'pulse Select_PB 2;wait 1200;tap Clear_PB;wait 100;expect Double_Click=0']] });

  // ======================= LEVEL 6 =======================
  X.level(6, 'Compare Instructions', 'EQU, NEQ, GRT, GEQ, LES, LEQ, LIM with numbers, timers and counters.');

  A({ title: 'EQU: recipe selected', diff: 4,
    brief: 'The operator enters a recipe number in Recipe_No (HMI). Light Recipe2_Lamp when Recipe_No equals 2.',
    concept: 'EQU is an input instruction: true when Source A = Source B. Sources can be tags or numbers.',
    hints: ['EQU(Recipe_No,2).', 'Then OTE.', 'EQU(Recipe_No,2)OTE(Recipe2_Lamp);'],
    io: [['Recipe_No', 'num', 'Recipe number'], ['Recipe2_Lamp', 'lamp', 'Recipe 2 selected', { color: 'blue' }]],
    solution: 'EQU(Recipe_No,2)OTE(Recipe2_Lamp);',
    tests: [['Recipe 2', 'set Recipe_No=2;wait 100;expect Recipe2_Lamp=1'], ['Recipe 3', 'set Recipe_No=3;wait 100;expect Recipe2_Lamp=0']] });

  A({ title: 'GRT: high level', diff: 4,
    brief: 'Tank_Level is 0-100 %. Light High_Lamp when the level is GREATER than 80.',
    concept: 'GRT(A,B) is true when A > B.',
    hints: ['GRT(Tank_Level,80).', 'Exactly 80 is NOT high.', 'GRT(Tank_Level,80)OTE(High_Lamp);'],
    io: [['Tank_Level', 'num', 'Level %'], ['High_Lamp', 'lamp', 'High level', { color: 'red' }]],
    solution: 'GRT(Tank_Level,80)OTE(High_Lamp);',
    tests: [['80', 'set Tank_Level=80;wait 100;expect High_Lamp=0'], ['81', 'set Tank_Level=81;wait 100;expect High_Lamp=1']] });

  A({ title: 'LES and LEQ: low levels', diff: 4,
    brief: 'Light Low_Lamp when Tank_Level < 20, and Empty_Lamp when Tank_Level <= 5.',
    concept: 'LES is <, LEQ is <=. Pay attention to the boundary values.',
    hints: ['Two rungs.', 'LES(Tank_Level,20) and LEQ(Tank_Level,5).', 'LES(Tank_Level,20)OTE(Low_Lamp); LEQ(Tank_Level,5)OTE(Empty_Lamp);'],
    io: [['Tank_Level', 'num', 'Level %', { init: 50 }], ['Low_Lamp', 'lamp', 'Low', { color: 'amber' }], ['Empty_Lamp', 'lamp', 'Empty', { color: 'red' }]],
    solution: 'LES(Tank_Level,20)OTE(Low_Lamp);\nLEQ(Tank_Level,5)OTE(Empty_Lamp);',
    tests: [['20', 'set Tank_Level=20;wait 100;expect Low_Lamp=0'], ['19', 'set Tank_Level=19;wait 100;expect Low_Lamp=1;expect Empty_Lamp=0'], ['5', 'set Tank_Level=5;wait 100;expect Empty_Lamp=1'], ['50', 'wait 100;expect Low_Lamp=0;expect Empty_Lamp=0']] });

  A({ title: 'GEQ: overspeed', diff: 4,
    brief: 'Motor_RPM comes from a drive. At 1500 RPM or more, light Overspeed and drop the Drive_Enable output (which is otherwise on while Run_SS is on).',
    concept: 'GEQ is >=. Compare results can block outputs like any other contact.',
    hints: ['GEQ(Motor_RPM,1500)OTE(Overspeed).', 'XIC(Run_SS)XIO(Overspeed)OTE(Drive_Enable).', 'Or put LES(Motor_RPM,1500) directly in the enable rung.'],
    io: [['Run_SS', 'sw', 'Run'], ['Motor_RPM', 'num', 'Motor speed RPM'], ['Drive_Enable', 'motor', 'Drive enable'], ['Overspeed', 'lamp', 'Overspeed', { color: 'red' }]],
    solution: 'GEQ(Motor_RPM,1500)OTE(Overspeed);\nXIC(Run_SS)XIO(Overspeed)OTE(Drive_Enable);',
    tests: [['Normal', 'on Run_SS;set Motor_RPM=1499;wait 100;expect Drive_Enable=1;expect Overspeed=0'], ['Over', 'on Run_SS;set Motor_RPM=1500;wait 100;expect Drive_Enable=0;expect Overspeed=1']] });

  A({ title: 'LIM: in range', diff: 5,
    brief: 'Oil_Temp must be between 60 and 80 (inclusive). Light green Temp_OK when it is in range, red Temp_Bad when it is not.',
    concept: 'LIM(Low, Test, High) is true when Low <= Test <= High.',
    hints: ['LIM(60,Oil_Temp,80).', 'Temp_Bad = NOT Temp_OK.', 'LIM(60,Oil_Temp,80)OTE(Temp_OK); XIO(Temp_OK)OTE(Temp_Bad);'],
    io: [['Oil_Temp', 'num', 'Oil temperature'], ['Temp_OK', 'lamp', 'Temp OK', { color: 'green' }], ['Temp_Bad', 'lamp', 'Temp out of range', { color: 'red' }]],
    solution: 'LIM(60,Oil_Temp,80)OTE(Temp_OK);\nXIO(Temp_OK)OTE(Temp_Bad);',
    tests: [['60', 'set Oil_Temp=60;wait 100;expect Temp_OK=1'], ['80', 'set Oil_Temp=80;wait 100;expect Temp_OK=1'], ['81', 'set Oil_Temp=81;wait 100;expect Temp_OK=0;expect Temp_Bad=1'], ['59', 'set Oil_Temp=59;wait 100;expect Temp_Bad=1']] });

  A({ title: 'NEQ: mode active', diff: 4,
    brief: 'Mode_Select is 0 for OFF, and 1-3 for different modes. Light Mode_Active whenever Mode_Select is not 0, and Mode_Off when it is 0.',
    concept: 'NEQ is true when A <> B.',
    hints: ['NEQ(Mode_Select,0).', 'EQU for the other lamp.', 'NEQ(Mode_Select,0)OTE(Mode_Active); EQU(Mode_Select,0)OTE(Mode_Off);'],
    io: [['Mode_Select', 'num', 'Mode number'], ['Mode_Active', 'lamp', 'Mode active', { color: 'green' }], ['Mode_Off', 'lamp', 'Off', { color: 'white' }]],
    solution: 'NEQ(Mode_Select,0)OTE(Mode_Active);\nEQU(Mode_Select,0)OTE(Mode_Off);',
    tests: [['Off', 'wait 100;expect Mode_Off=1;expect Mode_Active=0'], ['Mode 3', 'set Mode_Select=3;wait 100;expect Mode_Active=1;expect Mode_Off=0']] });

  A({ title: 'Below / at / above setpoint', diff: 5,
    brief: 'Compare Actual_Speed with Setpoint (both HMI numbers). Light Below_Lamp when actual < setpoint, At_Lamp when equal, Above_Lamp when greater.',
    concept: 'Compares between two tags, not just a tag and a constant.',
    hints: ['LES, EQU, GRT with two tags.', 'Three rungs.', 'LES(Actual_Speed,Setpoint)OTE(Below_Lamp); EQU(Actual_Speed,Setpoint)OTE(At_Lamp); GRT(Actual_Speed,Setpoint)OTE(Above_Lamp);'],
    io: [['Actual_Speed', 'num', 'Actual speed'], ['Setpoint', 'num', 'Speed setpoint', { init: 100 }], ['Below_Lamp', 'lamp', 'Below', { color: 'blue' }], ['At_Lamp', 'lamp', 'At speed', { color: 'green' }], ['Above_Lamp', 'lamp', 'Above', { color: 'amber' }]],
    solution: 'LES(Actual_Speed,Setpoint)OTE(Below_Lamp);\nEQU(Actual_Speed,Setpoint)OTE(At_Lamp);\nGRT(Actual_Speed,Setpoint)OTE(Above_Lamp);',
    tests: [['Below', 'set Actual_Speed=50;wait 100;expect Below_Lamp=1;expect At_Lamp=0'], ['At', 'set Actual_Speed=100;wait 100;expect At_Lamp=1;expect Below_Lamp=0;expect Above_Lamp=0'], ['Above', 'set Actual_Speed=120;set Setpoint=110;wait 100;expect Above_Lamp=1']] });

  A({ title: 'Thermostat with hysteresis', diff: 6,
    brief: 'Heater turns ON when Room_Temp < 18 and stays on until Room_Temp > 22, then stays off until it drops below 18 again. Enable with Heat_SS.',
    concept: 'Seal-in with compare instructions = on/off control with a deadband.',
    hints: ['Start: LES(Room_Temp,18). Seal: XIC(Heater). Stop: LEQ(Room_Temp,22).', 'Put XIC(Heat_SS) in series.', 'XIC(Heat_SS)[LES(Room_Temp,18),XIC(Heater)]LEQ(Room_Temp,22)OTE(Heater);'],
    io: [['Heat_SS', 'sw', 'Heating on'], ['Room_Temp', 'num', 'Room temp °C', { init: 20 }], ['Heater', 'valve', 'Heater']],
    solution: 'XIC(Heat_SS)[LES(Room_Temp,18),XIC(Heater)]LEQ(Room_Temp,22)OTE(Heater);',
    tests: [['Deadband start: off', 'on Heat_SS;wait 100;expect Heater=0'], ['Cold: on', 'on Heat_SS;set Room_Temp=17;wait 100;expect Heater=1'], ['Warming: stays on', 'on Heat_SS;set Room_Temp=17;wait 100;set Room_Temp=21;wait 100;expect Heater=1'], ['Hot: off', 'on Heat_SS;set Room_Temp=17;wait 100;set Room_Temp=23;wait 100;expect Heater=0'], ['Cooling: stays off', 'on Heat_SS;set Room_Temp=17;wait 100;set Room_Temp=23;wait 100;set Room_Temp=19;wait 100;expect Heater=0']] });

  A({ title: 'One timer, many stages', diff: 6,
    brief: 'Use ONE TON (Stage_T, 9000 ms) started by Run_SS. Stage1 lamp on for ACC 0-2999, Stage2 for 3000-5999, Stage3 for 6000 and above while running.',
    concept: 'Compare a timer\'s .ACC to make several time windows from one timer.',
    hints: ['LIM(0,Stage_T.ACC,2999) etc.', 'Remember to include XIC(Run_SS) so lamps are off when stopped.', 'XIC(Run_SS)LIM(3000,Stage_T.ACC,5999)OTE(Stage2);'],
    io: [['Run_SS', 'sw', 'Run'], ['Stage1', 'lamp', 'Stage 1', { color: 'green' }], ['Stage2', 'lamp', 'Stage 2', { color: 'amber' }], ['Stage3', 'lamp', 'Stage 3', { color: 'red' }]],
    tags: [['Stage_T', 'TIMER', 'Stage timer']],
    solution: 'XIC(Run_SS)TON(Stage_T,9000,0);\nXIC(Run_SS)LIM(0,Stage_T.ACC,2999)OTE(Stage1);\nXIC(Run_SS)LIM(3000,Stage_T.ACC,5999)OTE(Stage2);\nXIC(Run_SS)GEQ(Stage_T.ACC,6000)OTE(Stage3);',
    tests: [['Stage 1', 'on Run_SS;wait 1500;expect Stage1=1;expect Stage2=0'], ['Stage 2', 'on Run_SS;wait 4000;expect Stage2=1;expect Stage1=0'], ['Stage 3', 'on Run_SS;wait 7000;expect Stage3=1;expect Stage2=0'], ['Off', 'wait 2000;expect Stage1=0;expect Stage3=0']] });

  A({ title: 'Counter milestones', diff: 5,
    brief: 'Count Box_PE pulses in Box_Count (preset 100). Light Quarter_Lamp at 25 or more boxes, Half_Lamp at 50 or more.',
    concept: 'Compare .ACC to watch intermediate counts without extra counters.',
    hints: ['GEQ(Box_Count.ACC,25).', 'GEQ(Box_Count.ACC,50).', 'XIC(Box_PE)CTU(Box_Count,100,0); GEQ(Box_Count.ACC,25)OTE(Quarter_Lamp); GEQ(Box_Count.ACC,50)OTE(Half_Lamp);'],
    io: [['Box_PE', 'sens', 'Box eye'], ['Quarter_Lamp', 'lamp', '25 boxes', { color: 'amber' }], ['Half_Lamp', 'lamp', '50 boxes', { color: 'green' }]],
    tags: [['Box_Count', 'COUNTER', 'Boxes']],
    solution: 'XIC(Box_PE)CTU(Box_Count,100,0);\nGEQ(Box_Count.ACC,25)OTE(Quarter_Lamp);\nGEQ(Box_Count.ACC,50)OTE(Half_Lamp);',
    tests: [['24', 'pulse Box_PE 24;wait 100;expect Quarter_Lamp=0'], ['25', 'pulse Box_PE 25;wait 100;expect Quarter_Lamp=1;expect Half_Lamp=0'], ['50', 'pulse Box_PE 50;wait 100;expect Half_Lamp=1']] });

  A({ title: 'Four pressure alarms', diff: 5,
    brief: 'Line_Pressure (psi). Alarms: PLL (low-low) < 10, PL (low) < 20, PH (high) > 80, PHH (high-high) > 90. Each alarm is its own lamp.',
    concept: 'Standard LL/L/H/HH alarm limits.',
    hints: ['Four compare rungs.', 'Low-low is also low.', 'LES(Line_Pressure,10)OTE(PLL); LES(Line_Pressure,20)OTE(PL); GRT(Line_Pressure,80)OTE(PH); GRT(Line_Pressure,90)OTE(PHH);'],
    io: [['Line_Pressure', 'num', 'Line pressure psi', { init: 50 }], ['PLL', 'lamp', 'Low-low', { color: 'red' }], ['PL', 'lamp', 'Low', { color: 'amber' }], ['PH', 'lamp', 'High', { color: 'amber' }], ['PHH', 'lamp', 'High-high', { color: 'red' }]],
    solution: 'LES(Line_Pressure,10)OTE(PLL);\nLES(Line_Pressure,20)OTE(PL);\nGRT(Line_Pressure,80)OTE(PH);\nGRT(Line_Pressure,90)OTE(PHH);',
    tests: [['Normal', 'wait 100;expect PL=0;expect PH=0'], ['Low-low', 'set Line_Pressure=5;wait 100;expect PLL=1;expect PL=1'], ['High', 'set Line_Pressure=85;wait 100;expect PH=1;expect PHH=0'], ['High-high', 'set Line_Pressure=95;wait 100;expect PHH=1']] });

  A({ title: 'Staged cooling fans', diff: 5,
    brief: 'Panel_Temp controls three fans: Fan_1 above 30, Fan_2 above 35, Fan_3 above 40.',
    concept: 'Staging equipment with GRT.',
    hints: ['Three GRT rungs.', 'Each fan is independent.', 'GRT(Panel_Temp,30)OTE(Fan_1); GRT(Panel_Temp,35)OTE(Fan_2); GRT(Panel_Temp,40)OTE(Fan_3);'],
    io: [['Panel_Temp', 'num', 'Panel temp °C', { init: 25 }], ['Fan_1', 'motor', 'Fan 1'], ['Fan_2', 'motor', 'Fan 2'], ['Fan_3', 'motor', 'Fan 3']],
    solution: 'GRT(Panel_Temp,30)OTE(Fan_1);\nGRT(Panel_Temp,35)OTE(Fan_2);\nGRT(Panel_Temp,40)OTE(Fan_3);',
    tests: [['Cool', 'wait 100;expect Fan_1=0'], ['36', 'set Panel_Temp=36;wait 100;expect Fan_1=1;expect Fan_2=1;expect Fan_3=0'], ['45', 'set Panel_Temp=45;wait 100;expect Fan_3=1']] });

  A({ title: 'Circular LIM: heading window', diff: 6,
    brief: 'A rotating table reports Angle 0-359°. Light Home_Window when the angle is within 350° to 10° (crossing zero).',
    concept: 'When LIM\'s Low Limit is greater than its High Limit, LIM is true OUTSIDE that range: Test >= Low OR Test <= High. This handles wrap-around values.',
    hints: ['LIM(350,Angle,10).', 'No branch needed.', 'LIM(350,Angle,10)OTE(Home_Window);'],
    io: [['Angle', 'num', 'Table angle °'], ['Home_Window', 'lamp', 'Home window', { color: 'green' }]],
    solution: 'LIM(350,Angle,10)OTE(Home_Window);',
    tests: [['355', 'set Angle=355;wait 100;expect Home_Window=1'], ['5', 'set Angle=5;wait 100;expect Home_Window=1'], ['180', 'set Angle=180;wait 100;expect Home_Window=0'], ['11', 'set Angle=11;wait 100;expect Home_Window=0']] });

  A({ title: 'Night mode by hour', diff: 6,
    brief: 'Hour (0-23) comes from the controller clock. Night_Mode is on from 22:00 through 05:59 (hours 22, 23, 0-5). Parking_Lights follow Night_Mode.',
    concept: 'Another wrap-around window with LIM.',
    hints: ['LIM(22,Hour,5).', 'Then lights from Night_Mode.', 'LIM(22,Hour,5)OTE(Night_Mode); XIC(Night_Mode)OTE(Parking_Lights);'],
    io: [['Hour', 'num', 'Hour of day', { init: 12 }], ['Parking_Lights', 'lamp', 'Parking lights', { color: 'white' }]],
    tags: [['Night_Mode', 'BOOL', 'Night']],
    solution: 'LIM(22,Hour,5)OTE(Night_Mode);\nXIC(Night_Mode)OTE(Parking_Lights);',
    tests: [['Noon', 'wait 100;expect Parking_Lights=0'], ['23', 'set Hour=23;wait 100;expect Parking_Lights=1'], ['3', 'set Hour=3;wait 100;expect Parking_Lights=1'], ['6', 'set Hour=6;wait 100;expect Parking_Lights=0']] });

  A({ title: 'Checkweigher', diff: 6,
    brief: 'When Scale_Ready is on, compare Weight with Min_Weight and Max_Weight (HMI tags). In range: Accept lamp. Out of range: Reject_Gate. Nothing happens while Scale_Ready is off.',
    concept: 'LIM limits can be tags so the operator can change them.',
    hints: ['LIM(Min_Weight,Weight,Max_Weight).', 'Reject = Scale_Ready AND NOT in range.', 'XIC(Scale_Ready)LIM(Min_Weight,Weight,Max_Weight)OTE(Accept); XIC(Scale_Ready)XIO(Accept)OTE(Reject_Gate);'],
    io: [['Scale_Ready', 'sens', 'Scale settled'], ['Weight', 'num', 'Weight g'], ['Min_Weight', 'num', 'Min g', { init: 495 }], ['Max_Weight', 'num', 'Max g', { init: 510 }], ['Accept', 'lamp', 'Accept', { color: 'green' }], ['Reject_Gate', 'valve', 'Reject gate']],
    solution: 'XIC(Scale_Ready)LIM(Min_Weight,Weight,Max_Weight)OTE(Accept);\nXIC(Scale_Ready)XIO(Accept)OTE(Reject_Gate);',
    tests: [['Idle', 'set Weight=300;wait 100;expect Reject_Gate=0;expect Accept=0'], ['Good', 'set Weight=500;on Scale_Ready;wait 100;expect Accept=1;expect Reject_Gate=0'], ['Light', 'set Weight=490;on Scale_Ready;wait 100;expect Reject_Gate=1'], ['New limits', 'set Min_Weight=480;set Weight=490;on Scale_Ready;wait 100;expect Accept=1']] });

  A({ title: 'Deviation alarm with delay', diff: 6,
    brief: 'Process_Value should stay within Low_Band..High_Band. If it is outside the band continuously for 3 s while Process_On, latch Dev_Alarm. Ack_PB clears it (only once back in band).',
    concept: 'Filter nuisance alarms with a delay timer.',
    hints: ['Out of band = NOT LIM.', 'Use an internal In_Band bit from LIM and XIO it into the timer rung.', 'XIC(Process_On)XIO(In_Band)TON(Dev_T,3000,0); XIC(Dev_T.DN)OTL(Dev_Alarm); XIC(Ack_PB)XIC(In_Band)OTU(Dev_Alarm);'],
    io: [['Process_On', 'sw', 'Process running'], ['Process_Value', 'num', 'Process value', { init: 50 }], ['Low_Band', 'num', 'Low band', { init: 40 }], ['High_Band', 'num', 'High band', { init: 60 }], ['Ack_PB', 'pbNO', 'Acknowledge'], ['Dev_Alarm', 'lamp', 'Deviation', { color: 'red' }]],
    tags: [['In_Band', 'BOOL', 'In band'], ['Dev_T', 'TIMER', 'Deviation delay']],
    solution: 'LIM(Low_Band,Process_Value,High_Band)OTE(In_Band);\nXIC(Process_On)XIO(In_Band)TON(Dev_T,3000,0);\nXIC(Dev_T.DN)OTL(Dev_Alarm);\nXIC(Ack_PB)XIC(In_Band)OTU(Dev_Alarm);',
    tests: [['Short excursion', 'on Process_On;set Process_Value=70;wait 2000;set Process_Value=50;wait 2000;expect Dev_Alarm=0'], ['Long excursion', 'on Process_On;set Process_Value=70;wait 3300;expect Dev_Alarm=1'], ['Ack needs band', 'on Process_On;set Process_Value=70;wait 3300;tap Ack_PB;wait 100;expect Dev_Alarm=1;set Process_Value=50;tap Ack_PB;wait 100;expect Dev_Alarm=0'], ['Not when off', 'set Process_Value=70;wait 4000;expect Dev_Alarm=0']] });

  A({ title: 'Traffic light with one timer', diff: 7,
    brief: 'Redo the traffic light with a single self-resetting TON Cycle_T (12000 ms) while Traffic_SS is on: Green for ACC < 5000, Yellow for 5000..6999, Red for 7000 and above.',
    concept: 'One timer + compares replaces a chain of timers.',
    hints: ['XIC(Traffic_SS)XIO(Cycle_T.DN)TON(Cycle_T,12000,0).', 'LES / LIM / GEQ on Cycle_T.ACC.', 'XIC(Traffic_SS)GEQ(Cycle_T.ACC,7000)OTE(Red);'],
    io: [['Traffic_SS', 'sw', 'Signal on'], ['Green', 'lamp', 'Green', { color: 'green' }], ['Yellow', 'lamp', 'Yellow', { color: 'amber' }], ['Red', 'lamp', 'Red', { color: 'red' }]],
    tags: [['Cycle_T', 'TIMER', 'Cycle timer']],
    solution: 'XIC(Traffic_SS)XIO(Cycle_T.DN)TON(Cycle_T,12000,0);\nXIC(Traffic_SS)LES(Cycle_T.ACC,5000)OTE(Green);\nXIC(Traffic_SS)LIM(5000,Cycle_T.ACC,6999)OTE(Yellow);\nXIC(Traffic_SS)GEQ(Cycle_T.ACC,7000)OTE(Red);',
    tests: [['Green', 'on Traffic_SS;wait 2000;expect Green=1;expect Red=0'], ['Yellow', 'on Traffic_SS;wait 6000;expect Yellow=1;expect Green=0'], ['Red', 'on Traffic_SS;wait 10000;expect Red=1;expect Yellow=0'], ['Repeats', 'on Traffic_SS;wait 14000;expect Green=1'], ['Off', 'wait 100;expect Green=0;expect Red=0']] });

  A({ title: 'Capacity from the HMI', diff: 6,
    brief: 'Same parking idea, but capacity comes from Capacity (HMI). Count In_Loop up and Out_Loop down in Car_Count (preset 9999 so .DN is not used). Full_Sign when Car_Count.ACC >= Capacity.',
    concept: 'Compare a counter accumulator against an operator-entered limit.',
    hints: ['CTU/CTD on Car_Count.', 'GEQ(Car_Count.ACC,Capacity).', 'GEQ(Car_Count.ACC,Capacity)OTE(Full_Sign);'],
    io: [['In_Loop', 'sens', 'Entry loop'], ['Out_Loop', 'sens', 'Exit loop'], ['Capacity', 'num', 'Capacity', { init: 4 }], ['Full_Sign', 'lamp', 'Full', { color: 'red' }]],
    tags: [['Car_Count', 'COUNTER', 'Cars']],
    solution: 'XIC(In_Loop)CTU(Car_Count,9999,0);\nXIC(Out_Loop)CTD(Car_Count,9999,0);\nGEQ(Car_Count.ACC,Capacity)OTE(Full_Sign);',
    tests: [['3 of 4', 'pulse In_Loop 3;wait 100;expect Full_Sign=0'], ['4 of 4', 'pulse In_Loop 4;wait 100;expect Full_Sign=1'], ['Capacity raised', 'pulse In_Loop 4;set Capacity=6;wait 100;expect Full_Sign=0']] });

  A({ title: 'Batch target from HMI', diff: 6,
    brief: 'Filler runs while Fill_SS is on until the bottle count (Bottle_PE into Fill_Count, preset 9999) reaches Target (HMI). Then Filler stops and Done_Lamp lights. Reset_PB resets the count.',
    concept: 'Using GEQ instead of a fixed counter preset makes the target adjustable at runtime.',
    hints: ['Done = GEQ(Fill_Count.ACC,Target).', 'XIC(Fill_SS)XIO(Done_Lamp)OTE(Filler).', 'Put the done rung before the filler rung.'],
    io: [['Fill_SS', 'sw', 'Fill on'], ['Bottle_PE', 'sens', 'Bottle eye'], ['Reset_PB', 'pbNO', 'Reset'], ['Target', 'num', 'Target bottles', { init: 5 }], ['Filler', 'motor', 'Filler'], ['Done_Lamp', 'lamp', 'Done', { color: 'green' }]],
    tags: [['Fill_Count', 'COUNTER', 'Bottles filled']],
    solution: 'XIC(Bottle_PE)CTU(Fill_Count,9999,0);\nGEQ(Fill_Count.ACC,Target)OTE(Done_Lamp);\nXIC(Fill_SS)XIO(Done_Lamp)OTE(Filler);\nXIC(Reset_PB)RES(Fill_Count);',
    tests: [['Running', 'on Fill_SS;pulse Bottle_PE 4;wait 100;expect Filler=1'], ['Done', 'on Fill_SS;pulse Bottle_PE 5;wait 100;expect Filler=0;expect Done_Lamp=1'], ['Target changed', 'on Fill_SS;set Target=8;pulse Bottle_PE 5;wait 100;expect Filler=1']] });

  A({ title: 'Pump-down level control', diff: 6,
    brief: 'Sump_Level 0-100. Pump_Out starts at 70 or more and runs until the level is 30 or less. Disable with Pump_Off_SS.',
    concept: 'Hysteresis with GEQ to start and GRT to keep running.',
    hints: ['Start: GEQ(Sump_Level,70). Seal: XIC(Pump_Out). Keep running while GRT(Sump_Level,30).', 'Add XIO(Pump_Off_SS).', '[GEQ(Sump_Level,70),XIC(Pump_Out)]GRT(Sump_Level,30)XIO(Pump_Off_SS)OTE(Pump_Out);'],
    io: [['Pump_Off_SS', 'sw', 'Pump disabled'], ['Sump_Level', 'num', 'Sump level %'], ['Pump_Out', 'motor', 'Sump pump']],
    solution: '[GEQ(Sump_Level,70),XIC(Pump_Out)]GRT(Sump_Level,30)XIO(Pump_Off_SS)OTE(Pump_Out);',
    tests: [['Starts at 70', 'set Sump_Level=70;wait 100;expect Pump_Out=1'], ['Keeps going', 'set Sump_Level=70;wait 100;set Sump_Level=40;wait 100;expect Pump_Out=1'], ['Stops at 30', 'set Sump_Level=70;wait 100;set Sump_Level=30;wait 100;expect Pump_Out=0'], ['No restart at 50', 'set Sump_Level=70;wait 100;set Sump_Level=30;wait 100;set Sump_Level=50;wait 100;expect Pump_Out=0'], ['Disabled', 'on Pump_Off_SS;set Sump_Level=90;wait 100;expect Pump_Out=0']] });

  A({ title: 'Mode-dependent setpoint', diff: 7,
    brief: 'Oven_Mode: 1 = Warm (heat while Oven_Temp < 40), 2 = Bake (< 180), 3 = Broil (< 250). Any other mode: heater off.',
    concept: 'Branches of EQU + compare pairs implement a selectable setpoint without math.',
    hints: ['Three legs: mode check then temperature check.', 'EQU(Oven_Mode,2)LES(Oven_Temp,180).', '[EQU(Oven_Mode,1)LES(Oven_Temp,40),EQU(Oven_Mode,2)LES(Oven_Temp,180),EQU(Oven_Mode,3)LES(Oven_Temp,250)]OTE(Oven_Heater);'],
    io: [['Oven_Mode', 'num', 'Mode 0-3'], ['Oven_Temp', 'num', 'Oven temp °C', { init: 20 }], ['Oven_Heater', 'valve', 'Heater']],
    solution: '[EQU(Oven_Mode,1)LES(Oven_Temp,40),EQU(Oven_Mode,2)LES(Oven_Temp,180),EQU(Oven_Mode,3)LES(Oven_Temp,250)]OTE(Oven_Heater);',
    tests: [['Off mode', 'wait 100;expect Oven_Heater=0'], ['Warm at 50', 'set Oven_Mode=1;set Oven_Temp=50;wait 100;expect Oven_Heater=0'], ['Bake at 50', 'set Oven_Mode=2;set Oven_Temp=50;wait 100;expect Oven_Heater=1'], ['Bake at 200', 'set Oven_Mode=2;set Oven_Temp=200;wait 100;expect Oven_Heater=0'], ['Broil at 200', 'set Oven_Mode=3;set Oven_Temp=200;wait 100;expect Oven_Heater=1']] });

  A({ title: 'Elevator floor indicator', diff: 6,
    brief: 'Car_Position is in mm. Floor_1 lamp for 0-999, Floor_2 for 3000-3999, Floor_3 for 6000-6999. Between floors, light Moving_Lamp.',
    concept: 'Several LIM windows, and a "none of the above" rung.',
    hints: ['Three LIM rungs.', 'Moving = NOT F1 AND NOT F2 AND NOT F3.', 'XIO(Floor_1)XIO(Floor_2)XIO(Floor_3)OTE(Moving_Lamp);'],
    io: [['Car_Position', 'num', 'Car position mm'], ['Floor_1', 'lamp', 'Floor 1', { color: 'green' }], ['Floor_2', 'lamp', 'Floor 2', { color: 'green' }], ['Floor_3', 'lamp', 'Floor 3', { color: 'green' }], ['Moving_Lamp', 'lamp', 'Between floors', { color: 'amber' }]],
    solution: 'LIM(0,Car_Position,999)OTE(Floor_1);\nLIM(3000,Car_Position,3999)OTE(Floor_2);\nLIM(6000,Car_Position,6999)OTE(Floor_3);\nXIO(Floor_1)XIO(Floor_2)XIO(Floor_3)OTE(Moving_Lamp);',
    tests: [['Floor 1', 'wait 100;expect Floor_1=1;expect Moving_Lamp=0'], ['Between', 'set Car_Position=2000;wait 100;expect Moving_Lamp=1'], ['Floor 3', 'set Car_Position=6500;wait 100;expect Floor_3=1;expect Floor_1=0']] });

  A({ title: 'High level latch with reset band', diff: 7,
    brief: 'If Silo_Level stays above 90 for 2 s, latch High_Alarm and stop Fill_Conveyor (which otherwise runs with Fill_SS). Reset_PB can only clear the alarm once the level is below 85.',
    concept: 'Delay on, latch, and a different reset threshold.',
    hints: ['GRT(Silo_Level,90)TON(Hi_T,2000,0).', 'XIC(Reset_PB)LES(Silo_Level,85)OTU(High_Alarm).', 'XIC(Fill_SS)XIO(High_Alarm)OTE(Fill_Conveyor);'],
    io: [['Fill_SS', 'sw', 'Fill on'], ['Silo_Level', 'num', 'Silo level %'], ['Reset_PB', 'pbNO', 'Reset'], ['Fill_Conveyor', 'motor', 'Fill conveyor'], ['High_Alarm', 'lamp', 'Silo high', { color: 'red' }]],
    tags: [['Hi_T', 'TIMER', 'High delay']],
    solution: 'GRT(Silo_Level,90)TON(Hi_T,2000,0);\nXIC(Hi_T.DN)OTL(High_Alarm);\nXIC(Reset_PB)LES(Silo_Level,85)OTU(High_Alarm);\nXIC(Fill_SS)XIO(High_Alarm)OTE(Fill_Conveyor);',
    tests: [['Filling', 'on Fill_SS;set Silo_Level=50;wait 100;expect Fill_Conveyor=1'], ['Spike ignored', 'on Fill_SS;set Silo_Level=95;wait 1000;set Silo_Level=80;wait 2000;expect High_Alarm=0'], ['Alarm', 'on Fill_SS;set Silo_Level=95;wait 2300;expect High_Alarm=1;expect Fill_Conveyor=0'], ['Reset band', 'on Fill_SS;set Silo_Level=95;wait 2300;set Silo_Level=88;tap Reset_PB;wait 100;expect High_Alarm=1;set Silo_Level=80;tap Reset_PB;wait 100;expect High_Alarm=0']] });

  A({ title: 'Level 6 project: grain bin monitor', diff: 8,
    brief: 'Bin_Level (0-100) and Bin_Temp (°C). Aeration_Fan runs (Auto_SS on) when Bin_Temp > 25 and stops when <= 20. Level lamps: Low_Lamp < 15, Full_Lamp >= 95. Hot_Alarm latches if Bin_Temp > 40 for 5 s; Ack_PB clears it once temp <= 35. Unload_Auger runs while Unload_SS is on and level > 5.',
    concept: 'A full monitoring program built from compares, timers and latches.',
    hints: ['Fan: XIC(Auto_SS)[GRT(Bin_Temp,25),XIC(Aeration_Fan)]GRT(Bin_Temp,20)OTE(Aeration_Fan).', 'Hot: GRT(Bin_Temp,40)TON(Hot_T,5000,0); XIC(Hot_T.DN)OTL(Hot_Alarm).', 'XIC(Unload_SS)GRT(Bin_Level,5)OTE(Unload_Auger);'],
    io: [['Auto_SS', 'sw', 'Aeration auto'], ['Unload_SS', 'sw', 'Unload'], ['Ack_PB', 'pbNO', 'Acknowledge'], ['Bin_Level', 'num', 'Bin level %', { init: 50 }], ['Bin_Temp', 'num', 'Grain temp °C', { init: 18 }], ['Aeration_Fan', 'motor', 'Aeration fan'], ['Unload_Auger', 'motor', 'Unload auger'], ['Low_Lamp', 'lamp', 'Low', { color: 'amber' }], ['Full_Lamp', 'lamp', 'Full', { color: 'blue' }], ['Hot_Alarm', 'lamp', 'Hot grain', { color: 'red' }]],
    tags: [['Hot_T', 'TIMER', 'Hot delay']],
    solution: 'XIC(Auto_SS)[GRT(Bin_Temp,25),XIC(Aeration_Fan)]GRT(Bin_Temp,20)OTE(Aeration_Fan);\nLES(Bin_Level,15)OTE(Low_Lamp);\nGEQ(Bin_Level,95)OTE(Full_Lamp);\nGRT(Bin_Temp,40)TON(Hot_T,5000,0);\nXIC(Hot_T.DN)OTL(Hot_Alarm);\nXIC(Ack_PB)LEQ(Bin_Temp,35)OTU(Hot_Alarm);\nXIC(Unload_SS)GRT(Bin_Level,5)OTE(Unload_Auger);',
    tests: [['Fan hysteresis', 'on Auto_SS;set Bin_Temp=26;wait 100;expect Aeration_Fan=1;set Bin_Temp=22;wait 100;expect Aeration_Fan=1;set Bin_Temp=20;wait 100;expect Aeration_Fan=0'], ['Levels', 'set Bin_Level=10;wait 100;expect Low_Lamp=1;set Bin_Level=96;wait 100;expect Full_Lamp=1;expect Low_Lamp=0'], ['Hot alarm', 'set Bin_Temp=45;wait 5300;expect Hot_Alarm=1;tap Ack_PB;wait 100;expect Hot_Alarm=1;set Bin_Temp=30;tap Ack_PB;wait 100;expect Hot_Alarm=0'], ['Unload stops when empty', 'on Unload_SS;wait 100;expect Unload_Auger=1;set Bin_Level=5;wait 100;expect Unload_Auger=0']] });

  A({ title: 'Window counter check', diff: 5,
    brief: 'After a batch, the Good_Count (HMI value) must be between 10 and 12 inclusive to pass. While Batch_End is on, light Pass_Lamp or Fail_Lamp.',
    concept: 'LIM on a counted value with an enabling condition.',
    hints: ['XIC(Batch_End)LIM(10,Good_Count,12)OTE(Pass_Lamp).', 'Fail = Batch_End AND NOT LIM.', 'Use an internal bit or repeat the LIM with XIO(Pass_Lamp).'],
    io: [['Batch_End', 'sens', 'Batch end'], ['Good_Count', 'num', 'Good parts in batch'], ['Pass_Lamp', 'lamp', 'Pass', { color: 'green' }], ['Fail_Lamp', 'lamp', 'Fail', { color: 'red' }]],
    solution: 'XIC(Batch_End)LIM(10,Good_Count,12)OTE(Pass_Lamp);\nXIC(Batch_End)XIO(Pass_Lamp)OTE(Fail_Lamp);',
    tests: [['Pass', 'set Good_Count=11;on Batch_End;wait 100;expect Pass_Lamp=1;expect Fail_Lamp=0'], ['Fail', 'set Good_Count=13;on Batch_End;wait 100;expect Fail_Lamp=1'], ['Idle', 'set Good_Count=13;wait 100;expect Fail_Lamp=0']] });

  A({ title: 'Speed match', diff: 7,
    brief: 'Two conveyors must run at matching speeds. Synced lamp lights when Speed_B is between Speed_A_Lo and Speed_A_Hi (both HMI values for a ±tolerance band). If not synced for 2 s while Line_On, latch Sync_Fault; Reset_PB clears when synced.',
    concept: 'Combine a tag-limit LIM, a TON filter and a conditional reset.',
    hints: ['LIM(Speed_A_Lo,Speed_B,Speed_A_Hi)OTE(Synced).', 'XIC(Line_On)XIO(Synced)TON(Sync_T,2000,0).', 'XIC(Reset_PB)XIC(Synced)OTU(Sync_Fault);'],
    io: [['Line_On', 'sw', 'Line on'], ['Reset_PB', 'pbNO', 'Reset'], ['Speed_B', 'num', 'Conveyor B speed', { init: 100 }], ['Speed_A_Lo', 'num', 'A speed - tol', { init: 95 }], ['Speed_A_Hi', 'num', 'A speed + tol', { init: 105 }], ['Synced', 'lamp', 'Synced', { color: 'green' }], ['Sync_Fault', 'lamp', 'Sync fault', { color: 'red' }]],
    tags: [['Sync_T', 'TIMER', 'Sync delay']],
    solution: 'LIM(Speed_A_Lo,Speed_B,Speed_A_Hi)OTE(Synced);\nXIC(Line_On)XIO(Synced)TON(Sync_T,2000,0);\nXIC(Sync_T.DN)OTL(Sync_Fault);\nXIC(Reset_PB)XIC(Synced)OTU(Sync_Fault);',
    tests: [['Synced', 'wait 100;expect Synced=1'], ['Fault', 'on Line_On;set Speed_B=120;wait 2300;expect Sync_Fault=1'], ['Reset', 'on Line_On;set Speed_B=120;wait 2300;set Speed_B=100;tap Reset_PB;wait 100;expect Sync_Fault=0']] });

  // ======================= LEVEL 7 =======================
  X.level(7, 'Math & Move', 'MOV, CLR, ADD, SUB, MUL, DIV, MOD, NEG, ABS, CPT; DINT vs REAL.');

  A({ title: 'MOV a recipe value', diff: 4,
    brief: 'When Recipe_A_PB is pressed, move 250 into Fill_Setpoint (shown on the HMI).',
    concept: 'MOV copies Source to Dest while its rung is true. The value stays in Dest afterwards.',
    hints: ['XIC(Recipe_A_PB)MOV(250,Fill_Setpoint).', 'Fill_Setpoint is a DINT display.', 'XIC(Recipe_A_PB)MOV(250,Fill_Setpoint);'],
    io: [['Recipe_A_PB', 'pbNO', 'Recipe A'], ['Fill_Setpoint', 'disp', 'Fill setpoint']],
    solution: 'XIC(Recipe_A_PB)MOV(250,Fill_Setpoint);',
    tests: [['Zero at start', 'wait 100;expect Fill_Setpoint=0'], ['Loaded and kept', 'tap Recipe_A_PB;wait 500;expect Fill_Setpoint=250']] });

  A({ title: 'Three recipes', diff: 4,
    brief: 'Recipe_1_PB, Recipe_2_PB, Recipe_3_PB move 100, 200, 300 into Batch_Size. Also move the recipe number (1, 2, 3) into Recipe_Active.',
    concept: 'Branch several MOVs from one condition.',
    hints: ['XIC(Recipe_1_PB)[MOV(100,Batch_Size),MOV(1,Recipe_Active)].', 'Same for 2 and 3.', 'Three rungs.'],
    io: [['Recipe_1_PB', 'pbNO', 'Recipe 1'], ['Recipe_2_PB', 'pbNO', 'Recipe 2'], ['Recipe_3_PB', 'pbNO', 'Recipe 3'], ['Batch_Size', 'disp', 'Batch size'], ['Recipe_Active', 'disp', 'Active recipe']],
    solution: 'XIC(Recipe_1_PB)[MOV(100,Batch_Size),MOV(1,Recipe_Active)];\nXIC(Recipe_2_PB)[MOV(200,Batch_Size),MOV(2,Recipe_Active)];\nXIC(Recipe_3_PB)[MOV(300,Batch_Size),MOV(3,Recipe_Active)];',
    tests: [['Recipe 2', 'tap Recipe_2_PB;wait 100;expect Batch_Size=200;expect Recipe_Active=2'], ['Recipe 3 then 1', 'tap Recipe_3_PB;tap Recipe_1_PB;wait 100;expect Batch_Size=100;expect Recipe_Active=1']] });

  A({ title: 'ADD: totalizer with one-shot', diff: 5,
    brief: 'Each Part_PE pulse adds 1 to Total_Parts. The ADD must execute only ONCE per part.',
    concept: 'Math instructions execute EVERY scan their rung is true, so use ONS for event-based math.',
    hints: ['XIC(Part_PE)ONS(Part_OS)ADD(Total_Parts,1,Total_Parts).', 'Without the ONS the total races up every scan.', 'XIC(Part_PE)ONS(Part_OS)ADD(Total_Parts,1,Total_Parts);'],
    io: [['Part_PE', 'sens', 'Part eye'], ['Total_Parts', 'disp', 'Total parts']],
    tags: [['Part_OS', 'BOOL', 'ONS storage']],
    solution: 'XIC(Part_PE)ONS(Part_OS)ADD(Total_Parts,1,Total_Parts);',
    tests: [['Long pulse = 1', 'on Part_PE;wait 1000;expect Total_Parts=1'], ['Seven parts', 'pulse Part_PE 7;wait 100;expect Total_Parts=7']] });

  A({ title: 'Add bag weights', diff: 5,
    brief: 'Each Bag_Dropped pulse adds Bag_Weight (HMI, kg) to Total_Weight. Clear_PB clears the total (CLR).',
    concept: 'ADD with a variable source. CLR sets a value to 0.',
    hints: ['XIC(Bag_Dropped)ONS(Bag_OS)ADD(Total_Weight,Bag_Weight,Total_Weight).', 'XIC(Clear_PB)CLR(Total_Weight).', 'Two rungs.'],
    io: [['Bag_Dropped', 'sens', 'Bag dropped'], ['Clear_PB', 'pbNO', 'Clear'], ['Bag_Weight', 'num', 'Bag weight kg', { init: 25 }], ['Total_Weight', 'disp', 'Total kg']],
    tags: [['Bag_OS', 'BOOL', 'ONS storage']],
    solution: 'XIC(Bag_Dropped)ONS(Bag_OS)ADD(Total_Weight,Bag_Weight,Total_Weight);\nXIC(Clear_PB)CLR(Total_Weight);',
    tests: [['Three bags', 'pulse Bag_Dropped 3;wait 100;expect Total_Weight=75'], ['Weight change', 'pulse Bag_Dropped 2;set Bag_Weight=10;pulse Bag_Dropped 1;wait 100;expect Total_Weight=60'], ['Clear', 'pulse Bag_Dropped 2;tap Clear_PB;wait 100;expect Total_Weight=0']] });

  A({ title: 'SUB: parts remaining', diff: 5,
    brief: 'Order_Qty (HMI) parts are needed. Count Part_PE in Made (counter, preset 9999). Continuously compute Remaining = Order_Qty - Made.ACC. Order_Done lamp when Remaining <= 0.',
    concept: 'SUB(A,B,Dest) = A - B. With no conditions in front it runs every scan.',
    hints: ['SUB(Order_Qty,Made.ACC,Remaining).', 'LEQ(Remaining,0)OTE(Order_Done).', 'XIC(Part_PE)CTU(Made,9999,0); SUB(Order_Qty,Made.ACC,Remaining); LEQ(Remaining,0)OTE(Order_Done);'],
    io: [['Part_PE', 'sens', 'Part eye'], ['Order_Qty', 'num', 'Order quantity', { init: 6 }], ['Remaining', 'disp', 'Remaining'], ['Order_Done', 'lamp', 'Order done', { color: 'green' }]],
    tags: [['Made', 'COUNTER', 'Parts made']],
    solution: 'XIC(Part_PE)CTU(Made,9999,0);\nSUB(Order_Qty,Made.ACC,Remaining);\nLEQ(Remaining,0)OTE(Order_Done);',
    tests: [['At start', 'wait 100;expect Remaining=6'], ['After 4', 'pulse Part_PE 4;wait 100;expect Remaining=2;expect Order_Done=0'], ['Done', 'pulse Part_PE 6;wait 100;expect Order_Done=1']] });

  A({ title: 'Timer preset from the HMI', diff: 6,
    brief: 'The operator enters Cook_Seconds. Compute Cook_T.PRE = Cook_Seconds × 1000 every scan. Cook_SS runs the Cook_Heater until Cook_T is done, then Cook_Done lights.',
    concept: 'A timer preset is just a DINT member: you can write .PRE with math.',
    hints: ['MUL(Cook_Seconds,1000,Cook_T.PRE).', 'XIC(Cook_SS)TON(Cook_T,0,0) - the preset in the instruction gets overwritten.', 'XIC(Cook_SS)XIO(Cook_T.DN)OTE(Cook_Heater); XIC(Cook_T.DN)OTE(Cook_Done);'],
    io: [['Cook_SS', 'sw', 'Cook'], ['Cook_Seconds', 'num', 'Cook time s', { init: 4 }], ['Cook_Heater', 'valve', 'Heater'], ['Cook_Done', 'lamp', 'Done', { color: 'green' }]],
    tags: [['Cook_T', 'TIMER', 'Cook timer']],
    solution: 'MUL(Cook_Seconds,1000,Cook_T.PRE);\nXIC(Cook_SS)TON(Cook_T,0,0);\nXIC(Cook_SS)XIO(Cook_T.DN)OTE(Cook_Heater);\nXIC(Cook_T.DN)OTE(Cook_Done);',
    tests: [['Cooking', 'on Cook_SS;wait 3000;expect Cook_Heater=1;expect Cook_Done=0'], ['Done at 4 s', 'on Cook_SS;wait 4300;expect Cook_Heater=0;expect Cook_Done=1'], ['2 s recipe', 'set Cook_Seconds=2;on Cook_SS;wait 2300;expect Cook_Done=1']] });

  A({ title: 'Average of three sensors (DIV)', diff: 5,
    brief: 'Compute Avg_Temp (REAL) = (Temp_1 + Temp_2 + Temp_3) / 3 every scan using ADD and DIV with an internal REAL Sum.',
    concept: 'Chain math instructions in one rung. A REAL destination keeps the decimals.',
    hints: ['ADD(Temp_1,Temp_2,Sum)ADD(Sum,Temp_3,Sum)DIV(Sum,3,Avg_Temp).', 'Sum is REAL.', 'All in one rung, no conditions.'],
    io: [['Temp_1', 'num', 'Temp 1'], ['Temp_2', 'num', 'Temp 2'], ['Temp_3', 'num', 'Temp 3'], ['Avg_Temp', 'disp', 'Average', { real: true }]],
    tags: [['Sum', 'REAL', 'Sum']],
    solution: 'ADD(Temp_1,Temp_2,Sum)ADD(Sum,Temp_3,Sum)DIV(Sum,3,Avg_Temp);',
    tests: [['Even', 'set Temp_1=20;set Temp_2=30;set Temp_3=40;wait 100;expect Avg_Temp~30'], ['Fraction', 'set Temp_1=20;set Temp_2=21;set Temp_3=21;wait 100;expect Avg_Temp~20.667']] });

  A({ title: 'CPT: °F to °C', diff: 5,
    brief: 'Convert Temp_F (HMI) to Temp_C (REAL) with CPT: Temp_C = (Temp_F - 32) * 5 / 9.',
    concept: 'CPT evaluates a whole expression with + - * / MOD and parentheses.',
    hints: ['CPT(Temp_C,(Temp_F-32)*5/9).', 'Temp_C is a REAL display.', 'CPT(Temp_C,(Temp_F-32)*5/9);'],
    io: [['Temp_F', 'num', 'Temp °F', { init: 32 }], ['Temp_C', 'disp', 'Temp °C', { real: true }]],
    solution: 'CPT(Temp_C,(Temp_F-32)*5/9);',
    tests: [['Freezing', 'wait 100;expect Temp_C~0'], ['Boiling', 'set Temp_F=212;wait 100;expect Temp_C~100'], ['Body', 'set Temp_F=98;wait 100;expect Temp_C~36.667']] });

  A({ title: 'CPT: tank volume', diff: 5,
    brief: 'A rectangular tank: Volume_L = Length_cm × Width_cm × Level_cm / 1000 (litres, REAL).',
    concept: 'Engineering calculations with CPT.',
    hints: ['CPT(Volume_L,Length_cm*Width_cm*Level_cm/1000).', 'No condition needed.', 'CPT(Volume_L,Length_cm*Width_cm*Level_cm/1000);'],
    io: [['Length_cm', 'num', 'Length cm', { init: 200 }], ['Width_cm', 'num', 'Width cm', { init: 100 }], ['Level_cm', 'num', 'Level cm'], ['Volume_L', 'disp', 'Volume L', { real: true }]],
    solution: 'CPT(Volume_L,Length_cm*Width_cm*Level_cm/1000);',
    tests: [['Empty', 'wait 100;expect Volume_L~0'], ['50 cm', 'set Level_cm=50;wait 100;expect Volume_L~1000'], ['Odd size', 'set Length_cm=150;set Width_cm=75;set Level_cm=33;wait 100;expect Volume_L~371.25']] });

  A({ title: 'DINT vs REAL division', diff: 5,
    brief: 'Compute Ratio_Int (DINT) and Ratio_Real (REAL) both as Num_A / Num_B with DIV. Notice that DINT ÷ DINT into a DINT destination drops the remainder.',
    concept: 'Data types matter: integers have no decimals. Logix DIV with all-integer operands truncates.',
    hints: ['DIV(Num_A,Num_B,Ratio_Int).', 'DIV(Num_A,Num_B,Ratio_Real).', 'Try 7 / 2.'],
    io: [['Num_A', 'num', 'A', { init: 7 }], ['Num_B', 'num', 'B', { init: 2 }], ['Ratio_Int', 'disp', 'A/B DINT'], ['Ratio_Real', 'disp', 'A/B REAL', { real: true }]],
    solution: 'DIV(Num_A,Num_B,Ratio_Int);\nDIV(Num_A,Num_B,Ratio_Real);',
    tests: [['7/2', 'wait 100;expect Ratio_Int=3;expect Ratio_Real~3.5'], ['10/4', 'set Num_A=10;set Num_B=4;wait 100;expect Ratio_Int=2;expect Ratio_Real~2.5']] });

  A({ title: 'MOD: every 4th part', diff: 6,
    brief: 'Count Part_PE in Part_Count (preset 9999). Compute Remainder = Part_Count.ACC MOD 4. Open Sample_Gate when the remainder is 0 and at least one part has been counted.',
    concept: 'MOD gives the remainder of a division: great for "every Nth".',
    hints: ['MOD(Part_Count.ACC,4,Remainder).', 'EQU(Remainder,0)GRT(Part_Count.ACC,0)OTE(Sample_Gate).', 'Three rungs.'],
    io: [['Part_PE', 'sens', 'Part eye'], ['Remainder', 'disp', 'Remainder'], ['Sample_Gate', 'valve', 'Sample gate']],
    tags: [['Part_Count', 'COUNTER', 'Parts']],
    solution: 'XIC(Part_PE)CTU(Part_Count,9999,0);\nMOD(Part_Count.ACC,4,Remainder);\nEQU(Remainder,0)GRT(Part_Count.ACC,0)OTE(Sample_Gate);',
    tests: [['No parts', 'wait 100;expect Sample_Gate=0'], ['3 parts', 'pulse Part_PE 3;wait 100;expect Sample_Gate=0;expect Remainder=3'], ['4 parts', 'pulse Part_PE 4;wait 100;expect Sample_Gate=1'], ['8 parts', 'pulse Part_PE 8;wait 100;expect Sample_Gate=1']] });

  A({ title: 'ABS: deviation magnitude', diff: 5,
    brief: 'Compute Deviation = PV - SP, then Abs_Dev = |Deviation|. Light Dev_Alarm when Abs_Dev > 5.',
    concept: 'ABS removes the sign so one compare covers both directions.',
    hints: ['SUB(PV,SP,Deviation)ABS(Deviation,Abs_Dev).', 'GRT(Abs_Dev,5)OTE(Dev_Alarm).', 'NEG would flip the sign instead.'],
    io: [['PV', 'num', 'Process value', { init: 50 }], ['SP', 'num', 'Setpoint', { init: 50 }], ['Abs_Dev', 'disp', '|Deviation|'], ['Dev_Alarm', 'lamp', 'Deviation alarm', { color: 'red' }]],
    tags: [['Deviation', 'DINT', 'PV - SP']],
    solution: 'SUB(PV,SP,Deviation)ABS(Deviation,Abs_Dev);\nGRT(Abs_Dev,5)OTE(Dev_Alarm);',
    tests: [['High', 'set PV=57;wait 100;expect Abs_Dev=7;expect Dev_Alarm=1'], ['Low', 'set PV=42;wait 100;expect Abs_Dev=8;expect Dev_Alarm=1'], ['OK', 'set PV=53;wait 100;expect Dev_Alarm=0']] });

  A({ title: 'NEG: flip direction', diff: 4,
    brief: 'Speed_Cmd is a positive speed. When Reverse_SS is on, Drive_Speed = -Speed_Cmd; otherwise Drive_Speed = Speed_Cmd.',
    concept: 'NEG(Source, Dest) writes the negative of Source.',
    hints: ['XIO(Reverse_SS)MOV(Speed_Cmd,Drive_Speed).', 'XIC(Reverse_SS)NEG(Speed_Cmd,Drive_Speed).', 'Two rungs.'],
    io: [['Reverse_SS', 'sw', 'Reverse'], ['Speed_Cmd', 'num', 'Speed command', { init: 1200 }], ['Drive_Speed', 'disp', 'Drive speed']],
    solution: 'XIO(Reverse_SS)MOV(Speed_Cmd,Drive_Speed);\nXIC(Reverse_SS)NEG(Speed_Cmd,Drive_Speed);',
    tests: [['Forward', 'wait 100;expect Drive_Speed=1200'], ['Reverse', 'on Reverse_SS;wait 100;expect Drive_Speed=-1200']] });

  A({ title: 'Measure RPM', diff: 7,
    brief: 'Count Shaft_Prox pulses in Pulse_Count (preset 9999). Every 1 s (self-resetting Sample_T), compute RPM = Pulse_Count.ACC × 60, then reset the counter. One pulse per revolution.',
    concept: 'Measure frequency by counting pulses in a fixed time window.',
    hints: ['XIO(Sample_T.DN)TON(Sample_T,1000,0).', 'XIC(Sample_T.DN)MUL(Pulse_Count.ACC,60,RPM) then RES(Pulse_Count) after it.', 'XIC(Sample_T.DN)[MUL(Pulse_Count.ACC,60,RPM),RES(Pulse_Count)] works too: legs run top to bottom.'],
    io: [['Shaft_Prox', 'sens', 'Shaft prox'], ['RPM', 'disp', 'Shaft RPM']],
    tags: [['Sample_T', 'TIMER', '1 s sample'], ['Pulse_Count', 'COUNTER', 'Pulses']],
    solution: 'XIO(Sample_T.DN)TON(Sample_T,1000,0);\nXIC(Shaft_Prox)CTU(Pulse_Count,9999,0);\nXIC(Sample_T.DN)[MUL(Pulse_Count.ACC,60,RPM),RES(Pulse_Count)];',
    tests: [['8 pulses in a second', 'wait 50;pulse Shaft_Prox 8;wait 100;expect RPM=480'], ['Stopped shaft', 'wait 2500;expect RPM=0']] });

  A({ title: 'Flow totalizer', diff: 6,
    brief: 'While Pump_Running is on, add Flow_Rate (litres per second, HMI) to Total_Litres once every second.',
    concept: 'Integrate a rate over time with a 1 s pulse.',
    hints: ['XIC(Pump_Running)XIO(Tick.DN)TON(Tick,1000,0).', 'XIC(Tick.DN)ADD(Total_Litres,Flow_Rate,Total_Litres).', 'The DN bit is true for exactly one scan per second.'],
    io: [['Pump_Running', 'sens', 'Pump running'], ['Flow_Rate', 'num', 'Flow L/s', { init: 5 }], ['Total_Litres', 'disp', 'Total L']],
    tags: [['Tick', 'TIMER', '1 s tick']],
    solution: 'XIC(Pump_Running)XIO(Tick.DN)TON(Tick,1000,0);\nXIC(Tick.DN)ADD(Total_Litres,Flow_Rate,Total_Litres);',
    tests: [['4 seconds', 'on Pump_Running;wait 4100;expect Total_Litres=20'], ['Stopped', 'wait 4100;expect Total_Litres=0'], ['Rate change', 'on Pump_Running;wait 2100;set Flow_Rate=10;wait 2000;expect Total_Litres=30']] });

  A({ title: 'Percent full', diff: 5,
    brief: 'Level_Counts is a raw value 0..Max_Counts. Compute Percent_Full (REAL) = Level_Counts × 100 / Max_Counts with CPT.',
    concept: 'Order of operations matters with integers: multiply before dividing (or use a REAL destination).',
    hints: ['CPT(Percent_Full,Level_Counts*100/Max_Counts).', 'Max_Counts defaults to 4000.', 'CPT(Percent_Full,Level_Counts*100/Max_Counts);'],
    io: [['Level_Counts', 'num', 'Raw level'], ['Max_Counts', 'num', 'Full scale', { init: 4000 }], ['Percent_Full', 'disp', '% full', { real: true }]],
    solution: 'CPT(Percent_Full,Level_Counts*100/Max_Counts);',
    tests: [['Half', 'set Level_Counts=2000;wait 100;expect Percent_Full~50'], ['Odd', 'set Level_Counts=1234;wait 100;expect Percent_Full~30.85']] });

  A({ title: 'Setpoint up/down with clamps', diff: 7,
    brief: 'Up_PB adds 5 to Temp_SP, Down_PB subtracts 5, once per press. Keep Temp_SP within 0..100: if it goes above 100, MOV 100; below 0, MOV 0. Temp_SP starts at 50 (MOV on first scan is not needed: initial value is 50).',
    concept: 'Event math + clamping with compares.',
    hints: ['XIC(Up_PB)ONS(Up_OS)ADD(Temp_SP,5,Temp_SP).', 'GRT(Temp_SP,100)MOV(100,Temp_SP); LES(Temp_SP,0)MOV(0,Temp_SP);', 'Same pattern for down with SUB.'],
    io: [['Up_PB', 'pbNO', 'Up'], ['Down_PB', 'pbNO', 'Down'], ['Temp_SP', 'num', 'Temp setpoint', { init: 50 }]],
    tags: [['Up_OS', 'BOOL', 'Up storage'], ['Down_OS', 'BOOL', 'Down storage']],
    solution: 'XIC(Up_PB)ONS(Up_OS)ADD(Temp_SP,5,Temp_SP);\nXIC(Down_PB)ONS(Down_OS)SUB(Temp_SP,5,Temp_SP);\nGRT(Temp_SP,100)MOV(100,Temp_SP);\nLES(Temp_SP,0)MOV(0,Temp_SP);',
    tests: [['Up 3', 'pulse Up_PB 3;wait 100;expect Temp_SP=65'], ['Clamp high', 'pulse Up_PB 15;wait 100;expect Temp_SP=100'], ['Clamp low', 'pulse Down_PB 15;wait 100;expect Temp_SP=0'], ['HMI entry clamped', 'set Temp_SP=130;wait 100;expect Temp_SP=100']] });

  A({ title: 'Swap two values', diff: 5,
    brief: 'Swap_PB exchanges the values of Value_A and Value_B (both HMI) once per press. Use a temporary DINT Temp.',
    concept: 'A classic three-move swap. Order inside the rung matters.',
    hints: ['XIC(Swap_PB)ONS(Swap_OS)MOV(Value_A,Temp)MOV(Value_B,Value_A)MOV(Temp,Value_B).', 'Instructions in series execute left to right.', 'One rung.'],
    io: [['Swap_PB', 'pbNO', 'Swap'], ['Value_A', 'num', 'Value A', { init: 11 }], ['Value_B', 'num', 'Value B', { init: 22 }]],
    tags: [['Swap_OS', 'BOOL', 'Storage'], ['Temp', 'DINT', 'Temporary']],
    solution: 'XIC(Swap_PB)ONS(Swap_OS)MOV(Value_A,Temp)MOV(Value_B,Value_A)MOV(Temp,Value_B);',
    tests: [['Swap once', 'tap Swap_PB;wait 100;expect Value_A=22;expect Value_B=11'], ['Swap twice', 'pulse Swap_PB 2;wait 100;expect Value_A=11;expect Value_B=22'], ['Held = once', 'press Swap_PB;wait 1000;expect Value_A=22']] });

  A({ title: 'Peak and valley hold', diff: 6,
    brief: 'Track the highest (Peak) and lowest (Valley) values of Pressure since the last Reset_PB. On reset, set both to the current Pressure.',
    concept: 'Conditional MOV stores extremes.',
    hints: ['GRT(Pressure,Peak)MOV(Pressure,Peak).', 'LES(Pressure,Valley)MOV(Pressure,Valley).', 'XIC(Reset_PB)[MOV(Pressure,Peak),MOV(Pressure,Valley)];'],
    io: [['Reset_PB', 'pbNO', 'Reset'], ['Pressure', 'num', 'Pressure', { init: 50 }], ['Peak', 'disp', 'Peak'], ['Valley', 'disp', 'Valley']],
    solution: 'GRT(Pressure,Peak)MOV(Pressure,Peak);\nLES(Pressure,Valley)MOV(Pressure,Valley);\nXIC(Reset_PB)[MOV(Pressure,Peak),MOV(Pressure,Valley)];',
    tests: [['Peak', 'tap Reset_PB;set Pressure=80;wait 100;set Pressure=60;wait 100;expect Peak=80'], ['Valley', 'tap Reset_PB;set Pressure=30;wait 100;set Pressure=60;wait 100;expect Valley=30'], ['Reset', 'tap Reset_PB;set Pressure=80;wait 100;set Pressure=20;wait 100;set Pressure=55;tap Reset_PB;wait 100;expect Peak=55;expect Valley=55']] });

  A({ title: 'Shift register average', diff: 7,
    brief: 'Each Sample_PB press shifts readings: S3 = S2, S2 = S1, S1 = Reading (in that order). Then Avg3 (REAL) = (S1 + S2 + S3) / 3.',
    concept: 'Shifting data with MOVs. Move the oldest value first or you overwrite data.',
    hints: ['XIC(Sample_PB)ONS(S_OS)MOV(S2,S3)MOV(S1,S2)MOV(Reading,S1).', 'CPT(Avg3,(S1+S2+S3)/3).', 'S1, S2, S3 are DINTs.'],
    io: [['Sample_PB', 'pbNO', 'Take sample'], ['Reading', 'num', 'Reading'], ['Avg3', 'disp', 'Average of last 3', { real: true }]],
    tags: [['S_OS', 'BOOL', 'Storage'], ['S1', 'DINT', 'Newest'], ['S2', 'DINT', 'Middle'], ['S3', 'DINT', 'Oldest']],
    solution: 'XIC(Sample_PB)ONS(S_OS)MOV(S2,S3)MOV(S1,S2)MOV(Reading,S1);\nCPT(Avg3,(S1+S2+S3)/3);',
    tests: [['Three samples', 'set Reading=10;tap Sample_PB;set Reading=20;tap Sample_PB;set Reading=60;tap Sample_PB;wait 100;expect Avg3~30;expect S3=10'], ['Fourth sample', 'set Reading=10;tap Sample_PB;set Reading=20;tap Sample_PB;set Reading=60;tap Sample_PB;set Reading=1;tap Sample_PB;wait 100;expect Avg3~27;expect S3=20']] });

  A({ title: 'Cost calculation', diff: 5,
    brief: 'Compute Batch_Cost (REAL) = Units × Unit_Price + Setup_Fee using CPT. Unit_Price and Setup_Fee are REAL HMI entries.',
    concept: 'Mixed DINT and REAL math in CPT produces a REAL result.',
    hints: ['CPT(Batch_Cost,Units*Unit_Price+Setup_Fee).', 'Multiplication happens before addition.', 'One rung.'],
    io: [['Units', 'num', 'Units', { init: 10 }], ['Unit_Price', 'num', 'Unit price', { real: true, init: 2.5 }], ['Setup_Fee', 'num', 'Setup fee', { real: true, init: 40 }], ['Batch_Cost', 'disp', 'Batch cost', { real: true }]],
    solution: 'CPT(Batch_Cost,Units*Unit_Price+Setup_Fee);',
    tests: [['Default', 'wait 100;expect Batch_Cost~65'], ['Change', 'set Units=7;set Unit_Price=1.2;wait 100;expect Batch_Cost~48.4']] });

  A({ title: 'Clear registers', diff: 4,
    brief: 'A shift report: each Good_PE pulse adds 1 to Good_Total, each Bad_PE pulse adds 1 to Bad_Total. End_Shift_PB clears BOTH totals.',
    concept: 'CLR resets values. Use ONS on each counting rung.',
    hints: ['Two ADD rungs with ONS.', 'XIC(End_Shift_PB)[CLR(Good_Total),CLR(Bad_Total)].', 'Three rungs.'],
    io: [['Good_PE', 'sens', 'Good part'], ['Bad_PE', 'sens', 'Bad part'], ['End_Shift_PB', 'pbNO', 'End shift'], ['Good_Total', 'disp', 'Good'], ['Bad_Total', 'disp', 'Bad']],
    tags: [['G_OS', 'BOOL', 'Storage'], ['B_OS', 'BOOL', 'Storage']],
    solution: 'XIC(Good_PE)ONS(G_OS)ADD(Good_Total,1,Good_Total);\nXIC(Bad_PE)ONS(B_OS)ADD(Bad_Total,1,Bad_Total);\nXIC(End_Shift_PB)[CLR(Good_Total),CLR(Bad_Total)];',
    tests: [['Counts', 'pulse Good_PE 5;pulse Bad_PE 2;wait 100;expect Good_Total=5;expect Bad_Total=2'], ['Clear', 'pulse Good_PE 5;pulse Bad_PE 2;tap End_Shift_PB;wait 100;expect Good_Total=0;expect Bad_Total=0']] });

  A({ title: 'Yield percentage', diff: 6,
    brief: 'Using Good_Total and Bad_Total (HMI values here), compute Yield_Pct (REAL) = Good / (Good + Bad) × 100. If there are no parts, Yield_Pct = 0 (guard the divide).',
    concept: 'Protect against divide-by-zero with a compare.',
    hints: ['ADD(Good_Total,Bad_Total,All_Parts).', 'GRT(All_Parts,0)CPT(Yield_Pct,Good_Total*100.0/All_Parts).', 'EQU(All_Parts,0)CLR(Yield_Pct).'],
    io: [['Good_Total', 'num', 'Good parts'], ['Bad_Total', 'num', 'Bad parts'], ['Yield_Pct', 'disp', 'Yield %', { real: true }]],
    tags: [['All_Parts', 'DINT', 'Total parts']],
    solution: 'ADD(Good_Total,Bad_Total,All_Parts);\nGRT(All_Parts,0)CPT(Yield_Pct,Good_Total*100.0/All_Parts);\nEQU(All_Parts,0)CLR(Yield_Pct);',
    tests: [['None', 'wait 100;expect Yield_Pct~0'], ['95%', 'set Good_Total=95;set Bad_Total=5;wait 100;expect Yield_Pct~95'], ['Odd', 'set Good_Total=2;set Bad_Total=1;wait 100;expect Yield_Pct~66.667']] });

  A({ title: 'Level 7 project: batch weigher', diff: 8,
    brief: 'Recipe_PB loads Target_kg from Recipe_kg (HMI) and clears Batch_kg. Start_PB seals Feeding (Stop_PB N.C.). While Feeding, every 0.5 s add Feed_Rate (kg per tick) to Batch_kg. Remaining_kg = Target_kg - Batch_kg. When Remaining_kg <= 0, Feeding stops and Batch_Done lights. Feeder output follows Feeding.',
    concept: 'A complete math-driven batch: load, accumulate, compare, finish.',
    hints: ['XIC(Recipe_PB)[MOV(Recipe_kg,Target_kg),CLR(Batch_kg)].', 'Tick: XIC(Feeding)XIO(Feed_T.DN)TON(Feed_T,500,0); XIC(Feed_T.DN)ADD(Batch_kg,Feed_Rate,Batch_kg).', 'Seal: [XIC(Start_PB),XIC(Feeding)]XIC(Stop_PB)GRT(Remaining_kg,0)OTE(Feeding).'],
    io: [['Recipe_PB', 'pbNO', 'Load recipe'], ['Start_PB', 'pbNO', 'Start'], ['Stop_PB', 'pbNC', 'Stop'], ['Recipe_kg', 'num', 'Recipe kg', { init: 20 }], ['Feed_Rate', 'num', 'kg per tick', { init: 2 }], ['Feeder', 'motor', 'Feeder'], ['Batch_kg', 'disp', 'Batch kg'], ['Remaining_kg', 'disp', 'Remaining kg'], ['Batch_Done', 'lamp', 'Batch done', { color: 'green' }]],
    tags: [['Target_kg', 'DINT', 'Target'], ['Feeding', 'BOOL', 'Feeding'], ['Feed_T', 'TIMER', 'Feed tick']],
    solution: 'XIC(Recipe_PB)[MOV(Recipe_kg,Target_kg),CLR(Batch_kg)];\nSUB(Target_kg,Batch_kg,Remaining_kg);\n[XIC(Start_PB),XIC(Feeding)]XIC(Stop_PB)GRT(Remaining_kg,0)OTE(Feeding);\nXIC(Feeding)XIO(Feed_T.DN)TON(Feed_T,500,0);\nXIC(Feed_T.DN)ADD(Batch_kg,Feed_Rate,Batch_kg);\nXIC(Feeding)OTE(Feeder);\nLEQ(Remaining_kg,0)GRT(Target_kg,0)OTE(Batch_Done);',
    tests: [['Load', 'tap Recipe_PB;wait 100;expect Remaining_kg=20'], ['Feeding', 'tap Recipe_PB;tap Start_PB;wait 2100;expect Feeder=1;expect Batch_kg=8'], ['Done', 'tap Recipe_PB;tap Start_PB;wait 5300;expect Feeder=0;expect Batch_Done=1;expect Batch_kg=20'], ['No start without recipe', 'tap Start_PB;wait 500;expect Feeder=0']] });

  // ======================= LEVEL 8 =======================
  X.level(8, 'Words, Bits & Bitwise Logic', 'Addressing bits in DINTs, AND/OR/XOR/NOT masks, packing and unpacking.');

  A({ title: 'Read a bit in a word', diff: 4,
    brief: 'A drive sends Drive_Status (DINT). Bit 0 = ready, bit 3 = fault. Light Ready_Lamp from Drive_Status.0 and Fault_Lamp from Drive_Status.3.',
    concept: 'Any bit of a DINT can be examined as Tag.n (n = 0..31).',
    hints: ['XIC(Drive_Status.0).', 'XIC(Drive_Status.3).', 'XIC(Drive_Status.0)OTE(Ready_Lamp); XIC(Drive_Status.3)OTE(Fault_Lamp);'],
    io: [['Drive_Status', 'num', 'Drive status word'], ['Ready_Lamp', 'lamp', 'Drive ready', { color: 'green' }], ['Fault_Lamp', 'lamp', 'Drive fault', { color: 'red' }]],
    solution: 'XIC(Drive_Status.0)OTE(Ready_Lamp);\nXIC(Drive_Status.3)OTE(Fault_Lamp);',
    tests: [['1 = ready', 'set Drive_Status=1;wait 100;expect Ready_Lamp=1;expect Fault_Lamp=0'], ['8 = fault', 'set Drive_Status=8;wait 100;expect Fault_Lamp=1;expect Ready_Lamp=0'], ['9 = both', 'set Drive_Status=9;wait 100;expect Fault_Lamp=1;expect Ready_Lamp=1']] });

  A({ title: 'Write bits into a word', diff: 4,
    brief: 'Pack four switches into Packed_Word: Sw_0 -> bit 0, Sw_1 -> bit 1, Sw_2 -> bit 2, Sw_3 -> bit 3.',
    concept: 'OTE can write a single bit of a DINT.',
    hints: ['XIC(Sw_0)OTE(Packed_Word.0).', 'Four rungs.', 'With Sw_0 and Sw_2 on, Packed_Word = 5.'],
    io: [['Sw_0', 'sw', 'Switch 0'], ['Sw_1', 'sw', 'Switch 1'], ['Sw_2', 'sw', 'Switch 2'], ['Sw_3', 'sw', 'Switch 3'], ['Packed_Word', 'disp', 'Packed word']],
    solution: 'XIC(Sw_0)OTE(Packed_Word.0);\nXIC(Sw_1)OTE(Packed_Word.1);\nXIC(Sw_2)OTE(Packed_Word.2);\nXIC(Sw_3)OTE(Packed_Word.3);',
    tests: [['5', 'on Sw_0;on Sw_2;wait 100;expect Packed_Word=5'], ['15', 'on Sw_0;on Sw_1;on Sw_2;on Sw_3;wait 100;expect Packed_Word=15'], ['8', 'on Sw_3;wait 100;expect Packed_Word=8']] });

  A({ title: 'Unpack a word to lamps', diff: 4,
    brief: 'Lamp_Pattern (HMI) bits 0..3 drive Lamp_0..Lamp_3.',
    concept: 'The reverse of packing.',
    hints: ['XIC(Lamp_Pattern.0)OTE(Lamp_0).', 'Four rungs.', 'Pattern 10 = lamps 1 and 3.'],
    io: [['Lamp_Pattern', 'num', 'Pattern'], ['Lamp_0', 'lamp', 'Lamp 0', { color: 'green' }], ['Lamp_1', 'lamp', 'Lamp 1', { color: 'green' }], ['Lamp_2', 'lamp', 'Lamp 2', { color: 'green' }], ['Lamp_3', 'lamp', 'Lamp 3', { color: 'green' }]],
    solution: 'XIC(Lamp_Pattern.0)OTE(Lamp_0);\nXIC(Lamp_Pattern.1)OTE(Lamp_1);\nXIC(Lamp_Pattern.2)OTE(Lamp_2);\nXIC(Lamp_Pattern.3)OTE(Lamp_3);',
    tests: [['10', 'set Lamp_Pattern=10;wait 100;expect Lamp_0=0;expect Lamp_1=1;expect Lamp_2=0;expect Lamp_3=1'], ['7', 'set Lamp_Pattern=7;wait 100;expect Lamp_2=1;expect Lamp_3=0']] });

  A({ title: 'AND mask: low nibble', diff: 5,
    brief: 'Raw_Data (HMI) contains several fields. Extract the low 4 bits into Low_Nibble with AND 15.',
    concept: 'AND with a mask keeps only the bits that are 1 in the mask.',
    hints: ['AND(Raw_Data,15,Low_Nibble).', '15 = 2#1111.', 'One rung, no conditions.'],
    io: [['Raw_Data', 'num', 'Raw data'], ['Low_Nibble', 'disp', 'Low nibble']],
    solution: 'AND(Raw_Data,15,Low_Nibble);',
    tests: [['0x5A', 'set Raw_Data=90;wait 100;expect Low_Nibble=10'], ['255', 'set Raw_Data=255;wait 100;expect Low_Nibble=15'], ['16', 'set Raw_Data=16;wait 100;expect Low_Nibble=0']] });

  A({ title: 'OR: force bits on', diff: 5,
    brief: 'Valve_Base is a valve map from the HMI. When Purge_SS is on, Valve_Out = Valve_Base OR 8 (forces valve bit 3 open). Otherwise Valve_Out = Valve_Base.',
    concept: 'OR with a mask sets the mask bits and leaves others alone.',
    hints: ['XIC(Purge_SS)OR(Valve_Base,8,Valve_Out).', 'XIO(Purge_SS)MOV(Valve_Base,Valve_Out).', 'Two rungs.'],
    io: [['Purge_SS', 'sw', 'Purge'], ['Valve_Base', 'num', 'Valve map', { init: 3 }], ['Valve_Out', 'disp', 'Valve outputs']],
    solution: 'XIC(Purge_SS)OR(Valve_Base,8,Valve_Out);\nXIO(Purge_SS)MOV(Valve_Base,Valve_Out);',
    tests: [['Normal', 'wait 100;expect Valve_Out=3'], ['Purge', 'on Purge_SS;wait 100;expect Valve_Out=11'], ['Already on', 'set Valve_Base=12;on Purge_SS;wait 100;expect Valve_Out=12']] });

  A({ title: 'NOT: invert a word', diff: 4,
    brief: 'An input card is wired with inverted logic. Compute Corrected = NOT Raw_In, then keep only bits 0-7 with AND 255 into Corrected_8.',
    concept: 'NOT flips every bit (all 32). Mask after inverting.',
    hints: ['NOT(Raw_In,Corrected).', 'AND(Corrected,255,Corrected_8).', 'Raw 0 -> 255.'],
    io: [['Raw_In', 'num', 'Raw input word'], ['Corrected_8', 'disp', 'Corrected (8 bits)']],
    tags: [['Corrected', 'DINT', 'Inverted word']],
    solution: 'NOT(Raw_In,Corrected)AND(Corrected,255,Corrected_8);',
    tests: [['0', 'wait 100;expect Corrected_8=255'], ['15', 'set Raw_In=15;wait 100;expect Corrected_8=240'], ['255', 'set Raw_In=255;wait 100;expect Corrected_8=0']] });

  A({ title: 'XOR: what changed?', diff: 6,
    brief: 'Compare New_State with Old_State using XOR into Changed_Bits. Light Change_Lamp when Changed_Bits is not 0. Ack_PB copies New_State into Old_State.',
    concept: 'XOR gives 1 in every bit position that differs.',
    hints: ['XOR(New_State,Old_State,Changed_Bits).', 'NEQ(Changed_Bits,0)OTE(Change_Lamp).', 'XIC(Ack_PB)MOV(New_State,Old_State);'],
    io: [['New_State', 'num', 'New state word'], ['Ack_PB', 'pbNO', 'Acknowledge'], ['Changed_Bits', 'disp', 'Changed bits'], ['Change_Lamp', 'lamp', 'State changed', { color: 'amber' }]],
    tags: [['Old_State', 'DINT', 'Last acknowledged state']],
    solution: 'XOR(New_State,Old_State,Changed_Bits);\nNEQ(Changed_Bits,0)OTE(Change_Lamp);\nXIC(Ack_PB)MOV(New_State,Old_State);',
    tests: [['Change', 'set New_State=6;wait 100;expect Changed_Bits=6;expect Change_Lamp=1'], ['Ack', 'set New_State=6;tap Ack_PB;wait 100;expect Change_Lamp=0'], ['Another change', 'set New_State=6;tap Ack_PB;set New_State=4;wait 100;expect Changed_Bits=2']] });

  A({ title: 'Fault word', diff: 5,
    brief: 'Faults latch bits in Fault_Word: Fault_A -> bit 0, Fault_B -> bit 1, Fault_C -> bit 2 (OTL). Any_Fault lamp when Fault_Word <> 0. Reset_PB clears the whole word with CLR.',
    concept: 'One DINT can hold 32 fault flags and be cleared in one instruction.',
    hints: ['XIC(Fault_A)OTL(Fault_Word.0).', 'NEQ(Fault_Word,0)OTE(Any_Fault).', 'XIC(Reset_PB)CLR(Fault_Word);'],
    io: [['Fault_A', 'sens', 'Fault A'], ['Fault_B', 'sens', 'Fault B'], ['Fault_C', 'sens', 'Fault C'], ['Reset_PB', 'pbNO', 'Reset'], ['Fault_Word', 'disp', 'Fault word'], ['Any_Fault', 'lamp', 'Any fault', { color: 'red' }]],
    solution: 'XIC(Fault_A)OTL(Fault_Word.0);\nXIC(Fault_B)OTL(Fault_Word.1);\nXIC(Fault_C)OTL(Fault_Word.2);\nNEQ(Fault_Word,0)OTE(Any_Fault);\nXIC(Reset_PB)CLR(Fault_Word);',
    tests: [['B and C', 'tap Fault_B;tap Fault_C;wait 100;expect Fault_Word=6;expect Any_Fault=1'], ['Reset', 'tap Fault_A;tap Reset_PB;wait 100;expect Fault_Word=0;expect Any_Fault=0']] });

  A({ title: 'Critical fault mask', diff: 6,
    brief: 'Fault_Code is a status word. Bits 1 and 2 (mask 6) are critical. Light Critical_Lamp when (Fault_Code AND 6) <> 0, and Minor_Lamp when Fault_Code has any OTHER bits set (mask with NOT 6 ... or AND with -7).',
    concept: 'Masks select groups of bits. -7 is all ones except bits 1 and 2.',
    hints: ['AND(Fault_Code,6,Critical_Bits); NEQ(Critical_Bits,0)OTE(Critical_Lamp).', 'AND(Fault_Code,-7,Minor_Bits).', 'NEQ(Minor_Bits,0)OTE(Minor_Lamp);'],
    io: [['Fault_Code', 'num', 'Fault code'], ['Critical_Lamp', 'lamp', 'Critical', { color: 'red' }], ['Minor_Lamp', 'lamp', 'Minor', { color: 'amber' }]],
    tags: [['Critical_Bits', 'DINT', 'Critical bits'], ['Minor_Bits', 'DINT', 'Minor bits']],
    solution: 'AND(Fault_Code,6,Critical_Bits);\nNEQ(Critical_Bits,0)OTE(Critical_Lamp);\nAND(Fault_Code,-7,Minor_Bits);\nNEQ(Minor_Bits,0)OTE(Minor_Lamp);',
    tests: [['4', 'set Fault_Code=4;wait 100;expect Critical_Lamp=1;expect Minor_Lamp=0'], ['9', 'set Fault_Code=9;wait 100;expect Critical_Lamp=0;expect Minor_Lamp=1'], ['3', 'set Fault_Code=3;wait 100;expect Critical_Lamp=1;expect Minor_Lamp=1']] });

  A({ title: 'Running light (shift by multiply)', diff: 6,
    brief: 'Pattern starts at 1. Each Shift_PB press multiplies it by 2 (moves the lit bit left). After bit 3 (value 8), the next press goes back to 1. Lamps Lamp_0..Lamp_3 show bits 0..3.',
    concept: 'Multiplying by 2 shifts bits left by one position.',
    hints: ['XIC(Shift_PB)ONS(Sh_OS)MUL(Pattern,2,Pattern).', 'GRT(Pattern,8)MOV(1,Pattern).', 'Four lamp rungs from Pattern.0..3.'],
    io: [['Shift_PB', 'pbNO', 'Shift'], ['Lamp_0', 'lamp', 'Bit 0', { color: 'red' }], ['Lamp_1', 'lamp', 'Bit 1', { color: 'red' }], ['Lamp_2', 'lamp', 'Bit 2', { color: 'red' }], ['Lamp_3', 'lamp', 'Bit 3', { color: 'red' }]],
    tags: [['Pattern', 'DINT', 'Running bit', 1], ['Sh_OS', 'BOOL', 'Storage']],
    solution: 'XIC(Shift_PB)ONS(Sh_OS)MUL(Pattern,2,Pattern);\nGRT(Pattern,8)MOV(1,Pattern);\nXIC(Pattern.0)OTE(Lamp_0);\nXIC(Pattern.1)OTE(Lamp_1);\nXIC(Pattern.2)OTE(Lamp_2);\nXIC(Pattern.3)OTE(Lamp_3);',
    tests: [['Start', 'wait 100;expect Lamp_0=1;expect Lamp_1=0'], ['Two shifts', 'pulse Shift_PB 2;wait 100;expect Lamp_2=1;expect Lamp_0=0'], ['Wrap', 'pulse Shift_PB 4;wait 100;expect Lamp_0=1;expect Lamp_3=0']] });

  A({ title: 'Counter to binary lamps', diff: 5,
    brief: 'Count Count_PB presses in Clicks (preset 15). MOV Clicks.ACC into Display_Word and show bits 0..3 on Bit_0..Bit_3 (a 4-bit binary display). Reset_PB resets.',
    concept: 'Values are just bits: see a count in binary.',
    hints: ['MOV(Clicks.ACC,Display_Word).', 'XIC(Display_Word.0)OTE(Bit_0) ...', 'XIC(Reset_PB)RES(Clicks);'],
    io: [['Count_PB', 'pbNO', 'Count'], ['Reset_PB', 'pbNO', 'Reset'], ['Bit_0', 'lamp', '1s', { color: 'green' }], ['Bit_1', 'lamp', '2s', { color: 'green' }], ['Bit_2', 'lamp', '4s', { color: 'green' }], ['Bit_3', 'lamp', '8s', { color: 'green' }]],
    tags: [['Clicks', 'COUNTER', 'Clicks'], ['Display_Word', 'DINT', 'Display']],
    solution: 'XIC(Count_PB)CTU(Clicks,15,0);\nXIC(Reset_PB)RES(Clicks);\nMOV(Clicks.ACC,Display_Word);\nXIC(Display_Word.0)OTE(Bit_0);\nXIC(Display_Word.1)OTE(Bit_1);\nXIC(Display_Word.2)OTE(Bit_2);\nXIC(Display_Word.3)OTE(Bit_3);',
    tests: [['5', 'pulse Count_PB 5;wait 100;expect Bit_0=1;expect Bit_1=0;expect Bit_2=1;expect Bit_3=0'], ['12', 'pulse Count_PB 12;wait 100;expect Bit_0=0;expect Bit_2=1;expect Bit_3=1']] });

  A({ title: 'Thumbwheel decode', diff: 6,
    brief: 'A 4-switch binary thumbwheel (TW_1, TW_2, TW_4, TW_8 = weights 1, 2, 4, 8). Pack the switches into TW_Value with bit OTEs, then light Nine_Lamp when TW_Value = 9 and Invalid_Lamp when TW_Value > 9.',
    concept: 'Build a number from bits, then compare it.',
    hints: ['XIC(TW_1)OTE(TW_Value.0) ... XIC(TW_8)OTE(TW_Value.3).', 'EQU(TW_Value,9)OTE(Nine_Lamp).', 'GRT(TW_Value,9)OTE(Invalid_Lamp);'],
    io: [['TW_1', 'sw', 'Weight 1'], ['TW_2', 'sw', 'Weight 2'], ['TW_4', 'sw', 'Weight 4'], ['TW_8', 'sw', 'Weight 8'], ['TW_Value', 'disp', 'Thumbwheel value'], ['Nine_Lamp', 'lamp', 'Nine', { color: 'green' }], ['Invalid_Lamp', 'lamp', 'Invalid', { color: 'red' }]],
    solution: 'XIC(TW_1)OTE(TW_Value.0);\nXIC(TW_2)OTE(TW_Value.1);\nXIC(TW_4)OTE(TW_Value.2);\nXIC(TW_8)OTE(TW_Value.3);\nEQU(TW_Value,9)OTE(Nine_Lamp);\nGRT(TW_Value,9)OTE(Invalid_Lamp);',
    tests: [['9', 'on TW_1;on TW_8;wait 100;expect TW_Value=9;expect Nine_Lamp=1'], ['12 invalid', 'on TW_4;on TW_8;wait 100;expect Invalid_Lamp=1'], ['6', 'on TW_2;on TW_4;wait 100;expect TW_Value=6;expect Invalid_Lamp=0']] });

  A({ title: 'Masked compare', diff: 6,
    brief: 'Machine_State bits 0-2 hold a mode code (0-7); higher bits are flags. Light Mode5_Lamp when the mode code is 5, regardless of the flag bits.',
    concept: 'Mask first, then compare.',
    hints: ['AND(Machine_State,7,Mode_Code).', 'EQU(Mode_Code,5)OTE(Mode5_Lamp).', 'Machine_State 13 = 8 + 5.'],
    io: [['Machine_State', 'num', 'Machine state word'], ['Mode5_Lamp', 'lamp', 'Mode 5', { color: 'blue' }]],
    tags: [['Mode_Code', 'DINT', 'Mode code']],
    solution: 'AND(Machine_State,7,Mode_Code);\nEQU(Mode_Code,5)OTE(Mode5_Lamp);',
    tests: [['5', 'set Machine_State=5;wait 100;expect Mode5_Lamp=1'], ['13', 'set Machine_State=13;wait 100;expect Mode5_Lamp=1'], ['12', 'set Machine_State=12;wait 100;expect Mode5_Lamp=0']] });

  A({ title: 'Toggle a bit with XOR', diff: 6,
    brief: 'Each press of Toggle_1_PB flips bit 0 of Out_Word; each press of Toggle_2_PB flips bit 1. Use XOR with 1 and 2. Lamp_A follows Out_Word.0, Lamp_B follows Out_Word.1.',
    concept: 'XOR with a mask toggles exactly those bits.',
    hints: ['XIC(Toggle_1_PB)ONS(T1_OS)XOR(Out_Word,1,Out_Word).', 'XIC(Toggle_2_PB)ONS(T2_OS)XOR(Out_Word,2,Out_Word).', 'Lamps from the bits.'],
    io: [['Toggle_1_PB', 'pbNO', 'Toggle A'], ['Toggle_2_PB', 'pbNO', 'Toggle B'], ['Lamp_A', 'lamp', 'A', { color: 'green' }], ['Lamp_B', 'lamp', 'B', { color: 'green' }]],
    tags: [['Out_Word', 'DINT', 'Output word'], ['T1_OS', 'BOOL', 'Storage'], ['T2_OS', 'BOOL', 'Storage']],
    solution: 'XIC(Toggle_1_PB)ONS(T1_OS)XOR(Out_Word,1,Out_Word);\nXIC(Toggle_2_PB)ONS(T2_OS)XOR(Out_Word,2,Out_Word);\nXIC(Out_Word.0)OTE(Lamp_A);\nXIC(Out_Word.1)OTE(Lamp_B);',
    tests: [['A on', 'tap Toggle_1_PB;wait 100;expect Lamp_A=1;expect Lamp_B=0'], ['A off B on', 'pulse Toggle_1_PB 2;tap Toggle_2_PB;wait 100;expect Lamp_A=0;expect Lamp_B=1'], ['Both', 'tap Toggle_1_PB;tap Toggle_2_PB;wait 100;expect Out_Word=3']] });

  A({ title: 'Alarm word with acknowledge', diff: 7,
    brief: 'Alarms (HMI word) holds active alarm bits. Acked holds acknowledged bits. Unacked = Alarms AND NOT Acked. Horn sounds when Unacked <> 0. Ack_PB copies Alarms into Acked. Also keep Acked from holding bits of alarms that cleared: Acked = Acked AND Alarms every scan.',
    concept: 'Bitwise logic handles 32 alarms with a few instructions.',
    hints: ['NOT(Acked,Not_Acked)AND(Alarms,Not_Acked,Unacked).', 'NEQ(Unacked,0)OTE(Horn).', 'AND(Acked,Alarms,Acked) then XIC(Ack_PB)MOV(Alarms,Acked).'],
    io: [['Alarms', 'num', 'Active alarm bits'], ['Ack_PB', 'pbNO', 'Acknowledge'], ['Unacked', 'disp', 'Unacknowledged'], ['Horn', 'horn', 'Horn']],
    tags: [['Acked', 'DINT', 'Acknowledged bits'], ['Not_Acked', 'DINT', 'NOT Acked']],
    solution: 'AND(Acked,Alarms,Acked);\nXIC(Ack_PB)MOV(Alarms,Acked);\nNOT(Acked,Not_Acked)AND(Alarms,Not_Acked,Unacked);\nNEQ(Unacked,0)OTE(Horn);',
    tests: [['New alarms', 'set Alarms=5;wait 100;expect Unacked=5;expect Horn=1'], ['Acked', 'set Alarms=5;tap Ack_PB;wait 100;expect Horn=0'], ['New one', 'set Alarms=5;tap Ack_PB;set Alarms=7;wait 100;expect Unacked=2;expect Horn=1'], ['Cleared then back', 'set Alarms=1;tap Ack_PB;set Alarms=0;wait 100;set Alarms=1;wait 100;expect Horn=1']] });

  A({ title: 'Valve patterns by recipe', diff: 6,
    brief: 'Recipe (HMI) 1 = valves A and C (pattern 5), 2 = valves B and D (pattern 10), 3 = all (15), anything else = none. MOV the pattern into Valve_Map and drive Valve_A..Valve_D from bits 0..3.',
    concept: 'A word as a lookup result driving several outputs.',
    hints: ['EQU(Recipe,1)MOV(5,Valve_Map) ...', 'Default: a rung LIM-not or NEQ chain that CLRs Valve_Map, placed FIRST.', 'CLR(Valve_Map) unconditionally first, then the EQU/MOV rungs.'],
    io: [['Recipe', 'num', 'Recipe'], ['Valve_A', 'valve', 'Valve A'], ['Valve_B', 'valve', 'Valve B'], ['Valve_C', 'valve', 'Valve C'], ['Valve_D', 'valve', 'Valve D']],
    tags: [['Valve_Map', 'DINT', 'Valve map']],
    solution: 'CLR(Valve_Map);\nEQU(Recipe,1)MOV(5,Valve_Map);\nEQU(Recipe,2)MOV(10,Valve_Map);\nEQU(Recipe,3)MOV(15,Valve_Map);\nXIC(Valve_Map.0)OTE(Valve_A);\nXIC(Valve_Map.1)OTE(Valve_B);\nXIC(Valve_Map.2)OTE(Valve_C);\nXIC(Valve_Map.3)OTE(Valve_D);',
    tests: [['1', 'set Recipe=1;wait 100;expect Valve_A=1;expect Valve_B=0;expect Valve_C=1'], ['2', 'set Recipe=2;wait 100;expect Valve_B=1;expect Valve_D=1;expect Valve_A=0'], ['Back to 0', 'set Recipe=3;wait 100;set Recipe=0;wait 100;expect Valve_A=0;expect Valve_D=0']] });

  A({ title: 'One-hot step register', diff: 6,
    brief: 'Step_Word holds one lit bit: 1 = Fill, 2 = Heat, 4 = Drain. Next_PB advances 1 -> 2 -> 4 -> 1 (multiply by 2, wrap). Outputs Fill_Valve, Heater, Drain_Valve follow bits 0, 1, 2. Step_Word starts at 1.',
    concept: 'Bits in a word can represent sequence steps.',
    hints: ['XIC(Next_PB)ONS(Nx_OS)MUL(Step_Word,2,Step_Word).', 'GRT(Step_Word,4)MOV(1,Step_Word).', 'XIC(Step_Word.1)OTE(Heater);'],
    io: [['Next_PB', 'pbNO', 'Next step'], ['Fill_Valve', 'valve', 'Fill'], ['Heater', 'valve', 'Heater'], ['Drain_Valve', 'valve', 'Drain']],
    tags: [['Step_Word', 'DINT', 'Step register', 1], ['Nx_OS', 'BOOL', 'Storage']],
    solution: 'XIC(Next_PB)ONS(Nx_OS)MUL(Step_Word,2,Step_Word);\nGRT(Step_Word,4)MOV(1,Step_Word);\nXIC(Step_Word.0)OTE(Fill_Valve);\nXIC(Step_Word.1)OTE(Heater);\nXIC(Step_Word.2)OTE(Drain_Valve);',
    tests: [['Fill', 'wait 100;expect Fill_Valve=1'], ['Heat', 'tap Next_PB;wait 100;expect Heater=1;expect Fill_Valve=0'], ['Drain', 'pulse Next_PB 2;wait 100;expect Drain_Valve=1'], ['Back to fill', 'pulse Next_PB 3;wait 100;expect Fill_Valve=1;expect Drain_Valve=0']] });

  A({ title: 'Count the bits set', diff: 7,
    brief: 'Five nest sensors are in Nest_Word bits 0..4 (HMI). Compute Parts_Present = number of bits set in bits 0..4. Light Tray_Full when all 5 are present.',
    concept: 'Add bits one at a time: CLR, then an ADD rung per bit.',
    hints: ['CLR(Parts_Present) first.', 'XIC(Nest_Word.0)ADD(Parts_Present,1,Parts_Present) and so on.', 'EQU(Parts_Present,5)OTE(Tray_Full);'],
    io: [['Nest_Word', 'num', 'Nest sensor word'], ['Parts_Present', 'disp', 'Parts present'], ['Tray_Full', 'lamp', 'Tray full', { color: 'green' }]],
    solution: 'CLR(Parts_Present);\nXIC(Nest_Word.0)ADD(Parts_Present,1,Parts_Present);\nXIC(Nest_Word.1)ADD(Parts_Present,1,Parts_Present);\nXIC(Nest_Word.2)ADD(Parts_Present,1,Parts_Present);\nXIC(Nest_Word.3)ADD(Parts_Present,1,Parts_Present);\nXIC(Nest_Word.4)ADD(Parts_Present,1,Parts_Present);\nEQU(Parts_Present,5)OTE(Tray_Full);',
    tests: [['Three', 'set Nest_Word=21;wait 100;expect Parts_Present=3'], ['Full', 'set Nest_Word=31;wait 100;expect Tray_Full=1'], ['Ignore bit 5', 'set Nest_Word=33;wait 100;expect Parts_Present=1']] });

  A({ title: 'Level 8 project: status packing', diff: 8,
    brief: 'Build Status_Word for a SCADA system: bit 0 = Pump_Run (input), bit 1 = Valve_Open (input), bit 2 = High_Level (input), bit 3 = Alarm (latched by High_Level, cleared by Reset_PB). Bits 8-15 hold a heartbeat counter Beat that increments every 1 s and wraps at 255. Status_Word = Flags OR (Beat * 256).',
    concept: 'Packing several values into one word for communication.',
    hints: ['Flags bits from inputs with OTE; Alarm bit with OTL/OTU.', 'Heartbeat: self-resetting 1 s timer; ADD 1; GRT(Beat,255)CLR(Beat).', 'CPT(Status_Word,Beat*256) then OR(Status_Word,Flags,Status_Word).'],
    io: [['Pump_Run', 'sens', 'Pump running'], ['Valve_Open', 'sens', 'Valve open'], ['High_Level', 'sens', 'High level'], ['Reset_PB', 'pbNO', 'Reset alarm'], ['Status_Word', 'disp', 'Status word']],
    tags: [['Flags', 'DINT', 'Flag bits'], ['Beat', 'DINT', 'Heartbeat'], ['Beat_T', 'TIMER', '1 s']],
    solution: 'XIC(Pump_Run)OTE(Flags.0);\nXIC(Valve_Open)OTE(Flags.1);\nXIC(High_Level)OTE(Flags.2);\nXIC(High_Level)OTL(Flags.3);\nXIC(Reset_PB)XIO(High_Level)OTU(Flags.3);\nXIO(Beat_T.DN)TON(Beat_T,1000,0);\nXIC(Beat_T.DN)ADD(Beat,1,Beat);\nGRT(Beat,255)CLR(Beat);\nCPT(Status_Word,Beat*256)OR(Status_Word,Flags,Status_Word);',
    tests: [['Flags', 'on Pump_Run;on Valve_Open;wait 100;expect Status_Word=3'], ['Alarm latched', 'on High_Level;wait 100;off High_Level;wait 100;expect Status_Word=8'], ['Heartbeat', 'wait 3050;expect Status_Word=768'], ['Reset', 'on High_Level;wait 100;off High_Level;tap Reset_PB;wait 100;expect Status_Word=0']] });

  A({ title: 'Bit-level interlock check', diff: 6,
    brief: 'Permissives are packed in Perm_Word bits 0..3. The machine may start (Start_OK lamp) only when ALL four bits are on: (Perm_Word AND 15) = 15. Show Missing_Perms = 15 AND NOT Perm_Word so the operator sees which bits are missing.',
    concept: 'Testing several bits at once with a mask and EQU.',
    hints: ['AND(Perm_Word,15,Perm_Masked); EQU(Perm_Masked,15)OTE(Start_OK).', 'NOT(Perm_Word,Perm_Inv)AND(Perm_Inv,15,Missing_Perms).', 'Perm_Word 7 -> missing 8.'],
    io: [['Perm_Word', 'num', 'Permissive word'], ['Start_OK', 'lamp', 'OK to start', { color: 'green' }], ['Missing_Perms', 'disp', 'Missing permissives']],
    tags: [['Perm_Masked', 'DINT', 'Masked'], ['Perm_Inv', 'DINT', 'Inverted']],
    solution: 'AND(Perm_Word,15,Perm_Masked);\nEQU(Perm_Masked,15)OTE(Start_OK);\nNOT(Perm_Word,Perm_Inv)AND(Perm_Inv,15,Missing_Perms);',
    tests: [['All', 'set Perm_Word=15;wait 100;expect Start_OK=1;expect Missing_Perms=0'], ['Missing 3', 'set Perm_Word=7;wait 100;expect Start_OK=0;expect Missing_Perms=8'], ['Extra bits ok', 'set Perm_Word=31;wait 100;expect Start_OK=1']] });
})(typeof window !== 'undefined' ? window : globalThis);
