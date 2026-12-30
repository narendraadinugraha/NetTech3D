// repair3d/nettrace-os.js — "Inside the Computer" NetTrace OS Desktop for SMK TKJ Troubleshooting
// Progressive 6-Level Curriculum: IPv4 /24 -> Wi-Fi & DHCP -> DNS vs Ping -> Switch STP -> Firewall & VLAN -> Routing Failover

let osOverlay = null;
let osSession = null;

function injectOSStyles() {
  if (document.getElementById('ntos-styles')) return;
  const s = document.createElement('style');
  s.id = 'ntos-styles';
  s.textContent = `
    #ntos-overlay {
      position: fixed; inset: 0; z-index: 64;
      display: none; align-items: center; justify-content: center;
      background: radial-gradient(circle at 50% 45%, #07101f 0%, #020409 100%);
      padding: 12px;
      font-family: "Plus Jakarta Sans", system-ui, sans-serif;
      color: #f1f5f9;
      user-select: text;
    }
    #ntos-overlay.open { display: flex; }

    /* Physical Monitor Bezel */
    .ntos-monitor {
      width: min(1140px, 98vw);
      height: min(690px, 95vh);
      background: #090d14;
      border: 8px solid #161d2b;
      border-radius: 18px;
      box-shadow: 0 36px 96px rgba(0, 0, 0, 0.88), 0 0 0 1px rgba(56, 189, 248, 0.25), inset 0 0 0 1px rgba(255, 255, 255, 0.08);
      display: flex; flex-direction: column; overflow: hidden; position: relative;
      animation: ntosZoomIn 0.42s cubic-bezier(0.16, 1, 0.3, 1) both;
    }
    @keyframes ntosZoomIn {
      from { opacity: 0; transform: scale(0.86); filter: blur(6px); }
      to { opacity: 1; transform: scale(1); filter: blur(0); }
    }
    .ntos-monitor::after {
      content: ""; position: absolute; inset: 0; pointer-events: none;
      background: linear-gradient(125deg, rgba(255,255,255,0.035) 0%, transparent 42%, transparent 100%);
    }

    /* Desktop Area */
    .ntos-desktop {
      flex: 1; min-height: 0;
      display: grid; grid-template-columns: 112px 1fr;
      background:
        radial-gradient(60% 55% at 85% 20%, rgba(14, 165, 233, 0.16), transparent 65%),
        radial-gradient(45% 45% at 20% 85%, rgba(250, 204, 21, 0.08), transparent 65%),
        linear-gradient(160deg, #070d18 0%, #0b1426 55%, #060a12 100%);
      position: relative; overflow: hidden;
    }
    @media (max-width: 720px) {
      .ntos-desktop { grid-template-columns: 1fr; grid-template-rows: auto 1fr; }
    }

    /* Desktop App Icons Sidebar */
    .ntos-icons {
      padding: 12px 8px; display: flex; flex-direction: column; gap: 8px;
      border-right: 1px solid rgba(148, 163, 184, 0.12);
      background: rgba(4, 8, 16, 0.38);
      overflow-y: auto;
    }
    @media (max-width: 720px) {
      .ntos-icons { flex-direction: row; border-right: none; border-bottom: 1px solid rgba(148,163,184,0.12); overflow-x: auto; padding: 6px; }
    }
    .ntos-icon {
      display: flex; flex-direction: column; align-items: center; gap: 5px;
      padding: 9px 6px; border-radius: 10px;
      background: transparent; border: 1px solid transparent;
      color: #cbd5e1; cursor: pointer; text-align: center;
      font-size: 10.5px; font-weight: 600; line-height: 1.25;
      transition: all 0.14s; flex-shrink: 0;
    }
    .ntos-icon:hover { background: rgba(56, 189, 248, 0.12); border-color: rgba(56, 189, 248, 0.25); color: #fff; }
    .ntos-icon.active { background: rgba(14, 165, 233, 0.22); border-color: rgba(56, 189, 248, 0.55); color: #fff; }
    .ntos-glyph {
      width: 34px; height: 34px; border-radius: 9px;
      display: grid; place-items: center; font-size: 16px;
      background: rgba(15, 23, 42, 0.9); border: 1px solid rgba(148, 163, 184, 0.24);
    }

    /* Active Window Workspace */
    .ntos-stage {
      padding: 14px; display: flex; flex-direction: column; min-height: 0; overflow: hidden;
    }
    .ntos-win {
      flex: 1; min-height: 0; display: flex; flex-direction: column;
      background: rgba(10, 15, 26, 0.92);
      border: 1px solid rgba(148, 163, 184, 0.24);
      border-radius: 12px; overflow: hidden;
      box-shadow: 0 22px 54px rgba(0, 0, 0, 0.55);
    }
    .ntos-win-bar {
      display: flex; align-items: center; justify-content: space-between; gap: 10px;
      padding: 8px 14px; background: rgba(15, 23, 42, 0.96);
      border-bottom: 1px solid rgba(148, 163, 184, 0.16);
      font-family: "JetBrains Mono", monospace; font-size: 11.5px; color: #e2e8f0;
    }
    .ntos-dots { display: flex; gap: 6px; }
    .ntos-dots i { width: 9px; height: 9px; border-radius: 50%; display: block; }
    .ntos-win-body {
      flex: 1; min-height: 0; overflow-y: auto; padding: 16px 18px;
      display: flex; flex-direction: column; gap: 14px;
    }

    /* Shared In-OS Components */
    .os-h { font-family: "Chakra Petch", sans-serif; font-size: 18px; font-weight: 700; color: #f8fafc; }
    .os-sub { font-size: 12.5px; color: #94a3b8; line-height: 1.5; }
    .os-card {
      background: rgba(15, 23, 42, 0.72); border: 1px solid rgba(148, 163, 184, 0.18);
      border-radius: 10px; padding: 13px 15px;
    }
    .os-grid2 { display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 12px; }
    .os-field { display: flex; flex-direction: column; gap: 5px; }
    .os-field label { font-family: "JetBrains Mono", monospace; font-size: 10.5px; color: #94a3b8; letter-spacing: 0.04em; }
    .os-input, .os-select {
      background: #060b14; border: 1px solid rgba(148, 163, 184, 0.28); border-radius: 7px;
      padding: 8px 11px; color: #f8fafc; font-family: "JetBrains Mono", monospace; font-size: 13px;
      outline: none;
    }
    .os-input:focus, .os-select:focus { border-color: #38bdf8; box-shadow: 0 0 0 2px rgba(56, 189, 248, 0.2); }
    .os-btn {
      padding: 8px 15px; border-radius: 8px; border: 1px solid rgba(148, 163, 184, 0.28);
      background: rgba(30, 41, 59, 0.85); color: #f1f5f9; cursor: pointer;
      font-family: "Plus Jakarta Sans", sans-serif; font-size: 12.5px; font-weight: 600;
      transition: all 0.14s;
    }
    .os-btn:hover { border-color: #38bdf8; background: rgba(14, 165, 233, 0.2); }
    .os-btn.primary { background: #0284c7; border-color: #38bdf8; color: #fff; }
    .os-btn.primary:hover { background: #0ea5e9; }
    .os-btn.ok { background: #15803d; border-color: #45d483; color: #fff; }
    .os-btn.danger { background: #7f1d1d; border-color: #ef4444; color: #fecaca; }

    /* Terminal Styling */
    .os-term {
      background: #04070d; border: 1px solid rgba(56, 189, 248, 0.25); border-radius: 8px;
      padding: 12px 14px; font-family: "JetBrains Mono", monospace; font-size: 12px;
      line-height: 1.55; color: #cbd5e1; white-space: pre-wrap;
      min-height: 175px; max-height: 250px; overflow-y: auto;
    }
    .os-cli-row { display: flex; gap: 8px; align-items: center; }
    .os-cli-row input { flex: 1; }
    .os-tokens { display: flex; flex-wrap: wrap; gap: 6px; }
    .os-tok {
      font-family: "JetBrains Mono", monospace; font-size: 11px;
      padding: 5px 9px; border-radius: 6px; cursor: pointer;
      background: rgba(56, 189, 248, 0.1); border: 1px solid rgba(56, 189, 248, 0.3); color: #7dd3fc;
    }
    .os-tok:hover { background: rgba(56, 189, 248, 0.24); color: #fff; }

    /* Browser URL bar */
    .os-urlbar {
      display: flex; gap: 8px; align-items: center; padding: 7px 10px;
      background: #060b14; border: 1px solid rgba(148, 163, 184, 0.2); border-radius: 8px;
      font-family: "JetBrains Mono", monospace; font-size: 12px; color: #38bdf8;
    }

    /* Spectrum Bars */
    .os-spec { display: grid; grid-template-columns: repeat(11, 1fr); gap: 5px; align-items: end; height: 115px; padding: 10px; background: #050912; border-radius: 8px; border: 1px solid rgba(148,163,184,0.16); }
    .os-spec-col { display: flex; flex-direction: column; align-items: center; gap: 4px; height: 100%; justify-content: flex-end; cursor: pointer; }
    .os-spec-bar { width: 100%; border-radius: 4px 4px 0 0; transition: all 0.2s; }
    .os-spec-col span { font-family: "JetBrains Mono", monospace; font-size: 10px; color: #94a3b8; }
    .os-spec-col.sel span { color: #38bdf8; font-weight: 700; }

    /* Diagnostic Feedback Banner */
    .os-alert {
      padding: 10px 13px; border-radius: 8px; font-size: 12.5px; line-height: 1.45; display: none;
    }
    .os-alert.err { display: block; background: rgba(239, 68, 68, 0.14); border-left: 3px solid #ef4444; color: #fecaca; }
    .os-alert.ok { display: block; background: rgba(69, 212, 131, 0.14); border-left: 3px solid #45d483; color: #bbf7d0; }

    /* Firewall Rule Table */
    .os-table { width: 100%; border-collapse: collapse; font-family: "JetBrains Mono", monospace; font-size: 11.5px; }
    .os-table th, .os-table td { padding: 8px 10px; border-bottom: 1px solid rgba(148, 163, 184, 0.14); text-align: left; }
    .os-table th { color: #94a3b8; font-size: 10.5px; }

    /* TV Broadcast Preview */
    .os-tv {
      height: 128px; border-radius: 10px; overflow: hidden; position: relative;
      display: flex; border: 1px solid rgba(148, 163, 184, 0.25);
    }
    .os-tv .bar { flex: 1; }
    .os-tv.live { background: linear-gradient(135deg, #022c22, #082f49); }
    .os-tv.live .bar { display: none; }
    .os-tv-tag {
      position: absolute; inset: 0; display: grid; place-items: center;
      font-family: "Chakra Petch", sans-serif; font-size: 19px; font-weight: 700;
      background: rgba(0, 0, 0, 0.52); color: #fb7185; letter-spacing: 0.06em;
    }
    .os-tv.live .os-tv-tag { background: transparent; color: #45d483; }

    /* Bottom OS Taskbar */
    .ntos-taskbar {
      height: 42px; padding: 0 14px;
      background: rgba(6, 10, 18, 0.96); border-top: 1px solid rgba(148, 163, 184, 0.18);
      display: flex; align-items: center; justify-content: space-between; gap: 12px;
      font-family: "JetBrains Mono", monospace; font-size: 11px;
    }
    .ntos-start { display: flex; align-items: center; gap: 8px; color: #38bdf8; font-weight: 700; }
    .ntos-net-pill {
      display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px; border-radius: 999px;
      background: rgba(239, 68, 68, 0.16); border: 1px solid rgba(239, 68, 68, 0.4); color: #fca5a5;
    }
    .ntos-net-pill.online {
      background: rgba(69, 212, 131, 0.16); border-color: rgba(69, 212, 131, 0.45); color: #86efac;
    }
    .ntos-toast {
      position: absolute; right: 16px; bottom: 54px; z-index: 10;
      padding: 12px 16px; border-radius: 10px;
      background: rgba(6, 18, 28, 0.95); border: 1px solid #45d483; color: #bbf7d0;
      box-shadow: 0 18px 42px rgba(0,0,0,0.65); font-size: 12.5px; font-weight: 600;
      display: none;
    }
    .ntos-toast.show { display: block; animation: ntosZoomIn 0.25s ease; }
  `;
  document.head.appendChild(s);
}

export function isNetTraceOSOpen() { return Boolean(osSession); }

export function closeNetTraceOS() {
  if (!osSession) return;
  const onCancel = osSession.onCancel;
  osSession = null;
  if (osOverlay) osOverlay.classList.remove('open');
  if (document.activeElement?.blur) document.activeElement.blur();
  if (onCancel) onCancel();
}

export function openNetTraceOS(building, opts = {}) {
  injectOSStyles();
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
  let activeApp = 'topo';

  osSession = { building, onCancel };

  // Per-level realistic SMK TKJ state (NO spoiler labels!)
  const st = {
    // Lv1: IPv4 /24
    ip: '169.254.42.19', mask: '255.255.0.0', gw: '', pingedOk: false,
    // Lv2: Wi-Fi & DHCP
    ch: 6, dhcpOn: false, poolStart: '192.168.5.10', poolEnd: '192.168.5.100',
    // Lv3 (Klinik): DNS vs Ping
    dns: '0.0.0.0', pingIpDone: false, pingHostTried: false,
    // Lv4 (Midtown): Switch STP
    stpOn: false, checkedSwitch: false,
    // Lv5 (Bursa): Firewall 443 & VLAN
    rule443: 'DROP', vlan: '99',
    // Lv6 (Bronx): Routing Failover
    routeBackup: false,
    // Terminal log buffer
    termLog: '',
  };

  // Case Metadata & 3-Stage Progressive Pedagogical Hints
  const CASES = {
    cable_t568b: {
      title: 'Lv 1 · Sekolah Manhattan — IPv4 & Subnetting /24',
      topo: `=== DOKUMEN TOPOLOGI LAB KOMPUTER SEKOLAH ===
Jaringan LAN   : 192.168.10.0 /24
Router Gateway : 192.168.10.1
IP Terpakai    : 192.168.10.2 s/d 192.168.10.20 (PC Lab 01–19 & Printer)
IP Tersedia    : 192.168.10.21 s/d 192.168.10.254

KELUHAN GURU:
"Kabel LAN PC-20 baru saja dicrimping ulang, tapi komputer masih tidak bisa akses server sekolah. Tolong cek IP-nya di Terminal lalu atur ulang IPv4 dan uji ping ke Gateway!"`,
      termInit: `NetTrace OS [PC-LAB-20]\nKetik 'ipconfig' untuk mengecek konfigurasi IP saat ini, atau 'ping <ip>' untuk uji koneksi.`,
      tokens: ['ipconfig', 'ping', '192.168.10.1'],
      hints: [
        'Petunjuk 1 (Observasi): Buka aplikasi Terminal lalu jalankan "ipconfig". Perhatikan alamat IP yang sekarang terpasang—apakah satu jaringan dengan Router di Topologi.txt?',
        'Petunjuk 2 (Teori TKJ): Prefix /24 artinya Subnet Mask = 255.255.255.0 dan 3 angka pertama IP wajib sama (192.168.10.x). Hindari IP .1 (Router) dan .2–.20 (sudah dipakai PC lain).',
        'Petunjuk 3 (Langkah): Di Network Settings, isi IP = 192.168.10.25, Subnet = 255.255.255.0, Gateway = 192.168.10.1 → Simpan, lalu jalankan "ping 192.168.10.1" di Terminal.',
      ],
    },
    dhcp_gateway: {
      title: 'Lv 2 · Kafe SoHo — Channel Wi-Fi & DHCP Server',
      topo: `=== DOKUMEN JARINGAN KAFE SOHO ===
IP Router Kafe : 192.168.1.1 /24
Target Klien   : 18 HP/Laptop pelanggan (otomatis via DHCP)
Catatan Wi-Fi  : Sekitar kafe banyak Wi-Fi tetangga di frekuensi tengah (Channel 4–8).

KELUHAN KASIR:
"Access Point sudah di-reset, tapi pelanggan tetap gagal dapat IP otomatis dan Wi-Fi sangat lemot. Cek halaman Admin Router di Browser (192.168.1.1)!"`,
      termInit: `NetTrace OS [SOHO-TECH]\nBuka aplikasi Browser Admin untuk mengakses Router 192.168.1.1, atau ketik 'ping 192.168.1.1'.`,
      tokens: ['ping', '192.168.1.1', 'ipconfig'],
      hints: [
        'Petunjuk 1 (Observasi): Buka Browser Admin (192.168.1.1). Cek 3 hal: grafik kepadatan Channel Wi-Fi, status saklar DHCP, dan alamat IP pada DHCP Pool!',
        'Petunjuk 2 (Teori TKJ): Pada Wi-Fi 2.4 GHz, kanal non-overlapping adalah 1, 6, dan 11. Selain itu, DHCP Pool WAJIB satu subnet dengan IP Router (192.168.1.x), bukan 192.168.5.x!',
        'Petunjuk 3 (Langkah): Pilih Channel 1 atau 11, aktifkan DHCP Server, ubah Pool menjadi 192.168.1.10 s/d 192.168.1.100, lalu klik Simpan & Uji.',
      ],
    },
    wan_dns: {
      title: 'Lv 3 · Klinik Brooklyn — Diagnosa Koneksi IP vs DNS',
      topo: `=== DOKUMEN SERVER KLINIK BROOKLYN ===
Link Fiber SFP+ : -4.2 dBm (NORMAL / FISIK OK)
IP Server Lokal : 10.40.12.50 /24
Gateway Klinik  : 10.40.12.1
Domain Aplikasi : klinik-nyc.local

KELUHAN DOKTER:
"Modul fiber sudah terpasang, tapi Browser gagal membuka alamat klinik-nyc.local. Coba diagnosa lewat Terminal: apakah internetnya mati total, atau hanya DNS-nya yang bermasalah?"`,
      termInit: `NetTrace OS [KLINIK-PC-01]\nDiagnosa: coba jalankan 'ping 8.8.8.8' lalu bandingkan dengan 'ping klinik-nyc.local' atau 'nslookup klinik-nyc.local'!`,
      tokens: ['ping', '8.8.8.8', 'klinik-nyc.local', 'nslookup'],
      hints: [
        'Petunjuk 1 (Observasi): Di Terminal, bandingkan hasil "ping 8.8.8.8" dengan "ping klinik-nyc.local". Jika ping IP berhasil tapi domain gagal, lapisan apa yang bermasalah?',
        'Petunjuk 2 (Teori TKJ): DNS (Domain Name System) menerjemahkan nama domain (klinik-nyc.local) menjadi alamat IP. Jika DNS kosong (0.0.0.0), ping IP tetap jalan tapi browser tidak bisa buka domain.',
        'Petunjuk 3 (Langkah): Buka Network Settings, isi DNS Server dengan 8.8.8.8 atau 1.1.1.1 → Simpan, lalu buka Browser dan klik Muat Ulang klinik-nyc.local!',
      ],
    },
    ip_conflict: {
      title: 'Lv 4 · Kantor Midtown — Diagnosa Switch Loop & STP',
      topo: `=== DOKUMEN CORE SWITCH KANTOR MIDTOWN ===
Perangkat      : Midtown-SW01 (Managed Switch 24-Port)
IP Manajemen   : 10.20.0.2 (SSH Aktif)
Gejala         : Beban trafik 96%, lampu port berkedip cepat (Broadcast Storm).

KELUHAN ADMIN:
"Kabel loop fisik sudah dicabut, tapi proteksi anti-loop (Spanning Tree) di Switch belum aktif sehingga rawan badai paket terulang. Masuk Terminal Switch untuk mengecek & mengaktifkan STP!"`,
      termInit: `SSH admin@10.20.0.2 — Midtown-SW01#\nJalankan 'show spanning-tree' atau 'show interfaces' untuk mendiagnosa status Switch.`,
      tokens: ['show', 'spanning-tree', 'interfaces', 'mode', 'rapid-pvst'],
      hints: [
        'Petunjuk 1 (Observasi): Jalankan "show spanning-tree" di Terminal untuk melihat mengapa Broadcast Storm bisa terjadi di Switch Midtown.',
        'Petunjuk 2 (Teori TKJ): STP (Spanning Tree Protocol) otomatis memblokir jalur redundan agar paket tidak berputar terus-menerus (loop). Mode cepat standar Cisco adalah rapid-pvst.',
        'Petunjuk 3 (Langkah): Rangkai atau ketik perintah "spanning-tree mode rapid-pvst" di Terminal Switch, lalu tekan Enter dan klik Verifikasi!',
      ],
    },
    firewall_vlan: {
      title: 'Lv 5 · Bursa Jersey City — Firewall Port 443 & VLAN',
      topo: `=== DOKUMEN KEAMANAN & VLAN BURSA JERSEY CITY ===
Tabel VLAN:
  • VLAN 10 : Admin & Kantor
  • VLAN 20 : Terminal Trading Bursa (WAJIB untuk PC ini!)
  • VLAN 99 : Wi-Fi Tamu (Terisolasi)

Layanan Web Bursa : https://bursa.nyc (TCP Port 443)
Firewall Admin    : https://firewall.bursa.local

KELUHAN TRADER:
"Fiber sudah disambung, tapi PC Trading tidak bisa login HTTPS dan masuk ke jaringan tamu. Cek Log Firewall di Browser & perbaiki VLAN di Network Settings!"`,
      termInit: `NetTrace OS [TRADING-04]\nCek Browser Firewall untuk melihat log paket yang diblokir, lalu sesuaikan VLAN di Network Settings.`,
      tokens: ['ping', 'bursa.nyc', 'ipconfig'],
      hints: [
        'Petunjuk 1 (Observasi): Buka Browser Firewall (firewall.bursa.local) dan baca Firewall Log di bawah tabel. Port & Rule nomor berapa yang memblokir koneksi HTTPS?',
        'Petunjuk 2 (Teori TKJ): HTTPS berjalan di TCP Port 443. Selain membuka rule 443 (ALLOW), PC Trading juga harus berada di VLAN yang sesuai tabel Topologi.txt (bukan VLAN 99 Tamu).',
        'Petunjuk 3 (Langkah): Di Browser Firewall ubah Rule #2 (TCP 443) dari DROP → ALLOW, lalu di Network Settings ganti VLAN ID menjadi 20, kemudian klik Verifikasi!',
      ],
    },
    bgp_fiber: {
      title: 'Lv 6 · Studio TV The Bronx — Routing & Failover ISP',
      topo: `=== DOKUMEN ROUTER CORE STUDIO TV THE BRONX ===
Perangkat      : Bronx-Core-RTR
ISP Utama      : 203.0.113.1 (Status Fisik: FIBER CUT / DOWN)
ISP Cadangan   : 203.0.113.2 (100 Gbps — Status: STANDBY / Admin-Down)

KELUHAN PRODUSER:
"Line Card baru sudah terpasang, tapi siaran 4K masih NO SIGNAL karena jalur ISP Utama putus di jalan! Cek tabel routing di Terminal Router lalu aktifkan failover ke ISP Cadangan!"`,
      termInit: `SSH admin@bronx-core-rtr#\nJalankan 'show route' untuk melihat status jalur ISP Utama dan ISP Cadangan.`,
      tokens: ['show', 'route', 'neighbor', '203.0.113.2', 'activate'],
      hints: [
        'Petunjuk 1 (Observasi): Jalankan "show route" di Terminal untuk memastikan IP gateway ISP mana yang sedang DOWN dan mana yang STANDBY.',
        'Petunjuk 2 (Teori TKJ): Saat jalur ISP utama putus (cut), teknisi harus mengalihkan routing/neighbor failover ke IP ISP cadangan (203.0.113.2) agar trafik siaran keluar lewat link backup.',
        'Petunjuk 3 (Langkah): Rangkai atau ketik perintah "neighbor 203.0.113.2 activate" (atau "ip route 0.0.0.0 203.0.113.2") di Terminal, lalu klik Verifikasi ON AIR!',
      ],
    },
  };

  const C = CASES[issue] || CASES.cable_t568b;
  st.termLog = C.termInit;

  const APPS = [
    { id: 'topo', icon: '📄', label: 'Topologi.txt' },
    { id: 'net', icon: '🌐', label: 'Network Settings' },
    { id: 'browser', icon: '🧭', label: 'Browser Admin' },
    { id: 'term', icon: '💻', label: 'Terminal CLI' },
    { id: 'mentor', icon: '💡', label: 'Catatan Mentor' },
  ];

  function completeOS(msg) {
    if (solved) return;
    solved = true;
    sfx('success');
    const pill = osOverlay.querySelector('#ntos-net-pill');
    if (pill) { pill.classList.add('online'); pill.textContent = '● Connected · ONLINE'; }
    const toast = osOverlay.querySelector('#ntos-toast');
    if (toast) { toast.textContent = `✓ ${msg}`; toast.classList.add('show'); }
    setTimeout(() => {
      osSession = null;
      osOverlay.classList.remove('open');
      if (document.activeElement?.blur) document.activeElement.blur();
      if (onPass) onPass(building, wrongs);
    }, 1550);
  }

  function setAlert(el, type, msg) {
    if (!el) return;
    el.className = `os-alert ${type}`;
    el.textContent = msg;
    if (type === 'err') { wrongs++; sfx('error'); }
  }

  function runCliCommand(raw) {
    const cmd = raw.trim();
    if (!cmd) return;
    const lc = cmd.toLowerCase();
    st.termLog += `\n$ ${cmd}`;

    if (lc === 'ipconfig') {
      if (issue === 'cable_t568b') {
        st.termLog += `\nEthernet adapter Lab-LAN:\n  IPv4 Address . . . : ${st.ip}\n  Subnet Mask  . . . : ${st.mask}\n  Default Gateway  . : ${st.gw || '(kosong)'}`;
      } else if (issue === 'wan_dns') {
        st.termLog += `\nEthernet adapter Klinik-Fiber:\n  IPv4 Address . . . : 10.40.12.50\n  Default Gateway  . : 10.40.12.1\n  DNS Server . . . . : ${st.dns}`;
      } else if (issue === 'firewall_vlan') {
        st.termLog += `\nEthernet adapter Trading-04:\n  VLAN ID  . . . . . : VLAN ${st.vlan}\n  IPv4 Address . . . : 10.50.${st.vlan}.14`;
      } else {
        st.termLog += `\nEthernet adapter Active — Link UP 1000 Mbps.`;
      }
    } else if (lc.startsWith('ping ')) {
      const target = lc.slice(5).trim();
      if (issue === 'cable_t568b') {
        const ipParts = st.ip.trim().split('.');
        const hostNum = Number(ipParts[3]);
        const validSub = ipParts.length === 4 && ipParts[0] === '192' && ipParts[1] === '168' && ipParts[2] === '10' && hostNum >= 21 && hostNum <= 254;
        if (target === '192.168.10.1' && validSub && st.mask.trim() === '255.255.255.0' && st.gw.trim() === '192.168.10.1') {
          st.pingedOk = true;
          st.termLog += `\nReply from 192.168.10.1: bytes=32 time=2ms TTL=64 ✓\nReply from 192.168.10.1: bytes=32 time=1ms TTL=64 ✓\nPackets: Sent = 2, Received = 2 (0% loss)`;
          completeOS('IPv4 /24 & Ping Gateway Sukses — Sekolah Manhattan ONLINE!');
        } else {
          st.termLog += `\nPING ${target}: Request timed out / General failure.\n(Cek kembali IP, Subnet Mask, dan Gateway di Network Settings!)`;
          sfx('error');
        }
      } else if (issue === 'wan_dns') {
        if (target === '8.8.8.8' || target === '1.1.1.1') {
          st.pingIpDone = true;
          st.termLog += `\nReply from ${target}: bytes=32 time=11ms TTL=56 ✓\n[Diagnosa: Koneksi ke IP internet BERHASIL! Kabel & Gateway normal.]`;
        } else if (target === 'klinik-nyc.local') {
          st.pingHostTried = true;
          if (st.dns === '8.8.8.8' || st.dns === '1.1.1.1') {
            st.termLog += `\nPinging klinik-nyc.local [10.40.12.50]...\nReply from 10.40.12.50: time=4ms TTL=64 ✓`;
          } else {
            st.termLog += `\nPing request could not find host klinik-nyc.local.\n[Diagnosa: Nama domain gagal diterjemahkan — cek DNS Server!]`;
          }
        } else {
          st.termLog += `\nReply from ${target}: time=8ms TTL=64`;
        }
      } else {
        st.termLog += `\nReply from ${target}: time=5ms TTL=64`;
      }
    } else if (lc.startsWith('nslookup')) {
      if (st.dns === '8.8.8.8' || st.dns === '1.1.1.1') {
        st.termLog += `\nServer: ${st.dns}\nName: klinik-nyc.local\nAddress: 10.40.12.50 (RESOLVED ✓)`;
      } else {
        st.termLog += `\n*** Can't find server address (${st.dns}): DNS request timed out!`;
      }
    } else if (lc.includes('show spanning-tree') || lc.includes('show interfaces')) {
      st.checkedSwitch = true;
      st.termLog += st.stpOn
        ? `\nSpanning-Tree Mode: RAPID-PVST ✓\nPort Gi0/8: BLK (Loop Dicegah) — Trafik Normal 4%`
        : `\n% Spanning-Tree is DISABLED!\nPort Gi0/8: Broadcast Storm 96% utilization (LOOP TERDETEKSI!)`;
    } else if (lc.includes('spanning-tree') && lc.includes('rapid-pvst') && issue === 'ip_conflict') {
      st.stpOn = true;
      st.termLog += `\nMidtown-SW01(config)# spanning-tree mode rapid-pvst\n%STP-5-ENABLED: Rapid-PVST aktif. Port Gi0/8 → BLK. Trafik turun ke 4% ✓`;
      completeOS('STP Rapid-PVST Aktif & Broadcast Storm Terhenti — Kantor Midtown ONLINE!');
    } else if (lc.includes('show route') || lc.includes('show ip bgp')) {
      st.termLog += st.routeBackup
        ? `\n0.0.0.0/0 via 203.0.113.2 (Backup ISP 100G) — ESTABLISHED / ACTIVE ✓`
        : `\n203.0.113.1 (Primary ISP) : DOWN (Fiber Cut)\n203.0.113.2 (Backup ISP)  : STANDBY (Admin-Down)\nDefault Route saat ini masih mengarah ke 203.0.113.1 (Mati).`;
    } else if ((lc.includes('203.0.113.2') && (lc.includes('activate') || lc.includes('route'))) && issue === 'bgp_fiber') {
      st.routeBackup = true;
      st.termLog += `\n%ROUTING-5-FAILOVER: Neighbor/Route 203.0.113.2 ACTIVE (100 Gbps) ✓\nSiaran TV Studio The Bronx kembali ON AIR 4K!`;
      completeOS('Failover ISP Cadangan 203.0.113.2 Aktif — Studio TV The Bronx ON AIR!');
    } else {
      st.termLog += `\nPerintah tidak dikenali. Gunakan token perintah di bawah atau cek Catatan Mentor.`;
    }
    sfx('click');
    renderWindow();
  }

  function renderWindow() {
    const winTitle = osOverlay.querySelector('#ntos-win-title');
    const body = osOverlay.querySelector('#ntos-win-body');
    osOverlay.querySelectorAll('.ntos-icon').forEach((ic) => ic.classList.toggle('active', ic.dataset.app === activeApp));

    if (activeApp === 'topo') {
      winTitle.textContent = `Topologi.txt — ${building.name}`;
      body.innerHTML = `
        <div class="os-h">${C.title}</div>
        <div class="os-card" style="font-family:'JetBrains Mono',monospace;font-size:12.5px;line-height:1.65;white-space:pre-wrap;color:#e2e8f0">${C.topo}</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button type="button" class="os-btn primary" data-go="term">Buka Terminal CLI →</button>
          <button type="button" class="os-btn" data-go="net">Buka Network Settings</button>
          <button type="button" class="os-btn" data-go="browser">Buka Browser Admin</button>
        </div>
      `;
      body.querySelectorAll('[data-go]').forEach((b) => b.addEventListener('click', () => { sfx('click'); activeApp = b.dataset.go; renderWindow(); }));

    } else if (activeApp === 'net') {
      winTitle.textContent = 'Network & Internet Settings';
      if (issue === 'cable_t568b') {
        body.innerHTML = `
          <div class="os-h">Ethernet Adapter — IPv4 Properties</div>
          <div class="os-sub">Atur IP statis berdasarkan data di <b>Topologi.txt</b> (hindari IP Router & IP yang sudah terpakai).</div>
          <div class="os-grid2">
            <div class="os-field"><label>IPv4 ADDRESS</label><input class="os-input" id="f-ip" value="${st.ip}" placeholder="Contoh: 192.168.10.x"></div>
            <div class="os-field"><label>SUBNET MASK</label><input class="os-input" id="f-mask" value="${st.mask}" placeholder="255.255.255.0"></div>
            <div class="os-field"><label>DEFAULT GATEWAY</label><input class="os-input" id="f-gw" value="${st.gw}" placeholder="IP Router"></div>
          </div>
          <div class="os-alert" id="os-alert"></div>
          <div style="display:flex;gap:8px">
            <button type="button" class="os-btn primary" id="btn-save-ip">Simpan Konfigurasi IPv4</button>
            <button type="button" class="os-btn" data-go="term">Uji Ping di Terminal →</button>
          </div>
        `;
        body.querySelector('[data-go]').addEventListener('click', () => { sfx('click'); activeApp = 'term'; renderWindow(); });
        body.querySelector('#btn-save-ip').addEventListener('click', () => {
          st.ip = body.querySelector('#f-ip').value.trim();
          st.mask = body.querySelector('#f-mask').value.trim();
          st.gw = body.querySelector('#f-gw').value.trim();
          const al = body.querySelector('#os-alert');
          const p = st.ip.split('.');
          const host = Number(p[3]);
          if (p.length !== 4 || p[0] !== '192' || p[1] !== '168' || p[2] !== '10' || isNaN(host)) {
            return setAlert(al, 'err', `Subnet Mismatch! IP ${st.ip} tidak berada di jaringan 192.168.10.0/24 (cek Topologi.txt).`);
          }
          if (host === 1) return setAlert(al, 'err', 'IP Conflict! 192.168.10.1 sudah dipakai oleh Router Gateway.');
          if (host >= 2 && host <= 20) return setAlert(al, 'err', `IP Conflict! ${st.ip} sudah terpakai oleh PC Lab 01–19 (pilih .21 s/d .254).`);
          if (host < 1 || host > 254) return setAlert(al, 'err', 'Host ID IPv4 harus berada di antara 21 dan 254.');
          if (st.mask !== '255.255.255.0') return setAlert(al, 'err', `Subnet Mask ${st.mask} tidak cocok untuk prefix /24!`);
          if (st.gw !== '192.168.10.1') return setAlert(al, 'err', 'Default Gateway harus mengarah ke IP Router Sekolah (cek Topologi.txt).');
          sfx('click');
          setAlert(al, 'ok', 'IPv4 tersimpan ✓ — Sekarang buka Terminal CLI dan jalankan "ping 192.168.10.1" untuk memverifikasi koneksi!');
        });

      } else if (issue === 'wan_dns') {
        body.innerHTML = `
          <div class="os-h">Adapter Fiber Klinik — Pengaturan DNS</div>
          <div class="os-sub">IPv4 (10.40.12.50) & Gateway (10.40.12.1) sudah terhubung normal. Atur Preferred DNS Server:</div>
          <div class="os-grid2">
            <div class="os-field"><label>PREFERRED DNS SERVER</label><input class="os-input" id="f-dns" value="${st.dns}" placeholder="8.8.8.8 atau 1.1.1.1"></div>
          </div>
          <div class="os-alert" id="os-alert"></div>
          <div style="display:flex;gap:8px">
            <button type="button" class="os-btn primary" id="btn-save-dns">Simpan DNS</button>
            <button type="button" class="os-btn" data-go="browser">Cek Web Klinik di Browser →</button>
          </div>
        `;
        body.querySelector('[data-go]').addEventListener('click', () => { sfx('click'); activeApp = 'browser'; renderWindow(); });
        body.querySelector('#btn-save-dns').addEventListener('click', () => {
          st.dns = body.querySelector('#f-dns').value.trim();
          const al = body.querySelector('#os-alert');
          if (st.dns !== '8.8.8.8' && st.dns !== '1.1.1.1' && st.dns !== '9.9.9.9') {
            return setAlert(al, 'err', `DNS ${st.dns} tidak merespons! Gunakan DNS publik valid seperti 8.8.8.8 atau 1.1.1.1.`);
          }
          sfx('click');
          setAlert(al, 'ok', `DNS ${st.dns} tersimpan ✓ — Buka Browser Admin lalu Muat Ulang klinik-nyc.local untuk verifikasi!`);
        });

      } else if (issue === 'firewall_vlan') {
        body.innerHTML = `
          <div class="os-h">Switch Port Interface — Pengaturan VLAN</div>
          <div class="os-sub">Sesuaikan VLAN ID komputer Trading berdasarkan tabel di <b>Topologi.txt</b>.</div>
          <div class="os-grid2">
            <div class="os-field">
              <label>PORT INTERFACE VLAN ID</label>
              <select class="os-select" id="f-vlan">
                <option value="10" ${st.vlan === '10' ? 'selected' : ''}>VLAN 10 — Admin & Kantor</option>
                <option value="20" ${st.vlan === '20' ? 'selected' : ''}>VLAN 20 — Terminal Trading Bursa</option>
                <option value="99" ${st.vlan === '99' ? 'selected' : ''}>VLAN 99 — Wi-Fi Tamu (Terisolasi)</option>
              </select>
            </div>
          </div>
          <div class="os-alert" id="os-alert"></div>
          <div style="display:flex;gap:8px">
            <button type="button" class="os-btn primary" id="btn-save-vlan">Terapkan VLAN & Verifikasi</button>
            <button type="button" class="os-btn" data-go="browser">Cek Firewall Admin →</button>
          </div>
        `;
        body.querySelector('[data-go]').addEventListener('click', () => { sfx('click'); activeApp = 'browser'; renderWindow(); });
        body.querySelector('#btn-save-vlan').addEventListener('click', () => {
          st.vlan = body.querySelector('#f-vlan').value;
          const al = body.querySelector('#os-alert');
          if (st.vlan !== '20') return setAlert(al, 'err', `VLAN ${st.vlan} bukan jaringan Trading Bursa! Cek tabel VLAN di Topologi.txt.`);
          if (st.rule443 !== 'ALLOW') {
            sfx('click');
            return setAlert(al, 'ok', 'VLAN 20 tersimpan ✓ — Sekarang buka Browser Admin untuk memperbaiki Rule Firewall Port 443!');
          }
          completeOS('Firewall Port 443 ALLOW & VLAN 20 Aktif — Bursa Jersey City ONLINE!');
        });

      } else {
        body.innerHTML = `
          <div class="os-h">Status Adapter Jaringan</div>
          <div class="os-card">Interface Ethernet aktif 1000 Mbps. Untuk kasus gedung ini, lakukan diagnosa melalui <b>Browser Admin</b> atau <b>Terminal CLI</b> (lihat Topologi.txt).</div>
        `;
      }

    } else if (activeApp === 'browser') {
      if (issue === 'dhcp_gateway') {
        winTitle.textContent = 'Browser — Router Admin (192.168.1.1)';
        const noise = [12, 22, 48, 72, 88, 96, 86, 68, 42, 20, 10];
        body.innerHTML = `
          <div class="os-urlbar">🔒 http://192.168.1.1/admin — SoHo Cafe Router</div>
          <div class="os-sub"><b>1. Analisis Spektrum Wi-Fi 2.4 GHz</b> (Klik channel yang bebas interferensi tetangga):</div>
          <div class="os-spec">
            ${noise.map((n, idx) => {
              const ch = idx + 1;
              const col = n > 65 ? '#ef4444' : n > 35 ? '#facc15' : '#45d483';
              return `<div class="os-spec-col ${st.ch === ch ? 'sel' : ''}" data-ch="${ch}">
                <div class="os-spec-bar" style="height:${n}%;background:${st.ch === ch ? '#38bdf8' : col}"></div>
                <span>Ch ${ch}</span>
              </div>`;
            }).join('')}
          </div>
          <div class="os-sub"><b>2. Pengaturan DHCP Server</b> (Router IP: <code>192.168.1.1 /24</code>):</div>
          <div class="os-grid2">
            <div class="os-field">
              <label>STATUS DHCP SERVER</label>
              <select class="os-select" id="f-dhcp">
                <option value="off" ${!st.dhcpOn ? 'selected' : ''}>DISABLED (OFF)</option>
                <option value="on" ${st.dhcpOn ? 'selected' : ''}>ENABLED (ON)</option>
              </select>
            </div>
            <div class="os-field"><label>DHCP POOL START</label><input class="os-input" id="f-p1" value="${st.poolStart}"></div>
            <div class="os-field"><label>DHCP POOL END</label><input class="os-input" id="f-p2" value="${st.poolEnd}"></div>
          </div>
          <div class="os-alert" id="os-alert"></div>
          <div><button type="button" class="os-btn primary" id="btn-save-cafe">Simpan & Terapkan Router</button></div>
        `;
        body.querySelectorAll('[data-ch]').forEach((el) => el.addEventListener('click', () => {
          sfx('click'); st.ch = Number(el.dataset.ch); renderWindow();
        }));
        body.querySelector('#btn-save-cafe').addEventListener('click', () => {
          st.dhcpOn = body.querySelector('#f-dhcp').value === 'on';
          st.poolStart = body.querySelector('#f-p1').value.trim();
          st.poolEnd = body.querySelector('#f-p2').value.trim();
          const al = body.querySelector('#os-alert');
          if (st.ch !== 1 && st.ch !== 11) {
            return setAlert(al, 'err', `Channel ${st.ch} masih terkena interferensi tetangga! Gunakan kanal non-overlapping bersih (1 atau 11).`);
          }
          if (!st.dhcpOn) return setAlert(al, 'err', 'DHCP Server masih OFF! Pelanggan tidak akan menerima IP otomatis.');
          if (!st.poolStart.startsWith('192.168.1.') || !st.poolEnd.startsWith('192.168.1.')) {
            return setAlert(al, 'err', `DHCP Pool (${st.poolStart}–${st.poolEnd}) beda subnet dengan Router 192.168.1.1! Ubah ke 192.168.1.x.`);
          }
          completeOS(`Wi-Fi Ch ${st.ch} Bersih & DHCP Pool 192.168.1.x Aktif — Kafe SoHo ONLINE!`);
        });

      } else if (issue === 'wan_dns') {
        winTitle.textContent = 'Browser — Sistem Rekam Medis Klinik';
        const ok = st.dns === '8.8.8.8' || st.dns === '1.1.1.1' || st.dns === '9.9.9.9';
        body.innerHTML = `
          <div class="os-urlbar">🔒 https://klinik-nyc.local/rekam-medis</div>
          <div class="os-card" style="text-align:center;padding:28px 18px">
            ${ok
              ? `<div style="font-size:22px;font-weight:700;color:#45d483;margin-bottom:8px">✓ SISTEM REKAM MEDIS ONLINE</div>
                 <div class="os-sub">Domain <code>klinik-nyc.local</code> berhasil di-resolve lewat DNS <b>${st.dns}</b>!</div>
                 <div style="margin-top:14px"><button type="button" class="os-btn ok" id="btn-ok-dns">Konfirmasi & Selesaikan Misi</button></div>`
              : `<div style="font-size:19px;font-weight:700;color:#fb7185;margin-bottom:8px">Situs Tidak Dapat Dijangkau</div>
                 <div class="os-sub"><code>DNS_PROBE_FINISHED_BAD_CONFIG</code> — Alamat IP server <b>klinik-nyc.local</b> tidak ditemukan.</div>
                 <div style="margin-top:14px;display:flex;gap:8px;justify-content:center">
                   <button type="button" class="os-btn" data-go="term">Diagnosa di Terminal</button>
                   <button type="button" class="os-btn primary" data-go="net">Atur DNS di Network Settings</button>
                 </div>`
            }
          </div>
        `;
        body.querySelectorAll('[data-go]').forEach((b) => b.addEventListener('click', () => { sfx('click'); activeApp = b.dataset.go; renderWindow(); }));
        const okBtn = body.querySelector('#btn-ok-dns');
        if (okBtn) okBtn.addEventListener('click', () => completeOS(`DNS ${st.dns} Valid & Rekam Medis Terbuka — Klinik Brooklyn ONLINE!`));

      } else if (issue === 'firewall_vlan') {
        winTitle.textContent = 'Browser — Firewall Admin (firewall.bursa.local)';
        body.innerHTML = `
          <div class="os-urlbar">🔒 https://firewall.bursa.local/rules</div>
          <table class="os-table">
            <thead><tr><th>#</th><th>PROTOKOL / PORT</th><th>SUMBER</th><th>AKSI</th></tr></thead>
            <tbody>
              <tr><td>1</td><td>TCP 22 (SSH Admin)</td><td>VLAN 10</td><td style="color:#45d483">ALLOW</td></tr>
              <tr>
                <td>2</td><td><b>TCP 443 (HTTPS Bursa)</b></td><td>VLAN 20</td>
                <td><button type="button" class="os-btn ${st.rule443 === 'ALLOW' ? 'ok' : 'danger'}" id="btn-r443">${st.rule443}</button></td>
              </tr>
              <tr><td>3</td><td>ANY (ICMP / Ping)</td><td>VLAN 99</td><td style="color:#fb7185">DROP</td></tr>
            </tbody>
          </table>
          <div class="os-card" style="font-family:'JetBrains Mono',monospace;font-size:11.5px;color:${st.rule443 === 'ALLOW' ? '#86efac' : '#fca5a5'}">
            [FIREWALL LOG] ${st.rule443 === 'ALLOW' ? 'TCP 443 HTTPS → PERMITTED ✓' : '14:22:08 BLOCKED: SRC=Trading-04 DST=bursa.nyc:443 MATCHED RULE #2 (DROP)'}
          </div>
          <div class="os-alert" id="os-alert"></div>
          <div style="display:flex;gap:8px">
            <button type="button" class="os-btn primary" id="btn-verify-fw">Verifikasi Akses Bursa</button>
            <button type="button" class="os-btn" data-go="net">Atur VLAN di Network Settings →</button>
          </div>
        `;
        body.querySelector('[data-go]').addEventListener('click', () => { sfx('click'); activeApp = 'net'; renderWindow(); });
        body.querySelector('#btn-r443').addEventListener('click', () => {
          sfx('click'); st.rule443 = st.rule443 === 'DROP' ? 'ALLOW' : 'DROP'; renderWindow();
        });
        body.querySelector('#btn-verify-fw').addEventListener('click', () => {
          const al = body.querySelector('#os-alert');
          if (st.rule443 !== 'ALLOW') return setAlert(al, 'err', 'Rule #2 (TCP 443 HTTPS) masih DROP! Klik tombol DROP untuk mengubahnya ke ALLOW.');
          if (st.vlan !== '20') return setAlert(al, 'err', `Firewall sudah ALLOW, tetapi PC masih di VLAN ${st.vlan}! Buka Network Settings dan pindah ke VLAN 20.`);
          completeOS('Firewall Port 443 ALLOW & VLAN 20 Aktif — Bursa Jersey City ONLINE!');
        });

      } else if (issue === 'bgp_fiber') {
        winTitle.textContent = 'Browser — Broadcast Monitor 4K';
        body.innerHTML = `
          <div class="os-urlbar">📡 http://monitor.bronx-tv.local/live-4k</div>
          <div class="os-tv ${st.routeBackup ? 'live' : ''}">
            <div class="bar" style="background:#e2e8f0"></div><div class="bar" style="background:#facc15"></div>
            <div class="bar" style="background:#38bdf8"></div><div class="bar" style="background:#22c55e"></div>
            <div class="bar" style="background:#e879f9"></div><div class="bar" style="background:#ef4444"></div>
            <div class="bar" style="background:#2563eb"></div>
            <div class="os-tv-tag">${st.routeBackup ? '● ON AIR · 4K 60FPS LIVE' : 'NO SIGNAL · ISP UTAMA PUTUS'}</div>
          </div>
          <div class="os-sub">Buka <b>Terminal CLI</b> untuk mengecek tabel routing (<code>show route</code>) dan mengaktifkan jalur ISP Cadangan.</div>
          <div><button type="button" class="os-btn primary" data-go="term">Buka Terminal Router →</button></div>
        `;
        body.querySelector('[data-go]').addEventListener('click', () => { sfx('click'); activeApp = 'term'; renderWindow(); });

      } else {
        winTitle.textContent = 'Browser — Intranet NYC';
        body.innerHTML = `<div class="os-card">Gunakan <b>Topologi.txt</b>, <b>Network Settings</b>, atau <b>Terminal CLI</b> untuk menyelesaikan masalah jaringan gedung ini.</div>`;
      }

    } else if (activeApp === 'term') {
      winTitle.textContent = `Terminal CLI — ${building.name}`;
      body.innerHTML = `
        <div class="os-term" id="os-term-out"></div>
        <div class="os-cli-row">
          <input class="os-input" id="os-cli-in" placeholder="Ketik perintah (misal: ipconfig / ping / show route) lalu Enter...">
          <button type="button" class="os-btn primary" id="os-cli-run">Jalankan</button>
        </div>
        <div>
          <div style="font-size:10.5px;color:#94a3b8;margin-bottom:6px;font-family:'JetBrains Mono',monospace">TOKEN PERINTAH (Klik untuk merangkai kata di HP/PC):</div>
          <div class="os-tokens">
            ${C.tokens.map((t) => `<button type="button" class="os-tok" data-tok="${t}">${t}</button>`).join('')}
            <button type="button" class="os-tok" style="color:#fca5a5;border-color:rgba(239,68,68,0.35)" id="os-tok-clr">Hapus</button>
          </div>
        </div>
      `;
      const out = body.querySelector('#os-term-out');
      out.textContent = st.termLog;
      out.scrollTop = out.scrollHeight;
      const inp = body.querySelector('#os-cli-in');
      body.querySelector('#os-cli-run').addEventListener('click', () => runCliCommand(inp.value));
      inp.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') runCliCommand(inp.value); });
      body.querySelectorAll('[data-tok]').forEach((b) => b.addEventListener('click', () => {
        sfx('click');
        inp.value = inp.value ? `${inp.value.trim()} ${b.dataset.tok}` : b.dataset.tok;
        inp.focus();
      }));
      body.querySelector('#os-tok-clr').addEventListener('click', () => { inp.value = ''; inp.focus(); });

    } else if (activeApp === 'mentor') {
      winTitle.textContent = 'Catatan Mentor TKJ — Panduan Bertahap';
      body.innerHTML = `
        <div class="os-h">Panduan Berpikir Bertahap (3 Tingkat)</div>
        <div class="os-sub">Gunakan petunjuk secara bertahap bila menemui jalan buntu agar kemampuan diagnosamu tetap terasah.</div>
        ${C.hints.slice(0, hintLevel).map((h) => `<div class="os-card" style="border-left:3px solid #facc15;color:#fef08a;font-size:12.5px;line-height:1.55">${h}</div>`).join('')}
        <div>
          ${hintLevel < C.hints.length
            ? `<button type="button" class="os-btn primary" id="btn-next-hint">Buka Petunjuk Tingkat ${hintLevel + 1} / ${C.hints.length}</button>`
            : `<span class="os-sub" style="color:#45d483">Semua petunjuk untuk level ini sudah terbuka.</span>`
          }
        </div>
      `;
      const hb = body.querySelector('#btn-next-hint');
      if (hb) hb.addEventListener('click', () => { sfx('click'); hintLevel++; renderWindow(); });
    }
  }

  osOverlay.innerHTML = `
    <div class="ntos-monitor">
      <div class="ntos-desktop">
        <div class="ntos-icons">
          ${APPS.map((a) => `
            <button type="button" class="ntos-icon ${a.id === activeApp ? 'active' : ''}" data-app="${a.id}">
              <span class="ntos-glyph">${a.icon}</span>
              <span>${a.label}</span>
            </button>
          `).join('')}
        </div>
        <div class="ntos-stage">
          <div class="ntos-win">
            <div class="ntos-win-bar">
              <span id="ntos-win-title">Topologi.txt</span>
              <div class="ntos-dots">
                <i style="background:#facc15"></i>
                <i style="background:#45d483"></i>
                <i style="background:#ef4444;cursor:pointer" id="ntos-x" title="Keluar dari Komputer (Esc)"></i>
              </div>
            </div>
            <div class="ntos-win-body" id="ntos-win-body"></div>
          </div>
        </div>
        <div class="ntos-toast" id="ntos-toast"></div>
      </div>
      <div class="ntos-taskbar">
        <span class="ntos-start">◈ NetTrace OS · ${building.levelLabel}</span>
        <div style="display:flex;align-items:center;gap:10px">
          <span class="ntos-net-pill" id="ntos-net-pill">⚠ No Internet</span>
          <button type="button" class="os-btn" style="padding:3px 9px;font-size:11px" id="ntos-exit">Keluar PC (Esc)</button>
        </div>
      </div>
    </div>
  `;

  osOverlay.classList.add('open');
  osOverlay.querySelectorAll('.ntos-icon').forEach((btn) => {
    btn.addEventListener('click', () => { sfx('click'); activeApp = btn.dataset.app; renderWindow(); });
  });
  osOverlay.querySelector('#ntos-exit').addEventListener('click', closeNetTraceOS);
  osOverlay.querySelector('#ntos-x').addEventListener('click', closeNetTraceOS);
  renderWindow();
}
