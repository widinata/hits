import { relations } from 'drizzle-orm';
import {
  boolean,
  doublePrecision,
  integer,
  jsonb,
  pgTable,
  text,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const users = pgTable(
  'users',
  {
    id: text('id').primaryKey(),
    uid: text('uid').unique(),
    name: text('name').notNull(),
    email: text('email').notNull().unique(),
    phone: text('phone').notNull(),
    passwordHash: text('password_hash').notNull(),
    role: text('role').notNull(), // super_admin | guru | admin_industri | siswa
    status: text('status').notNull(), // pending_approval | active | locked
    identityNumber: text('identity_number').notNull(),
    nik: text('nik'),
    registeredClass: text('registered_class'),
    registeredMajor: text('registered_major'),
    otpVerified: boolean('otp_verified').notNull().default(false),
    mustChangePassword: boolean('must_change_password').notNull().default(false),
    avatarUrl: text('avatar_url'),
    instagramUrl: text('instagram_url'),
    tiktokUrl: text('tiktok_url'),
    linkedinUrl: text('linkedin_url'),
    otherSocialUrl: text('other_social_url'),
    createdAt: text('created_at').notNull(),
  },
  (table) => [uniqueIndex('users_nik_unique').on(table.nik)]
);

export const otpVerifications = pgTable('otp_verifications', {
  id: text('id').primaryKey(),
  userId: text('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  email: text('email').notNull(),
  codeSalt: text('code_salt').notNull(),
  codeHash: text('code_hash').notNull(),
  attempts: integer('attempts').notNull().default(0),
  maxAttempts: integer('max_attempts').notNull().default(5),
  expiresAt: text('expires_at').notNull(),
  lastSentAt: text('last_sent_at').notNull(),
  consumedAt: text('consumed_at'),
  createdAt: text('created_at').notNull(),
});

export const teachers = pgTable('teachers', {
  id: text('id').primaryKey(),
  userId: text('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  nip: text('nip').notNull(),
  name: text('name').notNull(),
  department: text('department').notNull(),
});

export const students = pgTable(
  'students',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    nis: text('nis').notNull(),
    nik: text('nik'),
    name: text('name').notNull(),
    className: text('class_name').notNull(),
    major: text('major').notNull(),
    teacherId: text('teacher_id').notNull(),
    journalUnlockCount: integer('journal_unlock_count').notNull().default(0),
    journalLockBypassDate: text('journal_lock_bypass_date'),
    lastJournalUnlockBy: text('last_journal_unlock_by'),
    birthPlace: text('birth_place'),
    birthDate: text('birth_date'),
    gender: text('gender'),
    religion: text('religion'),
    address: text('address'),
    parentName: text('parent_name'),
    parentPhone: text('parent_phone'),
    personalSummary: text('personal_summary'),
    languages: text('languages'),
    skills: text('skills'),
    certifications: text('certifications'),
    organizations: text('organizations'),
    hobbies: text('hobbies'),
    heightCm: integer('height_cm'),
    weightKg: integer('weight_kg'),
    profileCompletedAt: text('profile_completed_at'),
  },
  (table) => [
    uniqueIndex('students_nis_unique').on(table.nis),
    uniqueIndex('students_nik_unique').on(table.nik),
  ]
);

export const practiceLocations = pgTable('practice_locations', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  industrySector: text('industry_sector').notNull(),
  address: text('address').notNull(),
  latitude: doublePrecision('latitude').notNull(),
  longitude: doublePrecision('longitude').notNull(),
  radiusMeters: integer('radius_meters').notNull(),
  dynamicQrCode: text('dynamic_qr_code').notNull(),
  qrUpdatedAt: text('qr_updated_at').notNull(),
  googleViewUrl: text('google_view_url'),
  googlePhotoUrl: text('google_photo_url'),
  googleRating: doublePrecision('google_rating'),
  googleReviewCount: integer('google_review_count'),
  googleReviewSummary: text('google_review_summary'),
  googlePlaceId: text('google_place_id'),
  googlePhotosJson: jsonb('google_photos_json').$type<
    Array<{ url: string; authorName?: string | null; authorUri?: string | null }> | null
  >(),
  googleReviewsJson: jsonb('google_reviews_json').$type<
    Array<{
      authorName: string;
      authorUri?: string | null;
      rating: number;
      relativeTime?: string | null;
      text: string;
    }> | null
  >(),
  googleSyncedAt: text('google_synced_at'),
});

export const locationShifts = pgTable('location_shifts', {
  id: text('id').primaryKey(),
  locationId: text('location_id')
    .notNull()
    .references(() => practiceLocations.id, { onDelete: 'cascade' }),
  shiftName: text('shift_name').notNull(),
  startTime: text('start_time').notNull(),
  endTime: text('end_time').notNull(),
  description: text('description').notNull().default(''),
});

export const practiceAdmins = pgTable('practice_admins', {
  id: text('id').primaryKey(),
  userId: text('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  locationId: text('location_id')
    .notNull()
    .references(() => practiceLocations.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  position: text('position').notNull(),
});

export const placements = pgTable('placements', {
  id: text('id').primaryKey(),
  studentId: text('student_id')
    .notNull()
    .references(() => students.id, { onDelete: 'cascade' }),
  locationId: text('location_id')
    .notNull()
    .references(() => practiceLocations.id, { onDelete: 'cascade' }),
  practiceAdminId: text('practice_admin_id').notNull(),
  teacherId: text('teacher_id').notNull(),
  startDate: text('start_date').notNull(),
  endDate: text('end_date').notNull(),
  practiceDays: jsonb('practice_days').$type<number[]>().notNull(),
  shiftName: text('shift_name').notNull(),
  checkInStart: text('check_in_start').notNull(),
  checkOutEnd: text('check_out_end').notNull(),
  radiusMeters: integer('radius_meters').notNull(),
  assignedDivision: text('assigned_division'),
  status: text('status').notNull(),
});

export const schedules = pgTable('schedules', {
  id: text('id').primaryKey(),
  placementId: text('placement_id')
    .notNull()
    .references(() => placements.id, { onDelete: 'cascade' }),
  studentId: text('student_id')
    .notNull()
    .references(() => students.id, { onDelete: 'cascade' }),
  date: text('date').notNull(),
  shiftName: text('shift_name').notNull(),
  startTime: text('start_time').notNull(),
  endTime: text('end_time').notNull(),
  taskRole: text('task_role'),
  isHoliday: boolean('is_holiday').notNull().default(false),
});

export const attendanceRecords = pgTable('attendance_records', {
  id: text('id').primaryKey(),
  studentId: text('student_id')
    .notNull()
    .references(() => students.id, { onDelete: 'cascade' }),
  placementId: text('placement_id').notNull(),
  locationId: text('location_id').notNull(),
  date: text('date').notNull(),
  shiftName: text('shift_name').notNull(),
  taskRole: text('task_role').notNull(),
  attendanceType: text('attendance_type').notNull().default('praktek_ditempat'),
  externalTaskDetail: text('external_task_detail'),
  checkInTime: text('check_in_time'),
  checkOutTime: text('check_out_time'),
  checkOutStatus: text('check_out_status'),
  overtimeConfirmed: boolean('overtime_confirmed').notNull().default(false),
  overtimeMinutes: integer('overtime_minutes'),
  overtimeNote: text('overtime_note'),
  checkInLat: doublePrecision('check_in_lat'),
  checkInLng: doublePrecision('check_in_lng'),
  checkInAccuracyMeters: integer('check_in_accuracy_meters'),
  distanceMeters: integer('distance_meters'),
  deviceInfo: text('device_info').notNull(),
  qrVerified: boolean('qr_verified').notNull().default(false),
  photoProofName: text('photo_proof_name'),
  photoProofUrl: text('photo_proof_url'),
  attendanceStatus: text('attendance_status').notNull(),
  validationStatus: text('validation_status').notNull(),
  incompleteWarning: boolean('incomplete_warning').notNull().default(false),
});

export const attendanceValidations = pgTable('attendance_validations', {
  id: text('id').primaryKey(),
  attendanceId: text('attendance_id')
    .notNull()
    .references(() => attendanceRecords.id, { onDelete: 'cascade' }),
  validatorId: text('validator_id').notNull(),
  checkInVerdict: text('check_in_verdict').notNull(),
  checkOutVerdict: text('check_out_verdict').notNull(),
  finalAttendanceStatus: text('final_attendance_status').notNull(),
  activityAlignment: text('activity_alignment').notNull(),
  scores: jsonb('scores')
    .$type<{
      sikap: number;
      disiplin: number;
      keterampilan: number;
      inisiatif: number;
    }>()
    .notNull(),
  notes: text('notes').notNull(),
  followUpFlag: text('follow_up_flag').notNull(),
  validatedAt: text('validated_at').notNull(),
  teacherValidatorId: text('teacher_validator_id'),
  teacherValidatorName: text('teacher_validator_name'),
  teacherVerdict: text('teacher_verdict'),
  teacherNotes: text('teacher_notes'),
  teacherValidatedAt: text('teacher_validated_at'),
});

export const attendanceCorrections = pgTable('attendance_corrections', {
  id: text('id').primaryKey(),
  attendanceId: text('attendance_id')
    .notNull()
    .references(() => attendanceRecords.id, { onDelete: 'cascade' }),
  studentId: text('student_id').notNull(),
  requestedByUserId: text('requested_by_user_id').notNull(),
  issueType: text('issue_type').notNull(),
  beforeSnapshot: jsonb('before_snapshot')
    .$type<{
      checkInTime: string | null;
      checkOutTime: string | null;
      attendanceStatus: string;
    }>()
    .notNull(),
  proposedChange: jsonb('proposed_change')
    .$type<{
      checkInTime: string | null;
      checkOutTime: string | null;
      attendanceStatus: string;
    }>()
    .notNull(),
  reason: text('reason').notNull(),
  evidenceFileName: text('evidence_file_name'),
  status: text('status').notNull(),
  reviewedByUserId: text('reviewed_by_user_id'),
  reviewedAt: text('reviewed_at'),
  reviewNote: text('review_note'),
  createdAt: text('created_at').notNull(),
});

export const leaveRequests = pgTable('leave_requests', {
  id: text('id').primaryKey(),
  kind: text('kind').notNull(),
  studentId: text('student_id')
    .notNull()
    .references(() => students.id, { onDelete: 'cascade' }),
  placementId: text('placement_id').notNull(),
  targetDate: text('target_date').notNull(),
  durationDays: integer('duration_days').notNull(),
  reason: text('reason').notNull(),
  letterType: text('letter_type').notNull(),
  attachmentName: text('attachment_name').notNull(),
  attachmentUrl: text('attachment_url'),
  isLateRequest: boolean('is_late_request').notNull().default(false),
  status: text('status').notNull(),
  submittedAt: text('submitted_at').notNull(),
  reviewedByUserId: text('reviewed_by_user_id'),
  reviewNote: text('review_note'),
});

export const dailyJournals = pgTable('daily_journals', {
  id: text('id').primaryKey(),
  studentId: text('student_id')
    .notNull()
    .references(() => students.id, { onDelete: 'cascade' }),
  placementId: text('placement_id').notNull(),
  locationId: text('location_id').notNull(),
  date: text('date').notNull(),
  periodStartDate: text('period_start_date'),
  periodEndDate: text('period_end_date'),
  shiftName: text('shift_name').notNull(),
  startTime: text('start_time').notNull(),
  endTime: text('end_time').notNull(),
  competency: text('competency').notNull(),
  activities: text('activities').notNull(),
  outcomes: text('outcomes').notNull(),
  obstacles: text('obstacles').notNull(),
  solutions: text('solutions').notNull(),
  reflection: text('reflection').notNull(),
  documentationName: text('documentation_name'),
  evidenceUrl: text('evidence_url'),
  status: text('status').notNull(),
  attendanceMismatch: boolean('attendance_mismatch').notNull().default(false),
  studentRevisionNote: text('student_revision_note'),
  updatedAt: text('updated_at').notNull(),
});

export const journalReviews = pgTable('journal_reviews', {
  id: text('id').primaryKey(),
  journalId: text('journal_id')
    .notNull()
    .references(() => dailyJournals.id, { onDelete: 'cascade' }),
  reviewerUserId: text('reviewer_user_id').notNull(),
  reviewerRole: text('reviewer_role').notNull(),
  reviewerName: text('reviewer_name').notNull(),
  comment: text('comment').notNull(),
  followUpInstruction: text('follow_up_instruction'),
  starRating: integer('star_rating').notNull().default(5),
  starNote: text('star_note'),
  verdict: text('verdict').notNull(),
  createdAt: text('created_at').notNull(),
});

export const warnings = pgTable('warnings', {
  id: text('id').primaryKey(),
  studentId: text('student_id')
    .notNull()
    .references(() => students.id, { onDelete: 'cascade' }),
  locationId: text('location_id').notNull(),
  teacherId: text('teacher_id').notNull(),
  priority: text('priority').notNull(),
  category: text('category').notNull(),
  title: text('title').notNull(),
  description: text('description').notNull(),
  source: text('source').notNull(),
  status: text('status').notNull(),
  followUpNotes: text('follow_up_notes').notNull(),
  studentResponse: text('student_response'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const activityLogs = pgTable('activity_logs', {
  id: text('id').primaryKey(),
  timestamp: text('timestamp').notNull(),
  userId: text('user_id').notNull(),
  userName: text('user_name').notNull(),
  userRole: text('user_role').notNull(),
  action: text('action').notNull(),
  module: text('module').notNull(),
  recordId: text('record_id').notNull(),
  beforeData: text('before_data'),
  afterData: text('after_data'),
  reason: text('reason').notNull(),
  ipAddress: text('ip_address').notNull(),
  device: text('device').notNull(),
  result: text('result').notNull(),
  approvalId: text('approval_id'),
  isFlagged: boolean('is_flagged').notNull().default(false),
  flagLabel: text('flag_label'),
});

export const loginLogs = pgTable('login_logs', {
  id: text('id').primaryKey(),
  timestamp: text('timestamp').notNull(),
  email: text('email').notNull(),
  userName: text('user_name').notNull(),
  role: text('role').notNull(),
  status: text('status').notNull(),
  ipAddress: text('ip_address').notNull(),
  device: text('device').notNull(),
  note: text('note').notNull(),
});

export const systemSettings = pgTable('system_settings', {
  id: text('id').primaryKey(),
  lateGraceMinutes: integer('late_grace_minutes').notNull(),
  defaultRadiusMeters: integer('default_radius_meters').notNull(),
  maxGpsAccuracyMeters: integer('max_gps_accuracy_meters').notNull(),
  lateRepeatThreshold: integer('late_repeat_threshold').notNull(),
  consecutiveAlpaThreshold: integer('consecutive_alpa_threshold').notNull(),
  validationDelayHours: integer('validation_delay_hours').notNull(),
  overdueJournalDays: integer('overdue_journal_days').notNull(),
  countLateAsPresent: boolean('count_late_as_present').notNull(),
  excludeExcusedFromDenominator: boolean('exclude_excused_from_denominator').notNull(),
  requireDynamicQr: boolean('require_dynamic_qr').notNull(),
  allowParentSickNote: boolean('allow_parent_sick_note').notNull(),
  activeArchiveId: text('active_archive_id'),
});

export const otpMailConfigs = pgTable('otp_mail_configs', {
  id: text('id').primaryKey(),
  provider: text('provider').notNull().default('disabled'), // smtp | resend | disabled
  fromName: text('from_name').notNull().default('SimaPraktik HITS'),
  fromEmail: text('from_email').notNull().default(''),
  resendApiKeyEnc: text('resend_api_key_enc'),
  smtpHost: text('smtp_host'),
  smtpPort: integer('smtp_port'),
  smtpSecure: boolean('smtp_secure').notNull().default(true),
  smtpUser: text('smtp_user'),
  smtpPassEnc: text('smtp_pass_enc'),
  updatedByUserId: text('updated_by_user_id'),
  updatedByName: text('updated_by_name'),
  updatedAt: text('updated_at').notNull(),
});

export const sessionArchives = pgTable('session_archives', {
  id: text('id').primaryKey(),
  title: text('title').notNull(),
  academicYear: text('academic_year').notNull(),
  createdAt: text('created_at').notNull(),
  createdByUserId: text('created_by_user_id').notNull(),
  createdByName: text('created_by_name').notNull(),
  summaryJson: jsonb('summary_json')
    .$type<{
      totalStudents: number;
      totalPlacements: number;
      totalAttendance: number;
      totalJournals: number;
      totalValidations: number;
      totalUsers: number;
      totalLocations: number;
    }>()
    .notNull(),
  snapshotJson: jsonb('snapshot_json').$type<Record<string, unknown>>().notNull(),
});

export const teacherVisits = pgTable('teacher_visits', {
  id: text('id').primaryKey(),
  teacherId: text('teacher_id').notNull(),
  teacherUserId: text('teacher_user_id').notNull(),
  teacherName: text('teacher_name').notNull(),
  locationId: text('location_id').notNull(),
  locationName: text('location_name').notNull(),
  visitDate: text('visit_date').notNull(),
  adminContactName: text('admin_contact_name').notNull(),
  activityDescription: text('activity_description').notNull(),
  obstacles: text('obstacles').notNull(),
  specialNotes: text('special_notes').notNull(),
  adminInterviewSummary: text('admin_interview_summary').notNull(),
  attachmentName: text('attachment_name'),
  attachmentDataUrl: text('attachment_data_url'),
  observationsJson: jsonb('observations_json')
    .$type<
      Array<{
        studentId: string;
        studentName: string;
        nis: string;
        className: string;
        lastAttendancePosition: string;
        lastAttendanceDate: string | null;
        lastAttendanceTime: string | null;
        disciplineScore: number;
        workAttitudeEthicsScore: number;
        initiativeLearningScore: number;
        competencyPerformanceScore: number;
        note?: string | null;
      }>
    >()
    .notNull(),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const usersRelations = relations(users, ({ many }) => ({
  otpVerifications: many(otpVerifications),
  students: many(students),
  teachers: many(teachers),
  practiceAdmins: many(practiceAdmins),
}));

export const studentsRelations = relations(students, ({ one, many }) => ({
  user: one(users, {
    fields: [students.userId],
    references: [users.id],
  }),
  placements: many(placements),
  schedules: many(schedules),
  attendanceRecords: many(attendanceRecords),
  dailyJournals: many(dailyJournals),
  leaveRequests: many(leaveRequests),
  warnings: many(warnings),
}));

export const dailyJournalsRelations = relations(dailyJournals, ({ one, many }) => ({
  student: one(students, {
    fields: [dailyJournals.studentId],
    references: [students.id],
  }),
  reviews: many(journalReviews),
}));

export const journalReviewsRelations = relations(journalReviews, ({ one }) => ({
  journal: one(dailyJournals, {
    fields: [journalReviews.journalId],
    references: [dailyJournals.id],
  }),
}));
