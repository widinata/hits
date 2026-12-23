import React, { useMemo, useState } from 'react';
import { Download, ExternalLink, FileSpreadsheet, Printer, Star } from 'lucide-react';
import {
  addDaysIso,
  computeJournalStarSummary,
  filterJournalsByPeriod,
  formatCsvExport,
  matchesRecapStakeholderFilters,
  sanitizeExternalHttpUrl,
} from '../../domain/rules';
import { downloadExcelWorkbook } from '../../lib/excelAndPdf';
import type {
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
import { StatusLabel } from './StatusLabel';
import {
  compareTableValues,
  SortableTh,
  TableToolbar,
  type SortDirection,
} from './TableControls';

export const JournalRecapPanel: React.FC<{
  journals: DailyJournal[];
  reviews: JournalReview[];
  students: Student[];
  locations: PracticeLocation[];
  teachers?: Teacher[];
  practiceAdmins?: PracticeAdmin[];
  placements?: StudentPlacement[];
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

  const periodLabel =
    periodMode === 'weekly'
      ? `Mingguan (${rangeStart} s.d. ${rangeEnd})`
      : periodMode === 'monthly'
      ? `Bulanan (${yearMonth})`
      : `Berkala (${rangeStart} s.d. ${rangeEnd})`;

  const handlePrint = () => {
    window.print();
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
      'Status',
    ];
    const rows = items.map((j) => {
      const stu = students.find((s) => s.id === j.studentId);
      const loc = locations.find((l) => l.id === j.locationId);
      const jRevs = reviews.filter((r) => r.journalId === j.id);
      const stars = computeJournalStarSummary(jRevs);
      const pStart = j.periodStartDate || j.date;
      const pEnd = j.periodEndDate || addDaysIso(pStart, 4);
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
        j.status,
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
      message: `Rekap ${items.length} jurnal (${periodLabel}) berhasil diunduh ke CSV.`,
    });
  };

  const handleExportExcel = () => {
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
      'Bintang Guru',
      'Status',
    ];
    const rows = items.map((j) => {
      const stu = students.find((s) => s.id === j.studentId);
      const loc = locations.find((l) => l.id === j.locationId);
      const jRevs = reviews.filter((r) => r.journalId === j.id);
      const stars = computeJournalStarSummary(jRevs);
      const pStart = j.periodStartDate || j.date;
      const pEnd = j.periodEndDate || addDaysIso(pStart, 4);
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
        stars.teacherStar !== null ? `${stars.teacherStar}/5` : '-',
        j.status,
      ];
    });
    downloadExcelWorkbook(`rekap-jurnal-hits-${periodMode}-${rangeStart}.xlsx`, [
      {
        name: 'Rekap Jurnal',
        headers,
        rows,
      },
    ]);
    onFeedback?.({
      ok: true,
      message: `Rekap Excel (.xlsx) (${items.length} jurnal · ${periodLabel}) berhasil diunduh.`,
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
              Pilih periode rekap mingguan, bulanan, atau rentang tanggal berkala untuk dicetak (PDF/Printer) atau diekspor ke CSV / Excel.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-blue-800 border border-blue-200 bg-blue-50 hover:bg-blue-100 rounded-lg min-h-[40px]"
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
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#112238] hover:bg-[#1B3352] rounded-lg min-h-[40px]"
            >
              <Printer className="w-3.5 h-3.5 text-[#E6C77A]" aria-hidden="true" />
              Cetak Rekap / PDF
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
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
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
              <option value="Submitted">Submitted</option>
              <option value="Reviewed by Admin">Reviewed by Admin</option>
              <option value="Reviewed by Teacher">Reviewed by Teacher</option>
              <option value="Completed">Completed</option>
              <option value="Revision Required">Revision Required</option>
              <option value="Draft">Draft</option>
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
            </div>
            <div className="text-xs text-slate-600 font-mono tabular-nums">
              Total Entri: <span className="font-bold text-[#112238]">{items.length}</span> · Dicetak: {today}
            </div>
          </div>
        </div>

        {(() => {
          const q = tableSearch.trim().toLowerCase();
          const displayedItems = items
            .filter((j) => {
              if (!q) return true;
              const stu = students.find((s) => s.id === j.studentId);
              const loc = locations.find((l) => l.id === j.locationId);
              return [j.date, j.shiftName, stu?.name ?? '', loc?.name ?? '', j.competency, j.activities, j.status]
                .join(' ')
                .toLowerCase()
                .includes(q);
            })
            .sort((a, b) => {
              const getVal = (j: DailyJournal) => {
                if (sortKey === 'student') return students.find((s) => s.id === j.studentId)?.name ?? '';
                if (sortKey === 'competency') return j.competency;
                if (sortKey === 'status') return j.status;
                return j.date;
              };
              return compareTableValues(getVal(a), getVal(b), sortDir);
            });
          const handleSort = (key: string) => {
            if (sortKey === key) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
            else {
              setSortKey(key);
              setSortDir('asc');
            }
          };
          return (
            <>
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
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {displayedItems.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-8 px-4 text-center text-slate-500">
                          Tidak ada jurnal pada periode dan filter yang dipilih.
                        </td>
                      </tr>
                    ) : (
                      displayedItems.map((j, idx) => {
                        const stu = students.find((s) => s.id === j.studentId);
                        const loc = locations.find((l) => l.id === j.locationId);
                        const jRevs = reviews.filter((r) => r.journalId === j.id);
                        const stars = computeJournalStarSummary(jRevs);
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
                      <td className="py-3 px-4 min-w-[190px] space-y-1">
                        {stars.adminStar !== null ? (
                          <div>
                            <div className="flex items-center gap-1.5">
                              <span className="font-semibold text-slate-700">Admin:</span>
                              <StarRatingDisplay rating={stars.adminStar} />
                            </div>
                            {stars.adminNote && (
                              <p className="text-slate-500">{stars.adminNote}</p>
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
                            {stars.teacherNote && (
                              <p className="text-slate-500">{stars.teacherNote}</p>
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
                        <StatusLabel value={j.status} />
                      </td>
                    </tr>
                  );
                })
              )}
                </tbody>
              </table>
            </div>
            </>
          );
        })()}
      </section>
    </div>
  );
};
