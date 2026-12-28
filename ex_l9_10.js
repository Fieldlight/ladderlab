(function (G) {
  const X = G.LLX, A = X.add.bind(X);
  const tick = (name, ms) => 'XIO(' + name + '.DN)TON(' + name + ',' + ms + ',0);';

  // ======================= LEVEL 9 =======================
  X.level(9, 'Analog I/O & Scaling', 'Raw counts to engineering units with SCP, analog alarms, control and filtering.');

  A({ title: 'Scale a level transmitter (SCP)', diff: 5,
    brief: 'The analog card gives Level_Raw from 0 to 32767 counts for 0-100 % tank level. Scale it into Level_Pct (REAL) with SCP.',
    concept: 'SCP (Scale with Parameters): Output = (Input - InMin) × (ScaledMax - ScaledMin) / (InMax - InMin) + ScaledMin. It does not clamp.',
    hints: ['SCP(Input, Input Min, Input Max, Scaled Min, Scaled Max, Output).', 'SCP(Level_Raw,0,32767,0,100,Level_Pct).', 'No conditions: scale every scan.'],
    io: [['Level_Raw', 'ain', 'Level transmitter raw counts'], ['Level_Pct', 'disp', 'Level %', { real: true }]],
    solution: 'SCP(Level_Raw,0,32767,0,100,Level_Pct);',
    tests: [['Empty', 'wait 100;expect Level_Pct~0'], ['Half', 'set Level_Raw=16384;wait 100;expect Level_Pct~50'], ['Full', 'set Level_Raw=32767;wait 100;expect Level_Pct~100']] });

  A({ title: 'Scale with an offset range', diff: 5,
    brief: 'A temperature transmitter: 0..32767 counts = -50..150 °C. Scale Temp_Raw into Temp_C (REAL).',
    concept: 'Scaled Min can be negative.',
    hints: ['Scaled Min -50, Scaled Max 150.', 'SCP(Temp_Raw,0,32767,-50,150,Temp_C).', 'Mid-scale = 50 °C.'],
    io: [['Temp_Raw', 'ain', 'Temp raw'], ['Temp_C', 'disp', 'Temp °C', { real: true }]],
    solution: 'SCP(Temp_Raw,0,32767,-50,150,Temp_C);',
    tests: [['Zero counts', 'wait 100;expect Temp_C~-50'], ['Mid', 'set Temp_Raw=16384;wait 100;expect Temp_C~50'], ['Quarter', 'set Temp_Raw=8192;wait 100;expect Temp_C~0']] });

  A({ title: '4-20 mA scaling', diff: 6,
    brief: 'This card reports 4 mA as 6553 counts and 20 mA as 32767 counts. A pressure transmitter is 0-250 psi over 4-20 mA. Scale Press_Raw to Pressure_psi (REAL).',
    concept: 'Live-zero signals (4-20 mA) start above zero counts. Use the 4 mA count as Input Min.',
    hints: ['Input Min 6553, Input Max 32767.', 'Scaled 0..250.', 'SCP(Press_Raw,6553,32767,0,250,Pressure_psi);'],
    io: [['Press_Raw', 'ain', 'Pressure raw', { init: 6553 }], ['Pressure_psi', 'disp', 'Pressure psi', { real: true }]],
    solution: 'SCP(Press_Raw,6553,32767,0,250,Pressure_psi);',
    tests: [['4 mA', 'wait 100;expect Pressure_psi~0'], ['12 mA', 'set Press_Raw=19660;wait 100;expect Pressure_psi~125'], ['20 mA', 'set Press_Raw=32767;wait 100;expect Pressure_psi~250']] });

  A({ title: 'Analog output: speed reference', diff: 5,
    brief: 'The operator enters Speed_Pct (0-100). Send a 0-10 V reference to the drive: Speed_Ref_V (REAL analog output) = Speed_Pct scaled 0..100 -> 0..10. Only output while Run_SS is on; otherwise 0.',
    concept: 'SCP works in both directions: engineering units to output signal too.',
    hints: ['XIC(Run_SS)SCP(Speed_Pct,0,100,0,10,Speed_Ref_V).', 'XIO(Run_SS)CLR(Speed_Ref_V).', 'Two rungs.'],
    io: [['Run_SS', 'sw', 'Run'], ['Speed_Pct', 'num', 'Speed %', { init: 50 }], ['Speed_Ref_V', 'aout', 'Drive speed ref (V)']],
    solution: 'XIC(Run_SS)SCP(Speed_Pct,0,100,0,10,Speed_Ref_V);\nXIO(Run_SS)CLR(Speed_Ref_V);',
    tests: [['Stopped', 'wait 100;expect Speed_Ref_V~0'], ['50 %', 'on Run_SS;wait 100;expect Speed_Ref_V~5'], ['80 %', 'on Run_SS;set Speed_Pct=80;wait 100;expect Speed_Ref_V~8']] });

  A({ title: 'Analog high/low alarms', diff: 5,
    brief: 'Scale Flow_Raw (0-32767) into Flow_LPM (0-500). Low_Flow lamp below 50 LPM, High_Flow above 450 LPM.',
    concept: 'Alarm on the SCALED value, not raw counts: it is readable and survives re-ranging.',
    hints: ['SCP first.', 'LES(Flow_LPM,50)OTE(Low_Flow).', 'GRT(Flow_LPM,450)OTE(High_Flow).'],
    io: [['Flow_Raw', 'ain', 'Flow raw', { init: 16384 }], ['Flow_LPM', 'disp', 'Flow L/min', { real: true }], ['Low_Flow', 'lamp', 'Low flow', { color: 'amber' }], ['High_Flow', 'lamp', 'High flow', { color: 'red' }]],
    solution: 'SCP(Flow_Raw,0,32767,0,500,Flow_LPM);\nLES(Flow_LPM,50)OTE(Low_Flow);\nGRT(Flow_LPM,450)OTE(High_Flow);',
    tests: [['Normal', 'wait 100;expect Low_Flow=0;expect High_Flow=0'], ['Low', 'set Flow_Raw=2000;wait 100;expect Low_Flow=1'], ['High', 'set Flow_Raw=31000;wait 100;expect High_Flow=1']] });

  A({ title: 'Broken wire detection', diff: 6,
    brief: 'With 4-20 mA (4 mA = 6553 counts), a reading below 5000 counts means the loop is open (broken wire). Light Sensor_Fault and force Level_Pct to 0 instead of scaling. Otherwise scale 6553..32767 -> 0..100.',
    concept: 'Live-zero lets you tell "zero" from "broken".',
    hints: ['LES(Level_Raw,5000)OTE(Sensor_Fault).', 'XIO(Sensor_Fault)SCP(...); XIC(Sensor_Fault)CLR(Level_Pct).', 'Three rungs.'],
    io: [['Level_Raw', 'ain', 'Level raw', { init: 6553 }], ['Level_Pct', 'disp', 'Level %', { real: true }], ['Sensor_Fault', 'lamp', 'Sensor fault', { color: 'red' }]],
    solution: 'LES(Level_Raw,5000)OTE(Sensor_Fault);\nXIO(Sensor_Fault)SCP(Level_Raw,6553,32767,0,100,Level_Pct);\nXIC(Sensor_Fault)CLR(Level_Pct);',
    tests: [['4 mA', 'wait 100;expect Sensor_Fault=0;expect Level_Pct~0'], ['Mid', 'set Level_Raw=19660;wait 100;expect Level_Pct~50'], ['Broken', 'set Level_Raw=19660;wait 100;set Level_Raw=0;wait 100;expect Sensor_Fault=1;expect Level_Pct~0']] });

  A({ title: 'Analog level control', diff: 6,
    brief: 'Scale Tank_Raw (0-32767) to Tank_Pct (0-100). In Auto (Auto_SS), open Fill_Valve below 40 % and close it above 80 %, with the usual seal-in hysteresis.',
    concept: 'On/off control from an analog signal.',
    hints: ['SCP first.', 'XIC(Auto_SS)[LES(Tank_Pct,40),XIC(Fill_Valve)]LEQ(Tank_Pct,80)OTE(Fill_Valve).', 'Two rungs.'],
    io: [['Auto_SS', 'sw', 'Auto'], ['Tank_Raw', 'ain', 'Tank level raw', { init: 19660 }], ['Tank_Pct', 'disp', 'Tank %', { real: true }], ['Fill_Valve', 'valve', 'Fill valve']],
    solution: 'SCP(Tank_Raw,0,32767,0,100,Tank_Pct);\nXIC(Auto_SS)[LES(Tank_Pct,40),XIC(Fill_Valve)]LEQ(Tank_Pct,80)OTE(Fill_Valve);',
    tests: [['60 %: hold', 'on Auto_SS;wait 100;expect Fill_Valve=0'], ['30 %: fill', 'on Auto_SS;set Tank_Raw=9830;wait 100;expect Fill_Valve=1'], ['70 %: still filling', 'on Auto_SS;set Tank_Raw=9830;wait 100;set Tank_Raw=22937;wait 100;expect Fill_Valve=1'], ['85 %: stop', 'on Auto_SS;set Tank_Raw=9830;wait 100;set Tank_Raw=27852;wait 100;expect Fill_Valve=0']] });

  A({ title: 'Alarm with deadband', diff: 6,
    brief: 'Scale Temp_Raw (0-32767) to Temp (0-200 °C). High_Temp turns on above 150 and stays on until the temperature falls below 140 (automatic reset with a 10° deadband).',
    concept: 'Deadband stops alarms chattering around a limit.',
    hints: ['[GRT(Temp,150),XIC(High_Temp)]GEQ(Temp,140)OTE(High_Temp).', 'Same shape as hysteresis control.', 'Scale first.'],
    io: [['Temp_Raw', 'ain', 'Temp raw'], ['Temp', 'disp', 'Temp °C', { real: true }], ['High_Temp', 'lamp', 'High temp', { color: 'red' }]],
    solution: 'SCP(Temp_Raw,0,32767,0,200,Temp);\n[GRT(Temp,150),XIC(High_Temp)]GEQ(Temp,140)OTE(High_Temp);',
    tests: [['155', 'set Temp_Raw=25395;wait 100;expect High_Temp=1'], ['145 stays', 'set Temp_Raw=25395;wait 100;set Temp_Raw=23757;wait 100;expect High_Temp=1'], ['135 clears', 'set Temp_Raw=25395;wait 100;set Temp_Raw=22118;wait 100;expect High_Temp=0'], ['145 from below', 'set Temp_Raw=23757;wait 100;expect High_Temp=0']] });

  A({ title: 'Clamp a scaled value', diff: 5,
    brief: 'SCP does not clamp. A position sensor reads 1000 counts at 0 % and 31000 counts at 100 %, but it can go below or above that. Scale Pos_Raw to Position (0-100) and then clamp Position into 0..100.',
    concept: 'Clamping with compares + MOV after the math.',
    hints: ['SCP(Pos_Raw,1000,31000,0,100,Position).', 'GRT(Position,100)MOV(100,Position); LES(Position,0)MOV(0,Position).', 'Order: scale, then clamp.'],
    io: [['Pos_Raw', 'ain', 'Position raw'], ['Position', 'disp', 'Position %', { real: true }]],
    solution: 'SCP(Pos_Raw,1000,31000,0,100,Position);\nGRT(Position,100)MOV(100,Position);\nLES(Position,0)MOV(0,Position);',
    tests: [['Under range', 'set Pos_Raw=0;wait 100;expect Position~0'], ['Mid', 'set Pos_Raw=16000;wait 100;expect Position~50'], ['Over range', 'set Pos_Raw=32767;wait 100;expect Position~100']] });

  A({ title: 'Flow totalizer from analog', diff: 7,
    brief: 'Scale Flow_Raw (0-32767) to Flow_LPM (0-600 L/min). Once per second, add Flow_LPM / 60 (litres in that second) to Total_L (REAL).',
    concept: 'Integrating an analog rate: rate × time slice.',
    hints: ['1 s tick: XIO(Sec_T.DN)TON(Sec_T,1000,0).', 'XIC(Sec_T.DN)CPT(Total_L,Total_L+Flow_LPM/60).', 'Total_L is REAL.'],
    io: [['Flow_Raw', 'ain', 'Flow raw'], ['Flow_LPM', 'disp', 'Flow L/min', { real: true }], ['Total_L', 'disp', 'Total litres', { real: true }]],
    tags: [['Sec_T', 'TIMER', '1 s tick']],
    solution: 'SCP(Flow_Raw,0,32767,0,600,Flow_LPM);\n' + tick('Sec_T', 1000) + '\nXIC(Sec_T.DN)CPT(Total_L,Total_L+Flow_LPM/60);',
    tests: [['300 L/min for ~3 s', 'set Flow_Raw=16384;wait 3100;expect Total_L>14.5;expect Total_L<15.5'], ['No flow', 'wait 3100;expect Total_L~0']] });

  A({ title: 'First-order filter', diff: 7,
    brief: 'Smooth a noisy reading: every 100 ms, Filtered = Filtered + (PV - Filtered) × 0.2. PV is an HMI number for testing.',
    concept: 'A lag filter: the output moves a fraction of the way to the input on each update.',
    hints: ['100 ms tick timer.', 'XIC(Filt_T.DN)CPT(Filtered,Filtered+(PV-Filtered)*0.2).', 'Filtered is REAL.'],
    io: [['PV', 'num', 'Raw value'], ['Filtered', 'disp', 'Filtered value', { real: true }]],
    tags: [['Filt_T', 'TIMER', '100 ms tick']],
    solution: tick('Filt_T', 100) + '\nXIC(Filt_T.DN)CPT(Filtered,Filtered+(PV-Filtered)*0.2);',
    tests: [['Rising', 'set PV=100;wait 500;expect Filtered>50;expect Filtered<75'], ['Nearly settled', 'set PV=100;wait 2500;expect Filtered>95;expect Filtered<100.1']] });

  A({ title: 'Rate-of-change alarm', diff: 7,
    brief: 'Every second compare Temperature (HMI) with its value one second ago (Last_Temp): Rise = Temperature - Last_Temp, then store Temperature in Last_Temp. Latch Fast_Rise if Rise > 5 in one second. Reset_PB clears it.',
    concept: 'Sampling and differencing measures rate of change.',
    hints: ['1 s tick.', 'XIC(RoC_T.DN)SUB(Temperature,Last_Temp,Rise)MOV(Temperature,Last_Temp).', 'GRT(Rise,5)OTL(Fast_Rise); XIC(Reset_PB)OTU(Fast_Rise).'],
    io: [['Temperature', 'num', 'Temperature', { init: 20 }], ['Reset_PB', 'pbNO', 'Reset'], ['Fast_Rise', 'lamp', 'Fast rise', { color: 'red' }]],
    tags: [['RoC_T', 'TIMER', '1 s tick'], ['Last_Temp', 'DINT', 'Previous sample', 20], ['Rise', 'DINT', 'Rise per second']],
    solution: tick('RoC_T', 1000) + '\nXIC(RoC_T.DN)SUB(Temperature,Last_Temp,Rise)MOV(Temperature,Last_Temp);\nGRT(Rise,5)OTL(Fast_Rise);\nXIC(Reset_PB)OTU(Fast_Rise);',
    tests: [['Slow', 'wait 900;set Temperature=23;wait 1200;set Temperature=26;wait 1200;expect Fast_Rise=0'], ['Fast', 'wait 500;set Temperature=40;wait 1200;expect Fast_Rise=1'], ['Reset', 'wait 500;set Temperature=40;wait 2300;tap Reset_PB;wait 100;expect Fast_Rise=0']] });

  A({ title: 'Proportional valve control', diff: 7,
    brief: 'P-only control: Valve_Pct (analog out REAL) = (Setpoint - Level) × Gain, clamped to 0..100. Only when Auto_SS is on; otherwise Valve_Pct = 0.',
    concept: 'The basis of PID: output proportional to error.',
    hints: ['XIC(Auto_SS)CPT(Valve_Pct,(Setpoint-Level)*Gain).', 'Clamp with GRT/LES and MOV.', 'XIO(Auto_SS)CLR(Valve_Pct).'],
    io: [['Auto_SS', 'sw', 'Auto'], ['Level', 'num', 'Level %', { init: 50 }], ['Setpoint', 'num', 'Setpoint %', { init: 60 }], ['Gain', 'num', 'Gain', { real: true, init: 4 }], ['Valve_Pct', 'aout', 'Valve %']],
    solution: 'XIC(Auto_SS)CPT(Valve_Pct,(Setpoint-Level)*Gain);\nXIO(Auto_SS)CLR(Valve_Pct);\nGRT(Valve_Pct,100)MOV(100,Valve_Pct);\nLES(Valve_Pct,0)MOV(0,Valve_Pct);',
    tests: [['Error 10 x 4', 'on Auto_SS;wait 100;expect Valve_Pct~40'], ['Saturates', 'on Auto_SS;set Level=10;wait 100;expect Valve_Pct~100'], ['Above setpoint', 'on Auto_SS;set Level=70;wait 100;expect Valve_Pct~0'], ['Manual', 'wait 100;expect Valve_Pct~0']] });

  A({ title: 'Setpoint ramp', diff: 7,
    brief: 'To avoid shocks, SP_Active moves toward SP_Target by 1 unit every 100 ms instead of jumping.',
    concept: 'Ramping: step a value toward a target on a periodic tick.',
    hints: ['100 ms tick.', 'XIC(Ramp_T.DN)LES(SP_Active,SP_Target)ADD(SP_Active,1,SP_Active).', 'And the GRT/SUB version for ramping down.'],
    io: [['SP_Target', 'num', 'Target setpoint'], ['SP_Active', 'disp', 'Active setpoint']],
    tags: [['Ramp_T', 'TIMER', '100 ms tick']],
    solution: tick('Ramp_T', 100) + '\nXIC(Ramp_T.DN)LES(SP_Active,SP_Target)ADD(SP_Active,1,SP_Active);\nXIC(Ramp_T.DN)GRT(SP_Active,SP_Target)SUB(SP_Active,1,SP_Active);',
    tests: [['Ramping', 'set SP_Target=10;wait 550;expect SP_Active>=3;expect SP_Active<=6'], ['Reached', 'set SP_Target=10;wait 2000;expect SP_Active=10'], ['Down', 'set SP_Target=10;wait 2000;set SP_Target=5;wait 1000;expect SP_Active=5']] });

  A({ title: 'Redundant sensors', diff: 8,
    brief: 'Two temperature transmitters A_Raw and B_Raw (0-32767 -> 0-100 °C into Temp_A, Temp_B). A sensor is healthy when its raw is 1000..32000 (A_OK, B_OK). Temp_Used = average if both OK, the good one if only one is OK. If neither is OK, light Sensor_Fail and set Temp_Used = 0.',
    concept: 'Sensor validation and selection logic.',
    hints: ['LIM(1000,A_Raw,32000)OTE(A_OK).', 'XIC(A_OK)XIC(B_OK)CPT(Temp_Used,(Temp_A+Temp_B)/2) and three more cases.', 'XIO(A_OK)XIO(B_OK)[OTE(Sensor_Fail),CLR(Temp_Used)];'],
    io: [['A_Raw', 'ain', 'Sensor A raw', { init: 16384 }], ['B_Raw', 'ain', 'Sensor B raw', { init: 16384 }], ['Temp_Used', 'disp', 'Temp used', { real: true }], ['Sensor_Fail', 'lamp', 'Both sensors failed', { color: 'red' }]],
    tags: [['Temp_A', 'REAL', 'Temp A'], ['Temp_B', 'REAL', 'Temp B'], ['A_OK', 'BOOL', 'A healthy'], ['B_OK', 'BOOL', 'B healthy']],
    solution: 'SCP(A_Raw,0,32767,0,100,Temp_A);\nSCP(B_Raw,0,32767,0,100,Temp_B);\nLIM(1000,A_Raw,32000)OTE(A_OK);\nLIM(1000,B_Raw,32000)OTE(B_OK);\nXIC(A_OK)XIC(B_OK)CPT(Temp_Used,(Temp_A+Temp_B)/2);\nXIC(A_OK)XIO(B_OK)MOV(Temp_A,Temp_Used);\nXIO(A_OK)XIC(B_OK)MOV(Temp_B,Temp_Used);\nXIO(A_OK)XIO(B_OK)[OTE(Sensor_Fail),CLR(Temp_Used)];',
    tests: [['Both', 'set A_Raw=13107;set B_Raw=19660;wait 100;expect Temp_Used~50'], ['A failed', 'set A_Raw=0;set B_Raw=19660;wait 100;expect Temp_Used~60'], ['B failed', 'set A_Raw=13107;set B_Raw=32767;wait 100;expect Temp_Used~40'], ['Both failed', 'set A_Raw=0;set B_Raw=0;wait 100;expect Sensor_Fail=1;expect Temp_Used~0']] });

  A({ title: 'Pressure-based pump staging', diff: 7,
    brief: 'Scale Header_Raw (0-32767) to Header_psi (0-150). In Auto: Pump_1 runs below 60 psi until above 80. Pump_2 runs below 45 psi until above 70 (second stage, only for heavy demand).',
    concept: 'Two hysteresis bands stage two pumps.',
    hints: ['Two seal-in rungs with compares.', 'XIC(Auto_SS)[LES(Header_psi,60),XIC(Pump_1)]LEQ(Header_psi,80)OTE(Pump_1).', 'Same for Pump_2 with 45 / 70.'],
    io: [['Auto_SS', 'sw', 'Auto'], ['Header_Raw', 'ain', 'Header pressure raw', { init: 15291 }], ['Header_psi', 'disp', 'Header psi', { real: true }], ['Pump_1', 'motor', 'Pump 1'], ['Pump_2', 'motor', 'Pump 2']],
    solution: 'SCP(Header_Raw,0,32767,0,150,Header_psi);\nXIC(Auto_SS)[LES(Header_psi,60),XIC(Pump_1)]LEQ(Header_psi,80)OTE(Pump_1);\nXIC(Auto_SS)[LES(Header_psi,45),XIC(Pump_2)]LEQ(Header_psi,70)OTE(Pump_2);',
    tests: [['70 psi', 'on Auto_SS;wait 100;expect Pump_1=0;expect Pump_2=0'], ['50 psi', 'on Auto_SS;set Header_Raw=10922;wait 100;expect Pump_1=1;expect Pump_2=0'], ['40 psi', 'on Auto_SS;set Header_Raw=8738;wait 100;expect Pump_2=1'], ['75 psi', 'on Auto_SS;set Header_Raw=8738;wait 100;set Header_Raw=16384;wait 100;expect Pump_1=1;expect Pump_2=0']] });

  A({ title: 'Proportional output from level', diff: 6,
    brief: 'An outlet valve opens in proportion to level: 0 % open at 20 % level, 100 % open at 80 % level. Level_Pct is an HMI number. Compute Valve_Out (analog REAL) with SCP and clamp to 0..100.',
    concept: 'SCP between engineering ranges (not raw counts).',
    hints: ['SCP(Level_Pct,20,80,0,100,Valve_Out).', 'Then clamp.', 'At 50 % level the valve is 50 % open.'],
    io: [['Level_Pct', 'num', 'Level %', { init: 50 }], ['Valve_Out', 'aout', 'Outlet valve %']],
    solution: 'SCP(Level_Pct,20,80,0,100,Valve_Out);\nGRT(Valve_Out,100)MOV(100,Valve_Out);\nLES(Valve_Out,0)MOV(0,Valve_Out);',
    tests: [['50', 'wait 100;expect Valve_Out~50'], ['10', 'set Level_Pct=10;wait 100;expect Valve_Out~0'], ['95', 'set Level_Pct=95;wait 100;expect Valve_Out~100'], ['35', 'set Level_Pct=35;wait 100;expect Valve_Out~25']] });

  A({ title: 'Adjustable deadband thermostat', diff: 7,
    brief: 'Heater control with operator setpoint and deadband: heater ON below (Setpoint - Deadband), OFF above (Setpoint + Deadband). Compute On_Limit and Off_Limit with SUB/ADD.',
    concept: 'Calculated limits make the deadband adjustable.',
    hints: ['SUB(Setpoint,Deadband,On_Limit); ADD(Setpoint,Deadband,Off_Limit).', '[LES(Temp,On_Limit),XIC(Heater)]LEQ(Temp,Off_Limit)OTE(Heater).', 'Add XIC(Heat_SS).'],
    io: [['Heat_SS', 'sw', 'Heat on'], ['Temp', 'num', 'Temperature', { init: 50 }], ['Setpoint', 'num', 'Setpoint', { init: 50 }], ['Deadband', 'num', 'Deadband ±', { init: 3 }], ['Heater', 'valve', 'Heater']],
    tags: [['On_Limit', 'DINT', 'On limit'], ['Off_Limit', 'DINT', 'Off limit']],
    solution: 'SUB(Setpoint,Deadband,On_Limit);\nADD(Setpoint,Deadband,Off_Limit);\nXIC(Heat_SS)[LES(Temp,On_Limit),XIC(Heater)]LEQ(Temp,Off_Limit)OTE(Heater);',
    tests: [['In band', 'on Heat_SS;wait 100;expect Heater=0'], ['46', 'on Heat_SS;set Temp=46;wait 100;expect Heater=1'], ['52 keeps on', 'on Heat_SS;set Temp=46;wait 100;set Temp=52;wait 100;expect Heater=1'], ['54 off', 'on Heat_SS;set Temp=46;wait 100;set Temp=54;wait 100;expect Heater=0'], ['Wider band', 'on Heat_SS;set Deadband=10;set Temp=45;wait 100;expect Heater=0']] });

  A({ title: 'Scaling by hand with CPT', diff: 6,
    brief: 'Do the SCP math yourself: Weight_kg = (Load_Raw - Zero_Counts) × Span_kg / (Span_Counts - Zero_Counts). Zero_Counts = 3277, Span_Counts = 29491, Span_kg = 500 (all HMI values).',
    concept: 'Understanding the linear equation behind SCP lets you build calibration screens.',
    hints: ['CPT(Weight_kg,(Load_Raw-Zero_Counts)*Span_kg/(Span_Counts-Zero_Counts)).', 'Weight_kg is REAL.', 'Load_Raw = Zero_Counts gives 0 kg.'],
    io: [['Load_Raw', 'ain', 'Load cell raw', { init: 3277 }], ['Zero_Counts', 'num', 'Zero counts', { init: 3277 }], ['Span_Counts', 'num', 'Span counts', { init: 29491 }], ['Span_kg', 'num', 'Span kg', { init: 500 }], ['Weight_kg', 'disp', 'Weight kg', { real: true }]],
    solution: 'CPT(Weight_kg,(Load_Raw-Zero_Counts)*Span_kg/(Span_Counts-Zero_Counts));',
    tests: [['Zero', 'wait 100;expect Weight_kg~0'], ['Half', 'set Load_Raw=16384;wait 100;expect Weight_kg~250'], ['Recalibrated zero', 'set Zero_Counts=4000;set Load_Raw=16745;wait 100;expect Weight_kg~250']] });

  A({ title: 'High-high trip with delay', diff: 7,
    brief: 'Scale Bearing_Raw (0-32767) to Bearing_C (0-150). Warning lamp above 85 °C immediately. Above 95 °C for 3 s: latch Trip and stop Motor (Motor runs with Run_SS). Reset_PB clears Trip only below 80 °C.',
    concept: 'Typical machine protection: warning, delayed trip, reset permissive.',
    hints: ['GRT(Bearing_C,85)OTE(Warning).', 'GRT(Bearing_C,95)TON(Trip_T,3000,0); XIC(Trip_T.DN)OTL(Trip).', 'XIC(Run_SS)XIO(Trip)OTE(Motor); XIC(Reset_PB)LES(Bearing_C,80)OTU(Trip).'],
    io: [['Run_SS', 'sw', 'Run'], ['Reset_PB', 'pbNO', 'Reset'], ['Bearing_Raw', 'ain', 'Bearing RTD raw', { init: 13107 }], ['Bearing_C', 'disp', 'Bearing °C', { real: true }], ['Motor', 'motor', 'Motor'], ['Warning', 'lamp', 'Warning', { color: 'amber' }], ['Trip', 'lamp', 'Trip', { color: 'red' }]],
    tags: [['Trip_T', 'TIMER', 'Trip delay']],
    solution: 'SCP(Bearing_Raw,0,32767,0,150,Bearing_C);\nGRT(Bearing_C,85)OTE(Warning);\nGRT(Bearing_C,95)TON(Trip_T,3000,0);\nXIC(Trip_T.DN)OTL(Trip);\nXIC(Reset_PB)LES(Bearing_C,80)OTU(Trip);\nXIC(Run_SS)XIO(Trip)OTE(Motor);',
    tests: [['Normal', 'on Run_SS;wait 100;expect Motor=1;expect Warning=0'], ['Warning only', 'on Run_SS;set Bearing_Raw=19660;wait 100;expect Warning=1;expect Motor=1'], ['Trip', 'on Run_SS;set Bearing_Raw=21845;wait 3300;expect Trip=1;expect Motor=0'], ['Reset permissive', 'on Run_SS;set Bearing_Raw=21845;wait 3300;set Bearing_Raw=18000;tap Reset_PB;wait 100;expect Trip=1;set Bearing_Raw=13107;tap Reset_PB;wait 100;expect Trip=0;expect Motor=1']] });

  A({ title: 'Tank volume from level', diff: 6,
    brief: 'A vertical cylindrical tank, diameter Diam_m (HMI REAL). Scale Lvl_Raw (0-32767) to Level_m (0-5 m). Volume_m3 = 3.14159 × (Diam_m / 2)² × Level_m.',
    concept: 'Scale, then compute geometry with CPT.',
    hints: ['SCP(Lvl_Raw,0,32767,0,5,Level_m).', 'CPT(Volume_m3,3.14159*(Diam_m/2)*(Diam_m/2)*Level_m).', 'Level_m is REAL.'],
    io: [['Lvl_Raw', 'ain', 'Level raw'], ['Diam_m', 'num', 'Diameter m', { real: true, init: 2 }], ['Volume_m3', 'disp', 'Volume m³', { real: true }]],
    tags: [['Level_m', 'REAL', 'Level m']],
    solution: 'SCP(Lvl_Raw,0,32767,0,5,Level_m);\nCPT(Volume_m3,3.14159*(Diam_m/2)*(Diam_m/2)*Level_m);',
    tests: [['Empty', 'wait 100;expect Volume_m3~0'], ['2.5 m', 'set Lvl_Raw=16384;wait 100;expect Volume_m3~7.854'], ['Full big tank', 'set Lvl_Raw=32767;set Diam_m=3;wait 100;expect Volume_m3~35.343']] });

  A({ title: 'Manual pot or HMI preset', diff: 6,
    brief: 'Speed source selection: when Local_SS is on, the speed comes from a potentiometer Pot_Raw (0-32767 scaled to 0-1800 RPM). Otherwise it comes from HMI_Speed. Write the result into Speed_Cmd (REAL), then send Drive_Ref (analog REAL) = Speed_Cmd scaled 0-1800 -> 0-10 V.',
    concept: 'Selecting between analog sources, then scaling to an output.',
    hints: ['XIC(Local_SS)SCP(Pot_Raw,0,32767,0,1800,Speed_Cmd).', 'XIO(Local_SS)MOV(HMI_Speed,Speed_Cmd).', 'SCP(Speed_Cmd,0,1800,0,10,Drive_Ref).'],
    io: [['Local_SS', 'sw', 'Local (pot)'], ['Pot_Raw', 'ain', 'Speed pot raw'], ['HMI_Speed', 'num', 'HMI speed RPM', { init: 900 }], ['Speed_Cmd', 'disp', 'Speed command', { real: true }], ['Drive_Ref', 'aout', 'Drive ref V']],
    solution: 'XIC(Local_SS)SCP(Pot_Raw,0,32767,0,1800,Speed_Cmd);\nXIO(Local_SS)MOV(HMI_Speed,Speed_Cmd);\nSCP(Speed_Cmd,0,1800,0,10,Drive_Ref);',
    tests: [['HMI', 'wait 100;expect Speed_Cmd~900;expect Drive_Ref~5'], ['Pot', 'on Local_SS;set Pot_Raw=32767;wait 100;expect Speed_Cmd~1800;expect Drive_Ref~10']] });

  A({ title: 'Valve feedback mismatch', diff: 7,
    brief: 'A modulating valve gets Valve_Cmd (HMI %) and reports Pos_Raw (0-32767 -> 0-100 % into Valve_Pos). If |Valve_Cmd - Valve_Pos| > 5 for 3 s, latch Valve_Fault. Reset_PB clears it when the mismatch is gone.',
    concept: 'Command vs feedback for analog devices uses a deviation band and a delay.',
    hints: ['CPT(Mismatch,ABS(Valve_Cmd-Valve_Pos)).', 'GRT(Mismatch,5)TON(Mis_T,3000,0); XIC(Mis_T.DN)OTL(Valve_Fault).', 'XIC(Reset_PB)LEQ(Mismatch,5)OTU(Valve_Fault).'],
    io: [['Valve_Cmd', 'num', 'Valve command %'], ['Pos_Raw', 'ain', 'Valve position raw'], ['Reset_PB', 'pbNO', 'Reset'], ['Valve_Fault', 'lamp', 'Valve fault', { color: 'red' }]],
    tags: [['Valve_Pos', 'REAL', 'Valve position %'], ['Mismatch', 'REAL', '|cmd - pos|'], ['Mis_T', 'TIMER', 'Mismatch delay']],
    solution: 'SCP(Pos_Raw,0,32767,0,100,Valve_Pos);\nCPT(Mismatch,ABS(Valve_Cmd-Valve_Pos));\nGRT(Mismatch,5)TON(Mis_T,3000,0);\nXIC(Mis_T.DN)OTL(Valve_Fault);\nXIC(Reset_PB)LEQ(Mismatch,5)OTU(Valve_Fault);',
    tests: [['Tracking', 'set Valve_Cmd=50;set Pos_Raw=16000;wait 3500;expect Valve_Fault=0'], ['Stuck', 'set Valve_Cmd=50;set Pos_Raw=3277;wait 3300;expect Valve_Fault=1'], ['Reset', 'set Valve_Cmd=50;set Pos_Raw=3277;wait 3300;set Pos_Raw=16384;tap Reset_PB;wait 100;expect Valve_Fault=0']] });

  A({ title: 'Daily min / max', diff: 6,
    brief: 'Scale Amb_Raw (0-32767 -> -40..60 °C) into Ambient. Track Max_Temp and Min_Temp. Reset_PB (midnight) sets both to the current Ambient.',
    concept: 'Peak tracking on an analog value.',
    hints: ['SCP first.', 'GRT(Ambient,Max_Temp)MOV(Ambient,Max_Temp).', 'XIC(Reset_PB)[MOV(Ambient,Max_Temp),MOV(Ambient,Min_Temp)].'],
    io: [['Amb_Raw', 'ain', 'Ambient raw', { init: 19660 }], ['Reset_PB', 'pbNO', 'Reset'], ['Max_Temp', 'disp', 'Max °C', { real: true }], ['Min_Temp', 'disp', 'Min °C', { real: true }]],
    tags: [['Ambient', 'REAL', 'Ambient °C']],
    solution: 'SCP(Amb_Raw,0,32767,-40,60,Ambient);\nGRT(Ambient,Max_Temp)MOV(Ambient,Max_Temp);\nLES(Ambient,Min_Temp)MOV(Ambient,Min_Temp);\nXIC(Reset_PB)[MOV(Ambient,Max_Temp),MOV(Ambient,Min_Temp)];',
    tests: [['Reset', 'tap Reset_PB;wait 100;expect Max_Temp~20;expect Min_Temp~20'], ['Swing', 'tap Reset_PB;set Amb_Raw=22937;wait 100;set Amb_Raw=13107;wait 100;set Amb_Raw=19660;wait 100;expect Max_Temp~30;expect Min_Temp~0']] });

  A({ title: 'Bar to psi', diff: 4,
    brief: 'Scale Press_Raw (0-32767) to Press_bar (0-10 bar), then convert to Press_psi = Press_bar × 14.5038.',
    concept: 'Unit conversion after scaling.',
    hints: ['SCP into Press_bar (REAL).', 'MUL(Press_bar,14.5038,Press_psi).', 'Two rungs.'],
    io: [['Press_Raw', 'ain', 'Pressure raw'], ['Press_bar', 'disp', 'bar', { real: true }], ['Press_psi', 'disp', 'psi', { real: true }]],
    solution: 'SCP(Press_Raw,0,32767,0,10,Press_bar);\nMUL(Press_bar,14.5038,Press_psi);',
    tests: [['5 bar', 'set Press_Raw=16384;wait 100;expect Press_bar~5;expect Press_psi~72.52'], ['10 bar', 'set Press_Raw=32767;wait 100;expect Press_psi~145.04']] });

  A({ title: 'Overtemp shutdown and restart lockout', diff: 8,
    brief: 'Scale Motor_Raw (0-32767 -> 0-200 °C) into Winding_C. Run_SS runs Motor. If Winding_C > 140, stop the motor and latch Hot. Hot clears by itself once Winding_C < 100 AND it has been cool (< 100) for 5 s continuously. The motor then restarts automatically if Run_SS is still on.',
    concept: 'Auto-reset protections need both a deadband and a time delay.',
    hints: ['GRT(Winding_C,140)OTL(Hot).', 'LES(Winding_C,100)TON(Cool_T,5000,0); XIC(Cool_T.DN)OTU(Hot).', 'XIC(Run_SS)XIO(Hot)OTE(Motor).'],
    io: [['Run_SS', 'sw', 'Run'], ['Motor_Raw', 'ain', 'Winding temp raw', { init: 13107 }], ['Winding_C', 'disp', 'Winding °C', { real: true }], ['Motor', 'motor', 'Motor'], ['Hot_Lamp', 'lamp', 'Overtemp', { color: 'red' }]],
    tags: [['Hot', 'BOOL', 'Overtemp latched'], ['Cool_T', 'TIMER', 'Cool-down time']],
    solution: 'SCP(Motor_Raw,0,32767,0,200,Winding_C);\nGRT(Winding_C,140)OTL(Hot);\nLES(Winding_C,100)TON(Cool_T,5000,0);\nXIC(Cool_T.DN)OTU(Hot);\nXIC(Run_SS)XIO(Hot)OTE(Motor);\nXIC(Hot)OTE(Hot_Lamp);',
    tests: [['Runs', 'on Run_SS;wait 100;expect Motor=1'], ['Trips', 'on Run_SS;set Motor_Raw=24576;wait 100;expect Motor=0;expect Hot_Lamp=1'], ['Still locked at 110', 'on Run_SS;set Motor_Raw=24576;wait 100;set Motor_Raw=18022;wait 6000;expect Motor=0'], ['Restarts after cool 5 s', 'on Run_SS;set Motor_Raw=24576;wait 100;set Motor_Raw=13107;wait 4000;expect Motor=0;wait 1500;expect Motor=1']] });

  A({ title: 'Level 9 project: chilled water loop', diff: 9,
    brief: 'Scale CHW_Raw (0-32767 -> 0..30 °C) to CHW_Temp. Enable with System_SS. Chiller_1 runs above CHW_SP + 1 and stops below CHW_SP - 1. Chiller_2 assists above CHW_SP + 3 until below CHW_SP. Pump runs whenever System_SS is on and runs on 10 s after it is turned off. Chillers may only run while the pump runs. Sensor below 1000 counts = Sensor_Bad: both chillers off.',
    concept: 'Everything from analog: scaling, calculated limits, staging, run-on and sensor validation.',
    hints: ['ADD/SUB to make C1_On, C1_Off, C2_On limits.', 'Pump: XIC(System_SS)TOF(Pump_T,10000,0); XIC(Pump_T.DN)OTE(Pump).', 'Each chiller: seal-in with compares, plus XIC(Pump)XIO(Sensor_Bad)XIC(System_SS).'],
    io: [['System_SS', 'sw', 'System on'], ['CHW_Raw', 'ain', 'CHW supply temp raw', { init: 7646 }], ['CHW_SP', 'num', 'Setpoint °C', { init: 7 }], ['CHW_Temp', 'disp', 'CHW °C', { real: true }], ['Pump', 'motor', 'CHW pump'], ['Chiller_1', 'motor', 'Chiller 1'], ['Chiller_2', 'motor', 'Chiller 2'], ['Sensor_Bad', 'lamp', 'Sensor fault', { color: 'red' }]],
    tags: [['Pump_T', 'TIMER', 'Pump run-on'], ['C1_On', 'DINT', 'C1 on limit'], ['C1_Off', 'DINT', 'C1 off limit'], ['C2_On', 'DINT', 'C2 on limit']],
    solution: 'SCP(CHW_Raw,0,32767,0,30,CHW_Temp);\nLES(CHW_Raw,1000)OTE(Sensor_Bad);\nADD(CHW_SP,1,C1_On)SUB(CHW_SP,1,C1_Off)ADD(CHW_SP,3,C2_On);\nXIC(System_SS)TOF(Pump_T,10000,0);\nXIC(Pump_T.DN)OTE(Pump);\nXIC(System_SS)XIC(Pump)XIO(Sensor_Bad)[GRT(CHW_Temp,C1_On),XIC(Chiller_1)]GEQ(CHW_Temp,C1_Off)OTE(Chiller_1);\nXIC(System_SS)XIC(Pump)XIO(Sensor_Bad)[GRT(CHW_Temp,C2_On),XIC(Chiller_2)]GEQ(CHW_Temp,CHW_SP)OTE(Chiller_2);',
    tests: [['At 7 °C: pump only', 'on System_SS;wait 100;expect Pump=1;expect Chiller_1=0'], ['9 °C: chiller 1', 'on System_SS;set CHW_Raw=9830;wait 100;expect Chiller_1=1;expect Chiller_2=0'], ['11 °C: both', 'on System_SS;set CHW_Raw=12015;wait 100;expect Chiller_2=1'], ['Cooling to 6.5: chiller 2 off, 1 on', 'on System_SS;set CHW_Raw=12015;wait 100;set CHW_Raw=7100;wait 100;expect Chiller_2=0;expect Chiller_1=1'], ['Bad sensor', 'on System_SS;set CHW_Raw=12015;wait 100;set CHW_Raw=0;wait 100;expect Chiller_1=0;expect Sensor_Bad=1'], ['Pump run-on', 'on System_SS;wait 100;off System_SS;wait 8000;expect Pump=1;wait 2500;expect Pump=0']] });

  A({ title: 'Analog input simulation check', diff: 5,
    brief: 'Commissioning test: Sim_SS switches the value used by the program. When Sim_SS is on, Level_Used = Sim_Level (HMI %). When off, Level_Used = Level_Raw scaled 0-32767 -> 0-100. Sim_Lamp warns that simulation is active.',
    concept: 'Simulation/override switches are common in real programs and must be visible.',
    hints: ['XIC(Sim_SS)MOV(Sim_Level,Level_Used).', 'XIO(Sim_SS)SCP(Level_Raw,0,32767,0,100,Level_Used).', 'XIC(Sim_SS)OTE(Sim_Lamp).'],
    io: [['Sim_SS', 'sw', 'Simulate'], ['Level_Raw', 'ain', 'Level raw', { init: 8192 }], ['Sim_Level', 'num', 'Simulated level %', { init: 90 }], ['Level_Used', 'disp', 'Level used %', { real: true }], ['Sim_Lamp', 'lamp', 'SIMULATION', { color: 'amber' }]],
    solution: 'XIC(Sim_SS)MOV(Sim_Level,Level_Used);\nXIO(Sim_SS)SCP(Level_Raw,0,32767,0,100,Level_Used);\nXIC(Sim_SS)OTE(Sim_Lamp);',
    tests: [['Real', 'wait 100;expect Level_Used~25'], ['Simulated', 'on Sim_SS;wait 100;expect Level_Used~90;expect Sim_Lamp=1']] });

  // ======================= LEVEL 10 =======================
  X.level(10, 'Subroutines & Program Structure', 'JSR, organising routines, conditional scanning and its side-effects.');

  A({ title: 'Your first JSR', diff: 4,
    brief: 'The program has two routines: MainRoutine and Lights. Put XIC(Light_SS)OTE(Room_Light) in Lights, and call Lights from MainRoutine with JSR.',
    concept: 'Only MainRoutine runs automatically. Other routines run only when a JSR calls them.',
    hints: ['In MainRoutine: JSR(Lights,0).', 'Open Lights from the Controller Organizer.', 'MainRoutine: JSR(Lights,0);  Lights: XIC(Light_SS)OTE(Room_Light);'],
    io: [['Light_SS', 'sw', 'Light switch'], ['Room_Light', 'lamp', 'Room light', { color: 'white' }]],
    starter: { MainRoutine: '', Lights: '' },
    solution: { MainRoutine: 'JSR(Lights,0);', Lights: 'XIC(Light_SS)OTE(Room_Light);' },
    tests: [['Light on', 'on Light_SS;wait 100;expect Room_Light=1'], ['Light off', 'wait 100;expect Room_Light=0']] });

  A({ title: 'Two subroutines', diff: 4,
    brief: 'Split a program: routine Motors holds the Conveyor seal-in (Start_PB / Stop_PB N.C.). Routine Indication holds Run_Lamp (follows Conveyor) and Stop_Lamp (not Conveyor). MainRoutine calls both.',
    concept: 'Grouping logic by function makes programs readable: one routine per area.',
    hints: ['MainRoutine: JSR(Motors,0); JSR(Indication,0);', 'Motors: the seal-in.', 'Indication: two lamp rungs.'],
    io: [['Start_PB', 'pbNO', 'Start'], ['Stop_PB', 'pbNC', 'Stop'], ['Conveyor', 'motor', 'Conveyor'], ['Run_Lamp', 'lamp', 'Running', { color: 'green' }], ['Stop_Lamp', 'lamp', 'Stopped', { color: 'red' }]],
    starter: { MainRoutine: '', Motors: '', Indication: '' },
    solution: { MainRoutine: 'JSR(Motors,0);\nJSR(Indication,0);', Motors: X.seal('Start_PB', 'Stop_PB', 'Conveyor'), Indication: 'XIC(Conveyor)OTE(Run_Lamp);\nXIO(Conveyor)OTE(Stop_Lamp);' },
    tests: X.sealTests('Start_PB', 'Stop_PB', 'Conveyor').concat([['Lamps', 'tap Start_PB;wait 100;expect Run_Lamp=1;expect Stop_Lamp=0']]) });

  A({ title: 'Conditional JSR freezes outputs', diff: 6,
    brief: 'Routine Auto contains XIC(Level_Call)OTE(Pump). MainRoutine calls Auto ONLY while Auto_SS is on. Then observe: if Auto_SS turns off while the pump runs, Pump stays ON (the OTE is no longer scanned). Fix it: in MainRoutine add a rung that unlatches Pump when Auto_SS is off.',
    concept: 'An OTE in a routine that is not scanned keeps its last value. This is a classic bug.',
    hints: ['XIC(Auto_SS)JSR(Auto,0).', 'XIO(Auto_SS)OTU(Pump).', 'Auto: XIC(Level_Call)OTE(Pump).'],
    io: [['Auto_SS', 'sw', 'Auto'], ['Level_Call', 'sens', 'Level call'], ['Pump', 'motor', 'Pump']],
    starter: { MainRoutine: '', Auto: '' },
    solution: { MainRoutine: 'XIC(Auto_SS)JSR(Auto,0);\nXIO(Auto_SS)OTU(Pump);', Auto: 'XIC(Level_Call)OTE(Pump);' },
    tests: [['Auto runs', 'on Auto_SS;on Level_Call;wait 100;expect Pump=1'], ['Auto off stops pump', 'on Auto_SS;on Level_Call;wait 100;off Auto_SS;wait 100;expect Pump=0'], ['Not in auto', 'on Level_Call;wait 100;expect Pump=0']] });

  A({ title: 'Manual and Auto routines', diff: 6,
    brief: 'Mode_Auto_SS selects Auto (on) or Manual (off). Routine Manual: Pump follows Pump_Jog. Routine Auto: Pump follows Float_Low NOT being on (pump while level above the low float). MainRoutine calls exactly one of them.',
    concept: 'Mode routines: the same output written in two routines, but only one routine is scanned at a time.',
    hints: ['XIC(Mode_Auto_SS)JSR(Auto,0); XIO(Mode_Auto_SS)JSR(Manual,0).', 'Auto: XIC(Float_Low)OTE(Pump)? Read the brief: pump while the low float is ON (liquid present).', 'Manual: XIC(Pump_Jog)OTE(Pump).'],
    io: [['Mode_Auto_SS', 'sw', 'Auto mode'], ['Pump_Jog', 'pbNO', 'Pump jog'], ['Float_Low', 'sens', 'Low float (on = liquid above)'], ['Pump', 'motor', 'Pump']],
    starter: { MainRoutine: '', Auto: '', Manual: '' },
    solution: { MainRoutine: 'XIC(Mode_Auto_SS)JSR(Auto,0);\nXIO(Mode_Auto_SS)JSR(Manual,0);', Auto: 'XIC(Float_Low)OTE(Pump);', Manual: 'XIC(Pump_Jog)OTE(Pump);' },
    tests: [['Manual jog', 'press Pump_Jog;wait 100;expect Pump=1'], ['Manual ignores float', 'on Float_Low;wait 100;expect Pump=0'], ['Auto float', 'on Mode_Auto_SS;on Float_Low;wait 100;expect Pump=1'], ['Auto ignores jog', 'on Mode_Auto_SS;press Pump_Jog;wait 100;expect Pump=0']] });

  A({ title: 'Inputs, Logic, Outputs', diff: 6,
    brief: 'Structure a program in three routines. Inputs: map Start_PB -> Cmd_Start, Stop_PB -> Cmd_Stop_OK, Guard_LS -> Guard_OK (internal bits). Logic: seal Run_Req from those bits. Outputs: Run_Req -> Motor, Guard_OK -> Guard_Lamp. MainRoutine calls Inputs, Logic, Outputs in that order.',
    concept: 'Mapping raw I/O to internal tags isolates the logic from wiring changes.',
    hints: ['Inputs: three XIC/OTE rungs.', 'Logic: [XIC(Cmd_Start),XIC(Run_Req)]XIC(Cmd_Stop_OK)XIC(Guard_OK)OTE(Run_Req).', 'Call order matters: Inputs first, Outputs last.'],
    io: [['Start_PB', 'pbNO', 'Start'], ['Stop_PB', 'pbNC', 'Stop'], ['Guard_LS', 'sens', 'Guard closed'], ['Motor', 'motor', 'Motor'], ['Guard_Lamp', 'lamp', 'Guard closed', { color: 'green' }]],
    tags: [['Cmd_Start', 'BOOL', 'Start command'], ['Cmd_Stop_OK', 'BOOL', 'Stop healthy'], ['Guard_OK', 'BOOL', 'Guard OK'], ['Run_Req', 'BOOL', 'Run request']],
    starter: { MainRoutine: '', Inputs: '', Logic: '', Outputs: '' },
    solution: { MainRoutine: 'JSR(Inputs,0);\nJSR(Logic,0);\nJSR(Outputs,0);', Inputs: 'XIC(Start_PB)OTE(Cmd_Start);\nXIC(Stop_PB)OTE(Cmd_Stop_OK);\nXIC(Guard_LS)OTE(Guard_OK);', Logic: '[XIC(Cmd_Start),XIC(Run_Req)]XIC(Cmd_Stop_OK)XIC(Guard_OK)OTE(Run_Req);', Outputs: 'XIC(Run_Req)OTE(Motor);\nXIC(Guard_OK)OTE(Guard_Lamp);' },
    tests: [['Start', 'on Guard_LS;tap Start_PB;wait 200;expect Motor=1;expect Guard_Lamp=1'], ['Guard opens', 'on Guard_LS;tap Start_PB;wait 200;off Guard_LS;wait 100;expect Motor=0'], ['Stop', 'on Guard_LS;tap Start_PB;wait 200;tap Stop_PB;wait 100;expect Motor=0']] });

  A({ title: 'Alarm routine', diff: 6,
    brief: 'Put three latched alarms in routine Alarms: Low_Air -> Air_Alm, Overload -> OL_Alm, Door_Open -> Door_Alm (latched, Reset_PB clears when the condition is gone). Alarm_Horn sounds while any alarm is latched. MainRoutine calls Alarms.',
    concept: 'A dedicated alarm routine keeps alarm handling in one place.',
    hints: ['Per alarm: latch rung + conditional unlatch rung.', 'Horn: [XIC(Air_Alm),XIC(OL_Alm),XIC(Door_Alm)]OTE(Alarm_Horn).', 'MainRoutine: JSR(Alarms,0);'],
    io: [['Low_Air', 'sens', 'Low air'], ['Overload', 'sens', 'Overload'], ['Door_Open', 'sens', 'Door open'], ['Reset_PB', 'pbNO', 'Reset'], ['Alarm_Horn', 'horn', 'Horn']],
    tags: [['Air_Alm', 'BOOL', 'Air alarm'], ['OL_Alm', 'BOOL', 'Overload alarm'], ['Door_Alm', 'BOOL', 'Door alarm']],
    starter: { MainRoutine: '', Alarms: '' },
    solution: { MainRoutine: 'JSR(Alarms,0);', Alarms: 'XIC(Low_Air)OTL(Air_Alm);\nXIC(Reset_PB)XIO(Low_Air)OTU(Air_Alm);\nXIC(Overload)OTL(OL_Alm);\nXIC(Reset_PB)XIO(Overload)OTU(OL_Alm);\nXIC(Door_Open)OTL(Door_Alm);\nXIC(Reset_PB)XIO(Door_Open)OTU(Door_Alm);\n[XIC(Air_Alm),XIC(OL_Alm),XIC(Door_Alm)]OTE(Alarm_Horn);' },
    tests: [['Overload', 'tap Overload;wait 100;expect OL_Alm=1;expect Alarm_Horn=1'], ['Reset', 'tap Overload;tap Reset_PB;wait 100;expect Alarm_Horn=0'], ['Reset blocked', 'on Door_Open;wait 100;tap Reset_PB;wait 100;expect Door_Alm=1']] });

  A({ title: 'Timers stop when not scanned', diff: 6,
    brief: 'Routine Heat contains XIC(Heat_Cmd)TON(Heat_T,5000,0) and XIC(Heat_T.DN)OTE(Heat_Done). MainRoutine calls Heat only while Enable_SS is on. Notice: when the routine is not scanned, the TON neither times nor resets. For this exercise, also RES(Heat_T) in MainRoutine when Enable_SS is off so the timer restarts cleanly.',
    concept: 'Instructions in unscanned routines are frozen, including timers.',
    hints: ['XIC(Enable_SS)JSR(Heat,0).', 'XIO(Enable_SS)[RES(Heat_T),OTU(Heat_Done)].', 'Heat: two rungs.'],
    io: [['Enable_SS', 'sw', 'Enable'], ['Heat_Cmd', 'sw', 'Heat command'], ['Heat_Done', 'lamp', 'Heat done', { color: 'green' }]],
    tags: [['Heat_T', 'TIMER', 'Heat timer']],
    starter: { MainRoutine: '', Heat: '' },
    solution: { MainRoutine: 'XIC(Enable_SS)JSR(Heat,0);\nXIO(Enable_SS)[RES(Heat_T),OTU(Heat_Done)];', Heat: 'XIC(Heat_Cmd)TON(Heat_T,5000,0);\nXIC(Heat_T.DN)OTE(Heat_Done);' },
    tests: [['Times', 'on Enable_SS;on Heat_Cmd;wait 5300;expect Heat_Done=1'], ['Disable resets', 'on Enable_SS;on Heat_Cmd;wait 3000;off Enable_SS;wait 500;on Enable_SS;wait 3000;expect Heat_Done=0'], ['Disabled', 'on Heat_Cmd;wait 6000;expect Heat_Done=0']] });

  A({ title: 'Call order matters', diff: 6,
    brief: 'Routine Calc computes Total = Part_A + Part_B. Routine Check lights Over_Limit when Total > 100. MainRoutine must call Calc BEFORE Check so Check uses this scan\'s result.',
    concept: 'Routines execute in the order they are called.',
    hints: ['JSR(Calc,0) then JSR(Check,0).', 'Calc: ADD(Part_A,Part_B,Total).', 'Check: GRT(Total,100)OTE(Over_Limit).'],
    io: [['Part_A', 'num', 'Part A'], ['Part_B', 'num', 'Part B'], ['Over_Limit', 'lamp', 'Over limit', { color: 'red' }]],
    tags: [['Total', 'DINT', 'A + B']],
    starter: { MainRoutine: 'JSR(Check,0);\nJSR(Calc,0);', Calc: 'ADD(Part_A,Part_B,Total);', Check: 'GRT(Total,100)OTE(Over_Limit);' },
    solution: { MainRoutine: 'JSR(Calc,0);\nJSR(Check,0);', Calc: 'ADD(Part_A,Part_B,Total);', Check: 'GRT(Total,100)OTE(Over_Limit);' },
    tests: [['Same scan', 'set Part_A=60;set Part_B=50;wait 10;expect Over_Limit=1'], ['Under', 'set Part_A=40;wait 100;expect Over_Limit=0']] });

  A({ title: 'Nested subroutines', diff: 6,
    brief: 'MainRoutine calls Station. Station runs the Clamp output from Clamp_PB (hold) only if Part_In is on, and calls Station_Alarms. Station_Alarms lights No_Part_Lamp when Clamp_PB is pressed without a part.',
    concept: 'A routine can JSR another routine.',
    hints: ['MainRoutine: JSR(Station,0).', 'Station: XIC(Clamp_PB)XIC(Part_In)OTE(Clamp); JSR(Station_Alarms,0).', 'Station_Alarms: XIC(Clamp_PB)XIO(Part_In)OTE(No_Part_Lamp).'],
    io: [['Clamp_PB', 'pbNO', 'Clamp'], ['Part_In', 'sens', 'Part in nest'], ['Clamp', 'valve', 'Clamp'], ['No_Part_Lamp', 'lamp', 'No part', { color: 'amber' }]],
    starter: { MainRoutine: '', Station: '', Station_Alarms: '' },
    solution: { MainRoutine: 'JSR(Station,0);', Station: 'XIC(Clamp_PB)XIC(Part_In)OTE(Clamp);\nJSR(Station_Alarms,0);', Station_Alarms: 'XIC(Clamp_PB)XIO(Part_In)OTE(No_Part_Lamp);' },
    tests: [['Clamp', 'on Part_In;press Clamp_PB;wait 100;expect Clamp=1;expect No_Part_Lamp=0'], ['No part', 'press Clamp_PB;wait 100;expect Clamp=0;expect No_Part_Lamp=1']] });

  A({ title: 'Three identical conveyors', diff: 6,
    brief: 'Three conveyors each have Start/Stop (N.C.) and a motor: Cv1_Start/Cv1_Stop/Cv1_Motor, etc. Put each in its own routine Conv1, Conv2, Conv3 and call all three. Conv3 must only run when Conv2 runs (Conv2 only when Conv1 runs): downstream first permissives.',
    concept: 'Repeating structure across routines, linked by permissives.',
    hints: ['Each routine: seal-in with XIC of the downstream motor... here the permissive is the UPSTREAM-numbered conveyor.', 'Conv2: [XIC(Cv2_Start),XIC(Cv2_Motor)]XIC(Cv2_Stop)XIC(Cv1_Motor)OTE(Cv2_Motor).', 'Main: JSR(Conv1,0); JSR(Conv2,0); JSR(Conv3,0);'],
    io: [['Cv1_Start', 'pbNO', 'Conv 1 start'], ['Cv1_Stop', 'pbNC', 'Conv 1 stop'], ['Cv2_Start', 'pbNO', 'Conv 2 start'], ['Cv2_Stop', 'pbNC', 'Conv 2 stop'], ['Cv3_Start', 'pbNO', 'Conv 3 start'], ['Cv3_Stop', 'pbNC', 'Conv 3 stop'], ['Cv1_Motor', 'motor', 'Conv 1'], ['Cv2_Motor', 'motor', 'Conv 2'], ['Cv3_Motor', 'motor', 'Conv 3']],
    starter: { MainRoutine: '', Conv1: '', Conv2: '', Conv3: '' },
    solution: { MainRoutine: 'JSR(Conv1,0);\nJSR(Conv2,0);\nJSR(Conv3,0);', Conv1: X.seal('Cv1_Start', 'Cv1_Stop', 'Cv1_Motor'), Conv2: X.seal('Cv2_Start', 'Cv2_Stop', 'Cv2_Motor', 'XIC(Cv1_Motor)'), Conv3: X.seal('Cv3_Start', 'Cv3_Stop', 'Cv3_Motor', 'XIC(Cv2_Motor)') },
    tests: [['3 needs 2', 'tap Cv3_Start;wait 100;expect Cv3_Motor=0'], ['Chain', 'tap Cv1_Start;tap Cv2_Start;tap Cv3_Start;wait 100;expect Cv3_Motor=1'], ['Stop 1 stops all', 'tap Cv1_Start;tap Cv2_Start;tap Cv3_Start;wait 100;tap Cv1_Stop;wait 100;expect Cv2_Motor=0;expect Cv3_Motor=0']] });

  A({ title: 'Initialization on first scan', diff: 6,
    brief: 'Routine Init loads defaults: MOV 50 to Speed_SP and MOV 10 to Batch_Size. It must run only ONCE at startup. Use an internal Init_Done bit: MainRoutine calls Init while Init_Done is off, and Init sets Init_Done at its end.',
    concept: 'One-time initialization (Logix also has S:FS, the first-scan bit).',
    hints: ['Main: XIO(Init_Done)JSR(Init,0).', 'Init: MOV(50,Speed_SP)MOV(10,Batch_Size)OTL(Init_Done).', 'After that, operator changes must stick.'],
    io: [['Speed_SP', 'num', 'Speed setpoint'], ['Batch_Size', 'num', 'Batch size']],
    tags: [['Init_Done', 'BOOL', 'Initialised']],
    starter: { MainRoutine: '', Init: '' },
    solution: { MainRoutine: 'XIO(Init_Done)JSR(Init,0);', Init: 'MOV(50,Speed_SP)MOV(10,Batch_Size)OTL(Init_Done);' },
    tests: [['Defaults', 'wait 100;expect Speed_SP=50;expect Batch_Size=10'], ['Operator change sticks', 'wait 100;set Speed_SP=75;wait 100;expect Speed_SP=75']] });

  A({ title: 'Periodic routine', diff: 7,
    brief: 'Some logic only needs to run once per second. MainRoutine has a self-resetting 1 s timer Sec_T; on its done pulse it calls routine Every_Second. Every_Second adds 1 to Seconds_Count and computes Minutes = Seconds_Count / 60 (DINT).',
    concept: 'Calling a routine on a timer pulse saves scan time for slow logic.',
    hints: ['XIO(Sec_T.DN)TON(Sec_T,1000,0); XIC(Sec_T.DN)JSR(Every_Second,0).', 'Every_Second: ADD(Seconds_Count,1,Seconds_Count)DIV(Seconds_Count,60,Minutes).', 'No ONS needed: DN is true for one scan.'],
    io: [['Seconds_Count', 'disp', 'Seconds'], ['Minutes', 'disp', 'Minutes']],
    starter: { MainRoutine: '', Every_Second: '' },
    tags: [['Sec_T', 'TIMER', '1 s']],
    solution: { MainRoutine: tick('Sec_T', 1000) + '\nXIC(Sec_T.DN)JSR(Every_Second,0);', Every_Second: 'ADD(Seconds_Count,1,Seconds_Count)DIV(Seconds_Count,60,Minutes);' },
    tests: [['5 s', 'wait 5100;expect Seconds_Count=5'], ['Minutes', 'set Seconds_Count=118;wait 2100;expect Minutes=2']] });

  A({ title: 'Fault routine stops everything', diff: 7,
    brief: 'Routine Run_Logic contains Pump seal-in (Start_PB / Stop_PB N.C.). Routine Faults latches Fault when Pump_OL (N.C. overload) opens. MainRoutine calls Faults always, calls Run_Logic only when Fault is off, and when Fault is on it unlatches... no: OTE(Pump) cannot be unlatched; instead clear Pump with a rung XIC(Fault)OTU(Pump). Reset_PB in Faults clears Fault when Pump_OL is healthy.',
    concept: 'Combining conditional JSR with a forced-off rung.',
    hints: ['Main: JSR(Faults,0); XIO(Fault)JSR(Run_Logic,0); XIC(Fault)OTU(Pump);', 'Faults: XIO(Pump_OL)OTL(Fault); XIC(Reset_PB)XIC(Pump_OL)OTU(Fault).', 'Run_Logic: the seal-in.'],
    io: [['Start_PB', 'pbNO', 'Start'], ['Stop_PB', 'pbNC', 'Stop'], ['Pump_OL', 'sensNC', 'Overload healthy'], ['Reset_PB', 'pbNO', 'Reset'], ['Pump', 'motor', 'Pump'], ['Fault_Lamp', 'lamp', 'Fault', { color: 'red' }]],
    tags: [['Fault', 'BOOL', 'Pump fault']],
    starter: { MainRoutine: '', Faults: '', Run_Logic: '' },
    solution: { MainRoutine: 'JSR(Faults,0);\nXIO(Fault)JSR(Run_Logic,0);\nXIC(Fault)OTU(Pump);', Faults: 'XIO(Pump_OL)OTL(Fault);\nXIC(Reset_PB)XIC(Pump_OL)OTU(Fault);\nXIC(Fault)OTE(Fault_Lamp);', Run_Logic: X.seal('Start_PB', 'Stop_PB', 'Pump') },
    tests: [['Runs', 'tap Start_PB;wait 100;expect Pump=1'], ['Trip', 'tap Start_PB;wait 100;off Pump_OL;wait 100;expect Pump=0;expect Fault_Lamp=1'], ['No restart while faulted', 'off Pump_OL;wait 100;on Pump_OL;tap Start_PB;wait 100;expect Pump=0'], ['Reset then start', 'off Pump_OL;wait 100;on Pump_OL;tap Reset_PB;tap Start_PB;wait 100;expect Pump=1']] });

  A({ title: 'Station routines with shared reset', diff: 6,
    brief: 'Two weld stations. Routine Station_1: Weld_1_PB starts a 2 s weld (Weld_1 output, sealed, broken by its timer). Routine Station_2: the same with Weld_2_PB / Weld_2. A common Abort_PB in MainRoutine resets both timers and unlatches both welds... (OTE-based seal: put XIO(Abort_PB) in each seal).',
    concept: 'Parallel stations, each in its own routine.',
    hints: ['Station_1: [XIC(Weld_1_PB),XIC(Weld_1)]XIO(W1_T.DN)XIO(Abort_PB)OTE(Weld_1); XIC(Weld_1)TON(W1_T,2000,0).', 'Same for station 2.', 'Main: JSR(Station_1,0); JSR(Station_2,0);'],
    io: [['Weld_1_PB', 'pbNO', 'Weld 1'], ['Weld_2_PB', 'pbNO', 'Weld 2'], ['Abort_PB', 'pbNO', 'Abort'], ['Weld_1', 'valve', 'Weld 1'], ['Weld_2', 'valve', 'Weld 2']],
    tags: [['W1_T', 'TIMER', 'Weld 1 time'], ['W2_T', 'TIMER', 'Weld 2 time']],
    starter: { MainRoutine: '', Station_1: '', Station_2: '' },
    solution: { MainRoutine: 'JSR(Station_1,0);\nJSR(Station_2,0);', Station_1: '[XIC(Weld_1_PB),XIC(Weld_1)]XIO(W1_T.DN)XIO(Abort_PB)OTE(Weld_1);\nXIC(Weld_1)TON(W1_T,2000,0);', Station_2: '[XIC(Weld_2_PB),XIC(Weld_2)]XIO(W2_T.DN)XIO(Abort_PB)OTE(Weld_2);\nXIC(Weld_2)TON(W2_T,2000,0);' },
    tests: [['Both weld', 'tap Weld_1_PB;tap Weld_2_PB;wait 1000;expect Weld_1=1;expect Weld_2=1'], ['Timed', 'tap Weld_1_PB;wait 2300;expect Weld_1=0'], ['Abort', 'tap Weld_1_PB;tap Weld_2_PB;wait 500;tap Abort_PB;wait 100;expect Weld_1=0;expect Weld_2=0']] });

  A({ title: 'Mode routine selector by number', diff: 7,
    brief: 'Machine_Mode (HMI): 1 = Setup routine, 2 = Production routine, 3 = Cleaning routine. Each routine drives the Status_Lamp_x for its mode and the Spindle: Setup: Spindle follows Jog_PB. Production: Spindle on. Cleaning: Spindle off and Wash_Valve on. MainRoutine first clears outputs (OTU Spindle, OTU Wash_Valve), then calls the routine for the active mode.',
    concept: 'Clearing outputs before conditional routines avoids the frozen-output trap.',
    hints: ['Main: [OTU(Spindle),OTU(Wash_Valve)] - a rung with no conditions;', 'EQU(Machine_Mode,1)JSR(Setup,0) and so on.', 'In the routines use OTL/OTE as you like; Setup: XIC(Jog_PB)OTE(Spindle).'],
    io: [['Machine_Mode', 'num', 'Mode 1-3'], ['Jog_PB', 'pbNO', 'Jog'], ['Spindle', 'motor', 'Spindle'], ['Wash_Valve', 'valve', 'Wash valve']],
    starter: { MainRoutine: '', Setup: '', Production: '', Cleaning: '' },
    solution: { MainRoutine: '[OTU(Spindle),OTU(Wash_Valve)];\nEQU(Machine_Mode,1)JSR(Setup,0);\nEQU(Machine_Mode,2)JSR(Production,0);\nEQU(Machine_Mode,3)JSR(Cleaning,0);', Setup: 'XIC(Jog_PB)OTE(Spindle);', Production: 'OTL(Spindle);', Cleaning: 'OTL(Wash_Valve);' },
    tests: [['Setup jog', 'set Machine_Mode=1;press Jog_PB;wait 100;expect Spindle=1'], ['Production', 'set Machine_Mode=2;wait 100;expect Spindle=1;expect Wash_Valve=0'], ['Clean', 'set Machine_Mode=2;wait 100;set Machine_Mode=3;wait 100;expect Spindle=0;expect Wash_Valve=1'], ['Mode 0 all off', 'set Machine_Mode=3;wait 100;set Machine_Mode=0;wait 100;expect Wash_Valve=0']] });

  A({ title: 'Reusing a calculation routine', diff: 7,
    brief: 'Routine Scale_Tank scales Raw_In (0-32767) to Pct_Out (0-100). MainRoutine uses it for two tanks: MOV(Tank1_Raw,Raw_In), JSR(Scale_Tank,0), MOV(Pct_Out,Tank1_Pct), then the same for tank 2.',
    concept: 'Passing data through shared tags is how you reuse a routine (Logix also offers JSR parameters and Add-On Instructions).',
    hints: ['MOV(Tank1_Raw,Raw_In)JSR(Scale_Tank,0)MOV(Pct_Out,Tank1_Pct) in one rung.', 'Second rung for tank 2.', 'Scale_Tank: SCP(Raw_In,0,32767,0,100,Pct_Out).'],
    io: [['Tank1_Raw', 'ain', 'Tank 1 raw'], ['Tank2_Raw', 'ain', 'Tank 2 raw'], ['Tank1_Pct', 'disp', 'Tank 1 %', { real: true }], ['Tank2_Pct', 'disp', 'Tank 2 %', { real: true }]],
    tags: [['Raw_In', 'DINT', 'Routine input'], ['Pct_Out', 'REAL', 'Routine output']],
    starter: { MainRoutine: '', Scale_Tank: '' },
    solution: { MainRoutine: 'MOV(Tank1_Raw,Raw_In)JSR(Scale_Tank,0)MOV(Pct_Out,Tank1_Pct);\nMOV(Tank2_Raw,Raw_In)JSR(Scale_Tank,0)MOV(Pct_Out,Tank2_Pct);', Scale_Tank: 'SCP(Raw_In,0,32767,0,100,Pct_Out);' },
    tests: [['Two tanks', 'set Tank1_Raw=8192;set Tank2_Raw=24576;wait 100;expect Tank1_Pct~25;expect Tank2_Pct~75']] });

  A({ title: 'Disable a routine for maintenance', diff: 6,
    brief: 'Routine Packer runs the Packer_Motor while Packer_SS is on and Box_Present is on. A maintenance key Maint_KS disables the whole Packer routine; while disabled, Packer_Motor must be off and Maint_Lamp on.',
    concept: 'Skipping a routine + forcing its outputs safe.',
    hints: ['XIO(Maint_KS)JSR(Packer,0).', 'XIC(Maint_KS)[OTU(Packer_Motor),OTE(Maint_Lamp)].', 'Packer: XIC(Packer_SS)XIC(Box_Present)OTE(Packer_Motor).'],
    io: [['Maint_KS', 'sw', 'Maintenance key'], ['Packer_SS', 'sw', 'Packer on'], ['Box_Present', 'sens', 'Box present'], ['Packer_Motor', 'motor', 'Packer'], ['Maint_Lamp', 'lamp', 'Maintenance', { color: 'amber' }]],
    starter: { MainRoutine: '', Packer: '' },
    solution: { MainRoutine: 'XIO(Maint_KS)JSR(Packer,0);\nXIC(Maint_KS)[OTU(Packer_Motor),OTE(Maint_Lamp)];', Packer: 'XIC(Packer_SS)XIC(Box_Present)OTE(Packer_Motor);' },
    tests: [['Runs', 'on Packer_SS;on Box_Present;wait 100;expect Packer_Motor=1'], ['Maintenance', 'on Packer_SS;on Box_Present;wait 100;on Maint_KS;wait 100;expect Packer_Motor=0;expect Maint_Lamp=1']] });

  A({ title: 'Level 10 project: structured mixer', diff: 8,
    brief: 'Mixer program in routines. Inputs: map Start_PB, Stop_PB (N.C.), Lid_Closed into Cmd_Start, Stop_OK, Lid_OK. Control: seal Mix_Run (needs Lid_OK; stops on Stop or lid open); Mix_T (TON 8000) runs while Mix_Run; when done, unlatch... (Mix_Run seal broken by Mix_T.DN) and latch Mix_Complete; Cmd_Start clears Mix_Complete. Outputs: Mixer_Motor = Mix_Run, Done_Lamp = Mix_Complete, Lid_Lamp = NOT Lid_OK. MainRoutine calls Inputs, Control, Outputs.',
    concept: 'A small but properly structured program.',
    hints: ['Control: [XIC(Cmd_Start),XIC(Mix_Run)]XIC(Stop_OK)XIC(Lid_OK)XIO(Mix_T.DN)OTE(Mix_Run).', 'XIC(Mix_Run)TON(Mix_T,8000,0); XIC(Mix_T.DN)OTL(Mix_Complete); XIC(Cmd_Start)OTU(Mix_Complete).', 'Order of the Cmd_Start/OTU rung vs the OTL rung matters little here.'],
    io: [['Start_PB', 'pbNO', 'Start'], ['Stop_PB', 'pbNC', 'Stop'], ['Lid_Closed', 'sens', 'Lid closed'], ['Mixer_Motor', 'motor', 'Mixer'], ['Done_Lamp', 'lamp', 'Mix complete', { color: 'green' }], ['Lid_Lamp', 'lamp', 'Lid open', { color: 'amber' }]],
    tags: [['Cmd_Start', 'BOOL', 'Start cmd'], ['Stop_OK', 'BOOL', 'Stop OK'], ['Lid_OK', 'BOOL', 'Lid OK'], ['Mix_Run', 'BOOL', 'Mixing'], ['Mix_T', 'TIMER', 'Mix time'], ['Mix_Complete', 'BOOL', 'Complete']],
    starter: { MainRoutine: '', Inputs: '', Control: '', Outputs: '' },
    solution: { MainRoutine: 'JSR(Inputs,0);\nJSR(Control,0);\nJSR(Outputs,0);', Inputs: 'XIC(Start_PB)OTE(Cmd_Start);\nXIC(Stop_PB)OTE(Stop_OK);\nXIC(Lid_Closed)OTE(Lid_OK);', Control: '[XIC(Cmd_Start),XIC(Mix_Run)]XIC(Stop_OK)XIC(Lid_OK)XIO(Mix_T.DN)OTE(Mix_Run);\nXIC(Mix_Run)TON(Mix_T,8000,0);\nXIC(Cmd_Start)OTU(Mix_Complete);\nXIC(Mix_T.DN)OTL(Mix_Complete);', Outputs: 'XIC(Mix_Run)OTE(Mixer_Motor);\nXIC(Mix_Complete)OTE(Done_Lamp);\nXIO(Lid_OK)OTE(Lid_Lamp);' },
    tests: [['Lid open blocks', 'tap Start_PB;wait 100;expect Mixer_Motor=0;expect Lid_Lamp=1'], ['Mixing', 'on Lid_Closed;tap Start_PB;wait 4000;expect Mixer_Motor=1'], ['Complete', 'on Lid_Closed;tap Start_PB;wait 8300;expect Mixer_Motor=0;expect Done_Lamp=1'], ['Lid opened mid-mix', 'on Lid_Closed;tap Start_PB;wait 2000;off Lid_Closed;wait 100;expect Mixer_Motor=0;expect Done_Lamp=0']] });

  A({ title: 'Counting scans vs time', diff: 6,
    brief: 'Routine Fast is called every scan and adds 1 to Scan_Count. Routine Slow is called on a 1 s tick and copies Scan_Count into Scans_Per_Sec, then clears Scan_Count. (The simulator scans every 10 ms, so expect about 100.)',
    concept: 'Scan time and why event logic must not depend on scan counts.',
    hints: ['Main: JSR(Fast,0); XIO(Sec_T.DN)TON(Sec_T,1000,0); XIC(Sec_T.DN)JSR(Slow,0).', 'Fast: ADD(Scan_Count,1,Scan_Count).', 'Slow: MOV(Scan_Count,Scans_Per_Sec)CLR(Scan_Count).'],
    io: [['Scans_Per_Sec', 'disp', 'Scans per second']],
    tags: [['Scan_Count', 'DINT', 'Scan counter'], ['Sec_T', 'TIMER', '1 s']],
    starter: { MainRoutine: '', Fast: '', Slow: '' },
    solution: { MainRoutine: 'JSR(Fast,0);\n' + tick('Sec_T', 1000) + '\nXIC(Sec_T.DN)JSR(Slow,0);', Fast: 'ADD(Scan_Count,1,Scan_Count);', Slow: 'MOV(Scan_Count,Scans_Per_Sec)CLR(Scan_Count);' },
    tests: [['About 100', 'wait 2500;expect Scans_Per_Sec>=95;expect Scans_Per_Sec<=105']] });

  A({ title: 'Routine per alarm group', diff: 7,
    brief: 'Group alarms: routine Utility_Alarms (Low_Air, Low_Water) sets Utility_Fault (OTE, either condition). Routine Machine_Alarms (Jam, Overload) sets Machine_Fault. MainRoutine calls both, then Stack_Red lamp = Machine_Fault, Stack_Amber = Utility_Fault AND NOT Machine_Fault, Stack_Green = no faults.',
    concept: 'Summarising alarm groups into a stack light.',
    hints: ['Each alarm routine: one OR rung.', 'Stack light rungs in MainRoutine after the JSRs.', 'XIO(Utility_Fault)XIO(Machine_Fault)OTE(Stack_Green).'],
    io: [['Low_Air', 'sens', 'Low air'], ['Low_Water', 'sens', 'Low water'], ['Jam', 'sens', 'Jam'], ['Overload', 'sens', 'Overload'], ['Stack_Red', 'lamp', 'Stack red', { color: 'red' }], ['Stack_Amber', 'lamp', 'Stack amber', { color: 'amber' }], ['Stack_Green', 'lamp', 'Stack green', { color: 'green' }]],
    tags: [['Utility_Fault', 'BOOL', 'Utility fault'], ['Machine_Fault', 'BOOL', 'Machine fault']],
    starter: { MainRoutine: '', Utility_Alarms: '', Machine_Alarms: '' },
    solution: { MainRoutine: 'JSR(Utility_Alarms,0);\nJSR(Machine_Alarms,0);\nXIC(Machine_Fault)OTE(Stack_Red);\nXIC(Utility_Fault)XIO(Machine_Fault)OTE(Stack_Amber);\nXIO(Utility_Fault)XIO(Machine_Fault)OTE(Stack_Green);', Utility_Alarms: '[XIC(Low_Air),XIC(Low_Water)]OTE(Utility_Fault);', Machine_Alarms: '[XIC(Jam),XIC(Overload)]OTE(Machine_Fault);' },
    tests: [['Green', 'wait 100;expect Stack_Green=1'], ['Amber', 'on Low_Water;wait 100;expect Stack_Amber=1;expect Stack_Green=0'], ['Red wins', 'on Low_Water;on Jam;wait 100;expect Stack_Red=1;expect Stack_Amber=0']] });

  A({ title: 'Simulation routine', diff: 7,
    brief: 'For testing without hardware: routine Sim_Process simulates a tank. Every 100 ms, if Fill_Valve is on add 2 to Sim_Level; if Drain_Valve is on subtract 1. MainRoutine calls Sim_Process only while Sim_Mode_SS is on, and controls: Fill_Valve opens below 20 and closes at 80 (hysteresis on Sim_Level). Drain_Valve follows Drain_SS.',
    concept: 'Writing a process simulation routine is a real commissioning technique.',
    hints: ['Sim_Process: XIO(Sim_T.DN)TON(Sim_T,100,0); XIC(Sim_T.DN)XIC(Fill_Valve)ADD(Sim_Level,2,Sim_Level); XIC(Sim_T.DN)XIC(Drain_Valve)SUB(Sim_Level,1,Sim_Level).', 'Main: [LES(Sim_Level,20),XIC(Fill_Valve)]LES(Sim_Level,80)OTE(Fill_Valve).', 'XIC(Drain_SS)OTE(Drain_Valve); XIC(Sim_Mode_SS)JSR(Sim_Process,0).'],
    io: [['Sim_Mode_SS', 'sw', 'Simulation mode'], ['Drain_SS', 'sw', 'Drain'], ['Fill_Valve', 'valve', 'Fill valve'], ['Drain_Valve', 'valve', 'Drain valve'], ['Sim_Level', 'disp', 'Simulated level']],
    tags: [['Sim_T', 'TIMER', '100 ms']],
    starter: { MainRoutine: '', Sim_Process: '' },
    solution: { MainRoutine: '[LES(Sim_Level,20),XIC(Fill_Valve)]LES(Sim_Level,80)OTE(Fill_Valve);\nXIC(Drain_SS)OTE(Drain_Valve);\nXIC(Sim_Mode_SS)JSR(Sim_Process,0);', Sim_Process: tick('Sim_T', 100) + '\nXIC(Sim_T.DN)XIC(Fill_Valve)ADD(Sim_Level,2,Sim_Level);\nXIC(Sim_T.DN)XIC(Drain_Valve)SUB(Sim_Level,1,Sim_Level);' },
    tests: [['Fills', 'on Sim_Mode_SS;wait 2000;expect Sim_Level>20;expect Fill_Valve=1'], ['Stops at 80', 'on Sim_Mode_SS;wait 6000;expect Sim_Level=80;expect Fill_Valve=0'], ['Frozen without sim', 'wait 3000;expect Sim_Level=0']] });
})(typeof window !== 'undefined' ? window : globalThis);
