import React, { useMemo, useState } from 'react';
import {
  Archive,
  Download,
  Eye,
  FileSpreadsheet,
  FolderArchive,
  RotateCcw,
  Sparkles,
  Upload,
} from 'lucide-react';
import { useAppStore } from '../../context/AppStore';
import {
  buildAcademicYearBackupPackage,
  formatExcelHtmlExport,
  getAvailableAcademicYears,
} from '../../domain/rules';
import { ConfirmDialog } from './ConfirmDialog';
import type { FeedbackBanner } from './ToastBanner';

interface AcademicYearBackupPanelProps {
  onFeedback: (fb: FeedbackBanner) => void;
}

export const AcademicYearBackupPanel: React.FC<AcademicYearBackupPanelProps> = ({
  onFeedback,
}) => {
  const {
    db,
    currentUser,
    today,
    isReadOnlyArchive,
    recordAcademicYearBackup,
    archiveSessionAndClean,
    restoreSessionBackup,
    setActiveArchiveView,
  } = useAppStore();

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
  const [archiveTitle, setArchiveTitle] = useState(
    `Sesi Praktik ${availableYears[0] ?? '2026/2027'}`
  );
  const [busy, setBusy] = useState(false);
  const [confirmState, setConfirmState] = useState<
    | { kind: 'archive_clean' }
    | { kind: 'restore_archive'; archiveId: string; title: string }
    | { kind: 'restore_json'; fileName: string; parsed: Record<string, unknown> }
    | null
  >(null);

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

  const handleDownloadExcel = async () => {
    setBusy(true);
    const slug =
      selectedYear === 'all' ? 'semua-tahun' : selectedYear.replace(/\//g, '-');
    const headers = [
      'NIS',
      'Nama Siswa',
      'Kelas',
      'Lokasi Praktik',
      'Status Penempatan',
      'Bagian / Divisi',
      'Hadir',
      'Terlambat',
      'Izin/Sakit',
      'Alpa',
      'Kehadiran (%)',
      'Jumlah Jurnal',
      'Rata-rata Nilai',
    ];
    const rows = db.students.map((s) => {
      const plc = db.placements.find((p) => p.studentId === s.id);
      const loc = plc ? db.practiceLocations.find((l) => l.id === plc.locationId) : null;
      const att = db.attendanceRecords.filter((a) => a.studentId === s.id);
      const present = att.filter((a) => a.attendanceStatus === 'Hadir').length;
      const late = att.filter((a) => a.attendanceStatus === 'Terlambat').length;
      const excused = att.filter(
        (a) => a.attendanceStatus === 'Izin' || a.attendanceStatus === 'Sakit'
      ).length;
      const absent = att.filter((a) => a.attendanceStatus === 'Alpa').length;
      const denom = Math.max(1, present + late + absent);
      const rate = Math.round(((present + late) / denom) * 1000) / 10;
      const jrns = db.dailyJournals.filter((j) => j.studentId === s.id).length;
      const attIds = new Set(att.map((a) => a.id));
      const vals = db.attendanceValidations.filter((v) => attIds.has(v.attendanceId));
      const avgScore =
        vals.length > 0
          ? (
              vals.reduce(
                (acc, v) =>
                  acc +
                  (v.scores.sikap +
                    v.scores.disiplin +
                    v.scores.keterampilan +
                    v.scores.inisiatif) /
                    4,
                0
              ) / vals.length
            ).toFixed(1)
          : '-';
      return [
        s.nis,
        s.name,
        s.className,
        loc?.name ?? '-',
        plc?.status ?? 'Belum Ditempatkan',
        plc?.assignedDivision ?? '-',
        present,
        late,
        excused,
        absent,
        `${rate}%`,
        jrns,
        avgScore,
      ];
    });
    const html = formatExcelHtmlExport({
      title: `REKAP KONTROL & ARSIP TAHUN AJARAN ${backupPkg.academicYearLabel}`,
      subtitle: 'SMK Negeri 1 Kubutambahan · Program HITS Perhotelan',
      metaLines: [
        `Total Siswa: ${backupPkg.controlSummary.totalStudents} · Penempatan: ${backupPkg.controlSummary.totalPlacements} · Kehadiran Keseluruhan: ${backupPkg.controlSummary.overallAttendanceRate}%`,
        `Tanggal Ekspor: ${today}`,
      ],
      headers,
      rows,
    });
    const blob = new Blob([html], { type: 'application/vnd.ms-excel;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rekap-kontrol-ta-${slug}-${today}.xls`;
    a.click();
    URL.revokeObjectURL(url);

    const summaryText = `Rekap kontrol Excel ${backupPkg.controlSummary.totalStudents} siswa (${backupPkg.controlSummary.overallAttendanceRate}% kehadiran)`;
    const res = await recordAcademicYearBackup({
      academicYear: backupPkg.academicYearLabel,
      format: 'CSV',
      summaryText,
    });
    setBusy(false);
    onFeedback({
      ok: res.ok,
      message: res.ok
        ? `Rekap Excel TA ${backupPkg.academicYearLabel} berhasil diunduh & dicatat ke log.`
        : res.message,
    });
  };

  const executeArchiveAndClean = async () => {
    setBusy(true);
    const res = await archiveSessionAndClean({
      title: archiveTitle.trim() || `Arsip Sesi TA ${selectedYear}`,
      academicYear: selectedYear === 'all' ? availableYears[0] ?? '2026/2027' : selectedYear,
    });
    setBusy(false);
    onFeedback({ ok: res.ok, message: res.message });
  };

  const handleArchiveAndClean = () => {
    if (isReadOnlyArchive) {
      onFeedback({
        ok: false,
        message: 'Keluar dari Mode Pantau Arsip (Read-Only) terlebih dahulu sebelum mengarsipkan sesi aktif.',
      });
      return;
    }
    setConfirmState({ kind: 'archive_clean' });
  };

  const handleRestoreFromArchive = (archiveId: string, title: string) => {
    if (isReadOnlyArchive) {
      onFeedback({
        ok: false,
        message: 'Tutup Mode Pantau Arsip terlebih dahulu untuk memulihkan & menimpa data aktif.',
      });
      return;
    }
    setConfirmState({ kind: 'restore_archive', archiveId, title });
  };

  const handleJsonUploadRestore = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (isReadOnlyArchive) {
      onFeedback({
        ok: false,
        message: 'Tutup Mode Pantau Arsip terlebih dahulu untuk menimpa data aktif.',
      });
      return;
    }
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Record<string, unknown>;
      setConfirmState({ kind: 'restore_json', fileName: file.name, parsed });
    } catch {
      onFeedback({ ok: false, message: 'File JSON backup tidak valid atau gagal dibaca.' });
    }
  };

  const archives = db.sessionArchives ?? [];

  return (
    <section
      aria-label="Backup & Arsip Sesi Tahun Ajaran"
      className="bg-white border border-slate-200 rounded-xl p-6 space-y-6"
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Archive className="w-4 h-4 text-blue-700" aria-hidden="true" />
            <h2 className="text-base font-semibold text-slate-900">
              Backup, Arsip Sesi Pelajaran &amp; Mode Pantau (Read-Only)
            </h2>
          </div>
          <p className="text-xs text-slate-600 mt-1">
            Unduh backup file (JSON/CSV), arsipkan sesi pelajaran ke database sekaligus bersihkan data operasional untuk memulai sesi baru, pulihkan (timpa) data dari backup, atau aktifkan arsip dalam mode pantau baca-saja.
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

      {/* Action 1: Export Files + Upload JSON Restore */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
        <div className="text-xs text-slate-600 font-mono tabular-nums">
          Periode filter unduh:{' '}
          {backupPkg.periodStart && backupPkg.periodEnd
            ? `${backupPkg.periodStart} s.d. ${backupPkg.periodEnd}`
            : 'Seluruh rentang tanggal tersimpan'}
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={busy || isReadOnlyArchive}
            onClick={() => void handleDownloadCsv()}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-blue-800 border border-blue-200 bg-blue-50 hover:bg-blue-100 rounded-lg disabled:opacity-50"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
            Unduh Rekap CSV
          </button>
          <button
            type="button"
            disabled={busy || isReadOnlyArchive}
            onClick={() => void handleDownloadExcel()}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg disabled:opacity-50"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
            Unduh Excel (.xls)
          </button>
          <button
            type="button"
            disabled={busy || isReadOnlyArchive}
            onClick={() => void handleDownloadJson()}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-[#112238] hover:bg-[#1B3352] rounded-lg disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Unduh Backup JSON
          </button>
          <label className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-amber-900 bg-amber-50 border border-amber-300 hover:bg-amber-100 rounded-lg cursor-pointer">
            <Upload className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Impor File JSON &amp; Timpa Aktif</span>
            <input
              type="file"
              accept=".json,application/json"
              disabled={busy || isReadOnlyArchive}
              onChange={handleJsonUploadRestore}
              className="sr-only"
            />
          </label>
        </div>
      </div>

      {/* Action 2: Archive Current Session into Cloud SQL & Clean for New Session */}
      <div className="rounded-xl border border-[#E7E0D3] bg-[#FAF8F4] p-4 space-y-3">
        <div className="flex items-start gap-2.5">
          <FolderArchive className="w-4 h-4 text-[#9A6B16] shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <h3 className="text-xs font-bold text-[#112238]">
              Arsipkan Sesi Pelajaran &amp; Mulai Sesi Baru (Bersihkan Data Operasional)
            </h3>
            <p className="text-xs text-slate-600 mt-0.5">
              Menyimpan seluruh snapshot sesi saat ini ke arsip permanen Cloud SQL, lalu membersihkan data absensi, jurnal, nilai, jadwal, penempatan, izin, dan warning agar sesi pelajaran berikutnya dimulai bersih (akun guru/siswa &amp; master lokasi tetap tersimpan).
            </p>
          </div>
        </div>
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={archiveTitle}
            onChange={(e) => setArchiveTitle(e.target.value)}
            placeholder="Nama label arsip, mis. Gelombang 1 TA 2026/2027"
            className="flex-1 px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
          />
          <button
            type="button"
            disabled={busy || isReadOnlyArchive}
            onClick={() => handleArchiveAndClean()}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-amber-600 hover:bg-amber-700 rounded-lg disabled:opacity-50 shrink-0"
          >
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            Arsipkan &amp; Bersihkan Data Sesi Baru
          </button>
        </div>
      </div>

      {/* Action 3: Saved Session Archives List (Pantau Read-Only or Restore & Overwrite) */}
      <div className="space-y-3 pt-2 border-t border-slate-100">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-bold text-slate-900">
            Daftar Arsip Sesi Tersimpan ({archives.length})
          </h3>
          {db.activeArchive && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void setActiveArchiveView(null)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              Keluar Mode Pantau (Kembali Live)
            </button>
          )}
        </div>

        {archives.length === 0 ? (
          <p className="text-xs text-slate-500">
            Belum ada arsip sesi di database. Klik "Arsipkan &amp; Bersihkan Data Sesi Baru" saat pergantian periode atau tahun ajaran.
          </p>
        ) : (
          <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
            {archives.map((arc) => {
              const isViewing = db.activeArchive?.id === arc.id;
              return (
                <div
                  key={arc.id}
                  className={`p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3 ${
                    isViewing ? 'bg-amber-50' : 'bg-white'
                  }`}
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold text-slate-900">
                        {arc.title}
                      </span>
                      <span className="text-[11px] font-mono text-slate-600">
                        TA {arc.academicYear} · {arc.createdAt.replace('T', ' ')}
                      </span>
                      {isViewing && (
                        <span className="text-[11px] font-semibold text-amber-800">
                          [Sedang Dipantau Read-Only]
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-600 font-mono mt-1">
                      {arc.summary.totalUsers} user · {arc.summary.totalLocations} lokasi · {arc.summary.totalPlacements} penempatan · {arc.summary.totalAttendance} absensi · {arc.summary.totalJournals} jurnal
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2 shrink-0">
                    {isViewing ? (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void setActiveArchiveView(null)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg"
                      >
                        <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                        Kembali ke Sesi Aktif
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={async () => {
                          setBusy(true);
                          const res = await setActiveArchiveView(arc.id);
                          setBusy(false);
                          onFeedback({ ok: res.ok, message: res.message });
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-[#112238] bg-[#FBF5E8] border border-[#C99A3B] hover:bg-[#F2E5C6] rounded-lg"
                      >
                        <Eye className="w-3.5 h-3.5 text-[#9A6B16]" aria-hidden="true" />
                        Pantau Saja (Read-Only)
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={busy || isReadOnlyArchive}
                      onClick={() => handleRestoreFromArchive(arc.id, arc.title)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-amber-900 border border-amber-300 bg-white hover:bg-amber-50 rounded-lg disabled:opacity-50"
                    >
                      <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                      Aktifkan &amp; Timpa Data Aktif
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {backupHistory.length > 0 && (
        <div className="pt-3 border-t border-slate-100 space-y-2">
          <span className="text-xs font-semibold text-slate-900 block">
            Riwayat Unduhan Backup Kontrol Terbaru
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
      <ConfirmDialog
        open={Boolean(confirmState)}
        onClose={() => setConfirmState(null)}
        title={
          confirmState?.kind === 'archive_clean'
            ? 'Arsipkan Sesi & Bersihkan Data Operasional'
            : 'Timpa Data Aktif dari Backup'
        }
        message={
          confirmState?.kind === 'archive_clean'
            ? `Sesi aktif akan disimpan ke arsip "${archiveTitle.trim() || selectedYear}", lalu data operasional (absensi, jurnal, nilai, jadwal, penempatan, izin, warning) akan dibersihkan untuk memulai sesi baru. Lanjutkan?`
            : confirmState?.kind === 'restore_archive'
            ? `Data sesi aktif saat ini akan ditimpa dengan snapshot arsip "${confirmState.title}". Pastikan data terbaru sudah di-backup jika diperlukan.`
            : confirmState?.kind === 'restore_json'
            ? `Data sesi aktif saat ini akan ditimpa dengan isi file JSON "${confirmState.fileName}". Pastikan file backup sudah benar.`
            : ''
        }
        confirmLabel={
          confirmState?.kind === 'archive_clean'
            ? 'Ya, Arsipkan & Bersihkan'
            : 'Ya, Timpa Data Aktif'
        }
        tone="warning"
        onConfirm={async () => {
          if (!confirmState) return;
          if (confirmState.kind === 'archive_clean') {
            await executeArchiveAndClean();
          } else if (confirmState.kind === 'restore_archive') {
            setBusy(true);
            const res = await restoreSessionBackup({ archiveId: confirmState.archiveId });
            setBusy(false);
            onFeedback({ ok: res.ok, message: res.message });
          } else if (confirmState.kind === 'restore_json') {
            setBusy(true);
            const res = await restoreSessionBackup({ snapshotData: confirmState.parsed });
            setBusy(false);
            onFeedback({ ok: res.ok, message: res.message });
          }
          setConfirmState(null);
        }}
      />
    </section>
  );
};
