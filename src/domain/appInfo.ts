export const APP_VERSION = '1.5';
export const APP_NAME = 'SimaPraktik HITS';
export const APP_INSTITUTION = 'SMK Negeri 1 Kubutambahan';
export const APP_PROGRAM = 'Program HITS · Jurusan Perhotelan';
export const APP_LAST_UPDATED_ISO = '2027-01-01';
export const APP_LAST_UPDATED_LABEL = '1 Januari 2027';

export interface AppChangelogEntry {
  version: string;
  date: string;
  dateLabel: string;
  title: string;
  summary: string;
  highlights: string[];
}

export interface DeveloperTeacherMatcher {
  teacherId?: string;
  userId?: string;
  nip?: string;
  email?: string;
  nameKeywords: string[];
}

export interface DeveloperTeamMember {
  id: string;
  name: string;
  role: string;
  organization: string;
  responsibility: string;
  contact?: string;
  teacherMatch: DeveloperTeacherMatcher;
}

export interface ResolvedDeveloperProfile {
  id: string;
  name: string;
  role: string;
  organization: string;
  responsibility: string;
  teacherId: string | null;
  nip: string | null;
  department: string | null;
  email: string | null;
  phone: string | null;
  avatarUrl: string | null;
  teacherMatched: boolean;
}

export interface TeacherLookupRow {
  id: string;
  userId: string;
  nip: string;
  name: string;
  department: string;
}

export interface UserLookupRow {
  id: string;
  name?: string;
  email?: string | null;
  phone?: string | null;
  avatarUrl?: string | null;
}

export const DEVELOPER_TEAM: DeveloperTeamMember[] = [
  {
    id: 'dev-wihendra',
    name: 'I Kadek Wihendradinata, S.Pd., M.Pd.',
    role: 'Inisiator, Arsitek Sistem & Koordinator Pengembang',
    organization: 'SMK Negeri 1 Kubutambahan · Program HITS',
    responsibility:
      'Merancang arsitektur sistem, alur validasi berjenjang, keamanan akun, integrasi Google Auth & Cloud SQL, serta mengelola rilis pembaruan aplikasi.',
    teacherMatch: {
      teacherId: 'tch-3',
      userId: 'usr-guru-3',
      nip: '198911032014021005',
      email: 'kadek.wihendra@smkhits.sch.id',
      nameKeywords: ['wihendradinata'],
    },
  },
  {
    id: 'dev-sumarta',
    name: 'I Gusti Bagus Sumarta, S.Pd, M.Pd.',
    role: 'Tim Pengembang Program HITS',
    organization: 'SMK Negeri 1 Kubutambahan · Program HITS',
    responsibility:
      'Mengembangkan alur PKL perhotelan, standar validasi jurnal & absensi 5 hari, rubrik penilaian kompetensi, serta penjaminan mutu bersama mitra industri.',
    teacherMatch: {
      teacherId: 'tch-1',
      userId: 'usr-guru-1',
      nip: '198105142006041009',
      email: 'gusti.sumarta@smkhits.sch.id',
      nameKeywords: ['bagus', 'sumarta'],
    },
  },
  {
    id: 'dev-eka-kusuma',
    name: 'I Gede Eka Kusuma Abdi',
    role: 'Tim Pengembang Program HITS',
    organization: 'SMK Negeri 1 Kubutambahan · Program HITS',
    responsibility:
      'Mendukung pengembangan fitur monitoring praktik, dokumentasi panduan pengguna, diagram alir, QnA, serta uji coba lapangan pada perangkat siswa.',
    teacherMatch: {
      teacherId: 'tch-2',
      userId: 'usr-guru-2',
      nip: '198608222010011012',
      email: 'gede.eka@smkhits.sch.id',
      nameKeywords: ['eka', 'kusuma'],
    },
  },
];

function normalizeLookupText(value?: string | null): string {
  return (value ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
}

export function resolveDeveloperTeamProfiles(
  teachers: TeacherLookupRow[],
  users: UserLookupRow[],
  options?: { includePhone?: boolean; members?: DeveloperTeamMember[] }
): ResolvedDeveloperProfile[] {
  const members = options?.members ?? DEVELOPER_TEAM;
  const includePhone = options?.includePhone ?? true;
  const userById = new Map<string, UserLookupRow>();
  for (const user of users) {
    userById.set(user.id, user);
  }

  return members.map((member) => {
    const matcher = member.teacherMatch;
    const matchedTeacher =
      (matcher.teacherId
        ? teachers.find((t) => t.id === matcher.teacherId)
        : undefined) ??
      (matcher.userId
        ? teachers.find((t) => t.userId === matcher.userId)
        : undefined) ??
      (matcher.nip
        ? teachers.find((t) => t.nip.trim() === matcher.nip?.trim())
        : undefined) ??
      (matcher.email
        ? teachers.find((t) => {
            const u = userById.get(t.userId);
            return normalizeLookupText(u?.email) === normalizeLookupText(matcher.email);
          })
        : undefined) ??
      teachers.find((t) => {
        const normName = normalizeLookupText(t.name);
        return (
          matcher.nameKeywords.length > 0 &&
          matcher.nameKeywords.every((kw) => normName.includes(normalizeLookupText(kw)))
        );
      });

    const matchedUser = matchedTeacher
      ? userById.get(matchedTeacher.userId)
      : matcher.userId
      ? userById.get(matcher.userId)
      : undefined;

    const cleanEmail = matchedUser?.email?.trim() || member.contact?.trim() || null;
    const cleanPhone =
      includePhone && matchedUser?.phone?.trim() ? matchedUser.phone.trim() : null;
    const cleanAvatar = matchedUser?.avatarUrl?.trim() || null;

    return {
      id: member.id,
      name: member.name,
      role: member.role,
      organization: member.organization,
      responsibility: member.responsibility,
      teacherId: matchedTeacher?.id ?? null,
      nip: matchedTeacher?.nip?.trim() || null,
      department: matchedTeacher?.department?.trim() || null,
      email: cleanEmail,
      phone: cleanPhone,
      avatarUrl: cleanAvatar,
      teacherMatched: Boolean(matchedTeacher),
    };
  });
}

export const APP_CHANGELOG: AppChangelogEntry[] = [
  {
    version: '1.5',
    date: '2027-01-01',
    dateLabel: '1 Januari 2027',
    title: 'Counting Rasio 4/3/2/6, Absen Terblokir, Media Sosial & Login Google RS256',
    summary:
      'Menambahkan counting rasio informatif Jurnal & Absen (dibuat/val.admin/val.guru/seharusnya) dengan rincian per siswa, per guru, per admin, dan per tempat praktik; melengkapi menu Absen Terblokir, rekomendasi media sosial & blokir Jurnal/CV sebelum profil lengkap; serta memperbaiki sinkronisasi kolom otomatis (42703) dan verifikasi Google di Vercel.',
    highlights: [
      'Menambahkan counting rasio Jurnal & Absen berformat dibuat/val.admin/val.guru/seharusnya (contoh: 4/3/2/6 = 4 dibuat, 3 validasi admin, 2 validasi guru, dari 6 seharusnya) di panel notifikasi & pop-up urgen lengkap dengan rincian Per Siswa, Per Guru, Per Admin, dan Per Tempat Praktik.',
      'Menambahkan rekomendasi tautan media sosial (Instagram, TikTok, LinkedIn, lainnya) bagi semua peran, pengingat Foto Profil, serta pemblokiran menu Lihat Jurnal & Pratinjau/Unduh CV bagi siswa yang belum melengkapi identitas wajib.',
      'Menambahkan menu khusus Absen Terblokir (jurnal belum dibuat/divalidasi >3x) dan penanda warna ungu lembut beserta keterangan perubahan pada baris absensi yang diubah oleh Admin.',
      'Menambahkan fitur Hapus Jadwal (satuan maupun masal per bulan/rentang tanggal dengan alasan wajib & absensi tetap aman) serta hak Validasi Super Admin atas nama Admin Industri atau Guru dengan catatan kepentingan yang tampil pada tampilan jurnal, cetak/rekap, CSV, Excel, dan PDF.',
      'Memperbaiki error kolom database (42703) lewat sinkronisasi skema otomatis serta memulihkan verifikasi token Masuk dengan Google berbasis kriptografi bawaan Node.js (RS256) agar stabil di Vercel.',
      'Menyempurnakan Tentang Aplikasi (versi, tanggal update, profil tim pengembang HITS dari data guru, riwayat khusus Super Admin), warna notifikasi burgundy lembut, serta seluruh Tutorial, Diagram Alir & QnA v1.5.',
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
