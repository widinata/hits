import React from 'react';
import { CalendarCheck, CheckSquare } from 'lucide-react';
import type { JournalPeriodAttendanceRow } from '../../domain/rules';

const STATUS_BADGE_CLASS: Record<string, string> = {
  Hadir: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  Terlambat: 'bg-amber-50 text-amber-900 border-amber-300',
  'Tugas Luar': 'bg-blue-50 text-blue-900 border-blue-200',
  Izin: 'bg-sky-50 text-sky-900 border-sky-200',
  Sakit: 'bg-indigo-50 text-indigo-900 border-indigo-200',
  Alpa: 'bg-rose-100 text-rose-900 border-rose-300',
  Libur: 'bg-slate-100 text-slate-600 border-slate-200',
  'Belum Absen': 'bg-amber-100 text-amber-950 border-amber-300',
  Terjadwal: 'bg-slate-50 text-slate-600 border-slate-200',
};

export const JournalFiveDayAttendanceTable: React.FC<{
  role: 'admin_industri' | 'guru';
  rows: JournalPeriodAttendanceRow[];
  selectedIds: string[];
  onToggleId: (id: string) => void;
  onToggleAll: (ids: string[], checked: boolean) => void;
  defaultScore?: number;
  onDefaultScoreChange?: (score: number) => void;
  disabled?: boolean;
}> = ({
  role,
  rows,
  selectedIds,
  onToggleId,
  onToggleAll,
  defaultScore = 4,
  onDefaultScoreChange,
  disabled = false,
}) => {
  const eligibleIds = rows
    .filter((r) => (role === 'admin_industri' ? r.canAdminValidate : r.canTeacherValidate))
    .map((r) => (role === 'admin_industri' ? r.attendance?.id : r.validation?.id))
    .filter((id): id is string => Boolean(id));

  const selectedSet = new Set(selectedIds);
  const allEligibleSelected =
    eligibleIds.length > 0 && eligibleIds.every((id) => selectedSet.has(id));
  const selectedEligibleCount = eligibleIds.filter((id) => selectedSet.has(id)).length;

  const summary = rows.reduce(
    (acc, r) => {
      if (r.effectiveStatus === 'Hadir' || r.effectiveStatus === 'Terlambat') acc.hadir += 1;
      else if (r.effectiveStatus === 'Tugas Luar') acc.tugasLuar += 1;
      else if (r.effectiveStatus === 'Izin' || r.effectiveStatus === 'Sakit') acc.izinSakit += 1;
      else if (r.effectiveStatus === 'Alpa') acc.alpa += 1;
      else if (r.effectiveStatus === 'Libur') acc.libur += 1;
      return acc;
    },
    { hadir: 0, tugasLuar: 0, izinSakit: 0, alpa: 0, libur: 0 }
  );

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2.5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
          <CalendarCheck className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
          <span>
            Kondisi Absen 5 Hari Periode Jurnal (Validasi Sekaligus)
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-medium">
          <span className="px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-800">
            Hadir: {summary.hadir}
          </span>
          {summary.tugasLuar > 0 && (
            <span className="px-2 py-0.5 rounded bg-blue-50 border border-blue-200 text-blue-800">
              Tugas Luar: {summary.tugasLuar}
            </span>
          )}
          {summary.izinSakit > 0 && (
            <span className="px-2 py-0.5 rounded bg-sky-50 border border-sky-200 text-sky-800">
              Izin/Sakit: {summary.izinSakit}
            </span>
          )}
          {summary.alpa > 0 && (
            <span className="px-2 py-0.5 rounded bg-rose-100 border border-rose-300 text-rose-900 font-semibold">
              Alpa: {summary.alpa}
            </span>
          )}
          {summary.libur > 0 && (
            <span className="px-2 py-0.5 rounded bg-slate-100 border border-slate-200 text-slate-600">
              Libur: {summary.libur}
            </span>
          )}
        </div>
      </div>

      {role === 'admin_industri' && eligibleIds.length > 0 && onDefaultScoreChange && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white border border-slate-200 px-3 py-2 text-[11px]">
          <span className="text-slate-700">
            <strong className="text-slate-900">{selectedEligibleCount}</strong> dari{' '}
            {eligibleIds.length} absen siap divalidasi sekalian saat menyimpan jurnal ini.
          </span>
          <label className="inline-flex items-center gap-1.5 font-semibold text-slate-800">
            Skor kompetensi default:
            <select
              value={defaultScore}
              disabled={disabled}
              onChange={(e) => onDefaultScoreChange(Number(e.target.value))}
              className="px-2 py-1 text-[11px] font-mono border border-slate-300 rounded bg-white"
            >
              {[5, 4, 3, 2, 1].map((n) => (
                <option key={n} value={n}>
                  {n} / 5
                </option>
              ))}
            </select>
          </label>
        </div>
      )}

      {role === 'guru' && eligibleIds.length > 0 && (
        <div className="rounded-lg bg-white border border-slate-200 px-3 py-1.5 text-[11px] text-slate-700">
          <CheckSquare className="w-3.5 h-3.5 inline mr-1 text-emerald-700" aria-hidden="true" />
          <strong className="text-slate-900">{selectedEligibleCount}</strong> dari{' '}
          {eligibleIds.length} absen yang sudah divalidasi Admin akan ikut disahkan oleh Guru saat
          klik <strong>Simpan ★ &amp; Selesai</strong>.
        </div>
      )}

      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <table className="w-full text-left text-[11px] border-collapse min-w-[520px]">
          <thead>
            <tr className="bg-slate-100/80 text-slate-600 border-b border-slate-200">
              <th className="py-2 px-2.5 w-9 text-center">
                {eligibleIds.length > 0 && (
                  <input
                    type="checkbox"
                    aria-label="Pilih semua absen siap divalidasi"
                    checked={allEligibleSelected}
                    disabled={disabled}
                    onChange={(e) => onToggleAll(eligibleIds, e.target.checked)}
                    className="rounded border-slate-300"
                  />
                )}
              </th>
              <th className="py-2 px-2.5 font-semibold">Tanggal</th>
              <th className="py-2 px-2.5 font-semibold">Shift &amp; Status</th>
              <th className="py-2 px-2.5 font-semibold">Masuk / Pulang</th>
              <th className="py-2 px-2.5 font-semibold">Status Validasi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((r) => {
              const targetId =
                role === 'admin_industri' ? r.attendance?.id ?? null : r.validation?.id ?? null;
              const eligible =
                role === 'admin_industri' ? r.canAdminValidate : r.canTeacherValidate;
              const checked = Boolean(targetId && selectedSet.has(targetId));
              const badgeClass =
                STATUS_BADGE_CLASS[r.effectiveStatus] ??
                'bg-slate-100 text-slate-700 border-slate-200';
              return (
                <tr
                  key={r.date}
                  className={
                    r.effectiveStatus === 'Alpa'
                      ? 'bg-rose-50/50'
                      : r.isHoliday
                      ? 'bg-slate-50/60 text-slate-500'
                      : 'hover:bg-slate-50'
                  }
                >
                  <td className="py-2 px-2.5 text-center">
                    {eligible && targetId ? (
                      <input
                        type="checkbox"
                        aria-label={`Validasi absen tanggal ${r.date}`}
                        checked={checked}
                        disabled={disabled}
                        onChange={() => onToggleId(targetId)}
                        className="rounded border-slate-300"
                      />
                    ) : (
                      <span className="text-slate-300">—</span>
                    )}
                  </td>
                  <td className="py-2 px-2.5 font-mono font-semibold text-slate-800 whitespace-nowrap">
                    {r.date}
                  </td>
                  <td className="py-2 px-2.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className={`px-1.5 py-0.5 rounded border font-semibold ${badgeClass}`}>
                        {r.effectiveStatus}
                      </span>
                      {r.shiftName && !r.isHoliday && (
                        <span className="text-slate-500 truncate max-w-[140px]">{r.shiftName}</span>
                      )}
                    </div>
                  </td>
                  <td className="py-2 px-2.5 font-mono text-slate-700 whitespace-nowrap">
                    {r.attendance ? (
                      <span>
                        {r.attendance.checkInTime ?? '--:--'} / {r.attendance.checkOutTime ?? '--:--'}
                        {r.attendance.attendanceType === 'tugas_luar' && (
                          <span className="ml-1 font-sans text-[10px] font-semibold text-blue-700">
                            (Luar)
                          </span>
                        )}
                      </span>
                    ) : (
                      <span className="text-slate-400">—</span>
                    )}
                  </td>
                  <td className="py-2 px-2.5">
                    <span
                      className={`font-medium ${
                        r.validationLabel === 'Tervalidasi Ganda'
                          ? 'text-emerald-700'
                          : r.validationLabel.startsWith('Ditolak')
                          ? 'text-rose-700'
                          : r.validationLabel === 'Menunggu Admin'
                          ? 'text-amber-800'
                          : r.validationLabel.includes('Siap Guru')
                          ? 'text-blue-800'
                          : 'text-slate-500'
                      }`}
                    >
                      {r.validationLabel}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
