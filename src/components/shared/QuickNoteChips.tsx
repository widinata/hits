import React from 'react';
import { Sparkles } from 'lucide-react';

export const ATTENDANCE_QUICK_NOTES = [
  'Hadir tepat waktu & disiplin.',
  'Tugas sesuai jadwal shift.',
  'Perlu klarifikasi jam pulang.',
  'Sudah dikonfirmasi di lokasi praktik.',
] as const;

export const ADMIN_JOURNAL_QUICK_NOTES = [
  'Kegiatan sesuai SOP & aktif melayani.',
  'Performa baik, pertahankan kerapian & keramahan.',
  'Mohon lengkapi link bukti foto yang dapat diakses.',
  'Jelaskan langkah kerja dan hasil praktik lebih rinci.',
] as const;

export const TEACHER_JOURNAL_QUICK_NOTES = [
  'Refleksi jelas dan sesuai kompetensi keahlian.',
  'Dokumentasi lengkap, lanjutkan konsistensi belajar.',
  'Perlu pendalaman pada bagian solusi & refleksi.',
  'Koordinasikan evaluasi kompetensi dengan mentor industri.',
] as const;

interface QuickNoteChipsProps {
  presets: readonly string[];
  onPick: (note: string) => void;
  label?: string;
}

export const QuickNoteChips: React.FC<QuickNoteChipsProps> = ({
  presets,
  onPick,
  label = 'Catatan cepat:',
}) => (
  <div className="flex flex-wrap items-center gap-1.5">
    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 mr-0.5">
      <Sparkles className="w-3 h-3 text-amber-600" aria-hidden="true" />
      {label}
    </span>
    {presets.map((preset) => (
      <button
        key={preset}
        type="button"
        onClick={() => onPick(preset)}
        className="px-2 py-0.5 text-[11px] font-medium text-slate-700 bg-slate-100 hover:bg-blue-50 hover:text-blue-800 hover:border-blue-200 border border-slate-200 rounded-md transition-colors cursor-pointer"
      >
        + {preset}
      </button>
    ))}
  </div>
);
