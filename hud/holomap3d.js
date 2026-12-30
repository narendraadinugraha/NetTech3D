// hud/holomap3d.js — Interactive 3D Holographic NYC Diorama Map (Three.js)
import * as THREE from 'three';

export function createHoloMap3D({ canvas, world, player, sim, onPinBuilding }) {
  let renderer = null;
  let scene = null;
  let camera = null;
  let active = false;
  let built = false;

  // Orbit state
  let yaw = 0.52;
  let pitch = 0.72;
  let dist = 128;
  let targetYaw = 0.52;
  let targetPitch = 0.72;
  let targetDist = 128;
  let dragging = false;
  let dragMoved = false;
  let lastX = 0;
  let lastY = 0;

  // Dynamic 3D refs
  const SCALE = 0.145; // Maps world coords (~-550..550) into ~-80..80 diorama units
  const missionMeshes = [];
  const nodeMeshes = [];
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let playerMarker = null;
  let vanMarker = null;
  let gpsArcLine = null;
  let hoverInfoEl = null;
  let hoveredBuilding = null;

  function toHolo(x, z, y = 0) {
    return new THREE.Vector3(x * SCALE, y, z * SCALE);
  }

  function init() {
    if (built || !canvas) return;
    built = true;

    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.2;

    scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x050912, 0.0032);

    camera = new THREE.PerspectiveCamera(42, 16 / 10, 1, 600);

    // Studio Holographic Lighting
    scene.add(new THREE.AmbientLight(0x94c5ff, 0.65));
    const keyLight = new THREE.DirectionalLight(0x38bdf8, 1.4);
    keyLight.position.set(60, 110, 45);
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight(0xfacc15, 0.7);
    rimLight.position.set(-70, 50, -60);
    scene.add(rimLight);

    // Holographic Table Base & Cyber Grid
    const baseGeo = new THREE.CylinderGeometry(118, 122, 2.2, 64);
    const baseMat = new THREE.MeshStandardMaterial({
      color: 0x060b14,
      metalness: 0.7,
      roughness: 0.35,
    });
    const baseMesh = new THREE.Mesh(baseGeo, baseMat);
    baseMesh.position.y = -2.0;
    scene.add(baseMesh);

    // Glowing outer holographic rim ring
    const rimGeo = new THREE.RingGeometry(115, 117.5, 96);
    const rimMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
    });
    const rimRing = new THREE.Mesh(rimGeo, rimMat);
    rimRing.rotation.x = -Math.PI / 2;
    rimRing.position.y = -0.82;
    scene.add(rimRing);

    const grid = new THREE.GridHelper(210, 42, 0x0ea5e9, 0x0f253d);
    grid.position.y = -0.78;
    grid.material.transparent = true;
    grid.material.opacity = 0.38;
    scene.add(grid);

    // Water plane (Hudson & East River)
    const waterMesh = new THREE.Mesh(
      new THREE.CircleGeometry(114, 64),
      new THREE.MeshStandardMaterial({
        color: 0x071a2f,
        metalness: 0.65,
        roughness: 0.22,
        transparent: true,
        opacity: 0.92,
      })
    );
    waterMesh.rotation.x = -Math.PI / 2;
    waterMesh.position.y = -0.65;
    scene.add(waterMesh);

    // Landmass Slabs (Manhattan, NJ, Brooklyn/Queens, Bronx)
    const landMat = new THREE.MeshStandardMaterial({
      color: 0x0d1726,
      metalness: 0.35,
      roughness: 0.6,
    });
    const addLand = (x1, z1, x2, z2, h = 0.9, col = null) => {
      const w = Math.abs(x2 - x1) * SCALE;
      const d = Math.abs(z2 - z1) * SCALE;
      const cx = ((x1 + x2) * 0.5) * SCALE;
      const cz = ((z1 + z2) * 0.5) * SCALE;
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(w, h, d),
        col ? new THREE.MeshStandardMaterial({ color: col, roughness: 0.7, metalness: 0.15 }) : landMat
      );
      mesh.position.set(cx, -0.65 + h * 0.5, cz);
      scene.add(mesh);
      const edges = new THREE.LineSegments(
        new THREE.EdgesGeometry(mesh.geometry),
        new THREE.LineBasicMaterial({ color: 0x1e4068, transparent: true, opacity: 0.55 })
      );
      edges.position.copy(mesh.position);
      scene.add(edges);
    };

    // Manhattan Island
    addLand(-130, -245, 130, 245, 1.0);
    // Central Park Emerald Relief
    addLand(-42, -98, 42, -8, 1.25, 0x0f3b2e);
    // New Jersey West Bank
    addLand(-540, -340, -210, 290, 1.0);
    // Brooklyn & Queens East Bank
    addLand(210, -260, 440, 280, 1.0);
    // Bronx North
    addLand(-150, -450, 240, -270, 1.0);

    // 3D Mountain Peaks (Bear Mountain & Palisades Summit)
    const mtnMat = new THREE.MeshStandardMaterial({
      color: 0x12263a,
      roughness: 0.75,
      metalness: 0.2,
      flatShading: true,
    });
    const mtnWireMat = new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.28 });
    const addPeak = (wx, wz, r, h) => {
      const geo = new THREE.ConeGeometry(r * SCALE, h * SCALE, 7);
      const m = new THREE.Mesh(geo, mtnMat);
      m.position.set(wx * SCALE, h * SCALE * 0.5, wz * SCALE);
      scene.add(m);
      const w = new THREE.LineSegments(new THREE.WireframeGeometry(geo), mtnWireMat);
      w.position.copy(m.position);
      scene.add(w);
    };
    addPeak(-32, -546, 95, 76);   // Bear Mountain
    addPeak(-492, -108, 82, 62);  // Palisades Summit

    // Bridges connecting islands
    const bridgeMat = new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.55 });
    const addBridge = (x1, z1, x2, z2) => {
      const p1 = toHolo(x1, z1, 0.85);
      const p2 = toHolo(x2, z2, 0.85);
      const len = p1.distanceTo(p2);
      const bar = new THREE.Mesh(new THREE.BoxGeometry(len, 0.35, 1.3), bridgeMat);
      bar.position.copy(p1).lerp(p2, 0.5);
      bar.lookAt(p2);
      bar.rotateY(Math.PI / 2);
      scene.add(bar);
    };
    addBridge(-215, 0, -128, 0);    // West NJ Bridge
    addBridge(128, 120, 215, 120);  // Brooklyn Bridge
    addBridge(128, -90, 215, -90);  // Queensboro Bridge
    addBridge(0, -242, 0, -275);    // Bronx Bridge

    // Extrude real city building footprints as translucent architectural blocks (InstancedMesh for 60 FPS!)
    const fps = world.buildingFootprints || [];
    if (fps.length > 0) {
      const boxGeo = new THREE.BoxGeometry(1, 1, 1);
      const bMat = new THREE.MeshStandardMaterial({
        color: 0x172b46,
        emissive: 0x061426,
        metalness: 0.5,
        roughness: 0.35,
        transparent: true,
        opacity: 0.82,
      });
      const inst = new THREE.InstancedMesh(boxGeo, bMat, fps.length);
      const dummy = new THREE.Object3D();
      fps.forEach((fp, i) => {
        const w = Math.max(0.9, (fp.w || 14) * SCALE);
        const d = Math.max(0.9, (fp.d || 14) * SCALE);
        const h = Math.max(1.2, Math.min(12.5, (fp.h || 22) * SCALE * 0.95));
        dummy.position.set(fp.x * SCALE, 0.35 + h * 0.5, fp.z * SCALE);
        dummy.scale.set(w, h, d);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
      });
      inst.instanceMatrix.needsUpdate = true;
      scene.add(inst);
    }

    // Interactive Mission Building Beacons (Hover + Click to Lock GPS!)
    for (const b of world.buildings) {
      const grp = new THREE.Group();
      const pos = toHolo(b.doorPos.x, b.doorPos.z, 0.5);
      grp.position.copy(pos);

      const pillarMat = new THREE.MeshBasicMaterial({
        color: 0xfacc15,
        transparent: true,
        opacity: 0.42,
        side: THREE.DoubleSide,
      });
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 1.35, 16, 12, 1, true), pillarMat);
      pillar.position.y = 8.0;
      grp.add(pillar);

      const diamondMat = new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        emissive: 0xfacc15,
        emissiveIntensity: 0.85,
        roughness: 0.2,
        metalness: 0.4,
      });
      const diamond = new THREE.Mesh(new THREE.OctahedronGeometry(2.1, 0), diamondMat);
      diamond.position.y = 14.5;
      diamond.userData = { building: b };
      grp.add(diamond);

      const ringMat = new THREE.MeshBasicMaterial({
        color: 0xfacc15,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
      });
      const ring = new THREE.Mesh(new THREE.RingGeometry(2.2, 3.0, 24), ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.25;
      grp.add(ring);

      // Invisible larger hitbox for easy clicking
      const hit = new THREE.Mesh(
        new THREE.CylinderGeometry(3.8, 3.8, 18, 10),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      hit.position.y = 9;
      hit.userData = { building: b };
      grp.add(hit);

      scene.add(grp);
      missionMeshes.push({ building: b, grp, pillar, pillarMat, diamond, diamondMat, ring, ringMat, hit });
    }

    // Outdoor Nodes & Mountain BTS Microwave Link Arcs
    const manhattanHub = toHolo(0, -10, 6.5);
    const drawArc = (fromVec, toVec, colorHex) => {
      const mid = fromVec.clone().lerp(toVec, 0.5);
      mid.y += fromVec.distanceTo(toVec) * 0.24;
      const curve = new THREE.QuadraticBezierCurve3(fromVec, mid, toVec);
      const pts = curve.getPoints(28);
      const geo = new THREE.BufferGeometry().setFromPoints(pts);
      const mat = new THREE.LineBasicMaterial({ color: colorHex, transparent: true, opacity: 0.5 });
      scene.add(new THREE.Line(geo, mat));
    };

    if (world.mountainBtsStations) {
      for (const st of world.mountainBtsStations) {
        const p = toHolo(st.pos.x, st.pos.z, 9.5);
        const orb = new THREE.Mesh(
          new THREE.SphereGeometry(1.5, 12, 12),
          new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
        );
        orb.position.copy(p);
        scene.add(orb);
        drawArc(p, manhattanHub, 0x38bdf8);
      }
    }

    for (const n of world.nodes || []) {
      const p = toHolo(n.position.x, n.position.z, 1.5);
      const dotMat = new THREE.MeshBasicMaterial({ color: 0xfb7185 });
      const dot = new THREE.Mesh(new THREE.SphereGeometry(0.95, 10, 10), dotMat);
      dot.position.copy(p);
      scene.add(dot);
      nodeMeshes.push({ node: n, dot, dotMat });
    }

    // Live Player Marker (Glowing White/Cyan Arrow Cone)
    playerMarker = new THREE.Group();
    const pCone = new THREE.Mesh(
      new THREE.ConeGeometry(1.6, 3.8, 4),
      new THREE.MeshBasicMaterial({ color: 0xffffff })
    );
    pCone.rotation.x = Math.PI;
    pCone.position.y = 4.6;
    playerMarker.add(pCone);
    const pRing = new THREE.Mesh(
      new THREE.RingGeometry(1.7, 2.4, 24),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide })
    );
    pRing.rotation.x = -Math.PI / 2;
    pRing.position.y = 0.3;
    playerMarker.add(pRing);
    scene.add(playerMarker);

    // Live Service Van Marker
    vanMarker = new THREE.Mesh(
      new THREE.BoxGeometry(2.1, 1.3, 3.4),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
    );
    scene.add(vanMarker);

    // Dynamic GPS Arc from Player -> Active Target
    const gpsGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 1, 0)]);
    gpsArcLine = new THREE.Line(
      gpsGeo,
      new THREE.LineBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.9 })
    );
    scene.add(gpsArcLine);

    hoverInfoEl = document.getElementById('holomap-hover');

    // Orbit + Click Raycasting Controls
    canvas.addEventListener('pointerdown', (ev) => {
      dragging = true;
      dragMoved = false;
      lastX = ev.clientX;
      lastY = ev.clientY;
    });
    window.addEventListener('pointermove', (ev) => {
      if (!active) return;
      if (dragging) {
        const dx = ev.clientX - lastX;
        const dy = ev.clientY - lastY;
        if (Math.hypot(dx, dy) > 4) dragMoved = true;
        targetYaw -= dx * 0.0065;
        targetPitch = Math.max(0.28, Math.min(1.38, targetPitch + dy * 0.0055));
        lastX = ev.clientX;
        lastY = ev.clientY;
      } else {
        updateHover(ev);
      }
    });
    window.addEventListener('pointerup', (ev) => {
      if (!active) return;
      if (dragging && !dragMoved) {
        const hitB = pickBuilding(ev);
        if (hitB && onPinBuilding) onPinBuilding(hitB);
      }
      dragging = false;
    });
    canvas.addEventListener('wheel', (ev) => {
      if (!active) return;
      ev.preventDefault();
      targetDist = Math.max(58, Math.min(205, targetDist + ev.deltaY * 0.09));
    }, { passive: false });
  }

  function pickBuilding(ev) {
    if (!camera || !canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (ev.clientX < rect.left || ev.clientX > rect.right || ev.clientY < rect.top || ev.clientY > rect.bottom) return null;
    pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const targets = missionMeshes.map((m) => m.hit);
    const hits = raycaster.intersectObjects(targets, false);
    return hits.length > 0 ? hits[0].object.userData.building : null;
  }

  function updateHover(ev) {
    const b = pickBuilding(ev);
    hoveredBuilding = b;
    canvas.style.cursor = b ? 'pointer' : (dragging ? 'grabbing' : 'grab');
    if (hoverInfoEl) {
      if (b) {
        const isFault = b.status === 'fault';
        hoverInfoEl.style.opacity = '1';
        hoverInfoEl.innerHTML = `<strong style="color:${isFault ? '#facc15' : '#45d483'}">${b.name}</strong> · ${b.levelLabel} · ${isFault ? 'KLIK UNTUK KUNCI GPS' : 'ONLINE ✓'}`;
      } else {
        hoverInfoEl.style.opacity = '0.7';
        hoverInfoEl.textContent = 'Seret untuk putar 360° • Scroll untuk Zoom • Klik beacon gedung untuk kunci GPS';
      }
    }
  }

  function resize() {
    if (!renderer || !camera || !canvas) return;
    const w = Math.max(320, canvas.clientWidth || 720);
    const h = Math.max(220, canvas.clientHeight || 420);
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

  function tick(dt, time) {
    if (!active || !renderer || !scene || !camera) return;

    // Gentle idle turntable orbit when not dragging
    if (!dragging) targetYaw += dt * 0.08;
    yaw += (targetYaw - yaw) * Math.min(1, dt * 8);
    pitch += (targetPitch - pitch) * Math.min(1, dt * 8);
    dist += (targetDist - dist) * Math.min(1, dt * 8);

    camera.position.set(
      Math.sin(yaw) * Math.cos(pitch) * dist,
      Math.sin(pitch) * dist + 4,
      Math.cos(yaw) * Math.cos(pitch) * dist
    );
    camera.lookAt(0, 2, -6);

    // Animate Mission Beacons
    const pinnedId = sim.stats.pinnedBuildingId;
    for (const m of missionMeshes) {
      const isFault = m.building.status === 'fault';
      const isHovered = hoveredBuilding === m.building;
      const isPinned = pinnedId === m.building.id;
      const col = isFault ? (isPinned ? 0x38bdf8 : 0xfacc15) : 0x45d483;
      m.pillarMat.color.setHex(col);
      m.diamondMat.color.setHex(col);
      m.diamondMat.emissive.setHex(col);
      m.ringMat.color.setHex(col);
      m.diamond.rotation.y = time * 2.2;
      m.diamond.position.y = 14.5 + Math.sin(time * 3.5 + m.grp.position.x) * 1.1;
      const s = isHovered ? 1.45 : isPinned ? 1.25 : 1.0;
      m.diamond.scale.setScalar(s);
      const pulse = 1 + Math.sin(time * 4) * 0.18;
      m.ring.scale.setScalar(isFault ? pulse : 0.85);
      m.pillarMat.opacity = isFault ? (isHovered ? 0.68 : 0.38) : 0.15;
    }

    // Update Outdoor Node status colors
    for (const nm of nodeMeshes) {
      nm.dotMat.color.setHex(nm.node.status === 'online' ? 0x45d483 : 0xfb7185);
    }

    // Update Player & Van live positions
    const pPos = player.getActivePosition();
    const pHolo = toHolo(pPos.x, pPos.z, 0.7);
    playerMarker.position.copy(pHolo);
    playerMarker.children[0].position.y = 4.8 + Math.sin(time * 5) * 0.5;

    const vPos = player.state.vanPos;
    vanMarker.position.copy(toHolo(vPos.x, vPos.z, 1.2));
    vanMarker.rotation.y = player.state.vanYaw || 0;

    // Update GPS Trajectory Arc
    if (sim.stats.activeTargetPos) {
      const tHolo = toHolo(sim.stats.activeTargetPos.x, sim.stats.activeTargetPos.z, 2.0);
      const mid = pHolo.clone().lerp(tHolo, 0.5);
      mid.y += Math.max(8, pHolo.distanceTo(tHolo) * 0.28);
      const curve = new THREE.QuadraticBezierCurve3(pHolo.clone().setY(2.2), mid, tHolo);
      gpsArcLine.geometry.setFromPoints(curve.getPoints(32));
      gpsArcLine.visible = true;
    } else {
      gpsArcLine.visible = false;
    }

    renderer.render(scene, camera);
  }

  window.addEventListener('resize', () => { if (active) resize(); });

  return { setOpen, tick, isActive: () => active };
}
