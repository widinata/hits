import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Calendar,
  CheckCircle2,
  CheckSquare,
  Compass,
  Download,
  Edit3,
  Eye,
  FileSpreadsheet,
  FolderKanban,
  History,
  Home,
  KeyRound,
  Loader2,
  LockOpen,
  MapPin,
  Plus,
  QrCode,
  RefreshCw,
  RotateCcw,
  Search,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import { useAppStore } from '../../context/AppStore';
import {
  addDaysIso,
  buildRecordEditHistoryMap,
  DEFAULT_TEMP_PASSWORD,
  deriveCheckOutStatusForRecord,
  evaluateStudentJournalAndLockoutState,
  evaluateStudentReadinessStatus,
  formatPendingAdminConfirmationText,
  formatStudentClassAndMajor,
  getEffectiveAttendanceStatus,
  hasAdminValidatedJournal,
  parseJournalValidatorInfo,
  sanitizeExternalHttpUrl,
  STUDENT_CLASS_LEVELS,
  STUDENT_MAJOR_GROUPS,
  type StudentClassLevel,
  type StudentMajorGroup,
} from '../../domain/rules';
import {
  downloadBulkStudentsTemplateExcel,
  downloadExcelWorkbook,
  parseSpreadsheetFile,
} from '../../lib/excelAndPdf';
import { sanitizeStoredPhotoUrl } from '../../lib/googleMapsUrl';
import type {
  AttendanceRecord,
  AttendanceValidation,
  DailyJournal,
  GooglePlacePhoto,
  GooglePlaceReview,
  JournalReview,
  PracticeLocation,
  RoleCode,
  StudentPlacement,
  SystemSettings,
  User,
} from '../../domain/types';
import {
  GoogleMapsLinkImporter,
  type ResolvedGoogleMapsData,
} from '../shared/GoogleMapsLinkImporter';
import { LocationCoordinatePickerMap } from '../shared/LocationCoordinatePickerMap';
import { LocationPhotoSourceControl } from '../shared/LocationPhotoSourceControl';
import { LayoutShell, type NavDestination } from '../LayoutShell';
import { AcademicYearBackupPanel } from '../shared/AcademicYearBackupPanel';
import { AttendanceJournalChartsPanel } from '../shared/AttendanceJournalChartsPanel';
import { BulkPlacementModal } from '../shared/BulkPlacementModal';
import { ConfirmDialog, type ConfirmTone } from '../shared/ConfirmDialog';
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
import { NotificationAlertPanel } from '../shared/NotificationAlertPanel';
import { PasswordStrengthMeter } from '../shared/PasswordStrengthMeter';
import {
  AttendanceEditModal,
  JournalAdminEditModal,
  JournalReviewEditModal,
  ValidationScoreEditModal,
} from '../shared/OperationalRecordModals';
import { PlacementEditModal } from '../shared/PlacementEditModal';
import { RoleTutorialAndMindMapPage } from '../shared/RoleTutorialAndMindMapPage';
import { ScheduleManagerPanel } from '../shared/ScheduleManagerPanel';
import { StatusLabel } from '../shared/StatusLabel';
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
import { SuperAdminAuditTab } from './superadmin/SuperAdminAuditTab';

export const SuperAdminWorkspace: React.FC = () => {
  const {
    db,
    currentUser,
    today,
    isReadOnlyArchive,
    createUserBySuperAdmin,
    bulkCreateUsers,
    updateUserBySuperAdmin,
    deleteUserBySuperAdmin,
    updateUserAccountStatus,
    changeUserRole,
    resetUserPassword,
    savePracticeLocation,
    resolveGoogleMapsLink,
    deletePracticeLocation,
    refreshLocationQr,
    validatePlacementByAdmin,
    unlockStudentJournalLock,
    updateSystemSettings,
    resetDemoDatabase,
    deleteAttendanceRecord,
    deleteDailyJournalRecord,
    deleteValidationScore,
    deleteJournalReview,
    reviewJournal,
    validateAttendanceAndEvaluate,
    validateAttendanceByTeacher,
    downloadUsersExport,
  } = useAppStore();

  const [activeTab, setActiveTab] = useState<string>('dashboard');
  const [feedback, setFeedback] = useState<FeedbackBanner | null>(null);
  const [downloadingUsers, setDownloadingUsers] = useState<'full' | 'credentials' | null>(null);
  const [detailLocationId, setDetailLocationId] = useState<string | null>(null);
  const [urgentModalOpen, setUrgentModalOpen] = useState(false);
  const [focusedSearchStudentId, setFocusedSearchStudentId] = useState<string | null>(null);
  const [userTableQuery, setUserTableQuery] = useState('');
  const [userTableSort, setUserTableSort] = useState<{ key: string; dir: SortDirection }>({
    key: 'name',
    dir: 'asc',
  });
  const [bulkPlaceSort, setBulkPlaceSort] = useState<{ key: string; dir: SortDirection }>({
    key: 'name',
    dir: 'asc',
  });
  const [placementTableQuery, setPlacementTableQuery] = useState('');
  const [placementTableSort, setPlacementTableSort] = useState<{ key: string; dir: SortDirection }>({
    key: 'student',
    dir: 'asc',
  });
  const [attTableQuery, setAttTableQuery] = useState('');
  const [attTableSort, setAttTableSort] = useState<{ key: string; dir: SortDirection }>({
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

  const pendingApprovals = useMemo(
    () => db.users.filter((u) => u.status === 'pending_approval'),
    [db.users]
  );

  // User approval / bind location state
  const [bindLocMap, setBindLocMap] = useState<Record<string, string>>({});

  // User directory filters & create modal state
  const [userRoleFilter, setUserRoleFilter] = useState<string>('all');
  const [userModalOpen, setUserModalOpen] = useState(false);
  const [newUserRole, setNewUserRole] = useState<'siswa' | 'guru' | 'admin_industri'>('siswa');
  const [newUserName, setNewUserName] = useState('');
  const [newUserEmail, setNewUserEmail] = useState('');
  const [newUserPhone, setNewUserPhone] = useState('081234567890');
  const [newUserIdNo, setNewUserIdNo] = useState('');
  const [newUserPass, setNewUserPass] = useState(DEFAULT_TEMP_PASSWORD);
  const [newStuClass, setNewStuClass] = useState<StudentClassLevel>('XII');
  const [newStuMajor, setNewStuMajor] = useState<StudentMajorGroup>('P1');
  const [newStuTeacherId, setNewStuTeacherId] = useState(db.teachers[0]?.id ?? '');
  const [newTeacherDept, setNewTeacherDept] = useState('Perhotelan (HITS)');
  const [newAdminLocId, setNewAdminLocId] = useState(db.practiceLocations[0]?.id ?? '');
  const [newAdminPos, setNewAdminPos] = useState('Duty Manager / Pembimbing Lapangan');

  // Location modal state (create / edit / delete)
  const [locModalOpen, setLocModalOpen] = useState(false);
  const [editingLocation, setEditingLocation] = useState<PracticeLocation | null>(null);
  const [deletingLocation, setDeletingLocation] = useState<PracticeLocation | null>(null);
  const [forceDeleteLocation, setForceDeleteLocation] = useState(false);
  const [locName, setLocName] = useState('');
  const [locSector, setLocSector] = useState('Perhotelan & Hospitality');
  const [locAddress, setLocAddress] = useState('');
  const [locLat, setLocLat] = useState('-8.694520');
  const [locLng, setLocLng] = useState('115.262310');
  const [locRadius, setLocRadius] = useState(150);
  const [locGoogleViewUrl, setLocGoogleViewUrl] = useState('');
  const [locGooglePhotoUrl, setLocGooglePhotoUrl] = useState('');
  const [locGoogleRating, setLocGoogleRating] = useState('4.8');
  const [locGoogleReviewCount, setLocGoogleReviewCount] = useState('');
  const [locGoogleReviewSummary, setLocGoogleReviewSummary] = useState('');
  const [locGooglePlaceId, setLocGooglePlaceId] = useState<string | null>(null);
  const [locGooglePhotos, setLocGooglePhotos] = useState<GooglePlacePhoto[] | null>(null);
  const [locGoogleReviews, setLocGoogleReviews] = useState<GooglePlaceReview[] | null>(null);
  const [locGoogleSyncedAt, setLocGoogleSyncedAt] = useState<string | null>(null);
  const [locPhotoMode, setLocPhotoMode] = useState<'google_view' | 'manual'>('google_view');
  const [savingLoc, setSavingLoc] = useState(false);

  // Bulk register & Edit/Delete User state
  const [bulkModalOpen, setBulkModalOpen] = useState(false);
  const [bulkCsvText, setBulkCsvText] = useState('');
  const [bulkFileName, setBulkFileName] = useState('');
  const [bulkParsing, setBulkParsing] = useState(false);
  const [bulkSubmitting, setBulkSubmitting] = useState(false);
  const [bulkDefaultPass, setBulkDefaultPass] = useState(DEFAULT_TEMP_PASSWORD);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [savingEditUser, setSavingEditUser] = useState(false);
  const [editUserName, setEditUserName] = useState('');
  const [editUserEmail, setEditUserEmail] = useState('');
  const [editUserPhone, setEditUserPhone] = useState('');
  const [editUserIdNo, setEditUserIdNo] = useState('');
  const [editUserNewPassword, setEditUserNewPassword] = useState('');
  const [editStuClass, setEditStuClass] = useState<StudentClassLevel>('XII');
  const [editStuMajor, setEditStuMajor] = useState<StudentMajorGroup>('P1');
  const [editStuTeacherId, setEditStuTeacherId] = useState('');
  const [editTeacherDept, setEditTeacherDept] = useState('');
  const [editAdminLocId, setEditAdminLocId] = useState('');
  const [editAdminPos, setEditAdminPos] = useState('');
  const [deletingUser, setDeletingUser] = useState<User | null>(null);

  // Operational records sub-tab & edit modals (Attendance, Journals, Scores, Star Reviews)
  const [recordSubTab, setRecordSubTab] = useState<'recap' | 'attendance_recap' | 'portfolio' | 'journals' | 'attendance' | 'kalender'>('recap');
  const [saJournalFilter, setSaJournalFilter] = useState<'all' | 'pending' | 'revision' | 'done'>('all');
  const [saJournalSearch, setSaJournalSearch] = useState('');
  const [saAttValFilter, setSaAttValFilter] = useState<'all' | 'pending' | 'valid' | 'rejected'>('all');
  const [editingAtt, setEditingAtt] = useState<AttendanceRecord | null>(null);
  const [editingJournal, setEditingJournal] = useState<DailyJournal | null>(null);
  const [editingVal, setEditingVal] = useState<AttendanceValidation | null>(null);
  const [editingReview, setEditingReview] = useState<JournalReview | null>(null);

  // Super Admin validation override modals
  const [validatingJournal, setValidatingJournal] = useState<DailyJournal | null>(null);
  const [saValRole, setSaValRole] = useState<'admin_industri' | 'guru'>('admin_industri');
  const [saValVerdict, setSaValVerdict] = useState<'Reviewed' | 'Revision Required' | 'Completed'>('Reviewed');
  const [saValStar, setSaValStar] = useState<number>(4);
  const [saValComment, setSaValComment] = useState('');
  const [saValStarNote, setSaValStarNote] = useState('');
  const [saValInterestNote, setSaValInterestNote] = useState('');
  const [saValSubmitting, setSaValSubmitting] = useState(false);

  const [validatingAtt, setValidatingAtt] = useState<{
    attendance: AttendanceRecord;
    existingVal: AttendanceValidation | null;
  } | null>(null);
  const [saAttValStage, setSaAttValStage] = useState<'admin' | 'guru'>('admin');
  const [saAttVerdict, setSaAttVerdict] = useState<'Valid' | 'Perlu Klarifikasi' | 'Tidak Valid'>('Valid');
  const [saAttTeacherVerdict, setSaAttTeacherVerdict] = useState<'Valid' | 'Perlu Pembinaan' | 'Ditolak'>('Valid');
  const [saAttNotes, setSaAttNotes] = useState('');
  const [saAttInterestNote, setSaAttInterestNote] = useState('');
  const [saAttSubmitting, setSaAttSubmitting] = useState(false);

  // Placement edit/bulk modal & confirmation state
  const [editingPlacement, setEditingPlacement] = useState<StudentPlacement | null>(null);
  const [confirmingPlacementId, setConfirmingPlacementId] = useState<string | null>(null);
  const [selectedBulkPlaceStudentIds, setSelectedBulkPlaceStudentIds] = useState<string[]>([]);
  const [bulkPlaceSearch, setBulkPlaceSearch] = useState('');
  const [bulkPlaceOpen, setBulkPlaceOpen] = useState(false);

  const [confirmDialog, setConfirmDialog] = useState<{
    title: string;
    message: string;
    confirmLabel: string;
    tone: ConfirmTone;
    withReason?: boolean;
    reasonRequired?: boolean;
    defaultReason?: string;
    requiredConfirmText?: string;
    onConfirm: (reason?: string) => Promise<void>;
  } | null>(null);

  const filteredUsers = useMemo(() => {
    return db.users.filter((u) => userRoleFilter === 'all' || u.role === userRoleFilter);
  }, [db.users, userRoleFilter]);

  // System Settings local draft
  const [draftSettings, setDraftSettings] = useState<SystemSettings>(db.settings);

  const openCreateLocationModal = () => {
    setEditingLocation(null);
    setLocName('');
    setLocSector('Perhotelan & Hospitality');
    setLocAddress('');
    setLocLat('-8.112500');
    setLocLng('115.088200');
    setLocRadius(150);
    setLocGoogleViewUrl('');
    setLocGooglePhotoUrl('');
    setLocGoogleRating('');
    setLocGoogleReviewCount('');
    setLocGoogleReviewSummary('');
    setLocGooglePlaceId(null);
    setLocGooglePhotos(null);
    setLocGoogleReviews(null);
    setLocGoogleSyncedAt(null);
    setLocPhotoMode('google_view');
    setLocModalOpen(true);
  };

  const openEditLocationModal = (loc: PracticeLocation) => {
    setEditingLocation(loc);
    setLocName(loc.name);
    setLocSector(loc.industrySector);
    setLocAddress(loc.address);
    setLocLat(String(loc.latitude));
    setLocLng(String(loc.longitude));
    setLocRadius(loc.radiusMeters);
    setLocGoogleViewUrl(loc.googleViewUrl ?? '');
    setLocGooglePhotoUrl(loc.googlePhotoUrl ?? '');
    setLocGoogleRating(
      loc.googleRating !== null && loc.googleRating !== undefined ? String(loc.googleRating) : ''
    );
    setLocGoogleReviewCount(
      loc.googleReviewCount !== null && loc.googleReviewCount !== undefined
        ? String(loc.googleReviewCount)
        : ''
    );
    setLocGoogleReviewSummary(loc.googleReviewSummary ?? '');
    setLocGooglePlaceId(loc.googlePlaceId ?? null);
    setLocGooglePhotos(Array.isArray(loc.googlePhotos) ? loc.googlePhotos : null);
    setLocGoogleReviews(Array.isArray(loc.googleReviews) ? loc.googleReviews : null);
    setLocGoogleSyncedAt(loc.googleSyncedAt ?? null);
    const hasManual =
      Array.isArray(loc.googlePhotos) &&
      loc.googlePhotos.some(
        (p) => p.authorName === 'Unggahan Manual' || p.authorName === 'Foto Manual'
      );
    setLocPhotoMode(hasManual ? 'manual' : 'google_view');
    setLocModalOpen(true);
  };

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

  const handleSaveLocation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!Number.isFinite(locRadius) || locRadius < 10 || locRadius > 250) {
      setFeedback({
        ok: false,
        message: 'Radius toleransi lokasi presensi harus antara 10 hingga maksimal 250 meter.',
      });
      return;
    }
    const viewCheck = sanitizeExternalHttpUrl(locGoogleViewUrl);
    if (!viewCheck.valid) {
      setFeedback({ ok: false, message: viewCheck.error || 'Link Google View tidak valid.' });
      return;
    }
    const normalizedPhoto = locGooglePhotoUrl.trim()
      ? sanitizeStoredPhotoUrl(locGooglePhotoUrl)
      : null;
    if (locGooglePhotoUrl.trim() && !normalizedPhoto) {
      setFeedback({ ok: false, message: 'Link foto Google View tidak valid.' });
      return;
    }
    const parsedRating = locGoogleRating.trim() ? Number(locGoogleRating) : null;
    if (parsedRating !== null && (!Number.isFinite(parsedRating) || parsedRating < 1 || parsedRating > 5)) {
      setFeedback({ ok: false, message: 'Rating Google harus di antara 1.0 hingga 5.0.' });
      return;
    }
    const parsedReviewCount = locGoogleReviewCount.trim()
      ? Math.max(0, Math.round(Number(locGoogleReviewCount)))
      : null;

    if (savingLoc) return;
    setSavingLoc(true);
    try {
      const res = await savePracticeLocation({
        id: editingLocation?.id,
        name: locName,
        industrySector: locSector,
        address: locAddress,
        latitude: Number(locLat) || -8.1125,
        longitude: Number(locLng) || 115.0882,
        radiusMeters: locRadius,
        googleViewUrl: viewCheck.normalized,
        googlePhotoUrl: normalizedPhoto,
        googleRating: parsedRating,
        googleReviewCount: parsedReviewCount,
        googleReviewSummary: locGoogleReviewSummary.trim() || null,
        googlePlaceId: locGooglePlaceId,
        googlePhotos: locGooglePhotos,
        googleReviews: locGoogleReviews,
        googleSyncedAt: locGoogleSyncedAt,
      });
      setFeedback({ ok: res.ok, message: res.message });
      if (res.ok) {
        setLocModalOpen(false);
        setEditingLocation(null);
        setLocName('');
        setLocSector('');
        setLocAddress('');
        setLocGoogleViewUrl('');
        setLocGooglePhotoUrl('');
        setLocGoogleRating('');
        setLocGoogleReviewCount('');
        setLocGoogleReviewSummary('');
        setLocGooglePlaceId(null);
        setLocGooglePhotos(null);
        setLocGoogleReviews(null);
        setLocGoogleSyncedAt(null);
      }
    } finally {
      setSavingLoc(false);
    }
  };

  const handleFillLocationGps = () => {
    if (!navigator.geolocation) {
      setFeedback({ ok: false, message: 'Browser tidak mendukung pembacaan GPS.' });
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocLat(pos.coords.latitude.toFixed(6));
        setLocLng(pos.coords.longitude.toFixed(6));
        setFeedback({
          ok: true,
          message: `Koordinat GPS saat ini berhasil diisikan (akurasi ±${Math.round(pos.coords.accuracy)} m).`,
        });
      },
      (err) => {
        setFeedback({ ok: false, message: `Gagal membaca GPS: ${err.message}` });
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await createUserBySuperAdmin({
      name: newUserName,
      email: newUserEmail,
      phone: newUserPhone,
      identityNumber: newUserRole === 'admin_industri' ? '' : newUserIdNo,
      role: newUserRole,
      defaultPassword: newUserPass || DEFAULT_TEMP_PASSWORD,
      className: newUserRole === 'siswa' ? newStuClass : undefined,
      major: newUserRole === 'siswa' ? newStuMajor : undefined,
      teacherId: newUserRole === 'siswa' ? newStuTeacherId : undefined,
      department: newUserRole === 'guru' ? newTeacherDept : undefined,
      locationId: newUserRole === 'admin_industri' ? newAdminLocId : undefined,
      position: newUserRole === 'admin_industri' ? newAdminPos : undefined,
    });
    setFeedback({ ok: res.ok, message: res.message });
    if (res.ok) {
      setUserModalOpen(false);
      setNewUserName('');
      setNewUserEmail('');
      setNewUserIdNo('');
      setNewStuClass('XII');
      setNewStuMajor('P1');
      setNewUserPass(DEFAULT_TEMP_PASSWORD);
    }
  };

  const openEditUserModal = (u: User) => {
    const stu = db.students.find((s) => s.userId === u.id);
    const tch = db.teachers.find((t) => t.userId === u.id);
    const adm = db.practiceAdmins.find((a) => a.userId === u.id);
    const rawCls = (stu?.className ?? u.registeredClass ?? '').toUpperCase();
    const detectedLevel =
      STUDENT_CLASS_LEVELS.find((lvl) => rawCls.startsWith(`${lvl} `) || rawCls === lvl) ?? 'XII';
    const rawMaj = (stu?.major ?? u.registeredMajor ?? '').toUpperCase();
    const detectedMajor =
      STUDENT_MAJOR_GROUPS.find((grp) => rawMaj === grp || rawCls.includes(` ${grp}`)) ?? 'P1';
    setEditingUser(u);
    setEditUserName(u.name);
    setEditUserEmail(u.email);
    setEditUserPhone(u.phone);
    setEditUserIdNo(u.identityNumber);
    setEditUserNewPassword('');
    setEditStuClass(detectedLevel);
    setEditStuMajor(detectedMajor);
    setEditStuTeacherId(stu?.teacherId ?? '');
    setEditTeacherDept(tch?.department ?? 'Perhotelan (HITS)');
    setEditAdminLocId(adm?.locationId ?? db.practiceLocations[0]?.id ?? '');
    setEditAdminPos(adm?.position ?? 'Pembimbing Lapangan');
  };

  const handleSaveEditUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser || savingEditUser) return;
    setSavingEditUser(true);
    try {
      const res = await updateUserBySuperAdmin(editingUser.id, {
        name: editUserName,
        email: editUserEmail,
        phone: editUserPhone,
        identityNumber: editUserIdNo,
        newPassword: editUserNewPassword.trim() || undefined,
        className:
          editingUser.role === 'siswa'
            ? formatStudentClassAndMajor(editStuClass, editStuMajor)
            : undefined,
        major: editingUser.role === 'siswa' ? editStuMajor : undefined,
        teacherId: editingUser.role === 'siswa' ? editStuTeacherId : undefined,
        department: editingUser.role === 'guru' ? editTeacherDept : undefined,
        locationId: editingUser.role === 'admin_industri' ? editAdminLocId : undefined,
        position: editingUser.role === 'admin_industri' ? editAdminPos : undefined,
      });
      setFeedback({ ok: res.ok, message: res.message });
      if (res.ok) setEditingUser(null);
    } finally {
      setSavingEditUser(false);
    }
  };

  const handleBulkCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (bulkSubmitting) return;
    setBulkSubmitting(true);
    try {
      const res = await bulkCreateUsers({
        rawText: bulkCsvText,
        defaultPassword: bulkDefaultPass || DEFAULT_TEMP_PASSWORD,
      });
      setFeedback({ ok: res.ok, message: res.message });
      if (res.ok) {
        setBulkModalOpen(false);
        setBulkCsvText('');
        setBulkFileName('');
      }
    } finally {
      setBulkSubmitting(false);
    }
  };

  const handleBulkExcelUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBulkParsing(true);
    try {
      const parsed = await parseSpreadsheetFile(file, { defaultRoleIfStudentSheet: true });
      if (!parsed.ok) {
        setFeedback({ ok: false, message: parsed.message });
        return;
      }
      setBulkCsvText(parsed.csvText);
      setBulkFileName(file.name);
      setFeedback({
        ok: true,
        message: `File ${file.name} berhasil dibaca (${parsed.rowCount} baris). Klik "Daftarkan Semua Akun" untuk menyimpan.`,
      });
    } finally {
      setBulkParsing(false);
    }
  };

  const handleExportStudentsExcel = () => {
    const rows = db.students.map((stu) => {
      const usr = db.users.find((u) => u.id === stu.userId);
      const tch = db.teachers.find((t) => t.id === stu.teacherId);
      const plc = db.placements.find((p) => p.studentId === stu.id && p.status === 'Aktif');
      const loc = plc ? db.practiceLocations.find((l) => l.id === plc.locationId) : undefined;
      return [
        stu.nis,
        stu.name,
        stu.className,
        stu.major,
        usr?.email ?? '',
        usr?.phone ?? '',
        usr?.status ?? 'active',
        tch?.name ?? '',
        loc?.name ?? 'Belum Ditempatkan',
        plc?.assignedDivision ?? '',
        plc ? `${plc.shiftName} (${plc.checkInStart}-${plc.checkOutEnd})` : '',
      ];
    });
    downloadExcelWorkbook(`data-siswa-hits-${today}.xlsx`, [
      {
        name: 'Data Siswa',
        headers: [
          'NIS (Kunci Unik)',
          'Nama Siswa',
          'Kelas',
          'Jurusan',
          'Email',
          'Telepon',
          'Status Akun',
          'Guru Pembimbing',
          'Tempat Praktik',
          'Divisi',
          'Shift',
        ],
        rows,
      },
    ]);
    setFeedback({
      ok: true,
      message: `Data ${rows.length} siswa berhasil diekspor ke Excel (.xlsx).`,
    });
  };

  const attEditHistoryMap = useMemo(
    () => buildRecordEditHistoryMap(db.activityLogs, ['Absensi', 'Validasi']),
    [db.activityLogs]
  );

  const terblokirBadgeCount = useMemo(
    () =>
      countBlockedAndDelayedStudents({
        students: db.students,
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
      db.students,
      today,
    ]
  );

  const destinations: NavDestination[] = [
    { id: 'dashboard', label: 'Control Center', shortLabel: 'Kontrol', icon: Home, group: 'Utama' },
    { id: 'cari_siswa', label: 'Cari Siswa', shortLabel: 'Cari', icon: Search, group: 'Utama' },
    {
      id: 'users',
      label: 'User & Approval',
      shortLabel: 'Pengguna',
      icon: Users,
      badgeCount: pendingApprovals.length,
      group: 'Pengguna & Penempatan',
    },
    { id: 'penempatan', label: 'Lokasi, Penempatan & Jadwal', shortLabel: 'Lokasi', icon: MapPin, group: 'Pengguna & Penempatan' },
    {
      id: 'terblokir',
      label: 'Absen Terblokir',
      shortLabel: 'Blokir',
      icon: ShieldAlert,
      badgeCount: terblokirBadgeCount,
      group: 'Data Praktik & Laporan',
    },
    { id: 'jurnal', label: 'Jurnal, Absensi & Nilai', shortLabel: 'Data Praktik', icon: BookOpen, group: 'Data Praktik & Laporan' },
    { id: 'portofolio', label: 'Portofolio Siswa', shortLabel: 'Portofolio', icon: FolderKanban, group: 'Data Praktik & Laporan' },
    { id: 'audit', label: 'Audit Trail & Login', shortLabel: 'Audit', icon: History, group: 'Sistem & Bantuan' },
    { id: 'settings', label: 'Pengaturan Sistem', shortLabel: 'Setelan', icon: Settings, group: 'Sistem & Bantuan' },
    { id: 'panduan', label: 'Panduan & Mind Map', shortLabel: 'Panduan', icon: Compass, group: 'Sistem & Bantuan' },
  ];

  return (
    <LayoutShell
      destinations={destinations}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
    >
      <ToastBanner feedback={feedback} onDismiss={() => setFeedback(null)} />

      {/* 1. CONTROL CENTER */}
      {activeTab === 'dashboard' && (
        <div className="space-y-6">
          <div>
            <p className="text-xs text-slate-600">Kontrol Utama &amp; Keamanan Sistem</p>
            <h1 className="text-2xl font-bold text-slate-900 mt-1">
              Super Admin Control Center
            </h1>
          </div>

          <NotificationAlertPanel
            onNavigateTab={setActiveTab}
            onFeedback={setFeedback}
            onOpenUrgentModal={() => setUrgentModalOpen(true)}
          />

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <span className="text-xs text-slate-600 block">Total Akun Aktif</span>
              <span className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1 block">
                {db.users.filter((u) => u.status === 'active').length}
              </span>
              <span className="text-xs text-slate-500 mt-1 block">
                Dari {db.users.length} total akun
              </span>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <span className="text-xs text-slate-600 block">Approval Akun Baru</span>
              <span className="text-2xl font-bold font-mono tabular-nums text-amber-700 mt-1 block">
                {pendingApprovals.length}
              </span>
              <span className="text-xs text-slate-500 mt-1 block">Menunggu verifikasi</span>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <span className="text-xs text-slate-600 block">Lokasi &amp; Penempatan</span>
              <span className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1 block">
                {db.practiceLocations.length} / {db.placements.length}
              </span>
              <span className="text-xs text-slate-500 mt-1 block">Mitra industri aktif</span>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <span className="text-xs text-slate-600 block">Catatan Audit Trail</span>
              <span className="text-2xl font-bold font-mono tabular-nums text-blue-700 mt-1 block">
                {db.activityLogs.length}
              </span>
              <span className="text-xs text-slate-500 mt-1 block">Rekam jejak permanen</span>
            </div>
          </div>

          <AttendanceJournalChartsPanel
            attendance={db.attendanceRecords}
            journals={db.dailyJournals}
            students={db.students}
            locations={db.practiceLocations}
            today={today}
            scopeLabel="Seluruh Program HITS"
            onOpenJournals={() => setActiveTab('jurnal')}
          />

          {/* Control Modules */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[
              {
                title: 'User Management & Approval',
                desc: 'Verifikasi akun baru, penguncian akun, reset sandi, dan penyesuaian role.',
                tab: 'users',
                cta: `${pendingApprovals.length} menunggu persetujuan`,
              },
              {
                title: 'Practice Locations & Placements',
                desc: 'Kelola titik koordinat GPS lokasi, radius toleransi, jadwal, dan shift siswa.',
                tab: 'penempatan',
                cta: 'Kelola Lokasi & Shift',
              },
              {
                title: 'System Activity & Audit Log',
                desc: 'Pantau seluruh perubahan data sebelum-sesudah beserta riwayat login gagal.',
                tab: 'audit',
                cta: 'Buka Jejak Audit',
              },
            ].map((mod) => (
              <div
                key={mod.title}
                className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between"
              >
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">{mod.title}</h2>
                  <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                    {mod.desc}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab(mod.tab)}
                  className="mt-4 text-left text-xs font-semibold text-blue-700 hover:underline"
                >
                  {mod.cta} →
                </button>
              </div>
            ))}
          </div>

          <LocationSlideshow
            variant="dashboard"
            locations={showcaseLocations}
            onInspectDetail={(id) => setDetailLocationId(id)}
            canEditLocation={() => !isReadOnlyArchive}
            onEditLocation={(locId) => {
              const target = db.practiceLocations.find((l) => l.id === locId);
              if (target) openEditLocationModal(target);
            }}
          />
        </div>
      )}

      {/* 2. USER & APPROVAL AKUN */}
      {activeTab === 'users' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h1 className="text-xl font-bold text-slate-900">
                Manajemen Pengguna, Registrasi Masal &amp; Approval Akun
              </h1>
              <p className="text-sm text-slate-600 mt-0.5">
                Daftarkan Siswa, Guru, dan Admin Praktik satuan atau masal (CSV), serta edit, bekukan, aktifkan, atau hapus akun.
              </p>
            </div>
            <div className="flex flex-wrap gap-2 self-start">
              <button
                type="button"
                disabled={downloadingUsers !== null}
                onClick={async () => {
                  setDownloadingUsers('full');
                  const res = await downloadUsersExport('full', userRoleFilter);
                  setDownloadingUsers(null);
                  setFeedback({ ok: res.ok, message: res.message });
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-blue-800 border border-blue-200 bg-blue-50 hover:bg-blue-100 rounded-lg min-h-[40px] disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5 text-blue-700" aria-hidden="true" />
                {downloadingUsers === 'full' ? 'Mengunduh...' : 'Download Lengkap'}
              </button>
              <button
                type="button"
                disabled={downloadingUsers !== null}
                onClick={async () => {
                  setDownloadingUsers('credentials');
                  const res = await downloadUsersExport('credentials', userRoleFilter);
                  setDownloadingUsers(null);
                  setFeedback({ ok: res.ok, message: res.message });
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-blue-800 border border-blue-200 bg-blue-50 hover:bg-blue-100 rounded-lg min-h-[40px] disabled:opacity-50"
              >
                <KeyRound className="w-3.5 h-3.5 text-blue-700" aria-hidden="true" />
                {downloadingUsers === 'credentials'
                  ? 'Mengunduh...'
                  : 'Download Username & Password'}
              </button>
              <button
                type="button"
                disabled={isReadOnlyArchive}
                onClick={() => setBulkModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-blue-800 border border-blue-200 bg-blue-50 hover:bg-blue-100 rounded-lg min-h-[40px] disabled:opacity-50"
              >
                <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                Registrasi Masal (CSV)
              </button>
              <button
                type="button"
                disabled={isReadOnlyArchive}
                onClick={() => setUserModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg min-h-[40px] disabled:opacity-50"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                Input Pengguna Baru
              </button>
            </div>
          </div>

          {/* Pending Approvals */}
          <section className="bg-white border border-slate-200 rounded-xl p-5">
            <h2 className="text-base font-semibold text-slate-900 mb-3">
              Antrean Persetujuan Akun ({pendingApprovals.length})
            </h2>
            {pendingApprovals.length === 0 ? (
              <p className="text-sm text-slate-600">Tidak ada pendaftaran baru yang menunggu persetujuan.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {pendingApprovals.map((u) => (
                  <div
                    key={u.id}
                    className="py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <UserAvatar
                        name={u.name}
                        avatarUrl={u.avatarUrl}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-slate-900 truncate">
                          {u.name}{' '}
                          <span className="text-xs font-mono text-slate-500">
                            ({u.identityNumber})
                          </span>
                        </div>
                        <div className="text-xs text-slate-600 truncate">
                          Role diajukan: <span className="font-semibold">{u.role}</span> · {u.email} · No. HP:{' '}
                          {u.phone || '-'}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {u.role === 'admin_industri' && (
                        <select
                          aria-label={`Ikat lokasi untuk ${u.name}`}
                          value={
                            bindLocMap[u.id] ?? db.practiceLocations[0]?.id ?? 'loc-1'
                          }
                          onChange={(e) =>
                            setBindLocMap((prev) => ({
                              ...prev,
                              [u.id]: e.target.value,
                            }))
                          }
                          className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                        >
                          {db.practiceLocations.map((l) => (
                            <option key={l.id} value={l.id}>
                              {l.name}
                            </option>
                          ))}
                        </select>
                      )}
                      <button
                        type="button"
                        onClick={async () => {
                          const res = await updateUserAccountStatus(
                            u.id,
                            'active',
                            'Disetujui melalui verifikasi administrator',
                            bindLocMap[u.id] ?? db.practiceLocations[0]?.id
                          );
                          setFeedback({ ok: res.ok, message: res.message });
                        }}
                        className="px-3.5 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg"
                      >
                        Setujui &amp; Aktifkan
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmDialog({
                            title: 'Tolak Pendaftaran Akun',
                            message: `Tolak dan kunci pendaftaran akun ${u.name} (${u.email})?`,
                            confirmLabel: 'Ya, Tolak Akun',
                            tone: 'danger',
                            withReason: true,
                            defaultReason: 'Ditolak pada tahap verifikasi akun',
                            onConfirm: async (reason) => {
                              const res = await updateUserAccountStatus(
                                u.id,
                                'locked',
                                reason || 'Ditolak pada tahap verifikasi akun'
                              );
                              setFeedback({ ok: res.ok, message: res.message });
                            },
                          })
                        }
                        className="px-3.5 py-2 text-xs font-semibold text-red-700 border border-red-200 bg-red-50 hover:bg-red-100 rounded-lg"
                      >
                        Tolak
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* All Users Table */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 bg-slate-50/70">
              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: 'all', label: `Semua (${db.users.length})` },
                  { id: 'siswa', label: `Siswa (${db.users.filter((u) => u.role === 'siswa').length})` },
                  { id: 'guru', label: `Guru (${db.users.filter((u) => u.role === 'guru').length})` },
                  {
                    id: 'admin_industri',
                    label: `Admin Industri (${db.users.filter((u) => u.role === 'admin_industri').length})`,
                  },
                  {
                    id: 'super_admin',
                    label: `Super Admin (${db.users.filter((u) => u.role === 'super_admin').length})`,
                  },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setUserRoleFilter(f.id)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                      userRoleFilter === f.id
                        ? 'bg-slate-900 text-white'
                        : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleExportStudentsExcel}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg cursor-pointer"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
                  Unduh Excel Siswa
                </button>
                <span className="text-[11px] text-slate-500 font-mono">
                  Password default: {DEFAULT_TEMP_PASSWORD}
                </span>
              </div>
            </div>
            {(() => {
              const q = userTableQuery.trim().toLowerCase();
              const toggleUserSort = (key: string) =>
                setUserTableSort((prev) =>
                  prev.key === key
                    ? { key, dir: prev.dir === 'asc' ? 'desc' : 'asc' }
                    : { key, dir: 'asc' }
                );
              const rows = filteredUsers
                .filter((u) => {
                  if (!q) return true;
                  const stuRecord =
                    u.role === 'siswa' ? db.students.find((s) => s.userId === u.id) : undefined;
                  const classInfo =
                    stuRecord?.className ??
                    formatStudentClassAndMajor(u.registeredClass, u.registeredMajor);
                  return [u.name, u.identityNumber, u.email, u.role, u.status, classInfo]
                    .filter(Boolean)
                    .join(' ')
                    .toLowerCase()
                    .includes(q);
                })
                .sort((a, b) => {
                  const getVal = (u: typeof a) => {
                    switch (userTableSort.key) {
                      case 'email':
                        return u.email;
                      case 'role':
                        return u.role;
                      case 'status':
                        return u.status;
                      case 'identity':
                        return u.identityNumber ?? '';
                      case 'name':
                      default:
                        return u.name;
                    }
                  };
                  return compareTableValues(getVal(a), getVal(b), userTableSort.dir);
                });
              return (
                <>
                  <TableToolbar
                    searchQuery={userTableQuery}
                    onSearchChange={setUserTableQuery}
                    sortKey={userTableSort.key}
                    sortDir={userTableSort.dir}
                    sortOptions={[
                      { key: 'name', label: 'Nama' },
                      { key: 'identity', label: 'NIS / Kode / NIP' },
                      { key: 'email', label: 'Email' },
                      { key: 'role', label: 'Role' },
                      { key: 'status', label: 'Status' },
                    ]}
                    onSortKeyChange={(key) => setUserTableSort((p) => ({ ...p, key }))}
                    onToggleSortDir={() =>
                      setUserTableSort((p) => ({
                        ...p,
                        dir: p.dir === 'asc' ? 'desc' : 'asc',
                      }))
                    }
                    filteredCount={rows.length}
                    totalCount={filteredUsers.length}
                    placeholder="Cari nama, NIS, kode admin, NIP, email, kelas..."
                    onReset={() => {
                      setUserTableQuery('');
                      setUserTableSort({ key: 'name', dir: 'asc' });
                    }}
                  />
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                          <th className="py-3 px-3 w-12 text-center">No</th>
                          <SortableTh
                            label="Nama & Identitas"
                            sortKey="name"
                            activeSortKey={userTableSort.key}
                            sortDir={userTableSort.dir}
                            onSort={toggleUserSort}
                            className="py-3 px-4"
                          />
                          <SortableTh
                            label="Email"
                            sortKey="email"
                            activeSortKey={userTableSort.key}
                            sortDir={userTableSort.dir}
                            onSort={toggleUserSort}
                            className="py-3 px-4"
                          />
                          <SortableTh
                            label="Role"
                            sortKey="role"
                            activeSortKey={userTableSort.key}
                            sortDir={userTableSort.dir}
                            onSort={toggleUserSort}
                            className="py-3 px-4"
                          />
                          <SortableTh
                            label="Status"
                            sortKey="status"
                            activeSortKey={userTableSort.key}
                            sortDir={userTableSort.dir}
                            onSort={toggleUserSort}
                            className="py-3 px-4"
                          />
                          <th className="py-3 px-4 text-right">Kontrol Akun</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-sm">
                        {rows.length === 0 ? (
                          <tr>
                            <td colSpan={6} className="py-6 px-4 text-center text-xs text-slate-500">
                              Tidak ada akun pengguna yang sesuai pencarian.
                            </td>
                          </tr>
                        ) : (
                          rows.map((u, idx) => {
                            const stuRecord =
                              u.role === 'siswa' ? db.students.find((s) => s.userId === u.id) : undefined;
                            return (
                              <tr key={u.id} className="hover:bg-slate-50">
                                <td className="py-3 px-3 text-center font-mono tabular-nums text-xs text-slate-500">
                                  {idx + 1}
                                </td>
                                <td className="py-3 px-4">
                                  <div className="flex items-center gap-2.5">
                                    <UserAvatar
                                      name={u.name}
                                      avatarUrl={u.avatarUrl}
                                      size="sm"
                                    />
                                    <div className="min-w-0">
                                      <div className="font-semibold text-slate-900 truncate">{u.name}</div>
                                      <div className="text-xs font-mono text-slate-500">
                                        {u.role === 'siswa'
                                          ? `NIS: ${u.identityNumber}`
                                          : u.role === 'admin_industri'
                                          ? `Kode: ${u.identityNumber}`
                                          : `NIP: ${u.identityNumber}`}
                                      </div>
                                      {u.role === 'siswa' && (
                                        <div className="text-[11px] text-slate-600 mt-0.5">
                                          {stuRecord
                                            ? stuRecord.className
                                            : formatStudentClassAndMajor(u.registeredClass, u.registeredMajor)}
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                </td>
                                <td className="py-3 px-4 text-xs text-slate-700">{u.email}</td>
                                <td className="py-3 px-4">
                                  <select
                                    aria-label={`Ubah role ${u.name}`}
                                    value={u.role}
                                    disabled={isReadOnlyArchive || u.id === currentUser?.id}
                                    onChange={(e) => {
                                      const nextRole = e.target.value as RoleCode;
                                      if (nextRole === u.role) return;
                                      const roleLabelMap: Record<RoleCode, string> = {
                                        siswa: 'Siswa',
                                        admin_industri: 'Admin Industri',
                                        guru: 'Guru Pembimbing',
                                        super_admin: 'Super Admin',
                                      };
                                      setConfirmDialog({
                                        title: 'Konfirmasi Perubahan Role',
                                        message: `Ubah role akun ${u.name} (${u.email}) dari "${roleLabelMap[u.role]}" menjadi "${roleLabelMap[nextRole]}"? Perubahan hak akses akan langsung tersimpan ke server.`,
                                        confirmLabel: 'Ya, Simpan Perubahan Role',
                                        tone: 'warning',
                                        withReason: true,
                                        defaultReason: `Perubahan role menjadi ${roleLabelMap[nextRole]} oleh Super Admin`,
                                        onConfirm: async (reason) => {
                                          const res = await changeUserRole(
                                            u.id,
                                            nextRole,
                                            reason || 'Penyesuaian role oleh Super Admin'
                                          );
                                          setFeedback({ ok: res.ok, message: res.message });
                                        },
                                      });
                                    }}
                                    className="px-2 py-1 text-xs border border-slate-300 rounded bg-white disabled:bg-slate-100 cursor-pointer"
                                  >
                                    <option value="siswa">Siswa</option>
                                    <option value="admin_industri">Admin Industri</option>
                                    <option value="guru">Guru</option>
                                    <option value="super_admin">Super Admin</option>
                                  </select>
                                </td>
                                <td className="py-3 px-4">
                                  <StatusLabel value={u.status} />
                                </td>
                                <td className="py-3 px-4 text-right whitespace-nowrap">
                                  <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                                    {stuRecord && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setFocusedSearchStudentId(stuRecord.id);
                                          setActiveTab('cari_siswa');
                                        }}
                                        className="px-2.5 py-1.5 text-xs font-semibold text-blue-800 border border-blue-200 bg-blue-50 rounded-lg hover:bg-blue-100"
                                      >
                                        Detail
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      disabled={isReadOnlyArchive}
                                      onClick={() => openEditUserModal(u)}
                                      className="px-2.5 py-1.5 text-xs font-semibold text-amber-800 border border-amber-300 bg-amber-50 rounded-lg hover:bg-amber-100 disabled:opacity-50"
                                    >
                                      Edit
                                    </button>
                                    <button
                                      type="button"
                                      disabled={isReadOnlyArchive}
                                      onClick={() =>
                                        setConfirmDialog({
                                          title: 'Reset Kata Sandi Akun',
                                          message: `Reset kata sandi ${u.name} (${u.email}) ke kata sandi default (${DEFAULT_TEMP_PASSWORD})?`,
                                          confirmLabel: 'Ya, Reset Sandi',
                                          tone: 'warning',
                                          onConfirm: async () => {
                                            const res = await resetUserPassword(u.id);
                                            setFeedback({ ok: res.ok, message: res.message });
                                          },
                                        })
                                      }
                                      className="px-2.5 py-1.5 text-xs font-semibold text-amber-800 border border-amber-300 bg-amber-50 rounded-lg hover:bg-amber-100 disabled:opacity-50"
                                    >
                                      Reset Sandi
                                    </button>
                                    {u.status === 'active' ? (
                                      <button
                                        type="button"
                                        disabled={isReadOnlyArchive || u.id === currentUser?.id}
                                        onClick={() =>
                                          setConfirmDialog({
                                            title: 'Bekukan Akun Pengguna',
                                            message: `Bekukan akses masuk akun ${u.name} (${u.email})?`,
                                            confirmLabel: 'Ya, Bekukan Akun',
                                            tone: 'warning',
                                            withReason: true,
                                            defaultReason: 'Dibekukan oleh Super Admin',
                                            onConfirm: async (reason) => {
                                              const res = await updateUserAccountStatus(
                                                u.id,
                                                'locked',
                                                reason || 'Dibekukan oleh Super Admin'
                                              );
                                              setFeedback({ ok: res.ok, message: res.message });
                                            },
                                          })
                                        }
                                        className="px-2.5 py-1.5 text-xs font-semibold text-amber-800 border border-amber-300 bg-amber-50 rounded-lg hover:bg-amber-100 disabled:opacity-50"
                                      >
                                        Bekukan
                                      </button>
                                    ) : (
                                      <button
                                        type="button"
                                        disabled={isReadOnlyArchive}
                                        onClick={async () => {
                                          const res = await updateUserAccountStatus(
                                            u.id,
                                            'active',
                                            'Diaktifkan kembali oleh Super Admin'
                                          );
                                          setFeedback({ ok: res.ok, message: res.message });
                                        }}
                                        className="px-2.5 py-1.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg disabled:opacity-50"
                                      >
                                        Aktifkan
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      disabled={isReadOnlyArchive || u.id === currentUser?.id}
                                      onClick={() => setDeletingUser(u)}
                                      className="px-2.5 py-1.5 text-xs font-semibold text-red-700 border border-red-200 bg-red-50 rounded-lg hover:bg-red-100 disabled:opacity-50"
                                    >
                                      Hapus
                                    </button>
                                  </div>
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
          </div>
        </div>
      )}

      {/* 3. LOKASI & PENEMPATAN */}
      {activeTab === 'penempatan' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h1 className="text-xl font-bold text-slate-900">
                Tempat Praktik &amp; Penempatan Siswa
              </h1>
              <p className="text-sm text-slate-600 mt-0.5">
                Atur koordinat geofence tempat praktik dan terbitkan jadwal penempatan siswa.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={isReadOnlyArchive}
                onClick={openCreateLocationModal}
                className="px-3.5 py-2 text-xs font-semibold text-emerald-800 border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 rounded-lg disabled:opacity-50"
              >
                + Tambah Lokasi
              </button>
            </div>
          </div>

          {/* Locations */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {db.practiceLocations.map((loc) => {
              const activeCount = db.placements.filter(
                (p) => p.locationId === loc.id && p.status === 'Aktif'
              ).length;
              const pendingCount = db.placements.filter(
                (p) => p.locationId === loc.id && p.status === 'Menunggu Validasi Admin'
              ).length;
              const shiftCount = db.locationShifts.filter((s) => s.locationId === loc.id).length;
              return (
                <div
                  key={loc.id}
                  className="bg-white border border-slate-200 rounded-xl p-4 space-y-2.5 flex flex-col justify-between"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="text-sm font-semibold text-slate-900">{loc.name}</div>
                      <span className="text-[11px] font-mono font-semibold text-blue-700 whitespace-nowrap">
                        {activeCount} aktif{pendingCount > 0 ? ` · ${pendingCount} tunggu` : ''} · {shiftCount} shift
                      </span>
                    </div>
                    <div className="text-xs text-slate-600">{loc.industrySector}</div>
                    <div className="text-xs text-slate-500">{loc.address}</div>
                  </div>
                  <div className="space-y-2 pt-2 border-t border-slate-100">
                    <div className="flex justify-between text-xs font-mono tabular-nums text-slate-700">
                      <span>
                        {loc.latitude.toFixed(5)}, {loc.longitude.toFixed(5)}
                      </span>
                      <span>Radius {loc.radiusMeters}m</span>
                    </div>
                    <div className="flex items-center justify-between text-[11px] font-mono text-slate-600 bg-slate-50 rounded-lg px-2.5 py-1.5">
                      <span className="inline-flex items-center gap-1">
                        <QrCode className="w-3 h-3 text-slate-500" aria-hidden="true" />
                        QR: {loc.dynamicQrCode}
                      </span>
                      <button
                        type="button"
                        disabled={isReadOnlyArchive}
                        onClick={async () => {
                          const res = await refreshLocationQr(loc.id);
                          setFeedback({ ok: res.ok, message: res.message });
                        }}
                        className="inline-flex items-center gap-1 text-blue-700 hover:underline font-sans font-semibold disabled:opacity-50"
                      >
                        <RefreshCw className="w-3 h-3" aria-hidden="true" />
                        Perbarui QR
                      </button>
                    </div>
                    <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setDetailLocationId(loc.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-slate-700 border border-slate-300 bg-slate-50 hover:bg-slate-100 rounded-lg"
                      >
                        <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                        Detail
                      </button>
                      <button
                        type="button"
                        disabled={isReadOnlyArchive}
                        onClick={() => openEditLocationModal(loc)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-amber-800 border border-amber-300 bg-amber-50 hover:bg-amber-100 rounded-lg disabled:opacity-50"
                      >
                        <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                        Edit Lokasi
                      </button>
                      <button
                        type="button"
                        disabled={isReadOnlyArchive}
                        onClick={() => {
                          setForceDeleteLocation(false);
                          setDeletingLocation(loc);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-red-700 border border-red-200 bg-red-50 hover:bg-red-100 rounded-lg disabled:opacity-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        Hapus
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Penempatan Masal Siswa (Sistem Centang) */}
          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-4 py-3.5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div>
                <h2 className="text-sm font-bold text-slate-900 inline-flex items-center gap-1.5">
                  <CheckSquare className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                  Penempatan Masal Siswa dari Daftar Tabel (Sistem Centang)
                </h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  Centang beberapa siswa sekaligus untuk menempatkan mereka ke tempat praktik &amp; shift tujuan dalam satu kali simpan.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  aria-label="Cari siswa untuk penempatan masal"
                  value={bulkPlaceSearch}
                  onChange={(e) => setBulkPlaceSearch(e.target.value)}
                  placeholder="Cari nama / kelas siswa..."
                  className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white min-w-[180px]"
                />
                <button
                  type="button"
                  disabled={selectedBulkPlaceStudentIds.length === 0 || isReadOnlyArchive}
                  onClick={() => setBulkPlaceOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg whitespace-nowrap disabled:opacity-50"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  Tempatkan {selectedBulkPlaceStudentIds.length} Siswa Tercentang
                </button>
              </div>
            </div>
            {(() => {
              const q = bulkPlaceSearch.trim().toLowerCase();
              const toggleBulkSort = (key: string) =>
                setBulkPlaceSort((prev) =>
                  prev.key === key
                    ? { key, dir: prev.dir === 'asc' ? 'desc' : 'asc' }
                    : { key, dir: 'asc' }
                );
              const rows = db.students
                .filter((s) => {
                  if (!q) return true;
                  return (
                    s.name.toLowerCase().includes(q) ||
                    s.className.toLowerCase().includes(q) ||
                    s.nis.toLowerCase().includes(q)
                  );
                })
                .sort((a, b) => {
                  const getVal = (stu: typeof a) => {
                    const tch = db.teachers.find((t) => t.id === stu.teacherId);
                    const plc =
                      db.placements.find((p) => p.studentId === stu.id && p.status === 'Aktif') ??
                      db.placements.find((p) => p.studentId === stu.id);
                    const loc = db.practiceLocations.find((l) => l.id === plc?.locationId);
                    switch (bulkPlaceSort.key) {
                      case 'teacher':
                        return tch?.name ?? '';
                      case 'location':
                        return loc?.name ?? '';
                      case 'name':
                      default:
                        return stu.name;
                    }
                  };
                  return compareTableValues(getVal(a), getVal(b), bulkPlaceSort.dir);
                });
              return (
                <div className="overflow-x-auto max-h-72 overflow-y-auto">
                  <div className="px-4 py-1.5 border-b border-slate-100 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-mono tabular-nums text-slate-600">
                      Menampilkan {rows.length}/{db.students.length} siswa
                    </span>
                    <div className="flex items-center gap-2">
                      <select
                        aria-label="Urutkan tabel penempatan masal"
                        value={bulkPlaceSort.key}
                        onChange={(e) => setBulkPlaceSort((p) => ({ ...p, key: e.target.value }))}
                        className="px-2 py-1 text-xs border border-slate-300 rounded-lg bg-white"
                      >
                        <option value="name">Urutkan: Nama Siswa</option>
                        <option value="teacher">Urutkan: Pembimbing</option>
                        <option value="location">Urutkan: Lokasi</option>
                      </select>
                      <button
                        type="button"
                        onClick={() =>
                          setBulkPlaceSort((p) => ({
                            ...p,
                            dir: p.dir === 'asc' ? 'desc' : 'asc',
                          }))
                        }
                        className="px-2.5 py-1 text-xs font-semibold border border-slate-300 bg-white hover:bg-slate-100 rounded-lg cursor-pointer"
                      >
                        {bulkPlaceSort.dir === 'asc' ? '↑ ASC' : '↓ DESC'}
                      </button>
                    </div>
                  </div>
                  <table className="w-full text-left border-collapse">
                    <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 z-10">
                      <tr>
                        <th className="py-2.5 px-4 w-10">
                          <input
                            type="checkbox"
                            aria-label="Pilih semua siswa untuk penempatan masal"
                            disabled={isReadOnlyArchive || rows.length === 0}
                            checked={
                              rows.length > 0 &&
                              rows.every((s) => selectedBulkPlaceStudentIds.includes(s.id))
                            }
                            onChange={(e) => {
                              if (e.target.checked) {
                                setSelectedBulkPlaceStudentIds(rows.map((s) => s.id));
                              } else {
                                setSelectedBulkPlaceStudentIds([]);
                              }
                            }}
                            className="rounded border-slate-300"
                          />
                        </th>
                        <th className="py-2.5 px-2 w-10 text-center">No</th>
                        <SortableTh
                          label="Siswa & Kelas"
                          sortKey="name"
                          activeSortKey={bulkPlaceSort.key}
                          sortDir={bulkPlaceSort.dir}
                          onSort={toggleBulkSort}
                          className="py-2.5 px-3"
                        />
                        <SortableTh
                          label="Pembimbing"
                          sortKey="teacher"
                          activeSortKey={bulkPlaceSort.key}
                          sortDir={bulkPlaceSort.dir}
                          onSort={toggleBulkSort}
                          className="py-2.5 px-3"
                        />
                        <SortableTh
                          label="Lokasi & Bagian Saat Ini"
                          sortKey="location"
                          activeSortKey={bulkPlaceSort.key}
                          sortDir={bulkPlaceSort.dir}
                          onSort={toggleBulkSort}
                          className="py-2.5 px-3"
                        />
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-xs">
                      {rows.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="py-5 px-3 text-center text-slate-500">
                            Tidak ada siswa yang sesuai pencarian.
                          </td>
                        </tr>
                      ) : (
                        rows.map((stu, idx) => {
                          const tch = db.teachers.find((t) => t.id === stu.teacherId);
                          const plc =
                            db.placements.find((p) => p.studentId === stu.id && p.status === 'Aktif') ??
                            db.placements.find((p) => p.studentId === stu.id);
                          const loc = db.practiceLocations.find((l) => l.id === plc?.locationId);
                          const checked = selectedBulkPlaceStudentIds.includes(stu.id);
                          return (
                            <tr
                              key={stu.id}
                              onClick={() => {
                                if (isReadOnlyArchive) return;
                                setSelectedBulkPlaceStudentIds((prev) =>
                                  prev.includes(stu.id)
                                    ? prev.filter((id) => id !== stu.id)
                                    : [...prev, stu.id]
                                );
                              }}
                              className={`cursor-pointer ${checked ? 'bg-emerald-50/70' : 'hover:bg-slate-50'}`}
                            >
                              <td className="py-2 px-4" onClick={(e) => e.stopPropagation()}>
                                <input
                                  type="checkbox"
                                  aria-label={`Centang penempatan ${stu.name}`}
                                  disabled={isReadOnlyArchive}
                                  checked={checked}
                                  onChange={(e) => {
                                    if (e.target.checked) {
                                      setSelectedBulkPlaceStudentIds((prev) => [...prev, stu.id]);
                                    } else {
                                      setSelectedBulkPlaceStudentIds((prev) =>
                                        prev.filter((id) => id !== stu.id)
                                      );
                                    }
                                  }}
                                  className="rounded border-slate-300"
                                />
                              </td>
                              <td className="py-2 px-2 text-center font-mono tabular-nums text-slate-500">
                                {idx + 1}
                              </td>
                              <td className="py-2 px-3">
                                <StudentReadinessName
                                  name={stu.name}
                                  classNameSuffix={stu.className}
                                  status={
                                    evaluateStudentReadinessStatus({
                                      student: stu,
                                      placements: db.placements,
                                      schedules: db.schedules,
                                      today,
                                      lockState: evaluateStudentJournalAndLockoutState({
                                        studentId: stu.id,
                                        today,
                                        attendanceRecords: db.attendanceRecords,
                                        dailyJournals: db.dailyJournals,
                                        journalReviews: db.journalReviews,
                                        leaveRequests: db.leaveRequests,
                                        practiceSchedules: db.schedules,
                                        placements: db.placements,
                                        student: stu,
                                        currentLocationId: plc?.locationId ?? null,
                                        practiceLocations: db.practiceLocations,
                                      }),
                                    }).status
                                  }
                                  compact
                                />
                              </td>
                              <td className="py-2 px-3 text-slate-700">{tch?.name ?? '—'}</td>
                              <td className="py-2 px-3 text-slate-700">
                                {loc
                                  ? `${loc.name}${plc?.assignedDivision ? ` · ${plc.assignedDivision}` : ''}`
                                  : 'Belum ditempatkan'}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              );
            })()}
          </section>

          {/* Placements Table */}
          {(() => {
            const q = placementTableQuery.trim().toLowerCase();
            const togglePlcSort = (key: string) =>
              setPlacementTableSort((prev) =>
                prev.key === key
                  ? { key, dir: prev.dir === 'asc' ? 'desc' : 'asc' }
                  : { key, dir: 'asc' }
              );
            const rows = db.placements
              .filter((plc) => {
                if (!q) return true;
                const stu = db.students.find((s) => s.id === plc.studentId);
                const loc = db.practiceLocations.find((l) => l.id === plc.locationId);
                const adm = db.practiceAdmins.find((a) => a.id === plc.practiceAdminId);
                const tch = db.teachers.find((t) => t.id === plc.teacherId);
                return [
                  stu?.name,
                  stu?.nis,
                  loc?.name,
                  plc.assignedDivision,
                  adm?.name,
                  tch?.name,
                  plc.shiftName,
                  plc.status,
                ]
                  .filter(Boolean)
                  .join(' ')
                  .toLowerCase()
                  .includes(q);
              })
              .sort((a, b) => {
                const getVal = (plc: typeof a) => {
                  const stu = db.students.find((s) => s.id === plc.studentId);
                  const loc = db.practiceLocations.find((l) => l.id === plc.locationId);
                  const adm = db.practiceAdmins.find((x) => x.id === plc.practiceAdminId);
                  const tch = db.teachers.find((t) => t.id === plc.teacherId);
                  switch (placementTableSort.key) {
                    case 'location':
                      return loc?.name ?? '';
                    case 'division':
                      return plc.assignedDivision ?? '';
                    case 'admin':
                      return adm?.name ?? '';
                    case 'teacher':
                      return tch?.name ?? '';
                    case 'shift':
                      return plc.shiftName;
                    case 'status':
                      return plc.status;
                    case 'student':
                    default:
                      return stu?.name ?? '';
                  }
                };
                return compareTableValues(getVal(a), getVal(b), placementTableSort.dir);
              });
            return (
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <TableToolbar
                  searchQuery={placementTableQuery}
                  onSearchChange={setPlacementTableQuery}
                  sortKey={placementTableSort.key}
                  sortDir={placementTableSort.dir}
                  sortOptions={[
                    { key: 'student', label: 'Siswa' },
                    { key: 'location', label: 'Tempat Praktik' },
                    { key: 'division', label: 'Divisi' },
                    { key: 'admin', label: 'Mentor Industri' },
                    { key: 'teacher', label: 'Guru Pembimbing' },
                    { key: 'shift', label: 'Shift' },
                    { key: 'status', label: 'Status' },
                  ]}
                  onSortKeyChange={(key) => setPlacementTableSort((p) => ({ ...p, key }))}
                  onToggleSortDir={() =>
                    setPlacementTableSort((p) => ({
                      ...p,
                      dir: p.dir === 'asc' ? 'desc' : 'asc',
                    }))
                  }
                  filteredCount={rows.length}
                  totalCount={db.placements.length}
                  placeholder="Cari siswa, tempat praktik, mentor, guru, status..."
                  onReset={() => {
                    setPlacementTableQuery('');
                    setPlacementTableSort({ key: 'student', dir: 'asc' });
                  }}
                />
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                        <th className="py-3 px-3 w-12 text-center">No</th>
                        <SortableTh
                          label="Siswa"
                          sortKey="student"
                          activeSortKey={placementTableSort.key}
                          sortDir={placementTableSort.dir}
                          onSort={togglePlcSort}
                          className="py-3 px-4"
                        />
                        <SortableTh
                          label="Tempat Praktik"
                          sortKey="location"
                          activeSortKey={placementTableSort.key}
                          sortDir={placementTableSort.dir}
                          onSort={togglePlcSort}
                          className="py-3 px-4"
                        />
                        <SortableTh
                          label="Bagian / Divisi"
                          sortKey="division"
                          activeSortKey={placementTableSort.key}
                          sortDir={placementTableSort.dir}
                          onSort={togglePlcSort}
                          className="py-3 px-4"
                        />
                        <SortableTh
                          label="Mentor Industri"
                          sortKey="admin"
                          activeSortKey={placementTableSort.key}
                          sortDir={placementTableSort.dir}
                          onSort={togglePlcSort}
                          className="py-3 px-4"
                        />
                        <SortableTh
                          label="Guru Pembimbing"
                          sortKey="teacher"
                          activeSortKey={placementTableSort.key}
                          sortDir={placementTableSort.dir}
                          onSort={togglePlcSort}
                          className="py-3 px-4"
                        />
                        <SortableTh
                          label="Shift & Jam"
                          sortKey="shift"
                          activeSortKey={placementTableSort.key}
                          sortDir={placementTableSort.dir}
                          onSort={togglePlcSort}
                          className="py-3 px-4"
                        />
                        <SortableTh
                          label="Status"
                          sortKey="status"
                          activeSortKey={placementTableSort.key}
                          sortDir={placementTableSort.dir}
                          onSort={togglePlcSort}
                          className="py-3 px-4"
                        />
                        <th className="py-3 px-4 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {rows.length === 0 ? (
                        <tr>
                          <td colSpan={9} className="py-6 px-4 text-center text-xs text-slate-500">
                            Tidak ada data penempatan yang sesuai pencarian.
                          </td>
                        </tr>
                      ) : (
                        rows.map((plc, idx) => {
                          const stu = db.students.find((s) => s.id === plc.studentId);
                          const loc = db.practiceLocations.find((l) => l.id === plc.locationId);
                          const adm = db.practiceAdmins.find((a) => a.id === plc.practiceAdminId);
                          const tch = db.teachers.find((t) => t.id === plc.teacherId);
                          const lockState = stu
                            ? evaluateStudentJournalAndLockoutState({
                                studentId: stu.id,
                                attendanceRecords: db.attendanceRecords,
                                dailyJournals: db.dailyJournals,
                                journalReviews: db.journalReviews,
                                leaveRequests: db.leaveRequests,
                                practiceSchedules: db.schedules,
                                placements: db.placements,
                                student: stu,
                                currentLocationId: plc.locationId,
                                practiceLocations: db.practiceLocations,
                                today,
                              })
                            : null;
                          return (
                            <tr key={plc.id} className="hover:bg-slate-50">
                              <td className="py-3 px-3 text-center font-mono tabular-nums text-xs text-slate-500">
                                {idx + 1}
                              </td>
                              <td className="py-3 px-4 font-semibold text-slate-900">
                                {stu?.name}
                              </td>
                              <td className="py-3 px-4 text-xs text-slate-700">{loc?.name}</td>
                              <td className="py-3 px-4 text-xs text-slate-700">
                                {plc.assignedDivision || '—'}
                              </td>
                              <td className="py-3 px-4 text-xs text-slate-700">{adm?.name}</td>
                              <td className="py-3 px-4 text-xs text-slate-700">{tch?.name}</td>
                              <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-700">
                                {plc.shiftName} ({plc.checkInStart}–{plc.checkOutEnd})
                              </td>
                              <td className="py-3 px-4">
                                <div className="space-y-0.5">
                                  <StatusLabel value={plc.status} />
                                  {plc.status === 'Menunggu Validasi Admin' && (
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
                                <div className="inline-flex items-center justify-end gap-1.5">
                                  {plc.status === 'Menunggu Validasi Admin' && (
                                    <button
                                      type="button"
                                      disabled={isReadOnlyArchive || confirmingPlacementId === plc.id}
                                      onClick={() =>
                                        setConfirmDialog({
                                          title: 'Konfirmasi Penempatan Siswa',
                                          message: `Konfirmasi dan aktifkan penempatan ${stu?.name ?? 'siswa'} di ${loc?.name ?? plc.locationId}? (Admin lokasi: ${adm?.name ?? 'Admin Tempat Praktik'})`,
                                          confirmLabel: 'Ya, Konfirmasi & Aktifkan',
                                          tone: 'success',
                                          onConfirm: async () => {
                                            setConfirmingPlacementId(plc.id);
                                            try {
                                              const res = await validatePlacementByAdmin(
                                                plc.id,
                                                'Aktif',
                                                'Dikonfirmasi dan diaktifkan oleh Super Admin'
                                              );
                                              setFeedback({ ok: res.ok, message: res.message });
                                            } finally {
                                              setConfirmingPlacementId(null);
                                            }
                                          },
                                        })
                                      }
                                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg disabled:opacity-50 cursor-pointer"
                                    >
                                      {confirmingPlacementId === plc.id ? (
                                        <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                                      ) : (
                                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                                      )}
                                      Konfirmasi
                                    </button>
                                  )}
                                  {stu && lockState?.rawAttendanceLocked && (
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
                                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-emerald-800 border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 rounded-lg disabled:opacity-50"
                                    >
                                      <LockOpen className="w-3.5 h-3.5" aria-hidden="true" />
                                      {lockState.isUnlockedToday
                                        ? 'Terbuka'
                                        : `Buka Kunci (${lockState.remainingUnlockChances}/3)`}
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => setEditingPlacement(plc)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-amber-800 border border-amber-300 bg-amber-50 hover:bg-amber-100 rounded-lg"
                                  >
                                    <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                                    Ubah
                                  </button>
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

          <ScheduleManagerPanel
            students={db.students}
            placements={db.placements}
            schedules={db.schedules}
            locations={db.practiceLocations}
            locationShifts={db.locationShifts}
            activityLogs={db.activityLogs}
            title="Pemetaan Jadwal Bulanan & Shift Harian Seluruh Siswa HITS"
            onFeedback={setFeedback}
          />
        </div>
      )}

      {/* 3A. ABSEN TERBLOKIR & TUNDA JURNAL */}
      {activeTab === 'terblokir' && (
        <BlockedAttendancePanel
          students={db.students}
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
          roleLabel="Super Admin"
          onUnlock={(studentId, reason) => unlockStudentJournalLock(studentId, reason)}
          onNavigateToJournal={() => setActiveTab('jurnal')}
          onFeedback={setFeedback}
        />
      )}

      {/* 3B. JURNAL, ABSENSI & NILAI */}
      {activeTab === 'jurnal' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 print:hidden">
            <div>
              <h1 className="text-xl font-bold text-slate-900">
                Data Jurnal, Absensi &amp; Nilai Praktik HITS
              </h1>
              <p className="text-sm text-slate-600 mt-0.5">
                Cetak rekap jurnal, serta edit atau hapus data absensi, jurnal harian, bintang, dan skor kompetensi.
              </p>
            </div>
            <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
              <button
                type="button"
                onClick={() => setRecordSubTab('recap')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                  recordSubTab === 'recap' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                Rekap &amp; Cetak Jurnal
              </button>
              <button
                type="button"
                onClick={() => setRecordSubTab('attendance_recap')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                  recordSubTab === 'attendance_recap' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                Rekap &amp; Cetak Absen
              </button>
              <button
                type="button"
                onClick={() => setRecordSubTab('portfolio')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md ${
                  recordSubTab === 'portfolio' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                Portofolio Siswa (Cetak)
              </button>
              <button
                type="button"
                onClick={() => setRecordSubTab('journals')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                  recordSubTab === 'journals' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                <span>Edit/Hapus Jurnal &amp; ★ ({db.dailyJournals.length})</span>
                {db.dailyJournals.filter((j) => j.status === 'Submitted' || j.status === 'Reviewed by Admin').length > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800 font-mono text-[10px] font-bold">
                    {db.dailyJournals.filter((j) => j.status === 'Submitted' || j.status === 'Reviewed by Admin').length}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setRecordSubTab('attendance')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                  recordSubTab === 'attendance' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                <span>Edit/Hapus Absensi &amp; Nilai ({db.attendanceRecords.length})</span>
                {db.attendanceRecords.filter((a) => a.validationStatus === 'Menunggu validasi').length > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800 font-mono text-[10px] font-bold">
                    {db.attendanceRecords.filter((a) => a.validationStatus === 'Menunggu validasi').length}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setRecordSubTab('kalender')}
                className={`inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-md ${
                  recordSubTab === 'kalender' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                Kalender Bulanan
              </button>
            </div>
          </div>

          {recordSubTab === 'kalender' && (
            <MonthlyAttendanceCalendarPanel
              students={db.students}
              attendanceRecords={db.attendanceRecords}
              schedules={db.schedules}
              leaveRequests={db.leaveRequests}
              defaultMonth={today.slice(0, 7)}
              title="Tampilan Absen Bulanan Seluruh Siswa"
            />
          )}

          {recordSubTab === 'recap' && (
            <JournalRecapPanel
              journals={db.dailyJournals}
              reviews={db.journalReviews}
              students={db.students}
              teachers={db.teachers}
              practiceAdmins={db.practiceAdmins}
              locations={db.practiceLocations}
              placements={db.placements}
              activityLogs={db.activityLogs}
              today={today}
              title="Rekapitulasi Jurnal Harian Seluruh Siswa HITS"
              onFeedback={setFeedback}
            />
          )}

          {recordSubTab === 'attendance_recap' && (
            <AttendanceRecapPanel
              attendanceRecords={db.attendanceRecords}
              students={db.students}
              teachers={db.teachers}
              practiceAdmins={db.practiceAdmins}
              locations={db.practiceLocations}
              placements={db.placements}
              activityLogs={db.activityLogs}
              today={today}
              title="Rekapitulasi Absensi Seluruh Siswa HITS"
              onFeedback={setFeedback}
            />
          )}

          {recordSubTab === 'portfolio' && (
            <StudentPortfolioRecapPanel
              students={db.students}
              users={db.users}
              teachers={db.teachers}
              locations={db.practiceLocations}
              practiceAdmins={db.practiceAdmins}
              placements={db.placements}
              attendanceRecords={db.attendanceRecords}
              attendanceValidations={db.attendanceValidations}
              dailyJournals={db.dailyJournals}
              journalReviews={db.journalReviews}
              settings={db.settings}
              today={today}
              onFeedback={setFeedback}
            />
          )}

          {recordSubTab === 'journals' && (() => {
            const pendingCount = db.dailyJournals.filter(
              (j) => j.status === 'Submitted' || j.status === 'Reviewed by Admin'
            ).length;
            const revisionCount = db.dailyJournals.filter((j) => j.status === 'Revision Required').length;
            const doneCount = db.dailyJournals.filter((j) => j.status === 'Completed').length;
            const jq = saJournalSearch.trim().toLowerCase();
            const filteredJournals = db.dailyJournals.filter((j) => {
              if (saJournalFilter === 'pending' && j.status !== 'Submitted' && j.status !== 'Reviewed by Admin') return false;
              if (saJournalFilter === 'revision' && j.status !== 'Revision Required') return false;
              if (saJournalFilter === 'done' && j.status !== 'Completed') return false;
              if (!jq) return true;
              const stu = db.students.find((s) => s.id === j.studentId)?.name ?? '';
              const loc = db.practiceLocations.find((l) => l.id === j.locationId)?.name ?? '';
              return `${stu} ${loc} ${j.competency} ${j.activities} ${j.date}`
                .toLowerCase()
                .includes(jq);
            });
            return (
            <div className="space-y-3">
              {db.dailyJournals.length > 0 && (
                <div className="bg-white border border-slate-200 rounded-xl p-3 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(
                      [
                        { id: 'all', label: `Semua (${db.dailyJournals.length})` },
                        { id: 'pending', label: `Menunggu Validasi (${pendingCount})` },
                        { id: 'revision', label: `Perlu Revisi (${revisionCount})` },
                        { id: 'done', label: `Selesai (${doneCount})` },
                      ] as const
                    ).map((chip) => (
                      <button
                        key={chip.id}
                        type="button"
                        onClick={() => setSaJournalFilter(chip.id)}
                        className={`px-2.5 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                          saJournalFilter === chip.id
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {chip.label}
                      </button>
                    ))}
                  </div>
                  <input
                    type="search"
                    value={saJournalSearch}
                    onChange={(e) => setSaJournalSearch(e.target.value)}
                    placeholder="Cari siswa, tempat, kompetensi..."
                    aria-label="Cari jurnal di Super Admin"
                    className="w-full lg:w-64 px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                  />
                </div>
              )}
              {db.dailyJournals.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-xl p-6 text-sm text-slate-600">
                  Belum ada data jurnal harian pada sesi ini.
                </div>
              ) : filteredJournals.length === 0 ? (
                <div className="bg-white border border-dashed border-slate-300 rounded-xl p-6 text-center space-y-2">
                  <p className="text-sm font-semibold text-slate-800">Tidak ada jurnal yang cocok dengan filter.</p>
                  <button
                    type="button"
                    onClick={() => {
                      setSaJournalFilter('all');
                      setSaJournalSearch('');
                    }}
                    className="px-3 py-1.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer"
                  >
                    Reset Filter
                  </button>
                </div>
              ) : (
                filteredJournals.map((j) => {
                  const stu = db.students.find((s) => s.id === j.studentId);
                  const loc = db.practiceLocations.find((l) => l.id === j.locationId);
                  const reviews = db.journalReviews.filter((r) => r.journalId === j.id);
                  return (
                    <article
                      key={j.id}
                      className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-2.5"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <h2 className="text-sm font-semibold text-slate-900">
                            {stu?.name ?? j.studentId} · {j.competency}
                          </h2>
                          <p className="text-xs text-slate-600">
                            {loc?.name ?? j.locationId} ·{' '}
                            <span className="font-mono tabular-nums">
                              Periode 5 Hari: {j.periodStartDate || j.date} s.d.{' '}
                              {j.periodEndDate || addDaysIso(j.periodStartDate || j.date, 4)}
                            </span>
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <StatusLabel value={j.status} />
                          <button
                            type="button"
                            disabled={isReadOnlyArchive}
                            onClick={() => {
                              const adminDone = hasAdminValidatedJournal(j, reviews);
                              setValidatingJournal(j);
                              setSaValRole(adminDone ? 'guru' : 'admin_industri');
                              setSaValVerdict(adminDone ? 'Completed' : 'Reviewed');
                              setSaValStar(4);
                              setSaValComment('');
                              setSaValStarNote('');
                              setSaValInterestNote('');
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-indigo-800 border border-indigo-300 bg-indigo-50 hover:bg-indigo-100 rounded-lg disabled:opacity-50 cursor-pointer"
                          >
                            <ShieldCheck className="w-3 h-3" aria-hidden="true" />
                            Validasi Super Admin
                          </button>
                          <button
                            type="button"
                            disabled={isReadOnlyArchive}
                            onClick={() => setEditingJournal(j)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-amber-800 border border-amber-300 bg-amber-50 hover:bg-amber-100 rounded-lg disabled:opacity-50"
                          >
                            <Edit3 className="w-3 h-3" aria-hidden="true" />
                            Edit Jurnal
                          </button>
                          <button
                            type="button"
                            disabled={isReadOnlyArchive}
                            onClick={() =>
                              setConfirmDialog({
                                title: 'Hapus Jurnal Harian',
                                message: `Hapus jurnal harian tanggal ${j.date} milik ${stu?.name ?? j.studentId}?`,
                                confirmLabel: 'Ya, Hapus Jurnal',
                                tone: 'danger',
                                withReason: true,
                                defaultReason: 'Dihapus oleh Super Admin',
                                onConfirm: async (reason) => {
                                  const res = await deleteDailyJournalRecord(
                                    j.id,
                                    reason || 'Dihapus oleh Super Admin'
                                  );
                                  setFeedback({ ok: res.ok, message: res.message });
                                },
                              })
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-red-700 border border-red-200 bg-red-50 hover:bg-red-100 rounded-lg disabled:opacity-50"
                          >
                            <Trash2 className="w-3 h-3" aria-hidden="true" />
                            Hapus Jurnal
                          </button>
                        </div>
                      </div>
                      <p className="text-xs text-slate-700">{j.activities}</p>
                      {reviews.length > 0 && (
                        <div className="pt-2 border-t border-slate-100 space-y-1.5">
                          {reviews.map((r) => {
                            const info = parseJournalValidatorInfo(r);
                            return (
                              <div
                                key={r.id}
                                className="flex flex-wrap items-start justify-between gap-2 text-xs text-slate-700"
                              >
                                <div className="space-y-0.5">
                                  <div>
                                    <strong className="font-semibold text-slate-900">
                                      {info.displayLabel}:
                                    </strong>{' '}
                                    {info.cleanComment || '-'}{' '}
                                    <span className="font-mono text-amber-700">({r.starRating}★)</span>
                                  </div>
                                  {info.interestNote && (
                                    <div className="text-[11px] font-medium text-indigo-800 bg-indigo-50 border border-indigo-200 rounded px-2 py-0.5 inline-block">
                                      Kepentingan Super Admin: {info.interestNote}
                                    </div>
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
                                        message: `Hapus ulasan dan tanda bintang dari ${info.displayLabel}?`,
                                        confirmLabel: 'Ya, Hapus Nilai',
                                        tone: 'danger',
                                        withReason: true,
                                        defaultReason: 'Dihapus oleh Super Admin',
                                        onConfirm: async (reason) => {
                                          const res = await deleteJournalReview(
                                            r.id,
                                            reason || 'Dihapus oleh Super Admin'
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
                    </article>
                  );
                })
              )}
            </div>
            );
          })()}

          {recordSubTab === 'attendance' && (() => {
            const q = attTableQuery.trim().toLowerCase();
            const toggleAttSort = (key: string) =>
              setAttTableSort((prev) =>
                prev.key === key
                  ? { key, dir: prev.dir === 'asc' ? 'desc' : 'asc' }
                  : { key, dir: 'asc' }
              );
            const rows = db.attendanceRecords
              .filter((att) => {
                if (saAttValFilter === 'pending' && att.validationStatus !== 'Menunggu validasi' && att.validationStatus !== 'Menunggu tindak lanjut guru') return false;
                if (saAttValFilter === 'valid' && att.validationStatus !== 'Valid') return false;
                if (saAttValFilter === 'rejected' && att.validationStatus !== 'Ditolak') return false;
                if (!q) return true;
                const stu = db.students.find((s) => s.id === att.studentId);
                const loc = db.practiceLocations.find((l) => l.id === att.locationId);
                const eff = getEffectiveAttendanceStatus(att, today);
                return [
                  att.date,
                  stu?.name,
                  stu?.nis,
                  loc?.name,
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
                  const stu = db.students.find((s) => s.id === att.studentId);
                  const loc = db.practiceLocations.find((l) => l.id === att.locationId);
                  switch (attTableSort.key) {
                    case 'student':
                      return stu?.name ?? att.studentId;
                    case 'location':
                      return loc?.name ?? att.locationId;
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
                return compareTableValues(getVal(a), getVal(b), attTableSort.dir);
              });
            return (
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-4 py-2.5 border-b border-slate-100 bg-slate-50/70 flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { id: 'all', label: `Semua (${db.attendanceRecords.length})` },
                      {
                        id: 'pending',
                        label: `Menunggu Validasi (${
                          db.attendanceRecords.filter(
                            (a) =>
                              a.validationStatus === 'Menunggu validasi' ||
                              a.validationStatus === 'Menunggu tindak lanjut guru'
                          ).length
                        })`,
                      },
                      {
                        id: 'valid',
                        label: `Valid (${
                          db.attendanceRecords.filter((a) => a.validationStatus === 'Valid').length
                        })`,
                      },
                      {
                        id: 'rejected',
                        label: `Ditolak (${
                          db.attendanceRecords.filter((a) => a.validationStatus === 'Ditolak').length
                        })`,
                      },
                    ] as const
                  ).map((chip) => (
                    <button
                      key={chip.id}
                      type="button"
                      onClick={() => setSaAttValFilter(chip.id)}
                      className={`px-2.5 py-1 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                        saAttValFilter === chip.id
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {chip.label}
                    </button>
                  ))}
                </div>
                <TableToolbar
                  searchQuery={attTableQuery}
                  onSearchChange={setAttTableQuery}
                  sortKey={attTableSort.key}
                  sortDir={attTableSort.dir}
                  sortOptions={[
                    { key: 'date', label: 'Tanggal' },
                    { key: 'student', label: 'Siswa' },
                    { key: 'location', label: 'Lokasi' },
                    { key: 'time', label: 'Check-in' },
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
                  totalCount={db.attendanceRecords.length}
                  placeholder="Cari tanggal, siswa, lokasi, status..."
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
                          label="Lokasi"
                          sortKey="location"
                          activeSortKey={attTableSort.key}
                          sortDir={attTableSort.dir}
                          onSort={toggleAttSort}
                          className="py-3 px-4"
                        />
                        <SortableTh
                          label="In / Out"
                          sortKey="time"
                          activeSortKey={attTableSort.key}
                          sortDir={attTableSort.dir}
                          onSort={toggleAttSort}
                          className="py-3 px-4"
                        />
                        <SortableTh
                          label="Status"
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
                        <th className="py-3 px-4 text-right">Edit / Hapus Data</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {rows.length === 0 ? (
                        <tr>
                          <td colSpan={8} className="py-6 px-4 text-center text-xs text-slate-500">
                            {db.attendanceRecords.length === 0
                              ? 'Belum ada data absensi pada sesi ini.'
                              : 'Tidak ada data absensi yang sesuai pencarian.'}
                          </td>
                        </tr>
                      ) : (
                        rows.map((att, idx) => {
                          const stu = db.students.find((s) => s.id === att.studentId);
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
                              <td className="py-3 px-4 font-mono tabular-nums text-xs whitespace-nowrap">
                                {att.date}
                              </td>
                              <td className="py-3 px-4 font-medium text-slate-900 whitespace-nowrap">
                                {stu?.name ?? att.studentId}
                                {att.externalTaskDetail && (
                                  <span className="block text-[11px] font-normal text-indigo-700 mt-0.5">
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
                              <td className="py-3 px-4 text-xs text-slate-600">
                                {loc?.name ?? att.locationId}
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
                                </div>
                              </td>
                              <td className="py-3 px-4 text-right whitespace-nowrap">
                                <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                                  <button
                                    type="button"
                                    disabled={isReadOnlyArchive}
                                    onClick={() => {
                                      setValidatingAtt({
                                        attendance: att,
                                        existingVal: existingVal ?? null,
                                      });
                                      setSaAttValStage(existingVal ? 'guru' : 'admin');
                                      setSaAttVerdict('Valid');
                                      setSaAttTeacherVerdict('Valid');
                                      setSaAttNotes('');
                                      setSaAttInterestNote('');
                                    }}
                                    className="px-2 py-1 text-xs font-semibold text-indigo-800 border border-indigo-300 bg-indigo-50 hover:bg-indigo-100 rounded-lg disabled:opacity-50 cursor-pointer"
                                  >
                                    Validasi
                                  </button>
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
                                        message: `Hapus catatan absensi tanggal ${att.date} untuk ${stu?.name ?? att.studentId}?`,
                                        confirmLabel: 'Ya, Hapus Absensi',
                                        tone: 'danger',
                                        withReason: true,
                                        defaultReason: 'Dihapus oleh Super Admin',
                                        onConfirm: async (reason) => {
                                          const res = await deleteAttendanceRecord(
                                            att.id,
                                            reason || 'Dihapus oleh Super Admin'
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
                                            title: 'Hapus Nilai Kompetensi',
                                            message: `Hapus nilai kompetensi tanggal ${att.date} untuk ${stu?.name ?? att.studentId}?`,
                                            confirmLabel: 'Ya, Hapus Nilai',
                                            tone: 'danger',
                                            withReason: true,
                                            defaultReason: 'Dihapus oleh Super Admin',
                                            onConfirm: async (reason) => {
                                              const res = await deleteValidationScore(
                                                existingVal.id,
                                                reason || 'Dihapus oleh Super Admin'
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
        </div>
      )}

      {/* 4. AUDIT TRAIL & LOGIN HISTORY */}
      {activeTab === 'audit' && (
        <SuperAdminAuditTab
          activityLogs={db.activityLogs}
          loginLogs={db.loginLogs}
          today={today}
          onFeedback={setFeedback}
        />
      )}

      {/* 5. PENGATURAN SISTEM & BACKUP */}
      {activeTab === 'settings' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h1 className="text-xl font-bold text-slate-900">
                Konfigurasi Sistem &amp; Backup Tahun Ajaran
              </h1>
              <p className="text-sm text-slate-600 mt-0.5">
                Atur ambang batas keterlambatan, rumus kehadiran, warning otomatis, serta arsip kontrol data per tahun ajaran.
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() =>
                  setConfirmDialog({
                    title: 'Reset Seluruh Data ke Kondisi Demo Awal',
                    message:
                      'Sistem akan menyimpan AUTO-BACKUP penuh secara otomatis ke Daftar Arsip Sesi Tersimpan sebelum mereset. Seluruh data akun tambahan, absensi baru, dan jurnal uji coba akan dikembalikan ke data awal sistem.',
                    confirmLabel: 'Ya, Backup & Reset Data Demo',
                    tone: 'danger',
                    requiredConfirmText: 'RESET',
                    onConfirm: async () => {
                      const res = await resetDemoDatabase('RESET');
                      setFeedback({ ok: res.ok, message: res.message });
                    },
                  })
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-red-700 hover:bg-red-800 rounded-lg"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                Reset Data Demo
              </button>
            </div>
          </div>

          <AcademicYearBackupPanel onFeedback={setFeedback} />

          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label htmlFor="st-grace" className="block text-xs font-semibold text-slate-700 mb-1">
                  Toleransi Terlambat (Menit)
                </label>
                <input
                  id="st-grace"
                  type="number"
                  value={draftSettings.lateGraceMinutes}
                  onChange={(e) =>
                    setDraftSettings((s) => ({
                      ...s,
                      lateGraceMinutes: Number(e.target.value),
                    }))
                  }
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label htmlFor="st-late-rep" className="block text-xs font-semibold text-slate-700 mb-1">
                  Ambang Warning Terlambat (Kali)
                </label>
                <input
                  id="st-late-rep"
                  type="number"
                  value={draftSettings.lateRepeatThreshold}
                  onChange={(e) =>
                    setDraftSettings((s) => ({
                      ...s,
                      lateRepeatThreshold: Number(e.target.value),
                    }))
                  }
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label htmlFor="st-alpa" className="block text-xs font-semibold text-slate-700 mb-1">
                  Ambang Alpa Berturut-turut (Hari)
                </label>
                <input
                  id="st-alpa"
                  type="number"
                  value={draftSettings.consecutiveAlpaThreshold}
                  onChange={(e) =>
                    setDraftSettings((s) => ({
                      ...s,
                      consecutiveAlpaThreshold: Number(e.target.value),
                    }))
                  }
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100 text-sm">
              {[
                {
                  key: 'countLateAsPresent',
                  label: 'Hitung status Terlambat sebagai Hadir dalam persentase',
                },
                {
                  key: 'excludeExcusedFromDenominator',
                  label: 'Keluarkan Izin & Sakit dari pembagi kehadiran efektif',
                },
                {
                  key: 'requireDynamicQr',
                  label: 'Wajibkan token QR Dinamis lokasi saat Check-in GPS',
                },
                {
                  key: 'allowParentSickNote',
                  label: 'Izinkan surat keterangan orang tua untuk sakit mendadak',
                },
              ].map((opt) => {
                const k = opt.key as keyof SystemSettings;
                return (
                  <label
                    key={opt.key}
                    className="flex items-center gap-2.5 p-3 border border-slate-200 rounded-lg cursor-pointer hover:bg-slate-50"
                  >
                    <input
                      type="checkbox"
                      checked={Boolean(draftSettings[k])}
                      onChange={(e) =>
                        setDraftSettings((s) => ({
                          ...s,
                          [k]: e.target.checked,
                        }))
                      }
                      className="w-4 h-4 accent-blue-700"
                    />
                    <span className="text-xs font-medium text-slate-800">{opt.label}</span>
                  </label>
                );
              })}
            </div>

            <button
              type="button"
              onClick={async () => {
                const res = await updateSystemSettings(
                  draftSettings,
                  'Pembaruan kebijakan sistem oleh Super Admin'
                );
                setFeedback({ ok: res.ok, message: res.message });
              }}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg"
            >
              Simpan Konfigurasi Sistem
            </button>
          </div>
        </div>
      )}

      {activeTab === 'cari_siswa' && (
        <StudentSearchDetailPanel
          key={focusedSearchStudentId ?? 'superadmin-search'}
          db={db}
          students={db.students}
          today={today}
          initialStudentId={focusedSearchStudentId}
          heading="Pencarian & Detail Lengkap Siswa (Seluruh Sekolah)"
          subheading="Cari siswa berdasarkan Nama, NIS (kunci unik), Kelas, Jurusan, Tempat Praktik, atau Guru Pembimbing."
          canEditUser
          onEditUser={openEditUserModal}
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
            <h1 className="text-xl font-bold text-slate-900">Portofolio Seluruh Siswa</h1>
            <p className="text-sm text-slate-600 mt-0.5">
              Pantau, cetak, atau unduh portofolio PKL lengkap beserta riwayat kehadiran, jurnal, dan penilaian seluruh siswa Program HITS.
            </p>
          </div>
          <StudentPortfolioRecapPanel
            students={db.students}
            users={db.users}
            teachers={db.teachers}
            locations={db.practiceLocations}
            practiceAdmins={db.practiceAdmins}
            placements={db.placements}
            attendanceRecords={db.attendanceRecords}
            attendanceValidations={db.attendanceValidations}
            dailyJournals={db.dailyJournals}
            journalReviews={db.journalReviews}
            settings={db.settings}
            today={today}
            onFeedback={setFeedback}
          />
        </div>
      )}

      {activeTab === 'panduan' && (
        <RoleTutorialAndMindMapPage
          defaultRole="super_admin"
          activeUserRole={currentUser?.role}
          onNavigateTab={setActiveTab}
        />
      )}

      {/* Modal: Tambah / Edit Lokasi */}
      <Modal
        open={locModalOpen}
        onClose={() => {
          setLocModalOpen(false);
          setEditingLocation(null);
        }}
        title={editingLocation ? `Edit Tempat Praktik: ${editingLocation.name}` : 'Tambah Lokasi Praktik Baru'}
        subtitle="Atur nama tempat praktik, bidang industri, alamat, koordinat GPS geofence, dan radius presensi."
      >
        <form onSubmit={handleSaveLocation} className="space-y-4">
          <GoogleMapsLinkImporter
            key={editingLocation?.id ?? 'new-loc'}
            initialUrl={locGoogleViewUrl}
            existingPhotos={locGooglePhotos}
            existingSyncedAt={locGoogleSyncedAt}
            onResolveUrl={resolveGoogleMapsLink}
            onApply={(data) => applyGoogleMapsData(data)}
          />
          <div>
            <label htmlFor="loc-name" className="block text-xs font-semibold text-slate-700 mb-1">
              Nama Perusahaan / Tempat Praktik
            </label>
            <input
              id="loc-name"
              type="text"
              required
              value={locName}
              onChange={(e) => setLocName(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="loc-sec" className="block text-xs font-semibold text-slate-700 mb-1">
                Bidang Industri / Sektor
              </label>
              <input
                id="loc-sec"
                type="text"
                value={locSector}
                onChange={(e) => setLocSector(e.target.value)}
                placeholder="Perhotelan & Resort / Hospitality / Kuliner"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label htmlFor="loc-rad" className="block text-xs font-semibold text-slate-700 mb-1">
                Radius Presensi (Maks. 250 m)
              </label>
              <input
                id="loc-rad"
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
          <div>
            <label htmlFor="loc-addr" className="block text-xs font-semibold text-slate-700 mb-1">
              Alamat Lengkap
            </label>
            <input
              id="loc-addr"
              type="text"
              required
              value={locAddress}
              onChange={(e) => setLocAddress(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <LocationCoordinatePickerMap
            latitude={Number(locLat)}
            longitude={Number(locLng)}
            radiusMeters={Number(locRadius)}
            locationName={locName || editingLocation?.name || 'Tempat Praktik'}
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
          <details className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-3" open={!editingLocation}>
            <summary className="text-xs font-semibold text-slate-700 cursor-pointer select-none">
              Input Manual Koordinat, Link Google &amp; Ringkasan Review
            </summary>
            <div className="space-y-3 pt-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700">Titik Lokasi GPS</span>
                <button
                  type="button"
                  onClick={handleFillLocationGps}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline cursor-pointer"
                >
                  <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                  Ambil GPS Perangkat
                </button>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="loc-lat" className="block text-xs font-semibold text-slate-700 mb-1">
                    Latitude
                  </label>
                  <input
                    id="loc-lat"
                    type="text"
                    required
                    value={locLat}
                    onChange={(e) => setLocLat(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label htmlFor="loc-lng" className="block text-xs font-semibold text-slate-700 mb-1">
                    Longitude
                  </label>
                  <input
                    id="loc-lng"
                    type="text"
                    required
                    value={locLng}
                    onChange={(e) => setLocLng(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-lg"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="loc-gview" className="block text-xs font-semibold text-slate-700 mb-1">
                  Link Google View / Maps
                </label>
                <input
                  id="loc-gview"
                  type="url"
                  value={locGoogleViewUrl}
                  onChange={(e) => setLocGoogleViewUrl(e.target.value)}
                  placeholder="https://maps.google.com/?q=..."
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="loc-grating" className="block text-xs font-semibold text-slate-700 mb-1">
                    Rating Google (1.0 – 5.0)
                  </label>
                  <input
                    id="loc-grating"
                    type="number"
                    step="0.1"
                    min={1}
                    max={5}
                    value={locGoogleRating}
                    onChange={(e) => setLocGoogleRating(e.target.value)}
                    placeholder="4.8"
                    className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label htmlFor="loc-greview-count" className="block text-xs font-semibold text-slate-700 mb-1">
                    Jumlah Ulasan Google
                  </label>
                  <input
                    id="loc-greview-count"
                    type="number"
                    min={0}
                    value={locGoogleReviewCount}
                    onChange={(e) => setLocGoogleReviewCount(e.target.value)}
                    placeholder="1250"
                    className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-lg"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="loc-gsummary" className="block text-xs font-semibold text-slate-700 mb-1">
                  Ringkasan Review Google Tempat Praktik
                </label>
                <textarea
                  id="loc-gsummary"
                  rows={2}
                  value={locGoogleReviewSummary}
                  onChange={(e) => setLocGoogleReviewSummary(e.target.value)}
                  placeholder="Otomatis terisi dari link Google Maps jika tersedia."
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                />
              </div>
            </div>
          </details>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              disabled={savingLoc}
              onClick={() => {
                setLocModalOpen(false);
                setEditingLocation(null);
              }}
              className="px-4 py-2 text-xs font-semibold text-slate-700 border border-slate-300 rounded-lg disabled:opacity-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isReadOnlyArchive || savingLoc}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg disabled:opacity-50 cursor-pointer"
            >
              {savingLoc && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
              {savingLoc
                ? 'Menyimpan...'
                : editingLocation
                ? 'Simpan Perubahan Lokasi'
                : 'Simpan Lokasi Baru'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal: Konfirmasi Hapus Tempat Praktik */}
      <Modal
        open={Boolean(deletingLocation)}
        onClose={() => {
          setDeletingLocation(null);
          setForceDeleteLocation(false);
        }}
        title="Hapus Tempat Praktik"
        subtitle={deletingLocation ? `${deletingLocation.name} · ${deletingLocation.address}` : undefined}
      >
        <div className="space-y-4">
          {(() => {
            const activeAtLoc = deletingLocation
              ? db.placements.filter(
                  (p) =>
                    p.locationId === deletingLocation.id &&
                    (p.status === 'Aktif' || p.status === 'Menunggu Validasi Admin')
                ).length
              : 0;
            return (
              <>
                <p className="text-xs text-slate-700 leading-relaxed">
                  Menghapus tempat praktik akan menghapus master lokasi beserta daftar shift dan penempatan terkait. Data absensi dan jurnal historis tetap tersimpan pada arsip/audit.
                </p>
                {activeAtLoc > 0 && (
                  <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 space-y-2 text-xs text-amber-900">
                    <p className="font-semibold">
                      Peringatan: Masih terdapat {activeAtLoc} penempatan siswa aktif/menunggu validasi di lokasi ini.
                    </p>
                    <label className="flex items-start gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={forceDeleteLocation}
                        onChange={(e) => setForceDeleteLocation(e.target.checked)}
                        className="mt-0.5 rounded border-amber-400"
                      />
                      <span>
                        Saya memahami risikonya dan ingin menghapus paksa lokasi beserta penempatan aktif di dalamnya.
                      </span>
                    </label>
                  </div>
                )}
              </>
            );
          })()}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setDeletingLocation(null);
                setForceDeleteLocation(false);
              }}
              className="px-4 py-2 text-xs font-semibold text-slate-700 border border-slate-300 rounded-lg"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={isReadOnlyArchive}
              onClick={async () => {
                if (!deletingLocation) return;
                const res = await deletePracticeLocation(deletingLocation.id, {
                  force: forceDeleteLocation,
                  reason: 'Penghapusan lokasi praktik oleh Super Admin',
                });
                setFeedback({ ok: res.ok, message: res.message });
                if (res.ok) {
                  setDeletingLocation(null);
                  setForceDeleteLocation(false);
                }
              }}
              className="px-4 py-2 text-xs font-semibold text-white bg-red-700 hover:bg-red-800 rounded-lg disabled:opacity-50"
            >
              Ya, Hapus Tempat Praktik
            </button>
          </div>
        </div>
      </Modal>

      {/* Modal: Input Pengguna Baru oleh Super Admin */}
      <Modal
        open={userModalOpen}
        onClose={() => setUserModalOpen(false)}
        title="Input Data Pengguna Baru (Login Default)"
        subtitle="Tambahkan Siswa HITS, Guru Pembimbing, atau Admin Tempat Praktik langsung ke sistem dengan akun aktif."
      >
        <form onSubmit={handleCreateUser} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="nu-role" className="block text-xs font-semibold text-slate-700 mb-1">
                Peran / Role Akun
              </label>
              <select
                id="nu-role"
                value={newUserRole}
                onChange={(e) =>
                  setNewUserRole(e.target.value as 'siswa' | 'guru' | 'admin_industri')
                }
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
              >
                <option value="siswa">Siswa Program HITS</option>
                <option value="guru">Guru Pembimbing</option>
                <option value="admin_industri">Admin Tempat Praktik</option>
              </select>
            </div>
            {newUserRole === 'admin_industri' ? (
              <div>
                <span className="block text-xs font-semibold text-slate-700 mb-1">
                  Kode Unik Admin Praktik
                </span>
                <div className="w-full px-3 py-2 text-xs font-mono text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg">
                  Otomatis (adminhits0001, dst.)
                </div>
              </div>
            ) : (
              <div>
                <label htmlFor="nu-id" className="block text-xs font-semibold text-slate-700 mb-1">
                  {newUserRole === 'siswa' ? 'NIS Siswa (Kunci Unik)' : 'NIP Guru'}
                </label>
                <input
                  id="nu-id"
                  type="text"
                  required
                  value={newUserIdNo}
                  onChange={(e) => setNewUserIdNo(e.target.value)}
                  placeholder={newUserRole === 'siswa' ? '20260110' : '198801012015031001'}
                  className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
                />
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="nu-name" className="block text-xs font-semibold text-slate-700 mb-1">
                Nama Lengkap
              </label>
              <input
                id="nu-name"
                type="text"
                required
                value={newUserName}
                onChange={(e) => setNewUserName(e.target.value)}
                placeholder="Nama lengkap sesuai data sekolah/industri"
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label htmlFor="nu-email" className="block text-xs font-semibold text-slate-700 mb-1">
                Email Login
              </label>
              <input
                id="nu-email"
                type="email"
                required
                value={newUserEmail}
                onChange={(e) => setNewUserEmail(e.target.value)}
                placeholder="nama@smkhits.sch.id"
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="nu-phone" className="block text-xs font-semibold text-slate-700 mb-1">
                No. HP / Telepon Kontak
              </label>
              <input
                id="nu-phone"
                type="text"
                value={newUserPhone}
                onChange={(e) => setNewUserPhone(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label htmlFor="nu-pass" className="block text-xs font-semibold text-slate-700 mb-1">
                Password Login Default
              </label>
              <input
                id="nu-pass"
                type="text"
                value={newUserPass}
                onChange={(e) => setNewUserPass(e.target.value)}
                placeholder={DEFAULT_TEMP_PASSWORD}
                className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
              />
              {newUserPass.trim() !== '' &&
                newUserPass.trim() !== DEFAULT_TEMP_PASSWORD && (
                  <PasswordStrengthMeter password={newUserPass} />
                )}
            </div>
          </div>

          {newUserRole === 'siswa' && (
            <div className="space-y-3 pt-2 border-t border-slate-100">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="nu-cls" className="block text-xs font-semibold text-slate-700 mb-1">
                    Kelas
                  </label>
                  <select
                    id="nu-cls"
                    value={newStuClass}
                    onChange={(e) => setNewStuClass(e.target.value as StudentClassLevel)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                  >
                    {STUDENT_CLASS_LEVELS.map((lvl) => (
                      <option key={lvl} value={lvl}>
                        Kelas {lvl}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="nu-major" className="block text-xs font-semibold text-slate-700 mb-1">
                    Jurusan
                  </label>
                  <select
                    id="nu-major"
                    value={newStuMajor}
                    onChange={(e) => setNewStuMajor(e.target.value as StudentMajorGroup)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                  >
                    {STUDENT_MAJOR_GROUPS.map((grp) => (
                      <option key={grp} value={grp}>
                        {grp}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="nu-tch" className="block text-xs font-semibold text-slate-700 mb-1">
                    Guru Pembimbing
                  </label>
                  <select
                    id="nu-tch"
                    value={newStuTeacherId}
                    onChange={(e) => setNewStuTeacherId(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                  >
                    {db.teachers.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          )}

          {newUserRole === 'guru' && (
            <div className="pt-2 border-t border-slate-100">
              <label htmlFor="nu-dept" className="block text-xs font-semibold text-slate-700 mb-1">
                Bidang / Mata Pelajaran
              </label>
              <input
                id="nu-dept"
                type="text"
                value={newTeacherDept}
                onChange={(e) => setNewTeacherDept(e.target.value)}
                placeholder="Perhotelan / Bahasa Inggris / Informatika"
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
            </div>
          )}

          {newUserRole === 'admin_industri' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100">
              <div>
                <label htmlFor="nu-loc" className="block text-xs font-semibold text-slate-700 mb-1">
                  Tempat Praktik Terdaftar
                </label>
                <select
                  id="nu-loc"
                  value={newAdminLocId}
                  onChange={(e) => setNewAdminLocId(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                >
                  {db.practiceLocations.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="nu-pos" className="block text-xs font-semibold text-slate-700 mb-1">
                  Jabatan di Tempat Praktik
                </label>
                <input
                  id="nu-pos"
                  type="text"
                  value={newAdminPos}
                  onChange={(e) => setNewAdminPos(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setUserModalOpen(false)}
              className="px-4 py-2 text-xs font-semibold text-slate-700 border border-slate-300 rounded-lg"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg"
            >
              Simpan &amp; Buat Akun Aktif
            </button>
          </div>
        </form>
      </Modal>

      <PlacementEditModal
        open={Boolean(editingPlacement)}
        onClose={() => setEditingPlacement(null)}
        initialPlacement={editingPlacement}
        onFeedback={setFeedback}
      />

      {/* Modal: Impor Masal Siswa / Pengguna (Excel & CSV) */}
      <Modal
        open={bulkModalOpen}
        onClose={() => setBulkModalOpen(false)}
        title="Input Siswa & Pengguna Masal (Excel / CSV)"
        subtitle="Unggah file Excel (.xlsx / .xls / .csv) sesuai template, atau tempel daftar baris dengan format: role, nama, email, nis_atau_nip, no_hp, kelas_atau_lokasi, password_opsional, nik_siswa_opsional."
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleBulkCreate} className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 bg-emerald-50/70 border border-emerald-200 rounded-lg px-3 py-2.5 text-xs text-slate-700">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  downloadBulkStudentsTemplateExcel();
                  setFeedback({
                    ok: true,
                    message: 'Template Excel impor siswa masal (.xlsx) berhasil diunduh.',
                  });
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-emerald-900 bg-white border border-emerald-300 hover:bg-emerald-100 rounded-lg cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                Unduh Template Excel (.xlsx)
              </button>
              <label
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg ${
                  bulkParsing ? 'opacity-60 cursor-wait' : 'cursor-pointer'
                }`}
              >
                {bulkParsing ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                {bulkParsing ? 'Membaca Excel...' : 'Pilih File Excel / CSV'}
                <input
                  type="file"
                  accept=".xlsx,.xls,.csv,.txt"
                  disabled={bulkParsing}
                  onChange={(e) => void handleBulkExcelUpload(e)}
                  className="sr-only"
                />
              </label>
            </div>
            <button
              type="button"
              onClick={() => {
                setBulkFileName('');
                setBulkCsvText(
                  'Role,Nama,Email,Identitas,Telepon,Kelas/Bidang/Lokasi,Password\nsiswa,Kadek Putra,kadek.putra@smkhits.sch.id,20260901,08123456001,XII P1,\nguru,Ni Luh Sari,sari.guru@smkhits.sch.id,199004122020122003,08123456002,Perhotelan (HITS),\nadmin_industri,I Wayan Budi,budi.hotel@thelovina.com,,08123456003,loc-1,'
                );
              }}
              className="text-xs font-semibold text-blue-700 hover:underline cursor-pointer"
            >
              Isi Contoh CSV
            </button>
          </div>
          {bulkFileName && (
            <p className="text-xs text-emerald-800 font-medium bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-1.5">
              File siap diimpor: <span className="font-mono font-semibold">{bulkFileName}</span>
            </p>
          )}
          <div>
            <label htmlFor="bulk-pass" className="block text-xs font-semibold text-slate-700 mb-1">
              Password Default Seluruh Akun Baru
            </label>
            <input
              id="bulk-pass"
              type="text"
              value={bulkDefaultPass}
              onChange={(e) => setBulkDefaultPass(e.target.value)}
              placeholder={DEFAULT_TEMP_PASSWORD}
              className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
            />
            {bulkDefaultPass.trim() !== '' &&
              bulkDefaultPass.trim() !== DEFAULT_TEMP_PASSWORD && (
                <PasswordStrengthMeter password={bulkDefaultPass} />
              )}
          </div>
          <div>
            <label htmlFor="bulk-raw" className="block text-xs font-semibold text-slate-700 mb-1">
              Pratinjau / Daftar Data Pengguna (CSV / Hasil Baca Excel)
            </label>
            <textarea
              id="bulk-raw"
              rows={6}
              required
              value={bulkCsvText}
              onChange={(e) => setBulkCsvText(e.target.value)}
              placeholder="Unggah file Excel di atas atau ketik contoh:&#10;siswa,Putu Ayu,ayu@smkhits.sch.id,20260201,0812345678,XI Perhotelan 1,,5108010101080002"
              className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              disabled={bulkSubmitting}
              onClick={() => setBulkModalOpen(false)}
              className="px-4 py-2 text-xs font-semibold text-slate-700 border border-slate-300 rounded-lg disabled:opacity-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isReadOnlyArchive || bulkSubmitting || bulkParsing}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg disabled:opacity-50 cursor-pointer"
            >
              {bulkSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
              {bulkSubmitting ? 'Mengimpor Akun...' : 'Daftarkan Semua Akun'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal: Edit Akun Pengguna */}
      <Modal
        open={Boolean(editingUser)}
        onClose={() => setEditingUser(null)}
        title={`Edit Akun Pengguna (${editingUser?.role ?? ''})`}
        subtitle="Perbarui identitas, email, kontak, pembimbing siswa, atau lokasi admin industri."
      >
        <form onSubmit={handleSaveEditUser} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="eu-name" className="block text-xs font-semibold text-slate-700 mb-1">
                Nama Lengkap
              </label>
              <input
                id="eu-name"
                type="text"
                required
                value={editUserName}
                onChange={(e) => setEditUserName(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label htmlFor="eu-id" className="block text-xs font-semibold text-slate-700 mb-1">
                {editingUser?.role === 'siswa'
                  ? 'NIS (Kunci Unik Siswa)'
                  : editingUser?.role === 'admin_industri'
                  ? 'Kode Unik Admin (Otomatis)'
                  : 'NIP Guru'}
              </label>
              <input
                id="eu-id"
                type="text"
                required
                readOnly={editingUser?.role === 'admin_industri'}
                value={editUserIdNo}
                onChange={(e) => setEditUserIdNo(e.target.value)}
                className={`w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg ${
                  editingUser?.role === 'admin_industri' ? 'bg-slate-100 text-slate-600' : ''
                }`}
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="eu-email" className="block text-xs font-semibold text-slate-700 mb-1">
                Email Login
              </label>
              <input
                id="eu-email"
                type="email"
                required
                value={editUserEmail}
                onChange={(e) => setEditUserEmail(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label htmlFor="eu-phone" className="block text-xs font-semibold text-slate-700 mb-1">
                No. HP
              </label>
              <input
                id="eu-phone"
                type="text"
                value={editUserPhone}
                onChange={(e) => setEditUserPhone(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
              />
            </div>
          </div>
          <div>
            <label htmlFor="eu-new-pw" className="block text-xs font-semibold text-slate-700 mb-1">
              Kata Sandi Baru (Opsional — min. 8 karakter, huruf besar, kecil &amp; angka)
            </label>
            <input
              id="eu-new-pw"
              type="password"
              minLength={8}
              value={editUserNewPassword}
              onChange={(e) => setEditUserNewPassword(e.target.value)}
              placeholder="Kosongkan jika tidak ingin mengubah kata sandi"
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
            />
            {editUserNewPassword.trim() !== '' && (
              <PasswordStrengthMeter password={editUserNewPassword} />
            )}
          </div>
          {editingUser?.role === 'siswa' && (
            <div className="space-y-3 pt-2 border-t border-slate-100">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="eu-cls" className="block text-xs font-semibold text-slate-700 mb-1">
                    Kelas
                  </label>
                  <select
                    id="eu-cls"
                    value={editStuClass}
                    onChange={(e) => setEditStuClass(e.target.value as StudentClassLevel)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                  >
                    {STUDENT_CLASS_LEVELS.map((lvl) => (
                      <option key={lvl} value={lvl}>
                        Kelas {lvl}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="eu-major" className="block text-xs font-semibold text-slate-700 mb-1">
                    Jurusan
                  </label>
                  <select
                    id="eu-major"
                    value={editStuMajor}
                    onChange={(e) => setEditStuMajor(e.target.value as StudentMajorGroup)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                  >
                    {STUDENT_MAJOR_GROUPS.map((grp) => (
                      <option key={grp} value={grp}>
                        {grp}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="eu-tch" className="block text-xs font-semibold text-slate-700 mb-1">
                    Guru Pembimbing
                  </label>
                  <select
                    id="eu-tch"
                    value={editStuTeacherId}
                    onChange={(e) => setEditStuTeacherId(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="">Belum ditetapkan</option>
                    {db.teachers.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          )}
          {editingUser?.role === 'guru' && (
            <div className="pt-2 border-t border-slate-100">
              <label htmlFor="eu-dept" className="block text-xs font-semibold text-slate-700 mb-1">
                Bidang / Mata Pelajaran
              </label>
              <input
                id="eu-dept"
                type="text"
                value={editTeacherDept}
                onChange={(e) => setEditTeacherDept(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
            </div>
          )}
          {editingUser?.role === 'admin_industri' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100">
              <div>
                <label htmlFor="eu-loc" className="block text-xs font-semibold text-slate-700 mb-1">
                  Tempat Praktik
                </label>
                <select
                  id="eu-loc"
                  value={editAdminLocId}
                  onChange={(e) => setEditAdminLocId(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                >
                  {db.practiceLocations.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="eu-pos" className="block text-xs font-semibold text-slate-700 mb-1">
                  Jabatan
                </label>
                <input
                  id="eu-pos"
                  type="text"
                  value={editAdminPos}
                  onChange={(e) => setEditAdminPos(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
              </div>
            </div>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              disabled={savingEditUser}
              onClick={() => setEditingUser(null)}
              className="px-4 py-2 text-xs font-semibold text-slate-700 border border-slate-300 rounded-lg disabled:opacity-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isReadOnlyArchive || savingEditUser}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg disabled:opacity-50 cursor-pointer"
            >
              {savingEditUser && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
              {savingEditUser ? 'Menyimpan...' : 'Simpan Perubahan Akun'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal: Konfirmasi Hapus Akun */}
      <Modal
        open={Boolean(deletingUser)}
        onClose={() => setDeletingUser(null)}
        title="Hapus Akun Pengguna Secara Permanen"
        subtitle={deletingUser ? `${deletingUser.name} (${deletingUser.email})` : undefined}
      >
        <div className="space-y-4">
          <p className="text-xs text-slate-700 leading-relaxed">
            Menghapus akun akan mencabut akses login dan membersihkan profil peran terkait secara permanen. Tindakan ini dicatat di Audit Trail.
          </p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setDeletingUser(null)}
              className="px-4 py-2 text-xs font-semibold text-slate-700 border border-slate-300 rounded-lg"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={isReadOnlyArchive}
              onClick={async () => {
                if (!deletingUser) return;
                const res = await deleteUserBySuperAdmin(
                  deletingUser.id,
                  'Penghapusan akun oleh Super Admin'
                );
                setFeedback({ ok: res.ok, message: res.message });
                if (res.ok) setDeletingUser(null);
              }}
              className="px-4 py-2 text-xs font-semibold text-white bg-red-700 hover:bg-red-800 rounded-lg disabled:opacity-50"
            >
              Ya, Hapus Akun
            </button>
          </div>
        </div>
      </Modal>

      <BulkPlacementModal
        open={bulkPlaceOpen}
        onClose={() => setBulkPlaceOpen(false)}
        selectedStudents={db.students.filter((s) =>
          selectedBulkPlaceStudentIds.includes(s.id)
        )}
        onSuccess={() => setSelectedBulkPlaceStudentIds([])}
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
        requiredConfirmText={confirmDialog?.requiredConfirmText}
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
        canEdit={!isReadOnlyArchive}
        onEdit={() => {
          if (!detailLocation) return;
          const target = db.practiceLocations.find((l) => l.id === detailLocation.id);
          if (target) openEditLocationModal(target);
        }}
      />
      <UrgentNotificationModal
        autoOpen={activeTab === 'dashboard'}
        forceOpen={urgentModalOpen}
        onCloseForce={() => setUrgentModalOpen(false)}
        onNavigateTab={setActiveTab}
      />

      {/* Modal Validasi Jurnal oleh Super Admin */}
      <Modal
        open={Boolean(validatingJournal)}
        onClose={() => setValidatingJournal(null)}
        title="Validasi Jurnal oleh Super Admin"
        subtitle={
          validatingJournal
            ? `${db.students.find((s) => s.id === validatingJournal.studentId)?.name ?? validatingJournal.studentId} · ${validatingJournal.date}`
            : ''
        }
      >
        {validatingJournal && (() => {
          const jRevs = db.journalReviews.filter((r) => r.journalId === validatingJournal.id);
          const adminValidated = hasAdminValidatedJournal(validatingJournal, jRevs);
          return (
            <form
              className="space-y-3.5"
              onSubmit={async (e) => {
                e.preventDefault();
                if (saValSubmitting || saValInterestNote.trim().length < 5) return;
                setSaValSubmitting(true);
                try {
                  const res = await reviewJournal({
                    journalId: validatingJournal.id,
                    validateAsRole: saValRole,
                    verdict: saValVerdict,
                    starRating: saValStar,
                    starNote: saValStarNote.trim() || undefined,
                    comment: saValComment.trim() || 'Divalidasi oleh Super Admin.',
                    interestNote: saValInterestNote.trim(),
                  });
                  setFeedback({ ok: res.ok, message: res.message });
                  if (res.ok) setValidatingJournal(null);
                } finally {
                  setSaValSubmitting(false);
                }
              }}
            >
              <div className="p-3 rounded-lg bg-indigo-50 border border-indigo-200 text-xs text-indigo-900">
                Nama Anda akan tercatat sebagai{' '}
                <strong>
                  {currentUser?.name ?? 'Super Admin'} [Super Admin]
                </strong>{' '}
                dan catatan kepentingan ini akan tampil pada status cetak/rekap jurnal.
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Peran Validasi yang Diambil Alih
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSaValRole('admin_industri');
                      setSaValVerdict('Reviewed');
                    }}
                    className={`px-3 py-2 text-xs font-semibold rounded-lg border cursor-pointer ${
                      saValRole === 'admin_industri'
                        ? 'bg-indigo-600 text-white border-indigo-700'
                        : 'bg-white text-slate-700 border-slate-300'
                    }`}
                  >
                    Tahap 1: Admin Industri
                  </button>
                  <button
                    type="button"
                    disabled={!adminValidated}
                    onClick={() => {
                      setSaValRole('guru');
                      setSaValVerdict('Completed');
                    }}
                    className={`px-3 py-2 text-xs font-semibold rounded-lg border cursor-pointer disabled:opacity-50 ${
                      saValRole === 'guru'
                        ? 'bg-indigo-600 text-white border-indigo-700'
                        : 'bg-white text-slate-700 border-slate-300'
                    }`}
                  >
                    Tahap 2: Guru Pembimbing
                  </button>
                </div>
                {!adminValidated && (
                  <p className="text-[11px] text-amber-800 mt-1">
                    Tahap 2 (Guru) hanya aktif setelah Tahap 1 (Admin Industri) selesai divalidasi.
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="sa-jval-verdict" className="block text-xs font-semibold text-slate-700 mb-1">
                    Keputusan Validasi
                  </label>
                  <select
                    id="sa-jval-verdict"
                    value={saValVerdict}
                    onChange={(e) =>
                      setSaValVerdict(
                        e.target.value as 'Reviewed' | 'Revision Required' | 'Completed'
                      )
                    }
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="Reviewed">Disetujui Tahap 1 (Reviewed)</option>
                    <option value="Revision Required">Perlu Revisi</option>
                    <option value="Completed">Selesai / Sah (Completed)</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="sa-jval-star" className="block text-xs font-semibold text-slate-700 mb-1">
                    Penilaian Bintang (1–5)
                  </label>
                  <select
                    id="sa-jval-star"
                    value={saValStar}
                    onChange={(e) => setSaValStar(Number(e.target.value))}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                  >
                    {[5, 4, 3, 2, 1].map((n) => (
                      <option key={n} value={n}>
                        {n} Bintang ({'★'.repeat(n)})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="sa-jval-interest" className="block text-xs font-semibold text-indigo-900 mb-1">
                  Catatan Kepentingan Super Admin (Wajib min. 5 karakter)
                </label>
                <textarea
                  id="sa-jval-interest"
                  rows={2}
                  required
                  value={saValInterestNote}
                  onChange={(e) => setSaValInterestNote(e.target.value)}
                  placeholder="Mis. Admin industri berhalangan / pembukaan blokir absensi mendesak atas koordinasi sekolah"
                  className="w-full px-3 py-2 text-xs border border-indigo-300 rounded-lg bg-white"
                />
              </div>

              <div>
                <label htmlFor="sa-jval-comment" className="block text-xs font-semibold text-slate-700 mb-1">
                  Komentar Review Jurnal
                </label>
                <textarea
                  id="sa-jval-comment"
                  rows={2}
                  value={saValComment}
                  onChange={(e) => setSaValComment(e.target.value)}
                  placeholder="Ulasan singkat hasil kerja siswa..."
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                />
              </div>

              <div>
                <label htmlFor="sa-jval-starnote" className="block text-xs font-semibold text-slate-700 mb-1">
                  Catatan Bintang (Opsional)
                </label>
                <input
                  id="sa-jval-starnote"
                  type="text"
                  value={saValStarNote}
                  onChange={(e) => setSaValStarNote(e.target.value)}
                  placeholder="Mis. Laporan sangat rapi dan lengkap"
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                />
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setValidatingJournal(null)}
                  className="px-3.5 py-2 text-xs font-semibold text-slate-700 border border-slate-300 rounded-lg cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saValSubmitting || saValInterestNote.trim().length < 5}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-indigo-700 hover:bg-indigo-800 rounded-lg disabled:opacity-50 cursor-pointer"
                >
                  {saValSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
                  Simpan Validasi Super Admin
                </button>
              </div>
            </form>
          );
        })()}
      </Modal>

      {/* Modal Validasi Absensi oleh Super Admin */}
      <Modal
        open={Boolean(validatingAtt)}
        onClose={() => setValidatingAtt(null)}
        title="Validasi Absensi oleh Super Admin"
        subtitle={
          validatingAtt
            ? `${db.students.find((s) => s.id === validatingAtt.attendance.studentId)?.name ?? validatingAtt.attendance.studentId} · ${validatingAtt.attendance.date}`
            : ''
        }
      >
        {validatingAtt && (
          <form
            className="space-y-3.5"
            onSubmit={async (e) => {
              e.preventDefault();
              if (saAttSubmitting || saAttInterestNote.trim().length < 5) return;
              setSaAttSubmitting(true);
              try {
                let res;
                if (saAttValStage === 'admin') {
                  res = await validateAttendanceAndEvaluate({
                    attendanceId: validatingAtt.attendance.id,
                    checkInVerdict: saAttVerdict,
                    checkOutVerdict: validatingAtt.attendance.checkOutTime ? 'Valid' : 'Belum',
                    finalAttendanceStatus: validatingAtt.attendance.attendanceStatus,
                    activityAlignment: 'Sesuai',
                    scores: validatingAtt.existingVal?.scores ?? {
                      sikap: 4,
                      disiplin: 4,
                      keterampilan: 4,
                      inisiatif: 4,
                    },
                    notes: saAttNotes.trim() || 'Divalidasi oleh Super Admin.',
                    followUpFlag:
                      saAttVerdict === 'Tidak Valid'
                        ? 'Perlu perhatian'
                        : saAttVerdict === 'Perlu Klarifikasi'
                        ? 'Perlu bimbingan'
                        : 'Aman',
                    interestNote: saAttInterestNote.trim(),
                  });
                } else if (validatingAtt.existingVal) {
                  res = await validateAttendanceByTeacher({
                    validationId: validatingAtt.existingVal.id,
                    verdict: saAttTeacherVerdict,
                    notes: saAttNotes.trim() || 'Disahkan oleh Super Admin.',
                    interestNote: saAttInterestNote.trim(),
                  });
                } else {
                  res = { ok: false, message: 'Validasi Tahap 1 harus dilakukan terlebih dahulu.' };
                }
                setFeedback({ ok: res.ok, message: res.message });
                if (res.ok) setValidatingAtt(null);
              } finally {
                setSaAttSubmitting(false);
              }
            }}
          >
            <div className="p-3 rounded-lg bg-indigo-50 border border-indigo-200 text-xs text-indigo-900">
              Validasi dicatat atas nama{' '}
              <strong>{currentUser?.name ?? 'Super Admin'} [Super Admin]</strong> beserta
              catatan kepentingan dan audit trail.
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setSaAttValStage('admin')}
                className={`px-3 py-2 text-xs font-semibold rounded-lg border cursor-pointer ${
                  saAttValStage === 'admin'
                    ? 'bg-indigo-600 text-white border-indigo-700'
                    : 'bg-white text-slate-700 border-slate-300'
                }`}
              >
                Tahap 1: Admin Industri
              </button>
              <button
                type="button"
                disabled={!validatingAtt.existingVal}
                onClick={() => setSaAttValStage('guru')}
                className={`px-3 py-2 text-xs font-semibold rounded-lg border cursor-pointer disabled:opacity-50 ${
                  saAttValStage === 'guru'
                    ? 'bg-indigo-600 text-white border-indigo-700'
                    : 'bg-white text-slate-700 border-slate-300'
                }`}
              >
                Tahap 2: Guru Pembimbing
              </button>
            </div>

            {saAttValStage === 'admin' ? (
              <div>
                <label htmlFor="sa-aval-v" className="block text-xs font-semibold text-slate-700 mb-1">
                  Keputusan Admin Industri
                </label>
                <select
                  id="sa-aval-v"
                  value={saAttVerdict}
                  onChange={(e) =>
                    setSaAttVerdict(
                      e.target.value as 'Valid' | 'Perlu Klarifikasi' | 'Tidak Valid'
                    )
                  }
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                >
                  <option value="Valid">Valid</option>
                  <option value="Perlu Klarifikasi">Perlu Klarifikasi</option>
                  <option value="Tidak Valid">Tidak Valid</option>
                </select>
              </div>
            ) : (
              <div>
                <label htmlFor="sa-tval-v" className="block text-xs font-semibold text-slate-700 mb-1">
                  Keputusan Guru Pembimbing
                </label>
                <select
                  id="sa-tval-v"
                  value={saAttTeacherVerdict}
                  onChange={(e) =>
                    setSaAttTeacherVerdict(
                      e.target.value as 'Valid' | 'Perlu Pembinaan' | 'Ditolak'
                    )
                  }
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                >
                  <option value="Valid">Valid</option>
                  <option value="Perlu Pembinaan">Perlu Pembinaan</option>
                  <option value="Ditolak">Ditolak</option>
                </select>
              </div>
            )}

            <div>
              <label htmlFor="sa-aval-interest" className="block text-xs font-semibold text-indigo-900 mb-1">
                Catatan Kepentingan Super Admin (Wajib min. 5 karakter)
              </label>
              <textarea
                id="sa-aval-interest"
                rows={2}
                required
                value={saAttInterestNote}
                onChange={(e) => setSaAttInterestNote(e.target.value)}
                placeholder="Mis. Verifikasi langsung via telepon dengan supervisor hotel"
                className="w-full px-3 py-2 text-xs border border-indigo-300 rounded-lg bg-white"
              />
            </div>

            <div>
              <label htmlFor="sa-aval-notes" className="block text-xs font-semibold text-slate-700 mb-1">
                Catatan Validasi Tambahan
              </label>
              <input
                id="sa-aval-notes"
                type="text"
                value={saAttNotes}
                onChange={(e) => setSaAttNotes(e.target.value)}
                placeholder="Catatan singkat..."
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
              />
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setValidatingAtt(null)}
                className="px-3.5 py-2 text-xs font-semibold text-slate-700 border border-slate-300 rounded-lg cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={saAttSubmitting || saAttInterestNote.trim().length < 5}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-indigo-700 hover:bg-indigo-800 rounded-lg disabled:opacity-50 cursor-pointer"
              >
                {saAttSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
                Simpan Validasi
              </button>
            </div>
          </form>
        )}
      </Modal>
    </LayoutShell>
  );
};
