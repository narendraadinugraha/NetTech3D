// repair3d/hardware-models.js — High-Craft Procedural 3D Network Hardware Models (60 FPS, Zero External Assets)
import * as THREE from 'three';
import { makePanelTexture, makeLcdTexture } from './workbench-fx.js';

function makeRoundedRectShape(w, h, r) {
  const s = new THREE.Shape();
  const x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

// ============================================================================
// 1. LEVEL 1: RJ45 Connector, Wire Stripper, Crimping Pliers, Dual LAN Tester
// ============================================================================
export function buildDetailedRJ45() {
  const g = new THREE.Group();
  const polyMat = new THREE.MeshPhysicalMaterial({
    color: 0xcbeeff,
    transparent: true,
    opacity: 0.56,
    roughness: 0.1,
    metalness: 0.05,
    transmission: 0.25,
  });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.18, metalness: 0.94 });
  const dividerMat = new THREE.MeshStandardMaterial({ color: 0x93c5fd, transparent: true, opacity: 0.5, roughness: 0.25 });

  // Beveled main polycarbonate housing
  const bodyGeo = new THREE.ExtrudeGeometry(makeRoundedRectShape(2.86, 0.52, 0.08), {
    depth: 1.08,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.04,
    bevelSegments: 2,
  });
  bodyGeo.translate(0, 0, -0.54);
  const body = new THREE.Mesh(bodyGeo, polyMat);
  body.castShadow = true;
  g.add(body);

  // Rear cable strain-relief collar
  const collar = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.4, 0.32), polyMat);
  collar.position.set(0, -0.02, 0.68);
  g.add(collar);

  // Spring locking latch tab angled on top!
  const latch = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.09, 1.05), polyMat);
  latch.position.set(0, 0.42, 0.14);
  latch.rotation.x = 0.26;
  g.add(latch);
  const latchLip = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.14, 0.14), polyMat);
  latchLip.position.set(0, 0.55, 0.62);
  g.add(latchLip);

  // 8 internal separator fins + 8 gleaming gold-plated copper contact blades
  for (let p = 0; p < 8; p++) {
    const px = -1.26 + p * 0.36;
    const pin = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.18, 0.52), goldMat);
    pin.position.set(px, 0.24, -0.24);
    g.add(pin);
    if (p < 7) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.36, 0.85), dividerMat);
      fin.position.set(px + 0.18, 0.02, -0.05);
      g.add(fin);
    }
  }
  return g;
}

export function buildDetailedStripper() {
  const g = new THREE.Group();
  const yellowGrip = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.42 });
  const blackGrip = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.72 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.22, metalness: 0.88 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.24, 0.74), yellowGrip);
  body.castShadow = true;
  g.add(body);
  const pad = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.27, 0.42), blackGrip);
  pad.position.set(0.06, 0, 0);
  g.add(pad);

  // Stripping notch & precision steel blade
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.18, 0.48), steelMat);
  blade.position.set(0.58, 0.02, 0);
  g.add(blade);
  const thumbWheel = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.08, 14), blackGrip);
  thumbWheel.position.set(0.15, 0.16, 0.28);
  g.add(thumbWheel);

  // Finger loop ring
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.085, 10, 20), yellowGrip);
  ring.rotation.x = Math.PI / 2;
  ring.position.set(-0.84, 0, 0);
  g.add(ring);
  return g;
}

export function buildDetailedCrimper() {
  const g = new THREE.Group();
  const redGrip = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.48 });
  const blackGrip = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.78 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.24, metalness: 0.86 });
  const boltMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.18, metalness: 0.94 });

  // Ergonomic two-tone curved handles
  for (const side of [-1, 1]) {
    const h = new THREE.Group();
    h.position.set(side * 0.28, 0, 0.95);
    h.rotation.y = -side * 0.16;
    const red = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.28, 2.25), redGrip);
    red.castShadow = true;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.14, 1.65), blackGrip);
    stripe.position.z = 0.22;
    h.add(red, stripe);
    g.add(h);
  }

  // Center pivot bolt + tension coil spring
  const pivot = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.36, 14), boltMat);
  pivot.position.set(0, 0.02, -0.15);
  g.add(pivot);
  const spring = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.42, 8), boltMat);
  spring.rotation.z = Math.PI / 2;
  spring.position.set(0, 0, 0.42);
  g.add(spring);

  // Heavy forged steel crimping head with 8P8C die cavity & ratchet teeth
  const head = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.34, 1.15), steelMat);
  head.position.set(0, 0, -0.72);
  head.castShadow = true;
  g.add(head);
  const dieSlot = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.36, 0.44), blackGrip);
  dieSlot.position.set(0.04, 0, -0.75);
  g.add(dieSlot);
  return g;
}

export function buildDetailedLanTester() {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.42, metalness: 0.22 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.35 });
  const portMat = new THREE.MeshStandardMaterial({ color: 0x020617, roughness: 0.6 });

  // Master Unit (Left) + Detachable Remote Unit (Right)
  const master = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.52, 2.55), bodyMat);
  master.position.set(-0.34, 0, 0);
  master.castShadow = true;
  const remote = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.5, 2.45), bodyMat);
  remote.position.set(0.64, 0, 0);
  remote.castShadow = true;
  const trim = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.1, 2.6), trimMat);
  trim.position.set(0.08, 0.22, 0);
  g.add(master, remote, trim);

  // LCD Status Header on Master
  const lcd = new THREE.Mesh(
    new THREE.PlaneGeometry(1.02, 0.52),
    new THREE.MeshBasicMaterial({ map: makeLcdTexture(['LAN TESTER', 'T568B 1-8'], '#38bdf8') })
  );
  lcd.rotation.x = -Math.PI / 2;
  lcd.position.set(-0.34, 0.28, -0.92);
  g.add(lcd);

  // Recessed RJ45 Port on top edge + Physical Power Slide Switch on side
  const rjPort = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.28, 0.18), portMat);
  rjPort.position.set(-0.34, 0.04, -1.26);
  const swKnob = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, 0.32), trimMat);
  swKnob.position.set(-0.98, 0.05, 0.25);
  g.add(rjPort, swKnob);

  // 8 Domed Convex LED Lenses (4 on Master + 4 on Remote)
  const leds = [];
  for (let i = 0; i < 8; i++) {
    const lm = new THREE.MeshBasicMaterial({ color: 0x334155 });
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 10), lm);
    led.scale.set(1, 0.65, 1);
    led.position.set(i < 4 ? -0.34 : 0.64, 0.285, -0.35 + (i % 4) * 0.44);
    g.add(led);
    leds.push(lm);
  }
  return { group: g, leds };
}

// ============================================================================
// 2. LEVEL 2: Aerodynamic Wi-Fi 6 Access Point & Ribbed PoE Injector
// ============================================================================
export function buildDetailedAccessPointChassis() {
  const g = new THREE.Group();
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.24, metalness: 0.1 });
  const ventMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.55, metalness: 0.35 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.25, metalness: 0.85 });

  // Aerodynamic domed dish via LatheGeometry
  const pts = [
    new THREE.Vector2(0.0, 0.34),
    new THREE.Vector2(0.75, 0.33),
    new THREE.Vector2(1.22, 0.26),
    new THREE.Vector2(1.48, 0.1),
    new THREE.Vector2(1.52, -0.14),
    new THREE.Vector2(1.36, -0.24),
    new THREE.Vector2(0.0, -0.24),
  ];
  const dome = new THREE.Mesh(new THREE.LatheGeometry(pts, 36), whiteMat);
  dome.castShadow = true;
  dome.receiveShadow = true;
  g.add(dome);

  // Recessed circular side vent ring + metal mounting bracket plate underneath
  const ventBand = new THREE.Mesh(new THREE.CylinderGeometry(1.51, 1.49, 0.12, 32), ventMat);
  ventBand.position.y = -0.06;
  const bracket = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.05, 0.08, 24), metalMat);
  bracket.position.y = -0.26;
  g.add(ventBand, bracket);

  // Frosted diffuser LED ring on top center
  const ledRingMat = new THREE.MeshStandardMaterial({ color: 0xff3b30, emissive: 0xff2b2b, emissiveIntensity: 1.45, roughness: 0.3 });
  const ledRing = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.065, 10, 32), ledRingMat);
  ledRing.rotation.x = Math.PI / 2;
  ledRing.position.y = 0.345;
  g.add(ledRing);

  return { group: g, ledRingMat };
}

export function buildDetailedAntenna() {
  const piv = new THREE.Group();
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.36, metalness: 0.3 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.22, metalness: 0.9 });

  // Knurled brass SMA connector + articulated pivot knuckle
  const sma = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.2, 10), brassMat);
  sma.position.y = 0.05;
  const knuckle = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.22, 12), darkMat);
  knuckle.rotation.z = Math.PI / 2;
  knuckle.position.y = 0.2;
  // Tapered paddle antenna blade
  const rod = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.65, 0.09), darkMat);
  rod.position.y = 1.05;
  rod.castShadow = true;
  const tip = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.08), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
  tip.position.y = 1.9;
  piv.add(sma, knuckle, rod, tip);
  return piv;
}

export function buildDetailedPoeInjector() {
  const g = new THREE.Group();
  const boxMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.44, metalness: 0.3 });
  const portMat = new THREE.MeshStandardMaterial({ color: 0x020617 });
  const topTex = makePanelTexture({ title: 'POE+ 48V INJECTOR', subtitle: 'DATA IN  |  POE OUT', portCount: 2, accent: '#38bdf8', bg: '#0f172a' });

  const body = new THREE.Mesh(
    new THREE.BoxGeometry(1.52, 0.54, 2.25),
    [boxMat, boxMat, new THREE.MeshStandardMaterial({ map: topTex, roughness: 0.38 }), boxMat, boxMat, boxMat]
  );
  body.castShadow = true;
  g.add(body);

  // Side cooling heatsink ribs
  for (let i = 0; i < 6; i++) {
    const finL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.44, 0.14), boxMat);
    finL.position.set(-0.78, 0, -0.82 + i * 0.32);
    const finR = finL.clone();
    finR.position.x = 0.78;
    g.add(finL, finR);
  }
  // Dual recessed RJ45 cavities on front + 3-pin AC power inlet on back
  for (const px of [-0.32, 0.32]) {
    const cav = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.24, 0.14), portMat);
    cav.position.set(px, 0, 1.09);
    g.add(cav);
  }
  const acIn = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.3, 0.14), portMat);
  acIn.position.set(0, 0, -1.09);
  g.add(acIn);
  return g;
}

// ============================================================================
// 3. LEVEL 3: 42U Rack Rails, Rack Ears, Bolts & SFP Uplink Slots
// ============================================================================
export function addRackHardwareDetails(rackGrp) {
  const railMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.85, roughness: 0.28 });
  const boltMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.92, roughness: 0.2 });
  const orgMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.45, roughness: 0.4 });

  // Vertical perforated rack rails on left & right
  for (const rx of [-2.12, 2.12]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.96, 0.22), railMat);
    rail.position.set(rx, 1.5, 0.28);
    rackGrp.add(rail);
    // Corner mounting bolts for Patch Panel & Core Switch
    for (const by of [2.42, 2.02, 1.28, 0.82]) {
      const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.1, 6), boltMat);
      bolt.rotation.x = Math.PI / 2;
      bolt.position.set(rx, by, 0.41);
      rackGrp.add(bolt);
    }
    // Side D-ring cable organizers
    for (const oy of [1.65, 2.25]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.025, 6, 14), orgMat);
      ring.rotation.y = Math.PI / 2;
      ring.position.set(rx + (rx < 0 ? -0.14 : 0.14), oy, 0.44);
      rackGrp.add(ring);
    }
  }
  // Dual 10G SFP+ Uplink cages on right side of Core Switch
  const cageMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.85, roughness: 0.25 });
  for (const sx of [1.74, 1.94]) {
    const cage = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.1), cageMat);
    cage.position.set(sx, 1.0, 0.44);
    rackGrp.add(cage);
  }
}

// ============================================================================
// 4. LEVEL 4: Die-Cast SFP+ Module & Dual LC Ceramic-Ferrule Fiber Patch
// ============================================================================
export function buildDetailedSfpModule() {
  const g = new THREE.Group();
  const steelMat = new THREE.MeshStandardMaterial({ color: 0xdbeafe, roughness: 0.2, metalness: 0.9 });
  const finMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.25, metalness: 0.85 });
  const bailMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.3, metalness: 0.4 });
  const cavMat = new THREE.MeshStandardMaterial({ color: 0x020617 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.26, 1.12), steelMat);
  body.castShadow = true;
  g.add(body);
  // Top heatsink cooling fins
  for (let i = 0; i < 5; i++) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.045, 0.08), finMat);
    fin.position.set(0, 0.15, -0.35 + i * 0.16);
    g.add(fin);
  }
  // Dual recessed LC optical ports in front + blue pull bail latch
  for (const px of [-0.12, 0.12]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.12), cavMat);
    p.position.set(px, 0, 0.52);
    g.add(p);
  }
  const bail = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.035, 8, 16, Math.PI), bailMat);
  bail.rotation.x = Math.PI / 2;
  bail.position.set(0, -0.06, 0.56);
  g.add(bail);
  return g;
}

export function buildDetailedCoiledLcFiber() {
  const g = new THREE.Group();
  const yellowMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.32 });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 });
  const lcMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.32 });

  // Double coiled single-mode yellow fiber loops
  const loop1 = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.055, 8, 28), yellowMat);
  loop1.rotation.x = Math.PI / 2;
  const loop2 = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.05, 8, 28), yellowMat);
  loop2.rotation.x = Math.PI / 2;
  loop2.position.y = 0.07;
  g.add(loop1, loop2);

  // Duplex LC Connector Head + Strain-Relief Boots + Twin White Ceramic Ferrules!
  const lcGrp = new THREE.Group();
  lcGrp.position.set(0.55, 0.08, 0.35);
  lcGrp.rotation.y = 0.45;
  const lcBody = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.42), lcMat);
  const clip = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.05, 0.24), bootMat);
  clip.position.set(0, 0.11, -0.02);
  lcGrp.add(lcBody, clip);
  for (const fx of [-0.08, 0.08]) {
    const ferrule = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.18, 8), bootMat);
    ferrule.rotation.x = Math.PI / 2;
    ferrule.position.set(fx, 0, 0.28);
    const boot = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.22, 8), bootMat);
    boot.rotation.x = -Math.PI / 2;
    boot.position.set(fx, 0, -0.3);
    lcGrp.add(ferrule, boot);
  }
  g.add(lcGrp);
  return g;
}

// ============================================================================
// 5. LEVEL 5: Industrial Fusion Splicer Details (Bumpers, Hinged Hood, Dual X-Y Microscopes, LCD)
// ============================================================================
export function addFusionSplicerDetails(group) {
  const bumperMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.65 });
  const glassMat = new THREE.MeshPhysicalMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.34, roughness: 0.08 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.55, roughness: 0.35 });

  // 4 Rugged Orange Rubber Corner Bumpers
  for (const sx of [-1.88, 1.88]) {
    for (const sz of [-1.36, 1.16]) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.04, 0.32), bumperMat);
      b.position.set(sx, 0.52, sz);
      group.add(b);
    }
  }

  // Open Hinged Wind-Protector Hood (Clear Glass + Frame angled back)
  const hood = new THREE.Group();
  hood.position.set(0, 1.05, -0.78);
  hood.rotation.x = -1.05;
  const hoodGlass = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.1, 1.0), glassMat);
  hoodGlass.position.set(0, 0.05, 0.5);
  const hoodFrame = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.14, 0.14), darkMat);
  hoodFrame.position.set(0, 0.06, 0.98);
  hood.add(hoodGlass, hoodFrame);
  group.add(hood);

  // Dual X-Y Core Alignment Microscope Cameras flanking V-Groove
  for (const mx of [-0.62, 0.62]) {
    const cam = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.42, 12), darkMat);
    cam.position.set(mx, 1.24, -0.2);
    cam.rotation.z = mx < 0 ? -0.28 : 0.28;
    group.add(cam);
  }

  // Flip-Up Alignment LCD Monitor on rear-left of Splicer
  const lcdBezel = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.95, 0.1), darkMat);
  lcdBezel.position.set(-1.12, 1.55, -1.15);
  lcdBezel.rotation.x = -0.2;
  const lcdFace = new THREE.Mesh(
    new THREE.PlaneGeometry(1.38, 0.78),
    new THREE.MeshBasicMaterial({ map: makeLcdTexture(['X/Y CORE CAM', 'LOSS: 0.02dB', 'ARC READY'], '#38bdf8') })
  );
  lcdFace.position.set(-1.12, 1.55, -1.09);
  lcdFace.rotation.x = -0.2;
  group.add(lcdBezel, lcdFace);
}

// ============================================================================
// 6. LEVEL 6: Core Router Heatsink Line Cards, Ejectors & Studio Monitor
// ============================================================================
export function buildDetailedLineCard(isFaulty) {
  const g = new THREE.Group();
  const pcbMat = new THREE.MeshStandardMaterial({
    color: isFaulty ? 0x7f1d1d : 0x065f46,
    emissive: isFaulty ? 0xef4444 : 0x0ea5e9,
    emissiveIntensity: isFaulty ? 0.35 : 0.14,
    roughness: 0.45,
  });
  const plateMat = new THREE.MeshStandardMaterial({ color: isFaulty ? 0x450a0a : 0xcbd5e1, metalness: 0.78, roughness: 0.25 });
  const finMat = new THREE.MeshStandardMaterial({ color: isFaulty ? 0x57534e : 0xd97706, metalness: 0.88, roughness: 0.26 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.94, roughness: 0.2 });

  const pcb = new THREE.Mesh(new THREE.BoxGeometry(2.58, 0.12, 1.24), pcbMat);
  pcb.position.y = -0.14;
  pcb.castShadow = true;
  const face = new THREE.Mesh(new THREE.BoxGeometry(2.64, 0.46, 0.12), plateMat);
  face.position.set(0, 0, 0.58);
  g.add(pcb, face);

  // Finned Copper/Aluminum Heatsink Array on top of PCB
  for (let i = 0; i < 8; i++) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.28, 0.82), finMat);
    fin.position.set(-0.98 + i * 0.28, 0.06, -0.05);
    g.add(fin);
  }
  // Left & Right Mechanical Ejector Levers on Front Faceplate
  for (const sx of [-1.22, 1.22]) {
    const ej = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.32, 0.26), new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.4 }));
    ej.position.set(sx, 0, 0.72);
    g.add(ej);
  }
  // Rear Gold Backplane Connector Pins
  const backplane = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.14, 0.14), goldMat);
  backplane.position.set(0, -0.1, -0.66);
  g.add(backplane);
  return g;
}

// ============================================================================
// 7. BONUS BTS: True Concave Parabolic Dish (LatheGeometry), Tripod Feedhorn & Lattice Mast
// ============================================================================
export function buildDetailedBtsDish() {
  const g = new THREE.Group();
  const dishMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.24, metalness: 0.18, side: THREE.DoubleSide });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.3, metalness: 0.82 });

  // True parabolic concave curve via LatheGeometry!
  const pts = [];
  for (let i = 0; i <= 12; i++) {
    const r = (i / 12) * 1.05;
    const depth = 0.34 * r * r;
    pts.push(new THREE.Vector2(r, depth));
  }
  const dish = new THREE.Mesh(new THREE.LatheGeometry(pts, 28), dishMat);
  dish.rotation.z = -Math.PI / 2;
  dish.castShadow = true;
  g.add(dish);

  // Rear Azimuth-Elevation Mounting Bracket & Locking Bolts
  const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.62, 0.48), steelMat);
  bracket.position.set(-0.2, 0, 0);
  g.add(bracket);

  // Central Feedhorn + 3 Tripod Struts meeting at focal point
  const feedhorn = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.18, 0.36, 12), steelMat);
  feedhorn.rotation.z = Math.PI / 2;
  feedhorn.position.set(0.68, 0, 0);
  g.add(feedhorn);

  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2;
    const p1 = new THREE.Vector3(0.28, Math.cos(a) * 0.92, Math.sin(a) * 0.92);
    const p2 = new THREE.Vector3(0.68, 0, 0);
    const len = p1.distanceTo(p2);
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, len, 6), steelMat);
    strut.position.copy(p1).lerp(p2, 0.5);
    strut.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), p2.clone().sub(p1).normalize());
    g.add(strut);
  }
  return g;
}

export function buildBtsLatticeMast() {
  const g = new THREE.Group();
  const steelMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.35, metalness: 0.8 });
  const r = 0.34;
  // 3 vertical triangular truss legs
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 3.8, 8), steelMat);
    leg.position.set(Math.cos(a) * r, 1.9, Math.sin(a) * r);
    g.add(leg);
  }
  // Horizontal & diagonal cross-braces
  for (let y = 0.5; y <= 3.5; y += 0.75) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.025, 6, 3), steelMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = y;
    g.add(ring);
  }
  return g;
}
