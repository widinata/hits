import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  isMatrixScheduleRows,
  MATRIX_SHIFT_CODES,
  resolveLocationShiftByCode,
  resolveShiftCodeFromSchedule,
} from '../domain/rules';
import type {
  AttendanceRecord,
  AttendanceValidation,
  DailyJournal,
  JournalReview,
  LocationShift,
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
  headers: string[];
  rows: ExcelCellValue[][];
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
      sheet.headers.map((h) => sanitizeExcelCellValue(h)),
      ...sheet.rows.map((row) => row.map((cell) => sanitizeExcelCellValue(cell))),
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
        const idxNik = findIdx(['nik']);
        finalRows = [
          ['Role', 'Nama', 'Email', 'NIS/NIP/ID', 'Telepon', 'Kelas/Jabatan', 'Password', 'NIK'],
          ...nonEmpty.slice(1).map((r) => [
            'siswa',
            idxName >= 0 ? r[idxName] ?? '' : '',
            idxEmail >= 0 ? r[idxEmail] ?? '' : '',
            idxNis >= 0 ? r[idxNis] ?? '' : '',
            idxPhone >= 0 ? r[idxPhone] ?? '' : '',
            idxClass >= 0 ? r[idxClass] ?? '' : '',
            idxPass >= 0 ? r[idxPass] ?? '' : '',
            idxNik >= 0 ? r[idxNik] ?? '' : '',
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
        'NIS',
        'Telepon',
        'Kelas / Jurusan',
        'Password Awal',
        'NIK (16 Digit)',
      ],
      rows: [
        [
          'siswa',
          'Ni Putu Ayu Lestari',
          'ayu.lestari@smkn1kubutambahan.sch.id',
          '26101',
          '081234567890',
          'XII Perhotelan 1',
          'Hits2026!',
          '5108015001080001',
        ],
        [
          'siswa',
          'I Made Bagus Pratama',
          'bagus.pratama@smkn1kubutambahan.sch.id',
          '26102',
          '081298765432',
          'XII Perhotelan 2',
          'Hits2026!',
          '5108011502080002',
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
        ['NIS', 'Nomor Induk Siswa minimal 4 karakter, tidak boleh duplikat.'],
        ['Telepon', 'Nomor aktif / WhatsApp siswa.'],
        ['Kelas / Jurusan', 'Contoh: XII Perhotelan 1.'],
        ['Password Awal', 'Kosongkan untuk memakai kata sandi sementara standar.'],
        ['NIK (16 Digit)', 'Kunci unik siswa 16 digit angka untuk mencegah data ganda.'],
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
    rows.push([stu.nis, stu.name, locName, ...dayCells]);
  }

  if (rows.length === 0) {
    const samplePattern = [1, 1, 2, 3, 3, 4, 1];
    rows.push([
      '26101',
      'Nama Siswa Contoh',
      params.locations[0]?.name ?? 'Nama Tempat Praktik',
      ...dayHeaders.map((_, idx) => samplePattern[idx % samplePattern.length]),
    ]);
  }

  const legendRows: ExcelCellValue[][] = [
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
      headers: ['NIS', 'Nama Siswa', 'Tempat Praktik', ...dayHeaders],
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
  const sheets = buildMonthlyScheduleTemplateSheets(params);
  downloadExcelWorkbook(`template-jadwal-matriks-${params.yearMonth}.xlsx`, sheets);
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
      ['Nama Lengkap', params.student.name, 'NIS', params.student.nis],
      ['NIK', params.student.nik || 'Belum dilengkapi', 'Kelas', params.student.className],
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
