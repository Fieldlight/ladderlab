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
        let busy = V.tick ? !!V.tick(now) : false;
        if (!V.anims.length) return busy;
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

  // ---------------------------------------------------------------- shared bits for the other machines
  function ledMat() { return new G.THREE.MeshStandardMaterial({ color: 0x444444, emissive: 0x000000, roughness: 0.35 }); }
  function setLed(m, on, hex) { m.emissive.setHex(on ? (hex || 0xffa000) : 0x000000); m.color.setHex(on ? 0xffffff : 0x444444); }
  function lampMat(hex) { return new G.THREE.MeshStandardMaterial({ color: hex, emissive: 0x000000, roughness: 0.3 }); }
  function setLamp(m, on, hex, offHex) { m.emissive.setHex(on ? hex : 0x000000); m.color.setHex(on ? hex : (offHex || 0x333333)); }
  const STEEL = () => mat(0xa9b1b9, { metalness: 0.3, roughness: 0.45 });
  const FRAME = () => mat(0x3567a6, { metalness: 0.35, roughness: 0.5 });
  function pipeBetween(parent, a, b, r, m) {
    const T = G.THREE;
    const A = new T.Vector3().fromArray(a), B = new T.Vector3().fromArray(b);
    const len = A.distanceTo(B);
    const p = mesh(new T.CylinderGeometry(r, r, len, 12), m);
    p.position.copy(A).add(B).multiplyScalar(0.5);
    p.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), B.clone().sub(A).normalize());
    parent.add(p);
    return p;
  }
  function motorBlock(parent, pos, rotY, colorHex) {
    const T = G.THREE;
    const g = new T.Group();
    g.position.set(pos[0], pos[1], pos[2]);
    g.rotation.y = rotY || 0;
    const m = mat(colorHex || 0x47607a, { metalness: 0.3, roughness: 0.5 });
    g.add(mesh(new T.CylinderGeometry(1.6, 1.6, 4.5, 20), m, { r: [0, 0, Math.PI / 2] }));
    for (let i = -3; i <= 3; i++) g.add(mesh(new T.BoxGeometry(4, 0.2, 3.6), m, { r: [i * 0.42, 0, 0] }));
    g.add(mesh(new T.BoxGeometry(1.4, 1, 1.4), mat(0x333a40), { p: [0, 1.9, 0] }));
    const shaft = new T.Group();
    shaft.position.set(2.7, 0, 0);
    shaft.add(mesh(new T.CylinderGeometry(0.4, 0.4, 1.2, 8), STEEL(), { r: [0, 0, Math.PI / 2] }));
    shaft.add(mesh(new T.BoxGeometry(0.2, 1.1, 0.2), mat(0xd0a000), { p: [0, 0.4, 0] }));
    g.add(shaft);
    const lm = ledMat();
    g.add(mesh(new T.SphereGeometry(0.45, 10, 8), lm, { p: [-1.5, 2.1, 0] }));
    parent.add(g);
    return { g, shaft, led: lm };
  }
  function valveBlock(parent, pos, rotY) {
    const T = G.THREE;
    const g = new T.Group();
    g.position.set(pos[0], pos[1], pos[2]);
    g.rotation.y = rotY || 0;
    const body = mat(0x8c939b, { metalness: 0.5, roughness: 0.4 });
    g.add(mesh(new T.SphereGeometry(1.3, 14, 10), body));
    g.add(mesh(new T.CylinderGeometry(0.35, 0.35, 2.2, 8), STEEL(), { p: [0, 1.6, 0] }));
    const act = mat(0x606870, { roughness: 0.5 });
    g.add(mesh(new T.CylinderGeometry(1.5, 1.5, 1.3, 16), act, { p: [0, 3.1, 0] }));
    const ind = lampMat(0x22aa22);
    g.add(mesh(new T.CylinderGeometry(0.7, 0.7, 0.3, 12), ind, { p: [0, 3.9, 0] }));
    parent.add(g);
    return { g, ind };
  }

  // ---------------------------------------------------------------- TANK
  function tank(pl) {
    const T = G.THREE;
    const c = pl.c, labels = pl.labels || {};
    const V = baseView({ home: { target: [0, 18, 0], r: 112, theta: -0.5, phi: 1.13, aspect: 1.7 }, shadow: 70 });
    const S = V.scene;
    const R0 = 12, B = 7, H = 30;                      // radius, bottom height, height
    const yOf = (pct) => B + 0.6 + (H - 1.2) * pct / c.cap;
    const steel = STEEL(), frame = FRAME();
    for (const [x, z] of [[-8, -8], [8, -8], [-8, 8], [8, 8]]) S.add(mesh(new T.BoxGeometry(1, B, 1), frame, { p: [x, B / 2, z] }));
    S.add(mesh(new T.CylinderGeometry(R0 + 0.3, R0 + 0.3, 0.8, 40), steel, { p: [0, B, 0] }));
    S.add(mesh(new T.CylinderGeometry(R0 + 0.4, R0 + 0.4, 0.6, 40, 1, true), steel, { p: [0, B + H, 0] }));
    const glass = new T.MeshStandardMaterial({ color: 0xcfe3f2, transparent: true, opacity: 0.22, roughness: 0.1, metalness: 0.1, side: T.DoubleSide, depthWrite: false });
    const shell = new T.Mesh(new T.CylinderGeometry(R0, R0, H, 40, 1, true), glass);
    shell.position.set(0, B + H / 2, 0);
    S.add(shell);
    for (let k = 1; k < 4; k++) S.add(mesh(new T.TorusGeometry(R0 + 0.05, 0.12, 6, 48), steel, { p: [0, B + k * H / 4, 0], r: [Math.PI / 2, 0, 0], noCast: true }));
    const liqM = new T.MeshStandardMaterial({ color: 0x3f86d8, transparent: true, opacity: 0.78, roughness: 0.2 });
    const liq = new T.Mesh(new T.CylinderGeometry(R0 - 0.35, R0 - 0.35, 1, 40), liqM);
    S.add(liq);
    const lvl = V.label('Level 0%', [0, B + H + (c.mixer ? 13 : 7), 0], { scale: 1.1, always: true });
    const warn = V.label('OVERFLOWING!', [0, -80, 0], { scale: 1, color: '#fff', bg: '#d00000', border: '#700', always: true });
    const spillM = new T.MeshStandardMaterial({ color: 0x3f86d8, transparent: true, opacity: 0.55 });
    const spill = new T.Mesh(new T.CylinderGeometry(R0 + 1.2, R0 + 0.3, H, 40, 1, true), spillM);
    spill.position.set(0, B + H / 2, 0);
    spill.visible = false;
    S.add(spill);
    const pipeM = mat(0x7a858f, { metalness: 0.5, roughness: 0.4 });
    const waterM = new T.MeshStandardMaterial({ color: 0x4a90e0, transparent: true, opacity: 0.6 });
    const streams = [];
    // inlets: pipes from the left over the rim, valve on each
    const inl = c.inlets.map((i, k) => {
      const y = B + H + 3 + k * 3.2, z = -4 + k * 5;
      pipeBetween(S, [-45, y, z], [-R0 + 3, y, z], 0.7, pipeM);
      pipeBetween(S, [-R0 + 3, y, z], [-R0 + 3, B + H - 1, z], 0.7, pipeM);
      const v = valveBlock(S, [-28, y, z]);
      V.label(labels[i.role] || i.role, [-28, y + 6.5, z], { scale: 0.8 });
      V.label(i.label || 'Supply', [-44, y + 3, z], { scale: 0.7 });
      const st = new T.Mesh(new T.CylinderGeometry(0.45, 0.6, 1, 10), waterM);
      st.visible = false;
      S.add(st);
      streams.push({ m: st, x: -R0 + 3, z, top: B + H - 1 });
      return { i, v, st: streams[streams.length - 1] };
    });
    let inflowStream = null;
    if (c.inflow) {
      pipeBetween(S, [6, B + H + 14, 4], [6, B + H + 1, 4], 0.8, pipeM);
      V.label('Inflow', [6, B + H + 16, 4], { scale: 0.75, always: true });
      const st = new T.Mesh(new T.CylinderGeometry(0.5, 0.8, 1, 10), waterM);
      S.add(st);
      inflowStream = { m: st, x: 6, z: 4, top: B + H + 1 };
    }
    // outlets: pipes from the bottom to the right, pump or valve
    const outl = c.outlets.map((o, k) => {
      const y = B + 1.6 + k * 0.01, z = -5 + k * 6;
      pipeBetween(S, [0, B, z * 0.5], [0, y - 4, z * 0.5], 0.7, pipeM);
      pipeBetween(S, [0, y - 4, z * 0.5], [45, y - 4, z], 0.7, pipeM);
      const flowM = new T.MeshBasicMaterial({ color: 0x7fc0ff, transparent: true, opacity: 0 });
      const flow = new T.Mesh(new T.CylinderGeometry(0.75, 0.75, 1, 8), flowM);
      const A = new T.Vector3(0, y - 4, z * 0.5), Bv = new T.Vector3(45, y - 4, z);
      flow.position.copy(A).add(Bv).multiplyScalar(0.5);
      flow.scale.y = A.distanceTo(Bv);
      flow.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), Bv.clone().sub(A).normalize());
      S.add(flow);
      let dev;
      if (o.pump) {
        dev = motorBlock(S, [26, y - 4 + 2.4, z * 0.78], 0);
        S.add(mesh(new T.CylinderGeometry(1.8, 1.8, 1.4, 18), mat(0x2f6fb0), { p: [29.5, y - 4, z * 0.78], r: [0, 0, Math.PI / 2] }));
      } else dev = valveBlock(S, [26, y - 4, z * 0.78]);
      V.label(labels[o.role] || o.role, [26, y + 4, z * 0.78], { scale: 0.8 });
      const st = new T.Mesh(new T.CylinderGeometry(0.5, 0.8, y - 4, 10), waterM);
      st.position.set(45.5, (y - 4) / 2, z);
      st.visible = false;
      S.add(st);
      return { o, dev, flowM, st };
    });
    // level switches on the tank wall (float switch: head outside, float inside)
    const sws = c.switches.map((sw, k) => {
      const y = yOf(sw.at), ang = Math.PI * 0.75 + k * 0.32;
      const x = Math.cos(ang) * (R0 + 0.9), z = Math.sin(ang) * (R0 + 0.9);
      const head = mesh(new T.BoxGeometry(1.8, 1.8, 1.8), mat(0xf0c020), { p: [x, y, z] });
      S.add(head);
      const lm = ledMat();
      S.add(mesh(new T.SphereGeometry(0.4, 10, 8), lm, { p: [x, y + 1.2, z] }));
      const fl = new T.Group();
      fl.position.set(Math.cos(ang) * (R0 - 0.4), y, Math.sin(ang) * (R0 - 0.4));
      fl.rotation.y = -ang;
      const arm = mesh(new T.BoxGeometry(3, 0.25, 0.25), steel, { p: [-1.5, 0, 0] });
      const ball = mesh(new T.SphereGeometry(0.75, 12, 10), mat(0xff7a00), { p: [-3.2, 0, 0] });
      const hinge = new T.Group();
      hinge.add(arm, ball);
      fl.add(hinge);
      S.add(fl);
      V.label((labels[sw.role] || sw.role) + ' ' + sw.at + '%', [x * 1.25, y + 1.5, z * 1.25], { scale: 0.75 });
      return { sw, lm, hinge };
    });
    // level transmitter on the lid
    let lt = null;
    if (c.lt) {
      S.add(mesh(new T.CylinderGeometry(0.25, 0.25, H - 1, 8), steel, { p: [7, B + H / 2 + 0.5, -4] }));
      S.add(mesh(new T.BoxGeometry(2.6, 2, 2.6), mat(0xf0c020), { p: [7, B + H + 1.2, -4] }));
      const ltv = V.label('LT 0', [7, B + H + 4.5, -4], { scale: 0.8, color: '#0f0', bg: '#111', border: '#555' });
      V.label(labels.lt || 'Level transmitter', [7, B + H + 7.2, -4], { scale: 0.75 });
      lt = ltv;
    }
    // mixer
    let mix = null;
    if (c.mixer) {
      S.add(mesh(new T.BoxGeometry(R0 * 2 + 1, 0.6, 2), steel, { p: [0, B + H + 0.5, 0] }));
      const mb = motorBlock(S, [0, B + H + 3.2, 0], 0);
      mb.g.rotation.z = -Math.PI / 2;
      const imp = new T.Group();
      imp.position.set(0, B + 4, 0);
      imp.add(mesh(new T.CylinderGeometry(0.3, 0.3, H - 4, 8), steel, { p: [0, (H - 4) / 2, 0] }));
      imp.add(mesh(new T.BoxGeometry(8, 0.4, 1.4), steel, { r: [0.4, 0, 0] }));
      imp.add(mesh(new T.BoxGeometry(1.4, 0.4, 8), steel, { r: [0, 0, 0.4] }));
      S.add(imp);
      V.label(labels.mixer || 'Mixer', [0, B + H + 8, 0], { scale: 0.8 });
      mix = { mb, imp };
    }
    S.add(mesh(new T.BoxGeometry(6, 0.3, 6), mat(0x555a60), { p: [45.5, 0.15, 0], noCast: true }));
    function stream(sw, on, toY) {
      sw.m.visible = on;
      if (!on) return;
      const len = Math.max(0.2, sw.top - toY);
      sw.m.scale.y = len;
      sw.m.position.set(sw.x, toY + len / 2, sw.z);
    }
    V.update = function (st, io) {
      V.dirty = true;
      const top = yOf(st.level);
      const h = Math.max(0.05, top - (B + 0.6));
      liq.scale.y = h;
      liq.position.set(0, B + 0.6 + h / 2, 0);
      liq.visible = st.level > 0.05;
      lvl.set('Level ' + st.level.toFixed(1) + '%');
      const over = st.v.overflowMs > 0 && st.level >= c.cap - 0.01;
      spill.visible = over && inl.some((x) => io.out(x.i.role));
      warn.sprite.position.set(0, over ? B + H + 11 : -80, 0);
      inl.forEach((x) => { const on = !!io.out(x.i.role); setLamp(x.v.ind, on, 0x22dd22, 0x555555); stream(x.st, on, top); });
      if (inflowStream) { stream(inflowStream, true, top); inflowStream.m.scale.x = inflowStream.m.scale.z = st.storm ? 2 : 1; }
      outl.forEach((x) => {
        const on = !!io.out(x.o.role), flowing = on && st.level > 0.3;
        if (x.o.pump) { setLed(x.dev.led, on, 0x00d000); x.dev.shaft.rotation.x = on ? performance.now() / 60 : 0; } else setLamp(x.dev.ind, on, 0x22dd22, 0x555555);
        x.flowM.opacity = flowing ? 0.55 : 0;
        x.st.visible = flowing;
      });
      sws.forEach((x) => { const on = !!io.inVal(x.sw.role); setLed(x.lm, on, 0x20e020); x.hinge.rotation.z = st.level >= x.sw.at ? -0.5 : 0.5; });
      if (lt) lt.set('LT ' + io.inVal('lt'));
      if (mix) { const on = !!io.out('mixer'); setLed(mix.mb.led, on, 0x00d000); mix.imp.rotation.y = st.mixAngle / 120; }
      V.info.textContent = 'Level ' + st.level.toFixed(1) + '%' + (st.v.spilled > 0 ? '   Spilled ' + st.v.spilled.toFixed(1) + '%' : '') + (st.v.dryMs > 0 ? '   Pump ran dry' : '') + (c.demand ? '   Demand ' + c.demand + '%/s' : '');
    };
    return V;
  }

  // ---------------------------------------------------------------- PNEUMATIC STATION
  function pneumatic(pl) {
    const T = G.THREE;
    const c = pl.c, labels = pl.labels || {};
    const V = baseView({ home: { target: [0, 22, 0], r: 112, theta: -0.55, phi: 1.15, aspect: 1.6 }, shadow: 60 });
    const S = V.scene;
    const TT = 10;                                       // table top
    const steel = STEEL(), frame = FRAME();
    S.add(mesh(new T.BoxGeometry(70, 1.2, 34), mat(0x6b737b, { metalness: 0.4, roughness: 0.5 }), { p: [0, TT - 0.6, 0] }));
    for (const [x, z] of [[-33, -15], [33, -15], [-33, 15], [33, 15]]) S.add(mesh(new T.BoxGeometry(1.4, TT - 1.2, 1.4), frame, { p: [x, (TT - 1.2) / 2, z] }));
    for (let x = -30; x <= 30; x += 6) S.add(mesh(new T.BoxGeometry(0.3, 0.05, 33), mat(0x50575e), { p: [x, TT + 0.03, 0], noCast: true }));
    const barM = mat(0xd7dde3, { metalness: 0.6, roughness: 0.25 });
    const capM = mat(0x3a4148, { metalness: 0.3, roughness: 0.5 });
    const rodM = mat(0xeef2f5, { metalness: 0.8, roughness: 0.15 });
    // a cylinder built along +x in its own group; place/rotate the group
    function cylinder(y, pos, rot, barrel, stroke, toolGeo, toolMat) {
      const g = new T.Group();
      g.position.set(pos[0], pos[1], pos[2]);
      if (rot) g.rotation.set(rot[0], rot[1], rot[2]);
      g.add(mesh(new T.CylinderGeometry(1.6, 1.6, barrel, 20), barM, { r: [0, 0, Math.PI / 2], p: [barrel / 2, 0, 0] }));
      g.add(mesh(new T.BoxGeometry(1.2, 3.8, 3.8), capM, { p: [0.6, 0, 0] }));
      g.add(mesh(new T.BoxGeometry(1.2, 3.8, 3.8), capM, { p: [barrel - 0.6, 0, 0] }));
      const rod = mesh(new T.CylinderGeometry(0.55, 0.55, 1, 12), rodM, { r: [0, 0, Math.PI / 2] });
      g.add(rod);
      const tool = mesh(toolGeo, toolMat);
      g.add(tool);
      const sw = {};
      for (const [k, x] of [['in', 2.4], ['out', barrel - 2.4]]) {
        if (y[k] === false) continue;
        g.add(mesh(new T.BoxGeometry(1.6, 0.6, 0.8), mat(0x222222), { p: [x, 1.8, 0] }));
        const lm = ledMat();
        g.add(mesh(new T.SphereGeometry(0.32, 8, 6), lm, { p: [x + 0.6, 2.25, 0] }));
        sw[k] = lm;
      }
      // solenoid valve on the back end with one LED per coil
      g.add(mesh(new T.BoxGeometry(2.2, 2.6, 2.2), mat(0x2c58a0), { p: [-1.3, 0, 0] }));
      const coilE = ledMat(), coilR = ledMat();
      g.add(mesh(new T.SphereGeometry(0.34, 8, 6), coilE, { p: [-1.3, 1.6, 0.55] }));
      if (y.ret) g.add(mesh(new T.SphereGeometry(0.34, 8, 6), coilR, { p: [-1.3, 1.6, -0.55] }));
      const tw = toolGeo.parameters.width || 1;
      const set = (p) => {
        const len = 0.6 + p * stroke;
        rod.scale.y = len;
        rod.position.set(barrel + len / 2, 0, 0);
        tool.position.set(barrel + len + tw / 2, 0, 0);
      };
      set(0);
      S.add(g);
      return { y, g, set, sw, coilE, coilR };
    }
    const cyls = [];
    const part = new T.Group();
    const partM = mat(0xc8d2dc, { metalness: 0.45, roughness: 0.35 });
    part.add(mesh(new T.BoxGeometry(8, 6, 8), partM, { p: [0, 3, 0] }));
    const hole = mesh(new T.CylinderGeometry(0.9, 0.9, 0.1, 16), mat(0x111111), { p: [0, 6.06, 0], noCast: true });
    hole.visible = false;
    part.add(hole);
    part.position.set(0, TT, 0);
    S.add(part);
    const plate = mesh(new T.BoxGeometry(12, 0.6, 12), mat(0x4a5158), { p: [0, TT + 0.3, 0] });
    S.add(plate);
    part.position.y = TT + 0.6;
    let spin = null;
    const partTop = TT + 0.6 + 6;
    const isDrill = c.rules === 'drill';
    const vertTop = partTop + (isDrill ? 16 : 10.5);   // bottom end of the vertical cylinder barrel
    if (c.rules === 'press' || c.rules === 'drill') {
      // C-frame column holding the vertical cylinder
      const colH = vertTop + 14 - TT;
      S.add(mesh(new T.BoxGeometry(5, colH, 5), frame, { p: [0, TT + colH / 2, -12] }));
      S.add(mesh(new T.BoxGeometry(5, 4, 14), frame, { p: [0, vertTop + 12, -6] }));
    }
    c.cyl.forEach((y, i) => {
      const lbl = labels[y.id + '_ext'] || y.label || y.id;
      if ((c.rules === 'press' && y.id === (c.tool || 'A')) || (c.rules === 'drill' && y.id === 'B')) {
        const tg = isDrill ? new T.BoxGeometry(3, 4.6, 4.6) : new T.BoxGeometry(2, 10, 10);
        const cy = cylinder(y, [0, vertTop + 12, 0], [0, 0, -Math.PI / 2], 12, isDrill ? 9.8 : 7.9, tg, isDrill ? mat(0x30343a) : mat(0xb0461e, { metalness: 0.4 }));
        cyls.push(cy);
        if (isDrill) {
          const bit = new T.Group();
          bit.add(mesh(new T.CylinderGeometry(0.35, 0.1, 4, 8), mat(0xc9b46a, { metalness: 0.8, roughness: 0.3, flatShading: true }), { p: [0, -2, 0] }));
          bit.add(mesh(new T.BoxGeometry(0.15, 3.5, 0.9), mat(0xc9b46a, { metalness: 0.8 }), { p: [0, -1.8, 0] }));
          S.add(bit);
          const sm = motorBlock(S, [0, 0, 0], 0, 0x506a50);
          sm.g.rotation.z = Math.PI / 2;
          sm.g.scale.setScalar(0.7);
          spin = { bit, sm, cy };
          V.label(labels.spindle || 'Spindle', [5, vertTop + 2, 0], { scale: 0.75 });
        }
        V.label(lbl, [0, vertTop + 17, 0], { scale: 0.85 });
      } else {
        const z = c.rules === 'none' ? (i - (c.cyl.length - 1) / 2) * 13 : 0;
        const x0 = c.rules === 'none' ? -24 : -30;
        const stroke = c.rules === 'drill' ? 11.8 : 22;
        const cy = cylinder(y, [x0, TT + 0.6 + 3, z], null, 12, stroke, new T.BoxGeometry(1.6, 5, 7), mat(0x2f6fb0));
        cyls.push(cy);
        V.label(lbl, [x0 + 6, TT + 9, z], { scale: 0.85 });
      }
    });
    if (c.rules !== 'none' || c.part) {
      part.visible = true;
    }
    part.position.x = c.rules === 'none' ? 26 : 0;
    plate.position.x = part.position.x;
    const showPart = !!c.part || c.rules !== 'none';
    let pp = null;
    if (c.part) {
      S.add(mesh(new T.BoxGeometry(1.2, 2.4, 1.2), mat(0xf0c020), { p: [part.position.x + 8, TT + 1.8, 6] }));
      const lm = ledMat();
      S.add(mesh(new T.SphereGeometry(0.35, 8, 6), lm, { p: [part.position.x + 8, TT + 3.3, 6] }));
      V.label(labels.part || 'Part sensor', [part.position.x + 10, TT + 6, 7], { scale: 0.75 });
      pp = lm;
    }
    const done = V.label('Parts done 0', [part.position.x + 22, TT + 3, 15], { scale: 0.9, always: true });
    const air = V.label('LOW AIR PRESSURE', [0, -80, 0], { scale: 0.9, color: '#000', bg: '#ffd000', border: '#850', always: true });
    V.update = function (st, io) {
      V.dirty = true;
      for (const cy of cyls) {
        const p = st.pos[cy.y.id];
        cy.set(p);
        if (cy.sw.in) setLed(cy.sw.in, !!io.inVal(cy.y.id + '_in'), 0xff3030);
        if (cy.sw.out) setLed(cy.sw.out, !!io.inVal(cy.y.id + '_out'), 0xff3030);
        setLed(cy.coilE, !!io.out(cy.y.id + '_ext'), 0xffa000);
        if (cy.y.ret) setLed(cy.coilR, !!io.out(cy.y.id + '_ret'), 0xffa000);
      }
      if (spin) {
        const p = st.pos.B;
        const tipY = vertTop - (0.6 + p * 9.8) - 3;   // bottom of the drill head
        spin.bit.position.set(0, tipY + 0.4, 0);
        spin.bit.rotation.y = st.spin / 20;
        spin.sm.g.position.set(0, tipY + 1.5, 4.2);
        spin.sm.shaft.rotation.x = st.spin / 20;
        setLed(spin.sm.led, !!io.out('spindle'), 0x00d000);
      }
      part.visible = showPart && !!st.part;
      partM.color.setHex(st.part && st.part.done ? 0x3a9a4a : 0xc8d2dc);
      hole.visible = !!(st.part && st.part.done && c.rules === 'drill');
      if (pp) setLed(pp, !!io.inVal('part'), 0xffa000);
      done.set('Parts done ' + st.v.done + (st.v.crashes ? '  CRASH x' + st.v.crashes : '') + (st.v.unclamped ? '  unclamped x' + st.v.unclamped : ''));
      air.sprite.position.set(0, st.lowAir ? TT + 26 : -80, -10);
      V.info.textContent = (st.lowAir ? 'LOW AIR   ' : '') + 'Parts done ' + st.v.done + (st.v.airStrokes ? '   Strokes without a part ' + st.v.airStrokes : '') + (st.log.length ? '   Sequence ' + st.log.slice(-8).join(' ') : '');
    };
    return V;
  }

  // ---------------------------------------------------------------- OVERHEAD DOOR
  function door(pl) {
    const T = G.THREE;
    const c = pl.c, labels = pl.labels || {};
    const V = baseView({ home: { target: [0, 13, 0], r: 100, theta: -0.45, phi: 1.2, aspect: 1.6 }, shadow: 60 });
    const S = V.scene;
    const OW = 30, OH = 24, WT = 2, WH = 36;
    const wallM = mat(0xc7b9a3, { roughness: 0.9 });
    S.add(mesh(new T.BoxGeometry(22, WH, WT), wallM, { p: [-(OW / 2 + 11), WH / 2, 0] }));
    S.add(mesh(new T.BoxGeometry(22, WH, WT), wallM, { p: [OW / 2 + 11, WH / 2, 0] }));
    S.add(mesh(new T.BoxGeometry(OW, WH - OH, WT), wallM, { p: [0, OH + (WH - OH) / 2, 0] }));
    S.add(mesh(new T.BoxGeometry(OW + 64, 0.4, 40), mat(0x8e9298, { roughness: 0.95 }), { p: [0, 0.2, 18], noCast: true }));
    for (const s2 of [-1, 1]) S.add(mesh(new T.BoxGeometry(1, OH, 1.2), mat(0x666b70), { p: [s2 * (OW / 2 + 0.2), OH / 2, 1.6] }));
    // roll-up door: slats texture, drum above the opening
    const dc = document.createElement('canvas');
    dc.width = 16; dc.height = 64;
    const dg = dc.getContext('2d');
    dg.fillStyle = '#d8dde2'; dg.fillRect(0, 0, 16, 64);
    for (let y = 0; y < 64; y += 8) { dg.fillStyle = '#9aa2aa'; dg.fillRect(0, y, 16, 1.5); dg.fillStyle = '#f2f4f6'; dg.fillRect(0, y + 2, 16, 1); }
    const dtex = new T.CanvasTexture(dc);
    dtex.wrapS = dtex.wrapT = T.RepeatWrapping;
    const doorM = mat(0xffffff, { map: dtex, metalness: 0.3, roughness: 0.5 });
    const dr = mesh(new T.BoxGeometry(OW - 0.4, 1, 0.5), doorM);
    S.add(dr);
    const bar = mesh(new T.BoxGeometry(OW - 0.2, 0.8, 0.9), mat(0x2b3036));
    S.add(bar);
    S.add(mesh(new T.BoxGeometry(OW + 3, 5, 5.5), mat(0x7d8790, { metalness: 0.4 }), { p: [0, OH + 3, 3] }));
    const mot = motorBlock(S, [OW / 2 + 4.5, OH + 3, 3], Math.PI, 0x47607a);
    V.label((labels.up || 'Up') + ' / ' + (labels.down || 'Down'), [OW / 2 + 5, OH + 8, 3], { scale: 0.8 });
    // limit switches inside the left guide
    const lsw = {};
    for (const [k, y] of [['open_ls', OH - 1.5], ['closed_ls', 1.5]]) {
      if (!c.has[k]) continue;
      S.add(mesh(new T.BoxGeometry(1.4, 2, 1.4), mat(0x222222), { p: [-(OW / 2 + 1.6), y, 2.4] }));
      const lm = ledMat();
      S.add(mesh(new T.SphereGeometry(0.35, 8, 6), lm, { p: [-(OW / 2 + 1.6), y + 1.3, 2.4] }));
      V.label(labels[k], [-(OW / 2 + 7), y + 1, 3], { scale: 0.75 });
      lsw[k] = lm;
    }
    // photo-eye across the opening
    let eye = null;
    if (c.has.eye) {
      const hy = 2.5;
      S.add(mesh(new T.BoxGeometry(1.2, 1.8, 1.2), mat(0xf0c020), { p: [-(OW / 2 - 0.6), hy, 3.2] }));
      S.add(mesh(new T.BoxGeometry(1.2, 1.4, 0.4), mat(0xc02020), { p: [OW / 2 - 0.6, hy, 3.2] }));
      const lm = ledMat();
      S.add(mesh(new T.SphereGeometry(0.32, 8, 6), lm, { p: [-(OW / 2 - 0.6), hy + 1.2, 3.2] }));
      const beam = new T.Mesh(new T.CylinderGeometry(0.1, 0.1, 1, 6), new T.MeshBasicMaterial({ color: 0xff2020, transparent: true, opacity: 0.6 }));
      beam.rotation.z = Math.PI / 2;
      S.add(beam);
      V.label(labels.eye, [-(OW / 2 - 1), hy + 4, 5], { scale: 0.75 });
      eye = { lm, beam, hy };
    }
    let beacon = null;
    if (c.has.beacon) {
      const bm = lampMat(0xffa000);
      S.add(mesh(new T.CylinderGeometry(0.9, 1, 0.6, 14), mat(0x333333), { p: [-(OW / 2 + 5), OH + 6.3, 1.4] }));
      S.add(mesh(new T.SphereGeometry(1.1, 14, 10), bm, { p: [-(OW / 2 + 5), OH + 7.4, 1.4] }));
      V.label(labels.beacon, [-(OW / 2 + 5), OH + 10.5, 1.4], { scale: 0.75 });
      beacon = bm;
    }
    // the car
    const car = new T.Group();
    const body = mat(0xb02a2a, { metalness: 0.4, roughness: 0.35 });
    car.add(mesh(new T.BoxGeometry(12, 4, 22), body, { p: [0, 3.2, 0] }));
    car.add(mesh(new T.BoxGeometry(11, 4, 11), mat(0x6f8fa8, { metalness: 0.2, roughness: 0.15 }), { p: [0, 7.1, -1] }));
    for (const [x, z] of [[-5.6, -7], [5.6, -7], [-5.6, 7], [5.6, 7]]) car.add(mesh(new T.CylinderGeometry(2, 2, 1.4, 16), mat(0x1c1c1c), { r: [0, 0, Math.PI / 2], p: [x, 2, z] }));
    S.add(car);
    let carZ = 40, carWant = 40;
    const hit = V.label('HIT THE CAR!', [0, -80, 0], { scale: 1, color: '#fff', bg: '#d00000', border: '#700', always: true });
    const pctL = V.label('Door 0% open', [0, WH + 4, 0], { scale: 0.95, always: true });
    let last = null;
    V.update = function (st, io) {
      V.dirty = true;
      last = { st, io };
      const bottom = st.pos * OH;
      const hgt = Math.max(0.3, OH - bottom);
      dr.scale.y = hgt;
      dr.position.set(0, bottom + hgt / 2, 1.6);
      dtex.repeat.set(1, hgt / 3);
      dtex.offset.y = -bottom / 3;
      bar.position.set(0, bottom + 0.4, 1.6);
      const up = io.out('up'), dn = io.out('down');
      setLed(mot.led, up || dn, up && dn ? 0xff0000 : 0x00d000);
      mot.shaft.rotation.x = st.pos * 40;
      for (const k in lsw) setLed(lsw[k], !!io.inVal(k), 0x20e020);
      carWant = st.obstacle ? 13 : 40;
      if (eye) setLed(eye.lm, !!io.inVal('eye'), 0xffa000);
      if (beacon) setLamp(beacon, !!io.out('beacon') && Math.floor(performance.now() / 300) % 2 === 0, 0xffa000, 0x6a4a10);
      hit.sprite.position.set(0, st.v.hits ? WH + 8 : -80, 4);
      pctL.set('Door ' + Math.round(st.pos * 100) + '% open');
      V.info.textContent = (up && dn ? 'BOTH MOTOR DIRECTIONS ON   ' : up ? 'Opening   ' : dn ? 'Closing   ' : '') + 'Opens ' + st.v.opens + '   Closes ' + st.v.closes + (st.v.hits ? '   Hit the car x' + st.v.hits : '') + (st.v.overUpMs + st.v.overDownMs > 300 ? '   Motor stalled against a stop' : '');
    };
    V.tick = function () {
      const moving = Math.abs(carZ - carWant) > 0.05;
      if (moving) carZ += Math.sign(carWant - carZ) * Math.min(Math.abs(carWant - carZ), 0.6);
      car.position.set(0, 0, carZ);
      car.visible = carZ < 39.9;
      if (eye) {
        const blocked = carZ < 24;
        const x0 = -(OW / 2 - 1.2), x1 = blocked ? -6 : OW / 2 - 0.8;
        eye.beam.scale.y = x1 - x0;
        eye.beam.position.set((x0 + x1) / 2, eye.hy, 3.2);
      }
      if (beacon && last && last.io.out('beacon')) { setLamp(beacon, Math.floor(performance.now() / 300) % 2 === 0, 0xffa000, 0x6a4a10); return true; }
      return moving;
    };
    return V;
  }

  // ---------------------------------------------------------------- TRAFFIC INTERSECTION
  function traffic(pl) {
    const T = G.THREE;
    const c = pl.c, labels = pl.labels || {};
    const V = baseView({ home: { target: [0, 2, 4], r: 120, theta: -0.62, phi: 0.95, aspect: 1.6 }, shadow: 90 });
    const S = V.scene;
    const RW = 16;                                   // road width
    const road = mat(0x3c3f44, { roughness: 0.95 });
    S.add(mesh(new T.BoxGeometry(300, 0.3, 300), mat(0x6f9a5a, { roughness: 1 }), { p: [0, 0.1, 0], noCast: true }));
    S.add(mesh(new T.BoxGeometry(RW, 0.35, 300), road, { p: [0, 0.2, 0], noCast: true }));
    S.add(mesh(new T.BoxGeometry(300, 0.36, RW), road, { p: [0, 0.2, 0], noCast: true }));
    const paint = new T.MeshBasicMaterial({ color: 0xf2f2f2 });
    const yel = new T.MeshBasicMaterial({ color: 0xe8c020 });
    for (let z = RW / 2 + 3; z < 150; z += 7) { S.add(mesh(new T.BoxGeometry(0.4, 0.05, 3.5), yel, { p: [0, 0.4, z], noCast: true })); S.add(mesh(new T.BoxGeometry(0.4, 0.05, 3.5), yel, { p: [0, 0.4, -z], noCast: true })); }
    for (let x = RW / 2 + 3; x < 150; x += 7) { S.add(mesh(new T.BoxGeometry(3.5, 0.05, 0.4), yel, { p: [x, 0.4, 0], noCast: true })); S.add(mesh(new T.BoxGeometry(3.5, 0.05, 0.4), yel, { p: [-x, 0.4, 0], noCast: true })); }
    S.add(mesh(new T.BoxGeometry(RW / 2, 0.05, 0.7), paint, { p: [RW / 4, 0.42, RW / 2 + 1], noCast: true }));      // NS stop line (cars come from +z going -z, right lane x>0)
    S.add(mesh(new T.BoxGeometry(0.7, 0.05, RW / 2), paint, { p: [-(RW / 2 + 1), 0.42, RW / 4], noCast: true }));   // EW stop line (from -x going +x, lane z>0)
    if (c.has.walk) for (let i = 0; i < 7; i++) S.add(mesh(new T.BoxGeometry(1.4, 0.05, 4), paint, { p: [-RW / 2 + 1.2 + i * 2.3, 0.42, -(RW / 2 + 3)], noCast: true }));
    // signal heads
    function head(pos, rotY, lbl) {
      const g = new T.Group();
      g.position.set(pos[0], 0, pos[2]);
      g.rotation.y = rotY;
      g.add(mesh(new T.CylinderGeometry(0.4, 0.5, 14, 10), mat(0x50555a), { p: [0, 7, 0] }));
      g.add(mesh(new T.BoxGeometry(2.6, 7.4, 1.8), mat(0x1a1a1a), { p: [0, 15, 0] }));
      const L = {};
      [['r', 0xff2020, 17.3], ['y', 0xffb000, 15], ['g', 0x20e040, 12.7]].forEach(([k, hex, y]) => {
        const m = lampMat(hex);
        g.add(mesh(new T.SphereGeometry(0.85, 14, 10), m, { p: [0, y, 0.9] }));
        g.add(mesh(new T.BoxGeometry(2, 0.25, 1.2), mat(0x1a1a1a), { p: [0, y + 1.05, 1.4] }));
        L[k] = { m, hex };
      });
      S.add(g);
      V.label(lbl, [pos[0], 21, pos[2]], { scale: 0.8 });
      return L;
    }
    const NS = head([RW / 2 + 3, 0, RW / 2 + 3], 0, 'Main road');
    const EW = c.has.ew_r ? head([-(RW / 2 + 3), 0, RW / 2 + 3], -Math.PI / 2, 'Side road') : null;
    let walk = null;
    if (c.has.walk) {
      const g = new T.Group();
      g.position.set(-(RW / 2 + 3), 0, -(RW / 2 + 3));
      g.add(mesh(new T.CylinderGeometry(0.35, 0.4, 9, 8), mat(0x50555a), { p: [0, 4.5, 0] }));
      g.add(mesh(new T.BoxGeometry(2.6, 2.6, 1.4), mat(0x1a1a1a), { p: [0, 10, 0] }));
      const m = lampMat(0xffffff);
      g.add(mesh(new T.BoxGeometry(2, 2, 0.2), m, { p: [0.75, 10, 0], r: [0, Math.PI / 2, 0] }));
      S.add(g);
      V.label(labels.walk || 'Walk', [-(RW / 2 + 3), 13.5, -(RW / 2 + 3)], { scale: 0.8 });
      walk = m;
    }
    let loop = null;
    if (c.has.ew_car) {
      S.add(mesh(new T.BoxGeometry(6, 0.05, RW / 2 - 2), new T.MeshBasicMaterial({ color: 0x222222 }), { p: [-(RW / 2 + 5), 0.41, RW / 4], noCast: true }));
      const edge = new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(6, 0.05, RW / 2 - 2)), new T.LineBasicMaterial({ color: 0xffd000 }));
      edge.position.set(-(RW / 2 + 5), 0.45, RW / 4);
      S.add(edge);
      S.add(mesh(new T.BoxGeometry(1.6, 3, 1.2), mat(0x8a8f94), { p: [-(RW / 2 + 5), 1.5, RW / 2 + 2.5] }));
      const lm = ledMat();
      S.add(mesh(new T.SphereGeometry(0.4, 8, 6), lm, { p: [-(RW / 2 + 5), 3.4, RW / 2 + 2.5] }));
      V.label(labels.ew_car || 'Car sensor', [-(RW / 2 + 5), 6, RW / 2 + 2.5], { scale: 0.75 });
      loop = lm;
    }
    // car pools
    function carMesh(hex) {
      const g = new T.Group();
      g.add(mesh(new T.BoxGeometry(5, 2.4, 9), mat(hex, { metalness: 0.4, roughness: 0.35 }), { p: [0, 1.9, 0] }));
      g.add(mesh(new T.BoxGeometry(4.4, 1.9, 4.6), mat(0x8fb0c8, { roughness: 0.15 }), { p: [0, 3.9, 0.4] }));
      for (const [x, z] of [[-2.3, -2.9], [2.3, -2.9], [-2.3, 2.9], [2.3, 2.9]]) g.add(mesh(new T.CylinderGeometry(1, 1, 0.8, 12), mat(0x151515), { r: [0, 0, Math.PI / 2], p: [x, 1, z] }));
      g.visible = false;
      S.add(g);
      return { g, cur: null };
    }
    const COL = [0x2f62c8, 0x2a8a4a, 0x8c8c94, 0x1f1f24, 0xd8d8d8, 0x7a3fa0];
    const pool = { ns: [], ew: [], mv: [] };
    for (let i = 0; i < 8; i++) { pool.ns.push(carMesh(COL[i % COL.length])); pool.ew.push(carMesh(0xd06a20 + (i % 3) * 0x101000)); }
    for (let i = 0; i < 6; i++) pool.mv.push(carMesh(0x2f62c8));
    const targets = new Map();
    function place(o, x, z, rotY, show) {
      o.g.visible = show;
      if (!show) { o.cur = null; return; }
      o.g.rotation.y = rotY;
      if (!o.cur) { o.cur = { x, z }; }
      targets.set(o, { x, z });
    }
    const seen = { ns: 0, ew: 0 };
    function roll(d, n) {
      for (let k = 0; k < n; k++) { const o = pool[d].shift(); o.cur = null; o.g.visible = false; targets.delete(o); pool[d].push(o); }
    }
    const conf = V.label('CONFLICT!', [0, -80, 0], { scale: 1, color: '#fff', bg: '#d00000', border: '#700', always: true });
    V.update = function (st, io) {
      V.dirty = true;
      const lamp = (L, p) => { for (const k of ['r', 'y', 'g']) setLamp(L[k].m, !!io.out(p + '_' + k), L[k].hex, 0x2a2a2a); };
      lamp(NS, 'ns');
      if (EW) lamp(EW, 'ew');
      if (walk) setLamp(walk, !!io.out('walk'), 0xffffff, 0x333333);
      if (loop) setLed(loop, !!io.inVal('ew_car'), 0xffa000);
      roll('ns', Math.min(8, st.v.nsPassed - seen.ns)); seen.ns = st.v.nsPassed;
      roll('ew', Math.min(8, st.v.ewPassed - seen.ew)); seen.ew = st.v.ewPassed;
      pool.ns.forEach((o, i) => place(o, RW / 4, RW / 2 + 7 + i * 11, Math.PI, i < st.q.ns.length));
      pool.ew.forEach((o, i) => place(o, -(RW / 2 + 7 + i * 11), RW / 4, -Math.PI / 2, i < st.q.ew.length));
      pool.mv.forEach((o, i) => {
        const m = st.moving[i];
        if (!m) { o.g.visible = false; o.cur = null; return; }
        const p = m.t / 1500;
        o.g.visible = true;
        o.cur = null;
        targets.delete(o);
        o.g.children[0].material.color.setHex(m.d === 'ns' ? 0x2f62c8 : 0xd06a20);
        if (m.d === 'ns') { o.g.rotation.y = Math.PI; o.g.position.set(RW / 4, 0, RW / 2 + 7 - p * 90); }
        else { o.g.rotation.y = -Math.PI / 2; o.g.position.set(-(RW / 2 + 7) + p * 90, 0, RW / 4); }
      });
      conf.sprite.position.set(0, st.v.conflictMs ? 18 : -80, 0);
      V.info.textContent = 'Main road passed ' + st.v.nsPassed + ', waiting ' + st.q.ns.length + ' (longest ' + (st.v.maxWaitNS / 1000).toFixed(0) + ' s)   Side road passed ' + st.v.ewPassed + ', waiting ' + st.q.ew.length + ' (longest ' + (st.v.maxWaitEW / 1000).toFixed(0) + ' s)' + (st.v.conflictMs ? '   CONFLICT: both roads had green/yellow' : '');
    };
    V.tick = function () {
      let busy = false;
      for (const [o, t] of targets) {
        if (!o.g.visible || !o.cur) continue;
        const dx = t.x - o.cur.x, dz = t.z - o.cur.z;
        if (Math.abs(dx) + Math.abs(dz) > 0.05) { o.cur.x += dx * 0.18; o.cur.z += dz * 0.18; busy = true; } else { o.cur.x = t.x; o.cur.z = t.z; }
        o.g.position.set(o.cur.x, 0, o.cur.z);
      }
      return busy;
    };
    return V;
  }

  // ---------------------------------------------------------------- OVEN
  function oven(pl) {
    const T = G.THREE;
    const c = pl.c, labels = pl.labels || {};
    const V = baseView({ home: { target: [0, 16, 0], r: 88, theta: -0.5, phi: 1.18, aspect: 1.6 }, shadow: 50 });
    const S = V.scene;
    const ss = mat(0xcdd3d9, { metalness: 0.25, roughness: 0.4 });
    const W = 30, H = 22, D = 22, Y0 = 8;
    for (const [x, z] of [[-13, -9], [13, -9], [-13, 9], [13, 9]]) S.add(mesh(new T.BoxGeometry(1.2, Y0, 1.2), FRAME(), { p: [x, Y0 / 2, z] }));
    // body: back, top, bottom, sides (open front)
    S.add(mesh(new T.BoxGeometry(W, 1, D), ss, { p: [0, Y0 + 0.5, 0] }));
    S.add(mesh(new T.BoxGeometry(W, 1, D), ss, { p: [0, Y0 + H - 0.5, 0] }));
    S.add(mesh(new T.BoxGeometry(W, H, 1), ss, { p: [0, Y0 + H / 2, -D / 2 + 0.5] }));
    for (const s2 of [-1, 1]) S.add(mesh(new T.BoxGeometry(1, H, D), ss, { p: [s2 * (W / 2 - 0.5), Y0 + H / 2, 0] }));
    S.add(mesh(new T.BoxGeometry(W - 2, H - 2, 0.2), mat(0x2a2a2e, { roughness: 0.9 }), { p: [0, Y0 + H / 2, -D / 2 + 1.05], noCast: true }));
    // heating elements (glow)
    const elM = new T.MeshStandardMaterial({ color: 0x553333, emissive: 0x000000, roughness: 0.5 });
    for (let i = 0; i < 4; i++) S.add(mesh(new T.CylinderGeometry(0.35, 0.35, W - 4, 10), elM, { r: [0, 0, Math.PI / 2], p: [0, Y0 + 3 + i * 5, -D / 2 + 2.2] }));
    const glow = new T.PointLight(0xff5020, 0, 30);
    glow.position.set(0, Y0 + H / 2, -2);
    S.add(glow);
    // tray + product
    S.add(mesh(new T.BoxGeometry(W - 4, 0.3, D - 6), ss, { p: [0, Y0 + 7, 1] }));
    const prodM = mat(0xd8b878, { roughness: 0.9 });
    for (let i = -1; i <= 1; i++) S.add(mesh(new T.BoxGeometry(6, 2.5, 8), prodM, { p: [i * 8, Y0 + 8.4, 1] }));
    // door hinged on the left, glass window
    const hinge = new T.Group();
    hinge.position.set(-W / 2, Y0 + H / 2, D / 2);
    const doorG = new T.Group();
    doorG.position.set(W / 2, 0, 0.5);
    doorG.add(mesh(new T.BoxGeometry(W, H, 1), ss));
    const win = new T.Mesh(new T.BoxGeometry(W - 10, H - 10, 1.1), new T.MeshStandardMaterial({ color: 0x1a1410, transparent: true, opacity: 0.55, roughness: 0.05, metalness: 0.2 }));
    doorG.add(win);
    doorG.add(mesh(new T.BoxGeometry(1, 8, 1.4), mat(0x222222), { p: [W / 2 - 3, 0, 1.2] }));
    hinge.add(doorG);
    S.add(hinge);
    // control panel + temperature display on top
    S.add(mesh(new T.BoxGeometry(12, 4, 3), mat(0x3a4048), { p: [W / 2 - 7, Y0 + H + 2, D / 2 - 2] }));
    const disp = V.label('20.0 \u00b0C', [W / 2 - 7, Y0 + H + 2.2, D / 2 + 0.2], { scale: 1.1, color: '#ff3020', bg: '#111', border: '#555', always: true });
    const spL = V.label('Target ' + c.sp + ' \u00b0C', [W / 2 - 7, Y0 + H + 6.4, D / 2], { scale: 0.75, always: true });
    const heatL = V.label((labels.heat || labels.heat_pct || 'Heater') + ' OFF', [-W / 2 + 6, Y0 + H + 3, D / 2], { scale: 0.8 });
    let fan = null;
    if (c.has.fan) {
      const g = new T.Group();
      g.position.set(-W / 2 + 7, Y0 + H + 1.6, -2);
      g.add(mesh(new T.CylinderGeometry(4.2, 4.2, 2, 24, 1, true), ss, { p: [0, 0, 0] }));
      const rot = new T.Group();
      for (let i = 0; i < 5; i++) rot.add(mesh(new T.BoxGeometry(3.6, 0.15, 1.2), mat(0x505860), { r: [0.35, i * Math.PI * 2 / 5, 0], p: [0, 0, 0] }));
      rot.children.forEach((b, i) => { b.position.set(Math.cos(i * Math.PI * 2 / 5) * 1.9, 0, -Math.sin(i * Math.PI * 2 / 5) * 1.9); });
      g.add(rot);
      S.add(g);
      V.label(labels.fan || 'Fan', [-W / 2 + 7, Y0 + H + 6.5, -2], { scale: 0.8 });
      fan = rot;
    }
    const sensors = [];
    for (const k of ['tt', 'ot', 'tsw']) {
      if (!c.has[k]) continue;
      const x = 2 + sensors.length * 4;
      S.add(mesh(new T.CylinderGeometry(0.3, 0.3, 5, 8), ss, { p: [x, Y0 + H + 1, -5] }));
      S.add(mesh(new T.BoxGeometry(1.8, 1.6, 1.8), mat(k === 'tt' ? 0xf0c020 : 0x404850), { p: [x, Y0 + H + 3.6, -5] }));
      const lm = ledMat();
      if (k !== 'tt') S.add(mesh(new T.SphereGeometry(0.35, 8, 6), lm, { p: [x, Y0 + H + 4.8, -5] }));
      V.label(labels[k] || k, [x, Y0 + H + 7.4 + (sensors.length % 2) * 2.4, -5], { scale: 0.7 });
      sensors.push({ k, lm });
    }
    let doorSw = null;
    if (c.has.door) {
      S.add(mesh(new T.BoxGeometry(1.4, 2, 1.2), mat(0x222222), { p: [W / 2 + 0.8, Y0 + H - 3, D / 2 - 0.6] }));
      const lm = ledMat();
      S.add(mesh(new T.SphereGeometry(0.32, 8, 6), lm, { p: [W / 2 + 0.8, Y0 + H - 1.6, D / 2 - 0.6] }));
      V.label(labels.door, [W / 2 + 4, Y0 + H - 4, D / 2], { scale: 0.75 });
      doorSw = lm;
    }
    const otL = V.label('OVER-TEMPERATURE', [0, -80, 0], { scale: 1, color: '#fff', bg: '#d00000', border: '#700', always: true });
    let doorA = 0, doorWant = 0, fanOn = false;
    V.update = function (st, io) {
      V.dirty = true;
      const g = Math.max(0, Math.min(1, (st.E - c.amb) / 300));
      elM.emissive.setRGB(0.9 * g, 0.25 * g * g, 0.02 * g);
      elM.color.setRGB(0.33 + 0.5 * g, 0.2 + 0.2 * g, 0.2);
      glow.intensity = g * 1.6;
      win.material.color.setRGB(0.1 + 0.5 * g, 0.08 + 0.15 * g, 0.06);
      disp.set(st.T.toFixed(1) + ' \u00b0C');
      void spL;
      const q = c.has.heat_pct ? (Number(io.out('heat_pct')) || 0).toFixed(0) + '%' : (io.out('heat') ? 'ON' : 'OFF');
      heatL.set((labels.heat || labels.heat_pct || 'Heater') + ' ' + q);
      doorWant = st.door ? 1 : 0;
      fanOn = !!(c.has.fan && io.out('fan'));
      for (const s2 of sensors) if (s2.k !== 'tt') setLed(s2.lm, !!io.inVal(s2.k), 0xff3030);
      if (doorSw) setLed(doorSw, !!io.inVal('door'), 0x20e020);
      prodM.color.setHex(st.T > 150 ? 0xa8743a : st.T > 90 ? 0xc89c58 : 0xd8b878);
      otL.sprite.position.set(0, st.v.otMs > 0 ? Y0 + H + 12 : -80, 0);
      V.info.textContent = (st.door ? 'DOOR OPEN   ' : '') + 'Oven ' + st.T.toFixed(1) + ' \u00b0C   Max ' + st.v.maxTemp.toFixed(0) + ' \u00b0C' + (st.v.doorHeatMs > 0 ? '   Heated with the door open' : '');
    };
    V.tick = function () {
      let busy = false;
      if (Math.abs(doorA - doorWant) > 0.01) { doorA += Math.sign(doorWant - doorA) * 0.06; doorA = Math.max(0, Math.min(1, doorA)); busy = true; }
      hinge.rotation.y = -doorA * 1.9;
      if (fan && fanOn) { fan.rotation.y += 0.35; busy = true; }
      return busy;
    };
    return V;
  }

  // ---------------------------------------------------------------- ELEVATOR
  function elevator(pl) {
    const T = G.THREE;
    const c = pl.c, labels = pl.labels || {};
    const FH = 12, N = c.floors, SW = 12, SD = 12;
    const V = baseView({ home: { target: [0, N * FH / 2 + 2, 0], r: 60 + N * 14, theta: -0.6, phi: 1.25, aspect: 1.2 }, shadow: 70 });
    const S = V.scene;
    const steel = STEEL(), frame = FRAME();
    const topY = N * FH + 4;
    for (const [x, z] of [[-SW / 2, -SD / 2], [SW / 2, -SD / 2], [-SW / 2, SD / 2], [SW / 2, SD / 2]]) S.add(mesh(new T.BoxGeometry(0.8, topY, 0.8), frame, { p: [x, topY / 2, z] }));
    const glass = new T.MeshStandardMaterial({ color: 0xcfe3f2, transparent: true, opacity: 0.15, side: T.DoubleSide, depthWrite: false });
    { const g = new T.Mesh(new T.PlaneGeometry(SD, topY), glass); g.position.set(SW / 2, topY / 2, 0); g.rotation.y = Math.PI / 2; S.add(g); }
    for (const s2 of [-1, 1]) { const g = new T.Mesh(new T.PlaneGeometry(SW, topY), glass); g.position.set(0, topY / 2, s2 * SD / 2); S.add(g); }
    S.add(mesh(new T.BoxGeometry(SW + 1, 1, SD + 1), frame, { p: [0, topY, 0] }));
    // floors / landings in front
    const fsw = [];
    for (let i = 0; i < N; i++) {
      const y = i * FH;
      S.add(mesh(new T.BoxGeometry(12, 0.8, SD + 6), mat(0xa9a29a, { roughness: 0.9 }), { p: [-(SW / 2 + 6), y + 0.4 - (i === 0 ? 0.4 : 0), 0] }));
      if (i > 0) for (const z of [-(SD / 2 + 3), SD / 2 + 3]) S.add(mesh(new T.BoxGeometry(0.6, y, 0.6), FRAME(), { p: [-(SW / 2 + 11.5), y / 2, z] }));
      V.label('Floor ' + (i + 1), [-(SW / 2 + 9), y + 3, SD / 2 + 2], { scale: 0.85, always: true });
      if (c.has['f' + (i + 1)]) {
        S.add(mesh(new T.BoxGeometry(1.2, 1.6, 1.2), mat(0x222222), { p: [SW / 2 + 0.9, y + 1.4, SD / 2 - 1.5] }));
        const lm = ledMat();
        S.add(mesh(new T.SphereGeometry(0.3, 8, 6), lm, { p: [SW / 2 + 0.9, y + 2.5, SD / 2 - 1.5] }));
        V.label(labels['f' + (i + 1)], [SW / 2 + 5.5, y + 2.4, SD / 2 - 1.5], { scale: 0.7 });
        fsw.push({ i, lm });
      }
    }
    // hoist machine on top
    const mb = motorBlock(S, [0, topY + 2.8, -2], 0, 0x47607a);
    const sheave = new T.Group();
    sheave.position.set(0, topY + 2.4, 2);
    sheave.add(mesh(new T.CylinderGeometry(2, 2, 1.2, 18), steel, { r: [0, 0, Math.PI / 2] }));
    sheave.add(mesh(new T.BoxGeometry(1.3, 0.4, 3.6), mat(0xd0a000)));
    S.add(sheave);
    V.label((labels.up || 'Up') + ' / ' + (labels.down || 'Down'), [0, topY + 7.5, -2], { scale: 0.8 });
    // car
    const car = new T.Group();
    const cw = SW - 2, ch = FH - 2.4, cd = SD - 2;
    const carM = mat(0xd9c9a3, { metalness: 0.2, roughness: 0.5 });
    car.add(mesh(new T.BoxGeometry(cw, 0.6, cd), carM, { p: [0, 0.3, 0] }));
    car.add(mesh(new T.BoxGeometry(cw, 0.6, cd), carM, { p: [0, ch, 0] }));
    car.add(mesh(new T.BoxGeometry(0.4, ch, cd), carM, { p: [cw / 2, ch / 2, 0] }));
    for (const s2 of [-1, 1]) car.add(mesh(new T.BoxGeometry(cw, ch, 0.4), carM, { p: [0, ch / 2, s2 * cd / 2] }));
    const panM = mat(0xb4bec8, { metalness: 0.3, roughness: 0.35 });
    const dl = mesh(new T.BoxGeometry(0.3, ch - 0.6, cd / 2), panM);
    const drr = mesh(new T.BoxGeometry(0.3, ch - 0.6, cd / 2), panM);
    car.add(dl, drr);
    const lightM = new T.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff2c0, emissiveIntensity: 0.6 });
    car.add(mesh(new T.BoxGeometry(3, 0.1, 3), lightM, { p: [0, ch - 0.35, 0], noCast: true }));
    let dc = null;
    if (c.has.door_closed) {
      const lm = ledMat();
      car.add(mesh(new T.SphereGeometry(0.35, 8, 6), lm, { p: [-cw / 2, ch + 0.6, cd / 2 - 0.8] }));
      dc = lm;
    }
    S.add(car);
    const dcL = c.has.door_closed ? V.label(labels.door_closed, [0, 0, 0], { scale: 0.7 }) : null;
    const doorL = c.has.door ? V.label(labels.door || 'Door', [0, 0, 0], { scale: 0.7 }) : null;
    const cable = mesh(new T.CylinderGeometry(0.12, 0.12, 1, 6), mat(0x222222), {});
    S.add(cable);
    const cw8 = mesh(new T.BoxGeometry(3, 5, 1.4), mat(0x555b60), {});
    S.add(cw8);
    const cable2 = mesh(new T.CylinderGeometry(0.12, 0.12, 1, 6), mat(0x222222), {});
    S.add(cable2);
    const crash = V.label('OVERTRAVEL CRASH', [0, -80, 0], { scale: 1, color: '#fff', bg: '#d00000', border: '#700', always: true });
    let lastSt = null, lastIo = null;
    V.update = function (st, io) {
      V.dirty = true;
      lastSt = st; lastIo = io;
      const y = st.pos * FH + 0.8;
      car.position.set(0, y, 0);
      const open = st.door;
      dl.position.set(-cw / 2 + 0.3, ch / 2, -cd / 4 - open * (cd / 4 - 0.4));
      drr.position.set(-cw / 2 + 0.3, ch / 2, cd / 4 + open * (cd / 4 - 0.4));
      const cy0 = y + ch, cy1 = topY + 2.4;
      cable.scale.y = cy1 - cy0; cable.position.set(0, (cy0 + cy1) / 2, 2);
      const wy = topY - 3 - st.pos * FH;
      cw8.position.set(0, Math.max(3, wy), -SD / 2 + 1.2);
      cable2.scale.y = cy1 - (wy + 2.5); cable2.position.set(0, (cy1 + wy + 2.5) / 2, -SD / 2 + 1.2);
      const up = io.out('up'), dn = io.out('down');
      setLed(mb.led, up || dn, up && dn ? 0xff0000 : 0x00d000);
      sheave.rotation.x = -st.pos * 6;
      mb.shaft.rotation.x = -st.pos * 30;
      fsw.forEach((f) => setLed(f.lm, !!io.inVal('f' + (f.i + 1)), 0x20e020));
      if (dc) setLed(dc, !!io.inVal('door_closed'), 0x20e020);
      if (dcL) dcL.sprite.position.set(-cw / 2, y + ch + 2.4, cd / 2 + 1);
      if (doorL) doorL.sprite.position.set(-cw / 2 - 2, y + ch / 2, 0);
      crash.sprite.position.set(0, st.v.crashes ? topY + 12 : -80, 0);
      V.info.textContent = 'Car at ' + (st.pos + 1).toFixed(2) + (st.v.at ? ' (floor ' + st.v.at + ')' : '') + (up ? '   Going up' : dn ? '   Going down' : '') + '   Trips ' + st.v.trips + (st.v.moveDoorMs > 0 ? '   MOVED WITH THE DOOR OPEN' : '');
    };
    void lastSt; void lastIo;
    return V;
  }

  const BUILD = { conveyor, tank, pneumatic, door, traffic, oven, elevator };
  M.kit = { baseView, mesh, mat, textSprite };
  M.addBuilder = (type, fn) => { BUILD[type] = fn; };
  M.view = function (pl) { return BUILD[M.typeOf(pl)](pl); };
  M.typeOf = (pl) => Object.keys(G.LLPlants.P).find((k) => G.LLPlants.P[k] === pl.T);
  G.LLPlants3D = M;
})(typeof window !== 'undefined' ? window : globalThis);
