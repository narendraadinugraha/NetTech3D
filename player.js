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

  // --- Build Detailed PBR Service Van (Sloped Hood, Ladder, Dish, Rotator, Suspension Pivot) ---
  const vanGroup = new THREE.Group();
  scene.add(vanGroup);

  const vanBodyPivot = new THREE.Group();
  vanGroup.add(vanBodyPivot);

  const vanWhite = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.28, metalness: 0.14 });
  const vanStripe = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.35, metalness: 0.2 });
  const vanGlass = new THREE.MeshStandardMaterial({ color: 0x111c2d, roughness: 0.08, metalness: 0.78 });
  const vanChrome = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.22, metalness: 0.88 });
  const vanTrim = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.65, metalness: 0.2 });
  const vanTire = new THREE.MeshStandardMaterial({ color: 0x171a1f, roughness: 0.88 });
  const vanAmberL = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
  const vanAmberR = new THREE.MeshBasicMaterial({ color: 0x78350f });

  // Main rear cargo box
  const cargoBox = new THREE.Mesh(new THREE.BoxGeometry(2.14, 1.46, 3.1), vanWhite);
  cargoBox.position.set(0, 1.24, -0.58);
  cargoBox.castShadow = true;
  cargoBox.receiveShadow = true;
  vanBodyPivot.add(cargoBox);

  // Cab roof + pillars + sloped nose hood
  const cabBody = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.88, 1.25), vanWhite);
  cabBody.position.set(0, 0.95, 1.56);
  cabBody.castShadow = true;
  vanBodyPivot.add(cabBody);

  const hoodSlope = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.32, 0.95), vanWhite);
  hoodSlope.position.set(0, 1.22, 1.72);
  hoodSlope.rotation.x = 0.24;
  hoodSlope.castShadow = true;
  vanBodyPivot.add(hoodSlope);

  // Reflective blue livery stripe
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.18, 0.3, 4.25), vanStripe);
  stripe.position.set(0, 0.92, -0.02);
  vanBodyPivot.add(stripe);

  // Sloped front windshield + side cab windows
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.68, 0.14), vanGlass);
  windshield.position.set(0, 1.62, 1.22);
  windshield.rotation.x = -0.34;
  vanBodyPivot.add(windshield);

  const sideWindows = new THREE.Mesh(new THREE.BoxGeometry(2.12, 0.56, 0.95), vanGlass);
  sideWindows.position.set(0, 1.62, 0.82);
  vanBodyPivot.add(sideWindows);

  // Front grille, metallic bumpers & side mirrors
  const grille = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.34, 0.1), vanTrim);
  grille.position.set(0, 0.84, 2.2);
  vanBodyPivot.add(grille);

  const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.24, 0.26), vanTrim);
  frontBumper.position.set(0, 0.56, 2.18);
  vanBodyPivot.add(frontBumper);

  const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.24, 0.24), vanTrim);
  rearBumper.position.set(0, 0.56, -2.16);
  vanBodyPivot.add(rearBumper);

  for (const sx of [-1.18, 1.18]) {
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.28, 0.16), vanTrim);
    mirror.position.set(sx, 1.46, 1.16);
    vanBodyPivot.add(mirror);
  }

  // Detailed Aluminum Roof Ladder (2 rails + 7 rungs)
  for (const lx of [-0.52, 0.52]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, 2.75), vanChrome);
    rail.position.set(lx, 2.04, -0.62);
    vanBodyPivot.add(rail);
  }
  for (let r = 0; r < 7; r++) {
    const rung = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.06, 0.07), vanChrome);
    rung.position.set(0, 2.04, -1.8 + r * 0.39);
    vanBodyPivot.add(rung);
  }

  // Compact Roof Telecom Dish
  const dishMast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.35, 6), vanTrim);
  dishMast.position.set(0.65, 2.12, -1.55);
  vanBodyPivot.add(dishMast);
  const dish = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.12, 0.14, 10), vanWhite);
  dish.position.set(0.65, 2.34, -1.55);
  dish.rotation.x = 0.45;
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

  // --- First-Person Driving 3D Cockpit (Animated Steering Wheel, Hands, Dashboard & Live Speedometer!) ---
  const vanCockpitGroup = new THREE.Group();
  vanCockpitGroup.visible = false;
  vanBodyPivot.add(vanCockpitGroup);

  const dashMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.72, metalness: 0.15 });
  const steerMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55, metalness: 0.25 });
  const gaugeBgMat = new THREE.MeshBasicMaterial({ color: 0x061524 });
  const gaugeGlowMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const needleMat = new THREE.MeshBasicMaterial({ color: 0xff4757 });

  // Dashboard Console & Windshield A-Pillars
  const dashMain = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.34, 0.42), dashMat);
  dashMain.position.set(0, 1.38, 1.62);
  const dashHood = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.14, 0.26), dashMat);
  dashHood.position.set(-0.36, 1.58, 1.62);
  const pillarL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.78, 0.1), dashMat);
  pillarL.position.set(-0.92, 1.82, 1.56); pillarL.rotation.x = -0.32;
  const pillarR = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.78, 0.1), dashMat);
  pillarR.position.set(0.92, 1.82, 1.56); pillarR.rotation.x = -0.32;
  const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.09, 0.05), dashMat);
  mirror.position.set(0, 2.08, 1.52);
  vanCockpitGroup.add(dashMain, dashHood, pillarL, pillarR, mirror);

  // Live Speedometer Gauge (with crisp 0..120 km/h tick arc) + Center GPS Tablet Screen
  const dialCanvas = document.createElement('canvas');
  dialCanvas.width = 128; dialCanvas.height = 128;
  const dCtx = dialCanvas.getContext('2d');
  dCtx.fillStyle = '#061524';
  dCtx.beginPath(); dCtx.arc(64, 64, 62, 0, Math.PI * 2); dCtx.fill();
  // Tick marks from bottom-left (150 deg) clockwise to bottom-right (390 deg)
  for (let i = 0; i <= 12; i++) {
    const a = (150 + i * 20) * Math.PI / 180;
    const isMajor = i % 2 === 0;
    dCtx.strokeStyle = i >= 9 ? '#ef4444' : i >= 6 ? '#facc15' : '#38bdf8';
    dCtx.lineWidth = isMajor ? 3 : 1.5;
    dCtx.beginPath();
    dCtx.moveTo(64 + Math.cos(a) * (isMajor ? 42 : 48), 64 + Math.sin(a) * (isMajor ? 42 : 48));
    dCtx.lineTo(64 + Math.cos(a) * 56, 64 + Math.sin(a) * 56);
    dCtx.stroke();
  }
  dCtx.fillStyle = '#94a3b8'; dCtx.font = 'bold 14px sans-serif'; dCtx.textAlign = 'center';
  dCtx.fillText('KM/H', 64, 96);
  const dialTex = new THREE.CanvasTexture(dialCanvas);
  const speedDial = new THREE.Mesh(
    new THREE.CircleGeometry(0.11, 20),
    new THREE.MeshBasicMaterial({ map: dialTex })
  );
  speedDial.position.set(-0.36, 1.53, 1.40);
  speedDial.rotation.y = Math.PI;
  const speedRim = new THREE.Mesh(new THREE.RingGeometry(0.105, 0.12, 18), gaugeGlowMat);
  speedRim.position.set(-0.36, 1.53, 1.398);
  speedRim.rotation.y = Math.PI;
  const speedNeedlePivot = new THREE.Group();
  speedNeedlePivot.position.set(-0.36, 1.53, 1.395);
  const speedNeedle = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.088, 0.01), needleMat);
  speedNeedle.position.y = 0.036;
  speedNeedlePivot.add(speedNeedle);
  const centerGpsScreen = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.04), new THREE.MeshBasicMaterial({ color: 0x0ea5e9 }));
  centerGpsScreen.position.set(0.16, 1.52, 1.42);
  vanCockpitGroup.add(speedDial, speedRim, speedNeedlePivot, centerGpsScreen);

  // Animated 3D Steering Wheel + Technician Hands Gripping the Wheel
  const steerWheelPivot = new THREE.Group();
  steerWheelPivot.position.set(-0.36, 1.44, 1.24);
  steerWheelPivot.rotation.x = 0.42;
  const wheelRing = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.026, 8, 20), steerMat);
  const wheelHub = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.04, 12), dashMat);
  wheelHub.rotation.x = Math.PI / 2;
  const spokeH = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.032, 0.025), steerMat);
  const spokeV = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.18, 0.025), steerMat);
  spokeV.position.y = -0.09;
  // Gloved Technician Hands on 9-and-3 positions
  const fpHandL = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.085, 0.075), skinMat);
  fpHandL.position.set(-0.18, 0.02, -0.02);
  const fpHandR = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.085, 0.075), skinMat);
  fpHandR.position.set(0.18, 0.02, -0.02);
  steerWheelPivot.add(wheelRing, wheelHub, spokeH, spokeV, fpHandL, fpHandR);
  vanCockpitGroup.add(steerWheelPivot);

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
        cargoBox.visible = false;
        steerWheelPivot.rotation.z = -state.vanSteer * 1.45;
        const kmhNorm = Math.min(1, Math.abs(state.vanSpeed) / 28);
        speedNeedlePivot.rotation.z = -2.1 + kmhNorm * 4.2;

        vanGroup.updateMatrixWorld(true);
        const fpCamLocal = desiredCamPos.set(-0.36, 1.76, 0.92);
        vanBodyPivot.localToWorld(fpCamLocal);
        const fpLookLocal = camTarget.set(-0.36, 1.54, 22.0);
        vanBodyPivot.localToWorld(fpLookLocal);
        camera.position.copy(fpCamLocal);
        currentLookAt.copy(fpLookLocal);
        camera.lookAt(currentLookAt);
      } else {
        vanCockpitGroup.visible = false;
        windshield.visible = true;
        sideWindows.visible = true;
        cargoBox.visible = true;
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
    cargoBox.visible = true;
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
