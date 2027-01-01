import { and, desc, eq, gte, inArray } from 'drizzle-orm';
import {
  createSeedDatabase,
  type AppDatabaseState,
} from '../data/seedData.ts';
import type {
  ActivityLog,
  AttendanceCorrection,
  AttendanceRecord,
  AttendanceValidation,
  DailyJournal,
  JournalReview,
  LeaveOrSickRequest,
  LoginLog,
  LocationShift,
  PracticeAdmin,
  PracticeLocation,
  PracticeSchedule,
  RoleCode,
  SessionArchiveMeta,
  SessionArchiveSummary,
  Student,
  StudentPlacement,
  SystemSettings,
  Teacher,
  TeacherVisit,
  User,
  WarningItem,
} from '../domain/types.ts';
import {
  resolveDeveloperTeamProfiles,
  type ResolvedDeveloperProfile,
} from '../domain/appInfo.ts';
import {
  computePublicMonthlyHighlights,
  DEFAULT_TEMP_PASSWORD,
  formatCsvExport,
  type PublicHighlightsData,
} from '../domain/rules.ts';
import { hashPassword, verifyPassword } from '../lib/security.ts';
import {
  db,
  diagnoseDatabaseError,
  isMissingColumnError,
  resetDatabasePool,
  withDbRetry,
} from './index.ts';
import {
  ensureRuntimeSchemaSynced,
  resetRuntimeSchemaSyncCache,
} from './runtimeSchemaSync.ts';
import {
  activityLogs,
  attendanceCorrections,
  attendanceRecords,
  attendanceValidations,
  dailyJournals,
  journalReviews,
  leaveRequests,
  locationShifts,
  loginLogs,
  otpVerifications,
  placements,
  practiceAdmins,
  practiceLocations,
  schedules,
  sessionArchives,
  students,
  systemSettings,
  teacherVisits,
  teachers,
  users,
  warnings,
} from './schema.ts';

let seedPromise: Promise<void> | null = null;

export interface ArchiveSnapshotPayload {
  users: Array<typeof users.$inferSelect>;
  students: Student[];
  teachers: Teacher[];
  practiceLocations: PracticeLocation[];
  locationShifts: LocationShift[];
  practiceAdmins: PracticeAdmin[];
  placements: StudentPlacement[];
  schedules: PracticeSchedule[];
  attendanceRecords: AttendanceRecord[];
  attendanceValidations: AttendanceValidation[];
  attendanceCorrections: AttendanceCorrection[];
  leaveRequests: LeaveOrSickRequest[];
  dailyJournals: DailyJournal[];
  journalReviews: JournalReview[];
  teacherVisits?: TeacherVisit[];
  warnings: WarningItem[];
  activityLogs: ActivityLog[];
  loginLogs: LoginLog[];
  settings: SystemSettings;
}

function sanitizeUser(u: {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: string;
  status: string;
  identityNumber: string;
  nik?: string | null;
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
}): User {
  const safeStatus: User['status'] =
    u.status === 'pending_otp' ? 'pending_approval' : (u.status as User['status']);
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    phone: u.phone,
    passwordHash: '',
    role: u.role as RoleCode,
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
    createdAt: u.createdAt,
  };
}

async function seedDatabaseRows(): Promise<void> {
  const seed = createSeedDatabase();

  await db
    .insert(users)
    .values(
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
        createdAt: u.createdAt,
      }))
    )
    .onConflictDoNothing();

  await db.insert(teachers).values(seed.teachers).onConflictDoNothing();
  await db.insert(students).values(seed.students).onConflictDoNothing();
  await db.insert(practiceLocations).values(seed.practiceLocations).onConflictDoNothing();
  await db.insert(locationShifts).values(seed.locationShifts).onConflictDoNothing();
  await db.insert(practiceAdmins).values(seed.practiceAdmins).onConflictDoNothing();
  await db.insert(placements).values(seed.placements).onConflictDoNothing();
  await db
    .insert(schedules)
    .values(
      seed.schedules.map((s) => ({
        id: s.id,
        placementId: s.placementId,
        studentId: s.studentId,
        date: s.date,
        shiftName: s.shiftName,
        startTime: s.startTime,
        endTime: s.endTime,
        taskRole: s.taskRole ?? null,
        isHoliday: Boolean(s.isHoliday),
      }))
    )
    .onConflictDoNothing();

  await db.insert(attendanceRecords).values(seed.attendanceRecords).onConflictDoNothing();
  await db
    .insert(attendanceValidations)
    .values(seed.attendanceValidations)
    .onConflictDoNothing();
  await db
    .insert(attendanceCorrections)
    .values(seed.attendanceCorrections)
    .onConflictDoNothing();
  await db.insert(leaveRequests).values(seed.leaveRequests).onConflictDoNothing();
  await db.insert(dailyJournals).values(seed.dailyJournals).onConflictDoNothing();
  await db.insert(journalReviews).values(seed.journalReviews).onConflictDoNothing();
  if (seed.teacherVisits.length > 0) {
    await db
      .insert(teacherVisits)
      .values(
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
          updatedAt: v.updatedAt,
        }))
      )
      .onConflictDoNothing();
  }
  await db.insert(warnings).values(seed.warnings).onConflictDoNothing();
  await db.insert(activityLogs).values(seed.activityLogs).onConflictDoNothing();
  await db.insert(loginLogs).values(seed.loginLogs).onConflictDoNothing();
  await db
    .insert(systemSettings)
    .values({
      id: 'default',
      ...seed.settings,
      activeArchiveId: null,
    })
    .onConflictDoNothing();
}

export async function ensureSeededIfEmpty(): Promise<void> {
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
        const existingShifts = await db
          .select({ id: locationShifts.id })
          .from(locationShifts)
          .limit(1);
        if (existingShifts.length === 0) {
          const seed = createSeedDatabase();
          await db.insert(locationShifts).values(seed.locationShifts).onConflictDoNothing();
        }
        const existingSettings = await db
          .select({ id: systemSettings.id })
          .from(systemSettings)
          .where(eq(systemSettings.id, 'default'))
          .limit(1);
        if (existingSettings.length === 0) {
          const seed = createSeedDatabase();
          await db
            .insert(systemSettings)
            .values({
              id: 'default',
              ...seed.settings,
              activeArchiveId: null,
            })
            .onConflictDoNothing();
        }
      }
    } catch (error) {
      seedPromise = null;
      resetRuntimeSchemaSyncCache();
      console.error('Failed ensuring seed data in database:', error);
      throw new Error(diagnoseDatabaseError(error), {
        cause: error,
      });
    }
  })();

  return seedPromise;
}

export async function resetAllToSeedData(actor?: {
  id: string;
  name: string;
  role?: RoleCode;
}): Promise<{
  archiveId: string;
  archiveTitle: string;
  summary: SessionArchiveSummary;
}> {
  try {
    // 1. Capture full snapshot and persist auto-backup BEFORE deleting any row.
    const { snapshot, summary } = await captureFullDatabaseSnapshot();
    const now = new Date();
    const stamp = now.toISOString().slice(0, 19);
    const displayStamp = stamp.replace('T', ' ');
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
      createdByUserId: actor?.id ?? 'system',
      createdByName: actor?.name ?? 'Super Admin',
      summaryJson: summary,
      snapshotJson: snapshot as unknown as Record<string, unknown>,
    });

    // 2. Now safely reset operational & master tables (session_archives is preserved).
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

    // 3. Record fresh audit entry pointing directly to the preserved auto-backup.
    await db.insert(activityLogs).values({
      id: `log-reset-${Date.now()}`,
      timestamp: stamp,
      userId: actor?.id ?? 'usr-super',
      userName: actor?.name ?? 'Super Admin',
      userRole: actor?.role ?? 'super_admin',
      action: 'Reset Data Demo (dengan Auto-Backup)',
      module: 'Sistem',
      recordId: archiveId,
      beforeData: `User:${summary.totalUsers}, Siswa:${summary.totalStudents}, Lokasi:${summary.totalLocations}, Absen:${summary.totalAttendance}, Jurnal:${summary.totalJournals}`,
      afterData: `Auto-backup tersimpan di "${archiveTitle}" · Database direset ke data awal`,
      reason: 'Konfirmasi manual RESET oleh Super Admin dengan pengaman auto-backup',
      ipAddress: 'server',
      device: 'System Guard',
      result: 'Berhasil',
      approvalId: null,
      isFlagged: true,
      flagLabel: 'Auto-Backup & Reset Demo',
    });

    return { archiveId, archiveTitle, summary };
  } catch (error) {
    console.error('Failed resetting Cloud SQL seed data:', error);
    throw new Error('Failed to reset database.', { cause: error });
  }
}

async function withSchemaRetry<T>(operation: () => Promise<T>): Promise<T> {
  try {
    return await withDbRetry(operation);
  } catch (error) {
    if (!isMissingColumnError(error)) {
      throw error;
    }
    console.warn('[schema-sync] Skema kolom tertinggal (42703/42P01); mencoba sinkronisasi ulang otomatis.');
    seedPromise = null;
    resetRuntimeSchemaSyncCache();
    await ensureRuntimeSchemaSynced();
    return await withDbRetry(operation);
  }
}

export async function findUserRecordByEmail(email: string) {
  try {
    return await withSchemaRetry(async () => {
      await ensureSeededIfEmpty();
      const rows = await db
        .select()
        .from(users)
        .where(eq(users.email, email.trim().toLowerCase()))
        .limit(1);
      return rows[0] ?? null;
    });
  } catch (error) {
    console.error('Database query failed (findUserRecordByEmail):', error);
    throw new Error(diagnoseDatabaseError(error), { cause: error });
  }
}

export async function findUserRecordByEmailOrNis(identifier: string) {
  try {
    return await withSchemaRetry(async () => {
      await ensureSeededIfEmpty();
      const raw = identifier.trim();
      if (!raw) return null;

      // If identifier looks like an email, lookup by email directly
      if (raw.includes('@')) {
        const rows = await db
          .select()
          .from(users)
          .where(eq(users.email, raw.toLowerCase()))
          .limit(1);
        return rows[0] ?? null;
      }

      // Otherwise treat as student NIS (primary key code for students)
      const normalizedNis = raw.replace(/\s+/g, '');
      const studentRows = await db
        .select({ userId: students.userId })
        .from(students)
        .where(eq(students.nis, normalizedNis))
        .limit(1);

      if (studentRows[0]?.userId) {
        const byStudent = await db
          .select()
          .from(users)
          .where(eq(users.id, studentRows[0].userId))
          .limit(1);
        if (byStudent[0]) return byStudent[0];
      }

      // Fallback: match student pending registration identityNumber (role = 'siswa')
      const byIdentity = await db
        .select()
        .from(users)
        .where(and(eq(users.role, 'siswa'), eq(users.identityNumber, normalizedNis)))
        .limit(1);
      return byIdentity[0] ?? null;
    });
  } catch (error) {
    console.error('Database query failed (findUserRecordByEmailOrNis):', error);
    throw new Error(diagnoseDatabaseError(error), { cause: error });
  }
}

export async function markUserMustChangePassword(userId: string, required: boolean) {
  try {
    await db
      .update(users)
      .set({ mustChangePassword: required })
      .where(eq(users.id, userId));
  } catch (error) {
    console.warn('Could not persist mustChangePassword flag:', error);
  }
}

export async function findUserRecordById(id: string) {
  try {
    return await withSchemaRetry(async () => {
      await ensureSeededIfEmpty();
      const rows = await db.select().from(users).where(eq(users.id, id)).limit(1);
      return rows[0] ?? null;
    });
  } catch (error) {
    console.error('Database query failed (findUserRecordById):', error);
    throw new Error(diagnoseDatabaseError(error), { cause: error });
  }
}

export async function getOrCreateFirebaseUser(input: {
  uid: string;
  email: string;
  name?: string | null;
}): Promise<typeof users.$inferSelect> {
  try {
    return await withSchemaRetry(async () => {
      await ensureSeededIfEmpty();
      const normalizedEmail = input.email.trim().toLowerCase();

      const byUid = await db
        .select()
        .from(users)
        .where(eq(users.uid, input.uid))
        .limit(1);
      if (byUid[0]) {
        return byUid[0];
      }

      const byEmail = await db
        .select()
        .from(users)
        .where(eq(users.email, normalizedEmail))
        .limit(1);
      if (byEmail[0]) {
        const updated = await db
          .update(users)
          .set({ uid: input.uid, otpVerified: true })
          .where(eq(users.id, byEmail[0].id))
          .returning();
        return updated[0];
      }

      const adminEmail = (
        process.env.ADMIN_EMAIL?.trim() || 'dinata.wihendra@gmail.com'
      ).toLowerCase();
      const isInitialAdmin = normalizedEmail === adminEmail;

      const newId = `usr-fb-${Date.now()}`;
      const inserted = await db
        .insert(users)
        .values({
          id: newId,
          uid: input.uid,
          name: input.name?.trim() || normalizedEmail.split('@')[0] || 'Pengguna Google',
          email: normalizedEmail,
          phone: '-',
          passwordHash: hashPassword(`fb-${input.uid}`),
          role: isInitialAdmin ? 'super_admin' : 'siswa',
          status: isInitialAdmin ? 'active' : 'pending_approval',
          identityNumber: isInitialAdmin ? 'ADM-GOOGLE-001' : `G-${Date.now().toString().slice(-6)}`,
          otpVerified: true,
          createdAt: new Date().toISOString().slice(0, 19),
        })
        .onConflictDoUpdate({
          target: users.uid,
          set: { email: normalizedEmail },
        })
        .returning();

      return inserted[0];
    });
  } catch (error) {
    console.error('Database query failed (getOrCreateFirebaseUser):', error);
    throw new Error(diagnoseDatabaseError(error), { cause: error });
  }
}

export async function insertLoginLog(entry: LoginLog): Promise<void> {
  try {
    await db.insert(loginLogs).values(entry);
  } catch (error) {
    console.error('Failed inserting login log:', error);
  }
}

export async function countRecentFailedLogins(params: {
  email?: string;
  ipAddress?: string;
  sinceIso: string;
}): Promise<{ byEmail: number; byIp: number }> {
  try {
    const email = params.email?.trim().toLowerCase();
    const ip = params.ipAddress?.trim();
    const [emailRows, ipRows] = await Promise.all([
      email
        ? db
            .select({ id: loginLogs.id })
            .from(loginLogs)
            .where(
              and(
                eq(loginLogs.status, 'Failed'),
                eq(loginLogs.email, email),
                gte(loginLogs.timestamp, params.sinceIso)
              )
            )
        : Promise.resolve([]),
      ip && ip !== 'unknown'
        ? db
            .select({ id: loginLogs.id })
            .from(loginLogs)
            .where(
              and(
                eq(loginLogs.status, 'Failed'),
                eq(loginLogs.ipAddress, ip),
                gte(loginLogs.timestamp, params.sinceIso)
              )
            )
        : Promise.resolve([]),
    ]);
    return { byEmail: emailRows.length, byIp: ipRows.length };
  } catch {
    return { byEmail: 0, byIp: 0 };
  }
}

export async function insertActivityLog(entry: ActivityLog): Promise<void> {
  try {
    await withDbRetry(async () => {
      await db.insert(activityLogs).values({
        ...entry,
        beforeData: entry.beforeData ?? null,
        afterData: entry.afterData ?? null,
        approvalId: entry.approvalId ?? null,
        isFlagged: Boolean(entry.isFlagged),
        flagLabel: entry.flagLabel ?? null,
      });
    });
  } catch (error) {
    console.error('Failed inserting activity log:', error);
    throw new Error('Failed to record audit log.', { cause: error });
  }
}

export async function getPublicDemoDirectory(): Promise<
  Array<{
    id: string;
    name: string;
    email: string;
    role: RoleCode;
    department?: string | null;
    avatarUrl?: string | null;
  }>
> {
  try {
    return await withDbRetry(async () => {
      await ensureSeededIfEmpty();
      const demoIds = [
        'usr-sis-1',
        'usr-ind-1',
        'usr-guru-1',
        'usr-guru-2',
        'usr-guru-3',
        'usr-super',
      ];
      const [demoUsers, teacherRows] = await Promise.all([
        db.select().from(users).where(inArray(users.id, demoIds)),
        db.select().from(teachers),
      ]);
      const teacherByUser = new Map(teacherRows.map((t) => [t.userId, t.department]));
      const orderMap = new Map(demoIds.map((id, idx) => [id, idx]));
      return demoUsers
        .filter((u) => u.status === 'active')
        .sort((a, b) => (orderMap.get(a.id) ?? 99) - (orderMap.get(b.id) ?? 99))
        .map((u) => ({
          id: u.id,
          name: u.name,
          email: u.email,
          role: u.role as RoleCode,
          department: teacherByUser.get(u.id) ?? null,
          avatarUrl: u.avatarUrl ?? null,
        }));
    });
  } catch (error) {
    console.error('Database query failed (getPublicDemoDirectory):', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function isArchiveReadOnlyActive(): Promise<boolean> {
  try {
    const rows = await db
      .select({ activeArchiveId: systemSettings.activeArchiveId })
      .from(systemSettings)
      .where(eq(systemSettings.id, 'default'))
      .limit(1);
    return Boolean(rows[0]?.activeArchiveId);
  } catch {
    return false;
  }
}

export async function captureFullDatabaseSnapshot(): Promise<{
  snapshot: ArchiveSnapshotPayload;
  summary: SessionArchiveSummary;
}> {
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
    settingRows,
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
    db.select().from(systemSettings).where(eq(systemSettings.id, 'default')).limit(1),
  ]);

  const settingsObj: SystemSettings = settingRows[0]
    ? {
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
        allowParentSickNote: settingRows[0].allowParentSickNote,
      }
    : createSeedDatabase().settings;

  const snapshot: ArchiveSnapshotPayload = {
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
      profileCompletedAt: s.profileCompletedAt ?? null,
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
      googleSyncedAt: l.googleSyncedAt ?? null,
    })),
    locationShifts: locationShiftRows,
    practiceAdmins: adminRows,
    placements: placementRows.map((p) => ({
      ...p,
      status: p.status as StudentPlacement['status'],
    })),
    schedules: scheduleRows.map((s) => ({
      id: s.id,
      placementId: s.placementId,
      studentId: s.studentId,
      date: s.date,
      shiftName: s.shiftName,
      startTime: s.startTime,
      endTime: s.endTime,
      taskRole: s.taskRole ?? undefined,
      isHoliday: s.isHoliday,
    })),
    attendanceRecords: attendanceRows.map((a) => ({
      ...a,
      attendanceType:
        (a.attendanceType as AttendanceRecord['attendanceType']) ?? 'praktek_ditempat',
      externalTaskDetail: a.externalTaskDetail ?? null,
      checkOutStatus:
        (a.checkOutStatus as AttendanceRecord['checkOutStatus']) ?? null,
      overtimeConfirmed: Boolean(a.overtimeConfirmed),
      overtimeMinutes: a.overtimeMinutes ?? null,
      overtimeNote: a.overtimeNote ?? null,
      photoProofUrl: a.photoProofUrl ?? null,
      attendanceStatus: a.attendanceStatus as AttendanceRecord['attendanceStatus'],
      validationStatus: a.validationStatus as AttendanceRecord['validationStatus'],
    })),
    attendanceValidations: validationRows.map((v) => ({
      ...v,
      checkInVerdict: v.checkInVerdict as AttendanceValidation['checkInVerdict'],
      checkOutVerdict: v.checkOutVerdict as AttendanceValidation['checkOutVerdict'],
      finalAttendanceStatus:
        v.finalAttendanceStatus as AttendanceValidation['finalAttendanceStatus'],
      activityAlignment: v.activityAlignment as AttendanceValidation['activityAlignment'],
      followUpFlag: v.followUpFlag as AttendanceValidation['followUpFlag'],
      teacherValidatorId: v.teacherValidatorId ?? null,
      teacherValidatorName: v.teacherValidatorName ?? null,
      teacherVerdict:
        (v.teacherVerdict as AttendanceValidation['teacherVerdict']) ?? null,
      teacherNotes: v.teacherNotes ?? null,
      teacherValidatedAt: v.teacherValidatedAt ?? null,
    })),
    attendanceCorrections: correctionRows.map((c) => ({
      ...c,
      issueType: c.issueType as AttendanceCorrection['issueType'],
      beforeSnapshot: {
        ...c.beforeSnapshot,
        attendanceStatus:
          c.beforeSnapshot.attendanceStatus as AttendanceCorrection['beforeSnapshot']['attendanceStatus'],
      },
      proposedChange: {
        ...c.proposedChange,
        attendanceStatus:
          c.proposedChange.attendanceStatus as AttendanceCorrection['proposedChange']['attendanceStatus'],
      },
      status: c.status as AttendanceCorrection['status'],
    })),
    leaveRequests: leaveRows.map((l) => ({
      ...l,
      kind: l.kind as LeaveOrSickRequest['kind'],
      letterType: l.letterType as LeaveOrSickRequest['letterType'],
      attachmentUrl: l.attachmentUrl ?? null,
      status: l.status as LeaveOrSickRequest['status'],
    })),
    dailyJournals: journalRows.map((j) => ({
      ...j,
      periodStartDate: j.periodStartDate ?? j.date,
      periodEndDate: j.periodEndDate ?? undefined,
      evidenceUrl: j.evidenceUrl ?? null,
      status: j.status as DailyJournal['status'],
      studentRevisionNote: j.studentRevisionNote ?? undefined,
    })),
    journalReviews: reviewRows.map((r) => ({
      ...r,
      reviewerRole: r.reviewerRole as JournalReview['reviewerRole'],
      followUpInstruction: r.followUpInstruction ?? undefined,
      starRating: r.starRating,
      starNote: r.starNote ?? undefined,
      verdict: r.verdict as JournalReview['verdict'],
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
      updatedAt: v.updatedAt,
    })),
    warnings: warningRows.map((w) => ({
      ...w,
      priority: w.priority as WarningItem['priority'],
      source: w.source as WarningItem['source'],
      status: w.status as WarningItem['status'],
    })),
    activityLogs: activityRows.map((l) => ({
      ...l,
      userRole: l.userRole as ActivityLog['userRole'],
      module: l.module as ActivityLog['module'],
      result: l.result as ActivityLog['result'],
      approvalId: l.approvalId ?? undefined,
      isFlagged: l.isFlagged,
      flagLabel: l.flagLabel ?? undefined,
    })),
    loginLogs: loginRows.map((l) => ({
      ...l,
      role: l.role as LoginLog['role'],
      status: l.status as LoginLog['status'],
    })),
    settings: settingsObj,
  };

  const summary: SessionArchiveSummary = {
    totalStudents: snapshot.students.length,
    totalPlacements: snapshot.placements.length,
    totalAttendance: snapshot.attendanceRecords.length,
    totalJournals: snapshot.dailyJournals.length,
    totalValidations: snapshot.attendanceValidations.length + snapshot.journalReviews.length,
    totalUsers: snapshot.users.length,
    totalLocations: snapshot.practiceLocations.length,
  };

  return { snapshot, summary };
}

export async function getPublicHighlights(): Promise<PublicHighlightsData> {
  try {
    return await withDbRetry(async () => {
      await ensureSeededIfEmpty();
      const [settingRow] = await db
        .select({ activeArchiveId: systemSettings.activeArchiveId })
        .from(systemSettings)
        .where(eq(systemSettings.id, 'default'))
        .limit(1);

      if (settingRow?.activeArchiveId) {
        const [archiveRow] = await db
          .select()
          .from(sessionArchives)
          .where(eq(sessionArchives.id, settingRow.activeArchiveId))
          .limit(1);
        if (archiveRow?.snapshotJson) {
          const snap = archiveRow.snapshotJson as unknown as ArchiveSnapshotPayload;
          return computePublicMonthlyHighlights({
            students: snap.students ?? [],
            locations: snap.practiceLocations ?? [],
            practiceAdmins: snap.practiceAdmins ?? [],
            placements: snap.placements ?? [],
            journals: snap.dailyJournals ?? [],
            journalReviews: snap.journalReviews ?? [],
            attendance: snap.attendanceRecords ?? [],
            validations: snap.attendanceValidations ?? [],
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
        allValidations,
      ] = await Promise.all([
        db.select().from(students),
        db.select().from(practiceLocations),
        db.select().from(practiceAdmins),
        db.select().from(placements),
        db.select().from(dailyJournals),
        db.select().from(journalReviews),
        db.select().from(attendanceRecords),
        db.select().from(attendanceValidations),
      ]);

      return computePublicMonthlyHighlights({
        students: allStudents as Student[],
        locations: allLocations as PracticeLocation[],
        practiceAdmins: allAdmins as PracticeAdmin[],
        placements: allPlacements as StudentPlacement[],
        journals: allJournals as DailyJournal[],
        journalReviews: allReviews as JournalReview[],
        attendance: allAttendance as AttendanceRecord[],
        validations: allValidations as AttendanceValidation[],
      });
    });
  } catch (error) {
    console.error('Database query failed (getPublicHighlights):', error);
    throw new Error(diagnoseDatabaseError(error), { cause: error });
  }
}

export async function getPublicDeveloperTeam(): Promise<ResolvedDeveloperProfile[]> {
  try {
    return await withDbRetry(async () => {
      await ensureSeededIfEmpty();
      const [allTeachers, teacherUsers] = await Promise.all([
        db
          .select({
            id: teachers.id,
            userId: teachers.userId,
            nip: teachers.nip,
            name: teachers.name,
            department: teachers.department,
          })
          .from(teachers),
        db
          .select({
            id: users.id,
            name: users.name,
            email: users.email,
            avatarUrl: users.avatarUrl,
          })
          .from(users)
          .where(eq(users.role, 'guru')),
      ]);

      return resolveDeveloperTeamProfiles(allTeachers, teacherUsers, {
        includePhone: false,
      });
    });
  } catch (error) {
    console.error('Database query failed (getPublicDeveloperTeam):', error);
    return resolveDeveloperTeamProfiles([], [], { includePhone: false });
  }
}

function scopeStateForActor(
  actor: User,
  fullState: AppDatabaseState,
  sessionArchiveList: SessionArchiveMeta[],
  activeArchive: SessionArchiveMeta | null
): AppDatabaseState {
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
    settings: settingsObj,
  } = fullState;

  if (actor.role === 'super_admin') {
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
      activeArchive,
    };
  }

  if (actor.role === 'guru') {
    return {
      users: cleanUsers.map((u) => ({ ...u, phone: '' })),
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
        (l) => l.userId === actor.id || l.isFlagged || l.module !== 'Akun'
      ),
      loginLogs: [],
      settings: settingsObj,
      sessionArchives: [],
      activeArchive,
    };
  }

  if (actor.role === 'admin_industri') {
    const padm = allAdmins.find((pa) => pa.userId === actor.id);
    const locId = padm?.locationId;
    // Requirement 1: Admin Tempat Praktik cannot see or add students who already have an active/pending placement at another location.
    const elsewhereActiveStuIds = new Set(
      allPlacements
        .filter(
          (p) =>
            p.locationId !== locId &&
            (p.status === 'Aktif' || p.status === 'Menunggu Validasi Admin')
        )
        .map((p) => p.studentId)
    );
    const locPlacements = locId
      ? allPlacements.filter(
          (p) => p.locationId === locId && !elsewhereActiveStuIds.has(p.studentId)
        )
      : [];
    const stuIds = new Set(locPlacements.map((p) => p.studentId));
    const plcIds = new Set(locPlacements.map((p) => p.id));
    const locAtt = locId
      ? allAttendance.filter((a) => a.locationId === locId && stuIds.has(a.studentId))
      : [];
    const attIds = new Set(locAtt.map((a) => a.id));
    const locJournals = locId
      ? allJournals.filter((j) => j.locationId === locId && stuIds.has(j.studentId))
      : [];
    const jrnIds = new Set(locJournals.map((j) => j.id));

    return {
      users: cleanUsers.map((u) => ({ ...u, phone: u.id === actor.id ? u.phone : '' })),
      students: allStudents.filter((s) => stuIds.has(s.id)),
      teachers: allTeachers,
      practiceLocations: allLocations,
      locationShifts: allLocationShifts,
      practiceAdmins: allAdmins,
      placements: locPlacements,
      schedules: allSchedules.filter((s) => stuIds.has(s.studentId) && plcIds.has(s.placementId)),
      attendanceRecords: locAtt,
      attendanceValidations: allValidations.filter((v) => attIds.has(v.attendanceId)),
      attendanceCorrections: allCorrections.filter((c) => stuIds.has(c.studentId) && attIds.has(c.attendanceId)),
      leaveRequests: allLeaves.filter((l) => stuIds.has(l.studentId) && plcIds.has(l.placementId)),
      dailyJournals: locJournals,
      journalReviews: allReviews.filter((r) => jrnIds.has(r.journalId)),
      teacherVisits: locId
        ? allTeacherVisits.filter((v) => v.locationId === locId)
        : [],
      warnings: allWarnings.filter((w) => stuIds.has(w.studentId) && (!locId || w.locationId === locId)),
      activityLogs: allActivityLogs.filter(
        (l) =>
          l.userId === actor.id ||
          (l.isFlagged && (l.module === 'Penempatan' || l.module === 'Jadwal')) ||
          ((l.module === 'Absensi' || l.module === 'Validasi') &&
            l.recordId &&
            attIds.has(l.recordId) &&
            (l.isFlagged || Boolean(l.beforeData && l.beforeData.trim().length > 0)))
      ),
      loginLogs: [],
      settings: settingsObj,
      sessionArchives: [],
      activeArchive,
    };
  }

  // siswa
  const stu = allStudents.find((s) => s.userId === actor.id);
  const stuId = stu?.id ?? '';
  const stuAtt = allAttendance.filter((a) => a.studentId === stuId);
  const attIds = new Set(stuAtt.map((a) => a.id));
  const stuJournals = allJournals.filter((j) => j.studentId === stuId);
  const jrnIds = new Set(stuJournals.map((j) => j.id));

  return {
    users: cleanUsers
      .filter((u) => u.id === actor.id || u.role === 'guru' || u.role === 'admin_industri')
      .map((u) => ({ ...u, phone: u.id === actor.id ? u.phone : '' })),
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
      (l) =>
        l.userId === actor.id ||
        ((l.module === 'Absensi' || l.module === 'Validasi') &&
          l.recordId &&
          attIds.has(l.recordId) &&
          (l.isFlagged || Boolean(l.beforeData && l.beforeData.trim().length > 0)))
    ),
    loginLogs: [],
    settings: settingsObj,
    sessionArchives: [],
    activeArchive,
  };
}

export async function loadScopedDatabaseState(
  actor: User,
  options?: { forceLive?: boolean }
): Promise<AppDatabaseState> {
  try {
    return await executeLoadScopedDatabaseState(actor, options);
  } catch (firstError) {
    console.warn('Retrying loadScopedDatabaseState after connection/query error:', firstError);
    seedPromise = null;
    resetRuntimeSchemaSyncCache();
    await resetDatabasePool();
    try {
      return await executeLoadScopedDatabaseState(actor, options);
    } catch (secondError) {
      console.error('Database query failed (loadScopedDatabaseState) after retry:', secondError);
      throw new Error(diagnoseDatabaseError(secondError), { cause: secondError });
    }
  }
}

async function executeLoadScopedDatabaseState(
  actor: User,
  options?: { forceLive?: boolean }
): Promise<AppDatabaseState> {
  await ensureSeededIfEmpty();

  const [settingRows, archiveMetaRows] = await Promise.all([
    db.select().from(systemSettings).where(eq(systemSettings.id, 'default')).limit(1),
    db
      .select({
        id: sessionArchives.id,
        title: sessionArchives.title,
        academicYear: sessionArchives.academicYear,
        createdAt: sessionArchives.createdAt,
        createdByUserId: sessionArchives.createdByUserId,
        createdByName: sessionArchives.createdByName,
        summaryJson: sessionArchives.summaryJson,
      })
      .from(sessionArchives)
      .orderBy(desc(sessionArchives.createdAt)),
  ]);

  const archiveList: SessionArchiveMeta[] = archiveMetaRows.map((a) => ({
    id: a.id,
    title: a.title,
    academicYear: a.academicYear,
    createdAt: a.createdAt,
    createdByUserId: a.createdByUserId,
    createdByName: a.createdByName,
    summary: a.summaryJson,
  }));

  const activeArchiveId = options?.forceLive
    ? null
    : settingRows[0]?.activeArchiveId ?? null;

  if (activeArchiveId) {
    const [activeRow] = await db
      .select()
      .from(sessionArchives)
      .where(eq(sessionArchives.id, activeArchiveId))
      .limit(1);
    if (activeRow?.snapshotJson) {
      const snap = activeRow.snapshotJson as unknown as ArchiveSnapshotPayload;
      const activeMeta: SessionArchiveMeta = {
        id: activeRow.id,
        title: activeRow.title,
        academicYear: activeRow.academicYear,
        createdAt: activeRow.createdAt,
        createdByUserId: activeRow.createdByUserId,
        createdByName: activeRow.createdByName,
        summary: activeRow.summaryJson,
      };
      const archivedFullState: AppDatabaseState = {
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
        settings: snap.settings ?? createSeedDatabase().settings,
      };
      return scopeStateForActor(actor, archivedFullState, archiveList, activeMeta);
    }
  }

  const { snapshot } = await captureFullDatabaseSnapshot();
  const liveFullState: AppDatabaseState = {
    ...snapshot,
    teacherVisits: snapshot.teacherVisits ?? [],
    users: snapshot.users.map(sanitizeUser),
  };
  return scopeStateForActor(actor, liveFullState, archiveList, null);
}

const ROLE_EXPORT_LABEL: Record<string, string> = {
  siswa: 'Siswa Praktik',
  guru: 'Guru Pembimbing',
  admin_industri: 'Admin Tempat Praktik',
  super_admin: 'Super Admin',
};

const STATUS_EXPORT_LABEL: Record<string, string> = {
  active: 'Aktif',
  locked: 'Dibekukan',
  pending_approval: 'Menunggu Persetujuan',
};

function safeCsvCell(value: string | number | null | undefined): string | number {
  if (typeof value === 'number') return value;
  const s = String(value ?? '');
  if (!s) return '';
  if (/^[=@\t\r]/.test(s)) return `'${s}`;
  if (/^[+-]/.test(s) && s.length > 1 && !/^\+?\d[\d\s-]{5,}$/.test(s)) {
    return `'${s}`;
  }
  return s;
}

function resolveKnownAccountPassword(passwordHash: string): {
  passwordValue: string;
  note: string;
} {
  if (verifyPassword(DEFAULT_TEMP_PASSWORD, passwordHash)) {
    return {
      passwordValue: DEFAULT_TEMP_PASSWORD,
      note: 'Masih menggunakan kata sandi default sistem',
    };
  }
  if (verifyPassword('demo123', passwordHash)) {
    return {
      passwordValue: 'demo123',
      note: 'Masih menggunakan kata sandi default lama (disarankan ganti)',
    };
  }
  return {
    passwordValue: '(Sudah diubah pengguna — reset sandi jika lupa)',
    note: 'Kata sandi telah diganti mandiri; gunakan Reset Sandi untuk kembali ke hits2026',
  };
}

export async function exportUsersCsvForSuperAdmin(params: {
  format: 'full' | 'credentials';
  roleFilter?: string;
}): Promise<{ csv: string; count: number; fileName: string }> {
  await ensureSeededIfEmpty();
  const [userRows, studentRows, teacherRows, adminRows, locationRows, placementRows] =
    await Promise.all([
      db.select().from(users),
      db.select().from(students),
      db.select().from(teachers),
      db.select().from(practiceAdmins),
      db.select().from(practiceLocations),
      db.select().from(placements),
    ]);

  const roleFilter = (params.roleFilter ?? 'all').trim();
  const filteredUsers = userRows
    .filter((u) => !roleFilter || roleFilter === 'all' || u.role === roleFilter)
    .sort((a, b) => a.role.localeCompare(b.role) || a.name.localeCompare(b.name));

  const studentByUser = new Map(studentRows.map((s) => [s.userId, s]));
  const teacherByUser = new Map(teacherRows.map((t) => [t.userId, t]));
  const adminByUser = new Map(adminRows.map((a) => [a.userId, a]));
  const locById = new Map(locationRows.map((l) => [l.id, l]));
  const activePlcByStudent = new Map<string, (typeof placementRows)[number]>();
  for (const plc of placementRows) {
    if (plc.status === 'Aktif' || !activePlcByStudent.has(plc.studentId)) {
      activePlcByStudent.set(plc.studentId, plc);
    }
  }

  const dateTag = new Date().toISOString().slice(0, 10);
  const roleSuffix = roleFilter && roleFilter !== 'all' ? `-${roleFilter}` : '';

  if (params.format === 'credentials') {
    const headers = [
      'No',
      'Nama Lengkap',
      'Role',
      'Email / Username',
      'Kata Sandi',
      'Status Akun',
      'Keterangan Kata Sandi',
    ];
    const rows = filteredUsers.map((u, idx) => {
      const pw = resolveKnownAccountPassword(u.passwordHash);
      return [
        idx + 1,
        safeCsvCell(u.name),
        safeCsvCell(ROLE_EXPORT_LABEL[u.role] ?? u.role),
        safeCsvCell(u.email),
        safeCsvCell(pw.passwordValue),
        safeCsvCell(STATUS_EXPORT_LABEL[u.status] ?? u.status),
        safeCsvCell(pw.note),
      ];
    });
    return {
      csv: `\uFEFF${formatCsvExport(headers, rows)}`,
      count: filteredUsers.length,
      fileName: `simapraktik-username-password${roleSuffix}-${dateTag}.csv`,
    };
  }

  const headers = [
    'No',
    'ID Akun',
    'Nama Lengkap',
    'Email / Username',
    'No. HP',
    'NIS / NIP / ID',
    'NIK Siswa (Kunci Unik)',
    'Role',
    'Status Akun',
    'Kelas / Bidang / Jabatan',
    'Tempat Praktik Aktif',
    'Tanggal Dibuat',
  ];

  const rows = filteredUsers.map((u, idx) => {
    let detailLabel = '-';
    let locationName = '-';
    let nikValue = u.nik ?? '-';

    if (u.role === 'siswa') {
      const stu = studentByUser.get(u.id);
      if (stu) {
        detailLabel = stu.className;
        if (stu.nik) nikValue = stu.nik;
        const plc = activePlcByStudent.get(stu.id);
        if (plc) {
          locationName = locById.get(plc.locationId)?.name ?? plc.locationId;
        }
      }
    } else if (u.role === 'guru') {
      const tch = teacherByUser.get(u.id);
      if (tch) detailLabel = tch.department;
    } else if (u.role === 'admin_industri') {
      const adm = adminByUser.get(u.id);
      if (adm) {
        detailLabel = adm.position;
        locationName = locById.get(adm.locationId)?.name ?? adm.locationId;
      }
    } else if (u.role === 'super_admin') {
      detailLabel = 'Administrator Sekolah';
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
      safeCsvCell(u.createdAt),
    ];
  });

  return {
    csv: `\uFEFF${formatCsvExport(headers, rows)}`,
    count: filteredUsers.length,
    fileName: `simapraktik-pengguna-lengkap${roleSuffix}-${dateTag}.csv`,
  };
}

