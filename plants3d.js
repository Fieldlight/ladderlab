/* LadderLab 3D machine views (three.js, loaded on demand).
   A 3D view shows the same plant model as the 2D SVG view: view = LLPlants3D.view(plantInstance)
   returns { el, update(st, io), activate(), resetView(), setLabels(on), dispose() }.
   One WebGL renderer is shared by every view (browsers limit the number of WebGL contexts). */
(function (G) {
  const M = {};
  let R = null;          // shared renderer
  let active = null;     // view whose el holds the canvas
  let loopOn = false;
  let ok3d = null;

  M.supported = function () {
    if (ok3d !== null) return ok3d;
    try { const c = document.createElement('canvas'); ok3d = !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl'))); }
    catch (e) { ok3d = false; }
    return ok3d;
  };
  M.has = (type) => !!BUILD[type];
  M.hasPlant = (pl) => !!(pl && G.LLPlants && BUILD[M.typeOf(pl)]);
  M.load = function (cb) {
    if (G.THREE) { cb(true); return; }
    if (M._loading) { M._loading.push(cb); return; }
    M._loading = [cb];
    const s = document.createElement('script');
    s.src = 'three.min.js';
    s.onload = () => { const l = M._loading; M._loading = null; l.forEach((f) => f(!!G.THREE)); };
    s.onerror = () => { const l = M._loading; M._loading = null; l.forEach((f) => f(false)); };
    document.head.appendChild(s);
  };

  // ---------------------------------------------------------------- shared renderer + camera control
  function renderer() {
    if (R) return R;
    const T = G.THREE;
    R = new T.WebGLRenderer({ antialias: true });
    R.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    R.shadowMap.enabled = true;
    R.shadowMap.type = T.PCFSoftShadowMap;
    const cv = R.domElement;
    cv.className = 'plant3d-cv';
    cv.tabIndex = 0;
    let drag = null;
    cv.addEventListener('contextmenu', (e) => e.preventDefault());
    cv.addEventListener('pointerdown', (e) => {
      if (!active) return;
      cv.setPointerCapture(e.pointerId);
      drag = { x: e.clientX, y: e.clientY, pan: e.button === 2 || e.button === 1 || e.shiftKey };
    });
    cv.addEventListener('pointermove', (e) => {
      if (!drag || !active) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      drag.x = e.clientX; drag.y = e.clientY;
      const o = active.orbit;
      active.userMoved = true;
      if (drag.pan) {
        const T3 = G.THREE, cam = active.camera;
        const right = new T3.Vector3().setFromMatrixColumn(cam.matrix, 0);
        const up = new T3.Vector3().setFromMatrixColumn(cam.matrix, 1);
        const k = o.r * 0.0018;
        o.target.addScaledVector(right, -dx * k).addScaledVector(up, dy * k);
        o.target.y = Math.max(0, o.target.y);
      } else {
        o.theta -= dx * 0.008;
        o.phi = Math.max(0.12, Math.min(1.52, o.phi - dy * 0.008));
      }
      active.placeCamera();
    });
    const end = () => { drag = null; };
    cv.addEventListener('pointerup', end);
    cv.addEventListener('pointercancel', end);
    cv.addEventListener('wheel', (e) => {
      if (!active) return;
      e.preventDefault();
      const o = active.orbit;
      active.userMoved = true;
      o.r = Math.max(20, Math.min(320, o.r * Math.exp(e.deltaY * 0.0012)));
      active.placeCamera();
    }, { passive: false });
    cv.addEventListener('dblclick', () => { if (active) active.resetView(); });
    return R;
  }
  function loop() {
    if (!loopOn) return;
    requestAnimationFrame(loop);
    const v = active;
    if (!v || !v.el.isConnected) return;
    const now = performance.now();
    const anim = v.animate(now);
    if (v.dirty || anim) {
      v.dirty = false;
      const w = v.el.clientWidth, h = v.el.clientHeight;
      if (w > 0 && h > 0) {
        const sz = R.getSize(new G.THREE.Vector2());
        if (sz.x !== w || sz.y !== h) { R.setSize(w, h, false); R.domElement.style.width = w + 'px'; R.domElement.style.height = h + 'px'; }
        if (v.camera.aspect !== w / h) { v.camera.aspect = w / h; v.camera.updateProjectionMatrix(); if (!v.userMoved) v.fit(); }
        if (v.lblH !== h) { v.lblH = h; v.scene.traverse((o) => { if (o.isSprite && o.userData.sc) { const k = Math.min(0.06, 21 / h) * o.userData.sc; o.scale.set(4 * k, k, 1); } }); }
        R.render(v.scene, v.camera);
      }
    }
  }

  // ---------------------------------------------------------------- helpers
  function textSprite(text, opt) {
    const T = G.THREE;
    opt = opt || {};
    const cv = document.createElement('canvas');
    cv.width = 256; cv.height = 64;
    const tex = new T.CanvasTexture(cv);
    const mat = new T.SpriteMaterial({ map: tex, depthTest: false, transparent: true, sizeAttenuation: false });
    const sp = new T.Sprite(mat);
    const sc = opt.scale || 1;
    sp.userData.sc = sc;
    sp.scale.set(0.15 * sc, 0.0375 * sc, 1);
    sp.renderOrder = 10;
    let cur = null;
    const set = (t) => {
      t = String(t);
      if (t === cur) return;
      cur = t;
      const g = cv.getContext('2d');
      g.clearRect(0, 0, 256, 64);
      g.font = (opt.bold === false ? '' : 'bold ') + (opt.size || 30) + 'px Tahoma, Arial, sans-serif';
      const w = Math.min(250, g.measureText(t).width + 18);
      if (opt.bg !== null) {
        g.fillStyle = opt.bg || 'rgba(255,255,255,0.88)';
        g.strokeStyle = opt.border || '#456';
        g.lineWidth = 2;
        const x = (256 - w) / 2;
        g.beginPath(); g.rect(x, 8, w, 48); g.fill(); g.stroke();
      }
      g.fillStyle = opt.color || '#123';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(t, 128, 33, 240);
      tex.needsUpdate = true;
    };
    set(text);
    return { sprite: sp, set };
  }
  const mat = (color, o) => new G.THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.7, metalness: 0.1 }, o || {}));
  function mesh(geo, m, o) {
    const x = new G.THREE.Mesh(geo, m);
    if (o) { if (o.p) x.position.set(o.p[0], o.p[1], o.p[2]); if (o.r) x.rotation.set(o.r[0], o.r[1], o.r[2]); }
    x.castShadow = !(o && o.noCast);
    x.receiveShadow = true;
    return x;
  }

  // ---------------------------------------------------------------- base view
  function baseView(opts) {
    const T = G.THREE;
    const el = document.createElement('div');
    el.className = 'plant3d';
    const info = document.createElement('div');
    info.className = 'p3info';
    const help = document.createElement('div');
    help.className = 'p3help';
    help.textContent = 'Drag: rotate   Right-drag: pan   Wheel: zoom   Double-click: reset';
    el.append(info, help);
    const scene = new T.Scene();
    scene.background = new T.Color(0xdfe7ef);
    scene.fog = new T.Fog(0xdfe7ef, 220, 420);
    scene.add(new T.HemisphereLight(0xffffff, 0x60656c, 0.65));
    const sun = new T.DirectionalLight(0xffffff, 0.75);
    sun.position.set(-40, 90, 60);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    const s = opts.shadow || 90;
    Object.assign(sun.shadow.camera, { left: -s, right: s, top: s, bottom: -s, near: 10, far: 260 });
    sun.shadow.bias = -0.0005;
    scene.add(sun);
    const floor = mesh(new T.PlaneGeometry(600, 600), mat(0x9ea4aa, { roughness: 0.95 }), { r: [-Math.PI / 2, 0, 0], noCast: true });
    scene.add(floor);
    const grid = new T.GridHelper(400, 80, 0x9aa1a8, 0xa9afb5);
    grid.position.y = 0.02;
    scene.add(grid);
    const camera = new T.PerspectiveCamera(38, 1.6, 1, 900);
    const home = opts.home;
    const V = {
      el, info, scene, camera, dirty: true, labels: [], labelsOn: true, anims: [],
      orbit: { target: new T.Vector3().fromArray(home.target), r: home.r, theta: home.theta, phi: home.phi },
      placeCamera() {
        const o = V.orbit;
        camera.position.set(o.target.x + o.r * Math.sin(o.phi) * Math.sin(o.theta), o.target.y + o.r * Math.cos(o.phi), o.target.z + o.r * Math.sin(o.phi) * Math.cos(o.theta));
        camera.lookAt(o.target);
        camera.updateMatrixWorld();
        V.dirty = true;
      },
      fit() { V.orbit.r = home.r * Math.max(1, (home.aspect || 1.8) / (camera.aspect || 1)); V.placeCamera(); },
      resetView() { V.userMoved = false; Object.assign(V.orbit, { target: new T.Vector3().fromArray(home.target), r: home.r, theta: home.theta, phi: home.phi }); V.fit(); },
      label(text, pos, o) {
        const t = textSprite(text, o);
        t.sprite.position.set(pos[0], pos[1], pos[2]);
        scene.add(t.sprite);
        if (!(o && o.always)) V.labels.push(t.sprite);
        return t;
      },
      setLabels(on) { V.labelsOn = on; V.labels.forEach((l) => { l.visible = on; }); V.dirty = true; },
      activate() {
        const r = renderer();
        if (r.domElement.parentNode !== el) el.insertBefore(r.domElement, el.firstChild);
        active = V;
        V.dirty = true;
        if (!loopOn) { loopOn = true; requestAnimationFrame(loop); }
      },
      animate(now) {
        if (!V.anims.length) return false;
        V.anims = V.anims.filter((a) => {
          const t = Math.min(1, (now - a.t0) / a.ms);
          a.step(t);
          if (t >= 1) { if (a.done) a.done(); return false; }
          return true;
        });
        return true;
      },
      dispose() {
        if (active === V) active = null;
        scene.traverse((o) => {
          if (o.geometry) o.geometry.dispose();
          if (o.material) { const ms = Array.isArray(o.material) ? o.material : [o.material]; ms.forEach((m) => { if (m.map) m.map.dispose(); m.dispose(); }); }
        });
        if (R && R.domElement.parentNode === el) el.removeChild(R.domElement);
      },
    };
    V.placeCamera();
    if (window.ResizeObserver) { const ro = new ResizeObserver(() => { V.dirty = true; }); ro.observe(el); const d0 = V.dispose; V.dispose = () => { ro.disconnect(); d0(); }; }
    return V;
  }

  // ---------------------------------------------------------------- CONVEYOR
  function conveyor(pl) {
    const T = G.THREE;
    const c = pl.c, labels = pl.labels || {};
    const L = c.len, BW = 12, BT = 10, W = c.boxW;
    const V = baseView({ home: { target: [L / 2 + 2, 6, 0], r: 118, theta: -0.42, phi: 1.0, aspect: 2.0 }, shadow: L * 0.75 });
    const S = V.scene;
    const root = new T.Group();
    S.add(root);
    const frameM = mat(0x3567a6, { metalness: 0.35, roughness: 0.5 });
    const steelM = mat(0x9aa3ad, { metalness: 0.6, roughness: 0.4 });
    const darkM = mat(0x2c3036, { roughness: 0.6 });

    // belt with moving slats (canvas texture)
    const bc = document.createElement('canvas');
    bc.width = 64; bc.height = 16;
    const bg = bc.getContext('2d');
    bg.fillStyle = '#2b2e32'; bg.fillRect(0, 0, 64, 16);
    bg.fillStyle = '#3d4248'; bg.fillRect(0, 0, 10, 16);
    bg.fillStyle = '#23262a'; bg.fillRect(10, 0, 2, 16);
    const btex = new T.CanvasTexture(bc);
    btex.wrapS = btex.wrapT = T.RepeatWrapping;
    btex.repeat.set(L / 3, 1);
    const belt = mesh(new T.BoxGeometry(L, 0.5, BW), [darkM, darkM, mat(0xffffff, { map: btex, roughness: 0.9 }), darkM, darkM, darkM], { p: [L / 2, BT - 0.25, 0], noCast: true });
    root.add(belt);
    // side rails + legs
    for (const z of [-1, 1]) {
      root.add(mesh(new T.BoxGeometry(L + 2.4, 1.8, 0.5), frameM, { p: [L / 2, BT - 0.2, z * (BW / 2 + 0.25)] }));
      for (let x = 3; x <= L - 2; x += Math.max(16, (L - 5) / Math.max(1, Math.round((L - 5) / 20)))) {
        root.add(mesh(new T.BoxGeometry(0.9, BT - 1, 0.9), frameM, { p: [x, (BT - 1) / 2, z * (BW / 2 - 0.4)] }));
        root.add(mesh(new T.BoxGeometry(2.4, 0.3, 2.4), steelM, { p: [x, 0.15, z * (BW / 2 - 0.4)] }));
      }
    }
    for (let x = 3; x <= L - 2; x += 30) root.add(mesh(new T.BoxGeometry(0.6, 0.6, BW - 0.8), frameM, { p: [x, 2.2, 0] }));
    // end rollers
    const rollers = [];
    for (const x of [0, L]) {
      const piv = new T.Group();
      piv.position.set(x, BT - 0.9, 0);
      const cyl = mesh(new T.CylinderGeometry(0.95, 0.95, BW + 0.3, 10), mat(0x8d969f, { metalness: 0.6, roughness: 0.35, flatShading: true }), { r: [Math.PI / 2, 0, 0] });
      piv.add(cyl);
      root.add(piv);
      rollers.push(piv);
    }
    // drive motor + gearbox at the discharge end, far side
    const mz = -(BW / 2 + 3.4);
    const motorG = new T.Group();
    motorG.position.set(L - 1, BT - 1.5, mz);
    const motorM = mat(0x47607a, { metalness: 0.3, roughness: 0.5 });
    motorG.add(mesh(new T.CylinderGeometry(1.9, 1.9, 5.5, 22), motorM, { r: [Math.PI / 2, 0, 0], p: [0, 0, -1.2] }));
    for (let i = -3; i <= 3; i++) motorG.add(mesh(new T.BoxGeometry(0.25, 4.3, 5), motorM, { p: [0, 0, -1.2], r: [0, 0, i * 0.42] }));
    motorG.add(mesh(new T.BoxGeometry(3, 3.4, 2.4), mat(0x5b6670), { p: [0, 0, 2.6] }));
    motorG.add(mesh(new T.BoxGeometry(1.6, 1.2, 1.6), mat(0x333a40), { p: [0, 2.3, -1.2] }));
    const shaft = new T.Group();
    shaft.position.set(0, 0, 4.2);
    shaft.add(mesh(new T.CylinderGeometry(0.45, 0.45, 1.6, 8), steelM, { r: [Math.PI / 2, 0, 0] }));
    shaft.add(mesh(new T.BoxGeometry(0.25, 1.3, 0.25), mat(0xd0a000), { p: [0, 0.5, 0] }));
    motorG.add(shaft);
    root.add(motorG);
    root.add(mesh(new T.BoxGeometry(1, BT - 3, 1), frameM, { p: [L - 1, (BT - 3) / 2, mz] }));
    const beaconM = new T.MeshStandardMaterial({ color: 0x555555, emissive: 0x000000, roughness: 0.3 });
    root.add(mesh(new T.CylinderGeometry(0.25, 0.25, 2.2, 8), steelM, { p: [L - 1, BT + 1.9, mz - 1.2] }));
    const beacon = mesh(new T.SphereGeometry(0.75, 16, 12), beaconM, { p: [L - 1, BT + 3.4, mz - 1.2] });
    root.add(beacon);
    V.label(labels.run || 'Motor', [L - 1, BT + 6, mz - 1.5], { scale: 0.85 });
    if (labels.rev) V.label('Rev: ' + labels.rev, [L - 1, BT + 8.4, mz - 1.5], { scale: 0.75 });

    // infeed chute
    const chuteM = mat(0xa7adb3, { metalness: 0.5, roughness: 0.45 });
    const ch = new T.Group();
    ch.position.set(-9, BT + 3.4, 0);
    ch.rotation.z = -0.36;
    ch.add(mesh(new T.BoxGeometry(18, 0.4, BW - 2), chuteM));
    for (const z of [-1, 1]) ch.add(mesh(new T.BoxGeometry(18, 2, 0.4), frameM, { p: [0, 0.9, z * (BW / 2 - 0.8)] }));
    for (let x = -8; x <= 8; x += 2) ch.add(mesh(new T.CylinderGeometry(0.35, 0.35, BW - 2.4, 8), steelM, { r: [Math.PI / 2, 0, 0], p: [x, 0.35, 0] }));
    root.add(ch);
    for (const z of [-1, 1]) root.add(mesh(new T.BoxGeometry(0.8, BT + 5, 0.8), frameM, { p: [-16, (BT + 5) / 2, z * (BW / 2 - 1.4)] }));
    V.label('Infeed', [-12, BT + 11, 0], { scale: 0.8, always: true });

    // discharge: bin or end stop
    let binPile = null, binCount = null;
    const cardM = mat(0xc9a066, { roughness: 0.85 });
    const tallM = mat(0xb98a4a, { roughness: 0.85 });
    const redM = mat(0xc83232, { roughness: 0.5 });
    const tapeM = mat(0x9c7440, { roughness: 0.8 });
    if (c.end === 'bin') {
      const binM = mat(0x4f7d4f, { roughness: 0.6, side: T.DoubleSide });
      const bx = L + 8, bw = 11, bd = BW + 4, bh = 7;
      root.add(mesh(new T.BoxGeometry(bw, 0.4, bd), binM, { p: [bx, 0.2, 0] }));
      root.add(mesh(new T.BoxGeometry(bw, bh, 0.4), binM, { p: [bx, bh / 2, bd / 2] }));
      root.add(mesh(new T.BoxGeometry(bw, bh, 0.4), binM, { p: [bx, bh / 2, -bd / 2] }));
      root.add(mesh(new T.BoxGeometry(0.4, bh, bd), binM, { p: [bx + bw / 2, bh / 2, 0] }));
      root.add(mesh(new T.BoxGeometry(0.4, bh * 0.7, bd), binM, { p: [bx - bw / 2, bh * 0.35, 0] }));
      binPile = new T.Group();
      root.add(binPile);
      binCount = V.label('Delivered 0', [bx, bh + 5, 0], { scale: 1, always: true });
      binPile.userData = { n: -1, x: bx, bd };
    } else {
      root.add(mesh(new T.BoxGeometry(0.6, 8, BW), steelM, { p: [L + 0.3, BT + 4, 0] }));
      for (const z of [-1, 1]) root.add(mesh(new T.BoxGeometry(2, 1, 0.6), steelM, { p: [L - 0.2, BT + 0.5, z * (BW / 2 + 0.2)] }));
      binCount = V.label('Taken off 0', [L + 4, BT + 15, 4], { scale: 1, always: true });
    }

    // photo-eyes (through-beam across the belt; colour sensor looks down)
    const sensors = c.sensors.map((se) => {
      const hy = BT + (se.kind === 'tall' ? 8.2 : 3);
      const g = new T.Group();
      const ledM = new T.MeshStandardMaterial({ color: 0x444444, emissive: 0x000000 });
      const o = { se, g, ledM };
      if (se.kind === 'red') {
        const hy2 = BT + 15;
        g.add(mesh(new T.BoxGeometry(0.6, hy2 + 1, 0.6), steelM, { p: [se.x, (hy2 + 1) / 2, -(BW / 2 + 2)] }));
        g.add(mesh(new T.BoxGeometry(0.5, 0.5, BW / 2 + 2), steelM, { p: [se.x, hy2 + 0.5, -(BW / 4 + 1)] }));
        g.add(mesh(new T.BoxGeometry(1.8, 2.4, 1.8), mat(0x8a5cc8), { p: [se.x, hy2 - 0.9, 0] }));
        g.add(mesh(new T.SphereGeometry(0.4, 10, 8), ledM, { p: [se.x + 0.95, hy2 - 0.3, 0] }));
        const beamM = new T.MeshBasicMaterial({ color: 0xb070ff, transparent: true, opacity: 0.45 });
        const beam = new T.Mesh(new T.CylinderGeometry(0.12, 0.6, 1, 10, 1, true), beamM);
        g.add(beam);
        o.beam = beam; o.vertical = true; o.top = hy2 - 2.1;
        V.label(labels[se.role] || se.role, [se.x, hy2 + 3, 0], { scale: 0.8 });
      } else {
        const zE = -(BW / 2 + 1.6), zR = BW / 2 + 1.6;
        for (const z of [zE, zR]) g.add(mesh(new T.CylinderGeometry(0.3, 0.3, hy + 1, 8), steelM, { p: [se.x, (hy + 1) / 2, z] }));
        g.add(mesh(new T.BoxGeometry(1.4, 2.2, 1.4), mat(0xf0c020), { p: [se.x, hy, zE] }));
        g.add(mesh(new T.BoxGeometry(1.4, 1.6, 0.5), mat(0xc02020, { roughness: 0.3 }), { p: [se.x, hy, zR] }));
        g.add(mesh(new T.SphereGeometry(0.35, 10, 8), ledM, { p: [se.x, hy + 1.3, zE] }));
        const beamM = new T.MeshBasicMaterial({ color: 0xff2020, transparent: true, opacity: 0.55 });
        const beam = new T.Mesh(new T.CylinderGeometry(0.11, 0.11, 1, 6), beamM);
        beam.rotation.x = Math.PI / 2;
        g.add(beam);
        o.beam = beam; o.hy = hy; o.zE = zE + 0.7; o.zR = zR - 0.25;
        V.label(labels[se.role] || se.role, [se.x, hy + 3.4 + (c.sensors.indexOf(se) % 2) * 2.6, zE], { scale: 0.8 });
      }
      root.add(g);
      return o;
    });

    // diverters: pneumatic pusher on the near side pushes boxes to a reject chute on the far side
    const divs = c.diverters.map((d, i) => {
      const zc = BW / 2 + 6.5;
      const g = new T.Group();
      g.add(mesh(new T.CylinderGeometry(1.1, 1.1, 7, 16), mat(0xd8dde2, { metalness: 0.5, roughness: 0.3 }), { r: [Math.PI / 2, 0, 0], p: [d.x, BT + 2.6, zc] }));
      g.add(mesh(new T.BoxGeometry(2.6, 2.6, 0.8), frameM, { p: [d.x, BT + 2.6, zc + 3.7] }));
      g.add(mesh(new T.BoxGeometry(1, BT + 1.5, 1), frameM, { p: [d.x, (BT + 1.5) / 2, zc + 1] }));
      const rod = mesh(new T.CylinderGeometry(0.3, 0.3, 1, 8), steelM, { r: [Math.PI / 2, 0, 0] });
      const paddle = mesh(new T.BoxGeometry(W + 1, 4, 0.6), mat(0x3a8ad8), {});
      g.add(rod, paddle);
      // reject chute + bin on the far side
      const rz = -(BW / 2);
      const chute = mesh(new T.BoxGeometry(W + 3, 0.35, 8), chuteM, { p: [d.x, BT - 2.2, rz - 3.6], r: [-0.5, 0, 0] });
      g.add(chute);
      const rbM = mat(0xb05030, { side: T.DoubleSide });
      const rbz = rz - 11;
      g.add(mesh(new T.BoxGeometry(W + 5, 0.4, 7), rbM, { p: [d.x, 0.2, rbz] }));
      for (const s2 of [-1, 1]) g.add(mesh(new T.BoxGeometry(0.4, 4.5, 7), rbM, { p: [d.x + s2 * (W + 5) / 2, 2.25, rbz] }));
      g.add(mesh(new T.BoxGeometry(W + 5, 4.5, 0.4), rbM, { p: [d.x, 2.25, rbz - 3.5] }));
      g.add(mesh(new T.BoxGeometry(W + 5, 2.5, 0.4), rbM, { p: [d.x, 1.25, rbz + 3.5] }));
      root.add(g);
      const cnt = V.label((labels[d.role] || d.role) + ' 0', [d.x, BT + 7.5, zc + 1], { scale: 0.85 });
      const pile = new T.Group();
      root.add(pile);
      return { d, i, rod, paddle, zc, cnt, pile, rbz, n: -1 };
    });

    // boxes
    const geoS = new T.BoxGeometry(W * 0.97, 5.5, 8);
    const geoT = new T.BoxGeometry(W * 0.97, 10, 8);
    const tapeG = new T.BoxGeometry(W * 0.98, 0.06, 1.6);
    const edgeS = new T.EdgesGeometry(geoS), edgeT = new T.EdgesGeometry(geoT);
    const edgeM = new T.LineBasicMaterial({ color: 0x6b5332 });
    const jamM = new T.LineBasicMaterial({ color: 0xff0000 });
    const meshes = new Map();
    function boxMesh(b) {
      const g = new T.Group();
      const hgt = b.tall ? 10 : 5.5;
      const m = mesh(b.tall ? geoT : geoS, b.red ? redM : b.tall ? tallM : cardM);
      g.add(m);
      const e = new T.LineSegments(b.tall ? edgeT : edgeS, edgeM);
      g.add(e);
      if (!b.red) g.add(mesh(tapeG, tapeM, { p: [0, hgt / 2 + 0.03, 0], noCast: true }));
      g.userData = { h: hgt, edge: e, b };
      return g;
    }
    function smallPile(group, n, x, z, maxN, spread) {
      while (group.children.length) group.remove(group.children[0]);
      const k = Math.min(n, maxN);
      for (let i = 0; i < k; i++) {
        const m = mesh(geoS, cardM);
        const row = Math.floor(i / 3), col = i % 3;
        m.position.set(x + (col - 1) * 0.8 * (spread || 1), 3.2 + row * 5.6, z + (col - 1) * 4.2);
        m.rotation.y = (i * 1.7) % 0.6 - 0.3;
        m.scale.set(0.85, 1, 0.85);
        group.add(m);
      }
    }
    const jamLbl = V.label('JAM', [0, -50, 0], { scale: 0.8, color: '#fff', bg: '#d00000', border: '#700', always: true });
    let lastSt = null;

    V.update = function (st, io) {
      const run = io.out('run'), rev = io.out('rev');
      V.dirty = true;
      btex.offset.x = -((st.beltPos / 3) % 1);
      rollers.forEach((r) => { r.rotation.z = -st.beltPos / 0.95; });
      shaft.rotation.z = -st.beltPos * 0.9;
      beaconM.emissive.setHex(run && rev ? (Math.floor(performance.now() / 250) % 2 ? 0xff0000 : 0x000000) : run ? 0x00c000 : rev ? 0xd08000 : 0x000000);
      beaconM.color.setHex(run || rev ? 0xffffff : 0x555555);
      // boxes
      const seen = new Set();
      let jammed = null;
      for (const b of st.boxes) {
        seen.add(b.id);
        let g = meshes.get(b.id);
        if (!g) {
          g = boxMesh(b);
          meshes.set(b.id, g);
          root.add(g);
          const yy = BT + g.userData.h / 2;
          g.position.set(b.x, yy + 3, 0);
          V.anims.push({ t0: performance.now(), ms: 220, step: (t) => { g.position.y = yy + 3 * (1 - t * t); } });
        }
        g.userData.b = b;
        g.position.x = b.x;
        if (!V.anims.some((a) => a.g === g)) g.position.y = BT + g.userData.h / 2;
        g.rotation.y = b.jam ? 0.22 : 0;
        g.userData.edge.material = b.jam ? jamM : edgeM;
        if (b.jam) jammed = g;
      }
      if (jammed) jamLbl.sprite.position.set(jammed.position.x, BT + jammed.userData.h + 3, 0); else jamLbl.sprite.position.set(0, -50, 0);
      for (const [id, g] of meshes) {
        if (seen.has(id)) continue;
        meshes.delete(id);
        const b = g.userData.b, x0 = g.position.x, y0 = g.position.y;
        const dv = divs.find((q) => Math.abs(q.d.x - b.x) <= W / 2 + 1 && (st.dpos[q.d.role] || 0) > 0.3);
        let step;
        if (dv) step = (t) => { g.position.z = -t * (BW / 2 + 9); g.position.y = y0 - Math.max(0, t - 0.35) * (y0 - 3) / 0.65; g.rotation.x = -t * 0.6; };
        else if (c.end === 'bin' && x0 >= L - W) step = (t) => { g.position.x = x0 + t * 8; g.position.y = y0 - t * t * (y0 - 3); g.rotation.z = -t * 0.8; };
        else if (c.end === 'stop' && x0 >= L - W - 2) step = (t) => { g.position.y = y0 + t * 10; g.position.z = t * 14; };
        else step = (t) => { g.scale.setScalar(Math.max(0.01, 1 - t)); };
        V.anims.push({ g, t0: performance.now(), ms: 480, step, done: () => { root.remove(g); } });
      }
      // sensors
      for (const o of sensors) {
        const val = io.inVal(o.se.role);
        const det = o.se.nc ? !val : !!val;
        o.ledM.emissive.setHex(det ? 0xffa000 : 0x000000);
        o.ledM.color.setHex(det ? 0xffd080 : 0x444444);
        // where does the beam stop? (at the first box that is really in it)
        const inBeam = st.boxes.filter((b) => Math.abs(b.x - o.se.x) <= W / 2 && (o.se.kind === 'tall' ? b.tall : o.se.kind === 'red' ? b.red : true));
        if (o.vertical) {
          const bot = inBeam.length ? BT + (inBeam[0].tall ? 10 : 5.5) : BT + 0.1;
          const len = o.top - bot;
          o.beam.scale.set(1, len, 1);
          o.beam.position.set(o.se.x, bot + len / 2, 0);
          o.beam.material.opacity = inBeam.length ? 0.7 : 0.35;
        } else {
          const zEnd = inBeam.length ? -4 : o.zR;
          const len = zEnd - o.zE;
          o.beam.scale.set(1, len, 1);
          o.beam.position.set(o.se.x, o.hy, o.zE + len / 2);
        }
      }
      // diverters
      for (const q of divs) {
        const p = st.dpos[q.d.role] || 0;
        const zp = BW / 2 + 0.4 - p * (BW + 0.6);
        q.paddle.position.set(q.d.x, BT + 2.6, zp);
        const z0 = q.zc - 3.4;
        q.rod.scale.set(1, Math.max(0.01, z0 - zp), 1);
        q.rod.position.set(q.d.x, BT + 2.6, (z0 + zp) / 2);
        const n = st.v['div_' + q.d.role] || 0;
        q.cnt.set((labels[q.d.role] || q.d.role) + ' ' + n);
        if (n !== q.n) { q.n = n; smallPile(q.pile, n, q.d.x, q.rbz, 6, 1); q.pile.children.forEach((m) => { m.position.z = q.rbz + (m.position.z - q.rbz) * 0.35; }); }
      }
      // delivered
      if (binPile) {
        if (st.v.delivered !== binPile.userData.n) { binPile.userData.n = st.v.delivered; smallPile(binPile, st.v.delivered, binPile.userData.x, 0, 6, 3); }
        binCount.set('Delivered ' + st.v.delivered);
      } else binCount.set('Taken off ' + st.v.delivered);
      V.info.textContent = 'Fed ' + st.v.fed + '   On belt ' + st.boxes.length + (st.pending.length ? '   Waiting ' + st.pending.length : '') + (st.v.diverted ? '   Diverted ' + st.v.diverted : '') + (st.v.jams ? '   Jams ' + st.v.jams : '') + (run && rev ? '   MOTOR CONFLICT (fwd + rev)' : rev ? '   Reverse' : '');
      lastSt = st;
    };
    void lastSt;
    return V;
  }

  const BUILD = { conveyor };
  M.view = function (pl) { return BUILD[M.typeOf(pl)](pl); };
  M.typeOf = (pl) => Object.keys(G.LLPlants.P).find((k) => G.LLPlants.P[k] === pl.T);
  G.LLPlants3D = M;
})(typeof window !== 'undefined' ? window : globalThis);
