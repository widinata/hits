import React, { useMemo, useState } from 'react';
import { Download, FileSpreadsheet, FileText, Printer } from 'lucide-react';
import {
  buildRecordEditHistoryMap,
  filterAttendanceByRecapCriteria,
  formatCsvExport,
  getEffectiveAttendanceStatus,
  resolveAttendanceSignatories,
  summarizeAttendanceRecap,
} from '../../domain/rules';
import {
  buildAttendanceRecapExportRows,
  downloadAttendanceRecapExcel,
  downloadAttendanceRecapPdf,
} from '../../lib/excelAndPdf';
import type {
  ActivityLog,
  AttendanceRecord,
  PracticeAdmin,
  PracticeLocation,
  Student,
  StudentPlacement,
  Teacher,
} from '../../domain/types';
import {
  AttendanceEditBadge,
  EDITED_ATTENDANCE_ROW_CLASS,
} from './AttendanceEditBadge';
import { BalineseBrandLockup } from './BalineseBrandLockup';
import { StatusLabel } from './StatusLabel';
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

export const AttendanceRecapPanel: React.FC<{
  attendanceRecords: AttendanceRecord[];
  students: Student[];
  teachers: Teacher[];
  practiceAdmins: PracticeAdmin[];
  locations: PracticeLocation[];
  placements: StudentPlacement[];
  activityLogs?: ActivityLog[];
  today: string;
  title?: string;
  defaultStudentId?: string;
  defaultTeacherId?: string;
  defaultAdminId?: string;
  defaultLocationId?: string;
  onFeedback?: (fb: { ok: boolean; message: string }) => void;
}> = ({
  attendanceRecords,
  students,
  teachers,
  practiceAdmins,
  locations,
  placements,
  activityLogs = [],
  today,
  title = 'Rekapitulasi & Cetak Absensi Praktik',
  defaultStudentId = 'all',
  defaultTeacherId = 'all',
  defaultAdminId = 'all',
  defaultLocationId = 'all',
  onFeedback,
}) => {
  const [periodMode, setPeriodMode] = useState<'weekly' | 'monthly' | 'custom'>('monthly');
  const [referenceDate, setReferenceDate] = useState<string>(today);
  const [yearMonth, setYearMonth] = useState<string>(today.slice(0, 7));
  const [customStart, setCustomStart] = useState<string>(`${today.slice(0, 7)}-01`);
  const [customEnd, setCustomEnd] = useState<string>(today);
  const [studentFilter, setStudentFilter] = useState<string>(defaultStudentId);
  const [teacherFilter, setTeacherFilter] = useState<string>(defaultTeacherId);
  const [adminFilter, setAdminFilter] = useState<string>(defaultAdminId);
  const [locationFilter, setLocationFilter] = useState<string>(defaultLocationId);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [validationFilter, setValidationFilter] = useState<string>('all');
  const [onlyEdited, setOnlyEdited] = useState(false);
  const [tableSearch, setTableSearch] = useState('');
  const [sortKey, setSortKey] = useState('date');
  const [sortDir, setSortDir] = useState<SortDirection>('desc');

  const { rangeStart, rangeEnd, items } = useMemo(
    () =>
      filterAttendanceByRecapCriteria({
        records: attendanceRecords,
        students,
        placements,
        practiceAdmins,
        studentFilter,
        teacherFilter,
        adminFilter,
        locationFilter,
        statusFilter,
        validationFilter,
        period: {
          mode: periodMode,
          referenceDate,
          yearMonth,
          startDate: customStart,
          endDate: customEnd,
        },
        today,
      }),
    [
      attendanceRecords,
      students,
      placements,
      practiceAdmins,
      studentFilter,
      teacherFilter,
      adminFilter,
      locationFilter,
      statusFilter,
      validationFilter,
      periodMode,
      referenceDate,
      yearMonth,
      customStart,
      customEnd,
      today,
    ]
  );

  const summary = useMemo(() => summarizeAttendanceRecap(items, today), [items, today]);

  const editHistoryMap = useMemo(
    () => buildRecordEditHistoryMap(activityLogs, ['Absensi', 'Validasi']),
    [activityLogs]
  );

  const signatories = useMemo(
    () =>
      resolveAttendanceSignatories({
        records: items,
        students,
        placements,
        teachers,
        practiceAdmins,
        locations,
        teacherFilter,
        adminFilter,
        locationFilter,
      }),
    [items, students, placements, teachers, practiceAdmins, locations, teacherFilter, adminFilter, locationFilter]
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
    const stName = statusFilter === 'all' ? 'Semua Status' : statusFilter;
    const valName = validationFilter === 'all' ? 'Semua Validasi' : validationFilter;
    return `Siswa: ${stuName} · Guru: ${tchName} · Admin: ${admName} · Tempat: ${locName} · Status: ${stName} · Validasi: ${valName}`;
  }, [
    studentFilter,
    teacherFilter,
    adminFilter,
    locationFilter,
    statusFilter,
    validationFilter,
    students,
    teachers,
    practiceAdmins,
    locations,
  ]);

  const signPlaceDate = `Kubutambahan, ${formatIndonesianDate(today)}`;

  const displayedItems = useMemo(() => {
    const q = tableSearch.trim().toLowerCase();
    return items
      .filter((rec) => {
        if (!q) return true;
        const stu = students.find((s) => s.id === rec.studentId);
        const loc = locations.find((l) => l.id === rec.locationId);
        const plc =
          placements.find((p) => p.id === rec.placementId) ??
          placements.find((p) => p.studentId === rec.studentId && p.locationId === rec.locationId);
        const tch = teachers.find((t) => t.id === (plc?.teacherId || stu?.teacherId));
        const adm =
          practiceAdmins.find((a) => a.id === plc?.practiceAdminId) ??
          practiceAdmins.find((a) => a.locationId === rec.locationId);
        const eff = getEffectiveAttendanceStatus(rec, today);
        return [
          rec.date,
          rec.shiftName,
          stu?.name,
          stu?.nis,
          stu?.className,
          loc?.name,
          tch?.name,
          adm?.name,
          rec.taskRole,
          rec.checkInTime,
          rec.checkOutTime,
          eff,
          rec.validationStatus,
          rec.externalTaskDetail,
          rec.overtimeNote,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
          .includes(q);
      })
      .sort((a, b) => {
        const getVal = (rec: AttendanceRecord) => {
          const stu = students.find((s) => s.id === rec.studentId);
          const loc = locations.find((l) => l.id === rec.locationId);
          const plc =
            placements.find((p) => p.id === rec.placementId) ??
            placements.find((p) => p.studentId === rec.studentId && p.locationId === rec.locationId);
          const tch = teachers.find((t) => t.id === (plc?.teacherId || stu?.teacherId));
          const adm =
            practiceAdmins.find((ad) => ad.id === plc?.practiceAdminId) ??
            practiceAdmins.find((ad) => ad.locationId === rec.locationId);
          switch (sortKey) {
            case 'student':
              return stu?.name ?? rec.studentId;
            case 'location':
              return loc?.name ?? rec.locationId;
            case 'teacher':
              return tch?.name ?? '';
            case 'admin':
              return adm?.name ?? '';
            case 'checkIn':
              return rec.checkInTime ?? '';
            case 'checkOut':
              return rec.checkOutTime ?? '';
            case 'status':
              return getEffectiveAttendanceStatus(rec, today);
            case 'validation':
              return rec.validationStatus;
            case 'date':
            default:
              return rec.date;
          }
        };
        return compareTableValues(getVal(a), getVal(b), sortDir);
      })
      .filter((rec) => !onlyEdited || (editHistoryMap.get(rec.id)?.length ?? 0) > 0);
  }, [items, tableSearch, sortKey, sortDir, students, locations, placements, teachers, practiceAdmins, today, onlyEdited, editHistoryMap]);

  const displayedEditLogs = useMemo(() => {
    const out: Array<{ rec: AttendanceRecord; stuName: string; logs: ActivityLog[] }> = [];
    for (const rec of displayedItems) {
      const logs = editHistoryMap.get(rec.id);
      if (logs && logs.length > 0) {
        const stuName = students.find((s) => s.id === rec.studentId)?.name ?? rec.studentId;
        out.push({ rec, stuName, logs });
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
    today,
    summary,
    signatories,
    records: displayedItems,
    students,
    teachers,
    practiceAdmins,
    locations,
    placements,
    activityLogs,
    filenameSlug: `rekap-absen-hits-${periodMode}-${rangeStart || today}`,
  });

  const handleSort = (key: string) => {
    if (sortKey === key) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else {
      setSortKey(key);
      setSortDir('asc');
    }
  };

  const handleResetFilters = () => {
    setPeriodMode('monthly');
    setReferenceDate(today);
    setYearMonth(today.slice(0, 7));
    setCustomStart(`${today.slice(0, 7)}-01`);
    setCustomEnd(today);
    setStudentFilter(defaultStudentId);
    setTeacherFilter(defaultTeacherId);
    setAdminFilter(defaultAdminId);
    setLocationFilter(defaultLocationId);
    setStatusFilter('all');
    setValidationFilter('all');
    setTableSearch('');
  };

  const handleExportCsv = () => {
    const exportRows = buildAttendanceRecapExportRows({
      records: displayedItems,
      students,
      teachers,
      practiceAdmins,
      locations,
      placements,
      activityLogs,
      today,
    });
    const headers = [
      'No',
      'Tanggal',
      'Shift',
      'Nama Siswa',
      'NIS',
      'Kelas',
      'Tempat Praktik',
      'Guru Pembimbing',
      'Admin Praktik',
      'Peran Tugas',
      'Check-in',
      'Check-out',
      'Status Pulang',
      'Status Absensi',
      'Status Validasi',
      'Jarak GPS (m)',
      'Lembur (mnt)',
      'Keterangan',
      'Riwayat Perubahan (Asli → Baru)',
    ];
    const rows = exportRows.map((r) => [
      r.no,
      r.date,
      r.shiftName,
      r.studentName,
      r.studentNis,
      r.className,
      r.locationName,
      r.teacherName,
      r.adminName,
      r.taskRole,
      r.checkInTime,
      r.checkOutTime,
      r.checkOutStatus,
      r.attendanceStatus,
      r.validationStatus,
      r.distanceMeters,
      r.overtimeMinutes,
      r.note,
      r.editHistory,
    ]);
    const csv = formatCsvExport(headers, rows);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rekap-absen-hits-${periodMode}-${rangeStart || today}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onFeedback?.({
      ok: true,
      message: `Rekap ${displayedItems.length} absensi (${periodLabel}) berhasil diunduh ke CSV.`,
    });
  };

  const handleExportExcel = () => {
    const filename = downloadAttendanceRecapExcel(buildExportParams());
    onFeedback?.({
      ok: true,
      message: `Rekap Excel (${filename}) lengkap dengan kolom TTD Admin & Guru berhasil diunduh.`,
    });
  };

  const handleExportPdf = () => {
    const filename = downloadAttendanceRecapPdf(buildExportParams());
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
              Filter per siswa, guru pembimbing, admin praktik, tempat praktik, dan periode waktu. Ekspor PDF/Excel sudah dilengkapi kolom TTD Admin &amp; Guru.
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
        <div className="flex flex-wrap items-center justify-between gap-2">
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
          <button
            type="button"
            onClick={handleResetFilters}
            className="text-xs font-semibold text-slate-600 hover:text-slate-900 underline cursor-pointer"
          >
            Reset Semua Filter
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {periodMode === 'weekly' && (
            <div>
              <label htmlFor="att-recap-week" className="block text-xs font-semibold text-slate-700 mb-1">
                Tanggal dalam Minggu
              </label>
              <input
                id="att-recap-week"
                type="date"
                value={referenceDate}
                onChange={(e) => setReferenceDate(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
              />
            </div>
          )}

          {periodMode === 'monthly' && (
            <div>
              <label htmlFor="att-recap-month" className="block text-xs font-semibold text-slate-700 mb-1">
                Bulan Rekap
              </label>
              <input
                id="att-recap-month"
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
                <label htmlFor="att-recap-start" className="block text-xs font-semibold text-slate-700 mb-1">
                  Dari Tanggal
                </label>
                <input
                  id="att-recap-start"
                  type="date"
                  value={customStart}
                  onChange={(e) => setCustomStart(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label htmlFor="att-recap-end" className="block text-xs font-semibold text-slate-700 mb-1">
                  Sampai Tanggal
                </label>
                <input
                  id="att-recap-end"
                  type="date"
                  value={customEnd}
                  onChange={(e) => setCustomEnd(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
                />
              </div>
            </>
          )}

          <div>
            <label htmlFor="att-recap-stu" className="block text-xs font-semibold text-slate-700 mb-1">
              Filter Siswa
            </label>
            <select
              id="att-recap-stu"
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

          <div>
            <label htmlFor="att-recap-teacher" className="block text-xs font-semibold text-slate-700 mb-1">
              Filter Guru Pembimbing
            </label>
            <select
              id="att-recap-teacher"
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

          <div>
            <label htmlFor="att-recap-admin" className="block text-xs font-semibold text-slate-700 mb-1">
              Filter Admin Praktik
            </label>
            <select
              id="att-recap-admin"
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

          <div>
            <label htmlFor="att-recap-loc" className="block text-xs font-semibold text-slate-700 mb-1">
              Filter Tempat Praktik
            </label>
            <select
              id="att-recap-loc"
              value={locationFilter}
              onChange={(e) => setLocationFilter(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
            >
              <option value="all">Semua Tempat Praktik ({locations.length})</option>
              {locations.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="att-recap-status" className="block text-xs font-semibold text-slate-700 mb-1">
              Status Absensi
            </label>
            <select
              id="att-recap-status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
            >
              <option value="all">Semua Status</option>
              <option value="Hadir">Hadir</option>
              <option value="Terlambat">Terlambat</option>
              <option value="Tugas Luar">Tugas Luar</option>
              <option value="Izin">Izin</option>
              <option value="Sakit">Sakit</option>
              <option value="Alpa">Alpa</option>
              <option value="Belum Absen">Belum Absen</option>
              <option value="Belum dijadwalkan">Belum dijadwalkan</option>
            </select>
          </div>

          <div>
            <label htmlFor="att-recap-validation" className="block text-xs font-semibold text-slate-700 mb-1">
              Status Validasi
            </label>
            <select
              id="att-recap-validation"
              value={validationFilter}
              onChange={(e) => setValidationFilter(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
            >
              <option value="all">Semua Validasi</option>
              <option value="Valid">Valid</option>
              <option value="Menunggu validasi">Menunggu validasi</option>
              <option value="Absen diperbaiki">Absen diperbaiki</option>
              <option value="Absen dikoreksi oleh admin">Absen dikoreksi oleh admin</option>
              <option value="Menunggu tindak lanjut guru">Menunggu tindak lanjut guru</option>
              <option value="Ditolak">Ditolak</option>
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
                Rekapitulasi Absensi Praktik — {periodLabel}
              </h3>
              <p className="text-xs text-slate-600 mt-0.5">{filterSummary}</p>
            </div>
            <div className="text-xs text-slate-600 font-mono tabular-nums shrink-0">
              Total Entri: <span className="font-bold text-[#112238]">{items.length}</span> · Dicetak: {today}
            </div>
          </div>

          {/* Summary KPI Grid */}
          <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-10 gap-2 pt-1">
            {[
              { label: 'Total', value: summary.total, cls: 'bg-white border-slate-200 text-slate-900' },
              { label: 'Hadir', value: summary.hadir, cls: 'bg-emerald-50 border-emerald-200 text-emerald-800' },
              { label: 'Terlambat', value: summary.terlambat, cls: 'bg-amber-50 border-amber-200 text-amber-800' },
              { label: 'Tugas Luar', value: summary.tugasLuar, cls: 'bg-blue-50 border-blue-200 text-blue-800' },
              { label: 'Izin', value: summary.izin, cls: 'bg-sky-50 border-sky-200 text-sky-800' },
              { label: 'Sakit', value: summary.sakit, cls: 'bg-purple-50 border-purple-200 text-purple-800' },
              { label: 'Alpa', value: summary.alpa, cls: 'bg-red-50 border-red-200 text-red-800' },
              { label: 'Valid', value: summary.valid, cls: 'bg-emerald-50 border-emerald-200 text-emerald-900' },
              { label: 'Menunggu', value: summary.menungguValidasi, cls: 'bg-amber-50 border-amber-200 text-amber-900' },
              { label: 'Lembur', value: `${summary.overtimeMinutes}m`, cls: 'bg-indigo-50 border-indigo-200 text-indigo-800' },
            ].map((kpi) => (
              <div key={kpi.label} className={`border rounded-lg px-2.5 py-2 text-center ${kpi.cls}`}>
                <div className="text-[11px] font-medium opacity-80">{kpi.label}</div>
                <div className="text-sm font-bold font-mono tabular-nums">{kpi.value}</div>
              </div>
            ))}
          </div>

          {/* Legend & Edited Filter */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/80 text-xs">
            <div className="flex flex-wrap items-center gap-3 text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-sm bg-white border border-slate-300 shrink-0" aria-hidden="true" />
                Input asli siswa
              </span>
              <span className="inline-flex items-center gap-1.5 text-violet-900 font-medium">
                <span className="w-3 h-3 rounded-sm bg-violet-100 border border-violet-300 border-l-4 border-l-violet-600 shrink-0" aria-hidden="true" />
                Diubah / dikoreksi Admin, Guru, atau Super Admin
              </span>
            </div>
            <label className="print:hidden inline-flex items-center gap-2 text-xs font-medium text-violet-900 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={onlyEdited}
                onChange={(e) => setOnlyEdited(e.target.checked)}
                className="w-3.5 h-3.5 rounded border-violet-400 text-violet-700 focus:ring-violet-600 cursor-pointer"
              />
              Hanya tampilkan yang diubah admin/guru
            </label>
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
              { key: 'location', label: 'Tempat Praktik' },
              { key: 'teacher', label: 'Guru' },
              { key: 'admin', label: 'Admin' },
              { key: 'checkIn', label: 'Check-in' },
              { key: 'checkOut', label: 'Check-out' },
              { key: 'status', label: 'Status' },
              { key: 'validation', label: 'Validasi' },
            ]}
            filteredCount={displayedItems.length}
            totalCount={items.length}
            placeholder="Cari siswa, NIS, guru, admin, tempat, status..."
            onReset={() => setTableSearch('')}
          />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700">
                <th className="py-3 px-3 w-10 text-center">No</th>
                <SortableTh label="Tanggal & Shift" sortKey="date" activeSortKey={sortKey} sortDir={sortDir} onSort={handleSort} className="py-3 px-4" />
                <SortableTh label="Siswa" sortKey="student" activeSortKey={sortKey} sortDir={sortDir} onSort={handleSort} className="py-3 px-4" />
                <SortableTh label="Tempat Praktik" sortKey="location" activeSortKey={sortKey} sortDir={sortDir} onSort={handleSort} className="py-3 px-4" />
                <SortableTh label="Guru Pembimbing" sortKey="teacher" activeSortKey={sortKey} sortDir={sortDir} onSort={handleSort} className="py-3 px-4" />
                <SortableTh label="Admin Praktik" sortKey="admin" activeSortKey={sortKey} sortDir={sortDir} onSort={handleSort} className="py-3 px-4" />
                <SortableTh label="Masuk" sortKey="checkIn" activeSortKey={sortKey} sortDir={sortDir} onSort={handleSort} className="py-3 px-3" />
                <SortableTh label="Pulang" sortKey="checkOut" activeSortKey={sortKey} sortDir={sortDir} onSort={handleSort} className="py-3 px-3" />
                <SortableTh label="Status" sortKey="status" activeSortKey={sortKey} sortDir={sortDir} onSort={handleSort} className="py-3 px-4" />
                <SortableTh label="Validasi" sortKey="validation" activeSortKey={sortKey} sortDir={sortDir} onSort={handleSort} className="py-3 px-4" />
                <th className="py-3 px-4 min-w-[190px]">Riwayat Perubahan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {displayedItems.length === 0 ? (
                <tr>
                  <td colSpan={11} className="py-8 px-4 text-center text-slate-500">
                    Tidak ada data absensi pada periode dan filter yang dipilih.
                  </td>
                </tr>
              ) : (
                displayedItems.map((rec, idx) => {
                  const stu = students.find((s) => s.id === rec.studentId);
                  const loc = locations.find((l) => l.id === rec.locationId);
                  const plc =
                    placements.find((p) => p.id === rec.placementId) ??
                    placements.find((p) => p.studentId === rec.studentId && p.locationId === rec.locationId) ??
                    placements.find((p) => p.studentId === rec.studentId && p.status === 'Aktif');
                  const tch = teachers.find((t) => t.id === (plc?.teacherId || stu?.teacherId));
                  const adm =
                    practiceAdmins.find((a) => a.id === plc?.practiceAdminId) ??
                    practiceAdmins.find((a) => a.locationId === rec.locationId);
                  const eff = getEffectiveAttendanceStatus(rec, today);
                  const editLogs = editHistoryMap.get(rec.id) ?? [];
                  const isEdited = editLogs.length > 0;
                  return (
                    <tr
                      key={rec.id}
                      className={`align-top ${
                        isEdited ? EDITED_ATTENDANCE_ROW_CLASS : 'hover:bg-slate-50'
                      }`}
                    >
                      <td className="py-3 px-3 text-center font-mono text-slate-500">{idx + 1}</td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="font-mono font-semibold text-slate-900 tabular-nums">{rec.date}</div>
                        <div className="text-slate-600 mt-0.5">{rec.shiftName}</div>
                        {rec.taskRole && <div className="text-slate-500">{rec.taskRole}</div>}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900">{stu?.name ?? rec.studentId}</div>
                        <div className="font-mono text-slate-500">NIS: {stu?.nis ?? '-'}</div>
                        <div className="text-slate-500">{stu?.className ?? '-'}</div>
                      </td>
                      <td className="py-3 px-4 max-w-[180px]">
                        <div className="font-medium text-slate-800">{loc?.name ?? rec.locationId}</div>
                        {rec.distanceMeters !== null && (
                          <div className="text-slate-500 font-mono">{rec.distanceMeters} m</div>
                        )}
                      </td>
                      <td className="py-3 px-4">{tch?.name ?? '-'}</td>
                      <td className="py-3 px-4">{adm?.name ?? '-'}</td>
                      <td className="py-3 px-3 font-mono tabular-nums whitespace-nowrap">
                        {rec.checkInTime ?? '-'}
                      </td>
                      <td className="py-3 px-3 font-mono tabular-nums whitespace-nowrap">
                        <div>{rec.checkOutTime ?? '-'}</div>
                        {rec.checkOutStatus && (
                          <div className="text-[11px] text-slate-500 font-sans">{rec.checkOutStatus}</div>
                        )}
                        {typeof rec.overtimeMinutes === 'number' && rec.overtimeMinutes > 0 && (
                          <div className="text-[11px] text-indigo-700 font-sans">
                            +{rec.overtimeMinutes} mnt lembur
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <StatusLabel value={eff} />
                        {rec.attendanceType === 'tugas_luar' && rec.externalTaskDetail && (
                          <div className="text-[11px] text-slate-500 mt-1 max-w-[140px]">
                            {rec.externalTaskDetail}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <StatusLabel value={rec.validationStatus} />
                      </td>
                      <td className="py-3 px-4 min-w-[190px] max-w-[260px]">
                        <AttendanceEditBadge logs={editLogs} />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Audit Trail Summary for Edited Original Records */}
        {displayedEditLogs.length > 0 && (
          <div className="px-5 py-4 border-t border-amber-200 bg-amber-50/70 space-y-2 break-inside-avoid">
            <h4 className="text-xs font-bold text-amber-950">
              Catatan Perubahan / Koreksi Data Asli ({displayedEditLogs.length} catatan absensi)
            </h4>
            <div className="space-y-1.5 text-[11px] text-amber-950">
              {displayedEditLogs.map(({ rec, stuName, logs }) => (
                <div key={`audit-${rec.id}`} className="bg-white/90 border border-amber-200 rounded-lg px-3 py-2 space-y-1">
                  <div className="font-semibold">
                    {rec.date} · {stuName} ({rec.shiftName})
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
