import type { RoleCode } from '../domain/types.ts';

export interface MindMapBranch {
  id: string;
  title: string;
  subtitle: string;
  accentHex: string;
  nodes: string[];
  targetTab: string;
}

export interface TutorialStep {
  stepNumber: number;
  title: string;
  summary: string;
  details: string[];
  tip: string;
  targetTab: string;
  targetLabel: string;
}

export type FlowchartNodeType = 'start' | 'action' | 'decision' | 'warning' | 'end';

export interface FlowchartStep {
  id: string;
  type: FlowchartNodeType;
  title: string;
  detail: string;
  yesLabel?: string;
  noLabel?: string;
}

export interface ProcessFlowchart {
  id: string;
  title: string;
  subtitle: string;
  accentHex: string;
  targetTab: string;
  targetLabel: string;
  steps: FlowchartStep[];
}

export type FaqCategory =
  | 'Akun & Password'
  | 'Pindah Tempat'
  | 'Jadwal Shift'
  | 'Absensi & Tugas Luar'
  | 'Jurnal 5 Hari'
  | 'Validasi & Nilai'
  | 'Notifikasi & Warning';

export interface FaqItem {
  id: string;
  category: FaqCategory;
  question: string;
  answer: string[];
  roles: RoleCode[];
  highlightTip?: string;
  targetTabByRole?: Partial<Record<RoleCode, string>>;
}

export interface RoleGuideSpec {
  role: RoleCode;
  roleTitle: string;
  shortTitle: string;
  tagline: string;
  primaryGoal: string;
  mindMapCenterTitle: string;
  mindMapCenterSubtitle: string;
  branches: MindMapBranch[];
  flowcharts: ProcessFlowchart[];
  tutorials: TutorialStep[];
}

export const FAQ_CATEGORIES: FaqCategory[] = [
  'Akun & Password',
  'Pindah Tempat',
  'Jadwal Shift',
  'Absensi & Tugas Luar',
  'Jurnal 5 Hari',
  'Validasi & Nilai',
  'Notifikasi & Warning',
];

export const ROLE_GUIDES: Record<RoleCode, RoleGuideSpec> = {
  siswa: {
    role: 'siswa',
    roleTitle: 'Siswa Praktik Program HITS (v1.5)',
    shortTitle: 'Siswa Praktik',
    tagline:
      'Login NIS/email, absen GPS/QR (alternatif Tugas Luar bila GPS error/offline), jurnal 5 hari setelah absensi pertama, nilai, portofolio & CV.',
    primaryGoal:
      'Menjaga keamanan akun & melengkapi Identitas/CV, mencatat absensi harian sesuai jam mulai/berakhir shift (wajib check-out agar tidak otomatis Alpa), mengisi jurnal 5 hari setelah absensi pertama kali (termasuk izin, sakit, alpa, tugas luar; jadwal libur tidak dihitung; wajib tutup jurnal saat pindah tempat), serta memantau nilai, warning, dan portofolio.',
    mindMapCenterTitle: 'Alur Praktik Siswa',
    mindMapCenterSubtitle: 'SMKN 1 Kubutambahan · HITS',
    branches: [
      {
        id: 'sis-b1',
        title: '1. Akun, CV & Presensi Harian',
        subtitle: 'Login NIS/email, radius sesuai admin & Tugas Luar',
        accentHex: '#15803D',
        targetTab: 'dashboard',
        nodes: [
          'Login menggunakan NIS atau email terdaftar; wajib ganti password default (hits2026)',
          'Lengkapi Identitas & CV agar siap menjadi Curriculum Vitae PKL',
          'Check-in/out sesuai jam mulai/berakhir shift (buka 1 jam sblm mulai), radius GPS sesuai setingan admin (dalam batas maksimal) & QR dinamis',
          'GPS error atau offline: pakai Tugas Luar + foto selfie & keterangan',
          'Wajib check-out; lupa pulang lewat hari otomatis berstatus Alpa',
        ],
      },
      {
        id: 'sis-b2',
        title: '2. Jurnal 5 Hari & Pindah Lokasi',
        subtitle: '5 hari setelah absensi pertama (libur tidak dihitung)',
        accentHex: '#B6862C',
        targetTab: 'jurnal',
        nodes: [
          'Dihitung 5 hari setelah absensi pertama kali (hadir, terlambat, tugas luar, izin, sakit & alpa tetap dihitung)',
          'Jadwal libur (Off Duty) tidak dihitung dalam 5 hari; setelah dikirim otomatis lanjut ke siklus berikutnya',
          'Jika pindah tempat praktik: wajib isi jurnal penutup lokasi lama terlebih dahulu',
          'Pop-up & notifikasi menampilkan rasio progres jurnal/absen (mis. 4/3/2/6 = dibuat/val.admin/val.guru/seharusnya)',
          'Batas tunda isi 3 hari agar tidak terkunci (buka kunci darurat maks. 3x)',
        ],
      },
      {
        id: 'sis-b3',
        title: '3. Jadwal, Kalender & Izin',
        subtitle: 'Jadwal bulanan, rekap absen & koreksi',
        accentHex: '#1D4ED8',
        targetTab: 'jadwal',
        nodes: [
          'Menu Jadwal & Lokasi menampilkan shift aktif, peta radius & slideshow Google View',
          'Menu Kalender Bulanan menampilkan warna status harian (hadir, telat, lembur, alpa)',
          'Menu Riwayat & Rekap Absen menyimpan catatan hadir dan histori koreksi',
          'Ajukan Izin (H-1), Sakit, atau Koreksi Absensi dari menu Izin & Sakit',
        ],
      },
      {
        id: 'sis-b4',
        title: '4. Nilai, Warning & Portofolio',
        subtitle: 'Hasil validasi industri & guru pembimbing',
        accentHex: '#112238',
        targetTab: 'portofolio',
        nodes: [
          'Menu Nilai & Warning menampilkan skor 4 kompetensi & bintang jurnal',
          'Tanggapi Warning dari Guru Pembimbing tepat waktu',
          'Menu Portofolio PKL merangkum absen, jurnal & nilai siap cetak',
          'Hubungi Admin Lokasi & Guru sesuai nama pada pengingat aplikasi',
        ],
      },
    ],
    flowcharts: [
      {
        id: 'sis-fc-login',
        title: 'Login, Ganti Password Default & CV',
        subtitle: 'Masuk dengan NIS atau email terdaftar dan siapkan profil CV',
        accentHex: '#112238',
        targetTab: 'cv',
        targetLabel: 'Buka Identitas & CV',
        steps: [
          {
            id: 'sl1',
            type: 'start',
            title: 'Buka Halaman Login SimaPraktik',
            detail: 'Masukkan NIS atau email terdaftar beserta kata sandi.',
          },
          {
            id: 'sl2',
            type: 'decision',
            title: 'Masih memakai password default (hits2026)?',
            detail: 'Sistem mendeteksi otomatis saat login pertama atau setelah reset oleh Super Admin.',
            yesLabel: 'Ya → Muncul layar wajib ganti kata sandi',
            noLabel: 'Tidak → Langsung masuk ke Beranda',
          },
          {
            id: 'sl3',
            type: 'action',
            title: 'Buat Kata Sandi Pribadi yang Kuat',
            detail: 'Minimal 8 karakter dengan kombinasi huruf besar, huruf kecil, dan angka.',
          },
          {
            id: 'sl4',
            type: 'decision',
            title: 'Foto Profil & 12 Identitas Wajib sudah lengkap?',
            detail: 'Selama Foto Profil Formal atau identitas wajib kosong, menu Lihat Jurnal dan Pratinjau/Unduh CV diblokir otomatis (absensi harian tetap dibuka).',
            yesLabel: 'Sudah → Jurnal, Pratinjau & Unduh CV terbuka',
            noLabel: 'Belum → Lengkapi foto, biodata & disarankan isi link media sosial',
          },
          {
            id: 'sl5',
            type: 'end',
            title: 'Akun Aktif & Siap Praktik',
            detail: 'Identitas lengkap dan tautan media sosial opsional (Instagram, TikTok, LinkedIn, lainnya) tersimpan untuk Curriculum Vitae resmi.',
          },
        ],
      },
      {
        id: 'sis-fc-absen',
        title: 'Absensi Harian & Alternatif Tugas Luar',
        subtitle: 'Alur normal GPS/QR serta solusi saat GPS error atau offline',
        accentHex: '#15803D',
        targetTab: 'dashboard',
        targetLabel: 'Buka Absen & Beranda',
        steps: [
          {
            id: 'sa1',
            type: 'start',
            title: 'Buka Menu Absen & Beranda Sesuai Jam Shift',
            detail: 'Check-in dibuka mulai 1 jam sebelum jam mulai shift masing-masing siswa; pastikan tidak sedang terkunci jurnal.',
          },
          {
            id: 'sa2',
            type: 'decision',
            title: 'GPS normal & koneksi internet aktif?',
            detail: 'Sistem mengunci lokasi 3 detik sesuai radius yang diatur admin tempat praktik (dengan batas maksimal sistem).',
            yesLabel: 'Ya → Absen normal di tempat praktik',
            noLabel: 'Tidak (GPS error/offline) → Pakai Tugas Luar',
          },
          {
            id: 'sa3',
            type: 'action',
            title: 'Absen Normal / Alternatif Tugas Luar',
            detail: 'Normal: pilih peran tugas + GPS + QR. Tugas Luar: wajib lampirkan foto selfie & keterangan kegiatan (jarak ke pusat lokasi tetap diukur bila GPS terbaca).',
          },
          {
            id: 'sa4',
            type: 'warning',
            title: 'Wajib Check-out Sebelum Berganti Hari',
            detail: 'Check-out mengikuti jam berakhir shift masing-masing siswa (dibuka 3 jam sblm s.d. 1 jam stl jam berakhir; lewat 1 jam = Lembur). Tidak check-out hingga lewat hari otomatis dihitung Alpa.',
          },
          {
            id: 'sa5',
            type: 'end',
            title: 'Kehadiran Tersimpan & Siap Divalidasi',
            detail: 'Tercatat di Riwayat & Kalender Bulanan, menunggu validasi Admin Industri lalu Guru.',
          },
        ],
      },
      {
        id: 'sis-fc-jurnal',
        title: 'Siklus Jurnal 5 Hari Praktik',
        subtitle: 'Kapan terbuka, otomatis lanjut siklus, dan aturan penguncian',
        accentHex: '#B6862C',
        targetTab: 'jurnal',
        targetLabel: 'Buka Jurnal Praktik',
        steps: [
          {
            id: 'sj1',
            type: 'start',
            title: 'Mulai dari Absensi Pertama Kali di Lokasi Aktif',
            detail: 'Sejak absensi pertama, setiap hari berikutnya tetap dihitung (hadir, terlambat, tugas luar, izin, sakit, maupun alpa).',
          },
          {
            id: 'sj2',
            type: 'decision',
            title: 'Sudah genap 5 hari (jadwal libur tidak dihitung)?',
            detail: 'Jadwal libur (Off Duty) dikecualikan dari hitungan 5 hari. Saat mencapai kelipatan ke-5, pop-up pengingat jurnal muncul.',
            yesLabel: 'Ya → Formulir jurnal terbuka',
            noLabel: 'Belum → Lanjutkan absensi harian',
          },
          {
            id: 'sj3',
            type: 'action',
            title: 'Isi & Kirim Jurnal Proses Pembelajaran 5 Hari',
            detail: 'Pilih tanggal mulai periode (+4 hari otomatis), isi kompetensi, kegiatan, hasil, refleksi & tautan bukti https://.',
          },
          {
            id: 'sj4',
            type: 'warning',
            title: 'Cek Tenggat (Maks. Tunda 3 Hari)',
            detail: 'Melewati batas tunda 3 hari mengunci absensi. Jika terkunci, hubungi Admin/Guru untuk Buka Kunci Darurat (maks. 3x).',
          },
          {
            id: 'sj5',
            type: 'end',
            title: 'Siklus Lanjut & Validasi Jurnal + Absen Sekaligus',
            detail: 'Admin Industri lalu Guru memvalidasi jurnal sekaligus memeriksa & mengesahkan kondisi absen 5 hari terakhir per harinya.',
          },
        ],
      },
      {
        id: 'sis-fc-pindah',
        title: 'Pindah Tempat Praktik',
        subtitle: 'Wajib selesaikan jurnal lokasi sebelumnya sebelum absen di lokasi baru',
        accentHex: '#1D4ED8',
        targetTab: 'jurnal',
        targetLabel: 'Buka Jurnal Praktik',
        steps: [
          {
            id: 'sp1',
            type: 'start',
            title: 'Penempatan Diubah ke Tempat Praktik Baru',
            detail: 'Perpindahan diatur oleh Guru Pembimbing atau Super Admin dan tercatat di histori.',
          },
          {
            id: 'sp2',
            type: 'decision',
            title: 'Masih ada hari praktik belum berjurnal di lokasi lama?',
            detail: 'Sistem memeriksa apakah masih ada sisa siklus yang belum ditutup di tempat praktik sebelumnya.',
            yesLabel: 'Ya → Absen di lokasi baru ditahan sementara',
            noLabel: 'Tidak → Bisa langsung absen di lokasi baru',
          },
          {
            id: 'sp3',
            type: 'action',
            title: 'Isi Jurnal Penutup Tempat Praktik Lama',
            detail: 'Buka menu Jurnal Praktik dan kirim jurnal penutup untuk hari praktik di lokasi sebelumnya.',
          },
          {
            id: 'sp4',
            type: 'action',
            title: 'Konfirmasi ke Admin Lokasi & Guru',
            detail: 'Hubungi nama Admin Tempat Praktik baru dan Guru Pembimbing sesuai pengingat sistem.',
          },
          {
            id: 'sp5',
            type: 'end',
            title: 'Absensi di Lokasi Baru Terbuka',
            detail: 'Siswa dapat mulai check-in sesuai jadwal shift & radius GPS tempat praktik baru.',
          },
        ],
      },
      {
        id: 'sis-fc-izin',
        title: 'Izin/Sakit, Nilai & Portofolio PKL',
        subtitle: 'Penanganan ketidakhadiran sah hingga cetak laporan akhir',
        accentHex: '#7C3AED',
        targetTab: 'portofolio',
        targetLabel: 'Buka Portofolio PKL',
        steps: [
          {
            id: 'si1',
            type: 'start',
            title: 'Ajukan Izin (H-1) / Sakit / Koreksi Absen',
            detail: 'Kirim melalui menu Izin & Sakit dengan alasan dan bukti yang jelas.',
          },
          {
            id: 'si2',
            type: 'action',
            title: 'Konfirmasi ke Pembimbing',
            detail: 'Ikuti pengingat aplikasi untuk menghubungi Admin Industri dan Guru Pembimbing.',
          },
          {
            id: 'si3',
            type: 'decision',
            title: 'Ada Warning atau perubahan data absensi?',
            detail: 'Periksa menu Nilai & Warning dan Riwayat & Rekap Absen.',
            yesLabel: 'Ada → Kirim tanggapan & cek catatan edit',
            noLabel: 'Tidak → Status bersih di kalender',
          },
          {
            id: 'si4',
            type: 'end',
            title: 'Pantau Nilai & Cetak Portofolio PKL',
            detail: 'Setelah divalidasi Admin & Guru, seluruh absen, jurnal & nilai tampil siap cetak di Portofolio PKL.',
          },
        ],
      },
    ],
    tutorials: [
      {
        stepNumber: 1,
        title: 'Masuk, Ganti Sandi, Unggah Foto Profil & Lengkapi CV + Media Sosial',
        summary:
          'Siswa wajib mengunggah Foto Profil Formal dan melengkapi seluruh 12 identitas wajib agar menu Lihat Jurnal serta Pratinjau/Unduh CV terbuka.',
        details: [
          'Jika masih memakai kata sandi default (hits2026) atau baru direset Super Admin, sistem langsung meminta Anda membuat kata sandi baru (minimal 8 karakter, ada huruf besar, huruf kecil, dan angka).',
          'Pengguna dengan email Google terdaftar dapat langsung memilih tombol Masuk dengan Google; akun Google baru otomatis masuk antrean persetujuan Super Admin.',
          'Buka menu Identitas & CV untuk mengunggah Foto Profil Formal dan melengkapi biodata, kontak, pendidikan, dan keahlian. Selama belum lengkap, akses Lihat Jurnal dan Pratinjau/Unduh CV diblokir otomatis (tetapi absensi harian tetap berjalan).',
          'Sangat disarankan mengisi tautan media sosial profesional Anda (Instagram, TikTok, LinkedIn, atau lainnya) di Bagian 4 Identitas & CV atau melalui tombol Profil & Kata Sandi → tab Media Sosial.',
        ],
        tip: 'Jika lupa kata sandi, hubungi Super Admin sekolah untuk reset ke hits2026 (atau gunakan akun Google yang sudah terhubung). Info versi & pembaruan tersedia di menu Tentang Aplikasi.',
        targetTab: 'cv',
        targetLabel: 'Buka Identitas & CV',
      },
      {
        stepNumber: 2,
        title: 'Cek Jadwal & Lokasi, Kalender Bulanan & Slideshow Mitra',
        summary:
          'Semua tampilan jadwal kini dipisah rapi di kelompok Jadwal & Absensi agar lebih cepat diakses.',
        details: [
          'Buka menu Jadwal & Lokasi untuk melihat shift aktif, detail tempat praktik, nama Admin Lokasi, review Google View, dan peta zona radius sesuai setingan admin (dalam batas maksimal).',
          'Gunakan tombol cepat atau menu Kalender Bulanan untuk melihat warna status kehadiran harian, dan menu Riwayat & Rekap Absen untuk melihat histori serta catatan koreksi/edit.',
        ],
        tip: 'Catat nama Admin Tempat Praktik dan Guru Pembimbing agar konfirmasi izin atau jurnal lebih cepat.',
        targetTab: 'jadwal',
        targetLabel: 'Buka Jadwal & Lokasi',
      },
      {
        stepNumber: 3,
        title: 'Absensi Harian Sesuai Jam Shift & Alternatif Tugas Luar',
        summary:
          'Lakukan presensi masuk & pulang sesuai jam mulai/berakhir shift masing-masing; gunakan Tugas Luar bila GPS error atau offline.',
        details: [
          'Di menu Absen & Beranda, konfirmasi peran tugas, kunci koordinat GPS (hitung mundur 3 detik dalam radius sesuai setingan admin lokasi dengan batas maksimal), lalu scan/input token QR Admin.',
          'Jika GPS error atau sedang offline, gunakan alternatif Tugas Luar dengan melampirkan foto selfie dan keterangan kegiatan. Bila GPS aktif, jarak ke titik pusat tempat praktik tetap dicatat otomatis.',
          'Wajib tekan Check-out saat pulang mengikuti jam berakhir shift (tersedia 3 jam sblm s.d. 1 jam stl jam berakhir shift; lewat 1 jam dihitung Lembur). Tidak absen pulang hingga lewat hari otomatis menjadi Alpa.',
        ],
        tip: 'Cek saran tombol Tugas Luar pada halaman absen saat berada di area minim sinyal atau basement hotel.',
        targetTab: 'dashboard',
        targetLabel: 'Buka Absen & Beranda',
      },
      {
        stepNumber: 4,
        title: 'Isi Jurnal 5 Hari Setelah Absensi Pertama (& Saat Pindah Lokasi)',
        summary:
          'Jurnal dibuka 5 hari setelah absensi pertama kali (jadwal libur tidak dihitung) untuk merekam proses pembelajaran selama 5 hari.',
        details: [
          'Setelah melakukan absensi pertama kali di lokasi aktif, hitungan 5 hari berjalan termasuk hari Hadir, Terlambat, Tugas Luar, Izin, Sakit, maupun Alpa. Jadwal libur (Off Duty) dikecualikan dan tidak dihitung.',
          'Setiap kelipatan 5 hari non-libur, menu Jurnal Praktik terbuka dan pop-up pengingat tampil sampai jurnal dikirim. Setelah dikirim, siklus otomatis berlanjut ke 5 hari berikutnya.',
          'Di panel notifikasi, pantau rasio dibuat/val.admin/val.guru/seharusnya (contoh 4/3/2/6 artinya 4 jurnal dibuat, 3 divalidasi admin, 2 divalidasi guru, dari 6 yang seharusnya).',
          'Jika Anda pindah tempat praktik sebelum siklus selesai, wajib isi jurnal penutup lokasi lama terlebih dahulu baru bisa absen di tempat baru. Batas tunda isi jurnal 3 hari (buka kunci darurat maks. 3x).',
        ],
        tip: 'Gunakan draf otomatis di halaman jurnal jika ingin menulis bertahap sebelum mengirim di hari ke-5.',
        targetTab: 'jurnal',
        targetLabel: 'Buka Jurnal Praktik',
      },
      {
        stepNumber: 5,
        title: 'Ajukan Izin/Sakit atau Koreksi Absensi',
        summary:
          'Pengajuan resmi mencegah status Alpa ketika berhalangan hadir atau lupa check-out.',
        details: [
          'Buka menu Izin & Sakit untuk mengirim Izin (maks. H-1), Sakit, atau Koreksi Absensi dengan bukti keterangan yang jelas.',
          'Setelah mengirim pengajuan, ikuti notifikasi pengingat untuk mengonfirmasi langsung ke Admin Tempat Praktik dan Guru Pembimbing.',
        ],
        tip: 'Cek Kalender Bulanan secara rutin agar tidak ada tanggal berwarna merah (Alpa) yang terlewat.',
        targetTab: 'izin',
        targetLabel: 'Buka Izin & Sakit',
      },
      {
        stepNumber: 6,
        title: 'Pantau Nilai, Warning & Cetak Portofolio PKL',
        summary:
          'Akses khusus Portofolio PKL memudahkan siswa mencetak rangkuman seluruh kegiatan praktik.',
        details: [
          'Menu Nilai & Warning menampilkan skor 4 kompetensi (Sikap, Disiplin, Keterampilan, Inisiatif), bintang jurnal industri & guru, serta Warning yang perlu ditanggapi.',
          'Menu Portofolio PKL menggabungkan rekap kehadiran, jurnal 5 hari, dan penilaian siap cetak untuk keperluan laporan maupun kelengkapan CV.',
        ],
        tip: 'Pastikan seluruh jurnal sudah berstatus tervalidasi ganda (Admin Industri & Guru) sebelum mencetak portofolio akhir.',
        targetTab: 'portofolio',
        targetLabel: 'Buka Portofolio PKL',
      },
    ],
  },
  admin_industri: {
    role: 'admin_industri',
    roleTitle: 'Admin Tempat Praktik / Mentor Industri (v1.5)',
    shortTitle: 'Admin Industri',
    tagline:
      'Notifikasi kuning prioritas, jadwal shift Excel lintas bulan, validasi tahap 1, penilaian kompetensi, buka kunci 3x & portofolio.',
    primaryGoal:
      'Menyusun jadwal shift bulan ini & bulan berikutnya dengan format Excel terbaru, memantau peringatan siswa belum absen/Alpa/belum jurnal, melakukan validasi tahap 1 sebelum Guru, mengelola profil & QR lokasi, serta membantu buka kunci absen darurat (maks. 3x).',
    mindMapCenterTitle: 'Kendali Admin Industri',
    mindMapCenterSubtitle: 'Jadwal, Validasi & Profil Lokasi',
    branches: [
      {
        id: 'ind-b1',
        title: '1. Operasional & Notifikasi Kuning',
        subtitle: 'Beranda, cari siswa, izin & peringatan prioritas',
        accentHex: '#B6862C',
        targetTab: 'dashboard',
        nodes: [
          'Notifikasi menampilkan counting rasio Jurnal & Absen (dibuat/val.admin/val.guru/seharusnya, mis. 4/3/2/6) dengan rincian Per Siswa, Per Guru, Per Admin & Per Tempat Praktik',
          'Nama siswa disorot warna jika belum bertugas atau belum punya jadwal',
          'Menu Cari Siswa untuk menelusuri profil siswa lokasi sendiri',
          'Verifikasi Izin, Sakit & Koreksi Absensi (setiap edit tercatat di rekap)',
        ],
      },
      {
        id: 'ind-b2',
        title: '2. Jadwal Shift & Template Excel',
        subtitle: 'Bulan jelas di sheet & siap susun bulan berikutnya',
        accentHex: '#1D4ED8',
        targetTab: 'jadwal',
        nodes: [
          'Tombol Template Excel mendukung Bulan Ini, Bulan Berikutnya & +2 Bulan',
          'Judul sheet & kolom Bulan (YYYY-MM) terisi jelas di setiap baris siswa',
          'Unggah Excel otomatis mendeteksi bulan dari isi kolom/judul file',
          'Matriks menampilkan warna peringatan untuk belum absen & Alpa (walau belum divalidasi)',
        ],
      },
      {
        id: 'ind-b3',
        title: '3. Validasi Tahap 1 & Jurnal 5 Hari',
        subtitle: 'Syarat sebelum validasi Guru & buka kunci 3x',
        accentHex: '#15803D',
        targetTab: 'validasi',
        nodes: [
          'Validasi penempatan masuk, absensi harian & nilai 4 kompetensi (1–5)',
          'Review Jurnal 5 Hari sekaligus validasi absen 5 hari terakhir lewat tabel per hari',
          'Gunakan Buka Kunci Absen (maks. 3x) bila siswa terkunci jurnal',
          'Semua perubahan data asli tercatat jelas beserta alasan pada rekap',
        ],
      },
      {
        id: 'ind-b4',
        title: '4. Portofolio & Profil Lokasi',
        subtitle: 'QR dinamis, radius sesuai setingan & Google View',
        accentHex: '#112238',
        targetTab: 'lokasi',
        nodes: [
          'Menu Portofolio Siswa untuk meninjau & mencetak rekap praktik siswa lokasi',
          'Menu Absen Terblokir untuk memantau siswa terkunci (jurnal belum dibuat/validasi >3x)',
          'Atur detail lokasi, titik GPS, radius sesuai kebutuhan lokasi (dalam batas maksimal) & QR dinamis',
          'Lengkapi Foto Profil & disarankan isi link media sosial (IG, TikTok, LinkedIn, lainnya) via Profil & Kata Sandi',
        ],
      },
    ],
    flowcharts: [
      {
        id: 'ind-fc-jadwal',
        title: 'Susun & Unggah Jadwal Shift Excel (Lintas Bulan)',
        subtitle: 'Menyiapkan jadwal bulan ini maupun bulan berikutnya dari template Excel',
        accentHex: '#1D4ED8',
        targetTab: 'jadwal',
        targetLabel: 'Buka Jadwal & Shift',
        steps: [
          {
            id: 'ij1',
            type: 'start',
            title: 'Buka Menu Jadwal & Shift → Template Excel',
            detail: 'Pastikan jam shift sudah terdaftar di tombol Daftar Shift Lokasi.',
          },
          {
            id: 'ij2',
            type: 'action',
            title: 'Pilih Bulan Target Template',
            detail: 'Pilih Bulan Ini, Bulan Berikutnya, +2 Bulan, atau bulan tertentu. File otomatis berisi judul bulan & kolom Bulan (YYYY-MM).',
          },
          {
            id: 'ij3',
            type: 'action',
            title: 'Isi Kode Shift (1=Pagi, 2=Middle, 3=Siang, 4=Libur)',
            detail: 'Sel kosong dilewati. Anda juga bisa mengubah isi kolom Bulan (YYYY-MM) langsung di Excel.',
          },
          {
            id: 'ij4',
            type: 'decision',
            title: 'Pratinjau unggahan sudah valid semua?',
            detail: 'Sistem mendeteksi bulan otomatis dari kolom/judul Excel dan menandai kode shift yang keliru.',
            yesLabel: 'Ya → Klik Terapkan Jadwal Upload',
            noLabel: 'Ada error → Perbaiki baris yang ditandai',
          },
          {
            id: 'ij5',
            type: 'end',
            title: 'Matriks Shift & Peringatan Warna Aktif',
            detail: 'Siswa belum absen sesuai jadwal & status Alpa (meski belum divalidasi) otomatis disorot warna peringatan.',
          },
        ],
      },
      {
        id: 'ind-fc-validasi',
        title: 'Validasi Tahap 1 Absensi & Nilai Kompetensi',
        subtitle: 'Pemeriksaan kehadiran, status Tugas Luar/Alpa, dan skor 1–5',
        accentHex: '#15803D',
        targetTab: 'validasi',
        targetLabel: 'Buka Validasi & Penilaian',
        steps: [
          {
            id: 'iv1',
            type: 'start',
            title: 'Cek Notifikasi Kuning & Menu Validasi',
            detail: 'Antrean menampilkan penempatan baru, absensi menunggu validasi & koreksi.',
          },
          {
            id: 'iv2',
            type: 'decision',
            title: 'Data check-in/out & bukti Tugas Luar sesuai?',
            detail: 'Periksa foto selfie, keterangan, jarak ke pusat lokasi, serta status Alpa otomatis.',
            yesLabel: 'Sesuai → Lanjut beri nilai',
            noLabel: 'Perlu edit → Ubah status + isi alasan wajib',
          },
          {
            id: 'iv3',
            type: 'action',
            title: 'Berikan Nilai 4 Kompetensi (Skala 1–5)',
            detail: 'Nilai aspek Sikap, Disiplin, Keterampilan, dan Inisiatif siswa.',
          },
          {
            id: 'iv4',
            type: 'end',
            title: 'Tervalidasi Tahap 1 & Tercatat di Rekap',
            detail: 'Siap dilanjutkan validasi tahap 2 oleh Guru Pembimbing; setiap edit data asli terekam di riwayat.',
          },
        ],
      },
      {
        id: 'ind-fc-jurnal',
        title: 'Validasi Jurnal & Absen 5 Hari Sekaligus',
        subtitle: 'Satu langkah validasi bintang jurnal sekaligus absensi 5 hari terakhir per hari',
        accentHex: '#B6862C',
        targetTab: 'jurnal',
        targetLabel: 'Buka Jurnal & Rekap',
        steps: [
          {
            id: 'ijr1',
            type: 'start',
            title: 'Terima Notifikasi Kuning Jurnal Masuk',
            detail: 'Buka menu Jurnal & Rekap untuk melihat jurnal periode 5 hari yang berstatus Submitted.',
          },
          {
            id: 'ijr2',
            type: 'action',
            title: 'Periksa Jurnal & Tabel Absen 5 Hari Per Hari',
            detail: 'Tinjau refleksi, bukti https://, serta ringkasan kondisi absen 5 hari terakhir (Hadir, Tugas Luar, Izin/Sakit, Alpa, Libur) di dalam kartu jurnal.',
          },
          {
            id: 'ijr3',
            type: 'action',
            title: 'Centang Absen, Pilih Skor Default & Beri Bintang',
            detail: 'Baris absen yang menunggu validasi tercentang otomatis. Pilih skor kompetensi default (1–5) dan bintang jurnal 1–5 lalu simpan sekaligus.',
          },
          {
            id: 'ijr4',
            type: 'decision',
            title: 'Siswa terkunci absen karena terlambat jurnal?',
            detail: 'Tombol Buka Kunci Absen muncul di Dashboard / tabel penempatan.',
            yesLabel: 'Ya → Buka kunci sementara (kuota maks. 3x)',
            noLabel: 'Tidak → Validasi selesai',
          },
          {
            id: 'ijr5',
            type: 'end',
            title: 'Jurnal & Absen Tervalidasi Industri Sekaligus',
            detail: 'Siap dilanjutkan validasi tahap 2 oleh Guru Pembimbing dalam satu tampilan tabel 5 hari.',
          },
        ],
      },
      {
        id: 'ind-fc-lokasi',
        title: 'Kelola Profil Lokasi, QR Dinamis & Portofolio',
        subtitle: 'Pengaturan radius sesuai setingan admin, Google View & laporan mitra',
        accentHex: '#112238',
        targetTab: 'lokasi',
        targetLabel: 'Buka Profil & QR Lokasi',
        steps: [
          {
            id: 'il1',
            type: 'start',
            title: 'Buka Menu Profil, QR & Rekap Lokasi',
            detail: 'Seluruh data terisolasi hanya untuk tempat praktik Anda.',
          },
          {
            id: 'il2',
            type: 'action',
            title: 'Perbarui Koordinat GPS, Radius & Google View',
            detail: 'Sesuaikan radius absensi dengan area lokasi Anda (tidak melebihi batas maksimal sistem) serta isi tautan foto, rating & ulasan Google.',
          },
          {
            id: 'il3',
            type: 'action',
            title: 'Bagikan Token QR Dinamis untuk Presensi',
            detail: 'Gunakan QR terbaru saat siswa check-in/out normal di tempat praktik.',
          },
          {
            id: 'il4',
            type: 'end',
            title: 'Cetak Portofolio & Ekspor Rekap CSV',
            detail: 'Gunakan menu Portofolio Siswa dan tombol Ekspor CSV untuk dokumentasi HRD.',
          },
        ],
      },
    ],
    tutorials: [
      {
        stepNumber: 1,
        title: 'Pantau Notifikasi Kuning & Sorotan Nama Siswa',
        summary:
          'Beranda Lokasi memprioritaskan peringatan paling mendesak agar tidak ada siswa terlewat.',
        details: [
          'Notifikasi berwarna kuning menampilkan daftar jurnal belum divalidasi, penilaian absensi tertunda, serta siswa yang belum membuat jurnal lengkap dengan rasio dibuat/val.admin/val.guru/seharusnya (contoh 4/3/2/6).',
          'Klik panel rincian counting di bawah notifikasi untuk memantau perbandingan jumlah belum dibuat/belum divalidasi secara Per Siswa, Per Guru, Per Admin, dan Per Tempat Praktik.',
          'Nama siswa disorot warna peringatan apabila belum bertugas atau belum memiliki jadwal aktif sehingga bisa segera ditindaklanjuti.',
        ],
        tip: 'Gunakan menu Cari Siswa untuk menemukan profil, kontak, dan rekap satu siswa secara instan.',
        targetTab: 'dashboard',
        targetLabel: 'Buka Beranda Lokasi',
      },
      {
        stepNumber: 2,
        title: 'Susun Jadwal Shift Bulan Ini & Bulan Berikutnya via Excel',
        summary:
          'Template Excel kini mencantumkan bulan/tahun dengan jelas sehingga jadwal bulan berikutnya bisa disusun kapan saja.',
        details: [
          'Buka menu Jadwal & Shift, pastikan jam shift sudah terdaftar di Daftar Shift Lokasi, lalu klik Template Excel.',
          'Pilih Bulan Ini, Bulan Berikutnya, +2 Bulan, atau bulan target lain. File hasil unduhan berisi judul bulan, nama sheet Jadwal YYYY-MM, dan kolom Bulan (YYYY-MM) di setiap baris siswa.',
          'Saat mengunggah, sistem otomatis mendeteksi bulan dari isi kolom/judul Excel. Di tampilan matriks, warna peringatan menandai siswa belum mulai absen sesuai jadwal & status Alpa walau belum divalidasi.',
        ],
        tip: 'Perubahan/tukar shift oleh admin selalu tercatat pada riwayat perubahan beserta alasannya.',
        targetTab: 'jadwal',
        targetLabel: 'Buka Jadwal & Shift',
      },
      {
        stepNumber: 3,
        title: 'Validasi Tahap 1 Absensi & Beri Nilai 4 Kompetensi (1–5)',
        summary:
          'Admin Industri memvalidasi terlebih dahulu sebelum Guru Pembimbing melakukan validasi tahap kedua.',
        details: [
          'Buka menu Validasi & Penilaian untuk mengonfirmasi penempatan baru, memeriksa check-in/out, bukti selfie Tugas Luar (GPS error/offline), serta status Alpa otomatis.',
          'Klik Validasi & Nilai untuk memberikan skor Sikap, Disiplin, Keterampilan, dan Inisiatif. Setiap edit data asli wajib disertai alasan dan tampil di rekap.',
        ],
        tip: 'Siswa di lokasi lain tidak ditampilkan di akun Anda untuk menjaga privasi lintas mitra.',
        targetTab: 'validasi',
        targetLabel: 'Buka Validasi & Penilaian',
      },
      {
        stepNumber: 4,
        title: 'Validasi Jurnal & Absen 5 Hari Sekaligus (Buka Kunci Maks. 3x)',
        summary:
          'Percepat validasi dengan memeriksa jurnal sekaligus memvalidasi kondisi absen 5 hari terakhir dalam satu tabel per hari.',
        details: [
          'Di menu Jurnal & Rekap, setiap kartu jurnal menampilkan tabel kondisi absen selama 5 hari terakhir (Hadir, Tugas Luar, Izin/Sakit, Alpa, dan jadwal Libur).',
          'Centang baris absen yang siap divalidasi (otomatis tercentang), tentukan skor kompetensi default (1–5) dan bintang jurnal 1–5, lalu tekan Simpan & Validasi untuk menyelesaikan jurnal dan absen sekaligus.',
          'Tinjau jurnal paling lambat 3 hari setelah siswa mengirim. Jika siswa terkunci karena keterlambatan jurnal/validasi, gunakan Buka Kunci Absen (maks. 3x per siswa).',
        ],
        tip: 'Gunakan menu Validasi & Penilaian jika ada absensi tertentu yang perlu diubah status/skornya secara terpisah disertai alasan.',
        targetTab: 'jurnal',
        targetLabel: 'Buka Jurnal & Rekap',
      },
      {
        stepNumber: 5,
        title: 'Verifikasi Izin, Absen Terblokir, Profil Pribadi & QR Lokasi',
        summary:
          'Kelola kehadiran tidak masuk, pantau blokir absen, lengkapi foto profil/media sosial, dan jaga akurasi titik GPS & Google View.',
        details: [
          'Buka menu Izin & Sakit untuk memproses permohonan siswa, serta menu Absen Terblokir untuk memantau & membuka kunci absen siswa yang terkunci karena jurnal belum dibuat/belum divalidasi lebih dari 3x.',
          'Baris absensi yang diubah oleh Admin ditandai warna ungu lembut beserta lencana keterangan perubahan agar mudah dibedakan secara visual.',
          'Klik Profil & Kata Sandi di sudut bilah samping untuk mengunggah Foto Profil dan sangat disarankan menambahkan tautan media sosial (Instagram, TikTok, LinkedIn, atau lainnya).',
          'Buka menu Portofolio Siswa untuk mencetak rangkuman praktik siswa, dan menu Profil, QR & Rekap Lokasi untuk memperbarui GPS & radius lokasi (sesuai setingan admin dalam batas maksimal), Google View, QR dinamis, serta ekspor CSV.',
        ],
        tip: 'Foto & rating Google View yang valid langsung muncul di slideshow dashboard dan halaman login.',
        targetTab: 'lokasi',
        targetLabel: 'Buka Profil & QR Lokasi',
      },
    ],
  },
  guru: {
    role: 'guru',
    roleTitle: 'Guru Pembimbing Program HITS (v1.5)',
    shortTitle: 'Guru Pembimbing',
    tagline:
      'Monitoring prioritas, penempatan & jadwal lintas bulan, kunjungan + rubrik 1–5, validasi tahap 2, warning & portofolio.',
    primaryGoal:
      'Mendaftarkan & menempatkan siswa bimbingan, menindaklanjuti notifikasi kuning & sorotan nama siswa, melaksanakan kunjungan industri (rubrik 1–5), memvalidasi absen & jurnal pasca-industri, mengelola Warning Center, dan mencetak portofolio.',
    mindMapCenterTitle: 'Supervisi Guru Pembimbing',
    mindMapCenterSubtitle: 'Monitoring & Validasi Tahap 2',
    branches: [
      {
        id: 'gru-b1',
        title: '1. Monitoring & Warning Center',
        subtitle: 'Notifikasi kuning, cari siswa & Alpa otomatis',
        accentHex: '#B91C1C',
        targetTab: 'warning',
        nodes: [
          'Notifikasi kuning & counting rasio (mis. 4/3/2/6) dengan tab Per Siswa, Per Guru, Per Admin & Per Tempat Praktik, plus menu Absen Terblokir (>3x)',
          'Sorotan warna nama siswa yang belum bertugas / belum punya jadwal',
          'Pindai Warning Otomatis & tindak lanjuti klarifikasi siswa',
          'Cari Siswa cepat untuk melihat status lengkap & link media sosial siswa',
        ],
      },
      {
        id: 'gru-b2',
        title: '2. Penempatan, Jadwal & Kunjungan',
        subtitle: 'Template Excel bulan berikutnya & rubrik 1–5',
        accentHex: '#15803D',
        targetTab: 'jadwal',
        nodes: [
          'Klaim/tarik siswa bimbingan & tempatkan satuan/masal ke mitra',
          'Pindah lokasi mewajibkan siswa menutup jurnal di tempat sebelumnya',
          'Template Excel jadwal shift mendukung Bulan Berikutnya & kolom Bulan (YYYY-MM)',
          'Kunjungan Industri wajib: foto/dokumen + rubrik observasi 1–5 seluruh siswa',
        ],
      },
      {
        id: 'gru-b3',
        title: '3. Validasi Tahap 2 & Jurnal 5 Hari',
        subtitle: 'Pasca-industri & batas tunda 3 jurnal',
        accentHex: '#B6862C',
        targetTab: 'jurnal',
        nodes: [
          'Validasi jurnal & absen 5 hari sekaligus lewat tabel per hari pasca-Admin Industri',
          'Menunda validasi Guru > 3 jurnal dapat mengunci absensi siswa',
          'Beri Bintang Guru 1–5 & catatan pembinaan',
          'Tersedia Buka Kunci Absen darurat (maks. 3x per siswa)',
        ],
      },
      {
        id: 'gru-b4',
        title: '4. Rekap, Nilai & Portofolio',
        subtitle: 'Kalender warna, histori edit & cetak resmi',
        accentHex: '#1D4ED8',
        targetTab: 'portofolio',
        nodes: [
          'Rekap Absen & Kalender menampilkan warna peringatan & histori edit data asli',
          'Nilai & Perkembangan memantau skor 4 kompetensi & bintang jurnal',
          'Portofolio Siswa siap cetak untuk evaluasi akhir sekolah',
          'Verifikasi Izin, Sakit & Koreksi Absensi siswa bimbingan',
        ],
      },
    ],
    flowcharts: [
      {
        id: 'gru-fc-penempatan',
        title: 'Penempatan, Pindah Lokasi & Jadwal Lintas Bulan',
        subtitle: 'Mengelola siswa bimbingan hingga penjadwalan shift bulan berikutnya',
        accentHex: '#1D4ED8',
        targetTab: 'jadwal',
        targetLabel: 'Buka Penempatan & Jadwal',
        steps: [
          {
            id: 'gp1',
            type: 'start',
            title: 'Klaim / Cek Siswa Bimbingan',
            detail: 'Periksa sorotan nama berwarna di Beranda untuk siswa belum bertugas atau belum punya jadwal.',
          },
          {
            id: 'gp2',
            type: 'action',
            title: 'Tempatkan / Pindahkan Siswa ke Mitra',
            detail: 'Simpan penempatan satuan atau masal; pengingat otomatis menyebut nama Admin Lokasi & Guru.',
          },
          {
            id: 'gp3',
            type: 'warning',
            title: 'Jika Pindah Tempat Praktik',
            detail: 'Ingatkan siswa mengirim jurnal penutup di lokasi lama terlebih dahulu agar absen di lokasi baru terbuka.',
          },
          {
            id: 'gp4',
            type: 'action',
            title: 'Susun Jadwal via Template Excel Bulan Berikutnya',
            detail: 'Unduh template dengan memilih Bulan Ini / Bulan Berikutnya; kolom Bulan (YYYY-MM) terisi jelas.',
          },
          {
            id: 'gp5',
            type: 'end',
            title: 'Jadwal Aktif & Termonitor di Matriks',
            detail: 'Warna peringatan otomatis menandai siswa belum absen sesuai jadwal atau Alpa.',
          },
        ],
      },
      {
        id: 'gru-fc-kunjungan',
        title: 'Kunjungan Industri & Rubrik Observasi (1–5)',
        subtitle: 'Wajib dokumentasi kunjungan dan penilaian langsung seluruh siswa',
        accentHex: '#15803D',
        targetTab: 'kunjungan',
        targetLabel: 'Buka Kunjungan Industri',
        steps: [
          {
            id: 'gk1',
            type: 'start',
            title: 'Kunjungi Lokasi Praktik Mitra',
            detail: 'Lakukan wawancara umum bersama Admin Tempat Praktik dan observasi siswa.',
          },
          {
            id: 'gk2',
            type: 'action',
            title: 'Isi Form Kunjungan & Unggah Bukti',
            detail: 'Catat deskripsi kegiatan, kendala, catatan pembinaan, dan unggah foto/dokumen kunjungan.',
          },
          {
            id: 'gk3',
            type: 'action',
            title: 'Isi Tabel Observasi Semua Siswa Aktif (1–5)',
            detail: 'Nilai Kedisiplinan, Sikap & Etika, Inisiatif & Belajar, serta Kesesuaian Kinerja.',
          },
          {
            id: 'gk4',
            type: 'end',
            title: 'Laporan Kunjungan Tersimpan',
            detail: 'Pengingat kunjungan di Beranda Monitoring otomatis selesai.',
          },
        ],
      },
      {
        id: 'gru-fc-validasi',
        title: 'Validasi Tahap 2 Jurnal & Absen 5 Hari Sekaligus',
        subtitle: 'Pengesahan jurnal dan absen 5 hari terakhir dalam satu klik pasca-industri',
        accentHex: '#B6862C',
        targetTab: 'jurnal',
        targetLabel: 'Buka Validasi & Rekap Jurnal',
        steps: [
          {
            id: 'gv1',
            type: 'start',
            title: 'Cek Notifikasi Kuning Validasi Tertunda',
            detail: 'Lencana angka pada menu Jurnal menunjukkan jurnal siap validasi Guru.',
          },
          {
            id: 'gv2',
            type: 'decision',
            title: 'Sudah divalidasi Admin Tempat Praktik?',
            detail: 'Validasi Guru bersifat berjenjang dan hanya terbuka setelah tahap 1 selesai.',
            yesLabel: 'Ya → Periksa jurnal & tabel absen 5 hari',
            noLabel: 'Belum → Ingatkan Admin Industri terkait',
          },
          {
            id: 'gv3',
            type: 'action',
            title: 'Sahkan Jurnal & Absen Sekaligus',
            detail: 'Absen yang sudah divalidasi Admin tercentang otomatis di tabel per hari. Beri Bintang Guru (1–5) & catatan lalu tekan Simpan & Sah.',
          },
          {
            id: 'gv4',
            type: 'warning',
            title: 'Cek Batas Tunda > 3 Jurnal',
            detail: 'Jika validasi Guru tertunda lebih dari 3 jurnal, absensi siswa akan terkunci hingga diselesaikan (Buka Kunci darurat maks. 3x).',
          },
          {
            id: 'gv5',
            type: 'end',
            title: 'Validasi Ganda Lengkap & Masuk Portofolio',
            detail: 'Jurnal dan seluruh absensi 5 hari terkait tampil lengkap pada Rekap Cetak & Portofolio Siswa.',
          },
        ],
      },
      {
        id: 'gru-fc-warning',
        title: 'Warning Center, Izin/Koreksi & Rekap Edit',
        subtitle: 'Penanganan dini pelanggaran kehadiran hingga laporan akhir',
        accentHex: '#B91C1C',
        targetTab: 'warning',
        targetLabel: 'Buka Warning Center',
        steps: [
          {
            id: 'gw1',
            type: 'start',
            title: 'Jalankan Pindai Warning Otomatis',
            detail: 'Mendeteksi keterlambatan berulang, Alpa lupa check-out, dan jurnal tertunda.',
          },
          {
            id: 'gw2',
            type: 'action',
            title: 'Terbitkan / Pantau Warning Manual',
            detail: 'Kirim catatan pembinaan; siswa menanggapi langsung dari menu Nilai & Warning.',
          },
          {
            id: 'gw3',
            type: 'action',
            title: 'Periksa Rekap Absen, Kalender & Histori Edit',
            detail: 'Selesaikan antrean Izin/Sakit & Koreksi serta cek jejak perubahan data asli di Rekap.',
          },
          {
            id: 'gw4',
            type: 'end',
            title: 'Status Resolved & Unduh Portofolio/CSV',
            detail: 'Seluruh dokumentasi bimbingan siap digunakan untuk pelaporan sekolah.',
          },
        ],
      },
    ],
    tutorials: [
      {
        stepNumber: 1,
        title: 'Tindak Lanjuti Notifikasi Kuning, Absen Terblokir & Profil Guru',
        summary:
          'Beranda Monitoring langsung menyorot kondisi paling mendesak dari seluruh siswa bimbingan dan mengingatkan kelengkapan profil guru.',
        details: [
          'Notifikasi kuning menampilkan counting rasio Jurnal & Absen (dibuat/val.admin/val.guru/seharusnya, contoh 4/3/2/6) serta rincian Per Siswa, Per Guru, Per Admin, dan Per Tempat Praktik. Gunakan menu Absen Terblokir untuk menangani siswa yang terkunci karena jurnal >3x.',
          'Nama siswa diberi sorotan warna khusus jika belum bertugas atau belum memiliki jadwal aktif; absensi yang diubah oleh Admin ditandai warna ungu lembut beserta keterangan perubahan.',
          'Klik Profil & Kata Sandi untuk mengunggah Foto Profil dan sangat disarankan mengisi link media sosial (Instagram, TikTok, LinkedIn, atau lainnya).',
        ],
        tip: 'Gunakan menu Cari Siswa untuk meninjau detail satu siswa (termasuk link media sosialnya) lintas tab secara cepat.',
        targetTab: 'dashboard',
        targetLabel: 'Buka Beranda Monitoring',
      },
      {
        stepNumber: 2,
        title: 'Kelola Penempatan, Pindah Lokasi & Jadwal Shift Excel',
        summary:
          'Tempatkan siswa satuan/masal dan susun jadwal bulan berikutnya lebih awal tanpa menunggu akhir bulan.',
        details: [
          'Gunakan menu Penempatan & Jadwal untuk menempatkan atau memindahkan siswa. Bila pindah tempat, ingatkan siswa menutup jurnal lokasi lama dulu.',
          'Saat mengunduh Template Excel, pilih Bulan Ini, Bulan Berikutnya, atau +2 Bulan. Matriks shift otomatis memberi warna peringatan untuk siswa belum absen & Alpa.',
        ],
        tip: 'Setiap perubahan penempatan dan jadwal selalu tercatat dalam riwayat ditandai.',
        targetTab: 'jadwal',
        targetLabel: 'Buka Penempatan & Jadwal',
      },
      {
        stepNumber: 3,
        title: 'Laksanakan Kunjungan Industri & Rubrik Observasi (1–5)',
        summary:
          'Wajib melakukan kunjungan lapangan minimal 1 kali ke lokasi mitra beserta penilaian seluruh siswa.',
        details: [
          'Buka menu Kunjungan Industri, unggah bukti foto/dokumen kunjungan, serta isi deskripsi, kendala, dan wawancara umum bersama Admin.',
          'Isi dropdown nilai 1–5 pada tabel observasi untuk Kedisiplinan, Sikap & Etika, Inisiatif & Belajar, serta Kesesuaian Kinerja.',
        ],
        tip: 'Pengingat kunjungan di Beranda Monitoring otomatis hilang setelah laporan pertama tersimpan.',
        targetTab: 'kunjungan',
        targetLabel: 'Buka Kunjungan Industri',
      },
      {
        stepNumber: 4,
        title: 'Validasi Tahap 2 Jurnal & Absen 5 Hari Sekaligus',
        summary:
          'Validasi Guru dilakukan pasca-Admin Industri; absensi 5 hari terakhir dapat langsung disahkan dari dalam kartu jurnal.',
        details: [
          'Di menu Validasi & Rekap Jurnal, tinjau jurnal sekaligus tabel kondisi absen per hari selama 5 hari terakhir (Hadir, Tugas Luar, Izin/Sakit, Alpa, Libur).',
          'Baris absen yang sudah divalidasi Admin Industri tercentang otomatis. Beri Bintang Guru (1–5) & catatan lalu tekan Simpan & Sah untuk mengesahkan jurnal dan absen sekaligus.',
          'Penundaan lebih dari 3 jurnal dapat mengunci absen siswa. Gunakan menu Rekap Absen & Kalender jika perlu meninjau histori edit data asli atau memproses Izin/Koreksi.',
        ],
        tip: 'Buka Kunci Absen darurat tersedia maksimal 3x per siswa apabila terjadi kendala teknis.',
        targetTab: 'jurnal',
        targetLabel: 'Buka Validasi & Rekap Jurnal',
      },
      {
        stepNumber: 5,
        title: 'Kelola Warning Center, Nilai & Portofolio Siswa',
        summary:
          'Pastikan seluruh siswa bimbingan terpantau hingga penyusunan laporan akhir.',
        details: [
          'Gunakan menu Warning Center untuk pemindaian otomatis, warning manual, dan penutupan kasus yang sudah diklarifikasi siswa.',
          'Buka menu Nilai & Perkembangan untuk grafik kompetensi serta menu Portofolio Siswa untuk mencetak rangkuman resmi.',
        ],
        tip: 'Periksa kalender berwarna tiap bulan agar keterlambatan/Alpa dapat dibina lebih awal.',
        targetTab: 'portofolio',
        targetLabel: 'Buka Portofolio Siswa',
      },
    ],
  },
  super_admin: {
    role: 'super_admin',
    roleTitle: 'Super Admin Sekolah (v1.5)',
    shortTitle: 'Super Admin',
    tagline:
      'Kontrol akun & reset sandi, master lokasi/penempatan/jadwal Excel lintas bulan, pengawasan data, audit edit & backup tahunan.',
    primaryGoal:
      'Mengendalikan keamanan & reset kata sandi pengguna, memantau notifikasi kuning lintas sekolah, mengelola master lokasi GPS + Google View + jadwal shift bulan berikutnya, mengawasi validasi/buka kunci 3x, serta menjaga Audit Trail dan backup tahun ajaran.',
    mindMapCenterTitle: 'Control Center Super Admin',
    mindMapCenterSubtitle: 'Tata Kelola, Audit & Keamanan',
    branches: [
      {
        id: 'sup-b1',
        title: '1. Pengguna, Approval & Reset Sandi',
        subtitle: 'Registrasi masal CSV & simulasi peran',
        accentHex: '#112238',
        targetTab: 'users',
        nodes: [
          'Setujui pendaftaran baru, registrasi masal (CSV) & ekspor kredensial',
          'Reset sandi pengguna lupa password → kembali ke hits2026 (wajib ganti)',
          'Edit profil, bekukan, aktifkan, atau hapus akun',
          'Mode Simulasi Peran Uji Coba eksklusif di bilah samping',
        ],
      },
      {
        id: 'sup-b2',
        title: '2. Lokasi, Penempatan & Jadwal Excel',
        subtitle: 'Radius sesuai setingan, Google View & bulan berikutnya',
        accentHex: '#15803D',
        targetTab: 'penempatan',
        nodes: [
          'Kelola master lokasi, radius sesuai setingan admin (dalam batas maksimal), QR dinamis & Google View',
          'Penempatan satuan/masal, konfirmasi validasi & Buka Kunci Absen (maks. 3x)',
          'Template Excel jadwal shift mendukung Bulan Berikutnya & kolom Bulan (YYYY-MM)',
          'Sorotan warna nama siswa belum bertugas / belum ada jadwal',
        ],
      },
      {
        id: 'sup-b3',
        title: '3. Data Praktik & Portofolio',
        subtitle: 'Absensi, jurnal 5 hari, nilai & cetak',
        accentHex: '#B6862C',
        targetTab: 'jurnal',
        nodes: [
          'Notifikasi kuning lintas sekolah untuk jurnal, validasi & penilaian tertunda',
          'Pantau absensi sesuai jam mulai/berakhir shift, Tugas Luar offline/GPS error & Alpa otomatis',
          'Edit/koreksi operasional dengan pencatatan alasan wajib',
          'Akses menu Portofolio Siswa & Cari Siswa terpusat',
        ],
      },
      {
        id: 'sup-b4',
        title: '4. Audit Trail & Pengaturan Sistem',
        subtitle: 'Jejak edit Sebelum–Sesudah & backup',
        accentHex: '#1D4ED8',
        targetTab: 'audit',
        nodes: [
          'Audit Trail menampilkan setiap perubahan data asli, reset sandi & buka kunci',
          'Pantau riwayat percobaan login gagal & histori ditandai',
          'Atur toleransi keterlambatan, ambang warning & aturan QR dinamis',
          'Backup tahun ajaran (JSON/CSV), pulihkan snapshot & mode arsip',
        ],
      },
    ],
    flowcharts: [
      {
        id: 'sup-fc-password',
        title: 'Approval Akun & Prosedur Lupa Password',
        subtitle: 'Pemulihan akses aman untuk siswa, guru, maupun admin industri',
        accentHex: '#112238',
        targetTab: 'users',
        targetLabel: 'Buka User & Approval',
        steps: [
          {
            id: 'ua1',
            type: 'start',
            title: 'Terima Permintaan Lupa Password / Akun Baru',
            detail: 'Verifikasi identitas pengguna (nama, NIS/email, dan peran) sebelum bertindak.',
          },
          {
            id: 'ua2',
            type: 'action',
            title: 'Buka Menu User & Approval → Reset Sandi',
            detail: 'Tekan tombol Reset Sandi pada baris pengguna yang bersangkutan.',
          },
          {
            id: 'ua3',
            type: 'action',
            title: 'Sandi Direset ke hits2026 & Flag Wajib Ganti Aktif',
            detail: 'Tindakan reset langsung tercatat di Audit Trail & Login.',
          },
          {
            id: 'ua4',
            type: 'end',
            title: 'Pengguna Login & Wajib Membuat Sandi Baru',
            detail: 'Saat siswa login memakai hits2026, modal wajib ganti sandi otomatis muncul sebelum akses fitur.',
          },
        ],
      },
      {
        id: 'sup-fc-jadwal',
        title: 'Master Lokasi, Penempatan & Jadwal Excel',
        subtitle: 'Integrasi GPS, penempatan masal, dan unggah jadwal bulan berikutnya',
        accentHex: '#15803D',
        targetTab: 'penempatan',
        targetLabel: 'Buka Lokasi & Penempatan',
        steps: [
          {
            id: 'uj1',
            type: 'start',
            title: 'Pastikan Lokasi GPS & Shift Terdaftar',
            detail: 'Atur titik pusat, radius sesuai kondisi lokasi (dalam batas maksimal sistem), Google View, serta Daftar Shift Lokasi.',
          },
          {
            id: 'uj2',
            type: 'action',
            title: 'Tempatkan Siswa Satuan atau Masal',
            detail: 'Gunakan tabel centang penempatan dan konfirmasi status Menunggu Validasi Admin.',
          },
          {
            id: 'uj3',
            type: 'action',
            title: 'Unduh & Unggah Template Excel Jadwal Shift',
            detail: 'Pilih bulan target (termasuk Bulan Berikutnya); kolom Bulan (YYYY-MM) terdeteksi otomatis.',
          },
          {
            id: 'uj4',
            type: 'end',
            title: 'Jadwal Aktif & Peringatan Matriks Sinkron',
            detail: 'Siswa tanpa jadwal, belum absen, dan Alpa langsung terpantau dengan warna peringatan.',
          },
        ],
      },
      {
        id: 'sup-fc-data',
        title: 'Pengawasan Jurnal, Pindah Tempat & Buka Kunci',
        subtitle: 'Penanganan kendala validasi berjenjang dan perpindahan lintas lokasi',
        accentHex: '#B6862C',
        targetTab: 'jurnal',
        targetLabel: 'Buka Data Praktik',
        steps: [
          {
            id: 'ud1',
            type: 'start',
            title: 'Tinjau Notifikasi Kuning di Control Center',
            detail: 'Lihat ringkasan jurnal belum dibuat, validasi tertunda, dan penilaian tertunda lintas sekolah.',
          },
          {
            id: 'ud2',
            type: 'decision',
            title: 'Ada siswa terkunci absen (jurnal/pindah lokasi)?',
            detail: 'Periksa apakah karena belum isi jurnal penutup lokasi lama atau tunda >3 hari/validasi.',
            yesLabel: 'Ya → Arahkan isi jurnal / pakai Buka Kunci (maks. 3x)',
            noLabel: 'Tidak → Pantau progres normal',
          },
          {
            id: 'ud3',
            type: 'action',
            title: 'Koreksi Data Operasional Jika Diperlukan',
            detail: 'Setiap perubahan absensi, jurnal, atau nilai wajib menyertakan alasan resmi.',
          },
          {
            id: 'ud4',
            type: 'end',
            title: 'Data Sinkron & Siap Cetak di Portofolio',
            detail: 'Seluruh perubahan langsung tercatat untuk transparansi audit.',
          },
        ],
      },
      {
        id: 'sup-fc-audit',
        title: 'Audit Trail & Backup Tahun Ajaran',
        subtitle: 'Pengamanan rekam jejak perubahan data dan cadangan tahunan',
        accentHex: '#1D4ED8',
        targetTab: 'audit',
        targetLabel: 'Buka Audit Trail & Login',
        steps: [
          {
            id: 'uau1',
            type: 'start',
            title: 'Buka Menu Audit Trail & Login',
            detail: 'Filter berdasarkan modul, pelaku, atau kategori Histori Ditandai.',
          },
          {
            id: 'uau2',
            type: 'action',
            title: 'Tinjau Perbandingan Sebelum–Sesudah',
            detail: 'Pastikan setiap edit data asli, tukar shift, pindah lokasi, reset sandi & buka kunci beralasan jelas.',
          },
          {
            id: 'uau3',
            type: 'action',
            title: 'Buka Pengaturan Sistem → Backup Tahun Ajaran',
            detail: 'Unduh arsip JSON/CSV sebelum pergantian gelombang PKL atau reset data demo.',
          },
          {
            id: 'uau4',
            type: 'end',
            title: 'Sistem Aman, Terdokumentasi & Siap Arsip',
            detail: 'Snapshot backup dapat dipulihkan kembali atau dipantau dalam mode Read-Only.',
          },
        ],
      },
    ],
    tutorials: [
      {
        stepNumber: 1,
        title: 'Kelola Pengguna, Approval & Reset Lupa Password',
        summary:
          'Atur seluruh akun Siswa, Guru, dan Admin Industri serta bantu pemulihan akses ketika pengguna lupa sandi.',
        details: [
          'Buka menu User & Approval untuk menyetujui pendaftar baru, registrasi masal (CSV), edit profil, bekukan/aktifkan, atau hapus akun.',
          'Jika ada pengguna lupa password, tekan tombol Reset Sandi agar sandi kembali ke hits2026. Akun siswa otomatis diwajibkan mengganti sandi saat login berikutnya.',
        ],
        tip: 'Mode Simulasi Peran Uji Coba di bilah samping membantu Anda meninjau tampilan Siswa, Guru, dan Admin Industri.',
        targetTab: 'users',
        targetLabel: 'Buka User & Approval',
      },
      {
        stepNumber: 2,
        title: 'Pantau Pop-Up Urgen, Absen Terblokir & Profil Admin di Control Center',
        summary:
          'Lihat seluruh peringatan mendesak sekolah pada posisi paling atas dasbor dan pantau siswa yang absensinya terblokir.',
        details: [
          'Control Center menampilkan pop-up peringatan urgen dan menempatkan panel notifikasi di bagian paling atas untuk permintaan koreksi, izin/sakit, jurnal belum dibuat, serta validasi/penilaian tertunda.',
          'Panel counting rasio menampilkan perbandingan dibuat/val.admin/val.guru/seharusnya (contoh 4/3/2/6) untuk Jurnal dan Absen beserta tab rincian Per Siswa, Per Guru, Per Admin, dan Per Tempat Praktik.',
          'Gunakan menu Absen Terblokir untuk memantau seluruh siswa yang terkunci karena belum membuat atau belum divalidasi jurnal lebih dari 3x. Absensi yang diubah oleh Admin tampil dengan warna ungu lembut dan keterangan riwayat perubahan.',
          'Pastikan Foto Profil selalu terisi dan sangat disarankan melengkapi link media sosial (Instagram, TikTok, LinkedIn, lainnya) melalui Profil & Kata Sandi. Gunakan Cari Siswa untuk melacak identitas dan tautan media sosial siswa.',
        ],
        tip: 'Klik tautan versi di bagian bawah bilah samping untuk membuka Tentang Aplikasi, profil tim pengembang, dan riwayat tanggal pembaruan.',
        targetTab: 'dashboard',
        targetLabel: 'Buka Control Center',
      },
      {
        stepNumber: 3,
        title: 'Kelola Lokasi, Penempatan & Template Excel Bulan Berikutnya',
        summary:
          'Atur koordinat GPS & radius sesuai setingan lokasi (dalam batas maksimal), Google View, penempatan siswa, serta jadwal shift lintas bulan.',
        details: [
          'Di menu Lokasi, Penempatan & Jadwal, kelola master lokasi, QR dinamis, dan konfirmasi penempatan (termasuk Buka Kunci Absen maks. 3x).',
          'Saat menyusun jadwal Excel, klik Template Excel dan pilih bulan target (termasuk Bulan Berikutnya / +2 Bulan) agar judul sheet dan kolom Bulan (YYYY-MM) terisi jelas.',
          'Jika terjadi kesalahan penyusunan jadwal, gunakan tombol Hapus Jadwal (masal per bulan/rentang tanggal) atau tombol Hapus di baris/sel jadwal dengan alasan wajib minimal 5 karakter. Data absensi yang sudah tercatat tetap tersimpan aman.',
        ],
        tip: 'Setiap mutasi tempat praktik maupun perubahan/penghapusan shift tercatat otomatis dalam Histori Ditandai.',
        targetTab: 'penempatan',
        targetLabel: 'Buka Lokasi & Penempatan',
      },
      {
        stepNumber: 4,
        title: 'Awasi Jurnal 5 Hari, Validasi Super Admin & Portofolio Siswa',
        summary:
          'Pantau kepatuhan presensi, bukti Tugas Luar saat offline/GPS error, validasi darurat atas nama Admin/Guru, serta kelengkapan laporan akhir.',
        details: [
          'Buka menu Jurnal, Absensi & Nilai untuk meninjau rekap cetak, kalender warna, status Alpa otomatis, dan melakukan koreksi resmi beralasan.',
          'Super Admin dapat memvalidasi jurnal/absensi sebagai Tahap 1 (Admin Industri) maupun Tahap 2 (Guru Pembimbing) dengan wajib mengisi Catatan Kepentingan. Nama validator, label [Super Admin], dan catatan kepentingan tampil di aplikasi serta hasil cetak/rekap (CSV, Excel, PDF).',
          'Gunakan menu Portofolio Siswa untuk melihat dan mencetak rangkuman lengkap prestasi praktik siswa.',
        ],
        tip: 'Jangan lupa arahkan siswa melengkapi menu Identitas & CV agar data siap dipakai melamar kerja.',
        targetTab: 'jurnal',
        targetLabel: 'Buka Data Praktik',
      },
      {
        stepNumber: 5,
        title: 'Audit Trail Perubahan Data Asli & Backup Tahun Ajaran',
        summary:
          'Jaga transparansi perubahan data dan amankan arsip tahun ajaran secara berkala.',
        details: [
          'Menu Audit Trail & Login merekam perbandingan sebelum–sesudah dari setiap edit data asli, reset sandi, buka kunci darurat, dan percobaan login gagal.',
          'Menu Pengaturan Sistem mengatur toleransi terlambat, ambang warning, aturan QR dinamis, serta backup/pemulihan arsip tahun ajaran (JSON/CSV).',
        ],
        tip: 'Selalu buat backup JSON/CSV sebelum pergantian gelombang PKL atau pembersihan data demo.',
        targetTab: 'audit',
        targetLabel: 'Buka Audit Trail & Login',
      },
    ],
  },
};

export const COMMON_FAQS: FaqItem[] = [
  {
    id: 'faq-lupa-password',
    category: 'Akun & Password',
    question: 'Bagaimana jika siswa, guru, atau admin lupa kata sandi?',
    roles: ['siswa', 'guru', 'admin_industri', 'super_admin'],
    answer: [
      'Saat ini reset sandi dilakukan secara aman oleh Super Admin sekolah agar akun tidak disalahgunakan pihak lain.',
      'Pengguna cukup menghubungi Super Admin (sebutkan nama lengkap dan NIS/email terdaftar). Super Admin membuka menu User & Approval lalu menekan tombol Reset Sandi.',
      'Kata sandi akan dikembalikan sementara ke hits2026 dan tindakan reset otomatis tercatat di Audit Trail.',
      'Ketika siswa login kembali memakai sandi sementara hits2026, sistem langsung mewajibkan pembuatan kata sandi pribadi baru sebelum menu lain dapat digunakan.',
    ],
    highlightTip: 'Gunakan kombinasi minimal 8 karakter yang memuat huruf besar, huruf kecil, dan angka agar mudah diingat tetapi aman.',
    targetTabByRole: { super_admin: 'users' },
  },
  {
    id: 'faq-login-nis',
    category: 'Akun & Password',
    question: 'Apakah siswa bisa login pakai NIS? Kenapa diminta ganti sandi saat pertama masuk?',
    roles: ['siswa', 'super_admin'],
    answer: [
      'Ya, siswa dapat login menggunakan NIS maupun alamat email yang sudah terdaftar di sistem.',
      'Pengecekan otomatis akan mendeteksi bila akun masih memakai password default (hits2026). Demi keamanan data pribadi dan absensi, siswa wajib menggantinya satu kali saat masuk pertama kali.',
    ],
  },
  {
    id: 'faq-login-google',
    category: 'Akun & Password',
    question: 'Bagaimana cara menggunakan fitur Masuk dengan Google (terutama saat diakses lewat domain Vercel)?',
    roles: ['siswa', 'guru', 'admin_industri', 'super_admin'],
    answer: [
      'Pada halaman login, klik tombol Masuk dengan Google lalu pilih akun Google yang ingin digunakan.',
      'Jika email Google sudah terdaftar dan berstatus aktif (misalnya akun yang sudah disetujui atau ditautkan sebelumnya), Anda langsung masuk ke dasbor peran masing-masing.',
      'Jika email Google baru pertama kali digunakan, akun otomatis tercatat sebagai pendaftar baru yang menunggu persetujuan Super Admin.',
      'Untuk pengelola hosting Vercel: pastikan domain Vercel sudah ditambahkan pada Firebase Console → Authentication → Settings → Authorized domains agar jendela login Google diizinkan.',
    ],
    highlightTip: 'Jika jendela popup diblokir browser pada HP, izinkan popup untuk situs ini atau gunakan login email/NIS dan kata sandi.',
  },
  {
    id: 'faq-cv-lengkap',
    category: 'Akun & Password',
    question: 'Mengapa siswa wajib melengkapi Foto Profil & Identitas CV? Apa akibatnya jika belum lengkap?',
    roles: ['siswa', 'guru', 'super_admin'],
    answer: [
      'Foto Profil Formal dan seluruh 12 identitas wajib (biodata, kontak, alamat, data orang tua, ringkasan diri, bahasa, dan keahlian) menjadi dasar Curriculum Vitae (CV) resmi siswa setelah PKL.',
      'Selama Foto Profil atau salah satu data wajib tersebut masih kosong, akses menu Lihat Jurnal serta tombol Pratinjau CV & Unduh CV (PDF) akan DIBLOKIR otomatis (baik di tampilan aplikasi maupun server).',
      'Presensi harian (Check-in / Check-out) tetap dibuka agar kegiatan praktik tidak terganggu, sambil pengingat kuning dan lencana angka terus tampil hingga identitas lengkap disimpan.',
    ],
    highlightTip: 'Unggah foto profil formal melalui tombol Unggah Foto Profil di banner pengingat atau di dalam menu Identitas & CV.',
    targetTabByRole: { siswa: 'cv' },
  },
  {
    id: 'faq-media-sosial-profil',
    category: 'Akun & Password',
    question: 'Apakah Siswa, Guru, dan Admin disarankan mengisi link media sosial dan foto profil?',
    roles: ['siswa', 'guru', 'admin_industri', 'super_admin'],
    answer: [
      'Ya. Seluruh peran (Siswa, Guru Pembimbing, Admin Tempat Praktik, dan Super Admin) diingatkan untuk mengunggah Foto Profil dan sangat disarankan mengisi tautan media sosial: Instagram, TikTok, LinkedIn, atau tautan lainnya.',
      'Tautan media sosial bersifat disarankan/opsional (tidak memblokir akses), sehingga dapat dilengkapi kapan saja melalui menu Profil & Kata Sandi → tab Media Sosial (atau Bagian 4 menu Identitas & CV khusus Siswa).',
      'Tautan media sosial siswa otomatis tampil pada Pratinjau CV, PDF CV, serta panel detail Cari Siswa agar Guru dan mitra industri lebih mudah mengenal profil profesional siswa.',
    ],
    highlightTip: 'Gunakan tautan lengkap berawalan https:// (misalnya https://instagram.com/namakamu) agar tautan bisa langsung diklik.',
    targetTabByRole: { siswa: 'cv' },
  },
  {
    id: 'faq-pindah-tempat-jurnal',
    category: 'Pindah Tempat',
    question: 'Bagaimana aturan jurnal jika siswa pindah tempat praktik di tengah siklus?',
    roles: ['siswa', 'guru', 'admin_industri', 'super_admin'],
    answer: [
      'Jika siswa masih memiliki hari praktik yang belum memiliki jurnal penutup di tempat praktik sebelumnya, siswa WAJIB mengisi jurnal penutup di tempat praktik lama terlebih dahulu.',
      'Selama jurnal penutup lokasi lama belum dikirim, absensi di tempat praktik baru akan ditahan sementara dan sistem menampilkan peringatan nama lokasi lama yang perlu ditutup.',
      'Setelah jurnal lokasi lama terkirim, absensi di tempat praktik baru otomatis terbuka dan hitungan siklus 5 hari dimulai rapi di lokasi baru.',
    ],
    highlightTip: 'Riwayat absen, jurnal, dan nilai di tempat praktik lama tidak akan hilang dan tetap muncul di Portofolio serta rekap akhir.',
    targetTabByRole: { siswa: 'jurnal', guru: 'jadwal', super_admin: 'penempatan' },
  },
  {
    id: 'faq-pindah-tempat-konfirmasi',
    category: 'Pindah Tempat',
    question: 'Siapa yang memproses perpindahan tempat praktik dan apakah mutasinya tercatat?',
    roles: ['guru', 'admin_industri', 'super_admin'],
    answer: [
      'Perpindahan tempat praktik dapat dilakukan oleh Guru Pembimbing atau Super Admin melalui menu Penempatan.',
      'Setelah disimpan, sistem memunculkan pengingat nama Admin Tempat Praktik dan Guru Pembimbing yang perlu dihubungi.',
      'Setiap mutasi penempatan otomatis masuk ke Histori Ditandai / Audit Trail sehingga riwayat perpindahan tetap transparan.',
    ],
    targetTabByRole: { guru: 'jadwal', super_admin: 'penempatan' },
  },
  {
    id: 'faq-excel-bulan-berikutnya',
    category: 'Jadwal Shift',
    question: 'Bagaimana cara menyusun jadwal shift Excel untuk bulan berikutnya?',
    roles: ['admin_industri', 'guru', 'super_admin'],
    answer: [
      'Sekarang Anda tidak perlu menunggu pergantian bulan. Buka menu Jadwal → klik tombol Template Excel.',
      'Pada jendela yang muncul, pilih pintasan Bulan Berikutnya (atau +2 Bulan / pilih bulan manual), lalu unduh file.',
      'Di dalam file Excel, bulan dan tahun sudah tercetak jelas di judul sheet, nama tab (Jadwal YYYY-MM), nama file, serta kolom khusus Bulan (YYYY-MM) pada setiap baris siswa.',
      'Saat mengunggah kembali, sistem otomatis membaca bulan dari isi kolom/judul Excel (prioritas lebih tinggi dari nama file) dan langsung mengarahkan filter matriks ke bulan tersebut.',
    ],
    highlightTip: 'Anda bahkan dapat mengganti isi sel kolom Bulan (YYYY-MM) langsung di Excel (misalnya dari 2026-12 menjadi 2027-01) untuk baris siswa tertentu.',
    targetTabByRole: { admin_industri: 'jadwal', guru: 'jadwal', super_admin: 'penempatan' },
  },
  {
    id: 'faq-excel-kode-shift',
    category: 'Jadwal Shift',
    question: 'Apa arti angka 1, 2, 3, 4 di Excel matriks jadwal shift dan bagaimana jamnya ditentukan?',
    roles: ['admin_industri', 'guru', 'super_admin'],
    answer: [
      'Kode 1 = Pagi, Kode 2 = Middle, Kode 3 = Siang, Kode 4 = Libur (Off Duty). Jika sel dikosongkan, tanggal tersebut dilewati dan tidak menimpa jadwal yang ada.',
      'Jam masuk dan jam pulang tiap kode otomatis mengikuti pengaturan di menu Daftar Shift Lokasi masing-masing tempat praktik.',
      'Daftar ringkasan jam per lokasi juga sudah disertakan otomatis pada sheet kedua file Excel (Kode Shift & Jam).',
    ],
    targetTabByRole: { admin_industri: 'jadwal', guru: 'jadwal', super_admin: 'penempatan' },
  },
  {
    id: 'faq-matriks-warna-warning',
    category: 'Jadwal Shift',
    question: 'Apa arti warna peringatan pada matriks hasil absen dan pemetaan shift?',
    roles: ['admin_industri', 'guru', 'super_admin'],
    answer: [
      'Siswa yang sudah terjadwal tetapi belum mulai absen sesuai jadwal serta siswa yang berstatus Alpa (termasuk yang belum sempat divalidasi) otomatis diberi warna peringatan kontras pada matriks.',
      'Tujuannya agar Admin Tempat Praktik dan Guru Pembimbing bisa segera mendeteksi ketidakhadiran tanpa harus menunggu proses validasi selesai.',
    ],
    targetTabByRole: { admin_industri: 'jadwal', guru: 'jadwal', super_admin: 'penempatan' },
  },
  {
    id: 'faq-gps-error-offline',
    category: 'Absensi & Tugas Luar',
    question: 'Apa yang harus dilakukan siswa jika GPS error, tidak akurat, atau perangkat sedang offline?',
    roles: ['siswa', 'admin_industri', 'guru', 'super_admin'],
    answer: [
      'Gunakan fitur alternatif Tugas Luar pada halaman Absen & Beranda.',
      'Siswa wajib melampirkan foto selfie di lokasi tugas dan mengisi keterangan jelas mengenai alasan (misalnya GPS error/offline atau penugasan di luar area).',
      'Jika GPS perangkat tetap dapat terbaca, koordinat dan jaraknya ke titik pusat tempat praktik tetap dihitung dan disimpan otomatis sebagai bukti verifikasi.',
    ],
    highlightTip: 'Jangan membiarkan tanggal kosong tanpa absen; segera gunakan Tugas Luar lalu informasikan ke Admin Lokasi.',
    targetTabByRole: { siswa: 'dashboard' },
  },
  {
    id: 'faq-jam-absen-alpa',
    category: 'Absensi & Tugas Luar',
    question: 'Kenapa status absensi bisa berubah menjadi Alpa padahal sudah check-in?',
    roles: ['siswa', 'admin_industri', 'guru', 'super_admin'],
    answer: [
      'Presensi masuk dan pulang mengikuti jam mulai serta jam berakhir shift masing-masing siswa. Check-in dibuka mulai 1 jam sebelum jam mulai shift, dan check-out dibuka 3 jam sebelum hingga 1 jam sesudah jam berakhir shift (lebih dari 1 jam tercatat Lembur).',
      'Presensi masuk yang tidak diikuti check-out hingga melewati pergantian hari otomatis dihitung Alpa oleh sistem.',
      'Jika terjadi kendala lupa check-out karena alasan dinas/serah terima, siswa dapat mengajukan Koreksi Absensi agar diverifikasi Admin Industri dan Guru.',
    ],
    targetTabByRole: { siswa: 'izin', admin_industri: 'validasi', guru: 'rekap' },
  },
  {
    id: 'faq-jurnal-kapan-terbuka',
    category: 'Jurnal 5 Hari',
    question: 'Kapan jurnal ke-1 dan jurnal berikutnya bisa diisi? Apakah izin, sakit, alpa, atau libur dihitung?',
    roles: ['siswa', 'admin_industri', 'guru', 'super_admin'],
    answer: [
      'Jurnal dibuka 5 hari setelah absensi pertama kali di lokasi aktif (bukan di hari pertama absen), sehingga proses pembelajaran selama 5 hari terpantau utuh.',
      'Hari yang tetap dihitung dalam 5 hari tersebut mencakup Hadir, Terlambat, Tugas Luar, Izin, Sakit, maupun Alpa / tanpa absen sejak absensi pertama.',
      'Dikecualikan untuk jadwal libur (Off Duty) — tanggal libur TIDAK dihitung dalam 5 hari. Contoh: jika ada 1 hari libur di antara hari ke-1 sampai ke-5, maka jurnal terbuka di hari kerja berikutnya.',
      'Setelah jurnal dikirim, siklus otomatis berlanjut ke 5 hari non-libur berikutnya.',
    ],
    highlightTip: 'Jika muncul pop-up pengingat jurnal di layar siswa, berarti siklus 5 hari (dikecualikan jadwal libur) sudah siap atau terlambat diisi.',
    targetTabByRole: { siswa: 'jurnal' },
  },
  {
    id: 'faq-jurnal-terkunci-unlock',
    category: 'Jurnal 5 Hari',
    question: 'Mengapa absensi siswa terkunci dan di mana memantau daftar Absen Terblokir?',
    roles: ['siswa', 'admin_industri', 'guru', 'super_admin'],
    answer: [
      'Absensi dapat terkunci karena 3 hal: (1) siswa menunda pengisian jurnal lebih dari 3 hari sejak terbuka, (2) siswa pindah tempat tetapi belum mengisi jurnal penutup lokasi lama, atau (3) validasi jurnal oleh Guru tertunda lebih dari 3 jurnal.',
      'Admin Industri, Guru Pembimbing, dan Super Admin memiliki notifikasi prioritas serta menu khusus Absen Terblokir untuk melihat seluruh siswa yang terdampak beserta alasan pemblokirannya.',
      'Cara utama membukanya adalah menyelesaikan jurnal atau validasi Guru yang tertunda. Untuk kondisi darurat, tersedia tombol Buka Kunci Absen dengan kuota maksimal 3x per siswa.',
    ],
    targetTabByRole: { siswa: 'jurnal', admin_industri: 'terblokir', guru: 'terblokir', super_admin: 'terblokir' },
  },
  {
    id: 'faq-validasi-berjenjang',
    category: 'Validasi & Nilai',
    question: 'Bagaimana cara validasi jurnal dan absen sekaligus? Bagaimana urutannya?',
    roles: ['admin_industri', 'guru', 'siswa', 'super_admin'],
    answer: [
      'Untuk mempersingkat prosedur, validasi absen dapat dilakukan sekaligus saat memvalidasi jurnal. Di setiap kartu jurnal tampil tabel kondisi absen 5 hari terakhir per hari (Hadir, Tugas Luar, Izin/Sakit, Alpa, Libur).',
      'Urutannya tetap berjenjang: Admin Tempat Praktik memvalidasi tahap 1 lebih dulu — centang baris absen (otomatis tercentang), pilih skor kompetensi default 1–5, beri bintang jurnal 1–5, lalu tekan Simpan & Validasi.',
      'Setelah divalidasi Admin Industri, Guru Pembimbing melakukan validasi tahap 2 — baris absen siap Guru otomatis tercentang di tabel per hari, beri Bintang Guru 1–5, lalu tekan Simpan & Sah untuk menyelesaikan jurnal dan absen sekaligus.',
      'Selain itu, Guru tetap mengisi rubrik observasi 1–5 saat melakukan Kunjungan Industri (Kedisiplinan, Sikap & Etika, Inisiatif & Belajar, Kesesuaian Kinerja).',
    ],
    highlightTip: 'Jika ada satu hari tertentu yang butuh penyesuaian status/skor berbeda, Anda tetap dapat menyesuaikannya melalui menu Validasi & Penilaian atau Rekap Absen.',
    targetTabByRole: { admin_industri: 'jurnal', guru: 'jurnal', siswa: 'perkembangan' },
  },
  {
    id: 'faq-audit-edit-rekap',
    category: 'Validasi & Nilai',
    question: 'Apakah setiap edit absensi atau perubahan data asli oleh Admin/Guru terlihat secara visual?',
    roles: ['admin_industri', 'guru', 'super_admin', 'siswa'],
    answer: [
      'Ya. Setiap edit/perubahan data asli (absensi, status, jam shift, penempatan, nilai, atau jurnal) wajib disertai alasan dan otomatis tercatat.',
      'Khusus absensi yang diubah oleh Admin, baris pada tabel rekap, validasi, dan sel kalender/matriks (tanda ✎) dibedakan dengan warna ungu lembut beserta lencana keterangan perubahannya agar langsung dikenali secara visual.',
      'Seluruh perbandingan Sebelum–Sesudah tetap tersimpan lengkap di menu Audit Trail & Login milik Super Admin.',
    ],
    targetTabByRole: { super_admin: 'audit', guru: 'rekap', admin_industri: 'validasi' },
  },
  {
    id: 'faq-notif-kuning-sorotan',
    category: 'Notifikasi & Warning',
    question: 'Apa arti pop-up peringatan urgen, notifikasi burgundy/kuning, dan sorotan nama siswa?',
    roles: ['siswa', 'admin_industri', 'guru', 'super_admin'],
    answer: [
      'Pada v1.5, permintaan koreksi absensi dan pengajuan izin/sakit yang menunggu persetujuan tampil sebagai pop-up peringatan urgen dan berada di bagian paling atas dasbor Admin Industri, Guru Pembimbing, serta Super Admin.',
      'Peringatan urgen memakai palet burgundy lembut dengan denyut halus agar mudah dikenali tanpa menyilaukan mata, sementara notifikasi kuning menandai antrean penting lengkap dengan lencana rasio progres (contoh: Jurnal 4/3/2/6).',
      'Di sisi siswa, pop-up muncul untuk mengingatkan jurnal 5 hari yang sudah jatuh tempo atau wajib ditutup karena pindah tempat praktik.',
      'Nama siswa disorot warna kontras bila termasuk kondisi paling urgen, yaitu belum bertugas atau belum mendapatkan jadwal aktif.',
    ],
    targetTabByRole: { siswa: 'jurnal', admin_industri: 'dashboard', guru: 'dashboard', super_admin: 'dashboard' },
  },
  {
    id: 'faq-counting-rasio',
    category: 'Notifikasi & Warning',
    question: 'Apa arti angka counting seperti 4/3/2/6 pada notifikasi Jurnal dan Absen?',
    roles: ['siswa', 'admin_industri', 'guru', 'super_admin'],
    answer: [
      'Format rasio menggunakan 4 angka berurutan: dibuat / val. admin / val. guru / seharusnya.',
      'Contoh Jurnal 4/3/2/6 artinya: 4 jurnal sudah dibuat, 3 sudah divalidasi Admin Industri, 2 sudah divalidasi Guru Pembimbing, dari seharusnya 6 jurnal (berarti 2 belum dibuat, 1 menunggu Admin, dan 1 menunggu Guru).',
      'Format yang sama berlaku untuk Absen: tercatat / val. admin / val. guru / seharusnya.',
      'Untuk Admin Industri, Guru Pembimbing, dan Super Admin, panel counting di bawah notifikasi menyediakan rincian lengkap dalam 4 tab: Per Siswa, Per Guru, Per Admin, dan Per Tempat Praktik lengkap dengan kolom pencarian.',
    ],
    highlightTip: 'Gunakan rincian Per Tempat Praktik atau Per Guru untuk segera menemukan kelompok yang rasio validasinya paling tertinggal.',
    targetTabByRole: { siswa: 'jurnal', admin_industri: 'dashboard', guru: 'dashboard', super_admin: 'dashboard' },
  },
  {
    id: 'faq-warning-tanggapan',
    category: 'Notifikasi & Warning',
    question: 'Bagaimana alur penanganan Warning dari Guru Pembimbing?',
    roles: ['siswa', 'guru'],
    answer: [
      'Guru dapat memindai warning otomatis atau menerbitkan warning manual untuk keterlambatan berulang, Alpa, atau jurnal tertunda.',
      'Siswa membaca dan mengirim klarifikasi langsung di menu Nilai & Warning. Guru kemudian memverifikasi hingga status berubah menjadi Resolved atau Closed.',
    ],
    targetTabByRole: { siswa: 'perkembangan', guru: 'warning' },
  },
  {
    id: 'faq-tentang-aplikasi',
    category: 'Notifikasi & Warning',
    question: 'Di mana saya dapat melihat versi aplikasi, tanggal update, tim pengembang, dan riwayat pembaruan?',
    roles: ['siswa', 'admin_industri', 'guru', 'super_admin'],
    answer: [
      'Klik tulisan versi (misalnya SimaPraktik HITS · v1.5 · Tentang Aplikasi) di bagian bawah bilah samping, menu HP, atau halaman login.',
      'Informasi versi aplikasi, tanggal update terakhir, dan profil tim pengembang dapat dilihat oleh semua pengguna di bagian bawah halaman Panduan, Diagram Alir & QnA.',
      'Riwayat pembaruan lengkap (daftar versi & tanggal rilis) hanya dapat dilihat oleh Super Admin. Setiap rilis pembaruan mencantumkan nomor versi dan tanggal rilis secara resmi pada profil pengembang.',
    ],
    targetTabByRole: { siswa: 'panduan', admin_industri: 'panduan', guru: 'panduan', super_admin: 'panduan' },
  },
  {
    id: 'faq-hapus-jadwal',
    category: 'Jadwal Shift',
    question: 'Apakah jadwal shift yang sudah dibuat dapat dihapus? Bagaimana dengan data absensinya?',
    roles: ['admin_industri', 'guru', 'super_admin'],
    answer: [
      'Ya. Admin Industri (di lokasinya), Guru Pembimbing (untuk siswa bimbingannya), dan Super Admin dapat menghapus jadwal secara satuan (melalui tombol Hapus pada tabel jadwal atau tab Shift di sel matriks) maupun masal (tombol Hapus Jadwal berdasarkan bulan YYYY-MM atau rentang tanggal).',
      'Setiap penghapusan wajib mencantumkan alasan minimal 5 karakter dan otomatis tercatat di Audit Trail (Histori Ditandai).',
      'Data absensi yang sudah tersimpan pada tanggal yang dihapus tetap aman dan tidak ikut terhapus.',
    ],
    targetTabByRole: { admin_industri: 'jadwal', guru: 'jadwal', super_admin: 'penempatan' },
  },
  {
    id: 'faq-validasi-super-admin',
    category: 'Validasi & Nilai',
    question: 'Apakah Super Admin dapat memvalidasi jurnal/absensi menggantikan Admin Industri atau Guru?',
    roles: ['siswa', 'admin_industri', 'guru', 'super_admin'],
    answer: [
      'Ya. Pada menu Jurnal, Absensi & Nilai, Super Admin dapat menekan tombol Validasi Super Admin (jurnal) atau Validasi (absensi) lalu memilih Tahap 1 (Admin Industri) atau Tahap 2 (Guru Pembimbing).',
      'Super Admin wajib mengisi Catatan Kepentingan (minimal 5 karakter). Identitas validator disertai label [Super Admin] dan catatan kepentingan tersebut akan tampil jelas pada kartu jurnal, rekap cetak, CSV, Excel, serta PDF agar transparan siapa yang memvalidasi.',
      'Aturan pindah tempat praktik tetap menggunakan skema lama: sisa hari praktik di tempat lama wajib dilaporkan melalui jurnal penutup setelah pindah lokasi.',
    ],
    targetTabByRole: { siswa: 'jurnal', admin_industri: 'jurnal', guru: 'jurnal', super_admin: 'jurnal' },
  },
];
