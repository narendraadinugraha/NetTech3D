// hud/rack3d.js — Interactive 3D Live Network Switch & Fiber Rack Preview for Phase 2 Console
import * as THREE from 'three';

export function mountLiveRack3D(canvas) {
  if (!canvas) return { setOnline() {}, dispose() {} };

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.25;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, 1.45, 0.1, 60);
  camera.position.set(0, 1.15, 4.35);
  camera.lookAt(0, 0.08, 0);

  // Studio Lights
  scene.add(new THREE.AmbientLight(0xcbd5e1, 0.65));
  const key = new THREE.DirectionalLight(0xffffff, 1.6);
  key.position.set(3, 5, 4);
  scene.add(key);
  const cyanRim = new THREE.PointLight(0x38bdf8, 2.5, 14);
  cyanRim.position.set(-3.2, 1.5, 2.5);
  scene.add(cyanRim);

  const rack = new THREE.Group();
  scene.add(rack);

  const chassisMat = new THREE.MeshStandardMaterial({ color: 0x111827, metalness: 0.78, roughness: 0.28 });
  const faceMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.62, roughness: 0.34 });
  const portMat = new THREE.MeshStandardMaterial({ color: 0x05080f, metalness: 0.4, roughness: 0.6 });

  // Lower 1U Core Switch + Upper 1U Router
  const sw = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.48, 1.35), chassisMat);
  sw.position.y = -0.32;
  rack.add(sw);
  const swFace = new THREE.Mesh(new THREE.BoxGeometry(2.68, 0.4, 0.05), faceMat);
  swFace.position.set(0, -0.32, 0.68);
  rack.add(swFace);

  const rtr = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.46, 1.35), chassisMat);
  rtr.position.y = 0.24;
  rack.add(rtr);
  const rtrFace = new THREE.Mesh(new THREE.BoxGeometry(2.68, 0.38, 0.05), faceMat);
  rtrFace.position.set(0, 0.24, 0.68);
  rack.add(rtrFace);

  // Rack Ears (Aluminum)
  const earMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.85, roughness: 0.25 });
  for (const sx of [-1.46, 1.46]) {
    const ear = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.06, 0.06), earMat);
    ear.position.set(sx, -0.04, 0.67);
    rack.add(ear);
  }

  // 12 RJ45 Ports + Live Status LEDs
  const leds = [];
  for (let i = 0; i < 12; i++) {
    const x = -1.06 + i * 0.16;
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.11, 0.06), portMat);
    p.position.set(x, -0.36, 0.7);
    rack.add(p);

    const ledMat = new THREE.MeshBasicMaterial({ color: i % 3 === 0 ? 0xef4444 : 0xfacc15 });
    const led = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.035, 0.05), ledMat);
    led.position.set(x, -0.25, 0.705);
    rack.add(led);
    leds.push({ mesh: led, mat: ledMat, idx: i });
  }

  // Upper Router Status Display Bar
  const rtrLedMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const rtrLed = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.07, 0.06), rtrLedMat);
  rtrLed.position.set(-0.85, 0.24, 0.705);
  rack.add(rtrLed);

  // Curved 3D Optical Fiber Patch Cord connecting Switch SFP -> Router Uplink
  const cordCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(1.06, -0.34, 0.72),
    new THREE.Vector3(1.26, -0.22, 1.04),
    new THREE.Vector3(1.24, 0.16, 1.06),
    new THREE.Vector3(0.98, 0.24, 0.72),
  ]);
  const cordMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0x713f12,
    emissiveIntensity: 0.35,
    roughness: 0.3,
  });
  const cord = new THREE.Mesh(new THREE.TubeGeometry(cordCurve, 24, 0.026, 8, false), cordMat);
  rack.add(cord);

  // Animated 3D Data Packet Orb gliding along the Fiber Patch Cord
  const pktMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const pkt = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 10), pktMat);
  rack.add(pkt);

  let isOnline = false;
  let disposed = false;
  let rafId = 0;
  let yaw = -0.22;
  let dragging = false;
  let lastX = 0;

  const onDown = (ev) => { dragging = true; lastX = ev.clientX; };
  const onMove = (ev) => {
    if (!dragging) return;
    yaw = Math.max(-0.95, Math.min(0.95, yaw + (ev.clientX - lastX) * 0.012));
    lastX = ev.clientX;
  };
  const onUp = () => { dragging = false; };
  canvas.addEventListener('pointerdown', onDown);
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);

  function resize() {
    const w = Math.max(200, canvas.clientWidth || 260);
    const h = Math.max(120, canvas.clientHeight || 150);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  resize();

  const t0 = performance.now();
  function loop(now) {
    if (disposed) return;
    rafId = requestAnimationFrame(loop);
    const t = (now - t0) * 0.001;

    if (!dragging) rack.rotation.y = yaw + Math.sin(t * 0.85) * 0.16;
    else rack.rotation.y = yaw;

    // Live LEDs & Packet Pulse
    for (const l of leds) {
      if (isOnline) {
        const blink = Math.sin(t * 9 + l.idx * 1.4) > -0.35;
        l.mat.color.setHex(blink ? 0x45d483 : 0x166534);
      } else {
        const errBlink = Math.sin(t * 7 + l.idx * 0.9) > 0.1;
        l.mat.color.setHex(l.idx % 3 === 0 ? (errBlink ? 0xef4444 : 0x450a0a) : 0xfacc15);
      }
    }
    rtrLedMat.color.setHex(isOnline ? 0x45d483 : (Math.sin(t * 6) > 0 ? 0xef4444 : 0x7f1d1d));
    cordMat.emissive.setHex(isOnline ? 0x0ea5e9 : 0x713f12);
    cordMat.emissiveIntensity = isOnline ? 0.85 : 0.25;

    const u = (t * (isOnline ? 1.15 : 0.28)) % 1;
    pkt.position.copy(cordCurve.getPointAt(u));
    pktMat.color.setHex(isOnline ? 0x38bdf8 : 0xef4444);

    renderer.render(scene, camera);
  }
  rafId = requestAnimationFrame(loop);

  return {
    setOnline(val) { isOnline = Boolean(val); },
    dispose() {
      disposed = true;
      cancelAnimationFrame(rafId);
      canvas.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      renderer.dispose();
    },
  };
}
