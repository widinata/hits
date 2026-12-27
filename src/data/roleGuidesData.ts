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
    roleTitle: 'Siswa Praktik Program HITS (v1.4)',
    shortTitle: 'Siswa Praktik',
    tagline:
      'Presensi GPS 06:00–24:00 (radius maks. 250 m), jurnal periode 5 hari tanpa jam mulai, dan kalender kehadiran.',
    primaryGoal:
      'Mencatat kehadiran sah pada jam operasional 06:00–24:00 (wajib check-out agar tidak otomatis Alpa), mengirim jurnal setelah melakukan 5x praktik / pada hari ke-5 praktik (serta menyelesaikan jurnal lokasi lama bila pindah), dan berkoordinasi dengan Admin Tempat Praktik serta Guru Pembimbing.',
    mindMapCenterTitle: 'Alur Praktik Siswa v1.4',
    mindMapCenterSubtitle: 'SMKN 1 Kubutambahan · HITS',
    branches: [
      {
        id: 'sis-b1',
        title: '1. Presensi GPS, QR & Jam 06:00–24:00',
        subtitle: 'Check-in, Tugas Luar & wajib check-out',
        accentHex: '#15803D',
        targetTab: 'absensi',
        nodes: [
          'Konfirmasi peran tugas harian (atau pilih Tugas Luar + keterangan kegiatan)',
          'Kunci koordinat GPS (hitung mundur 3 dtk, radius maks. 250 m) & scan/token QR',
          'Jika GPS error atau offline, gunakan alternatif Tugas Luar dengan foto selfie & keterangan (jarak ke pusat lokasi tetap diukur bila GPS aktif)',
          'Jam buka absen harian 06:00–24:00; check-in 1 jam sblm shift',
          'Check-out maks. 2 jam sblm s.d. 1 jam stl pulang (>1 jam = Lembur)',
          'Tidak absen pulang hingga lewat hari otomatis dihitung Alpa',
        ],
      },
      {
        id: 'sis-b2',
        title: '2. Jurnal 5 Hari & Kunci Absen',
        subtitle: 'Wajib setelah 5x praktik / di hari ke-5',
        accentHex: '#B6862C',
        targetTab: 'jurnal',
        nodes: [
          'Terbuka setelah 5x praktik / pada hari ke-5 praktik di lokasi aktif',
          'Setelah jurnal dikirim, siklus otomatis berlanjut ke 5 hari praktik berikutnya',
          'Jika pindah tempat praktik sebelum selesai siklus, wajib isi jurnal di lokasi lama dulu',
          'Batas tunda isi jurnal maks. 3 hari agar absensi tidak terkunci',
          'Jika terkunci, Admin/Guru dapat membuka sementara (maks. 3x)',
        ],
      },
      {
        id: 'sis-b3',
        title: '3. Lokasi, Review Google & Izin',
        subtitle: 'Slideshow mitra, kalender bulanan & pengingat kontak',
        accentHex: '#1D4ED8',
        targetTab: 'izin',
        nodes: [
          'Lihat Slideshow Google View, rating & detail admin tempat praktik di Dashboard',
          'Pantau Kalender Absensi Bulanan berwarna (tepat waktu, telat, mendahului, lembur, alpa)',
          'Ajukan Izin (H-1) / Sakit atau Koreksi Absensi resmi',
          'Pengingat otomatis nama Admin Tempat Praktik & Guru Pembimbing setelah kirim jurnal/izin',
        ],
      },
      {
        id: 'sis-b4',
        title: '4. Progres, Bintang & Warning',
        subtitle: 'Pemantauan kompetensi & pembinaan',
        accentHex: '#112238',
        targetTab: 'perkembangan',
        nodes: [
          'Pantau % kehadiran efektif & rata-rata 4 kompetensi mentor industri',
          'Cetak / unduh portofolio & rekap jurnal periode 5 hari',
          'Tanggapi Warning dari Guru Pembimbing tepat waktu',
          'Perbarui Foto Profil resmi berseragam HITS',
        ],
      },
    ],
    tutorials: [
      {
        stepNumber: 1,
        title: 'Cek Slideshow Lokasi, Jadwal Shift & Detail Tempat Praktik',
        summary:
          'Kenali detail hotel/mitra praktik, nama Admin Tempat Praktik, review Google, dan jadwal shift Anda.',
        details: [
          'Pada Dashboard Praktik tersedia Slideshow Foto & Review Google View tempat praktik serta tombol Lihat Detail Lengkap.',
          'Buka tab Jadwal & Lokasi untuk memeriksa jam shift, peta zona radius (maks. 250 m), dan kalender bulanan Anda.',
        ],
        tip: 'Catat nama Admin Tempat Praktik dan Guru Pembimbing Anda pada detail lokasi agar komunikasi laporan lebih cepat.',
        targetTab: 'jadwal',
        targetLabel: 'Buka Jadwal & Lokasi',
      },
      {
        stepNumber: 2,
        title: 'Absensi Harian (06:00–24:00) & Wajib Check-out',
        summary:
          'Presensi berlangsung pukul 06:00–24:00 dengan verifikasi peran tugas, peta radius merah 3 detik, dan scan barcode QR.',
        details: [
          'Masuk tab Absensi & Koreksi: konfirmasi peran tugas harian (atau pilih Tugas Luar tanpa shift dengan mengisi keterangan kegiatan).',
          'Kunci GPS terkini (hitung mundur 3 detik di dalam zona merah radius maks. 250 m), scan/isi token QR dari Admin, lalu Check-in (maks. 1 jam sebelum shift).',
          'Jika GPS error atau perangkat sedang offline, gunakan alternatif Tugas Luar dengan melampirkan foto selfie dan keterangan (lokasi tetap dicatat dan jaraknya diukur ke titik pusat tempat praktik bila GPS tersedia).',
          'Saat selesai bertugas, wajib tekan Check-out (tersedia 3 jam sebelum hingga 1 jam sesudah jam pulang; lewat 1 jam tercatat Lembur hingga 24:00). Masuk dibuka 1 jam sebelum shift s.d. 3 jam sesudah shift (Terlambat). Presensi masuk tanpa absen pulang otomatis berstatus Alpa setelah melewati hari.',
        ],
        tip: 'Jika GPS error/offline, segera tekan tombol Pakai Tugas Luar di halaman Absensi agar kehadiran tetap tercatat dengan bukti foto selfie & keterangan.',
        targetTab: 'absensi',
        targetLabel: 'Buka Absensi & Koreksi',
      },
      {
        stepNumber: 3,
        title: 'Isi Jurnal Periode 5 Hari (Setelah 5x Praktik / Hari ke-5)',
        summary:
          'Jurnal diisi setelah menyelesaikan 5x praktik atau pada hari ke-5 praktik tanpa input jam mulai, lalu otomatis lanjut ke siklus berikutnya.',
        details: [
          'Setiap siklus jurnal terbuka setelah 5 hari praktik (hari ke-5, ke-10, ke-15, dst.) di tempat praktik aktif.',
          'Jika siswa pindah tempat praktik sebelum menyelesaikan siklus, wajib mengisi jurnal penutup di tempat praktik sebelumnya terlebih dahulu sebelum bisa absen di tempat baru.',
          'Buka tab Jurnal Harian, pilih tanggal mulai periode 5 hari (otomatis tercatat s.d. +4 hari), isi kompetensi, kegiatan, hasil, refleksi, dan tautan https:// bukti foto.',
          'Setelah mengirim jurnal, sistem menampilkan pengingat untuk menghubungi Admin Tempat Praktik dan Guru Pembimbing Anda lengkap dengan namanya.',
        ],
        tip: 'Jika melewati 3 hari batas waktu isi/validasi, akun terkunci hanya untuk mengisi jurnal. Hubungi Admin/Guru (pembukaan darurat maksimal 3x).',
        targetTab: 'jurnal',
        targetLabel: 'Buka Jurnal Harian',
      },
      {
        stepNumber: 4,
        title: 'Ajukan Izin / Sakit & Hubungi Pembimbing Terkait',
        summary:
          'Pengajuan Izin/Sakit atau Koreksi Absensi mencegah status Alpa dan tetap membuka pencatatan jurnal periode 5 hari.',
        details: [
          'Kirim Izin (maks. H-1) atau Sakit pada tab Izin & Sakit dengan lampiran keterangan yang jelas.',
          'Setelah mengirim pengajuan, ikuti notifikasi pengingat untuk mengonfirmasi langsung ke Admin Tempat Praktik dan Guru Pembimbing yang tertera.',
        ],
        tip: 'Periksa kalender bulanan Anda secara rutin untuk memastikan tidak ada tanggal berwarna merah (Alpa) atau abu-abu belum check-out.',
        targetTab: 'izin',
        targetLabel: 'Buka Izin & Sakit',
      },
      {
        stepNumber: 5,
        title: 'Pantau Nilai Kompetensi, Bintang Jurnal & Portofolio',
        summary:
          'Lihat perkembangan 4 aspek nilai mentor industri, bintang jurnal, serta tanggapi Warning jika ada.',
        details: [
          'Buka tab Progres & Warning untuk memeriksa persentase kehadiran efektif serta grafik nilai Sikap, Disiplin, Keterampilan, dan Inisiatif.',
          'Cetak portofolio & rekap jurnal dari sub-tab Rekap & Cetak bila diminta pembimbing.',
        ],
        tip: 'Pastikan seluruh jurnal periode 5 hari mendapat bintang baik dari Admin Industri maupun Guru Pembimbing.',
        targetTab: 'perkembangan',
        targetLabel: 'Buka Progres & Warning',
      },
    ],
  },
  admin_industri: {
    role: 'admin_industri',
    roleTitle: 'Admin Tempat Praktik / Mentor Industri (v1.4)',
    shortTitle: 'Admin Industri',
    tagline:
      'Kelola profil & Google View lokasi, validasi berjenjang absen/jurnal 5 hari, serta buka kunci absen siswa (maks. 3x).',
    primaryGoal:
      'Mengelola identitas tempat praktik & ulasan Google View, mengedit penempatan/shift siswa di lokasinya, memvalidasi absen & jurnal 5 hari terlebih dahulu sebelum Guru, dan membantu buka kunci absen darurat maksimal 3x.',
    mindMapCenterTitle: 'Kendali Admin Industri v1.4',
    mindMapCenterSubtitle: 'Validasi & Profil Lokasi',
    branches: [
      {
        id: 'ind-b1',
        title: '1. Profil Lokasi & Google View',
        subtitle: 'Edit lokasi, koordinat, radius <=250 m & review Google',
        accentHex: '#15803D',
        targetTab: 'lokasi',
        nodes: [
          'Edit detail tempat praktik, GPS & radius maksimal 250 meter',
          'Isi Link Google View / Maps, Foto Google, Rating & Ringkasan Review',
          'Tampilkan detail lengkap lokasi (Admin, shift, QR & review Google)',
          'Slideshow lokasi otomatis tampil di Dashboard & halaman Login',
        ],
      },
      {
        id: 'ind-b2',
        title: '2. Penempatan & Shift Terisolasi',
        subtitle: 'Privasi lintas tempat praktik terjaga',
        accentHex: '#1D4ED8',
        targetTab: 'jadwal',
        nodes: [
          'Hanya melihat siswa di lokasi sendiri (siswa lokasi lain tidak tampil)',
          'Validasi penempatan masuk, edit divisi/bagian & shift siswa',
          'Kelola Master Shift & jadwal bulanan khusus tempat praktik',
          'QR Dinamis lokasi dipindai/diinput siswa saat absensi 06:00–24:00',
        ],
      },
      {
        id: 'ind-b3',
        title: '3. Validasi Absen & Jurnal 5 Hari',
        subtitle: 'Validasi tahap 1 sebelum Guru & Buka Kunci 3x',
        accentHex: '#B6862C',
        targetTab: 'jurnal',
        nodes: [
          'Validasi peran tugas, check-in/out & nilai 4 kompetensi siswa',
          'Review Jurnal Periode 5 Hari (validasi wajib maks. 3 hari stl siswa isi)',
          'Gunakan tombol Buka Kunci Absen (maks. 3x) bila siswa terblokir jurnal',
          'Data tanpa absen pulang lewat hari otomatis ditandai Alpa',
        ],
      },
      {
        id: 'ind-b4',
        title: '4. Izin, Koreksi & Kalender',
        subtitle: 'Verifikasi operasional & ekspor CSV',
        accentHex: '#112238',
        targetTab: 'izin',
        nodes: [
          'Verifikasi Izin, Sakit & Koreksi Absensi siswa lokasi sendiri',
          'Pantau Kalender Absensi Bulanan berwarna tiap siswa',
          'Cetak Rekap Jurnal 5 Hari & Portofolio siswa lokasi',
          'Ekspor laporan CSV penilaian akhir industri',
        ],
      },
    ],
    tutorials: [
      {
        stepNumber: 1,
        title: 'Lengkapi Profil Tempat Praktik, Radius ≤ 250 m & Google View',
        summary:
          'Admin Tempat Praktik dan Super Admin sama-sama dapat memperbarui profil lokasi, titik GPS, serta tautan Google View & ulasan.',
        details: [
          'Buka tab Profil & Rekap Lokasi: atur nama, alamat, titik GPS (maksimal radius 250 m), serta Link Google View / Maps, Link Foto Google View, Rating, Jumlah Ulasan, dan Ringkasan Review.',
          'Gunakan tombol Detail Lengkap Lokasi atau kartu Slideshow di Dashboard untuk meninjau daftar seluruh Admin Tempat Praktik dan tampilan review Google.',
        ],
        tip: 'Foto & review Google yang valid langsung berputar di Slideshow halaman login dan dashboard seluruh pengguna.',
        targetTab: 'lokasi',
        targetLabel: 'Kelola Lokasi & Google View',
      },
      {
        stepNumber: 2,
        title: 'Kelola Siswa Lokasi Sendiri, Edit Divisi & Jadwal Shift',
        summary:
          'Sistem menjaga isolasi data: Admin hanya dapat melihat dan mengelola siswa yang ditempatkan di tempat praktiknya.',
        details: [
          'Validasi siswa baru yang diajukan Guru pada Dashboard Tempat Praktik atau tab Validasi & Evaluasi.',
          'Sesuaikan divisi/bagian praktik dan shift siswa (termasuk generator jadwal bulanan) melalui tab Jadwal & Shift.',
        ],
        tip: 'Saat siswa pindah tempat praktik, pengingat otomatis akan menyebut nama Admin Lokasi dan Guru Pembimbingnya.',
        targetTab: 'jadwal',
        targetLabel: 'Buka Jadwal & Shift',
      },
      {
        stepNumber: 3,
        title: 'Validasi Absensi, Peran Tugas & Nilai Kompetensi (1–5)',
        summary:
          'Admin Tempat Praktik memvalidasi absensi terlebih dahulu sebelum Guru Pembimbing dapat melakukan validasi tahap kedua.',
        details: [
          'Buka tab Validasi & Evaluasi untuk memeriksa check-in, check-out, status Tugas Luar/Lembur, serta status Alpa bagi yang tidak absen pulang.',
          'Klik Validasi & Nilai untuk menetapkan skor Sikap, Disiplin, Keterampilan, dan Inisiatif.',
        ],
        tip: 'Periksa tab Kalender Bulanan di Validasi & Evaluasi untuk melihat pola kedisiplinan siswa secara visual.',
        targetTab: 'validasi',
        targetLabel: 'Buka Validasi & Evaluasi',
      },
      {
        stepNumber: 4,
        title: 'Validasi Jurnal 5 Hari & Kelola Buka Kunci Absen (Maks. 3x)',
        summary:
          'Validasi jurnal periode 5 hari dilakukan paling lambat 3 hari setelah siswa mengisi; buka kunci darurat tersedia maksimal 3x.',
        details: [
          'Masuk ke tab Jurnal Siswa, tinjau ringkasan kegiatan Periode 5 Hari beserta bukti foto Drive/Sosmed, lalu beri bintang (1–5) & komentar.',
          'Jika siswa terkunci tidak bisa absen karena keterlambatan jurnal/validasi, gunakan tombol Buka Kunci Absen pada Dashboard (kuota maksimal 3x per siswa).',
        ],
        tip: 'Validasi jurnal Anda menjadi syarat agar Guru Pembimbing dapat memberikan evaluasi lanjutan.',
        targetTab: 'jurnal',
        targetLabel: 'Buka Jurnal Siswa',
      },
      {
        stepNumber: 5,
        title: 'Verifikasi Izin/Sakit, Koreksi & Unduh Rekap Lokasi',
        summary:
          'Tindak lanjuti pengajuan Izin, Sakit, dan Koreksi Absensi agar rekap bulanan siswa akurat.',
        details: [
          'Buka tab Izin & Sakit untuk menyetujui/menolak permohonan siswa disertai catatan.',
          'Unduh Ekspor CSV dari tab Profil & Rekap Lokasi untuk dokumentasi mitra industri.',
        ],
        tip: 'Semua persetujuan koreksi atau perubahan absensi otomatis terekam di Audit Trail sekolah.',
        targetTab: 'izin',
        targetLabel: 'Buka Izin & Sakit',
      },
    ],
  },
  guru: {
    role: 'guru',
    roleTitle: 'Guru Pembimbing Program HITS (v1.4)',
    shortTitle: 'Guru Pembimbing',
    tagline:
      'Daftarkan siswa bimbingan & penempatan, validasi berjenjang pasca-industri, jurnal kunjungan + rubrik 1–5, dan buka kunci 3x.',
    primaryGoal:
      'Mengelola daftar siswa bimbingan, menempatkan siswa ke lokasi praktik, melakukan kunjungan lapangan dengan penilaian observasi 1–5, memvalidasi absen & jurnal setelah Admin Industri, serta memantau Warning Center.',
    mindMapCenterTitle: 'Supervisi Guru Pembimbing v1.4',
    mindMapCenterSubtitle: 'Monitoring & Kunjungan Industri',
    branches: [
      {
        id: 'gru-b1',
        title: '1. Bimbingan & Penempatan',
        subtitle: 'Tarik siswa bimbingan & tempatkan ke mitra',
        accentHex: '#1D4ED8',
        targetTab: 'jadwal',
        nodes: [
          'Daftarkan/tarik siswa menjadi bimbingan via Siswa & Perkembangan',
          'Tempatkan siswa satuan/masal ke mitra (otomatis reminder kontak Admin & Guru)',
          'Lihat Slideshow Google View & Detail Lengkap Lokasi praktik siswa',
          'Gunakan Buka Kunci Absen (maks. 3x) untuk siswa yang terkunci jurnal',
        ],
      },
      {
        id: 'gru-b2',
        title: '2. Kunjungan Industri & Rubrik 1–5',
        subtitle: 'Wajib kunjungi lokasi & observasi seluruh siswa',
        accentHex: '#15803D',
        targetTab: 'kunjungan',
        nodes: [
          'Wajib kunjungi minimal 1 tempat praktik & upload dokumen/foto kunjungan',
          'Isi deskripsi kegiatan, kendala, catatan & wawancara umum dgn Admin',
          'Nilai tabel observasi seluruh siswa saat itu (rentang 1–5 dropdown)',
          'Aspek: Kedisiplinan, Sikap & Etika, Inisiatif & Belajar, Kesesuaian Kinerja',
        ],
      },
      {
        id: 'gru-b3',
        title: '3. Validasi Berjenjang & Jurnal 5 Hari',
        subtitle: 'Validasi setelah Admin Industri (batas tunda 3 jurnal)',
        accentHex: '#B6862C',
        targetTab: 'jurnal',
        nodes: [
          'Validasi jurnal periode 5 hari & absen HANYA setelah divalidasi Industri',
          'Tunda validasi Guru > 3 jurnal mengunci absensi siswa hingga diselesaikan',
          'Beri Bintang Guru 1–5, catatan tindak lanjut & cetak rekap berkop surat',
        ],
      },
      {
        id: 'gru-b4',
        title: '4. Warning Center, Alpa & Rekap',
        subtitle: 'Deteksi dini, kalender & koreksi',
        accentHex: '#B91C1C',
        targetTab: 'warning',
        nodes: [
          'Pantau status Alpa otomatis bagi siswa yang tidak absen pulang',
          'Jalankan Pindai Warning Otomatis & tindak lanjuti Warning Manual',
          'Verifikasi Izin, Sakit, Koreksi & pantau Kalender Absensi Bulanan',
          'Ekspor Rekap CSV bimbingan & Portofolio Siswa',
        ],
      },
    ],
    tutorials: [
      {
        stepNumber: 1,
        title: 'Daftarkan Siswa Bimbingan & Tempatkan ke Lokasi Praktik',
        summary:
          'Guru Pembimbing dapat mendaftarkan/menarik siswa sebagai bimbingannya lalu menempatkan ke mitra industri.',
        details: [
          'Di tab Siswa & Perkembangan, gunakan panel Klaim / Tarik Siswa Bimbingan untuk mengelola daftar siswa Anda.',
          'Di tab Jadwal & Data Praktik, tempatkan siswa satuan atau masal ke tempat praktik; sistem menampilkan notifikasi pengingat kontak Admin Lokasi & Guru Pembimbing.',
        ],
        tip: 'Anda juga dapat membuka Detail Lokasi untuk mengecek nama Admin Tempat Praktik dan review Google mitra.',
        targetTab: 'jadwal',
        targetLabel: 'Buka Jadwal & Data Praktik',
      },
      {
        stepNumber: 2,
        title: 'Wajib Isi Jurnal Kunjungan Industri & Penilaian Observasi (1–5)',
        summary:
          'Setiap Guru Pembimbing wajib melakukan kunjungan ke tempat praktik dan menilai seluruh siswa aktif di lokasi tersebut.',
        details: [
          'Buka tab Kunjungan Industri, pilih lokasi tujuan, unggah bukti foto/dokumen kunjungan, serta isi deskripsi, kendala, dan rangkuman wawancara umum bersama Admin.',
          'Pada tabel observasi seluruh siswa yang bertugas saat itu, isi dropdown nilai 1–5 untuk Kedisiplinan, Sikap Kerja & Etika, Inisiatif & Kemampuan Belajar, serta Kesesuaian Kompetensi & Kinerja.',
        ],
        tip: 'Pemberitahuan pengingat di Dashboard akan otomatis hilang setelah minimal 1 laporan kunjungan tersimpan.',
        targetTab: 'kunjungan',
        targetLabel: 'Buka Kunjungan Industri',
      },
      {
        stepNumber: 3,
        title: 'Validasi Jurnal 5 Hari & Absen Pasca-Industri (Maks. Tunda 3)',
        summary:
          'Validasi Guru dilakukan setelah Admin Tempat Praktik memvalidasi; penundaan lebih dari 3 jurnal mengunci absen siswa.',
        details: [
          'Buka tab Jurnal & Evaluasi untuk meninjau jurnal Periode 5 Hari yang sudah berstatus Industri: Tervalidasi, beri Bintang Guru (1–5) dan selesaikan.',
          'Untuk validasi absensi berjenjang, buka tab Rekap & Koreksi lalu klik Validasi Guru pada catatan yang sudah dinilai Admin Industri.',
        ],
        tip: 'Jika siswa terlanjur terkunci sementara menunggu proses, Anda dapat memakai Buka Kunci Absen (maksimal 3x per siswa).',
        targetTab: 'jurnal',
        targetLabel: 'Buka Jurnal & Evaluasi',
      },
      {
        stepNumber: 4,
        title: 'Kelola Warning Center & Pantau Alpa Otomatis',
        summary:
          'Tangani keterlambatan berulang, status Alpa akibat lupa absen pulang, serta jurnal tertunda.',
        details: [
          'Masuk ke tab Warning Center dan jalankan Pindai Otomatis atau terbitkan Warning Manual.',
          'Pantau respons klarifikasi siswa hingga masalah berstatus Resolved atau Closed.',
        ],
        tip: 'Cek Kalender Bulanan di tab Rekap & Koreksi untuk melihat warna kepatuhan absensi seluruh siswa bimbingan.',
        targetTab: 'warning',
        targetLabel: 'Buka Warning Center',
      },
      {
        stepNumber: 5,
        title: 'Verifikasi Izin/Koreksi & Cetak Portofolio / Rekap CSV',
        summary:
          'Pastikan seluruh permohonan Izin, Sakit, dan Koreksi Absen tertangani dan unduh laporan akhir.',
        details: [
          'Selesaikan antrean persetujuan Izin/Sakit dan Koreksi di bagian bawah tab Rekap & Koreksi.',
          'Gunakan Ekspor Rekap CSV atau sub-tab Portofolio Siswa di Jurnal & Evaluasi untuk mencetak laporan resmi.',
        ],
        tip: 'Slideshow Lokasi Praktik di Dashboard menampilkan ringkasan mitra aktif dan rating Google-nya.',
        targetTab: 'rekap',
        targetLabel: 'Buka Rekap & Koreksi',
      },
    ],
  },
  super_admin: {
    role: 'super_admin',
    roleTitle: 'Super Admin Sekolah (v1.4)',
    shortTitle: 'Super Admin',
    tagline:
      'Tata kelola akun & peran uji coba, master lokasi GPS + Google View, buka kunci darurat, audit penuh, dan backup tahunan.',
    primaryGoal:
      'Mengendalikan keamanan akses pengguna, mengelola lokasi praktik (koordinat, radius maks. 250 m & Google View), mengawasi validasi berjenjang & penguncian jurnal, serta mengelola audit trail dan backup tahun ajaran.',
    mindMapCenterTitle: 'Control Center Super Admin v1.4',
    mindMapCenterSubtitle: 'Tata Kelola & Keamanan Sistem',
    branches: [
      {
        id: 'sup-b1',
        title: '1. Manajemen Akun & Simulasi Peran',
        subtitle: 'Daftar masal, edit, beku, hapus & uji coba',
        accentHex: '#112238',
        targetTab: 'users',
        nodes: [
          'Registrasi masal Siswa, Guru & Admin (CSV) + ekspor kredensial',
          'Setujui pendaftaran, edit profil, bekukan, aktifkan & hapus akun',
          'Akses eksklusif Mode Simulasi Peran Uji Coba di bilah samping',
        ],
      },
      {
        id: 'sup-b2',
        title: '2. Lokasi, Google View & Penempatan',
        subtitle: 'Master GPS ≤250 m, Google Review & Buka Kunci 3x',
        accentHex: '#15803D',
        targetTab: 'penempatan',
        nodes: [
          'Tambah/Edit Lokasi GPS (radius maks. 250 m) bersama Admin Praktik',
          'Isi Link Google View, Foto Google, Rating, Jumlah & Ringkasan Ulasan',
          'Lihat Detail Lengkap Lokasi (Admin, QR, Shift & Review) dan Slideshow',
          'Tempatkan siswa satuan/masal + Buka Kunci Absen darurat (maks. 3x)',
        ],
      },
      {
        id: 'sup-b3',
        title: '3. Data Praktik, Alpa & Audit Trail',
        subtitle: 'Jurnal 5 hari, kalender & jejak perubahan',
        accentHex: '#B6862C',
        targetTab: 'audit',
        nodes: [
          'Pantau jurnal periode 5 hari, absensi 06:00–24:00 & Alpa tidak absen pulang',
          'Edit/hapus data absensi, jurnal, nilai & bintang jika diperlukan',
          'Audit seluruh perubahan Sebelum–Sesudah & riwayat login gagal',
        ],
      },
      {
        id: 'sup-b4',
        title: '4. Pengaturan & Backup Tahun Ajaran',
        subtitle: 'Kebijakan presensi, arsip & pemulihan',
        accentHex: '#1D4ED8',
        targetTab: 'settings',
        nodes: [
          'Atur toleransi terlambat, ambang warning & kewajiban QR dinamis',
          'Arsipkan sesi tahun ajaran (JSON/CSV) & bersihkan data uji coba',
          'Pulihkan cadangan atau aktifkan Mode Pantau Arsip (Read-Only)',
        ],
      },
    ],
    tutorials: [
      {
        stepNumber: 1,
        title: 'Kelola Pengguna, Approval Akun & Registrasi Masal CSV',
        summary:
          'Daftarkan Siswa, Guru Pembimbing, dan Admin Tempat Praktik secara satuan maupun masal, serta kelola status aktif akun.',
        details: [
          'Buka tab User & Approval Akun untuk menyetujui pendaftar baru, mengedit data, membekukan/mengaktifkan, atau mereset sandi pengguna.',
          'Gunakan Registrasi Masal (CSV) untuk impor cepat dan Download Username & Password bila diperlukan untuk pembagian akun.',
        ],
        tip: 'Mode Simulasi Peran Uji Coba di bilah samping tersedia eksklusif untuk Super Admin agar dapat memeriksa alur tiap peran.',
        targetTab: 'users',
        targetLabel: 'Buka User & Approval Akun',
      },
      {
        stepNumber: 2,
        title: 'Kelola Master Lokasi GPS, Google View & Detail Lengkap Mitra',
        summary:
          'Konfigurasikan titik GPS (radius maks. 250 m), Link Google View, Foto Google View, rating, dan ringkasan ulasan.',
        details: [
          'Di tab Lokasi & Penempatan, klik + Tambah Lokasi atau Edit Lokasi untuk mengisi koordinat, batas radius, dan data Google View.',
          'Klik tombol Detail pada kartu lokasi atau dari Slideshow Dashboard untuk melihat seluruh Admin Tempat Praktik, QR Dinamis, shift, dan review Google.',
        ],
        tip: 'Admin Tempat Praktik juga dapat mengedit detail lokasi & Google View untuk tempat praktiknya sendiri.',
        targetTab: 'penempatan',
        targetLabel: 'Buka Lokasi & Penempatan',
      },
      {
        stepNumber: 3,
        title: 'Atur Penempatan Siswa, Reminder Kontak & Buka Kunci Absen',
        summary:
          'Pasangkan siswa ke lokasi praktik secara satuan atau masal dan bantu buka kunci darurat bila diperlukan.',
        details: [
          'Gunakan tabel Penempatan Masal (sistem centang untuk 1 atau banyak siswa); setelah disimpan, sistem menyebutkan nama Admin Lokasi & Guru Pembimbing untuk dihubungi.',
          'Super Admin maupun Admin Tempat Praktik masing-masing dapat mengonfirmasi penempatan berstatus Menunggu Validasi Admin langsung dari tabel penempatan.',
          'Jadwal shift bulanan dapat diunggah lewat format Excel matriks (vertikal siswa × horizontal tanggal, kode 1=Pagi, 2=Middle, 3=Siang, 4=Libur) dengan jam mengikuti pengaturan admin.',
          'Pada tabel penempatan aktif, tombol Buka Kunci (maks. 3x) muncul bila siswa terkunci oleh tenggat jurnal 5 hari / validasi tertunda.',
        ],
        tip: 'Setiap mutasi penempatan atau perpindahan tempat praktik otomatis terekam dalam Histori Ditandai.',
        targetTab: 'penempatan',
        targetLabel: 'Kelola Penempatan',
      },
      {
        stepNumber: 4,
        title: 'Pantau Jurnal 5 Hari, Absensi 06:00–24:00 & Audit Trail',
        summary:
          'Awasi rekap cetak, kalender bulanan berwarna, status Alpa otomatis bagi yang lupa check-out, serta seluruh log perubahan.',
        details: [
          'Tab Jurnal, Absensi & Nilai menyediakan Rekap Cetak Jurnal, Portofolio Siswa, Kalender Bulanan, serta kontrol edit/hapus operasional.',
          'Tab Audit Trail & Login merekam perubahan sebelum-sesudah, buka kunci absen darurat, dan percobaan login gagal.',
        ],
        tip: 'Gunakan filter Histori Ditandai di Audit Trail untuk meninjau perubahan jadwal/tempat praktik oleh Admin maupun Guru.',
        targetTab: 'audit',
        targetLabel: 'Buka Audit Trail & Login',
      },
      {
        stepNumber: 5,
        title: 'Pengaturan Kebijakan & Backup Tahun Ajaran (JSON/CSV)',
        summary:
          'Sesuaikan parameter kedisiplinan dan amankan arsip tahunan sebelum pergantian gelombang PKL.',
        details: [
          'Masuk ke tab Pengaturan Sistem untuk mengatur toleransi keterlambatan, ambang warning otomatis, dan aturan QR dinamis.',
          'Pada panel Backup Tahun Ajaran, buat arsip tahun ajaran atau pulihkan snapshot kapan saja.',
        ],
        tip: 'Selalu lakukan backup sebelum melakukan Reset Data Demo atau pergantian tahun ajaran.',
        targetTab: 'settings',
        targetLabel: 'Buka Pengaturan Sistem',
      },
    ],
  },
};
