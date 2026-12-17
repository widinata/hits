import React from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Info,
  XCircle,
} from 'lucide-react';

type Tone = 'success' | 'warning' | 'danger' | 'neutral' | 'info';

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
  'Absen diperbaiki': 'info',
  'Absen dikoreksi oleh admin': 'info',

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
  neutral: 'text-slate-600',
};

export const StatusLabel: React.FC<{ value: string; className?: string }> = ({
  value,
  className = '',
}) => {
  const tone: Tone = TONE_MAP[value] ?? 'neutral';
  const Icon =
    tone === 'success'
      ? CheckCircle2
      : tone === 'danger'
      ? XCircle
      : tone === 'warning'
      ? AlertTriangle
      : tone === 'info'
      ? Info
      : Clock;

  return (
    <span
      className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${STYLE_MAP[tone]} ${className}`}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{value}</span>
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
      <span>{priority}</span>
    </span>
  );
};
