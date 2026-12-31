// repair3d/nettrace-os.js — Authentic Workstation Desktop "NetTrace OS" (Multi-Window, Split View, Live 60 FPS Monitor, Custom SVG Icons)
// Progressive 6-Level SMK TKJ Curriculum: IPv4 /24 -> Wi-Fi & DHCP -> DNS vs Ping -> Switch STP -> Firewall & VLAN -> Routing Failover

let osOverlay = null;
let osSession = null;
let osRafId = 0;
let osClockTimer = null;

// Crisp Custom Vector App Icons (Zero standard emoji!)
const SVG_ICONS = {
  topo: `<svg viewBox="0 0 24 24" width="22" height="22" fill="none"><path d="M6 3h8l5 5v13a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z" fill="#e2e8f0" fill-opacity=".14" stroke="#93c5fd" stroke-width="1.6"/><path d="M14 3v5h5" stroke="#93c5fd" stroke-width="1.6"/><path d="M8 12h8M8 16h6" stroke="#e2e8f0" stroke-width="1.6" stroke-linecap="round"/></svg>`,
  net: `<svg viewBox="0 0 24 24" width="22" height="22" fill="none"><circle cx="12" cy="12" r="8.5" stroke="#38bdf8" stroke-width="1.6" fill="#0ea5e9" fill-opacity=".14"/><ellipse cx="12" cy="12" rx="4" ry="8.5" stroke="#38bdf8" stroke-width="1.4"/><path d="M3.8 12h16.4M5.5 7.5h13M5.5 16.5h13" stroke="#38bdf8" stroke-width="1.2"/></svg>`,
  browser: `<svg viewBox="0 0 24 24" width="22" height="22" fill="none"><rect x="3" y="4" width="18" height="16" rx="3" fill="#6366f1" fill-opacity=".15" stroke="#818cf8" stroke-width="1.6"/><path d="M3 9h18" stroke="#818cf8" stroke-width="1.4"/><circle cx="6.2" cy="6.5" r=".8" fill="#fb7185"/><circle cx="8.8" cy="6.5" r=".8" fill="#facc15"/><circle cx="11.4" cy="6.5" r=".8" fill="#45d483"/><circle cx="12" cy="14.5" r="3" stroke="#c7d2fe" stroke-width="1.4"/></svg>`,
  term: `<svg viewBox="0 0 24 24" width="22" height="22" fill="none"><rect x="3" y="4" width="18" height="16" rx="3" fill="#020617" stroke="#38bdf8" stroke-width="1.6"/><path d="M7.5 10l3 2.5-3 2.5M12.5 15h4" stroke="#45d483" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  mon: `<svg viewBox="0 0 24 24" width="22" height="22" fill="none"><rect x="3" y="4" width="18" height="16" rx="3" fill="#052e16" fill-opacity=".45" stroke="#45d483" stroke-width="1.6"/><path d="M5.5 14h3l2-5 3 8 2-4h3" stroke="#45d483" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  mentor: `<svg viewBox="0 0 24 24" width="22" height="22" fill="none"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.7.5 1.1 1.2 1.2 2.1h4.6c.1-.9.5-1.6 1.2-2.1A6 6 0 0 0 12 3z" fill="#facc15" fill-opacity=".18" stroke="#facc15" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  start: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none"><rect x="3" y="3" width="8" height="8" rx="1.5" fill="#38bdf8"/><rect x="13" y="3" width="8" height="8" rx="1.5" fill="#38bdf8" fill-opacity=".75"/><rect x="3" y="13" width="8" height="8" rx="1.5" fill="#38bdf8" fill-opacity=".75"/><rect x="13" y="13" width="8" height="8" rx="1.5" fill="#facc15"/></svg>`,
  netOff: `<svg viewBox="0 0 20 20" width="16" height="16" fill="none"><path d="M2 15h4v-3H2v3zm6 0h4V9H8v6zm6 0h4V5h-4v10z" fill="#475569"/><path d="M13 3l4 4m0-4l-4 4" stroke="#ef4444" stroke-width="2" stroke-linecap="round"/></svg>`,
  netOn: `<svg viewBox="0 0 20 20" width="16" height="16" fill="none"><path d="M2 15h4v-3H2v3zm6 0h4V9H8v6zm6 0h4V5h-4v10z" fill="#45d483"/></svg>`,
};

function injectOSStyles() {
  if (document.getElementById('ntos-styles')) return;
  const s = document.createElement('style');
  s.id = 'ntos-styles';
  s.textContent = `
    #ntos-overlay {
      position: fixed; inset: 0; z-index: 64;
      display: none; align-items: center; justify-content: center;
      background: radial-gradient(circle at 50% 42%, #0c1322 0%, #03050a 100%);
      padding: 10px;
      font-family: "Plus Jakarta Sans", system-ui, -apple-system, sans-serif;
      color: #f1f5f9;
      user-select: text;
    }
    #ntos-overlay.open { display: flex; }

    /* Authentic Matte-Black Workstation Monitor Bezel */
    .ntos-monitor {
      width: min(1200px, 98.5vw);
      height: min(725px, 96vh);
      background: #0d1016;
      border: 9px solid #161b24;
      border-bottom-width: 24px;
      border-radius: 16px;
      box-shadow:
        0 40px 100px rgba(0, 0, 0, 0.9),
        0 0 0 1px rgba(255, 255, 255, 0.09),
        inset 0 0 0 1px rgba(0, 0, 0, 0.8);
      display: flex; flex-direction: column; overflow: visible; position: relative;
      animation: ntosZoomIn 0.38s cubic-bezier(0.16, 1, 0.3, 1) both;
    }
    @keyframes ntosZoomIn {
      from { opacity: 0; transform: scale(0.88); filter: blur(5px); }
      to { opacity: 1; transform: scale(1); filter: blur(0); }
    }
    .ntos-bezel-chin {
      position: absolute; left: 0; right: 0; bottom: -22px; height: 20px;
      display: flex; align-items: center; justify-content: space-between; padding: 0 16px;
      pointer-events: none; font-family: "JetBrains Mono", monospace; font-size: 9px; color: #475569;
    }
    .ntos-bezel-brand { letter-spacing: 0.22em; font-weight: 700; color: #64748b; }
    .ntos-power-led {
      width: 7px; height: 7px; border-radius: 50%;
      background: #45d483; box-shadow: 0 0 8px #45d483;
    }
    .ntos-asset-tag {
      padding: 1px 6px; border-radius: 3px; background: rgba(250, 204, 21, 0.14);
      border: 1px solid rgba(250, 204, 21, 0.3); color: #eab308; font-size: 8.5px;
    }

    .ntos-screen {
      flex: 1; min-height: 0; border-radius: 6px; overflow: hidden;
      display: flex; flex-direction: column; position: relative;
      background: #060b14;
    }

    /* Brief Realistic BIOS Boot Overlay */
    .ntos-bios {
      position: absolute; inset: 0; z-index: 30;
      background: #03060c; padding: 26px 32px;
      font-family: "JetBrains Mono", monospace; font-size: 12.5px; line-height: 1.7; color: #94a3b8;
      display: flex; flex-direction: column; gap: 4px;
      transition: opacity 0.28s ease;
    }
    .ntos-bios.done { opacity: 0; pointer-events: none; }

    /* Modern Abstract Bloom Wallpaper */
    .ntos-desktop {
      flex: 1; min-height: 0; position: relative; overflow: hidden;
      display: grid; grid-template-columns: 96px 1fr;
      background:
        radial-gradient(58% 68% at 72% 28%, rgba(14, 165, 233, 0.26) 0%, transparent 62%),
        radial-gradient(48% 55% at 28% 78%, rgba(56, 189, 248, 0.18) 0%, transparent 62%),
        radial-gradient(38% 42% at 82% 82%, rgba(250, 204, 21, 0.11) 0%, transparent 60%),
        linear-gradient(155deg, #07101f 0%, #0d1b33 48%, #070d19 100%);
    }
    @media (max-width: 760px) {
      .ntos-desktop { grid-template-columns: 1fr; grid-template-rows: auto 1fr; }
    }

    /* Desktop Icon Column */
    .ntos-icons {
      padding: 12px 6px; display: flex; flex-direction: column; gap: 6px;
      z-index: 2; overflow-y: auto;
    }
    @media (max-width: 760px) {
      .ntos-icons { flex-direction: row; overflow-x: auto; padding: 6px; background: rgba(4, 8, 16, 0.45); }
    }
    .ntos-icon {
      display: flex; flex-direction: column; align-items: center; gap: 4px;
      padding: 8px 4px; border-radius: 8px;
      background: transparent; border: 1px solid transparent;
      color: #e2e8f0; cursor: pointer; text-align: center;
      font-size: 10.5px; font-weight: 500; line-height: 1.2;
      text-shadow: 0 1px 4px rgba(0, 0, 0, 0.85);
      transition: background 0.12s, border-color 0.12s; flex-shrink: 0;
    }
    .ntos-icon:hover { background: rgba(255, 255, 255, 0.1); border-color: rgba(255, 255, 255, 0.16); }
    .ntos-icon.active { background: rgba(56, 189, 248, 0.22); border-color: rgba(56, 189, 248, 0.5); }
    .ntos-glyph {
      width: 38px; height: 38px; border-radius: 10px;
      display: grid; place-items: center;
      background: rgba(15, 23, 42, 0.72); border: 1px solid rgba(255, 255, 255, 0.12);
      box-shadow: 0 6px 14px rgba(0, 0, 0, 0.35);
    }

    /* Multi-Window Workspace */
    .ntos-stage {
      padding: 12px 14px 12px 6px; display: flex; gap: 10px; min-height: 0; overflow: hidden; position: relative;
    }
    @media (max-width: 760px) { .ntos-stage { padding: 8px; flex-direction: column; } }

    .ntos-win {
      flex: 1; min-width: 0; min-height: 0; display: flex; flex-direction: column;
      background: rgba(15, 22, 36, 0.84);
      backdrop-filter: blur(22px) saturate(160%);
      -webkit-backdrop-filter: blur(22px) saturate(160%);
      border: 1px solid rgba(255, 255, 255, 0.14);
      border-radius: 11px; overflow: hidden;
      box-shadow: 0 22px 54px rgba(0, 0, 0, 0.52), inset 0 1px 0 rgba(255, 255, 255, 0.12);
      transition: opacity 0.15s, border-color 0.15s;
    }
    .ntos-win.focused { border-color: rgba(56, 189, 248, 0.45); }
    .ntos-win.dimmed { opacity: 0.9; }
    .ntos-win.side-pane { flex: 0.78; }

    .ntos-win-bar {
      display: flex; align-items: center; justify-content: space-between; gap: 10px;
      padding: 7px 11px; background: rgba(9, 14, 24, 0.86);
      border-bottom: 1px solid rgba(255, 255, 255, 0.09);
      font-size: 12px; font-weight: 600; color: #e2e8f0;
      user-select: none;
    }
    .ntos-win-title { display: flex; align-items: center; gap: 8px; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .ntos-win-ctrls { display: flex; align-items: center; gap: 4px; flex-shrink: 0; }
    .ntos-ctrl-btn {
      width: 26px; height: 22px; border-radius: 5px; border: none;
      background: transparent; color: #cbd5e1; cursor: pointer;
      display: grid; place-items: center; font-size: 11px; font-family: "JetBrains Mono", monospace;
      transition: background 0.12s, color 0.12s;
    }
    .ntos-ctrl-btn:hover { background: rgba(255, 255, 255, 0.12); color: #fff; }
    .ntos-ctrl-btn.split-on { background: rgba(56, 189, 248, 0.25); color: #38bdf8; }
    .ntos-ctrl-btn.close:hover { background: #dc2626; color: #fff; }

    .ntos-win-body {
      flex: 1; min-height: 0; overflow-y: auto; padding: 14px 16px;
      display: flex; flex-direction: column; gap: 12px;
    }

    /* Authentic In-App UI Elements */
    .os-h { font-family: "Chakra Petch", sans-serif; font-size: 17px; font-weight: 700; color: #f8fafc; }
    .os-sub { font-size: 12px; color: #94a3b8; line-height: 1.5; }
    .os-card {
      background: rgba(8, 13, 24, 0.72); border: 1px solid rgba(255, 255, 255, 0.1);
      border-radius: 9px; padding: 12px 14px;
    }
    .os-adapter {
      display: flex; align-items: center; justify-content: space-between; gap: 10px;
      padding: 10px 13px; border-radius: 9px;
      background: rgba(14, 165, 233, 0.08); border: 1px solid rgba(56, 189, 248, 0.24);
      font-family: "JetBrains Mono", monospace; font-size: 11px;
    }
    .os-txrx { display: inline-flex; gap: 5px; align-items: center; }
    .os-txrx i { width: 7px; height: 7px; border-radius: 50%; display: inline-block; animation: blinkLed 1.1s infinite; }
    @keyframes blinkLed { 0%, 100% { opacity: 1; } 50% { opacity: 0.25; } }

    .os-grid2 { display: grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); gap: 10px; }
    .os-field { display: flex; flex-direction: column; gap: 4px; }
    .os-field label { font-family: "JetBrains Mono", monospace; font-size: 10px; color: #94a3b8; letter-spacing: 0.05em; }
    .os-input, .os-select {
      background: #050a14; border: 1px solid rgba(148, 163, 184, 0.26); border-radius: 6px;
      padding: 8px 10px; color: #f8fafc; font-family: "JetBrains Mono", monospace; font-size: 12.5px; outline: none;
    }
    .os-input:focus, .os-select:focus { border-color: #38bdf8; box-shadow: 0 0 0 2px rgba(56, 189, 248, 0.2); }
    .os-btn {
      padding: 7px 13px; border-radius: 7px; border: 1px solid rgba(255, 255, 255, 0.16);
      background: rgba(30, 41, 59, 0.85); color: #f1f5f9; cursor: pointer;
      font-size: 12px; font-weight: 600; transition: all 0.12s;
    }
    .os-btn:hover { border-color: #38bdf8; background: rgba(14, 165, 233, 0.22); }
    .os-btn.primary { background: #0284c7; border-color: #38bdf8; color: #fff; }
    .os-btn.primary:hover { background: #0ea5e9; }
    .os-btn.ok { background: #15803d; border-color: #45d483; color: #fff; }
    .os-btn.danger { background: #7f1d1d; border-color: #ef4444; color: #fecaca; }

    /* Real Browser Chrome */
    .os-browser-tabs { display: flex; align-items: center; gap: 6px; margin-bottom: -4px; }
    .os-btab {
      padding: 5px 12px; border-radius: 7px 7px 0 0; font-size: 11px; font-weight: 600;
      background: #060b14; border: 1px solid rgba(255,255,255,0.12); border-bottom: none; color: #e2e8f0;
    }
    .os-urlbar {
      display: flex; gap: 8px; align-items: center; padding: 6px 10px;
      background: #050a13; border: 1px solid rgba(255, 255, 255, 0.14); border-radius: 8px;
      font-family: "JetBrains Mono", monospace; font-size: 11.5px; color: #7dd3fc;
    }

    /* ANSI Colored Terminal */
    .os-term {
      background: #03060c; border: 1px solid rgba(56, 189, 248, 0.22); border-radius: 8px;
      padding: 11px 13px; font-family: "JetBrains Mono", monospace; font-size: 11.8px;
      line-height: 1.55; color: #cbd5e1; min-height: 175px; max-height: 255px; overflow-y: auto;
    }
    .os-term .t-ok { color: #45d483; }
    .os-term .t-err { color: #fb7185; }
    .os-term .t-warn { color: #facc15; }
    .os-term .t-cmd { color: #38bdf8; font-weight: 600; }
    .os-cli-row { display: flex; gap: 7px; align-items: center; }
    .os-cli-row input { flex: 1; }
    .os-tokens { display: flex; flex-wrap: wrap; gap: 5px; }
    .os-tok {
      font-family: "JetBrains Mono", monospace; font-size: 10.8px;
      padding: 4px 8px; border-radius: 5px; cursor: pointer;
      background: rgba(56, 189, 248, 0.1); border: 1px solid rgba(56, 189, 248, 0.28); color: #7dd3fc;
    }
    .os-tok:hover { background: rgba(56, 189, 248, 0.24); color: #fff; }

    /* Spectrum, Table, TV & Alerts */
    .os-spec { display: grid; grid-template-columns: repeat(11, 1fr); gap: 5px; align-items: end; height: 108px; padding: 10px; background: #040811; border-radius: 8px; border: 1px solid rgba(255,255,255,0.1); }
    .os-spec-col { display: flex; flex-direction: column; align-items: center; gap: 4px; height: 100%; justify-content: flex-end; cursor: pointer; }
    .os-spec-bar { width: 100%; border-radius: 3px 3px 0 0; transition: all 0.2s; }
    .os-spec-col span { font-family: "JetBrains Mono", monospace; font-size: 9.5px; color: #94a3b8; }
    .os-spec-col.sel span { color: #38bdf8; font-weight: 700; }
    .os-table { width: 100%; border-collapse: collapse; font-family: "JetBrains Mono", monospace; font-size: 11px; }
    .os-table th, .os-table td { padding: 7px 9px; border-bottom: 1px solid rgba(255,255,255,0.1); text-align: left; }
    .os-table th { color: #94a3b8; font-size: 10px; }
    .os-alert { padding: 9px 12px; border-radius: 7px; font-size: 12px; line-height: 1.45; display: none; }
    .os-alert.err { display: block; background: rgba(239, 68, 68, 0.14); border-left: 3px solid #ef4444; color: #fecaca; }
    .os-alert.ok { display: block; background: rgba(69, 212, 131, 0.14); border-left: 3px solid #45d483; color: #bbf7d0; }
    .os-tv { height: 120px; border-radius: 9px; overflow: hidden; position: relative; display: flex; border: 1px solid rgba(255,255,255,0.2); }
    .os-tv .bar { flex: 1; }
    .os-tv.live { background: linear-gradient(135deg, #022c22, #082f49); }
    .os-tv.live .bar { display: none; }
    .os-tv-tag { position: absolute; inset: 0; display: grid; place-items: center; font-family: "Chakra Petch", sans-serif; font-size: 18px; font-weight: 700; background: rgba(0,0,0,0.5); color: #fb7185; }
    .os-tv.live .os-tv-tag { background: transparent; color: #45d483; }

    /* Live Oscilloscope Canvas */
    #ntos-live-graph { width: 100%; height: 170px; display: block; border-radius: 8px; background: #03070f; border: 1px solid rgba(56,189,248,0.22); }

    /* Authentic Modern Floating/Translucent Taskbar */
    .ntos-taskbar {
      height: 44px; padding: 0 12px;
      background: rgba(8, 12, 22, 0.92); backdrop-filter: blur(20px);
      border-top: 1px solid rgba(255, 255, 255, 0.1);
      display: flex; align-items: center; justify-content: space-between; gap: 10px;
      position: relative; z-index: 15;
    }
    .ntos-tb-left, .ntos-tb-center, .ntos-tb-right { display: flex; align-items: center; gap: 6px; }
    .ntos-start-btn {
      display: inline-flex; align-items: center; gap: 7px; padding: 5px 10px; border-radius: 7px;
      background: rgba(255, 255, 255, 0.06); border: 1px solid rgba(255, 255, 255, 0.1);
      color: #f8fafc; font-size: 11.5px; font-weight: 600; cursor: pointer;
    }
    .ntos-start-btn:hover { background: rgba(56, 189, 248, 0.18); border-color: rgba(56, 189, 248, 0.4); }
    .ntos-tb-app {
      position: relative; width: 36px; height: 34px; border-radius: 7px; border: 1px solid transparent;
      background: transparent; cursor: pointer; display: grid; place-items: center;
      transition: background 0.12s;
    }
    .ntos-tb-app:hover { background: rgba(255, 255, 255, 0.1); }
    .ntos-tb-app.open { background: rgba(255, 255, 255, 0.09); border-color: rgba(255, 255, 255, 0.12); }
    .ntos-tb-app.open::after {
      content: ""; position: absolute; bottom: 2px; width: 14px; height: 3px;
      border-radius: 99px; background: #38bdf8;
    }
    .ntos-tray-clock {
      text-align: right; font-family: "JetBrains Mono", monospace; font-size: 10px; line-height: 1.25; color: #e2e8f0; padding: 0 4px;
    }
    .ntos-tray-clock span { display: block; color: #94a3b8; font-size: 9px; }
    #ntos-tray-spark { width: 42px; height: 18px; display: block; border-radius: 3px; background: rgba(255,255,255,0.04); }

    /* Start Menu Popup */
    .ntos-start-menu {
      position: absolute; left: 10px; bottom: 52px; width: 270px; z-index: 25;
      background: rgba(12, 18, 32, 0.96); backdrop-filter: blur(24px);
      border: 1px solid rgba(255, 255, 255, 0.16); border-radius: 12px; padding: 14px;
      box-shadow: 0 24px 60px rgba(0, 0, 0, 0.78);
      display: none; flex-direction: column; gap: 10px;
    }
    .ntos-start-menu.open { display: flex; }

    /* Windows-Style System Notification Toast */
    .ntos-toast {
      position: absolute; right: 14px; bottom: 54px; z-index: 24; width: 310px;
      padding: 12px 14px; border-radius: 10px;
      background: rgba(11, 19, 34, 0.96); border: 1px solid rgba(69, 212, 131, 0.55);
      box-shadow: 0 18px 46px rgba(0,0,0,0.72); display: none;
    }
    .ntos-toast.show { display: block; animation: ntosZoomIn 0.22s ease; }
    .ntos-toast-k { font-family: "JetBrains Mono", monospace; font-size: 9.5px; color: #45d483; letter-spacing: 0.06em; margin-bottom: 3px; }
    .ntos-toast-m { font-size: 12px; color: #f1f5f9; line-height: 1.4; }
  `;
  document.head.appendChild(s);
}

export function isNetTraceOSOpen() { return Boolean(osSession); }

function stopLoops() {
  if (osRafId) { cancelAnimationFrame(osRafId); osRafId = 0; }
  if (osClockTimer) { clearInterval(osClockTimer); osClockTimer = null; }
}

export function closeNetTraceOS() {
  if (!osSession) return;
  const onCancel = osSession.onCancel;
  osSession = null;
  stopLoops();
  if (osOverlay) osOverlay.classList.remove('open');
  if (document.activeElement?.blur) document.activeElement.blur();
  if (onCancel) onCancel();
}

export function openNetTraceOS(building, opts = {}) {
  injectOSStyles();
  stopLoops();
  if (!osOverlay) {
    osOverlay = document.createElement('div');
    osOverlay.id = 'ntos-overlay';
    document.body.appendChild(osOverlay);
  }
  const { onPass, onCancel, playSfx } = opts;
  const sfx = (k) => { if (playSfx) playSfx(k); };
  const issue = building.issueType;
  let wrongs = 0;
  let hintLevel = 0;
  let solved = false;

  // Multi-window state: Main active app + optional Split View pinned side pane (default: Topologi.txt open beside main app!)
  let activeApp = issue === 'dhcp_gateway' || issue === 'firewall_vlan' ? 'browser' : (issue === 'ip_conflict' || issue === 'bgp_fiber' ? 'term' : 'net');
  let splitTopoOpen = true;
  let startMenuOpen = false;
  const cmdHistory = [];
  let histIdx = -1;

  osSession = { building, onCancel };

  const st = {
    ip: '169.254.42.19', mask: '255.255.0.0', gw: '', pingedOk: false,
    ch: 6, dhcpOn: false, poolStart: '192.168.5.10', poolEnd: '192.168.5.100',
    dns: '0.0.0.0', pingIpDone: false, pingHostTried: false,
    stpOn: false, checkedSwitch: false,
    rule443: 'DROP', vlan: '99',
    routeBackup: false,
    termLines: [],
  };

  const CASES = {
    cable_t568b: {
      title: 'Lv 1 · Sekolah Manhattan — IPv4 & Subnetting /24',
      topo: `=== TOPOLOGI LAB KOMPUTER SEKOLAH ===
Jaringan LAN   : 192.168.10.0 /24
Router Gateway : 192.168.10.1
IP Terpakai    : 192.168.10.2 – 192.168.10.20
IP Tersedia    : 192.168.10.21 – 192.168.10.254

KELUHAN GURU:
"Kabel PC-20 sudah dicrimping ulang, tapi komputer masih kena APIPA dan tidak bisa ping ke Router sekolah."`,
      termInit: [
        { cls: '', txt: 'NetTrace OS Terminal [PC-LAB-20]' },
        { cls: 't-warn', txt: "Ketik 'ipconfig' untuk cek IP, atau 'ping 192.168.10.1' setelah mengatur IPv4." },
      ],
      tokens: ['ipconfig', 'ping', '192.168.10.1', 'clear'],
      hints: [
        'Petunjuk 1 (Observasi): Jalankan "ipconfig" di Terminal lalu bandingkan IP saat ini dengan jaringan di Topologi.txt.',
        'Petunjuk 2 (Teori TKJ): Prefix /24 = Subnet Mask 255.255.255.0, 3 oktet pertama wajib sama (192.168.10.x), dan hindari IP .1–.20 yang sudah terpakai.',
        'Petunjuk 3 (Langkah): Isi IP = 192.168.10.25, Subnet = 255.255.255.0, Gateway = 192.168.10.1 → Simpan → jalankan "ping 192.168.10.1".',
      ],
    },
    dhcp_gateway: {
      title: 'Lv 2 · Kafe SoHo — Channel Wi-Fi & DHCP Server',
      topo: `=== JARINGAN KAFE SOHO ===
IP Router Kafe : 192.168.1.1 /24
Target Klien   : 18 HP/Laptop pelanggan (DHCP)
Info Spektrum  : Wi-Fi tetangga padat di Ch 4–8.

KELUHAN KASIR:
"Access Point sudah di-reset, tapi pelanggan tetap gagal dapat IP otomatis & sinyal lemot. Cek Router 192.168.1.1 di Browser!"`,
      termInit: [
        { cls: '', txt: 'NetTrace OS Terminal [SOHO-TECH]' },
        { cls: 't-warn', txt: 'Buka Browser Admin (192.168.1.1) untuk cek spektrum Wi-Fi & DHCP Pool.' },
      ],
      tokens: ['ping', '192.168.1.1', 'ipconfig', 'clear'],
      hints: [
        'Petunjuk 1 (Observasi): Cek 3 hal di Browser Admin: grafik kepadatan Channel, status saklar DHCP, dan subnet DHCP Pool.',
        'Petunjuk 2 (Teori TKJ): Kanal non-overlapping Wi-Fi 2.4 GHz adalah 1, 6, 11. DHCP Pool wajib satu subnet dengan Router (192.168.1.x).',
        'Petunjuk 3 (Langkah): Pilih Ch 1 atau Ch 11, aktifkan DHCP ON, ubah Pool ke 192.168.1.10 – 192.168.1.100, lalu Simpan.',
      ],
    },
    wan_dns: {
      title: 'Lv 3 · Klinik Brooklyn — Diagnosa IP vs DNS',
      topo: `=== SERVER KLINIK BROOKLYN ===
Link Fiber SFP+ : -4.2 dBm (FISIK NORMAL)
IP Server Lokal : 10.40.12.50 /24
Gateway Klinik  : 10.40.12.1
Domain Aplikasi : klinik-nyc.local

KELUHAN DOKTER:
"Fiber sudah terpasang, tapi Browser gagal membuka klinik-nyc.local. Cek lewat Terminal: koneksi IP yang mati atau DNS-nya?"`,
      termInit: [
        { cls: '', txt: 'NetTrace OS Terminal [KLINIK-PC-01]' },
        { cls: 't-warn', txt: "Bandingkan 'ping 8.8.8.8' dengan 'ping klinik-nyc.local' untuk isolasi masalah!" },
      ],
      tokens: ['ping', '8.8.8.8', 'klinik-nyc.local', 'nslookup', 'clear'],
      hints: [
        'Petunjuk 1 (Observasi): Jalankan "ping 8.8.8.8" lalu "ping klinik-nyc.local". Jika ping IP jalan tapi domain gagal, masalahnya di DNS.',
        'Petunjuk 2 (Teori TKJ): DNS menerjemahkan nama domain ke IP. Jika DNS masih 0.0.0.0, browser tidak bisa membuka alamat domain.',
        'Petunjuk 3 (Langkah): Di Network Settings isi DNS = 8.8.8.8 atau 1.1.1.1 → Simpan → buka Browser & klik Konfirmasi.',
      ],
    },
    ip_conflict: {
      title: 'Lv 4 · Kantor Midtown — Switch Loop & STP',
      topo: `=== CORE SWITCH KANTOR MIDTOWN ===
Perangkat      : Midtown-SW01 (24-Port Managed)
IP Manajemen   : 10.20.0.2 (SSH Aktif)
Gejala         : Beban trafik 96% (Broadcast Storm).

KELUHAN ADMIN:
"Kabel loop fisik sudah dicabut, tapi proteksi Spanning-Tree (STP) di Switch masih mati. Aktifkan STP lewat Terminal Switch!"`,
      termInit: [
        { cls: '', txt: 'SSH admin@10.20.0.2 — Midtown-SW01#' },
        { cls: 't-err', txt: '%WARNING: Traffic load 96% on Gi0/8! Jalankan "show spanning-tree".' },
      ],
      tokens: ['show', 'spanning-tree', 'mode', 'rapid-pvst', 'clear'],
      hints: [
        'Petunjuk 1 (Observasi): Jalankan "show spanning-tree" di Terminal & cek Live Monitor (grafik trafik merah 96%).',
        'Petunjuk 2 (Teori TKJ): Spanning-Tree Protocol (rapid-pvst) otomatis memblokir jalur loop agar Broadcast Storm berhenti.',
        'Petunjuk 3 (Langkah): Ketik atau rangkai "spanning-tree mode rapid-pvst" di Terminal lalu tekan Enter.',
      ],
    },
    firewall_vlan: {
      title: 'Lv 5 · Bursa Jersey City — Firewall 443 & VLAN',
      topo: `=== KEAMANAN & VLAN BURSA JERSEY CITY ===
Tabel VLAN:
  • VLAN 10 : Admin & Kantor
  • VLAN 20 : Terminal Trading Bursa (WAJIB!)
  • VLAN 99 : Wi-Fi Tamu (Terisolasi)

Web Bursa : https://bursa.nyc (TCP 443)

KELUHAN TRADER:
"PC Trading gagal login HTTPS dan nyasar di jaringan tamu. Cek Firewall Log di Browser & pindah VLAN di Network Settings!"`,
      termInit: [
        { cls: '', txt: 'NetTrace OS Terminal [TRADING-04]' },
        { cls: 't-warn', txt: 'Cek Log Firewall di Browser Admin & ubah VLAN di Network Settings.' },
      ],
      tokens: ['ipconfig', 'ping', 'bursa.nyc', 'clear'],
      hints: [
        'Petunjuk 1 (Observasi): Baca Firewall Log di Browser Admin untuk melihat port HTTPS mana yang berstatus DROP.',
        'Petunjuk 2 (Teori TKJ): HTTPS memakai TCP Port 443. Selain mengizinkan 443 (ALLOW), PC Trading wajib masuk VLAN 20.',
        'Petunjuk 3 (Langkah): Ubah Rule #2 (TCP 443) → ALLOW di Browser Firewall, lalu ubah VLAN → 20 di Network Settings.',
      ],
    },
    bgp_fiber: {
      title: 'Lv 6 · Studio TV The Bronx — Routing & Failover ISP',
      topo: `=== ROUTER CORE STUDIO TV THE BRONX ===
Perangkat    : Bronx-Core-RTR
ISP Utama    : 203.0.113.1 (FIBER CUT / DOWN)
ISP Cadangan : 203.0.113.2 (100G — STANDBY)

KELUHAN PRODUSER:
"Line Card baru sudah aktif, tapi siaran 4K masih NO SIGNAL! Cek tabel routing & alihkan ke ISP Cadangan."`,
      termInit: [
        { cls: '', txt: 'SSH admin@bronx-core-rtr#' },
        { cls: 't-err', txt: '%LINK-DOWN: Primary ISP 203.0.113.1 unreachable. Jalankan "show route".' },
      ],
      tokens: ['show', 'route', 'neighbor', '203.0.113.2', 'activate', 'clear'],
      hints: [
        'Petunjuk 1 (Observasi): Jalankan "show route" di Terminal untuk melihat IP ISP yang mati vs yang standby.',
        'Petunjuk 2 (Teori TKJ): Saat ISP utama putus, aktifkan jalur failover ke neighbor/gateway ISP cadangan 203.0.113.2.',
        'Petunjuk 3 (Langkah): Ketik atau rangkai "neighbor 203.0.113.2 activate" di Terminal lalu tekan Enter.',
      ],
    },
  };

  const C = CASES[issue] || CASES.cable_t568b;
  st.termLines = [...C.termInit];

  const APPS = [
    { id: 'topo', label: 'Topologi.txt' },
    { id: 'net', label: 'Network Settings' },
    { id: 'browser', label: 'Browser Admin' },
    { id: 'term', label: 'Terminal CLI' },
    { id: 'mon', label: 'Live Monitor' },
    { id: 'mentor', label: 'Catatan Mentor' },
  ];

  // Live 60 FPS Telemetry History for Oscilloscope & Tray Sparkline
  const hist = new Array(60).fill(issue === 'ip_conflict' ? 95 : 12);

  function showToast(kicker, msg) {
    const t = osOverlay.querySelector('#ntos-toast');
    if (!t) return;
    t.innerHTML = `<div class="ntos-toast-k">${kicker}</div><div class="ntos-toast-m">${msg}</div>`;
    t.classList.add('show');
  }

  function completeOS(msg) {
    if (solved) return;
    solved = true;
    sfx('success');
    const netIco = osOverlay.querySelector('#ntos-tray-net');
    if (netIco) netIco.innerHTML = SVG_ICONS.netOn;
    showToast('JARINGAN TERHUBUNG · ONLINE ✓', msg);
    setTimeout(() => {
      osSession = null;
      stopLoops();
      osOverlay.classList.remove('open');
      if (document.activeElement?.blur) document.activeElement.blur();
      if (onPass) onPass(building, wrongs);
    }, 1600);
  }

  function setAlert(el, type, msg) {
    if (!el) return;
    el.className = `os-alert ${type}`;
    el.textContent = msg;
    if (type === 'err') { wrongs++; sfx('error'); }
  }

  function pushTerm(cls, txt) { st.termLines.push({ cls, txt }); }

  function runCliCommand(raw) {
    const cmd = raw.trim();
    if (!cmd) return;
    cmdHistory.push(cmd);
    histIdx = cmdHistory.length;
    const lc = cmd.toLowerCase();
    if (lc === 'clear') { st.termLines = []; renderWindows(); return; }
    pushTerm('t-cmd', `$ ${cmd}`);

    if (lc === 'help') {
      pushTerm('t-warn', `Perintah tersedia: ${C.tokens.join(', ')}, clear`);
    } else if (lc === 'ipconfig') {
      if (issue === 'cable_t568b') {
        pushTerm('', `Ethernet adapter Lab-LAN (1000 Mbps):`);
        pushTerm(st.ip.startsWith('169.') ? 't-err' : 't-ok', `  IPv4 Address . . . : ${st.ip}`);
        pushTerm('', `  Subnet Mask  . . . : ${st.mask}`);
        pushTerm('', `  Default Gateway  . : ${st.gw || '(kosong)'}`);
      } else if (issue === 'wan_dns') {
        pushTerm('', `Ethernet adapter Klinik-Fiber:\n  IPv4: 10.40.12.50 | GW: 10.40.12.1`);
        pushTerm(st.dns === '0.0.0.0' ? 't-err' : 't-ok', `  DNS Server . . . . : ${st.dns}`);
      } else if (issue === 'firewall_vlan') {
        pushTerm(st.vlan === '20' ? 't-ok' : 't-warn', `Ethernet Trading-04: VLAN ${st.vlan} (IP 10.50.${st.vlan}.14)`);
      } else {
        pushTerm('t-ok', `Ethernet adapter ETH0: Link UP 1000 Mbps Full-Duplex.`);
      }
    } else if (lc.startsWith('ping ')) {
      const target = lc.slice(5).trim();
      if (issue === 'cable_t568b') {
        const p = st.ip.trim().split('.');
        const h = Number(p[3]);
        const okSub = p.length === 4 && p[0] === '192' && p[1] === '168' && p[2] === '10' && h >= 21 && h <= 254;
        if (target === '192.168.10.1' && okSub && st.mask.trim() === '255.255.255.0' && st.gw.trim() === '192.168.10.1') {
          st.pingedOk = true;
          pushTerm('t-ok', `Reply from 192.168.10.1: bytes=32 time=2ms TTL=64 ✓`);
          pushTerm('t-ok', `Reply from 192.168.10.1: bytes=32 time=1ms TTL=64 ✓ (0% loss)`);
          completeOS('IPv4 /24 & Ping Gateway Sukses — Sekolah Manhattan ONLINE!');
        } else {
          pushTerm('t-err', `PING ${target}: Request timed out / General failure.`);
          pushTerm('t-warn', `(Periksa IPv4, Subnet Mask, & Gateway di Network Settings!)`);
          sfx('error');
        }
      } else if (issue === 'wan_dns') {
        if (target === '8.8.8.8' || target === '1.1.1.1') {
          st.pingIpDone = true;
          pushTerm('t-ok', `Reply from ${target}: bytes=32 time=11ms TTL=56 ✓`);
          pushTerm('t-warn', `[Diagnosa] Ping IP internet BERHASIL — kabel & gateway normal!`);
        } else if (target === 'klinik-nyc.local') {
          st.pingHostTried = true;
          if (st.dns === '8.8.8.8' || st.dns === '1.1.1.1' || st.dns === '9.9.9.9') {
            pushTerm('t-ok', `Reply from klinik-nyc.local [10.40.12.50]: time=4ms ✓`);
          } else {
            pushTerm('t-err', `Ping request could not find host klinik-nyc.local.`);
            pushTerm('t-warn', `[Diagnosa] Nama domain gagal di-resolve — cek DNS Server!`);
          }
        } else {
          pushTerm('t-ok', `Reply from ${target}: time=8ms TTL=64`);
        }
      } else {
        pushTerm('t-ok', `Reply from ${target}: time=5ms TTL=64`);
      }
    } else if (lc.startsWith('nslookup')) {
      if (st.dns === '8.8.8.8' || st.dns === '1.1.1.1' || st.dns === '9.9.9.9') {
        pushTerm('t-ok', `Server: ${st.dns} → klinik-nyc.local = 10.40.12.50 (RESOLVED ✓)`);
      } else {
        pushTerm('t-err', `*** DNS request timed out (DNS Server: ${st.dns})`);
      }
    } else if (lc.includes('show spanning-tree') || lc.includes('show interfaces')) {
      st.checkedSwitch = true;
      if (st.stpOn) pushTerm('t-ok', `Spanning-Tree: RAPID-PVST ✓ | Port Gi0/8: BLK | Load: 4%`);
      else pushTerm('t-err', `% Spanning-Tree DISABLED! Port Gi0/8 Broadcast Storm 96%!`);
    } else if (lc.includes('spanning-tree') && lc.includes('rapid-pvst') && issue === 'ip_conflict') {
      st.stpOn = true;
      pushTerm('t-ok', `%STP-5-ENABLED: rapid-pvst aktif. Port Gi0/8 → BLK. Beban turun ke 4% ✓`);
      completeOS('STP Rapid-PVST Aktif & Broadcast Storm Terhenti — Kantor Midtown ONLINE!');
    } else if (lc.includes('show route') || lc.includes('show ip bgp')) {
      if (st.routeBackup) pushTerm('t-ok', `0.0.0.0/0 via 203.0.113.2 (Backup ISP 100G) — ESTABLISHED ✓`);
      else {
        pushTerm('t-err', `203.0.113.1 (ISP Utama)    : DOWN (Fiber Cut)`);
        pushTerm('t-warn', `203.0.113.2 (ISP Cadangan) : STANDBY (Admin-Down)`);
      }
    } else if ((lc.includes('203.0.113.2') && (lc.includes('activate') || lc.includes('route'))) && issue === 'bgp_fiber') {
      st.routeBackup = true;
      pushTerm('t-ok', `%ROUTING-5-FAILOVER: 203.0.113.2 ACTIVE (100 Gbps) ✓ — SIARAN 4K ON AIR!`);
      completeOS('Failover ISP Cadangan 203.0.113.2 Aktif — Studio TV The Bronx ON AIR!');
    } else {
      pushTerm('t-err', `Perintah tidak dikenali. Ketik 'help' atau gunakan token perintah di bawah.`);
    }
    sfx('click');
    renderWindows();
  }

  function renderMainContent(body, winTitle) {
    if (activeApp === 'topo') {
      winTitle.innerHTML = `${SVG_ICONS.topo} <span>Topologi.txt — ${building.name}</span>`;
      body.innerHTML = `
        <div class="os-h">${C.title}</div>
        <div class="os-card" style="font-family:'JetBrains Mono',monospace;font-size:12px;line-height:1.65;white-space:pre-wrap;color:#e2e8f0">${C.topo}</div>
      `;
    } else if (activeApp === 'net') {
      winTitle.innerHTML = `${SVG_ICONS.net} <span>Network & Internet Settings</span>`;
      const adapterHeader = `
        <div class="os-adapter">
          <div><b style="color:#f8fafc">ETH0 · Realtek PCIe GbE</b><div style="color:#94a3b8;font-size:10px">1000 Mbps Full-Duplex · Link Fisik OK ✓</div></div>
          <span class="os-txrx"><i style="background:#45d483"></i>TX <i style="background:#38bdf8;animation-delay:.4s"></i>RX</span>
        </div>
      `;
      if (issue === 'cable_t568b') {
        body.innerHTML = `${adapterHeader}
          <div class="os-h">Konfigurasi IPv4 Statis</div>
          <div class="os-grid2">
            <div class="os-field"><label>IPv4 ADDRESS</label><input class="os-input" id="f-ip" value="${st.ip}" placeholder="192.168.10.x"></div>
            <div class="os-field"><label>SUBNET MASK</label><input class="os-input" id="f-mask" value="${st.mask}" placeholder="255.255.255.0"></div>
            <div class="os-field"><label>DEFAULT GATEWAY</label><input class="os-input" id="f-gw" value="${st.gw}" placeholder="IP Router"></div>
          </div>
          <div class="os-alert" id="os-alert"></div>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <button type="button" class="os-btn primary" id="btn-save-ip">Terapkan IPv4</button>
            <button type="button" class="os-btn" data-go="term">Uji Ping di Terminal →</button>
          </div>
        `;
        body.querySelector('[data-go]').addEventListener('click', () => { sfx('click'); activeApp = 'term'; renderWindows(); });
        body.querySelector('#btn-save-ip').addEventListener('click', () => {
          st.ip = body.querySelector('#f-ip').value.trim();
          st.mask = body.querySelector('#f-mask').value.trim();
          st.gw = body.querySelector('#f-gw').value.trim();
          const al = body.querySelector('#os-alert');
          const p = st.ip.split('.'); const h = Number(p[3]);
          if (p.length !== 4 || p[0] !== '192' || p[1] !== '168' || p[2] !== '10' || isNaN(h)) return setAlert(al, 'err', `Subnet Mismatch! ${st.ip} di luar jaringan 192.168.10.0/24.`);
          if (h === 1) return setAlert(al, 'err', 'IP Conflict! 192.168.10.1 dipakai oleh Router Gateway.');
          if (h >= 2 && h <= 20) return setAlert(al, 'err', `IP Conflict! ${st.ip} sudah terpakai PC Lab 01–19 (pilih .21–.254).`);
          if (h < 1 || h > 254) return setAlert(al, 'err', 'Host ID harus 21–254.');
          if (st.mask !== '255.255.255.0') return setAlert(al, 'err', `Subnet Mask ${st.mask} tidak sesuai prefix /24!`);
          if (st.gw !== '192.168.10.1') return setAlert(al, 'err', 'Default Gateway harus mengarah ke Router 192.168.10.1.');
          sfx('click');
          setAlert(al, 'ok', 'IPv4 tersimpan ✓ — Buka Terminal CLI & jalankan "ping 192.168.10.1" untuk verifikasi!');
        });
      } else if (issue === 'wan_dns') {
        body.innerHTML = `${adapterHeader}
          <div class="os-h">Pengaturan DNS Server</div>
          <div class="os-grid2">
            <div class="os-field"><label>PREFERRED DNS SERVER</label><input class="os-input" id="f-dns" value="${st.dns}" placeholder="8.8.8.8 atau 1.1.1.1"></div>
          </div>
          <div class="os-alert" id="os-alert"></div>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <button type="button" class="os-btn primary" id="btn-save-dns">Simpan DNS</button>
            <button type="button" class="os-btn" data-go="browser">Cek Web Klinik di Browser →</button>
          </div>
        `;
        body.querySelector('[data-go]').addEventListener('click', () => { sfx('click'); activeApp = 'browser'; renderWindows(); });
        body.querySelector('#btn-save-dns').addEventListener('click', () => {
          st.dns = body.querySelector('#f-dns').value.trim();
          const al = body.querySelector('#os-alert');
          if (st.dns !== '8.8.8.8' && st.dns !== '1.1.1.1' && st.dns !== '9.9.9.9') return setAlert(al, 'err', `DNS ${st.dns} tidak merespons! Gunakan DNS publik valid (8.8.8.8 / 1.1.1.1).`);
          sfx('click');
          setAlert(al, 'ok', `DNS ${st.dns} tersimpan ✓ — Buka Browser Admin untuk memuat ulang klinik-nyc.local!`);
        });
      } else if (issue === 'firewall_vlan') {
        body.innerHTML = `${adapterHeader}
          <div class="os-h">Pengaturan Interface VLAN</div>
          <div class="os-grid2">
            <div class="os-field">
              <label>SWITCH PORT VLAN ID</label>
              <select class="os-select" id="f-vlan">
                <option value="10" ${st.vlan === '10' ? 'selected' : ''}>VLAN 10 — Admin & Kantor</option>
                <option value="20" ${st.vlan === '20' ? 'selected' : ''}>VLAN 20 — Terminal Trading Bursa</option>
                <option value="99" ${st.vlan === '99' ? 'selected' : ''}>VLAN 99 — Wi-Fi Tamu (Terisolasi)</option>
              </select>
            </div>
          </div>
          <div class="os-alert" id="os-alert"></div>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <button type="button" class="os-btn primary" id="btn-save-vlan">Terapkan VLAN</button>
            <button type="button" class="os-btn" data-go="browser">Cek Firewall Admin →</button>
          </div>
        `;
        body.querySelector('[data-go]').addEventListener('click', () => { sfx('click'); activeApp = 'browser'; renderWindows(); });
        body.querySelector('#btn-save-vlan').addEventListener('click', () => {
          st.vlan = body.querySelector('#f-vlan').value;
          const al = body.querySelector('#os-alert');
          if (st.vlan !== '20') return setAlert(al, 'err', `VLAN ${st.vlan} bukan jaringan Trading! Cek Topologi.txt.`);
          if (st.rule443 !== 'ALLOW') { sfx('click'); return setAlert(al, 'ok', 'VLAN 20 aktif ✓ — Sekarang buka Browser Admin & ubah Rule Firewall 443 → ALLOW!'); }
          completeOS('Firewall Port 443 ALLOW & VLAN 20 Aktif — Bursa Jersey City ONLINE!');
        });
      } else {
        body.innerHTML = `${adapterHeader}<div class="os-card os-sub">Adapter fisik ETH0 aktif normal. Lanjutkan diagnosa lewat <b>Browser Admin</b> atau <b>Terminal CLI</b> sesuai Topologi.txt.</div>`;
      }
    } else if (activeApp === 'browser') {
      winTitle.innerHTML = `${SVG_ICONS.browser} <span>NetTrace Browser</span>`;
      if (issue === 'dhcp_gateway') {
        const noise = [12, 22, 48, 72, 88, 96, 86, 68, 42, 20, 10];
        body.innerHTML = `
          <div class="os-browser-tabs"><span class="os-btab">SoHo Router · 192.168.1.1</span></div>
          <div class="os-urlbar"><span>🔒</span><span>http://192.168.1.1/wireless-dhcp</span><span style="margin-left:auto;cursor:pointer" id="br-reload">↻</span></div>
          <div class="os-sub"><b>1. Spektrum Wi-Fi 2.4 GHz</b> (Klik channel yang bersih dari interferensi):</div>
          <div class="os-spec">
            ${noise.map((n, idx) => {
              const ch = idx + 1;
              const col = n > 65 ? '#ef4444' : n > 35 ? '#facc15' : '#45d483';
              return `<div class="os-spec-col ${st.ch === ch ? 'sel' : ''}" data-ch="${ch}">
                <div class="os-spec-bar" style="height:${n}%;background:${st.ch === ch ? '#38bdf8' : col}"></div>
                <span>${ch}</span>
              </div>`;
            }).join('')}
          </div>
          <div class="os-grid2">
            <div class="os-field">
              <label>DHCP SERVER</label>
              <select class="os-select" id="f-dhcp">
                <option value="off" ${!st.dhcpOn ? 'selected' : ''}>DISABLED (OFF)</option>
                <option value="on" ${st.dhcpOn ? 'selected' : ''}>ENABLED (ON)</option>
              </select>
            </div>
            <div class="os-field"><label>POOL START</label><input class="os-input" id="f-p1" value="${st.poolStart}"></div>
            <div class="os-field"><label>POOL END</label><input class="os-input" id="f-p2" value="${st.poolEnd}"></div>
          </div>
          <div class="os-alert" id="os-alert"></div>
          <div><button type="button" class="os-btn primary" id="btn-save-cafe">Simpan & Terapkan Router</button></div>
        `;
        body.querySelectorAll('[data-ch]').forEach((el) => el.addEventListener('click', () => { sfx('click'); st.ch = Number(el.dataset.ch); renderWindows(); }));
        body.querySelector('#btn-save-cafe').addEventListener('click', () => {
          st.dhcpOn = body.querySelector('#f-dhcp').value === 'on';
          st.poolStart = body.querySelector('#f-p1').value.trim();
          st.poolEnd = body.querySelector('#f-p2').value.trim();
          const al = body.querySelector('#os-alert');
          if (st.ch !== 1 && st.ch !== 11) return setAlert(al, 'err', `Channel ${st.ch} masih tumpang tindih dengan tetangga! Pilih kanal bersih 1 atau 11.`);
          if (!st.dhcpOn) return setAlert(al, 'err', 'DHCP Server masih OFF! Aktifkan agar klien dapat IP otomatis.');
          if (!st.poolStart.startsWith('192.168.1.') || !st.poolEnd.startsWith('192.168.1.')) return setAlert(al, 'err', 'DHCP Pool salah subnet! Samakan ke jaringan Router 192.168.1.x.');
          completeOS(`Wi-Fi Ch ${st.ch} Bersih & DHCP 192.168.1.x Aktif — Kafe SoHo ONLINE!`);
        });
      } else if (issue === 'wan_dns') {
        const ok = st.dns === '8.8.8.8' || st.dns === '1.1.1.1' || st.dns === '9.9.9.9';
        body.innerHTML = `
          <div class="os-browser-tabs"><span class="os-btab">Rekam Medis · klinik-nyc.local</span></div>
          <div class="os-urlbar"><span>🔒</span><span>https://klinik-nyc.local/rekam-medis</span></div>
          <div class="os-card" style="text-align:center;padding:24px 16px">
            ${ok
              ? `<div style="font-size:20px;font-weight:700;color:#45d483;margin-bottom:6px">✓ SISTEM REKAM MEDIS ONLINE</div>
                 <div class="os-sub">Domain berhasil diterjemahkan lewat DNS <b>${st.dns}</b>!</div>
                 <div style="margin-top:12px"><button type="button" class="os-btn ok" id="btn-ok-dns">Konfirmasi & Selesaikan Misi</button></div>`
              : `<div style="font-size:18px;font-weight:700;color:#fb7185;margin-bottom:6px">Situs Tidak Dapat Dijangkau</div>
                 <div class="os-sub"><code>DNS_PROBE_FINISHED_BAD_CONFIG</code> — Host <b>klinik-nyc.local</b> tidak ditemukan.</div>
                 <div style="margin-top:12px;display:flex;gap:8px;justify-content:center">
                   <button type="button" class="os-btn" data-go="term">Uji Ping di Terminal</button>
                   <button type="button" class="os-btn primary" data-go="net">Atur DNS</button>
                 </div>`
            }
          </div>
        `;
        body.querySelectorAll('[data-go]').forEach((b) => b.addEventListener('click', () => { sfx('click'); activeApp = b.dataset.go; renderWindows(); }));
        const okBtn = body.querySelector('#btn-ok-dns');
        if (okBtn) okBtn.addEventListener('click', () => completeOS(`DNS ${st.dns} Valid & Rekam Medis Terbuka — Klinik Brooklyn ONLINE!`));
      } else if (issue === 'firewall_vlan') {
        body.innerHTML = `
          <div class="os-browser-tabs"><span class="os-btab">Firewall Admin · bursa.local</span></div>
          <div class="os-urlbar"><span>🔒</span><span>https://firewall.bursa.local/rules</span></div>
          <table class="os-table">
            <thead><tr><th>#</th><th>PORT</th><th>SUMBER</th><th>AKSI</th></tr></thead>
            <tbody>
              <tr><td>1</td><td>TCP 22 (SSH)</td><td>VLAN 10</td><td style="color:#45d483">ALLOW</td></tr>
              <tr><td>2</td><td><b>TCP 443 (HTTPS)</b></td><td>VLAN 20</td><td><button type="button" class="os-btn ${st.rule443 === 'ALLOW' ? 'ok' : 'danger'}" id="btn-r443">${st.rule443}</button></td></tr>
              <tr><td>3</td><td>ANY</td><td>VLAN 99</td><td style="color:#fb7185">DROP</td></tr>
            </tbody>
          </table>
          <div class="os-card" style="font-family:'JetBrains Mono',monospace;font-size:11px;color:${st.rule443 === 'ALLOW' ? '#86efac' : '#fca5a5'}">
            [LOG] ${st.rule443 === 'ALLOW' ? 'TCP 443 HTTPS → PERMITTED ✓' : 'BLOCKED: Trading-04 → bursa.nyc:443 MATCHED RULE #2 (DROP)'}
          </div>
          <div class="os-alert" id="os-alert"></div>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <button type="button" class="os-btn primary" id="btn-verify-fw">Verifikasi Akses Bursa</button>
            <button type="button" class="os-btn" data-go="net">Atur VLAN →</button>
          </div>
        `;
        body.querySelector('[data-go]').addEventListener('click', () => { sfx('click'); activeApp = 'net'; renderWindows(); });
        body.querySelector('#btn-r443').addEventListener('click', () => { sfx('click'); st.rule443 = st.rule443 === 'DROP' ? 'ALLOW' : 'DROP'; renderWindows(); });
        body.querySelector('#btn-verify-fw').addEventListener('click', () => {
          const al = body.querySelector('#os-alert');
          if (st.rule443 !== 'ALLOW') return setAlert(al, 'err', 'Rule #2 (TCP 443) masih DROP! Klik tombol untuk ubah ke ALLOW.');
          if (st.vlan !== '20') return setAlert(al, 'err', `PC masih di VLAN ${st.vlan}! Buka Network Settings dan pindah ke VLAN 20.`);
          completeOS('Firewall Port 443 ALLOW & VLAN 20 Aktif — Bursa Jersey City ONLINE!');
        });
      } else if (issue === 'bgp_fiber') {
        body.innerHTML = `
          <div class="os-browser-tabs"><span class="os-btab">Broadcast Monitor 4K</span></div>
          <div class="os-urlbar"><span>📡</span><span>http://monitor.bronx-tv.local/live-4k</span></div>
          <div class="os-tv ${st.routeBackup ? 'live' : ''}">
            <div class="bar" style="background:#e2e8f0"></div><div class="bar" style="background:#facc15"></div>
            <div class="bar" style="background:#38bdf8"></div><div class="bar" style="background:#22c55e"></div>
            <div class="bar" style="background:#e879f9"></div><div class="bar" style="background:#ef4444"></div>
            <div class="bar" style="background:#2563eb"></div>
            <div class="os-tv-tag">${st.routeBackup ? '● ON AIR · 4K 60FPS LIVE' : 'NO SIGNAL · ISP UTAMA PUTUS'}</div>
          </div>
          <div><button type="button" class="os-btn primary" data-go="term">Buka Terminal Router →</button></div>
        `;
        body.querySelector('[data-go]').addEventListener('click', () => { sfx('click'); activeApp = 'term'; renderWindows(); });
      } else {
        body.innerHTML = `<div class="os-browser-tabs"><span class="os-btab">Intranet NYC</span></div><div class="os-card os-sub">Gunakan <b>Network Settings</b> atau <b>Terminal CLI</b> untuk menyelesaikan kasus gedung ini.</div>`;
      }
    } else if (activeApp === 'term') {
      winTitle.innerHTML = `${SVG_ICONS.term} <span>Terminal CLI — ${building.name}</span>`;
      body.innerHTML = `
        <div class="os-term" id="os-term-out">${st.termLines.map((l) => `<div class="${l.cls}">${l.txt}</div>`).join('')}</div>
        <div class="os-cli-row">
          <input class="os-input" id="os-cli-in" placeholder="Ketik perintah (↑/↓ riwayat) lalu Enter...">
          <button type="button" class="os-btn primary" id="os-cli-run">Jalankan</button>
        </div>
        <div>
          <div style="font-size:10px;color:#94a3b8;margin-bottom:5px;font-family:'JetBrains Mono',monospace">TOKEN PERINTAH (Rangkai kata di HP/PC):</div>
          <div class="os-tokens">
            ${C.tokens.map((t) => `<button type="button" class="os-tok" data-tok="${t}">${t}</button>`).join('')}
            <button type="button" class="os-tok" style="color:#fca5a5;border-color:rgba(239,68,68,0.35)" id="os-tok-clr">Hapus</button>
          </div>
        </div>
      `;
      const out = body.querySelector('#os-term-out');
      out.scrollTop = out.scrollHeight;
      const inp = body.querySelector('#os-cli-in');
      body.querySelector('#os-cli-run').addEventListener('click', () => runCliCommand(inp.value));
      inp.addEventListener('keydown', (ev) => {
        if (ev.key === 'Enter') runCliCommand(inp.value);
        else if (ev.key === 'ArrowUp' && cmdHistory.length) { ev.preventDefault(); histIdx = Math.max(0, histIdx - 1); inp.value = cmdHistory[histIdx] || ''; }
        else if (ev.key === 'ArrowDown' && cmdHistory.length) { ev.preventDefault(); histIdx = Math.min(cmdHistory.length, histIdx + 1); inp.value = cmdHistory[histIdx] || ''; }
      });
      body.querySelectorAll('[data-tok]').forEach((b) => b.addEventListener('click', () => {
        sfx('click'); inp.value = inp.value ? `${inp.value.trim()} ${b.dataset.tok}` : b.dataset.tok; inp.focus();
      }));
      body.querySelector('#os-tok-clr').addEventListener('click', () => { inp.value = ''; inp.focus(); });
    } else if (activeApp === 'mon') {
      winTitle.innerHTML = `${SVG_ICONS.mon} <span>Live Network Telemetry Monitor</span>`;
      const metricLbl = issue === 'ip_conflict' ? 'Switch Broadcast Load (%)' : issue === 'wan_dns' ? 'Optical RX Power & DNS Latency' : 'Packet Throughput & Ping Stability';
      body.innerHTML = `
        <div class="os-h">${metricLbl}</div>
        <canvas id="ntos-live-graph" width="520" height="170"></canvas>
        <div class="os-card os-sub">Grafik bergerak 60 FPS secara real-time mengikuti kondisi jaringan gedung saat ini.</div>
      `;
    } else if (activeApp === 'mentor') {
      winTitle.innerHTML = `${SVG_ICONS.mentor} <span>Catatan Mentor TKJ</span>`;
      body.innerHTML = `
        <div class="os-h">Panduan Berpikir Bertahap (3 Tingkat)</div>
        ${C.hints.slice(0, hintLevel).map((h) => `<div class="os-card" style="border-left:3px solid #facc15;color:#fef08a;font-size:12px;line-height:1.55">${h}</div>`).join('')}
        <div>
          ${hintLevel < C.hints.length
            ? `<button type="button" class="os-btn primary" id="btn-next-hint">Buka Petunjuk Tingkat ${hintLevel + 1} / ${C.hints.length}</button>`
            : `<span class="os-sub" style="color:#45d483">Semua petunjuk untuk level ini sudah terbuka.</span>`
          }
        </div>
      `;
      const hb = body.querySelector('#btn-next-hint');
      if (hb) hb.addEventListener('click', () => { sfx('click'); hintLevel++; renderWindows(); });
    }
  }

  function renderWindows() {
    const stage = osOverlay.querySelector('#ntos-stage');
    const showSplit = splitTopoOpen && activeApp !== 'topo';
    stage.innerHTML = `
      ${showSplit ? `
        <div class="ntos-win side-pane dimmed">
          <div class="ntos-win-bar">
            <span class="ntos-win-title">${SVG_ICONS.topo} <span>Topologi.txt (Referensi)</span></span>
            <div class="ntos-win-ctrls">
              <button type="button" class="ntos-ctrl-btn close" id="ntos-close-split" title="Tutup Split View">✕</button>
            </div>
          </div>
          <div class="ntos-win-body">
            <div style="font-family:'Chakra Petch',sans-serif;font-size:14.5px;font-weight:700;color:#38bdf8">${C.title}</div>
            <div style="font-family:'JetBrains Mono',monospace;font-size:11.5px;line-height:1.65;white-space:pre-wrap;color:#e2e8f0">${C.topo}</div>
          </div>
        </div>
      ` : ''}
      <div class="ntos-win focused">
        <div class="ntos-win-bar">
          <span class="ntos-win-title" id="ntos-win-title"></span>
          <div class="ntos-win-ctrls">
            <button type="button" class="ntos-ctrl-btn ${splitTopoOpen ? 'split-on' : ''}" id="ntos-toggle-split" title="Split View Topologi di Kiri">◫</button>
            <button type="button" class="ntos-ctrl-btn close" id="ntos-x" title="Keluar Komputer (Esc)">✕</button>
          </div>
        </div>
        <div class="ntos-win-body" id="ntos-win-body"></div>
      </div>
    `;
    renderMainContent(stage.querySelector('#ntos-win-body'), stage.querySelector('#ntos-win-title'));
    const cs = stage.querySelector('#ntos-close-split');
    if (cs) cs.addEventListener('click', () => { sfx('click'); splitTopoOpen = false; renderWindows(); });
    stage.querySelector('#ntos-toggle-split').addEventListener('click', () => { sfx('click'); splitTopoOpen = !splitTopoOpen; renderWindows(); });
    stage.querySelector('#ntos-x').addEventListener('click', closeNetTraceOS);

    osOverlay.querySelectorAll('.ntos-icon, .ntos-tb-app').forEach((el) => {
      const id = el.dataset.app;
      el.classList.toggle('active', id === activeApp);
      el.classList.toggle('open', id === activeApp || (showSplit && id === 'topo'));
    });
  }

  function updateClock() {
    const ck = osOverlay.querySelector('#ntos-clock');
    if (!ck) return;
    const now = new Date();
    const hm = now.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
    const dm = now.toLocaleDateString('id-ID', { day: '2-digit', month: '2-digit', year: 'numeric' });
    ck.innerHTML = `${hm}<span>${dm}</span>`;
  }

  osOverlay.innerHTML = `
    <div class="ntos-monitor">
      <div class="ntos-screen">
        <div class="ntos-bios" id="ntos-bios">
          <div style="color:#38bdf8;font-weight:700">NetTrace Workstation BIOS v4.2 — SMK TKJ Field Edition</div>
          <div>Detecting ETH0 Gigabit Adapter .......... OK</div>
          <div>Mounting ${building.name} Diagnostics ... OK</div>
          <div style="color:#45d483">Starting NetTrace OS Desktop...</div>
        </div>
        <div class="ntos-desktop">
          <div class="ntos-icons">
            ${APPS.map((a) => `
              <button type="button" class="ntos-icon" data-app="${a.id}">
                <span class="ntos-glyph">${SVG_ICONS[a.id]}</span>
                <span>${a.label}</span>
              </button>
            `).join('')}
          </div>
          <div class="ntos-stage" id="ntos-stage"></div>
          <div class="ntos-start-menu" id="ntos-start-menu">
            <div style="font-family:'Chakra Petch',sans-serif;font-weight:700;font-size:15px;color:#38bdf8">NetTrace OS Workstation</div>
            <div class="os-sub">${building.name} · ${building.levelLabel}</div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px">
              ${APPS.map((a) => `<button type="button" class="os-btn" style="text-align:left;font-size:11px;padding:6px 8px" data-start-app="${a.id}">${a.label}</button>`).join('')}
            </div>
            <button type="button" class="os-btn danger" id="ntos-power-exit" style="margin-top:4px">⏻ Keluar dari Komputer (Esc)</button>
          </div>
          <div class="ntos-toast" id="ntos-toast"></div>
        </div>
        <div class="ntos-taskbar">
          <div class="ntos-tb-left">
            <button type="button" class="ntos-start-btn" id="ntos-start-btn">${SVG_ICONS.start}<span>Start</span></button>
          </div>
          <div class="ntos-tb-center">
            ${APPS.map((a) => `<button type="button" class="ntos-tb-app" data-app="${a.id}" title="${a.label}">${SVG_ICONS[a.id]}</button>`).join('')}
          </div>
          <div class="ntos-tb-right">
            <canvas id="ntos-tray-spark" width="84" height="36" title="Live Network Activity"></canvas>
            <span id="ntos-tray-net" title="Status Jaringan">${SVG_ICONS.netOff}</span>
            <div class="ntos-tray-clock" id="ntos-clock">--:--<span>--/--/----</span></div>
          </div>
        </div>
      </div>
      <div class="ntos-bezel-chin">
        <span class="ntos-asset-tag">LAB-TKJ</span>
        <span class="ntos-bezel-brand">NETTRACE</span>
        <span class="ntos-power-led" title="Monitor Power ON"></span>
      </div>
    </div>
  `;

  osOverlay.classList.add('open');
  setTimeout(() => { const b = osOverlay.querySelector('#ntos-bios'); if (b) b.classList.add('done'); }, 520);

  osOverlay.querySelectorAll('.ntos-icon, .ntos-tb-app').forEach((btn) => {
    btn.addEventListener('click', () => { sfx('click'); startMenuOpen = false; osOverlay.querySelector('#ntos-start-menu').classList.remove('open'); activeApp = btn.dataset.app; renderWindows(); });
  });
  osOverlay.querySelectorAll('[data-start-app]').forEach((btn) => {
    btn.addEventListener('click', () => { sfx('click'); startMenuOpen = false; osOverlay.querySelector('#ntos-start-menu').classList.remove('open'); activeApp = btn.dataset.startApp; renderWindows(); });
  });
  osOverlay.querySelector('#ntos-start-btn').addEventListener('click', () => {
    sfx('click'); startMenuOpen = !startMenuOpen;
    osOverlay.querySelector('#ntos-start-menu').classList.toggle('open', startMenuOpen);
  });
  osOverlay.querySelector('#ntos-power-exit').addEventListener('click', closeNetTraceOS);

  renderWindows();
  updateClock();
  osClockTimer = setInterval(updateClock, 5000);

  // 60 FPS Live Telemetry Graph + Taskbar Sparkline Loop (Zero WebGL, Pure 2D Canvas!)
  let sampleAcc = 0;
  let lastT = performance.now();
  function drawTelemetry(now) {
    if (!osSession) return;
    osRafId = requestAnimationFrame(drawTelemetry);
    const dt = Math.min(0.05, (now - lastT) / 1000);
    lastT = now;
    sampleAcc += dt;
    if (sampleAcc >= 0.08) {
      sampleAcc = 0;
      const isStorm = issue === 'ip_conflict' && !st.stpOn;
      const val = solved ? (14 + Math.random() * 10) : (isStorm ? (88 + Math.random() * 10) : (8 + Math.random() * 18));
      hist.push(val);
      if (hist.length > 60) hist.shift();
    }

    const col = solved ? '#45d483' : (issue === 'ip_conflict' && !st.stpOn ? '#ef4444' : '#38bdf8');
    const spark = osOverlay.querySelector('#ntos-tray-spark');
    if (spark) {
      const ctx = spark.getContext('2d');
      ctx.clearRect(0, 0, spark.width, spark.height);
      ctx.beginPath();
      hist.forEach((v, i) => {
        const x = (i / (hist.length - 1)) * spark.width;
        const y = spark.height - (v / 100) * (spark.height - 6) - 3;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      });
      ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.stroke();
    }

    const liveC = osOverlay.querySelector('#ntos-live-graph');
    if (liveC) {
      const ctx = liveC.getContext('2d');
      const w = liveC.width, h = liveC.height;
      ctx.clearRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(148,163,184,0.12)'; ctx.lineWidth = 1;
      for (let gy = 30; gy < h; gy += 34) { ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(w, gy); ctx.stroke(); }
      ctx.beginPath();
      hist.forEach((v, i) => {
        const x = (i / (hist.length - 1)) * w;
        const y = h - (v / 100) * (h - 24) - 12;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      });
      ctx.strokeStyle = col; ctx.lineWidth = 2.5; ctx.stroke();
      ctx.fillStyle = col; ctx.font = 'bold 12px monospace';
      ctx.fillText(solved ? 'STATUS: NORMAL / ONLINE ✓' : (issue === 'ip_conflict' ? 'LOAD: 96% BROADCAST STORM!' : 'LINK: MENUNGGU KONFIGURASI'), 12, 22);
    }
  }
  osRafId = requestAnimationFrame(drawTelemetry);
}
