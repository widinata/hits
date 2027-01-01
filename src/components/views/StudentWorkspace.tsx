import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  BookOpen,
  Building2,
  Calendar,
  CalendarClock,
  Camera,
  CheckCircle2,
  Circle,
  ClipboardCheck,
  Clock,
  Compass,
  ExternalLink,
  Eye,
  FileText,
  FolderKanban,
  History,
  Home,
  IdCard,
  Lightbulb,
  Lock,
  LockOpen,
  MapPin,
  Navigation,
  Printer,
  QrCode,
  Trash2,
  TrendingUp,
  WifiOff,
} from 'lucide-react';
import { useAppStore } from '../../context/AppStore';
import { HOSPITALITY_TASK_ROLE_PRESETS } from '../../data/seedData';
import {
  addDaysIso,
  buildRecordEditHistoryMap,
  buildRoleNotificationItems,
  calculateAttendanceSummary,
  calculateHaversineDistanceMeters,
  canStudentEditJournal,
  computeCompetencyAverages,
  deriveCheckOutStatusForRecord,
  evaluateStudentCvCompleteness,
  evaluateStudentJournalAndLockoutState,
  formatMinutesToHHmm,
  getEffectiveAttendanceStatus,
  MAX_ATTENDANCE_RADIUS_METERS,
  normalizeEditableTaskRole,
  parseJournalValidatorInfo,
  resolveLocationAdminNames,
  resolveSuggestedTaskRole,
  sanitizeExternalHttpUrl,
  timeToMinutes,
} from '../../domain/rules';
import type {
  AttendanceCorrection,
  AttendanceRecord,
  AttendanceStatus,
  AttendanceType,
  DailyJournal,
  LeaveOrSickRequest,
} from '../../domain/types';
import {
  LayoutShell,
  type DrawerExtraItem,
  type NavDestination,
} from '../LayoutShell';
import { AttendanceRadiusMap } from '../shared/AttendanceRadiusMap';
import { EmptyState } from '../shared/EmptyState';
import { AttendanceEditBadge, EDITED_ATTENDANCE_ROW_CLASS } from '../shared/AttendanceEditBadge';
import { AttendanceRecapPanel } from '../shared/AttendanceRecapPanel';
import { ExternalLinkGuide } from '../shared/ExternalLinkGuide';
import {
  clearJournalDraftFromStorage,
  formatDraftSavedTime,
  loadJournalDraftFromStorage,
  saveJournalDraftToStorage,
  type JournalFormDraft,
} from '../../lib/journalDraft';
import { JournalRecapPanel } from '../shared/JournalRecapPanel';
import {
  buildShowcaseLocations,
  LocationDetailModal,
  LocationSlideshow,
} from '../shared/LocationShowcaseAndDetail';
import { Modal } from '../shared/Modal';
import { MonthlyAttendanceCalendarPanel } from '../shared/MonthlyAttendanceCalendarPanel';
import { NotificationAlertPanel } from '../shared/NotificationAlertPanel';
import { AttendanceSelfieProofBadge } from '../shared/AttendanceSelfieProofBadge';
import { StudentQrScannerModal } from '../shared/QrBarcodeToolkit';
import { RoleTutorialAndMindMapPage } from '../shared/RoleTutorialAndMindMapPage';
import { JournalStarSummaryStrip } from '../shared/StarRatingControl';
import { PriorityLabel, StatusLabel } from '../shared/StatusLabel';
import { ForcedPasswordChangeModal } from '../shared/ForcedPasswordChangeModal';
import { ProfilePhotoModal } from '../shared/ProfilePhotoModal';
import { StudentCvProfilePanel } from '../shared/StudentCvProfilePanel';
import { StudentJournalReminderModal } from '../shared/StudentJournalReminderModal';
import { StudentPortfolioRecapPanel } from '../shared/StudentPortfolioRecapPanel';
import { StudentPracticeHistoryPanel } from '../shared/StudentPracticeHistoryPanel';
import {
  SubMenuBalloonHeader,
  type SubMenuBalloonItem,
} from '../shared/SubMenuBalloonBar';
import {
  compareTableValues,
  SortableTh,
  TableToolbar,
  type SortDirection,
} from '../shared/TableControls';
import { ToastBanner, type FeedbackBanner } from '../shared/ToastBanner';

export const StudentWorkspace: React.FC = () => {
  const {
    db,
    currentUser,
    today,
    isOnline,
    isReadOnlyArchive,
    performGpsCheckIn,
    performCheckOut,
    submitAttendanceCorrection,
    submitLeaveOrSickRequest,
    saveDailyJournal,
    respondToWarning,
    updateStudentCvProfile,
  } = useAppStore();

  const [activeTab, setActiveTab] = useState<string>('dashboard');
  const [notifModalOpen, setNotifModalOpen] = useState(false);
  const [rekapLaporanKind, setRekapLaporanKind] = useState<'absen' | 'jurnal'>('absen');
  const [feedback, setFeedback] = useState<FeedbackBanner | null>(null);
  const [profilePhotoModalOpen, setProfilePhotoModalOpen] = useState(false);
  const attEditHistoryMap = useMemo(
    () => buildRecordEditHistoryMap(db.activityLogs, ['Absensi', 'Validasi']),
    [db.activityLogs]
  );
  const [attTableQuery, setAttTableQuery] = useState('');
  const [attTableSort, setAttTableSort] = useState<{ key: string; dir: SortDirection }>({
    key: 'date',
    dir: 'desc',
  });

  const student = useMemo(
    () => db.students.find((s) => s.userId === currentUser?.id) ?? db.students[0],
    [db.students, currentUser?.id]
  );

  const placement = useMemo(
    () =>
      db.placements.find(
        (p) => p.studentId === student?.id && p.status === 'Aktif'
      ) ?? null,
    [db.placements, student?.id]
  );

  const anyPlacement = useMemo(
    () =>
      placement ??
      db.placements.find((p) => p.studentId === student?.id) ??
      null,
    [db.placements, placement, student?.id]
  );

  const location = useMemo(
    () =>
      db.practiceLocations.find((l) => l.id === anyPlacement?.locationId) ?? null,
    [db.practiceLocations, anyPlacement?.locationId]
  );

  const mentor = useMemo(
    () =>
      db.practiceAdmins.find((a) => a.id === anyPlacement?.practiceAdminId) ?? null,
    [db.practiceAdmins, anyPlacement?.practiceAdminId]
  );

  const teacher = useMemo(
    () => db.teachers.find((t) => t.id === student?.teacherId) ?? null,
    [db.teachers, student?.teacherId]
  );

  const studentAttendance = useMemo(
    () =>
      db.attendanceRecords
        .filter((a) => a.studentId === student?.id)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [db.attendanceRecords, student?.id]
  );

  const todayAttendance = useMemo(
    () => studentAttendance.find((a) => a.date === today) ?? null,
    [studentAttendance, today]
  );

  const todaySchedule = useMemo(
    () =>
      db.schedules.find(
        (s) => s.studentId === student?.id && s.date === today
      ) ?? null,
    [db.schedules, student?.id, today]
  );

  const studentJournals = useMemo(
    () =>
      db.dailyJournals
        .filter((j) => j.studentId === student?.id)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [db.dailyJournals, student?.id]
  );

  const studentRequests = useMemo(
    () =>
      db.leaveRequests
        .filter((r) => r.studentId === student?.id)
        .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt)),
    [db.leaveRequests, student?.id]
  );

  const studentWarnings = useMemo(
    () =>
      db.warnings
        .filter((w) => w.studentId === student?.id)
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    [db.warnings, student?.id]
  );

  const openWarningsCount = studentWarnings.filter(
    (w) => w.status !== 'Resolved' && w.status !== 'Closed'
  ).length;

  const cvCompleteness = useMemo(
    () => evaluateStudentCvCompleteness(student, currentUser),
    [student, currentUser]
  );

  const studentNotifItems = useMemo(() => {
    if (!currentUser) return [];
    return buildRoleNotificationItems({
      role: currentUser.role,
      userId: currentUser.id,
      today,
      data: db,
    });
  }, [currentUser, db, today]);

  const urgentNotifCount = studentNotifItems.filter(
    (n) => n.severity === 'high' || n.severity === 'medium'
  ).length;

  const formattedTodayId = useMemo(() => {
    const dt = new Date(`${today}T12:00:00Z`);
    if (Number.isNaN(dt.getTime())) return today;
    return dt.toLocaleDateString('id-ID', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      timeZone: 'Asia/Makassar',
    });
  }, [today]);

  const [detailLocationId, setDetailLocationId] = useState<string | null>(null);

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

  const summary = useMemo(
    () =>
      calculateAttendanceSummary(studentAttendance, {
        countLateAsPresent: db.settings.countLateAsPresent,
        excludeExcusedFromDenominator: db.settings.excludeExcusedFromDenominator,
        referenceDate: today,
      }),
    [studentAttendance, db.settings, today]
  );

  const studentValidations = useMemo(() => {
    const ids = new Set(studentAttendance.map((a) => a.id));
    return db.attendanceValidations.filter((v) => ids.has(v.attendanceId));
  }, [db.attendanceValidations, studentAttendance]);

  const competencyAvg = useMemo(
    () => computeCompetencyAverages(studentValidations),
    [studentValidations]
  );

  const journalLockState = useMemo(
    () =>
      student
        ? evaluateStudentJournalAndLockoutState({
            studentId: student.id,
            today,
            attendanceRecords: studentAttendance,
            dailyJournals: studentJournals,
            journalReviews: db.journalReviews,
            leaveRequests: studentRequests,
            practiceSchedules: db.schedules,
            placements: db.placements,
            student,
            currentLocationId: placement?.locationId ?? null,
            practiceLocations: db.practiceLocations,
          })
        : null,
    [student, today, studentAttendance, studentJournals, db.journalReviews, studentRequests, db.schedules, db.placements, placement?.locationId, db.practiceLocations]
  );

  // Real-time Digital Clock above Tanggal Aktif
  const [nowClock, setNowClock] = useState<string>(() =>
    new Date().toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    })
  );

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowClock(
        new Date().toLocaleTimeString('id-ID', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: false,
        })
      );
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  // Guided Check-in State (Type + Duty Role -> Red-Zone Map + 3s GPS Lock -> Admin QR Scan)
  const [attendanceType, setAttendanceType] = useState<AttendanceType>('praktek_ditempat');
  const [externalTaskDetail, setExternalTaskDetail] = useState<string>('');
  const [studentLat, setStudentLat] = useState<number | null>(null);
  const [studentLng, setStudentLng] = useState<number | null>(null);
  const [studentAcc, setStudentAcc] = useState<number | null>(null);
  const [gpsCountdown, setGpsCountdown] = useState<number | null>(null);
  const [gpsLocked, setGpsLocked] = useState<boolean>(false);
  const [gpsLoading, setGpsLoading] = useState<boolean>(false);
  const [gpsErrorMsg, setGpsErrorMsg] = useState<string>('');
  const countdownTimerRef = useRef<number | null>(null);
  const externalDetailRef = useRef<HTMLTextAreaElement | null>(null);
  const selfieInputRef = useRef<HTMLInputElement | null>(null);
  const [selfieDataUrl, setSelfieDataUrl] = useState<string | null>(null);
  const [selfieFileName, setSelfieFileName] = useState<string>('');
  const [selfieError, setSelfieError] = useState<string>('');
  const [selfieUploading, setSelfieUploading] = useState<boolean>(false);

  const [qrInput, setQrInput] = useState<string>('');
  const [qrScannerOpen, setQrScannerOpen] = useState<boolean>(false);

  // Post-Attendance & Overtime Confirmation Modals
  const [attendanceConfirmModal, setAttendanceConfirmModal] = useState<{
    kind: 'checkin' | 'checkout';
    title: string;
    message: string;
    time: string;
    statusLabel: string;
    detailLabel: string;
  } | null>(null);
  const [overtimeModalOpen, setOvertimeModalOpen] = useState<boolean>(false);
  const [overtimeMinutesPending, setOvertimeMinutesPending] = useState<number>(0);
  const [overtimeNote, setOvertimeNote] = useState<string>('');

  const roleSuggestion = useMemo(
    () =>
      resolveSuggestedTaskRole({
        scheduleTaskRole: todaySchedule?.taskRole,
        placementDivision: anyPlacement?.assignedDivision,
        lastTaskRole: studentAttendance[0]?.taskRole,
        fallbackRole: HOSPITALITY_TASK_ROLE_PRESETS[0],
      }),
    [
      todaySchedule?.taskRole,
      anyPlacement?.assignedDivision,
      studentAttendance,
    ]
  );

  const [taskRolePreset, setTaskRolePreset] = useState<string>(
    roleSuggestion.suggestedRole
  );
  const [customTaskRole, setCustomTaskRole] = useState<string>('');

  useEffect(() => {
    const preferredRole = roleSuggestion.suggestedRole;
    if (preferredRole) {
      const isPreset = (HOSPITALITY_TASK_ROLE_PRESETS as readonly string[]).includes(
        preferredRole
      );
      if (isPreset) {
        setTaskRolePreset(preferredRole);
        setCustomTaskRole('');
      } else {
        setTaskRolePreset('Lainnya');
        setCustomTaskRole(preferredRole);
      }
    }
  }, [roleSuggestion.suggestedRole, student?.id]);

  useEffect(() => {
    return () => {
      if (countdownTimerRef.current !== null) {
        window.clearInterval(countdownTimerRef.current);
      }
    };
  }, []);

  const adminRadiusMeters = Math.min(
    MAX_ATTENDANCE_RADIUS_METERS,
    location?.radiusMeters ?? placement?.radiusMeters ?? 150
  );

  const liveDistance = useMemo(() => {
    if (!location || studentLat === null || studentLng === null) return null;
    return calculateHaversineDistanceMeters(
      studentLat,
      studentLng,
      location.latitude,
      location.longitude
    );
  }, [studentLat, studentLng, location]);

  const withinAdminRadius = useMemo(() => {
    if (liveDistance === null) return false;
    return liveDistance <= adminRadiusMeters;
  }, [liveDistance, adminRadiusMeters]);

  const startGpsCountdownLock = (lat: number, lng: number, acc: number) => {
    if (countdownTimerRef.current !== null) {
      window.clearInterval(countdownTimerRef.current);
      countdownTimerRef.current = null;
    }
    setStudentLat(lat);
    setStudentLng(lng);
    setStudentAcc(acc);
    setGpsLocked(false);
    setGpsCountdown(3);
    setGpsErrorMsg('');

    let rem = 3;
    countdownTimerRef.current = window.setInterval(() => {
      rem -= 1;
      if (rem <= 0) {
        if (countdownTimerRef.current !== null) {
          window.clearInterval(countdownTimerRef.current);
          countdownTimerRef.current = null;
        }
        setGpsCountdown(null);
        setGpsLocked(true);
        const dist = location
          ? calculateHaversineDistanceMeters(lat, lng, location.latitude, location.longitude)
          : 0;
        const okRadius = dist <= adminRadiusMeters;
        setFeedback({
          ok: attendanceType === 'tugas_luar' || okRadius,
          message: okRadius
            ? `GPS terkunci (${dist}m dari ${location?.name ?? 'lokasi'}, batas ${adminRadiusMeters}m).`
            : attendanceType === 'tugas_luar'
            ? `GPS tercatat (${dist}m). Mode Tugas Luar aktif — silakan lengkapi detail kegiatan.`
            : `Posisi Anda ${dist}m di luar batas zona merah admin (${adminRadiusMeters}m). Tidak dapat melakukan absen di tempat.`,
        });
      } else {
        setGpsCountdown(rem);
      }
    }, 1000);
  };

  const handleDetectAndLockGps = () => {
    if (!navigator.geolocation) {
      setGpsErrorMsg('Browser tidak mendukung Geolocation API.');
      setFeedback({ ok: false, message: 'Browser tidak mendukung Geolocation API.' });
      return;
    }
    setGpsLoading(true);
    setGpsLocked(false);
    setGpsErrorMsg('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGpsLoading(false);
        startGpsCountdownLock(
          Number(pos.coords.latitude.toFixed(6)),
          Number(pos.coords.longitude.toFixed(6)),
          Math.round(pos.coords.accuracy)
        );
      },
      (err) => {
        setGpsLoading(false);
        const msg =
          err.code === 1
            ? 'Izin akses lokasi/GPS browser ditolak. Aktifkan izin lokasi pada browser lalu coba kunci ulang.'
            : 'Gagal membaca sinyal GPS terkini perangkat. Pastikan layanan lokasi aktif lalu coba kembali.';
        setGpsErrorMsg(msg);
        setFeedback({ ok: false, message: msg });
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 0 }
    );
  };

  const compressSelfieToDataUrl = async (file: File): Promise<string> => {
    if (!/^image\/(jpeg|jpg|png|webp)$/i.test(file.type)) {
      throw new Error('Gunakan file gambar berformat JPG, PNG, atau WebP.');
    }
    if (file.size > 6 * 1024 * 1024) {
      throw new Error('Ukuran foto selfie maksimal 6 MB.');
    }
    const bitmapUrl = URL.createObjectURL(file);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('File gambar tidak dapat dibaca.'));
        el.src = bitmapUrl;
      });
      const maxWidth = 640;
      const scale = img.width > maxWidth ? maxWidth / img.width : 1;
      const width = Math.max(1, Math.round(img.width * scale));
      const height = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Browser gagal memproses gambar selfie.');
      ctx.drawImage(img, 0, 0, width, height);
      let quality = 0.72;
      let dataUrl = canvas.toDataURL('image/jpeg', quality);
      while (dataUrl.length > 420_000 && quality > 0.35) {
        quality -= 0.12;
        dataUrl = canvas.toDataURL('image/jpeg', quality);
      }
      if (dataUrl.length > 1_600_000) {
        throw new Error('Foto selfie terlalu besar setelah dikompresi. Coba ambil ulang.');
      }
      return dataUrl;
    } finally {
      URL.revokeObjectURL(bitmapUrl);
    }
  };

  const handleSelfieChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setSelfieUploading(true);
    setSelfieError('');
    try {
      const compressed = await compressSelfieToDataUrl(file);
      setSelfieDataUrl(compressed);
      setSelfieFileName(file.name || `selfie-${today}.jpg`);
      setFeedback({ ok: true, message: `Foto selfie (${file.name || 'kamera'}) berhasil dilampirkan.` });
    } catch (err: any) {
      const msg = err?.message || 'Gagal memproses foto selfie.';
      setSelfieError(msg);
      setFeedback({ ok: false, message: msg });
    } finally {
      setSelfieUploading(false);
    }
  };

  const handleSwitchToTugasLuarFallback = () => {
    setAttendanceType('tugas_luar');
    if (!externalTaskDetail.trim()) {
      const reasonPrefix = !isOnline
        ? 'Offline (jaringan terputus) — '
        : gpsErrorMsg
        ? 'GPS error / lokasi tidak terbaca — '
        : '';
      if (reasonPrefix) setExternalTaskDetail(reasonPrefix);
    }
    window.setTimeout(() => externalDetailRef.current?.focus(), 60);
  };

  const effectiveTaskRole =
    taskRolePreset === 'Lainnya' ? customTaskRole.trim() : taskRolePreset;
  const hasGpsCoordsLocked = gpsLocked && studentLat !== null && studentLng !== null;
  const needsSelfieForTugasLuar =
    attendanceType === 'tugas_luar' && (!isOnline || Boolean(gpsErrorMsg) || !hasGpsCoordsLocked);
  const hasSelfieProof = Boolean(selfieDataUrl);

  const canSubmitCheckIn = useMemo(() => {
    if (
      !placement ||
      isReadOnlyArchive ||
      todayAttendance?.checkInTime ||
      journalLockState?.attendanceLocked
    ) {
      return false;
    }
    if (!effectiveTaskRole) return false;
    if (attendanceType === 'tugas_luar') {
      if (externalTaskDetail.trim().length < 5) return false;
      if (needsSelfieForTugasLuar && !hasSelfieProof) return false;
      return true;
    }
    if (!hasGpsCoordsLocked) return false;
    if (!withinAdminRadius) return false;
    if (db.settings.requireDynamicQr && !qrInput.trim()) return false;
    return true;
  }, [
    placement,
    isReadOnlyArchive,
    todayAttendance?.checkInTime,
    journalLockState?.attendanceLocked,
    effectiveTaskRole,
    hasGpsCoordsLocked,
    attendanceType,
    externalTaskDetail,
    needsSelfieForTugasLuar,
    hasSelfieProof,
    withinAdminRadius,
    db.settings.requireDynamicQr,
    qrInput,
  ]);

  const handleCheckIn = async () => {
    if (!student) return;
    if (!effectiveTaskRole) {
      setFeedback({
        ok: false,
        message: 'Konfirmasi peran bertugas hari ini wajib dipilih atau diisi sebelum check-in.',
      });
      return;
    }
    if (attendanceType === 'praktek_ditempat') {
      if (!hasGpsCoordsLocked) {
        setFeedback({
          ok: false,
          message:
            'Silakan kunci GPS terkini (3 detik) terlebih dahulu. Jika GPS error atau offline, gunakan alternatif Tugas Luar dengan foto selfie dan keterangan.',
        });
        return;
      }
      if (!withinAdminRadius) {
        setFeedback({
          ok: false,
          message: `Posisi berada ${liveDistance ?? 0}m di luar batas zona radius admin (${adminRadiusMeters}m). Tidak dapat melakukan absen.`,
        });
        return;
      }
    } else {
      if (externalTaskDetail.trim().length < 5) {
        setFeedback({
          ok: false,
          message: 'Keterangan kegiatan tugas luar (atau alasan GPS error/offline) wajib diisi minimal 5 karakter.',
        });
        return;
      }
      if (needsSelfieForTugasLuar && !hasSelfieProof) {
        setFeedback({
          ok: false,
          message:
            'Untuk absen Tugas Luar saat offline atau GPS belum terkunci/error, wajib melampirkan foto selfie.',
        });
        return;
      }
    }

    const res = await performGpsCheckIn({
      studentId: student.id,
      lat: hasGpsCoordsLocked ? studentLat : null,
      lng: hasGpsCoordsLocked ? studentLng : null,
      accuracyMeters: hasGpsCoordsLocked ? (studentAcc ?? 15) : null,
      taskRole: effectiveTaskRole,
      qrCode: attendanceType === 'praktek_ditempat' ? qrInput.trim() : undefined,
      attendanceType,
      externalTaskDetail: attendanceType === 'tugas_luar' ? externalTaskDetail.trim() : undefined,
      photoProofName: attendanceType === 'tugas_luar' ? selfieFileName || null : null,
      photoProofUrl: attendanceType === 'tugas_luar' ? selfieDataUrl : null,
      isOfflineFallback: attendanceType === 'tugas_luar' && !isOnline,
      gpsErrorFallback: attendanceType === 'tugas_luar' && Boolean(gpsErrorMsg || !hasGpsCoordsLocked),
    });
    setFeedback({ ok: res.ok, message: res.message });
    if (res.ok) {
      const distLabel = hasGpsCoordsLocked
        ? `Jarak ${liveDistance ?? 0}m dari titik pusat`
        : 'GPS tidak tersedia (selfie terlampir)';
      setAttendanceConfirmModal({
        kind: 'checkin',
        title:
          attendanceType === 'tugas_luar'
            ? 'Konfirmasi Absen Tugas Luar Berhasil'
            : 'Konfirmasi Absen Datang Berhasil',
        message: res.message,
        time: nowClock.slice(0, 5).replace('.', ':'),
        statusLabel: attendanceType === 'tugas_luar' ? 'Tugas Luar' : 'Check-in Tercatat',
        detailLabel:
          attendanceType === 'tugas_luar'
            ? `${effectiveTaskRole} · ${distLabel} · ${externalTaskDetail.trim()}`
            : `${effectiveTaskRole} · Jarak ${liveDistance ?? 0}m`,
      });
    }
  };

  const handleCheckOut = async () => {
    if (!todayAttendance) return;
    const res = await performCheckOut(todayAttendance.id);
    if (!res.ok && res.requiresOvertimeConfirmation) {
      setOvertimeMinutesPending(res.overtimeMinutes ?? 61);
      setOvertimeNote('');
      setOvertimeModalOpen(true);
      return;
    }
    setFeedback({ ok: res.ok, message: res.message });
    if (res.ok) {
      setAttendanceConfirmModal({
        kind: 'checkout',
        title: 'Konfirmasi Absen Pulang Berhasil',
        message: res.message,
        time: nowClock.slice(0, 5).replace('.', ':'),
        statusLabel: 'Pulang Tercatat',
        detailLabel: todayAttendance.taskRole,
      });
    }
  };

  const handleConfirmOvertimeCheckOut = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!todayAttendance) return;
    const res = await performCheckOut(todayAttendance.id, undefined, {
      confirmOvertime: true,
      overtimeNote: overtimeNote.trim() || 'Lembur dikonfirmasi siswa',
    });
    setFeedback({ ok: res.ok, message: res.message });
    if (res.ok) {
      setOvertimeModalOpen(false);
      setAttendanceConfirmModal({
        kind: 'checkout',
        title: 'Konfirmasi Absen Pulang Lembur Berhasil',
        message: res.message,
        time: nowClock.slice(0, 5).replace('.', ':'),
        statusLabel: 'Lembur',
        detailLabel: `${todayAttendance.taskRole}${overtimeNote.trim() ? ` · ${overtimeNote.trim()}` : ''}`,
      });
    }
  };

  // Correction modal state
  const [corrTarget, setCorrTarget] = useState<AttendanceRecord | null>(null);
  const [corrType, setCorrType] = useState<AttendanceCorrection['issueType']>('Lupa check-out');
  const [corrIn, setCorrIn] = useState('08:00');
  const [corrOut, setCorrOut] = useState('16:00');
  const [corrStatus, setCorrStatus] = useState<AttendanceStatus>('Hadir');
  const [corrReason, setCorrReason] = useState('');
  const [corrEvidence, setCorrEvidence] = useState('bukti_kegiatan.jpg');

  const openCorrectionModal = (rec: AttendanceRecord) => {
    setCorrTarget(rec);
    setCorrType(rec.checkInTime && !rec.checkOutTime ? 'Lupa check-out' : 'GPS tidak akurat');
    setCorrIn(rec.checkInTime ?? placement?.checkInStart ?? '08:00');
    setCorrOut(rec.checkOutTime ?? placement?.checkOutEnd ?? '16:00');
    setCorrStatus(rec.attendanceStatus === 'Alpa' ? 'Hadir' : rec.attendanceStatus);
    setCorrReason('');
  };

  const handleSubmitCorrection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!corrTarget || !student) return;
    const res = await submitAttendanceCorrection({
      attendanceId: corrTarget.id,
      studentId: student.id,
      issueType: corrType,
      proposedCheckIn: corrIn || null,
      proposedCheckOut: corrOut || null,
      proposedStatus: corrStatus,
      reason: corrReason,
      evidenceFileName: corrEvidence || null,
    });
    setFeedback({ ok: res.ok, message: res.message });
    if (res.ok) setCorrTarget(null);
  };

  // Journal form state (5-day period, no startTime/endTime inputs)
  const [absensiSubView, setAbsensiSubView] = useState<'list' | 'recap'>('list');
  const [journalSubView, setJournalSubView] = useState<'form' | 'recap' | 'portfolio'>('form');
  const [editingJournal, setEditingJournal] = useState<DailyJournal | null>(null);
  const [jDate, setJDate] = useState(today);
  const [jComp, setJComp] = useState('');
  const [jAct, setJAct] = useState('');
  const [jOut, setJOut] = useState('');
  const [jObs, setJObs] = useState('');
  const [jSol, setJSol] = useState('');
  const [jRef, setJRef] = useState('');
  const [jDoc, setJDoc] = useState('');
  const [jUrl, setJUrl] = useState('');
  const [savedLocalDraft, setSavedLocalDraft] = useState<JournalFormDraft | null>(null);
  const [draftSavedAt, setDraftSavedAt] = useState<string>('');
  const draftHydratedRef = useRef(false);

  // Check for saved local draft on student load (only offers restore banner, never overwrites silently)
  useEffect(() => {
    if (!student?.id || draftHydratedRef.current) return;
    draftHydratedRef.current = true;
    const found = loadJournalDraftFromStorage(student.id);
    if (found) {
      setSavedLocalDraft(found);
    }
  }, [student?.id]);

  // Auto-save new journal form edits to device storage
  useEffect(() => {
    if (!student?.id || editingJournal) return;
    const hasAnyInput = [jComp, jAct, jOut, jObs, jSol, jRef, jDoc, jUrl].some(
      (v) => v.trim().length > 0
    );
    if (!hasAnyInput) return;

    const timer = window.setTimeout(() => {
      const nowIso = new Date().toISOString();
      const saved = saveJournalDraftToStorage({
        studentId: student.id,
        periodStartDate: jDate,
        competency: jComp,
        activities: jAct,
        outcomes: jOut,
        obstacles: jObs,
        solutions: jSol,
        reflection: jRef,
        documentationName: jDoc,
        evidenceUrl: jUrl,
        savedAt: nowIso,
      });
      if (saved) {
        setDraftSavedAt(nowIso);
        setSavedLocalDraft(null);
      }
    }, 600);

    return () => window.clearTimeout(timer);
  }, [student?.id, editingJournal, jDate, jComp, jAct, jOut, jObs, jSol, jRef, jDoc, jUrl]);

  const restoreLocalDraft = () => {
    if (!savedLocalDraft) return;
    if (savedLocalDraft.periodStartDate) setJDate(savedLocalDraft.periodStartDate);
    setJComp(savedLocalDraft.competency);
    setJAct(savedLocalDraft.activities);
    setJOut(savedLocalDraft.outcomes);
    setJObs(savedLocalDraft.obstacles);
    setJSol(savedLocalDraft.solutions);
    setJRef(savedLocalDraft.reflection);
    setJDoc(savedLocalDraft.documentationName);
    setJUrl(savedLocalDraft.evidenceUrl);
    setDraftSavedAt(savedLocalDraft.savedAt);
    setSavedLocalDraft(null);
    setFeedback({
      ok: true,
      message: 'Draft lokal berhasil dipulihkan ke formulir jurnal.',
    });
  };

  const discardLocalDraft = () => {
    if (student?.id) {
      clearJournalDraftFromStorage(student.id);
    }
    setSavedLocalDraft(null);
    setDraftSavedAt('');
  };

  const startEditJournal = (j: DailyJournal) => {
    setEditingJournal(j);
    setJDate(j.periodStartDate || j.date);
    setJComp(j.competency);
    setJAct(j.activities);
    setJOut(j.outcomes);
    setJObs(j.obstacles);
    setJSol(j.solutions);
    setJRef(j.reflection);
    setJDoc(j.documentationName ?? '');
    setJUrl(j.evidenceUrl ?? '');
    setJournalSubView('form');
    setActiveTab('jurnal');
  };

  const handleSaveJournal = async (submit: boolean) => {
    if (!student) return;
    const periodStart = jDate;
    const periodEnd = addDaysIso(periodStart, 4);
    const res = await saveDailyJournal({
      id: editingJournal?.id,
      studentId: student.id,
      date: periodStart,
      periodStartDate: periodStart,
      periodEndDate: periodEnd,
      competency: jComp,
      activities: jAct,
      outcomes: jOut,
      obstacles: jObs,
      solutions: jSol,
      reflection: jRef,
      documentationName: jDoc.trim() || null,
      evidenceUrl: jUrl.trim() || null,
      submit,
      revisionNote: editingJournal ? 'Revisi jurnal oleh siswa' : undefined,
    });
    setFeedback({
      ok: res.ok,
      message: res.message,
      contactReminder: res.contactReminder,
    });
    if (res.ok && submit) {
      clearJournalDraftFromStorage(student.id);
      setSavedLocalDraft(null);
      setDraftSavedAt('');
      setEditingJournal(null);
      setJComp('');
      setJAct('');
      setJOut('');
      setJObs('');
      setJSol('');
      setJRef('');
      setJDoc('');
      setJUrl('');
    }
  };

  // Leave / Sick form state
  const [reqKind, setReqKind] = useState<'izin' | 'sakit'>('izin');
  const [reqDate, setReqDate] = useState(today);
  const [reqDays, setReqDays] = useState(1);
  const [reqLetterType, setReqLetterType] = useState<LeaveOrSickRequest['letterType']>(
    'Surat Keterangan Resmi'
  );
  const [reqAttachment, setReqAttachment] = useState('');
  const [reqAttachmentUrl, setReqAttachmentUrl] = useState('');
  const [reqReason, setReqReason] = useState('');

  const handleLeaveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!student) return;
    const urlCheck = sanitizeExternalHttpUrl(reqAttachmentUrl);
    if (!reqAttachmentUrl.trim() || !urlCheck.valid || !urlCheck.normalized) {
      setFeedback({
        ok: false,
        message:
          urlCheck.error ||
          'Link Google Drive (akses publik) atau link media sosial surat izin/sakit wajib diisi (https://...).',
      });
      return;
    }
    const res = await submitLeaveOrSickRequest({
      kind: reqKind,
      studentId: student.id,
      targetDate: reqDate,
      durationDays: reqDays,
      reason: reqReason,
      letterType: reqLetterType,
      attachmentName:
        reqAttachment.trim() ||
        (urlCheck.normalized.includes('drive.google.com')
          ? `${reqLetterType} (Google Drive)`
          : `${reqLetterType} (Tautan Publik)`),
      attachmentUrl: urlCheck.normalized,
    });
    setFeedback({
      ok: res.ok,
      message: res.message,
      contactReminder: res.contactReminder,
    });
    if (res.ok) {
      setReqReason('');
      setReqAttachment('');
      setReqAttachmentUrl('');
    }
  };

  // Warning response state
  const [warningReplyMap, setWarningReplyMap] = useState<Record<string, string>>({});

  const isScheduleGroupTab =
    activeTab === 'jadwal' ||
    activeTab === 'kalender' ||
    activeTab === 'absensi' ||
    activeTab === 'izin';

  const isProfileReportGroupTab =
    activeTab === 'cv' ||
    activeTab === 'tempat' ||
    activeTab === 'rekap_laporan' ||
    activeTab === 'perkembangan' ||
    activeTab === 'portofolio';

  const scheduleSubItems: SubMenuBalloonItem[] = [
    {
      id: 'jadwal',
      label: 'Jadwal & Shift',
      description: 'Jam masuk, pulang & peran bertugas harian',
      icon: CalendarClock,
    },
    {
      id: 'kalender',
      label: 'Kalender Bulanan',
      description: 'Cek status hadir, izin, sakit & libur per tanggal',
      icon: Calendar,
    },
    {
      id: 'absensi',
      label: 'Rekap & Koreksi',
      description: 'Riwayat absen & ajukan koreksi lupa pulang',
      icon: ClipboardCheck,
    },
    {
      id: 'izin',
      label: 'Izin & Sakit',
      description: 'Kirim pengajuan izin atau sakit dengan tautan surat',
      icon: FileText,
    },
  ];

  const journalSubItems: SubMenuBalloonItem[] = [
    {
      id: 'form',
      label: 'Tulis & Daftar Jurnal',
      description: 'Isi jurnal 5 harian & pantau validasi pembimbing',
      icon: BookOpen,
    },
    {
      id: 'recap',
      label: 'Rekap & Cetak Jurnal',
      description: 'Ringkasan laporan jurnal siap cetak atau unduh',
      icon: Printer,
    },
    {
      id: 'portfolio',
      label: 'Portofolio PKL',
      description: 'Kumpulan foto & aktivitas terbaik praktik Anda',
      icon: FolderKanban,
    },
  ];

  const reportSubItems: SubMenuBalloonItem[] = [
    {
      id: 'cv',
      label: 'Identitas & CV',
      description: 'Foto profil, data wajib, medsos & CV siswa',
      icon: IdCard,
      badgeCount: cvCompleteness.complete ? 0 : 1,
    },
    {
      id: 'tempat',
      label: 'Tempat Praktik',
      description: 'Profil lokasi aktif, peta & kontak pembimbing',
      icon: Building2,
    },
    {
      id: 'rekap_laporan',
      label: 'Rekap Absen & Jurnal',
      description: 'Gabungan cetak laporan kehadiran dan jurnal',
      icon: Printer,
    },
    {
      id: 'perkembangan',
      label: 'Nilai & Warning',
      description: 'Pantau nilai kompetensi & catatan pembinaan',
      icon: TrendingUp,
      badgeCount: openWarningsCount > 0 ? openWarningsCount : 0,
    },
  ];

  const destinations: NavDestination[] = [
    {
      id: 'dashboard',
      label: '01. Absen Lokasi',
      shortLabel: 'Beranda',
      icon: Home,
      group: 'Menu Utama',
      description: 'Jam otomatis, shift hari ini & tombol ambil absen',
    },
    {
      id: 'jadwal',
      label: '02. Jadwal & Kehadiran',
      shortLabel: 'Jadwal',
      icon: Calendar,
      group: 'Menu Utama',
      matchTabIds: ['jadwal', 'kalender', 'absensi', 'izin'],
      description: 'Jadwal shift, kalender, rekap koreksi & izin/sakit',
      subItems: scheduleSubItems,
    },
    {
      id: 'jurnal',
      label: '03. Jurnal Praktik',
      shortLabel: 'Jurnal',
      icon: BookOpen,
      locked: !cvCompleteness.complete,
      group: 'Menu Utama',
      description: 'Jurnal 5 harian, rekap cetak & portofolio PKL',
      subItems: cvCompleteness.complete ? journalSubItems : undefined,
      activeSubItemId: journalSubView,
      onSubItemSelect: (subId) => {
        setJournalSubView(subId as 'form' | 'recap' | 'portfolio');
        setActiveTab('jurnal');
      },
    },
    {
      id: 'cv',
      label: '04. Profil & Laporan',
      shortLabel: 'Laporan',
      icon: IdCard,
      badgeCount: openWarningsCount > 0 ? openWarningsCount : cvCompleteness.complete ? 0 : 1,
      group: 'Menu Utama',
      matchTabIds: ['cv', 'tempat', 'rekap_laporan', 'perkembangan', 'portofolio'],
      description: 'Identitas & CV, tempat praktik, rekap & nilai',
      subItems: reportSubItems,
    },
    {
      id: 'history',
      label: '05. History Praktik',
      shortLabel: 'History',
      icon: History,
      group: 'Menu Utama',
      description: 'Jejak semua tempat praktik, kehadiran & nilai',
    },
    {
      id: 'panduan',
      label: 'Panduan & QnA',
      shortLabel: 'Panduan',
      icon: Compass,
      group: 'Bantuan',
      description: 'Tutorial penggunaan & tanya jawab siswa',
    },
  ];

  const mobileBottomItems: NavDestination[] = [
    {
      id: 'dashboard',
      label: '01. Absen Lokasi',
      shortLabel: 'Beranda',
      icon: Home,
      description: 'Jam otomatis, shift hari ini & tombol ambil absen',
    },
    {
      id: 'jadwal',
      label: '02. Jadwal & Kehadiran',
      shortLabel: 'Jadwal',
      icon: Calendar,
      matchTabIds: ['jadwal', 'kalender', 'absensi', 'izin'],
      description: 'Pilih salah satu menu waktu, kalender, atau pengajuan izin.',
      subItems: scheduleSubItems,
    },
    {
      id: 'jurnal',
      label: '03. Jurnal Praktik',
      shortLabel: 'Jurnal',
      icon: BookOpen,
      locked: !cvCompleteness.complete,
      description: 'Pilih bagian jurnal 5 harian, rekap cetak, atau portofolio.',
      subItems: cvCompleteness.complete ? journalSubItems : undefined,
      activeSubItemId: journalSubView,
      onSubItemSelect: (subId) => {
        setJournalSubView(subId as 'form' | 'recap' | 'portfolio');
        setActiveTab('jurnal');
      },
    },
    {
      id: 'cv',
      label: '04. Profil & Laporan',
      shortLabel: 'Laporan',
      icon: IdCard,
      matchTabIds: ['cv', 'tempat', 'rekap_laporan', 'perkembangan', 'portofolio'],
      description: 'Pilih identitas CV, info lokasi, rekap laporan, atau nilai.',
      subItems: reportSubItems,
    },
    {
      id: 'history',
      label: '05. History Praktik',
      shortLabel: 'History',
      icon: History,
      description: 'Jejak perjalanan semua tempat praktik Anda.',
    },
  ];

  const mobileDrawerExtras: DrawerExtraItem[] = [
    {
      id: 'notifikasi',
      label: 'Notifikasi Siswa',
      description: 'Pengingat jurnal, validasi & informasi penting',
      icon: Bell,
      badgeCount: studentNotifItems.length,
      onClick: () => setNotifModalOpen(true),
    },
    {
      id: 'portofolio-extra',
      label: 'Portofolio PKL',
      description: 'Kumpulan dokumentasi & kegiatan terbaik Anda',
      icon: FolderKanban,
      active: activeTab === 'portofolio',
      onClick: () => setActiveTab('portofolio'),
    },
    {
      id: 'panduan',
      label: 'Panduan & QnA',
      description: 'Tutorial alur aplikasi & jawaban pertanyaan',
      icon: Compass,
      active: activeTab === 'panduan',
      onClick: () => setActiveTab('panduan'),
    },
  ];

  if (!student) {
    return (
      <LayoutShell
        destinations={destinations}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        mobileBottomItems={mobileBottomItems}
        mobileDrawerExtras={mobileDrawerExtras}
        mobileDrawerFocusedMode
      >
        <EmptyState
          title="Profil Siswa Belum Terhubung"
          description="Akun Anda belum terhubung dengan data induk siswa sekolah. Hubungi Super Admin."
        />
      </LayoutShell>
    );
  }

  return (
    <LayoutShell
      destinations={destinations}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      mobileBottomItems={mobileBottomItems}
      mobileDrawerExtras={mobileDrawerExtras}
      mobileDrawerFocusedMode
      hideMobileTopPwaBanner={activeTab === 'dashboard'}
      hideGlobalAvatarReminder={activeTab === 'dashboard'}
    >
      <ToastBanner feedback={feedback} onDismiss={() => setFeedback(null)} />

      {/* Balon sub-menu untuk 02. Jadwal & Kehadiran (tanpa geser samping) */}
      {isScheduleGroupTab && (
        <SubMenuBalloonHeader
          groupLabel="02. Jadwal & Kehadiran"
          items={scheduleSubItems}
          activeItemId={activeTab}
          onSelect={setActiveTab}
        />
      )}

      {/* Balon sub-menu untuk 04. Profil & Laporan (tanpa geser samping) */}
      {isProfileReportGroupTab && (
        <SubMenuBalloonHeader
          groupLabel="04. Profil & Laporan"
          items={reportSubItems}
          activeItemId={activeTab}
          onSelect={setActiveTab}
          quickLink={{
            label: 'Lihat History Praktik',
            icon: History,
            onClick: () => setActiveTab('history'),
          }}
        />
      )}

      {/* 1. BERANDA — ABSEN LOKASI (BEBAS CAMPURAN NOTIFIKASI) */}
      {activeTab === 'dashboard' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="min-w-0">
              <p className="text-xs text-slate-600">
                {student.className} · {student.major} · NIS {student.nis}
              </p>
              <h1 className="text-2xl font-bold text-slate-900 mt-0.5 truncate">
                {student.name}
              </h1>
            </div>
            <div className="flex items-center gap-3 self-start sm:self-auto">
              <div className="bg-white border border-slate-200 rounded-xl px-4 py-2 text-left sm:text-right">
                <div
                  aria-label="Jam digital saat ini"
                  className="text-2xl sm:text-3xl font-bold font-mono tabular-nums tracking-tight text-slate-900 leading-none"
                >
                  {nowClock.replace(/\./g, ':')}
                </div>
                <div className="text-[11px] text-slate-600 mt-1 whitespace-nowrap">
                  {formattedTodayId}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setNotifModalOpen(true)}
                aria-label="Buka pusat notifikasi"
                className={`relative min-h-[48px] px-3.5 rounded-xl border inline-flex items-center gap-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  urgentNotifCount > 0
                    ? 'bg-amber-50 border-amber-300 text-amber-950 hover:bg-amber-100'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Bell className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline">Notifikasi</span>
                {studentNotifItems.length > 0 && (
                  <span className="font-mono tabular-nums font-bold">
                    ({studentNotifItems.length})
                  </span>
                )}
              </button>
            </div>
          </div>

          {(!student.teacherId || !placement) && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 text-xs text-amber-900">
              {!student.teacherId ? (
                <span>
                  <strong className="font-semibold">Tahap 1 — Menunggu Pemetaan Guru Pembimbing:</strong>{' '}
                  Akun Anda sudah terdaftar. Guru Pembimbing atau Super Admin akan memetakan pembimbing Anda terlebih dahulu.
                </span>
              ) : anyPlacement?.status === 'Menunggu Validasi Admin' ? (
                <span>
                  <strong className="font-semibold">
                    Tahap 2 — Menunggu Konfirmasi Admin (
                    {resolveLocationAdminNames({
                      locationId: anyPlacement.locationId,
                      practiceAdminId: anyPlacement.practiceAdminId,
                      practiceAdmins: db.practiceAdmins,
                    })}
                    ):
                  </strong>{' '}
                  Guru Pembimbing telah menempatkan Anda di <strong>{location?.name ?? 'Lokasi Industri'}</strong>. Menunggu konfirmasi dari Admin{' '}
                  <strong>
                    {resolveLocationAdminNames({
                      locationId: anyPlacement.locationId,
                      practiceAdminId: anyPlacement.practiceAdminId,
                      practiceAdmins: db.practiceAdmins,
                    })}
                  </strong>{' '}
                  atau Super Admin sebelum presensi diaktifkan.
                </span>
              ) : anyPlacement?.status === 'Ditolak' ? (
                <span>
                  <strong className="font-semibold">Penempatan Ditolak Admin Lokasi:</strong>{' '}
                  Pengajuan di <strong>{location?.name ?? 'Lokasi Industri'}</strong> ditolak. Silakan hubungi Guru Pembimbing ({teacher?.name ?? 'Pembimbing'}) untuk penempatan ulang.
                </span>
              ) : (
                <span>
                  <strong className="font-semibold">Menunggu Penempatan Tempat Praktik:</strong>{' '}
                  Guru Pembimbing ({teacher?.name ?? 'Pembimbing'}) akan menempatkan Anda di lokasi praktik mitra industri.
                </span>
              )}
            </div>
          )}

          {/* Primary Action Split: GPS Check-in/Check-out + Today Schedule */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 sm:p-6 flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h2 className="text-base font-semibold text-slate-900">
                      Presensi Lokasi Hari Ini
                    </h2>
                    <p className="text-xs text-slate-600 mt-0.5">
                      {location
                        ? `${location.name} · Zona Merah Admin ${adminRadiusMeters}m`
                        : 'Belum ada lokasi penempatan aktif'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setActiveTab('kalender')}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
                    >
                      <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                      Kalender Bulanan
                    </button>
                    <StatusLabel
                      value={
                        todayAttendance
                          ? todayAttendance.validationStatus
                          : 'Belum Absen'
                      }
                    />
                  </div>
                </div>

                {/* Shift timing guidelines */}
                {todaySchedule && placement && !todaySchedule.isHoliday ? (
                  <div className="mt-4 space-y-2.5">
                    {(() => {
                      const sM = timeToMinutes(todaySchedule.startTime);
                      const eM = timeToMinutes(todaySchedule.endTime);
                      const adjEnd = eM <= sM ? eM + 1440 : eM;
                      return (
                        <div className="bg-blue-50/70 border border-blue-200 rounded-lg px-3.5 py-2.5 text-xs space-y-1">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-semibold text-blue-900">
                              Pedoman Shift {todaySchedule.shiftName} ({location?.name ?? 'Lokasi'}):
                            </span>
                            <span className="font-mono tabular-nums font-bold text-blue-900">
                              Masuk {todaySchedule.startTime} · Pulang {todaySchedule.endTime}
                            </span>
                          </div>
                          <p className="text-[11px] text-blue-800">
                            Presensi mengikuti jam mulai/berakhir shift Anda. Masuk dibuka mulai 1 jam sebelum jam mulai shift ({formatMinutesToHHmm(sM - 60)}) s.d. maks. 3 jam setelahnya ({formatMinutesToHHmm(sM + 180)}, terhitung <strong>Terlambat</strong>). Pulang dibuka mulai 3 jam sebelum jam berakhir shift ({formatMinutesToHHmm(adjEnd - 180)}, tercatat Pulang Mendahului) s.d. 1 jam setelahnya ({formatMinutesToHHmm(adjEnd + 60)}, masih normal); lewat itu dihitung <strong>Lembur</strong> hingga pergantian hari. Check-in tanpa absen pulang hingga pergantian hari otomatis dianggap <strong>Alpa</strong>.
                          </p>
                        </div>
                      );
                    })()}
                  </div>
                ) : (
                  <div className="mt-4 space-y-1.5">
                    <p className="text-sm text-amber-700">
                      {todaySchedule?.isHoliday
                        ? 'Hari ini dijadwalkan Libur / Off Duty (Jika ada Tugas Luar tanpa shift, pilih mode Tugas Luar di bawah).'
                        : placement
                        ? `Pedoman shift aktif: ${placement.shiftName} (${placement.checkInStart} – ${placement.checkOutEnd})${placement.assignedDivision ? ` · Bagian: ${placement.assignedDivision}` : ''}.`
                        : 'Tidak ada jadwal praktik aktif hari ini.'}
                    </p>
                    <p className="text-[11px] text-slate-600">
                      Presensi mengikuti jam mulai/berakhir shift masing-masing siswa. Check-in tanpa absen pulang hingga pergantian hari otomatis dianggap <strong>Alpa</strong>.
                    </p>
                  </div>
                )}

                {journalLockState?.isUnlockedToday && (
                  <div className="mt-3 bg-indigo-50 border border-indigo-200 rounded-xl px-3.5 py-2.5 text-xs text-indigo-950 flex items-start gap-2">
                    <LockOpen className="w-4 h-4 text-indigo-700 shrink-0 mt-0.5" aria-hidden="true" />
                    <div>
                      <span className="font-semibold">
                        Akses Absensi Dibuka Sementara oleh {journalLockState.lastJournalUnlockBy ?? 'Admin / Guru Pembimbing'}
                      </span>{' '}
                      · Sisa kuota pembukaan kunci: <strong>{journalLockState.remainingUnlockChances}/3</strong>. Harap segera lengkapi &amp; validasikan jurnal periode 5 hari Anda.
                    </div>
                  </div>
                )}

                {/* Two Rounded Cards (Jam Absen Datang & Jam Absen Pulang) */}
                {todayAttendance && (
                  <div className="mt-4 space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {/* Card 1: Jam Absen Datang */}
                      {(() => {
                        const isTugasLuar =
                          todayAttendance.attendanceType === 'tugas_luar' ||
                          todayAttendance.attendanceStatus === 'Tugas Luar';
                        const isTerlambat = todayAttendance.attendanceStatus === 'Terlambat';
                        const boxClass = isTugasLuar
                          ? 'bg-indigo-50 border-indigo-300 text-indigo-950'
                          : isTerlambat
                          ? 'bg-red-50 border-red-300 text-red-950'
                          : 'bg-emerald-50 border-emerald-300 text-emerald-950';
                        const badgeClass = isTugasLuar
                          ? 'bg-indigo-600 text-white'
                          : isTerlambat
                          ? 'bg-red-600 text-white'
                          : 'bg-emerald-700 text-white';
                        const label = isTugasLuar
                          ? 'Tugas Luar'
                          : isTerlambat
                          ? 'Terlambat'
                          : 'Tepat Waktu';
                        return (
                          <div className={`rounded-2xl border-2 p-4 ${boxClass}`}>
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-semibold uppercase tracking-wide opacity-80">
                                Jam Absen Datang
                              </span>
                              <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${badgeClass}`}>
                                {label}
                              </span>
                            </div>
                            <div className="text-3xl font-bold font-mono tabular-nums mt-2">
                              {todayAttendance.checkInTime ?? '—'}
                            </div>
                            <div className="text-xs mt-1.5 opacity-90">
                              Peran: <strong>{todayAttendance.taskRole}</strong>
                              {todayAttendance.externalTaskDetail
                                ? ` · ${todayAttendance.externalTaskDetail}`
                                : ''}
                            </div>
                            <AttendanceSelfieProofBadge
                              photoProofUrl={todayAttendance.photoProofUrl}
                              photoProofName={todayAttendance.photoProofName}
                              distanceMeters={todayAttendance.distanceMeters}
                              studentName={student?.name}
                              date={todayAttendance.date}
                            />
                          </div>
                        );
                      })()}

                      {/* Card 2: Jam Absen Pulang */}
                      {(() => {
                        const isTugasLuar =
                          todayAttendance.attendanceType === 'tugas_luar' ||
                          todayAttendance.attendanceStatus === 'Tugas Luar';
                        const derivedOut = deriveCheckOutStatusForRecord(
                          todayAttendance,
                          todaySchedule
                        );
                        const hasOut = Boolean(todayAttendance.checkOutTime);
                        const boxClass = !hasOut
                          ? 'bg-slate-50 border-slate-200 border-dashed text-slate-700'
                          : isTugasLuar || derivedOut === 'Tugas Luar'
                          ? 'bg-indigo-50 border-indigo-300 text-indigo-950'
                          : derivedOut === 'Pulang Mendahului'
                          ? 'bg-amber-50 border-amber-300 text-amber-950'
                          : derivedOut === 'Lembur'
                          ? 'bg-purple-50 border-purple-300 text-purple-950'
                          : 'bg-emerald-50 border-emerald-300 text-emerald-950';
                        const badgeClass = !hasOut
                          ? 'bg-slate-200 text-slate-700'
                          : isTugasLuar || derivedOut === 'Tugas Luar'
                          ? 'bg-indigo-600 text-white'
                          : derivedOut === 'Pulang Mendahului'
                          ? 'bg-amber-600 text-white'
                          : derivedOut === 'Lembur'
                          ? 'bg-purple-700 text-white'
                          : 'bg-emerald-700 text-white';
                        const outLabel = !hasOut
                          ? 'Belum Pulang'
                          : derivedOut ?? 'Tepat Waktu';

                        return (
                          <div className={`rounded-2xl border-2 p-4 ${boxClass}`}>
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-semibold uppercase tracking-wide opacity-80">
                                Jam Absen Pulang
                              </span>
                              <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${badgeClass}`}>
                                {outLabel}
                              </span>
                            </div>
                            <div className="text-3xl font-bold font-mono tabular-nums mt-2">
                              {todayAttendance.checkOutTime ?? '—:—'}
                            </div>
                            <div className="text-xs mt-1.5 opacity-90">
                              {hasOut
                                ? todayAttendance.overtimeMinutes
                                  ? `Lembur +${todayAttendance.overtimeMinutes} menit${
                                      todayAttendance.overtimeNote
                                        ? ` (${todayAttendance.overtimeNote})`
                                        : ''
                                    }`
                                  : `Validasi: ${todayAttendance.validationStatus}`
                                : 'Tekan Check-out saat selesai bertugas'}
                            </div>
                          </div>
                        );
                      })()}
                    </div>
                  </div>
                )}

                {/* Attendance Lockout Banner when 5-day journal / 3-day validation / >3 teacher delay rule triggers */}
                {journalLockState?.attendanceLocked && (
                  <div className="mt-4 bg-[#FCF7F6] border border-[#E3C9C5] border-l-4 border-l-[#9B3E44] rounded-xl p-4 space-y-2">
                    <div className="flex items-start gap-2.5">
                      <AlertTriangle className="w-5 h-5 text-[#8C363C] shrink-0 mt-0.5" aria-hidden="true" />
                      <div className="space-y-1 text-xs text-[#4D2629]">
                        <p className="font-bold text-sm text-[#3F1D20]">
                          Absensi Dikunci — Akun Hanya Dapat Mengisi Jurnal
                        </p>
                        {journalLockState.lockReasons.map((reason, idx) => (
                          <p key={idx}>{reason}</p>
                        ))}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab('jurnal')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#7A2F35] hover:bg-[#622429] rounded-lg transition-colors"
                    >
                      <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                      Buka Menu Jurnal Sekarang
                    </button>
                  </div>
                )}

                {/* Non-blocking warning when supervisor validation is delayed (student stays unlocked) */}
                {!journalLockState?.attendanceLocked &&
                  journalLockState &&
                  journalLockState.supervisorDelayWarnings.length > 0 && (
                    <div className="mt-4 bg-amber-50 border border-amber-300 rounded-xl p-3.5 text-xs text-amber-950 space-y-1">
                      <div className="flex items-start gap-2">
                        <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
                        <div className="space-y-1">
                          <p className="font-bold">
                            Peringatan Validasi Pembimbing (Absensi Tetap Terbuka)
                          </p>
                          {journalLockState.supervisorDelayWarnings.map((warn, idx) => (
                            <p key={idx}>{warn}</p>
                          ))}
                          <p className="text-amber-800">
                            Anda tetap dapat melakukan absensi harian karena jurnal sudah dikirim. Mohon ingatkan{' '}
                            <strong>{mentor?.name ?? 'Admin Tempat Praktik'}</strong> /{' '}
                            <strong>{teacher?.name ?? 'Guru Pembimbing'}</strong>.
                          </p>
                        </div>
                      </div>
                    </div>
                  )}

                {/* Guided 3-Step Check-in Flow (No Photo Proof) */}
                {!todayAttendance?.checkInTime && location && !journalLockState?.attendanceLocked && (
                  <div className="mt-4 space-y-4">
                    {/* STEP 1: Jenis Absen & Konfirmasi Peran */}
                    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-900 uppercase tracking-wide">
                          1. Jenis Absen &amp; Konfirmasi Peran / Tugas
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setAttendanceType('praktek_ditempat')}
                          className={`p-2.5 rounded-lg border text-left transition-colors ${
                            attendanceType === 'praktek_ditempat'
                              ? 'bg-slate-900 text-white border-slate-900'
                              : 'bg-white text-slate-800 border-slate-300 hover:bg-slate-50'
                          }`}
                        >
                          <span className="block text-xs font-bold">
                            Praktik di Tempat (Sesuai Shift)
                          </span>
                          <span className="block text-[11px] opacity-80 mt-0.5">
                            Wajib GPS dalam zona merah admin &amp; scan QR
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setAttendanceType('tugas_luar')}
                          className={`p-2.5 rounded-lg border text-left transition-colors ${
                            attendanceType === 'tugas_luar'
                              ? 'bg-indigo-700 text-white border-indigo-700'
                              : 'bg-white text-slate-800 border-slate-300 hover:bg-slate-50'
                          }`}
                        >
                          <span className="block text-xs font-bold">
                            Tugas Luar (Tanpa Shift)
                          </span>
                          <span className="block text-[11px] opacity-80 mt-0.5">
                            Alternatif saat bertugas di luar, GPS error, atau offline (jarak ke pusat lokasi tetap dicatat bila GPS aktif)
                          </span>
                        </button>
                      </div>

                      {/* Saran Alternatif Tugas Luar untuk Siswa */}
                      <div
                        className={`rounded-lg border px-3 py-2.5 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                          !isOnline || gpsErrorMsg
                            ? 'bg-amber-50 border-amber-300 text-amber-950'
                            : 'bg-sky-50 border-sky-200 text-sky-950'
                        }`}
                      >
                        <div className="flex items-start gap-2">
                          {!isOnline ? (
                            <WifiOff className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
                          ) : (
                            <Lightbulb
                              className={`w-4 h-4 shrink-0 mt-0.5 ${
                                gpsErrorMsg ? 'text-amber-700' : 'text-sky-700'
                              }`}
                              aria-hidden="true"
                            />
                          )}
                          <div className="space-y-0.5">
                            <p className="font-bold">
                              {!isOnline
                                ? 'Perangkat sedang offline — Gunakan Alternatif Tugas Luar'
                                : gpsErrorMsg
                                ? 'GPS bermasalah — Gunakan Alternatif Tugas Luar'
                                : 'Saran untuk Siswa: GPS Error atau Offline?'}
                            </p>
                            <p className="leading-snug opacity-90">
                              Anda dapat menggunakan absen <strong>Tugas Luar</strong> sebagai alternatif jika GPS error atau jaringan offline dengan melampirkan <strong>foto selfie</strong> dan <strong>keterangan</strong>. Jika GPS tersedia, lokasi tetap dicatat dan jaraknya diukur ke titik pusat tempat praktik.
                            </p>
                          </div>
                        </div>
                        {attendanceType !== 'tugas_luar' && (
                          <button
                            type="button"
                            onClick={handleSwitchToTugasLuarFallback}
                            className={`shrink-0 px-3 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer ${
                              !isOnline || gpsErrorMsg
                                ? 'bg-amber-700 hover:bg-amber-800 text-white'
                                : 'bg-sky-700 hover:bg-sky-800 text-white'
                            }`}
                          >
                            Pakai Tugas Luar
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label
                            htmlFor="checkin-task-role"
                            className="block text-xs font-semibold text-slate-700 mb-1"
                          >
                            Konfirmasi Peran Bertugas (Wajib)
                          </label>
                          <select
                            id="checkin-task-role"
                            value={taskRolePreset}
                            onChange={(e) => setTaskRolePreset(e.target.value)}
                            className="w-full px-3 py-2 text-xs font-medium border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                          >
                            {HOSPITALITY_TASK_ROLE_PRESETS.map((role) => (
                              <option key={role} value={role}>
                                {role}
                              </option>
                            ))}
                            <option value="Lainnya">Lainnya (Isi manual)...</option>
                          </select>
                        </div>
                        {taskRolePreset === 'Lainnya' && (
                          <div>
                            <label
                              htmlFor="checkin-task-custom"
                              className="block text-xs font-semibold text-slate-700 mb-1"
                            >
                              Tulis Peran Tugas Khusus
                            </label>
                            <input
                              id="checkin-task-custom"
                              type="text"
                              value={customTaskRole}
                              onChange={(e) => setCustomTaskRole(e.target.value)}
                              placeholder="Contoh: Banquet Event Staff"
                              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                            />
                          </div>
                        )}
                      </div>

                      {attendanceType === 'tugas_luar' && (
                        <div className="space-y-3 rounded-lg border border-indigo-200 bg-indigo-50/60 p-3">
                          <div>
                            <label
                              htmlFor="checkin-external-detail"
                              className="block text-xs font-semibold text-indigo-950 mb-1"
                            >
                              Keterangan Tugas Luar / Alasan GPS Error atau Offline (Wajib, min. 5 karakter)
                            </label>
                            <textarea
                              ref={externalDetailRef}
                              id="checkin-external-detail"
                              rows={2}
                              value={externalTaskDetail}
                              onChange={(e) => setExternalTaskDetail(e.target.value)}
                              placeholder="Contoh: Event banquet luar hotel / atau alasan: GPS error di basement, sinyal offline..."
                              className="w-full px-3 py-2 text-xs border border-indigo-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-indigo-600"
                            />
                          </div>

                          <div className="space-y-2">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div>
                                <span className="block text-xs font-semibold text-indigo-950">
                                  Foto Selfie Bukti Kehadiran{' '}
                                  {needsSelfieForTugasLuar ? (
                                    <span className="text-red-700 font-bold">(Wajib saat offline / GPS belum terkunci)</span>
                                  ) : (
                                    <span className="text-indigo-700 font-normal">(Disarankan)</span>
                                  )}
                                </span>
                                <span className="block text-[11px] text-slate-600">
                                  Gunakan kamera depan (selfie) di lokasi praktik / kegiatan sebagai bukti verifikasi pembimbing.
                                </span>
                              </div>
                              <div className="flex items-center gap-2">
                                <input
                                  ref={selfieInputRef}
                                  type="file"
                                  accept="image/*"
                                  capture="user"
                                  onChange={handleSelfieChange}
                                  className="hidden"
                                />
                                <button
                                  type="button"
                                  onClick={() => selfieInputRef.current?.click()}
                                  disabled={selfieUploading}
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-indigo-700 hover:bg-indigo-800 rounded-lg cursor-pointer disabled:opacity-60"
                                >
                                  <Camera className="w-3.5 h-3.5" aria-hidden="true" />
                                  {selfieUploading
                                    ? 'Memproses...'
                                    : selfieDataUrl
                                    ? 'Ganti Foto Selfie'
                                    : 'Ambil / Unggah Selfie'}
                                </button>
                                {selfieDataUrl && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setSelfieDataUrl(null);
                                      setSelfieFileName('');
                                      setSelfieError('');
                                    }}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                    Hapus
                                  </button>
                                )}
                              </div>
                            </div>
                            {selfieError && (
                              <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-2.5 py-1.5">
                                {selfieError}
                              </p>
                            )}
                            {selfieDataUrl && (
                              <div className="flex items-center gap-3 bg-white border border-indigo-200 rounded-lg p-2">
                                <img
                                  src={selfieDataUrl}
                                  alt="Preview foto selfie absensi"
                                  className="w-16 h-16 rounded-lg object-cover border border-slate-200 shrink-0"
                                />
                                <div className="min-w-0 text-xs">
                                  <p className="font-semibold text-emerald-800">
                                    Foto selfie siap dilampirkan
                                  </p>
                                  <p className="text-slate-500 truncate">{selfieFileName}</p>
                                  {hasGpsCoordsLocked && liveDistance !== null && (
                                    <p className="text-indigo-700 font-mono mt-0.5">
                                      Jarak terukur: {liveDistance} m dari titik pusat {location.name}
                                    </p>
                                  )}
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* STEP 2: Konfirmasi GPS Terkini + MAP Zona Merah + Kunci 3 Detik */}
                    <div className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="text-xs font-bold text-slate-900 uppercase tracking-wide block">
                            2. Konfirmasi GPS Terkini &amp; Peta Zona Merah (Kunci 3 Detik)
                          </span>
                          {attendanceType === 'tugas_luar' && (
                            <span className="text-[11px] text-slate-600 block mt-0.5">
                              Jika GPS tersedia, jarak tetap diukur ke titik pusat {location.name}. Jika GPS error/offline, cukup lampirkan foto selfie &amp; keterangan di Langkah 1.
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={handleDetectAndLockGps}
                          disabled={gpsLoading || (gpsCountdown !== null && gpsCountdown > 0)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60"
                        >
                          <Navigation className="w-3.5 h-3.5" aria-hidden="true" />
                          {gpsLoading
                            ? 'Mengambil Lokasi...'
                            : gpsCountdown !== null && gpsCountdown > 0
                            ? `Mengunci (${gpsCountdown}s)...`
                            : gpsLocked
                            ? 'Perbarui & Kunci Ulang GPS (3s)'
                            : 'Konfirmasi & Kunci GPS Terkini (3s)'}
                        </button>
                      </div>

                      <AttendanceRadiusMap
                        locationName={location.name}
                        locationLat={location.latitude}
                        locationLng={location.longitude}
                        radiusMeters={adminRadiusMeters}
                        studentLat={studentLat}
                        studentLng={studentLng}
                        distanceMeters={liveDistance}
                        withinRadius={withinAdminRadius}
                        gpsLocked={gpsLocked}
                        countdownSeconds={gpsCountdown}
                      />

                      {attendanceType === 'tugas_luar' && hasGpsCoordsLocked && liveDistance !== null && (
                        <div className="text-xs text-indigo-900 bg-indigo-50 border border-indigo-200 rounded-lg px-3 py-2 font-medium">
                          Lokasi Tugas Luar tercatat: jarak <strong>{liveDistance} meter</strong> dari titik pusat <strong>{location.name}</strong>.
                        </div>
                      )}

                      {gpsErrorMsg && (
                        <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <span>{gpsErrorMsg}</span>
                          {attendanceType !== 'tugas_luar' && (
                            <button
                              type="button"
                              onClick={handleSwitchToTugasLuarFallback}
                              className="shrink-0 px-2.5 py-1 rounded bg-red-700 hover:bg-red-800 text-white text-[11px] font-semibold cursor-pointer"
                            >
                              Beralih ke Tugas Luar
                            </button>
                          )}
                        </div>
                      )}

                      {attendanceType === 'praktek_ditempat' &&
                        gpsLocked &&
                        !withinAdminRadius && (
                          <div className="text-xs text-red-800 bg-red-50 border border-red-300 rounded-lg px-3 py-2 font-medium">
                            Anda berada {liveDistance} meter di luar batas zona merah admin ({adminRadiusMeters}m). Absen praktik di tempat dikunci dan tidak dapat dilakukan di luar radius.
                          </div>
                        )}
                    </div>

                    {/* STEP 3: Scan QR / Barcode dari Admin (khusus Praktik di Tempat) */}
                    {attendanceType === 'praktek_ditempat' && (
                      <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <span className="text-xs font-bold text-slate-900 uppercase tracking-wide block">
                              3. Scan QR / Barcode dari Admin{' '}
                              {db.settings.requireDynamicQr ? '(Wajib)' : '(Opsional)'}
                            </span>
                            <span className="text-[11px] text-slate-600">
                              Scan QR Code yang ditampilkan di layar Admin Tempat Praktik.
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => setQrScannerOpen(true)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg"
                          >
                            <QrCode className="w-4 h-4" aria-hidden="true" />
                            {qrInput ? 'Scan Ulang QR Admin' : 'Scan QR / Barcode Admin'}
                          </button>
                        </div>

                        {qrInput && (
                          <div
                            className={`text-xs rounded-lg px-3 py-2 border font-medium flex items-center justify-between gap-2 ${
                              qrInput.trim().toUpperCase() ===
                              location.dynamicQrCode.trim().toUpperCase()
                                ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                                : 'bg-red-50 border-red-300 text-red-900'
                            }`}
                          >
                            <span>
                              Hasil Scan QR:{' '}
                              <strong className="font-mono">{qrInput}</strong>
                            </span>
                            <span>
                              {qrInput.trim().toUpperCase() ===
                              location.dynamicQrCode.trim().toUpperCase()
                                ? 'Cocok dengan QR Lokasi'
                                : 'Kode QR tidak cocok'}
                            </span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Live Check-in Prerequisite Checklist */}
              {!todayAttendance?.checkInTime && location && !journalLockState?.attendanceLocked && (
                <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50/80 p-3">
                  <p className="text-[11px] font-bold uppercase tracking-wide text-slate-600 mb-2">
                    Daftar Cek Sebelum Check-in
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs">
                    {[
                      {
                        label: 'Peran/divisi tugas dipilih',
                        done: Boolean(effectiveTaskRole),
                      },
                      {
                        label:
                          attendanceType === 'tugas_luar'
                            ? 'GPS terkunci (opsional; ukur jarak ke pusat)'
                            : 'GPS terkini sudah dikunci (3s)',
                        done: hasGpsCoordsLocked,
                      },
                      ...(attendanceType === 'tugas_luar'
                        ? [
                            {
                              label: 'Keterangan tugas luar min. 5 karakter',
                              done: externalTaskDetail.trim().length >= 5,
                            },
                            {
                              label: needsSelfieForTugasLuar
                                ? 'Foto selfie dilampirkan (wajib saat offline/GPS blm terkunci)'
                                : 'Foto selfie dilampirkan (disarankan)',
                              done: hasSelfieProof,
                            },
                          ]
                        : [
                            {
                              label: `Dalam radius zona merah (${adminRadiusMeters}m)`,
                              done: hasGpsCoordsLocked && withinAdminRadius,
                            },
                            ...(db.settings.requireDynamicQr
                              ? [
                                  {
                                    label: 'QR / Barcode Admin sudah di-scan',
                                    done: Boolean(qrInput.trim()),
                                  },
                                ]
                              : []),
                          ]),
                    ].map((check) => (
                      <div
                        key={check.label}
                        className={`inline-flex items-center gap-1.5 ${
                          check.done ? 'text-emerald-800 font-medium' : 'text-slate-600'
                        }`}
                      >
                        {check.done ? (
                          <CheckCircle2
                            className="w-3.5 h-3.5 text-emerald-600 shrink-0"
                            aria-hidden="true"
                          />
                        ) : (
                          <Circle
                            className="w-3.5 h-3.5 text-slate-400 shrink-0"
                            aria-hidden="true"
                          />
                        )}
                        <span>{check.label}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="mt-5 flex flex-wrap gap-3">
                {!todayAttendance?.checkInTime ? (
                  <button
                    type="button"
                    onClick={handleCheckIn}
                    disabled={!canSubmitCheckIn}
                    className="flex-1 min-h-[52px] inline-flex items-center justify-center gap-2 px-6 py-3 text-base font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-xl transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                  >
                    <MapPin className="w-5 h-5" aria-hidden="true" />
                    {attendanceType === 'tugas_luar'
                      ? 'Ambil Absen Tugas Luar'
                      : 'Ambil Absen Masuk'}
                  </button>
                ) : !todayAttendance.checkOutTime ? (
                  <button
                    type="button"
                    onClick={handleCheckOut}
                    disabled={isReadOnlyArchive}
                    className="flex-1 min-h-[52px] inline-flex items-center justify-center gap-2 px-6 py-3 text-base font-semibold text-white bg-amber-600 hover:bg-amber-700 rounded-xl transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
                    Absen Pulang Selesai Praktik
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setActiveTab('jurnal')}
                    className="flex-1 min-h-[52px] inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-semibold text-blue-800 bg-blue-50 hover:bg-blue-100 rounded-xl transition-colors cursor-pointer"
                  >
                    <BookOpen className="w-5 h-5" aria-hidden="true" />
                    Tulis / Cek Jurnal Hari Ini
                  </button>
                )}
              </div>
            </section>

            {/* Right: Mentor, Guru & Quick Action Links */}
            <aside className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 sm:p-6 flex flex-col justify-between">
              <div className="space-y-4">
                <h2 className="text-base font-semibold text-slate-900">
                  Pembimbing &amp; Tindak Lanjut
                </h2>
                <div className="space-y-3 text-sm divide-y divide-slate-100">
                  <div className="pt-1">
                    <span className="text-xs text-slate-500 block">Mentor Tempat Praktik</span>
                    <span className="font-semibold text-slate-900">
                      {mentor?.name ?? 'Belum ditetapkan'}
                    </span>
                    {mentor && (
                      <span className="block text-xs text-slate-600">{mentor.position}</span>
                    )}
                  </div>
                  <div className="pt-3">
                    <span className="text-xs text-slate-500 block">Bagian / Divisi Bertugas</span>
                    <span className="font-semibold text-slate-900">
                      {todayAttendance?.taskRole
                        ? `${todayAttendance.taskRole} (${
                            todayAttendance.validationStatus === 'Valid'
                              ? 'Tervalidasi Admin'
                              : `Konfirmasi Siswa · Menunggu Admin: ${resolveLocationAdminNames({
                                  locationId: todayAttendance.locationId,
                                  practiceAdminId: anyPlacement?.practiceAdminId,
                                  practiceAdmins: db.practiceAdmins,
                                })}`
                          })`
                        : anyPlacement?.assignedDivision || 'Konfirmasi langsung saat check-in harian'}
                    </span>
                    {todayAttendance?.taskRole &&
                      anyPlacement?.assignedDivision &&
                      todayAttendance.taskRole !== anyPlacement.assignedDivision && (
                        <span className="block text-xs text-slate-500 mt-0.5">
                          Divisi tetap di penempatan: {anyPlacement.assignedDivision}
                        </span>
                      )}
                  </div>
                  <div className="pt-3">
                    <span className="text-xs text-slate-500 block">Guru Pembimbing</span>
                    <span className="font-semibold text-slate-900">
                      {teacher?.name ?? 'Belum ditetapkan'}
                    </span>
                    {teacher && (
                      <span className="block text-xs text-slate-600">
                        NIP {teacher.nip} · {teacher.department}
                      </span>
                    )}
                  </div>
                  <div className="pt-3">
                    <span className="text-xs text-slate-500 block">Periode Penempatan</span>
                    <span className="font-mono tabular-nums text-xs font-medium text-slate-800">
                      {placement ? `${placement.startDate} s.d. ${placement.endDate}` : '—'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-5 pt-4 border-t border-slate-100 grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setActiveTab('jurnal')}
                  className="min-h-[44px] px-3 py-2 text-xs font-semibold text-slate-800 border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
                >
                  Isi Jurnal Harian
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('izin')}
                  className="min-h-[44px] px-3 py-2 text-xs font-semibold text-slate-800 border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
                >
                  Ajukan Izin / Sakit
                </button>
              </div>
            </aside>
          </div>

          {/* 4-column KPI Strip (Clickable Shortcuts) */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <button
              type="button"
              onClick={() => setActiveTab('absensi')}
              className="text-left bg-white border border-slate-200 hover:border-slate-300 rounded-xl p-4 transition-colors cursor-pointer"
            >
              <span className="text-xs text-slate-600 block">Persentase Kehadiran</span>
              <span className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1 block">
                {summary.attendancePercentage}%
              </span>
              <span className="text-xs text-slate-500 mt-1 block">
                {summary.hadir} hadir · {summary.terlambat} terlambat
              </span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('jurnal')}
              className="text-left bg-white border border-slate-200 hover:border-slate-300 rounded-xl p-4 transition-colors cursor-pointer"
            >
              <span className="text-xs text-slate-600 block">Jurnal Terkirim</span>
              <span className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1 block">
                {studentJournals.filter((j) => j.status !== 'Draft').length}/{studentJournals.length}
              </span>
              <span className="text-xs text-slate-500 mt-1 block">
                Dokumentasi 5 harian
              </span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('perkembangan')}
              className="text-left bg-white border border-slate-200 hover:border-slate-300 rounded-xl p-4 transition-colors cursor-pointer"
            >
              <span className="text-xs text-slate-600 block">Rata-rata Nilai</span>
              <span className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1 block">
                {competencyAvg.overall > 0 ? `${competencyAvg.overall}/5` : '—'}
              </span>
              <span className="text-xs text-slate-500 mt-1 block">
                Dari {competencyAvg.count} penilaian mentor
              </span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('history')}
              className="text-left bg-white border border-slate-200 hover:border-slate-300 rounded-xl p-4 transition-colors cursor-pointer"
            >
              <span className="text-xs text-slate-600 block">History Praktik</span>
              <span className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1 block">
                {new Set(db.placements.filter((p) => p.studentId === student.id).map((p) => p.locationId)).size}
              </span>
              <span className="text-xs text-slate-500 mt-1 block">
                {openWarningsCount > 0 ? `${openWarningsCount} catatan aktif` : 'Lihat perjalanan PKL'}
              </span>
            </button>
          </div>

          {/* Ringkasan Pengingat (terpisah dari area absen) */}
          {(!cvCompleteness.complete || studentNotifItems.length > 0 || openWarningsCount > 0) && (
            <section className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1 min-w-0 text-xs text-slate-700">
                <div className="font-semibold text-slate-900">
                  Ringkasan Pengingat &amp; Kelengkapan
                </div>
                <p>
                  {!cvCompleteness.complete
                    ? `Identitas & CV ${cvCompleteness.percentage}% lengkap (${cvCompleteness.missingFields.length} kolom wajib perlu diisi untuk membuka Jurnal & CV).`
                    : 'Identitas & CV sudah lengkap.'}
                  {studentNotifItems.length > 0
                    ? ` · ${studentNotifItems.length} notifikasi tersedia di Pusat Notifikasi.`
                    : ''}
                  {openWarningsCount > 0
                    ? ` · ${openWarningsCount} warning memerlukan tanggapan.`
                    : ''}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {!cvCompleteness.complete && (
                  <button
                    type="button"
                    onClick={() => setActiveTab('cv')}
                    className="px-3.5 py-2 text-xs font-semibold text-white bg-[#112238] hover:bg-[#1B3352] rounded-lg min-h-[40px] whitespace-nowrap cursor-pointer"
                  >
                    Lengkapi Profil &amp; CV
                  </button>
                )}
                {studentNotifItems.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setNotifModalOpen(true)}
                    className="px-3.5 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg min-h-[40px] whitespace-nowrap cursor-pointer"
                  >
                    Lihat Notifikasi ({studentNotifItems.length})
                  </button>
                )}
              </div>
            </section>
          )}

          <LocationSlideshow
            variant="dashboard"
            locations={showcaseLocations}
            onInspectDetail={(id) => setDetailLocationId(id)}
          />
        </div>
      )}

      {/* 2. ABSENSI & KOREKSI */}
      {activeTab === 'absensi' && (
        <div className="space-y-6">
          <div className="print:hidden space-y-3">
            <div>
              <h1 className="text-xl font-bold text-slate-900">Riwayat Absensi &amp; Koreksi</h1>
              <p className="text-xs sm:text-sm text-slate-600 mt-1">
                Data asli tetap tersimpan dalam jejak audit. Pilih balon tampilan di bawah ini.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setAbsensiSubView('list')}
                className={`text-left flex items-start gap-3 p-3 rounded-2xl border min-h-[58px] transition-colors cursor-pointer ${
                  absensiSubView === 'list'
                    ? 'bg-[#FBF5E8] border-[#C99A3B] text-[#112238]'
                    : 'bg-white border-[#E7E0D3] hover:border-[#C99A3B]/60 text-slate-900'
                }`}
              >
                <span
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                    absensiSubView === 'list'
                      ? 'bg-[#112238] text-[#F5DC93]'
                      : 'bg-[#FAF8F4] border border-[#E7E0D3] text-[#112238]'
                  }`}
                >
                  <ClipboardCheck className="w-4 h-4" aria-hidden="true" />
                </span>
                <span className="min-w-0">
                  <span className="block text-xs font-bold text-[#112238]">Riwayat &amp; Koreksi</span>
                  <span className="block text-[11px] text-slate-600 mt-0.5 leading-snug">
                    Daftar absen harian &amp; tombol ajukan koreksi
                  </span>
                </span>
              </button>
              <button
                type="button"
                onClick={() => setAbsensiSubView('recap')}
                className={`text-left flex items-start gap-3 p-3 rounded-2xl border min-h-[58px] transition-colors cursor-pointer ${
                  absensiSubView === 'recap'
                    ? 'bg-[#FBF5E8] border-[#C99A3B] text-[#112238]'
                    : 'bg-white border-[#E7E0D3] hover:border-[#C99A3B]/60 text-slate-900'
                }`}
              >
                <span
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                    absensiSubView === 'recap'
                      ? 'bg-[#112238] text-[#F5DC93]'
                      : 'bg-[#FAF8F4] border border-[#E7E0D3] text-[#112238]'
                  }`}
                >
                  <Printer className="w-4 h-4" aria-hidden="true" />
                </span>
                <span className="min-w-0">
                  <span className="block text-xs font-bold text-[#112238]">Rekap &amp; Cetak Absen</span>
                  <span className="block text-[11px] text-slate-600 mt-0.5 leading-snug">
                    Ringkasan kehadiran siap unduh atau dicetak
                  </span>
                </span>
              </button>
            </div>
          </div>

          {absensiSubView === 'recap' ? (
            <AttendanceRecapPanel
              attendanceRecords={studentAttendance}
              students={[student]}
              teachers={db.teachers.filter(
                (t) =>
                  t.id === student.teacherId ||
                  db.placements.some((p) => p.studentId === student.id && p.teacherId === t.id)
              )}
              practiceAdmins={db.practiceAdmins.filter((a) =>
                db.placements.some(
                  (p) =>
                    p.studentId === student.id &&
                    (p.practiceAdminId === a.id || p.locationId === a.locationId)
                )
              )}
              locations={db.practiceLocations.filter((l) =>
                db.placements.some((p) => p.studentId === student.id && p.locationId === l.id) ||
                studentAttendance.some((r) => r.locationId === l.id)
              )}
              placements={db.placements.filter((p) => p.studentId === student.id)}
              activityLogs={db.activityLogs}
              today={today}
              title={`Rekapitulasi Absensi — ${student.name}`}
              onFeedback={setFeedback}
            />
          ) : (
          <>
          {(() => {
            const q = attTableQuery.trim().toLowerCase();
            const toggleAttSort = (key: string) =>
              setAttTableSort((prev) =>
                prev.key === key
                  ? { key, dir: prev.dir === 'asc' ? 'desc' : 'asc' }
                  : { key, dir: 'asc' }
              );
            const rows = studentAttendance
              .filter((att) => {
                if (!q) return true;
                const eff = getEffectiveAttendanceStatus(att, today);
                const valObj = db.attendanceValidations.find((v) => v.attendanceId === att.id);
                return [
                  att.date,
                  att.shiftName,
                  att.taskRole,
                  att.externalTaskDetail,
                  att.checkInTime,
                  att.checkOutTime,
                  eff,
                  att.validationStatus,
                  valObj?.teacherVerdict,
                ]
                  .filter(Boolean)
                  .join(' ')
                  .toLowerCase()
                  .includes(q);
              })
              .sort((a, b) => {
                const getVal = (att: typeof a) => {
                  switch (attTableSort.key) {
                    case 'shift':
                      return att.shiftName;
                    case 'role':
                      return att.taskRole;
                    case 'checkIn':
                      return att.checkInTime ?? '';
                    case 'checkOut':
                      return att.checkOutTime ?? '';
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
                    { key: 'shift', label: 'Shift' },
                    { key: 'role', label: 'Peran Tugas' },
                    { key: 'checkIn', label: 'Check-in' },
                    { key: 'checkOut', label: 'Check-out' },
                    { key: 'distance', label: 'Jarak GPS' },
                    { key: 'status', label: 'Status' },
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
                  totalCount={studentAttendance.length}
                  placeholder="Cari tanggal, shift, peran tugas, status..."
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
                          label="Shift"
                          sortKey="shift"
                          activeSortKey={attTableSort.key}
                          sortDir={attTableSort.dir}
                          onSort={toggleAttSort}
                          className="py-3 px-4"
                        />
                        <SortableTh
                          label="Peran Tugas & Jenis"
                          sortKey="role"
                          activeSortKey={attTableSort.key}
                          sortDir={attTableSort.dir}
                          onSort={toggleAttSort}
                          className="py-3 px-4"
                        />
                        <SortableTh
                          label="Check-in"
                          sortKey="checkIn"
                          activeSortKey={attTableSort.key}
                          sortDir={attTableSort.dir}
                          onSort={toggleAttSort}
                          className="py-3 px-4"
                        />
                        <SortableTh
                          label="Check-out"
                          sortKey="checkOut"
                          activeSortKey={attTableSort.key}
                          sortDir={attTableSort.dir}
                          onSort={toggleAttSort}
                          className="py-3 px-4"
                        />
                        <SortableTh
                          label="Jarak GPS"
                          sortKey="distance"
                          activeSortKey={attTableSort.key}
                          sortDir={attTableSort.dir}
                          onSort={toggleAttSort}
                          className="py-3 px-4"
                        />
                        <SortableTh
                          label="Status Datang / Pulang"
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
                        <th className="py-3 px-4 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {rows.length === 0 ? (
                        <tr>
                          <td colSpan={10} className="py-6 px-4 text-center text-xs text-slate-500">
                            Tidak ada riwayat absensi yang sesuai pencarian.
                          </td>
                        </tr>
                      ) : (
                        rows.map((att, idx) => {
                          const outStatus = deriveCheckOutStatusForRecord(att);
                          const effectiveStatus = getEffectiveAttendanceStatus(att, today);
                          const autoAlpaNoOut =
                            effectiveStatus === 'Alpa' && Boolean(att.checkInTime) && !att.checkOutTime;
                          const valObj = db.attendanceValidations.find(
                            (v) => v.attendanceId === att.id
                          );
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
                              <td className="py-3 px-4 text-slate-700 whitespace-nowrap">
                                {att.shiftName}
                              </td>
                              <td className="py-3 px-4 text-xs text-slate-700">
                                <span className="font-semibold text-slate-900 block">{att.taskRole}</span>
                                {att.externalTaskDetail && (
                                  <span className="text-[11px] text-indigo-700 block mt-0.5">
                                    Tugas Luar: {att.externalTaskDetail}
                                  </span>
                                )}
                                <AttendanceSelfieProofBadge
                                  photoProofUrl={att.photoProofUrl}
                                  photoProofName={att.photoProofName}
                                  distanceMeters={att.attendanceType === 'tugas_luar' ? att.distanceMeters : null}
                                  studentName={student?.name}
                                  date={att.date}
                                />
                              </td>
                              <td className="py-3 px-4 font-mono tabular-nums text-slate-900">
                                {att.checkInTime ?? '—'}
                              </td>
                              <td className="py-3 px-4 font-mono tabular-nums text-slate-900">
                                {att.checkOutTime ?? (
                                  <span className="text-amber-700 font-sans text-xs font-medium">
                                    Belum check-out
                                  </span>
                                )}
                              </td>
                              <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-600">
                                {att.distanceMeters !== null ? `${att.distanceMeters} m` : '—'}
                              </td>
                              <td className="py-3 px-4">
                                <div className="flex flex-wrap items-center gap-1">
                                  <StatusLabel value={effectiveStatus} />
                                  {outStatus && outStatus !== 'Tugas Luar' && effectiveStatus !== 'Alpa' && (
                                    <StatusLabel value={outStatus} />
                                  )}
                                </div>
                                {autoAlpaNoOut && (
                                  <span className="block text-[11px] text-red-700 mt-0.5">
                                    Tidak absen pulang hingga akhir hari
                                  </span>
                                )}
                              </td>
                              <td className="py-3 px-4">
                                <div className="space-y-1">
                                  <StatusLabel value={att.validationStatus} />
                                  <AttendanceEditBadge logs={editLogs} compact />
                                  {valObj?.teacherVerdict ? (
                                    <span className="block text-[11px] text-blue-800 font-medium">
                                      Guru: {valObj.teacherVerdict}
                                      {valObj.teacherNotes ? ` (${valObj.teacherNotes})` : ''}
                                    </span>
                                  ) : valObj ? (
                                    <span className="block text-[11px] text-slate-500">
                                      Menunggu validasi guru
                                    </span>
                                  ) : null}
                                </div>
                              </td>
                              <td className="py-3 px-4 text-right whitespace-nowrap">
                                <button
                                  type="button"
                                  onClick={() => openCorrectionModal(att)}
                                  className="px-3 py-1.5 text-xs font-semibold text-amber-800 border border-amber-300 bg-amber-50 hover:bg-amber-100 rounded-lg transition-colors"
                                >
                                  Ajukan Koreksi
                                </button>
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

          {/* Correction Requests List */}
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <h2 className="text-base font-semibold text-slate-900 mb-3">
              Riwayat Permintaan Koreksi
            </h2>
            {db.attendanceCorrections.filter((c) => c.studentId === student.id).length === 0 ? (
              <p className="text-sm text-slate-600">Belum ada permintaan koreksi absensi.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {db.attendanceCorrections
                  .filter((c) => c.studentId === student.id)
                  .map((c) => (
                    <div key={c.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <div className="text-sm font-semibold text-slate-900">
                          {c.issueType} · Record {c.attendanceId}
                        </div>
                        <div className="text-xs text-slate-600 mt-0.5">
                          Usulan: In {c.proposedChange.checkInTime ?? '-'} / Out{' '}
                          {c.proposedChange.checkOutTime ?? '-'} ({c.proposedChange.attendanceStatus}) ·{' '}
                          Alasan: {c.reason}
                        </div>
                        {c.reviewNote && (
                          <div className="text-xs text-slate-700 mt-1">
                            Catatan pemeriksa: {c.reviewNote}
                          </div>
                        )}
                      </div>
                      <StatusLabel value={c.status} />
                    </div>
                  ))}
              </div>
            )}
          </div>
          </>
          )}
        </div>
      )}

      {/* 3. JURNAL HARIAN */}
      {activeTab === 'jurnal' && !cvCompleteness.complete && (
        <div className="space-y-5">
          <div>
            <h1 className="text-xl font-bold text-slate-900">Jurnal Harian &amp; Rekap Praktik</h1>
            <p className="text-xs text-slate-600 mt-0.5">
              Akses lihat jurnal, rekap, dan pengisian jurnal terkunci sementara hingga identitas &amp; foto profil lengkap.
            </p>
          </div>
          <div className="rounded-2xl bg-[#FCF7F6] border border-[#E3C9C5] border-l-4 border-l-[#9B3E44] p-6 sm:p-8 space-y-5">
            <div className="flex items-start gap-3">
              <div className="w-11 h-11 rounded-xl bg-[#7A2F35] text-white flex items-center justify-center shrink-0">
                <Lock className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="space-y-1">
                <h2 className="text-lg font-bold text-[#5B272E]">
                  Akses Lihat Jurnal Diblokir Sementara
                </h2>
                <p className="text-xs text-[#6B3B40] max-w-2xl">
                  Sesuai ketentuan SimaPraktik HITS, Anda wajib mengunggah{' '}
                  <strong>Foto Profil Formal</strong> serta melengkapi seluruh data identitas wajib
                  sebelum dapat melihat, mengisi, atau mencetak Jurnal dan CV.
                </p>
              </div>
            </div>

            <div className="max-w-md space-y-1.5">
              <div className="flex items-center justify-between text-xs font-semibold text-[#5B272E]">
                <span>Kelengkapan Identitas &amp; Foto Profil</span>
                <span className="font-mono tabular-nums">
                  {cvCompleteness.filledCount}/{cvCompleteness.totalRequired} ({cvCompleteness.percentage}%)
                </span>
              </div>
              <div className="h-2.5 bg-white rounded-full overflow-hidden border border-[#E3C9C5]">
                <div
                  className="h-full rounded-full bg-[#9B3E44] transition-all"
                  style={{ width: `${cvCompleteness.percentage}%` }}
                />
              </div>
            </div>

            <div className="bg-white/90 border border-[#E3C9C5] rounded-xl p-4 space-y-2 text-xs">
              <div className="font-bold text-[#5B272E]">
                Data wajib yang masih harus dilengkapi ({cvCompleteness.missingFields.length} item):
              </div>
              <ul className="list-disc pl-5 text-[#6B3B40] grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1">
                {cvCompleteness.missingFields.map((f) => (
                  <li key={f.key}>{f.label}</li>
                ))}
              </ul>
            </div>

            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => setActiveTab('cv')}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#112238] hover:bg-[#1B3352] rounded-lg cursor-pointer"
              >
                <IdCard className="w-4 h-4 text-[#F2D58B]" aria-hidden="true" />
                Lengkapi Identitas &amp; CV Sekarang
              </button>
              {!currentUser?.avatarUrl?.trim() && (
                <button
                  type="button"
                  onClick={() => setProfilePhotoModalOpen(true)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#7A2F35] hover:bg-[#622429] rounded-lg cursor-pointer"
                >
                  <Camera className="w-4 h-4" aria-hidden="true" />
                  Unggah Foto Profil
                </button>
              )}
            </div>
          </div>
          <ProfilePhotoModal
            open={profilePhotoModalOpen}
            initialTab="avatar"
            onClose={() => setProfilePhotoModalOpen(false)}
          />
        </div>
      )}

      {activeTab === 'jurnal' && cvCompleteness.complete && (
        <div className="space-y-5">
          <SubMenuBalloonHeader
            groupLabel="03. Jurnal Praktik"
            items={journalSubItems}
            activeItemId={journalSubView}
            onSelect={(subId) => setJournalSubView(subId as 'form' | 'recap' | 'portfolio')}
          />

          {journalSubView === 'recap' ? (
            <JournalRecapPanel
              journals={studentJournals}
              reviews={db.journalReviews}
              students={[student]}
              teachers={db.teachers.filter(
                (t) =>
                  t.id === student.teacherId ||
                  db.placements.some((p) => p.studentId === student.id && p.teacherId === t.id)
              )}
              practiceAdmins={db.practiceAdmins.filter((a) =>
                db.placements.some(
                  (p) =>
                    p.studentId === student.id &&
                    (p.practiceAdminId === a.id || p.locationId === a.locationId)
                )
              )}
              locations={db.practiceLocations.filter(
                (l) =>
                  db.placements.some((p) => p.studentId === student.id && p.locationId === l.id) ||
                  studentJournals.some((j) => j.locationId === l.id)
              )}
              placements={db.placements.filter((p) => p.studentId === student.id)}
              activityLogs={db.activityLogs}
              today={today}
              title={`Rekapitulasi Jurnal — ${student.name}`}
              defaultStudentId={student.id}
              onFeedback={setFeedback}
            />
          ) : journalSubView === 'portfolio' ? (
            <StudentPortfolioRecapPanel
              students={[student]}
              users={db.users}
              teachers={db.teachers}
              locations={db.practiceLocations}
              practiceAdmins={db.practiceAdmins}
              placements={db.placements.filter((p) => p.studentId === student.id)}
              attendanceRecords={studentAttendance}
              attendanceValidations={db.attendanceValidations}
              dailyJournals={studentJournals}
              journalReviews={db.journalReviews}
              settings={db.settings}
              today={today}
              defaultStudentId={student.id}
              hideStudentSelector
              onFeedback={setFeedback}
            />
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <section className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
                {journalLockState && (
                  <div
                    className={`mb-4 rounded-xl border p-3.5 text-xs space-y-2 ${
                      journalLockState.attendanceLocked
                        ? 'bg-red-50 border-red-300 text-red-950'
                        : journalLockState.canCreateNewJournal
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                        : 'bg-blue-50 border-blue-200 text-blue-950'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold">
                        Siklus Jurnal Per 5 Hari Praktik &amp; Validasi Maks. 3 Hari
                      </span>
                      <span className="font-mono font-bold">
                        {journalLockState.practiceDaysCount}/{journalLockState.nextCycleTargetDays} hari
                      </span>
                    </div>
                    <div className="h-2 bg-white/80 rounded-full overflow-hidden border border-black/10">
                      <div
                        className={`h-full rounded-full ${
                          journalLockState.canCreateNewJournal
                            ? 'bg-emerald-600'
                            : 'bg-blue-600'
                        }`}
                        style={{
                          width: `${Math.min(
                            100,
                            journalLockState.canCreateNewJournal
                              ? 100
                              : ((journalLockState.practiceDaysCount % 5) / 5) * 100
                          )}%`,
                        }}
                      />
                    </div>
                    {journalLockState.attendanceLocked ? (
                      <p className="font-semibold">
                        {journalLockState.lockReasons.join(' ')}{' '}
                        {journalLockState.previousLocationJournalPending
                          ? `Formulir di bawah otomatis diarahkan ke ${journalLockState.previousLocationName ?? 'tempat praktik sebelumnya'}.`
                          : journalLockState.remainingUnlockChances > 0
                          ? `Admin Tempat Praktik (${mentor?.name ?? 'Admin'}) atau Guru Pembimbing (${teacher?.name ?? 'Guru'}) dapat membuka kunci absensi sementara (sisa kuota: ${journalLockState.remainingUnlockChances}/3).`
                          : 'Kuota buka kunci absensi sementara (3/3) sudah habis. Wajib selesaikan & validasikan jurnal.'}
                      </p>
                    ) : journalLockState.canCreateNewJournal ? (
                      <p>
                        {journalLockState.previousLocationJournalPending ? (
                          <>
                            <strong>Wajib jurnal penutup pindah lokasi:</strong> formulir jurnal diarahkan ke <strong>{journalLockState.previousLocationName ?? 'lokasi sebelumnya'}</strong> ({journalLockState.previousLocationUnloggedDays} hari praktik belum dilaporkan).
                          </>
                        ) : (
                          <>
                            Siklus jurnal ke-{journalLockState.submittedJournalCount + 1} sudah terbuka (5 hari setelah absensi pertama, jadwal libur tidak dihitung). Segera kirim jurnal dan konfirmasi ke <strong>{mentor?.name ?? 'Admin Tempat Praktik'}</strong> &amp; <strong>{teacher?.name ?? 'Guru Pembimbing'}</strong> agar divalidasi maks. 3 hari (sekalian memvalidasi absen 5 hari terakhir). Setelah dikirim, siklus otomatis berlanjut.
                          </>
                        )}
                      </p>
                    ) : (
                      <p>
                        Jurnal dibuka <strong>5 hari setelah absensi pertama kali</strong> di tempat praktik aktif (hadir, terlambat, tugas luar, izin, sakit, maupun alpa tetap dihitung; <strong>jadwal libur tidak dihitung</strong>). Setelah dikirim, otomatis lanjut ke siklus berikutnya. Tersisa{' '}
                        <strong>{journalLockState.daysUntilNextCycle} hari</strong> lagi untuk membuka siklus jurnal ke-{journalLockState.submittedJournalCount + 1}.
                        {journalLockState.pendingTeacherJournalCount > 0 && (
                          <span>
                            {' '}
                            (Antrean validasi guru: {journalLockState.pendingTeacherJournalCount}/3)
                          </span>
                        )}
                      </p>
                    )}
                  </div>
                )}

                <div className="flex items-center justify-between gap-2 mb-4">
                  <div>
                    <h2 className="text-lg font-bold text-slate-900">
                      {editingJournal ? 'Revisi Jurnal Periode 5 Hari' : 'Tulis Jurnal Periode 5 Hari Praktik'}
                    </h2>
                    <p className="text-xs text-slate-600">
                      Tanpa jam mulai/selesai — cukup pilih tanggal mulai dan jurnal otomatis merekam proses pembelajaran selama 5 hari (jadwal libur tidak dihitung).
                    </p>
                  </div>
                  {editingJournal && (
                    <button
                      type="button"
                      onClick={() => setEditingJournal(null)}
                      className="text-xs font-semibold text-slate-600 hover:text-slate-900"
                    >
                      Batal Edit
                    </button>
                  )}
                </div>

                {!editingJournal && savedLocalDraft && (
                  <div className="mb-4 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <p className="font-bold">Ditemukan draft jurnal tersimpan di perangkat ini</p>
                      <p className="text-amber-900 mt-0.5">
                        {savedLocalDraft.competency ? `“${savedLocalDraft.competency}” · ` : ''}
                        Disimpan pukul {formatDraftSavedTime(savedLocalDraft.savedAt) || '-'} agar tulisan Anda tidak hilang.
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={restoreLocalDraft}
                        className="px-3 py-1.5 text-xs font-semibold text-white bg-amber-700 hover:bg-amber-800 rounded-lg cursor-pointer"
                      >
                        Pulihkan Draft
                      </button>
                      <button
                        type="button"
                        onClick={discardLocalDraft}
                        className="px-2.5 py-1.5 text-xs font-semibold text-amber-900 border border-amber-300 hover:bg-amber-100 rounded-lg cursor-pointer"
                      >
                        Buang
                      </button>
                    </div>
                  </div>
                )}

                {!editingJournal && !savedLocalDraft && draftSavedAt && (
                  <p className="mb-3 text-[11px] font-medium text-emerald-700">
                    Draft otomatis tersimpan di perangkat ini (pukul {formatDraftSavedTime(draftSavedAt)}).
                  </p>
                )}

                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="j-date" className="block text-xs font-semibold text-slate-700 mb-1">
                        Tanggal Mulai Periode (5 Hari)
                      </label>
                      <input
                        id="j-date"
                        type="date"
                        value={jDate}
                        onChange={(e) => setJDate(e.target.value)}
                        className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 flex flex-col justify-center">
                      <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">
                        Periode Tercatat (5 Hari Praktik)
                      </span>
                      <span
                        data-testid="journal-period-span"
                        className="text-xs font-mono font-bold text-slate-900 mt-0.5 tabular-nums"
                      >
                        {jDate} s.d. {addDaysIso(jDate, 4)}
                      </span>
                    </div>
                  </div>

                  <div>
                    <label htmlFor="j-comp" className="block text-xs font-semibold text-slate-700 mb-1">
                      Kompetensi / Target yang Dikerjakan
                    </label>
                    <input
                      id="j-comp"
                      type="text"
                      value={jComp}
                      onChange={(e) => setJComp(e.target.value)}
                      placeholder="Contoh: Prosedur Check-in Tamu VIP & Pengoperasian PMS"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>

                  <div>
                    <label htmlFor="j-act" className="block text-xs font-semibold text-slate-700 mb-1">
                      Deskripsi Pekerjaan / Kegiatan
                    </label>
                    <textarea
                      id="j-act"
                      rows={3}
                      value={jAct}
                      onChange={(e) => setJAct(e.target.value)}
                      placeholder="Jelaskan langkah kerja yang dilakukan selama shift..."
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>

                  <div>
                    <label htmlFor="j-out" className="block text-xs font-semibold text-slate-700 mb-1">
                      Hasil Pekerjaan / Pembelajaran
                    </label>
                    <textarea
                      id="j-out"
                      rows={2}
                      value={jOut}
                      onChange={(e) => setJOut(e.target.value)}
                      placeholder="Output terukur yang berhasil dicapai..."
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="j-obs" className="block text-xs font-semibold text-slate-700 mb-1">
                        Kendala
                      </label>
                      <textarea
                        id="j-obs"
                        rows={2}
                        value={jObs}
                        onChange={(e) => setJObs(e.target.value)}
                        placeholder="Hambatan yang ditemui..."
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label htmlFor="j-sol" className="block text-xs font-semibold text-slate-700 mb-1">
                        Solusi
                      </label>
                      <textarea
                        id="j-sol"
                        rows={2}
                        value={jSol}
                        onChange={(e) => setJSol(e.target.value)}
                        placeholder="Langkah penyelesaian..."
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="j-ref" className="block text-xs font-semibold text-slate-700 mb-1">
                      Refleksi Pembelajaran
                    </label>
                    <textarea
                      id="j-ref"
                      rows={2}
                      value={jRef}
                      onChange={(e) => setJRef(e.target.value)}
                      placeholder="Apa pelajaran utama hari ini?"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="j-url" className="block text-xs font-semibold text-slate-700 mb-1">
                        Link Foto Bukti Google Drive / Sosmed (https://)
                      </label>
                      <input
                        id="j-url"
                        type="url"
                        value={jUrl}
                        onChange={(e) => setJUrl(e.target.value)}
                        placeholder="https://drive.google.com/file/d/..."
                        className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
                      />
                      <ExternalLinkGuide url={jUrl} />
                    </div>
                    <div>
                      <label htmlFor="j-doc" className="block text-xs font-semibold text-slate-700 mb-1">
                        Nama File / Catatan Lampiran (Opsional)
                      </label>
                      <input
                        id="j-doc"
                        type="text"
                        value={jDoc}
                        onChange={(e) => setJDoc(e.target.value)}
                        placeholder="foto_kegiatan_shift.jpg"
                        className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-3 pt-2">
                    <button
                      type="button"
                      disabled={
                        isReadOnlyArchive ||
                        (!editingJournal && Boolean(journalLockState && !journalLockState.canCreateNewJournal))
                      }
                      onClick={() => handleSaveJournal(false)}
                      className="min-h-[44px] px-4 py-2 text-xs font-semibold text-slate-800 border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-50"
                    >
                      Simpan Draft
                    </button>
                    <button
                      type="button"
                      disabled={
                        isReadOnlyArchive ||
                        (!editingJournal && Boolean(journalLockState && !journalLockState.canCreateNewJournal))
                      }
                      onClick={() => handleSaveJournal(true)}
                      className="flex-1 min-h-[44px] px-4 py-2 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg disabled:opacity-50"
                    >
                      {editingJournal ? 'Simpan Perbaikan Jurnal' : 'Kirim Jurnal'}
                    </button>
                  </div>
                </div>
              </section>

              <section className="lg:col-span-6 space-y-4">
                <h2 className="text-base font-semibold text-slate-900">
                  Daftar Jurnal &amp; Monitoring Bintang Pembimbing
                </h2>
                {studentJournals.length === 0 ? (
                  <EmptyState
                    title="Belum Ada Jurnal"
                    description="Mulai dokumentasikan kegiatan harian Anda menggunakan formulir di samping."
                  />
                ) : (
                  studentJournals.map((j) => {
                    const reviews = db.journalReviews.filter((r) => r.journalId === j.id);
                    const urlCheck = sanitizeExternalHttpUrl(j.evidenceUrl);
                    return (
                      <article
                        key={j.id}
                        className="bg-white border border-slate-200 rounded-xl p-5 space-y-3"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <h3 className="text-sm font-semibold text-slate-900">
                              {j.competency}
                            </h3>
                            <p className="text-xs text-slate-600 mt-0.5 tabular-nums">
                              Periode 5 Hari: {j.periodStartDate || j.date} s.d. {j.periodEndDate || addDaysIso(j.periodStartDate || j.date, 4)} · {j.shiftName}
                            </p>
                          </div>
                          <StatusLabel value={j.status} />
                        </div>

                        {j.attendanceMismatch && (
                          <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                            Catatan sistem: absensi pada tanggal {j.date} belum divalidasi atau belum lengkap.
                          </p>
                        )}

                        <p className="text-sm text-slate-700 leading-relaxed">{j.activities}</p>
                        <div className="text-xs text-slate-600 space-y-1">
                          <p>
                            <span className="font-semibold text-slate-800">Hasil:</span> {j.outcomes}
                          </p>
                          <p>
                            <span className="font-semibold text-slate-800">Kendala &amp; Solusi:</span>{' '}
                            {j.obstacles} → {j.solutions}
                          </p>
                          <p>
                            <span className="font-semibold text-slate-800">Refleksi:</span> {j.reflection}
                          </p>
                          {urlCheck.valid && urlCheck.normalized && (
                            <p className="pt-1">
                              <a
                                href={urlCheck.normalized}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 font-semibold text-blue-700 hover:underline"
                              >
                                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                                Buka Bukti Foto (Drive/Sosmed)
                              </a>
                            </p>
                          )}
                        </div>

                        <JournalStarSummaryStrip reviews={reviews} />

                        {reviews.length > 0 && (
                          <div className="pt-3 border-t border-slate-100 space-y-2">
                            {reviews.map((rev) => {
                              const info = parseJournalValidatorInfo(rev);
                              return (
                                <div key={rev.id} className="text-xs text-slate-700 space-y-0.5">
                                  <div>
                                    <span className="font-semibold text-slate-900">
                                      {info.displayLabel}:
                                    </span>{' '}
                                    {info.cleanComment || '-'}
                                  </div>
                                  {info.interestNote && (
                                    <div className="text-[11px] font-medium text-indigo-800 bg-indigo-50 border border-indigo-200 rounded px-2 py-0.5 inline-block">
                                      Kepentingan Super Admin: {info.interestNote}
                                    </div>
                                  )}
                                  {rev.followUpInstruction && (
                                    <span className="block text-blue-800 mt-0.5">
                                      Tindak lanjut: {rev.followUpInstruction}
                                    </span>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}

                        <div className="pt-2">
                          {canStudentEditJournal(j.status) ? (
                            <button
                              type="button"
                              disabled={isReadOnlyArchive}
                              onClick={() => startEditJournal(j)}
                              className="text-xs font-semibold text-amber-700 hover:underline disabled:opacity-50"
                            >
                              Perbaiki / Edit Jurnal (Belum Divalidasi)
                            </button>
                          ) : (
                            <span className="text-[11px] font-medium text-slate-500">
                              Terkunci — Jurnal sudah divalidasi pembimbing
                            </span>
                          )}
                        </div>
                      </article>
                    );
                  })
                )}
              </section>
            </div>
          )}
        </div>
      )}

      {/* 4. IZIN & SAKIT */}
      {activeTab === 'izin' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
            <h1 className="text-lg font-bold text-slate-900">Pengajuan Izin &amp; Sakit</h1>
            <p className="text-xs text-slate-600 mt-1">
              Izin terencana wajib diajukan minimal H-1 beserta surat keterangan. Sakit dapat
              diajukan pada hari yang sama.
            </p>

            <form onSubmit={handleLeaveSubmit} className="mt-4 space-y-4">
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                <button
                  type="button"
                  onClick={() => setReqKind('izin')}
                  className={`flex-1 py-2 text-xs font-semibold rounded-md ${
                    reqKind === 'izin' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  Izin Terencana (H-1)
                </button>
                <button
                  type="button"
                  onClick={() => setReqKind('sakit')}
                  className={`flex-1 py-2 text-xs font-semibold rounded-md ${
                    reqKind === 'sakit' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  Sakit
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="req-date" className="block text-xs font-semibold text-slate-700 mb-1">
                    Tanggal Praktik
                  </label>
                  <input
                    id="req-date"
                    type="date"
                    required
                    value={reqDate}
                    onChange={(e) => setReqDate(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label htmlFor="req-days" className="block text-xs font-semibold text-slate-700 mb-1">
                    Durasi (Hari)
                  </label>
                  <input
                    id="req-days"
                    type="number"
                    min={1}
                    max={14}
                    value={reqDays}
                    onChange={(e) => setReqDays(Number(e.target.value))}
                    className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="req-letter" className="block text-xs font-semibold text-slate-700 mb-1">
                  Jenis Surat Keterangan
                </label>
                <select
                  id="req-letter"
                  value={reqLetterType}
                  onChange={(e) =>
                    setReqLetterType(e.target.value as LeaveOrSickRequest['letterType'])
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  <option value="Surat Dokter">Surat Dokter / Fasilitas Kesehatan</option>
                  <option value="Surat Keterangan Resmi">Surat Keterangan Sekolah / Resmi</option>
                  {db.settings.allowParentSickNote && (
                    <option value="Surat Orang Tua">Surat Keterangan Orang Tua</option>
                  )}
                </select>
              </div>

              <div className="space-y-2">
                <div>
                  <label htmlFor="req-file-url" className="block text-xs font-semibold text-slate-700 mb-1">
                    Link Google Drive (Akses Publik) / Link Sosmed Surat — Wajib
                  </label>
                  <input
                    id="req-file-url"
                    type="url"
                    required
                    value={reqAttachmentUrl}
                    onChange={(e) => setReqAttachmentUrl(e.target.value)}
                    placeholder="https://drive.google.com/file/d/.../view?usp=sharing"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                  <ExternalLinkGuide
                    url={reqAttachmentUrl}
                    helperText='Pastikan izin berbagi Google Drive diatur ke "Siapa saja yang memiliki tautan" (Pelihat) agar Admin & Guru dapat memverifikasi surat.'
                  />
                </div>
                <div>
                  <label htmlFor="req-file" className="block text-xs font-semibold text-slate-700 mb-1">
                    Keterangan / Nama Dokumen Lampiran (Opsional)
                  </label>
                  <input
                    id="req-file"
                    type="text"
                    value={reqAttachment}
                    onChange={(e) => setReqAttachment(e.target.value)}
                    placeholder="Contoh: Surat Dokter Puskesmas / Surat Orang Tua"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="req-reason" className="block text-xs font-semibold text-slate-700 mb-1">
                  Alasan &amp; Keterangan
                </label>
                <textarea
                  id="req-reason"
                  rows={3}
                  value={reqReason}
                  onChange={(e) => setReqReason(e.target.value)}
                  placeholder="Jelaskan alasan pengajuan izin atau sakit..."
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <button
                type="submit"
                disabled={isReadOnlyArchive}
                className="w-full min-h-[44px] px-4 py-2.5 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg disabled:opacity-50"
              >
                Kirim Pengajuan {reqKind === 'izin' ? 'Izin' : 'Sakit'}
              </button>
            </form>
          </section>

          <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5">
            <h2 className="text-base font-semibold text-slate-900 mb-4">
              Riwayat Pengajuan Saya
            </h2>
            {studentRequests.length === 0 ? (
              <EmptyState
                title="Belum Ada Pengajuan"
                description="Semua pengajuan izin dan sakit Anda akan tercatat di sini beserta status verifikasinya."
              />
            ) : (
              <div className="divide-y divide-slate-100">
                {studentRequests.map((req) => (
                  <div key={req.id} className="py-3.5 space-y-1.5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="text-sm font-semibold text-slate-900">
                          {req.kind === 'izin' ? 'Izin' : 'Sakit'} ·{' '}
                          <span className="font-mono tabular-nums">{req.targetDate}</span> ({req.durationDays} hari)
                        </div>
                        <div className="text-xs text-slate-600 mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1">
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
                    {req.reviewNote && (
                      <p className="text-xs text-slate-600">
                        Catatan validator: {req.reviewNote}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* 5. PERKEMBANGAN & WARNING */}
      {activeTab === 'perkembangan' && (
        <div className="space-y-6">
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              Perkembangan Kompetensi &amp; Warning
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Ringkasan capaian kompetensi dari penilaian mentor industri serta tindak lanjut masalah.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <section className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
              <h2 className="text-base font-semibold text-slate-900">
                Profil Skor Kompetensi (Skala 1–5)
              </h2>
              {[
                { label: 'Sikap & Etika Kerja', val: competencyAvg.sikap },
                { label: 'Disiplin & Ketepatan Waktu', val: competencyAvg.disiplin },
                { label: 'Keterampilan Teknis', val: competencyAvg.keterampilan },
                { label: 'Inisiatif & Komunikasi', val: competencyAvg.inisiatif },
              ].map((dim) => (
                <div key={dim.label}>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="font-medium text-slate-700">{dim.label}</span>
                    <span className="font-mono tabular-nums font-semibold text-slate-900">
                      {dim.val} / 5.0
                    </span>
                  </div>
                  <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-blue-700 rounded-full"
                      style={{ width: `${Math.min(100, (dim.val / 5) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </section>

            <section className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
              <h2 className="text-base font-semibold text-slate-900">
                Peringatan &amp; Tindak Lanjut
              </h2>
              {studentWarnings.length === 0 ? (
                <EmptyState
                  title="Tidak Ada Peringatan"
                  description="Kehadiran dan dokumentasi jurnal Anda berjalan sesuai ketentuan."
                />
              ) : (
                <div className="space-y-4">
                  {studentWarnings.map((w) => (
                    <div key={w.id} className="border border-slate-200 rounded-lg p-4 space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <PriorityLabel priority={w.priority} />
                          <h3 className="text-sm font-semibold text-slate-900 mt-0.5">
                            {w.title}
                          </h3>
                        </div>
                        <StatusLabel value={w.status} />
                      </div>
                      <p className="text-xs text-slate-600">{w.description}</p>
                      {w.followUpNotes && (
                        <p className="text-xs text-slate-800 bg-slate-50 p-2.5 rounded">
                          Arahan pembimbing: {w.followUpNotes}
                        </p>
                      )}
                      {w.studentResponse && (
                        <p className="text-xs text-blue-800">
                          Respons Anda: {w.studentResponse}
                        </p>
                      )}
                      {w.status !== 'Resolved' && w.status !== 'Closed' && (
                        <div className="flex gap-2 pt-1">
                          <input
                            type="text"
                            aria-label={`Tanggapan untuk ${w.title}`}
                            value={warningReplyMap[w.id] ?? ''}
                            onChange={(e) =>
                              setWarningReplyMap((prev) => ({
                                ...prev,
                                [w.id]: e.target.value,
                              }))
                            }
                            placeholder="Tulis klarifikasi atau komitmen perbaikan..."
                            className="flex-1 px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                          />
                          <button
                            type="button"
                            disabled={isReadOnlyArchive}
                            onClick={async () => {
                              const res = await respondToWarning(
                                w.id,
                                warningReplyMap[w.id] ?? ''
                              );
                              setFeedback({ ok: res.ok, message: res.message });
                              if (res.ok) {
                                setWarningReplyMap((prev) => ({ ...prev, [w.id]: '' }));
                              }
                            }}
                            className="px-3 py-1.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg whitespace-nowrap disabled:opacity-50"
                          >
                            Kirim Respons
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      )}

      {/* 6. JADWAL & LOKASI */}
      {activeTab === 'jadwal' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <section className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h1 className="text-lg font-bold text-slate-900">
                  {location?.name ?? 'Belum Ada Lokasi'}
                </h1>
                <p className="text-xs text-slate-600 mt-0.5">
                  {location?.industrySector} · {location?.address}
                </p>
              </div>
              {placement && <StatusLabel value={placement.status} />}
            </div>

            {location && placement && (
              <>
                <div className="grid grid-cols-2 gap-3 text-xs border-y border-slate-100 py-3">
                  <div>
                    <span className="text-slate-500 block">Koordinat Titik Praktik</span>
                    <span className="font-mono tabular-nums font-semibold text-slate-900">
                      {location.latitude}, {location.longitude}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Radius Toleransi GPS (Admin)</span>
                    <span className="font-mono tabular-nums font-semibold text-slate-900">
                      {adminRadiusMeters} meter
                    </span>
                  </div>
                </div>

                <AttendanceRadiusMap
                  locationName={location.name}
                  locationLat={location.latitude}
                  locationLng={location.longitude}
                  radiusMeters={adminRadiusMeters}
                  studentLat={studentLat}
                  studentLng={studentLng}
                  distanceMeters={liveDistance}
                  withinRadius={withinAdminRadius}
                  gpsLocked={gpsLocked}
                  countdownSeconds={gpsCountdown}
                />

                <div className="pt-1 flex justify-end">
                  <button
                    type="button"
                    onClick={() => setDetailLocationId(location.id)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                    Lihat Detail Lengkap Tempat Praktik
                  </button>
                </div>
              </>
            )}
          </section>

          <section className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div className="flex items-center gap-2">
                <CalendarClock className="w-4 h-4 text-slate-700" aria-hidden="true" />
                <h2 className="text-base font-semibold text-slate-900">
                  Jadwal &amp; Shift Praktik Aktif
                </h2>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setActiveTab('kalender')}
                  className="px-2.5 py-1 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg cursor-pointer"
                >
                  Kalender Bulanan
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('absensi')}
                  className="px-2.5 py-1 text-xs font-semibold text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg cursor-pointer"
                >
                  Riwayat &amp; Rekap
                </button>
              </div>
            </div>
            <div className="divide-y divide-slate-100">
              {db.schedules
                .filter((s) => s.studentId === student.id)
                .sort((a, b) => a.date.localeCompare(b.date))
                .map((sch) => (
                  <div
                    key={sch.id}
                    className="py-2.5 flex items-center justify-between text-sm"
                  >
                    <div>
                      <span className="font-mono tabular-nums font-semibold text-slate-900">
                        {sch.date}
                      </span>
                      {sch.date === today && (
                        <span className="ml-2 text-xs font-semibold text-blue-700">
                          Hari Ini
                        </span>
                      )}
                      <span className="block text-xs text-slate-600">
                        {sch.isHoliday
                          ? 'Libur / Off Duty'
                          : `${sch.shiftName} · ${sch.taskRole ?? 'Front Office / Receptionist'}`}
                      </span>
                    </div>
                    <span className="font-mono tabular-nums text-xs font-medium text-slate-800">
                      {sch.isHoliday ? 'Libur' : `${sch.startTime} – ${sch.endTime}`}
                    </span>
                  </div>
                ))}
            </div>
          </section>
        </div>
      )}

      {/* KALENDER ABSEN BULANAN */}
      {activeTab === 'kalender' && (
        <div className="space-y-5">
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              Tampilan Absen Bulanan
            </h1>
            <p className="text-sm text-slate-600 mt-0.5">
              Pantau rekap status kehadiran setiap tanggal dalam sebulan: Hadir &amp; Pulang Tepat Waktu, Terlambat, Pulang Mendahului, Lembur, Izin, Sakit, Alpa, dan Tugas Luar.
            </p>
          </div>
          <MonthlyAttendanceCalendarPanel
            students={[student]}
            attendanceRecords={studentAttendance}
            schedules={db.schedules}
            leaveRequests={studentRequests}
            defaultMonth={today.slice(0, 7)}
            lockStudentId={student.id}
            title={`Kalender Kehadiran — ${student.name}`}
          />
        </div>
      )}

      {activeTab === 'cv' && currentUser && (
        <StudentCvProfilePanel
          student={student}
          user={currentUser}
          placements={db.placements.filter((p) => p.studentId === student.id)}
          locations={db.practiceLocations}
          teachers={db.teachers}
          attendanceRecords={studentAttendance}
          attendanceValidations={db.attendanceValidations}
          dailyJournals={studentJournals}
          journalReviews={db.journalReviews}
          settings={db.settings}
          today={today}
          readOnly={isReadOnlyArchive}
          onSave={updateStudentCvProfile}
          onFeedback={setFeedback}
        />
      )}

      {activeTab === 'portofolio' && (
        <div className="space-y-4">
          <div>
            <h1 className="text-xl font-bold text-slate-900">Portofolio PKL</h1>
            <p className="text-sm text-slate-600 mt-0.5">
              Ringkasan capaian kehadiran, jurnal tervalidasi, bintang, dan nilai kompetensi yang siap dicetak atau diunduh.
            </p>
          </div>
          <StudentPortfolioRecapPanel
            students={[student]}
            users={db.users}
            teachers={db.teachers}
            locations={db.practiceLocations}
            practiceAdmins={db.practiceAdmins}
            placements={db.placements.filter((p) => p.studentId === student.id)}
            attendanceRecords={studentAttendance}
            attendanceValidations={db.attendanceValidations}
            dailyJournals={studentJournals}
            journalReviews={db.journalReviews}
            settings={db.settings}
            today={today}
            defaultStudentId={student.id}
            hideStudentSelector
            onFeedback={setFeedback}
          />
        </div>
      )}

      {activeTab === 'tempat' && (
        <div className="space-y-5">
          <div>
            <h1 className="text-xl font-bold text-slate-900">Identitas Tempat Praktik Aktif</h1>
            <p className="text-sm text-slate-600 mt-1">
              Informasi lengkap industri tempat Anda bertugas, jadwal shift lokasi, mentor industri, dan guru pembimbing.
            </p>
          </div>
          {!location || !anyPlacement ? (
            <EmptyState
              title="Belum Ada Tempat Praktik Aktif"
              description="Penempatan tempat praktik akan tampil setelah ditetapkan Guru Pembimbing atau Super Admin."
            />
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs text-slate-500">{location.industrySector}</p>
                    <h2 className="text-lg font-bold text-slate-900 mt-0.5 flex items-center gap-2">
                      <Building2 className="w-5 h-5 text-slate-500 shrink-0" aria-hidden="true" />
                      {location.name}
                    </h2>
                    <p className="text-xs text-slate-600 mt-1">{location.address}</p>
                  </div>
                  <StatusLabel value={anyPlacement.status} />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-slate-100 text-xs">
                  <div>
                    <span className="text-slate-500 block">Periode Penempatan</span>
                    <span className="font-mono tabular-nums font-semibold text-slate-900 mt-0.5 block">
                      {anyPlacement.startDate} s.d. {anyPlacement.endDate}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Divisi / Bagian</span>
                    <span className="font-semibold text-slate-900 mt-0.5 block">
                      {anyPlacement.assignedDivision || 'Konfirmasi harian saat check-in'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Shift Standar</span>
                    <span className="font-mono tabular-nums font-semibold text-slate-900 mt-0.5 block">
                      {anyPlacement.shiftName} ({anyPlacement.checkInStart} – {anyPlacement.checkOutEnd})
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Radius GPS Admin</span>
                    <span className="font-mono tabular-nums font-semibold text-slate-900 mt-0.5 block">
                      {adminRadiusMeters} meter
                    </span>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setDetailLocationId(location.id)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#112238] text-white text-xs font-semibold hover:bg-[#1B3352] min-h-[40px] cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                    Lihat Profil Lengkap Lokasi
                  </button>
                  {location.googleViewUrl && (
                    <a
                      href={location.googleViewUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 bg-white text-slate-800 text-xs font-semibold hover:bg-slate-50 min-h-[40px]"
                    >
                      <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                      Buka Google Maps
                    </a>
                  )}
                </div>
              </section>
              <aside className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
                <h2 className="text-base font-semibold text-slate-900">Pendamping Praktik</h2>
                <div className="divide-y divide-slate-100 text-xs">
                  <div className="pb-3">
                    <span className="text-slate-500 block">Admin / Mentor Industri</span>
                    <span className="text-sm font-semibold text-slate-900 mt-0.5 block">
                      {mentor?.name ?? 'Belum ditetapkan'}
                    </span>
                    {mentor?.position && <span className="text-slate-600">{mentor.position}</span>}
                  </div>
                  <div className="pt-3">
                    <span className="text-slate-500 block">Guru Pembimbing</span>
                    <span className="text-sm font-semibold text-slate-900 mt-0.5 block">
                      {teacher?.name ?? 'Belum ditetapkan'}
                    </span>
                    {teacher && (
                      <span className="text-slate-600">
                        NIP {teacher.nip} · {teacher.department}
                      </span>
                    )}
                  </div>
                </div>
              </aside>
            </div>
          )}
        </div>
      )}

      {activeTab === 'rekap_laporan' && (
        <div className="space-y-5">
          <div className="print:hidden space-y-3">
            <div>
              <h1 className="text-xl font-bold text-slate-900">Rekap Absen &amp; Jurnal</h1>
              <p className="text-xs sm:text-sm text-slate-600 mt-1">
                Pilih balon laporan di bawah untuk melihat, mencetak, atau mengunduh rekap.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setRekapLaporanKind('absen')}
                className={`text-left flex items-start gap-3 p-3 rounded-2xl border min-h-[58px] transition-colors cursor-pointer ${
                  rekapLaporanKind === 'absen'
                    ? 'bg-[#FBF5E8] border-[#C99A3B] text-[#112238]'
                    : 'bg-white border-[#E7E0D3] hover:border-[#C99A3B]/60 text-slate-900'
                }`}
              >
                <span
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                    rekapLaporanKind === 'absen'
                      ? 'bg-[#112238] text-[#F5DC93]'
                      : 'bg-[#FAF8F4] border border-[#E7E0D3] text-[#112238]'
                  }`}
                >
                  <ClipboardCheck className="w-4 h-4" aria-hidden="true" />
                </span>
                <span className="min-w-0">
                  <span className="block text-xs font-bold text-[#112238]">Rekap Absen</span>
                  <span className="block text-[11px] text-slate-600 mt-0.5 leading-snug">
                    Laporan kehadiran harian, terlambat, izin &amp; alpa
                  </span>
                </span>
              </button>
              <button
                type="button"
                onClick={() => setRekapLaporanKind('jurnal')}
                className={`text-left flex items-start gap-3 p-3 rounded-2xl border min-h-[58px] transition-colors cursor-pointer ${
                  rekapLaporanKind === 'jurnal'
                    ? 'bg-[#FBF5E8] border-[#C99A3B] text-[#112238]'
                    : 'bg-white border-[#E7E0D3] hover:border-[#C99A3B]/60 text-slate-900'
                }`}
              >
                <span
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                    rekapLaporanKind === 'jurnal'
                      ? 'bg-[#112238] text-[#F5DC93]'
                      : 'bg-[#FAF8F4] border border-[#E7E0D3] text-[#112238]'
                  }`}
                >
                  <BookOpen className="w-4 h-4" aria-hidden="true" />
                </span>
                <span className="min-w-0">
                  <span className="block text-xs font-bold text-[#112238]">Rekap Jurnal</span>
                  <span className="block text-[11px] text-slate-600 mt-0.5 leading-snug">
                    Kumpulan jurnal 5 harian &amp; tanda validasi pembimbing
                  </span>
                </span>
              </button>
            </div>
          </div>

          {rekapLaporanKind === 'absen' ? (
            <AttendanceRecapPanel
              attendanceRecords={studentAttendance}
              students={[student]}
              teachers={db.teachers.filter(
                (t) =>
                  t.id === student.teacherId ||
                  db.placements.some((p) => p.studentId === student.id && p.teacherId === t.id)
              )}
              practiceAdmins={db.practiceAdmins.filter((a) =>
                db.placements.some(
                  (p) =>
                    p.studentId === student.id &&
                    (p.practiceAdminId === a.id || p.locationId === a.locationId)
                )
              )}
              locations={db.practiceLocations.filter((l) =>
                db.placements.some((p) => p.studentId === student.id && p.locationId === l.id) ||
                studentAttendance.some((r) => r.locationId === l.id)
              )}
              placements={db.placements.filter((p) => p.studentId === student.id)}
              activityLogs={db.activityLogs}
              today={today}
              title={`Rekapitulasi Absensi — ${student.name}`}
              onFeedback={setFeedback}
            />
          ) : !cvCompleteness.complete ? (
            <div className="bg-amber-50 border border-amber-300 rounded-xl p-5 text-sm text-amber-950 space-y-3">
              <div className="font-semibold">
                Rekap Jurnal Terkunci Sementara
              </div>
              <p className="text-xs text-amber-900">
                Lengkapi Identitas &amp; CV terlebih dahulu ({cvCompleteness.percentage}%) untuk mengakses dan mencetak rekap jurnal Anda.
              </p>
              <button
                type="button"
                onClick={() => setActiveTab('cv')}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#112238] hover:bg-[#1B3352] rounded-lg min-h-[40px] cursor-pointer"
              >
                Lengkapi Identitas &amp; CV
              </button>
            </div>
          ) : (
            <JournalRecapPanel
              journals={studentJournals}
              reviews={db.journalReviews}
              students={[student]}
              teachers={db.teachers.filter(
                (t) =>
                  t.id === student.teacherId ||
                  db.placements.some((p) => p.studentId === student.id && p.teacherId === t.id)
              )}
              practiceAdmins={db.practiceAdmins.filter((a) =>
                db.placements.some(
                  (p) =>
                    p.studentId === student.id &&
                    (p.practiceAdminId === a.id || p.locationId === a.locationId)
                )
              )}
              locations={db.practiceLocations.filter(
                (l) =>
                  db.placements.some((p) => p.studentId === student.id && p.locationId === l.id) ||
                  studentJournals.some((j) => j.locationId === l.id)
              )}
              placements={db.placements.filter((p) => p.studentId === student.id)}
              activityLogs={db.activityLogs}
              today={today}
              title={`Rekapitulasi Jurnal — ${student.name}`}
              defaultStudentId={student.id}
              onFeedback={setFeedback}
            />
          )}
        </div>
      )}

      {activeTab === 'history' && (
        <StudentPracticeHistoryPanel
          placements={db.placements.filter((p) => p.studentId === student.id)}
          locations={db.practiceLocations}
          teachers={db.teachers}
          practiceAdmins={db.practiceAdmins}
          attendanceRecords={studentAttendance}
          attendanceValidations={db.attendanceValidations}
          dailyJournals={studentJournals}
          journalReviews={db.journalReviews}
          settings={db.settings}
          today={today}
          onInspectLocation={(id) => setDetailLocationId(id)}
        />
      )}

      {activeTab === 'panduan' && (
        <RoleTutorialAndMindMapPage
          defaultRole="siswa"
          activeUserRole={currentUser?.role}
          onNavigateTab={setActiveTab}
        />
      )}

      <ForcedPasswordChangeModal
        onSuccess={() => {
          setFeedback({
            ok: true,
            message: cvCompleteness.complete
              ? 'Kata sandi pribadi berhasil diperbarui.'
              : 'Kata sandi berhasil diperbarui. Silakan lengkapi identitas & data CV Anda.',
          });
          if (!cvCompleteness.complete) {
            setActiveTab('cv');
          }
        }}
      />

      {student && (
        <StudentJournalReminderModal
          studentId={student.id}
          today={today}
          blockedByPasswordChange={Boolean(currentUser?.mustChangePassword)}
          lockState={journalLockState}
          onGoToJournal={() => setActiveTab('jurnal')}
        />
      )}

      {/* Modal: Pengajuan Koreksi Absensi */}
      <Modal
        open={Boolean(corrTarget)}
        onClose={() => setCorrTarget(null)}
        title="Ajukan Koreksi Absensi"
        subtitle={
          corrTarget
            ? `Tanggal ${corrTarget.date} · Data asli akan tetap disimpan dalam audit log`
            : undefined
        }
      >
        <form onSubmit={handleSubmitCorrection} className="space-y-4">
          <div>
            <label htmlFor="corr-type" className="block text-xs font-semibold text-slate-700 mb-1">
              Jenis Kesalahan / Kendala
            </label>
            <select
              id="corr-type"
              value={corrType}
              onChange={(e) =>
                setCorrType(e.target.value as AttendanceCorrection['issueType'])
              }
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              <option value="Lupa check-out">Lupa check-out</option>
              <option value="GPS tidak akurat">GPS tidak akurat</option>
              <option value="Salah jadwal shift">Salah jadwal shift</option>
              <option value="Tidak ada absensi masuk">Tidak ada absensi masuk</option>
            </select>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label htmlFor="corr-in" className="block text-xs font-semibold text-slate-700 mb-1">
                Usulan Check-in
              </label>
              <input
                id="corr-in"
                type="time"
                value={corrIn}
                onChange={(e) => setCorrIn(e.target.value)}
                className="w-full px-2.5 py-2 text-xs font-mono border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label htmlFor="corr-out" className="block text-xs font-semibold text-slate-700 mb-1">
                Usulan Check-out
              </label>
              <input
                id="corr-out"
                type="time"
                value={corrOut}
                onChange={(e) => setCorrOut(e.target.value)}
                className="w-full px-2.5 py-2 text-xs font-mono border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label htmlFor="corr-st" className="block text-xs font-semibold text-slate-700 mb-1">
                Status Usulan
              </label>
              <select
                id="corr-st"
                value={corrStatus}
                onChange={(e) => setCorrStatus(e.target.value as AttendanceStatus)}
                className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white"
              >
                <option value="Hadir">Hadir</option>
                <option value="Terlambat">Terlambat</option>
              </select>
            </div>
          </div>
          <div>
            <label htmlFor="corr-ev" className="block text-xs font-semibold text-slate-700 mb-1">
              Bukti Pendukung (Opsional)
            </label>
            <input
              id="corr-ev"
              type="text"
              value={corrEvidence}
              onChange={(e) => setCorrEvidence(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label htmlFor="corr-reason" className="block text-xs font-semibold text-slate-700 mb-1">
              Alasan Koreksi (Wajib)
            </label>
            <textarea
              id="corr-reason"
              rows={3}
              required
              value={corrReason}
              onChange={(e) => setCorrReason(e.target.value)}
              placeholder="Jelaskan kronologi kendala absensi..."
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCorrTarget(null)}
              className="px-4 py-2 text-xs font-semibold text-slate-700 border border-slate-300 rounded-lg"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isReadOnlyArchive}
              className="px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg disabled:opacity-50"
            >
              Kirim Permintaan Koreksi
            </button>
          </div>
        </form>
      </Modal>

      <StudentQrScannerModal
        open={qrScannerOpen}
        onClose={() => setQrScannerOpen(false)}
        onScanned={(code) => {
          setQrInput(code);
          setFeedback({
            ok: true,
            message: `QR Code berhasil dipindai: ${code}.`,
          });
        }}
        currentCode={qrInput}
      />

      {/* Modal: Konfirmasi Lembur (>1 jam setelah jam pulang) */}
      <Modal
        open={overtimeModalOpen}
        onClose={() => setOvertimeModalOpen(false)}
        title="Konfirmasi Pulang Lembur"
        subtitle={`Waktu pulang melebihi batas maksimal 1 jam setelah shift (+${overtimeMinutesPending} menit).`}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleConfirmOvertimeCheckOut} className="space-y-4">
          <div className="bg-purple-50 border border-purple-200 rounded-xl p-3.5 text-xs text-purple-950 space-y-1">
            <div className="flex items-center gap-1.5 font-bold">
              <Clock className="w-4 h-4 text-purple-700" aria-hidden="true" />
              <span>Konfirmasi Catatan Lembur Diperlukan</span>
            </div>
            <p>
              Anda melakukan check-out lebih dari 1 jam setelah jam pulang yang ditetapkan. Konfirmasikan bahwa Anda memang bertugas lembur.
            </p>
          </div>
          <div>
            <label htmlFor="overtime-note" className="block text-xs font-semibold text-slate-700 mb-1">
              Keterangan / Alasan Lembur
            </label>
            <textarea
              id="overtime-note"
              rows={2}
              value={overtimeNote}
              onChange={(e) => setOvertimeNote(e.target.value)}
              placeholder="Contoh: Membantu penyelesaian event Banquet / handover shift..."
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setOvertimeModalOpen(false)}
              className="px-4 py-2 text-xs font-semibold text-slate-700 border border-slate-300 rounded-lg"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold text-white bg-purple-700 hover:bg-purple-800 rounded-lg"
            >
              Konfirmasi &amp; Simpan Lembur
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal: Pesan Konfirmasi Setelah Absen */}
      <Modal
        open={Boolean(attendanceConfirmModal)}
        onClose={() => setAttendanceConfirmModal(null)}
        title={attendanceConfirmModal?.title ?? 'Konfirmasi Absensi'}
        maxWidth="max-w-md"
      >
        {attendanceConfirmModal && (
          <div className="space-y-4">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 flex items-start gap-3">
              <CheckCircle2 className="w-6 h-6 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-1 text-xs text-emerald-950">
                <div className="font-bold text-sm">{attendanceConfirmModal.statusLabel} · {attendanceConfirmModal.time}</div>
                <p>{attendanceConfirmModal.message}</p>
                <p className="text-emerald-800 font-medium">{attendanceConfirmModal.detailLabel}</p>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setAttendanceConfirmModal(null);
                  setActiveTab('jurnal');
                }}
                className="px-4 py-2 text-xs font-semibold text-blue-700 border border-blue-200 bg-blue-50 hover:bg-blue-100 rounded-lg"
              >
                Lanjut ke Jurnal
              </button>
              <button
                type="button"
                onClick={() => setAttendanceConfirmModal(null)}
                className="px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg"
              >
                Selesai / Tutup
              </button>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        open={notifModalOpen}
        onClose={() => setNotifModalOpen(false)}
        title="Pusat Notifikasi Siswa"
        subtitle="Pengingat jurnal, validasi, dan informasi penting terpisah dari halaman absen lokasi."
        maxWidth="max-w-3xl"
      >
        <NotificationAlertPanel
          onNavigateTab={(tabId) => {
            setNotifModalOpen(false);
            setActiveTab(tabId);
          }}
          onFeedback={setFeedback}
        />
      </Modal>

      <LocationDetailModal
        location={detailLocation}
        onClose={() => setDetailLocationId(null)}
        canViewQr={false}
        canEdit={false}
      />
    </LayoutShell>
  );
};
