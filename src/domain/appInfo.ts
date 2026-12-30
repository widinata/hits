export const APP_VERSION = '1.5';
export const APP_NAME = 'SimaPraktik HITS';
export const APP_INSTITUTION = 'SMK Negeri 1 Kubutambahan';
export const APP_PROGRAM = 'Program HITS · Jurusan Perhotelan';
export const APP_LAST_UPDATED_ISO = '2026-12-29';
export const APP_LAST_UPDATED_LABEL = '29 Desember 2026';

export interface DeveloperTeamMember {
  id: string;
  name: string;
  role: string;
  organization: string;
  responsibility: string;
  contact?: string;
}

export interface AppChangelogEntry {
  version: string;
  date: string;
  dateLabel: string;
  title: string;
  summary: string;
  highlights: string[];
}

export const DEVELOPER_TEAM: DeveloperTeamMember[] = [
  {
    id: 'dev-lead',
    name: 'I Kadek Wihendradinata',
    role: 'Inisiator, Arsitek Sistem & Koordinator Pengembang',
    organization: 'SMK Negeri 1 Kubutambahan · Program HITS',
    responsibility:
      'Merancang arsitektur sistem, alur validasi berjenjang, keamanan akun, integrasi Google Auth & Cloud SQL, serta mengelola rilis pembaruan aplikasi.',
    contact: 'dinata.wihendra@gmail.com',
  },
  {
    id: 'dev-team-hits',
    name: 'Tim Pengembang Program HITS',
    role: 'Pengembangan Alur PKL, Dokumentasi & Tutorial',
    organization: 'Jurusan Perhotelan · SMK Negeri 1 Kubutambahan',
    responsibility:
      'Menyusun aturan jurnal 5 hari, format Excel jadwal shift lintas bulan, rubrik penilaian kompetensi, panduan penggunaan, diagram alir, dan QnA.',
  },
  {
    id: 'dev-qa-partners',
    name: 'Guru Pembimbing & Mitra Industri',
    role: 'Penjaminan Mutu (UAT) & Validasi Lapangan',
    organization: 'Jejaring DUDI Perhotelan Bali Utara',
    responsibility:
      'Menguji alur presensi GPS/QR, Tugas Luar saat minim sinyal, sinkronisasi validasi absen dan jurnal, serta evaluasi usability pada perangkat siswa.',
  },
];

export const APP_CHANGELOG: AppChangelogEntry[] = [
  {
    version: '1.5',
    date: '2026-12-29',
    dateLabel: '29 Desember 2026',
    title: 'Tentang Aplikasi, Profil Pengembang, Login Google & Notifikasi Elegan',
    summary:
      'Menambahkan halaman informasi versi & tim pengembang, memulihkan login Google untuk hosting Vercel, memperhalus warna peringatan urgen, serta menyelaraskan tutorial v1.5.',
    highlights: [
      'Menambahkan panel dan modal Tentang Aplikasi berisi versi aplikasi, tanggal update, profil tim pengembang, serta riwayat pembaruan lengkap dengan versi dan tanggal di setiap rilis.',
      'Memulihkan tombol Masuk dengan Google beserta verifikasi token server (POST /api/auth/firebase), pemilih akun otomatis, header popup Vercel, dan pesan error berbahasa Indonesia.',
      'Menyesuaikan warna notifikasi & pop-up urgen menjadi palet burgundy lembut, krem-blush hangat, dan emas sampanye dengan denyut halus yang nyaman dilihat (termasuk mode gelap).',
      'Menampilkan pop-up peringatan urgen dan menempatkan panel notifikasi di paling atas dasbor Admin Industri, Guru Pembimbing, dan Super Admin untuk permintaan koreksi serta izin/sakit.',
      'Memperbarui seluruh Tutorial, Diagram Alir, dan QnA ke versi 1.5.',
    ],
  },
  {
    version: '1.4',
    date: '2026-12-28',
    dateLabel: '28 Desember 2026',
    title: 'Jurnal 5 Hari, Validasi Terpadu & Jadwal Excel Lintas Bulan',
    summary:
      'Menyederhanakan siklus jurnal 5 hari praktik, mempercepat validasi absen bersama jurnal, serta memperjelas bulan pada template Excel jadwal shift.',
    highlights: [
      'Aturan jurnal dihitung 5 hari setelah absensi pertama (Izin, Sakit, Alpa, dan Tugas Luar tetap dihitung; jadwal libur dikecualikan).',
      'Validasi jurnal sekaligus absensi 5 hari terakhir melalui tabel validasi per hari pada akun Admin Industri dan Guru Pembimbing.',
      'Template Excel daftar shift kini mendukung pilihan bulan target (termasuk Bulan Berikutnya & +2 Bulan) dengan kolom Bulan (YYYY-MM).',
      'Penyesuaian panduan jam mulai/berakhir shift masing-masing siswa dan radius absensi sesuai setingan admin dalam batas maksimal.',
    ],
  },
  {
    version: '1.3',
    date: '2026-12-20',
    dateLabel: '20 Desember 2026',
    title: 'Alternatif Tugas Luar, Mode Offline & Identitas CV Siswa',
    summary:
      'Memperkuat keandalan absensi di area minim sinyal, menambah kemudahan login dengan NIS, serta menyiapkan portofolio CV siswa.',
    highlights: [
      'Alternatif absen Tugas Luar dengan bukti foto selfie ketika GPS error atau perangkat sedang offline, lengkap dengan antrean sinkronisasi otomatis.',
      'Penambahan modul Identitas & CV siswa agar data praktik siap diunduh sebagai Curriculum Vitae resmi.',
      'Dukungan login menggunakan NIS siswa, wajib ganti kata sandi default (hits2026), dan penataan ulang peta menu per peran.',
    ],
  },
  {
    version: '1.2',
    date: '2026-12-10',
    dateLabel: '10 Desember 2026',
    title: 'Integrasi Triangle System, Audit Trail & Arsip Tahunan',
    summary:
      'Fondasi kolaborasi empat peran (Siswa, Admin Industri, Guru, Super Admin) dengan jejak audit dan cadangan data tahun ajaran.',
    highlights: [
      'Alur terpadu penempatan siswa, validasi berjenjang, penilaian kompetensi, dan penerbitan warning pembinaan.',
      'Audit Trail perubahan data asli sebelum–sesudah beserta pencatatan riwayat login.',
      'Fitur backup/pemulihan arsip tahun ajaran (JSON/CSV) dengan mode pantau Read-Only.',
    ],
  },
];
