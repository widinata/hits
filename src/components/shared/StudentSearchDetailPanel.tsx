import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Building2,
  CheckCircle2,
  Edit3,
  ExternalLink,
  FileDown,
  FileSpreadsheet,
  IdCard,
  Lock,
  LockOpen,
  Mail,
  Phone,
  Search,
  Star,
  TrendingUp,
  UserCheck,
  X,
} from 'lucide-react';
import {
  downloadExcelWorkbook,
  downloadStudentHistoryPdf,
} from '../../lib/excelAndPdf';
import type { AppDatabaseState } from '../../data/seedData';
import {
  calculateAttendanceSummary,
  computeCompetencyAverages,
  deriveCheckOutStatusForRecord,
  evaluateStudentJournalAndLockoutState,
  evaluateStudentReadinessStatus,
  getEffectiveAttendanceStatus,
  matchesStudentSearchQuery,
  MAX_JOURNAL_UNLOCK_COUNT,
  sanitizeExternalHttpUrl,
} from '../../domain/rules';
import type { Student, User } from '../../domain/types';
import { PriorityLabel, StatusLabel } from './StatusLabel';
import { StudentReadinessName } from './StudentReadinessBadge';
import {
  compareTableValues,
  SortableTh,
  TableToolbar,
  type SortDirection,
} from './TableControls';
import { UserAvatar } from './UserAvatar';

type DetailTabId = 'identitas' | 'absensi' | 'jurnal' | 'perkembangan';
type QuickFilterId = 'all' | 'active_placement' | 'locked' | 'has_warning';

export interface StudentSearchDetailPanelProps {
  db: AppDatabaseState;
  students: Student[];
  today: string;
  heading?: string;
  subheading?: string;
  initialStudentId?: string | null;
  canEditUser?: boolean;
  onEditUser?: (user: User) => void;
  canUnlockJournal?: boolean;
  onUnlockJournal?: (studentId: string) => void;
  canInspectLocation?: boolean;
  onInspectLocation?: (locationId: string) => void;
  isReadOnlyArchive?: boolean;
}

export const StudentSearchDetailPanel: React.FC<StudentSearchDetailPanelProps> = ({
  db,
  students,
  today,
  heading = 'Pencarian & Detail Lengkap Siswa',
  subheading = 'Cari siswa berdasarkan Nama, NIS (kunci unik), Kelas, Jurusan, Tempat Praktik, atau Pembimbing untuk meninjau identitas, absensi, jurnal, dan perkembangannya.',
  initialStudentId = null,
  canEditUser = false,
  onEditUser,
  canUnlockJournal = false,
  onUnlockJournal,
  canInspectLocation = false,
  onInspectLocation,
  isReadOnlyArchive = false,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [quickFilter, setQuickFilter] = useState<QuickFilterId>('all');
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(
    initialStudentId ?? students[0]?.id ?? null
  );
  const [detailTab, setDetailTab] = useState<DetailTabId>('identitas');
  const [attTableQuery, setAttTableQuery] = useState('');
  const [attSort, setAttSort] = useState<{ key: string; dir: SortDirection }>({
    key: 'date',
    dir: 'desc',
  });
  const [obsTableQuery, setObsTableQuery] = useState('');
  const [obsSort, setObsSort] = useState<{ key: string; dir: SortDirection }>({
    key: 'date',
    dir: 'desc',
  });

  const userById = useMemo(() => new Map(db.users.map((u) => [u.id, u])), [db.users]);
  const teacherById = useMemo(() => new Map(db.teachers.map((t) => [t.id, t])), [db.teachers]);
  const locById = useMemo(
    () => new Map(db.practiceLocations.map((l) => [l.id, l])),
    [db.practiceLocations]
  );
  const adminById = useMemo(
    () => new Map(db.practiceAdmins.map((a) => [a.id, a])),
    [db.practiceAdmins]
  );

  const enrichedStudents = useMemo(() => {
    return students.map((stu) => {
      const user = userById.get(stu.userId) ?? null;
      const teacher = teacherById.get(stu.teacherId) ?? null;
      const activePlacement =
        db.placements.find((p) => p.studentId === stu.id && p.status === 'Aktif') ??
        db.placements.find((p) => p.studentId === stu.id) ??
        null;
      const location = activePlacement ? locById.get(activePlacement.locationId) ?? null : null;
      const practiceAdmin = activePlacement
        ? adminById.get(activePlacement.practiceAdminId) ?? null
        : null;

      const attendanceList = db.attendanceRecords
        .filter((a) => a.studentId === stu.id)
        .sort((a, b) => b.date.localeCompare(a.date));
      const attendanceSummary = calculateAttendanceSummary(attendanceList, {
        countLateAsPresent: db.settings.countLateAsPresent,
        excludeExcusedFromDenominator: db.settings.excludeExcusedFromDenominator,
        referenceDate: today,
      });

      const journals = db.dailyJournals
        .filter((j) => j.studentId === stu.id)
        .sort((a, b) => b.date.localeCompare(a.date));
      const journalIds = new Set(journals.map((j) => j.id));
      const reviews = db.journalReviews.filter((r) => journalIds.has(r.journalId));

      const attIds = new Set(attendanceList.map((a) => a.id));
      const validations = db.attendanceValidations.filter((v) => attIds.has(v.attendanceId));
      const competencyAvg = computeCompetencyAverages(validations);

      const leaveList = db.leaveRequests
        .filter((l) => l.studentId === stu.id)
        .sort((a, b) => b.targetDate.localeCompare(a.targetDate));

      const lockState = evaluateStudentJournalAndLockoutState({
        studentId: stu.id,
        today,
        attendanceRecords: attendanceList,
        dailyJournals: journals,
        journalReviews: reviews,
        leaveRequests: leaveList,
        practiceSchedules: db.schedules,
        placements: db.placements,
        student: stu,
        currentLocationId: activePlacement?.locationId ?? null,
        practiceLocations: db.practiceLocations,
      });

      const warnings = db.warnings
        .filter((w) => w.studentId === stu.id)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

      const visitObservations = db.teacherVisits
        .flatMap((v) =>
          (v.observations ?? [])
            .filter((o) => o.studentId === stu.id)
            .map((o) => ({
              visitId: v.id,
              visitDate: v.visitDate,
              teacherName: v.teacherName,
              locationName: v.locationName,
              ...o,
            }))
        )
        .sort((a, b) => b.visitDate.localeCompare(a.visitDate));

      const totalStars = reviews.reduce((acc, r) => acc + (r.starRating || 0), 0);

      const readiness = evaluateStudentReadinessStatus({
        student: stu,
        placements: db.placements,
        schedules: db.schedules,
        today,
        lockState,
      });

      return {
        student: stu,
        user,
        teacher,
        activePlacement,
        location,
        practiceAdmin,
        attendanceList,
        attendanceSummary,
        journals,
        reviews,
        validations,
        competencyAvg,
        lockState,
        readiness,
        warnings,
        openWarningsCount: warnings.filter((w) => w.status !== 'Resolved').length,
        leaveList,
        visitObservations,
        totalStars,
      };
    });
  }, [students, userById, teacherById, locById, adminById, db, today]);

  const filteredStudents = useMemo(() => {
    return enrichedStudents.filter((entry) => {
      if (quickFilter === 'active_placement' && entry.activePlacement?.status !== 'Aktif') {
        return false;
      }
      if (quickFilter === 'locked' && !entry.lockState.attendanceLocked) {
        return false;
      }
      if (quickFilter === 'has_warning' && entry.openWarningsCount === 0) {
        return false;
      }
      return matchesStudentSearchQuery(
        {
          name: entry.student.name,
          nis: entry.student.nis,
          className: entry.student.className,
          major: entry.student.major,
        },
        searchQuery,
        {
          email: entry.user?.email,
          phone: entry.user?.phone,
          locationName: entry.location?.name,
          division: entry.activePlacement?.assignedDivision,
          teacherName: entry.teacher?.name,
          adminName: entry.practiceAdmin?.name,
        }
      );
    });
  }, [enrichedStudents, quickFilter, searchQuery]);

  const selectedEntry = useMemo(() => {
    if (selectedStudentId) {
      const exact = filteredStudents.find((e) => e.student.id === selectedStudentId);
      if (exact) return exact;
      const globalMatch = enrichedStudents.find((e) => e.student.id === selectedStudentId);
      if (globalMatch && !searchQuery.trim() && quickFilter === 'all') return globalMatch;
    }
    return filteredStudents[0] ?? null;
  }, [filteredStudents, enrichedStudents, selectedStudentId, searchQuery, quickFilter]);

  const lockedCount = enrichedStudents.filter((e) => e.lockState.attendanceLocked).length;
  const warningStudentCount = enrichedStudents.filter((e) => e.openWarningsCount > 0).length;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#112238]">{heading}</h1>
          <p className="text-sm text-slate-600 mt-0.5">{subheading}</p>
        </div>
        <div className="text-xs font-mono text-slate-500 tabular-nums">
          Total cakupan: <strong className="text-[#112238]">{enrichedStudents.length}</strong> siswa
        </div>
      </div>

      {/* Search & Quick Filter Bar */}
      <section className="bg-white border border-[#E7E0D3] rounded-2xl p-4 space-y-3 shadow-xs">
        <div className="relative">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            id="student-search-input"
            type="text"
            role="searchbox"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Ketik Nama Siswa, NIS (kunci unik), Kelas, Jurusan, Tempat Praktik, Divisi, atau Guru Pembimbing..."
            className="w-full pl-10 pr-10 py-2.5 text-sm border border-[#D8CEBC] rounded-xl bg-[#FAF8F4]/60 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#C99A3B]"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Hapus kata kunci pencarian"
              className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: 'all', label: `Semua (${enrichedStudents.length})` },
              {
                id: 'active_placement',
                label: `Aktif Praktik (${enrichedStudents.filter((e) => e.activePlacement?.status === 'Aktif').length})`,
              },
              { id: 'locked', label: `Absen Terkunci (${lockedCount})` },
              { id: 'has_warning', label: `Ada Warning (${warningStudentCount})` },
            ] as Array<{ id: QuickFilterId; label: string }>
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setQuickFilter(f.id)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                quickFilter === f.id
                  ? 'bg-[#112238] text-[#F5DC93] border-[#112238]'
                  : 'bg-white text-slate-700 border-[#D8CEBC] hover:bg-[#FAF8F4]'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </section>

      {/* Main Split View: Results List + Full Student Detail */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left List */}
        <aside className="lg:col-span-4 bg-white border border-[#E7E0D3] rounded-2xl overflow-hidden shadow-xs">
          <div className="px-4 py-3 border-b border-[#E7E0D3] bg-[#FAF8F4] flex items-center justify-between text-xs">
            <span className="font-bold text-[#112238]">
              Hasil Pencarian ({filteredStudents.length})
            </span>
            <span className="text-slate-500">Pilih siswa</span>
          </div>

          {filteredStudents.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500 space-y-1">
              <p className="font-semibold text-slate-700">Siswa tidak ditemukan</p>
              <p>Coba ubah kata kunci pencarian atau pilih filter &quot;Semua&quot;.</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 max-h-[640px] overflow-y-auto">
              {filteredStudents.map((entry) => {
                const isSelected = selectedEntry?.student.id === entry.student.id;
                return (
                  <button
                    key={entry.student.id}
                    type="button"
                    onClick={() => {
                      setSelectedStudentId(entry.student.id);
                    }}
                    className={`w-full text-left p-3.5 transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#112238] text-white'
                        : 'hover:bg-[#FAF8F4] text-slate-800'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <UserAvatar
                        name={entry.student.name}
                        avatarUrl={entry.user?.avatarUrl}
                        size="sm"
                        variant={isSelected ? 'dark' : 'light'}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-sm leading-snug">
                          <StudentReadinessName
                            name={entry.student.name}
                            status={entry.readiness.status}
                            label={entry.readiness.label}
                            detail={entry.readiness.detail}
                            darkSurface={isSelected}
                            compact
                          />
                        </div>
                        <div
                          className={`text-[11px] font-mono truncate ${
                            isSelected ? 'text-[#F2D58B]' : 'text-slate-500'
                          }`}
                        >
                          NIS: {entry.student.nis} · {entry.student.className}
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 mt-1.5 text-[11px]">
                          <span
                            className={`px-1.5 py-0.5 rounded font-mono font-semibold ${
                              isSelected
                                ? 'bg-white/15 text-[#F5DC93]'
                                : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                            }`}
                          >
                            Hadir {entry.attendanceSummary.attendancePercentage}%
                          </span>
                          <span
                            className={`px-1.5 py-0.5 rounded font-mono font-semibold ${
                              isSelected
                                ? 'bg-white/15 text-white'
                                : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {entry.journals.length} Jurnal
                          </span>
                          {entry.lockState.attendanceLocked && (
                            <span
                              className={`px-1.5 py-0.5 rounded font-semibold ${
                                isSelected
                                  ? 'bg-rose-500/30 text-rose-100'
                                  : 'bg-rose-50 text-rose-700 border border-rose-200'
                              }`}
                            >
                              Terkunci
                            </span>
                          )}
                          {entry.openWarningsCount > 0 && (
                            <span
                              className={`px-1.5 py-0.5 rounded font-semibold ${
                                isSelected
                                  ? 'bg-amber-400/25 text-amber-100'
                                  : 'bg-amber-50 text-amber-800 border border-amber-200'
                              }`}
                            >
                              {entry.openWarningsCount} Warning
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </aside>

        {/* Right Detail Panel */}
        <section className="lg:col-span-8 bg-white border border-[#E7E0D3] rounded-2xl overflow-hidden shadow-xs min-w-0">
          {!selectedEntry ? (
            <div className="p-10 text-center text-sm text-slate-500">
              Pilih salah satu siswa dari daftar di sebelah kiri untuk melihat detail identitas, absensi, jurnal, dan perkembangannya.
            </div>
          ) : (
            <div>
              {/* Student Hero Header */}
              <div className="p-5 sm:p-6 bg-[#112238] text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-4 min-w-0">
                  <UserAvatar
                    name={selectedEntry.student.name}
                    avatarUrl={selectedEntry.user?.avatarUrl}
                    size="lg"
                    variant="dark"
                  />
                  <div className="min-w-0 space-y-1">
                    <h2 className="text-lg font-bold truncate">{selectedEntry.student.name}</h2>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#E6C77A] font-mono">
                      <span>NIS (Kunci Unik): {selectedEntry.student.nis}</span>
                    </div>
                    <div className="text-xs text-slate-300">
                      {selectedEntry.student.className} · {selectedEntry.student.major}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {canUnlockJournal &&
                    selectedEntry.lockState.attendanceLocked &&
                    onUnlockJournal &&
                    selectedEntry.lockState.remainingUnlockChances > 0 && (
                      <button
                        type="button"
                        disabled={isReadOnlyArchive}
                        onClick={() => onUnlockJournal(selectedEntry.student.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-amber-400 text-[#112238] hover:bg-amber-300 disabled:opacity-50 cursor-pointer"
                      >
                        <LockOpen className="w-3.5 h-3.5" aria-hidden="true" />
                        Buka Kunci ({selectedEntry.lockState.remainingUnlockChances}x)
                      </button>
                    )}
                  {canEditUser && selectedEntry.user && onEditUser && (
                    <button
                      type="button"
                      disabled={isReadOnlyArchive}
                      onClick={() => onEditUser(selectedEntry.user!)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-[#1C3557] text-[#F5DC93] border border-[#C99A3B]/50 hover:bg-[#24436E] disabled:opacity-50 cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                      Edit Data Siswa
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      const stu = selectedEntry.student;
                      downloadExcelWorkbook(`riwayat-siswa-${stu.nis}.xlsx`, [
                        {
                          name: 'Ringkasan',
                          headers: ['NIS (Kunci Unik)', 'Nama', 'Kelas', 'Jurusan', 'Tempat Praktik', 'Guru Pembimbing', 'Admin Industri', 'Hadir', 'Terlambat', 'Izin', 'Sakit', 'Alpa', '% Hadir', 'Rata Nilai', 'Total Bintang'],
                          rows: [[
                            stu.nis,
                            stu.name,
                            stu.className,
                            stu.major,
                            selectedEntry.location?.name ?? '-',
                            selectedEntry.teacher?.name ?? '-',
                            selectedEntry.practiceAdmin?.name ?? '-',
                            selectedEntry.attendanceSummary.hadir,
                            selectedEntry.attendanceSummary.terlambat,
                            selectedEntry.attendanceSummary.izin,
                            selectedEntry.attendanceSummary.sakit,
                            selectedEntry.attendanceSummary.alpa,
                            `${selectedEntry.attendanceSummary.attendancePercentage}%`,
                            selectedEntry.competencyAvg.count > 0 ? selectedEntry.competencyAvg.overall : '',
                            selectedEntry.totalStars,
                          ]],
                        },
                        {
                          name: 'Absensi',
                          headers: ['Tanggal', 'Shift', 'Peran Tugas', 'Masuk', 'Pulang', 'Status', 'Validasi'],
                          rows: selectedEntry.attendanceList.map((a) => [
                            a.date,
                            a.shiftName,
                            a.taskRole,
                            a.checkInTime ?? '',
                            a.checkOutTime ?? '',
                            getEffectiveAttendanceStatus(a, today),
                            a.validationStatus,
                          ]),
                        },
                        {
                          name: 'Jurnal',
                          headers: ['Tanggal', 'Periode', 'Kompetensi', 'Kegiatan', 'Hasil', 'Status'],
                          rows: selectedEntry.journals.map((j) => [
                            j.date,
                            j.periodStartDate && j.periodEndDate
                              ? `${j.periodStartDate} s/d ${j.periodEndDate}`
                              : j.date,
                            j.competency,
                            j.activities,
                            j.outcomes,
                            j.status,
                          ]),
                        },
                        {
                          name: 'Nilai',
                          headers: ['Tanggal', 'Sikap', 'Disiplin', 'Keterampilan', 'Inisiatif', 'Rata-rata', 'Catatan'],
                          rows: selectedEntry.validations.map((v) => [
                            v.validatedAt.slice(0, 10),
                            v.scores.sikap,
                            v.scores.disiplin,
                            v.scores.keterampilan,
                            v.scores.inisiatif,
                            Number(((v.scores.sikap + v.scores.disiplin + v.scores.keterampilan + v.scores.inisiatif) / 4).toFixed(2)),
                            v.notes,
                          ]),
                        },
                      ]);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-emerald-600 text-white hover:bg-emerald-500 cursor-pointer"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
                    Excel (.xlsx)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      downloadStudentHistoryPdf({
                        student: selectedEntry.student,
                        placement: selectedEntry.activePlacement,
                        location: selectedEntry.location,
                        teacher: selectedEntry.teacher,
                        adminName: selectedEntry.practiceAdmin?.name ?? null,
                        attendanceRecords: selectedEntry.attendanceList,
                        journals: selectedEntry.journals,
                        validations: selectedEntry.validations,
                        reviews: selectedEntry.reviews,
                        warnings: selectedEntry.warnings,
                      });
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-rose-600 text-white hover:bg-rose-500 cursor-pointer"
                  >
                    <FileDown className="w-3.5 h-3.5" aria-hidden="true" />
                    PDF Riwayat
                  </button>
                </div>
              </div>

              {/* Quick KPI Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 border-b border-[#E7E0D3] bg-[#FAF8F4] divide-x divide-y sm:divide-y-0 divide-[#E7E0D3]">
                <div className="p-3.5">
                  <div className="text-[11px] font-medium text-slate-500">Kehadiran</div>
                  <div className="text-lg font-bold font-mono text-[#112238] tabular-nums">
                    {selectedEntry.attendanceSummary.attendancePercentage}%
                  </div>
                  <div className="text-[11px] text-slate-600">
                    {selectedEntry.attendanceSummary.hadir}H · {selectedEntry.attendanceSummary.terlambat}T · {selectedEntry.attendanceSummary.alpa}A
                  </div>
                </div>
                <div className="p-3.5">
                  <div className="text-[11px] font-medium text-slate-500">Jurnal 5 Hari</div>
                  <div className="text-lg font-bold font-mono text-[#112238] tabular-nums">
                    {selectedEntry.journals.length}
                  </div>
                  <div className="text-[11px] text-slate-600 flex items-center gap-1">
                    <Star className="w-3 h-3 text-amber-500 fill-amber-400" aria-hidden="true" />
                    {selectedEntry.totalStars} bintang total
                  </div>
                </div>
                <div className="p-3.5">
                  <div className="text-[11px] font-medium text-slate-500">Nilai Kompetensi</div>
                  <div className="text-lg font-bold font-mono text-[#112238] tabular-nums">
                    {selectedEntry.competencyAvg.overall > 0
                      ? `${selectedEntry.competencyAvg.overall}/5`
                      : '—'}
                  </div>
                  <div className="text-[11px] text-slate-600">
                    {selectedEntry.validations.length} validasi industri
                  </div>
                </div>
                <div className="p-3.5">
                  <div className="text-[11px] font-medium text-slate-500">Status Akses &amp; Warning</div>
                  <div
                    className={`text-sm font-bold mt-1 flex items-center gap-1 ${
                      selectedEntry.lockState.attendanceLocked
                        ? 'text-rose-700'
                        : 'text-emerald-700'
                    }`}
                  >
                    {selectedEntry.lockState.attendanceLocked ? (
                      <>
                        <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                        Terkunci
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        Normal
                      </>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-600">
                    {selectedEntry.openWarningsCount} warning aktif
                  </div>
                </div>
              </div>

              {/* Detail Sub-Tabs */}
              <div className="px-4 sm:px-5 pt-3 border-b border-[#E7E0D3] flex items-center gap-1 overflow-x-auto">
                {(
                  [
                    { id: 'identitas', label: 'Identitas & Lokasi', icon: IdCard },
                    { id: 'absensi', label: `Absensi (${selectedEntry.attendanceList.length})`, icon: UserCheck },
                    { id: 'jurnal', label: `Jurnal 5 Hari (${selectedEntry.journals.length})`, icon: BookOpen },
                    { id: 'perkembangan', label: 'Perkembangan & Warning', icon: TrendingUp },
                  ] as Array<{
                    id: DetailTabId;
                    label: string;
                    icon: React.ComponentType<{ className?: string }>;
                  }>
                ).map((tab) => {
                  const Icon = tab.icon;
                  const active = detailTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setDetailTab(tab.id)}
                      className={`inline-flex items-center gap-1.5 px-3 py-2.5 text-xs font-semibold border-b-2 whitespace-nowrap transition-colors cursor-pointer ${
                        active
                          ? 'border-[#C99A3B] text-[#112238]'
                          : 'border-transparent text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              {/* Detail Content */}
              <div className="p-5 space-y-4">
                {detailTab === 'identitas' && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                      <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-2.5">
                        <h3 className="font-bold text-[#112238] text-sm">Data Identitas Siswa</h3>
                        <dl className="space-y-2">
                          <div className="flex justify-between gap-2">
                            <dt className="text-slate-500">NIS (Kunci Unik)</dt>
                            <dd className="font-mono font-semibold text-slate-900">
                              {selectedEntry.student.nis}
                            </dd>
                          </div>
                          <div className="flex justify-between gap-2">
                            <dt className="text-slate-500">Kelas</dt>
                            <dd className="font-semibold text-slate-900">
                              {selectedEntry.student.className}
                            </dd>
                          </div>
                          <div className="flex justify-between gap-2">
                            <dt className="text-slate-500">Jurusan</dt>
                            <dd className="font-semibold text-slate-900 text-right">
                              {selectedEntry.student.major}
                            </dd>
                          </div>
                          <div className="flex justify-between gap-2">
                            <dt className="text-slate-500">Status Akun</dt>
                            <dd>{selectedEntry.user ? <StatusLabel value={selectedEntry.user.status} /> : '—'}</dd>
                          </div>
                          <div className="pt-2 border-t border-slate-200 space-y-1.5">
                            <div className="flex items-center gap-2 text-slate-700">
                              <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                              <span className="truncate">{selectedEntry.user?.email ?? '—'}</span>
                            </div>
                            <div className="flex items-center gap-2 text-slate-700">
                              <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                              <span className="font-mono">{selectedEntry.user?.phone ?? '—'}</span>
                            </div>
                            {[
                              { label: 'Instagram', url: selectedEntry.user?.instagramUrl },
                              { label: 'TikTok', url: selectedEntry.user?.tiktokUrl },
                              { label: 'LinkedIn', url: selectedEntry.user?.linkedinUrl },
                              { label: 'Lainnya', url: selectedEntry.user?.otherSocialUrl },
                            ].some((s) => s.url?.trim()) && (
                              <div className="flex flex-wrap gap-1.5 pt-1">
                                {[
                                  { label: 'IG', url: selectedEntry.user?.instagramUrl },
                                  { label: 'TikTok', url: selectedEntry.user?.tiktokUrl },
                                  { label: 'LinkedIn', url: selectedEntry.user?.linkedinUrl },
                                  { label: 'Lainnya', url: selectedEntry.user?.otherSocialUrl },
                                ]
                                  .filter((s): s is { label: string; url: string } => Boolean(s.url?.trim()))
                                  .map((s) => (
                                    <a
                                      key={s.label}
                                      href={s.url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-sky-50 border border-sky-200 text-[11px] font-medium text-sky-900 hover:underline"
                                    >
                                      {s.label}
                                      <ExternalLink className="w-2.5 h-2.5" aria-hidden="true" />
                                    </a>
                                  ))}
                              </div>
                            )}
                          </div>
                        </dl>
                      </div>

                      <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="font-bold text-[#112238] text-sm">Penempatan &amp; Pembimbing</h3>
                          {canInspectLocation && selectedEntry.location && onInspectLocation && (
                            <button
                              type="button"
                              onClick={() => onInspectLocation(selectedEntry.location!.id)}
                              className="text-[11px] font-semibold text-blue-700 hover:underline cursor-pointer"
                            >
                              Detail Lokasi
                            </button>
                          )}
                        </div>
                        <dl className="space-y-2">
                          <div className="flex justify-between gap-2">
                            <dt className="text-slate-500">Tempat Praktik</dt>
                            <dd className="font-semibold text-slate-900 text-right flex items-center gap-1 justify-end">
                              <Building2 className="w-3.5 h-3.5 text-[#B6862C] shrink-0" aria-hidden="true" />
                              <span>{selectedEntry.location?.name ?? 'Belum ditempatkan'}</span>
                            </dd>
                          </div>
                          <div className="flex justify-between gap-2">
                            <dt className="text-slate-500">Status Penempatan</dt>
                            <dd>
                              {selectedEntry.activePlacement ? (
                                <StatusLabel value={selectedEntry.activePlacement.status} />
                              ) : (
                                '—'
                              )}
                            </dd>
                          </div>
                          <div className="flex justify-between gap-2">
                            <dt className="text-slate-500">Divisi / Peran</dt>
                            <dd className="font-semibold text-slate-900 text-right">
                              {selectedEntry.activePlacement?.assignedDivision ?? 'Belum ditentukan'}
                            </dd>
                          </div>
                          <div className="flex justify-between gap-2">
                            <dt className="text-slate-500">Shift &amp; Jam</dt>
                            <dd className="font-mono text-slate-900 text-right">
                              {selectedEntry.activePlacement
                                ? `${selectedEntry.activePlacement.shiftName} (${selectedEntry.activePlacement.checkInStart}–${selectedEntry.activePlacement.checkOutEnd})`
                                : '—'}
                            </dd>
                          </div>
                          <div className="flex justify-between gap-2">
                            <dt className="text-slate-500">Periode</dt>
                            <dd className="font-mono text-slate-900 text-right">
                              {selectedEntry.activePlacement
                                ? `${selectedEntry.activePlacement.startDate} s.d. ${selectedEntry.activePlacement.endDate}`
                                : '—'}
                            </dd>
                          </div>
                          <div className="pt-2 border-t border-slate-200 space-y-1.5">
                            <div className="flex justify-between gap-2">
                              <dt className="text-slate-500">Guru Pembimbing</dt>
                              <dd className="font-semibold text-slate-900 text-right">
                                {selectedEntry.teacher?.name ?? '—'}
                              </dd>
                            </div>
                            <div className="flex justify-between gap-2">
                              <dt className="text-slate-500">Admin Industri</dt>
                              <dd className="font-semibold text-slate-900 text-right">
                                {selectedEntry.practiceAdmin?.name ?? '—'}
                              </dd>
                            </div>
                          </div>
                        </dl>
                      </div>
                    </div>
                  </div>
                )}

                {detailTab === 'absensi' && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 text-center text-xs">
                      {[
                        { label: 'Hadir', value: selectedEntry.attendanceSummary.hadir, tone: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
                        { label: 'Terlambat', value: selectedEntry.attendanceSummary.terlambat, tone: 'bg-amber-50 text-amber-800 border-amber-200' },
                        { label: 'Izin', value: selectedEntry.attendanceSummary.izin, tone: 'bg-sky-50 text-sky-800 border-sky-200' },
                        { label: 'Sakit', value: selectedEntry.attendanceSummary.sakit, tone: 'bg-indigo-50 text-indigo-800 border-indigo-200' },
                        { label: 'Alpa', value: selectedEntry.attendanceSummary.alpa, tone: 'bg-rose-50 text-rose-800 border-rose-200' },
                        { label: 'Tugas Luar', value: selectedEntry.attendanceList.filter((a) => a.attendanceType === 'tugas_luar').length, tone: 'bg-slate-100 text-slate-800 border-slate-300' },
                      ].map((s) => (
                        <div key={s.label} className={`rounded-xl border py-2.5 px-2 ${s.tone}`}>
                          <div className="text-base font-bold font-mono tabular-nums">{s.value}</div>
                          <div className="text-[11px] font-medium">{s.label}</div>
                        </div>
                      ))}
                    </div>

                    {selectedEntry.attendanceList.length === 0 ? (
                      <div className="p-6 text-center text-xs text-slate-500 border border-dashed border-slate-300 rounded-xl">
                        Belum ada catatan absensi untuk siswa ini.
                      </div>
                    ) : (() => {
                      const q = attTableQuery.trim().toLowerCase();
                      const toggleAttSort = (key: string) =>
                        setAttSort((prev) =>
                          prev.key === key
                            ? { key, dir: prev.dir === 'asc' ? 'desc' : 'asc' }
                            : { key, dir: 'asc' }
                        );
                      const rows = selectedEntry.attendanceList
                        .filter((rec) => {
                          if (!q) return true;
                          const eff = getEffectiveAttendanceStatus(rec, today);
                          const val = selectedEntry.validations.find(
                            (v) => v.attendanceId === rec.id
                          );
                          return [
                            rec.date,
                            rec.taskRole,
                            rec.shiftName,
                            rec.externalTaskDetail,
                            rec.checkInTime,
                            rec.checkOutTime,
                            eff,
                            rec.validationStatus,
                            val?.teacherVerdict,
                          ]
                            .filter(Boolean)
                            .join(' ')
                            .toLowerCase()
                            .includes(q);
                        })
                        .sort((a, b) => {
                          const getVal = (rec: typeof a) => {
                            switch (attSort.key) {
                              case 'role':
                                return rec.taskRole ?? '';
                              case 'time':
                                return rec.checkInTime ?? '';
                              case 'status':
                                return getEffectiveAttendanceStatus(rec, today);
                              case 'validation':
                                return rec.validationStatus ?? '';
                              case 'date':
                              default:
                                return rec.date;
                            }
                          };
                          return compareTableValues(getVal(a), getVal(b), attSort.dir);
                        });
                      return (
                        <div className="border border-slate-200 rounded-xl overflow-hidden">
                          <TableToolbar
                            compact
                            searchQuery={attTableQuery}
                            onSearchChange={setAttTableQuery}
                            sortKey={attSort.key}
                            sortDir={attSort.dir}
                            sortOptions={[
                              { key: 'date', label: 'Tanggal' },
                              { key: 'role', label: 'Shift / Peran' },
                              { key: 'time', label: 'Jam Datang' },
                              { key: 'status', label: 'Status' },
                              { key: 'validation', label: 'Validasi' },
                            ]}
                            onSortKeyChange={(key) => setAttSort((p) => ({ ...p, key }))}
                            onToggleSortDir={() =>
                              setAttSort((p) => ({
                                ...p,
                                dir: p.dir === 'asc' ? 'desc' : 'asc',
                              }))
                            }
                            filteredCount={rows.length}
                            totalCount={selectedEntry.attendanceList.length}
                            placeholder="Cari tanggal, shift, peran, status..."
                            onReset={() => {
                              setAttTableQuery('');
                              setAttSort({ key: 'date', dir: 'desc' });
                            }}
                          />
                          <div className="overflow-x-auto">
                            <table className="w-full text-left border-collapse text-xs">
                              <thead>
                                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                                  <th className="py-2.5 px-3 w-10 text-center">No</th>
                                  <SortableTh
                                    label="Tanggal"
                                    sortKey="date"
                                    activeSortKey={attSort.key}
                                    sortDir={attSort.dir}
                                    onSort={toggleAttSort}
                                    className="py-2.5 px-3"
                                  />
                                  <SortableTh
                                    label="Shift / Peran"
                                    sortKey="role"
                                    activeSortKey={attSort.key}
                                    sortDir={attSort.dir}
                                    onSort={toggleAttSort}
                                    className="py-2.5 px-3"
                                  />
                                  <SortableTh
                                    label="Datang / Pulang"
                                    sortKey="time"
                                    activeSortKey={attSort.key}
                                    sortDir={attSort.dir}
                                    onSort={toggleAttSort}
                                    className="py-2.5 px-3"
                                  />
                                  <SortableTh
                                    label="Status"
                                    sortKey="status"
                                    activeSortKey={attSort.key}
                                    sortDir={attSort.dir}
                                    onSort={toggleAttSort}
                                    className="py-2.5 px-3"
                                  />
                                  <SortableTh
                                    label="Validasi"
                                    sortKey="validation"
                                    activeSortKey={attSort.key}
                                    sortDir={attSort.dir}
                                    onSort={toggleAttSort}
                                    className="py-2.5 px-3"
                                  />
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-100">
                                {rows.length === 0 ? (
                                  <tr>
                                    <td colSpan={6} className="py-5 px-3 text-center text-slate-500">
                                      Tidak ada catatan absensi yang sesuai pencarian.
                                    </td>
                                  </tr>
                                ) : (
                                  rows.map((rec, idx) => {
                                    const effStatus = getEffectiveAttendanceStatus(rec, today);
                                    const matchedSchedule =
                                      db.schedules.find(
                                        (sch) => sch.studentId === rec.studentId && sch.date === rec.date
                                      ) ?? null;
                                    const checkOutState = deriveCheckOutStatusForRecord(rec, matchedSchedule);
                                    const val = selectedEntry.validations.find(
                                      (v) => v.attendanceId === rec.id
                                    );
                                    return (
                                      <tr key={rec.id} className="hover:bg-slate-50">
                                        <td className="py-2.5 px-3 text-center font-mono tabular-nums text-slate-500">
                                          {idx + 1}
                                        </td>
                                        <td className="py-2.5 px-3 font-mono whitespace-nowrap">
                                          {rec.date}
                                        </td>
                                        <td className="py-2.5 px-3">
                                          <div className="font-semibold text-slate-900">
                                            {rec.taskRole}
                                          </div>
                                          <div className="text-[11px] text-slate-500">
                                            {rec.attendanceType === 'tugas_luar'
                                              ? `Tugas Luar${rec.externalTaskDetail ? ` · ${rec.externalTaskDetail}` : ''}`
                                              : rec.shiftName}
                                          </div>
                                        </td>
                                        <td className="py-2.5 px-3 font-mono whitespace-nowrap">
                                          <div>
                                            {rec.checkInTime ?? '—'} → {rec.checkOutTime ?? '—'}
                                          </div>
                                          {checkOutState && (
                                            <div className="text-[10px] text-slate-500">
                                              {checkOutState}
                                            </div>
                                          )}
                                        </td>
                                        <td className="py-2.5 px-3">
                                          <StatusLabel value={effStatus} />
                                        </td>
                                        <td className="py-2.5 px-3">
                                          <div>{rec.validationStatus}</div>
                                          {val?.teacherVerdict && (
                                            <div className="text-[10px] text-emerald-700 font-semibold">
                                              Guru: {val.teacherVerdict}
                                            </div>
                                          )}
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

                    {selectedEntry.leaveList.length > 0 && (
                      <div className="space-y-2 pt-2 border-t border-slate-100">
                        <h4 className="text-xs font-bold text-[#112238]">
                          Riwayat Pengajuan Izin &amp; Sakit ({selectedEntry.leaveList.length})
                        </h4>
                        <div className="space-y-2">
                          {selectedEntry.leaveList.map((req) => {
                            const safeUrl = sanitizeExternalHttpUrl(req.attachmentUrl ?? '').normalized;
                            return (
                              <div
                                key={req.id}
                                className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                              >
                                <div>
                                  <div className="font-semibold text-slate-900">
                                    {req.kind === 'sakit' ? 'Sakit' : 'Izin'} · {req.targetDate} ({req.durationDays} hari)
                                  </div>
                                  <div className="text-slate-600">{req.reason}</div>
                                  {safeUrl && (
                                    <a
                                      href={safeUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1 text-blue-700 font-semibold hover:underline mt-1"
                                    >
                                      <ExternalLink className="w-3 h-3" aria-hidden="true" />
                                      Buka Lampiran (Drive/Sosmed)
                                    </a>
                                  )}
                                </div>
                                <StatusLabel value={req.status} />
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {detailTab === 'jurnal' && (
                  <div className="space-y-4">
                    <div
                      className={`p-3.5 rounded-xl border text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                        selectedEntry.lockState.attendanceLocked
                          ? 'bg-rose-50 border-rose-200 text-rose-950'
                          : 'bg-emerald-50 border-emerald-200 text-emerald-950'
                      }`}
                    >
                      <div>
                        <p className="font-bold">
                          {selectedEntry.lockState.attendanceLocked
                            ? 'Absensi Siswa Sedang Terkunci (Kewajiban Jurnal 5 Hari)'
                            : 'Siklus Jurnal 5 Hari Dalam Kondisi Baik'}
                        </p>
                        <p className="mt-0.5">
                          {selectedEntry.lockState.lockReasons.length > 0
                            ? selectedEntry.lockState.lockReasons.join(' ')
                            : `Kuota buka kunci sementara terpakai ${selectedEntry.lockState.journalUnlockCount}/${MAX_JOURNAL_UNLOCK_COUNT} kali.`}
                        </p>
                      </div>
                      {canUnlockJournal &&
                        selectedEntry.lockState.attendanceLocked &&
                        selectedEntry.lockState.remainingUnlockChances > 0 &&
                        onUnlockJournal && (
                          <button
                            type="button"
                            disabled={isReadOnlyArchive}
                            onClick={() => onUnlockJournal(selectedEntry.student.id)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-700 text-white font-semibold hover:bg-rose-800 shrink-0 disabled:opacity-50 cursor-pointer"
                          >
                            <LockOpen className="w-3.5 h-3.5" aria-hidden="true" />
                            Buka Kunci Absensi ({selectedEntry.lockState.remainingUnlockChances}x sisa)
                          </button>
                        )}
                    </div>

                    {selectedEntry.journals.length === 0 ? (
                      <div className="p-6 text-center text-xs text-slate-500 border border-dashed border-slate-300 rounded-xl">
                        Siswa belum pernah mengisi jurnal praktik 5 hari.
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {selectedEntry.journals.map((j) => {
                          const jReviews = selectedEntry.reviews.filter((r) => r.journalId === j.id);
                          const safeUrl = sanitizeExternalHttpUrl(j.evidenceUrl ?? '').normalized;
                          return (
                            <article
                              key={j.id}
                              className="p-4 rounded-xl border border-slate-200 bg-white space-y-2 text-xs"
                            >
                              <div className="flex flex-wrap items-start justify-between gap-2">
                                <div>
                                  <h4 className="font-bold text-slate-900 text-sm">
                                    {j.competency}
                                  </h4>
                                  <div className="text-[11px] font-mono text-slate-500 mt-0.5">
                                    Periode 5 Hari: {j.periodStartDate ?? j.date} s.d.{' '}
                                    {j.periodEndDate ?? j.date}
                                  </div>
                                </div>
                                <StatusLabel value={j.status} />
                              </div>
                              <p className="text-slate-700 leading-relaxed">{j.activities}</p>
                              <div className="text-[11px] text-slate-600 space-y-0.5">
                                <div>
                                  <strong>Hasil:</strong> {j.outcomes}
                                </div>
                                <div>
                                  <strong>Kendala &amp; Solusi:</strong> {j.obstacles} → {j.solutions}
                                </div>
                                <div>
                                  <strong>Refleksi:</strong> {j.reflection}
                                </div>
                              </div>
                              {safeUrl && (
                                <a
                                  href={safeUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1.5 text-blue-700 font-semibold hover:underline"
                                >
                                  <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                                  Buka Bukti Foto (Drive/Sosmed)
                                </a>
                              )}
                              {jReviews.length > 0 && (
                                <div className="pt-2 border-t border-slate-100 space-y-1.5">
                                  {jReviews.map((r) => (
                                    <div
                                      key={r.id}
                                      className="rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 flex flex-wrap items-center justify-between gap-2"
                                    >
                                      <div>
                                        <span className="font-semibold text-slate-900">
                                          {r.reviewerName}
                                        </span>{' '}
                                        <span className="text-slate-500">({r.verdict}):</span>{' '}
                                        <span className="text-slate-700">{r.comment}</span>
                                      </div>
                                      <span className="font-mono font-bold text-amber-600 inline-flex items-center gap-1">
                                        <Star className="w-3 h-3 fill-amber-400 text-amber-500" aria-hidden="true" />
                                        {r.starRating}/5
                                      </span>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </article>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {detailTab === 'perkembangan' && (
                  <div className="space-y-5 text-xs">
                    {/* 4-Dimension Competency Bars */}
                    <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-3">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                        <h3 className="text-sm font-bold text-[#112238]">
                          Rata-Rata Kompetensi Validasi Industri
                        </h3>
                        <span className="font-mono font-bold text-[#112238] whitespace-nowrap">
                          Skor Keseluruhan:{' '}
                          {selectedEntry.competencyAvg.overall > 0
                            ? `${selectedEntry.competencyAvg.overall} / 5`
                            : 'Belum ada nilai'}
                        </span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {[
                          { label: 'Sikap Kerja', val: selectedEntry.competencyAvg.sikap },
                          { label: 'Kedisiplinan', val: selectedEntry.competencyAvg.disiplin },
                          { label: 'Keterampilan Teknis', val: selectedEntry.competencyAvg.keterampilan },
                          { label: 'Inisiatif & Belajar', val: selectedEntry.competencyAvg.inisiatif },
                        ].map((dim) => (
                          <div key={dim.label} className="space-y-1">
                            <div className="flex justify-between font-semibold text-slate-700">
                              <span>{dim.label}</span>
                              <span className="font-mono tabular-nums">
                                {dim.val > 0 ? `${dim.val}/5` : '—'}
                              </span>
                            </div>
                            <div className="h-2 rounded-full bg-slate-200 overflow-hidden">
                              <div
                                className="h-full rounded-full bg-[#112238]"
                                style={{ width: `${Math.min(100, (dim.val / 5) * 100)}%` }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Teacher Visit Observations */}
                    <div className="space-y-2">
                      <h3 className="text-sm font-bold text-[#112238]">
                        Observasi Kunjungan Guru ({selectedEntry.visitObservations.length})
                      </h3>
                      {selectedEntry.visitObservations.length === 0 ? (
                        <div className="p-4 border border-dashed border-slate-300 rounded-xl text-slate-500 text-center">
                          Belum ada nilai observasi kunjungan guru untuk siswa ini.
                        </div>
                      ) : (() => {
                        const q = obsTableQuery.trim().toLowerCase();
                        const toggleObsSort = (key: string) =>
                          setObsSort((prev) =>
                            prev.key === key
                              ? { key, dir: prev.dir === 'asc' ? 'desc' : 'asc' }
                              : { key, dir: 'asc' }
                          );
                        const rows = selectedEntry.visitObservations
                          .filter((obs) => {
                            if (!q) return true;
                            return [obs.visitDate, obs.teacherName, obs.locationName, obs.note]
                              .filter(Boolean)
                              .join(' ')
                              .toLowerCase()
                              .includes(q);
                          })
                          .sort((a, b) => {
                            const getVal = (obs: typeof a) => {
                              switch (obsSort.key) {
                                case 'discipline':
                                  return obs.disciplineScore;
                                case 'attitude':
                                  return obs.workAttitudeEthicsScore;
                                case 'initiative':
                                  return obs.initiativeLearningScore;
                                case 'competency':
                                  return obs.competencyPerformanceScore;
                                case 'note':
                                  return obs.note ?? '';
                                case 'date':
                                default:
                                  return obs.visitDate;
                              }
                            };
                            return compareTableValues(getVal(a), getVal(b), obsSort.dir);
                          });
                        return (
                          <div className="border border-slate-200 rounded-xl overflow-hidden">
                            <TableToolbar
                              compact
                              searchQuery={obsTableQuery}
                              onSearchChange={setObsTableQuery}
                              sortKey={obsSort.key}
                              sortDir={obsSort.dir}
                              sortOptions={[
                                { key: 'date', label: 'Tanggal' },
                                { key: 'discipline', label: 'Disiplin' },
                                { key: 'attitude', label: 'Sikap & Etika' },
                                { key: 'initiative', label: 'Inisiatif' },
                                { key: 'competency', label: 'Kompetensi' },
                                { key: 'note', label: 'Catatan' },
                              ]}
                              onSortKeyChange={(key) => setObsSort((p) => ({ ...p, key }))}
                              onToggleSortDir={() =>
                                setObsSort((p) => ({
                                  ...p,
                                  dir: p.dir === 'asc' ? 'desc' : 'asc',
                                }))
                              }
                              filteredCount={rows.length}
                              totalCount={selectedEntry.visitObservations.length}
                              placeholder="Cari tanggal, guru, lokasi, catatan..."
                              onReset={() => {
                                setObsTableQuery('');
                                setObsSort({ key: 'date', dir: 'desc' });
                              }}
                            />
                            <div className="overflow-x-auto">
                              <table className="w-full text-left border-collapse">
                                <thead>
                                  <tr className="bg-slate-50 border-b border-slate-200 font-semibold text-slate-600">
                                    <th className="py-2 px-3 w-10 text-center">No</th>
                                    <SortableTh
                                      label="Tanggal & Guru"
                                      sortKey="date"
                                      activeSortKey={obsSort.key}
                                      sortDir={obsSort.dir}
                                      onSort={toggleObsSort}
                                      className="py-2 px-3"
                                    />
                                    <SortableTh
                                      label="Disiplin"
                                      sortKey="discipline"
                                      activeSortKey={obsSort.key}
                                      sortDir={obsSort.dir}
                                      onSort={toggleObsSort}
                                      align="center"
                                      className="py-2 px-3"
                                    />
                                    <SortableTh
                                      label="Sikap & Etika"
                                      sortKey="attitude"
                                      activeSortKey={obsSort.key}
                                      sortDir={obsSort.dir}
                                      onSort={toggleObsSort}
                                      align="center"
                                      className="py-2 px-3"
                                    />
                                    <SortableTh
                                      label="Inisiatif"
                                      sortKey="initiative"
                                      activeSortKey={obsSort.key}
                                      sortDir={obsSort.dir}
                                      onSort={toggleObsSort}
                                      align="center"
                                      className="py-2 px-3"
                                    />
                                    <SortableTh
                                      label="Kompetensi"
                                      sortKey="competency"
                                      activeSortKey={obsSort.key}
                                      sortDir={obsSort.dir}
                                      onSort={toggleObsSort}
                                      align="center"
                                      className="py-2 px-3"
                                    />
                                    <SortableTh
                                      label="Catatan"
                                      sortKey="note"
                                      activeSortKey={obsSort.key}
                                      sortDir={obsSort.dir}
                                      onSort={toggleObsSort}
                                      className="py-2 px-3"
                                    />
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                  {rows.length === 0 ? (
                                    <tr>
                                      <td colSpan={7} className="py-4 px-3 text-center text-slate-500">
                                        Tidak ada observasi yang sesuai pencarian.
                                      </td>
                                    </tr>
                                  ) : (
                                    rows.map((obs, idx) => (
                                      <tr key={`${obs.visitId}-${obs.studentId}`}>
                                        <td className="py-2 px-3 text-center font-mono tabular-nums text-slate-500">
                                          {idx + 1}
                                        </td>
                                        <td className="py-2 px-3">
                                          <div className="font-mono font-semibold text-slate-900">
                                            {obs.visitDate}
                                          </div>
                                          <div className="text-[11px] text-slate-500">
                                            {obs.teacherName} · {obs.locationName}
                                          </div>
                                        </td>
                                        <td className="py-2 px-3 text-center font-mono font-bold">{obs.disciplineScore}</td>
                                        <td className="py-2 px-3 text-center font-mono font-bold">{obs.workAttitudeEthicsScore}</td>
                                        <td className="py-2 px-3 text-center font-mono font-bold">{obs.initiativeLearningScore}</td>
                                        <td className="py-2 px-3 text-center font-mono font-bold">{obs.competencyPerformanceScore}</td>
                                        <td className="py-2 px-3 text-slate-700">{obs.note || '—'}</td>
                                      </tr>
                                    ))
                                  )}
                                </tbody>
                              </table>
                            </div>
                          </div>
                        );
                      })()}
                    </div>

                    {/* Warnings & Follow-up */}
                    <div className="space-y-2">
                      <h3 className="text-sm font-bold text-[#112238]">
                        Riwayat Warning &amp; Pembinaan ({selectedEntry.warnings.length})
                      </h3>
                      {selectedEntry.warnings.length === 0 ? (
                        <div className="p-4 border border-dashed border-emerald-300 bg-emerald-50/40 rounded-xl text-emerald-800 text-center">
                          Tidak ada catatan peringatan atau pelanggaran.
                        </div>
                      ) : (
                        <div className="space-y-2">
                          {selectedEntry.warnings.map((w) => (
                            <div
                              key={w.id}
                              className="p-3.5 rounded-xl border border-slate-200 bg-white space-y-1.5"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                  <PriorityLabel priority={w.priority} />
                                  <span className="font-bold text-slate-900">{w.title}</span>
                                </div>
                                <StatusLabel value={w.status} />
                              </div>
                              <p className="text-slate-600">{w.description}</p>
                              {w.studentResponse && (
                                <p className="text-[11px] text-blue-800 bg-blue-50 rounded-lg px-2.5 py-1.5">
                                  <strong>Tanggapan Siswa:</strong> {w.studentResponse}
                                </p>
                              )}
                              {w.followUpNotes && (
                                <p className="text-[11px] text-slate-600">
                                  <strong>Tindak Lanjut:</strong> {w.followUpNotes}
                                </p>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
