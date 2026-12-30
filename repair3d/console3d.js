// repair3d/console3d.js — Full 3D Interactive Network Console for All 6 Levels (0% 2D HTML Forms!)
import * as THREE from 'three';

function makeCanvasLabel(text, sub = '', bg = '#0f172a', border = '#38bdf8', fg = '#f8fafc', w = 320, h = 112) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = border;
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, w - 6, h - 6);
  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = sub ? 'bold 26px monospace' : 'bold 30px monospace';
  ctx.fillText(text, w / 2, sub ? h * 0.38 : h * 0.5);
  if (sub) {
    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 18px monospace';
    ctx.fillText(sub, w / 2, h * 0.72);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeDynamicScreen(w = 512, h = 320) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return { canvas, ctx, tex };
}

function drawTerminalScreen(scr, header, lines, statusText, statusColor = '#facc15') {
  const { ctx, canvas, tex } = scr;
  const w = canvas.width, h = canvas.height;
  ctx.fillStyle = '#060c18';
  ctx.fillRect(0, 0, w, h);
  // Header bar
  ctx.fillStyle = '#0e1d36';
  ctx.fillRect(0, 0, w, 46);
  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 20px monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(header, 18, 24);
  // Status pill
  ctx.fillStyle = statusColor;
  ctx.textAlign = 'right';
  ctx.font = 'bold 18px monospace';
  ctx.fillText(statusText, w - 16, 24);
  // Scanlines & CLI text
  ctx.textAlign = 'left';
  ctx.font = 'bold 19px monospace';
  lines.forEach((ln, idx) => {
    ctx.fillStyle = ln.startsWith('✓') ? '#45d483' : ln.startsWith('!') ? '#fb7185' : ln.startsWith('>') ? '#38bdf8' : '#e2e8f0';
    ctx.fillText(ln, 18, 76 + idx * 32);
  });
  ctx.strokeStyle = 'rgba(56,189,248,0.45)';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, w - 4, h - 4);
  tex.needsUpdate = true;
}

function buildToughbook3D(group, pos, rotY, scr) {
  const laptop = new THREE.Group();
  laptop.position.copy(pos);
  laptop.rotation.y = rotY;

  const ruggedMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.45, roughness: 0.48 });
  const rubberMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.85, metalness: 0.1 });
  const keyMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.6 });
  const accentMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });

  // Base deck
  const base = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.18, 1.85), ruggedMat);
  base.position.y = 0.09;
  laptop.add(base);
  // Keyboard bed + glowing cyan power bar
  const kb = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.04, 1.05), keyMat);
  kb.position.set(0, 0.19, -0.1);
  laptop.add(kb);
  const pwr = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.03, 0.06), accentMat);
  pwr.position.set(0.85, 0.2, -0.78);
  laptop.add(pwr);
  // Hinged Screen Lid angled toward camera
  const lid = new THREE.Group();
  lid.position.set(0, 0.18, -0.9);
  lid.rotation.x = -0.34;
  const lidFrame = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.72, 0.12), rubberMat);
  lidFrame.position.set(0, 0.86, 0);
  lid.add(lidFrame);
  const screenMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(2.38, 1.5),
    new THREE.MeshBasicMaterial({ map: scr.tex })
  );
  screenMesh.position.set(0, 0.86, 0.065);
  lid.add(screenMesh);
  laptop.add(lid);

  group.add(laptop);
  return laptop;
}

function make3DButton(group, clickables, { x, y, z, w = 1.45, h = 0.22, d = 0.64, text, sub = '', bg = '#0f172a', border = '#38bdf8', fg = '#f8fafc', onClick }) {
  const btnGrp = new THREE.Group();
  btnGrp.position.set(x, y, z);

  const baseMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.45, roughness: 0.4 });
  const base = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), baseMat);
  base.position.y = h * 0.5;
  btnGrp.add(base);

  const topTex = makeCanvasLabel(text, sub, bg, border, fg);
  const topMat = new THREE.MeshBasicMaterial({ map: topTex });
  const top = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.94, d * 0.88), topMat);
  top.rotation.x = -Math.PI / 2;
  top.position.y = h + 0.008;
  btnGrp.add(top);

  const setVisual = (nText, nSub, nBg, nBorder, nFg = '#f8fafc') => {
    topMat.map.dispose();
    topMat.map = makeCanvasLabel(nText, nSub, nBg, nBorder, nFg);
    topMat.needsUpdate = true;
  };

  const trigger = () => {
    btnGrp.position.y = y - 0.05;
    setTimeout(() => { btnGrp.position.y = y; }, 110);
    if (onClick) onClick();
  };
  btnGrp.userData = { onClick: trigger };
  group.add(btnGrp);
  clickables.push(btnGrp);
  return { group: btnGrp, setVisual, baseY: y };
}

function make3DCable(group, pts, colorHex, radius = 0.055) {
  const curve = new THREE.CatmullRomCurve3(pts);
  const mat = new THREE.MeshStandardMaterial({
    color: colorHex,
    emissive: colorHex,
    emissiveIntensity: 0.28,
    roughness: 0.35,
  });
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 32, radius, 10, false), mat);
  group.add(mesh);
  return { curve, mesh, mat };
}

export function buildFull3DConsole({ building, group, clickables, setPrompt, setSteps, playSfx, onPass }) {
  const issue = building.issueType;
  let extraWrongs = 0;
  let solved = false;
  const sfx = (k) => { if (playSfx) playSfx(k); };

  const scr = makeDynamicScreen(512, 320);
  const chassisMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.65, roughness: 0.32 });
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.72, roughness: 0.35 });

  let updateFn = () => {};
  let hintText = '';

  const succeed = (msg) => {
    if (solved) return;
    solved = true;
    sfx('success');
    setPrompt(msg);
    setTimeout(() => onPass(building, extraWrongs), 1550);
  };

  // ============================================================================
  // LEVEL 1: SEKOLAH MANHATTAN — 3D IPv4 WORKSTATION + LIVE 3D ICMP PING PACKET
  // ============================================================================
  if (issue === 'cable_t568b') {
    let selIp = '169.254.42.19';
    let selSub = '/16';
    let selGw = 'NONE';
    let pingAnim = 0;
    let pingOk = false;

    setSteps(['✓ 1. Crimping 3D', '2. Pilih IP 192.168.10.x', '3. Subnet /24 & GW', '4. Tekan PING 3D'], 1);
    setPrompt('FASE 2 (KONSOL 3D) — Klik tombol IPv4 192.168.10.25, Subnet /24, & Gateway 192.168.10.1 di meja 3D lalu klik PING!');
    hintText = 'Klik tombol 3D [192.168.10.25], [SUBNET /24], dan [GW 192.168.10.1] lalu tekan tombol hijau [PING TEST]!';

    buildToughbook3D(group, new THREE.Vector3(-1.85, 0, -1.05), 0.24, scr);

    // Mini 3D School Switch + Gateway Router on Right
    const sw = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.55, 1.35), chassisMat);
    sw.position.set(2.15, 0.28, -1.15);
    group.add(sw);
    const swLedMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
    const swLed = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.1, 0.06), swLedMat);
    swLed.position.set(2.15, 0.36, -0.46);
    group.add(swLed);

    const cable = make3DCable(group, [
      new THREE.Vector3(-0.6, 0.14, -1.0),
      new THREE.Vector3(0.25, 0.35, -0.45),
      new THREE.Vector3(1.15, 0.3, -0.9),
    ], 0x0ea5e9);

    const pktOrb = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 12, 12),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
    );
    pktOrb.visible = false;
    group.add(pktOrb);

    const refresh = () => {
      const ok = selIp === '192.168.10.25' && selSub === '/24' && selGw === '192.168.10.1';
      drawTerminalScreen(scr, 'SCHOOL-PC-01 · IPv4 3D', [
        `> IPv4 Addr : ${selIp}`,
        `> Subnet    : ${selSub === '/24' ? '255.255.255.0 (/24)' : '255.255.0.0 (/16)'}`,
        `> Gateway   : ${selGw}`,
        '',
        pingOk ? '✓ Reply 192.168.10.1: time=2ms' : (ok ? '> Siap! Tekan tombol 3D PING TEST' : '! APIPA / Subnet belum cocok'),
      ], pingOk ? 'ONLINE ✓' : 'CONFIG', pingOk ? '#45d483' : '#facc15');
    };
    refresh();

    const bIp1 = make3DButton(group, clickables, {
      x: -2.4, y: 0, z: 1.05, w: 1.85, text: '169.254.42.19', sub: 'APIPA (Lama)', border: '#ef4444',
      onClick: () => { sfx('click'); selIp = '169.254.42.19'; syncBtns(); refresh(); },
    });
    const bIp2 = make3DButton(group, clickables, {
      x: -0.35, y: 0, z: 1.05, w: 1.95, text: '192.168.10.25', sub: 'IP LAN Sekolah', border: '#38bdf8',
      onClick: () => { sfx('click'); selIp = '192.168.10.25'; syncBtns(); refresh(); },
    });
    const bSub = make3DButton(group, clickables, {
      x: 1.75, y: 0, z: 1.05, w: 1.75, text: 'SUBNET /16', sub: 'Klik → /24', border: '#facc15',
      onClick: () => { sfx('click'); selSub = selSub === '/24' ? '/16' : '/24'; syncBtns(); refresh(); },
    });
    const bGw = make3DButton(group, clickables, {
      x: -1.35, y: 0, z: 2.0, w: 2.1, text: 'GW: KOSONG', sub: 'Klik → 192.168.10.1', border: '#facc15',
      onClick: () => { sfx('click'); selGw = selGw === '192.168.10.1' ? 'NONE' : '192.168.10.1'; syncBtns(); refresh(); },
    });
    const bPing = make3DButton(group, clickables, {
      x: 1.25, y: 0, z: 2.0, w: 2.2, text: '▶ PING TEST 3D', sub: 'Uji Paket ICMP', bg: '#052e16', border: '#45d483', fg: '#86efac',
      onClick: () => {
        if (selIp !== '192.168.10.25') { extraWrongs++; sfx('error'); setPrompt('IP masih APIPA! Klik tombol 3D [192.168.10.25] dulu!'); return; }
        if (selSub !== '/24') { extraWrongs++; sfx('error'); setPrompt('Subnet masih /16! Klik tombol 3D [SUBNET /16] agar jadi /24!'); return; }
        if (selGw !== '192.168.10.1') { extraWrongs++; sfx('error'); setPrompt('Gateway kosong! Klik tombol 3D [GW] agar jadi 192.168.10.1!'); return; }
        pingAnim = 0.01;
        pingOk = true;
        swLedMat.color.setHex(0x45d483);
        refresh();
        succeed('PING 192.168.10.1 REPLY 2ms ✓ — Sekolah Manhattan ONLINE!');
      },
    });

    const syncBtns = () => {
      bIp1.setVisual('169.254.42.19', 'APIPA', selIp === '169.254.42.19' ? '#450a0a' : '#0f172a', selIp === '169.254.42.19' ? '#ef4444' : '#334155');
      bIp2.setVisual('192.168.10.25', selIp === '192.168.10.25' ? 'TERPILIH ✓' : 'IP Sekolah', selIp === '192.168.10.25' ? '#082f49' : '#0f172a', selIp === '192.168.10.25' ? '#45d483' : '#38bdf8');
      bSub.setVisual(`SUBNET ${selSub}`, selSub === '/24' ? '255.255.255.0 ✓' : 'Klik → /24', selSub === '/24' ? '#052e16' : '#0f172a', selSub === '/24' ? '#45d483' : '#facc15');
      bGw.setVisual(selGw === '192.168.10.1' ? 'GW 192.168.10.1' : 'GW: KOSONG', selGw === '192.168.10.1' ? 'AKTIF ✓' : 'Klik Isi Gateway', selGw === '192.168.10.1' ? '#052e16' : '#0f172a', selGw === '192.168.10.1' ? '#45d483' : '#facc15');
    };
    syncBtns();

    updateFn = (dt, time) => {
      bPing.group.position.y = (selIp === '192.168.10.25' && selSub === '/24' && selGw === '192.168.10.1') ? Math.sin(time * 6) * 0.05 + 0.04 : 0;
      if (pingAnim > 0) {
        pingAnim += dt * 1.4;
        pktOrb.visible = true;
        const u = Math.abs(Math.sin(pingAnim * Math.PI));
        pktOrb.position.copy(cable.curve.getPointAt(u));
      }
    };

  // ============================================================================
  // LEVEL 2: KAFE SOHO — 3D WI-FI SPECTRUM BARS + 3D DHCP PHYSICAL TOGGLE
  // ============================================================================
  } else if (issue === 'dhcp_gateway') {
    let selCh = 6;
    let dhcpOn = false;

    setSteps(['✓ 1. PoE & Antena 3D', '2. Pilih Channel Bersih', '3. Saklar DHCP ON', '4. Terapkan 3D'], 1);
    setPrompt('FASE 2 (SPECTRUM 3D) — Channel 6 merah penuh interferensi! Klik Channel 1 atau 11, lalu nyalakan Saklar DHCP ON!');
    hintText = 'Klik balok Channel 1 atau Channel 11 yang hijau, lalu klik Saklar [DHCP: OFF] jadi ON, terakhir tekan [TERAPKAN]!';

    buildToughbook3D(group, new THREE.Vector3(-2.1, 0, -1.05), 0.28, scr);

    // 3D Floating Spectrum Bars for Ch 1, Ch 6 (Red tall), Ch 11
    const bars = [
      { ch: 1, x: 0.7, h: 0.75, col: 0x45d483 },
      { ch: 6, x: 1.75, h: 2.15, col: 0xef4444 },
      { ch: 11, x: 2.8, h: 0.65, col: 0x38bdf8 },
    ];
    const barMeshes = [];
    for (const b of bars) {
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(0.68, b.h, 0.68),
        new THREE.MeshStandardMaterial({ color: b.col, emissive: b.col, emissiveIntensity: 0.45, roughness: 0.25 })
      );
      m.position.set(b.x, b.h * 0.5, -1.1);
      m.userData = {
        onClick: () => {
          sfx('click');
          selCh = b.ch;
          syncUI();
        },
      };
      group.add(m);
      clickables.push(m);
      barMeshes.push({ mesh: m, data: b });
    }

    // Physical 3D DHCP Toggle Switch Lever
    const swBox = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.26, 0.8), darkMetal);
    swBox.position.set(1.75, 0.13, 0.45);
    group.add(swBox);
    const lever = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.08, 0.65, 10),
      new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0x7f1d1d })
    );
    lever.position.set(1.75, 0.42, 0.45);
    lever.rotation.z = 0.55;
    lever.userData = { onClick: () => { sfx('click'); dhcpOn = !dhcpOn; syncUI(); } };
    group.add(lever);
    clickables.push(lever);

    const bCh1 = make3DButton(group, clickables, { x: -2.1, y: 0, z: 1.35, w: 1.45, text: 'CH 1', sub: 'Bersih 12%', border: '#45d483', onClick: () => { sfx('click'); selCh = 1; syncUI(); } });
    const bCh6 = make3DButton(group, clickables, { x: -0.5, y: 0, z: 1.35, w: 1.45, text: 'CH 6', sub: 'PENUH 95%!', border: '#ef4444', onClick: () => { sfx('click'); selCh = 6; syncUI(); } });
    const bCh11 = make3DButton(group, clickables, { x: 1.1, y: 0, z: 1.35, w: 1.45, text: 'CH 11', sub: 'Bersih 9%', border: '#38bdf8', onClick: () => { sfx('click'); selCh = 11; syncUI(); } });
    const bDhcp = make3DButton(group, clickables, { x: -1.1, y: 0, z: 2.25, w: 2.1, text: 'DHCP: OFF', sub: 'Klik Nyalakan', bg: '#450a0a', border: '#ef4444', onClick: () => { sfx('click'); dhcpOn = !dhcpOn; syncUI(); } });
    const bApply = make3DButton(group, clickables, {
      x: 1.5, y: 0, z: 2.25, w: 2.1, text: '✓ TERAPKAN', sub: 'Sync 18 Klien', bg: '#052e16', border: '#45d483', fg: '#86efac',
      onClick: () => {
        if (selCh === 6) { extraWrongs++; sfx('error'); setPrompt('Channel 6 masih padat interferensi! Pilih Channel 1 atau Channel 11!'); return; }
        if (!dhcpOn) { extraWrongs++; sfx('error'); setPrompt('Saklar DHCP masih OFF! Klik Saklar DHCP / Tuas 3D agar ON!'); return; }
        succeed(`WI-FI CH ${selCh} BERSIH & DHCP ON ✓ — Kafe SoHo ONLINE!`);
      },
    });

    const syncUI = () => {
      lever.rotation.z = dhcpOn ? -0.55 : 0.55;
      lever.material.color.setHex(dhcpOn ? 0x45d483 : 0xef4444);
      bCh1.setVisual('CH 1', selCh === 1 ? 'AKTIF ✓' : 'Bersih 12%', selCh === 1 ? '#052e16' : '#0f172a', selCh === 1 ? '#45d483' : '#334155');
      bCh6.setVisual('CH 6', 'Interferensi!', selCh === 6 ? '#450a0a' : '#0f172a', selCh === 6 ? '#ef4444' : '#334155');
      bCh11.setVisual('CH 11', selCh === 11 ? 'AKTIF ✓' : 'Bersih 9%', selCh === 11 ? '#082f49' : '#0f172a', selCh === 11 ? '#38bdf8' : '#334155');
      bDhcp.setVisual(dhcpOn ? 'DHCP: ON ✓' : 'DHCP: OFF', dhcpOn ? 'Pool .10-.200' : 'Klik Nyalakan', dhcpOn ? '#052e16' : '#450a0a', dhcpOn ? '#45d483' : '#ef4444');
      drawTerminalScreen(scr, 'SOHO-AP · 3D SPECTRUM', [
        `> Radio 2.4GHz : Channel ${selCh}`,
        `> Noise Floor  : ${selCh === 6 ? '95% INTERFERENSI!' : '10% BERSIH ✓'}`,
        `> DHCP Server  : ${dhcpOn ? 'ENABLED (18 Klien)' : 'DISABLED'}`,
        '',
        selCh !== 6 && dhcpOn ? '✓ Siap! Tekan TERAPKAN 3D' : '! Pindah Channel & Nyalakan DHCP',
      ], selCh !== 6 && dhcpOn ? 'READY ✓' : 'FAULT', selCh !== 6 && dhcpOn ? '#45d483' : '#fb7185');
    };
    syncUI();

    updateFn = (dt, time) => {
      for (const bm of barMeshes) {
        const active = bm.data.ch === selCh;
        const pulse = active ? 1 + Math.sin(time * 7) * 0.1 : 1;
        bm.mesh.scale.y = bm.data.ch === 6 && selCh !== 6 ? 0.45 : pulse;
      }
      bApply.group.position.y = (selCh !== 6 && dhcpOn) ? Math.sin(time * 6) * 0.05 + 0.04 : 0;
    };

  // ============================================================================
  // LEVEL 3: KANTOR MIDTOWN — 3D MANAGED SWITCH + BROADCAST STORM + CONSOLE CABLE
  // ============================================================================
  } else if (issue === 'ip_conflict') {
    let consolePlugged = false;
    let stpOn = false;

    setSteps(['✓ 1. Cabut Loop 3D', '2. Colok Kabel Console', '3. Aktifkan Rapid-PVST', '4. Simpan Config'], 1);
    setPrompt('FASE 2 (SWITCH 3D) — Klik Kabel Console Biru untuk mencolok ke Switch, lalu aktifkan Rapid-PVST STP!');
    hintText = '1) Klik tombol [COLOK CONSOLE] atau kabel biru, 2) Klik [STP RAPID-PVST], 3) Klik [SIMPAN CONFIG]!';

    buildToughbook3D(group, new THREE.Vector3(-2.1, 0, -1.0), 0.28, scr);

    // 3D 24-Port Managed Switch with 10 Live LEDs
    const sw = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.62, 1.45), chassisMat);
    sw.position.set(1.85, 0.31, -1.1);
    group.add(sw);
    const portLeds = [];
    for (let i = 0; i < 10; i++) {
      const lMat = new THREE.MeshBasicMaterial({ color: i === 7 ? 0xef4444 : 0x45d483 });
      const led = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.08), lMat);
      led.position.set(0.55 + i * 0.28, 0.38, -0.36);
      group.add(led);
      portLeds.push({ mat: lMat, idx: i });
    }

    // Orbiting Red Broadcast Storm Sparks above Switch (vanish when STP enabled!)
    const stormOrbs = [];
    for (let i = 0; i < 6; i++) {
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
      group.add(orb);
      stormOrbs.push(orb);
    }

    // Blue Console Cable
    const cCable = make3DCable(group, [
      new THREE.Vector3(-0.8, 0.15, -0.9),
      new THREE.Vector3(-0.1, 0.55, -0.2),
      new THREE.Vector3(0.42, 0.32, -0.38),
    ], 0x38bdf8);
    cCable.mesh.visible = false;

    const bPlug = make3DButton(group, clickables, {
      x: -2.05, y: 0, z: 1.55, w: 1.95, text: 'COLOK CONSOLE', sub: 'RJ45 → Switch', border: '#38bdf8',
      onClick: () => { sfx('click'); consolePlugged = true; cCable.mesh.visible = true; syncUI(); },
    });
    const bStp = make3DButton(group, clickables, {
      x: 0.15, y: 0, z: 1.55, w: 2.1, text: 'RAPID-PVST', sub: 'Aktifkan STP', border: '#facc15',
      onClick: () => {
        if (!consolePlugged) { extraWrongs++; sfx('error'); setPrompt('Colok dulu Kabel Console 3D sebelum mengirim perintah STP!'); return; }
        sfx('click'); stpOn = true; syncUI();
      },
    });
    const bSave = make3DButton(group, clickables, {
      x: 2.35, y: 0, z: 1.55, w: 1.95, text: '✓ WRITE MEM', sub: 'Simpan & Uji', bg: '#052e16', border: '#45d483', fg: '#86efac',
      onClick: () => {
        if (!stpOn) { extraWrongs++; sfx('error'); setPrompt('Aktifkan [RAPID-PVST] dulu untuk menghentikan Broadcast Storm!'); return; }
        succeed('RAPID-PVST STP AKTIF & BROADCAST 4% ✓ — Kantor Midtown ONLINE!');
      },
    });

    const syncUI = () => {
      bPlug.setVisual(consolePlugged ? 'CONSOLE: LINK ✓' : 'COLOK CONSOLE', consolePlugged ? '9600 bps' : 'RJ45 → Switch', consolePlugged ? '#052e16' : '#0f172a', consolePlugged ? '#45d483' : '#38bdf8');
      bStp.setVisual('RAPID-PVST', stpOn ? 'STP AKTIF ✓' : 'Aktifkan STP', stpOn ? '#052e16' : '#0f172a', stpOn ? '#45d483' : '#facc15');
      drawTerminalScreen(scr, 'MIDTOWN-SW01 · SSH/CON', [
        `> Console Cable : ${consolePlugged ? 'CONNECTED ✓' : 'DISCONNECTED'}`,
        `> STP Mode      : ${stpOn ? 'rapid-pvst ✓' : 'DISABLED!'}`,
        `> Port Gi0/8    : ${stpOn ? 'BLK (Loop Aman)' : 'BROADCAST STORM 96%!'}`,
        '',
        stpOn ? '✓ Badai paket reda! Klik WRITE MEM' : '! Colok Console & Aktifkan STP',
      ], stpOn ? 'STABLE ✓' : 'STORM!', stpOn ? '#45d483' : '#ef4444');
    };
    syncUI();

    updateFn = (dt, time) => {
      for (const l of portLeds) {
        if (stpOn) {
          l.mat.color.setHex(l.idx === 7 ? 0xfacc15 : 0x45d483);
        } else {
          l.mat.color.setHex(Math.sin(time * 16 + l.idx) > 0 ? 0xef4444 : 0x7f1d1d);
        }
      }
      stormOrbs.forEach((o, i) => {
        o.visible = !stpOn;
        const a = time * 5.2 + (i / stormOrbs.length) * Math.PI * 2;
        o.position.set(1.85 + Math.cos(a) * 1.35, 0.95 + Math.sin(time * 8 + i) * 0.12, -1.1 + Math.sin(a) * 0.72);
      });
      bSave.group.position.y = stpOn ? Math.sin(time * 6) * 0.05 + 0.04 : 0;
    };

  // ============================================================================
  // LEVEL 4: KLINIK BROOKLYN — 3D OPTICAL POWER METER + MEDICAL SERVER DNS
  // ============================================================================
  } else if (issue === 'wan_dns') {
    let selDns = '0.0.0.0';
    const medScr = makeDynamicScreen(384, 256);

    setSteps(['✓ 1. SFP+ Fiber 3D', '2. Cek -4.2 dBm', '3. Pilih DNS Valid', '4. Uji NSLOOKUP'], 2);
    setPrompt('FASE 2 (SERVER MEDIS 3D) — Link optik -4.2 dBm normal, tapi DNS masih 0.0.0.0! Klik DNS 8.8.8.8 atau 1.1.1.1 lalu NSLOOKUP!');
    hintText = 'Klik tombol 3D [DNS 8.8.8.8] atau [DNS 1.1.1.1], lalu klik tombol hijau [▶ NSLOOKUP]!';

    buildToughbook3D(group, new THREE.Vector3(-2.05, 0, -1.0), 0.25, scr);

    // 3D Medical Server Monitor on Right
    const monStand = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.6, 0.4), darkMetal);
    monStand.position.set(2.05, 0.3, -1.2);
    group.add(monStand);
    const monFrame = new THREE.Mesh(new THREE.BoxGeometry(2.35, 1.55, 0.14), darkMetal);
    monFrame.position.set(2.05, 1.15, -1.2);
    monFrame.rotation.y = -0.22;
    group.add(monFrame);
    const monScreen = new THREE.Mesh(new THREE.PlaneGeometry(2.15, 1.35), new THREE.MeshBasicMaterial({ map: medScr.tex }));
    monScreen.position.set(2.03, 1.15, -1.12);
    monScreen.rotation.y = -0.22;
    group.add(monScreen);

    const fCable = make3DCable(group, [
      new THREE.Vector3(-0.75, 0.15, -0.95),
      new THREE.Vector3(0.4, 0.22, -0.65),
      new THREE.Vector3(1.8, 0.35, -1.15),
    ], 0xfacc15);

    const bD0 = make3DButton(group, clickables, { x: -2.2, y: 0, z: 1.5, w: 1.65, text: '0.0.0.0', sub: 'Error DNS', border: '#ef4444', onClick: () => { sfx('click'); selDns = '0.0.0.0'; syncUI(); } });
    const bD1 = make3DButton(group, clickables, { x: -0.4, y: 0, z: 1.5, w: 1.65, text: '8.8.8.8', sub: 'Google DNS', border: '#38bdf8', onClick: () => { sfx('click'); selDns = '8.8.8.8'; syncUI(); } });
    const bD2 = make3DButton(group, clickables, { x: 1.4, y: 0, z: 1.5, w: 1.65, text: '1.1.1.1', sub: 'Cloudflare', border: '#38bdf8', onClick: () => { sfx('click'); selDns = '1.1.1.1'; syncUI(); } });
    const bTest = make3DButton(group, clickables, {
      x: 0.4, y: 0, z: 2.38, w: 2.4, text: '▶ NSLOOKUP 3D', sub: 'Resolve Server Medis', bg: '#052e16', border: '#45d483', fg: '#86efac',
      onClick: () => {
        if (selDns === '0.0.0.0') { extraWrongs++; sfx('error'); setPrompt('DNS masih 0.0.0.0! Klik tombol 3D [8.8.8.8] atau [1.1.1.1] dulu!'); return; }
        fCable.mat.emissive.setHex(0x38bdf8);
        fCable.mat.emissiveIntensity = 0.9;
        succeed(`DNS ${selDns} RESOLVED 6ms ✓ — Klinik Brooklyn ONLINE!`);
      },
    });

    const syncUI = () => {
      const ok = selDns !== '0.0.0.0';
      bD0.setVisual('0.0.0.0', 'Kosong', !ok ? '#450a0a' : '#0f172a', !ok ? '#ef4444' : '#334155');
      bD1.setVisual('8.8.8.8', selDns === '8.8.8.8' ? 'AKTIF ✓' : 'Google DNS', selDns === '8.8.8.8' ? '#052e16' : '#0f172a', selDns === '8.8.8.8' ? '#45d483' : '#38bdf8');
      bD2.setVisual('1.1.1.1', selDns === '1.1.1.1' ? 'AKTIF ✓' : 'Cloudflare', selDns === '1.1.1.1' ? '#052e16' : '#0f172a', selDns === '1.1.1.1' ? '#45d483' : '#38bdf8');
      drawTerminalScreen(scr, 'BROOKLYN-SRV · OPTIK', [
        '> SFP+ Power : -4.2 dBm (NORMAL ✓)',
        `> DNS Server : ${selDns}`,
        '',
        ok ? '✓ DNS Valid! Klik NSLOOKUP 3D' : '! DNS_PROBE_FINISHED_NO_INTERNET',
      ], ok ? 'READY ✓' : 'NO DNS', ok ? '#45d483' : '#ef4444');
      drawTerminalScreen(medScr, 'REKAM MEDIS NYC', [
        ok ? '✓ Server: klinik-nyc.local' : '! ERROR: Host Unresolved',
        ok ? '✓ Latency: 6 ms (Fiber 10G)' : '! Cek konfigurasi DNS Server',
        ok ? '✓ Rekam Medis Pasien: ONLINE' : '! Status: OFFLINE',
      ], ok ? 'ONLINE' : 'OFFLINE', ok ? '#45d483' : '#ef4444');
    };
    syncUI();

    updateFn = (dt, time) => {
      bTest.group.position.y = selDns !== '0.0.0.0' ? Math.sin(time * 6) * 0.05 + 0.04 : 0;
    };

  // ============================================================================
  // LEVEL 5: BURSA JERSEY CITY — 3D FIREWALL LASER GATE + VLAN SELECTOR
  // ============================================================================
  } else if (issue === 'firewall_vlan') {
    let allow443 = false;
    let vlan = 99;

    setSteps(['✓ 1. Fusion Splice 3D', '2. Buka Laser Port 443', '3. Pindah ke VLAN 20', '4. Verifikasi Bursa'], 1);
    setPrompt('FASE 2 (FIREWALL 3D) — Laser merah Port 443 memblokir paket bursa! Klik [PORT 443 ALLOW] & pilih [VLAN 20]!');
    hintText = '1) Klik tombol [PORT 443: DROP] agar laser hijau, 2) Klik [VLAN 20], 3) Klik [VERIFIKASI BURSA]!';

    // Left: Trading Terminal | Center: 3D Firewall Laser Gate | Right: Core Switch
    const termBox = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.9, 1.0), chassisMat);
    termBox.position.set(-2.6, 0.45, -1.0);
    group.add(termBox);
    const swBox = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.9, 1.0), chassisMat);
    swBox.position.set(2.6, 0.45, -1.0);
    group.add(swBox);

    // Transparent 3D Data Pipe
    const pipe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.22, 4.2, 16, 1, true),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.22, side: THREE.DoubleSide })
    );
    pipe.rotation.z = Math.PI / 2;
    pipe.position.set(0, 0.55, -1.0);
    group.add(pipe);

    // Glowing 3D Firewall Laser Barrier Gate in the middle!
    const gateMat = new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.72, side: THREE.DoubleSide });
    const gate = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.45, 1.35), gateMat);
    gate.position.set(0, 0.72, -1.0);
    gate.userData = { onClick: () => { sfx('click'); allow443 = !allow443; syncUI(); } };
    group.add(gate);
    clickables.push(gate);

    const dataOrb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 12), new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
    group.add(dataOrb);

    const bFw = make3DButton(group, clickables, { x: -2.05, y: 0, z: 1.35, w: 2.0, text: '443: DROP ✕', sub: 'Klik → ALLOW', bg: '#450a0a', border: '#ef4444', onClick: () => { sfx('click'); allow443 = !allow443; syncUI(); } });
    const bV99 = make3DButton(group, clickables, { x: 0.1, y: 0, z: 1.35, w: 1.5, text: 'VLAN 99', sub: 'Tamu', border: '#ef4444', onClick: () => { sfx('click'); vlan = 99; syncUI(); } });
    const bV20 = make3DButton(group, clickables, { x: 1.8, y: 0, z: 1.35, w: 1.65, text: 'VLAN 20', sub: 'Trading ✓', border: '#38bdf8', onClick: () => { sfx('click'); vlan = 20; syncUI(); } });
    const bApply = make3DButton(group, clickables, {
      x: 0, y: 0, z: 2.3, w: 2.5, text: '✓ VERIFIKASI BURSA', sub: 'Apply Firewall & VLAN', bg: '#052e16', border: '#45d483', fg: '#86efac',
      onClick: () => {
        if (!allow443) { extraWrongs++; sfx('error'); setPrompt('Gerbang Laser Port 443 masih MERAH (DROP)! Klik agar menjadi ALLOW!'); return; }
        if (vlan !== 20) { extraWrongs++; sfx('error'); setPrompt('Terminal masih di VLAN Tamu! Klik tombol 3D [VLAN 20]!'); return; }
        succeed('FIREWALL ALLOW 443 & VLAN 20 AKTIF ✓ — Bursa Jersey City ONLINE!');
      },
    });

    const syncUI = () => {
      gateMat.color.setHex(allow443 ? 0x45d483 : 0xef4444);
      gateMat.opacity = allow443 ? 0.22 : 0.78;
      bFw.setVisual(allow443 ? '443: ALLOW ✓' : '443: DROP ✕', allow443 ? 'Laser Terbuka' : 'Klik → ALLOW', allow443 ? '#052e16' : '#450a0a', allow443 ? '#45d483' : '#ef4444');
      bV99.setVisual('VLAN 99', 'Tamu', vlan === 99 ? '#450a0a' : '#0f172a', vlan === 99 ? '#ef4444' : '#334155');
      bV20.setVisual('VLAN 20', vlan === 20 ? 'AKTIF ✓' : 'Trading', vlan === 20 ? '#052e16' : '#0f172a', vlan === 20 ? '#45d483' : '#38bdf8');
    };
    syncUI();

    updateFn = (dt, time) => {
      const cycle = (time * 1.1) % 1;
      if (!allow443) {
        // Bounce off red laser gate!
        const x = -2.0 + Math.abs(Math.sin(cycle * Math.PI)) * 1.82;
        dataOrb.position.set(x, 0.55, -1.0);
        dataOrb.material.color.setHex(0xef4444);
      } else {
        dataOrb.position.set(-2.0 + cycle * 4.0, 0.55, -1.0);
        dataOrb.material.color.setHex(vlan === 20 ? 0x45d483 : 0xfacc15);
      }
      bApply.group.position.y = (allow443 && vlan === 20) ? Math.sin(time * 6) * 0.05 + 0.04 : 0;
    };

  // ============================================================================
  // LEVEL 6: STUDIO TV THE BRONX — 3D CORE ROUTER 100G + TV MONITOR ON AIR
  // ============================================================================
  } else {
    let bgpUp = false;
    const tvScr = makeDynamicScreen(512, 320);

    setSteps(['✓ 1. Line Card 3D', '2. Aktifkan Backup 100G', '3. BGP Established', '4. TV ON AIR 4K'], 1);
    setPrompt('FASE 2 (CORE BGP 3D) — Fiber Primary putus! Klik [BACKUP 203.0.113.2] lalu [ON AIR 4K]!');
    hintText = 'Klik tombol 3D [BGP 203.0.113.2] agar jalur fiber biru menyala, lalu klik [● VERIFIKASI ON AIR]!';

    buildToughbook3D(group, new THREE.Vector3(-2.15, 0, -0.95), 0.25, scr);

    // 3D Studio Broadcast Monitor
    const tvFrame = new THREE.Mesh(new THREE.BoxGeometry(2.65, 1.72, 0.18), darkMetal);
    tvFrame.position.set(1.95, 1.12, -1.2);
    tvFrame.rotation.y = -0.22;
    group.add(tvFrame);
    const tvPlane = new THREE.Mesh(new THREE.PlaneGeometry(2.45, 1.5), new THREE.MeshBasicMaterial({ map: tvScr.tex }));
    tvPlane.position.set(1.93, 1.12, -1.1);
    tvPlane.rotation.y = -0.22;
    group.add(tvPlane);

    // Primary Cut Fiber (Red) & Backup 100G Fiber (Cyan)
    make3DCable(group, [new THREE.Vector3(-0.8, 0.14, -1.2), new THREE.Vector3(0.4, 0.18, -1.35), new THREE.Vector3(1.5, 0.24, -1.2)], 0xef4444, 0.045);
    const bakCable = make3DCable(group, [new THREE.Vector3(-0.8, 0.14, -0.7), new THREE.Vector3(0.4, 0.32, -0.55), new THREE.Vector3(1.5, 0.28, -0.9)], 0x38bdf8, 0.06);
    const bakOrb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
    bakOrb.visible = false;
    group.add(bakOrb);

    const drawTv = () => {
      const { ctx, canvas, tex } = tvScr;
      const w = canvas.width, h = canvas.height;
      if (!bgpUp) {
        const cols = ['#e2e8f0', '#facc15', '#38bdf8', '#22c55e', '#e879f9', '#ef4444', '#2563eb'];
        cols.forEach((c, i) => { ctx.fillStyle = c; ctx.fillRect((w / 7) * i, 0, w / 7 + 1, h); });
        ctx.fillStyle = 'rgba(0,0,0,0.82)';
        ctx.fillRect(66, h * 0.36, w - 132, 86);
        ctx.fillStyle = '#fb7185';
        ctx.font = 'bold 28px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('NO SIGNAL · BGP DOWN', w / 2, h * 0.51);
      } else {
        const g = ctx.createLinearGradient(0, 0, w, h);
        g.addColorStop(0, '#022c22'); g.addColorStop(1, '#082f49');
        ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#45d483';
        ctx.font = 'bold 34px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('● ON AIR · 4K 60FPS', w / 2, h * 0.44);
        ctx.fillStyle = '#7dd3fc';
        ctx.font = 'bold 20px monospace';
        ctx.fillText('NYC BRONX LIVE · 100G BACKUP', w / 2, h * 0.62);
      }
      tex.needsUpdate = true;
    };

    const bBgp = make3DButton(group, clickables, {
      x: -1.15, y: 0, z: 1.75, w: 2.45, text: 'BGP 203.0.113.2', sub: 'Aktifkan Backup 100G', border: '#facc15',
      onClick: () => { sfx('click'); bgpUp = true; syncUI(); },
    });
    const bOnAir = make3DButton(group, clickables, {
      x: 1.65, y: 0, z: 1.75, w: 2.35, text: '● VERIFIKASI ON AIR', sub: 'Siaran TV 4K', bg: '#052e16', border: '#45d483', fg: '#86efac',
      onClick: () => {
        if (!bgpUp) { extraWrongs++; sfx('error'); setPrompt('Aktifkan dulu [BGP 203.0.113.2] agar jalur Backup 100G hidup!'); return; }
        succeed('BGP ESTABLISHED & SIARAN 4K ON AIR ✓ — The Bronx ONLINE!');
      },
    });

    const syncUI = () => {
      bakCable.mat.emissiveIntensity = bgpUp ? 1.1 : 0.15;
      bBgp.setVisual('203.0.113.2', bgpUp ? 'ESTABLISHED ✓' : 'Backup 100G', bgpUp ? '#052e16' : '#0f172a', bgpUp ? '#45d483' : '#facc15');
      drawTerminalScreen(scr, 'BRONX-CORE · BGP 100G', [
        '> 203.0.113.1 : IDLE (Primary Cut)',
        `> 203.0.113.2 : ${bgpUp ? 'ESTABLISHED 100G ✓' : 'STANDBY (Admin-Down)'}`,
        '',
        bgpUp ? '✓ Jalur Siaran Aktif! Klik ON AIR' : '! Klik BGP 203.0.113.2 untuk failover',
      ], bgpUp ? 'ON AIR ✓' : 'DOWN!', bgpUp ? '#45d483' : '#ef4444');
      drawTv();
    };
    syncUI();

    updateFn = (dt, time) => {
      bakOrb.visible = bgpUp;
      if (bgpUp) bakOrb.position.copy(bakCable.curve.getPointAt((time * 1.4) % 1));
      bOnAir.group.position.y = bgpUp ? Math.sin(time * 6) * 0.05 + 0.04 : 0;
    };
  }

  return { update: updateFn, hintText };
}
