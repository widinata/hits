import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  Building2,
  Calendar,
  CheckSquare,
  ClipboardList,
  Compass,
  Download,
  Edit3,
  Eye,
  ExternalLink,
  FolderKanban,
  Home,
  LockOpen,
  Plus,
  Printer,
  RefreshCw,
  Search,
  ShieldAlert,
  Trash2,
  Users,
} from 'lucide-react';
import { useAppStore } from '../../context/AppStore';
import {
  addDaysIso,
  buildJournalPeriodAttendanceRows,
  buildRecordEditHistoryMap,
  calculateAttendanceSummary,
  computeCompetencyAverages,
  deriveCheckOutStatusForRecord,
  evaluateStudentJournalAndLockoutState,
  evaluateStudentReadinessStatus,
  formatCsvExport,
  formatPendingAdminConfirmationText,
  getEffectiveAttendanceStatus,
  hasAdminValidatedJournal,
  hasTeacherValidatedJournal,
  parseJournalValidatorInfo,
  resolveLocationAdminNames,
  sanitizeExternalHttpUrl,
} from '../../domain/rules';
import type {
  AttendanceRecord,
  AttendanceValidation,
  DailyJournal,
  JournalReview,
  StudentPlacement,
  WarningPriority,
  WarningStatus,
} from '../../domain/types';
import { LayoutShell, type NavDestination } from '../LayoutShell';
import { AttendanceJournalChartsPanel } from '../shared/AttendanceJournalChartsPanel';
import { BulkPlacementModal } from '../shared/BulkPlacementModal';
import { ConfirmDialog, type ConfirmTone } from '../shared/ConfirmDialog';
import { EmptyState } from '../shared/EmptyState';
import { AttendanceEditBadge, EDITED_ATTENDANCE_ROW_CLASS } from '../shared/AttendanceEditBadge';
import { AttendanceRecapPanel } from '../shared/AttendanceRecapPanel';
import { AttendanceSelfieProofBadge } from '../shared/AttendanceSelfieProofBadge';
import {
  BlockedAttendancePanel,
  countBlockedAndDelayedStudents,
} from '../shared/BlockedAttendancePanel';
import { JournalRecapPanel } from '../shared/JournalRecapPanel';
import { Modal } from '../shared/Modal';
import { MonthlyAttendanceCalendarPanel } from '../shared/MonthlyAttendanceCalendarPanel';
import { JournalFiveDayAttendanceTable } from '../shared/JournalFiveDayAttendanceTable';
import { NotificationAlertPanel } from '../shared/NotificationAlertPanel';
import {
  AttendanceEditModal,
  JournalAdminEditModal,
  JournalReviewEditModal,
  ValidationScoreEditModal,
} from '../shared/OperationalRecordModals';
import { PlacementEditModal } from '../shared/PlacementEditModal';
import { QuickNoteChips, TEACHER_JOURNAL_QUICK_NOTES } from '../shared/QuickNoteChips';
import { RoleTutorialAndMindMapPage } from '../shared/RoleTutorialAndMindMapPage';
import { ScheduleManagerPanel } from '../shared/ScheduleManagerPanel';
import { JournalStarSummaryStrip, StarRatingPicker } from '../shared/StarRatingControl';
import { PriorityLabel, StatusLabel } from '../shared/StatusLabel';
import { StudentPortfolioRecapPanel } from '../shared/StudentPortfolioRecapPanel';
import { StudentReadinessName } from '../shared/StudentReadinessBadge';
import { StudentSearchDetailPanel } from '../shared/StudentSearchDetailPanel';
import {
  compareTableValues,
  SortableTh,
  TableToolbar,
  type SortDirection,
} from '../shared/TableControls';
import { ToastBanner, type FeedbackBanner } from '../shared/ToastBanner';
import { UrgentNotificationModal } from '../shared/UrgentNotificationModal';
import { UserAvatar } from '../shared/UserAvatar';
import {
  buildShowcaseLocations,
  LocationDetailModal,
  LocationSlideshow,
} from '../shared/LocationShowcaseAndDetail';
import { BulkGuidanceCard } from './teacher/BulkGuidanceCard';
import { TeacherVisitPanel } from './teacher/TeacherVisitPanel';

export const TeacherWorkspace: React.FC = () => {
  const {
    db,
    currentUser,
    today,
    isReadOnlyArchive,
    reviewJournal,
    validateAttendanceByTeacher,
    saveTeacherVisit,
    deleteTeacherVisit,
    updateWarningStatus,
    createManualWarning,
    runAutoWarningScan,
    reviewCorrectionRequest,
    reviewLeaveOrSickRequest,
    bulkAssignStudentTeacher,
    unlockStudentJournalLock,
    deleteAttendanceRecord,
    deleteDailyJournalRecord,
    deleteValidationScore,
    deleteJournalReview,
  } = useAppStore();

  const [activeTab, setActiveTab] = useState<string>('dashboard');
  const [feedback, setFeedback] = useState<FeedbackBanner | null>(null);
  const [detailLocationId, setDetailLocationId] = useState<string | null>(null);
  const [urgentModalOpen, setUrgentModalOpen] = useState(false);
  const [placeSort, setPlaceSort] = useState<{ key: string; dir: SortDirection }>({
    key: 'name',
    dir: 'asc',
  });
  const [journalValSelectMap, setJournalValSelectMap] = useState<Record<string, string[]>>({});
  const [validatingTeacherJournalId, setValidatingTeacherJournalId] = useState<string | null>(null);
  const [rekapTableQuery, setRekapTableQuery] = useState('');
  const [rekapSort, setRekapSort] = useState<{ key: string; dir: SortDirection }>({
    key: 'date',
    dir: 'desc',
  });

  const showcaseLocations = useMemo(
    () =>
      buildShowcaseLocations({
        practiceLocations: db.practiceLocations,
        practiceAdmins: db.practiceAdmins,
        placements: db.placements,
        locationShifts: db.locationShifts,
        users: db.users,
      }),
    [db.practiceLocations, db.practiceAdmins, db.placements, db.locationShifts, db.users]
  );

  const detailLocation = useMemo(
    () => showcaseLocations.find((l) => l.id === detailLocationId) ?? null,
    [showcaseLocations, detailLocationId]
  );

  const teacher = useMemo(
    () =>
      db.teachers.find((t) => t.userId === currentUser?.id) ??
      (currentUser?.role === 'super_admin' ? db.teachers[0] : undefined),
    [db.teachers, currentUser?.id, currentUser?.role]
  );

  // Guru monitors students mapped to them; super_admin sees all
  const myStudents = useMemo(
    () =>
      db.students.filter(
        (s) => (teacher && s.teacherId === teacher.id) || currentUser?.role === 'super_admin'
      ),
    [db.students, teacher, currentUser?.role]
  );

  const myStudentIds = useMemo(
    () => new Set(myStudents.map((s) => s.id)),
    [myStudents]
  );

  const myAttendance = useMemo(
    () =>
      db.attendanceRecords
        .filter((a) => myStudentIds.has(a.studentId))
        .sort((a, b) => b.date.localeCompare(a.date)),
    [db.attendanceRecords, myStudentIds]
  );

  const myJournals = useMemo(
    () =>
      db.dailyJournals
        .filter((j) => myStudentIds.has(j.studentId))
        .sort((a, b) => b.date.localeCompare(a.date)),
    [db.dailyJournals, myStudentIds]
  );

  const myWarnings = useMemo(
    () =>
      db.warnings
        .filter((w) => myStudentIds.has(w.studentId))
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    [db.warnings, myStudentIds]
  );

  const openWarnings = useMemo(
    () => myWarnings.filter((w) => w.status !== 'Resolved' && w.status !== 'Closed'),
    [myWarnings]
  );

  const myEvaluations = useMemo(() => {
    const attIds = new Set(myAttendance.map((a) => a.id));
    return db.attendanceValidations.filter((v) => attIds.has(v.attendanceId));
  }, [db.attendanceValidations, myAttendance]);

  const attEditHistoryMap = useMemo(
    () => buildRecordEditHistoryMap(db.activityLogs, ['Absensi', 'Validasi']),
    [db.activityLogs]
  );

  const terblokirBadgeCount = useMemo(
    () =>
      countBlockedAndDelayedStudents({
        students: myStudents,
        placements: db.placements,
        practiceLocations: db.practiceLocations,
        attendanceRecords: db.attendanceRecords,
        dailyJournals: db.dailyJournals,
        journalReviews: db.journalReviews,
        leaveRequests: db.leaveRequests,
        schedules: db.schedules,
        today,
      }),
    [
      db.attendanceRecords,
      db.dailyJournals,
      db.journalReviews,
      db.leaveRequests,
      db.placements,
      db.practiceLocations,
      db.schedules,
      myStudents,
      today,
    ]
  );

  const aggregateSummary = useMemo(
    () =>
      calculateAttendanceSummary(myAttendance, {
        countLateAsPresent: db.settings.countLateAsPresent,
        excludeExcusedFromDenominator: db.settings.excludeExcusedFromDenominator,
        referenceDate: today,
      }),
    [myAttendance, db.settings, today]
  );

  const aggregateCompetency = useMemo(
    () => computeCompetencyAverages(myEvaluations),
    [myEvaluations]
  );

  const notCheckedInToday = useMemo(
    () =>
      myStudents.filter(
        (s) => !myAttendance.some((a) => a.studentId === s.id && a.date === today)
      ),
    [myStudents, myAttendance, today]
  );

  const pendingCheckOuts = useMemo(
    () => myAttendance.filter((a) => a.checkInTime && !a.checkOutTime),
    [myAttendance]
  );

  const myVisits = useMemo(
    () =>
      db.teacherVisits
        .filter((v) =>
          currentUser?.role === 'super_admin' ? true : teacher ? v.teacherId === teacher.id : false
        )
        .sort((a, b) => b.visitDate.localeCompare(a.visitDate)),
    [db.teacherVisits, teacher, currentUser?.role]
  );

  const delayedTeacherJournalStudents = useMemo(
    () =>
      myStudents
        .map((stu) => ({
          student: stu,
          state: evaluateStudentJournalAndLockoutState({
            studentId: stu.id,
            attendanceRecords: db.attendanceRecords,
            dailyJournals: db.dailyJournals,
            journalReviews: db.journalReviews,
            leaveRequests: db.leaveRequests,
            practiceSchedules: db.schedules,
            placements: db.placements,
            student: stu,
            currentLocationId:
              db.placements.find((p) => p.studentId === stu.id && p.status === 'Aktif')?.locationId ?? null,
            practiceLocations: db.practiceLocations,
            today,
          }),
        }))
        .filter(
          (item) =>
            item.state.pendingTeacherJournalCount >= 3 ||
            item.state.exceededTeacherValidationDelay
        ),
    [myStudents, db.attendanceRecords, db.dailyJournals, db.journalReviews, db.leaveRequests, db.placements, db.practiceLocations, today]
  );

  // Drill-down selected student (sync automatically when switching between the 3 teachers)
  const [selectedStudentId, setSelectedStudentId] = useState<string>(
    myStudents[0]?.id ?? ''
  );

  // Placement editing & bulk selection state
  const [editingPlacement, setEditingPlacement] = useState<StudentPlacement | null>(null);
  const [newPlacementOpen, setNewPlacementOpen] = useState(false);
  const [newPlacementStudentId, setNewPlacementStudentId] = useState<string>('');

  const [selectedPlaceIds, setSelectedPlaceIds] = useState<string[]>([]);
  const [placeSearch, setPlaceSearch] = useState('');
  const [bulkPlaceOpen, setBulkPlaceOpen] = useState(false);

  const [confirmDialog, setConfirmDialog] = useState<{
    title: string;
    message: string;
    confirmLabel: string;
    tone: ConfirmTone;
    withReason?: boolean;
    reasonRequired?: boolean;
    defaultReason?: string;
    onConfirm: (reason?: string) => Promise<void>;
  } | null>(null);

  // Record edit modals
  const [editingAtt, setEditingAtt] = useState<AttendanceRecord | null>(null);
  const [editingJournal, setEditingJournal] = useState<DailyJournal | null>(null);
  const [editingVal, setEditingVal] = useState<AttendanceValidation | null>(null);
  const [editingReview, setEditingReview] = useState<JournalReview | null>(null);
  const [teacherValTarget, setTeacherValTarget] = useState<{
    attendance: AttendanceRecord;
    validation: AttendanceValidation;
  } | null>(null);
  const [teacherVerdict, setTeacherVerdict] = useState<'Valid' | 'Perlu Pembinaan' | 'Ditolak'>('Valid');
  const [teacherValNotes, setTeacherValNotes] = useState('');

  // Teacher Journal Comment & Star inputs
  const [journalSubView, setJournalSubView] = useState<'review' | 'recap' | 'portfolio'>('review');
  const [journalQueueFilter, setJournalQueueFilter] = useState<
    'all' | 'ready' | 'waiting_admin' | 'done'
  >('all');
  const [journalSearch, setJournalSearch] = useState('');
  const [commentMap, setCommentMap] = useState<Record<string, string>>({});
  const [instructionMap, setInstructionMap] = useState<Record<string, string>>({});
  const [starMap, setStarMap] = useState<Record<string, number>>({});
  const [starNoteMap, setStarNoteMap] = useState<Record<string, string>>({});

  // Warning Center state
  const [warningFilter, setWarningFilter] = useState<'open' | 'all'>('open');
  const [warningNoteMap, setWarningNoteMap] = useState<Record<string, string>>({});
  const [warningNextMap, setWarningNextMap] = useState<Record<string, WarningStatus>>({});
  const [manualModalOpen, setManualModalOpen] = useState(false);
  const [manStudentId, setManStudentId] = useState(myStudents[0]?.id ?? '');
  const [manPriority, setManPriority] = useState<WarningPriority>('High');
  const [manCategory, setManCategory] = useState('Kedisiplinan & Kehadiran');
  const [manTitle, setManTitle] = useState('');
  const [manDesc, setManDesc] = useState('');

  useEffect(() => {
    if (myStudents.length > 0 && !myStudents.some((s) => s.id === selectedStudentId)) {
      setSelectedStudentId(myStudents[0].id);
    }
    if (myStudents.length > 0 && !myStudents.some((s) => s.id === manStudentId)) {
      setManStudentId(myStudents[0].id);
    }
    setSelectedPlaceIds((prev) => prev.filter((id) => myStudents.some((s) => s.id === id)));
  }, [myStudents, db.students, selectedStudentId, manStudentId]);

  const placeTableStudents = useMemo(() => {
    const q = placeSearch.trim().toLowerCase();
    if (!q) return myStudents;
    return myStudents.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.className.toLowerCase().includes(q) ||
        s.nis.toLowerCase().includes(q)
    );
  }, [myStudents, placeSearch]);

  // Rekap filters
  const [rekapLocation, setRekapLocation] = useState<string>('all');
  const [rekapStatus, setRekapStatus] = useState<string>('all');
  const [rekapSearch, setRekapSearch] = useState<string>('');
  const [rekapSubView, setRekapSubView] = useState<'list' | 'recap' | 'kalender'>('list');

  const filteredRekap = useMemo(() => {
    return myAttendance.filter((att) => {
      if (rekapLocation !== 'all' && att.locationId !== rekapLocation) return false;
      if (rekapStatus !== 'all' && att.attendanceStatus !== rekapStatus) return false;
      if (rekapSearch.trim()) {
        const stu = myStudents.find((s) => s.id === att.studentId);
        const q = rekapSearch.toLowerCase();
        if (
          !stu?.name.toLowerCase().includes(q) &&
          !stu?.className.toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [myAttendance, myStudents, rekapLocation, rekapStatus, rekapSearch]);

  const handleExportRekapCsv = () => {
    const headers = [
      'Tanggal',
      'Siswa',
      'Kelas',
      'Tempat Praktik',
      'Shift',
      'Peran Tugas',
      'Check-in',
      'Check-out',
      'Status Kehadiran',
      'Validasi',
    ];
    const rows = filteredRekap.map((att) => {
      const stu = myStudents.find((s) => s.id === att.studentId);
      const loc = db.practiceLocations.find((l) => l.id === att.locationId);
      return [
        att.date,
        stu?.name ?? att.studentId,
        stu?.className ?? '-',
        loc?.name ?? att.locationId,
        att.shiftName,
        att.taskRole,
        att.checkInTime ?? '-',
        att.checkOutTime ?? '-',
        getEffectiveAttendanceStatus(att, today),
        att.validationStatus,
      ];
    });
    const csv = formatCsvExport(headers, rows);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rekap-bimbingan-${today}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    setFeedback({ ok: true, message: 'Laporan rekap absensi berhasil diekspor ke CSV.' });
  };

  const handleCreateManualWarning = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await createManualWarning({
      studentId: manStudentId,
      priority: manPriority,
      category: manCategory,
      title: manTitle,
      description: manDesc,
    });
    setFeedback({ ok: res.ok, message: res.message });
    if (res.ok) {
      setManualModalOpen(false);
      setManTitle('');
      setManDesc('');
    }
  };

  const destinations: NavDestination[] = [
    { id: 'dashboard', label: 'Beranda Monitoring', shortLabel: 'Monitor', icon: Home, group: 'Monitoring Harian' },
    { id: 'cari_siswa', label: 'Cari Siswa', shortLabel: 'Cari', icon: Search, group: 'Monitoring Harian' },
    {
      id: 'warning',
      label: 'Warning Center',
      shortLabel: 'Warning',
      icon: AlertTriangle,
      badgeCount: openWarnings.length,
      group: 'Monitoring Harian',
    },
    {
      id: 'terblokir',
      label: 'Absen Terblokir',
      shortLabel: 'Blokir',
      icon: ShieldAlert,
      badgeCount: terblokirBadgeCount,
      group: 'Monitoring Harian',
    },
    { id: 'jadwal', label: 'Penempatan & Jadwal', shortLabel: 'Jadwal', icon: Calendar, group: 'Penempatan & Jadwal' },
    {
      id: 'kunjungan',
      label: 'Kunjungan Industri',
      shortLabel: 'Kunjungan',
      icon: Building2,
      badgeCount: myVisits.length === 0 ? 1 : undefined,
      group: 'Penempatan & Jadwal',
    },
    {
      id: 'jurnal',
      label: 'Validasi & Rekap Jurnal',
      shortLabel: 'Jurnal',
      icon: BookOpen,
      badgeCount: myJournals.filter(
        (j) =>
          hasAdminValidatedJournal(j, db.journalReviews) &&
          !hasTeacherValidatedJournal(j, db.journalReviews)
      ).length,
      group: 'Validasi, Nilai & Laporan',
    },
    { id: 'rekap', label: 'Rekap Absen & Kalender', shortLabel: 'Rekap', icon: ClipboardList, group: 'Validasi, Nilai & Laporan' },
    { id: 'siswa', label: 'Nilai & Perkembangan', shortLabel: 'Nilai', icon: Users, group: 'Validasi, Nilai & Laporan' },
    { id: 'portofolio', label: 'Portofolio Siswa', shortLabel: 'Portofolio', icon: FolderKanban, group: 'Validasi, Nilai & Laporan' },
    { id: 'panduan', label: 'Panduan & Mind Map', shortLabel: 'Panduan', icon: Compass, group: 'Bantuan' },
  ];

  return (
    <LayoutShell
      destinations={destinations}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
    >
      <ToastBanner feedback={feedback} onDismiss={() => setFeedback(null)} />

      {/* 1. DASHBOARD MONITORING */}
      {activeTab === 'dashboard' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <p className="text-xs text-slate-600">
                {teacher?.department} · NIP {teacher?.nip}
              </p>
              <h1 className="text-2xl font-bold text-slate-900 mt-1">
                Monitoring Siswa Bimbingan
              </h1>
            </div>
            <div className="text-xs text-slate-600 tabular-nums">
              {myStudents.length} siswa lintas{' '}
              {new Set(db.placements.filter((p) => myStudentIds.has(p.studentId)).map((p) => p.locationId)).size}{' '}
              tempat praktik
            </div>
          </div>

          <NotificationAlertPanel
            onNavigateTab={setActiveTab}
            onFeedback={setFeedback}
            onOpenUrgentModal={() => setUrgentModalOpen(true)}
          />

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <span className="text-xs text-slate-600 block">Rata-rata Kehadiran</span>
              <span className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1 block">
                {aggregateSummary.attendancePercentage}%
              </span>
              <span className="text-xs text-slate-500 mt-1 block">
                {aggregateSummary.hadir} hadir · {aggregateSummary.alpa} alpa
              </span>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <span className="text-xs text-slate-600 block">Jurnal Masuk</span>
              <span className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1 block">
                {myJournals.filter((j) => j.status !== 'Draft').length}/{myJournals.length}
              </span>
              <span className="text-xs text-slate-500 mt-1 block">
                Perlu komentar:{' '}
                {myJournals.filter((j) => j.status === 'Reviewed by Admin').length}
              </span>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <span className="text-xs text-slate-600 block">Evaluasi Industri</span>
              <span className="text-2xl font-bold font-mono tabular-nums text-blue-700 mt-1 block">
                {aggregateCompetency.overall > 0 ? `${aggregateCompetency.overall}/5` : '—'}
              </span>
              <span className="text-xs text-slate-500 mt-1 block">
                Dari {aggregateCompetency.count} penilaian mentor
              </span>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <span className="text-xs text-slate-600 block">Warning Aktif</span>
              <span
                className={`text-2xl font-bold font-mono tabular-nums mt-1 block ${
                  openWarnings.length > 0 ? 'text-red-700' : 'text-emerald-700'
                }`}
              >
                {openWarnings.length}
              </span>
              <span className="text-xs text-slate-500 mt-1 block">
                {openWarnings.filter((w) => w.priority === 'Critical').length} Critical
              </span>
            </div>
          </div>

          <AttendanceJournalChartsPanel
            attendance={myAttendance}
            journals={myJournals}
            students={myStudents}
            locations={db.practiceLocations}
            today={today}
            scopeLabel={teacher?.name ?? 'Siswa Bimbingan'}
            onOpenJournals={() => setActiveTab('jurnal')}
          />

          {myVisits.length === 0 && teacher && (
            <div className="bg-amber-50 border border-amber-300 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold text-amber-950">
                  Kewajiban Kunjungan Tempat Praktik Belum Terisi
                </h2>
                <p className="text-xs text-amber-900 mt-0.5">
                  Guru pembimbing wajib mengunjungi minimal 1 lokasi praktik dan mengisi jurnal kunjungan beserta observasi penilaian (1–5) seluruh siswa di lokasi tersebut.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('kunjungan')}
                className="px-4 py-2 text-xs font-semibold text-white bg-amber-700 hover:bg-amber-800 rounded-lg whitespace-nowrap self-start sm:self-center"
              >
                Isi Jurnal Kunjungan
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Real-time status list */}
            <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5">
              <h2 className="text-base font-semibold text-slate-900 mb-3">
                Status Kehadiran Hari Ini ({today})
              </h2>
              <div className="divide-y divide-slate-100">
                {myStudents.map((stu) => {
                  const stuUser = db.users.find((u) => u.id === stu.userId);
                  const plc = db.placements.find(
                    (p) => p.studentId === stu.id && p.status === 'Aktif'
                  );
                  const loc = db.practiceLocations.find((l) => l.id === plc?.locationId);
                  const attToday = myAttendance.find(
                    (a) => a.studentId === stu.id && a.date === today
                  );
                  const lockState = evaluateStudentJournalAndLockoutState({
                    studentId: stu.id,
                    attendanceRecords: db.attendanceRecords,
                    dailyJournals: db.dailyJournals,
                    journalReviews: db.journalReviews,
                    leaveRequests: db.leaveRequests,
                    practiceSchedules: db.schedules,
                    placements: db.placements,
                    student: stu,
                    currentLocationId: plc?.locationId ?? null,
                    practiceLocations: db.practiceLocations,
                    today,
                  });
                  const readiness = evaluateStudentReadinessStatus({
                    student: stu,
                    placements: db.placements,
                    schedules: db.schedules,
                    today,
                    lockState,
                  });
                  const rowHighlight =
                    readiness.status === 'unassigned'
                      ? 'bg-red-50/70 -mx-2 px-2 rounded-lg'
                      : readiness.status === 'no_schedule'
                      ? 'bg-amber-50/70 -mx-2 px-2 rounded-lg'
                      : readiness.status === 'missing_journal'
                      ? 'bg-orange-50/50 -mx-2 px-2 rounded-lg'
                      : '';
                  return (
                    <div
                      key={stu.id}
                      className={`py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${rowHighlight}`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <UserAvatar
                          name={stu.name}
                          avatarUrl={stuUser?.avatarUrl}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5 text-sm">
                            <StudentReadinessName
                              name={stu.name}
                              status={readiness.status}
                              label={readiness.label}
                              detail={readiness.detail}
                            />
                            <span className="text-xs font-normal text-slate-500">
                              · {stu.className}
                            </span>
                          </div>
                          <div className="text-xs text-slate-600 truncate">
                            {loc?.name ?? 'Belum ditempatkan'} {plc?.shiftName ? `· ${plc.shiftName}` : ''}
                            {attToday ? ` · Tugas: ${attToday.taskRole}` : ''}
                          </div>
                          {lockState.rawAttendanceLocked && (
                            <p className="text-[11px] font-medium text-amber-800 mt-0.5">
                              {lockState.isUnlockedToday
                                ? `Kunci absen dibuka sementara (sisa kesempatan ${lockState.remainingUnlockChances}/3)`
                                : `Absen terkunci (${lockState.lockReasons[0] ?? 'jurnal'}) · sisa buka kunci ${lockState.remainingUnlockChances}/3`}
                            </p>
                          )}
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusLabel
                          value={
                            attToday
                              ? attToday.validationStatus
                              : 'Belum Absen'
                          }
                        />
                        {lockState.rawAttendanceLocked && (
                          <button
                            type="button"
                            disabled={
                              isReadOnlyArchive ||
                              lockState.remainingUnlockChances <= 0 ||
                              lockState.isUnlockedToday
                            }
                            onClick={async () => {
                              const res = await unlockStudentJournalLock(stu.id);
                              setFeedback({ ok: res.ok, message: res.message });
                            }}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-800 border border-emerald-300 bg-emerald-50 px-2.5 py-1 rounded-lg hover:bg-emerald-100 disabled:opacity-50"
                          >
                            <LockOpen className="w-3 h-3" aria-hidden="true" />
                            {lockState.isUnlockedToday
                              ? 'Sudah Dibuka'
                              : `Buka Kunci Absen (${lockState.remainingUnlockChances}/3)`}
                          </button>
                        )}
                        {plc && (
                          <button
                            type="button"
                            onClick={() => setEditingPlacement(plc)}
                            className="text-xs font-semibold text-amber-800 border border-amber-300 bg-amber-50 px-2.5 py-1 rounded-lg hover:bg-amber-100"
                          >
                            Ubah Shift / Tempat
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedStudentId(stu.id);
                            setActiveTab('siswa');
                          }}
                          className="text-xs font-semibold text-blue-700 hover:underline"
                        >
                          Detail
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Attention Queue */}
            <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
              <h2 className="text-base font-semibold text-slate-900">
                Pantauan Prioritas
              </h2>
              <div className="space-y-2 text-xs">
                <div className="p-3 bg-slate-50 rounded-lg flex justify-between">
                  <span className="text-slate-700">Siswa belum check-in hari ini</span>
                  <span className="font-mono font-semibold text-slate-900">
                    {notCheckedInToday.length}
                  </span>
                </div>
                <div className="p-3 bg-slate-50 rounded-lg flex justify-between">
                  <span className="text-slate-700">Check-in tanpa check-out</span>
                  <span className="font-mono font-semibold text-amber-700">
                    {pendingCheckOuts.length}
                  </span>
                </div>
                <div className="p-3 bg-slate-50 rounded-lg flex justify-between">
                  <span className="text-slate-700">Absensi menunggu validasi industri</span>
                  <span className="font-mono font-semibold text-slate-900">
                    {
                      myAttendance.filter(
                        (a) => a.validationStatus === 'Menunggu validasi'
                      ).length
                    }
                  </span>
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold text-slate-900">
                    Kasus Warning Terbaru
                  </span>
                  <button
                    type="button"
                    onClick={() => setActiveTab('warning')}
                    className="text-xs font-semibold text-blue-700 hover:underline"
                  >
                    Buka Warning Center
                  </button>
                </div>
                {openWarnings.slice(0, 2).map((w) => {
                  const stu = myStudents.find((s) => s.id === w.studentId);
                  return (
                    <div key={w.id} className="py-2 border-t border-slate-100 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <PriorityLabel priority={w.priority} />
                        <StatusLabel value={w.status} />
                      </div>
                      <p className="font-semibold text-slate-900 mt-1">
                        {stu?.name}: {w.title}
                      </p>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>

          <LocationSlideshow
            variant="dashboard"
            locations={showcaseLocations}
            onInspectDetail={(id) => setDetailLocationId(id)}
            canEditLocation={() => currentUser?.role === 'super_admin'}
          />
        </div>
      )}

      {/* 2. SISWA & PERKEMBANGAN */}
      {activeTab === 'siswa' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h1 className="text-xl font-bold text-slate-900">
                Pemetaan &amp; Perkembangan Siswa Bimbingan
              </h1>
              <p className="text-sm text-slate-600">
                Pilih siswa bimbingan, pantau kehadiran, kelola penilaian kompetensi mentor, dan catatan evaluasi.
              </p>
            </div>
            {myStudents.length > 0 && (
              <div>
                <label htmlFor="pick-student" className="sr-only">
                  Pilih siswa bimbingan
                </label>
                <select
                  id="pick-student"
                  value={selectedStudentId}
                  onChange={(e) => setSelectedStudentId(e.target.value)}
                  className="px-3.5 py-2 text-sm font-medium border border-slate-300 rounded-lg bg-white"
                >
                  {myStudents.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.className})
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <BulkGuidanceCard
            teacher={teacher ?? null}
            teachers={db.teachers}
            students={db.students}
            placements={db.placements}
            locations={db.practiceLocations}
            isReadOnlyArchive={isReadOnlyArchive}
            onAssignStudents={bulkAssignStudentTeacher}
            onFeedback={setFeedback}
          />

          {myStudents.length === 0 ? (
            <EmptyState
              title="Belum Ada Siswa Bimbingan"
              description="Pilih siswa di atas untuk memasukkannya ke daftar bimbingan Anda, lalu tempatkan di lokasi praktik."
            />
          ) : (() => {
            const stu = myStudents.find((s) => s.id === selectedStudentId) ?? myStudents[0];
            if (!stu) return null;
            const plc =
              db.placements.find((p) => p.studentId === stu.id && p.status === 'Aktif') ??
              db.placements.find((p) => p.studentId === stu.id);
            const loc = db.practiceLocations.find((l) => l.id === plc?.locationId);
            const recs = myAttendance.filter((a) => a.studentId === stu.id);
            const sum = calculateAttendanceSummary(recs, {
              countLateAsPresent: db.settings.countLateAsPresent,
              excludeExcusedFromDenominator: db.settings.excludeExcusedFromDenominator,
              referenceDate: today,
            });
            const attIds = new Set(recs.map((r) => r.id));
            const vals = db.attendanceValidations.filter((v) =>
              attIds.has(v.attendanceId)
            );
            const avg = computeCompetencyAverages(vals);
            const lockState = evaluateStudentJournalAndLockoutState({
              studentId: stu.id,
              attendanceRecords: db.attendanceRecords,
              dailyJournals: db.dailyJournals,
              journalReviews: db.journalReviews,
              leaveRequests: db.leaveRequests,
              practiceSchedules: db.schedules,
              placements: db.placements,
              student: stu,
              currentLocationId: plc?.locationId ?? null,
              practiceLocations: db.practiceLocations,
              today,
            });

            return (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <section className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-3">
                      <UserAvatar
                        name={stu.name}
                        avatarUrl={db.users.find((u) => u.id === stu.userId)?.avatarUrl}
                        size="md"
                      />
                      <div>
                        <h2 className="text-base font-bold text-slate-900">{stu.name}</h2>
                        <p className="text-xs text-slate-600">
                          {stu.className} · {stu.major} · {loc?.name ?? 'Belum ditempatkan'}
                        </p>
                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          {plc && (
                            <button
                              type="button"
                              onClick={() => setEditingPlacement(plc)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-amber-800 border border-amber-300 bg-amber-50 hover:bg-amber-100 rounded-lg"
                            >
                              <Edit3 className="w-3 h-3" aria-hidden="true" />
                              Ubah Tempat / Shift ({plc.shiftName})
                            </button>
                          )}
                          {loc && (
                            <button
                              type="button"
                              onClick={() => setDetailLocationId(loc.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-slate-700 border border-slate-300 bg-slate-50 hover:bg-slate-100 rounded-lg"
                            >
                              <Eye className="w-3 h-3" aria-hidden="true" />
                              Detail Lokasi
                            </button>
                          )}
                          {lockState.rawAttendanceLocked && (
                            <button
                              type="button"
                              disabled={
                                isReadOnlyArchive ||
                                lockState.remainingUnlockChances <= 0 ||
                                lockState.isUnlockedToday
                              }
                              onClick={async () => {
                                const res = await unlockStudentJournalLock(stu.id);
                                setFeedback({ ok: res.ok, message: res.message });
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-emerald-800 border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 rounded-lg disabled:opacity-50"
                            >
                              <LockOpen className="w-3 h-3" aria-hidden="true" />
                              {lockState.isUnlockedToday
                                ? 'Kunci Absen Terbuka Hari Ini'
                                : `Buka Kunci Absen (${lockState.remainingUnlockChances}/3)`}
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                    <span className="font-mono tabular-nums text-lg font-bold text-blue-700">
                      {sum.attendancePercentage}%
                    </span>
                  </div>

                  <div className="grid grid-cols-5 gap-2 text-center border-y border-slate-100 py-3 text-xs">
                    <div>
                      <span className="text-slate-500 block">Hadir</span>
                      <span className="font-mono font-bold text-slate-900">{sum.hadir}</span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Telat</span>
                      <span className="font-mono font-bold text-amber-700">{sum.terlambat}</span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Izin</span>
                      <span className="font-mono font-bold text-blue-700">{sum.izin}</span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Sakit</span>
                      <span className="font-mono font-bold text-blue-700">{sum.sakit}</span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Alpa</span>
                      <span className="font-mono font-bold text-red-700">{sum.alpa}</span>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <div className="flex items-center gap-2">
                      <BarChart3 className="w-4 h-4 text-slate-700" aria-hidden="true" />
                      <h3 className="text-sm font-semibold text-slate-900">
                        Grafik Capaian Kompetensi (Rata-rata {avg.overall}/5)
                      </h3>
                    </div>
                    {[
                      { label: 'Sikap', val: avg.sikap },
                      { label: 'Disiplin', val: avg.disiplin },
                      { label: 'Keterampilan', val: avg.keterampilan },
                      { label: 'Inisiatif', val: avg.inisiatif },
                    ].map((d) => (
                      <div key={d.label}>
                        <div className="flex justify-between text-xs mb-1">
                          <span className="text-slate-700">{d.label}</span>
                          <span className="font-mono tabular-nums font-semibold">
                            {d.val}/5
                          </span>
                        </div>
                        <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-blue-700 rounded-full"
                            style={{ width: `${(d.val / 5) * 100}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </section>

                <section className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                  <h2 className="text-base font-semibold text-slate-900">
                    Catatan Evaluasi Mentor Industri
                  </h2>
                  {vals.length === 0 ? (
                    <p className="text-sm text-slate-600">Belum ada evaluasi dari mentor.</p>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {vals.map((v) => {
                        const att = recs.find((r) => r.id === v.attendanceId);
                        return (
                          <div key={v.id} className="py-3 space-y-1.5">
                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                              <span className="font-mono tabular-nums font-semibold text-slate-900">
                                {att?.date} · Kesesuaian: {v.activityAlignment}
                              </span>
                              <div className="flex items-center gap-2">
                                <StatusLabel value={v.followUpFlag} />
                                <button
                                  type="button"
                                  disabled={isReadOnlyArchive}
                                  onClick={() => setEditingVal(v)}
                                  className="text-[11px] font-semibold text-amber-700 hover:underline disabled:opacity-50"
                                >
                                  Edit Nilai
                                </button>
                                <button
                                  type="button"
                                  disabled={isReadOnlyArchive}
                                  onClick={() =>
                                    setConfirmDialog({
                                      title: 'Hapus Penilaian Kompetensi',
                                      message: `Hapus penilaian kompetensi tanggal ${att?.date ?? '-'} untuk ${stu.name}?`,
                                      confirmLabel: 'Ya, Hapus Nilai',
                                      tone: 'danger',
                                      withReason: true,
                                      defaultReason: 'Dihapus oleh Guru Pembimbing',
                                      onConfirm: async (reason) => {
                                        const res = await deleteValidationScore(
                                          v.id,
                                          reason || 'Dihapus oleh Guru Pembimbing'
                                        );
                                        setFeedback({ ok: res.ok, message: res.message });
                                      },
                                    })
                                  }
                                  className="text-[11px] font-semibold text-red-700 hover:underline disabled:opacity-50"
                                >
                                  Hapus
                                </button>
                              </div>
                            </div>
                            <p className="text-xs font-mono text-slate-600">
                              Sikap {v.scores.sikap} · Disiplin {v.scores.disiplin} · Keterampilan {v.scores.keterampilan} · Inisiatif {v.scores.inisiatif}
                            </p>
                            <p className="text-sm text-slate-700">{v.notes || '—'}</p>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              </div>
            );
          })()}
        </div>
      )}

      {/* 2B. JADWAL & DATA PRAKTIK */}
      {activeTab === 'jadwal' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h1 className="text-xl font-bold text-slate-900">
                Data Praktik, Penempatan &amp; Pemetaan Jadwal Siswa Bimbingan
              </h1>
              <p className="text-sm text-slate-600 mt-0.5">
                Tempatkan siswa bimbingan ke mitra industri (menunggu validasi Admin Lokasi) atau ubah tempat/shift bila diperlukan.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={selectedPlaceIds.length === 0 || isReadOnlyArchive}
                onClick={() => setBulkPlaceOpen(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg whitespace-nowrap disabled:opacity-50"
              >
                <CheckSquare className="w-3.5 h-3.5" aria-hidden="true" />
                Tempatkan {selectedPlaceIds.length} Siswa Tercentang
              </button>
              <button
                type="button"
                disabled={myStudents.length === 0 || isReadOnlyArchive}
                onClick={() => {
                  setNewPlacementStudentId(myStudents[0]?.id ?? '');
                  setNewPlacementOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-emerald-800 border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 rounded-lg self-start whitespace-nowrap disabled:opacity-50"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                Penempatan Satuan
              </button>
            </div>
          </div>

          {(() => {
            const togglePlaceSort = (key: string) =>
              setPlaceSort((prev) =>
                prev.key === key
                  ? { key, dir: prev.dir === 'asc' ? 'desc' : 'asc' }
                  : { key, dir: 'asc' }
              );
            const sortedPlaceStudents = [...placeTableStudents].sort((a, b) => {
              const getPlc = (stuId: string) =>
                db.placements.find((p) => p.studentId === stuId && p.status === 'Aktif') ??
                db.placements.find((p) => p.studentId === stuId);
              const getVal = (stu: typeof a) => {
                const plc = getPlc(stu.id);
                const loc = db.practiceLocations.find((l) => l.id === plc?.locationId);
                switch (placeSort.key) {
                  case 'location':
                    return loc?.name ?? '';
                  case 'division':
                    return plc?.assignedDivision ?? '';
                  case 'shift':
                    return plc?.shiftName ?? '';
                  case 'status':
                    return plc?.status ?? 'Pending';
                  case 'name':
                  default:
                    return stu.name;
                }
              };
              return compareTableValues(getVal(a), getVal(b), placeSort.dir);
            });
            return (
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="text-sm font-semibold text-slate-900">
                    Penempatan Siswa Bimbingan ({myStudents.length} siswa) — centang siswa untuk penempatan masal
                  </div>
                  <input
                    type="text"
                    aria-label="Cari siswa bimbingan untuk penempatan"
                    value={placeSearch}
                    onChange={(e) => setPlaceSearch(e.target.value)}
                    placeholder="Cari siswa bimbingan..."
                    className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white min-w-[190px]"
                  />
                </div>
                <div className="px-5 py-2 border-b border-slate-100 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="text-slate-600 font-mono tabular-nums">
                    Menampilkan {sortedPlaceStudents.length}/{myStudents.length} siswa
                  </span>
                  <div className="flex items-center gap-2">
                    <select
                      aria-label="Urutkan tabel penempatan siswa"
                      value={placeSort.key}
                      onChange={(e) => setPlaceSort((p) => ({ ...p, key: e.target.value }))}
                      className="px-2 py-1 text-xs border border-slate-300 rounded-lg bg-white"
                    >
                      <option value="name">Urutkan: Nama Siswa</option>
                      <option value="location">Urutkan: Tempat Praktik</option>
                      <option value="division">Urutkan: Divisi</option>
                      <option value="shift">Urutkan: Shift</option>
                      <option value="status">Urutkan: Status</option>
                    </select>
                    <button
                      type="button"
                      onClick={() =>
                        setPlaceSort((p) => ({
                          ...p,
                          dir: p.dir === 'asc' ? 'desc' : 'asc',
                        }))
                      }
                      className="px-2.5 py-1 text-xs font-semibold border border-slate-300 bg-white hover:bg-slate-100 rounded-lg cursor-pointer"
                    >
                      {placeSort.dir === 'asc' ? '↑ ASC' : '↓ DESC'}
                    </button>
                  </div>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                        <th className="py-3 px-4 w-10">
                          <input
                            type="checkbox"
                            aria-label="Pilih semua siswa bimbingan"
                            disabled={isReadOnlyArchive || sortedPlaceStudents.length === 0}
                            checked={
                              sortedPlaceStudents.length > 0 &&
                              sortedPlaceStudents.every((s) => selectedPlaceIds.includes(s.id))
                            }
                            onChange={(e) => {
                              if (e.target.checked) {
                                setSelectedPlaceIds(sortedPlaceStudents.map((s) => s.id));
                              } else {
                                setSelectedPlaceIds([]);
                              }
                            }}
                            className="rounded border-slate-300"
                          />
                        </th>
                        <th className="py-3 px-3 w-12 text-center">No</th>
                        <SortableTh
                          label="Siswa"
                          sortKey="name"
                          activeSortKey={placeSort.key}
                          sortDir={placeSort.dir}
                          onSort={togglePlaceSort}
                          className="py-3 px-4"
                        />
                        <SortableTh
                          label="Tempat Praktik"
                          sortKey="location"
                          activeSortKey={placeSort.key}
                          sortDir={placeSort.dir}
                          onSort={togglePlaceSort}
                          className="py-3 px-4"
                        />
                        <SortableTh
                          label="Bagian / Divisi"
                          sortKey="division"
                          activeSortKey={placeSort.key}
                          sortDir={placeSort.dir}
                          onSort={togglePlaceSort}
                          className="py-3 px-4"
                        />
                        <SortableTh
                          label="Shift & Pedoman Jam"
                          sortKey="shift"
                          activeSortKey={placeSort.key}
                          sortDir={placeSort.dir}
                          onSort={togglePlaceSort}
                          className="py-3 px-4"
                        />
                        <SortableTh
                          label="Status"
                          sortKey="status"
                          activeSortKey={placeSort.key}
                          sortDir={placeSort.dir}
                          onSort={togglePlaceSort}
                          className="py-3 px-4"
                        />
                        <th className="py-3 px-4 text-right">Penempatan</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {sortedPlaceStudents.length === 0 ? (
                        <tr>
                          <td colSpan={8} className="py-6 px-4 text-center text-xs text-slate-500">
                            Tidak ada siswa bimbingan yang sesuai pencarian.
                          </td>
                        </tr>
                      ) : (
                        sortedPlaceStudents.map((stu, idx) => {
                          const plc =
                            db.placements.find(
                              (p) => p.studentId === stu.id && p.status === 'Aktif'
                            ) ?? db.placements.find((p) => p.studentId === stu.id);
                          const loc = db.practiceLocations.find((l) => l.id === plc?.locationId);
                          const checked = selectedPlaceIds.includes(stu.id);
                          return (
                            <tr key={stu.id} className={checked ? 'bg-emerald-50/60' : 'hover:bg-slate-50'}>
                              <td className="py-3 px-4">
                                <input
                                  type="checkbox"
                                  aria-label={`Centang penempatan ${stu.name}`}
                                  disabled={isReadOnlyArchive}
                                  checked={checked}
                                  onChange={(e) => {
                                    if (e.target.checked) {
                                      setSelectedPlaceIds((prev) => [...prev, stu.id]);
                                    } else {
                                      setSelectedPlaceIds((prev) => prev.filter((id) => id !== stu.id));
                                    }
                                  }}
                                  className="rounded border-slate-300"
                                />
                              </td>
                              <td className="py-3 px-3 text-center font-mono tabular-nums text-xs text-slate-500">
                                {idx + 1}
                              </td>
                              <td className="py-3 px-4 font-semibold text-slate-900">
                                {stu.name}{' '}
                                <span className="text-xs font-normal text-slate-500">
                                  ({stu.className})
                                </span>
                              </td>
                              <td className="py-3 px-4 text-xs text-slate-700">
                                {loc?.name ?? 'Belum ditempatkan'}
                              </td>
                              <td className="py-3 px-4 text-xs text-slate-700">
                                {plc?.assignedDivision || '—'}
                              </td>
                              <td className="py-3 px-4 text-xs font-mono tabular-nums text-slate-700">
                                {plc ? `${plc.shiftName} (${plc.checkInStart}–${plc.checkOutEnd})` : '—'}
                              </td>
                              <td className="py-3 px-4">
                                <div className="space-y-0.5">
                                  <StatusLabel value={plc?.status ?? 'Pending'} />
                                  {plc?.status === 'Menunggu Validasi Admin' && (
                                    <div className="text-[11px] text-amber-800 font-medium">
                                      {formatPendingAdminConfirmationText({
                                        locationId: plc.locationId,
                                        practiceAdminId: plc.practiceAdminId,
                                        practiceAdmins: db.practiceAdmins,
                                      })}
                                    </div>
                                  )}
                                </div>
                              </td>
                              <td className="py-3 px-4 text-right whitespace-nowrap">
                                {plc ? (
                                  <button
                                    type="button"
                                    disabled={isReadOnlyArchive}
                                    onClick={() => setEditingPlacement(plc)}
                                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-amber-800 border border-amber-300 bg-amber-50 hover:bg-amber-100 rounded-lg disabled:opacity-50"
                                  >
                                    <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                                    Ubah Tempat / Shift
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={isReadOnlyArchive}
                                    onClick={() => {
                                      setNewPlacementStudentId(stu.id);
                                      setNewPlacementOpen(true);
                                    }}
                                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg disabled:opacity-50"
                                  >
                                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                                    Tempatkan
                                  </button>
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

          <ScheduleManagerPanel
            students={myStudents}
            placements={db.placements}
            schedules={db.schedules}
            locations={db.practiceLocations}
            locationShifts={db.locationShifts}
            activityLogs={db.activityLogs}
            allowedStudentIds={myStudentIds}
            title="Pemetaan Jadwal Bulanan & Histori Perubahan Ditandai"
            onFeedback={setFeedback}
          />
        </div>
      )}

      {/* 2C. KUNJUNGAN INDUSTRI */}
      {activeTab === 'kunjungan' && (
        <TeacherVisitPanel
          teacher={teacher ?? null}
          currentUserRole={currentUser?.role ?? 'guru'}
          visits={myVisits}
          locations={db.practiceLocations}
          students={db.students}
          placements={db.placements}
          attendanceRecords={db.attendanceRecords}
          today={today}
          isReadOnlyArchive={isReadOnlyArchive}
          onSaveVisit={saveTeacherVisit}
          onDeleteVisit={deleteTeacherVisit}
          onFeedback={setFeedback}
        />
      )}

      {/* 2D. ABSEN TERBLOKIR & TUNDA JURNAL */}
      {activeTab === 'terblokir' && (
        <BlockedAttendancePanel
          students={myStudents}
          placements={db.placements}
          practiceLocations={db.practiceLocations}
          teachers={db.teachers}
          attendanceRecords={db.attendanceRecords}
          dailyJournals={db.dailyJournals}
          journalReviews={db.journalReviews}
          leaveRequests={db.leaveRequests}
          schedules={db.schedules}
          today={today}
          isReadOnlyArchive={isReadOnlyArchive}
          roleLabel="Guru Pembimbing"
          onUnlock={(studentId, reason) => unlockStudentJournalLock(studentId, reason)}
          onNavigateToJournal={() => setActiveTab('jurnal')}
          onFeedback={setFeedback}
        />
      )}

      {/* 3. JURNAL & EVALUASI */}
      {activeTab === 'jurnal' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 print:hidden">
            <div>
              <h1 className="text-xl font-bold text-slate-900">
                Monitoring Jurnal, Tanda Bintang &amp; Rekap Guru
              </h1>
              <p className="text-sm text-slate-600 mt-0.5">
                Validasi jurnal oleh Guru dilakukan setelah Admin Tempat Praktik memvalidasi terlebih dahulu.
              </p>
            </div>
            <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
              <button
                type="button"
                onClick={() => setJournalSubView('review')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                  journalSubView === 'review' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                <span>Monitoring &amp; Bintang</span>
                {myJournals.filter(
                  (j) =>
                    hasAdminValidatedJournal(j, db.journalReviews) &&
                    !hasTeacherValidatedJournal(j, db.journalReviews)
                ).length > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800 font-mono text-[10px] font-bold">
                    {
                      myJournals.filter(
                        (j) =>
                          hasAdminValidatedJournal(j, db.journalReviews) &&
                          !hasTeacherValidatedJournal(j, db.journalReviews)
                      ).length
                    }
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setJournalSubView('recap')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md ${
                  journalSubView === 'recap' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                Rekap &amp; Cetak Jurnal
              </button>
              <button
                type="button"
                onClick={() => setJournalSubView('portfolio')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md ${
                  journalSubView === 'portfolio' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                Portofolio Siswa
              </button>
            </div>
          </div>

          {delayedTeacherJournalStudents.length > 0 && journalSubView === 'review' && (
            <div className="bg-amber-50 border border-amber-300 rounded-xl p-4 text-xs text-amber-950 space-y-1">
              <p className="font-bold">
                Peringatan Antrean Validasi Guru (&ge;3 Jurnal Menunggu):
              </p>
              <p>
                Siswa berikut memiliki 3 atau lebih jurnal yang sudah divalidasi industri namun menunggu validasi Guru (absensi siswa tetap terbuka):{' '}
                {delayedTeacherJournalStudents
                  .map((d) => `${d.student.name} (${d.state.pendingTeacherJournalCount} jurnal)`)
                  .join(', ')}
                .
              </p>
            </div>
          )}

          {journalSubView === 'recap' ? (
            <JournalRecapPanel
              journals={myJournals}
              reviews={db.journalReviews}
              students={myStudents}
              teachers={db.teachers}
              practiceAdmins={db.practiceAdmins}
              locations={db.practiceLocations}
              placements={db.placements.filter((p) => myStudentIds.has(p.studentId))}
              activityLogs={db.activityLogs}
              today={today}
              title={`Rekap Jurnal Siswa Bimbingan — ${teacher?.name ?? 'Guru Pembimbing'}`}
              onFeedback={setFeedback}
            />
          ) : journalSubView === 'portfolio' ? (
            <StudentPortfolioRecapPanel
              students={myStudents}
              users={db.users}
              teachers={db.teachers}
              locations={db.practiceLocations}
              practiceAdmins={db.practiceAdmins}
              placements={db.placements.filter((p) => myStudentIds.has(p.studentId))}
              attendanceRecords={myAttendance}
              attendanceValidations={db.attendanceValidations}
              dailyJournals={myJournals}
              journalReviews={db.journalReviews}
              settings={db.settings}
              today={today}
              onFeedback={setFeedback}
            />
          ) : (() => {
            const readyCount = myJournals.filter(
              (j) =>
                hasAdminValidatedJournal(j, db.journalReviews) &&
                !hasTeacherValidatedJournal(j, db.journalReviews)
            ).length;
            const waitingAdminCount = myJournals.filter(
              (j) => !hasAdminValidatedJournal(j, db.journalReviews)
            ).length;
            const doneCount = myJournals.filter((j) =>
              hasTeacherValidatedJournal(j, db.journalReviews)
            ).length;
            const q = journalSearch.trim().toLowerCase();
            const filteredJournals = myJournals.filter((j) => {
              const adminDone = hasAdminValidatedJournal(j, db.journalReviews);
              const teacherDone = hasTeacherValidatedJournal(j, db.journalReviews);
              if (journalQueueFilter === 'ready' && !(adminDone && !teacherDone)) return false;
              if (journalQueueFilter === 'waiting_admin' && adminDone) return false;
              if (journalQueueFilter === 'done' && !teacherDone) return false;
              if (!q) return true;
              const stuName = myStudents.find((s) => s.id === j.studentId)?.name ?? '';
              const locName = db.practiceLocations.find((l) => l.id === j.locationId)?.name ?? '';
              return `${stuName} ${locName} ${j.competency} ${j.activities} ${j.date}`
                .toLowerCase()
                .includes(q);
            });
            return (
              <div className="space-y-4">
                <div className="bg-white border border-slate-200 rounded-xl p-3 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(
                      [
                        { id: 'all', label: `Semua (${myJournals.length})` },
                        { id: 'ready', label: `Siap Divalidasi (${readyCount})` },
                        { id: 'waiting_admin', label: `Menunggu Admin (${waitingAdminCount})` },
                        { id: 'done', label: `Selesai (${doneCount})` },
                      ] as const
                    ).map((chip) => (
                      <button
                        key={chip.id}
                        type="button"
                        onClick={() => setJournalQueueFilter(chip.id)}
                        className={`px-2.5 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                          journalQueueFilter === chip.id
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {chip.label}
                      </button>
                    ))}
                  </div>
                  <div className="relative w-full lg:w-64">
                    <Search
                      className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      value={journalSearch}
                      onChange={(e) => setJournalSearch(e.target.value)}
                      placeholder="Cari siswa, tempat, kompetensi..."
                      aria-label="Cari jurnal bimbingan"
                      className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                    />
                  </div>
                </div>
                {filteredJournals.length === 0 ? (
                  <EmptyState
                    title="Tidak Ada Jurnal yang Cocok"
                    description="Ubah filter antrean atau kata kunci pencarian untuk melihat jurnal lainnya."
                    actionLabel="Reset Filter"
                    onAction={() => {
                      setJournalQueueFilter('all');
                      setJournalSearch('');
                    }}
                  />
                ) : (
                  filteredJournals.map((j) => {
              const stu = myStudents.find((s) => s.id === j.studentId);
              const loc = db.practiceLocations.find((l) => l.id === j.locationId);
              const reviews = db.journalReviews.filter((r) => r.journalId === j.id);
              const adminValidated = hasAdminValidatedJournal(j, db.journalReviews);
              const teacherValidated = hasTeacherValidatedJournal(j, db.journalReviews);
              const waitingAdminFirst = !adminValidated && currentUser?.role === 'guru';
              const urlCheck = sanitizeExternalHttpUrl(j.evidenceUrl);
              const currentStar = starMap[j.id] ?? 5;
              const currentStarNote = starNoteMap[j.id] ?? '';
              return (
                <article
                  key={j.id}
                  className="bg-white border border-slate-200 rounded-xl p-5 space-y-3"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                    <div>
                      <h2 className="text-sm font-semibold text-slate-900">
                        {stu?.name} · {j.competency}
                      </h2>
                      <p className="text-xs text-slate-600 mt-0.5">
                        {loc?.name} ·{' '}
                        <span className="font-mono tabular-nums">
                          Periode 5 Hari: {j.periodStartDate || j.date} s.d.{' '}
                          {j.periodEndDate || addDaysIso(j.periodStartDate || j.date, 4)}
                        </span>
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <StatusLabel value={j.status} />
                      <span
                        className={`px-2 py-0.5 text-[11px] font-semibold rounded-md border ${
                          adminValidated
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : 'bg-amber-50 text-amber-800 border-amber-200'
                        }`}
                      >
                        {adminValidated ? 'Industri: Tervalidasi' : 'Industri: Belum'}
                      </span>
                      <span
                        className={`px-2 py-0.5 text-[11px] font-semibold rounded-md border ${
                          teacherValidated
                            ? 'bg-blue-50 text-blue-800 border-blue-200'
                            : 'bg-slate-50 text-slate-600 border-slate-200'
                        }`}
                      >
                        {teacherValidated ? 'Guru: Tervalidasi' : 'Guru: Belum'}
                      </span>
                      <button
                        type="button"
                        disabled={isReadOnlyArchive}
                        onClick={() => setEditingJournal(j)}
                        className="inline-flex items-center gap-1 px-2 py-1 text-xs font-semibold text-amber-800 border border-amber-300 bg-amber-50 hover:bg-amber-100 rounded-lg disabled:opacity-50"
                      >
                        <Edit3 className="w-3 h-3" aria-hidden="true" />
                        Edit
                      </button>
                      <button
                        type="button"
                        disabled={isReadOnlyArchive}
                        onClick={() =>
                          setConfirmDialog({
                            title: 'Hapus Jurnal Harian',
                            message: `Hapus jurnal harian tanggal ${j.date} milik ${stu?.name ?? 'siswa'}? Tindakan ini tidak dapat dibatalkan.`,
                            confirmLabel: 'Ya, Hapus Jurnal',
                            tone: 'danger',
                            withReason: true,
                            defaultReason: 'Dihapus oleh Guru Pembimbing',
                            onConfirm: async (reason) => {
                              const res = await deleteDailyJournalRecord(
                                j.id,
                                reason || 'Dihapus oleh Guru Pembimbing'
                              );
                              setFeedback({ ok: res.ok, message: res.message });
                            },
                          })
                        }
                        className="inline-flex items-center gap-1 px-2 py-1 text-xs font-semibold text-red-700 border border-red-200 bg-red-50 hover:bg-red-100 rounded-lg disabled:opacity-50"
                      >
                        <Trash2 className="w-3 h-3" aria-hidden="true" />
                        Hapus
                      </button>
                    </div>
                  </div>
                  <p className="text-sm text-slate-700">{j.activities}</p>
                  <p className="text-xs text-slate-600">
                    Hasil: {j.outcomes} · Refleksi: {j.reflection}
                  </p>
                  {urlCheck.valid && urlCheck.normalized && (
                    <div>
                      <a
                        href={urlCheck.normalized}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:underline"
                      >
                        <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                        Buka Bukti Foto (Drive/Sosmed)
                      </a>
                    </div>
                  )}

                  <JournalStarSummaryStrip reviews={reviews} />

                  {reviews.length > 0 && (
                    <div className="pt-2 border-t border-slate-100 space-y-1.5">
                      {reviews.map((r) => {
                        const info = parseJournalValidatorInfo(r);
                        return (
                          <div key={r.id} className="flex flex-wrap items-start justify-between gap-2 text-xs text-slate-700">
                            <div className="space-y-0.5">
                              <div>
                                <span className="font-semibold text-slate-900">
                                  {info.displayLabel}:
                                </span>{' '}
                                {info.cleanComment || '-'}{' '}
                                <span className="text-amber-700 font-mono">({r.starRating}★)</span>
                              </div>
                              {info.interestNote && (
                                <div className="text-[11px] font-medium text-indigo-800 bg-indigo-50 border border-indigo-200 rounded px-2 py-0.5 inline-block">
                                  Kepentingan Super Admin: {info.interestNote}
                                </div>
                              )}
                              {r.followUpInstruction && (
                                <span className="block text-blue-800">
                                  Tindak lanjut: {r.followUpInstruction}
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                disabled={isReadOnlyArchive}
                                onClick={() => setEditingReview(r)}
                                className="text-[11px] font-semibold text-amber-700 hover:underline disabled:opacity-50"
                              >
                                Edit Nilai ★
                              </button>
                              <button
                                type="button"
                                disabled={isReadOnlyArchive}
                                onClick={() =>
                                  setConfirmDialog({
                                    title: 'Hapus Nilai Bintang Jurnal',
                                    message: `Hapus ulasan dan tanda bintang dari ${info.displayLabel} untuk jurnal ini?`,
                                    confirmLabel: 'Ya, Hapus Nilai',
                                  tone: 'danger',
                                  withReason: true,
                                  defaultReason: 'Dihapus oleh Guru Pembimbing',
                                  onConfirm: async (reason) => {
                                    const res = await deleteJournalReview(
                                      r.id,
                                      reason || 'Dihapus oleh Guru Pembimbing'
                                    );
                                    setFeedback({ ok: res.ok, message: res.message });
                                  },
                                })
                              }
                              className="text-[11px] font-semibold text-red-700 hover:underline disabled:opacity-50"
                            >
                              Hapus Nilai
                            </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {(() => {
                    const periodRows = buildJournalPeriodAttendanceRows({
                      journal: j,
                      today,
                      attendanceRecords: db.attendanceRecords,
                      attendanceValidations: db.attendanceValidations,
                      practiceSchedules: db.schedules,
                      leaveRequests: db.leaveRequests,
                    });
                    const eligibleValIds = periodRows
                      .filter((r) => r.canTeacherValidate && r.validation)
                      .map((r) => r.validation!.id);
                    const selectedValIds =
                      journalValSelectMap[j.id] !== undefined
                        ? journalValSelectMap[j.id]
                        : eligibleValIds;
                    const isBusy = validatingTeacherJournalId === j.id;

                    return (
                      <div className="pt-2 border-t border-slate-100 space-y-3">
                        <JournalFiveDayAttendanceTable
                          role="guru"
                          rows={periodRows}
                          selectedIds={selectedValIds}
                          disabled={waitingAdminFirst || isReadOnlyArchive || isBusy}
                          onToggleId={(id) =>
                            setJournalValSelectMap((prev) => {
                              const current = prev[j.id] ?? eligibleValIds;
                              return {
                                ...prev,
                                [j.id]: current.includes(id)
                                  ? current.filter((x) => x !== id)
                                  : [...current, id],
                              };
                            })
                          }
                          onToggleAll={(ids, checked) =>
                            setJournalValSelectMap((prev) => ({
                              ...prev,
                              [j.id]: checked ? ids : [],
                            }))
                          }
                        />

                        {waitingAdminFirst && (
                          <div className="px-3 py-2 text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-lg">
                            Menunggu validasi Admin Tempat Praktik (
                            <strong>
                              {resolveLocationAdminNames({
                                locationId: j.locationId,
                                practiceAdmins: db.practiceAdmins,
                              })}
                            </strong>
                            ) terlebih dahulu sebelum Guru dapat memvalidasi jurnal ini.
                          </div>
                        )}
                        <div className="flex flex-col md:flex-row md:items-center gap-3">
                          <StarRatingPicker
                            value={currentStar}
                            onChange={(val) =>
                              setStarMap((prev) => ({ ...prev, [j.id]: val }))
                            }
                            label="Tanda Bintang Guru"
                          />
                          <input
                            type="text"
                            aria-label={`Keterangan tanda bintang guru untuk ${stu?.name}`}
                            value={currentStarNote}
                            onChange={(e) =>
                              setStarNoteMap((prev) => ({ ...prev, [j.id]: e.target.value }))
                            }
                            placeholder="Keterangan tanda bintang (mis. Refleksi sangat jelas)..."
                            className="flex-1 px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                          />
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                          <input
                            type="text"
                            aria-label={`Komentar guru untuk ${stu?.name}`}
                            value={commentMap[j.id] ?? ''}
                            onChange={(e) =>
                              setCommentMap((prev) => ({ ...prev, [j.id]: e.target.value }))
                            }
                            placeholder="Komentar guru pembimbing..."
                            className="sm:col-span-5 px-3 py-2 text-xs border border-slate-300 rounded-lg"
                          />
                          <input
                            type="text"
                            aria-label={`Instruksi tindak lanjut untuk ${stu?.name}`}
                            value={instructionMap[j.id] ?? ''}
                            onChange={(e) =>
                              setInstructionMap((prev) => ({
                                ...prev,
                                [j.id]: e.target.value,
                              }))
                            }
                            placeholder="Instruksi tindak lanjut (opsional)..."
                            className="sm:col-span-3 px-3 py-2 text-xs border border-slate-300 rounded-lg"
                          />
                          <div className="sm:col-span-4 flex gap-1.5">
                            <button
                              type="button"
                              disabled={waitingAdminFirst || isReadOnlyArchive || isBusy}
                              onClick={async () => {
                                setValidatingTeacherJournalId(j.id);
                                try {
                                  const res = await reviewJournal({
                                    journalId: j.id,
                                    comment: commentMap[j.id] ?? '',
                                    followUpInstruction: instructionMap[j.id],
                                    starRating: currentStar,
                                    starNote: currentStarNote.trim() || undefined,
                                    verdict: 'Completed',
                                  });
                                  if (!res.ok) {
                                    setFeedback({ ok: false, message: res.message });
                                    return;
                                  }
                                  let okCount = 0;
                                  let failCount = 0;
                                  for (const valId of selectedValIds) {
                                    const vr = await validateAttendanceByTeacher({
                                      validationId: valId,
                                      verdict: 'Valid',
                                      notes: `Disahkan sekaligus bersama jurnal periode ${j.periodStartDate || j.date}.`,
                                    });
                                    if (vr.ok) okCount += 1;
                                    else failCount += 1;
                                  }
                                  const extraMsg =
                                    okCount > 0 || failCount > 0
                                      ? ` · ${okCount} absensi ikut disahkan Guru${failCount > 0 ? ` (${failCount} gagal)` : ''}.`
                                      : '';
                                  setFeedback({ ok: true, message: `${res.message}${extraMsg}` });
                                  setCommentMap((prev) => ({ ...prev, [j.id]: '' }));
                                  setInstructionMap((prev) => ({ ...prev, [j.id]: '' }));
                                  setStarNoteMap((prev) => ({ ...prev, [j.id]: '' }));
                                  setJournalValSelectMap((prev) => {
                                    const next = { ...prev };
                                    delete next[j.id];
                                    return next;
                                  });
                                } finally {
                                  setValidatingTeacherJournalId(null);
                                }
                              }}
                              className="flex-1 px-3 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg whitespace-nowrap disabled:opacity-50"
                            >
                              {isBusy
                                ? 'Memvalidasi...'
                                : selectedValIds.length > 0
                                ? `Simpan ★ & Sah (${selectedValIds.length} Absen)`
                                : 'Simpan ★ & Selesai'}
                            </button>
                          </div>
                        </div>
                        <QuickNoteChips
                          presets={TEACHER_JOURNAL_QUICK_NOTES}
                          onPick={(note) =>
                            setCommentMap((prev) => ({
                              ...prev,
                              [j.id]: prev[j.id]?.trim() ? `${prev[j.id].trim()} ${note}` : note,
                            }))
                          }
                        />
                      </div>
                    );
                  })()}
                </article>
              );
            })
                )}
              </div>
            );
          })()}
        </div>
      )}

      {/* 4. WARNING CENTER */}
      {activeTab === 'warning' && (
        <div className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h1 className="text-xl font-bold text-slate-900">Warning Center</h1>
              <p className="text-sm text-slate-600 mt-0.5">
                Alur penanganan masalah: New → Assigned → In Progress → Waiting Response → Resolved → Closed.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={async () => {
                  const count = await runAutoWarningScan();
                  setFeedback({
                    ok: true,
                    message:
                      count > 0
                        ? `${count} warning otomatis baru terdeteksi dan ditambahkan.`
                        : 'Pemindaian selesai. Tidak ada pelanggaran ambang batas baru.',
                  });
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-blue-800 border border-blue-200 bg-blue-50 hover:bg-blue-100 rounded-lg"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                Pindai Otomatis
              </button>
              <button
                type="button"
                onClick={() => setManualModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                Buat Warning Manual
              </button>
            </div>
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
            <button
              type="button"
              onClick={() => setWarningFilter('open')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md ${
                warningFilter === 'open' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Aktif ({openWarnings.length})
            </button>
            <button
              type="button"
              onClick={() => setWarningFilter('all')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md ${
                warningFilter === 'all' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Semua Riwayat ({myWarnings.length})
            </button>
          </div>

          {(warningFilter === 'open' ? openWarnings : myWarnings).length === 0 ? (
            <EmptyState
              title="Tidak Ada Warning Aktif"
              description="Semua masalah siswa bimbingan telah diselesaikan."
            />
          ) : (
            <div className="space-y-3">
              {(warningFilter === 'open' ? openWarnings : myWarnings).map((w) => {
                const stu = myStudents.find((s) => s.id === w.studentId);
                const loc = db.practiceLocations.find((l) => l.id === w.locationId);
                const chosenNext = warningNextMap[w.id] ?? w.status;
                return (
                  <div
                    key={w.id}
                    className="bg-white border border-slate-200 rounded-xl p-5 space-y-3"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2 text-xs text-slate-600">
                          <PriorityLabel priority={w.priority} />
                          <span>·</span>
                          <span>{w.category}</span>
                          <span>·</span>
                          <span>Sumber: {w.source}</span>
                        </div>
                        <h2 className="text-base font-semibold text-slate-900 mt-1">
                          {stu?.name} — {w.title}
                        </h2>
                        <p className="text-xs text-slate-600">{loc?.name}</p>
                      </div>
                      <StatusLabel value={w.status} />
                    </div>

                    <p className="text-sm text-slate-700">{w.description}</p>

                    {w.studentResponse && (
                      <p className="text-xs text-blue-800 bg-blue-50 border border-blue-200 rounded-lg px-3 py-2">
                        Respons Siswa: {w.studentResponse}
                      </p>
                    )}

                    <div className="pt-2 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                      <select
                        aria-label={`Ubah status warning ${w.title}`}
                        value={chosenNext}
                        onChange={(e) =>
                          setWarningNextMap((prev) => ({
                            ...prev,
                            [w.id]: e.target.value as WarningStatus,
                          }))
                        }
                        className="sm:col-span-3 px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                      >
                        <option value="New">New</option>
                        <option value="Assigned">Assigned</option>
                        <option value="In Progress">In Progress</option>
                        <option value="Waiting Response">Waiting Response</option>
                        <option value="Resolved">Resolved</option>
                        <option value="Closed">Closed</option>
                      </select>
                      <input
                        type="text"
                        aria-label={`Catatan tindak lanjut ${w.title}`}
                        value={warningNoteMap[w.id] ?? w.followUpNotes}
                        onChange={(e) =>
                          setWarningNoteMap((prev) => ({
                            ...prev,
                            [w.id]: e.target.value,
                          }))
                        }
                        placeholder="Catatan tindak lanjut guru..."
                        className="sm:col-span-6 px-3 py-2 text-xs border border-slate-300 rounded-lg"
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          const res = await updateWarningStatus({
                            warningId: w.id,
                            nextStatus: chosenNext,
                            followUpNotes: warningNoteMap[w.id] ?? w.followUpNotes,
                          });
                          setFeedback({ ok: res.ok, message: res.message });
                        }}
                        className="sm:col-span-3 px-3 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg whitespace-nowrap"
                      >
                        Simpan Tindak Lanjut
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 5. REKAP & KOREKSI */}
      {activeTab === 'rekap' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h1 className="text-xl font-bold text-slate-900">
                Rekap Absensi &amp; Persetujuan Koreksi
              </h1>
              <p className="text-sm text-slate-600 mt-0.5">
                Filter lintas tempat praktik atau unduh laporan rekap dalam format CSV.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 self-start">
              <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
                <button
                  type="button"
                  onClick={() => setRekapSubView('list')}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                    rekapSubView === 'list' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  Tabel Rekap &amp; Koreksi
                </button>
                <button
                  type="button"
                  onClick={() => setRekapSubView('recap')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                    rekapSubView === 'recap' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                  Rekap &amp; Cetak Absen
                </button>
                <button
                  type="button"
                  onClick={() => setRekapSubView('kalender')}
                  className={`inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                    rekapSubView === 'kalender' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                  Kalender Bulanan
                </button>
              </div>
              {rekapSubView === 'list' && (
                <button
                  type="button"
                  onClick={handleExportRekapCsv}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  Ekspor Rekap CSV
                </button>
              )}
            </div>
          </div>

          {rekapSubView === 'recap' ? (
            <AttendanceRecapPanel
              attendanceRecords={myAttendance}
              students={myStudents}
              teachers={db.teachers}
              practiceAdmins={db.practiceAdmins}
              locations={db.practiceLocations}
              placements={db.placements.filter((p) => myStudentIds.has(p.studentId))}
              activityLogs={db.activityLogs}
              today={today}
              title={`Rekap Absensi Siswa Bimbingan — ${teacher?.name ?? 'Guru Pembimbing'}`}
              onFeedback={setFeedback}
            />
          ) : rekapSubView === 'kalender' ? (
            <MonthlyAttendanceCalendarPanel
              students={myStudents}
              attendanceRecords={myAttendance}
              schedules={db.schedules}
              leaveRequests={db.leaveRequests.filter((r) => myStudentIds.has(r.studentId))}
              defaultMonth={today.slice(0, 7)}
              title="Tampilan Absen Bulanan Siswa Bimbingan"
            />
          ) : (
            <>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-white border border-slate-200 rounded-xl p-4">
            <div>
              <label htmlFor="rk-search" className="block text-xs font-semibold text-slate-700 mb-1">
                Cari Siswa / Kelas
              </label>
              <input
                id="rk-search"
                type="text"
                value={rekapSearch}
                onChange={(e) => setRekapSearch(e.target.value)}
                placeholder="Nama siswa atau kelas..."
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label htmlFor="rk-loc" className="block text-xs font-semibold text-slate-700 mb-1">
                Tempat Praktik
              </label>
              <select
                id="rk-loc"
                value={rekapLocation}
                onChange={(e) => setRekapLocation(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
              >
                <option value="all">Semua Lokasi</option>
                {db.practiceLocations.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="rk-status" className="block text-xs font-semibold text-slate-700 mb-1">
                Status Absensi
              </label>
              <select
                id="rk-status"
                value={rekapStatus}
                onChange={(e) => setRekapStatus(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
              >
                <option value="all">Semua Status</option>
                <option value="Hadir">Hadir</option>
                <option value="Terlambat">Terlambat</option>
                <option value="Tugas Luar">Tugas Luar</option>
                <option value="Izin">Izin</option>
                <option value="Sakit">Sakit</option>
                <option value="Alpa">Alpa</option>
              </select>
            </div>
          </div>

          {(() => {
            const q = rekapTableQuery.trim().toLowerCase();
            const toggleRekapSort = (key: string) =>
              setRekapSort((prev) =>
                prev.key === key
                  ? { key, dir: prev.dir === 'asc' ? 'desc' : 'asc' }
                  : { key, dir: 'asc' }
              );
            const rows = filteredRekap
              .filter((att) => {
                if (!q) return true;
                const stu = myStudents.find((s) => s.id === att.studentId);
                const loc = db.practiceLocations.find((l) => l.id === att.locationId);
                const eff = getEffectiveAttendanceStatus(att, today);
                return [
                  att.date,
                  stu?.name,
                  stu?.nis,
                  loc?.name,
                  att.taskRole,
                  att.externalTaskDetail,
                  eff,
                  att.validationStatus,
                ]
                  .filter(Boolean)
                  .join(' ')
                  .toLowerCase()
                  .includes(q);
              })
              .sort((a, b) => {
                const getVal = (att: typeof a) => {
                  const stu = myStudents.find((s) => s.id === att.studentId);
                  const loc = db.practiceLocations.find((l) => l.id === att.locationId);
                  switch (rekapSort.key) {
                    case 'student':
                      return stu?.name ?? '';
                    case 'location':
                      return loc?.name ?? '';
                    case 'role':
                      return att.taskRole;
                    case 'time':
                      return att.checkInTime ?? '';
                    case 'status':
                      return getEffectiveAttendanceStatus(att, today);
                    case 'validation':
                      return att.validationStatus;
                    case 'date':
                    default:
                      return att.date;
                  }
                };
                return compareTableValues(getVal(a), getVal(b), rekapSort.dir);
              });
            return (
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <TableToolbar
                  searchQuery={rekapTableQuery}
                  onSearchChange={setRekapTableQuery}
                  sortKey={rekapSort.key}
                  sortDir={rekapSort.dir}
                  sortOptions={[
                    { key: 'date', label: 'Tanggal' },
                    { key: 'student', label: 'Siswa' },
                    { key: 'location', label: 'Tempat Praktik' },
                    { key: 'role', label: 'Peran Tugas' },
                    { key: 'time', label: 'Check-in' },
                    { key: 'status', label: 'Kehadiran' },
                    { key: 'validation', label: 'Validasi' },
                  ]}
                  onSortKeyChange={(key) => setRekapSort((p) => ({ ...p, key }))}
                  onToggleSortDir={() =>
                    setRekapSort((p) => ({
                      ...p,
                      dir: p.dir === 'asc' ? 'desc' : 'asc',
                    }))
                  }
                  filteredCount={rows.length}
                  totalCount={filteredRekap.length}
                  placeholder="Cari tanggal, siswa, tempat, peran, status..."
                  onReset={() => {
                    setRekapTableQuery('');
                    setRekapSort({ key: 'date', dir: 'desc' });
                  }}
                />
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                        <th className="py-3 px-3 w-12 text-center">No</th>
                        <SortableTh
                          label="Tanggal"
                          sortKey="date"
                          activeSortKey={rekapSort.key}
                          sortDir={rekapSort.dir}
                          onSort={toggleRekapSort}
                          className="py-3 px-4"
                        />
                        <SortableTh
                          label="Siswa"
                          sortKey="student"
                          activeSortKey={rekapSort.key}
                          sortDir={rekapSort.dir}
                          onSort={toggleRekapSort}
                          className="py-3 px-4"
                        />
                        <SortableTh
                          label="Tempat Praktik"
                          sortKey="location"
                          activeSortKey={rekapSort.key}
                          sortDir={rekapSort.dir}
                          onSort={toggleRekapSort}
                          className="py-3 px-4"
                        />
                        <SortableTh
                          label="Peran Tugas"
                          sortKey="role"
                          activeSortKey={rekapSort.key}
                          sortDir={rekapSort.dir}
                          onSort={toggleRekapSort}
                          className="py-3 px-4"
                        />
                        <SortableTh
                          label="Check-in / Out"
                          sortKey="time"
                          activeSortKey={rekapSort.key}
                          sortDir={rekapSort.dir}
                          onSort={toggleRekapSort}
                          className="py-3 px-4"
                        />
                        <SortableTh
                          label="Kehadiran"
                          sortKey="status"
                          activeSortKey={rekapSort.key}
                          sortDir={rekapSort.dir}
                          onSort={toggleRekapSort}
                          className="py-3 px-4"
                        />
                        <SortableTh
                          label="Validasi"
                          sortKey="validation"
                          activeSortKey={rekapSort.key}
                          sortDir={rekapSort.dir}
                          onSort={toggleRekapSort}
                          className="py-3 px-4"
                        />
                        <th className="py-3 px-4 text-right">Kelola Data</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {rows.length === 0 ? (
                        <tr>
                          <td colSpan={9} className="py-6 px-4 text-center text-xs text-slate-500">
                            Tidak ada data absensi yang sesuai pencarian.
                          </td>
                        </tr>
                      ) : (
                        rows.map((att, idx) => {
                          const stu = myStudents.find((s) => s.id === att.studentId);
                          const loc = db.practiceLocations.find((l) => l.id === att.locationId);
                          const existingVal = db.attendanceValidations.find(
                            (v) => v.attendanceId === att.id
                          );
                          const outStatus = deriveCheckOutStatusForRecord(att);
                          const effectiveStatus = getEffectiveAttendanceStatus(att, today);
                          const editLogs = attEditHistoryMap.get(att.id) ?? [];
                          const isEdited = editLogs.length > 0;
                          return (
                            <tr
                              key={att.id}
                              className={isEdited ? EDITED_ATTENDANCE_ROW_CLASS : 'hover:bg-slate-50'}
                            >
                              <td className="py-3 px-3 text-center font-mono tabular-nums text-xs text-slate-500">
                                {idx + 1}
                              </td>
                              <td className="py-3 px-4 font-mono tabular-nums whitespace-nowrap">
                                {att.date}
                              </td>
                              <td className="py-3 px-4 font-medium text-slate-900 whitespace-nowrap">
                                {stu?.name}
                              </td>
                              <td className="py-3 px-4 text-xs text-slate-600">
                                {loc?.name}
                              </td>
                              <td className="py-3 px-4 text-xs text-slate-700">
                                <span className="font-medium text-slate-900 block">{att.taskRole}</span>
                                {att.externalTaskDetail && (
                                  <span className="block text-[11px] text-indigo-700 mt-0.5">
                                    Tugas Luar: {att.externalTaskDetail}
                                  </span>
                                )}
                                <AttendanceSelfieProofBadge
                                  photoProofUrl={att.photoProofUrl}
                                  photoProofName={att.photoProofName}
                                  distanceMeters={att.attendanceType === 'tugas_luar' ? att.distanceMeters : null}
                                  studentName={stu?.name}
                                  date={att.date}
                                />
                              </td>
                              <td className="py-3 px-4 font-mono tabular-nums text-xs whitespace-nowrap">
                                {att.checkInTime ?? '—'} / {att.checkOutTime ?? '—'}
                                {att.overtimeMinutes ? (
                                  <span className="block text-[11px] font-sans text-purple-700 mt-0.5">
                                    Lembur +{att.overtimeMinutes}m
                                  </span>
                                ) : null}
                              </td>
                              <td className="py-3 px-4">
                                <div className="flex flex-wrap items-center gap-1">
                                  <StatusLabel value={effectiveStatus} />
                                  {effectiveStatus !== 'Alpa' &&
                                    outStatus &&
                                    outStatus !== 'Tugas Luar' && (
                                      <StatusLabel value={outStatus} />
                                    )}
                                </div>
                              </td>
                              <td className="py-3 px-4">
                                <div className="space-y-1">
                                  <StatusLabel value={att.validationStatus} />
                                  <AttendanceEditBadge logs={editLogs} compact />
                                  {existingVal ? (
                                    <span
                                      className={`block text-[11px] font-semibold ${
                                        existingVal.teacherVerdict
                                          ? existingVal.teacherVerdict === 'Valid'
                                            ? 'text-emerald-700'
                                            : 'text-amber-700'
                                          : 'text-blue-700'
                                      }`}
                                    >
                                      {existingVal.teacherVerdict
                                        ? `Guru: ${existingVal.teacherVerdict}`
                                        : 'Guru: Siap Divalidasi'}
                                    </span>
                                  ) : (
                                    <span className="block text-[11px] text-slate-500">
                                      Menunggu Admin:{' '}
                                      {resolveLocationAdminNames({
                                        locationId: att.locationId,
                                        practiceAdmins: db.practiceAdmins,
                                      })}
                                    </span>
                                  )}
                                  {existingVal?.teacherNotes && (
                                    <span className="block text-[11px] text-slate-600 max-w-[180px] truncate" title={existingVal.teacherNotes}>
                                      {existingVal.teacherNotes}
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className="py-3 px-4 text-right whitespace-nowrap">
                                <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                                  {existingVal ? (
                                    <button
                                      type="button"
                                      disabled={isReadOnlyArchive}
                                      onClick={() => {
                                        setTeacherValTarget({ attendance: att, validation: existingVal });
                                        setTeacherVerdict(existingVal.teacherVerdict ?? 'Valid');
                                        setTeacherValNotes(existingVal.teacherNotes ?? '');
                                      }}
                                      className="px-2 py-1 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg disabled:opacity-50"
                                    >
                                      {existingVal.teacherVerdict ? 'Ubah Validasi Guru' : 'Validasi Guru'}
                                    </button>
                                  ) : (
                                    <span
                                      title={`Menunggu konfirmasi Admin: ${resolveLocationAdminNames({
                                        locationId: att.locationId,
                                        practiceAdmins: db.practiceAdmins,
                                      })}`}
                                      className="px-2 py-1 text-[11px] font-medium text-slate-500 bg-slate-100 rounded-lg"
                                    >
                                      Tunggu{' '}
                                      {resolveLocationAdminNames({
                                        locationId: att.locationId,
                                        practiceAdmins: db.practiceAdmins,
                                      })}
                                    </span>
                                  )}
                                  <button
                                    type="button"
                                    disabled={isReadOnlyArchive}
                                    onClick={() => setEditingAtt(att)}
                                    className="px-2 py-1 text-xs font-semibold text-amber-800 border border-amber-300 bg-amber-50 hover:bg-amber-100 rounded-lg disabled:opacity-50"
                                  >
                                    Edit Absen
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isReadOnlyArchive}
                                    onClick={() =>
                                      setConfirmDialog({
                                        title: 'Hapus Data Absensi',
                                        message: `Hapus catatan absensi tanggal ${att.date} untuk ${stu?.name ?? 'siswa'}?`,
                                        confirmLabel: 'Ya, Hapus Absensi',
                                        tone: 'danger',
                                        withReason: true,
                                        defaultReason: 'Dihapus oleh Guru Pembimbing',
                                        onConfirm: async (reason) => {
                                          const res = await deleteAttendanceRecord(
                                            att.id,
                                            reason || 'Dihapus oleh Guru Pembimbing'
                                          );
                                          setFeedback({ ok: res.ok, message: res.message });
                                        },
                                      })
                                    }
                                    className="px-2 py-1 text-xs font-semibold text-red-700 border border-red-200 bg-red-50 hover:bg-red-100 rounded-lg disabled:opacity-50"
                                  >
                                    Hapus
                                  </button>
                                  {existingVal && (
                                    <>
                                      <button
                                        type="button"
                                        disabled={isReadOnlyArchive}
                                        onClick={() => setEditingVal(existingVal)}
                                        className="px-2 py-1 text-xs font-semibold text-amber-800 border border-amber-300 bg-amber-50 hover:bg-amber-100 rounded-lg disabled:opacity-50"
                                      >
                                        Edit Nilai
                                      </button>
                                      <button
                                        type="button"
                                        disabled={isReadOnlyArchive}
                                        onClick={() =>
                                          setConfirmDialog({
                                            title: 'Hapus Penilaian Kompetensi',
                                            message: `Hapus nilai kompetensi tanggal ${att.date} untuk ${stu?.name ?? 'siswa'}?`,
                                            confirmLabel: 'Ya, Hapus Nilai',
                                            tone: 'danger',
                                            withReason: true,
                                            defaultReason: 'Dihapus oleh Guru Pembimbing',
                                            onConfirm: async (reason) => {
                                              const res = await deleteValidationScore(
                                                existingVal.id,
                                                reason || 'Dihapus oleh Guru Pembimbing'
                                              );
                                              setFeedback({ ok: res.ok, message: res.message });
                                            },
                                          })
                                        }
                                        className="px-2 py-1 text-xs font-semibold text-red-700 border border-red-200 bg-red-50 hover:bg-red-100 rounded-lg disabled:opacity-50"
                                      >
                                        Hapus Nilai
                                      </button>
                                    </>
                                  )}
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
            );
          })()}

          {/* Pending Correction & Leave Approvals for Guru */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section className="bg-white border border-slate-200 rounded-xl p-5">
              <h2 className="text-base font-semibold text-slate-900 mb-3">
                Permintaan Koreksi Menunggu Persetujuan
              </h2>
              {db.attendanceCorrections.filter(
                (c) =>
                  myStudentIds.has(c.studentId) && c.status === 'Waiting Verification'
              ).length === 0 ? (
                <p className="text-sm text-slate-600">Tidak ada koreksi tertunda.</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {db.attendanceCorrections
                    .filter(
                      (c) =>
                        myStudentIds.has(c.studentId) &&
                        c.status === 'Waiting Verification'
                    )
                    .map((c) => {
                      const stu = myStudents.find((s) => s.id === c.studentId);
                      return (
                        <div key={c.id} className="py-3 space-y-2">
                          <div className="text-sm font-semibold text-slate-900">
                            {stu?.name} · {c.issueType}
                          </div>
                          <p className="text-xs text-slate-600">{c.reason}</p>
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={async () => {
                                const res = await reviewCorrectionRequest(
                                  c.id,
                                  'Approved',
                                  'Disetujui oleh guru pembimbing'
                                );
                                setFeedback({ ok: res.ok, message: res.message });
                              }}
                              className="px-3 py-1.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg"
                            >
                              Setujui
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setConfirmDialog({
                                  title: 'Tolak Permintaan Koreksi',
                                  message: `Tolak permintaan koreksi (${c.issueType}) dari ${stu?.name ?? 'siswa'}?`,
                                  confirmLabel: 'Ya, Tolak Koreksi',
                                  tone: 'danger',
                                  withReason: true,
                                  defaultReason: 'Ditolak karena bukti belum memadai',
                                  onConfirm: async (reason) => {
                                    const res = await reviewCorrectionRequest(
                                      c.id,
                                      'Rejected',
                                      reason || 'Ditolak karena bukti belum memadai'
                                    );
                                    setFeedback({ ok: res.ok, message: res.message });
                                  },
                                })
                              }
                              className="px-3 py-1.5 text-xs font-semibold text-red-700 border border-red-200 bg-red-50 hover:bg-red-100 rounded-lg"
                            >
                              Tolak
                            </button>
                          </div>
                        </div>
                      );
                    })}
                </div>
              )}
            </section>

            <section className="bg-white border border-slate-200 rounded-xl p-5">
              <h2 className="text-base font-semibold text-slate-900 mb-3">
                Pengajuan Izin / Sakit Menunggu Verifikasi
              </h2>
              {db.leaveRequests.filter(
                (r) =>
                  myStudentIds.has(r.studentId) &&
                  (r.status === 'Waiting Verification' ||
                    r.status === 'Late Submission')
              ).length === 0 ? (
                <p className="text-sm text-slate-600">Tidak ada pengajuan tertunda.</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {db.leaveRequests
                    .filter(
                      (r) =>
                        myStudentIds.has(r.studentId) &&
                        (r.status === 'Waiting Verification' ||
                          r.status === 'Late Submission')
                    )
                    .map((r) => {
                      const stu = myStudents.find((s) => s.id === r.studentId);
                      return (
                        <div key={r.id} className="py-3 space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-semibold text-slate-900">
                              {stu?.name} · {r.kind.toUpperCase()} ({r.targetDate})
                            </span>
                            <StatusLabel value={r.status} />
                          </div>
                          <p className="text-xs text-slate-600 flex flex-wrap items-center gap-x-2 gap-y-1">
                            <span>
                              {r.reason} · Lampiran: {r.attachmentName}
                            </span>
                            {r.attachmentUrl && sanitizeExternalHttpUrl(r.attachmentUrl).normalized && (
                              <a
                                href={sanitizeExternalHttpUrl(r.attachmentUrl).normalized!}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-blue-700 font-semibold hover:underline"
                              >
                                <ExternalLink className="w-3 h-3" aria-hidden="true" />
                                Buka Lampiran (Drive/Sosmed)
                              </a>
                            )}
                          </p>
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={async () => {
                                const res = await reviewLeaveOrSickRequest(
                                  r.id,
                                  'Approved',
                                  'Disetujui guru pembimbing'
                                );
                                setFeedback({ ok: res.ok, message: res.message });
                              }}
                              className="px-3 py-1.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg"
                            >
                              Setujui
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setConfirmDialog({
                                  title: 'Tolak Pengajuan Izin / Sakit',
                                  message: `Tolak pengajuan ${r.kind.toUpperCase()} (${r.targetDate}) dari ${stu?.name ?? 'siswa'}?`,
                                  confirmLabel: 'Ya, Tolak Pengajuan',
                                  tone: 'danger',
                                  withReason: true,
                                  defaultReason: 'Ditolak oleh guru pembimbing',
                                  onConfirm: async (reason) => {
                                    const res = await reviewLeaveOrSickRequest(
                                      r.id,
                                      'Rejected',
                                      reason || 'Ditolak oleh guru pembimbing'
                                    );
                                    setFeedback({ ok: res.ok, message: res.message });
                                  },
                                })
                              }
                              className="px-3 py-1.5 text-xs font-semibold text-red-700 border border-red-200 bg-red-50 hover:bg-red-100 rounded-lg"
                            >
                              Tolak
                            </button>
                          </div>
                        </div>
                      );
                    })}
                </div>
              )}
            </section>
          </div>
            </>
          )}
        </div>
      )}

      {activeTab === 'cari_siswa' && (
        <StudentSearchDetailPanel
          db={db}
          students={myStudents}
          today={today}
          heading="Pencarian & Detail Lengkap Siswa Bimbingan"
          subheading="Cari siswa bimbingan berdasarkan Nama, NIS (kunci unik), Kelas, Jurusan, atau Tempat Praktik."
          canUnlockJournal
          onUnlockJournal={async (studentId) => {
            const res = await unlockStudentJournalLock(studentId);
            setFeedback({ ok: res.ok, message: res.message });
          }}
          canInspectLocation
          onInspectLocation={(id) => setDetailLocationId(id)}
          isReadOnlyArchive={isReadOnlyArchive}
        />
      )}

      {activeTab === 'portofolio' && (
        <div className="space-y-4">
          <div>
            <h1 className="text-xl font-bold text-slate-900">Portofolio Siswa Bimbingan</h1>
            <p className="text-sm text-slate-600 mt-0.5">
              Tinjau dan unduh portofolio PKL lengkap beserta capaian kehadiran, jurnal, bintang, dan nilai siswa bimbingan.
            </p>
          </div>
          <StudentPortfolioRecapPanel
            students={myStudents}
            users={db.users}
            teachers={db.teachers}
            locations={db.practiceLocations}
            practiceAdmins={db.practiceAdmins}
            placements={db.placements.filter((p) => myStudentIds.has(p.studentId))}
            attendanceRecords={myAttendance}
            attendanceValidations={db.attendanceValidations}
            dailyJournals={myJournals}
            journalReviews={db.journalReviews}
            settings={db.settings}
            today={today}
            onFeedback={setFeedback}
          />
        </div>
      )}

      {activeTab === 'panduan' && (
        <RoleTutorialAndMindMapPage
          defaultRole="guru"
          activeUserRole={currentUser?.role}
          onNavigateTab={setActiveTab}
        />
      )}

      {/* Modal: Buat Warning Manual */}
      <Modal
        open={manualModalOpen}
        onClose={() => setManualModalOpen(false)}
        title="Buat Warning Masalah Manual"
      >
        <form onSubmit={handleCreateManualWarning} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="mw-stu" className="block text-xs font-semibold text-slate-700 mb-1">
                Siswa
              </label>
              <select
                id="mw-stu"
                value={manStudentId}
                onChange={(e) => setManStudentId(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                {myStudents.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="mw-pri" className="block text-xs font-semibold text-slate-700 mb-1">
                Prioritas
              </label>
              <select
                id="mw-pri"
                value={manPriority}
                onChange={(e) => setManPriority(e.target.value as WarningPriority)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="Critical">Critical</option>
                <option value="High">High</option>
                <option value="Medium">Medium</option>
              </select>
            </div>
          </div>
          <div>
            <label htmlFor="mw-cat" className="block text-xs font-semibold text-slate-700 mb-1">
              Kategori Masalah
            </label>
            <input
              id="mw-cat"
              type="text"
              value={manCategory}
              onChange={(e) => setManCategory(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label htmlFor="mw-title" className="block text-xs font-semibold text-slate-700 mb-1">
              Judul Masalah
            </label>
            <input
              id="mw-title"
              type="text"
              required
              value={manTitle}
              onChange={(e) => setManTitle(e.target.value)}
              placeholder="Contoh: Perlu pendampingan komunikasi pelanggan"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label htmlFor="mw-desc" className="block text-xs font-semibold text-slate-700 mb-1">
              Deskripsi &amp; Kronologi
            </label>
            <textarea
              id="mw-desc"
              rows={3}
              required
              value={manDesc}
              onChange={(e) => setManDesc(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setManualModalOpen(false)}
              className="px-4 py-2 text-xs font-semibold text-slate-700 border border-slate-300 rounded-lg"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg"
            >
              Terbitkan Warning
            </button>
          </div>
        </form>
      </Modal>

      <PlacementEditModal
        open={newPlacementOpen || Boolean(editingPlacement)}
        onClose={() => {
          setNewPlacementOpen(false);
          setEditingPlacement(null);
        }}
        initialPlacement={editingPlacement}
        defaultStudentId={newPlacementStudentId}
        studentsList={myStudents}
        defaultStatus="Menunggu Validasi Admin"
        onFeedback={setFeedback}
      />

      <BulkPlacementModal
        open={bulkPlaceOpen}
        onClose={() => setBulkPlaceOpen(false)}
        selectedStudents={myStudents.filter((s) => selectedPlaceIds.includes(s.id))}
        onSuccess={() => setSelectedPlaceIds([])}
        onFeedback={setFeedback}
      />

      <ConfirmDialog
        open={Boolean(confirmDialog)}
        onClose={() => setConfirmDialog(null)}
        title={confirmDialog?.title ?? ''}
        message={confirmDialog?.message ?? ''}
        confirmLabel={confirmDialog?.confirmLabel}
        tone={confirmDialog?.tone ?? 'danger'}
        withReason={confirmDialog?.withReason}
        reasonRequired={confirmDialog?.reasonRequired}
        defaultReason={confirmDialog?.defaultReason}
        onConfirm={async (reason) => {
          await confirmDialog?.onConfirm(reason);
        }}
      />

      <AttendanceEditModal
        record={editingAtt}
        studentName={db.students.find((s) => s.id === editingAtt?.studentId)?.name ?? 'Siswa'}
        onClose={() => setEditingAtt(null)}
        onFeedback={setFeedback}
      />
      <JournalAdminEditModal
        journal={editingJournal}
        studentName={db.students.find((s) => s.id === editingJournal?.studentId)?.name ?? 'Siswa'}
        onClose={() => setEditingJournal(null)}
        onFeedback={setFeedback}
      />
      <ValidationScoreEditModal
        validation={editingVal}
        studentName={
          db.students.find(
            (s) =>
              s.id ===
              db.attendanceRecords.find((a) => a.id === editingVal?.attendanceId)?.studentId
          )?.name ?? 'Siswa'
        }
        onClose={() => setEditingVal(null)}
        onFeedback={setFeedback}
      />
      <JournalReviewEditModal
        review={editingReview}
        studentName={
          db.students.find(
            (s) =>
              s.id ===
              db.dailyJournals.find((j) => j.id === editingReview?.journalId)?.studentId
          )?.name ?? 'Siswa'
        }
        onClose={() => setEditingReview(null)}
        onFeedback={setFeedback}
      />

      {/* Modal: Validasi Absensi oleh Guru Pembimbing (Setelah Validasi Industri) */}
      <Modal
        open={Boolean(teacherValTarget)}
        onClose={() => setTeacherValTarget(null)}
        title="Validasi Absensi oleh Guru Pembimbing"
      >
        {teacherValTarget && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const res = await validateAttendanceByTeacher({
                validationId: teacherValTarget.validation.id,
                verdict: teacherVerdict,
                notes: teacherValNotes,
              });
              setFeedback({ ok: res.ok, message: res.message });
              if (res.ok) setTeacherValTarget(null);
            }}
            className="space-y-4"
          >
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs space-y-1">
              <div className="font-semibold text-slate-900">
                {myStudents.find((s) => s.id === teacherValTarget.attendance.studentId)?.name ?? 'Siswa'} ·{' '}
                {teacherValTarget.attendance.date}
              </div>
              <div className="text-slate-600">
                Validasi Industri:{' '}
                <span className="font-semibold">
                  {db.practiceAdmins.find((a) => a.id === teacherValTarget.validation.validatorId)?.name ??
                    teacherValTarget.validation.validatorId}
                </span>{' '}
                ({teacherValTarget.validation.finalAttendanceStatus})
              </div>
              {teacherValTarget.validation.notes && (
                <div className="text-slate-600">Catatan Industri: {teacherValTarget.validation.notes}</div>
              )}
            </div>
            <div>
              <label htmlFor="tv-verdict" className="block text-xs font-semibold text-slate-700 mb-1">
                Keputusan Validasi Guru
              </label>
              <select
                id="tv-verdict"
                value={teacherVerdict}
                onChange={(e) =>
                  setTeacherVerdict(e.target.value as 'Valid' | 'Perlu Pembinaan' | 'Ditolak')
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="Valid">Valid (Sesuai Laporan Industri)</option>
                <option value="Perlu Pembinaan">Perlu Pembinaan</option>
                <option value="Ditolak">Ditolak</option>
              </select>
            </div>
            <div>
              <label htmlFor="tv-notes" className="block text-xs font-semibold text-slate-700 mb-1">
                Catatan Guru Pembimbing
              </label>
              <textarea
                id="tv-notes"
                rows={3}
                value={teacherValNotes}
                onChange={(e) => setTeacherValNotes(e.target.value)}
                placeholder="Catatan pembinaan atau verifikasi kehadiran..."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setTeacherValTarget(null)}
                className="px-4 py-2 text-xs font-semibold text-slate-700 border border-slate-300 rounded-lg"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg"
              >
                Simpan Validasi Guru
              </button>
            </div>
          </form>
        )}
      </Modal>
      <LocationDetailModal
        location={detailLocation}
        onClose={() => setDetailLocationId(null)}
        canViewQr={false}
        canEdit={currentUser?.role === 'super_admin'}
      />
      <UrgentNotificationModal
        autoOpen={activeTab === 'dashboard'}
        forceOpen={urgentModalOpen}
        onCloseForce={() => setUrgentModalOpen(false)}
        onNavigateTab={setActiveTab}
      />
    </LayoutShell>
  );
};
