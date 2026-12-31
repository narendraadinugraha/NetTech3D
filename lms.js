// lms.js — Interactive TKJ LMS Controller integrated with Lumen Studio UI & 3D NYC Game Sync
import { syncStudentToCloud, fetchCourseMaterials } from './supabase-sync.js';
import { getAuthSession, isTeacherSession } from './auth.js';

const LMS_KEY = 'nettech_lms_state_v1';
const GAME_SAVE_KEY = 'nettech_nyc_save_v1';

const T568B_PINS = [
  { pin: 1, name: 'Putih-Oranye', color: '#fdba74', fn: 'TX+ (Transmit Data +)' },
  { pin: 2, name: 'Oranye', color: '#f97316', fn: 'TX- (Transmit Data -)' },
  { pin: 3, name: 'Putih-Hijau', color: '#86efac', fn: 'RX+ (Receive Data +)' },
  { pin: 4, name: 'Biru', color: '#2563eb', fn: 'Cadangan / PoE (+)' },
  { pin: 5, name: 'Putih-Biru', color: '#93c5fd', fn: 'Cadangan / PoE (+)' },
  { pin: 6, name: 'Hijau', color: '#16a34a', fn: 'RX- (Receive Data -)' },
  { pin: 7, name: 'Putih-Cokelat', color: '#d6b49c', fn: 'Cadangan / PoE (-)' },
  { pin: 8, name: 'Cokelat', color: '#78350f', fn: 'Cadangan / PoE (-)' },
];

const CURRICULUM = [
  {
    id: 'm1',
    code: 'BAB 01 · KELAS X (KJD)',
    title: 'Pengkabelan Jaringan (UTP, T568A/T568B & LAN Tester)',
    location: 'Komputer & Jaringan Dasar · Layer 1 Fisik',
    lead: 'Mempelajari struktur kabel UTP Cat5e/Cat6, standar urutan warna straight-through T568B vs crossover T568A, teknik crimping konektor RJ45, dan pembacaan hasil uji LAN Cable Tester.',
    topology: [
      { label: 'Kabel UTP Cat6', sub: '4 Pair (8 Pin)' },
      { label: 'Standar T568B', sub: 'Straight-Through' },
      { label: 'Konektor RJ45', sub: 'Crimping Pliers' },
      { label: 'LAN Cable Tester', sub: 'Uji Pin 1–8' },
    ],
    points: [
      'Urutan wajib T568B dari Pin 1 ke Pin 8: Putih-Oranye, Oranye, Putih-Hijau, Biru, Putih-Biru, Hijau, Putih-Cokelat, Cokelat.',
      'Kabel Straight (kedua ujung T568B) dipakai menghubungkan perangkat berbeda (PC ↔ Switch, Switch ↔ Router).',
      'Kabel rusak pada LAN Tester: Open (lampu pin mati), Short (2 lampu menyala bersamaan), dan Cross/Reversed (nomor pin Master & Remote tidak sejajar).',
      'Pastikan jaket luar kabel terjepit pengunci (strain relief) RJ45 agar tembaga tidak mudah lepas saat ditarik.',
    ],
    cli: '# Cek status fisik kabel di Windows:\nipconfig /all\n# Jika kabel putus / crimping gagal akan muncul:\n# Media State . . . . . : Media disconnected',
  },
  {
    id: 'm2',
    code: 'BAB 02 · KELAS X/XI (AIJ)',
    title: 'Pengalamatan IPv4, Subnetting /24 & Masalah APIPA',
    location: 'Administrasi Infrastruktur Jaringan · Layer 3',
    lead: 'Memahami pembagian Network ID & Host ID pada IPv4 kelas C (/24), cara menghitung alamat yang valid agar bebas IP Conflict, serta mengatasi gejala APIPA (169.254.x.x).',
    topology: [
      { label: 'Network ID', sub: '192.168.10.0/24' },
      { label: 'Subnet Mask', sub: '255.255.255.0' },
      { label: 'Gateway Router', sub: '192.168.10.1' },
      { label: 'Host PC Valid', sub: '.2 s/d .254' },
    ],
    points: [
      'Prefix /24 memiliki Subnet Mask 255.255.255.0 dengan total 254 alamat host yang dapat dipakai (.1 sampai .254).',
      'Alamat .0 adalah Network ID dan .255 adalah Broadcast Address—keduanya tidak boleh dipasang pada PC klien.',
      'Dua perangkat dalam satu LAN wajib memiliki Network ID & Subnet Mask yang sama, tetapi Host ID tidak boleh kembar (mencegah IP Conflict).',
      'Alamat 169.254.x.x (APIPA) muncul otomatis saat PC diset DHCP namun gagal menjangkau DHCP Server.',
    ],
    cli: 'ipconfig\nping 192.168.10.1 -n 4\n# Reply from 192.168.10.1: bytes=32 time=1ms TTL=64',
  },
  {
    id: 'm3',
    code: 'BAB 03 · KELAS XI (AIJ)',
    title: 'Jaringan Nirkabel (Wi-Fi 2.4 GHz, Channel & DHCP Server)',
    location: 'Wireless LAN & Distribusi IP Otomatis',
    lead: 'Mengenal teknologi PoE (Power over Ethernet 48V), pembagian kanal Wi-Fi non-overlapping (1, 6, 11) untuk mencegah interferensi, serta konfigurasi DHCP Server & IP Pool.',
    topology: [
      { label: 'Router DHCP', sub: 'Pool 192.168.1.x' },
      { label: 'PoE Injector', sub: 'Data + 48V DC' },
      { label: 'Access Point', sub: 'Ch 1 / 6 / 11' },
      { label: 'Klien Wi-Fi', sub: 'IP Otomatis' },
    ],
    points: [
      'PoE (IEEE 802.3af/at) menyalurkan daya ±48V DC bersama data melalui satu kabel UTP menuju Access Point.',
      'Pada spektrum Wi-Fi 2.4 GHz, hanya Channel 1, 6, dan 11 yang tidak saling tumpang tindih (non-overlapping).',
      'Rentang IP pada DHCP Pool wajib berada dalam satu subnet yang sama dengan alamat IP interface Router.',
      'Polarisasi antena omnidirectional yang tegak lurus 90° menghasilkan cakupan sinyal horizontal paling merata.',
    ],
    cli: 'ipconfig /release\nipconfig /renew\nping 192.168.1.1',
  },
  {
    id: 'm4',
    code: 'BAB 04 · KELAS XI (AIJ)',
    title: 'Switching, Manajemen Patch Panel & Pencegahan Loop (STP)',
    location: 'Layer 2 Data Link · Managed Switch',
    lead: 'Memahami manajemen kabel terstruktur pada rak server & patch panel, bahaya Broadcast Storm akibat switching loop, dan cara kerja Spanning Tree Protocol (STP / Rapid-PVST).',
    topology: [
      { label: 'Patch Panel', sub: 'Label Port Terstruktur' },
      { label: 'Patch Cord', sub: 'Straight Cat6' },
      { label: 'Managed Switch', sub: 'STP Rapid-PVST' },
      { label: 'Port Redundan', sub: 'Status BLK (Aman)' },
    ],
    points: [
      'Switching Loop terjadi ketika dua port switch terhubung memutar tanpa STP sehingga frame broadcast berputar tanpa henti (Broadcast Storm).',
      'Gejala Broadcast Storm: seluruh lampu LED port switch berkedip cepat serentak dan utilisasi jaringan melonjak hingga >90%.',
      'STP (IEEE 802.1D) dan RSTP / Rapid-PVST otomatis menaruh satu jalur redundan ke status Blocking (BLK) untuk memutus loop.',
      'Gunakan Patch Panel bernomor agar pelacakan dan penggantian kabel di rak server jauh lebih cepat dan rapi.',
    ],
    cli: 'show spanning-tree\nshow interfaces status\nconfigure terminal\nspanning-tree mode rapid-pvst',
  },
  {
    id: 'm5',
    code: 'BAB 05 · KELAS XI/XII (TLJ)',
    title: 'Fiber Optik (SFP+, Single-Mode, Redaman dBm & Fusion Splicing)',
    location: 'Teknologi Jaringan Berbasis Luas (WAN)',
    lead: 'Mengenal perbedaan kabel fiber Single-Mode (kuning) vs Multi-Mode, instalasi modul transceiver SFP+, pembacaan redaman optik (dBm), serta penyambungan inti kaca memakai Fusion Splicer.',
    topology: [
      { label: 'Modul SFP+ 10G', sub: 'Transceiver Optik' },
      { label: 'Fiber Single-Mode', sub: 'Jaket Kuning · LC' },
      { label: 'Fusion Splicer', sub: 'Loss ≤ 0.05 dB' },
      { label: 'Uji OTDR / OPM', sub: 'RX -3 s/d -18 dBm' },
    ],
    points: [
      'Kabel Single-Mode (jaket kuning) mentransmisikan satu mode cahaya laser untuk jarak jauh; Multi-Mode (aqua/oranye) untuk jarak dekat.',
      'Jaga kebersihan konektor LC & buka dust cap sesaat sebelum memasang SFP+ karena debu mikroskopis dapat menaikkan redaman.',
      'Nilai daya terima optik (Optical RX Power) yang sehat umumnya antara -3 dBm hingga -18 dBm; jika terlalu lemah muncul indikator LOS (Loss of Signal).',
      'Hasil penyambungan Fusion Splicer yang baik memiliki rugi redaman (Splice Loss) ≤ 0.05 dB dan wajib dilindungi Heat-Shrink Sleeve.',
    ],
    cli: 'show interfaces transceiver detail\n# Optical RX Power : -4.2 dBm (NORMAL)\n# Splice Loss OTDR : 0.02 dB (PASS)',
  },
  {
    id: 'm6',
    code: 'BAB 06 · KELAS XI/XII (ASJ)',
    title: 'Layanan DNS, Utilitas Diagnosa CLI & Isolasi Layer OSI',
    location: 'Administrasi Sistem Jaringan · Layer 7',
    lead: 'Melatih metodologi troubleshooting sistematis menggunakan ping, ipconfig, nslookup, dan tracert untuk membedakan gangguan fisik, routing IP, dan kegagalan resolusi nama domain (DNS).',
    topology: [
      { label: 'ping 8.8.8.8', sub: 'Uji Layer 3 (IP)' },
      { label: 'nslookup', sub: 'Uji Resolusi DNS' },
      { label: 'DNS Server', sub: '8.8.8.8 / 1.1.1.1' },
      { label: 'Browser / App', sub: 'Domain Terbuka' },
    ],
    points: [
      'DNS (Domain Name System) bertugas menerjemahkan nama domain yang mudah dibaca manusia menjadi alamat IP numerik.',
      'Teknik isolasi paling efektif: jika ping ke IP (8.8.8.8) BERHASIL tetapi membuka nama domain GAGAL, masalah pasti berada pada DNS.',
      'Gunakan nslookup untuk memeriksa server DNS mana yang aktif dan apakah alamat domain berhasil di-resolve.',
      'Gunakan tracert / traceroute untuk melacak hop-by-hop router mana yang memutus perjalanan paket ke jaringan luar.',
    ],
    cli: 'ping 8.8.8.8\nnslookup smkpgri6sby.sch.id 8.8.8.8\ntracert 8.8.8.8',
  },
  {
    id: 'm7',
    code: 'BAB 07 · KELAS XII (AIJ)',
    title: 'Segmentasi VLAN, Firewall Port (80/443) & Routing Failover ISP',
    location: 'Keamanan Jaringan & Routing Tingkat Lanjut',
    lead: 'Memahami isolasi broadcast domain menggunakan VLAN, penyaringan trafik berdasarkan port TCP (HTTP 80 / HTTPS 443) pada Firewall, serta pengalihan rute cadangan (Failover) saat jalur ISP utama putus.',
    topology: [
      { label: 'Segmentasi VLAN', sub: 'VLAN 10 / 20 / 99' },
      { label: 'Firewall Rules', sub: 'TCP 443 ALLOW' },
      { label: 'Core Router', sub: 'Primary vs Backup' },
      { label: 'Failover ISP', sub: 'Koneksi Redundan' },
    ],
    points: [
      'VLAN (Virtual LAN) memisahkan jaringan logis pada satu switch fisik (misal memisahkan jaringan Tamu, Admin, dan Server) demi keamanan.',
      'Firewall memeriksa aturan secara berurutan dari atas ke bawah; layanan web terenkripsi HTTPS menggunakan protokol TCP Port 443.',
      'Mekanisme Failover Routing otomatis atau manual mengalihkan Default Route ke jalur ISP cadangan bila link ISP utama mengalami fiber cut.',
      'Selalu terapkan SOP keselamatan listrik (matikan Power Breaker modul) sebelum mengganti komponen hardware router berdaya besar.',
    ],
    cli: 'show vlan brief\nshow ip route\n# Aktifkan jalur cadangan saat primary DOWN:\nneighbor 203.0.113.2 activate',
  },
];

const QUESTION_BANK = [
  { q: 'Urutan warna kabel UTP standar T568B untuk Pin 1, 2, dan 3 secara berurutan adalah...', opts: ['Putih-Hijau, Hijau, Putih-Oranye', 'Putih-Oranye, Oranye, Putih-Hijau', 'Putih-Oranye, Putih-Hijau, Oranye', 'Oranye, Putih-Oranye, Biru'], ans: 1, exp: 'T568B dimulai dari Pin 1 Putih-Oranye, Pin 2 Oranye, Pin 3 Putih-Hijau.' },
  { q: 'Saat menguji kabel LAN dengan LAN Cable Tester, lampu Pin 3 di Master menyala bersamaan dengan Pin 6 di Remote. Kerusakan ini disebut...', opts: ['Open Circuit', 'Short Circuit', 'Reversed / Crossed Pair', 'Attenuation Normal'], ans: 2, exp: 'Nomor pin tidak sejajar menandakan kawat tertukar (Reversed/Crossed).' },
  { q: 'Access Point Kafe mengalami overheat dan hang. Langkah SOP fisik pertama sebelum menekan tombol Hard Reset adalah...', opts: ['Memotong kabel UTP', 'Mencabut kabel PoE Injector untuk memutus daya 48V', 'Mengubah IP ke 169.254.1.1', 'Menekuk antena ke bawah'], ans: 1, exp: 'Cabut PoE dulu untuk memutus daya 48V dan menurunkan suhu AP.' },
  { q: 'PC klien mendapat IP 169.254.42.19 (APIPA) dan tidak bisa akses jaringan. Penyebab paling mungkin adalah...', opts: ['Fiber optik terlalu terang', 'Klien gagal mendapat alokasi IP dari DHCP Server', 'DNS maintenance', 'Firewall blokir port 443'], ans: 1, exp: 'Rentang 169.254.0.0/16 diberikan OS saat DHCP Server gagal dijangkau.' },
  { q: 'Seluruh lampu LED port pada Managed Switch berkedip merah cepat bersamaan dan jaringan lumpuh. Penyebab umumnya adalah...', opts: ['Broadcast Storm akibat kabel patch loop di switch', 'Monitor server mati', 'Kabel UPS lepas', 'DNS kosong'], ans: 0, exp: 'Loop antar port switch tanpa STP memicu Broadcast Storm.' },
  { q: 'Perintah CLI Windows yang paling tepat untuk melihat IP, Subnet Mask, Gateway, dan DNS lengkap adalah...', opts: ['ping -t', 'ipconfig /all', 'netstat -s', 'mkdir network'], ans: 1, exp: 'ipconfig /all menampilkan detail lengkap TCP/IP termasuk Gateway & DNS.' },
  { q: 'Kabel patch cord fiber optik berwarna kuning dengan konektor LC Duplex umumnya adalah jenis...', opts: ['UTP Cat5e', 'Coaxial RG-6', 'Single-Mode Fiber Optik', 'Kabel Listrik AC'], ans: 2, exp: 'Jaket kuning adalah standar Single-Mode Fiber Optik untuk jarak jauh.' },
  { q: 'Pada mesin Fusion Splicer fiber optik, fungsi tombol ARC FUSE adalah...', opts: ['Mengupas jaket UTP', 'Melebur & menyambung dua inti kaca fiber dengan busur listrik', 'Reset VLAN', 'Cek baterai UPS'], ans: 1, exp: 'ARC FUSE menembakkan busur listrik untuk menyatukan dua inti kaca fiber.' },
  { q: 'Sebelum mencabut modul Line Card 100G yang rusak dan berasap pada Core Router, tindakan wajib SOP adalah...', opts: ['Menyiram air', 'Mematikan saklar Power Modul (Breaker OFF) dulu', 'Tarik paksa saat nyala', 'Hapus konfigurasi BGP'], ans: 1, exp: 'Power Breaker harus OFF demi keselamatan listrik dan mencegah korsleting.' },
  { q: 'Saat pointing antena Microwave BTS, nilai RSSI manakah yang menunjukkan sinyal PALING KUAT?', opts: ['-92 dBm', '-84 dBm', '-68 dBm', '-44 dBm'], ans: 3, exp: 'Pada skala dBm negatif, nilai paling mendekati 0 (-44 dBm) adalah yang terkuat.' },
];

function defaultLmsState() {
  return {
    profile: { name: 'Teknisi TKJ', className: 'XII TKJ 1', nis: '01', school: 'SMK PGRI 6 Surabaya' },
    completedModules: [],
    preTest: null,
    postTest: null,
  };
}

function loadLmsState() {
  try {
    const raw = localStorage.getItem(LMS_KEY);
    if (!raw) return defaultLmsState();
    const parsed = JSON.parse(raw);
    return {
      ...defaultLmsState(),
      ...parsed,
      profile: { ...defaultLmsState().profile, ...(parsed.profile || {}) },
      completedModules: Array.isArray(parsed.completedModules) ? parsed.completedModules : [],
    };
  } catch { return defaultLmsState(); }
}

function saveLmsState() {
  try { localStorage.setItem(LMS_KEY, JSON.stringify(lmsState)); } catch {}
  pushCloudSync();
}

let cloudSyncTimer = null;
function pushCloudSync() {
  clearTimeout(cloudSyncTimer);
  cloudSyncTimer = setTimeout(() => {
    const g = loadGameSave();
    const p = lmsState.profile;
    syncStudentToCloud({
      nis: p.nis,
      nama: p.name,
      kelas: p.className,
      sekolah: p.school,
      pre_test_score: lmsState.preTest ? lmsState.preTest.score : null,
      post_test_score: lmsState.postTest ? lmsState.postTest.score : null,
      completed_modules: lmsState.completedModules,
      game_score: g.score,
      repaired_count: g.repairedCount,
      rank: g.rank,
      upgrades: g.upgrades,
    });
  }, 450);
}

function loadGameSave() {
  try {
    const raw = localStorage.getItem(GAME_SAVE_KEY);
    if (!raw) return { score: 0, repairedCount: 0, rank: 'Intern Tech', upgrades: {} };
    const d = JSON.parse(raw);
    const sc = Number(d.score) || 0;
    const rank = sc >= 4500 ? 'NYC NOC Chief' : sc >= 2500 ? 'Senior NetEng' : sc >= 1100 ? 'Field Specialist' : sc >= 400 ? 'Junior Tech' : 'Intern Tech';
    return { score: sc, repairedCount: Number(d.repairedCount) || 0, rank, upgrades: d.upgrades || {} };
  } catch { return { score: 0, repairedCount: 0, rank: 'Intern Tech', upgrades: {} }; }
}

let lmsState = loadLmsState();
let activeModuleId = CURRICULUM[0].id;
let activeQuiz = null;

const toastEl = document.getElementById('lms-toast');
let toastTimer = null;
function showToast(msg) {
  if (!toastEl) return;
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2600);
}

function renderTopologySvg(nodes) {
  const stepX = 166;
  const w = Math.max(540, nodes.length * stepX);
  let svg = `<svg width="${w}" height="82" viewBox="0 0 ${w} 82" fill="none" xmlns="http://www.w3.org/2000/svg">`;
  nodes.forEach((n, i) => {
    const x = 14 + i * stepX;
    if (i < nodes.length - 1) {
      svg += `<line x1="${x + 136}" y1="41" x2="${x + stepX}" y2="41" stroke="#38bdf8" stroke-opacity="0.78" stroke-width="1.5" stroke-dasharray="4 3"/>`;
    }
    svg += `
      <rect x="${x}" y="14" width="136" height="54" rx="10" fill="#12151c" stroke="rgba(160,172,196,0.22)"/>
      <text x="${x + 12}" y="37" fill="#f4f5f7" font-family="Geist, sans-serif" font-size="12.5" font-weight="500">${n.label}</text>
      <text x="${x + 12}" y="55" fill="#9ca3af" font-family="Geist Mono, monospace" font-size="10.5">${n.sub}</text>
    `;
  });
  return svg + '</svg>';
}

let activeModTab = 'konsep'; // 'konsep' | 'media' | 'cek'
let activeTopoIdx = 0;
let cloudMaterials = {};

const MODULE_QUICK_CHECKS = {
  m1: { q: 'Pin 1 dan Pin 2 pada standar kabel straight T568B berwarna...', opts: ['Putih-Hijau & Hijau', 'Putih-Oranye & Oranye', 'Biru & Putih-Biru'], ans: 1, exp: 'T568B selalu dimulai dari Pin 1 Putih-Oranye lalu Pin 2 Oranye.' },
  m2: { q: 'Jika PC klien mendapat alamat IP otomatis 169.254.x.x (APIPA), penyebab utamanya adalah...', opts: ['Kabel fiber terlalu panjang', 'PC gagal menerima alokasi IP dari DHCP Server', 'DNS Server sedang sibuk'], ans: 1, exp: 'Rentang 169.254.0.0/16 diberikan otomatis oleh sistem operasi ketika DHCP Server tidak merespons.' },
  m3: { q: 'Tiga kanal Wi-Fi 2.4 GHz yang tidak saling tumpang tindih (non-overlapping) adalah...', opts: ['Channel 1, 6, 11', 'Channel 2, 5, 8', 'Channel 3, 7, 10'], ans: 0, exp: 'Channel 1, 6, dan 11 memiliki jarak spektrum aman dari interferensi.' },
  m4: { q: 'Protokol yang mencegah Broadcast Storm akibat loop kabel pada Switch adalah...', opts: ['DHCP', 'STP (Spanning Tree Protocol)', 'HTTP'], ans: 1, exp: 'STP (seperti Rapid-PVST) otomatis memblokir port redundan agar jaringan tidak lumpuh.' },
  m5: { q: 'Batas redaman sambungan (Splice Loss) hasil Fusion Splicer yang dianggap ideal adalah...', opts: ['≤ 0.05 dB', '3.5 dB', '12.0 dB'], ans: 0, exp: 'Inti kaca fiber yang sejajar sempurna menghasilkan rugi redaman sangat kecil (≤ 0.05 dB).' },
  m6: { q: 'Jika ping 8.8.8.8 berhasil tetapi gagal membuka alamat domain di browser, bagian yang bermasalah adalah...', opts: ['Kabel LAN putus', 'Konfigurasi DNS Server', 'Power Supply'], ans: 1, exp: 'Ping IP berhasil menandakan Layer 1–3 normal; gagalnya nama domain berarti masalah di DNS.' },
  m7: { q: 'Protokol HTTPS terenkripsi berjalan menggunakan nomor port TCP...', opts: ['Port 21', 'Port 80', 'Port 443'], ans: 2, exp: 'HTTP memakai Port 80, sedangkan HTTPS terenkripsi berjalan di TCP Port 443.' },
};

function toYoutubeEmbed(url) {
  if (!url) return '';
  try {
    const u = url.trim();
    let id = '';
    const m1 = u.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/shorts\/|youtube\.com\/embed\/)([A-Za-z0-9_-]{11})/);
    if (m1) id = m1[1];
    return id ? `https://www.youtube.com/embed/${id}?rel=0` : '';
  } catch { return ''; }
}

fetchCourseMaterials().then((rows) => {
  if (!Array.isArray(rows) || !rows.length) return;
  for (const r of rows) {
    if (!r.module_id) continue;
    cloudMaterials[r.module_id] = r;
    const exists = CURRICULUM.find((m) => m.id === r.module_id);
    if (!exists && r.title) {
      CURRICULUM.push({
        id: r.module_id,
        code: `MODUL GURU · ${r.module_id.toUpperCase()}`,
        title: r.title,
        location: 'Materi Tambahan SMK PGRI 6 Surabaya',
        lead: r.summary || 'Materi tambahan yang disiapkan oleh Guru TKJ.',
        topology: [{ label: 'Teori', sub: 'Modul PDF' }, { label: 'Video', sub: 'Praktikum' }, { label: 'Lab 3D', sub: 'NetTraceHero' }],
        points: r.extra_notes ? r.extra_notes.split('\n').filter(Boolean) : ['Pelajari video dan modul PDF pada tab Media & Modul.'],
        cli: '# Pelajari materi & lanjutkan praktik di Lab 3D',
      });
    }
  }
  renderCurriculum();
});

function renderCurriculum() {
  const listEl = document.getElementById('curriculum-list');
  const readerEl = document.getElementById('curriculum-reader');
  if (!listEl || !readerEl) return;

  listEl.innerHTML = CURRICULUM.map((m) => {
    const done = lmsState.completedModules.includes(m.id);
    const active = m.id === activeModuleId;
    const cm = cloudMaterials[m.id];
    const badges = [cm?.youtube_url ? '▶ Video' : '', cm?.pdf_url ? 'PDF' : ''].filter(Boolean).join(' · ');
    return `
      <button type="button" class="lms-mod-btn${active ? ' active' : ''}" data-mod="${m.id}">
        <div class="lms-mod-top"><span>${m.code}</span><span class="${done ? 'lms-badge-ok' : ''}">${done ? 'SELESAI ✓' : 'BELUM'}</span></div>
        <div class="lms-mod-title">${cm?.title || m.title}</div>
        <div class="lms-mod-loc">${m.location}${badges ? ` · <b style="color:#38bdf8">${badges}</b>` : ''}</div>
      </button>
    `;
  }).join('');

  listEl.querySelectorAll('[data-mod]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeModuleId = btn.dataset.mod;
      activeModTab = 'konsep';
      activeTopoIdx = 0;
      renderCurriculum();
    });
  });

  const mod = CURRICULUM.find((m) => m.id === activeModuleId) || CURRICULUM[0];
  const cm = cloudMaterials[mod.id] || {};
  const isDone = lmsState.completedModules.includes(mod.id);
  const titleText = cm.title || mod.title;
  const leadText = cm.summary || mod.lead;
  const ytEmbed = toYoutubeEmbed(cm.youtube_url);
  const qc = MODULE_QUICK_CHECKS[mod.id];

  let tabContent = '';
  if (activeModTab === 'konsep') {
    const activeNode = mod.topology[activeTopoIdx] || mod.topology[0];
    tabContent = `
      <div class="lms-subsec">
        <h4>Diagram Topologi Interaktif <span style="font-weight:400;color:var(--fg-50);font-size:11px">(Klik blok perangkat untuk detail)</span></h4>
        <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:10px">
          ${mod.topology.map((n, i) => `
            <button type="button" class="btn btn-sm ${i === activeTopoIdx ? 'btn-primary' : 'btn-ghost'}" data-topo="${i}" style="text-align:left;height:auto;padding:8px 12px">
              <div style="font-weight:700;font-size:12.5px">${n.label}</div>
              <div style="font-family:var(--mono);font-size:10.5px;opacity:.8">${n.sub}</div>
            </button>
            ${i < mod.topology.length - 1 ? '<span style="color:#38bdf8;font-family:var(--mono)">━━▶</span>' : ''}
          `).join('')}
        </div>
        <div style="padding:10px 13px;border-radius:10px;background:rgba(14,165,233,0.09);border:1px solid rgba(56,189,248,0.28);font-size:12.5px;color:#e2e8f0">
          <b style="color:#38bdf8">${activeNode.label} (${activeNode.sub}):</b> ${mod.points[activeTopoIdx] || mod.points[0]}
        </div>
      </div>
      <div class="lms-subsec">
        <h4>Checklist SOP Troubleshooting TKJ</h4>
        <div style="display:flex;flex-direction:column;gap:7px">
          ${mod.points.map((p, idx) => `
            <label style="display:flex;gap:10px;align-items:flex-start;padding:9px 11px;border-radius:9px;background:rgba(255,255,255,0.03);border:1px solid var(--line);cursor:pointer;font-size:13px;line-height:1.5">
              <input type="checkbox" ${isDone ? 'checked' : ''} style="margin-top:3px;accent-color:#38bdf8">
              <span>${p}</span>
            </label>
          `).join('')}
        </div>
      </div>
      <div class="lms-subsec">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">
          <h4 style="margin:0">Perintah CLI &amp; Parameter Verifikasi</h4>
          <button type="button" class="btn btn-ghost btn-sm" id="btn-copy-cli" style="padding:3px 9px;font-size:11px">Salin CLI</button>
        </div>
        <div class="lms-code">${mod.cli}</div>
      </div>
    `;
  } else if (activeModTab === 'media') {
    tabContent = `
      <div class="lms-subsec">
        <h4>Video Praktikum YouTube</h4>
        ${ytEmbed
          ? `<div style="position:relative;padding-bottom:56.25%;height:0;overflow:hidden;border-radius:12px;border:1px solid rgba(56,189,248,0.3);background:#000">
               <iframe src="${ytEmbed}" title="Video Praktikum TKJ" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen style="position:absolute;inset:0;width:100%;height:100%"></iframe>
             </div>`
          : `<div style="padding:18px;border-radius:10px;background:rgba(255,255,255,0.03);border:1px dashed var(--line-2);color:var(--fg-50);font-size:13px">Belum ada video YouTube yang ditautkan untuk bab ini. Guru dapat menambahkan link YouTube kapan saja melalui Panel Guru → Tab <b>Materi &amp; Video</b>.</div>`
        }
      </div>
      <div class="lms-subsec">
        <h4>Modul PDF / Bahan Ajar Guru</h4>
        ${cm.pdf_url
          ? `<a href="${cm.pdf_url}" target="_blank" rel="noopener" class="btn btn-primary btn-sm">📄 Buka / Unduh Modul PDF →</a>`
          : `<div style="font-size:13px;color:var(--fg-50)">Belum ada tautan Modul PDF / Google Drive untuk bab ini.</div>`
        }
      </div>
      ${cm.extra_notes ? `<div class="lms-subsec"><h4>Catatan Khusus Guru SMK PGRI 6 Surabaya</h4><div style="padding:12px 14px;border-radius:10px;background:rgba(250,204,21,0.08);border-left:3px solid #facc15;font-size:13px;line-height:1.6;white-space:pre-wrap">${cm.extra_notes}</div></div>` : ''}
    `;
  } else {
    tabContent = qc ? `
      <div class="lms-subsec">
        <h4>Cek Pemahaman Cepat · ${mod.code}</h4>
        <p style="font-size:14.5px;font-weight:600;color:#f8fafc;margin-bottom:12px">${qc.q}</p>
        <div style="display:flex;flex-direction:column;gap:8px" id="qc-opts">
          ${qc.opts.map((o, i) => `<button type="button" class="lms-quiz-opt" data-qc="${i}"><span class="lms-opt-key">${['A', 'B', 'C'][i]}</span><span>${o}</span></button>`).join('')}
        </div>
        <div id="qc-feedback" style="margin-top:12px;font-size:13px;line-height:1.5"></div>
      </div>
    ` : `<div class="lms-subsec" style="color:var(--fg-60)">Klik <b>Tandai Bab Ini Selesai</b> di bawah setelah mempelajari video &amp; modul.</div>`;
  }

  readerEl.innerHTML = `
    <div class="lms-reader-kicker">${mod.code} · ${mod.location}</div>
    <h3 class="lms-reader-h">${titleText}</h3>
    <p class="lms-reader-lead">${leadText}</p>
    <div style="display:flex;flex-wrap:wrap;gap:8px;margin:14px 0 16px;padding-bottom:12px;border-bottom:1px solid var(--line)">
      <button type="button" class="btn btn-sm ${activeModTab === 'konsep' ? 'btn-primary' : 'btn-ghost'}" data-mtab="konsep">Konsep &amp; Topologi</button>
      <button type="button" class="btn btn-sm ${activeModTab === 'media' ? 'btn-primary' : 'btn-ghost'}" data-mtab="media">▶ Video &amp; Modul PDF${ytEmbed || cm.pdf_url ? ' ●' : ''}</button>
      <button type="button" class="btn btn-sm ${activeModTab === 'cek' ? 'btn-primary' : 'btn-ghost'}" data-mtab="cek">Cek Pemahaman</button>
    </div>
    ${tabContent}
    <div class="lms-subsec lms-row-between" style="margin-top:16px;padding-top:14px;border-top:1px solid var(--line)">
      <button type="button" class="btn btn-ghost btn-sm" id="btn-toggle-mod-done">${isDone ? '✓ Bab Selesai (Batalkan)' : 'Tandai Bab Ini Selesai'}</button>
      <a href="./game.html" class="btn btn-primary btn-sm">Praktik di Lab 3D →</a>
    </div>
  `;

  readerEl.querySelectorAll('[data-mtab]').forEach((b) => b.addEventListener('click', () => { activeModTab = b.dataset.mtab; renderCurriculum(); }));
  readerEl.querySelectorAll('[data-topo]').forEach((b) => b.addEventListener('click', () => { activeTopoIdx = Number(b.dataset.topo); renderCurriculum(); }));
  readerEl.querySelector('#btn-copy-cli')?.addEventListener('click', () => {
    navigator.clipboard?.writeText(mod.cli).catch(() => {});
    showToast('Perintah CLI disalin ke clipboard ✓');
  });
  readerEl.querySelectorAll('[data-qc]').forEach((b) => b.addEventListener('click', () => {
    const pick = Number(b.dataset.qc);
    const fb = readerEl.querySelector('#qc-feedback');
    if (pick === qc.ans) {
      b.style.borderColor = '#45d483'; b.style.background = 'rgba(69,212,131,0.16)';
      fb.innerHTML = `<span style="color:#45d483;font-weight:700">Benar ✓</span> — ${qc.exp}`;
      if (!lmsState.completedModules.includes(mod.id)) {
        lmsState.completedModules.push(mod.id);
        saveLmsState();
        renderAll();
      }
    } else {
      b.style.borderColor = '#ef4444'; b.style.background = 'rgba(239,68,68,0.14)';
      fb.innerHTML = `<span style="color:#f87171;font-weight:700">Belum tepat</span> — coba cek lagi tab Konsep &amp; Topologi!`;
    }
  }));

  document.getElementById('btn-toggle-mod-done').addEventListener('click', () => {
    const idx = lmsState.completedModules.indexOf(mod.id);
    if (idx >= 0) { lmsState.completedModules.splice(idx, 1); showToast(`${mod.code} ditandai belum selesai.`); }
    else { lmsState.completedModules.push(mod.id); showToast(`${mod.code} selesai dipelajari!`); }
    saveLmsState();
    renderAll();
  });
}

function formatSec(s) {
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function startQuiz(kind) {
  if (activeQuiz && activeQuiz.timerHandle) clearInterval(activeQuiz.timerHandle);
  const questions = QUESTION_BANK.map((q, idx) => ({ ...q, id: idx }));
  if (kind === 'post') {
    for (let i = questions.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [questions[i], questions[j]] = [questions[j], questions[i]];
    }
  }
  activeQuiz = { kind, questions, idx: 0, answers: new Array(questions.length).fill(null), timerSec: 600, timerHandle: null };
  activeQuiz.timerHandle = setInterval(() => {
    if (!activeQuiz) return;
    activeQuiz.timerSec = Math.max(0, activeQuiz.timerSec - 1);
    const tEl = document.getElementById('quiz-timer-val');
    if (tEl) tEl.textContent = formatSec(activeQuiz.timerSec);
    if (activeQuiz.timerSec === 0) finishQuiz();
  }, 1000);
  renderQuizStage();
}

function renderQuizStage() {
  const stage = document.getElementById('quiz-stage');
  if (!stage || !activeQuiz) return;
  const q = activeQuiz.questions[activeQuiz.idx];
  const sel = activeQuiz.answers[activeQuiz.idx];
  const keys = ['A', 'B', 'C', 'D'];
  stage.innerHTML = `
    <div class="lms-row-between" style="font-family:var(--mono);font-size:12px;color:var(--fg-50);margin-bottom:14px">
      <span>${activeQuiz.kind === 'pre' ? 'PRE-TEST DIAGNOSTIK' : 'POST-TEST SERTIFIKASI'} · SOAL ${activeQuiz.idx + 1}/${activeQuiz.questions.length}</span>
      <span>WAKTU: <strong id="quiz-timer-val" style="color:var(--fg)">${formatSec(activeQuiz.timerSec)}</strong></span>
    </div>
    <div style="font-size:18px;font-weight:500;margin-bottom:16px">${q.q}</div>
    <div style="display:flex;flex-direction:column;gap:9px;margin-bottom:20px">
      ${q.opts.map((opt, oi) => `
        <button type="button" class="lms-quiz-opt${sel === oi ? ' selected' : ''}" data-opt="${oi}">
          <span class="lms-opt-key">${keys[oi]}</span><span>${opt}</span>
        </button>
      `).join('')}
    </div>
    <div class="lms-row-between">
      <button type="button" class="btn btn-ghost btn-sm" id="quiz-prev" ${activeQuiz.idx === 0 ? 'disabled' : ''}>← Sebelumnya</button>
      ${activeQuiz.idx < activeQuiz.questions.length - 1
        ? '<button type="button" class="btn btn-primary btn-sm" id="quiz-next">Soal Berikutnya →</button>'
        : '<button type="button" class="btn btn-primary btn-sm" id="quiz-finish">Selesai &amp; Nilai Sekarang</button>'}
    </div>
  `;
  stage.querySelectorAll('[data-opt]').forEach((b) => b.addEventListener('click', () => { activeQuiz.answers[activeQuiz.idx] = Number(b.dataset.opt); renderQuizStage(); }));
  const prev = document.getElementById('quiz-prev'); if (prev) prev.addEventListener('click', () => { activeQuiz.idx--; renderQuizStage(); });
  const next = document.getElementById('quiz-next'); if (next) next.addEventListener('click', () => { activeQuiz.idx++; renderQuizStage(); });
  const fin = document.getElementById('quiz-finish'); if (fin) fin.addEventListener('click', finishQuiz);
}

function finishQuiz() {
  if (!activeQuiz) return;
  clearInterval(activeQuiz.timerHandle);
  const { kind, questions, answers } = activeQuiz;
  let correct = 0;
  questions.forEach((q, i) => { if (answers[i] === q.ans) correct++; });
  const score = Math.round((correct / questions.length) * 100);
  const rec = { score, correct, total: questions.length, date: new Date().toLocaleDateString('id-ID') };
  if (kind === 'pre') lmsState.preTest = rec; else lmsState.postTest = rec;
  saveLmsState();

  const delta = (kind === 'post' && lmsState.preTest)
    ? `<div style="font-family:var(--mono);font-size:13px;color:var(--ok);margin-top:4px">Kenaikan vs Pre-Test: ${score - lmsState.preTest.score >= 0 ? '+' : ''}${score - lmsState.preTest.score} poin</div>`
    : '';
  document.getElementById('quiz-stage').innerHTML = `
    <div class="lms-row-between" style="margin-bottom:16px">
      <div>
        <div class="lms-reader-kicker">Hasil ${kind === 'pre' ? 'Pre-Test' : 'Post-Test'}</div>
        <div style="font-size:22px;font-weight:500">Skor Anda: ${score}/100 (${correct}/${questions.length} benar)</div>
        ${delta}
      </div>
      ${kind === 'pre' ? '<a href="./game.html" class="btn btn-primary btn-sm">Lanjut Praktik Lab 3D →</a>' : '<a href="#rapor" class="btn btn-primary btn-sm">Lihat Rapor &amp; Sertifikat</a>'}
    </div>
    ${questions.map((q, i) => {
      const ok = answers[i] === q.ans;
      return `<div class="lms-review"><div style="font-weight:500;color:${ok ? 'var(--ok)' : '#f87171'};margin-bottom:4px">${i + 1}. ${ok ? 'BENAR' : 'PERLU PERBAIKAN'} — ${q.q}</div><div style="font-size:13px;color:var(--fg-60)">Jawaban: <strong style="color:var(--fg)">${q.opts[q.ans]}</strong> · ${q.exp}</div></div>`;
    }).join('')}
  `;
  activeQuiz = null;
  showToast(`Skor ${kind === 'pre' ? 'Pre-Test' : 'Post-Test'} tersimpan: ${score}/100`);
  renderAll();
}

document.getElementById('btn-start-pre')?.addEventListener('click', () => startQuiz('pre'));
document.getElementById('btn-start-post')?.addEventListener('click', () => startQuiz('post'));

document.getElementById('profile-form')?.addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const nameVal = document.getElementById('inp-name').value.trim() || 'Teknisi TKJ';
  const classVal = document.getElementById('inp-class').value.trim() || 'XII TKJ 1';
  const nisVal = document.getElementById('inp-nis').value.trim() || '01';
  const schoolVal = 'SMK PGRI 6 Surabaya';

  lmsState.profile.name = nameVal;
  lmsState.profile.className = classVal;
  lmsState.profile.nis = nisVal;
  lmsState.profile.school = schoolVal;

  try { localStorage.setItem(LMS_KEY, JSON.stringify(lmsState)); } catch {}
  renderAll();

  const g = loadGameSave();
  const res = await syncStudentToCloud({
    nis: nisVal,
    nama: nameVal,
    kelas: classVal,
    sekolah: schoolVal,
    pre_test_score: lmsState.preTest ? lmsState.preTest.score : null,
    post_test_score: lmsState.postTest ? lmsState.postTest.score : null,
    completed_modules: lmsState.completedModules,
    game_score: g.score,
    repaired_count: g.repairedCount,
    rank: g.rank,
    upgrades: g.upgrades,
  });
  showToast(res?.ok ? 'Identitas berhasil disimpan & tersinkron ke Cloud ✓' : 'Identitas berhasil disimpan di perangkat ✓');
});

document.getElementById('btn-reset-lms')?.addEventListener('click', () => {
  if (!confirm('Reset seluruh nilai Pre-Test, Post-Test, materi selesai, dan skor Game 3D?')) return;
  localStorage.removeItem(LMS_KEY);
  localStorage.removeItem(GAME_SAVE_KEY);
  lmsState = defaultLmsState();
  showToast('Semua progres LMS & game telah direset.');
  renderAll();
});

document.getElementById('btn-export-csv')?.addEventListener('click', () => {
  const g = loadGameSave();
  const p = lmsState.profile;
  const rows = [
    ['Nama', 'Kelas', 'NIS', 'Sekolah', 'PreTest', 'PostTest', 'MateriSelesai', 'SkorGame3D', 'GedungSelesai', 'Pangkat'],
    [p.name, p.className, p.nis, p.school, lmsState.preTest ? lmsState.preTest.score : '-', lmsState.postTest ? lmsState.postTest.score : '-', `${lmsState.completedModules.length}/7`, g.score, `${Math.min(6, g.repairedCount)}/6`, g.rank],
  ];
  const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
  a.download = `rekap-tkj-${p.name.toLowerCase().replace(/\s+/g, '-')}.csv`;
  a.click();
  showToast('Rekap nilai CSV berhasil diunduh.');
});

document.getElementById('btn-print-cert')?.addEventListener('click', () => window.print());

function renderAll() {
  const g = loadGameSave();
  const p = lmsState.profile;

  const setText = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  const setHtml = (id, v) => { const el = document.getElementById(id); if (el) el.innerHTML = v; };

  const authSess = getAuthSession();
  const navGuru = document.getElementById('nav-guru-btn');
  if (navGuru) navGuru.style.display = isTeacherSession(authSess) ? 'inline-flex' : 'none';
  setText('nav-student-name', authSess ? `${p.name} ✓` : 'Masuk / Daftar');
  setText('console-student', p.name);
  setText('console-rank', g.rank);
  setHtml('hero-score', `${g.score}<small> PTS</small>`);
  setText('hero-pre', lmsState.preTest ? `${lmsState.preTest.score}/100` : '—');
  setText('hero-post', lmsState.postTest ? `${lmsState.postTest.score}/100` : '—');
  setHtml('hero-mods', `${lmsState.completedModules.length}<small> / 7 Bab</small>`);

  setText('con-score', `${g.score} PTS`);
  setText('con-repaired', `${Math.min(6, g.repairedCount)}/6 Gedung`);
  setText('con-pre', lmsState.preTest ? `${lmsState.preTest.score}` : '—');
  setText('con-post', lmsState.postTest ? `${lmsState.postTest.score}` : '—');
  setText('con-mods', `${lmsState.completedModules.length}/7`);

  setText('pre-score-card', lmsState.preTest ? `${lmsState.preTest.score}` : '—');
  setText('post-score-card', lmsState.postTest ? `${lmsState.postTest.score}` : '—');

  const buildings = [
    ['Sekolah Manhattan', 'T568B Crimping', 'Level 1'],
    ['Kafe & Co-Working SoHo', 'PoE & Wi-Fi AP', 'Level 2'],
    ['Kantor Midtown', 'Rak 42U & Loop', 'Level 3'],
    ['Klinik Brooklyn', 'SFP+ & Fiber LC', 'Level 4'],
    ['Bursa Jersey City', 'Fusion Splicer', 'Level 5'],
    ['Siaran The Bronx', 'Line Card & BGP', 'Level 6'],
  ];
  setHtml('console-buildings-table', `
    <div class="tr th"><span>Gedung Praktikum</span><span>Status</span><span>Fokus 3D</span><span>Level</span></div>
    ${buildings.map(([name, focus, lv], idx) => {
      const ok = g.repairedCount > idx;
      return `<div class="tr"><span>${name}</span><span class="st${ok ? '' : ' warm'}"><i></i>${ok ? 'Online' : 'Gangguan'}</span><span>${focus}</span><span class="mono">${lv}</span></div>`;
    }).join('')}
  `);

  // Interactive NYC Topology Mini-Map (live synced with repairedCount)
  const nycNodes = [
    { x: 185, y: 118, tag: 'L1', ok: g.repairedCount > 0 },
    { x: 192, y: 168, tag: 'L2', ok: g.repairedCount > 1 },
    { x: 224, y: 136, tag: 'L3', ok: g.repairedCount > 2 },
    { x: 316, y: 166, tag: 'L4', ok: g.repairedCount > 3 },
    { x: 78,  y: 132, tag: 'L5', ok: g.repairedCount > 4 },
    { x: 220, y: 66,  tag: 'L6', ok: g.repairedCount > 5 },
  ];
  setText('nyc-map-status', `${Math.min(6, g.repairedCount)}/6 Online · 2 BTS`);
  setHtml('nyc-topo-svg', `
    <svg viewBox="0 0 380 210" fill="none" xmlns="http://www.w3.org/2000/svg" aria-label="Peta Topologi New York City">
      <!-- Mountain Peaks -->
      <ellipse cx="195" cy="24" rx="58" ry="15" fill="#132a1e" stroke="#22c55e" stroke-opacity=".35"/>
      <text x="195" y="27" text-anchor="middle" fill="#86efac" font-family="Geist Mono, monospace" font-size="8.5">BEAR MOUNTAIN BTS</text>
      <ellipse cx="40" cy="68" rx="28" ry="18" fill="#132a1e" stroke="#22c55e" stroke-opacity=".35"/>
      <text x="40" y="71" text-anchor="middle" fill="#86efac" font-family="Geist Mono, monospace" font-size="7.5">PALISADES</text>
      <!-- Boroughs -->
      <rect x="44" y="96" width="62" height="92" rx="6" fill="#131c28" stroke="#38bdf8" stroke-opacity=".28"/>
      <text x="75" y="180" text-anchor="middle" fill="#94a3b8" font-family="Geist Mono, monospace" font-size="8.5">NEW JERSEY</text>
      <rect x="148" y="48" width="112" height="32" rx="6" fill="#131c28" stroke="#38bdf8" stroke-opacity=".28"/>
      <text x="204" y="60" text-anchor="middle" fill="#94a3b8" font-family="Geist Mono, monospace" font-size="8.5">THE BRONX</text>
      <rect x="150" y="96" width="108" height="92" rx="6" fill="#162231" stroke="#38bdf8" stroke-opacity=".42"/>
      <text x="204" y="156" text-anchor="middle" fill="#e2e8f0" font-family="Geist Mono, monospace" font-size="9.5" font-weight="600">MANHATTAN</text>
      <rect x="284" y="88" width="76" height="104" rx="6" fill="#131c28" stroke="#38bdf8" stroke-opacity=".28"/>
      <text x="322" y="110" text-anchor="middle" fill="#94a3b8" font-family="Geist Mono, monospace" font-size="8.5">QUEENS</text>
      <text x="322" y="184" text-anchor="middle" fill="#94a3b8" font-family="Geist Mono, monospace" font-size="8.5">BROOKLYN</text>
      <!-- Bridges & Microwave Links -->
      <line x1="106" y1="118" x2="150" y2="118" stroke="#facc15" stroke-width="2" stroke-opacity=".65"/>
      <line x1="106" y1="158" x2="150" y2="158" stroke="#facc15" stroke-width="2" stroke-opacity=".65"/>
      <line x1="258" y1="132" x2="284" y2="132" stroke="#facc15" stroke-width="2" stroke-opacity=".65"/>
      <line x1="258" y1="170" x2="284" y2="170" stroke="#facc15" stroke-width="2" stroke-opacity=".65"/>
      <line x1="204" y1="80" x2="204" y2="96" stroke="#facc15" stroke-width="2" stroke-opacity=".65"/>
      <line x1="195" y1="36" x2="204" y2="96" stroke="#38bdf8" stroke-width="1.2" stroke-dasharray="3 3" stroke-opacity=".7"/>
      <line x1="56" y1="78" x2="150" y2="118" stroke="#38bdf8" stroke-width="1.2" stroke-dasharray="3 3" stroke-opacity=".7"/>
      <!-- Live Building Nodes -->
      ${nycNodes.map((n) => `
        <circle cx="${n.x}" cy="${n.y}" r="8" fill="${n.ok ? '#052e16' : '#2e2405'}" stroke="${n.ok ? '#45d483' : '#facc15'}" stroke-width="1.6"/>
        <text x="${n.x}" y="${n.y + 3}" text-anchor="middle" fill="${n.ok ? '#45d483' : '#facc15'}" font-family="Geist Mono, monospace" font-size="7.5" font-weight="600">${n.tag}</text>
      `).join('')}
    </svg>
  `);

  // Service Van & Upgrade Shop [U] Status
  const u = g.upgrades || {};
  const upgItems = [
    ['Turbo Mesin Van', '+35% kecepatan patroli lintas pulau', Boolean(u.turbo_van)],
    ['Fast Toolkit 3D', 'Bonus skor & efisiensi perbaikan', Boolean(u.fast_toolkit)],
    ['LAN & Fiber Analyzer', 'Jarak scan diagnostik lebih luas', Boolean(u.lan_analyzer)],
  ];
  setHtml('van-upgrades-list', upgItems.map(([name, desc, owned]) => `
    <div class="van-upg-item">
      <div><strong>${name}</strong><span>${desc}</span></div>
      <span class="van-pill${owned ? ' owned' : ''}">${owned ? 'TERPASANG' : 'TOKO [U]'}</span>
    </div>
  `).join(''));

  setHtml('report-table', `
    <thead><tr><th>Komponen Evaluasi</th><th>Status</th><th>Nilai / Progres</th></tr></thead>
    <tbody>
      <tr><td>Pre-Test Diagnostik TKJ</td><td>${lmsState.preTest ? 'Selesai' : 'Belum'}</td><td style="font-family:var(--mono)">${lmsState.preTest ? `${lmsState.preTest.score}/100` : '—'}</td></tr>
      <tr><td>Kurikulum Troubleshooting (7 Bab)</td><td>${lmsState.completedModules.length === 7 ? 'Tuntas' : 'Berjalan'}</td><td style="font-family:var(--mono)">${lmsState.completedModules.length}/7 Bab</td></tr>
      <tr><td>Praktikum Lapangan 3D NYC</td><td>${g.repairedCount >= 6 ? 'Tuntas' : 'Berjalan'}</td><td style="font-family:var(--mono)">${g.score} PTS (${Math.min(6, g.repairedCount)}/6 Gedung)</td></tr>
      <tr><td>Post-Test Sertifikasi TKJ</td><td>${lmsState.postTest ? 'Selesai' : 'Belum'}</td><td style="font-family:var(--mono)">${lmsState.postTest ? `${lmsState.postTest.score}/100` : '—'}</td></tr>
    </tbody>
  `);

  setText('cert-name', p.name);
  setText('cert-class', `${p.className} · NIS ${p.nis} · ${p.school}`);
  setText('cert-pre', lmsState.preTest ? `${lmsState.preTest.score}/100` : '—');
  setText('cert-post', lmsState.postTest ? `${lmsState.postTest.score}/100` : '—');
  setText('cert-score', `${g.score} PTS`);
  setText('cert-rank', g.rank);
  setText('cert-id', `ID: NT-TKJ-2026-${(p.nis || '0000').slice(-4)}`);

  const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = v; };
  setVal('inp-name', p.name);
  const clsEl = document.getElementById('inp-class');
  if (clsEl) {
    const validOpts = ['X TKJ 1', 'X TKJ 2', 'XI TKJ 1', 'XI TKJ 2', 'XII TKJ 1', 'XII TKJ 2'];
    clsEl.value = validOpts.includes(p.className) ? p.className : 'XII TKJ 1';
  }
  setVal('inp-nis', p.nis);
  setVal('inp-school', 'SMK PGRI 6 Surabaya');

  const achs = [
    ['Diagnostik Awal', 'Menyelesaikan Pre-Test TKJ', Boolean(lmsState.preTest)],
    ['Pembelajar Kurikulum', 'Menyelesaikan minimal 4 Bab Kurikulum', lmsState.completedModules.length >= 4],
    ['Teknisi Lapangan NYC', 'Meraih minimal 1.000 PTS di Simulator 3D', g.score >= 1000],
    ['Lulus Sertifikasi TKJ', 'Meraih nilai Post-Test >= 75', Boolean(lmsState.postTest && lmsState.postTest.score >= 75)],
  ];
  setHtml('profile-achievements', achs.map(([t, s, done]) => `
    <div style="display:flex;justify-content:space-between;align-items:center;padding:12px 14px;border-radius:10px;border:1px solid var(--line);background:var(--bg-1)">
      <div><div style="font-weight:500;font-size:14.5px">${t}</div><div style="font-size:12.5px;color:var(--fg-50)">${s}</div></div>
      <span style="font-family:var(--mono);font-size:11.5px;color:${done ? 'var(--ok)' : 'var(--fg-50)'}">${done ? 'TERBUKA ✓' : 'TERKUNCI'}</span>
    </div>
  `).join(''));

  const t568 = document.getElementById('toolkit-t568b');
  if (t568) {
    t568.innerHTML = T568B_PINS.map((pin) => `
      <tr><td style="font-family:var(--mono)">Pin ${pin.pin}</td><td><span class="lms-swatch" style="background:${pin.color}"></span>${pin.name}</td><td style="color:var(--fg-60)">${pin.fn}</td></tr>
    `).join('');
  }

  renderCurriculum();
}

renderAll();
pushCloudSync();
window.addEventListener('focus', () => { renderAll(); pushCloudSync(); });
window.addEventListener('storage', () => { renderAll(); pushCloudSync(); });
