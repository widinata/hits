import test from 'node:test';
import assert from 'node:assert/strict';
import * as XLSX from 'xlsx';
import {
  buildAttendanceRecapExcelSheets,
  buildJournalRecapExcelSheets,
  buildMonthlyScheduleTemplateSheets,
  buildWorkbookFromSheets,
  parseSpreadsheetBufferToRows,
  rowsToCsvText,
  sanitizeExcelCellValue,
  sanitizeSheetName,
} from './excelAndPdf';
import {
  detectYearMonthFromMatrixRows,
  filterAttendanceByRecapCriteria,
  formatPendingAdminConfirmationText,
  formatYearMonthLabelId,
  isMatrixScheduleRows,
  parseMatrixMonthlyScheduleRows,
  resolveAttendanceSignatories,
  resolveJournalSignatories,
  resolveLocationAdminNames,
  shiftYearMonth,
  summarizeAttendanceRecap,
} from '../domain/rules';
import type {
  AttendanceRecord,
  DailyJournal,
  JournalReview,
  LocationShift,
  PracticeAdmin,
  PracticeLocation,
  PracticeSchedule,
  Student,
  StudentPlacement,
  Teacher,
} from '../domain/types';

test('sanitizeExcelCellValue neutralizes formula injection while preserving numbers', () => {
  assert.equal(sanitizeExcelCellValue('=SUM(A1:A5)'), "'=SUM(A1:A5)");
  assert.equal(sanitizeExcelCellValue('+1+2'), "'+1+2");
  assert.equal(sanitizeExcelCellValue('-cmd|calc'), "'-cmd|calc");
  assert.equal(sanitizeExcelCellValue('@admin'), "'@admin");
  assert.equal(sanitizeExcelCellValue('Normal Text'), 'Normal Text');
  assert.equal(sanitizeExcelCellValue(4.75), 4.75);
  assert.equal(sanitizeExcelCellValue(null), '');
});

test('sanitizeSheetName removes forbidden Excel characters and trims to 31 chars', () => {
  assert.equal(
    sanitizeSheetName('Rekap/Jurnal:Siswa*2026?[Perhotelan] Panjang Sekali'),
    'Rekap Jurnal Siswa 2026  Perhot'
  );
  assert.equal(sanitizeSheetName(''), 'Sheet1');
});

test('buildWorkbookFromSheets round-trips cleanly through XLSX buffer parsing', () => {
  const wb = buildWorkbookFromSheets([
    {
      name: 'Data Siswa',
      headers: ['NIS', 'Nama', 'Nilai'],
      rows: [
        ['26101', 'Ni Putu Ayu, S.Tr', 4.8],
        ['26102', '=HYPERLINK("http://evil")', 4.5],
      ],
    },
  ]);

  const buffer = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
  const rows = parseSpreadsheetBufferToRows(buffer);

  assert.equal(rows.length, 3);
  assert.deepEqual(rows[0], ['NIS', 'Nama', 'Nilai']);
  assert.equal(rows[1][0], '26101');
  assert.equal(rows[1][1], 'Ni Putu Ayu, S.Tr');
  assert.equal(rows[2][1], '\'=HYPERLINK("http://evil")');

  const csv = rowsToCsvText(rows);
  assert.match(csv, /"Ni Putu Ayu, S\.Tr"/);
});

test('matrix monthly schedule Excel template builds vertical students x horizontal dates and round-trips codes 1-4 using admin shift hours', () => {
  const locations: PracticeLocation[] = [
    {
      id: 'loc-1',
      name: 'Hotel Nirwana Bali',
      industrySector: 'Perhotelan',
      address: 'Lovina',
      latitude: -8.15,
      longitude: 115.03,
      radiusMeters: 150,
      dynamicQrCode: 'QR1',
      qrUpdatedAt: '2026-12-01T00:00:00.000Z',
    },
  ];
  const locationShifts: LocationShift[] = [
    { id: 'sh-1', locationId: 'loc-1', shiftName: 'Shift Pagi Hotel', startTime: '06:30', endTime: '14:30' },
    { id: 'sh-2', locationId: 'loc-1', shiftName: 'Middle Kitchen', startTime: '10:30', endTime: '18:30' },
    { id: 'sh-3', locationId: 'loc-1', shiftName: 'Shift Siang FO', startTime: '13:30', endTime: '21:30' },
  ];
  const students: Student[] = [
    { id: 'stu-1', userId: 'u-1', nis: '26101', name: 'Ayu Lestari', className: 'XII PH 1', major: 'Perhotelan', teacherId: 't-1' },
    { id: 'stu-2', userId: 'u-2', nis: '26102', name: 'Bagus Pratama', className: 'XII PH 1', major: 'Perhotelan', teacherId: 't-1' },
  ];
  const placements: StudentPlacement[] = [
    {
      id: 'plc-1',
      studentId: 'stu-1',
      locationId: 'loc-1',
      practiceAdminId: 'adm-1',
      teacherId: 't-1',
      startDate: '2026-12-01',
      endDate: '2027-02-28',
      practiceDays: [1, 2, 3, 4, 5, 6, 7],
      shiftName: 'Shift Pagi Hotel',
      checkInStart: '06:30',
      checkOutEnd: '14:30',
      radiusMeters: 150,
      assignedDivision: 'Front Office',
      status: 'Aktif',
    },
    {
      id: 'plc-2',
      studentId: 'stu-2',
      locationId: 'loc-1',
      practiceAdminId: 'adm-1',
      teacherId: 't-1',
      startDate: '2026-12-01',
      endDate: '2027-02-28',
      practiceDays: [1, 2, 3, 4, 5, 6, 7],
      shiftName: 'Shift Siang FO',
      checkInStart: '13:30',
      checkOutEnd: '21:30',
      radiusMeters: 150,
      assignedDivision: 'Housekeeping',
      status: 'Menunggu Validasi Admin',
    },
  ];
  const existingSchedules: PracticeSchedule[] = [
    {
      id: 'sch-1',
      placementId: 'plc-1',
      studentId: 'stu-1',
      date: '2026-12-01',
      shiftName: 'Shift Pagi Hotel',
      startTime: '06:30',
      endTime: '14:30',
      isHoliday: false,
    },
    {
      id: 'sch-2',
      placementId: 'plc-1',
      studentId: 'stu-1',
      date: '2026-12-02',
      shiftName: 'Middle Kitchen',
      startTime: '10:30',
      endTime: '18:30',
      isHoliday: false,
    },
    {
      id: 'sch-3',
      placementId: 'plc-1',
      studentId: 'stu-1',
      date: '2026-12-03',
      shiftName: 'Shift Siang FO',
      startTime: '13:30',
      endTime: '21:30',
      isHoliday: false,
    },
    {
      id: 'sch-4',
      placementId: 'plc-1',
      studentId: 'stu-1',
      date: '2026-12-04',
      shiftName: 'Libur',
      startTime: '00:00',
      endTime: '00:00',
      isHoliday: true,
    },
  ];

  const sheets = buildMonthlyScheduleTemplateSheets({
    yearMonth: '2026-12',
    students,
    placements,
    locations,
    locationShifts,
    existingSchedules,
  });

  assert.equal(sheets.length, 2);
  assert.equal(sheets[0].name, 'Jadwal 2026-12');
  assert.ok(sheets[0].titleRows && sheets[0].titleRows.length >= 2);
  assert.match(String(sheets[0].titleRows[0][0]), /DESEMBER 2026 \(2026-12\)/);
  assert.deepEqual(sheets[0].headers.slice(0, 6), [
    'NIS',
    'Nama Siswa',
    'Tempat Praktik',
    'Bulan (YYYY-MM)',
    '1',
    '2',
  ]);
  assert.equal(sheets[0].headers.length, 4 + 31);
  assert.equal(sheets[0].rows[0][3], '2026-12');
  assert.equal(sheets[0].rows[0][4], 1);
  assert.equal(sheets[0].rows[0][5], 2);
  assert.equal(sheets[0].rows[0][6], 3);
  assert.equal(sheets[0].rows[0][7], 4);
  assert.equal(sheets[1].name, 'Kode Shift & Jam');
  assert.match(String(sheets[1].rows[0][1]), /Desember 2026 \(2026-12\)/);
  assert.match(String(sheets[1].rows[7][2]), /06:30-14:30/);

  // Inject an invalid code on day 5 for stu-1 and code 3 on day 1 for stu-2
  sheets[0].rows[0][8] = '9';
  sheets[0].rows[1][4] = 3;

  const wb = buildWorkbookFromSheets(sheets);
  const buffer = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
  const parsedRows = parseSpreadsheetBufferToRows(buffer);
  assert.equal(isMatrixScheduleRows(parsedRows), true);
  assert.equal(detectYearMonthFromMatrixRows(parsedRows), '2026-12');

  // Verify Indonesian month helpers
  assert.equal(formatYearMonthLabelId('2027-01'), 'Januari 2027');
  assert.equal(shiftYearMonth('2026-12', 1), '2027-01');

  // Super Admin (no allowedStudentIds) can upload both stu-1 and stu-2
  const superAdminParsed = parseMatrixMonthlyScheduleRows({
    rows: parsedRows,
    yearMonth: '2026-12',
    students,
    placements,
    locationShifts,
  });
  assert.equal(superAdminParsed.validRows.length, 5);
  assert.equal(superAdminParsed.errors.length, 1);
  assert.match(superAdminParsed.errors[0], /kode shift "9" tidak valid/i);

  const day1 = superAdminParsed.validRows.find((r) => r.studentId === 'stu-1' && r.date === '2026-12-01');
  const day2 = superAdminParsed.validRows.find((r) => r.studentId === 'stu-1' && r.date === '2026-12-02');
  const day3 = superAdminParsed.validRows.find((r) => r.studentId === 'stu-1' && r.date === '2026-12-03');
  const day4 = superAdminParsed.validRows.find((r) => r.studentId === 'stu-1' && r.date === '2026-12-04');
  const stu2Day1 = superAdminParsed.validRows.find((r) => r.studentId === 'stu-2' && r.date === '2026-12-01');

  assert.equal(day1?.shiftName, 'Shift Pagi Hotel');
  assert.equal(day1?.startTime, '06:30');
  assert.equal(day2?.shiftName, 'Middle Kitchen');
  assert.equal(day2?.startTime, '10:30');
  assert.equal(day3?.shiftName, 'Shift Siang FO');
  assert.equal(day3?.startTime, '13:30');
  assert.equal(day4?.isHoliday, true);
  assert.equal(stu2Day1?.shiftName, 'Shift Siang FO');
  assert.equal(stu2Day1?.endTime, '21:30');

  // Verify changing the Bulan (YYYY-MM) cell directly in Excel schedules next month
  const nextMonthSheets = buildMonthlyScheduleTemplateSheets({
    yearMonth: '2026-12',
    students,
    placements,
    locations,
    locationShifts,
    existingSchedules,
  });
  nextMonthSheets[0].rows[1][3] = '2027-01';
  nextMonthSheets[0].rows[1][4] = 2;
  const nextWb = buildWorkbookFromSheets(nextMonthSheets);
  const nextBuf = XLSX.write(nextWb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
  const nextParsedRows = parseSpreadsheetBufferToRows(nextBuf);
  const mixedMonthParsed = parseMatrixMonthlyScheduleRows({
    rows: nextParsedRows,
    yearMonth: '2026-12',
    students,
    placements,
    locationShifts,
  });
  assert.ok(
    mixedMonthParsed.validRows.some((r) => r.studentId === 'stu-2' && r.date === '2027-01-01' && r.shiftName === 'Middle Kitchen')
  );
  assert.ok(
    mixedMonthParsed.validRows.some((r) => r.studentId === 'stu-1' && r.date === '2026-12-01')
  );

  // Scoped user cannot upload out-of-scope students
  const scopedParsed = parseMatrixMonthlyScheduleRows({
    rows: parsedRows,
    yearMonth: '2026-12',
    students,
    placements,
    locationShifts,
    allowedStudentIds: new Set(['stu-1']),
  });
  assert.equal(scopedParsed.validRows.length, 4);
  assert.ok(scopedParsed.errors.some((e) => e.includes('Bagus Pratama')));
});

test('resolveLocationAdminNames and formatPendingAdminConfirmationText return specific admin names', () => {
  const admins: PracticeAdmin[] = [
    { id: 'adm-1', userId: 'ua-1', locationId: 'loc-1', name: 'Ni Luh Putu Sari', position: 'HRD' },
    { id: 'adm-2', userId: 'ua-2', locationId: 'loc-1', name: 'I Ketut Darma', position: 'FO Manager' },
  ];
  assert.equal(
    resolveLocationAdminNames({ locationId: 'loc-1', practiceAdminId: 'adm-1', practiceAdmins: admins }),
    'Ni Luh Putu Sari'
  );
  assert.equal(
    resolveLocationAdminNames({ locationId: 'loc-1', practiceAdmins: admins }),
    'Ni Luh Putu Sari, I Ketut Darma'
  );
  assert.equal(
    formatPendingAdminConfirmationText({ locationId: 'loc-1', practiceAdminId: 'adm-2', practiceAdmins: admins }),
    'Menunggu konfirmasi Admin: I Ketut Darma'
  );
  assert.equal(
    formatPendingAdminConfirmationText({ locationId: 'loc-unknown', practiceAdmins: admins }),
    'Menunggu konfirmasi Admin Tempat Praktik'
  );
});

test('attendance recap filters by student, teacher, admin, location, period and builds Excel with Admin & Teacher signatures', () => {
  const teachers: Teacher[] = [
    { id: 't-1', userId: 'ut-1', nip: '19800101', name: 'Drs. Made Wijaya', department: 'Perhotelan' },
    { id: 't-2', userId: 'ut-2', nip: '19850202', name: 'Komang Dewi, S.Pd', department: 'Perhotelan' },
  ];
  const admins: PracticeAdmin[] = [
    { id: 'adm-1', userId: 'ua-1', locationId: 'loc-1', name: 'Budi Santoso', position: 'FO Manager' },
    { id: 'adm-2', userId: 'ua-2', locationId: 'loc-2', name: 'Ni Luh Putu Sari', position: 'HRD' },
  ];
  const locations: PracticeLocation[] = [
    {
      id: 'loc-1',
      name: 'Hotel Maya Sanur',
      industrySector: 'Perhotelan',
      address: 'Sanur',
      latitude: -8.69,
      longitude: 115.26,
      radiusMeters: 150,
      dynamicQrCode: 'QR1',
      qrUpdatedAt: '2026-12-01T00:00:00Z',
    },
    {
      id: 'loc-2',
      name: 'The Mulia Nusa Dua',
      industrySector: 'Resort',
      address: 'Nusa Dua',
      latitude: -8.81,
      longitude: 115.22,
      radiusMeters: 200,
      dynamicQrCode: 'QR2',
      qrUpdatedAt: '2026-12-01T00:00:00Z',
    },
  ];
  const students: Student[] = [
    { id: 'stu-1', userId: 'us-1', nis: '26001', name: 'Raka Pratama', className: 'XII P1', major: 'Perhotelan', teacherId: 't-1' },
    { id: 'stu-2', userId: 'us-2', nis: '26002', name: 'Alya Putri', className: 'XII P2', major: 'Perhotelan', teacherId: 't-2' },
  ];
  const placements: StudentPlacement[] = [
    {
      id: 'plc-1',
      studentId: 'stu-1',
      locationId: 'loc-1',
      practiceAdminId: 'adm-1',
      teacherId: 't-1',
      startDate: '2026-11-01',
      endDate: '2027-02-28',
      practiceDays: [1, 2, 3, 4, 5, 6],
      shiftName: 'Pagi',
      checkInStart: '08:00',
      checkOutEnd: '16:00',
      radiusMeters: 150,
      status: 'Aktif',
    },
    {
      id: 'plc-2',
      studentId: 'stu-2',
      locationId: 'loc-2',
      practiceAdminId: 'adm-2',
      teacherId: 't-2',
      startDate: '2026-11-01',
      endDate: '2027-02-28',
      practiceDays: [1, 2, 3, 4, 5, 6],
      shiftName: 'Middle',
      checkInStart: '10:00',
      checkOutEnd: '18:00',
      radiusMeters: 200,
      status: 'Aktif',
    },
  ];
  const records: AttendanceRecord[] = [
    {
      id: 'att-1',
      studentId: 'stu-1',
      placementId: 'plc-1',
      locationId: 'loc-1',
      date: '2026-12-08',
      shiftName: 'Pagi',
      taskRole: 'Receptionist',
      checkInTime: '07:55',
      checkOutTime: '16:10',
      checkOutStatus: 'Tepat Waktu',
      overtimeMinutes: 0,
      checkInLat: -8.69,
      checkInLng: 115.26,
      checkInAccuracyMeters: 12,
      distanceMeters: 20,
      deviceInfo: 'Mobile',
      qrVerified: true,
      photoProofName: 'foto1.jpg',
      attendanceStatus: 'Hadir',
      validationStatus: 'Valid',
      incompleteWarning: false,
    },
    {
      id: 'att-2',
      studentId: 'stu-1',
      placementId: 'plc-1',
      locationId: 'loc-1',
      date: '2026-11-28',
      shiftName: 'Pagi',
      taskRole: 'Bellboy',
      checkInTime: '08:40',
      checkOutTime: '18:30',
      checkOutStatus: 'Lembur',
      overtimeMinutes: 90,
      checkInLat: -8.69,
      checkInLng: 115.26,
      checkInAccuracyMeters: 15,
      distanceMeters: 35,
      deviceInfo: 'Mobile',
      qrVerified: true,
      photoProofName: 'foto2.jpg',
      attendanceStatus: 'Terlambat',
      validationStatus: 'Menunggu validasi',
      incompleteWarning: false,
    },
    {
      id: 'att-3',
      studentId: 'stu-2',
      placementId: 'plc-2',
      locationId: 'loc-2',
      date: '2026-12-09',
      shiftName: 'Middle',
      taskRole: 'Housekeeping',
      checkInTime: '09:50',
      checkOutTime: '18:00',
      checkOutStatus: 'Tepat Waktu',
      overtimeMinutes: 0,
      checkInLat: -8.81,
      checkInLng: 115.22,
      checkInAccuracyMeters: 10,
      distanceMeters: 18,
      deviceInfo: 'Mobile',
      qrVerified: true,
      photoProofName: 'foto3.jpg',
      attendanceStatus: 'Hadir',
      validationStatus: 'Valid',
      incompleteWarning: false,
    },
  ];

  // Monthly filter scoped by guru t-1 & admin adm-1 & lokasi loc-1 & siswa stu-1
  const filtered = filterAttendanceByRecapCriteria({
    records,
    students,
    placements,
    practiceAdmins: admins,
    studentFilter: 'stu-1',
    teacherFilter: 't-1',
    adminFilter: 'adm-1',
    locationFilter: 'loc-1',
    statusFilter: 'all',
    validationFilter: 'all',
    period: { mode: 'monthly', referenceDate: '2026-12-10', yearMonth: '2026-12' },
    today: '2026-12-22',
  });
  assert.equal(filtered.rangeStart, '2026-12-01');
  assert.equal(filtered.rangeEnd, '2026-12-31');
  assert.equal(filtered.items.length, 1);
  assert.equal(filtered.items[0].id, 'att-1');

  // Custom date range swaps reversed dates safely
  const customFiltered = filterAttendanceByRecapCriteria({
    records,
    students,
    placements,
    practiceAdmins: admins,
    studentFilter: 'all',
    teacherFilter: 'all',
    adminFilter: 'all',
    locationFilter: 'all',
    statusFilter: 'all',
    validationFilter: 'all',
    period: { mode: 'custom', referenceDate: '2026-12-10', yearMonth: '2026-12', startDate: '2026-12-15', endDate: '2026-11-25' },
    today: '2026-12-22',
  });
  assert.equal(customFiltered.items.length, 3);

  const summary = summarizeAttendanceRecap(records, '2026-12-22');
  assert.equal(summary.total, 3);
  assert.equal(summary.hadir, 2);
  assert.equal(summary.terlambat, 1);
  assert.equal(summary.valid, 2);
  assert.equal(summary.menungguValidasi, 1);
  assert.equal(summary.overtimeMinutes, 90);

  const signatories = resolveAttendanceSignatories({
    records: filtered.items,
    students,
    placements,
    teachers,
    practiceAdmins: admins,
    locations,
    teacherFilter: 't-1',
    adminFilter: 'adm-1',
    locationFilter: 'loc-1',
  });
  assert.equal(signatories.adminName, 'Budi Santoso');
  assert.match(signatories.adminSubtitle, /FO Manager.*Hotel Maya Sanur/);
  assert.equal(signatories.teacherName, 'Drs. Made Wijaya');
  assert.equal(signatories.teacherSubtitle, 'NIP. 19800101');

  const sheets = buildAttendanceRecapExcelSheets({
    title: 'Rekap Absen Uji',
    periodLabel: 'Bulanan (2026-12)',
    filterSummary: 'Siswa: Raka Pratama',
    printedDate: '22 Desember 2026',
    signPlaceDate: 'Kubutambahan, 22 Desember 2026',
    today: '2026-12-22',
    summary: summarizeAttendanceRecap(filtered.items, '2026-12-22'),
    signatories,
    records: filtered.items,
    students,
    teachers,
    practiceAdmins: admins,
    locations,
    placements,
  });

  assert.equal(sheets.length, 2);
  assert.equal(sheets[0].name, 'Rekap Absen');
  assert.equal(sheets[0].rows.length, 1);
  const flatFooter = (sheets[0].footerRows ?? []).flat().map(String).join(' | ');
  assert.match(flatFooter, /Admin Tempat Praktik/);
  assert.match(flatFooter, /Guru Pembimbing/);
  assert.match(flatFooter, /Budi Santoso/);
  assert.match(flatFooter, /Drs\. Made Wijaya/);

  // Ensure workbook round-trips cleanly through XLSX writer/parser
  const wb = buildWorkbookFromSheets(sheets);
  const buf = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
  const parsed = parseSpreadsheetBufferToRows(buf);
  const parsedFlat = parsed.flat().join(' ');
  assert.match(parsedFlat, /Budi Santoso/);
  assert.match(parsedFlat, /Drs\. Made Wijaya/);
  assert.match(parsedFlat, /Raka Pratama/);
});

test('journal recap Excel export uses Indonesian status labels and includes Admin & Teacher signature blocks', () => {
  const teachers: Teacher[] = [
    { id: 't-1', userId: 'ut-1', nip: '19800101', name: 'Drs. Made Wijaya', department: 'Perhotelan' },
  ];
  const admins: PracticeAdmin[] = [
    { id: 'adm-1', userId: 'ua-1', locationId: 'loc-1', name: 'Budi Santoso', position: 'FO Manager' },
  ];
  const locations: PracticeLocation[] = [
    {
      id: 'loc-1',
      name: 'Hotel Maya Sanur',
      industrySector: 'Perhotelan',
      address: 'Sanur',
      latitude: -8.69,
      longitude: 115.26,
      radiusMeters: 150,
      dynamicQrCode: 'QR1',
      qrUpdatedAt: '2026-12-01T00:00:00Z',
    },
  ];
  const students: Student[] = [
    { id: 'stu-1', userId: 'us-1', nis: '26001', name: 'Raka Pratama', className: 'XII P1', major: 'Perhotelan', teacherId: 't-1' },
  ];
  const placements: StudentPlacement[] = [
    {
      id: 'plc-1',
      studentId: 'stu-1',
      locationId: 'loc-1',
      practiceAdminId: 'adm-1',
      teacherId: 't-1',
      startDate: '2026-12-01',
      endDate: '2027-02-28',
      practiceDays: [1, 2, 3, 4, 5, 6],
      shiftName: 'Pagi',
      checkInStart: '08:00',
      checkOutEnd: '16:00',
      radiusMeters: 150,
      status: 'Aktif',
    },
  ];
  const journals: DailyJournal[] = [
    {
      id: 'j-1',
      studentId: 'stu-1',
      placementId: 'plc-1',
      locationId: 'loc-1',
      date: '2026-12-05',
      periodStartDate: '2026-12-01',
      periodEndDate: '2026-12-05',
      shiftName: 'Pagi',
      competency: 'Check-in Tamu VIP',
      activities: 'Melayani tamu check-in dan verifikasi reservasi.',
      outcomes: 'Proses lancar tanpa komplain.',
      status: 'Reviewed by Admin',
    } as DailyJournal,
  ];
  const reviews: JournalReview[] = [
    {
      id: 'r-1',
      journalId: 'j-1',
      reviewerUserId: 'ua-1',
      reviewerName: 'Budi Santoso',
      reviewerRole: 'admin_industri',
      comment: 'Bagus',
      starRating: 5,
      verdict: 'Reviewed',
      createdAt: '2026-12-06T09:00:00Z',
    },
  ];

  const signatories = resolveJournalSignatories({
    journals,
    students,
    placements,
    teachers,
    practiceAdmins: admins,
    locations,
    teacherFilter: 'all',
    adminFilter: 'all',
    locationFilter: 'all',
  });
  const sheets = buildJournalRecapExcelSheets({
    title: 'Rekap Jurnal Uji',
    periodLabel: 'Bulanan (2026-12)',
    filterSummary: 'Semua',
    printedDate: '23 Desember 2026',
    signPlaceDate: 'Kubutambahan, 23 Desember 2026',
    signatories,
    journals,
    reviews,
    students,
    teachers,
    practiceAdmins: admins,
    locations,
    placements,
    activityLogs: [
      {
        id: 'log-j1',
        timestamp: '2026-12-06T11:00:00Z',
        userId: 'us-1',
        userName: 'Raka Pratama',
        userRole: 'siswa',
        module: 'Jurnal',
        action: 'Revisi Jurnal',
        recordId: 'j-1',
        beforeData: '2026-12-05 · Check-in Tamu (Submitted)',
        afterData: '2026-12-05 · Check-in Tamu VIP (Submitted)',
        reason: 'Melengkapi detail VIP',
        ipAddress: '127.0.0.1',
        device: 'Browser',
        result: 'Berhasil',
        isFlagged: true,
      },
    ],
  });

  assert.equal(sheets[0].name, 'Rekap Jurnal');
  assert.equal(sheets[0].headers[15], 'Validator & Catatan Kepentingan');
  assert.equal(sheets[0].headers[17], 'Riwayat Perubahan (Asli → Baru)');
  assert.match(String(sheets[0].rows[0][15]), /Budi Santoso \(Admin Industri\)/);
  assert.equal(sheets[0].rows[0][16], 'Disetujui Admin (Menunggu Guru)');
  assert.match(String(sheets[0].rows[0][17]), /Asli \[.*Check-in Tamu.*\] → Baru \[.*Check-in Tamu VIP.*\]/);

  // Verify Super Admin override attribution and interest note appear in Excel export
  const saSheets = buildJournalRecapExcelSheets({
    title: 'Rekap Jurnal SA',
    periodLabel: 'Bulanan (2026-12)',
    filterSummary: 'Semua',
    printedDate: '1 Januari 2027',
    signPlaceDate: 'Kubutambahan, 1 Januari 2027',
    signatories,
    journals,
    reviews: [
      {
        id: 'r-sa',
        journalId: 'j-1',
        reviewerUserId: 'usr-sa',
        reviewerName: 'I Kadek Wihendradinata [Super Admin]',
        reviewerRole: 'admin_industri',
        comment: '[Kepentingan Super Admin: Admin hotel berhalangan] Sudah diperiksa',
        starRating: 4,
        verdict: 'Reviewed',
        createdAt: '2027-01-01T08:00:00Z',
      },
    ],
    students,
    teachers,
    practiceAdmins: admins,
    locations,
    placements,
  });
  assert.match(
    String(saSheets[0].rows[0][15]),
    /Super Admin a\.n\. Admin Industri.*Kepentingan: Admin hotel berhalangan/
  );

  const flatFooter = (sheets[0].footerRows ?? []).flat().map(String).join(' | ');
  assert.match(flatFooter, /Admin Tempat Praktik/);
  assert.match(flatFooter, /Guru Pembimbing/);
  assert.match(flatFooter, /Budi Santoso/);
  assert.match(flatFooter, /Drs\. Made Wijaya/);
});


