import React, { useMemo, useState } from 'react';
import { Download, ExternalLink, FileSpreadsheet, FileText, Printer, Star } from 'lucide-react';
import {
  addDaysIso,
  buildRecordEditHistoryMap,
  computeJournalStarSummary,
  filterJournalsByPeriod,
  formatCsvExport,
  formatRecordEditHistoryText,
  matchesRecapStakeholderFilters,
  resolveJournalSignatories,
  sanitizeExternalHttpUrl,
  summarizeJournalValidators,
} from '../../domain/rules';
import {
  downloadJournalRecapExcel,
  downloadJournalRecapPdf,
} from '../../lib/excelAndPdf';
import type {
  ActivityLog,
  DailyJournal,
  JournalReview,
  PracticeAdmin,
  PracticeLocation,
  Student,
  StudentPlacement,
  Teacher,
} from '../../domain/types';
import { BalineseBrandLockup } from './BalineseBrandLockup';
import { StarRatingDisplay } from './StarRatingControl';
import { formatStatusLabelId, StatusLabel } from './StatusLabel';
import {
  compareTableValues,
  SortableTh,
  TableToolbar,
  type SortDirection,
} from './TableControls';

const formatIndonesianDate = (isoDate: string): string => {
  const dt = new Date(`${isoDate}T12:00:00Z`);
  if (Number.isNaN(dt.getTime())) return isoDate;
  return dt.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    timeZone: 'Asia/Makassar',
  });
};

export const JournalRecapPanel: React.FC<{
  journals: DailyJournal[];
  reviews: JournalReview[];
  students: Student[];
  locations: PracticeLocation[];
  teachers?: Teacher[];
  practiceAdmins?: PracticeAdmin[];
  placements?: StudentPlacement[];
  activityLogs?: ActivityLog[];
  today: string;
  title?: string;
  defaultStudentId?: string;
  hideStudentFilter?: boolean;
  onFeedback?: (fb: { ok: boolean; message: string }) => void;
}> = ({
  journals,
  reviews,
  students,
  locations,
  teachers = [],
  practiceAdmins = [],
  placements = [],
  activityLogs = [],
  today,
  title = 'Rekapitulasi & Cetak Jurnal Praktik',
  defaultStudentId = 'all',
  hideStudentFilter = false,
  onFeedback,
}) => {
  const [periodMode, setPeriodMode] = useState<'weekly' | 'monthly' | 'custom'>('monthly');
  const [referenceDate, setReferenceDate] = useState<string>(today);
  const [yearMonth, setYearMonth] = useState<string>(today.slice(0, 7));
  const [customStart, setCustomStart] = useState<string>(`${today.slice(0, 7)}-01`);
  const [customEnd, setCustomEnd] = useState<string>(today);
  const [studentFilter, setStudentFilter] = useState<string>(defaultStudentId);
  const [teacherFilter, setTeacherFilter] = useState<string>('all');
  const [adminFilter, setAdminFilter] = useState<string>('all');
  const [locationFilter, setLocationFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [tableSearch, setTableSearch] = useState('');
  const [sortKey, setSortKey] = useState('date');
  const [sortDir, setSortDir] = useState<SortDirection>('desc');

  const preFiltered = useMemo(() => {
    return journals.filter((j) => {
      const okStakeholder = matchesRecapStakeholderFilters({
        studentId: j.studentId,
        locationId: j.locationId,
        placementId: j.placementId,
        studentFilter,
        teacherFilter,
        adminFilter,
        locationFilter,
        students,
        placements,
        practiceAdmins,
      });
      if (!okStakeholder) return false;
      if (statusFilter !== 'all' && j.status !== statusFilter) return false;
      return true;
    });
  }, [
    journals,
    studentFilter,
    teacherFilter,
    adminFilter,
    locationFilter,
    statusFilter,
    students,
    placements,
    practiceAdmins,
  ]);

  const { rangeStart, rangeEnd, items } = useMemo(
    () =>
      filterJournalsByPeriod(preFiltered, {
        mode: periodMode,
        referenceDate,
        yearMonth,
        startDate: customStart,
        endDate: customEnd,
      }),
    [preFiltered, periodMode, referenceDate, yearMonth, customStart, customEnd]
  );

  const displayedItems = useMemo(() => {
    const q = tableSearch.trim().toLowerCase();
    return items
      .filter((j) => {
        if (!q) return true;
        const stu = students.find((s) => s.id === j.studentId);
        const loc = locations.find((l) => l.id === j.locationId);
        return [
          j.date,
          j.shiftName,
          stu?.name ?? '',
          loc?.name ?? '',
          j.competency,
          j.activities,
          j.status,
          formatStatusLabelId(j.status),
        ]
          .join(' ')
          .toLowerCase()
          .includes(q);
      })
      .sort((a, b) => {
        const getVal = (j: DailyJournal) => {
          if (sortKey === 'student') return students.find((s) => s.id === j.studentId)?.name ?? '';
          if (sortKey === 'competency') return j.competency;
          if (sortKey === 'status') return formatStatusLabelId(j.status);
          return j.date;
        };
        return compareTableValues(getVal(a), getVal(b), sortDir);
      });
  }, [items, tableSearch, sortKey, sortDir, students, locations]);

  const signatories = useMemo(
    () =>
      resolveJournalSignatories({
        journals: displayedItems,
        students,
        placements,
        teachers,
        practiceAdmins,
        locations,
        teacherFilter,
        adminFilter,
        locationFilter,
      }),
    [displayedItems, students, placements, teachers, practiceAdmins, locations, teacherFilter, adminFilter, locationFilter]
  );

  const periodLabel =
    periodMode === 'weekly'
      ? `Mingguan (${rangeStart} s.d. ${rangeEnd})`
      : periodMode === 'monthly'
      ? `Bulanan (${yearMonth})`
      : `Berkala (${rangeStart} s.d. ${rangeEnd})`;

  const filterSummary = useMemo(() => {
    const stuName =
      studentFilter === 'all'
        ? 'Semua Siswa'
        : students.find((s) => s.id === studentFilter)?.name ?? studentFilter;
    const tchName =
      teacherFilter === 'all'
        ? 'Semua Guru'
        : teachers.find((t) => t.id === teacherFilter)?.name ?? teacherFilter;
    const admName =
      adminFilter === 'all'
        ? 'Semua Admin'
        : practiceAdmins.find((a) => a.id === adminFilter)?.name ?? adminFilter;
    const locName =
      locationFilter === 'all'
        ? 'Semua Tempat'
        : locations.find((l) => l.id === locationFilter)?.name ?? locationFilter;
    const stName = statusFilter === 'all' ? 'Semua Status' : formatStatusLabelId(statusFilter);
    return `Siswa: ${stuName} · Guru: ${tchName} · Admin: ${admName} · Tempat: ${locName} · Status: ${stName}`;
  }, [studentFilter, teacherFilter, adminFilter, locationFilter, statusFilter, students, teachers, practiceAdmins, locations]);

  const signPlaceDate = `Kubutambahan, ${formatIndonesianDate(today)}`;

  const editHistoryMap = useMemo(
    () => buildRecordEditHistoryMap(activityLogs, ['Jurnal']),
    [activityLogs]
  );

  const displayedEditLogs = useMemo(() => {
    const out: Array<{ journal: DailyJournal; stuName: string; logs: ActivityLog[] }> = [];
    for (const j of displayedItems) {
      const logs = editHistoryMap.get(j.id);
      if (logs && logs.length > 0) {
        const stuName = students.find((s) => s.id === j.studentId)?.name ?? j.studentId;
        out.push({ journal: j, stuName, logs });
      }
    }
    return out;
  }, [displayedItems, editHistoryMap, students]);

  const buildExportParams = () => ({
    title,
    periodLabel,
    filterSummary,
    printedDate: formatIndonesianDate(today),
    signPlaceDate,
    signatories,
    journals: displayedItems,
    reviews,
    students,
    teachers,
    practiceAdmins,
    locations,
    placements,
    activityLogs,
    filenameSlug: `rekap-jurnal-hits-${periodMode}-${rangeStart || today}`,
  });

  const handleSort = (key: string) => {
    if (sortKey === key) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else {
      setSortKey(key);
      setSortDir('asc');
    }
  };

  const handleExportCsv = () => {
    const headers = [
      'Tanggal',
      'Siswa',
      'Tempat Praktik',
      'Shift',
      'Periode (5 Hari)',
      'Kompetensi',
      'Kegiatan',
      'Link Bukti Foto',
      'Bintang Admin',
      'Keterangan Bintang Admin',
      'Bintang Guru',
      'Keterangan Bintang Guru',
      'Validator Admin',
      'Validator Guru',
      'Catatan Kepentingan Super Admin',
      'Status',
      'Riwayat Perubahan (Asli → Baru)',
    ];
    const rows = displayedItems.map((j) => {
      const stu = students.find((s) => s.id === j.studentId);
      const loc = locations.find((l) => l.id === j.locationId);
      const jRevs = reviews.filter((r) => r.journalId === j.id);
      const stars = computeJournalStarSummary(jRevs);
      const validators = summarizeJournalValidators(jRevs);
      const interestNotes = [
        validators.admin?.interestNote
          ? `Admin: ${validators.admin.interestNote}`
          : null,
        validators.teacher?.interestNote
          ? `Guru: ${validators.teacher.interestNote}`
          : null,
      ]
        .filter(Boolean)
        .join(' | ');
      const pStart = j.periodStartDate || j.date;
      const pEnd = j.periodEndDate || addDaysIso(pStart, 4);
      const editLogs = editHistoryMap.get(j.id) ?? [];
      return [
        j.date,
        stu?.name ?? j.studentId,
        loc?.name ?? j.locationId,
        j.shiftName,
        `${pStart} s.d. ${pEnd}`,
        j.competency,
        j.activities,
        j.evidenceUrl ?? '-',
        stars.adminStar !== null ? `${stars.adminStar}/5` : '-',
        stars.adminNote ?? '-',
        stars.teacherStar !== null ? `${stars.teacherStar}/5` : '-',
        stars.teacherNote ?? '-',
        validators.admin?.displayLabel ?? '-',
        validators.teacher?.displayLabel ?? '-',
        interestNotes || '-',
        formatStatusLabelId(j.status),
        formatRecordEditHistoryText(editLogs),
      ];
    });
    const csv = formatCsvExport(headers, rows);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rekap-jurnal-hits-${periodMode}-${rangeStart}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onFeedback?.({
      ok: true,
      message: `Rekap ${displayedItems.length} jurnal (${periodLabel}) berhasil diunduh ke CSV.`,
    });
  };

  const handleExportExcel = () => {
    const filename = downloadJournalRecapExcel(buildExportParams());
    onFeedback?.({
      ok: true,
      message: `Rekap Excel (${filename}) lengkap dengan TTD Admin & Guru berhasil diunduh.`,
    });
  };

  const handleExportPdf = () => {
    const filename = downloadJournalRecapPdf(buildExportParams());
    onFeedback?.({
      ok: true,
      message: `Rekap PDF (${filename}) lengkap dengan TTD Admin & Guru berhasil diunduh.`,
    });
  };

  return (
    <div className="space-y-4">
      {/* Filter & Action Toolbar (Hidden in print output) */}
      <section className="bg-white border border-[#E7E0D3] rounded-xl p-5 space-y-4 print:hidden">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[#112238]">{title}</h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Pilih periode rekap mingguan, bulanan, atau berkala. Ekspor PDF &amp; Excel sudah dilengkapi kolom TTD Admin &amp; Guru.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-blue-800 border border-blue-200 bg-blue-50 hover:bg-blue-100 rounded-lg min-h-[40px] cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              Unduh CSV
            </button>
            <button
              type="button"
              onClick={handleExportExcel}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg min-h-[40px] cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
              Unduh Excel (.xlsx)
            </button>
            <button
              type="button"
              onClick={handleExportPdf}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#112238] hover:bg-[#1B3352] rounded-lg min-h-[40px] cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5 text-[#E6C77A]" aria-hidden="true" />
              Unduh PDF (TTD)
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 border border-slate-300 bg-white hover:bg-slate-50 rounded-lg min-h-[40px] cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" aria-hidden="true" />
              Cetak
            </button>
          </div>
        </div>

        {/* Period Switcher */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {[
              { id: 'weekly', label: 'Mingguan' },
              { id: 'monthly', label: 'Bulanan' },
              { id: 'custom', label: 'Berkala / Kustom' },
            ].map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setPeriodMode(m.id as 'weekly' | 'monthly' | 'custom')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  periodMode === m.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
          <span className="text-xs font-mono text-slate-600">
            Rentang aktif: {rangeStart} s.d. {rangeEnd}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {periodMode === 'weekly' && (
            <div>
              <label htmlFor="recap-week-ref" className="block text-xs font-semibold text-slate-700 mb-1">
                Tanggal dalam Minggu
              </label>
              <input
                id="recap-week-ref"
                type="date"
                value={referenceDate}
                onChange={(e) => setReferenceDate(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
              />
            </div>
          )}

          {periodMode === 'monthly' && (
            <div>
              <label htmlFor="recap-month" className="block text-xs font-semibold text-slate-700 mb-1">
                Bulan Rekap
              </label>
              <input
                id="recap-month"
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
                <label htmlFor="recap-start" className="block text-xs font-semibold text-slate-700 mb-1">
                  Dari Tanggal
                </label>
                <input
                  id="recap-start"
                  type="date"
                  value={customStart}
                  onChange={(e) => setCustomStart(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label htmlFor="recap-end" className="block text-xs font-semibold text-slate-700 mb-1">
                  Sampai Tanggal
                </label>
                <input
                  id="recap-end"
                  type="date"
                  value={customEnd}
                  onChange={(e) => setCustomEnd(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
                />
              </div>
            </>
          )}

          {!hideStudentFilter && (
            <div>
              <label htmlFor="recap-stu" className="block text-xs font-semibold text-slate-700 mb-1">
                Filter Siswa
              </label>
              <select
                id="recap-stu"
                value={studentFilter}
                onChange={(e) => setStudentFilter(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
              >
                <option value="all">Semua Siswa ({students.length})</option>
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.nis})
                  </option>
                ))}
              </select>
            </div>
          )}

          {teachers.length > 0 && (
            <div>
              <label htmlFor="recap-teacher" className="block text-xs font-semibold text-slate-700 mb-1">
                Filter Guru Pembimbing
              </label>
              <select
                id="recap-teacher"
                value={teacherFilter}
                onChange={(e) => setTeacherFilter(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
              >
                <option value="all">Semua Guru ({teachers.length})</option>
                {teachers.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {practiceAdmins.length > 0 && (
            <div>
              <label htmlFor="recap-admin" className="block text-xs font-semibold text-slate-700 mb-1">
                Filter Admin Praktik
              </label>
              <select
                id="recap-admin"
                value={adminFilter}
                onChange={(e) => setAdminFilter(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
              >
                <option value="all">Semua Admin ({practiceAdmins.length})</option>
                {practiceAdmins.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label htmlFor="recap-loc" className="block text-xs font-semibold text-slate-700 mb-1">
              Filter Tempat Praktik
            </label>
            <select
              id="recap-loc"
              value={locationFilter}
              onChange={(e) => setLocationFilter(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
            >
              <option value="all">Semua Tempat Praktik</option>
              {locations.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="recap-status" className="block text-xs font-semibold text-slate-700 mb-1">
              Status Jurnal
            </label>
            <select
              id="recap-status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
            >
              <option value="all">Semua Status</option>
              <option value="Submitted">{formatStatusLabelId('Submitted')}</option>
              <option value="Reviewed by Admin">{formatStatusLabelId('Reviewed by Admin')}</option>
              <option value="Reviewed by Teacher">{formatStatusLabelId('Reviewed by Teacher')}</option>
              <option value="Completed">{formatStatusLabelId('Completed')}</option>
              <option value="Revision Required">{formatStatusLabelId('Revision Required')}</option>
              <option value="Draft">{formatStatusLabelId('Draft')}</option>
            </select>
          </div>
        </div>
      </section>

      {/* Printable Report Sheet */}
      <section className="bg-white border border-[#E7E0D3] rounded-xl overflow-hidden print:border-0 print:rounded-none">
        <div className="p-5 border-b border-[#E7E0D3] bg-[#FAF8F4] print:bg-white space-y-3">
          <BalineseBrandLockup variant="print" />
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1">
            <div>
              <h3 className="text-base font-bold text-[#112238]">
                Rekapitulasi Jurnal Harian Praktik — {periodLabel}
              </h3>
              <p className="text-xs text-slate-600 mt-0.5">{filterSummary}</p>
            </div>
            <div className="text-xs text-slate-600 font-mono tabular-nums shrink-0">
              Total Entri: <span className="font-bold text-[#112238]">{items.length}</span> · Dicetak: {today}
            </div>
          </div>
        </div>

        <div className="print:hidden">
          <TableToolbar
            searchQuery={tableSearch}
            onSearchChange={setTableSearch}
            sortKey={sortKey}
            sortDir={sortDir}
            onSortKeyChange={setSortKey}
            onToggleSortDir={() => setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))}
            sortOptions={[
              { key: 'date', label: 'Tanggal' },
              { key: 'student', label: 'Siswa' },
              { key: 'competency', label: 'Kompetensi' },
              { key: 'status', label: 'Status' },
            ]}
            filteredCount={displayedItems.length}
            totalCount={items.length}
            placeholder="Cari siswa, lokasi, kompetensi, tanggal..."
            onReset={() => setTableSearch('')}
          />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700">
                <th className="py-3 px-3 w-10 text-center">No</th>
                <SortableTh label="Tanggal & Shift" sortKey="date" activeSortKey={sortKey} sortDir={sortDir} onSort={handleSort} className="py-3 px-4" />
                <SortableTh label="Siswa & Tempat Praktik" sortKey="student" activeSortKey={sortKey} sortDir={sortDir} onSort={handleSort} className="py-3 px-4" />
                <SortableTh label="Kompetensi & Kegiatan" sortKey="competency" activeSortKey={sortKey} sortDir={sortDir} onSort={handleSort} className="py-3 px-4" />
                <th className="py-3 px-4">Bukti Foto (Link)</th>
                <th className="py-3 px-4">Monitoring Bintang</th>
                <SortableTh label="Status" sortKey="status" activeSortKey={sortKey} sortDir={sortDir} onSort={handleSort} className="py-3 px-4" />
                <th className="py-3 px-4 min-w-[190px]">Riwayat Perubahan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {displayedItems.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 px-4 text-center text-slate-500">
                    Tidak ada jurnal pada periode dan filter yang dipilih.
                  </td>
                </tr>
              ) : (
                displayedItems.map((j, idx) => {
                  const stu = students.find((s) => s.id === j.studentId);
                  const loc = locations.find((l) => l.id === j.locationId);
                  const jRevs = reviews.filter((r) => r.journalId === j.id);
                  const stars = computeJournalStarSummary(jRevs);
                  const validators = summarizeJournalValidators(jRevs);
                  const urlCheck = sanitizeExternalHttpUrl(j.evidenceUrl);
                  return (
                    <tr key={j.id} className="align-top hover:bg-slate-50">
                      <td className="py-3 px-3 text-center font-mono text-slate-500">{idx + 1}</td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="font-mono font-semibold text-slate-900 tabular-nums">
                          {j.date}
                        </div>
                        <div className="text-slate-600 mt-0.5">{j.shiftName}</div>
                        <div className="font-mono text-slate-500 tabular-nums">
                          Periode 5 Hari: {j.periodStartDate || j.date} s.d.{' '}
                          {j.periodEndDate || addDaysIso(j.periodStartDate || j.date, 4)}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900">
                          {stu?.name ?? j.studentId}
                        </div>
                        <div className="text-slate-600">{loc?.name ?? j.locationId}</div>
                      </td>
                      <td className="py-3 px-4 max-w-xs">
                        <div className="font-semibold text-slate-900">{j.competency}</div>
                        <p className="text-slate-600 mt-0.5 line-clamp-2">{j.activities}</p>
                        <p className="text-slate-500 mt-0.5">Hasil: {j.outcomes}</p>
                      </td>
                      <td className="py-3 px-4 max-w-[180px]">
                        {urlCheck.valid && urlCheck.normalized ? (
                          <a
                            href={urlCheck.normalized}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-blue-700 hover:underline break-all"
                          >
                            <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                            <span>Buka Bukti Foto</span>
                          </a>
                        ) : (
                          <span className="text-slate-400">
                            {j.documentationName ? j.documentationName : 'Tidak ada link'}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 min-w-[210px] space-y-1.5">
                        {stars.adminStar !== null ? (
                          <div>
                            <div className="flex items-center gap-1.5">
                              <span className="font-semibold text-slate-700">Admin:</span>
                              <StarRatingDisplay rating={stars.adminStar} />
                            </div>
                            {validators.admin && (
                              <div className="text-[11px] text-slate-700 leading-snug mt-0.5">
                                {validators.admin.displayLabel}
                              </div>
                            )}
                            {validators.admin?.interestNote && (
                              <div className="text-[10px] font-medium text-indigo-800 bg-indigo-50 border border-indigo-200 rounded px-1.5 py-0.5 mt-0.5 leading-snug">
                                Kepentingan SA: {validators.admin.interestNote}
                              </div>
                            )}
                            {stars.adminNote && (
                              <p className="text-slate-500 mt-0.5">{stars.adminNote}</p>
                            )}
                          </div>
                        ) : (
                          <div className="text-slate-400">Admin: Belum dinilai</div>
                        )}
                        {stars.teacherStar !== null ? (
                          <div>
                            <div className="flex items-center gap-1.5">
                              <span className="font-semibold text-slate-700">Guru:</span>
                              <StarRatingDisplay rating={stars.teacherStar} />
                            </div>
                            {validators.teacher && (
                              <div className="text-[11px] text-slate-700 leading-snug mt-0.5">
                                {validators.teacher.displayLabel}
                              </div>
                            )}
                            {validators.teacher?.interestNote && (
                              <div className="text-[10px] font-medium text-indigo-800 bg-indigo-50 border border-indigo-200 rounded px-1.5 py-0.5 mt-0.5 leading-snug">
                                Kepentingan SA: {validators.teacher.interestNote}
                              </div>
                            )}
                            {stars.teacherNote && (
                              <p className="text-slate-500 mt-0.5">{stars.teacherNote}</p>
                            )}
                          </div>
                        ) : (
                          <div className="text-slate-400">Guru: Belum dinilai</div>
                        )}
                        {stars.avgStar !== null && (
                          <div className="pt-0.5 font-mono font-semibold text-amber-800 flex items-center gap-1">
                            <Star className="w-3 h-3 fill-amber-400 text-amber-500" aria-hidden="true" />
                            Rata-rata {stars.avgStar}/5
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="space-y-1">
                          <StatusLabel value={j.status} />
                          {validators.hasSuperAdminOverride && (
                            <div className="inline-block px-1.5 py-0.5 text-[10px] font-bold rounded bg-indigo-100 text-indigo-900 border border-indigo-300">
                              Validasi Super Admin
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-4 min-w-[190px] max-w-[260px]">
                        {(() => {
                          const editLogs = editHistoryMap.get(j.id) ?? [];
                          if (editLogs.length === 0) {
                            return <span className="text-slate-400">Asli</span>;
                          }
                          const latest = editLogs[0];
                          return (
                            <div className="space-y-1">
                              <span className="inline-block px-1.5 py-0.5 text-[10px] font-bold rounded bg-amber-100 text-amber-900 border border-amber-300">
                                Diubah {editLogs.length}×
                              </span>
                              <div className="text-[11px] text-slate-700 leading-snug">
                                <span className="font-medium">{latest.userName}</span> ({latest.userRole})
                              </div>
                              <div className="text-[11px] text-slate-600 leading-snug break-words">
                                {latest.beforeData ? `Asli: ${latest.beforeData}` : 'Asli: -'} → Baru: {latest.afterData || '-'}
                              </div>
                              {latest.reason && (
                                <div className="text-[10px] text-slate-500 italic">
                                  Alasan: {latest.reason}
                                </div>
                              )}
                            </div>
                          );
                        })()}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Audit Trail Summary for Edited Original Journals */}
        {displayedEditLogs.length > 0 && (
          <div className="px-5 py-4 border-t border-amber-200 bg-amber-50/70 space-y-2 break-inside-avoid">
            <h4 className="text-xs font-bold text-amber-950">
              Catatan Perubahan / Koreksi Data Asli ({displayedEditLogs.length} jurnal)
            </h4>
            <div className="space-y-1.5 text-[11px] text-amber-950">
              {displayedEditLogs.map(({ journal, stuName, logs }) => (
                <div key={`audit-j-${journal.id}`} className="bg-white/90 border border-amber-200 rounded-lg px-3 py-2 space-y-1">
                  <div className="font-semibold">
                    {journal.date} · {stuName} ({journal.competency})
                  </div>
                  {logs.map((log) => (
                    <div key={log.id} className="text-slate-700 leading-snug">
                      <span className="font-mono text-[10px] text-slate-500">
                        [{log.timestamp.slice(0, 16).replace('T', ' ')}]
                      </span>{' '}
                      <span className="font-medium">{log.action}</span> oleh{' '}
                      <span className="font-medium">{log.userName}</span> ({log.userRole}): Asli [
                      {log.beforeData || '-'}] → Baru [{log.afterData || '-'}]
                      {log.reason ? ` · Alasan: ${log.reason}` : ''}
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Signature Block (TTD Admin Tempat Praktik & Guru Pembimbing) */}
        <div className="px-6 py-8 border-t border-[#E7E0D3] bg-[#FAF8F4]/50 print:bg-white break-inside-avoid">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-8 text-center text-xs text-slate-800">
            <div className="flex flex-col items-center">
              <p className="text-slate-600">Mengetahui,</p>
              <p className="font-bold text-slate-900 mt-0.5">Admin Tempat Praktik</p>
              <div className="h-16" aria-hidden="true" />
              <div className="w-56 border-b border-slate-500" />
              <p className="font-bold text-slate-900 mt-1.5">{signatories.adminName}</p>
              <p className="text-slate-600 mt-0.5">{signatories.adminSubtitle}</p>
            </div>
            <div className="flex flex-col items-center">
              <p className="text-slate-600">{signPlaceDate}</p>
              <p className="font-bold text-slate-900 mt-0.5">Guru Pembimbing</p>
              <div className="h-16" aria-hidden="true" />
              <div className="w-56 border-b border-slate-500" />
              <p className="font-bold text-slate-900 mt-1.5">{signatories.teacherName}</p>
              <p className="text-slate-600 mt-0.5">{signatories.teacherSubtitle}</p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
