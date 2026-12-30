// config-lab.js — Phase 2 Interactive Visual Network Console + 3D Live Rack Preview
// Launches seamlessly right after Phase 1 (3D Hardware Repair) on all 6 campaign buildings.
import { mountLiveRack3D } from './hud/rack3d.js';

let overlayEl = null;
let activeSession = null;
let activeRack3D = null;

function injectStyles() {
  if (document.getElementById('cfglab-styles')) return;
  const style = document.createElement('style');
  style.id = 'cfglab-styles';
  style.textContent = `
    #cfglab-overlay {
      position: fixed;
      inset: 0;
      z-index: 60;
      display: none;
      align-items: center;
      justify-content: center;
      background:
        radial-gradient(60% 55% at 15% 15%, rgba(14, 165, 233, 0.16), transparent 65%),
        radial-gradient(45% 45% at 88% 85%, rgba(250, 204, 21, 0.08), transparent 65%),
        radial-gradient(rgba(255, 255, 255, 0.07) 1px, transparent 1px),
        rgba(7, 8, 12, 0.80);
      background-size: auto, auto, 26px 26px, auto;
      backdrop-filter: blur(18px) saturate(160%);
      -webkit-backdrop-filter: blur(18px) saturate(160%);
      padding: 18px;
      font-family: "Plus Jakarta Sans", system-ui, -apple-system, sans-serif;
      color: #f4f5f7;
    }
    #cfglab-overlay.open { display: flex; }

    /* Unified LMS Frosted Glass Console Shell */
    .cfglab-shell {
      width: min(1040px, 96vw);
      max-height: 92vh;
      display: flex;
      flex-direction: column;
      background: linear-gradient(155deg, rgba(255, 255, 255, 0.075) 0%, rgba(12, 16, 24, 0.68) 45%, rgba(7, 9, 14, 0.82) 100%);
      border: 1px solid rgba(255, 255, 255, 0.18);
      border-radius: 20px;
      backdrop-filter: blur(28px) saturate(185%);
      -webkit-backdrop-filter: blur(28px) saturate(185%);
      box-shadow:
        0 38px 100px rgba(0, 0, 0, 0.72),
        inset 0 1px 0 rgba(255, 255, 255, 0.28),
        inset 0 -1px 0 rgba(255, 255, 255, 0.06);
      overflow: hidden;
      position: relative;
      animation: cfglabIn 0.36s cubic-bezier(0.16, 1, 0.3, 1) both;
    }
    @keyframes cfglabIn {
      from { opacity: 0; transform: translateY(12px) scale(0.985); }
      to { opacity: 1; transform: translateY(0) scale(1); }
    }
    .cfglab-topbar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 11px 18px;
      background: rgba(7, 9, 14, 0.56);
      border-bottom: 1px solid rgba(160, 172, 196, 0.16);
      font-family: "JetBrains Mono", ui-monospace, monospace;
      font-size: 11px;
      color: rgba(244, 245, 247, 0.68);
    }
    .cfglab-live {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 3px 9px;
      border-radius: 999px;
      background: rgba(69, 212, 131, 0.12);
      border: 1px solid rgba(69, 212, 131, 0.35);
      color: #45d483;
      font-size: 10px;
      font-weight: 600;
      letter-spacing: 0.06em;
    }
    .cfglab-phases {
      display: flex;
      flex-direction: column;
      gap: 6px;
      padding: 10px 12px;
      border-radius: 10px;
      background: rgba(255, 255, 255, 0.04);
      border: 1px solid rgba(160, 172, 196, 0.14);
      font-family: "JetBrains Mono", monospace;
      font-size: 10.5px;
    }
    .cfglab-phases .p-done { color: #45d483; }
    .cfglab-phases .p-now { color: #38bdf8; font-weight: 600; }
    .os-taskbar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 7px 18px;
      background: rgba(7, 9, 14, 0.62);
      border-top: 1px solid rgba(160, 172, 196, 0.14);
      font-family: "JetBrains Mono", ui-monospace, monospace;
      font-size: 10.5px;
      color: rgba(244, 245, 247, 0.6);
    }
    .os-start {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      color: #7dd3fc;
      font-weight: 600;
    }
    .cfglab-brand {
      display: inline-flex;
      align-items: center;
      gap: 9px;
      color: #f4f5f7;
      font-family: "Chakra Petch", sans-serif;
      font-size: 13.5px;
      font-weight: 700;
      letter-spacing: 0.06em;
    }
    .cfglab-brand i {
      width: 7px; height: 7px; border-radius: 50%;
      background: #45d483; box-shadow: 0 0 8px #45d483;
    }

    .cfglab-split {
      display: grid;
      grid-template-columns: 292px 1fr;
      flex: 1;
      min-height: 460px;
      overflow: hidden;
    }
    @media (max-width: 820px) { .cfglab-split { grid-template-columns: 1fr; overflow-y: auto; } }

    .cfglab-rack-box {
      position: relative;
      height: 136px;
      border-radius: 12px;
      overflow: hidden;
      border: 1px solid rgba(56, 189, 248, 0.28);
      background: radial-gradient(circle at 50% 45%, #0e1e36 0%, #050912 100%);
      box-shadow: inset 0 0 24px rgba(14, 165, 233, 0.14);
    }
    #cfglab-rack3d { width: 100%; height: 100%; display: block; cursor: grab; }
    .cfglab-rack-tag {
      position: absolute; top: 6px; left: 8px;
      font-family: "JetBrains Mono", monospace; font-size: 9px; letter-spacing: 0.08em;
      color: #7dd3fc; background: rgba(5, 10, 18, 0.72); padding: 2px 6px; border-radius: 4px;
      pointer-events: none;
    }

    .cfglab-aside {
      background: #0d1119;
      border-right: 1px solid #1b2130;
      padding: 18px 16px;
      display: flex;
      flex-direction: column;
      gap: 13px;
    }
    .cfglab-kicker {
      font-family: "JetBrains Mono", monospace;
      font-size: 10px;
      letter-spacing: 0.1em;
      color: #45d483;
    }
    .cfglab-h {
      font-family: "Chakra Petch", sans-serif;
      font-size: 19px;
      font-weight: 700;
      line-height: 1.18;
      color: #f8fafc;
    }
    .cfglab-desc { font-size: 12.5px; line-height: 1.6; color: rgba(244, 245, 247, 0.65); }
    .cfglab-hint {
      display: none;
      padding: 10px 12px;
      border-left: 2px solid #facc15;
      background: rgba(250, 204, 21, 0.08);
      color: #fde68a;
      font-family: "JetBrains Mono", monospace;
      font-size: 11px;
      line-height: 1.5;
    }
    .cfglab-hint.open { display: block; }
    .cfglab-msg {
      display: none;
      padding: 9px 11px;
      font-size: 12px;
      font-weight: 500;
      line-height: 1.45;
      border-left: 2px solid transparent;
    }
    .cfglab-msg.err { display: block; background: rgba(239, 68, 68, 0.12); border-left-color: #ef4444; color: #fca5a5; }
    .cfglab-msg.ok { display: block; background: rgba(69, 212, 131, 0.12); border-left-color: #45d483; color: #86efac; }
    .cfglab-aside-foot {
      margin-top: auto;
      padding-top: 12px;
      border-top: 1px solid #1b2130;
      display: flex;
      gap: 8px;
    }

    .cfglab-main {
      display: flex;
      flex-direction: column;
      background: #080b10;
      overflow-y: auto;
    }
    .dev-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 10px 18px;
      background: #0e131c;
      border-bottom: 1px solid #1b2130;
      font-family: "JetBrains Mono", monospace;
      font-size: 11.5px;
      color: #94a3b8;
    }
    .dev-header strong { color: #f8fafc; font-weight: 600; }

    /* Tactile Buttons & Segmented Controls (ZERO browser <select>!) */
    .cfglab-btn {
      font-family: "JetBrains Mono", monospace;
      font-size: 11px;
      font-weight: 600;
      padding: 7px 13px;
      border-radius: 5px;
      border: 1px solid #283042;
      background: #141a26;
      color: #cbd5e1;
      cursor: pointer;
      transition: background 0.15s, color 0.15s, border-color 0.15s;
    }
    .cfglab-btn:hover { background: #1d2638; color: #fff; border-color: #38bdf8; }
    .cfglab-btn.primary { background: #38bdf8; border-color: #38bdf8; color: #031522; font-weight: 700; }
    .cfglab-btn.primary:hover { filter: brightness(1.08); }
    .cfglab-btn.warn { color: #facc15; border-color: rgba(250, 204, 21, 0.35); background: rgba(250, 204, 21, 0.08); }

    .pro-action-bar {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
      padding: 11px 18px;
      background: #0c1018;
      border-top: 1px solid #1b2130;
      margin-top: auto;
    }

    /* Visual Packet Flow Pipeline (Lv1, Lv4, Lv5, Lv6) */
    .flow-stage {
      padding: 18px;
      background: radial-gradient(90% 120% at 50% 0%, rgba(14, 165, 233, 0.09), transparent 70%), #06090f;
      border-bottom: 1px solid #1b2130;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }
    .flow-node {
      flex: 1;
      padding: 11px 10px;
      background: #0f141e;
      border: 1px solid #263044;
      border-radius: 6px;
      text-align: center;
      font-family: "JetBrains Mono", monospace;
    }
    .flow-node.ok { border-color: #45d483; background: rgba(69, 212, 131, 0.08); }
    .flow-node.bad { border-color: #ef4444; background: rgba(239, 68, 68, 0.1); }
    .flow-node.click { cursor: pointer; transition: transform 0.15s, border-color 0.15s; }
    .flow-node.click:hover { transform: translateY(-2px); border-color: #38bdf8; }
    .flow-node small { display: block; font-size: 9.5px; color: #94a3b8; margin-bottom: 3px; text-transform: uppercase; }
    .flow-node b { font-size: 12px; color: #f8fafc; }
    .flow-wire {
      width: 34px;
      height: 2px;
      background: repeating-linear-gradient(90deg, #38bdf8 0 6px, transparent 6px 11px);
      flex-shrink: 0;
      position: relative;
    }
    .flow-wire.dead { background: repeating-linear-gradient(90deg, #ef4444 0 4px, transparent 4px 9px); opacity: 0.55; }
    .flow-wire.ok { background: #45d483; box-shadow: 0 0 8px rgba(69, 212, 131, 0.7); }

    /* Lv1 Octet Digital Display */
    .octet-bar {
      display: flex;
      align-items: center;
      gap: 6px;
      font-family: "JetBrains Mono", monospace;
      font-size: 18px;
      font-weight: 700;
    }
    .octet-seg {
      padding: 6px 10px;
      border-radius: 5px;
      background: #101622;
      border: 1px solid #263348;
      color: #38bdf8;
      min-width: 56px;
      text-align: center;
    }
    .octet-seg.host { color: #facc15; border-color: rgba(250, 204, 21, 0.45); cursor: pointer; }
    .chip-group { display: flex; flex-wrap: wrap; gap: 6px; }
    .tac-chip {
      font-family: "JetBrains Mono", monospace;
      font-size: 11px;
      font-weight: 600;
      padding: 7px 12px;
      border-radius: 5px;
      border: 1px solid #263044;
      background: #101520;
      color: #94a3b8;
      cursor: pointer;
      transition: all 0.14s;
    }
    .tac-chip:hover { border-color: #38bdf8; color: #f8fafc; }
    .tac-chip.on { background: rgba(56, 189, 248, 0.16); border-color: #38bdf8; color: #fff; }
    .tac-chip.ok { background: rgba(69, 212, 131, 0.16); border-color: #45d483; color: #86efac; }

    /* Lv2 Interactive Radio Spectrum + Hardware Toggle + Client Grid */
    .spec-interactive {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 12px;
      padding: 16px 18px;
      background: #06080d;
      border-bottom: 1px solid #1b2130;
    }
    .spec-card {
      padding: 12px;
      border-radius: 6px;
      border: 1px solid #222a3a;
      background: #0d121b;
      cursor: pointer;
      display: flex;
      flex-direction: column;
      gap: 8px;
      transition: border-color 0.15s, background 0.15s;
    }
    .spec-card:hover { border-color: #38bdf8; }
    .spec-card.active { border-color: #38bdf8; background: rgba(14, 165, 233, 0.12); }
    .spec-meter { height: 64px; display: flex; align-items: flex-end; background: #070a10; border-radius: 4px; padding: 4px; }
    .spec-meter i { display: block; width: 100%; border-radius: 2px; }
    .hw-switch {
      display: inline-flex;
      align-items: center;
      gap: 10px;
      padding: 8px 14px;
      border-radius: 6px;
      border: 1px solid #263044;
      background: #0f141e;
      cursor: pointer;
      font-family: "JetBrains Mono", monospace;
      font-size: 12px;
    }
    .hw-switch .track {
      width: 40px; height: 20px; border-radius: 99px; background: #262f40; position: relative; transition: background 0.2s;
    }
    .hw-switch .track::after {
      content: ""; position: absolute; top: 3px; left: 3px; width: 14px; height: 14px; border-radius: 50%; background: #fff; transition: transform 0.2s;
    }
    .hw-switch.on .track { background: #45d483; }
    .hw-switch.on .track::after { transform: translateX(20px); }
    .client-grid {
      display: grid;
      grid-template-columns: repeat(9, 1fr);
      gap: 6px;
      padding: 12px 18px;
    }
    .cli-dot {
      height: 22px;
      border-radius: 4px;
      background: #1a151b;
      border: 1px solid rgba(239, 68, 68, 0.35);
      display: grid;
      place-items: center;
      font-family: "JetBrains Mono", monospace;
      font-size: 9px;
      color: #f87171;
      transition: all 0.25s;
    }
    .cli-dot.up { background: rgba(69, 212, 131, 0.14); border-color: #45d483; color: #86efac; }

    /* Lv3 Brushed Aluminum 24-Port Switch + Storm Meter */
    .rack-plate {
      margin: 14px 18px 0;
      background: linear-gradient(180deg, #2b313e 0%, #1d222c 50%, #171b24 100%);
      border: 1px solid #3c4558;
      border-radius: 4px;
      padding: 10px 24px;
      position: relative;
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.14);
    }
    .rack-meta { display: flex; justify-content: space-between; font-family: "JetBrains Mono", monospace; font-size: 9.5px; color: #94a3b8; margin-bottom: 8px; }
    .rj45-bank { display: grid; grid-template-columns: repeat(12, 1fr); gap: 5px; }
    .rj45-jack {
      background: #0a0d12; border: 1px solid #3a4356; border-radius: 2px; padding: 4px 2px 3px;
      display: flex; flex-direction: column; align-items: center; gap: 3px;
    }
    .rj45-leds { display: flex; gap: 4px; }
    .rj45-leds i { width: 5px; height: 5px; border-radius: 50%; background: #262e3d; display: block; }
    .rj45-jack.ok .rj45-leds i:first-child { background: #22c55e; box-shadow: 0 0 6px #22c55e; }
    .rj45-jack.loop { cursor: pointer; border-color: #ef4444; }
    .rj45-jack.loop .rj45-leds i { background: #ef4444; box-shadow: 0 0 7px #ef4444; animation: cfglabBlink 0.3s infinite; }
    .rj45-hole { width: 16px; height: 11px; background: #040608; border: 1px solid #1e2533; border-top: 2px solid #334155; }
    .rj45-num { font-family: "JetBrains Mono", monospace; font-size: 8.5px; color: #94a3b8; }
    @keyframes cfglabBlink { 50% { opacity: 0.2; } }

    .storm-bar { margin: 12px 18px 0; display: flex; align-items: center; gap: 12px; font-family: "JetBrains Mono", monospace; font-size: 11px; }
    .storm-track { flex: 1; height: 8px; background: #141924; border-radius: 99px; overflow: hidden; }
    .storm-fill { height: 100%; width: 96%; background: #ef4444; transition: width 0.5s ease, background 0.4s; }

    /* Lv6 Broadcast 4K Monitor (SMPTE Color Bars -> ON AIR) */
    .tv-mon {
      margin: 14px 18px 0;
      height: 92px;
      border-radius: 6px;
      border: 1px solid #2a3346;
      overflow: hidden;
      position: relative;
      display: grid;
      grid-template-columns: repeat(7, 1fr);
    }
    .tv-mon .bar { height: 100%; opacity: 0.55; transition: opacity 0.4s; }
    .tv-mon-badge {
      position: absolute;
      inset: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      background: rgba(5, 7, 12, 0.58);
      font-family: "Chakra Petch", sans-serif;
      font-size: 19px;
      font-weight: 700;
      letter-spacing: 0.12em;
      color: #f87171;
    }
    .tv-mon.live .bar { opacity: 0.12; }
    .tv-mon.live .tv-mon-badge { background: radial-gradient(circle, rgba(14, 165, 233, 0.25), rgba(5, 10, 18, 0.85)); color: #45d483; }

    /* Terminal */
    .pro-term {
      flex: 1;
      background: #05070a;
      color: #a7f3d0;
      font-family: "JetBrains Mono", monospace;
      font-size: 11.5px;
      line-height: 1.58;
      padding: 12px 18px;
      min-height: 120px;
      max-height: 195px;
      overflow-y: auto;
      white-space: pre-wrap;
      margin-top: 12px;
      border-top: 1px solid #1b2130;
    }
    .pro-cli-bar {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 8px 18px;
      background: #0b0f17;
      border-top: 1px solid #1b2130;
      font-family: "JetBrains Mono", monospace;
      font-size: 12px;
      color: #38bdf8;
    }
    .pro-cli-bar input { flex: 1; background: transparent; border: 0; color: #f8fafc; font: inherit; outline: none; }
  `;
  document.head.appendChild(style);
}

function ensureOverlay() {
  injectStyles();
  if (overlayEl) return overlayEl;
  overlayEl = document.createElement('div');
  overlayEl.id = 'cfglab-overlay';
  document.body.appendChild(overlayEl);
  return overlayEl;
}

export function isConfigLabOpen() { return Boolean(activeSession); }

export function closeConfigLab() {
  if (!activeSession) return;
  const onCancel = activeSession.onCancel;
  activeSession = null;
  if (activeRack3D) { activeRack3D.dispose(); activeRack3D = null; }
  if (overlayEl) overlayEl.classList.remove('open');
  if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  if (onCancel) onCancel();
}

export function openConfigLab(building, opts = {}) {
  const el = ensureOverlay();
  const { onPass, onCancel, playSfx } = opts;
  const sfx = (k) => { if (playSfx) playSfx(k); };
  let extraWrongs = 0;

  if (activeRack3D) { activeRack3D.dispose(); activeRack3D = null; }
  activeSession = { building, onCancel };

  const finishSuccess = (msg) => {
    const msgEl = el.querySelector('#cfglab-msg');
    if (msgEl) { msgEl.className = 'cfglab-msg ok'; msgEl.textContent = msg; }
    if (activeRack3D) activeRack3D.setOnline(true);
    sfx('success');
    const bRef = building;
    const wRef = extraWrongs;
    setTimeout(() => {
      activeSession = null;
      if (activeRack3D) { activeRack3D.dispose(); activeRack3D = null; }
      el.classList.remove('open');
      if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
      if (onPass) onPass(bRef, wRef);
    }, 1150);
  };

  const showError = (msg) => {
    extraWrongs++;
    const msgEl = el.querySelector('#cfglab-msg');
    if (msgEl) { msgEl.className = 'cfglab-msg err'; msgEl.textContent = msg; }
    sfx('error');
  };

  const issue = building.issueType;
  let deviceTitle = '', sideTitle = '', sideDesc = '', hintText = '', mainHtml = '';

  if (issue === 'cable_t568b') {
    deviceTitle = 'WIN11-LAB-PC · IPv4 VISUAL CONSOLE';
    sideTitle = 'Konfigurasi IPv4 & Ping';
    sideDesc = 'Kabel UTP T568B sudah lolos tester. Pilih blok jaringan 192.168.10.x (/24) dan Gateway 192.168.10.1 agar paket ping menembus ke Gateway Sekolah.';
    hintText = 'Pilih Network 192.168.10.25, Subnet /24 (255.255.255.0), dan Gateway 192.168.10.1 lalu klik Uji Ping.';
    mainHtml = `
      <div class="dev-header"><strong>Ethernet Adapter Lab-LAN (1000 Mbps)</strong><span id="lv1-st" style="color:#f87171">APIPA 169.254.x.x</span></div>
      <div class="flow-stage">
        <div class="flow-node bad" id="fn-pc"><small>PC Lab</small><b id="fn-pc-ip">169.254.42.19</b></div>
        <div class="flow-wire dead" id="fw-1"></div>
        <div class="flow-node ok"><small>Switch Lab</small><b>T568B PASS</b></div>
        <div class="flow-wire dead" id="fw-2"></div>
        <div class="flow-node" id="fn-gw"><small>Gateway</small><b>192.168.10.1</b></div>
      </div>
      <div style="padding:16px 18px;display:flex;flex-direction:column;gap:14px">
        <div>
          <div style="font-size:11px;color:#94a3b8;margin-bottom:6px;font-family:var(--mono)">1. PILIH ALAMAT IPv4 PC LAB (Network ID Cyan · Host ID Kuning)</div>
          <div class="chip-group" id="lv1-ips">
            <button type="button" class="tac-chip on" data-ip="169.254.42.19">169.254.42.19 (APIPA)</button>
            <button type="button" class="tac-chip" data-ip="192.168.10.25">192.168.10.<span style="color:#facc15">25</span></button>
            <button type="button" class="tac-chip" data-ip="192.168.10.50">192.168.10.<span style="color:#facc15">50</span></button>
            <button type="button" class="tac-chip" data-ip="10.0.0.99">10.0.0.99 (Beda Subnet)</button>
          </div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px">
          <div>
            <div style="font-size:11px;color:#94a3b8;margin-bottom:6px;font-family:var(--mono)">2. SUBNET MASK</div>
            <div class="chip-group" id="lv1-subs">
              <button type="button" class="tac-chip on" data-sub="255.255.0.0">255.255.0.0 (/16)</button>
              <button type="button" class="tac-chip" data-sub="255.255.255.0">255.255.255.0 (/24)</button>
            </div>
          </div>
          <div>
            <div style="font-size:11px;color:#94a3b8;margin-bottom:6px;font-family:var(--mono)">3. DEFAULT GATEWAY</div>
            <div class="chip-group" id="lv1-gws">
              <button type="button" class="tac-chip on" data-gw="">(Kosong)</button>
              <button type="button" class="tac-chip" data-gw="192.168.10.1">192.168.10.1</button>
            </div>
          </div>
        </div>
      </div>
      <div class="pro-term" id="cfg-term" style="margin-top:0">C:\\Users\\Teknisi> ping 192.168.10.1\nPING: transmit failed. General failure (IP masih APIPA 169.254.x.x)</div>
      <div class="pro-action-bar">
        <button type="button" class="cfglab-btn primary" id="cfg-apply" style="margin-left:auto">Terapkan IPv4 &amp; Uji Ping Gateway</button>
      </div>
    `;
  } else if (issue === 'dhcp_gateway') {
    deviceTitle = 'SOHO-AP-ROUTER · RADIO SPECTRUM';
    sideTitle = 'Kanal Wi-Fi & DHCP Pool';
    sideDesc = 'Klik langsung kanal bersih pada grafik spektrum 2.4 GHz (Ch 1 atau Ch 11) dan geser saklar DHCP Server ke ON agar 18 perangkat kafe tersambung.';
    hintText = 'Klik kartu Channel 1 atau Channel 11, lalu klik saklar DHCP Server hingga menyala hijau ON.';
    let cliDots = '';
    for (let c = 1; c <= 18; c++) cliDots += `<div class="cli-dot" id="cd-${c}">C${c}</div>`;
    mainHtml = `
      <div class="dev-header"><strong>AirRouter AC1900 · 2.4 GHz Spectrum Analyzer</strong><span id="cfg-clients" style="color:#facc15">0 / 18 KLIEN ONLINE</span></div>
      <div class="spec-interactive">
        <div class="spec-card" data-ch="1"><div class="spec-meter"><i style="height:22%;background:#45d483"></i></div><div style="font-family:var(--mono);font-size:11.5px"><b>Channel 1</b> · 18% Bersih</div></div>
        <div class="spec-card active" data-ch="6"><div class="spec-meter"><i style="height:95%;background:#ef4444"></i></div><div style="font-family:var(--mono);font-size:11.5px;color:#fca5a5"><b>Channel 6</b> · 95% PENUH</div></div>
        <div class="spec-card" data-ch="11"><div class="spec-meter"><i style="height:16%;background:#45d483"></i></div><div style="font-family:var(--mono);font-size:11.5px"><b>Channel 11</b> · 15% Bersih</div></div>
      </div>
      <div style="padding:14px 18px 4px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px">
        <div class="hw-switch" id="lv2-dhcp"><span class="track"></span><span>DHCP Server (192.168.1.10–200): <b id="lv2-dhcp-lbl" style="color:#f87171">OFF</b></span></div>
        <span style="font-family:var(--mono);font-size:11px;color:#94a3b8">Status 18 Perangkat Kafe SoHo:</span>
      </div>
      <div class="client-grid">${cliDots}</div>
      <div class="pro-action-bar">
        <button type="button" class="cfglab-btn primary" id="cfg-apply" style="margin-left:auto">Terapkan &amp; Broadcast Wi-Fi</button>
      </div>
    `;
  } else if (issue === 'ip_conflict') {
    deviceTitle = 'MIDTOWN-SW01 · 24-PORT MANAGED SWITCH';
    sideTitle = 'Hentikan Broadcast Storm';
    sideDesc = 'Klik langsung Port 8 yang berkedip merah pada pelat switch ATAU jalankan perintah spanning-tree mode rapid-pvst di terminal SSH.';
    hintText = 'Klik langsung lubang Port 8 yang berkedip merah, atau klik tombol "spanning-tree mode rapid-pvst", lalu Simpan Config.';
    let portsHtml = '';
    for (let p = 1; p <= 24; p++) {
      const cls = p === 8 ? 'rj45-jack loop' : (p <= 14 ? 'rj45-jack ok' : 'rj45-jack');
      portsHtml += `<div class="${cls}" id="swp-${p}"><div class="rj45-leds"><i></i><i></i></div><div class="rj45-hole"></div><span class="rj45-num">${p}</span></div>`;
    }
    mainHtml = `
      <div class="dev-header"><strong>Catalyst 24G Managed Switch</strong><span id="cfg-stp-st" style="color:#ef4444">STP: DISABLED</span></div>
      <div class="rack-plate">
        <div class="rack-meta"><span>NetTraceHero SG-2400X · KLIK PORT 8 MERAH UNTUK ISOLASI / AKTIFKAN STP</span><span>PWR ● · LOOP ▲</span></div>
        <div class="rj45-bank">${portsHtml}</div>
      </div>
      <div class="storm-bar">
        <span style="color:#94a3b8">BROADCAST LOAD</span>
        <div class="storm-track"><div class="storm-fill" id="lv3-storm"></div></div>
        <b id="lv3-storm-val" style="color:#ef4444">98% STORM</b>
      </div>
      <div class="pro-term" id="cfg-term">Midtown-SW01# show spanning-tree\n% Spanning tree NOT enabled. Port Gi0/8 broadcast storm at 98%!</div>
      <div class="pro-cli-bar">
        <span>Midtown-SW01#</span>
        <input id="cfg-cli" type="text" placeholder="Ketik: spanning-tree mode rapid-pvst (Enter)">
      </div>
      <div class="pro-action-bar">
        <button type="button" class="tac-chip" data-cli="spanning-tree mode rapid-pvst">spanning-tree mode rapid-pvst</button>
        <button type="button" class="cfglab-btn primary" id="cfg-apply" style="margin-left:auto">Simpan Running-Config</button>
      </div>
    `;
  } else if (issue === 'wan_dns') {
    deviceTitle = 'BROOKLYN-NOC · OPTICAL DDM & DNS';
    sideTitle = 'Optical SFP+ & DNS Server';
    sideDesc = 'Daya optik SFP+ sehat di -4.2 dBm. Pilih DNS Resolver aktif (Cloudflare 1.1.1.1 atau Google 8.8.8.8) untuk memulihkan resolusi domain klinik.';
    hintText = 'Klik kartu Cloudflare (1.1.1.1) atau Google DNS (8.8.8.8), lalu klik Uji nslookup.';
    mainHtml = `
      <div class="dev-header"><strong>10GBASE-LR Optical Telemetry</strong><span style="color:#45d483">RX: -4.2 dBm · 1310 nm · NORMAL</span></div>
      <div class="flow-stage">
        <div class="flow-node ok"><small>SFP+ 10G</small><b>-4.2 dBm OK</b></div>
        <div class="flow-wire ok"></div>
        <div class="flow-node bad" id="lv4-dns-node"><small>DNS Resolver</small><b id="lv4-dns-val">0.0.0.0 (OFF)</b></div>
        <div class="flow-wire dead" id="lv4-wire2"></div>
        <div class="flow-node" id="lv4-dom"><small>Domain Klinik</small><b>klinik-nyc.local</b></div>
      </div>
      <div style="padding:16px 18px">
        <div style="font-size:11px;color:#94a3b8;margin-bottom:8px;font-family:var(--mono)">PILIH PRIMARY DNS RESOLVER:</div>
        <div class="chip-group" id="lv4-dns-list">
          <button type="button" class="tac-chip on" data-dns="0.0.0.0">0.0.0.0 (Unconfigured)</button>
          <button type="button" class="tac-chip" data-dns="1.1.1.1">Cloudflare · 1.1.1.1</button>
          <button type="button" class="tac-chip" data-dns="8.8.8.8">Google · 8.8.8.8</button>
          <button type="button" class="tac-chip" data-dns="9.9.9.9">Quad9 · 9.9.9.9</button>
        </div>
      </div>
      <div class="pro-term" id="cfg-term" style="margin-top:0">root@brooklyn-clinic:~# nslookup klinik-nyc.local\n;; connection timed out; no DNS servers reachable (0.0.0.0)</div>
      <div class="pro-action-bar">
        <button type="button" class="cfglab-btn primary" id="cfg-apply" style="margin-left:auto">Terapkan DNS &amp; Uji nslookup</button>
      </div>
    `;
  } else if (issue === 'firewall_vlan') {
    deviceTitle = 'WINBOX CCR2116 · PACKET PIPELINE';
    sideTitle = 'Firewall TCP 443 & VLAN 20';
    sideDesc = 'Klik gerbang merah DROP pada diagram paket untuk mengubahnya menjadi ACCEPT, lalu arahkan interface ke VLAN 20 Trading.';
    hintText = 'Klik blok merah "TCP 443: DROP" hingga hijau "ACCEPT", lalu klik chip "VLAN 20", kemudian Apply Rules.';
    mainHtml = `
      <div class="dev-header"><strong>Jersey-Exchange-GW · Live Packet Pipeline</strong><span style="color:#45d483">SPLICE: 0.02 dB PASS</span></div>
      <div class="flow-stage">
        <div class="flow-node ok"><small>API Bursa</small><b>HTTPS :443</b></div>
        <div class="flow-wire ok"></div>
        <div class="flow-node bad click" id="lv5-fw-gate"><small>Firewall Rule #1 (Klik)</small><b id="lv5-fw-lbl">ACTION: DROP ✕</b></div>
        <div class="flow-wire dead" id="lv5-w2"></div>
        <div class="flow-node bad" id="lv5-vlan-node"><small>Segmentasi</small><b id="lv5-vlan-lbl">VLAN 99 (SALAH)</b></div>
        <div class="flow-wire dead" id="lv5-w3"></div>
        <div class="flow-node" id="lv5-srv"><small>Server Trading</small><b>172.16.20.10</b></div>
      </div>
      <div style="padding:18px;display:flex;flex-direction:column;gap:14px">
        <div>
          <div style="font-size:11px;color:#94a3b8;margin-bottom:8px;font-family:var(--mono)">PILIH INTERFACE VLAN SERVER TRADING:</div>
          <div class="chip-group" id="lv5-vlans">
            <button type="button" class="tac-chip" data-vlan="10">VLAN 10 (Staff)</button>
            <button type="button" class="tac-chip" data-vlan="20">VLAN 20 (Trading Bursa)</button>
            <button type="button" class="tac-chip" data-vlan="30">VLAN 30 (Guest)</button>
            <button type="button" class="tac-chip on" data-vlan="99">VLAN 99 (Isolasi)</button>
          </div>
        </div>
      </div>
      <div class="pro-action-bar">
        <button type="button" class="cfglab-btn primary" id="cfg-apply" style="margin-left:auto">Apply WinBox Pipeline</button>
      </div>
    `;
  } else {
    deviceTitle = 'BRONX-CORE-RTR · BGP FAILOVER';
    sideTitle = 'Core Router BGP Failover';
    sideDesc = 'Line Card 100G sudah aktif. Klik jalur Backup 100G Fiber (atau ketik neighbor 203.0.113.2 activate) agar BGP Established dan siaran 4K ON AIR.';
    hintText = 'Klik blok "Backup 100G: STANDBY" atau klik chip "neighbor 203.0.113.2 activate", lalu klik Verifikasi ON AIR.';
    mainHtml = `
      <div class="dev-header"><strong>Bronx Core Router · AS 65001</strong><span id="cfg-onair" style="color:#ef4444;font-weight:700">● OFF AIR</span></div>
      <div class="tv-mon" id="lv6-tv">
        <div class="bar" style="background:#cbd5e1"></div><div class="bar" style="background:#facc15"></div>
        <div class="bar" style="background:#22d3ee"></div><div class="bar" style="background:#4ade80"></div>
        <div class="bar" style="background:#e879f9"></div><div class="bar" style="background:#ef4444"></div>
        <div class="bar" style="background:#3b82f6"></div>
        <div class="tv-mon-badge" id="lv6-tv-txt">NO SIGNAL · BGP DOWN</div>
      </div>
      <div class="flow-stage" style="padding:12px 18px">
        <div class="flow-node bad"><small>Primary Fiber</small><b>203.0.113.1 CUT ✕</b></div>
        <div class="flow-node click" id="lv6-bak-node" style="border-color:#facc15"><small>Backup 100G (Klik Aktifkan)</small><b id="lv6-bak-lbl">203.0.113.2 STANDBY</b></div>
      </div>
      <div class="pro-term" id="cfg-term" style="margin-top:0">Bronx-Core-RTR# show ip bgp summary\n203.0.113.1   AS 65100   Idle (Primary Cut)\n203.0.113.2   AS 65100   Idle (Backup Admin-Down)</div>
      <div class="pro-cli-bar">
        <span>Bronx-Core-RTR(config-router)#</span>
        <input id="cfg-cli" type="text" placeholder="Ketik: neighbor 203.0.113.2 activate">
      </div>
      <div class="pro-action-bar">
        <button type="button" class="tac-chip" data-cli="neighbor 203.0.113.2 activate">neighbor 203.0.113.2 activate</button>
        <button type="button" class="cfglab-btn primary" id="cfg-apply" style="margin-left:auto">Verifikasi BGP &amp; ON AIR</button>
      </div>
    `;
  }

  el.innerHTML = `
    <div class="cfglab-shell">
      <div class="cfglab-topbar">
        <span class="cfglab-brand">
          <svg width="20" height="20" viewBox="0 0 32 32" fill="none" aria-hidden="true">
            <polygon points="16,2 28,9 28,23 16,30 4,23 4,9" fill="#070d18" stroke="#38bdf8" stroke-width="2.2" stroke-linejoin="round"/>
            <path d="M16 2.5V16M27.5 9.2L16 16M4.5 9.2L16 16M16 29.5V16" stroke="#38bdf8" stroke-width="1.5" stroke-opacity=".75"/>
            <circle cx="16" cy="16" r="3.4" fill="#facc15"/>
          </svg>
          NetTraceHero Console
        </span>
        <span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${deviceTitle}</span>
        <span class="cfglab-live">● LIVE LAB</span>
      </div>
      <div class="cfglab-split">
        <aside class="cfglab-aside">
          <div class="cfglab-rack-box">
            <canvas id="cfglab-rack3d"></canvas>
            <span class="cfglab-rack-tag">3D LIVE RACK · DRAG</span>
          </div>
          <div class="cfglab-phases">
            <span class="p-done">✓ Fase 1 · Hardware 3D</span>
            <span class="p-now">▸ Fase 2 · Konfigurasi</span>
          </div>
          <div class="cfglab-h">${sideTitle}</div>
          <p class="cfglab-desc">${sideDesc}</p>
          <div class="cfglab-hint" id="cfglab-hint">${hintText}</div>
          <div class="cfglab-msg" id="cfglab-msg"></div>
          <div class="cfglab-aside-foot">
            <button type="button" class="cfglab-btn warn" id="cfglab-hint-btn" style="flex:1">Panduan</button>
            <button type="button" class="cfglab-btn" id="cfglab-close-btn">Esc</button>
          </div>
        </aside>
        <section class="cfglab-main">${mainHtml}</section>
      </div>
      <div class="os-taskbar">
        <span class="os-start">NetTraceHero LMS</span>
        <span>${building.name}</span>
        <span>ETH0: 1 Gbps ▲ · ${new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}</span>
      </div>
    </div>
  `;

  el.classList.add('open');
  activeRack3D = mountLiveRack3D(el.querySelector('#cfglab-rack3d'));
  el.querySelector('#cfglab-close-btn').addEventListener('click', closeConfigLab);
  el.querySelector('#cfglab-hint-btn').addEventListener('click', () => {
    sfx('click');
    el.querySelector('#cfglab-hint').classList.toggle('open');
  });

  if (issue === 'cable_t568b') {
    let selIp = '169.254.42.19', selSub = '255.255.0.0', selGw = '';
    const syncFlow = () => {
      el.querySelector('#fn-pc-ip').textContent = selIp;
      const okIp = selIp.startsWith('192.168.10.');
      el.querySelector('#fn-pc').className = 'flow-node ' + (okIp ? 'ok' : 'bad');
      el.querySelector('#fw-1').className = 'flow-wire ' + (okIp && selSub === '255.255.255.0' ? 'ok' : 'dead');
      el.querySelector('#fw-2').className = 'flow-wire ' + (okIp && selSub === '255.255.255.0' && selGw === '192.168.10.1' ? 'ok' : 'dead');
      el.querySelector('#fn-gw').className = 'flow-node ' + (selGw === '192.168.10.1' ? 'ok' : '');
      const st = el.querySelector('#lv1-st');
      st.textContent = okIp && selSub === '255.255.255.0' && selGw === '192.168.10.1' ? 'READY TO PING ✓' : 'BELUM SATU SUBNET';
      st.style.color = okIp && selSub === '255.255.255.0' && selGw === '192.168.10.1' ? '#45d483' : '#f87171';
    };
    el.querySelectorAll('#lv1-ips .tac-chip').forEach((b) => b.addEventListener('click', () => {
      sfx('click'); selIp = b.dataset.ip;
      el.querySelectorAll('#lv1-ips .tac-chip').forEach((x) => x.classList.toggle('on', x === b));
      syncFlow();
    }));
    el.querySelectorAll('#lv1-subs .tac-chip').forEach((b) => b.addEventListener('click', () => {
      sfx('click'); selSub = b.dataset.sub;
      el.querySelectorAll('#lv1-subs .tac-chip').forEach((x) => x.classList.toggle('on', x === b));
      syncFlow();
    }));
    el.querySelectorAll('#lv1-gws .tac-chip').forEach((b) => b.addEventListener('click', () => {
      sfx('click'); selGw = b.dataset.gw;
      el.querySelectorAll('#lv1-gws .tac-chip').forEach((x) => x.classList.toggle('on', x === b));
      syncFlow();
    }));
    el.querySelector('#cfg-apply').addEventListener('click', () => {
      if (!selIp.startsWith('192.168.10.')) return showError('Pilih IP di subnet 192.168.10.x (contoh: 192.168.10.25).');
      if (selSub !== '255.255.255.0') return showError('Pilih Subnet Mask 255.255.255.0 (/24).');
      if (selGw !== '192.168.10.1') return showError('Pilih Default Gateway 192.168.10.1.');
      const term = el.querySelector('#cfg-term');
      term.textContent += `\nC:\\Users\\Teknisi> ping 192.168.10.1 -n 3\nReply from 192.168.10.1: bytes=32 time=1ms TTL=64 ✓\nPackets: Sent = 3, Received = 3, Lost = 0 (0% loss)`;
      term.scrollTop = term.scrollHeight;
      finishSuccess('IPv4 & PING GATEWAY SUKSES ✓ — Sekolah Manhattan ONLINE!');
    });
  } else if (issue === 'dhcp_gateway') {
    let selCh = '6', dhcpOn = false;
    const syncClients = () => {
      const ok = selCh !== '6' && dhcpOn;
      for (let c = 1; c <= 18; c++) {
        const d = el.querySelector(`#cd-${c}`);
        if (d) d.classList.toggle('up', ok);
      }
      const cl = el.querySelector('#cfg-clients');
      cl.textContent = ok ? '18 / 18 KLIEN ONLINE ✓' : '0 / 18 KLIEN ONLINE';
      cl.style.color = ok ? '#45d483' : '#facc15';
    };
    el.querySelectorAll('.spec-card').forEach((card) => card.addEventListener('click', () => {
      sfx('click'); selCh = card.dataset.ch;
      el.querySelectorAll('.spec-card').forEach((x) => x.classList.toggle('active', x === card));
      syncClients();
    }));
    const sw = el.querySelector('#lv2-dhcp');
    sw.addEventListener('click', () => {
      sfx('click'); dhcpOn = !dhcpOn;
      sw.classList.toggle('on', dhcpOn);
      const lbl = el.querySelector('#lv2-dhcp-lbl');
      lbl.textContent = dhcpOn ? 'ON' : 'OFF';
      lbl.style.color = dhcpOn ? '#45d483' : '#f87171';
      syncClients();
    });
    el.querySelector('#cfg-apply').addEventListener('click', () => {
      if (selCh === '6') return showError('Channel 6 penuh interferensi 95%! Klik kartu Channel 1 atau Channel 11.');
      if (!dhcpOn) return showError('Saklar DHCP Server masih OFF! Klik saklar DHCP agar menyala hijau ON.');
      finishSuccess(`CHANNEL ${selCh} BERSIH & 18 KLIEN ONLINE ✓ — Kafe SoHo ONLINE!`);
    });
  } else if (issue === 'ip_conflict') {
    let stpEnabled = false;
    const term = el.querySelector('#cfg-term');
    const cli = el.querySelector('#cfg-cli');
    const activateStp = (cmdLabel) => {
      sfx('click');
      stpEnabled = true;
      term.textContent += `\nMidtown-SW01# ${cmdLabel}\n% Rapid-PVST Spanning Tree ENABLED — Port Gi0/8 stabilized!`;
      term.scrollTop = term.scrollHeight;
      const p8 = el.querySelector('#swp-8'); if (p8) p8.className = 'rj45-jack ok';
      const st = el.querySelector('#cfg-stp-st'); if (st) { st.style.color = '#45d483'; st.textContent = 'STP: RAPID-PVST ACTIVE ✓'; }
      const sb = el.querySelector('#lv3-storm'); if (sb) { sb.style.width = '4%'; sb.style.background = '#45d483'; }
      const sv = el.querySelector('#lv3-storm-val'); if (sv) { sv.style.color = '#45d483'; sv.textContent = '4% NORMAL ✓'; }
    };
    el.querySelector('#swp-8')?.addEventListener('click', () => activateStp('spanning-tree mode rapid-pvst (via Port Gi0/8)'));
    cli.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter') {
        const v = cli.value.trim(); cli.value = '';
        if (v.toLowerCase().includes('spanning-tree')) activateStp(v);
        else { term.textContent += `\nMidtown-SW01# ${v}\n% Coba: spanning-tree mode rapid-pvst`; term.scrollTop = term.scrollHeight; }
      }
    });
    el.querySelectorAll('[data-cli]').forEach((b) => b.addEventListener('click', () => activateStp(b.dataset.cli)));
    el.querySelector('#cfg-apply').addEventListener('click', () => {
      if (!stpEnabled) return showError('Klik Port 8 yang berkedip merah atau jalankan "spanning-tree mode rapid-pvst"!');
      finishSuccess('RAPID-PVST STP AKTIF & BROADCAST 4% NORMAL ✓ — Kantor Midtown ONLINE!');
    });
  } else if (issue === 'wan_dns') {
    let selDns = '0.0.0.0';
    el.querySelectorAll('#lv4-dns-list .tac-chip').forEach((b) => b.addEventListener('click', () => {
      sfx('click'); selDns = b.dataset.dns;
      el.querySelectorAll('#lv4-dns-list .tac-chip').forEach((x) => x.classList.toggle('on', x === b));
      const ok = selDns !== '0.0.0.0';
      el.querySelector('#lv4-dns-val').textContent = ok ? `${selDns} (ACTIVE)` : '0.0.0.0 (OFF)';
      el.querySelector('#lv4-dns-node').className = 'flow-node ' + (ok ? 'ok' : 'bad');
      el.querySelector('#lv4-wire2').className = 'flow-wire ' + (ok ? 'ok' : 'dead');
      el.querySelector('#lv4-dom').className = 'flow-node ' + (ok ? 'ok' : '');
    }));
    el.querySelector('#cfg-apply').addEventListener('click', () => {
      if (selDns === '0.0.0.0') return showError('Pilih salah satu DNS Resolver aktif (1.1.1.1 / 8.8.8.8 / 9.9.9.9)!');
      const term = el.querySelector('#cfg-term');
      term.textContent += `\nroot@brooklyn-clinic:~# nslookup klinik-nyc.local ${selDns}\nServer: ${selDns} -> 10.40.12.50 (RESOLVED 6ms ✓)`;
      term.scrollTop = term.scrollHeight;
      finishSuccess(`DNS ${selDns} & OPTICAL SFP+ -4.2 dBm NORMAL ✓ — Klinik Brooklyn ONLINE!`);
    });
  } else if (issue === 'firewall_vlan') {
    let allowHttps = false, selVlan = '99';
    const syncPipe = () => {
      el.querySelector('#lv5-fw-gate').className = 'flow-node click ' + (allowHttps ? 'ok' : 'bad');
      el.querySelector('#lv5-fw-lbl').textContent = allowHttps ? 'ACTION: ACCEPT ✓' : 'ACTION: DROP ✕';
      el.querySelector('#lv5-w2').className = 'flow-wire ' + (allowHttps ? 'ok' : 'dead');
      const vOk = selVlan === '20';
      el.querySelector('#lv5-vlan-node').className = 'flow-node ' + (vOk ? 'ok' : 'bad');
      el.querySelector('#lv5-vlan-lbl').textContent = vOk ? 'VLAN 20 (TRADING ✓)' : `VLAN ${selVlan} (SALAH)`;
      el.querySelector('#lv5-w3').className = 'flow-wire ' + (allowHttps && vOk ? 'ok' : 'dead');
      el.querySelector('#lv5-srv').className = 'flow-node ' + (allowHttps && vOk ? 'ok' : '');
    };
    el.querySelector('#lv5-fw-gate').addEventListener('click', () => { sfx('click'); allowHttps = !allowHttps; syncPipe(); });
    el.querySelectorAll('#lv5-vlans .tac-chip').forEach((b) => b.addEventListener('click', () => {
      sfx('click'); selVlan = b.dataset.vlan;
      el.querySelectorAll('#lv5-vlans .tac-chip').forEach((x) => x.classList.toggle('on', x === b));
      syncPipe();
    }));
    el.querySelector('#cfg-apply').addEventListener('click', () => {
      if (!allowHttps) return showError('Klik blok merah "ACTION: DROP ✕" agar berubah menjadi ACCEPT!');
      if (selVlan !== '20') return showError('Pilih chip VLAN 20 (Trading Bursa)!');
      finishSuccess('FIREWALL ACCEPT TCP 443 & VLAN 20 AKTIF ✓ — Bursa Jersey City ONLINE!');
    });
  } else {
    let bgpUp = false;
    const term = el.querySelector('#cfg-term');
    const cli = el.querySelector('#cfg-cli');
    const activateBgp = (cmdLabel) => {
      sfx('click');
      bgpUp = true;
      term.textContent += `\nBronx-Core-RTR(config-router)# ${cmdLabel}\n%BGP-5-ADJCHANGE: neighbor 203.0.113.2 Up — State: Established (100 Gbps) ✓`;
      term.scrollTop = term.scrollHeight;
      el.querySelector('#cfg-onair').style.color = '#45d483';
      el.querySelector('#cfg-onair').textContent = '● ON AIR 4K 60FPS';
      el.querySelector('#lv6-tv').classList.add('live');
      el.querySelector('#lv6-tv-txt').textContent = '● ON AIR · 4K 60FPS LIVE';
      el.querySelector('#lv6-bak-node').className = 'flow-node ok click';
      el.querySelector('#lv6-bak-lbl').textContent = '203.0.113.2 ESTABLISHED ✓';
    };
    el.querySelector('#lv6-bak-node').addEventListener('click', () => activateBgp('neighbor 203.0.113.2 activate'));
    cli.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter') {
        const v = cli.value.trim(); cli.value = '';
        if (v.toLowerCase().includes('203.0.113.2')) activateBgp(v);
        else { term.textContent += `\nBronx-Core-RTR# ${v}\n% Gunakan: neighbor 203.0.113.2 activate`; term.scrollTop = term.scrollHeight; }
      }
    });
    el.querySelectorAll('[data-cli]').forEach((b) => b.addEventListener('click', () => activateBgp(b.dataset.cli)));
    el.querySelector('#cfg-apply').addEventListener('click', () => {
      if (!bgpUp) return showError('Klik blok "Backup 100G: STANDBY" atau jalankan "neighbor 203.0.113.2 activate"!');
      finishSuccess('BGP ESTABLISHED & SIARAN 4K ON AIR ✓ — The Bronx ONLINE!');
    });
  }
}
