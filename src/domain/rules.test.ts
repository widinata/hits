import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAcademicYearBackupPackage,
  buildJournalPeriodAttendanceRows,
  buildRecordEditHistoryMap,
  buildRoleNotificationItems,
  buildUrgentNotificationSignature,
  calculateAttendanceSummary,
  calculateHaversineDistanceMeters,
  canStudentEditJournal,
  canTransitionWarningStatus,
  classifyMonthlyAttendanceDay,
  classifyShiftCategory,
  computeCompetencyAverages,
  computeJournalStarSummary,
  computeProgressCountingSummary,
  computePublicMonthlyHighlights,
  formatRatioCounter,
  formatSuperAdminInterestNote,
  formatSuperAdminValidatorName,
  getRatioGapBreakdown,
  parseJournalValidatorInfo,
  summarizeJournalValidators,
  detectAutomaticWarnings,
  detectPlacementAndShiftConflict,
  doShiftTimesOverlap,
  evaluateGpsCheckIn,
  evaluateGpsCheckOut,
  evaluateLeaveOrSickRequest,
  filterJournalsByPeriod,
  formatCsvExport,
  formatExcelHtmlExport,
  formatRecordEditHistoryText,
  generateMonthlyLocationScheduleRows,
  generateMonthlyScheduleTemplateCsv,
  getAcademicYearBounds,
  getAcademicYearForDate,
  getAvailableAcademicYears,
  getMonthDateColumns,
  parseBulkUsersCsv,
  parseMonthlyScheduleCsv,
  sanitizeExternalHttpUrl,
  sanitizeSelfieProofDataUrl,
  swapScheduleShifts,
  validateAvatarImageUrl,
  APP_VERSION,
  STUDENT_CLASS_LEVELS,
  STUDENT_MAJOR_GROUPS,
  DAILY_ATTENDANCE_MAX_MINUTES,
  DAILY_ATTENDANCE_MIN_MINUTES,
  DEFAULT_TEMP_PASSWORD,
  MAX_ATTENDANCE_RADIUS_METERS,
  MAX_JOURNAL_UNLOCK_COUNT,
  addDaysIso,
  buildNamedSupervisorReminder,
  buildTeacherVisitObservationRoster,
  evaluateDailyAttendanceTimeWindow,
  evaluatePasswordStrength,
  evaluateStudentCvCompleteness,
  evaluateStudentJournalAndLockoutState,
  evaluateStudentReadinessStatus,
  formatAdminKeyCode,
  formatStudentClassAndMajor,
  generateDefaultPlacementSchedules,
  getEffectiveAttendanceStatus,
  getNextAdminKeyCode,
  hasAdminValidatedJournal,
  hasAnySocialLink,
  hasTeacherValidatedJournal,
  isCanonicalAdminKeyCode,
  isLoginIdentifierEmail,
  matchesStudentSearchQuery,
  isMatrixScheduleRows,
  normalizeBulkDivisionAssignments,
  normalizeEditableTaskRole,
  sanitizeSocialLinksInput,
  sanitizeStudentCvProfileInput,
  normalizeHHmmInput,
  normalizeStudentNik,
  normalizeUniqueIdSelection,
  parseMatrixMonthlyScheduleRows,
  resolveSuggestedTaskRole,
  validatePracticeRadiusMeters,
  validatePublicAttachmentLink,
  validateRegistrationFields,
  validateStrongPassword,
  validateStudentNik,
  validateVisitAttachmentDataUrl,
} from './rules';
import { compareTableValues } from '../components/shared/TableControls';
import type {
  AttendanceRecord,
  AttendanceValidation,
  DailyJournal,
  JournalReview,
  PracticeLocation,
  PracticeSchedule,
  Student,
  StudentPlacement,
  SystemSettings,
} from './types';

test('calculateHaversineDistanceMeters returns ~0 for identical coordinates and accurate meters for offset', () => {
  const zeroDist = calculateHaversineDistanceMeters(-6.914744, 107.60981, -6.914744, 107.60981);
  assert.equal(zeroDist, 0);

  // ~111 meters per 0.001 degree latitude
  const offsetDist = calculateHaversineDistanceMeters(-6.914744, 107.60981, -6.915744, 107.60981);
  assert.ok(offsetDist >= 105 && offsetDist <= 118, `Expected ~111m, got ${offsetDist}`);
});

test('evaluateGpsCheckIn handles on-time, late, out-of-radius, low accuracy, and QR mismatch', () => {
  const base = {
    studentLat: -6.914744,
    studentLng: 107.60981,
    locationLat: -6.914744,
    locationLng: 107.60981,
    radiusMeters: 150,
    gpsAccuracyMeters: 15,
    maxGpsAccuracyMeters: 50,
    scheduledStartTime: '08:00',
    checkInTime: '07:55',
    lateGraceMinutes: 10,
    hasActiveSchedule: true,
    requireDynamicQr: false,
  };

  const normal = evaluateGpsCheckIn(base);
  assert.equal(normal.allowed, true);
  assert.equal(normal.attendanceStatus, 'Hadir');

  const late = evaluateGpsCheckIn({ ...base, checkInTime: '08:15' });
  assert.equal(late.allowed, true);
  assert.equal(late.attendanceStatus, 'Terlambat');

  const outside = evaluateGpsCheckIn({ ...base, studentLat: -6.9200, studentLng: 107.60981 });
  assert.equal(outside.allowed, false);
  assert.equal(outside.withinRadius, false);

  const lowAcc = evaluateGpsCheckIn({ ...base, gpsAccuracyMeters: 85 });
  assert.equal(lowAcc.allowed, true);
  assert.equal(lowAcc.gpsAccurateEnough, false);

  const badQr = evaluateGpsCheckIn({
    ...base,
    requireDynamicQr: true,
    providedQrCode: 'WRONG',
    expectedQrCode: 'MAYA-SNR-8421',
  });
  assert.equal(badQr.allowed, false);
  assert.equal(badQr.qrMatched, false);
});

test('evaluateLeaveOrSickRequest enforces H-1 rule for Izin and attachment requirement', () => {
  const missingAttachment = evaluateLeaveOrSickRequest({
    kind: 'izin',
    targetDate: '2026-11-28',
    submittedDate: '2026-11-26',
    attachmentName: '',
    reason: 'Acara keluarga penting',
  });
  assert.equal(missingAttachment.valid, false);

  const normalIzin = evaluateLeaveOrSickRequest({
    kind: 'izin',
    targetDate: '2026-11-28',
    submittedDate: '2026-11-26',
    attachmentName: 'surat_izin.pdf',
    reason: 'Mengurus administrasi KTP',
  });
  assert.equal(normalIzin.valid, true);
  assert.equal(normalIzin.isLateRequest, false);
  assert.equal(normalIzin.initialStatus, 'Waiting Verification');

  const lateIzin = evaluateLeaveOrSickRequest({
    kind: 'izin',
    targetDate: '2026-11-26',
    submittedDate: '2026-11-26',
    attachmentName: 'surat_izin.pdf',
    reason: 'Keperluan mendadak keluarga',
  });
  assert.equal(lateIzin.valid, true);
  assert.equal(lateIzin.isLateRequest, true);
  assert.equal(lateIzin.initialStatus, 'Late Submission');

  const sameDaySick = evaluateLeaveOrSickRequest({
    kind: 'sakit',
    targetDate: '2026-11-26',
    submittedDate: '2026-11-26',
    attachmentName: 'surat_dokter.jpg',
    reason: 'Demam tinggi dan istirahat',
  });
  assert.equal(sameDaySick.valid, true);
  assert.equal(sameDaySick.isLateRequest, false);
  assert.equal(sameDaySick.initialStatus, 'Waiting Verification');
});

test('calculateAttendanceSummary computes configurable attendance formula accurately', () => {
  const records: AttendanceRecord[] = [
    { attendanceStatus: 'Hadir' },
    { attendanceStatus: 'Hadir' },
    { attendanceStatus: 'Terlambat' },
    { attendanceStatus: 'Izin' },
    { attendanceStatus: 'Alpa' },
  ] as AttendanceRecord[];

  const inclusive = calculateAttendanceSummary(records, {
    countLateAsPresent: true,
    excludeExcusedFromDenominator: false,
  });
  assert.equal(inclusive.attendancePercentage, 60);

  const excludeExcused = calculateAttendanceSummary(records, {
    countLateAsPresent: true,
    excludeExcusedFromDenominator: true,
  });
  assert.equal(excludeExcused.effectiveDenominator, 4);
  assert.equal(excludeExcused.attendancePercentage, 75);
});

test('computeCompetencyAverages calculates 4-dimension scores correctly', () => {
  const vals = [
    { scores: { sikap: 4, disiplin: 5, keterampilan: 4, inisiatif: 3 } },
    { scores: { sikap: 5, disiplin: 4, keterampilan: 5, inisiatif: 4 } },
  ] as AttendanceValidation[];

  const avg = computeCompetencyAverages(vals);
  assert.equal(avg.sikap, 4.5);
  assert.equal(avg.disiplin, 4.5);
  assert.equal(avg.keterampilan, 4.5);
  assert.equal(avg.inisiatif, 3.5);
  assert.equal(avg.overall, 4.3);
});

test('detectAutomaticWarnings identifies consecutive alpa, repeat lates, and missing checkouts', () => {
  const settings: SystemSettings = {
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
    allowParentSickNote: true,
  };

  const detected = detectAutomaticWarnings({
    students: [
      {
        id: 'stu-1',
        userId: 'u-1',
        nis: '1001',
        name: 'Raka',
        className: 'XII Perhotelan HITS 1',
        major: 'Perhotelan (Program HITS)',
        teacherId: 'tch-1',
      },
    ],
    placements: [
      {
        id: 'pl-1',
        studentId: 'stu-1',
        locationId: 'loc-1',
        practiceAdminId: 'adm-1',
        teacherId: 'tch-1',
        startDate: '2026-11-01',
        endDate: '2026-12-31',
        practiceDays: [1, 2, 3, 4, 5],
        shiftName: 'Shift 1 (Morning)',
        checkInStart: '07:00',
        checkOutEnd: '15:00',
        radiusMeters: 150,
        status: 'Aktif',
      },
    ],
    schedules: [],
    attendance: [
      { id: 'a1', studentId: 'stu-1', date: '2026-11-20', attendanceStatus: 'Alpa', taskRole: 'Front Office / Receptionist', checkInTime: null, checkOutTime: null } as AttendanceRecord,
      { id: 'a2', studentId: 'stu-1', date: '2026-11-21', attendanceStatus: 'Alpa', taskRole: 'Front Office / Receptionist', checkInTime: null, checkOutTime: null } as AttendanceRecord,
      { id: 'a3', studentId: 'stu-1', date: '2026-11-22', attendanceStatus: 'Terlambat', taskRole: 'Front Office / Receptionist', checkInTime: '07:25', checkOutTime: null } as AttendanceRecord,
    ],
    journals: [],
    validations: [],
    existingWarnings: [],
    settings,
    referenceDate: '2026-11-26',
  });

  assert.ok(detected.some((w) => w.category === 'Risiko kedisiplinan' && w.priority === 'Critical'));
  assert.ok(detected.some((w) => w.category === 'Absensi tidak lengkap' && w.priority === 'Medium'));
});

test('validateRegistrationFields blocks super_admin public registration and enforces strong password', () => {
  assert.ok(
    validateRegistrationFields({
      name: 'Admin',
      email: 'a@b.com',
      phone: '08123456789',
      password: 'Password123',
      identityNumber: '9999',
      role: 'super_admin',
    }) !== null
  );
  // Weak password without uppercase should be rejected
  assert.ok(
    validateRegistrationFields({
      name: 'Siti Nurhaliza',
      email: 'siti@smkhits.sch.id',
      phone: '081234567890',
      password: 'password123',
      identityNumber: '20241009',
      role: 'siswa',
    }) !== null
  );
  assert.equal(
    validateRegistrationFields({
      name: 'Siti Nurhaliza',
      email: 'siti@smkhits.sch.id',
      phone: '081234567890',
      password: 'HitsStrong2026',
      identityNumber: '20241009',
      role: 'siswa',
    }),
    null
  );

  assert.equal(evaluatePasswordStrength('weak').valid, false);
  assert.equal(evaluatePasswordStrength('hits2026').valid, false);
  assert.equal(evaluatePasswordStrength('Hits2026!').label, 'Sangat Kuat');
  assert.equal(validateStrongPassword('Hits2026'), null);
});

test('canTransitionWarningStatus and formatCsvExport behave as specified', () => {
  assert.equal(canTransitionWarningStatus('New', 'In Progress'), true);
  assert.equal(canTransitionWarningStatus('New', 'Waiting Response'), false);
  const csv = formatCsvExport(['Nama', 'Status'], [['Raka, Pratama', 'Hadir']]);
  assert.equal(csv, 'Nama,Status\n"Raka, Pratama",Hadir');
});

test('parseMonthlyScheduleCsv parses comma and semicolon CSV, validates scoping, and flags holidays/errors', () => {
  const students: Student[] = [
    {
      id: 'stu-1',
      userId: 'u-1',
      nis: '20241001',
      name: 'Raka Pratama',
      className: 'XII Perhotelan HITS 1',
      major: 'Perhotelan (Program HITS)',
      teacherId: 'tch-1',
    },
    {
      id: 'stu-2',
      userId: 'u-2',
      nis: '20241002',
      name: 'Nadia Kusuma',
      className: 'XII Perhotelan HITS 1',
      major: 'Perhotelan (Program HITS)',
      teacherId: 'tch-2',
    },
  ];
  const placements: StudentPlacement[] = [
    {
      id: 'plc-1',
      studentId: 'stu-1',
      locationId: 'loc-1',
      practiceAdminId: 'padm-1',
      teacherId: 'tch-1',
      startDate: '2026-11-01',
      endDate: '2026-12-31',
      practiceDays: [1, 2, 3, 4, 5],
      shiftName: 'Shift 1 (Morning)',
      checkInStart: '07:00',
      checkOutEnd: '15:00',
      radiusMeters: 150,
      status: 'Aktif',
    },
    {
      id: 'plc-2',
      studentId: 'stu-2',
      locationId: 'loc-2',
      practiceAdminId: 'padm-2',
      teacherId: 'tch-2',
      startDate: '2026-11-01',
      endDate: '2026-12-31',
      practiceDays: [1, 2, 3, 4, 5],
      shiftName: 'Shift 2 (Afternoon)',
      checkInStart: '14:00',
      checkOutEnd: '22:00',
      radiusMeters: 150,
      status: 'Aktif',
    },
  ];

  const csvText = [
    'NIS;Nama Siswa;Tanggal;Shift;Jam Masuk;Jam Pulang;Peran Tugas;Libur',
    '20241001;Raka Pratama;2026-11-28;Shift 1 (Morning);07:00;15:00;Front Office / Receptionist;Tidak',
    '20241001;Raka Pratama;2026-11-29;Libur;00:00;00:00;-;Ya',
    '20241002;Nadia Kusuma;2026-11-28;Shift 2 (Afternoon);14:00;22:00;Housekeeping / Room Attendant;Tidak',
    '999999;Siswa Tidak Ada;2026-11-28;Shift 1;07:00;15:00;Waiter;Tidak',
  ].join('\n');

  const scoped = parseMonthlyScheduleCsv(csvText, students, placements, new Set(['stu-1']));
  assert.equal(scoped.validRows.length, 2);
  assert.equal(scoped.validRows[0].taskRole, 'Front Office / Receptionist');
  assert.equal(scoped.validRows[1].isHoliday, true);
  assert.equal(scoped.errors.length, 2);

  const template = generateMonthlyScheduleTemplateCsv(students, placements, '2026-12');
  assert.ok(template.includes('2026-12-01'));
  assert.ok(template.includes('20241001,Raka Pratama'));
});

test('swapScheduleShifts exchanges shift details and taskRole cleanly between two schedules', () => {
  const initial: PracticeSchedule[] = [
    {
      id: 'sch-a',
      placementId: 'plc-1',
      studentId: 'stu-1',
      date: '2026-11-26',
      shiftName: 'Shift 1 (Morning)',
      startTime: '07:00',
      endTime: '15:00',
      taskRole: 'Front Office / Receptionist',
      isHoliday: false,
    },
    {
      id: 'sch-b',
      placementId: 'plc-2',
      studentId: 'stu-2',
      date: '2026-11-26',
      shiftName: 'Shift 2 (Afternoon)',
      startTime: '14:00',
      endTime: '22:00',
      taskRole: 'Housekeeping / Room Attendant',
      isHoliday: false,
    },
  ];

  const swapped = swapScheduleShifts(initial, 'sch-a', 'sch-b');
  assert.ok(swapped !== null);
  assert.equal(swapped[0].studentId, 'stu-1');
  assert.equal(swapped[0].shiftName, 'Shift 2 (Afternoon)');
  assert.equal(swapped[0].taskRole, 'Housekeeping / Room Attendant');
  assert.equal(swapped[1].studentId, 'stu-2');
  assert.equal(swapped[1].shiftName, 'Shift 1 (Morning)');
  assert.equal(swapped[1].taskRole, 'Front Office / Receptionist');

  assert.equal(swapScheduleShifts(initial, 'sch-a', 'sch-a'), null);
});

test('evaluateGpsCheckOut handles 3h early, +1h regular, overtime confirmation, tugas luar, and overnight shifts', () => {
  const tooEarly = evaluateGpsCheckOut({
    checkOutTime: '11:59',
    scheduledStartTime: '07:00',
    scheduledEndTime: '15:00',
  });
  assert.equal(tooEarly.allowed, false);
  assert.equal(tooEarly.verdict, 'Belum Boleh Pulang');

  const earlyAtBoundary = evaluateGpsCheckOut({
    checkOutTime: '12:00',
    scheduledStartTime: '07:00',
    scheduledEndTime: '15:00',
  });
  assert.equal(earlyAtBoundary.allowed, true);
  assert.equal(earlyAtBoundary.verdict, 'Pulang Mendahului');
  assert.equal(earlyAtBoundary.checkOutStatus, 'Pulang Mendahului');

  const early = evaluateGpsCheckOut({
    checkOutTime: '13:30',
    scheduledStartTime: '07:00',
    scheduledEndTime: '15:00',
  });
  assert.equal(early.allowed, true);
  assert.equal(early.verdict, 'Pulang Mendahului');
  assert.equal(early.checkOutStatus, 'Pulang Mendahului');

  const onTime = evaluateGpsCheckOut({
    checkOutTime: '16:00',
    scheduledStartTime: '07:00',
    scheduledEndTime: '15:00',
  });
  assert.equal(onTime.allowed, true);
  assert.equal(onTime.verdict, 'Tepat Waktu');
  assert.equal(onTime.checkOutStatus, 'Tepat Waktu');

  const needsOvertimeConfirm = evaluateGpsCheckOut({
    checkOutTime: '16:01',
    scheduledStartTime: '07:00',
    scheduledEndTime: '15:00',
  });
  assert.equal(needsOvertimeConfirm.allowed, false);
  assert.equal(needsOvertimeConfirm.requiresOvertimeConfirmation, true);
  assert.equal(needsOvertimeConfirm.overtimeMinutes, 61);

  const confirmedOvertime = evaluateGpsCheckOut({
    checkOutTime: '16:15',
    scheduledStartTime: '07:00',
    scheduledEndTime: '15:00',
    confirmOvertime: true,
  });
  assert.equal(confirmedOvertime.allowed, true);
  assert.equal(confirmedOvertime.verdict, 'Lembur');
  assert.equal(confirmedOvertime.checkOutStatus, 'Lembur');

  const tugasLuar = evaluateGpsCheckOut({
    checkOutTime: '11:30',
    scheduledStartTime: '07:00',
    scheduledEndTime: '15:00',
    attendanceType: 'tugas_luar',
  });
  assert.equal(tugasLuar.allowed, true);
  assert.equal(tugasLuar.verdict, 'Tugas Luar');

  const overnight = evaluateGpsCheckOut({
    checkOutTime: '06:05',
    scheduledStartTime: '22:00',
    scheduledEndTime: '06:00',
  });
  assert.equal(overnight.allowed, true);
  assert.equal(overnight.verdict, 'Tepat Waktu');
});

test('evaluateGpsCheckIn enforces 1h before shift start and max 3h late cap', () => {
  const base = {
    studentLat: -8.118,
    studentLng: 115.174,
    locationLat: -8.118,
    locationLng: 115.174,
    radiusMeters: 150,
    gpsAccuracyMeters: 10,
    maxGpsAccuracyMeters: 50,
    hasActiveSchedule: true,
    scheduledStartTime: '08:00',
    lateGraceMinutes: 15,
    requireDynamicQr: false,
  };

  const tooEarly = evaluateGpsCheckIn({ ...base, checkInTime: '06:59' });
  assert.equal(tooEarly.allowed, false);

  const earliestOk = evaluateGpsCheckIn({ ...base, checkInTime: '07:00' });
  assert.equal(earliestOk.allowed, true);
  assert.equal(earliestOk.attendanceStatus, 'Hadir');

  const lateOk = evaluateGpsCheckIn({ ...base, checkInTime: '11:00' });
  assert.equal(lateOk.allowed, true);
  assert.equal(lateOk.attendanceStatus, 'Terlambat');

  const tooLate = evaluateGpsCheckIn({ ...base, checkInTime: '11:01' });
  assert.equal(tooLate.allowed, false);
  assert.match(tooLate.rejectionReason || '', /3 jam/);
});

test('sanitizeExternalHttpUrl accepts Drive/social URLs and blocks unsafe schemes', () => {
  assert.deepEqual(sanitizeExternalHttpUrl(''), { valid: true, normalized: null });
  const drive = sanitizeExternalHttpUrl('https://drive.google.com/file/d/123/view');
  assert.equal(drive.valid, true);
  assert.equal(drive.normalized, 'https://drive.google.com/file/d/123/view');

  const xss = sanitizeExternalHttpUrl('javascript:alert(1)');
  assert.equal(xss.valid, false);
  assert.equal(xss.normalized, null);

  const bad = sanitizeExternalHttpUrl('drive.google.com/no-scheme');
  assert.equal(bad.valid, false);
});

test('generateMonthlyLocationScheduleRows builds full month with weekly holidays', () => {
  const rows = generateMonthlyLocationScheduleRows({
    studentId: 'stu-1',
    studentName: 'Raka Pratama',
    placementId: 'plc-1',
    yearMonth: '2026-11',
    shiftName: 'Shift 1 (Morning)',
    startTime: '07:00',
    endTime: '15:00',
    taskRole: 'Front Office / Receptionist',
    holidayWeekdays: [7], // Sunday off
  });
  assert.equal(rows.length, 30);
  // 2026-11-01 is Sunday
  assert.equal(rows[0].isHoliday, true);
  assert.equal(rows[0].shiftName, 'Libur');
  // 2026-11-02 is Monday
  assert.equal(rows[1].isHoliday, false);
  assert.equal(rows[1].startTime, '07:00');
});

test('filterJournalsByPeriod and computeJournalStarSummary filter weekly/monthly and aggregate stars', () => {
  const journals: DailyJournal[] = [
    { id: 'j1', date: '2026-11-23' } as DailyJournal,
    { id: 'j2', date: '2026-11-29' } as DailyJournal,
    { id: 'j3', date: '2026-10-15' } as DailyJournal,
  ];
  const weekly = filterJournalsByPeriod(journals, {
    mode: 'weekly',
    referenceDate: '2026-11-26',
    yearMonth: '2026-11',
  });
  assert.equal(weekly.rangeStart, '2026-11-23');
  assert.equal(weekly.rangeEnd, '2026-11-29');
  assert.equal(weekly.items.length, 2);

  const monthly = filterJournalsByPeriod(journals, {
    mode: 'monthly',
    referenceDate: '2026-11-26',
    yearMonth: '2026-11',
  });
  assert.equal(monthly.items.length, 2);

  const reviews: JournalReview[] = [
    {
      id: 'r1',
      journalId: 'j1',
      reviewerUserId: 'u1',
      reviewerRole: 'admin_industri',
      reviewerName: 'Budi',
      comment: 'Bagus',
      starRating: 4,
      starNote: 'Sesuai SOP',
      verdict: 'Reviewed',
      createdAt: '2026-11-23T17:00:00',
    },
    {
      id: 'r2',
      journalId: 'j1',
      reviewerUserId: 'u2',
      reviewerRole: 'guru',
      reviewerName: 'Sumarta',
      comment: 'Mantap',
      starRating: 5,
      starNote: 'Sangat baik',
      verdict: 'Completed',
      createdAt: '2026-11-24T09:00:00',
    },
  ];
  const stars = computeJournalStarSummary(reviews);
  assert.equal(stars.adminStar, 4);
  assert.equal(stars.teacherStar, 5);
  assert.equal(stars.avgStar, 4.5);
});

test('academic year helpers map Indonesian school years and build scoped control backups', () => {
  assert.equal(getAcademicYearForDate('2026-11-30'), '2026/2027');
  assert.equal(getAcademicYearForDate('2027-02-15'), '2026/2027');
  assert.equal(getAcademicYearForDate('2026-06-30'), '2025/2026');

  assert.deepEqual(getAcademicYearBounds('2026/2027'), {
    academicYear: '2026/2027',
    startDate: '2026-07-01',
    endDate: '2027-06-30',
  });
  assert.equal(getAcademicYearBounds('invalid'), null);

  const years = getAvailableAcademicYears(['2025-09-10', '2026-11-30'], '2026-11-30');
  assert.deepEqual(years, ['2026/2027', '2025/2026']);

  const pkg = buildAcademicYearBackupPackage({
    academicYear: '2026/2027',
    exportedAt: '2026-11-30T10:00:00',
    exportedBy: { id: 'usr-super', name: 'Super Admin', email: 'super@smkhits.sch.id', role: 'super_admin' },
    data: {
      users: [
        {
          id: 'u1',
          name: 'Raka',
          email: 'raka@smkhits.sch.id',
          phone: '081',
          passwordHash: 'secret-hash',
          role: 'siswa',
          status: 'active',
          identityNumber: '20241001',
          otpVerified: true,
          createdAt: '2026-08-01',
        },
      ],
      students: [
        {
          id: 'stu-1',
          userId: 'u1',
          nis: '20241001',
          name: 'Raka',
          className: 'XII HITS 1',
          major: 'Perhotelan',
          teacherId: 'tch-1',
        },
      ],
      teachers: [{ id: 'tch-1', userId: 'u2', nip: '1981', name: 'Sumarta', department: 'Perhotelan' }],
      practiceLocations: [
        {
          id: 'loc-1',
          name: 'Hotel Maya',
          industrySector: 'Hotel',
          address: 'Sanur',
          latitude: -8.69,
          longitude: 115.26,
          radiusMeters: 150,
          dynamicQrCode: 'MAYA-1',
          qrUpdatedAt: '2026-11-30',
        },
      ],
      locationShifts: [],
      practiceAdmins: [],
      placements: [
        {
          id: 'plc-1',
          studentId: 'stu-1',
          locationId: 'loc-1',
          practiceAdminId: 'padm-1',
          teacherId: 'tch-1',
          startDate: '2026-08-01',
          endDate: '2027-01-31',
          practiceDays: [1, 2, 3, 4, 5],
          shiftName: 'Morning',
          checkInStart: '07:00',
          checkOutEnd: '15:00',
          radiusMeters: 150,
          status: 'Aktif',
        },
      ],
      schedules: [],
      attendanceRecords: [
        { id: 'att-old', studentId: 'stu-1', date: '2025-10-05', attendanceStatus: 'Hadir' } as AttendanceRecord,
        { id: 'att-new', studentId: 'stu-1', date: '2026-11-30', attendanceStatus: 'Hadir' } as AttendanceRecord,
      ],
      attendanceValidations: [],
      attendanceCorrections: [],
      leaveRequests: [],
      dailyJournals: [
        { id: 'j-old', studentId: 'stu-1', date: '2025-10-05' } as DailyJournal,
        { id: 'j-new', studentId: 'stu-1', date: '2026-11-30' } as DailyJournal,
      ],
      journalReviews: [],
      warnings: [],
      activityLogs: [],
      loginLogs: [],
      settings: {
        lateGraceMinutes: 10,
        defaultRadiusMeters: 150,
        maxGpsAccuracyMeters: 60,
        lateRepeatThreshold: 3,
        consecutiveAlpaThreshold: 2,
        validationDelayHours: 24,
        overdueJournalDays: 2,
        countLateAsPresent: true,
        excludeExcusedFromDenominator: true,
        requireDynamicQr: true,
        allowParentSickNote: true,
      },
    },
  });

  assert.equal(pkg.controlSummary.totalAttendance, 1);
  assert.equal(pkg.controlSummary.totalJournals, 1);
  assert.equal(pkg.controlSummary.totalStudents, 1);
  assert.ok(pkg.controlCsv.includes('2026/2027,20241001,Raka'));
  const masterUsers = (pkg.payload.masterData as { users: Array<Record<string, unknown>> }).users;
  assert.equal('passwordHash' in masterUsers[0], false);
});

test('buildRoleNotificationItems returns actionable browser/email alerts per role', () => {
  const notifs = buildRoleNotificationItems({
    role: 'siswa',
    userId: 'u1',
    today: '2026-11-30',
    data: {
      users: [],
      students: [
        { id: 'stu-1', userId: 'u1', nis: '1', name: 'Raka', className: 'XII', major: 'HITS', teacherId: 't1' },
      ],
      teachers: [],
      practiceLocations: [],
      locationShifts: [],
      practiceAdmins: [],
      placements: [],
      schedules: [
        {
          id: 's1',
          placementId: 'p1',
          studentId: 'stu-1',
          date: '2026-11-30',
          shiftName: 'Morning',
          startTime: '07:00',
          endTime: '15:00',
          isHoliday: false,
        },
      ],
      attendanceRecords: [],
      attendanceValidations: [],
      attendanceCorrections: [],
      leaveRequests: [],
      dailyJournals: [],
      journalReviews: [],
      warnings: [],
      activityLogs: [],
      loginLogs: [],
      settings: {
        lateGraceMinutes: 10,
        defaultRadiusMeters: 150,
        maxGpsAccuracyMeters: 60,
        lateRepeatThreshold: 3,
        consecutiveAlpaThreshold: 2,
        validationDelayHours: 24,
        overdueJournalDays: 2,
        countLateAsPresent: true,
        excludeExcusedFromDenominator: true,
        requireDynamicQr: true,
        allowParentSickNote: true,
      },
    },
  });

  assert.ok(notifs.some((n) => n.id === 'notif-stu-checkin'));
  assert.ok(notifs.some((n) => n.id === 'notif-stu-journal-next'));
});

test('validateAvatarImageUrl accepts compressed image data URLs and HTTPS URLs while blocking SVG/XSS', () => {
  assert.deepEqual(validateAvatarImageUrl(''), { valid: true, normalized: null });
  const dataOk = validateAvatarImageUrl('data:image/jpeg;base64,/9j/4AAQSkZJRg==');
  assert.equal(dataOk.valid, true);
  const httpsOk = validateAvatarImageUrl('https://example.com/avatar.jpg');
  assert.equal(httpsOk.valid, true);

  assert.equal(validateAvatarImageUrl('data:image/svg+xml;base64,PHN2Zz4=').valid, false);
  assert.equal(validateAvatarImageUrl('javascript:alert(1)').valid, false);
  assert.equal(validateAvatarImageUrl('http://insecure.example.com/a.jpg').valid, false);
});

test('computePublicMonthlyHighlights computes student/location counts and top students per month', () => {
  const result = computePublicMonthlyHighlights({
    students: [
      { id: 's1', userId: 'u1', nis: '1', name: 'Raka Pratama', className: 'XII HITS 1', major: 'Perhotelan', teacherId: 't1' },
      { id: 's2', userId: 'u2', nis: '2', name: 'Nadia Kusuma', className: 'XII HITS 1', major: 'Perhotelan', teacherId: 't1' },
    ],
    locations: [
      { id: 'l1', name: 'Hotel Maya Sanur', industrySector: 'Hotel', address: 'Sanur', latitude: -8.69, longitude: 115.26, radiusMeters: 150, dynamicQrCode: 'QR1', qrUpdatedAt: '2026-12-01' } as PracticeLocation,
    ],
    placements: [
      { id: 'p1', studentId: 's1', locationId: 'l1', practiceAdminId: 'a1', teacherId: 't1', startDate: '2026-11-01', endDate: '2026-12-31', practiceDays: [1, 2, 3, 4, 5], shiftName: 'Morning', checkInStart: '07:00', checkOutEnd: '15:00', radiusMeters: 150, status: 'Aktif' },
    ],
    journals: [
      { id: 'j-dec', studentId: 's2', date: '2026-12-01' } as DailyJournal,
      { id: 'j-nov', studentId: 's1', date: '2026-11-28' } as DailyJournal,
    ],
    journalReviews: [
      { id: 'r1', journalId: 'j-dec', reviewerUserId: 'ua', reviewerRole: 'guru', reviewerName: 'Guru', comment: 'OK', starRating: 5, verdict: 'Completed', createdAt: '2026-12-01' },
      { id: 'r2', journalId: 'j-nov', reviewerUserId: 'ua', reviewerRole: 'guru', reviewerName: 'Guru', comment: 'OK', starRating: 4, verdict: 'Completed', createdAt: '2026-11-28' },
    ],
    attendance: [
      { id: 'a-dec', studentId: 's2', date: '2026-12-01' } as AttendanceRecord,
    ],
    validations: [
      { id: 'v1', attendanceId: 'a-dec', validatorId: 'a1', checkInVerdict: 'Valid', checkOutVerdict: 'Valid', finalAttendanceStatus: 'Hadir', activityAlignment: 'Sesuai', scores: { sikap: 5, disiplin: 5, keterampilan: 4, inisiatif: 5 }, notes: 'Bagus', followUpFlag: 'Aman', validatedAt: '2026-12-01' },
    ],
  });

  assert.equal(result.totalStudents, 2);
  assert.equal(result.totalLocations, 1);
  assert.equal(result.totalActivePlacements, 1);
  assert.equal(result.monthlyTop.length, 2);
  assert.equal(result.monthlyTop[0].monthKey, '2026-12');
  assert.equal(result.monthlyTop[0].topStudents[0].studentName, 'Nadia Kusuma');
  assert.equal(result.monthlyTop[0].topStudents[0].totalStars, 5);
  assert.equal(result.monthlyTop[0].topStudents[0].avgScore, 4.8);
  assert.equal(result.monthlyTop[1].monthKey, '2026-11');
  assert.equal(result.monthlyTop[1].topStudents[0].studentName, 'Raka Pratama');
});

test('canStudentEditJournal allows edit while unvalidated and locks after admin/teacher review', () => {
  assert.equal(canStudentEditJournal('Draft'), true);
  assert.equal(canStudentEditJournal('Submitted'), true);
  assert.equal(canStudentEditJournal('Revision Required'), true);
  assert.equal(canStudentEditJournal('Reviewed by Admin'), false);
  assert.equal(canStudentEditJournal('Reviewed by Teacher'), false);
  assert.equal(canStudentEditJournal('Completed'), false);
});

test('parseBulkUsersCsv parses siswa, guru, admin_industri rows and catches duplicates/invalid rows', () => {
  const csv = [
    'Role,Nama,Email,Identitas,Telepon,Kelas/Bidang/Jabatan,Password',
    'siswa,Kadek Arta,kadek.arta@smkhits.sch.id,20260999,08123456789,XII HITS 2,hits2026',
    'guru,Ni Luh Sari,luh.sari@smkhits.sch.id,198901012014022001,08198765432,Perhotelan,',
    'admin praktek,Made Sutapa,made.sutapa@hotel.com,IND-99,08177788899,Front Office Manager,Mentor2026',
    'siswa,Kadek Arta Duplikat,kadek.arta@smkhits.sch.id,20260998,08123456780,XII HITS 2,',
    'super_admin,Tidak Sah,hack@smkhits.sch.id,ADM-1,08111111111,-,',
  ].join('\n');

  const parsed = parseBulkUsersCsv(csv, DEFAULT_TEMP_PASSWORD);
  assert.equal(parsed.validRows.length, 3);
  assert.equal(parsed.errors.length, 2);
  assert.equal(parsed.validRows[0].role, 'siswa');
  assert.equal(parsed.validRows[0].defaultPassword, 'hits2026');
  assert.equal(parsed.validRows[1].role, 'guru');
  assert.equal(parsed.validRows[1].defaultPassword, 'hits2026');
  assert.equal(parsed.validRows[2].role, 'admin_industri');
});

test('detectPlacementAndShiftConflict blocks double location and overlapping double shift', () => {
  const locations = [
    {
      id: 'loc-1',
      name: 'Hotel Maya Sanur',
      industrySector: 'Hotel',
      address: 'Sanur',
      latitude: -8.69,
      longitude: 115.26,
      radiusMeters: 150,
      dynamicQrCode: 'QR-1',
      qrUpdatedAt: '2026-12-01',
    },
    {
      id: 'loc-2',
      name: 'Padma Legian',
      industrySector: 'Hotel',
      address: 'Legian',
      latitude: -8.70,
      longitude: 115.16,
      radiusMeters: 150,
      dynamicQrCode: 'QR-2',
      qrUpdatedAt: '2026-12-01',
    },
  ];
  const placements = [
    {
      id: 'plc-1',
      studentId: 'stu-1',
      locationId: 'loc-1',
      practiceAdminId: 'adm-1',
      teacherId: 'tch-1',
      startDate: '2026-12-01',
      endDate: '2027-02-28',
      practiceDays: [1, 2, 3, 4, 5],
      shiftName: 'Shift Pagi',
      checkInStart: '07:00',
      checkOutEnd: '15:00',
      radiusMeters: 150,
      status: 'Aktif' as const,
    },
  ];

  // Placing the same student at loc-2 without targeting plc-1 flags active_placement conflict
  const conflictOther = detectPlacementAndShiftConflict({
    studentId: 'stu-1',
    targetLocationId: 'loc-2',
    checkInStart: '14:00',
    checkOutEnd: '22:00',
    placements,
    schedules: [],
    locations,
  });
  assert.equal(conflictOther.hasConflict, true);
  assert.equal(conflictOther.conflictType, 'active_placement');
  assert.match(conflictOther.message ?? '', /Hotel Maya Sanur/);

  // Updating the same placement (targetPlacementId === 'plc-1') does not self-conflict
  const samePlacementUpdate = detectPlacementAndShiftConflict({
    studentId: 'stu-1',
    targetPlacementId: 'plc-1',
    targetLocationId: 'loc-2',
    checkInStart: '08:00',
    checkOutEnd: '16:00',
    placements,
    schedules: [],
    locations,
  });
  assert.equal(samePlacementUpdate.hasConflict, false);

  // Double shift overlap check
  assert.equal(doShiftTimesOverlap('07:00', '15:00', '14:00', '22:00'), true);
  assert.equal(doShiftTimesOverlap('07:00', '15:00', '15:00', '23:00'), false);
});

test('classifyShiftCategory and getMonthDateColumns categorize shifts and build month grids', () => {
  assert.deepEqual(
    classifyShiftCategory({ shiftName: 'Shift 1 (Morning)', startTime: '07:00', isHoliday: false }),
    { category: 'pagi', shortLabel: 'Pagi' }
  );
  assert.deepEqual(
    classifyShiftCategory({ shiftName: 'Middle Shift', startTime: '10:00', isHoliday: false }),
    { category: 'middle', shortLabel: 'Middle' }
  );
  assert.deepEqual(
    classifyShiftCategory({ shiftName: 'Shift 2 (Afternoon)', startTime: '14:00', isHoliday: false }),
    { category: 'sore', shortLabel: 'Siang' }
  );
  assert.deepEqual(
    classifyShiftCategory({ shiftName: 'Libur', startTime: '00:00', isHoliday: true }),
    { category: 'libur', shortLabel: 'Libur' }
  );
  assert.deepEqual(
    classifyShiftCategory({ shiftName: 'Shift Banquet', startTime: '11:00', isHoliday: false }),
    { category: 'middle', shortLabel: 'Middle' }
  );

  const febLeap = getMonthDateColumns('2024-02');
  assert.equal(febLeap.length, 29);
  assert.equal(febLeap[0].date, '2024-02-01');
  assert.equal(febLeap[0].dayNum, '01');

  const decCols = getMonthDateColumns('2026-12');
  assert.equal(decCols.length, 31);
  assert.equal(decCols[30].date, '2026-12-31');
  assert.equal(APP_VERSION, '1.5');
  assert.equal(MAX_ATTENDANCE_RADIUS_METERS, 250);
});

test('normalizeBulkDivisionAssignments and normalizeUniqueIdSelection clean and deduplicate bulk submissions', () => {
  const empty = normalizeBulkDivisionAssignments([]);
  assert.equal(empty.valid.length, 0);
  assert.ok(empty.error !== null);

  const normalized = normalizeBulkDivisionAssignments([
    { placementId: 'plc-1', assignedDivision: '  Front Office / Receptionist  ' },
    { placementId: 'plc-1', assignedDivision: 'Housekeeping / Room Attendant' },
    { placementId: 'plc-2', assignedDivision: '   ' },
    { placementId: ' ', assignedDivision: 'Kitchen' },
  ]);
  assert.equal(normalized.error, null);
  assert.deepEqual(normalized.valid, [
    { placementId: 'plc-1', assignedDivision: 'Housekeeping / Room Attendant' },
    { placementId: 'plc-2', assignedDivision: null },
  ]);

  assert.deepEqual(
    normalizeUniqueIdSelection(['stu-1', ' stu-2 ', 'stu-1', '', 'stu-3']),
    ['stu-1', 'stu-2', 'stu-3']
  );
});

test('formatExcelHtmlExport generates Office HTML workbook and neutralizes formula injection & XSS', () => {
  const html = formatExcelHtmlExport({
    title: 'REKAP JURNAL <SMK>',
    subtitle: 'SMK Negeri 1 Kubutambahan',
    metaLines: ['Periode: 2026-12-01 s.d. 2026-12-15'],
    headers: ['Siswa', 'Catatan', 'Bintang'],
    rows: [
      ['Raka & Nadia', '=CMD("calc")', 5],
      ['Dewa', '<script>alert(1)</script>', '+100'],
    ],
  });

  assert.ok(html.includes('xmlns:x="urn:schemas-microsoft-com:office:excel"'));
  assert.ok(html.includes('REKAP JURNAL &lt;SMK&gt;'));
  assert.ok(html.includes('Raka &amp; Nadia'));
  assert.ok(html.includes("'=CMD(&quot;calc&quot;)"));
  assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
  assert.ok(html.includes("'+100"));
});

test('buildRoleNotificationItems emits dueBadge deadline reminders for overdue items & ending placements', () => {
  const baseSettings = {
    lateGraceMinutes: 10,
    defaultRadiusMeters: 150,
    maxGpsAccuracyMeters: 60,
    lateRepeatThreshold: 3,
    consecutiveAlpaThreshold: 2,
    validationDelayHours: 24,
    overdueJournalDays: 2,
    countLateAsPresent: true,
    excludeExcusedFromDenominator: true,
    requireDynamicQr: true,
    allowParentSickNote: true,
  };

  // Student ending placement within 5 days
  const stuNotifs = buildRoleNotificationItems({
    role: 'siswa',
    userId: 'u-s1',
    today: '2026-12-15',
    data: {
      users: [],
      students: [
        { id: 'stu-1', userId: 'u-s1', nis: '1', name: 'Raka', className: 'XII', major: 'HITS', teacherId: 't1' },
      ],
      teachers: [],
      practiceLocations: [],
      locationShifts: [],
      practiceAdmins: [],
      placements: [
        {
          id: 'plc-1',
          studentId: 'stu-1',
          locationId: 'loc-1',
          practiceAdminId: 'a1',
          teacherId: 't1',
          startDate: '2026-08-01',
          endDate: '2026-12-20',
          practiceDays: [1, 2, 3, 4, 5],
          shiftName: 'Morning',
          checkInStart: '07:00',
          checkOutEnd: '15:00',
          radiusMeters: 150,
          status: 'Aktif',
        },
      ],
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
      settings: baseSettings,
    },
  });
  const ending = stuNotifs.find((n) => n.id === 'notif-stu-ending');
  assert.ok(ending);
  assert.equal(ending.dueBadge, 'H-5 Selesai');

  // Industry admin with overdue validation & journal (>= 2 days old)
  const indNotifs = buildRoleNotificationItems({
    role: 'admin_industri',
    userId: 'u-ind1',
    today: '2026-12-15',
    data: {
      users: [],
      students: [],
      teachers: [],
      practiceLocations: [],
      locationShifts: [],
      practiceAdmins: [
        { id: 'adm-1', userId: 'u-ind1', locationId: 'loc-1', name: 'Budi', position: 'Manager' },
      ],
      placements: [],
      schedules: [],
      attendanceRecords: [
        {
          id: 'att-old',
          studentId: 'stu-1',
          placementId: 'plc-1',
          locationId: 'loc-1',
          date: '2026-12-10',
          validationStatus: 'Menunggu validasi',
        } as AttendanceRecord,
      ],
      attendanceValidations: [],
      attendanceCorrections: [],
      leaveRequests: [],
      dailyJournals: [
        {
          id: 'jrn-old',
          studentId: 'stu-1',
          placementId: 'plc-1',
          locationId: 'loc-1',
          date: '2026-12-11',
          status: 'Submitted',
        } as DailyJournal,
      ],
      journalReviews: [],
      teacherVisits: [],
      warnings: [],
      activityLogs: [],
      loginLogs: [],
      settings: baseSettings,
    },
  });
  assert.equal(indNotifs.find((n) => n.id === 'notif-ind-val')?.dueBadge, 'Terlewat 1 Entri');
  assert.equal(indNotifs.find((n) => n.id === 'notif-ind-jrn')?.dueBadge, 'Tenggat > 3 Hari!');

  // Super Admin with pending user >= 2 days
  const saNotifs = buildRoleNotificationItems({
    role: 'super_admin',
    userId: 'u-sa',
    today: '2026-12-15',
    data: {
      users: [
        {
          id: 'u-pending',
          name: 'Calon Siswa',
          email: 'calon@smkhits.sch.id',
          role: 'siswa',
          status: 'pending_approval',
          phone: '081',
          passwordHash: 'hash-placeholder',
          identityNumber: '20269999',
          otpVerified: true,
          createdAt: '2026-12-10T08:00:00',
        },
      ],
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
      settings: baseSettings,
    },
  });
  assert.equal(saNotifs.find((n) => n.id === 'notif-sa-users')?.dueBadge, '1 Menunggu ≥ 2 Hari');
});

test('hosting configuration files (firebase.json, vercel.json, package.json, .env.example) stay synchronized', () => {
  const root = process.cwd();
  const firebaseJson = JSON.parse(fs.readFileSync(path.join(root, 'firebase.json'), 'utf8'));
  const vercelJson = JSON.parse(fs.readFileSync(path.join(root, 'vercel.json'), 'utf8'));
  const pkgJson = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  const envExample = fs.readFileSync(path.join(root, '.env.example'), 'utf8');

  assert.equal(firebaseJson.hosting.public, 'dist');
  assert.ok(firebaseJson.hosting.ignore.includes('api/**'));
  assert.ok(firebaseJson.hosting.ignore.includes('src/**'));
  assert.ok(vercelJson.rewrites.some((r: { source: string; destination: string }) => r.source === '/api/(.*)' && r.destination === '/api'));
  assert.ok(fs.existsSync(path.join(root, 'src/vercelEntry.ts')));
  assert.equal('nodemailer' in (pkgJson.dependencies ?? {}), false);
  assert.equal(/SMTP_HOST/i.test(envExample), false);
});

test('resolveSuggestedTaskRole and normalizeEditableTaskRole prioritize schedule, placement, history and ignore holiday placeholders', () => {
  assert.equal(normalizeEditableTaskRole('-', 'Fallback Role'), 'Fallback Role');
  assert.equal(normalizeEditableTaskRole('  Banquet Staff  ', 'Fallback Role'), 'Banquet Staff');

  assert.deepEqual(
    resolveSuggestedTaskRole({
      scheduleTaskRole: '-',
      placementDivision: 'Housekeeping / Room Attendant',
      lastTaskRole: 'Front Office / Receptionist',
    }),
    { suggestedRole: 'Housekeeping / Room Attendant', source: 'placement' }
  );

  assert.deepEqual(
    resolveSuggestedTaskRole({
      scheduleTaskRole: 'F&B Service / Waiter',
      placementDivision: 'Housekeeping / Room Attendant',
      lastTaskRole: 'Front Office / Receptionist',
    }),
    { suggestedRole: 'F&B Service / Waiter', source: 'schedule' }
  );

  assert.deepEqual(
    resolveSuggestedTaskRole({
      scheduleTaskRole: null,
      placementDivision: '',
      lastTaskRole: 'Concierge & Bellboy',
    }),
    { suggestedRole: 'Concierge & Bellboy', source: 'history' }
  );
});

test('evaluateGpsCheckIn enforces 1h pre-shift check-in window and Tugas Luar activity details', () => {
  const tooEarly = evaluateGpsCheckIn({
    studentLat: -8.69,
    studentLng: 115.26,
    locationLat: -8.69,
    locationLng: 115.26,
    radiusMeters: 100,
    gpsAccuracyMeters: 10,
    maxGpsAccuracyMeters: 80,
    scheduledStartTime: '07:00',
    checkInTime: '05:45',
    lateGraceMinutes: 10,
    hasActiveSchedule: true,
    requireDynamicQr: false,
  });
  assert.equal(tooEarly.allowed, false);
  assert.match(tooEarly.rejectionReason ?? '', /1 jam/);

  const valid1hBefore = evaluateGpsCheckIn({
    studentLat: -8.69,
    studentLng: 115.26,
    locationLat: -8.69,
    locationLng: 115.26,
    radiusMeters: 100,
    gpsAccuracyMeters: 10,
    maxGpsAccuracyMeters: 80,
    scheduledStartTime: '07:00',
    checkInTime: '06:05',
    lateGraceMinutes: 10,
    hasActiveSchedule: true,
    requireDynamicQr: false,
  });
  assert.equal(valid1hBefore.allowed, true);
  assert.equal(valid1hBefore.attendanceStatus, 'Hadir');

  const tugasLuarMissingDetail = evaluateGpsCheckIn({
    studentLat: -8.75,
    studentLng: 115.20,
    locationLat: -8.69,
    locationLng: 115.26,
    radiusMeters: 100,
    gpsAccuracyMeters: 15,
    maxGpsAccuracyMeters: 80,
    scheduledStartTime: '07:00',
    checkInTime: '09:00',
    lateGraceMinutes: 10,
    hasActiveSchedule: false,
    requireDynamicQr: true,
    attendanceType: 'tugas_luar',
    externalTaskDetail: 'abc',
  });
  assert.equal(tugasLuarMissingDetail.allowed, false);

  const tugasLuarOk = evaluateGpsCheckIn({
    studentLat: -8.75,
    studentLng: 115.20,
    locationLat: -8.69,
    locationLng: 115.26,
    radiusMeters: 100,
    gpsAccuracyMeters: 15,
    maxGpsAccuracyMeters: 80,
    scheduledStartTime: '07:00',
    checkInTime: '09:00',
    lateGraceMinutes: 10,
    hasActiveSchedule: false,
    requireDynamicQr: true,
    attendanceType: 'tugas_luar',
    externalTaskDetail: 'Event banquet catering luar hotel',
  });
  assert.equal(tugasLuarOk.allowed, true);
  assert.equal(tugasLuarOk.attendanceStatus, 'Tugas Luar');
});

test('classifyMonthlyAttendanceDay classifies all 8 monthly attendance color states cleanly', () => {
  const mkRec = (patch: Partial<AttendanceRecord>): AttendanceRecord =>
    ({
      id: 'att-1',
      studentId: 'stu-1',
      placementId: 'plc-1',
      locationId: 'loc-1',
      date: '2026-12-10',
      shiftName: 'Morning',
      taskRole: 'Front Office / Receptionist',
      checkInTime: '07:00',
      checkOutTime: '15:05',
      checkInLat: -8.69,
      checkInLng: 115.26,
      checkInAccuracyMeters: 10,
      distanceMeters: 10,
      deviceInfo: 'Browser',
      qrVerified: true,
      attendanceStatus: 'Hadir',
      validationStatus: 'Valid',
      incompleteWarning: false,
      ...patch,
    } as AttendanceRecord);

  assert.equal(
    classifyMonthlyAttendanceDay({ date: '2026-12-10', attendance: mkRec({ checkOutStatus: 'Tepat Waktu' }) }).category,
    'hadir_tepat_waktu'
  );
  assert.equal(
    classifyMonthlyAttendanceDay({ date: '2026-12-10', attendance: mkRec({ attendanceStatus: 'Terlambat' }) }).category,
    'terlambat'
  );
  assert.equal(
    classifyMonthlyAttendanceDay({ date: '2026-12-10', attendance: mkRec({ checkOutTime: '13:45', checkOutStatus: 'Pulang Mendahului' }) }).category,
    'mendahului'
  );
  assert.equal(
    classifyMonthlyAttendanceDay({ date: '2026-12-10', attendance: mkRec({ checkOutTime: '16:30', checkOutStatus: 'Lembur', overtimeMinutes: 90 }) }).category,
    'lembur'
  );
  assert.equal(
    classifyMonthlyAttendanceDay({ date: '2026-12-10', attendance: mkRec({ attendanceStatus: 'Izin', checkInTime: null, checkOutTime: null }) }).category,
    'izin'
  );
  assert.equal(
    classifyMonthlyAttendanceDay({ date: '2026-12-10', attendance: mkRec({ attendanceStatus: 'Sakit', checkInTime: null, checkOutTime: null }) }).category,
    'sakit'
  );
  assert.equal(
    classifyMonthlyAttendanceDay({ date: '2026-12-10', attendance: mkRec({ attendanceStatus: 'Alpa', checkInTime: null, checkOutTime: null }) }).category,
    'alpa'
  );
  assert.equal(
    classifyMonthlyAttendanceDay({
      date: '2026-12-10',
      attendance: mkRec({ attendanceType: 'tugas_luar', attendanceStatus: 'Tugas Luar', externalTaskDetail: 'Catering event' }),
    }).category,
    'tugas_luar'
  );
});

test('v1.3 validatePracticeRadiusMeters and evaluateGpsCheckIn enforce max 250 meter attendance radius', () => {
  assert.equal(validatePracticeRadiusMeters(150).valid, true);
  assert.equal(validatePracticeRadiusMeters(250).valid, true);
  assert.equal(validatePracticeRadiusMeters(251).valid, false);
  assert.equal(validatePracticeRadiusMeters(9).valid, false);

  // Even if placement stored 400m from older data, evaluateGpsCheckIn clamps radius to 250m (~330m offset is rejected)
  const rejectedBeyond250 = evaluateGpsCheckIn({
    studentLat: -8.69,
    studentLng: 115.263,
    locationLat: -8.69,
    locationLng: 115.26,
    radiusMeters: 400,
    gpsAccuracyMeters: 10,
    maxGpsAccuracyMeters: 80,
    scheduledStartTime: '07:00',
    checkInTime: '06:55',
    lateGraceMinutes: 10,
    hasActiveSchedule: true,
    requireDynamicQr: false,
  });
  assert.equal(rejectedBeyond250.allowed, false);
  assert.ok(rejectedBeyond250.distanceMeters > 250);
});

test('evaluateStudentJournalAndLockoutState unlocks after 5 practice days, locks on transfer until previous journal submitted, and supports 3x bypass unlock', () => {
  const mkAtt = (
    date: string,
    status: AttendanceRecord['attendanceStatus'] = 'Hadir',
    locationId = 'loc-1'
  ): AttendanceRecord =>
    ({
      id: `att-${locationId}-${date}`,
      studentId: 'stu-1',
      placementId: locationId === 'loc-1' ? 'plc-1' : 'plc-2',
      locationId,
      date,
      shiftName: 'Morning',
      taskRole: 'Front Office',
      checkInTime: '07:00',
      checkOutTime: '15:00',
      checkInLat: -8.69,
      checkInLng: 115.26,
      checkInAccuracyMeters: 10,
      distanceMeters: 10,
      deviceInfo: 'Browser',
      qrVerified: true,
      attendanceStatus: status,
      validationStatus: 'Valid',
      incompleteWarning: false,
    } as AttendanceRecord);

  const locs = [
    { id: 'loc-1', name: 'Hotel Lama' },
    { id: 'loc-2', name: 'Hotel Baru' },
  ];

  // 0 practice days -> Cycle 1 not unlocked yet, target = 5
  const zeroDays = evaluateStudentJournalAndLockoutState({
    studentId: 'stu-1',
    today: '2026-12-01',
    attendanceRecords: [],
    dailyJournals: [],
    journalReviews: [],
    currentLocationId: 'loc-1',
    practiceLocations: locs,
  });
  assert.equal(zeroDays.practiceDaysCount, 0);
  assert.equal(zeroDays.unlockedCycles, 0);
  assert.equal(zeroDays.canCreateNewJournal, false);
  assert.equal(zeroDays.nextCycleTargetDays, 5);
  assert.equal(zeroDays.daysUntilNextCycle, 5);

  // 4 practice days -> Cycle 1 NOT unlocked yet (needs 5th practice day)
  const fourDays = evaluateStudentJournalAndLockoutState({
    studentId: 'stu-1',
    today: '2026-12-04',
    attendanceRecords: [
      mkAtt('2026-12-01'),
      mkAtt('2026-12-02'),
      mkAtt('2026-12-03', 'Terlambat'),
      mkAtt('2026-12-04', 'Tugas Luar'),
    ],
    dailyJournals: [],
    journalReviews: [],
    currentLocationId: 'loc-1',
    practiceLocations: locs,
  });
  assert.equal(fourDays.practiceDaysCount, 4);
  assert.equal(fourDays.unlockedCycles, 0);
  assert.equal(fourDays.canCreateNewJournal, false);
  assert.equal(fourDays.nextCycleTargetDays, 5);
  assert.equal(fourDays.daysUntilNextCycle, 1);

  // 5th qualifying attendance -> Cycle 1 unlocks!
  const fiveDays = [1, 2, 3, 4, 5].map((d) => mkAtt(`2026-12-0${d}`));
  const fifthDay = evaluateStudentJournalAndLockoutState({
    studentId: 'stu-1',
    today: '2026-12-05',
    attendanceRecords: fiveDays,
    dailyJournals: [],
    journalReviews: [],
    currentLocationId: 'loc-1',
    practiceLocations: locs,
  });
  assert.equal(fifthDay.practiceDaysCount, 5);
  assert.equal(fifthDay.unlockedCycles, 1);
  assert.equal(fifthDay.canCreateNewJournal, true);
  assert.equal(fifthDay.attendanceLocked, false);

  // Submitted Cycle 1 + 9 practice days -> waiting until day 10 for Cycle 2
  const nineDays = Array.from({ length: 9 }, (_, i) =>
    mkAtt(`2026-12-${String(i + 1).padStart(2, '0')}`)
  );
  const nineDaysWithOneJournal = evaluateStudentJournalAndLockoutState({
    studentId: 'stu-1',
    today: '2026-12-09',
    attendanceRecords: nineDays,
    dailyJournals: [
      {
        id: 'jrn-c1',
        studentId: 'stu-1',
        placementId: 'plc-1',
        locationId: 'loc-1',
        date: '2026-12-05',
        periodStartDate: '2026-12-01',
        periodEndDate: '2026-12-05',
        status: 'Reviewed by Admin',
      } as DailyJournal,
    ],
    journalReviews: [
      {
        id: 'rev-c1',
        journalId: 'jrn-c1',
        reviewerUserId: 'usr-ind',
        reviewerName: 'Mentor',
        reviewerRole: 'admin_industri',
        comment: 'Ok',
        starRating: 5,
        verdict: 'Reviewed',
        createdAt: '2026-12-06T10:00:00',
      },
    ],
    currentLocationId: 'loc-1',
    practiceLocations: locs,
  });
  assert.equal(nineDaysWithOneJournal.unlockedCycles, 1);
  assert.equal(nineDaysWithOneJournal.canCreateNewJournal, false);
  assert.equal(nineDaysWithOneJournal.nextCycleTargetDays, 10);
  assert.equal(nineDaysWithOneJournal.daysUntilNextCycle, 1);

  // 10th practice day with Cycle 1 submitted -> Cycle 2 unlocks automatically!
  const tenDays = Array.from({ length: 10 }, (_, i) =>
    mkAtt(`2026-12-${String(i + 1).padStart(2, '0')}`)
  );
  const tenthDay = evaluateStudentJournalAndLockoutState({
    studentId: 'stu-1',
    today: '2026-12-10',
    attendanceRecords: tenDays,
    dailyJournals: [
      {
        id: 'jrn-c1',
        studentId: 'stu-1',
        placementId: 'plc-1',
        locationId: 'loc-1',
        date: '2026-12-05',
        status: 'Reviewed by Admin',
      } as DailyJournal,
    ],
    journalReviews: [],
    currentLocationId: 'loc-1',
    practiceLocations: locs,
  });
  assert.equal(tenthDay.unlockedCycles, 2);
  assert.equal(tenthDay.canCreateNewJournal, true);

  // Transfer before finishing 5-day cycle: 3 days at loc-1, moved to loc-2, 0 journals at loc-1 -> locked & routed to loc-1!
  const transferLocked = evaluateStudentJournalAndLockoutState({
    studentId: 'stu-1',
    today: '2026-12-04',
    attendanceRecords: [
      mkAtt('2026-12-01', 'Hadir', 'loc-1'),
      mkAtt('2026-12-02', 'Hadir', 'loc-1'),
      mkAtt('2026-12-03', 'Hadir', 'loc-1'),
    ],
    dailyJournals: [],
    journalReviews: [],
    currentLocationId: 'loc-2',
    practiceLocations: locs,
  });
  assert.equal(transferLocked.previousLocationJournalPending, true);
  assert.equal(transferLocked.previousLocationId, 'loc-1');
  assert.equal(transferLocked.previousLocationName, 'Hotel Lama');
  assert.equal(transferLocked.previousLocationUnloggedDays, 3);
  assert.equal(transferLocked.requiredJournalLocationId, 'loc-1');
  assert.equal(transferLocked.canCreateNewJournal, true);
  assert.equal(transferLocked.attendanceLocked, true);

  // Once closing journal for loc-1 is submitted -> unlocked at loc-2!
  const transferUnlocked = evaluateStudentJournalAndLockoutState({
    studentId: 'stu-1',
    today: '2026-12-04',
    attendanceRecords: [
      mkAtt('2026-12-01', 'Hadir', 'loc-1'),
      mkAtt('2026-12-02', 'Hadir', 'loc-1'),
      mkAtt('2026-12-03', 'Hadir', 'loc-1'),
    ],
    dailyJournals: [
      {
        id: 'jrn-closing',
        studentId: 'stu-1',
        placementId: 'plc-1',
        locationId: 'loc-1',
        date: '2026-12-03',
        status: 'Submitted',
      } as DailyJournal,
    ],
    journalReviews: [],
    currentLocationId: 'loc-2',
    practiceLocations: locs,
  });
  assert.equal(transferUnlocked.previousLocationJournalPending, false);
  assert.equal(transferUnlocked.attendanceLocked, false);
  assert.equal(transferUnlocked.requiredJournalLocationId, 'loc-2');

  // > 3 days missing Cycle 1 journal (5th day was 2026-12-05, today 2026-12-09 = 4 days overdue) -> locked, unless unlocked by Admin/Guru (max 3x)
  const firstOverdue = evaluateStudentJournalAndLockoutState({
    studentId: 'stu-1',
    today: '2026-12-09',
    attendanceRecords: fiveDays,
    dailyJournals: [],
    journalReviews: [],
    currentLocationId: 'loc-1',
    practiceLocations: locs,
  });
  assert.equal(firstOverdue.overdueMissingJournal, true);
  assert.equal(firstOverdue.overdueMissingJournalDueDate, '2026-12-05');
  assert.equal(firstOverdue.rawAttendanceLocked, true);
  assert.equal(firstOverdue.attendanceLocked, true);
  assert.equal(firstOverdue.remainingUnlockChances, MAX_JOURNAL_UNLOCK_COUNT);

  const unlockedToday = evaluateStudentJournalAndLockoutState({
    studentId: 'stu-1',
    today: '2026-12-09',
    attendanceRecords: fiveDays,
    dailyJournals: [],
    journalReviews: [],
    currentLocationId: 'loc-1',
    practiceLocations: locs,
    student: {
      journalUnlockCount: 2,
      journalLockBypassDate: '2026-12-09',
      lastJournalUnlockBy: 'Pak Budi (Admin)',
    },
  });
  assert.equal(unlockedToday.rawAttendanceLocked, true);
  assert.equal(unlockedToday.isUnlockedToday, true);
  assert.equal(unlockedToday.attendanceLocked, false);
  assert.equal(unlockedToday.remainingUnlockChances, 1);

  // Submitted journal unvalidated by Admin > 3 days -> warning only, student stays unlocked
  const unvalidatedOverdue = evaluateStudentJournalAndLockoutState({
    studentId: 'stu-1',
    today: '2026-12-10',
    attendanceRecords: fiveDays,
    dailyJournals: [
      {
        id: 'jrn-1',
        studentId: 'stu-1',
        placementId: 'plc-1',
        locationId: 'loc-1',
        date: '2026-12-05',
        status: 'Submitted',
      } as DailyJournal,
    ],
    journalReviews: [],
    currentLocationId: 'loc-1',
    practiceLocations: locs,
  });
  assert.equal(unvalidatedOverdue.overdueUnvalidatedByAdmin, true);
  assert.equal(unvalidatedOverdue.attendanceLocked, false);
  assert.ok(unvalidatedOverdue.supervisorDelayWarnings.some((w) => w.includes('Admin Tempat Praktik')));

  // 20 practice days with 4 Admin-validated journals awaiting Guru (> 3 delayed) -> warning only, student stays unlocked
  const manyAtts = Array.from({ length: 20 }, (_, i) =>
    mkAtt(`2026-12-${String(i + 1).padStart(2, '0')}`)
  );
  const fourJournals: DailyJournal[] = [1, 2, 3, 4].map(
    (n) =>
      ({
        id: `j-${n}`,
        studentId: 'stu-1',
        placementId: 'plc-1',
        locationId: 'loc-1',
        date: `2026-12-${String(n * 5).padStart(2, '0')}`,
        status: 'Reviewed by Admin',
      } as DailyJournal)
  );
  const fourReviews: JournalReview[] = [1, 2, 3, 4].map((n) => ({
    id: `rev-${n}`,
    journalId: `j-${n}`,
    reviewerUserId: 'usr-ind-1',
    reviewerName: 'Mentor',
    reviewerRole: 'admin_industri',
    comment: 'Ok',
    starRating: 5,
    verdict: 'Reviewed',
    createdAt: '2026-12-20T10:00:00',
  }));
  const guruDelayLocked = evaluateStudentJournalAndLockoutState({
    studentId: 'stu-1',
    today: '2026-12-20',
    attendanceRecords: manyAtts,
    dailyJournals: fourJournals,
    journalReviews: fourReviews,
    currentLocationId: 'loc-1',
    practiceLocations: locs,
  });
  assert.equal(guruDelayLocked.pendingTeacherJournalCount, 4);
  assert.equal(guruDelayLocked.exceededTeacherValidationDelay, true);
  assert.equal(guruDelayLocked.attendanceLocked, false);
  assert.ok(guruDelayLocked.supervisorDelayWarnings.some((w) => w.includes('Guru Pembimbing')));

  assert.equal(hasAdminValidatedJournal(fourJournals[0], fourReviews), true);
  assert.equal(hasTeacherValidatedJournal(fourJournals[0], fourReviews), false);

  // Edit history map & formatter check
  const editMap = buildRecordEditHistoryMap(
    [
      {
        id: 'log-1',
        timestamp: '2026-12-10T09:15:00Z',
        userId: 'usr-ind-1',
        userName: 'Pak Budi',
        userRole: 'admin_industri',
        module: 'Absensi',
        action: 'Koreksi Absensi',
        recordId: 'att-loc-1-2026-12-01',
        beforeData: 'Alpa',
        afterData: 'Hadir',
        reason: 'Kendala jaringan di lokasi',
        ipAddress: '127.0.0.1',
        device: 'Browser',
        result: 'Berhasil',
        isFlagged: true,
      },
      {
        id: 'log-ignore',
        timestamp: '2026-12-10T08:00:00Z',
        userId: 'usr-stu-1',
        userName: 'Sistem',
        userRole: 'siswa',
        module: 'Absensi',
        action: 'Check-in',
        recordId: 'att-loc-1-2026-12-01',
        beforeData: '',
        afterData: 'Hadir',
        reason: '',
        ipAddress: '127.0.0.1',
        device: 'Browser',
        result: 'Berhasil',
        isFlagged: false,
      },
    ],
    ['Absensi', 'Validasi']
  );
  assert.equal(editMap.get('att-loc-1-2026-12-01')?.length, 1);
  const text = formatRecordEditHistoryText(editMap.get('att-loc-1-2026-12-01'));
  assert.match(text, /Asli \[Alpa\] → Baru \[Hadir\]/);
  assert.match(text, /Alasan: Kendala jaringan di lokasi/);
  assert.equal(formatRecordEditHistoryText([]), 'Data asli (belum pernah diubah)');
});

test('v1.3 buildTeacherVisitObservationRoster and validateVisitAttachmentDataUrl work cleanly', () => {
  const roster = buildTeacherVisitObservationRoster({
    locationId: 'loc-1',
    students: [
      { id: 'stu-1', userId: 'u1', nis: '101', name: 'Bima', className: 'XII A', major: 'HITS', teacherId: 't1' },
      { id: 'stu-2', userId: 'u2', nis: '102', name: 'Ayu', className: 'XII A', major: 'HITS', teacherId: 't2' },
    ],
    placements: [
      {
        id: 'plc-1',
        studentId: 'stu-1',
        locationId: 'loc-1',
        practiceAdminId: 'adm-1',
        teacherId: 't1',
        startDate: '2026-12-01',
        endDate: '2027-02-28',
        practiceDays: [1, 2, 3, 4, 5],
        shiftName: 'Morning',
        checkInStart: '07:00',
        checkOutEnd: '15:00',
        radiusMeters: 150,
        assignedDivision: 'Kitchen',
        status: 'Aktif',
      },
      {
        id: 'plc-2',
        studentId: 'stu-2',
        locationId: 'loc-2',
        practiceAdminId: 'adm-2',
        teacherId: 't2',
        startDate: '2026-12-01',
        endDate: '2027-02-28',
        practiceDays: [1, 2, 3, 4, 5],
        shiftName: 'Morning',
        checkInStart: '07:00',
        checkOutEnd: '15:00',
        radiusMeters: 150,
        status: 'Aktif',
      },
    ],
    attendanceRecords: [
      {
        id: 'att-1',
        studentId: 'stu-1',
        placementId: 'plc-1',
        locationId: 'loc-1',
        date: '2026-12-15',
        taskRole: 'Pastry Commis',
        checkInTime: '06:58',
      } as AttendanceRecord,
    ],
  });

  assert.equal(roster.length, 1);
  assert.equal(roster[0].studentName, 'Bima');
  assert.equal(roster[0].lastAttendancePosition, 'Pastry Commis');
  assert.equal(roster[0].lastAttendanceDate, '2026-12-15');
  assert.equal(roster[0].disciplineScore, 4);

  assert.equal(validateVisitAttachmentDataUrl('data:image/png;base64,iVBORw0KGgo=').valid, true);
  assert.equal(validateVisitAttachmentDataUrl('data:application/pdf;base64,JVBERi0xLjQ=').valid, true);
  assert.equal(validateVisitAttachmentDataUrl('data:text/html;base64,PHNjcmlwdD4=').valid, false);
  assert.equal(validateVisitAttachmentDataUrl('javascript:alert(1)').valid, false);
});

test('Batch A/B enforces 06:00-24:00 daily window and past missing check-out auto-Alpa status', () => {
  assert.equal(DAILY_ATTENDANCE_MIN_MINUTES, 360);
  assert.equal(DAILY_ATTENDANCE_MAX_MINUTES, 1440);
  assert.equal(evaluateDailyAttendanceTimeWindow('05:59').valid, false);
  assert.equal(evaluateDailyAttendanceTimeWindow('06:00').valid, true);
  assert.equal(evaluateDailyAttendanceTimeWindow('24:00').valid, true);
  assert.equal(evaluateDailyAttendanceTimeWindow('01:00').valid, false);

  const tugasLuarBefore6 = evaluateGpsCheckIn({
    studentLat: -8.69,
    studentLng: 115.26,
    locationLat: -8.69,
    locationLng: 115.26,
    radiusMeters: 100,
    gpsAccuracyMeters: 10,
    maxGpsAccuracyMeters: 80,
    scheduledStartTime: '07:00',
    checkInTime: '05:30',
    lateGraceMinutes: 10,
    hasActiveSchedule: false,
    requireDynamicQr: false,
    attendanceType: 'tugas_luar',
    externalTaskDetail: 'Banquet setup luar kota',
  });
  assert.equal(tugasLuarBefore6.allowed, false);
  assert.match(tugasLuarBefore6.rejectionReason ?? '', /06:00/);

  const pastNoCheckout = {
    id: 'att-miss',
    studentId: 'stu-1',
    placementId: 'plc-1',
    locationId: 'loc-1',
    date: '2026-12-10',
    shiftName: 'Morning',
    taskRole: 'Front Office',
    checkInTime: '06:55',
    checkOutTime: null,
    attendanceStatus: 'Hadir',
    validationStatus: 'Menunggu validasi',
    incompleteWarning: true,
  } as AttendanceRecord;

  assert.equal(getEffectiveAttendanceStatus(pastNoCheckout, '2026-12-10'), 'Hadir');
  assert.equal(getEffectiveAttendanceStatus(pastNoCheckout, '2026-12-11'), 'Alpa');

  const summary = calculateAttendanceSummary([pastNoCheckout], {
    countLateAsPresent: true,
    excludeExcusedFromDenominator: false,
    referenceDate: '2026-12-11',
  });
  assert.equal(summary.alpa, 1);
  assert.equal(summary.hadir, 0);

  const calDay = classifyMonthlyAttendanceDay({
    date: '2026-12-10',
    attendance: pastNoCheckout,
    referenceDate: '2026-12-11',
  });
  assert.equal(calDay.category, 'alpa');
});

test('Batch A/B builds named supervisor reminders, 5-day date bounds, and public location showcase items', () => {
  assert.equal(addDaysIso('2026-12-01', 4), '2026-12-05');

  const rem = buildNamedSupervisorReminder({
    actionLabel: 'mengisi jurnal periode 5 hari',
    studentName: 'Raka Pratama',
    adminName: 'Budi Santoso',
    teacherName: 'I Wayan Sumarta',
  });
  assert.match(rem.message, /Budi Santoso/);
  assert.match(rem.message, /I Wayan Sumarta/);

  const highlights = computePublicMonthlyHighlights({
    students: [],
    locations: [
      {
        id: 'loc-1',
        name: 'Hotel Maya Sanur',
        industrySector: 'Resort',
        address: 'Jl. Danau Tamblingan',
        latitude: -8.69,
        longitude: 115.26,
        radiusMeters: 150,
        dynamicQrCode: 'QR-1',
        qrUpdatedAt: '2026-12-01',
        googleViewUrl: 'https://maps.google.com/?q=Maya+Sanur',
        googleRating: 4.9,
        googleReviewCount: 2100,
        googleReviewSummary: 'Pelayanan prima.',
      },
    ],
    practiceAdmins: [
      { id: 'adm-1', userId: 'u-adm', locationId: 'loc-1', name: 'Budi Santoso', position: 'HR Manager' },
    ],
    placements: [],
    journals: [],
    journalReviews: [],
    attendance: [],
    validations: [],
  });
  assert.equal(highlights.locations.length, 1);
  assert.equal(highlights.locations[0].googleRating, 4.9);
  assert.equal(highlights.locations[0].admins[0].name, 'Budi Santoso');
});

test('validatePublicAttachmentLink and evaluateLeaveOrSickRequest accept Google Drive / social media HTTPS links', () => {
  const driveOk = validatePublicAttachmentLink('https://drive.google.com/file/d/abc123/view?usp=sharing');
  assert.equal(driveOk.valid, true);
  assert.equal(driveOk.normalized, 'https://drive.google.com/file/d/abc123/view?usp=sharing');

  const igOk = validatePublicAttachmentLink('https://www.instagram.com/p/C9xyz123/');
  assert.equal(igOk.valid, true);
  assert.equal(igOk.normalized, 'https://www.instagram.com/p/C9xyz123/');

  const badJs = validatePublicAttachmentLink('javascript:alert(1)');
  assert.equal(badJs.valid, false);

  const leaveWithLink = evaluateLeaveOrSickRequest({
    kind: 'sakit',
    targetDate: '2026-12-18',
    submittedDate: '2026-12-18',
    attachmentName: '',
    attachmentUrl: 'https://drive.google.com/file/d/surat-dokter-xyz/view',
    reason: 'Surat keterangan dokter puskesmas',
  });
  assert.equal(leaveWithLink.valid, true);
  assert.equal(
    leaveWithLink.normalizedUrl,
    'https://drive.google.com/file/d/surat-dokter-xyz/view'
  );
  assert.equal(leaveWithLink.resolvedAttachmentName, 'Lampiran Google Drive');
});

test('NIK unique key helpers normalize/validate 16-digit NIK and block duplicate NIS/NIK in bulk CSV', () => {
  assert.equal(normalizeStudentNik('5108 0101-0108 0001'), '5108010101080001');
  assert.equal(normalizeStudentNik('   '), '');

  assert.deepEqual(validateStudentNik('5108010101080001', { required: true }), {
    valid: true,
    normalized: '5108010101080001',
    error: null,
  });
  assert.deepEqual(validateStudentNik('', { required: false }), {
    valid: true,
    normalized: null,
    error: null,
  });
  assert.equal(validateStudentNik('', { required: true }).valid, false);
  assert.equal(validateStudentNik('51080101', { required: false }).valid, false);
  assert.equal(validateStudentNik('510801010108000A', { required: false }).valid, false);

  assert.equal(
    validateRegistrationFields({
      name: 'Kadek Test',
      email: 'kadek@smkhits.sch.id',
      phone: '081234567890',
      password: 'HitsStrong2026',
      identityNumber: '20261234',
      className: 'XI',
      major: 'P2',
      role: 'siswa',
    }),
    null
  );
  // Missing NIS for siswa must be rejected
  assert.ok(
    validateRegistrationFields({
      name: 'Kadek Test',
      email: 'kadek@smkhits.sch.id',
      phone: '081234567890',
      password: 'HitsStrong2026',
      identityNumber: '',
      className: 'XI',
      major: 'P2',
      role: 'siswa',
    }) !== null
  );

  const csvDup = [
    'Role,Nama,Email,Identitas,Telepon,Kelas/Bidang/Lokasi,Password,NIK',
    'siswa,Siswa Satu,s1@smkhits.sch.id,20261001,08123456001,XI Perhotelan 1,,5108010101080011',
    'siswa,Siswa Dua,s2@smkhits.sch.id,20261002,08123456002,XI Perhotelan 1,,5108010101080011',
    'siswa,Siswa Tiga,s3@smkhits.sch.id,20261001,08123456003,XI Perhotelan 1,,5108010101080013',
  ].join('\n');
  const parsed = parseBulkUsersCsv(csvDup, DEFAULT_TEMP_PASSWORD);
  assert.equal(parsed.validRows.length, 1);
  assert.equal(parsed.validRows[0].nik, '5108010101080011');
  assert.equal(parsed.errors.length, 2);
});

test('matchesStudentSearchQuery searches across name, NIK, NIS, class, location, and teacher', () => {
  const student = {
    name: 'Raka Pratama',
    nis: '20241001',
    nik: '5108010101080099',
    className: 'XII Perhotelan HITS 1',
    major: 'Perhotelan (Program HITS)',
  };
  const extras = {
    email: 'raka@smkhits.sch.id',
    locationName: 'Hotel Maya Sanur',
    teacherName: 'I Wayan Sumarta',
  };
  assert.equal(matchesStudentSearchQuery(student, 'raka', extras), true);
  assert.equal(matchesStudentSearchQuery(student, '5108 0101 0108 0099', extras), true);
  assert.equal(matchesStudentSearchQuery(student, '20241001', extras), true);
  assert.equal(matchesStudentSearchQuery(student, 'maya sanur', extras), true);
  assert.equal(matchesStudentSearchQuery(student, 'sumarta', extras), true);
  assert.equal(matchesStudentSearchQuery(student, 'padma', extras), false);
  assert.equal(matchesStudentSearchQuery(student, '', extras), true);
});

test('v1.4 late check-in allows 09:30 and 11:00 for 08:00 shift and normalizes HH:mm inputs', () => {
  assert.equal(normalizeHHmmInput('8:5'), '08:05');
  assert.equal(normalizeHHmmInput('09.30'), '09:30');
  assert.equal(normalizeHHmmInput('11:00:45'), '11:00');

  // Late check-in at 09:30 for 08:00 shift must succeed with status Terlambat
  const late0930 = evaluateGpsCheckIn({
    studentLat: -8.69,
    studentLng: 115.26,
    locationLat: -8.69,
    locationLng: 115.26,
    radiusMeters: 150,
    gpsAccuracyMeters: 15,
    maxGpsAccuracyMeters: 80,
    scheduledStartTime: '8:00',
    checkInTime: '9:30',
    lateGraceMinutes: 10,
    hasActiveSchedule: true,
    requireDynamicQr: false,
  });
  assert.equal(late0930.allowed, true);
  assert.equal(late0930.attendanceStatus, 'Terlambat');

  // Exact +3h boundary 11:00 must succeed with status Terlambat
  const late1100 = evaluateGpsCheckIn({
    studentLat: -8.69,
    studentLng: 115.26,
    locationLat: -8.69,
    locationLng: 115.26,
    radiusMeters: 150,
    gpsAccuracyMeters: 15,
    maxGpsAccuracyMeters: 80,
    scheduledStartTime: '08:00',
    checkInTime: '11:00',
    lateGraceMinutes: 10,
    hasActiveSchedule: true,
    requireDynamicQr: false,
  });
  assert.equal(late1100.allowed, true);
  assert.equal(late1100.attendanceStatus, 'Terlambat');

  // Before daily window (01:30 WITA) must fail and include WITA time
  const early0130 = evaluateGpsCheckIn({
    studentLat: -8.69,
    studentLng: 115.26,
    locationLat: -8.69,
    locationLng: 115.26,
    radiusMeters: 150,
    gpsAccuracyMeters: 15,
    maxGpsAccuracyMeters: 80,
    scheduledStartTime: '08:00',
    checkInTime: '01:30',
    lateGraceMinutes: 10,
    hasActiveSchedule: true,
    requireDynamicQr: false,
  });
  assert.equal(early0130.allowed, false);
  assert.match(early0130.rejectionReason ?? '', /WITA/);
  assert.match(early0130.rejectionReason ?? '', /01:30/);
});

test('v1.4 matrix Excel parser handles title rows, Tgl headers, numeric NIS, short codes, and duplicates', () => {
  const rows = [
    ['JADWAL SHIFT BULANAN HOTEL MAYA SANUR - DESEMBER 2026'],
    ['NIS', 'Nama Siswa', 'Tgl 1', '2.0', '03/12/2026', '4', '5', '6', '7'],
    ['20241001.0', 'Raka Pratama', 'P', 'M', 'S', 'L', '1', '2', '3'],
    // Duplicate row for same student later in sheet — last value wins cleanly
    ['20241001', 'Raka Pratama', '1', '', '', '4', '', '', ''],
    ['Keterangan: 1=Pagi, 2=Middle, 3=Siang, 4=Libur'],
  ];

  assert.equal(isMatrixScheduleRows(rows), true);

  const parsed = parseMatrixMonthlyScheduleRows({
    rows,
    yearMonth: '2026-12',
    students: [
      {
        id: 'stu-1',
        userId: 'u-1',
        nis: '20241001',
        name: 'Raka Pratama',
        className: 'XII HITS 1',
        major: 'Perhotelan',
        teacherId: 'tch-1',
      },
    ],
    placements: [
      {
        id: 'plc-1',
        studentId: 'stu-1',
        locationId: 'loc-1',
        practiceAdminId: 'adm-1',
        teacherId: 'tch-1',
        startDate: '2026-12-01',
        endDate: '2026-12-31',
        practiceDays: [1, 2, 3, 4, 5, 6, 7],
        shiftName: 'Shift 1 (Pagi)',
        checkInStart: '07:00',
        checkOutEnd: '15:00',
        radiusMeters: 150,
        status: 'Aktif',
      },
    ],
    locationShifts: [
      { id: 'sh-1', locationId: 'loc-1', shiftName: 'Shift Pagi', startTime: '07:30', endTime: '15:30' },
      { id: 'sh-2', locationId: 'loc-1', shiftName: 'Middle Shift', startTime: '10:00', endTime: '18:00' },
      { id: 'sh-3', locationId: 'loc-1', shiftName: 'Shift Siang', startTime: '14:00', endTime: '22:00' },
    ],
  });

  assert.equal(parsed.errors.length, 0);
  // Deduplicated to 7 days for stu-1 (2026-12-01..07)
  assert.equal(parsed.validRows.length, 7);
  const byDate = new Map(parsed.validRows.map((r) => [r.date, r]));
  assert.equal(byDate.get('2026-12-01')?.startTime, '07:30');
  assert.equal(byDate.get('2026-12-02')?.startTime, '10:00');
  assert.equal(byDate.get('2026-12-03')?.startTime, '14:00');
  assert.equal(byDate.get('2026-12-04')?.isHoliday, true);
  assert.equal(byDate.get('2026-12-05')?.startTime, '07:30');
  assert.equal(byDate.get('2026-12-06')?.startTime, '10:00');
  assert.equal(byDate.get('2026-12-07')?.startTime, '14:00');
});

test('sequential adminhits key codes, student class/major validation, and blank admin_industri registration', () => {
  assert.equal(formatAdminKeyCode(1), 'adminhits0001');
  assert.equal(formatAdminKeyCode(42), 'adminhits0042');
  assert.equal(isCanonicalAdminKeyCode('adminhits0001'), true);
  assert.equal(isCanonicalAdminKeyCode('ADMINHITS0012'), true);
  assert.equal(isCanonicalAdminKeyCode('ADM-001'), false);
  assert.equal(getNextAdminKeyCode([]), 'adminhits0001');
  assert.equal(
    getNextAdminKeyCode(['adminhits0001', 'ADM-OLD', 'adminhits0004', null]),
    'adminhits0005'
  );

  assert.deepEqual([...STUDENT_CLASS_LEVELS], ['X', 'XI', 'XII']);
  assert.deepEqual([...STUDENT_MAJOR_GROUPS], ['P1', 'P2', 'P3', 'P4', 'P5', 'P6', 'P7', 'P8']);
  assert.equal(formatStudentClassAndMajor('XII', 'P4'), 'XII P4');
  assert.equal(formatStudentClassAndMajor('X', null), 'X');

  // Invalid class/major rejected for siswa
  assert.ok(
    validateRegistrationFields({
      name: 'Siswa Salah Kelas',
      email: 'salah@smkhits.sch.id',
      phone: '081234567890',
      password: 'HitsStrong2026',
      identityNumber: '20269991',
      className: 'XIII',
      major: 'P2',
      role: 'siswa',
    }) !== null
  );
  assert.ok(
    validateRegistrationFields({
      name: 'Siswa Salah Jurusan',
      email: 'salah2@smkhits.sch.id',
      phone: '081234567890',
      password: 'HitsStrong2026',
      identityNumber: '20269992',
      className: 'XII',
      major: 'P9',
      role: 'siswa',
    }) !== null
  );

  // admin_industri allows blank identityNumber (auto-assigned as adminhitsXXXX on server)
  assert.equal(
    validateRegistrationFields({
      name: 'Admin Hotel Baru',
      email: 'hr@hotelbaru.com',
      phone: '081234567890',
      password: 'HitsStrong2026',
      identityNumber: '',
      role: 'admin_industri',
    }),
    null
  );

  const csvWithAdmin = [
    'Role,Nama,Email,Identitas,Telepon,Kelas/Bidang/Lokasi,Password',
    'admin_industri,Mentor Baru,mentor@hotel.com,,081234567800,Hotel Maya Sanur,',
  ].join('\n');
  const parsedAdmin = parseBulkUsersCsv(csvWithAdmin, DEFAULT_TEMP_PASSWORD);
  assert.equal(parsedAdmin.errors.length, 0);
  assert.equal(parsedAdmin.validRows.length, 1);
  assert.equal(parsedAdmin.validRows[0].role, 'admin_industri');
});

test('generateDefaultPlacementSchedules assigns location shift Mon-Sat and Libur on Sunday', () => {
  // 2026-12-21 is Monday, 2026-12-27 is Sunday
  const drafts = generateDefaultPlacementSchedules({
    startDate: '2026-12-21',
    endDate: '2026-12-27',
    shiftName: 'Shift Pagi',
    startTime: '08:00',
    endTime: '16:00',
  });
  assert.equal(drafts.length, 7);
  for (let i = 0; i < 6; i++) {
    assert.equal(drafts[i].isHoliday, false);
    assert.equal(drafts[i].shiftName, 'Shift Pagi');
    assert.equal(drafts[i].startTime, '08:00');
    assert.equal(drafts[i].endTime, '16:00');
  }
  assert.equal(drafts[6].date, '2026-12-27');
  assert.equal(drafts[6].isHoliday, true);
  assert.equal(drafts[6].shiftName, 'Libur / Off Duty');
  assert.equal(drafts[6].startTime, '00:00');
  assert.equal(drafts[6].endTime, '00:00');

  assert.deepEqual(
    generateDefaultPlacementSchedules({
      startDate: '2026-12-28',
      endDate: '2026-12-21',
      shiftName: 'Shift Pagi',
      startTime: '08:00',
      endTime: '16:00',
    }),
    []
  );
});

test('compareTableValues sorts strings, numbers, and keeps empty values at the end', () => {
  assert.deepEqual(
    ['Putu', 'Ayu', '', 'Kadek', null].sort((a, b) => compareTableValues(a, b, 'asc')),
    ['Ayu', 'Kadek', 'Putu', '', null]
  );
  assert.deepEqual(
    ['Putu', 'Ayu', '', 'Kadek', undefined].sort((a, b) => compareTableValues(a, b, 'desc')),
    ['Putu', 'Kadek', 'Ayu', '', undefined]
  );
  assert.deepEqual(
    [10, 2, 100, 1].sort((a, b) => compareTableValues(a, b, 'asc')),
    [1, 2, 10, 100]
  );
  assert.deepEqual(
    [10, 2, 100, 1].sort((a, b) => compareTableValues(a, b, 'desc')),
    [100, 10, 2, 1]
  );
});

test('Tugas Luar works as GPS-error/offline fallback with mandatory selfie and distance-to-center measurement', () => {
  const validSelfie = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/';
  assert.equal(sanitizeSelfieProofDataUrl(validSelfie).valid, true);
  assert.equal(sanitizeSelfieProofDataUrl('javascript:alert(1)').valid, false);
  assert.equal(sanitizeSelfieProofDataUrl('https://evil.example/x.jpg').valid, false);

  const base = {
    locationLat: -8.69,
    locationLng: 115.26,
    radiusMeters: 150,
    gpsAccuracyMeters: 15,
    maxGpsAccuracyMeters: 80,
    scheduledStartTime: '08:00',
    checkInTime: '08:05',
    lateGraceMinutes: 10,
    hasActiveSchedule: true,
    requireDynamicQr: true,
    expectedQrCode: 'QR1',
  };

  // Praktek di tempat without GPS -> rejected with suggestion to use Tugas Luar
  const inPlaceNoGps = evaluateGpsCheckIn({
    ...base,
    studentLat: null,
    studentLng: null,
    attendanceType: 'praktek_ditempat',
  });
  assert.equal(inPlaceNoGps.allowed, false);
  assert.equal(inPlaceNoGps.distanceMeasured, false);
  assert.match(inPlaceNoGps.rejectionReason ?? '', /Tugas Luar/i);

  // Tugas Luar with GPS outside radius -> allowed & distance measured to center
  const tlWithGps = evaluateGpsCheckIn({
    ...base,
    studentLat: -8.70,
    studentLng: 115.26,
    attendanceType: 'tugas_luar',
    externalTaskDetail: 'Banquet event di luar hotel',
  });
  assert.equal(tlWithGps.allowed, true);
  assert.equal(tlWithGps.distanceMeasured, true);
  assert.ok(tlWithGps.distanceMeters > 500);
  assert.equal(tlWithGps.attendanceStatus, 'Tugas Luar');

  // Tugas Luar without GPS and without selfie -> rejected
  const tlNoGpsNoSelfie = evaluateGpsCheckIn({
    ...base,
    studentLat: null,
    studentLng: null,
    attendanceType: 'tugas_luar',
    externalTaskDetail: 'GPS error di basement hotel',
    gpsErrorFallback: true,
  });
  assert.equal(tlNoGpsNoSelfie.allowed, false);
  assert.match(tlNoGpsNoSelfie.rejectionReason ?? '', /foto selfie/i);

  // Tugas Luar offline without selfie (even if GPS exists) -> rejected
  const tlOfflineNoSelfie = evaluateGpsCheckIn({
    ...base,
    studentLat: -8.6905,
    studentLng: 115.26,
    attendanceType: 'tugas_luar',
    externalTaskDetail: 'Sinyal internet offline di area dapur',
    isOfflineFallback: true,
  });
  assert.equal(tlOfflineNoSelfie.allowed, false);
  assert.match(tlOfflineNoSelfie.rejectionReason ?? '', /foto selfie/i);

  // Tugas Luar offline + no GPS + selfie + detail -> allowed with warnings
  const tlOfflineWithSelfie = evaluateGpsCheckIn({
    ...base,
    studentLat: null,
    studentLng: null,
    attendanceType: 'tugas_luar',
    externalTaskDetail: 'Offline dan GPS error di area basement',
    isOfflineFallback: true,
    gpsErrorFallback: true,
    photoProofName: 'selfie-siswa.jpg',
    photoProofUrl: validSelfie,
  });
  assert.equal(tlOfflineWithSelfie.allowed, true);
  assert.equal(tlOfflineWithSelfie.distanceMeasured, false);
  assert.equal(tlOfflineWithSelfie.attendanceStatus, 'Tugas Luar');
  assert.ok(tlOfflineWithSelfie.warnings.length >= 1);

  // Tugas Luar offline + GPS + selfie + detail -> allowed AND distance measured to center
  const tlOfflineWithGpsAndSelfie = evaluateGpsCheckIn({
    ...base,
    studentLat: -8.692,
    studentLng: 115.26,
    attendanceType: 'tugas_luar',
    externalTaskDetail: 'Offline saat tugas luar catering',
    isOfflineFallback: true,
    photoProofName: 'selfie-offline.jpg',
    photoProofUrl: validSelfie,
  });
  assert.equal(tlOfflineWithGpsAndSelfie.allowed, true);
  assert.equal(tlOfflineWithGpsAndSelfie.distanceMeasured, true);
  assert.ok(tlOfflineWithGpsAndSelfie.distanceMeters > 150);
});

test('isLoginIdentifierEmail and Student CV completeness/sanitization rules work cleanly', () => {
  assert.equal(isLoginIdentifierEmail('siswa@smkn1kubutambahan.sch.id'), true);
  assert.equal(isLoginIdentifierEmail('20241099'), false);

  const emptyStatus = evaluateStudentCvCompleteness({}, { phone: '-', avatarUrl: '' });
  assert.equal(emptyStatus.complete, false);
  assert.equal(emptyStatus.percentage, 0);
  assert.equal(emptyStatus.missingFields.length, 12);
  assert.ok(emptyStatus.missingFields.some((f) => f.key === 'avatarUrl'));

  const badInput = sanitizeStudentCvProfileInput({
    phone: '123',
    birthPlace: 'Buleleng',
    birthDate: '2008-05-14',
    gender: 'Laki-laki',
    religion: 'Hindu',
    address: 'Jl. Kubutambahan No. 1, Buleleng, Bali',
    parentName: 'Wayan Sudarma',
    parentPhone: '081234567890',
    personalSummary: 'Siswa perhotelan yang teliti dan ramah dalam melayani tamu hotel.',
    languages: 'Bahasa Indonesia, Bahasa Inggris',
    skills: 'Housekeeping, Table Setup',
  });
  assert.equal(badInput.ok, false);

  const badHeight = sanitizeStudentCvProfileInput({
    phone: '081234567899',
    birthPlace: 'Buleleng',
    birthDate: '2008-05-14',
    gender: 'Laki-laki',
    religion: 'Hindu',
    address: 'Jl. Kubutambahan No. 1, Buleleng, Bali',
    parentName: 'Wayan Sudarma',
    parentPhone: '081234567890',
    personalSummary: 'Siswa perhotelan yang teliti dan ramah dalam melayani tamu hotel.',
    languages: 'Bahasa Indonesia, Bahasa Inggris',
    skills: 'Housekeeping, Table Setup',
    heightCm: 400,
  });
  assert.equal(badHeight.ok, false);

  const validInput = sanitizeStudentCvProfileInput({
    phone: ' 081234567899 ',
    birthPlace: ' Buleleng ',
    birthDate: '2008-05-14',
    gender: 'Laki-laki',
    religion: 'Hindu',
    address: 'Jl. Raya Kubutambahan No. 12, Buleleng, Bali',
    parentName: 'Wayan Sudarma',
    parentPhone: '081234567890',
    personalSummary: 'Siswa perhotelan yang disiplin, ramah, dan terbiasa pada bagian Housekeeping dan F&B.',
    languages: 'Bahasa Indonesia (Aktif), Bahasa Inggris (Menengah)',
    skills: 'Making Bed, Table Setup, Guest Service',
    certifications: 'Juara 2 Making Bed Kabupaten Buleleng',
    organizations: 'OSIS SMKN 1 Kubutambahan',
    hobbies: 'Hospitality & Kuliner',
    heightCm: 170,
    weightKg: 60,
  });
  assert.equal(validInput.ok, true);
  assert.ok(validInput.data);
  assert.equal(validInput.data.phone, '081234567899');
  assert.equal(validInput.data.heightCm, 170);

  const withoutAvatarStatus = evaluateStudentCvCompleteness(
    {
      ...validInput.data,
    },
    { phone: validInput.data.phone, avatarUrl: null }
  );
  assert.equal(withoutAvatarStatus.complete, false);
  assert.equal(withoutAvatarStatus.missingFields.length, 1);
  assert.equal(withoutAvatarStatus.missingFields[0].key, 'avatarUrl');

  const fullStatus = evaluateStudentCvCompleteness(
    {
      ...validInput.data,
    },
    { phone: validInput.data.phone, avatarUrl: 'data:image/jpeg;base64,/9j/4AAQSkZJRg==' }
  );
  assert.equal(fullStatus.complete, true);
  assert.equal(fullStatus.percentage, 100);
  assert.equal(fullStatus.missingFields.length, 0);
});

test('evaluateStudentReadinessStatus highlights unassigned, no_schedule, missing_journal, and ok accurately', () => {
  const stu = {
    id: 'stu-1',
    userId: 'u-1',
    nis: '20241001',
    name: 'Ketut Budi',
    className: 'XII PH 1',
    major: 'Perhotelan',
    teacherId: 'tch-1',
  };
  const activePlc = {
    id: 'plc-1',
    studentId: 'stu-1',
    locationId: 'loc-1',
    practiceAdminId: 'adm-1',
    teacherId: 'tch-1',
    startDate: '2026-12-01',
    endDate: '2027-02-28',
    practiceDays: [1, 2, 3, 4, 5],
    shiftName: 'Pagi',
    checkInStart: '07:00',
    checkOutEnd: '15:00',
    radiusMeters: 150,
    status: 'Aktif' as const,
  };
  const schedToday = {
    id: 'sch-1',
    studentId: 'stu-1',
    placementId: 'plc-1',
    locationId: 'loc-1',
    date: '2026-12-15',
    shiftName: 'Pagi',
    startTime: '07:00',
    endTime: '15:00',
    isHoliday: false,
  };

  assert.equal(
    evaluateStudentReadinessStatus({
      student: stu,
      placements: [],
      schedules: [],
      today: '2026-12-15',
    }).status,
    'unassigned'
  );

  assert.equal(
    evaluateStudentReadinessStatus({
      student: stu,
      placements: [activePlc],
      schedules: [{ ...schedToday, date: '2026-12-10' }],
      today: '2026-12-15',
    }).status,
    'no_schedule'
  );

  assert.equal(
    evaluateStudentReadinessStatus({
      student: stu,
      placements: [activePlc],
      schedules: [schedToday],
      today: '2026-12-15',
      lockState: { canCreateNewJournal: true, practiceDaysCount: 5 },
    }).status,
    'missing_journal'
  );

  assert.equal(
    evaluateStudentReadinessStatus({
      student: stu,
      placements: [activePlc],
      schedules: [schedToday],
      today: '2026-12-15',
      lockState: { canCreateNewJournal: false, overdueMissingJournal: false },
    }).status,
    'ok'
  );
});

test('buildRoleNotificationItems emits high-contrast sorted alerts for unassigned, no_schedule, missing_journal, and pending validations', () => {
  const baseSettings = {
    lateGraceMinutes: 10,
    defaultRadiusMeters: 150,
    maxGpsAccuracyMeters: 60,
    lateRepeatThreshold: 3,
    consecutiveAlpaThreshold: 2,
    validationDelayHours: 24,
    overdueJournalDays: 2,
    countLateAsPresent: true,
    excludeExcusedFromDenominator: true,
    requireDynamicQr: true,
    allowParentSickNote: true,
  };

  const students = [
    { id: 'stu-unassigned', userId: 'u-1', nis: '101', name: 'Komang Unassigned', className: 'XII PH 1', major: 'HITS', teacherId: 'tch-1' },
    { id: 'stu-nosched', userId: 'u-2', nis: '102', name: 'Nadia TanpaJadwal', className: 'XII PH 1', major: 'HITS', teacherId: 'tch-1' },
    { id: 'stu-missjrn', userId: 'u-3', nis: '103', name: 'Made BelumJurnal', className: 'XII PH 1', major: 'HITS', teacherId: 'tch-1' },
  ];

  const placements = [
    {
      id: 'plc-nosched',
      studentId: 'stu-nosched',
      locationId: 'loc-1',
      practiceAdminId: 'adm-1',
      teacherId: 'tch-1',
      startDate: '2026-12-01',
      endDate: '2027-02-28',
      practiceDays: [1, 2, 3, 4, 5],
      shiftName: 'Pagi',
      checkInStart: '07:00',
      checkOutEnd: '15:00',
      radiusMeters: 150,
      status: 'Aktif' as const,
    },
    {
      id: 'plc-missjrn',
      studentId: 'stu-missjrn',
      locationId: 'loc-1',
      practiceAdminId: 'adm-1',
      teacherId: 'tch-1',
      startDate: '2026-12-01',
      endDate: '2027-02-28',
      practiceDays: [1, 2, 3, 4, 5],
      shiftName: 'Pagi',
      checkInStart: '07:00',
      checkOutEnd: '15:00',
      radiusMeters: 150,
      status: 'Aktif' as const,
    },
  ];

  const fivePracticeAtt: AttendanceRecord[] = [
    '2026-12-01',
    '2026-12-02',
    '2026-12-03',
    '2026-12-04',
    '2026-12-05',
  ].map((date, i) => ({
    id: `att-j-${i}`,
    studentId: 'stu-missjrn',
    placementId: 'plc-missjrn',
    locationId: 'loc-1',
    date,
    shiftName: 'Pagi',
    taskRole: 'Front Office',
    attendanceType: 'praktek_ditempat',
    checkInTime: '07:00',
    checkOutTime: '15:00',
    checkInLat: -8.1,
    checkInLng: 115.1,
    checkInAccuracyMeters: 10,
    distanceMeters: 20,
    deviceInfo: 'Test',
    qrVerified: true,
    photoProofName: null,
    attendanceStatus: 'Hadir',
    validationStatus: 'Valid',
    incompleteWarning: false,
  }));

  const sharedData = {
    users: [],
    students,
    teachers: [{ id: 'tch-1', userId: 'u-tch', nip: '99', name: 'Pak Guru', department: 'HITS', phone: '081' }],
    practiceLocations: [],
    locationShifts: [],
    practiceAdmins: [{ id: 'adm-1', userId: 'u-adm', locationId: 'loc-1', name: 'Bu Admin', position: 'HRD' }],
    placements,
    schedules: [
      {
        id: 'sch-m',
        studentId: 'stu-missjrn',
        placementId: 'plc-missjrn',
        locationId: 'loc-1',
        date: '2026-12-15',
        shiftName: 'Pagi',
        startTime: '07:00',
        endTime: '15:00',
        isHoliday: false,
      },
    ],
    attendanceRecords: fivePracticeAtt,
    attendanceValidations: [],
    attendanceCorrections: [],
    leaveRequests: [],
    dailyJournals: [
      {
        id: 'jrn-pending-1',
        studentId: 'stu-nosched',
        placementId: 'plc-nosched',
        locationId: 'loc-1',
        date: '2026-12-14',
        status: 'Submitted',
      } as DailyJournal,
    ],
    journalReviews: [],
    teacherVisits: [],
    warnings: [],
    activityLogs: [],
    loginLogs: [],
    settings: baseSettings,
  };

  const rank = (s: 'high' | 'medium' | 'info') => (s === 'high' ? 0 : s === 'medium' ? 1 : 2);

  const guruNotifs = buildRoleNotificationItems({
    role: 'guru',
    userId: 'u-tch',
    today: '2026-12-15',
    data: sharedData,
  });
  for (let i = 1; i < guruNotifs.length; i++) {
    assert.ok(rank(guruNotifs[i - 1].severity) <= rank(guruNotifs[i].severity));
  }
  const guruUnassigned = guruNotifs.find((n) => n.id === 'notif-guru-unassigned');
  assert.ok(guruUnassigned);
  assert.equal(guruUnassigned.severity, 'high');
  assert.equal(guruUnassigned.highlightedStudents?.[0].name, 'Komang Unassigned');
  assert.equal(guruUnassigned.highlightedStudents?.[0].status, 'unassigned');

  const guruNoSched = guruNotifs.find((n) => n.id === 'notif-guru-no-schedule');
  assert.ok(guruNoSched);
  assert.equal(guruNoSched.severity, 'medium');
  assert.equal(guruNoSched.highlightedStudents?.[0].name, 'Nadia TanpaJadwal');

  const guruMissJrn = guruNotifs.find((n) => n.id === 'notif-guru-missing-jrn');
  assert.ok(guruMissJrn);
  assert.ok(guruMissJrn.highlightedStudents?.some((s) => s.name === 'Made BelumJurnal'));

  const indNotifs = buildRoleNotificationItems({
    role: 'admin_industri',
    userId: 'u-adm',
    today: '2026-12-15',
    data: sharedData,
  });
  for (let i = 1; i < indNotifs.length; i++) {
    assert.ok(rank(indNotifs[i - 1].severity) <= rank(indNotifs[i].severity));
  }
  assert.ok(indNotifs.find((n) => n.id === 'notif-ind-missing-jrn'));
  assert.ok(indNotifs.find((n) => n.id === 'notif-ind-no-schedule'));
  assert.ok(indNotifs.find((n) => n.id === 'notif-ind-unscored'));
  assert.ok(indNotifs.find((n) => n.id === 'notif-ind-jrn'));

  const saNotifs = buildRoleNotificationItems({
    role: 'super_admin',
    userId: 'u-sa',
    today: '2026-12-15',
    data: sharedData,
  });
  for (let i = 1; i < saNotifs.length; i++) {
    assert.ok(rank(saNotifs[i - 1].severity) <= rank(saNotifs[i].severity));
  }
  assert.equal(saNotifs.find((n) => n.id === 'notif-sa-unassigned')?.severity, 'high');
  assert.equal(saNotifs.find((n) => n.id === 'notif-sa-no-schedule')?.severity, 'medium');
  assert.ok(saNotifs.find((n) => n.id === 'notif-sa-missing-jrn'));
  assert.equal(saNotifs.find((n) => n.id === 'notif-sa-jrn')?.severity, 'medium');
  assert.ok(saNotifs.find((n) => n.id === 'notif-sa-att-val'));
});

test('evaluateStudentJournalAndLockoutState counts non-holiday days after first attendance (including Izin/Sakit/Alpa/Tugas Luar) and excludes holidays', () => {
  const mkAtt = (
    date: string,
    status: AttendanceRecord['attendanceStatus'],
    locationId = 'loc-1'
  ): AttendanceRecord =>
    ({
      id: `att-h-${date}`,
      studentId: 'stu-h1',
      placementId: 'plc-h1',
      locationId,
      date,
      shiftName: 'Pagi',
      taskRole: 'Front Office',
      checkInTime: status === 'Alpa' ? null : '07:00',
      checkOutTime: status === 'Alpa' ? null : '15:00',
      checkInLat: -8.1,
      checkInLng: 115.1,
      checkInAccuracyMeters: 10,
      distanceMeters: 15,
      deviceInfo: 'Test',
      qrVerified: true,
      attendanceStatus: status,
      validationStatus: 'Menunggu validasi',
      incompleteWarning: false,
    } as AttendanceRecord);

  // First attendance on Dec 1, Dec 2 Izin, Dec 3 Sakit, Dec 4 Alpa, Dec 5 unrecorded -> 5 days on Dec 5!
  const mixedNoHoliday = evaluateStudentJournalAndLockoutState({
    studentId: 'stu-h1',
    today: '2026-12-05',
    attendanceRecords: [
      mkAtt('2026-12-01', 'Hadir'),
      mkAtt('2026-12-04', 'Alpa'),
    ],
    leaveRequests: [
      {
        id: 'lv-1',
        studentId: 'stu-h1',
        kind: 'Izin',
        targetDate: '2026-12-02',
        submittedDate: '2026-12-01',
        reason: 'Acara keluarga',
        status: 'Waiting Verification',
        isLateRequest: false,
      } as any,
      {
        id: 'lv-2',
        studentId: 'stu-h1',
        kind: 'Sakit',
        targetDate: '2026-12-03',
        submittedDate: '2026-12-03',
        reason: 'Demam',
        status: 'Approved',
        isLateRequest: false,
      } as any,
    ],
    dailyJournals: [],
    journalReviews: [],
    currentLocationId: 'loc-1',
    placements: [{ id: 'plc-h1', locationId: 'loc-1' }],
    practiceSchedules: [],
  });
  assert.equal(mixedNoHoliday.firstAttendanceDate, '2026-12-01');
  assert.equal(mixedNoHoliday.practiceDaysCount, 5);
  assert.equal(mixedNoHoliday.canCreateNewJournal, true);

  // With a scheduled holiday (isHoliday: true) on Dec 3:
  // On Dec 5 -> Dec 1, 2, 4, 5 = 4 days (NOT yet unlocked)
  const holidaySchedule: PracticeSchedule[] = [
    {
      id: 'sch-off',
      studentId: 'stu-h1',
      placementId: 'plc-h1',
      date: '2026-12-03',
      shiftName: 'Libur',
      startTime: '00:00',
      endTime: '00:00',
      isHoliday: true,
    },
  ];
  const onDec5WithHoliday = evaluateStudentJournalAndLockoutState({
    studentId: 'stu-h1',
    today: '2026-12-05',
    attendanceRecords: [mkAtt('2026-12-01', 'Tugas Luar')],
    dailyJournals: [],
    journalReviews: [],
    currentLocationId: 'loc-1',
    placements: [{ id: 'plc-h1', locationId: 'loc-1' }],
    practiceSchedules: holidaySchedule,
  });
  assert.equal(onDec5WithHoliday.practiceDaysCount, 4);
  assert.equal(onDec5WithHoliday.daysUntilNextCycle, 1);
  assert.equal(onDec5WithHoliday.canCreateNewJournal, false);
  assert.deepEqual(onDec5WithHoliday.countedPracticeDates, [
    '2026-12-01',
    '2026-12-02',
    '2026-12-04',
    '2026-12-05',
  ]);

  // On Dec 6 -> Dec 1, 2, 4, 5, 6 = 5 non-holiday days -> unlocked!
  const onDec6WithHoliday = evaluateStudentJournalAndLockoutState({
    studentId: 'stu-h1',
    today: '2026-12-06',
    attendanceRecords: [mkAtt('2026-12-01', 'Tugas Luar')],
    dailyJournals: [],
    journalReviews: [],
    currentLocationId: 'loc-1',
    placements: [{ id: 'plc-h1', locationId: 'loc-1' }],
    practiceSchedules: holidaySchedule,
  });
  assert.equal(onDec6WithHoliday.practiceDaysCount, 5);
  assert.equal(onDec6WithHoliday.canCreateNewJournal, true);
});

test('buildJournalPeriodAttendanceRows builds per-day statuses and Admin/Teacher validation eligibility', () => {
  const mkAtt = (
    id: string,
    date: string,
    status: AttendanceRecord['attendanceStatus'],
    validationStatus: AttendanceRecord['validationStatus']
  ): AttendanceRecord =>
    ({
      id,
      studentId: 'stu-1',
      placementId: 'plc-1',
      locationId: 'loc-1',
      date,
      shiftName: 'Pagi',
      taskRole: 'Front Office',
      checkInTime: '07:00',
      checkOutTime: '15:00',
      checkInLat: -8.1,
      checkInLng: 115.1,
      checkInAccuracyMeters: 10,
      distanceMeters: 20,
      deviceInfo: 'Test',
      qrVerified: true,
      attendanceStatus: status,
      validationStatus,
      incompleteWarning: false,
    } as AttendanceRecord);

  const rows = buildJournalPeriodAttendanceRows({
    journal: {
      studentId: 'stu-1',
      locationId: 'loc-1',
      date: '2026-12-05',
      periodStartDate: '2026-12-01',
      periodEndDate: '2026-12-05',
    },
    today: '2026-12-06',
    attendanceRecords: [
      mkAtt('a1', '2026-12-01', 'Hadir', 'Menunggu validasi'),
      mkAtt('a2', '2026-12-02', 'Tugas Luar', 'Valid'),
      mkAtt('a3', '2026-12-03', 'Terlambat', 'Valid'),
    ],
    attendanceValidations: [
      {
        id: 'v2',
        attendanceId: 'a2',
        validatorId: 'adm-1',
        checkInVerdict: 'Valid',
        checkOutVerdict: 'Valid',
        finalAttendanceStatus: 'Tugas Luar',
        activityAlignment: 'Sesuai',
        scores: { sikap: 4, disiplin: 4, keterampilan: 4, inisiatif: 4 },
        notes: 'OK',
        followUpFlag: 'Aman',
        validatedAt: '2026-12-02',
        teacherVerdict: null,
      },
      {
        id: 'v3',
        attendanceId: 'a3',
        validatorId: 'adm-1',
        checkInVerdict: 'Valid',
        checkOutVerdict: 'Valid',
        finalAttendanceStatus: 'Terlambat',
        activityAlignment: 'Sesuai',
        scores: { sikap: 4, disiplin: 3, keterampilan: 4, inisiatif: 4 },
        notes: 'OK',
        followUpFlag: 'Aman',
        validatedAt: '2026-12-03',
        teacherVerdict: 'Valid',
      },
    ],
    practiceSchedules: [
      {
        id: 's4',
        studentId: 'stu-1',
        placementId: 'plc-1',
        date: '2026-12-04',
        shiftName: 'Libur',
        startTime: '00:00',
        endTime: '00:00',
        isHoliday: true,
      },
    ],
    leaveRequests: [],
  });

  assert.equal(rows.length, 5);
  // Dec 1: waiting admin
  assert.equal(rows[0].effectiveStatus, 'Hadir');
  assert.equal(rows[0].canAdminValidate, true);
  assert.equal(rows[0].canTeacherValidate, false);
  assert.equal(rows[0].validationLabel, 'Menunggu Admin');
  // Dec 2: validated by admin, ready for teacher
  assert.equal(rows[1].effectiveStatus, 'Tugas Luar');
  assert.equal(rows[1].canAdminValidate, false);
  assert.equal(rows[1].canTeacherValidate, true);
  assert.equal(rows[1].validationLabel, 'Tervalidasi Admin · Siap Guru');
  // Dec 3: double validated
  assert.equal(rows[2].canAdminValidate, false);
  assert.equal(rows[2].canTeacherValidate, false);
  assert.equal(rows[2].validationLabel, 'Tervalidasi Ganda');
  // Dec 4: scheduled holiday
  assert.equal(rows[3].isHoliday, true);
  assert.equal(rows[3].effectiveStatus, 'Libur');
  assert.equal(rows[3].validationLabel, 'Jadwal libur');
  // Dec 5: past date with no attendance & no leave -> Alpa
  assert.equal(rows[4].effectiveStatus, 'Alpa');
  assert.equal(rows[4].canAdminValidate, false);
  assert.equal(rows[4].canTeacherValidate, false);
  assert.equal(rows[4].validationLabel, 'Tanpa absen');
});

test('buildRoleNotificationItems promotes pending corrections and leave/sick requests to urgent high-severity alerts at the top for admin_industri and guru', () => {
  const baseSettings = {
    lateGraceMinutes: 10,
    defaultRadiusMeters: 150,
    maxGpsAccuracyMeters: 60,
    lateRepeatThreshold: 3,
    consecutiveAlpaThreshold: 2,
    validationDelayHours: 24,
    overdueJournalDays: 2,
    countLateAsPresent: true,
    excludeExcusedFromDenominator: true,
    requireDynamicQr: true,
    allowParentSickNote: true,
  };

  const students = [
    { id: 'stu-1', userId: 'u-s1', nis: '201', name: 'Ayu Lestari', className: 'XII PH 1', major: 'HITS', teacherId: 'tch-1' },
  ];
  const placements = [
    {
      id: 'plc-1',
      studentId: 'stu-1',
      locationId: 'loc-1',
      practiceAdminId: 'adm-1',
      teacherId: 'tch-1',
      startDate: '2026-12-01',
      endDate: '2027-02-28',
      practiceDays: [1, 2, 3, 4, 5],
      shiftName: 'Pagi',
      checkInStart: '07:00',
      checkOutEnd: '15:00',
      radiusMeters: 150,
      status: 'Aktif' as const,
    },
  ];
  const baseData = {
    users: [],
    students,
    teachers: [{ id: 'tch-1', userId: 'u-tch', nip: '1980', name: 'Pak Guru', department: 'HITS', phone: '081' }],
    practiceLocations: [],
    locationShifts: [],
    practiceAdmins: [{ id: 'adm-1', userId: 'u-adm', locationId: 'loc-1', name: 'Bu Admin', position: 'HRD' }],
    placements,
    schedules: [
      {
        id: 'sch-1',
        studentId: 'stu-1',
        placementId: 'plc-1',
        date: '2026-12-20',
        shiftName: 'Pagi',
        startTime: '07:00',
        endTime: '15:00',
        isHoliday: false,
      },
    ],
    attendanceRecords: [],
    attendanceValidations: [],
    attendanceCorrections: [
      {
        id: 'corr-1',
        attendanceId: 'att-1',
        studentId: 'stu-1',
        reason: 'Lupa check-out',
        requestedStatus: 'Hadir',
        status: 'Waiting Verification',
        submittedAt: '2026-12-20T09:00:00',
      } as any,
    ],
    leaveRequests: [
      {
        id: 'lv-1',
        studentId: 'stu-1',
        kind: 'Sakit',
        targetDate: '2026-12-20',
        submittedDate: '2026-12-20',
        reason: 'Demam tinggi',
        status: 'Waiting Verification',
        isLateRequest: false,
      } as any,
    ],
    dailyJournals: [],
    journalReviews: [],
    teacherVisits: [
      {
        id: 'vis-1',
        teacherId: 'tch-1',
        teacherUserId: 'u-tch',
        locationId: 'loc-1',
        visitDate: '2026-12-10',
      } as any,
    ],
    warnings: [],
    activityLogs: [],
    loginLogs: [],
    settings: baseSettings,
  };

  const indNotifs = buildRoleNotificationItems({
    role: 'admin_industri',
    userId: 'u-adm',
    today: '2026-12-20',
    data: baseData,
  });
  assert.equal(indNotifs[0].id, 'notif-ind-corr');
  assert.equal(indNotifs[0].severity, 'high');
  assert.ok(indNotifs[0].title.includes('Permintaan Koreksi Menunggu Persetujuan'));
  assert.equal(indNotifs[0].targetTab, 'validasi');
  assert.equal(indNotifs[0].highlightedStudents?.[0].name, 'Ayu Lestari');

  assert.equal(indNotifs[1].id, 'notif-ind-leave');
  assert.equal(indNotifs[1].severity, 'high');
  assert.ok(indNotifs[1].title.includes('Pengajuan Izin / Sakit Menunggu Verifikasi'));
  assert.equal(indNotifs[1].targetTab, 'izin');
  assert.equal(indNotifs[1].highlightedStudents?.[0].name, 'Ayu Lestari');

  const guruNotifs = buildRoleNotificationItems({
    role: 'guru',
    userId: 'u-tch',
    today: '2026-12-20',
    data: baseData,
  });
  assert.equal(guruNotifs[0].id, 'notif-guru-corr');
  assert.equal(guruNotifs[0].severity, 'high');
  assert.ok(guruNotifs[0].title.includes('Permintaan Koreksi Menunggu Persetujuan'));
  assert.equal(guruNotifs[0].targetTab, 'rekap');
  assert.equal(guruNotifs[0].highlightedStudents?.[0].name, 'Ayu Lestari');

  assert.equal(guruNotifs[1].id, 'notif-guru-leave');
  assert.equal(guruNotifs[1].severity, 'high');
  assert.ok(guruNotifs[1].title.includes('Pengajuan Izin / Sakit Menunggu Verifikasi'));
  assert.equal(guruNotifs[1].targetTab, 'rekap');
  assert.equal(guruNotifs[1].highlightedStudents?.[0].name, 'Ayu Lestari');

  const sigBefore = buildUrgentNotificationSignature(indNotifs);
  const indWithExtraLeave = buildRoleNotificationItems({
    role: 'admin_industri',
    userId: 'u-adm',
    today: '2026-12-20',
    data: {
      ...baseData,
      leaveRequests: [
        ...baseData.leaveRequests,
        {
          id: 'lv-2',
          studentId: 'stu-1',
          kind: 'Izin',
          targetDate: '2026-12-21',
          submittedDate: '2026-12-20',
          reason: 'Urusan keluarga',
          status: 'Late Submission',
          isLateRequest: true,
        } as any,
      ],
    },
  });
  const sigAfter = buildUrgentNotificationSignature(indWithExtraLeave);
  assert.notEqual(sigBefore, sigAfter);
});

test('buildRoleNotificationItems emits high-urgency Absen Terblokir and Tunda Validasi Jurnal > 3x notifications targeting terblokir tab', () => {
  const mkAtt = (id: string, studentId: string, date: string): AttendanceRecord =>
    ({
      id,
      studentId,
      placementId: `plc-${studentId}`,
      locationId: 'loc-1',
      date,
      shiftName: 'Pagi',
      taskRole: 'Housekeeping',
      attendanceType: 'normal',
      checkInTime: '08:00',
      checkOutTime: '16:00',
      distanceMeters: 20,
      checkInAccuracyMeters: 10,
      qrVerified: true,
      checkInStatus: 'Hadir',
      validationStatus: 'Menunggu validasi',
    }) as unknown as AttendanceRecord;

  // stu-lock: 5 practice days ending 2026-12-05, NO journal submitted, today 2026-12-10 (>3 days overdue) -> attendanceLocked
  const lockAtts = [1, 2, 3, 4, 5].map((d) =>
    mkAtt(`att-l-${d}`, 'stu-lock', `2026-12-0${d}`)
  );
  // stu-delay: 20 practice days, 4 submitted journals reviewed by admin, NOT reviewed by guru (>3x) -> supervisorDelay
  const delayAtts = Array.from({ length: 20 }, (_, i) =>
    mkAtt(`att-d-${i + 1}`, 'stu-delay', `2026-12-${String(i + 1).padStart(2, '0')}`)
  );
  const delayJournals: DailyJournal[] = [1, 2, 3, 4].map(
    (n) =>
      ({
        id: `jrn-d-${n}`,
        studentId: 'stu-delay',
        placementId: 'plc-stu-delay',
        locationId: 'loc-1',
        date: `2026-12-${String(n * 5).padStart(2, '0')}`,
        status: 'Reviewed by Admin',
      }) as DailyJournal
  );
  const delayReviews: JournalReview[] = [1, 2, 3, 4].map((n) => ({
    id: `rev-d-${n}`,
    journalId: `jrn-d-${n}`,
    reviewerUserId: 'u-adm',
    reviewerName: 'Admin Hotel',
    reviewerRole: 'admin_industri',
    comment: 'Bagus',
    starRating: 5,
    verdict: 'Reviewed',
    createdAt: '2026-12-20T10:00:00',
  }));

  const data = {
    students: [
      { id: 'stu-lock', userId: 'u-sl', name: 'Made Terblokir', nis: '1001', className: 'XII PH 1', teacherId: 'tch-1' } as any,
      { id: 'stu-delay', userId: 'u-sd', name: 'Kadek Tertunda', nis: '1002', className: 'XII PH 1', teacherId: 'tch-1' } as any,
    ],
    teachers: [{ id: 'tch-1', userId: 'u-tch', name: 'Guru 1', nip: '1', department: 'PH', phone: '081' }],
    practiceAdmins: [{ id: 'adm-1', userId: 'u-adm', locationId: 'loc-1', name: 'Admin 1', position: 'HRD' }],
    practiceLocations: [{ id: 'loc-1', name: 'Hotel Uji' } as any],
    locationShifts: [],
    placements: [
      { id: 'plc-stu-lock', studentId: 'stu-lock', locationId: 'loc-1', teacherId: 'tch-1', status: 'Aktif', startDate: '2026-12-01', endDate: '2027-03-01' } as any,
      { id: 'plc-stu-delay', studentId: 'stu-delay', locationId: 'loc-1', teacherId: 'tch-1', status: 'Aktif', startDate: '2026-12-01', endDate: '2027-03-01' } as any,
    ],
    schedules: [],
    attendanceRecords: [...lockAtts, ...delayAtts],
    attendanceValidations: [],
    dailyJournals: delayJournals,
    journalReviews: delayReviews,
    attendanceCorrections: [],
    leaveRequests: [],
    teacherVisits: [],
    warnings: [],
    activityLogs: [],
    loginLogs: [],
    users: [],
    settings: {
      schoolName: 'SMKN 1 Kubutambahan',
      academicYear: '2026/2027',
      checkInGraceMinutes: 15,
      defaultRadiusMeters: 150,
      countLateAsPresent: true,
      excludeExcusedFromDenominator: true,
    } as any,
  };

  const cases: Array<{ role: 'admin_industri' | 'guru' | 'super_admin'; userId: string; lockedId: string; delayId: string }> = [
    { role: 'admin_industri', userId: 'u-adm', lockedId: 'notif-ind-att-locked', delayId: 'notif-ind-jrn-delay3' },
    { role: 'guru', userId: 'u-tch', lockedId: 'notif-guru-att-locked', delayId: 'notif-guru-jrn-delay3' },
    { role: 'super_admin', userId: 'u-sa', lockedId: 'notif-sa-att-locked', delayId: 'notif-sa-jrn-delay3' },
  ];

  for (const c of cases) {
    const notifs = buildRoleNotificationItems({
      role: c.role,
      userId: c.userId,
      today: '2026-12-21',
      data,
    });
    const locked = notifs.find((n) => n.id === c.lockedId);
    assert.ok(locked, `Expected ${c.lockedId} for ${c.role}`);
    assert.equal(locked.severity, 'high');
    assert.equal(locked.targetTab, 'terblokir');
    assert.ok(locked.highlightedStudents?.some((s) => s.name === 'Made Terblokir'));

    const delayed = notifs.find((n) => n.id === c.delayId);
    assert.ok(delayed, `Expected ${c.delayId} for ${c.role}`);
    assert.equal(delayed.severity, 'high');
    assert.equal(delayed.targetTab, 'terblokir');
    assert.ok(delayed.highlightedStudents?.some((s) => s.name === 'Kadek Tertunda'));
  }
});

test('sanitizeSocialLinksInput, hasAnySocialLink, and avatar/social reminders work for all roles', () => {
  assert.equal(hasAnySocialLink({}), false);
  assert.equal(hasAnySocialLink({ instagramUrl: '   ' }), false);
  assert.equal(hasAnySocialLink({ linkedinUrl: 'https://linkedin.com/in/budi' }), true);

  const emptyValid = sanitizeSocialLinksInput({
    instagramUrl: ' ',
    tiktokUrl: '',
    linkedinUrl: null,
    otherSocialUrl: undefined,
  });
  assert.equal(emptyValid.ok, true);
  assert.equal(emptyValid.data?.instagramUrl, null);
  assert.equal(emptyValid.data?.tiktokUrl, null);
  assert.equal(emptyValid.data?.linkedinUrl, null);
  assert.equal(emptyValid.data?.otherSocialUrl, null);

  const normalizedValid = sanitizeSocialLinksInput({
    instagramUrl: ' https://instagram.com/siswa.hits ',
    tiktokUrl: 'https://www.tiktok.com/@siswa.hits',
    linkedinUrl: 'https://linkedin.com/in/siswa-hits',
    otherSocialUrl: 'https://portofolio.example.com',
  });
  assert.equal(normalizedValid.ok, true);
  assert.equal(normalizedValid.data?.instagramUrl, 'https://instagram.com/siswa.hits');
  assert.equal(normalizedValid.data?.tiktokUrl, 'https://www.tiktok.com/@siswa.hits');
  assert.equal(normalizedValid.data?.linkedinUrl, 'https://linkedin.com/in/siswa-hits');
  assert.equal(normalizedValid.data?.otherSocialUrl, 'https://portofolio.example.com/');

  const rejected = sanitizeSocialLinksInput({
    instagramUrl: 'javascript:alert(1)',
  });
  assert.equal(rejected.ok, false);

  const baseSettings = {
    schoolName: 'SMKN 1 Kubutambahan',
    academicYear: '2026/2027',
    checkInGraceMinutes: 15,
    defaultRadiusMeters: 150,
    countLateAsPresent: true,
    excludeExcusedFromDenominator: true,
  } as any;

  const baseData = {
    students: [
      { id: 'stu-1', userId: 'u-stu', name: 'Putu Siswa', nis: '2024001', className: 'XII PH 1', teacherId: 'tch-1' } as any,
    ],
    teachers: [{ id: 'tch-1', userId: 'u-tch', name: 'Guru 1', nip: '1', department: 'PH', phone: '081' }],
    practiceAdmins: [{ id: 'adm-1', userId: 'u-adm', locationId: 'loc-1', name: 'Admin 1', position: 'HRD' }],
    practiceLocations: [{ id: 'loc-1', name: 'Hotel Uji' } as any],
    locationShifts: [],
    placements: [],
    schedules: [],
    attendanceRecords: [],
    attendanceValidations: [],
    dailyJournals: [],
    journalReviews: [],
    attendanceCorrections: [],
    leaveRequests: [],
    teacherVisits: [],
    warnings: [],
    activityLogs: [],
    loginLogs: [],
    users: [
      { id: 'u-stu', role: 'siswa', phone: '-', avatarUrl: null, instagramUrl: null } as any,
      { id: 'u-adm', role: 'admin_industri', phone: '081', avatarUrl: '', tiktokUrl: '' } as any,
      { id: 'u-tch', role: 'guru', phone: '081', avatarUrl: null } as any,
      { id: 'u-sa', role: 'super_admin', phone: '081', avatarUrl: null } as any,
    ],
    settings: baseSettings,
  };

  const stuNotifs = buildRoleNotificationItems({ role: 'siswa', userId: 'u-stu', today: '2026-12-21', data: baseData });
  assert.ok(stuNotifs.some((n) => n.id === 'notif-stu-profile-incomplete' && n.severity === 'high' && n.targetTab === 'cv'));
  assert.ok(stuNotifs.some((n) => n.id === 'notif-stu-social-links' && n.severity === 'info' && n.targetTab === 'cv'));

  const indNotifs = buildRoleNotificationItems({ role: 'admin_industri', userId: 'u-adm', today: '2026-12-21', data: baseData });
  assert.ok(indNotifs.some((n) => n.id === 'notif-ind-avatar-missing' && n.severity === 'medium'));
  assert.ok(indNotifs.some((n) => n.id === 'notif-ind-social-links' && n.severity === 'info'));

  const guruNotifs = buildRoleNotificationItems({ role: 'guru', userId: 'u-tch', today: '2026-12-21', data: baseData });
  assert.ok(guruNotifs.some((n) => n.id === 'notif-guru-avatar-missing' && n.severity === 'medium'));
  assert.ok(guruNotifs.some((n) => n.id === 'notif-guru-social-links' && n.severity === 'info'));

  const saNotifs = buildRoleNotificationItems({ role: 'super_admin', userId: 'u-sa', today: '2026-12-21', data: baseData });
  assert.ok(saNotifs.some((n) => n.id === 'notif-sa-avatar-missing' && n.severity === 'info'));
  assert.ok(saNotifs.some((n) => n.id === 'notif-sa-social-links' && n.severity === 'info'));

  // Filled avatar & social link should clear those reminders for admin_industri
  const filledData = {
    ...baseData,
    users: baseData.users.map((u) =>
      u.id === 'u-adm'
        ? { ...u, avatarUrl: 'data:image/jpeg;base64,abc', instagramUrl: 'https://instagram.com/hotel' }
        : u
    ),
  };
  const indFilledNotifs = buildRoleNotificationItems({ role: 'admin_industri', userId: 'u-adm', today: '2026-12-21', data: filledData });
  assert.ok(!indFilledNotifs.some((n) => n.id === 'notif-ind-avatar-missing'));
  assert.ok(!indFilledNotifs.some((n) => n.id === 'notif-ind-social-links'));
});

test('formatRatioCounter, getRatioGapBreakdown, and computeProgressCountingSummary aggregate per siswa, guru, admin, and lokasi', () => {
  const sampleCounter = { created: 4, adminValidated: 3, teacherValidated: 2, expected: 6 };
  assert.equal(formatRatioCounter(sampleCounter), '4/3/2/6');
  assert.deepEqual(getRatioGapBreakdown(sampleCounter), {
    missingCreate: 2,
    pendingAdmin: 1,
    pendingTeacher: 1,
    hasGap: true,
  });
  assert.deepEqual(
    getRatioGapBreakdown({ created: 5, adminValidated: 5, teacherValidated: 5, expected: 5 }),
    { missingCreate: 0, pendingAdmin: 0, pendingTeacher: 0, hasGap: false }
  );

  // stu-1 has attendance starting 2026-12-01 through 2026-12-10 (10 days) => expected 2 journals; 1 created, admin validated, teacher NOT validated
  // stu-2 has attendance starting 2026-12-06 through 2026-12-10 (5 days) => expected 1 journal; 0 created
  const makeAtts = (
    studentId: string,
    placementId: string,
    locationId: string,
    startDay: number,
    days: number
  ) =>
    Array.from({ length: days }, (_, idx) => ({
      id: `att-${studentId}-${idx + 1}`,
      studentId,
      placementId,
      locationId,
      date: `2026-12-${String(startDay + idx).padStart(2, '0')}`,
      attendanceStatus: 'Hadir',
      validationStatus: idx === 0 && studentId === 'stu-1' ? 'Valid' : 'Menunggu validasi',
    })) as AttendanceRecord[];

  const attStu1 = makeAtts('stu-1', 'plc-1', 'loc-1', 1, 10);
  const attStu2 = makeAtts('stu-2', 'plc-2', 'loc-2', 6, 5);

  const data = {
    users: [],
    students: [
      { id: 'stu-1', userId: 'u-s1', nis: '101', name: 'Raka', className: 'XII PH 1', major: 'Perhotelan', teacherId: 'tch-1' },
      { id: 'stu-2', userId: 'u-s2', nis: '102', name: 'Nadia', className: 'XII PH 2', major: 'Perhotelan', teacherId: 'tch-2' },
    ],
    teachers: [
      { id: 'tch-1', userId: 'u-t1', nip: '11', name: 'Guru A', department: 'PH' },
      { id: 'tch-2', userId: 'u-t2', nip: '22', name: 'Guru B', department: 'PH' },
    ],
    practiceAdmins: [
      { id: 'adm-1', userId: 'u-a1', locationId: 'loc-1', name: 'Admin Satu', position: 'HRD' },
      { id: 'adm-2', userId: 'u-a2', locationId: 'loc-2', name: 'Admin Dua', position: 'Supervisor' },
    ],
    practiceLocations: [
      { id: 'loc-1', name: 'Hotel A' } as PracticeLocation,
      { id: 'loc-2', name: 'Hotel B' } as PracticeLocation,
    ],
    locationShifts: [],
    placements: [
      { id: 'plc-1', studentId: 'stu-1', locationId: 'loc-1', practiceAdminId: 'adm-1', teacherId: 'tch-1', startDate: '2026-12-01', endDate: '2027-01-31', practiceDays: [1, 2, 3, 4, 5], shiftName: 'Pagi', checkInStart: '07:00', checkOutEnd: '15:00', radiusMeters: 150, status: 'Aktif' as const },
      { id: 'plc-2', studentId: 'stu-2', locationId: 'loc-2', practiceAdminId: 'adm-2', teacherId: 'tch-2', startDate: '2026-12-01', endDate: '2027-01-31', practiceDays: [1, 2, 3, 4, 5], shiftName: 'Pagi', checkInStart: '07:00', checkOutEnd: '15:00', radiusMeters: 150, status: 'Aktif' as const },
    ],
    schedules: [],
    attendanceRecords: [...attStu1, ...attStu2],
    attendanceValidations: [
      {
        id: 'val-1',
        attendanceId: 'att-stu-1-1',
        validatorId: 'adm-1',
        checkInVerdict: 'Valid',
        checkOutVerdict: 'Valid',
        finalAttendanceStatus: 'Hadir',
        activityAlignment: 'Sesuai',
        scores: { sikap: 4, disiplin: 4, keterampilan: 4, inisiatif: 4 },
        notes: 'OK',
        followUpFlag: 'Aman',
        validatedAt: '2026-12-02',
        teacherValidatedAt: '2026-12-03',
      } as AttendanceValidation,
    ],
    attendanceCorrections: [],
    leaveRequests: [],
    dailyJournals: [
      {
        id: 'jrn-1',
        studentId: 'stu-1',
        placementId: 'plc-1',
        locationId: 'loc-1',
        date: '2026-12-05',
        status: 'Reviewed by Admin',
      } as DailyJournal,
    ],
    journalReviews: [
      {
        id: 'rev-1',
        journalId: 'jrn-1',
        reviewerUserId: 'u-a1',
        reviewerRole: 'admin_industri' as const,
        reviewerName: 'Admin Satu',
        comment: 'Bagus',
        starRating: 4,
        verdict: 'Reviewed' as const,
        createdAt: '2026-12-06',
      },
    ],
    teacherVisits: [],
    warnings: [],
    activityLogs: [],
    loginLogs: [],
    settings: {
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
      allowParentSickNote: true,
    },
  };

  const superSummary = computeProgressCountingSummary({ role: 'super_admin', userId: 'u-sa', today: '2026-12-10', data });
  assert.equal(formatRatioCounter(superSummary.totals.journal), '1/1/0/3');
  assert.equal(superSummary.byStudent.length, 2);
  assert.equal(superSummary.byTeacher.length, 2);
  assert.equal(superSummary.byAdmin.length, 2);
  assert.equal(superSummary.byLocation.length, 2);

  const guruSummary = computeProgressCountingSummary({ role: 'guru', userId: 'u-t1', today: '2026-12-10', data });
  assert.equal(formatRatioCounter(guruSummary.totals.journal), '1/1/0/2');
  assert.equal(guruSummary.byStudent.length, 1);
  assert.equal(guruSummary.byStudent[0].label, 'Raka');

  const adminSummary = computeProgressCountingSummary({ role: 'admin_industri', userId: 'u-a2', today: '2026-12-10', data });
  assert.equal(formatRatioCounter(adminSummary.totals.journal), '0/0/0/1');
  assert.equal(adminSummary.byLocation[0].label, 'Hotel B');

  const stuSummary = computeProgressCountingSummary({ role: 'siswa', userId: 'u-s1', today: '2026-12-10', data });
  assert.equal(formatRatioCounter(stuSummary.totals.journal), '1/1/0/2');
  assert.equal(stuSummary.totals.attendance.adminValidated, 1);
  assert.equal(stuSummary.totals.attendance.teacherValidated, 1);

  const saNotifs = buildRoleNotificationItems({ role: 'super_admin', userId: 'u-sa', today: '2026-12-10', data });
  const missingJrn = saNotifs.find((n) => n.id === 'notif-sa-missing-jrn');
  assert.ok(missingJrn?.ratioSummary);
  assert.equal(missingJrn.ratioSummary.value, '1/1/0/3');
  assert.ok(missingJrn.detail.includes('1/1/0/3'));

  const guruNotifs = buildRoleNotificationItems({ role: 'guru', userId: 'u-t1', today: '2026-12-10', data });
  const guruJrn = guruNotifs.find((n) => n.id === 'notif-guru-jrn');
  assert.ok(guruJrn?.ratioSummary);
  assert.equal(guruJrn.ratioSummary.value, '1/1/0/2');
});

test('Super Admin validator attribution helpers format, parse, and summarize override notes cleanly', () => {
  assert.equal(
    formatSuperAdminValidatorName('Dr. Wayan Admin'),
    'Dr. Wayan Admin [Super Admin]'
  );
  assert.equal(
    formatSuperAdminValidatorName('Dr. Wayan Admin [Super Admin]'),
    'Dr. Wayan Admin [Super Admin]'
  );
  assert.equal(
    formatSuperAdminInterestNote('Laporan rapi.', 'Pembukaan blokir mendesak'),
    '[Kepentingan Super Admin: Pembukaan blokir mendesak] Laporan rapi.'
  );

  const reviews: JournalReview[] = [
    {
      id: 'rev-sa-adm',
      journalId: 'jrn-1',
      reviewerUserId: 'usr-sa-1',
      reviewerName: formatSuperAdminValidatorName('I Kadek Wihendradinata'),
      reviewerRole: 'admin_industri',
      comment: formatSuperAdminInterestNote(
        'Disetujui sementara.',
        'Admin hotel sedang cuti'
      ),
      starRating: 4,
      verdict: 'Reviewed',
      createdAt: '2027-01-01T08:00:00Z',
    },
    {
      id: 'rev-tch',
      journalId: 'jrn-1',
      reviewerUserId: 'usr-g-1',
      reviewerName: 'I Gusti Bagus Sumarta',
      reviewerRole: 'guru',
      comment: 'Bagus dan lengkap.',
      starRating: 5,
      verdict: 'Completed',
      createdAt: '2027-01-01T10:00:00Z',
    },
  ];

  const parsedSa = parseJournalValidatorInfo(reviews[0]);
  assert.equal(parsedSa.isSuperAdminOverride, true);
  assert.equal(parsedSa.validatorName, 'I Kadek Wihendradinata');
  assert.equal(parsedSa.stageLabel, 'Admin Industri');
  assert.equal(parsedSa.interestNote, 'Admin hotel sedang cuti');
  assert.equal(parsedSa.cleanComment, 'Disetujui sementara.');
  assert.match(parsedSa.displayLabel, /Super Admin a\.n\. Admin Industri/);

  const parsedGuru = parseJournalValidatorInfo(reviews[1]);
  assert.equal(parsedGuru.isSuperAdminOverride, false);
  assert.equal(parsedGuru.interestNote, null);
  assert.equal(parsedGuru.cleanComment, 'Bagus dan lengkap.');

  const summary = summarizeJournalValidators(reviews);
  assert.equal(summary.hasSuperAdminOverride, true);
  assert.match(summary.summaryText, /Admin: I Kadek Wihendradinata \(Super Admin a\.n\. Admin Industri\)/);
  assert.match(summary.summaryText, /Kepentingan: Admin hotel sedang cuti/);
  assert.match(summary.summaryText, /Guru: I Gusti Bagus Sumarta \(Guru Pembimbing\)/);
});
