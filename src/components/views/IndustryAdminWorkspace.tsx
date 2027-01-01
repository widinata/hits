import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Building2,
  Calendar,
  CheckSquare,
  Compass,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  FileCheck,
  FileSpreadsheet,
  FolderKanban,
  Home,
  Loader2,
  LockOpen,
  MapPin,
  Navigation,
  Printer,
  QrCode,
  RefreshCw,
  Search,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import { useAppStore } from '../../context/AppStore';
import { HOSPITALITY_TASK_ROLE_PRESETS } from '../../data/seedData';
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
  getEffectiveAttendanceStatus,
  hasAdminValidatedJournal,
  normalizeEditableTaskRole,
  parseJournalValidatorInfo,
  sanitizeExternalHttpUrl,
} from '../../domain/rules';
import { downloadExcelWorkbook } from '../../lib/excelAndPdf';
import { sanitizeStoredPhotoUrl } from '../../lib/googleMapsUrl';
import type {
  AttendanceRecord,
  AttendanceStatus,
  AttendanceValidation,
  DailyJournal,
  GooglePlacePhoto,
  GooglePlaceReview,
  JournalReview,
  StudentPlacement,
} from '../../domain/types';
import {
  GoogleMapsLinkImporter,
  type ResolvedGoogleMapsData,
} from '../shared/GoogleMapsLinkImporter';
import { LocationCoordinatePickerMap } from '../shared/LocationCoordinatePickerMap';
import { LocationPhotoSourceControl } from '../shared/LocationPhotoSourceControl';
import { LayoutShell, type NavDestination } from '../LayoutShell';
import { AttendanceJournalChartsPanel } from '../shared/AttendanceJournalChartsPanel';
import { ConfirmDialog, type ConfirmTone } from '../shared/ConfirmDialog';
import { EmptyState } from '../shared/EmptyState';
import { AttendanceEditBadge, EDITED_ATTENDANCE_ROW_CLASS } from '../shared/AttendanceEditBadge';
import { AttendanceRecapPanel } from '../shared/AttendanceRecapPanel';
import { AttendanceSelfieProofBadge } from '../shared/AttendanceSelfieProofBadge';
import {
  BlockedAttendancePanel,
  countBlockedAndDelayedStudents,
} from '../shared/BlockedAttendancePanel';
import { JournalFiveDayAttendanceTable } from '../shared/JournalFiveDayAttendanceTable';
import { JournalRecapPanel } from '../shared/JournalRecapPanel';
import {
  buildShowcaseLocations,
  LocationDetailModal,
  LocationSlideshow,
} from '../shared/LocationShowcaseAndDetail';
import { Modal } from '../shared/Modal';
import { MonthlyAttendanceCalendarPanel } from '../shared/MonthlyAttendanceCalendarPanel';
import { NotificationAlertPanel } from '../shared/NotificationAlertPanel';
import {
  AttendanceEditModal,
  JournalAdminEditModal,
  JournalReviewEditModal,
  ValidationScoreEditModal,
} from '../shared/OperationalRecordModals';
import { PlacementEditModal } from '../shared/PlacementEditModal';
import { QrBarcodeExportActions, QrCodeGraphic } from '../shared/QrBarcodeToolkit';
import {
  ADMIN_JOURNAL_QUICK_NOTES,
  ATTENDANCE_QUICK_NOTES,
  QuickNoteChips,
} from '../shared/QuickNoteChips';
import { RoleTutorialAndMindMapPage } from '../shared/RoleTutorialAndMindMapPage';
import { StudentReadinessName } from '../shared/StudentReadinessBadge';
import { ScheduleManagerPanel } from '../shared/ScheduleManagerPanel';
import { JournalStarSummaryStrip, StarRatingPicker } from '../shared/StarRatingControl';
import { StatusLabel } from '../shared/StatusLabel';
import { StudentPortfolioRecapPanel } from '../shared/StudentPortfolioRecapPanel';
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
import { OverallDivisionTableCard } from './industry/OverallDivisionTableCard';

const SCORE_DESC: Record<number, string> = {
  1: '1 — Kurang',
  2: '2 — Perlu bimbingan',
  3: '3 — Cukup',
  4: '4 — Baik',
  5: '5 — Sangat baik',
};

export const IndustryAdminWorkspace: React.FC = () => {
  const {
    db,
    currentUser,
    today,
    isReadOnlyArchive,
    validateAttendanceAndEvaluate,
    reviewCorrectionRequest,
    reviewJournal,
    reviewLeaveOrSickRequest,
    refreshLocationQr,
    savePracticeLocation,
    resolveGoogleMapsLink,
    validatePlacementByAdmin,
    bulkUpdatePlacementDivisions,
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
  const [attTableQuery, setAttTableQuery] = useState('');
  const [attTableSort, setAttTableSort] = useState<{ key: string; dir: SortDirection }>({
    key: 'date',
    dir: 'desc',
  });
  const [journalAttSelectMap, setJournalAttSelectMap] = useState<Record<string, string[]>>({});
  const [journalAttScoreMap, setJournalAttScoreMap] = useState<Record<string, number>>({});
  const [validatingJournalId, setValidatingJournalId] = useState<string | null>(null);
  const [reportTableQuery, setReportTableQuery] = useState('');
  const [reportTableSort, setReportTableSort] = useState<{ key: string; dir: SortDirection }>({
    key: 'name',
    dir: 'asc',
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

  const practiceAdmin = useMemo(
    () =>
      db.practiceAdmins.find((a) => a.userId === currentUser?.id) ??
      (currentUser?.role === 'super_admin' ? db.practiceAdmins[0] : undefined),
    [db.practiceAdmins, currentUser?.id, currentUser?.role]
  );

  const location = useMemo(
    () =>
      db.practiceLocations.find((l) => l.id === practiceAdmin?.locationId) ??
      (currentUser?.role === 'super_admin' ? db.practiceLocations[0] : undefined),
    [db.practiceLocations, practiceAdmin?.locationId, currentUser?.role]
  );

  const pendingPlacements = useMemo(
    () =>
      db.placements.filter(
        (p) => p.locationId === location?.id && p.status === 'Menunggu Validasi Admin'
      ),
    [db.placements, location?.id]
  );

  const localPlacements = useMemo(
    () =>
      db.placements.filter(
        (p) => p.locationId === location?.id && p.status === 'Aktif'
      ),
    [db.placements, location?.id]
  );

  const localStudentIds = useMemo(
    () => new Set(localPlacements.map((p) => p.studentId)),
    [localPlacements]
  );

  const localStudents = useMemo(
    () => db.students.filter((s) => localStudentIds.has(s.id)),
    [db.students, localStudentIds]
  );

  const localAttendance = useMemo(
    () =>
      db.attendanceRecords
        .filter((a) => a.locationId === location?.id)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [db.attendanceRecords, location?.id]
  );

  const pendingValidations = useMemo(
    () =>
      localAttendance.filter(
        (a) => a.validationStatus === 'Menunggu validasi'
      ),
    [localAttendance]
  );

  const localCorrections = useMemo(
    () =>
      db.attendanceCorrections.filter((c) => localStudentIds.has(c.studentId)),
    [db.attendanceCorrections, localStudentIds]
  );

  const localJournals = useMemo(
    () =>
      db.dailyJournals
        .filter((j) => j.locationId === location?.id)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [db.dailyJournals, location?.id]
  );

  const localLeaveRequests = useMemo(
    () =>
      db.leaveRequests
        .filter((r) => localStudentIds.has(r.studentId))
        .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt)),
    [db.leaveRequests, localStudentIds]
  );

  const attEditHistoryMap = useMemo(
    () => buildRecordEditHistoryMap(db.activityLogs, ['Absensi', 'Validasi']),
    [db.activityLogs]
  );

  const terblokirBadgeCount = useMemo(
    () =>
      countBlockedAndDelayedStudents({
        students: localStudents,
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
      localStudents,
      today,
    ]
  );

  // Validation + 1-5 Evaluation Modal State
  const [valTarget, setValTarget] = useState<AttendanceRecord | null>(null);
  const [checkInVerdict, setCheckInVerdict] =
    useState<AttendanceValidation['checkInVerdict']>('Valid');
  const [checkOutVerdict, setCheckOutVerdict] =
    useState<AttendanceValidation['checkOutVerdict']>('Valid');
  const [finalStatus, setFinalStatus] = useState<AttendanceStatus>('Hadir');
  const [alignment, setAlignment] =
    useState<AttendanceValidation['activityAlignment']>('Sesuai');
  const [scores, setScores] = useState({
    sikap: 4,
    disiplin: 4,
    keterampilan: 4,
    inisiatif: 4,
  });
  const [valNotes, setValNotes] = useState('');
  const [followUpFlag, setFollowUpFlag] =
    useState<AttendanceValidation['followUpFlag']>('Aman');
  const [valTaskRolePreset, setValTaskRolePreset] = useState<string>(
    HOSPITALITY_TASK_ROLE_PRESETS[0]
  );
  const [valCustomTaskRole, setValCustomTaskRole] = useState<string>('');
  const [syncDivisionToPlacement, setSyncDivisionToPlacement] = useState<boolean>(false);

  const openValidationModal = (att: AttendanceRecord) => {
    const existing = db.attendanceValidations.find(
      (v) => v.attendanceId === att.id
    );
    setValTarget(att);
    const currentRole = normalizeEditableTaskRole(
      att.taskRole,
      HOSPITALITY_TASK_ROLE_PRESETS[0]
    );
    if ((HOSPITALITY_TASK_ROLE_PRESETS as readonly string[]).includes(currentRole)) {
      setValTaskRolePreset(currentRole);
      setValCustomTaskRole('');
    } else {
      setValTaskRolePreset('Lainnya');
      setValCustomTaskRole(currentRole);
    }
    setSyncDivisionToPlacement(false);
    setCheckInVerdict(existing?.checkInVerdict ?? 'Valid');
    setCheckOutVerdict(
      existing?.checkOutVerdict ?? (att.checkOutTime ? 'Valid' : 'Belum')
    );
    setFinalStatus(existing?.finalAttendanceStatus ?? att.attendanceStatus);
    setAlignment(existing?.activityAlignment ?? 'Sesuai');
    setScores(
      existing?.scores ?? {
        sikap: 4,
        disiplin: 4,
        keterampilan: 4,
        inisiatif: 4,
      }
    );
    setValNotes(existing?.notes ?? '');
    setFollowUpFlag(existing?.followUpFlag ?? 'Aman');
  };

  const handleSaveValidation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!valTarget) return;
    const correctedTaskRole =
      valTaskRolePreset === 'Lainnya' ? valCustomTaskRole.trim() : valTaskRolePreset;
    if (!correctedTaskRole) {
      setFeedback({
        ok: false,
        message: 'Peran bertugas siswa wajib dipilih atau diisi saat validasi.',
      });
      return;
    }
    const res = await validateAttendanceAndEvaluate({
      attendanceId: valTarget.id,
      checkInVerdict,
      checkOutVerdict,
      finalAttendanceStatus: finalStatus,
      activityAlignment: alignment,
      scores,
      notes: valNotes,
      followUpFlag,
      correctedTaskRole,
      syncDivisionToPlacement,
    });
    setFeedback({ ok: res.ok, message: res.message });
    if (res.ok) setValTarget(null);
  };

  // Placement edit modal state
  const [editingPlacement, setEditingPlacement] = useState<StudentPlacement | null>(null);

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

  // Journal review state
  const [journalSubView, setJournalSubView] = useState<'review' | 'recap' | 'portfolio'>('review');
  const [journalQueueFilter, setJournalQueueFilter] = useState<'all' | 'pending' | 'revision' | 'done'>('all');
  const [journalSearch, setJournalSearch] = useState('');
  const [journalCommentMap, setJournalCommentMap] = useState<Record<string, string>>({});
  const [starMap, setStarMap] = useState<Record<string, number>>({});
  const [starNoteMap, setStarNoteMap] = useState<Record<string, string>>({});

  // Correction review notes
  const [corrNoteMap, setCorrNoteMap] = useState<Record<string, string>>({});

  // Leave review notes
  const [leaveFilter, setLeaveFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');
  const [leaveNoteMap, setLeaveNoteMap] = useState<Record<string, string>>({});

  // Edit & Delete modals for attendance, journal, score, star review
  const [editingAtt, setEditingAtt] = useState<AttendanceRecord | null>(null);
  const [editingJournal, setEditingJournal] = useState<DailyJournal | null>(null);
  const [editingVal, setEditingVal] = useState<AttendanceValidation | null>(null);
  const [editingReview, setEditingReview] = useState<JournalReview | null>(null);
  const [placementNoteMap, setPlacementNoteMap] = useState<Record<string, string>>({});

  // Location identity & GPS form state
  const [locName, setLocName] = useState(location?.name ?? '');
  const [locSector, setLocSector] = useState(location?.industrySector ?? 'Perhotelan & Hospitality');
  const [locAddress, setLocAddress] = useState(location?.address ?? '');
  const [locLat, setLocLat] = useState(String(location?.latitude ?? '-8.118000'));
  const [locLng, setLocLng] = useState(String(location?.longitude ?? '115.174000'));
  const [locRadius, setLocRadius] = useState(location?.radiusMeters ?? 150);
  const [locGoogleViewUrl, setLocGoogleViewUrl] = useState(location?.googleViewUrl ?? '');
  const [locGooglePhotoUrl, setLocGooglePhotoUrl] = useState(location?.googlePhotoUrl ?? '');
  const [locGoogleRating, setLocGoogleRating] = useState(
    location?.googleRating !== undefined && location?.googleRating !== null
      ? String(location.googleRating)
      : '4.8'
  );
  const [locGoogleReviewCount, setLocGoogleReviewCount] = useState(
    location?.googleReviewCount !== undefined && location?.googleReviewCount !== null
      ? String(location.googleReviewCount)
      : ''
  );
  const [locGoogleReviewSummary, setLocGoogleReviewSummary] = useState(
    location?.googleReviewSummary ?? ''
  );
  const [locGooglePlaceId, setLocGooglePlaceId] = useState<string | null>(
    location?.googlePlaceId ?? null
  );
  const [locGooglePhotos, setLocGooglePhotos] = useState<GooglePlacePhoto[] | null>(
    Array.isArray(location?.googlePhotos) ? location.googlePhotos : null
  );
  const [locGoogleReviews, setLocGoogleReviews] = useState<GooglePlaceReview[] | null>(
    Array.isArray(location?.googleReviews) ? location.googleReviews : null
  );
  const [locGoogleSyncedAt, setLocGoogleSyncedAt] = useState<string | null>(
    location?.googleSyncedAt ?? null
  );
  const [locPhotoMode, setLocPhotoMode] = useState<'google_view' | 'manual'>('google_view');
  const [savingLoc, setSavingLoc] = useState(false);
  const lastLocationIdRef = useRef<string | null | undefined>(undefined);

  useEffect(() => {
    const incomingId = location?.id ?? null;
    if (lastLocationIdRef.current === incomingId) return;
    lastLocationIdRef.current = incomingId;
    setLocName(location?.name ?? '');
    setLocSector(location?.industrySector ?? 'Perhotelan & Hospitality');
    setLocAddress(location?.address ?? '');
    setLocLat(String(location?.latitude ?? '-8.118000'));
    setLocLng(String(location?.longitude ?? '115.174000'));
    setLocRadius(location?.radiusMeters ?? 150);
    setLocGoogleViewUrl(location?.googleViewUrl ?? '');
    setLocGooglePhotoUrl(location?.googlePhotoUrl ?? '');
    setLocGoogleRating(
      location?.googleRating !== undefined && location?.googleRating !== null
        ? String(location.googleRating)
        : ''
    );
    setLocGoogleReviewCount(
      location?.googleReviewCount !== undefined && location?.googleReviewCount !== null
        ? String(location.googleReviewCount)
        : ''
    );
    setLocGoogleReviewSummary(location?.googleReviewSummary ?? '');
    setLocGooglePlaceId(location?.googlePlaceId ?? null);
    setLocGooglePhotos(Array.isArray(location?.googlePhotos) ? location.googlePhotos : null);
    setLocGoogleReviews(Array.isArray(location?.googleReviews) ? location.googleReviews : null);
    setLocGoogleSyncedAt(location?.googleSyncedAt ?? null);
    const hasManual =
      Array.isArray(location?.googlePhotos) &&
      location.googlePhotos.some(
        (p) => p.authorName === 'Unggahan Manual' || p.authorName === 'Foto Manual'
      );
    setLocPhotoMode(hasManual ? 'manual' : 'google_view');
  }, [location]);

  const applyGoogleMapsData = (data: ResolvedGoogleMapsData) => {
    if (data.name) setLocName(data.name);
    if (data.address) setLocAddress(data.address);
    if (data.latitude !== null) setLocLat(String(data.latitude));
    if (data.longitude !== null) setLocLng(String(data.longitude));
    if (data.googleViewUrl) setLocGoogleViewUrl(data.googleViewUrl);
    if (locPhotoMode === 'google_view' && data.googlePhotos.length > 0) {
      setLocGooglePhotos(data.googlePhotos);
      setLocGooglePhotoUrl(data.googlePhotos[0].url);
    }
    if (data.googleRating !== null) setLocGoogleRating(String(data.googleRating));
    if (data.googleReviewCount !== null) setLocGoogleReviewCount(String(data.googleReviewCount));
    if (data.googleReviewSummary) setLocGoogleReviewSummary(data.googleReviewSummary);
    if (data.googleReviews.length > 0) setLocGoogleReviews(data.googleReviews);
    if (data.googlePlaceId) setLocGooglePlaceId(data.googlePlaceId);
    if (data.googleSyncedAt) setLocGoogleSyncedAt(data.googleSyncedAt);
  };

  const handleUseBrowserGpsForLocation = () => {
    if (!navigator.geolocation) {
      setFeedback({ ok: false, message: 'Browser tidak mendukung Geolocation.' });
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocLat(pos.coords.latitude.toFixed(6));
        setLocLng(pos.coords.longitude.toFixed(6));
        setFeedback({ ok: true, message: 'Koordinat GPS lokasi saat ini berhasil diambil.' });
      },
      () => {
        setFeedback({ ok: false, message: 'Gagal membaca GPS perangkat. Pastikan izin lokasi aktif.' });
      },
      { enableHighAccuracy: true, timeout: 6000 }
    );
  };

  const handleSaveLocationIdentity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!Number.isFinite(locRadius) || locRadius < 10 || locRadius > 250) {
      setFeedback({
        ok: false,
        message: 'Radius toleransi presensi harus antara 10 hingga maksimal 250 meter.',
      });
      return;
    }
    const viewCheck = sanitizeExternalHttpUrl(locGoogleViewUrl);
    if (!viewCheck.valid) {
      setFeedback({ ok: false, message: 'Link Google View harus berawalan https:// atau http://.' });
      return;
    }
    const normalizedPhoto = locGooglePhotoUrl.trim()
      ? sanitizeStoredPhotoUrl(locGooglePhotoUrl)
      : null;
    if (locGooglePhotoUrl.trim() && !normalizedPhoto) {
      setFeedback({ ok: false, message: 'Link Foto Google View tidak valid.' });
      return;
    }
    const parsedRating = locGoogleRating.trim() ? Number(locGoogleRating) : null;
    const parsedCount = locGoogleReviewCount.trim() ? Math.round(Number(locGoogleReviewCount)) : null;

    if (savingLoc) return;
    setSavingLoc(true);
    try {
      const res = await savePracticeLocation({
        id: location?.id,
        name: locName,
        industrySector: locSector,
        address: locAddress,
        latitude: Number(locLat),
        longitude: Number(locLng),
        radiusMeters: locRadius,
        googleViewUrl: viewCheck.normalized,
        googlePhotoUrl: normalizedPhoto,
        googleRating: parsedRating !== null && Number.isFinite(parsedRating) ? parsedRating : null,
        googleReviewCount: parsedCount !== null && Number.isFinite(parsedCount) ? parsedCount : null,
        googleReviewSummary: locGoogleReviewSummary.trim() || null,
        googlePlaceId: locGooglePlaceId,
        googlePhotos: locGooglePhotos,
        googleReviews: locGoogleReviews,
        googleSyncedAt: locGoogleSyncedAt,
      });
      setFeedback({ ok: res.ok, message: res.message });
    } finally {
      setSavingLoc(false);
    }
  };

  // Filter for attendance table & calendar view
  const [attFilter, setAttFilter] = useState<'all' | 'pending' | 'recap' | 'kalender'>('all');

  const handleExportCsv = () => {
    const headers = ['Siswa', 'NIS', 'Hadir', 'Terlambat', 'Izin', 'Sakit', 'Alpa', '% Kehadiran', 'Rata-rata Skor'];
    const rows = localStudents.map((stu) => {
      const recs = localAttendance.filter((a) => a.studentId === stu.id);
      const sum = calculateAttendanceSummary(recs, {
        countLateAsPresent: db.settings.countLateAsPresent,
        excludeExcusedFromDenominator: db.settings.excludeExcusedFromDenominator,
        referenceDate: today,
      });
      const attIds = new Set(recs.map((r) => r.id));
      const avg = computeCompetencyAverages(
        db.attendanceValidations.filter((v) => attIds.has(v.attendanceId))
      );
      return [
        stu.name,
        stu.nis,
        sum.hadir,
        sum.terlambat,
        sum.izin,
        sum.sakit,
        sum.alpa,
        `${sum.attendancePercentage}%`,
        avg.overall > 0 ? `${avg.overall}/5` : '-',
      ];
    });
    const csv = formatCsvExport(headers, rows);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rekap-${location?.id ?? 'industri'}-${today}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    setFeedback({ ok: true, message: 'Rekap absensi & evaluasi berhasil diunduh (CSV).' });
  };

  const destinations: NavDestination[] = [
    { id: 'dashboard', label: 'Beranda Lokasi', shortLabel: 'Beranda', icon: Home, group: 'Operasional Harian' },
    { id: 'cari_siswa', label: 'Cari Siswa', shortLabel: 'Cari', icon: Search, group: 'Operasional Harian' },
    {
      id: 'validasi',
      label: 'Validasi & Penilaian',
      shortLabel: 'Validasi',
      icon: CheckSquare,
      badgeCount:
        pendingPlacements.length +
        pendingValidations.length +
        localCorrections.filter((c) => c.status === 'Waiting Verification').length,
      group: 'Operasional Harian',
    },
    {
      id: 'izin',
      label: 'Izin & Sakit',
      shortLabel: 'Izin',
      icon: FileCheck,
      badgeCount: localLeaveRequests.filter(
        (r) => r.status === 'Waiting Verification' || r.status === 'Late Submission'
      ).length,
      group: 'Operasional Harian',
    },
    {
      id: 'terblokir',
      label: 'Absen Terblokir',
      shortLabel: 'Blokir',
      icon: ShieldAlert,
      badgeCount: terblokirBadgeCount,
      group: 'Operasional Harian',
    },
    { id: 'jadwal', label: 'Jadwal & Shift', shortLabel: 'Jadwal', icon: Calendar, group: 'Jadwal & Shift' },
    {
      id: 'jurnal',
      label: 'Jurnal & Rekap',
      shortLabel: 'Jurnal',
      icon: BookOpen,
      badgeCount: localJournals.filter((j) => j.status === 'Submitted').length,
      group: 'Laporan & Portofolio',
    },
    { id: 'portofolio', label: 'Portofolio Siswa', shortLabel: 'Portofolio', icon: FolderKanban, group: 'Laporan & Portofolio' },
    { id: 'lokasi', label: 'Profil, QR & Rekap Lokasi', shortLabel: 'Lokasi', icon: Building2, group: 'Profil & Bantuan' },
    { id: 'panduan', label: 'Panduan & Mind Map', shortLabel: 'Panduan', icon: Compass, group: 'Profil & Bantuan' },
  ];

  return (
    <LayoutShell
      destinations={destinations}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
    >
      <ToastBanner feedback={feedback} onDismiss={() => setFeedback(null)} />

      {/* 1. DASHBOARD TEMPAT PRAKTIK */}
      {activeTab === 'dashboard' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <p className="text-xs text-slate-600">
                {practiceAdmin?.position ?? 'Admin Tempat Praktik'} ·{' '}
                {location?.industrySector ?? 'Lokasi Belum Ditetapkan'}
              </p>
              <h1 className="text-2xl font-bold text-slate-900 mt-1">
                {location?.name ?? 'Lengkapi Identitas Tempat Praktik'}
              </h1>
            </div>
            <div className="text-xs text-slate-600 tabular-nums">
              Tanggal bertugas: <span className="font-mono font-semibold text-slate-900">{today}</span>
            </div>
          </div>

          <NotificationAlertPanel
            onNavigateTab={setActiveTab}
            onFeedback={setFeedback}
            onOpenUrgentModal={() => setUrgentModalOpen(true)}
          />

          {!location && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-xs text-amber-900">
                <strong className="font-semibold block text-sm">
                  Identitas &amp; Lokasi Tempat Praktik Belum Didaftarkan
                </strong>
                Silakan lengkapi nama perusahaan/hotel, alamat, koordinat GPS, dan radius absensi agar Guru Pembimbing dapat menempatkan siswa ke lokasi Anda.
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('lokasi')}
                className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg whitespace-nowrap"
              >
                Input Identitas Lokasi
              </button>
            </div>
          )}

          {pendingPlacements.length > 0 && (
            <section className="bg-amber-50/70 border border-amber-200 rounded-xl p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-amber-950">
                  Penempatan Siswa Baru dari Guru Menunggu Validasi ({pendingPlacements.length})
                </h2>
                <button
                  type="button"
                  onClick={() => setActiveTab('validasi')}
                  className="text-xs font-semibold text-blue-700 hover:underline"
                >
                  Kelola di Validasi →
                </button>
              </div>
              <div className="divide-y divide-amber-200/70">
                {pendingPlacements.map((p) => {
                  const stu = db.students.find((s) => s.id === p.studentId);
                  const tch = db.teachers.find((t) => t.id === p.teacherId);
                  return (
                    <div
                      key={p.id}
                      className="py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                    >
                      <div>
                        <span className="font-semibold text-slate-900">{stu?.name}</span>{' '}
                        <span className="text-slate-600">
                          ({stu?.className}) · Guru: {tch?.name ?? '-'} · {p.shiftName} ({p.checkInStart}–{p.checkOutEnd})
                        </span>
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          disabled={isReadOnlyArchive}
                          onClick={async () => {
                            const res = await validatePlacementByAdmin(p.id, 'Aktif', 'Disetujui Admin Tempat Praktik');
                            setFeedback({ ok: res.ok, message: res.message });
                          }}
                          className="px-3 py-1.5 font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg disabled:opacity-50"
                        >
                          Setujui Aktif
                        </button>
                        <button
                          type="button"
                          disabled={isReadOnlyArchive}
                          onClick={() =>
                            setConfirmDialog({
                              title: 'Tolak Penempatan Siswa',
                              message: `Tolak pengajuan penempatan ${stu?.name ?? 'siswa'} di ${location?.name ?? 'lokasi ini'}?`,
                              confirmLabel: 'Ya, Tolak Penempatan',
                              tone: 'danger',
                              withReason: true,
                              defaultReason: 'Ditolak Admin Tempat Praktik',
                              onConfirm: async (reason) => {
                                const res = await validatePlacementByAdmin(
                                  p.id,
                                  'Ditolak',
                                  reason || 'Ditolak Admin Tempat Praktik'
                                );
                                setFeedback({ ok: res.ok, message: res.message });
                              },
                            })
                          }
                          className="px-3 py-1.5 font-semibold text-red-700 border border-red-200 bg-red-50 hover:bg-red-100 rounded-lg disabled:opacity-50"
                        >
                          Tolak
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* 4-column KPI strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <span className="text-xs text-slate-600 block">Siswa Ditempatkan</span>
              <span className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1 block">
                {localStudents.length}
              </span>
              <span className="text-xs text-slate-500 mt-1 block">Penempatan aktif</span>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <span className="text-xs text-slate-600 block">Menunggu Validasi</span>
              <span className="text-2xl font-bold font-mono tabular-nums text-amber-700 mt-1 block">
                {pendingValidations.length}
              </span>
              <span className="text-xs text-slate-500 mt-1 block">Check-in belum dinilai</span>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <span className="text-xs text-slate-600 block">Jurnal Perlu Review</span>
              <span className="text-2xl font-bold font-mono tabular-nums text-blue-700 mt-1 block">
                {localJournals.filter((j) => j.status === 'Submitted').length}
              </span>
              <span className="text-xs text-slate-500 mt-1 block">Jurnal harian terkirim</span>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <span className="text-xs text-slate-600 block">Permintaan Koreksi</span>
              <span className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1 block">
                {localCorrections.filter((c) => c.status === 'Waiting Verification').length}
              </span>
              <span className="text-xs text-slate-500 mt-1 block">Koreksi absensi masuk</span>
            </div>
          </div>

          <OverallDivisionTableCard
            location={location ?? null}
            locations={db.practiceLocations}
            students={db.students}
            placements={db.placements}
            teachers={db.teachers}
            isReadOnlyArchive={isReadOnlyArchive}
            onEditPlacement={(plc) => setEditingPlacement(plc)}
            onSaveDivisions={bulkUpdatePlacementDivisions}
            onFeedback={setFeedback}
          />

          <AttendanceJournalChartsPanel
            attendance={localAttendance}
            journals={localJournals}
            students={localStudents}
            locations={location ? [location] : db.practiceLocations}
            today={today}
            scopeLabel={location?.name}
            onOpenJournals={() => setActiveTab('jurnal')}
          />

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            {/* Today's Assigned Students */}
            <section className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-5">
              <div className="flex items-center justify-between gap-4 mb-4">
                <h2 className="text-base font-semibold text-slate-900">
                  Siswa Bertugas Hari Ini
                </h2>
                <button
                  type="button"
                  onClick={() => setActiveTab('validasi')}
                  className="text-xs font-semibold text-blue-700 hover:underline"
                >
                  Buka Antrean Validasi
                </button>
              </div>
              <div className="divide-y divide-slate-100">
                {localStudents.map((stu) => {
                  const stuUser = db.users.find((u) => u.id === stu.userId);
                  const attToday = localAttendance.find(
                    (a) => a.studentId === stu.id && a.date === today
                  );
                  const plc = localPlacements.find((p) => p.studentId === stu.id);
                  const lockState = evaluateStudentJournalAndLockoutState({
                    studentId: stu.id,
                    today,
                    attendanceRecords: db.attendanceRecords,
                    dailyJournals: db.dailyJournals,
                    journalReviews: db.journalReviews,
                    leaveRequests: db.leaveRequests,
                    practiceSchedules: db.schedules,
                    placements: db.placements,
                    student: stu,
                    currentLocationId: plc?.locationId ?? location?.id ?? null,
                    practiceLocations: db.practiceLocations,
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
                      className={`py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${rowHighlight}`}
                    >
                      <div className="flex items-start gap-3 min-w-0">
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
                          </div>
                          <div className="text-xs text-slate-600 truncate">
                            {stu.className} · {plc?.shiftName ?? 'Belum ada shift'}
                            {plc?.checkInStart && plc?.checkOutEnd
                              ? ` (${plc.checkInStart}–${plc.checkOutEnd})`
                              : ''}
                            {plc?.assignedDivision ? ` · Bagian: ${plc.assignedDivision}` : ''}
                          </div>
                          {attToday && (
                            <div className="text-xs text-slate-600 mt-1">
                              <span className="font-semibold text-slate-800">{attToday.taskRole}</span> ·{' '}
                              <span className="font-mono tabular-nums">
                                In: {attToday.checkInTime ?? '—'} · Out: {attToday.checkOutTime ?? '—'} · Jarak{' '}
                                {attToday.distanceMeters ?? '—'}m
                              </span>
                            </div>
                          )}
                          {lockState.rawAttendanceLocked && (
                            <div className="text-[11px] font-medium mt-1 text-red-700">
                              {lockState.isUnlockedToday
                                ? `Absen dibuka sementara (sisa kuota ${lockState.remainingUnlockChances}/3)`
                                : `Absen terkunci (jurnal/validasi tertunda · sisa buka kunci ${lockState.remainingUnlockChances}/3)`}
                            </div>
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
                              lockState.isUnlockedToday ||
                              lockState.remainingUnlockChances <= 0
                            }
                            onClick={async () => {
                              const res = await unlockStudentJournalLock(stu.id);
                              setFeedback({ ok: res.ok, message: res.message });
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-indigo-800 border border-indigo-300 bg-indigo-50 hover:bg-indigo-100 rounded-lg whitespace-nowrap disabled:opacity-50"
                          >
                            <LockOpen className="w-3.5 h-3.5" aria-hidden="true" />
                            {lockState.isUnlockedToday
                              ? `Dibuka (${lockState.remainingUnlockChances}/3)`
                              : `Buka Kunci Absen (${lockState.remainingUnlockChances}/3)`}
                          </button>
                        )}
                        {plc && (
                          <button
                            type="button"
                            onClick={() => setEditingPlacement(plc)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-amber-800 border border-amber-300 bg-amber-50 hover:bg-amber-100 rounded-lg whitespace-nowrap"
                          >
                            <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                            Ubah Shift / Tempat
                          </button>
                        )}
                        {attToday && (
                          <button
                            type="button"
                            onClick={() => openValidationModal(attToday)}
                            className="px-3.5 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg whitespace-nowrap"
                          >
                            Validasi &amp; Nilai
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Dynamic QR Card */}
            <aside className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <QrCode className="w-4 h-4 text-slate-700" aria-hidden="true" />
                  <h2 className="text-base font-semibold text-slate-900">
                    QR Code Lokasi untuk Scan Siswa
                  </h2>
                </div>
                <p className="text-xs text-slate-600 mt-1">
                  Tampilkan atau cetak QR Code ini agar siswa memindainya langsung saat check-in Praktik di Tempat.
                </p>

                <div className="mt-4 bg-slate-50 rounded-xl p-4 text-center space-y-2.5">
                  {location?.dynamicQrCode ? (
                    <QrCodeGraphic value={location.dynamicQrCode} size={172} />
                  ) : null}
                  <div>
                    <span className="text-xs text-slate-500 block">Kode Aktif Lokasi</span>
                    <span className="text-xl font-bold font-mono tracking-wider text-slate-900 mt-0.5 block">
                      {location?.dynamicQrCode}
                    </span>
                    <span className="text-xs text-slate-500 mt-1 block font-mono tabular-nums">
                      Diperbarui: {location?.qrUpdatedAt.replace('T', ' · ').slice(0, 18)}
                    </span>
                  </div>
                  {location?.dynamicQrCode && (
                    <QrBarcodeExportActions
                      value={location.dynamicQrCode}
                      locationName={location.name}
                    />
                  )}
                </div>
              </div>

              <button
                type="button"
                disabled={!location || isReadOnlyArchive}
                onClick={async () => {
                  if (!location) return;
                  const res = await refreshLocationQr(location.id);
                  setFeedback({ ok: res.ok, message: res.message });
                }}
                className="mt-4 w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-blue-800 border border-blue-200 bg-blue-50 hover:bg-blue-100 rounded-lg disabled:opacity-50"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                Terbitkan QR Baru
              </button>
            </aside>
          </div>

          <LocationSlideshow
            variant="dashboard"
            locations={showcaseLocations}
            onInspectDetail={(id) => setDetailLocationId(id)}
            canEditLocation={(loc) => loc.id === location?.id || currentUser?.role === 'super_admin'}
            onEditLocation={() => setActiveTab('lokasi')}
          />
        </div>
      )}

      {/* 2. VALIDASI ABSENSI & EVALUASI */}
      {activeTab === 'validasi' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h1 className="text-xl font-bold text-slate-900">
                Validasi Penempatan, Absensi &amp; Evaluasi Kompetensi
              </h1>
              <p className="text-sm text-slate-600 mt-0.5">
                Validasi siswa baru dari guru, nilai kehadiran &amp; kompetensi, serta edit atau hapus data absensi/nilai bila diperlukan.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
              <button
                type="button"
                onClick={() => setAttFilter('all')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md ${
                  attFilter === 'all' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                Semua ({localAttendance.length})
              </button>
              <button
                type="button"
                onClick={() => setAttFilter('pending')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md ${
                  attFilter === 'pending' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                Menunggu ({pendingValidations.length})
              </button>
              <button
                type="button"
                onClick={() => setAttFilter('recap')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                  attFilter === 'recap' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                Rekap &amp; Cetak Absen
              </button>
              <button
                type="button"
                onClick={() => setAttFilter('kalender')}
                className={`inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                  attFilter === 'kalender' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                Kalender Bulanan
              </button>
            </div>
          </div>

          {attFilter === 'recap' ? (
            <AttendanceRecapPanel
              attendanceRecords={localAttendance}
              students={localStudents}
              teachers={db.teachers}
              practiceAdmins={db.practiceAdmins}
              locations={db.practiceLocations}
              placements={db.placements.filter(
                (p) => p.locationId === location?.id && localStudentIds.has(p.studentId)
              )}
              activityLogs={db.activityLogs}
              today={today}
              title={`Rekap Absensi Praktik — ${location?.name ?? 'Lokasi Industri'}`}
              onFeedback={setFeedback}
            />
          ) : attFilter === 'kalender' ? (
            <MonthlyAttendanceCalendarPanel
              students={localStudents}
              attendanceRecords={localAttendance}
              schedules={db.schedules}
              leaveRequests={localLeaveRequests}
              defaultMonth={today.slice(0, 7)}
              title={`Tampilan Absen Bulanan — ${location?.name ?? 'Lokasi Praktik'}`}
            />
          ) : (
            <>

          {pendingPlacements.length > 0 && (
            <section className="bg-white border border-amber-300 rounded-xl p-5 space-y-3">
              <h2 className="text-base font-semibold text-slate-900">
                Validasi Penempatan Siswa Baru dari Guru ({pendingPlacements.length})
              </h2>
              <div className="divide-y divide-slate-100">
                {pendingPlacements.map((p) => {
                  const stu = db.students.find((s) => s.id === p.studentId);
                  const tch = db.teachers.find((t) => t.id === p.teacherId);
                  return (
                    <div key={p.id} className="py-3 space-y-2">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <div className="text-sm font-semibold text-slate-900">
                            {stu?.name} <span className="text-xs font-normal text-slate-500">({stu?.className})</span>
                          </div>
                          <div className="text-xs text-slate-600">
                            Guru: {tch?.name ?? '-'} · {p.shiftName} ({p.checkInStart}–{p.checkOutEnd}) · Periode {p.startDate} s.d. {p.endDate}
                          </div>
                        </div>
                        <StatusLabel value={p.status} />
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <input
                          type="text"
                          aria-label={`Catatan validasi penempatan ${stu?.name}`}
                          value={placementNoteMap[p.id] ?? ''}
                          onChange={(e) =>
                            setPlacementNoteMap((prev) => ({ ...prev, [p.id]: e.target.value }))
                          }
                          placeholder="Catatan persetujuan / penolakan..."
                          className="flex-1 min-w-[200px] px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                        />
                        <button
                          type="button"
                          disabled={isReadOnlyArchive}
                          onClick={async () => {
                            const res = await validatePlacementByAdmin(
                              p.id,
                              'Aktif',
                              placementNoteMap[p.id] ?? 'Disetujui Admin Tempat Praktik'
                            );
                            setFeedback({ ok: res.ok, message: res.message });
                          }}
                          className="px-3 py-1.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg disabled:opacity-50"
                        >
                          Setujui Aktif
                        </button>
                        <button
                          type="button"
                          disabled={isReadOnlyArchive}
                          onClick={() =>
                            setConfirmDialog({
                              title: 'Tolak Penempatan Siswa',
                              message: `Tolak pengajuan penempatan ${stu?.name ?? 'siswa'} di lokasi ini?`,
                              confirmLabel: 'Ya, Tolak Penempatan',
                              tone: 'danger',
                              withReason: true,
                              defaultReason: placementNoteMap[p.id] || 'Ditolak Admin Tempat Praktik',
                              onConfirm: async (reason) => {
                                const res = await validatePlacementByAdmin(
                                  p.id,
                                  'Ditolak',
                                  reason || 'Ditolak Admin Tempat Praktik'
                                );
                                setFeedback({ ok: res.ok, message: res.message });
                              },
                            })
                          }
                          className="px-3 py-1.5 text-xs font-semibold text-red-700 border border-red-200 bg-red-50 hover:bg-red-100 rounded-lg disabled:opacity-50"
                        >
                          Tolak
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {(() => {
            const sourceRows = attFilter === 'pending' ? pendingValidations : localAttendance;
            const q = attTableQuery.trim().toLowerCase();
            const toggleAttSort = (key: string) =>
              setAttTableSort((prev) =>
                prev.key === key
                  ? { key, dir: prev.dir === 'asc' ? 'desc' : 'asc' }
                  : { key, dir: 'asc' }
              );
            const rows = sourceRows
              .filter((att) => {
                if (!q) return true;
                const stu = localStudents.find((s) => s.id === att.studentId);
                const eff = getEffectiveAttendanceStatus(att, today);
                return [
                  att.date,
                  stu?.name,
                  stu?.nis,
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
                  const stu = localStudents.find((s) => s.id === att.studentId);
                  switch (attTableSort.key) {
                    case 'student':
                      return stu?.name ?? att.studentId;
                    case 'role':
                      return att.taskRole;
                    case 'time':
                      return att.checkInTime ?? '';
                    case 'distance':
                      return att.distanceMeters ?? null;
                    case 'status':
                      return getEffectiveAttendanceStatus(att, today);
                    case 'validation':
                      return att.validationStatus;
                    case 'date':
                    default:
                      return att.date;
                  }
                };
                return compareTableValues(getVal(a), getVal(b), attTableSort.dir);
              });
            return (
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <TableToolbar
                  searchQuery={attTableQuery}
                  onSearchChange={setAttTableQuery}
                  sortKey={attTableSort.key}
                  sortDir={attTableSort.dir}
                  sortOptions={[
                    { key: 'date', label: 'Tanggal' },
                    { key: 'student', label: 'Siswa' },
                    { key: 'role', label: 'Peran Tugas' },
                    { key: 'time', label: 'Check-in' },
                    { key: 'distance', label: 'Jarak GPS' },
                    { key: 'status', label: 'Kehadiran' },
                    { key: 'validation', label: 'Validasi' },
                  ]}
                  onSortKeyChange={(key) => setAttTableSort((p) => ({ ...p, key }))}
                  onToggleSortDir={() =>
                    setAttTableSort((p) => ({
                      ...p,
                      dir: p.dir === 'asc' ? 'desc' : 'asc',
                    }))
                  }
                  filteredCount={rows.length}
                  totalCount={sourceRows.length}
                  placeholder="Cari tanggal, siswa, peran tugas, status..."
                  onReset={() => {
                    setAttTableQuery('');
                    setAttTableSort({ key: 'date', dir: 'desc' });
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
                          activeSortKey={attTableSort.key}
                          sortDir={attTableSort.dir}
                          onSort={toggleAttSort}
                          className="py-3 px-4"
                        />
                        <SortableTh
                          label="Siswa"
                          sortKey="student"
                          activeSortKey={attTableSort.key}
                          sortDir={attTableSort.dir}
                          onSort={toggleAttSort}
                          className="py-3 px-4"
                        />
                        <SortableTh
                          label="Peran Tugas"
                          sortKey="role"
                          activeSortKey={attTableSort.key}
                          sortDir={attTableSort.dir}
                          onSort={toggleAttSort}
                          className="py-3 px-4"
                        />
                        <SortableTh
                          label="Check-in / Out"
                          sortKey="time"
                          activeSortKey={attTableSort.key}
                          sortDir={attTableSort.dir}
                          onSort={toggleAttSort}
                          className="py-3 px-4"
                        />
                        <SortableTh
                          label="GPS & QR"
                          sortKey="distance"
                          activeSortKey={attTableSort.key}
                          sortDir={attTableSort.dir}
                          onSort={toggleAttSort}
                          className="py-3 px-4"
                        />
                        <SortableTh
                          label="Kehadiran"
                          sortKey="status"
                          activeSortKey={attTableSort.key}
                          sortDir={attTableSort.dir}
                          onSort={toggleAttSort}
                          className="py-3 px-4"
                        />
                        <SortableTh
                          label="Validasi"
                          sortKey="validation"
                          activeSortKey={attTableSort.key}
                          sortDir={attTableSort.dir}
                          onSort={toggleAttSort}
                          className="py-3 px-4"
                        />
                        <th className="py-3 px-4 text-right">Aksi &amp; Nilai</th>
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
                          const stu = localStudents.find((s) => s.id === att.studentId);
                          const plc =
                            localPlacements.find((p) => p.id === att.placementId) ??
                            localPlacements.find((p) => p.studentId === att.studentId);
                          const existingVal = db.attendanceValidations.find(
                            (v) => v.attendanceId === att.id
                          );
                          const roleDiffersFromDivision = Boolean(
                            plc?.assignedDivision &&
                              plc.assignedDivision.trim() !== att.taskRole.trim()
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
                              <td className="py-3 px-4 font-mono tabular-nums text-slate-900 whitespace-nowrap">
                                {att.date}
                              </td>
                              <td className="py-3 px-4 font-medium text-slate-900 whitespace-nowrap">
                                {stu?.name ?? att.studentId}
                              </td>
                              <td className="py-3 px-4 text-xs text-slate-700">
                                <span className="font-medium text-slate-900">{att.taskRole}</span>
                                {att.externalTaskDetail && (
                                  <span className="block text-[11px] text-indigo-700 mt-0.5">
                                    Tugas Luar: {att.externalTaskDetail}
                                  </span>
                                )}
                                {roleDiffersFromDivision && (
                                  <span className="block text-[11px] text-amber-700 mt-0.5">
                                    Divisi penempatan: {plc?.assignedDivision}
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
                              <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-700 whitespace-nowrap">
                                {att.checkInTime ?? '—'} / {att.checkOutTime ?? '—'}
                                {att.overtimeMinutes ? (
                                  <span className="block text-[11px] font-sans text-purple-700 mt-0.5">
                                    Lembur +{att.overtimeMinutes}m
                                  </span>
                                ) : null}
                              </td>
                              <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                                {att.distanceMeters !== null
                                  ? `${att.distanceMeters}m (±${att.checkInAccuracyMeters}m)`
                                  : '—'}{' '}
                                · {att.qrVerified ? 'QR OK' : 'Tanpa QR'}
                              </td>
                              <td className="py-3 px-4">
                                <div className="flex flex-wrap items-center gap-1">
                                  <StatusLabel value={effectiveStatus} />
                                  {outStatus && outStatus !== 'Tugas Luar' && effectiveStatus !== 'Alpa' && (
                                    <StatusLabel value={outStatus} />
                                  )}
                                </div>
                              </td>
                              <td className="py-3 px-4">
                                <div className="space-y-1">
                                  <StatusLabel value={att.validationStatus} />
                                  <AttendanceEditBadge logs={editLogs} compact />
                                </div>
                              </td>
                              <td className="py-3 px-4 text-right whitespace-nowrap">
                                <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                                  <button
                                    type="button"
                                    disabled={isReadOnlyArchive}
                                    onClick={() => openValidationModal(att)}
                                    className={`px-2.5 py-1.5 text-xs font-semibold rounded-lg disabled:opacity-50 ${
                                      existingVal
                                        ? 'text-amber-800 border border-amber-300 bg-amber-50 hover:bg-amber-100'
                                        : 'text-white bg-emerald-700 hover:bg-emerald-800'
                                    }`}
                                  >
                                    {existingVal ? 'Ubah Validasi' : 'Validasi & Nilai'}
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isReadOnlyArchive}
                                    onClick={() => setEditingAtt(att)}
                                    className="px-2 py-1.5 text-xs font-semibold text-amber-800 border border-amber-300 bg-amber-50 hover:bg-amber-100 rounded-lg disabled:opacity-50"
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
                                        defaultReason: 'Dihapus oleh Admin Tempat Praktik',
                                        onConfirm: async (reason) => {
                                          const res = await deleteAttendanceRecord(
                                            att.id,
                                            reason || 'Dihapus oleh Admin Tempat Praktik'
                                          );
                                          setFeedback({ ok: res.ok, message: res.message });
                                        },
                                      })
                                    }
                                    className="px-2 py-1.5 text-xs font-semibold text-red-700 border border-red-200 bg-red-50 hover:bg-red-100 rounded-lg disabled:opacity-50"
                                  >
                                    Hapus
                                  </button>
                                  {existingVal && (
                                    <>
                                      <button
                                        type="button"
                                        disabled={isReadOnlyArchive}
                                        onClick={() => setEditingVal(existingVal)}
                                        className="px-2 py-1.5 text-xs font-semibold text-amber-800 border border-amber-300 bg-amber-50 hover:bg-amber-100 rounded-lg disabled:opacity-50"
                                      >
                                        Edit Nilai
                                      </button>
                                      <button
                                        type="button"
                                        disabled={isReadOnlyArchive}
                                        onClick={() =>
                                          setConfirmDialog({
                                            title: 'Hapus Nilai Kompetensi',
                                            message: `Hapus nilai kompetensi tanggal ${att.date} untuk ${stu?.name ?? 'siswa'}?`,
                                            confirmLabel: 'Ya, Hapus Nilai',
                                            tone: 'danger',
                                            withReason: true,
                                            defaultReason: 'Hapus nilai kompetensi oleh Admin Tempat Praktik',
                                            onConfirm: async (reason) => {
                                              const res = await deleteValidationScore(
                                                existingVal.id,
                                                reason || 'Hapus nilai kompetensi oleh Admin Tempat Praktik'
                                              );
                                              setFeedback({ ok: res.ok, message: res.message });
                                            },
                                          })
                                        }
                                        className="px-2 py-1.5 text-xs font-semibold text-red-700 border border-red-200 bg-red-50 hover:bg-red-100 rounded-lg disabled:opacity-50"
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

          {/* Pending Correction Requests */}
          <section className="bg-white border border-slate-200 rounded-xl p-5">
            <h2 className="text-base font-semibold text-slate-900 mb-3">
              Permintaan Koreksi Absensi Siswa
            </h2>
            {localCorrections.length === 0 ? (
              <p className="text-sm text-slate-600">Tidak ada permintaan koreksi.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {localCorrections.map((c) => {
                  const stu = localStudents.find((s) => s.id === c.studentId);
                  return (
                    <div key={c.id} className="py-3.5 space-y-2">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <div className="text-sm font-semibold text-slate-900">
                            {stu?.name} · {c.issueType}
                          </div>
                          <div className="text-xs text-slate-600 font-mono tabular-nums">
                            Sebelum: In {c.beforeSnapshot.checkInTime ?? '-'}, Out{' '}
                            {c.beforeSnapshot.checkOutTime ?? '-'} → Usulan: In{' '}
                            {c.proposedChange.checkInTime ?? '-'}, Out{' '}
                            {c.proposedChange.checkOutTime ?? '-'}
                          </div>
                          <p className="text-xs text-slate-700 mt-1">
                            Alasan: {c.reason} {c.evidenceFileName ? `· Bukti: ${c.evidenceFileName}` : ''}
                          </p>
                        </div>
                        <StatusLabel value={c.status} />
                      </div>
                      {c.status === 'Waiting Verification' && (
                        <div className="flex flex-wrap gap-2 pt-1">
                          <input
                            type="text"
                            aria-label={`Catatan koreksi ${stu?.name}`}
                            value={corrNoteMap[c.id] ?? ''}
                            onChange={(e) =>
                              setCorrNoteMap((prev) => ({
                                ...prev,
                                [c.id]: e.target.value,
                              }))
                            }
                            placeholder="Catatan verifikasi..."
                            className="flex-1 min-w-[200px] px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                          />
                          <button
                            type="button"
                            onClick={async () => {
                              const res = await reviewCorrectionRequest(
                                c.id,
                                'Approved',
                                corrNoteMap[c.id] ?? ''
                              );
                              setFeedback({ ok: res.ok, message: res.message });
                            }}
                            className="px-3 py-1.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg"
                          >
                            Setujui Koreksi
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
                                defaultReason: corrNoteMap[c.id] || 'Ditolak oleh Admin Tempat Praktik',
                                onConfirm: async (reason) => {
                                  const res = await reviewCorrectionRequest(
                                    c.id,
                                    'Rejected',
                                    reason || corrNoteMap[c.id] || ''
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
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
            </>
          )}
        </div>
      )}

      {/* 2B. JADWAL & SHIFT HARIAN */}
      {activeTab === 'jadwal' && (
        <div className="space-y-5">
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              Pemetaan Jadwal Bulanan &amp; Shift Harian
            </h1>
            <p className="text-sm text-slate-600 mt-0.5">
              Atur daftar shift resmi di {location?.name}, susun jadwal 1 bulan (hari praktik &amp; libur), atau tukar shift harian siswa HITS.
            </p>
          </div>
          <ScheduleManagerPanel
            students={localStudents}
            placements={localPlacements}
            schedules={db.schedules}
            locations={db.practiceLocations}
            locationShifts={db.locationShifts}
            activityLogs={db.activityLogs}
            allowedStudentIds={localStudentIds}
            lockedLocationId={location?.id}
            title={`Jadwal Praktik Harian — ${location?.name ?? 'Lokasi Industri'}`}
            onFeedback={setFeedback}
          />
        </div>
      )}

      {/* 2B. ABSEN TERBLOKIR & TUNDA JURNAL */}
      {activeTab === 'terblokir' && (
        <BlockedAttendancePanel
          students={localStudents}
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
          roleLabel="Admin Tempat Praktik"
          onUnlock={(studentId, reason) => unlockStudentJournalLock(studentId, reason)}
          onNavigateToJournal={() => setActiveTab('jurnal')}
          onFeedback={setFeedback}
        />
      )}

      {/* 3. JURNAL SISWA */}
      {activeTab === 'jurnal' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 print:hidden">
            <div>
              <h1 className="text-xl font-bold text-slate-900">
                Pemeriksaan Jurnal &amp; Tanda Bintang Siswa
              </h1>
              <p className="text-sm text-slate-600 mt-0.5">
                Periksa tautan foto dokumentasi kegiatan, berikan tanda bintang monitoring (1–5★) beserta keterangannya, dan cetak rekap berkala.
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
                <span>Pemeriksaan &amp; Bintang</span>
                {localJournals.filter(
                  (j) =>
                    j.status !== 'Draft' &&
                    !hasAdminValidatedJournal(j, db.journalReviews)
                ).length > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800 font-mono text-[10px] font-bold">
                    {
                      localJournals.filter(
                        (j) =>
                          j.status !== 'Draft' &&
                          !hasAdminValidatedJournal(j, db.journalReviews)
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

          {journalSubView === 'recap' ? (
            <JournalRecapPanel
              journals={localJournals}
              reviews={db.journalReviews}
              students={localStudents}
              teachers={db.teachers}
              practiceAdmins={db.practiceAdmins}
              locations={db.practiceLocations}
              placements={db.placements.filter(
                (p) => p.locationId === location?.id && localStudentIds.has(p.studentId)
              )}
              activityLogs={db.activityLogs}
              today={today}
              title={`Rekap Jurnal Praktik — ${location?.name ?? 'Lokasi Industri'}`}
              onFeedback={setFeedback}
            />
          ) : journalSubView === 'portfolio' ? (
            <StudentPortfolioRecapPanel
              students={localStudents}
              users={db.users}
              teachers={db.teachers}
              locations={db.practiceLocations}
              practiceAdmins={db.practiceAdmins}
              placements={db.placements.filter(
                (p) => p.locationId === location?.id && localStudentIds.has(p.studentId)
              )}
              attendanceRecords={localAttendance}
              attendanceValidations={db.attendanceValidations}
              dailyJournals={localJournals}
              journalReviews={db.journalReviews}
              settings={db.settings}
              today={today}
              onFeedback={setFeedback}
            />
          ) : localJournals.length === 0 ? (
            <EmptyState
              title="Belum Ada Jurnal Terkirim"
              description="Jurnal kegiatan harian siswa yang ditempatkan di lokasi ini akan muncul di sini."
            />
          ) : (() => {
            const pendingCount = localJournals.filter(
              (j) => j.status !== 'Draft' && !hasAdminValidatedJournal(j, db.journalReviews)
            ).length;
            const revisionCount = localJournals.filter((j) => j.status === 'Revision Required').length;
            const doneCount = localJournals.filter((j) =>
              hasAdminValidatedJournal(j, db.journalReviews)
            ).length;
            const q = journalSearch.trim().toLowerCase();
            const filteredJournals = localJournals.filter((j) => {
              const adminDone = hasAdminValidatedJournal(j, db.journalReviews);
              if (journalQueueFilter === 'pending' && !(j.status !== 'Draft' && !adminDone)) return false;
              if (journalQueueFilter === 'revision' && j.status !== 'Revision Required') return false;
              if (journalQueueFilter === 'done' && !adminDone) return false;
              if (!q) return true;
              const stuName = localStudents.find((s) => s.id === j.studentId)?.name ?? '';
              return `${stuName} ${j.competency} ${j.activities} ${j.date} ${j.shiftName}`
                .toLowerCase()
                .includes(q);
            });
            return (
              <div className="space-y-4">
                <div className="bg-white border border-slate-200 rounded-xl p-3 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(
                      [
                        { id: 'all', label: `Semua (${localJournals.length})` },
                        { id: 'pending', label: `Perlu Validasi Saya (${pendingCount})` },
                        { id: 'revision', label: `Perlu Revisi (${revisionCount})` },
                        { id: 'done', label: `Sudah Divalidasi (${doneCount})` },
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
                      placeholder="Cari siswa, kompetensi, tanggal..."
                      aria-label="Cari jurnal siswa"
                      className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                    />
                  </div>
                </div>
                {filteredJournals.length === 0 ? (
                  <EmptyState
                    title="Tidak Ada Jurnal yang Cocok"
                    description="Ubah filter status atau kata kunci pencarian untuk melihat jurnal lainnya."
                    actionLabel="Reset Filter"
                    onAction={() => {
                      setJournalQueueFilter('all');
                      setJournalSearch('');
                    }}
                  />
                ) : (
                  filteredJournals.map((j) => {
              const stu = localStudents.find((s) => s.id === j.studentId);
              const reviews = db.journalReviews.filter((r) => r.journalId === j.id);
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
                      <p className="text-xs text-slate-600 font-mono tabular-nums mt-0.5">
                        Periode 5 Hari: {j.periodStartDate || j.date} s.d. {j.periodEndDate || addDaysIso(j.periodStartDate || j.date, 4)} · {j.shiftName}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <StatusLabel value={j.status} />
                      {j.status === 'Submitted' && (() => {
                        const diffDays = Math.floor(
                          (Date.parse(`${today}T00:00:00Z`) - Date.parse(`${j.date}T00:00:00Z`)) / 86400000
                        );
                        if (!Number.isFinite(diffDays) || diffDays < 0) return null;
                        const remaining = 3 - diffDays;
                        return (
                          <span
                            className={`px-2 py-0.5 text-[11px] font-semibold rounded-md border ${
                              remaining < 0
                                ? 'bg-red-50 text-red-800 border-red-200'
                                : 'bg-amber-50 text-amber-800 border-amber-200'
                            }`}
                          >
                            {remaining < 0
                              ? `Terlambat validasi ${Math.abs(remaining)} hr`
                              : `Batas validasi: ${remaining} hr lagi`}
                          </span>
                        );
                      })()}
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
                            message: `Hapus jurnal harian tanggal ${j.date} milik ${stu?.name ?? 'siswa'}?`,
                            confirmLabel: 'Ya, Hapus Jurnal',
                            tone: 'danger',
                            withReason: true,
                            defaultReason: 'Dihapus oleh Admin Tempat Praktik',
                            onConfirm: async (reason) => {
                              const res = await deleteDailyJournalRecord(
                                j.id,
                                reason || 'Dihapus oleh Admin Tempat Praktik'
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
                    <span className="font-semibold text-slate-800">Hasil:</span> {j.outcomes} ·{' '}
                    <span className="font-semibold text-slate-800">Refleksi:</span> {j.reflection}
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
                            </div>
                            <div className="flex items-center gap-1.5">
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
                                    message: `Hapus ulasan dan tanda bintang dari ${info.displayLabel}?`,
                                    confirmLabel: 'Ya, Hapus Nilai',
                                  tone: 'danger',
                                  withReason: true,
                                  defaultReason: 'Dihapus oleh Admin Tempat Praktik',
                                  onConfirm: async (reason) => {
                                    const res = await deleteJournalReview(
                                      r.id,
                                      reason || 'Dihapus oleh Admin Tempat Praktik'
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
                    const eligibleAttRows = periodRows.filter((r) => r.canAdminValidate && r.attendance);
                    const eligibleAttIds = eligibleAttRows.map((r) => r.attendance!.id);
                    const selectedAttIds =
                      journalAttSelectMap[j.id] !== undefined
                        ? journalAttSelectMap[j.id]
                        : eligibleAttIds;
                    const batchScore = journalAttScoreMap[j.id] ?? 4;
                    const isBusy = validatingJournalId === j.id;

                    const runBatchValidateSelected = async () => {
                      const attMap = new Map(eligibleAttRows.map((r) => [r.attendance!.id, r.attendance!]));
                      let okCount = 0;
                      let failCount = 0;
                      for (const attId of selectedAttIds) {
                        const att = attMap.get(attId);
                        if (!att) continue;
                        const effStatus = getEffectiveAttendanceStatus(att, today);
                        const valRes = await validateAttendanceAndEvaluate({
                          attendanceId: att.id,
                          checkInVerdict: effStatus === 'Alpa' ? 'Perlu Klarifikasi' : 'Valid',
                          checkOutVerdict: att.checkOutTime
                            ? 'Valid'
                            : effStatus === 'Tugas Luar' || effStatus === 'Izin' || effStatus === 'Sakit'
                            ? 'Valid'
                            : 'Belum',
                          finalAttendanceStatus: effStatus,
                          activityAlignment: effStatus === 'Alpa' ? 'Tidak sesuai' : 'Sesuai',
                          scores: {
                            sikap: batchScore,
                            disiplin: effStatus === 'Terlambat' ? Math.max(1, batchScore - 1) : batchScore,
                            keterampilan: batchScore,
                            inisiatif: batchScore,
                          },
                          notes: `Divalidasi sekaligus bersama jurnal periode ${j.periodStartDate || j.date}.`,
                          followUpFlag: effStatus === 'Alpa' ? 'Perlu perhatian' : 'Aman',
                        });
                        if (valRes.ok) okCount += 1;
                        else failCount += 1;
                      }
                      return { okCount, failCount };
                    };

                    return (
                      <div className="pt-2 border-t border-slate-100 space-y-3">
                        <JournalFiveDayAttendanceTable
                          role="admin_industri"
                          rows={periodRows}
                          selectedIds={selectedAttIds}
                          defaultScore={batchScore}
                          disabled={isReadOnlyArchive || isBusy}
                          onDefaultScoreChange={(score) =>
                            setJournalAttScoreMap((prev) => ({ ...prev, [j.id]: score }))
                          }
                          onToggleId={(id) =>
                            setJournalAttSelectMap((prev) => {
                              const current = prev[j.id] ?? eligibleAttIds;
                              return {
                                ...prev,
                                [j.id]: current.includes(id)
                                  ? current.filter((x) => x !== id)
                                  : [...current, id],
                              };
                            })
                          }
                          onToggleAll={(ids, checked) =>
                            setJournalAttSelectMap((prev) => ({
                              ...prev,
                              [j.id]: checked ? ids : [],
                            }))
                          }
                        />

                        <div className="flex flex-col md:flex-row md:items-center gap-3">
                          <StarRatingPicker
                            value={currentStar}
                            onChange={(val) =>
                              setStarMap((prev) => ({ ...prev, [j.id]: val }))
                            }
                            label="Tanda Bintang Mentor"
                          />
                          <input
                            type="text"
                            aria-label={`Keterangan tanda bintang untuk ${stu?.name}`}
                            value={currentStarNote}
                            onChange={(e) =>
                              setStarNoteMap((prev) => ({ ...prev, [j.id]: e.target.value }))
                            }
                            placeholder="Keterangan tanda bintang (mis. Pelayanan sangat cekatan)..."
                            className="flex-1 px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                          />
                        </div>
                        <div className="flex flex-col sm:flex-row gap-2">
                          <input
                            type="text"
                            aria-label={`Komentar mentor untuk jurnal ${stu?.name}`}
                            value={journalCommentMap[j.id] ?? ''}
                            onChange={(e) =>
                              setJournalCommentMap((prev) => ({
                                ...prev,
                                [j.id]: e.target.value,
                              }))
                            }
                            placeholder="Tulis catatan evaluasi kesesuaian kegiatan..."
                            className="flex-1 px-3 py-2 text-xs border border-slate-300 rounded-lg"
                          />
                          <button
                            type="button"
                            disabled={isReadOnlyArchive || isBusy}
                            onClick={async () => {
                              setValidatingJournalId(j.id);
                              try {
                                const res = await reviewJournal({
                                  journalId: j.id,
                                  comment: journalCommentMap[j.id] ?? '',
                                  starRating: currentStar,
                                  starNote: currentStarNote.trim() || undefined,
                                  verdict: 'Reviewed',
                                });
                                if (!res.ok) {
                                  setFeedback({ ok: false, message: res.message });
                                  return;
                                }
                                const { okCount, failCount } = await runBatchValidateSelected();
                                const extraMsg =
                                  okCount > 0 || failCount > 0
                                    ? ` · ${okCount} absensi ikut divalidasi${failCount > 0 ? ` (${failCount} gagal)` : ''}.`
                                    : '';
                                setFeedback({ ok: true, message: `${res.message}${extraMsg}` });
                                setJournalCommentMap((prev) => ({ ...prev, [j.id]: '' }));
                                setStarNoteMap((prev) => ({ ...prev, [j.id]: '' }));
                                setJournalAttSelectMap((prev) => {
                                  const next = { ...prev };
                                  delete next[j.id];
                                  return next;
                                });
                              } finally {
                                setValidatingJournalId(null);
                              }
                            }}
                            className="px-3.5 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg whitespace-nowrap disabled:opacity-50"
                          >
                            {isBusy
                              ? 'Memvalidasi...'
                              : selectedAttIds.length > 0
                              ? `Simpan ★ & Validasi (${selectedAttIds.length} Absen)`
                              : 'Tandai Sesuai & Simpan ★'}
                          </button>
                          <button
                            type="button"
                            disabled={isReadOnlyArchive || isBusy}
                            onClick={async () => {
                              const res = await reviewJournal({
                                journalId: j.id,
                                comment: journalCommentMap[j.id] ?? '',
                                starRating: currentStar,
                                starNote: currentStarNote.trim() || undefined,
                                verdict: 'Revision Required',
                              });
                              setFeedback({ ok: res.ok, message: res.message });
                            }}
                            className="px-3.5 py-2 text-xs font-semibold text-amber-800 border border-amber-300 bg-amber-50 hover:bg-amber-100 rounded-lg whitespace-nowrap disabled:opacity-50"
                          >
                            Minta Revisi
                          </button>
                        </div>
                        <QuickNoteChips
                          presets={ADMIN_JOURNAL_QUICK_NOTES}
                          onPick={(note) =>
                            setJournalCommentMap((prev) => ({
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

      {/* 4. IZIN & SAKIT */}
      {activeTab === 'izin' && (() => {
        const pendingLeaves = localLeaveRequests.filter(
          (r) => r.status === 'Waiting Verification' || r.status === 'Late Submission'
        ).length;
        const approvedLeaves = localLeaveRequests.filter((r) => r.status === 'Approved').length;
        const rejectedLeaves = localLeaveRequests.filter((r) => r.status === 'Rejected').length;
        const filteredLeaves = localLeaveRequests.filter((r) => {
          if (leaveFilter === 'pending') {
            return r.status === 'Waiting Verification' || r.status === 'Late Submission';
          }
          if (leaveFilter === 'approved') return r.status === 'Approved';
          if (leaveFilter === 'rejected') return r.status === 'Rejected';
          return true;
        });
        return (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <h1 className="text-xl font-bold text-slate-900">
              Pengajuan Izin &amp; Sakit Siswa
            </h1>
            {localLeaveRequests.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'all', label: `Semua (${localLeaveRequests.length})` },
                    { id: 'pending', label: `Menunggu (${pendingLeaves})` },
                    { id: 'approved', label: `Disetujui (${approvedLeaves})` },
                    { id: 'rejected', label: `Ditolak (${rejectedLeaves})` },
                  ] as const
                ).map((chip) => (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={() => setLeaveFilter(chip.id)}
                    className={`px-2.5 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                      leaveFilter === chip.id
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {chip.label}
                  </button>
                ))}
              </div>
            )}
          </div>
          {localLeaveRequests.length === 0 ? (
            <EmptyState
              title="Tidak Ada Pengajuan"
              description="Pengajuan izin dan sakit siswa di tempat praktik ini akan tampil di sini."
            />
          ) : filteredLeaves.length === 0 ? (
            <EmptyState
              title="Tidak Ada Pengajuan pada Filter Ini"
              description="Pilih status lain untuk melihat seluruh pengajuan izin dan sakit siswa."
              actionLabel="Tampilkan Semua"
              onAction={() => setLeaveFilter('all')}
            />
          ) : (
            <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
              {filteredLeaves.map((req) => {
                const stu = localStudents.find((s) => s.id === req.studentId);
                return (
                  <div key={req.id} className="p-5 space-y-2.5">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <div className="text-sm font-semibold text-slate-900">
                          {stu?.name} · {req.kind === 'izin' ? 'Izin' : 'Sakit'} ({req.targetDate},{' '}
                          {req.durationDays} hari)
                        </div>
                        <div className="text-xs text-slate-600 flex flex-wrap items-center gap-x-2 gap-y-1">
                          <span>
                            {req.letterType} · Lampiran: {req.attachmentName}
                          </span>
                          {req.attachmentUrl && sanitizeExternalHttpUrl(req.attachmentUrl).normalized && (
                            <a
                              href={sanitizeExternalHttpUrl(req.attachmentUrl).normalized!}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-blue-700 font-semibold hover:underline"
                            >
                              <ExternalLink className="w-3 h-3" aria-hidden="true" />
                              Buka Lampiran (Drive/Sosmed)
                            </a>
                          )}
                        </div>
                      </div>
                      <StatusLabel value={req.status} />
                    </div>
                    <p className="text-xs text-slate-700">{req.reason}</p>
                    {(req.status === 'Waiting Verification' ||
                      req.status === 'Late Submission') && (
                      <div className="space-y-2 pt-1">
                        <div className="flex flex-wrap gap-2">
                          <input
                            type="text"
                            aria-label={`Catatan izin ${stu?.name}`}
                            value={leaveNoteMap[req.id] ?? ''}
                            onChange={(e) =>
                              setLeaveNoteMap((prev) => ({
                                ...prev,
                                [req.id]: e.target.value,
                              }))
                            }
                            placeholder="Catatan verifikasi mentor..."
                            className="flex-1 min-w-[200px] px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                          />
                          <button
                            type="button"
                            onClick={async () => {
                              const res = await reviewLeaveOrSickRequest(
                                req.id,
                                'Approved',
                                leaveNoteMap[req.id] ?? ''
                              );
                              setFeedback({ ok: res.ok, message: res.message });
                            }}
                            className="px-3 py-1.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg cursor-pointer"
                          >
                            Setujui
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmDialog({
                                title: 'Tolak Pengajuan Izin / Sakit',
                                message: `Tolak pengajuan ${req.kind === 'izin' ? 'Izin' : 'Sakit'} (${req.targetDate}) dari ${stu?.name ?? 'siswa'}?`,
                                confirmLabel: 'Ya, Tolak Pengajuan',
                                tone: 'danger',
                                withReason: true,
                                defaultReason: leaveNoteMap[req.id] || 'Ditolak oleh Admin Tempat Praktik',
                                onConfirm: async (reason) => {
                                  const res = await reviewLeaveOrSickRequest(
                                    req.id,
                                    'Rejected',
                                    reason || leaveNoteMap[req.id] || ''
                                  );
                                  setFeedback({ ok: res.ok, message: res.message });
                                },
                              })
                            }
                            className="px-3 py-1.5 text-xs font-semibold text-red-700 border border-red-200 bg-red-50 hover:bg-red-100 rounded-lg cursor-pointer"
                          >
                            Tolak
                          </button>
                        </div>
                        <QuickNoteChips
                          presets={[
                            'Surat keterangan telah diterima.',
                            'Mohon kirim ulang tautan bukti yang dapat dibuka.',
                            'Disetujui & dikoordinasikan ke guru pembimbing.',
                          ]}
                          onPick={(note) =>
                            setLeaveNoteMap((prev) => ({
                              ...prev,
                              [req.id]: prev[req.id]?.trim() ? `${prev[req.id].trim()} ${note}` : note,
                            }))
                          }
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
        );
      })()}

      {/* 5. PROFIL & REKAP LOKASI */}
      {activeTab === 'lokasi' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h1 className="text-xl font-bold text-slate-900">
                Identitas, Lokasi GPS &amp; Rekap Tempat Praktik
              </h1>
              <p className="text-sm text-slate-600 mt-0.5">
                {location
                  ? `${location.address} · Koordinat ${location.latitude}, ${location.longitude} (Radius ${location.radiusMeters}m)`
                  : 'Lengkapi data lokasi praktik agar guru dan siswa dapat terhubung dengan instansi Anda.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 self-start">
              {location && (
                <button
                  type="button"
                  onClick={() => setDetailLocationId(location.id)}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                  Detail Lengkap Lokasi
                </button>
              )}
              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                Unduh CSV
              </button>
              <button
                type="button"
                onClick={() => {
                  const summaryRows = localStudents.map((stu) => {
                    const recs = localAttendance.filter((a) => a.studentId === stu.id);
                    const sum = calculateAttendanceSummary(recs, {
                      countLateAsPresent: db.settings.countLateAsPresent,
                      excludeExcusedFromDenominator: db.settings.excludeExcusedFromDenominator,
                      referenceDate: today,
                    });
                    const attIds = new Set(recs.map((r) => r.id));
                    const avgObj = computeCompetencyAverages(
                      db.attendanceValidations.filter((v) => attIds.has(v.attendanceId))
                    );
                    const avg = avgObj.count > 0 ? avgObj.overall : '';
                    return [
                      stu.nis,
                      stu.name,
                      stu.className,
                      stu.major,
                      sum.hadir,
                      sum.terlambat,
                      sum.izin,
                      sum.sakit,
                      sum.alpa,
                      `${sum.attendancePercentage}%`,
                      avg,
                    ];
                  });
                  const attRows = localAttendance
                    .sort((a, b) => b.date.localeCompare(a.date))
                    .map((a) => {
                      const stu = localStudents.find((s) => s.id === a.studentId);
                      return [
                        a.date,
                        stu?.nis ?? '',
                        stu?.name ?? '',
                        a.shiftName,
                        a.taskRole,
                        a.checkInTime ?? '',
                        a.checkOutTime ?? '',
                        getEffectiveAttendanceStatus(a, today),
                        a.validationStatus,
                      ];
                    });
                  downloadExcelWorkbook(
                    `rekap-lokasi-${(location?.name ?? 'praktik').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.xlsx`,
                    [
                      {
                        name: 'Rekap Siswa & Nilai',
                        headers: ['NIS (Kunci Unik)', 'Nama Siswa', 'Kelas', 'Jurusan', 'Hadir', 'Terlambat', 'Izin', 'Sakit', 'Alpa', '% Hadir', 'Rata Nilai'],
                        rows: summaryRows,
                      },
                      {
                        name: 'Detail Absensi',
                        headers: ['Tanggal', 'NIS', 'Nama Siswa', 'Shift', 'Peran Tugas', 'Masuk', 'Pulang', 'Status', 'Validasi'],
                        rows: attRows,
                      },
                    ]
                  );
                  setFeedback({
                    ok: true,
                    message: 'Rekap Excel (.xlsx) siswa, absensi, dan nilai berhasil diunduh.',
                  });
                }}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
                Unduh Excel (.xlsx)
              </button>
            </div>
          </div>

          <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-blue-700" aria-hidden="true" />
                <h2 className="text-base font-semibold text-slate-900">
                  {location ? 'Edit Identitas & Koordinat Lokasi Praktik' : 'Input Lokasi Tempat Praktik Baru'}
                </h2>
              </div>
              <button
                type="button"
                onClick={handleUseBrowserGpsForLocation}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-blue-700 border border-blue-200 bg-blue-50 hover:bg-blue-100 rounded-lg self-start"
              >
                <Navigation className="w-3.5 h-3.5" aria-hidden="true" />
                Ambil Koordinat GPS Saat Ini
              </button>
            </div>
            <form onSubmit={handleSaveLocationIdentity} className="space-y-3">
              <GoogleMapsLinkImporter
                key={location?.id ?? 'adm-new-loc'}
                initialUrl={locGoogleViewUrl}
                existingPhotos={locGooglePhotos}
                existingSyncedAt={locGoogleSyncedAt}
                onResolveUrl={resolveGoogleMapsLink}
                onApply={(data) => applyGoogleMapsData(data)}
                disabled={isReadOnlyArchive}
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="adm-loc-name" className="block text-xs font-semibold text-slate-700 mb-1">
                    Nama Tempat Praktik / Hotel / Instansi
                  </label>
                  <input
                    id="adm-loc-name"
                    type="text"
                    required
                    value={locName}
                    onChange={(e) => setLocName(e.target.value)}
                    placeholder="Contoh: The Lovina Bali Resort"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label htmlFor="adm-loc-sec" className="block text-xs font-semibold text-slate-700 mb-1">
                    Bidang Industri / Divisi
                  </label>
                  <input
                    id="adm-loc-sec"
                    type="text"
                    value={locSector}
                    onChange={(e) => setLocSector(e.target.value)}
                    placeholder="Perhotelan & Hospitality"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label htmlFor="adm-loc-addr" className="block text-xs font-semibold text-slate-700 mb-1">
                    Alamat Lengkap Tempat Praktik
                  </label>
                  <input
                    id="adm-loc-addr"
                    type="text"
                    required
                    value={locAddress}
                    onChange={(e) => setLocAddress(e.target.value)}
                    placeholder="Jl. Raya Kalibukbuk, Buleleng, Bali"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label htmlFor="adm-loc-rad" className="block text-xs font-semibold text-slate-700 mb-1">
                    Radius Presensi (Maks. 250 m)
                  </label>
                  <input
                    id="adm-loc-rad"
                    type="number"
                    min={10}
                    max={250}
                    required
                    value={locRadius}
                    onChange={(e) => setLocRadius(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                  />
                </div>
              </div>
              <LocationCoordinatePickerMap
                latitude={Number(locLat)}
                longitude={Number(locLng)}
                radiusMeters={Number(locRadius)}
                locationName={locName || location?.name || 'Tempat Praktik'}
                onChangeCoordinates={(lat, lng) => {
                  setLocLat(lat);
                  setLocLng(lng);
                }}
                onStatusMessage={(msg) => setFeedback(msg)}
                disabled={isReadOnlyArchive}
              />
              <LocationPhotoSourceControl
                photoMode={locPhotoMode}
                onChangeMode={setLocPhotoMode}
                googlePhotoUrl={locGooglePhotoUrl}
                onChangeGooglePhotoUrl={setLocGooglePhotoUrl}
                googlePhotos={locGooglePhotos}
                onChangeGooglePhotos={setLocGooglePhotos}
                onStatusMessage={(msg) => setFeedback(msg)}
                disabled={isReadOnlyArchive}
              />
              <details className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-3" open={!location}>
                <summary className="text-xs font-semibold text-slate-700 cursor-pointer select-none">
                  Input Manual Koordinat, Link Google &amp; Ringkasan Review
                </summary>
                <div className="space-y-3 pt-2">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="adm-loc-lat" className="block text-xs font-semibold text-slate-700 mb-1">
                        Latitude GPS
                      </label>
                      <input
                        id="adm-loc-lat"
                        type="text"
                        required
                        value={locLat}
                        onChange={(e) => setLocLat(e.target.value)}
                        className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label htmlFor="adm-loc-lng" className="block text-xs font-semibold text-slate-700 mb-1">
                        Longitude GPS
                      </label>
                      <input
                        id="adm-loc-lng"
                        type="text"
                        required
                        value={locLng}
                        onChange={(e) => setLocLng(e.target.value)}
                        className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-lg"
                      />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="adm-loc-gview" className="block text-xs font-semibold text-slate-700 mb-1">
                      Link Google View / Maps
                    </label>
                    <input
                      id="adm-loc-gview"
                      type="url"
                      value={locGoogleViewUrl}
                      onChange={(e) => setLocGoogleViewUrl(e.target.value)}
                      placeholder="https://maps.google.com/?q=..."
                      className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label htmlFor="adm-loc-grating" className="block text-xs font-semibold text-slate-700 mb-1">
                        Rating Google (1.0–5.0)
                      </label>
                      <input
                        id="adm-loc-grating"
                        type="number"
                        step="0.1"
                        min="1"
                        max="5"
                        value={locGoogleRating}
                        onChange={(e) => setLocGoogleRating(e.target.value)}
                        placeholder="4.8"
                        className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label htmlFor="adm-loc-gcount" className="block text-xs font-semibold text-slate-700 mb-1">
                        Jumlah Ulasan Google
                      </label>
                      <input
                        id="adm-loc-gcount"
                        type="number"
                        min="0"
                        value={locGoogleReviewCount}
                        onChange={(e) => setLocGoogleReviewCount(e.target.value)}
                        placeholder="1250"
                        className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label htmlFor="adm-loc-gsummary" className="block text-xs font-semibold text-slate-700 mb-1">
                        Ringkasan Review Google
                      </label>
                      <input
                        id="adm-loc-gsummary"
                        type="text"
                        value={locGoogleReviewSummary}
                        onChange={(e) => setLocGoogleReviewSummary(e.target.value)}
                        placeholder="Otomatis terisi dari link Google Maps"
                        className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                      />
                    </div>
                  </div>
                </div>
              </details>
              <div className="pt-1 flex justify-end">
                <button
                  type="submit"
                  disabled={isReadOnlyArchive || savingLoc}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg disabled:opacity-50 cursor-pointer"
                >
                  {savingLoc && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
                  {savingLoc
                    ? 'Menyimpan...'
                    : location
                    ? 'Simpan Perubahan Lokasi'
                    : 'Daftarkan Lokasi Praktik'}
                </button>
              </div>
            </form>
          </section>

          {(() => {
            const enriched = localStudents.map((stu) => {
              const recs = localAttendance.filter((a) => a.studentId === stu.id);
              const sum = calculateAttendanceSummary(recs, {
                countLateAsPresent: db.settings.countLateAsPresent,
                excludeExcusedFromDenominator: db.settings.excludeExcusedFromDenominator,
                referenceDate: today,
              });
              const attIds = new Set(recs.map((r) => r.id));
              const avg = computeCompetencyAverages(
                db.attendanceValidations.filter((v) => attIds.has(v.attendanceId))
              );
              return { stu, sum, avg };
            });
            const q = reportTableQuery.trim().toLowerCase();
            const toggleReportSort = (key: string) =>
              setReportTableSort((prev) =>
                prev.key === key
                  ? { key, dir: prev.dir === 'asc' ? 'desc' : 'asc' }
                  : { key, dir: 'asc' }
              );
            const rows = enriched
              .filter(({ stu }) => {
                if (!q) return true;
                return [stu.name, stu.nis, stu.className]
                  .filter(Boolean)
                  .join(' ')
                  .toLowerCase()
                  .includes(q);
              })
              .sort((a, b) => {
                const getVal = (row: typeof a) => {
                  switch (reportTableSort.key) {
                    case 'class':
                      return row.stu.className;
                    case 'hadir':
                      return row.sum.hadir;
                    case 'terlambat':
                      return row.sum.terlambat;
                    case 'excused':
                      return row.sum.izin + row.sum.sakit;
                    case 'alpa':
                      return row.sum.alpa;
                    case 'pct':
                      return row.sum.attendancePercentage;
                    case 'score':
                      return row.avg.overall;
                    case 'name':
                    default:
                      return row.stu.name;
                  }
                };
                return compareTableValues(getVal(a), getVal(b), reportTableSort.dir);
              });
            return (
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <TableToolbar
                  searchQuery={reportTableQuery}
                  onSearchChange={setReportTableQuery}
                  sortKey={reportTableSort.key}
                  sortDir={reportTableSort.dir}
                  sortOptions={[
                    { key: 'name', label: 'Siswa' },
                    { key: 'class', label: 'Kelas' },
                    { key: 'hadir', label: 'Hadir' },
                    { key: 'terlambat', label: 'Terlambat' },
                    { key: 'excused', label: 'Izin/Sakit' },
                    { key: 'alpa', label: 'Alpa' },
                    { key: 'pct', label: '% Kehadiran' },
                    { key: 'score', label: 'Rata-rata Skor' },
                  ]}
                  onSortKeyChange={(key) => setReportTableSort((p) => ({ ...p, key }))}
                  onToggleSortDir={() =>
                    setReportTableSort((p) => ({
                      ...p,
                      dir: p.dir === 'asc' ? 'desc' : 'asc',
                    }))
                  }
                  filteredCount={rows.length}
                  totalCount={enriched.length}
                  placeholder="Cari nama, NIS, atau kelas siswa..."
                  onReset={() => {
                    setReportTableQuery('');
                    setReportTableSort({ key: 'name', dir: 'asc' });
                  }}
                />
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                        <th className="py-3 px-3 w-12 text-center">No</th>
                        <SortableTh
                          label="Siswa"
                          sortKey="name"
                          activeSortKey={reportTableSort.key}
                          sortDir={reportTableSort.dir}
                          onSort={toggleReportSort}
                          className="py-3 px-4"
                        />
                        <SortableTh
                          label="Kelas"
                          sortKey="class"
                          activeSortKey={reportTableSort.key}
                          sortDir={reportTableSort.dir}
                          onSort={toggleReportSort}
                          className="py-3 px-4"
                        />
                        <SortableTh
                          label="Hadir"
                          sortKey="hadir"
                          activeSortKey={reportTableSort.key}
                          sortDir={reportTableSort.dir}
                          onSort={toggleReportSort}
                          align="right"
                          className="py-3 px-4"
                        />
                        <SortableTh
                          label="Terlambat"
                          sortKey="terlambat"
                          activeSortKey={reportTableSort.key}
                          sortDir={reportTableSort.dir}
                          onSort={toggleReportSort}
                          align="right"
                          className="py-3 px-4"
                        />
                        <SortableTh
                          label="Izin/Sakit"
                          sortKey="excused"
                          activeSortKey={reportTableSort.key}
                          sortDir={reportTableSort.dir}
                          onSort={toggleReportSort}
                          align="right"
                          className="py-3 px-4"
                        />
                        <SortableTh
                          label="Alpa"
                          sortKey="alpa"
                          activeSortKey={reportTableSort.key}
                          sortDir={reportTableSort.dir}
                          onSort={toggleReportSort}
                          align="right"
                          className="py-3 px-4"
                        />
                        <SortableTh
                          label="% Kehadiran"
                          sortKey="pct"
                          activeSortKey={reportTableSort.key}
                          sortDir={reportTableSort.dir}
                          onSort={toggleReportSort}
                          align="right"
                          className="py-3 px-4"
                        />
                        <SortableTh
                          label="Rata-rata Skor"
                          sortKey="score"
                          activeSortKey={reportTableSort.key}
                          sortDir={reportTableSort.dir}
                          onSort={toggleReportSort}
                          align="right"
                          className="py-3 px-4"
                        />
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {rows.length === 0 ? (
                        <tr>
                          <td colSpan={9} className="py-6 px-4 text-center text-xs text-slate-500">
                            Tidak ada siswa yang sesuai pencarian.
                          </td>
                        </tr>
                      ) : (
                        rows.map(({ stu, sum, avg }, idx) => (
                          <tr key={stu.id} className="hover:bg-slate-50">
                            <td className="py-3 px-3 text-center font-mono tabular-nums text-xs text-slate-500">
                              {idx + 1}
                            </td>
                            <td className="py-3 px-4 font-semibold text-slate-900">
                              {stu.name}
                            </td>
                            <td className="py-3 px-4 text-slate-600">{stu.className}</td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums">
                              {sum.hadir}
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums">
                              {sum.terlambat}
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums">
                              {sum.izin + sum.sakit}
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums">
                              {sum.alpa}
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold">
                              {sum.attendancePercentage}%
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-blue-700">
                              {avg.overall > 0 ? `${avg.overall}/5` : '—'}
                            </td>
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
      )}

      {activeTab === 'cari_siswa' && (
        <StudentSearchDetailPanel
          db={db}
          students={localStudents}
          today={today}
          heading="Pencarian & Detail Lengkap Siswa di Lokasi Ini"
          subheading="Cari siswa aktif di tempat praktik ini berdasarkan Nama, NIS (kunci unik), Kelas, Jurusan, atau Guru Pembimbing."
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
            <h1 className="text-xl font-bold text-slate-900">Portofolio Siswa di Lokasi</h1>
            <p className="text-sm text-slate-600 mt-0.5">
              Ringkasan capaian kehadiran, jurnal, bintang, dan nilai kompetensi seluruh siswa yang praktik di lokasi ini.
            </p>
          </div>
          <StudentPortfolioRecapPanel
            students={localStudents}
            users={db.users}
            teachers={db.teachers}
            locations={db.practiceLocations}
            practiceAdmins={db.practiceAdmins}
            placements={db.placements.filter(
              (p) => p.locationId === location?.id && localStudentIds.has(p.studentId)
            )}
            attendanceRecords={localAttendance}
            attendanceValidations={db.attendanceValidations}
            dailyJournals={localJournals}
            journalReviews={db.journalReviews}
            settings={db.settings}
            today={today}
            onFeedback={setFeedback}
          />
        </div>
      )}

      {activeTab === 'panduan' && (
        <RoleTutorialAndMindMapPage
          defaultRole="admin_industri"
          activeUserRole={currentUser?.role}
          onNavigateTab={setActiveTab}
        />
      )}

      {/* Modal: Form Validasi & Evaluasi Industri */}
      <Modal
        open={Boolean(valTarget)}
        onClose={() => setValTarget(null)}
        title="Validasi Absensi & Evaluasi Kompetensi"
        subtitle={
          valTarget
            ? `${localStudents.find((s) => s.id === valTarget.studentId)?.name} · Tanggal ${
                valTarget.date
              }`
            : undefined
        }
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSaveValidation} className="space-y-4">
          {valTarget && (() => {
            const valPlc =
              localPlacements.find((p) => p.id === valTarget.placementId) ??
              localPlacements.find((p) => p.studentId === valTarget.studentId);
            const activeEditedRole =
              valTaskRolePreset === 'Lainnya' ? valCustomTaskRole.trim() : valTaskRolePreset;
            const roleChanged =
              Boolean(activeEditedRole) && activeEditedRole !== valTarget.taskRole;
            return (
              <>
                <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 text-xs text-slate-700 grid grid-cols-2 sm:grid-cols-5 gap-2">
                  <div>
                    <span className="text-slate-500 block">Dilaporkan Siswa</span>
                    <span className="font-semibold text-slate-900">
                      {valTarget.taskRole}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Check-in</span>
                    <span className="font-mono font-semibold text-slate-900">
                      {valTarget.checkInTime ?? '—'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Check-out</span>
                    <span className="font-mono font-semibold text-slate-900">
                      {valTarget.checkOutTime ?? 'Belum'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Jarak GPS</span>
                    <span className="font-mono font-semibold text-slate-900">
                      {valTarget.distanceMeters ?? '—'} m
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Akurasi GPS</span>
                    <span className="font-mono font-semibold text-slate-900">
                      ±{valTarget.checkInAccuracyMeters ?? '—'} m
                    </span>
                  </div>
                </div>

                <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 space-y-2.5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                    <span className="text-xs font-semibold text-slate-900">
                      Validasi / Koreksi Peran Bertugas Siswa
                    </span>
                    {valPlc?.assignedDivision && (
                      <span className="text-[11px] text-slate-600">
                        Divisi tetap penempatan: <strong className="text-slate-900">{valPlc.assignedDivision}</strong>
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="v-task-role" className="block text-xs font-medium text-slate-700 mb-1">
                        Peran Bertugas Tervalidasi
                      </label>
                      <select
                        id="v-task-role"
                        value={valTaskRolePreset}
                        onChange={(e) => setValTaskRolePreset(e.target.value)}
                        className="w-full px-3 py-2 text-xs font-medium border border-slate-300 rounded-lg bg-white"
                      >
                        {HOSPITALITY_TASK_ROLE_PRESETS.map((role) => (
                          <option key={role} value={role}>
                            {role}
                          </option>
                        ))}
                        <option value="Lainnya">Lainnya (Isi manual)...</option>
                      </select>
                    </div>
                    {valTaskRolePreset === 'Lainnya' && (
                      <div>
                        <label htmlFor="v-task-role-custom" className="block text-xs font-medium text-slate-700 mb-1">
                          Tulis Koreksi Peran Bertugas
                        </label>
                        <input
                          id="v-task-role-custom"
                          type="text"
                          value={valCustomTaskRole}
                          onChange={(e) => setValCustomTaskRole(e.target.value)}
                          placeholder="Contoh: Banquet / Room Service"
                          className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                        />
                      </div>
                    )}
                  </div>
                  {roleChanged && (
                    <p className="text-[11px] text-amber-800">
                      Peran siswa akan dikoreksi dari <strong>{valTarget.taskRole}</strong> menjadi{' '}
                      <strong>{activeEditedRole}</strong> saat validasi disimpan.
                    </p>
                  )}
                  {valTarget.placementId && (
                    <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={syncDivisionToPlacement}
                        onChange={(e) => setSyncDivisionToPlacement(e.target.checked)}
                        className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                      />
                      <span>
                        Sekaligus perbarui Bagian / Divisi tetap siswa di data penempatan menjadi peran ini
                      </span>
                    </label>
                  )}
                </div>
              </>
            );
          })()}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="v-ci" className="block text-xs font-semibold text-slate-700 mb-1">
                Status Check-in
              </label>
              <select
                id="v-ci"
                value={checkInVerdict}
                onChange={(e) =>
                  setCheckInVerdict(
                    e.target.value as AttendanceValidation['checkInVerdict']
                  )
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="Valid">Valid</option>
                <option value="Perlu Klarifikasi">Perlu Klarifikasi</option>
                <option value="Tidak Valid">Tidak Valid</option>
              </select>
            </div>
            <div>
              <label htmlFor="v-co" className="block text-xs font-semibold text-slate-700 mb-1">
                Status Check-out
              </label>
              <select
                id="v-co"
                value={checkOutVerdict}
                onChange={(e) =>
                  setCheckOutVerdict(
                    e.target.value as AttendanceValidation['checkOutVerdict']
                  )
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="Valid">Valid</option>
                <option value="Belum">Belum</option>
                <option value="Tidak Valid">Tidak Valid</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="v-att" className="block text-xs font-semibold text-slate-700 mb-1">
                Status Kehadiran
              </label>
              <select
                id="v-att"
                value={finalStatus}
                onChange={(e) => setFinalStatus(e.target.value as AttendanceStatus)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="Hadir">Hadir</option>
                <option value="Terlambat">Terlambat</option>
                <option value="Tugas Luar">Tugas Luar</option>
                <option value="Izin">Izin</option>
                <option value="Sakit">Sakit</option>
                <option value="Alpa">Tidak hadir / Alpa</option>
              </select>
            </div>
            <div>
              <label htmlFor="v-align" className="block text-xs font-semibold text-slate-700 mb-1">
                Kesesuaian Kegiatan
              </label>
              <select
                id="v-align"
                value={alignment}
                onChange={(e) =>
                  setAlignment(
                    e.target.value as AttendanceValidation['activityAlignment']
                  )
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="Sesuai">Sesuai</option>
                <option value="Sebagian">Sebagian</option>
                <option value="Tidak sesuai">Tidak sesuai</option>
              </select>
            </div>
            <div>
              <label htmlFor="v-fu" className="block text-xs font-semibold text-slate-700 mb-1">
                Tindak Lanjut
              </label>
              <select
                id="v-fu"
                value={followUpFlag}
                onChange={(e) =>
                  setFollowUpFlag(
                    e.target.value as AttendanceValidation['followUpFlag']
                  )
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="Aman">Aman</option>
                <option value="Perlu perhatian">Perlu perhatian</option>
                <option value="Perlu bimbingan">Perlu bimbingan</option>
              </select>
            </div>
          </div>

          <div className="border-t border-slate-200 pt-3">
            <h3 className="text-xs font-semibold text-slate-900 mb-2.5">
              Evaluasi Kompetensi Industri (Skala 1–5)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {(
                [
                  ['sikap', 'Sikap & Etika'],
                  ['disiplin', 'Disiplin'],
                  ['keterampilan', 'Keterampilan'],
                  ['inisiatif', 'Inisiatif'],
                ] as const
              ).map(([key, label]) => (
                <div key={key}>
                  <label
                    htmlFor={`score-${key}`}
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    {label}
                  </label>
                  <select
                    id={`score-${key}`}
                    value={scores[key]}
                    onChange={(e) =>
                      setScores((prev) => ({
                        ...prev,
                        [key]: Number(e.target.value),
                      }))
                    }
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                  >
                    {[1, 2, 3, 4, 5].map((num) => (
                      <option key={num} value={num}>
                        {SCORE_DESC[num]}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="v-notes" className="block text-xs font-semibold text-slate-700 mb-1">
              Catatan Evaluasi Mentor
            </label>
            <textarea
              id="v-notes"
              rows={3}
              value={valNotes}
              onChange={(e) => setValNotes(e.target.value)}
              placeholder="Berikan catatan perkembangan kompetensi atau masukan untuk guru pembimbing..."
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
            <div className="mt-1.5">
              <QuickNoteChips
                presets={ATTENDANCE_QUICK_NOTES}
                onPick={(note) =>
                  setValNotes((prev) => (prev.trim() ? `${prev.trim()} ${note}` : note))
                }
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setValTarget(null)}
              className="px-4 py-2 text-xs font-semibold text-slate-700 border border-slate-300 rounded-lg"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg"
            >
              Simpan Validasi &amp; Evaluasi
            </button>
          </div>
        </form>
      </Modal>

      <PlacementEditModal
        open={Boolean(editingPlacement)}
        onClose={() => setEditingPlacement(null)}
        initialPlacement={editingPlacement}
        lockLocation={currentUser?.role === 'admin_industri'}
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

      <LocationDetailModal
        location={detailLocation}
        onClose={() => setDetailLocationId(null)}
        canViewQr
        canEdit={Boolean(
          detailLocation &&
            (detailLocation.id === location?.id || currentUser?.role === 'super_admin')
        )}
        onEdit={() => setActiveTab('lokasi')}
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
