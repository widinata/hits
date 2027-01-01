import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  addDaysIso,
  buildRecordEditHistoryMap,
  computeJournalStarSummary,
  formatRecordEditHistoryText,
  formatYearMonthLabelId,
  getEffectiveAttendanceStatus,
  isMatrixScheduleRows,
  MATRIX_SHIFT_CODES,
  resolveLocationShiftByCode,
  resolveShiftCodeFromSchedule,
  summarizeJournalValidators,
  type AttendanceRecapSummary,
  type RecapSignatoryInfo,
} from '../domain/rules';
import type {
  ActivityLog,
  AttendanceRecord,
  AttendanceValidation,
  DailyJournal,
  JournalReview,
  LocationShift,
  PracticeAdmin,
  PracticeLocation,
  PracticeSchedule,
  Student,
  StudentPlacement,
  Teacher,
  WarningItem,
} from '../domain/types';

export type ExcelCellValue = string | number | boolean | null | undefined;

export interface ExcelSheetData {
  name: string;
  titleRows?: ExcelCellValue[][];
  headers: string[];
  rows: ExcelCellValue[][];
  footerRows?: ExcelCellValue[][];
}

const MAX_SPREADSHEET_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_SPREADSHEET_EXT = /\.(xlsx|xls|csv|txt)$/i;

/**
 * Neutralizes spreadsheet formula injection (CWE-1236) for string values starting with =, +, -, @, tab, or CR.
 * Numeric values stay numeric so Excel sums/averages still work cleanly.
 */
export function sanitizeExcelCellValue(value: ExcelCellValue): string | number | boolean {
  if (value === null || value === undefined) return '';
  if (typeof value === 'number') return Number.isFinite(value) ? value : '';
  if (typeof value === 'boolean') return value;
  const str = String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    return `'${str}`;
  }
  return str;
}

export function sanitizeSheetName(raw: string): string {
  const cleaned = String(raw || 'Sheet1')
    .replace(/[\\/?*[\]:]/g, ' ')
    .trim();
  return (cleaned || 'Sheet1').slice(0, 31);
}

export function buildWorkbookFromSheets(sheets: ExcelSheetData[]): XLSX.WorkBook {
  const wb = XLSX.utils.book_new();
  for (const sheet of sheets) {
    const aoa: (string | number | boolean)[][] = [
      ...(sheet.titleRows ?? []).map((row) => row.map((cell) => sanitizeExcelCellValue(cell))),
      sheet.headers.map((h) => sanitizeExcelCellValue(h)),
      ...sheet.rows.map((row) => row.map((cell) => sanitizeExcelCellValue(cell))),
      ...(sheet.footerRows ?? []).map((row) => row.map((cell) => sanitizeExcelCellValue(cell))),
    ];
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    // Auto-calculate readable column widths capped reasonably.
    ws['!cols'] = sheet.headers.map((header, colIdx) => {
      let maxLen = String(header).length;
      for (const row of sheet.rows.slice(0, 200)) {
        const len = String(row[colIdx] ?? '').length;
        if (len > maxLen) maxLen = len;
      }
      return { wch: Math.min(48, Math.max(12, maxLen + 3)) };
    });
    XLSX.utils.book_append_sheet(wb, ws, sanitizeSheetName(sheet.name));
  }
  return wb;
}

export function downloadExcelWorkbook(filename: string, sheets: ExcelSheetData[]): void {
  const safeName = filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`;
  const wb = buildWorkbookFromSheets(sheets);
  XLSX.writeFile(wb, safeName);
}

/**
 * Converts a 2D array of rows into RFC4180-safe CSV lines for existing single-source parsers.
 */
export function rowsToCsvText(rows: unknown[][]): string {
  return rows
    .filter((r) => Array.isArray(r) && r.some((cell) => String(cell ?? '').trim() !== ''))
    .map((row) =>
      row
        .map((cell) => {
          const text = String(cell ?? '').replace(/\r?\n/g, ' ').trim();
          if (/[",]/.test(text)) {
            return `"${text.replace(/"/g, '""')}"`;
          }
          return text;
        })
        .join(',')
    )
    .join('\n');
}

export function parseSpreadsheetBufferToRows(buffer: ArrayBuffer | Uint8Array): string[][] {
  const wb = XLSX.read(buffer, { type: 'array', raw: false });
  const firstSheetName = wb.SheetNames[0];
  if (!firstSheetName) return [];
  const ws = wb.Sheets[firstSheetName];
  if (!ws) return [];
  const rawRows = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, defval: '' });
  return rawRows.map((row) =>
    Array.isArray(row) ? row.map((cell) => String(cell ?? '').trim()) : []
  );
}

export async function parseSpreadsheetFile(
  file: File,
  options?: { defaultRoleIfStudentSheet?: boolean; preferScheduleSheet?: boolean }
): Promise<
  | { ok: true; csvText: string; rows: string[][]; rowCount: number; sheetName: string }
  | { ok: false; message: string }
> {
  if (!ALLOWED_SPREADSHEET_EXT.test(file.name)) {
    return {
      ok: false,
      message: 'Format file tidak didukung. Gunakan file Excel (.xlsx / .xls) atau .csv.',
    };
  }
  if (file.size > MAX_SPREADSHEET_BYTES) {
    return {
      ok: false,
      message: 'Ukuran file melebihi batas maksimal 5 MB.',
    };
  }

  try {
    const ext = file.name.toLowerCase();
    const wb =
      ext.endsWith('.csv') || ext.endsWith('.txt')
        ? XLSX.read(await file.text(), { type: 'string', raw: false })
        : XLSX.read(await file.arrayBuffer(), { type: 'array', raw: false });

    const readSheetRows = (name: string): string[][] => {
      const ws = wb.Sheets[name];
      if (!ws) return [];
      return XLSX.utils
        .sheet_to_json<unknown[]>(ws, { header: 1, defval: '' })
        .map((r) => (Array.isArray(r) ? r.map((c) => String(c ?? '').trim()) : []));
    };

    let sheetName = wb.SheetNames[0] ?? '';
    let rows = sheetName ? readSheetRows(sheetName) : [];

    if (options?.preferScheduleSheet && wb.SheetNames.length > 1) {
      let chosenName = sheetName;
      let chosenRows = rows;
      for (const candidateName of wb.SheetNames) {
        const lowerName = candidateName.toLowerCase();
        if (lowerName.includes('kode shift') || lowerName.includes('panduan') || lowerName.includes('legend')) {
          continue;
        }
        const candRows = readSheetRows(candidateName).filter((r) =>
          r.some((cell) => cell.trim() !== '')
        );
        if (isMatrixScheduleRows(candRows)) {
          chosenName = candidateName;
          chosenRows = candRows;
          break;
        }
        if (lowerName.includes('jadwal') && candRows.length > 1) {
          chosenName = candidateName;
          chosenRows = candRows;
        }
      }
      sheetName = chosenName;
      rows = chosenRows;
    }

    const nonEmpty = rows.filter((r) => r.some((cell) => cell.trim() !== ''));
    if (nonEmpty.length === 0) {
      return { ok: false, message: 'File spreadsheet kosong atau tidak memiliki baris data.' };
    }

    // Optional: if user uploaded a student-only Excel sheet without a "Role" column,
    // map recognized headers cleanly to parseBulkUsersCsv column order.
    let finalRows = nonEmpty;
    if (options?.defaultRoleIfStudentSheet && nonEmpty.length > 0) {
      const headerLower = nonEmpty[0].map((h) => h.toLowerCase());
      const hasRoleCol = headerLower.some((h) => h.includes('role') || h.includes('peran'));
      const hasNamaCol = headerLower.some((h) => h.includes('nama'));
      const hasEmailCol = headerLower.some((h) => h.includes('email'));
      if (!hasRoleCol && hasNamaCol && hasEmailCol) {
        const findIdx = (patterns: string[]) =>
          headerLower.findIndex((h) => patterns.some((p) => h.includes(p)));
        const idxName = findIdx(['nama']);
        const idxEmail = findIdx(['email']);
        const idxNis = findIdx(['nis', 'nip', 'identitas', 'id']);
        const idxPhone = findIdx(['telepon', 'telp', 'hp', 'phone', 'wa']);
        const idxClass = findIdx(['kelas', 'jabatan', 'extra']);
        const idxPass = findIdx(['password', 'sandi']);
        finalRows = [
          ['Role', 'Nama', 'Email', 'NIS/NIP', 'Telepon', 'Kelas/Jabatan', 'Password'],
          ...nonEmpty.slice(1).map((r) => [
            'siswa',
            idxName >= 0 ? r[idxName] ?? '' : '',
            idxEmail >= 0 ? r[idxEmail] ?? '' : '',
            idxNis >= 0 ? r[idxNis] ?? '' : '',
            idxPhone >= 0 ? r[idxPhone] ?? '' : '',
            idxClass >= 0 ? r[idxClass] ?? '' : '',
            idxPass >= 0 ? r[idxPass] ?? '' : '',
          ]),
        ];
      }
    }

    const csvText = rowsToCsvText(finalRows);
    return {
      ok: true,
      csvText,
      rows: finalRows,
      rowCount: Math.max(0, finalRows.length - 1),
      sheetName,
    };
  } catch (err: any) {
    return {
      ok: false,
      message: err?.message || 'Gagal membaca file Excel. Pastikan file tidak rusak atau terkunci password.',
    };
  }
}

export function downloadBulkStudentsTemplateExcel(): void {
  downloadExcelWorkbook('template-impor-siswa-hits.xlsx', [
    {
      name: 'Template Siswa',
      headers: [
        'Role',
        'Nama Lengkap',
        'Email',
        'NIS (Kunci Unik Siswa)',
        'Telepon',
        'Kelas / Jurusan (X-XII P1-P8)',
        'Password Awal',
      ],
      rows: [
        [
          'siswa',
          'Ni Putu Ayu Lestari',
          'ayu.lestari@smkn1kubutambahan.sch.id',
          '26101',
          '081234567890',
          'XII P1',
          'Hits2026!',
        ],
        [
          'siswa',
          'I Made Bagus Pratama',
          'bagus.pratama@smkn1kubutambahan.sch.id',
          '26102',
          '081298765432',
          'XI P2',
          'Hits2026!',
        ],
      ],
    },
    {
      name: 'Panduan Pengisian',
      headers: ['Kolom', 'Keterangan'],
      rows: [
        ['Role', 'Isi "siswa" (atau "guru" / "admin_industri" jika impor multi-role).'],
        ['Nama Lengkap', 'Minimal 3 karakter.'],
        ['Email', 'Harus unik dan berformat email valid.'],
        ['NIS (Kunci Unik Siswa)', 'Nomor Induk Siswa minimal 4 karakter dan unik anti-duplikat. Untuk admin_industri boleh dikosongkan karena kode unik dibuat otomatis (adminhits0001, dst.).'],
        ['Telepon', 'Nomor aktif / WhatsApp.'],
        ['Kelas / Jurusan', 'Contoh: X P1, XI P4, XII P8.'],
        ['Password Awal', 'Kosongkan untuk memakai kata sandi sementara standar.'],
      ],
    },
  ]);
}

export function buildMonthlyScheduleTemplateSheets(params: {
  yearMonth: string;
  students: Student[];
  placements: StudentPlacement[];
  locations: PracticeLocation[];
  locationShifts?: LocationShift[];
  existingSchedules?: PracticeSchedule[];
}): ExcelSheetData[] {
  const safeMonth = /^\d{4}-\d{2}$/.test(params.yearMonth)
    ? params.yearMonth
    : new Date().toISOString().slice(0, 7);
  const monthLabel = formatYearMonthLabelId(safeMonth);
  const [yearNum, monthNum] = safeMonth.split('-').map(Number);
  const daysInMonth = new Date(yearNum, monthNum, 0).getDate();
  const dayHeaders = Array.from({ length: daysInMonth }, (_, i) => String(i + 1));

  const scheduleLookup = new Map<string, PracticeSchedule>();
  for (const sch of params.existingSchedules ?? []) {
    if (sch.date.startsWith(safeMonth)) {
      scheduleLookup.set(`${sch.studentId}::${sch.date}`, sch);
    }
  }

  const rows: ExcelCellValue[][] = [];
  for (const stu of params.students) {
    const plc =
      params.placements.find((p) => p.studentId === stu.id && p.status === 'Aktif') ??
      params.placements.find(
        (p) => p.studentId === stu.id && p.status === 'Menunggu Validasi Admin'
      );
    if (!plc) continue;
    const locName =
      params.locations.find((l) => l.id === plc.locationId)?.name ?? plc.locationId;
    const dayCells: ExcelCellValue[] = [];
    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${safeMonth}-${String(d).padStart(2, '0')}`;
      const existing = scheduleLookup.get(`${stu.id}::${dateStr}`);
      if (existing) {
        const code = resolveShiftCodeFromSchedule({
          shiftName: existing.shiftName,
          startTime: existing.startTime,
          isHoliday: existing.isHoliday,
        });
        dayCells.push(code ? Number(code) : '');
      } else {
        dayCells.push('');
      }
    }
    rows.push([stu.nis, stu.name, locName, safeMonth, ...dayCells]);
  }

  if (rows.length === 0) {
    const samplePattern = [1, 1, 2, 3, 3, 4, 1];
    rows.push([
      '26101',
      'Nama Siswa Contoh',
      params.locations[0]?.name ?? 'Nama Tempat Praktik',
      safeMonth,
      ...dayHeaders.map((_, idx) => samplePattern[idx % samplePattern.length]),
    ]);
  }

  const legendRows: ExcelCellValue[][] = [
    ['Periode Template', `${monthLabel} (${safeMonth})`, `Jumlah hari: ${daysInMonth} hari. Untuk menyusun jadwal bulan berikutnya, ubah isi kolom "Bulan (YYYY-MM)" (contoh: 2027-01) lalu unggah kembali.`],
    ['Kode 1', 'Pagi', 'Mengikuti jam shift Pagi yang telah diatur admin masing-masing lokasi.'],
    ['Kode 2', 'Middle', 'Mengikuti jam shift Middle yang telah diatur admin masing-masing lokasi.'],
    ['Kode 3', 'Siang', 'Mengikuti jam shift Siang/Afternoon yang telah diatur admin masing-masing lokasi.'],
    ['Kode 4', 'Libur', 'Hari libur / Off Duty (00:00 - 00:00).'],
    ['Kosong', 'Lewati', 'Kosongkan sel jika tanggal tersebut tidak ingin diubah.'],
    ['---', '---', '---'],
  ];

  const allLocShifts = params.locationShifts ?? [];
  for (const loc of params.locations) {
    const locShifts = allLocShifts.filter((s) => s.locationId === loc.id);
    const summary = MATRIX_SHIFT_CODES.map((spec) => {
      const resolved = resolveLocationShiftByCode(spec.code, locShifts);
      return resolved.isHoliday
        ? `${spec.code}=${spec.label} (Off)`
        : `${spec.code}=${resolved.shiftName} (${resolved.startTime}-${resolved.endTime}${resolved.configured ? '' : '*'})`;
    }).join(' | ');
    legendRows.push([loc.name, `${locShifts.length} shift terdaftar`, summary]);
  }

  return [
    {
      name: `Jadwal ${safeMonth}`,
      titleRows: [
        [`JADWAL SHIFT BULANAN SIMAPRAKTIK HITS — ${monthLabel.toUpperCase()} (${safeMonth})`],
        [
          'Bulan Jadwal:',
          safeMonth,
          'Keterangan:',
          `${monthLabel} (${daysInMonth} hari)`,
          'Kode: 1=Pagi | 2=Middle | 3=Siang | 4=Libur | Kosong=Lewati',
        ],
      ],
      headers: ['NIS', 'Nama Siswa', 'Tempat Praktik', 'Bulan (YYYY-MM)', ...dayHeaders],
      rows,
    },
    {
      name: 'Kode Shift & Jam',
      headers: ['Kode / Lokasi', 'Keterangan', 'Jam Shift (Acuan Admin)'],
      rows: legendRows,
    },
  ];
}

export function downloadMonthlyScheduleTemplateExcel(params: {
  yearMonth: string;
  students: Student[];
  placements: StudentPlacement[];
  locations: PracticeLocation[];
  locationShifts?: LocationShift[];
  existingSchedules?: PracticeSchedule[];
}): void {
  const safeMonth = /^\d{4}-\d{2}$/.test(params.yearMonth)
    ? params.yearMonth
    : new Date().toISOString().slice(0, 7);
  const slug = formatYearMonthLabelId(safeMonth).toLowerCase().replace(/\s+/g, '-');
  const sheets = buildMonthlyScheduleTemplateSheets(params);
  downloadExcelWorkbook(`template-jadwal-shift-${safeMonth}-${slug}.xlsx`, sheets);
}

export interface StudentHistoryPdfParams {
  student: Student;
  placement?: StudentPlacement | null;
  location?: PracticeLocation | null;
  teacher?: Teacher | null;
  adminName?: string | null;
  attendanceRecords: AttendanceRecord[];
  journals: DailyJournal[];
  validations: AttendanceValidation[];
  reviews: JournalReview[];
  warnings?: WarningItem[];
  periodLabel?: string;
}

/**
 * Generates and directly downloads a clean, multi-section Student History PDF report
 * using jsPDF + jspdf-autotable (works cleanly inside sandboxed iframes without window.open/print).
 */
export function downloadStudentHistoryPdf(params: StudentHistoryPdfParams): string {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 14;

  // Header Banner
  doc.setFillColor(17, 34, 56); // Deep navy
  doc.rect(0, 0, pageWidth, 30, 'F');
  doc.setFillColor(201, 154, 59); // Balinese gold accent bar
  doc.rect(0, 30, pageWidth, 1.8, 'F');

  doc.setTextColor(230, 199, 122);
  doc.setFontSize(8);
  doc.setFont('helvetica', 'bold');
  doc.text('PEMERINTAH PROVINSI BALI · DINAS PENDIDIKAN', margin, 10);

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(14);
  doc.text('LAPORAN RIWAYAT PRAKTIK KERJA LAPANGAN (PKL)', margin, 18);

  doc.setTextColor(226, 232, 240);
  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.text(
    'SMK Negeri 1 Kubutambahan · Program HITS (Hospitality Integrated Triangle System)',
    margin,
    24.5
  );

  // Student Identity Box
  let y = 38;
  doc.setTextColor(17, 34, 56);
  doc.setFontSize(10.5);
  doc.setFont('helvetica', 'bold');
  doc.text('1. Identitas Siswa & Penempatan', margin, y);
  y += 3;

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    theme: 'grid',
    styles: { fontSize: 8.5, cellPadding: 2.3, textColor: [30, 41, 59] },
    columnStyles: {
      0: { fontStyle: 'bold', fillColor: [248, 250, 252], cellWidth: 38 },
      1: { cellWidth: 55 },
      2: { fontStyle: 'bold', fillColor: [248, 250, 252], cellWidth: 36 },
      3: { cellWidth: 'auto' },
    },
    body: [
      ['Nama Lengkap', params.student.name, 'NIS (Kunci Unik)', params.student.nis],
      ['Kelas', params.student.className, 'Jurusan', params.student.major || '-'],
      [
        'Tempat Praktik',
        params.location?.name || 'Belum ditempatkan',
        'Periode Laporan',
        params.periodLabel || 'Seluruh Riwayat Aktif',
      ],
      [
        'Divisi / Shift',
        params.placement
          ? `${params.placement.assignedDivision || '-'} / ${params.placement.shiftName} (${params.placement.checkInStart}-${params.placement.checkOutEnd})`
          : '-',
        'Guru Pembimbing',
        params.teacher?.name || '-',
      ],
      [
        'Admin Industri',
        params.adminName || '-',
        'Status Penempatan',
        params.placement?.status || 'Belum Aktif',
      ],
    ],
  });

  y = (doc as any).lastAutoTable.finalY + 7;

  // Attendance Summary Counts
  const sortedAtt = [...params.attendanceRecords].sort((a, b) => b.date.localeCompare(a.date));
  const counts = {
    hadir: sortedAtt.filter((a) => a.attendanceStatus === 'Hadir').length,
    terlambat: sortedAtt.filter((a) => a.attendanceStatus === 'Terlambat').length,
    tugasLuar: sortedAtt.filter((a) => a.attendanceStatus === 'Tugas Luar').length,
    izinSakit: sortedAtt.filter((a) => a.attendanceStatus === 'Izin' || a.attendanceStatus === 'Sakit').length,
    alpa: sortedAtt.filter((a) => a.attendanceStatus === 'Alpa').length,
  };

  doc.setFontSize(10.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(17, 34, 56);
  doc.text('2. Ringkasan Kehadiran & Nilai Kompetensi', margin, y);
  y += 3;

  const avgScore = (() => {
    if (params.validations.length === 0) return '-';
    const total = params.validations.reduce(
      (acc, v) =>
        acc + (v.scores.sikap + v.scores.disiplin + v.scores.keterampilan + v.scores.inisiatif) / 4,
      0
    );
    return (total / params.validations.length).toFixed(2);
  })();
  const ratedReviews = params.reviews.filter((r) => typeof r.starRating === 'number');
  const avgStar =
    ratedReviews.length > 0
      ? (
          ratedReviews.reduce((acc, r) => acc + (r.starRating || 0), 0) / ratedReviews.length
        ).toFixed(2)
      : '-';

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    theme: 'grid',
    styles: { fontSize: 8.5, halign: 'center', cellPadding: 2.5 },
    headStyles: { fillColor: [30, 58, 95], textColor: 255, fontSize: 8 },
    head: [['Hadir', 'Terlambat', 'Tugas Luar', 'Izin/Sakit', 'Alpa', 'Jurnal', 'Rata Nilai', 'Rata Bintang']],
    body: [
      [
        counts.hadir,
        counts.terlambat,
        counts.tugasLuar,
        counts.izinSakit,
        counts.alpa,
        params.journals.length,
        avgScore,
        avgStar === '-' ? '-' : `${avgStar} / 5`,
      ],
    ],
  });

  y = (doc as any).lastAutoTable.finalY + 7;

  // Attendance History Table
  doc.setFontSize(10.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(17, 34, 56);
  doc.text(`3. Riwayat Absensi (${sortedAtt.length} Catatan)`, margin, y);
  y += 3;

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    theme: 'striped',
    styles: { fontSize: 7.5, cellPadding: 2, overflow: 'linebreak' },
    headStyles: { fillColor: [17, 34, 56], textColor: 255 },
    head: [['Tanggal', 'Shift', 'Peran Tugas', 'Masuk', 'Pulang', 'Status', 'Validasi']],
    body:
      sortedAtt.length > 0
        ? sortedAtt.slice(0, 60).map((a) => [
            a.date,
            a.shiftName,
            a.taskRole || '-',
            a.checkInTime || '-',
            a.checkOutTime || '-',
            a.attendanceStatus,
            a.validationStatus,
          ])
        : [['-', '-', 'Belum ada riwayat absensi', '-', '-', '-', '-']],
  });

  y = (doc as any).lastAutoTable.finalY + 7;

  // Journal History Table
  const sortedJrn = [...params.journals].sort((a, b) => b.date.localeCompare(a.date));
  const reviewByJournal = new Map<string, JournalReview[]>();
  for (const r of params.reviews) {
    const arr = reviewByJournal.get(r.journalId) ?? [];
    arr.push(r);
    reviewByJournal.set(r.journalId, arr);
  }

  if (y > 240) {
    doc.addPage();
    y = 18;
  }
  doc.setFontSize(10.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(17, 34, 56);
  doc.text(`4. Riwayat Jurnal Praktik (${sortedJrn.length} Catatan)`, margin, y);
  y += 3;

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    theme: 'striped',
    styles: { fontSize: 7.5, cellPadding: 2, overflow: 'linebreak' },
    headStyles: { fillColor: [154, 107, 22], textColor: 255 },
    head: [['Periode / Tgl', 'Kompetensi', 'Ringkasan Kegiatan', 'Status', 'Bintang']],
    body:
      sortedJrn.length > 0
        ? sortedJrn.slice(0, 50).map((j) => {
            const revs = reviewByJournal.get(j.id) ?? [];
            const latestStar = revs.find((r) => typeof r.starRating === 'number')?.starRating;
            const period =
              j.periodStartDate && j.periodEndDate
                ? `${j.periodStartDate} s/d ${j.periodEndDate}`
                : j.date;
            return [
              period,
              j.competency,
              j.activities.slice(0, 140),
              j.status,
              latestStar ? `${latestStar}/5` : '-',
            ];
          })
        : [['-', '-', 'Belum ada riwayat jurnal', '-', '-']],
  });

  y = (doc as any).lastAutoTable.finalY + 7;

  // Competency Scores Table
  if (params.validations.length > 0) {
    if (y > 240) {
      doc.addPage();
      y = 18;
    }
    doc.setFontSize(10.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(17, 34, 56);
    doc.text(`5. Detail Nilai Kompetensi (${params.validations.length} Validasi)`, margin, y);
    y += 3;

    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      theme: 'striped',
      styles: { fontSize: 7.5, cellPadding: 2 },
      headStyles: { fillColor: [21, 128, 61], textColor: 255 },
      head: [['Tanggal Validasi', 'Sikap', 'Disiplin', 'Keterampilan', 'Inisiatif', 'Rata-rata', 'Catatan']],
      body: params.validations.slice(0, 40).map((v) => {
        const avg = (
          (v.scores.sikap + v.scores.disiplin + v.scores.keterampilan + v.scores.inisiatif) /
          4
        ).toFixed(2);
        return [
          v.validatedAt.slice(0, 10),
          v.scores.sikap,
          v.scores.disiplin,
          v.scores.keterampilan,
          v.scores.inisiatif,
          avg,
          (v.notes || '-').slice(0, 80),
        ];
      }),
    });
    y = (doc as any).lastAutoTable.finalY + 7;
  }

  // Warnings Table (if any)
  if (params.warnings && params.warnings.length > 0) {
    if (y > 245) {
      doc.addPage();
      y = 18;
    }
    doc.setFontSize(10.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(153, 27, 27);
    doc.text(`Catatan Peringatan / Pembinaan (${params.warnings.length})`, margin, y);
    y += 3;

    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      theme: 'grid',
      styles: { fontSize: 7.5, cellPadding: 2 },
      headStyles: { fillColor: [185, 28, 28], textColor: 255 },
      head: [['Prioritas', 'Kategori', 'Judul', 'Status']],
      body: params.warnings.map((w) => [w.priority, w.category, w.title, w.status]),
    });
  }

  // Footer with page numbers
  const totalPages = doc.getNumberOfPages();
  const printedAt = new Date().toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(
      `Dicetak dari SimaPraktik HITS · SMKN 1 Kubutambahan · ${printedAt}`,
      margin,
      doc.internal.pageSize.getHeight() - 8
    );
    doc.text(
      `Halaman ${p} / ${totalPages}`,
      pageWidth - margin,
      doc.internal.pageSize.getHeight() - 8,
      { align: 'right' }
    );
  }

  const slug = params.student.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40);
  const filename = `riwayat-siswa-${params.student.nis}-${slug || 'pkl'}.pdf`;
  doc.save(filename);
  return filename;
}

export interface AttendanceRecapExportRow {
  no: number;
  date: string;
  shiftName: string;
  studentName: string;
  studentNis: string;
  className: string;
  locationName: string;
  teacherName: string;
  adminName: string;
  taskRole: string;
  checkInTime: string;
  checkOutTime: string;
  checkOutStatus: string;
  attendanceStatus: string;
  validationStatus: string;
  distanceMeters: number | string;
  overtimeMinutes: number;
  note: string;
  editHistory: string;
}

export interface AttendanceRecapExportParams {
  title: string;
  periodLabel: string;
  filterSummary: string;
  printedDate: string;
  signPlaceDate: string;
  today: string;
  summary: AttendanceRecapSummary;
  signatories: RecapSignatoryInfo;
  records: AttendanceRecord[];
  students: Student[];
  teachers: Teacher[];
  practiceAdmins: PracticeAdmin[];
  locations: PracticeLocation[];
  placements: StudentPlacement[];
  activityLogs?: ActivityLog[];
  filenameSlug?: string;
}

export function buildAttendanceRecapExportRows(
  params: Pick<
    AttendanceRecapExportParams,
    'records' | 'students' | 'teachers' | 'practiceAdmins' | 'locations' | 'placements' | 'today' | 'activityLogs'
  >
): AttendanceRecapExportRow[] {
  const editHistoryMap = buildRecordEditHistoryMap(params.activityLogs, ['Absensi', 'Validasi']);
  return params.records.map((rec, idx) => {
    const stu = params.students.find((s) => s.id === rec.studentId);
    const loc = params.locations.find((l) => l.id === rec.locationId);
    const plc =
      params.placements.find((p) => p.id === rec.placementId) ??
      params.placements.find((p) => p.studentId === rec.studentId && p.locationId === rec.locationId) ??
      params.placements.find((p) => p.studentId === rec.studentId && p.status === 'Aktif');
    const tch = params.teachers.find((t) => t.id === (plc?.teacherId || stu?.teacherId));
    const adm =
      params.practiceAdmins.find((a) => a.id === plc?.practiceAdminId) ??
      params.practiceAdmins.find((a) => a.locationId === rec.locationId);
    const effStatus = getEffectiveAttendanceStatus(rec, params.today);
    const noteParts = [
      rec.attendanceType === 'tugas_luar' ? `Tugas Luar: ${rec.externalTaskDetail || '-'}` : '',
      rec.overtimeNote ? `Lembur: ${rec.overtimeNote}` : '',
      rec.incompleteWarning ? 'Belum check-out' : '',
    ].filter(Boolean);
    const editLogs = editHistoryMap.get(rec.id) ?? [];

    return {
      no: idx + 1,
      date: rec.date,
      shiftName: rec.shiftName || '-',
      studentName: stu?.name ?? rec.studentId,
      studentNis: stu?.nis ?? '-',
      className: stu?.className ?? '-',
      locationName: loc?.name ?? rec.locationId,
      teacherName: tch?.name ?? '-',
      adminName: adm?.name ?? '-',
      taskRole: rec.taskRole || '-',
      checkInTime: rec.checkInTime || '-',
      checkOutTime: rec.checkOutTime || '-',
      checkOutStatus: rec.checkOutStatus || '-',
      attendanceStatus: effStatus,
      validationStatus: rec.validationStatus,
      distanceMeters: rec.distanceMeters ?? '-',
      overtimeMinutes: typeof rec.overtimeMinutes === 'number' ? rec.overtimeMinutes : 0,
      note: noteParts.join(' | ') || '-',
      editHistory: formatRecordEditHistoryText(editLogs),
    };
  });
}

export function buildAttendanceRecapExcelSheets(
  params: AttendanceRecapExportParams
): ExcelSheetData[] {
  const exportRows = buildAttendanceRecapExportRows(params);
  const { summary, signatories } = params;

  const headers = [
    'No',
    'Tanggal',
    'Shift',
    'Nama Siswa',
    'NIS',
    'Kelas',
    'Tempat Praktik',
    'Guru Pembimbing',
    'Admin Praktik',
    'Peran Tugas',
    'Check-in',
    'Check-out',
    'Status Pulang',
    'Status Absensi',
    'Status Validasi',
    'Jarak GPS (m)',
    'Lembur (mnt)',
    'Keterangan',
    'Riwayat Perubahan (Asli → Baru)',
  ];

  const dataRows: ExcelCellValue[][] = exportRows.map((r) => [
    r.no,
    r.date,
    r.shiftName,
    r.studentName,
    r.studentNis,
    r.className,
    r.locationName,
    r.teacherName,
    r.adminName,
    r.taskRole,
    r.checkInTime,
    r.checkOutTime,
    r.checkOutStatus,
    r.attendanceStatus,
    r.validationStatus,
    r.distanceMeters,
    r.overtimeMinutes,
    r.note,
    r.editHistory,
  ]);

  const adminCol = 1; // Column B
  const teacherCol = 8; // Column I
  const makeSigRow = (leftText: string, rightText: string): ExcelCellValue[] => {
    const row: ExcelCellValue[] = Array(headers.length).fill('');
    row[adminCol] = leftText;
    row[teacherCol] = rightText;
    return row;
  };

  return [
    {
      name: 'Rekap Absen',
      titleRows: [
        ['SMK NEGERI 1 KUBUTAMBAHAN · PROGRAM HITS PERHOTELAN'],
        [params.title],
        ['Periode', params.periodLabel, '', 'Dicetak', params.printedDate],
        ['Filter Aktif', params.filterSummary],
        [
          'Ringkasan',
          `Total: ${summary.total}`,
          `Hadir: ${summary.hadir}`,
          `Terlambat: ${summary.terlambat}`,
          `Tugas Luar: ${summary.tugasLuar}`,
          `Izin: ${summary.izin}`,
          `Sakit: ${summary.sakit}`,
          `Alpa: ${summary.alpa}`,
          `Valid: ${summary.valid}`,
          `Menunggu: ${summary.menungguValidasi}`,
          `Ditolak: ${summary.ditolak}`,
          `Lembur: ${summary.overtimeMinutes} mnt`,
        ],
        [],
      ],
      headers,
      rows:
        dataRows.length > 0
          ? dataRows
          : [[1, '-', '-', 'Tidak ada data absensi pada periode dan filter yang dipilih.', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '']],
      footerRows: [
        [],
        makeSigRow('Mengetahui,', params.signPlaceDate),
        makeSigRow('Admin Tempat Praktik', 'Guru Pembimbing'),
        [],
        [],
        [],
        makeSigRow(`( ${signatories.adminName} )`, `( ${signatories.teacherName} )`),
        makeSigRow(signatories.adminSubtitle, signatories.teacherSubtitle),
      ],
    },
    {
      name: 'Ringkasan & TTD',
      titleRows: [
        ['RINGKASAN REKAP ABSENSI PRAKTIK HITS'],
        ['Periode', params.periodLabel],
        ['Filter Aktif', params.filterSummary],
        [],
      ],
      headers: ['Indikator', 'Jumlah'],
      rows: [
        ['Total Catatan Absensi', summary.total],
        ['Hadir', summary.hadir],
        ['Terlambat', summary.terlambat],
        ['Tugas Luar', summary.tugasLuar],
        ['Izin', summary.izin],
        ['Sakit', summary.sakit],
        ['Alpa', summary.alpa],
        ['Belum Absen', summary.belumAbsen],
        ['Valid', summary.valid],
        ['Menunggu Validasi / Koreksi', summary.menungguValidasi],
        ['Ditolak', summary.ditolak],
        ['Total Menit Lembur', summary.overtimeMinutes],
      ],
      footerRows: [
        [],
        ['Admin Tempat Praktik', signatories.adminName, signatories.adminSubtitle],
        ['Guru Pembimbing', signatories.teacherName, signatories.teacherSubtitle],
      ],
    },
  ];
}

export function downloadAttendanceRecapExcel(params: AttendanceRecapExportParams): string {
  const sheets = buildAttendanceRecapExcelSheets(params);
  const slug = (params.filenameSlug || 'rekap-absen-hits')
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60);
  const filename = `${slug || 'rekap-absen-hits'}.xlsx`;
  downloadExcelWorkbook(filename, sheets);
  return filename;
}

/**
 * Generates and downloads an A4 Landscape PDF Attendance Recap Report
 * with Navy/Gold header, filter info, KPI summary, table, and Admin & Teacher signature blocks.
 */
export function downloadAttendanceRecapPdf(params: AttendanceRecapExportParams): string {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 12;

  // Header Banner
  doc.setFillColor(17, 34, 56);
  doc.rect(0, 0, pageWidth, 26, 'F');
  doc.setFillColor(201, 154, 59);
  doc.rect(0, 26, pageWidth, 1.6, 'F');

  doc.setTextColor(230, 199, 122);
  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'bold');
  doc.text('PEMERINTAH PROVINSI BALI · DINAS PENDIDIKAN', margin, 8.5);

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(13.5);
  doc.text('LAPORAN REKAPITULASI ABSENSI PRAKTIK KERJA LAPANGAN (PKL)', margin, 15.5);

  doc.setTextColor(226, 232, 240);
  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.text(
    `SMK Negeri 1 Kubutambahan · Program HITS Perhotelan · ${params.periodLabel}`,
    margin,
    21.5
  );

  // Filter Metadata Bar
  let y = 33;
  doc.setFontSize(8);
  doc.setTextColor(51, 65, 85);
  doc.setFont('helvetica', 'bold');
  doc.text('Filter Aktif:', margin, y);
  doc.setFont('helvetica', 'normal');
  const wrappedFilter = doc.splitTextToSize(params.filterSummary, pageWidth - margin * 2 - 20);
  doc.text(wrappedFilter, margin + 18, y);
  y += Math.max(5, wrappedFilter.length * 4) + 1.5;

  // Summary KPI Table
  const { summary, signatories } = params;
  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    theme: 'grid',
    styles: { fontSize: 7.5, halign: 'center', cellPadding: 2 },
    headStyles: { fillColor: [30, 58, 95], textColor: 255, fontSize: 7.2 },
    head: [
      ['Total', 'Hadir', 'Terlambat', 'Tugas Luar', 'Izin', 'Sakit', 'Alpa', 'Valid', 'Menunggu', 'Ditolak', 'Lembur'],
    ],
    body: [
      [
        summary.total,
        summary.hadir,
        summary.terlambat,
        summary.tugasLuar,
        summary.izin,
        summary.sakit,
        summary.alpa,
        summary.valid,
        summary.menungguValidasi,
        summary.ditolak,
        `${summary.overtimeMinutes} mnt`,
      ],
    ],
  });

  y = (doc as any).lastAutoTable.finalY + 5;

  // Main Attendance Table
  const exportRows = buildAttendanceRecapExportRows(params);
  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin, bottom: 16 },
    theme: 'striped',
    styles: { fontSize: 6.4, cellPadding: 1.6, overflow: 'linebreak', textColor: [30, 41, 59] },
    headStyles: { fillColor: [17, 34, 56], textColor: 255, fontSize: 6.4 },
    columnStyles: {
      0: { cellWidth: 7, halign: 'center' },
      1: { cellWidth: 17 },
      2: { cellWidth: 17 },
      3: { cellWidth: 28 },
      4: { cellWidth: 26 },
      5: { cellWidth: 21 },
      6: { cellWidth: 21 },
      7: { cellWidth: 12, halign: 'center' },
      8: { cellWidth: 12, halign: 'center' },
      9: { cellWidth: 16 },
      10: { cellWidth: 18 },
      11: { cellWidth: 26 },
      12: { cellWidth: 'auto' },
    },
    head: [
      [
        'No',
        'Tanggal',
        'Shift',
        'Siswa / NIS',
        'Tempat Praktik',
        'Guru',
        'Admin',
        'Masuk',
        'Pulang',
        'Status',
        'Validasi',
        'Keterangan',
        'Riwayat Perubahan (Asli → Baru)',
      ],
    ],
    body:
      exportRows.length > 0
        ? exportRows.map((r) => [
            r.no,
            r.date,
            r.shiftName,
            `${r.studentName}\nNIS: ${r.studentNis}`,
            r.locationName,
            r.teacherName,
            r.adminName,
            r.checkInTime,
            r.checkOutTime,
            r.attendanceStatus,
            r.validationStatus,
            r.note,
            r.editHistory,
          ])
        : [['-', '-', '-', 'Tidak ada data absensi pada periode dan filter yang dipilih.', '-', '-', '-', '-', '-', '-', '-', '-', '-']],
  });

  // Signature Block (TTD Admin Tempat Praktik & TTD Guru Pembimbing)
  let sigY = (doc as any).lastAutoTable.finalY + 10;
  if (sigY + 42 > pageHeight - 14) {
    doc.addPage();
    sigY = 22;
  }

  const leftCenterX = margin + 58;
  const rightCenterX = pageWidth - margin - 58;

  doc.setTextColor(30, 41, 59);
  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.text('Mengetahui,', leftCenterX, sigY, { align: 'center' });
  doc.text(params.signPlaceDate, rightCenterX, sigY, { align: 'center' });

  doc.setFont('helvetica', 'bold');
  doc.text('Admin Tempat Praktik', leftCenterX, sigY + 5, { align: 'center' });
  doc.text('Guru Pembimbing', rightCenterX, sigY + 5, { align: 'center' });

  // Space for handwritten/wet signature
  doc.setDrawColor(148, 163, 184);
  doc.setLineWidth(0.3);
  doc.line(leftCenterX - 32, sigY + 26, leftCenterX + 32, sigY + 26);
  doc.line(rightCenterX - 32, sigY + 26, rightCenterX + 32, sigY + 26);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text(signatories.adminName, leftCenterX, sigY + 31, { align: 'center' });
  doc.text(signatories.teacherName, rightCenterX, sigY + 31, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text(signatories.adminSubtitle, leftCenterX, sigY + 35.5, { align: 'center', maxWidth: 90 });
  doc.text(signatories.teacherSubtitle, rightCenterX, sigY + 35.5, { align: 'center', maxWidth: 90 });

  // Page Numbers Footer
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setFontSize(7.2);
    doc.setTextColor(100, 116, 139);
    doc.text(
      `Dicetak dari SimaPraktik HITS · SMKN 1 Kubutambahan · ${params.printedDate}`,
      margin,
      pageHeight - 7
    );
    doc.text(`Halaman ${p} / ${totalPages}`, pageWidth - margin, pageHeight - 7, {
      align: 'right',
    });
  }

  const slug = (params.filenameSlug || 'rekap-absen-hits')
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60);
  const filename = `${slug || 'rekap-absen-hits'}.pdf`;
  doc.save(filename);
  return filename;
}

const JOURNAL_STATUS_ID: Record<string, string> = {
  Draft: 'Draf',
  Submitted: 'Terkirim (Menunggu Admin)',
  'Reviewed by Admin': 'Disetujui Admin (Menunggu Guru)',
  'Reviewed by Teacher': 'Dinilai Guru',
  'Revision Required': 'Perlu Revisi',
  'Late Submission': 'Terlambat Kirim',
  Completed: 'Selesai',
};

export interface JournalRecapExportParams {
  title: string;
  periodLabel: string;
  filterSummary: string;
  printedDate: string;
  signPlaceDate: string;
  signatories: RecapSignatoryInfo;
  journals: DailyJournal[];
  reviews: JournalReview[];
  students: Student[];
  teachers: Teacher[];
  practiceAdmins: PracticeAdmin[];
  locations: PracticeLocation[];
  placements: StudentPlacement[];
  activityLogs?: ActivityLog[];
  filenameSlug?: string;
}

export function buildJournalRecapExportRows(
  params: Pick<
    JournalRecapExportParams,
    'journals' | 'reviews' | 'students' | 'teachers' | 'practiceAdmins' | 'locations' | 'placements' | 'activityLogs'
  >
) {
  const editHistoryMap = buildRecordEditHistoryMap(params.activityLogs, ['Jurnal']);
  return params.journals.map((j, idx) => {
    const stu = params.students.find((s) => s.id === j.studentId);
    const loc = params.locations.find((l) => l.id === j.locationId);
    const plc =
      params.placements.find((p) => p.id === j.placementId) ??
      params.placements.find((p) => p.studentId === j.studentId && p.locationId === j.locationId) ??
      params.placements.find((p) => p.studentId === j.studentId && p.status === 'Aktif');
    const tch = params.teachers.find((t) => t.id === (plc?.teacherId || stu?.teacherId));
    const adm =
      params.practiceAdmins.find((a) => a.id === plc?.practiceAdminId) ??
      params.practiceAdmins.find((a) => a.locationId === j.locationId);
    const jRevs = params.reviews.filter((r) => r.journalId === j.id);
    const stars = computeJournalStarSummary(jRevs);
    const validators = summarizeJournalValidators(jRevs);
    const pStart = j.periodStartDate || j.date;
    const pEnd = j.periodEndDate || addDaysIso(pStart, 4);
    const editLogs = editHistoryMap.get(j.id) ?? [];

    return {
      no: idx + 1,
      date: j.date,
      period: `${pStart} s.d. ${pEnd}`,
      shiftName: j.shiftName || '-',
      studentName: stu?.name ?? j.studentId,
      studentNis: stu?.nis ?? '-',
      locationName: loc?.name ?? j.locationId,
      teacherName: tch?.name ?? '-',
      adminName: adm?.name ?? '-',
      competency: j.competency || '-',
      activities: j.activities || '-',
      evidenceUrl: j.evidenceUrl || j.documentationName || '-',
      adminStar: stars.adminStar !== null ? `${stars.adminStar}/5` : '-',
      teacherStar: stars.teacherStar !== null ? `${stars.teacherStar}/5` : '-',
      avgStar: stars.avgStar !== null ? `${stars.avgStar}/5` : '-',
      validatorStatus: validators.summaryText,
      statusId: JOURNAL_STATUS_ID[j.status] ?? j.status,
      editHistory: formatRecordEditHistoryText(editLogs),
    };
  });
}

export function buildJournalRecapExcelSheets(
  params: JournalRecapExportParams
): ExcelSheetData[] {
  const rowsData = buildJournalRecapExportRows(params);
  const { signatories } = params;

  const headers = [
    'No',
    'Tanggal',
    'Periode (5 Hari)',
    'Shift',
    'Nama Siswa',
    'NIS',
    'Tempat Praktik',
    'Guru Pembimbing',
    'Admin Praktik',
    'Kompetensi',
    'Kegiatan',
    'Link Bukti Foto',
    'Bintang Admin',
    'Bintang Guru',
    'Rata-rata',
    'Validator & Catatan Kepentingan',
    'Status',
    'Riwayat Perubahan (Asli → Baru)',
  ];

  const dataRows: ExcelCellValue[][] = rowsData.map((r) => [
    r.no,
    r.date,
    r.period,
    r.shiftName,
    r.studentName,
    r.studentNis,
    r.locationName,
    r.teacherName,
    r.adminName,
    r.competency,
    r.activities,
    r.evidenceUrl,
    r.adminStar,
    r.teacherStar,
    r.avgStar,
    r.validatorStatus,
    r.statusId,
    r.editHistory,
  ]);

  const adminCol = 1;
  const teacherCol = 8;
  const makeSigRow = (leftText: string, rightText: string): ExcelCellValue[] => {
    const row: ExcelCellValue[] = Array(headers.length).fill('');
    row[adminCol] = leftText;
    row[teacherCol] = rightText;
    return row;
  };

  return [
    {
      name: 'Rekap Jurnal',
      titleRows: [
        ['SMK NEGERI 1 KUBUTAMBAHAN · PROGRAM HITS PERHOTELAN'],
        [params.title],
        ['Periode', params.periodLabel, '', 'Dicetak', params.printedDate],
        ['Filter Aktif', params.filterSummary],
        ['Total Jurnal', params.journals.length],
        [],
      ],
      headers,
      rows:
        dataRows.length > 0
          ? dataRows
          : [[1, '-', '-', '-', 'Tidak ada jurnal pada periode dan filter yang dipilih.', '', '', '', '', '', '', '', '', '', '', '', '', '']],
      footerRows: [
        [],
        makeSigRow('Mengetahui,', params.signPlaceDate),
        makeSigRow('Admin Tempat Praktik', 'Guru Pembimbing'),
        [],
        [],
        [],
        makeSigRow(`( ${signatories.adminName} )`, `( ${signatories.teacherName} )`),
        makeSigRow(signatories.adminSubtitle, signatories.teacherSubtitle),
      ],
    },
  ];
}

export function downloadJournalRecapExcel(params: JournalRecapExportParams): string {
  const sheets = buildJournalRecapExcelSheets(params);
  const slug = (params.filenameSlug || 'rekap-jurnal-hits')
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60);
  const filename = `${slug || 'rekap-jurnal-hits'}.xlsx`;
  downloadExcelWorkbook(filename, sheets);
  return filename;
}

export function downloadJournalRecapPdf(params: JournalRecapExportParams): string {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 12;

  doc.setFillColor(17, 34, 56);
  doc.rect(0, 0, pageWidth, 26, 'F');
  doc.setFillColor(201, 154, 59);
  doc.rect(0, 26, pageWidth, 1.6, 'F');

  doc.setTextColor(230, 199, 122);
  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'bold');
  doc.text('PEMERINTAH PROVINSI BALI · DINAS PENDIDIKAN', margin, 8.5);

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(13.5);
  doc.text('LAPORAN REKAPITULASI JURNAL PRAKTIK KERJA LAPANGAN (PKL)', margin, 15.5);

  doc.setTextColor(226, 232, 240);
  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.text(
    `SMK Negeri 1 Kubutambahan · Program HITS Perhotelan · ${params.periodLabel}`,
    margin,
    21.5
  );

  let y = 33;
  doc.setFontSize(8);
  doc.setTextColor(51, 65, 85);
  doc.setFont('helvetica', 'bold');
  doc.text('Filter Aktif:', margin, y);
  doc.setFont('helvetica', 'normal');
  const wrappedFilter = doc.splitTextToSize(params.filterSummary, pageWidth - margin * 2 - 20);
  doc.text(wrappedFilter, margin + 18, y);
  y += Math.max(5, wrappedFilter.length * 4) + 1.5;

  const rowsData = buildJournalRecapExportRows(params);
  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin, bottom: 16 },
    theme: 'striped',
    styles: { fontSize: 6.3, cellPadding: 1.6, overflow: 'linebreak', textColor: [30, 41, 59] },
    headStyles: { fillColor: [17, 34, 56], textColor: 255, fontSize: 6.3 },
    columnStyles: {
      0: { cellWidth: 6, halign: 'center' },
      1: { cellWidth: 20 },
      2: { cellWidth: 22 },
      3: { cellWidth: 21 },
      4: { cellWidth: 17 },
      5: { cellWidth: 17 },
      6: { cellWidth: 22 },
      7: { cellWidth: 32 },
      8: { cellWidth: 14, halign: 'center' },
      9: { cellWidth: 38 },
      10: { cellWidth: 18 },
      11: { cellWidth: 'auto' },
    },
    head: [
      [
        'No',
        'Periode / Shift',
        'Siswa / NIS',
        'Tempat Praktik',
        'Guru',
        'Admin',
        'Kompetensi',
        'Ringkasan Kegiatan',
        'Bintang (A/G)',
        'Validator & Kepentingan',
        'Status',
        'Riwayat Perubahan (Asli → Baru)',
      ],
    ],
    body:
      rowsData.length > 0
        ? rowsData.map((r) => [
            r.no,
            `${r.period}\n${r.shiftName}`,
            `${r.studentName}\nNIS: ${r.studentNis}`,
            r.locationName,
            r.teacherName,
            r.adminName,
            r.competency,
            r.activities.slice(0, 140),
            `A: ${r.adminStar}\nG: ${r.teacherStar}`,
            r.validatorStatus,
            r.statusId,
            r.editHistory,
          ])
        : [['-', '-', '-', 'Tidak ada jurnal pada periode dan filter yang dipilih.', '-', '-', '-', '-', '-', '-', '-', '-']],
  });

  // Signature Block (TTD Admin & Guru)
  const { signatories } = params;
  let sigY = (doc as any).lastAutoTable.finalY + 10;
  if (sigY + 42 > pageHeight - 14) {
    doc.addPage();
    sigY = 22;
  }

  const leftCenterX = margin + 58;
  const rightCenterX = pageWidth - margin - 58;

  doc.setTextColor(30, 41, 59);
  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.text('Mengetahui,', leftCenterX, sigY, { align: 'center' });
  doc.text(params.signPlaceDate, rightCenterX, sigY, { align: 'center' });

  doc.setFont('helvetica', 'bold');
  doc.text('Admin Tempat Praktik', leftCenterX, sigY + 5, { align: 'center' });
  doc.text('Guru Pembimbing', rightCenterX, sigY + 5, { align: 'center' });

  doc.setDrawColor(148, 163, 184);
  doc.setLineWidth(0.3);
  doc.line(leftCenterX - 32, sigY + 26, leftCenterX + 32, sigY + 26);
  doc.line(rightCenterX - 32, sigY + 26, rightCenterX + 32, sigY + 26);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text(signatories.adminName, leftCenterX, sigY + 31, { align: 'center' });
  doc.text(signatories.teacherName, rightCenterX, sigY + 31, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text(signatories.adminSubtitle, leftCenterX, sigY + 35.5, { align: 'center', maxWidth: 90 });
  doc.text(signatories.teacherSubtitle, rightCenterX, sigY + 35.5, { align: 'center', maxWidth: 90 });

  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setFontSize(7.2);
    doc.setTextColor(100, 116, 139);
    doc.text(
      `Dicetak dari SimaPraktik HITS · SMKN 1 Kubutambahan · ${params.printedDate}`,
      margin,
      pageHeight - 7
    );
    doc.text(`Halaman ${p} / ${totalPages}`, pageWidth - margin, pageHeight - 7, {
      align: 'right',
    });
  }

  const slug = (params.filenameSlug || 'rekap-jurnal-hits')
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60);
  const filename = `${slug || 'rekap-jurnal-hits'}.pdf`;
  doc.save(filename);
  return filename;
}

export interface StudentCvPdfParams {
  student: Student;
  user?: {
    email?: string | null;
    phone?: string | null;
    avatarUrl?: string | null;
    instagramUrl?: string | null;
    tiktokUrl?: string | null;
    linkedinUrl?: string | null;
    otherSocialUrl?: string | null;
  } | null;
  placements: StudentPlacement[];
  locations: PracticeLocation[];
  teachers: Teacher[];
  attendancePercentage?: number | null;
  competencyAverages?: {
    sikap: number;
    disiplin: number;
    keterampilan: number;
    inisiatif: number;
    overall: number;
    count: number;
  } | null;
  totalStars?: number;
  completedJournalsCount?: number;
  printedDate: string;
}

/**
 * Generates and downloads a polished A4 Curriculum Vitae (CV) PDF for a student
 * combining complete student identity fields with live PKL/HITS practice records.
 */
export function downloadStudentCvPdf(params: StudentCvPdfParams): string {
  const { student, user, placements, locations, teachers } = params;
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;
  const contentWidth = pageWidth - margin * 2;

  // Header Banner (Hospitality Navy & Gold)
  doc.setFillColor(17, 34, 56);
  doc.rect(0, 0, pageWidth, 40, 'F');
  doc.setFillColor(201, 154, 59);
  doc.rect(0, 40, pageWidth, 2, 'F');

  // Optional embedded data-URI portrait (safe local base64 images only)
  let textStartX = margin;
  const avatar = user?.avatarUrl?.trim() ?? '';
  if (/^data:image\/(jpeg|jpg|png);base64,/i.test(avatar)) {
    try {
      const fmt = /^data:image\/png/i.test(avatar) ? 'PNG' : 'JPEG';
      doc.setFillColor(255, 255, 255);
      doc.rect(margin - 0.8, 7.2, 25.6, 25.6, 'F');
      doc.addImage(avatar, fmt, margin, 8, 24, 24);
      textStartX = margin + 30;
    } catch {
      textStartX = margin;
    }
  }

  doc.setTextColor(242, 213, 139);
  doc.setFontSize(8);
  doc.setFont('helvetica', 'bold');
  doc.text('CURRICULUM VITAE · PROGRAM HITS SMKN 1 KUBUTAMBAHAN', textStartX, 11.5);

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(17);
  doc.setFont('helvetica', 'bold');
  doc.text(student.name.toUpperCase(), textStartX, 19.5, {
    maxWidth: pageWidth - margin - textStartX,
  });

  doc.setTextColor(226, 232, 240);
  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.text(
    `Siswa Kompetensi Perhotelan · Kelas ${student.className} · ${student.major} · NIS ${student.nis}`,
    textStartX,
    26.5
  );
  const contactLine = [
    user?.phone && user.phone !== '-' ? `Telp/WA: ${user.phone}` : null,
    user?.email ? `Email: ${user.email}` : null,
  ]
    .filter(Boolean)
    .join('   |   ');
  if (contactLine) {
    doc.setFontSize(8.2);
    doc.text(contactLine, textStartX, 32.5, {
      maxWidth: pageWidth - margin - textStartX,
    });
  }

  const drawSectionHeading = (title: string, yPos: number): number => {
    doc.setFontSize(9.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(17, 34, 56);
    doc.text(title.toUpperCase(), margin, yPos);
    doc.setDrawColor(201, 154, 59);
    doc.setLineWidth(0.5);
    doc.line(margin, yPos + 1.4, pageWidth - margin, yPos + 1.4);
    return yPos + 5.5;
  };

  let y = 49;

  // 1. Personal Summary
  y = drawSectionHeading('Tentang Saya', y);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.8);
  doc.setTextColor(51, 65, 85);
  const summaryText =
    student.personalSummary?.trim() ||
    'Siswa SMK Negeri 1 Kubutambahan Program HITS Jurusan Perhotelan yang berdedikasi dalam pelayanan prima, disiplin, serta siap berkarier di industri perhotelan dan pariwisata.';
  const summaryLines = doc.splitTextToSize(summaryText, contentWidth);
  doc.text(summaryLines, margin, y);
  y += summaryLines.length * 4.2 + 5;

  // 2. Complete Biodata
  y = drawSectionHeading('Data Pribadi Lengkap', y);
  const ttlText = [student.birthPlace?.trim(), student.birthDate?.trim()]
    .filter(Boolean)
    .join(', ') || '-';
  const bodySize = [
    student.heightCm ? `${student.heightCm} cm` : null,
    student.weightKg ? `${student.weightKg} kg` : null,
  ]
    .filter(Boolean)
    .join(' / ') || '-';
  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    theme: 'grid',
    styles: { fontSize: 8.2, cellPadding: 2.1, textColor: [30, 41, 59] },
    columnStyles: {
      0: { fontStyle: 'bold', fillColor: [248, 250, 252], cellWidth: 38 },
      1: { cellWidth: 55 },
      2: { fontStyle: 'bold', fillColor: [248, 250, 252], cellWidth: 36 },
      3: { cellWidth: 'auto' },
    },
    body: [
      ['Tempat, Tgl Lahir', ttlText, 'Jenis Kelamin', student.gender || '-'],
      ['Agama', student.religion || '-', 'Tinggi / Berat', bodySize],
      ['No. HP / WhatsApp', user?.phone || '-', 'Email Aktif', user?.email || '-'],
      [
        'Alamat Domisili',
        { content: student.address || '-', colSpan: 3 },
      ],
      [
        'Orang Tua / Wali',
        student.parentName || '-',
        'Kontak Ortu/Wali',
        student.parentPhone || '-',
      ],
      ...([
        user?.instagramUrl?.trim() ? `IG: ${user.instagramUrl.trim()}` : null,
        user?.tiktokUrl?.trim() ? `TikTok: ${user.tiktokUrl.trim()}` : null,
        user?.linkedinUrl?.trim() ? `LinkedIn: ${user.linkedinUrl.trim()}` : null,
        user?.otherSocialUrl?.trim() ? `Lainnya: ${user.otherSocialUrl.trim()}` : null,
      ].filter(Boolean).length > 0
        ? [
            [
              'Media Sosial',
              {
                content: [
                  user?.instagramUrl?.trim() ? `IG: ${user.instagramUrl.trim()}` : null,
                  user?.tiktokUrl?.trim() ? `TikTok: ${user.tiktokUrl.trim()}` : null,
                  user?.linkedinUrl?.trim() ? `LinkedIn: ${user.linkedinUrl.trim()}` : null,
                  user?.otherSocialUrl?.trim() ? `Lainnya: ${user.otherSocialUrl.trim()}` : null,
                ]
                  .filter(Boolean)
                  .join('\n'),
                colSpan: 3,
              },
            ] as any,
          ]
        : []),
    ],
  });
  y = (doc as any).lastAutoTable.finalY + 6;

  // 3. Education
  y = drawSectionHeading('Pendidikan', y);
  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    theme: 'plain',
    styles: { fontSize: 8.3, cellPadding: 1.5, textColor: [30, 41, 59] },
    body: [
      [
        { content: 'SMK Negeri 1 Kubutambahan (Buleleng, Bali)', styles: { fontStyle: 'bold', cellWidth: 95 } },
        `Kelas ${student.className} · ${student.major}`,
      ],
      [
        'Program Unggulan',
        'Hospitality Integrated Triangle System (HITS) — Jurusan Perhotelan',
      ],
    ],
  });
  y = (doc as any).lastAutoTable.finalY + 6;

  // 4. Internship / PKL Experience
  y = drawSectionHeading('Pengalaman Praktik Kerja Industri (PKL / HITS)', y);
  const locMap = new Map(locations.map((l) => [l.id, l]));
  const teacherMap = new Map(teachers.map((t) => [t.id, t]));
  const sortedPlacements = [...placements].sort((a, b) => b.startDate.localeCompare(a.startDate));
  if (sortedPlacements.length === 0) {
    doc.setFontSize(8.3);
    doc.setFont('helvetica', 'italic');
    doc.setTextColor(100, 116, 139);
    doc.text('Belum ada riwayat penempatan praktik industri tercatat.', margin, y);
    y += 7;
  } else {
    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      theme: 'striped',
      headStyles: { fillColor: [17, 34, 56], textColor: [255, 255, 255], fontSize: 8 },
      styles: { fontSize: 8, cellPadding: 2, textColor: [30, 41, 59] },
      head: [['Industri / Hotel Mitra', 'Divisi / Bagian', 'Periode', 'Status', 'Guru Pembimbing']],
      body: sortedPlacements.map((p) => {
        const loc = locMap.get(p.locationId);
        const tch = teacherMap.get(p.teacherId);
        return [
          loc ? `${loc.name}${loc.industrySector ? `\n(${loc.industrySector})` : ''}` : p.locationId,
          p.assignedDivision || p.shiftName || '-',
          `${p.startDate}\ns.d. ${p.endDate}`,
          p.status,
          tch?.name || '-',
        ];
      }),
    });
    y = (doc as any).lastAutoTable.finalY + 6;
  }

  // 5. Verified Practice Performance Snapshot
  const comp = params.competencyAverages;
  if ((comp && comp.count > 0) || typeof params.attendancePercentage === 'number' || (params.totalStars ?? 0) > 0) {
    if (y > pageHeight - 62) {
      doc.addPage();
      y = 18;
    }
    y = drawSectionHeading('Capaian Kinerja & Evaluasi Terverifikasi SimaPraktik', y);
    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      theme: 'grid',
      headStyles: { fillColor: [17, 34, 56], textColor: [242, 213, 139], fontSize: 7.8 },
      styles: { fontSize: 8.2, halign: 'center', cellPadding: 2.2 },
      head: [['Kehadiran', 'Sikap', 'Disiplin', 'Keterampilan', 'Inisiatif', 'Rata-rata', 'Bintang Jurnal']],
      body: [
        [
          typeof params.attendancePercentage === 'number' ? `${params.attendancePercentage}%` : '-',
          comp && comp.count > 0 ? `${comp.sikap}/5` : '-',
          comp && comp.count > 0 ? `${comp.disiplin}/5` : '-',
          comp && comp.count > 0 ? `${comp.keterampilan}/5` : '-',
          comp && comp.count > 0 ? `${comp.inisiatif}/5` : '-',
          comp && comp.count > 0 ? `${comp.overall}/5` : '-',
          `${params.totalStars ?? 0}★${typeof params.completedJournalsCount === 'number' ? ` (${params.completedJournalsCount} jurnal)` : ''}`,
        ],
      ],
    });
    y = (doc as any).lastAutoTable.finalY + 6;
  }

  // 6. Languages, Skills, Certifications, Organizations, Hobbies
  if (y > pageHeight - 58) {
    doc.addPage();
    y = 18;
  }
  y = drawSectionHeading('Keahlian, Bahasa & Pengalaman Pendukung', y);
  const extraRows: Array<[string, string]> = [
    ['Penguasaan Bahasa', student.languages || '-'],
    ['Keahlian Utama', student.skills || '-'],
  ];
  if (student.certifications?.trim()) {
    extraRows.push(['Sertifikat / Prestasi', student.certifications.trim()]);
  }
  if (student.organizations?.trim()) {
    extraRows.push(['Organisasi / Ekskul', student.organizations.trim()]);
  }
  if (student.hobbies?.trim()) {
    extraRows.push(['Hobi & Minat Karir', student.hobbies.trim()]);
  }

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    theme: 'grid',
    styles: { fontSize: 8.2, cellPadding: 2.2, textColor: [30, 41, 59] },
    columnStyles: {
      0: { fontStyle: 'bold', fillColor: [248, 250, 252], cellWidth: 42 },
      1: { cellWidth: 'auto' },
    },
    body: extraRows,
  });

  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setFontSize(7.2);
    doc.setTextColor(100, 116, 139);
    doc.text(
      `Curriculum Vitae dibuat dari data terverifikasi SimaPraktik HITS · SMKN 1 Kubutambahan · ${params.printedDate}`,
      margin,
      pageHeight - 7
    );
    doc.text(`Halaman ${p} / ${totalPages}`, pageWidth - margin, pageHeight - 7, {
      align: 'right',
    });
  }

  const slug = `${student.nis}-${student.name}`
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60);
  const filename = `cv-${slug || 'siswa-hits'}.pdf`;
  doc.save(filename);
  return filename;
}



