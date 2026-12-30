// hud/node-quiz.js — Quick TKJ Troubleshooting Quiz Modal for Repairing Outdoor Towers & Fiber Cabinets

const NODE_QUESTIONS = {
  N1: {
    q: 'Lampu indikator LOS pada kotak fiber optik menyala merah berkedip. Artinya adalah...',
    opts: ['Koneksi normal 10 Gbps', 'Loss of Signal — sinyal optik terputus atau kabel tertekuk', 'Baterai UPS penuh', 'DHCP server aktif'],
    ans: 1,
    exp: 'LOS (Loss of Signal) menandakan tidak ada cahaya optik masuk akibat kabel fiber putus/tertekuk.',
  },
  N2: {
    q: 'Standar tegangan daya PoE (IEEE 802.3af/at) yang umum disalurkan ke antena BTS/AP outdoor adalah...',
    opts: ['5V DC', '12V AC', '48V DC', '220V DC'],
    ans: 2,
    exp: 'PoE standar mengalirkan daya sekitar 48V DC bersama data melalui kabel UTP.',
  },
  N3: {
    q: 'Alat utama untuk mengecek redaman dan titik putus kabel fiber optik jarak jauh secara akurat adalah...',
    opts: ['Tang Crimping', 'OTDR (Optical Time Domain Reflectometer)', 'Solder Listrik', 'Obeng Plus'],
    ans: 1,
    exp: 'OTDR memancarkan pulsa cahaya untuk mendeteksi jarak titik putus dan nilai redaman (dB).',
  },
  N4: {
    q: 'Subnet mask /30 (255.255.255.252) yang dipakai pada link point-to-point antar tower menyediakan berapa host usable?',
    opts: ['2 host', '6 host', '14 host', '30 host'],
    ans: 0,
    exp: 'CIDR /30 memiliki 4 alamat total (1 network, 1 broadcast, 2 host usable).',
  },
  N5: {
    q: 'Untuk mencegah gangguan interferensi pada link Wi-Fi 2.4 GHz antar titik outdoor, kanal non-overlapping yang direkomendasikan adalah...',
    opts: ['Channel 2, 4, 8', 'Channel 1, 6, 11', 'Channel 3, 5, 7', 'Channel 9, 10, 12'],
    ans: 1,
    exp: 'Channel 1, 6, dan 11 tidak saling tumpang tindih pada spektrum 2.4 GHz.',
  },
  N6: {
    q: 'Perintah CLI untuk melacak hop-by-hop rute paket menuju server guna menemukan titik putus WAN adalah...',
    opts: ['ipconfig /flushdns', 'tracert / traceroute', 'mkdir', 'arp -d'],
    ans: 1,
    exp: 'tracert (Windows) atau traceroute (Linux/Cisco) menampilkan setiap router yang dilewati paket.',
  },
  N7: {
    q: 'Batas redaman sambungan (Splice Loss) hasil Fusion Splicing fiber optik yang dianggap baik adalah...',
    opts: ['≤ 0.05 dB', '2.5 dB', '8.0 dB', '15.0 dB'],
    ans: 0,
    exp: 'Sambungan inti kaca yang rapi memiliki rugi redaman sangat kecil (≤ 0.05 dB).',
  },
  N8: {
    q: 'Jaket kabel patch cord fiber optik berwarna kuning menandakan jenis fiber...',
    opts: ['Coaxial RG-59', 'UTP Cat6', 'Single-Mode Fiber Optik', 'Kabel Listrik Grounding'],
    ans: 2,
    exp: 'Standar internasional memakai warna kuning untuk kabel Single-Mode Fiber Optik.',
  },
  N9: {
    q: 'Protokol apa yang otomatis mencegah Broadcast Storm akibat loop kabel pada jaringan Switch?',
    opts: ['HTTP', 'STP (Spanning Tree Protocol)', 'FTP', 'SMTP'],
    ans: 1,
    exp: 'STP (seperti Rapid-PVST) memblokir salah satu port redundan agar tidak terjadi loop.',
  },
  N10: {
    q: 'Pada link radio microwave BTS, agar kualitas sinyal optimal wajib menjaga kondisi...',
    opts: ['Line-of-Sight (LoS) bersih tanpa penghalang', 'Kabel ditekuk 90°', 'Antena menghadap ke tanah', 'IP set ke 169.254.1.1'],
    ans: 0,
    exp: 'Gelombang microwave frekuensi tinggi membutuhkan pandangan lurus (LoS) bebas halangan.',
  },
};

const FALLBACK_Q = NODE_QUESTIONS.N1;
let modalEl = null;
let openNow = false;

function ensureStyles() {
  if (document.getElementById('nq-style')) return;
  const s = document.createElement('style');
  s.id = 'nq-style';
  s.textContent = `
    #nq-overlay {
      position: fixed; inset: 0; z-index: 65;
      display: none; align-items: center; justify-content: center; padding: 18px;
      background: rgba(4, 6, 10, 0.80); backdrop-filter: blur(12px);
      font-family: "Plus Jakarta Sans", system-ui, sans-serif; color: #f4f5f7;
    }
    #nq-overlay.open { display: flex; }
    .nq-card {
      width: min(520px, 95vw);
      background: linear-gradient(155deg, rgba(255,255,255,0.08), rgba(10,14,24,0.92));
      border: 1px solid rgba(56, 189, 248, 0.35);
      border-radius: 16px;
      padding: 22px 24px;
      box-shadow: 0 32px 80px rgba(0,0,0,0.78), inset 0 1px 0 rgba(255,255,255,0.18);
    }
    .nq-head { display: flex; justify-content: space-between; align-items: center; gap: 10px; margin-bottom: 10px; }
    .nq-kicker { font-family: "JetBrains Mono", monospace; font-size: 10.5px; color: #38bdf8; letter-spacing: 0.08em; text-transform: uppercase; }
    .nq-close { font-family: "JetBrains Mono", monospace; font-size: 11px; color: #cbd5e1; background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.16); border-radius: 6px; padding: 4px 9px; cursor: pointer; }
    .nq-node { font-family: "Chakra Petch", sans-serif; font-size: 20px; font-weight: 700; margin-bottom: 6px; }
    .nq-q { font-size: 14.5px; line-height: 1.55; color: #e2e8f0; margin-bottom: 14px; }
    .nq-opts { display: flex; flex-direction: column; gap: 8px; }
    .nq-opt {
      display: flex; align-items: center; gap: 11px; width: 100%; text-align: left;
      padding: 11px 13px; border-radius: 9px;
      background: rgba(255,255,255,0.04); border: 1px solid rgba(160,172,196,0.22);
      color: #f4f5f7; font-size: 13.5px; cursor: pointer; transition: all 0.14s;
    }
    .nq-opt:hover { border-color: #38bdf8; background: rgba(14,165,233,0.14); }
    .nq-opt.wrong { border-color: #ef4444; background: rgba(239,68,68,0.14); color: #fca5a5; }
    .nq-opt.right { border-color: #45d483; background: rgba(69,212,131,0.16); color: #86efac; }
    .nq-key { font-family: "JetBrains Mono", monospace; font-size: 11px; width: 24px; height: 24px; border-radius: 6px; border: 1px solid rgba(255,255,255,0.22); display: grid; place-items: center; flex-shrink: 0; }
    .nq-msg { display: none; margin-top: 12px; padding: 9px 12px; border-radius: 8px; font-size: 12.5px; line-height: 1.45; }
    .nq-msg.err { display: block; background: rgba(239,68,68,0.12); border-left: 3px solid #ef4444; color: #fca5a5; }
    .nq-msg.ok { display: block; background: rgba(69,212,131,0.12); border-left: 3px solid #45d483; color: #86efac; }
  `;
  document.head.appendChild(s);
}

export function isNodeQuizOpen() { return openNow; }

export function openNodeQuiz(node, { onPass, onClose, playSfx }) {
  ensureStyles();
  if (!modalEl) {
    modalEl = document.createElement('div');
    modalEl.id = 'nq-overlay';
    document.body.appendChild(modalEl);
  }
  const data = NODE_QUESTIONS[node.id] || FALLBACK_Q;
  const keys = ['A', 'B', 'C', 'D'];
  let wrongTries = 0;
  openNow = true;

  const close = () => {
    openNow = false;
    modalEl.classList.remove('open');
    if (document.activeElement?.blur) document.activeElement.blur();
    if (onClose) onClose();
  };

  modalEl.innerHTML = `
    <div class="nq-card">
      <div class="nq-head">
        <span class="nq-kicker">DIAGNOSTIK LAPANGAN · ${node.id}</span>
        <button type="button" class="nq-close" id="nq-close-btn">Tutup</button>
      </div>
      <div class="nq-node">${node.name}</div>
      <div class="nq-q">${data.q}</div>
      <div class="nq-opts">
        ${data.opts.map((opt, i) => `
          <button type="button" class="nq-opt" data-i="${i}">
            <span class="nq-key">${keys[i]}</span><span>${opt}</span>
          </button>
        `).join('')}
      </div>
      <div class="nq-msg" id="nq-msg"></div>
    </div>
  `;
  modalEl.classList.add('open');
  modalEl.querySelector('#nq-close-btn').addEventListener('click', close);

  const msgEl = modalEl.querySelector('#nq-msg');
  modalEl.querySelectorAll('.nq-opt').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.i);
      if (idx === data.ans) {
        btn.classList.add('right');
        msgEl.className = 'nq-msg ok';
        msgEl.textContent = `Benar ✓ — ${data.exp}`;
        if (playSfx) playSfx('success');
        setTimeout(() => {
          openNow = false;
          modalEl.classList.remove('open');
          if (document.activeElement?.blur) document.activeElement.blur();
          if (onPass) onPass(node, wrongTries);
        }, 900);
      } else {
        wrongTries++;
        btn.classList.add('wrong');
        msgEl.className = 'nq-msg err';
        msgEl.textContent = 'Belum tepat — coba analisis lagi gejala jaringannya!';
        if (playSfx) playSfx('error');
      }
    });
  });
}
