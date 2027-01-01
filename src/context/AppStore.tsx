import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import {
  getTodayIsoDate,
  type AppDatabaseState,
} from '../data/seedData';
import type {
  NamedSupervisorReminder,
  ParsedMonthlyScheduleRow,
  StudentCvProfileInput,
  UserSocialLinksInput,
} from '../domain/rules';
import type {
  AccountStatus,
  AttendanceCorrection,
  AttendanceRecord,
  AttendanceStatus,
  AttendanceValidation,
  DailyJournal,
  JournalReview,
  LeaveOrSickRequest,
  PlacementStatus,
  PracticeLocation,
  RoleCode,
  SystemSettings,
  User,
  WarningPriority,
  WarningStatus,
} from '../domain/types';
import { apiUrl } from '../lib/api';
import { auth, googleAuthProvider } from '../lib/firebase';
import { mapFirebaseClientAuthError } from '../lib/firebaseAuthErrors';
import { useOnlineStatus } from '../hooks/usePWAInstall';
import {
  buildQueuedPayloadWithRecordedTimestamp,
  clearOfflineUserCache,
  enqueueOfflineAction,
  markOfflineQueueItemError,
  readOfflineDatabaseCache,
  readOfflineQueue,
  removeOfflineQueueItem,
  saveOfflineDatabaseCache,
  type OfflineActionKind,
  type QueuedOfflineAction,
} from '../lib/offlineQueue';
import type { ResolveGoogleMapsResult } from '../components/shared/GoogleMapsLinkImporter';

export interface ActionResult {
  ok: boolean;
  message: string;
  count?: number;
  deliveredViaApi?: boolean;
  queuedOffline?: boolean;
  requiresOvertimeConfirmation?: boolean;
  overtimeMinutes?: number;
  contactReminder?: NamedSupervisorReminder;
}

export interface DemoDirectoryUser {
  id: string;
  name: string;
  email: string;
  role: RoleCode;
  department?: string | null;
  avatarUrl?: string | null;
}

const EMPTY_DB: AppDatabaseState = {
  users: [],
  students: [],
  teachers: [],
  practiceLocations: [],
  locationShifts: [],
  practiceAdmins: [],
  placements: [],
  schedules: [],
  attendanceRecords: [],
  attendanceValidations: [],
  attendanceCorrections: [],
  leaveRequests: [],
  dailyJournals: [],
  journalReviews: [],
  teacherVisits: [],
  warnings: [],
  activityLogs: [],
  loginLogs: [],
  settings: {
    lateGraceMinutes: 10,
    defaultRadiusMeters: 150,
    maxGpsAccuracyMeters: 80,
    lateRepeatThreshold: 3,
    consecutiveAlpaThreshold: 2,
    validationDelayHours: 24,
    overdueJournalDays: 2,
    countLateAsPresent: true,
    excludeExcusedFromDenominator: true,
    requireDynamicQr: true,
    allowParentSickNote: true,
  },
};

interface AppContextValue {
  db: AppDatabaseState;
  currentUser: User | null;
  demoDirectory: DemoDirectoryUser[];
  canUseSimulationMode: boolean;
  isSimulatingRole: boolean;
  simOriginSuperAdminId: string | null;
  isReadOnlyArchive: boolean;
  authLoading: boolean;
  today: string;
  isOnline: boolean;
  isUsingOfflineCache: boolean;
  offlineQueue: QueuedOfflineAction[];
  isSyncingOfflineQueue: boolean;
  isMutating: boolean;
  syncOfflineQueueNow: () => Promise<ActionResult>;
  dismissOfflineQueueItem: (itemId: string) => void;
  refreshState: () => Promise<void>;
  // Auth & Registration
  loginAsUserId: (userId: string) => Promise<ActionResult>;
  exitSimulationMode: () => Promise<ActionResult>;
  loginWithCredentials: (identifier: string, password: string) => Promise<ActionResult>;
  loginWithGoogle: () => Promise<ActionResult>;
  logout: () => Promise<void>;
  registerAccount: (input: {
    name: string;
    email: string;
    phone: string;
    password: string;
    identityNumber?: string;
    role: RoleCode;
    locationId?: string;
    className?: string;
    major?: string;
  }) => Promise<ActionResult>;

  // Student Attendance & Corrections
  performGpsCheckIn: (input: {
    studentId: string;
    lat?: number | null;
    lng?: number | null;
    accuracyMeters?: number | null;
    taskRole: string;
    qrCode?: string;
    attendanceType?: 'praktek_ditempat' | 'tugas_luar';
    externalTaskDetail?: string;
    photoProofName?: string | null;
    photoProofUrl?: string | null;
    isOfflineFallback?: boolean;
    gpsErrorFallback?: boolean;
    customTime?: string;
  }) => Promise<ActionResult>;
  performCheckOut: (
    attendanceId: string,
    customTime?: string,
    options?: { confirmOvertime?: boolean; overtimeNote?: string }
  ) => Promise<ActionResult>;
  submitAttendanceCorrection: (input: {
    attendanceId: string;
    studentId: string;
    issueType: AttendanceCorrection['issueType'];
    proposedCheckIn: string | null;
    proposedCheckOut: string | null;
    proposedStatus: AttendanceStatus;
    reason: string;
    evidenceFileName: string | null;
  }) => Promise<ActionResult>;

  // Leave / Sick
  submitLeaveOrSickRequest: (input: {
    kind: 'izin' | 'sakit';
    studentId: string;
    targetDate: string;
    durationDays: number;
    reason: string;
    letterType: LeaveOrSickRequest['letterType'];
    attachmentName: string;
    attachmentUrl?: string | null;
  }) => Promise<ActionResult>;
  reviewLeaveOrSickRequest: (
    requestId: string,
    decision: 'Approved' | 'Rejected' | 'Revision Required',
    note: string
  ) => Promise<ActionResult>;

  // Journals & Reviews
  saveDailyJournal: (input: {
    id?: string;
    studentId: string;
    date: string;
    periodStartDate?: string;
    periodEndDate?: string;
    startTime?: string;
    endTime?: string;
    competency: string;
    activities: string;
    outcomes: string;
    obstacles: string;
    solutions: string;
    reflection: string;
    documentationName: string | null;
    evidenceUrl?: string | null;
    submit: boolean;
    revisionNote?: string;
  }) => Promise<ActionResult>;
  reviewJournal: (input: {
    journalId: string;
    comment: string;
    followUpInstruction?: string;
    starRating?: number;
    starNote?: string;
    verdict: 'Reviewed' | 'Revision Required' | 'Completed';
    validateAsRole?: 'admin_industri' | 'guru';
    interestNote?: string;
  }) => Promise<ActionResult>;

  // Industry Admin Validations & Evaluations
  validateAttendanceAndEvaluate: (input: {
    attendanceId: string;
    checkInVerdict: AttendanceValidation['checkInVerdict'];
    checkOutVerdict: AttendanceValidation['checkOutVerdict'];
    finalAttendanceStatus: AttendanceStatus;
    activityAlignment: AttendanceValidation['activityAlignment'];
    scores: AttendanceValidation['scores'];
    notes: string;
    followUpFlag: AttendanceValidation['followUpFlag'];
    correctedTaskRole?: string;
    syncDivisionToPlacement?: boolean;
    interestNote?: string;
  }) => Promise<ActionResult>;
  validateAttendanceByTeacher: (input: {
    validationId: string;
    verdict: 'Valid' | 'Perlu Pembinaan' | 'Ditolak';
    notes?: string;
    interestNote?: string;
  }) => Promise<ActionResult>;
  saveTeacherVisit: (input: {
    id?: string;
    locationId: string;
    visitDate?: string;
    adminContactName: string;
    activityDescription: string;
    obstacles: string;
    specialNotes: string;
    adminInterviewSummary: string;
    attachmentName?: string | null;
    attachmentDataUrl?: string | null;
    observations: Array<{
      studentId: string;
      disciplineScore: number;
      workAttitudeEthicsScore: number;
      initiativeLearningScore: number;
      competencyPerformanceScore: number;
      note?: string | null;
    }>;
  }) => Promise<ActionResult>;
  deleteTeacherVisit: (visitId: string, reason?: string) => Promise<ActionResult>;
  reviewCorrectionRequest: (
    correctionId: string,
    decision: 'Approved' | 'Rejected',
    note: string
  ) => Promise<ActionResult>;
  refreshLocationQr: (locationId: string) => Promise<ActionResult>;

  // Warnings & Follow-up
  updateWarningStatus: (input: {
    warningId: string;
    nextStatus: WarningStatus;
    followUpNotes: string;
  }) => Promise<ActionResult>;
  respondToWarning: (warningId: string, responseText: string) => Promise<ActionResult>;
  createManualWarning: (input: {
    studentId: string;
    priority: WarningPriority;
    category: string;
    title: string;
    description: string;
  }) => Promise<ActionResult>;
  runAutoWarningScan: () => Promise<number>;

  // Super Admin Operations
  createUserBySuperAdmin: (input: {
    name: string;
    email: string;
    phone: string;
    identityNumber: string;
    nik?: string;
    role: 'siswa' | 'guru' | 'admin_industri';
    defaultPassword?: string;
    className?: string;
    major?: string;
    teacherId?: string;
    department?: string;
    locationId?: string;
    position?: string;
  }) => Promise<ActionResult>;
  updateUserAccountStatus: (
    userId: string,
    nextStatus: AccountStatus,
    reason: string,
    bindLocationId?: string
  ) => Promise<ActionResult>;
  changeUserRole: (
    userId: string,
    nextRole: RoleCode,
    reason: string
  ) => Promise<ActionResult>;
  resetUserPassword: (userId: string) => Promise<ActionResult>;
  savePracticeLocation: (
    input: Omit<PracticeLocation, 'id' | 'dynamicQrCode' | 'qrUpdatedAt'> & {
      id?: string;
    }
  ) => Promise<ActionResult>;
  resolveGoogleMapsLink: (url: string) => Promise<ResolveGoogleMapsResult>;
  deletePracticeLocation: (
    locationId: string,
    options?: { force?: boolean; reason?: string }
  ) => Promise<ActionResult>;
  saveLocationShift: (input: {
    id?: string;
    locationId: string;
    shiftName: string;
    startTime: string;
    endTime: string;
    description?: string;
  }) => Promise<ActionResult>;
  deleteLocationShift: (shiftId: string) => Promise<ActionResult>;
  savePlacement: (input: {
    id?: string;
    studentId: string;
    locationId: string;
    practiceAdminId: string;
    teacherId: string;
    startDate: string;
    endDate: string;
    shiftName: string;
    checkInStart: string;
    checkOutEnd: string;
    radiusMeters: number;
    assignedDivision?: string | null;
    status: PlacementStatus;
    reason: string;
    pullFromPrevious?: boolean;
  }) => Promise<ActionResult>;
  bulkSavePlacements: (input: {
    studentIds: string[];
    locationId: string;
    practiceAdminId?: string;
    teacherId?: string;
    startDate?: string;
    endDate?: string;
    shiftName: string;
    checkInStart: string;
    checkOutEnd: string;
    assignedDivision?: string | null;
    reason?: string;
    pullFromPrevious?: boolean;
  }) => Promise<ActionResult>;
  bulkUpdatePlacementDivisions: (
    assignments: Array<{ placementId: string; assignedDivision: string }>
  ) => Promise<ActionResult>;

  // Schedule & Shift Management
  importMonthlySchedules: (
    rows: ParsedMonthlyScheduleRow[],
    sourceFileName: string
  ) => Promise<ActionResult>;
  updateDailySchedule: (input: {
    scheduleId: string;
    shiftName: string;
    startTime: string;
    endTime: string;
    taskRole: string;
    isHoliday: boolean;
    reason: string;
  }) => Promise<ActionResult>;
  deleteDailySchedule: (scheduleId: string, reason: string) => Promise<ActionResult>;
  deleteSchedulesBulk: (input: {
    month?: string;
    studentId?: string;
    locationId?: string;
    startDate?: string;
    endDate?: string;
    reason: string;
  }) => Promise<ActionResult>;
  swapDailyShifts: (
    scheduleIdA: string,
    scheduleIdB: string,
    reason: string
  ) => Promise<ActionResult>;

  updateSystemSettings: (next: SystemSettings, reason: string) => Promise<ActionResult>;
  recordAcademicYearBackup: (input: {
    academicYear: string;
    format: 'JSON' | 'CSV';
    summaryText: string;
  }) => Promise<ActionResult>;
  sendEmailNotificationDigest: (input: {
    targetEmail?: string;
    subject: string;
    summaryLines: string[];
  }) => Promise<ActionResult>;
  updateProfileAvatar: (avatarUrl: string | null) => Promise<ActionResult>;
  updateUserSocialLinks: (input: UserSocialLinksInput) => Promise<ActionResult>;
  changeOwnPassword: (input: {
    currentPassword: string;
    newPassword: string;
    confirmPassword: string;
  }) => Promise<ActionResult>;
  updateStudentCvProfile: (input: StudentCvProfileInput) => Promise<ActionResult>;
  resetDemoDatabase: (confirmationText?: string) => Promise<ActionResult>;

  // Role Workflow & CRUD Extensions
  assignStudentTeacher: (studentId: string, teacherId?: string) => Promise<ActionResult>;
  bulkAssignStudentTeacher: (studentIds: string[], teacherId?: string) => Promise<ActionResult>;
  unlockStudentJournalLock: (studentId: string, reason?: string) => Promise<ActionResult>;
  validatePlacementByAdmin: (
    placementId: string,
    decision: 'Aktif' | 'Ditolak',
    note?: string
  ) => Promise<ActionResult>;
  updateAttendanceRecord: (input: {
    attendanceId: string;
    date: string;
    shiftName: string;
    taskRole: string;
    checkInTime: string | null;
    checkOutTime: string | null;
    attendanceStatus: AttendanceStatus;
    validationStatus: AttendanceRecord['validationStatus'];
    reason?: string;
  }) => Promise<ActionResult>;
  deleteAttendanceRecord: (attendanceId: string, reason?: string) => Promise<ActionResult>;
  manageAttendanceAndValidation: (input: {
    attendanceId?: string | null;
    studentId: string;
    date: string;
    shiftName?: string;
    taskRole?: string;
    checkInTime?: string | null;
    checkOutTime?: string | null;
    attendanceStatus: AttendanceStatus;
    validationStatus?: AttendanceRecord['validationStatus'];
    notes?: string;
    adminVerdict?: 'Valid' | 'Perlu Klarifikasi' | 'Tidak Valid';
    adminCheckOutVerdict?: 'Valid' | 'Tidak Valid' | 'Belum';
    adminNotes?: string;
    teacherVerdict?: 'Valid' | 'Perlu Pembinaan' | 'Ditolak';
    teacherNotes?: string;
    scores?: AttendanceValidation['scores'];
    applyAdminValidation?: boolean;
    applyTeacherValidation?: boolean;
  }) => Promise<ActionResult>;
  updateDailyJournalRecord: (input: {
    journalId: string;
    date: string;
    competency: string;
    activities: string;
    outcomes: string;
    obstacles: string;
    solutions: string;
    reflection: string;
    evidenceUrl?: string | null;
    status: DailyJournal['status'];
    reason?: string;
  }) => Promise<ActionResult>;
  deleteDailyJournalRecord: (journalId: string, reason?: string) => Promise<ActionResult>;
  updateValidationScore: (input: {
    validationId: string;
    checkInVerdict: AttendanceValidation['checkInVerdict'];
    checkOutVerdict: AttendanceValidation['checkOutVerdict'];
    finalAttendanceStatus: AttendanceStatus;
    activityAlignment: AttendanceValidation['activityAlignment'];
    scores: AttendanceValidation['scores'];
    notes: string;
    followUpFlag: AttendanceValidation['followUpFlag'];
    reason?: string;
  }) => Promise<ActionResult>;
  deleteValidationScore: (validationId: string, reason?: string) => Promise<ActionResult>;
  updateJournalReview: (input: {
    reviewId: string;
    comment: string;
    followUpInstruction?: string;
    starRating: number;
    starNote?: string;
    verdict: JournalReview['verdict'];
    reason?: string;
  }) => Promise<ActionResult>;
  deleteJournalReview: (reviewId: string, reason?: string) => Promise<ActionResult>;
  bulkCreateUsers: (input: {
    rawText: string;
    defaultPassword?: string;
  }) => Promise<ActionResult>;
  updateUserBySuperAdmin: (
    userId: string,
    input: {
      name: string;
      email: string;
      phone: string;
      identityNumber: string;
      nik?: string | null;
      newPassword?: string;
      className?: string;
      major?: string;
      teacherId?: string;
      department?: string;
      locationId?: string;
      position?: string;
    }
  ) => Promise<ActionResult>;
  deleteUserBySuperAdmin: (userId: string, reason?: string) => Promise<ActionResult>;
  archiveSessionAndClean: (input: {
    title: string;
    academicYear: string;
  }) => Promise<ActionResult>;
  restoreSessionBackup: (input: {
    archiveId?: string;
    snapshotData?: Record<string, unknown>;
  }) => Promise<ActionResult>;
  setActiveArchiveView: (archiveId: string | null) => Promise<ActionResult>;
  downloadUsersExport: (
    format: 'full' | 'credentials',
    roleFilter?: string
  ) => Promise<ActionResult>;
}

const AppStoreContext = createContext<AppContextValue | null>(null);

export const AppStoreProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const today = useMemo(() => getTodayIsoDate(), []);
  const [db, setDb] = useState<AppDatabaseState>(EMPTY_DB);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [demoDirectory, setDemoDirectory] = useState<DemoDirectoryUser[]>([]);
  const [simOriginSuperAdminId, setSimOriginSuperAdminId] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const isOnline = useOnlineStatus();
  const [isUsingOfflineCache, setIsUsingOfflineCache] = useState<boolean>(false);
  const [offlineQueue, setOfflineQueue] = useState<QueuedOfflineAction[]>([]);
  const [isSyncingOfflineQueue, setIsSyncingOfflineQueue] = useState<boolean>(false);
  const [mutationCount, setMutationCount] = useState<number>(0);

  const SESSION_STORAGE_KEY = 'simapraktik_session_token';
  const tokenRef = useRef<string | null>(null);
  const isFirebaseSessionRef = useRef<boolean>(false);
  const googleSignInInFlightRef = useRef<boolean>(false);
  const currentUserRef = useRef<User | null>(null);
  const syncInFlightRef = useRef<boolean>(false);
  const inFlightMutationsRef = useRef<number>(0);
  const wasOnlineRef = useRef<boolean>(isOnline);

  useEffect(() => {
    currentUserRef.current = currentUser;
  }, [currentUser]);

  const persistSessionToken = useCallback((token: string | null) => {
    tokenRef.current = token;
    try {
      if (token) {
        window.sessionStorage.setItem(SESSION_STORAGE_KEY, token);
      } else {
        window.sessionStorage.removeItem(SESSION_STORAGE_KEY);
      }
    } catch {
      // Ignore storage access restrictions
    }
  }, []);

  const canUseSimulationMode = Boolean(
    currentUser && (currentUser.role === 'super_admin' || simOriginSuperAdminId)
  );
  const isSimulatingRole = Boolean(
    currentUser && simOriginSuperAdminId && currentUser.id !== simOriginSuperAdminId
  );
  const isReadOnlyArchive = Boolean(db.activeArchive);

  const loadDemoDirectory = useCallback(async (token: string | null) => {
    if (!token) {
      setDemoDirectory([]);
      return;
    }
    try {
      const res = await fetch(apiUrl('/api/auth/demo-directory'), {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      if (!res.ok) {
        setDemoDirectory([]);
        return;
      }
      const data = await res.json();
      if (data?.ok && Array.isArray(data.directory)) {
        setDemoDirectory(data.directory);
      } else {
        setDemoDirectory([]);
      }
    } catch {
      setDemoDirectory([]);
    }
  }, []);

  const fetchAuthenticatedState = useCallback(async (token: string): Promise<boolean> => {
    try {
      const res = await fetch(apiUrl('/api/state'), {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      if (res.status === 401) {
        persistSessionToken(null);
        isFirebaseSessionRef.current = false;
        clearOfflineUserCache(currentUserRef.current?.id ?? null);
        setCurrentUser(null);
        setSimOriginSuperAdminId(null);
        setDemoDirectory([]);
        setOfflineQueue([]);
        setIsUsingOfflineCache(false);
        return false;
      }
      const data = await res.json();
      if (res.ok && data?.ok && data.state && data.user) {
        setDb(data.state);
        setCurrentUser(data.user);
        setIsUsingOfflineCache(false);
        saveOfflineDatabaseCache(data.user, data.state);
        setOfflineQueue(readOfflineQueue(data.user.id));
        const simId: string | null = data.simOriginSuperAdminId ?? null;
        setSimOriginSuperAdminId(simId);
        if (data.user.role === 'super_admin' || simId) {
          void loadDemoDirectory(token);
        } else {
          setDemoDirectory([]);
        }
        return true;
      }
      return false;
    } catch {
      const cached = readOfflineDatabaseCache(currentUserRef.current?.id ?? null);
      if (cached) {
        setDb(cached.state);
        setCurrentUser(cached.user);
        setIsUsingOfflineCache(true);
        setOfflineQueue(readOfflineQueue(cached.user.id));
        return true;
      }
      return false;
    }
  }, [loadDemoDirectory, persistSessionToken]);

  const refreshState = useCallback(async () => {
    let activeToken = tokenRef.current;
    if (isFirebaseSessionRef.current && auth.currentUser) {
      activeToken = await auth.currentUser.getIdToken();
      tokenRef.current = activeToken;
    }
    if (!activeToken) return;
    await fetchAuthenticatedState(activeToken);
  }, [fetchAuthenticatedState]);

  const exchangeFirebaseIdToken = useCallback(
    async (idToken: string): Promise<ActionResult & { networkError?: boolean }> => {
      try {
        const res = await fetch(apiUrl('/api/auth/firebase'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ idToken }),
        });
        const data = await res.json().catch(() => null);
        if (!res.ok || !data?.ok || !data.token || !data.user || !data.state) {
          return {
            ok: false,
            message:
              String(data?.message || data?.error || '').trim() ||
              'Gagal memverifikasi akun Google di server.',
          };
        }
        isFirebaseSessionRef.current = false;
        persistSessionToken(data.token);
        setDb(data.state);
        setCurrentUser(data.user);
        setIsUsingOfflineCache(false);
        saveOfflineDatabaseCache(data.user, data.state);
        setOfflineQueue(readOfflineQueue(data.user.id));
        setSimOriginSuperAdminId(null);
        if (data.user.role === 'super_admin') {
          void loadDemoDirectory(data.token);
        } else {
          setDemoDirectory([]);
        }
        return {
          ok: true,
          message: String(data.message || `Selamat datang, ${data.user.name}.`),
        };
      } catch {
        return {
          ok: false,
          networkError: true,
          message:
            'Tidak dapat menghubungi server autentikasi. Periksa koneksi internet Anda.',
        };
      }
    },
    [loadDemoDirectory, persistSessionToken]
  );

  // Listen to Firebase Google Auth state & restore server session token on reload
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (googleSignInInFlightRef.current) {
        return;
      }

      let savedToken: string | null = null;
      try {
        savedToken = window.sessionStorage.getItem(SESSION_STORAGE_KEY);
      } catch {
        savedToken = null;
      }

      if (savedToken) {
        tokenRef.current = savedToken;
        isFirebaseSessionRef.current = false;
        const restored = await fetchAuthenticatedState(savedToken);
        if (restored) {
          setAuthLoading(false);
          return;
        }
      }

      if (fbUser) {
        try {
          const idToken = await fbUser.getIdToken();
          const exchanged = await exchangeFirebaseIdToken(idToken);
          if (!exchanged.ok) {
            if (exchanged.networkError) {
              const cached = readOfflineDatabaseCache(currentUserRef.current?.id ?? null);
              if (cached) {
                setDb(cached.state);
                setCurrentUser(cached.user);
                setIsUsingOfflineCache(true);
                setOfflineQueue(readOfflineQueue(cached.user.id));
              }
            } else {
              await signOut(auth).catch(() => undefined);
              isFirebaseSessionRef.current = false;
            }
          }
        } catch {
          const cached = readOfflineDatabaseCache(currentUserRef.current?.id ?? null);
          if (cached) {
            setDb(cached.state);
            setCurrentUser(cached.user);
            setIsUsingOfflineCache(true);
            setOfflineQueue(readOfflineQueue(cached.user.id));
          }
        }
      } else if (typeof navigator !== 'undefined' && !navigator.onLine) {
        const cached = readOfflineDatabaseCache();
        if (cached) {
          setDb(cached.state);
          setCurrentUser(cached.user);
          setIsUsingOfflineCache(true);
          setOfflineQueue(readOfflineQueue(cached.user.id));
        }
      }

      setAuthLoading(false);
    });
    return () => unsub();
  }, [exchangeFirebaseIdToken, fetchAuthenticatedState]);

  // Background polling every 15s for near-realtime multi-device sync.
  // Paused automatically while a modal/dialog is open, a user is typing/selecting in a form field,
  // or a save mutation is currently in flight so edits never get reset mid-interaction.
  useEffect(() => {
    if (!currentUser) return;
    const intervalId = window.setInterval(() => {
      if (document.visibilityState !== 'visible' || !navigator.onLine) return;
      if (inFlightMutationsRef.current > 0) return;
      if (document.querySelector('[role="dialog"]')) return;
      const activeTag = document.activeElement?.tagName;
      if (activeTag === 'INPUT' || activeTag === 'SELECT' || activeTag === 'TEXTAREA') {
        return;
      }
      void refreshState();
    }, 15000);
    return () => window.clearInterval(intervalId);
  }, [currentUser, refreshState]);

  const apiAction = useCallback(
    async (
      url: string,
      method: 'POST' | 'PATCH' | 'PUT' | 'DELETE',
      body?: unknown
    ): Promise<ActionResult> => {
      let token = tokenRef.current;
      if (isFirebaseSessionRef.current && auth.currentUser) {
        token = await auth.currentUser.getIdToken();
        tokenRef.current = token;
      }
      if (!token) {
        return { ok: false, message: 'Sesi login berakhir. Silakan masuk kembali.' };
      }

      inFlightMutationsRef.current += 1;
      setMutationCount((c) => c + 1);
      try {
        const res = await fetch(apiUrl(url), {
          method,
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: body !== undefined ? JSON.stringify(body) : undefined,
        });
        const data = await res.json();
        if (data?.state) {
          setDb(data.state);
          const activeUser = data.user ?? currentUserRef.current;
          if (activeUser) {
            saveOfflineDatabaseCache(activeUser, data.state);
            setIsUsingOfflineCache(false);
          }
        }
        if (data?.user) {
          setCurrentUser(data.user);
        }
        return {
          ok: Boolean(data?.ok),
          message: String(data?.message || (res.ok ? 'Berhasil.' : 'Permintaan gagal.')),
          count: typeof data?.count === 'number' ? data.count : undefined,
          requiresOvertimeConfirmation: Boolean(data?.requiresOvertimeConfirmation),
          overtimeMinutes:
            typeof data?.overtimeMinutes === 'number' ? data.overtimeMinutes : undefined,
          contactReminder: data?.contactReminder ?? undefined,
        };
      } catch {
        return {
          ok: false,
          message: 'Gagal terhubung ke server Cloud SQL. Periksa koneksi Anda.',
        };
      } finally {
        inFlightMutationsRef.current = Math.max(0, inFlightMutationsRef.current - 1);
        setMutationCount((c) => Math.max(0, c - 1));
      }
    },
    []
  );

  const runQueueablePostAction = useCallback(
    async (
      kind: OfflineActionKind,
      label: string,
      url: string,
      payload: Record<string, unknown>
    ): Promise<ActionResult> => {
      const userId = currentUserRef.current?.id;
      const queueLocally = () => {
        if (!userId) {
          return {
            ok: false,
            message: 'Sesi pengguna tidak ditemukan untuk menyimpan antrean offline.',
          };
        }
        const { queue, item } = enqueueOfflineAction(userId, {
          kind,
          url,
          payload,
          label,
        });
        setOfflineQueue(queue);
        return {
          ok: true,
          queuedOffline: true,
          message: `Sinyal lemah/offline terdeteksi (${item.recordedTime}). ${label} tersimpan di antrean lokal perangkat dan akan dikirim otomatis saat online.`,
        };
      };

      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        return queueLocally();
      }

      let token = tokenRef.current;
      if (isFirebaseSessionRef.current && auth.currentUser) {
        try {
          token = await auth.currentUser.getIdToken();
          tokenRef.current = token;
        } catch {
          return queueLocally();
        }
      }
      if (!token) {
        return { ok: false, message: 'Sesi login berakhir. Silakan masuk kembali.' };
      }

      try {
        const res = await fetch(apiUrl(url), {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (data?.state) {
          setDb(data.state);
          const activeUser = data.user ?? currentUserRef.current;
          if (activeUser) {
            saveOfflineDatabaseCache(activeUser, data.state);
            setIsUsingOfflineCache(false);
          }
        }
        if (data?.user) {
          setCurrentUser(data.user);
        }
        return {
          ok: Boolean(data?.ok),
          message: String(data?.message || (res.ok ? 'Berhasil.' : 'Permintaan gagal.')),
          count: typeof data?.count === 'number' ? data.count : undefined,
          requiresOvertimeConfirmation: Boolean(data?.requiresOvertimeConfirmation),
          overtimeMinutes:
            typeof data?.overtimeMinutes === 'number' ? data.overtimeMinutes : undefined,
          contactReminder: data?.contactReminder ?? undefined,
        };
      } catch {
        return queueLocally();
      }
    },
    []
  );

  const syncOfflineQueueNow = useCallback(async (): Promise<ActionResult> => {
    const userId = currentUserRef.current?.id;
    if (!userId) {
      return { ok: false, message: 'Tidak ada sesi aktif untuk sinkronisasi.' };
    }
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return { ok: false, message: 'Perangkat masih offline.' };
    }
    if (syncInFlightRef.current) {
      return { ok: true, message: 'Sinkronisasi sedang berjalan.' };
    }

    const queue = readOfflineQueue(userId);
    if (queue.length === 0) {
      setOfflineQueue([]);
      return { ok: true, count: 0, message: 'Semua antrean offline sudah tersinkronisasi.' };
    }

    let token = tokenRef.current;
    if (isFirebaseSessionRef.current && auth.currentUser) {
      try {
        token = await auth.currentUser.getIdToken();
        tokenRef.current = token;
      } catch {
        return { ok: false, message: 'Gagal memperbarui token sesi saat sinkronisasi.' };
      }
    }
    if (!token) {
      return { ok: false, message: 'Silakan masuk ulang agar antrean offline dapat disinkronkan.' };
    }

    syncInFlightRef.current = true;
    setIsSyncingOfflineQueue(true);
    let syncedCount = 0;

    try {
      for (const item of queue) {
        try {
          const payload = buildQueuedPayloadWithRecordedTimestamp(item);
          const res = await fetch(apiUrl(item.url), {
            method: item.method,
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify(payload),
          });
          const data = await res.json().catch(() => null);
          if (res.ok && data?.ok) {
            removeOfflineQueueItem(userId, item.id);
            syncedCount += 1;
            if (data.state && currentUserRef.current) {
              setDb(data.state);
              saveOfflineDatabaseCache(data.user ?? currentUserRef.current, data.state);
            }
          } else if (res.status === 401) {
            markOfflineQueueItemError(userId, item.id, 'Sesi berakhir. Masuk ulang untuk kirim.');
            break;
          } else if (res.status >= 400 && res.status < 500) {
            markOfflineQueueItemError(
              userId,
              item.id,
              String(data?.message || 'Ditolak validasi server.')
            );
          } else {
            markOfflineQueueItemError(
              userId,
              item.id,
              String(data?.message || 'Server sementara sibuk.')
            );
            break;
          }
        } catch {
          markOfflineQueueItemError(userId, item.id, 'Koneksi terputus saat sinkronisasi.');
          break;
        }
      }

      const remaining = readOfflineQueue(userId);
      setOfflineQueue(remaining);
      if (syncedCount > 0) {
        void refreshState();
      }
      return {
        ok: true,
        count: syncedCount,
        message:
          remaining.length === 0
            ? `${syncedCount} data offline berhasil disinkronkan ke server.`
            : `${syncedCount} data tersinkronisasi, ${remaining.length} item masih berada di antrean.`,
      };
    } finally {
      syncInFlightRef.current = false;
      setIsSyncingOfflineQueue(false);
    }
  }, [refreshState]);

  const dismissOfflineQueueItem = useCallback((itemId: string) => {
    const userId = currentUserRef.current?.id;
    if (!userId) return;
    setOfflineQueue(removeOfflineQueueItem(userId, itemId));
  }, []);

  useEffect(() => {
    const cameBackOnline = !wasOnlineRef.current && isOnline;
    wasOnlineRef.current = isOnline;
    if (!isOnline || !currentUser || offlineQueue.length === 0) return;
    const hasPendingWithoutError = offlineQueue.some((item) => !item.lastError);
    if (cameBackOnline || hasPendingWithoutError) {
      void syncOfflineQueueNow();
    }
  }, [isOnline, currentUser, offlineQueue, syncOfflineQueueNow]);

  const loginWithCredentials = async (
    identifier: string,
    password: string
  ): Promise<ActionResult> => {
    try {
      const res = await fetch(apiUrl('/api/auth/login'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier, email: identifier, password }),
      });
      const data = await res.json();
      if (!res.ok || !data?.ok || !data.token) {
        return {
          ok: false,
          message: data?.message || 'Gagal masuk ke sistem.',
        };
      }
      if (isFirebaseSessionRef.current || auth.currentUser) {
        await signOut(auth).catch(() => undefined);
        isFirebaseSessionRef.current = false;
      }
      persistSessionToken(data.token);
      setDb(data.state);
      setCurrentUser(data.user);
      setIsUsingOfflineCache(false);
      saveOfflineDatabaseCache(data.user, data.state);
      setOfflineQueue(readOfflineQueue(data.user.id));
      setSimOriginSuperAdminId(null);
      if (data.user.role === 'super_admin') {
        void loadDemoDirectory(data.token);
      } else {
        setDemoDirectory([]);
      }
      return { ok: true, message: data.message };
    } catch {
      return {
        ok: false,
        message: 'Tidak dapat menghubungi server autentikasi.',
      };
    }
  };

  const loginWithGoogle = async (): Promise<ActionResult> => {
    googleSignInInFlightRef.current = true;
    try {
      const credential = await signInWithPopup(auth, googleAuthProvider);
      const idToken = await credential.user.getIdToken(true);
      const exchanged = await exchangeFirebaseIdToken(idToken);
      if (!exchanged.ok) {
        await signOut(auth).catch(() => undefined);
        isFirebaseSessionRef.current = false;
        return { ok: false, message: exchanged.message };
      }
      return { ok: true, message: exchanged.message };
    } catch (error) {
      const host =
        typeof window !== 'undefined' ? window.location.hostname : undefined;
      return {
        ok: false,
        message: mapFirebaseClientAuthError(error, host),
      };
    } finally {
      googleSignInInFlightRef.current = false;
    }
  };

  const loginAsUserId = async (userId: string): Promise<ActionResult> => {
    let token = tokenRef.current;
    if (isFirebaseSessionRef.current && auth.currentUser) {
      token = await auth.currentUser.getIdToken();
      tokenRef.current = token;
    }
    if (!token) {
      return { ok: false, message: 'Peran uji coba hanya dapat diakses setelah Super Admin masuk.' };
    }

    try {
      const res = await fetch(apiUrl('/api/actions/switch-demo-role'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ targetUserId: userId }),
      });
      const data = await res.json();
      if (!res.ok || !data?.ok || !data.token) {
        return {
          ok: false,
          message: data?.message || 'Gagal berpindah ke peran uji coba.',
        };
      }
      isFirebaseSessionRef.current = false;
      persistSessionToken(data.token);
      setDb(data.state);
      setCurrentUser(data.user);
      setSimOriginSuperAdminId(data.simOriginSuperAdminId ?? null);
      void loadDemoDirectory(data.token);
      return { ok: true, message: data.message };
    } catch {
      return { ok: false, message: 'Gagal terhubung ke server untuk simulasi peran.' };
    }
  };

  const exitSimulationMode = async (): Promise<ActionResult> => {
    if (!simOriginSuperAdminId) {
      return { ok: false, message: 'Anda sedang tidak berada di mode uji coba.' };
    }
    return loginAsUserId(simOriginSuperAdminId);
  };

  const logout = async () => {
    const token = tokenRef.current;
    if (token) {
      try {
        await fetch(apiUrl('/api/auth/logout'), {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
        });
      } catch {
        // Ignore network errors during logout
      }
    }
    if (isFirebaseSessionRef.current || auth.currentUser) {
      try {
        await signOut(auth);
      } catch {
        // Ignore
      }
      isFirebaseSessionRef.current = false;
    }
    const closingUserId = currentUserRef.current?.id ?? null;
    persistSessionToken(null);
    clearOfflineUserCache(closingUserId);
    setCurrentUser(null);
    setSimOriginSuperAdminId(null);
    setDemoDirectory([]);
    setOfflineQueue([]);
    setIsUsingOfflineCache(false);
    setDb(EMPTY_DB);
  };

  const registerAccount: AppContextValue['registerAccount'] = async (input) => {
    try {
      const res = await fetch(apiUrl('/api/auth/register'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      });
      const data = await res.json();
      return {
        ok: Boolean(data?.ok),
        message: String(data?.message || 'Gagal mendaftar.'),
      };
    } catch {
      return { ok: false, message: 'Gagal terhubung ke server pendaftaran.' };
    }
  };

  const performGpsCheckIn: AppContextValue['performGpsCheckIn'] = (input) =>
    runQueueablePostAction(
      'check_in',
      input.attendanceType === 'tugas_luar' ? 'Absen Tugas Luar' : 'Absen Datang',
      '/api/actions/check-in',
      input as unknown as Record<string, unknown>
    );

  const performCheckOut: AppContextValue['performCheckOut'] = (
    attendanceId,
    customTime,
    options
  ) =>
    runQueueablePostAction('check_out', 'Absen Pulang', '/api/actions/check-out', {
      attendanceId,
      customTime,
      confirmOvertime: options?.confirmOvertime,
      overtimeNote: options?.overtimeNote,
    });

  const submitAttendanceCorrection: AppContextValue['submitAttendanceCorrection'] = (
    input
  ) => apiAction('/api/actions/corrections', 'POST', input);

  const submitLeaveOrSickRequest: AppContextValue['submitLeaveOrSickRequest'] = (
    input
  ) => apiAction('/api/actions/leave-requests', 'POST', input);

  const reviewLeaveOrSickRequest: AppContextValue['reviewLeaveOrSickRequest'] = (
    requestId,
    decision,
    note
  ) =>
    apiAction(`/api/actions/leave-requests/${requestId}/review`, 'POST', {
      decision,
      note,
    });

  const saveDailyJournal: AppContextValue['saveDailyJournal'] = (input) =>
    runQueueablePostAction(
      'save_journal',
      input.submit ? 'Kirim Jurnal 5 Hari' : 'Simpan Draf Jurnal',
      '/api/actions/journals',
      input as unknown as Record<string, unknown>
    );

  const reviewJournal: AppContextValue['reviewJournal'] = (input) =>
    apiAction(`/api/actions/journals/${input.journalId}/review`, 'POST', input);

  const validateAttendanceAndEvaluate: AppContextValue['validateAttendanceAndEvaluate'] =
    (input) => apiAction('/api/actions/validations', 'POST', input);

  const validateAttendanceByTeacher: AppContextValue['validateAttendanceByTeacher'] = (
    input
  ) =>
    apiAction(
      `/api/actions/validations/${input.validationId}/teacher-validate`,
      'POST',
      input
    );

  const saveTeacherVisit: AppContextValue['saveTeacherVisit'] = (input) =>
    apiAction('/api/actions/teacher-visits', 'POST', input);

  const deleteTeacherVisit: AppContextValue['deleteTeacherVisit'] = (
    visitId,
    reason
  ) => apiAction(`/api/actions/teacher-visits/${visitId}`, 'DELETE', { reason });

  const reviewCorrectionRequest: AppContextValue['reviewCorrectionRequest'] = (
    correctionId,
    decision,
    note
  ) =>
    apiAction(`/api/actions/corrections/${correctionId}/review`, 'POST', {
      decision,
      note,
    });

  const refreshLocationQr: AppContextValue['refreshLocationQr'] = (locationId) =>
    apiAction(`/api/actions/locations/${locationId}/refresh-qr`, 'POST');

  const updateWarningStatus: AppContextValue['updateWarningStatus'] = (input) =>
    apiAction(`/api/actions/warnings/${input.warningId}/status`, 'POST', input);

  const respondToWarning: AppContextValue['respondToWarning'] = (
    warningId,
    responseText
  ) =>
    apiAction(`/api/actions/warnings/${warningId}/respond`, 'POST', {
      responseText,
    });

  const createManualWarning: AppContextValue['createManualWarning'] = (input) =>
    apiAction('/api/actions/warnings', 'POST', input);

  const runAutoWarningScan = async (): Promise<number> => {
    const res = await apiAction('/api/actions/warnings/scan', 'POST');
    return res.count ?? 0;
  };

  const createUserBySuperAdmin: AppContextValue['createUserBySuperAdmin'] = (input) =>
    apiAction('/api/actions/users', 'POST', input);

  const updateUserAccountStatus: AppContextValue['updateUserAccountStatus'] = (
    userId,
    nextStatus,
    reason,
    bindLocationId
  ) =>
    apiAction(`/api/actions/users/${userId}/status`, 'PATCH', {
      nextStatus,
      reason,
      bindLocationId,
    });

  const changeUserRole: AppContextValue['changeUserRole'] = (
    userId,
    nextRole,
    reason
  ) =>
    apiAction(`/api/actions/users/${userId}/role`, 'PATCH', {
      nextRole,
      reason,
    });

  const resetUserPassword: AppContextValue['resetUserPassword'] = (userId) =>
    apiAction(`/api/actions/users/${userId}/reset-password`, 'POST');

  const savePracticeLocation: AppContextValue['savePracticeLocation'] = (input) =>
    apiAction('/api/actions/locations', 'POST', input);

  const resolveGoogleMapsLink: AppContextValue['resolveGoogleMapsLink'] = async (url) => {
    try {
      let activeToken = tokenRef.current;
      if (isFirebaseSessionRef.current && auth.currentUser) {
        activeToken = await auth.currentUser.getIdToken();
        tokenRef.current = activeToken;
      }
      const res = await fetch(apiUrl('/api/locations/resolve-google-maps'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(activeToken ? { Authorization: `Bearer ${activeToken}` } : {}),
        },
        body: JSON.stringify({ url }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 429 || data?.quotaExceeded) {
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        return {
          ok: false,
          quotaExceeded: true,
          message:
            data?.message ||
            'Kuota Google Maps API sementara penuh. Silakan coba lagi nanti.',
        };
      }
      if (!res.ok || !data?.ok) {
        return {
          ok: false,
          source: data?.source,
          message: data?.message || 'Gagal mengambil data dari link Google Maps.',
        };
      }
      return {
        ok: true,
        source: data.source,
        warnings: Array.isArray(data.warnings) ? data.warnings : [],
        message: data.message || 'Data Google Maps berhasil diambil.',
        data: data.data,
      };
    } catch (err: any) {
      return {
        ok: false,
        message: err?.message || 'Tidak dapat terhubung ke server untuk memproses link.',
      };
    }
  };

  const deletePracticeLocation: AppContextValue['deletePracticeLocation'] = (
    locationId,
    options
  ) => apiAction(`/api/actions/locations/${locationId}`, 'DELETE', options ?? {});

  const saveLocationShift: AppContextValue['saveLocationShift'] = (input) =>
    apiAction('/api/actions/location-shifts', 'POST', input);

  const deleteLocationShift: AppContextValue['deleteLocationShift'] = (shiftId) =>
    apiAction(`/api/actions/location-shifts/${shiftId}`, 'DELETE');

  const savePlacement: AppContextValue['savePlacement'] = (input) =>
    apiAction('/api/actions/placements', 'POST', input);

  const bulkSavePlacements: AppContextValue['bulkSavePlacements'] = (input) =>
    apiAction('/api/actions/placements/bulk', 'POST', input);

  const bulkUpdatePlacementDivisions: AppContextValue['bulkUpdatePlacementDivisions'] = (
    assignments
  ) => apiAction('/api/actions/placements/bulk-division', 'POST', { assignments });

  const importMonthlySchedules: AppContextValue['importMonthlySchedules'] = (
    rows,
    sourceFileName
  ) =>
    apiAction('/api/actions/schedules/import', 'POST', {
      rows,
      sourceFileName,
    });

  const updateDailySchedule: AppContextValue['updateDailySchedule'] = (input) =>
    apiAction(`/api/actions/schedules/${input.scheduleId}`, 'PATCH', input);

  const deleteDailySchedule: AppContextValue['deleteDailySchedule'] = (
    scheduleId,
    reason
  ) => apiAction(`/api/actions/schedules/${scheduleId}`, 'DELETE', { reason });

  const deleteSchedulesBulk: AppContextValue['deleteSchedulesBulk'] = (input) =>
    apiAction('/api/actions/schedules/delete-bulk', 'POST', input);

  const swapDailyShifts: AppContextValue['swapDailyShifts'] = (
    scheduleIdA,
    scheduleIdB,
    reason
  ) =>
    apiAction('/api/actions/schedules/swap', 'POST', {
      scheduleIdA,
      scheduleIdB,
      reason,
    });

  const updateSystemSettings: AppContextValue['updateSystemSettings'] = (
    next,
    reason
  ) => apiAction('/api/actions/settings', 'PUT', { next, reason });

  const recordAcademicYearBackup: AppContextValue['recordAcademicYearBackup'] = (
    input
  ) => apiAction('/api/actions/backups/academic-year', 'POST', input);

  const sendEmailNotificationDigest: AppContextValue['sendEmailNotificationDigest'] = (
    input
  ) => apiAction('/api/actions/notifications/send-email', 'POST', input);

  const updateProfileAvatar: AppContextValue['updateProfileAvatar'] = (avatarUrl) =>
    apiAction('/api/actions/profile/avatar', 'PATCH', { avatarUrl });

  const updateUserSocialLinks: AppContextValue['updateUserSocialLinks'] = (input) =>
    apiAction('/api/actions/profile/social-links', 'PATCH', input);

  const changeOwnPassword: AppContextValue['changeOwnPassword'] = (input) =>
    apiAction('/api/actions/profile/password', 'PATCH', input);

  const updateStudentCvProfile: AppContextValue['updateStudentCvProfile'] = (input) =>
    apiAction('/api/actions/student/cv-profile', 'PATCH', input);

  const resetDemoDatabase = async (confirmationText?: string): Promise<ActionResult> =>
    apiAction('/api/actions/reset-demo', 'POST', { confirmationText });

  const assignStudentTeacher: AppContextValue['assignStudentTeacher'] = (
    studentId,
    teacherId
  ) => apiAction(`/api/actions/students/${studentId}/assign-teacher`, 'POST', { teacherId });

  const bulkAssignStudentTeacher: AppContextValue['bulkAssignStudentTeacher'] = (
    studentIds,
    teacherId
  ) => apiAction('/api/actions/students/bulk-assign-teacher', 'POST', { studentIds, teacherId });

  const unlockStudentJournalLock: AppContextValue['unlockStudentJournalLock'] = (
    studentId,
    reason
  ) => apiAction(`/api/actions/students/${studentId}/unlock-journal-lock`, 'POST', { reason });

  const validatePlacementByAdmin: AppContextValue['validatePlacementByAdmin'] = (
    placementId,
    decision,
    note
  ) =>
    apiAction(`/api/actions/placements/${placementId}/validate`, 'POST', {
      decision,
      note,
    });

  const updateAttendanceRecord: AppContextValue['updateAttendanceRecord'] = (input) =>
    apiAction(`/api/actions/attendance/${input.attendanceId}`, 'PATCH', input);

  const deleteAttendanceRecord: AppContextValue['deleteAttendanceRecord'] = (
    attendanceId,
    reason
  ) => apiAction(`/api/actions/attendance/${attendanceId}`, 'DELETE', { reason });

  const manageAttendanceAndValidation: AppContextValue['manageAttendanceAndValidation'] = (
    input
  ) => apiAction('/api/actions/attendance/manage', 'POST', input);

  const updateDailyJournalRecord: AppContextValue['updateDailyJournalRecord'] = (input) =>
    apiAction(`/api/actions/journals/${input.journalId}`, 'PATCH', input);

  const deleteDailyJournalRecord: AppContextValue['deleteDailyJournalRecord'] = (
    journalId,
    reason
  ) => apiAction(`/api/actions/journals/${journalId}`, 'DELETE', { reason });

  const updateValidationScore: AppContextValue['updateValidationScore'] = (input) =>
    apiAction(`/api/actions/validations/${input.validationId}`, 'PATCH', input);

  const deleteValidationScore: AppContextValue['deleteValidationScore'] = (
    validationId,
    reason
  ) => apiAction(`/api/actions/validations/${validationId}`, 'DELETE', { reason });

  const updateJournalReview: AppContextValue['updateJournalReview'] = (input) =>
    apiAction(`/api/actions/journal-reviews/${input.reviewId}`, 'PATCH', input);

  const deleteJournalReview: AppContextValue['deleteJournalReview'] = (
    reviewId,
    reason
  ) => apiAction(`/api/actions/journal-reviews/${reviewId}`, 'DELETE', { reason });

  const bulkCreateUsers: AppContextValue['bulkCreateUsers'] = (input) =>
    apiAction('/api/actions/users/bulk', 'POST', input);

  const updateUserBySuperAdmin: AppContextValue['updateUserBySuperAdmin'] = (
    userId,
    input
  ) => apiAction(`/api/actions/users/${userId}`, 'PATCH', input);

  const deleteUserBySuperAdmin: AppContextValue['deleteUserBySuperAdmin'] = (
    userId,
    reason
  ) => apiAction(`/api/actions/users/${userId}`, 'DELETE', { reason });

  const archiveSessionAndClean: AppContextValue['archiveSessionAndClean'] = (input) =>
    apiAction('/api/actions/archives/create-and-clean', 'POST', input);

  const restoreSessionBackup: AppContextValue['restoreSessionBackup'] = (input) =>
    apiAction('/api/actions/archives/restore', 'POST', input);

  const setActiveArchiveView: AppContextValue['setActiveArchiveView'] = (archiveId) =>
    apiAction('/api/actions/archives/activate-view', 'POST', { archiveId });

  const downloadUsersExport: AppContextValue['downloadUsersExport'] = async (
    format,
    roleFilter = 'all'
  ) => {
    let token = tokenRef.current;
    if (isFirebaseSessionRef.current && auth.currentUser) {
      token = await auth.currentUser.getIdToken();
      tokenRef.current = token;
    }
    if (!token) {
      return { ok: false, message: 'Sesi login berakhir. Silakan masuk kembali.' };
    }
    try {
      const qs = new URLSearchParams({ format, role: roleFilter });
      const res = await fetch(apiUrl(`/api/actions/users/export?${qs.toString()}`), {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => null);
        return {
          ok: false,
          message: errData?.message || 'Gagal mengunduh data pengguna.',
        };
      }
      const csvText = await res.text();
      const disposition = res.headers.get('Content-Disposition') ?? '';
      const match = /filename="?([^"]+)"?/i.exec(disposition);
      const fallbackName =
        format === 'credentials'
          ? `simapraktik-username-password-${today}.csv`
          : `simapraktik-pengguna-lengkap-${today}.csv`;
      const fileName = match?.[1] || fallbackName;
      const exportCount = Number(res.headers.get('X-Export-Count') || '0');

      const blob = new Blob([csvText], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      a.click();
      URL.revokeObjectURL(url);

      void refreshState();

      return {
        ok: true,
        count: exportCount,
        message:
          format === 'credentials'
            ? `Daftar Username & Password (${exportCount || 'semua'} akun) berhasil diunduh ke ${fileName}.`
            : `Data Pengguna Versi Lengkap (${exportCount || 'semua'} akun) berhasil diunduh ke ${fileName}.`,
      };
    } catch {
      return {
        ok: false,
        message: 'Gagal terhubung ke server untuk mengunduh data pengguna.',
      };
    }
  };


  return (
    <AppStoreContext.Provider
      value={{
        db,
        currentUser,
        demoDirectory,
        canUseSimulationMode,
        isSimulatingRole,
        simOriginSuperAdminId,
        isReadOnlyArchive,
        authLoading,
        today,
        isOnline,
        isUsingOfflineCache,
        offlineQueue,
        isSyncingOfflineQueue,
        isMutating: mutationCount > 0,
        syncOfflineQueueNow,
        dismissOfflineQueueItem,
        refreshState,
        loginAsUserId,
        exitSimulationMode,
        loginWithCredentials,
        loginWithGoogle,
        logout,
        registerAccount,
        performGpsCheckIn,
        performCheckOut,
        submitAttendanceCorrection,
        submitLeaveOrSickRequest,
        reviewLeaveOrSickRequest,
        saveDailyJournal,
        reviewJournal,
        validateAttendanceAndEvaluate,
        validateAttendanceByTeacher,
        saveTeacherVisit,
        deleteTeacherVisit,
        reviewCorrectionRequest,
        refreshLocationQr,
        updateWarningStatus,
        respondToWarning,
        createManualWarning,
        runAutoWarningScan,
        createUserBySuperAdmin,
        updateUserAccountStatus,
        changeUserRole,
        resetUserPassword,
        savePracticeLocation,
        resolveGoogleMapsLink,
        deletePracticeLocation,
        saveLocationShift,
        deleteLocationShift,
        savePlacement,
        bulkSavePlacements,
        bulkUpdatePlacementDivisions,
        importMonthlySchedules,
        updateDailySchedule,
        deleteDailySchedule,
        deleteSchedulesBulk,
        swapDailyShifts,
        updateSystemSettings,
        recordAcademicYearBackup,
        sendEmailNotificationDigest,
        updateProfileAvatar,
        updateUserSocialLinks,
        changeOwnPassword,
        updateStudentCvProfile,
        resetDemoDatabase,
        assignStudentTeacher,
        bulkAssignStudentTeacher,
        unlockStudentJournalLock,
        validatePlacementByAdmin,
        updateAttendanceRecord,
        deleteAttendanceRecord,
        manageAttendanceAndValidation,
        updateDailyJournalRecord,
        deleteDailyJournalRecord,
        updateValidationScore,
        deleteValidationScore,
        updateJournalReview,
        deleteJournalReview,
        bulkCreateUsers,
        updateUserBySuperAdmin,
        deleteUserBySuperAdmin,
        archiveSessionAndClean,
        restoreSessionBackup,
        setActiveArchiveView,
        downloadUsersExport,
      }}
    >
      {children}
    </AppStoreContext.Provider>
  );
};

export function useAppStore(): AppContextValue {
  const ctx = useContext(AppStoreContext);
  if (!ctx) throw new Error('useAppStore must be used inside AppStoreProvider');
  return ctx;
}
