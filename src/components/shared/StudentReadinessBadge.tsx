import React from 'react';
import type {
  StudentHighlightStatus,
  StudentReadinessStatus,
} from '../../domain/rules';

export type ReadinessBadgeStatus = StudentHighlightStatus | StudentReadinessStatus;

const STATUS_STYLE_MAP: Record<
  Exclude<ReadinessBadgeStatus, 'ok'>,
  { chip: string; dot: string; defaultLabel: string }
> = {
  unassigned: {
    chip: 'bg-[#F8ECEA] text-[#7A2F35] border border-[#DFBFBA]',
    dot: 'bg-[#9E3D43]',
    defaultLabel: 'Belum Bertugas',
  },
  no_schedule: {
    chip: 'bg-amber-100 text-amber-950 border border-amber-500',
    dot: 'bg-amber-500',
    defaultLabel: 'Belum Dapat Jadwal',
  },
  missing_journal: {
    chip: 'bg-orange-100 text-orange-950 border border-orange-400',
    dot: 'bg-orange-600',
    defaultLabel: 'Belum Buat Jurnal',
  },
  pending_validation: {
    chip: 'bg-yellow-100 text-yellow-950 border border-yellow-400',
    dot: 'bg-yellow-600',
    defaultLabel: 'Perlu Validasi/Nilai',
  },
};

export interface StudentReadinessNameProps {
  name: string;
  status: ReadinessBadgeStatus;
  label?: string;
  classNameSuffix?: string;
  detail?: string;
  showStatusLabel?: boolean;
  darkSurface?: boolean;
  compact?: boolean;
}

/**
 * Renders a student name highlighted with a high-contrast color badge when the
 * student is unassigned, missing a schedule, missing a required journal, or
 * waiting for validation/scoring.
 */
export const StudentReadinessName: React.FC<StudentReadinessNameProps> = ({
  name,
  status,
  label,
  classNameSuffix,
  detail,
  showStatusLabel = true,
  darkSurface = false,
  compact = false,
}) => {
  if (status === 'ok') {
    return (
      <span className={darkSurface ? 'font-semibold text-white' : 'font-semibold text-slate-900'}>
        {name}
        {classNameSuffix && (
          <span className={darkSurface ? 'font-normal text-slate-300' : 'font-normal text-slate-500'}>
            {' '}
            ({classNameSuffix})
          </span>
        )}
      </span>
    );
  }

  const style = STATUS_STYLE_MAP[status];
  const displayLabel = label ?? style.defaultLabel;
  const darkChipMap: Record<Exclude<ReadinessBadgeStatus, 'ok'>, string> = {
    unassigned: 'bg-red-500/30 text-red-100 border border-red-300/70',
    no_schedule: 'bg-amber-400/30 text-amber-100 border border-amber-300/70',
    missing_journal: 'bg-orange-500/30 text-orange-100 border border-orange-300/70',
    pending_validation: 'bg-yellow-400/30 text-yellow-100 border border-yellow-300/70',
  };
  const chipClasses = darkSurface ? darkChipMap[status] : style.chip;

  return (
    <span
      title={detail ?? displayLabel}
      className={`inline-flex items-center gap-1.5 rounded-md font-bold leading-tight ${chipClasses} ${
        compact ? 'px-1.5 py-0.5 text-[11px]' : 'px-2 py-0.5 text-xs'
      }`}
    >
      <span
        aria-hidden="true"
        className={`rounded-full shrink-0 ${compact ? 'w-1.5 h-1.5' : 'w-2 h-2'} ${
          darkSurface ? 'bg-current' : style.dot
        }`}
      />
      <span className="truncate">{name}</span>
      {classNameSuffix && (
        <span className="font-normal opacity-80">({classNameSuffix})</span>
      )}
      {showStatusLabel && (
        <span className="font-semibold opacity-85 text-[10px] whitespace-nowrap">
          · {displayLabel}
        </span>
      )}
    </span>
  );
};
