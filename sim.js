import * as THREE from 'three';
import { openNodeQuiz, isNodeQuizOpen } from './hud/node-quiz.js';
import { syncStudentToCloud, fetchStudentByNis, getActiveStudentNis } from './supabase-sync.js';

/**
 * sim.js — Gameplay simulation:
 * - Outdoor network towers (hold E)
 * - 4 Enterable NYC Mission Buildings (Level 1-4)
 * - Evidence-based troubleshooting cases + 3-stage Progressive Hint System
 */

export const T568B_ORDER = [
  { id: 'wo', label: 'Putih-Oranye', color: '#fdba74', stripe: '#ffffff' },
  { id: 'o',  label: 'Oranye',       color: '#f97316', stripe: null },
  { id: 'wg', label: 'Putih-Hijau',  color: '#86efac', stripe: '#ffffff' },
  { id: 'b',  label: 'Biru',         color: '#2563eb', stripe: null },
  { id: 'wb', label: 'Putih-Biru',   color: '#93c5fd', stripe: '#ffffff' },
  { id: 'g',  label: 'Hijau',        color: '#16a34a', stripe: null },
  { id: 'wbn',label: 'Putih-Cokelat',color: '#d6a27b', stripe: '#ffffff' },
  { id: 'bn', label: 'Cokelat',      color: '#78350f', stripe: null },
];

export const UPGRADE_CATALOG = [
  {
    id: 'turbo_van',
    name: 'Turbo Van Servis',
    cost: 200,
    desc: 'Kecepatan & akselerasi mobil servis +35% untuk melesat melintasi Manhattan & Brooklyn.',
  },
  {
    id: 'fast_toolkit',
    name: 'Toolkit Cepat Pro',
    cost: 180,
    desc: 'Mempercepat perbaikan menara & gardu outdoor 2× lebih cepat.',
  },
  {
    id: 'lan_analyzer',
    name: 'LAN Analyzer Pro',
    cost: 220,
    desc: 'Memberikan 1× Hint gratis tanpa penalti skor di setiap kasus gedung.',
  },
];

export const CASE_DATA = {
  cable_t568b: {
    title: 'Merakit Kabel LAN RJ45 (Layer 1 — Fisik)',
    baseScore: 200,
    narrative:
      'Guru melapor Lab Komputer Lantai 2 offline sejak pukul 08.00 setelah kabel tersangkut saat bersih-bersih.',
    evidences: [
      'PC Siswa menampilkan ikon silang merah: "Network cable unplugged".',
      'Lampu LED Port #3 pada Switch dinding mati total.',
    ],
    diagnostics: [
      {
        cmd: 'lan-tester --port 3',
        label: 'Tes Kabel (LAN Tester)',
        output: '[FAIL] Urutan pin terdeteksi: 2-1-3-6-5-4-7-8 (Pin 1-2 & 4-6 tertukar dari T568B).',
      },
      {
        cmd: 'ipconfig',
        label: 'Cek ipconfig',
        output: 'Ethernet Adapter Lab-PC: Media State ........... Media disconnected.',
      },
      {
        cmd: 'switch-led --check',
        label: 'Cek LED Switch',
        output: 'Port #1: GREEN | Port #2: GREEN | Port #3 (Lab): OFF (No Link).',
      },
    ],
    // Initial scrambled order (indices into T568B_ORDER): swap (0,1) and (3,5)
    initialOrder: [1, 0, 2, 5, 4, 3, 6, 7],
    hints: [
      'Hint 1 (Bukti): Hasil LAN Tester masih melompat. Cek pin nomor 1, 2, 4, dan 6 yang tidak menyala berurutan.',
      'Hint 2 (Aturan T568B): Urutan standar lurus adalah: 1 Putih-Oranye, 2 Oranye, 3 Putih-Hijau, 4 Biru, 5 Putih-Biru, 6 Hijau, 7 Putih-Cokelat, 8 Cokelat.',
      'Hint 3 (Panduan Langsung): Slot yang berkedip kuning masih salah posisi — klik dua slot untuk menukarnya hingga sesuai label T568B.',
    ],
  },
  dhcp_gateway: {
    title: 'Perbaikan DHCP & Default Gateway (Layer 3)',
    baseScore: 250,
    narrative:
      'Pelanggan Kafe SoHo bisa tersambung ke Wi-Fi "SoHo_Cafe", tetapi tidak ada yang bisa membuka halaman web.',
    evidences: [
      'Status Wi-Fi perangkat menunjukkan tanda seru kuning: "Connected, No Internet".',
      'IP Router utama kafe adalah 192.168.1.1.',
    ],
    diagnostics: [
      {
        cmd: 'ping 192.168.1.1',
        label: 'ping 192.168.1.1',
        output: 'Pinging 192.168.1.1... Request timed out (100% loss). Gateway saat ini: 192.168.1.254.',
      },
      {
        cmd: 'ipconfig /all',
        label: 'ipconfig /all',
        output: 'DHCP Enabled: NO | Auto-IP: 169.254.12.44 (APIPA) | Gateway: 192.168.1.254.',
      },
      {
        cmd: 'router-status',
        label: 'Status Router',
        output: 'Router IP: 192.168.1.1 | Subnet: 255.255.255.0 | DHCP Service: STOPPED.',
      },
    ],
    defaults: { dhcp: false, gateway: '192.168.1.254', subnet: '255.255.255.0' },
    hints: [
      'Hint 1 (Bukti): Perangkat pelanggan belum mendapat IP otomatis dan paket keluar salah alamat router.',
      'Hint 2 (Aturan): Aktifkan DHCP Server agar klien mendapat IP otomatis, dan arahkan Default Gateway ke IP Router utama (192.168.1.1).',
      'Hint 3 (Panduan Langsung): Ubah kolom yang disorot kuning → DHCP = ON, Default Gateway = 192.168.1.1, Subnet = 255.255.255.0.',
    ],
  },
  ip_conflict: {
    title: 'Mengatasi IP Conflict & Subnet Mask (Layer 3)',
    baseScore: 300,
    narrative:
      'PC Keuangan dan Server Absensi di Gedung Kantor Midtown terus putus-nyambung setiap 10 detik.',
    evidences: [
      'Windows menampilkan peringatan: "IP Address Conflict detected on 192.168.10.5".',
      'Rentang IP valid kantor adalah 192.168.10.2 – 192.168.10.50 (Kelas C /24).',
    ],
    diagnostics: [
      {
        cmd: 'arp -a',
        label: 'Cek ARP / Perangkat Aktif',
        output: '192.168.10.1 (Router) | 192.168.10.5 (Server Absensi - DUPLICATE!) | 192.168.10.8 (Printer).',
      },
      {
        cmd: 'ipconfig',
        label: 'Cek ipconfig',
        output: 'IPv4: 192.168.10.5 (CONFLICT) | Subnet Mask: 255.255.0.0 (Mismatch!) | Gateway: 192.168.10.1.',
      },
      {
        cmd: 'ping 192.168.10.1',
        label: 'ping Gateway',
        output: 'Reply 4ms | Request timed out | Reply 12ms | Request timed out (50% loss - IP bentrok).',
      },
    ],
    usedIps: ['192.168.10.1', '192.168.10.5', '192.168.10.8'],
    defaults: { ip: '192.168.10.5', subnet: '255.255.0.0', gateway: '192.168.10.1' },
    hints: [
      'Hint 1 (Bukti): Cek tabel perangkat aktif — IP 192.168.10.5 sudah dipakai Server Absensi, dan Subnet Mask tidak cocok.',
      'Hint 2 (Aturan): Gunakan IP unik di subnet 192.168.10.x (bukan .1, .5, atau .8) dan samakan Subnet Mask ke 255.255.255.0.',
      'Hint 3 (Panduan Langsung): Isi kolom yang disorot kuning, misal IP = 192.168.10.15 dan Subnet Mask = 255.255.255.0.',
    ],
  },
  wan_dns: {
    title: 'Multi-Masalah: Port WAN Switch & DNS (Layer 1 + 7)',
    baseScore: 400,
    narrative:
      'Klinik Lower Manhattan / Brooklyn tidak bisa membuka sistem rekam medis (klinik.nyc) setelah rak modem dipindahkan.',
    evidences: [
      'Sistem rekam medis gagal memuat alamat domain klinik.nyc.',
      'Teknisi sebelumnya sempat mencabut-pasang kabel Modem ISP pada patch panel.',
    ],
    diagnostics: [
      {
        cmd: 'ping 8.8.8.8',
        label: 'ping 8.8.8.8',
        output: 'Reply from 8.8.8.8: bytes=32 time=14ms TTL=118 (Jalur IP internet hidup).',
      },
      {
        cmd: 'nslookup klinik.nyc',
        label: 'nslookup klinik.nyc',
        output: 'DNS request timed out. Primary DNS Server = 0.0.0.0 (Tidak valid!).',
      },
      {
        cmd: 'switch-ports',
        label: 'Inspeksi Port Switch',
        output: 'Port WAN: EMPTY (Down) | Port LAN 4: Kabel Modem ISP terdeteksi di sini!',
      },
    ],
    defaults: { modemPort: 'LAN 4', dns: '0.0.0.0' },
    hints: [
      'Hint 1 (Bukti): Ada 2 masalah sekaligus: koneksi fisik kabel Modem salah port dan penerjemah nama domain (DNS) belum diisi.',
      'Hint 2 (Aturan): Kabel dari Modem ISP harus masuk ke port WAN pada router, dan DNS Server perlu diisi alamat valid seperti 8.8.8.8 atau 1.1.1.1.',
      'Hint 3 (Panduan Langsung): Pilih port "WAN" pada kolom yang disorot kuning, lalu isi DNS Server dengan 8.8.8.8.',
    ],
  },
  firewall_vlan: {
    title: 'Firewall Port 443 & Isolasi VLAN 20 (Layer 2 + 4)',
    baseScore: 450,
    narrative:
      'Bursa Keuangan Jersey City tidak bisa mengakses API Trading HTTPS setelah pembaruan kebijakan Firewall & Switch.',
    evidences: [
      'Seluruh terminal trading menampilkan error: "TLS Handshake Timeout (Port 443)".',
      'Segmen jaringan Trading wajib berjalan di VLAN 20 (bukan VLAN 10 Tamu).',
    ],
    diagnostics: [
      {
        cmd: 'fw-status --rules',
        label: 'Cek Aturan Firewall',
        output: 'RULE #4: TCP Port 443 (HTTPS) -> ACTION: BLOCKED (Seharusnya ALLOW!).',
      },
      {
        cmd: 'vlan-check --port eth0',
        label: 'Cek VLAN Switch',
        output: 'Interface eth0 (Trading Floor): Assigned VLAN = 10 (Guest) | Expected: VLAN 20 (Trading).',
      },
      {
        cmd: 'netstat -an | grep 443',
        label: 'netstat Port 443',
        output: '0.0.0.0:443 -> SYN_SENT (Paket diblokir firewall sebelum mencapai bursa).',
      },
    ],
    defaults: { httpsRule: 'block', vlanId: '10' },
    hints: [
      'Hint 1 (Bukti): Ada 2 penghalang: aturan Firewall memblokir port HTTPS 443 dan interface masih berada di VLAN Tamu.',
      'Hint 2 (Aturan): Ubah aturan Port 443 (HTTPS) menjadi ALLOW, lalu pindahkan VLAN ID ke 20 (Trading).',
      'Hint 3 (Panduan Langsung): Ubah kolom yang disorot kuning → Firewall Port 443 = ALLOW, VLAN ID = 20.',
    ],
  },
  bgp_fiber: {
    title: 'Core Fiber Failover & BGP Routing (Layer 1 + 3)',
    baseScore: 500,
    narrative:
      'Jalur Primary Fiber Stasiun Siaran The Bronx terputus di bawah Harlem River. Aktifkan Backup Fiber & BGP Failover!',
    evidences: [
      'Sinyal siaran TV/Radio The Bronx terputus total (Packet Loss 100%).',
      'Jalur Backup Fiber tersedia dalam status STANDBY dengan Next-Hop Core Router 10.0.0.1.',
    ],
    diagnostics: [
      {
        cmd: 'fiber-otdr --check',
        label: 'Cek Fiber OTDR',
        output: 'Primary Fiber: CUT / DOWN (-40 dBm) | Backup Fiber: READY (Standby -6 dBm).',
      },
      {
        cmd: 'bgp-summary',
        label: 'Cek Status BGP',
        output: 'BGP Auto-Failover: DISABLED | Active Next-Hop: 0.0.0.0 (Harus diarahkan ke 10.0.0.1).',
      },
      {
        cmd: 'traceroute 10.0.0.1',
        label: 'traceroute Core',
        output: '1  * * * Request timed out (Backup Fiber belum diaktifkan).',
      },
    ],
    defaults: { backupFiber: 'off', nextHop: '0.0.0.0', bgpFailover: 'off' },
    hints: [
      'Hint 1 (Bukti): Jalur utama putus total. Anda perlu mengaktifkan Backup Fiber, mengisi Next-Hop Core Router, dan menyalakan BGP Failover.',
      'Hint 2 (Aturan): Nyalakan Backup Fiber = ON, isi Next-Hop = 10.0.0.1, dan aktifkan BGP Auto-Failover = ON.',
      'Hint 3 (Panduan Langsung): Ubah kolom yang disorot kuning → Backup Fiber = ON, Next-Hop = 10.0.0.1, BGP Failover = ON.',
    ],
  },
};

export function createSim(world, player, fx) {
  const TARGET_OUTDOOR_FAULTS = 2;
  const INTERACT_RADIUS = 4.5;
  const DOOR_RADIUS = 3.2;
  const REPAIR_DURATION = 1.6;

  const SAVE_KEY = 'nettech_nyc_save_v1';

  const stats = {
    repairedCount: 0,
    buildingsFixed: 0,
    shift: 1,
    score: 0,
    highScore: 0,
    rank: 'Intern Tech',
    weather: 'clear', // 'clear' | 'rain' | 'storm'
    uptime: 100,
    activeFaults: 0,
    nearestTargetName: '',
    nearestTargetDist: Infinity,
    activeTargetPos: null,
    pinnedBuildingId: null,
    promptText: '',
    repairProgress: 0,
    toastMessage: '',
    toastTimer: 0,
    inBuilding: null,
    npcSpeaker: '',
    npcQuote: '',
    unlockedLevel: 1,
    freeEntryMode: true, // Default ON for testing; press [B] to toggle strict Level 1->6 lock!
  };

  function isBuildingAccessible(b) {
    return stats.freeEntryMode || b.level <= stats.unlockedLevel || b.status === 'online';
  }

  function toggleFreeEntryMode() {
    stats.freeEntryMode = !stats.freeEntryMode;
    showToast(
      stats.freeEntryMode
        ? 'Mode Testing AKTIF [B]: Semua gedung bisa dimasuki bebas (GPS tetap urut Level 1 → 6).'
        : `Mode Kampanye KETAT [B]: Hanya gedung sampai Level ${stats.unlockedLevel} yang bisa dimasuki.`,
      3.5
    );
    return stats.freeEntryMode;
  }

  const upgrades = {
    turbo_van: false,
    fast_toolkit: false,
    lan_analyzer: false,
  };

  function computeRank(score) {
    if (score >= 1600) return 'NYC NOC Chief';
    if (score >= 900) return 'Senior Network Engineer';
    if (score >= 400) return 'Field Technician';
    return 'Intern Tech';
  }

  const activeNis = getActiveStudentNis();
  const ACCOUNT_SAVE_KEY = activeNis ? `nettech_nyc_save_${activeNis}` : SAVE_KEY;

  function buildGameStateSnapshot() {
    return {
      score: stats.score,
      highScore: stats.highScore,
      shift: stats.shift,
      repairedCount: stats.repairedCount,
      unlockedLevel: stats.unlockedLevel,
      upgrades: { ...upgrades },
      fixedBuildings: world.buildings.filter((b) => b.status === 'online').map((b) => b.id),
      fixedNodes: (world.nodes || []).filter((n) => n.status === 'online').map((n) => n.id),
      calibratedBts: (world.mountainBtsStations || []).filter((s) => s.calibrated).map((s) => s.id),
    };
  }

  function applyGameStateSnapshot(data) {
    if (!data || typeof data !== 'object') return false;
    if (typeof data.score === 'number') stats.score = data.score;
    if (typeof data.highScore === 'number') stats.highScore = data.highScore;
    if (typeof data.shift === 'number') stats.shift = Math.max(1, data.shift);
    if (typeof data.repairedCount === 'number') stats.repairedCount = data.repairedCount;
    if (typeof data.unlockedLevel === 'number') stats.unlockedLevel = Math.max(1, Math.min(world.buildings.length, data.unlockedLevel));
    if (data.upgrades) {
      upgrades.turbo_van = Boolean(data.upgrades.turbo_van);
      upgrades.fast_toolkit = Boolean(data.upgrades.fast_toolkit);
      upgrades.lan_analyzer = Boolean(data.upgrades.lan_analyzer);
      if (upgrades.turbo_van) player.setTurboEnabled(true);
    }
    if (Array.isArray(data.fixedBuildings) && data.fixedBuildings.length > 0) {
      const fixedSet = new Set(data.fixedBuildings);
      let count = 0;
      for (const b of world.buildings) {
        if (fixedSet.has(b.id)) {
          b.status = 'online';
          count++;
        }
      }
      stats.buildingsFixed = count;
    }
    if (Array.isArray(data.fixedNodes) && data.fixedNodes.length > 0 && world.nodes) {
      const nSet = new Set(data.fixedNodes);
      for (const n of world.nodes) {
        if (nSet.has(n.id)) {
          n.status = 'online';
          if (n.ledMat) n.ledMat.color.setHex(0x22c55e);
        }
      }
    }
    if (Array.isArray(data.calibratedBts) && data.calibratedBts.length > 0 && world.mountainBtsStations) {
      const bSet = new Set(data.calibratedBts);
      for (const s of world.mountainBtsStations) {
        if (bSet.has(s.id)) {
          s.calibrated = true;
          if (s.ringMat) s.ringMat.color.setHex(0x22c55e);
        }
      }
    }
    stats.rank = computeRank(stats.score);
    return true;
  }

  function saveProgress() {
    stats.highScore = Math.max(stats.highScore, stats.score);
    stats.rank = computeRank(stats.score);
    const snap = buildGameStateSnapshot();
    try {
      const json = JSON.stringify(snap);
      localStorage.setItem(ACCOUNT_SAVE_KEY, json);
      localStorage.setItem(SAVE_KEY, json);
    } catch {
      // Ignore storage quota / private mode errors
    }
    // Non-blocking cloud save to Supabase per account!
    if (activeNis) {
      syncStudentToCloud({
        nis: activeNis,
        game_score: stats.score,
        repaired_count: stats.repairedCount,
        rank: stats.rank,
        upgrades,
        game_state: snap,
      });
    }
  }

  function loadProgress() {
    try {
      const raw = localStorage.getItem(ACCOUNT_SAVE_KEY) || (!activeNis ? localStorage.getItem(SAVE_KEY) : null);
      if (raw) applyGameStateSnapshot(JSON.parse(raw));
    } catch {
      // Ignore localStorage parse errors
    }
    // Hydrate latest cloud progress from Supabase so progress NEVER resets on close or new device!
    if (activeNis) {
      fetchStudentByNis(activeNis).then((row) => {
        if (!row) return;
        const gs = row.game_state && Object.keys(row.game_state).length > 0 ? row.game_state : null;
        if (gs && (gs.score || 0) >= stats.score) {
          applyGameStateSnapshot(gs);
          try {
            const json = JSON.stringify(buildGameStateSnapshot());
            localStorage.setItem(ACCOUNT_SAVE_KEY, json);
            localStorage.setItem(SAVE_KEY, json);
          } catch {}
        } else if (typeof row.game_score === 'number' && row.game_score > stats.score) {
          applyGameStateSnapshot({
            score: row.game_score,
            highScore: row.game_score,
            repairedCount: row.repaired_count || 0,
            upgrades: row.upgrades || {},
          });
        }
      });
    }
  }
  loadProgress();

  const WEATHER_ORDER = ['clear', 'rain', 'storm'];
  const WEATHER_LABELS = { clear: 'CERAH', rain: 'HUJAN', storm: 'BADAI 2×' };
  let weatherIndex = 0;
  let autoWeatherTimer = 38; // First natural NYC weather shift after ~38s

  function setWeather(mode, announce = true) {
    stats.weather = mode;
    weatherIndex = WEATHER_ORDER.indexOf(mode);
    if (weatherIndex < 0) weatherIndex = 0;
    autoWeatherTimer = 45 + Math.random() * 30;
    if (announce) {
      if (mode === 'storm') {
        showToast('BADAI PETIR NYC! Bonus Skor 2× untuk semua perbaikan!', 3.6);
      } else if (mode === 'rain') {
        showToast('Hujan mulai turun di Manhattan.', 2.4);
      } else {
        showToast('Cuaca New York kembali cerah.', 2.4);
      }
    }
    return { mode: stats.weather, label: WEATHER_LABELS[stats.weather] };
  }

  function cycleWeather() {
    const next = WEATHER_ORDER[(weatherIndex + 1) % WEATHER_ORDER.length];
    return setWeather(next, true);
  }

  function getWeatherLabel() {
    return WEATHER_LABELS[stats.weather] || 'CERAH';
  }

  function scrambleCableOrder() {
    const arr = [0, 1, 2, 3, 4, 5, 6, 7];
    // Swap 2 or 3 distinct pairs so it is solvable & fresh every shift
    for (let s = 0; s < 3; s++) {
      const a = Math.floor(Math.random() * 8);
      const b = (a + 1 + Math.floor(Math.random() * 6)) % 8;
      const tmp = arr[a];
      arr[a] = arr[b];
      arr[b] = tmp;
    }
    return arr;
  }

  let shiftResetTimer = 0;

  function pinBuilding(buildingId) {
    stats.pinnedBuildingId = buildingId;
    const b = world.buildings.find((x) => x.id === buildingId);
    if (b) {
      showToast(`GPS dikunci ke: ${b.name} (${b.levelLabel})`, 2.6);
    }
  }

  function buyUpgrade(id) {
    const item = UPGRADE_CATALOG.find((u) => u.id === id);
    if (!item || upgrades[id]) return { ok: false, reason: 'Sudah dimiliki' };
    if (stats.score < item.cost) return { ok: false, reason: 'Skor belum cukup' };
    stats.score -= item.cost;
    upgrades[id] = true;
    if (id === 'turbo_van') {
      player.setTurboEnabled(true);
    }
    saveProgress();
    showToast(`Upgrade Aktif: ${item.name}!`, 3.0);
    return { ok: true };
  }

  let sparkTimer = 0;
  let respawnCooldown = 0;
  let modalOpen = false;
  let onOpenCaseModal = null;

  function showToast(msg, duration = 3.2) {
    stats.toastMessage = msg;
    stats.toastTimer = duration;
  }

  function triggerRandomOutdoorFault() {
    const onlineNodes = world.nodes.filter((n) => n.status === 'online');
    if (onlineNodes.length === 0) return;
    const activePos = player.getActivePosition();
    const farNodes = onlineNodes.filter((n) => n.position.distanceTo(activePos) > 25);
    const pool = farNodes.length > 0 ? farNodes : onlineNodes;
    const chosen = pool[Math.floor(Math.random() * pool.length)];
    chosen.status = 'fault';
    chosen.repairProgress = 0;
  }

  for (let i = 0; i < TARGET_OUTDOOR_FAULTS; i++) {
    triggerRandomOutdoorFault();
  }
  let hasBoardedVanOnce = false;
  showToast('Selamat bertugas! Ikuti panah kuning untuk naik Mobil Servis [F] terlebih dahulu.', 4.5);

  function setModalOpen(open) {
    modalOpen = open;
    player.setInputPaused(open);
  }

  let indoorEnterTime = 0;

  const CLIENT_INSPECT_CLUES = {
    cable_t568b: 'Inspeksi PC Klien: LED NIC mati total, urutan warna pin RJ45 terbalik (Layer 1)! (+50 PTS Bonus Diagnostik)',
    dhcp_gateway: 'Inspeksi Laptop Kafe: Dapat IP 169.254.x.x (APIPA) — DHCP Server Router mati! (+50 PTS Bonus Diagnostik)',
    ip_conflict: 'Inspeksi PC Keuangan: Popup "Duplicate IP 192.168.10.5 detected"! (+50 PTS Bonus Diagnostik)',
    wan_dns: 'Inspeksi PC Klinik: Ping 8.8.8.8 gagal & port WAN modem tertancap di LAN 4! (+50 PTS Bonus Diagnostik)',
    firewall_vlan: 'Inspeksi Terminal Bursa: Timeout port HTTPS 443 & tag VLAN 99 salah! (+50 PTS Bonus Diagnostik)',
    bgp_failover: 'Inspeksi Panel Siaran: Fiber Primer LOS (merah), jalur Backup Fiber & BGP standby! (+50 PTS Bonus Diagnostik)',
  };

  function completeBuildingCase(building, wrongAttempts) {
    if (building.status !== 'fault') return 0;
    building.status = 'online';
    stats.buildingsFixed++;
    stats.repairedCount++;

    const cfg = CASE_DATA[building.issueType];
    const interior = world.getActiveInterior();
    const effectiveMistakes = upgrades.lan_analyzer ? Math.max(0, wrongAttempts - 1) : wrongAttempts;
    const penalty = effectiveMistakes * 20;
    const firstTimeBonus = wrongAttempts === 0 ? 120 : 0;
    const diagBonus = interior && interior.clientChecked ? 50 : 0;
    const elapsedSec = indoorEnterTime > 0 ? (performance.now() - indoorEnterTime) / 1000 : 999;
    const slaBonus = elapsedSec <= 65 ? 80 : 0;
    const stormMult = stats.weather === 'storm' ? 2 : 1;
    const earned = (Math.max(100, cfg.baseScore - penalty) + firstTimeBonus + diagBonus + slaBonus) * stormMult;
    stats.score += earned;
    saveProgress();

    const tags = [];
    if (firstTimeBonus > 0) tags.push('FIRST-TIME FIX +120');
    if (diagBonus > 0) tags.push('DIAGNOSTIK +50');
    if (slaBonus > 0) tags.push(`SLA ${Math.round(elapsedSec)}s +80`);
    if (stormMult > 1) tags.push('2× BADAI');
    const tagStr = tags.length ? ` [${tags.join(' • ')}]` : '';
    let nextUnlockMsg = '';
    if (building.level >= stats.unlockedLevel && stats.unlockedLevel < world.buildings.length) {
      stats.unlockedLevel = Math.min(world.buildings.length, building.level + 1);
      const nextB = world.buildings.find((x) => x.level === stats.unlockedLevel);
      if (nextB) nextUnlockMsg = ` → Tiket Baru: ${nextB.name} (Level ${stats.unlockedLevel})!`;
    }
    showToast(`+${earned} PTS${tagStr} — ${building.name} ONLINE!${nextUnlockMsg}`, 4.6);
    fx.emitRepairComplete(new THREE.Vector3(0, 0, -3.5));
    return earned;
  }

  // Handle single-press [E] for entering/exiting buildings, UPS breaker, Client PC inspection & Server Rack
  player.onInteractPress(() => {
    if (modalOpen) return;

    const interior = world.getActiveInterior();
    if (interior) {
      const pos = player.state.charPos;
      // 1. Near Exit Door?
      if (pos.distanceTo(interior.exitDoorPos) <= 2.3) {
        const prev = world.exitBuilding();
        stats.inBuilding = null;
        stats.indoorSignalDbm = null;
        const dxOut = prev.building.exitX - prev.building.doorX;
        const dzOut = prev.building.exitZ - prev.building.doorZ;
        const exitYaw = Math.atan2(dxOut, dzOut);
        player.setIndoorMode(false, prev.building.exitPos, exitYaw);
        showToast(`Keluar dari ${prev.building.name}`, 2.0);
        return;
      }
      // 2. Near UPS / MCB Power Breaker?
      if (interior.upsPos && pos.distanceTo(interior.upsPos) <= 2.3) {
        if (!interior.upsOnline) {
          interior.upsOnline = true;
          fx.playSfx('success');
          fx.emitRepairComplete(interior.upsPos);
          showToast('Panel UPS / MCB dinyalakan! Daya rak server kembali aktif — lanjut ke Rak Jaringan.', 3.4);
        } else {
          showToast('Panel UPS / MCB sudah menyala normal (220V AC Stabil).', 2.0);
        }
        return;
      }
      // 3. Near Client PC / Wall Jack Inspection Point?
      if (interior.clientCheckPos && pos.distanceTo(interior.clientCheckPos) <= 2.4) {
        if (interior.building.status === 'fault') {
          interior.clientChecked = true;
          fx.playSfx('click');
          showToast(CLIENT_INSPECT_CLUES[interior.building.issueType] || 'Bukti PC klien tercatat! (+50 PTS Bonus)', 4.2);
        } else {
          showToast('PC Klien sudah terhubung ke internet (1000 Mbps Full Duplex).', 2.2);
        }
        return;
      }
      // 4. Near Main Server Rack Workstation?
      if (pos.distanceTo(interior.workstationPos) <= 2.6) {
        if (interior.building.status === 'fault') {
          if (!interior.upsOnline) {
            fx.playSfx('error');
            showToast('⚡ Daya Rak MATI! Pergi ke Panel UPS (ring oranye di kanan) & tekan [E] untuk menyalakan MCB dulu!', 3.8);
            return;
          }
          if (onOpenCaseModal) {
            setModalOpen(true);
            onOpenCaseModal(interior.building);
          }
        } else {
          showToast('Jaringan gedung ini sudah ONLINE. Silakan keluar lewat pintu biru.', 2.4);
        }
      }
      return;
    }

    // Outdoors: check if on foot near an enterable mission building door OR a faulted outdoor tower/cabinet
    if (player.state.mode === 'foot') {
      const pos = player.state.charPos;
      for (let i = 0; i < world.buildings.length; i++) {
        const b = world.buildings[i];
        if (pos.distanceTo(b.doorPos) <= DOOR_RADIUS) {
          if (!isBuildingAccessible(b)) {
            fx.playSfx('error');
            showToast(`🔒 ${b.name} terkunci! Selesaikan misi Level ${stats.unlockedLevel} dulu (atau tekan [B] untuk Mode Bebas).`, 3.6);
            return;
          }
          const entered = world.enterBuilding(b);
          stats.inBuilding = b;
          indoorEnterTime = performance.now();
          player.setIndoorMode(true, (entered && entered.spawnPos) ? entered.spawnPos.clone() : new THREE.Vector3(0, 0, 3.4), Math.PI);
          const upsHint = entered && !entered.upsOnline
            ? ' ⚡ Panel UPS TRIP! Nyalakan UPS (kanan) & cek PC Klien (kiri) dulu!'
            : ' Cek PC Klien (kiri) untuk bukti fisik lalu perbaiki di Rak Jaringan!';
          showToast(`Masuk ke ${b.name} (${b.levelLabel}).${upsHint}`, 4.2);
          return;
        }
      }

      // Faulted outdoor relay towers & fiber cabinets now open a quick TKJ Diagnostic Quiz!
      if (!isNodeQuizOpen()) {
        for (let i = 0; i < world.nodes.length; i++) {
          const n = world.nodes[i];
          if (n.status !== 'fault') continue;
          if (Math.hypot(pos.x - n.position.x, pos.z - n.position.z) <= INTERACT_RADIUS + 2.2) {
            setModalOpen(true);
            openNodeQuiz(n, {
              playSfx: (k) => fx.playSfx(k),
              onPass: (nodeRef, wrongTries) => {
                nodeRef.status = 'online';
                nodeRef.repairProgress = 0;
                stats.repairedCount++;
                const basePts = stats.weather === 'storm' ? 300 : 180;
                const pts = Math.max(80, basePts - wrongTries * 25);
                stats.score += pts;
                saveProgress();
                fx.emitRepairComplete(nodeRef.position);
                showToast(`+${pts} PTS — ${nodeRef.name} kembali ONLINE!`, 3.0);
                setModalOpen(false);
              },
              onClose: () => setModalOpen(false),
            });
            return;
          }
        }
      }
    }
  });

  function update(dt) {
    if (stats.toastTimer > 0) {
      stats.toastTimer = Math.max(0, stats.toastTimer - dt);
    }

    // GTA-style automatic weather cycle (smoothly shifts between Cerah, Hujan, Badai)
    autoWeatherTimer -= dt;
    if (autoWeatherTimer <= 0) {
      const r = Math.random();
      let nextWeather = 'clear';
      if (stats.weather === 'clear') {
        nextWeather = r < 0.62 ? 'rain' : 'storm';
      } else if (stats.weather === 'rain') {
        nextWeather = r < 0.55 ? 'clear' : 'storm';
      } else {
        nextWeather = r < 0.65 ? 'rain' : 'clear';
      }
      setWeather(nextWeather, true);
    }

    // Compute overall NYC network uptime (buildings + outdoor towers)
    let faultOutdoor = 0;
    let faultBuildings = 0;
    for (let i = 0; i < world.nodes.length; i++) {
      if (world.nodes[i].status === 'fault') faultOutdoor++;
    }
    for (let i = 0; i < world.buildings.length; i++) {
      if (world.buildings[i].status === 'fault') faultBuildings++;
    }
    const totalEntities = world.nodes.length + world.buildings.length;
    const totalFaults = faultOutdoor + faultBuildings;
    stats.activeFaults = totalFaults;
    stats.uptime = Math.round(((totalEntities - totalFaults) / totalEntities) * 100);

    // Continuous Shift Loop: when all 4 mission buildings are solved and player is outdoors, dispatch a fresh Shift!
    if (faultBuildings === 0 && !world.getActiveInterior()) {
      shiftResetTimer += dt;
      if (shiftResetTimer >= 3.5) {
        shiftResetTimer = 0;
        stats.shift++;
        stats.buildingsFixed = 0;
        stats.unlockedLevel = 1;
        CASE_DATA.cable_t568b.initialOrder = scrambleCableOrder();
        for (let i = 0; i < world.buildings.length; i++) {
          world.buildings[i].status = 'fault';
          world.buildings[i].attempts = 0;
        }
        saveProgress();
        showToast(`SHIFT #${stats.shift} DIMULAI! 4 tiket gangguan baru masuk di Manhattan & Brooklyn.`, 4.2);
      }
    } else {
      shiftResetTimer = 0;
    }

    // Keep outdoor dispatch loop alive
    if (faultOutdoor < TARGET_OUTDOOR_FAULTS) {
      respawnCooldown += dt;
      if (respawnCooldown >= 3.0) {
        respawnCooldown = 0;
        triggerRandomOutdoorFault();
      }
    } else {
      respawnCooldown = 0;
    }

    stats.repairProgress = 0;
    stats.promptText = '';

    // --- INDOOR STATE ---
    const interior = world.getActiveInterior();
    if (interior) {
      const charPos = player.state.charPos;
      const isFault = interior.building.status === 'fault';
      // Live handheld Wi-Fi / Signal Scanner dBm reading
      if (interior.apPos) {
        const dAp = charPos.distanceTo(interior.apPos);
        stats.indoorSignalDbm = !interior.upsOnline
          ? -96
          : Math.round(Math.max(-88, Math.min(-32, -34 - dAp * 4.2 - (isFault ? 12 : 0))));
      }
      // Smoothly turn NPC to face the player when nearby
      if (interior.npcGroup && interior.npcPos) {
        const dNpc = charPos.distanceTo(interior.npcPos);
        if (dNpc <= 5.5) {
          const targetYaw = Math.atan2(charPos.x - interior.npcPos.x, charPos.z - interior.npcPos.z);
          interior.npcGroup.rotation.y += (targetYaw - interior.npcGroup.rotation.y) * Math.min(1, dt * 6);
        }
      }

      const nextIndoorTarget = !isFault
        ? interior.exitDoorPos
        : (!interior.upsOnline ? interior.upsPos : interior.workstationPos);
      stats.nearestTargetName = !isFault
        ? 'Pintu Keluar ke New York'
        : (!interior.upsOnline
            ? 'Panel UPS / MCB (Kanan)'
            : `Rak Jaringan (${interior.building.levelLabel})`);
      stats.nearestTargetDist = Math.round(charPos.distanceTo(nextIndoorTarget));

      // Show NPC speech bubble when near NPC indoors
      if (interior.npcPos && charPos.distanceTo(interior.npcPos) <= 3.6) {
        stats.npcSpeaker = interior.npcProfile.name;
        stats.npcQuote = isFault
          ? interior.npcProfile.quoteFault
          : interior.npcProfile.quoteOnline;
      } else {
        stats.npcSpeaker = '';
        stats.npcQuote = '';
      }

      if (modalOpen) return;

      const dWork = charPos.distanceTo(interior.workstationPos);
      const dExit = charPos.distanceTo(interior.exitDoorPos);
      const dUps = interior.upsPos ? charPos.distanceTo(interior.upsPos) : 99;
      const dClient = interior.clientCheckPos ? charPos.distanceTo(interior.clientCheckPos) : 99;

      if (dUps <= 2.3) {
        stats.promptText = !interior.upsOnline
          ? 'Tekan [E] Nyalakan Panel UPS / MCB (Daya Rak)'
          : 'Panel UPS / MCB: ONLINE (220V Stabil)';
      } else if (dClient <= 2.4) {
        stats.promptText = isFault && !interior.clientChecked
          ? 'Tekan [E] Inspeksi PC Klien & Wall Jack (+50 PTS Bonus)'
          : 'PC Klien sudah diperiksa ✓';
      } else if (dWork <= 2.6) {
        stats.promptText = !isFault
          ? 'Jaringan sudah ONLINE — Keluar lewat pintu biru'
          : (!interior.upsOnline
              ? '⚡ Daya Rak MATI — Nyalakan Panel UPS (kanan) dulu!'
              : `Tekan [E] Buka Workbench Teknisi (${interior.building.name})`);
      } else if (dExit <= 2.3) {
        stats.promptText = 'Tekan [E] Keluar ke Jalanan New York';
      }
      return;
    }

    // --- OUTDOOR STATE ---
    stats.npcSpeaker = '';
    stats.npcQuote = '';
    const activePos = player.getActivePosition();
    let nearestDist = Infinity;
    let nearestName = '';
    let nearestTargetPos = null;
    let nearestBuilding = null;
    let nearestBuildingDist = Infinity;
    let nearestNode = null;
    let nearestNodeDist = Infinity;

    // Sequential Campaign GPS Priority: ALWAYS direct arrow to the lowest-level faulted building (Level 1 -> 6)!
    let seqBuilding = null;
    for (let i = 0; i < world.buildings.length; i++) {
      const b = world.buildings[i];
      const d = activePos.distanceTo(b.doorPos);
      if (d < nearestBuildingDist) {
        nearestBuildingDist = d;
        nearestBuilding = b;
      }
      if (b.status === 'fault' && (!seqBuilding || b.level < seqBuilding.level)) {
        seqBuilding = b;
      }
    }
    if (seqBuilding) {
      nearestDist = activePos.distanceTo(seqBuilding.doorPos);
      nearestName = `${seqBuilding.name} (${seqBuilding.levelLabel})`;
      nearestTargetPos = seqBuilding.doorPos;
    }

    for (let i = 0; i < world.nodes.length; i++) {
      const n = world.nodes[i];
      if (n.status === 'fault') {
        const d = activePos.distanceTo(n.position);
        if (d < nearestNodeDist) {
          nearestNodeDist = d;
          nearestNode = n;
        }
        if (d < nearestDist) {
          nearestDist = d;
          nearestName = n.name;
          nearestTargetPos = n.position;
        }
      }
    }

    // Respect pinned building GPS waypoint if it is still faulted
    if (stats.pinnedBuildingId) {
      const pinned = world.buildings.find((b) => b.id === stats.pinnedBuildingId && b.status === 'fault');
      if (pinned) {
        nearestName = `[GPS] ${pinned.name} (${pinned.levelLabel})`;
        nearestDist = activePos.distanceTo(pinned.doorPos);
        nearestTargetPos = pinned.doorPos;
      } else {
        stats.pinnedBuildingId = null;
      }
    }

    // Onboarding GPS: at start of game, point 3D arrow directly to the Service Van until player boards it once!
    if (!hasBoardedVanOnce) {
      if (player.state.mode === 'vehicle') {
        hasBoardedVanOnce = true;
        showToast('Siap bertugas! Ikuti panah GPS ke gedung atau menara yang bermasalah.', 3.6);
      } else {
        const vanDist = activePos.distanceTo(player.state.vanPos);
        stats.nearestTargetName = 'Naik Mobil Servis [F]';
        stats.nearestTargetDist = vanDist;
        stats.activeTargetPos = player.state.vanPos;
        if (vanDist <= 5.5) {
          stats.promptText = 'Tekan [F] untuk naik ke Mobil Servis';
        }
        return;
      }
    }

    stats.nearestTargetName = nearestName;
    stats.nearestTargetDist = nearestDist;
    stats.activeTargetPos = nearestTargetPos;

    // Priority 1: Near an enterable building door
    if (nearestBuilding && nearestBuildingDist <= DOOR_RADIUS) {
      if (!isBuildingAccessible(nearestBuilding)) {
        stats.promptText = `🔒 ${nearestBuilding.name} Terkunci — Selesaikan Level ${stats.unlockedLevel} dulu (Tekan [B] Mode Bebas)`;
      } else if (player.state.mode === 'vehicle') {
        stats.promptText = `Tekan [F] turun mobil untuk masuk ke ${nearestBuilding.name}`;
      } else {
        const tag = nearestBuilding.status === 'fault' ? `(${nearestBuilding.levelLabel})` : '(ONLINE)';
        stats.promptText = `Tekan [E] Masuk ke ${nearestBuilding.name} ${tag}`;
      }
      return;
    }

    // Priority 2: Near a faulted outdoor tower/cabinet -> Tap [E] to solve TKJ diagnostic question!
    if (nearestNode && nearestNodeDist <= INTERACT_RADIUS + 2.2) {
      stats.repairProgress = 0;
      if (player.state.mode === 'vehicle') {
        stats.promptText = `Tekan [F] turun dari mobil untuk mendiagnosis ${nearestNode.name}`;
      } else {
        stats.promptText = `Tekan [E] Jawab Diagnostik TKJ — ${nearestNode.name}`;
      }
      return;
    }

    // Decay unfinished outdoor repairs
    for (let i = 0; i < world.nodes.length; i++) {
      if (world.nodes[i].repairProgress > 0) {
        world.nodes[i].repairProgress = Math.max(0, world.nodes[i].repairProgress - dt * 0.5);
      }
    }

    if (player.state.mode === 'foot' && player.canEnterVehicle()) {
      stats.promptText = 'Tekan [F] untuk naik Mobil Servis';
    }
  }

  return {
    stats,
    upgrades,
    buyUpgrade,
    pinBuilding,
    cycleWeather,
    getWeatherLabel,
    update,
    setModalOpen,
    isModalOpen: () => modalOpen,
    completeBuildingCase,
    isBuildingAccessible,
    toggleFreeEntryMode,
    saveProgress,
    onOpenCaseModal(fn) {
      onOpenCaseModal = fn;
    },
  };
}
