import * as THREE from 'three';
import { createPipeline } from './pipeline.js';
import { createWorld } from './world.js';
import { createFX } from './fx.js';
import { createPlayer } from './player.js';
import { createSim, CASE_DATA, T568B_ORDER, UPGRADE_CATALOG } from './sim.js';
import { openConfigLab, closeConfigLab, isConfigLabOpen } from './config-lab.js';
import { closeNetTraceOS, isNetTraceOSOpen } from './repair3d/nettrace-os.js';
import { createMinimapRenderer } from './hud/minimap.js';
import { createHoloMap3D } from './hud/holomap3d.js';
import { createGarage3D } from './hud/garage3d.js';
import { createRepair3DLab } from './repair3d/lab.js';
import { initMobileControls } from './hud/mobile-controls.js';

const viewport = document.getElementById('viewport');
const elFps = document.getElementById('hud-fps');
const elTime = document.getElementById('hud-time');
const elWeather = document.getElementById('hud-weather');
const elQuality = document.getElementById('hud-quality');
const elRank = document.getElementById('hud-rank');
const elUptime = document.getElementById('hud-uptime');
const elUptimeBar = document.getElementById('hud-uptime-bar');
const elRepaired = document.getElementById('hud-repaired');
const elScore = document.getElementById('hud-score');
const elObjective = document.getElementById('hud-objective');
const elPromptBox = document.getElementById('hud-prompt');
const elPromptText = document.getElementById('hud-prompt-text');
const elProgressWrap = document.getElementById('hud-progress-wrap');
const elProgressFill = document.getElementById('hud-progress-fill');
const elToast = document.getElementById('hud-toast');
const elSpeed = document.getElementById('hud-speed');
const elMode = document.getElementById('hud-mode');
const elRadio = document.getElementById('hud-radio');
const minimapWrap = document.getElementById('minimap-wrap');
const minimapCanvas = document.getElementById('minimap');
const mapCtx = minimapCanvas.getContext('2d');
const minimapDistrictEl = document.getElementById('minimap-district');
const minimapDistEl = document.getElementById('minimap-dist');
const minimapZoomBtn = document.getElementById('minimap-zoom-btn');
let minimapZoomMode = true; // true = GPS Auto-Follow Zoom, false = Full NYC Overview
if (minimapZoomBtn) {
  minimapZoomBtn.addEventListener('click', (ev) => {
    ev.stopPropagation();
    minimapZoomMode = !minimapZoomMode;
    minimapZoomBtn.textContent = minimapZoomMode ? 'GPS' : 'FULL';
  });
}
const bigmapModal = document.getElementById('bigmap-modal');
const bigmapCanvas = document.getElementById('bigmap-canvas');
const bigmapCtx = bigmapCanvas.getContext('2d');
const bigmapPlacesEl = document.getElementById('bigmap-places');
const btnCloseBigmap = document.getElementById('bigmap-close');
let bigmapOpen = false;

const BUILDING_MAP_ICONS = {
  school: '🏫',
  cafe: '☕',
  office: '🏢',
  clinic: '🏥',
  trading: '📈',
  broadcast: '📡',
};

function renderBigMapPlaces() {
  if (!bigmapPlacesEl) return;
  bigmapPlacesEl.innerHTML = '';
  world.buildings.forEach((b, idx) => {
    const isFault = b.status === 'fault';
    const icon = BUILDING_MAP_ICONS[b.roomType] || `${idx + 1}`;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'bigmap-place-btn' + (isFault ? '' : ' online');
    btn.innerHTML = `
      <span class="bigmap-badge">${icon}</span>
      <span style="display:flex;flex-direction:column;line-height:1.25">
        <b style="color:${isFault ? '#fef08a' : '#86efac'}">${b.name}</b>
        <span style="font-size:10.5px;color:#94a3b8">${b.levelLabel} • ${isFault ? 'GANGGUAN (Klik GPS)' : 'ONLINE ✓'}</span>
      </span>
    `;
    btn.addEventListener('click', () => {
      fx.playSfx('success');
      sim.pinBuilding(b.id);
      toggleBigMap();
    });
    bigmapPlacesEl.appendChild(btn);
  });
}

const elNpcBox = document.getElementById('hud-npc');
const elNpcSpeaker = document.getElementById('hud-npc-speaker');
const elNpcQuote = document.getElementById('hud-npc-quote');

// Troubleshooting Modal Elements
const modalOverlay = document.getElementById('case-modal');
const modalLevel = document.getElementById('case-level');
const modalTitle = document.getElementById('case-title');
const modalBuilding = document.getElementById('case-building');
const modalNarrative = document.getElementById('case-narrative');
const modalEvidence = document.getElementById('case-evidence');
const modalDiagBtns = document.getElementById('case-diag-btns');
const modalTerminal = document.getElementById('case-terminal');
const modalWorkspace = document.getElementById('case-workspace');
const modalFeedback = document.getElementById('case-feedback');
const modalHint = document.getElementById('case-hint');
const btnSubmitCase = document.getElementById('case-submit');
const btnCloseCase = document.getElementById('case-close');

// Upgrade Shop Modal Elements
const shopOverlay = document.getElementById('shop-modal');
const shopScore = document.getElementById('shop-score');
const shopList = document.getElementById('shop-list');
const btnCloseShop = document.getElementById('shop-close');
const btnOpenShop = document.getElementById('hud-shop-btn');

// Dispatch Ticket Board Modal Elements
const ticketOverlay = document.getElementById('ticket-modal');
const ticketList = document.getElementById('ticket-list');
const btnCloseTickets = document.getElementById('ticket-close');
const btnOpenTickets = document.getElementById('hud-ticket-btn');
const btnToggleFree = document.getElementById('hud-free-btn');

// Start Screen Elements
const startOverlay = document.getElementById('start-screen');
const startHighScore = document.getElementById('start-highscore');
const btnStartGame = document.getElementById('btn-start-game');
const startQualityBtns = document.querySelectorAll('.qual-btn');

const pipeline = createPipeline(viewport);
const world = createWorld(pipeline.scene);
const fx = createFX(pipeline.scene);
const player = createPlayer(pipeline.scene, pipeline.camera, pipeline.domElement, world, fx);
const sim = createSim(world, player, fx);

let inStartMenu = true;
player.setInputPaused(true);
startHighScore.textContent = `Pangkat: ${sim.stats.rank} • Rekor: ${sim.stats.highScore} PTS • Shift #${sim.stats.shift}`;

function applyQualityUI(mode) {
  pipeline.setQuality(mode);
  elQuality.textContent = mode.toUpperCase();
  startQualityBtns.forEach((b) => b.classList.toggle('active', b.dataset.q === mode));
}
// Smart default quality: Mobile/Touch starts on MEDIUM for instant smooth 60 FPS; Desktop starts on HIGH
if (window.matchMedia && (window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 860)) {
  applyQualityUI('medium');
}

startQualityBtns.forEach((b) => {
  b.addEventListener('click', () => {
    fx.playSfx('click');
    applyQualityUI(b.dataset.q);
  });
});

const QUALITY_ORDER = ['high', 'medium', 'low'];
elQuality.addEventListener('click', () => {
  const next = QUALITY_ORDER[(QUALITY_ORDER.indexOf(pipeline.getQuality()) + 1) % QUALITY_ORDER.length];
  fx.playSfx('click');
  applyQualityUI(next);
});

btnStartGame.addEventListener('click', () => {
  fx.playSfx('success');
  const firstTrack = fx.startRadio();
  elRadio.textContent = `♪ ${firstTrack} [N]`;
  inStartMenu = false;
  startOverlay.classList.add('hidden');
  player.setInputPaused(false);
  mobileControls.requestLandscape();
  mobileControls.setVisible(true);
});

function handleNextTrack() {
  if (inStartMenu) return;
  const name = fx.nextTrack();
  elRadio.textContent = `♪ ${name} [N]`;
  sim.stats.toastMessage = `Radio NYC: ${name}`;
  sim.stats.toastTimer = 2.2;
}
elRadio.addEventListener('click', handleNextTrack);

// Wire Weather toggle (Key R or HUD button) + Radio Next Track (Key N)
function handleCycleWeather() {
  if (inStartMenu) return;
  const { label } = sim.cycleWeather();
  elWeather.textContent = label;
  fx.playSfx('click');
}
elWeather.addEventListener('click', handleCycleWeather);
window.addEventListener('keydown', (ev) => {
  if (ev.repeat || sim.isModalOpen() || inStartMenu) return;
  const tag = document.activeElement?.tagName;
  if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
  if (ev.code === 'KeyR') handleCycleWeather();
  if (ev.code === 'KeyN') handleNextTrack();
});

// Wire Day / Sunset / Night skip shortcut (Key T or clicking HUD clock)
function handleCycleTimeOfDay() {
  const { nightFactor, sunsetFactor, label } = pipeline.cycleTimeOfDay();
  world.setTimeOfDayContinuous(nightFactor, sunsetFactor);
  player.setTimeOfDayContinuous(nightFactor, sunsetFactor);
  elTime.textContent = label;
}
player.onToggleTime(handleCycleTimeOfDay);
elTime.addEventListener('click', handleCycleTimeOfDay);

// --- Troubleshooting Interactive Modal Controller ---
let currentBuilding = null;
let wrongAttempts = 0;
let cableOrder = [];
let selectedPinIdx = null;
let selectedModemPort = 'LAN 4';

let shopOpen = false;
let ticketsOpen = false;

function closeModal() {
  modalOverlay.classList.remove('open');
  currentBuilding = null;
  wb3dActive = false;
  if (!shopOpen && !ticketsOpen) sim.setModalOpen(false);
}

function renderShop() {
  shopScore.textContent = `${sim.stats.score} PTS`;
  shopList.innerHTML = '';
  for (const item of UPGRADE_CATALOG) {
    const owned = sim.upgrades[item.id];
    const canAfford = sim.stats.score >= item.cost;
    const row = document.createElement('div');
    row.className = 'shop-item' + (owned ? ' owned' : '');
    row.innerHTML = `
      <div>
        <div class="shop-name">${item.name}</div>
        <div class="shop-desc">${item.desc}</div>
      </div>
      <button type="button" class="btn-buy" ${owned || !canAfford ? 'disabled' : ''}>
        ${owned ? 'AKTIF' : `${item.cost} PTS`}
      </button>
    `;
    row.addEventListener('pointerenter', () => {
      if (garage3D) garage3D.setFocusItem(item.id);
    });
    const btn = row.querySelector('.btn-buy');
    if (!owned && canAfford) {
      btn.addEventListener('click', () => {
        sim.buyUpgrade(item.id);
        if (garage3D) garage3D.setFocusItem(item.id);
        renderShop();
      });
    }
    shopList.appendChild(row);
  }
}

function renderTickets() {
  ticketList.innerHTML = '';
  const activePos = player.getActivePosition();
  for (const b of world.buildings) {
    const dist = Math.round(activePos.distanceTo(b.doorPos));
    const isFault = b.status === 'fault';
    const isPinned = sim.stats.pinnedBuildingId === b.id;
    const row = document.createElement('div');
    row.className = 'shop-item' + (!isFault ? ' owned' : '');
    row.innerHTML = `
      <div>
        <div class="shop-name">${b.name} <span style="font-size:11px;color:#38bdf8;margin-left:6px">${b.levelLabel}</span></div>
        <div class="shop-desc">Status: <b style="color:${isFault ? '#fb7185' : '#4ade80'}">${isFault ? 'GANGGUAN' : 'ONLINE'}</b> • Jarak: ${dist} m</div>
      </div>
      <button type="button" class="btn-buy" ${!isFault ? 'disabled' : ''}>
        ${!isFault ? 'SELESAI' : (isPinned ? 'GPS AKTIF' : 'ARAHKAN GPS')}
      </button>
    `;
    const btn = row.querySelector('.btn-buy');
    if (isFault) {
      btn.addEventListener('click', () => {
        fx.playSfx('click');
        sim.pinBuilding(b.id);
        toggleTickets();
      });
    }
    ticketList.appendChild(row);
  }
}

function toggleTickets() {
  if (currentBuilding || shopOpen) return;
  ticketsOpen = !ticketsOpen;
  if (ticketsOpen) {
    renderTickets();
    ticketOverlay.classList.add('open');
    sim.setModalOpen(true);
  } else {
    ticketOverlay.classList.remove('open');
    sim.setModalOpen(false);
  }
}

function toggleShop() {
  if (currentBuilding || ticketsOpen) return;
  shopOpen = !shopOpen;
  if (shopOpen) {
    renderShop();
    shopOverlay.classList.add('open');
    sim.setModalOpen(true);
    if (garage3D) garage3D.setOpen(true);
  } else {
    shopOverlay.classList.remove('open');
    sim.setModalOpen(false);
    if (garage3D) garage3D.setOpen(false);
  }
}

btnOpenShop.addEventListener('click', toggleShop);
btnCloseShop.addEventListener('click', toggleShop);
player.onToggleShop(toggleShop);

btnOpenTickets.addEventListener('click', toggleTickets);
btnCloseTickets.addEventListener('click', toggleTickets);
player.onToggleTickets(toggleTickets);

player.onToggleMute(() => {
  const muted = fx.toggleMute();
  sim.stats.toastMessage = muted ? 'Audio dimatikan (Mute)' : 'Audio diaktifkan';
  sim.stats.toastTimer = 2.0;
});

if (player.onToggleDrone) {
  player.onToggleDrone((active) => {
    fx.playSfx('click');
    sim.stats.toastMessage = active
      ? 'Mode Kamera Drone AKTIF — WASD terbang, Space naik, Shift turun, [P] kembali'
      : 'Mode Kamera Drone dimatikan';
    sim.stats.toastTimer = 3.2;
  });
}

btnCloseCase.addEventListener('click', closeModal);
function syncFreeBtn() {
  if (!btnToggleFree) return;
  btnToggleFree.textContent = sim.stats.freeEntryMode ? 'Testing: BEBAS [B]' : `Kampanye: LV${sim.stats.unlockedLevel} [B]`;
}
if (btnToggleFree) {
  btnToggleFree.addEventListener('click', () => {
    fx.playSfx('click');
    sim.toggleFreeEntryMode();
    syncFreeBtn();
  });
}

window.addEventListener('keydown', (ev) => {
  if (ev.code === 'KeyB' && !sim.isModalOpen()) {
    fx.playSfx('click');
    sim.toggleFreeEntryMode();
    syncFreeBtn();
  }
  if (ev.code === 'Escape') {
    if (isNetTraceOSOpen()) closeNetTraceOS();
    else if (isConfigLabOpen()) closeConfigLab();
    else if (repairLab.isActive()) repairLab.close();
    else if (bigmapOpen) toggleBigMap();
    else if (currentBuilding) closeModal();
    else if (shopOpen) toggleShop();
    else if (ticketsOpen) toggleTickets();
  }
});

function toggleBigMap() {
  if (currentBuilding || shopOpen || ticketsOpen) return;
  bigmapOpen = !bigmapOpen;
  if (bigmapOpen) {
    fx.playSfx('click');
    renderBigMapPlaces();
    bigmapModal.classList.add('open');
    sim.setModalOpen(true);
    if (holoMap3D) holoMap3D.setOpen(true);
  } else {
    bigmapModal.classList.remove('open');
    sim.setModalOpen(false);
    if (holoMap3D) holoMap3D.setOpen(false);
  }
}

if (minimapWrap) minimapWrap.addEventListener('click', toggleBigMap);
if (btnCloseBigmap) btnCloseBigmap.addEventListener('click', toggleBigMap);
if (bigmapModal) {
  bigmapModal.addEventListener('click', (ev) => {
    if (ev.target === bigmapModal) toggleBigMap();
  });
}
if (bigmapCanvas) {
  bigmapCanvas.addEventListener('click', (ev) => {
    if (world.getActiveInterior()) return;
    const rect = bigmapCanvas.getBoundingClientRect();
    const cx = ((ev.clientX - rect.left) / rect.width) * bigmapCanvas.width;
    const cy = ((ev.clientY - rect.top) / rect.height) * bigmapCanvas.height;
    const half = world.WORLD_HALF;
    let bestB = null;
    let bestDist = 28;
    for (const b of world.buildings) {
      const mx = ((b.doorPos.x + half) / (half * 2)) * bigmapCanvas.width;
      const my = ((b.doorPos.z + half) / (half * 2)) * bigmapCanvas.height;
      const d = Math.hypot(cx - mx, cy - my);
      if (d < bestDist) {
        bestDist = d;
        bestB = b;
      }
    }
    if (bestB) {
      fx.playSfx('success');
      sim.pinBuilding(bestB.id);
      toggleBigMap();
    }
  });
}

function renderCableWorkspace(highlightWrong = false) {
  modalWorkspace.innerHTML = '';
  const info = document.createElement('div');
  info.className = 'ws-sub';
  info.textContent = 'Klik dua pin kabel untuk menukar urutannya (Standar Lurus T568B):';
  modalWorkspace.appendChild(info);

  const grid = document.createElement('div');
  grid.className = 'cable-grid';

  cableOrder.forEach((wireIdx, slotIdx) => {
    const wire = T568B_ORDER[wireIdx];
    const isWrong = wireIdx !== slotIdx;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'cable-slot';
    if (selectedPinIdx === slotIdx) btn.classList.add('selected');
    if (highlightWrong && isWrong) btn.classList.add('hint-highlight');

    const bgStyle = wire.stripe
      ? `repeating-linear-gradient(135deg, ${wire.color}, ${wire.color} 6px, ${wire.stripe} 6px, ${wire.stripe} 12px)`
      : wire.color;

    btn.innerHTML = `
      <span class="pin-num">Pin ${slotIdx + 1}</span>
      <span class="wire-bar" style="background:${bgStyle}"></span>
      <span class="wire-name">${wire.label}</span>
    `;

    btn.addEventListener('click', () => {
      fx.playSfx('click');
      if (selectedPinIdx === null) {
        selectedPinIdx = slotIdx;
      } else if (selectedPinIdx === slotIdx) {
        selectedPinIdx = null;
      } else {
        const tmp = cableOrder[selectedPinIdx];
        cableOrder[selectedPinIdx] = cableOrder[slotIdx];
        cableOrder[slotIdx] = tmp;
        selectedPinIdx = null;
      }
      renderCableWorkspace(wrongAttempts >= 3);
    });
    grid.appendChild(btn);
  });

  modalWorkspace.appendChild(grid);
}

function renderDhcpWorkspace(highlightWrong = false, prevVals = null) {
  const vals = prevVals || CASE_DATA.dhcp_gateway.defaults;
  const dhcpWrong = !vals.dhcp;
  const gwWrong = vals.gateway.trim() !== '192.168.1.1';
  const subWrong = vals.subnet.trim() !== '255.255.255.0';

  modalWorkspace.innerHTML = `
    <div class="ws-sub">Panel Admin Router Kafe SoHo (IP Router: 192.168.1.1):</div>
    <div class="form-grid">
      <label class="${highlightWrong && dhcpWrong ? 'hint-highlight' : ''}">
        <span>DHCP Server</span>
        <select id="in-dhcp">
          <option value="off" ${!vals.dhcp ? 'selected' : ''}>OFF (Mati)</option>
          <option value="on" ${vals.dhcp ? 'selected' : ''}>ON (Aktif)</option>
        </select>
      </label>
      <label class="${highlightWrong && gwWrong ? 'hint-highlight' : ''}">
        <span>Default Gateway</span>
        <input id="in-gw" type="text" value="${vals.gateway}" />
      </label>
      <label class="${highlightWrong && subWrong ? 'hint-highlight' : ''}">
        <span>Subnet Mask</span>
        <input id="in-sub" type="text" value="${vals.subnet}" />
      </label>
    </div>
  `;
}

function renderIpConflictWorkspace(highlightWrong = false, prevVals = null) {
  const vals = prevVals || CASE_DATA.ip_conflict.defaults;
  const ipOk = isValidOfficeIp(vals.ip);
  const subOk = vals.subnet.trim() === '255.255.255.0';
  const gwOk = vals.gateway.trim() === '192.168.10.1';

  modalWorkspace.innerHTML = `
    <div class="ws-sub">Tabel Perangkat Aktif Kantor Midtown:</div>
    <div class="device-table">
      <span>Router: <b>192.168.10.1</b></span>
      <span>Server Absensi: <b>192.168.10.5</b></span>
      <span>Printer: <b>192.168.10.8</b></span>
    </div>
    <div class="form-grid">
      <label class="${highlightWrong && !ipOk ? 'hint-highlight' : ''}">
        <span>IP Address PC Keuangan</span>
        <input id="in-ip" type="text" value="${vals.ip}" />
      </label>
      <label class="${highlightWrong && !subOk ? 'hint-highlight' : ''}">
        <span>Subnet Mask</span>
        <input id="in-sub" type="text" value="${vals.subnet}" />
      </label>
      <label class="${highlightWrong && !gwOk ? 'hint-highlight' : ''}">
        <span>Default Gateway</span>
        <input id="in-gw" type="text" value="${vals.gateway}" />
      </label>
    </div>
  `;
}

function renderWanDnsWorkspace(highlightWrong = false, prevDns = null) {
  const dnsVal = prevDns !== null ? prevDns : CASE_DATA.wan_dns.defaults.dns;
  const portWrong = selectedModemPort !== 'WAN';
  const dnsWrong = !isValidDns(dnsVal);
  const ports = ['WAN', 'LAN 1', 'LAN 2', 'LAN 3', 'LAN 4'];

  modalWorkspace.innerHTML = `
    <div class="ws-sub">1. Patch Panel Switch — Pilih port untuk kabel Modem ISP:</div>
    <div class="port-row ${highlightWrong && portWrong ? 'hint-highlight' : ''}" id="port-row"></div>
    <div class="ws-sub" style="margin-top:10px">2. Konfigurasi DNS Server Router Klinik:</div>
    <div class="form-grid">
      <label class="${highlightWrong && dnsWrong ? 'hint-highlight' : ''}">
        <span>Primary DNS Server</span>
        <input id="in-dns" type="text" value="${dnsVal}" placeholder="misal 8.8.8.8" />
      </label>
    </div>
  `;

  const row = document.getElementById('port-row');
  ports.forEach((p) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'port-btn' + (selectedModemPort === p ? ' active' : '');
    b.textContent = p;
    b.addEventListener('click', () => {
      selectedModemPort = p;
      const curDns = document.getElementById('in-dns')?.value ?? dnsVal;
      renderWanDnsWorkspace(wrongAttempts >= 3, curDns);
    });
    row.appendChild(b);
  });
}

function renderFirewallVlanWorkspace(highlightWrong = false, prevVals = null) {
  const vals = prevVals || CASE_DATA.firewall_vlan.defaults;
  const fwWrong = vals.httpsRule !== 'allow';
  const vlanWrong = vals.vlanId.trim() !== '20';

  modalWorkspace.innerHTML = `
    <div class="ws-sub">Panel Keamanan &amp; Switch Bursa Jersey City:</div>
    <div class="form-grid">
      <label class="${highlightWrong && fwWrong ? 'hint-highlight' : ''}">
        <span>Firewall TCP Port 443 (HTTPS)</span>
        <select id="in-fw">
          <option value="block" ${vals.httpsRule === 'block' ? 'selected' : ''}>BLOCKED (Diblokir)</option>
          <option value="allow" ${vals.httpsRule === 'allow' ? 'selected' : ''}>ALLOW (Izinkan)</option>
        </select>
      </label>
      <label class="${highlightWrong && vlanWrong ? 'hint-highlight' : ''}">
        <span>VLAN ID Interface eth0</span>
        <select id="in-vlan">
          <option value="10" ${vals.vlanId === '10' ? 'selected' : ''}>VLAN 10 (Guest Wi-Fi)</option>
          <option value="20" ${vals.vlanId === '20' ? 'selected' : ''}>VLAN 20 (Trading Floor)</option>
          <option value="30" ${vals.vlanId === '30' ? 'selected' : ''}>VLAN 30 (CCTV)</option>
        </select>
      </label>
    </div>
  `;
}

function renderBgpFiberWorkspace(highlightWrong = false, prevVals = null) {
  const vals = prevVals || CASE_DATA.bgp_fiber.defaults;
  const fibWrong = vals.backupFiber !== 'on';
  const hopWrong = vals.nextHop.trim() !== '10.0.0.1';
  const bgpWrong = vals.bgpFailover !== 'on';

  modalWorkspace.innerHTML = `
    <div class="ws-sub">Core Router &amp; Optical Switch Stasiun Siaran The Bronx:</div>
    <div class="form-grid">
      <label class="${highlightWrong && fibWrong ? 'hint-highlight' : ''}">
        <span>Backup Fiber Link</span>
        <select id="in-fiber">
          <option value="off" ${vals.backupFiber === 'off' ? 'selected' : ''}>STANDBY (OFF)</option>
          <option value="on" ${vals.backupFiber === 'on' ? 'selected' : ''}>ACTIVE (ON)</option>
        </select>
      </label>
      <label class="${highlightWrong && hopWrong ? 'hint-highlight' : ''}">
        <span>Next-Hop Core IP</span>
        <input id="in-hop" type="text" value="${vals.nextHop}" placeholder="10.0.0.1" />
      </label>
      <label class="${highlightWrong && bgpWrong ? 'hint-highlight' : ''}">
        <span>BGP Auto-Failover</span>
        <select id="in-bgp">
          <option value="off" ${vals.bgpFailover === 'off' ? 'selected' : ''}>DISABLED</option>
          <option value="on" ${vals.bgpFailover === 'on' ? 'selected' : ''}>ENABLED (ON)</option>
        </select>
      </label>
    </div>
  `;
}

function isValidOfficeIp(ipStr) {
  const s = ipStr.trim();
  const m = /^192\.168\.10\.(\d{1,3})$/.exec(s);
  if (!m) return false;
  const last = Number(m[1]);
  if (last < 2 || last > 254) return false;
  return !CASE_DATA.ip_conflict.usedIps.includes(s);
}

function isValidDns(dnsStr) {
  const s = dnsStr.trim();
  return s === '8.8.8.8' || s === '8.8.4.4' || s === '1.1.1.1' || s === '1.0.0.1' || s === '9.9.9.9';
}

function openCaseModal(building) {
  // All 6 Campaign Levels launch dedicated Full-Screen 3D Hands-On Simulators!
  if (document.getElementById('repair3d-overlay')) {
    if (building.issueType === 'cable_t568b') { repairLab.openCrimp(building); return; }
    if (building.issueType === 'dhcp_gateway') { repairLab.openApPoe(building); return; }
    if (building.issueType === 'ip_conflict') { repairLab.openRackPatch(building); return; }
    if (building.issueType === 'wan_dns') { repairLab.openSfpFiber(building); return; }
    if (building.issueType === 'firewall_vlan') { repairLab.openFusionSplice(building); return; }
    if (building.issueType === 'bgp_fiber') { repairLab.openLineCard(building); return; }
  }
  currentBuilding = building;
  wrongAttempts = 0;
  selectedPinIdx = null;
  const cfg = CASE_DATA[building.issueType];

  modalLevel.textContent = building.levelLabel;
  modalBuilding.textContent = building.name;
  modalTitle.textContent = cfg.title;
  modalNarrative.textContent = cfg.narrative;
  modalEvidence.innerHTML = cfg.evidences.map((e) => `<li>${e}</li>`).join('');

  // Render Interactive Diagnostic Terminal commands
  modalDiagBtns.innerHTML = '';
  modalTerminal.textContent = '> Terminal Diagnostik siap. Klik perintah di atas untuk mengumpulkan bukti jaringan...';
  if (cfg.diagnostics) {
    cfg.diagnostics.forEach((d) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'diag-btn';
      b.textContent = `$ ${d.label}`;
      b.addEventListener('click', () => {
        fx.playSfx('click');
        b.classList.add('ran');
        const line = `\n$ ${d.cmd}\n  ${d.output}`;
        if (modalTerminal.textContent.startsWith('> Terminal')) {
          modalTerminal.textContent = line.trimStart();
        } else {
          modalTerminal.textContent += '\n' + line.trimStart();
        }
        modalTerminal.scrollTop = modalTerminal.scrollHeight;
      });
      modalDiagBtns.appendChild(b);
    });
  }

  modalFeedback.textContent = '';
  modalFeedback.className = 'case-feedback';
  modalHint.textContent = '';
  modalHint.style.display = 'none';

  if (building.issueType === 'cable_t568b') {
    cableOrder = [...cfg.initialOrder];
    btnSubmitCase.textContent = 'Crimp & Uji LAN Tester';
    renderCableWorkspace(false);
  } else if (building.issueType === 'dhcp_gateway') {
    btnSubmitCase.textContent = 'Terapkan & Uji Ping';
    renderDhcpWorkspace(false);
  } else if (building.issueType === 'ip_conflict') {
    btnSubmitCase.textContent = 'Terapkan & Uji Koneksi';
    renderIpConflictWorkspace(false);
  } else if (building.issueType === 'wan_dns') {
    selectedModemPort = cfg.defaults.modemPort;
    btnSubmitCase.textContent = 'Terapkan & Uji DNS';
    renderWanDnsWorkspace(false);
  } else if (building.issueType === 'firewall_vlan') {
    btnSubmitCase.textContent = 'Terapkan & Uji Trading API';
    renderFirewallVlanWorkspace(false);
  } else if (building.issueType === 'bgp_fiber') {
    btnSubmitCase.textContent = 'Aktifkan Failover & Uji Siaran';
    renderBgpFiberWorkspace(false);
  }

  modalOverlay.classList.add('open');
  initProToolsForCase(building);
  build3DWorkbenchCase(building.issueType);
}

// --- Interactive 3D Raycast Workbench (Direct 3D Cable / Port / Antenna / Switch / Fiber Interaction!) ---
const wb3dCanvas = document.getElementById('wb3d-canvas');
const wb3dTip = document.getElementById('wb3d-tip');
let wb3dActive = false;
let wb3dRenderer = null;
let wb3dScene = null;
let wb3dCamera = null;
let wb3dGroup = null;
let wb3dClickables = [];
let wb3dSelectedWire = null;
let wb3dAnimFn = null;
const wb3dRaycaster = new THREE.Raycaster();
const wb3dMouse = new THREE.Vector2();

function ensure3DWorkbench() {
  if (wb3dRenderer || !wb3dCanvas) return;
  wb3dRenderer = new THREE.WebGLRenderer({ canvas: wb3dCanvas, antialias: true, alpha: false });
  wb3dRenderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  wb3dRenderer.setSize(560, 195, false);
  wb3dScene = new THREE.Scene();
  wb3dScene.background = new THREE.Color(0x09111f);
  wb3dCamera = new THREE.PerspectiveCamera(42, 560 / 195, 0.1, 40);
  wb3dCamera.position.set(0, 2.3, 5.4);
  wb3dCamera.lookAt(0, 0.2, 0);

  wb3dScene.add(new THREE.AmbientLight(0xbcd4f0, 0.9));
  const key = new THREE.DirectionalLight(0xfff6e5, 1.5);
  key.position.set(3, 5, 4);
  wb3dScene.add(key);
  const rim = new THREE.PointLight(0x38bdf8, 6, 12);
  rim.position.set(-3, 2, 2);
  wb3dScene.add(rim);

  // Workbench mat
  const matDesk = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 8),
    new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.85 })
  );
  matDesk.rotation.x = -Math.PI / 2;
  matDesk.position.y = -0.8;
  wb3dScene.add(matDesk);

  wb3dGroup = new THREE.Group();
  wb3dScene.add(wb3dGroup);

  wb3dCanvas.addEventListener('pointerdown', (ev) => {
    if (!wb3dActive || !wb3dClickables.length) return;
    const rect = wb3dCanvas.getBoundingClientRect();
    wb3dMouse.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
    wb3dMouse.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
    wb3dRaycaster.setFromCamera(wb3dMouse, wb3dCamera);
    const hits = wb3dRaycaster.intersectObjects(wb3dClickables, true);
    if (hits.length > 0) {
      let obj = hits[0].object;
      while (obj && !obj.userData.onClick && obj.parent) obj = obj.parent;
      if (obj && obj.userData.onClick) obj.userData.onClick();
    }
  });
}

function build3DWorkbenchCase(issueType) {
  ensure3DWorkbench();
  if (!wb3dGroup) return;
  while (wb3dGroup.children.length > 0) wb3dGroup.remove(wb3dGroup.children[0]);
  wb3dClickables = [];
  wb3dSelectedWire = null;
  wb3dAnimFn = null;
  wb3dActive = true;

  const matDark = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.5 });
  const matMetal = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.3, metalness: 0.8 });

  if (issueType === 'cable_t568b') {
    wb3dTip.textContent = '3D Crimping: Klik 2 helai kabel 3D untuk menukar urutan T568B, lalu klik Tang Crimping merah di kanan!';
    // Transparent RJ45 Head
    const rj45 = new THREE.Mesh(
      new THREE.BoxGeometry(3.4, 0.55, 0.85),
      new THREE.MeshStandardMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.45, roughness: 0.15 })
    );
    rj45.position.set(-0.3, 0.95, 0);
    wb3dGroup.add(rj45);

    const wireMeshes = [];
    const wireGeo = new THREE.CylinderGeometry(0.11, 0.11, 2.0, 10);
    function rebuild3DWires() {
      wireMeshes.forEach((m) => wb3dGroup.remove(m));
      wireMeshes.length = 0;
      wb3dClickables = wb3dClickables.filter((o) => o.userData.kind !== 'wire');
      cableOrder.forEach((wireIdx, slotIdx) => {
        const wSpec = T568B_ORDER[wireIdx];
        const col = new THREE.Color(wSpec.color);
        if (wSpec.stripe) col.lerp(new THREE.Color(0xffffff), 0.42);
        const mat = new THREE.MeshStandardMaterial({
          color: col,
          emissive: wb3dSelectedWire === slotIdx ? new THREE.Color(0xfacc15) : new THREE.Color(0x000000),
          emissiveIntensity: wb3dSelectedWire === slotIdx ? 0.65 : 0.0,
          roughness: 0.4,
        });
        const m = new THREE.Mesh(wireGeo, mat);
        m.position.set(-1.85 + slotIdx * 0.44, -0.05 + (wb3dSelectedWire === slotIdx ? 0.18 : 0), 0);
        m.userData = {
          kind: 'wire',
          onClick: () => {
            fx.playSfx('click');
            if (wb3dSelectedWire === null) wb3dSelectedWire = slotIdx;
            else if (wb3dSelectedWire === slotIdx) wb3dSelectedWire = null;
            else {
              const tmp = cableOrder[wb3dSelectedWire];
              cableOrder[wb3dSelectedWire] = cableOrder[slotIdx];
              cableOrder[slotIdx] = tmp;
              wb3dSelectedWire = null;
              renderCableWorkspace(wrongAttempts >= 3);
            }
            rebuild3DWires();
          },
        };
        wb3dGroup.add(m);
        wireMeshes.push(m);
        wb3dClickables.push(m);
      });
    }
    rebuild3DWires();

    // 3D Crimping Pliers on the right
    const crimpGrp = new THREE.Group();
    crimpGrp.position.set(2.55, 0.15, 0.2);
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.5, 0.35), new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.5 }));
    const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.45, 0.38), matMetal);
    jaw.position.set(-0.2, 0.85, 0);
    crimpGrp.add(handle, jaw);
    crimpGrp.userData = {
      onClick: () => {
        fx.playSfx('click');
        crimpGrp.rotation.z = 0.28;
        setTimeout(() => { crimpGrp.rotation.z = 0; btnSubmitCase.click(); }, 180);
      },
    };
    wb3dGroup.add(crimpGrp);
    wb3dClickables.push(crimpGrp);
  } else if (issueType === 'dhcp_gateway') {
    wb3dTip.textContent = '3D Router Kafe: Klik kedua Antena 3D untuk meluruskan, lalu tekan Tombol Reset merah untuk mengaktifkan DHCP!';
    const body = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.65, 1.8), matDark);
    wb3dGroup.add(body);
    const ledMat = new THREE.MeshBasicMaterial({ color: 0xff4757 });
    const led = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.14, 0.1), ledMat);
    led.position.set(-0.9, 0.1, 0.92);
    wb3dGroup.add(led);

    const antStates = [false, false];
    [-1.3, 1.3].forEach((ax, idx) => {
      const antPivot = new THREE.Group();
      antPivot.position.set(ax, 0.32, -0.5);
      antPivot.rotation.z = idx === 0 ? 1.05 : -1.05;
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 1.6, 8), matDark);
      rod.position.y = 0.8;
      antPivot.add(rod);
      antPivot.userData = {
        onClick: () => {
          fx.playSfx('click');
          antStates[idx] = true;
          antPivot.rotation.z = 0;
          appendCliLine(`antena-${idx + 1}`, 'Antena Wi-Fi diluruskan (Gain +6 dBi) ✓');
        },
      };
      wb3dGroup.add(antPivot);
      wb3dClickables.push(antPivot);
    });

    const resetBtn = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.24, 0.22, 12),
      new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0x991b1b, emissiveIntensity: 0.6 })
    );
    resetBtn.rotation.x = Math.PI / 2;
    resetBtn.position.set(0.95, 0.08, 0.92);
    resetBtn.userData = {
      onClick: () => {
        fx.playSfx('success');
        ledMat.color.setHex(0x22c55e);
        const sel = document.getElementById('in-dhcp');
        if (sel) sel.value = 'on';
        appendCliLine('router-reset', 'Hardware Reset OK -> DHCP Server diaktifkan (ON)!');
      },
    };
    wb3dGroup.add(resetBtn);
    wb3dClickables.push(resetBtn);
  } else if (issueType === 'ip_conflict') {
    wb3dTip.textContent = '3D Switch Kantor: Klik Port 3 yang berkedip merah untuk melacak bentrok IP PC Keuangan!';
    const sw = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.9, 1.6), matDark);
    wb3dGroup.add(sw);
    const portMats = [];
    for (let p = 0; p < 8; p++) {
      const isConflict = p === 2 || p === 4;
      const pm = new THREE.MeshBasicMaterial({ color: isConflict ? 0xff4757 : 0x22c55e });
      portMats.push({ mat: pm, isConflict });
      const port = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.34, 0.14), pm);
      port.position.set(-1.75 + p * 0.5, 0.05, 0.82);
      if (isConflict) {
        port.userData = {
          onClick: () => {
            fx.playSfx('click');
            pm.color.setHex(0x38bdf8);
            appendCliLine(`trace port-${p + 1}`, p === 2 ? 'Port 3 = PC Keuangan (192.168.10.5 — BENTROK! Ganti ke .20)' : 'Port 5 = Server Absensi (192.168.10.5 — STATIS)');
          },
        };
        wb3dClickables.push(port);
      }
      wb3dGroup.add(port);
    }
    wb3dAnimFn = (t) => {
      const b = Math.sin(t * 9) > 0;
      portMats.forEach((pm) => {
        if (pm.isConflict && pm.mat.color.getHex() !== 0x38bdf8) {
          pm.mat.color.setHex(b ? 0xff4757 : 0x7f1d1d);
        }
      });
    };
  } else if (issueType === 'wan_dns') {
    wb3dTip.textContent = '3D Modem ISP: Klik lubang Port WAN (Biru) di kiri untuk mencabut & memindahkan kabel dari LAN 4!';
    const modem = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.0, 1.6), matDark);
    wb3dGroup.add(modem);
    const wanLedMat = new THREE.MeshBasicMaterial({ color: selectedModemPort === 'WAN' ? 0x22c55e : 0xff4757 });
    const wanLed = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.16, 0.1), wanLedMat);
    wanLed.position.set(-1.55, 0.32, 0.82);
    wb3dGroup.add(wanLed);

    let cableMesh = null;
    function drawModemCable(toWan) {
      if (cableMesh) wb3dGroup.remove(cableMesh);
      const endX = toWan ? -1.55 : 1.55;
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, -0.75, 2.5),
        new THREE.Vector3(endX * 0.6, -0.1, 1.75),
        new THREE.Vector3(endX, -0.1, 0.85),
      ]);
      cableMesh = new THREE.Mesh(
        new THREE.TubeGeometry(curve, 18, 0.11, 8, false),
        new THREE.MeshStandardMaterial({ color: toWan ? 0x22c55e : 0x38bdf8, roughness: 0.35 })
      );
      wb3dGroup.add(cableMesh);
    }
    drawModemCable(selectedModemPort === 'WAN');

    ['WAN', 'LAN 1', 'LAN 2', 'LAN 3', 'LAN 4'].forEach((label, idx) => {
      const px = -1.55 + idx * 0.775;
      const port = new THREE.Mesh(
        new THREE.BoxGeometry(0.46, 0.42, 0.16),
        new THREE.MeshStandardMaterial({ color: label === 'WAN' ? 0x0284c7 : 0x475569, emissive: label === 'WAN' ? 0x0369a1 : 0x000000 })
      );
      port.position.set(px, -0.1, 0.82);
      port.userData = {
        onClick: () => {
          fx.playSfx(label === 'WAN' ? 'success' : 'click');
          selectedModemPort = label;
          wanLedMat.color.setHex(label === 'WAN' ? 0x22c55e : 0xff4757);
          drawModemCable(label === 'WAN');
          const curDns = document.getElementById('in-dns')?.value || CASE_DATA.wan_dns.defaults.dns;
          renderWanDnsWorkspace(wrongAttempts >= 3, curDns);
          appendCliLine(`plug isp-cable -> ${label}`, label === 'WAN' ? 'Uplink ISP terhubung ke Port WAN ✓' : `Kabel dipasang di ${label} (Bukan WAN!)`);
        },
      };
      wb3dGroup.add(port);
      wb3dClickables.push(port);
    });
  } else if (issueType === 'firewall_vlan') {
    wb3dTip.textContent = '3D Bursa Jersey City: Klik Port VLAN 20 (Biru) & klik Tuas Firewall HTTPS 443 di kanan untuk mengizinkan!';
    const panel = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.5, 0.6), matDark);
    panel.position.set(-0.9, 0.2, 0);
    wb3dGroup.add(panel);

    let patchCable = null;
    function drawVlanCable(isVlan20) {
      if (patchCable) wb3dGroup.remove(patchCable);
      const yPort = isVlan20 ? 0.55 : -0.15;
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-2.4, -0.75, 1.6),
        new THREE.Vector3(-1.4, yPort - 0.1, 1.1),
        new THREE.Vector3(-0.9, yPort, 0.35),
      ]);
      patchCable = new THREE.Mesh(
        new THREE.TubeGeometry(curve, 16, 0.1, 8, false),
        new THREE.MeshStandardMaterial({ color: isVlan20 ? 0x38bdf8 : 0xef4444 })
      );
      wb3dGroup.add(patchCable);
    }
    drawVlanCable(false);

    // Blue VLAN 20 Port (top) & Red VLAN 99 Port (bottom)
    const p20 = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.42, 0.2), new THREE.MeshStandardMaterial({ color: 0x0284c7, emissive: 0x0369a1 }));
    p20.position.set(-0.9, 0.55, 0.32);
    p20.userData = {
      onClick: () => {
        fx.playSfx('success');
        drawVlanCable(true);
        const sel = document.getElementById('in-vlan');
        if (sel) sel.value = '20';
        appendCliLine('patch -> VLAN 20', 'Terminal Trading dipindah ke VLAN 20 (Trading) ✓');
      },
    };
    const p99 = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.42, 0.2), new THREE.MeshStandardMaterial({ color: 0x991b1b }));
    p99.position.set(-0.9, -0.15, 0.32);
    wb3dGroup.add(p20, p99);
    wb3dClickables.push(p20);

    // 3D Firewall Switch Lever (HTTPS 443)
    const leverBase = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.3, 0.6), matDark);
    leverBase.position.set(1.85, 0.2, 0);
    const leverPivot = new THREE.Group();
    leverPivot.position.set(1.85, 0.2, 0.32);
    leverPivot.rotation.x = 0.65; // DOWN = BLOCK
    const leverMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0x991b1b });
    const leverArm = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.9, 8), leverMat);
    leverArm.position.y = 0.42;
    leverPivot.add(leverArm);
    leverPivot.userData = {
      onClick: () => {
        fx.playSfx('success');
        leverPivot.rotation.x = -0.55; // UP = ALLOW
        leverMat.color.setHex(0x22c55e);
        leverMat.emissive.setHex(0x15803d);
        const sel = document.getElementById('in-fw');
        if (sel) sel.value = 'allow';
        appendCliLine('firewall allow 443', 'Firewall HTTPS Port 443 -> ALLOW ✓');
      },
    };
    wb3dGroup.add(leverBase, leverPivot);
    wb3dClickables.push(leverPivot);
  } else if (issueType === 'bgp_fiber') {
    wb3dTip.textContent = '3D Core Fiber Bronx: Klik Port SFP-BACKUP (Kuning) & tekan Tombol BGP Failover untuk mengudara kembali!';
    const core = new THREE.Mesh(new THREE.BoxGeometry(4.6, 1.3, 1.4), matDark);
    wb3dGroup.add(core);
    const losLed = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.25, 0.12), new THREE.MeshBasicMaterial({ color: 0xff4757 }));
    losLed.position.set(-1.45, 0.25, 0.72);
    const bakLedMat = new THREE.MeshBasicMaterial({ color: 0x475569 });
    const bakLed = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.25, 0.12), bakLedMat);
    bakLed.position.set(0.0, 0.25, 0.72);
    wb3dGroup.add(losLed, bakLed);

    let fiberMesh = null;
    const sfpPort = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.45, 0.2), new THREE.MeshStandardMaterial({ color: 0xeab308, emissive: 0x854d0e }));
    sfpPort.position.set(0.0, -0.2, 0.72);
    sfpPort.userData = {
      onClick: () => {
        fx.playSfx('success');
        bakLedMat.color.setHex(0x22c55e);
        if (!fiberMesh) {
          const curve = new THREE.CatmullRomCurve3([
            new THREE.Vector3(0.0, -0.78, 2.4),
            new THREE.Vector3(0.0, -0.25, 1.5),
            new THREE.Vector3(0.0, -0.2, 0.78),
          ]);
          fiberMesh = new THREE.Mesh(
            new THREE.TubeGeometry(curve, 16, 0.09, 8, false),
            new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xca8a04, emissiveIntensity: 0.5 })
          );
          wb3dGroup.add(fiberMesh);
        }
        const sel = document.getElementById('in-fiber');
        if (sel) sel.value = 'on';
        appendCliLine('sfp-backup plug', 'Backup Fiber Optic terpasang (Optical RX -4.2 dBm) ✓');
      },
    };
    const bgpBtnMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, emissive: 0x0369a1 });
    const bgpBtn = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 0.22, 14), bgpBtnMat);
    bgpBtn.rotation.x = Math.PI / 2;
    bgpBtn.position.set(1.5, 0.0, 0.74);
    bgpBtn.userData = {
      onClick: () => {
        fx.playSfx('success');
        bgpBtnMat.color.setHex(0x22c55e);
        bgpBtnMat.emissive.setHex(0x15803d);
        const sel = document.getElementById('in-bgp');
        if (sel) sel.value = 'on';
        const hop = document.getElementById('in-hop');
        if (hop) hop.value = '10.0.0.1';
        appendCliLine('bgp failover enable', 'BGP Failover aktif ke Next-Hop 10.0.0.1 ✓');
      },
    };
    wb3dGroup.add(sfpPort, bgpBtn);
    wb3dClickables.push(sfpPort, bgpBtn);
  }
}

// --- Pro Technician Toolkit Controllers (LAN Cable Tester Pin 1-8, Patch Panel, AP Reboot, Custom CLI) ---
const elCliInput = document.getElementById('case-cli-input');
const btnCliRun = document.getElementById('case-cli-run');
const btnToolTester = document.getElementById('btn-tool-tester');
const btnToolPatch = document.getElementById('btn-tool-patch');
const panelToolTester = document.getElementById('panel-tool-tester');
const panelToolPatch = document.getElementById('panel-tool-patch');
const elTesterLeds = document.getElementById('tester-leds');
const elTesterStatus = document.getElementById('tester-status');
const btnRunTester = document.getElementById('btn-run-tester');
const elPatchGrid = document.getElementById('patch-grid');
const btnRebootAp = document.getElementById('btn-reboot-ap');
const elApStatus = document.getElementById('ap-reboot-status');
const elApFill = document.getElementById('ap-reboot-fill');

let testerTimer = null;
let selectedPatchSw = null;
let patchedPairs = {};

function appendCliLine(cmd, output) {
  const block = `$ ${cmd}\n  ${output}`;
  if (modalTerminal.textContent.startsWith('> Terminal')) {
    modalTerminal.textContent = block;
  } else {
    modalTerminal.textContent += '\n' + block;
  }
  modalTerminal.scrollTop = modalTerminal.scrollHeight;
}

function runCustomCli() {
  if (!currentBuilding) return;
  const raw = (elCliInput.value || '').trim();
  if (!raw) return;
  elCliInput.value = '';
  fx.playSfx('click');
  const cmd = raw.toLowerCase();
  const t = currentBuilding.issueType;

  if (cmd === 'clear') {
    modalTerminal.textContent = '> Terminal bersih.';
    return;
  }
  if (cmd === 'help') {
    appendCliLine(raw, 'Perintah tersedia: ping, ipconfig, tracert, show status, clear');
    return;
  }
  if (cmd.startsWith('ping')) {
    const out =
      t === 'cable_t568b' ? 'PING gagal: General failure (Media Disconnected — cek kabel Layer 1).' :
      t === 'dhcp_gateway' ? 'PING 192.168.1.1: Request timed out (IP klien 169.254.x.x / DHCP mati).' :
      t === 'ip_conflict' ? 'PING 192.168.10.1: Duplicate IP 192.168.10.5 terdeteksi di jaringan!' :
      t === 'wan_dns' ? 'PING 8.8.8.8: Destination host unreachable (Kabel ISP belum di port WAN / DNS salah).' :
      t === 'firewall_vlan' ? 'PING OK (2ms), namun TCP 443 (HTTPS) DROP oleh Firewall / VLAN mismatch.' :
      'PING primary uplink LOS! Jalur Backup Fiber 10.0.0.1 standby (aktifkan BGP failover).';
    appendCliLine(raw, out);
  } else if (cmd.startsWith('ipconfig') || cmd.startsWith('ifconfig')) {
    const out =
      t === 'cable_t568b' ? 'Ethernet0: Media State = Media Disconnected (Link Down)' :
      t === 'dhcp_gateway' ? 'Wi-Fi: IPv4 = 169.254.44.12 | Gateway = (kosong) | DHCP = OFF' :
      t === 'ip_conflict' ? 'Ethernet0: IPv4 = 192.168.10.5 (CONFLICT!) | Mask = 255.255.0.0' :
      t === 'wan_dns' ? 'Modem: Port = LAN 4 | DNS = 192.168.99.99 (Unreachable)' :
      t === 'firewall_vlan' ? 'TradingNIC: VLAN = 99 (Guest) | HTTPS 443 = BLOCKED' :
      'CoreRouter: Fiber-1 = LOS | Backup-Fiber = OFF | BGP-Failover = OFF';
    appendCliLine(raw, out);
  } else if (cmd.startsWith('tracert') || cmd.startsWith('traceroute')) {
    appendCliLine(raw, t === 'bgp_fiber' ? 'Hop 1: Core-Bronx -> * * * (Primary Fiber Cut!)' : 'Hop 1: * * * Request timed out di gateway lokal.');
  } else if (cmd.startsWith('show')) {
    const interior = world.getActiveInterior();
    const upsTxt = interior && interior.upsOnline ? 'ONLINE (220V)' : 'TRIPPED';
    appendCliLine(raw, `UPS: ${upsTxt} | Gedung: ${currentBuilding.name} | Kasus: ${currentBuilding.levelLabel}`);
  } else {
    appendCliLine(raw, `Perintah "${raw}" tidak dikenali. Ketik "help" untuk daftar perintah.`);
  }
}

btnCliRun.addEventListener('click', runCustomCli);
elCliInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') runCustomCli();
});

btnToolTester.addEventListener('click', () => {
  fx.playSfx('click');
  const open = !panelToolTester.classList.contains('open');
  panelToolTester.classList.toggle('open', open);
  btnToolTester.classList.toggle('active', open);
});

btnToolPatch.addEventListener('click', () => {
  fx.playSfx('click');
  const open = !panelToolPatch.classList.contains('open');
  panelToolPatch.classList.toggle('open', open);
  btnToolPatch.classList.toggle('active', open);
});

function renderTesterLeds(activeUpTo = -1) {
  elTesterLeds.innerHTML = '';
  for (let i = 0; i < 8; i++) {
    const div = document.createElement('div');
    div.className = 'tester-led';
    div.textContent = `P${i + 1}`;
    if (i <= activeUpTo && currentBuilding) {
      const ok = currentBuilding.issueType === 'cable_t568b'
        ? cableOrder[i] === i
        : (currentBuilding.issueType !== 'wan_dns' || i < 6);
      div.classList.add(ok ? 'pass' : 'fail');
    }
    elTesterLeds.appendChild(div);
  }
}

btnRunTester.addEventListener('click', () => {
  if (!currentBuilding) return;
  fx.playSfx('click');
  if (testerTimer) clearInterval(testerTimer);
  let step = 0;
  elTesterStatus.textContent = 'Memindai kontinuitas Pin 1 → Pin 8...';
  renderTesterLeds(-1);
  testerTimer = setInterval(() => {
    renderTesterLeds(step);
    step++;
    if (step >= 8) {
      clearInterval(testerTimer);
      testerTimer = null;
      const allPass = currentBuilding.issueType === 'cable_t568b'
        ? cableOrder.every((w, idx) => w === idx)
        : currentBuilding.issueType !== 'wan_dns';
      elTesterStatus.textContent = allPass
        ? 'HASIL: Pin 1–8 PASS ✓ (Kabel fisik lurus & sehat!)'
        : 'HASIL: Terdeteksi CROSS / OPEN pada pin merah ✗ — Periksa urutan warna atau port uplink!';
    }
  }, 115);
});

function renderPatchPanel() {
  elPatchGrid.innerHTML = '';
  const swCol = document.createElement('div');
  swCol.className = 'patch-col';
  const wallCol = document.createElement('div');
  wallCol.className = 'patch-col';

  const ports = [
    { sw: 'SW-01 (Uplink)', wall: 'WALL-01 (Modem/ISP)' },
    { sw: 'SW-02 (Lab/Klien)', wall: 'WALL-02 (Meja Klien)' },
    { sw: 'SW-03 (Wi-Fi AP)', wall: 'WALL-03 (Plafon AP)' },
  ];

  ports.forEach((p, idx) => {
    const swBtn = document.createElement('button');
    swBtn.type = 'button';
    swBtn.className = 'patch-port' + (selectedPatchSw === idx ? ' sel' : '') + (patchedPairs[idx] ? ' patched' : '');
    swBtn.textContent = `${p.sw}${patchedPairs[idx] ? ' ✓' : ''}`;
    swBtn.addEventListener('click', () => {
      fx.playSfx('click');
      selectedPatchSw = idx;
      renderPatchPanel();
    });
    swCol.appendChild(swBtn);

    const wBtn = document.createElement('button');
    wBtn.type = 'button';
    wBtn.className = 'patch-port' + (patchedPairs[idx] ? ' patched' : '');
    wBtn.textContent = `${p.wall}${patchedPairs[idx] ? ' [TERHUBUNG]' : ''}`;
    wBtn.addEventListener('click', () => {
      if (selectedPatchSw === idx) {
        fx.playSfx('success');
        patchedPairs[idx] = true;
        selectedPatchSw = null;
        appendCliLine(`patch ${p.sw} -> ${p.wall}`, 'LINK UP 1000Mbps Full-Duplex ✓');
        renderPatchPanel();
      } else if (selectedPatchSw !== null) {
        fx.playSfx('error');
        appendCliLine(`patch mismatch`, 'Port tidak cocok! Pilih pasangan nomor port yang sama.');
      }
    });
    wallCol.appendChild(wBtn);
  });
  elPatchGrid.append(swCol, wallCol);
}

btnRebootAp.addEventListener('click', () => {
  if (btnRebootAp.disabled) return;
  fx.playSfx('click');
  btnRebootAp.disabled = true;
  elApStatus.textContent = 'Memulai ulang Access Point / Router (cooling)...';
  elApFill.style.width = '0%';
  let pct = 0;
  const iv = setInterval(() => {
    pct += 10;
    elApFill.style.width = `${pct}%`;
    if (pct >= 100) {
      clearInterval(iv);
      btnRebootAp.disabled = false;
      elApStatus.textContent = 'Access Point / Router ONLINE & suhu normal (38°C) ✓';
      fx.playSfx('success');
      appendCliLine('reload ap-01', 'System reboot complete. Radio 5GHz/2.4GHz active.');
    }
  }, 200);
});

function initProToolsForCase() {
  if (testerTimer) { clearInterval(testerTimer); testerTimer = null; }
  panelToolTester.classList.remove('open');
  panelToolPatch.classList.remove('open');
  btnToolTester.classList.remove('active');
  btnToolPatch.classList.remove('active');
  selectedPatchSw = null;
  patchedPairs = {};
  elApFill.style.width = '0%';
  elApStatus.textContent = 'Status AP: Siaga';
  elTesterStatus.textContent = 'Klik "Tes Pin 1–8" untuk memindai kabel.';
  renderTesterLeds(-1);
  renderPatchPanel();
}

sim.onOpenCaseModal(openCaseModal);

btnSubmitCase.addEventListener('click', () => {
  if (!currentBuilding) return;
  const type = currentBuilding.issueType;
  const cfg = CASE_DATA[type];
  let solved = false;
  let errorDetail = '';

  if (type === 'cable_t568b') {
    solved = cableOrder.every((wireIdx, slotIdx) => wireIdx === slotIdx);
    if (!solved) {
      const readout = cableOrder.map((w) => w + 1).join('-');
      errorDetail = `LAN Tester Gagal! Urutan sinyal terdeteksi: ${readout} (seharusnya 1-2-3-4-5-6-7-8).`;
    }
  } else if (type === 'dhcp_gateway') {
    const dhcp = document.getElementById('in-dhcp').value === 'on';
    const gateway = document.getElementById('in-gw').value.trim();
    const subnet = document.getElementById('in-sub').value.trim();
    solved = dhcp && gateway === '192.168.1.1' && subnet === '255.255.255.0';
    if (!solved) {
      errorDetail = 'Uji Ping Gagal (Request Timed Out). Konfigurasi DHCP / Gateway masih belum tepat.';
      if (wrongAttempts + 1 >= 3) renderDhcpWorkspace(true, { dhcp, gateway, subnet });
    }
  } else if (type === 'ip_conflict') {
    const ip = document.getElementById('in-ip').value.trim();
    const subnet = document.getElementById('in-sub').value.trim();
    const gateway = document.getElementById('in-gw').value.trim();
    solved = isValidOfficeIp(ip) && subnet === '255.255.255.0' && gateway === '192.168.10.1';
    if (!solved) {
      errorDetail = 'Koneksi Masih Bermasalah (IP Conflict / Subnet tidak cocok).';
      if (wrongAttempts + 1 >= 3) renderIpConflictWorkspace(true, { ip, subnet, gateway });
    }
  } else if (type === 'wan_dns') {
    const dns = document.getElementById('in-dns').value.trim();
    solved = selectedModemPort === 'WAN' && isValidDns(dns);
    if (!solved) {
      errorDetail = selectedModemPort !== 'WAN'
        ? 'Uplink ISP belum terhubung di port WAN.'
        : 'ping klinik.nyc gagal: DNS Server belum valid (coba 8.8.8.8 atau 1.1.1.1).';
      if (wrongAttempts + 1 >= 3) renderWanDnsWorkspace(true, dns);
    }
  } else if (type === 'firewall_vlan') {
    const httpsRule = document.getElementById('in-fw').value;
    const vlanId = document.getElementById('in-vlan').value;
    solved = httpsRule === 'allow' && vlanId === '20';
    if (!solved) {
      errorDetail = httpsRule !== 'allow'
        ? 'TLS Handshake Gagal: Port 443 masih diblokir Firewall.'
        : 'Isolasi VLAN Gagal: Terminal Trading masih berada di VLAN yang salah.';
      if (wrongAttempts + 1 >= 3) renderFirewallVlanWorkspace(true, { httpsRule, vlanId });
    }
  } else if (type === 'bgp_fiber') {
    const backupFiber = document.getElementById('in-fiber').value;
    const nextHop = document.getElementById('in-hop').value.trim();
    const bgpFailover = document.getElementById('in-bgp').value;
    solved = backupFiber === 'on' && nextHop === '10.0.0.1' && bgpFailover === 'on';
    if (!solved) {
      errorDetail = 'Jalur Siaran The Bronx masih down. Cek Backup Fiber, Next-Hop, dan BGP Failover.';
      if (wrongAttempts + 1 >= 3) renderBgpFiberWorkspace(true, { backupFiber, nextHop, bgpFailover });
    }
  }

  if (solved) {
    const earned = sim.completeBuildingCase(currentBuilding, wrongAttempts);
    modalFeedback.textContent = `BERHASIL! Jaringan kembali ONLINE (+${earned} PTS).`;
    modalFeedback.className = 'case-feedback ok';
    modalHint.style.display = 'none';
    setTimeout(closeModal, 900);
  } else {
    fx.playSfx('error');
    wrongAttempts++;
    modalFeedback.textContent = `${errorDetail} (Kesalahan ke-${wrongAttempts})`;
    modalFeedback.className = 'case-feedback err';

    // Progressive 3-stage hint
    const hintIdx = Math.min(wrongAttempts - 1, cfg.hints.length - 1);
    modalHint.textContent = cfg.hints[hintIdx];
    modalHint.style.display = 'block';

    if (type === 'cable_t568b' && wrongAttempts >= 3) {
      renderCableWorkspace(true);
    }
  }
});

const drawMinimap = createMinimapRenderer({
  world,
  player,
  sim,
  buildingIcons: BUILDING_MAP_ICONS,
  mapCtx,
  minimapCanvas,
  bigmapCtx,
  bigmapCanvas,
  minimapDistrictEl,
  minimapDistEl,
  isZoomMode: () => minimapZoomMode,
  isBigmapOpen: () => bigmapOpen,
});

const holoMap3D = createHoloMap3D({
  canvas: document.getElementById('holomap-canvas'),
  world,
  player,
  sim,
  onPinBuilding: (b) => {
    fx.playSfx('success');
    sim.pinBuilding(b.id);
    toggleBigMap();
  },
});

const garage3D = createGarage3D({
  canvas: document.getElementById('garage3d-canvas'),
  sim,
});

const repairLab = createRepair3DLab({
  sim,
  fx,
  player,
  isAnyModalOpen: () => Boolean(currentBuilding || shopOpen || ticketsOpen || bigmapOpen),
});

const mobileControls = initMobileControls({
  sim,
  player,
  isRepair3DActive: () => repairLab.isActive(),
});

let hudTimer = 0;
let mapTimer = 0;
let lightningCooldown = 5.5;
let smoothRainIntensity = 0.0;

pipeline.start((dt, time, fps) => {
  const fullOverlayActive = repairLab.isActive() || isNetTraceOSOpen() || bigmapOpen || shopOpen;
  if (pipeline.setWorldRenderSkipped) pipeline.setWorldRenderSkipped(fullOverlayActive);

  if (fullOverlayActive) {
    repairLab.tick(dt, time);
    if (holoMap3D) holoMap3D.tick(dt, time);
    if (garage3D) garage3D.tick(dt, time);
    return;
  }

  const isIndoors = Boolean(world.getActiveInterior());
  if (pipeline.setIndoorMode) pipeline.setIndoorMode(isIndoors);

  // Continuous GTA-style 24-hour clock & smooth sky/sun/night lighting
  const clockInfo = pipeline.updateClockVisuals(dt);
  world.setTimeOfDayContinuous(clockInfo.nightFactor, clockInfo.sunsetFactor);
  player.setTimeOfDayContinuous(clockInfo.nightFactor, clockInfo.sunsetFactor);

  if (!isIndoors) {
    world.updateTraffic(dt, player.state.charPos, player.state.vanPos, time, pipeline.camera);
    world.updateWater(dt);
  }
  fx.setIndoors(isIndoors);
  world.updateBuildingVisuals(time);

  if (inStartMenu) {
    // Cinematic NYC Skyline + Central Park + Brooklyn Bridge Flyover Camera
    const angle = time * 0.14;
    const camX = Math.cos(angle) * 145 + 15;
    const camZ = Math.sin(angle) * 145 + 20;
    pipeline.camera.position.set(camX, 58 + Math.sin(time * 0.35) * 12, camZ);
    pipeline.camera.lookAt(15, 16, 20);
    fx.update(dt, time, world.nodes);
    pipeline.updateShadowFocus({ x: 15, z: 20 });
    return;
  }

  player.update(dt);
  sim.update(dt);
  fx.update(dt, time, world.nodes);
  const autoSwitchedTrack = fx.updateMusic(dt);
  if (autoSwitchedTrack) {
    elRadio.textContent = `♪ ${autoSwitchedTrack} [N]`;
  }

  // Automatic GTA-style Weather atmosphere, smooth GPU rain ramp, & visual-only storm lightning
  pipeline.setWeatherAtmosphere(sim.stats.weather);
  const targetRain = sim.stats.weather === 'storm' ? 1.0 : sim.stats.weather === 'rain' ? 0.62 : 0.0;
  smoothRainIntensity += (targetRain - smoothRainIntensity) * Math.min(1, dt * 0.9);
  fx.setRain(isIndoors ? 0.0 : smoothRainIntensity, player.getActivePosition());
  if (pipeline.setRainLensWetness) {
    pipeline.setRainLensWetness(isIndoors ? 0.0 : smoothRainIntensity * 0.24);
  }
  if (sim.stats.weather === 'storm' && !isIndoors) {
    lightningCooldown -= dt;
    if (lightningCooldown <= 0) {
      lightningCooldown = 5.0 + Math.random() * 7.5;
      pipeline.triggerLightningFlash();
    }
  }

  fx.updateGpsArrow(
    player.getActivePosition(),
    sim.stats.activeTargetPos,
    player.state.mode === 'vehicle',
    time
  );
  fx.updateEngineAudio(player.state.mode === 'vehicle' && !isIndoors, Math.abs(player.state.vanSpeed));
  pipeline.setMotionSpeed(player.state.mode === 'vehicle' ? player.state.vanSpeed : 0);
  pipeline.updateShadowFocus(player.getActivePosition());

  hudTimer += dt;
  if (hudTimer >= 0.05) {
    hudTimer = 0;
    const s = sim.stats;

    elFps.textContent = `${fps} FPS`;
    elTime.textContent = clockInfo.label;
    elWeather.textContent = sim.getWeatherLabel();
    elRank.textContent = `Shift #${s.shift} • ${s.rank}`;
    syncFreeBtn();
    elUptime.textContent = `${s.uptime}%`;
    elUptimeBar.style.width = `${s.uptime}%`;
    elUptimeBar.style.background = s.uptime >= 75 ? '#2ecc71' : s.uptime >= 50 ? '#f59e0b' : '#ff4757';
    elRepaired.textContent = `${s.buildingsFixed}/${world.buildings.length} Gedung`;
    elScore.textContent = String(s.score);

    if (s.nearestTargetName) {
      elObjective.textContent = `Target: ${s.nearestTargetName} (${Math.round(s.nearestTargetDist)} m)`;
    } else {
      elObjective.textContent = 'Semua gedung & node NYC online!';
    }

    // Check proximity to Mountain BTS Towers (Bear Mountain & Palisades Summit) for 3D Microwave Pointing Mission!
    let nearBts = null;
    if (!world.getActiveInterior() && world.mountainBtsStations && !sim.isModalOpen() && !repairLab.isActive()) {
      const pPos = player.getActivePosition();
      for (const st of world.mountainBtsStations) {
        if (Math.hypot(pPos.x - st.pos.x, pPos.z - st.pos.z) <= 13.0) {
          nearBts = st;
          break;
        }
      }
      // Also allow inspecting NJ Waterfront BTS Tower (N10) directly with [E]
      if (!nearBts && world.nodes) {
        const njBts = world.nodes.find((n) => n.id === 'N10');
        if (njBts && Math.hypot(pPos.x - njBts.position.x, pPos.z - njBts.position.z) <= 7.5) {
          nearBts = { id: 'bts_nj', name: njBts.name, pos: njBts.position, calibrated: njBts.status === 'online', nodeRef: njBts };
        }
      }
    }
    window.__nearMountainBts = nearBts;

    if (nearBts && !s.promptText) {
      elPromptBox.classList.add('visible');
      elProgressWrap.style.display = 'none';
      if (player.state.mode === 'vehicle') {
        elPromptText.textContent = `Tekan [F] turun mobil untuk kalibrasi ${nearBts.name}`;
      } else {
        const tag = nearBts.calibrated ? '(ONLINE • Ulangi Latihan)' : '(+650 PTS)';
        elPromptText.textContent = `Tekan [E] Kalibrasi Antena Microwave 3D — ${nearBts.name} ${tag}`;
      }
    } else if (s.promptText && !sim.isModalOpen()) {
      elPromptBox.classList.add('visible');
      elPromptText.textContent = s.promptText;
      if (s.repairProgress > 0) {
        elProgressWrap.style.display = 'block';
        elProgressFill.style.width = `${Math.round(s.repairProgress * 100)}%`;
      } else {
        elProgressWrap.style.display = 'none';
      }
    } else {
      elPromptBox.classList.remove('visible');
    }

    if (s.npcSpeaker && !sim.isModalOpen()) {
      elNpcSpeaker.textContent = s.npcSpeaker;
      elNpcQuote.textContent = s.npcQuote;
      elNpcBox.classList.add('visible');
    } else {
      elNpcBox.classList.remove('visible');
    }

    if (s.toastTimer > 0) {
      elToast.textContent = s.toastMessage;
      elToast.classList.add('visible');
    } else {
      elToast.classList.remove('visible');
    }

    if (s.inBuilding) {
      const sigTxt = typeof s.indoorSignalDbm === 'number' ? ` • Wi-Fi ${s.indoorSignalDbm} dBm` : '';
      elMode.textContent = `INDOOR: ${s.inBuilding.levelLabel.toUpperCase()}${sigTxt}`;
      elSpeed.style.display = 'none';
    } else if (player.state.mode === 'vehicle') {
      const kmh = Math.round(Math.abs(player.state.vanSpeed) * 3.6);
      elMode.textContent = 'MOBIL SERVIS';
      elSpeed.textContent = `${kmh} km/j`;
      elSpeed.style.display = 'inline-block';
    } else {
      elMode.textContent = 'JALAN KAKI';
      elSpeed.style.display = 'none';
    }

    mapTimer += 0.05;
    if (mapTimer >= 0.08 || bigmapOpen) {
      mapTimer = 0;
      drawMinimap(time);
    }
    if (wb3dActive && wb3dRenderer && wb3dScene && wb3dCamera) {
      if (wb3dAnimFn) wb3dAnimFn(time);
      wb3dRenderer.render(wb3dScene, wb3dCamera);
    }
    repairLab.tick(dt, time);
  }
  if (holoMap3D) holoMap3D.tick(dt, time);
  if (garage3D) garage3D.tick(dt, time);
});

// --- Smart Auto-Pause when Browser Tab is Minimized / Hidden (Premium Pause Screen) ---
let autoPaused = false;
const pauseOverlay = document.createElement('div');
pauseOverlay.id = 'auto-pause-overlay';
pauseOverlay.style.cssText = `
  position:fixed;inset:0;z-index:90;display:none;align-items:center;justify-content:center;
  background:radial-gradient(circle at 50% 42%,rgba(8,18,34,0.72),rgba(3,6,12,0.88));
  backdrop-filter:blur(22px) saturate(150%);-webkit-backdrop-filter:blur(22px) saturate(150%);
  font-family:"Plus Jakarta Sans",system-ui,sans-serif;color:#f8fafc;
`;
pauseOverlay.innerHTML = `
  <div style="width:min(430px,92vw);padding:30px 30px 26px;border-radius:22px;text-align:center;
    background:linear-gradient(155deg,rgba(255,255,255,0.085) 0%,rgba(12,18,30,0.84) 55%,rgba(6,10,18,0.95) 100%);
    border:1px solid rgba(255,255,255,0.18);
    box-shadow:0 40px 100px rgba(0,0,0,0.85),inset 0 1px 0 rgba(255,255,255,0.24)">
    <div style="width:52px;height:52px;margin:0 auto 14px;border-radius:14px;display:grid;place-items:center;
      background:rgba(14,165,233,0.14);border:1px solid rgba(56,189,248,0.4);box-shadow:0 10px 28px rgba(14,165,233,0.22)">
      <svg width="30" height="30" viewBox="0 0 32 32" fill="none">
        <polygon points="16,2 28,9 28,23 16,30 4,23 4,9" fill="#070d18" stroke="#38bdf8" stroke-width="2.2" stroke-linejoin="round"/>
        <path d="M16 2.5V16M27.5 9.2L16 16M4.5 9.2L16 16M16 29.5V16" stroke="#38bdf8" stroke-width="1.5" stroke-opacity=".75"/>
        <circle cx="16" cy="16" r="3.4" fill="#facc15"/>
      </svg>
    </div>
    <h2 style="font-family:'Chakra Petch',sans-serif;font-size:26px;font-weight:700;letter-spacing:0.02em;margin:0 0 6px">Permainan Dijeda</h2>
    <p style="font-size:13px;color:#94a3b8;line-height:1.5;margin:0 0 18px">Progres misimu di Kota New York tetap aman tersimpan.</p>
    <div id="pause-stats-bar" style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:20px;
      padding:10px 12px;border-radius:12px;background:rgba(5,9,18,0.68);border:1px solid rgba(148,163,184,0.16);
      font-family:'JetBrains Mono',monospace;font-size:11px">
      <div><span style="display:block;color:#64748b;font-size:9.5px">GEDUNG</span><b id="ps-fixed" style="color:#f8fafc;font-size:14px">0/6</b></div>
      <div><span style="display:block;color:#64748b;font-size:9.5px">SKOR</span><b id="ps-score" style="color:#38bdf8;font-size:14px">0</b></div>
      <div><span style="display:block;color:#64748b;font-size:9.5px">UPTIME</span><b id="ps-uptime" style="color:#45d483;font-size:14px">100%</b></div>
    </div>
    <div style="display:flex;flex-direction:column;gap:9px">
      <button type="button" id="btn-resume-game" style="width:100%;padding:12px 18px;border-radius:12px;border:1px solid rgba(125,211,252,0.65);
        background:linear-gradient(180deg,#38bdf8 0%,#0284c7 100%);color:#031522;font-size:14px;font-weight:700;cursor:pointer;
        box-shadow:0 12px 28px rgba(14,165,233,0.35)">▶ Lanjutkan Bermain</button>
      <a href="./index.html" style="display:block;width:100%;padding:10px 16px;border-radius:12px;text-decoration:none;
        border:1px solid rgba(255,255,255,0.14);background:rgba(255,255,255,0.04);color:#cbd5e1;font-size:13px;font-weight:600">← Kembali ke Dashboard LMS</a>
    </div>
  </div>
`;
document.body.appendChild(pauseOverlay);

function resumeFromAutoPause() {
  if (!autoPaused) return;
  autoPaused = false;
  pauseOverlay.style.display = 'none';
  fx.resumeAudio();
  pipeline.resume();
  if (!inStartMenu && !sim.isModalOpen() && !repairLab.isActive() && !isNetTraceOSOpen()) {
    player.setInputPaused(false);
  }
}

pauseOverlay.querySelector('#btn-resume-game').addEventListener('click', resumeFromAutoPause);

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    pipeline.pause();
    fx.suspendAudio();
    if (!inStartMenu) {
      autoPaused = true;
      player.setInputPaused(true);
      const pf = pauseOverlay.querySelector('#ps-fixed');
      const ps = pauseOverlay.querySelector('#ps-score');
      const pu = pauseOverlay.querySelector('#ps-uptime');
      if (pf) pf.textContent = `${sim.stats.buildingsFixed}/${world.buildings.length}`;
      if (ps) ps.textContent = String(sim.stats.score);
      if (pu) pu.textContent = `${sim.stats.uptime}%`;
      pauseOverlay.style.display = 'flex';
    }
  } else if (inStartMenu) {
    fx.resumeAudio();
    pipeline.resume();
  }
});