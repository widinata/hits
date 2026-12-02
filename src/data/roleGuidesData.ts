import type { RoleCode } from '../domain/types';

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

export interface RoleGuideSpec {
  role: RoleCode;
  roleTitle: string;
  shortTitle: string;
  tagline: string;
  primaryGoal: string;
  mindMapCenterTitle: string;
  mindMapCenterSubtitle: string;
  branches: MindMapBranch[];
  tutorials: TutorialStep[];
}

export const ROLE_GUIDES: Record<RoleCode, RoleGuideSpec> = {
  siswa: {
    role: 'siswa',
    roleTitle: 'Siswa Praktik Program HITS',
    shortTitle: 'Siswa Praktik',
    tagline: 'Presensi GPS akurat, pelaporan peran tugas harian, dan dokumentasi jurnal berbukti.',
    primaryGoal:
      'Mencatat kehadiran tepat waktu di radius lokasi hotel/industri, menyelesaikan check-out shift, dan mengirim jurnal harian lengkap dengan tautan bukti foto.',
    mindMapCenterTitle: 'Alur Praktik Siswa',
    mindMapCenterSubtitle: 'SMKN 1 Kubutambahan · HITS',
    branches: [
      {
        id: 'sis-b1',
        title: '1. Presensi GPS & QR',
        subtitle: 'Kehadiran masuk & pulang harian',
        accentHex: '#15803D',
        targetTab: 'absensi',
        nodes: [
          'Cek shift & lokasi hari ini',
          'Pilih Peran Tugas Perhotelan',
          'Pastikan akurasi GPS ≤ 80m & masuk radius',
          'Scan / input Token QR Dinamis lokasi',
          'Lakukan Check-out saat shift berakhir',
        ],
      },
      {
        id: 'sis-b2',
        title: '2. Jurnal Harian & Bukti',
        subtitle: 'Dokumentasi kegiatan & penilaian bintang',
        accentHex: '#B6862C',
        targetTab: 'jurnal',
        nodes: [
          'Isi kompetensi, kegiatan & hasil',
          'Tempel Link Drive / Sosmed bukti foto',
          'Simpan Draft atau Kirim Jurnal',
          'Pantau Bintang Admin & Guru',
          'Revisi jika status Revision Required',
        ],
      },
      {
        id: 'sis-b3',
        title: '3. Jadwal, Koreksi & Izin',
        subtitle: 'Kepatuhan jadwal 1 bulan',
        accentHex: '#1D4ED8',
        targetTab: 'izin',
        nodes: [
          'Lihat kalender jadwal praktik & libur',
          'Ajukan Izin maksimal H-1 + surat',
          'Ajukan Sakit dengan surat keterangan',
          'Ajukan Koreksi jika lupa check-out',
        ],
      },
      {
        id: 'sis-b4',
        title: '4. Progres & Warning',
        subtitle: 'Pantauan kedisiplinan & profil',
        accentHex: '#112238',
        targetTab: 'perkembangan',
        nodes: [
          'Pantau % kehadiran & rata-rata 4 kompetensi',
          'Cetak / unduh rekap jurnal pribadi',
          'Tanggapi Warning dari guru pembimbing',
          'Perbarui Foto Profil akun',
        ],
      },
    ],
    tutorials: [
      {
        stepNumber: 1,
        title: 'Periksa Jadwal Shift & Lokasi Praktik Harian',
        summary: 'Pastikan jam masuk, jam pulang, dan hari libur sesuai pemetaan tempat praktik Anda.',
        details: [
          'Buka menu Dashboard Praktik atau Jadwal & Lokasi untuk melihat shift hari ini.',
          'Jika mendapat tugas rotasi baru (mis. Housekeeping ke Front Office), pilih peran tugas yang sesuai saat absen.',
        ],
        tip: 'Datang minimal 10 menit sebelum jam shift agar tidak tercatat Terlambat oleh sistem.',
        targetTab: 'jadwal',
        targetLabel: 'Buka Jadwal & Lokasi',
      },
      {
        stepNumber: 2,
        title: 'Lakukan Check-in GPS & Token QR Dinamis',
        summary: 'Absensi hanya sah apabila koordinat berada dalam radius hotel dan token QR cocok.',
        details: [
          'Masuk ke tab Absensi & Koreksi dan pilih Peran Tugas Harian Anda.',
          'Klik Ambil GPS Perangkat, masukkan Token QR Dinamis dari Admin Tempat Praktik, lalu tekan Check-in Sekarang.',
        ],
        tip: 'Jangan lupa menekan tombol Check-out saat jam kerja berakhir agar tidak memicu peringatan otomatis.',
        targetTab: 'absensi',
        targetLabel: 'Buka Absensi & Koreksi',
      },
      {
        stepNumber: 3,
        title: 'Tulis Jurnal Harian & Lampirkan Link Bukti Foto',
        summary: 'Catat pembelajaran nyata setiap hari beserta tautan foto kegiatan di Google Drive atau media sosial.',
        details: [
          'Buka tab Jurnal Harian dan lengkapi Kompetensi, Kegiatan, Hasil, Kendala, serta Solusi.',
          'Tempelkan tautan https:// Google Drive atau media sosial yang berisi dokumentasi praktik Anda, lalu klik Kirim Jurnal.',
        ],
        tip: 'Periksa tab Rekap & Cetak secara berkala untuk melihat tanda bintang dan catatan evaluasi dari Mentor dan Guru.',
        targetTab: 'jurnal',
        targetLabel: 'Buka Jurnal Harian',
      },
      {
        stepNumber: 4,
        title: 'Ajukan Izin / Sakit atau Koreksi Absensi Secara Resmi',
        summary: 'Ketidakhadiran tanpa surat akan dihitung Alpa dan menurunkan persentase kehadiran.',
        details: [
          'Untuk keperluan terencana, kirim pengajuan Izin pada tab Izin & Sakit paling lambat H-1.',
          'Bila lupa check-out atau terkendala GPS, ajukan Koreksi Absensi pada tab Absensi & Koreksi lengkap dengan alasan.',
        ],
        tip: 'Aktifkan notifikasi browser di Dashboard agar langsung mengetahui bila mentor meminta revisi jurnal atau izin disetujui.',
        targetTab: 'izin',
        targetLabel: 'Buka Izin & Sakit',
      },
      {
        stepNumber: 5,
        title: 'Pantau Progres Kompetensi, Tanggapi Warning & Perbarui Profil',
        summary: 'Jaga komunikasi aktif dengan guru pembimbing dan mentor industri hingga akhir masa PKL.',
        details: [
          'Buka tab Progres & Warning untuk melihat grafik nilai sikap, disiplin, keterampilan, dan inisiatif.',
          'Klik Foto Profil pada bilah samping atau atas layar untuk memasang foto formal berseragam HITS.',
        ],
        tip: 'Bila ada Warning dengan status Waiting Response, segera tulis klarifikasi dan komitmen perbaikan.',
        targetTab: 'perkembangan',
        targetLabel: 'Buka Progres & Warning',
      },
    ],
  },
  admin_industri: {
    role: 'admin_industri',
    roleTitle: 'Admin Tempat Praktik / Mentor Industri',
    shortTitle: 'Admin Industri',
    tagline: 'Validasi presensi harian, rotasi QR lokasi, pemetaan shift bulanan, dan penilaian kompetensi.',
    primaryGoal:
      'Memastikan kehadiran siswa di hotel/industri tervalidasi sah, mengatur jadwal shift 1 bulan di tempat praktik, serta memberi nilai kompetensi dan bintang jurnal.',
    mindMapCenterTitle: 'Kendali Mentor Industri',
    mindMapCenterSubtitle: 'Validasi & Evaluasi Lapangan',
    branches: [
      {
        id: 'ind-b1',
        title: '1. Validasi Absensi & Nilai',
        subtitle: 'Kontrol harian di tempat praktik',
        accentHex: '#15803D',
        targetTab: 'validasi',
        nodes: [
          'Terbitkan / rotasi Token QR Lokasi Dinamis',
          'Periksa jarak GPS & jam masuk/pulang siswa',
          'Beri status Valid / Ditolak / Klarifikasi',
          'Isi skor kompetensi skala 1–5 (4 aspek)',
        ],
      },
      {
        id: 'ind-b2',
        title: '2. Review Jurnal & Bintang',
        subtitle: 'Verifikasi bukti & umpan balik',
        accentHex: '#B6862C',
        targetTab: 'jurnal',
        nodes: [
          'Buka Link Bukti Foto Drive / Sosmed',
          'Berikan Tanda Bintang 1–5 & catatan mentor',
          'Kirim instruksi Revisi atau tandai Reviewed',
          'Cetak Rekap Mingguan / Bulanan lokasi',
        ],
      },
      {
        id: 'ind-b3',
        title: '3. Shift & Jadwal Bulanan',
        subtitle: 'Pengaturan jadwal khusus lokasi',
        accentHex: '#1D4ED8',
        targetTab: 'jadwal',
        nodes: [
          'Kelola Master Shift Lokasi (Pagi/Siang/Sore)',
          'Generate jadwal 1 bulan & hari libur',
          'Tukar shift antar siswa atau edit harian',
          'Ubah data praktik siswa (tercatat Audit)',
        ],
      },
      {
        id: 'ind-b4',
        title: '4. Izin, Koreksi & Grafik',
        subtitle: 'Pemantauan operasional lokasi',
        accentHex: '#112238',
        targetTab: 'izin',
        nodes: [
          'Tinjau grafik kehadiran & antrean jurnal',
          'Setujui / tolak Koreksi Absensi siswa',
          'Verifikasi pengajuan Izin & Sakit',
          'Cek rekap CSV nilai akhir lokasi',
        ],
      },
    ],
    tutorials: [
      {
        stepNumber: 1,
        title: 'Kelola Daftar Shift & Jadwal Bulanan Tempat Praktik',
        summary: 'Jadwal dan jam shift lokasi menjadi acuan otomatis untuk status Hadir atau Terlambat siswa.',
        details: [
          'Buka menu Jadwal & Shift, tentukan daftar shift yang berlaku di hotel/industri Anda (mis. Shift Pagi 07:00–15:00).',
          'Gunakan generator jadwal 1 bulan atau unggah CSV agar seluruh siswa memiliki jadwal harian dan hari libur resmi.',
        ],
        tip: 'Setiap perubahan jadwal atau perpindahan shift yang dilakukan admin akan otomatis ditandai pada riwayat audit agar transparan bagi sekolah.',
        targetTab: 'jadwal',
        targetLabel: 'Buka Jadwal & Shift',
      },
      {
        stepNumber: 2,
        title: 'Terbitkan Token QR Dinamis & Pantau Siswa Bertugas',
        summary: 'Pastikan hanya siswa yang hadir secara fisik di lokasi yang dapat melakukan check-in.',
        details: [
          'Di Dashboard Tempat Praktik, lihat kode Token QR Dinamis pada kartu kanan dan sampaikan kepada siswa yang bertugas.',
          'Tekan Terbitkan QR Baru secara berkala (harian atau pergantian shift) untuk menjaga keamanan absensi.',
        ],
        tip: 'Aktifkan Pusat Notifikasi Browser/Email di Dashboard agar tidak melewatkan antrean validasi.',
        targetTab: 'dashboard',
        targetLabel: 'Buka Dashboard Lokasi',
      },
      {
        stepNumber: 3,
        title: 'Validasi Kehadiran & Beri Skor Kompetensi (Skala 1–5)',
        summary: 'Validasi absensi masuk/pulang sekaligus menilai performa lapangan siswa.',
        details: [
          'Masuk ke tab Validasi & Evaluasi, filter daftar Menunggu, lalu klik Validasi & Nilai pada baris siswa.',
          'Tentukan status akhir kehadiran, kesesuaian tugas, beri nilai Sikap, Disiplin, Keterampilan, dan Inisiatif, lalu simpan.',
        ],
        tip: 'Gunakan tanda Tindak Lanjut "Perlu perhatian" atau "Perlu bimbingan" bila siswa membutuhkan pendampingan guru sekolah.',
        targetTab: 'validasi',
        targetLabel: 'Buka Validasi & Evaluasi',
      },
      {
        stepNumber: 4,
        title: 'Review Jurnal Siswa, Cek Bukti Foto & Beri Tanda Bintang',
        summary: 'Pastikan kegiatan yang ditulis di jurnal sesuai realita pekerjaan dan didukung bukti foto.',
        details: [
          'Buka menu Jurnal Siswa, klik tautan Buka Bukti Foto untuk meninjau dokumentasi Drive/media sosial.',
          'Pilih jumlah Bintang (1–5) beserta keterangan singkat sebagai catatan monitoring resmi mentor industri.',
        ],
        tip: 'Gunakan sub-tab Rekap & Cetak Jurnal jika pihak HRD hotel membutuhkan laporan bulanan.',
        targetTab: 'jurnal',
        targetLabel: 'Buka Jurnal Siswa',
      },
      {
        stepNumber: 5,
        title: 'Verifikasi Izin, Sakit & Koreksi Absensi Tepat Waktu',
        summary: 'Keputusan mentor industri langsung memperbarui status kehadiran siswa pada tanggal terkait.',
        details: [
          'Periksa surat pendukung pada tab Izin & Sakit dan permintaan koreksi pada tab Validasi & Evaluasi.',
          'Ekspor rekap CSV pada menu Profil & Rekap Lokasi di akhir periode penilaian.',
        ],
        tip: 'Gunakan fitur Foto Profil agar identitas mentor mudah dikenali oleh siswa dan guru pembimbing.',
        targetTab: 'izin',
        targetLabel: 'Buka Izin & Sakit',
      },
    ],
  },
  guru: {
    role: 'guru',
    roleTitle: 'Guru Pembimbing Program HITS',
    shortTitle: 'Guru Pembimbing',
    tagline: 'Supervisi lintas tempat praktik, pembinaan kedisiplinan, review jurnal akhir, dan rekap cetak.',
    primaryGoal:
      'Memantau tren kehadiran & jurnal seluruh siswa bimbingan di berbagai industri, memberi evaluasi lanjutan, serta menindaklanjuti peringatan dini.',
    mindMapCenterTitle: 'Supervisi Guru Pembimbing',
    mindMapCenterSubtitle: 'Monitoring Lintas Industri',
    branches: [
      {
        id: 'gru-b1',
        title: '1. Dashboard Tren & Grafik',
        subtitle: 'Analisis 7, 14 & 30 hari',
        accentHex: '#1D4ED8',
        targetTab: 'dashboard',
        nodes: [
          'Pantau grafik tren kehadiran bimbingan',
          'Lihat antrean jurnal tertunda per lokasi',
          'Kirim ringkasan notifikasi ke Email / Browser',
          'Deteksi siswa belum check-in hari ini',
        ],
      },
      {
        id: 'gru-b2',
        title: '2. Data Praktik & Penempatan',
        subtitle: 'Pemetaan jadwal seluruh tempat',
        accentHex: '#112238',
        targetTab: 'jadwal',
        nodes: [
          'Lihat pemetaan siswa per hotel/industri',
          'Ubah tempat praktik atau shift siswa',
          'Semua perubahan dicatat Audit Tertandai',
          'Sinkronkan jadwal bulanan dengan mentor',
        ],
      },
      {
        id: 'gru-b3',
        title: '3. Evaluasi Jurnal & Cetak',
        subtitle: 'Monitoring bintang & arsip resmi',
        accentHex: '#B6862C',
        targetTab: 'jurnal',
        nodes: [
          'Tinjau review mentor industri & link bukti',
          'Beri Bintang 1–5 & catatan Guru Pembimbing',
          'Tandai jurnal Completed atau Revisi',
          'Cetak Kop Surat Rekap Mingguan & Bulanan',
        ],
      },
      {
        id: 'gru-b4',
        title: '4. Warning Center & Rekap',
        subtitle: 'Deteksi dini & tindak lanjut',
        accentHex: '#B91C1C',
        targetTab: 'warning',
        nodes: [
          'Jalankan Pindai Warning Otomatis',
          'Buat Warning Manual untuk pembinaan',
          'Tinjau respons siswa & ubah status selesai',
          'Verifikasi koreksi / izin & ekspor CSV',
        ],
      },
    ],
    tutorials: [
      {
        stepNumber: 1,
        title: 'Pantau Grafik Kehadiran & Antrean Jurnal di Dashboard',
        summary: 'Identifikasi masalah kehadiran atau penumpukan jurnal tertunda secara visual setiap hari.',
        details: [
          'Buka Dashboard Monitoring dan ganti rentang grafik (7, 14, atau 30 Hari) untuk memantau stabilitas kehadiran.',
          'Gunakan panel Pusat Notifikasi untuk mengaktifkan pengingat Browser atau mengirim ringkasan agenda ke email Anda.',
        ],
        tip: 'Perhatikan daftar Pantauan Prioritas untuk segera menghubungi siswa yang check-in tanpa check-out.',
        targetTab: 'dashboard',
        targetLabel: 'Buka Dashboard Monitoring',
      },
      {
        stepNumber: 2,
        title: 'Analisis Perkembangan Kompetensi & Ubah Data Praktik Jika Perlu',
        summary: 'Lihat rapor kompetensi tiap siswa serta sesuaikan lokasi/shift bila ada kebijakan rotasi sekolah.',
        details: [
          'Pilih nama siswa di tab Siswa & Perkembangan untuk memeriksa 4 aspek nilai mentor industri.',
          'Bila siswa pindah departemen atau tempat praktik, klik Ubah Tempat / Shift pada tab Siswa atau Jadwal & Data Praktik.',
        ],
        tip: 'Setiap perubahan data praktik siswa oleh guru otomatis ditandai dalam log audit untuk kontrol Super Admin.',
        targetTab: 'siswa',
        targetLabel: 'Buka Siswa & Perkembangan',
      },
      {
        stepNumber: 3,
        title: 'Lakukan Evaluasi Akhir Jurnal, Beri Tanda Bintang & Cetak Rekap',
        summary: 'Berikan validasi akademik atas jurnal yang sudah ditinjau mentor tempat praktik.',
        details: [
          'Buka menu Jurnal & Evaluasi, cek tautan foto kegiatan siswa serta bintang dari Admin Industri.',
          'Tambahkan komentar pembimbingan, pilih Bintang Guru (1–5), lalu tetapkan status Completed.',
          'Pindah ke sub-tab Rekap & Cetak Jurnal untuk mencetak laporan berkala berkop surat SMKN 1 Kubutambahan.',
        ],
        tip: 'Anda dapat memfilter cetak laporan secara Mingguan, Bulanan, atau per Siswa bimbingan.',
        targetTab: 'jurnal',
        targetLabel: 'Buka Jurnal & Evaluasi',
      },
      {
        stepNumber: 4,
        title: 'Kelola Warning Center & Pembinaan Kedisiplinan',
        summary: 'Tangani pelanggaran berulang (terlambat, alpa beruntun, atau jurnal tertinggal) sebelum berlarut.',
        details: [
          'Masuk ke tab Warning Center dan klik Jalankan Pemindaian Otomatis untuk mendeteksi anomali terbaru.',
          'Untuk kasus khusus lapangan, gunakan Buat Warning Manual dan pantau tanggapan klarifikasi siswa.',
        ],
        tip: 'Pastikan status warning berubah bertahap ke In Progress hingga Resolved setelah dilakukan pembinaan.',
        targetTab: 'warning',
        targetLabel: 'Buka Warning Center',
      },
      {
        stepNumber: 5,
        title: 'Tinjau Rekap Absensi, Koreksi & Ekspor CSV Bimbingan',
        summary: 'Rekap kehadiran siap diunduh kapan saja untuk pelaporan jurusan Perhotelan HITS.',
        details: [
          'Buka tab Rekap & Koreksi untuk memverifikasi permohonan izin/koreksi yang belum diputus.',
          'Gunakan tombol Ekspor CSV Rekap untuk mengolah nilai presensi akhir semester.',
        ],
        tip: 'Pasang foto profil resmi guru melalui tombol Ubah Foto Profil di bilah samping.',
        targetTab: 'rekap',
        targetLabel: 'Buka Rekap & Koreksi',
      },
    ],
  },
  super_admin: {
    role: 'super_admin',
    roleTitle: 'Super Admin Sekolah',
    shortTitle: 'Super Admin',
    tagline: 'Tata kelola akun & peran uji coba, master lokasi GPS, audit trail penuh, dan backup tahun ajaran.',
    primaryGoal:
      'Mengendalikan keamanan akses pengguna, memetakan lokasi & penempatan HITS, memantau seluruh jejak audit tertandai, serta mengarsipkan backup tahun ajaran.',
    mindMapCenterTitle: 'Control Center Super Admin',
    mindMapCenterSubtitle: 'Tata Kelola & Keamanan Sistem',
    branches: [
      {
        id: 'sup-b1',
        title: '1. Manajemen Akun & Uji Coba',
        subtitle: 'Kontrol penuh identitas pengguna',
        accentHex: '#112238',
        targetTab: 'users',
        nodes: [
          'Input Siswa, Guru & Admin + login default',
          'Setujui / Tolak pendaftaran akun baru (OTP)',
          'Reset kata sandi, ubah role & bekukan akun',
          'Akses eksklusif Mode Peran Uji Coba',
        ],
      },
      {
        id: 'sup-b2',
        title: '2. Lokasi, Penempatan & Jadwal',
        subtitle: 'Master data industri mitra HITS',
        accentHex: '#15803D',
        targetTab: 'penempatan',
        nodes: [
          'Tambah hotel/industri + koordinat GPS & radius',
          'Pasangkan Siswa — Mentor — Guru Pembimbing',
          'Kelola master shift & pemetaan jadwal global',
          'Pantau rekap jurnal seluruh siswa HITS',
        ],
      },
      {
        id: 'sup-b3',
        title: '3. Audit Trail & Keamanan',
        subtitle: 'Transparansi setiap perubahan',
        accentHex: '#B6862C',
        targetTab: 'audit',
        nodes: [
          'Pantau Log Aktivitas Sebelum & Sesudah',
          'Filter khusus Histori Tertandai (ubah shift/lokasi)',
          'Pantau riwayat Login Berhasil & Gagal',
          'Lacak aktivitas simulasi peran uji coba',
        ],
      },
      {
        id: 'sup-b4',
        title: '4. Aturan & Backup Tahun Ajaran',
        subtitle: 'Konfigurasi & arsip kontrol',
        accentHex: '#1D4ED8',
        targetTab: 'settings',
        nodes: [
          'Atur toleransi telat, akurasi GPS & QR dinamis',
          'Tetapkan formula persentase kehadiran & ambang warning',
          'Unduh Backup JSON & CSV Per Tahun Ajaran',
          'Pelihara kebersihan & performa Cloud SQL',
        ],
      },
    ],
    tutorials: [
      {
        stepNumber: 1,
        title: 'Kelola Pengguna, Input Data Massal/Tabel & Approval Pendaftaran',
        summary: 'Semua akun baru melewati kendali Super Admin agar hanya sivitas sekolah dan mitra resmi yang masuk.',
        details: [
          'Masuk ke tab User & Approval Akun, klik + Input Pengguna Baru untuk menambah Siswa, Guru, atau Admin Industri beserta password default.',
          'Setujui antrean pendaftaran mandiri setelah memastikan kecocokan NIS/NIP dan tempat praktik untuk Admin Industri.',
        ],
        tip: 'Gunakan kolom kontrol tabel untuk mereset kata sandi pengguna atau membekukan akun siswa yang telah selesai PKL.',
        targetTab: 'users',
        targetLabel: 'Buka User & Approval Akun',
      },
      {
        stepNumber: 2,
        title: 'Simulasi Peran Uji Coba (Khusus Super Admin)',
        summary: 'Hanya Super Admin yang dapat berpindah ke tampilan Siswa, Mentor, atau Guru untuk pengujian sistem.',
        details: [
          'Gunakan pemilih Ganti Peran Simulasi pada bilah samping (atau header ponsel) untuk melihat alur kerja peran lain tanpa keluar dari kontrol admin.',
          'Setelah selesai menguji, klik tombol Kembali ke Super Admin di bilah atas atau pilih kembali akun Super Admin.',
        ],
        tip: 'Menu Peran Uji Coba disembunyikan dan dikunci oleh server untuk akun Siswa, Guru, maupun Admin Industri.',
        targetTab: 'dashboard',
        targetLabel: 'Lihat Control Center',
      },
      {
        stepNumber: 3,
        title: 'Atur Master Lokasi GPS, Penempatan & Jadwal Global',
        summary: 'Tentukan koordinat valid hotel mitra dan pasangkan setiap siswa dengan pembimbing sekolah maupun industri.',
        details: [
          'Buka tab Lokasi & Penempatan untuk menambah mitra industri beserta latitude, longitude, dan radius meter yang diizinkan.',
          'Buat penempatan baru atau sunting penempatan aktif, serta pantau jadwal bulanan seluruh tempat praktik.',
        ],
        tip: 'Pastikan koordinat hotel diverifikasi langsung di lokasi agar siswa tidak gagal absen karena selisih titik GPS.',
        targetTab: 'penempatan',
        targetLabel: 'Buka Lokasi & Penempatan',
      },
      {
        stepNumber: 4,
        title: 'Audit Perubahan Data Tertandai & Rekap Jurnal Lintas Industri',
        summary: 'Awasi integritas data dengan memeriksa catatan sebelum-sesudah secara real-time.',
        details: [
          'Pada tab Audit Trail & Login, aktifkan filter Hanya Histori Ditandai untuk melihat siapa yang mengubah shift/tempat praktik siswa.',
          'Buka tab Rekap Jurnal HITS untuk mencetak arsip jurnal seluruh siswa berkop surat SMKN 1 Kubutambahan.',
        ],
        tip: 'Pantau tab Riwayat Login untuk mendeteksi percobaan masuk dengan kata sandi salah secara berulang.',
        targetTab: 'audit',
        targetLabel: 'Buka Audit Trail & Login',
      },
      {
        stepNumber: 5,
        title: 'Konfigurasi Aturan Akademik & Backup Data Per Tahun Ajaran',
        summary: 'Arsipkan data PKL tiap tahun ajaran (Juli–Juni) agar proses kontrol sekolah rapi dan database tetap ringan.',
        details: [
          'Masuk ke tab Pengaturan Sistem untuk menyesuaikan toleransi keterlambatan, batas akurasi GPS, dan kewajiban QR dinamis.',
          'Pada panel Backup Data Per Tahun Ajaran, pilih tahun ajaran lalu unduh Arsip Lengkap (JSON) dan Rekap Kontrol (CSV).',
        ],
        tip: 'Lakukan backup rutin setiap akhir semester sebelum memulai gelombang PKL tahun ajaran berikutnya.',
        targetTab: 'settings',
        targetLabel: 'Buka Pengaturan & Backup',
      },
    ],
  },
};
