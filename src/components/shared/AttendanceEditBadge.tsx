import React from 'react';
import { PenLine } from 'lucide-react';
import type { ActivityLog } from '../../domain/types';

export function formatEditorRoleLabel(role?: string | null): string {
  if (role === 'super_admin') return 'Super Admin';
  if (role === 'admin_industri') return 'Admin Industri';
  if (role === 'guru') return 'Guru Pembimbing';
  if (role === 'siswa') return 'Siswa';
  return 'Admin';
}

export function getAttendanceEditBadgeLabel(logs: ActivityLog[]): string {
  if (logs.length === 0) return '';
  const latest = logs[0];
  const roleLabel = formatEditorRoleLabel(latest.userRole);
  return logs.length > 1 ? `Diubah ${roleLabel} ×${logs.length}` : `Diubah ${roleLabel}`;
}

export function buildAttendanceEditTooltip(logs: ActivityLog[]): string {
  if (logs.length === 0) return '';
  return logs
    .map((log) => {
      const ts = log.timestamp ? log.timestamp.slice(0, 16).replace('T', ' ') : '-';
      const before = log.beforeData?.trim() || '-';
      const after = log.afterData?.trim() || '-';
      const reason = log.reason?.trim() ? ` | Alasan: ${log.reason.trim()}` : '';
      return `[${ts}] ${log.userName} (${formatEditorRoleLabel(log.userRole)}): ${before} → ${after}${reason}`;
    })
    .join('\n');
}

export const EDITED_ATTENDANCE_ROW_CLASS =
  'bg-violet-50/75 hover:bg-violet-100/70 border-l-4 border-l-violet-600';

export const AttendanceEditBadge: React.FC<{
  logs: ActivityLog[] | undefined | null;
  compact?: boolean;
}> = ({ logs, compact = false }) => {
  if (!logs || logs.length === 0) {
    if (compact) return null;
    return <span className="text-slate-400">Asli</span>;
  }

  const latest = logs[0];
  const roleLabel = formatEditorRoleLabel(latest.userRole);
  const badgeLabel = getAttendanceEditBadgeLabel(logs);
  const tooltip = buildAttendanceEditTooltip(logs);
  const ts = latest.timestamp ? latest.timestamp.slice(0, 16).replace('T', ' ') : '';

  if (compact) {
    return (
      <div className="mt-1 space-y-0.5 max-w-[240px]" title={tooltip}>
        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-bold rounded bg-violet-100 text-violet-900 border border-violet-300">
          <PenLine className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
          {badgeLabel}
        </span>
        <div className="text-[10px] text-violet-900/90 leading-snug break-words">
          <span className="font-semibold">{latest.userName}</span>
          {ts ? ` · ${ts}` : ''}
          {latest.reason ? ` — Alasan: ${latest.reason}` : ''}
        </div>
        {(latest.beforeData || latest.afterData) && (
          <div className="text-[10px] text-slate-600 leading-snug break-words">
            {latest.beforeData ? `Asli: ${latest.beforeData}` : 'Asli: -'} → Baru:{' '}
            {latest.afterData || '-'}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-1" title={tooltip}>
      <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold rounded bg-violet-100 text-violet-900 border border-violet-300">
        <PenLine className="w-3 h-3 shrink-0" aria-hidden="true" />
        {badgeLabel}
      </span>
      <div className="text-[11px] text-violet-950 leading-snug">
        <span className="font-semibold">{latest.userName}</span> ({roleLabel})
        {ts ? <span className="text-slate-500 font-mono ml-1 text-[10px]">{ts}</span> : null}
      </div>
      <div className="text-[11px] text-slate-700 leading-snug break-words">
        {latest.beforeData ? `Asli: ${latest.beforeData}` : 'Asli: -'} → Baru:{' '}
        {latest.afterData || '-'}
      </div>
      {latest.reason && (
        <div className="text-[10px] text-violet-900/80 italic">
          Alasan: {latest.reason}
        </div>
      )}
    </div>
  );
};
