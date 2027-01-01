import test from 'node:test';
import assert from 'node:assert/strict';
import type { User } from '../domain/types.ts';
import * as mutations from './mutations.ts';
import { buildAuditEntry, nowHHmm, nowIso } from './mutations/shared.ts';

function makeActor(role: User['role'], id = `usr-${role}`): User {
  return {
    id,
    name: `Penguji ${role}`,
    email: `${role}@smkhits.sch.id`,
    role,
    status: 'active',
    phone: '081234567890',
    passwordHash: 'hash-placeholder',
    identityNumber: 'ID-001',
    otpVerified: true,
    createdAt: '2026-12-01T08:00:00',
  };
}

test('mutations barrel exposes all modular domain mutation functions cleanly', () => {
  const expectedExports = [
    // Attendance & validation
    'performGpsCheckInDb',
    'performCheckOutDb',
    'submitAttendanceCorrectionDb',
    'validateAttendanceAndEvaluateDb',
    'validateAttendanceByTeacherDb',
    'manageAttendanceAndValidationDb',
    'reviewCorrectionRequestDb',
    'updateWarningStatusDb',
    'respondToWarningDb',
    'createManualWarningDb',
    'runAutoWarningScanDb',
    'updateAttendanceRecordDb',
    'deleteAttendanceRecordDb',
    'updateValidationScoreDb',
    'deleteValidationScoreDb',
    // Teacher visits
    'saveTeacherVisitDb',
    'deleteTeacherVisitDb',
    // Journals & reviews
    'saveDailyJournalDb',
    'reviewJournalDb',
    'updateDailyJournalRecordDb',
    'deleteDailyJournalRecordDb',
    'updateJournalReviewDb',
    'deleteJournalReviewDb',
    // Placements, schedules, locations, divisions
    'refreshLocationQrDb',
    'saveLocationShiftDb',
    'deleteLocationShiftDb',
    'savePracticeLocationDb',
    'deletePracticeLocationDb',
    'savePlacementDb',
    'importMonthlySchedulesDb',
    'updateDailyScheduleDb',
    'swapDailyShiftsDb',
    'assignStudentTeacherDb',
    'bulkAssignStudentTeacherDb',
    'bulkSavePlacementsDb',
    'bulkUpdatePlacementDivisionsDb',
    'validatePlacementByAdminDb',
    'unlockStudentJournalAttendanceDb',
    // Leave, users, backups, settings
    'submitLeaveOrSickRequestDb',
    'reviewLeaveOrSickRequestDb',
    'updateUserAccountStatusDb',
    'changeUserRoleDb',
    'resetUserPasswordDb',
    'createUserBySuperAdminDb',
    'updateSystemSettingsDb',
    'recordAcademicYearBackupDb',
    'sendEmailNotificationDigestDb',
    'updateUserAvatarDb',
    'changeOwnPasswordDb',
    'bulkCreateUsersDb',
    'updateUserBySuperAdminDb',
    'deleteUserBySuperAdminDb',
    'archiveSessionAndCleanDb',
    'restoreSessionBackupDb',
    'setActiveArchiveViewDb',
  ] as const;

  for (const name of expectedExports) {
    assert.equal(
      typeof (mutations as Record<string, unknown>)[name],
      'function',
      `Missing exported mutation: ${name}`
    );
  }
});

test('shared mutation helpers generate formatted timestamps and consistent audit entries', () => {
  const hhmm = nowHHmm();
  assert.match(hhmm, /^\d{2}:\d{2}$/);

  // 2026-12-21T01:30:00Z == 2026-12-21 09:30 WITA (UTC+8)
  assert.equal(nowHHmm(new Date('2026-12-21T01:30:00Z')), '09:30');
  // 2026-12-21T17:15:00Z == 2026-12-22 01:15 WITA (next day)
  assert.equal(nowHHmm(new Date('2026-12-21T17:15:00Z')), '01:15');

  const iso = nowIso();
  assert.match(iso, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/);

  const guru = makeActor('guru', 'usr-guru-1');
  const entry = buildAuditEntry(guru, {
    action: 'Ubah Penempatan',
    module: 'Penempatan',
    recordId: 'plc-9',
    beforeData: 'Divisi: Lama',
    afterData: 'Divisi: Front Office',
    reason: 'Rotasi tugas',
    result: 'Berhasil',
    isFlagged: true,
  });

  assert.ok(entry.id.startsWith('log-'));
  assert.equal(entry.userId, 'usr-guru-1');
  assert.equal(entry.userName, 'Penguji guru');
  assert.equal(entry.userRole, 'guru');
  assert.equal(entry.isFlagged, true);
  assert.equal(entry.device, 'Cloud SQL Backend');

  const systemEntry = buildAuditEntry(null, {
    action: 'Scan Otomatis',
    module: 'Warning',
    recordId: 'scan-1',
    beforeData: '-',
    afterData: '0 warning baru',
    reason: 'Auto check',
    result: 'Berhasil',
  });
  assert.equal(systemEntry.userId, 'system');
  assert.equal(systemEntry.userRole, 'sistem');
});

test('placement, division, and schedule mutations enforce role and payload validation guards', async () => {
  const siswa = makeActor('siswa');
  const adminInd = makeActor('admin_industri');
  const guru = makeActor('guru');

  const divForbidden = await mutations.bulkUpdatePlacementDivisionsDb(siswa, {
    assignments: [{ placementId: 'plc-1', assignedDivision: 'Kitchen' }],
  });
  assert.equal(divForbidden.ok, false);
  assert.match(divForbidden.message, /hak akses/i);

  const divEmpty = await mutations.bulkUpdatePlacementDivisionsDb(adminInd, {
    assignments: [],
  });
  assert.equal(divEmpty.ok, false);
  assert.match(divEmpty.message, /minimal 1 siswa/i);

  const bulkPlaceForbidden = await mutations.bulkSavePlacementsDb(siswa, {
    studentIds: ['stu-1'],
    locationId: 'loc-1',
    startDate: '2026-12-01',
    endDate: '2027-02-28',
    shiftName: 'Shift 1 (Morning)',
    checkInStart: '07:00',
    checkOutEnd: '15:00',
  });
  assert.equal(bulkPlaceForbidden.ok, false);

  const validateForbidden = await mutations.validatePlacementByAdminDb(guru, {
    placementId: 'plc-1',
    decision: 'Aktif',
  });
  assert.equal(validateForbidden.ok, false);
  assert.match(validateForbidden.message, /Admin Tempat Praktik|Super Admin/);

  const evalForbidden = await mutations.validateAttendanceAndEvaluateDb(siswa, {
    attendanceId: 'att-1',
    checkInVerdict: 'Valid',
    checkOutVerdict: 'Valid',
    finalAttendanceStatus: 'Hadir',
    activityAlignment: 'Sesuai',
    scores: { sikap: 4, disiplin: 4, keterampilan: 4, inisiatif: 4 },
    notes: 'Test',
    followUpFlag: 'Aman',
    correctedTaskRole: 'Kitchen',
    syncDivisionToPlacement: true,
  });
  assert.equal(evalForbidden.ok, false);
  assert.match(evalForbidden.message, /Admin Tempat Praktik|Super Admin/);
});

test('user account, avatar, password, and bulk user mutations reject invalid inputs before touching DB', async () => {
  const guru = makeActor('guru');
  const siswa = makeActor('siswa');

  const bulkForbidden = await mutations.bulkCreateUsersDb(guru, {
    rawText: 'siswa,Raka,raka@smk.id,1234',
  });
  assert.equal(bulkForbidden.ok, false);
  assert.match(bulkForbidden.message, /Super Admin/);

  const badAvatar = await mutations.updateUserAvatarDb(siswa, 'javascript:alert(1)');
  assert.equal(badAvatar.ok, false);

  const weakPass = await mutations.changeOwnPasswordDb(siswa, {
    currentPassword: 'OldPassword123',
    newPassword: '123',
    confirmPassword: '123',
  });
  assert.equal(weakPass.ok, false);

  const mismatchPass = await mutations.changeOwnPasswordDb(siswa, {
    currentPassword: 'OldPassword123',
    newPassword: 'NewStrongPass99',
    confirmPassword: 'DifferentPass99',
  });
  assert.equal(mismatchPass.ok, false);
  assert.match(mismatchPass.message, /tidak cocok/i);

  const samePass = await mutations.changeOwnPasswordDb(siswa, {
    currentPassword: 'SameStrongPass99',
    newPassword: 'SameStrongPass99',
    confirmPassword: 'SameStrongPass99',
  });
  assert.equal(samePass.ok, false);
  assert.match(samePass.message, /tidak boleh sama/i);
});

test('isTransientConnectionError and withDbRetry recover cleanly from idle SQL disconnects', async () => {
  const { isTransientConnectionError, withDbRetry } = await import('./index.ts');

  assert.equal(
    isTransientConnectionError(new Error('Connection terminated unexpectedly')),
    true
  );
  assert.equal(
    isTransientConnectionError(Object.assign(new Error('reset'), { code: '57P01' })),
    true
  );
  assert.equal(
    isTransientConnectionError(Object.assign(new Error('auth failed'), { code: '28P01' })),
    false
  );

  let attempts = 0;
  const recovered = await withDbRetry(async () => {
    attempts += 1;
    if (attempts === 1) {
      throw new Error('Connection terminated unexpectedly');
    }
    return 'ok-recovered';
  });
  assert.equal(recovered, 'ok-recovered');
  assert.equal(attempts, 2);

  let permAttempts = 0;
  await assert.rejects(
    withDbRetry(async () => {
      permAttempts += 1;
      throw Object.assign(new Error('duplicate key'), { code: '23505' });
    }),
    /duplicate key/
  );
  assert.equal(permAttempts, 1);
});

test('runtimeSchemaSync defines idempotent migrations for all v1.3 tables and columns', async () => {
  const { REQUIRED_TABLES, REQUIRED_COLUMNS } = await import('./runtimeSchemaSync.ts');
  const tableNames = new Set(REQUIRED_TABLES.map((t) => t.table));
  const colKeys = new Set(REQUIRED_COLUMNS.map((c) => `${c.table}.${c.column}`));

  for (const tbl of [
    'users',
    'location_shifts',
    'session_archives',
    'placements',
    'system_settings',
    'teacher_visits',
  ]) {
    assert.ok(tableNames.has(tbl), `Missing required table spec: ${tbl}`);
  }
  for (const col of [
    'users.avatar_url',
    'users.instagram_url',
    'users.tiktok_url',
    'users.linkedin_url',
    'users.other_social_url',
    'placements.assigned_division',
    'system_settings.active_archive_id',
    'journal_reviews.star_rating',
    'activity_logs.is_flagged',
    'attendance_records.attendance_type',
    'attendance_records.external_task_detail',
    'attendance_records.check_out_status',
    'attendance_records.overtime_confirmed',
    'attendance_records.overtime_minutes',
    'attendance_records.overtime_note',
    'attendance_validations.teacher_validator_id',
    'attendance_validations.teacher_validator_name',
    'attendance_validations.teacher_verdict',
    'attendance_validations.teacher_notes',
    'attendance_validations.teacher_validated_at',
    'daily_journals.period_start_date',
    'daily_journals.period_end_date',
    'practice_locations.google_view_url',
    'practice_locations.google_photo_url',
    'practice_locations.google_rating',
    'practice_locations.google_review_count',
    'practice_locations.google_review_summary',
    'practice_locations.google_place_id',
    'practice_locations.google_photos_json',
    'practice_locations.google_reviews_json',
    'practice_locations.google_synced_at',
    'students.journal_unlock_count',
    'students.journal_lock_bypass_date',
    'students.last_journal_unlock_by',
  ]) {
    assert.ok(colKeys.has(col), `Missing required column spec: ${col}`);
  }

  // Ensure EVERY table and column defined in src/db/schema.ts is covered by runtimeSchemaSync.ts
  const schemaMod = await import('./schema.ts');
  const { getTableConfig } = await import('drizzle-orm/pg-core');
  const syncColsByTable = new Map<string, Set<string>>();
  for (const t of REQUIRED_TABLES) {
    const cols = new Set<string>();
    for (const line of t.ddl.split('\n')) {
      const m = line.trim().match(/^([a-z_]+)\s+(text|integer|boolean|double precision|jsonb)/);
      if (m) cols.add(m[1]);
    }
    syncColsByTable.set(t.table, cols);
  }
  for (const c of REQUIRED_COLUMNS) {
    if (!syncColsByTable.has(c.table)) syncColsByTable.set(c.table, new Set());
    syncColsByTable.get(c.table)!.add(c.column);
  }
  for (const val of Object.values(schemaMod)) {
    let cfg: ReturnType<typeof getTableConfig> | null = null;
    try {
      cfg = getTableConfig(val as any);
    } catch {
      cfg = null;
    }
    if (!cfg) continue;
    const synced = syncColsByTable.get(cfg.name) ?? new Set<string>();
    for (const col of cfg.columns) {
      assert.ok(
        synced.has(col.name),
        `Schema column ${cfg.name}.${col.name} is missing from runtimeSchemaSync.ts`
      );
    }
  }

  const siswa = makeActor('siswa');
  const adminInd = makeActor('admin_industri');
  const guru = makeActor('guru');

  const emptyRoleCheckIn = await mutations.performGpsCheckInDb(siswa, {
    studentId: 'stu-1',
    lat: -8.69,
    lng: 115.26,
    taskRole: '   ',
  });
  assert.equal(emptyRoleCheckIn.ok, false);
  assert.match(emptyRoleCheckIn.message, /wajib dipilih/i);

  const guruPlaceForbidden = await mutations.validateAttendanceByTeacherDb(siswa, {
    validationId: 'val-1',
    verdict: 'Valid',
    notes: 'Ok',
  });
  assert.equal(guruPlaceForbidden.ok, false);
  assert.match(guruPlaceForbidden.message, /Guru Pembimbing|Super Admin/);

  const adminVisitForbidden = await mutations.saveTeacherVisitDb(adminInd, {
    locationId: 'loc-1',
    visitDate: '2026-12-15',
    adminContactName: 'Made',
    activityDescription: 'Kunjungan pengawasan rutin lokasi praktik',
    obstacles: '-',
    specialNotes: '-',
    adminInterviewSummary: 'Baik',
    observations: [],
  });
  assert.equal(adminVisitForbidden.ok, false);

  const badVisitFile = await mutations.saveTeacherVisitDb(guru, {
    locationId: 'loc-1',
    visitDate: '2026-12-15',
    adminContactName: 'Made',
    activityDescription: 'Kunjungan pengawasan rutin lokasi praktik',
    obstacles: '-',
    specialNotes: '-',
    adminInterviewSummary: 'Wawancara baik dengan pihak admin industri.',
    attachmentName: 'test.html',
    attachmentDataUrl: 'data:text/html;base64,PGh0bWw+',
    observations: [],
  });
  assert.equal(badVisitFile.ok, false);

  const radiusRejected = await mutations.savePracticeLocationDb(adminInd, {
    id: 'loc-1',
    name: 'Hotel Maya',
    industrySector: 'Hotel',
    address: 'Sanur',
    latitude: -8.69,
    longitude: 115.26,
    radiusMeters: 300,
  });
  assert.equal(radiusRejected.ok, false);
  assert.match(radiusRejected.message, /250/);

  const unlockForbidden = await mutations.unlockStudentJournalAttendanceDb(siswa, {
    studentId: 'stu-1',
    reason: 'Coba buka sendiri',
  });
  assert.equal(unlockForbidden.ok, false);
  assert.match(unlockForbidden.message, /Admin|Guru|Super Admin/i);

  const badGoogleViewUrl = await mutations.savePracticeLocationDb(adminInd, {
    id: 'loc-1',
    name: 'Hotel Maya',
    industrySector: 'Hotel',
    address: 'Sanur',
    latitude: -8.69,
    longitude: 115.26,
    radiusMeters: 150,
    googleViewUrl: 'javascript:alert(1)',
  });
  assert.equal(badGoogleViewUrl.ok, false);

  const manageForbidden = await mutations.manageAttendanceAndValidationDb(siswa, {
    studentId: 'stu-1',
    date: '2026-12-21',
    attendanceStatus: 'Hadir',
  });
  assert.equal(manageForbidden.ok, false);
  assert.match(manageForbidden.message, /Admin Tempat Praktik|Guru Pembimbing|Super Admin/);
});


