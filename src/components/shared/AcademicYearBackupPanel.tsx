import React, { useMemo, useState } from 'react';
import { Archive, Download, FileSpreadsheet } from 'lucide-react';
import { useAppStore } from '../../context/AppStore';
import {
  buildAcademicYearBackupPackage,
  getAvailableAcademicYears,
} from '../../domain/rules';
import type { FeedbackBanner } from './ToastBanner';

interface AcademicYearBackupPanelProps {
  onFeedback: (fb: FeedbackBanner) => void;
}

export const AcademicYearBackupPanel: React.FC<AcademicYearBackupPanelProps> = ({
  onFeedback,
}) => {
  const { db, currentUser, today, recordAcademicYearBackup } = useAppStore();

  const availableYears = useMemo(() => {
    const dates: string[] = [
      ...db.placements.flatMap((p) => [p.startDate, p.endDate]),
      ...db.attendanceRecords.map((a) => a.date),
      ...db.dailyJournals.map((j) => j.date),
      ...db.schedules.map((s) => s.date),
      ...db.activityLogs.map((l) => l.timestamp),
    ];
    return getAvailableAcademicYears(dates, today);
  }, [
    db.placements,
    db.attendanceRecords,
    db.dailyJournals,
    db.schedules,
    db.activityLogs,
    today,
  ]);

  const [selectedYear, setSelectedYear] = useState<string>(
    availableYears[0] ?? '2026/2027'
  );
  const [busy, setBusy] = useState(false);

  const backupPkg = useMemo(() => {
    return buildAcademicYearBackupPackage({
      data: db,
      academicYear: selectedYear,
      exportedBy: {
        id: currentUser?.id ?? 'usr-super',
        name: currentUser?.name ?? 'Super Admin',
        email: currentUser?.email ?? 'superadmin@smkhits.sch.id',
        role: currentUser?.role ?? 'super_admin',
      },
      exportedAt: new Date().toISOString().slice(0, 19),
    });
  }, [db, selectedYear, currentUser]);

  const backupHistory = useMemo(
    () =>
      db.activityLogs
        .filter((l) => l.action.startsWith('Backup Data Tahun Ajaran'))
        .slice(0, 5),
    [db.activityLogs]
  );

  const handleDownloadJson = async () => {
    setBusy(true);
    const slug =
      selectedYear === 'all' ? 'semua-tahun' : selectedYear.replace(/\//g, '-');
    const blob = new Blob([JSON.stringify(backupPkg.payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `backup-simapraktik-ta-${slug}-${today}.json`;
    a.click();
    URL.revokeObjectURL(url);

    const summaryText = `${backupPkg.controlSummary.totalStudents} siswa, ${backupPkg.controlSummary.totalAttendance} absensi, ${backupPkg.controlSummary.totalJournals} jurnal`;
    const res = await recordAcademicYearBackup({
      academicYear: backupPkg.academicYearLabel,
      format: 'JSON',
      summaryText,
    });
    setBusy(false);
    onFeedback({ ok: res.ok, message: res.message });
  };

  const handleDownloadCsv = async () => {
    setBusy(true);
    const slug =
      selectedYear === 'all' ? 'semua-tahun' : selectedYear.replace(/\//g, '-');
    const blob = new Blob([backupPkg.controlCsv], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kontrol-ta-${slug}-${today}.csv`;
    a.click();
    URL.revokeObjectURL(url);

    const summaryText = `Rekap kontrol ${backupPkg.controlSummary.totalStudents} siswa (${backupPkg.controlSummary.overallAttendanceRate}% kehadiran)`;
    const res = await recordAcademicYearBackup({
      academicYear: backupPkg.academicYearLabel,
      format: 'CSV',
      summaryText,
    });
    setBusy(false);
    onFeedback({ ok: res.ok, message: res.message });
  };

  return (
    <section
      aria-label="Backup Data per Tahun Ajaran"
      className="bg-white border border-slate-200 rounded-xl p-6 space-y-5"
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Archive className="w-4 h-4 text-blue-700" aria-hidden="true" />
            <h2 className="text-base font-semibold text-slate-900">
              Backup &amp; Kontrol Arsip per Tahun Ajaran
            </h2>
          </div>
          <p className="text-xs text-slate-600 mt-1">
            Unduh arsip database lengkap (JSON) atau laporan kontrol per siswa (CSV) berdasarkan periode Tahun Ajaran (Juli–Juni) untuk arsip sekolah dan audit.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <label htmlFor="backup-ta-select" className="text-xs font-semibold text-slate-700">
            Tahun Ajaran:
          </label>
          <select
            id="backup-ta-select"
            value={selectedYear}
            onChange={(e) => setSelectedYear(e.target.value)}
            className="px-3 py-2 text-xs font-semibold border border-slate-300 rounded-lg bg-white text-slate-900"
          >
            {availableYears.map((yr) => (
              <option key={yr} value={yr}>
                TA {yr} (Jul {yr.split('/')[0]} – Jun {yr.split('/')[1]})
              </option>
            ))}
            <option value="all">Semua Tahun Ajaran (Lengkap)</option>
          </select>
        </div>
      </div>

      {/* Period Summary Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
        <div className="bg-slate-50 rounded-lg p-3">
          <span className="text-slate-600 block">Siswa &amp; Penempatan</span>
          <span className="font-mono tabular-nums text-base font-bold text-slate-900 mt-0.5 block">
            {backupPkg.controlSummary.totalStudents} / {backupPkg.controlSummary.totalPlacements}
          </span>
        </div>
        <div className="bg-slate-50 rounded-lg p-3">
          <span className="text-slate-600 block">Absensi &amp; Kehadiran</span>
          <span className="font-mono tabular-nums text-base font-bold text-emerald-700 mt-0.5 block">
            {backupPkg.controlSummary.totalAttendance} ({backupPkg.controlSummary.overallAttendanceRate}%)
          </span>
        </div>
        <div className="bg-slate-50 rounded-lg p-3">
          <span className="text-slate-600 block">Jurnal &amp; Jadwal Shift</span>
          <span className="font-mono tabular-nums text-base font-bold text-blue-700 mt-0.5 block">
            {backupPkg.controlSummary.totalJournals} / {backupPkg.controlSummary.totalSchedules}
          </span>
        </div>
        <div className="bg-slate-50 rounded-lg p-3">
          <span className="text-slate-600 block">Warning &amp; Audit Ditandai</span>
          <span className="font-mono tabular-nums text-base font-bold text-amber-700 mt-0.5 block">
            {backupPkg.controlSummary.totalWarnings} / {backupPkg.controlSummary.flaggedAuditLogs}
          </span>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
        <div className="text-xs text-slate-600 font-mono tabular-nums">
          Periode aktif:{' '}
          {backupPkg.periodStart && backupPkg.periodEnd
            ? `${backupPkg.periodStart} s.d. ${backupPkg.periodEnd}`
            : 'Seluruh rentang tanggal tersimpan'}
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleDownloadCsv()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-800 border border-slate-300 bg-white hover:bg-slate-50 rounded-lg disabled:opacity-50"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
            Unduh Rekap Kontrol CSV (TA)
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleDownloadJson()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Backup Arsip JSON ({selectedYear === 'all' ? 'Semua' : `TA ${selectedYear}`})
          </button>
        </div>
      </div>

      {backupHistory.length > 0 && (
        <div className="pt-3 border-t border-slate-100 space-y-2">
          <span className="text-xs font-semibold text-slate-900 block">
            Riwayat Backup Kontrol Terbaru
          </span>
          <div className="divide-y divide-slate-100 text-xs">
            {backupHistory.map((log) => (
              <div
                key={log.id}
                className="py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-1"
              >
                <span className="font-medium text-slate-800">
                  {log.action} — <span className="text-slate-600">{log.afterData}</span>
                </span>
                <span className="font-mono tabular-nums text-slate-500 shrink-0">
                  {log.timestamp.replace('T', ' · ')}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
};
