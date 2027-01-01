var __defProp = Object.defineProperty;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __esm = (fn, res) => function __init() {
  return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
};
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// src/db/schema.ts
var schema_exports = {};
__export(schema_exports, {
  activityLogs: () => activityLogs,
  attendanceCorrections: () => attendanceCorrections,
  attendanceRecords: () => attendanceRecords,
  attendanceValidations: () => attendanceValidations,
  dailyJournals: () => dailyJournals,
  dailyJournalsRelations: () => dailyJournalsRelations,
  journalReviews: () => journalReviews,
  journalReviewsRelations: () => journalReviewsRelations,
  leaveRequests: () => leaveRequests,
  locationShifts: () => locationShifts,
  loginLogs: () => loginLogs,
  otpMailConfigs: () => otpMailConfigs,
  otpVerifications: () => otpVerifications,
  placements: () => placements,
  practiceAdmins: () => practiceAdmins,
  practiceLocations: () => practiceLocations,
  schedules: () => schedules,
  sessionArchives: () => sessionArchives,
  students: () => students,
  studentsRelations: () => studentsRelations,
  systemSettings: () => systemSettings,
  teacherVisits: () => teacherVisits,
  teachers: () => teachers,
  users: () => users,
  usersRelations: () => usersRelations,
  warnings: () => warnings
});
import { relations } from "drizzle-orm";
import {
  boolean,
  doublePrecision,
  integer,
  jsonb,
  pgTable,
  text,
  uniqueIndex
} from "drizzle-orm/pg-core";
var users, otpVerifications, teachers, students, practiceLocations, locationShifts, practiceAdmins, placements, schedules, attendanceRecords, attendanceValidations, attendanceCorrections, leaveRequests, dailyJournals, journalReviews, warnings, activityLogs, loginLogs, systemSettings, otpMailConfigs, sessionArchives, teacherVisits, usersRelations, studentsRelations, dailyJournalsRelations, journalReviewsRelations;
var init_schema = __esm({
  "src/db/schema.ts"() {
    users = pgTable(
      "users",
      {
        id: text("id").primaryKey(),
        uid: text("uid").unique(),
        name: text("name").notNull(),
        email: text("email").notNull().unique(),
        phone: text("phone").notNull(),
        passwordHash: text("password_hash").notNull(),
        role: text("role").notNull(),
        // super_admin | guru | admin_industri | siswa
        status: text("status").notNull(),
        // pending_approval | active | locked
        identityNumber: text("identity_number").notNull(),
        nik: text("nik"),
        registeredClass: text("registered_class"),
        registeredMajor: text("registered_major"),
        otpVerified: boolean("otp_verified").notNull().default(false),
        mustChangePassword: boolean("must_change_password").notNull().default(false),
        avatarUrl: text("avatar_url"),
        instagramUrl: text("instagram_url"),
        tiktokUrl: text("tiktok_url"),
        linkedinUrl: text("linkedin_url"),
        otherSocialUrl: text("other_social_url"),
        createdAt: text("created_at").notNull()
      },
      (table) => [uniqueIndex("users_nik_unique").on(table.nik)]
    );
    otpVerifications = pgTable("otp_verifications", {
      id: text("id").primaryKey(),
      userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
      email: text("email").notNull(),
      codeSalt: text("code_salt").notNull(),
      codeHash: text("code_hash").notNull(),
      attempts: integer("attempts").notNull().default(0),
      maxAttempts: integer("max_attempts").notNull().default(5),
      expiresAt: text("expires_at").notNull(),
      lastSentAt: text("last_sent_at").notNull(),
      consumedAt: text("consumed_at"),
      createdAt: text("created_at").notNull()
    });
    teachers = pgTable("teachers", {
      id: text("id").primaryKey(),
      userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
      nip: text("nip").notNull(),
      name: text("name").notNull(),
      department: text("department").notNull()
    });
    students = pgTable(
      "students",
      {
        id: text("id").primaryKey(),
        userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
        nis: text("nis").notNull(),
        nik: text("nik"),
        name: text("name").notNull(),
        className: text("class_name").notNull(),
        major: text("major").notNull(),
        teacherId: text("teacher_id").notNull(),
        journalUnlockCount: integer("journal_unlock_count").notNull().default(0),
        journalLockBypassDate: text("journal_lock_bypass_date"),
        lastJournalUnlockBy: text("last_journal_unlock_by"),
        birthPlace: text("birth_place"),
        birthDate: text("birth_date"),
        gender: text("gender"),
        religion: text("religion"),
        address: text("address"),
        parentName: text("parent_name"),
        parentPhone: text("parent_phone"),
        personalSummary: text("personal_summary"),
        languages: text("languages"),
        skills: text("skills"),
        certifications: text("certifications"),
        organizations: text("organizations"),
        hobbies: text("hobbies"),
        heightCm: integer("height_cm"),
        weightKg: integer("weight_kg"),
        profileCompletedAt: text("profile_completed_at")
      },
      (table) => [
        uniqueIndex("students_nis_unique").on(table.nis),
        uniqueIndex("students_nik_unique").on(table.nik)
      ]
    );
    practiceLocations = pgTable("practice_locations", {
      id: text("id").primaryKey(),
      name: text("name").notNull(),
      industrySector: text("industry_sector").notNull(),
      address: text("address").notNull(),
      latitude: doublePrecision("latitude").notNull(),
      longitude: doublePrecision("longitude").notNull(),
      radiusMeters: integer("radius_meters").notNull(),
      dynamicQrCode: text("dynamic_qr_code").notNull(),
      qrUpdatedAt: text("qr_updated_at").notNull(),
      googleViewUrl: text("google_view_url"),
      googlePhotoUrl: text("google_photo_url"),
      googleRating: doublePrecision("google_rating"),
      googleReviewCount: integer("google_review_count"),
      googleReviewSummary: text("google_review_summary"),
      googlePlaceId: text("google_place_id"),
      googlePhotosJson: jsonb("google_photos_json").$type(),
      googleReviewsJson: jsonb("google_reviews_json").$type(),
      googleSyncedAt: text("google_synced_at")
    });
    locationShifts = pgTable("location_shifts", {
      id: text("id").primaryKey(),
      locationId: text("location_id").notNull().references(() => practiceLocations.id, { onDelete: "cascade" }),
      shiftName: text("shift_name").notNull(),
      startTime: text("start_time").notNull(),
      endTime: text("end_time").notNull(),
      description: text("description").notNull().default("")
    });
    practiceAdmins = pgTable("practice_admins", {
      id: text("id").primaryKey(),
      userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
      locationId: text("location_id").notNull().references(() => practiceLocations.id, { onDelete: "cascade" }),
      name: text("name").notNull(),
      position: text("position").notNull()
    });
    placements = pgTable("placements", {
      id: text("id").primaryKey(),
      studentId: text("student_id").notNull().references(() => students.id, { onDelete: "cascade" }),
      locationId: text("location_id").notNull().references(() => practiceLocations.id, { onDelete: "cascade" }),
      practiceAdminId: text("practice_admin_id").notNull(),
      teacherId: text("teacher_id").notNull(),
      startDate: text("start_date").notNull(),
      endDate: text("end_date").notNull(),
      practiceDays: jsonb("practice_days").$type().notNull(),
      shiftName: text("shift_name").notNull(),
      checkInStart: text("check_in_start").notNull(),
      checkOutEnd: text("check_out_end").notNull(),
      radiusMeters: integer("radius_meters").notNull(),
      assignedDivision: text("assigned_division"),
      status: text("status").notNull()
    });
    schedules = pgTable("schedules", {
      id: text("id").primaryKey(),
      placementId: text("placement_id").notNull().references(() => placements.id, { onDelete: "cascade" }),
      studentId: text("student_id").notNull().references(() => students.id, { onDelete: "cascade" }),
      date: text("date").notNull(),
      shiftName: text("shift_name").notNull(),
      startTime: text("start_time").notNull(),
      endTime: text("end_time").notNull(),
      taskRole: text("task_role"),
      isHoliday: boolean("is_holiday").notNull().default(false)
    });
    attendanceRecords = pgTable("attendance_records", {
      id: text("id").primaryKey(),
      studentId: text("student_id").notNull().references(() => students.id, { onDelete: "cascade" }),
      placementId: text("placement_id").notNull(),
      locationId: text("location_id").notNull(),
      date: text("date").notNull(),
      shiftName: text("shift_name").notNull(),
      taskRole: text("task_role").notNull(),
      attendanceType: text("attendance_type").notNull().default("praktek_ditempat"),
      externalTaskDetail: text("external_task_detail"),
      checkInTime: text("check_in_time"),
      checkOutTime: text("check_out_time"),
      checkOutStatus: text("check_out_status"),
      overtimeConfirmed: boolean("overtime_confirmed").notNull().default(false),
      overtimeMinutes: integer("overtime_minutes"),
      overtimeNote: text("overtime_note"),
      checkInLat: doublePrecision("check_in_lat"),
      checkInLng: doublePrecision("check_in_lng"),
      checkInAccuracyMeters: integer("check_in_accuracy_meters"),
      distanceMeters: integer("distance_meters"),
      deviceInfo: text("device_info").notNull(),
      qrVerified: boolean("qr_verified").notNull().default(false),
      photoProofName: text("photo_proof_name"),
      photoProofUrl: text("photo_proof_url"),
      attendanceStatus: text("attendance_status").notNull(),
      validationStatus: text("validation_status").notNull(),
      incompleteWarning: boolean("incomplete_warning").notNull().default(false)
    });
    attendanceValidations = pgTable("attendance_validations", {
      id: text("id").primaryKey(),
      attendanceId: text("attendance_id").notNull().references(() => attendanceRecords.id, { onDelete: "cascade" }),
      validatorId: text("validator_id").notNull(),
      checkInVerdict: text("check_in_verdict").notNull(),
      checkOutVerdict: text("check_out_verdict").notNull(),
      finalAttendanceStatus: text("final_attendance_status").notNull(),
      activityAlignment: text("activity_alignment").notNull(),
      scores: jsonb("scores").$type().notNull(),
      notes: text("notes").notNull(),
      followUpFlag: text("follow_up_flag").notNull(),
      validatedAt: text("validated_at").notNull(),
      teacherValidatorId: text("teacher_validator_id"),
      teacherValidatorName: text("teacher_validator_name"),
      teacherVerdict: text("teacher_verdict"),
      teacherNotes: text("teacher_notes"),
      teacherValidatedAt: text("teacher_validated_at")
    });
    attendanceCorrections = pgTable("attendance_corrections", {
      id: text("id").primaryKey(),
      attendanceId: text("attendance_id").notNull().references(() => attendanceRecords.id, { onDelete: "cascade" }),
      studentId: text("student_id").notNull(),
      requestedByUserId: text("requested_by_user_id").notNull(),
      issueType: text("issue_type").notNull(),
      beforeSnapshot: jsonb("before_snapshot").$type().notNull(),
      proposedChange: jsonb("proposed_change").$type().notNull(),
      reason: text("reason").notNull(),
      evidenceFileName: text("evidence_file_name"),
      status: text("status").notNull(),
      reviewedByUserId: text("reviewed_by_user_id"),
      reviewedAt: text("reviewed_at"),
      reviewNote: text("review_note"),
      createdAt: text("created_at").notNull()
    });
    leaveRequests = pgTable("leave_requests", {
      id: text("id").primaryKey(),
      kind: text("kind").notNull(),
      studentId: text("student_id").notNull().references(() => students.id, { onDelete: "cascade" }),
      placementId: text("placement_id").notNull(),
      targetDate: text("target_date").notNull(),
      durationDays: integer("duration_days").notNull(),
      reason: text("reason").notNull(),
      letterType: text("letter_type").notNull(),
      attachmentName: text("attachment_name").notNull(),
      attachmentUrl: text("attachment_url"),
      isLateRequest: boolean("is_late_request").notNull().default(false),
      status: text("status").notNull(),
      submittedAt: text("submitted_at").notNull(),
      reviewedByUserId: text("reviewed_by_user_id"),
      reviewNote: text("review_note")
    });
    dailyJournals = pgTable("daily_journals", {
      id: text("id").primaryKey(),
      studentId: text("student_id").notNull().references(() => students.id, { onDelete: "cascade" }),
      placementId: text("placement_id").notNull(),
      locationId: text("location_id").notNull(),
      date: text("date").notNull(),
      periodStartDate: text("period_start_date"),
      periodEndDate: text("period_end_date"),
      shiftName: text("shift_name").notNull(),
      startTime: text("start_time").notNull(),
      endTime: text("end_time").notNull(),
      competency: text("competency").notNull(),
      activities: text("activities").notNull(),
      outcomes: text("outcomes").notNull(),
      obstacles: text("obstacles").notNull(),
      solutions: text("solutions").notNull(),
      reflection: text("reflection").notNull(),
      documentationName: text("documentation_name"),
      evidenceUrl: text("evidence_url"),
      status: text("status").notNull(),
      attendanceMismatch: boolean("attendance_mismatch").notNull().default(false),
      studentRevisionNote: text("student_revision_note"),
      updatedAt: text("updated_at").notNull()
    });
    journalReviews = pgTable("journal_reviews", {
      id: text("id").primaryKey(),
      journalId: text("journal_id").notNull().references(() => dailyJournals.id, { onDelete: "cascade" }),
      reviewerUserId: text("reviewer_user_id").notNull(),
      reviewerRole: text("reviewer_role").notNull(),
      reviewerName: text("reviewer_name").notNull(),
      comment: text("comment").notNull(),
      followUpInstruction: text("follow_up_instruction"),
      starRating: integer("star_rating").notNull().default(5),
      starNote: text("star_note"),
      verdict: text("verdict").notNull(),
      createdAt: text("created_at").notNull()
    });
    warnings = pgTable("warnings", {
      id: text("id").primaryKey(),
      studentId: text("student_id").notNull().references(() => students.id, { onDelete: "cascade" }),
      locationId: text("location_id").notNull(),
      teacherId: text("teacher_id").notNull(),
      priority: text("priority").notNull(),
      category: text("category").notNull(),
      title: text("title").notNull(),
      description: text("description").notNull(),
      source: text("source").notNull(),
      status: text("status").notNull(),
      followUpNotes: text("follow_up_notes").notNull(),
      studentResponse: text("student_response"),
      createdAt: text("created_at").notNull(),
      updatedAt: text("updated_at").notNull()
    });
    activityLogs = pgTable("activity_logs", {
      id: text("id").primaryKey(),
      timestamp: text("timestamp").notNull(),
      userId: text("user_id").notNull(),
      userName: text("user_name").notNull(),
      userRole: text("user_role").notNull(),
      action: text("action").notNull(),
      module: text("module").notNull(),
      recordId: text("record_id").notNull(),
      beforeData: text("before_data"),
      afterData: text("after_data"),
      reason: text("reason").notNull(),
      ipAddress: text("ip_address").notNull(),
      device: text("device").notNull(),
      result: text("result").notNull(),
      approvalId: text("approval_id"),
      isFlagged: boolean("is_flagged").notNull().default(false),
      flagLabel: text("flag_label")
    });
    loginLogs = pgTable("login_logs", {
      id: text("id").primaryKey(),
      timestamp: text("timestamp").notNull(),
      email: text("email").notNull(),
      userName: text("user_name").notNull(),
      role: text("role").notNull(),
      status: text("status").notNull(),
      ipAddress: text("ip_address").notNull(),
      device: text("device").notNull(),
      note: text("note").notNull()
    });
    systemSettings = pgTable("system_settings", {
      id: text("id").primaryKey(),
      lateGraceMinutes: integer("late_grace_minutes").notNull(),
      defaultRadiusMeters: integer("default_radius_meters").notNull(),
      maxGpsAccuracyMeters: integer("max_gps_accuracy_meters").notNull(),
      lateRepeatThreshold: integer("late_repeat_threshold").notNull(),
      consecutiveAlpaThreshold: integer("consecutive_alpa_threshold").notNull(),
      validationDelayHours: integer("validation_delay_hours").notNull(),
      overdueJournalDays: integer("overdue_journal_days").notNull(),
      countLateAsPresent: boolean("count_late_as_present").notNull(),
      excludeExcusedFromDenominator: boolean("exclude_excused_from_denominator").notNull(),
      requireDynamicQr: boolean("require_dynamic_qr").notNull(),
      allowParentSickNote: boolean("allow_parent_sick_note").notNull(),
      activeArchiveId: text("active_archive_id")
    });
    otpMailConfigs = pgTable("otp_mail_configs", {
      id: text("id").primaryKey(),
      provider: text("provider").notNull().default("disabled"),
      // smtp | resend | disabled
      fromName: text("from_name").notNull().default("SimaPraktik HITS"),
      fromEmail: text("from_email").notNull().default(""),
      resendApiKeyEnc: text("resend_api_key_enc"),
      smtpHost: text("smtp_host"),
      smtpPort: integer("smtp_port"),
      smtpSecure: boolean("smtp_secure").notNull().default(true),
      smtpUser: text("smtp_user"),
      smtpPassEnc: text("smtp_pass_enc"),
      updatedByUserId: text("updated_by_user_id"),
      updatedByName: text("updated_by_name"),
      updatedAt: text("updated_at").notNull()
    });
    sessionArchives = pgTable("session_archives", {
      id: text("id").primaryKey(),
      title: text("title").notNull(),
      academicYear: text("academic_year").notNull(),
      createdAt: text("created_at").notNull(),
      createdByUserId: text("created_by_user_id").notNull(),
      createdByName: text("created_by_name").notNull(),
      summaryJson: jsonb("summary_json").$type().notNull(),
      snapshotJson: jsonb("snapshot_json").$type().notNull()
    });
    teacherVisits = pgTable("teacher_visits", {
      id: text("id").primaryKey(),
      teacherId: text("teacher_id").notNull(),
      teacherUserId: text("teacher_user_id").notNull(),
      teacherName: text("teacher_name").notNull(),
      locationId: text("location_id").notNull(),
      locationName: text("location_name").notNull(),
      visitDate: text("visit_date").notNull(),
      adminContactName: text("admin_contact_name").notNull(),
      activityDescription: text("activity_description").notNull(),
      obstacles: text("obstacles").notNull(),
      specialNotes: text("special_notes").notNull(),
      adminInterviewSummary: text("admin_interview_summary").notNull(),
      attachmentName: text("attachment_name"),
      attachmentDataUrl: text("attachment_data_url"),
      observationsJson: jsonb("observations_json").$type().notNull(),
      createdAt: text("created_at").notNull(),
      updatedAt: text("updated_at").notNull()
    });
    usersRelations = relations(users, ({ many }) => ({
      otpVerifications: many(otpVerifications),
      students: many(students),
      teachers: many(teachers),
      practiceAdmins: many(practiceAdmins)
    }));
    studentsRelations = relations(students, ({ one, many }) => ({
      user: one(users, {
        fields: [students.userId],
        references: [users.id]
      }),
      placements: many(placements),
      schedules: many(schedules),
      attendanceRecords: many(attendanceRecords),
      dailyJournals: many(dailyJournals),
      leaveRequests: many(leaveRequests),
      warnings: many(warnings)
    }));
    dailyJournalsRelations = relations(dailyJournals, ({ one, many }) => ({
      student: one(students, {
        fields: [dailyJournals.studentId],
        references: [students.id]
      }),
      reviews: many(journalReviews)
    }));
    journalReviewsRelations = relations(journalReviews, ({ one }) => ({
      journal: one(dailyJournals, {
        fields: [journalReviews.journalId],
        references: [dailyJournals.id]
      })
    }));
  }
});

// src/db/index.ts
import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
function sanitizeConnectionString(raw) {
  if (!raw) return void 0;
  let value = raw.trim();
  if (value.startsWith("DATABASE_URL=")) {
    value = value.slice("DATABASE_URL=".length).trim();
  }
  if (value.startsWith('"') && value.endsWith('"') || value.startsWith("'") && value.endsWith("'")) {
    value = value.slice(1, -1).trim();
  }
  return value || void 0;
}
function getConfiguredDatabaseUrl() {
  return sanitizeConnectionString(process.env.DATABASE_URL) || sanitizeConnectionString(process.env.POSTGRES_URL) || sanitizeConnectionString(process.env.POSTGRES_PRISMA_URL);
}
function getDatabaseConfigSummary() {
  const databaseUrl = getConfiguredDatabaseUrl();
  const hasSqlHost = Boolean(process.env.SQL_HOST?.trim());
  let hostPreview = null;
  let validUrlFormat = false;
  if (databaseUrl) {
    try {
      const parsed = new URL(databaseUrl);
      hostPreview = parsed.hostname || null;
      validUrlFormat = Boolean(parsed.hostname);
    } catch {
      validUrlFormat = false;
    }
  } else if (hasSqlHost) {
    hostPreview = process.env.SQL_HOST?.trim() || null;
    validUrlFormat = true;
  }
  return {
    configured: Boolean(databaseUrl || hasSqlHost),
    mode: databaseUrl ? "database_url" : hasSqlHost ? "cloud_sql" : "unconfigured",
    validUrlFormat,
    hostPreview
  };
}
function extractPgErrorInfo(error) {
  let current = error;
  let code;
  let message = "";
  for (let depth = 0; depth < 4 && current; depth++) {
    if (!code && typeof current.code === "string" && current.code) {
      code = current.code;
    }
    if (typeof current.message === "string" && current.message) {
      message = current.message;
    }
    current = current.cause;
  }
  return { code, message };
}
function isTransientConnectionError(error) {
  const { code, message } = extractPgErrorInfo(error);
  if (code && ["ECONNRESET", "ETIMEDOUT", "EPIPE", "57P01", "57P02", "57P03", "08006", "08003"].includes(
    code
  )) {
    return true;
  }
  return /connection terminated unexpectedly|terminating connection|cannot use a pool after calling end|connection ended unexpectedly|socket hang up/i.test(
    message
  );
}
function isMissingColumnError(error) {
  const { code, message } = extractPgErrorInfo(error);
  return code === "42703" || code === "42P01" || /column\s+"[^"]+"\s+of\s+relation/i.test(message) || /column\s+[^\s]+\s+does\s+not\s+exist/i.test(message) || /relation\s+"[^"]+"\s+does\s+not\s+exist/i.test(message);
}
function diagnoseDatabaseError(error) {
  const cfg = getDatabaseConfigSummary();
  if (!cfg.configured) {
    return "DATABASE_URL belum diatur di Environment Variables Vercel.";
  }
  if (cfg.mode === "database_url" && !cfg.validUrlFormat) {
    return "Format DATABASE_URL di Environment Variables tidak valid.";
  }
  const { code, message } = extractPgErrorInfo(error);
  if (code === "42P01" || /relation\s+"[^"]+"\s+does\s+not\s+exist/i.test(message)) {
    return 'Tabel database belum dibuat di Neon. Jalankan "npm run db:push" menggunakan DATABASE_URL Neon Anda.';
  }
  if (code === "42703" || /column\s+"[^"]+"\s+of\s+relation/i.test(message) || /column\s+[^\s]+\s+does\s+not\s+exist/i.test(message)) {
    return 'Skema kolom database belum sinkron (42703). Jalankan "npm run db:push" menggunakan owner database.';
  }
  if (code === "42501") {
    return 'Hak akses database tidak mencukupi untuk mengubah skema tabel (42501). Jalankan "npm run db:push" memakai kredensial pemilik database.';
  }
  if (code === "28P01" || /password authentication failed/i.test(message)) {
    return "Autentikasi PostgreSQL gagal. Periksa username/password DATABASE_URL Neon di Vercel.";
  }
  if (code === "3D000" || /database\s+"[^"]+"\s+does\s+not\s+exist/i.test(message)) {
    return "Nama database pada DATABASE_URL tidak ditemukan di server PostgreSQL.";
  }
  if (code === "ECONNREFUSED") {
    return "Koneksi ke database ditolak (ECONNREFUSED). Pastikan DATABASE_URL di Vercel sudah benar.";
  }
  if (code === "ENOTFOUND" || code === "EAI_AGAIN") {
    return "Host database pada DATABASE_URL tidak dapat dijangkau (ENOTFOUND).";
  }
  if (code === "ETIMEDOUT" || /timeout/i.test(message)) {
    return "Koneksi ke server database timeout. Coba ulangi beberapa saat lagi.";
  }
  return code ? `Koneksi database gagal (${code}). Periksa konfigurasi DATABASE_URL dan skema tabel.` : "Database initialization failed. Please try again later.";
}
async function resetDatabasePool() {
  const oldPool = global._postgresPool;
  global._postgresPool = void 0;
  global._drizzleDb = void 0;
  if (oldPool) {
    try {
      await oldPool.end();
    } catch {
    }
  }
}
function getDrizzleDb() {
  const activePool = createPool();
  if (!global._drizzleDb) {
    global._drizzleDb = drizzle(activePool, { schema: schema_exports });
  }
  return global._drizzleDb;
}
async function withDbRetry(operation) {
  try {
    return await operation();
  } catch (firstError) {
    if (!isTransientConnectionError(firstError)) {
      throw firstError;
    }
    console.warn("[db-pool] Mengulang query setelah koneksi SQL terputus.");
    await resetDatabasePool();
    return await operation();
  }
}
async function checkDatabaseHealth() {
  const cfg = getDatabaseConfigSummary();
  if (!cfg.configured) {
    return {
      ...cfg,
      connected: false,
      tablesReady: false,
      errorCode: "MISSING_DATABASE_URL",
      errorMessage: "DATABASE_URL belum diatur di Environment Variables."
    };
  }
  try {
    return await withDbRetry(async () => {
      const activePool = createPool();
      await activePool.query("SELECT 1");
      const tableCheck = await activePool.query(
        "SELECT to_regclass('public.users') AS users_table"
      );
      const tablesReady = Boolean(tableCheck.rows[0]?.users_table);
      return {
        ...cfg,
        connected: true,
        tablesReady,
        errorCode: tablesReady ? null : "TABLES_NOT_PUSHED",
        errorMessage: tablesReady ? null : "Tabel database belum dibuat (jalankan npm run db:push)."
      };
    });
  } catch (error) {
    const { code } = extractPgErrorInfo(error);
    return {
      ...cfg,
      connected: false,
      tablesReady: false,
      errorCode: code || "DB_ERROR",
      errorMessage: diagnoseDatabaseError(error)
    };
  }
}
var Pool, createPool, db;
var init_db = __esm({
  "src/db/index.ts"() {
    init_schema();
    ({ Pool } = pg);
    createPool = () => {
      if (!global._postgresPool) {
        const databaseUrl = getConfiguredDatabaseUrl();
        const maxConnections = process.env.VERCEL ? 3 : 5;
        const commonConfig = {
          max: maxConnections,
          idleTimeoutMillis: 1e4,
          connectionTimeoutMillis: 1e4,
          keepAlive: true,
          keepAliveInitialDelayMillis: 5e3,
          allowExitOnIdle: true
        };
        const nextPool = databaseUrl ? new Pool({
          connectionString: databaseUrl,
          ssl: { rejectUnauthorized: false },
          ...commonConfig
        }) : new Pool({
          host: process.env.SQL_HOST,
          user: process.env.SQL_USER,
          password: process.env.SQL_PASSWORD,
          database: process.env.SQL_DB_NAME,
          ...commonConfig
        });
        nextPool.on("error", (err) => {
          const { code, message } = extractPgErrorInfo(err);
          if (isTransientConnectionError(err)) {
            console.warn(
              `[db-pool] Koneksi idle SQL terputus (${code || message}); pool akan membuat koneksi baru otomatis.`
            );
          } else {
            console.warn("[db-pool] Peringatan klien SQL:", code || message);
          }
        });
        global._postgresPool = nextPool;
      }
      return global._postgresPool;
    };
    db = new Proxy({}, {
      get(_target, prop, receiver) {
        const active = getDrizzleDb();
        const value = Reflect.get(active, prop, receiver);
        return typeof value === "function" ? value.bind(active) : value;
      }
    });
  }
});

// src/data/seedData.ts
function getTodayIsoDate(now = /* @__PURE__ */ new Date()) {
  const shifted = new Date(now.getTime() + 8 * 60 * 60 * 1e3);
  const y = shifted.getUTCFullYear();
  const m = String(shifted.getUTCMonth() + 1).padStart(2, "0");
  const d = String(shifted.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}
function addDaysIso(baseIso, offsetDays) {
  const date = /* @__PURE__ */ new Date(`${baseIso}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + offsetDays);
  return date.toISOString().slice(0, 10);
}
function createSeedDatabase() {
  const today = getTodayIsoDate();
  const dMinus1 = addDaysIso(today, -1);
  const dMinus2 = addDaysIso(today, -2);
  const dMinus3 = addDaysIso(today, -3);
  const dMinus4 = addDaysIso(today, -4);
  const dMinus5 = addDaysIso(today, -5);
  const dPlus2 = addDaysIso(today, 2);
  const users2 = [
    {
      id: "usr-super",
      name: "Hendra Wijaya, S.Kom.",
      email: "superadmin@smkhits.sch.id",
      phone: "081122334455",
      passwordHash: "hits2026",
      role: "super_admin",
      status: "active",
      identityNumber: "ADM-HITS-001",
      otpVerified: true,
      createdAt: `${dMinus5}T07:00:00`
    },
    {
      id: "usr-guru-1",
      name: "I Gusti Bagus Sumarta",
      email: "gusti.sumarta@smkhits.sch.id",
      phone: "081234567801",
      passwordHash: "hits2026",
      role: "guru",
      status: "active",
      identityNumber: "198105142006041009",
      otpVerified: true,
      createdAt: `${dMinus5}T07:05:00`
    },
    {
      id: "usr-guru-2",
      name: "Gede Eka Kusuma",
      email: "gede.eka@smkhits.sch.id",
      phone: "081234567802",
      passwordHash: "hits2026",
      role: "guru",
      status: "active",
      identityNumber: "198608222010011012",
      otpVerified: true,
      createdAt: `${dMinus5}T07:08:00`
    },
    {
      id: "usr-guru-3",
      name: "I Kadek Wihendradinata",
      email: "kadek.wihendra@smkhits.sch.id",
      phone: "081234567803",
      passwordHash: "hits2026",
      role: "guru",
      status: "active",
      identityNumber: "198911032014021005",
      otpVerified: true,
      createdAt: `${dMinus5}T07:10:00`
    },
    {
      id: "usr-ind-1",
      name: "Budi Santoso",
      email: "budi.santoso@mayasanur.com",
      phone: "081322445566",
      passwordHash: "hits2026",
      role: "admin_industri",
      status: "active",
      identityNumber: "adminhits0001",
      otpVerified: true,
      createdAt: `${dMinus5}T07:15:00`
    },
    {
      id: "usr-ind-2",
      name: "Ni Luh Putu Sari",
      email: "putu.sari@themulia.com",
      phone: "081322445577",
      passwordHash: "hits2026",
      role: "admin_industri",
      status: "active",
      identityNumber: "adminhits0002",
      otpVerified: true,
      createdAt: `${dMinus5}T07:20:00`
    },
    {
      id: "usr-ind-3",
      name: "Andika Pratama",
      email: "andika@padmaresortlegian.com",
      phone: "081322445588",
      passwordHash: "hits2026",
      role: "admin_industri",
      status: "active",
      identityNumber: "adminhits0003",
      otpVerified: true,
      createdAt: `${dMinus5}T07:22:00`
    },
    {
      id: "usr-sis-1",
      name: "Raka Pratama",
      email: "raka.pratama@siswa.smkhits.sch.id",
      phone: "085611223301",
      passwordHash: "hits2026",
      role: "siswa",
      status: "active",
      identityNumber: "20241001",
      otpVerified: true,
      createdAt: `${dMinus5}T07:30:00`
    },
    {
      id: "usr-sis-2",
      name: "Nadia Kusuma",
      email: "nadia.kusuma@siswa.smkhits.sch.id",
      phone: "085611223302",
      passwordHash: "hits2026",
      role: "siswa",
      status: "active",
      identityNumber: "20241002",
      otpVerified: true,
      createdAt: `${dMinus5}T07:31:00`
    },
    {
      id: "usr-sis-3",
      name: "Bagus Setiawan",
      email: "bagus.setiawan@siswa.smkhits.sch.id",
      phone: "085611223303",
      passwordHash: "hits2026",
      role: "siswa",
      status: "active",
      identityNumber: "20241003",
      otpVerified: true,
      createdAt: `${dMinus5}T07:32:00`
    },
    {
      id: "usr-sis-4",
      name: "Alya Putri Maharani",
      email: "alya.putri@siswa.smkhits.sch.id",
      phone: "085611223304",
      passwordHash: "hits2026",
      role: "siswa",
      status: "active",
      identityNumber: "20241004",
      otpVerified: true,
      createdAt: `${dMinus5}T07:33:00`
    },
    {
      id: "usr-pending-1",
      name: "Dimas Anggara",
      email: "dimas.anggara@siswa.smkhits.sch.id",
      phone: "085699887766",
      passwordHash: "hits2026",
      role: "siswa",
      status: "pending_approval",
      identityNumber: "20241018",
      otpVerified: true,
      createdAt: `${dMinus1}T14:20:00`
    },
    {
      id: "usr-pending-2",
      name: "Fajar Nugroho",
      email: "fajar.nugroho@mayasanur.com",
      phone: "081299887755",
      passwordHash: "hits2026",
      role: "admin_industri",
      status: "pending_approval",
      identityNumber: "adminhits0004",
      otpVerified: true,
      createdAt: `${today}T06:45:00`
    }
  ];
  const teachers2 = [
    {
      id: "tch-1",
      userId: "usr-guru-1",
      nip: "198105142006041009",
      name: "I Gusti Bagus Sumarta",
      department: "Guru Perhotelan"
    },
    {
      id: "tch-2",
      userId: "usr-guru-2",
      nip: "198608222010011012",
      name: "Gede Eka Kusuma",
      department: "Guru Bahasa Inggris"
    },
    {
      id: "tch-3",
      userId: "usr-guru-3",
      nip: "198911032014021005",
      name: "I Kadek Wihendradinata",
      department: "Guru Informatika"
    }
  ];
  const practiceLocations2 = [
    {
      id: "loc-1",
      name: "Hotel Maya Sanur Resort & Spa",
      industrySector: "Perhotelan & Resort Bintang 5",
      address: "Jl. Danau Tamblingan No. 89M, Sanur, Kec. Denpasar Selatan, Kota Denpasar",
      latitude: -8.69452,
      longitude: 115.26231,
      radiusMeters: 150,
      dynamicQrCode: "MAYA-SNR-8421",
      qrUpdatedAt: `${today}T06:30:00`,
      googleViewUrl: "https://www.google.com/maps/search/?api=1&query=Maya+Sanur+Resort+%26+Spa+Bali",
      googlePhotoUrl: null,
      googleRating: 4.8,
      googleReviewCount: 1840,
      googleReviewSummary: "Tamu memuji standar layanan Front Office yang hangat, kamar tepi pantai yang bersih, serta pelatihan staf hospitality yang profesional."
    },
    {
      id: "loc-2",
      name: "The Mulia Resort & Villas Nusa Dua",
      industrySector: "Hospitality, F&B & Front Office",
      address: "Jl. Raya Nusa Dua Selatan, Kawasan Sawangan, Nusa Dua, Kab. Badung",
      latitude: -8.81724,
      longitude: 115.22185,
      radiusMeters: 200,
      dynamicQrCode: "MULIA-ND-3910",
      qrUpdatedAt: `${today}T06:30:00`,
      googleViewUrl: "https://www.google.com/maps/search/?api=1&query=The+Mulia+Nusa+Dua+Bali",
      googlePhotoUrl: null,
      googleRating: 4.9,
      googleReviewCount: 3250,
      googleReviewSummary: "Resor bintang 5 dengan standar Housekeeping & F&B Service kelas dunia, area lobi ikonik, serta keramahan staf yang sangat konsisten."
    },
    {
      id: "loc-3",
      name: "Padma Resort Legian",
      industrySector: "Perhotelan & Guest Experience",
      address: "Jl. Padma No. 1, Legian, Kec. Kuta, Kab. Badung",
      latitude: -8.70319,
      longitude: 115.16642,
      radiusMeters: 150,
      dynamicQrCode: "PADMA-LG-5520",
      qrUpdatedAt: `${today}T06:30:00`,
      googleViewUrl: "https://www.google.com/maps/search/?api=1&query=Padma+Resort+Legian+Bali",
      googlePhotoUrl: null,
      googleRating: 4.7,
      googleReviewCount: 2910,
      googleReviewSummary: "Unggul pada Guest Experience, layanan restoran dan kolam renang berstandar internasional, serta bimbingan praktik yang terstruktur."
    }
  ];
  const locationShifts2 = [
    {
      id: "lsh-1",
      locationId: "loc-1",
      shiftName: "Shift 1 (Morning)",
      startTime: "07:00",
      endTime: "15:00",
      description: "Operasional pagi Front Office & Breakfast Service"
    },
    {
      id: "lsh-2",
      locationId: "loc-1",
      shiftName: "Shift 2 (Afternoon)",
      startTime: "14:00",
      endTime: "22:00",
      description: "Operasional siang-malam Check-in & Guest Relation"
    },
    {
      id: "lsh-3",
      locationId: "loc-1",
      shiftName: "Middle Shift",
      startTime: "10:00",
      endTime: "18:00",
      description: "Dukungan peak check-out & check-in tamu"
    },
    {
      id: "lsh-4",
      locationId: "loc-2",
      shiftName: "Shift 1 (Morning)",
      startTime: "07:00",
      endTime: "15:00",
      description: "Pagi Housekeeping & Villa Preparation"
    },
    {
      id: "lsh-5",
      locationId: "loc-2",
      shiftName: "Shift 2 (Afternoon)",
      startTime: "14:00",
      endTime: "22:00",
      description: "Turndown service & VIP Suite Support"
    },
    {
      id: "lsh-6",
      locationId: "loc-3",
      shiftName: "Shift 1 (Morning)",
      startTime: "07:00",
      endTime: "15:00",
      description: "Sarapan pagi & Poolside F&B Service"
    },
    {
      id: "lsh-7",
      locationId: "loc-3",
      shiftName: "Shift 2 (Afternoon)",
      startTime: "14:00",
      endTime: "22:00",
      description: "Dinner service & Banquet Resto"
    }
  ];
  const practiceAdmins2 = [
    {
      id: "padm-1",
      userId: "usr-ind-1",
      locationId: "loc-1",
      name: "Budi Santoso",
      position: "Front Office Manager"
    },
    {
      id: "padm-2",
      userId: "usr-ind-2",
      locationId: "loc-2",
      name: "Ni Luh Putu Sari",
      position: "Executive Housekeeper"
    },
    {
      id: "padm-3",
      userId: "usr-ind-3",
      locationId: "loc-3",
      name: "Andika Pratama",
      position: "F&B Service Manager"
    }
  ];
  const students2 = [
    {
      id: "stu-1",
      userId: "usr-sis-1",
      nis: "20241001",
      name: "Raka Pratama",
      className: "XII Perhotelan HITS 1",
      major: "Perhotelan (Program HITS)",
      teacherId: "tch-1",
      journalUnlockCount: 0,
      journalLockBypassDate: null,
      lastJournalUnlockBy: null
    },
    {
      id: "stu-2",
      userId: "usr-sis-2",
      nis: "20241002",
      name: "Nadia Kusuma",
      className: "XII Perhotelan HITS 1",
      major: "Perhotelan (Program HITS)",
      teacherId: "tch-2",
      journalUnlockCount: 0,
      journalLockBypassDate: null,
      lastJournalUnlockBy: null
    },
    {
      id: "stu-3",
      userId: "usr-sis-3",
      nis: "20241003",
      name: "Bagus Setiawan",
      className: "XII Perhotelan HITS 2",
      major: "Perhotelan (Program HITS)",
      teacherId: "tch-3",
      journalUnlockCount: 0,
      journalLockBypassDate: null,
      lastJournalUnlockBy: null
    },
    {
      id: "stu-4",
      userId: "usr-sis-4",
      nis: "20241004",
      name: "Alya Putri Maharani",
      className: "XII Perhotelan HITS 2",
      major: "Perhotelan (Program HITS)",
      teacherId: "tch-1",
      journalUnlockCount: 0,
      journalLockBypassDate: null,
      lastJournalUnlockBy: null
    }
  ];
  const placements2 = [
    {
      id: "plc-1",
      studentId: "stu-1",
      locationId: "loc-1",
      practiceAdminId: "padm-1",
      teacherId: "tch-1",
      startDate: addDaysIso(today, -30),
      endDate: addDaysIso(today, 60),
      practiceDays: [1, 2, 3, 4, 5, 6, 7],
      shiftName: "Shift 1 (Morning)",
      checkInStart: "07:00",
      checkOutEnd: "15:00",
      radiusMeters: 150,
      status: "Aktif"
    },
    {
      id: "plc-2",
      studentId: "stu-2",
      locationId: "loc-1",
      practiceAdminId: "padm-1",
      teacherId: "tch-2",
      startDate: addDaysIso(today, -30),
      endDate: addDaysIso(today, 60),
      practiceDays: [1, 2, 3, 4, 5, 6, 7],
      shiftName: "Shift 2 (Afternoon)",
      checkInStart: "14:00",
      checkOutEnd: "22:00",
      radiusMeters: 150,
      status: "Aktif"
    },
    {
      id: "plc-3",
      studentId: "stu-3",
      locationId: "loc-2",
      practiceAdminId: "padm-2",
      teacherId: "tch-3",
      startDate: addDaysIso(today, -30),
      endDate: addDaysIso(today, 60),
      practiceDays: [1, 2, 3, 4, 5, 6, 7],
      shiftName: "Shift 1 (Morning)",
      checkInStart: "07:00",
      checkOutEnd: "15:00",
      radiusMeters: 200,
      status: "Aktif"
    },
    {
      id: "plc-4",
      studentId: "stu-4",
      locationId: "loc-3",
      practiceAdminId: "padm-3",
      teacherId: "tch-1",
      startDate: addDaysIso(today, -30),
      endDate: addDaysIso(today, 60),
      practiceDays: [1, 2, 3, 4, 5, 6, 7],
      shiftName: "Shift 2 (Afternoon)",
      checkInStart: "14:00",
      checkOutEnd: "22:00",
      radiusMeters: 150,
      status: "Aktif"
    }
  ];
  const defaultRoleByStudent = {
    "stu-1": "Front Office / Receptionist",
    "stu-2": "Guest Relation Officer",
    "stu-3": "Housekeeping / Room Attendant",
    "stu-4": "F&B Service / Waiter"
  };
  const schedules2 = [];
  const yearMonth = today.slice(0, 7);
  const [ymY, ymM] = yearMonth.split("-").map(Number);
  const daysInMonth = new Date(Date.UTC(ymY, ymM, 0)).getUTCDate();
  for (const plc of placements2) {
    for (let day = 1; day <= daysInMonth; day++) {
      const dateStr = `${yearMonth}-${String(day).padStart(2, "0")}`;
      const weekday = (/* @__PURE__ */ new Date(`${dateStr}T12:00:00Z`)).getUTCDay();
      const isOff = weekday === 0 && dateStr !== today;
      schedules2.push({
        id: `sch-${plc.studentId}-${dateStr}`,
        placementId: plc.id,
        studentId: plc.studentId,
        date: dateStr,
        shiftName: isOff ? "Libur" : plc.shiftName,
        startTime: isOff ? "00:00" : plc.checkInStart,
        endTime: isOff ? "00:00" : plc.checkOutEnd,
        taskRole: isOff ? "-" : defaultRoleByStudent[plc.studentId] ?? "Front Office / Receptionist",
        isHoliday: isOff
      });
    }
  }
  const attendanceRecords2 = [
    // Raka Pratama (stu-1) - today belum check-in agar dapat langsung diuji dengan input Peran Tugas
    {
      id: "att-101",
      studentId: "stu-1",
      placementId: "plc-1",
      locationId: "loc-1",
      date: dMinus4,
      shiftName: "Shift 1 (Morning)",
      taskRole: "Front Office / Receptionist",
      checkInTime: "06:54",
      checkOutTime: "15:04",
      checkInLat: -8.6945,
      checkInLng: 115.2623,
      checkInAccuracyMeters: 12,
      distanceMeters: 4,
      deviceInfo: "Android \xB7 Chrome Mobile",
      qrVerified: true,
      photoProofName: "selfie_raka_fo.jpg",
      attendanceStatus: "Hadir",
      validationStatus: "Valid",
      incompleteWarning: false
    },
    {
      id: "att-102",
      studentId: "stu-1",
      placementId: "plc-1",
      locationId: "loc-1",
      date: dMinus3,
      shiftName: "Shift 1 (Morning)",
      taskRole: "Concierge & Bellboy",
      checkInTime: "07:15",
      checkOutTime: "15:02",
      checkInLat: -8.69454,
      checkInLng: 115.26234,
      checkInAccuracyMeters: 14,
      distanceMeters: 6,
      deviceInfo: "Android \xB7 Chrome Mobile",
      qrVerified: true,
      photoProofName: null,
      attendanceStatus: "Terlambat",
      validationStatus: "Valid",
      incompleteWarning: false
    },
    {
      id: "att-103",
      studentId: "stu-1",
      placementId: "plc-1",
      locationId: "loc-1",
      date: dMinus2,
      shiftName: "Shift 1 (Morning)",
      taskRole: "Front Office / Receptionist",
      checkInTime: "06:55",
      checkOutTime: "15:05",
      checkInLat: -8.69451,
      checkInLng: 115.26229,
      checkInAccuracyMeters: 10,
      distanceMeters: 5,
      deviceInfo: "Android \xB7 Chrome Mobile",
      qrVerified: true,
      photoProofName: null,
      attendanceStatus: "Hadir",
      validationStatus: "Valid",
      incompleteWarning: false
    },
    {
      id: "att-104",
      studentId: "stu-1",
      placementId: "plc-1",
      locationId: "loc-1",
      date: dMinus1,
      shiftName: "Shift 1 (Morning)",
      taskRole: "Front Office / Receptionist",
      checkInTime: "06:58",
      checkOutTime: null,
      checkInLat: -8.69453,
      checkInLng: 115.26232,
      checkInAccuracyMeters: 18,
      distanceMeters: 6,
      deviceInfo: "Android \xB7 Chrome Mobile",
      qrVerified: false,
      photoProofName: null,
      attendanceStatus: "Hadir",
      validationStatus: "Menunggu validasi",
      incompleteWarning: true
    },
    // Nadia Kusuma (stu-2) - checked in today waiting validation by Budi Santoso
    {
      id: "att-201",
      studentId: "stu-2",
      placementId: "plc-2",
      locationId: "loc-1",
      date: dMinus2,
      shiftName: "Shift 2 (Afternoon)",
      taskRole: "Guest Relation Officer",
      checkInTime: "13:51",
      checkOutTime: "22:03",
      checkInLat: -8.6945,
      checkInLng: 115.2623,
      checkInAccuracyMeters: 9,
      distanceMeters: 4,
      deviceInfo: "iPhone \xB7 Safari Mobile",
      qrVerified: true,
      photoProofName: null,
      attendanceStatus: "Hadir",
      validationStatus: "Valid",
      incompleteWarning: false
    },
    {
      id: "att-202",
      studentId: "stu-2",
      placementId: "plc-2",
      locationId: "loc-1",
      date: dMinus1,
      shiftName: "Shift 2 (Afternoon)",
      taskRole: "Guest Relation Officer",
      checkInTime: "13:54",
      checkOutTime: "22:08",
      checkInLat: -8.69452,
      checkInLng: 115.26233,
      checkInAccuracyMeters: 11,
      distanceMeters: 4,
      deviceInfo: "iPhone \xB7 Safari Mobile",
      qrVerified: true,
      photoProofName: null,
      attendanceStatus: "Hadir",
      validationStatus: "Valid",
      incompleteWarning: false
    },
    {
      id: "att-203",
      studentId: "stu-2",
      placementId: "plc-2",
      locationId: "loc-1",
      date: today,
      shiftName: "Shift 2 (Afternoon)",
      taskRole: "Guest Relation Officer",
      checkInTime: "13:52",
      checkOutTime: null,
      checkInLat: -8.69452,
      checkInLng: 115.26231,
      checkInAccuracyMeters: 8,
      distanceMeters: 2,
      deviceInfo: "iPhone \xB7 Safari Mobile",
      qrVerified: true,
      photoProofName: "checkin_nadia_gro.jpg",
      attendanceStatus: "Hadir",
      validationStatus: "Menunggu validasi",
      incompleteWarning: false
    },
    // Bagus Setiawan (stu-3) - 2 consecutive Alpa + 1 late
    {
      id: "att-301",
      studentId: "stu-3",
      placementId: "plc-3",
      locationId: "loc-2",
      date: dMinus3,
      shiftName: "Shift 1 (Morning)",
      taskRole: "Housekeeping / Room Attendant",
      checkInTime: "07:22",
      checkOutTime: "15:02",
      checkInLat: -8.81725,
      checkInLng: 115.22186,
      checkInAccuracyMeters: 22,
      distanceMeters: 5,
      deviceInfo: "Android \xB7 Chrome Mobile",
      qrVerified: false,
      photoProofName: null,
      attendanceStatus: "Terlambat",
      validationStatus: "Valid",
      incompleteWarning: false
    },
    {
      id: "att-302",
      studentId: "stu-3",
      placementId: "plc-3",
      locationId: "loc-2",
      date: dMinus2,
      shiftName: "Shift 1 (Morning)",
      taskRole: "Housekeeping / Room Attendant",
      checkInTime: null,
      checkOutTime: null,
      checkInLat: null,
      checkInLng: null,
      checkInAccuracyMeters: null,
      distanceMeters: null,
      deviceInfo: "-",
      qrVerified: false,
      photoProofName: null,
      attendanceStatus: "Alpa",
      validationStatus: "Valid",
      incompleteWarning: false
    },
    {
      id: "att-303",
      studentId: "stu-3",
      placementId: "plc-3",
      locationId: "loc-2",
      date: dMinus1,
      shiftName: "Shift 1 (Morning)",
      taskRole: "Housekeeping / Room Attendant",
      checkInTime: null,
      checkOutTime: null,
      checkInLat: null,
      checkInLng: null,
      checkInAccuracyMeters: null,
      distanceMeters: null,
      deviceInfo: "-",
      qrVerified: false,
      photoProofName: null,
      attendanceStatus: "Alpa",
      validationStatus: "Menunggu tindak lanjut guru",
      incompleteWarning: false
    },
    // Alya Putri Maharani (stu-4) - Sick yesterday
    {
      id: "att-401",
      studentId: "stu-4",
      placementId: "plc-4",
      locationId: "loc-3",
      date: dMinus2,
      shiftName: "Shift 2 (Afternoon)",
      taskRole: "F&B Service / Waiter",
      checkInTime: "13:52",
      checkOutTime: "22:05",
      checkInLat: -8.7032,
      checkInLng: 115.16643,
      checkInAccuracyMeters: 10,
      distanceMeters: 3,
      deviceInfo: "Android \xB7 Chrome Mobile",
      qrVerified: true,
      photoProofName: null,
      attendanceStatus: "Hadir",
      validationStatus: "Valid",
      incompleteWarning: false
    },
    {
      id: "att-402",
      studentId: "stu-4",
      placementId: "plc-4",
      locationId: "loc-3",
      date: dMinus1,
      shiftName: "Shift 2 (Afternoon)",
      taskRole: "F&B Service / Waiter",
      checkInTime: null,
      checkOutTime: null,
      checkInLat: null,
      checkInLng: null,
      checkInAccuracyMeters: null,
      distanceMeters: null,
      deviceInfo: "-",
      qrVerified: false,
      photoProofName: null,
      attendanceStatus: "Sakit",
      validationStatus: "Valid",
      incompleteWarning: false
    }
  ];
  const attendanceValidations2 = [
    {
      id: "val-101",
      attendanceId: "att-101",
      validatorId: "padm-1",
      checkInVerdict: "Valid",
      checkOutVerdict: "Valid",
      finalAttendanceStatus: "Hadir",
      activityAlignment: "Sesuai",
      scores: { sikap: 4, disiplin: 5, keterampilan: 4, inisiatif: 4 },
      notes: "Cepat beradaptasi dalam proses check-in tamu internasional dan pengoperasian PMS Opera.",
      followUpFlag: "Aman",
      validatedAt: `${dMinus4}T15:30:00`,
      teacherValidatorId: "tch-1",
      teacherValidatorName: "I Gusti Bagus Sumarta",
      teacherVerdict: "Valid",
      teacherNotes: "Sudah terverifikasi sesuai laporan mentor industri.",
      teacherValidatedAt: `${dMinus3}T09:15:00`
    },
    {
      id: "val-102",
      attendanceId: "att-102",
      validatorId: "padm-1",
      checkInVerdict: "Valid",
      checkOutVerdict: "Valid",
      finalAttendanceStatus: "Terlambat",
      activityAlignment: "Sesuai",
      scores: { sikap: 4, disiplin: 3, keterampilan: 4, inisiatif: 4 },
      notes: "Datang terlambat 15 menit saat tugas Concierge & Bellboy, namun penanganan luggage tamu berjalan rapi.",
      followUpFlag: "Perlu perhatian",
      validatedAt: `${dMinus3}T15:40:00`,
      teacherValidatorId: "tch-1",
      teacherValidatorName: "I Gusti Bagus Sumarta",
      teacherVerdict: "Perlu Pembinaan",
      teacherNotes: "Diingatkan agar berangkat 20 menit lebih awal.",
      teacherValidatedAt: `${dMinus2}T10:00:00`
    },
    {
      id: "val-103",
      attendanceId: "att-103",
      validatorId: "padm-1",
      checkInVerdict: "Valid",
      checkOutVerdict: "Valid",
      finalAttendanceStatus: "Hadir",
      activityAlignment: "Sesuai",
      scores: { sikap: 5, disiplin: 4, keterampilan: 5, inisiatif: 4 },
      notes: "Sangat teliti saat melakukan verifikasi paspor tamu dan update status kamar VIP di sistem.",
      followUpFlag: "Aman",
      validatedAt: `${dMinus2}T15:25:00`
    },
    {
      id: "val-201",
      attendanceId: "att-201",
      validatorId: "padm-1",
      checkInVerdict: "Valid",
      checkOutVerdict: "Valid",
      finalAttendanceStatus: "Hadir",
      activityAlignment: "Sesuai",
      scores: { sikap: 5, disiplin: 5, keterampilan: 4, inisiatif: 5 },
      notes: "Komunikasi Bahasa Inggris dengan tamu VIP sangat baik dan responsif menangani permintaan khusus.",
      followUpFlag: "Aman",
      validatedAt: `${dMinus2}T22:15:00`
    },
    {
      id: "val-301",
      attendanceId: "att-301",
      validatorId: "padm-2",
      checkInVerdict: "Valid",
      checkOutVerdict: "Valid",
      finalAttendanceStatus: "Terlambat",
      activityAlignment: "Sebagian",
      scores: { sikap: 3, disiplin: 2, keterampilan: 3, inisiatif: 2 },
      notes: "Terlambat masuk dan masih perlu pendampingan SOP making bed serta penataan amenities kamar suite.",
      followUpFlag: "Perlu bimbingan",
      validatedAt: `${dMinus3}T15:20:00`
    },
    {
      id: "val-401",
      attendanceId: "att-401",
      validatorId: "padm-3",
      checkInVerdict: "Valid",
      checkOutVerdict: "Valid",
      finalAttendanceStatus: "Hadir",
      activityAlignment: "Sesuai",
      scores: { sikap: 5, disiplin: 5, keterampilan: 4, inisiatif: 4 },
      notes: "Pelayanan table setting dan taking order tamu makan malam ramah dan sesuai standar resort bintang 5.",
      followUpFlag: "Aman",
      validatedAt: `${dMinus2}T22:15:00`
    }
  ];
  const attendanceCorrections2 = [
    {
      id: "cor-104",
      attendanceId: "att-104",
      studentId: "stu-1",
      requestedByUserId: "usr-sis-1",
      issueType: "Lupa check-out",
      beforeSnapshot: {
        checkInTime: "06:58",
        checkOutTime: null,
        attendanceStatus: "Hadir"
      },
      proposedChange: {
        checkInTime: "06:58",
        checkOutTime: "15:05",
        attendanceStatus: "Hadir"
      },
      reason: "Membantu serah terima logbook Front Office dengan shift siang hingga selesai sehingga lupa menekan check-out.",
      evidenceFileName: "foto_handover_frontoffice.jpg",
      status: "Waiting Verification",
      reviewedByUserId: null,
      reviewedAt: null,
      reviewNote: null,
      createdAt: `${dMinus1}T17:15:00`
    }
  ];
  const leaveRequests2 = [
    {
      id: "req-402",
      kind: "sakit",
      studentId: "stu-4",
      placementId: "plc-4",
      targetDate: dMinus1,
      durationDays: 1,
      reason: "Demam tinggi disertai flu berat, disarankan istirahat 1 hari oleh dokter klinik.",
      letterType: "Surat Dokter",
      attachmentName: "surat_dokter_alya.pdf",
      isLateRequest: false,
      status: "Approved",
      submittedAt: `${dMinus1}T08:10:00`,
      reviewedByUserId: "usr-guru-1",
      reviewNote: "Disetujui, lekas sembuh dan istirahat cukup sebelum kembali bertugas di F&B."
    },
    {
      id: "req-205",
      kind: "izin",
      studentId: "stu-2",
      placementId: "plc-2",
      targetDate: dPlus2,
      durationDays: 1,
      reason: "Mengikuti Uji Kompetensi Keahlian (UKK) Perhotelan & English Hospitality Assessment di sekolah.",
      letterType: "Surat Keterangan Resmi",
      attachmentName: "surat_tugas_ukk_nadia.pdf",
      isLateRequest: false,
      status: "Waiting Verification",
      submittedAt: `${today}T07:20:00`,
      reviewedByUserId: null,
      reviewNote: null
    }
  ];
  const dailyJournals2 = [
    {
      id: "jrn-101",
      studentId: "stu-1",
      placementId: "plc-1",
      locationId: "loc-1",
      date: dMinus4,
      periodStartDate: dMinus4,
      periodEndDate: today,
      shiftName: "Shift 1 (Morning)",
      startTime: "-",
      endTime: "5 Hari",
      competency: "Prosedur Check-in Tamu & Pengoperasian Property Management System (PMS)",
      activities: "Menyambut 18 tamu rombongan check-in, memverifikasi kode booking dan paspor, serta menerbitkan keycard kamar melalui sistem PMS Front Office.",
      outcomes: "Seluruh proses check-in rombongan selesai dalam 25 menit tanpa kesalahan penomoran kamar.",
      obstacles: "Satu tamu meminta upgrade tipe kamar pemandangan laut saat tingkat hunian hampir penuh.",
      solutions: "Berkoordinasi dengan Duty Manager & Housekeeping untuk memastikan ketersediaan kamar Lagoon Access.",
      reflection: "Kecepatan koordinasi Front Office dan Housekeeping sangat menentukan kepuasan pertama tamu.",
      documentationName: "log_fo_mayasanur.jpg",
      evidenceUrl: "https://drive.google.com/drive/folders/demo-raka-fo-mayasanur",
      status: "Reviewed by Teacher",
      attendanceMismatch: false,
      updatedAt: `${dMinus2}T16:10:00`
    },
    {
      id: "jrn-102",
      studentId: "stu-1",
      placementId: "plc-1",
      locationId: "loc-1",
      date: dMinus1,
      periodStartDate: dMinus1,
      periodEndDate: addDaysIso(dMinus1, 4),
      shiftName: "Shift 1 (Morning)",
      startTime: "-",
      endTime: "5 Hari",
      competency: "Penanganan Check-out & Audit Tagihan Tamu (Guest Folio)",
      activities: "Membantu memproses billing minibar dan spa tamu yang melakukan check-out serta menyusun laporan serah terima shift pagi ke shift siang.",
      outcomes: "14 guest folio terverifikasi dan diselesaikan tanpa selisih transaksi kas.",
      obstacles: "Tamu menanyakan biaya late check-out yang belum tercantum di catatan reservasi awal.",
      solutions: "Menjelaskan kebijakan hotel secara sopan dan mengonfirmasi ulang email persetujuan reservasi.",
      reflection: "Ketelitian membaca catatan reservasi mencegah kesalahpahaman pembayaran saat tamu hendak berangkat.",
      documentationName: "rekap_guest_folio.png",
      evidenceUrl: "https://drive.google.com/file/d/demo-raka-guest-folio/view",
      status: "Submitted",
      attendanceMismatch: true,
      updatedAt: `${dMinus1}T16:45:00`
    },
    {
      id: "jrn-201",
      studentId: "stu-2",
      placementId: "plc-2",
      locationId: "loc-1",
      date: dMinus1,
      periodStartDate: dMinus1,
      periodEndDate: addDaysIso(dMinus1, 4),
      shiftName: "Shift 2 (Afternoon)",
      startTime: "-",
      endTime: "5 Hari",
      competency: "Guest Relation & Courtesy Call Berbahasa Inggris",
      activities: "Melakukan courtesy call kepada tamu honeymoon & VIP menggunakan Bahasa Inggris serta menyiapkan welcome amenity di kamar.",
      outcomes: "8 tamu VIP memberikan tanggapan positif atas kesiapan kamar dan layanan concierge.",
      obstacles: "Beberapa tamu memiliki permintaan diet khusus untuk sarapan keesokan hari.",
      solutions: "Mencatat dietary requirement pada profil PMS dan meneruskannya ke tim F&B Kitchen.",
      reflection: "Penguasaan hospitality English dan pencatatan detail preferensi tamu meningkatkan kualitas layanan personal.",
      documentationName: null,
      evidenceUrl: "https://www.instagram.com/p/demo-hits-hospitality/",
      status: "Reviewed by Admin",
      attendanceMismatch: false,
      updatedAt: `${dMinus1}T22:25:00`
    },
    {
      id: "jrn-401",
      studentId: "stu-4",
      placementId: "plc-4",
      locationId: "loc-3",
      date: dMinus2,
      periodStartDate: dMinus2,
      periodEndDate: addDaysIso(dMinus2, 4),
      shiftName: "Shift 2 (Afternoon)",
      startTime: "-",
      endTime: "5 Hari",
      competency: "Table Setting & Taking Order Ala Carte Dinner Service",
      activities: "Menyiapkan set-up meja makan malam untuk 20 meja di restoran utama serta melakukan taking order menu pembuka dan utama.",
      outcomes: "Pesanan tersaji tepat waktu sesuai urutan course tanpa keluhan tamu.",
      obstacles: "Lonjakan kedatangan tamu bersamaan pukul 19:00 membuat antrean dapur cukup padat.",
      solutions: "Menginformasikan estimasi waktu penyajian secara proaktif dan menawarkan complimentary bread.",
      reflection: "Komunikasi yang proaktif menjaga kenyamanan tamu saat dapur sedang sibuk.",
      documentationName: null,
      evidenceUrl: "https://drive.google.com/drive/folders/demo-alya-fbservice",
      status: "Reviewed by Admin",
      attendanceMismatch: false,
      updatedAt: `${dMinus2}T22:25:00`
    }
  ];
  const journalReviews2 = [
    {
      id: "jrev-1",
      journalId: "jrn-101",
      reviewerUserId: "usr-ind-1",
      reviewerRole: "admin_industri",
      reviewerName: "Budi Santoso",
      comment: "Penjelasan alur check-in rombongan dan koordinasi kamar sudah sesuai SOP Front Office Hotel Maya Sanur.",
      starRating: 5,
      starNote: "Sangat Baik \u2014 Dokumentasi rapi & prosedur PMS tepat",
      verdict: "Reviewed",
      createdAt: `${dMinus2}T17:00:00`
    },
    {
      id: "jrev-2",
      journalId: "jrn-101",
      reviewerUserId: "usr-guru-1",
      reviewerRole: "guru",
      reviewerName: "I Gusti Bagus Sumarta",
      comment: "Dokumentasi baik. Pertahankan etika hospitality dan catat juga istilah PMS yang dipelajari.",
      followUpInstruction: "Tambahkan ringkasan SOP handling room upgrade pada jurnal berikutnya.",
      starRating: 5,
      starNote: "Teladan \u2014 Jurnal & bukti foto Drive lengkap",
      verdict: "Completed",
      createdAt: `${dMinus1}T09:10:00`
    },
    {
      id: "jrev-3",
      journalId: "jrn-401",
      reviewerUserId: "usr-ind-3",
      reviewerRole: "admin_industri",
      reviewerName: "Andika Pratama",
      comment: "Siswa mampu mengikuti sequence of service restoran dengan baik, terus latih upselling menu minuman.",
      starRating: 4,
      starNote: "Baik \u2014 Performa service konsisten",
      verdict: "Reviewed",
      createdAt: `${dMinus2}T22:40:00`
    }
  ];
  const warnings2 = [
    {
      id: "wrn-1",
      studentId: "stu-3",
      locationId: "loc-2",
      teacherId: "tch-3",
      priority: "Critical",
      category: "Risiko kedisiplinan",
      title: "Alpa 2 hari berturut-turut",
      description: "Bagus Setiawan tidak melakukan check-in dan tidak ada pengajuan izin/sakit selama 2 hari berturut-turut di departemen Housekeeping The Mulia Nusa Dua.",
      source: "Otomatis",
      status: "Assigned",
      followUpNotes: "Guru pembimbing I Kadek Wihendradinata menghubungi orang tua & Executive Housekeeper.",
      studentResponse: null,
      createdAt: `${dMinus1}T16:05:00`,
      updatedAt: `${today}T07:30:00`
    },
    {
      id: "wrn-2",
      studentId: "stu-1",
      locationId: "loc-1",
      teacherId: "tch-1",
      priority: "Medium",
      category: "Absensi tidak lengkap",
      title: "1 absensi belum check-out",
      description: `Raka Pratama melakukan check-in pada ${dMinus1} pukul 06:58 (Front Office / Receptionist) tanpa check-out. Permintaan koreksi telah diajukan.`,
      source: "Otomatis",
      status: "Waiting Response",
      followUpNotes: "Menunggu verifikasi Front Office Manager atas permintaan koreksi lupa check-out.",
      studentResponse: "Sudah mengajukan koreksi beserta foto handover shift Front Office.",
      createdAt: `${dMinus1}T16:30:00`,
      updatedAt: `${dMinus1}T17:16:00`
    },
    {
      id: "wrn-3",
      studentId: "stu-3",
      locationId: "loc-2",
      teacherId: "tch-3",
      priority: "High",
      category: "Kompetensi perlu bimbingan",
      title: "Skor disiplin & keterampilan housekeeping perlu pendampingan",
      description: "Executive Housekeeper Ni Luh Putu Sari menandai status Perlu bimbingan pada standar penataan kamar dan ketepatan waktu.",
      source: "Manual",
      status: "In Progress",
      followUpNotes: "Dijadwalkan pembinaan kedisiplinan dan review SOP kamar bersama guru pembimbing.",
      studentResponse: null,
      createdAt: `${dMinus3}T16:30:00`,
      updatedAt: `${dMinus2}T09:00:00`
    }
  ];
  const activityLogs2 = [
    {
      id: "log-1",
      timestamp: `${dMinus2}T06:55:12`,
      userId: "usr-sis-1",
      userName: "Raka Pratama",
      userRole: "siswa",
      action: "Check-in GPS",
      module: "Absensi",
      recordId: "att-103",
      beforeData: null,
      afterData: "Status: Hadir \xB7 Peran Tugas: Front Office / Receptionist \xB7 Jarak: 5m \xB7 QR Terverifikasi",
      reason: "Absensi harian Shift 1 (Morning) Program HITS",
      ipAddress: "103.147.22.14",
      device: "Android \xB7 Chrome Mobile",
      result: "Berhasil"
    },
    {
      id: "log-2",
      timestamp: `${dMinus2}T15:25:40`,
      userId: "usr-ind-1",
      userName: "Budi Santoso",
      userRole: "admin_industri",
      action: "Validasi & Evaluasi",
      module: "Validasi",
      recordId: "att-103",
      beforeData: "Menunggu validasi",
      afterData: "Valid \xB7 Rata-rata skor 4.5/5",
      reason: "Pemeriksaan kehadiran dan pelayanan Front Office",
      ipAddress: "180.252.88.19",
      device: "Windows \xB7 Edge Desktop",
      result: "Berhasil",
      approvalId: "val-103"
    },
    {
      id: "log-3",
      timestamp: `${dMinus1}T17:15:08`,
      userId: "usr-sis-1",
      userName: "Raka Pratama",
      userRole: "siswa",
      action: "Pengajuan Koreksi Absensi",
      module: "Absensi",
      recordId: "cor-104",
      beforeData: "Check-out: belum tercatat",
      afterData: "Usulan Check-out: 15:05",
      reason: "Lupa check-out setelah serah terima shift Front Office",
      ipAddress: "103.147.22.14",
      device: "Android \xB7 Chrome Mobile",
      result: "Berhasil"
    },
    {
      id: "log-4",
      timestamp: `${dMinus1}T16:05:00`,
      userId: "system",
      userName: "Mesin Peringatan Otomatis",
      userRole: "sistem",
      action: "Deteksi Warning Critical",
      module: "Warning",
      recordId: "wrn-1",
      beforeData: null,
      afterData: "Alpa 2 hari berturut-turut (Bagus Setiawan)",
      reason: "Melebihi ambang batas consecutiveAlpaThreshold = 2",
      ipAddress: "127.0.0.1",
      device: "Server Scheduler",
      result: "Berhasil"
    },
    {
      id: "log-5",
      timestamp: `${today}T07:30:14`,
      userId: "usr-guru-3",
      userName: "I Kadek Wihendradinata",
      userRole: "guru",
      action: "Update Tindak Lanjut Warning",
      module: "Guru",
      recordId: "wrn-1",
      beforeData: "Status: New",
      afterData: "Status: Assigned \xB7 Menghubungi orang tua & mentor hotel",
      reason: "Tindak lanjut kasus ketidakhadiran siswa HITS",
      ipAddress: "114.124.195.8",
      device: "macOS \xB7 Chrome Desktop",
      result: "Berhasil"
    }
  ];
  const loginLogs2 = [
    {
      id: "lin-1",
      timestamp: `${today}T07:28:10`,
      email: "gusti.sumarta@smkhits.sch.id",
      userName: "I Gusti Bagus Sumarta",
      role: "guru",
      status: "Success",
      ipAddress: "114.124.195.8",
      device: "macOS \xB7 Chrome Desktop",
      note: "Sesi aktif monitoring pagi Program HITS"
    },
    {
      id: "lin-2",
      timestamp: `${today}T13:45:02`,
      email: "nadia.kusuma@siswa.smkhits.sch.id",
      userName: "Nadia Kusuma",
      role: "siswa",
      status: "Success",
      ipAddress: "103.147.22.90",
      device: "iPhone \xB7 Safari Mobile",
      note: "Login sebelum check-in GPS shift siang"
    },
    {
      id: "lin-3",
      timestamp: `${dMinus1}T22:14:33`,
      email: "unknown.attacker@mail.test",
      userName: "Tidak Dikenal",
      role: "unknown",
      status: "Failed",
      ipAddress: "45.134.12.77",
      device: "Linux \xB7 Automated Client",
      note: "3x percobaan sandi salah"
    }
  ];
  const teacherVisits2 = [
    {
      id: "vis-101",
      teacherId: "tch-1",
      teacherUserId: "usr-guru-1",
      teacherName: "I Gusti Bagus Sumarta",
      locationId: "loc-1",
      locationName: "Hotel Maya Sanur Resort & Spa",
      visitDate: dMinus1,
      adminContactName: "Budi Santoso (HRD & Training Coordinator)",
      activityDescription: "Monitoring langsung area Front Office dan Guest Relation bersama pembimbing industri serta memeriksa kesesuaian shift dan grooming siswa.",
      obstacles: "Volume rombongan tamu check-in sore cukup tinggi sehingga memerlukan koordinasi cepat antara Concierge dan Housekeeping.",
      specialNotes: "Siswa disarankan memperdalam kosakata penanganan keluhan tamu VIP dalam Bahasa Inggris.",
      adminInterviewSummary: "Pihak HRD mengapresiasi kedisiplinan dan etika kerja siswa HITS. Siswa telah mengikuti SOP PMS Opera dan standar pelayanan hotel bintang 5 dengan baik.",
      attachmentName: "berita_acara_kunjungan_maya_sanur.pdf",
      attachmentDataUrl: "https://drive.google.com/file/d/demo-kunjungan-maya-sanur/view",
      observations: [
        {
          studentId: "stu-1",
          studentName: "Raka Pratama",
          nis: "2401001",
          className: "XII Perhotelan HITS 1",
          lastAttendancePosition: "Front Office / Receptionist",
          lastAttendanceDate: dMinus1,
          lastAttendanceTime: "06:58",
          disciplineScore: 4,
          workAttitudeEthicsScore: 5,
          initiativeLearningScore: 4,
          competencyPerformanceScore: 4,
          note: "Cepat tanggap saat serah terima shift pagi."
        },
        {
          studentId: "stu-2",
          studentName: "Nadia Kusuma",
          nis: "2401002",
          className: "XII Perhotelan HITS 1",
          lastAttendancePosition: "Guest Relation Officer",
          lastAttendanceDate: today,
          lastAttendanceTime: "13:52",
          disciplineScore: 5,
          workAttitudeEthicsScore: 5,
          initiativeLearningScore: 5,
          competencyPerformanceScore: 5,
          note: "Komunikasi Bahasa Inggris sangat baik dengan tamu VIP."
        }
      ],
      createdAt: `${dMinus1}T15:10:00`,
      updatedAt: `${dMinus1}T15:10:00`
    }
  ];
  const settings = {
    lateGraceMinutes: 10,
    defaultRadiusMeters: 150,
    maxGpsAccuracyMeters: 60,
    lateRepeatThreshold: 3,
    consecutiveAlpaThreshold: 2,
    validationDelayHours: 24,
    overdueJournalDays: 2,
    countLateAsPresent: true,
    excludeExcusedFromDenominator: true,
    requireDynamicQr: false,
    allowParentSickNote: true
  };
  return {
    users: users2,
    students: students2,
    teachers: teachers2,
    practiceLocations: practiceLocations2,
    locationShifts: locationShifts2,
    practiceAdmins: practiceAdmins2,
    placements: placements2,
    schedules: schedules2,
    attendanceRecords: attendanceRecords2,
    attendanceValidations: attendanceValidations2,
    attendanceCorrections: attendanceCorrections2,
    leaveRequests: leaveRequests2,
    dailyJournals: dailyJournals2,
    journalReviews: journalReviews2,
    teacherVisits: teacherVisits2,
    warnings: warnings2,
    activityLogs: activityLogs2,
    loginLogs: loginLogs2,
    settings
  };
}
var init_seedData = __esm({
  "src/data/seedData.ts"() {
  }
});

// src/domain/appInfo.ts
function normalizeLookupText(value) {
  return (value ?? "").trim().toLowerCase().replace(/\s+/g, " ");
}
function resolveDeveloperTeamProfiles(teachers2, users2, options) {
  const members = options?.members ?? DEVELOPER_TEAM;
  const includePhone = options?.includePhone ?? true;
  const userById = /* @__PURE__ */ new Map();
  for (const user of users2) {
    userById.set(user.id, user);
  }
  return members.map((member) => {
    const matcher = member.teacherMatch;
    const matchedTeacher = (matcher.teacherId ? teachers2.find((t) => t.id === matcher.teacherId) : void 0) ?? (matcher.userId ? teachers2.find((t) => t.userId === matcher.userId) : void 0) ?? (matcher.nip ? teachers2.find((t) => t.nip.trim() === matcher.nip?.trim()) : void 0) ?? (matcher.email ? teachers2.find((t) => {
      const u = userById.get(t.userId);
      return normalizeLookupText(u?.email) === normalizeLookupText(matcher.email);
    }) : void 0) ?? teachers2.find((t) => {
      const normName = normalizeLookupText(t.name);
      return matcher.nameKeywords.length > 0 && matcher.nameKeywords.every((kw) => normName.includes(normalizeLookupText(kw)));
    });
    const matchedUser = matchedTeacher ? userById.get(matchedTeacher.userId) : matcher.userId ? userById.get(matcher.userId) : void 0;
    const cleanEmail = matchedUser?.email?.trim() || member.contact?.trim() || null;
    const cleanPhone = includePhone && matchedUser?.phone?.trim() ? matchedUser.phone.trim() : null;
    const cleanAvatar = matchedUser?.avatarUrl?.trim() || null;
    return {
      id: member.id,
      name: member.name,
      role: member.role,
      organization: member.organization,
      responsibility: member.responsibility,
      teacherId: matchedTeacher?.id ?? null,
      nip: matchedTeacher?.nip?.trim() || null,
      department: matchedTeacher?.department?.trim() || null,
      email: cleanEmail,
      phone: cleanPhone,
      avatarUrl: cleanAvatar,
      teacherMatched: Boolean(matchedTeacher)
    };
  });
}
var APP_VERSION, DEVELOPER_TEAM;
var init_appInfo = __esm({
  "src/domain/appInfo.ts"() {
    APP_VERSION = "1.5";
    DEVELOPER_TEAM = [
      {
        id: "dev-wihendra",
        name: "I Kadek Wihendradinata, S.Pd., M.Pd.",
        role: "Inisiator, Arsitek Sistem & Koordinator Pengembang",
        organization: "SMK Negeri 1 Kubutambahan \xB7 Program HITS",
        responsibility: "Merancang arsitektur sistem, alur validasi berjenjang, keamanan akun, integrasi Google Auth & Cloud SQL, serta mengelola rilis pembaruan aplikasi.",
        teacherMatch: {
          teacherId: "tch-3",
          userId: "usr-guru-3",
          nip: "198911032014021005",
          email: "kadek.wihendra@smkhits.sch.id",
          nameKeywords: ["wihendradinata"]
        }
      },
      {
        id: "dev-sumarta",
        name: "I Gusti Bagus Sumarta, S.Pd, M.Pd.",
        role: "Tim Pengembang Program HITS",
        organization: "SMK Negeri 1 Kubutambahan \xB7 Program HITS",
        responsibility: "Mengembangkan alur PKL perhotelan, standar validasi jurnal & absensi 5 hari, rubrik penilaian kompetensi, serta penjaminan mutu bersama mitra industri.",
        teacherMatch: {
          teacherId: "tch-1",
          userId: "usr-guru-1",
          nip: "198105142006041009",
          email: "gusti.sumarta@smkhits.sch.id",
          nameKeywords: ["bagus", "sumarta"]
        }
      },
      {
        id: "dev-eka-kusuma",
        name: "I Gede Eka Kusuma Abdi",
        role: "Tim Pengembang Program HITS",
        organization: "SMK Negeri 1 Kubutambahan \xB7 Program HITS",
        responsibility: "Mendukung pengembangan fitur monitoring praktik, dokumentasi panduan pengguna, diagram alir, QnA, serta uji coba lapangan pada perangkat siswa.",
        teacherMatch: {
          teacherId: "tch-2",
          userId: "usr-guru-2",
          nip: "198608222010011012",
          email: "gede.eka@smkhits.sch.id",
          nameKeywords: ["eka", "kusuma"]
        }
      }
    ];
  }
});

// src/domain/rules.ts
function validatePracticeRadiusMeters(rawRadius) {
  const num = Number(rawRadius);
  if (!Number.isFinite(num)) {
    return {
      valid: false,
      normalized: 150,
      error: "Radius absensi harus berupa angka (10\u2013250 meter)."
    };
  }
  const rounded = Math.round(num);
  if (rounded < 10) {
    return {
      valid: false,
      normalized: 10,
      error: "Radius absensi minimal 10 meter."
    };
  }
  if (rounded > MAX_ATTENDANCE_RADIUS_METERS) {
    return {
      valid: false,
      normalized: MAX_ATTENDANCE_RADIUS_METERS,
      error: `Radius absensi maksimal ${MAX_ATTENDANCE_RADIUS_METERS} meter dari titik tempat praktik.`
    };
  }
  return { valid: true, normalized: rounded, error: null };
}
function calculateHaversineDistanceMeters(lat1, lng1, lat2, lng2) {
  const R = 6371e3;
  const toRad = (deg) => deg * Math.PI / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}
function timeToMinutes(hhmm) {
  const [h, m] = hhmm.split(":").map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return 0;
  return h * 60 + m;
}
function formatMinutesToHHmm(totalMinutes) {
  const norm = (Math.round(totalMinutes) % 1440 + 1440) % 1440;
  const h = String(Math.floor(norm / 60)).padStart(2, "0");
  const m = String(norm % 60).padStart(2, "0");
  return `${h}:${m}`;
}
function sanitizeSelfieProofDataUrl(raw) {
  if (!raw || !String(raw).trim()) {
    return { valid: true, normalized: null };
  }
  const trimmed = String(raw).trim();
  if (!/^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)) {
    return {
      valid: false,
      normalized: null,
      error: "Format foto selfie tidak valid. Gunakan JPG, PNG, atau WebP."
    };
  }
  if (trimmed.length > 18e5) {
    return {
      valid: false,
      normalized: null,
      error: "Ukuran foto selfie terlalu besar setelah dikompresi (maks. ~1,3 MB)."
    };
  }
  return { valid: true, normalized: trimmed };
}
function normalizeHHmmInput(raw) {
  const cleaned = String(raw ?? "").trim().replace(/\./g, ":");
  const match = /^(\d{1,2}):(\d{1,2})(?::\d{1,2})?$/.exec(cleaned);
  if (!match) return cleaned;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (h > 24 || m > 59 || h === 24 && m > 0) return cleaned;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}
function evaluateDailyAttendanceTimeWindow(hhmm) {
  const normalized = normalizeHHmmInput(hhmm);
  const match = /^(\d{2}):(\d{2})$/.exec(normalized);
  if (!match) {
    return {
      valid: false,
      minutes: 0,
      error: "Format jam absen tidak valid (gunakan HH:mm)."
    };
  }
  const hours = Number(match[1]);
  const mins = Number(match[2]);
  if (hours > 24 || mins > 59 || hours === 24 && mins > 0) {
    return {
      valid: false,
      minutes: 0,
      error: "Jam absen tidak valid (batas maksimal 24:00)."
    };
  }
  const total = hours * 60 + mins;
  if (total < DAILY_ATTENDANCE_MIN_MINUTES || total > DAILY_ATTENDANCE_MAX_MINUTES) {
    return {
      valid: false,
      minutes: total,
      error: "Absen harian hanya dibuka pukul 06:00\u201324:00 WITA."
    };
  }
  return { valid: true, minutes: total, error: null };
}
function getEffectiveAttendanceStatus(record, referenceDate) {
  if (referenceDate && record.date < referenceDate && record.checkInTime && !record.checkOutTime && (record.attendanceStatus === "Hadir" || record.attendanceStatus === "Terlambat" || record.attendanceStatus === "Tugas Luar")) {
    return "Alpa";
  }
  return record.attendanceStatus;
}
function evaluateGpsCheckIn(input) {
  const hasValidCoords = typeof input.studentLat === "number" && Number.isFinite(input.studentLat) && typeof input.studentLng === "number" && Number.isFinite(input.studentLng);
  const distanceMeters = hasValidCoords ? calculateHaversineDistanceMeters(
    input.studentLat,
    input.studentLng,
    input.locationLat,
    input.locationLng
  ) : 0;
  const effectiveRadiusMeters = Math.min(
    MAX_ATTENDANCE_RADIUS_METERS,
    Math.max(10, Math.round(Number(input.radiusMeters) || 150))
  );
  const withinRadius = hasValidCoords && distanceMeters <= effectiveRadiusMeters;
  const gpsAccurateEnough = hasValidCoords && input.gpsAccuracyMeters <= input.maxGpsAccuracyMeters;
  const attendanceType = input.attendanceType ?? "praktek_ditempat";
  const dailyWindow = evaluateDailyAttendanceTimeWindow(input.checkInTime);
  if (attendanceType === "tugas_luar") {
    if (!dailyWindow.valid) {
      return {
        allowed: false,
        distanceMeters,
        distanceMeasured: hasValidCoords,
        withinRadius,
        gpsAccurateEnough,
        qrMatched: true,
        attendanceStatus: "Belum Absen",
        warnings: [],
        rejectionReason: dailyWindow.error
      };
    }
    const cleanDetail = (input.externalTaskDetail ?? "").trim();
    if (cleanDetail.length < 5) {
      return {
        allowed: false,
        distanceMeters,
        distanceMeasured: hasValidCoords,
        withinRadius,
        gpsAccurateEnough,
        qrMatched: true,
        attendanceStatus: "Belum Absen",
        warnings: [],
        rejectionReason: "Keterangan kegiatan tugas luar (atau alasan GPS error/offline) wajib diisi minimal 5 karakter."
      };
    }
    const requiresSelfie = Boolean(input.isOfflineFallback) || Boolean(input.gpsErrorFallback) || !hasValidCoords;
    const selfieCheck = sanitizeSelfieProofDataUrl(input.photoProofUrl);
    if (!selfieCheck.valid) {
      return {
        allowed: false,
        distanceMeters,
        distanceMeasured: hasValidCoords,
        withinRadius,
        gpsAccurateEnough,
        qrMatched: true,
        attendanceStatus: "Belum Absen",
        warnings: [],
        rejectionReason: selfieCheck.error || "Format foto selfie tidak valid."
      };
    }
    const hasSelfieProof = Boolean(selfieCheck.normalized || input.photoProofName?.trim());
    if (requiresSelfie && !hasSelfieProof) {
      return {
        allowed: false,
        distanceMeters,
        distanceMeasured: hasValidCoords,
        withinRadius,
        gpsAccurateEnough,
        qrMatched: true,
        attendanceStatus: "Belum Absen",
        warnings: [],
        rejectionReason: "Untuk absen Tugas Luar saat offline atau GPS bermasalah, wajib melampirkan foto selfie dan keterangan minimal 5 karakter."
      };
    }
    const tlWarnings = [];
    if (!hasValidCoords) {
      tlWarnings.push("Koordinat GPS tidak tersedia; bukti foto selfie dilampirkan untuk verifikasi pembimbing.");
    }
    if (input.isOfflineFallback) {
      tlWarnings.push("Absen dicatat dalam mode offline menggunakan foto selfie dan keterangan.");
    }
    return {
      allowed: true,
      distanceMeters,
      distanceMeasured: hasValidCoords,
      withinRadius,
      gpsAccurateEnough,
      qrMatched: true,
      attendanceStatus: "Tugas Luar",
      warnings: tlWarnings,
      rejectionReason: null
    };
  }
  const qrMatched = !input.requireDynamicQr || Boolean(input.providedQrCode) && input.providedQrCode?.trim().toUpperCase() === input.expectedQrCode?.trim().toUpperCase();
  const warnings2 = [];
  if (!hasValidCoords) {
    return {
      allowed: false,
      distanceMeters: 0,
      distanceMeasured: false,
      withinRadius: false,
      gpsAccurateEnough: false,
      qrMatched,
      attendanceStatus: "Belum Absen",
      warnings: warnings2,
      rejectionReason: "Lokasi GPS belum terbaca. Jika GPS error atau sedang offline, gunakan alternatif Absen Tugas Luar dengan melampirkan foto selfie dan keterangan."
    };
  }
  if (!input.hasActiveSchedule) {
    return {
      allowed: false,
      distanceMeters,
      distanceMeasured: true,
      withinRadius,
      gpsAccurateEnough,
      qrMatched,
      attendanceStatus: "Belum dijadwalkan",
      warnings: warnings2,
      rejectionReason: "Tidak ada jadwal praktik aktif pada tanggal ini."
    };
  }
  const normalizedStart = normalizeHHmmInput(input.scheduledStartTime);
  const normalizedCheckIn = normalizeHHmmInput(input.checkInTime);
  const startMins = timeToMinutes(normalizedStart);
  let actualMins = timeToMinutes(normalizedCheckIn);
  if (startMins < 180 && actualMins > 1200) {
    actualMins -= 1440;
  }
  const earliestAllowedMins = startMins - 60;
  const latestAllowedMins = startMins + 180;
  if (!dailyWindow.valid) {
    const windowReason = actualMins < earliestAllowedMins && actualMins >= 0 && actualMins < DAILY_ATTENDANCE_MIN_MINUTES ? `Absen harian dibuka pukul 06:00\u201324:00 WITA dan mulai 1 jam sebelum jadwal masuk (${formatMinutesToHHmm(earliestAllowedMins)}). (Waktu tercatat sistem: ${normalizedCheckIn} WITA)` : dailyWindow.error;
    return {
      allowed: false,
      distanceMeters,
      distanceMeasured: true,
      withinRadius,
      gpsAccurateEnough,
      qrMatched,
      attendanceStatus: "Belum Absen",
      warnings: warnings2,
      rejectionReason: windowReason
    };
  }
  if (actualMins < earliestAllowedMins) {
    return {
      allowed: false,
      distanceMeters,
      distanceMeasured: true,
      withinRadius,
      gpsAccurateEnough,
      qrMatched,
      attendanceStatus: "Belum Absen",
      warnings: warnings2,
      rejectionReason: `Absen masuk baru dapat dilakukan maksimal 1 jam sebelum jadwal masuk (${formatMinutesToHHmm(earliestAllowedMins)}).`
    };
  }
  if (actualMins > latestAllowedMins) {
    return {
      allowed: false,
      distanceMeters,
      distanceMeasured: true,
      withinRadius,
      gpsAccurateEnough,
      qrMatched,
      attendanceStatus: "Belum Absen",
      warnings: warnings2,
      rejectionReason: `Batas waktu absen masuk maksimal 3 jam setelah jadwal masuk (${formatMinutesToHHmm(latestAllowedMins)}) telah terlewati.`
    };
  }
  if (!withinRadius) {
    return {
      allowed: false,
      distanceMeters,
      distanceMeasured: true,
      withinRadius,
      gpsAccurateEnough,
      qrMatched,
      attendanceStatus: "Belum Absen",
      warnings: warnings2,
      rejectionReason: `Posisi berada ${distanceMeters}m di luar batas zona radius maksimal (${effectiveRadiusMeters}m). Tidak dapat melakukan absen.`
    };
  }
  if (!qrMatched) {
    return {
      allowed: false,
      distanceMeters,
      distanceMeasured: true,
      withinRadius,
      gpsAccurateEnough,
      qrMatched,
      attendanceStatus: "Belum Absen",
      warnings: warnings2,
      rejectionReason: "Scan QR / Barcode dari Admin Tempat Praktik wajib valid."
    };
  }
  const isLate = actualMins > startMins + input.lateGraceMinutes;
  return {
    allowed: true,
    distanceMeters,
    distanceMeasured: true,
    withinRadius,
    gpsAccurateEnough,
    qrMatched,
    attendanceStatus: isLate ? "Terlambat" : "Hadir",
    warnings: warnings2,
    rejectionReason: null
  };
}
function evaluateGpsCheckOut(params) {
  const dailyWindow = evaluateDailyAttendanceTimeWindow(params.checkOutTime);
  if (!dailyWindow.valid) {
    const reason = dailyWindow.error || "Absen pulang hanya dibuka pukul 06:00\u201324:00.";
    return {
      allowed: false,
      requiresOvertimeConfirmation: false,
      checkOutStatus: null,
      verdict: "Belum Boleh Pulang",
      overtimeMinutes: 0,
      note: reason,
      rejectionReason: reason
    };
  }
  if (params.attendanceType === "tugas_luar") {
    return {
      allowed: true,
      requiresOvertimeConfirmation: false,
      checkOutStatus: "Tugas Luar",
      verdict: "Tugas Luar",
      overtimeMinutes: 0,
      note: `Check-out Tugas Luar tercatat pukul ${params.checkOutTime}.`,
      rejectionReason: null
    };
  }
  const startM = timeToMinutes(params.scheduledStartTime);
  let endM = timeToMinutes(params.scheduledEndTime);
  let outM = timeToMinutes(params.checkOutTime);
  if (endM <= startM) {
    endM += 24 * 60;
    if (outM < startM) {
      outM += 24 * 60;
    }
  }
  const earliestOutM = endM - 180;
  const latestRegularOutM = endM + 60;
  if (outM < earliestOutM) {
    const reason = `Absen pulang maksimal dimulai 3 jam sebelum jam pulang shift (${formatMinutesToHHmm(earliestOutM)}).`;
    return {
      allowed: false,
      requiresOvertimeConfirmation: false,
      checkOutStatus: null,
      verdict: "Belum Boleh Pulang",
      overtimeMinutes: 0,
      note: reason,
      rejectionReason: reason
    };
  }
  if (outM < endM) {
    return {
      allowed: true,
      requiresOvertimeConfirmation: false,
      checkOutStatus: "Pulang Mendahului",
      verdict: "Pulang Mendahului",
      overtimeMinutes: 0,
      note: `Check-out ${params.checkOutTime} tercatat Pulang Mendahului (${endM - outM} menit sebelum ${params.scheduledEndTime}).`,
      rejectionReason: null
    };
  }
  if (outM <= latestRegularOutM) {
    return {
      allowed: true,
      requiresOvertimeConfirmation: false,
      checkOutStatus: "Tepat Waktu",
      verdict: "Tepat Waktu",
      overtimeMinutes: 0,
      note: `Check-out ${params.checkOutTime} tercatat Pulang Tepat Waktu (batas reguler s.d. ${formatMinutesToHHmm(latestRegularOutM)}).`,
      rejectionReason: null
    };
  }
  const overtimeMinutes = outM - endM;
  if (!params.confirmOvertime) {
    const reason = `Waktu pulang (${params.checkOutTime}) melewati batas maksimal 1 jam setelah jam pulang (${formatMinutesToHHmm(latestRegularOutM)}). Konfirmasikan lembur untuk melanjutkan check-out.`;
    return {
      allowed: false,
      requiresOvertimeConfirmation: true,
      checkOutStatus: "Lembur",
      verdict: "Lembur",
      overtimeMinutes,
      note: reason,
      rejectionReason: reason
    };
  }
  return {
    allowed: true,
    requiresOvertimeConfirmation: false,
    checkOutStatus: "Lembur",
    verdict: "Lembur",
    overtimeMinutes,
    note: `Check-out Lembur tercatat pukul ${params.checkOutTime} (+${overtimeMinutes} menit dari jam pulang ${params.scheduledEndTime}).`,
    rejectionReason: null
  };
}
function sanitizeExternalHttpUrl(raw) {
  const trimmed = (raw ?? "").trim();
  if (!trimmed) {
    return { valid: true, normalized: null };
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return {
        valid: false,
        normalized: null,
        error: "Link bukti foto harus menggunakan protokol https:// atau http://."
      };
    }
    return { valid: true, normalized: parsed.toString() };
  } catch {
    return {
      valid: false,
      normalized: null,
      error: "Format link bukti foto tidak valid. Contoh: https://drive.google.com/..."
    };
  }
}
function validateAvatarImageUrl(raw) {
  const trimmed = (raw ?? "").trim();
  if (!trimmed) {
    return { valid: true, normalized: null };
  }
  if (/^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)) {
    if (trimmed.length > 48e4) {
      return {
        valid: false,
        normalized: null,
        error: "Ukuran foto profil terlalu besar. Maksimal sekitar 350 KB."
      };
    }
    return { valid: true, normalized: trimmed };
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:") {
      return {
        valid: false,
        normalized: null,
        error: "URL foto profil harus menggunakan protokol https:// atau unggah file gambar langsung."
      };
    }
    return { valid: true, normalized: parsed.toString() };
  } catch {
    return {
      valid: false,
      normalized: null,
      error: "Format foto profil tidak valid. Gunakan file JPG/PNG/WebP atau tautan https://."
    };
  }
}
function validatePublicAttachmentLink(rawUrl, options) {
  const label = options?.label ?? "Link lampiran Google Drive / Media Sosial";
  const trimmed = (rawUrl ?? "").trim();
  if (!trimmed) {
    if (options?.required) {
      return {
        valid: false,
        normalized: null,
        error: `${label} wajib diisi (gunakan link Google Drive akses publik atau media sosial).`
      };
    }
    return { valid: true, normalized: null };
  }
  const checked = sanitizeExternalHttpUrl(trimmed);
  if (!checked.valid || !checked.normalized) {
    return {
      valid: false,
      normalized: null,
      error: checked.error || `${label} harus berupa tautan publik diawali https:// atau http://.`
    };
  }
  return { valid: true, normalized: checked.normalized };
}
function evaluateLeaveOrSickRequest(params) {
  const urlCheck = validatePublicAttachmentLink(params.attachmentUrl, {
    required: false,
    label: "Link surat izin/sakit (Google Drive/Sosmed)"
  });
  if (!urlCheck.valid) {
    return {
      valid: false,
      isLateRequest: false,
      initialStatus: "Revision Required",
      error: urlCheck.error || "Link lampiran surat tidak valid.",
      normalizedUrl: null,
      resolvedAttachmentName: params.attachmentName.trim()
    };
  }
  const resolvedAttachmentName = params.attachmentName.trim() || (urlCheck.normalized ? urlCheck.normalized.includes("drive.google.com") ? "Lampiran Google Drive" : "Tautan Lampiran Publik" : "");
  if (!params.targetDate) {
    return {
      valid: false,
      isLateRequest: false,
      initialStatus: "Draft",
      error: "Tanggal praktik yang ditinggalkan wajib dipilih.",
      normalizedUrl: urlCheck.normalized,
      resolvedAttachmentName
    };
  }
  if (!params.reason.trim() || params.reason.trim().length < 5) {
    return {
      valid: false,
      isLateRequest: false,
      initialStatus: "Draft",
      error: "Alasan pengajuan wajib diisi minimal 5 karakter.",
      normalizedUrl: urlCheck.normalized,
      resolvedAttachmentName
    };
  }
  if (!resolvedAttachmentName && !urlCheck.normalized) {
    return {
      valid: false,
      isLateRequest: false,
      initialStatus: "Revision Required",
      error: "Link Google Drive (akses publik) / Media Sosial atau nama lampiran surat wajib diisi.",
      normalizedUrl: null,
      resolvedAttachmentName: ""
    };
  }
  const target = (/* @__PURE__ */ new Date(`${params.targetDate}T00:00:00Z`)).getTime();
  const submitted = (/* @__PURE__ */ new Date(`${params.submittedDate}T00:00:00Z`)).getTime();
  const diffDays = Math.round((target - submitted) / (1e3 * 60 * 60 * 24));
  if (params.kind === "izin") {
    if (diffDays < 0) {
      return {
        valid: false,
        isLateRequest: true,
        initialStatus: "Late Submission",
        error: "Izin terencana tidak dapat diajukan untuk tanggal yang sudah lewat.",
        normalizedUrl: urlCheck.normalized,
        resolvedAttachmentName
      };
    }
    const isLateRequest = diffDays < 1;
    return {
      valid: true,
      isLateRequest,
      initialStatus: isLateRequest ? "Late Submission" : "Waiting Verification",
      error: null,
      normalizedUrl: urlCheck.normalized,
      resolvedAttachmentName
    };
  }
  if (diffDays < -1) {
    return {
      valid: true,
      isLateRequest: true,
      initialStatus: "Late Submission",
      error: null,
      normalizedUrl: urlCheck.normalized,
      resolvedAttachmentName
    };
  }
  return {
    valid: true,
    isLateRequest: false,
    initialStatus: "Waiting Verification",
    error: null,
    normalizedUrl: urlCheck.normalized,
    resolvedAttachmentName
  };
}
function computeCompetencyAverages(validations) {
  if (validations.length === 0) {
    return {
      sikap: 0,
      disiplin: 0,
      keterampilan: 0,
      inisiatif: 0,
      overall: 0,
      count: 0
    };
  }
  let sikap = 0;
  let disiplin = 0;
  let keterampilan = 0;
  let inisiatif = 0;
  for (const v of validations) {
    sikap += v.scores.sikap;
    disiplin += v.scores.disiplin;
    keterampilan += v.scores.keterampilan;
    inisiatif += v.scores.inisiatif;
  }
  const n = validations.length;
  const avgSikap = Math.round(sikap / n * 10) / 10;
  const avgDisiplin = Math.round(disiplin / n * 10) / 10;
  const avgKeterampilan = Math.round(keterampilan / n * 10) / 10;
  const avgInisiatif = Math.round(inisiatif / n * 10) / 10;
  const overall = Math.round((avgSikap + avgDisiplin + avgKeterampilan + avgInisiatif) / 4 * 10) / 10;
  return {
    sikap: avgSikap,
    disiplin: avgDisiplin,
    keterampilan: avgKeterampilan,
    inisiatif: avgInisiatif,
    overall,
    count: n
  };
}
function canTransitionWarningStatus(from, to) {
  if (from === to) return true;
  return WARNING_TRANSITIONS[from]?.includes(to) ?? false;
}
function detectAutomaticWarnings(params) {
  const newWarnings = [];
  const hasOpenCategory = (studentId, category) => params.existingWarnings.some(
    (w) => w.studentId === studentId && w.category === category && w.status !== "Resolved" && w.status !== "Closed"
  );
  for (const student of params.students) {
    const placement = params.placements.find(
      (p) => p.studentId === student.id && p.status === "Aktif"
    );
    if (!placement) continue;
    const studentAtt = params.attendance.filter((a) => a.studentId === student.id).sort((a, b) => a.date.localeCompare(b.date));
    const lateCount = studentAtt.filter(
      (a) => getEffectiveAttendanceStatus(a, params.referenceDate) === "Terlambat"
    ).length;
    if (lateCount >= params.settings.lateRepeatThreshold && !hasOpenCategory(student.id, "Keterlambatan berulang")) {
      newWarnings.push({
        studentId: student.id,
        locationId: placement.locationId,
        teacherId: student.teacherId,
        priority: "High",
        category: "Keterlambatan berulang",
        title: `Terlambat ${lateCount}x pada periode praktik`,
        description: `${student.name} tercatat terlambat sebanyak ${lateCount} kali (batas toleransi: ${params.settings.lateRepeatThreshold}x).`,
        source: "Otomatis",
        status: "New",
        followUpNotes: "",
        studentResponse: null
      });
    }
    let maxConsecutiveAlpa = 0;
    let streak = 0;
    for (const a of studentAtt) {
      if (getEffectiveAttendanceStatus(a, params.referenceDate) === "Alpa") {
        streak++;
        if (streak > maxConsecutiveAlpa) maxConsecutiveAlpa = streak;
      } else {
        streak = 0;
      }
    }
    if (maxConsecutiveAlpa >= params.settings.consecutiveAlpaThreshold && !hasOpenCategory(student.id, "Risiko kedisiplinan")) {
      newWarnings.push({
        studentId: student.id,
        locationId: placement.locationId,
        teacherId: student.teacherId,
        priority: "Critical",
        category: "Risiko kedisiplinan",
        title: `Alpa ${maxConsecutiveAlpa} hari berturut-turut`,
        description: `${student.name} tidak hadir tanpa keterangan / tidak absen pulang (Alpa) ${maxConsecutiveAlpa} hari berturut-turut.`,
        source: "Otomatis",
        status: "New",
        followUpNotes: "",
        studentResponse: null
      });
    }
    const incompletePast = studentAtt.filter(
      (a) => a.date < params.referenceDate && a.checkInTime && !a.checkOutTime
    );
    if (incompletePast.length > 0 && !hasOpenCategory(student.id, "Absensi tidak lengkap")) {
      newWarnings.push({
        studentId: student.id,
        locationId: placement.locationId,
        teacherId: student.teacherId,
        priority: "Medium",
        category: "Absensi tidak lengkap",
        title: `${incompletePast.length} absensi belum check-out`,
        description: `${student.name} melakukan check-in pada ${incompletePast[0].date} tanpa catatan check-out.`,
        source: "Otomatis",
        status: "New",
        followUpNotes: "",
        studentResponse: null
      });
    }
    const attIds = new Set(studentAtt.map((a) => a.id));
    const studentVals = params.validations.filter((v) => attIds.has(v.attendanceId));
    const avg = computeCompetencyAverages(studentVals);
    if (avg.count > 0 && avg.overall < 2.5 && !hasOpenCategory(student.id, "Kompetensi perlu bimbingan")) {
      newWarnings.push({
        studentId: student.id,
        locationId: placement.locationId,
        teacherId: student.teacherId,
        priority: "High",
        category: "Kompetensi perlu bimbingan",
        title: `Skor evaluasi industri rendah (${avg.overall}/5)`,
        description: `Rata-rata penilaian mentor industri untuk ${student.name} berada di bawah standar (${avg.overall}/5).`,
        source: "Otomatis",
        status: "New",
        followUpNotes: "",
        studentResponse: null
      });
    }
  }
  return newWarnings;
}
function evaluatePasswordStrength(password) {
  const value = String(password ?? "");
  const checks = {
    minLength: value.length >= 8,
    hasLower: /[a-z]/.test(value),
    hasUpper: /[A-Z]/.test(value),
    hasDigit: /[0-9]/.test(value),
    hasSymbol: /[^A-Za-z0-9]/.test(value)
  };
  let error = null;
  if (!checks.minLength) {
    error = "Kata sandi minimal 8 karakter.";
  } else if (!checks.hasUpper) {
    error = "Kata sandi harus mengandung minimal 1 huruf besar (A\u2013Z).";
  } else if (!checks.hasLower) {
    error = "Kata sandi harus mengandung minimal 1 huruf kecil (a\u2013z).";
  } else if (!checks.hasDigit) {
    error = "Kata sandi harus mengandung minimal 1 angka (0\u20139).";
  }
  const coreCount = Number(checks.minLength) + Number(checks.hasLower) + Number(checks.hasUpper) + Number(checks.hasDigit);
  let score = 0;
  let label = "Sangat Lemah";
  if (!value) {
    score = 0;
    label = "Sangat Lemah";
  } else if (coreCount <= 2) {
    score = 1;
    label = "Lemah";
  } else if (coreCount === 3) {
    score = 2;
    label = "Cukup";
  } else if (coreCount === 4 && (checks.hasSymbol || value.length >= 12)) {
    score = 4;
    label = "Sangat Kuat";
  } else {
    score = 3;
    label = "Kuat";
  }
  return {
    valid: error === null,
    error,
    score,
    label,
    checks
  };
}
function validateStrongPassword(password, fieldLabel = "Kata sandi") {
  const report = evaluatePasswordStrength(password);
  if (report.valid) return null;
  if (fieldLabel === "Kata sandi") return report.error;
  return (report.error || "Kata sandi tidak memenuhi syarat.").replace(
    /^Kata sandi/,
    fieldLabel
  );
}
function normalizeStudentNik(raw) {
  return String(raw ?? "").replace(/[^0-9]/g, "");
}
function normalizeIdentityKey(raw) {
  return String(raw ?? "").trim().replace(/\s+/g, "").toUpperCase();
}
function validateStudentNik(raw, options) {
  const trimmed = String(raw ?? "").trim();
  if (!trimmed) {
    if (options?.required) {
      return {
        valid: false,
        normalized: null,
        error: "NIK siswa (16 digit angka) wajib diisi sebagai kunci unik anti-duplikat."
      };
    }
    return { valid: true, normalized: null, error: null };
  }
  const hasInvalidChars = /[^\d\s.-]/.test(trimmed);
  const digitsOnly = normalizeStudentNik(trimmed);
  if (hasInvalidChars || digitsOnly.length !== 16) {
    return {
      valid: false,
      normalized: null,
      error: "NIK siswa harus terdiri dari tepat 16 digit angka."
    };
  }
  return { valid: true, normalized: digitsOnly, error: null };
}
function formatStudentClassAndMajor(classLevel, majorGroup) {
  const cls = String(classLevel ?? "").trim();
  const maj = String(majorGroup ?? "").trim();
  if (cls && maj) return `${cls} ${maj}`;
  return cls || maj || "XII P1";
}
function formatAdminKeyCode(seq) {
  const safeSeq = Number.isFinite(seq) && seq >= 1 ? Math.floor(seq) : 1;
  return `adminhits${String(safeSeq).padStart(4, "0")}`;
}
function isCanonicalAdminKeyCode(raw) {
  return /^adminhits\d{4,}$/i.test(String(raw ?? "").trim());
}
function getNextAdminKeyCode(existingCodes) {
  let maxSeq = 0;
  for (const code of existingCodes) {
    const match = /^adminhits(\d{4,})$/i.exec(String(code ?? "").trim());
    if (match) {
      const parsed = Number.parseInt(match[1], 10);
      if (Number.isFinite(parsed) && parsed > maxSeq) {
        maxSeq = parsed;
      }
    }
  }
  return formatAdminKeyCode(maxSeq + 1);
}
function generateDefaultPlacementSchedules(input) {
  const maxDays = Math.min(366, Math.max(1, input.maxDays ?? 180));
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.startDate) || !/^\d{4}-\d{2}-\d{2}$/.test(input.endDate)) {
    return [];
  }
  const [sy, sm, sd] = input.startDate.split("-").map(Number);
  const [ey, em, ed] = input.endDate.split("-").map(Number);
  const cursor = new Date(Date.UTC(sy, sm - 1, sd));
  const end = new Date(Date.UTC(ey, em - 1, ed));
  if (end.getTime() < cursor.getTime()) return [];
  const rows = [];
  for (let i = 0; i < maxDays && cursor.getTime() <= end.getTime(); i++) {
    const yyyy = cursor.getUTCFullYear();
    const mm = String(cursor.getUTCMonth() + 1).padStart(2, "0");
    const dd = String(cursor.getUTCDate()).padStart(2, "0");
    const isoDate = `${yyyy}-${mm}-${dd}`;
    const isSunday = cursor.getUTCDay() === 0;
    rows.push({
      date: isoDate,
      shiftName: isSunday ? "Libur / Off Duty" : input.shiftName,
      startTime: isSunday ? "00:00" : input.startTime,
      endTime: isSunday ? "00:00" : input.endTime,
      isHoliday: isSunday
    });
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return rows;
}
function validateRegistrationFields(input) {
  if (input.role === "super_admin") {
    return "Role Super Admin tidak tersedia melalui pendaftaran umum.";
  }
  if (input.name.trim().length < 3) {
    return "Nama lengkap minimal 3 karakter.";
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email.trim())) {
    return "Format alamat email tidak valid.";
  }
  if (input.phone.replace(/\D/g, "").length < 9) {
    return "Nomor HP minimal 9 digit angka.";
  }
  const cleanId = String(input.identityNumber ?? "").trim();
  if (input.role === "siswa") {
    if (cleanId.length < 4) {
      return "NIS siswa (kunci unik) wajib diisi minimal 4 karakter.";
    }
  } else if (input.role === "guru") {
    if (cleanId.length < 4) {
      return "NIP guru wajib diisi minimal 4 karakter.";
    }
  }
  if (input.role === "siswa" && input.className !== void 0) {
    const cleanClass = input.className.trim().toUpperCase();
    if (!STUDENT_CLASS_LEVELS.includes(cleanClass)) {
      return "Pilih kelas siswa: X, XI, atau XII.";
    }
  }
  if (input.role === "siswa" && input.major !== void 0) {
    const cleanMajor = input.major.trim().toUpperCase();
    if (!STUDENT_MAJOR_GROUPS.includes(cleanMajor)) {
      return "Pilih jurusan siswa: P1 s.d. P8.";
    }
  }
  const passwordErr = validateStrongPassword(input.password, "Kata sandi");
  if (passwordErr) {
    return passwordErr;
  }
  return null;
}
function formatCsvExport(headers, rows) {
  const escape = (cell) => {
    const str = String(cell ?? "");
    if (str.includes(",") || str.includes('"') || str.includes("\n")) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  return [headers.map(escape).join(","), ...rows.map((r) => r.map(escape).join(","))].join(
    "\n"
  );
}
function swapScheduleShifts(schedules2, scheduleIdA, scheduleIdB) {
  const a = schedules2.find((s) => s.id === scheduleIdA);
  const b = schedules2.find((s) => s.id === scheduleIdB);
  if (!a || !b || a.id === b.id) return null;
  return schedules2.map((item) => {
    if (item.id === a.id) {
      return {
        ...item,
        shiftName: b.shiftName,
        startTime: b.startTime,
        endTime: b.endTime,
        taskRole: b.taskRole,
        isHoliday: b.isHoliday
      };
    }
    if (item.id === b.id) {
      return {
        ...item,
        shiftName: a.shiftName,
        startTime: a.startTime,
        endTime: a.endTime,
        taskRole: a.taskRole,
        isHoliday: a.isHoliday
      };
    }
    return item;
  });
}
function formatSuperAdminValidatorName(name) {
  const clean = name.trim();
  if (!clean) return `Super Admin ${SUPER_ADMIN_VALIDATOR_SUFFIX}`;
  if (clean.includes(SUPER_ADMIN_VALIDATOR_SUFFIX)) return clean;
  return `${clean} ${SUPER_ADMIN_VALIDATOR_SUFFIX}`;
}
function formatSuperAdminInterestNote(baseComment, interestNote) {
  const cleanBase = baseComment.trim().replace(INTEREST_NOTE_REGEX, "").trim();
  const cleanInterest = (interestNote ?? "").trim();
  if (!cleanInterest) return cleanBase;
  return `[Kepentingan Super Admin: ${cleanInterest}]${cleanBase ? ` ${cleanBase}` : ""}`;
}
function formatAttendanceInterestNote(baseNotes, interestNote) {
  return formatSuperAdminInterestNote(baseNotes, interestNote);
}
function daysBetweenIsoDates(fromIso, toIso) {
  const fromMs = Date.parse(`${fromIso.slice(0, 10)}T00:00:00Z`);
  const toMs = Date.parse(`${toIso.slice(0, 10)}T00:00:00Z`);
  if (!Number.isFinite(fromMs) || !Number.isFinite(toMs)) return 0;
  return Math.round((toMs - fromMs) / 864e5);
}
function formatMonthLabelId(monthKey) {
  const [yStr, mStr] = monthKey.split("-");
  const mIdx = Number(mStr) - 1;
  const monthName = INDONESIAN_MONTHS[mIdx] ?? monthKey;
  return yStr ? `${monthName} ${yStr}` : monthKey;
}
function computePublicMonthlyHighlights(input) {
  const studentMap = new Map(input.students.map((s) => [s.id, s]));
  const locationMap = new Map(input.locations.map((l) => [l.id, l]));
  const activePlacementByStudent = /* @__PURE__ */ new Map();
  for (const plc of input.placements) {
    if (plc.status === "Aktif" || !activePlacementByStudent.has(plc.studentId)) {
      activePlacementByStudent.set(plc.studentId, plc);
    }
  }
  const journalMap = new Map(input.journals.map((j) => [j.id, j]));
  const attendanceMap = new Map(input.attendance.map((a) => [a.id, a]));
  const monthBuckets = /* @__PURE__ */ new Map();
  const ensureBucket = (monthKey, studentId) => {
    let byStu = monthBuckets.get(monthKey);
    if (!byStu) {
      byStu = /* @__PURE__ */ new Map();
      monthBuckets.set(monthKey, byStu);
    }
    let b = byStu.get(studentId);
    if (!b) {
      b = {
        studentId,
        totalStars: 0,
        reviewCount: 0,
        scoreSum: 0,
        scoreCount: 0
      };
      byStu.set(studentId, b);
    }
    return b;
  };
  for (const rev of input.journalReviews) {
    const jrn = journalMap.get(rev.journalId);
    if (!jrn || !jrn.date || jrn.date.length < 7) continue;
    if (!studentMap.has(jrn.studentId)) continue;
    const monthKey = jrn.date.slice(0, 7);
    const bucket = ensureBucket(monthKey, jrn.studentId);
    const stars = Math.max(0, Math.min(5, Number(rev.starRating) || 0));
    bucket.totalStars += stars;
    bucket.reviewCount += 1;
  }
  for (const val of input.validations) {
    const att = attendanceMap.get(val.attendanceId);
    if (!att || !att.date || att.date.length < 7) continue;
    if (!studentMap.has(att.studentId)) continue;
    const monthKey = att.date.slice(0, 7);
    const bucket = ensureBucket(monthKey, att.studentId);
    const avg = (Number(val.scores.sikap || 0) + Number(val.scores.disiplin || 0) + Number(val.scores.keterampilan || 0) + Number(val.scores.inisiatif || 0)) / 4;
    if (avg > 0) {
      bucket.scoreSum += avg;
      bucket.scoreCount += 1;
    }
  }
  const maxMonths = input.maxMonths ?? 6;
  const sortedMonths = Array.from(monthBuckets.keys()).sort((a, b) => b.localeCompare(a)).slice(0, maxMonths);
  const monthlyTop = sortedMonths.map((monthKey) => {
    const byStu = monthBuckets.get(monthKey);
    const ranked = Array.from(byStu.values()).map((b) => {
      const stu = studentMap.get(b.studentId);
      const plc = activePlacementByStudent.get(b.studentId);
      const loc = plc ? locationMap.get(plc.locationId) : void 0;
      return {
        studentId: b.studentId,
        studentName: stu.name,
        className: stu.className,
        locationName: loc?.name ?? "Mitra Industri HITS",
        totalStars: b.totalStars,
        reviewCount: b.reviewCount,
        avgScore: b.scoreCount > 0 ? Math.round(b.scoreSum / b.scoreCount * 10) / 10 : 0
      };
    }).sort((a, b) => {
      if (b.totalStars !== a.totalStars) return b.totalStars - a.totalStars;
      if (b.avgScore !== a.avgScore) return b.avgScore - a.avgScore;
      if (b.reviewCount !== a.reviewCount) return b.reviewCount - a.reviewCount;
      return a.studentName.localeCompare(b.studentName);
    }).slice(0, 3);
    return {
      monthKey,
      monthLabel: formatMonthLabelId(monthKey),
      topStudents: ranked
    };
  });
  const adminsByLocation = /* @__PURE__ */ new Map();
  for (const adm of input.practiceAdmins ?? []) {
    const arr = adminsByLocation.get(adm.locationId) ?? [];
    arr.push({ id: adm.id, name: adm.name, position: adm.position });
    adminsByLocation.set(adm.locationId, arr);
  }
  const activeCountByLocation = /* @__PURE__ */ new Map();
  for (const plc of input.placements) {
    if (plc.status === "Aktif") {
      activeCountByLocation.set(
        plc.locationId,
        (activeCountByLocation.get(plc.locationId) ?? 0) + 1
      );
    }
  }
  const locations = input.locations.map((loc) => ({
    id: loc.id,
    name: loc.name,
    industrySector: loc.industrySector,
    address: loc.address,
    latitude: loc.latitude,
    longitude: loc.longitude,
    radiusMeters: loc.radiusMeters,
    googleViewUrl: loc.googleViewUrl ?? null,
    googlePhotoUrl: loc.googlePhotoUrl ?? null,
    googleRating: loc.googleRating ?? null,
    googleReviewCount: loc.googleReviewCount ?? null,
    googleReviewSummary: loc.googleReviewSummary ?? null,
    googlePlaceId: loc.googlePlaceId ?? null,
    googlePhotos: Array.isArray(loc.googlePhotos) ? loc.googlePhotos : null,
    googleReviews: Array.isArray(loc.googleReviews) ? loc.googleReviews : null,
    googleSyncedAt: loc.googleSyncedAt ?? null,
    admins: adminsByLocation.get(loc.id) ?? [],
    activeStudentsCount: activeCountByLocation.get(loc.id) ?? 0
  }));
  return {
    totalStudents: input.students.length,
    totalLocations: input.locations.length,
    totalActivePlacements: input.placements.filter((p) => p.status === "Aktif").length,
    monthlyTop,
    locations
  };
}
function canStudentEditJournal(status) {
  return status === "Draft" || status === "Submitted" || status === "Revision Required";
}
function parseBulkUsersCsv(rawText, defaultPasswordFallback = DEFAULT_TEMP_PASSWORD) {
  const lines = rawText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (lines.length === 0) {
    return { validRows: [], errors: ["Daftar pengguna masal masih kosong."] };
  }
  const validRows = [];
  const errors = [];
  const seenEmails = /* @__PURE__ */ new Set();
  const seenStudentNis = /* @__PURE__ */ new Set();
  const seenStudentNik = /* @__PURE__ */ new Set();
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const delim = line.includes("	") ? "	" : line.includes(";") && !line.includes(",") ? ";" : ",";
    const cols = line.split(delim).map((c) => c.trim().replace(/^"|"$/g, ""));
    if (i === 0 && (cols[0]?.toLowerCase().includes("role") || cols[0]?.toLowerCase().includes("peran") || cols[2]?.toLowerCase().includes("email"))) {
      continue;
    }
    if (cols.length < 4) {
      errors.push(
        `Baris ${i + 1}: minimal 4 kolom (Role, Nama, Email, NIS/NIP/ID).`
      );
      continue;
    }
    const rawRole = (cols[0] ?? "").toLowerCase();
    let role = null;
    if (rawRole === "siswa" || rawRole === "student" || rawRole === "murid") {
      role = "siswa";
    } else if (rawRole === "guru" || rawRole === "teacher" || rawRole === "pembimbing") {
      role = "guru";
    } else if (rawRole === "admin_industri" || rawRole === "admin industri" || rawRole === "admin praktek" || rawRole === "admin praktik" || rawRole === "admin") {
      role = "admin_industri";
    }
    if (!role) {
      errors.push(
        `Baris ${i + 1}: role "${cols[0]}" tidak dikenali (gunakan siswa, guru, atau admin_industri).`
      );
      continue;
    }
    const name = (cols[1] ?? "").trim();
    const email = (cols[2] ?? "").trim().toLowerCase();
    const identityNumber = (cols[3] ?? "").trim();
    const phone = (cols[4] ?? "").trim() || "081200000000";
    const extraInfo = (cols[5] ?? "").trim();
    const rowPass = (cols[6] ?? "").trim() || defaultPasswordFallback || DEFAULT_TEMP_PASSWORD;
    const rawNik = (cols[7] ?? "").trim();
    if (name.length < 3) {
      errors.push(`Baris ${i + 1}: nama "${name}" minimal 3 karakter.`);
      continue;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      errors.push(`Baris ${i + 1}: email "${email}" tidak valid.`);
      continue;
    }
    if (seenEmails.has(email)) {
      errors.push(`Baris ${i + 1}: email "${email}" duplikat di daftar impor.`);
      continue;
    }
    if (identityNumber.length < 4 && role !== "admin_industri") {
      errors.push(
        `Baris ${i + 1}: ${role === "siswa" ? "NIS" : "NIP"} "${identityNumber}" minimal 4 karakter.`
      );
      continue;
    }
    let normalizedNik = null;
    if (role === "siswa") {
      const nisKey = normalizeIdentityKey(identityNumber);
      if (seenStudentNis.has(nisKey)) {
        errors.push(`Baris ${i + 1}: NIS "${identityNumber}" duplikat di daftar impor.`);
        continue;
      }
      if (rawNik) {
        const nikCheck = validateStudentNik(rawNik, { required: false });
        if (!nikCheck.valid) {
          errors.push(`Baris ${i + 1}: ${nikCheck.error}`);
          continue;
        }
        if (nikCheck.normalized && seenStudentNik.has(nikCheck.normalized)) {
          errors.push(`Baris ${i + 1}: NIK "${nikCheck.normalized}" duplikat di daftar impor.`);
          continue;
        }
        normalizedNik = nikCheck.normalized;
      }
    }
    if (rowPass !== DEFAULT_TEMP_PASSWORD) {
      const passErr = validateStrongPassword(rowPass, "Password");
      if (passErr) {
        errors.push(`Baris ${i + 1}: ${passErr}`);
        continue;
      }
    }
    seenEmails.add(email);
    if (role === "siswa") {
      seenStudentNis.add(normalizeIdentityKey(identityNumber));
      if (normalizedNik) seenStudentNik.add(normalizedNik);
    }
    validRows.push({
      role,
      name,
      email,
      identityNumber,
      nik: normalizedNik,
      phone,
      extraInfo,
      defaultPassword: rowPass
    });
  }
  return { validRows, errors };
}
function normalizeMinutesRange(startHHmm, endHHmm) {
  const s = timeToMinutes(startHHmm);
  let e = timeToMinutes(endHHmm);
  if (e <= s) e += 24 * 60;
  return [s, e];
}
function doShiftTimesOverlap(aStart, aEnd, bStart, bEnd) {
  const [s1, e1] = normalizeMinutesRange(aStart, aEnd);
  const [s2, e2] = normalizeMinutesRange(bStart, bEnd);
  return s1 < e2 && s2 < e1;
}
function detectPlacementAndShiftConflict(input) {
  const activeStatuses = /* @__PURE__ */ new Set([
    "Aktif",
    "Menunggu Validasi Admin"
  ]);
  const otherActive = input.placements.find(
    (p) => p.studentId === input.studentId && p.id !== (input.targetPlacementId ?? "") && activeStatuses.has(p.status)
  );
  if (otherActive) {
    const locName = input.locations.find((l) => l.id === otherActive.locationId)?.name ?? otherActive.locationId;
    const sameLoc = otherActive.locationId === input.targetLocationId;
    return {
      hasConflict: true,
      conflictType: "active_placement",
      conflictingPlacement: otherActive,
      conflictingSchedule: null,
      message: sameLoc ? `Siswa sudah memiliki penempatan ${otherActive.status} di ${locName} (${otherActive.shiftName} ${otherActive.checkInStart}\u2013${otherActive.checkOutEnd}). Ubah data yang ada atau tarik penempatan sebelumnya.` : `Siswa masih terdaftar (${otherActive.status}) di ${locName} (${otherActive.shiftName} ${otherActive.checkInStart}\u2013${otherActive.checkOutEnd}). Untuk mencegah double tempat & double shift, tarik siswa dari tempat sebelumnya terlebih dahulu.`
    };
  }
  if (input.targetDate) {
    const conflictingSch = input.schedules.find(
      (s) => s.studentId === input.studentId && s.date === input.targetDate && !s.isHoliday && s.placementId !== (input.targetPlacementId ?? "") && doShiftTimesOverlap(s.startTime, s.endTime, input.checkInStart, input.checkOutEnd)
    );
    if (conflictingSch) {
      return {
        hasConflict: true,
        conflictType: "double_shift",
        conflictingPlacement: null,
        conflictingSchedule: conflictingSch,
        message: `Jadwal bentrok (double shift) pada ${input.targetDate}: siswa sudah terjadwal ${conflictingSch.shiftName} (${conflictingSch.startTime}\u2013${conflictingSch.endTime}).`
      };
    }
  }
  return {
    hasConflict: false,
    conflictType: "none",
    conflictingPlacement: null,
    conflictingSchedule: null,
    message: null
  };
}
function normalizeBulkDivisionAssignments(assignments, maxLen = 80) {
  if (!Array.isArray(assignments) || assignments.length === 0) {
    return { valid: [], error: "Pilih minimal 1 siswa untuk menyimpan bagian / divisi." };
  }
  const deduped = /* @__PURE__ */ new Map();
  for (const row of assignments) {
    const id = String(row.placementId ?? "").trim();
    if (!id) continue;
    const clean = String(row.assignedDivision ?? "").trim().slice(0, maxLen);
    deduped.set(id, clean.length > 0 ? clean : null);
  }
  if (deduped.size === 0) {
    return { valid: [], error: "Tidak ada data penempatan siswa yang valid." };
  }
  return {
    valid: Array.from(deduped.entries()).map(([placementId, assignedDivision]) => ({
      placementId,
      assignedDivision
    })),
    error: null
  };
}
function normalizeUniqueIdSelection(ids) {
  const seen = /* @__PURE__ */ new Set();
  const out = [];
  for (const raw of ids) {
    const id = String(raw ?? "").trim();
    if (!id || seen.has(id)) continue;
    seen.add(id);
    out.push(id);
  }
  return out;
}
function normalizeEditableTaskRole(rawRole, fallbackRole = "", maxLen = 80) {
  const cleaned = String(rawRole ?? "").trim().slice(0, maxLen);
  if (!cleaned || cleaned === "-" || cleaned === "\u2014") {
    return fallbackRole;
  }
  return cleaned;
}
function hasAdminValidatedJournal(journal, reviews) {
  return journal.status === "Reviewed by Admin" || journal.status === "Reviewed by Teacher" || journal.status === "Completed" || reviews.some(
    (r) => r.journalId === journal.id && r.reviewerRole === "admin_industri"
  );
}
function hasTeacherValidatedJournal(journal, reviews) {
  return journal.status === "Reviewed by Teacher" || journal.status === "Completed" || reviews.some((r) => r.journalId === journal.id && r.reviewerRole === "guru");
}
function evaluateStudentJournalAndLockoutState(params) {
  const {
    studentId,
    today,
    attendanceRecords: attendanceRecords2,
    dailyJournals: dailyJournals2,
    journalReviews: journalReviews2,
    leaveRequests: leaveRequests2 = [],
    practiceSchedules = [],
    placements: placements2 = [],
    student,
    currentLocationId = null,
    practiceLocations: practiceLocations2 = []
  } = params;
  const locNameMap = /* @__PURE__ */ new Map();
  for (const loc of practiceLocations2) {
    locNameMap.set(loc.id, loc.name);
  }
  const placementLocMap = /* @__PURE__ */ new Map();
  for (const plc of placements2) {
    placementLocMap.set(plc.id, plc.locationId);
  }
  const globalHolidayDates = /* @__PURE__ */ new Set();
  const holidayDatesByLoc = /* @__PURE__ */ new Map();
  for (const sch of practiceSchedules) {
    if (sch.studentId !== studentId || !sch.isHoliday || !sch.date) continue;
    const locId = placementLocMap.get(sch.placementId) ?? currentLocationId ?? "__unknown__";
    globalHolidayDates.add(sch.date);
    let set = holidayDatesByLoc.get(locId);
    if (!set) {
      set = /* @__PURE__ */ new Set();
      holidayDatesByLoc.set(locId, set);
    }
    set.add(sch.date);
  }
  const isHolidayDateForLoc = (locId, date) => {
    if (locId && holidayDatesByLoc.has(locId)) {
      return holidayDatesByLoc.get(locId).has(date);
    }
    return globalHolidayDates.has(date);
  };
  const recordedByLoc = /* @__PURE__ */ new Map();
  const allRecordedDates = /* @__PURE__ */ new Set();
  const addRecordedDate = (locId, date) => {
    if (!date) return;
    allRecordedDates.add(date);
    const key = locId || currentLocationId || "__unknown__";
    let set = recordedByLoc.get(key);
    if (!set) {
      set = /* @__PURE__ */ new Set();
      recordedByLoc.set(key, set);
    }
    set.add(date);
  };
  for (const a of attendanceRecords2) {
    if (a.studentId !== studentId || !a.date) continue;
    addRecordedDate(a.locationId, a.date);
  }
  for (const req of leaveRequests2) {
    if (req.studentId !== studentId) continue;
    if (req.status !== "Rejected" && req.status !== "Draft" && req.targetDate) {
      if (!allRecordedDates.has(req.targetDate)) {
        addRecordedDate(currentLocationId, req.targetDate);
      }
    }
  }
  const expandNonHolidayPracticeDays = (locId, startDate, endDate) => {
    if (!startDate || !endDate || startDate > endDate) return [];
    const result = [];
    let cursor = startDate;
    let safety = 0;
    while (cursor <= endDate && safety < 730) {
      if (!isHolidayDateForLoc(locId, cursor)) {
        result.push(cursor);
      }
      cursor = addDaysIso2(cursor, 1);
      safety += 1;
    }
    return result;
  };
  const qualifyingByLoc = /* @__PURE__ */ new Map();
  for (const [locId, dateSet] of recordedByLoc.entries()) {
    const sorted = Array.from(dateSet).sort((a, b) => a.localeCompare(b));
    if (sorted.length === 0) continue;
    const firstDate = sorted[0];
    const lastRecorded = sorted[sorted.length - 1];
    const isActiveLoc = !currentLocationId || locId === currentLocationId;
    const endDate = isActiveLoc ? today >= firstDate ? today : lastRecorded : lastRecorded;
    const effectiveEnd = endDate > lastRecorded && isActiveLoc ? endDate : lastRecorded;
    const counted = expandNonHolidayPracticeDays(
      locId === "__unknown__" ? null : locId,
      firstDate,
      effectiveEnd
    );
    qualifyingByLoc.set(locId, counted);
  }
  const studentJournals = dailyJournals2.filter((j) => j.studentId === studentId).sort((a, b) => a.date.localeCompare(b.date));
  const nonDraftJournals = studentJournals.filter((j) => j.status !== "Draft");
  let previousLocationJournalPending = false;
  let previousLocationId = null;
  let previousLocationName = null;
  let previousLocationUnloggedDays = 0;
  if (currentLocationId) {
    const prevEntries = Array.from(qualifyingByLoc.entries()).filter(([locId, dates]) => locId !== currentLocationId && locId !== "__unknown__" && dates.length > 0).sort((a, b) => {
      const aMax = a[1][a[1].length - 1] ?? "";
      const bMax = b[1][b[1].length - 1] ?? "";
      return bMax.localeCompare(aMax);
    });
    for (const [prevLocId, countedDates] of prevEntries) {
      const prevJournalCount = nonDraftJournals.filter((j) => j.locationId === prevLocId).length;
      const unloggedDays = countedDates.length - prevJournalCount * 5;
      if (unloggedDays > 0) {
        previousLocationJournalPending = true;
        previousLocationId = prevLocId;
        previousLocationName = locNameMap.get(prevLocId) ?? prevLocId;
        previousLocationUnloggedDays = unloggedDays;
        break;
      }
    }
  }
  const activePracticeDates = currentLocationId ? qualifyingByLoc.get(currentLocationId) ?? [] : (() => {
    const sortedAll = Array.from(allRecordedDates).sort((a, b) => a.localeCompare(b));
    if (sortedAll.length === 0) return [];
    const firstDate = sortedAll[0];
    const lastDate = sortedAll[sortedAll.length - 1];
    const endDate = today >= firstDate ? today : lastDate;
    return expandNonHolidayPracticeDays(null, firstDate, endDate);
  })();
  const activeNonDraftJournals = currentLocationId ? nonDraftJournals.filter((j) => j.locationId === currentLocationId) : nonDraftJournals;
  const firstAttendanceDate = activePracticeDates[0] ?? null;
  const practiceDaysCount = activePracticeDates.length;
  const submittedJournalCount = activeNonDraftJournals.length;
  const unlockedCycles = Math.floor(practiceDaysCount / 5);
  const canCreateNewJournal = previousLocationJournalPending || unlockedCycles > submittedJournalCount;
  const nextCycleTargetDays = (submittedJournalCount + 1) * 5;
  const daysUntilNextCycle = previousLocationJournalPending ? 0 : Math.max(0, nextCycleTargetDays - practiceDaysCount);
  const requiredJournalLocationId = previousLocationJournalPending ? previousLocationId : currentLocationId;
  const requiredJournalLocationName = requiredJournalLocationId ? locNameMap.get(requiredJournalLocationId) ?? requiredJournalLocationId : null;
  let overdueMissingJournal = false;
  let overdueMissingJournalDueDate = null;
  let overdueMissingJournalDays = 0;
  for (let cycle = 1; cycle <= unlockedCycles; cycle += 1) {
    if (!activeNonDraftJournals[cycle - 1]) {
      const milestoneIdx = cycle * 5 - 1;
      const milestoneDate = activePracticeDates[milestoneIdx];
      if (!milestoneDate) continue;
      const elapsed = daysBetweenIsoDates(milestoneDate, today);
      if (elapsed > 3) {
        overdueMissingJournal = true;
        overdueMissingJournalDueDate = milestoneDate;
        overdueMissingJournalDays = elapsed;
        break;
      }
    }
  }
  let overdueUnvalidatedByAdmin = false;
  let overdueUnvalidatedJournalDate = null;
  let overdueUnvalidatedJournalDays = 0;
  for (const jrn of nonDraftJournals) {
    if (!hasAdminValidatedJournal(jrn, journalReviews2)) {
      const waitingDays = daysBetweenIsoDates(jrn.date, today);
      if (waitingDays > 3) {
        overdueUnvalidatedByAdmin = true;
        overdueUnvalidatedJournalDate = jrn.date;
        overdueUnvalidatedJournalDays = waitingDays;
        break;
      }
    }
  }
  const pendingTeacherJournalCount = studentJournals.filter(
    (j) => hasAdminValidatedJournal(j, journalReviews2) && !hasTeacherValidatedJournal(j, journalReviews2) && j.status !== "Revision Required"
  ).length;
  const exceededTeacherValidationDelay = pendingTeacherJournalCount > 3;
  const lockReasons = [];
  const supervisorDelayWarnings = [];
  if (previousLocationJournalPending && previousLocationName) {
    lockReasons.push(
      `Anda telah pindah tempat praktik dari ${previousLocationName}, namun masih terdapat ${previousLocationUnloggedDays} hari praktik yang belum dilaporkan dalam jurnal. Wajib mengisi jurnal di ${previousLocationName} terlebih dahulu sebelum bisa absen di tempat praktik baru.`
    );
  }
  if (overdueMissingJournal && overdueMissingJournalDueDate) {
    lockReasons.push(
      `Jurnal periode 5 hari praktik (jatuh tempo ${overdueMissingJournalDueDate}) belum dibuat dan telah melewati batas 3 hari (${overdueMissingJournalDays} hari).`
    );
  }
  if (overdueUnvalidatedByAdmin && overdueUnvalidatedJournalDate) {
    supervisorDelayWarnings.push(
      `Jurnal periode ${overdueUnvalidatedJournalDate} belum divalidasi Admin Tempat Praktik lebih dari 3 hari (${overdueUnvalidatedJournalDays} hari).`
    );
  }
  if (exceededTeacherValidationDelay) {
    supervisorDelayWarnings.push(
      `Validasi Guru Pembimbing tertunda pada ${pendingTeacherJournalCount} jurnal (melebihi batas maksimal 3 kali jurnal).`
    );
  }
  const rawAttendanceLocked = previousLocationJournalPending || overdueMissingJournal;
  const journalUnlockCount = Math.max(
    0,
    Math.round(Number(student?.journalUnlockCount ?? 0))
  );
  const remainingUnlockChances = Math.max(0, MAX_JOURNAL_UNLOCK_COUNT - journalUnlockCount);
  const isUnlockedToday = Boolean(
    student?.journalLockBypassDate && student.journalLockBypassDate >= today && journalUnlockCount > 0
  );
  const attendanceLocked = rawAttendanceLocked && !isUnlockedToday;
  return {
    practiceDaysCount,
    firstAttendanceDate,
    countedPracticeDates: activePracticeDates,
    unlockedCycles,
    submittedJournalCount,
    nextCycleTargetDays,
    daysUntilNextCycle,
    canCreateNewJournal,
    previousLocationJournalPending,
    previousLocationId,
    previousLocationName,
    previousLocationUnloggedDays,
    requiredJournalLocationId,
    requiredJournalLocationName,
    overdueMissingJournal,
    overdueMissingJournalDueDate,
    overdueMissingJournalDays,
    overdueUnvalidatedByAdmin,
    overdueUnvalidatedJournalDate,
    overdueUnvalidatedJournalDays,
    pendingTeacherJournalCount,
    exceededTeacherValidationDelay,
    rawAttendanceLocked,
    isUnlockedToday,
    journalUnlockCount,
    remainingUnlockChances,
    lastJournalUnlockBy: student?.lastJournalUnlockBy ?? null,
    attendanceLocked,
    lockReasons,
    supervisorDelayWarnings
  };
}
function buildNamedSupervisorReminder(params) {
  const adminName = (params.adminName ?? "").trim() || "Admin Tempat Praktik";
  const teacherName = (params.teacherName ?? "").trim() || "Guru Pembimbing";
  const studentName = (params.studentName ?? "").trim() || "Siswa";
  const message = `Peringatan: Setelah ${params.actionLabel}, segera hubungi Admin Tempat Praktik (${adminName}) dan Guru Pembimbing (${teacherName}) untuk konfirmasi dan validasi.`;
  return {
    actionLabel: params.actionLabel,
    studentName,
    adminName,
    teacherName,
    message
  };
}
function buildTeacherVisitObservationRoster(params) {
  const activePlcs = params.placements.filter(
    (p) => p.locationId === params.locationId && p.status === "Aktif"
  );
  const stuMap = new Map(params.students.map((s) => [s.id, s]));
  const roster = [];
  for (const plc of activePlcs) {
    const stu = stuMap.get(plc.studentId);
    if (!stu) continue;
    const latestAtt = params.attendanceRecords.filter((a) => a.studentId === stu.id && a.locationId === params.locationId).sort(
      (a, b) => b.date.localeCompare(a.date) || (b.checkInTime ?? "").localeCompare(a.checkInTime ?? "")
    )[0];
    roster.push({
      studentId: stu.id,
      studentName: stu.name,
      nis: stu.nis,
      className: stu.className,
      lastAttendancePosition: latestAtt?.taskRole || plc.assignedDivision || "Belum ada posisi bertugas",
      lastAttendanceDate: latestAtt?.date ?? null,
      lastAttendanceTime: latestAtt?.checkInTime ?? null,
      disciplineScore: 4,
      workAttitudeEthicsScore: 4,
      initiativeLearningScore: 4,
      competencyPerformanceScore: 4,
      note: ""
    });
  }
  return roster.sort((a, b) => a.studentName.localeCompare(b.studentName));
}
function validateVisitAttachmentDataUrl(rawUrl) {
  if (rawUrl === null || rawUrl === void 0) {
    return { valid: true, normalized: null };
  }
  const trimmed = String(rawUrl).trim();
  if (!trimmed) return { valid: true, normalized: null };
  if (/^data:/i.test(trimmed)) {
    const allowedPrefix = /^data:(image\/(png|jpeg|jpg|webp)|application\/pdf);base64,[A-Za-z0-9+/=]+$/i;
    if (!allowedPrefix.test(trimmed)) {
      return {
        valid: false,
        normalized: null,
        error: "Format dokumen/foto kunjungan harus JPG, PNG, WEBP, atau PDF."
      };
    }
    if (trimmed.length > 36e5) {
      return {
        valid: false,
        normalized: null,
        error: "Ukuran file lampiran kunjungan maksimal sekitar 2,5 MB."
      };
    }
    return { valid: true, normalized: trimmed };
  }
  return sanitizeExternalHttpUrl(trimmed);
}
function addDaysIso2(baseIso, offsetDays) {
  const date = /* @__PURE__ */ new Date(`${baseIso}T12:00:00Z`);
  if (Number.isNaN(date.getTime())) return baseIso;
  date.setUTCDate(date.getUTCDate() + offsetDays);
  return date.toISOString().slice(0, 10);
}
function sanitizeSocialLinksInput(input) {
  const fields = [
    { key: "instagramUrl", label: "Instagram", value: input.instagramUrl },
    { key: "tiktokUrl", label: "TikTok", value: input.tiktokUrl },
    { key: "linkedinUrl", label: "LinkedIn", value: input.linkedinUrl },
    { key: "otherSocialUrl", label: "Media Sosial / Tautan Lainnya", value: input.otherSocialUrl }
  ];
  const out = {
    instagramUrl: null,
    tiktokUrl: null,
    linkedinUrl: null,
    otherSocialUrl: null
  };
  for (const field of fields) {
    const raw = typeof field.value === "string" ? field.value.trim() : "";
    if (!raw) {
      out[field.key] = null;
      continue;
    }
    if (raw.length > 300) {
      return {
        ok: false,
        message: `Tautan ${field.label} terlalu panjang (maksimal 300 karakter).`
      };
    }
    const urlCheck = sanitizeExternalHttpUrl(raw);
    if (!urlCheck.valid || !urlCheck.normalized) {
      return {
        ok: false,
        message: urlCheck.error || `Tautan ${field.label} tidak valid. Gunakan format URL lengkap yang diawali https:// (contoh: https://instagram.com/namaanda).`
      };
    }
    out[field.key] = urlCheck.normalized;
  }
  return { ok: true, data: out };
}
function evaluateStudentCvCompleteness(student, user) {
  const checks = [
    { key: "avatarUrl", label: "Foto Profil Formal", ok: Boolean(user?.avatarUrl?.trim()) },
    { key: "phone", label: "No. HP / WhatsApp Siswa", ok: countDigits(user?.phone) >= 8 },
    { key: "birthPlace", label: "Tempat Lahir", ok: Boolean(student?.birthPlace?.trim()) },
    { key: "birthDate", label: "Tanggal Lahir", ok: isValidIsoBirthDate(student?.birthDate) },
    {
      key: "gender",
      label: "Jenis Kelamin",
      ok: STUDENT_GENDER_OPTIONS.includes((student?.gender ?? "").trim())
    },
    { key: "religion", label: "Agama", ok: Boolean(student?.religion?.trim()) },
    { key: "address", label: "Alamat Lengkap Domisili", ok: (student?.address?.trim().length ?? 0) >= 10 },
    { key: "parentName", label: "Nama Orang Tua / Wali", ok: (student?.parentName?.trim().length ?? 0) >= 2 },
    { key: "parentPhone", label: "No. HP Orang Tua / Wali", ok: countDigits(student?.parentPhone) >= 8 },
    {
      key: "personalSummary",
      label: "Tentang Saya / Ringkasan Profil",
      ok: (student?.personalSummary?.trim().length ?? 0) >= 20
    },
    { key: "languages", label: "Penguasaan Bahasa", ok: Boolean(student?.languages?.trim()) },
    { key: "skills", label: "Keahlian / Keterampilan", ok: Boolean(student?.skills?.trim()) }
  ];
  const missingFields = checks.filter((c) => !c.ok).map(({ key, label }) => ({ key, label }));
  const filledCount = checks.length - missingFields.length;
  const totalRequired = checks.length;
  const percentage = Math.round(filledCount / totalRequired * 100);
  return {
    complete: missingFields.length === 0,
    percentage,
    filledCount,
    totalRequired,
    missingFields
  };
}
function sanitizeStudentCvProfileInput(input) {
  const phone = String(input.phone ?? "").trim().slice(0, 30);
  const birthPlace = String(input.birthPlace ?? "").trim().slice(0, 80);
  const birthDate = String(input.birthDate ?? "").trim();
  const gender = String(input.gender ?? "").trim();
  const religion = String(input.religion ?? "").trim().slice(0, 40);
  const address = String(input.address ?? "").trim().slice(0, 400);
  const parentName = String(input.parentName ?? "").trim().slice(0, 120);
  const parentPhone = String(input.parentPhone ?? "").trim().slice(0, 30);
  const personalSummary = String(input.personalSummary ?? "").trim().slice(0, 1200);
  const languages = String(input.languages ?? "").trim().slice(0, 300);
  const skills = String(input.skills ?? "").trim().slice(0, 500);
  const certifications = cleanOptionalText(input.certifications, 800);
  const organizations = cleanOptionalText(input.organizations, 600);
  const hobbies = cleanOptionalText(input.hobbies, 300);
  if (countDigits(phone) < 8) {
    return { ok: false, message: "No. HP / WhatsApp siswa wajib valid (minimal 8 digit)." };
  }
  if (!birthPlace) {
    return { ok: false, message: "Tempat lahir wajib diisi." };
  }
  if (!isValidIsoBirthDate(birthDate)) {
    return { ok: false, message: "Tanggal lahir tidak valid (gunakan format YYYY-MM-DD)." };
  }
  if (!STUDENT_GENDER_OPTIONS.includes(gender)) {
    return { ok: false, message: "Pilih jenis kelamin Laki-laki atau Perempuan." };
  }
  if (!religion) {
    return { ok: false, message: "Agama wajib diisi." };
  }
  if (address.length < 10) {
    return { ok: false, message: "Alamat lengkap domisili wajib diisi (minimal 10 karakter)." };
  }
  if (parentName.length < 2) {
    return { ok: false, message: "Nama orang tua / wali wajib diisi." };
  }
  if (countDigits(parentPhone) < 8) {
    return { ok: false, message: "No. HP orang tua / wali wajib valid (minimal 8 digit)." };
  }
  if (personalSummary.length < 20) {
    return {
      ok: false,
      message: 'Ringkasan profil ("Tentang Saya") minimal 20 karakter agar siap dipakai pada CV.'
    };
  }
  if (!languages) {
    return { ok: false, message: "Penguasaan bahasa wajib diisi (contoh: Bahasa Indonesia, Bahasa Inggris)." };
  }
  if (!skills) {
    return { ok: false, message: "Keahlian / keterampilan wajib diisi." };
  }
  let heightCm = null;
  if (input.heightCm !== void 0 && input.heightCm !== null && String(input.heightCm).trim() !== "") {
    const parsedH = Number(input.heightCm);
    if (!Number.isFinite(parsedH) || parsedH < 100 || parsedH > 250) {
      return { ok: false, message: "Tinggi badan harus berupa angka antara 100 hingga 250 cm." };
    }
    heightCm = Math.round(parsedH);
  }
  let weightKg = null;
  if (input.weightKg !== void 0 && input.weightKg !== null && String(input.weightKg).trim() !== "") {
    const parsedW = Number(input.weightKg);
    if (!Number.isFinite(parsedW) || parsedW < 25 || parsedW > 200) {
      return { ok: false, message: "Berat badan harus berupa angka antara 25 hingga 200 kg." };
    }
    weightKg = Math.round(parsedW);
  }
  const socialSanitized = sanitizeSocialLinksInput(input);
  if (!socialSanitized.ok || !socialSanitized.data) {
    return {
      ok: false,
      message: socialSanitized.message || "Tautan media sosial tidak valid."
    };
  }
  return {
    ok: true,
    data: {
      phone,
      birthPlace,
      birthDate,
      gender,
      religion,
      address,
      parentName,
      parentPhone,
      personalSummary,
      languages,
      skills,
      certifications,
      organizations,
      hobbies,
      heightCm,
      weightKg,
      ...socialSanitized.data
    }
  };
}
var MAX_ATTENDANCE_RADIUS_METERS, DAILY_ATTENDANCE_MIN_MINUTES, DAILY_ATTENDANCE_MAX_MINUTES, MAX_JOURNAL_UNLOCK_COUNT, WARNING_TRANSITIONS, DEFAULT_TEMP_PASSWORD, STUDENT_CLASS_LEVELS, STUDENT_MAJOR_GROUPS, SUPER_ADMIN_VALIDATOR_SUFFIX, INTEREST_NOTE_REGEX, INDONESIAN_MONTHS, STUDENT_GENDER_OPTIONS, cleanOptionalText, countDigits, isValidIsoBirthDate;
var init_rules = __esm({
  "src/domain/rules.ts"() {
    init_appInfo();
    MAX_ATTENDANCE_RADIUS_METERS = 250;
    DAILY_ATTENDANCE_MIN_MINUTES = 6 * 60;
    DAILY_ATTENDANCE_MAX_MINUTES = 24 * 60;
    MAX_JOURNAL_UNLOCK_COUNT = 3;
    WARNING_TRANSITIONS = {
      New: ["Assigned", "In Progress", "Resolved", "Closed"],
      Assigned: ["In Progress", "Waiting Response", "Resolved", "Closed"],
      "In Progress": ["Waiting Response", "Resolved", "Closed"],
      "Waiting Response": ["In Progress", "Resolved", "Closed"],
      Resolved: ["Closed", "In Progress"],
      Closed: ["In Progress"]
    };
    DEFAULT_TEMP_PASSWORD = "hits2026";
    STUDENT_CLASS_LEVELS = ["X", "XI", "XII"];
    STUDENT_MAJOR_GROUPS = [
      "P1",
      "P2",
      "P3",
      "P4",
      "P5",
      "P6",
      "P7",
      "P8"
    ];
    SUPER_ADMIN_VALIDATOR_SUFFIX = "[Super Admin]";
    INTEREST_NOTE_REGEX = /^\s*\[Kepentingan Super Admin:\s*([^\]]+)\]\s*/i;
    INDONESIAN_MONTHS = [
      "Januari",
      "Februari",
      "Maret",
      "April",
      "Mei",
      "Juni",
      "Juli",
      "Agustus",
      "September",
      "Oktober",
      "November",
      "Desember"
    ];
    STUDENT_GENDER_OPTIONS = ["Laki-laki", "Perempuan"];
    cleanOptionalText = (val, maxLen) => {
      if (typeof val !== "string") return null;
      const trimmed = val.trim();
      if (!trimmed) return null;
      return trimmed.slice(0, maxLen);
    };
    countDigits = (raw) => (raw ?? "").replace(/\D/g, "").length;
    isValidIsoBirthDate = (raw) => {
      if (!raw || !/^\d{4}-\d{2}-\d{2}$/.test(raw)) return false;
      const year = Number.parseInt(raw.slice(0, 4), 10);
      const month = Number.parseInt(raw.slice(5, 7), 10);
      const day = Number.parseInt(raw.slice(8, 10), 10);
      if (year < 1990 || year > 2020 || month < 1 || month > 12 || day < 1 || day > 31) {
        return false;
      }
      const dt = /* @__PURE__ */ new Date(`${raw}T00:00:00Z`);
      return !Number.isNaN(dt.getTime()) && dt.getUTCFullYear() === year && dt.getUTCMonth() + 1 === month && dt.getUTCDate() === day;
    };
  }
});

// firebase-applet-config.json
var firebase_applet_config_default;
var init_firebase_applet_config = __esm({
  "firebase-applet-config.json"() {
    firebase_applet_config_default = {
      projectId: "firm-formula-26gf7",
      appId: "1:618582080806:web:8b7e50b6b1d55baccb55e7",
      apiKey: "AIzaSyBvGJ7h9TPdQL15n_xBH4ynKzsADS7yQ6U",
      authDomain: "firm-formula-26gf7.firebaseapp.com",
      firestoreDatabaseId: "ai-studio-simapraktiksiste-7570b372-4857-4056-b84e-9b5c0509debf",
      storageBucket: "firm-formula-26gf7.firebasestorage.app",
      messagingSenderId: "618582080806",
      measurementId: "",
      oAuthClientId: "618582080806-56po9k6lh87j38ddnlerg81jque8qcis.apps.googleusercontent.com",
      recaptchaSiteKey: ""
    };
  }
});

// src/lib/security.ts
import crypto from "node:crypto";
function getSessionSecret() {
  const explicit = process.env.SESSION_SECRET?.trim();
  if (explicit) return explicit;
  const fallbackMaterial = process.env.DATABASE_URL?.trim() || process.env.POSTGRES_URL?.trim() || process.env.SQL_PASSWORD?.trim() || `${firebase_applet_config_default.projectId}:${firebase_applet_config_default.appId}`;
  return crypto.createHash("sha256").update(`simapraktik-session:${fallbackMaterial}`).digest("hex");
}
function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `scrypt$${salt}$${derived}`;
}
function verifyPassword(password, storedHash) {
  if (!storedHash.startsWith("scrypt$")) {
    return false;
  }
  const parts = storedHash.split("$");
  if (parts.length !== 3) return false;
  const [, salt, originalHex] = parts;
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  const originalBuf = Buffer.from(originalHex, "hex");
  if (derivedBuf.length !== originalBuf.length) return false;
  return crypto.timingSafeEqual(derivedBuf, originalBuf);
}
function signSessionToken(input) {
  const payload = {
    ...input,
    exp: Date.now() + 24 * 60 * 60 * 1e3
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto.createHmac("sha256", getSessionSecret()).update(encoded).digest("base64url");
  return `${encoded}.${sig}`;
}
function verifySessionToken(token) {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, providedSig] = parts;
  if (!encoded || !providedSig) return null;
  const expectedSig = crypto.createHmac("sha256", getSessionSecret()).update(encoded).digest("base64url");
  const a = Buffer.from(providedSig, "utf8");
  const b = Buffer.from(expectedSig, "utf8");
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }
  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    );
    if (!parsed.userId || !parsed.exp || Date.now() > parsed.exp) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}
var init_security = __esm({
  "src/lib/security.ts"() {
    init_firebase_applet_config();
  }
});

// src/db/runtimeSchemaSync.ts
async function ensureRuntimeSchemaSynced() {
  if (schemaSyncPromise) {
    return schemaSyncPromise;
  }
  schemaSyncPromise = (async () => {
    try {
      const pool = createPool();
      const { rows } = await pool.query(
        `SELECT table_name, column_name
         FROM information_schema.columns
         WHERE table_schema = 'public'`
      );
      const existingTables = new Set(rows.map((r) => r.table_name));
      const existingColumns = new Set(rows.map((r) => `${r.table_name}.${r.column_name}`));
      const pendingDdl = [];
      for (const spec of REQUIRED_TABLES) {
        if (!existingTables.has(spec.table)) {
          pendingDdl.push(spec.ddl);
        }
      }
      for (const col of REQUIRED_COLUMNS) {
        if (!existingColumns.has(`${col.table}.${col.column}`)) {
          if (existingTables.has(col.table)) {
            pendingDdl.push(col.ddl);
          }
        }
      }
      try {
        if (pendingDdl.length > 0) {
          await pool.query(`${pendingDdl.join(";\n")};`);
        }
      } catch {
        for (const ddl of pendingDdl) {
          await pool.query(ddl);
        }
      }
      const uniqueIndexDdls = [
        `CREATE UNIQUE INDEX IF NOT EXISTS users_nik_unique ON users (nik) WHERE nik IS NOT NULL`,
        `CREATE UNIQUE INDEX IF NOT EXISTS students_nik_unique ON students (nik) WHERE nik IS NOT NULL`,
        `CREATE UNIQUE INDEX IF NOT EXISTS students_nis_unique ON students (nis)`
      ];
      for (const idxDdl of uniqueIndexDdls) {
        try {
          await pool.query(idxDdl);
        } catch {
        }
      }
      try {
        const { rows: adminRows } = await pool.query(
          `SELECT id, identity_number
           FROM users
           WHERE role = 'admin_industri'
           ORDER BY created_at ASC, id ASC`
        );
        const canonicalRe = /^adminhits(\d{4,})$/i;
        const usedNumbers = /* @__PURE__ */ new Set();
        for (const row of adminRows) {
          const m = canonicalRe.exec((row.identity_number ?? "").trim());
          if (m) {
            const num = Number.parseInt(m[1], 10);
            if (Number.isFinite(num) && num > 0) usedNumbers.add(num);
          }
        }
        let nextNum = 1;
        const seenCanonical = /* @__PURE__ */ new Set();
        for (const row of adminRows) {
          const raw = (row.identity_number ?? "").trim();
          const m = canonicalRe.exec(raw);
          if (m && !seenCanonical.has(raw.toLowerCase())) {
            seenCanonical.add(raw.toLowerCase());
            continue;
          }
          while (usedNumbers.has(nextNum)) {
            nextNum++;
          }
          const assigned = `adminhits${String(nextNum).padStart(4, "0")}`;
          usedNumbers.add(nextNum);
          seenCanonical.add(assigned.toLowerCase());
          nextNum++;
          await pool.query(
            `UPDATE users SET identity_number = $1 WHERE id = $2`,
            [assigned, row.id]
          );
        }
      } catch (backfillErr) {
        console.warn("Admin key code backfill skipped:", backfillErr);
      }
    } catch (error) {
      schemaSyncPromise = null;
      throw error;
    }
  })();
  return schemaSyncPromise;
}
function resetRuntimeSchemaSyncCache() {
  schemaSyncPromise = null;
}
var REQUIRED_TABLES, REQUIRED_COLUMNS, schemaSyncPromise;
var init_runtimeSchemaSync = __esm({
  "src/db/runtimeSchemaSync.ts"() {
    init_db();
    REQUIRED_TABLES = [
      {
        table: "users",
        ddl: `CREATE TABLE IF NOT EXISTS users (
      id text PRIMARY KEY,
      uid text UNIQUE,
      name text NOT NULL,
      email text NOT NULL UNIQUE,
      phone text NOT NULL DEFAULT '',
      password_hash text NOT NULL,
      role text NOT NULL,
      status text NOT NULL,
      identity_number text NOT NULL DEFAULT '',
      nik text UNIQUE,
      registered_class text,
      registered_major text,
      otp_verified boolean NOT NULL DEFAULT false,
      must_change_password boolean NOT NULL DEFAULT false,
      avatar_url text,
      instagram_url text,
      tiktok_url text,
      linkedin_url text,
      other_social_url text,
      created_at text NOT NULL DEFAULT ''
    )`
      },
      {
        table: "otp_verifications",
        ddl: `CREATE TABLE IF NOT EXISTS otp_verifications (
      id text PRIMARY KEY,
      user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      email text NOT NULL,
      code_salt text NOT NULL,
      code_hash text NOT NULL,
      attempts integer NOT NULL DEFAULT 0,
      max_attempts integer NOT NULL DEFAULT 5,
      expires_at text NOT NULL,
      last_sent_at text NOT NULL,
      consumed_at text,
      created_at text NOT NULL
    )`
      },
      {
        table: "teachers",
        ddl: `CREATE TABLE IF NOT EXISTS teachers (
      id text PRIMARY KEY,
      user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      nip text NOT NULL,
      name text NOT NULL,
      department text NOT NULL
    )`
      },
      {
        table: "students",
        ddl: `CREATE TABLE IF NOT EXISTS students (
      id text PRIMARY KEY,
      user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      nis text NOT NULL UNIQUE,
      nik text UNIQUE,
      name text NOT NULL,
      class_name text NOT NULL,
      major text NOT NULL,
      teacher_id text NOT NULL,
      journal_unlock_count integer NOT NULL DEFAULT 0,
      journal_lock_bypass_date text,
      last_journal_unlock_by text,
      birth_place text,
      birth_date text,
      gender text,
      religion text,
      address text,
      parent_name text,
      parent_phone text,
      personal_summary text,
      languages text,
      skills text,
      certifications text,
      organizations text,
      hobbies text,
      height_cm integer,
      weight_kg integer,
      profile_completed_at text
    )`
      },
      {
        table: "practice_locations",
        ddl: `CREATE TABLE IF NOT EXISTS practice_locations (
      id text PRIMARY KEY,
      name text NOT NULL,
      industry_sector text NOT NULL,
      address text NOT NULL,
      latitude double precision NOT NULL,
      longitude double precision NOT NULL,
      radius_meters integer NOT NULL,
      dynamic_qr_code text NOT NULL,
      qr_updated_at text NOT NULL,
      google_view_url text,
      google_photo_url text,
      google_rating double precision,
      google_review_count integer,
      google_review_summary text,
      google_place_id text,
      google_photos_json jsonb,
      google_reviews_json jsonb,
      google_synced_at text
    )`
      },
      {
        table: "location_shifts",
        ddl: `CREATE TABLE IF NOT EXISTS location_shifts (
      id text PRIMARY KEY,
      location_id text NOT NULL REFERENCES practice_locations(id) ON DELETE CASCADE,
      shift_name text NOT NULL,
      start_time text NOT NULL,
      end_time text NOT NULL,
      description text NOT NULL DEFAULT ''
    )`
      },
      {
        table: "practice_admins",
        ddl: `CREATE TABLE IF NOT EXISTS practice_admins (
      id text PRIMARY KEY,
      user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      location_id text NOT NULL REFERENCES practice_locations(id) ON DELETE CASCADE,
      name text NOT NULL,
      position text NOT NULL
    )`
      },
      {
        table: "placements",
        ddl: `CREATE TABLE IF NOT EXISTS placements (
      id text PRIMARY KEY,
      student_id text NOT NULL REFERENCES students(id) ON DELETE CASCADE,
      location_id text NOT NULL REFERENCES practice_locations(id) ON DELETE CASCADE,
      practice_admin_id text NOT NULL,
      teacher_id text NOT NULL,
      start_date text NOT NULL,
      end_date text NOT NULL,
      practice_days jsonb NOT NULL,
      shift_name text NOT NULL,
      check_in_start text NOT NULL,
      check_out_end text NOT NULL,
      radius_meters integer NOT NULL,
      assigned_division text,
      status text NOT NULL
    )`
      },
      {
        table: "schedules",
        ddl: `CREATE TABLE IF NOT EXISTS schedules (
      id text PRIMARY KEY,
      placement_id text NOT NULL REFERENCES placements(id) ON DELETE CASCADE,
      student_id text NOT NULL REFERENCES students(id) ON DELETE CASCADE,
      date text NOT NULL,
      shift_name text NOT NULL,
      start_time text NOT NULL,
      end_time text NOT NULL,
      task_role text,
      is_holiday boolean NOT NULL DEFAULT false
    )`
      },
      {
        table: "attendance_records",
        ddl: `CREATE TABLE IF NOT EXISTS attendance_records (
      id text PRIMARY KEY,
      student_id text NOT NULL REFERENCES students(id) ON DELETE CASCADE,
      placement_id text NOT NULL,
      location_id text NOT NULL,
      date text NOT NULL,
      shift_name text NOT NULL,
      task_role text NOT NULL,
      attendance_type text NOT NULL DEFAULT 'praktek_ditempat',
      external_task_detail text,
      check_in_time text,
      check_out_time text,
      check_out_status text,
      overtime_confirmed boolean NOT NULL DEFAULT false,
      overtime_minutes integer,
      overtime_note text,
      check_in_lat double precision,
      check_in_lng double precision,
      check_in_accuracy_meters integer,
      distance_meters integer,
      device_info text NOT NULL,
      qr_verified boolean NOT NULL DEFAULT false,
      photo_proof_name text,
      photo_proof_url text,
      attendance_status text NOT NULL,
      validation_status text NOT NULL,
      incomplete_warning boolean NOT NULL DEFAULT false
    )`
      },
      {
        table: "attendance_validations",
        ddl: `CREATE TABLE IF NOT EXISTS attendance_validations (
      id text PRIMARY KEY,
      attendance_id text NOT NULL REFERENCES attendance_records(id) ON DELETE CASCADE,
      validator_id text NOT NULL,
      check_in_verdict text NOT NULL,
      check_out_verdict text NOT NULL,
      final_attendance_status text NOT NULL,
      activity_alignment text NOT NULL,
      scores jsonb NOT NULL,
      notes text NOT NULL,
      follow_up_flag text NOT NULL,
      validated_at text NOT NULL,
      teacher_validator_id text,
      teacher_validator_name text,
      teacher_verdict text,
      teacher_notes text,
      teacher_validated_at text
    )`
      },
      {
        table: "attendance_corrections",
        ddl: `CREATE TABLE IF NOT EXISTS attendance_corrections (
      id text PRIMARY KEY,
      attendance_id text NOT NULL REFERENCES attendance_records(id) ON DELETE CASCADE,
      student_id text NOT NULL,
      requested_by_user_id text NOT NULL,
      issue_type text NOT NULL,
      before_snapshot jsonb NOT NULL,
      proposed_change jsonb NOT NULL,
      reason text NOT NULL,
      evidence_file_name text,
      status text NOT NULL,
      reviewed_by_user_id text,
      reviewed_at text,
      review_note text,
      created_at text NOT NULL
    )`
      },
      {
        table: "leave_requests",
        ddl: `CREATE TABLE IF NOT EXISTS leave_requests (
      id text PRIMARY KEY,
      kind text NOT NULL,
      student_id text NOT NULL REFERENCES students(id) ON DELETE CASCADE,
      placement_id text NOT NULL,
      target_date text NOT NULL,
      duration_days integer NOT NULL,
      reason text NOT NULL,
      letter_type text NOT NULL,
      attachment_name text NOT NULL,
      attachment_url text,
      is_late_request boolean NOT NULL DEFAULT false,
      status text NOT NULL,
      submitted_at text NOT NULL,
      reviewed_by_user_id text,
      review_note text
    )`
      },
      {
        table: "daily_journals",
        ddl: `CREATE TABLE IF NOT EXISTS daily_journals (
      id text PRIMARY KEY,
      student_id text NOT NULL REFERENCES students(id) ON DELETE CASCADE,
      placement_id text NOT NULL,
      location_id text NOT NULL,
      date text NOT NULL,
      period_start_date text,
      period_end_date text,
      shift_name text NOT NULL,
      start_time text NOT NULL,
      end_time text NOT NULL,
      competency text NOT NULL,
      activities text NOT NULL,
      outcomes text NOT NULL,
      obstacles text NOT NULL,
      solutions text NOT NULL,
      reflection text NOT NULL,
      documentation_name text,
      evidence_url text,
      status text NOT NULL,
      attendance_mismatch boolean NOT NULL DEFAULT false,
      student_revision_note text,
      updated_at text NOT NULL
    )`
      },
      {
        table: "journal_reviews",
        ddl: `CREATE TABLE IF NOT EXISTS journal_reviews (
      id text PRIMARY KEY,
      journal_id text NOT NULL REFERENCES daily_journals(id) ON DELETE CASCADE,
      reviewer_user_id text NOT NULL,
      reviewer_role text NOT NULL,
      reviewer_name text NOT NULL,
      comment text NOT NULL,
      follow_up_instruction text,
      star_rating integer NOT NULL DEFAULT 5,
      star_note text,
      verdict text NOT NULL,
      created_at text NOT NULL
    )`
      },
      {
        table: "warnings",
        ddl: `CREATE TABLE IF NOT EXISTS warnings (
      id text PRIMARY KEY,
      student_id text NOT NULL REFERENCES students(id) ON DELETE CASCADE,
      location_id text NOT NULL,
      teacher_id text NOT NULL,
      priority text NOT NULL,
      category text NOT NULL,
      title text NOT NULL,
      description text NOT NULL,
      source text NOT NULL,
      status text NOT NULL,
      follow_up_notes text NOT NULL,
      student_response text,
      created_at text NOT NULL,
      updated_at text NOT NULL
    )`
      },
      {
        table: "activity_logs",
        ddl: `CREATE TABLE IF NOT EXISTS activity_logs (
      id text PRIMARY KEY,
      timestamp text NOT NULL,
      user_id text NOT NULL,
      user_name text NOT NULL,
      user_role text NOT NULL,
      action text NOT NULL,
      module text NOT NULL,
      record_id text NOT NULL,
      before_data text,
      after_data text,
      reason text NOT NULL,
      ip_address text NOT NULL,
      device text NOT NULL,
      result text NOT NULL,
      approval_id text,
      is_flagged boolean NOT NULL DEFAULT false,
      flag_label text
    )`
      },
      {
        table: "login_logs",
        ddl: `CREATE TABLE IF NOT EXISTS login_logs (
      id text PRIMARY KEY,
      timestamp text NOT NULL,
      email text NOT NULL,
      user_name text NOT NULL,
      role text NOT NULL,
      status text NOT NULL,
      ip_address text NOT NULL,
      device text NOT NULL,
      note text NOT NULL
    )`
      },
      {
        table: "system_settings",
        ddl: `CREATE TABLE IF NOT EXISTS system_settings (
      id text PRIMARY KEY,
      late_grace_minutes integer NOT NULL,
      default_radius_meters integer NOT NULL,
      max_gps_accuracy_meters integer NOT NULL,
      late_repeat_threshold integer NOT NULL,
      consecutive_alpa_threshold integer NOT NULL,
      validation_delay_hours integer NOT NULL,
      overdue_journal_days integer NOT NULL,
      count_late_as_present boolean NOT NULL,
      exclude_excused_from_denominator boolean NOT NULL,
      require_dynamic_qr boolean NOT NULL,
      allow_parent_sick_note boolean NOT NULL,
      active_archive_id text
    )`
      },
      {
        table: "otp_mail_configs",
        ddl: `CREATE TABLE IF NOT EXISTS otp_mail_configs (
      id text PRIMARY KEY,
      provider text NOT NULL DEFAULT 'disabled',
      from_name text NOT NULL DEFAULT 'SimaPraktik HITS',
      from_email text NOT NULL DEFAULT '',
      resend_api_key_enc text,
      smtp_host text,
      smtp_port integer,
      smtp_secure boolean NOT NULL DEFAULT true,
      smtp_user text,
      smtp_pass_enc text,
      updated_by_user_id text,
      updated_by_name text,
      updated_at text NOT NULL DEFAULT ''
    )`
      },
      {
        table: "session_archives",
        ddl: `CREATE TABLE IF NOT EXISTS session_archives (
      id text PRIMARY KEY,
      title text NOT NULL,
      academic_year text NOT NULL,
      created_at text NOT NULL,
      created_by_user_id text NOT NULL,
      created_by_name text NOT NULL,
      summary_json jsonb NOT NULL,
      snapshot_json jsonb NOT NULL
    )`
      },
      {
        table: "teacher_visits",
        ddl: `CREATE TABLE IF NOT EXISTS teacher_visits (
      id text PRIMARY KEY,
      teacher_id text NOT NULL,
      teacher_user_id text NOT NULL,
      teacher_name text NOT NULL,
      location_id text NOT NULL,
      location_name text NOT NULL,
      visit_date text NOT NULL,
      admin_contact_name text NOT NULL,
      activity_description text NOT NULL,
      obstacles text NOT NULL,
      special_notes text NOT NULL,
      admin_interview_summary text NOT NULL,
      attachment_name text,
      attachment_data_url text,
      observations_json jsonb NOT NULL,
      created_at text NOT NULL,
      updated_at text NOT NULL
    )`
      }
    ];
    REQUIRED_COLUMNS = [
      { table: "users", column: "uid", ddl: `ALTER TABLE users ADD COLUMN IF NOT EXISTS uid text` },
      {
        table: "users",
        column: "otp_verified",
        ddl: `ALTER TABLE users ADD COLUMN IF NOT EXISTS otp_verified boolean NOT NULL DEFAULT false`
      },
      {
        table: "users",
        column: "avatar_url",
        ddl: `ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar_url text`
      },
      {
        table: "users",
        column: "instagram_url",
        ddl: `ALTER TABLE users ADD COLUMN IF NOT EXISTS instagram_url text`
      },
      {
        table: "users",
        column: "tiktok_url",
        ddl: `ALTER TABLE users ADD COLUMN IF NOT EXISTS tiktok_url text`
      },
      {
        table: "users",
        column: "linkedin_url",
        ddl: `ALTER TABLE users ADD COLUMN IF NOT EXISTS linkedin_url text`
      },
      {
        table: "users",
        column: "other_social_url",
        ddl: `ALTER TABLE users ADD COLUMN IF NOT EXISTS other_social_url text`
      },
      {
        table: "users",
        column: "nik",
        ddl: `ALTER TABLE users ADD COLUMN IF NOT EXISTS nik text`
      },
      {
        table: "students",
        column: "nik",
        ddl: `ALTER TABLE students ADD COLUMN IF NOT EXISTS nik text`
      },
      {
        table: "location_shifts",
        column: "description",
        ddl: `ALTER TABLE location_shifts ADD COLUMN IF NOT EXISTS description text NOT NULL DEFAULT ''`
      },
      {
        table: "placements",
        column: "assigned_division",
        ddl: `ALTER TABLE placements ADD COLUMN IF NOT EXISTS assigned_division text`
      },
      {
        table: "schedules",
        column: "task_role",
        ddl: `ALTER TABLE schedules ADD COLUMN IF NOT EXISTS task_role text`
      },
      {
        table: "schedules",
        column: "is_holiday",
        ddl: `ALTER TABLE schedules ADD COLUMN IF NOT EXISTS is_holiday boolean NOT NULL DEFAULT false`
      },
      {
        table: "attendance_records",
        column: "check_in_accuracy_meters",
        ddl: `ALTER TABLE attendance_records ADD COLUMN IF NOT EXISTS check_in_accuracy_meters integer`
      },
      {
        table: "attendance_records",
        column: "distance_meters",
        ddl: `ALTER TABLE attendance_records ADD COLUMN IF NOT EXISTS distance_meters integer`
      },
      {
        table: "attendance_records",
        column: "qr_verified",
        ddl: `ALTER TABLE attendance_records ADD COLUMN IF NOT EXISTS qr_verified boolean NOT NULL DEFAULT false`
      },
      {
        table: "attendance_records",
        column: "photo_proof_name",
        ddl: `ALTER TABLE attendance_records ADD COLUMN IF NOT EXISTS photo_proof_name text`
      },
      {
        table: "attendance_records",
        column: "incomplete_warning",
        ddl: `ALTER TABLE attendance_records ADD COLUMN IF NOT EXISTS incomplete_warning boolean NOT NULL DEFAULT false`
      },
      {
        table: "attendance_records",
        column: "attendance_type",
        ddl: `ALTER TABLE attendance_records ADD COLUMN IF NOT EXISTS attendance_type text NOT NULL DEFAULT 'praktek_ditempat'`
      },
      {
        table: "attendance_records",
        column: "external_task_detail",
        ddl: `ALTER TABLE attendance_records ADD COLUMN IF NOT EXISTS external_task_detail text`
      },
      {
        table: "attendance_records",
        column: "check_out_status",
        ddl: `ALTER TABLE attendance_records ADD COLUMN IF NOT EXISTS check_out_status text`
      },
      {
        table: "attendance_records",
        column: "overtime_confirmed",
        ddl: `ALTER TABLE attendance_records ADD COLUMN IF NOT EXISTS overtime_confirmed boolean NOT NULL DEFAULT false`
      },
      {
        table: "attendance_records",
        column: "overtime_minutes",
        ddl: `ALTER TABLE attendance_records ADD COLUMN IF NOT EXISTS overtime_minutes integer`
      },
      {
        table: "attendance_records",
        column: "overtime_note",
        ddl: `ALTER TABLE attendance_records ADD COLUMN IF NOT EXISTS overtime_note text`
      },
      {
        table: "leave_requests",
        column: "is_late_request",
        ddl: `ALTER TABLE leave_requests ADD COLUMN IF NOT EXISTS is_late_request boolean NOT NULL DEFAULT false`
      },
      {
        table: "leave_requests",
        column: "attachment_url",
        ddl: `ALTER TABLE leave_requests ADD COLUMN IF NOT EXISTS attachment_url text`
      },
      {
        table: "daily_journals",
        column: "evidence_url",
        ddl: `ALTER TABLE daily_journals ADD COLUMN IF NOT EXISTS evidence_url text`
      },
      {
        table: "daily_journals",
        column: "attendance_mismatch",
        ddl: `ALTER TABLE daily_journals ADD COLUMN IF NOT EXISTS attendance_mismatch boolean NOT NULL DEFAULT false`
      },
      {
        table: "daily_journals",
        column: "student_revision_note",
        ddl: `ALTER TABLE daily_journals ADD COLUMN IF NOT EXISTS student_revision_note text`
      },
      {
        table: "journal_reviews",
        column: "follow_up_instruction",
        ddl: `ALTER TABLE journal_reviews ADD COLUMN IF NOT EXISTS follow_up_instruction text`
      },
      {
        table: "journal_reviews",
        column: "star_rating",
        ddl: `ALTER TABLE journal_reviews ADD COLUMN IF NOT EXISTS star_rating integer NOT NULL DEFAULT 5`
      },
      {
        table: "journal_reviews",
        column: "star_note",
        ddl: `ALTER TABLE journal_reviews ADD COLUMN IF NOT EXISTS star_note text`
      },
      {
        table: "warnings",
        column: "student_response",
        ddl: `ALTER TABLE warnings ADD COLUMN IF NOT EXISTS student_response text`
      },
      {
        table: "activity_logs",
        column: "approval_id",
        ddl: `ALTER TABLE activity_logs ADD COLUMN IF NOT EXISTS approval_id text`
      },
      {
        table: "activity_logs",
        column: "is_flagged",
        ddl: `ALTER TABLE activity_logs ADD COLUMN IF NOT EXISTS is_flagged boolean NOT NULL DEFAULT false`
      },
      {
        table: "activity_logs",
        column: "flag_label",
        ddl: `ALTER TABLE activity_logs ADD COLUMN IF NOT EXISTS flag_label text`
      },
      {
        table: "system_settings",
        column: "active_archive_id",
        ddl: `ALTER TABLE system_settings ADD COLUMN IF NOT EXISTS active_archive_id text`
      },
      {
        table: "attendance_validations",
        column: "teacher_validator_id",
        ddl: `ALTER TABLE attendance_validations ADD COLUMN IF NOT EXISTS teacher_validator_id text`
      },
      {
        table: "attendance_validations",
        column: "teacher_validator_name",
        ddl: `ALTER TABLE attendance_validations ADD COLUMN IF NOT EXISTS teacher_validator_name text`
      },
      {
        table: "attendance_validations",
        column: "teacher_verdict",
        ddl: `ALTER TABLE attendance_validations ADD COLUMN IF NOT EXISTS teacher_verdict text`
      },
      {
        table: "attendance_validations",
        column: "teacher_notes",
        ddl: `ALTER TABLE attendance_validations ADD COLUMN IF NOT EXISTS teacher_notes text`
      },
      {
        table: "attendance_validations",
        column: "teacher_validated_at",
        ddl: `ALTER TABLE attendance_validations ADD COLUMN IF NOT EXISTS teacher_validated_at text`
      },
      {
        table: "students",
        column: "journal_unlock_count",
        ddl: `ALTER TABLE students ADD COLUMN IF NOT EXISTS journal_unlock_count integer NOT NULL DEFAULT 0`
      },
      {
        table: "students",
        column: "journal_lock_bypass_date",
        ddl: `ALTER TABLE students ADD COLUMN IF NOT EXISTS journal_lock_bypass_date text`
      },
      {
        table: "students",
        column: "last_journal_unlock_by",
        ddl: `ALTER TABLE students ADD COLUMN IF NOT EXISTS last_journal_unlock_by text`
      },
      {
        table: "practice_locations",
        column: "google_view_url",
        ddl: `ALTER TABLE practice_locations ADD COLUMN IF NOT EXISTS google_view_url text`
      },
      {
        table: "practice_locations",
        column: "google_photo_url",
        ddl: `ALTER TABLE practice_locations ADD COLUMN IF NOT EXISTS google_photo_url text`
      },
      {
        table: "practice_locations",
        column: "google_rating",
        ddl: `ALTER TABLE practice_locations ADD COLUMN IF NOT EXISTS google_rating double precision`
      },
      {
        table: "practice_locations",
        column: "google_review_count",
        ddl: `ALTER TABLE practice_locations ADD COLUMN IF NOT EXISTS google_review_count integer`
      },
      {
        table: "practice_locations",
        column: "google_review_summary",
        ddl: `ALTER TABLE practice_locations ADD COLUMN IF NOT EXISTS google_review_summary text`
      },
      {
        table: "practice_locations",
        column: "google_place_id",
        ddl: `ALTER TABLE practice_locations ADD COLUMN IF NOT EXISTS google_place_id text`
      },
      {
        table: "practice_locations",
        column: "google_photos_json",
        ddl: `ALTER TABLE practice_locations ADD COLUMN IF NOT EXISTS google_photos_json jsonb`
      },
      {
        table: "practice_locations",
        column: "google_reviews_json",
        ddl: `ALTER TABLE practice_locations ADD COLUMN IF NOT EXISTS google_reviews_json jsonb`
      },
      {
        table: "practice_locations",
        column: "google_synced_at",
        ddl: `ALTER TABLE practice_locations ADD COLUMN IF NOT EXISTS google_synced_at text`
      },
      {
        table: "daily_journals",
        column: "period_start_date",
        ddl: `ALTER TABLE daily_journals ADD COLUMN IF NOT EXISTS period_start_date text`
      },
      {
        table: "daily_journals",
        column: "period_end_date",
        ddl: `ALTER TABLE daily_journals ADD COLUMN IF NOT EXISTS period_end_date text`
      },
      {
        table: "users",
        column: "registered_class",
        ddl: `ALTER TABLE users ADD COLUMN IF NOT EXISTS registered_class text`
      },
      {
        table: "users",
        column: "registered_major",
        ddl: `ALTER TABLE users ADD COLUMN IF NOT EXISTS registered_major text`
      },
      {
        table: "attendance_records",
        column: "photo_proof_url",
        ddl: `ALTER TABLE attendance_records ADD COLUMN IF NOT EXISTS photo_proof_url text`
      },
      {
        table: "users",
        column: "must_change_password",
        ddl: `ALTER TABLE users ADD COLUMN IF NOT EXISTS must_change_password boolean NOT NULL DEFAULT false`
      },
      { table: "students", column: "birth_place", ddl: `ALTER TABLE students ADD COLUMN IF NOT EXISTS birth_place text` },
      { table: "students", column: "birth_date", ddl: `ALTER TABLE students ADD COLUMN IF NOT EXISTS birth_date text` },
      { table: "students", column: "gender", ddl: `ALTER TABLE students ADD COLUMN IF NOT EXISTS gender text` },
      { table: "students", column: "religion", ddl: `ALTER TABLE students ADD COLUMN IF NOT EXISTS religion text` },
      { table: "students", column: "address", ddl: `ALTER TABLE students ADD COLUMN IF NOT EXISTS address text` },
      { table: "students", column: "parent_name", ddl: `ALTER TABLE students ADD COLUMN IF NOT EXISTS parent_name text` },
      { table: "students", column: "parent_phone", ddl: `ALTER TABLE students ADD COLUMN IF NOT EXISTS parent_phone text` },
      { table: "students", column: "personal_summary", ddl: `ALTER TABLE students ADD COLUMN IF NOT EXISTS personal_summary text` },
      { table: "students", column: "languages", ddl: `ALTER TABLE students ADD COLUMN IF NOT EXISTS languages text` },
      { table: "students", column: "skills", ddl: `ALTER TABLE students ADD COLUMN IF NOT EXISTS skills text` },
      { table: "students", column: "certifications", ddl: `ALTER TABLE students ADD COLUMN IF NOT EXISTS certifications text` },
      { table: "students", column: "organizations", ddl: `ALTER TABLE students ADD COLUMN IF NOT EXISTS organizations text` },
      { table: "students", column: "hobbies", ddl: `ALTER TABLE students ADD COLUMN IF NOT EXISTS hobbies text` },
      { table: "students", column: "height_cm", ddl: `ALTER TABLE students ADD COLUMN IF NOT EXISTS height_cm integer` },
      { table: "students", column: "weight_kg", ddl: `ALTER TABLE students ADD COLUMN IF NOT EXISTS weight_kg integer` },
      { table: "students", column: "profile_completed_at", ddl: `ALTER TABLE students ADD COLUMN IF NOT EXISTS profile_completed_at text` }
    ];
    schemaSyncPromise = null;
  }
});

// src/db/repository.ts
import { and, desc, eq, gte, inArray } from "drizzle-orm";
function sanitizeUser(u) {
  const safeStatus = u.status === "pending_otp" ? "pending_approval" : u.status;
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    phone: u.phone,
    passwordHash: "",
    role: u.role,
    status: safeStatus,
    identityNumber: u.identityNumber,
    nik: u.nik ?? null,
    registeredClass: u.registeredClass ?? null,
    registeredMajor: u.registeredMajor ?? null,
    otpVerified: u.otpVerified,
    mustChangePassword: Boolean(u.mustChangePassword),
    avatarUrl: u.avatarUrl ?? null,
    instagramUrl: u.instagramUrl ?? null,
    tiktokUrl: u.tiktokUrl ?? null,
    linkedinUrl: u.linkedinUrl ?? null,
    otherSocialUrl: u.otherSocialUrl ?? null,
    createdAt: u.createdAt
  };
}
async function seedDatabaseRows() {
  const seed = createSeedDatabase();
  await db.insert(users).values(
    seed.users.map((u) => ({
      id: u.id,
      uid: null,
      name: u.name,
      email: u.email.toLowerCase(),
      phone: u.phone,
      passwordHash: hashPassword(u.passwordHash),
      role: u.role,
      status: u.status,
      identityNumber: u.identityNumber,
      otpVerified: u.otpVerified,
      createdAt: u.createdAt
    }))
  ).onConflictDoNothing();
  await db.insert(teachers).values(seed.teachers).onConflictDoNothing();
  await db.insert(students).values(seed.students).onConflictDoNothing();
  await db.insert(practiceLocations).values(seed.practiceLocations).onConflictDoNothing();
  await db.insert(locationShifts).values(seed.locationShifts).onConflictDoNothing();
  await db.insert(practiceAdmins).values(seed.practiceAdmins).onConflictDoNothing();
  await db.insert(placements).values(seed.placements).onConflictDoNothing();
  await db.insert(schedules).values(
    seed.schedules.map((s) => ({
      id: s.id,
      placementId: s.placementId,
      studentId: s.studentId,
      date: s.date,
      shiftName: s.shiftName,
      startTime: s.startTime,
      endTime: s.endTime,
      taskRole: s.taskRole ?? null,
      isHoliday: Boolean(s.isHoliday)
    }))
  ).onConflictDoNothing();
  await db.insert(attendanceRecords).values(seed.attendanceRecords).onConflictDoNothing();
  await db.insert(attendanceValidations).values(seed.attendanceValidations).onConflictDoNothing();
  await db.insert(attendanceCorrections).values(seed.attendanceCorrections).onConflictDoNothing();
  await db.insert(leaveRequests).values(seed.leaveRequests).onConflictDoNothing();
  await db.insert(dailyJournals).values(seed.dailyJournals).onConflictDoNothing();
  await db.insert(journalReviews).values(seed.journalReviews).onConflictDoNothing();
  if (seed.teacherVisits.length > 0) {
    await db.insert(teacherVisits).values(
      seed.teacherVisits.map((v) => ({
        id: v.id,
        teacherId: v.teacherId,
        teacherUserId: v.teacherUserId,
        teacherName: v.teacherName,
        locationId: v.locationId,
        locationName: v.locationName,
        visitDate: v.visitDate,
        adminContactName: v.adminContactName,
        activityDescription: v.activityDescription,
        obstacles: v.obstacles,
        specialNotes: v.specialNotes,
        adminInterviewSummary: v.adminInterviewSummary,
        attachmentName: v.attachmentName,
        attachmentDataUrl: v.attachmentDataUrl,
        observationsJson: v.observations,
        createdAt: v.createdAt,
        updatedAt: v.updatedAt
      }))
    ).onConflictDoNothing();
  }
  await db.insert(warnings).values(seed.warnings).onConflictDoNothing();
  await db.insert(activityLogs).values(seed.activityLogs).onConflictDoNothing();
  await db.insert(loginLogs).values(seed.loginLogs).onConflictDoNothing();
  await db.insert(systemSettings).values({
    id: "default",
    ...seed.settings,
    activeArchiveId: null
  }).onConflictDoNothing();
}
async function ensureSeededIfEmpty() {
  if (seedPromise) {
    return seedPromise;
  }
  seedPromise = (async () => {
    try {
      await ensureRuntimeSchemaSynced();
      const existing = await db.select({ id: users.id }).from(users).limit(1);
      if (existing.length === 0) {
        await seedDatabaseRows();
      } else {
        const existingShifts = await db.select({ id: locationShifts.id }).from(locationShifts).limit(1);
        if (existingShifts.length === 0) {
          const seed = createSeedDatabase();
          await db.insert(locationShifts).values(seed.locationShifts).onConflictDoNothing();
        }
        const existingSettings = await db.select({ id: systemSettings.id }).from(systemSettings).where(eq(systemSettings.id, "default")).limit(1);
        if (existingSettings.length === 0) {
          const seed = createSeedDatabase();
          await db.insert(systemSettings).values({
            id: "default",
            ...seed.settings,
            activeArchiveId: null
          }).onConflictDoNothing();
        }
      }
    } catch (error) {
      seedPromise = null;
      resetRuntimeSchemaSyncCache();
      console.error("Failed ensuring seed data in database:", error);
      throw new Error(diagnoseDatabaseError(error), {
        cause: error
      });
    }
  })();
  return seedPromise;
}
async function resetAllToSeedData(actor) {
  try {
    const { snapshot, summary } = await captureFullDatabaseSnapshot();
    const now = /* @__PURE__ */ new Date();
    const stamp = now.toISOString().slice(0, 19);
    const displayStamp = stamp.replace("T", " ");
    const year = now.getFullYear();
    const month = now.getMonth() + 1;
    const academicYear = month >= 7 ? `${year}/${year + 1}` : `${year - 1}/${year}`;
    const archiveId = `arc-pre-reset-${Date.now()}`;
    const archiveTitle = `Auto-Backup Sebelum Reset Demo (${displayStamp})`;
    await db.insert(sessionArchives).values({
      id: archiveId,
      title: archiveTitle,
      academicYear,
      createdAt: stamp,
      createdByUserId: actor?.id ?? "system",
      createdByName: actor?.name ?? "Super Admin",
      summaryJson: summary,
      snapshotJson: snapshot
    });
    await db.delete(journalReviews);
    await db.delete(dailyJournals);
    await db.delete(teacherVisits);
    await db.delete(attendanceCorrections);
    await db.delete(attendanceValidations);
    await db.delete(attendanceRecords);
    await db.delete(leaveRequests);
    await db.delete(schedules);
    await db.delete(placements);
    await db.delete(warnings);
    await db.delete(practiceAdmins);
    await db.delete(locationShifts);
    await db.delete(students);
    await db.delete(teachers);
    await db.delete(practiceLocations);
    await db.delete(activityLogs);
    await db.delete(loginLogs);
    await db.delete(systemSettings);
    await db.delete(otpVerifications);
    await db.delete(users);
    seedPromise = null;
    await seedDatabaseRows();
    await db.insert(activityLogs).values({
      id: `log-reset-${Date.now()}`,
      timestamp: stamp,
      userId: actor?.id ?? "usr-super",
      userName: actor?.name ?? "Super Admin",
      userRole: actor?.role ?? "super_admin",
      action: "Reset Data Demo (dengan Auto-Backup)",
      module: "Sistem",
      recordId: archiveId,
      beforeData: `User:${summary.totalUsers}, Siswa:${summary.totalStudents}, Lokasi:${summary.totalLocations}, Absen:${summary.totalAttendance}, Jurnal:${summary.totalJournals}`,
      afterData: `Auto-backup tersimpan di "${archiveTitle}" \xB7 Database direset ke data awal`,
      reason: "Konfirmasi manual RESET oleh Super Admin dengan pengaman auto-backup",
      ipAddress: "server",
      device: "System Guard",
      result: "Berhasil",
      approvalId: null,
      isFlagged: true,
      flagLabel: "Auto-Backup & Reset Demo"
    });
    return { archiveId, archiveTitle, summary };
  } catch (error) {
    console.error("Failed resetting Cloud SQL seed data:", error);
    throw new Error("Failed to reset database.", { cause: error });
  }
}
async function withSchemaRetry(operation) {
  try {
    return await withDbRetry(operation);
  } catch (error) {
    if (!isMissingColumnError(error)) {
      throw error;
    }
    console.warn("[schema-sync] Skema kolom tertinggal (42703/42P01); mencoba sinkronisasi ulang otomatis.");
    seedPromise = null;
    resetRuntimeSchemaSyncCache();
    await ensureRuntimeSchemaSynced();
    return await withDbRetry(operation);
  }
}
async function findUserRecordByEmail(email) {
  try {
    return await withSchemaRetry(async () => {
      await ensureSeededIfEmpty();
      const rows = await db.select().from(users).where(eq(users.email, email.trim().toLowerCase())).limit(1);
      return rows[0] ?? null;
    });
  } catch (error) {
    console.error("Database query failed (findUserRecordByEmail):", error);
    throw new Error(diagnoseDatabaseError(error), { cause: error });
  }
}
async function findUserRecordByEmailOrNis(identifier) {
  try {
    return await withSchemaRetry(async () => {
      await ensureSeededIfEmpty();
      const raw = identifier.trim();
      if (!raw) return null;
      if (raw.includes("@")) {
        const rows = await db.select().from(users).where(eq(users.email, raw.toLowerCase())).limit(1);
        return rows[0] ?? null;
      }
      const normalizedNis = raw.replace(/\s+/g, "");
      const studentRows = await db.select({ userId: students.userId }).from(students).where(eq(students.nis, normalizedNis)).limit(1);
      if (studentRows[0]?.userId) {
        const byStudent = await db.select().from(users).where(eq(users.id, studentRows[0].userId)).limit(1);
        if (byStudent[0]) return byStudent[0];
      }
      const byIdentity = await db.select().from(users).where(and(eq(users.role, "siswa"), eq(users.identityNumber, normalizedNis))).limit(1);
      return byIdentity[0] ?? null;
    });
  } catch (error) {
    console.error("Database query failed (findUserRecordByEmailOrNis):", error);
    throw new Error(diagnoseDatabaseError(error), { cause: error });
  }
}
async function markUserMustChangePassword(userId, required) {
  try {
    await db.update(users).set({ mustChangePassword: required }).where(eq(users.id, userId));
  } catch (error) {
    console.warn("Could not persist mustChangePassword flag:", error);
  }
}
async function findUserRecordById(id) {
  try {
    return await withSchemaRetry(async () => {
      await ensureSeededIfEmpty();
      const rows = await db.select().from(users).where(eq(users.id, id)).limit(1);
      return rows[0] ?? null;
    });
  } catch (error) {
    console.error("Database query failed (findUserRecordById):", error);
    throw new Error(diagnoseDatabaseError(error), { cause: error });
  }
}
async function getOrCreateFirebaseUser(input) {
  try {
    return await withSchemaRetry(async () => {
      await ensureSeededIfEmpty();
      const normalizedEmail = input.email.trim().toLowerCase();
      const byUid = await db.select().from(users).where(eq(users.uid, input.uid)).limit(1);
      if (byUid[0]) {
        return byUid[0];
      }
      const byEmail = await db.select().from(users).where(eq(users.email, normalizedEmail)).limit(1);
      if (byEmail[0]) {
        const updated = await db.update(users).set({ uid: input.uid, otpVerified: true }).where(eq(users.id, byEmail[0].id)).returning();
        return updated[0];
      }
      const adminEmail = (process.env.ADMIN_EMAIL?.trim() || "dinata.wihendra@gmail.com").toLowerCase();
      const isInitialAdmin = normalizedEmail === adminEmail;
      const newId = `usr-fb-${Date.now()}`;
      const inserted = await db.insert(users).values({
        id: newId,
        uid: input.uid,
        name: input.name?.trim() || normalizedEmail.split("@")[0] || "Pengguna Google",
        email: normalizedEmail,
        phone: "-",
        passwordHash: hashPassword(`fb-${input.uid}`),
        role: isInitialAdmin ? "super_admin" : "siswa",
        status: isInitialAdmin ? "active" : "pending_approval",
        identityNumber: isInitialAdmin ? "ADM-GOOGLE-001" : `G-${Date.now().toString().slice(-6)}`,
        otpVerified: true,
        createdAt: (/* @__PURE__ */ new Date()).toISOString().slice(0, 19)
      }).onConflictDoUpdate({
        target: users.uid,
        set: { email: normalizedEmail }
      }).returning();
      return inserted[0];
    });
  } catch (error) {
    console.error("Database query failed (getOrCreateFirebaseUser):", error);
    throw new Error(diagnoseDatabaseError(error), { cause: error });
  }
}
async function insertLoginLog(entry) {
  try {
    await db.insert(loginLogs).values(entry);
  } catch (error) {
    console.error("Failed inserting login log:", error);
  }
}
async function countRecentFailedLogins(params) {
  try {
    const email = params.email?.trim().toLowerCase();
    const ip = params.ipAddress?.trim();
    const [emailRows, ipRows] = await Promise.all([
      email ? db.select({ id: loginLogs.id }).from(loginLogs).where(
        and(
          eq(loginLogs.status, "Failed"),
          eq(loginLogs.email, email),
          gte(loginLogs.timestamp, params.sinceIso)
        )
      ) : Promise.resolve([]),
      ip && ip !== "unknown" ? db.select({ id: loginLogs.id }).from(loginLogs).where(
        and(
          eq(loginLogs.status, "Failed"),
          eq(loginLogs.ipAddress, ip),
          gte(loginLogs.timestamp, params.sinceIso)
        )
      ) : Promise.resolve([])
    ]);
    return { byEmail: emailRows.length, byIp: ipRows.length };
  } catch {
    return { byEmail: 0, byIp: 0 };
  }
}
async function insertActivityLog(entry) {
  try {
    await withDbRetry(async () => {
      await db.insert(activityLogs).values({
        ...entry,
        beforeData: entry.beforeData ?? null,
        afterData: entry.afterData ?? null,
        approvalId: entry.approvalId ?? null,
        isFlagged: Boolean(entry.isFlagged),
        flagLabel: entry.flagLabel ?? null
      });
    });
  } catch (error) {
    console.error("Failed inserting activity log:", error);
    throw new Error("Failed to record audit log.", { cause: error });
  }
}
async function getPublicDemoDirectory() {
  try {
    return await withDbRetry(async () => {
      await ensureSeededIfEmpty();
      const demoIds = [
        "usr-sis-1",
        "usr-ind-1",
        "usr-guru-1",
        "usr-guru-2",
        "usr-guru-3",
        "usr-super"
      ];
      const [demoUsers, teacherRows] = await Promise.all([
        db.select().from(users).where(inArray(users.id, demoIds)),
        db.select().from(teachers)
      ]);
      const teacherByUser = new Map(teacherRows.map((t) => [t.userId, t.department]));
      const orderMap = new Map(demoIds.map((id, idx) => [id, idx]));
      return demoUsers.filter((u) => u.status === "active").sort((a, b) => (orderMap.get(a.id) ?? 99) - (orderMap.get(b.id) ?? 99)).map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        role: u.role,
        department: teacherByUser.get(u.id) ?? null,
        avatarUrl: u.avatarUrl ?? null
      }));
    });
  } catch (error) {
    console.error("Database query failed (getPublicDemoDirectory):", error);
    throw new Error("Database query failed. Please try again later.", { cause: error });
  }
}
async function isArchiveReadOnlyActive() {
  try {
    const rows = await db.select({ activeArchiveId: systemSettings.activeArchiveId }).from(systemSettings).where(eq(systemSettings.id, "default")).limit(1);
    return Boolean(rows[0]?.activeArchiveId);
  } catch {
    return false;
  }
}
async function captureFullDatabaseSnapshot() {
  await ensureSeededIfEmpty();
  const [
    userRows,
    studentRows,
    teacherRows,
    locationRows,
    locationShiftRows,
    adminRows,
    placementRows,
    scheduleRows,
    attendanceRows,
    validationRows,
    correctionRows,
    leaveRows,
    journalRows,
    reviewRows,
    visitRows,
    warningRows,
    activityRows,
    loginRows,
    settingRows
  ] = await Promise.all([
    db.select().from(users),
    db.select().from(students),
    db.select().from(teachers),
    db.select().from(practiceLocations),
    db.select().from(locationShifts),
    db.select().from(practiceAdmins),
    db.select().from(placements),
    db.select().from(schedules),
    db.select().from(attendanceRecords),
    db.select().from(attendanceValidations),
    db.select().from(attendanceCorrections),
    db.select().from(leaveRequests),
    db.select().from(dailyJournals),
    db.select().from(journalReviews),
    db.select().from(teacherVisits).orderBy(desc(teacherVisits.visitDate)),
    db.select().from(warnings),
    db.select().from(activityLogs).orderBy(desc(activityLogs.timestamp)),
    db.select().from(loginLogs).orderBy(desc(loginLogs.timestamp)),
    db.select().from(systemSettings).where(eq(systemSettings.id, "default")).limit(1)
  ]);
  const settingsObj = settingRows[0] ? {
    lateGraceMinutes: settingRows[0].lateGraceMinutes,
    defaultRadiusMeters: settingRows[0].defaultRadiusMeters,
    maxGpsAccuracyMeters: settingRows[0].maxGpsAccuracyMeters,
    lateRepeatThreshold: settingRows[0].lateRepeatThreshold,
    consecutiveAlpaThreshold: settingRows[0].consecutiveAlpaThreshold,
    validationDelayHours: settingRows[0].validationDelayHours,
    overdueJournalDays: settingRows[0].overdueJournalDays,
    countLateAsPresent: settingRows[0].countLateAsPresent,
    excludeExcusedFromDenominator: settingRows[0].excludeExcusedFromDenominator,
    requireDynamicQr: settingRows[0].requireDynamicQr,
    allowParentSickNote: settingRows[0].allowParentSickNote
  } : createSeedDatabase().settings;
  const snapshot = {
    users: userRows,
    students: studentRows.map((s) => ({
      ...s,
      nik: s.nik ?? null,
      journalUnlockCount: Number(s.journalUnlockCount ?? 0),
      journalLockBypassDate: s.journalLockBypassDate ?? null,
      lastJournalUnlockBy: s.lastJournalUnlockBy ?? null,
      birthPlace: s.birthPlace ?? null,
      birthDate: s.birthDate ?? null,
      gender: s.gender ?? null,
      religion: s.religion ?? null,
      address: s.address ?? null,
      parentName: s.parentName ?? null,
      parentPhone: s.parentPhone ?? null,
      personalSummary: s.personalSummary ?? null,
      languages: s.languages ?? null,
      skills: s.skills ?? null,
      certifications: s.certifications ?? null,
      organizations: s.organizations ?? null,
      hobbies: s.hobbies ?? null,
      heightCm: s.heightCm ?? null,
      weightKg: s.weightKg ?? null,
      profileCompletedAt: s.profileCompletedAt ?? null
    })),
    teachers: teacherRows,
    practiceLocations: locationRows.map((l) => ({
      ...l,
      googleViewUrl: l.googleViewUrl ?? null,
      googlePhotoUrl: l.googlePhotoUrl ?? null,
      googleRating: l.googleRating ?? null,
      googleReviewCount: l.googleReviewCount ?? null,
      googleReviewSummary: l.googleReviewSummary ?? null,
      googlePlaceId: l.googlePlaceId ?? null,
      googlePhotos: Array.isArray(l.googlePhotosJson) ? l.googlePhotosJson : null,
      googleReviews: Array.isArray(l.googleReviewsJson) ? l.googleReviewsJson : null,
      googleSyncedAt: l.googleSyncedAt ?? null
    })),
    locationShifts: locationShiftRows,
    practiceAdmins: adminRows,
    placements: placementRows.map((p) => ({
      ...p,
      status: p.status
    })),
    schedules: scheduleRows.map((s) => ({
      id: s.id,
      placementId: s.placementId,
      studentId: s.studentId,
      date: s.date,
      shiftName: s.shiftName,
      startTime: s.startTime,
      endTime: s.endTime,
      taskRole: s.taskRole ?? void 0,
      isHoliday: s.isHoliday
    })),
    attendanceRecords: attendanceRows.map((a) => ({
      ...a,
      attendanceType: a.attendanceType ?? "praktek_ditempat",
      externalTaskDetail: a.externalTaskDetail ?? null,
      checkOutStatus: a.checkOutStatus ?? null,
      overtimeConfirmed: Boolean(a.overtimeConfirmed),
      overtimeMinutes: a.overtimeMinutes ?? null,
      overtimeNote: a.overtimeNote ?? null,
      photoProofUrl: a.photoProofUrl ?? null,
      attendanceStatus: a.attendanceStatus,
      validationStatus: a.validationStatus
    })),
    attendanceValidations: validationRows.map((v) => ({
      ...v,
      checkInVerdict: v.checkInVerdict,
      checkOutVerdict: v.checkOutVerdict,
      finalAttendanceStatus: v.finalAttendanceStatus,
      activityAlignment: v.activityAlignment,
      followUpFlag: v.followUpFlag,
      teacherValidatorId: v.teacherValidatorId ?? null,
      teacherValidatorName: v.teacherValidatorName ?? null,
      teacherVerdict: v.teacherVerdict ?? null,
      teacherNotes: v.teacherNotes ?? null,
      teacherValidatedAt: v.teacherValidatedAt ?? null
    })),
    attendanceCorrections: correctionRows.map((c) => ({
      ...c,
      issueType: c.issueType,
      beforeSnapshot: {
        ...c.beforeSnapshot,
        attendanceStatus: c.beforeSnapshot.attendanceStatus
      },
      proposedChange: {
        ...c.proposedChange,
        attendanceStatus: c.proposedChange.attendanceStatus
      },
      status: c.status
    })),
    leaveRequests: leaveRows.map((l) => ({
      ...l,
      kind: l.kind,
      letterType: l.letterType,
      attachmentUrl: l.attachmentUrl ?? null,
      status: l.status
    })),
    dailyJournals: journalRows.map((j) => ({
      ...j,
      periodStartDate: j.periodStartDate ?? j.date,
      periodEndDate: j.periodEndDate ?? void 0,
      evidenceUrl: j.evidenceUrl ?? null,
      status: j.status,
      studentRevisionNote: j.studentRevisionNote ?? void 0
    })),
    journalReviews: reviewRows.map((r) => ({
      ...r,
      reviewerRole: r.reviewerRole,
      followUpInstruction: r.followUpInstruction ?? void 0,
      starRating: r.starRating,
      starNote: r.starNote ?? void 0,
      verdict: r.verdict
    })),
    teacherVisits: visitRows.map((v) => ({
      id: v.id,
      teacherId: v.teacherId,
      teacherUserId: v.teacherUserId,
      teacherName: v.teacherName,
      locationId: v.locationId,
      locationName: v.locationName,
      visitDate: v.visitDate,
      adminContactName: v.adminContactName,
      activityDescription: v.activityDescription,
      obstacles: v.obstacles,
      specialNotes: v.specialNotes,
      adminInterviewSummary: v.adminInterviewSummary,
      attachmentName: v.attachmentName ?? null,
      attachmentDataUrl: v.attachmentDataUrl ?? null,
      observations: Array.isArray(v.observationsJson) ? v.observationsJson : [],
      createdAt: v.createdAt,
      updatedAt: v.updatedAt
    })),
    warnings: warningRows.map((w) => ({
      ...w,
      priority: w.priority,
      source: w.source,
      status: w.status
    })),
    activityLogs: activityRows.map((l) => ({
      ...l,
      userRole: l.userRole,
      module: l.module,
      result: l.result,
      approvalId: l.approvalId ?? void 0,
      isFlagged: l.isFlagged,
      flagLabel: l.flagLabel ?? void 0
    })),
    loginLogs: loginRows.map((l) => ({
      ...l,
      role: l.role,
      status: l.status
    })),
    settings: settingsObj
  };
  const summary = {
    totalStudents: snapshot.students.length,
    totalPlacements: snapshot.placements.length,
    totalAttendance: snapshot.attendanceRecords.length,
    totalJournals: snapshot.dailyJournals.length,
    totalValidations: snapshot.attendanceValidations.length + snapshot.journalReviews.length,
    totalUsers: snapshot.users.length,
    totalLocations: snapshot.practiceLocations.length
  };
  return { snapshot, summary };
}
async function getPublicHighlights() {
  try {
    return await withDbRetry(async () => {
      await ensureSeededIfEmpty();
      const [settingRow] = await db.select({ activeArchiveId: systemSettings.activeArchiveId }).from(systemSettings).where(eq(systemSettings.id, "default")).limit(1);
      if (settingRow?.activeArchiveId) {
        const [archiveRow] = await db.select().from(sessionArchives).where(eq(sessionArchives.id, settingRow.activeArchiveId)).limit(1);
        if (archiveRow?.snapshotJson) {
          const snap = archiveRow.snapshotJson;
          return computePublicMonthlyHighlights({
            students: snap.students ?? [],
            locations: snap.practiceLocations ?? [],
            practiceAdmins: snap.practiceAdmins ?? [],
            placements: snap.placements ?? [],
            journals: snap.dailyJournals ?? [],
            journalReviews: snap.journalReviews ?? [],
            attendance: snap.attendanceRecords ?? [],
            validations: snap.attendanceValidations ?? []
          });
        }
      }
      const [
        allStudents,
        allLocations,
        allAdmins,
        allPlacements,
        allJournals,
        allReviews,
        allAttendance,
        allValidations
      ] = await Promise.all([
        db.select().from(students),
        db.select().from(practiceLocations),
        db.select().from(practiceAdmins),
        db.select().from(placements),
        db.select().from(dailyJournals),
        db.select().from(journalReviews),
        db.select().from(attendanceRecords),
        db.select().from(attendanceValidations)
      ]);
      return computePublicMonthlyHighlights({
        students: allStudents,
        locations: allLocations,
        practiceAdmins: allAdmins,
        placements: allPlacements,
        journals: allJournals,
        journalReviews: allReviews,
        attendance: allAttendance,
        validations: allValidations
      });
    });
  } catch (error) {
    console.error("Database query failed (getPublicHighlights):", error);
    throw new Error(diagnoseDatabaseError(error), { cause: error });
  }
}
async function getPublicDeveloperTeam() {
  try {
    return await withDbRetry(async () => {
      await ensureSeededIfEmpty();
      const [allTeachers, teacherUsers] = await Promise.all([
        db.select({
          id: teachers.id,
          userId: teachers.userId,
          nip: teachers.nip,
          name: teachers.name,
          department: teachers.department
        }).from(teachers),
        db.select({
          id: users.id,
          name: users.name,
          email: users.email,
          avatarUrl: users.avatarUrl
        }).from(users).where(eq(users.role, "guru"))
      ]);
      return resolveDeveloperTeamProfiles(allTeachers, teacherUsers, {
        includePhone: false
      });
    });
  } catch (error) {
    console.error("Database query failed (getPublicDeveloperTeam):", error);
    return resolveDeveloperTeamProfiles([], [], { includePhone: false });
  }
}
function scopeStateForActor(actor, fullState, sessionArchiveList, activeArchive) {
  const cleanUsers = fullState.users.map(sanitizeUser);
  const {
    students: allStudents,
    teachers: allTeachers,
    practiceLocations: allLocations,
    locationShifts: allLocationShifts,
    practiceAdmins: allAdmins,
    placements: allPlacements,
    schedules: allSchedules,
    attendanceRecords: allAttendance,
    attendanceValidations: allValidations,
    attendanceCorrections: allCorrections,
    leaveRequests: allLeaves,
    dailyJournals: allJournals,
    journalReviews: allReviews,
    teacherVisits: allTeacherVisits = [],
    warnings: allWarnings,
    activityLogs: allActivityLogs,
    loginLogs: allLoginLogs,
    settings: settingsObj
  } = fullState;
  if (actor.role === "super_admin") {
    return {
      users: cleanUsers,
      students: allStudents,
      teachers: allTeachers,
      practiceLocations: allLocations,
      locationShifts: allLocationShifts,
      practiceAdmins: allAdmins,
      placements: allPlacements,
      schedules: allSchedules,
      attendanceRecords: allAttendance,
      attendanceValidations: allValidations,
      attendanceCorrections: allCorrections,
      leaveRequests: allLeaves,
      dailyJournals: allJournals,
      journalReviews: allReviews,
      teacherVisits: allTeacherVisits,
      warnings: allWarnings,
      activityLogs: allActivityLogs,
      loginLogs: allLoginLogs,
      settings: settingsObj,
      sessionArchives: sessionArchiveList,
      activeArchive
    };
  }
  if (actor.role === "guru") {
    return {
      users: cleanUsers.map((u) => ({ ...u, phone: "" })),
      students: allStudents,
      teachers: allTeachers,
      practiceLocations: allLocations,
      locationShifts: allLocationShifts,
      practiceAdmins: allAdmins,
      placements: allPlacements,
      schedules: allSchedules,
      attendanceRecords: allAttendance,
      attendanceValidations: allValidations,
      attendanceCorrections: allCorrections,
      leaveRequests: allLeaves,
      dailyJournals: allJournals,
      journalReviews: allReviews,
      teacherVisits: allTeacherVisits,
      warnings: allWarnings,
      activityLogs: allActivityLogs.filter(
        (l) => l.userId === actor.id || l.isFlagged || l.module !== "Akun"
      ),
      loginLogs: [],
      settings: settingsObj,
      sessionArchives: [],
      activeArchive
    };
  }
  if (actor.role === "admin_industri") {
    const padm = allAdmins.find((pa) => pa.userId === actor.id);
    const locId = padm?.locationId;
    const elsewhereActiveStuIds = new Set(
      allPlacements.filter(
        (p) => p.locationId !== locId && (p.status === "Aktif" || p.status === "Menunggu Validasi Admin")
      ).map((p) => p.studentId)
    );
    const locPlacements = locId ? allPlacements.filter(
      (p) => p.locationId === locId && !elsewhereActiveStuIds.has(p.studentId)
    ) : [];
    const stuIds = new Set(locPlacements.map((p) => p.studentId));
    const plcIds = new Set(locPlacements.map((p) => p.id));
    const locAtt = locId ? allAttendance.filter((a) => a.locationId === locId && stuIds.has(a.studentId)) : [];
    const attIds2 = new Set(locAtt.map((a) => a.id));
    const locJournals = locId ? allJournals.filter((j) => j.locationId === locId && stuIds.has(j.studentId)) : [];
    const jrnIds2 = new Set(locJournals.map((j) => j.id));
    return {
      users: cleanUsers.map((u) => ({ ...u, phone: u.id === actor.id ? u.phone : "" })),
      students: allStudents.filter((s) => stuIds.has(s.id)),
      teachers: allTeachers,
      practiceLocations: allLocations,
      locationShifts: allLocationShifts,
      practiceAdmins: allAdmins,
      placements: locPlacements,
      schedules: allSchedules.filter((s) => stuIds.has(s.studentId) && plcIds.has(s.placementId)),
      attendanceRecords: locAtt,
      attendanceValidations: allValidations.filter((v) => attIds2.has(v.attendanceId)),
      attendanceCorrections: allCorrections.filter((c) => stuIds.has(c.studentId) && attIds2.has(c.attendanceId)),
      leaveRequests: allLeaves.filter((l) => stuIds.has(l.studentId) && plcIds.has(l.placementId)),
      dailyJournals: locJournals,
      journalReviews: allReviews.filter((r) => jrnIds2.has(r.journalId)),
      teacherVisits: locId ? allTeacherVisits.filter((v) => v.locationId === locId) : [],
      warnings: allWarnings.filter((w) => stuIds.has(w.studentId) && (!locId || w.locationId === locId)),
      activityLogs: allActivityLogs.filter(
        (l) => l.userId === actor.id || l.isFlagged && (l.module === "Penempatan" || l.module === "Jadwal") || (l.module === "Absensi" || l.module === "Validasi") && l.recordId && attIds2.has(l.recordId) && (l.isFlagged || Boolean(l.beforeData && l.beforeData.trim().length > 0))
      ),
      loginLogs: [],
      settings: settingsObj,
      sessionArchives: [],
      activeArchive
    };
  }
  const stu = allStudents.find((s) => s.userId === actor.id);
  const stuId = stu?.id ?? "";
  const stuAtt = allAttendance.filter((a) => a.studentId === stuId);
  const attIds = new Set(stuAtt.map((a) => a.id));
  const stuJournals = allJournals.filter((j) => j.studentId === stuId);
  const jrnIds = new Set(stuJournals.map((j) => j.id));
  return {
    users: cleanUsers.filter((u) => u.id === actor.id || u.role === "guru" || u.role === "admin_industri").map((u) => ({ ...u, phone: u.id === actor.id ? u.phone : "" })),
    students: stu ? [stu] : [],
    teachers: allTeachers,
    practiceLocations: allLocations,
    locationShifts: allLocationShifts,
    practiceAdmins: allAdmins,
    placements: allPlacements.filter((p) => p.studentId === stuId),
    schedules: allSchedules.filter((s) => s.studentId === stuId),
    attendanceRecords: stuAtt,
    attendanceValidations: allValidations.filter((v) => attIds.has(v.attendanceId)),
    attendanceCorrections: allCorrections.filter((c) => c.studentId === stuId),
    leaveRequests: allLeaves.filter((l) => l.studentId === stuId),
    dailyJournals: stuJournals,
    journalReviews: allReviews.filter((r) => jrnIds.has(r.journalId)),
    teacherVisits: [],
    warnings: allWarnings.filter((w) => w.studentId === stuId),
    activityLogs: allActivityLogs.filter(
      (l) => l.userId === actor.id || (l.module === "Absensi" || l.module === "Validasi") && l.recordId && attIds.has(l.recordId) && (l.isFlagged || Boolean(l.beforeData && l.beforeData.trim().length > 0))
    ),
    loginLogs: [],
    settings: settingsObj,
    sessionArchives: [],
    activeArchive
  };
}
async function loadScopedDatabaseState(actor, options) {
  try {
    return await executeLoadScopedDatabaseState(actor, options);
  } catch (firstError) {
    console.warn("Retrying loadScopedDatabaseState after connection/query error:", firstError);
    seedPromise = null;
    resetRuntimeSchemaSyncCache();
    await resetDatabasePool();
    try {
      return await executeLoadScopedDatabaseState(actor, options);
    } catch (secondError) {
      console.error("Database query failed (loadScopedDatabaseState) after retry:", secondError);
      throw new Error(diagnoseDatabaseError(secondError), { cause: secondError });
    }
  }
}
async function executeLoadScopedDatabaseState(actor, options) {
  await ensureSeededIfEmpty();
  const [settingRows, archiveMetaRows] = await Promise.all([
    db.select().from(systemSettings).where(eq(systemSettings.id, "default")).limit(1),
    db.select({
      id: sessionArchives.id,
      title: sessionArchives.title,
      academicYear: sessionArchives.academicYear,
      createdAt: sessionArchives.createdAt,
      createdByUserId: sessionArchives.createdByUserId,
      createdByName: sessionArchives.createdByName,
      summaryJson: sessionArchives.summaryJson
    }).from(sessionArchives).orderBy(desc(sessionArchives.createdAt))
  ]);
  const archiveList = archiveMetaRows.map((a) => ({
    id: a.id,
    title: a.title,
    academicYear: a.academicYear,
    createdAt: a.createdAt,
    createdByUserId: a.createdByUserId,
    createdByName: a.createdByName,
    summary: a.summaryJson
  }));
  const activeArchiveId = options?.forceLive ? null : settingRows[0]?.activeArchiveId ?? null;
  if (activeArchiveId) {
    const [activeRow] = await db.select().from(sessionArchives).where(eq(sessionArchives.id, activeArchiveId)).limit(1);
    if (activeRow?.snapshotJson) {
      const snap = activeRow.snapshotJson;
      const activeMeta = {
        id: activeRow.id,
        title: activeRow.title,
        academicYear: activeRow.academicYear,
        createdAt: activeRow.createdAt,
        createdByUserId: activeRow.createdByUserId,
        createdByName: activeRow.createdByName,
        summary: activeRow.summaryJson
      };
      const archivedFullState = {
        users: (snap.users ?? []).map(sanitizeUser),
        students: snap.students ?? [],
        teachers: snap.teachers ?? [],
        practiceLocations: snap.practiceLocations ?? [],
        locationShifts: snap.locationShifts ?? [],
        practiceAdmins: snap.practiceAdmins ?? [],
        placements: snap.placements ?? [],
        schedules: snap.schedules ?? [],
        attendanceRecords: snap.attendanceRecords ?? [],
        attendanceValidations: snap.attendanceValidations ?? [],
        attendanceCorrections: snap.attendanceCorrections ?? [],
        leaveRequests: snap.leaveRequests ?? [],
        dailyJournals: snap.dailyJournals ?? [],
        journalReviews: snap.journalReviews ?? [],
        teacherVisits: snap.teacherVisits ?? [],
        warnings: snap.warnings ?? [],
        activityLogs: snap.activityLogs ?? [],
        loginLogs: snap.loginLogs ?? [],
        settings: snap.settings ?? createSeedDatabase().settings
      };
      return scopeStateForActor(actor, archivedFullState, archiveList, activeMeta);
    }
  }
  const { snapshot } = await captureFullDatabaseSnapshot();
  const liveFullState = {
    ...snapshot,
    teacherVisits: snapshot.teacherVisits ?? [],
    users: snapshot.users.map(sanitizeUser)
  };
  return scopeStateForActor(actor, liveFullState, archiveList, null);
}
function safeCsvCell(value) {
  if (typeof value === "number") return value;
  const s = String(value ?? "");
  if (!s) return "";
  if (/^[=@\t\r]/.test(s)) return `'${s}`;
  if (/^[+-]/.test(s) && s.length > 1 && !/^\+?\d[\d\s-]{5,}$/.test(s)) {
    return `'${s}`;
  }
  return s;
}
function resolveKnownAccountPassword(passwordHash) {
  if (verifyPassword(DEFAULT_TEMP_PASSWORD, passwordHash)) {
    return {
      passwordValue: DEFAULT_TEMP_PASSWORD,
      note: "Masih menggunakan kata sandi default sistem"
    };
  }
  if (verifyPassword("demo123", passwordHash)) {
    return {
      passwordValue: "demo123",
      note: "Masih menggunakan kata sandi default lama (disarankan ganti)"
    };
  }
  return {
    passwordValue: "(Sudah diubah pengguna \u2014 reset sandi jika lupa)",
    note: "Kata sandi telah diganti mandiri; gunakan Reset Sandi untuk kembali ke hits2026"
  };
}
async function exportUsersCsvForSuperAdmin(params) {
  await ensureSeededIfEmpty();
  const [userRows, studentRows, teacherRows, adminRows, locationRows, placementRows] = await Promise.all([
    db.select().from(users),
    db.select().from(students),
    db.select().from(teachers),
    db.select().from(practiceAdmins),
    db.select().from(practiceLocations),
    db.select().from(placements)
  ]);
  const roleFilter = (params.roleFilter ?? "all").trim();
  const filteredUsers = userRows.filter((u) => !roleFilter || roleFilter === "all" || u.role === roleFilter).sort((a, b) => a.role.localeCompare(b.role) || a.name.localeCompare(b.name));
  const studentByUser = new Map(studentRows.map((s) => [s.userId, s]));
  const teacherByUser = new Map(teacherRows.map((t) => [t.userId, t]));
  const adminByUser = new Map(adminRows.map((a) => [a.userId, a]));
  const locById = new Map(locationRows.map((l) => [l.id, l]));
  const activePlcByStudent = /* @__PURE__ */ new Map();
  for (const plc of placementRows) {
    if (plc.status === "Aktif" || !activePlcByStudent.has(plc.studentId)) {
      activePlcByStudent.set(plc.studentId, plc);
    }
  }
  const dateTag = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
  const roleSuffix = roleFilter && roleFilter !== "all" ? `-${roleFilter}` : "";
  if (params.format === "credentials") {
    const headers2 = [
      "No",
      "Nama Lengkap",
      "Role",
      "Email / Username",
      "Kata Sandi",
      "Status Akun",
      "Keterangan Kata Sandi"
    ];
    const rows2 = filteredUsers.map((u, idx) => {
      const pw = resolveKnownAccountPassword(u.passwordHash);
      return [
        idx + 1,
        safeCsvCell(u.name),
        safeCsvCell(ROLE_EXPORT_LABEL[u.role] ?? u.role),
        safeCsvCell(u.email),
        safeCsvCell(pw.passwordValue),
        safeCsvCell(STATUS_EXPORT_LABEL[u.status] ?? u.status),
        safeCsvCell(pw.note)
      ];
    });
    return {
      csv: `\uFEFF${formatCsvExport(headers2, rows2)}`,
      count: filteredUsers.length,
      fileName: `simapraktik-username-password${roleSuffix}-${dateTag}.csv`
    };
  }
  const headers = [
    "No",
    "ID Akun",
    "Nama Lengkap",
    "Email / Username",
    "No. HP",
    "NIS / NIP / ID",
    "NIK Siswa (Kunci Unik)",
    "Role",
    "Status Akun",
    "Kelas / Bidang / Jabatan",
    "Tempat Praktik Aktif",
    "Tanggal Dibuat"
  ];
  const rows = filteredUsers.map((u, idx) => {
    let detailLabel = "-";
    let locationName = "-";
    let nikValue = u.nik ?? "-";
    if (u.role === "siswa") {
      const stu = studentByUser.get(u.id);
      if (stu) {
        detailLabel = stu.className;
        if (stu.nik) nikValue = stu.nik;
        const plc = activePlcByStudent.get(stu.id);
        if (plc) {
          locationName = locById.get(plc.locationId)?.name ?? plc.locationId;
        }
      }
    } else if (u.role === "guru") {
      const tch = teacherByUser.get(u.id);
      if (tch) detailLabel = tch.department;
    } else if (u.role === "admin_industri") {
      const adm = adminByUser.get(u.id);
      if (adm) {
        detailLabel = adm.position;
        locationName = locById.get(adm.locationId)?.name ?? adm.locationId;
      }
    } else if (u.role === "super_admin") {
      detailLabel = "Administrator Sekolah";
    }
    return [
      idx + 1,
      safeCsvCell(u.id),
      safeCsvCell(u.name),
      safeCsvCell(u.email),
      safeCsvCell(u.phone),
      safeCsvCell(u.identityNumber),
      safeCsvCell(nikValue),
      safeCsvCell(ROLE_EXPORT_LABEL[u.role] ?? u.role),
      safeCsvCell(STATUS_EXPORT_LABEL[u.status] ?? u.status),
      safeCsvCell(detailLabel),
      safeCsvCell(locationName),
      safeCsvCell(u.createdAt)
    ];
  });
  return {
    csv: `\uFEFF${formatCsvExport(headers, rows)}`,
    count: filteredUsers.length,
    fileName: `simapraktik-pengguna-lengkap${roleSuffix}-${dateTag}.csv`
  };
}
var seedPromise, ROLE_EXPORT_LABEL, STATUS_EXPORT_LABEL;
var init_repository = __esm({
  "src/db/repository.ts"() {
    init_seedData();
    init_appInfo();
    init_rules();
    init_security();
    init_db();
    init_runtimeSchemaSync();
    init_schema();
    seedPromise = null;
    ROLE_EXPORT_LABEL = {
      siswa: "Siswa Praktik",
      guru: "Guru Pembimbing",
      admin_industri: "Admin Tempat Praktik",
      super_admin: "Super Admin"
    };
    STATUS_EXPORT_LABEL = {
      active: "Aktif",
      locked: "Dibekukan",
      pending_approval: "Menunggu Persetujuan"
    };
  }
});

// src/lib/cronScheduler.ts
import crypto2 from "node:crypto";
function getWitaDateAndTime(now = /* @__PURE__ */ new Date()) {
  const witaMs = now.getTime() + 8 * 60 * 60 * 1e3;
  const shifted = new Date(witaMs);
  const witaDate = shifted.toISOString().slice(0, 10);
  const hours = shifted.getUTCHours();
  const minutes = shifted.getUTCMinutes();
  const witaTime = `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
  return {
    witaDate,
    witaTime,
    witaMinutes: hours * 60 + minutes
  };
}
function verifyCronRequestAuthorization(params) {
  if (params.isAuthenticatedSuperAdmin) {
    return { authorized: true };
  }
  const secret = (params.cronSecret ?? "").trim();
  const rawAuth = Array.isArray(params.authorizationHeader) ? params.authorizationHeader[0] : params.authorizationHeader;
  const bearerToken = typeof rawAuth === "string" && rawAuth.startsWith("Bearer ") ? rawAuth.slice("Bearer ".length).trim() : "";
  if (secret) {
    if (!bearerToken) {
      return { authorized: false, reason: "Token CRON_SECRET diperlukan." };
    }
    const expectedBuf = Buffer.from(secret, "utf8");
    const actualBuf = Buffer.from(bearerToken, "utf8");
    if (expectedBuf.length !== actualBuf.length || !crypto2.timingSafeEqual(expectedBuf, actualBuf)) {
      return { authorized: false, reason: "Token CRON_SECRET tidak cocok." };
    }
    return { authorized: true };
  }
  if (params.isDevMode) {
    return { authorized: true };
  }
  return {
    authorized: false,
    reason: "CRON_SECRET belum dikonfigurasi dan pemanggil bukan Super Admin terautentikasi."
  };
}
var init_cronScheduler = __esm({
  "src/lib/cronScheduler.ts"() {
  }
});

// src/db/mutations/shared.ts
import { eq as eq2 } from "drizzle-orm";
function nowHHmm(now = /* @__PURE__ */ new Date()) {
  return getWitaDateAndTime(now).witaTime;
}
function nowIso() {
  return (/* @__PURE__ */ new Date()).toISOString().slice(0, 19);
}
function buildAuditEntry(actor, entry) {
  return {
    id: `log-${Date.now()}-${Math.floor(Math.random() * 1e3)}`,
    timestamp: nowIso(),
    userId: actor?.id ?? "system",
    userName: actor?.name ?? "Sistem",
    userRole: actor?.role ?? "sistem",
    ipAddress: "server-api",
    device: "Cloud SQL Backend",
    ...entry
  };
}
async function resolveActorStudent(actor, requestedStudentId) {
  const [stu] = await db.select().from(students).where(eq2(students.id, requestedStudentId)).limit(1);
  if (!stu) return null;
  if (actor.role === "siswa" && stu.userId !== actor.id) {
    return "FORBIDDEN";
  }
  return stu;
}
async function assertCanManageStudentRecord(actor, studentId, locationIdHint) {
  if (actor.role === "super_admin") {
    return { ok: true, message: "OK" };
  }
  if (actor.role === "guru") {
    const [tch] = await db.select().from(teachers).where(eq2(teachers.userId, actor.id)).limit(1);
    const [stu] = await db.select().from(students).where(eq2(students.id, studentId)).limit(1);
    if (!tch || !stu || stu.teacherId !== tch.id) {
      return {
        ok: false,
        message: "Guru hanya dapat mengubah/menghapus data milik siswa bimbingannya."
      };
    }
    return { ok: true, message: "OK" };
  }
  if (actor.role === "admin_industri") {
    const [padm] = await db.select().from(practiceAdmins).where(eq2(practiceAdmins.userId, actor.id)).limit(1);
    if (!padm) {
      return { ok: false, message: "Profil Admin Tempat Praktik tidak ditemukan." };
    }
    if (locationIdHint && locationIdHint !== padm.locationId) {
      return {
        ok: false,
        message: "Admin Tempat Praktik hanya dapat mengubah/menghapus data di lokasi tugasnya."
      };
    }
    const stuPlacements = await db.select().from(placements).where(eq2(placements.studentId, studentId));
    if (!stuPlacements.some((p) => p.locationId === padm.locationId)) {
      return {
        ok: false,
        message: "Siswa tersebut tidak terdaftar di tempat praktik Anda."
      };
    }
    return { ok: true, message: "OK" };
  }
  return { ok: false, message: "Hak akses tidak mencukupi untuk mengubah data ini." };
}
async function resolveStudentSupervisorsForReminder(studentId, placementHint) {
  const [stu] = await db.select().from(students).where(eq2(students.id, studentId)).limit(1);
  const stuPlacements = await db.select().from(placements).where(eq2(placements.studentId, studentId));
  const activePlacement = stuPlacements.find((p) => p.status === "Aktif") ?? stuPlacements.find((p) => p.status === "Menunggu Validasi Admin") ?? stuPlacements[0];
  const resolvedTeacherId = placementHint?.teacherId ?? activePlacement?.teacherId ?? stu?.teacherId ?? "";
  const resolvedAdminId = placementHint?.practiceAdminId ?? activePlacement?.practiceAdminId ?? "";
  const resolvedLocationId = placementHint?.locationId ?? activePlacement?.locationId ?? "";
  const [teacherRows, adminRows] = await Promise.all([
    resolvedTeacherId ? db.select().from(teachers).where(eq2(teachers.id, resolvedTeacherId)).limit(1) : Promise.resolve([]),
    db.select().from(practiceAdmins)
  ]);
  const matchedAdmin = resolvedAdminId ? adminRows.find((a) => a.id === resolvedAdminId) : void 0;
  const locationAdminNames = Array.from(
    new Set(
      adminRows.filter((a) => a.locationId === resolvedLocationId && a.name?.trim()).map((a) => a.name.trim())
    )
  );
  const resolvedAdminName = matchedAdmin?.name?.trim() || (locationAdminNames.length > 0 ? locationAdminNames.join(", ") : "Admin Tempat Praktik");
  return {
    studentName: stu?.name ?? "Siswa",
    adminName: resolvedAdminName,
    teacherName: teacherRows[0]?.name ?? "Guru Pembimbing"
  };
}
var init_shared = __esm({
  "src/db/mutations/shared.ts"() {
    init_cronScheduler();
    init_db();
    init_schema();
  }
});

// src/db/mutations/attendance.ts
import { and as and2, eq as eq3, inArray as inArray2 } from "drizzle-orm";
async function performGpsCheckInDb(actor, input) {
  try {
    const cleanTaskRole = input.taskRole.trim();
    if (!cleanTaskRole) {
      return {
        ok: false,
        message: "Peran tugas praktik wajib dipilih atau diisi saat absen."
      };
    }
    const attendanceType = input.attendanceType === "tugas_luar" ? "tugas_luar" : "praktek_ditempat";
    const cleanExternalDetail = (input.externalTaskDetail ?? "").trim();
    const stuCheck = await resolveActorStudent(actor, input.studentId);
    if (stuCheck === "FORBIDDEN") {
      return { ok: false, message: "Tidak diizinkan melakukan absensi untuk siswa lain." };
    }
    if (!stuCheck) {
      return { ok: false, message: "Data siswa tidak ditemukan." };
    }
    const serverToday = getTodayIsoDate();
    const minOfflineDate = addDaysIso2(serverToday, -3);
    const requestedOfflineDate = (input.offlineRecordedDate ?? "").trim();
    const useOfflineDate = Boolean(input.isOfflineSync) && /^\d{4}-\d{2}-\d{2}$/.test(requestedOfflineDate) && requestedOfflineDate >= minOfflineDate && requestedOfflineDate <= serverToday;
    const today = useOfflineDate ? requestedOfflineDate : serverToday;
    const [placement] = await db.select().from(placements).where(and2(eq3(placements.studentId, input.studentId), eq3(placements.status, "Aktif"))).limit(1);
    if (!placement) {
      return { ok: false, message: "Siswa belum memiliki penempatan praktik aktif." };
    }
    const [location] = await db.select().from(practiceLocations).where(eq3(practiceLocations.id, placement.locationId)).limit(1);
    if (!location) {
      return { ok: false, message: "Lokasi praktik tidak ditemukan." };
    }
    const [schedule] = await db.select().from(schedules).where(and2(eq3(schedules.studentId, input.studentId), eq3(schedules.date, today))).limit(1);
    const [existingToday] = await db.select().from(attendanceRecords).where(
      and2(
        eq3(attendanceRecords.studentId, input.studentId),
        eq3(attendanceRecords.date, today)
      )
    ).limit(1);
    if (existingToday && existingToday.checkInTime) {
      return { ok: false, message: "Check-in hari ini sudah tercatat." };
    }
    const [stuAttRows, stuJournalRows, stuLeaveRows, allLocRows, stuScheduleRows, stuPlacementRows] = await Promise.all([
      db.select().from(attendanceRecords).where(eq3(attendanceRecords.studentId, input.studentId)),
      db.select().from(dailyJournals).where(eq3(dailyJournals.studentId, input.studentId)),
      db.select().from(leaveRequests).where(eq3(leaveRequests.studentId, input.studentId)),
      db.select({ id: practiceLocations.id, name: practiceLocations.name }).from(practiceLocations),
      db.select().from(schedules).where(eq3(schedules.studentId, input.studentId)),
      db.select({ id: placements.id, locationId: placements.locationId }).from(placements).where(eq3(placements.studentId, input.studentId))
    ]);
    const stuJournalIds = stuJournalRows.map((j) => j.id);
    const stuReviewRows = stuJournalIds.length > 0 ? await db.select().from(journalReviews).where(inArray2(journalReviews.journalId, stuJournalIds)) : [];
    const lockoutState = evaluateStudentJournalAndLockoutState({
      studentId: input.studentId,
      today,
      attendanceRecords: stuAttRows.map((a) => ({
        ...a,
        attendanceType: a.attendanceType ?? "praktek_ditempat",
        checkOutStatus: a.checkOutStatus ?? null,
        attendanceStatus: a.attendanceStatus,
        validationStatus: a.validationStatus
      })),
      dailyJournals: stuJournalRows.map((j) => ({
        ...j,
        periodStartDate: j.periodStartDate ?? j.date,
        periodEndDate: j.periodEndDate ?? void 0,
        status: j.status,
        studentRevisionNote: j.studentRevisionNote ?? void 0
      })),
      journalReviews: stuReviewRows.map((r) => ({
        ...r,
        reviewerRole: r.reviewerRole,
        followUpInstruction: r.followUpInstruction ?? void 0,
        starNote: r.starNote ?? void 0,
        verdict: r.verdict
      })),
      leaveRequests: stuLeaveRows.map((l) => ({
        ...l,
        kind: l.kind,
        letterType: l.letterType,
        status: l.status
      })),
      practiceSchedules: stuScheduleRows.map((s) => ({
        studentId: s.studentId,
        date: s.date,
        isHoliday: s.isHoliday,
        placementId: s.placementId
      })),
      placements: stuPlacementRows,
      student: {
        journalUnlockCount: stuCheck.journalUnlockCount ?? 0,
        journalLockBypassDate: stuCheck.journalLockBypassDate ?? null,
        lastJournalUnlockBy: stuCheck.lastJournalUnlockBy ?? null
      },
      currentLocationId: placement.locationId,
      practiceLocations: allLocRows
    });
    if (lockoutState.attendanceLocked) {
      return {
        ok: false,
        message: `Akun absensi terkunci sementara (hanya pengisian jurnal yang dibuka): ${lockoutState.lockReasons.join(" ")}`
      };
    }
    const [settingsRow] = await db.select().from(systemSettings).where(eq3(systemSettings.id, "default")).limit(1);
    const adminRadiusMeters = Math.min(
      MAX_ATTENDANCE_RADIUS_METERS,
      Math.max(10, location.radiusMeters)
    );
    const requestedOfflineTime = (input.offlineRecordedTime ?? "").trim();
    const hasValidOfflineTime = Boolean(input.isOfflineSync) && /^\d{2}:\d{2}$/.test(requestedOfflineTime);
    const nowTime = hasValidOfflineTime ? requestedOfflineTime : input.customTime || nowHHmm();
    const hasShiftToday = Boolean(schedule ? !schedule.isHoliday : placement);
    const scheduledStart = schedule?.startTime ?? placement.checkInStart;
    const hasCoords = typeof input.lat === "number" && Number.isFinite(input.lat) && typeof input.lng === "number" && Number.isFinite(input.lng);
    const selfieCheck = sanitizeSelfieProofDataUrl(input.photoProofUrl);
    if (!selfieCheck.valid) {
      return {
        ok: false,
        message: selfieCheck.error || "Format foto selfie tidak valid."
      };
    }
    const cleanPhotoProofName = (input.photoProofName ?? "").trim() || (selfieCheck.normalized ? `selfie-${today}.jpg` : null);
    const isOfflineMode = Boolean(input.isOfflineFallback) || Boolean(input.isOfflineSync);
    const evalRes = evaluateGpsCheckIn({
      studentLat: hasCoords ? input.lat : null,
      studentLng: hasCoords ? input.lng : null,
      locationLat: location.latitude,
      locationLng: location.longitude,
      radiusMeters: adminRadiusMeters,
      gpsAccuracyMeters: input.accuracyMeters ?? 10,
      maxGpsAccuracyMeters: settingsRow?.maxGpsAccuracyMeters ?? 80,
      scheduledStartTime: scheduledStart,
      checkInTime: nowTime,
      lateGraceMinutes: settingsRow?.lateGraceMinutes ?? 10,
      hasActiveSchedule: hasShiftToday,
      requireDynamicQr: attendanceType === "praktek_ditempat" && (settingsRow?.requireDynamicQr ?? true),
      providedQrCode: input.qrCode,
      expectedQrCode: location.dynamicQrCode,
      attendanceType,
      externalTaskDetail: cleanExternalDetail,
      photoProofName: cleanPhotoProofName,
      photoProofUrl: selfieCheck.normalized,
      isOfflineFallback: isOfflineMode,
      gpsErrorFallback: Boolean(input.gpsErrorFallback)
    });
    if (!evalRes.allowed) {
      return {
        ok: false,
        message: evalRes.rejectionReason || "Check-in ditolak oleh aturan sistem."
      };
    }
    const recordId = `att-${Date.now()}`;
    const isQrMatched = attendanceType === "praktek_ditempat" && Boolean(input.qrCode) && input.qrCode?.trim().toUpperCase() === location.dynamicQrCode.toUpperCase();
    await db.insert(attendanceRecords).values({
      id: recordId,
      studentId: input.studentId,
      placementId: placement.id,
      locationId: location.id,
      date: today,
      shiftName: attendanceType === "tugas_luar" ? "Tugas Luar (Tanpa Shift)" : schedule?.shiftName ?? placement.shiftName,
      taskRole: cleanTaskRole,
      attendanceType,
      externalTaskDetail: attendanceType === "tugas_luar" ? cleanExternalDetail : null,
      checkInTime: nowTime,
      checkOutTime: null,
      checkOutStatus: null,
      overtimeConfirmed: false,
      overtimeMinutes: null,
      overtimeNote: null,
      checkInLat: hasCoords ? input.lat : null,
      checkInLng: hasCoords ? input.lng : null,
      checkInAccuracyMeters: hasCoords ? input.accuracyMeters ?? 10 : null,
      distanceMeters: evalRes.distanceMeasured ? evalRes.distanceMeters : null,
      deviceInfo: isOfflineMode ? "Web / Mobile Browser (Offline)" : "Web / Mobile Browser",
      qrVerified: isQrMatched,
      photoProofName: cleanPhotoProofName,
      photoProofUrl: selfieCheck.normalized,
      attendanceStatus: evalRes.attendanceStatus,
      validationStatus: "Menunggu validasi",
      incompleteWarning: false
    });
    const distanceSummary = evalRes.distanceMeasured ? `${evalRes.distanceMeters}m dari titik pusat tempat praktik` : "GPS tidak tersedia (alternatif offline/GPS error)";
    const selfieSummary = cleanPhotoProofName ? ` \xB7 Selfie: ${cleanPhotoProofName}` : "";
    await insertActivityLog(
      buildAuditEntry(actor, {
        action: attendanceType === "tugas_luar" ? "Check-in Tugas Luar" : "Check-in GPS",
        module: "Absensi",
        recordId,
        beforeData: null,
        afterData: attendanceType === "tugas_luar" ? `Status: Tugas Luar \xB7 Peran: ${cleanTaskRole} \xB7 Jam: ${nowTime} \xB7 Jarak: ${distanceSummary} \xB7 Kegiatan: ${cleanExternalDetail}${selfieSummary}` : `Status: ${evalRes.attendanceStatus} \xB7 Peran Tugas: ${cleanTaskRole} \xB7 Jam: ${nowTime} \xB7 Jarak: ${evalRes.distanceMeters}m (batas ${adminRadiusMeters}m)`,
        reason: (attendanceType === "tugas_luar" ? isOfflineMode || !evalRes.distanceMeasured ? "Absensi Tugas Luar (alternatif GPS error/offline dengan foto selfie)" : "Absensi Tugas Luar tanpa shift" : "Absensi masuk sesuai jadwal praktik HITS") + (hasValidOfflineTime ? ` (Disinkronkan dari antrean offline, waktu perangkat ${nowTime})` : ""),
        result: "Berhasil"
      })
    );
    return {
      ok: true,
      message: attendanceType === "tugas_luar" ? `Absen Tugas Luar berhasil tercatat pukul ${nowTime} (${cleanTaskRole} \xB7 ${distanceSummary}${selfieSummary}). Menunggu validasi admin tempat praktik.` : `Absen masuk berhasil tercatat pukul ${nowTime} (${evalRes.attendanceStatus} \xB7 Tugas: ${cleanTaskRole}, jarak ${evalRes.distanceMeters}m/${adminRadiusMeters}m). Menunggu validasi admin tempat praktik.`
    };
  } catch (error) {
    console.error("performGpsCheckInDb failed:", error);
    throw new Error("Gagal menyimpan check-in ke database.", { cause: error });
  }
}
async function performCheckOutDb(actor, attendanceId, customTime, options) {
  try {
    const [rec] = await db.select().from(attendanceRecords).where(eq3(attendanceRecords.id, attendanceId)).limit(1);
    if (!rec) return { ok: false, message: "Data absensi tidak ditemukan." };
    const stuCheck = await resolveActorStudent(actor, rec.studentId);
    if (stuCheck === "FORBIDDEN") {
      return { ok: false, message: "Tidak diizinkan check-out untuk siswa lain." };
    }
    if (rec.checkOutTime) {
      return { ok: false, message: "Check-out sudah tercatat sebelumnya." };
    }
    const reqOfflineOut = (options?.offlineRecordedTime ?? "").trim();
    const usedOfflineOut = Boolean(options?.isOfflineSync) && /^\d{2}:\d{2}$/.test(reqOfflineOut);
    const outTime = usedOfflineOut ? reqOfflineOut : customTime || nowHHmm();
    const [schedule] = await db.select().from(schedules).where(and2(eq3(schedules.studentId, rec.studentId), eq3(schedules.date, rec.date))).limit(1);
    const [placement] = await db.select().from(placements).where(eq3(placements.id, rec.placementId)).limit(1);
    const schStart = schedule?.startTime ?? placement?.checkInStart ?? "07:00";
    const schEnd = schedule?.endTime ?? placement?.checkOutEnd ?? "15:00";
    const recType = rec.attendanceType === "tugas_luar" || rec.attendanceStatus === "Tugas Luar" ? "tugas_luar" : "praktek_ditempat";
    const outEval = evaluateGpsCheckOut({
      checkOutTime: outTime,
      scheduledStartTime: schStart,
      scheduledEndTime: schEnd,
      attendanceType: recType,
      confirmOvertime: Boolean(options?.confirmOvertime)
    });
    if (!outEval.allowed) {
      return {
        ok: false,
        message: outEval.rejectionReason || outEval.note,
        requiresOvertimeConfirmation: outEval.requiresOvertimeConfirmation,
        overtimeMinutes: outEval.overtimeMinutes
      };
    }
    const cleanOvertimeNote = options?.overtimeNote?.trim() || null;
    await db.update(attendanceRecords).set({
      checkOutTime: outTime,
      checkOutStatus: outEval.checkOutStatus,
      overtimeConfirmed: Boolean(options?.confirmOvertime),
      overtimeMinutes: outEval.overtimeMinutes > 0 ? outEval.overtimeMinutes : null,
      overtimeNote: cleanOvertimeNote,
      incompleteWarning: false
    }).where(eq3(attendanceRecords.id, attendanceId));
    await insertActivityLog(
      buildAuditEntry(actor, {
        action: `Check-out Praktik (${outEval.verdict})`,
        module: "Absensi",
        recordId: attendanceId,
        beforeData: `Check-in: ${rec.checkInTime} \xB7 Check-out: -`,
        afterData: `Check-in: ${rec.checkInTime} \xB7 Check-out: ${outTime} (${outEval.verdict}${cleanOvertimeNote ? ` \xB7 Catatan lembur: ${cleanOvertimeNote}` : ""})`,
        reason: outEval.note,
        result: "Berhasil"
      })
    );
    return { ok: true, message: outEval.note };
  } catch (error) {
    console.error("performCheckOutDb failed:", error);
    throw new Error("Gagal menyimpan check-out ke database.", { cause: error });
  }
}
async function submitAttendanceCorrectionDb(actor, input) {
  try {
    if (!input.reason.trim() || input.reason.trim().length < 5) {
      return { ok: false, message: "Alasan koreksi wajib diisi minimal 5 karakter." };
    }
    const stuCheck = await resolveActorStudent(actor, input.studentId);
    if (stuCheck === "FORBIDDEN") {
      return { ok: false, message: "Tidak diizinkan mengajukan koreksi untuk siswa lain." };
    }
    const [rec] = await db.select().from(attendanceRecords).where(eq3(attendanceRecords.id, input.attendanceId)).limit(1);
    if (!rec) return { ok: false, message: "Data absensi tidak ditemukan." };
    const corrId = `cor-${Date.now()}`;
    await db.insert(attendanceCorrections).values({
      id: corrId,
      attendanceId: rec.id,
      studentId: input.studentId,
      requestedByUserId: actor.id,
      issueType: input.issueType,
      beforeSnapshot: {
        checkInTime: rec.checkInTime,
        checkOutTime: rec.checkOutTime,
        attendanceStatus: rec.attendanceStatus
      },
      proposedChange: {
        checkInTime: input.proposedCheckIn,
        checkOutTime: input.proposedCheckOut,
        attendanceStatus: input.proposedStatus
      },
      reason: input.reason.trim(),
      evidenceFileName: input.evidenceFileName,
      status: "Waiting Verification",
      reviewedByUserId: null,
      reviewedAt: null,
      reviewNote: null,
      createdAt: nowIso()
    });
    await insertActivityLog(
      buildAuditEntry(actor, {
        action: "Ajukan Koreksi Absensi",
        module: "Absensi",
        recordId: corrId,
        beforeData: `In: ${rec.checkInTime ?? "-"}, Out: ${rec.checkOutTime ?? "-"}`,
        afterData: `Usulan In: ${input.proposedCheckIn ?? "-"}, Out: ${input.proposedCheckOut ?? "-"}`,
        reason: input.reason.trim(),
        result: "Berhasil"
      })
    );
    return { ok: true, message: "Permintaan koreksi dikirim ke validator." };
  } catch (error) {
    console.error("submitAttendanceCorrectionDb failed:", error);
    throw new Error("Gagal menyimpan permintaan koreksi.", { cause: error });
  }
}
async function validateAttendanceAndEvaluateDb(actor, input) {
  if (actor.role !== "admin_industri" && actor.role !== "super_admin") {
    return {
      ok: false,
      message: "Hanya Admin Tempat Praktik atau Super Admin yang dapat memvalidasi absensi."
    };
  }
  try {
    const [att] = await db.select().from(attendanceRecords).where(eq3(attendanceRecords.id, input.attendanceId)).limit(1);
    if (!att) return { ok: false, message: "Data absensi tidak ditemukan." };
    const effectiveTaskRole = normalizeEditableTaskRole(
      input.correctedTaskRole,
      att.taskRole
    );
    const taskRoleEdited = effectiveTaskRole !== att.taskRole;
    const [padm] = await db.select().from(practiceAdmins).where(eq3(practiceAdmins.userId, actor.id)).limit(1);
    const [existingVal] = await db.select().from(attendanceValidations).where(eq3(attendanceValidations.attendanceId, att.id)).limit(1);
    const valId = existingVal?.id ?? `val-${Date.now()}`;
    const nextValidationStatus = input.checkInVerdict === "Tidak Valid" ? "Ditolak" : input.checkInVerdict === "Perlu Klarifikasi" ? "Menunggu tindak lanjut guru" : "Valid";
    await db.update(attendanceRecords).set({
      attendanceStatus: input.finalAttendanceStatus,
      validationStatus: nextValidationStatus,
      taskRole: effectiveTaskRole
    }).where(eq3(attendanceRecords.id, att.id));
    let syncedDivision = false;
    if (input.syncDivisionToPlacement && att.placementId) {
      await db.update(placements).set({ assignedDivision: effectiveTaskRole }).where(eq3(placements.id, att.placementId));
      syncedDivision = true;
    }
    const isSuperAdmin = actor.role === "super_admin";
    const cleanInterestNote = (input.interestNote ?? "").trim();
    const storedNotes = isSuperAdmin && cleanInterestNote ? formatAttendanceInterestNote(input.notes.trim(), cleanInterestNote) : input.notes.trim();
    const valPayload = {
      id: valId,
      attendanceId: att.id,
      validatorId: padm?.id ?? (isSuperAdmin ? formatSuperAdminValidatorName(actor.name) : actor.id),
      checkInVerdict: input.checkInVerdict,
      checkOutVerdict: input.checkOutVerdict,
      finalAttendanceStatus: input.finalAttendanceStatus,
      activityAlignment: input.activityAlignment,
      scores: input.scores,
      notes: storedNotes,
      followUpFlag: input.followUpFlag,
      validatedAt: nowIso()
    };
    if (existingVal) {
      await db.update(attendanceValidations).set(valPayload).where(eq3(attendanceValidations.id, valId));
    } else {
      await db.insert(attendanceValidations).values(valPayload);
    }
    await insertActivityLog(
      buildAuditEntry(actor, {
        action: isSuperAdmin ? "Validasi & Penilaian Industri oleh Super Admin" : taskRoleEdited ? "Validasi & Koreksi Peran Tugas Industri" : "Validasi & Penilaian Industri",
        module: "Validasi",
        recordId: att.id,
        beforeData: `Status: ${att.attendanceStatus} (${att.validationStatus}) \xB7 Peran: ${att.taskRole}`,
        afterData: `Status: ${input.finalAttendanceStatus} (${nextValidationStatus}) \xB7 Peran: ${effectiveTaskRole}${syncedDivision ? " (Divisi penempatan diperbarui)" : ""}${isSuperAdmin ? ` \xB7 Validator: ${formatSuperAdminValidatorName(actor.name)}` : ""}${cleanInterestNote ? ` \xB7 Kepentingan: ${cleanInterestNote}` : ""} \xB7 Skor rata-rata ${Math.round(
          (input.scores.sikap + input.scores.disiplin + input.scores.keterampilan + input.scores.inisiatif) / 4 * 10
        ) / 10}/5`,
        reason: storedNotes || "Validasi harian mentor tempat praktik",
        result: "Berhasil",
        approvalId: valId,
        isFlagged: isSuperAdmin ? true : void 0,
        flagLabel: isSuperAdmin ? "Validasi Super Admin" : void 0
      })
    );
    const feedbackParts = ["Validasi absensi dan evaluasi berhasil disimpan"];
    if (taskRoleEdited) feedbackParts.push(`peran bertugas dikoreksi ke "${effectiveTaskRole}"`);
    if (syncedDivision) feedbackParts.push("divisi penempatan siswa ikut diperbarui");
    return { ok: true, message: `${feedbackParts.join(" \xB7 ")}.` };
  } catch (error) {
    console.error("validateAttendanceAndEvaluateDb failed:", error);
    throw new Error("Gagal menyimpan validasi absensi.", { cause: error });
  }
}
async function validateAttendanceByTeacherDb(actor, input) {
  if (actor.role !== "guru" && actor.role !== "super_admin") {
    return {
      ok: false,
      message: "Hanya Guru Pembimbing atau Super Admin yang dapat melakukan validasi absensi tahap guru."
    };
  }
  try {
    const [existingVal] = await db.select().from(attendanceValidations).where(eq3(attendanceValidations.id, input.validationId)).limit(1);
    if (!existingVal) {
      return {
        ok: false,
        message: "Absensi harus divalidasi oleh Admin Tempat Praktik terlebih dahulu sebelum divalidasi oleh Guru Pembimbing."
      };
    }
    const [att] = await db.select().from(attendanceRecords).where(eq3(attendanceRecords.id, existingVal.attendanceId)).limit(1);
    if (!att) {
      return { ok: false, message: "Data absensi induk tidak ditemukan." };
    }
    const authCheck = await assertCanManageStudentRecord(actor, att.studentId, att.locationId);
    if (!authCheck.ok) return authCheck;
    const [tch] = await db.select().from(teachers).where(eq3(teachers.userId, actor.id)).limit(1);
    const isSuperAdmin = actor.role === "super_admin";
    const cleanNotes = (input.notes ?? "").trim();
    const cleanInterestNote = (input.interestNote ?? "").trim();
    const storedTeacherNotes = isSuperAdmin && cleanInterestNote ? formatAttendanceInterestNote(cleanNotes, cleanInterestNote) : cleanNotes;
    const storedTeacherValidatorName = isSuperAdmin ? formatSuperAdminValidatorName(tch?.name ?? actor.name) : tch?.name ?? actor.name;
    const verdict = input.verdict === "Ditolak" ? "Ditolak" : input.verdict === "Perlu Pembinaan" ? "Perlu Pembinaan" : "Valid";
    await db.update(attendanceValidations).set({
      teacherValidatorId: tch?.id ?? actor.id,
      teacherValidatorName: storedTeacherValidatorName,
      teacherVerdict: verdict,
      teacherNotes: storedTeacherNotes || null,
      teacherValidatedAt: nowIso()
    }).where(eq3(attendanceValidations.id, existingVal.id));
    const nextAttValStatus = verdict === "Ditolak" ? "Ditolak" : verdict === "Perlu Pembinaan" ? "Menunggu tindak lanjut guru" : att.validationStatus === "Menunggu tindak lanjut guru" ? "Valid" : att.validationStatus;
    if (nextAttValStatus !== att.validationStatus) {
      await db.update(attendanceRecords).set({ validationStatus: nextAttValStatus }).where(eq3(attendanceRecords.id, att.id));
    }
    await insertActivityLog(
      buildAuditEntry(actor, {
        action: isSuperAdmin ? `Validasi Absensi oleh Super Admin a.n. Guru (${verdict})` : `Validasi Absensi Guru (${verdict})`,
        module: "Guru",
        recordId: att.id,
        beforeData: `Validasi Industri: ${existingVal.checkInVerdict} \xB7 Guru: ${existingVal.teacherVerdict ?? "Belum"}`,
        afterData: `Validasi Guru: ${verdict} \xB7 Validator: ${storedTeacherValidatorName}${storedTeacherNotes ? ` \xB7 ${storedTeacherNotes}` : ""}`,
        reason: storedTeacherNotes || "Pengesahan absensi oleh Guru Pembimbing pasca validasi industri",
        result: "Berhasil",
        approvalId: existingVal.id,
        isFlagged: true,
        flagLabel: isSuperAdmin ? "Validasi Super Admin" : "Validasi Guru"
      })
    );
    return {
      ok: true,
      message: `Validasi Guru (${verdict}) berhasil disimpan untuk absensi tanggal ${att.date}.`
    };
  } catch (error) {
    console.error("validateAttendanceByTeacherDb failed:", error);
    throw new Error("Gagal menyimpan validasi absensi oleh Guru.", { cause: error });
  }
}
async function reviewCorrectionRequestDb(actor, correctionId, decision, note) {
  try {
    const [corr] = await db.select().from(attendanceCorrections).where(eq3(attendanceCorrections.id, correctionId)).limit(1);
    if (!corr) return { ok: false, message: "Permintaan koreksi tidak ditemukan." };
    const [rec] = await db.select().from(attendanceRecords).where(eq3(attendanceRecords.id, corr.attendanceId)).limit(1);
    if (!rec) return { ok: false, message: "Record absensi terkait tidak ditemukan." };
    await db.update(attendanceCorrections).set({
      status: decision,
      reviewedByUserId: actor.id,
      reviewedAt: nowIso(),
      reviewNote: note.trim() || null
    }).where(eq3(attendanceCorrections.id, correctionId));
    if (decision === "Approved") {
      await db.update(attendanceRecords).set({
        checkInTime: corr.proposedChange.checkInTime,
        checkOutTime: corr.proposedChange.checkOutTime,
        attendanceStatus: corr.proposedChange.attendanceStatus,
        validationStatus: actor.role === "super_admin" || actor.role === "guru" ? "Absen dikoreksi oleh admin" : "Absen diperbaiki",
        incompleteWarning: false
      }).where(eq3(attendanceRecords.id, rec.id));
    }
    await insertActivityLog(
      buildAuditEntry(actor, {
        action: `${decision === "Approved" ? "Setujui" : "Tolak"} Koreksi Absensi`,
        module: "Absensi",
        recordId: rec.id,
        beforeData: `In: ${rec.checkInTime ?? "-"}, Out: ${rec.checkOutTime ?? "-"}, Status: ${rec.attendanceStatus}`,
        afterData: decision === "Approved" ? `In: ${corr.proposedChange.checkInTime ?? "-"}, Out: ${corr.proposedChange.checkOutTime ?? "-"}, Status: ${corr.proposedChange.attendanceStatus}` : "Ditolak (data tetap seperti semula)",
        reason: note.trim() || corr.reason,
        result: "Berhasil",
        approvalId: correctionId
      })
    );
    return {
      ok: true,
      message: decision === "Approved" ? "Koreksi absensi disetujui dan riwayat audit tercatat." : "Permintaan koreksi ditolak."
    };
  } catch (error) {
    console.error("reviewCorrectionRequestDb failed:", error);
    throw new Error("Gagal memverifikasi koreksi absensi.", { cause: error });
  }
}
async function updateWarningStatusDb(actor, input) {
  try {
    const [wrn] = await db.select().from(warnings).where(eq3(warnings.id, input.warningId)).limit(1);
    if (!wrn) return { ok: false, message: "Warning tidak ditemukan." };
    if (!canTransitionWarningStatus(wrn.status, input.nextStatus)) {
      return {
        ok: false,
        message: `Transisi status dari ${wrn.status} ke ${input.nextStatus} tidak diizinkan oleh alur.`
      };
    }
    await db.update(warnings).set({
      status: input.nextStatus,
      followUpNotes: input.followUpNotes.trim() || wrn.followUpNotes,
      updatedAt: nowIso()
    }).where(eq3(warnings.id, input.warningId));
    await insertActivityLog(
      buildAuditEntry(actor, {
        action: `Update Warning (${input.nextStatus})`,
        module: "Warning",
        recordId: wrn.id,
        beforeData: `Status: ${wrn.status}`,
        afterData: `Status: ${input.nextStatus}`,
        reason: input.followUpNotes.trim() || "Tindak lanjut guru/admin",
        result: "Berhasil"
      })
    );
    return { ok: true, message: `Status warning diperbarui menjadi ${input.nextStatus}.` };
  } catch (error) {
    console.error("updateWarningStatusDb failed:", error);
    throw new Error("Gagal memperbarui status warning.", { cause: error });
  }
}
async function respondToWarningDb(actor, warningId, responseText) {
  try {
    if (!responseText.trim()) {
      return { ok: false, message: "Tanggapan siswa wajib diisi." };
    }
    const [wrn] = await db.select().from(warnings).where(eq3(warnings.id, warningId)).limit(1);
    if (!wrn) return { ok: false, message: "Warning tidak ditemukan." };
    const stuCheck = await resolveActorStudent(actor, wrn.studentId);
    if (stuCheck === "FORBIDDEN") {
      return { ok: false, message: "Tidak diizinkan menanggapi warning siswa lain." };
    }
    await db.update(warnings).set({
      studentResponse: responseText.trim(),
      status: wrn.status === "Waiting Response" ? "In Progress" : wrn.status,
      updatedAt: nowIso()
    }).where(eq3(warnings.id, warningId));
    await insertActivityLog(
      buildAuditEntry(actor, {
        action: "Respons Siswa terhadap Warning",
        module: "Warning",
        recordId: warningId,
        beforeData: wrn.studentResponse,
        afterData: responseText.trim(),
        reason: "Klarifikasi & komitmen perbaikan siswa",
        result: "Berhasil"
      })
    );
    return { ok: true, message: "Tanggapan berhasil dikirim ke guru pembimbing." };
  } catch (error) {
    console.error("respondToWarningDb failed:", error);
    throw new Error("Gagal mengirim tanggapan warning.", { cause: error });
  }
}
async function createManualWarningDb(actor, input) {
  try {
    if (!input.title.trim() || !input.description.trim()) {
      return { ok: false, message: "Judul dan deskripsi masalah wajib diisi." };
    }
    const [student] = await db.select().from(students).where(eq3(students.id, input.studentId)).limit(1);
    const [placement] = await db.select().from(placements).where(and2(eq3(placements.studentId, input.studentId), eq3(placements.status, "Aktif"))).limit(1);
    if (!student || !placement) {
      return { ok: false, message: "Data siswa atau penempatan aktif tidak ditemukan." };
    }
    const wrnId = `wrn-${Date.now()}`;
    const ts = nowIso();
    await db.insert(warnings).values({
      id: wrnId,
      studentId: student.id,
      locationId: placement.locationId,
      teacherId: student.teacherId,
      priority: input.priority,
      category: input.category,
      title: input.title.trim(),
      description: input.description.trim(),
      source: "Manual",
      status: "New",
      followUpNotes: "",
      studentResponse: null,
      createdAt: ts,
      updatedAt: ts
    });
    await insertActivityLog(
      buildAuditEntry(actor, {
        action: "Buat Warning Manual",
        module: "Warning",
        recordId: wrnId,
        beforeData: null,
        afterData: `[${input.priority}] ${input.title.trim()}`,
        reason: input.description.trim(),
        result: "Berhasil"
      })
    );
    return { ok: true, message: "Warning baru berhasil dibuat." };
  } catch (error) {
    console.error("createManualWarningDb failed:", error);
    throw new Error("Gagal membuat warning manual.", { cause: error });
  }
}
async function unlockStudentJournalAttendanceDb(actor, input) {
  if (!["admin_industri", "guru", "super_admin"].includes(actor.role)) {
    return {
      ok: false,
      message: "Hanya Admin Tempat Praktik, Guru Pembimbing, atau Super Admin yang dapat membuka kunci absensi siswa."
    };
  }
  try {
    const authCheck = await assertCanManageStudentRecord(actor, input.studentId);
    if (!authCheck.ok) return authCheck;
    const [stu] = await db.select().from(students).where(eq3(students.id, input.studentId)).limit(1);
    if (!stu) {
      return { ok: false, message: "Data siswa tidak ditemukan." };
    }
    const usedCount = Math.max(0, Math.round(Number(stu.journalUnlockCount ?? 0)));
    if (usedCount >= MAX_JOURNAL_UNLOCK_COUNT) {
      return {
        ok: false,
        message: `Batas pembukaan kunci absensi untuk ${stu.name} sudah habis (maksimal ${MAX_JOURNAL_UNLOCK_COUNT}x terpakai). Siswa wajib melengkapi dan memvalidasi jurnal terlebih dahulu.`
      };
    }
    const today = getTodayIsoDate();
    if (stu.journalLockBypassDate && stu.journalLockBypassDate >= today && usedCount > 0) {
      return {
        ok: false,
        message: `Akses absensi ${stu.name} hari ini (${today}) sudah dibuka (${usedCount}/${MAX_JOURNAL_UNLOCK_COUNT}x).`
      };
    }
    const nextCount = usedCount + 1;
    const roleLabel = actor.role === "guru" ? "Guru Pembimbing" : actor.role === "admin_industri" ? "Admin Tempat Praktik" : "Super Admin";
    const unlockedByLabel = `${actor.name} (${roleLabel})`;
    await db.update(students).set({
      journalUnlockCount: nextCount,
      journalLockBypassDate: today,
      lastJournalUnlockBy: unlockedByLabel
    }).where(eq3(students.id, stu.id));
    await insertActivityLog(
      buildAuditEntry(actor, {
        action: `Buka Kunci Absensi Jurnal (${nextCount}/${MAX_JOURNAL_UNLOCK_COUNT}x)`,
        module: "Absensi",
        recordId: stu.id,
        beforeData: `Kuota terpakai: ${usedCount}/${MAX_JOURNAL_UNLOCK_COUNT} \xB7 Bypass tanggal: ${stu.journalLockBypassDate ?? "-"}`,
        afterData: `Kuota terpakai: ${nextCount}/${MAX_JOURNAL_UNLOCK_COUNT} \xB7 Dibuka untuk tanggal ${today} oleh ${unlockedByLabel}`,
        reason: input.reason?.trim() || "Pembukaan sementara kunci absensi akibat keterlambatan jurnal/validasi",
        result: "Berhasil",
        isFlagged: true,
        flagLabel: `Buka Kunci Absen (${nextCount}/${MAX_JOURNAL_UNLOCK_COUNT})`
      })
    );
    const remaining = MAX_JOURNAL_UNLOCK_COUNT - nextCount;
    return {
      ok: true,
      count: remaining,
      message: `Kunci absensi ${stu.name} dibuka untuk hari ini (${today}). Pemakaian ke-${nextCount} dari maksimal ${MAX_JOURNAL_UNLOCK_COUNT}x (sisa ${remaining}x).`
    };
  } catch (error) {
    console.error("unlockStudentJournalAttendanceDb failed:", error);
    throw new Error("Gagal membuka kunci absensi siswa.", { cause: error });
  }
}
async function runAutoWarningScanDb(actor) {
  try {
    const fullState = await loadScopedDatabaseState({
      ...actor,
      role: "super_admin"
    });
    const today = getTodayIsoDate();
    const approvedCorrectionAttIds = new Set(
      fullState.attendanceCorrections.filter((c) => c.status === "Approved").map((c) => c.attendanceId)
    );
    const missingCheckoutRows = fullState.attendanceRecords.filter(
      (a) => a.date < today && Boolean(a.checkInTime) && !a.checkOutTime && !approvedCorrectionAttIds.has(a.id) && (a.attendanceStatus === "Hadir" || a.attendanceStatus === "Terlambat" || a.attendanceStatus === "Tugas Luar")
    );
    if (missingCheckoutRows.length > 0) {
      const targetIds = missingCheckoutRows.map((a) => a.id);
      await db.update(attendanceRecords).set({
        attendanceStatus: "Alpa",
        incompleteWarning: true
      }).where(inArray2(attendanceRecords.id, targetIds));
      await insertActivityLog(
        buildAuditEntry(null, {
          action: `Otomatis Set Alpa Tanpa Absen Pulang (${targetIds.length} entri)`,
          module: "Absensi",
          recordId: targetIds.slice(0, 5).join(","),
          beforeData: missingCheckoutRows.slice(0, 5).map((a) => `${a.date} (${a.attendanceStatus})`).join("; "),
          afterData: `${targetIds.length} entri diubah menjadi Alpa`,
          reason: "Siswa tidak melakukan absen pulang hingga melewati batas hari (24:00)",
          result: "Berhasil",
          isFlagged: true,
          flagLabel: "Alpa Tidak Check-Out"
        })
      );
    }
    const updatedAttendance = fullState.attendanceRecords.map(
      (a) => missingCheckoutRows.some((m) => m.id === a.id) ? { ...a, attendanceStatus: "Alpa", incompleteWarning: true } : a
    );
    const detected = detectAutomaticWarnings({
      students: fullState.students,
      placements: fullState.placements,
      schedules: fullState.schedules,
      attendance: updatedAttendance,
      journals: fullState.dailyJournals,
      validations: fullState.attendanceValidations,
      existingWarnings: fullState.warnings,
      settings: fullState.settings,
      referenceDate: today
    });
    if (detected.length === 0 && missingCheckoutRows.length === 0) {
      return { ok: true, count: 0, message: "Tidak ada peringatan baru yang terdeteksi." };
    }
    const nowTs = nowIso();
    const created = detected.map((d, idx) => ({
      ...d,
      id: `wrn-auto-${Date.now()}-${idx}`,
      createdAt: nowTs,
      updatedAt: nowTs
    }));
    if (created.length > 0) {
      await db.insert(warnings).values(created);
      await insertActivityLog(
        buildAuditEntry(null, {
          action: "Pemindaian Warning Otomatis",
          module: "Warning",
          recordId: created.map((c) => c.id).join(","),
          beforeData: null,
          afterData: `${created.length} peringatan baru terdeteksi`,
          reason: "Evaluasi aturan kedisiplinan & kelengkapan absensi",
          result: "Berhasil"
        })
      );
    }
    return {
      ok: true,
      count: created.length,
      message: `${created.length} peringatan otomatis baru ditambahkan${missingCheckoutRows.length > 0 ? ` dan ${missingCheckoutRows.length} absen tanpa check-out ditetapkan sebagai Alpa` : ""}.`
    };
  } catch (error) {
    console.error("runAutoWarningScanDb failed:", error);
    throw new Error("Gagal menjalankan pemindaian warning otomatis.", { cause: error });
  }
}
async function executeDailyCronSweepDb(triggerSource) {
  await ensureSeededIfEmpty();
  const systemActor = {
    id: "usr-super",
    name: `Penjadwalan Otomatis (${triggerSource})`,
    email: "cron@smkhits.sch.id",
    phone: "-",
    passwordHash: "",
    role: "super_admin",
    status: "active",
    identityNumber: "CRON-SYSTEM",
    otpVerified: true,
    createdAt: getTodayIsoDate()
  };
  const res = await runAutoWarningScanDb(systemActor);
  const ranAtIso = nowIso();
  return {
    ...res,
    ranAtIso,
    triggerSource
  };
}
async function updateAttendanceRecordDb(actor, input) {
  try {
    const [rec] = await db.select().from(attendanceRecords).where(eq3(attendanceRecords.id, input.attendanceId)).limit(1);
    if (!rec) return { ok: false, message: "Data absensi tidak ditemukan." };
    const authCheck = await assertCanManageStudentRecord(actor, rec.studentId, rec.locationId);
    if (!authCheck.ok) return authCheck;
    const cleanDate = input.date?.trim() || rec.date;
    const cleanShift = input.shiftName?.trim() || rec.shiftName;
    const cleanTask = input.taskRole?.trim() || rec.taskRole;
    const cleanIn = input.checkInTime !== void 0 ? input.checkInTime?.trim() || null : rec.checkInTime;
    const cleanOut = input.checkOutTime !== void 0 ? input.checkOutTime?.trim() || null : rec.checkOutTime;
    const nextAttendanceStatus = input.attendanceStatus ?? rec.attendanceStatus;
    const nextValidationStatus = input.validationStatus ?? rec.validationStatus;
    await db.update(attendanceRecords).set({
      date: cleanDate,
      shiftName: cleanShift,
      taskRole: cleanTask,
      checkInTime: cleanIn,
      checkOutTime: cleanOut,
      attendanceStatus: nextAttendanceStatus,
      validationStatus: nextValidationStatus
    }).where(eq3(attendanceRecords.id, rec.id));
    await insertActivityLog(
      buildAuditEntry(actor, {
        action: "Edit Data Absensi",
        module: "Absensi",
        recordId: rec.id,
        beforeData: `${rec.date} \xB7 In: ${rec.checkInTime ?? "-"} \xB7 Out: ${rec.checkOutTime ?? "-"} \xB7 ${rec.attendanceStatus} (${rec.validationStatus})`,
        afterData: `${cleanDate} \xB7 In: ${cleanIn || "-"} \xB7 Out: ${cleanOut || "-"} \xB7 ${nextAttendanceStatus} (${nextValidationStatus})`,
        reason: input.reason?.trim() || "Koreksi administratif data absensi",
        result: "Berhasil",
        isFlagged: true,
        flagLabel: "Edit Absensi"
      })
    );
    return { ok: true, message: "Data absensi berhasil diperbarui." };
  } catch (error) {
    console.error("updateAttendanceRecordDb failed:", error);
    throw new Error("Gagal memperbarui data absensi.", { cause: error });
  }
}
async function deleteAttendanceRecordDb(actor, attendanceId, reason) {
  try {
    const [rec] = await db.select().from(attendanceRecords).where(eq3(attendanceRecords.id, attendanceId)).limit(1);
    if (!rec) return { ok: false, message: "Data absensi tidak ditemukan." };
    const authCheck = await assertCanManageStudentRecord(actor, rec.studentId, rec.locationId);
    if (!authCheck.ok) return authCheck;
    await db.delete(attendanceRecords).where(eq3(attendanceRecords.id, rec.id));
    await insertActivityLog(
      buildAuditEntry(actor, {
        action: "Hapus Data Absensi",
        module: "Absensi",
        recordId: rec.id,
        beforeData: `${rec.date} \xB7 In: ${rec.checkInTime ?? "-"} \xB7 Status: ${rec.attendanceStatus}`,
        afterData: "Dihapus permanen",
        reason: reason?.trim() || "Penghapusan entri absensi oleh pembimbing/admin",
        result: "Berhasil",
        isFlagged: true,
        flagLabel: "Hapus Absensi"
      })
    );
    return { ok: true, message: "Data absensi berhasil dihapus." };
  } catch (error) {
    console.error("deleteAttendanceRecordDb failed:", error);
    throw new Error("Gagal menghapus data absensi.", { cause: error });
  }
}
async function updateValidationScoreDb(actor, input) {
  try {
    const [val] = await db.select().from(attendanceValidations).where(eq3(attendanceValidations.id, input.validationId)).limit(1);
    if (!val) return { ok: false, message: "Data nilai/validasi absensi tidak ditemukan." };
    const [att] = await db.select().from(attendanceRecords).where(eq3(attendanceRecords.id, val.attendanceId)).limit(1);
    if (att) {
      const authCheck = await assertCanManageStudentRecord(actor, att.studentId, att.locationId);
      if (!authCheck.ok) return authCheck;
    } else if (actor.role !== "super_admin") {
      return { ok: false, message: "Data absensi induk tidak ditemukan." };
    }
    const clampScore = (n, fallback) => Math.min(5, Math.max(1, Math.round(Number(n ?? fallback) || fallback)));
    const nextScores = {
      sikap: clampScore(input.scores?.sikap, val.scores.sikap),
      disiplin: clampScore(input.scores?.disiplin, val.scores.disiplin),
      keterampilan: clampScore(input.scores?.keterampilan, val.scores.keterampilan),
      inisiatif: clampScore(input.scores?.inisiatif, val.scores.inisiatif)
    };
    const nextInVerdict = input.checkInVerdict ?? val.checkInVerdict;
    const nextOutVerdict = input.checkOutVerdict ?? val.checkOutVerdict;
    const nextFinalAtt = input.finalAttendanceStatus ?? val.finalAttendanceStatus;
    const nextAlign = input.activityAlignment ?? val.activityAlignment;
    const nextFollowUp = input.followUpFlag ?? val.followUpFlag;
    const nextNotes = input.notes !== void 0 ? input.notes.trim() : val.notes;
    await db.update(attendanceValidations).set({
      checkInVerdict: nextInVerdict,
      checkOutVerdict: nextOutVerdict,
      finalAttendanceStatus: nextFinalAtt,
      activityAlignment: nextAlign,
      scores: nextScores,
      notes: nextNotes,
      followUpFlag: nextFollowUp,
      validatedAt: nowIso()
    }).where(eq3(attendanceValidations.id, val.id));
    if (att) {
      const nextValidationStatus = nextInVerdict === "Tidak Valid" ? "Ditolak" : nextInVerdict === "Perlu Klarifikasi" ? "Menunggu tindak lanjut guru" : "Valid";
      await db.update(attendanceRecords).set({
        attendanceStatus: nextFinalAtt,
        validationStatus: nextValidationStatus
      }).where(eq3(attendanceRecords.id, att.id));
    }
    await insertActivityLog(
      buildAuditEntry(actor, {
        action: "Edit Penilaian Kompetensi",
        module: "Validasi",
        recordId: val.id,
        beforeData: `Sikap:${val.scores.sikap} Disiplin:${val.scores.disiplin} Keterampilan:${val.scores.keterampilan} Inisiatif:${val.scores.inisiatif}`,
        afterData: `Sikap:${nextScores.sikap} Disiplin:${nextScores.disiplin} Keterampilan:${nextScores.keterampilan} Inisiatif:${nextScores.inisiatif}`,
        reason: input.reason?.trim() || "Perubahan nilai kompetensi oleh pembimbing/admin",
        result: "Berhasil",
        isFlagged: true,
        flagLabel: "Edit Nilai"
      })
    );
    return { ok: true, message: "Data penilaian kompetensi berhasil diperbarui." };
  } catch (error) {
    console.error("updateValidationScoreDb failed:", error);
    throw new Error("Gagal memperbarui data penilaian.", { cause: error });
  }
}
async function deleteValidationScoreDb(actor, validationId, reason) {
  try {
    const [val] = await db.select().from(attendanceValidations).where(eq3(attendanceValidations.id, validationId)).limit(1);
    if (!val) return { ok: false, message: "Data penilaian tidak ditemukan." };
    const [att] = await db.select().from(attendanceRecords).where(eq3(attendanceRecords.id, val.attendanceId)).limit(1);
    if (att) {
      const authCheck = await assertCanManageStudentRecord(actor, att.studentId, att.locationId);
      if (!authCheck.ok) return authCheck;
    } else if (actor.role !== "super_admin") {
      return { ok: false, message: "Data absensi induk tidak ditemukan." };
    }
    await db.delete(attendanceValidations).where(eq3(attendanceValidations.id, val.id));
    if (att) {
      await db.update(attendanceRecords).set({ validationStatus: "Menunggu validasi" }).where(eq3(attendanceRecords.id, att.id));
    }
    await insertActivityLog(
      buildAuditEntry(actor, {
        action: "Hapus Penilaian Kompetensi",
        module: "Validasi",
        recordId: val.id,
        beforeData: `Attendance: ${val.attendanceId} \xB7 Sikap:${val.scores.sikap}`,
        afterData: "Dihapus (status absen kembali Menunggu validasi)",
        reason: reason?.trim() || "Penghapusan penilaian kompetensi",
        result: "Berhasil",
        isFlagged: true,
        flagLabel: "Hapus Nilai"
      })
    );
    return { ok: true, message: "Data penilaian berhasil dihapus." };
  } catch (error) {
    console.error("deleteValidationScoreDb failed:", error);
    throw new Error("Gagal menghapus data penilaian.", { cause: error });
  }
}
async function manageAttendanceAndValidationDb(actor, input) {
  try {
    if (!["admin_industri", "guru", "super_admin"].includes(actor.role)) {
      return {
        ok: false,
        message: "Hanya Admin Tempat Praktik, Guru Pembimbing, atau Super Admin yang dapat mengelola absensi."
      };
    }
    const cleanDate = String(input.date ?? "").trim();
    if (!input.studentId || !/^\d{4}-\d{2}-\d{2}$/.test(cleanDate)) {
      return { ok: false, message: "Siswa dan tanggal absensi (YYYY-MM-DD) wajib valid." };
    }
    const [stu] = await db.select().from(students).where(eq3(students.id, input.studentId)).limit(1);
    if (!stu) return { ok: false, message: "Data siswa tidak ditemukan." };
    const stuPlacements = await db.select().from(placements).where(eq3(placements.studentId, input.studentId));
    const activePlacement = stuPlacements.find((p) => p.status === "Aktif") ?? stuPlacements.find((p) => p.status === "Menunggu Validasi Admin") ?? stuPlacements[0];
    let existingAtt;
    if (input.attendanceId) {
      const rows = await db.select().from(attendanceRecords).where(eq3(attendanceRecords.id, input.attendanceId)).limit(1);
      existingAtt = rows[0];
    }
    if (!existingAtt) {
      const rows = await db.select().from(attendanceRecords).where(
        and2(
          eq3(attendanceRecords.studentId, input.studentId),
          eq3(attendanceRecords.date, cleanDate)
        )
      ).limit(1);
      existingAtt = rows[0];
    }
    const targetLocationId = existingAtt?.locationId ?? activePlacement?.locationId;
    const authCheck = await assertCanManageStudentRecord(actor, input.studentId, targetLocationId);
    if (!authCheck.ok) return authCheck;
    if (!existingAtt && !activePlacement) {
      return {
        ok: false,
        message: "Siswa belum memiliki penempatan praktik untuk membuat catatan absensi baru."
      };
    }
    const [schedule] = await db.select().from(schedules).where(and2(eq3(schedules.studentId, input.studentId), eq3(schedules.date, cleanDate))).limit(1);
    const normTime = (raw) => {
      if (raw === null || raw === void 0) return null;
      const trimmed = String(raw).trim();
      if (!trimmed) return null;
      const normalized = normalizeHHmmInput(trimmed);
      return /^\d{2}:\d{2}$/.test(normalized) ? normalized : null;
    };
    const nextCheckIn = input.checkInTime !== void 0 ? normTime(input.checkInTime) : existingAtt?.checkInTime ?? null;
    const nextCheckOut = input.checkOutTime !== void 0 ? normTime(input.checkOutTime) : existingAtt?.checkOutTime ?? null;
    if (input.checkInTime && String(input.checkInTime).trim() !== "" && nextCheckIn === null) {
      return { ok: false, message: "Format jam masuk tidak valid (gunakan HH:mm)." };
    }
    if (input.checkOutTime && String(input.checkOutTime).trim() !== "" && nextCheckOut === null) {
      return { ok: false, message: "Format jam pulang tidak valid (gunakan HH:mm)." };
    }
    const nextShiftName = String(input.shiftName ?? "").trim() || existingAtt?.shiftName || schedule?.shiftName || activePlacement?.shiftName || "Shift Praktik";
    const nextTaskRole = String(input.taskRole ?? "").trim() || existingAtt?.taskRole || schedule?.taskRole || activePlacement?.assignedDivision || "Operasional Hospitality";
    const nextNotes = String(input.notes ?? "").trim();
    const nextAttendanceStatus = input.attendanceStatus;
    let nextValidationStatus = input.validationStatus ?? existingAtt?.validationStatus ?? "Menunggu validasi";
    const canAdminValidate = Boolean(input.applyAdminValidation) && (actor.role === "admin_industri" || actor.role === "super_admin");
    const canTeacherValidate = Boolean(input.applyTeacherValidation) && (actor.role === "guru" || actor.role === "super_admin");
    if (canAdminValidate && input.adminVerdict) {
      nextValidationStatus = input.adminVerdict === "Tidak Valid" ? "Ditolak" : input.adminVerdict === "Perlu Klarifikasi" ? "Menunggu tindak lanjut guru" : "Valid";
    }
    if (canTeacherValidate && input.teacherVerdict) {
      if (input.teacherVerdict === "Ditolak") {
        nextValidationStatus = "Ditolak";
      } else if (input.teacherVerdict === "Perlu Pembinaan") {
        nextValidationStatus = "Menunggu tindak lanjut guru";
      } else if (nextValidationStatus === "Menunggu validasi" || nextValidationStatus === "Menunggu tindak lanjut guru") {
        nextValidationStatus = "Valid";
      }
    }
    const attId = existingAtt?.id ?? `att-${input.studentId}-${cleanDate}-${Math.floor(Math.random() * 1e3)}`;
    const isExternalTask = nextAttendanceStatus === "Tugas Luar";
    if (existingAtt) {
      await db.update(attendanceRecords).set({
        shiftName: nextShiftName,
        taskRole: nextTaskRole,
        checkInTime: nextCheckIn,
        checkOutTime: nextCheckOut,
        attendanceStatus: nextAttendanceStatus,
        validationStatus: nextValidationStatus,
        overtimeNote: nextNotes || existingAtt.overtimeNote
      }).where(eq3(attendanceRecords.id, existingAtt.id));
    } else {
      await db.insert(attendanceRecords).values({
        id: attId,
        studentId: input.studentId,
        placementId: activePlacement.id,
        locationId: activePlacement.locationId,
        date: cleanDate,
        shiftName: nextShiftName,
        taskRole: nextTaskRole,
        attendanceType: isExternalTask ? "tugas_luar" : "praktek_ditempat",
        externalTaskDetail: isExternalTask && nextNotes ? nextNotes : null,
        checkInTime: nextCheckIn,
        checkOutTime: nextCheckOut,
        checkOutStatus: nextCheckOut ? isExternalTask ? "Tugas Luar" : "Tepat Waktu" : null,
        overtimeConfirmed: false,
        overtimeMinutes: null,
        overtimeNote: nextNotes || null,
        checkInLat: null,
        checkInLng: null,
        checkInAccuracyMeters: null,
        distanceMeters: null,
        deviceInfo: `Input Manual (${actor.role})`,
        qrVerified: false,
        photoProofName: null,
        attendanceStatus: nextAttendanceStatus,
        validationStatus: nextValidationStatus,
        incompleteWarning: false
      });
    }
    if (canAdminValidate || canTeacherValidate) {
      const [existingVal] = await db.select().from(attendanceValidations).where(eq3(attendanceValidations.attendanceId, attId)).limit(1);
      const [padm] = actor.role === "admin_industri" ? await db.select().from(practiceAdmins).where(eq3(practiceAdmins.userId, actor.id)).limit(1) : [];
      const [tch] = actor.role === "guru" ? await db.select().from(teachers).where(eq3(teachers.userId, actor.id)).limit(1) : [];
      const safeScores = input.scores ?? existingVal?.scores ?? {
        sikap: 4,
        disiplin: 4,
        keterampilan: 4,
        inisiatif: 4
      };
      const cleanAdminNotes = (input.adminNotes ?? nextNotes ?? existingVal?.notes ?? "").trim();
      const cleanTeacherNotes = (input.teacherNotes ?? nextNotes ?? existingVal?.teacherNotes ?? "").trim();
      const nextValPayload = {
        id: existingVal?.id ?? `val-${Date.now()}-${Math.floor(Math.random() * 1e3)}`,
        attendanceId: attId,
        validatorId: canAdminValidate ? padm?.id ?? actor.id : existingVal?.validatorId ?? "pending-admin",
        checkInVerdict: canAdminValidate ? input.adminVerdict ?? existingVal?.checkInVerdict ?? "Valid" : existingVal?.checkInVerdict ?? "Valid",
        checkOutVerdict: canAdminValidate ? input.adminCheckOutVerdict ?? (nextCheckOut ? "Valid" : "Belum") : existingVal?.checkOutVerdict ?? (nextCheckOut ? "Valid" : "Belum"),
        finalAttendanceStatus: nextAttendanceStatus,
        activityAlignment: existingVal?.activityAlignment ?? "Sesuai",
        scores: safeScores,
        notes: canAdminValidate ? cleanAdminNotes : existingVal?.notes ?? cleanAdminNotes,
        followUpFlag: input.adminVerdict === "Tidak Valid" || input.teacherVerdict === "Ditolak" ? "Perlu perhatian" : input.adminVerdict === "Perlu Klarifikasi" || input.teacherVerdict === "Perlu Pembinaan" ? "Perlu bimbingan" : "Aman",
        validatedAt: canAdminValidate ? nowIso() : existingVal?.validatedAt ?? nowIso(),
        teacherValidatorId: canTeacherValidate ? tch?.id ?? actor.id : existingVal?.teacherValidatorId ?? null,
        teacherValidatorName: canTeacherValidate ? tch?.name ?? actor.name : existingVal?.teacherValidatorName ?? null,
        teacherVerdict: canTeacherValidate ? input.teacherVerdict ?? existingVal?.teacherVerdict ?? "Valid" : existingVal?.teacherVerdict ?? null,
        teacherNotes: canTeacherValidate ? cleanTeacherNotes || null : existingVal?.teacherNotes ?? null,
        teacherValidatedAt: canTeacherValidate ? nowIso() : existingVal?.teacherValidatedAt ?? null
      };
      if (existingVal) {
        await db.update(attendanceValidations).set(nextValPayload).where(eq3(attendanceValidations.id, existingVal.id));
      } else {
        await db.insert(attendanceValidations).values(nextValPayload);
      }
    }
    await insertActivityLog(
      buildAuditEntry(actor, {
        action: existingAtt ? `Edit & Validasi Absensi (${stu.name})` : `Input & Validasi Absensi (${stu.name})`,
        module: "Absensi",
        recordId: attId,
        beforeData: existingAtt ? `${existingAtt.date} \xB7 ${existingAtt.checkInTime ?? "-"}\u2013${existingAtt.checkOutTime ?? "-"} \xB7 ${existingAtt.attendanceStatus} (${existingAtt.validationStatus})` : `Belum ada catatan absen pada ${cleanDate}`,
        afterData: `${cleanDate} \xB7 ${nextCheckIn ?? "-"}\u2013${nextCheckOut ?? "-"} \xB7 ${nextAttendanceStatus} (${nextValidationStatus})${canAdminValidate ? ` \xB7 Admin:${input.adminVerdict ?? "Valid"}` : ""}${canTeacherValidate ? ` \xB7 Guru:${input.teacherVerdict ?? "Valid"}` : ""}`,
        reason: nextNotes || input.adminNotes || input.teacherNotes || "Pengelolaan absensi dari Matriks Shift & Kehadiran",
        result: "Berhasil",
        isFlagged: true,
        flagLabel: "Edit & Validasi Matriks"
      })
    );
    return {
      ok: true,
      message: `Data absensi ${stu.name} tanggal ${cleanDate} (${nextAttendanceStatus} \xB7 ${nextValidationStatus}) berhasil disimpan.`
    };
  } catch (error) {
    console.error("manageAttendanceAndValidationDb failed:", error);
    throw new Error("Gagal menyimpan data absensi & validasi.", { cause: error });
  }
}
var init_attendance = __esm({
  "src/db/mutations/attendance.ts"() {
    init_seedData();
    init_rules();
    init_db();
    init_repository();
    init_schema();
    init_shared();
  }
});

// src/db/mutations/journals.ts
import { and as and3, eq as eq4, inArray as inArray3 } from "drizzle-orm";
async function saveDailyJournalDb(actor, input) {
  try {
    if (!input.competency.trim() || !input.activities.trim() || !input.outcomes.trim()) {
      return {
        ok: false,
        message: "Kompetensi, deskripsi kegiatan, dan hasil pembelajaran wajib diisi."
      };
    }
    const urlCheck = sanitizeExternalHttpUrl(input.evidenceUrl);
    if (!urlCheck.valid) {
      return {
        ok: false,
        message: urlCheck.error || "Link bukti foto Drive / media sosial tidak valid."
      };
    }
    const stuCheck = await resolveActorStudent(actor, input.studentId);
    if (stuCheck === "FORBIDDEN") {
      return { ok: false, message: "Tidak diizinkan mengubah jurnal siswa lain." };
    }
    if (!stuCheck) {
      return { ok: false, message: "Data siswa tidak ditemukan." };
    }
    if (actor.role === "siswa") {
      const cvStatus = evaluateStudentCvCompleteness(stuCheck, actor);
      if (!cvStatus.complete) {
        const missingLabels = cvStatus.missingFields.map((f) => f.label).join(", ");
        return {
          ok: false,
          message: `Akses jurnal diblokir hingga Foto Profil dan seluruh identitas wajib dilengkapi (${cvStatus.filledCount}/${cvStatus.totalRequired}). Belum diisi: ${missingLabels}.`
        };
      }
    }
    const [placement] = await db.select().from(placements).where(and3(eq4(placements.studentId, input.studentId), eq4(placements.status, "Aktif"))).limit(1);
    if (!placement) return { ok: false, message: "Penempatan aktif tidak ditemukan." };
    const periodStartDate = (input.periodStartDate || input.date || getTodayIsoDate()).trim();
    const periodEndDate = (input.periodEndDate || addDaysIso(periodStartDate, 4)).trim();
    const [matchingAtt] = await db.select().from(attendanceRecords).where(
      and3(
        eq4(attendanceRecords.studentId, input.studentId),
        eq4(attendanceRecords.date, periodStartDate)
      )
    ).limit(1);
    const attendanceMismatch = matchingAtt ? matchingAtt.validationStatus !== "Valid" || Boolean(matchingAtt.incompleteWarning) : false;
    const journalId = input.id || `jrn-${Date.now()}`;
    const [existing] = await db.select().from(dailyJournals).where(eq4(dailyJournals.id, journalId)).limit(1);
    if (existing) {
      if (existing.studentId !== input.studentId) {
        return { ok: false, message: "Data jurnal tidak sesuai dengan akun siswa." };
      }
      if (actor.role === "siswa" && !canStudentEditJournal(existing.status)) {
        return {
          ok: false,
          message: "Jurnal sudah divalidasi atau diberi penilaian oleh pembimbing sehingga tidak dapat diubah lagi oleh siswa."
        };
      }
    }
    let targetPlacementId = existing?.placementId ?? placement.id;
    let targetLocationId = existing?.locationId ?? placement.locationId;
    let targetShiftName = existing?.shiftName ?? placement.shiftName;
    if (!existing && actor.role === "siswa") {
      const [stuAttRows, stuJournalRows, stuLeaveRows, allLocRows, stuPlacements, stuScheduleRows] = await Promise.all([
        db.select().from(attendanceRecords).where(eq4(attendanceRecords.studentId, input.studentId)),
        db.select().from(dailyJournals).where(eq4(dailyJournals.studentId, input.studentId)),
        db.select().from(leaveRequests).where(eq4(leaveRequests.studentId, input.studentId)),
        db.select({ id: practiceLocations.id, name: practiceLocations.name }).from(practiceLocations),
        db.select().from(placements).where(eq4(placements.studentId, input.studentId)),
        db.select().from(schedules).where(eq4(schedules.studentId, input.studentId))
      ]);
      const stuJournalIds = stuJournalRows.map((j) => j.id);
      const stuReviewRows = stuJournalIds.length > 0 ? await db.select().from(journalReviews).where(inArray3(journalReviews.journalId, stuJournalIds)) : [];
      const cycleState = evaluateStudentJournalAndLockoutState({
        studentId: input.studentId,
        today: getTodayIsoDate(),
        attendanceRecords: stuAttRows.map((a) => ({
          ...a,
          attendanceType: a.attendanceType ?? "praktek_ditempat",
          checkOutStatus: a.checkOutStatus ?? null,
          attendanceStatus: a.attendanceStatus,
          validationStatus: a.validationStatus
        })),
        dailyJournals: stuJournalRows.map((j) => ({
          ...j,
          periodStartDate: j.periodStartDate ?? j.date,
          periodEndDate: j.periodEndDate ?? void 0,
          status: j.status,
          studentRevisionNote: j.studentRevisionNote ?? void 0
        })),
        journalReviews: stuReviewRows.map((r) => ({
          ...r,
          reviewerRole: r.reviewerRole,
          followUpInstruction: r.followUpInstruction ?? void 0,
          starNote: r.starNote ?? void 0,
          verdict: r.verdict
        })),
        leaveRequests: stuLeaveRows.map((l) => ({
          ...l,
          kind: l.kind,
          letterType: l.letterType,
          status: l.status
        })),
        practiceSchedules: stuScheduleRows.map((s) => ({
          studentId: s.studentId,
          date: s.date,
          isHoliday: s.isHoliday,
          placementId: s.placementId
        })),
        placements: stuPlacements.map((p) => ({
          id: p.id,
          locationId: p.locationId
        })),
        student: {
          journalUnlockCount: stuCheck.journalUnlockCount ?? 0,
          journalLockBypassDate: stuCheck.journalLockBypassDate ?? null,
          lastJournalUnlockBy: stuCheck.lastJournalUnlockBy ?? null
        },
        currentLocationId: placement.locationId,
        practiceLocations: allLocRows
      });
      if (!cycleState.canCreateNewJournal) {
        return {
          ok: false,
          message: cycleState.practiceDaysCount === 0 ? "Jurnal dapat diisi 5 hari setelah absensi pertama kali (libur tidak dihitung)." : `Jurnal diisi setiap 5 hari sejak absensi pertama kali (termasuk izin, sakit, alpa, tugas luar; dikecualikan jadwal libur). Saat ini tercatat ${cycleState.practiceDaysCount} hari \u2014 butuh ${cycleState.daysUntilNextCycle} hari lagi.`
        };
      }
      if (cycleState.previousLocationJournalPending && cycleState.previousLocationId) {
        targetLocationId = cycleState.previousLocationId;
        const prevPlc = stuPlacements.find((p) => p.locationId === cycleState.previousLocationId);
        if (prevPlc) {
          targetPlacementId = prevPlc.id;
          targetShiftName = prevPlc.shiftName;
        }
      }
    }
    const nextStatus = input.submit ? "Submitted" : "Draft";
    const payload = {
      id: journalId,
      studentId: input.studentId,
      placementId: targetPlacementId,
      locationId: targetLocationId,
      date: periodStartDate,
      periodStartDate,
      periodEndDate,
      shiftName: targetShiftName,
      startTime: "-",
      endTime: "5 Hari",
      competency: input.competency.trim(),
      activities: input.activities.trim(),
      outcomes: input.outcomes.trim(),
      obstacles: input.obstacles.trim() || "-",
      solutions: input.solutions.trim() || "-",
      reflection: input.reflection.trim() || "-",
      documentationName: input.documentationName,
      evidenceUrl: urlCheck.normalized,
      status: nextStatus,
      attendanceMismatch,
      studentRevisionNote: input.revisionNote ?? null,
      updatedAt: nowIso()
    };
    if (existing) {
      await db.update(dailyJournals).set(payload).where(eq4(dailyJournals.id, journalId));
    } else {
      await db.insert(dailyJournals).values(payload);
    }
    await insertActivityLog(
      buildAuditEntry(actor, {
        action: existing ? input.submit ? "Revisi & Kirim Jurnal 5 Hari" : "Perbarui Draft Jurnal 5 Hari" : input.submit ? "Kirim Jurnal Periode 5 Hari" : "Simpan Draft Jurnal 5 Hari",
        module: "Jurnal",
        recordId: journalId,
        beforeData: existing ? `${existing.date} \xB7 ${existing.competency} (${existing.status})` : null,
        afterData: `${periodStartDate} s.d. ${periodEndDate} \xB7 ${input.competency.trim()} (${nextStatus})${urlCheck.normalized ? " \xB7 Link Bukti" : ""}`,
        reason: input.revisionNote || "Dokumentasi kegiatan praktik periode 5 hari",
        result: "Berhasil",
        isFlagged: Boolean(existing),
        flagLabel: existing ? "Revisi Jurnal" : void 0
      })
    );
    if (input.submit) {
      const sup = await resolveStudentSupervisorsForReminder(input.studentId, placement);
      const contactReminder = buildNamedSupervisorReminder({
        actionLabel: `mengirim jurnal periode 5 hari (${periodStartDate} s.d. ${periodEndDate})`,
        studentName: sup.studentName,
        adminName: sup.adminName,
        teacherName: sup.teacherName
      });
      return {
        ok: true,
        contactReminder,
        message: `Jurnal periode ${periodStartDate} s.d. ${periodEndDate} berhasil dikirim. ${contactReminder.message}`
      };
    }
    return {
      ok: true,
      message: `Draft jurnal periode ${periodStartDate} s.d. ${periodEndDate} berhasil disimpan.`
    };
  } catch (error) {
    console.error("saveDailyJournalDb failed:", error);
    throw new Error("Gagal menyimpan jurnal harian.", { cause: error });
  }
}
async function reviewJournalDb(actor, input) {
  try {
    if (!input.comment.trim()) {
      return { ok: false, message: "Komentar review wajib diisi." };
    }
    const isSuperAdmin = actor.role === "super_admin";
    const cleanInterestNote = (input.interestNote ?? "").trim();
    if (isSuperAdmin && cleanInterestNote.length < 5) {
      return {
        ok: false,
        message: "Catatan kepentingan Super Admin wajib diisi minimal 5 karakter agar tercatat di status cetak/rekap jurnal."
      };
    }
    const [journal] = await db.select().from(dailyJournals).where(eq4(dailyJournals.id, input.journalId)).limit(1);
    if (!journal) return { ok: false, message: "Jurnal tidak ditemukan." };
    const authCheck = await assertCanManageStudentRecord(
      actor,
      journal.studentId,
      journal.locationId
    );
    if (!authCheck.ok) return authCheck;
    const existingReviews = await db.select().from(journalReviews).where(eq4(journalReviews.journalId, journal.id));
    const effectiveRole = isSuperAdmin ? input.validateAsRole === "admin_industri" ? "admin_industri" : "guru" : actor.role === "guru" ? "guru" : "admin_industri";
    const alreadyAdminValidated = hasAdminValidatedJournal(
      {
        ...journal,
        status: journal.status,
        studentRevisionNote: journal.studentRevisionNote ?? void 0
      },
      existingReviews.map((r) => ({
        ...r,
        reviewerRole: r.reviewerRole,
        followUpInstruction: r.followUpInstruction ?? void 0,
        starNote: r.starNote ?? void 0,
        verdict: r.verdict
      }))
    );
    if (effectiveRole === "guru" && !alreadyAdminValidated) {
      return {
        ok: false,
        message: isSuperAdmin ? 'Jurnal belum divalidasi Tahap 1 (Admin Tempat Praktik). Pilih peran validasi "Admin Tempat Praktik" terlebih dahulu atau tunggu validasi industri.' : "Jurnal harus divalidasi oleh Admin Tempat Praktik terlebih dahulu sebelum divalidasi oleh Guru Pembimbing."
      };
    }
    const rawStars = Number(input.starRating ?? 5);
    const starRating = Number.isFinite(rawStars) ? Math.min(5, Math.max(1, Math.round(rawStars))) : 5;
    const starNote = input.starNote?.trim() || null;
    const isTeacher = effectiveRole === "guru";
    const nextStatus = input.verdict === "Revision Required" ? "Revision Required" : input.verdict === "Completed" ? "Completed" : isTeacher ? "Reviewed by Teacher" : "Reviewed by Admin";
    const storedReviewerName = isSuperAdmin ? formatSuperAdminValidatorName(actor.name) : actor.name;
    const storedComment = isSuperAdmin ? formatSuperAdminInterestNote(input.comment.trim(), cleanInterestNote) : input.comment.trim();
    await db.update(dailyJournals).set({ status: nextStatus, updatedAt: nowIso() }).where(eq4(dailyJournals.id, journal.id));
    await db.insert(journalReviews).values({
      id: `jrev-${Date.now()}`,
      journalId: journal.id,
      reviewerUserId: actor.id,
      reviewerRole: effectiveRole,
      reviewerName: storedReviewerName,
      comment: storedComment,
      followUpInstruction: input.followUpInstruction?.trim() || null,
      starRating,
      starNote,
      verdict: input.verdict,
      createdAt: nowIso()
    });
    await insertActivityLog(
      buildAuditEntry(actor, {
        action: isSuperAdmin ? `Validasi Jurnal oleh Super Admin a.n. ${isTeacher ? "Guru" : "Admin Industri"} (${nextStatus} \xB7 ${starRating}\u2605)` : `Review Jurnal (${nextStatus} \xB7 ${starRating}\u2605)`,
        module: isTeacher ? "Guru" : "Jurnal",
        recordId: journal.id,
        beforeData: `Status: ${journal.status}`,
        afterData: `Status: ${nextStatus} \xB7 Validator: ${storedReviewerName} \xB7 Bintang: ${starRating}/5${starNote ? ` (${starNote})` : ""}${isSuperAdmin ? ` \xB7 Kepentingan: ${cleanInterestNote}` : ""}`,
        reason: isSuperAdmin ? `Kepentingan: ${cleanInterestNote} | ${input.comment.trim()}` : input.comment.trim(),
        result: "Berhasil",
        isFlagged: isSuperAdmin ? true : void 0,
        flagLabel: isSuperAdmin ? "Validasi Super Admin" : void 0
      })
    );
    return {
      ok: true,
      message: isSuperAdmin ? `Validasi Super Admin a.n. ${isTeacher ? "Guru Pembimbing" : "Admin Industri"} (${starRating}\u2605) beserta catatan kepentingan berhasil disimpan.` : `Review & tanda bintang (${starRating}\u2605) tersimpan.`
    };
  } catch (error) {
    console.error("reviewJournalDb failed:", error);
    throw new Error("Gagal menyimpan review jurnal.", { cause: error });
  }
}
async function updateDailyJournalRecordDb(actor, input) {
  try {
    const [jrn] = await db.select().from(dailyJournals).where(eq4(dailyJournals.id, input.journalId)).limit(1);
    if (!jrn) return { ok: false, message: "Data jurnal tidak ditemukan." };
    const authCheck = await assertCanManageStudentRecord(actor, jrn.studentId, jrn.locationId);
    if (!authCheck.ok) return authCheck;
    const urlCheck = sanitizeExternalHttpUrl(input.evidenceUrl);
    if (!urlCheck.valid) {
      return { ok: false, message: urlCheck.error || "Link bukti foto tidak valid." };
    }
    const nextDate = input.date?.trim() || jrn.date;
    const nextComp = input.competency?.trim() || jrn.competency;
    const nextAct = input.activities?.trim() || jrn.activities;
    const nextOut = input.outcomes?.trim() || jrn.outcomes;
    const nextStatus = input.status ?? jrn.status;
    await db.update(dailyJournals).set({
      date: nextDate,
      competency: nextComp,
      activities: nextAct,
      outcomes: nextOut,
      obstacles: input.obstacles?.trim() || jrn.obstacles || "-",
      solutions: input.solutions?.trim() || jrn.solutions || "-",
      reflection: input.reflection?.trim() || jrn.reflection || "-",
      evidenceUrl: input.evidenceUrl !== void 0 ? urlCheck.normalized : jrn.evidenceUrl,
      status: nextStatus,
      updatedAt: nowIso()
    }).where(eq4(dailyJournals.id, jrn.id));
    await insertActivityLog(
      buildAuditEntry(actor, {
        action: "Edit Jurnal Harian",
        module: "Jurnal",
        recordId: jrn.id,
        beforeData: `${jrn.date} \xB7 ${jrn.competency} (${jrn.status})`,
        afterData: `${nextDate} \xB7 ${nextComp} (${nextStatus})`,
        reason: input.reason?.trim() || "Pembaruan jurnal oleh guru/admin",
        result: "Berhasil",
        isFlagged: true,
        flagLabel: "Edit Jurnal"
      })
    );
    return { ok: true, message: "Data jurnal berhasil diperbarui." };
  } catch (error) {
    console.error("updateDailyJournalRecordDb failed:", error);
    throw new Error("Gagal memperbarui data jurnal.", { cause: error });
  }
}
async function deleteDailyJournalRecordDb(actor, journalId, reason) {
  try {
    const [jrn] = await db.select().from(dailyJournals).where(eq4(dailyJournals.id, journalId)).limit(1);
    if (!jrn) return { ok: false, message: "Data jurnal tidak ditemukan." };
    const authCheck = await assertCanManageStudentRecord(actor, jrn.studentId, jrn.locationId);
    if (!authCheck.ok) return authCheck;
    await db.delete(dailyJournals).where(eq4(dailyJournals.id, jrn.id));
    await insertActivityLog(
      buildAuditEntry(actor, {
        action: "Hapus Jurnal Harian",
        module: "Jurnal",
        recordId: jrn.id,
        beforeData: `${jrn.date} \xB7 ${jrn.competency}`,
        afterData: "Dihapus permanen",
        reason: reason?.trim() || "Penghapusan entri jurnal oleh pembimbing/admin",
        result: "Berhasil",
        isFlagged: true,
        flagLabel: "Hapus Jurnal"
      })
    );
    return { ok: true, message: "Jurnal dan review terkait berhasil dihapus." };
  } catch (error) {
    console.error("deleteDailyJournalRecordDb failed:", error);
    throw new Error("Gagal menghapus data jurnal.", { cause: error });
  }
}
async function updateJournalReviewDb(actor, input) {
  try {
    const [rev] = await db.select().from(journalReviews).where(eq4(journalReviews.id, input.reviewId)).limit(1);
    if (!rev) return { ok: false, message: "Data review & bintang jurnal tidak ditemukan." };
    const [jrn] = await db.select().from(dailyJournals).where(eq4(dailyJournals.id, rev.journalId)).limit(1);
    if (jrn) {
      const authCheck = await assertCanManageStudentRecord(actor, jrn.studentId, jrn.locationId);
      if (!authCheck.ok) return authCheck;
    } else if (actor.role !== "super_admin") {
      return { ok: false, message: "Jurnal induk tidak ditemukan." };
    }
    const starRating = Math.min(5, Math.max(1, Math.round(Number(input.starRating ?? rev.starRating) || 5)));
    const nextVerdict = input.verdict ?? rev.verdict;
    await db.update(journalReviews).set({
      comment: input.comment?.trim() || rev.comment,
      followUpInstruction: input.followUpInstruction !== void 0 ? input.followUpInstruction?.trim() || null : rev.followUpInstruction,
      starRating,
      starNote: input.starNote !== void 0 ? input.starNote?.trim() || null : rev.starNote,
      verdict: nextVerdict
    }).where(eq4(journalReviews.id, rev.id));
    if (jrn) {
      const nextStatus = nextVerdict === "Revision Required" ? "Revision Required" : nextVerdict === "Completed" ? "Completed" : rev.reviewerRole === "guru" ? "Reviewed by Teacher" : "Reviewed by Admin";
      await db.update(dailyJournals).set({ status: nextStatus, updatedAt: nowIso() }).where(eq4(dailyJournals.id, jrn.id));
    }
    await insertActivityLog(
      buildAuditEntry(actor, {
        action: "Edit Nilai Bintang Jurnal",
        module: "Jurnal",
        recordId: rev.id,
        beforeData: `Bintang: ${rev.starRating}/5 \xB7 Verdict: ${rev.verdict}`,
        afterData: `Bintang: ${starRating}/5 \xB7 Verdict: ${nextVerdict}`,
        reason: input.reason?.trim() || "Pembaruan penilaian bintang jurnal",
        result: "Berhasil",
        isFlagged: true,
        flagLabel: "Edit Nilai Bintang"
      })
    );
    return { ok: true, message: "Nilai bintang & review jurnal diperbarui." };
  } catch (error) {
    console.error("updateJournalReviewDb failed:", error);
    throw new Error("Gagal memperbarui nilai bintang jurnal.", { cause: error });
  }
}
async function deleteJournalReviewDb(actor, reviewId, reason) {
  try {
    const [rev] = await db.select().from(journalReviews).where(eq4(journalReviews.id, reviewId)).limit(1);
    if (!rev) return { ok: false, message: "Data review jurnal tidak ditemukan." };
    const [jrn] = await db.select().from(dailyJournals).where(eq4(dailyJournals.id, rev.journalId)).limit(1);
    if (jrn) {
      const authCheck = await assertCanManageStudentRecord(actor, jrn.studentId, jrn.locationId);
      if (!authCheck.ok) return authCheck;
    } else if (actor.role !== "super_admin") {
      return { ok: false, message: "Jurnal induk tidak ditemukan." };
    }
    await db.delete(journalReviews).where(eq4(journalReviews.id, rev.id));
    if (jrn) {
      const remaining = await db.select().from(journalReviews).where(eq4(journalReviews.journalId, jrn.id));
      if (remaining.length === 0) {
        await db.update(dailyJournals).set({ status: "Submitted", updatedAt: nowIso() }).where(eq4(dailyJournals.id, jrn.id));
      }
    }
    await insertActivityLog(
      buildAuditEntry(actor, {
        action: "Hapus Nilai Bintang Jurnal",
        module: "Jurnal",
        recordId: rev.id,
        beforeData: `Jurnal: ${rev.journalId} \xB7 ${rev.starRating}\u2605`,
        afterData: "Dihapus",
        reason: reason?.trim() || "Penghapusan penilaian bintang jurnal",
        result: "Berhasil",
        isFlagged: true,
        flagLabel: "Hapus Nilai Bintang"
      })
    );
    return { ok: true, message: "Penilaian bintang jurnal berhasil dihapus." };
  } catch (error) {
    console.error("deleteJournalReviewDb failed:", error);
    throw new Error("Gagal menghapus review jurnal.", { cause: error });
  }
}
var init_journals = __esm({
  "src/db/mutations/journals.ts"() {
    init_seedData();
    init_rules();
    init_db();
    init_repository();
    init_schema();
    init_shared();
  }
});

// src/lib/googleMapsUrl.ts
function isBlockedIpOrLocalhost(hostname) {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (!host) return true;
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal")) {
    return true;
  }
  if (host === "::1" || host === "::" || host.startsWith("fe80:") || host.startsWith("fc") || host.startsWith("fd")) {
    return true;
  }
  if (host.startsWith("::ffff:")) {
    const v4 = host.slice("::ffff:".length);
    if (PRIVATE_OR_LOCAL_IPV4.test(v4)) return true;
  }
  if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(host) && PRIVATE_OR_LOCAL_IPV4.test(host)) {
    return true;
  }
  return false;
}
function isAllowedGoogleMapsHost(hostname) {
  const host = hostname.toLowerCase().trim();
  if (!host || isBlockedIpOrLocalhost(host)) return false;
  if (EXACT_ALLOWED_HOSTS.has(host)) return true;
  for (const suffix of ALLOWED_HOST_SUFFIXES) {
    if (host.endsWith(`.${suffix}`)) {
      const sub = host.slice(0, -(suffix.length + 1));
      if (suffix === "goo.gl") {
        return sub === "maps.app";
      }
      if (sub === "maps" || sub === "www") return true;
    }
  }
  return false;
}
function validateGoogleMapsUrl(rawUrl) {
  const trimmed = String(rawUrl || "").trim();
  if (!trimmed) {
    return { ok: false, error: "Masukkan link Google Maps tempat praktik terlebih dahulu." };
  }
  if (trimmed.length > 2048) {
    return { ok: false, error: "Link Google Maps terlalu panjang." };
  }
  let candidate = trimmed;
  if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(candidate)) {
    candidate = `https://${candidate}`;
  }
  let parsed;
  try {
    parsed = new URL(candidate);
  } catch {
    return { ok: false, error: "Format link Google Maps tidak valid." };
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return { ok: false, error: "Hanya link http/https Google Maps yang diizinkan." };
  }
  if (parsed.username || parsed.password) {
    return { ok: false, error: "Link Google Maps tidak boleh memuat kredensial." };
  }
  if (!isAllowedGoogleMapsHost(parsed.hostname)) {
    return {
      ok: false,
      error: "Gunakan link resmi Google Maps (maps.app.goo.gl, goo.gl/maps, atau google.com/maps)."
    };
  }
  const host = parsed.hostname.toLowerCase();
  const path = parsed.pathname.toLowerCase();
  if (host === "goo.gl" && !path.startsWith("/maps")) {
    return { ok: false, error: "Link goo.gl harus berupa tautan Google Maps (goo.gl/maps/...)." };
  }
  if ((host === "google.com" || host === "www.google.com" || host === "google.co.id" || host === "www.google.co.id") && !path.startsWith("/maps")) {
    return { ok: false, error: "Tautan Google harus mengarah ke halaman /maps." };
  }
  return { ok: true, url: parsed };
}
function isValidCoord(lat, lng) {
  return Number.isFinite(lat) && Number.isFinite(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180;
}
function roundCoord(value) {
  return Math.round(value * 1e6) / 1e6;
}
function safeDecode(segment) {
  try {
    return decodeURIComponent(segment.replace(/\+/g, " "));
  } catch {
    return segment.replace(/\+/g, " ");
  }
}
function parseGoogleMapsUrlMetadata(rawUrl) {
  const normalizedUrl = String(rawUrl || "").trim();
  let latitude = null;
  let longitude = null;
  let placeName = null;
  let placeId = null;
  let cid = null;
  const exactMatches = [...normalizedUrl.matchAll(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/g)];
  if (exactMatches.length > 0) {
    const last = exactMatches[exactMatches.length - 1];
    const lat = Number(last[1]);
    const lng = Number(last[2]);
    if (isValidCoord(lat, lng)) {
      latitude = roundCoord(lat);
      longitude = roundCoord(lng);
    }
  }
  let parsedUrl = null;
  try {
    parsedUrl = new URL(normalizedUrl);
  } catch {
    parsedUrl = null;
  }
  if (parsedUrl) {
    if (latitude === null || longitude === null) {
      const coordParams = ["q", "query", "ll", "center", "destination", "sll"];
      for (const param of coordParams) {
        const val = parsedUrl.searchParams.get(param);
        if (!val) continue;
        const m = val.match(/^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/);
        if (m) {
          const lat = Number(m[1]);
          const lng = Number(m[2]);
          if (isValidCoord(lat, lng)) {
            latitude = roundCoord(lat);
            longitude = roundCoord(lng);
            break;
          }
        }
      }
    }
    const qPlaceId = parsedUrl.searchParams.get("query_place_id") || parsedUrl.searchParams.get("place_id") || parsedUrl.searchParams.get("ftid");
    if (qPlaceId && /^[A-Za-z0-9_-]{10,200}$/.test(qPlaceId)) {
      placeId = qPlaceId;
    }
    const qCid = parsedUrl.searchParams.get("cid");
    if (qCid && /^\d{5,30}$/.test(qCid)) {
      cid = qCid;
    }
    const placePathMatch = parsedUrl.pathname.match(/\/maps\/place\/([^/]+)/i);
    if (placePathMatch?.[1]) {
      const decoded = safeDecode(placePathMatch[1]).trim();
      if (decoded && !/^-?\d+(?:\.\d+)?,-?\d+(?:\.\d+)?$/.test(decoded)) {
        placeName = decoded;
      }
    }
    if (!placeName) {
      const q = parsedUrl.searchParams.get("q") || parsedUrl.searchParams.get("query");
      if (q) {
        const cleaned = q.trim();
        if (cleaned && !/^-?\d+(?:\.\d+)?\s*,\s*-?\d+(?:\.\d+)?$/.test(cleaned)) {
          placeName = cleaned;
        }
      }
    }
  }
  if (latitude === null || longitude === null) {
    const atMatch = normalizedUrl.match(/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)(?:[,z]|$)/);
    if (atMatch) {
      const lat = Number(atMatch[1]);
      const lng = Number(atMatch[2]);
      if (isValidCoord(lat, lng)) {
        latitude = roundCoord(lat);
        longitude = roundCoord(lng);
      }
    }
  }
  if (!placeId) {
    const chijMatch = normalizedUrl.match(/(ChIJ[A-Za-z0-9_-]{10,120})/);
    if (chijMatch?.[1]) {
      placeId = chijMatch[1];
    }
  }
  return {
    normalizedUrl,
    latitude,
    longitude,
    placeName,
    placeId,
    cid
  };
}
function isValidPlacesPhotoName(name) {
  const trimmed = String(name || "").trim();
  return /^places\/[A-Za-z0-9_-]+\/photos\/[A-Za-z0-9_-]+$/.test(trimmed);
}
function buildProxyPhotoUrl(photoName, maxWidthPx = 1200) {
  const clamped = Math.min(1600, Math.max(200, Math.round(Number(maxWidthPx) || 1200)));
  return `/api/locations/google-photo?name=${encodeURIComponent(photoName)}&maxWidthPx=${clamped}`;
}
function sanitizeStoredPhotoUrl(rawUrl) {
  const trimmed = String(rawUrl || "").trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("/api/locations/google-photo?")) {
    return trimmed.slice(0, 1e3);
  }
  if (trimmed.startsWith("data:image/")) {
    if (trimmed.length <= MAX_STORED_DATA_URL_LEN && SAFE_IMAGE_DATA_URL_RE.test(trimmed)) {
      return trimmed;
    }
    return null;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString().slice(0, 1e3);
    }
  } catch {
    return null;
  }
  return null;
}
function formatPlaceReviewsSummary(params) {
  const direct = String(params.editorialOrAiSummary || "").trim();
  if (direct) return direct.slice(0, 600);
  const rating = typeof params.rating === "number" && Number.isFinite(params.rating) ? params.rating.toFixed(1) : null;
  const count = typeof params.reviewCount === "number" && Number.isFinite(params.reviewCount) && params.reviewCount > 0 ? Math.round(params.reviewCount) : null;
  if (rating && count) {
    const extra = params.reviewsCountReturned && params.reviewsCountReturned > 0 ? ` Menampilkan ${params.reviewsCountReturned} ulasan terbaru dari Google Maps.` : "";
    return `Rating ${rating}/5 berdasarkan ${count.toLocaleString("id-ID")} ulasan di Google Maps.${extra}`;
  }
  if (rating) {
    return `Rating ${rating}/5 di Google Maps.`;
  }
  return null;
}
var ALLOWED_HOST_SUFFIXES, EXACT_ALLOWED_HOSTS, PRIVATE_OR_LOCAL_IPV4, SAFE_IMAGE_DATA_URL_RE, MAX_STORED_DATA_URL_LEN;
var init_googleMapsUrl = __esm({
  "src/lib/googleMapsUrl.ts"() {
    ALLOWED_HOST_SUFFIXES = [
      "google.com",
      "google.co.id",
      "goo.gl"
    ];
    EXACT_ALLOWED_HOSTS = /* @__PURE__ */ new Set([
      "maps.app.goo.gl",
      "maps.google.com",
      "maps.google.co.id",
      "www.google.com",
      "google.com",
      "www.google.co.id",
      "google.co.id",
      "goo.gl"
    ]);
    PRIVATE_OR_LOCAL_IPV4 = /^(?:0\.|10\.|127\.|169\.254\.|172\.(?:1[6-9]|2\d|3[01])\.|192\.168\.|100\.(?:6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.)/;
    SAFE_IMAGE_DATA_URL_RE = /^data:image\/(?:png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/;
    MAX_STORED_DATA_URL_LEN = 105e4;
  }
});

// src/db/mutations/placementsAndSchedules.ts
import { and as and4, eq as eq5, inArray as inArray4 } from "drizzle-orm";
async function syncDefaultSchedulesForPlacement(plc, options) {
  const today = getTodayIsoDate();
  const locShiftRows = await db.select().from(locationShifts).where(eq5(locationShifts.locationId, plc.locationId));
  const matchedShift = locShiftRows.find(
    (s) => s.shiftName.trim().toLowerCase() === (plc.shiftName ?? "").trim().toLowerCase()
  );
  const fallbackShift = matchedShift ?? locShiftRows[0] ?? null;
  const shiftName = matchedShift?.shiftName || plc.shiftName?.trim() || fallbackShift?.shiftName || "Pagi (08:00 - 16:00)";
  const startTime = matchedShift?.startTime || plc.checkInStart?.trim() || fallbackShift?.startTime || "08:00";
  const endTime = matchedShift?.endTime || plc.checkOutEnd?.trim() || fallbackShift?.endTime || "16:00";
  const rangeStart = plc.startDate && plc.startDate > today ? plc.startDate : today;
  const rangeEnd = plc.endDate && plc.endDate >= rangeStart ? plc.endDate : addDaysIso(rangeStart, 60);
  const drafts = generateDefaultPlacementSchedules({
    startDate: rangeStart,
    endDate: rangeEnd,
    shiftName,
    startTime,
    endTime,
    maxDays: 180
  });
  if (drafts.length === 0) {
    return { created: 0, updated: 0, shiftName, startTime, endTime };
  }
  const existingRows = await db.select().from(schedules).where(eq5(schedules.studentId, plc.studentId));
  const existingByDate = new Map(existingRows.map((row) => [row.date, row]));
  const toInsert = [];
  let updated = 0;
  for (const draft of drafts) {
    const existing = existingByDate.get(draft.date);
    if (existing) {
      if (options.replaceFuture) {
        await db.update(schedules).set({
          placementId: plc.id,
          shiftName: draft.shiftName,
          startTime: draft.startTime,
          endTime: draft.endTime,
          taskRole: draft.isHoliday ? null : plc.assignedDivision ?? existing.taskRole ?? null,
          isHoliday: draft.isHoliday
        }).where(eq5(schedules.id, existing.id));
        updated++;
      }
    } else {
      toInsert.push({
        id: `sch-${plc.studentId}-${draft.date}-${Math.random().toString(36).slice(2, 6)}`,
        placementId: plc.id,
        studentId: plc.studentId,
        date: draft.date,
        shiftName: draft.shiftName,
        startTime: draft.startTime,
        endTime: draft.endTime,
        taskRole: draft.isHoliday ? null : plc.assignedDivision ?? null,
        isHoliday: draft.isHoliday
      });
    }
  }
  if (toInsert.length > 0) {
    const chunkSize = 100;
    for (let i = 0; i < toInsert.length; i += chunkSize) {
      await db.insert(schedules).values(toInsert.slice(i, i + chunkSize));
    }
  }
  return { created: toInsert.length, updated, shiftName, startTime, endTime };
}
async function refreshLocationQrDb(actor, locationId) {
  try {
    const [loc] = await db.select().from(practiceLocations).where(eq5(practiceLocations.id, locationId)).limit(1);
    if (!loc) return { ok: false, message: "Lokasi tidak ditemukan." };
    const prefix = loc.dynamicQrCode.split("-").slice(0, 2).join("-") || "PRK";
    const nextCode = `${prefix}-${Math.floor(1e3 + Math.random() * 9e3)}`;
    await db.update(practiceLocations).set({ dynamicQrCode: nextCode, qrUpdatedAt: nowIso() }).where(eq5(practiceLocations.id, locationId));
    await insertActivityLog(
      buildAuditEntry(actor, {
        action: "Perbarui QR Dinamis Lokasi",
        module: "Penempatan",
        recordId: locationId,
        beforeData: loc.dynamicQrCode,
        afterData: nextCode,
        reason: "Rotasi token QR absensi lokasi",
        result: "Berhasil"
      })
    );
    return { ok: true, message: `Kode QR baru diterbitkan: ${nextCode}` };
  } catch (error) {
    console.error("refreshLocationQrDb failed:", error);
    throw new Error("Gagal memperbarui QR lokasi.", { cause: error });
  }
}
async function saveLocationShiftDb(actor, input) {
  try {
    if (!["super_admin", "admin_industri", "guru"].includes(actor.role)) {
      return { ok: false, message: "Tidak memiliki izin mengelola shift tempat praktik." };
    }
    if (!input.locationId || !input.shiftName.trim()) {
      return { ok: false, message: "Tempat praktik dan nama shift wajib diisi." };
    }
    if (!/^\d{2}:\d{2}$/.test(input.startTime) || !/^\d{2}:\d{2}$/.test(input.endTime)) {
      return { ok: false, message: "Format jam masuk dan pulang harus HH:mm." };
    }
    if (actor.role === "admin_industri") {
      const [padm] = await db.select().from(practiceAdmins).where(eq5(practiceAdmins.userId, actor.id)).limit(1);
      if (padm && padm.locationId !== input.locationId) {
        return {
          ok: false,
          message: "Admin Tempat Praktik hanya dapat mengatur shift untuk lokasi tugasnya."
        };
      }
    }
    const [loc] = await db.select().from(practiceLocations).where(eq5(practiceLocations.id, input.locationId)).limit(1);
    if (!loc) return { ok: false, message: "Tempat praktik tidak ditemukan." };
    const shiftId = input.id || `lsh-${Date.now()}`;
    const [existing] = await db.select().from(locationShifts).where(eq5(locationShifts.id, shiftId)).limit(1);
    const payload = {
      id: shiftId,
      locationId: input.locationId,
      shiftName: input.shiftName.trim(),
      startTime: input.startTime,
      endTime: input.endTime,
      description: input.description?.trim() || ""
    };
    if (existing) {
      await db.update(locationShifts).set(payload).where(eq5(locationShifts.id, shiftId));
    } else {
      await db.insert(locationShifts).values(payload);
    }
    await insertActivityLog(
      buildAuditEntry(actor, {
        action: existing ? "Ubah Shift Tempat Praktik" : "Tambah Shift Tempat Praktik",
        module: "Jadwal",
        recordId: shiftId,
        beforeData: existing ? `${loc.name}: ${existing.shiftName} (${existing.startTime}-${existing.endTime})` : null,
        afterData: `${loc.name}: ${payload.shiftName} (${payload.startTime}-${payload.endTime})`,
        reason: "Pengaturan pedoman jam shift tempat praktik",
        result: "Berhasil",
        isFlagged: true,
        flagLabel: "Perubahan Pedoman Shift Lokasi"
      })
    );
    return {
      ok: true,
      message: `Shift ${payload.shiftName} (${payload.startTime}\u2013${payload.endTime}) untuk ${loc.name} tersimpan.`
    };
  } catch (error) {
    console.error("saveLocationShiftDb failed:", error);
    throw new Error("Gagal menyimpan shift tempat praktik.", { cause: error });
  }
}
async function deleteLocationShiftDb(actor, shiftId) {
  try {
    if (!["super_admin", "admin_industri", "guru"].includes(actor.role)) {
      return { ok: false, message: "Tidak memiliki izin menghapus shift." };
    }
    const [existing] = await db.select().from(locationShifts).where(eq5(locationShifts.id, shiftId)).limit(1);
    if (!existing) return { ok: false, message: "Shift tidak ditemukan." };
    if (actor.role === "admin_industri") {
      const [padm] = await db.select().from(practiceAdmins).where(eq5(practiceAdmins.userId, actor.id)).limit(1);
      if (padm && padm.locationId !== existing.locationId) {
        return {
          ok: false,
          message: "Tidak diizinkan menghapus shift milik lokasi lain."
        };
      }
    }
    await db.delete(locationShifts).where(eq5(locationShifts.id, shiftId));
    await insertActivityLog(
      buildAuditEntry(actor, {
        action: "Hapus Shift Tempat Praktik",
        module: "Jadwal",
        recordId: shiftId,
        beforeData: `${existing.shiftName} (${existing.startTime}-${existing.endTime})`,
        afterData: "Dihapus",
        reason: "Penghapusan daftar shift tempat praktik",
        result: "Berhasil",
        isFlagged: true,
        flagLabel: "Perubahan Pedoman Shift Lokasi"
      })
    );
    return { ok: true, message: `Shift ${existing.shiftName} berhasil dihapus.` };
  } catch (error) {
    console.error("deleteLocationShiftDb failed:", error);
    throw new Error("Gagal menghapus shift tempat praktik.", { cause: error });
  }
}
async function savePracticeLocationDb(actor, input) {
  try {
    if (actor.role !== "super_admin" && actor.role !== "admin_industri") {
      return {
        ok: false,
        message: "Hanya Admin Tempat Praktik atau Super Admin yang dapat mengelola lokasi praktik."
      };
    }
    if (!input.name.trim() || !input.address.trim()) {
      return { ok: false, message: "Nama dan alamat tempat praktik wajib diisi." };
    }
    const lat = Number(input.latitude);
    const lng = Number(input.longitude);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      return { ok: false, message: "Koordinat Latitude/Longitude tidak valid." };
    }
    const locId = input.id || `loc-${Date.now()}`;
    const [existing] = await db.select().from(practiceLocations).where(eq5(practiceLocations.id, locId)).limit(1);
    let actorAdminRow;
    if (actor.role === "admin_industri") {
      const rows = await db.select().from(practiceAdmins).where(eq5(practiceAdmins.userId, actor.id)).limit(1);
      actorAdminRow = rows[0];
      if (existing && actorAdminRow && actorAdminRow.locationId !== existing.id) {
        return {
          ok: false,
          message: "Admin Tempat Praktik hanya dapat mengubah identitas lokasi yang menjadi tugasnya."
        };
      }
    }
    const radCheck = validatePracticeRadiusMeters(input.radiusMeters);
    if (!radCheck.valid) {
      return {
        ok: false,
        message: radCheck.error || `Radius maksimal ${MAX_ATTENDANCE_RADIUS_METERS} meter.`
      };
    }
    const viewUrlCheck = sanitizeExternalHttpUrl(input.googleViewUrl ?? null);
    if (!viewUrlCheck.valid) {
      return {
        ok: false,
        message: viewUrlCheck.error || "Link Google View tempat praktik tidak valid."
      };
    }
    const rawPhotoUrl = (input.googlePhotoUrl ?? "").trim();
    let normalizedPhotoUrl = existing?.googlePhotoUrl ?? null;
    if (input.googlePhotoUrl !== void 0) {
      if (!rawPhotoUrl) {
        normalizedPhotoUrl = null;
      } else {
        const storedPhoto = sanitizeStoredPhotoUrl(rawPhotoUrl);
        if (!storedPhoto) {
          return {
            ok: false,
            message: "Link foto Google View tempat praktik tidak valid."
          };
        }
        normalizedPhotoUrl = storedPhoto;
      }
    }
    const sanitizedPhotos = input.googlePhotos !== void 0 ? Array.isArray(input.googlePhotos) ? input.googlePhotos.slice(0, 8).map((p) => {
      const safeUrl = sanitizeStoredPhotoUrl(String(p?.url ?? ""));
      if (!safeUrl) return null;
      const safeAuthorUri = sanitizeExternalHttpUrl(p?.authorUri ?? null);
      return {
        url: safeUrl,
        authorName: p?.authorName ? String(p.authorName).trim().slice(0, 120) : null,
        authorUri: safeAuthorUri.valid ? safeAuthorUri.normalized : null
      };
    }).filter((item) => item !== null) : null : existing?.googlePhotosJson ?? null;
    const sanitizedReviews = input.googleReviews !== void 0 ? Array.isArray(input.googleReviews) ? input.googleReviews.slice(0, 5).map((r) => {
      const text2 = String(r?.text ?? "").trim().slice(0, 800);
      const authorName = String(r?.authorName ?? "Pengguna Google").trim().slice(0, 120);
      if (!text2 && !authorName) return null;
      const safeAuthorUri = sanitizeExternalHttpUrl(r?.authorUri ?? null);
      const ratingNum = Number(r?.rating);
      return {
        authorName,
        authorUri: safeAuthorUri.valid ? safeAuthorUri.normalized : null,
        rating: Number.isFinite(ratingNum) ? Math.round(Math.min(5, Math.max(1, ratingNum)) * 10) / 10 : 5,
        relativeTime: r?.relativeTime ? String(r.relativeTime).trim().slice(0, 80) : null,
        text: text2
      };
    }).filter((item) => item !== null) : null : existing?.googleReviewsJson ?? null;
    const rawRating = input.googleRating !== null && input.googleRating !== void 0 && String(input.googleRating).trim() !== "" ? Number(input.googleRating) : null;
    const normalizedRating = rawRating !== null && Number.isFinite(rawRating) ? Math.round(Math.min(5, Math.max(1, rawRating)) * 10) / 10 : existing?.googleRating ?? null;
    const rawReviewCount = input.googleReviewCount !== null && input.googleReviewCount !== void 0 && String(input.googleReviewCount).trim() !== "" ? Number(input.googleReviewCount) : null;
    const normalizedReviewCount = rawReviewCount !== null && Number.isFinite(rawReviewCount) ? Math.max(0, Math.round(rawReviewCount)) : existing?.googleReviewCount ?? null;
    const normalizedReviewSummary = input.googleReviewSummary !== void 0 ? (input.googleReviewSummary ?? "").trim().slice(0, 600) || null : existing?.googleReviewSummary ?? null;
    const normalizedPlaceId = input.googlePlaceId !== void 0 ? String(input.googlePlaceId ?? "").trim().slice(0, 200) || null : existing?.googlePlaceId ?? null;
    const normalizedSyncedAt = input.googleSyncedAt !== void 0 ? String(input.googleSyncedAt ?? "").trim().slice(0, 80) || null : existing?.googleSyncedAt ?? null;
    const payload = {
      id: locId,
      name: input.name.trim(),
      industrySector: input.industrySector.trim() || "Industri Mitra",
      address: input.address.trim(),
      latitude: lat,
      longitude: lng,
      radiusMeters: radCheck.normalized,
      dynamicQrCode: existing?.dynamicQrCode ?? `PRK-${Math.floor(1e3 + Math.random() * 9e3)}`,
      qrUpdatedAt: existing?.qrUpdatedAt ?? nowIso(),
      googleViewUrl: input.googleViewUrl !== void 0 ? viewUrlCheck.normalized : existing?.googleViewUrl ?? null,
      googlePhotoUrl: normalizedPhotoUrl,
      googleRating: normalizedRating,
      googleReviewCount: normalizedReviewCount,
      googleReviewSummary: normalizedReviewSummary,
      googlePlaceId: normalizedPlaceId,
      googlePhotosJson: sanitizedPhotos && sanitizedPhotos.length > 0 ? sanitizedPhotos : null,
      googleReviewsJson: sanitizedReviews && sanitizedReviews.length > 0 ? sanitizedReviews : null,
      googleSyncedAt: normalizedSyncedAt
    };
    if (existing) {
      await db.update(practiceLocations).set(payload).where(eq5(practiceLocations.id, locId));
      await db.update(placements).set({ radiusMeters: payload.radiusMeters }).where(eq5(placements.locationId, locId));
    } else {
      await db.insert(practiceLocations).values(payload);
      await db.insert(locationShifts).values({
        id: `lsh-${locId}-1`,
        locationId: locId,
        shiftName: "Shift Pagi",
        startTime: "08:00",
        endTime: "16:00",
        description: "Shift operasional standar tempat praktik"
      });
    }
    if (actor.role === "admin_industri") {
      if (actorAdminRow) {
        if (actorAdminRow.locationId !== locId) {
          await db.update(practiceAdmins).set({ locationId: locId }).where(eq5(practiceAdmins.id, actorAdminRow.id));
        }
      } else {
        await db.insert(practiceAdmins).values({
          id: `padm-${Date.now()}`,
          userId: actor.id,
          locationId: locId,
          name: actor.name,
          position: "Supervisor / Admin Tempat Praktik"
        });
      }
    }
    await insertActivityLog(
      buildAuditEntry(actor, {
        action: existing ? "Perbarui Lokasi Praktik" : "Tambah Lokasi Praktik",
        module: "Penempatan",
        recordId: locId,
        beforeData: existing ? `${existing.name} (${existing.radiusMeters}m)` : null,
        afterData: `${payload.name} (${payload.radiusMeters}m) \xB7 GPS: ${lat.toFixed(5)}, ${lng.toFixed(5)}`,
        reason: actor.role === "admin_industri" ? "Penentuan identitas & titik lokasi GPS oleh Admin Tempat Praktik" : "Pengelolaan data mitra tempat praktik oleh Super Admin",
        result: "Berhasil"
      })
    );
    return { ok: true, message: `Identitas & lokasi ${payload.name} berhasil disimpan.` };
  } catch (error) {
    console.error("savePracticeLocationDb failed:", error);
    throw new Error("Gagal menyimpan lokasi praktik.", { cause: error });
  }
}
async function deletePracticeLocationDb(actor, locationId, options) {
  try {
    if (actor.role !== "super_admin") {
      return {
        ok: false,
        message: "Hanya Super Admin yang dapat menghapus data tempat praktik."
      };
    }
    const [loc] = await db.select().from(practiceLocations).where(eq5(practiceLocations.id, locationId)).limit(1);
    if (!loc) {
      return { ok: false, message: "Data tempat praktik tidak ditemukan." };
    }
    const relatedPlacements = await db.select().from(placements).where(eq5(placements.locationId, locationId));
    const activeCount = relatedPlacements.filter(
      (p) => p.status === "Aktif" || p.status === "Menunggu Validasi Admin"
    ).length;
    if (activeCount > 0 && !options?.force) {
      return {
        ok: false,
        message: `Lokasi ${loc.name} masih memiliki ${activeCount} siswa aktif/menunggu validasi. Pindahkan siswa atau centang konfirmasi hapus paksa terlebih dahulu.`
      };
    }
    await db.delete(practiceLocations).where(eq5(practiceLocations.id, locationId));
    await insertActivityLog(
      buildAuditEntry(actor, {
        action: `Hapus Tempat Praktik (${loc.name})`,
        module: "Penempatan",
        recordId: locationId,
        beforeData: `${loc.name} \xB7 ${loc.address} (${relatedPlacements.length} riwayat penempatan)`,
        afterData: "Dihapus permanen oleh Super Admin",
        reason: options?.reason?.trim() || "Penghapusan data mitra tempat praktik",
        result: "Berhasil",
        isFlagged: true,
        flagLabel: "Hapus Lokasi Praktik"
      })
    );
    return {
      ok: true,
      message: `Tempat praktik ${loc.name} beserta shift terkait berhasil dihapus.`
    };
  } catch (error) {
    console.error("deletePracticeLocationDb failed:", error);
    throw new Error("Gagal menghapus tempat praktik.", { cause: error });
  }
}
async function savePlacementDb(actor, input) {
  try {
    if (!["super_admin", "admin_industri", "guru"].includes(actor.role)) {
      return { ok: false, message: "Tidak memiliki izin mengubah data praktik siswa." };
    }
    const [stu] = await db.select().from(students).where(eq5(students.id, input.studentId)).limit(1);
    if (!stu) {
      return { ok: false, message: "Data siswa tidak ditemukan." };
    }
    if (actor.role === "guru") {
      const [tch] = await db.select().from(teachers).where(eq5(teachers.userId, actor.id)).limit(1);
      if (!tch) {
        return { ok: false, message: "Profil guru pembimbing tidak ditemukan." };
      }
      if (stu.teacherId !== tch.id) {
        return {
          ok: false,
          message: "Siswa ini belum menjadi siswa bimbingan Anda. Pilih sebagai siswa bimbingan terlebih dahulu."
        };
      }
    }
    const studentPlacements = await db.select().from(placements).where(eq5(placements.studentId, input.studentId));
    const studentSchedules = await db.select().from(schedules).where(eq5(schedules.studentId, input.studentId));
    const allLocs = await db.select().from(practiceLocations);
    const allAdmins = await db.select().from(practiceAdmins);
    const existing = input.id ? studentPlacements.find((r) => r.id === input.id) : void 0;
    if (actor.role === "admin_industri") {
      const [padm] = await db.select().from(practiceAdmins).where(eq5(practiceAdmins.userId, actor.id)).limit(1);
      if (!padm) {
        return { ok: false, message: "Profil Admin Tempat Praktik tidak ditemukan." };
      }
      if (!existing) {
        return {
          ok: false,
          message: "Admin Tempat Praktik tidak dapat menambahkan penempatan siswa baru. Penempatan siswa didaftarkan oleh Guru Pembimbing."
        };
      }
      const elsewhereActive = studentPlacements.find(
        (p) => p.locationId !== padm.locationId && (p.status === "Aktif" || p.status === "Menunggu Validasi Admin")
      );
      if (elsewhereActive) {
        return {
          ok: false,
          message: "Siswa ini sudah memiliki tempat praktik aktif/terdaftar di lokasi lain dan tidak dapat dikelola oleh Admin Tempat Praktik lokasi ini."
        };
      }
      if (existing.locationId !== padm.locationId || input.locationId !== padm.locationId) {
        return {
          ok: false,
          message: "Admin Tempat Praktik hanya dapat mengubah divisi atau shift siswa di tempat praktiknya sendiri."
        };
      }
    }
    const uniqueSuffix = Math.random().toString(36).slice(2, 6);
    const plcId = input.id || `plc-${Date.now()}-${uniqueSuffix}`;
    const today = getTodayIsoDate();
    const requestedStatus = input.status ?? existing?.status ?? (actor.role === "guru" ? "Menunggu Validasi Admin" : "Aktif");
    const targetIsActiveOrPending = requestedStatus === "Aktif" || requestedStatus === "Menunggu Validasi Admin";
    let pulledLocationsSummary = [];
    if (targetIsActiveOrPending) {
      const conflict = detectPlacementAndShiftConflict({
        studentId: input.studentId,
        targetPlacementId: plcId,
        targetLocationId: input.locationId,
        targetDate: today,
        checkInStart: input.checkInStart,
        checkOutEnd: input.checkOutEnd,
        placements: studentPlacements.map((p) => ({
          ...p,
          status: p.status
        })),
        schedules: studentSchedules.map((s) => ({
          ...s,
          taskRole: s.taskRole ?? void 0
        })),
        locations: allLocs
      });
      if (conflict.hasConflict) {
        if (!input.pullFromPrevious) {
          return {
            ok: false,
            message: conflict.message || "Terdeteksi potensi double tempat atau double shift untuk siswa ini."
          };
        }
        if (actor.role === "admin_industri" && conflict.conflictingPlacement && conflict.conflictingPlacement.locationId !== input.locationId) {
          return {
            ok: false,
            message: "Admin Tempat Praktik tidak dapat menarik siswa dari lokasi industri lain. Pemindahan siswa antar tempat praktik dilakukan oleh Guru Pembimbing atau Super Admin."
          };
        }
        const activeToClose = studentPlacements.filter(
          (p) => p.id !== plcId && (p.status === "Aktif" || p.status === "Menunggu Validasi Admin")
        );
        for (const oldPlc of activeToClose) {
          const oldLocName = allLocs.find((l) => l.id === oldPlc.locationId)?.name ?? oldPlc.locationId;
          pulledLocationsSummary.push(`${oldLocName} (${oldPlc.shiftName})`);
          await db.update(placements).set({ status: "Perubahan Penempatan" }).where(eq5(placements.id, oldPlc.id));
          const oldSchedules = studentSchedules.filter(
            (s) => s.placementId === oldPlc.id && s.date >= today
          );
          for (const oldSch of oldSchedules) {
            await db.delete(schedules).where(eq5(schedules.id, oldSch.id));
          }
        }
      }
    }
    const prevLocName = allLocs.find((l) => l.id === existing?.locationId)?.name ?? existing?.locationId;
    const nextLoc = allLocs.find((l) => l.id === input.locationId);
    const nextLocName = nextLoc?.name ?? input.locationId;
    const matchedAdmin = allAdmins.find(
      (a) => a.id === input.practiceAdminId && a.locationId === input.locationId
    );
    const resolvedAdminId = matchedAdmin?.id ?? allAdmins.find((a) => a.locationId === input.locationId)?.id ?? input.practiceAdminId;
    const locationChanged = Boolean(existing && existing.locationId !== input.locationId);
    const effectiveStatus = actor.role === "guru" ? !existing || locationChanged ? "Menunggu Validasi Admin" : requestedStatus === "Aktif" && existing.status !== "Aktif" ? "Menunggu Validasi Admin" : requestedStatus : requestedStatus;
    const resolvedDivision = input.assignedDivision !== void 0 ? input.assignedDivision?.trim() || null : existing?.assignedDivision ?? null;
    const payload = {
      id: plcId,
      studentId: input.studentId,
      locationId: input.locationId,
      practiceAdminId: resolvedAdminId,
      teacherId: input.teacherId || stu.teacherId || "tch-1",
      startDate: input.startDate || existing?.startDate || today,
      endDate: input.endDate || existing?.endDate || addDaysIso(today, 60),
      practiceDays: [1, 2, 3, 4, 5, 6, 7],
      shiftName: input.shiftName,
      checkInStart: input.checkInStart,
      checkOutEnd: input.checkOutEnd,
      radiusMeters: Math.min(
        MAX_ATTENDANCE_RADIUS_METERS,
        Math.max(10, nextLoc?.radiusMeters ?? input.radiusMeters ?? 150)
      ),
      assignedDivision: resolvedDivision,
      status: effectiveStatus
    };
    if (existing) {
      await db.update(placements).set(payload).where(eq5(placements.id, plcId));
    } else {
      await db.insert(placements).values(payload);
    }
    const shiftChanged = Boolean(
      existing && (existing.shiftName !== input.shiftName || existing.checkInStart !== input.checkInStart || existing.checkOutEnd !== input.checkOutEnd)
    );
    if (effectiveStatus === "Aktif") {
      const shouldReplace = Boolean(
        !existing || existing.status !== "Aktif" || locationChanged || shiftChanged
      );
      await syncDefaultSchedulesForPlacement(payload, { replaceFuture: shouldReplace });
    }
    const flagLabel = pulledLocationsSummary.length > 0 ? "Penarikan & Pemindahan Siswa" : locationChanged && shiftChanged ? "Perubahan Tempat Praktik & Shift" : locationChanged ? "Perubahan Tempat Praktik" : shiftChanged ? "Perubahan Shift Praktik" : "Penempatan Praktik Baru";
    await insertActivityLog(
      buildAuditEntry(actor, {
        action: pulledLocationsSummary.length > 0 ? `Tarik & Pindahkan Siswa (${stu.name})` : existing ? `Ubah Data Praktik Siswa (${stu.name})` : `Ajukan Penempatan Siswa (${stu.name})`,
        module: "Penempatan",
        recordId: plcId,
        beforeData: pulledLocationsSummary.length > 0 ? `Ditarik dari: ${pulledLocationsSummary.join("; ")}` : existing ? `${stu.name} \xB7 Lokasi: ${prevLocName} \xB7 Status: ${existing.status}` : null,
        afterData: `${stu.name} \xB7 Lokasi: ${nextLocName} \xB7 Status: ${effectiveStatus} \xB7 Shift: ${input.shiftName} (${input.checkInStart}\u2013${input.checkOutEnd})`,
        reason: (input.reason ?? "").trim() || "Pengaturan penempatan & shift praktik siswa HITS",
        result: "Berhasil",
        isFlagged: true,
        flagLabel
      })
    );
    const pullNotice = pulledLocationsSummary.length > 0 ? ` Siswa berhasil ditarik dari ${pulledLocationsSummary.join(", ")}.` : "";
    const sup = await resolveStudentSupervisorsForReminder(input.studentId, {
      locationId: input.locationId,
      practiceAdminId: resolvedAdminId,
      teacherId: payload.teacherId
    });
    const contactReminder = buildNamedSupervisorReminder({
      actionLabel: locationChanged ? `pindah tempat praktik ke ${nextLocName}` : existing ? `memperbarui data praktik di ${nextLocName}` : `pendaftaran praktik di ${nextLocName}`,
      studentName: sup.studentName,
      adminName: sup.adminName,
      teacherName: sup.teacherName
    });
    return {
      ok: true,
      contactReminder,
      message: (effectiveStatus === "Menunggu Validasi Admin" ? `Penempatan ${stu.name} di ${nextLocName} tersimpan dan menunggu konfirmasi Admin: ${sup.adminName}.${pullNotice}` : `Data praktik ${stu.name} berhasil diperbarui (${effectiveStatus}).${pullNotice}`) + ` ${contactReminder.message}`
    };
  } catch (error) {
    console.error("savePlacementDb failed:", error);
    throw new Error("Gagal menyimpan penempatan siswa.", { cause: error });
  }
}
async function importMonthlySchedulesDb(actor, rows, sourceFileName) {
  try {
    if (!["admin_industri", "guru", "super_admin"].includes(actor.role)) {
      return {
        ok: false,
        message: "Hanya Admin Tempat Praktik, Guru, atau Super Admin yang dapat memetakan jadwal bulanan."
      };
    }
    if (rows.length === 0) {
      return { ok: false, message: "Tidak ada baris jadwal valid yang dapat diimpor." };
    }
    const dedupMap = /* @__PURE__ */ new Map();
    for (const row of rows) {
      if (!row?.studentId || !row?.date || !/^\d{4}-\d{2}-\d{2}$/.test(row.date)) continue;
      dedupMap.set(`${row.studentId}::${row.date}`, {
        ...row,
        shiftName: String(row.shiftName ?? "").trim() || (row.isHoliday ? "Libur" : "Shift Praktik"),
        startTime: row.isHoliday ? "00:00" : String(row.startTime ?? "07:00").trim(),
        endTime: row.isHoliday ? "00:00" : String(row.endTime ?? "15:00").trim(),
        taskRole: row.isHoliday ? "Off Duty" : String(row.taskRole ?? "").trim() || "Operasional Hospitality",
        isHoliday: Boolean(row.isHoliday)
      });
    }
    const cleanRows = Array.from(dedupMap.values());
    if (cleanRows.length === 0) {
      return { ok: false, message: "Tidak ada baris jadwal dengan tanggal valid yang dapat diimpor." };
    }
    const allPlacements = await db.select().from(placements);
    const activePlacementByStudent = /* @__PURE__ */ new Map();
    for (const p of allPlacements) {
      if (p.status === "Aktif") {
        activePlacementByStudent.set(p.studentId, p);
      } else if (p.status === "Menunggu Validasi Admin" && !activePlacementByStudent.has(p.studentId)) {
        activePlacementByStudent.set(p.studentId, p);
      }
    }
    const normalizedRows = [];
    for (const row of cleanRows) {
      const activePlc = activePlacementByStudent.get(row.studentId);
      if (activePlc && activePlc.id !== row.placementId) {
        const incomingPlc = allPlacements.find((p) => p.id === row.placementId);
        if (incomingPlc && incomingPlc.locationId !== activePlc.locationId) {
          return {
            ok: false,
            message: `Pencegahan double shift: ${row.studentName} saat ini aktif pada penempatan lain. Periksa kembali tempat aktif siswa sebelum memetakan jadwal.`
          };
        }
        normalizedRows.push({ ...row, placementId: activePlc.id });
      } else {
        normalizedRows.push(row);
      }
    }
    if (actor.role === "admin_industri") {
      const [padm] = await db.select().from(practiceAdmins).where(eq5(practiceAdmins.userId, actor.id)).limit(1);
      if (padm) {
        const ownPlacements = allPlacements.filter(
          (p) => p.locationId === padm.locationId
        );
        const allowedStu = new Set(ownPlacements.map((p) => p.studentId));
        const invalidRow = normalizedRows.find((r) => !allowedStu.has(r.studentId));
        if (invalidRow) {
          return {
            ok: false,
            message: `Siswa ${invalidRow.studentName} tidak terdaftar di lokasi praktik Anda.`
          };
        }
      }
    }
    const existingAll = await db.select().from(schedules);
    const existingByKey = /* @__PURE__ */ new Map();
    for (const s of existingAll) {
      const key = `${s.studentId}::${s.date}`;
      const list = existingByKey.get(key) ?? [];
      list.push(s);
      existingByKey.set(key, list);
    }
    let updatedCount = 0;
    let createdCount = 0;
    let dedupedDbCount = 0;
    const toUpdate = [];
    const toDeleteIds = [];
    const toInsert = [];
    for (const row of normalizedRows) {
      const key = `${row.studentId}::${row.date}`;
      const matches = existingByKey.get(key);
      if (matches && matches.length > 0) {
        const primary = matches[0];
        toUpdate.push({ id: primary.id, row });
        updatedCount++;
        for (let i = 1; i < matches.length; i++) {
          toDeleteIds.push(matches[i].id);
          dedupedDbCount++;
        }
      } else {
        const deterministicId = `sch-${row.studentId}-${row.date}`;
        toInsert.push({
          id: deterministicId,
          placementId: row.placementId,
          studentId: row.studentId,
          date: row.date,
          shiftName: row.shiftName,
          startTime: row.startTime,
          endTime: row.endTime,
          taskRole: row.taskRole,
          isHoliday: row.isHoliday
        });
        createdCount++;
      }
    }
    await db.transaction(async (tx) => {
      if (toDeleteIds.length > 0) {
        for (let i = 0; i < toDeleteIds.length; i += 100) {
          const chunk = toDeleteIds.slice(i, i + 100);
          await tx.delete(schedules).where(inArray4(schedules.id, chunk));
        }
      }
      if (toInsert.length > 0) {
        for (let i = 0; i < toInsert.length; i += 100) {
          const chunk = toInsert.slice(i, i + 100);
          await tx.insert(schedules).values(chunk).onConflictDoNothing();
        }
      }
      for (let i = 0; i < toUpdate.length; i += 25) {
        const chunk = toUpdate.slice(i, i + 25);
        await Promise.all(
          chunk.map(
            ({ id, row }) => tx.update(schedules).set({
              placementId: row.placementId,
              shiftName: row.shiftName,
              startTime: row.startTime,
              endTime: row.endTime,
              taskRole: row.taskRole,
              isHoliday: row.isHoliday
            }).where(eq5(schedules.id, id))
          )
        );
      }
    });
    const studentNames = Array.from(new Set(normalizedRows.map((r) => r.studentName))).slice(0, 3).join(", ");
    await insertActivityLog(
      buildAuditEntry(actor, {
        action: "Pemetaan Jadwal Bulanan Siswa",
        module: "Jadwal",
        recordId: sourceFileName || "pemetaan_jadwal",
        beforeData: `${existingAll.length} total entri jadwal`,
        afterData: `${normalizedRows.length} hari dipetakan (${createdCount} baru, ${updatedCount} diperbarui${dedupedDbCount > 0 ? `, ${dedupedDbCount} duplikat dirapikan` : ""}) \xB7 Siswa: ${studentNames}`,
        reason: `Pemetaan jadwal 1 bulan (${sourceFileName}) sebagai pedoman absen masuk & keluar`,
        result: "Berhasil",
        isFlagged: true,
        flagLabel: "Pemetaan Jadwal Bulanan"
      })
    );
    return {
      ok: true,
      count: normalizedRows.length,
      message: `Berhasil memetakan ${normalizedRows.length} jadwal harian (${createdCount} baru, ${updatedCount} diperbarui${dedupedDbCount > 0 ? `, ${dedupedDbCount} duplikat dirapikan` : ""}).`
    };
  } catch (error) {
    console.error("importMonthlySchedulesDb failed:", error);
    throw new Error("Gagal mengimpor jadwal bulanan.", { cause: error });
  }
}
async function updateDailyScheduleDb(actor, input) {
  try {
    if (!["admin_industri", "guru", "super_admin"].includes(actor.role)) {
      return {
        ok: false,
        message: "Hanya Admin Tempat Praktik, Guru, atau Super Admin yang dapat mengubah jadwal shift."
      };
    }
    const [target] = await db.select().from(schedules).where(eq5(schedules.id, input.scheduleId)).limit(1);
    if (!target) {
      return { ok: false, message: "Jadwal harian tidak ditemukan." };
    }
    if (!input.isHoliday && (!input.startTime || !input.endTime)) {
      return { ok: false, message: "Jam masuk dan jam pulang shift wajib diisi." };
    }
    const [stu] = await db.select().from(students).where(eq5(students.id, target.studentId)).limit(1);
    await db.update(schedules).set({
      shiftName: input.shiftName.trim() || target.shiftName,
      startTime: input.isHoliday ? "00:00" : input.startTime,
      endTime: input.isHoliday ? "00:00" : input.endTime,
      taskRole: input.taskRole.trim() || target.taskRole,
      isHoliday: input.isHoliday
    }).where(eq5(schedules.id, input.scheduleId));
    await insertActivityLog(
      buildAuditEntry(actor, {
        action: `Edit Shift Harian (${stu?.name ?? target.studentId})`,
        module: "Jadwal",
        recordId: target.id,
        beforeData: `${stu?.name ?? target.studentId} (${target.date}): ${target.isHoliday ? "Libur" : `${target.shiftName} ${target.startTime}-${target.endTime} [${target.taskRole ?? "-"}]`}`,
        afterData: `${stu?.name ?? target.studentId} (${target.date}): ${input.isHoliday ? "Libur" : `${input.shiftName} ${input.startTime}-${input.endTime} [${input.taskRole}]`}`,
        reason: input.reason.trim() || "Penyesuaian jadwal shift harian",
        result: "Berhasil",
        isFlagged: true,
        flagLabel: "Perubahan Shift Harian"
      })
    );
    return {
      ok: true,
      message: `Jadwal ${stu?.name ?? "siswa"} tanggal ${target.date} berhasil diperbarui dan ditandai pada histori.`
    };
  } catch (error) {
    console.error("updateDailyScheduleDb failed:", error);
    throw new Error("Gagal memperbarui jadwal harian.", { cause: error });
  }
}
async function deleteDailyScheduleDb(actor, scheduleId, reason) {
  try {
    if (!["admin_industri", "guru", "super_admin"].includes(actor.role)) {
      return {
        ok: false,
        message: "Hanya Admin Tempat Praktik, Guru, atau Super Admin yang dapat menghapus jadwal shift."
      };
    }
    const cleanReason = reason.trim();
    if (cleanReason.length < 5) {
      return {
        ok: false,
        message: "Alasan penghapusan jadwal wajib diisi minimal 5 karakter."
      };
    }
    const [target] = await db.select().from(schedules).where(eq5(schedules.id, scheduleId)).limit(1);
    if (!target) {
      return { ok: false, message: "Jadwal harian tidak ditemukan." };
    }
    const [plc] = await db.select().from(placements).where(eq5(placements.id, target.placementId)).limit(1);
    const authCheck = await assertCanManageStudentRecord(
      actor,
      target.studentId,
      plc?.locationId
    );
    if (!authCheck.ok) return authCheck;
    const [stu] = await db.select().from(students).where(eq5(students.id, target.studentId)).limit(1);
    const [existingAtt] = await db.select({ id: attendanceRecords.id }).from(attendanceRecords).where(
      and4(
        eq5(attendanceRecords.studentId, target.studentId),
        eq5(attendanceRecords.date, target.date)
      )
    ).limit(1);
    await db.delete(schedules).where(eq5(schedules.id, target.id));
    await insertActivityLog(
      buildAuditEntry(actor, {
        action: `Hapus Jadwal Harian (${stu?.name ?? target.studentId})`,
        module: "Jadwal",
        recordId: target.id,
        beforeData: `${stu?.name ?? target.studentId} (${target.date}): ${target.isHoliday ? "Libur" : `${target.shiftName} ${target.startTime}-${target.endTime}`}`,
        afterData: existingAtt ? "Jadwal dihapus (data absensi tetap tersimpan)" : "Jadwal dihapus permanen",
        reason: cleanReason,
        result: "Berhasil",
        isFlagged: true,
        flagLabel: "Hapus Jadwal"
      })
    );
    return {
      ok: true,
      message: existingAtt ? `Jadwal ${stu?.name ?? "siswa"} tanggal ${target.date} berhasil dihapus. Catatan absensi yang sudah ada tetap aman tersimpan.` : `Jadwal ${stu?.name ?? "siswa"} tanggal ${target.date} berhasil dihapus.`
    };
  } catch (error) {
    console.error("deleteDailyScheduleDb failed:", error);
    throw new Error("Gagal menghapus jadwal harian.", { cause: error });
  }
}
async function deleteSchedulesBulkDb(actor, input) {
  try {
    if (!["admin_industri", "guru", "super_admin"].includes(actor.role)) {
      return {
        ok: false,
        message: "Hanya Admin Tempat Praktik, Guru, atau Super Admin yang dapat menghapus jadwal."
      };
    }
    const cleanReason = (input.reason ?? "").trim();
    if (cleanReason.length < 5) {
      return {
        ok: false,
        message: "Alasan penghapusan jadwal wajib diisi minimal 5 karakter."
      };
    }
    const cleanMonth = (input.month ?? "").trim();
    const cleanStart = (input.startDate ?? "").trim();
    const cleanEnd = (input.endDate ?? "").trim();
    const hasMonth = /^\d{4}-\d{2}$/.test(cleanMonth);
    const hasRange = /^\d{4}-\d{2}-\d{2}$/.test(cleanStart) && /^\d{4}-\d{2}-\d{2}$/.test(cleanEnd);
    if (!hasMonth && !hasRange) {
      return {
        ok: false,
        message: "Pilih bulan (YYYY-MM) atau rentang tanggal yang valid untuk menghapus jadwal."
      };
    }
    if (hasRange && cleanStart > cleanEnd) {
      return {
        ok: false,
        message: "Tanggal mulai tidak boleh melebihi tanggal akhir."
      };
    }
    const [allSchedules, allStudents, allPlacements] = await Promise.all([
      db.select().from(schedules),
      db.select().from(students),
      db.select().from(placements)
    ]);
    const plcById = new Map(allPlacements.map((p) => [p.id, p]));
    const stuById = new Map(allStudents.map((s) => [s.id, s]));
    let allowedLocationId = null;
    let allowedTeacherId = null;
    if (actor.role === "admin_industri") {
      const [padm] = await db.select().from(practiceAdmins).where(eq5(practiceAdmins.userId, actor.id)).limit(1);
      if (!padm) {
        return { ok: false, message: "Profil Admin Tempat Praktik tidak ditemukan." };
      }
      allowedLocationId = padm.locationId;
    } else if (actor.role === "guru") {
      const [tch] = await db.select().from(teachers).where(eq5(teachers.userId, actor.id)).limit(1);
      if (!tch) {
        return { ok: false, message: "Profil Guru Pembimbing tidak ditemukan." };
      }
      allowedTeacherId = tch.id;
    }
    const cleanStudentId = input.studentId && input.studentId !== "all" ? input.studentId.trim() : "";
    const cleanLocationId = input.locationId && input.locationId !== "all" ? input.locationId.trim() : "";
    const targets = allSchedules.filter((sch) => {
      if (hasRange) {
        if (sch.date < cleanStart || sch.date > cleanEnd) return false;
      } else if (!sch.date.startsWith(`${cleanMonth}-`)) {
        return false;
      }
      if (cleanStudentId && sch.studentId !== cleanStudentId) return false;
      const plc = plcById.get(sch.placementId);
      const stu = stuById.get(sch.studentId);
      if (cleanLocationId && plc?.locationId !== cleanLocationId) return false;
      if (allowedLocationId && plc?.locationId !== allowedLocationId) return false;
      if (allowedTeacherId && stu?.teacherId !== allowedTeacherId && plc?.teacherId !== allowedTeacherId) {
        return false;
      }
      return true;
    });
    if (targets.length === 0) {
      return {
        ok: false,
        message: "Tidak ada jadwal yang cocok dengan filter dan cakupan akses Anda."
      };
    }
    const targetIds = targets.map((t) => t.id);
    await db.transaction(async (tx) => {
      for (let i = 0; i < targetIds.length; i += 100) {
        await tx.delete(schedules).where(inArray4(schedules.id, targetIds.slice(i, i + 100)));
      }
    });
    const studentIds = Array.from(new Set(targets.map((t) => t.studentId)));
    const allAtt = await db.select({ studentId: attendanceRecords.studentId, date: attendanceRecords.date }).from(attendanceRecords).where(inArray4(attendanceRecords.studentId, studentIds));
    const attKeys = new Set(allAtt.map((a) => `${a.studentId}::${a.date}`));
    const withAttendanceCount = targets.filter((t) => attKeys.has(`${t.studentId}::${t.date}`)).length;
    const periodDesc = hasRange ? `${cleanStart} s.d. ${cleanEnd}` : `Bulan ${cleanMonth}`;
    const targetStuLabel = cleanStudentId ? stuById.get(cleanStudentId)?.name ?? cleanStudentId : `${studentIds.length} siswa`;
    await insertActivityLog(
      buildAuditEntry(actor, {
        action: `Hapus Jadwal Masal (${targets.length} entri)`,
        module: "Jadwal",
        recordId: hasRange ? `${cleanStart}_${cleanEnd}` : cleanMonth,
        beforeData: `${targets.length} jadwal (${periodDesc} \xB7 ${targetStuLabel})`,
        afterData: withAttendanceCount > 0 ? `Dihapus (${withAttendanceCount} hari tetap menyimpan catatan absensi)` : "Dihapus permanen",
        reason: cleanReason,
        result: "Berhasil",
        isFlagged: true,
        flagLabel: "Hapus Jadwal Masal"
      })
    );
    return {
      ok: true,
      count: targets.length,
      message: `Berhasil menghapus ${targets.length} jadwal (${periodDesc} \xB7 ${targetStuLabel}).${withAttendanceCount > 0 ? ` ${withAttendanceCount} catatan absensi yang sudah ada tetap aman tersimpan.` : ""}`
    };
  } catch (error) {
    console.error("deleteSchedulesBulkDb failed:", error);
    throw new Error("Gagal menghapus jadwal secara masal.", { cause: error });
  }
}
async function swapDailyShiftsDb(actor, scheduleIdA, scheduleIdB, reason) {
  try {
    if (!["admin_industri", "guru", "super_admin"].includes(actor.role)) {
      return {
        ok: false,
        message: "Hanya Admin Tempat Praktik, Guru, atau Super Admin yang dapat menukar shift."
      };
    }
    if (!reason.trim() || reason.trim().length < 4) {
      return {
        ok: false,
        message: "Alasan tukar shift wajib diisi minimal 4 karakter."
      };
    }
    const allSchedulesRows = await db.select().from(schedules);
    const domainSchedules = allSchedulesRows.map((s) => ({
      id: s.id,
      placementId: s.placementId,
      studentId: s.studentId,
      date: s.date,
      shiftName: s.shiftName,
      startTime: s.startTime,
      endTime: s.endTime,
      taskRole: s.taskRole ?? void 0,
      isHoliday: s.isHoliday
    }));
    const a = domainSchedules.find((s) => s.id === scheduleIdA);
    const b = domainSchedules.find((s) => s.id === scheduleIdB);
    const swapped = swapScheduleShifts(domainSchedules, scheduleIdA, scheduleIdB);
    if (!a || !b || !swapped) {
      return {
        ok: false,
        message: "Pilih dua jadwal shift yang berbeda untuk ditukar."
      };
    }
    const nextA = swapped.find((s) => s.id === scheduleIdA);
    const nextB = swapped.find((s) => s.id === scheduleIdB);
    await db.update(schedules).set({
      shiftName: nextA.shiftName,
      startTime: nextA.startTime,
      endTime: nextA.endTime,
      taskRole: nextA.taskRole ?? null,
      isHoliday: Boolean(nextA.isHoliday)
    }).where(eq5(schedules.id, scheduleIdA));
    await db.update(schedules).set({
      shiftName: nextB.shiftName,
      startTime: nextB.startTime,
      endTime: nextB.endTime,
      taskRole: nextB.taskRole ?? null,
      isHoliday: Boolean(nextB.isHoliday)
    }).where(eq5(schedules.id, scheduleIdB));
    const [stuA] = await db.select().from(students).where(eq5(students.id, a.studentId)).limit(1);
    const [stuB] = await db.select().from(students).where(eq5(students.id, b.studentId)).limit(1);
    await insertActivityLog(
      buildAuditEntry(actor, {
        action: "Tukar Shift Praktik",
        module: "Jadwal",
        recordId: `${a.id}<->${b.id}`,
        beforeData: `${stuA?.name ?? a.studentId} (${a.date}: ${a.shiftName}) <-> ${stuB?.name ?? b.studentId} (${b.date}: ${b.shiftName})`,
        afterData: `${stuA?.name ?? a.studentId} (${a.date}: ${b.shiftName}) <-> ${stuB?.name ?? b.studentId} (${b.date}: ${a.shiftName})`,
        reason: reason.trim(),
        result: "Berhasil",
        isFlagged: true,
        flagLabel: "Tukar Shift Praktik"
      })
    );
    return {
      ok: true,
      message: `Shift berhasil ditukar antara ${stuA?.name ?? a.studentId} (${a.date}) dan ${stuB?.name ?? b.studentId} (${b.date}).`
    };
  } catch (error) {
    console.error("swapDailyShiftsDb failed:", error);
    throw new Error("Gagal menukar shift praktik.", { cause: error });
  }
}
async function assignStudentTeacherDb(actor, input) {
  try {
    if (actor.role !== "guru" && actor.role !== "super_admin") {
      return { ok: false, message: "Hanya Guru atau Super Admin yang dapat memetakan siswa bimbingan." };
    }
    const [stu] = await db.select().from(students).where(eq5(students.id, input.studentId)).limit(1);
    if (!stu) {
      return { ok: false, message: "Data siswa tidak ditemukan." };
    }
    let resolvedTeacherId = input.teacherId?.trim() || "";
    if (actor.role === "guru") {
      const [myTeacher] = await db.select().from(teachers).where(eq5(teachers.userId, actor.id)).limit(1);
      if (!myTeacher) {
        return { ok: false, message: "Profil guru tidak ditemukan untuk akun Anda." };
      }
      resolvedTeacherId = myTeacher.id;
    }
    const [tch] = await db.select().from(teachers).where(eq5(teachers.id, resolvedTeacherId)).limit(1);
    if (!tch) {
      return { ok: false, message: "Guru pembimbing tujuan tidak ditemukan." };
    }
    const prevTeacherId = stu.teacherId;
    await db.update(students).set({ teacherId: tch.id }).where(eq5(students.id, stu.id));
    await db.update(placements).set({ teacherId: tch.id }).where(eq5(placements.studentId, stu.id));
    await insertActivityLog(
      buildAuditEntry(actor, {
        action: `Pemetaan Guru Pembimbing (${stu.name})`,
        module: "Guru",
        recordId: stu.id,
        beforeData: `Teacher ID: ${prevTeacherId}`,
        afterData: `Guru Pembimbing: ${tch.name} (${tch.id})`,
        reason: actor.role === "guru" ? "Guru memilih siswa ke daftar bimbingan" : "Pemetaan pembimbing oleh Super Admin",
        result: "Berhasil"
      })
    );
    return {
      ok: true,
      message: `${stu.name} kini dipetakan ke guru pembimbing ${tch.name}.`
    };
  } catch (error) {
    console.error("assignStudentTeacherDb failed:", error);
    throw new Error("Gagal memetakan guru pembimbing.", { cause: error });
  }
}
async function bulkAssignStudentTeacherDb(actor, input) {
  try {
    if (actor.role !== "guru" && actor.role !== "super_admin") {
      return {
        ok: false,
        message: "Hanya Guru Pembimbing atau Super Admin yang dapat memilih siswa bimbingan."
      };
    }
    const cleanIds = normalizeUniqueIdSelection(input.studentIds ?? []);
    if (cleanIds.length === 0) {
      return {
        ok: false,
        message: "Centang minimal 1 siswa pada daftar tabel terlebih dahulu."
      };
    }
    let resolvedTeacherId = (input.teacherId ?? "").trim();
    if (actor.role === "guru") {
      const [myTeacher] = await db.select().from(teachers).where(eq5(teachers.userId, actor.id)).limit(1);
      if (!myTeacher) {
        return { ok: false, message: "Profil guru tidak ditemukan untuk akun Anda." };
      }
      resolvedTeacherId = myTeacher.id;
    }
    const [tch] = await db.select().from(teachers).where(eq5(teachers.id, resolvedTeacherId)).limit(1);
    if (!tch) {
      return { ok: false, message: "Guru pembimbing tujuan tidak ditemukan." };
    }
    const targetStudents = await db.select().from(students).where(inArray4(students.id, cleanIds));
    if (targetStudents.length === 0) {
      return { ok: false, message: "Siswa yang dicentang tidak ditemukan." };
    }
    const targetIds = targetStudents.map((s) => s.id);
    await db.update(students).set({ teacherId: tch.id }).where(inArray4(students.id, targetIds));
    await db.update(placements).set({ teacherId: tch.id }).where(inArray4(placements.studentId, targetIds));
    const namesSummary = targetStudents.map((s) => s.name).slice(0, 6).join(", ");
    await insertActivityLog(
      buildAuditEntry(actor, {
        action: `Pemetaan Siswa Bimbingan Masal (${targetStudents.length} siswa)`,
        module: "Guru",
        recordId: `bulk-tch-${tch.id}`,
        beforeData: null,
        afterData: `Guru Pembimbing: ${tch.name} \xB7 Siswa: ${namesSummary}${targetStudents.length > 6 ? ", ..." : ""}`,
        reason: actor.role === "guru" ? "Guru memilih beberapa siswa ke daftar bimbingan melalui centang tabel" : "Pemetaan pembimbing masal oleh Super Admin",
        result: "Berhasil"
      })
    );
    return {
      ok: true,
      count: targetStudents.length,
      message: `${targetStudents.length} siswa berhasil ditetapkan ke guru pembimbing ${tch.name}.`
    };
  } catch (error) {
    console.error("bulkAssignStudentTeacherDb failed:", error);
    throw new Error("Gagal menetapkan siswa bimbingan secara masal.", { cause: error });
  }
}
async function bulkSavePlacementsDb(actor, input) {
  try {
    if (!["super_admin", "guru"].includes(actor.role)) {
      return {
        ok: false,
        message: actor.role === "admin_industri" ? "Admin Tempat Praktik tidak dapat menambahkan penempatan siswa baru. Penempatan siswa dilakukan oleh Guru Pembimbing." : "Tidak memiliki izin menempatkan siswa."
      };
    }
    const cleanIds = normalizeUniqueIdSelection(input.studentIds ?? []);
    if (cleanIds.length === 0) {
      return {
        ok: false,
        message: "Centang minimal 1 siswa pada daftar tabel terlebih dahulu."
      };
    }
    if (!input.locationId) {
      return { ok: false, message: "Pilih Tempat Praktik tujuan terlebih dahulu." };
    }
    const today = getTodayIsoDate();
    const allStudents = await db.select().from(students).where(inArray4(students.id, cleanIds));
    const studentMap = new Map(allStudents.map((s) => [s.id, s]));
    let resolvedActorTeacherId = input.teacherId?.trim() || "";
    if (actor.role === "guru") {
      const [myTeacher] = await db.select().from(teachers).where(eq5(teachers.userId, actor.id)).limit(1);
      if (myTeacher) resolvedActorTeacherId = myTeacher.id;
    }
    let successCount = 0;
    const failures = [];
    for (const stuId of cleanIds) {
      const stu = studentMap.get(stuId);
      if (!stu) {
        failures.push(`${stuId}: data siswa tidak ditemukan`);
        continue;
      }
      const result = await savePlacementDb(actor, {
        studentId: stu.id,
        locationId: input.locationId,
        practiceAdminId: input.practiceAdminId ?? "",
        teacherId: resolvedActorTeacherId || stu.teacherId,
        startDate: input.startDate || today,
        endDate: input.endDate || addDaysIso(today, 60),
        shiftName: input.shiftName,
        checkInStart: input.checkInStart,
        checkOutEnd: input.checkOutEnd,
        assignedDivision: input.assignedDivision,
        reason: input.reason || "Penempatan masal dari daftar tabel siswa",
        pullFromPrevious: Boolean(input.pullFromPrevious)
      });
      if (result.ok) {
        successCount += 1;
      } else {
        failures.push(`${stu.name}: ${result.message}`);
      }
    }
    if (successCount === 0) {
      return {
        ok: false,
        count: 0,
        message: failures[0] || "Tidak ada penempatan siswa yang berhasil disimpan."
      };
    }
    if (successCount > 1) {
      await insertActivityLog(
        buildAuditEntry(actor, {
          action: `Penempatan Masal Siswa (${successCount} siswa)`,
          module: "Penempatan",
          recordId: `bulk-plc-${Date.now()}`,
          beforeData: null,
          afterData: `Lokasi: ${input.locationId} \xB7 Shift: ${input.shiftName}${input.assignedDivision ? ` \xB7 Divisi: ${input.assignedDivision}` : ""}`,
          reason: input.reason || "Penempatan masal dari daftar tabel siswa",
          result: "Berhasil",
          isFlagged: true,
          flagLabel: "Penempatan Masal"
        })
      );
    }
    const failNote = failures.length > 0 ? ` (${failures.length} dilewati: ${failures[0]})` : "";
    const firstStuId = cleanIds[0];
    const sup = await resolveStudentSupervisorsForReminder(firstStuId, {
      locationId: input.locationId,
      practiceAdminId: input.practiceAdminId,
      teacherId: resolvedActorTeacherId
    });
    const contactReminder = buildNamedSupervisorReminder({
      actionLabel: `penempatan / pindah praktik (${successCount} siswa)`,
      studentName: successCount === 1 ? sup.studentName : `${successCount} siswa terpilih`,
      adminName: sup.adminName,
      teacherName: sup.teacherName
    });
    return {
      ok: true,
      count: successCount,
      contactReminder,
      message: (actor.role === "guru" ? `${successCount} siswa berhasil diajukan penempatannya (Menunggu konfirmasi Admin: ${sup.adminName}).${failNote}` : `${successCount} siswa berhasil ditempatkan ke lokasi praktik.${failNote}`) + ` ${contactReminder.message}`
    };
  } catch (error) {
    console.error("bulkSavePlacementsDb failed:", error);
    throw new Error("Gagal menyimpan penempatan siswa secara masal.", { cause: error });
  }
}
async function bulkUpdatePlacementDivisionsDb(actor, input) {
  try {
    if (!["admin_industri", "super_admin", "guru"].includes(actor.role)) {
      return {
        ok: false,
        message: "Tidak memiliki hak akses untuk menetapkan bagian / divisi siswa."
      };
    }
    const normalized = normalizeBulkDivisionAssignments(input.assignments ?? []);
    if (normalized.error || normalized.valid.length === 0) {
      return {
        ok: false,
        message: normalized.error || "Data bagian / divisi siswa tidak valid."
      };
    }
    const targetPlacementIds = normalized.valid.map((v) => v.placementId);
    const placementRows = await db.select().from(placements).where(inArray4(placements.id, targetPlacementIds));
    const plcMap = new Map(placementRows.map((p) => [p.id, p]));
    let allowedLocationId = null;
    if (actor.role === "admin_industri") {
      const [padm] = await db.select().from(practiceAdmins).where(eq5(practiceAdmins.userId, actor.id)).limit(1);
      if (!padm) {
        return { ok: false, message: "Profil Admin Tempat Praktik tidak ditemukan." };
      }
      allowedLocationId = padm.locationId;
    }
    let allowedTeacherId = null;
    if (actor.role === "guru") {
      const [tch] = await db.select().from(teachers).where(eq5(teachers.userId, actor.id)).limit(1);
      if (!tch) {
        return { ok: false, message: "Profil Guru Pembimbing tidak ditemukan." };
      }
      allowedTeacherId = tch.id;
    }
    const studentRows = await db.select().from(students);
    const stuMap = new Map(studentRows.map((s) => [s.id, s]));
    const today = getTodayIsoDate();
    let updatedCount = 0;
    const beforeParts = [];
    const summaryParts = [];
    for (const item of normalized.valid) {
      const plc = plcMap.get(item.placementId);
      if (!plc) continue;
      if (allowedLocationId && plc.locationId !== allowedLocationId) {
        return {
          ok: false,
          message: "Anda hanya dapat mengatur bagian/divisi untuk siswa di tempat praktik Anda."
        };
      }
      const stu = stuMap.get(plc.studentId);
      if (allowedTeacherId && stu?.teacherId !== allowedTeacherId) {
        return {
          ok: false,
          message: "Guru hanya dapat mengatur bagian/divisi untuk siswa bimbingannya."
        };
      }
      const prevDivision = plc.assignedDivision || "(Belum diatur)";
      await db.update(placements).set({ assignedDivision: item.assignedDivision }).where(eq5(placements.id, plc.id));
      const futureSchedules = await db.select().from(schedules).where(eq5(schedules.placementId, plc.id));
      for (const sch of futureSchedules) {
        if (sch.date >= today && !sch.isHoliday) {
          await db.update(schedules).set({ taskRole: item.assignedDivision }).where(eq5(schedules.id, sch.id));
        }
      }
      updatedCount += 1;
      if (beforeParts.length < 5) {
        beforeParts.push(`${stu?.name ?? plc.studentId}: ${prevDivision}`);
      }
      if (summaryParts.length < 5) {
        summaryParts.push(
          `${stu?.name ?? plc.studentId}: ${item.assignedDivision || "(Dikosongkan)"}`
        );
      }
    }
    if (updatedCount === 0) {
      return {
        ok: false,
        message: "Tidak ada data penempatan aktif yang diperbarui."
      };
    }
    await insertActivityLog(
      buildAuditEntry(actor, {
        action: `Simpan Penempatan Bagian / Divisi (${updatedCount} siswa)`,
        module: "Penempatan",
        recordId: updatedCount === 1 ? normalized.valid[0].placementId : `bulk-div-${Date.now()}`,
        beforeData: `${beforeParts.join("; ")}${updatedCount > 5 ? ", ..." : ""}`,
        afterData: `${summaryParts.join("; ")}${updatedCount > 5 ? ", ..." : ""}`,
        reason: "Penetapan tempat bertugas / divisi / bagian siswa di tempat praktik",
        result: "Berhasil"
      })
    );
    return {
      ok: true,
      count: updatedCount,
      message: updatedCount === 1 ? `Bagian / divisi bertugas (${summaryParts[0]}) berhasil disimpan.` : `Bagian / divisi bertugas untuk ${updatedCount} siswa berhasil disimpan dan disinkronkan ke jadwal.`
    };
  } catch (error) {
    console.error("bulkUpdatePlacementDivisionsDb failed:", error);
    throw new Error("Gagal menyimpan bagian / divisi siswa.", { cause: error });
  }
}
async function validatePlacementByAdminDb(actor, input) {
  try {
    if (actor.role !== "admin_industri" && actor.role !== "super_admin") {
      return { ok: false, message: "Hanya Admin Tempat Praktik atau Super Admin yang dapat memvalidasi penempatan." };
    }
    const [plc] = await db.select().from(placements).where(eq5(placements.id, input.placementId)).limit(1);
    if (!plc) {
      return { ok: false, message: "Data penempatan tidak ditemukan." };
    }
    let boundAdminId = plc.practiceAdminId;
    if (actor.role === "admin_industri") {
      const [padm] = await db.select().from(practiceAdmins).where(eq5(practiceAdmins.userId, actor.id)).limit(1);
      if (!padm || padm.locationId !== plc.locationId) {
        return {
          ok: false,
          message: "Admin Tempat Praktik hanya dapat memvalidasi siswa yang ditempatkan di lokasinya."
        };
      }
      boundAdminId = padm.id;
    }
    const nextStatus = input.decision === "Ditolak" ? "Ditolak" : "Aktif";
    await db.update(placements).set({
      status: nextStatus,
      practiceAdminId: boundAdminId
    }).where(eq5(placements.id, plc.id));
    let scheduleSyncSummary = "";
    if (nextStatus === "Aktif") {
      const syncResult = await syncDefaultSchedulesForPlacement(
        {
          id: plc.id,
          studentId: plc.studentId,
          locationId: plc.locationId,
          startDate: plc.startDate,
          endDate: plc.endDate,
          shiftName: plc.shiftName,
          checkInStart: plc.checkInStart,
          checkOutEnd: plc.checkOutEnd,
          assignedDivision: plc.assignedDivision
        },
        { replaceFuture: true }
      );
      scheduleSyncSummary = ` \xB7 Jadwal default otomatis: ${syncResult.shiftName} (${syncResult.startTime}\u2013${syncResult.endTime}, Minggu Libur, ${syncResult.created} dibuat / ${syncResult.updated} diperbarui)`;
    }
    const [stu] = await db.select().from(students).where(eq5(students.id, plc.studentId)).limit(1);
    await insertActivityLog(
      buildAuditEntry(actor, {
        action: `Validasi Penempatan Siswa (${nextStatus})`,
        module: "Penempatan",
        recordId: plc.id,
        beforeData: `Status: ${plc.status}`,
        afterData: `${stu?.name ?? plc.studentId} \xB7 Status: ${nextStatus}${scheduleSyncSummary}`,
        reason: input.note?.trim() || (actor.role === "super_admin" ? "Konfirmasi penempatan siswa oleh Super Admin" : `Validasi penempatan siswa oleh Admin Tempat Praktik (${actor.name})`),
        result: "Berhasil",
        isFlagged: true,
        flagLabel: `Penempatan ${nextStatus}`
      })
    );
    const confirmerLabel = actor.role === "super_admin" ? `Super Admin (${actor.name})` : `Admin Tempat Praktik (${actor.name})`;
    return {
      ok: true,
      message: nextStatus === "Aktif" ? `Penempatan ${stu?.name ?? "siswa"} dikonfirmasi oleh ${confirmerLabel} dan berstatus Aktif. Jadwal default sesuai shift tempat praktik (hari Minggu Libur) telah dibuat otomatis.` : `Penempatan ${stu?.name ?? "siswa"} ditandai Ditolak oleh ${confirmerLabel}.`
    };
  } catch (error) {
    console.error("validatePlacementByAdminDb failed:", error);
    throw new Error("Gagal memvalidasi penempatan siswa.", { cause: error });
  }
}
var init_placementsAndSchedules = __esm({
  "src/db/mutations/placementsAndSchedules.ts"() {
    init_seedData();
    init_rules();
    init_googleMapsUrl();
    init_db();
    init_repository();
    init_schema();
    init_shared();
  }
});

// src/db/mutations/usersAndAdmin.ts
import { and as and5, eq as eq6 } from "drizzle-orm";
async function submitLeaveOrSickRequestDb(actor, input) {
  try {
    const stuCheck = await resolveActorStudent(actor, input.studentId);
    if (stuCheck === "FORBIDDEN") {
      return { ok: false, message: "Tidak diizinkan mengajukan izin untuk siswa lain." };
    }
    const [placement] = await db.select().from(placements).where(and5(eq6(placements.studentId, input.studentId), eq6(placements.status, "Aktif"))).limit(1);
    if (!placement) {
      return { ok: false, message: "Penempatan aktif tidak ditemukan." };
    }
    const today = getTodayIsoDate();
    const evalRes = evaluateLeaveOrSickRequest({
      kind: input.kind,
      targetDate: input.targetDate,
      submittedDate: today,
      attachmentName: input.attachmentName,
      attachmentUrl: input.attachmentUrl,
      reason: input.reason
    });
    if (!evalRes.valid) {
      return { ok: false, message: evalRes.error || "Pengajuan belum lengkap." };
    }
    const reqId = `req-${Date.now()}`;
    await db.insert(leaveRequests).values({
      id: reqId,
      kind: input.kind,
      studentId: input.studentId,
      placementId: placement.id,
      targetDate: input.targetDate,
      durationDays: Math.max(1, input.durationDays),
      reason: input.reason.trim(),
      letterType: input.letterType,
      attachmentName: evalRes.resolvedAttachmentName || input.attachmentName.trim(),
      attachmentUrl: evalRes.normalizedUrl,
      isLateRequest: evalRes.isLateRequest,
      status: evalRes.initialStatus,
      submittedAt: nowIso(),
      reviewedByUserId: null,
      reviewNote: null
    });
    await insertActivityLog(
      buildAuditEntry(actor, {
        action: input.kind === "izin" ? "Pengajuan Izin" : "Pengajuan Sakit",
        module: input.kind === "izin" ? "Izin" : "Sakit",
        recordId: reqId,
        beforeData: null,
        afterData: `Tanggal: ${input.targetDate} \xB7 Status: ${evalRes.initialStatus}`,
        reason: input.reason.trim(),
        result: "Berhasil"
      })
    );
    const sup = await resolveStudentSupervisorsForReminder(input.studentId, placement);
    const contactReminder = buildNamedSupervisorReminder({
      actionLabel: input.kind === "izin" ? `mengajukan izin (${input.targetDate})` : `mengajukan sakit (${input.targetDate})`,
      studentName: sup.studentName,
      adminName: sup.adminName,
      teacherName: sup.teacherName
    });
    return {
      ok: true,
      contactReminder,
      message: (evalRes.isLateRequest ? "Pengajuan terkirim sebagai Late Submission (< H-1) dan memerlukan persetujuan khusus." : "Pengajuan berhasil dikirim untuk verifikasi.") + ` ${contactReminder.message}`
    };
  } catch (error) {
    console.error("submitLeaveOrSickRequestDb failed:", error);
    throw new Error("Gagal menyimpan pengajuan izin/sakit.", { cause: error });
  }
}
async function reviewLeaveOrSickRequestDb(actor, requestId, decision, note) {
  try {
    const [req] = await db.select().from(leaveRequests).where(eq6(leaveRequests.id, requestId)).limit(1);
    if (!req) return { ok: false, message: "Pengajuan tidak ditemukan." };
    const [placement] = await db.select().from(placements).where(eq6(placements.id, req.placementId)).limit(1);
    await db.update(leaveRequests).set({
      status: decision,
      reviewedByUserId: actor.id,
      reviewNote: note.trim() || null
    }).where(eq6(leaveRequests.id, requestId));
    if (decision === "Approved" && placement) {
      const newStatus = req.kind === "izin" ? "Izin" : "Sakit";
      for (let i = 0; i < req.durationDays; i++) {
        const targetDay = addDaysIso(req.targetDate, i);
        const [existing] = await db.select().from(attendanceRecords).where(
          and5(
            eq6(attendanceRecords.studentId, req.studentId),
            eq6(attendanceRecords.date, targetDay)
          )
        ).limit(1);
        if (existing) {
          await db.update(attendanceRecords).set({ attendanceStatus: newStatus, validationStatus: "Valid" }).where(eq6(attendanceRecords.id, existing.id));
        } else {
          const [sch] = await db.select().from(schedules).where(
            and5(eq6(schedules.studentId, req.studentId), eq6(schedules.date, targetDay))
          ).limit(1);
          await db.insert(attendanceRecords).values({
            id: `att-${Date.now()}-${i}`,
            studentId: req.studentId,
            placementId: placement.id,
            locationId: placement.locationId,
            date: targetDay,
            shiftName: placement.shiftName,
            taskRole: sch?.taskRole ?? "Tugas Terjadwal",
            checkInTime: null,
            checkOutTime: null,
            checkInLat: null,
            checkInLng: null,
            checkInAccuracyMeters: null,
            distanceMeters: null,
            deviceInfo: "-",
            qrVerified: false,
            photoProofName: req.attachmentName,
            attendanceStatus: newStatus,
            validationStatus: "Valid",
            incompleteWarning: false
          });
        }
      }
    }
    await insertActivityLog(
      buildAuditEntry(actor, {
        action: `Verifikasi ${req.kind === "izin" ? "Izin" : "Sakit"} (${decision})`,
        module: req.kind === "izin" ? "Izin" : "Sakit",
        recordId: requestId,
        beforeData: `Status: ${req.status}`,
        afterData: `Status: ${decision}`,
        reason: note.trim() || "Pemeriksaan dokumen pengajuan",
        result: "Berhasil"
      })
    );
    return { ok: true, message: `Status pengajuan diperbarui menjadi ${decision}.` };
  } catch (error) {
    console.error("reviewLeaveOrSickRequestDb failed:", error);
    throw new Error("Gagal memverifikasi pengajuan izin/sakit.", { cause: error });
  }
}
async function updateUserAccountStatusDb(actor, userId, nextStatus, reason, bindLocationId) {
  try {
    const [target] = await db.select().from(users).where(eq6(users.id, userId)).limit(1);
    if (!target) return { ok: false, message: "Pengguna tidak ditemukan." };
    await db.update(users).set({ status: nextStatus }).where(eq6(users.id, userId));
    if (nextStatus === "active") {
      if (target.role === "siswa") {
        const existingStu = await db.select().from(students).where(eq6(students.userId, target.id)).limit(1);
        if (existingStu.length === 0) {
          const allStuRows = await db.select().from(students);
          const targetNisKey = normalizeIdentityKey(target.identityNumber);
          const dupNis = allStuRows.find(
            (s) => s.userId !== target.id && normalizeIdentityKey(s.nis) === targetNisKey
          );
          if (dupNis) {
            await db.update(users).set({ status: target.status }).where(eq6(users.id, userId));
            return {
              ok: false,
              message: `Aktivasi dibatalkan: NIS ${target.identityNumber} sudah terdaftar atas nama ${dupNis.name}.`
            };
          }
          if (target.nik) {
            const dupNik = allStuRows.find(
              (s) => s.userId !== target.id && s.nik === target.nik
            );
            if (dupNik) {
              await db.update(users).set({ status: target.status }).where(eq6(users.id, userId));
              return {
                ok: false,
                message: `Aktivasi dibatalkan: NIK ${target.nik} sudah terdaftar atas nama ${dupNik.name}.`
              };
            }
          }
          const [firstTeacher] = await db.select().from(teachers).limit(1);
          const regClass = target.registeredClass?.trim() || "XII";
          const regMajor = target.registeredMajor?.trim() || "P1";
          await db.insert(students).values({
            id: `stu-${Date.now()}`,
            userId: target.id,
            nis: target.identityNumber,
            nik: target.nik ?? null,
            name: target.name,
            className: formatStudentClassAndMajor(regClass, regMajor),
            major: regMajor,
            teacherId: firstTeacher?.id ?? "tch-1"
          });
        }
      } else if (target.role === "guru") {
        const existingTch = await db.select().from(teachers).where(eq6(teachers.userId, target.id)).limit(1);
        if (existingTch.length === 0) {
          await db.insert(teachers).values({
            id: `tch-${Date.now()}`,
            userId: target.id,
            nip: target.identityNumber,
            name: target.name,
            department: "Guru Perhotelan (Program HITS)"
          });
        }
      } else if (target.role === "admin_industri") {
        const existingAdm = await db.select().from(practiceAdmins).where(eq6(practiceAdmins.userId, target.id)).limit(1);
        if (!isCanonicalAdminKeyCode(target.identityNumber)) {
          const allUserRows = await db.select().from(users);
          const nextAdminCode = getNextAdminKeyCode(
            allUserRows.filter((u) => u.role === "admin_industri" && u.id !== target.id).map((u) => u.identityNumber)
          );
          await db.update(users).set({ identityNumber: nextAdminCode }).where(eq6(users.id, target.id));
        }
        if (existingAdm.length === 0) {
          const [firstLoc] = await db.select().from(practiceLocations).limit(1);
          await db.insert(practiceAdmins).values({
            id: `padm-${Date.now()}`,
            userId: target.id,
            locationId: bindLocationId || firstLoc?.id || "loc-1",
            name: target.name,
            position: "Mentor Industri"
          });
        }
      }
    }
    await insertActivityLog(
      buildAuditEntry(actor, {
        action: `Ubah Status Akun (${nextStatus})`,
        module: "Pengguna",
        recordId: userId,
        beforeData: `Status: ${target.status}`,
        afterData: `Status: ${nextStatus}${bindLocationId ? ` \xB7 Lokasi: ${bindLocationId}` : ""}`,
        reason: reason.trim() || "Keputusan administrasi Super Admin",
        result: "Berhasil"
      })
    );
    return { ok: true, message: `Status akun ${target.name} diubah menjadi ${nextStatus}.` };
  } catch (error) {
    console.error("updateUserAccountStatusDb failed:", error);
    throw new Error("Gagal mengubah status akun.", { cause: error });
  }
}
async function changeUserRoleDb(actor, userId, nextRole, reason) {
  try {
    const [target] = await db.select().from(users).where(eq6(users.id, userId)).limit(1);
    if (!target) return { ok: false, message: "Pengguna tidak ditemukan." };
    if (target.id === actor.id && nextRole !== "super_admin") {
      return { ok: false, message: "Tidak dapat menurunkan role Super Admin Anda sendiri." };
    }
    await db.update(users).set({ role: nextRole }).where(eq6(users.id, userId));
    await insertActivityLog(
      buildAuditEntry(actor, {
        action: "Perubahan Role Pengguna",
        module: "Role",
        recordId: userId,
        beforeData: `Role: ${target.role}`,
        afterData: `Role: ${nextRole}`,
        reason: reason.trim() || "Penyesuaian hak akses",
        result: "Berhasil"
      })
    );
    return { ok: true, message: `Role ${target.name} diubah menjadi ${nextRole}.` };
  } catch (error) {
    console.error("changeUserRoleDb failed:", error);
    throw new Error("Gagal mengubah role pengguna.", { cause: error });
  }
}
async function resetUserPasswordDb(actor, userId) {
  try {
    const [target] = await db.select().from(users).where(eq6(users.id, userId)).limit(1);
    if (!target) return { ok: false, message: "Pengguna tidak ditemukan." };
    await db.update(users).set({
      passwordHash: hashPassword(DEFAULT_TEMP_PASSWORD),
      mustChangePassword: true
    }).where(eq6(users.id, userId));
    await insertActivityLog(
      buildAuditEntry(actor, {
        action: "Reset Kata Sandi Pengguna",
        module: "Pengguna",
        recordId: userId,
        beforeData: "***",
        afterData: `Reset ke kata sandi standar sementara (${DEFAULT_TEMP_PASSWORD})`,
        reason: "Permintaan pemulihan akses akun",
        result: "Berhasil"
      })
    );
    return {
      ok: true,
      message: `Kata sandi ${target.name} direset ke sandi sementara (${DEFAULT_TEMP_PASSWORD}).`
    };
  } catch (error) {
    console.error("resetUserPasswordDb failed:", error);
    throw new Error("Gagal mereset kata sandi.", { cause: error });
  }
}
async function createUserBySuperAdminDb(actor, input) {
  try {
    if (actor.role !== "super_admin") {
      return { ok: false, message: "Hanya Super Admin yang dapat menambah akun langsung." };
    }
    const cleanName = input.name.trim();
    const cleanEmail = input.email.trim().toLowerCase();
    const cleanPhone = input.phone.trim() || "081200000000";
    let cleanId = String(input.identityNumber ?? "").trim();
    const defaultPass = (input.defaultPassword ?? "").trim() || DEFAULT_TEMP_PASSWORD;
    if (cleanName.length < 3) {
      return { ok: false, message: "Nama lengkap minimal 3 karakter." };
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return { ok: false, message: "Format alamat email tidak valid." };
    }
    if (input.role !== "admin_industri" && cleanId.length < 4) {
      return {
        ok: false,
        message: input.role === "siswa" ? "NIS siswa (kunci unik) minimal 4 karakter." : "NIP guru minimal 4 karakter."
      };
    }
    let normalizedNik = null;
    if (input.role === "siswa" && input.nik && input.nik.trim()) {
      const nikCheck = validateStudentNik(input.nik, { required: false });
      if (!nikCheck.valid) {
        return { ok: false, message: nikCheck.error || "Format NIK siswa tidak valid." };
      }
      normalizedNik = nikCheck.normalized;
    }
    if (defaultPass !== DEFAULT_TEMP_PASSWORD) {
      const passErr = validateStrongPassword(defaultPass, "Kata sandi");
      if (passErr) {
        return { ok: false, message: passErr };
      }
    }
    const [allUserRows, allStuRows] = await Promise.all([
      db.select().from(users),
      input.role === "siswa" ? db.select().from(students) : Promise.resolve([])
    ]);
    if (allUserRows.some((u) => u.email.toLowerCase() === cleanEmail)) {
      return { ok: false, message: `Email ${cleanEmail} sudah terdaftar di sistem.` };
    }
    if (input.role === "admin_industri") {
      cleanId = getNextAdminKeyCode(
        allUserRows.filter((u) => u.role === "admin_industri").map((u) => u.identityNumber)
      );
    }
    if (input.role === "siswa") {
      const nisKey = normalizeIdentityKey(cleanId);
      const dupStuNis = allStuRows.find((s) => normalizeIdentityKey(s.nis) === nisKey);
      const dupUserNis = allUserRows.find(
        (u) => u.role === "siswa" && normalizeIdentityKey(u.identityNumber) === nisKey
      );
      if (dupStuNis || dupUserNis) {
        return {
          ok: false,
          message: `NIS siswa "${cleanId}" sudah terdaftar atas nama ${dupStuNis?.name ?? dupUserNis?.name}. Data siswa ganda tidak diizinkan.`
        };
      }
    }
    const userId = `usr-${Date.now()}`;
    const ts = nowIso();
    const resolvedClassLevel = input.role === "siswa" ? input.className?.trim() || "XII" : null;
    const resolvedMajorGroup = input.role === "siswa" ? input.major?.trim() || "P1" : null;
    await db.insert(users).values({
      id: userId,
      uid: null,
      name: cleanName,
      email: cleanEmail,
      phone: cleanPhone,
      passwordHash: hashPassword(defaultPass),
      mustChangePassword: defaultPass === DEFAULT_TEMP_PASSWORD,
      role: input.role,
      status: "active",
      identityNumber: cleanId,
      nik: normalizedNik,
      registeredClass: resolvedClassLevel,
      registeredMajor: resolvedMajorGroup,
      otpVerified: true,
      createdAt: ts
    });
    if (input.role === "siswa") {
      const [firstTeacher] = await db.select().from(teachers).limit(1);
      const formattedClass = resolvedClassLevel && ["X", "XI", "XII"].includes(resolvedClassLevel.toUpperCase()) ? formatStudentClassAndMajor(resolvedClassLevel.toUpperCase(), resolvedMajorGroup?.toUpperCase()) : resolvedClassLevel || "XII P1";
      await db.insert(students).values({
        id: `stu-${Date.now()}`,
        userId,
        nis: cleanId,
        nik: normalizedNik,
        name: cleanName,
        className: formattedClass,
        major: resolvedMajorGroup || "P1",
        teacherId: input.teacherId || firstTeacher?.id || "tch-1"
      });
    } else if (input.role === "guru") {
      await db.insert(teachers).values({
        id: `tch-${Date.now()}`,
        userId,
        nip: cleanId,
        name: cleanName,
        department: input.department?.trim() || "Guru Perhotelan (Program HITS)"
      });
    } else if (input.role === "admin_industri") {
      const [firstLoc] = await db.select().from(practiceLocations).limit(1);
      await db.insert(practiceAdmins).values({
        id: `padm-${Date.now()}`,
        userId,
        locationId: input.locationId || firstLoc?.id || "loc-1",
        name: cleanName,
        position: input.position?.trim() || "Supervisor / Mentor Industri"
      });
    }
    await insertActivityLog(
      buildAuditEntry(actor, {
        action: `Input ${input.role === "siswa" ? "Siswa" : input.role === "guru" ? "Guru" : "Admin Tempat Praktik"} Baru`,
        module: "Pengguna",
        recordId: userId,
        beforeData: null,
        afterData: `${cleanName} (${cleanEmail}) \xB7 Role: ${input.role} \xB7 Login default aktif`,
        reason: "Penambahan data pengguna langsung oleh Super Admin dari tabel direktori",
        result: "Berhasil"
      })
    );
    return {
      ok: true,
      message: input.role === "admin_industri" ? `Akun Admin Tempat Praktik ${cleanName} berhasil ditambahkan dengan kode unik ${cleanId}.` : `Akun ${cleanName} (${input.role}) berhasil ditambahkan dan aktif dengan sandi default "${defaultPass}".`
    };
  } catch (error) {
    console.error("createUserBySuperAdminDb failed:", error);
    throw new Error("Gagal menambahkan pengguna baru.", { cause: error });
  }
}
async function updateSystemSettingsDb(actor, next, reason) {
  try {
    const [prev] = await db.select().from(systemSettings).where(eq6(systemSettings.id, "default")).limit(1);
    const normalizedSettings = {
      ...next,
      defaultRadiusMeters: Math.min(
        MAX_ATTENDANCE_RADIUS_METERS,
        Math.max(10, Math.round(Number(next.defaultRadiusMeters) || 150))
      )
    };
    await db.insert(systemSettings).values({ id: "default", ...normalizedSettings }).onConflictDoUpdate({
      target: systemSettings.id,
      set: normalizedSettings
    });
    await insertActivityLog(
      buildAuditEntry(actor, {
        action: "Perbarui Konfigurasi Sistem",
        module: "Sistem",
        recordId: "system_settings",
        beforeData: prev ? `Grace: ${prev.lateGraceMinutes}m, QR: ${prev.requireDynamicQr}` : null,
        afterData: `Grace: ${next.lateGraceMinutes}m, QR: ${next.requireDynamicQr}`,
        reason: reason.trim() || "Penyesuaian kebijakan aturan sekolah",
        result: "Berhasil"
      })
    );
    return { ok: true, message: "Pengaturan sistem diperbarui." };
  } catch (error) {
    console.error("updateSystemSettingsDb failed:", error);
    throw new Error("Gagal menyimpan konfigurasi sistem.", { cause: error });
  }
}
async function recordAcademicYearBackupDb(actor, input) {
  try {
    if (actor.role !== "super_admin") {
      return {
        ok: false,
        message: "Hanya Super Admin yang dapat melakukan arsip backup tahun ajaran."
      };
    }
    const cleanYear = String(input.academicYear ?? "").trim() || "Semua Tahun Ajaran";
    const cleanFormat = input.format === "CSV" ? "CSV" : "JSON";
    await insertActivityLog(
      buildAuditEntry(actor, {
        action: `Backup Data Tahun Ajaran (${cleanFormat})`,
        module: "Sistem",
        recordId: `backup-${cleanYear.replace(/\//g, "-")}`,
        beforeData: null,
        afterData: `Tahun Ajaran: ${cleanYear} \xB7 ${input.summaryText.slice(0, 180)}`,
        reason: `Arsip kontrol data per tahun ajaran (${cleanYear})`,
        result: "Berhasil"
      })
    );
    return {
      ok: true,
      message: `Backup ${cleanFormat} Tahun Ajaran ${cleanYear} berhasil diunduh dan dicatat di Audit Trail.`
    };
  } catch (error) {
    console.error("recordAcademicYearBackupDb failed:", error);
    throw new Error("Gagal mencatat backup tahun ajaran.", { cause: error });
  }
}
async function sendEmailNotificationDigestDb(actor, input) {
  try {
    const requestedEmail = String(input.targetEmail ?? "").trim().toLowerCase();
    const recipient = actor.role === "super_admin" && requestedEmail ? requestedEmail : actor.email.toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient)) {
      return { ok: false, message: "Alamat email tujuan notifikasi tidak valid." };
    }
    const cleanSubject = String(input.subject ?? "").trim().slice(0, 140) || "Ringkasan Notifikasi SimaPraktik HITS";
    const lines = Array.isArray(input.summaryLines) ? input.summaryLines.map((l) => String(l).trim()).filter(Boolean).slice(0, 20) : [];
    if (lines.length === 0) {
      return { ok: false, message: "Tidak ada item notifikasi yang perlu dikirim ke email." };
    }
    let deliveredViaApi = false;
    const resendKey = process.env.RESEND_API_KEY?.trim();
    if (resendKey) {
      try {
        const fromAddress = process.env.EMAIL_FROM?.trim() || "SimaPraktik HITS <onboarding@resend.dev>";
        const resp = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${resendKey}`,
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            from: fromAddress,
            to: [recipient],
            subject: cleanSubject,
            text: `Halo ${actor.name},

Berikut ringkasan notifikasi SimaPraktik HITS:

${lines.map((l, i) => `${i + 1}. ${l}`).join("\n")}

Salam,
SimaPraktik Program HITS`
          })
        });
        deliveredViaApi = resp.ok;
      } catch (err) {
        console.warn("Optional RESEND_API_KEY email delivery fallback:", err);
      }
    }
    await insertActivityLog(
      buildAuditEntry(actor, {
        action: "Kirim Ringkasan Notifikasi Email",
        module: "Sistem",
        recordId: `notif-${actor.id}`,
        beforeData: null,
        afterData: `Tujuan: ${recipient} \xB7 ${lines.length} notifikasi \xB7 Mode: ${deliveredViaApi ? "Email API" : "Draft Email & Browser"}`,
        reason: cleanSubject,
        result: "Berhasil"
      })
    );
    return {
      ok: true,
      deliveredViaApi,
      message: deliveredViaApi ? `Ringkasan ${lines.length} notifikasi berhasil dikirim ke ${recipient}.` : `Ringkasan ${lines.length} notifikasi untuk ${recipient} dicatat. Membuka draf email jika tersedia di perangkat.`
    };
  } catch (error) {
    console.error("sendEmailNotificationDigestDb failed:", error);
    throw new Error("Gagal memproses notifikasi email.", { cause: error });
  }
}
async function updateUserAvatarDb(actor, avatarUrl) {
  try {
    const check = validateAvatarImageUrl(avatarUrl);
    if (!check.valid) {
      return {
        ok: false,
        message: check.error || "Format foto profil tidak valid."
      };
    }
    await db.update(users).set({ avatarUrl: check.normalized }).where(eq6(users.id, actor.id));
    await insertActivityLog(
      buildAuditEntry(actor, {
        action: check.normalized ? "Perbarui Foto Profil" : "Hapus Foto Profil",
        module: "Akun",
        recordId: actor.id,
        beforeData: actor.avatarUrl ? "Foto profil terpasang" : "Belum ada foto",
        afterData: check.normalized ? "Foto profil baru tersimpan" : "Foto profil dihapus",
        reason: "Pembaruan foto profil pengguna",
        result: "Berhasil"
      })
    );
    return {
      ok: true,
      avatarUrl: check.normalized,
      message: check.normalized ? "Foto profil berhasil diperbarui." : "Foto profil berhasil dihapus."
    };
  } catch (error) {
    console.error("updateUserAvatarDb failed:", error);
    throw new Error("Gagal menyimpan foto profil ke Cloud SQL.", { cause: error });
  }
}
async function updateUserSocialLinksDb(actor, input) {
  try {
    const check = sanitizeSocialLinksInput(input);
    if (!check.ok || !check.data) {
      return {
        ok: false,
        message: check.message || "Tautan media sosial tidak valid."
      };
    }
    await db.update(users).set({
      instagramUrl: check.data.instagramUrl,
      tiktokUrl: check.data.tiktokUrl,
      linkedinUrl: check.data.linkedinUrl,
      otherSocialUrl: check.data.otherSocialUrl
    }).where(eq6(users.id, actor.id));
    await insertActivityLog(
      buildAuditEntry(actor, {
        action: "Perbarui Link Media Sosial",
        module: "Akun",
        recordId: actor.id,
        beforeData: [
          actor.instagramUrl ? "IG" : null,
          actor.tiktokUrl ? "TikTok" : null,
          actor.linkedinUrl ? "LinkedIn" : null,
          actor.otherSocialUrl ? "Lainnya" : null
        ].filter(Boolean).join(", ") || "Belum ada tautan",
        afterData: [
          check.data.instagramUrl ? "IG" : null,
          check.data.tiktokUrl ? "TikTok" : null,
          check.data.linkedinUrl ? "LinkedIn" : null,
          check.data.otherSocialUrl ? "Lainnya" : null
        ].filter(Boolean).join(", ") || "Dikosongkan",
        reason: "Pembaruan tautan media sosial profil pengguna",
        result: "Berhasil"
      })
    );
    return {
      ok: true,
      socialLinks: check.data,
      message: "Tautan media sosial profil Anda berhasil disimpan."
    };
  } catch (error) {
    console.error("updateUserSocialLinksDb failed:", error);
    throw new Error("Gagal menyimpan tautan media sosial ke Cloud SQL.", { cause: error });
  }
}
async function changeOwnPasswordDb(actor, input) {
  try {
    const currentPassword = String(input.currentPassword ?? "");
    const newPassword = String(input.newPassword ?? "");
    const confirmPassword = String(input.confirmPassword ?? "");
    if (!currentPassword) {
      return { ok: false, message: "Kata sandi saat ini wajib diisi." };
    }
    const strengthErr = validateStrongPassword(newPassword, "Kata sandi baru");
    if (strengthErr) {
      return { ok: false, message: strengthErr };
    }
    if (newPassword !== confirmPassword) {
      return { ok: false, message: "Konfirmasi kata sandi baru tidak cocok." };
    }
    if (newPassword === currentPassword) {
      return {
        ok: false,
        message: "Kata sandi baru tidak boleh sama dengan kata sandi saat ini."
      };
    }
    if (newPassword === DEFAULT_TEMP_PASSWORD) {
      return {
        ok: false,
        message: "Kata sandi baru tidak boleh sama dengan kata sandi default sistem. Buat kata sandi pribadi yang unik."
      };
    }
    const [target] = await db.select().from(users).where(eq6(users.id, actor.id)).limit(1);
    if (!target) {
      return { ok: false, message: "Akun pengguna tidak ditemukan." };
    }
    if (!verifyPassword(currentPassword, target.passwordHash)) {
      return { ok: false, message: "Kata sandi saat ini salah." };
    }
    await db.update(users).set({ passwordHash: hashPassword(newPassword), mustChangePassword: false }).where(eq6(users.id, actor.id));
    await insertActivityLog(
      buildAuditEntry(actor, {
        action: "Ubah Kata Sandi Akun",
        module: "Akun",
        recordId: actor.id,
        beforeData: "***",
        afterData: "Kata sandi diperbarui oleh pemilik akun",
        reason: "Pembaruan keamanan kata sandi pribadi",
        result: "Berhasil"
      })
    );
    return {
      ok: true,
      message: "Kata sandi akun Anda berhasil diperbarui."
    };
  } catch (error) {
    console.error("changeOwnPasswordDb failed:", error);
    throw new Error("Gagal memperbarui kata sandi akun.", { cause: error });
  }
}
async function bulkCreateUsersDb(actor, input) {
  try {
    if (actor.role !== "super_admin") {
      return { ok: false, message: "Hanya Super Admin yang dapat melakukan registrasi masal." };
    }
    const existingUsers = await db.select().from(users);
    const existingEmailSet = new Set(existingUsers.map((u) => u.email.toLowerCase()));
    const parsed = parseBulkUsersCsv(
      input.rawText,
      (input.defaultPassword ?? "").trim() || DEFAULT_TEMP_PASSWORD
    );
    const allErrors = [...parsed.errors];
    const rowsToInsert = parsed.validRows.filter((row) => {
      if (existingEmailSet.has(row.email.toLowerCase())) {
        allErrors.push(`Email "${row.email}" sudah terdaftar di sistem.`);
        return false;
      }
      existingEmailSet.add(row.email.toLowerCase());
      return true;
    });
    if (rowsToInsert.length === 0) {
      return {
        ok: false,
        errors: allErrors,
        message: allErrors[0] || "Tidak ada baris valid untuk diimpor."
      };
    }
    const [allTeachers, allLocs, allStudents] = await Promise.all([
      db.select().from(teachers),
      db.select().from(practiceLocations),
      db.select().from(students)
    ]);
    const existingNisSet = new Set(
      allStudents.map((s) => normalizeIdentityKey(s.nis))
    );
    const existingNikSet = new Set(
      allStudents.map((s) => s.nik).filter((v) => Boolean(v))
    );
    for (const u of existingUsers) {
      if (u.role === "siswa") {
        existingNisSet.add(normalizeIdentityKey(u.identityNumber));
      }
      if (u.nik) {
        existingNikSet.add(u.nik);
      }
    }
    const finalRowsToInsert = rowsToInsert.filter((row) => {
      if (row.role === "siswa") {
        const nisKey = normalizeIdentityKey(row.identityNumber);
        if (existingNisSet.has(nisKey)) {
          allErrors.push(`NIS "${row.identityNumber}" (${row.name}) sudah terdaftar.`);
          return false;
        }
        if (row.nik && existingNikSet.has(row.nik)) {
          allErrors.push(`NIK "${row.nik}" (${row.name}) sudah terdaftar.`);
          return false;
        }
        existingNisSet.add(nisKey);
        if (row.nik) existingNikSet.add(row.nik);
      }
      return true;
    });
    if (finalRowsToInsert.length === 0) {
      return {
        ok: false,
        errors: allErrors,
        message: allErrors[0] || "Tidak ada baris valid untuk diimpor."
      };
    }
    const defaultTeacherId = allTeachers[0]?.id || "tch-1";
    const defaultLocId = allLocs[0]?.id || "loc-1";
    const ts = nowIso();
    let createdCount = 0;
    const assignedAdminCodes = existingUsers.filter((u) => u.role === "admin_industri").map((u) => u.identityNumber);
    for (let i = 0; i < finalRowsToInsert.length; i++) {
      const row = finalRowsToInsert[i];
      const uidSuffix = `${Date.now()}-${i}`;
      const newUserId = `usr-bulk-${uidSuffix}`;
      let resolvedId = row.identityNumber;
      if (row.role === "admin_industri") {
        resolvedId = getNextAdminKeyCode(assignedAdminCodes);
        assignedAdminCodes.push(resolvedId);
      }
      await db.insert(users).values({
        id: newUserId,
        uid: null,
        name: row.name,
        email: row.email,
        phone: row.phone,
        passwordHash: hashPassword(row.defaultPassword),
        mustChangePassword: row.defaultPassword === DEFAULT_TEMP_PASSWORD,
        role: row.role,
        status: "active",
        identityNumber: resolvedId,
        nik: row.nik ?? null,
        otpVerified: true,
        createdAt: ts
      });
      if (row.role === "siswa") {
        const matchedTch = row.extraInfo ? allTeachers.find(
          (t) => t.id === row.extraInfo || t.name.toLowerCase().includes(row.extraInfo.toLowerCase())
        ) : void 0;
        await db.insert(students).values({
          id: `stu-bulk-${uidSuffix}`,
          userId: newUserId,
          nis: row.identityNumber,
          nik: row.nik ?? null,
          name: row.name,
          className: row.extraInfo || "XII Perhotelan HITS 1",
          major: "Perhotelan (Program HITS)",
          teacherId: matchedTch?.id || defaultTeacherId
        });
      } else if (row.role === "guru") {
        await db.insert(teachers).values({
          id: `tch-bulk-${uidSuffix}`,
          userId: newUserId,
          nip: row.identityNumber,
          name: row.name,
          department: row.extraInfo || "Guru Perhotelan (Program HITS)"
        });
      } else if (row.role === "admin_industri") {
        const matchedLoc = row.extraInfo ? allLocs.find(
          (l) => l.id === row.extraInfo || l.name.toLowerCase().includes(row.extraInfo.toLowerCase())
        ) : void 0;
        await db.insert(practiceAdmins).values({
          id: `padm-bulk-${uidSuffix}`,
          userId: newUserId,
          locationId: matchedLoc?.id || defaultLocId,
          name: row.name,
          position: row.extraInfo || "Supervisor / Mentor Industri"
        });
      }
      createdCount++;
    }
    await insertActivityLog(
      buildAuditEntry(actor, {
        action: `Registrasi Masal (${createdCount} Akun)`,
        module: "Pengguna",
        recordId: `bulk-${Date.now()}`,
        beforeData: null,
        afterData: `${createdCount} akun ditambahkan \xB7 ${allErrors.length} baris dilewati`,
        reason: "Impor pengguna masal oleh Super Admin",
        result: "Berhasil"
      })
    );
    return {
      ok: true,
      count: createdCount,
      errors: allErrors,
      message: allErrors.length > 0 ? `${createdCount} akun berhasil ditambahkan (${allErrors.length} baris dilewati: ${allErrors[0]}).` : `${createdCount} akun baru berhasil ditambahkan secara masal dan aktif.`
    };
  } catch (error) {
    console.error("bulkCreateUsersDb failed:", error);
    throw new Error("Gagal melakukan registrasi masal pengguna.", { cause: error });
  }
}
async function updateUserBySuperAdminDb(actor, userId, input) {
  try {
    if (actor.role !== "super_admin") {
      return { ok: false, message: "Hanya Super Admin yang dapat mengedit akun." };
    }
    const [target] = await db.select().from(users).where(eq6(users.id, userId)).limit(1);
    if (!target) return { ok: false, message: "Pengguna tidak ditemukan." };
    const cleanName = input.name.trim();
    const cleanEmail = input.email.trim().toLowerCase();
    const cleanPhone = input.phone.trim() || target.phone;
    let cleanId = input.identityNumber.trim() || target.identityNumber;
    const cleanNewPassword = (input.newPassword ?? "").trim();
    if (cleanName.length < 3 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return { ok: false, message: "Nama lengkap atau email tidak valid." };
    }
    if (target.role === "admin_industri" && !isCanonicalAdminKeyCode(cleanId)) {
      const adminRows = await db.select().from(users);
      cleanId = getNextAdminKeyCode(
        adminRows.filter((u) => u.role === "admin_industri" && u.id !== target.id).map((u) => u.identityNumber)
      );
    }
    if (cleanNewPassword.length > 0) {
      const passErr = validateStrongPassword(cleanNewPassword, "Kata sandi baru");
      if (passErr) {
        return { ok: false, message: passErr };
      }
    }
    let nextNik = void 0;
    if (target.role === "siswa" && input.nik !== void 0) {
      const nikCheck = validateStudentNik(input.nik, { required: false });
      if (!nikCheck.valid) {
        return { ok: false, message: nikCheck.error || "Format NIK siswa tidak valid." };
      }
      nextNik = nikCheck.normalized;
    }
    const [allUserRows, allStuRows] = await Promise.all([
      db.select().from(users),
      target.role === "siswa" ? db.select().from(students) : Promise.resolve([])
    ]);
    if (allUserRows.some((u) => u.id !== target.id && u.email.toLowerCase() === cleanEmail)) {
      return { ok: false, message: `Email ${cleanEmail} sudah dipakai oleh akun lain.` };
    }
    if (target.role === "siswa") {
      const nisKey = normalizeIdentityKey(cleanId);
      const dupStuNis = allStuRows.find(
        (s) => s.userId !== target.id && normalizeIdentityKey(s.nis) === nisKey
      );
      const dupUserNis = allUserRows.find(
        (u) => u.id !== target.id && u.role === "siswa" && normalizeIdentityKey(u.identityNumber) === nisKey
      );
      if (dupStuNis || dupUserNis) {
        return {
          ok: false,
          message: `NIS siswa "${cleanId}" sudah dipakai oleh ${dupStuNis?.name ?? dupUserNis?.name}.`
        };
      }
      if (nextNik) {
        const dupStuNik = allStuRows.find(
          (s) => s.userId !== target.id && s.nik === nextNik
        );
        const dupUserNik = allUserRows.find(
          (u) => u.id !== target.id && u.nik === nextNik
        );
        if (dupStuNik || dupUserNik) {
          return {
            ok: false,
            message: `NIK siswa "${nextNik}" sudah terdaftar atas nama ${dupStuNik?.name ?? dupUserNik?.name}. Satu NIK hanya boleh digunakan untuk satu siswa.`
          };
        }
      }
    }
    await db.update(users).set({
      name: cleanName,
      email: cleanEmail,
      phone: cleanPhone,
      identityNumber: cleanId,
      ...nextNik !== void 0 ? { nik: nextNik } : {},
      ...cleanNewPassword ? {
        passwordHash: hashPassword(cleanNewPassword),
        mustChangePassword: cleanNewPassword === DEFAULT_TEMP_PASSWORD
      } : {}
    }).where(eq6(users.id, target.id));
    if (target.role === "siswa") {
      const stu = allStuRows.find((s) => s.userId === target.id);
      if (stu) {
        await db.update(students).set({
          name: cleanName,
          nis: cleanId,
          ...nextNik !== void 0 ? { nik: nextNik } : {},
          className: input.className?.trim() || stu.className,
          major: input.major?.trim() || stu.major,
          teacherId: input.teacherId?.trim() || stu.teacherId
        }).where(eq6(students.id, stu.id));
      }
    } else if (target.role === "guru") {
      const [tch] = await db.select().from(teachers).where(eq6(teachers.userId, target.id)).limit(1);
      if (tch) {
        await db.update(teachers).set({
          name: cleanName,
          nip: cleanId,
          department: input.department?.trim() || tch.department
        }).where(eq6(teachers.id, tch.id));
      }
    } else if (target.role === "admin_industri") {
      const [padm] = await db.select().from(practiceAdmins).where(eq6(practiceAdmins.userId, target.id)).limit(1);
      if (padm) {
        await db.update(practiceAdmins).set({
          name: cleanName,
          locationId: input.locationId?.trim() || padm.locationId,
          position: input.position?.trim() || padm.position
        }).where(eq6(practiceAdmins.id, padm.id));
      }
    }
    await insertActivityLog(
      buildAuditEntry(actor, {
        action: `Edit Profil Akun (${cleanName})`,
        module: "Pengguna",
        recordId: target.id,
        beforeData: `${target.name} (${target.email})`,
        afterData: `${cleanName} (${cleanEmail}) \xB7 ID: ${cleanId}${cleanNewPassword ? " \xB7 Sandi diperbarui" : ""}`,
        reason: "Pembaruan data akun oleh Super Admin",
        result: "Berhasil"
      })
    );
    return {
      ok: true,
      message: cleanNewPassword ? `Data akun & kata sandi ${cleanName} berhasil diperbarui.` : `Data akun ${cleanName} berhasil diperbarui.`
    };
  } catch (error) {
    console.error("updateUserBySuperAdminDb failed:", error);
    throw new Error("Gagal memperbarui data akun.", { cause: error });
  }
}
async function deleteUserBySuperAdminDb(actor, userId, reason) {
  try {
    if (actor.role !== "super_admin") {
      return { ok: false, message: "Hanya Super Admin yang dapat menghapus akun." };
    }
    if (userId === actor.id) {
      return { ok: false, message: "Tidak dapat menghapus akun Super Admin yang sedang login." };
    }
    const [target] = await db.select().from(users).where(eq6(users.id, userId)).limit(1);
    if (!target) return { ok: false, message: "Akun tidak ditemukan." };
    if (target.role === "super_admin") {
      const superAdmins = await db.select().from(users).where(eq6(users.role, "super_admin"));
      if (superAdmins.length <= 1) {
        return { ok: false, message: "Minimal harus tersisa satu akun Super Admin aktif." };
      }
    }
    await db.delete(users).where(eq6(users.id, target.id));
    await insertActivityLog(
      buildAuditEntry(actor, {
        action: `Hapus Akun (${target.name})`,
        module: "Pengguna",
        recordId: target.id,
        beforeData: `${target.name} (${target.email}) \xB7 Role: ${target.role}`,
        afterData: "Dihapus permanen dari sistem",
        reason: reason?.trim() || "Penghapusan akun oleh Super Admin",
        result: "Berhasil",
        isFlagged: true,
        flagLabel: "Hapus Akun"
      })
    );
    return { ok: true, message: `Akun ${target.name} berhasil dihapus dari sistem.` };
  } catch (error) {
    console.error("deleteUserBySuperAdminDb failed:", error);
    throw new Error("Gagal menghapus akun pengguna.", { cause: error });
  }
}
async function archiveSessionAndCleanDb(actor, input) {
  try {
    if (actor.role !== "super_admin") {
      return {
        ok: false,
        message: "Hanya Super Admin yang dapat mengarsipkan sesi dan membersihkan data."
      };
    }
    const cleanTitle = input.title.trim() || `Arsip Sesi ${input.academicYear || "Aktif"}`;
    const cleanYear = input.academicYear.trim() || "2025/2026";
    const { snapshot, summary } = await captureFullDatabaseSnapshot();
    const archiveId = `arc-${Date.now()}`;
    await db.insert(sessionArchives).values({
      id: archiveId,
      title: cleanTitle,
      academicYear: cleanYear,
      createdAt: nowIso(),
      createdByUserId: actor.id,
      createdByName: actor.name,
      summaryJson: summary,
      snapshotJson: snapshot
    });
    await db.delete(journalReviews);
    await db.delete(dailyJournals);
    await db.delete(teacherVisits);
    await db.delete(attendanceCorrections);
    await db.delete(attendanceValidations);
    await db.delete(attendanceRecords);
    await db.delete(leaveRequests);
    await db.delete(schedules);
    await db.delete(placements);
    await db.delete(warnings);
    await db.update(students).set({
      journalUnlockCount: 0,
      journalLockBypassDate: null,
      lastJournalUnlockBy: null
    });
    await db.update(systemSettings).set({ activeArchiveId: null }).where(eq6(systemSettings.id, "default"));
    await insertActivityLog(
      buildAuditEntry(actor, {
        action: `Arsipkan Sesi & Bersihkan Data (${cleanYear})`,
        module: "Sistem",
        recordId: archiveId,
        beforeData: `Absen:${summary.totalAttendance}, Jurnal:${summary.totalJournals}, Penempatan:${summary.totalPlacements}`,
        afterData: `Tersimpan di arsip "${cleanTitle}" \xB7 Sesi operasional baru dibersihkan`,
        reason: "Pergantian tahun ajaran / sesi praktik baru",
        result: "Berhasil",
        isFlagged: true,
        flagLabel: "Arsip & Reset Sesi"
      })
    );
    return {
      ok: true,
      message: `Sesi "${cleanTitle}" (${cleanYear}) berhasil diarsipkan dan data operasional dibersihkan untuk sesi baru.`
    };
  } catch (error) {
    console.error("archiveSessionAndCleanDb failed:", error);
    throw new Error("Gagal mengarsipkan dan membersihkan sesi pelajaran.", { cause: error });
  }
}
function normalizeUploadedBackupPayload(raw) {
  if (Array.isArray(raw.users) && Array.isArray(raw.students)) {
    return raw;
  }
  const master = raw.masterData;
  const records = raw.academicYearRecords;
  if (master && records && Array.isArray(master.users)) {
    return {
      users: master.users ?? [],
      students: master.students ?? [],
      teachers: master.teachers ?? [],
      practiceLocations: master.practiceLocations ?? [],
      locationShifts: master.locationShifts ?? [],
      practiceAdmins: master.practiceAdmins ?? [],
      placements: records.placements ?? [],
      schedules: records.schedules ?? [],
      attendanceRecords: records.attendanceRecords ?? [],
      attendanceValidations: records.attendanceValidations ?? [],
      attendanceCorrections: records.attendanceCorrections ?? [],
      leaveRequests: records.leaveRequests ?? [],
      dailyJournals: records.dailyJournals ?? [],
      journalReviews: records.journalReviews ?? [],
      teacherVisits: records.teacherVisits ?? [],
      warnings: records.warnings ?? [],
      activityLogs: records.activityLogs ?? [],
      loginLogs: records.loginLogs ?? [],
      settings: master.settings ?? {}
    };
  }
  return null;
}
async function restoreSessionBackupDb(actor, input) {
  try {
    if (actor.role !== "super_admin") {
      return { ok: false, message: "Hanya Super Admin yang dapat memulihkan backup data." };
    }
    let snap = null;
    let sourceLabel = "File Backup JSON";
    if (input.archiveId) {
      const [arc] = await db.select().from(sessionArchives).where(eq6(sessionArchives.id, input.archiveId)).limit(1);
      if (!arc) return { ok: false, message: "Arsip sesi yang dipilih tidak ditemukan." };
      snap = normalizeUploadedBackupPayload(arc.snapshotJson);
      sourceLabel = `${arc.title} (${arc.academicYear})`;
    } else if (input.snapshotData && typeof input.snapshotData === "object") {
      snap = normalizeUploadedBackupPayload(input.snapshotData);
    }
    if (!snap || !Array.isArray(snap.users) || snap.users.length === 0) {
      return {
        ok: false,
        message: "Format data backup tidak valid atau tidak memuat data pengguna."
      };
    }
    const currentUserRows = await db.select().from(users);
    const hashById = new Map(currentUserRows.map((u) => [u.id, u.passwordHash]));
    const hashByEmail = new Map(currentUserRows.map((u) => [u.email.toLowerCase(), u.passwordHash]));
    const fallbackHash = hashPassword(DEFAULT_TEMP_PASSWORD);
    const restoredUsers = snap.users.map((u) => {
      const existingHash = (u.passwordHash && u.passwordHash.trim().length > 10 ? u.passwordHash : "") || hashById.get(u.id) || hashByEmail.get(u.email.toLowerCase()) || fallbackHash;
      return {
        id: u.id,
        uid: u.uid ?? null,
        name: u.name,
        email: u.email.toLowerCase(),
        phone: u.phone ?? "-",
        passwordHash: existingHash,
        role: u.role,
        status: u.status,
        identityNumber: u.identityNumber,
        nik: u.nik ?? null,
        otpVerified: Boolean(u.otpVerified),
        avatarUrl: u.avatarUrl ?? null,
        createdAt: u.createdAt || nowIso()
      };
    });
    if (!restoredUsers.some((u) => u.id === actor.id || u.email === actor.email.toLowerCase())) {
      const actorRow = currentUserRows.find((u) => u.id === actor.id);
      if (actorRow) restoredUsers.push(actorRow);
    }
    await db.delete(journalReviews);
    await db.delete(dailyJournals);
    await db.delete(teacherVisits);
    await db.delete(attendanceCorrections);
    await db.delete(attendanceValidations);
    await db.delete(attendanceRecords);
    await db.delete(leaveRequests);
    await db.delete(schedules);
    await db.delete(placements);
    await db.delete(warnings);
    await db.delete(practiceAdmins);
    await db.delete(locationShifts);
    await db.delete(students);
    await db.delete(teachers);
    await db.delete(practiceLocations);
    await db.delete(activityLogs);
    await db.delete(loginLogs);
    await db.delete(users);
    await db.insert(users).values(restoredUsers).onConflictDoNothing();
    if (snap.teachers.length > 0) await db.insert(teachers).values(snap.teachers).onConflictDoNothing();
    if (snap.students.length > 0) {
      await db.insert(students).values(
        snap.students.map((s) => ({
          ...s,
          nik: s.nik ?? null,
          journalUnlockCount: Number(s.journalUnlockCount ?? 0),
          journalLockBypassDate: s.journalLockBypassDate ?? null,
          lastJournalUnlockBy: s.lastJournalUnlockBy ?? null
        }))
      ).onConflictDoNothing();
    }
    if (snap.practiceLocations.length > 0) {
      await db.insert(practiceLocations).values(
        snap.practiceLocations.map((l) => ({
          ...l,
          googleViewUrl: l.googleViewUrl ?? null,
          googlePhotoUrl: l.googlePhotoUrl ?? null,
          googleRating: l.googleRating ?? null,
          googleReviewCount: l.googleReviewCount ?? null,
          googleReviewSummary: l.googleReviewSummary ?? null,
          googlePlaceId: l.googlePlaceId ?? null,
          googlePhotosJson: Array.isArray(l.googlePhotos) ? l.googlePhotos : null,
          googleReviewsJson: Array.isArray(l.googleReviews) ? l.googleReviews : null,
          googleSyncedAt: l.googleSyncedAt ?? null
        }))
      ).onConflictDoNothing();
    }
    if (snap.locationShifts.length > 0) {
      await db.insert(locationShifts).values(snap.locationShifts).onConflictDoNothing();
    }
    if (snap.practiceAdmins.length > 0) {
      await db.insert(practiceAdmins).values(snap.practiceAdmins).onConflictDoNothing();
    }
    if (snap.placements.length > 0) {
      await db.insert(placements).values(
        snap.placements.map((p) => ({
          ...p,
          assignedDivision: p.assignedDivision ?? null
        }))
      ).onConflictDoNothing();
    }
    if (snap.schedules.length > 0) {
      await db.insert(schedules).values(
        snap.schedules.map((s) => ({
          id: s.id,
          placementId: s.placementId,
          studentId: s.studentId,
          date: s.date,
          shiftName: s.shiftName,
          startTime: s.startTime,
          endTime: s.endTime,
          taskRole: s.taskRole ?? null,
          isHoliday: Boolean(s.isHoliday)
        }))
      ).onConflictDoNothing();
    }
    if (snap.attendanceRecords.length > 0) {
      await db.insert(attendanceRecords).values(snap.attendanceRecords).onConflictDoNothing();
    }
    if (snap.attendanceValidations.length > 0) {
      await db.insert(attendanceValidations).values(snap.attendanceValidations).onConflictDoNothing();
    }
    if (snap.attendanceCorrections.length > 0) {
      await db.insert(attendanceCorrections).values(snap.attendanceCorrections).onConflictDoNothing();
    }
    if (snap.leaveRequests.length > 0) {
      await db.insert(leaveRequests).values(
        snap.leaveRequests.map((l) => ({
          ...l,
          attachmentUrl: l.attachmentUrl ?? null
        }))
      ).onConflictDoNothing();
    }
    if (snap.dailyJournals.length > 0) {
      await db.insert(dailyJournals).values(
        snap.dailyJournals.map((j) => ({
          ...j,
          periodStartDate: j.periodStartDate ?? j.date,
          periodEndDate: j.periodEndDate ?? addDaysIso(j.date, 4)
        }))
      ).onConflictDoNothing();
    }
    if (snap.journalReviews.length > 0) {
      await db.insert(journalReviews).values(snap.journalReviews).onConflictDoNothing();
    }
    if (Array.isArray(snap.teacherVisits) && snap.teacherVisits.length > 0) {
      await db.insert(teacherVisits).values(
        snap.teacherVisits.map((v) => ({
          id: v.id,
          teacherId: v.teacherId,
          teacherUserId: v.teacherUserId,
          teacherName: v.teacherName,
          locationId: v.locationId,
          locationName: v.locationName,
          visitDate: v.visitDate,
          adminContactName: v.adminContactName,
          activityDescription: v.activityDescription,
          obstacles: v.obstacles,
          specialNotes: v.specialNotes,
          adminInterviewSummary: v.adminInterviewSummary,
          attachmentName: v.attachmentName ?? null,
          attachmentDataUrl: v.attachmentDataUrl ?? null,
          observationsJson: v.observations ?? [],
          createdAt: v.createdAt,
          updatedAt: v.updatedAt
        }))
      ).onConflictDoNothing();
    }
    if (snap.warnings.length > 0) {
      await db.insert(warnings).values(snap.warnings).onConflictDoNothing();
    }
    if (snap.activityLogs.length > 0) {
      await db.insert(activityLogs).values(snap.activityLogs.slice(0, 500)).onConflictDoNothing();
    }
    if (snap.loginLogs.length > 0) {
      await db.insert(loginLogs).values(snap.loginLogs.slice(0, 200)).onConflictDoNothing();
    }
    if (snap.settings && typeof snap.settings.lateGraceMinutes === "number") {
      await db.update(systemSettings).set({ ...snap.settings, activeArchiveId: null }).where(eq6(systemSettings.id, "default"));
    } else {
      await db.update(systemSettings).set({ activeArchiveId: null }).where(eq6(systemSettings.id, "default"));
    }
    await insertActivityLog(
      buildAuditEntry(actor, {
        action: `Pulihkan & Timpa Data Backup (${sourceLabel})`,
        module: "Sistem",
        recordId: input.archiveId || "json-restore",
        beforeData: "Database aktif sebelumnya",
        afterData: `Dipulihkan: ${restoredUsers.length} user, ${snap.placements.length} penempatan, ${snap.attendanceRecords.length} absensi, ${snap.dailyJournals.length} jurnal`,
        reason: "Aktivasi ulang data backup oleh Super Admin (menimpa data aktif)",
        result: "Berhasil",
        isFlagged: true,
        flagLabel: "Restore Backup"
      })
    );
    return {
      ok: true,
      message: `Data backup "${sourceLabel}" berhasil dipulihkan dan menimpa data aktif.`
    };
  } catch (error) {
    console.error("restoreSessionBackupDb failed:", error);
    throw new Error("Gagal memulihkan backup data.", { cause: error });
  }
}
async function setActiveArchiveViewDb(actor, archiveId) {
  try {
    if (actor.role !== "super_admin") {
      return {
        ok: false,
        message: "Hanya Super Admin yang dapat mengaktifkan atau menutup Mode Pantau Arsip."
      };
    }
    let archiveTitle = "Sesi Aktif Live";
    if (archiveId) {
      const [arc] = await db.select().from(sessionArchives).where(eq6(sessionArchives.id, archiveId)).limit(1);
      if (!arc) {
        return { ok: false, message: "Arsip sesi yang dipilih tidak ditemukan." };
      }
      archiveTitle = `${arc.title} (${arc.academicYear})`;
    }
    await db.update(systemSettings).set({ activeArchiveId: archiveId || null }).where(eq6(systemSettings.id, "default"));
    await insertActivityLog(
      buildAuditEntry(actor, {
        action: archiveId ? `Aktifkan Mode Pantau Arsip (${archiveTitle})` : "Kembali ke Sesi Aktif Live",
        module: "Sistem",
        recordId: archiveId || "live-session",
        beforeData: null,
        afterData: archiveId ? `Mode Pantau Read-Only: ${archiveTitle}` : "Mode Operasi Aktif Normal",
        reason: "Kontrol pemantauan arsip sesi oleh Super Admin",
        result: "Berhasil"
      })
    );
    return {
      ok: true,
      message: archiveId ? `Mode Pantau Arsip (Read-Only) aktif untuk "${archiveTitle}". Semua pengubahan data dikunci sementara.` : "Berhasil kembali ke sesi data aktif normal (Mode Edit aktif)."
    };
  } catch (error) {
    console.error("setActiveArchiveViewDb failed:", error);
    throw new Error("Gagal mengubah mode pantau arsip.", { cause: error });
  }
}
async function updateStudentCvProfileDb(actor, input) {
  try {
    if (actor.role !== "siswa") {
      return { ok: false, message: "Hanya siswa yang dapat memperbarui profil identitas & CV siswa sendiri." };
    }
    const sanitized = sanitizeStudentCvProfileInput(input);
    if (!sanitized.ok || !sanitized.data) {
      return { ok: false, message: sanitized.message || "Data identitas & CV siswa belum lengkap." };
    }
    const [studentRow] = await db.select().from(students).where(eq6(students.userId, actor.id)).limit(1);
    if (!studentRow) {
      return { ok: false, message: "Profil siswa belum terhubung dengan data induk sekolah." };
    }
    const data = sanitized.data;
    const completedAt = nowIso();
    const beforeSnapshot = [
      `HP: ${actor.phone || "-"}`,
      `TTL: ${studentRow.birthPlace || "-"}, ${studentRow.birthDate || "-"}`,
      `JK: ${studentRow.gender || "-"}`,
      `Alamat: ${studentRow.address ? studentRow.address.slice(0, 60) : "-"}`
    ].join(" | ");
    const afterSnapshot = [
      `HP: ${data.phone}`,
      `TTL: ${data.birthPlace}, ${data.birthDate}`,
      `JK: ${data.gender}`,
      `Alamat: ${data.address.slice(0, 60)}`
    ].join(" | ");
    await db.update(users).set({
      phone: data.phone,
      instagramUrl: data.instagramUrl,
      tiktokUrl: data.tiktokUrl,
      linkedinUrl: data.linkedinUrl,
      otherSocialUrl: data.otherSocialUrl
    }).where(eq6(users.id, actor.id));
    await db.update(students).set({
      birthPlace: data.birthPlace,
      birthDate: data.birthDate,
      gender: data.gender,
      religion: data.religion,
      address: data.address,
      parentName: data.parentName,
      parentPhone: data.parentPhone,
      personalSummary: data.personalSummary,
      languages: data.languages,
      skills: data.skills,
      certifications: data.certifications,
      organizations: data.organizations,
      hobbies: data.hobbies,
      heightCm: data.heightCm,
      weightKg: data.weightKg,
      profileCompletedAt: completedAt
    }).where(eq6(students.id, studentRow.id));
    await insertActivityLog(
      buildAuditEntry(actor, {
        action: "Pembaruan Identitas & CV Siswa",
        module: "Akun",
        recordId: studentRow.id,
        beforeData: beforeSnapshot,
        afterData: afterSnapshot,
        reason: "Melengkapi data identitas untuk Curriculum Vitae (CV) siswa",
        result: "Berhasil"
      })
    );
    return {
      ok: true,
      message: "Identitas lengkap & data Curriculum Vitae (CV) Anda berhasil disimpan."
    };
  } catch (error) {
    console.error("updateStudentCvProfileDb failed:", error);
    throw new Error("Gagal menyimpan data identitas & CV siswa.", { cause: error });
  }
}
var init_usersAndAdmin = __esm({
  "src/db/mutations/usersAndAdmin.ts"() {
    init_seedData();
    init_rules();
    init_security();
    init_db();
    init_repository();
    init_schema();
    init_shared();
  }
});

// src/db/mutations/visits.ts
import { eq as eq7 } from "drizzle-orm";
async function saveTeacherVisitDb(actor, input) {
  try {
    if (actor.role !== "guru" && actor.role !== "super_admin") {
      return {
        ok: false,
        message: "Hanya Guru Pembimbing atau Super Admin yang dapat menyimpan jurnal kunjungan."
      };
    }
    const locationId = String(input.locationId ?? "").trim();
    if (!locationId) {
      return { ok: false, message: "Tempat praktik tujuan kunjungan wajib dipilih." };
    }
    const [loc] = await db.select().from(practiceLocations).where(eq7(practiceLocations.id, locationId)).limit(1);
    if (!loc) {
      return { ok: false, message: "Tempat praktik tidak ditemukan." };
    }
    const cleanActivity = String(input.activityDescription ?? "").trim();
    const cleanInterview = String(input.adminInterviewSummary ?? "").trim();
    const cleanAdminContact = String(input.adminContactName ?? "").trim();
    const cleanObstacles = String(input.obstacles ?? "").trim() || "-";
    const cleanSpecialNotes = String(input.specialNotes ?? "").trim() || "-";
    if (cleanActivity.length < 5) {
      return {
        ok: false,
        message: "Deskripsi kegiatan kunjungan wajib diisi minimal 5 karakter."
      };
    }
    if (cleanInterview.length < 5) {
      return {
        ok: false,
        message: "Ringkasan wawancara umum dengan pihak admin tempat praktik wajib diisi."
      };
    }
    const attachmentCheck = validateVisitAttachmentDataUrl(input.attachmentDataUrl);
    if (!attachmentCheck.valid) {
      return {
        ok: false,
        message: attachmentCheck.error || "Format lampiran foto/dokumen kunjungan tidak valid."
      };
    }
    const cleanAttachmentName = input.attachmentName?.trim() || null;
    if (!attachmentCheck.normalized && !cleanAttachmentName) {
      return {
        ok: false,
        message: "Unggah foto atau dokumen bukti kunjungan tempat praktik terlebih dahulu."
      };
    }
    const [teacherRow] = await db.select().from(teachers).where(eq7(teachers.userId, actor.id)).limit(1);
    const [allStudents, allPlacements, locAttendance] = await Promise.all([
      db.select().from(students),
      db.select().from(placements).where(eq7(placements.locationId, locationId)),
      db.select().from(attendanceRecords).where(eq7(attendanceRecords.locationId, locationId))
    ]);
    const baseRoster = buildTeacherVisitObservationRoster({
      locationId,
      students: allStudents,
      placements: allPlacements.map((p) => ({
        ...p,
        status: p.status
      })),
      attendanceRecords: locAttendance.map((a) => ({
        ...a,
        attendanceType: a.attendanceType ?? "praktek_ditempat",
        checkOutStatus: a.checkOutStatus ?? null,
        attendanceStatus: a.attendanceStatus,
        validationStatus: a.validationStatus
      }))
    });
    const inputObsMap = new Map(
      (input.observations ?? []).map((o) => [o.studentId, o])
    );
    const clampScore = (val) => {
      const n = Number(val);
      return Number.isFinite(n) ? Math.min(5, Math.max(1, Math.round(n))) : 4;
    };
    const finalObservations = baseRoster.map((item) => {
      const submitted = inputObsMap.get(item.studentId);
      return {
        ...item,
        disciplineScore: clampScore(submitted?.disciplineScore),
        workAttitudeEthicsScore: clampScore(submitted?.workAttitudeEthicsScore),
        initiativeLearningScore: clampScore(submitted?.initiativeLearningScore),
        competencyPerformanceScore: clampScore(submitted?.competencyPerformanceScore),
        note: submitted?.note?.trim() || ""
      };
    });
    const visitId = input.id?.trim() || `vis-${Date.now()}`;
    const [existing] = await db.select().from(teacherVisits).where(eq7(teacherVisits.id, visitId)).limit(1);
    if (existing && actor.role === "guru" && existing.teacherUserId !== actor.id && teacherRow?.id !== existing.teacherId) {
      return {
        ok: false,
        message: "Tidak diizinkan mengubah jurnal kunjungan milik guru lain."
      };
    }
    const ts = nowIso();
    const visitDate = input.visitDate?.trim() || getTodayIsoDate();
    const payload = {
      id: visitId,
      teacherId: existing?.teacherId ?? teacherRow?.id ?? actor.id,
      teacherUserId: existing?.teacherUserId ?? actor.id,
      teacherName: existing?.teacherName ?? teacherRow?.name ?? actor.name,
      locationId,
      locationName: loc.name,
      visitDate,
      adminContactName: cleanAdminContact || "Pihak Admin / HRD Industri",
      activityDescription: cleanActivity,
      obstacles: cleanObstacles,
      specialNotes: cleanSpecialNotes,
      adminInterviewSummary: cleanInterview,
      attachmentName: cleanAttachmentName ?? existing?.attachmentName ?? null,
      attachmentDataUrl: attachmentCheck.normalized ?? existing?.attachmentDataUrl ?? null,
      observationsJson: finalObservations,
      createdAt: existing?.createdAt ?? ts,
      updatedAt: ts
    };
    if (existing) {
      await db.update(teacherVisits).set(payload).where(eq7(teacherVisits.id, visitId));
    } else {
      await db.insert(teacherVisits).values(payload);
    }
    await insertActivityLog(
      buildAuditEntry(actor, {
        action: existing ? `Perbarui Jurnal Kunjungan (${loc.name})` : `Simpan Jurnal Kunjungan Industri (${loc.name})`,
        module: "Guru",
        recordId: visitId,
        beforeData: existing ? `${existing.visitDate} \xB7 ${existing.observationsJson.length} siswa` : null,
        afterData: `${loc.name} \xB7 ${visitDate} \xB7 ${finalObservations.length} siswa diobservasi`,
        reason: cleanActivity.slice(0, 120),
        result: "Berhasil",
        isFlagged: true,
        flagLabel: "Kunjungan Industri"
      })
    );
    return {
      ok: true,
      message: `Jurnal kunjungan ke ${loc.name} (${finalObservations.length} siswa dinilai) berhasil disimpan.`
    };
  } catch (error) {
    console.error("saveTeacherVisitDb failed:", error);
    throw new Error("Gagal menyimpan jurnal kunjungan industri.", { cause: error });
  }
}
async function deleteTeacherVisitDb(actor, visitId, reason) {
  try {
    if (actor.role !== "guru" && actor.role !== "super_admin") {
      return {
        ok: false,
        message: "Hanya Guru Pembimbing atau Super Admin yang dapat menghapus jurnal kunjungan."
      };
    }
    const [existing] = await db.select().from(teacherVisits).where(eq7(teacherVisits.id, visitId)).limit(1);
    if (!existing) {
      return { ok: false, message: "Data jurnal kunjungan tidak ditemukan." };
    }
    if (actor.role === "guru") {
      const [teacherRow] = await db.select().from(teachers).where(eq7(teachers.userId, actor.id)).limit(1);
      if (existing.teacherUserId !== actor.id && teacherRow?.id !== existing.teacherId) {
        return {
          ok: false,
          message: "Tidak diizinkan menghapus jurnal kunjungan milik guru lain."
        };
      }
    }
    await db.delete(teacherVisits).where(eq7(teacherVisits.id, visitId));
    await insertActivityLog(
      buildAuditEntry(actor, {
        action: `Hapus Jurnal Kunjungan (${existing.locationName})`,
        module: "Guru",
        recordId: visitId,
        beforeData: `${existing.locationName} \xB7 ${existing.visitDate}`,
        afterData: "Dihapus",
        reason: reason?.trim() || "Penghapusan catatan kunjungan guru",
        result: "Berhasil",
        isFlagged: true,
        flagLabel: "Hapus Kunjungan"
      })
    );
    return {
      ok: true,
      message: `Jurnal kunjungan ke ${existing.locationName} berhasil dihapus.`
    };
  } catch (error) {
    console.error("deleteTeacherVisitDb failed:", error);
    throw new Error("Gagal menghapus jurnal kunjungan.", { cause: error });
  }
}
var init_visits = __esm({
  "src/db/mutations/visits.ts"() {
    init_seedData();
    init_rules();
    init_db();
    init_repository();
    init_schema();
    init_shared();
  }
});

// src/db/mutations.ts
var init_mutations = __esm({
  "src/db/mutations.ts"() {
    init_attendance();
    init_journals();
    init_placementsAndSchedules();
    init_usersAndAdmin();
    init_visits();
  }
});

// src/lib/rateLimit.ts
function extractClientIp(req) {
  const fwdHeader = req.headers?.["x-forwarded-for"];
  const fwdFirst = Array.isArray(fwdHeader) ? fwdHeader[0] : typeof fwdHeader === "string" ? fwdHeader.split(",")[0] : "";
  const candidate = (fwdFirst || req.ip || req.socket?.remoteAddress || "unknown").trim();
  return candidate.replace(/^::ffff:/i, "") || "unknown";
}
function formatRetryWaitIndonesian(retryAfterSeconds) {
  const secs = Math.max(1, Math.ceil(retryAfterSeconds));
  if (secs < 60) {
    return `${secs} detik`;
  }
  const mins = Math.ceil(secs / 60);
  return `${mins} menit`;
}
var SlidingWindowRateLimiter;
var init_rateLimit = __esm({
  "src/lib/rateLimit.ts"() {
    SlidingWindowRateLimiter = class {
      constructor(options) {
        this.buckets = /* @__PURE__ */ new Map();
        this.maxAttempts = Math.max(1, Math.floor(options.maxAttempts));
        this.windowMs = Math.max(1e3, Math.floor(options.windowMs));
      }
      pruneExpired(key, nowMs) {
        const cutoff = nowMs - this.windowMs;
        const raw = this.buckets.get(key) ?? [];
        const active = raw.filter((ts) => ts > cutoff);
        if (active.length === 0) {
          this.buckets.delete(key);
        } else if (active.length !== raw.length) {
          this.buckets.set(key, active);
        }
        if (this.buckets.size > 500) {
          for (const [k, arr] of this.buckets.entries()) {
            const filtered = arr.filter((ts) => ts > cutoff);
            if (filtered.length === 0) {
              this.buckets.delete(k);
            }
          }
        }
        return active;
      }
      peek(key, nowMs = Date.now()) {
        const active = this.pruneExpired(key, nowMs);
        if (active.length >= this.maxAttempts) {
          const oldest = active[0] ?? nowMs;
          const resetAtMs = oldest + this.windowMs;
          const retryAfterSeconds = Math.max(1, Math.ceil((resetAtMs - nowMs) / 1e3));
          return {
            allowed: false,
            remaining: 0,
            retryAfterSeconds,
            resetAtMs
          };
        }
        return {
          allowed: true,
          remaining: Math.max(0, this.maxAttempts - active.length),
          retryAfterSeconds: 0,
          resetAtMs: (active[0] ?? nowMs) + this.windowMs
        };
      }
      consume(key, nowMs = Date.now()) {
        const status = this.peek(key, nowMs);
        if (!status.allowed) {
          return status;
        }
        const current = this.buckets.get(key) ?? [];
        current.push(nowMs);
        this.buckets.set(key, current);
        return {
          allowed: true,
          remaining: Math.max(0, this.maxAttempts - current.length),
          retryAfterSeconds: 0,
          resetAtMs: (current[0] ?? nowMs) + this.windowMs
        };
      }
      reset(key) {
        this.buckets.delete(key);
      }
    };
  }
});

// src/lib/firebase-admin.ts
import crypto3 from "node:crypto";
function createVerifyError(code, message) {
  const err = new Error(message);
  err.code = code;
  return err;
}
function decodeBase64UrlJson(segment, label) {
  try {
    const raw = Buffer.from(segment, "base64url").toString("utf8");
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new Error("not an object");
    }
    return parsed;
  } catch {
    throw createVerifyError(
      "auth/argument-error",
      `Format ${label} token login Google tidak valid.`
    );
  }
}
function parseMaxAgeSeconds(cacheControl) {
  if (!cacheControl) return 3600;
  const match = /max-age=(\d+)/i.exec(cacheControl);
  if (!match) return 3600;
  const parsed = Number.parseInt(match[1], 10);
  if (!Number.isFinite(parsed) || parsed <= 0) return 300;
  return Math.min(parsed, 86400);
}
async function fetchGooglePublicCerts(forceRefresh = false) {
  const nowMs = Date.now();
  if (!forceRefresh && certCache && certCache.expiresAtMs > nowMs) {
    return certCache.certs;
  }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), CERT_FETCH_TIMEOUT_MS);
  try {
    const response = await fetch(GOOGLE_SECURE_TOKEN_CERTS_URL, {
      method: "GET",
      signal: controller.signal,
      headers: { Accept: "application/json" }
    });
    if (!response.ok) {
      throw createVerifyError(
        "auth/network-request-failed",
        `Gagal mengambil sertifikat publik Google (HTTP ${response.status}).`
      );
    }
    const json = await response.json();
    if (!json || typeof json !== "object" || Array.isArray(json)) {
      throw createVerifyError(
        "auth/network-request-failed",
        "Format sertifikat publik Google tidak valid."
      );
    }
    const certs = {};
    for (const [kid, pem] of Object.entries(json)) {
      if (typeof pem === "string" && pem.includes("BEGIN CERTIFICATE")) {
        certs[kid] = pem;
      }
    }
    if (Object.keys(certs).length === 0) {
      throw createVerifyError(
        "auth/network-request-failed",
        "Daftar sertifikat publik Google kosong."
      );
    }
    const maxAgeSec = parseMaxAgeSeconds(response.headers.get("cache-control"));
    certCache = {
      certs,
      expiresAtMs: nowMs + maxAgeSec * 1e3
    };
    return certs;
  } catch (err) {
    if (err?.code === "auth/network-request-failed") {
      throw err;
    }
    throw createVerifyError(
      "auth/network-request-failed",
      `Tidak dapat menghubungi layanan sertifikat Google: ${err?.message || "fetch failed"}`
    );
  } finally {
    clearTimeout(timeout);
  }
}
async function verifyFirebaseIdTokenWithOptions(token, options = {}) {
  const trimmed = String(token || "").trim();
  const parts = trimmed.split(".");
  if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) {
    throw createVerifyError(
      "auth/argument-error",
      "Decoding Firebase ID token failed: token harus berupa JWT 3 bagian."
    );
  }
  const [headerB64, payloadB64, sigB64] = parts;
  const header = decodeBase64UrlJson(
    headerB64,
    "header"
  );
  const payload = decodeBase64UrlJson(payloadB64, "payload");
  if (header.alg !== "RS256") {
    throw createVerifyError(
      "auth/argument-error",
      `Algoritma token login Google tidak didukung (${String(header.alg)}).`
    );
  }
  const kid = typeof header.kid === "string" ? header.kid.trim() : "";
  if (!kid) {
    throw createVerifyError(
      "auth/argument-error",
      'Token login Google tidak memiliki claim "kid".'
    );
  }
  const expectedProjectId = (options.projectId?.trim() || process.env.FIREBASE_PROJECT_ID?.trim() || firebase_applet_config_default.projectId).trim();
  const expectedIssuer = `https://securetoken.google.com/${expectedProjectId}`;
  if (payload.aud !== expectedProjectId) {
    throw createVerifyError(
      "auth/argument-error",
      `Firebase ID token has incorrect "aud" (audience) claim. Expected "${expectedProjectId}".`
    );
  }
  if (payload.iss !== expectedIssuer) {
    throw createVerifyError(
      "auth/argument-error",
      `Firebase ID token has incorrect "iss" (issuer) claim. Expected "${expectedIssuer}".`
    );
  }
  const sub = typeof payload.sub === "string" ? payload.sub.trim() : "";
  if (!sub || sub.length > 128) {
    throw createVerifyError(
      "auth/argument-error",
      'Firebase ID token has invalid "sub" (subject) claim.'
    );
  }
  const nowSec = typeof options.nowSeconds === "number" ? options.nowSeconds : Math.floor(Date.now() / 1e3);
  const exp = typeof payload.exp === "number" ? payload.exp : Number.NaN;
  const iat = typeof payload.iat === "number" ? payload.iat : Number.NaN;
  if (!Number.isFinite(exp) || exp <= nowSec - EXP_CLOCK_SKEW_SECONDS) {
    throw createVerifyError(
      "auth/id-token-expired",
      "Firebase ID token has expired."
    );
  }
  if (!Number.isFinite(iat) || iat > nowSec + MAX_CLOCK_SKEW_SECONDS) {
    throw createVerifyError(
      "auth/token-time-invalid",
      "Waktu terbit token login Google (iat) tidak sesuai dengan jam server."
    );
  }
  if (typeof payload.auth_time === "number" && payload.auth_time > nowSec + MAX_CLOCK_SKEW_SECONDS) {
    throw createVerifyError(
      "auth/token-time-invalid",
      "Waktu autentikasi token login Google (auth_time) tidak sesuai dengan jam server."
    );
  }
  const loadCerts = options.getCerts ?? fetchGooglePublicCerts;
  let certs = await loadCerts(false);
  let certPem = certs[kid];
  if (!certPem) {
    certs = await loadCerts(true);
    certPem = certs[kid];
  }
  if (!certPem) {
    throw createVerifyError(
      "auth/unknown-kid",
      'Firebase ID token has "kid" claim which does not correspond to a known public key.'
    );
  }
  let sigBytes;
  try {
    sigBytes = Buffer.from(sigB64, "base64url");
  } catch {
    throw createVerifyError(
      "auth/invalid-id-token",
      "Format tanda tangan token login Google tidak valid."
    );
  }
  const verifier = crypto3.createVerify("RSA-SHA256");
  verifier.update(`${headerB64}.${payloadB64}`, "utf8");
  verifier.end();
  const isValid = verifier.verify(certPem, sigBytes);
  if (!isValid) {
    throw createVerifyError(
      "auth/invalid-id-token",
      "Tanda tangan kriptografi token login Google tidak valid."
    );
  }
  return {
    ...payload,
    uid: sub,
    sub,
    aud: expectedProjectId,
    iss: expectedIssuer,
    iat,
    exp,
    auth_time: typeof payload.auth_time === "number" ? payload.auth_time : void 0,
    email: typeof payload.email === "string" ? payload.email : void 0,
    email_verified: typeof payload.email_verified === "boolean" ? payload.email_verified : void 0,
    name: typeof payload.name === "string" ? payload.name : void 0,
    picture: typeof payload.picture === "string" ? payload.picture : void 0
  };
}
async function verifyFirebaseIdToken(token) {
  return verifyFirebaseIdTokenWithOptions(token);
}
var GOOGLE_SECURE_TOKEN_CERTS_URL, MAX_CLOCK_SKEW_SECONDS, EXP_CLOCK_SKEW_SECONDS, CERT_FETCH_TIMEOUT_MS, certCache;
var init_firebase_admin = __esm({
  "src/lib/firebase-admin.ts"() {
    init_firebase_applet_config();
    GOOGLE_SECURE_TOKEN_CERTS_URL = "https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com";
    MAX_CLOCK_SKEW_SECONDS = 300;
    EXP_CLOCK_SKEW_SECONDS = 60;
    CERT_FETCH_TIMEOUT_MS = 8e3;
    certCache = null;
  }
});

// src/lib/firebaseAuthErrors.ts
function mapFirebaseAdminVerifyError(error) {
  const err = error ?? {};
  const code = typeof err.code === "string" ? err.code : "";
  const msg = typeof err.message === "string" ? err.message : "";
  if (code === "auth/id-token-expired" || /expired/i.test(msg)) {
    return "Token login Google sudah kedaluwarsa. Silakan klik Masuk dengan Google kembali.";
  }
  if (code === "auth/token-time-invalid" || /waktu terbit|auth_time/i.test(msg)) {
    return "Waktu perangkat atau server tidak sinkron saat memverifikasi token Google. Pastikan tanggal & jam otomatis aktif lalu coba lagi.";
  }
  if (code === "auth/unknown-kid" || /known public key/i.test(msg)) {
    return "Sertifikat kunci token login Google tidak cocok atau sudah kedaluwarsa. Silakan klik Masuk dengan Google kembali.";
  }
  if (code === "auth/invalid-id-token" || /tanda tangan kriptografi/i.test(msg)) {
    return "Tanda tangan token login Google tidak valid. Silakan ulangi proses Masuk dengan Google.";
  }
  if (code === "auth/argument-error" || /incorrect "aud"/i.test(msg) || /audience/i.test(msg) || /issuer/i.test(msg)) {
    return "Token login Google tidak cocok dengan konfigurasi proyek Firebase server. Pastikan konfigurasi Firebase client dan server sama.";
  }
  if (code === "auth/network-request-failed" || /ENOTFOUND|ECONNREFUSED|ETIMEDOUT|fetch failed|certificate/i.test(msg)) {
    return "Server tidak dapat menghubungi layanan verifikasi sertifikat Google saat ini. Silakan coba lagi sebentar lagi.";
  }
  return "Verifikasi token login Google gagal di server. Silakan coba lagi.";
}
var init_firebaseAuthErrors = __esm({
  "src/lib/firebaseAuthErrors.ts"() {
  }
});

// src/middleware/auth.ts
var requireAuth;
var init_auth = __esm({
  "src/middleware/auth.ts"() {
    init_repository();
    init_firebase_admin();
    init_security();
    requireAuth = async (req, res, next) => {
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return res.status(401).json({ error: "Unauthorized: Missing token" });
      }
      const token = authHeader.slice("Bearer ".length).trim();
      if (!token) {
        return res.status(401).json({ error: "Unauthorized: Empty token" });
      }
      let decodedToken = null;
      try {
        decodedToken = await verifyFirebaseIdToken(token);
      } catch {
      }
      if (decodedToken) {
        if (!decodedToken.email) {
          return res.status(401).json({ error: "Unauthorized: Email required in token" });
        }
        if (decodedToken.email_verified === false) {
          return res.status(401).json({ error: "Unauthorized: Email Google belum terverifikasi" });
        }
        try {
          const dbUser = await getOrCreateFirebaseUser({
            uid: decodedToken.uid,
            email: decodedToken.email,
            name: decodedToken.name
          });
          if (dbUser.status !== "active") {
            return res.status(403).json({
              error: dbUser.status === "pending_approval" ? "Akun Google Anda tercatat dan menunggu persetujuan Super Admin." : "Akun tidak aktif atau sedang dibekukan."
            });
          }
          req.authUser = {
            id: dbUser.id,
            name: dbUser.name,
            email: dbUser.email,
            phone: dbUser.phone,
            passwordHash: "",
            role: dbUser.role,
            status: dbUser.status,
            identityNumber: dbUser.identityNumber,
            otpVerified: dbUser.otpVerified,
            mustChangePassword: Boolean(dbUser.mustChangePassword),
            avatarUrl: dbUser.avatarUrl ?? null,
            instagramUrl: dbUser.instagramUrl ?? null,
            tiktokUrl: dbUser.tiktokUrl ?? null,
            linkedinUrl: dbUser.linkedinUrl ?? null,
            otherSocialUrl: dbUser.otherSocialUrl ?? null,
            createdAt: dbUser.createdAt
          };
          return next();
        } catch (error) {
          console.error("Firebase user database sync failed:", error);
          return res.status(500).json({
            ok: false,
            error: error?.message || "Gagal menyinkronkan akun Google dengan database."
          });
        }
      }
      const session = verifySessionToken(token);
      if (!session) {
        return res.status(401).json({ error: "Unauthorized: Invalid or expired token" });
      }
      try {
        const dbUser = await findUserRecordById(session.userId);
        if (!dbUser || dbUser.status !== "active") {
          return res.status(401).json({ error: "Unauthorized: Account unavailable" });
        }
        if (session.simOriginSuperAdminId) {
          const originAdmin = await findUserRecordById(session.simOriginSuperAdminId);
          if (!originAdmin || originAdmin.status !== "active" || originAdmin.role !== "super_admin") {
            return res.status(403).json({
              error: "Sesi simulasi tidak valid: hanya Super Admin aktif yang diizinkan."
            });
          }
          req.simOriginSuperAdminId = originAdmin.id;
        }
        req.authUser = {
          id: dbUser.id,
          name: dbUser.name,
          email: dbUser.email,
          phone: dbUser.phone,
          passwordHash: "",
          role: dbUser.role,
          status: dbUser.status,
          identityNumber: dbUser.identityNumber,
          otpVerified: dbUser.otpVerified,
          mustChangePassword: Boolean(dbUser.mustChangePassword),
          avatarUrl: dbUser.avatarUrl ?? null,
          instagramUrl: dbUser.instagramUrl ?? null,
          tiktokUrl: dbUser.tiktokUrl ?? null,
          linkedinUrl: dbUser.linkedinUrl ?? null,
          otherSocialUrl: dbUser.otherSocialUrl ?? null,
          createdAt: dbUser.createdAt
        };
        return next();
      } catch (error) {
        console.error("Error resolving authenticated user:", error);
        return res.status(500).json({ error: "Authentication verification failed." });
      }
    };
  }
});

// src/apiApp.ts
var apiApp_exports = {};
__export(apiApp_exports, {
  createApiApp: () => createApiApp
});
import express from "express";
function requireRole(req, res, allowed) {
  const actor = req.authUser;
  if (!actor) {
    res.status(401).json({ ok: false, message: "Autentikasi diperlukan." });
    return null;
  }
  if (!allowed.includes(actor.role)) {
    res.status(403).json({
      ok: false,
      message: "Anda tidak memiliki hak akses untuk tindakan ini."
    });
    return null;
  }
  return actor;
}
async function sendMutationWithState(actor, res, result) {
  if (!result.ok) {
    return res.status(400).json(result);
  }
  const state = await loadScopedDatabaseState(actor);
  return res.json({ ...result, state, user: actor });
}
function createApiApp() {
  const app = express();
  app.set("trust proxy", 1);
  app.use(express.json({ limit: "15mb" }));
  const loginIpBurstLimiter = new SlidingWindowRateLimiter({
    maxAttempts: 20,
    windowMs: 10 * 60 * 1e3
  });
  const loginFailedAccountLimiter = new SlidingWindowRateLimiter({
    maxAttempts: 6,
    windowMs: 15 * 60 * 1e3
  });
  const registerIpLimiter = new SlidingWindowRateLimiter({
    maxAttempts: 5,
    windowMs: 15 * 60 * 1e3
  });
  const passwordChangeLimiter = new SlidingWindowRateLimiter({
    maxAttempts: 8,
    windowMs: 15 * 60 * 1e3
  });
  const allowedOrigins = (process.env.CORS_ORIGIN || "").split(",").map((s) => s.trim().replace(/\/+$/, "")).filter(Boolean);
  const appUrlOrigin = process.env.APP_URL ? process.env.APP_URL.trim().replace(/\/+$/, "") : "";
  if (appUrlOrigin && !allowedOrigins.includes(appUrlOrigin)) {
    allowedOrigins.push(appUrlOrigin);
  }
  app.use((req, res, next) => {
    const rawOrigin = req.headers.origin;
    const normalizedOrigin = rawOrigin ? rawOrigin.replace(/\/+$/, "") : "";
    const isDevLocal = process.env.NODE_ENV !== "production" || normalizedOrigin.startsWith("http://localhost:") || normalizedOrigin.startsWith("http://127.0.0.1:");
    if (normalizedOrigin && (allowedOrigins.includes(normalizedOrigin) || isDevLocal)) {
      res.setHeader("Access-Control-Allow-Origin", rawOrigin);
      res.setHeader("Vary", "Origin");
      res.setHeader(
        "Access-Control-Allow-Methods",
        "GET,POST,PATCH,PUT,DELETE,OPTIONS"
      );
      res.setHeader(
        "Access-Control-Allow-Headers",
        "Content-Type, Authorization"
      );
    }
    if (req.method === "OPTIONS") {
      return res.sendStatus(204);
    }
    next();
  });
  app.get("/api/health", async (_req, res) => {
    const dbHealth = await checkDatabaseHealth();
    res.json({ ok: true, version: APP_VERSION, db: dbHealth });
  });
  const handleDailyCronSweep = async (req, res) => {
    try {
      let isAuthenticatedSuperAdmin = false;
      const authHeader = req.headers.authorization;
      if (typeof authHeader === "string" && authHeader.startsWith("Bearer ")) {
        const token = authHeader.slice("Bearer ".length).trim();
        const session = token ? verifySessionToken(token) : null;
        if (session) {
          const userRow = await findUserRecordById(session.userId);
          if (userRow && userRow.status === "active" && userRow.role === "super_admin") {
            isAuthenticatedSuperAdmin = true;
          }
        }
      }
      const authRes = verifyCronRequestAuthorization({
        authorizationHeader: req.headers.authorization,
        cronSecret: process.env.CRON_SECRET,
        isAuthenticatedSuperAdmin,
        isDevMode: process.env.NODE_ENV !== "production" && !process.env.VERCEL
      });
      if (!authRes.authorized) {
        return res.status(401).json({
          ok: false,
          message: authRes.reason || "Akses cron endpoint ditolak."
        });
      }
      const triggerSource = req.headers["x-vercel-cron"] || !isAuthenticatedSuperAdmin ? "vercel-cron" : "manual";
      const result = await executeDailyCronSweepDb(triggerSource);
      return res.json(result);
    } catch (error) {
      console.error("Cron daily sweep failed:", error);
      return res.status(500).json({
        ok: false,
        message: error?.message || "Gagal menjalankan pemindaian cron harian."
      });
    }
  };
  app.get("/api/cron/daily-sweep", handleDailyCronSweep);
  app.post("/api/cron/daily-sweep", handleDailyCronSweep);
  app.use("/api/actions", async (req, res, next) => {
    if (req.path === "/archives/activate-view" || req.path === "/switch-demo-role" || req.method === "GET" && req.path === "/users/export") {
      return next();
    }
    const readOnly = await isArchiveReadOnlyActive();
    if (readOnly) {
      return res.status(403).json({
        ok: false,
        message: "Mode Pantau Arsip (Read-Only) sedang aktif. Data arsip tidak dapat diubah, ditambah, atau dihapus."
      });
    }
    return next();
  });
  app.get("/api/public/highlights", async (_req, res) => {
    try {
      const highlights = await getPublicHighlights();
      return res.json({ ok: true, highlights });
    } catch (error) {
      return res.status(500).json({
        ok: false,
        message: error?.message || "Gagal memuat ringkasan dasbor praktik."
      });
    }
  });
  app.get("/api/public/developer-team", async (_req, res) => {
    try {
      const developers = await getPublicDeveloperTeam();
      return res.json({ ok: true, developers });
    } catch (error) {
      return res.status(500).json({
        ok: false,
        message: error?.message || "Gagal memuat profil tim pengembang."
      });
    }
  });
  app.get("/api/auth/demo-directory", requireAuth, async (req, res) => {
    const isAllowed = req.authUser?.role === "super_admin" || Boolean(req.simOriginSuperAdminId);
    if (!isAllowed) {
      return res.status(403).json({
        ok: false,
        message: "Daftar peran uji coba hanya dapat diakses oleh Super Admin."
      });
    }
    try {
      const directory = await getPublicDemoDirectory();
      return res.json({ ok: true, directory });
    } catch (error) {
      return res.status(500).json({
        ok: false,
        message: error?.message || "Gagal memuat daftar peran uji coba."
      });
    }
  });
  app.post("/api/auth/login", async (req, res) => {
    try {
      const clientIp = extractClientIp(req);
      const ipBurst = loginIpBurstLimiter.consume(`ip:${clientIp}`);
      if (!ipBurst.allowed) {
        res.setHeader("Retry-After", String(ipBurst.retryAfterSeconds));
        return res.status(429).json({
          ok: false,
          message: `Terlalu banyak percobaan login dari jaringan ini. Silakan tunggu ${formatRetryWaitIndonesian(
            ipBurst.retryAfterSeconds
          )} sebelum mencoba lagi.`
        });
      }
      await ensureSeededIfEmpty();
      const rawIdentifier = String(req.body?.identifier ?? req.body?.email ?? "").trim();
      const normalizedIdentifier = rawIdentifier.toLowerCase();
      const password = String(req.body?.password ?? "");
      const note = String(req.body?.note ?? "Login kredensial berhasil");
      if (!rawIdentifier || !password) {
        return res.status(400).json({
          ok: false,
          message: "Email/NIS dan kata sandi wajib diisi."
        });
      }
      const accountKey = `acct:${clientIp}:${normalizedIdentifier}`;
      const memStatus = loginFailedAccountLimiter.peek(accountKey);
      if (!memStatus.allowed) {
        res.setHeader("Retry-After", String(memStatus.retryAfterSeconds));
        return res.status(429).json({
          ok: false,
          message: `Akun dibatasi sementara karena beberapa kali gagal login. Coba lagi dalam ${formatRetryWaitIndonesian(
            memStatus.retryAfterSeconds
          )}.`
        });
      }
      const sinceIso = new Date(Date.now() - 15 * 60 * 1e3).toISOString().slice(0, 19);
      const userRow = await findUserRecordByEmailOrNis(rawIdentifier);
      const rateLimitEmail = userRow?.email ?? normalizedIdentifier;
      const recentFails = await countRecentFailedLogins({
        email: rateLimitEmail,
        ipAddress: clientIp,
        sinceIso
      });
      if (recentFails.byEmail >= 8 || recentFails.byIp >= 20) {
        res.setHeader("Retry-After", "900");
        return res.status(429).json({
          ok: false,
          message: "Terlalu banyak percobaan kata sandi yang salah dalam 15 menit terakhir. Silakan tunggu 15 menit."
        });
      }
      const ts = (/* @__PURE__ */ new Date()).toISOString().slice(0, 19);
      if (!userRow) {
        loginFailedAccountLimiter.consume(accountKey);
        await insertLoginLog({
          id: `lin-${Date.now()}`,
          timestamp: ts,
          email: normalizedIdentifier,
          userName: "Tidak Dikenal",
          role: "unknown",
          status: "Failed",
          ipAddress: clientIp,
          device: "Web Browser",
          note: rawIdentifier.includes("@") ? "Email tidak terdaftar" : "NIS siswa tidak terdaftar"
        });
        return res.status(401).json({
          ok: false,
          message: rawIdentifier.includes("@") ? "Email tidak terdaftar dalam sistem." : "NIS siswa tidak terdaftar dalam sistem."
        });
      }
      if (!verifyPassword(password, userRow.passwordHash)) {
        const failRes = loginFailedAccountLimiter.consume(accountKey);
        await insertLoginLog({
          id: `lin-${Date.now()}`,
          timestamp: ts,
          email: userRow.email,
          userName: userRow.name,
          role: userRow.role,
          status: "Failed",
          ipAddress: clientIp,
          device: "Web Browser",
          note: "Kata sandi tidak sesuai"
        });
        if (!failRes.allowed) {
          res.setHeader("Retry-After", String(failRes.retryAfterSeconds));
          return res.status(429).json({
            ok: false,
            message: `Terlalu banyak percobaan kata sandi salah. Silakan tunggu ${formatRetryWaitIndonesian(
              failRes.retryAfterSeconds
            )}.`
          });
        }
        return res.status(401).json({ ok: false, message: "Kata sandi salah." });
      }
      loginFailedAccountLimiter.reset(accountKey);
      if (userRow.status === "locked") {
        return res.status(403).json({
          ok: false,
          message: "Akun sedang dibekukan oleh Super Admin. Hubungi administrator sekolah."
        });
      }
      if (userRow.status === "pending_approval" || userRow.status === "pending_otp") {
        return res.status(403).json({
          ok: false,
          message: "Akun menunggu persetujuan Super Admin sebelum dapat digunakan."
        });
      }
      const isDefaultPasswordUsed = userRow.role === "siswa" && password === DEFAULT_TEMP_PASSWORD;
      const mustChangePassword = userRow.role === "siswa" && (Boolean(userRow.mustChangePassword) || isDefaultPasswordUsed);
      if (mustChangePassword && !userRow.mustChangePassword) {
        await markUserMustChangePassword(userRow.id, true);
      }
      const cleanUser = {
        id: userRow.id,
        name: userRow.name,
        email: userRow.email,
        phone: userRow.phone,
        passwordHash: "",
        role: userRow.role,
        status: userRow.status,
        identityNumber: userRow.identityNumber,
        otpVerified: userRow.otpVerified,
        mustChangePassword,
        avatarUrl: userRow.avatarUrl ?? null,
        instagramUrl: userRow.instagramUrl ?? null,
        tiktokUrl: userRow.tiktokUrl ?? null,
        linkedinUrl: userRow.linkedinUrl ?? null,
        otherSocialUrl: userRow.otherSocialUrl ?? null,
        createdAt: userRow.createdAt
      };
      const token = signSessionToken({
        userId: cleanUser.id,
        role: cleanUser.role,
        email: cleanUser.email
      });
      const loginViaLabel = rawIdentifier.includes("@") ? "Email" : "NIS";
      await insertLoginLog({
        id: `lin-${Date.now()}`,
        timestamp: ts,
        email: cleanUser.email,
        userName: cleanUser.name,
        role: cleanUser.role,
        status: "Success",
        ipAddress: req.ip || "web-client",
        device: "Web Browser",
        note: `${note} (via ${loginViaLabel})${mustChangePassword ? " \xB7 Wajib ganti password default" : ""}`
      });
      await insertActivityLog({
        id: `log-${Date.now()}`,
        timestamp: ts,
        userId: cleanUser.id,
        userName: cleanUser.name,
        userRole: cleanUser.role,
        action: "Login Pengguna",
        module: "Akun",
        recordId: cleanUser.id,
        beforeData: null,
        afterData: `Role: ${cleanUser.role} (${loginViaLabel})`,
        reason: "Autentikasi pengguna ke sistem database",
        ipAddress: req.ip || "web-client",
        device: "Web Browser",
        result: "Berhasil"
      });
      const state = await loadScopedDatabaseState(cleanUser);
      return res.json({
        ok: true,
        message: mustChangePassword ? `Selamat datang, ${cleanUser.name}. Demi keamanan, segera ganti kata sandi default Anda.` : `Selamat datang, ${cleanUser.name}.`,
        token,
        user: cleanUser,
        state
      });
    } catch (error) {
      console.error("Login error:", error);
      return res.status(500).json({
        ok: false,
        message: error?.message || "Gagal melakukan autentikasi."
      });
    }
  });
  app.post("/api/auth/firebase", async (req, res) => {
    try {
      const clientIp = extractClientIp(req);
      const ipBurst = loginIpBurstLimiter.consume(`ip:${clientIp}`);
      if (!ipBurst.allowed) {
        res.setHeader("Retry-After", String(ipBurst.retryAfterSeconds));
        return res.status(429).json({
          ok: false,
          message: `Terlalu banyak percobaan login dari jaringan ini. Silakan tunggu ${formatRetryWaitIndonesian(
            ipBurst.retryAfterSeconds
          )} sebelum mencoba lagi.`
        });
      }
      const authHeader = req.headers.authorization;
      const bearerToken = typeof authHeader === "string" && authHeader.startsWith("Bearer ") ? authHeader.slice("Bearer ".length).trim() : "";
      const rawIdToken = String(req.body?.idToken ?? bearerToken ?? "").trim();
      if (!rawIdToken) {
        return res.status(400).json({
          ok: false,
          message: "Token login Google tidak ditemukan. Silakan ulangi proses Masuk dengan Google."
        });
      }
      let decodedToken;
      try {
        decodedToken = await verifyFirebaseIdToken(rawIdToken);
      } catch (verifyErr) {
        console.error("Firebase ID token verification failed:", verifyErr);
        return res.status(401).json({
          ok: false,
          message: mapFirebaseAdminVerifyError(verifyErr)
        });
      }
      if (!decodedToken.email) {
        return res.status(401).json({
          ok: false,
          message: "Akun Google tidak menyertakan alamat email yang valid."
        });
      }
      if (decodedToken.email_verified === false) {
        return res.status(401).json({
          ok: false,
          message: "Email akun Google belum terverifikasi. Gunakan akun Google terverifikasi."
        });
      }
      await ensureSeededIfEmpty();
      const userRow = await getOrCreateFirebaseUser({
        uid: decodedToken.uid,
        email: decodedToken.email,
        name: decodedToken.name
      });
      const ts = (/* @__PURE__ */ new Date()).toISOString().slice(0, 19);
      if (userRow.status === "locked") {
        await insertLoginLog({
          id: `lin-${Date.now()}`,
          timestamp: ts,
          email: userRow.email,
          userName: userRow.name,
          role: userRow.role,
          status: "Failed",
          ipAddress: clientIp,
          device: "Web Browser",
          note: "Login Google ditolak: akun dibekukan"
        });
        return res.status(403).json({
          ok: false,
          message: "Akun sedang dibekukan oleh Super Admin. Hubungi administrator sekolah."
        });
      }
      if (userRow.status === "pending_approval" || userRow.status === "pending_otp") {
        await insertLoginLog({
          id: `lin-${Date.now()}`,
          timestamp: ts,
          email: userRow.email,
          userName: userRow.name,
          role: userRow.role,
          status: "Failed",
          ipAddress: clientIp,
          device: "Web Browser",
          note: "Login Google tercatat: menunggu persetujuan Super Admin"
        });
        return res.status(403).json({
          ok: false,
          message: "Akun Google Anda sudah tercatat dan menunggu persetujuan Super Admin sebelum dapat digunakan."
        });
      }
      const cleanUser = {
        id: userRow.id,
        name: userRow.name,
        email: userRow.email,
        phone: userRow.phone,
        passwordHash: "",
        role: userRow.role,
        status: userRow.status,
        identityNumber: userRow.identityNumber,
        otpVerified: userRow.otpVerified,
        mustChangePassword: Boolean(userRow.mustChangePassword),
        avatarUrl: userRow.avatarUrl ?? null,
        instagramUrl: userRow.instagramUrl ?? null,
        tiktokUrl: userRow.tiktokUrl ?? null,
        linkedinUrl: userRow.linkedinUrl ?? null,
        otherSocialUrl: userRow.otherSocialUrl ?? null,
        createdAt: userRow.createdAt
      };
      const token = signSessionToken({
        userId: cleanUser.id,
        role: cleanUser.role,
        email: cleanUser.email
      });
      await insertLoginLog({
        id: `lin-${Date.now()}`,
        timestamp: ts,
        email: cleanUser.email,
        userName: cleanUser.name,
        role: cleanUser.role,
        status: "Success",
        ipAddress: clientIp,
        device: "Web Browser",
        note: "Login Google berhasil (via Firebase)"
      });
      await insertActivityLog({
        id: `log-${Date.now()}`,
        timestamp: ts,
        userId: cleanUser.id,
        userName: cleanUser.name,
        userRole: cleanUser.role,
        action: "Login Pengguna (Google)",
        module: "Akun",
        recordId: cleanUser.id,
        beforeData: null,
        afterData: `Role: ${cleanUser.role} (Google)`,
        reason: "Autentikasi akun Google terverifikasi ke database",
        ipAddress: clientIp,
        device: "Web Browser",
        result: "Berhasil"
      });
      const state = await loadScopedDatabaseState(cleanUser);
      return res.json({
        ok: true,
        message: `Selamat datang, ${cleanUser.name}.`,
        token,
        user: cleanUser,
        state
      });
    } catch (error) {
      console.error("Firebase Google login error:", error);
      return res.status(500).json({
        ok: false,
        message: error?.message || "Gagal menyelesaikan login Google di server."
      });
    }
  });
  app.post("/api/auth/register", async (req, res) => {
    try {
      const clientIp = extractClientIp(req);
      const regLimit = registerIpLimiter.consume(`reg:${clientIp}`);
      if (!regLimit.allowed) {
        res.setHeader("Retry-After", String(regLimit.retryAfterSeconds));
        return res.status(429).json({
          ok: false,
          message: `Terlalu banyak percobaan pendaftaran akun dari jaringan ini. Silakan tunggu ${formatRetryWaitIndonesian(
            regLimit.retryAfterSeconds
          )}.`
        });
      }
      await ensureSeededIfEmpty();
      const rawRole = String(req.body?.role ?? "siswa");
      if (rawRole !== "siswa" && rawRole !== "guru" && rawRole !== "admin_industri") {
        return res.status(400).json({
          ok: false,
          message: "Peran pendaftaran tidak diizinkan."
        });
      }
      const rawClassName = String(req.body?.className ?? "").trim().toUpperCase();
      const rawMajor = String(req.body?.major ?? "").trim().toUpperCase();
      const input = {
        name: String(req.body?.name ?? ""),
        email: String(req.body?.email ?? ""),
        phone: String(req.body?.phone ?? ""),
        password: String(req.body?.password ?? ""),
        identityNumber: String(req.body?.identityNumber ?? ""),
        className: rawRole === "siswa" ? rawClassName : void 0,
        major: rawRole === "siswa" ? rawMajor : void 0,
        role: rawRole
      };
      const validationErr = validateRegistrationFields(input);
      if (validationErr) {
        return res.status(400).json({ ok: false, message: validationErr });
      }
      const cleanEmail = input.email.trim().toLowerCase();
      const [existing, allUsers, allStudents] = await Promise.all([
        findUserRecordByEmail(cleanEmail),
        input.role === "siswa" || input.role === "admin_industri" ? db.select().from(users) : Promise.resolve([]),
        input.role === "siswa" ? db.select().from(students) : Promise.resolve([])
      ]);
      if (existing) {
        return res.status(400).json({ ok: false, message: "Email sudah terdaftar di sistem." });
      }
      let resolvedIdentityNumber = input.identityNumber.trim();
      let registeredClass = null;
      let registeredMajor = null;
      if (input.role === "siswa") {
        const nisKey = normalizeIdentityKey(resolvedIdentityNumber);
        const dupStuNis = allStudents.find((s) => normalizeIdentityKey(s.nis) === nisKey);
        const dupUserNis = allUsers.find(
          (u) => u.role === "siswa" && normalizeIdentityKey(u.identityNumber) === nisKey
        );
        if (dupStuNis || dupUserNis) {
          return res.status(409).json({
            ok: false,
            message: `NIS siswa "${resolvedIdentityNumber}" sudah terdaftar di sistem. Satu siswa tidak boleh memiliki akun ganda.`
          });
        }
        registeredClass = STUDENT_CLASS_LEVELS.includes(rawClassName) ? rawClassName : null;
        registeredMajor = STUDENT_MAJOR_GROUPS.includes(rawMajor) ? rawMajor : null;
      } else if (input.role === "admin_industri") {
        const adminCodes = allUsers.filter((u) => u.role === "admin_industri").map((u) => u.identityNumber);
        resolvedIdentityNumber = getNextAdminKeyCode(adminCodes);
      }
      const ts = (/* @__PURE__ */ new Date()).toISOString().slice(0, 19);
      const targetUserId = `usr-${Date.now()}`;
      await db.insert(users).values({
        id: targetUserId,
        uid: null,
        name: input.name.trim(),
        email: cleanEmail,
        phone: input.phone.trim(),
        passwordHash: hashPassword(input.password),
        role: input.role,
        status: "pending_approval",
        identityNumber: resolvedIdentityNumber,
        nik: null,
        registeredClass,
        registeredMajor,
        otpVerified: true,
        createdAt: ts
      });
      const detailSummary = input.role === "siswa" ? `Role: siswa \xB7 NIS: ${resolvedIdentityNumber} \xB7 Kelas: ${formatStudentClassAndMajor(registeredClass, registeredMajor)}` : input.role === "admin_industri" ? `Role: admin_industri \xB7 Kode Admin: ${resolvedIdentityNumber}` : `Role: guru \xB7 NIP: ${resolvedIdentityNumber}`;
      await insertActivityLog({
        id: `log-${Date.now()}`,
        timestamp: ts,
        userId: targetUserId,
        userName: input.name.trim(),
        userRole: input.role,
        action: "Registrasi Akun Baru",
        module: "Akun",
        recordId: targetUserId,
        beforeData: null,
        afterData: `${detailSummary} \xB7 Status: pending_approval`,
        reason: "Pendaftaran mandiri pengguna menunggu persetujuan Super Admin",
        ipAddress: req.ip || "web-client",
        device: "Web Browser",
        result: "Berhasil"
      });
      return res.json({
        ok: true,
        message: input.role === "admin_industri" ? `Pendaftaran berhasil! Kode unik admin Anda adalah ${resolvedIdentityNumber}. Akun menunggu persetujuan Super Admin.` : "Pendaftaran akun berhasil dikirim! Akun Anda kini berstatus Menunggu Persetujuan Super Admin."
      });
    } catch (error) {
      console.error("Register error:", error);
      return res.status(500).json({
        ok: false,
        message: error?.message || "Gagal mendaftarkan akun baru."
      });
    }
  });
  app.get("/api/state", requireAuth, async (req, res) => {
    try {
      const actor = req.authUser;
      const state = await loadScopedDatabaseState(actor);
      res.json({
        ok: true,
        user: actor,
        state,
        simOriginSuperAdminId: req.simOriginSuperAdminId ?? null
      });
    } catch (error) {
      res.status(500).json({
        ok: false,
        message: error?.message || "Gagal memuat data sistem."
      });
    }
  });
  app.post("/api/actions/switch-demo-role", requireAuth, async (req, res) => {
    const actor = req.authUser;
    const isAllowed = actor.role === "super_admin" || Boolean(req.simOriginSuperAdminId);
    if (!isAllowed) {
      return res.status(403).json({
        ok: false,
        message: "Peran uji coba hanya dapat diakses oleh Super Admin."
      });
    }
    try {
      await ensureSeededIfEmpty();
      const targetUserId = String(req.body?.targetUserId ?? "").trim();
      const originAdminId = req.simOriginSuperAdminId ?? actor.id;
      const allowedDemoIds = /* @__PURE__ */ new Set([
        "usr-sis-1",
        "usr-ind-1",
        "usr-guru-1",
        "usr-guru-2",
        "usr-guru-3",
        "usr-super",
        originAdminId
      ]);
      if (!targetUserId || !allowedDemoIds.has(targetUserId)) {
        return res.status(400).json({
          ok: false,
          message: "Akun peran uji coba tidak valid."
        });
      }
      const targetRow = await findUserRecordById(targetUserId);
      if (!targetRow || targetRow.status !== "active") {
        return res.status(404).json({
          ok: false,
          message: "Akun target simulasi tidak aktif atau tidak ditemukan."
        });
      }
      const cleanTarget = {
        id: targetRow.id,
        name: targetRow.name,
        email: targetRow.email,
        phone: targetRow.phone,
        passwordHash: "",
        role: targetRow.role,
        status: targetRow.status,
        identityNumber: targetRow.identityNumber,
        otpVerified: targetRow.otpVerified,
        avatarUrl: targetRow.avatarUrl ?? null,
        instagramUrl: targetRow.instagramUrl ?? null,
        tiktokUrl: targetRow.tiktokUrl ?? null,
        linkedinUrl: targetRow.linkedinUrl ?? null,
        otherSocialUrl: targetRow.otherSocialUrl ?? null,
        createdAt: targetRow.createdAt
      };
      const returningToOrigin = cleanTarget.id === originAdminId;
      const nextToken = signSessionToken({
        userId: cleanTarget.id,
        role: cleanTarget.role,
        email: cleanTarget.email,
        simOriginSuperAdminId: returningToOrigin ? void 0 : originAdminId
      });
      const ts = (/* @__PURE__ */ new Date()).toISOString().slice(0, 19);
      await insertActivityLog({
        id: `log-${Date.now()}`,
        timestamp: ts,
        userId: originAdminId,
        userName: actor.name,
        userRole: actor.role,
        action: returningToOrigin ? "Kembali ke Akun Super Admin" : `Simulasi Peran Uji Coba (${cleanTarget.role})`,
        module: "Akun",
        recordId: cleanTarget.id,
        beforeData: `Aktif: ${actor.name} (${actor.role})`,
        afterData: `Tampilan: ${cleanTarget.name} (${cleanTarget.role})`,
        reason: "Pengujian alur kerja peran oleh Super Admin",
        ipAddress: req.ip || "web-client",
        device: "Web Browser",
        result: "Berhasil",
        isFlagged: !returningToOrigin,
        flagLabel: returningToOrigin ? void 0 : "Simulasi Peran"
      });
      const state = await loadScopedDatabaseState(cleanTarget);
      return res.json({
        ok: true,
        message: returningToOrigin ? `Kembali ke akun Super Admin (${cleanTarget.name}).` : `Mode uji coba aktif sebagai ${cleanTarget.name} (${cleanTarget.role}).`,
        token: nextToken,
        user: cleanTarget,
        state,
        simOriginSuperAdminId: returningToOrigin ? null : originAdminId
      });
    } catch (error) {
      console.error("Switch demo role error:", error);
      return res.status(500).json({
        ok: false,
        message: error?.message || "Gagal berpindah peran uji coba."
      });
    }
  });
  app.post("/api/auth/logout", requireAuth, async (req, res) => {
    try {
      const actor = req.authUser;
      await insertActivityLog({
        id: `log-${Date.now()}`,
        timestamp: (/* @__PURE__ */ new Date()).toISOString().slice(0, 19),
        userId: actor.id,
        userName: actor.name,
        userRole: actor.role,
        action: "Logout Pengguna",
        module: "Akun",
        recordId: actor.id,
        beforeData: "Sesi aktif",
        afterData: "Sesi ditutup",
        reason: "Keluar dari aplikasi",
        ipAddress: req.ip || "web-client",
        device: "Web Browser",
        result: "Berhasil"
      });
      res.json({ ok: true });
    } catch {
      res.json({ ok: true });
    }
  });
  app.post("/api/actions/check-in", requireAuth, async (req, res) => {
    const actor = requireRole(req, res, ["siswa"]);
    if (!actor) return;
    try {
      const result = await performGpsCheckInDb(actor, req.body);
      return await sendMutationWithState(actor, res, result);
    } catch (error) {
      return res.status(500).json({ ok: false, message: error.message });
    }
  });
  app.post("/api/actions/check-out", requireAuth, async (req, res) => {
    const actor = requireRole(req, res, ["siswa"]);
    if (!actor) return;
    try {
      const result = await performCheckOutDb(
        actor,
        String(req.body?.attendanceId ?? ""),
        req.body?.customTime,
        {
          confirmOvertime: Boolean(req.body?.confirmOvertime),
          overtimeNote: typeof req.body?.overtimeNote === "string" ? req.body.overtimeNote : void 0
        }
      );
      return await sendMutationWithState(actor, res, result);
    } catch (error) {
      return res.status(500).json({ ok: false, message: error.message });
    }
  });
  app.post("/api/actions/corrections", requireAuth, async (req, res) => {
    const actor = requireRole(req, res, ["siswa"]);
    if (!actor) return;
    try {
      const result = await submitAttendanceCorrectionDb(actor, req.body);
      return await sendMutationWithState(actor, res, result);
    } catch (error) {
      return res.status(500).json({ ok: false, message: error.message });
    }
  });
  app.post("/api/actions/leave-requests", requireAuth, async (req, res) => {
    const actor = requireRole(req, res, ["siswa"]);
    if (!actor) return;
    try {
      const result = await submitLeaveOrSickRequestDb(actor, req.body);
      return await sendMutationWithState(actor, res, result);
    } catch (error) {
      return res.status(500).json({ ok: false, message: error.message });
    }
  });
  app.post(
    "/api/actions/leave-requests/:id/review",
    requireAuth,
    async (req, res) => {
      const actor = requireRole(req, res, ["admin_industri", "guru", "super_admin"]);
      if (!actor) return;
      try {
        const result = await reviewLeaveOrSickRequestDb(
          actor,
          String(req.params.id),
          req.body?.decision,
          String(req.body?.note ?? "")
        );
        return await sendMutationWithState(actor, res, result);
      } catch (error) {
        return res.status(500).json({ ok: false, message: error.message });
      }
    }
  );
  app.post("/api/actions/journals", requireAuth, async (req, res) => {
    const actor = requireRole(req, res, ["siswa"]);
    if (!actor) return;
    try {
      const result = await saveDailyJournalDb(actor, req.body);
      return await sendMutationWithState(actor, res, result);
    } catch (error) {
      return res.status(500).json({ ok: false, message: error.message });
    }
  });
  app.post(
    "/api/actions/journals/:id/review",
    requireAuth,
    async (req, res) => {
      const actor = requireRole(req, res, ["admin_industri", "guru", "super_admin"]);
      if (!actor) return;
      try {
        const result = await reviewJournalDb(actor, {
          ...req.body,
          journalId: String(req.params.id)
        });
        return await sendMutationWithState(actor, res, result);
      } catch (error) {
        return res.status(500).json({ ok: false, message: error.message });
      }
    }
  );
  app.post("/api/actions/validations", requireAuth, async (req, res) => {
    const actor = requireRole(req, res, ["admin_industri", "super_admin"]);
    if (!actor) return;
    try {
      const result = await validateAttendanceAndEvaluateDb(actor, req.body);
      return await sendMutationWithState(actor, res, result);
    } catch (error) {
      return res.status(500).json({ ok: false, message: error.message });
    }
  });
  app.post(
    "/api/actions/validations/:id/teacher-validate",
    requireAuth,
    async (req, res) => {
      const actor = requireRole(req, res, ["guru", "super_admin"]);
      if (!actor) return;
      try {
        const result = await validateAttendanceByTeacherDb(actor, {
          validationId: String(req.params.id),
          verdict: req.body?.verdict === "Ditolak" ? "Ditolak" : req.body?.verdict === "Perlu Pembinaan" ? "Perlu Pembinaan" : "Valid",
          notes: req.body?.notes ? String(req.body.notes) : void 0,
          interestNote: req.body?.interestNote ? String(req.body.interestNote) : void 0
        });
        return await sendMutationWithState(actor, res, result);
      } catch (error) {
        return res.status(500).json({ ok: false, message: error.message });
      }
    }
  );
  app.post("/api/actions/teacher-visits", requireAuth, async (req, res) => {
    const actor = requireRole(req, res, ["guru", "super_admin"]);
    if (!actor) return;
    try {
      const result = await saveTeacherVisitDb(actor, req.body);
      return await sendMutationWithState(actor, res, result);
    } catch (error) {
      return res.status(500).json({ ok: false, message: error.message });
    }
  });
  app.delete("/api/actions/teacher-visits/:id", requireAuth, async (req, res) => {
    const actor = requireRole(req, res, ["guru", "super_admin"]);
    if (!actor) return;
    try {
      const result = await deleteTeacherVisitDb(
        actor,
        String(req.params.id),
        String(req.body?.reason ?? "")
      );
      return await sendMutationWithState(actor, res, result);
    } catch (error) {
      return res.status(500).json({ ok: false, message: error.message });
    }
  });
  app.post(
    "/api/actions/corrections/:id/review",
    requireAuth,
    async (req, res) => {
      const actor = requireRole(req, res, ["admin_industri", "guru", "super_admin"]);
      if (!actor) return;
      try {
        const result = await reviewCorrectionRequestDb(
          actor,
          String(req.params.id),
          req.body?.decision,
          String(req.body?.note ?? "")
        );
        return await sendMutationWithState(actor, res, result);
      } catch (error) {
        return res.status(500).json({ ok: false, message: error.message });
      }
    }
  );
  app.post(
    "/api/actions/locations/:id/refresh-qr",
    requireAuth,
    async (req, res) => {
      const actor = requireRole(req, res, ["admin_industri", "super_admin"]);
      if (!actor) return;
      try {
        const result = await refreshLocationQrDb(actor, String(req.params.id));
        return await sendMutationWithState(actor, res, result);
      } catch (error) {
        return res.status(500).json({ ok: false, message: error.message });
      }
    }
  );
  app.post(
    "/api/actions/warnings/:id/status",
    requireAuth,
    async (req, res) => {
      const actor = requireRole(req, res, ["guru", "admin_industri", "super_admin"]);
      if (!actor) return;
      try {
        const result = await updateWarningStatusDb(actor, {
          warningId: String(req.params.id),
          nextStatus: req.body?.nextStatus,
          followUpNotes: String(req.body?.followUpNotes ?? "")
        });
        return await sendMutationWithState(actor, res, result);
      } catch (error) {
        return res.status(500).json({ ok: false, message: error.message });
      }
    }
  );
  app.post(
    "/api/actions/warnings/:id/respond",
    requireAuth,
    async (req, res) => {
      const actor = requireRole(req, res, ["siswa"]);
      if (!actor) return;
      try {
        const result = await respondToWarningDb(
          actor,
          String(req.params.id),
          String(req.body?.responseText ?? "")
        );
        return await sendMutationWithState(actor, res, result);
      } catch (error) {
        return res.status(500).json({ ok: false, message: error.message });
      }
    }
  );
  app.post("/api/actions/warnings/scan", requireAuth, async (req, res) => {
    const actor = requireRole(req, res, ["guru", "super_admin"]);
    if (!actor) return;
    try {
      const result = await runAutoWarningScanDb(actor);
      return await sendMutationWithState(actor, res, result);
    } catch (error) {
      return res.status(500).json({ ok: false, message: error.message });
    }
  });
  app.post("/api/actions/warnings", requireAuth, async (req, res) => {
    const actor = requireRole(req, res, ["guru", "admin_industri", "super_admin"]);
    if (!actor) return;
    try {
      const result = await createManualWarningDb(actor, req.body);
      return await sendMutationWithState(actor, res, result);
    } catch (error) {
      return res.status(500).json({ ok: false, message: error.message });
    }
  });
  app.post(
    "/api/actions/schedules/import",
    requireAuth,
    async (req, res) => {
      const actor = requireRole(req, res, ["admin_industri", "guru", "super_admin"]);
      if (!actor) return;
      try {
        const result = await importMonthlySchedulesDb(
          actor,
          Array.isArray(req.body?.rows) ? req.body.rows : [],
          String(req.body?.sourceFileName ?? "jadwal.csv")
        );
        return await sendMutationWithState(actor, res, result);
      } catch (error) {
        return res.status(500).json({ ok: false, message: error.message });
      }
    }
  );
  app.patch(
    "/api/actions/schedules/:id",
    requireAuth,
    async (req, res) => {
      const actor = requireRole(req, res, ["admin_industri", "guru", "super_admin"]);
      if (!actor) return;
      try {
        const result = await updateDailyScheduleDb(actor, {
          ...req.body,
          scheduleId: String(req.params.id)
        });
        return await sendMutationWithState(actor, res, result);
      } catch (error) {
        return res.status(500).json({ ok: false, message: error.message });
      }
    }
  );
  app.delete(
    "/api/actions/schedules/:id",
    requireAuth,
    async (req, res) => {
      const actor = requireRole(req, res, ["admin_industri", "guru", "super_admin"]);
      if (!actor) return;
      try {
        const result = await deleteDailyScheduleDb(
          actor,
          String(req.params.id),
          String(req.body?.reason ?? "")
        );
        return await sendMutationWithState(actor, res, result);
      } catch (error) {
        return res.status(500).json({ ok: false, message: error.message });
      }
    }
  );
  app.post(
    "/api/actions/schedules/delete-bulk",
    requireAuth,
    async (req, res) => {
      const actor = requireRole(req, res, ["admin_industri", "guru", "super_admin"]);
      if (!actor) return;
      try {
        const result = await deleteSchedulesBulkDb(actor, {
          month: req.body?.month ? String(req.body.month) : void 0,
          studentId: req.body?.studentId ? String(req.body.studentId) : void 0,
          locationId: req.body?.locationId ? String(req.body.locationId) : void 0,
          startDate: req.body?.startDate ? String(req.body.startDate) : void 0,
          endDate: req.body?.endDate ? String(req.body.endDate) : void 0,
          reason: String(req.body?.reason ?? "")
        });
        return await sendMutationWithState(actor, res, result);
      } catch (error) {
        return res.status(500).json({ ok: false, message: error.message });
      }
    }
  );
  app.post("/api/actions/schedules/swap", requireAuth, async (req, res) => {
    const actor = requireRole(req, res, ["admin_industri", "guru", "super_admin"]);
    if (!actor) return;
    try {
      const result = await swapDailyShiftsDb(
        actor,
        String(req.body?.scheduleIdA ?? ""),
        String(req.body?.scheduleIdB ?? ""),
        String(req.body?.reason ?? "")
      );
      return await sendMutationWithState(actor, res, result);
    } catch (error) {
      return res.status(500).json({ ok: false, message: error.message });
    }
  });
  app.post("/api/actions/location-shifts", requireAuth, async (req, res) => {
    const actor = requireRole(req, res, ["admin_industri", "guru", "super_admin"]);
    if (!actor) return;
    try {
      const result = await saveLocationShiftDb(actor, req.body);
      return await sendMutationWithState(actor, res, result);
    } catch (error) {
      return res.status(500).json({ ok: false, message: error.message });
    }
  });
  app.delete("/api/actions/location-shifts/:id", requireAuth, async (req, res) => {
    const actor = requireRole(req, res, ["admin_industri", "guru", "super_admin"]);
    if (!actor) return;
    try {
      const result = await deleteLocationShiftDb(actor, String(req.params.id));
      return await sendMutationWithState(actor, res, result);
    } catch (error) {
      return res.status(500).json({ ok: false, message: error.message });
    }
  });
  app.get("/api/actions/users/export", requireAuth, async (req, res) => {
    const actor = requireRole(req, res, ["super_admin"]);
    if (!actor) return;
    try {
      const format = req.query.format === "credentials" ? "credentials" : "full";
      const rawRole = typeof req.query.role === "string" ? req.query.role.trim() : "all";
      const allowedRoles = /* @__PURE__ */ new Set(["all", "siswa", "guru", "admin_industri", "super_admin"]);
      const roleFilter = allowedRoles.has(rawRole) ? rawRole : "all";
      const exported = await exportUsersCsvForSuperAdmin({ format, roleFilter });
      try {
        await insertActivityLog({
          id: `log-${Date.now()}`,
          timestamp: (/* @__PURE__ */ new Date()).toISOString().slice(0, 19),
          userId: actor.id,
          userName: actor.name,
          userRole: actor.role,
          action: format === "credentials" ? "Download Data Pengguna (Username & Password)" : "Download Data Pengguna (Versi Lengkap)",
          module: "Akun",
          recordId: `export-${format}`,
          beforeData: null,
          afterData: `${exported.count} akun \xB7 filter role: ${roleFilter}`,
          reason: "Ekspor direktori akun pengguna oleh Super Admin",
          ipAddress: req.ip || "web-client",
          device: "Web Browser",
          result: "Berhasil"
        });
      } catch {
      }
      res.setHeader("Content-Type", "text/csv; charset=utf-8");
      res.setHeader("Content-Disposition", `attachment; filename="${exported.fileName}"`);
      res.setHeader("X-Export-Count", String(exported.count));
      return res.send(exported.csv);
    } catch (error) {
      return res.status(500).json({
        ok: false,
        message: error?.message || "Gagal mengekspor data pengguna."
      });
    }
  });
  app.post("/api/actions/users/bulk", requireAuth, async (req, res) => {
    const actor = requireRole(req, res, ["super_admin"]);
    if (!actor) return;
    try {
      const result = await bulkCreateUsersDb(actor, {
        rawText: String(req.body?.rawText ?? ""),
        defaultPassword: req.body?.defaultPassword ? String(req.body.defaultPassword) : void 0
      });
      return await sendMutationWithState(actor, res, result);
    } catch (error) {
      return res.status(500).json({ ok: false, message: error.message });
    }
  });
  app.post("/api/actions/users", requireAuth, async (req, res) => {
    const actor = requireRole(req, res, ["super_admin"]);
    if (!actor) return;
    try {
      const result = await createUserBySuperAdminDb(actor, req.body);
      return await sendMutationWithState(actor, res, result);
    } catch (error) {
      return res.status(500).json({ ok: false, message: error.message });
    }
  });
  app.patch("/api/actions/users/:id/status", requireAuth, async (req, res) => {
    const actor = requireRole(req, res, ["super_admin"]);
    if (!actor) return;
    try {
      const result = await updateUserAccountStatusDb(
        actor,
        String(req.params.id),
        req.body?.nextStatus,
        String(req.body?.reason ?? ""),
        req.body?.bindLocationId
      );
      return await sendMutationWithState(actor, res, result);
    } catch (error) {
      return res.status(500).json({ ok: false, message: error.message });
    }
  });
  app.patch("/api/actions/users/:id/role", requireAuth, async (req, res) => {
    const actor = requireRole(req, res, ["super_admin"]);
    if (!actor) return;
    try {
      const result = await changeUserRoleDb(
        actor,
        String(req.params.id),
        req.body?.nextRole,
        String(req.body?.reason ?? "")
      );
      return await sendMutationWithState(actor, res, result);
    } catch (error) {
      return res.status(500).json({ ok: false, message: error.message });
    }
  });
  app.post(
    "/api/actions/users/:id/reset-password",
    requireAuth,
    async (req, res) => {
      const actor = requireRole(req, res, ["super_admin"]);
      if (!actor) return;
      try {
        const result = await resetUserPasswordDb(actor, String(req.params.id));
        return await sendMutationWithState(actor, res, result);
      } catch (error) {
        return res.status(500).json({ ok: false, message: error.message });
      }
    }
  );
  app.patch("/api/actions/users/:id", requireAuth, async (req, res) => {
    const actor = requireRole(req, res, ["super_admin"]);
    if (!actor) return;
    try {
      const result = await updateUserBySuperAdminDb(actor, String(req.params.id), req.body);
      return await sendMutationWithState(actor, res, result);
    } catch (error) {
      return res.status(500).json({ ok: false, message: error.message });
    }
  });
  app.delete("/api/actions/users/:id", requireAuth, async (req, res) => {
    const actor = requireRole(req, res, ["super_admin"]);
    if (!actor) return;
    try {
      const result = await deleteUserBySuperAdminDb(
        actor,
        String(req.params.id),
        String(req.body?.reason ?? "")
      );
      return await sendMutationWithState(actor, res, result);
    } catch (error) {
      return res.status(500).json({ ok: false, message: error.message });
    }
  });
  app.post(
    "/api/actions/students/bulk-assign-teacher",
    requireAuth,
    async (req, res) => {
      const actor = requireRole(req, res, ["guru", "super_admin"]);
      if (!actor) return;
      try {
        const result = await bulkAssignStudentTeacherDb(actor, {
          studentIds: Array.isArray(req.body?.studentIds) ? req.body.studentIds : [],
          teacherId: req.body?.teacherId ? String(req.body.teacherId) : void 0
        });
        return await sendMutationWithState(actor, res, result);
      } catch (error) {
        return res.status(500).json({ ok: false, message: error.message });
      }
    }
  );
  app.post(
    "/api/actions/students/:id/assign-teacher",
    requireAuth,
    async (req, res) => {
      const actor = requireRole(req, res, ["guru", "super_admin"]);
      if (!actor) return;
      try {
        const result = await assignStudentTeacherDb(actor, {
          studentId: String(req.params.id),
          teacherId: req.body?.teacherId ? String(req.body.teacherId) : void 0
        });
        return await sendMutationWithState(actor, res, result);
      } catch (error) {
        return res.status(500).json({ ok: false, message: error.message });
      }
    }
  );
  app.post(
    "/api/actions/students/:id/unlock-journal-lock",
    requireAuth,
    async (req, res) => {
      const actor = requireRole(req, res, ["admin_industri", "guru", "super_admin"]);
      if (!actor) return;
      try {
        const result = await unlockStudentJournalAttendanceDb(actor, {
          studentId: String(req.params.id),
          reason: req.body?.reason ? String(req.body.reason) : void 0
        });
        return await sendMutationWithState(actor, res, result);
      } catch (error) {
        return res.status(500).json({ ok: false, message: error.message });
      }
    }
  );
  app.post("/api/actions/locations", requireAuth, async (req, res) => {
    const actor = requireRole(req, res, ["admin_industri", "super_admin"]);
    if (!actor) return;
    try {
      const result = await savePracticeLocationDb(actor, req.body);
      return await sendMutationWithState(actor, res, result);
    } catch (error) {
      return res.status(500).json({ ok: false, message: error.message });
    }
  });
  app.post(
    "/api/locations/resolve-google-maps",
    requireAuth,
    async (req, res) => {
      const actor = requireRole(req, res, ["admin_industri", "super_admin"]);
      if (!actor) return;
      const rawInputUrl = String(req.body?.url ?? "").trim();
      const validation = validateGoogleMapsUrl(rawInputUrl);
      if (!validation.ok) {
        return res.status(400).json({ ok: false, message: validation.error });
      }
      const warnings2 = [];
      let currentUrl = validation.url.toString();
      const MAX_HOPS = 5;
      for (let hop = 0; hop < MAX_HOPS; hop++) {
        let host = "";
        try {
          host = new URL(currentUrl).hostname.toLowerCase();
        } catch {
          break;
        }
        const isShortLink = host === "maps.app.goo.gl" || host === "goo.gl";
        if (!isShortLink && /!3d-?\d|@-?\d/.test(currentUrl)) {
          break;
        }
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 8e3);
        try {
          const hopResp = await fetch(currentUrl, {
            method: "GET",
            redirect: "manual",
            signal: controller.signal,
            headers: {
              "User-Agent": "SimaPraktik-HITS/1.4 (LocationResolver)",
              Accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.1"
            }
          });
          clearTimeout(timeout);
          if (hopResp.status >= 300 && hopResp.status < 400) {
            const locHeader = hopResp.headers.get("location");
            if (!locHeader) break;
            const nextCandidate = new URL(locHeader, currentUrl).toString();
            const nextCheck = validateGoogleMapsUrl(nextCandidate);
            if (!nextCheck.ok) {
              return res.status(400).json({
                ok: false,
                message: "Tujuan redirect tautan bukan domain resmi Google Maps."
              });
            }
            currentUrl = nextCheck.url.toString();
            continue;
          }
          break;
        } catch {
          clearTimeout(timeout);
          warnings2.push(
            "Tautan pendek tidak dapat diurai penuh oleh server saat ini; menggunakan metadata URL yang tersedia."
          );
          break;
        }
      }
      const parsedMeta = parseGoogleMapsUrlMetadata(currentUrl);
      const mapsApiKey = (process.env.VITE_GOOGLE_MAPS_API_KEY || process.env.GOOGLE_MAPS_API_KEY || "").trim();
      const buildFallbackPayload = () => ({
        googlePlaceId: parsedMeta.placeId,
        googleViewUrl: currentUrl,
        name: parsedMeta.placeName,
        address: null,
        latitude: parsedMeta.latitude,
        longitude: parsedMeta.longitude,
        googleRating: null,
        googleReviewCount: null,
        googleReviewSummary: null,
        googlePhotos: [],
        googleReviews: [],
        googleSyncedAt: (/* @__PURE__ */ new Date()).toISOString()
      });
      if (!mapsApiKey) {
        if (parsedMeta.latitude === null || parsedMeta.longitude === null) {
          return res.status(400).json({
            ok: false,
            source: "url_only",
            message: "Koordinat tidak ditemukan dari tautan tersebut. Pastikan menyalin link penuh tempat dari Google Maps (atau aktifkan API Key Google Maps di server)."
          });
        }
        warnings2.push(
          "Koordinat dan nama tempat berhasil diambil langsung dari link Google Maps. Untuk menarik foto, rating, ulasan, dan ringkasan review otomatis, pastikan secret Google Maps API Key sudah aktif di server."
        );
        return res.json({
          ok: true,
          source: "url_only",
          warnings: warnings2,
          message: "Data koordinat berhasil diambil dari tautan Google Maps. Foto & ulasan akan otomatis tertarik setelah Google Maps Places API aktif.",
          data: buildFallbackPayload()
        });
      }
      const FULL_FIELD_MASK = "id,displayName,formattedAddress,location,rating,userRatingCount,reviews,reviewSummary,photos,googleMapsUri";
      const BASIC_FIELD_MASK = "id,displayName,formattedAddress,location,rating,userRatingCount,googleMapsUri";
      const isQuotaError = (status, bodyText) => status === 429 || bodyText.includes("RESOURCE_EXHAUSTED") || bodyText.includes("OVER_QUERY_LIMIT") || bodyText.toLowerCase().includes("quota exceeded");
      const fetchPlace = async (fieldMask) => {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 9e3);
        try {
          if (parsedMeta.placeId && parsedMeta.placeId.startsWith("ChIJ")) {
            const url = `https://places.googleapis.com/v1/places/${encodeURIComponent(
              parsedMeta.placeId
            )}?languageCode=id`;
            const resp2 = await fetch(url, {
              method: "GET",
              headers: {
                "X-Goog-Api-Key": mapsApiKey,
                "X-Goog-FieldMask": fieldMask
              },
              signal: controller.signal
            });
            const text3 = await resp2.text();
            return { resp: resp2, text: text3, isSearch: false };
          }
          const queryText = parsedMeta.placeName || (parsedMeta.latitude !== null && parsedMeta.longitude !== null ? `${parsedMeta.latitude},${parsedMeta.longitude}` : "");
          if (!queryText) {
            return null;
          }
          const body = {
            textQuery: queryText,
            languageCode: "id",
            pageSize: 1
          };
          if (parsedMeta.latitude !== null && parsedMeta.longitude !== null) {
            body.locationBias = {
              circle: {
                center: {
                  latitude: parsedMeta.latitude,
                  longitude: parsedMeta.longitude
                },
                radius: 250
              }
            };
          }
          const searchMask = fieldMask.split(",").map((f) => `places.${f}`).join(",");
          const resp = await fetch(
            "https://places.googleapis.com/v1/places:searchText",
            {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                "X-Goog-Api-Key": mapsApiKey,
                "X-Goog-FieldMask": searchMask
              },
              body: JSON.stringify(body),
              signal: controller.signal
            }
          );
          const text2 = await resp.text();
          return { resp, text: text2, isSearch: true };
        } finally {
          clearTimeout(timeout);
        }
      };
      try {
        let source = "places_api";
        let attempt = await fetchPlace(FULL_FIELD_MASK);
        if (!attempt) {
          if (parsedMeta.latitude !== null && parsedMeta.longitude !== null) {
            warnings2.push(
              "Nama tempat tidak terbaca dari link; koordinat tetap diambil langsung dari tautan."
            );
            return res.json({
              ok: true,
              source: "url_only",
              warnings: warnings2,
              message: "Koordinat berhasil diambil dari tautan Google Maps.",
              data: buildFallbackPayload()
            });
          }
          return res.status(400).json({
            ok: false,
            message: "Tautan Google Maps tidak memuat nama tempat atau koordinat yang cukup."
          });
        }
        if (isQuotaError(attempt.resp.status, attempt.text)) {
          return res.status(429).json({
            ok: false,
            quotaExceeded: true,
            message: "Kuota Google Maps API sedang mencapai batas sementara. Coba lagi nanti atau periksa pengaturan penagihan Google Cloud."
          });
        }
        if (!attempt.resp.ok && (attempt.resp.status === 400 || attempt.resp.status === 403)) {
          const basicAttempt = await fetchPlace(BASIC_FIELD_MASK);
          if (basicAttempt && isQuotaError(basicAttempt.resp.status, basicAttempt.text)) {
            return res.status(429).json({
              ok: false,
              quotaExceeded: true,
              message: "Kuota Google Maps API sedang mencapai batas sementara. Coba lagi nanti atau periksa pengaturan penagihan Google Cloud."
            });
          }
          if (basicAttempt && basicAttempt.resp.ok) {
            attempt = basicAttempt;
            source = "places_api_basic";
            warnings2.push(
              "Key Google Maps aktif saat ini mendukung nama, alamat, koordinat, dan rating dasar. Foto & ulasan individual memerlukan Google Places API (New) penuh."
            );
          }
        }
        if (!attempt.resp.ok) {
          if (parsedMeta.latitude !== null && parsedMeta.longitude !== null) {
            warnings2.push(
              "Detail penuh Google Places tidak tersedia saat ini; koordinat dan nama tempat tetap diambil dari link Google Maps."
            );
            return res.json({
              ok: true,
              source: "url_only",
              warnings: warnings2,
              message: "Koordinat berhasil diambil dari tautan Google Maps (data Places tambahan tidak tersedia).",
              data: buildFallbackPayload()
            });
          }
          return res.status(502).json({
            ok: false,
            message: "Gagal membaca detail tempat dari Google Maps API. Pastikan tautan mengarah ke lokasi bisnis yang valid."
          });
        }
        const rawJson = JSON.parse(attempt.text);
        const place = attempt.isSearch ? Array.isArray(rawJson?.places) && rawJson.places.length > 0 ? rawJson.places[0] : null : rawJson;
        if (!place) {
          if (parsedMeta.latitude !== null && parsedMeta.longitude !== null) {
            warnings2.push(
              "Tempat belum cocok di indeks Places; koordinat tetap diambil langsung dari tautan."
            );
            return res.json({
              ok: true,
              source: "url_only",
              warnings: warnings2,
              message: "Koordinat berhasil diambil dari tautan Google Maps.",
              data: buildFallbackPayload()
            });
          }
          return res.status(404).json({
            ok: false,
            message: "Lokasi tidak ditemukan di Google Maps Places."
          });
        }
        const photos = Array.isArray(place.photos) ? place.photos.slice(0, 8).map((ph) => {
          const name = String(ph?.name ?? "");
          if (!isValidPlacesPhotoName(name)) return null;
          const firstAttr = Array.isArray(ph?.authorAttributions) ? ph.authorAttributions[0] : null;
          return {
            url: buildProxyPhotoUrl(name, 1200),
            authorName: firstAttr?.displayName ? String(firstAttr.displayName).trim().slice(0, 120) : null,
            authorUri: firstAttr?.uri ? String(firstAttr.uri).trim().slice(0, 500) : null
          };
        }).filter(Boolean) : [];
        const reviews = Array.isArray(place.reviews) ? place.reviews.slice(0, 5).map((rv) => {
          const attr = rv?.authorAttribution ?? {};
          const text2 = String(rv?.text?.text ?? rv?.originalText?.text ?? "").trim();
          const rating2 = Number(rv?.rating);
          return {
            authorName: attr?.displayName ? String(attr.displayName).trim().slice(0, 120) : "Pengguna Google",
            authorUri: attr?.uri ? String(attr.uri).trim().slice(0, 500) : null,
            rating: Number.isFinite(rating2) ? Math.min(5, Math.max(1, rating2)) : 5,
            relativeTime: rv?.relativePublishTimeDescription ? String(rv.relativePublishTimeDescription).trim().slice(0, 80) : null,
            text: text2.slice(0, 800)
          };
        }) : [];
        const rating = typeof place.rating === "number" && Number.isFinite(place.rating) ? Math.round(place.rating * 10) / 10 : null;
        const reviewCount = typeof place.userRatingCount === "number" && Number.isFinite(place.userRatingCount) ? Math.round(place.userRatingCount) : null;
        const directSummary = place?.reviewSummary?.text?.text || place?.editorialSummary?.text || null;
        const summaryText = formatPlaceReviewsSummary({
          editorialOrAiSummary: directSummary,
          rating,
          reviewCount,
          reviewsCountReturned: reviews.length
        });
        const lat = typeof place?.location?.latitude === "number" ? Math.round(place.location.latitude * 1e6) / 1e6 : parsedMeta.latitude;
        const lng = typeof place?.location?.longitude === "number" ? Math.round(place.location.longitude * 1e6) / 1e6 : parsedMeta.longitude;
        return res.json({
          ok: true,
          source,
          warnings: warnings2,
          message: source === "places_api" ? `Data lengkap berhasil diambil dari Google Maps (${photos.length} foto, ${reviews.length} ulasan).` : "Data dasar tempat berhasil diambil dari Google Maps.",
          data: {
            googlePlaceId: place.id ? String(place.id) : parsedMeta.placeId,
            googleViewUrl: place.googleMapsUri ? String(place.googleMapsUri) : currentUrl,
            name: place?.displayName?.text ? String(place.displayName.text) : parsedMeta.placeName,
            address: place.formattedAddress ? String(place.formattedAddress) : null,
            latitude: lat,
            longitude: lng,
            googleRating: rating,
            googleReviewCount: reviewCount,
            googleReviewSummary: summaryText,
            googlePhotos: photos,
            googleReviews: reviews,
            googleSyncedAt: (/* @__PURE__ */ new Date()).toISOString()
          }
        });
      } catch (err) {
        console.error("resolve-google-maps failed:", err);
        if (parsedMeta.latitude !== null && parsedMeta.longitude !== null) {
          warnings2.push(
            "Terjadi kendala saat menghubungi Places API; koordinat tetap diambil dari tautan Google Maps."
          );
          return res.json({
            ok: true,
            source: "url_only",
            warnings: warnings2,
            message: "Koordinat berhasil diambil dari tautan Google Maps.",
            data: buildFallbackPayload()
          });
        }
        return res.status(500).json({
          ok: false,
          message: err?.message || "Gagal memproses tautan Google Maps."
        });
      }
    }
  );
  app.get("/api/locations/google-photo", async (req, res) => {
    const rawName = String(req.query.name ?? "").trim();
    if (!isValidPlacesPhotoName(rawName)) {
      return res.status(400).json({ ok: false, message: "Referensi foto tidak valid." });
    }
    const maxWidthPx = Math.min(
      1600,
      Math.max(200, Math.round(Number(req.query.maxWidthPx) || 1200))
    );
    const mapsApiKey = (process.env.VITE_GOOGLE_MAPS_API_KEY || process.env.GOOGLE_MAPS_API_KEY || "").trim();
    if (!mapsApiKey) {
      return res.status(503).json({
        ok: false,
        message: "Google Maps API Key belum tersedia di server untuk memuat foto Places."
      });
    }
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 9e3);
    try {
      const upstreamUrl = `https://places.googleapis.com/v1/${rawName}/media?maxWidthPx=${maxWidthPx}`;
      const upstream = await fetch(upstreamUrl, {
        method: "GET",
        headers: { "X-Goog-Api-Key": mapsApiKey },
        signal: controller.signal
      });
      clearTimeout(timeout);
      if (upstream.status === 429) {
        return res.status(429).json({
          ok: false,
          quotaExceeded: true,
          message: "Kuota Google Maps API tercapai."
        });
      }
      if (!upstream.ok) {
        return res.status(upstream.status).end();
      }
      const contentType = upstream.headers.get("content-type") || "image/jpeg";
      if (!contentType.toLowerCase().startsWith("image/")) {
        return res.status(502).end();
      }
      const buf = Buffer.from(await upstream.arrayBuffer());
      res.setHeader("Content-Type", contentType);
      res.setHeader("Cache-Control", "public, max-age=86400");
      return res.status(200).send(buf);
    } catch {
      clearTimeout(timeout);
      return res.status(502).end();
    }
  });
  app.delete("/api/actions/locations/:id", requireAuth, async (req, res) => {
    const actor = requireRole(req, res, ["super_admin"]);
    if (!actor) return;
    try {
      const result = await deletePracticeLocationDb(actor, String(req.params.id), {
        force: Boolean(req.body?.force),
        reason: req.body?.reason ? String(req.body.reason) : void 0
      });
      return await sendMutationWithState(actor, res, result);
    } catch (error) {
      return res.status(500).json({ ok: false, message: error.message });
    }
  });
  app.post("/api/actions/placements/bulk", requireAuth, async (req, res) => {
    const actor = requireRole(req, res, ["admin_industri", "guru", "super_admin"]);
    if (!actor) return;
    try {
      const result = await bulkSavePlacementsDb(actor, {
        studentIds: Array.isArray(req.body?.studentIds) ? req.body.studentIds : [],
        locationId: String(req.body?.locationId ?? ""),
        practiceAdminId: req.body?.practiceAdminId ? String(req.body.practiceAdminId) : void 0,
        teacherId: req.body?.teacherId ? String(req.body.teacherId) : void 0,
        startDate: req.body?.startDate ? String(req.body.startDate) : void 0,
        endDate: req.body?.endDate ? String(req.body.endDate) : void 0,
        shiftName: String(req.body?.shiftName ?? "Shift 1 (Morning)"),
        checkInStart: String(req.body?.checkInStart ?? "07:00"),
        checkOutEnd: String(req.body?.checkOutEnd ?? "15:00"),
        assignedDivision: req.body?.assignedDivision !== void 0 ? req.body.assignedDivision ? String(req.body.assignedDivision) : null : void 0,
        reason: req.body?.reason ? String(req.body.reason) : void 0,
        pullFromPrevious: Boolean(req.body?.pullFromPrevious)
      });
      return await sendMutationWithState(actor, res, result);
    } catch (error) {
      return res.status(500).json({ ok: false, message: error.message });
    }
  });
  app.post("/api/actions/placements/bulk-division", requireAuth, async (req, res) => {
    const actor = requireRole(req, res, ["admin_industri", "guru", "super_admin"]);
    if (!actor) return;
    try {
      const result = await bulkUpdatePlacementDivisionsDb(actor, {
        assignments: Array.isArray(req.body?.assignments) ? req.body.assignments : []
      });
      return await sendMutationWithState(actor, res, result);
    } catch (error) {
      return res.status(500).json({ ok: false, message: error.message });
    }
  });
  app.post("/api/actions/placements", requireAuth, async (req, res) => {
    const actor = requireRole(req, res, ["admin_industri", "guru", "super_admin"]);
    if (!actor) return;
    try {
      const result = await savePlacementDb(actor, req.body);
      return await sendMutationWithState(actor, res, result);
    } catch (error) {
      return res.status(500).json({ ok: false, message: error.message });
    }
  });
  app.post(
    "/api/actions/placements/:id/validate",
    requireAuth,
    async (req, res) => {
      const actor = requireRole(req, res, ["admin_industri", "super_admin"]);
      if (!actor) return;
      try {
        const result = await validatePlacementByAdminDb(actor, {
          placementId: String(req.params.id),
          decision: req.body?.decision === "Ditolak" ? "Ditolak" : "Aktif",
          note: req.body?.note ? String(req.body.note) : void 0
        });
        return await sendMutationWithState(actor, res, result);
      } catch (error) {
        return res.status(500).json({ ok: false, message: error.message });
      }
    }
  );
  app.post("/api/actions/attendance/manage", requireAuth, async (req, res) => {
    const actor = requireRole(req, res, ["guru", "admin_industri", "super_admin"]);
    if (!actor) return;
    try {
      const result = await manageAttendanceAndValidationDb(actor, req.body);
      return await sendMutationWithState(actor, res, result);
    } catch (error) {
      return res.status(500).json({ ok: false, message: error.message });
    }
  });
  app.patch("/api/actions/attendance/:id", requireAuth, async (req, res) => {
    const actor = requireRole(req, res, ["guru", "admin_industri", "super_admin"]);
    if (!actor) return;
    try {
      const result = await updateAttendanceRecordDb(actor, {
        ...req.body,
        attendanceId: String(req.params.id)
      });
      return await sendMutationWithState(actor, res, result);
    } catch (error) {
      return res.status(500).json({ ok: false, message: error.message });
    }
  });
  app.delete("/api/actions/attendance/:id", requireAuth, async (req, res) => {
    const actor = requireRole(req, res, ["guru", "admin_industri", "super_admin"]);
    if (!actor) return;
    try {
      const result = await deleteAttendanceRecordDb(
        actor,
        String(req.params.id),
        String(req.body?.reason ?? "")
      );
      return await sendMutationWithState(actor, res, result);
    } catch (error) {
      return res.status(500).json({ ok: false, message: error.message });
    }
  });
  app.patch("/api/actions/journals/:id", requireAuth, async (req, res) => {
    const actor = requireRole(req, res, ["guru", "admin_industri", "super_admin"]);
    if (!actor) return;
    try {
      const result = await updateDailyJournalRecordDb(actor, {
        ...req.body,
        journalId: String(req.params.id)
      });
      return await sendMutationWithState(actor, res, result);
    } catch (error) {
      return res.status(500).json({ ok: false, message: error.message });
    }
  });
  app.delete("/api/actions/journals/:id", requireAuth, async (req, res) => {
    const actor = requireRole(req, res, ["guru", "admin_industri", "super_admin"]);
    if (!actor) return;
    try {
      const result = await deleteDailyJournalRecordDb(
        actor,
        String(req.params.id),
        String(req.body?.reason ?? "")
      );
      return await sendMutationWithState(actor, res, result);
    } catch (error) {
      return res.status(500).json({ ok: false, message: error.message });
    }
  });
  app.patch("/api/actions/validations/:id", requireAuth, async (req, res) => {
    const actor = requireRole(req, res, ["guru", "admin_industri", "super_admin"]);
    if (!actor) return;
    try {
      const result = await updateValidationScoreDb(actor, {
        ...req.body,
        validationId: String(req.params.id)
      });
      return await sendMutationWithState(actor, res, result);
    } catch (error) {
      return res.status(500).json({ ok: false, message: error.message });
    }
  });
  app.delete("/api/actions/validations/:id", requireAuth, async (req, res) => {
    const actor = requireRole(req, res, ["guru", "admin_industri", "super_admin"]);
    if (!actor) return;
    try {
      const result = await deleteValidationScoreDb(
        actor,
        String(req.params.id),
        String(req.body?.reason ?? "")
      );
      return await sendMutationWithState(actor, res, result);
    } catch (error) {
      return res.status(500).json({ ok: false, message: error.message });
    }
  });
  app.patch("/api/actions/journal-reviews/:id", requireAuth, async (req, res) => {
    const actor = requireRole(req, res, ["guru", "admin_industri", "super_admin"]);
    if (!actor) return;
    try {
      const result = await updateJournalReviewDb(actor, {
        ...req.body,
        reviewId: String(req.params.id)
      });
      return await sendMutationWithState(actor, res, result);
    } catch (error) {
      return res.status(500).json({ ok: false, message: error.message });
    }
  });
  app.delete("/api/actions/journal-reviews/:id", requireAuth, async (req, res) => {
    const actor = requireRole(req, res, ["guru", "admin_industri", "super_admin"]);
    if (!actor) return;
    try {
      const result = await deleteJournalReviewDb(
        actor,
        String(req.params.id),
        String(req.body?.reason ?? "")
      );
      return await sendMutationWithState(actor, res, result);
    } catch (error) {
      return res.status(500).json({ ok: false, message: error.message });
    }
  });
  app.post("/api/actions/archives/create-and-clean", requireAuth, async (req, res) => {
    const actor = requireRole(req, res, ["super_admin"]);
    if (!actor) return;
    try {
      const result = await archiveSessionAndCleanDb(actor, {
        title: String(req.body?.title ?? ""),
        academicYear: String(req.body?.academicYear ?? "")
      });
      return await sendMutationWithState(actor, res, result);
    } catch (error) {
      return res.status(500).json({ ok: false, message: error.message });
    }
  });
  app.post("/api/actions/archives/restore", requireAuth, async (req, res) => {
    const actor = requireRole(req, res, ["super_admin"]);
    if (!actor) return;
    try {
      const result = await restoreSessionBackupDb(actor, {
        archiveId: req.body?.archiveId ? String(req.body.archiveId) : void 0,
        snapshotData: req.body?.snapshotData && typeof req.body.snapshotData === "object" ? req.body.snapshotData : void 0
      });
      return await sendMutationWithState(actor, res, result);
    } catch (error) {
      return res.status(500).json({ ok: false, message: error.message });
    }
  });
  app.post("/api/actions/archives/activate-view", requireAuth, async (req, res) => {
    const actor = requireRole(req, res, ["super_admin"]);
    if (!actor) return;
    try {
      const archiveId = req.body?.archiveId ? String(req.body.archiveId) : null;
      const result = await setActiveArchiveViewDb(actor, archiveId);
      return await sendMutationWithState(actor, res, result);
    } catch (error) {
      return res.status(500).json({ ok: false, message: error.message });
    }
  });
  app.put("/api/actions/settings", requireAuth, async (req, res) => {
    const actor = requireRole(req, res, ["super_admin"]);
    if (!actor) return;
    try {
      const result = await updateSystemSettingsDb(
        actor,
        req.body?.next,
        String(req.body?.reason ?? "")
      );
      return await sendMutationWithState(actor, res, result);
    } catch (error) {
      return res.status(500).json({ ok: false, message: error.message });
    }
  });
  app.post("/api/actions/backups/academic-year", requireAuth, async (req, res) => {
    const actor = requireRole(req, res, ["super_admin"]);
    if (!actor) return;
    try {
      const result = await recordAcademicYearBackupDb(actor, {
        academicYear: String(req.body?.academicYear ?? ""),
        format: req.body?.format === "CSV" ? "CSV" : "JSON",
        summaryText: String(req.body?.summaryText ?? "")
      });
      return await sendMutationWithState(actor, res, result);
    } catch (error) {
      return res.status(500).json({ ok: false, message: error.message });
    }
  });
  app.post("/api/actions/notifications/send-email", requireAuth, async (req, res) => {
    const actor = requireRole(req, res, ["siswa", "admin_industri", "guru", "super_admin"]);
    if (!actor) return;
    try {
      const result = await sendEmailNotificationDigestDb(actor, {
        targetEmail: req.body?.targetEmail ? String(req.body.targetEmail) : void 0,
        subject: String(req.body?.subject ?? ""),
        summaryLines: Array.isArray(req.body?.summaryLines) ? req.body.summaryLines : []
      });
      return await sendMutationWithState(actor, res, result);
    } catch (error) {
      return res.status(500).json({ ok: false, message: error.message });
    }
  });
  app.patch("/api/actions/profile/avatar", requireAuth, async (req, res) => {
    const actor = requireRole(req, res, ["siswa", "admin_industri", "guru", "super_admin"]);
    if (!actor) return;
    try {
      const rawAvatar = typeof req.body?.avatarUrl === "string" ? req.body.avatarUrl : null;
      const result = await updateUserAvatarDb(actor, rawAvatar);
      if (!result.ok) {
        return res.status(400).json(result);
      }
      const updatedActor = { ...actor, avatarUrl: result.avatarUrl ?? null };
      return await sendMutationWithState(updatedActor, res, result);
    } catch (error) {
      return res.status(500).json({ ok: false, message: error.message });
    }
  });
  app.patch("/api/actions/profile/social-links", requireAuth, async (req, res) => {
    const actor = requireRole(req, res, ["siswa", "admin_industri", "guru", "super_admin"]);
    if (!actor) return;
    try {
      const result = await updateUserSocialLinksDb(actor, {
        instagramUrl: typeof req.body?.instagramUrl === "string" ? req.body.instagramUrl : null,
        tiktokUrl: typeof req.body?.tiktokUrl === "string" ? req.body.tiktokUrl : null,
        linkedinUrl: typeof req.body?.linkedinUrl === "string" ? req.body.linkedinUrl : null,
        otherSocialUrl: typeof req.body?.otherSocialUrl === "string" ? req.body.otherSocialUrl : null
      });
      if (!result.ok) {
        return res.status(400).json(result);
      }
      const updatedActor = {
        ...actor,
        instagramUrl: result.socialLinks?.instagramUrl ?? null,
        tiktokUrl: result.socialLinks?.tiktokUrl ?? null,
        linkedinUrl: result.socialLinks?.linkedinUrl ?? null,
        otherSocialUrl: result.socialLinks?.otherSocialUrl ?? null
      };
      return await sendMutationWithState(updatedActor, res, result);
    } catch (error) {
      return res.status(500).json({ ok: false, message: error.message });
    }
  });
  app.patch("/api/actions/profile/password", requireAuth, async (req, res) => {
    const actor = requireRole(req, res, ["siswa", "admin_industri", "guru", "super_admin"]);
    if (!actor) return;
    if (req.simOriginSuperAdminId) {
      return res.status(403).json({
        ok: false,
        message: "Tidak dapat mengubah kata sandi akun saat mode uji coba peran aktif."
      });
    }
    const pwLimit = passwordChangeLimiter.consume(`pw:${actor.id}`);
    if (!pwLimit.allowed) {
      res.setHeader("Retry-After", String(pwLimit.retryAfterSeconds));
      return res.status(429).json({
        ok: false,
        message: `Terlalu banyak percobaan ubah kata sandi. Silakan tunggu ${formatRetryWaitIndonesian(
          pwLimit.retryAfterSeconds
        )}.`
      });
    }
    try {
      const result = await changeOwnPasswordDb(actor, {
        currentPassword: String(req.body?.currentPassword ?? ""),
        newPassword: String(req.body?.newPassword ?? ""),
        confirmPassword: String(req.body?.confirmPassword ?? "")
      });
      if (!result.ok) {
        return res.status(400).json(result);
      }
      const updatedActor = { ...actor, mustChangePassword: false };
      return await sendMutationWithState(updatedActor, res, result);
    } catch (error) {
      return res.status(500).json({ ok: false, message: error.message });
    }
  });
  app.patch("/api/actions/student/cv-profile", requireAuth, async (req, res) => {
    const actor = requireRole(req, res, ["siswa"]);
    if (!actor) return;
    if (req.simOriginSuperAdminId) {
      return res.status(403).json({
        ok: false,
        message: "Tidak dapat mengubah identitas CV siswa saat mode uji coba peran aktif."
      });
    }
    try {
      const result = await updateStudentCvProfileDb(actor, {
        phone: String(req.body?.phone ?? ""),
        birthPlace: String(req.body?.birthPlace ?? ""),
        birthDate: String(req.body?.birthDate ?? ""),
        gender: String(req.body?.gender ?? ""),
        religion: String(req.body?.religion ?? ""),
        address: String(req.body?.address ?? ""),
        parentName: String(req.body?.parentName ?? ""),
        parentPhone: String(req.body?.parentPhone ?? ""),
        personalSummary: String(req.body?.personalSummary ?? ""),
        languages: String(req.body?.languages ?? ""),
        skills: String(req.body?.skills ?? ""),
        certifications: typeof req.body?.certifications === "string" ? req.body.certifications : null,
        organizations: typeof req.body?.organizations === "string" ? req.body.organizations : null,
        hobbies: typeof req.body?.hobbies === "string" ? req.body.hobbies : null,
        heightCm: req.body?.heightCm ?? null,
        weightKg: req.body?.weightKg ?? null,
        instagramUrl: typeof req.body?.instagramUrl === "string" ? req.body.instagramUrl : null,
        tiktokUrl: typeof req.body?.tiktokUrl === "string" ? req.body.tiktokUrl : null,
        linkedinUrl: typeof req.body?.linkedinUrl === "string" ? req.body.linkedinUrl : null,
        otherSocialUrl: typeof req.body?.otherSocialUrl === "string" ? req.body.otherSocialUrl : null
      });
      if (!result.ok) {
        return res.status(400).json(result);
      }
      const updatedActor = {
        ...actor,
        phone: String(req.body?.phone ?? actor.phone).trim(),
        instagramUrl: typeof req.body?.instagramUrl === "string" ? req.body.instagramUrl.trim() || null : actor.instagramUrl ?? null,
        tiktokUrl: typeof req.body?.tiktokUrl === "string" ? req.body.tiktokUrl.trim() || null : actor.tiktokUrl ?? null,
        linkedinUrl: typeof req.body?.linkedinUrl === "string" ? req.body.linkedinUrl.trim() || null : actor.linkedinUrl ?? null,
        otherSocialUrl: typeof req.body?.otherSocialUrl === "string" ? req.body.otherSocialUrl.trim() || null : actor.otherSocialUrl ?? null
      };
      return await sendMutationWithState(updatedActor, res, result);
    } catch (error) {
      return res.status(500).json({ ok: false, message: error.message });
    }
  });
  app.post("/api/actions/reset-demo", requireAuth, async (req, res) => {
    const actor = requireRole(req, res, ["super_admin"]);
    if (!actor) return;
    const confirmationText = String(req.body?.confirmationText ?? "").trim();
    if (confirmationText !== "RESET") {
      return res.status(400).json({
        ok: false,
        message: 'Konfirmasi wajib: ketik tepat kata "RESET" untuk menjalankan reset data demo.'
      });
    }
    try {
      const backup = await resetAllToSeedData({
        id: actor.id,
        name: actor.name,
        role: actor.role
      });
      const state = await loadScopedDatabaseState(actor);
      return res.json({
        ok: true,
        message: `Auto-backup otomatis tersimpan sebagai "${backup.archiveTitle}". Database telah direset ke data awal Program HITS dan dapat dipulihkan kapan saja dari menu Arsip Sesi.`,
        state,
        user: actor
      });
    } catch (error) {
      return res.status(500).json({ ok: false, message: error.message });
    }
  });
  app.use("/api", (_req, res) => {
    res.status(404).json({ ok: false, message: "Endpoint API tidak ditemukan." });
  });
  return app;
}
var init_apiApp = __esm({
  "src/apiApp.ts"() {
    init_db();
    init_mutations();
    init_repository();
    init_schema();
    init_rules();
    init_cronScheduler();
    init_rateLimit();
    init_googleMapsUrl();
    init_firebase_admin();
    init_firebaseAuthErrors();
    init_security();
    init_auth();
  }
});

// src/vercelEntry.ts
var cachedApp = null;
async function getApiApp() {
  if (!cachedApp) {
    const { createApiApp: createApiApp2 } = await Promise.resolve().then(() => (init_apiApp(), apiApp_exports));
    cachedApp = createApiApp2();
  }
  return cachedApp;
}
async function handler(req, res) {
  try {
    const app = await getApiApp();
    await new Promise((resolve) => {
      res.once("finish", resolve);
      res.once("close", resolve);
      app(req, res);
    });
  } catch (error) {
    console.error("Vercel API handler initialization error:", error);
    if (!res.headersSent) {
      res.status(500).json({
        ok: false,
        message: error?.message || "Gagal menginisialisasi fungsi API serverless."
      });
    }
  }
}
export {
  handler as default
};
