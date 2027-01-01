export type RoleCode = 'super_admin' | 'guru' | 'admin_industri' | 'siswa';

export type AccountStatus = 'pending_approval' | 'active' | 'locked';

export interface User {
  id: string;
  name: string;
  email: string;
  phone: string;
  passwordHash: string;
  role: RoleCode;
  status: AccountStatus;
  identityNumber: string; // NIS / NIP / ID Mentor
  nik?: string | null; // legacy nullable column (deprecated in UI, NIS is key code)
  registeredClass?: string | null;
  registeredMajor?: string | null;
  otpVerified: boolean;
  mustChangePassword?: boolean;
  avatarUrl?: string | null;
  instagramUrl?: string | null;
  tiktokUrl?: string | null;
  linkedinUrl?: string | null;
  otherSocialUrl?: string | null;
  createdAt: string;
}

export interface Student {
  id: string;
  userId: string;
  nis: string;
  nik?: string | null;
  name: string;
  className: string;
  major: string;
  teacherId: string;
  journalUnlockCount?: number;
  journalLockBypassDate?: string | null;
  lastJournalUnlockBy?: string | null;
  birthPlace?: string | null;
  birthDate?: string | null; // YYYY-MM-DD
  gender?: string | null; // Laki-laki | Perempuan
  religion?: string | null;
  address?: string | null;
  parentName?: string | null;
  parentPhone?: string | null;
  personalSummary?: string | null;
  languages?: string | null;
  skills?: string | null;
  certifications?: string | null;
  organizations?: string | null;
  hobbies?: string | null;
  heightCm?: number | null;
  weightKg?: number | null;
  profileCompletedAt?: string | null;
}

export interface Teacher {
  id: string;
  userId: string;
  nip: string;
  name: string;
  department: string;
}

export interface GooglePlacePhoto {
  url: string;
  authorName?: string | null;
  authorUri?: string | null;
}

export interface GooglePlaceReview {
  authorName: string;
  authorUri?: string | null;
  rating: number;
  relativeTime?: string | null;
  text: string;
}

export interface PracticeLocation {
  id: string;
  name: string;
  industrySector: string;
  address: string;
  latitude: number;
  longitude: number;
  radiusMeters: number;
  dynamicQrCode: string;
  qrUpdatedAt: string;
  googleViewUrl?: string | null;
  googlePhotoUrl?: string | null;
  googleRating?: number | null;
  googleReviewCount?: number | null;
  googleReviewSummary?: string | null;
  googlePlaceId?: string | null;
  googlePhotos?: GooglePlacePhoto[] | null;
  googleReviews?: GooglePlaceReview[] | null;
  googleSyncedAt?: string | null;
}

export interface LocationShift {
  id: string;
  locationId: string;
  shiftName: string;
  startTime: string; // HH:mm
  endTime: string;   // HH:mm
  description?: string;
}

export interface PracticeAdmin {
  id: string;
  userId: string;
  locationId: string;
  name: string;
  position: string;
}

export type PlacementStatus =
  | 'Aktif'
  | 'Menunggu Validasi Admin'
  | 'Ditolak'
  | 'Perubahan Penempatan'
  | 'Selesai';

export interface StudentPlacement {
  id: string;
  studentId: string;
  locationId: string;
  practiceAdminId: string;
  teacherId: string;
  startDate: string; // YYYY-MM-DD
  endDate: string;   // YYYY-MM-DD
  practiceDays: number[]; // 1=Mon .. 7=Sun
  shiftName: string;
  checkInStart: string; // HH:mm
  checkOutEnd: string;  // HH:mm
  radiusMeters: number;
  assignedDivision?: string | null;
  status: PlacementStatus;
}

export interface PracticeSchedule {
  id: string;
  placementId: string;
  studentId: string;
  date: string; // YYYY-MM-DD
  shiftName: string;
  startTime: string; // HH:mm
  endTime: string;   // HH:mm
  taskRole?: string;
  isHoliday?: boolean;
}

export type AttendanceType = 'praktek_ditempat' | 'tugas_luar';

export type CheckOutTimingStatus =
  | 'Tepat Waktu'
  | 'Pulang Mendahului'
  | 'Lembur'
  | 'Tugas Luar';

export type AttendanceStatus =
  | 'Belum dijadwalkan'
  | 'Belum Absen'
  | 'Hadir'
  | 'Terlambat'
  | 'Tugas Luar'
  | 'Izin'
  | 'Sakit'
  | 'Alpa';

export type ValidationStatus =
  | 'Menunggu validasi'
  | 'Valid'
  | 'Ditolak'
  | 'Absen diperbaiki'
  | 'Absen dikoreksi oleh admin'
  | 'Menunggu tindak lanjut guru';

export interface AttendanceRecord {
  id: string;
  studentId: string;
  placementId: string;
  locationId: string;
  date: string; // YYYY-MM-DD
  shiftName: string;
  taskRole: string;
  attendanceType?: AttendanceType;
  externalTaskDetail?: string | null;
  checkInTime: string | null; // HH:mm
  checkOutTime: string | null; // HH:mm
  checkOutStatus?: CheckOutTimingStatus | null;
  overtimeConfirmed?: boolean;
  overtimeMinutes?: number | null;
  overtimeNote?: string | null;
  checkInLat: number | null;
  checkInLng: number | null;
  checkInAccuracyMeters: number | null;
  distanceMeters: number | null;
  deviceInfo: string;
  qrVerified: boolean;
  photoProofName: string | null;
  photoProofUrl?: string | null;
  attendanceStatus: AttendanceStatus;
  validationStatus: ValidationStatus;
  incompleteWarning: boolean;
}

export interface AttendanceValidation {
  id: string;
  attendanceId: string;
  validatorId: string;
  checkInVerdict: 'Valid' | 'Tidak Valid' | 'Perlu Klarifikasi';
  checkOutVerdict: 'Valid' | 'Tidak Valid' | 'Belum';
  finalAttendanceStatus: AttendanceStatus;
  activityAlignment: 'Sesuai' | 'Sebagian' | 'Tidak sesuai';
  scores: {
    sikap: number;       // 1-5
    disiplin: number;    // 1-5
    keterampilan: number; // 1-5
    inisiatif: number;   // 1-5
  };
  notes: string;
  followUpFlag: 'Aman' | 'Perlu bimbingan' | 'Perlu perhatian';
  validatedAt: string;
  teacherValidatorId?: string | null;
  teacherValidatorName?: string | null;
  teacherVerdict?: 'Valid' | 'Perlu Pembinaan' | 'Ditolak' | null;
  teacherNotes?: string | null;
  teacherValidatedAt?: string | null;
}

export interface AttendanceCorrection {
  id: string;
  attendanceId: string;
  studentId: string;
  requestedByUserId: string;
  issueType:
    | 'Lupa check-out'
    | 'GPS tidak akurat'
    | 'Salah jadwal shift'
    | 'Tidak ada absensi masuk'
    | 'Koreksi admin';
  beforeSnapshot: {
    checkInTime: string | null;
    checkOutTime: string | null;
    attendanceStatus: AttendanceStatus;
  };
  proposedChange: {
    checkInTime: string | null;
    checkOutTime: string | null;
    attendanceStatus: AttendanceStatus;
  };
  reason: string;
  evidenceFileName: string | null;
  status: 'Waiting Verification' | 'Approved' | 'Rejected';
  reviewedByUserId: string | null;
  reviewedAt: string | null;
  reviewNote: string | null;
  createdAt: string;
}

export type RequestWorkflowStatus =
  | 'Draft'
  | 'Submitted'
  | 'Waiting Verification'
  | 'Approved'
  | 'Rejected'
  | 'Revision Required'
  | 'Late Submission';

export interface LeaveOrSickRequest {
  id: string;
  kind: 'izin' | 'sakit';
  studentId: string;
  placementId: string;
  targetDate: string; // YYYY-MM-DD
  durationDays: number;
  reason: string;
  letterType: 'Surat Dokter' | 'Surat Orang Tua' | 'Surat Keterangan Resmi';
  attachmentName: string;
  attachmentUrl?: string | null;
  isLateRequest: boolean;
  status: RequestWorkflowStatus;
  submittedAt: string;
  reviewedByUserId: string | null;
  reviewNote: string | null;
}

export type JournalStatus =
  | 'Draft'
  | 'Submitted'
  | 'Reviewed by Admin'
  | 'Reviewed by Teacher'
  | 'Revision Required'
  | 'Completed';

export interface DailyJournal {
  id: string;
  studentId: string;
  placementId: string;
  locationId: string;
  date: string; // YYYY-MM-DD (also periodStartDate)
  periodStartDate?: string | null;
  periodEndDate?: string | null;
  shiftName: string;
  startTime: string;
  endTime: string;
  competency: string;
  activities: string;
  outcomes: string;
  obstacles: string;
  solutions: string;
  reflection: string;
  documentationName: string | null;
  evidenceUrl?: string | null;
  status: JournalStatus;
  attendanceMismatch: boolean;
  studentRevisionNote?: string;
  updatedAt: string;
}

export interface JournalReview {
  id: string;
  journalId: string;
  reviewerUserId: string;
  reviewerRole: 'admin_industri' | 'guru';
  reviewerName: string;
  comment: string;
  followUpInstruction?: string;
  starRating?: number; // 1-5
  starNote?: string;
  verdict: 'Reviewed' | 'Revision Required' | 'Completed';
  createdAt: string;
}

export type WarningPriority = 'Critical' | 'High' | 'Medium';

export type WarningStatus =
  | 'New'
  | 'Assigned'
  | 'In Progress'
  | 'Waiting Response'
  | 'Resolved'
  | 'Closed';

export interface WarningItem {
  id: string;
  studentId: string;
  locationId: string;
  teacherId: string;
  priority: WarningPriority;
  category: string;
  title: string;
  description: string;
  source: 'Otomatis' | 'Manual';
  status: WarningStatus;
  followUpNotes: string;
  studentResponse: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ActivityLog {
  id: string;
  timestamp: string;
  userId: string;
  userName: string;
  userRole: RoleCode | 'sistem';
  action: string;
  module:
    | 'Akun'
    | 'Pengguna'
    | 'Role'
    | 'Penempatan'
    | 'Jadwal'
    | 'Absensi'
    | 'Validasi'
    | 'Izin'
    | 'Sakit'
    | 'Jurnal'
    | 'Evaluasi'
    | 'Guru'
    | 'Warning'
    | 'Sistem';
  recordId: string;
  beforeData: string | null;
  afterData: string | null;
  reason: string;
  ipAddress: string;
  device: string;
  result: 'Berhasil' | 'Ditolak';
  approvalId?: string;
  isFlagged?: boolean;
  flagLabel?: string;
}

export interface LoginLog {
  id: string;
  timestamp: string;
  email: string;
  userName: string;
  role: RoleCode | 'unknown';
  status: 'Success' | 'Failed' | 'Locked';
  ipAddress: string;
  device: string;
  note: string;
}

export interface SystemSettings {
  lateGraceMinutes: number;
  defaultRadiusMeters: number;
  maxGpsAccuracyMeters: number;
  lateRepeatThreshold: number;
  consecutiveAlpaThreshold: number;
  validationDelayHours: number;
  overdueJournalDays: number;
  countLateAsPresent: boolean;
  excludeExcusedFromDenominator: boolean;
  requireDynamicQr: boolean;
  allowParentSickNote: boolean;
}

export interface SessionArchiveSummary {
  totalStudents: number;
  totalPlacements: number;
  totalAttendance: number;
  totalJournals: number;
  totalValidations: number;
  totalUsers: number;
  totalLocations: number;
}

export interface SessionArchiveMeta {
  id: string;
  title: string;
  academicYear: string;
  createdAt: string;
  createdByUserId: string;
  createdByName: string;
  summary: SessionArchiveSummary;
}

export interface TeacherVisitObservation {
  studentId: string;
  studentName: string;
  nis: string;
  className: string;
  lastAttendancePosition: string;
  lastAttendanceDate: string | null;
  lastAttendanceTime: string | null;
  disciplineScore: number; // 1-5 Kedisiplinan
  workAttitudeEthicsScore: number; // 1-5 Sikap Kerja dan Etika
  initiativeLearningScore: number; // 1-5 Inisiatif dan Kemampuan Belajar
  competencyPerformanceScore: number; // 1-5 Kesesuaian Kompetensi dan Kinerja
  note?: string | null;
}

export interface TeacherVisit {
  id: string;
  teacherId: string;
  teacherUserId: string;
  teacherName: string;
  locationId: string;
  locationName: string;
  visitDate: string; // YYYY-MM-DD
  adminContactName: string;
  activityDescription: string;
  obstacles: string;
  specialNotes: string;
  adminInterviewSummary: string;
  attachmentName: string | null;
  attachmentDataUrl: string | null;
  observations: TeacherVisitObservation[];
  createdAt: string;
  updatedAt: string;
}

