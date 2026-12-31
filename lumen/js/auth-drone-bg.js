// lumen/js/auth-drone-bg.js — Exact 1:1 Live 3D NYC World Drone Flyover (matches game.html start screen!)
import * as THREE from 'three';
import { createWorld } from '../../world.js';

const canvas = document.getElementById('auth-drone-canvas');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
let active = true;

if (canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const getBoxSize = () => ({
    w: Math.max(300, canvas.clientWidth || 540),
    h: Math.max(190, canvas.clientHeight || 250),
  });
  const initSz = getBoxSize();
  renderer.setSize(initSz.w, initSz.h, false);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x88c4f4);
  scene.fog = new THREE.Fog(0xa6d4f7, 175, 560);

  const camera = new THREE.PerspectiveCamera(56, initSz.w / initSz.h, 0.5, 950);

  // Bright Daylight NYC Sky + Sun Lighting matching game.html
  const hemi = new THREE.HemisphereLight(0xdff2ff, 0x4b5563, 1.05);
  hemi.position.set(0, 90, 0);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xfff6e5, 1.65);
  sun.position.set(55, 90, 42);
  scene.add(sun);

  // Build the EXACT same 3D New York City world from game.html!
  const world = createWorld(scene);
  world.setTimeOfDayContinuous(0.0, 0.12);

  const onResize = () => {
    const sz = getBoxSize();
    camera.aspect = sz.w / sz.h;
    camera.updateProjectionMatrix();
    renderer.setSize(sz.w, sz.h, false);
  };
  window.addEventListener('resize', onResize);
  requestAnimationFrame(onResize);
  document.addEventListener('visibilitychange', () => { active = !document.hidden; });

  const dummyPos = new THREE.Vector3(15, 0, 20);
  let lastNow = performance.now();
  const t0 = lastNow;

  function animate(now) {
    requestAnimationFrame(animate);
    if (!active) { lastNow = now; return; }
    const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
    lastNow = now;
    const time = reduce ? 4.5 : (now - t0) * 0.001;

    // Exact same Cinematic NYC Skyline + Central Park + Brooklyn Bridge Flyover Camera as game.html!
    const angle = time * 0.14;
    const camX = Math.cos(angle) * 145 + 15;
    const camZ = Math.sin(angle) * 145 + 20;
    camera.position.set(camX, 58 + Math.sin(time * 0.35) * 12, camZ);
    camera.lookAt(15, 16, 20);

    world.updateTraffic(dt, dummyPos, dummyPos, time, camera);
    world.updateWater(dt);
    world.updateBuildingVisuals(time);

    renderer.render(scene, camera);
  }
  requestAnimationFrame(animate);
}
