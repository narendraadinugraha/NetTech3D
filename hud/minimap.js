// hud/minimap.js — Tactical GPS Minimap & Expanded NYC Map Renderer (Extracted from main.js)
export function createMinimapRenderer({
  world,
  player,
  sim,
  buildingIcons,
  mapCtx,
  minimapCanvas,
  bigmapCtx,
  bigmapCanvas,
  minimapDistrictEl,
  minimapDistEl,
  isZoomMode,
  isBigmapOpen,
}) {
  const BUILDING_MAP_ICONS = buildingIcons;
function getDistrictName(pos) {
  if (!pos) return 'NEW YORK CITY';
  const { x, z } = pos;
  if (z <= -355) return 'BEAR MOUNTAIN';
  if (x <= -365) return 'PALISADES CLIFFS';
  if (z <= -220 && x >= -165 && x <= 125) return 'THE BRONX';
  if (x <= -215) return 'NEW JERSEY';
  if (x >= 160) return z < -80 ? 'QUEENS' : 'BROOKLYN';
  if (z < -10 && z > -115 && x > -55 && x < 55) return 'CENTRAL PARK';
  if (z > 125) return 'BATTERY PARK';
  return 'MANHATTAN';
}

function drawRoundedLand(ctx, x, y, w, h, r, fill, stroke) {
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, r);
  else ctx.rect(x, y, w, h);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }
}

// --- Shared Minimap & Expanded Interactive Full NYC Map Renderer (HiDPI Tactical GPS) ---
function renderMapToCanvas(ctx, w, h, time, isExpanded = false) {
  ctx.clearRect(0, 0, w, h);

  const interior = world.getActiveInterior();
  if (interior) {
    if (!isExpanded && minimapDistrictEl) minimapDistrictEl.textContent = 'INTERIOR LAB';
    if (!isExpanded && minimapDistEl) minimapDistEl.innerHTML = `Ruang: <strong>${interior.building.roomType.toUpperCase()}</strong>`;

    // Architectural Blueprint Background
    const bgGrad = ctx.createLinearGradient(0, 0, w, h);
    bgGrad.addColorStop(0, '#071120');
    bgGrad.addColorStop(1, '#0d1b2f');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    const padX = isExpanded ? 70 : 34;
    const padY = isExpanded ? 70 : 44;
    const rw = w - padX * 2;
    const rh = h - padY * 2;
    const halfW = interior.roomHalfW || 8;
    const halfD = interior.roomHalfD || 6;
    const toIX = (ix) => padX + ((ix + halfW) / (halfW * 2)) * rw;
    const toIY = (iz) => padY + ((iz + halfD) / (halfD * 2)) * rh;

    // Blueprint Floor Grid
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.12)';
    ctx.lineWidth = 1;
    const step = isExpanded ? 28 : 22;
    ctx.beginPath();
    for (let gx = padX; gx <= padX + rw; gx += step) { ctx.moveTo(gx, padY); ctx.lineTo(gx, padY + rh); }
    for (let gy = padY; gy <= padY + rh; gy += step) { ctx.moveTo(padX, gy); ctx.lineTo(padX + rw, gy); }
    ctx.stroke();

    // Room Floor & Glowing Cyan Walls
    ctx.fillStyle = 'rgba(14, 165, 233, 0.06)';
    ctx.fillRect(padX, padY, rw, rh);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = isExpanded ? 3 : 2.5;
    ctx.strokeRect(padX, padY, rw, rh);

    const scI = isExpanded ? 1 : 0.85;
    const drawStation = (pos, color, label, ring = false) => {
      if (!pos) return;
      const x = toIX(pos.x);
      const y = toIY(pos.z);
      if (ring) {
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(x, y, (10 + Math.sin(time * 6) * 3) * scI, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, 8 * scI, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#020617';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      if (label) {
        ctx.fillStyle = '#e2e8f0';
        ctx.font = `700 ${isExpanded ? 12 : 11}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText(label, x, y - 13 * scI);
      }
    };
    drawStation(interior.workstationPos, interior.building.status === 'fault' ? '#facc15' : '#2ecc71', 'SERVER', interior.building.status === 'fault');
    drawStation(interior.upsPos, interior.upsOnline ? '#2ecc71' : '#f97316', 'UPS', !interior.upsOnline);
    drawStation(interior.clientCheckPos, interior.clientChecked ? '#2ecc71' : '#38bdf8', 'PC', false);
    drawStation(interior.npcPos, '#c084fc', interior.npcProfile ? interior.npcProfile.name.split(' ')[0] : 'NPC', false);
    drawStation(interior.exitDoorPos, '#38bdf8', 'KELUAR', false);

    // Player Indoors with FOV Cone & Directional Arrow
    const px = toIX(player.state.charPos.x);
    const py = toIY(player.state.charPos.z);
    const yaw = player.getActiveYaw();
    const rot = Math.atan2(Math.sin(yaw), -Math.cos(yaw));
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(rot);
    const cone = ctx.createRadialGradient(0, 0, 2, 0, -28 * scI, 36 * scI);
    cone.addColorStop(0, 'rgba(56, 189, 248, 0.42)');
    cone.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = cone;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 34 * scI, -Math.PI / 2 - 0.55, -Math.PI / 2 + 0.55);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#020617';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, -9 * scI);
    ctx.lineTo(6.5 * scI, 6.5 * scI);
    ctx.lineTo(0, 2.5 * scI);
    ctx.lineTo(-6.5 * scI, 6.5 * scI);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    if (isExpanded) {
      ctx.fillStyle = '#e2e8f0';
      ctx.font = 'bold 15px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`DENAH INTERIOR: ${interior.building.name.toUpperCase()}`, w / 2, 38);
    }
    return;
  }

  const half = world.WORLD_HALF;
  const activePos = player.getActivePosition();
  const targetPos = sim.stats.activeTargetPos;

  // Update Live Minimap District & Distance HUD
  if (!isExpanded) {
    if (minimapDistrictEl) minimapDistrictEl.textContent = getDistrictName(activePos);
    if (minimapDistEl) {
      if (targetPos) {
        const d = Math.round(Math.hypot(targetPos.x - activePos.x, targetPos.z - activePos.z));
        minimapDistEl.innerHTML = `Target: <strong>${d} m</strong>`;
      } else {
        minimapDistEl.innerHTML = `Status: <strong style="color:#45d483">ONLINE</strong>`;
      }
    }
  }

  // Camera transform: Full NYC Overview vs Auto-Follow Tactical GPS Zoom
  const useZoom = !isExpanded && isZoomMode();
  const viewHalf = useZoom ? half * 0.36 : half;
  const camX = useZoom ? Math.max(-half + viewHalf, Math.min(half - viewHalf, activePos.x)) : 0;
  const camZ = useZoom ? Math.max(-half + viewHalf, Math.min(half - viewHalf, activePos.z)) : 0;

  const toMapX = (wx) => ((wx - (camX - viewHalf)) / (viewHalf * 2)) * w;
  const toMapY = (wz) => ((wz - (camZ - viewHalf)) / (viewHalf * 2)) * h;
  const sc = (w / 144) * (half / viewHalf);

  // GTA V / Watch Dogs Dark Monochrome Vector Map Palette
  ctx.fillStyle = '#080b10';
  ctx.fillRect(0, 0, w, h);

  // Ultra-subtle tactical coordinate grid
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.05)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let gx = -600; gx <= 600; gx += 120) {
    const mx = toMapX(gx);
    ctx.moveTo(mx, 0); ctx.lineTo(mx, h);
  }
  for (let gz = -600; gz <= 600; gz += 120) {
    const my = toMapY(gz);
    ctx.moveTo(0, my); ctx.lineTo(w, my);
  }
  ctx.stroke();

  const landRadius = Math.max(3, 2.6 * sc);

  // Hudson Highlands & Bear Mountain (Muted Tactical Topographic Terrain)
  drawRoundedLand(ctx, toMapX(-258), toMapY(-605), toMapX(218) - toMapX(-258), toMapY(-355) - toMapY(-605), landRadius * 1.4, '#131d17', 'rgba(148, 163, 184, 0.16)');
  const drawPeak = (px, pz, r) => {
    const mx = toMapX(px), my = toMapY(pz);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
    ctx.lineWidth = 1;
    for (const k of [1.35, 0.95, 0.55]) {
      ctx.beginPath(); ctx.arc(mx, my, r * k * sc, 0, Math.PI * 2); ctx.stroke();
    }
  };
  drawPeak(-115, -558, 11);
  drawPeak(142, -528, 9.5);
  // Alpine Waterfall Lake
  ctx.fillStyle = '#0c1f2e';
  ctx.beginPath(); ctx.arc(toMapX(92), toMapY(-405), 4.8 * sc, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.32)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Palisades Cliffs (West Mountain Ridge)
  drawRoundedLand(ctx, toMapX(-585), toMapY(-355), toMapX(-365) - toMapX(-585), toMapY(195) - toMapY(-355), landRadius * 1.4, '#141e18', 'rgba(148, 163, 184, 0.16)');
  drawPeak(-510, -185, 9.5);
  drawPeak(-505, 45, 8.5);

  // 5 Boroughs — Crisp Charcoal Landmass (GTA V Dark Vector Style)
  const shoreStroke = 'rgba(148, 163, 184, 0.22)';
  drawRoundedLand(ctx, toMapX(-365), toMapY(-260), toMapX(-225) - toMapX(-365), toMapY(200) - toMapY(-260), landRadius, '#141922', shoreStroke);
  drawRoundedLand(ctx, toMapX(-155), toMapY(-355), toMapX(115) - toMapX(-155), toMapY(-225) - toMapY(-355), landRadius, '#151a23', shoreStroke);
  drawRoundedLand(ctx, toMapX(-145), toMapY(-165), toMapX(95) - toMapX(-145), toMapY(165) - toMapY(-165), landRadius, '#171d27', 'rgba(148, 163, 184, 0.30)');
  drawRoundedLand(ctx, toMapX(165), toMapY(-340), toMapX(365) - toMapX(165), toMapY(155) - toMapY(-340), landRadius, '#151922', shoreStroke);

  // Roosevelt Island, Governors Island & Liberty Island
  drawRoundedLand(ctx, toMapX(122), toMapY(-100), toMapX(138) - toMapX(122), toMapY(-24) - toMapY(-100), landRadius * 0.5, '#17261d', 'rgba(148, 163, 184, 0.2)');
  ctx.fillStyle = '#17261d';
  ctx.beginPath(); ctx.arc(toMapX(-55), toMapY(238), 4.2 * sc, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#1e3530';
  ctx.beginPath(); ctx.arc(toMapX(-195), toMapY(185), 3.0 * sc, 0, Math.PI * 2); ctx.fill();

  // Parks (Muted Dark Forest — never neon!)
  const parkFill = '#14241b';
  const parkStroke = 'rgba(74, 222, 128, 0.14)';
  drawRoundedLand(ctx, toMapX(-50), toMapY(-111), toMapX(50) - toMapX(-50), toMapY(-9) - toMapY(-111), landRadius * 0.5, parkFill, parkStroke);
  drawRoundedLand(ctx, toMapX(-115), toMapY(134), toMapX(-5) - toMapX(-115), toMapY(162) - toMapY(134), landRadius * 0.4, parkFill, parkStroke);
  drawRoundedLand(ctx, toMapX(167), toMapY(8), toMapX(191) - toMapX(167), toMapY(112) - toMapY(8), landRadius * 0.4, parkFill, parkStroke);
  drawRoundedLand(ctx, toMapX(-248), toMapY(-105), toMapX(-228) - toMapX(-248), toMapY(45) - toMapY(-105), landRadius * 0.4, parkFill, parkStroke);
  drawRoundedLand(ctx, toMapX(-140), toMapY(-253), toMapX(100) - toMapX(-140), toMapY(-231) - toMapY(-253), landRadius * 0.4, parkFill, parkStroke);

  // Central Park Organic Pond
  ctx.fillStyle = '#0c2436';
  ctx.beginPath();
  ctx.ellipse(toMapX(-22), toMapY(-78), 13.5 * (w / (viewHalf * 2)), 9.2 * (h / (viewHalf * 2)), 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // REAL NYC Building Footprints (Draws actual 3D city architecture silhouettes like GTA V!)
  if (world.buildingFootprints) {
    ctx.fillStyle = '#222a38';
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
    ctx.lineWidth = 0.8;
    for (let i = 0; i < world.buildingFootprints.length; i++) {
      const bf = world.buildingFootprints[i];
      const bx0 = toMapX(bf.minX);
      const bz0 = toMapY(bf.minZ);
      const bw = toMapX(bf.maxX) - bx0;
      const bh = toMapY(bf.maxZ) - bz0;
      if (bx0 + bw < -4 || bx0 > w + 4 || bz0 + bh < -4 || bz0 > h + 4) continue;
      ctx.fillRect(bx0, bz0, bw, bh);
      if (bw > 5 && bh > 5) ctx.strokeRect(bx0, bz0, bw, bh);
    }
  }

  // Two-Layer Modern GPS Roads (Dark Casing + Bright Asphalt)
  const traceRoads = () => {
    ctx.beginPath();
    for (const ax of world.AVENUES) { const mx = toMapX(ax); ctx.moveTo(mx, toMapY(-120)); ctx.lineTo(mx, toMapY(120)); }
    for (const sz of world.STREETS) { const my = toMapY(sz); ctx.moveTo(toMapX(-120), my); ctx.lineTo(toMapX(60), my); }
    for (const qx of [200, 260, 320]) { ctx.moveTo(toMapX(qx), toMapY(-315)); ctx.lineTo(toMapX(qx), toMapY(130)); }
    for (const qz of [-300, -240, -180, -120, -60, 0, 60, 120]) { ctx.moveTo(toMapX(195), toMapY(qz)); ctx.lineTo(toMapX(350), toMapY(qz)); }
    for (const nx of [-252, -312]) { ctx.moveTo(toMapX(nx), toMapY(-235)); ctx.lineTo(toMapX(nx), toMapY(175)); }
    for (const nz of [-180, -120, -60, 0, 60, 120]) { ctx.moveTo(toMapX(-350), toMapY(nz)); ctx.lineTo(toMapX(-245), toMapY(nz)); }
    for (const bz of [-260, -320]) { ctx.moveTo(toMapX(-140), toMapY(bz)); ctx.lineTo(toMapX(105), toMapY(bz)); }
    for (const bx of [-120, -60, 0, 60]) { ctx.moveTo(toMapX(bx), toMapY(-320)); ctx.lineTo(toMapX(bx), toMapY(-260)); }
  };
  const roadW = Math.max(2.2, 1.9 * Math.sqrt(sc));
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  traceRoads();
  ctx.strokeStyle = 'rgba(2, 6, 23, 0.75)';
  ctx.lineWidth = roadW + 2.2;
  ctx.stroke();
  traceRoads();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.56)';
  ctx.lineWidth = roadW;
  ctx.stroke();

  // Bear Mountain Switchback Highway & Palisades Overlook Spur (Dual-Layer Amber Route)
  const traceMtnRoads = () => {
    ctx.beginPath();
    ctx.moveTo(toMapX(0), toMapY(-320));
    ctx.lineTo(toMapX(0), toMapY(-376));
    ctx.lineTo(toMapX(36), toMapY(-406));
    ctx.lineTo(toMapX(64), toMapY(-442));
    ctx.lineTo(toMapX(24), toMapY(-476));
    ctx.lineTo(toMapX(-44), toMapY(-490));
    ctx.lineTo(toMapX(-68), toMapY(-522));
    ctx.lineTo(toMapX(-32), toMapY(-546));
    ctx.moveTo(toMapX(-312), toMapY(-120));
    ctx.lineTo(toMapX(-384), toMapY(-120));
    ctx.lineTo(toMapX(-414), toMapY(-102));
    ctx.lineTo(toMapX(-448), toMapY(-82));
    ctx.lineTo(toMapX(-480), toMapY(-86));
    ctx.lineTo(toMapX(-492), toMapY(-108));
  };
  traceMtnRoads();
  ctx.strokeStyle = 'rgba(2, 6, 23, 0.75)';
  ctx.lineWidth = roadW + 2.4;
  ctx.stroke();
  traceMtnRoads();
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = roadW * 0.95;
  ctx.stroke();

  // All 5 Bridges (Casing + Gold Deck)
  const traceBridges = () => {
    ctx.beginPath();
    for (const br of world.BRIDGES) {
      if (br.axis === 'x') {
        const by = toMapY(br.cross);
        ctx.moveTo(toMapX(br.start), by);
        ctx.lineTo(toMapX(br.end), by);
      } else {
        const bx = toMapX(br.cross);
        ctx.moveTo(bx, toMapY(br.start));
        ctx.lineTo(bx, toMapY(br.end));
      }
    }
  };
  traceBridges();
  ctx.strokeStyle = 'rgba(2, 6, 23, 0.85)';
  ctx.lineWidth = roadW + 4.2;
  ctx.stroke();
  traceBridges();
  ctx.strokeStyle = '#fde68a';
  ctx.lineWidth = roadW + 1.2;
  ctx.stroke();

  // Animated Glowing GPS Route Line from Player to Active Mission Target
  if (targetPos) {
    const px0 = toMapX(activePos.x), py0 = toMapY(activePos.z);
    const tx0 = toMapX(targetPos.x), ty0 = toMapY(targetPos.z);
    ctx.save();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.25)';
    ctx.lineWidth = isExpanded ? 6 : 5;
    ctx.beginPath(); ctx.moveTo(px0, py0); ctx.lineTo(tx0, ty0); ctx.stroke();

    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = isExpanded ? 2.4 : 2.2;
    ctx.setLineDash([8, 6]);
    ctx.lineDashOffset = -time * 28;
    ctx.beginPath(); ctx.moveTo(px0, py0); ctx.lineTo(tx0, ty0); ctx.stroke();
    ctx.restore();
  }

  // Labels (Expanded Map + Clean District Watermarks on Zoomed Minimap)
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (isExpanded) {
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(248, 250, 252, 0.78)';
    ctx.fillText('MANHATTAN', toMapX(-25), toMapY(28));
    ctx.fillText('THE BRONX', toMapX(-20), toMapY(-315));
    ctx.fillText('QUEENS', toMapX(275), toMapY(-265));
    ctx.fillText('BROOKLYN', toMapX(275), toMapY(75));
    ctx.fillText('NEW JERSEY', toMapX(-295), toMapY(-205));

    ctx.font = '600 10.5px system-ui, sans-serif';
    ctx.fillStyle = '#7dd3fc';
    ctx.fillText('Hudson River', toMapX(-185), toMapY(-40));
    ctx.fillText('East River', toMapX(130), toMapY(55));
    ctx.fillStyle = '#86efac';
    ctx.fillText('Central Park', toMapX(0), toMapY(-58));
    ctx.fillText('Battery Park', toMapX(-60), toMapY(148));
    ctx.fillText('Governors Is.', toMapX(-55), toMapY(268));
    ctx.fillStyle = '#5eead4';
    ctx.fillText('Statue of Liberty', toMapX(-195), toMapY(212));
    ctx.fillStyle = '#bbf7d0';
    ctx.fillText('BEAR MOUNTAIN & HUDSON HIGHLANDS', toMapX(-25), toMapY(-505));
    ctx.fillText('PALISADES CLIFFS', toMapX(-475), toMapY(-25));
    ctx.fillStyle = '#7dd3fc';
    ctx.fillText('Waterfall Lake', toMapX(92), toMapY(-385));

    ctx.font = '600 9.5px system-ui, sans-serif';
    ctx.fillStyle = '#fde68a';
    ctx.fillText('GW Bridge', toMapX(-185), toMapY(-132));
    ctx.fillText('Midtown Bridge', toMapX(-185), toMapY(48));
    ctx.fillText('Manhattan Br.', toMapX(130), toMapY(-12));
    ctx.fillText('Brooklyn Br.', toMapX(130), toMapY(108));
    ctx.fillText('Harlem Br.', toMapX(28), toMapY(-195));
  } else if (useZoom) {
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(226, 232, 240, 0.24)';
    ctx.fillText('MANHATTAN', toMapX(-25), toMapY(28));
    ctx.fillText('THE BRONX', toMapX(-20), toMapY(-290));
    ctx.fillText('QUEENS', toMapX(275), toMapY(-220));
    ctx.fillText('BROOKLYN', toMapX(275), toMapY(65));
    ctx.fillText('NEW JERSEY', toMapX(-295), toMapY(-150));
    ctx.fillText('BEAR MTN', toMapX(-25), toMapY(-495));
    ctx.fillText('PALISADES', toMapX(-470), toMapY(-75));
  }

  // Active Traffic Vehicles (Crisp Rounded Dots)
  ctx.fillStyle = 'rgba(250, 204, 21, 0.85)';
  const dotSz = isExpanded ? 4 : (useZoom ? 4.8 : 3.2);
  for (let i = 0; i < world.traffic.length; i++) {
    const c = world.traffic[i];
    if (!c.mesh.visible) continue;
    const tx = toMapX(c.position.x), ty = toMapY(c.position.z);
    if (tx < -10 || tx > w + 10 || ty < -10 || ty > h + 10) continue;
    ctx.fillRect(tx - dotSz / 2, ty - dotSz / 2, dotSz, dotSz);
  }

  const pulse = 0.5 + 0.5 * Math.sin(time * 7);

  // Enterable Mission Buildings with Radar Pulse
  for (let i = 0; i < world.buildings.length; i++) {
    const b = world.buildings[i];
    const mx = toMapX(b.doorPos.x);
    const my = toMapY(b.doorPos.z);
    if (mx < -24 || mx > w + 24 || my < -24 || my > h + 24) continue;

    if (b.status === 'fault') {
      const pr = (isExpanded ? 18 : 14) + pulse * (isExpanded ? 8 : 7);
      ctx.strokeStyle = `rgba(250, 204, 21, ${(1 - pulse) * 0.65})`;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(mx, my, pr, 0, Math.PI * 2); ctx.stroke();
    }

    if (isExpanded) {
      const r = b.status === 'fault' ? 14 + pulse * 2.2 : 12.5;
      ctx.fillStyle = 'rgba(2, 6, 23, 0.92)';
      ctx.beginPath(); ctx.arc(mx, my, r, 0, Math.PI * 2); ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = b.status === 'fault' ? (pulse > 0.5 ? '#facc15' : '#ff4757') : '#2ecc71';
      ctx.stroke();

      const icon = BUILDING_MAP_ICONS[b.roomType] || String(i + 1);
      ctx.font = '14px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(icon, mx, my + 1);
    } else {
      const sz = b.status === 'fault' ? 12 : 9.5;
      ctx.save();
      ctx.translate(mx, my);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = b.status === 'fault' ? (pulse > 0.5 ? '#facc15' : '#ff4757') : '#2ecc71';
      ctx.fillRect(-sz / 2, -sz / 2, sz, sz);
      ctx.strokeStyle = '#020617';
      ctx.lineWidth = 1.8;
      ctx.strokeRect(-sz / 2, -sz / 2, sz, sz);
      ctx.restore();
    }
  }

  // Outdoor Network Nodes & Mountain BTS Towers
  for (let i = 0; i < world.nodes.length; i++) {
    const n = world.nodes[i];
    const mx = toMapX(n.position.x);
    const my = toMapY(n.position.z);
    if (mx < -16 || mx > w + 16 || my < -16 || my > h + 16) continue;
    if (n.status === 'fault') {
      ctx.strokeStyle = `rgba(255, 71, 87, ${(1 - pulse) * 0.7})`;
      ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.arc(mx, my, (isExpanded ? 9 : 11) + pulse * 6, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#ff4757';
      ctx.beginPath(); ctx.arc(mx, my, (isExpanded ? 5 : 6.2), 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#020617'; ctx.lineWidth = 1.5; ctx.stroke();
    } else {
      ctx.fillStyle = '#2ecc71';
      ctx.beginPath(); ctx.arc(mx, my, (isExpanded ? 3.5 : 4.5), 0, Math.PI * 2); ctx.fill();
    }
  }

  // Service Van Icon with Cyan Glow
  const vx = toMapX(player.state.vanPos.x);
  const vy = toMapY(player.state.vanPos.z);
  const vs = isExpanded ? 11 : 12;
  ctx.fillStyle = 'rgba(56, 189, 248, 0.28)';
  ctx.beginPath(); ctx.arc(vx, vy, vs * 0.95, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(vx - vs / 2, vy - vs / 2, vs, vs);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.6;
  ctx.strokeRect(vx - vs / 2, vy - vs / 2, vs, vs);

  // Player Directional Arrow + Soft Cyan FOV Vision Cone
  const px = toMapX(activePos.x);
  const py = toMapY(activePos.z);
  const yaw = player.getActiveYaw();
  const as = isExpanded ? 1.7 : 2.15;

  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(Math.atan2(Math.sin(yaw), -Math.cos(yaw)));

  // FOV Vision Cone
  const coneR = isExpanded ? 34 : 44;
  const coneGrad = ctx.createRadialGradient(0, 0, 2, 0, -coneR * 0.65, coneR);
  coneGrad.addColorStop(0, 'rgba(56, 189, 248, 0.45)');
  coneGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
  ctx.fillStyle = coneGrad;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.arc(0, 0, coneR, -Math.PI / 2 - 0.52, -Math.PI / 2 + 0.52);
  ctx.closePath();
  ctx.fill();

  // Sharp Player Chevron with Dark Halo
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#020617';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -6.5 * as);
  ctx.lineTo(4.6 * as, 4.4 * as);
  ctx.lineTo(0, 1.8 * as);
  ctx.lineTo(-4.6 * as, 4.4 * as);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Off-screen Target Edge Pointer (when zoomed GPS target is outside current minimap bounds)
  if (!isExpanded && useZoom && targetPos) {
    const tx = toMapX(targetPos.x), ty = toMapY(targetPos.z);
    if (tx < 12 || tx > w - 12 || ty < 12 || ty > h - 12) {
      const ang = Math.atan2(ty - py, tx - px);
      const pad = 18;
      const ex = Math.max(pad, Math.min(w - pad, w / 2 + Math.cos(ang) * (w / 2 - pad)));
      const ey = Math.max(pad, Math.min(h - pad, h / 2 + Math.sin(ang) * (h / 2 - pad)));
      ctx.save();
      ctx.translate(ex, ey);
      ctx.rotate(ang + Math.PI / 2);
      ctx.fillStyle = '#facc15';
      ctx.strokeStyle = '#020617';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -9);
      ctx.lineTo(7, 6);
      ctx.lineTo(0, 3);
      ctx.lineTo(-7, 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  // Crisp North Compass Badge ("N") on Minimap
  if (!isExpanded) {
    const bx = w - 24, by = 24;
    ctx.fillStyle = 'rgba(2, 6, 23, 0.82)';
    ctx.beginPath(); ctx.arc(bx, by, 14, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = '#facc15';
    ctx.font = '800 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('N', bx, by + 0.5);
  }
}

  return function drawMinimap(time) {
    renderMapToCanvas(mapCtx, minimapCanvas.width, minimapCanvas.height, time, false);
    if (isBigmapOpen()) {
      renderMapToCanvas(bigmapCtx, bigmapCanvas.width, bigmapCanvas.height, time, true);
    }
  };
}