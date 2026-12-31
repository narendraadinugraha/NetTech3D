// repair3d/workbench-fx.js — Realistic 3D Lab Workbench Props, Procedural Hardware Textures & Particle FX
import * as THREE from 'three';

export function buildWorkbenchEnvironment(scene) {
  const envGroup = new THREE.Group();

  // Warm dark walnut workbench table underneath the ESD mat
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x261c15, roughness: 0.78, metalness: 0.08 });
  const deskTop = new THREE.Mesh(new THREE.BoxGeometry(28, 0.5, 18), woodMat);
  deskTop.position.set(0, -0.26, 0);
  deskTop.receiveShadow = true;
  envGroup.add(deskTop);

  // Brushed aluminum front desk trim
  const aluMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.82, roughness: 0.28 });
  const frontTrim = new THREE.Mesh(new THREE.BoxGeometry(28, 0.16, 0.18), aluMat);
  frontTrim.position.set(0, -0.06, 6.05);
  envGroup.add(frontTrim);

  // Articulated Studio Desk Lamp (Back-Left corner, out of click zone)
  const lampGrp = new THREE.Group();
  lampGrp.position.set(-6.6, 0, -3.9);
  const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.75, 0.16, 20), new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.7, roughness: 0.35 }));
  lampBase.position.y = 0.08;
  lampGrp.add(lampBase);
  const arm1 = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 2.8, 8), aluMat);
  arm1.position.set(0.25, 1.35, 0.2);
  arm1.rotation.z = -0.22;
  arm1.rotation.x = 0.18;
  lampGrp.add(arm1);
  const arm2 = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 2.2, 8), aluMat);
  arm2.position.set(1.05, 2.85, 0.85);
  arm2.rotation.z = -0.85;
  arm2.rotation.x = 0.35;
  lampGrp.add(arm2);
  const shade = new THREE.Mesh(new THREE.ConeGeometry(0.55, 0.65, 18, 1, true), new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.6, roughness: 0.3, side: THREE.DoubleSide }));
  shade.position.set(1.85, 3.25, 1.25);
  shade.rotation.z = -0.65;
  shade.rotation.x = 0.35;
  lampGrp.add(shade);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 12), new THREE.MeshBasicMaterial({ color: 0xfef3c7 }));
  bulb.position.set(1.9, 3.12, 1.25);
  lampGrp.add(bulb);
  envGroup.add(lampGrp);

  // Precision Screwdriver (Left edge)
  const sdGrp = new THREE.Group();
  sdGrp.position.set(-6.1, 0.14, 1.8);
  sdGrp.rotation.y = 0.32;
  const sdHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.12, 1.1, 12), new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.45 }));
  sdHandle.rotation.x = Math.PI / 2;
  const sdShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.25, 8), aluMat);
  sdShaft.rotation.x = Math.PI / 2;
  sdShaft.position.z = 1.15;
  sdGrp.add(sdHandle, sdShaft);
  envGroup.add(sdGrp);

  // Spare Cat6 Cable Spool (Back-Right corner)
  const spoolGrp = new THREE.Group();
  spoolGrp.position.set(6.5, 0, -3.5);
  const flangeMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.65 });
  const fBot = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 0.08, 22), flangeMat);
  fBot.position.y = 0.04;
  const fTop = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 0.08, 22), flangeMat);
  fTop.position.y = 0.92;
  const coil = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.76, 0.82, 22), new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.42 }));
  coil.position.y = 0.48;
  spoolGrp.add(fBot, fTop, coil);
  envGroup.add(spoolGrp);

  // Spare RJ45 Parts Tray (Right edge)
  const tray = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.18, 0.95), new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5 }));
  tray.position.set(6.3, 0.09, 0.6);
  envGroup.add(tray);
  const plugMat = new THREE.MeshStandardMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.72, roughness: 0.18 });
  for (let i = 0; i < 4; i++) {
    const plug = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.3), plugMat);
    plug.position.set(5.95 + (i % 2) * 0.42, 0.22, 0.42 + Math.floor(i / 2) * 0.38);
    plug.rotation.y = i * 0.5;
    envGroup.add(plug);
  }

  scene.add(envGroup);
  return envGroup;
}

export function makePanelTexture({ title = 'DEVICE', subtitle = '', portCount = 8, accent = '#38bdf8', bg = '#111827' }) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 508, 124);

  // Title & badge
  ctx.fillStyle = accent;
  ctx.font = 'bold 20px monospace';
  ctx.fillText(title, 18, 28);
  if (subtitle) {
    ctx.fillStyle = '#94a3b8';
    ctx.font = '14px monospace';
    ctx.fillText(subtitle, 18, 48);
  }

  // Ventilation slots on right
  ctx.fillStyle = '#030712';
  for (let v = 0; v < 6; v++) {
    ctx.fillRect(420 + v * 12, 16, 6, 36);
  }

  // Detailed RJ45 / SFP ports row
  if (portCount > 0) {
    const startX = 20;
    const step = Math.min(44, 460 / portCount);
    for (let i = 0; i < portCount; i++) {
      const px = startX + i * step;
      ctx.fillStyle = '#020617';
      ctx.fillRect(px, 68, step - 8, 34);
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 2;
      ctx.strokeRect(px, 68, step - 8, 34);
      // Gold contact pins
      ctx.fillStyle = '#eab308';
      for (let p = 0; p < 4; p++) {
        ctx.fillRect(px + 5 + p * 5, 72, 2, 8);
      }
      ctx.fillStyle = '#94a3b8';
      ctx.font = 'bold 11px monospace';
      ctx.fillText(String(i + 1), px + 8, 116);
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function makeLcdTexture(lines, accent = '#38bdf8', bg = '#04121f') {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 4;
  ctx.strokeRect(3, 3, 250, 122);
  ctx.fillStyle = accent;
  ctx.font = 'bold 20px monospace';
  lines.forEach((ln, idx) => {
    ctx.fillStyle = idx === 0 ? accent : '#e2e8f0';
    ctx.fillText(ln, 14, 34 + idx * 30);
  });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createWorkbenchParticles(scene) {
  const pool = [];
  const geo = new THREE.SphereGeometry(0.055, 6, 6);

  function spawn(pos, colorHex, count = 12, speed = 2.8, gravity = 6.5, life = 0.5, scale = 1.0) {
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 1 });
      const m = new THREE.Mesh(geo, mat);
      m.position.copy(pos);
      m.scale.setScalar(scale);
      scene.add(m);
      const a = Math.random() * Math.PI * 2;
      const spd = (0.35 + Math.random() * 0.85) * speed;
      pool.push({
        mesh: m,
        mat,
        vx: Math.cos(a) * spd,
        vy: (0.4 + Math.random() * 0.9) * speed,
        vz: Math.sin(a) * spd,
        gravity,
        age: 0,
        life: life * (0.75 + Math.random() * 0.45),
        baseScale: scale,
      });
    }
  }

  function emitSmoke(pos) {
    const mat = new THREE.MeshBasicMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.42 });
    const m = new THREE.Mesh(geo, mat);
    m.position.set(pos.x + (Math.random() - 0.5) * 0.4, pos.y, pos.z + (Math.random() - 0.5) * 0.4);
    m.scale.setScalar(2.4);
    scene.add(m);
    pool.push({
      mesh: m,
      mat,
      vx: (Math.random() - 0.5) * 0.3,
      vy: 0.85 + Math.random() * 0.45,
      vz: (Math.random() - 0.5) * 0.3,
      gravity: -0.35,
      age: 0,
      life: 1.1,
      baseScale: 2.4,
      isSmoke: true,
    });
  }

  function update(dt) {
    for (let i = pool.length - 1; i >= 0; i--) {
      const p = pool[i];
      p.age += dt;
      if (p.age >= p.life) {
        scene.remove(p.mesh);
        p.mat.dispose();
        pool.splice(i, 1);
        continue;
      }
      p.vy -= p.gravity * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      const t = p.age / p.life;
      if (p.isSmoke) {
        p.mat.opacity = 0.42 * (1 - t);
        p.mesh.scale.setScalar(p.baseScale * (1 + t * 1.6));
      } else {
        p.mat.opacity = 1 - t;
        p.mesh.scale.setScalar(p.baseScale * (1 - t * 0.5));
      }
    }
  }

  return {
    emitSparks: (pos, col = 0xfacc15, count = 14) => spawn(pos, col, count, 2.8, 7.5, 0.48, 0.9),
    emitArcFlash: (pos) => spawn(pos, 0x7dd3fc, 22, 3.6, 4.0, 0.55, 1.15),
    emitSmoke,
    update,
  };
}
