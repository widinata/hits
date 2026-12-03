import { desc, eq, inArray } from 'drizzle-orm';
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
  Student,
  StudentPlacement,
  SystemSettings,
  Teacher,
  User,
  WarningItem,
} from '../domain/types.ts';
import {
  computePublicMonthlyHighlights,
  type PublicHighlightsData,
} from '../domain/rules.ts';
import { hashPassword } from '../lib/security.ts';
import { db } from './index.ts';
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
  placements,
  practiceAdmins,
  practiceLocations,
  schedules,
  students,
  systemSettings,
  teachers,
  users,
  warnings,
} from './schema.ts';

let seedPromise: Promise<void> | null = null;

function sanitizeUser(u: typeof users.$inferSelect): User {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    phone: u.phone,
    passwordHash: '',
    role: u.role as RoleCode,
    status: u.status as User['status'],
    identityNumber: u.identityNumber,
    otpVerified: u.otpVerified,
    avatarUrl: u.avatarUrl ?? null,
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
  await db.insert(warnings).values(seed.warnings).onConflictDoNothing();
  await db.insert(activityLogs).values(seed.activityLogs).onConflictDoNothing();
  await db.insert(loginLogs).values(seed.loginLogs).onConflictDoNothing();
  await db
    .insert(systemSettings)
    .values({
      id: 'default',
      ...seed.settings,
    })
    .onConflictDoNothing();
}

export async function ensureSeededIfEmpty(): Promise<void> {
  if (seedPromise) {
    return seedPromise;
  }

  seedPromise = (async () => {
    try {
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
      }
    } catch (error) {
      seedPromise = null;
      console.error('Failed ensuring seed data in Cloud SQL:', error);
      throw new Error('Database initialization failed. Please try again later.', {
        cause: error,
      });
    }
  })();

  return seedPromise;
}

export async function resetAllToSeedData(): Promise<void> {
  try {
    await db.delete(journalReviews);
    await db.delete(dailyJournals);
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
    await db.delete(users);
    seedPromise = null;
    await seedDatabaseRows();
  } catch (error) {
    console.error('Failed resetting Cloud SQL seed data:', error);
    throw new Error('Failed to reset database.', { cause: error });
  }
}

export async function findUserRecordByEmail(email: string) {
  try {
    await ensureSeededIfEmpty();
    const rows = await db
      .select()
      .from(users)
      .where(eq(users.email, email.trim().toLowerCase()))
      .limit(1);
    return rows[0] ?? null;
  } catch (error) {
    console.error('Database query failed (findUserRecordByEmail):', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function findUserRecordById(id: string) {
  try {
    await ensureSeededIfEmpty();
    const rows = await db.select().from(users).where(eq(users.id, id)).limit(1);
    return rows[0] ?? null;
  } catch (error) {
    console.error('Database query failed (findUserRecordById):', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function getOrCreateFirebaseUser(input: {
  uid: string;
  email: string;
  name?: string | null;
}): Promise<typeof users.$inferSelect> {
  try {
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
  } catch (error) {
    console.error('Database query failed (getOrCreateFirebaseUser):', error);
    throw new Error('Failed to synchronize user account.', { cause: error });
  }
}

export async function insertLoginLog(entry: LoginLog): Promise<void> {
  try {
    await db.insert(loginLogs).values(entry);
  } catch (error) {
    console.error('Failed inserting login log:', error);
  }
}

export async function insertActivityLog(entry: ActivityLog): Promise<void> {
  try {
    await db.insert(activityLogs).values({
      ...entry,
      beforeData: entry.beforeData ?? null,
      afterData: entry.afterData ?? null,
      approvalId: entry.approvalId ?? null,
      isFlagged: Boolean(entry.isFlagged),
      flagLabel: entry.flagLabel ?? null,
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
  } catch (error) {
    console.error('Database query failed (getPublicDemoDirectory):', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function getPublicHighlights(): Promise<PublicHighlightsData> {
  try {
    await ensureSeededIfEmpty();
    const [
      allStudents,
      allLocations,
      allPlacements,
      allJournals,
      allReviews,
      allAttendance,
      allValidations,
    ] = await Promise.all([
      db.select().from(students),
      db.select().from(practiceLocations),
      db.select().from(placements),
      db.select().from(dailyJournals),
      db.select().from(journalReviews),
      db.select().from(attendanceRecords),
      db.select().from(attendanceValidations),
    ]);

    return computePublicMonthlyHighlights({
      students: allStudents as Student[],
      locations: allLocations as PracticeLocation[],
      placements: allPlacements as StudentPlacement[],
      journals: allJournals as DailyJournal[],
      journalReviews: allReviews as JournalReview[],
      attendance: allAttendance as AttendanceRecord[],
      validations: allValidations as AttendanceValidation[],
    });
  } catch (error) {
    console.error('Database query failed (getPublicHighlights):', error);
    throw new Error('Failed to load public highlights.', { cause: error });
  }
}

export async function loadScopedDatabaseState(
  actor: User
): Promise<AppDatabaseState> {
  try {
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
      db.select().from(warnings),
      db.select().from(activityLogs).orderBy(desc(activityLogs.timestamp)),
      db.select().from(loginLogs).orderBy(desc(loginLogs.timestamp)),
      db.select().from(systemSettings).where(eq(systemSettings.id, 'default')).limit(1),
    ]);

    const cleanUsers: User[] = userRows.map(sanitizeUser);
    const allStudents: Student[] = studentRows;
    const allTeachers: Teacher[] = teacherRows;
    const allLocations: PracticeLocation[] = locationRows;
    const allLocationShifts: LocationShift[] = locationShiftRows;
    const allAdmins: PracticeAdmin[] = adminRows;
    const allPlacements: StudentPlacement[] = placementRows.map((p) => ({
      ...p,
      status: p.status as StudentPlacement['status'],
    }));
    const allSchedules: PracticeSchedule[] = scheduleRows.map((s) => ({
      id: s.id,
      placementId: s.placementId,
      studentId: s.studentId,
      date: s.date,
      shiftName: s.shiftName,
      startTime: s.startTime,
      endTime: s.endTime,
      taskRole: s.taskRole ?? undefined,
      isHoliday: s.isHoliday,
    }));
    const allAttendance: AttendanceRecord[] = attendanceRows.map((a) => ({
      ...a,
      attendanceStatus: a.attendanceStatus as AttendanceRecord['attendanceStatus'],
      validationStatus: a.validationStatus as AttendanceRecord['validationStatus'],
    }));
    const allValidations: AttendanceValidation[] = validationRows.map((v) => ({
      ...v,
      checkInVerdict: v.checkInVerdict as AttendanceValidation['checkInVerdict'],
      checkOutVerdict: v.checkOutVerdict as AttendanceValidation['checkOutVerdict'],
      finalAttendanceStatus:
        v.finalAttendanceStatus as AttendanceValidation['finalAttendanceStatus'],
      activityAlignment: v.activityAlignment as AttendanceValidation['activityAlignment'],
      followUpFlag: v.followUpFlag as AttendanceValidation['followUpFlag'],
    }));
    const allCorrections: AttendanceCorrection[] = correctionRows.map((c) => ({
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
    }));
    const allLeaves: LeaveOrSickRequest[] = leaveRows.map((l) => ({
      ...l,
      kind: l.kind as LeaveOrSickRequest['kind'],
      letterType: l.letterType as LeaveOrSickRequest['letterType'],
      status: l.status as LeaveOrSickRequest['status'],
    }));
    const allJournals: DailyJournal[] = journalRows.map((j) => ({
      ...j,
      evidenceUrl: j.evidenceUrl ?? null,
      status: j.status as DailyJournal['status'],
      studentRevisionNote: j.studentRevisionNote ?? undefined,
    }));
    const allReviews: JournalReview[] = reviewRows.map((r) => ({
      ...r,
      reviewerRole: r.reviewerRole as JournalReview['reviewerRole'],
      followUpInstruction: r.followUpInstruction ?? undefined,
      starRating: r.starRating,
      starNote: r.starNote ?? undefined,
      verdict: r.verdict as JournalReview['verdict'],
    }));
    const allWarnings: WarningItem[] = warningRows.map((w) => ({
      ...w,
      priority: w.priority as WarningItem['priority'],
      source: w.source as WarningItem['source'],
      status: w.status as WarningItem['status'],
    }));
    const allActivityLogs: ActivityLog[] = activityRows.map((l) => ({
      ...l,
      userRole: l.userRole as ActivityLog['userRole'],
      module: l.module as ActivityLog['module'],
      result: l.result as ActivityLog['result'],
      approvalId: l.approvalId ?? undefined,
      isFlagged: l.isFlagged,
      flagLabel: l.flagLabel ?? undefined,
    }));
    const allLoginLogs: LoginLog[] = loginRows.map((l) => ({
      ...l,
      role: l.role as LoginLog['role'],
      status: l.status as LoginLog['status'],
    }));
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
        warnings: allWarnings,
        activityLogs: allActivityLogs,
        loginLogs: allLoginLogs,
        settings: settingsObj,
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
        warnings: allWarnings,
        activityLogs: allActivityLogs.filter(
          (l) => l.userId === actor.id || l.isFlagged || l.module !== 'Akun'
        ),
        loginLogs: [],
        settings: settingsObj,
      };
    }

    if (actor.role === 'admin_industri') {
      const padm = allAdmins.find((pa) => pa.userId === actor.id);
      const locId = padm?.locationId;
      const locPlacements = locId
        ? allPlacements.filter((p) => p.locationId === locId)
        : [];
      const stuIds = new Set(locPlacements.map((p) => p.studentId));
      const locAtt = allAttendance.filter((a) => stuIds.has(a.studentId));
      const attIds = new Set(locAtt.map((a) => a.id));
      const locJournals = allJournals.filter((j) => stuIds.has(j.studentId));
      const jrnIds = new Set(locJournals.map((j) => j.id));

      return {
        users: cleanUsers.map((u) => ({ ...u, phone: u.id === actor.id ? u.phone : '' })),
        students: allStudents.filter((s) => stuIds.has(s.id)),
        teachers: allTeachers,
        practiceLocations: allLocations,
        locationShifts: allLocationShifts,
        practiceAdmins: allAdmins,
        placements: locPlacements,
        schedules: allSchedules.filter((s) => stuIds.has(s.studentId)),
        attendanceRecords: locAtt,
        attendanceValidations: allValidations.filter((v) => attIds.has(v.attendanceId)),
        attendanceCorrections: allCorrections.filter((c) => stuIds.has(c.studentId)),
        leaveRequests: allLeaves.filter((l) => stuIds.has(l.studentId)),
        dailyJournals: locJournals,
        journalReviews: allReviews.filter((r) => jrnIds.has(r.journalId)),
        warnings: allWarnings.filter((w) => stuIds.has(w.studentId)),
        activityLogs: allActivityLogs.filter(
          (l) =>
            l.userId === actor.id ||
            (l.isFlagged && (l.module === 'Penempatan' || l.module === 'Jadwal'))
        ),
        loginLogs: [],
        settings: settingsObj,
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
      users: cleanUsers.filter(
        (u) => u.id === actor.id || u.role === 'guru' || u.role === 'admin_industri'
      ).map((u) => ({ ...u, phone: u.id === actor.id ? u.phone : '' })),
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
      warnings: allWarnings.filter((w) => w.studentId === stuId),
      activityLogs: allActivityLogs.filter((l) => l.userId === actor.id),
      loginLogs: [],
      settings: settingsObj,
    };
  } catch (error) {
    console.error('Database query failed (loadScopedDatabaseState):', error);
    throw new Error('Failed to load system data from Cloud SQL.', { cause: error });
  }
}
