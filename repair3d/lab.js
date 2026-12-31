// repair3d/lab.js — Full-Screen 3D Hands-On Repair Simulator (Lv1–Lv6 + Mountain BTS Pointing)
import * as THREE from 'three';
import { CASE_DATA, T568B_ORDER } from '../sim.js';
import { isConfigLabOpen } from '../config-lab.js';
import { openNetTraceOS, isNetTraceOSOpen } from './nettrace-os.js';
import { buildWorkbenchEnvironment, makePanelTexture, makeLcdTexture, createWorkbenchParticles } from './workbench-fx.js';

export function createRepair3DLab({ sim, fx, player, isAnyModalOpen }) {
// ============================================================================
// FULL-SCREEN 3D HANDS-ON REPAIR SIMULATOR (Level 1: 5-Step 3D Crimping!)
// ============================================================================
const r3dOverlay = document.getElementById('repair3d-overlay');
const r3dCanvas = document.getElementById('repair3d-canvas');
const r3dStepsEl = document.getElementById('r3d-steps');
const r3dPromptEl = document.getElementById('r3d-prompt');
const r3dHintEl = document.getElementById('r3d-hint');
const r3dNextBtn = document.getElementById('r3d-next-btn');
const r3dRetryBtn = document.getElementById('r3d-retry-btn');
const r3dHintBtn = document.getElementById('r3d-hint-btn');
const r3dCloseBtn = document.getElementById('r3d-close');

let r3dActive = false;
let r3dBuilding = null;
let r3dRenderer = null;
let r3dScene = null;
let r3dCamera = null;
let r3dGroup = null;
let r3dStep = 1; // 1: Strip -> 2: Arrange -> 3: Insert RJ45 -> 4: Crimp -> 5: Test
let r3dOrder = [];
let r3dSelWire = null;
let r3dWrongCount = 0;
let r3dClickables = [];
let r3dHoverObj = null;
let r3dYaw = 0.0;
let r3dPitch = 0.62;
let r3dDragging = false;
let r3dLastX = 0, r3dLastY = 0;
let r3dWireMeshes = [];
let r3dMode = 'crimp'; // 'crimp' | 'ap_poe' | 'rack_patch'
let r3dRefCard = null;
let r3dCamFocus = new THREE.Vector3(0, 0.2, -0.3);
let r3dCamTargetFocus = new THREE.Vector3(0, 0.2, -0.3);
let r3dCamDist = 7.4;
let r3dCamTargetDist = 7.4;
let r3dJacketCutMesh = null;
let r3dStripperGrp = null;
let r3dRj45Grp = null;
let r3dCrimpGrp = null;
let r3dTesterLeds = [];
let r3dAnimState = { stripT: 0, rj45T: 0, crimpT: 0, testing: false, testIdx: -1, testTimer: 0 };
// Level 2..6 + Mountain BTS 3D state
let r3dApState = null;
let r3dRackState = null;
let r3dSfpState = null;
let r3dSpliceState = null;
let r3dLineCardState = null;
let r3dBtsState = null;
let r3dConsoleState = null;
let r3dParticles = null;
let r3dShakeTimer = 0;
let r3dShakeAmp = 0;
const r3dRaycaster = new THREE.Raycaster();
const r3dMouse = new THREE.Vector2();

function triggerShake(amp = 0.08, dur = 0.16) {
  r3dShakeAmp = Math.max(r3dShakeAmp, amp);
  r3dShakeTimer = Math.max(r3dShakeTimer, dur);
}

function setHoverHighlight(nextObj) {
  if (r3dHoverObj === nextObj) return;
  if (r3dHoverObj) {
    r3dHoverObj.scale.copy(r3dHoverObj.userData.__baseScale || new THREE.Vector3(1, 1, 1));
    r3dHoverObj.traverse((ch) => {
      if (ch.isMesh && ch.material && ch.material.emissive && ch.userData.__prevEmissive !== undefined) {
        ch.material.emissiveIntensity = ch.userData.__prevEmissive;
      }
    });
  }
  r3dHoverObj = nextObj;
  if (r3dHoverObj) {
    if (!r3dHoverObj.userData.__baseScale) r3dHoverObj.userData.__baseScale = r3dHoverObj.scale.clone();
    r3dHoverObj.scale.copy(r3dHoverObj.userData.__baseScale).multiplyScalar(1.045);
    r3dHoverObj.traverse((ch) => {
      if (ch.isMesh && ch.material && ch.material.emissive) {
        if (ch.userData.__prevEmissive === undefined) ch.userData.__prevEmissive = ch.material.emissiveIntensity || 0;
        ch.material.emissiveIntensity = Math.max(ch.userData.__prevEmissive + 0.45, 0.55);
      }
    });
  }
}

function makeStripedWireTex(hexColor, isStriped) {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = hexColor;
  ctx.fillRect(0, 0, 64, 64);
  if (isStriped) {
    ctx.fillStyle = '#ffffff';
    for (let i = -64; i < 128; i += 16) {
      ctx.beginPath();
      ctx.moveTo(i, 0); ctx.lineTo(i + 8, 0); ctx.lineTo(i + 40, 64); ctx.lineTo(i + 32, 64);
      ctx.fill();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1, 3);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeEsdMatTex() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0d1b2a';
  ctx.fillRect(0, 0, 512, 512);
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 512; i += 32) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 512); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(512, i); ctx.stroke();
  }
  ctx.fillStyle = 'rgba(148, 163, 184, 0.45)';
  ctx.font = 'bold 18px monospace';
  ctx.fillText('ESD TECHNICIAN WORKBENCH // CAT6 T568B', 32, 480);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function ensureFull3DRenderer() {
  if (r3dRenderer || !r3dCanvas) return;
  r3dRenderer = new THREE.WebGLRenderer({ canvas: r3dCanvas, antialias: true });
  r3dRenderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  r3dRenderer.setSize(window.innerWidth, window.innerHeight);
  r3dRenderer.shadowMap.enabled = true;
  r3dRenderer.shadowMap.type = THREE.PCFSoftShadowMap;
  r3dRenderer.toneMapping = THREE.ACESFilmicToneMapping;
  r3dRenderer.toneMappingExposure = 1.28;

  r3dScene = new THREE.Scene();
  r3dScene.background = new THREE.Color(0x111827);
  r3dCamera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 60);

  // Procedural Studio Softbox IBL Environment Map (eliminates pitch-black metallic PBR objects!)
  const pmrem = new THREE.PMREMGenerator(r3dRenderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x1e293b);
  const addSoftbox = (w, h, x, y, z, rx, ry, col) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide })
    );
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, 0);
    envScene.add(m);
  };
  addSoftbox(14, 14, 0, 8, 0, Math.PI / 2, 0, 0xffffff);       // Bright overhead studio softbox
  addSoftbox(10, 6, 0, 3, 8, 0, Math.PI, 0xe0f2fe);            // Front fill panel (illuminates rack/switch fronts)
  addSoftbox(10, 6, -8, 3.5, 0, 0, Math.PI / 2, 0xbae6fd);     // Cool left reflector
  addSoftbox(10, 6, 8, 3.5, 0, 0, -Math.PI / 2, 0xfef3c7);     // Warm right reflector
  r3dScene.environment = pmrem.fromScene(envScene, 0.04).texture;
  pmrem.dispose();

  // Balanced 4-Point Technician Studio Lighting (Overhead Key + Front Fill + Cool/Warm Rims)
  r3dScene.add(new THREE.HemisphereLight(0xf1f5f9, 0x334155, 1.15));
  const deskLamp = new THREE.DirectionalLight(0xfff8eb, 2.1);
  deskLamp.position.set(3.2, 8.2, 4.2);
  deskLamp.castShadow = true;
  deskLamp.shadow.mapSize.set(1024, 1024);
  r3dScene.add(deskLamp);
  const frontFill = new THREE.DirectionalLight(0xe0f2fe, 1.25);
  frontFill.position.set(-1.5, 4.2, 7.5);
  r3dScene.add(frontFill);
  const rimCool = new THREE.PointLight(0x38bdf8, 8, 18);
  rimCool.position.set(-4.8, 3.2, -2.8);
  const rimWarm = new THREE.PointLight(0xf59e0b, 6, 16);
  rimWarm.position.set(4.8, 2.8, 2.2);
  r3dScene.add(rimCool, rimWarm);

  const esdMat = new THREE.Mesh(
    new THREE.PlaneGeometry(18, 12),
    new THREE.MeshStandardMaterial({ map: makeEsdMatTex(), roughness: 0.72, metalness: 0.08 })
  );
  esdMat.rotation.x = -Math.PI / 2;
  esdMat.receiveShadow = true;
  r3dScene.add(esdMat);

  // 3D Printed T568B Pocket Reference Card sitting neatly on bottom-right of ESD desk
  const refC = document.createElement('canvas');
  refC.width = 256; refC.height = 160;
  const rCtx = refC.getContext('2d');
  rCtx.fillStyle = '#0f172a'; rCtx.fillRect(0, 0, 256, 160);
  rCtx.strokeStyle = '#38bdf8'; rCtx.lineWidth = 4; rCtx.strokeRect(4, 4, 248, 152);
  rCtx.fillStyle = '#38bdf8'; rCtx.font = 'bold 16px monospace'; rCtx.fillText('T568B COLOR GUIDE', 36, 26);
  const labels = ['1:W-O', '2:ORG', '3:W-G', '4:BLU', '5:W-B', '6:GRN', '7:W-Br', '8:BRN'];
  const cols = ['#fdba74', '#f97316', '#86efac', '#2563eb', '#93c5fd', '#16a34a', '#d6b49c', '#78350f'];
  labels.forEach((lb, i) => {
    const col = i < 4 ? 16 : 136;
    const row = 50 + (i % 4) * 26;
    rCtx.fillStyle = cols[i]; rCtx.fillRect(col, row - 12, 16, 14);
    rCtx.fillStyle = '#f8fafc'; rCtx.font = 'bold 13px monospace'; rCtx.fillText(lb, col + 22, row);
  });
  const refTex = new THREE.CanvasTexture(refC);
  refTex.colorSpace = THREE.SRGBColorSpace;
  const refCard = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.04, 1.5), new THREE.MeshStandardMaterial({ map: refTex, roughness: 0.4 }));
  refCard.position.set(3.4, 0.025, 2.55);
  refCard.rotation.y = -0.18;
  r3dRefCard = refCard;
  r3dScene.add(refCard);

  r3dGroup = new THREE.Group();
  r3dScene.add(r3dGroup);
  buildWorkbenchEnvironment(r3dScene);
  r3dParticles = createWorkbenchParticles(r3dScene);

  window.addEventListener('resize', () => {
    if (!r3dRenderer || !r3dCamera) return;
    r3dCamera.aspect = window.innerWidth / window.innerHeight;
    r3dCamera.updateProjectionMatrix();
    r3dRenderer.setSize(window.innerWidth, window.innerHeight);
  });

  r3dCanvas.addEventListener('contextmenu', (e) => e.preventDefault());
  r3dCanvas.addEventListener('pointerdown', (ev) => {
    if (!r3dActive) return;
    if (ev.button === 2) {
      r3dDragging = true; r3dLastX = ev.clientX; r3dLastY = ev.clientY;
      return;
    }
    const rect = r3dCanvas.getBoundingClientRect();
    r3dMouse.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
    r3dMouse.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
    r3dRaycaster.setFromCamera(r3dMouse, r3dCamera);
    const hits = r3dRaycaster.intersectObjects(r3dClickables, true);
    if (hits.length > 0) {
      let o = hits[0].object;
      while (o && !o.userData.onClick && o.parent) o = o.parent;
      if (o && o.userData.onClick) { o.userData.onClick(); return; }
    }
    // Mobile touch fallback: 1-finger drag on empty workbench space rotates the 3D camera!
    if (ev.pointerType === 'touch') {
      r3dDragging = true; r3dLastX = ev.clientX; r3dLastY = ev.clientY;
    }
  });
  window.addEventListener('pointermove', (ev) => {
    if (!r3dActive) return;
    if (r3dDragging) {
      r3dYaw = Math.max(-0.75, Math.min(0.75, r3dYaw - (ev.clientX - r3dLastX) * 0.005));
      r3dPitch = Math.max(0.32, Math.min(1.15, r3dPitch + (ev.clientY - r3dLastY) * 0.005));
      r3dLastX = ev.clientX; r3dLastY = ev.clientY;
      return;
    }
    const rect = r3dCanvas.getBoundingClientRect();
    r3dMouse.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
    r3dMouse.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
    r3dRaycaster.setFromCamera(r3dMouse, r3dCamera);
    const hits = r3dRaycaster.intersectObjects(r3dClickables, true);
    r3dCanvas.style.cursor = hits.length > 0 ? 'pointer' : 'grab';
    if (hits.length > 0) {
      let o = hits[0].object;
      while (o && !o.userData.onClick && o.parent) o = o.parent;
      setHoverHighlight(o && o.userData.onClick ? o : null);
    } else {
      setHoverHighlight(null);
    }
  });
  window.addEventListener('pointerup', () => { r3dDragging = false; });
}

function setR3dStepPills(labels) {
  r3dStepsEl.innerHTML = labels
    .map((lb, idx) => `<span class="r3d-step${idx === 0 ? ' active' : ''}" data-step="${idx + 1}">${lb}</span>`)
    .join('');
}

function setR3dStepUI(step, msg) {
  r3dStep = step;
  r3dPromptEl.textContent = msg;
  r3dStepsEl.querySelectorAll('.r3d-step').forEach((el) => {
    const s = Number(el.dataset.step);
    el.classList.toggle('active', s === step);
    el.classList.toggle('done', s < step);
  });
  r3dNextBtn.style.display = (r3dMode === 'crimp' && step === 2) ? 'inline-block' : 'none';
  r3dRetryBtn.style.display = 'none';

  // Smart Close-Up Camera automatically frames the active 3D hardware step!
  if (r3dMode === 'crimp') {
    if (step === 1) { r3dCamTargetFocus.set(0, 0.25, 0.2); r3dCamTargetDist = 7.4; }
    else if (step === 2) { r3dCamTargetFocus.set(0, 0.25, -0.55); r3dCamTargetDist = 5.4; }
    else if (step === 3 || step === 4) { r3dCamTargetFocus.set(0.4, 0.3, -1.0); r3dCamTargetDist = 6.2; }
    else if (step === 5) { r3dCamTargetFocus.set(-2.1, 0.35, -1.1); r3dCamTargetDist = 5.4; }
  } else if (r3dMode === 'ap_poe') {
    if (step === 1 || step === 4) { r3dCamTargetFocus.set(-1.1, 0.45, 0.2); r3dCamTargetDist = 6.8; }
    else if (step === 2) { r3dCamTargetFocus.set(0.1, 0.45, 0.55); r3dCamTargetDist = 4.9; }
    else if (step === 3) { r3dCamTargetFocus.set(0.1, 0.9, -0.3); r3dCamTargetDist = 5.8; }
  } else if (r3dMode === 'rack_patch') {
    if (step === 1) { r3dCamTargetFocus.set(-0.2, 1.25, 0.4); r3dCamTargetDist = 6.4; }
    else if (step === 2 || step === 3) { r3dCamTargetFocus.set(0.3, 1.55, 0.3); r3dCamTargetDist = 5.6; }
    else if (step === 4) { r3dCamTargetFocus.set(1.8, 1.1, 0.3); r3dCamTargetDist = 6.2; }
  } else if (r3dMode === 'sfp_fiber') {
    if (step === 1 || step === 2) { r3dCamTargetFocus.set(-0.4, 0.5, 0.1); r3dCamTargetDist = 6.0; }
    else if (step === 3) { r3dCamTargetFocus.set(-0.2, 0.45, 0.4); r3dCamTargetDist = 6.4; }
    else if (step === 4) { r3dCamTargetFocus.set(1.8, 0.65, 0.2); r3dCamTargetDist = 5.6; }
  } else if (r3dMode === 'fusion_splice') {
    if (step === 1) { r3dCamTargetFocus.set(0, 0.45, 0.2); r3dCamTargetDist = 6.6; }
    else if (step === 2 || step === 3) { r3dCamTargetFocus.set(0, 0.65, 0.05); r3dCamTargetDist = 5.2; }
    else if (step === 4) { r3dCamTargetFocus.set(0.5, 0.6, 0.1); r3dCamTargetDist = 5.8; }
  } else if (r3dMode === 'line_card') {
    if (step === 1) { r3dCamTargetFocus.set(-1.3, 1.25, 0.35); r3dCamTargetDist = 5.8; }
    else if (step === 2 || step === 3) { r3dCamTargetFocus.set(0.1, 1.0, 0.45); r3dCamTargetDist = 6.5; }
    else if (step === 4) { r3dCamTargetFocus.set(1.6, 1.1, 0.3); r3dCamTargetDist = 6.0; }
  } else if (r3dMode === 'bts_pointing') {
    r3dCamTargetFocus.set(0.2, 1.65, 0.0); r3dCamTargetDist = 7.2;
  }
}

function rebuildR3dWires() {
  r3dWireMeshes.forEach((m) => r3dGroup.remove(m));
  r3dWireMeshes = [];
  r3dClickables = r3dClickables.filter((o) => o.userData.kind !== 'r3dwire');

  const copperMat = new THREE.MeshStandardMaterial({ color: 0xe68a3c, roughness: 0.22, metalness: 0.92 });
  const tipGeo = new THREE.CylinderGeometry(0.055, 0.065, 0.28, 8);
  tipGeo.rotateX(Math.PI / 2);

  r3dOrder.forEach((wireIdx, slotIdx) => {
    const spec = T568B_ORDER[wireIdx];
    const tex = makeStripedWireTex(spec.color, Boolean(spec.stripe));
    const isSel = r3dSelWire === slotIdx;
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      emissive: isSel ? new THREE.Color(0xfacc15) : new THREE.Color(0x000000),
      emissiveIntensity: isSel ? 0.55 : 0.0,
      roughness: 0.3,
      metalness: 0.08,
    });
    const xEnd = -1.26 + slotIdx * 0.36;
    const xStart = (slotIdx - 3.5) * 0.065;
    const yLift = isSel ? 0.44 : 0.18;
    // Realistic curved wire fanning naturally out of the blue Cat6 cable sleeve!
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(xStart, 0.24, 0.88),
      new THREE.Vector3(xStart * 2.2 + xEnd * 0.35, 0.22 + (isSel ? 0.1 : 0), 0.25),
      new THREE.Vector3(xEnd, yLift, -0.45),
      new THREE.Vector3(xEnd, yLift, -1.45),
    ]);
    const wGrp = new THREE.Group();
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 18, 0.082, 8, false), mat);
    tube.castShadow = true;
    const copperTip = new THREE.Mesh(tipGeo, copperMat);
    copperTip.position.set(xEnd, yLift, -1.58);
    wGrp.add(tube, copperTip);
    wGrp.visible = r3dStep >= 2;
    wGrp.userData = {
      kind: 'r3dwire',
      onClick: () => {
        if (r3dStep !== 2) return;
        fx.playSfx('click');
        if (r3dSelWire === null) {
          r3dSelWire = slotIdx;
        } else if (r3dSelWire === slotIdx) {
          r3dSelWire = null;
        } else {
          const tmp = r3dOrder[r3dSelWire];
          r3dOrder[r3dSelWire] = r3dOrder[slotIdx];
          r3dOrder[slotIdx] = tmp;
          r3dSelWire = null;
        }
        rebuildR3dWires();
      },
    };
    r3dGroup.add(wGrp);
    r3dWireMeshes.push(wGrp);
    r3dClickables.push(wGrp);
  });
}

function openFull3DCrimpRepair(building) {
  ensureFull3DRenderer();
  r3dMode = 'crimp';
  r3dApState = null;
  r3dRackState = null;
  if (r3dRefCard) r3dRefCard.visible = true;
  r3dBuilding = building;
  r3dActive = true;
  r3dWrongCount = 0;
  r3dSelWire = null;
  r3dYaw = 0; r3dPitch = 0.65;
  r3dCamFocus.set(0, 0.25, 0.2);
  r3dCamDist = 7.4;
  setR3dStepPills(['1. Kupas Kabel', '2. Susun T568B', '3. Pasang RJ45', '4. Tang Crimp', '5. Uji LAN Tester']);
  r3dOrder = [...CASE_DATA.cable_t568b.initialOrder];
  r3dAnimState = { stripT: 0, rj45T: 0, crimpT: 0, testing: false, testIdx: -1, testTimer: 0 };
  r3dHintEl.style.display = 'none';
  r3dClickables = [];

  while (r3dGroup.children.length > 0) r3dGroup.remove(r3dGroup.children[0]);

  const matBlueJacket = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.45 });
  const matMetal = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.25, metalness: 0.85 });
  const matGold = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.2, metalness: 0.9 });

  // Main Blue Cat6 LAN Cable Trunk coming from bottom
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 3.6, 14), matBlueJacket);
  trunk.rotation.x = Math.PI / 2;
  trunk.position.set(0, 0.24, 2.55);
  trunk.castShadow = true;
  r3dGroup.add(trunk);

  // Removable Blue Jacket Piece (Step 1: Click to strip!)
  r3dJacketCutMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 2.4, 14), matBlueJacket);
  r3dJacketCutMesh.rotation.x = Math.PI / 2;
  r3dJacketCutMesh.position.set(0, 0.24, -0.35);
  r3dJacketCutMesh.userData = { onClick: triggerStep1Strip };
  r3dGroup.add(r3dJacketCutMesh);
  r3dClickables.push(r3dJacketCutMesh);

  // 3D Yellow Wire Stripper Tool (Left-Front)
  r3dStripperGrp = new THREE.Group();
  r3dStripperGrp.position.set(-2.9, 0.22, 1.4);
  const stBody = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.22, 0.65), new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 }));
  const stRing = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.08, 8, 14), new THREE.MeshStandardMaterial({ color: 0xeab308 }));
  stRing.rotation.x = Math.PI / 2; stRing.position.x = -0.75;
  r3dStripperGrp.add(stBody, stRing);
  r3dStripperGrp.userData = { onClick: triggerStep1Strip };
  r3dGroup.add(r3dStripperGrp);
  r3dClickables.push(r3dStripperGrp);

  // 3D Transparent RJ45 Connector with 8 Golden Pins (Top)
  r3dRj45Grp = new THREE.Group();
  r3dRj45Grp.position.set(0, 0.28, -2.55);
  const rjBody = new THREE.Mesh(
    new THREE.BoxGeometry(2.95, 0.52, 1.15),
    new THREE.MeshStandardMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.48, roughness: 0.12 })
  );
  r3dRj45Grp.add(rjBody);
  for (let p = 0; p < 8; p++) {
    const pin = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.55), matGold);
    pin.position.set(-1.26 + p * 0.36, 0.22, -0.22);
    r3dRj45Grp.add(pin);
  }
  r3dRj45Grp.userData = { onClick: triggerStep3Rj45 };
  r3dGroup.add(r3dRj45Grp);
  r3dClickables.push(r3dRj45Grp);

  // 3D Red Crimping Pliers (Right)
  r3dCrimpGrp = new THREE.Group();
  r3dCrimpGrp.position.set(3.4, 0.28, -0.4);
  const h1 = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.26, 2.4), new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45 }));
  h1.position.set(-0.26, 0, 1.0); h1.rotation.y = 0.14;
  const h2 = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.26, 2.4), new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45 }));
  h2.position.set(0.26, 0, 1.0); h2.rotation.y = -0.14;
  const head = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.34, 1.15), matMetal);
  head.position.set(0, 0, -0.55);
  r3dCrimpGrp.add(h1, h2, head);
  r3dCrimpGrp.userData = { onClick: triggerStep4Crimp };
  r3dGroup.add(r3dCrimpGrp);
  r3dClickables.push(r3dCrimpGrp);

  // 3D Handheld LAN Cable Tester with 8 Glowing 3D LEDs (Left-Back)
  const testerGrp = new THREE.Group();
  testerGrp.position.set(-3.4, 0.32, -1.2);
  const tBody = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.55, 2.65), new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4 }));
  const tTrim = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.12, 2.72), new THREE.MeshStandardMaterial({ color: 0x0ea5e9 }));
  tTrim.position.y = 0.22;
  testerGrp.add(tBody, tTrim);
  r3dTesterLeds = [];
  for (let i = 0; i < 8; i++) {
    const lm = new THREE.MeshBasicMaterial({ color: 0x334155 });
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 8), lm);
    led.position.set(i < 4 ? -0.35 : 0.35, 0.32, -0.75 + (i % 4) * 0.48);
    testerGrp.add(led);
    r3dTesterLeds.push(lm);
  }
  testerGrp.userData = { onClick: triggerStep5Test };
  r3dGroup.add(testerGrp);
  r3dClickables.push(testerGrp);

  rebuildR3dWires();
  setR3dStepUI(1, 'Langkah 1/5: Klik Kabel LAN Biru (atau Tang Pengupas kuning) untuk mengupas kulit kabel!');
  r3dOverlay.classList.add('open');
}

function triggerStep1Strip() {
  if (r3dStep !== 1) return;
  fx.playSfx('click');
  r3dAnimState.stripT = 0.01;
  setR3dStepUI(2, 'Langkah 2/5: Klik 2 helai kabel warna 3D untuk menukar posisi sesuai T568B, lalu klik konektor RJ45 (atas)!');
  rebuildR3dWires();
}

function triggerStep3Rj45() {
  if (r3dStep !== 2 && r3dStep !== 3) return;
  fx.playSfx('click');
  r3dSelWire = null;
  rebuildR3dWires();
  r3dAnimState.rj45T = 0.01;
  setR3dStepUI(4, 'Langkah 4/5: Kabel masuk ke RJ45! Sekarang klik Tang Crimping Merah (kanan) untuk menjepit pin!');
}

function triggerStep4Crimp() {
  if (r3dStep !== 4) return;
  fx.playSfx('success');
  r3dAnimState.crimpT = 0.01;
  triggerShake(0.075, 0.16);
  if (r3dParticles) r3dParticles.emitSparks(new THREE.Vector3(0, 0.45, -1.2), 0xfacc15, 16);
  setR3dStepUI(5, 'Langkah 5/5: Crimping selesai! Klik Alat LAN Cable Tester 3D (kiri) untuk menguji Pin 1–8!');
}

function triggerStep5Test() {
  if (r3dStep !== 5 || r3dAnimState.testing) return;
  fx.playSfx('click');
  r3dAnimState.testing = true;
  r3dAnimState.testIdx = 0;
  r3dAnimState.testTimer = 0;
  r3dTesterLeds.forEach((m) => m.color.setHex(0x334155));
  r3dPromptEl.textContent = 'Menguji kontinuitas Pin 1 → Pin 8 pada LAN Cable Tester 3D...';
}

function updateFull3DRepair(dt, time) {
  if (r3dParticles) r3dParticles.update(dt);

  // Smooth Smart Close-Up Camera Glide + Micro Camera Shake + User Right-Drag Orbit!
  const lerpAmt = Math.min(1, dt * 6.5);
  r3dCamFocus.lerp(r3dCamTargetFocus, lerpAmt);
  r3dCamDist += (r3dCamTargetDist - r3dCamDist) * lerpAmt;

  let sx = 0, sy = 0;
  if (r3dShakeTimer > 0) {
    r3dShakeTimer = Math.max(0, r3dShakeTimer - dt);
    sx = (Math.random() - 0.5) * r3dShakeAmp;
    sy = (Math.random() - 0.5) * r3dShakeAmp;
  } else {
    r3dShakeAmp = 0;
  }

  r3dCamera.position.set(
    r3dCamFocus.x + sx + Math.sin(r3dYaw) * Math.cos(r3dPitch) * r3dCamDist,
    r3dCamFocus.y + sy + Math.sin(r3dPitch) * r3dCamDist,
    r3dCamFocus.z + Math.cos(r3dYaw) * Math.cos(r3dPitch) * r3dCamDist
  );
  r3dCamera.lookAt(r3dCamFocus);

  if (r3dMode === 'ap_poe' && r3dApState) { updateFull3DApPoe(dt, time); return; }
  if (r3dMode === 'rack_patch' && r3dRackState) { updateFull3DRackPatch(dt, time); return; }
  if (r3dMode === 'sfp_fiber' && r3dSfpState) { updateFull3DSfpFiber(dt, time); return; }
  if (r3dMode === 'fusion_splice' && r3dSpliceState) { updateFull3DFusionSplice(dt, time); return; }
  if (r3dMode === 'line_card' && r3dLineCardState) { updateFull3DLineCard(dt, time); return; }
  if (r3dMode === 'bts_pointing' && r3dBtsState) { updateFull3DBtsPointing(dt, time); return; }
  if (r3dMode === 'pc_boot' && r3dConsoleState) { r3dConsoleState.update(dt, time); return; }

  // Gentle idle hover-bob on the active 3D tool so player intuitively sees the next physical step!
  const idleBob = Math.sin(time * 4.5) * 0.06;
  if (r3dStep === 1 && r3dStripperGrp) r3dStripperGrp.position.y = 0.24 + idleBob;
  if ((r3dStep === 2 || r3dStep === 3) && r3dRj45Grp && r3dAnimState.rj45T === 0) r3dRj45Grp.position.y = 0.3 + idleBob;
  if (r3dStep === 4 && r3dCrimpGrp && r3dAnimState.crimpT === 0) r3dCrimpGrp.position.y = 0.3 + idleBob;

  // Step 1 Stripper & Cut Jacket Animation
  if (r3dAnimState.stripT > 0 && r3dAnimState.stripT < 1) {
    r3dAnimState.stripT = Math.min(1, r3dAnimState.stripT + dt * 2.4);
    const t = r3dAnimState.stripT;
    if (r3dJacketCutMesh) {
      r3dJacketCutMesh.position.z = -0.35 - t * 3.8;
      r3dJacketCutMesh.position.x = -t * 1.4;
      r3dJacketCutMesh.visible = t < 0.98;
    }
    if (r3dStripperGrp) {
      r3dStripperGrp.position.x = -2.9 + Math.sin(t * Math.PI) * 2.5;
    }
  }
  // Step 3 RJ45 Slide-On Animation
  if (r3dAnimState.rj45T > 0 && r3dAnimState.rj45T < 1) {
    r3dAnimState.rj45T = Math.min(1, r3dAnimState.rj45T + dt * 2.8);
    if (r3dRj45Grp) r3dRj45Grp.position.z = -2.55 + r3dAnimState.rj45T * 1.35;
  }
  // Step 4 Crimping Pliers Swing & Clamp Animation
  if (r3dAnimState.crimpT > 0 && r3dAnimState.crimpT < 1) {
    r3dAnimState.crimpT = Math.min(1, r3dAnimState.crimpT + dt * 2.2);
    const s = Math.sin(r3dAnimState.crimpT * Math.PI);
    if (r3dCrimpGrp) {
      r3dCrimpGrp.position.x = 3.4 - s * 3.2;
      r3dCrimpGrp.position.z = -0.4 - s * 0.85;
      r3dCrimpGrp.position.y = 0.28 + s * 0.45;
    }
  }
  // Step 5 Live 3D LAN Tester Pin 1-8 Sweep
  if (r3dAnimState.testing) {
    r3dAnimState.testTimer += dt;
    if (r3dAnimState.testTimer >= 0.16) {
      r3dAnimState.testTimer = 0;
      const idx = r3dAnimState.testIdx;
      if (idx < 8) {
        const ok = r3dOrder[idx] === idx;
        r3dTesterLeds[idx].color.setHex(ok ? 0x22c55e : 0xff2b2b);
        fx.playSfx(ok ? 'click' : 'error');
        r3dAnimState.testIdx++;
      } else {
        r3dAnimState.testing = false;
        const allOk = r3dOrder.every((w, i) => w === i);
        if (allOk) {
          fx.playSfx('success');
          r3dPromptEl.textContent = 'FASE 1 (CRIMPING T568B 3D) PASS ✓ — Membuka Laptop Teknisi untuk Konfigurasi IPv4...';
          handoffToConfigLab(r3dBuilding, r3dWrongCount);
        } else {
          r3dWrongCount++;
          const cfg = CASE_DATA.cable_t568b;
          r3dHintEl.textContent = cfg.hints[Math.min(r3dWrongCount - 1, cfg.hints.length - 1)];
          r3dHintEl.style.display = 'block';
          r3dPromptEl.textContent = 'Ada Pin MERAH (Cross/Terbalik) pada LAN Tester 3D! Klik tombol di bawah untuk memperbaiki urutan kabel.';
          r3dRetryBtn.style.display = 'inline-block';
        }
      }
    }
  }
}

function handoffToConfigLab(building, hardwareWrongs) {
  setTimeout(() => {
    ensureFull3DRenderer();
    r3dMode = 'pc_boot';
    r3dBuilding = building;
    r3dActive = true;
    r3dApState = null;
    r3dRackState = null;
    r3dSfpState = null;
    r3dSpliceState = null;
    r3dLineCardState = null;
    r3dBtsState = null;
    if (r3dRefCard) r3dRefCard.visible = false;
    if (r3dNextBtn) r3dNextBtn.style.display = 'none';
    if (r3dRetryBtn) r3dRetryBtn.style.display = 'none';
    if (r3dHintEl) r3dHintEl.style.display = 'none';
    if (r3dPromptEl) r3dPromptEl.textContent = 'Membuka Laptop Teknisi NetTrace OS...';

    while (r3dGroup.children.length) r3dGroup.remove(r3dGroup.children[0]);
    r3dClickables = [];

    // 3D Rugged Laptop Opening Animation + Smooth Camera Zoom-In Into Screen!
    const laptop = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.55, roughness: 0.4 });
    const base = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.2, 2.2), bodyMat);
    base.position.y = 0.1;
    laptop.add(base);

    const lid = new THREE.Group();
    lid.position.set(0, 0.2, -1.05);
    lid.rotation.x = Math.PI * 0.48; // Starts closed flat!
    const lidFrame = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.05, 0.12), bodyMat);
    lidFrame.position.set(0, 1.02, 0);
    lid.add(lidFrame);

    const bootC = document.createElement('canvas');
    bootC.width = 512; bootC.height = 320;
    const bCtx = bootC.getContext('2d');
    bCtx.fillStyle = '#050b16'; bCtx.fillRect(0, 0, 512, 320);
    bCtx.strokeStyle = '#38bdf8'; bCtx.lineWidth = 5; bCtx.strokeRect(10, 10, 492, 300);
    bCtx.fillStyle = '#38bdf8'; bCtx.font = 'bold 34px monospace'; bCtx.textAlign = 'center';
    bCtx.fillText('◈ NetTrace OS', 256, 138);
    bCtx.fillStyle = '#94a3b8'; bCtx.font = 'bold 18px monospace';
    bCtx.fillText('MEMUAT DESKTOP DIAGNOSTIK TKJ...', 256, 188);
    const bootTex = new THREE.CanvasTexture(bootC);
    bootTex.colorSpace = THREE.SRGBColorSpace;
    const scrMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.94, 1.82), new THREE.MeshBasicMaterial({ map: bootTex }));
    scrMesh.position.set(0, 1.02, 0.068);
    lid.add(scrMesh);
    laptop.add(lid);
    r3dGroup.add(laptop);

    r3dYaw = 0;
    r3dPitch = 0.55;
    r3dCamFocus.set(0, 0.7, -0.5);
    r3dCamTargetFocus.set(0, 1.12, -1.0);
    r3dCamDist = 6.2;
    r3dCamTargetDist = 1.85;

    let bootElapsed = 0;
    let openedOS = false;
    r3dConsoleState = {
      hintText: '',
      update(dt) {
        bootElapsed += dt;
        const p = Math.min(1, bootElapsed / 0.65);
        // Smooth ease-out lid open from flat to upright
        const ease = 1 - Math.pow(1 - p, 3);
        lid.rotation.x = Math.PI * 0.48 * (1 - ease) - 0.14 * ease;
        r3dPitch = 0.55 * (1 - ease) + 0.18 * ease;
        if (bootElapsed >= 0.92 && !openedOS) {
          openedOS = true;
          r3dActive = false;
          r3dBuilding = null;
          r3dConsoleState = null;
          if (r3dOverlay) r3dOverlay.classList.remove('open');
          sim.setModalOpen(true);
          openNetTraceOS(building, {
            playSfx: (k) => fx.playSfx(k),
            onPass: (b, cfgWrongs) => {
              const earned = sim.completeBuildingCase(b, hardwareWrongs + cfgWrongs);
              sim.stats.toastMessage = `${b.name} ONLINE ✓ (+${earned} PTS — Hardware 3D + NetTrace OS Tuntas!)`;
              sim.stats.toastTimer = 3.8;
              if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
              sim.setModalOpen(false);
            },
            onCancel: () => {
              if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
              if (!isAnyModalOpen()) sim.setModalOpen(false);
            },
          });
        }
      },
    };
    if (r3dOverlay) r3dOverlay.classList.add('open');
    fx.playSfx('click');
  }, 850);
}

function closeFull3DRepair() {
  r3dActive = false;
  r3dBuilding = null;
  if (r3dOverlay) r3dOverlay.classList.remove('open');
  if (!isAnyModalOpen() && !isConfigLabOpen() && !isNetTraceOSOpen()) sim.setModalOpen(false);
}

if (r3dCloseBtn) r3dCloseBtn.addEventListener('click', closeFull3DRepair);
if (r3dNextBtn) r3dNextBtn.addEventListener('click', triggerStep3Rj45);
if (r3dHintBtn) {
  r3dHintBtn.addEventListener('click', () => {
    fx.playSfx('click');
    if (r3dMode === 'crimp') {
      r3dHintEl.textContent = 'Standar Lurus T568B (Pin 1→8): Putih-Oranye, Oranye, Putih-Hijau, Biru, Putih-Biru, Hijau, Putih-Cokelat, Cokelat';
    } else if (r3dMode === 'ap_poe') {
      r3dHintEl.textContent = 'SOP Access Point SoHo: 1) Cabut kabel PoE yang panas, 2) Tekan tombol Reset merah, 3) Tegakkan kedua antena Wi-Fi, 4) Colok ulang PoE!';
    } else if (r3dMode === 'rack_patch') {
      r3dHintEl.textContent = 'SOP Rak Server Midtown: 1) Cabut kabel loop MERAH di Switch, 2) Klik Patch Panel Port #8, 3) Colok ke Switch Port #8, 4) Klik Link Analyzer!';
    } else if (r3dMode === 'sfp_fiber') {
      r3dHintEl.textContent = 'SOP Fiber Klinik Brooklyn: 1) Cabut tutup debu hitam di slot SFP, 2) Klik modul SFP+ perak, 3) Klik kabel fiber kuning, 4) Klik Laptop Teknisi!';
    } else if (r3dMode === 'fusion_splice') {
      r3dHintEl.textContent = 'SOP Fusion Splicer Jersey City: 1) Klik kabel fiber putus untuk menjepitnya, 2) Klik dial biru Align Core, 3) Klik tombol oranye ARC FUSE, 4) Klik Oven Heat-Shrink!';
    } else if (r3dMode === 'line_card') {
      r3dHintEl.textContent = 'SOP Core Router The Bronx: 1) MATIKAN saklar Power merah dulu (Safety!), 2) Tarik Line Card berasap, 3) Pasang Line Card cadangan perak, 4) Nyalakan Power & klik Monitor Siaran!';
    } else if (r3dMode === 'bts_pointing') {
      r3dHintEl.textContent = 'Kalibrasi Microwave BTS: Gunakan tombol panah / W-A-S-D (atau klik tombol panah 3D) untuk mengarahkan laser hijau ke target Manhattan hingga sinyal >= 92%, lalu klik tombol KUNCI HIJAU!';
    } else if (r3dMode === 'console3d' && r3dConsoleState) {
      r3dHintEl.textContent = r3dConsoleState.hintText || 'Klik tombol 3D di meja kerja untuk menyelesaikan konfigurasi!';
    }
    r3dHintEl.style.display = r3dHintEl.style.display === 'block' ? 'none' : 'block';
  });
}

// --- LEVEL 2 FULL-SCREEN 3D HANDS-ON: Access Point, PoE Injector & Wi-Fi Antenna Repair ---
function openFull3DApPoeRepair(building) {
  ensureFull3DRenderer();
  r3dMode = 'ap_poe';
  r3dRackState = null;
  if (r3dRefCard) r3dRefCard.visible = false;
  r3dBuilding = building;
  r3dActive = true;
  r3dWrongCount = 0;
  r3dYaw = 0.08; r3dPitch = 0.58;
  r3dCamFocus.set(-0.6, 0.45, 0.1);
  r3dCamDist = 6.8;
  r3dHintEl.style.display = 'none';
  r3dClickables = [];
  while (r3dGroup.children.length > 0) r3dGroup.remove(r3dGroup.children[0]);

  setR3dStepPills(['1. Cabut PoE Panas', '2. Hard Reset AP', '3. Tegakkan Antena', '4. Colok PoE & Uji']);

  const matWhiteAp = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.28, metalness: 0.12 });
  const matDarkBox = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.25 });
  const matAnt = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.38, metalness: 0.3 });
  const matCable = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.35 });

  // Enterprise Wi-Fi 6 Access Point Body (Center)
  const apGrp = new THREE.Group();
  apGrp.position.set(0.2, 0.36, -0.1);
  const apChassis = new THREE.Mesh(new THREE.CylinderGeometry(1.38, 1.48, 0.46, 28), matWhiteAp);
  apChassis.castShadow = true; apChassis.receiveShadow = true;
  const ledRingMat = new THREE.MeshStandardMaterial({ color: 0xff3b30, emissive: 0xff2b2b, emissiveIntensity: 1.4 });
  const ledRing = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.06, 8, 28), ledRingMat);
  ledRing.rotation.x = Math.PI / 2;
  ledRing.position.y = 0.24;
  apGrp.add(apChassis, ledRing);

  // Recessed Red Physical Reset Button on AP Front Bezel
  const resetBtnMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0x991b1b, emissiveIntensity: 0.5 });
  const resetBtn = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.14, 14), resetBtnMat);
  resetBtn.position.set(0, 0.26, 1.05);
  resetBtn.userData = {
    onClick: () => {
      if (r3dStep !== 2 || !r3dApState) return;
      fx.playSfx('click');
      r3dApState.resetPressedT = 0.01;
      ledRingMat.color.setHex(0xf59e0b);
      ledRingMat.emissive.setHex(0xf59e0b);
      setR3dStepUI(3, 'Langkah 3/4: AP berhasil di-reset! Klik KEDUA Antena Wi-Fi 3D yang miring agar tegak lurus 90°!');
    },
  };
  apGrp.add(resetBtn);
  r3dClickables.push(resetBtn);

  // Dual Articulated Wi-Fi Antennas (start bent sideways at +/-1.15 rad!)
  const antPivots = [];
  const antFixed = [false, false];
  for (let a = 0; a < 2; a++) {
    const piv = new THREE.Group();
    piv.position.set(a === 0 ? -0.95 : 0.95, 0.18, -1.05);
    piv.rotation.z = a === 0 ? 1.18 : -1.18;
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.09, 1.85, 10), matAnt);
    rod.position.y = 0.92;
    rod.castShadow = true;
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
    tip.position.y = 1.86;
    piv.add(rod, tip);
    piv.userData = {
      onClick: () => {
        if (r3dStep !== 3 || antFixed[a]) return;
        fx.playSfx('click');
        antFixed[a] = true;
        if (antFixed[0] && antFixed[1]) {
          setR3dStepUI(4, 'Langkah 4/4: Antena Wi-Fi optimal! Klik Kabel PoE Biru (kiri) untuk mencolok daya & uji sinyal!');
        } else {
          r3dPromptEl.textContent = 'Bagus! Sekarang klik 1 antena Wi-Fi 3D satunya lagi agar tegak lurus!';
        }
      },
    };
    apGrp.add(piv);
    r3dClickables.push(piv);
    antPivots.push(piv);
  }
  r3dGroup.add(apGrp);

  // Overheat Smoke Puffs rising from AP until PoE is unplugged in Step 1!
  const smokePuffs = [];
  const smokeMat = new THREE.MeshBasicMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.42, depthWrite: false });
  for (let s = 0; s < 5; s++) {
    const sp = new THREE.Mesh(new THREE.SphereGeometry(0.24 + (s % 2) * 0.1, 8, 8), smokeMat);
    sp.position.set(0.2 + (s - 2) * 0.25, 0.7 + s * 0.32, -0.1);
    r3dGroup.add(sp);
    smokePuffs.push(sp);
  }

  // Black PoE Injector Box (Left) + Clickable Blue PoE Ethernet Cable
  const poeBox = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.52, 2.2), matDarkBox);
  poeBox.position.set(-2.95, 0.28, 0.35);
  poeBox.castShadow = true;
  const poeLedMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
  const poeLed = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), poeLedMat);
  poeLed.position.set(-2.95, 0.56, 0.9);
  r3dGroup.add(poeBox, poeLed);

  const poeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-2.2, 0.32, 0.35),
    new THREE.Vector3(-1.65, 0.42, 0.55),
    new THREE.Vector3(-1.15, 0.34, 0.15),
  ]);
  const poeCableGrp = new THREE.Group();
  const poeCableMesh = new THREE.Mesh(new THREE.TubeGeometry(poeCurve, 16, 0.085, 8, false), matCable);
  const poePlug = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.26), new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.3 }));
  poePlug.position.set(-1.15, 0.34, 0.15);
  poeCableGrp.add(poeCableMesh, poePlug);
  poeCableGrp.userData = {
    onClick: () => {
      if (!r3dApState) return;
      if (r3dStep === 1) {
        fx.playSfx('click');
        r3dApState.poePlugged = false;
        poeLedMat.color.setHex(0x475569);
        ledRingMat.color.setHex(0x334155);
        ledRingMat.emissive.setHex(0x000000);
        setR3dStepUI(2, 'Langkah 2/4: Daya PoE dicabut & overheat mereda! Sekarang klik Tombol RESET Merah di bodi AP!');
      } else if (r3dStep === 4 && !r3dApState.testing) {
        fx.playSfx('success');
        r3dApState.poePlugged = true;
        r3dApState.testing = true;
        r3dApState.testTimer = 0;
        r3dApState.barsLit = 0;
        poeLedMat.color.setHex(0x22c55e);
        ledRingMat.color.setHex(0x22c55e);
        ledRingMat.emissive.setHex(0x22c55e);
        r3dPromptEl.textContent = 'Menyalakan Access Point & memindai kekuatan sinyal Wi-Fi (Channel 11)...';
      }
    },
  };
  r3dGroup.add(poeCableGrp);
  r3dClickables.push(poeCableGrp);

  // 3D Handheld Wi-Fi Signal Meter (Right) with 5 Glowing Signal Bars
  const meterGrp = new THREE.Group();
  meterGrp.position.set(3.05, 0.32, 0.2);
  const mBody = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.5, 2.35), matDarkBox);
  meterGrp.add(mBody);
  const sigBars = [];
  for (let b = 0; b < 5; b++) {
    const bm = new THREE.MeshBasicMaterial({ color: b === 0 ? 0xef4444 : 0x334155 });
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16 + b * 0.11, 0.32), bm);
    bar.position.set(-0.48 + b * 0.24, 0.32 + b * 0.055, -0.15);
    meterGrp.add(bar);
    sigBars.push(bm);
  }
  r3dGroup.add(meterGrp);

  r3dApState = {
    poePlugged: true,
    poeOffsetX: 0,
    resetPressedT: 0,
    antPivots,
    antFixed,
    smokePuffs,
    poeCableGrp,
    resetBtn,
    sigBars,
    testing: false,
    testTimer: 0,
    barsLit: 0,
  };

  setR3dStepUI(1, 'Langkah 1/4: Access Point Kafe SoHo overheat & hang! Klik Kabel PoE Biru (kiri) untuk memutus daya!');
  r3dOverlay.classList.add('open');
}

function updateFull3DApPoe(dt, time) {
  const st = r3dApState;
  // Animate PoE cable slide-out / slide-in
  const targetX = st.poePlugged ? 0 : -0.85;
  st.poeOffsetX += (targetX - st.poeOffsetX) * Math.min(1, dt * 8);
  st.poeCableGrp.position.x = st.poeOffsetX;
  if (r3dStep === 1 || r3dStep === 4) {
    st.poeCableGrp.position.y = Math.sin(time * 5.0) * 0.05;
  } else {
    st.poeCableGrp.position.y = 0;
  }

  // Overheat smoke only visible while Step 1 is active
  for (let i = 0; i < st.smokePuffs.length; i++) {
    const sp = st.smokePuffs[i];
    sp.visible = r3dStep === 1;
    if (sp.visible) {
      const cyc = (time * 0.85 + i * 0.22) % 1.0;
      sp.position.y = 0.65 + cyc * 1.65;
      sp.scale.setScalar(0.75 + cyc * 0.85);
    }
  }

  // Reset button press spring animation
  if (st.resetPressedT > 0 && st.resetPressedT < 1) {
    st.resetPressedT = Math.min(1, st.resetPressedT + dt * 3.5);
    st.resetBtn.position.y = 0.26 - Math.sin(st.resetPressedT * Math.PI) * 0.09;
  }

  // Smooth upright rotation for both Wi-Fi antennas
  for (let a = 0; a < 2; a++) {
    const targetZ = st.antFixed[a] ? 0 : (a === 0 ? 1.18 : -1.18);
    st.antPivots[a].rotation.z += (targetZ - st.antPivots[a].rotation.z) * Math.min(1, dt * 9);
  }

  // Step 4 Signal Meter Sweep -> Mission Complete!
  if (st.testing) {
    st.testTimer += dt;
    if (st.testTimer >= 0.22) {
      st.testTimer = 0;
      if (st.barsLit < 5) {
        st.sigBars[st.barsLit].color.setHex(0x22c55e);
        fx.playSfx('click');
        st.barsLit++;
      } else {
        st.testing = false;
        fx.playSfx('success');
        r3dPromptEl.textContent = 'FASE 1 (HARDWARE AP & POE 3D) PASS ✓ — Membuka WebGUI Router untuk Konfigurasi Wi-Fi & DHCP...';
        handoffToConfigLab(r3dBuilding, r3dWrongCount);
      }
    }
  }
}

// --- LEVEL 3 FULL-SCREEN 3D HANDS-ON: 42U Server Rack, Broadcast Loop Removal & Patch Panel Cabling ---
function openFull3DRackPatchRepair(building) {
  ensureFull3DRenderer();
  r3dMode = 'rack_patch';
  r3dApState = null;
  if (r3dRefCard) r3dRefCard.visible = false;
  r3dBuilding = building;
  r3dActive = true;
  r3dWrongCount = 0;
  r3dYaw = 0.04; r3dPitch = 0.38;
  r3dCamFocus.set(0.0, 1.25, 0.2);
  r3dCamDist = 6.4;
  r3dHintEl.style.display = 'none';
  r3dClickables = [];
  while (r3dGroup.children.length > 0) r3dGroup.remove(r3dGroup.children[0]);

  setR3dStepPills(['1. Cabut Kabel Loop', '2. Klik Patch Port #8', '3. Colok Switch #8', '4. Uji Link 1 Gbps']);

  const matRackFrame = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.45, metalness: 0.65 });
  const matFaceplate = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.38, metalness: 0.45 });
  const matPortIdle = new THREE.MeshStandardMaterial({ color: 0x020617, roughness: 0.5 });

  // Upright 19-Inch Server Rack Frame standing on workbench
  const rackGrp = new THREE.Group();
  rackGrp.position.set(-0.35, 0, -0.35);
  const frameBack = new THREE.Mesh(new THREE.BoxGeometry(4.4, 2.95, 1.2), matRackFrame);
  frameBack.position.set(0, 1.5, -0.45);
  frameBack.castShadow = true;
  rackGrp.add(frameBack);

  // Top Unit: 24-Port Patch Panel (y = 2.2) with crisp procedural faceplate
  const ppTex = makePanelTexture({ title: 'CAT6 PATCH PANEL 24P', subtitle: 'TIA/EIA-568B', portCount: 0, accent: '#facc15', bg: '#162032' });
  const patchPanel = new THREE.Mesh(
    new THREE.BoxGeometry(4.1, 0.68, 0.42),
    [matFaceplate, matFaceplate, matFaceplate, matFaceplate, new THREE.MeshStandardMaterial({ map: ppTex, roughness: 0.35, metalness: 0.4 }), matFaceplate]
  );
  patchPanel.position.set(0, 2.22, 0.16);
  rackGrp.add(patchPanel);

  // Lower Unit: Managed Core Switch (y = 1.05) with crisp procedural faceplate
  const swTex = makePanelTexture({ title: 'MIDTOWN CORE-SW01', subtitle: '24G MANAGED POE+', portCount: 0, accent: '#38bdf8', bg: '#0f172a' });
  const coreSwitch = new THREE.Mesh(
    new THREE.BoxGeometry(4.1, 0.72, 0.48),
    [matFaceplate, matFaceplate, matFaceplate, matFaceplate, new THREE.MeshStandardMaterial({ map: swTex, roughness: 0.35, metalness: 0.45 }), matFaceplate]
  );
  coreSwitch.position.set(0, 1.05, 0.18);
  rackGrp.add(coreSwitch);

  const switchLedMats = [];
  let patchPort8Mesh = null;
  let switchPort8Mesh = null;

  for (let p = 0; p < 10; p++) {
    const px = -1.62 + p * 0.36;
    const isTarget8 = p === 7; // Port #8

    // Patch Panel RJ45 Jack
    const ppMat = isTarget8
      ? new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xf59e0b, emissiveIntensity: 0.75 })
      : matPortIdle;
    const ppJack = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.12), ppMat);
    ppJack.position.set(px, 2.22, 0.39);
    rackGrp.add(ppJack);
    if (isTarget8) patchPort8Mesh = ppJack;

    // Switch RJ45 Port + Status LED
    const swMat = isTarget8
      ? new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.6 })
      : matPortIdle;
    const swJack = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.12), swMat);
    swJack.position.set(px, 1.0, 0.44);
    rackGrp.add(swJack);
    if (isTarget8) switchPort8Mesh = swJack;

    const ledMat = new THREE.MeshBasicMaterial({ color: 0xff2b2b });
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), ledMat);
    led.position.set(px, 1.24, 0.44);
    rackGrp.add(led);
    switchLedMats.push(ledMat);
  }

  // Healthy Blue Patch Cables on Ports 1 & 2
  const healthyCableMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.4 });
  for (const idx of [0, 1]) {
    const px = -1.62 + idx * 0.36;
    const c = new THREE.CatmullRomCurve3([
      new THREE.Vector3(px, 2.22, 0.44),
      new THREE.Vector3(px - 0.15, 1.65, 0.95),
      new THREE.Vector3(px, 1.0, 0.48),
    ]);
    rackGrp.add(new THREE.Mesh(new THREE.TubeGeometry(c, 14, 0.048, 8, false), healthyCableMat));
  }

  // FAULTY RED LOOPING CABLE connecting Switch Port #4 straight back into Switch Port #5 (Broadcast Storm!)
  const loopCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-1.62 + 3 * 0.36, 1.0, 0.48),
    new THREE.Vector3(-1.62 + 3.5 * 0.36, 0.58, 1.25),
    new THREE.Vector3(-1.62 + 4 * 0.36, 1.0, 0.48),
  ]);
  const loopCableMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xdc2626, emissiveIntensity: 0.75 });
  const loopCableMesh = new THREE.Mesh(new THREE.TubeGeometry(loopCurve, 18, 0.075, 8, false), loopCableMat);
  loopCableMesh.userData = {
    onClick: () => {
      if (r3dStep !== 1 || !r3dRackState) return;
      fx.playSfx('click');
      r3dRackState.loopRemoved = true;
      loopCableMesh.visible = false;
      switchLedMats.forEach((m, i) => m.color.setHex(i < 2 ? 0x22c55e : 0x334155));
      setR3dStepUI(2, 'Langkah 2/4: Kabel Loop dicabut, storm berhenti! Klik Patch Panel Port #8 (Kuning) di atas!');
    },
  };
  rackGrp.add(loopCableMesh);
  r3dClickables.push(loopCableMesh);

  // New Cyan Patch Cable for Port #8 (hidden until Step 3 plugs it in!)
  const px8 = -1.62 + 7 * 0.36;
  const newCableCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(px8, 2.22, 0.44),
    new THREE.Vector3(px8 + 0.18, 1.62, 1.05),
    new THREE.Vector3(px8, 1.0, 0.48),
  ]);
  const newPatchCable = new THREE.Mesh(
    new THREE.TubeGeometry(newCableCurve, 18, 0.068, 8, false),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 0.55 })
  );
  newPatchCable.visible = false;
  rackGrp.add(newPatchCable);

  patchPort8Mesh.userData = {
    onClick: () => {
      if (r3dStep !== 2) return;
      fx.playSfx('click');
      setR3dStepUI(3, 'Langkah 3/4: Ujung kabel terpasang di Patch #8! Sekarang klik Switch Port #8 (Biru) di bawahnya!');
    },
  };
  switchPort8Mesh.userData = {
    onClick: () => {
      if (r3dStep !== 3) return;
      fx.playSfx('success');
      newPatchCable.visible = true;
      switchLedMats[7].color.setHex(0x22c55e);
      setR3dStepUI(4, 'Langkah 4/4: Patch kabel Server Absensi tersambung! Klik Rack Link Analyzer (kanan) untuk verifikasi!');
    },
  };
  r3dClickables.push(patchPort8Mesh, switchPort8Mesh);
  r3dGroup.add(rackGrp);

  // 3D Rack Link Analyzer Unit (Right)
  const analyzerGrp = new THREE.Group();
  analyzerGrp.position.set(2.75, 0.52, 0.35);
  const anBody = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.95, 1.1), matFaceplate);
  analyzerGrp.add(anBody);
  const anLeds = [];
  for (let i = 0; i < 5; i++) {
    const lm = new THREE.MeshBasicMaterial({ color: 0xef4444 });
    const l = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 8), lm);
    l.position.set(-0.44 + i * 0.22, 0.12, 0.58);
    analyzerGrp.add(l);
    anLeds.push(lm);
  }
  analyzerGrp.userData = {
    onClick: () => {
      if (r3dStep !== 4 || !r3dRackState || r3dRackState.testing) return;
      fx.playSfx('click');
      r3dRackState.testing = true;
      r3dRackState.testTimer = 0;
      r3dRackState.ledsLit = 0;
      anLeds.forEach((m) => m.color.setHex(0x334155));
      r3dPromptEl.textContent = 'Memverifikasi Link 1 Gbps & bebas IP/Loop Conflict pada Rak Server Midtown...';
    },
  };
  r3dGroup.add(analyzerGrp);
  r3dClickables.push(analyzerGrp);

  r3dRackState = {
    loopRemoved: false,
    loopCableMesh,
    switchLedMats,
    anLeds,
    testing: false,
    testTimer: 0,
    ledsLit: 0,
  };

  setR3dStepUI(1, 'Langkah 1/4: Broadcast Storm di Rak Server Midtown! Klik Kabel Loop MERAH berkedip untuk mencabutnya!');
  r3dOverlay.classList.add('open');
}

function updateFull3DRackPatch(dt, time) {
  const st = r3dRackState;
  // Broadcast storm red strobe while loop cable is still plugged in!
  if (!st.loopRemoved) {
    const blink = Math.sin(time * 18) > 0;
    st.switchLedMats.forEach((m) => m.color.setHex(blink ? 0xff2b2b : 0x551111));
    st.loopCableMesh.position.z = Math.sin(time * 8) * 0.04;
  }

  if (st.testing) {
    st.testTimer += dt;
    if (st.testTimer >= 0.2) {
      st.testTimer = 0;
      if (st.ledsLit < 5) {
        st.anLeds[st.ledsLit].color.setHex(0x22c55e);
        fx.playSfx('click');
        st.ledsLit++;
      } else {
        st.testing = false;
        fx.playSfx('success');
        r3dPromptEl.textContent = 'FASE 1 (RAK 42U & PATCH 3D) PASS ✓ — Membuka Konsol SSH Switch untuk Aktifkan STP...';
        handoffToConfigLab(r3dBuilding, r3dWrongCount);
      }
    }
  }
}
if (r3dRetryBtn) {
  r3dRetryBtn.addEventListener('click', () => {
    fx.playSfx('click');
    r3dAnimState.rj45T = 0;
    r3dAnimState.crimpT = 0;
    if (r3dRj45Grp) r3dRj45Grp.position.z = -2.55;
    r3dTesterLeds.forEach((m) => m.color.setHex(0x334155));
    setR3dStepUI(2, 'Langkah 2/5: Perbaiki urutan kabel 3D yang salah, lalu klik konektor RJ45 (atas)!');
    rebuildR3dWires();
  });
}

// --- LEVEL 4 FULL-SCREEN 3D HANDS-ON: 10G SFP+ Optical Transceiver & Yellow LC Fiber Cabling ---
function openFull3DSfpFiberRepair(building) {
  ensureFull3DRenderer();
  r3dMode = 'sfp_fiber';
  r3dApState = r3dRackState = r3dSpliceState = r3dLineCardState = r3dBtsState = null;
  if (r3dRefCard) r3dRefCard.visible = false;
  r3dBuilding = building;
  r3dActive = true;
  r3dWrongCount = 0;
  r3dYaw = 0.06; r3dPitch = 0.52;
  r3dCamFocus.set(-0.4, 0.5, 0.1);
  r3dCamDist = 6.0;
  r3dHintEl.style.display = 'none';
  r3dClickables = [];
  while (r3dGroup.children.length > 0) r3dGroup.remove(r3dGroup.children[0]);

  setR3dStepPills(['1. Buka Tutup SFP', '2. Pasang Modul SFP+', '3. Colok Fiber Kuning', '4. Uji Laptop Teknisi']);

  const matSwitch = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.55 });
  const matSteel = new THREE.MeshStandardMaterial({ color: 0xdbeafe, roughness: 0.22, metalness: 0.88 });
  const matYellowFiber = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35 });

  // Optical Edge Switch Chassis (Left-Center)
  const swBox = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.72, 2.2), matSwitch);
  swBox.position.set(-1.1, 0.38, -0.45);
  swBox.castShadow = true;
  r3dGroup.add(swBox);

  // SFP Cage Opening + Laser Status LED
  const sfpCage = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.34, 0.18), new THREE.MeshStandardMaterial({ color: 0x020617 }));
  sfpCage.position.set(-0.55, 0.42, 0.66);
  const sfpLedMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const sfpLed = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), sfpLedMat);
  sfpLed.position.set(-0.08, 0.42, 0.68);
  r3dGroup.add(sfpCage, sfpLed);

  // Step 1: Black Rubber Dust Plug inside SFP Slot
  const dustPlug = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.26, 0.42), new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.8 }));
  dustPlug.position.set(-0.55, 0.42, 0.78);
  dustPlug.userData = {
    onClick: () => {
      if (r3dStep !== 1 || !r3dSfpState) return;
      fx.playSfx('click');
      r3dSfpState.capRemoved = true;
      setR3dStepUI(2, 'Langkah 2/4: Tutup debu dibuka! Klik Modul Transceiver SFP+ Perak (depan) untuk memasukkannya!');
    },
  };
  r3dGroup.add(dustPlug);
  r3dClickables.push(dustPlug);

  // Step 2: Silver 10G SFP+ Transceiver Module sitting on ESD Desk
  const sfpModGrp = new THREE.Group();
  sfpModGrp.position.set(-0.55, 0.24, 2.25);
  const sfpBody = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.26, 1.05), matSteel);
  const sfpBail = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.08, 0.18), new THREE.MeshStandardMaterial({ color: 0x38bdf8 }));
  sfpBail.position.set(0, -0.05, 0.54);
  sfpModGrp.add(sfpBody, sfpBail);
  sfpModGrp.userData = {
    onClick: () => {
      if (r3dStep !== 2 || !r3dSfpState) return;
      fx.playSfx('click');
      r3dSfpState.sfpInserted = true;
      sfpLedMat.color.setHex(0xf59e0b);
      setR3dStepUI(3, 'Langkah 3/4: Modul SFP+ terkunci! Klik Kabel Fiber Optik Kuning (kiri) untuk mencolok ke port LC!');
    },
  };
  r3dGroup.add(sfpModGrp);
  r3dClickables.push(sfpModGrp);

  // Step 3: Coiled Yellow LC Duplex Fiber Patch Cable (Left) -> Smooth curved plugged cable
  const coiledFiber = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.075, 8, 22), matYellowFiber);
  coiledFiber.rotation.x = Math.PI / 2;
  coiledFiber.position.set(-2.95, 0.12, 1.55);
  coiledFiber.userData = {
    onClick: () => {
      if (r3dStep !== 3 || !r3dSfpState) return;
      fx.playSfx('success');
      r3dSfpState.fiberPlugged = true;
      coiledFiber.visible = false;
      pluggedFiber.visible = true;
      sfpLedMat.color.setHex(0x22c55e);
      setR3dStepUI(4, 'Langkah 4/4: Laser Optical RX aktif! Klik Laptop Teknisi 3D (kanan) untuk verifikasi DNS & Klinik!');
    },
  };
  r3dGroup.add(coiledFiber);
  r3dClickables.push(coiledFiber);

  const fiberCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.55, 0.42, 1.02),
    new THREE.Vector3(-0.55, 0.44, 1.85),
    new THREE.Vector3(0.6, 0.25, 2.2),
    new THREE.Vector3(1.85, 0.28, 1.15),
  ]);
  const pluggedFiber = new THREE.Mesh(new THREE.TubeGeometry(fiberCurve, 22, 0.055, 8, false), matYellowFiber);
  pluggedFiber.visible = false;
  r3dGroup.add(pluggedFiber);

  // Step 4: Open 3D Technician Laptop (Right) with 5 Verification Bars
  const laptopGrp = new THREE.Group();
  laptopGrp.position.set(2.35, 0.08, 0.35);
  laptopGrp.rotation.y = -0.35;
  const lapBase = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.1, 1.35), matSwitch);
  const lapScreen = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.25, 0.08), matSwitch);
  lapScreen.position.set(0, 0.65, -0.66);
  lapScreen.rotation.x = -0.22;
  const lapDisplayMat = new THREE.MeshBasicMaterial({ color: 0x0c1a2e });
  const lapDisplay = new THREE.Mesh(new THREE.PlaneGeometry(1.72, 1.05), lapDisplayMat);
  lapDisplay.position.set(0, 0.65, -0.605);
  lapDisplay.rotation.x = -0.22;
  laptopGrp.add(lapBase, lapScreen, lapDisplay);
  const lapBars = [];
  for (let b = 0; b < 5; b++) {
    const bm = new THREE.MeshBasicMaterial({ color: 0x334155 });
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.04), bm);
    bar.position.set(-0.6 + b * 0.3, 0.55, -0.58);
    laptopGrp.add(bar);
    lapBars.push(bm);
  }
  laptopGrp.userData = {
    onClick: () => {
      if (r3dStep !== 4 || !r3dSfpState || r3dSfpState.testing) return;
      fx.playSfx('click');
      r3dSfpState.testing = true;
      r3dSfpState.testTimer = 0;
      r3dSfpState.barsLit = 0;
      lapDisplayMat.color.setHex(0x064e3b);
      r3dPromptEl.textContent = 'Mengukur Optical RX (-4.2 dBm) & Resolusi DNS 1.1.1.1 Klinik Brooklyn...';
    },
  };
  r3dGroup.add(laptopGrp);
  r3dClickables.push(laptopGrp);

  r3dSfpState = { capRemoved: false, sfpInserted: false, fiberPlugged: false, dustPlug, sfpModGrp, coiledFiber, lapBars, testing: false, testTimer: 0, barsLit: 0 };
  setR3dStepUI(1, 'Langkah 1/4: Port SFP Klinik Brooklyn masih tertutup! Klik Tutup Debu Hitam di slot SFP untuk membukanya!');
  r3dOverlay.classList.add('open');
}

function updateFull3DSfpFiber(dt, time) {
  const st = r3dSfpState;
  if (st.capRemoved) {
    st.dustPlug.position.z += (2.4 - st.dustPlug.position.z) * Math.min(1, dt * 6);
    st.dustPlug.position.x += (-2.2 - st.dustPlug.position.x) * Math.min(1, dt * 6);
    if (st.dustPlug.position.z > 2.2) st.dustPlug.visible = false;
  }
  const targetSfpZ = st.sfpInserted ? 0.65 : 2.25;
  const targetSfpY = st.sfpInserted ? 0.42 : (r3dStep === 2 ? 0.28 + Math.sin(time * 5) * 0.06 : 0.24);
  st.sfpModGrp.position.z += (targetSfpZ - st.sfpModGrp.position.z) * Math.min(1, dt * 7);
  st.sfpModGrp.position.y += (targetSfpY - st.sfpModGrp.position.y) * Math.min(1, dt * 7);
  if (r3dStep === 3) st.coiledFiber.position.y = 0.16 + Math.sin(time * 5) * 0.06;

  if (st.testing) {
    st.testTimer += dt;
    if (st.testTimer >= 0.2) {
      st.testTimer = 0;
      if (st.barsLit < 5) {
        st.lapBars[st.barsLit].color.setHex(0x22c55e);
        fx.playSfx('click');
        st.barsLit++;
      } else {
        st.testing = false;
        fx.playSfx('success');
        r3dPromptEl.textContent = 'FASE 1 (MODUL SFP+ & FIBER LC 3D) PASS ✓ — Membuka Monitor Optical DDM & DNS Resolver...';
        handoffToConfigLab(r3dBuilding, r3dWrongCount);
      }
    }
  }
}

// --- LEVEL 5 FULL-SCREEN 3D HANDS-ON: Fiber Optic Fusion Splicer Machine (ARC FUSE!) ---
function openFull3DFusionSplicerRepair(building) {
  ensureFull3DRenderer();
  r3dMode = 'fusion_splice';
  r3dApState = r3dRackState = r3dSfpState = r3dLineCardState = r3dBtsState = null;
  if (r3dRefCard) r3dRefCard.visible = false;
  r3dBuilding = building;
  r3dActive = true;
  r3dWrongCount = 0;
  r3dYaw = 0.0; r3dPitch = 0.62;
  r3dCamFocus.set(0, 0.45, 0.2);
  r3dCamDist = 6.6;
  r3dHintEl.style.display = 'none';
  r3dClickables = [];
  while (r3dGroup.children.length > 0) r3dGroup.remove(r3dGroup.children[0]);

  setR3dStepPills(['1. Jepit Fiber Putus', '2. Sejajarkan Core', '3. Tekan ARC FUSE', '4. Oven & Tes OTDR']);

  const matSplicer = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.42, metalness: 0.35 });
  const matAccent = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.35 });
  const matFiberCore = new THREE.MeshStandardMaterial({ color: 0x7dd3fc, emissive: 0x38bdf8, emissiveIntensity: 0.8 });

  // Main Fusion Splicer Machine Chassis
  const body = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.95, 2.6), matSplicer);
  body.position.set(0, 0.48, -0.1);
  body.castShadow = true;
  const trim = new THREE.Mesh(new THREE.BoxGeometry(3.88, 0.14, 2.68), matAccent);
  trim.position.set(0, 0.96, -0.1);
  r3dGroup.add(body, trim);

  // V-Groove Fusion Chamber (Center) + Twin Tungsten Electrodes
  const chamber = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.22, 0.9), new THREE.MeshStandardMaterial({ color: 0x020617 }));
  chamber.position.set(0, 1.04, -0.2);
  r3dGroup.add(chamber);
  for (const ez of [-0.45, 0.05]) {
    const elec = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.34, 8), new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.9 }));
    elec.rotation.x = ez < 0 ? Math.PI / 2 : -Math.PI / 2;
    elec.position.set(0, 1.16, ez);
    r3dGroup.add(elec);
  }

  // Electric-Blue Arc Flash Sphere (glows vividly during Step 3 ARC FUSE!)
  const arcFlashMat = new THREE.MeshBasicMaterial({ color: 0x60a5fa, transparent: true, opacity: 0.0 });
  const arcFlash = new THREE.Mesh(new THREE.SphereGeometry(0.38, 12, 12), arcFlashMat);
  arcFlash.position.set(0, 1.16, -0.2);
  r3dGroup.add(arcFlash);

  // Left & Right Snapped Yellow Fiber Ends (Step 1: Click to clamp into V-Grooves!)
  const fiberL = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.65, 8), matFiberCore);
  fiberL.rotation.z = Math.PI / 2;
  fiberL.position.set(-2.35, 0.22, 1.75);
  const fiberR = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.65, 8), matFiberCore);
  fiberR.rotation.z = Math.PI / 2;
  fiberR.position.set(2.35, 0.22, 1.75);
  const onClampFibers = () => {
    if (r3dStep !== 1 || !r3dSpliceState) return;
    fx.playSfx('click');
    r3dSpliceState.clamped = true;
    setR3dStepUI(2, 'Langkah 2/4: Kedua ujung kaca fiber terjepit! Klik Dial Biru ALIGN CORE untuk meluruskan inti kaca!');
  };
  fiberL.userData = { onClick: onClampFibers };
  fiberR.userData = { onClick: onClampFibers };
  r3dGroup.add(fiberL, fiberR);
  r3dClickables.push(fiberL, fiberR);

  // Step 2: Blue Micrometer Align-Core Dial
  const alignDial = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.28, 0.24, 16), new THREE.MeshStandardMaterial({ color: 0x0ea5e9, emissive: 0x0284c7, emissiveIntensity: 0.5 }));
  alignDial.position.set(-1.1, 1.12, 0.72);
  alignDial.userData = {
    onClick: () => {
      if (r3dStep !== 2 || !r3dSpliceState) return;
      fx.playSfx('click');
      r3dSpliceState.aligned = true;
      setR3dStepUI(3, 'Langkah 3/4: Inti kaca sejajar sempurna (0.0 μm)! Klik Tombol Oranye ARC FUSE untuk mengelas fiber!');
    },
  };
  r3dGroup.add(alignDial);
  r3dClickables.push(alignDial);

  // Step 3: Glowing Orange ARC FUSE Button
  const fuseBtn = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 0.22, 18), new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xea580c, emissiveIntensity: 0.75 }));
  fuseBtn.position.set(0.0, 1.12, 0.72);
  fuseBtn.userData = {
    onClick: () => {
      if (r3dStep !== 3 || !r3dSpliceState) return;
      fx.playSfx('success');
      r3dSpliceState.arcT = 0.01;
      triggerShake(0.085, 0.22);
      if (r3dParticles) r3dParticles.emitArcFlash(new THREE.Vector3(0, 1.18, -0.2));
      setR3dStepUI(4, 'Langkah 4/4: Las busur listrik berhasil! Klik Oven Heat-Shrink (kanan) untuk proteksi & tes OTDR!');
    },
  };
  r3dGroup.add(fuseBtn);
  r3dClickables.push(fuseBtn);

  // Step 4: Heat-Shrink Oven Lid (Right side of machine)
  const ovenLid = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.24, 0.75), new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.35 }));
  ovenLid.position.set(1.25, 1.14, 0.65);
  const otdrLedMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const otdrLed = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), otdrLedMat);
  otdrLed.position.set(1.25, 1.28, 0.65);
  ovenLid.userData = {
    onClick: () => {
      if (r3dStep !== 4 || !r3dSpliceState || r3dSpliceState.testing) return;
      fx.playSfx('click');
      r3dSpliceState.testing = true;
      r3dSpliceState.testTimer = 0;
      otdrLedMat.color.setHex(0xfacc15);
      r3dPromptEl.textContent = 'Memanaskan sleeve pelindung & mengukur redaman OTDR (target < 0.05 dB)...';
    },
  };
  r3dGroup.add(ovenLid, otdrLed);
  r3dClickables.push(ovenLid);

  r3dSpliceState = { clamped: false, aligned: false, arcT: 0, fiberL, fiberR, alignDial, fuseBtn, arcFlashMat, otdrLedMat, testing: false, testTimer: 0 };
  setR3dStepUI(1, 'Langkah 1/4: Kabel Fiber Backbone Bursa Jersey City putus! Klik ujung kabel fiber biru-kaca di depan untuk menjepitnya!');
  r3dOverlay.classList.add('open');
}

function updateFull3DFusionSplice(dt, time) {
  const st = r3dSpliceState;
  const lx = st.aligned ? -0.82 : (st.clamped ? -1.18 : -2.35);
  const rx = st.aligned ? 0.82 : (st.clamped ? 1.18 : 2.35);
  const fy = st.clamped ? 1.16 : 0.22 + (r3dStep === 1 ? Math.sin(time * 5) * 0.05 : 0);
  const fz = st.clamped ? -0.2 : 1.75;
  st.fiberL.position.lerp(new THREE.Vector3(lx, fy, fz), Math.min(1, dt * 7));
  st.fiberR.position.lerp(new THREE.Vector3(rx, fy, fz), Math.min(1, dt * 7));
  if (r3dStep === 2) st.alignDial.rotation.y += dt * 2.5;
  if (st.arcT > 0 && st.arcT < 1) {
    st.arcT = Math.min(1, st.arcT + dt * 1.4);
    st.arcFlashMat.opacity = Math.sin(st.arcT * Math.PI) * 0.95;
  } else {
    st.arcFlashMat.opacity = 0;
  }
  if (st.testing) {
    st.testTimer += dt;
    if (st.testTimer >= 1.2) {
      st.testing = false;
      st.otdrLedMat.color.setHex(0x22c55e);
      fx.playSfx('success');
      r3dPromptEl.textContent = 'FASE 1 (FUSION SPLICER 0.02 dB 3D) PASS ✓ — Membuka WinBox Firewall & VLAN Bursa...';
      handoffToConfigLab(r3dBuilding, r3dWrongCount);
    }
  }
}

// --- LEVEL 6 FULL-SCREEN 3D HANDS-ON: Core Router 100G Line Card Replacement & BGP Failover ---
function openFull3DLineCardRepair(building) {
  ensureFull3DRenderer();
  r3dMode = 'line_card';
  r3dApState = r3dRackState = r3dSfpState = r3dSpliceState = r3dBtsState = null;
  if (r3dRefCard) r3dRefCard.visible = false;
  r3dBuilding = building;
  r3dActive = true;
  r3dWrongCount = 0;
  r3dYaw = 0.04; r3dPitch = 0.42;
  r3dCamFocus.set(-1.3, 1.25, 0.35);
  r3dCamDist = 5.8;
  r3dHintEl.style.display = 'none';
  r3dClickables = [];
  while (r3dGroup.children.length > 0) r3dGroup.remove(r3dGroup.children[0]);

  setR3dStepPills(['1. Matikan Power (SOP)', '2. Tarik Card Rusak', '3. Pasang Card Baru', '4. Nyalakan & Tes BGP']);

  const matChassis = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.42, metalness: 0.6 });
  const routerBox = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.3, 1.6), matChassis);
  routerBox.position.set(-0.4, 1.18, -0.5);
  routerBox.castShadow = true;
  r3dGroup.add(routerBox);

  // Step 1 & 4: Red Module Power Breaker Switch (Left front of Router)
  const pwrMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xdc2626, emissiveIntensity: 0.8 });
  const pwrSwitch = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.55, 0.24), pwrMat);
  pwrSwitch.position.set(-1.95, 1.35, 0.36);
  pwrSwitch.userData = {
    onClick: () => {
      if (!r3dLineCardState) return;
      if (r3dStep === 1) {
        fx.playSfx('click');
        r3dLineCardState.powerOn = false;
        pwrMat.color.setHex(0x475569); pwrMat.emissive.setHex(0x000000);
        setR3dStepUI(2, 'Langkah 2/4: Daya modul aman (OFF)! Klik Line Card Merah yang berasap untuk menariknya keluar!');
      } else if (r3dStep === 4 && !r3dLineCardState.testing) {
        fx.playSfx('success');
        r3dLineCardState.powerOn = true;
        r3dLineCardState.testing = true;
        r3dLineCardState.testTimer = 0;
        pwrMat.color.setHex(0x22c55e); pwrMat.emissive.setHex(0x16a34a);
        r3dPromptEl.textContent = 'Menyalakan Core Router & sinkronisasi BGP Failover Stasiun Siaran The Bronx...';
      }
    },
  };
  r3dGroup.add(pwrSwitch);
  r3dClickables.push(pwrSwitch);

  // Step 2: Faulty Smoking 100G Line Card inside Bay
  const badCard = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.48, 1.25), new THREE.MeshStandardMaterial({ color: 0x7f1d1d, emissive: 0xef4444, emissiveIntensity: 0.45 }));
  badCard.position.set(0.05, 1.15, -0.08);
  badCard.userData = {
    onClick: () => {
      if (!r3dLineCardState) return;
      if (r3dStep === 1) {
        fx.playSfx('error');
        r3dWrongCount++;
        r3dPromptEl.textContent = '⚠ BAHAYA LISTRIK! Matikan dulu Saklar Power Merah (kiri) sebelum mencabut Line Card!';
        return;
      }
      if (r3dStep === 2) {
        fx.playSfx('click');
        r3dLineCardState.badRemoved = true;
        setR3dStepUI(3, 'Langkah 3/4: Card rusak dikeluarkan! Klik Spare 100G Line Card Perak (depan) untuk memasangnya!');
      }
    },
  };
  r3dGroup.add(badCard);
  r3dClickables.push(badCard);

  // Step 3: Fresh Spare 100G Line Card on ESD Desk
  const newCard = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.46, 1.25), new THREE.MeshStandardMaterial({ color: 0xcbd5e1, emissive: 0x0ea5e9, emissiveIntensity: 0.25, metalness: 0.7, roughness: 0.25 }));
  newCard.position.set(0.05, 0.26, 2.25);
  newCard.userData = {
    onClick: () => {
      if (r3dStep !== 3 || !r3dLineCardState) return;
      fx.playSfx('click');
      r3dLineCardState.newInserted = true;
      setR3dStepUI(4, 'Langkah 4/4: Line Card baru terpasang rapi! Klik Saklar Power (kiri) untuk menyalakan & uji BGP!');
    },
  };
  r3dGroup.add(newCard);
  r3dClickables.push(newCard);

  // Broadcast On-Air Monitor (Right) with crisp LCD screen
  const monMat = new THREE.MeshBasicMaterial({ map: makeLcdTexture(['BRONX-TV 4K', 'CARD FAULT', 'NO SIGNAL'], '#ef4444', '#1a0608') });
  const mon = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.1, 0.14), monMat);
  mon.position.set(2.55, 1.15, 0.15);
  mon.rotation.y = -0.35;
  r3dGroup.add(mon);

  r3dLineCardState = { powerOn: true, badRemoved: false, newInserted: false, badCard, newCard, monMat, testing: false, testTimer: 0 };
  setR3dStepUI(1, 'Langkah 1/4: SOP Keamanan! Matikan Saklar Power Merah (kiri) sebelum mengganti Line Card The Bronx!');
  r3dOverlay.classList.add('open');
}

function updateFull3DLineCard(dt, time) {
  const st = r3dLineCardState;
  if (st.powerOn && !st.badRemoved && r3dParticles && Math.random() < dt * 7.5) {
    r3dParticles.emitSmoke(new THREE.Vector3(0.05, 1.45, 0.15));
  }
  if (st.badRemoved) {
    st.badCard.position.z += (2.8 - st.badCard.position.z) * Math.min(1, dt * 6);
    st.badCard.position.x += (-3.4 - st.badCard.position.x) * Math.min(1, dt * 5);
    if (st.badCard.position.z > 2.4) st.badCard.visible = false;
  }
  const targetZ = st.newInserted ? -0.08 : 2.25;
  const targetY = st.newInserted ? 1.15 : (r3dStep === 3 ? 0.3 + Math.sin(time * 5) * 0.05 : 0.26);
  st.newCard.position.z += (targetZ - st.newCard.position.z) * Math.min(1, dt * 7);
  st.newCard.position.y += (targetY - st.newCard.position.y) * Math.min(1, dt * 7);

  if (st.testing) {
    st.testTimer += dt;
    if (st.testTimer >= 1.25) {
      st.testing = false;
      st.monMat.map = makeLcdTexture(['BRONX-TV 4K', 'LINE CARD OK', 'READY BGP ✓'], '#45d483', '#031d12');
      st.monMat.needsUpdate = true;
      fx.playSfx('success');
      triggerShake(0.05, 0.12);
      r3dPromptEl.textContent = 'FASE 1 (LINE CARD 100G 3D) PASS ✓ — Membuka Konsol BGP Core Router untuk Failover...';
      handoffToConfigLab(r3dBuilding, r3dWrongCount);
    }
  }
}

// --- BONUS MOUNTAIN MISSION: Full-Screen 3D Microwave BTS Antenna Pointing Simulator ---
function openFull3DBtsPointing(station) {
  ensureFull3DRenderer();
  r3dMode = 'bts_pointing';
  r3dApState = r3dRackState = r3dSfpState = r3dSpliceState = r3dLineCardState = null;
  if (r3dRefCard) r3dRefCard.visible = false;
  r3dBuilding = null;
  r3dActive = true;
  sim.setModalOpen(true);
  r3dYaw = 0.25; r3dPitch = 0.34;
  r3dCamFocus.set(0.2, 1.65, 0.0);
  r3dCamDist = 7.2;
  r3dHintEl.style.display = 'none';
  r3dClickables = [];
  while (r3dGroup.children.length > 0) r3dGroup.remove(r3dGroup.children[0]);

  setR3dStepPills(['1. Atur Azimuth (A/D)', '2. Atur Elevasi (W/S)', '3. Kunci Baut (>=92%)']);

  const matSteel = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.35, metalness: 0.78 });
  const matDish = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.26, metalness: 0.15 });

  // Vertical BTS Steel Tower Mast
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 3.6, 10), matSteel);
  mast.position.set(-0.8, 1.8, 0);
  r3dGroup.add(mast);

  // Articulated Parabolic Microwave Drum Antenna Pivot
  const dishPivot = new THREE.Group();
  dishPivot.position.set(-0.2, 2.05, 0);
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.42, 22), matDish);
  drum.rotation.z = Math.PI / 2;
  const feed = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 0.38, 12), matSteel);
  feed.rotation.z = Math.PI / 2;
  feed.position.x = 0.32;
  // Alignment Laser Beam shooting toward Target
  const laserMat = new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.78 });
  const laser = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 5.2, 8), laserMat);
  laser.rotation.z = Math.PI / 2;
  laser.position.x = 2.85;
  dishPivot.add(drum, feed, laser);
  r3dGroup.add(dishPivot);

  // Target Manhattan Skyline Receiver Ring on the Right
  const targetAz = (Math.random() - 0.5) * 0.55;
  const targetEl = (Math.random() - 0.5) * 0.38;
  const targetRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.45, 0.06, 8, 20),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
  );
  targetRing.rotation.y = Math.PI / 2;
  targetRing.position.set(
    -0.2 + Math.cos(targetAz) * Math.cos(targetEl) * 4.2,
    2.05 + Math.sin(targetEl) * 4.2,
    -Math.sin(targetAz) * Math.cos(targetEl) * 4.2
  );
  r3dGroup.add(targetRing);

  // Interactive 3D Control Buttons on Desk (Left/Right/Up/Down + Green Lock Button!)
  const makeCtrlBtn = (x, z, col, labelFn) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.24, 0.65), new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.35 }));
    m.position.set(x, 0.14, z);
    m.userData = { onClick: labelFn };
    r3dGroup.add(m);
    r3dClickables.push(m);
    return m;
  };
  makeCtrlBtn(-1.8, 2.2, 0x0ea5e9, () => adjustBtsDish(0.08, 0));
  makeCtrlBtn(-0.9, 2.2, 0x0ea5e9, () => adjustBtsDish(-0.08, 0));
  makeCtrlBtn(0.1, 2.2, 0xf59e0b, () => adjustBtsDish(0, 0.06));
  makeCtrlBtn(1.0, 2.2, 0xf59e0b, () => adjustBtsDish(0, -0.06));
  const lockBtn = makeCtrlBtn(2.3, 2.2, 0x22c55e, () => confirmBtsLock());

  r3dBtsState = {
    station,
    az: -targetAz * 0.8 + 0.32,
    el: -targetEl * 0.8 - 0.22,
    targetAz,
    targetEl,
    signalPct: 12,
    dishPivot,
    laserMat,
    lockBtn,
  };

  setR3dStepUI(1, `Kalibrasi ${station.name}: Tekan W/A/S/D atau Panah (atau klik tombol 3D) arahkan laser ke cincin biru Manhattan!`);
  r3dOverlay.classList.add('open');
}

function adjustBtsDish(dAz, dEl) {
  if (r3dMode !== 'bts_pointing' || !r3dBtsState) return;
  r3dBtsState.az = Math.max(-0.75, Math.min(0.75, r3dBtsState.az + dAz));
  r3dBtsState.el = Math.max(-0.5, Math.min(0.5, r3dBtsState.el + dEl));
  fx.playSfx('click');
}

function confirmBtsLock() {
  if (r3dMode !== 'bts_pointing' || !r3dBtsState) return;
  if (r3dBtsState.signalPct < 92) {
    fx.playSfx('error');
    r3dPromptEl.textContent = `Sinyal masih ${Math.round(r3dBtsState.signalPct)}% (butuh >= 92%)! Geser Azimuth (A/D) & Elevasi (W/S) hingga laser HIJAU!`;
    return;
  }
  fx.playSfx('success');
  const st = r3dBtsState.station;
  if (!st.calibrated) {
    st.calibrated = true;
    if (st.ringMat) st.ringMat.color.setHex(0x22c55e);
    if (st.nodeRef) {
      st.nodeRef.status = 'online';
      if (st.nodeRef.ledMat) st.nodeRef.ledMat.color.setHex(0x22c55e);
    }
    sim.stats.score += 650;
    sim.stats.toastMessage = `Misi BTS Selesai! ${st.name} LOCKED (-44 dBm) +650 PTS!`;
    sim.stats.toastTimer = 3.5;
  }
  r3dPromptEl.textContent = `MICROWAVE LINK LOCKED -44 dBm ✓ — ${st.name} tersinkron dengan Manhattan!`;
  setTimeout(closeFull3DRepair, 1550);
}

function updateFull3DBtsPointing(dt, time) {
  const st = r3dBtsState;
  st.smoothAz = st.smoothAz !== undefined ? st.smoothAz : st.az;
  st.smoothEl = st.smoothEl !== undefined ? st.smoothEl : st.el;
  st.smoothAz += (st.az - st.smoothAz) * Math.min(1, dt * 10);
  st.smoothEl += (st.el - st.smoothEl) * Math.min(1, dt * 10);
  st.dishPivot.rotation.set(0, st.smoothAz, st.smoothEl, 'YXZ');
  const err = Math.hypot(st.az - st.targetAz, st.el - st.targetEl);
  st.signalPct = Math.max(8, Math.min(100, (1.0 - err / 0.72) * 100));
  const dbm = Math.round(-92 + (st.signalPct / 100) * 48);
  const locked = st.signalPct >= 92;
  st.laserMat.color.setHex(locked ? 0x22c55e : st.signalPct >= 65 ? 0xfacc15 : 0xef4444);
  st.lockBtn.position.y = locked ? 0.2 + Math.sin(time * 7) * 0.06 : 0.14;
  if (locked) {
    r3dPromptEl.textContent = `SINYAL LOCKED ${Math.round(st.signalPct)}% (${dbm} dBm) ✓ — Klik Tombol HIJAU (kanan) atau tekan [Enter] untuk Kunci Baut!`;
  } else {
    r3dPromptEl.textContent = `Sinyal Microwave: ${Math.round(st.signalPct)}% (${dbm} dBm) — Gunakan W/A/S/D atau Panah arahkan laser ke cincin biru!`;
  }
}

// Keyboard Controls for Mountain BTS [E] Entry & 3D Antenna Pointing (WASD / Arrows / Enter)
window.addEventListener('keydown', (ev) => {
  if (r3dActive && r3dMode === 'bts_pointing' && r3dBtsState) {
    if (ev.code === 'KeyA' || ev.code === 'ArrowLeft') { adjustBtsDish(0.04, 0); ev.preventDefault(); }
    if (ev.code === 'KeyD' || ev.code === 'ArrowRight') { adjustBtsDish(-0.04, 0); ev.preventDefault(); }
    if (ev.code === 'KeyW' || ev.code === 'ArrowUp') { adjustBtsDish(0, 0.035); ev.preventDefault(); }
    if (ev.code === 'KeyS' || ev.code === 'ArrowDown') { adjustBtsDish(0, -0.035); ev.preventDefault(); }
    if (ev.code === 'Enter') { confirmBtsLock(); ev.preventDefault(); }
    return;
  }
  if (!r3dActive && !sim.isModalOpen() && ev.code === 'KeyE' && !ev.repeat) {
    if (window.__nearMountainBts && (!player || player.state.mode === 'foot')) {
      ev.preventDefault();
      openFull3DBtsPointing(window.__nearMountainBts);
    }
  }
});

  return {
    isActive: () => r3dActive,
    openCrimp: openFull3DCrimpRepair,
    openApPoe: openFull3DApPoeRepair,
    openRackPatch: openFull3DRackPatchRepair,
    openSfpFiber: openFull3DSfpFiberRepair,
    openFusionSplice: openFull3DFusionSplicerRepair,
    openLineCard: openFull3DLineCardRepair,
    openBtsPointing: openFull3DBtsPointing,
    close: closeFull3DRepair,
    tick(dt, time) {
      if (r3dActive && r3dRenderer && r3dScene && r3dCamera) {
        updateFull3DRepair(dt, time);
        r3dRenderer.render(r3dScene, r3dCamera);
      }
    },
  };
}