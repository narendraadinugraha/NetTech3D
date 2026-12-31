// lumen/js/auth-drone-bg.js — Live 3D NYC Drone Flyover Mini-Viewport for Login Showcase Box
import * as THREE from 'three';

const canvas = document.getElementById('auth-drone-canvas');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
let active = true;

if (canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  const getBoxSize = () => ({
    w: Math.max(300, canvas.clientWidth || 520),
    h: Math.max(180, canvas.clientHeight || 250),
  });
  const initSz = getBoxSize();
  renderer.setSize(initSz.w, initSz.h, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x070d19);
  scene.fog = new THREE.FogExp2(0x091324, 0.0068);

  const camera = new THREE.PerspectiveCamera(48, initSz.w / initSz.h, 0.5, 420);

  // Twilight NYC Atmospheric Lighting
  scene.add(new THREE.HemisphereLight(0x7dd3fc, 0x1e293b, 0.85));
  const sun = new THREE.DirectionalLight(0xfde68a, 1.45);
  sun.position.set(65, 95, -55);
  scene.add(sun);
  const cyanFill = new THREE.DirectionalLight(0x38bdf8, 0.9);
  cyanFill.position.set(-70, 45, 60);
  scene.add(cyanFill);

  // Procedural Lit Skyscraper Window Texture
  function makeWindowTex(hue) {
    const c = document.createElement('canvas');
    c.width = 128; c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#0d1526';
    ctx.fillRect(0, 0, 128, 256);
    for (let y = 10; y < 246; y += 18) {
      for (let x = 10; x < 118; x += 22) {
        const lit = Math.sin(x * 12.7 + y * 4.3 + hue) > -0.15;
        ctx.fillStyle = lit ? (Math.sin(x + y) > 0.3 ? '#fde68a' : '#7dd3fc') : '#152238';
        ctx.fillRect(x, y, 13, 10);
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  // Harbor Water Plane
  const water = new THREE.Mesh(
    new THREE.PlaneGeometry(520, 520),
    new THREE.MeshStandardMaterial({ color: 0x061529, metalness: 0.72, roughness: 0.22 })
  );
  water.rotation.x = -Math.PI / 2;
  water.position.y = -0.35;
  scene.add(water);

  // Manhattan Island + Road Grid
  const island = new THREE.Mesh(
    new THREE.BoxGeometry(118, 1.2, 168),
    new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.85 })
  );
  island.position.y = -0.4;
  scene.add(island);

  // Glowing Avenues & Streets
  const roadMat = new THREE.MeshBasicMaterial({ color: 0x1e293b });
  const lineMat = new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.55 });
  for (const ax of [-36, -12, 12, 36]) {
    const r = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 164), roadMat);
    r.rotation.x = -Math.PI / 2; r.position.set(ax, 0.22, 0);
    scene.add(r);
    const l = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 162), lineMat);
    l.rotation.x = -Math.PI / 2; l.position.set(ax, 0.24, 0);
    scene.add(l);
  }
  for (const sz of [-56, -28, 0, 28, 56]) {
    const r = new THREE.Mesh(new THREE.PlaneGeometry(114, 5.2), roadMat);
    r.rotation.x = -Math.PI / 2; r.position.set(0, 0.22, sz);
    scene.add(r);
  }

  // Central Park Emerald Oasis
  const park = new THREE.Mesh(
    new THREE.BoxGeometry(20, 0.3, 48),
    new THREE.MeshStandardMaterial({ color: 0x14532d, roughness: 0.9 })
  );
  park.position.set(0, 0.25, -14);
  scene.add(park);

  // Brooklyn-Style Suspension Bridge to the East
  const bridgeDeck = new THREE.Mesh(new THREE.BoxGeometry(82, 0.9, 6.2), new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 }));
  bridgeDeck.position.set(96, 2.2, 28);
  scene.add(bridgeDeck);
  const towerMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.5, metalness: 0.3 });
  for (const bx of [76, 114]) {
    const p1 = new THREE.Mesh(new THREE.BoxGeometry(1.4, 18, 1.4), towerMat);
    p1.position.set(bx, 9, 25.4);
    const p2 = p1.clone(); p2.position.z = 30.6;
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.6, 6.6), towerMat);
    topBar.position.set(bx, 17, 28);
    scene.add(p1, p2, topBar);
  }

  // 85 Stylized Lit Manhattan Skyscrapers + Rooftop Beacons
  const winMats = [
    new THREE.MeshStandardMaterial({ map: makeWindowTex(1), emissive: 0x1e3a5f, emissiveIntensity: 0.35, roughness: 0.45, metalness: 0.25 }),
    new THREE.MeshStandardMaterial({ map: makeWindowTex(4), emissive: 0x3b2f14, emissiveIntensity: 0.3, roughness: 0.42, metalness: 0.3 }),
  ];
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.7 });
  const beaconMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const hubs = [];
  const rng = (s) => { const x = Math.sin(s * 12.9898 + 78.233) * 43758.5453; return x - Math.floor(x); };

  for (let i = 0; i < 86; i++) {
    const r1 = rng(i + 3), r2 = rng(i + 97), r3 = rng(i + 211), r4 = rng(i + 331);
    const x = (r1 - 0.5) * 102;
    const z = (r2 - 0.5) * 148;
    // Keep Central Park & main avenues clear
    if (Math.abs(x) < 12 && z > -42 && z < 14) continue;
    if ([-36, -12, 12, 36].some((a) => Math.abs(x - a) < 5.5)) continue;
    if ([-56, -28, 0, 28, 56].some((s) => Math.abs(z - s) < 5.2)) continue;

    const w = 5.5 + r3 * 6.5;
    const d = 5.5 + r4 * 6.5;
    const midBoost = Math.exp(-((x * x) / 1400 + (z * z) / 2600));
    const h = 8 + (r3 * 0.5 + r4 * 0.5) * (16 + midBoost * 32);

    const bMat = winMats[i % 2];
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [bMat, bMat, roofMat, roofMat, bMat, bMat]);
    b.position.set(x, h * 0.5 + 0.2, z);
    scene.add(b);

    if (h > 30 && hubs.length < 7) {
      const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.16, 6.5, 6), towerMat);
      spire.position.set(x, h + 3.4, z);
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.45, 10, 10), beaconMat);
      orb.position.set(x, h + 6.7, z);
      scene.add(spire, orb);
      hubs.push(new THREE.Vector3(x, h + 6.7, z));
    }
  }

  // Glowing Fiber Microwave Arcs + Travelling Data Packets between Rooftop Hubs
  const packets = [];
  for (let i = 0; i < hubs.length; i++) {
    const a = hubs[i];
    const b = hubs[(i + 1) % hubs.length];
    const mid = a.clone().lerp(b, 0.5);
    mid.y += 12;
    const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
    const line = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(curve.getPoints(28)),
      new THREE.LineBasicMaterial({ color: i % 2 === 0 ? 0x38bdf8 : 0xfacc15, transparent: true, opacity: 0.45 })
    );
    scene.add(line);
    const orb = new THREE.Mesh(
      new THREE.SphereGeometry(0.42, 8, 8),
      new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0x7dd3fc : 0xfef08a })
    );
    scene.add(orb);
    packets.push({ curve, orb, phase: i * 0.22, speed: 0.18 + (i % 3) * 0.04 });
  }

  // Moving Tiny Cars along Avenues (Headlights & Taillights for Alive City Feel!)
  const cars = [];
  const headMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  const tailMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  for (let i = 0; i < 28; i++) {
    const axisZ = i % 2 === 0;
    const dir = i % 4 < 2 ? 1 : -1;
    const lane = axisZ ? [-36, -12, 12, 36][i % 4] + dir * 1.3 : [-56, -28, 0, 28, 56][i % 5] + dir * 1.2;
    const cMesh = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.65, 2.2), dir > 0 ? headMat : tailMat);
    if (!axisZ) cMesh.rotation.y = Math.PI / 2;
    scene.add(cMesh);
    cars.push({ mesh: cMesh, axisZ, dir, lane, pos: (rng(i + 500) - 0.5) * 140, spd: 12 + (i % 5) * 2.4 });
  }

  const onResize = () => {
    const sz = getBoxSize();
    camera.aspect = sz.w / sz.h;
    camera.updateProjectionMatrix();
    renderer.setSize(sz.w, sz.h, false);
  };
  window.addEventListener('resize', onResize);
  requestAnimationFrame(onResize);

  document.addEventListener('visibilitychange', () => { active = !document.hidden; });

  const t0 = performance.now();
  function animate(now) {
    requestAnimationFrame(animate);
    if (!active) return;
    const t = reduce ? 12 : (now - t0) * 0.001;

    // Smooth Cinematic Drone Flyover Orbiting Manhattan Skyline & Bridge!
    const angle = t * 0.11 + 0.55;
    const radius = 92 + Math.sin(t * 0.18) * 14;
    const camY = 38 + Math.sin(t * 0.28) * 9;
    camera.position.set(Math.cos(angle) * radius, camY, Math.sin(angle) * radius);
    camera.lookAt(8, 12, -4);

    for (const p of packets) {
      const u = (t * p.speed + p.phase) % 1;
      p.orb.position.copy(p.curve.getPointAt(u));
    }
    for (const c of cars) {
      c.pos += c.dir * c.spd * 0.016;
      if (c.pos > 76) c.pos = -76;
      if (c.pos < -76) c.pos = 76;
      if (c.axisZ) c.mesh.position.set(c.lane, 0.55, c.pos);
      else c.mesh.position.set(c.pos, 0.55, c.lane);
    }

    renderer.render(scene, camera);
  }
  requestAnimationFrame(animate);
}
