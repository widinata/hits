import React, { useMemo, useState } from 'react';
import {
  Award,
  BookOpen,
  Briefcase,
  CheckCircle2,
  Download,
  ExternalLink,
  FileDown,
  FileSpreadsheet,
  Printer,
  Star,
} from 'lucide-react';
import {
  addDaysIso,
  calculateAttendanceSummary,
  computeCompetencyAverages,
  computeJournalStarSummary,
  formatCsvExport,
  sanitizeExternalHttpUrl,
} from '../../domain/rules';
import {
  downloadExcelWorkbook,
  downloadStudentCvPdf,
  downloadStudentHistoryPdf,
} from '../../lib/excelAndPdf';
import type {
  AttendanceRecord,
  AttendanceValidation,
  DailyJournal,
  JournalReview,
  PracticeAdmin,
  PracticeLocation,
  Student,
  StudentPlacement,
  SystemSettings,
  Teacher,
  User,
} from '../../domain/types';
import { BalineseBrandLockup } from './BalineseBrandLockup';
import { StarRatingDisplay } from './StarRatingControl';
import { StatusLabel } from './StatusLabel';
import {
  compareTableValues,
  SortableTh,
  TableToolbar,
  type SortDirection,
} from './TableControls';
import { UserAvatar } from './UserAvatar';

export interface StudentPortfolioRecapPanelProps {
  students: Student[];
  users: User[];
  teachers: Teacher[];
  locations: PracticeLocation[];
  practiceAdmins: PracticeAdmin[];
  placements: StudentPlacement[];
  attendanceRecords: AttendanceRecord[];
  attendanceValidations: AttendanceValidation[];
  dailyJournals: DailyJournal[];
  journalReviews: JournalReview[];
  settings: SystemSettings;
  today: string;
  defaultStudentId?: string;
  hideStudentSelector?: boolean;
  onFeedback?: (fb: { ok: boolean; message: string }) => void;
}

export const StudentPortfolioRecapPanel: React.FC<StudentPortfolioRecapPanelProps> = ({
  students,
  users,
  teachers,
  locations,
  practiceAdmins,
  placements,
  attendanceRecords,
  attendanceValidations,
  dailyJournals,
  journalReviews,
  settings,
  today,
  defaultStudentId,
  hideStudentSelector = false,
  onFeedback,
}) => {
  const [selectedStudentId, setSelectedStudentId] = useState<string>(
    defaultStudentId ?? students[0]?.id ?? ''
  );
  const [periodMode, setPeriodMode] = useState<'all' | 'monthly' | 'custom'>('all');
  const [yearMonth, setYearMonth] = useState<string>(today.slice(0, 7));
  const [customStart, setCustomStart] = useState<string>(`${today.slice(0, 7)}-01`);
  const [customEnd, setCustomEnd] = useState<string>(today);
  const [plcSearch, setPlcSearch] = useState('');
  const [plcSortKey, setPlcSortKey] = useState('startDate');
  const [plcSortDir, setPlcSortDir] = useState<SortDirection>('desc');
  const [jrnSearch, setJrnSearch] = useState('');
  const [jrnSortKey, setJrnSortKey] = useState('date');
  const [jrnSortDir, setJrnSortDir] = useState<SortDirection>('desc');

  const activeStudent = useMemo(
    () => students.find((s) => s.id === selectedStudentId) ?? students[0] ?? null,
    [students, selectedStudentId]
  );

  const studentUser = useMemo(
    () => (activeStudent ? users.find((u) => u.id === activeStudent.userId) ?? null : null),
    [activeStudent, users]
  );

  const supervisorTeacher = useMemo(
    () =>
      activeStudent
        ? teachers.find((t) => t.id === activeStudent.teacherId) ?? null
        : null,
    [activeStudent, teachers]
  );

  const studentPlacements = useMemo(() => {
    if (!activeStudent) return [];
    return placements
      .filter((p) => p.studentId === activeStudent.id)
      .sort((a, b) => b.startDate.localeCompare(a.startDate));
  }, [activeStudent, placements]);

  const activePlacement = useMemo(
    () =>
      studentPlacements.find((p) => p.status === 'Aktif') ??
      studentPlacements.find((p) => p.status === 'Menunggu Validasi Admin') ??
      studentPlacements[0] ??
      null,
    [studentPlacements]
  );

  const activeMentor = useMemo(
    () =>
      activePlacement
        ? practiceAdmins.find((a) => a.id === activePlacement.practiceAdminId) ?? null
        : null,
    [activePlacement, practiceAdmins]
  );

  const dateMatchesPeriod = (dateStr: string): boolean => {
    if (periodMode === 'all') return true;
    if (periodMode === 'monthly') return dateStr.startsWith(yearMonth);
    const start = customStart <= customEnd ? customStart : customEnd;
    const end = customStart <= customEnd ? customEnd : customStart;
    return dateStr >= start && dateStr <= end;
  };

  const scopedAttendance = useMemo(() => {
    if (!activeStudent) return [];
    return attendanceRecords
      .filter((a) => a.studentId === activeStudent.id && dateMatchesPeriod(a.date))
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [activeStudent, attendanceRecords, periodMode, yearMonth, customStart, customEnd]);

  const scopedAttendanceIds = useMemo(
    () => new Set(scopedAttendance.map((a) => a.id)),
    [scopedAttendance]
  );

  const scopedValidations = useMemo(
    () => attendanceValidations.filter((v) => scopedAttendanceIds.has(v.attendanceId)),
    [attendanceValidations, scopedAttendanceIds]
  );

  const scopedJournals = useMemo(() => {
    if (!activeStudent) return [];
    return dailyJournals
      .filter((j) => j.studentId === activeStudent.id && dateMatchesPeriod(j.date))
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [activeStudent, dailyJournals, periodMode, yearMonth, customStart, customEnd]);

  const attendanceSummary = useMemo(
    () =>
      calculateAttendanceSummary(scopedAttendance, {
        countLateAsPresent: settings.countLateAsPresent,
        excludeExcusedFromDenominator: settings.excludeExcusedFromDenominator,
      }),
    [scopedAttendance, settings.countLateAsPresent, settings.excludeExcusedFromDenominator]
  );

  const competencyAverages = useMemo(
    () => computeCompetencyAverages(scopedValidations),
    [scopedValidations]
  );

  const starMetrics = useMemo(() => {
    const journalIds = new Set(scopedJournals.map((j) => j.id));
    const revs = journalReviews.filter(
      (r) => journalIds.has(r.journalId) && typeof r.starRating === 'number' && r.starRating > 0
    );
    const totalStars = revs.reduce((acc, r) => acc + (r.starRating ?? 0), 0);
    const avgStar =
      revs.length > 0 ? Math.round((totalStars / revs.length) * 10) / 10 : null;
    return {
      totalStars,
      reviewCount: revs.length,
      avgStar,
      completedCount: scopedJournals.filter((j) => j.status === 'Completed').length,
    };
  }, [scopedJournals, journalReviews]);

  const periodLabel =
    periodMode === 'all'
      ? 'Seluruh Masa Praktik'
      : periodMode === 'monthly'
      ? `Bulan ${yearMonth}`
      : `Periode ${customStart} s.d. ${customEnd}`;

  const handlePrint = () => {
    window.print();
  };

  const handleExportPortfolioCsv = () => {
    if (!activeStudent) return;
    const headers = [
      'NIS',
      'Nama Siswa',
      'Kelas',
      'Tanggal',
      'Tempat Praktik',
      'Shift',
      'Kompetensi',
      'Kegiatan',
      'Hasil',
      'Bintang Admin',
      'Bintang Guru',
      'Link Bukti',
      'Status Jurnal',
    ];
    const rows = scopedJournals.map((j) => {
      const loc = locations.find((l) => l.id === j.locationId);
      const stars = computeJournalStarSummary(
        journalReviews.filter((r) => r.journalId === j.id)
      );
      const pStart = j.periodStartDate || j.date;
      const pEnd = j.periodEndDate || addDaysIso(pStart, 4);
      return [
        activeStudent.nis,
        activeStudent.name,
        activeStudent.className,
        j.date,
        loc?.name ?? j.locationId,
        `${j.shiftName} (Periode ${pStart} s.d. ${pEnd})`,
        j.competency,
        j.activities,
        j.outcomes,
        stars.adminStar !== null ? `${stars.adminStar}/5` : '-',
        stars.teacherStar !== null ? `${stars.teacherStar}/5` : '-',
        j.evidenceUrl ?? '-',
        j.status,
      ];
    });
    if (rows.length === 0) {
      rows.push([
        activeStudent.nis,
        activeStudent.name,
        activeStudent.className,
        '-',
        locations.find((l) => l.id === activePlacement?.locationId)?.name ?? '-',
        '-',
        'Ringkasan Kehadiran & Nilai',
        `Hadir ${attendanceSummary.hadir}, Terlambat ${attendanceSummary.terlambat}, Izin ${attendanceSummary.izin}, Sakit ${attendanceSummary.sakit}, Alpa ${attendanceSummary.alpa}`,
        `Kehadiran ${attendanceSummary.attendancePercentage}% · Rata-rata Kompetensi ${competencyAverages.overall}/5`,
        '-',
        '-',
        '-',
        '-',
      ]);
    }
    const csv = formatCsvExport(headers, rows);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `portofolio-${activeStudent.nis}-${activeStudent.name.toLowerCase().replace(/\s+/g, '-')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onFeedback?.({
      ok: true,
      message: `Portofolio ${activeStudent.name} (${periodLabel}) berhasil diekspor ke CSV.`,
    });
  };

  const handleExportPortfolioExcel = () => {
    if (!activeStudent) return;
    const headers = [
      'NIS',
      'Nama Siswa',
      'Kelas',
      'Tanggal',
      'Tempat Praktik',
      'Shift',
      'Kompetensi',
      'Kegiatan',
      'Hasil',
      'Bintang Admin',
      'Bintang Guru',
      'Link Bukti',
      'Status Jurnal',
    ];
    const rows = scopedJournals.map((j) => {
      const loc = locations.find((l) => l.id === j.locationId);
      const stars = computeJournalStarSummary(
        journalReviews.filter((r) => r.journalId === j.id)
      );
      const pStart = j.periodStartDate || j.date;
      const pEnd = j.periodEndDate || addDaysIso(pStart, 4);
      return [
        activeStudent.nis,
        activeStudent.name,
        activeStudent.className,
        j.date,
        loc?.name ?? j.locationId,
        `${j.shiftName} (Periode ${pStart} s.d. ${pEnd})`,
        j.competency,
        j.activities,
        j.outcomes,
        stars.adminStar !== null ? `${stars.adminStar}/5` : '-',
        stars.teacherStar !== null ? `${stars.teacherStar}/5` : '-',
        j.evidenceUrl ?? '-',
        j.status,
      ];
    });
    if (rows.length === 0) {
      rows.push([
        activeStudent.nis,
        activeStudent.name,
        activeStudent.className,
        '-',
        locations.find((l) => l.id === activePlacement?.locationId)?.name ?? '-',
        '-',
        'Ringkasan Kehadiran & Nilai',
        `Hadir ${attendanceSummary.hadir}, Terlambat ${attendanceSummary.terlambat}, Izin ${attendanceSummary.izin}, Sakit ${attendanceSummary.sakit}, Alpa ${attendanceSummary.alpa}`,
        `Kehadiran ${attendanceSummary.attendancePercentage}% · Rata-rata Kompetensi ${competencyAverages.overall}/5`,
        '-',
        '-',
        '-',
        '-',
      ]);
    }
    downloadExcelWorkbook(
      `portofolio-${activeStudent.nis}-${activeStudent.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.xlsx`,
      [
        {
          name: 'Portofolio Jurnal',
          headers,
          rows,
        },
        {
          name: 'Absensi',
          headers: ['Tanggal', 'Shift', 'Peran Tugas', 'Masuk', 'Pulang', 'Status', 'Validasi'],
          rows: scopedAttendance.map((a) => [
            a.date,
            a.shiftName,
            a.taskRole,
            a.checkInTime ?? '',
            a.checkOutTime ?? '',
            a.attendanceStatus,
            a.validationStatus,
          ]),
        },
        {
          name: 'Nilai Kompetensi',
          headers: ['Tanggal Validasi', 'Sikap', 'Disiplin', 'Keterampilan', 'Inisiatif', 'Rata-rata', 'Catatan'],
          rows: scopedValidations.map((v) => [
            v.validatedAt.slice(0, 10),
            v.scores.sikap,
            v.scores.disiplin,
            v.scores.keterampilan,
            v.scores.inisiatif,
            Number(((v.scores.sikap + v.scores.disiplin + v.scores.keterampilan + v.scores.inisiatif) / 4).toFixed(2)),
            v.notes,
          ]),
        },
      ]
    );
    onFeedback?.({
      ok: true,
      message: `Portofolio Excel (.xlsx) ${activeStudent.name} (jurnal, absensi & nilai) berhasil diunduh.`,
    });
  };

  const handleDownloadPdf = () => {
    if (!activeStudent) return;
    const jIds = new Set(scopedJournals.map((j) => j.id));
    const locObj = activePlacement
      ? locations.find((l) => l.id === activePlacement.locationId) ?? null
      : null;
    const filename = downloadStudentHistoryPdf({
      student: activeStudent,
      placement: activePlacement,
      location: locObj,
      teacher: supervisorTeacher,
      adminName: activeMentor?.name ?? null,
      attendanceRecords: scopedAttendance,
      journals: scopedJournals,
      validations: scopedValidations,
      reviews: journalReviews.filter((r) => jIds.has(r.journalId)),
      periodLabel,
    });
    onFeedback?.({
      ok: true,
      message: `Laporan PDF riwayat siswa (${filename}) berhasil diunduh.`,
    });
  };

  if (!activeStudent) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-6 text-sm text-slate-600">
        Belum ada data siswa yang dapat ditampilkan pada portofolio.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Toolbar (hidden in print) */}
      <section className="bg-white border border-[#E7E0D3] rounded-xl p-5 space-y-4 print:hidden">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[#112238]">
              Portofolio Praktik Per Siswa (Siap Cetak)
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Menampilkan ringkasan identitas, riwayat penempatan, persentase absensi, nilai kompetensi, bintang monitoring, jurnal kegiatan, dan kolom pengesahan cetak.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleExportPortfolioCsv}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-blue-800 border border-blue-200 bg-blue-50 hover:bg-blue-100 rounded-lg min-h-[40px]"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              Unduh CSV
            </button>
            <button
              type="button"
              onClick={handleExportPortfolioExcel}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg min-h-[40px] cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
              Unduh Excel (.xlsx)
            </button>
            <button
              type="button"
              onClick={handleDownloadPdf}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-rose-700 hover:bg-rose-800 rounded-lg min-h-[40px] cursor-pointer"
            >
              <FileDown className="w-3.5 h-3.5" aria-hidden="true" />
              Unduh PDF Riwayat
            </button>
            <button
              type="button"
              onClick={() => {
                if (!activeStudent) return;
                const filename = downloadStudentCvPdf({
                  student: activeStudent,
                  user: studentUser,
                  placements: studentPlacements,
                  locations,
                  teachers,
                  attendancePercentage:
                    scopedAttendance.length > 0 ? attendanceSummary.attendancePercentage : null,
                  competencyAverages,
                  totalStars: starMetrics.totalStars,
                  completedJournalsCount: starMetrics.completedCount,
                  printedDate: today,
                });
                onFeedback?.({
                  ok: true,
                  message: `Curriculum Vitae PDF berhasil diunduh (${filename}).`,
                });
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#112238] bg-[#F2D58B] hover:bg-[#E7C670] rounded-lg min-h-[40px] cursor-pointer"
            >
              <FileDown className="w-3.5 h-3.5" aria-hidden="true" />
              Unduh CV (PDF)
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#112238] hover:bg-[#1B3352] rounded-lg min-h-[40px] cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5 text-[#E6C77A]" aria-hidden="true" />
              Cetak
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
          {!hideStudentSelector && (
            <div className="sm:col-span-2 lg:col-span-1">
              <label
                htmlFor="portfolio-student-select"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Pilih Siswa
              </label>
              <select
                id="portfolio-student-select"
                value={activeStudent.id}
                onChange={(e) => setSelectedStudentId(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
              >
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.nis} · {s.className})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label
              htmlFor="portfolio-period-mode"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Rentang Data
            </label>
            <select
              id="portfolio-period-mode"
              value={periodMode}
              onChange={(e) => setPeriodMode(e.target.value as 'all' | 'monthly' | 'custom')}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
            >
              <option value="all">Seluruh Masa Praktik</option>
              <option value="monthly">Bulanan</option>
              <option value="custom">Rentang Tanggal Khusus</option>
            </select>
          </div>

          {periodMode === 'monthly' && (
            <div>
              <label
                htmlFor="portfolio-month"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Pilih Bulan
              </label>
              <input
                id="portfolio-month"
                type="month"
                value={yearMonth}
                onChange={(e) => setYearMonth(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
              />
            </div>
          )}

          {periodMode === 'custom' && (
            <>
              <div>
                <label
                  htmlFor="portfolio-start"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Dari Tanggal
                </label>
                <input
                  id="portfolio-start"
                  type="date"
                  value={customStart}
                  onChange={(e) => setCustomStart(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label
                  htmlFor="portfolio-end"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Sampai Tanggal
                </label>
                <input
                  id="portfolio-end"
                  type="date"
                  value={customEnd}
                  onChange={(e) => setCustomEnd(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
                />
              </div>
            </>
          )}
        </div>
      </section>

      {/* Printable Portfolio Sheet */}
      <article className="bg-white border border-[#E7E0D3] rounded-xl overflow-hidden print:border-0 print:rounded-none">
        {/* Letterhead */}
        <header className="p-6 border-b border-[#E7E0D3] bg-[#FAF8F4] print:bg-white space-y-4">
          <BalineseBrandLockup variant="print" />
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 pt-2 border-t border-[#E7E0D3]">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#9A6E1C]">
                Laporan Portofolio Praktik Kerja Industri (PKL)
              </p>
              <h3 className="text-lg font-bold text-[#112238] mt-0.5">
                {activeStudent.name} — NIS {activeStudent.nis}
              </h3>
            </div>
            <div className="text-xs text-slate-600 font-mono tabular-nums">
              Cakupan: <span className="font-semibold text-[#112238]">{periodLabel}</span> · Dicetak:{' '}
              {today}
            </div>
          </div>
        </header>

        <div className="p-6 space-y-6">
          {/* 1. Student Identity Card */}
          <section className="flex flex-col sm:flex-row sm:items-center gap-4 p-4 rounded-xl border border-[#E7E0D3] bg-[#FBF9F5] print:bg-white">
            <UserAvatar
              name={activeStudent.name}
              avatarUrl={studentUser?.avatarUrl}
              size="xl"
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-2 flex-1 text-xs">
              <div>
                <p className="text-slate-500">Nama Lengkap</p>
                <p className="font-bold text-slate-900 text-sm">{activeStudent.name}</p>
              </div>
              <div>
                <p className="text-slate-500">NIS &amp; Kelas</p>
                <p className="font-semibold text-slate-900 font-mono tabular-nums">
                  {activeStudent.nis} · {activeStudent.className}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Kompetensi Keahlian</p>
                <p className="font-semibold text-slate-900">{activeStudent.major}</p>
              </div>
              <div>
                <p className="text-slate-500">Guru Pembimbing</p>
                <p className="font-semibold text-slate-900">
                  {supervisorTeacher ? `${supervisorTeacher.name}` : 'Belum dipetakan'}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Kontak Siswa</p>
                <p className="text-slate-800">
                  {studentUser?.email ?? '-'} {studentUser?.phone ? `· ${studentUser.phone}` : ''}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Penempatan Terakhir</p>
                <p className="font-semibold text-slate-900">
                  {activePlacement
                    ? locations.find((l) => l.id === activePlacement.locationId)?.name ?? '-'
                    : 'Belum ditempatkan'}
                </p>
              </div>
              {(activeStudent.birthPlace || activeStudent.birthDate) && (
                <div>
                  <p className="text-slate-500">Tempat, Tgl Lahir</p>
                  <p className="font-semibold text-slate-900">
                    {[activeStudent.birthPlace, activeStudent.birthDate].filter(Boolean).join(', ')}
                  </p>
                </div>
              )}
              {(activeStudent.gender || activeStudent.religion) && (
                <div>
                  <p className="text-slate-500">JK &amp; Agama</p>
                  <p className="font-semibold text-slate-900">
                    {[activeStudent.gender, activeStudent.religion].filter(Boolean).join(' · ')}
                  </p>
                </div>
              )}
              {(activeStudent.parentName || activeStudent.parentPhone) && (
                <div>
                  <p className="text-slate-500">Orang Tua / Wali</p>
                  <p className="font-semibold text-slate-900">
                    {[activeStudent.parentName, activeStudent.parentPhone].filter(Boolean).join(' · ')}
                  </p>
                </div>
              )}
              {activeStudent.address && (
                <div className="sm:col-span-2 lg:col-span-3">
                  <p className="text-slate-500">Alamat Domisili</p>
                  <p className="text-slate-800">{activeStudent.address}</p>
                </div>
              )}
              {(activeStudent.languages || activeStudent.skills) && (
                <div className="sm:col-span-2 lg:col-span-3 flex flex-wrap gap-x-6 gap-y-1">
                  {activeStudent.languages && (
                    <p className="text-slate-800">
                      <span className="text-slate-500">Bahasa:</span> {activeStudent.languages}
                    </p>
                  )}
                  {activeStudent.skills && (
                    <p className="text-slate-800">
                      <span className="text-slate-500">Keahlian:</span> {activeStudent.skills}
                    </p>
                  )}
                </div>
              )}
            </div>
          </section>

          {/* 2. KPI Summary Cards */}
          <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="border border-slate-200 rounded-xl p-4">
              <div className="flex items-center justify-between text-xs text-slate-600">
                <span>Kehadiran Praktik</span>
                <CheckCircle2 className="w-4 h-4 text-emerald-700" aria-hidden="true" />
              </div>
              <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
                {attendanceSummary.attendancePercentage}%
              </p>
              <p className="text-[11px] text-slate-600 mt-1 tabular-nums">
                Hadir {attendanceSummary.hadir} · Telat {attendanceSummary.terlambat} · I/S{' '}
                {attendanceSummary.izin + attendanceSummary.sakit} · Alpa {attendanceSummary.alpa}
              </p>
            </div>

            <div className="border border-slate-200 rounded-xl p-4">
              <div className="flex items-center justify-between text-xs text-slate-600">
                <span>Nilai Kompetensi</span>
                <Award className="w-4 h-4 text-[#9A6E1C]" aria-hidden="true" />
              </div>
              <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
                {competencyAverages.count > 0 ? `${competencyAverages.overall}/5` : '-'}
              </p>
              <p className="text-[11px] text-slate-600 mt-1 tabular-nums">
                Dari {competencyAverages.count} validasi penilaian industri/guru
              </p>
            </div>

            <div className="border border-slate-200 rounded-xl p-4">
              <div className="flex items-center justify-between text-xs text-slate-600">
                <span>Akumulasi Bintang</span>
                <Star className="w-4 h-4 fill-amber-400 text-amber-500" aria-hidden="true" />
              </div>
              <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
                {starMetrics.totalStars}★
              </p>
              <p className="text-[11px] text-slate-600 mt-1 tabular-nums">
                {starMetrics.avgStar !== null
                  ? `Rata-rata ${starMetrics.avgStar}/5 (${starMetrics.reviewCount} ulasan)`
                  : 'Belum ada ulasan bintang'}
              </p>
            </div>

            <div className="border border-slate-200 rounded-xl p-4">
              <div className="flex items-center justify-between text-xs text-slate-600">
                <span>Jurnal Terdokumentasi</span>
                <BookOpen className="w-4 h-4 text-blue-700" aria-hidden="true" />
              </div>
              <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
                {scopedJournals.length}
              </p>
              <p className="text-[11px] text-slate-600 mt-1 tabular-nums">
                {starMetrics.completedCount} jurnal berstatus Completed
              </p>
            </div>
          </section>

          {/* 3. Competency 4 Dimensions */}
          <section className="border border-slate-200 rounded-xl p-4 space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wide text-[#112238]">
              Rekap Nilai Kompetensi Praktik (Skala 1,0 – 5,0)
            </h4>
            {competencyAverages.count === 0 ? (
              <p className="text-xs text-slate-500">
                Belum ada penilaian kompetensi yang tercatat pada periode ini.
              </p>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  { label: 'Sikap & Etika Kerja', val: competencyAverages.sikap },
                  { label: 'Kedisiplinan & Waktu', val: competencyAverages.disiplin },
                  { label: 'Keterampilan Teknis', val: competencyAverages.keterampilan },
                  { label: 'Inisiatif & Kolaborasi', val: competencyAverages.inisiatif },
                ].map((dim) => (
                  <div key={dim.label} className="bg-slate-50 border border-slate-200 rounded-lg p-3">
                    <p className="text-[11px] text-slate-600">{dim.label}</p>
                    <p className="text-lg font-bold font-mono tabular-nums text-slate-900 mt-0.5">
                      {dim.val.toFixed(1)}
                    </p>
                    <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden mt-1.5">
                      <div
                        className="h-full bg-[#112238]"
                        style={{ width: `${Math.min(100, (dim.val / 5) * 100)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* 4. Placement History */}
          <section className="space-y-2">
            <h4 className="text-xs font-bold uppercase tracking-wide text-[#112238] flex items-center gap-1.5">
              <Briefcase className="w-3.5 h-3.5 text-[#9A6E1C]" aria-hidden="true" />
              Riwayat Penempatan Tempat Praktik ({studentPlacements.length})
            </h4>
            {(() => {
              const q = plcSearch.trim().toLowerCase();
              const filteredPlc = studentPlacements
                .filter((plc) => {
                  if (!q) return true;
                  const loc = locations.find((l) => l.id === plc.locationId);
                  const adm = practiceAdmins.find((a) => a.id === plc.practiceAdminId);
                  return [
                    loc?.name ?? '',
                    loc?.industrySector ?? '',
                    adm?.name ?? '',
                    plc.startDate,
                    plc.endDate,
                    plc.shiftName,
                    plc.status,
                  ]
                    .join(' ')
                    .toLowerCase()
                    .includes(q);
                })
                .sort((a, b) => {
                  const getVal = (p: StudentPlacement) => {
                    if (plcSortKey === 'location') return locations.find((l) => l.id === p.locationId)?.name ?? '';
                    if (plcSortKey === 'admin') return practiceAdmins.find((ad) => ad.id === p.practiceAdminId)?.name ?? '';
                    if (plcSortKey === 'status') return p.status;
                    return p.startDate;
                  };
                  return compareTableValues(getVal(a), getVal(b), plcSortDir);
                });
              const togglePlcSort = (key: string) => {
                if (plcSortKey === key) setPlcSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
                else {
                  setPlcSortKey(key);
                  setPlcSortDir('asc');
                }
              };
              return (
                <div className="border border-slate-200 rounded-xl overflow-hidden">
                  <TableToolbar
                    compact
                    searchQuery={plcSearch}
                    onSearchChange={setPlcSearch}
                    sortKey={plcSortKey}
                    sortDir={plcSortDir}
                    onSortKeyChange={setPlcSortKey}
                    onToggleSortDir={() => setPlcSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))}
                    sortOptions={[
                      { key: 'startDate', label: 'Periode' },
                      { key: 'location', label: 'Tempat Praktik' },
                      { key: 'admin', label: 'Pembimbing' },
                      { key: 'status', label: 'Status' },
                    ]}
                    filteredCount={filteredPlc.length}
                    totalCount={studentPlacements.length}
                    placeholder="Cari penempatan..."
                    onReset={() => setPlcSearch('')}
                  />
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 font-semibold text-slate-700">
                          <th className="py-2.5 px-3 w-10 text-center">No</th>
                          <SortableTh label="Tempat Praktik (DUDI)" sortKey="location" activeSortKey={plcSortKey} sortDir={plcSortDir} onSort={togglePlcSort} className="py-2.5 px-3" />
                          <SortableTh label="Pembimbing Industri" sortKey="admin" activeSortKey={plcSortKey} sortDir={plcSortDir} onSort={togglePlcSort} className="py-2.5 px-3" />
                          <SortableTh label="Periode & Shift" sortKey="startDate" activeSortKey={plcSortKey} sortDir={plcSortDir} onSort={togglePlcSort} className="py-2.5 px-3" />
                          <SortableTh label="Status" sortKey="status" activeSortKey={plcSortKey} sortDir={plcSortDir} onSort={togglePlcSort} className="py-2.5 px-3" />
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredPlc.length === 0 ? (
                          <tr>
                            <td colSpan={5} className="py-4 px-3 text-center text-slate-500">
                              Tidak ada riwayat penempatan yang cocok.
                            </td>
                          </tr>
                        ) : (
                          filteredPlc.map((plc, idx) => {
                            const loc = locations.find((l) => l.id === plc.locationId);
                            const adm = practiceAdmins.find((a) => a.id === plc.practiceAdminId);
                            return (
                              <tr key={plc.id}>
                                <td className="py-2.5 px-3 text-center font-mono text-slate-500">{idx + 1}</td>
                                <td className="py-2.5 px-3">
                                  <div className="font-semibold text-slate-900">
                                    {loc?.name ?? plc.locationId}
                                  </div>
                                  <div className="text-[11px] text-slate-500">
                                    {loc?.industrySector} · {loc?.address}
                                  </div>
                                </td>
                                <td className="py-2.5 px-3">
                                  <div className="font-medium text-slate-900">
                                    {adm?.name ?? plc.practiceAdminId}
                                  </div>
                                  <div className="text-[11px] text-slate-500">{adm?.position}</div>
                                </td>
                                <td className="py-2.5 px-3 font-mono tabular-nums text-slate-700">
                                  <div>
                                    {plc.startDate} s.d. {plc.endDate}
                                  </div>
                                  <div className="text-[11px] text-slate-500">
                                    {plc.shiftName} ({plc.checkInStart}–{plc.checkOutEnd})
                                  </div>
                                </td>
                                <td className="py-2.5 px-3 whitespace-nowrap">
                                  <StatusLabel value={plc.status} />
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            })()}
          </section>

          {/* 5. Detailed Journal & Evidence Log */}
          <section className="space-y-2">
            <h4 className="text-xs font-bold uppercase tracking-wide text-[#112238]">
              Portofolio Kegiatan Jurnal Harian ({scopedJournals.length} Entri)
            </h4>
            <div className="border border-slate-200 rounded-xl overflow-hidden">
              <TableToolbar
                compact
                searchQuery={jrnSearch}
                onSearchChange={setJrnSearch}
                sortKey={jrnSortKey}
                sortDir={jrnSortDir}
                onSortKeyChange={setJrnSortKey}
                onToggleSortDir={() => setJrnSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))}
                sortOptions={[
                  { key: 'date', label: 'Tanggal' },
                  { key: 'competency', label: 'Kompetensi' },
                  { key: 'status', label: 'Status' },
                ]}
                filteredCount={scopedJournals.filter((j) => {
                  const q = jrnSearch.trim().toLowerCase();
                  if (!q) return true;
                  return [j.date, j.competency, j.activities, j.outcomes, j.status].join(' ').toLowerCase().includes(q);
                }).length}
                totalCount={scopedJournals.length}
                placeholder="Cari jurnal harian..."
                onReset={() => setJrnSearch('')}
              />
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 font-semibold text-slate-700">
                      <th className="py-2.5 px-3 w-10 text-center">No</th>
                      <SortableTh label="Tanggal & Lokasi" sortKey="date" activeSortKey={jrnSortKey} sortDir={jrnSortDir} onSort={(k) => { if (jrnSortKey === k) setJrnSortDir((d) => (d === 'asc' ? 'desc' : 'asc')); else { setJrnSortKey(k); setJrnSortDir('asc'); } }} className="py-2.5 px-3" />
                      <SortableTh label="Kompetensi, Uraian & Hasil" sortKey="competency" activeSortKey={jrnSortKey} sortDir={jrnSortDir} onSort={(k) => { if (jrnSortKey === k) setJrnSortDir((d) => (d === 'asc' ? 'desc' : 'asc')); else { setJrnSortKey(k); setJrnSortDir('asc'); } }} className="py-2.5 px-3" />
                      <th className="py-2.5 px-3">Bukti</th>
                      <SortableTh label="Bintang & Status" sortKey="status" activeSortKey={jrnSortKey} sortDir={jrnSortDir} onSort={(k) => { if (jrnSortKey === k) setJrnSortDir((d) => (d === 'asc' ? 'desc' : 'asc')); else { setJrnSortKey(k); setJrnSortDir('asc'); } }} className="py-2.5 px-3" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {scopedJournals.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-6 px-3 text-center text-slate-500">
                          Belum ada jurnal kegiatan harian pada rentang waktu yang dipilih.
                        </td>
                      </tr>
                    ) : (
                      [...scopedJournals]
                        .filter((j) => {
                          const q = jrnSearch.trim().toLowerCase();
                          if (!q) return true;
                          return [j.date, j.competency, j.activities, j.outcomes, j.status].join(' ').toLowerCase().includes(q);
                        })
                        .sort((a, b) => {
                          const val = (j: DailyJournal) =>
                            jrnSortKey === 'competency' ? j.competency : jrnSortKey === 'status' ? j.status : j.date;
                          return compareTableValues(val(a), val(b), jrnSortDir);
                        })
                        .map((j, idx) => {
                        const loc = locations.find((l) => l.id === j.locationId);
                        const stars = computeJournalStarSummary(
                          journalReviews.filter((r) => r.journalId === j.id)
                        );
                        const urlCheck = sanitizeExternalHttpUrl(j.evidenceUrl);
                        return (
                          <tr key={j.id} className="align-top">
                            <td className="py-2.5 px-3 text-center font-mono text-slate-500">{idx + 1}</td>
                            <td className="py-2.5 px-3 whitespace-nowrap">
                              <div className="font-mono font-semibold text-slate-900 tabular-nums">
                                {j.date}
                              </div>
                              <div className="text-[11px] text-slate-600">{loc?.name}</div>
                              <div className="text-[11px] font-mono text-slate-500">
                                {j.shiftName} · {j.periodStartDate || j.date} s.d.{' '}
                                {j.periodEndDate || addDaysIso(j.periodStartDate || j.date, 4)}
                              </div>
                            </td>
                            <td className="py-2.5 px-3 max-w-md space-y-0.5">
                              <div className="font-semibold text-slate-900">{j.competency}</div>
                              <p className="text-slate-700">{j.activities}</p>
                              <p className="text-slate-600">
                                <span className="font-semibold">Capaian:</span> {j.outcomes}
                              </p>
                              {j.solutions && (
                                <p className="text-slate-500">
                                  <span className="font-semibold">Solusi/Kendala:</span>{' '}
                                  {j.solutions}
                                </p>
                              )}
                            </td>
                            <td className="py-2.5 px-3 max-w-[140px]">
                              {urlCheck.valid && urlCheck.normalized ? (
                                <a
                                  href={urlCheck.normalized}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 text-blue-700 hover:underline break-all"
                                >
                                  <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                                  <span>Tautan Bukti</span>
                                </a>
                              ) : (
                                <span className="text-slate-400">
                                  {j.documentationName || '-'}
                                </span>
                              )}
                            </td>
                            <td className="py-2.5 px-3 min-w-[170px] space-y-1">
                              {stars.adminStar !== null && (
                                <div className="flex items-center gap-1">
                                  <span className="font-semibold text-slate-600">DUDI:</span>
                                  <StarRatingDisplay rating={stars.adminStar} />
                                </div>
                              )}
                              {stars.teacherStar !== null && (
                                <div className="flex items-center gap-1">
                                  <span className="font-semibold text-slate-600">Guru:</span>
                                  <StarRatingDisplay rating={stars.teacherStar} />
                                </div>
                              )}
                              <div className="pt-0.5">
                                <StatusLabel value={j.status} />
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </section>

          {/* 6. Printable Sign-off Block */}
          <section className="pt-4 border-t border-[#E7E0D3]">
            <p className="text-xs text-slate-600 text-right mb-4">
              Kubutambahan, <span className="font-mono">{today}</span>
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 text-center text-xs">
              <div className="space-y-14">
                <div>
                  <p className="text-slate-600">Mengetahui,</p>
                  <p className="font-semibold text-slate-900">Pembimbing Industri / DUDI</p>
                </div>
                <div>
                  <p className="font-bold text-slate-900 border-t border-slate-300 pt-1.5 inline-block min-w-[160px]">
                    {activeMentor?.name ?? '...................................'}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {activeMentor?.position ?? 'Mentor Tempat Praktik'}
                  </p>
                </div>
              </div>

              <div className="space-y-14">
                <div>
                  <p className="text-slate-600">Menyetujui,</p>
                  <p className="font-semibold text-slate-900">Guru Pembimbing SMKN 1 Kubutambahan</p>
                </div>
                <div>
                  <p className="font-bold text-slate-900 border-t border-slate-300 pt-1.5 inline-block min-w-[160px]">
                    {supervisorTeacher?.name ?? '...................................'}
                  </p>
                  <p className="text-[11px] text-slate-500 font-mono">
                    {supervisorTeacher?.nip ? `NIP ${supervisorTeacher.nip}` : 'NIP ........................'}
                  </p>
                </div>
              </div>

              <div className="space-y-14">
                <div>
                  <p className="text-slate-600">Peserta Didik HITS,</p>
                  <p className="font-semibold text-slate-900">SMKN 1 Kubutambahan</p>
                </div>
                <div>
                  <p className="font-bold text-slate-900 border-t border-slate-300 pt-1.5 inline-block min-w-[160px]">
                    {activeStudent.name}
                  </p>
                  <p className="text-[11px] text-slate-500 font-mono">
                    NIS {activeStudent.nis} · {activeStudent.className}
                  </p>
                </div>
              </div>
            </div>
          </section>
        </div>
      </article>
    </div>
  );
};
