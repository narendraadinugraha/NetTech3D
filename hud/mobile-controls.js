// hud/mobile-controls.js — Auto-Landscape Lock, Rotate Overlay & Virtual Touch Controls for Mobile/Tablet

export function initMobileControls({ sim, isRepair3DActive }) {
  const isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window || (navigator.maxTouchPoints > 0 && window.innerWidth < 1100);
  if (!isTouch) {
    return { setVisible: () => {}, requestLandscape: () => {} };
  }

  document.documentElement.classList.add('is-mobile');

  const style = document.createElement('style');
  style.textContent = `
    .is-mobile .controls-panel { display: none !important; }
    .is-mobile .minimap-wrap { width: 132px !important; padding: 5px !important; }
    .is-mobile #minimap { width: 120px !important; height: 120px !important; }
    .is-mobile .hud { padding: 8px 10px !important; }
    .is-mobile .hud-mission-block { max-width: 240px !important; padding: 5px 9px !important; gap: 3px !important; }
    .is-mobile .title-row { gap: 4px !important; padding: 3px 7px !important; }
    .is-mobile .mode-panel { padding: 4px 8px !important; font-size: 10px !important; }
    .is-mobile .r3d-step { font-size: 9.5px !important; padding: 3px 6px !important; }
    .is-mobile .r3d-prompt { font-size: 11.5px !important; padding: 7px 12px !important; }

    /* Rotate-to-Landscape Overlay */
    #mob-rotate-overlay {
      position: fixed; inset: 0; z-index: 250;
      display: none; flex-direction: column; align-items: center; justify-content: center; gap: 14px;
      background: rgba(7, 8, 12, 0.92); backdrop-filter: blur(22px);
      color: #f4f5f7; text-align: center; padding: 24px;
    }
    @media (orientation: portrait) {
      .is-mobile #mob-rotate-overlay { display: flex; }
    }
    .mob-phone-icon {
      width: 48px; height: 76px; border: 3px solid #38bdf8; border-radius: 10px;
      animation: mobRot 1.8s ease-in-out infinite alternate;
    }
    @keyframes mobRot { from { transform: rotate(0deg); } to { transform: rotate(-90deg); } }

    /* Touch Control Layer */
    #mob-controls {
      position: fixed; inset: 0; z-index: 28; pointer-events: none;
      display: flex; justify-content: space-between; align-items: flex-end;
      padding: 16px 20px 18px;
      touch-action: none;
    }
    #mob-controls.hidden { display: none; }

    #mob-joy-base {
      pointer-events: auto;
      width: 118px; height: 118px; border-radius: 50%;
      background: rgba(14, 18, 28, 0.34);
      border: 1.5px solid rgba(255, 255, 255, 0.24);
      backdrop-filter: blur(14px);
      position: relative;
      touch-action: none;
    }
    #mob-joy-knob {
      width: 50px; height: 50px; border-radius: 50%;
      background: linear-gradient(155deg, rgba(56, 189, 248, 0.85), rgba(2, 132, 199, 0.85));
      border: 1.5px solid rgba(255, 255, 255, 0.55);
      box-shadow: 0 6px 18px rgba(14, 165, 233, 0.45);
      position: absolute; left: 50%; top: 50%;
      transform: translate(-50%, -50%);
      pointer-events: none;
    }

    .mob-actions {
      pointer-events: auto;
      display: grid;
      grid-template-columns: repeat(2, 54px);
      gap: 10px;
      align-items: end;
    }
    .mob-btn {
      width: 54px; height: 54px; border-radius: 50%;
      background: rgba(14, 18, 28, 0.42);
      border: 1.5px solid rgba(255, 255, 255, 0.28);
      backdrop-filter: blur(14px);
      color: #f8fafc;
      font-family: "JetBrains Mono", monospace;
      font-size: 11px; font-weight: 700;
      display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1px;
      touch-action: none;
    }
    .mob-btn span { font-size: 8.5px; opacity: 0.72; font-weight: 500; }
    .mob-btn.primary {
      width: 68px; height: 68px;
      background: linear-gradient(155deg, rgba(250, 204, 21, 0.82), rgba(202, 138, 4, 0.88));
      border-color: rgba(255, 255, 255, 0.55);
      color: #0b1019;
      font-size: 14px;
    }
    .mob-btn.primary span { opacity: 0.85; color: #0b1019; }
    .mob-btn.pressed { transform: scale(0.92); background: rgba(56, 189, 248, 0.65); }
    .mob-btn.toggled { border-color: #45d483; color: #45d483; background: rgba(69, 212, 131, 0.22); }
  `;
  document.head.appendChild(style);

  // Rotate phone overlay
  const rot = document.createElement('div');
  rot.id = 'mob-rotate-overlay';
  rot.innerHTML = `
    <div class="mob-phone-icon"></div>
    <div style="font-family:'Chakra Petch',sans-serif;font-size:20px;font-weight:700">Putar HP ke Landscape</div>
    <p style="font-size:13px;color:rgba(244,245,247,0.68);max-width:260px">Untuk pengalaman bermain NetTraceHero 3D terbaik, gunakan posisi layar mendatar.</p>
  `;
  document.body.appendChild(rot);

  // Virtual Controls DOM
  const wrap = document.createElement('div');
  wrap.id = 'mob-controls';
  wrap.className = 'hidden';
  wrap.innerHTML = `
    <div id="mob-joy-base"><div id="mob-joy-knob"></div></div>
    <div class="mob-actions">
      <button type="button" class="mob-btn" data-key="KeyV">V<span>KAM</span></button>
      <button type="button" class="mob-btn" data-key="KeyF">F<span>VAN</span></button>
      <button type="button" class="mob-btn" data-key="ShiftLeft" data-toggle="1">RUN<span>LARI</span></button>
      <button type="button" class="mob-btn" data-key="Space">JMP<span>REM</span></button>
      <button type="button" class="mob-btn" data-key="Tab">TAB<span>TIKET</span></button>
      <button type="button" class="mob-btn primary" data-key="KeyE">E<span>AKSI</span></button>
    </div>
  `;
  document.body.appendChild(wrap);

  const fireKey = (type, code) => {
    window.dispatchEvent(new KeyboardEvent(type, { code, key: code, bubbles: true }));
  };

  // Virtual Joystick -> WASD mapping
  const base = document.getElementById('mob-joy-base');
  const knob = document.getElementById('mob-joy-knob');
  const activeDirs = { KeyW: false, KeyS: false, KeyA: false, KeyD: false };
  let joyId = null;

  const setDir = (code, on) => {
    if (activeDirs[code] === on) return;
    activeDirs[code] = on;
    fireKey(on ? 'keydown' : 'keyup', code);
  };

  const resetJoy = () => {
    joyId = null;
    knob.style.transform = 'translate(-50%, -50%)';
    setDir('KeyW', false); setDir('KeyS', false); setDir('KeyA', false); setDir('KeyD', false);
  };

  const updateJoy = (touch) => {
    const r = base.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    const maxR = r.width * 0.36;
    let dx = touch.clientX - cx;
    let dy = touch.clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) { dx = (dx / dist) * maxR; dy = (dy / dist) * maxR; }
    knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
    const dead = 10;
    setDir('KeyW', dy < -dead);
    setDir('KeyS', dy > dead);
    setDir('KeyA', dx < -dead);
    setDir('KeyD', dx > dead);
  };

  base.addEventListener('touchstart', (e) => {
    e.preventDefault();
    const t = e.changedTouches[0];
    joyId = t.identifier;
    updateJoy(t);
  }, { passive: false });
  base.addEventListener('touchmove', (e) => {
    e.preventDefault();
    for (const t of e.changedTouches) {
      if (t.identifier === joyId) updateJoy(t);
    }
  }, { passive: false });
  base.addEventListener('touchend', (e) => {
    for (const t of e.changedTouches) if (t.identifier === joyId) resetJoy();
  });
  base.addEventListener('touchcancel', resetJoy);

  // Action Buttons
  wrap.querySelectorAll('[data-key]').forEach((btn) => {
    const code = btn.dataset.key;
    const isToggle = btn.dataset.toggle === '1';
    let on = false;

    btn.addEventListener('touchstart', (e) => {
      e.preventDefault();
      if (isToggle) {
        on = !on;
        btn.classList.toggle('toggled', on);
        fireKey(on ? 'keydown' : 'keyup', code);
      } else {
        btn.classList.add('pressed');
        fireKey('keydown', code);
      }
    }, { passive: false });

    const release = () => {
      if (isToggle) return;
      btn.classList.remove('pressed');
      fireKey('keyup', code);
    };
    btn.addEventListener('touchend', release);
    btn.addEventListener('touchcancel', release);
  });

  function requestLandscape() {
    try {
      const el = document.documentElement;
      if (!document.fullscreenElement && el.requestFullscreen) {
        el.requestFullscreen().catch(() => {});
      }
      if (screen.orientation && screen.orientation.lock) {
        screen.orientation.lock('landscape').catch(() => {});
      }
    } catch {}
  }

  let started = false;
  setInterval(() => {
    const hide = !started || sim.isModalOpen() || isRepair3DActive();
    wrap.classList.toggle('hidden', hide);
    if (hide && joyId !== null) resetJoy();
  }, 150);

  return {
    setVisible(v) {
      started = Boolean(v);
      wrap.classList.toggle('hidden', !started);
    },
    requestLandscape,
  };
}
