import React from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Info,
  PenLine,
  XCircle,
} from 'lucide-react';

type Tone = 'success' | 'warning' | 'danger' | 'neutral' | 'info' | 'edited';

const DISPLAY_LABEL_MAP: Record<string, string> = {
  // Journal statuses
  Draft: 'Draf',
  Submitted: 'Terkirim (Menunggu Admin)',
  'Reviewed by Admin': 'Disetujui Admin (Menunggu Guru)',
  'Reviewed by Teacher': 'Dinilai Guru',
  'Revision Required': 'Perlu Revisi',
  'Late Submission': 'Terlambat Kirim',
  Completed: 'Selesai',

  // Request / Correction / Warning statuses
  'Waiting Verification': 'Menunggu Verifikasi',
  'Waiting Response': 'Menunggu Tanggapan',
  'In Progress': 'Sedang Diproses',
  Assigned: 'Ditugaskan',
  Approved: 'Disetujui',
  Rejected: 'Ditolak',
  Resolved: 'Selesai Ditangani',
  Closed: 'Ditutup',

  // Account & Log statuses
  active: 'Aktif',
  pending_approval: 'Menunggu Persetujuan',
  locked: 'Terkunci',
  Success: 'Berhasil',
  Failed: 'Gagal',

  // Priority labels
  Critical: 'Kritis',
  High: 'Tinggi',
  Medium: 'Sedang',
};

const NEXT_ACTION_HINT_MAP: Record<string, string> = {
  Draft: 'Masih draf — silakan lengkapi dan kirim jurnal.',
  Submitted: 'Tindak lanjut: Admin Tempat Praktik memeriksa jurnal & memberi bintang.',
  'Reviewed by Admin': 'Tindak lanjut: Guru Pembimbing memvalidasi jurnal & memberi bintang.',
  'Reviewed by Teacher': 'Jurnal sudah dinilai Admin & Guru.',
  'Revision Required': 'Tindak lanjut: Siswa memperbaiki jurnal dan mengirim ulang.',
  Completed: 'Seluruh proses jurnal selesai.',
  'Menunggu validasi': 'Tindak lanjut: Admin Tempat Praktik / Guru memvalidasi kehadiran.',
  'Menunggu Validasi Admin': 'Tindak lanjut: Admin Tempat Praktik mengonfirmasi penempatan siswa.',
  'Menunggu tindak lanjut guru': 'Tindak lanjut: Guru Pembimbing meninjau & menindaklanjuti.',
  'Perlu Klarifikasi': 'Tindak lanjut: Siswa/Admin memberikan klarifikasi.',
  'Waiting Verification': 'Tindak lanjut: Admin / Guru memverifikasi pengajuan.',
  'Waiting Response': 'Tindak lanjut: Siswa / pembimbing memberikan tanggapan.',
  pending_approval: 'Tindak lanjut: Super Admin menyetujui & memetakan akun.',
  locked: 'Akun dikunci — hubungi Super Admin sekolah.',
  Alpa: 'Jika terdapat kendala absensi/lupa pulang, ajukan koreksi ke pembimbing.',
};

export function formatStatusLabelId(value: string): string {
  return DISPLAY_LABEL_MAP[value] ?? value;
}

export function getStatusNextActionHint(value: string): string | undefined {
  return NEXT_ACTION_HINT_MAP[value];
}

const TONE_MAP: Record<string, Tone> = {
  Hadir: 'success',
  'Tepat Waktu': 'success',
  Valid: 'success',
  Approved: 'success',
  Completed: 'success',
  Resolved: 'success',
  Closed: 'neutral',
  active: 'success',
  Aktif: 'success',
  Aman: 'success',
  Berhasil: 'success',
  Success: 'success',

  Terlambat: 'warning',
  'Pulang Mendahului': 'warning',
  'Menunggu validasi': 'warning',
  'Menunggu Validasi Admin': 'warning',
  'Waiting Verification': 'warning',
  'Late Submission': 'warning',
  'Revision Required': 'warning',
  'Perlu bimbingan': 'warning',
  'Perlu perhatian': 'warning',
  'Perlu Klarifikasi': 'warning',
  'Menunggu tindak lanjut guru': 'warning',
  pending_approval: 'warning',
  Medium: 'warning',
  High: 'warning',
  'Waiting Response': 'warning',
  'In Progress': 'info',
  Assigned: 'info',
  Submitted: 'info',
  'Reviewed by Admin': 'info',
  'Reviewed by Teacher': 'success',
  'Absen diperbaiki': 'edited',
  'Absen dikoreksi oleh admin': 'edited',

  'Tugas Luar': 'info',
  Lembur: 'info',
  Izin: 'info',
  Sakit: 'info',
  Draft: 'neutral',
  'Belum Absen': 'neutral',
  'Belum dijadwalkan': 'neutral',

  Alpa: 'danger',
  Ditolak: 'danger',
  Rejected: 'danger',
  'Tidak Valid': 'danger',
  Critical: 'danger',
  locked: 'danger',
  Failed: 'danger',
};

const STYLE_MAP: Record<Tone, string> = {
  success: 'text-emerald-700',
  warning: 'text-amber-700',
  danger: 'text-red-700',
  info: 'text-blue-700',
  edited: 'text-violet-800 font-semibold',
  neutral: 'text-slate-600',
};

export const StatusLabel: React.FC<{ value: string; className?: string }> = ({
  value,
  className = '',
}) => {
  const tone: Tone = TONE_MAP[value] ?? 'neutral';
  const displayLabel = formatStatusLabelId(value);
  const hint = getStatusNextActionHint(value);
  const Icon =
    tone === 'success'
      ? CheckCircle2
      : tone === 'danger'
      ? XCircle
      : tone === 'warning'
      ? AlertTriangle
      : tone === 'edited'
      ? PenLine
      : tone === 'info'
      ? Info
      : Clock;

  return (
    <span
      title={hint}
      className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${STYLE_MAP[tone]} ${className}`}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{displayLabel}</span>
    </span>
  );
};

export const PriorityLabel: React.FC<{ priority: 'Critical' | 'High' | 'Medium' }> = ({
  priority,
}) => {
  const color =
    priority === 'Critical'
      ? 'text-red-700 font-semibold'
      : priority === 'High'
      ? 'text-amber-700 font-semibold'
      : 'text-slate-700 font-medium';
  const Icon = priority === 'Critical' ? AlertCircle : AlertTriangle;

  return (
    <span className={`inline-flex items-center gap-1.5 text-xs whitespace-nowrap ${color}`}>
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{formatStatusLabelId(priority)}</span>
    </span>
  );
};
