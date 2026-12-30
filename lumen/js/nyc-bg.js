// lumen/js/nyc-bg.js — Custom Cyber Skyline NYC + Fiber Optic Packet Flow 3D Background
// Replaces generic Lumen blob with a lightweight, game-authentic 60 FPS Three.js skyline scene.
import * as THREE from 'three';

const canvas = document.getElementById('gl');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const S = { hero: 0, morphIn: 0, morph: 0, cta: 0 };
let active = true;
let introBoost = 0;

window.LUMEN = {
  S,
  setActive(v) { active = Boolean(v); },
  intro() { introBoost = 1.0; },
};

if (canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setClearColor(0x07080b, 1);

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x07080b, 0.0115);

  const camera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.5, 220);
  camera.position.set(18, 17, 46);

  const world = new THREE.Group();
  world.position.set(8, -6, 0);
  scene.add(world);

  // 1. Subtle Cyber Harbor Grid Floor
  const grid = new THREE.GridHelper(130, 44, 0x0ea5e9, 0x162233);
  grid.position.y = 0;
  grid.material.transparent = true;
  grid.material.opacity = 0.28;
  world.add(grid);

  // 2. Stylized Manhattan & Outer-Borough Skyscrapers (Solid Dark Core + Fiber Cyan Wireframe Edges)
  const bldgGeo = new THREE.BoxGeometry(1, 1, 1);
  const coreMat = new THREE.MeshBasicMaterial({ color: 0x0c111b, transparent: true, opacity: 0.92 });
  const edgeCyanMat = new THREE.LineBasicMaterial({ color: 0x0ea5e9, transparent: true, opacity: 0.34 });
  const edgeGoldMat = new THREE.LineBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.48 });
  const edgesGeo = new THREE.EdgesGeometry(bldgGeo);

  const hubs = [];
  const rng = (seed) => {
    const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
    return x - Math.floor(x);
  };

  for (let i = 0; i < 62; i++) {
    const r1 = rng(i + 1), r2 = rng(i + 101), r3 = rng(i + 201), r4 = rng(i + 301);
    const x = (r1 - 0.5) * 62;
    const z = (r2 - 0.5) * 48;
    const centerBias = Math.exp(-((x * x) / 380 + (z * z) / 280));
    const w = 1.6 + r3 * 2.8;
    const d = 1.6 + r4 * 2.8;
    const h = 3.2 + (r3 * 0.6 + r4 * 0.4) * (10 + centerBias * 20);

    const g = new THREE.Group();
    g.position.set(x, h * 0.5, z);
    const mesh = new THREE.Mesh(bldgGeo, coreMat);
    mesh.scale.set(w, h, d);
    g.add(mesh);

    const isLandmark = h > 19.5 && hubs.length < 7;
    const wire = new THREE.LineSegments(edgesGeo, isLandmark ? edgeGoldMat : edgeCyanMat);
    wire.scale.set(w + 0.03, h + 0.03, d + 0.03);
    g.add(wire);

    // Rooftop antenna beacon on tall landmarks
    if (isLandmark) {
      const tip = new THREE.Mesh(
        new THREE.SphereGeometry(0.24, 8, 8),
        new THREE.MeshBasicMaterial({ color: hubs.length % 2 === 0 ? 0x38bdf8 : 0xfacc15 })
      );
      tip.position.y = h * 0.5 + 0.5;
      g.add(tip);
      hubs.push(new THREE.Vector3(x, h + 0.6, z));
    }
    world.add(g);
  }

  // 3. Distant Bear Mountain BTS 5G Lattice Tower with Pulsing Radio Waves
  const btsPos = new THREE.Vector3(-24, 0, -22);
  const btsGrp = new THREE.Group();
  btsGrp.position.copy(btsPos);
  const btsCone = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.ConeGeometry(2.6, 22, 4, 5)),
    new THREE.LineBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.7 })
  );
  btsCone.position.y = 11;
  btsGrp.add(btsCone);
  const btsBeacon = new THREE.Mesh(
    new THREE.SphereGeometry(0.42, 10, 10),
    new THREE.MeshBasicMaterial({ color: 0xfacc15 })
  );
  btsBeacon.position.y = 22.3;
  btsGrp.add(btsBeacon);
  world.add(btsGrp);
  hubs.push(new THREE.Vector3(btsPos.x, 22.3, btsPos.z));

  const waveRings = [];
  for (let i = 0; i < 3; i++) {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.85, 1.0, 32),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.45, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(btsPos.x, 22.3, btsPos.z);
    world.add(ring);
    waveRings.push({ mesh: ring, phase: i / 3 });
  }

  // 4. Curved Optical Fiber Arcs + Racing Data Packets Between Landmarks
  const arcs = [];
  const packets = [];
  const pktGeo = new THREE.SphereGeometry(0.24, 8, 8);
  const matPktCyan = new THREE.MeshBasicMaterial({ color: 0x7dd3fc });
  const matPktGold = new THREE.MeshBasicMaterial({ color: 0xfacc15 });

  for (let i = 0; i < hubs.length; i++) {
    for (let j = i + 1; j < hubs.length; j++) {
      if ((i + j) % 2 !== 0 && j !== hubs.length - 1) continue;
      const a = hubs[i], b = hubs[j];
      const mid = a.clone().lerp(b, 0.5);
      mid.y += 5 + a.distanceTo(b) * 0.22;
      const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
      const lineGeo = new THREE.BufferGeometry().setFromPoints(curve.getPoints(28));
      const isBts = j === hubs.length - 1;
      const line = new THREE.Line(
        lineGeo,
        new THREE.LineBasicMaterial({ color: isBts ? 0xfacc15 : 0x0ea5e9, transparent: true, opacity: isBts ? 0.5 : 0.32 })
      );
      world.add(line);
      arcs.push(curve);

      const pMesh = new THREE.Mesh(pktGeo, isBts ? matPktGold : matPktCyan);
      world.add(pMesh);
      packets.push({ mesh: pMesh, curve, t: (i * 0.31 + j * 0.17) % 1, speed: 0.16 + ((i + j) % 4) * 0.055 });
    }
  }

  // 5. Subtle Ambient Star / Data Dust Field
  const dustCount = 260;
  const dustPos = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    dustPos[i * 3] = (rng(i + 500) - 0.5) * 110;
    dustPos[i * 3 + 1] = 2 + rng(i + 700) * 44;
    dustPos[i * 3 + 2] = (rng(i + 900) - 0.5) * 90;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dust = new THREE.Points(
    dustGeo,
    new THREE.PointsMaterial({ color: 0x38bdf8, size: 0.34, transparent: true, opacity: 0.55 })
  );
  world.add(dust);

  // Smooth Mouse Parallax
  let mx = 0, my = 0, tx = 0, ty = 0;
  window.addEventListener('pointermove', (ev) => {
    tx = (ev.clientX / window.innerWidth - 0.5) * 2;
    ty = (ev.clientY / window.innerHeight - 0.5) * 2;
  }, { passive: true });

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  document.documentElement.classList.add('gl-ready');
  window.dispatchEvent(new Event('lumen:ready'));

  let prev = performance.now();
  let tAcc = 0;

  function animate(now) {
    requestAnimationFrame(animate);
    const dt = Math.min(0.05, (now - prev) / 1000);
    prev = now;
    if (!active && !reduce) return;

    tAcc += reduce ? 0 : dt;
    introBoost = Math.max(0, introBoost - dt * 1.4);
    mx += (tx - mx) * 0.04;
    my += (ty - my) * 0.04;

    // Gentle orbital skyline rotation + scroll depth
    const scrollShift = (S.hero || 0) * 0.55 + (S.morph || 0) * 0.25 - (S.cta || 0) * 0.3;
    world.rotation.y = Math.sin(tAcc * 0.08) * 0.22 + tAcc * 0.035 + scrollShift;

    camera.position.x = 18 + mx * 6.5;
    camera.position.y = 16.5 - my * 3.5 + (S.hero || 0) * 4.5 + introBoost * 2.5;
    camera.position.z = 44 - (S.hero || 0) * 6;
    camera.lookAt(4, 7.5, -2);

    // Move optical fiber packets along Bezier curves
    for (let i = 0; i < packets.length; i++) {
      const p = packets[i];
      p.t = (p.t + dt * p.speed) % 1;
      p.curve.getPointAt(p.t, p.mesh.position);
    }

    // Pulse Bear Mountain BTS radio wave rings
    for (let i = 0; i < waveRings.length; i++) {
      const w = waveRings[i];
      const cyc = (tAcc * 0.42 + w.phase) % 1;
      const sc = 1 + cyc * 14;
      w.mesh.scale.set(sc, sc, 1);
      w.mesh.material.opacity = (1 - cyc) * 0.42;
    }

    renderer.render(scene, camera);
  }
  requestAnimationFrame(animate);
}
