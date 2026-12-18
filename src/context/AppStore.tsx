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

export interface ActionResult {
  ok: boolean;
  message: string;
  count?: number;
  deliveredViaApi?: boolean;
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
  refreshState: () => Promise<void>;
  // Auth & Registration
  loginWithGoogle: () => Promise<ActionResult>;
  loginAsUserId: (userId: string) => Promise<ActionResult>;
  exitSimulationMode: () => Promise<ActionResult>;
  loginWithCredentials: (email: string, password: string) => Promise<ActionResult>;
  logout: () => Promise<void>;
  registerAccount: (input: {
    name: string;
    email: string;
    phone: string;
    password: string;
    identityNumber: string;
    role: RoleCode;
    locationId?: string;
    className?: string;
    major?: string;
  }) => Promise<ActionResult>;

  // Student Attendance & Corrections
  performGpsCheckIn: (input: {
    studentId: string;
    lat: number;
    lng: number;
    accuracyMeters?: number;
    taskRole: string;
    qrCode?: string;
    attendanceType?: 'praktek_ditempat' | 'tugas_luar';
    externalTaskDetail?: string;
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
  }) => Promise<ActionResult>;
  validateAttendanceByTeacher: (input: {
    validationId: string;
    verdict: 'Valid' | 'Perlu Pembinaan' | 'Ditolak';
    notes?: string;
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
  changeOwnPassword: (input: {
    currentPassword: string;
    newPassword: string;
    confirmPassword: string;
  }) => Promise<ActionResult>;
  resetDemoDatabase: () => Promise<ActionResult>;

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

  const SESSION_STORAGE_KEY = 'simapraktik_session_token';
  const tokenRef = useRef<string | null>(null);
  const isFirebaseSessionRef = useRef<boolean>(false);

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
        setCurrentUser(null);
        setSimOriginSuperAdminId(null);
        setDemoDirectory([]);
        return false;
      }
      const data = await res.json();
      if (res.ok && data?.ok && data.state && data.user) {
        setDb(data.state);
        setCurrentUser(data.user);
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

  // Listen to Firebase Google Auth state & restore credential session token on reload
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (fbUser) {
        try {
          const idToken = await fbUser.getIdToken();
          tokenRef.current = idToken;
          isFirebaseSessionRef.current = true;
          await fetchAuthenticatedState(idToken);
        } catch {
          // Ignore token retrieval failures
        }
      } else {
        try {
          const savedToken = window.sessionStorage.getItem(SESSION_STORAGE_KEY);
          if (savedToken) {
            tokenRef.current = savedToken;
            isFirebaseSessionRef.current = false;
            await fetchAuthenticatedState(savedToken);
          }
        } catch {
          // Ignore storage access errors
        }
      }
      setAuthLoading(false);
    });
    return () => unsub();
  }, [fetchAuthenticatedState]);

  // Background polling every 15s for near-realtime multi-device sync
  useEffect(() => {
    if (!currentUser) return;
    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void refreshState();
      }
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
      }
    },
    []
  );

  const loginWithGoogle = async (): Promise<ActionResult> => {
    try {
      const cred = await signInWithPopup(auth, googleAuthProvider);
      const idToken = await cred.user.getIdToken();
      tokenRef.current = idToken;
      isFirebaseSessionRef.current = true;

      const res = await fetch(apiUrl('/api/state'), {
        headers: {
          Authorization: `Bearer ${idToken}`,
        },
      });
      const data = await res.json();
      if (!res.ok || !data?.ok) {
        await signOut(auth);
        tokenRef.current = null;
        isFirebaseSessionRef.current = false;
        return {
          ok: false,
          message:
            data?.error ||
            data?.message ||
            'Akun Google Anda belum aktif atau menunggu persetujuan Super Admin.',
        };
      }
      setDb(data.state);
      setCurrentUser(data.user);
      setSimOriginSuperAdminId(null);
      if (data.user.role === 'super_admin') {
        void loadDemoDirectory(idToken);
      } else {
        setDemoDirectory([]);
      }
      return {
        ok: true,
        message: `Selamat datang, ${data.user.name}.`,
      };
    } catch (error: any) {
      const code = String(error?.code || '');
      const message =
        code === 'auth/popup-closed-by-user'
          ? 'Login Google dibatalkan.'
          : code === 'auth/unauthorized-domain'
          ? 'Domain Vercel belum diizinkan di Firebase Authentication. Tambahkan domain Anda di Firebase Console → Authentication → Settings → Authorized domains.'
          : code === 'auth/popup-blocked'
          ? 'Popup login Google diblokir oleh browser. Izinkan popup untuk situs ini lalu coba lagi.'
          : code
          ? `Gagal masuk dengan Google Sign-In (${code}).`
          : 'Gagal masuk dengan Google Sign-In.';
      return {
        ok: false,
        message,
      };
    }
  };

  const loginWithCredentials = async (
    email: string,
    password: string
  ): Promise<ActionResult> => {
    try {
      const res = await fetch(apiUrl('/api/auth/login'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok || !data?.ok || !data.token) {
        return {
          ok: false,
          message: data?.message || 'Gagal masuk ke sistem.',
        };
      }
      if (isFirebaseSessionRef.current) {
        await signOut(auth);
        isFirebaseSessionRef.current = false;
      }
      persistSessionToken(data.token);
      setDb(data.state);
      setCurrentUser(data.user);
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
    if (isFirebaseSessionRef.current) {
      try {
        await signOut(auth);
      } catch {
        // Ignore
      }
      isFirebaseSessionRef.current = false;
    }
    persistSessionToken(null);
    setCurrentUser(null);
    setSimOriginSuperAdminId(null);
    setDemoDirectory([]);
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
    apiAction('/api/actions/check-in', 'POST', input);

  const performCheckOut: AppContextValue['performCheckOut'] = (
    attendanceId,
    customTime,
    options
  ) =>
    apiAction('/api/actions/check-out', 'POST', {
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
    apiAction('/api/actions/journals', 'POST', input);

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

  const changeOwnPassword: AppContextValue['changeOwnPassword'] = (input) =>
    apiAction('/api/actions/profile/password', 'PATCH', input);

  const resetDemoDatabase = async (): Promise<ActionResult> =>
    apiAction('/api/actions/reset-demo', 'POST');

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
        refreshState,
        loginWithGoogle,
        loginAsUserId,
        exitSimulationMode,
        loginWithCredentials,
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
        deletePracticeLocation,
        saveLocationShift,
        deleteLocationShift,
        savePlacement,
        bulkSavePlacements,
        bulkUpdatePlacementDivisions,
        importMonthlySchedules,
        updateDailySchedule,
        swapDailyShifts,
        updateSystemSettings,
        recordAcademicYearBackup,
        sendEmailNotificationDigest,
        updateProfileAvatar,
        changeOwnPassword,
        resetDemoDatabase,
        assignStudentTeacher,
        bulkAssignStudentTeacher,
        unlockStudentJournalLock,
        validatePlacementByAdmin,
        updateAttendanceRecord,
        deleteAttendanceRecord,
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
