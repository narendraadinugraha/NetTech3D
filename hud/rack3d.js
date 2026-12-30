// hud/rack3d.js — Zero-WebGL-Context 3D Perspective Live Network Rack (Prevents GPU WebGL Context Loss!)

export function mountLiveRack3D(canvas) {
  if (!canvas) return { setOnline() {}, dispose() {} };
  const ctx = canvas.getContext('2d');
  if (!ctx) return { setOnline() {}, dispose() {} };

  let isOnline = false;
  let disposed = false;
  let rafId = 0;
  let yaw = -0.22;
  let dragging = false;
  let lastX = 0;

  const onDown = (ev) => { dragging = true; lastX = ev.clientX; };
  const onMove = (ev) => {
    if (!dragging) return;
    yaw = Math.max(-0.65, Math.min(0.65, yaw + (ev.clientX - lastX) * 0.01));
    lastX = ev.clientX;
  };
  const onUp = () => { dragging = false; };
  canvas.addEventListener('pointerdown', onDown);
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(220, canvas.clientWidth || 260);
    const h = Math.max(120, canvas.clientHeight || 136);
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { w, h };
  }

  // Simple 3D -> 2D perspective projection
  function proj(x, y, z, rotY, cx, cy, fov) {
    const cosY = Math.cos(rotY);
    const sinY = Math.sin(rotY);
    const rx = x * cosY + z * sinY;
    const rz = -x * sinY + z * cosY;
    const camZ = 4.6;
    const s = fov / (camZ - rz);
    return { x: cx + rx * s, y: cy - y * s, s };
  }

  function drawQuad(pts, fill, stroke) {
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1; ctx.stroke(); }
  }

  function drawUnit(yCenter, hUnit, rotY, cx, cy, fov, label, t, isSwitch) {
    const hw = 1.38, hd = 0.65, hh = hUnit * 0.5;
    const p = (x, y, z) => proj(x, yCenter + y, z, rotY, cx, cy, fov);

    // Top face
    drawQuad(
      [p(-hw, hh, -hd), p(hw, hh, -hd), p(hw, hh, hd), p(-hw, hh, hd)],
      '#0f172a',
      'rgba(56,189,248,0.22)'
    );
    // Side face visible based on yaw
    if (rotY > 0.02) {
      drawQuad(
        [p(-hw, -hh, -hd), p(-hw, hh, -hd), p(-hw, hh, hd), p(-hw, -hh, hd)],
        '#090e1a',
        'rgba(148,163,184,0.18)'
      );
    } else if (rotY < -0.02) {
      drawQuad(
        [p(hw, -hh, hd), p(hw, hh, hd), p(hw, hh, -hd), p(hw, -hh, -hd)],
        '#090e1a',
        'rgba(148,163,184,0.18)'
      );
    }
    // Front face
    drawQuad(
      [p(-hw, -hh, hd), p(hw, -hh, hd), p(hw, hh, hd), p(-hw, hh, hd)],
      '#162033',
      'rgba(148,163,184,0.34)'
    );

    if (isSwitch) {
      // 12 RJ45 Ports + Live Status LEDs
      for (let i = 0; i < 12; i++) {
        const px = -1.12 + i * 0.175;
        drawQuad(
          [p(px - 0.055, -0.1, hd + 0.01), p(px + 0.055, -0.1, hd + 0.01), p(px + 0.055, 0.02, hd + 0.01), p(px - 0.055, 0.02, hd + 0.01)],
          '#05080f'
        );
        const ledPos = p(px, 0.1, hd + 0.015);
        let col = '#facc15';
        if (isOnline) {
          col = Math.sin(t * 9 + i * 1.4) > -0.35 ? '#45d483' : '#14532d';
        } else if (i % 3 === 0) {
          col = Math.sin(t * 7 + i) > 0 ? '#ef4444' : '#450a0a';
        }
        ctx.fillStyle = col;
        ctx.shadowColor = col;
        ctx.shadowBlur = isOnline ? 6 : 4;
        ctx.fillRect(ledPos.x - 2.2, ledPos.y - 1.5, 4.4, 3);
        ctx.shadowBlur = 0;
      }
    } else {
      // Upper Router OLED Status Bar
      const barColor = isOnline ? '#45d483' : (Math.sin(t * 6) > 0 ? '#ef4444' : '#7f1d1d');
      drawQuad(
        [p(-1.12, -0.04, hd + 0.015), p(-0.42, -0.04, hd + 0.015), p(-0.42, 0.06, hd + 0.015), p(-1.12, 0.06, hd + 0.015)],
        barColor
      );
      const lbl = p(-0.1, 0, hd + 0.02);
      ctx.fillStyle = 'rgba(226,232,240,0.75)';
      ctx.font = '600 8.5px "JetBrains Mono", monospace';
      ctx.fillText(label, lbl.x, lbl.y + 3);
    }
  }

  const t0 = performance.now();
  function loop(now) {
    if (disposed) return;
    rafId = requestAnimationFrame(loop);
    const { w, h } = resize();
    const t = (now - t0) * 0.001;
    const rotY = dragging ? yaw : yaw + Math.sin(t * 0.85) * 0.14;

    ctx.clearRect(0, 0, w, h);

    // Subtle studio floor grid glow
    const grad = ctx.createRadialGradient(w * 0.5, h * 0.55, 8, w * 0.5, h * 0.55, w * 0.55);
    grad.addColorStop(0, isOnline ? 'rgba(69, 212, 131, 0.16)' : 'rgba(56, 189, 248, 0.14)');
    grad.addColorStop(1, 'rgba(5, 9, 18, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    const cx = w * 0.5;
    const cy = h * 0.53;
    const fov = Math.min(w, h * 1.9) * 1.05;

    // Draw Lower 1U Switch & Upper 1U Router
    drawUnit(-0.3, 0.44, rotY, cx, cy, fov, 'SW-24G', t, true);
    drawUnit(0.24, 0.42, rotY, cx, cy, fov, isOnline ? 'LINK UP 10G' : 'FAULT / ERR', t, false);

    // Curved 3D Fiber Patch Cord + Animated Data Packet Orb
    const p0 = proj(1.06, -0.32, 0.67, rotY, cx, cy, fov);
    const p1 = proj(1.36, -0.18, 1.06, rotY, cx, cy, fov);
    const p2 = proj(1.34, 0.18, 1.08, rotY, cx, cy, fov);
    const p3 = proj(1.02, 0.24, 0.67, rotY, cx, cy, fov);

    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.bezierCurveTo(p1.x, p1.y, p2.x, p2.y, p3.x, p3.y);
    ctx.strokeStyle = isOnline ? '#38bdf8' : '#facc15';
    ctx.lineWidth = 3;
    ctx.shadowColor = isOnline ? '#38bdf8' : '#facc15';
    ctx.shadowBlur = isOnline ? 10 : 4;
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Cubic bezier packet orb
    const u = (t * (isOnline ? 1.15 : 0.32)) % 1;
    const inv = 1 - u;
    const ox = inv * inv * inv * p0.x + 3 * inv * inv * u * p1.x + 3 * inv * u * u * p2.x + u * u * u * p3.x;
    const oy = inv * inv * inv * p0.y + 3 * inv * inv * u * p1.y + 3 * inv * u * u * p2.y + u * u * u * p3.y;
    ctx.beginPath();
    ctx.arc(ox, oy, 4, 0, Math.PI * 2);
    ctx.fillStyle = isOnline ? '#e0f2fe' : '#f87171';
    ctx.shadowColor = isOnline ? '#38bdf8' : '#ef4444';
    ctx.shadowBlur = 10;
    ctx.fill();
    ctx.shadowBlur = 0;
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
    },
  };
}
