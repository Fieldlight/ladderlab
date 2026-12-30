/* LadderLab robot exercises. Each exercise works in both FANUC-style TP and KUKA-style KRL. */
(function (G) {
  'use strict';
  const R = G.LLRobot;
  const X = { levels: [], list: [] };
  const HOME = R.HOME.slice();
  const dn = (x, y, z, yaw) => ({ d: [x, y, z, yaw || 0] });
  // ---------------------------------------------------------------- cell pieces
  const TBL = () => ({ id: 'table', label: 'table', x: 725, y: 0, w: 550, d: 600, z0: 0, h: 250, kind: 'table' });
  const INF = () => ({ id: 'infeed', label: 'infeed conveyor', x: 700, y: -450, w: 600, d: 140, z0: 0, h: 250, kind: 'conveyor' });
  const OUTF = () => ({ id: 'outfeed', label: 'outfeed conveyor', x: 700, y: 450, w: 600, d: 140, z0: 0, h: 250, kind: 'conveyor', run: true });
  const BIN = () => ({ id: 'bin', label: 'reject bin', x: 300, y: 430, w: 130, d: 160, z0: 0, h: 220, kind: 'bin', bin: true, surf: 30 });
  const PAL = (x, y, w, d) => ({ id: 'pallet', label: 'pallet', x, y, w, d, z0: 250, h: 20, kind: 'pallet' });
  const OUTZ = () => ({ id: 'out', label: 'OUT', x: 550, y: 450, w: 110, d: 120 });
  const OUTS = () => [{ zone: 'out', dir: [1, 0], speed: 250, len: 400 }];
  const FEED = (o) => Object.assign({ x: 850, y: -450, di: 2, slideX: 350, slideT: 1.2, delay: 0.6, first: 0.3 }, o);
  const zone = (id, label, x, y, w, d, o) => Object.assign({ id, label, x, y, w: w || 90, d: d || 90 }, o || {});
  // common neutral points
  const PA = dn(850, -450, 400), PK = dn(850, -450, 280);           // infeed pick
  const OA = dn(550, 450, 400), OP = dn(550, 450, 280);             // outfeed place
  const BA = dn(300, 430, 430);                                     // over the reject bin
  // ---------------------------------------------------------------- program text helpers
  const FSTART = 'UFRAME_NUM=0\nUTOOL_NUM=1\nJ P[1:HOME] 100% FINE\n! write your program here\n\nJ P[1:HOME] 100% FINE\n';
  const KHEAD = ['  BAS(#INITMOV, 0)', '  $TOOL = TOOL_DATA[1]', '  $BASE = $NULLFRAME'];
  const KSTART = 'DEF MAIN()\n' + KHEAD.join('\n') + '\n  PTP HOME Vel=100 % DEFAULT\n  ; write your program here\n\n  PTP HOME Vel=100 % DEFAULT\nEND\n';
  const F = (...l) => l.join('\n') + '\n';
  const K = (decl, ...l) => 'DEF MAIN()\n' + (decl ? decl.map((d) => '  ' + d).join('\n') + '\n' : '') + KHEAD.join('\n') + '\n' + l.map((x) => '  ' + x).join('\n') + '\nEND\n';
  const KSUB = (name, args, ...l) => '\nDEF ' + name + '(' + (args || '') + ')\n' + l.map((x) => '  ' + x).join('\n') + '\nEND\n';
  // FANUC fragments
  const fPick = (a, p, extra) => ['WAIT DI[2]=ON', 'J P[' + a + '] 100% FINE', 'L P[' + p + '] 300mm/sec FINE', 'RO[1]=ON', 'WAIT RI[1]=ON', 'L P[' + a + '] 300mm/sec FINE'].concat(extra || []);
  const fPlace = (a, p, off) => ['J P[' + a + '] 100% FINE' + (off ? ' Offset,PR[' + off + ']' : ''), 'L P[' + p + '] 300mm/sec FINE' + (off ? ' Offset,PR[' + off + ']' : ''), 'RO[1]=OFF', 'WAIT 0.30(sec)', 'L P[' + a + '] 300mm/sec FINE' + (off ? ' Offset,PR[' + off + ']' : '')];
  const kPick = (a, p) => ['WAIT FOR $IN[2]', 'PTP P' + a + ' Vel=100 % PDAT1', 'LIN P' + p + ' Vel=0.3 m/s CPDAT1', '$OUT[1] = TRUE', 'WAIT FOR $IN[1]', 'LIN P' + a + ' Vel=0.3 m/s CPDAT2'];
  const kPlace = (a, p) => ['PTP ' + a + ' Vel=100 % PDAT2', 'LIN ' + p + ' Vel=0.3 m/s CPDAT3', '$OUT[1] = FALSE', 'WAIT SEC 0.3', 'LIN ' + a + ' Vel=0.3 m/s CPDAT4'];
  // ---------------------------------------------------------------- test helpers
  const T = {
    ended: { d: 'The program runs to the end and the robot is back at home', f: (S, H) => (!H.ended(S) ? 'the program did not reach the end (still at line ' + (S.line || '?') + ')' : !H.atHome(S) ? 'the robot did not finish at home' : true) },
    noDrop: { d: 'No part was dropped from a height', f: (S, H) => { const d = H.ev(S, 'drop'); return d.length ? 'a part was dropped from ' + d[0].h.toFixed(0) + ' mm - open the gripper with the part on the surface' : true; } },
  };
  function segDist(px, py, a, b) { const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy; let t = L ? ((px - a[0]) * dx + (py - a[1]) * dy) / L : 0; t = Math.max(0, Math.min(1, t)); return Math.hypot(px - a[0] - t * dx, py - a[1] - t * dy); }
  function markSegs(S) { const out = []; for (let i = 1; i < S.marks.length; i++) { const a = S.marks[i - 1], b = S.marks[i]; if (!a.up && !b.up) out.push([[a.x, a.y], [b.x, b.y]]); } return out; }
  function drawn(S, segs, tol) {
    const M = S.marks.filter((m) => !m.up);
    if (M.length < 3) return 'nothing was drawn on the table';
    const ms = markSegs(S).concat(M.map((m) => [[m.x, m.y], [m.x, m.y]]));
    for (const [a, b] of segs) {
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(2, Math.round(L / 8));
      for (let i = 0; i <= n; i++) {
        const x = a[0] + (b[0] - a[0]) * i / n, y = a[1] + (b[1] - a[1]) * i / n;
        if (!ms.some(([p, q]) => segDist(x, y, p, q) <= tol)) return 'the line is missing near (' + x.toFixed(0) + ', ' + y.toFixed(0) + ')';
      }
    }
    for (const m of M) if (!segs.some(([a, b]) => segDist(m.x, m.y, a, b) <= tol + 2)) return 'there is a stray mark at (' + m.x.toFixed(0) + ', ' + m.y.toFixed(0) + ') - the pen went off the line';
    return true;
  }
  const poly = (pts) => pts.map((p, i) => [p, pts[(i + 1) % pts.length]]);
  const frameXY = (f, x, y) => { const c = Math.cos(f.r * Math.PI / 180), s = Math.sin(f.r * Math.PI / 180); return [f.x + c * x - s * y, f.y + s * x + c * y]; };
  const vertical = (S, t, xy, z0) => {
    let last = null;
    for (const q of S.trail) { if (q[0] > t) break; if (q[3] >= z0) last = q; }
    return last && Math.hypot(last[1] - xy[0], last[2] - xy[1]) <= 6;
  };
  const outCount = (S) => S.delivered.filter((d) => d.zone === 'out').length + S.parts.filter((q) => !q.gone && q.moving).length;
  const inZ = (S, H, z, f) => H.partsIn(S, z, f).length;
  // ---------------------------------------------------------------- registry
  let L = null;
  function level(n, title, intro) { L = { n, title, intro, ex: [] }; X.levels.push(L); }
  function ex(o) { o.level = L.n; o.cell = o.cell || {}; L.ex.push(o); X.list.push(o); }
  // ======================================================================
  level(1, 'Teach Pendant & Jogging', 'Move the robot by hand with the teach pendant: joint jogging, world (Cartesian) jogging and the gripper.');
  ex({
    id: 'R1.1', title: 'Jog the axes', live: true,
    scen: 'Before you write programs you must be able to move the robot by hand. In [[JOINT||AXES]] mode each jog key turns one axis.',
    concept: 'Joint jogging: each key turns one motor. Watch the axis readout on the pendant while you hold a key.',
    task: ['On the Pendant tab choose the [[JOINT||AXES]] coordinate system.', 'Jog [[J1||A1]] to +45\u00b0, [[J2||A2]] to +20\u00b0 and [[J3||A3]] to -10\u00b0 (\u00b12\u00b0 each).', 'Press Submit to Grader (the live robot is checked).'],
    hints: ['Hold the + / - buttons next to each axis. A lower jog speed (10%) makes it easier to stop exactly.', 'The current axis values are shown next to the buttons.'],
    cell: { boxes: [TBL()] },
    tests: [{ d: '[[J1||A1]] = 45\u00b0, [[J2||A2]] = 20\u00b0, [[J3||A3]] = -10\u00b0 (\u00b12\u00b0)', f: (S) => { const w = [45, 20, -10]; for (let i = 0; i < 3; i++) if (Math.abs(S.j[i] - w[i]) > 2) return 'axis ' + (i + 1) + ' is at ' + S.j[i].toFixed(1) + '\u00b0'; return true; } }],
    solve: (S) => { S.j = [45, 20, -10, 0, -90, 0]; },
  });
  ex({
    id: 'R1.2', title: 'Touch the target', live: true,
    scen: 'A red cone stands on the table. Bring the tip of the gripper (the TCP) exactly onto the tip of the cone.',
    concept: 'Cartesian jogging: in WORLD mode the X, Y and Z keys move the tool point in straight lines and the robot works out the axes for you.',
    task: ['Choose the WORLD coordinate system.', 'Jog X, Y and Z until the TCP is within 6 mm of the cone tip (the distance is shown on the pendant).', 'Submit to Grader.'],
    hints: ['Move above the cone first, then come straight down with -Z.', 'Use 10% or 1% jog speed for the last few millimetres. If you go too low the gripper will hit the table.'],
    cell: { boxes: [TBL()], targets: [{ id: 'T', x: 800, y: -150, z: 320, label: 'target' }] },
    tests: [{ d: 'The TCP is within 6 mm of the cone tip', f: (S) => { const p = S.physTip('grip'); const d = Math.hypot(p[0] - 800, p[1] + 150, p[2] - 320); return d <= 6 ? true : 'the TCP is ' + d.toFixed(1) + ' mm away'; } }],
    solve: (S) => { const r = R.ik(R.fmul(R.poseF({ x: 800, y: -150, z: 320, w: 180, p: 0, r: 0 }), R.finv(R.toolInFlange('fanuc', { z: 150 }))), S.j); S.j = r.j; },
  });
  ex({
    id: 'R1.3', title: 'Pick up a part by hand', live: true,
    scen: 'Jog the gripper around the blue part and close it so the part is held.',
    concept: 'The gripper fingers close around the part. The TCP must be centred over the part and about 20 mm below its top surface.',
    task: ['Jog above the part, then down until the fingers are around it (the pendant shows "part between fingers").', 'Close the gripper with the Gripper button on the pendant.', 'Lift the part a little and Submit.'],
    hints: ['Centre the TCP within 12 mm of the part centre.', 'If you come down too far you will crash into the part - Reset the alarm and jog up.'],
    cell: { boxes: [TBL()], parts: [{ x: 700, y: 0 }] },
    tests: [{ d: 'The part is held in the gripper', f: (S) => (S.grip.held ? true : 'the gripper is not holding the part') }],
    solve: (S) => { S.j = R.ik(R.fmul(R.poseF({ x: 700, y: 0, z: 280, w: 180, p: 0, r: 0 }), R.finv(R.toolInFlange('fanuc', { z: 150 }))), S.j).j; S.setGrip(true); for (let i = 0; i < 30; i++) S.tick(0.02); },
  });
  ex({
    id: 'R1.4', title: 'Move a part by hand', live: true,
    scen: 'Carry the part from its spot to the square marked B and put it down gently.',
    concept: 'Open the gripper only when the part sits on the table, otherwise it drops.',
    task: ['Pick the part up as in the previous exercise.', 'Jog it over square B and lower it onto the table.', 'Open the gripper, jog up, then Submit.'],
    hints: ['Lift the part well clear of the table before moving sideways.', 'Lower until the part touches the table, then open.'],
    cell: { boxes: [TBL()], parts: [{ x: 650, y: -150 }], zones: [zone('B', 'B', 650, 150)] },
    tests: [{ d: 'The part is in square B', f: (S, H) => (inZ(S, H, 'B') ? true : 'there is no part in square B') }, T.noDrop, { d: 'The gripper is open', f: (S) => (S.grip.held ? 'the gripper is still holding the part' : true) }],
    solve: (S) => {
      const go = (x, y, z) => { S.j = R.ik(R.fmul(R.poseF({ x, y, z, w: 180, p: 0, r: 0 }), R.finv(R.toolInFlange('fanuc', { z: 150 }))), S.j).j; S.tick(0.02); };
      go(650, -150, 400); go(650, -150, 280); S.setGrip(true); for (let i = 0; i < 30; i++) S.tick(0.02); go(650, -150, 400); go(650, 150, 400); go(650, 150, 280); S.setGrip(false); for (let i = 0; i < 30; i++) S.tick(0.02); go(650, 150, 400);
    },
  });
  // ======================================================================
  level(2, 'First Programs: Motion', 'Write motion instructions: joint moves, linear moves, circles, and the difference between stopping (FINE) and blending (CNT).');
  ex({
    id: 'R2.1', title: 'Joint moves',
    scen: 'Make the robot move from home to {P2}, then to {P3}, then back home. The points are already taught.',
    concept: '[[J P[n] 100% FINE is a joint move: all axes start and stop together and the tool path is a curve. 100% is the joint speed.||PTP Pn Vel=100 % PDATn is a point-to-point (joint) move: all axes start and stop together and the tool path is a curve.]]',
    task: ['Between the two home lines add a joint move to {P2} and then one to {P3}.', 'Run it (Run button) and watch the 3D view.', 'Submit to Grader.'],
    hints: ['[[J P[2] 100% FINE]||PTP P2 Vel=100 % PDAT1]]'.replace(']||', '||'), 'The Positions tab lists the taught points.'],
    cell: { boxes: [TBL()] },
    pts: [[1, 'HOME', { j: HOME }], [2, 'LEFT', dn(650, -200, 500)], [3, 'RIGHT', dn(650, 200, 500)]],
    sol: { fanuc: F('UFRAME_NUM=0', 'UTOOL_NUM=1', 'J P[1:HOME] 100% FINE', 'J P[2:LEFT] 100% FINE', 'J P[3:RIGHT] 100% FINE', 'J P[1:HOME] 100% FINE'), kuka: K(null, 'PTP HOME Vel=100 % DEFAULT', 'PTP P2 Vel=100 % PDAT1', 'PTP P3 Vel=100 % PDAT2', 'PTP HOME Vel=100 % DEFAULT') },
    tests: [{ d: 'The robot visits {P2} and then {P3}', f: (S, H) => { const k = H.visited(S.trail, [[650, -200, 500], [650, 200, 500]], 2); return k === 2 ? true : k === 1 ? 'it reached {P2} but not {P3} afterwards' : 'it never reached {P2}'; } }, T.ended],
  });
  const SQ = [[600, -100], [800, -100], [800, 100], [600, 100]];
  ex({
    id: 'R2.2', title: 'Linear moves - draw a square',
    scen: 'The robot holds a pen. Draw the square marked on the table: the pen must stay on the lines.',
    concept: '[[L P[n] 200mm/sec FINE is a linear move: the tool point moves in a straight line at that speed.||LIN Pn Vel=0.2 m/s CPDATn is a linear move: the tool point moves in a straight line at that speed.]] A joint move between two corners would curve and leave the line (or dig the pen into the table).',
    task: ['Move with a joint move to {P6} (above the first corner).', 'Go down with a linear move to {P2}, then draw linear moves {P3}, {P4}, {P5} and back to {P2}.', 'Go up to {P6} with a linear move, then home.'],
    hints: ['Use 200 mm/sec (0.2 m/s) for drawing.', 'The pen tip is the tool point: corners {P2}-{P5} are on the table surface.'],
    cell: { tool: 'pen', boxes: [TBL()], zones: [zone('SQ', '', 700, 0, 200, 200, { outline: true })] },
    pts: [[1, 'HOME', { j: HOME }], [2, 'CORNER 1', dn(600, -100, 250)], [3, 'CORNER 2', dn(800, -100, 250)], [4, 'CORNER 3', dn(800, 100, 250)], [5, 'CORNER 4', dn(600, 100, 250)], [6, 'ABOVE 1', dn(600, -100, 320)]],
    sol: {
      fanuc: F('UFRAME_NUM=0', 'UTOOL_NUM=1', 'J P[1:HOME] 100% FINE', 'J P[6:ABOVE 1] 100% FINE', 'L P[2:CORNER 1] 200mm/sec FINE', 'L P[3:CORNER 2] 200mm/sec FINE', 'L P[4:CORNER 3] 200mm/sec FINE', 'L P[5:CORNER 4] 200mm/sec FINE', 'L P[2:CORNER 1] 200mm/sec FINE', 'L P[6:ABOVE 1] 200mm/sec FINE', 'J P[1:HOME] 100% FINE'),
      kuka: K(null, 'PTP HOME Vel=100 % DEFAULT', 'PTP P6 Vel=100 % PDAT1', 'LIN P2 Vel=0.2 m/s CPDAT1', 'LIN P3 Vel=0.2 m/s CPDAT2', 'LIN P4 Vel=0.2 m/s CPDAT3', 'LIN P5 Vel=0.2 m/s CPDAT4', 'LIN P2 Vel=0.2 m/s CPDAT5', 'LIN P6 Vel=0.2 m/s CPDAT6', 'PTP HOME Vel=100 % DEFAULT'),
    },
    tests: [{ d: 'The square is drawn and the pen stayed on the lines', f: (S) => drawn(S, poly(SQ), 3) }, T.ended],
  });
  ex({
    id: 'R2.3', title: 'Teach your own points',
    scen: 'Three cones stand on the table. Teach a point at the tip of each cone and write a program that touches them in the order 1, 2, 3 and returns home.',
    concept: 'Teaching: jog the robot to a place, then record it. [[POINT adds a new motion line with a new P[n]; TOUCHUP stores the current position into the P[] of the line under the cursor.||Record adds a new motion line with a new point; Touch Up stores the current position into the point of the line under the cursor.]]',
    task: ['Jog the TCP onto cone 1 and press [[POINT||Record]] on the pendant (it inserts a motion line).', 'Do the same for cones 2 and 3.', 'Make sure the program ends at home, run it, then Submit.'],
    hints: ['Put the editor cursor on the line where the new motion should be inserted.', 'Tolerance is 6 mm. If a point is a little off, jog to it again and use [[TOUCHUP||Touch Up]] on that line.', 'Approach from above to avoid knocking the cones (they are soft here, but on a real cell they would not be).'],
    cell: { boxes: [TBL()], targets: [{ id: '1', x: 620, y: -180, z: 320, label: '1' }, { id: '2', x: 860, y: 0, z: 320, label: '2' }, { id: '3', x: 620, y: 180, z: 320, label: '3' }] },
    pts: [[1, 'HOME', { j: HOME }]],
    solPts: [[2, 'CONE 1', dn(620, -180, 320)], [3, 'CONE 2', dn(860, 0, 320)], [4, 'CONE 3', dn(620, 180, 320)]],
    sol: { fanuc: F('UFRAME_NUM=0', 'UTOOL_NUM=1', 'J P[1:HOME] 100% FINE', 'J P[2] 100% FINE', 'J P[3] 100% FINE', 'J P[4] 100% FINE', 'J P[1:HOME] 100% FINE'), kuka: K(null, 'PTP HOME Vel=100 % DEFAULT', 'PTP P2 Vel=100 % PDAT1', 'PTP P3 Vel=100 % PDAT2', 'PTP P4 Vel=100 % PDAT3', 'PTP HOME Vel=100 % DEFAULT') },
    tests: [{ d: 'The TCP touches cone 1, then 2, then 3 (within 6 mm)', f: (S, H) => { const k = H.visited(S.trail, [[620, -180, 320], [860, 0, 320], [620, 180, 320]], 6); return k === 3 ? true : 'cone ' + (k + 1) + ' was not touched (in order)'; } }, T.ended],
  });
  const CIR = { x: 720, y: 0, r: 90 };
  ex({
    id: 'R2.4', title: 'Circular moves',
    scen: 'Draw the circle marked on the table with the pen, using two half-circle moves.',
    concept: '[[C P[via] P[end] speed FINE moves on a circle through three points: where the robot is now, the via point and the end point.||CIRC Paux, Pend moves on a circle through three points: where the robot is now, the auxiliary point and the end point.]] One circular move can do up to a half circle; a full circle needs two.',
    task: ['Joint move to {P6} above the start point, linear move down to {P2}.', 'Circular move via {P3} to {P4}, then via {P5} back to {P2}, at 150 mm/s.', 'Linear move up to {P6} and go home.'],
    hints: ['[[C P[3] P[4] 150mm/sec FINE||CIRC P3, P4 Vel=0.15 m/s CPDAT1]]'],
    cell: { tool: 'pen', boxes: [TBL()], zones: [zone('C', '', CIR.x, CIR.y, 180, 180, { circle: CIR.r })] },
    pts: [[1, 'HOME', { j: HOME }], [2, 'START', dn(630, 0, 250)], [3, 'VIA 1', dn(720, -90, 250)], [4, 'HALF', dn(810, 0, 250)], [5, 'VIA 2', dn(720, 90, 250)], [6, 'ABOVE', dn(630, 0, 320)]],
    sol: {
      fanuc: F('UFRAME_NUM=0', 'UTOOL_NUM=1', 'J P[1:HOME] 100% FINE', 'J P[6:ABOVE] 100% FINE', 'L P[2:START] 150mm/sec FINE', 'C P[3:VIA 1]', ':  P[4:HALF] 150mm/sec FINE', 'C P[5:VIA 2]', ':  P[2:START] 150mm/sec FINE', 'L P[6:ABOVE] 150mm/sec FINE', 'J P[1:HOME] 100% FINE'),
      kuka: K(null, 'PTP HOME Vel=100 % DEFAULT', 'PTP P6 Vel=100 % PDAT1', 'LIN P2 Vel=0.15 m/s CPDAT1', 'CIRC P3, P4 Vel=0.15 m/s CPDAT2', 'CIRC P5, P2 Vel=0.15 m/s CPDAT3', 'LIN P6 Vel=0.15 m/s CPDAT4', 'PTP HOME Vel=100 % DEFAULT'),
    },
    tests: [{ d: 'The circle is drawn', f: (S) => { const segs = []; for (let i = 0; i < 48; i++) { const a = i / 48 * 2 * Math.PI, b = (i + 1) / 48 * 2 * Math.PI; segs.push([[CIR.x + CIR.r * Math.cos(a), CIR.y + CIR.r * Math.sin(a)], [CIR.x + CIR.r * Math.cos(b), CIR.y + CIR.r * Math.sin(b)]]); } return drawn(S, segs, 3); } }, T.ended],
  });
  const W4 = [[560, -220, 500], [890, -220, 500], [890, 220, 500], [560, 220, 500]];
  ex({
    id: 'R2.5', title: 'FINE or CNT - cycle time',
    scen: 'The robot must go once round the pillar through {P2}, {P3}, {P4}, {P5} and back to {P2}, then home - in less than 5.0 seconds. With FINE it stops at every corner and is too slow.',
    concept: '[[FINE: the robot stops exactly on the point. CNT0-CNT100: it does not stop and rounds the corner (CNT100 = biggest rounding).||Without approximation the robot stops exactly on the point. With C_DIS / CONT it does not stop and rounds the corner.]] Use FINE where you must be exact (pick and place points) and [[CNT||CONT]] for points that only steer the path.',
    task: ['Program the loop with linear moves at 500 mm/s.', 'Change the corner points to [[CNT100||CONT (C_DIS)]] so the robot does not stop.', 'The total program time must be under 5.0 s and the robot must not touch the pillar.'],
    hints: ['[[L P[3] 500mm/sec CNT100||LIN P3 Vel=0.5 m/s CPDAT2 C_DIS]]', 'The last point before home can stay FINE.'],
    cell: { boxes: [TBL(), { id: 'pillar', label: 'pillar', x: 725, y: 0, w: 120, d: 120, z0: 250, h: 200, kind: 'block' }] },
    pts: [[1, 'HOME', { j: HOME }], [2, 'W1', dn(...W4[0])], [3, 'W2', dn(...W4[1])], [4, 'W3', dn(...W4[2])], [5, 'W4', dn(...W4[3])]],
    start: {
      fanuc: F('UFRAME_NUM=0', 'UTOOL_NUM=1', 'J P[1:HOME] 100% FINE', 'J P[2:W1] 100% FINE', 'L P[3:W2] 500mm/sec FINE', 'L P[4:W3] 500mm/sec FINE', 'L P[5:W4] 500mm/sec FINE', 'L P[2:W1] 500mm/sec FINE', 'J P[1:HOME] 100% FINE'),
      kuka: K(null, 'PTP HOME Vel=100 % DEFAULT', 'PTP P2 Vel=100 % PDAT1', 'LIN P3 Vel=0.5 m/s CPDAT1', 'LIN P4 Vel=0.5 m/s CPDAT2', 'LIN P5 Vel=0.5 m/s CPDAT3', 'LIN P2 Vel=0.5 m/s CPDAT4', 'PTP HOME Vel=100 % DEFAULT'),
    },
    sol: {
      fanuc: F('UFRAME_NUM=0', 'UTOOL_NUM=1', 'J P[1:HOME] 100% FINE', 'J P[2:W1] 100% FINE', 'L P[3:W2] 500mm/sec CNT100', 'L P[4:W3] 500mm/sec CNT100', 'L P[5:W4] 500mm/sec CNT100', 'L P[2:W1] 500mm/sec CNT100', 'J P[1:HOME] 100% FINE'),
      kuka: K(null, 'PTP HOME Vel=100 % DEFAULT', 'PTP P2 Vel=100 % PDAT1', 'LIN P3 CONT Vel=0.5 m/s CPDAT1', 'LIN P4 CONT Vel=0.5 m/s CPDAT2', 'LIN P5 CONT Vel=0.5 m/s CPDAT3', 'LIN P2 CONT Vel=0.5 m/s CPDAT4', 'PTP HOME Vel=100 % DEFAULT'),
    },
    tests: [
      { d: 'The robot goes round all four corners (within 130 mm)', f: (S, H) => { const k = H.visited(S.trail, W4.concat([W4[0]]), 130); return k === 5 ? true : 'corner ' + (k % 4 + 1) + ' was missed'; } },
      { d: 'Total program time under 5.0 s', f: (S) => (S.endT !== undefined && S.endT - S.runStart < 5.0 ? true : 'it took ' + ((S.endT || S.t) - S.runStart).toFixed(2) + ' s') }, T.ended],
  });
  // ======================================================================
  level(3, 'Gripper: Pick and Place', 'Open and close the gripper, wait for it, approach and retreat safely, and use offsets.');
  const AB = { boxes: [TBL()], parts: [{ x: 650, y: -150 }], zones: [zone('A', 'A', 650, -150), zone('B', 'B', 650, 150)] };
  const ABpts = [[1, 'HOME', { j: HOME }], [2, 'ABOVE A', dn(650, -150, 400)], [3, 'PICK A', dn(650, -150, 280)], [4, 'ABOVE B', dn(650, 150, 400)], [5, 'PLACE B', dn(650, 150, 280)]];
  const fAB = (w) => F('UFRAME_NUM=0', 'UTOOL_NUM=1', 'RO[1]=OFF', 'J P[1:HOME] 100% FINE', 'J P[2:ABOVE A] 100% FINE', 'L P[3:PICK A] 300mm/sec FINE', 'RO[1]=ON', w, 'L P[2:ABOVE A] 300mm/sec FINE', 'J P[4:ABOVE B] 100% FINE', 'L P[5:PLACE B] 300mm/sec FINE', 'RO[1]=OFF', 'WAIT 0.50(sec)', 'L P[4:ABOVE B] 300mm/sec FINE', 'J P[1:HOME] 100% FINE');
  const kAB = (w) => K(null, '$OUT[1] = FALSE', 'PTP HOME Vel=100 % DEFAULT', 'PTP P2 Vel=100 % PDAT1', 'LIN P3 Vel=0.3 m/s CPDAT1', '$OUT[1] = TRUE', w, 'LIN P2 Vel=0.3 m/s CPDAT2', 'PTP P4 Vel=100 % PDAT2', 'LIN P5 Vel=0.3 m/s CPDAT3', '$OUT[1] = FALSE', 'WAIT SEC 0.5', 'LIN P4 Vel=0.3 m/s CPDAT4', 'PTP HOME Vel=100 % DEFAULT');
  ex({
    id: 'R3.1', title: 'Pick and place',
    scen: 'Move the part from A to B. All points are taught: above A {P2}, pick {P3}, above B {P4}, place {P5}.',
    concept: 'The gripper is output {GRIP}: {ON} closes it, {OFF} opens it. It takes about 0.3 s to close, so wait before moving away. Approach and leave the part with slow linear moves.',
    task: ['Make sure the gripper is open at the start ({GRIP}={OFF}).', 'Joint move above A, linear down to pick, close the gripper, wait 0.5 s, linear back up.', 'Joint move above B, linear down, open the gripper, wait, linear up, home.'],
    hints: ['[[RO[1]=ON then WAIT 0.50(sec)||$OUT[1] = TRUE then WAIT SEC 0.5]]', 'Use 300 mm/s for the moves near the part.'],
    cell: AB, pts: ABpts,
    sol: { fanuc: fAB('WAIT 0.50(sec)'), kuka: kAB('WAIT SEC 0.5') },
    tests: [{ d: 'The part is in square B', f: (S, H) => (inZ(S, H, 'B') ? true : 'square B is empty') }, T.noDrop, T.ended],
  });
  ex({
    id: 'R3.2', title: 'Wait for the gripper signal',
    scen: 'This gripper is slower and its time changes with air pressure. A fixed wait is not safe: wait for the "part gripped" input {GRIPPED} instead.',
    concept: 'Feedback: wait for a sensor instead of a fixed time. [[WAIT RI[1]=ON||WAIT FOR $IN[1]]] continues only when the gripper reports that it holds the part.',
    task: ['Write the same pick and place as before.', 'After closing the gripper, wait for {GRIPPED} instead of a fixed time.', 'Submit - the grader uses a slow gripper (1.2 s).'],
    hints: ['If you move away too early the fingers close on nothing and the part stays behind.'],
    cell: Object.assign({}, AB, { gripTime: 1.2 }), pts: ABpts,
    sol: { fanuc: fAB('WAIT RI[1]=ON'), kuka: kAB('WAIT FOR $IN[1]') },
    tests: [{ d: 'The part is in square B', f: (S, H) => (inZ(S, H, 'B') ? true : 'square B is empty - did the robot leave before the gripper was closed?') }, T.noDrop, T.ended],
  });
  ex({
    id: 'R3.3', title: 'Approach with an offset',
    scen: 'Only the pick point {P3} and place point {P5} are taught. Make the robot approach and leave each point 120 mm straight above it, without teaching extra points.',
    concept: '[[Offset,PR[1] adds the values in PR[1] (here Z = 120) to a position: J P[3] 100% FINE Offset,PR[1] goes 120 mm above P[3].||Copy the point into a variable and change one coordinate: APP = P3 and APP.Z = P3.Z + 120, then move to APP. LIN_REL {Z 120} moves 120 mm up from where the robot is now.]]',
    task: ['Approach 120 mm above {P3}, go down, grip, and go back up.', 'Do the same at {P5} to place.', 'The approach and retreat must be straight up and down.'],
    hints: ['[[PR[1] already holds X=0 Y=0 Z=120 (see the Registers tab).||Declare DECL E6POS APP at the top of the DEF.]]'],
    cell: AB, pts: [[1, 'HOME', { j: HOME }], [3, 'PICK A', dn(650, -150, 280)], [5, 'PLACE B', dn(650, 150, 280)]],
    prs: { 1: { x: 0, y: 0, z: 120, w: 0, p: 0, r: 0 } },
    sol: {
      fanuc: F('UFRAME_NUM=0', 'UTOOL_NUM=1', 'RO[1]=OFF', 'J P[1:HOME] 100% FINE', 'J P[3:PICK A] 100% FINE Offset,PR[1]', 'L P[3:PICK A] 300mm/sec FINE', 'RO[1]=ON', 'WAIT RI[1]=ON', 'L P[3:PICK A] 300mm/sec FINE Offset,PR[1]', 'J P[5:PLACE B] 100% FINE Offset,PR[1]', 'L P[5:PLACE B] 300mm/sec FINE', 'RO[1]=OFF', 'WAIT 0.50(sec)', 'L P[5:PLACE B] 300mm/sec FINE Offset,PR[1]', 'J P[1:HOME] 100% FINE'),
      kuka: K(['DECL E6POS APP'], '$OUT[1] = FALSE', 'PTP HOME Vel=100 % DEFAULT', 'APP = P3', 'APP.Z = P3.Z + 120', 'PTP APP', 'LIN P3 Vel=0.3 m/s CPDAT1', '$OUT[1] = TRUE', 'WAIT FOR $IN[1]', 'LIN_REL {Z 120}', 'APP = P5', 'APP.Z = P5.Z + 120', 'PTP APP', 'LIN P5 Vel=0.3 m/s CPDAT2', '$OUT[1] = FALSE', 'WAIT SEC 0.5', 'LIN_REL {Z 120}', 'PTP HOME Vel=100 % DEFAULT'),
    },
    tests: [
      { d: 'The part is in square B', f: (S, H) => (inZ(S, H, 'B') ? true : 'square B is empty') },
      { d: 'The robot comes straight down onto the part (from 100+ mm above)', f: (S, H) => { const g = H.ev(S, 'grip')[0]; if (!g) return 'the part was never gripped'; return vertical(S, g.t, [650, -150], 380) ? true : 'the approach to the pick point is not straight down'; } },
      { d: 'The robot comes straight down to the place point', f: (S, H) => { const g = H.ev(S, 'release')[0]; if (!g) return 'the part was never released'; return vertical(S, g.t, [650, 150], 380) ? true : 'the approach to the place point is not straight down'; } },
      T.ended],
  });
  const ST = { boxes: [TBL(), INF()], feeders: [FEED({ count: 3 })], zones: [zone('B', 'B', 650, 150)] };
  ex({
    id: 'R3.4', title: 'Stack three parts',
    scen: 'Parts arrive one at a time on the infeed conveyor; {DI2} is on when a part is at the pick point. Stack three parts on top of each other in square B.',
    concept: 'Calculated positions: each layer is 50 mm higher. [[Keep the layer number in R[1] and put R[1]*50 into the Z element of an offset: PR[2,3]=R[1]*50, then use Offset,PR[2].||Keep the layer in an INT variable, copy the place point and add LAYER*50 to its Z.]]',
    task: ['Repeat 3 times: wait for {DI2}, pick the part ({P2} above, {P3} pick).', 'Place it at {P5} raised by 50 mm per layer (approach from {P4}).', 'Go home at the end.'],
    hints: ['[[FOR R[1]=0 TO 2 ... ENDFOR. PR[2] is all zeros at the start.||FOR LAYER = 0 TO 2 ... ENDFOR, with DECL INT LAYER and DECL E6POS DROP.]]', 'Release the part when it sits on the one below - otherwise it drops.'],
    cell: ST, pts: [[1, 'HOME', { j: HOME }], [2, 'ABOVE PICK', PA], [3, 'PICK', PK], [4, 'ABOVE STACK', dn(650, 150, 450)], [5, 'STACK BASE', dn(650, 150, 280)]],
    prs: { 2: { x: 0, y: 0, z: 0, w: 0, p: 0, r: 0 } },
    sol: {
      fanuc: F('UFRAME_NUM=0', 'UTOOL_NUM=1', 'RO[1]=OFF', 'J P[1:HOME] 100% FINE', 'FOR R[1]=0 TO 2', ...fPick(2, 3), 'PR[2,3]=R[1]*50', 'J P[4:ABOVE STACK] 100% FINE', 'L P[5:STACK BASE] 300mm/sec FINE Offset,PR[2]', 'RO[1]=OFF', 'WAIT 0.30(sec)', 'L P[4:ABOVE STACK] 300mm/sec FINE', 'ENDFOR', 'J P[1:HOME] 100% FINE'),
      kuka: K(['DECL INT LAYER', 'DECL E6POS DROP'], '$OUT[1] = FALSE', 'PTP HOME Vel=100 % DEFAULT', 'FOR LAYER = 0 TO 2', ...kPick(2, 3), '  DROP = P5', '  DROP.Z = P5.Z + LAYER * 50', ...kPlace('P4', 'DROP'), 'ENDFOR', 'PTP HOME Vel=100 % DEFAULT'),
    },
    tests: [{ d: 'Three parts are stacked in B', f: (S, H) => { const p = H.partsIn(S, 'B'); if (p.length < 3) return p.length + ' part(s) in B'; const zs = p.map((q) => Math.round(q.z)).sort((a, b) => a - b); return zs.join() === '250,300,350' ? true : 'the parts are not on top of each other (heights ' + zs.join(', ') + ')'; } }, T.noDrop, T.ended],
  });
  // ======================================================================
  level(4, 'Program Flow', 'Loops and counters, IF decisions on inputs, subprograms, and multi-way branches.');
  const LOOPC = (cnt, seq) => ({ boxes: [INF(), OUTF(), BIN()], feeders: [FEED({ count: cnt, seq, badDi: seq ? 3 : 0 })], zones: [OUTZ()], outs: OUTS() });
  const LPts = [[1, 'HOME', { j: HOME }], [2, 'ABOVE PICK', PA], [3, 'PICK', PK], [4, 'ABOVE OUT', OA], [5, 'PLACE OUT', OP]];
  ex({
    id: 'R4.1', title: 'Loop with a counter',
    scen: 'Move exactly 5 parts from the infeed conveyor to the outfeed conveyor, then go home and stop. More parts keep arriving - the robot must count.',
    concept: '[[A register R[n] holds a number. Count with R[1]=R[1]+1 and loop with LBL[1] ... IF R[1]<5,JMP LBL[1] (or FOR R[1]=1 TO 5 ... ENDFOR).||An INT variable holds a number. FOR COUNT = 1 TO 5 ... ENDFOR repeats a block 5 times.]]',
    task: ['Repeat 5 times: wait for {DI2}, pick at {P3}, place on the outfeed at {P5}.', 'Then go home - the program must end.'],
    hints: ['[[R[1]=0 before the loop. LBL[1] at the top, R[1]=R[1]+1 and IF R[1]<5,JMP LBL[1] at the bottom.||DECL INT COUNT at the top of the DEF.]]'],
    cell: LOOPC(8), pts: LPts,
    sol: {
      fanuc: F('UFRAME_NUM=0', 'UTOOL_NUM=1', 'RO[1]=OFF', 'J P[1:HOME] 100% FINE', 'R[1]=0', 'LBL[1]', ...fPick(2, 3), ...fPlace(4, 5), 'R[1]=R[1]+1', 'IF R[1]<5,JMP LBL[1]', 'J P[1:HOME] 100% FINE'),
      kuka: K(['DECL INT COUNT'], '$OUT[1] = FALSE', 'PTP HOME Vel=100 % DEFAULT', 'FOR COUNT = 1 TO 5', ...kPick(2, 3).map((x) => '  ' + x), ...kPlace('P4', 'P5').map((x) => '  ' + x), 'ENDFOR', 'PTP HOME Vel=100 % DEFAULT'),
    },
    grade: { tMax: 120 },
    tests: [{ d: 'Exactly 5 parts were put on the outfeed', f: (S) => { const n = outCount(S); return n === 5 ? true : n + ' parts were put on the outfeed'; } }, T.noDrop, T.ended],
  });
  const GB = [{}, { bad: true, color: 'red' }, {}, {}, { bad: true, color: 'red' }, {}];
  ex({
    id: 'R4.2', title: 'Good part or reject',
    scen: 'A sensor at the pick point turns {DI3} on when the part is bad (red). Good parts go on the outfeed conveyor; bad parts are dropped into the reject bin from {P6}. 6 parts in total.',
    concept: '[[IF DI[3]=ON,JMP LBL[20] jumps to another part of the program when the input is on.||IF $IN[3] THEN ... ELSE ... ENDIF runs one block or the other.]] Read the sensor before you pick - once the part is gone the input is off.',
    task: ['Repeat 6 times: wait for {DI2}, check {DI3}, pick the part.', 'If it was bad: move to {P6} over the bin and open the gripper (dropping into the bin is fine).', 'If it was good: place it on the outfeed at {P5}. Go home at the end.'],
    hints: ['[[Remember the result in a register: R[2]=DI[3] before picking, then IF R[2]=1,JMP LBL[20].||Store it: DECL BOOL BAD, BAD = $IN[3] before picking.]]'],
    cell: LOOPC(6, GB), pts: LPts.concat([[6, 'OVER BIN', BA]]),
    sol: {
      fanuc: F('UFRAME_NUM=0', 'UTOOL_NUM=1', 'RO[1]=OFF', 'J P[1:HOME] 100% FINE', 'FOR R[1]=1 TO 6', 'WAIT DI[2]=ON', 'R[2]=DI[3]', 'J P[2:ABOVE PICK] 100% FINE', 'L P[3:PICK] 300mm/sec FINE', 'RO[1]=ON', 'WAIT RI[1]=ON', 'L P[2:ABOVE PICK] 300mm/sec FINE', 'IF R[2]=1,JMP LBL[20]', ...fPlace(4, 5), 'JMP LBL[30]', 'LBL[20:REJECT]', 'J P[6:OVER BIN] 100% FINE', 'RO[1]=OFF', 'WAIT 0.30(sec)', 'LBL[30]', 'ENDFOR', 'J P[1:HOME] 100% FINE'),
      kuka: K(['DECL INT N', 'DECL BOOL BAD'], '$OUT[1] = FALSE', 'PTP HOME Vel=100 % DEFAULT', 'FOR N = 1 TO 6', '  WAIT FOR $IN[2]', '  BAD = $IN[3]', '  PTP P2 Vel=100 % PDAT1', '  LIN P3 Vel=0.3 m/s CPDAT1', '  $OUT[1] = TRUE', '  WAIT FOR $IN[1]', '  LIN P2 Vel=0.3 m/s CPDAT2', '  IF BAD THEN', '    PTP P6 Vel=100 % PDAT3', '    $OUT[1] = FALSE', '    WAIT SEC 0.3', '  ELSE', ...kPlace('P4', 'P5').map((x) => '    ' + x), '  ENDIF', 'ENDFOR', 'PTP HOME Vel=100 % DEFAULT'),
    },
    grade: { tMax: 120 },
    tests: [
      { d: 'The 4 good parts went to the outfeed', f: (S) => { const g = S.delivered.filter((d) => !d.bad).length + S.parts.filter((q) => q.moving && !q.bad && !q.gone).length; return g === 4 ? true : g + ' good parts reached the outfeed'; } },
      { d: 'No bad part went to the outfeed', f: (S) => ((S.delivered.some((d) => d.bad) || S.parts.some((q) => q.moving && q.bad && !q.gone)) ? 'a bad part was sent to the outfeed' : true) },
      { d: 'The 2 bad parts are in the reject bin', f: (S) => { const n = S.parts.filter((q) => q.inBin && q.bad && !q.gone).length; return n === 2 ? true : n + ' bad parts in the bin'; } }, T.ended],
  });
  ex({
    id: 'R4.3', title: 'Subprograms',
    scen: 'Split the job into small programs: PICK takes a part from the infeed, PLACE puts it on the outfeed, MAIN calls them 3 times.',
    concept: '[[CALL PICK runs the program PICK and comes back. P[] points belong to one program, so the positions here are position registers PR[1]-PR[4], which every program can use.||PICK() runs the DEF PICK() further down the file and comes back. Points in the data list can be used by every DEF in the file.]]',
    task: ['Write PICK: wait for {DI2}, go above the pick point, down, grip, up.', 'Write PLACE: go above the outfeed, down, release, up.', 'MAIN: home, call PICK and PLACE three times, home.'],
    hints: ['[[PR[1] above pick, PR[2] pick, PR[3] above out, PR[4] place out. J PR[1] 100% FINE works like a P[].||The DEFs go below END of MAIN: DEF PICK() ... END.]]', '[[Create the programs with the Programs > New button (they are there already).||Calls look like PICK() with brackets.]]'],
    cell: LOOPC(3), pts: [[1, 'HOME', { j: HOME }], [2, 'ABOVE PICK', PA, { pr: 1 }], [3, 'PICK', PK, { pr: 2 }], [4, 'ABOVE OUT', OA, { pr: 3 }], [5, 'PLACE OUT', OP, { pr: 4 }]],
    start: { fanuc: { MAIN: FSTART, PICK: '! pick one part from the infeed\n', PLACE: '! place one part on the outfeed\n' }, kuka: 'DEF MAIN()\n' + KHEAD.join('\n') + '\n  PTP HOME Vel=100 % DEFAULT\n  ; call PICK() and PLACE() here\n\n  PTP HOME Vel=100 % DEFAULT\nEND\n\nDEF PICK()\n  ; pick one part from the infeed\nEND\n\nDEF PLACE()\n  ; place one part on the outfeed\nEND\n' },
    sol: {
      fanuc: { MAIN: F('UFRAME_NUM=0', 'UTOOL_NUM=1', 'RO[1]=OFF', 'J P[1:HOME] 100% FINE', 'FOR R[1]=1 TO 3', 'CALL PICK', 'CALL PLACE', 'ENDFOR', 'J P[1:HOME] 100% FINE'), PICK: F('WAIT DI[2]=ON', 'J PR[1:ABOVE PICK] 100% FINE', 'L PR[2:PICK] 300mm/sec FINE', 'RO[1]=ON', 'WAIT RI[1]=ON', 'L PR[1:ABOVE PICK] 300mm/sec FINE'), PLACE: F('J PR[3:ABOVE OUT] 100% FINE', 'L PR[4:PLACE OUT] 300mm/sec FINE', 'RO[1]=OFF', 'WAIT 0.30(sec)', 'L PR[3:ABOVE OUT] 300mm/sec FINE') },
      kuka: K(['DECL INT N'], '$OUT[1] = FALSE', 'PTP HOME Vel=100 % DEFAULT', 'FOR N = 1 TO 3', '  PICK()', '  PLACE()', 'ENDFOR', 'PTP HOME Vel=100 % DEFAULT') + KSUB('PICK', '', ...kPick(2, 3)) + KSUB('PLACE', '', ...kPlace('P4', 'P5')),
    },
    tests: [
      { d: 'PICK and PLACE were each run 3 times', f: (S) => ((S.calls.PICK || 0) >= 3 && (S.calls.PLACE || 0) >= 3 ? true : 'PICK ran ' + (S.calls.PICK || 0) + 'x, PLACE ' + (S.calls.PLACE || 0) + 'x') },
      { d: '3 parts went to the outfeed', f: (S) => (outCount(S) === 3 ? true : outCount(S) + ' parts reached the outfeed') }, T.ended],
  });
  ex({
    id: 'R4.4', title: 'Sort three part types',
    scen: 'A code reader at the pick point gives the part type on two inputs: {DI4} = bit 0, {DI5} = bit 1. Type 1 goes to square T1, type 2 to square T2, type 3 to the outfeed. Three parts arrive.',
    concept: '[[SELECT R[2]=1,JMP LBL[1] / =2,JMP LBL[2] / ELSE,JMP LBL[3] picks one of several branches. Work out the type first: R[2]=DI[4]+DI[5]*2.||SWITCH TYPE / CASE 1 / CASE 2 / DEFAULT / ENDSWITCH picks one of several branches. Work out the type first: IF $IN[4] THEN TYPE = TYPE + 1 ...]]',
    task: ['For each of 3 parts: wait for {DI2}, read the type, pick the part.', 'Place type 1 at {P5} (T1), type 2 at {P7} (T2), type 3 on the outfeed at {P9}. Above points are {P4}, {P6} and {P8}.', 'Home at the end.'],
    hints: ['Read the type before picking - the inputs turn off when the part leaves.'],
    cell: { boxes: [TBL(), INF(), OUTF()], feeders: [FEED({ count: 3, seq: [{ type: 2, color: 'green' }, { type: 3, color: 'yellow' }, { type: 1, color: 'blue' }], typeDi: [4, 5] })], zones: [zone('T1', 'T1', 650, -120), zone('T2', 'T2', 650, 120), OUTZ()], outs: OUTS() },
    pts: [[1, 'HOME', { j: HOME }], [2, 'ABOVE PICK', PA], [3, 'PICK', PK], [4, 'ABOVE T1', dn(650, -120, 400)], [5, 'T1', dn(650, -120, 280)], [6, 'ABOVE T2', dn(650, 120, 400)], [7, 'T2', dn(650, 120, 280)], [8, 'ABOVE OUT', OA], [9, 'OUT', OP]],
    sol: {
      fanuc: F('UFRAME_NUM=0', 'UTOOL_NUM=1', 'RO[1]=OFF', 'J P[1:HOME] 100% FINE', 'FOR R[1]=1 TO 3', 'WAIT DI[2]=ON', 'R[2]=DI[4]+DI[5]*2', 'J P[2:ABOVE PICK] 100% FINE', 'L P[3:PICK] 300mm/sec FINE', 'RO[1]=ON', 'WAIT RI[1]=ON', 'L P[2:ABOVE PICK] 300mm/sec FINE', 'SELECT R[2]=1,JMP LBL[1]', '       =2,JMP LBL[2]', '       ELSE,JMP LBL[3]', 'LBL[1:TYPE 1]', ...fPlace(4, 5), 'JMP LBL[9]', 'LBL[2:TYPE 2]', ...fPlace(6, 7), 'JMP LBL[9]', 'LBL[3:TYPE 3]', ...fPlace(8, 9), 'LBL[9]', 'ENDFOR', 'J P[1:HOME] 100% FINE'),
      kuka: K(['DECL INT N, TYPE'], '$OUT[1] = FALSE', 'PTP HOME Vel=100 % DEFAULT', 'FOR N = 1 TO 3', '  WAIT FOR $IN[2]', '  TYPE = 0', '  IF $IN[4] THEN', '    TYPE = TYPE + 1', '  ENDIF', '  IF $IN[5] THEN', '    TYPE = TYPE + 2', '  ENDIF', '  PTP P2 Vel=100 % PDAT1', '  LIN P3 Vel=0.3 m/s CPDAT1', '  $OUT[1] = TRUE', '  WAIT FOR $IN[1]', '  LIN P2 Vel=0.3 m/s CPDAT2', '  SWITCH TYPE', '  CASE 1', ...kPlace('P4', 'P5').map((x) => '    ' + x), '  CASE 2', ...kPlace('P6', 'P7').map((x) => '    ' + x), '  DEFAULT', ...kPlace('P8', 'P9').map((x) => '    ' + x), '  ENDSWITCH', 'ENDFOR', 'PTP HOME Vel=100 % DEFAULT'),
    },
    tests: [
      { d: 'Type 1 is in T1', f: (S, H) => (H.partsIn(S, 'T1', (q) => q.type === 1).length === 1 && H.partsIn(S, 'T1').length === 1 ? true : 'T1 does not hold just the type 1 part') },
      { d: 'Type 2 is in T2', f: (S, H) => (H.partsIn(S, 'T2', (q) => q.type === 2).length === 1 && H.partsIn(S, 'T2').length === 1 ? true : 'T2 does not hold just the type 2 part') },
      { d: 'Type 3 went to the outfeed', f: (S) => { const o = S.delivered.concat(S.parts.filter((q) => q.moving && !q.gone)); return o.length === 1 && o[0].type === 3 ? true : 'the outfeed did not get just the type 3 part'; } }, T.ended],
  });
  // ======================================================================
  level(5, 'Palletizing', 'Calculate positions in rows, grids and layers from one taught point, and handshake with the pallet changer.');
  const rowSlots = [620, 700, 780, 860].map((x, i) => zone('S' + (i + 1), String(i + 1), x, 120, 70, 70));
  ex({
    id: 'R5.1', title: 'Place parts in a row',
    scen: 'Put 4 parts in a row on the table, 80 mm apart in X. Only the first slot is taught ({P5}, above it {P4}).',
    concept: '[[Put the shift into an offset register: PR[2,1]=R[1]*80 sets the X element of PR[2]. Then L P[5] ... Offset,PR[2].||Copy the first slot into a variable and add the shift: DROP = P5, DROP.X = P5.X + I * 80.]]',
    task: ['Loop 4 times with a counter starting at 0.', 'Pick from the infeed ({P2}/{P3}, wait for {DI2}).', 'Place at the first slot shifted by counter x 80 mm in X (approach above it too).'],
    hints: ['[[PR[2] starts as all zeros. Use Offset,PR[2] on both the approach and the place move.||Make an approach point the same way: APP = DROP, APP.Z = DROP.Z + 120.]]'],
    cell: { boxes: [TBL(), INF()], feeders: [FEED({ count: 4 })], zones: rowSlots },
    pts: [[1, 'HOME', { j: HOME }], [2, 'ABOVE PICK', PA], [3, 'PICK', PK], [4, 'ABOVE SLOT 1', dn(620, 120, 400)], [5, 'SLOT 1', dn(620, 120, 280)]],
    prs: { 2: { x: 0, y: 0, z: 0, w: 0, p: 0, r: 0 } },
    sol: {
      fanuc: F('UFRAME_NUM=0', 'UTOOL_NUM=1', 'RO[1]=OFF', 'J P[1:HOME] 100% FINE', 'FOR R[1]=0 TO 3', ...fPick(2, 3), 'PR[2,1]=R[1]*80', ...fPlace(4, 5, 2), 'ENDFOR', 'J P[1:HOME] 100% FINE'),
      kuka: K(['DECL INT I', 'DECL E6POS DROP, APP'], '$OUT[1] = FALSE', 'PTP HOME Vel=100 % DEFAULT', 'FOR I = 0 TO 3', ...kPick(2, 3).map((x) => '  ' + x), '  DROP = P5', '  DROP.X = P5.X + I * 80', '  APP = DROP', '  APP.Z = DROP.Z + 120', ...kPlace('APP', 'DROP').map((x) => '  ' + x), 'ENDFOR', 'PTP HOME Vel=100 % DEFAULT'),
    },
    tests: [{ d: 'One part in each of the 4 slots', f: (S, H) => { for (let i = 1; i <= 4; i++) { const n = inZ(S, H, 'S' + i); if (n !== 1) return 'slot ' + i + ' has ' + n + ' parts'; } return true; } }, T.noDrop, T.ended],
  });
  const grid = (xs, ys) => { const z = []; ys.forEach((y, r) => xs.forEach((x, c) => z.push(zone('G' + (r * xs.length + c + 1), String(r * xs.length + c + 1), x, y, 70, 70)))); return z; };
  ex({
    id: 'R5.2', title: 'Fill a 2 x 3 pallet',
    scen: 'Fill the pallet with 2 rows of 3 parts. Columns are 80 mm apart in X, rows 100 mm apart in Y. Only slot 1 is taught ({P5}).',
    concept: 'Nested loops: an outer loop for the rows and an inner loop for the columns. The offset is X = column x 80 and Y = row x 100.',
    task: ['Loop over 2 rows and 3 columns (6 parts).', 'Pick each part from the infeed.', 'Place it at slot 1 shifted by the column and row offsets.'],
    hints: ['[[FOR R[1]=0 TO 1 (rows) with FOR R[2]=0 TO 2 (columns) inside. PR[2,1]=R[2]*80, PR[2,2]=R[1]*100.||FOR ROW = 0 TO 1 with FOR COL = 0 TO 2 inside.]]'],
    cell: { boxes: [TBL(), INF(), PAL(760, 110, 280, 220)], feeders: [FEED({ count: 6 })], zones: grid([680, 760, 840], [60, 160]) },
    pts: [[1, 'HOME', { j: HOME }], [2, 'ABOVE PICK', PA], [3, 'PICK', PK], [4, 'ABOVE SLOT 1', dn(680, 60, 420)], [5, 'SLOT 1', dn(680, 60, 300)]],
    prs: { 2: { x: 0, y: 0, z: 0, w: 0, p: 0, r: 0 } },
    sol: {
      fanuc: F('UFRAME_NUM=0', 'UTOOL_NUM=1', 'RO[1]=OFF', 'J P[1:HOME] 100% FINE', 'FOR R[1]=0 TO 1', 'FOR R[2]=0 TO 2', ...fPick(2, 3), 'PR[2,1]=R[2]*80', 'PR[2,2]=R[1]*100', ...fPlace(4, 5, 2), 'ENDFOR', 'ENDFOR', 'J P[1:HOME] 100% FINE'),
      kuka: K(['DECL INT ROW, COL', 'DECL E6POS DROP, APP'], '$OUT[1] = FALSE', 'PTP HOME Vel=100 % DEFAULT', 'FOR ROW = 0 TO 1', '  FOR COL = 0 TO 2', ...kPick(2, 3).map((x) => '    ' + x), '    DROP = P5', '    DROP.X = P5.X + COL * 80', '    DROP.Y = P5.Y + ROW * 100', '    APP = DROP', '    APP.Z = DROP.Z + 120', ...kPlace('APP', 'DROP').map((x) => '    ' + x), '  ENDFOR', 'ENDFOR', 'PTP HOME Vel=100 % DEFAULT'),
    },
    grade: { tMax: 150 },
    tests: [{ d: 'One part in each of the 6 slots', f: (S, H) => { for (let i = 1; i <= 6; i++) { const n = inZ(S, H, 'G' + i); if (n !== 1) return 'slot ' + i + ' has ' + n + ' parts'; } return true; } }, T.noDrop, T.ended],
  });
  ex({
    id: 'R5.3', title: 'Layers',
    scen: 'Build 2 layers of 2 x 2 parts (8 parts). Columns 80 mm apart in X, rows 100 mm apart in Y, layers 50 mm high.',
    concept: 'Three nested loops (layer, row, column) or one counter that you split up. Every layer adds 50 mm to Z.',
    task: ['Loop over 2 layers, 2 rows, 2 columns.', 'Pick each part, place it at slot 1 plus the X, Y and Z offsets.', 'Home at the end.'],
    hints: ['[[A third register for the layer: PR[2,3]=R[3]*50.||A third INT for the layer: DROP.Z = P5.Z + LAYER * 50.]]', 'Keep the approach point high enough for the second layer.'],
    cell: { boxes: [TBL(), INF(), PAL(740, 120, 220, 220)], feeders: [FEED({ count: 8, delay: 0.3 })], zones: grid([700, 780], [70, 170]) },
    pts: [[1, 'HOME', { j: HOME }], [2, 'ABOVE PICK', PA], [3, 'PICK', PK], [4, 'ABOVE SLOT 1', dn(700, 70, 440)], [5, 'SLOT 1', dn(700, 70, 300)]],
    prs: { 2: { x: 0, y: 0, z: 0, w: 0, p: 0, r: 0 } },
    sol: {
      fanuc: F('UFRAME_NUM=0', 'UTOOL_NUM=1', 'RO[1]=OFF', 'J P[1:HOME] 100% FINE', 'FOR R[3]=0 TO 1', 'FOR R[1]=0 TO 1', 'FOR R[2]=0 TO 1', ...fPick(2, 3), 'PR[2,1]=R[2]*80', 'PR[2,2]=R[1]*100', 'PR[2,3]=R[3]*50', ...fPlace(4, 5, 2), 'ENDFOR', 'ENDFOR', 'ENDFOR', 'J P[1:HOME] 100% FINE'),
      kuka: K(['DECL INT LAYER, ROW, COL', 'DECL E6POS DROP, APP'], '$OUT[1] = FALSE', 'PTP HOME Vel=100 % DEFAULT', 'FOR LAYER = 0 TO 1', 'FOR ROW = 0 TO 1', 'FOR COL = 0 TO 1', ...kPick(2, 3), 'DROP = P5', 'DROP.X = P5.X + COL * 80', 'DROP.Y = P5.Y + ROW * 100', 'DROP.Z = P5.Z + LAYER * 50', 'APP = DROP', 'APP.Z = DROP.Z + 120', ...kPlace('APP', 'DROP'), 'ENDFOR', 'ENDFOR', 'ENDFOR', 'PTP HOME Vel=100 % DEFAULT'),
    },
    grade: { tMax: 180 },
    tests: [{ d: 'Every slot has 2 parts stacked', f: (S, H) => { for (let i = 1; i <= 4; i++) { const p = H.partsIn(S, 'G' + i); const zs = p.map((q) => Math.round(q.z)).sort((a, b) => a - b).join(); if (zs !== '270,320') return 'slot ' + i + ': ' + (p.length ? 'heights ' + zs : 'empty'); } return true; } }, T.noDrop, T.ended],
  });
  const swapLogic = (S, dt) => {
    const c = S.cell;
    c.sw = c.sw || { t: 0, pulse: 0, n: 0 };
    if (S.sig.DO[3] && !c.sw.done) { c.sw.t += dt; if (c.sw.t > 1.0) { const pz = c.boxes.find((b) => b.id === 'pallet'); let k = 0; for (const q of S.parts) if (!q.gone && !q.held && Math.abs(q.x - pz.x) < pz.w / 2 && Math.abs(q.y - pz.y) < pz.d / 2) { q.gone = true; k++; } c.sw.n++; (c.sw.counts = c.sw.counts || []).push(k); c.sw.done = true; c.sw.pulse = 1.0; S.events.push({ t: S.t, e: 'swap', k }); } }
    if (!S.sig.DO[3]) { c.sw.t = 0; c.sw.done = false; }
    if (c.sw.pulse > 0) { c.sw.pulse -= dt; S.sig.DI[6] = 1; } else S.sig.DI[6] = 0;
  };
  ex({
    id: 'R5.4', title: 'Pallet full handshake',
    scen: 'When the 2 x 2 pallet is full, turn on {DO3} (pallet full). The pallet changer takes the full pallet away, brings an empty one and pulses {DI6}. Then turn {DO3} off and fill the next pallet. Do 2 pallets (8 parts).',
    concept: 'Handshake: the robot asks with an output and waits for the answer on an input. Always turn the request off again, or the next cycle will not work.',
    task: ['Fill a 2 x 2 pallet (slot 1 = {P5}, 80 mm in X, 100 mm in Y).', 'Turn {DO3} on, wait for {DI6}, turn {DO3} off.', 'Repeat for a second pallet, then go home.'],
    hints: ['Wrap the 2 x 2 loops in an outer loop that runs twice.'],
    cell: { boxes: [TBL(), INF(), PAL(740, 120, 220, 220)], feeders: [FEED({ count: 8, delay: 0.3 })], zones: grid([700, 780], [70, 170]), logic: swapLogic, ioNames: { DI: { 6: 'Empty pallet in place (pulse)' } }, lights: [{ do: 3, color: 'amber', label: 'Pallet full', x: 1000, y: 330 }] },
    pts: [[1, 'HOME', { j: HOME }], [2, 'ABOVE PICK', PA], [3, 'PICK', PK], [4, 'ABOVE SLOT 1', dn(700, 70, 420)], [5, 'SLOT 1', dn(700, 70, 300)]],
    prs: { 2: { x: 0, y: 0, z: 0, w: 0, p: 0, r: 0 } },
    sol: {
      fanuc: F('UFRAME_NUM=0', 'UTOOL_NUM=1', 'RO[1]=OFF', 'DO[3]=OFF', 'J P[1:HOME] 100% FINE', 'FOR R[3]=1 TO 2', 'FOR R[1]=0 TO 1', 'FOR R[2]=0 TO 1', ...fPick(2, 3), 'PR[2,1]=R[2]*80', 'PR[2,2]=R[1]*100', ...fPlace(4, 5, 2), 'ENDFOR', 'ENDFOR', 'DO[3]=ON', 'WAIT DI[6]=ON', 'DO[3]=OFF', 'ENDFOR', 'J P[1:HOME] 100% FINE'),
      kuka: K(['DECL INT N, ROW, COL', 'DECL E6POS DROP, APP'], '$OUT[1] = FALSE', '$OUT[3] = FALSE', 'PTP HOME Vel=100 % DEFAULT', 'FOR N = 1 TO 2', 'FOR ROW = 0 TO 1', 'FOR COL = 0 TO 1', ...kPick(2, 3), 'DROP = P5', 'DROP.X = P5.X + COL * 80', 'DROP.Y = P5.Y + ROW * 100', 'APP = DROP', 'APP.Z = DROP.Z + 120', ...kPlace('APP', 'DROP'), 'ENDFOR', 'ENDFOR', '$OUT[3] = TRUE', 'WAIT FOR $IN[6]', '$OUT[3] = FALSE', 'ENDFOR', 'PTP HOME Vel=100 % DEFAULT'),
    },
    grade: { tMax: 180 },
    tests: [{ d: 'Two full pallets (4 parts each) were taken away', f: (S) => { const c = (S.cell.sw && S.cell.sw.counts) || []; return c.length >= 2 && c[0] === 4 && c[1] === 4 ? true : 'pallets taken away: ' + (c.length ? c.join(', ') + ' parts' : 'none'); } }, { d: '{DO3} is off at the end', f: (S) => (S.sig.DO[3] ? '{DO3} is still on' : true) }, T.noDrop, T.ended],
  });
  // ======================================================================
  level(6, 'Frames', 'User frames (bases) and tool frames: teach once, move the fixture, and switch tools.');
  const UF1 = { x: 620, y: -150, z: 250, w: 0, p: 0, r: 30 };
  const RECT = [[0, 0], [160, 0], [160, 100], [0, 100]];
  const fRect = (uf, n0, extraTop) => ['J P[' + (n0 + 4) + '] 100% FINE', 'L P[' + n0 + '] 200mm/sec FINE', 'L P[' + (n0 + 1) + '] 200mm/sec FINE', 'L P[' + (n0 + 2) + '] 200mm/sec FINE', 'L P[' + (n0 + 3) + '] 200mm/sec FINE', 'L P[' + n0 + '] 200mm/sec FINE', 'L P[' + (n0 + 4) + '] 200mm/sec FINE'].concat(extraTop || []);
  const kRect = (n0) => ['PTP P' + (n0 + 4) + ' Vel=100 % PDAT1', 'LIN P' + n0 + ' Vel=0.2 m/s CPDAT1', 'LIN P' + (n0 + 1) + ' Vel=0.2 m/s CPDAT2', 'LIN P' + (n0 + 2) + ' Vel=0.2 m/s CPDAT3', 'LIN P' + (n0 + 3) + ' Vel=0.2 m/s CPDAT4', 'LIN P' + n0 + ' Vel=0.2 m/s CPDAT5', 'LIN P' + (n0 + 4) + ' Vel=0.2 m/s CPDAT6'];
  const rectPts = (uf) => [[2, 'R1', dn(0, 0, 0), { uf }], [3, 'R2', dn(160, 0, 0), { uf }], [4, 'R3', dn(160, 100, 0), { uf }], [5, 'R4', dn(0, 100, 0), { uf }], [6, 'ABOVE', dn(0, 0, 60), { uf }]];
  ex({
    id: 'R6.1', title: 'Use a user frame',
    scen: 'The drawing plate is turned 30\u00b0. Its corner is set up as [[UFRAME 1||BASE_DATA[1]]] and the rectangle points were taught in that frame. The program draws in the wrong place - select the right frame.',
    concept: 'A user frame ([[UFRAME||BASE]]) is a coordinate system on a fixture. Points taught in it move with it: if the fixture moves, you re-teach the frame, not every point. [[FANUC stores the frame number with each point and stops with a frame-mismatch alarm if another UFRAME_NUM is active.||In KRL the points are always relative to the active $BASE.]]',
    task: ['Look at the [[UFRAME_NUM||$BASE]] line at the top of the program.', 'Select user frame 1 before the rectangle is drawn.', 'Run and Submit.'],
    hints: ['[[UFRAME_NUM=1||$BASE = BASE_DATA[1]]]', 'The Frames tab shows the frame values.'],
    cell: { tool: 'pen', boxes: [TBL()], zones: [zone('PL', '', UF1.x + 80 * Math.cos(Math.PI / 6) - 50 * Math.sin(Math.PI / 6), UF1.y + 80 * Math.sin(Math.PI / 6) + 50 * Math.cos(Math.PI / 6), 200, 140, { yaw: 30, plate: true })] },
    uf: { 1: UF1 },
    pts: [[1, 'HOME', { j: HOME }]].concat(rectPts(1)),
    start: { fanuc: F('UFRAME_NUM=0', 'UTOOL_NUM=1', 'J P[1:HOME] 100% FINE', ...fRect(1, 2), 'J P[1:HOME] 100% FINE'), kuka: K(null, 'PTP HOME Vel=100 % DEFAULT', ...kRect(2), 'PTP HOME Vel=100 % DEFAULT') },
    sol: { fanuc: F('UFRAME_NUM=1', 'UTOOL_NUM=1', 'J P[1:HOME] 100% FINE', ...fRect(1, 2), 'J P[1:HOME] 100% FINE'), kuka: K(null, 'PTP HOME Vel=100 % DEFAULT', '$BASE = BASE_DATA[1]', ...kRect(2), 'PTP HOME Vel=100 % DEFAULT') },
    tests: [{ d: 'The rectangle is drawn on the turned plate', f: (S) => drawn(S, poly(RECT.map(([x, y]) => frameXY(UF1, x, y))), 3) }, T.ended],
  });
  const UF2true = { x: 640, y: 20, z: 250, w: 0, p: 0, r: -20 };
  const UF2old = { x: 600, y: -160, z: 250, w: 0, p: 0, r: 0 };
  const mk = (f, x, y) => { const [a, b] = frameXY(f, x, y); return { x: a, y: b }; };
  ex({
    id: 'R6.2', title: 'Teach a user frame (3-point)',
    scen: 'The plate was moved and turned. The program and its points in [[UFRAME 2||BASE_DATA[2]]] are fine, but the frame still describes the old place. Teach the frame again with the 3-point method using the three crosses on the plate: O (origin), X (on the X axis) and Y (on the Y side).',
    concept: '3-point frame teaching: touch the origin, a point along +X, and a point on the +Y side. The controller builds the frame from them. [[FANUC: MENU > SETUP > Frames > User Frame > Three Point.||KUKA: Start-up > Calibrate > Base > 3-point.]]',
    task: ['Open the Frames tab and select [[UFRAME 2||BASE_DATA[2]]].', 'Jog the pen tip onto cross O and press Record Origin; then cross X (Record X) and cross Y (Record Y); then Calculate.', 'Run the program (unchanged) - the rectangle must be drawn on the new plate.'],
    hints: ['The pen tip must touch the cross (the pendant shows when the pen touches the table).', 'Jog in WORLD at 10% for the last few mm. Accuracy needed: about 2 mm.'],
    cell: { tool: 'pen', boxes: [TBL()], zones: [zone('PL', '', mk(UF2true, 80, 50).x, mk(UF2true, 80, 50).y, 210, 150, { yaw: -20, plate: true }), zone('XO', 'O', mk(UF2true, 0, 0).x, mk(UF2true, 0, 0).y, 16, 16, { cross: true }), zone('XX', 'X', mk(UF2true, 150, 0).x, mk(UF2true, 150, 0).y, 16, 16, { cross: true }), zone('XY', 'Y', mk(UF2true, 20, 110).x, mk(UF2true, 20, 110).y, 16, 16, { cross: true })] },
    uf: { 2: UF2old },
    pts: [[1, 'HOME', { j: HOME }]].concat(rectPts(2)),
    start: { fanuc: F('UFRAME_NUM=2', 'UTOOL_NUM=1', 'J P[1:HOME] 100% FINE', ...fRect(2, 2), 'J P[1:HOME] 100% FINE'), kuka: K(null, 'PTP HOME Vel=100 % DEFAULT', '$BASE = BASE_DATA[2]', ...kRect(2), 'PTP HOME Vel=100 % DEFAULT') },
    solFrames: { uf: { 2: UF2true } },
    tests: [{ d: 'The rectangle is drawn on the moved plate', f: (S) => drawn(S, poly(RECT.map(([x, y]) => frameXY(UF2true, x, y))), 4) }, T.ended],
  });
  ex({
    id: 'R6.3', title: 'Two tools on one robot',
    scen: 'The robot carries a gripper (tool 1) and a marking pen (tool 2) next to it. Move the part from A to B with the gripper, then draw the line next to B with the pen. The pen points were taught with tool 2.',
    concept: 'The tool frame ([[UTOOL||$TOOL]]) says where the tool point is. Linear moves and taught points are for the active tool. [[A point taught with UTOOL 2 can only be used while UTOOL_NUM=2 (tool mismatch alarm otherwise).||If the wrong $TOOL is active, the robot puts the wrong tool on the point.]]',
    task: ['Run the program: it stops (or goes wrong) at the pen part.', 'Select tool 2 before the pen moves.', 'Run and Submit.'],
    hints: ['[[UTOOL_NUM=2||$TOOL = TOOL_DATA[2]]]'],
    cell: { tool: 'dual', tools: { pen: [155, 0, 90] }, boxes: [TBL()], parts: [{ x: 650, y: -150 }], zones: [zone('A', 'A', 650, -150), zone('B', 'B', 650, 150), zone('LN', '', 850, 0, 10, 200, { line: true })] },
    pts: ABpts.concat([[6, 'LINE START', dn(850, -100, 250), { ut: 2 }], [7, 'LINE END', dn(850, 100, 250), { ut: 2 }], [8, 'ABOVE LINE', dn(850, -100, 320), { ut: 2 }]]),
    start: {
      fanuc: F('UFRAME_NUM=0', 'UTOOL_NUM=1', 'RO[1]=OFF', 'J P[1:HOME] 100% FINE', 'J P[2:ABOVE A] 100% FINE', 'L P[3:PICK A] 300mm/sec FINE', 'RO[1]=ON', 'WAIT RI[1]=ON', 'L P[2:ABOVE A] 300mm/sec FINE', 'J P[4:ABOVE B] 100% FINE', 'L P[5:PLACE B] 300mm/sec FINE', 'RO[1]=OFF', 'WAIT 0.50(sec)', 'L P[4:ABOVE B] 300mm/sec FINE', '! now draw the line with the pen', 'J P[8:ABOVE LINE] 100% FINE', 'L P[6:LINE START] 200mm/sec FINE', 'L P[7:LINE END] 200mm/sec FINE', 'L P[8:ABOVE LINE] 200mm/sec FINE', 'UTOOL_NUM=1', 'J P[1:HOME] 100% FINE'),
      kuka: K(null, '$OUT[1] = FALSE', 'PTP HOME Vel=100 % DEFAULT', 'PTP P2 Vel=100 % PDAT1', 'LIN P3 Vel=0.3 m/s CPDAT1', '$OUT[1] = TRUE', 'WAIT FOR $IN[1]', 'LIN P2 Vel=0.3 m/s CPDAT2', 'PTP P4 Vel=100 % PDAT2', 'LIN P5 Vel=0.3 m/s CPDAT3', '$OUT[1] = FALSE', 'WAIT SEC 0.5', 'LIN P4 Vel=0.3 m/s CPDAT4', '; now draw the line with the pen', 'PTP P8 Vel=100 % PDAT3', 'LIN P6 Vel=0.2 m/s CPDAT5', 'LIN P7 Vel=0.2 m/s CPDAT6', 'LIN P8 Vel=0.2 m/s CPDAT7', '$TOOL = TOOL_DATA[1]', 'PTP HOME Vel=100 % DEFAULT'),
    },
    sol: {
      fanuc: F('UFRAME_NUM=0', 'UTOOL_NUM=1', 'RO[1]=OFF', 'J P[1:HOME] 100% FINE', 'J P[2:ABOVE A] 100% FINE', 'L P[3:PICK A] 300mm/sec FINE', 'RO[1]=ON', 'WAIT RI[1]=ON', 'L P[2:ABOVE A] 300mm/sec FINE', 'J P[4:ABOVE B] 100% FINE', 'L P[5:PLACE B] 300mm/sec FINE', 'RO[1]=OFF', 'WAIT 0.50(sec)', 'L P[4:ABOVE B] 300mm/sec FINE', '! now draw the line with the pen', 'UTOOL_NUM=2', 'J P[8:ABOVE LINE] 100% FINE', 'L P[6:LINE START] 200mm/sec FINE', 'L P[7:LINE END] 200mm/sec FINE', 'L P[8:ABOVE LINE] 200mm/sec FINE', 'UTOOL_NUM=1', 'J P[1:HOME] 100% FINE'),
      kuka: K(null, '$OUT[1] = FALSE', 'PTP HOME Vel=100 % DEFAULT', 'PTP P2 Vel=100 % PDAT1', 'LIN P3 Vel=0.3 m/s CPDAT1', '$OUT[1] = TRUE', 'WAIT FOR $IN[1]', 'LIN P2 Vel=0.3 m/s CPDAT2', 'PTP P4 Vel=100 % PDAT2', 'LIN P5 Vel=0.3 m/s CPDAT3', '$OUT[1] = FALSE', 'WAIT SEC 0.5', 'LIN P4 Vel=0.3 m/s CPDAT4', '; now draw the line with the pen', '$TOOL = TOOL_DATA[2]', 'PTP P8 Vel=100 % PDAT3', 'LIN P6 Vel=0.2 m/s CPDAT5', 'LIN P7 Vel=0.2 m/s CPDAT6', 'LIN P8 Vel=0.2 m/s CPDAT7', '$TOOL = TOOL_DATA[1]', 'PTP HOME Vel=100 % DEFAULT'),
    },
    tests: [{ d: 'The part is in square B', f: (S, H) => (inZ(S, H, 'B') ? true : 'square B is empty') }, { d: 'The line next to B is drawn', f: (S) => drawn(S, [[[850, -100], [850, 100]]], 3) }, T.ended],
  });
  const UF3old = { x: 700, y: 30, z: 270, w: 0, p: 0, r: 0 }, UF3new = { x: 700, y: 120, z: 270, w: 0, p: 0, r: 0 };
  ex({
    id: 'R6.4', title: 'The pallet was moved',
    scen: 'Maintenance moved the pallet stand 90 mm in +Y. The program places 4 parts on a 2 x 2 pallet using points in [[UFRAME 3||BASE_DATA[3]]]. Do not change the program - change only the frame.',
    concept: 'Because the pallet points are taught in a user frame, shifting the frame shifts every point at once. This is why pallets, fixtures and tables get their own frames.',
    task: ['Open the Frames tab, select [[UFRAME 3||BASE_DATA[3]]].', 'Add 90 to its Y value (Edit, then Apply).', 'Run the program and Submit.'],
    hints: ['Only the Y of the frame changes: 30 \u2192 120.'],
    cell: { boxes: [TBL(), INF(), PAL(740, 170, 220, 220)], feeders: [FEED({ count: 4 })], zones: grid([700, 780], [120, 220]) },
    uf: { 3: UF3old },
    pts: [[1, 'HOME', { j: HOME }], [2, 'ABOVE PICK', PA], [3, 'PICK', PK], [4, 'S1', dn(0, 0, 30), { uf: 3 }], [5, 'S2', dn(80, 0, 30), { uf: 3 }], [6, 'S3', dn(0, 100, 30), { uf: 3 }], [7, 'S4', dn(80, 100, 30), { uf: 3 }]],
    prs: { 1: { x: 0, y: 0, z: 120, w: 0, p: 0, r: 0 } },
    start: {
      fanuc: F('UFRAME_NUM=0', 'UTOOL_NUM=1', 'RO[1]=OFF', 'J P[1:HOME] 100% FINE', ...[4, 5, 6, 7].flatMap((n) => ['UFRAME_NUM=0', ...fPick(2, 3), 'UFRAME_NUM=3', 'J P[' + n + '] 100% FINE Offset,PR[1]', 'L P[' + n + '] 300mm/sec FINE', 'RO[1]=OFF', 'WAIT 0.30(sec)', 'L P[' + n + '] 300mm/sec FINE Offset,PR[1]']), 'UFRAME_NUM=0', 'J P[1:HOME] 100% FINE'),
      kuka: K(['DECL E6POS APP'], '$OUT[1] = FALSE', 'PTP HOME Vel=100 % DEFAULT', ...['P4', 'P5', 'P6', 'P7'].flatMap((n) => ['$BASE = $NULLFRAME', ...kPick(2, 3), '$BASE = BASE_DATA[3]', 'APP = ' + n, 'APP.Z = ' + n + '.Z + 120', ...kPlace('APP', n)]), '$BASE = $NULLFRAME', 'PTP HOME Vel=100 % DEFAULT'),
    },
    solFrames: { uf: { 3: UF3new } },
    tests: [{ d: 'One part in each pallet slot', f: (S, H) => { for (let i = 1; i <= 4; i++) { const n = inZ(S, H, 'G' + i); if (n !== 1) return 'slot ' + i + ' has ' + n + ' parts'; } return true; } }, T.noDrop, T.ended],
  });
  // ======================================================================
  level(7, 'Cell Integration', 'Talk to the PLC and machines: cycle start, machine tending, interlocked zones and recovering from a missed pick.');
  ex({
    id: 'R7.1', title: 'Cycle start and cycle complete',
    scen: 'The robot must not move until the PLC (or the operator button) gives Cycle Start on {DI7}. Then move the part from A to B, pulse Cycle Complete {DO4} for 0.5 s and go home.',
    concept: 'In a cell the PLC is in charge. The robot program waits for a start signal and reports back when it has finished. [[DO[4]=PULSE,0.5sec gives a 0.5 s pulse.||PULSE($OUT[4], TRUE, 0.5) gives a 0.5 s pulse.]]',
    task: ['Wait for {DI7} before any motion.', 'Do the pick and place A \u2192 B.', 'Pulse {DO4} for 0.5 s, then go home.'],
    hints: ['In the live cell, press the "Cycle Start" button in the I/O tab.', 'The grader presses Cycle Start after 2 seconds.'],
    cell: Object.assign({}, AB, { buttons: [{ di: 7, label: 'Cycle Start' }], lights: [{ do: 4, color: 'green', label: 'Cycle done', x: 1000, y: 330 }] }), pts: ABpts,
    sol: {
      fanuc: F('UFRAME_NUM=0', 'UTOOL_NUM=1', 'RO[1]=OFF', 'WAIT DI[7]=ON', 'J P[1:HOME] 100% FINE', 'J P[2:ABOVE A] 100% FINE', 'L P[3:PICK A] 300mm/sec FINE', 'RO[1]=ON', 'WAIT RI[1]=ON', 'L P[2:ABOVE A] 300mm/sec FINE', 'J P[4:ABOVE B] 100% FINE', 'L P[5:PLACE B] 300mm/sec FINE', 'RO[1]=OFF', 'WAIT 0.50(sec)', 'L P[4:ABOVE B] 300mm/sec FINE', 'DO[4]=PULSE,0.5sec', 'J P[1:HOME] 100% FINE'),
      kuka: K(null, '$OUT[1] = FALSE', 'WAIT FOR $IN[7]', 'PTP HOME Vel=100 % DEFAULT', 'PTP P2 Vel=100 % PDAT1', 'LIN P3 Vel=0.3 m/s CPDAT1', '$OUT[1] = TRUE', 'WAIT FOR $IN[1]', 'LIN P2 Vel=0.3 m/s CPDAT2', 'PTP P4 Vel=100 % PDAT2', 'LIN P5 Vel=0.3 m/s CPDAT3', '$OUT[1] = FALSE', 'WAIT SEC 0.5', 'LIN P4 Vel=0.3 m/s CPDAT4', 'PULSE($OUT[4], TRUE, 0.5)', 'PTP HOME Vel=100 % DEFAULT'),
    },
    grade: { inputs: [[2.0, 7, 1], [2.6, 7, 0]] },
    tests: [
      { d: 'The robot does not move before Cycle Start', f: (S) => { const t0 = S.trail[0]; for (const q of S.trail) { if (q[0] >= 2.0) break; if (Math.hypot(q[1] - t0[1], q[2] - t0[2], q[3] - t0[3]) > 1) return 'the robot moved at ' + q[0].toFixed(2) + ' s, before Cycle Start'; } return true; } },
      { d: 'The part is in square B', f: (S, H) => (inZ(S, H, 'B') ? true : 'square B is empty') },
      { d: '{DO4} pulsed after the part was placed', f: (S, H) => { const r = H.ev(S, 'release')[0]; const on = H.outEvents(S, 'DO', 4, 1)[0]; const off = H.outEvents(S, 'DO', 4, 0).find((e) => on && e.t > on.t); if (!on) return '{DO4} was never turned on'; if (!r || on.t < r.t) return '{DO4} came before the part was placed'; if (!off) return '{DO4} stayed on'; const w = off.t - on.t; return w > 0.35 && w < 0.8 ? true : 'the pulse was ' + w.toFixed(2) + ' s long'; } }, T.ended],
  });
  const MACH = (extra) => Object.assign({ boxes: [INF(), OUTF(), { id: 'vise', label: 'machine vise', x: 800, y: 0, w: 120, d: 120, z0: 0, h: 300, kind: 'fixture' }], feeders: [FEED({ count: 2 })], zones: [zone('FIX', '', 800, 0, 60, 60), OUTZ()], outs: OUTS(), machine: { box: { x: 800, y: 0, w: 320, d: 380, z0: 0, h: 650 }, fixture: 'FIX', startDo: 5, doneDi: 8, readyDi: 9, cycle: 3, busyAtStart: 6 }, lights: [{ do: 5, color: 'green', label: 'Start machine', x: 1000, y: -230 }] }, extra || {});
  const MPts = [[1, 'HOME', { j: HOME }], [2, 'ABOVE PICK', PA], [3, 'PICK', PK], [4, 'ABOVE MACHINE', dn(800, 0, 720)], [5, 'IN VISE', dn(800, 0, 330)], [6, 'ABOVE OUT', OA], [7, 'PLACE OUT', OP]];
  const fTend = ['WAIT DI[9]=ON', 'J P[4:ABOVE MACHINE] 100% FINE', 'L P[5:IN VISE] 400mm/sec FINE', 'RO[1]=OFF', 'WAIT 0.30(sec)', 'L P[4:ABOVE MACHINE] 400mm/sec FINE', 'DO[5]=PULSE,0.5sec', 'WAIT DI[8]=ON', 'L P[5:IN VISE] 400mm/sec FINE', 'RO[1]=ON', 'WAIT RI[1]=ON', 'L P[4:ABOVE MACHINE] 400mm/sec FINE'];
  const kTend = ['WAIT FOR $IN[9]', 'PTP P4 Vel=100 % PDAT3', 'LIN P5 Vel=0.4 m/s CPDAT5', '$OUT[1] = FALSE', 'WAIT SEC 0.3', 'LIN P4 Vel=0.4 m/s CPDAT6', 'PULSE($OUT[5], TRUE, 0.5)', 'WAIT FOR $IN[8]', 'LIN P5 Vel=0.4 m/s CPDAT7', '$OUT[1] = TRUE', 'WAIT FOR $IN[1]', 'LIN P4 Vel=0.4 m/s CPDAT8'];
  ex({
    id: 'R7.2', title: 'Machine tending',
    scen: 'Load raw parts into the machine and take them out when they are finished. {DI9} = machine ready (door open), {DO5} = start machine (pulse), {DI8} = machining done. The robot must be out of the machine (above {P4}) before it starts. 2 parts, finished parts go to the outfeed. At the start the machine is still busy with an earlier part.',
    concept: 'Machine tending: the robot and the machine share a space, so each waits for the other. Starting the machine with the robot inside is a crash.',
    task: ['For 2 parts: pick from the infeed, wait for {DI9}, put the part in the vise ({P5}), leave to {P4}.', 'Pulse {DO5}, wait for {DI8}, take the finished part out.', 'Place it on the outfeed ({P6}/{P7}). Home at the end.'],
    hints: ['Open the gripper in the vise before leaving, and grip again after the machine is done.'],
    cell: MACH(), pts: MPts,
    sol: {
      fanuc: F('UFRAME_NUM=0', 'UTOOL_NUM=1', 'RO[1]=OFF', 'J P[1:HOME] 100% FINE', 'FOR R[1]=1 TO 2', ...fPick(2, 3), ...fTend, ...fPlace(6, 7), 'ENDFOR', 'J P[1:HOME] 100% FINE'),
      kuka: K(['DECL INT N'], '$OUT[1] = FALSE', 'PTP HOME Vel=100 % DEFAULT', 'FOR N = 1 TO 2', ...kPick(2, 3), ...kTend, ...kPlace('P6', 'P7'), 'ENDFOR', 'PTP HOME Vel=100 % DEFAULT'),
    },
    grade: { tMax: 120 },
    tests: [{ d: '2 machined parts went to the outfeed', f: (S) => { const n = S.delivered.concat(S.parts.filter((q) => q.moving && !q.gone)).filter((d) => d.machined).length; return n === 2 ? true : n + ' machined parts reached the outfeed'; } }, T.noDrop, T.ended],
  });
  const zoneLogic = (S, dt) => {
    const c = S.cell;
    c.zl = c.zl || { t: 0, viol: 0 };
    const busy = S.t > 9 && S.t < 15;
    if (S.sig.DO[6] && !busy) { c.zl.t += dt; } else if (!S.sig.DO[6]) c.zl.t = 0;
    if (S.sig.DI[10] && !S.sig.DO[6]) S.sig.DI[10] = 0;
    if (S.sig.DO[6] && c.zl.t > 0.6) S.sig.DI[10] = 1;
    if (busy && !S.sig.DI[10]) c.zl.t = 0;
    c.zl.busy = busy;
    const f = R.fk(S.j); const tip = S.physTip('grip');
    if ((tip[1] > 330 || f.flange.t[1] > 330) && !S.sig.DI[10]) { if (!c.zl.inside) { c.zl.viol++; S.events.push({ t: S.t, e: 'zone-violation' }); } c.zl.inside = true; } else c.zl.inside = false;
  };
  ex({
    id: 'R7.3', title: 'Interlocked zone',
    scen: 'The outfeed conveyor area (Y > 330 mm) is shared with a transfer cart. Before entering, request the zone with {DO6} and wait for the grant {DI10}. Leave the zone, then turn {DO6} off. Move 3 parts. The cart is busy for a while, so the grant can take time.',
    concept: 'Interference zones: two machines may use the same space, but never at the same time. The robot asks, waits for permission, and gives the zone back as soon as it is out.',
    task: ['For 3 parts: pick from the infeed and go to the waiting point {P6} (outside the zone).', 'Turn {DO6} on, wait for {DI10}, place on the outfeed ({P4}/{P5}), come back to {P6}.', 'Turn {DO6} off. Home at the end.'],
    hints: ['The grader counts every time the robot is in the zone without the grant.'],
    cell: { boxes: [INF(), OUTF()], feeders: [FEED({ count: 3, delay: 0.3 })], zones: [OUTZ(), zone('SZ', 'SHARED ZONE', 700, 465, 760, 270, { hatch: true })], outs: OUTS(), logic: zoneLogic, ioNames: { DI: { 10: 'Zone granted' } }, lights: [{ do: 6, color: 'amber', label: 'Zone request', x: 1000, y: 230 }] },
    pts: LPts.concat([[6, 'WAIT POINT', dn(600, 180, 450)]]),
    sol: {
      fanuc: F('UFRAME_NUM=0', 'UTOOL_NUM=1', 'RO[1]=OFF', 'DO[6]=OFF', 'J P[1:HOME] 100% FINE', 'FOR R[1]=1 TO 3', ...fPick(2, 3), 'J P[6:WAIT POINT] 100% FINE', 'DO[6]=ON', 'WAIT DI[10]=ON', ...fPlace(4, 5), 'J P[6:WAIT POINT] 100% FINE', 'DO[6]=OFF', 'ENDFOR', 'J P[1:HOME] 100% FINE'),
      kuka: K(['DECL INT N'], '$OUT[1] = FALSE', '$OUT[6] = FALSE', 'PTP HOME Vel=100 % DEFAULT', 'FOR N = 1 TO 3', ...kPick(2, 3), 'PTP P6 Vel=100 % PDAT3', '$OUT[6] = TRUE', 'WAIT FOR $IN[10]', ...kPlace('P4', 'P5'), 'PTP P6 Vel=100 % PDAT3', '$OUT[6] = FALSE', 'ENDFOR', 'PTP HOME Vel=100 % DEFAULT'),
    },
    grade: { tMax: 120 },
    tests: [{ d: 'The robot never enters the zone without the grant', f: (S) => (S.cell.zl && S.cell.zl.viol ? 'it entered without the grant ' + S.cell.zl.viol + ' time(s)' : true) }, { d: '3 parts went to the outfeed', f: (S) => (outCount(S) === 3 ? true : outCount(S) + ' parts reached the outfeed') }, { d: '{DO6} is off at the end', f: (S) => (S.sig.DO[6] ? '{DO6} is still on' : true) }, T.ended],
  });
  const opLogic = (S, dt) => { const c = S.cell; c.op = c.op || { t: 0, p: 0 }; if (S.sig.DO[7]) { c.op.t += dt; if (c.op.t > 2 && !c.op.sent) { c.op.sent = true; c.op.p = 0.5; } } else { c.op.t = 0; c.op.sent = false; } if (c.op.p > 0) { c.op.p -= dt; S.sig.DI[11] = 1; c.op.on = true; } else if (c.op.on) { S.sig.DI[11] = 0; c.op.on = false; } };
  ex({
    id: 'R7.4', title: 'Recover from a missed pick',
    scen: 'Sometimes a part slips out of the fingers. After closing the gripper, check {GRIPPED}. If it is off: open the gripper, go back up, turn on the alarm lamp {DO7} and wait for the operator\'s reset button {DI11}. Then turn {DO7} off and try the pick again. 3 parts.',
    concept: 'Error recovery: a good program checks that each step worked and has a safe way back. Never wait forever for a signal that will not come - [[WAIT RI[1]=ON||WAIT FOR $IN[1]]] would hang here.',
    task: ['After closing, wait 0.5 s and check {GRIPPED}.', 'Missed: open, go up, {DO7} on, wait for {DI11}, {DO7} off, go back to the pick.', 'Got it: carry on to the outfeed. Do 3 parts, then home.'],
    hints: ['[[IF RI[1]=OFF,JMP LBL[90] after the wait, and JMP LBL[10] from the recovery back to the pick.||Use a REPEAT ... UNTIL $IN[1] loop around the pick.]]', 'The operator in the grader presses reset 2 s after the lamp comes on. In the live cell use the I/O tab.'],
    cell: { boxes: [INF(), OUTF()], feeders: [FEED({ count: 3, seq: [{}, { slip: 1 }, {}] })], zones: [OUTZ()], outs: OUTS(), logic: opLogic, buttons: [{ di: 11, label: 'Operator reset' }], lights: [{ do: 7, color: 'red', label: 'Alarm lamp', x: 1000, y: 230 }] },
    pts: LPts,
    sol: {
      fanuc: F('UFRAME_NUM=0', 'UTOOL_NUM=1', 'RO[1]=OFF', 'DO[7]=OFF', 'J P[1:HOME] 100% FINE', 'FOR R[1]=1 TO 3', 'LBL[10:PICK]', 'WAIT DI[2]=ON', 'J P[2:ABOVE PICK] 100% FINE', 'L P[3:PICK] 300mm/sec FINE', 'RO[1]=ON', 'WAIT 0.50(sec)', 'IF RI[1]=OFF,JMP LBL[90]', 'L P[2:ABOVE PICK] 300mm/sec FINE', ...fPlace(4, 5), 'JMP LBL[99]', 'LBL[90:MISSED]', 'RO[1]=OFF', 'WAIT 0.30(sec)', 'L P[2:ABOVE PICK] 300mm/sec FINE', 'DO[7]=ON', 'WAIT DI[11]=ON', 'DO[7]=OFF', 'JMP LBL[10]', 'LBL[99]', 'ENDFOR', 'J P[1:HOME] 100% FINE'),
      kuka: K(['DECL INT N'], '$OUT[1] = FALSE', '$OUT[7] = FALSE', 'PTP HOME Vel=100 % DEFAULT', 'FOR N = 1 TO 3', '  REPEAT', '    WAIT FOR $IN[2]', '    PTP P2 Vel=100 % PDAT1', '    LIN P3 Vel=0.3 m/s CPDAT1', '    $OUT[1] = TRUE', '    WAIT SEC 0.5', '    IF NOT $IN[1] THEN', '      $OUT[1] = FALSE', '      WAIT SEC 0.3', '      LIN P2 Vel=0.3 m/s CPDAT2', '      $OUT[7] = TRUE', '      WAIT FOR $IN[11]', '      $OUT[7] = FALSE', '    ENDIF', '  UNTIL $IN[1]', '  LIN P2 Vel=0.3 m/s CPDAT2', ...kPlace('P4', 'P5').map((x) => '  ' + x), 'ENDFOR', 'PTP HOME Vel=100 % DEFAULT'),
    },
    grade: { tMax: 120 },
    tests: [{ d: '3 parts went to the outfeed', f: (S) => (outCount(S) === 3 ? true : outCount(S) + ' parts reached the outfeed') }, { d: 'The alarm lamp {DO7} was used for the missed pick and is off at the end', f: (S, H) => (!H.outEvents(S, 'DO', 7, 1).length ? 'the alarm lamp was never turned on' : S.sig.DO[7] ? 'the lamp is still on' : true) }, T.ended],
  });
  // ======================================================================
  level(8, 'Projects', 'Complete cells: inspection and sorting, machine tending to a pallet, and a cycle-time challenge.');
  const insp = [{}, { bad: true }, {}, {}, { bad: true }, {}];
  ex({
    id: 'R8.1', title: 'Inspection cell',
    scen: 'Every part must be shown to the camera: hold it over the camera ({P6}) until {DI12} (result ready) comes on; {DI13} on means bad. Good parts go on a 2 x 2 pallet (slot 1 = {P5}, 80 mm X, 100 mm Y), bad ones into the reject bin ({P7}). 6 parts.',
    concept: 'Putting it together: loops, a counter for the pallet slot, a sensor wait and a decision.',
    task: ['Pick each part, move it over the camera and wait for {DI12}.', 'Bad: drop it in the bin. Good: place it in the next free pallet slot.', 'Home at the end.'],
    hints: ['Keep a separate counter for the good parts - it decides the pallet slot.', '[[Slot offsets from the good-part count: PR[2,1]=(R[3] MOD 2)*80, PR[2,2]=(R[3] DIV 2)*100.||Use IF to choose the column and row, e.g. COL = GOOD - (GOOD/2)*2 does not work with REAL - keep ROW and COL as INT counters.]]'],
    cell: { boxes: [TBL(), INF(), BIN(), PAL(740, 120, 220, 220), { id: 'cam', label: 'camera', x: 350, y: -250, w: 90, d: 90, z0: 0, h: 200, kind: 'camera' }], feeders: [FEED({ count: 6, seq: insp })], zones: grid([700, 780], [70, 170]), camera: { x: 350, y: -250, z: 200, di: 12, badDi: 13, time: 0.5 } },
    pts: [[1, 'HOME', { j: HOME }], [2, 'ABOVE PICK', PA], [3, 'PICK', PK], [4, 'ABOVE SLOT 1', dn(700, 70, 420)], [5, 'SLOT 1', dn(700, 70, 300)], [6, 'CAMERA', dn(350, -250, 380)], [7, 'OVER BIN', BA]],
    prs: { 2: { x: 0, y: 0, z: 0, w: 0, p: 0, r: 0 } },
    sol: {
      fanuc: F('UFRAME_NUM=0', 'UTOOL_NUM=1', 'RO[1]=OFF', 'J P[1:HOME] 100% FINE', 'R[3]=0', 'FOR R[1]=1 TO 6', ...fPick(2, 3), 'J P[6:CAMERA] 100% FINE', 'WAIT DI[12]=ON', 'IF DI[13]=ON,JMP LBL[20]', 'PR[2,1]=(R[3] MOD 2)*80', 'PR[2,2]=(R[3] DIV 2)*100', ...fPlace(4, 5, 2), 'R[3]=R[3]+1', 'JMP LBL[30]', 'LBL[20:BAD]', 'J P[7:OVER BIN] 100% FINE', 'RO[1]=OFF', 'WAIT 0.30(sec)', 'LBL[30]', 'ENDFOR', 'J P[1:HOME] 100% FINE'),
      kuka: K(['DECL INT N, ROW, COL', 'DECL E6POS DROP, APP'], '$OUT[1] = FALSE', 'PTP HOME Vel=100 % DEFAULT', 'ROW = 0', 'COL = 0', 'FOR N = 1 TO 6', ...kPick(2, 3).map((x) => '  ' + x), '  PTP P6 Vel=100 % PDAT3', '  WAIT FOR $IN[12]', '  IF $IN[13] THEN', '    PTP P7 Vel=100 % PDAT4', '    $OUT[1] = FALSE', '    WAIT SEC 0.3', '  ELSE', '    DROP = P5', '    DROP.X = P5.X + COL * 80', '    DROP.Y = P5.Y + ROW * 100', '    APP = DROP', '    APP.Z = DROP.Z + 120', ...kPlace('APP', 'DROP').map((x) => '    ' + x), '    COL = COL + 1', '    IF COL > 1 THEN', '      COL = 0', '      ROW = ROW + 1', '    ENDIF', '  ENDIF', 'ENDFOR', 'PTP HOME Vel=100 % DEFAULT'),
    },
    grade: { tMax: 150 },
    tests: [
      { d: 'Every part was inspected', f: (S, H) => (H.ev(S, 'inspected').length === 6 ? true : H.ev(S, 'inspected').length + ' of 6 parts were inspected') },
      { d: 'The 4 good parts fill the pallet (one per slot)', f: (S, H) => { for (let i = 1; i <= 4; i++) { const p = H.partsIn(S, 'G' + i); if (p.length !== 1 || p[0].bad) return 'slot ' + i + (p.length ? ' has the wrong part(s)' : ' is empty'); } return true; } },
      { d: 'The 2 bad parts are in the bin', f: (S) => (S.parts.filter((q) => q.inBin && q.bad && !q.gone).length === 2 ? true : 'the bin does not hold the 2 bad parts') }, T.ended],
  });
  ex({
    id: 'R8.2', title: 'Machine tending to a pallet',
    scen: 'Machine 4 parts (as in R7.2) and put the finished parts on the 2 x 2 pallet next to the robot (slot 1 = {P8}, 90 mm X, 90 mm Y). When the pallet is full, turn {DO3} on and finish at home.',
    concept: 'A full production cycle: infeed, machine handshake, palletizing and a "done" signal to the PLC.',
    task: ['For 4 parts: pick, load the machine, start it, wait, unload.', 'Place each finished part in the next pallet slot.', 'Turn {DO3} on when all 4 are done, then home.'],
    hints: ['Reuse your R7.2 and R5.x programs.'],
    cell: MACH({ boxes: [INF(), { id: 'vise', label: 'machine vise', x: 800, y: 0, w: 120, d: 120, z0: 0, h: 300, kind: 'fixture' }, { id: 'stand', label: 'pallet stand', x: 645, y: 425, w: 300, d: 230, z0: 0, h: 250, kind: 'table' }, PAL(645, 425, 230, 210)], feeders: [FEED({ count: 4 })], zones: [zone('FIX', '', 800, 0, 60, 60)].concat(grid([600, 690], [380, 470])), outs: [], lights: [{ do: 5, color: 'green', label: 'Start machine', x: 1000, y: -230 }, { do: 3, color: 'amber', label: 'Pallet full', x: 1000, y: 330 }] }),
    pts: MPts.slice(0, 6).concat([[7, 'ABOVE SLOT 1', dn(600, 380, 420)], [8, 'SLOT 1', dn(600, 380, 300)]]).filter((p) => p[0] !== 6),
    prs: { 2: { x: 0, y: 0, z: 0, w: 0, p: 0, r: 0 } },
    sol: {
      fanuc: F('UFRAME_NUM=0', 'UTOOL_NUM=1', 'RO[1]=OFF', 'DO[3]=OFF', 'J P[1:HOME] 100% FINE', 'FOR R[1]=0 TO 3', ...fPick(2, 3), ...fTend, 'PR[2,1]=(R[1] MOD 2)*90', 'PR[2,2]=(R[1] DIV 2)*90', ...fPlace(7, 8, 2), 'ENDFOR', 'DO[3]=ON', 'J P[1:HOME] 100% FINE'),
      kuka: K(['DECL INT ROW, COL', 'DECL E6POS DROP, APP'], '$OUT[1] = FALSE', '$OUT[3] = FALSE', 'PTP HOME Vel=100 % DEFAULT', 'FOR ROW = 0 TO 1', 'FOR COL = 0 TO 1', ...kPick(2, 3), ...kTend, 'DROP = P8', 'DROP.X = P8.X + COL * 90', 'DROP.Y = P8.Y + ROW * 90', 'APP = DROP', 'APP.Z = DROP.Z + 120', ...kPlace('APP', 'DROP'), 'ENDFOR', 'ENDFOR', '$OUT[3] = TRUE', 'PTP HOME Vel=100 % DEFAULT'),
    },
    grade: { tMax: 180 },
    tests: [{ d: 'Every pallet slot holds one machined part', f: (S, H) => { for (let i = 1; i <= 4; i++) { const p = H.partsIn(S, 'G' + i); if (p.length !== 1 || !p[0].machined) return 'slot ' + i + (p.length ? ' has an unmachined part' : ' is empty'); } return true; } }, { d: '{DO3} (pallet full) is on at the end', f: (S) => (S.sig.DO[3] ? true : '{DO3} is off') }, T.noDrop, T.ended],
  });
  ex({
    id: 'R8.3', title: 'Cycle time challenge',
    scen: 'Move 6 parts from the infeed to the outfeed as fast as you can: the whole program (home to home) must take less than 22 seconds. No crashes, no dropped parts.',
    concept: 'Cycle time tuning: fast joint moves for travel, [[CNT||CONT]] on the points in the air, short linear moves only near the parts, and no longer waits than needed.',
    task: ['Write the 6-part loop.', 'Use [[CNT||CONT]] on approach and travel points, FINE only where the gripper opens or closes.', 'Get the time under 22 s.'],
    hints: ['Faster linear moves near the parts (e.g. 1000 mm/s) also help.', 'Wait for {GRIPPED} instead of a fixed time when picking.'],
    cell: { boxes: [INF(), OUTF()], feeders: [FEED({ count: 6, delay: 0.2, slideT: 0.8 })], zones: [OUTZ()], outs: OUTS() },
    pts: LPts,
    sol: {
      fanuc: F('UFRAME_NUM=0', 'UTOOL_NUM=1', 'RO[1]=OFF', 'J P[1:HOME] 100% CNT100', 'FOR R[1]=1 TO 6', 'J P[2:ABOVE PICK] 100% CNT50', 'WAIT DI[2]=ON', 'L P[3:PICK] 1000mm/sec FINE', 'RO[1]=ON', 'WAIT RI[1]=ON', 'L P[2:ABOVE PICK] 1000mm/sec CNT100', 'J P[4:ABOVE OUT] 100% CNT50', 'L P[5:PLACE OUT] 1000mm/sec FINE', 'RO[1]=OFF', 'WAIT 0.10(sec)', 'L P[4:ABOVE OUT] 1000mm/sec CNT100', 'ENDFOR', 'J P[1:HOME] 100% FINE'),
      kuka: K(['DECL INT N'], '$OUT[1] = FALSE', 'PTP HOME Vel=100 % DEFAULT', 'FOR N = 1 TO 6', '  PTP P2 CONT Vel=100 % PDAT1', '  WAIT FOR $IN[2]', '  LIN P3 Vel=1 m/s CPDAT1', '  $OUT[1] = TRUE', '  WAIT FOR $IN[1]', '  LIN P2 CONT Vel=1 m/s CPDAT2', '  PTP P4 CONT Vel=100 % PDAT2', '  LIN P5 Vel=1 m/s CPDAT3', '  $OUT[1] = FALSE', '  WAIT SEC 0.1', '  LIN P4 CONT Vel=1 m/s CPDAT4', 'ENDFOR', 'PTP HOME Vel=100 % DEFAULT'),
    },
    grade: { tMax: 90 },
    tests: [{ d: '6 parts went to the outfeed', f: (S) => (outCount(S) === 6 ? true : outCount(S) + ' parts reached the outfeed') }, T.noDrop, { d: 'Program time under 22 s', f: (S) => (S.endT !== undefined && S.endT - S.runStart < 22 ? true : 'it took ' + ((S.endT || S.t) - S.runStart).toFixed(1) + ' s') }, T.ended],
  });

  // ---------------------------------------------------------------- program data
  function toolPose(lang, p) { return lang === 'fanuc' ? { x: p[2], y: -p[1], z: p[0], w: 0, p: 0, r: 0 } : { x: p[0], y: p[1], z: p[2], w: 0, p: 0, r: 0 }; }
  function posVal(lang, def, o) {
    o = o || {};
    if (def.j) return { t: 'jnt', v: def.j.slice() };
    const p = R.downPos(lang, def.d[0], def.d[1], def.d[2], def.d[3]);
    if (lang === 'fanuc') { p.uf = o.uf || 0; p.ut = o.ut || 1; }
    return p;
  }
  function addPts(lang, list, prog) {
    for (const [n, label, def, o] of list || []) {
      const v = posVal(lang, def, o);
      v.cmt = label;
      if (lang === 'fanuc') {
        if (o && o.pr) { prog.pr[o.pr] = v; delete v.uf; delete v.ut; v.cmt = label; }
        else prog.programs.MAIN.pos[n] = v;
      } else prog.programs.MAIN.pos[n === 1 ? 'HOME' : 'P' + n] = v;
    }
  }
  function frames(ex, lang) {
    const tools = Object.assign({ grip: [150, 0, 0], pen: [200, 0, 0] }, ex.cell.tools || {});
    const f = { uf: R.clone(ex.uf || {}), ut: {} };
    f.ut[1] = toolPose(lang, ex.cell.tool === 'pen' ? tools.pen : tools.grip);
    if (ex.cell.tool === 'dual') f.ut[2] = toolPose(lang, tools.pen);
    return f;
  }
  function makeProg(ex, lang) {
    const st = ex.start ? ex.start[lang] : null;
    let prog;
    if (lang === 'fanuc') {
      const src = st ? (typeof st === 'string' ? { MAIN: st } : st) : { MAIN: FSTART };
      prog = { programs: {}, pr: {}, regs: {}, frames: frames(ex, lang), main: 'MAIN' };
      for (const n in src) prog.programs[n] = { text: src[n], pos: {} };
      for (const k in ex.prs || {}) prog.pr[k] = { t: 'cart', v: Object.assign({}, ex.prs[k]) };
    } else prog = { programs: { MAIN: { text: st || KSTART, pos: {} } }, frames: frames(ex, lang), main: 'MAIN' };
    addPts(lang, ex.pts, prog);
    return prog;
  }
  function solutionProg(ex, lang) {
    const p = makeProg(ex, lang);
    const s = ex.sol ? ex.sol[lang] : null;
    if (s) {
      if (lang === 'fanuc') { const src = typeof s === 'string' ? { MAIN: s } : s; for (const n in src) p.programs[n] = { text: src[n], pos: (p.programs[n] || {}).pos || {} }; }
      else p.programs.MAIN.text = s;
    }
    if (ex.solPts) addPts(lang, ex.solPts, p);
    if (ex.solFrames) for (const k in ex.solFrames) Object.assign(p.frames[k], R.clone(ex.solFrames[k]));
    return p;
  }
  const byId = {};
  X.list.forEach((e) => { byId[e.id] = e; });
  G.LLRobotEx = Object.assign(X, { byId, makeProg, solutionProg, toolPose, FSTART, KSTART });
  if (typeof module !== 'undefined') module.exports = G.LLRobotEx;
})(typeof window !== 'undefined' ? window : globalThis);
