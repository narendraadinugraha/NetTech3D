// hud/garage3d.js — Interactive 3D Service Van & Toolkit Garage Turntable for Upgrade Shop
import * as THREE from 'three';

export function createGarage3D({ canvas, sim }) {
  let renderer = null;
  let scene = null;
  let camera = null;
  let active = false;
  let built = false;

  let turntable = null;
  let turboGlow = null;
  let toolkitGroup = null;
  let analyzerGroup = null;
  let highlightRing = null;
  let focusItem = 'turbo_van';
  let yaw = 0.65;
  let dragging = false;
  let lastX = 0;

  function init() {
    if (built || !canvas) return;
    built = true;

    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.25;

    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(38, 1.25, 0.1, 100);
    camera.position.set(0, 3.1, 7.6);
    camera.lookAt(0, 0.9, 0);

    // Dramatic Studio Garage Lighting
    scene.add(new THREE.AmbientLight(0xdbeafe, 0.55));
    const topSpot = new THREE.DirectionalLight(0xffffff, 1.6);
    topSpot.position.set(3, 8, 5);
    scene.add(topSpot);
    const cyanRim = new THREE.PointLight(0x38bdf8, 2.8, 18);
    cyanRim.position.set(-4.5, 2.8, -3.5);
    scene.add(cyanRim);
    const amberRim = new THREE.PointLight(0xfacc15, 2.2, 16);
    amberRim.position.set(4.5, 2.2, 3.2);
    scene.add(amberRim);

    turntable = new THREE.Group();
    scene.add(turntable);

    // Illuminated Studio Pedestal
    const deck = new THREE.Mesh(
      new THREE.CylinderGeometry(3.45, 3.7, 0.28, 48),
      new THREE.MeshStandardMaterial({ color: 0x0b1220, metalness: 0.72, roughness: 0.25 })
    );
    deck.position.y = -0.14;
    turntable.add(deck);

    const rim = new THREE.Mesh(
      new THREE.RingGeometry(3.32, 3.46, 64),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide })
    );
    rim.rotation.x = -Math.PI / 2;
    rim.position.y = 0.015;
    turntable.add(rim);

    // --- 3D NetTraceHero Service Van ---
    const van = new THREE.Group();
    van.position.set(-0.35, 0, 0.15);

    const bodyMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, metalness: 0.28, roughness: 0.35 });
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, metalness: 0.4, roughness: 0.25 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x111827, metalness: 0.5, roughness: 0.4 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.85, roughness: 0.12 });

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.75, 1.25, 3.7), bodyMat);
    chassis.position.set(0, 0.98, 0);
    van.add(chassis);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.24, 3.72), stripeMat);
    stripe.position.set(0, 0.74, 0);
    van.add(stripe);

    const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.56, 0.08), glassMat);
    windshield.position.set(0, 1.22, 1.84);
    windshield.rotation.x = -0.16;
    van.add(windshield);

    // Headlights & Taillights
    const headMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    const tailMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
    for (const sx of [-0.62, 0.62]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.06), headMat);
      hl.position.set(sx, 0.62, 1.86);
      van.add(hl);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.06), tailMat);
      tl.position.set(sx, 0.68, -1.86);
      van.add(tl);
    }

    // Rooftop Amber/Cyan Tactical Lightbar + Satellite Dish
    const barAmber = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.14, 0.22), new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
    barAmber.position.set(-0.28, 1.68, 0.75);
    van.add(barAmber);
    const barCyan = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.14, 0.22), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
    barCyan.position.set(0.28, 1.68, 0.75);
    van.add(barCyan);

    const dishMast = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.45, 8), darkMat);
    dishMast.position.set(0.38, 1.8, -0.95);
    van.add(dishMast);
    const dish = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.08, 0.14, 16),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.5, roughness: 0.3 })
    );
    dish.position.set(0.38, 2.02, -0.95);
    dish.rotation.x = 0.45;
    van.add(dish);

    // 4 Alloy Wheels
    const wheelGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.24, 18);
    const rimGeo = new THREE.CylinderGeometry(0.2, 0.2, 0.26, 12);
    const wheelCoords = [[-0.86, 0.36, 1.15], [0.86, 0.36, 1.15], [-0.86, 0.36, -1.15], [0.86, 0.36, -1.15]];
    for (const [wx, wy, wz] of wheelCoords) {
      const w = new THREE.Mesh(wheelGeo, darkMat);
      w.rotation.z = Math.PI / 2;
      w.position.set(wx, wy, wz);
      van.add(w);
      const r = new THREE.Mesh(rimGeo, stripeMat);
      r.rotation.z = Math.PI / 2;
      r.position.set(wx, wy, wz);
      van.add(r);
    }

    // Turbo Underglow & Twin Exhaust Boosters (Active when turbo_van previewed or owned)
    turboGlow = new THREE.Group();
    const under = new THREE.Mesh(
      new THREE.PlaneGeometry(1.9, 3.8),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.45, side: THREE.DoubleSide })
    );
    under.rotation.x = -Math.PI / 2;
    under.position.y = 0.04;
    turboGlow.add(under);
    for (const ex of [-0.45, 0.45]) {
      const flame = new THREE.Mesh(
        new THREE.ConeGeometry(0.14, 0.65, 10),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.85 })
      );
      flame.rotation.x = -Math.PI / 2;
      flame.position.set(ex, 0.38, -2.18);
      turboGlow.add(flame);
    }
    van.add(turboGlow);
    turntable.add(van);

    // --- 3D Precision Field Toolkit (Right Front Pedestal) ---
    toolkitGroup = new THREE.Group();
    toolkitGroup.position.set(1.85, 0.55, 0.85);
    const caseMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.92, 0.62, 0.42),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.35, roughness: 0.35 })
    );
    toolkitGroup.add(caseMesh);
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.04, 8, 16, Math.PI), darkMat);
    handle.position.y = 0.32;
    toolkitGroup.add(handle);
    const latch = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.45), darkMat);
    latch.position.y = 0.06;
    toolkitGroup.add(latch);
    turntable.add(toolkitGroup);

    // --- 3D Optical LAN & Signal Analyzer (Right Rear Pedestal) ---
    analyzerGroup = new THREE.Group();
    analyzerGroup.position.set(1.85, 0.62, -0.95);
    const bodyA = new THREE.Mesh(
      new THREE.BoxGeometry(0.68, 0.96, 0.24),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.5, roughness: 0.35 })
    );
    analyzerGroup.add(bodyA);
    const screenA = new THREE.Mesh(
      new THREE.PlaneGeometry(0.52, 0.46),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
    );
    screenA.position.set(0, 0.14, 0.126);
    analyzerGroup.add(screenA);
    const antA = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.48, 8), stripeMat);
    antA.position.set(0.22, 0.68, 0);
    analyzerGroup.add(antA);
    turntable.add(analyzerGroup);

    // Dynamic spotlight ring under selected item
    highlightRing = new THREE.Mesh(
      new THREE.RingGeometry(0.65, 0.82, 32),
      new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.85, side: THREE.DoubleSide })
    );
    highlightRing.rotation.x = -Math.PI / 2;
    highlightRing.position.y = 0.03;
    turntable.add(highlightRing);

    canvas.addEventListener('pointerdown', (ev) => {
      dragging = true;
      lastX = ev.clientX;
    });
    window.addEventListener('pointermove', (ev) => {
      if (!active || !dragging) return;
      yaw += (ev.clientX - lastX) * 0.01;
      lastX = ev.clientX;
    });
    window.addEventListener('pointerup', () => { dragging = false; });
  }

  function resize() {
    if (!renderer || !camera || !canvas) return;
    const w = Math.max(260, canvas.clientWidth || 400);
    const h = Math.max(220, canvas.clientHeight || 320);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  function setOpen(isOpen) {
    active = isOpen;
    if (isOpen) {
      init();
      requestAnimationFrame(resize);
    }
  }

  function setFocusItem(id) {
    focusItem = id || 'turbo_van';
  }

  function tick(dt, time) {
    if (!active || !renderer || !scene || !camera) return;
    if (!dragging) yaw += dt * 0.42;
    turntable.rotation.y = yaw;

    // Bobbing preview for portable gear
    toolkitGroup.position.y = 0.55 + Math.sin(time * 2.8) * 0.08;
    toolkitGroup.rotation.y = time * 0.9;
    analyzerGroup.position.y = 0.62 + Math.cos(time * 2.5) * 0.08;
    analyzerGroup.rotation.y = -time * 0.8;

    const showTurbo = focusItem === 'turbo_van' || Boolean(sim?.upgrades?.turbo_van);
    turboGlow.visible = showTurbo;
    if (showTurbo) {
      turboGlow.children[1].scale.y = 0.85 + Math.sin(time * 22) * 0.25;
      turboGlow.children[2].scale.y = 0.85 + Math.cos(time * 22) * 0.25;
    }

    if (focusItem === 'fast_tools') {
      highlightRing.position.set(1.85, 0.03, 0.85);
      highlightRing.scale.setScalar(1.0 + Math.sin(time * 5) * 0.08);
    } else if (focusItem === 'lan_analyzer') {
      highlightRing.position.set(1.85, 0.03, -0.95);
      highlightRing.scale.setScalar(1.0 + Math.sin(time * 5) * 0.08);
    } else {
      highlightRing.position.set(-0.35, 0.03, 0.15);
      highlightRing.scale.setScalar(2.6 + Math.sin(time * 4) * 0.06);
    }

    renderer.render(scene, camera);
  }

  window.addEventListener('resize', () => { if (active) resize(); });

  return { setOpen, setFocusItem, tick, isActive: () => active };
}
