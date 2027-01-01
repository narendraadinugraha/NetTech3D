import * as THREE from 'three';

/**
 * player.js — On-foot character (capsule/box), Service Van vehicle, WASD/Space/F controls,
 * and smooth third-person follow camera.
 */
export function createPlayer(scene, camera, domElement, world, fx) {
  // --- Input state ---
  const keys = {
    w: false,
    a: false,
    s: false,
    d: false,
    space: false,
    e: false,
    shift: false,
  };

  let onToggleVehicleCallback = null;
  let onToggleTimeCallback = null;
  let onInteractPressCallback = null;
  let onToggleShopCallback = null;
  let onToggleTicketsCallback = null;
  let onToggleMuteCallback = null;
  let onToggleDroneCallback = null;
  let inputPaused = false;
  let isIndoors = false;
  let turboEnabled = false;
  let droneActive = false;
  const dronePos = new THREE.Vector3(0, 28, 30);
  const droneVel = new THREE.Vector3();

  window.addEventListener('keydown', (ev) => {
    const tag = document.activeElement?.tagName;
    const isTyping = tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA';

    if (ev.code === 'Tab' && !isTyping) {
      ev.preventDefault();
      if (!ev.repeat && onToggleTicketsCallback) onToggleTicketsCallback();
      return;
    }
    if (ev.code === 'KeyU' && !ev.repeat && !isTyping && onToggleShopCallback) {
      onToggleShopCallback();
      return;
    }
    if (ev.code === 'KeyM' && !ev.repeat && !isTyping && onToggleMuteCallback) {
      onToggleMuteCallback();
      return;
    }
    if (inputPaused) return;
    if (ev.repeat) return;
    const code = ev.code;
    if (code === 'KeyW' || code === 'ArrowUp') keys.w = true;
    if (code === 'KeyS' || code === 'ArrowDown') keys.s = true;
    if (code === 'KeyA' || code === 'ArrowLeft') keys.a = true;
    if (code === 'KeyD' || code === 'ArrowRight') keys.d = true;
    if (code === 'Space') {
      keys.space = true;
      ev.preventDefault();
    }
    if (code === 'KeyE') {
      keys.e = true;
      if (onInteractPressCallback) onInteractPressCallback();
    }
    if (code === 'KeyH' && state.mode === 'vehicle') {
      fx.playSfx('horn');
    }
    if (code === 'ShiftLeft' || code === 'ShiftRight') keys.shift = true;
    if (code === 'KeyF' && !isIndoors) {
      toggleVehicle();
      fx.playSfx('door');
      if (onToggleVehicleCallback) onToggleVehicleCallback(state.mode);
    }
    if (code === 'KeyV' && !droneActive) {
      state.cameraMode = state.cameraMode === 'third' ? 'first' : 'third';
    }
    if (code === 'KeyP' && !isIndoors) {
      droneActive = !droneActive;
      droneVel.set(0, 0, 0);
      if (droneActive) {
        dronePos.copy(camera.position);
        if (dronePos.y < 6) dronePos.y = 14;
      }
      if (onToggleDroneCallback) onToggleDroneCallback(droneActive);
    }
    if (code === 'KeyT' && onToggleTimeCallback) {
      onToggleTimeCallback();
    }
  });

  window.addEventListener('keyup', (ev) => {
    const code = ev.code;
    if (code === 'KeyW' || code === 'ArrowUp') keys.w = false;
    if (code === 'KeyS' || code === 'ArrowDown') keys.s = false;
    if (code === 'KeyA' || code === 'ArrowLeft') keys.a = false;
    if (code === 'KeyD' || code === 'ArrowRight') keys.d = false;
    if (code === 'Space') keys.space = false;
    if (code === 'KeyE') keys.e = false;
    if (code === 'ShiftLeft' || code === 'ShiftRight') keys.shift = false;
  });

  window.addEventListener('blur', () => {
    for (const k in keys) keys[k] = false;
  });

  // --- Camera orbit via mouse drag or pointer lock ---
  let camYaw = 0;
  let camPitch = 0.32;
  let isDragging = false;
  let lastMouseX = 0;
  let lastMouseY = 0;
  let mouseMovedRecently = 0;

  domElement.addEventListener('mousedown', (ev) => {
    if (ev.button === 0) {
      isDragging = true;
      lastMouseX = ev.clientX;
      lastMouseY = ev.clientY;
    }
  });

  window.addEventListener('mouseup', () => {
    isDragging = false;
  });

  window.addEventListener('mousemove', (ev) => {
    const minP = droneActive ? -1.25 : 0.1;
    const maxP = droneActive ? 1.25 : 1.1;
    if (document.pointerLockElement === domElement) {
      camYaw -= ev.movementX * 0.0028;
      camPitch = Math.max(minP, Math.min(maxP, camPitch + ev.movementY * 0.0025));
      mouseMovedRecently = 2.0;
    } else if (isDragging) {
      const dx = ev.clientX - lastMouseX;
      const dy = ev.clientY - lastMouseY;
      lastMouseX = ev.clientX;
      lastMouseY = ev.clientY;
      camYaw -= dx * 0.005;
      camPitch = Math.max(minP, Math.min(maxP, camPitch + dy * 0.004));
      mouseMovedRecently = 2.0;
    }
  });

  // Mobile Multi-Touch Camera Swipe (works simultaneously with left-hand Virtual Joystick!)
  domElement.style.touchAction = 'none';
  let camTouchId = null;
  let lastTouchX = 0;
  let lastTouchY = 0;

  domElement.addEventListener('touchstart', (ev) => {
    if (camTouchId !== null || ev.changedTouches.length === 0) return;
    const t = ev.changedTouches[0];
    camTouchId = t.identifier;
    lastTouchX = t.clientX;
    lastTouchY = t.clientY;
  }, { passive: true });

  domElement.addEventListener('touchmove', (ev) => {
    if (camTouchId === null) return;
    for (let i = 0; i < ev.changedTouches.length; i++) {
      const t = ev.changedTouches[i];
      if (t.identifier === camTouchId) {
        const dx = t.clientX - lastTouchX;
        const dy = t.clientY - lastTouchY;
        lastTouchX = t.clientX;
        lastTouchY = t.clientY;
        const minP = droneActive ? -1.25 : 0.1;
        const maxP = droneActive ? 1.25 : 1.1;
        camYaw -= dx * 0.0068;
        camPitch = Math.max(minP, Math.min(maxP, camPitch + dy * 0.0052));
        mouseMovedRecently = 2.2;
        ev.preventDefault();
        break;
      }
    }
  }, { passive: false });

  const endCamTouch = (ev) => {
    for (let i = 0; i < ev.changedTouches.length; i++) {
      if (ev.changedTouches[i].identifier === camTouchId) {
        camTouchId = null;
        break;
      }
    }
  };
  domElement.addEventListener('touchend', endCamTouch);
  domElement.addEventListener('touchcancel', endCamTouch);

  domElement.addEventListener('dblclick', () => {
    if (document.pointerLockElement !== domElement && domElement.requestPointerLock) {
      domElement.requestPointerLock();
    }
  });

  // --- Build Articulated Network Technician Character (PBR materials + hinged limbs) ---
  const charGroup = new THREE.Group();
  scene.add(charGroup);

  const uniformMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.75 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.7 });
  const vestMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.6 });
  const reflectorMat = new THREE.MeshBasicMaterial({ color: 0xd9f99d });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf1c27d, roughness: 0.7 });
  const helmetMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.3, metalness: 0.1 });
  const packMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.65 });
  const cableCoilMat = new THREE.MeshStandardMaterial({ color: 0x06b6d4, roughness: 0.4 });
  const headlampMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe });

  const charVisual = new THREE.Group();
  charGroup.add(charVisual);

  // Legs (hip pivots at y = 0.76)
  function createLeg(xOffset) {
    const pivot = new THREE.Group();
    pivot.position.set(xOffset, 0.76, 0);
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.62, 0.24), pantsMat);
    leg.position.y = -0.31;
    leg.castShadow = true;
    pivot.add(leg);
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, 0.34), bootMat);
    boot.position.set(0, -0.67, 0.05);
    boot.castShadow = true;
    pivot.add(boot);
    return pivot;
  }
  const leftLeg = createLeg(-0.16);
  const rightLeg = createLeg(0.16);
  charVisual.add(leftLeg, rightLeg);

  // Torso + High-Vis Safety Vest with Reflective Strips
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.64, 0.34), uniformMat);
  torso.position.y = 1.08;
  torso.castShadow = true;
  charVisual.add(torso);

  const vest = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.52, 0.38), vestMat);
  vest.position.y = 1.08;
  vest.castShadow = true;
  charVisual.add(vest);

  for (const sy of [0.95, 1.12]) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.055, 0.4), reflectorMat);
    strip.position.y = sy;
    charVisual.add(strip);
  }

  // Arms (shoulder pivots at y = 1.34)
  function createArm(xOffset, holdTool = false) {
    const pivot = new THREE.Group();
    pivot.position.set(xOffset, 1.34, 0);
    const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.52, 0.2), uniformMat);
    sleeve.position.y = -0.24;
    sleeve.castShadow = true;
    pivot.add(sleeve);
    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.14, 0.16), skinMat);
    hand.position.y = -0.54;
    pivot.add(hand);
    if (holdTool) {
      const tool = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.22, 0.12), helmetMat);
      tool.position.set(0, -0.58, 0.1);
      pivot.add(tool);
    }
    return pivot;
  }
  const leftArm = createArm(-0.39, false);
  const rightArm = createArm(0.39, true);
  charVisual.add(leftArm, rightArm);

  // Head + Safety Glasses + Detailed Hardhat with Brim & Headlamp
  const headGroup = new THREE.Group();
  headGroup.position.y = 1.62;
  charVisual.add(headGroup);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.42, 0.4), skinMat);
  head.castShadow = true;
  headGroup.add(head);

  const visor = new THREE.Mesh(
    new THREE.BoxGeometry(0.36, 0.1, 0.08),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.15, metalness: 0.6 })
  );
  visor.position.set(0, 0.03, 0.2);
  headGroup.add(visor);

  const helmetDome = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.2, 0.46), helmetMat);
  helmetDome.position.set(0, 0.22, 0);
  helmetDome.castShadow = true;
  headGroup.add(helmetDome);

  const helmetBrim = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.05, 0.2), helmetMat);
  helmetBrim.position.set(0, 0.14, 0.26);
  headGroup.add(helmetBrim);

  const headlamp = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.09, 0.08), headlampMat);
  headlamp.position.set(0, 0.24, 0.25);
  headGroup.add(headlamp);

  // Network Toolkit Backpack + Coiled Fiber Cable
  const backpack = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.52, 0.24), packMat);
  backpack.position.set(0, 1.1, -0.28);
  backpack.castShadow = true;
  charVisual.add(backpack);

  const cableCoil = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.045, 6, 12), cableCoilMat);
  cableCoil.position.set(0, 1.12, -0.41);
  charVisual.add(cableCoil);

  // --- Build Sculpted Lofted PBR Service Van (Superellipse Catmull-Rom Hull + 3-Map PBR Livery) ---
  const vanGroup = new THREE.Group();
  scene.add(vanGroup);

  const vanBodyPivot = new THREE.Group();
  vanGroup.add(vanBodyPivot);

  // Superellipse Catmull-Rom Lofting helper (inspired by procedural jet fuselage modelling)
  // sections: [z, centerY, halfW, halfH, squareness]
  function loftHull(sec, seg = 32, sub = 4) {
    const P = [], UV = [], ix = [], rows = [];
    for (let i = 0; i < sec.length - 1; i++) {
      for (let k = 0; k < sub; k++) {
        const t = k / sub;
        const a = sec[Math.max(0, i - 1)], b = sec[i], c = sec[i + 1], d = sec[Math.min(sec.length - 1, i + 2)];
        rows.push(b.map((_, j) => b[j] + 0.5 * t * (c[j] - a[j] + t * (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j] + t * (3 * (b[j] - c[j]) + d[j] - a[j])))));
      }
    }
    rows.push(sec[sec.length - 1]);
    const zMin = sec[0][0], zSpan = Math.max(0.01, sec[sec.length - 1][0] - zMin);
    for (const [z, cy, w, h, e] of rows) {
      const pw = 2 / Math.max(1.2, e);
      const u = (z - zMin) / zSpan;
      for (let s = 0; s <= seg; s++) {
        const a = (s / seg) * Math.PI * 2;
        const ca = Math.cos(a), sa = Math.sin(a);
        const x = Math.sign(ca) * Math.pow(Math.abs(ca), pw) * Math.max(w, 0.02);
        const y = cy + Math.sign(sa) * Math.pow(Math.abs(sa), pw) * Math.max(h, 0.02);
        const v = Math.max(0.01, Math.min(0.99, (y - 0.35) / 1.85));
        P.push(x, y, z);
        UV.push(u, v);
      }
    }
    const stride = seg + 1;
    for (let r = 0; r < rows.length - 1; r++) {
      for (let s = 0; s < seg; s++) {
        const a = r * stride + s, b = a + 1, c = a + stride, d = c + 1;
        // Outward-facing CCW winding for +Z progression
        ix.push(a, b, c, b, d, c);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2));
    g.setIndex(ix);
    g.computeVertexNormals();
    return g;
  }

  // Procedural 1024x1024 3-Map PBR Livery (Albedo + Panel-Seam Bump + Weathered Roughness)
  function createVanLiveryPBR() {
    const W = 1024, H = 512;
    const mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c.getContext('2d'); };
    const c = mk(), b = mk(), r = mk();

    // Base pearl-white automotive paint + subtle metallic mottling
    c.fillStyle = '#e8edf3'; c.fillRect(0, 0, W, H);
    b.fillStyle = '#808080'; b.fillRect(0, 0, W, H);
    r.fillStyle = '#4c4c4c'; r.fillRect(0, 0, W, H); // Glossy clearcoat (~0.30 roughness)

    let rngS = 4219;
    const rnd = () => { rngS = (rngS * 16807) % 2147483647; return (rngS - 1) / 2147483646; };

    // Subtle paint tone variation
    for (let i = 0; i < 120; i++) {
      c.fillStyle = rnd() < 0.5 ? 'rgba(205,215,228,0.12)' : 'rgba(255,255,255,0.14)';
      c.fillRect(rnd() * W, rnd() * H, 30 + rnd() * 90, 20 + rnd() * 70);
    }

    // Lower dark rocker trim (matte protective undercoat)
    c.fillStyle = '#1e293b'; c.fillRect(0, H * 0.78, W, H * 0.22);
    r.fillStyle = '#c8c8c8'; r.fillRect(0, H * 0.78, W, H * 0.22);

    // NetTraceHero NYC Cyan + Safety Gold Racing/Service Stripes
    c.fillStyle = '#0284c7'; c.fillRect(0, H * 0.56, W, H * 0.14);
    c.fillStyle = '#38bdf8'; c.fillRect(0, H * 0.53, W, H * 0.03);
    c.fillStyle = '#facc15'; c.fillRect(0, H * 0.70, W, H * 0.038);

    // High-visibility diagonal rear hazard chevrons
    c.save();
    c.beginPath(); c.rect(0, H * 0.56, W * 0.12, H * 0.18); c.clip();
    c.fillStyle = '#facc15'; c.fillRect(0, H * 0.56, W * 0.12, H * 0.18);
    c.fillStyle = '#0f172a';
    for (let x = -40; x < 160; x += 26) {
      c.beginPath(); c.moveTo(x, H * 0.76); c.lineTo(x + 13, H * 0.76); c.lineTo(x + 38, H * 0.54); c.lineTo(x + 25, H * 0.54); c.fill();
    }
    c.restore();

    // Side lettering & unit stencil
    c.fillStyle = '#0f172a';
    c.font = '700 34px "Chakra Petch", sans-serif';
    c.fillText('NETTRACEHERO', W * 0.18, H * 0.44);
    c.fillStyle = '#0284c7';
    c.font = '600 18px "JetBrains Mono", monospace';
    c.fillText('NYC FIBER RESPONSE · UNIT 07', W * 0.18, H * 0.50);

    // Recessed door & cargo panel seams (drawn into BOTH albedo & bumpMap!)
    const seam = (x0, y0, x1, y1, lw = 2.6) => {
      c.strokeStyle = 'rgba(22,28,38,0.58)'; c.lineWidth = lw;
      c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke();
      b.strokeStyle = '#181818'; b.lineWidth = lw + 1.2;
      b.beginPath(); b.moveTo(x0, y0); b.lineTo(x1, y1); b.stroke();
      r.strokeStyle = '#d0d0d0'; r.lineWidth = lw;
      r.beginPath(); r.moveTo(x0, y0); r.lineTo(x1, y1); r.stroke();
    };
    // Vertical panel gaps (rear quarter, sliding cargo door, front cab door, hood seam)
    for (const xf of [0.14, 0.38, 0.62, 0.80, 0.90]) {
      seam(W * xf, H * 0.12, W * xf, H * 0.78, 2.4);
    }
    // Horizontal beltline & sliding door track
    seam(W * 0.14, H * 0.525, W * 0.62, H * 0.525, 2.2);
    // Door handles
    for (const hx of [0.34, 0.65]) {
      c.fillStyle = '#1e293b'; c.fillRect(W * hx, H * 0.49, 24, 9);
      b.fillStyle = '#e0e0e0'; b.fillRect(W * hx, H * 0.49, 24, 9);
    }
    // Side cooling louver vents near rear cargo
    for (let k = 0; k < 5; k++) {
      c.fillStyle = '#263244'; c.fillRect(W * 0.05, H * 0.30 + k * 10, 42, 4);
      b.fillStyle = '#121212'; b.fillRect(W * 0.05, H * 0.30 + k * 10, 42, 4);
    }

    // Fine road dust & micro-scratches on lower body (realistic weathered look)
    for (let i = 0; i < 420; i++) {
      const x = rnd() * W, y = H * (0.62 + rnd() * 0.35), len = 4 + rnd() * 24;
      c.strokeStyle = rnd() < 0.5 ? 'rgba(85,82,76,0.14)' : 'rgba(255,255,255,0.16)';
      c.lineWidth = 0.8 + rnd() * 1.2;
      c.beginPath(); c.moveTo(x, y); c.lineTo(x + len, y + (rnd() - 0.5) * 3); c.stroke();
      r.fillStyle = 'rgba(200,200,200,0.22)'; r.fillRect(x, y, len, 2);
    }

    const mkTex = (ctx, srgb) => {
      const t = new THREE.CanvasTexture(ctx.canvas);
      if (srgb) t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
      return t;
    };
    return { map: mkTex(c, true), bump: mkTex(b, false), rough: mkTex(r, false) };
  }

  const vanLivery = createVanLiveryPBR();
  const vanWhite = new THREE.MeshStandardMaterial({
    map: vanLivery.map,
    bumpMap: vanLivery.bump,
    bumpScale: 0.035,
    roughnessMap: vanLivery.rough,
    roughness: 0.92,
    metalness: 0.24,
    envMapIntensity: 1.25,
  });
  const vanSolidWhite = new THREE.MeshStandardMaterial({ color: 0xe8edf3, roughness: 0.28, metalness: 0.18, envMapIntensity: 1.15 });
  const vanGlass = new THREE.MeshStandardMaterial({ color: 0x0b1320, roughness: 0.05, metalness: 0.92, envMapIntensity: 1.75 });
  const vanChrome = new THREE.MeshStandardMaterial({ color: 0xdbe4ee, roughness: 0.18, metalness: 0.92, envMapIntensity: 1.45 });
  const vanTrim = new THREE.MeshStandardMaterial({ color: 0x1a2230, roughness: 0.62, metalness: 0.22 });
  const vanTire = new THREE.MeshStandardMaterial({ color: 0x16191e, roughness: 0.88 });
  const vanAmberL = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
  const vanAmberR = new THREE.MeshBasicMaterial({ color: 0x78350f });

  // Continuous Aerodynamic Lofted Van Hull (watertight rear tailgate -> cargo -> sloped windshield -> sculpted nose)
  const vanHullSections = [
    [-2.18, 1.24, 0.04, 0.04, 2.0],
    [-2.14, 1.24, 0.96, 0.66, 4.6],
    [-2.00, 1.25, 1.07, 0.72, 5.2],
    [-1.35, 1.26, 1.09, 0.74, 5.6],
    [-0.20, 1.26, 1.09, 0.74, 5.6],
    [0.62,  1.25, 1.08, 0.73, 5.2],
    [1.12,  1.16, 1.05, 0.62, 4.4],
    [1.56,  0.97, 1.03, 0.43, 4.2],
    [1.98,  0.90, 0.98, 0.37, 3.8],
    [2.19,  0.84, 0.84, 0.28, 3.2],
    [2.24,  0.83, 0.04, 0.04, 2.0],
  ];
  const vanHullGeo = loftHull(vanHullSections, 32, 4);
  const vanHull = new THREE.Mesh(vanHullGeo, vanWhite);
  vanHull.castShadow = true;
  vanHull.receiveShadow = true;
  vanBodyPivot.add(vanHull);

  // Curved Conformal Glass Patch Helper: samples the EXACT vanHull Catmull-Rom spline so glass hugs the curved body with zero gaps/poking!
  function buildHullPatch(sec, zStart, zEnd, angStart, angEnd, inflate = 0.022, zSteps = 14, aSteps = 16) {
    // Build fine sampled spline rows first
    const fine = [];
    const sub = 10;
    for (let i = 0; i < sec.length - 1; i++) {
      for (let k = 0; k < sub; k++) {
        const t = k / sub;
        const a = sec[Math.max(0, i - 1)], b = sec[i], c = sec[i + 1], d = sec[Math.min(sec.length - 1, i + 2)];
        fine.push(b.map((_, j) => b[j] + 0.5 * t * (c[j] - a[j] + t * (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j] + t * (3 * (b[j] - c[j]) + d[j] - a[j])))));
      }
    }
    fine.push(sec[sec.length - 1]);
    const sampleAtZ = (zTarget) => {
      for (let i = 0; i < fine.length - 1; i++) {
        const r0 = fine[i], r1 = fine[i + 1];
        if (zTarget >= r0[0] && zTarget <= r1[0]) {
          const f = (zTarget - r0[0]) / Math.max(0.0001, r1[0] - r0[0]);
          return r0.map((v, j) => v + (r1[j] - v) * f);
        }
      }
      return fine[0];
    };
    const P = [], ix = [];
    for (let rz = 0; rz <= zSteps; rz++) {
      const z = zStart + (zEnd - zStart) * (rz / zSteps);
      const [, cy, w, h, e] = sampleAtZ(z);
      const pw = 2 / Math.max(1.2, e);
      for (let sa = 0; sa <= aSteps; sa++) {
        const ang = angStart + (angEnd - angStart) * (sa / aSteps);
        const ca = Math.cos(ang), saSin = Math.sin(ang);
        const x = Math.sign(ca) * Math.pow(Math.abs(ca), pw) * (w + inflate);
        const y = cy + Math.sign(saSin) * Math.pow(Math.abs(saSin), pw) * (h + inflate);
        P.push(x, y, z);
      }
    }
    const stride = aSteps + 1;
    for (let r = 0; r < zSteps; r++) {
      for (let s = 0; s < aSteps; s++) {
        const a = r * stride + s, b = a + 1, c = a + stride, d = c + 1;
        ix.push(a, b, c, b, d, c);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setIndex(ix);
    g.computeVertexNormals();
    return g;
  }

  // Rear window & subtle trim plate
  const rearCap = new THREE.Mesh(new THREE.BoxGeometry(1.84, 1.24, 0.06), vanSolidWhite);
  rearCap.position.set(0, 1.24, -2.14);
  const rearWindow = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.48, 0.06), vanGlass);
  rearWindow.position.set(0, 1.54, -2.18);
  vanBodyPivot.add(rearCap, rearWindow);

  // Conformal Curved Windshield (rubber gasket surround + curved glass + twin wipers)
  const windshield = new THREE.Group();
  const wsTrim = new THREE.Mesh(
    buildHullPatch(vanHullSections, 0.80, 1.54, Math.PI * 0.16, Math.PI * 0.84, 0.016, 12, 18),
    vanTrim
  );
  const wsGlass = new THREE.Mesh(
    buildHullPatch(vanHullSections, 0.84, 1.50, Math.PI * 0.19, Math.PI * 0.81, 0.024, 12, 18),
    vanGlass
  );
  windshield.add(wsTrim, wsGlass);
  // Twin Windshield Wipers resting on lower cowl
  for (const wx of [-0.42, 0.36]) {
    const wiper = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.025, 0.03), vanTrim);
    wiper.position.set(wx, 1.44, 1.52);
    wiper.rotation.z = 0.08;
    windshield.add(wiper);
  }
  vanBodyPivot.add(windshield);

  // Conformal Curved Side Cab Windows (left + right flanks with black rubber trim)
  const sideWindows = new THREE.Group();
  const sideWinRTrim = new THREE.Mesh(
    buildHullPatch(vanHullSections, 0.24, 1.18, Math.PI * 0.01, Math.PI * 0.15, 0.016, 10, 8),
    vanTrim
  );
  const sideWinR = new THREE.Mesh(
    buildHullPatch(vanHullSections, 0.28, 1.14, Math.PI * 0.025, Math.PI * 0.135, 0.024, 10, 8),
    vanGlass
  );
  const sideWinLTrim = new THREE.Mesh(
    buildHullPatch(vanHullSections, 0.24, 1.18, Math.PI * 0.85, Math.PI * 0.99, 0.016, 10, 8),
    vanTrim
  );
  const sideWinL = new THREE.Mesh(
    buildHullPatch(vanHullSections, 0.28, 1.14, Math.PI * 0.865, Math.PI * 0.975, 0.024, 10, 8),
    vanGlass
  );
  sideWindows.add(sideWinRTrim, sideWinR, sideWinLTrim, sideWinL);
  vanBodyPivot.add(sideWindows);

  // Slatted Chrome-Trimmed Front Grille, Sculpted Bumpers & Aerodynamic Side Mirrors
  const grille = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.34, 0.12), vanTrim);
  grille.position.set(0, 0.84, 2.18);
  vanBodyPivot.add(grille);
  for (let g = 0; g < 3; g++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.032, 0.04), vanChrome);
    slat.position.set(0, 0.75 + g * 0.09, 2.24);
    vanBodyPivot.add(slat);
  }

  const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(2.16, 0.24, 0.28), vanTrim);
  frontBumper.position.set(0, 0.56, 2.16);
  const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(2.18, 0.24, 0.26), vanTrim);
  rearBumper.position.set(0, 0.56, -2.14);
  vanBodyPivot.add(frontBumper, rearBumper);

  // Molded Wheel Arch Flares (gives realistic muscular stance)
  const archGeo = new THREE.TorusGeometry(0.47, 0.065, 8, 18, Math.PI);
  for (const sx of [-1.07, 1.07]) {
    for (const wz of [-1.32, 1.32]) {
      const arch = new THREE.Mesh(archGeo, vanTrim);
      arch.rotation.y = Math.PI / 2;
      arch.position.set(sx, 0.48, wz);
      vanBodyPivot.add(arch);
    }
    const mirrorArm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.06, 0.07), vanTrim);
    mirrorArm.position.set(sx * 1.05, 1.44, 1.14);
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.28, 0.14), vanTrim);
    mirror.position.set(sx * 1.14, 1.48, 1.14);
    vanBodyPivot.add(mirrorArm, mirror);
  }

  // Detailed Aluminum Roof Ladder (2 rails + 7 rungs)
  for (const lx of [-0.52, 0.52]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.09, 2.65), vanChrome);
    rail.position.set(lx, 2.04, -0.62);
    vanBodyPivot.add(rail);
  }
  for (let r = 0; r < 7; r++) {
    const rung = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.055, 0.065), vanChrome);
    rung.position.set(0, 2.04, -1.78 + r * 0.38);
    vanBodyPivot.add(rung);
  }

  // True Concave Parabolic Roof Telecom Dish (LatheGeometry!)
  const dishMast = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.075, 0.34, 8), vanTrim);
  dishMast.position.set(0.65, 2.12, -1.52);
  vanBodyPivot.add(dishMast);
  const dishPts = [];
  for (let i = 0; i <= 8; i++) {
    const t = i / 8;
    dishPts.push(new THREE.Vector2(t * 0.42, t * t * 0.14));
  }
  const dish = new THREE.Mesh(new THREE.LatheGeometry(dishPts, 18), vanSolidWhite);
  dish.position.set(0.65, 2.30, -1.52);
  dish.rotation.x = 0.52;
  const dishFeed = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.04, 0.22, 8), vanChrome);
  dishFeed.position.set(0, 0.14, 0);
  dish.add(dishFeed);
  vanBodyPivot.add(dish);

  // Dual Flashing Amber Rotator Lightbar on Roof
  const lightBarBase = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.1, 0.28), vanTrim);
  lightBarBase.position.set(0, 2.02, 0.72);
  vanBodyPivot.add(lightBarBase);
  const amberBeaconL = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.24), vanAmberL);
  amberBeaconL.position.set(-0.28, 2.1, 0.72);
  const amberBeaconR = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.24), vanAmberR);
  amberBeaconR.position.set(0.28, 2.1, 0.72);
  vanBodyPivot.add(amberBeaconL, amberBeaconR);

  // Realistic Multi-Element Vehicle Lighting (Real SpotLight + Soft Volumetric Beam + Lens Glow + Brake/Reverse/Turn Signals)
  const headLightMat = new THREE.MeshStandardMaterial({
    color: 0xfff8e6,
    emissive: 0xfff2cc,
    emissiveIntensity: 0.6,
    roughness: 0.15,
    metalness: 0.1,
  });
  const tailLightMat = new THREE.MeshStandardMaterial({
    color: 0x991b1b,
    emissive: 0xef4444,
    emissiveIntensity: 0.35,
    roughness: 0.25,
  });
  const reverseLightMat = new THREE.MeshStandardMaterial({
    color: 0xdbeafe,
    emissive: 0xffffff,
    emissiveIntensity: 0.0,
    roughness: 0.2,
  });
  const turnSignalLMat = new THREE.MeshStandardMaterial({
    color: 0x78350f,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.0,
    roughness: 0.25,
  });
  const turnSignalRMat = new THREE.MeshStandardMaterial({
    color: 0x78350f,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.0,
    roughness: 0.25,
  });

  // Real SpotLight illuminating the asphalt, traffic & buildings ahead at sunset/night
  const vanSpotLight = new THREE.SpotLight(0xfff4d6, 0.0, 48, Math.PI * 0.25, 0.62, 1.35);
  vanSpotLight.position.set(0, 0.95, 2.25);
  const vanSpotTarget = new THREE.Object3D();
  vanSpotTarget.position.set(0, -0.5, 24);
  vanBodyPivot.add(vanSpotLight, vanSpotTarget);
  vanSpotLight.target = vanSpotTarget;

  // Soft Gradient Volumetric Haze Texture (eliminates harsh polygon cone edges!)
  const beamCanvas = document.createElement('canvas');
  beamCanvas.width = 128;
  beamCanvas.height = 128;
  const bCtx = beamCanvas.getContext('2d');
  const bGrad = bCtx.createLinearGradient(0, 0, 0, 128);
  bGrad.addColorStop(0.0, 'rgba(255, 246, 214, 0.55)');
  bGrad.addColorStop(0.35, 'rgba(255, 242, 198, 0.18)');
  bGrad.addColorStop(1.0, 'rgba(255, 240, 185, 0.0)');
  bCtx.fillStyle = bGrad;
  bCtx.fillRect(0, 0, 128, 128);
  bCtx.globalCompositeOperation = 'destination-in';
  const sideGrad = bCtx.createLinearGradient(0, 0, 128, 0);
  sideGrad.addColorStop(0.0, 'rgba(0,0,0,0)');
  sideGrad.addColorStop(0.28, 'rgba(0,0,0,1)');
  sideGrad.addColorStop(0.72, 'rgba(0,0,0,1)');
  sideGrad.addColorStop(1.0, 'rgba(0,0,0,0)');
  bCtx.fillStyle = sideGrad;
  bCtx.fillRect(0, 0, 128, 128);
  const softBeamTex = new THREE.CanvasTexture(beamCanvas);

  const beamHazeMat = new THREE.MeshBasicMaterial({
    map: softBeamTex,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  // Soft Radial Lens Flare Texture for Headlamps
  const flareCanvas = document.createElement('canvas');
  flareCanvas.width = 64;
  flareCanvas.height = 64;
  const fCtx = flareCanvas.getContext('2d');
  const fGrad = fCtx.createRadialGradient(32, 32, 2, 32, 32, 30);
  fGrad.addColorStop(0.0, 'rgba(255, 252, 235, 0.95)');
  fGrad.addColorStop(0.35, 'rgba(255, 240, 190, 0.35)');
  fGrad.addColorStop(1.0, 'rgba(255, 230, 160, 0.0)');
  fCtx.fillStyle = fGrad;
  fCtx.fillRect(0, 0, 64, 64);
  const headFlareMat = new THREE.SpriteMaterial({
    map: new THREE.CanvasTexture(flareCanvas),
    transparent: true,
    opacity: 0.25,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  // Subtle tapered ground-skimming volumetric beam plane (no harsh polygon cone!)
  const beamPlaneGeo = new THREE.PlaneGeometry(2.6, 11.5);
  beamPlaneGeo.rotateX(-Math.PI / 2);

  for (const sx of [-0.74, 0.74]) {
    const hlHousing = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.26, 0.08), vanTrim);
    hlHousing.position.set(sx, 0.86, 2.17);
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.18, 0.09), headLightMat);
    hl.position.set(sx, 0.86, 2.2);
    const flare = new THREE.Sprite(headFlareMat);
    flare.position.set(sx, 0.86, 2.28);
    flare.scale.set(0.95, 0.65, 1);
    vanBodyPivot.add(hlHousing, hl, flare);

    const beamH = new THREE.Mesh(beamPlaneGeo, beamHazeMat);
    beamH.position.set(sx * 1.15, 0.36, 7.9);
    beamH.rotation.x = 0.045;
    vanBodyPivot.add(beamH);

    // Multi-Element Rear Light Cluster (Brake/Tail + White Reverse + Amber Turn Signal)
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.22, 0.1), tailLightMat);
    tl.position.set(sx, 0.95, -2.14);
    const rev = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.11, 0.1), reverseLightMat);
    rev.position.set(sx * 0.88, 0.78, -2.14);
    const turnMat = sx < 0 ? turnSignalLMat : turnSignalRMat;
    const turnR = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.11, 0.1), turnMat);
    turnR.position.set(sx * 1.12, 0.78, -2.14);
    const turnF = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, 0.09), turnMat);
    turnF.position.set(sx * 1.24, 0.86, 2.18);
    vanBodyPivot.add(tl, rev, turnR, turnF);
  }

  // --- Upgraded First-Person Driving 3D Cockpit (Mobile Fiber Command Cab!) ---
  const vanCockpitGroup = new THREE.Group();
  vanCockpitGroup.visible = false;
  vanBodyPivot.add(vanCockpitGroup);

  const dashMat = new THREE.MeshStandardMaterial({ color: 0x243044, roughness: 0.65, metalness: 0.18, emissive: 0x0b1526, emissiveIntensity: 0.38 });
  const dashTrimMat = new THREE.MeshStandardMaterial({ color: 0x7c8da5, roughness: 0.28, metalness: 0.65, emissive: 0x1e293b, emissiveIntensity: 0.40 });
  const steerMat = new THREE.MeshStandardMaterial({ color: 0x3b4960, roughness: 0.42, metalness: 0.24, emissive: 0x142033, emissiveIntensity: 0.48 });
  const gloveMat = new THREE.MeshStandardMaterial({ color: 0x52627a, roughness: 0.62, metalness: 0.10, emissive: 0x182334, emissiveIntensity: 0.38 });
  const sleeveMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.65, emissive: 0x102860, emissiveIntensity: 0.42 });
  const accentLedMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const gaugeGlowMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const needleMat = new THREE.MeshBasicMaterial({ color: 0xff4757 });

  // Multi-Tier Sculpted Dashboard, Upper Pad, Center Console & Ambient Cyan Strip
  const dashMain = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.34, 0.48), dashMat);
  dashMain.position.set(0, 1.34, 1.58);
  const dashTopPad = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.06, 0.52), dashMat);
  dashTopPad.position.set(0, 1.52, 1.59);
  const dashAccentStrip = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.014, 0.02), accentLedMat);
  dashAccentStrip.position.set(0, 1.47, 1.34);
  // Sleek Open-Front Instrument Cluster Visor (top brow + thin side cheeks — never blocks gauges or steering wheel!)
  const dashHoodTop = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.035, 0.22), dashMat);
  dashHoodTop.position.set(-0.36, 1.67, 1.47);
  const dashHoodL = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.16, 0.20), dashMat);
  dashHoodL.position.set(-0.635, 1.58, 1.47);
  const dashHoodR = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.16, 0.20), dashMat);
  dashHoodR.position.set(-0.085, 1.58, 1.47);
  const dashHood = new THREE.Group();
  dashHood.add(dashHoodTop, dashHoodL, dashHoodR);
  // Center Console + Gear Shifter Stalk & Knob
  const centerConsole = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.42, 0.54), dashMat);
  centerConsole.position.set(0.06, 1.06, 1.34);
  const shifterStalk = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.018, 0.16, 8), dashTrimMat);
  shifterStalk.position.set(0.02, 1.32, 1.24);
  shifterStalk.rotation.x = 0.2;
  const shifterKnob = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), steerMat);
  shifterKnob.position.set(0.02, 1.40, 1.26);
  // AC Louver Vents (left, center-left, center-right, right)
  for (const vx of [-0.78, -0.06, 0.42, 0.78]) {
    const vent = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.075, 0.03), dashTrimMat);
    vent.position.set(vx, 1.41, 1.34);
    vanCockpitGroup.add(vent);
  }
  // Windshield A-Pillars, Roof Header, Sun Visors & Interior Side Door Panels
  const pillarL = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.86, 0.1), dashMat);
  pillarL.position.set(-0.92, 1.82, 1.46); pillarL.rotation.x = -0.46;
  const pillarR = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.86, 0.1), dashMat);
  pillarR.position.set(0.92, 1.82, 1.46); pillarR.rotation.x = -0.46;
  const roofHeader = new THREE.Mesh(new THREE.BoxGeometry(1.90, 0.09, 0.22), dashMat);
  roofHeader.position.set(0, 2.16, 1.18);
  const visorL = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.03, 0.16), steerMat);
  visorL.position.set(-0.46, 2.10, 1.22); visorL.rotation.x = 0.25;
  const visorR = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.03, 0.16), steerMat);
  visorR.position.set(0.46, 2.10, 1.22); visorR.rotation.x = 0.25;
  const mirrorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.095, 0.045), dashMat);
  mirrorFrame.position.set(0, 2.04, 1.36);
  const mirrorGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.07), vanGlass);
  mirrorGlass.position.set(0, 2.04, 1.336); mirrorGlass.rotation.y = Math.PI;
  const doorL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.56, 0.86), dashMat);
  doorL.position.set(-0.96, 1.24, 1.06);
  const doorR = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.56, 0.86), dashMat);
  doorR.position.set(0.96, 1.24, 1.06);
  // Subtle translucent front glass sheen in first-person
  const fpGlassMat = new THREE.MeshBasicMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.06, side: THREE.DoubleSide, depthWrite: false });
  const fpWindshield = new THREE.Mesh(new THREE.PlaneGeometry(1.82, 0.72), fpGlassMat);
  fpWindshield.position.set(0, 1.80, 1.44); fpWindshield.rotation.x = -0.46;
  vanCockpitGroup.add(dashMain, dashTopPad, dashAccentStrip, dashHood, centerConsole, shifterStalk, shifterKnob,
    pillarL, pillarR, roofHeader, visorL, visorR, mirrorFrame, mirrorGlass, doorL, doorR, fpWindshield);

  // Dual High-Contrast Instrument Cluster (Speedometer + Tachometer)
  function makeGaugeDial(unit, maxColor) {
    const cv = document.createElement('canvas');
    cv.width = 128; cv.height = 128;
    const ctx = cv.getContext('2d');
    const grd = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
    grd.addColorStop(0, '#0a1f36'); grd.addColorStop(1, '#040a14');
    ctx.fillStyle = grd;
    ctx.beginPath(); ctx.arc(64, 64, 62, 0, Math.PI * 2); ctx.fill();
    for (let i = 0; i <= 12; i++) {
      const a = (150 + i * 20) * Math.PI / 180;
      const isMajor = i % 2 === 0;
      ctx.strokeStyle = i >= 9 ? maxColor : i >= 6 ? '#facc15' : '#38bdf8';
      ctx.lineWidth = isMajor ? 3.2 : 1.5;
      ctx.beginPath();
      ctx.moveTo(64 + Math.cos(a) * (isMajor ? 41 : 48), 64 + Math.sin(a) * (isMajor ? 41 : 48));
      ctx.lineTo(64 + Math.cos(a) * 56, 64 + Math.sin(a) * 56);
      ctx.stroke();
    }
    ctx.fillStyle = '#94a3b8'; ctx.font = 'bold 13px monospace'; ctx.textAlign = 'center';
    ctx.fillText(unit, 64, 98);
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }
  const speedDialTex = makeGaugeDial('KM/H', '#ef4444');
  const rpmDialTex = makeGaugeDial('RPM', '#f97316');

  const speedDial = new THREE.Mesh(new THREE.CircleGeometry(0.105, 24), new THREE.MeshBasicMaterial({ map: speedDialTex }));
  speedDial.position.set(-0.48, 1.54, 1.38); speedDial.rotation.y = Math.PI;
  const speedRim = new THREE.Mesh(new THREE.RingGeometry(0.102, 0.114, 24), gaugeGlowMat);
  speedRim.position.set(-0.48, 1.54, 1.378); speedRim.rotation.y = Math.PI;
  const speedNeedlePivot = new THREE.Group();
  speedNeedlePivot.position.set(-0.48, 1.54, 1.375);
  const speedNeedle = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.084, 0.008), needleMat);
  speedNeedle.position.y = 0.034;
  speedNeedlePivot.add(speedNeedle);

  const rpmDial = new THREE.Mesh(new THREE.CircleGeometry(0.095, 24), new THREE.MeshBasicMaterial({ map: rpmDialTex }));
  rpmDial.position.set(-0.24, 1.54, 1.38); rpmDial.rotation.y = Math.PI;
  const rpmRim = new THREE.Mesh(new THREE.RingGeometry(0.092, 0.104, 24), gaugeGlowMat);
  rpmRim.position.set(-0.24, 1.54, 1.378); rpmRim.rotation.y = Math.PI;
  const rpmNeedlePivot = new THREE.Group();
  rpmNeedlePivot.position.set(-0.24, 1.54, 1.375);
  const rpmNeedle = new THREE.Mesh(new THREE.BoxGeometry(0.011, 0.076, 0.008), needleMat);
  rpmNeedle.position.y = 0.030;
  rpmNeedlePivot.add(rpmNeedle);

  // Live Angled Center GPS / NetTrace Telemetry Infotainment Tablet (256x160 dynamic canvas!)
  const gpsCanvas = document.createElement('canvas');
  gpsCanvas.width = 256; gpsCanvas.height = 160;
  const gpsCtx = gpsCanvas.getContext('2d');
  const gpsTex = new THREE.CanvasTexture(gpsCanvas);
  gpsTex.colorSpace = THREE.SRGBColorSpace;
  let lastGpsSpeed = -1;
  function updateCockpitTablet(kmh, gear) {
    const k = Math.round(kmh);
    if (k === lastGpsSpeed) return;
    lastGpsSpeed = k;
    gpsCtx.fillStyle = '#06111e'; gpsCtx.fillRect(0, 0, 256, 160);
    gpsCtx.strokeStyle = 'rgba(56,189,248,0.45)'; gpsCtx.lineWidth = 3; gpsCtx.strokeRect(4, 4, 248, 152);
    // Top bar
    gpsCtx.fillStyle = '#0c2238'; gpsCtx.fillRect(6, 6, 244, 28);
    gpsCtx.fillStyle = '#38bdf8'; gpsCtx.font = 'bold 13px monospace'; gpsCtx.textAlign = 'left';
    gpsCtx.fillText('NETTRACE GPS · NYC', 14, 24);
    gpsCtx.fillStyle = '#45d483'; gpsCtx.textAlign = 'right';
    gpsCtx.fillText('5G LINK', 242, 24);
    // Big Speed + Gear readout
    gpsCtx.fillStyle = '#f8fafc'; gpsCtx.font = 'bold 54px sans-serif'; gpsCtx.textAlign = 'left';
    gpsCtx.fillText(String(k), 18, 96);
    gpsCtx.fillStyle = '#94a3b8'; gpsCtx.font = 'bold 14px monospace';
    gpsCtx.fillText('KM/H', 18, 116);
    gpsCtx.fillStyle = '#facc15'; gpsCtx.font = 'bold 34px monospace'; gpsCtx.textAlign = 'right';
    gpsCtx.fillText(gear, 236, 94);
    gpsCtx.fillStyle = '#64748b'; gpsCtx.font = 'bold 11px monospace';
    gpsCtx.fillText('AUTO TRANS', 236, 114);
    // Speed bar
    gpsCtx.fillStyle = '#13283d'; gpsCtx.fillRect(16, 130, 224, 14);
    const pct = Math.min(1, k / 110);
    gpsCtx.fillStyle = pct > 0.78 ? '#ef4444' : pct > 0.5 ? '#facc15' : '#38bdf8';
    gpsCtx.fillRect(16, 130, Math.round(224 * pct), 14);
    gpsTex.needsUpdate = true;
  }
  updateCockpitTablet(0, 'P');

  const tabletBezel = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.24, 0.03), dashMat);
  tabletBezel.position.set(0.16, 1.54, 1.38); tabletBezel.rotation.y = 0.16;
  const centerGpsScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.20), new THREE.MeshBasicMaterial({ map: gpsTex }));
  centerGpsScreen.position.set(0.16 - Math.sin(0.16) * 0.018, 1.54, 1.38 - Math.cos(0.16) * 0.018);
  centerGpsScreen.rotation.y = Math.PI + 0.16;
  vanCockpitGroup.add(speedDial, speedRim, speedNeedlePivot, rpmDial, rpmRim, rpmNeedlePivot, tabletBezel, centerGpsScreen);

  // Upgraded 3D Steering Column + Tilted Steering Wheel (separate mount prevents Euler wobble!)
  const steerColumnMount = new THREE.Group();
  steerColumnMount.position.set(-0.36, 1.43, 1.22);
  steerColumnMount.rotation.x = 0.36;
  const steerShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.044, 0.24, 12), dashMat);
  steerShaft.rotation.x = Math.PI / 2;
  steerShaft.position.set(0, 0, 0.13);
  const stalkL = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.016, 0.016), dashTrimMat);
  stalkL.position.set(0.09, 0.02, 0.06);
  const stalkR = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.016, 0.016), dashTrimMat);
  stalkR.position.set(-0.09, 0.02, 0.06);
  steerColumnMount.add(steerShaft, stalkL, stalkR);

  const steerWheelPivot = new THREE.Group();
  const wheelRing = new THREE.Mesh(new THREE.TorusGeometry(0.185, 0.024, 10, 28), steerMat);
  const wheelTopMark = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.052, 0.052), new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
  wheelTopMark.position.set(0, 0.185, 0);
  const wheelHub = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.062, 0.045, 16), dashMat);
  wheelHub.rotation.x = Math.PI / 2;
  const wheelEmblem = new THREE.Mesh(new THREE.CircleGeometry(0.022, 6), accentLedMat);
  wheelEmblem.position.set(0, 0, -0.024); wheelEmblem.rotation.y = Math.PI;
  const spokeH = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.032, 0.024), dashTrimMat);
  const spokeV = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.17, 0.024), dashTrimMat);
  spokeV.position.y = -0.088;
  // Clean compact gloved hands gripping 9-and-3 (no long arms clipping dashboard!)
  const fpHandL = new THREE.Mesh(new THREE.BoxGeometry(0.066, 0.082, 0.068), gloveMat);
  fpHandL.position.set(-0.182, 0.01, -0.012);
  const fpCuffL = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.046, 0.052), sleeveMat);
  fpCuffL.position.set(-0.185, -0.035, -0.038);
  const fpHandR = new THREE.Mesh(new THREE.BoxGeometry(0.066, 0.082, 0.068), gloveMat);
  fpHandR.position.set(0.182, 0.01, -0.012);
  const fpCuffR = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.046, 0.052), sleeveMat);
  fpCuffR.position.set(0.185, -0.035, -0.038);
  steerWheelPivot.add(wheelRing, wheelTopMark, wheelHub, wheelEmblem, spokeH, spokeV, fpHandL, fpCuffL, fpHandR, fpCuffR);
  steerColumnMount.add(steerWheelPivot);
  vanCockpitGroup.add(steerColumnMount);

  // 4 Detailed Wheels (Tires + Metallic Alloy Rims)
  const wheelGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.34, 14);
  wheelGeo.rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.36, 8);
  rimGeo.rotateZ(Math.PI / 2);
  const wheelOffsets = [
    [-1.08, 0.42, 1.38, true],
    [1.08, 0.42, 1.38, true],
    [-1.08, 0.42, -1.35, false],
    [1.08, 0.42, -1.35, false],
  ];
  const wheels = [];
  for (const [wx, wy, wz, isFront] of wheelOffsets) {
    const pivot = new THREE.Group();
    pivot.position.set(wx, wy, wz);
    const spinGroup = new THREE.Group();
    const tire = new THREE.Mesh(wheelGeo, vanTire);
    tire.castShadow = true;
    const rim = new THREE.Mesh(rimGeo, vanChrome);
    spinGroup.add(tire, rim);
    pivot.add(spinGroup);
    vanGroup.add(pivot);
    wheels.push({ pivot, mesh: spinGroup, isFront });
  }

  let vanBodyRoll = 0;
  let vanBodyDive = 0;
  let animClock = 0;

  // --- Initial Positions & State (Spawn at Times Square facing Central Park) ---
  const state = {
    mode: 'foot', // 'foot' | 'vehicle'
    cameraMode: 'third', // 'third' | 'first'
    charPos: new THREE.Vector3(-4.5, 0, 14),
    charVelY: 0,
    charYaw: Math.PI,
    isGrounded: true,
    walkPhase: 0,

    vanPos: new THREE.Vector3(3.2, 0, 14),
    vanYaw: Math.PI,
    vanSpeed: 0,
    vanSteer: 0,
  };

  charGroup.position.copy(state.charPos);
  charGroup.rotation.y = state.charYaw;
  vanGroup.position.copy(state.vanPos);
  vanGroup.rotation.y = state.vanYaw;

  const ENTER_RADIUS = 4.6;
  const GRAVITY = 26;
  const JUMP_SPEED = 10.2;

  function canEnterVehicle() {
    if (isIndoors || state.mode === 'vehicle') return false;
    return state.charPos.distanceTo(state.vanPos) <= ENTER_RADIUS;
  }

  function setInputPaused(paused) {
    inputPaused = paused;
    if (paused) {
      for (const k in keys) keys[k] = false;
      if (document.pointerLockElement === domElement && document.exitPointerLock) {
        document.exitPointerLock();
      }
    }
  }

  function setIndoorMode(indoor, spawnPos, spawnYaw) {
    isIndoors = indoor;
    vanGroup.visible = !indoor;
    if (indoor) {
      state.mode = 'foot';
      state.vanSpeed = 0;
      charGroup.visible = state.cameraMode !== 'first';
    } else {
      vanGroup.position.copy(state.vanPos);
    }
    if (spawnPos) {
      state.charPos.copy(spawnPos);
      state.charPos.y = 0;
      state.charVelY = 0;
      state.isGrounded = true;
      charGroup.position.copy(state.charPos);
      currentLookAt.set(spawnPos.x, 1.5, spawnPos.z);
    }
    if (typeof spawnYaw === 'number') {
      state.charYaw = spawnYaw;
      charGroup.rotation.y = spawnYaw;
      camYaw = spawnYaw + Math.PI;
    }
    // Snap camera immediately to the new indoor/outdoor position so it never clips through walls on transition!
    if (spawnPos) {
      const dist = indoor ? 4.4 : 6.8;
      const horizDist = Math.cos(camPitch) * dist;
      let cx = spawnPos.x + Math.sin(camYaw) * horizDist;
      let cy = Math.max(1.2, Math.min(indoor ? 4.1 : 80, 1.75 + Math.sin(camPitch) * dist));
      let cz = spawnPos.z + Math.cos(camYaw) * horizDist;
      if (indoor) {
        const interior = world.getActiveInterior();
        const cMaxX = (interior && interior.roomHalfW ? interior.roomHalfW : 8) - 0.65;
        const cMaxZ = (interior && interior.roomHalfD ? interior.roomHalfD : 6) - 0.65;
        cx = Math.max(-cMaxX, Math.min(cMaxX, cx));
        cz = Math.max(-cMaxZ, Math.min(cMaxZ, cz));
      }
      camera.position.set(cx, cy, cz);
      currentLookAt.set(spawnPos.x, 1.75, spawnPos.z);
      camera.lookAt(currentLookAt);
    }
  }

  function toggleVehicle() {
    if (state.mode === 'foot') {
      if (canEnterVehicle()) {
        state.mode = 'vehicle';
        charGroup.visible = false;
        // Align camera gently toward van facing
        camYaw = state.vanYaw + Math.PI;
      }
    } else {
      // Exit to left side of van
      const exitOffset = new THREE.Vector3(
        -Math.cos(state.vanYaw) * 2.3,
        0,
        Math.sin(state.vanYaw) * 2.3
      );
      state.charPos.copy(state.vanPos).add(exitOffset);
      state.charPos.y = world.getGroundHeight ? world.getGroundHeight(state.charPos.x, state.charPos.z) : 0;
      world.resolveCircleCollision(state.charPos, 0.5);
      state.charVelY = 0;
      state.isGrounded = true;
      state.charYaw = state.vanYaw;

      state.mode = 'foot';
      charGroup.visible = true;
      charGroup.position.copy(state.charPos);
    }
  }

  // --- Reusable vectors (zero GC in loop) ---
  const moveDir = new THREE.Vector3();
  const camTarget = new THREE.Vector3();
  const desiredCamPos = new THREE.Vector3();
  const currentLookAt = new THREE.Vector3(-4, 1.5, 5);
  let dustTimer = 0;

  function shortestAngleDiff(current, target) {
    let diff = ((target - current + Math.PI) % (Math.PI * 2)) - Math.PI;
    if (diff < -Math.PI) diff += Math.PI * 2;
    return diff;
  }

  function updateFoot(dt) {
    const forwardInput = (keys.w ? 1 : 0) - (keys.s ? 1 : 0);
    const rightInput = (keys.d ? 1 : 0) - (keys.a ? 1 : 0);

    // Camera forward projected onto XZ plane
    const forwardX = -Math.sin(camYaw);
    const forwardZ = -Math.cos(camYaw);
    const rightX = Math.cos(camYaw);
    const rightZ = -Math.sin(camYaw);

    moveDir.set(
      forwardX * forwardInput + rightX * rightInput,
      0,
      forwardZ * forwardInput + rightZ * rightInput
    );

    const isMoving = moveDir.lengthSq() > 0.001;
    if (isMoving) {
      moveDir.normalize();
      const speed = keys.shift ? 11.2 : 7.6;
      state.charPos.x += moveDir.x * speed * dt;
      state.charPos.z += moveDir.z * speed * dt;

      const targetYaw = Math.atan2(moveDir.x, moveDir.z);
      state.charYaw += shortestAngleDiff(state.charYaw, targetYaw) * Math.min(1, dt * 14);
      state.walkPhase += dt * (keys.shift ? 15 : 11);
    } else {
      state.walkPhase = 0;
    }

    // Jump & gravity (supports elevated bridge decks!)
    const groundY = world.getGroundHeight ? world.getGroundHeight(state.charPos.x, state.charPos.z) : 0;

    if (keys.space && state.isGrounded) {
      state.charVelY = JUMP_SPEED;
      state.isGrounded = false;
      fx.emitJumpDust(state.charPos);
    }

    state.charVelY -= GRAVITY * dt;
    state.charPos.y += state.charVelY * dt;

    if (state.charPos.y <= groundY) {
      if (!state.isGrounded && state.charVelY < -6) {
        fx.emitJumpDust(state.charPos);
      }
      state.charPos.y = groundY;
      state.charVelY = 0;
      state.isGrounded = true;
    }

    // Collide against world buildings & parked van (skip van when indoors)
    world.resolveCircleCollision(state.charPos, 0.5);
    if (!isIndoors) {
      const dxVan = state.charPos.x - state.vanPos.x;
      const dzVan = state.charPos.z - state.vanPos.z;
      const distVanSq = dxVan * dxVan + dzVan * dzVan;
      const minVanDist = 1.9;
      if (distVanSq < minVanDist * minVanDist && distVanSq > 0.0001) {
        const dist = Math.sqrt(distVanSq);
        const push = minVanDist - dist;
        state.charPos.x += (dxVan / dist) * push;
        state.charPos.z += (dzVan / dist) * push;
      }
    }

    // Apply transform & articulated limb swing / jump / idle animation
    charGroup.position.copy(state.charPos);
    charGroup.rotation.y = state.charYaw;

    if (!state.isGrounded) {
      // Mid-air jump pose
      charVisual.position.y = 0;
      leftLeg.rotation.x = 0.42;
      rightLeg.rotation.x = -0.35;
      leftArm.rotation.x = -0.55;
      rightArm.rotation.x = -0.55;
      leftArm.rotation.z = 0.25;
      rightArm.rotation.z = -0.25;
    } else if (isMoving) {
      const amp = keys.shift ? 0.85 : 0.58;
      const swing = Math.sin(state.walkPhase) * amp;
      charVisual.position.y = Math.abs(Math.sin(state.walkPhase)) * (keys.shift ? 0.12 : 0.07);
      charVisual.rotation.z = Math.sin(state.walkPhase) * 0.03;
      leftLeg.rotation.x = swing;
      rightLeg.rotation.x = -swing;
      leftArm.rotation.x = -swing * 0.85;
      rightArm.rotation.x = swing * 0.85;
      leftArm.rotation.z = 0.05;
      rightArm.rotation.z = -0.05;
    } else {
      // Subtle idle breathing
      const damp = Math.min(1, dt * 12);
      charVisual.position.y = Math.sin(animClock * 2.4) * 0.015;
      charVisual.rotation.z *= (1 - damp);
      leftLeg.rotation.x *= (1 - damp);
      rightLeg.rotation.x *= (1 - damp);
      leftArm.rotation.x *= (1 - damp);
      rightArm.rotation.x *= (1 - damp);
      leftArm.rotation.z = 0.06;
      rightArm.rotation.z = -0.06;
    }

    // Relax parked van suspension & brake/reverse/turn lights
    vanBodyRoll *= Math.max(0, 1 - dt * 8);
    vanBodyDive *= Math.max(0, 1 - dt * 8);
    vanBodyPivot.rotation.set(vanBodyDive, 0, vanBodyRoll);
    tailLightMat.emissiveIntensity = 0.28;
    reverseLightMat.emissiveIntensity = 0.0;
    turnSignalLMat.emissiveIntensity = 0.0;
    turnSignalRMat.emissiveIntensity = 0.0;

    // Gentle coasting stop for parked van (only outdoors so interior collider never clamps vanPos!)
    if (!isIndoors && Math.abs(state.vanSpeed) > 0.05) {
      state.vanSpeed *= Math.max(0, 1 - dt * 3.5);
      state.vanPos.x += Math.sin(state.vanYaw) * state.vanSpeed * dt;
      state.vanPos.z += Math.cos(state.vanYaw) * state.vanSpeed * dt;
      world.resolveCircleCollision(state.vanPos, 1.85);
      vanGroup.position.copy(state.vanPos);
    } else if (!isIndoors) {
      state.vanSpeed = 0;
    }
  }

  function updateVehicle(dt) {
    const accelInput = (keys.w ? 1 : 0) - (keys.s ? 1 : 0);
    const steerInput = (keys.a ? 1 : 0) - (keys.d ? 1 : 0);

    const maxForward = turboEnabled ? 35 : 26;
    const maxReverse = turboEnabled ? -13 : -10;
    const accelRate = turboEnabled ? 31 : 22;
    const brakeRate = 32;

    if (keys.space) {
      // Handbrake
      state.vanSpeed *= Math.max(0, 1 - dt * 6.5);
    } else if (accelInput > 0) {
      state.vanSpeed += accelRate * dt;
    } else if (accelInput < 0) {
      state.vanSpeed -= (state.vanSpeed > 0 ? brakeRate : accelRate * 0.7) * dt;
    } else {
      // Rolling friction
      state.vanSpeed *= Math.max(0, 1 - dt * 1.8);
    }

    state.vanSpeed = Math.max(maxReverse, Math.min(maxForward, state.vanSpeed));
    if (Math.abs(state.vanSpeed) < 0.05 && accelInput === 0) state.vanSpeed = 0;

    // Smooth steering angle
    state.vanSteer += (steerInput * 0.55 - state.vanSteer) * Math.min(1, dt * 10);

    // Turn rate scales with speed, with minimum low-speed steering so van NEVER gets trapped against walls!
    const speedFactor = Math.max(accelInput !== 0 ? 0.42 : 0, Math.min(1, Math.abs(state.vanSpeed) / 4.5));
    const dirSign = state.vanSpeed < -0.15 ? -1 : (accelInput < 0 && Math.abs(state.vanSpeed) < 0.2 ? -1 : 1);
    state.vanYaw += state.vanSteer * 3.1 * speedFactor * dirSign * dt;

    // Move van forward & resolve with smooth wall-sliding (grazing keeps momentum; only head-on slows down!)
    const prevVanX = state.vanPos.x;
    const prevVanZ = state.vanPos.z;
    const moveX = Math.sin(state.vanYaw) * state.vanSpeed * dt;
    const moveZ = Math.cos(state.vanYaw) * state.vanSpeed * dt;
    state.vanPos.x += moveX;
    state.vanPos.z += moveZ;

    const hit = world.resolveCircleCollision(state.vanPos, 1.55);
    if (hit) {
      const actualX = state.vanPos.x - prevVanX;
      const actualZ = state.vanPos.z - prevVanZ;
      const fwdDirX = Math.sin(state.vanYaw);
      const fwdDirZ = Math.cos(state.vanYaw);
      const retained = (actualX * fwdDirX + actualZ * fwdDirZ) / Math.max(0.001, Math.abs(state.vanSpeed * dt));
      const damp = Math.max(0.45, Math.min(0.92, Math.abs(retained)));
      state.vanSpeed *= damp;
    }

    const vanGroundY = world.getGroundHeight ? world.getGroundHeight(state.vanPos.x, state.vanPos.z) : 0;
    state.vanPos.y = vanGroundY;

    // Sample slightly ahead & behind for subtle ramp pitch
    const fwdX = Math.sin(state.vanYaw) * 1.6;
    const fwdZ = Math.cos(state.vanYaw) * 1.6;
    const yFront = world.getGroundHeight ? world.getGroundHeight(state.vanPos.x + fwdX, state.vanPos.z + fwdZ) : 0;
    const yBack = world.getGroundHeight ? world.getGroundHeight(state.vanPos.x - fwdX, state.vanPos.z - fwdZ) : 0;
    const pitch = Math.atan2(yBack - yFront, 3.2);

    vanGroup.position.copy(state.vanPos);
    vanGroup.rotation.set(pitch, state.vanYaw, 0, 'YXZ');

    // Suspension visual: body roll on turns + nose dive on braking + bright brake/reverse/turn lights
    const isBraking = keys.space || (accelInput < 0 && state.vanSpeed > 0.8);
    const isReversing = state.vanSpeed < -0.45;
    const targetRoll = -state.vanSteer * Math.min(1, Math.abs(state.vanSpeed) / 14) * 0.11;
    const targetDive = isBraking ? 0.055 : (accelInput > 0 ? -0.032 : 0);
    vanBodyRoll += (targetRoll - vanBodyRoll) * Math.min(1, dt * 10);
    vanBodyDive += (targetDive - vanBodyDive) * Math.min(1, dt * 10);
    vanBodyPivot.rotation.set(vanBodyDive, 0, vanBodyRoll);
    tailLightMat.emissiveIntensity = isBraking ? 2.4 : 0.45;
    reverseLightMat.emissiveIntensity = isReversing ? 2.2 : 0.0;
    const blinkOn = Math.sin(animClock * 10) > 0;
    turnSignalLMat.emissiveIntensity = state.vanSteer > 0.3 && blinkOn ? 2.0 : 0.0;
    turnSignalRMat.emissiveIntensity = state.vanSteer < -0.3 && blinkOn ? 2.0 : 0.0;

    // Keep character synced to van position
    state.charPos.copy(state.vanPos);

    // Wheel spin & front wheel steering visual
    const spin = state.vanSpeed * dt * 2.2;
    for (let i = 0; i < wheels.length; i++) {
      const w = wheels[i];
      w.mesh.rotation.x += spin;
      if (w.isFront) {
        w.pivot.rotation.y = state.vanSteer * 0.65;
      }
    }

    // Tire dust FX at speed
    if (Math.abs(state.vanSpeed) > 6) {
      dustTimer += dt;
      if (dustTimer >= 0.07) {
        dustTimer = 0;
        fx.emitVehicleDust(state.vanPos, state.vanYaw);
      }
    }

    // Auto-align camera behind van if mouse isn't actively dragging
    if (mouseMovedRecently <= 0 && Math.abs(state.vanSpeed) > 1.5) {
      const targetCamYaw = state.vanYaw + Math.PI;
      camYaw += shortestAngleDiff(camYaw, targetCamYaw) * Math.min(1, dt * 2.4);
    }
  }

  function updateCamera(dt) {
    if (mouseMovedRecently > 0) {
      mouseMovedRecently = Math.max(0, mouseMovedRecently - dt);
    }

    const isDriving = state.mode === 'vehicle';
    const activePos = isDriving ? state.vanPos : state.charPos;

    if (state.cameraMode === 'first') {
      if (isDriving) {
        // Animated First-Person Driver Seat Cockpit POV (hide opaque outer glass/cargo shell so view is 100% clear!)
        vanCockpitGroup.visible = true;
        windshield.visible = false;
        sideWindows.visible = false;
        vanHull.visible = false;
        rearCap.visible = false;
        rearWindow.visible = false;
        steerWheelPivot.rotation.z = -state.vanSteer * 1.45;
        const absSpd = Math.abs(state.vanSpeed);
        const kmhVal = absSpd * 3.6;
        const kmhNorm = Math.min(1, absSpd / 28);
        speedNeedlePivot.rotation.z = -2.1 + kmhNorm * 4.2;
        const rpmNorm = Math.min(1, 0.12 + ((absSpd % 7.5) / 7.5) * 0.72 + (keys.w ? 0.15 : 0));
        rpmNeedlePivot.rotation.z = -2.1 + rpmNorm * 4.2;
        const gearChar = absSpd < 0.35 ? 'P' : (state.vanSpeed < -0.2 ? 'R' : 'D');
        updateCockpitTablet(kmhVal, gearChar);

        vanGroup.updateMatrixWorld(true);
        const leanX = -state.vanSteer * Math.min(1, absSpd / 16) * 0.045;
        const fpCamLocal = desiredCamPos.set(-0.36 + leanX, 1.78, 0.80);
        vanBodyPivot.localToWorld(fpCamLocal);
        const fpLookLocal = camTarget.set(-0.36 + leanX * 2.5, 1.55, 22.0);
        vanBodyPivot.localToWorld(fpLookLocal);
        camera.position.copy(fpCamLocal);
        currentLookAt.copy(fpLookLocal);
        camera.lookAt(currentLookAt);
      } else {
        vanCockpitGroup.visible = false;
        windshield.visible = true;
        sideWindows.visible = true;
        vanHull.visible = true;
    rearCap.visible = true;
    rearWindow.visible = true;
        // First-person eye view on foot
        charGroup.visible = false;
        camera.position.set(activePos.x, activePos.y + 1.72, activePos.z);
        currentLookAt.set(
          activePos.x - Math.sin(camYaw) * 12,
          activePos.y + 1.72 - Math.sin(camPitch - 0.3) * 10,
          activePos.z - Math.cos(camYaw) * 12
        );
        camera.lookAt(currentLookAt);
      }
      return;
    }

    vanCockpitGroup.visible = false;
    windshield.visible = true;
    sideWindows.visible = true;
    vanHull.visible = true;
    rearCap.visible = true;
    rearWindow.visible = true;
    if (!isDriving) charGroup.visible = true;

    const dist = isDriving ? 10.5 : (isIndoors ? 4.4 : 6.8);
    const heightOffset = isDriving ? 2.1 : 1.75;

    camTarget.set(activePos.x, activePos.y + heightOffset, activePos.z);

    const horizDist = Math.cos(camPitch) * dist;
    desiredCamPos.set(
      camTarget.x + Math.sin(camYaw) * horizDist,
      Math.max(1.0, Math.min(isIndoors ? 4.1 : 80, camTarget.y + Math.sin(camPitch) * dist)),
      camTarget.z + Math.cos(camYaw) * horizDist
    );

    if (isIndoors) {
      const interior = world.getActiveInterior();
      const cMaxX = (interior && interior.roomHalfW ? interior.roomHalfW : 8) - 0.65;
      const cMaxZ = (interior && interior.roomHalfD ? interior.roomHalfD : 6) - 0.65;
      desiredCamPos.x = Math.max(-cMaxX, Math.min(cMaxX, desiredCamPos.x));
      desiredCamPos.z = Math.max(-cMaxZ, Math.min(cMaxZ, desiredCamPos.z));
    }

    const smooth = Math.min(1, dt * 10);
    camera.position.lerp(desiredCamPos, smooth);
    currentLookAt.lerp(camTarget, Math.min(1, dt * 14));

    // Dynamic Speed FOV Warp (60 -> 68 deg) + Subtle Road Micro-Shake while driving fast!
    const speedNorm = isDriving ? Math.min(1, Math.abs(state.vanSpeed) / 26) : 0;
    const targetFov = 60 + speedNorm * 8.0;
    if (Math.abs(camera.fov - targetFov) > 0.05) {
      camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 5.5);
      camera.updateProjectionMatrix();
    }
    if (isDriving && speedNorm > 0.45) {
      const shakeAmp = (speedNorm - 0.45) * 0.008;
      camera.position.x += Math.sin(animClock * 24.0) * shakeAmp;
      camera.position.y += Math.cos(animClock * 31.0) * shakeAmp * 0.6;
    }

    camera.lookAt(currentLookAt);
  }

  function setTimeOfDayContinuous(nightFactor, sunsetFactor) {
    const lightPower = Math.min(1.0, sunsetFactor * 0.45 + nightFactor * 1.0);
    vanSpotLight.intensity = lightPower * 42.0;
    beamHazeMat.opacity = lightPower * 0.34;
    headLightMat.emissiveIntensity = 0.55 + lightPower * 1.95;
    headFlareMat.opacity = 0.18 + lightPower * 0.62;
    headlampMat.color.setHex(nightFactor > 0.45 ? 0xffffff : 0xbae6fd);
  }

  function setTimeOfDayVisuals(mode) {
    if (mode === 'night') setTimeOfDayContinuous(1.0, 0.0);
    else if (mode === 'sunset') setTimeOfDayContinuous(0.15, 1.0);
    else setTimeOfDayContinuous(0.0, 0.0);
  }

  function update(dt) {
    animClock += dt;
    // Flashing dual amber rotator beacon on service van roof
    const flash = Math.sin(animClock * 11) > 0;
    vanAmberL.color.setHex(flash ? 0xffb703 : 0x6b3a08);
    vanAmberR.color.setHex(flash ? 0x6b3a08 : 0xffb703);

    if (droneActive) {
      // Free-Flight Drone Camera Mode ([P]): WASD fly, Space ascend, Shift descend, Mouse drag 360°!
      const fwd = (keys.w ? 1 : 0) - (keys.s ? 1 : 0);
      const strafe = (keys.d ? 1 : 0) - (keys.a ? 1 : 0);
      const upDown = (keys.space ? 1 : 0) - (keys.shift ? 1 : 0);
      const speed = 46;

      const fxDir = -Math.sin(camYaw) * Math.cos(camPitch);
      const fyDir = -Math.sin(camPitch);
      const fzDir = -Math.cos(camYaw) * Math.cos(camPitch);
      const rxDir = Math.cos(camYaw);
      const rzDir = -Math.sin(camYaw);

      const tvx = (fxDir * fwd + rxDir * strafe) * speed;
      const tvy = (fyDir * fwd + upDown * 0.85) * speed;
      const tvz = (fzDir * fwd + rzDir * strafe) * speed;

      const damp = Math.min(1, dt * 6.5);
      droneVel.x += (tvx - droneVel.x) * damp;
      droneVel.y += (tvy - droneVel.y) * damp;
      droneVel.z += (tvz - droneVel.z) * damp;
      dronePos.addScaledVector(droneVel, dt);

      const lim = (world.WORLD_HALF || 615) - 12;
      dronePos.x = Math.max(-lim, Math.min(lim, dronePos.x));
      dronePos.z = Math.max(-lim, Math.min(lim, dronePos.z));
      const minY = (world.getGroundHeight ? world.getGroundHeight(dronePos.x, dronePos.z) : 0) + 1.8;
      dronePos.y = Math.max(minY, Math.min(175, dronePos.y));

      vanCockpitGroup.visible = false;
      camera.position.copy(dronePos);
      currentLookAt.set(
        dronePos.x + fxDir * 24,
        dronePos.y + fyDir * 24,
        dronePos.z + fzDir * 24
      );
      camera.lookAt(currentLookAt);
      return;
    }

    if (state.mode === 'foot') {
      updateFoot(dt);
    } else {
      updateVehicle(dt);
    }
    updateCamera(dt);
  }

  function getActivePosition() {
    return state.mode === 'vehicle' ? state.vanPos : state.charPos;
  }

  function getActiveYaw() {
    return state.mode === 'vehicle' ? state.vanYaw : state.charYaw;
  }

  return {
    keys,
    state,
    update,
    canEnterVehicle,
    toggleVehicle,
    getActivePosition,
    getActiveYaw,
    setTimeOfDayContinuous,
    setTimeOfDayVisuals,
    setInputPaused,
    setIndoorMode,
    setTurboEnabled(enabled) {
      turboEnabled = Boolean(enabled);
    },
    onToggleVehicle(fn) {
      onToggleVehicleCallback = fn;
    },
    onToggleTime(fn) {
      onToggleTimeCallback = fn;
    },
    onInteractPress(fn) {
      onInteractPressCallback = fn;
    },
    onToggleShop(fn) {
      onToggleShopCallback = fn;
    },
    onToggleTickets(fn) {
      onToggleTicketsCallback = fn;
    },
    onToggleMute(fn) {
      onToggleMuteCallback = fn;
    },
    onToggleDrone(fn) {
      onToggleDroneCallback = fn;
    },
    isDroneActive() {
      return droneActive;
    },
  };
}
