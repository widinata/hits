import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Building2,
  Calendar,
  CalendarDays,
  ClipboardCheck,
  Clock,
  Download,
  Edit3,
  Flag,
  Grid3X3,
  List,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { useAppStore } from '../../context/AppStore';
import { HOSPITALITY_TASK_ROLE_PRESETS } from '../../data/seedData';
import {
  classifyShiftCategory,
  detectYearMonthFromMatrixRows,
  buildRecordEditHistoryMap,
  formatYearMonthLabelId,
  generateMonthlyLocationScheduleRows,
  getEffectiveAttendanceStatus,
  getMonthDateColumns,
  isMatrixScheduleRows,
  MATRIX_SHIFT_CODES,
  parseMatrixMonthlyScheduleRows,
  parseMonthlyScheduleCsv,
  shiftYearMonth,
  timeToMinutes,
  type ParsedMonthlyScheduleRow,
  type ShiftVisualCategory,
} from '../../domain/rules';
import { formatEditorRoleLabel } from './AttendanceEditBadge';
import {
  downloadMonthlyScheduleTemplateExcel,
  parseSpreadsheetFile,
} from '../../lib/excelAndPdf';
import type {
  ActivityLog,
  AttendanceRecord,
  AttendanceStatus,
  AttendanceValidation,
  LeaveOrSickRequest,
  LocationShift,
  PracticeAdmin,
  PracticeLocation,
  PracticeSchedule,
  Student,
  StudentPlacement,
  Teacher,
} from '../../domain/types';
import { ConfirmDialog } from './ConfirmDialog';
import { MatrixAttendanceModal, type MatrixCellTarget } from './MatrixAttendanceModal';
import { Modal } from './Modal';
import { MonthlyAttendanceCalendarPanel } from './MonthlyAttendanceCalendarPanel';
import {
  compareTableValues,
  SortableTh,
  TableToolbar,
  type SortDirection,
} from './TableControls';
import type { FeedbackBanner } from './ToastBanner';

const SHIFT_PRESETS = [
  { name: 'Shift 1 (Morning)', start: '07:00', end: '15:00' },
  { name: 'Shift 2 (Afternoon)', start: '14:00', end: '22:00' },
  { name: 'Shift 3 (Night Audit)', start: '22:00', end: '06:00' },
  { name: 'Middle Shift', start: '10:00', end: '18:00' },
];

const WEEKDAY_OPTIONS = [
  { iso: 1, label: 'Sen' },
  { iso: 2, label: 'Sel' },
  { iso: 3, label: 'Rab' },
  { iso: 4, label: 'Kam' },
  { iso: 5, label: 'Jum' },
  { iso: 6, label: 'Sab' },
  { iso: 7, label: 'Min' },
];

const SHIFT_CELL_STYLES: Record<
  ShiftVisualCategory,
  { cell: string; dot: string; legendLabel: string }
> = {
  pagi: {
    cell: 'bg-sky-100 text-sky-900 border-sky-300 hover:bg-sky-200',
    dot: 'bg-sky-500',
    legendLabel: 'Pagi',
  },
  middle: {
    cell: 'bg-emerald-100 text-emerald-900 border-emerald-300 hover:bg-emerald-200',
    dot: 'bg-emerald-500',
    legendLabel: 'Middle',
  },
  sore: {
    cell: 'bg-amber-100 text-amber-950 border-amber-300 hover:bg-amber-200',
    dot: 'bg-amber-500',
    legendLabel: 'Siang',
  },
  malam: {
    cell: 'bg-violet-100 text-violet-900 border-violet-300 hover:bg-violet-200',
    dot: 'bg-violet-500',
    legendLabel: 'Malam',
  },
  libur: {
    cell: 'bg-rose-100 text-rose-900 border-rose-300 hover:bg-rose-200',
    dot: 'bg-rose-500',
    legendLabel: 'Libur / Off',
  },
  lainnya: {
    cell: 'bg-indigo-50 text-indigo-900 border-indigo-200 hover:bg-indigo-100',
    dot: 'bg-indigo-500',
    legendLabel: 'Lainnya',
  },
};

const ATTENDANCE_BADGE_META: Record<
  AttendanceStatus,
  { code: string; className: string; label: string }
> = {
  Hadir: {
    code: 'H',
    className: 'bg-emerald-600 text-white border-emerald-700',
    label: 'Hadir',
  },
  Terlambat: {
    code: 'T',
    className: 'bg-orange-500 text-white border-orange-600',
    label: 'Terlambat',
  },
  'Tugas Luar': {
    code: 'TL',
    className: 'bg-indigo-600 text-white border-indigo-700',
    label: 'Tugas Luar',
  },
  Izin: {
    code: 'I',
    className: 'bg-sky-600 text-white border-sky-700',
    label: 'Izin',
  },
  Sakit: {
    code: 'S',
    className: 'bg-pink-600 text-white border-pink-700',
    label: 'Sakit',
  },
  Alpa: {
    code: 'A',
    className: 'bg-red-600 text-white border-red-700',
    label: 'Alpa',
  },
  'Belum Absen': {
    code: 'BA',
    className: 'bg-slate-400 text-white border-slate-500',
    label: 'Belum Absen',
  },
  'Belum dijadwalkan': {
    code: '—',
    className: 'bg-slate-200 text-slate-700 border-slate-300',
    label: 'Belum dijadwalkan',
  },
};

function getValidationIndicator(
  att: AttendanceRecord | null,
  val: AttendanceValidation | null
): { symbol: string; label: string; toneClass: string } | null {
  if (!att) return null;
  if (val?.teacherVerdict === 'Ditolak' || att.validationStatus === 'Ditolak') {
    return { symbol: '×', label: 'Ditolak', toneClass: 'text-red-200' };
  }
  if (
    val?.teacherVerdict === 'Perlu Pembinaan' ||
    val?.checkInVerdict === 'Perlu Klarifikasi' ||
    att.validationStatus === 'Menunggu tindak lanjut guru'
  ) {
    return { symbol: '!', label: 'Perlu Klarifikasi / Pembinaan', toneClass: 'text-amber-200' };
  }
  if (val?.teacherVerdict === 'Valid' || att.validationStatus === 'Valid') {
    return { symbol: '✓', label: 'Valid', toneClass: 'text-emerald-100' };
  }
  return { symbol: '…', label: 'Menunggu validasi', toneClass: 'text-white/90' };
}

export const ScheduleManagerPanel: React.FC<{
  students: Student[];
  placements: StudentPlacement[];
  schedules: PracticeSchedule[];
  locations?: PracticeLocation[];
  locationShifts?: LocationShift[];
  activityLogs?: ActivityLog[];
  attendanceRecords?: AttendanceRecord[];
  attendanceValidations?: AttendanceValidation[];
  leaveRequests?: LeaveOrSickRequest[];
  teachers?: Teacher[];
  practiceAdmins?: PracticeAdmin[];
  allowedStudentIds?: Set<string>;
  lockedLocationId?: string;
  title?: string;
  onFeedback: (fb: FeedbackBanner) => void;
}> = ({
  students,
  placements,
  schedules,
  locations,
  locationShifts,
  activityLogs,
  attendanceRecords,
  attendanceValidations,
  leaveRequests,
  teachers,
  practiceAdmins,
  allowedStudentIds,
  lockedLocationId,
  title = 'Pemetaan Jadwal Bulanan & Shift Harian',
  onFeedback,
}) => {
  const {
    db,
    today,
    currentUser,
    isReadOnlyArchive,
    importMonthlySchedules,
    swapDailyShifts,
    deleteDailySchedule,
    deleteSchedulesBulk,
    saveLocationShift,
    deleteLocationShift,
  } = useAppStore();

  const resolvedLocations = locations ?? db.practiceLocations;
  const resolvedLocationShifts = locationShifts ?? db.locationShifts;
  const resolvedLogs = activityLogs ?? db.activityLogs;
  const resolvedAttendance = attendanceRecords ?? db.attendanceRecords;
  const resolvedValidations = attendanceValidations ?? db.attendanceValidations;
  const resolvedLeaves = leaveRequests ?? db.leaveRequests;
  const resolvedTeachers = teachers ?? db.teachers;
  const resolvedPracticeAdmins = practiceAdmins ?? db.practiceAdmins;
  const attendanceEditMap = useMemo(
    () => buildRecordEditHistoryMap(resolvedLogs, ['Absensi', 'Validasi']),
    [resolvedLogs]
  );

  const [monthFilter, setMonthFilter] = useState<string>(today.slice(0, 7));
  const [locationFilter, setLocationFilter] = useState<string>(lockedLocationId ?? 'all');
  const [teacherFilter, setTeacherFilter] = useState<string>('all');
  const [adminFilter, setAdminFilter] = useState<string>('all');
  const [studentFilter, setStudentFilter] = useState<string>('all');
  const [viewMode, setViewMode] = useState<'matrix' | 'calendar' | 'table'>('matrix');
  const [previewQuery, setPreviewQuery] = useState('');
  const [previewSort, setPreviewSort] = useState<{ key: string; dir: SortDirection }>({
    key: 'date',
    dir: 'asc',
  });
  const [matrixQuery, setMatrixQuery] = useState('');
  const [matrixSort, setMatrixSort] = useState<{ key: string; dir: SortDirection }>({
    key: 'name',
    dir: 'asc',
  });
  const [listQuery, setListQuery] = useState('');
  const [listSort, setListSort] = useState<{ key: string; dir: SortDirection }>({
    key: 'date',
    dir: 'asc',
  });

  // Location Shift Config State
  const [shiftPanelOpen, setShiftPanelOpen] = useState<boolean>(false);
  const [shiftLocId, setShiftLocId] = useState<string>(
    lockedLocationId || resolvedLocations[0]?.id || ''
  );
  const [newShiftName, setNewShiftName] = useState<string>('');
  const [newShiftStart, setNewShiftStart] = useState<string>('07:00');
  const [newShiftEnd, setNewShiftEnd] = useState<string>('15:00');
  const [newShiftDesc, setNewShiftDesc] = useState<string>('');

  // Monthly Generator Modal State
  const [genOpen, setGenOpen] = useState<boolean>(false);
  const [genLocId, setGenLocId] = useState<string>(
    lockedLocationId || resolvedLocations[0]?.id || ''
  );
  const [genStudentId, setGenStudentId] = useState<string>('all_in_location');
  const [genMonth, setGenMonth] = useState<string>(today.slice(0, 7));
  const [genShiftId, setGenShiftId] = useState<string>('');
  const [genOffDays, setGenOffDays] = useState<number[]>([7]);
  const [genTaskRole, setGenTaskRole] = useState<string>(HOSPITALITY_TASK_ROLE_PRESETS[0]);

  // Excel Template Download Modal State
  const [templateModalOpen, setTemplateModalOpen] = useState<boolean>(false);
  const [templateMonth, setTemplateMonth] = useState<string>(today.slice(0, 7));

  // Excel / CSV Upload Preview State
  const [uploadFileName, setUploadFileName] = useState<string>('');
  const [uploadDetectedMonth, setUploadDetectedMonth] = useState<string | null>(null);
  const [uploadMonthSource, setUploadMonthSource] = useState<string>('');
  const [parsedRows, setParsedRows] = useState<ParsedMonthlyScheduleRow[]>([]);
  const [parseErrors, setParseErrors] = useState<string[]>([]);
  const [parsingUpload, setParsingUpload] = useState<boolean>(false);
  const [applyingUpload, setApplyingUpload] = useState<boolean>(false);

  // Unified Matrix Attendance / Validation / Shift Modal State
  const [matrixTarget, setMatrixTarget] = useState<MatrixCellTarget | null>(null);

  // Swap Shift Modal State
  const [swapModalOpen, setSwapModalOpen] = useState(false);
  const [swapIdA, setSwapIdA] = useState<string>('');
  const [swapIdB, setSwapIdB] = useState<string>('');
  const [swapReason, setSwapReason] = useState<string>('');
  const [pendingDeleteShift, setPendingDeleteShift] = useState<LocationShift | null>(null);
  const [pendingDeleteSchedule, setPendingDeleteSchedule] = useState<PracticeSchedule | null>(null);
  const [singleDeleteReason, setSingleDeleteReason] = useState('');
  const [deletingSingle, setDeletingSingle] = useState(false);

  // Bulk Delete Schedule Modal State
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [bulkDeleteMode, setBulkDeleteMode] = useState<'month' | 'range'>('month');
  const [bulkDeleteMonth, setBulkDeleteMonth] = useState<string>(today.slice(0, 7));
  const [bulkDeleteStart, setBulkDeleteStart] = useState<string>(today);
  const [bulkDeleteEnd, setBulkDeleteEnd] = useState<string>(today);
  const [bulkDeleteStudentId, setBulkDeleteStudentId] = useState<string>('all');
  const [bulkDeleteLocId, setBulkDeleteLocId] = useState<string>(lockedLocationId ?? 'all');
  const [bulkDeleteReason, setBulkDeleteReason] = useState('');
  const [deletingBulk, setDeletingBulk] = useState(false);

  // Map student -> active placement -> location
  const activePlacementByStudent = useMemo(() => {
    const map = new Map<string, StudentPlacement>();
    for (const p of placements) {
      if (p.status === 'Aktif' || !map.has(p.studentId)) {
        map.set(p.studentId, p);
      }
    }
    return map;
  }, [placements]);

  const placementById = useMemo(() => {
    const map = new Map<string, StudentPlacement>();
    for (const p of placements) map.set(p.id, p);
    return map;
  }, [placements]);

  const teacherNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const t of resolvedTeachers) map.set(t.id, t.name);
    return map;
  }, [resolvedTeachers]);

  const adminNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const a of resolvedPracticeAdmins) map.set(a.id, a.name);
    return map;
  }, [resolvedPracticeAdmins]);

  const selectedAdminObj = useMemo(
    () =>
      adminFilter === 'all'
        ? null
        : resolvedPracticeAdmins.find((a) => a.id === adminFilter) ?? null,
    [adminFilter, resolvedPracticeAdmins]
  );

  const matchesRoleFilters = (
    stu: Student,
    plc?: StudentPlacement | null
  ): boolean => {
    if (teacherFilter !== 'all') {
      const effectiveTeacherId = plc?.teacherId || stu.teacherId;
      if (effectiveTeacherId !== teacherFilter) return false;
    }
    if (adminFilter !== 'all') {
      const sameAdmin = plc?.practiceAdminId === adminFilter;
      const sameLocAsAdmin = Boolean(
        selectedAdminObj && plc?.locationId === selectedAdminObj.locationId
      );
      if (!sameAdmin && !sameLocAsAdmin) return false;
    }
    return true;
  };

  const attendanceByStudentDate = useMemo(() => {
    const map = new Map<string, AttendanceRecord>();
    for (const att of resolvedAttendance) {
      map.set(`${att.studentId}::${att.date}`, att);
    }
    return map;
  }, [resolvedAttendance]);

  const validationByAttendanceId = useMemo(() => {
    const map = new Map<string, AttendanceValidation>();
    for (const val of resolvedValidations) {
      map.set(val.attendanceId, val);
    }
    return map;
  }, [resolvedValidations]);

  const findApprovedLeave = (studentId: string, date: string): LeaveOrSickRequest | null => {
    for (const lv of resolvedLeaves) {
      if (lv.studentId !== studentId || lv.status !== 'Approved') continue;
      if (date < lv.targetDate) continue;
      const startTs = new Date(`${lv.targetDate}T00:00:00Z`).getTime();
      const curTs = new Date(`${date}T00:00:00Z`).getTime();
      const diff = Math.round((curTs - startTs) / (1000 * 60 * 60 * 24));
      if (diff >= 0 && diff < Math.max(1, lv.durationDays)) return lv;
    }
    return null;
  };

  const locationSummaryCards = useMemo(() => {
    const activeLocs = lockedLocationId
      ? resolvedLocations.filter((l) => l.id === lockedLocationId)
      : resolvedLocations;

    return activeLocs.map((loc) => {
      const assignedStudents = students.filter((stu) => {
        if (allowedStudentIds && !allowedStudentIds.has(stu.id)) return false;
        const plc = activePlacementByStudent.get(stu.id);
        if (!matchesRoleFilters(stu, plc)) return false;
        return plc?.locationId === loc.id && plc.status === 'Aktif';
      });
      const shifts = resolvedLocationShifts.filter((s) => s.locationId === loc.id);
      return {
        location: loc,
        students: assignedStudents,
        shiftCount: shifts.length,
      };
    });
  }, [
    resolvedLocations,
    lockedLocationId,
    students,
    allowedStudentIds,
    activePlacementByStudent,
    resolvedLocationShifts,
    teacherFilter,
    adminFilter,
    selectedAdminObj,
  ]);

  const effectiveLocationFilter = lockedLocationId ?? locationFilter;

  const filteredStudentsForSelect = useMemo(() => {
    return students.filter((s) => {
      if (allowedStudentIds && !allowedStudentIds.has(s.id)) return false;
      const plc = activePlacementByStudent.get(s.id);
      if (!matchesRoleFilters(s, plc)) return false;
      if (effectiveLocationFilter !== 'all' && plc?.locationId !== effectiveLocationFilter) {
        return false;
      }
      return true;
    });
  }, [
    students,
    allowedStudentIds,
    effectiveLocationFilter,
    activePlacementByStudent,
    teacherFilter,
    adminFilter,
    selectedAdminObj,
  ]);

  const filteredStudentIdSet = useMemo(
    () => new Set(filteredStudentsForSelect.map((s) => s.id)),
    [filteredStudentsForSelect]
  );

  const scopedSchedules = useMemo(() => {
    return schedules
      .filter((s) => {
        if (allowedStudentIds && !allowedStudentIds.has(s.studentId)) return false;
        const stu = students.find((st) => st.id === s.studentId);
        const plc =
          placementById.get(s.placementId) ?? activePlacementByStudent.get(s.studentId);
        if (stu && !matchesRoleFilters(stu, plc)) return false;
        if (effectiveLocationFilter !== 'all' && plc?.locationId !== effectiveLocationFilter) {
          return false;
        }
        if (monthFilter && !s.date.startsWith(monthFilter)) return false;
        if (studentFilter !== 'all' && s.studentId !== studentFilter) return false;
        return true;
      })
      .sort((a, b) => a.date.localeCompare(b.date) || a.studentId.localeCompare(b.studentId));
  }, [
    schedules,
    allowedStudentIds,
    students,
    placementById,
    activePlacementByStudent,
    effectiveLocationFilter,
    monthFilter,
    studentFilter,
    teacherFilter,
    adminFilter,
    selectedAdminObj,
  ]);

  const swappableList = useMemo(() => {
    return schedules
      .filter((s) => !allowedStudentIds || allowedStudentIds.has(s.studentId))
      .sort((a, b) => a.date.localeCompare(b.date) || a.studentId.localeCompare(b.studentId));
  }, [schedules, allowedStudentIds]);

  const activeLocationShifts = useMemo(
    () => resolvedLocationShifts.filter((s) => s.locationId === shiftLocId),
    [resolvedLocationShifts, shiftLocId]
  );

  const genLocationShifts = useMemo(
    () => resolvedLocationShifts.filter((s) => s.locationId === genLocId),
    [resolvedLocationShifts, genLocId]
  );

  const genLocationStudents = useMemo(() => {
    return students.filter((stu) => {
      if (allowedStudentIds && !allowedStudentIds.has(stu.id)) return false;
      const plc = activePlacementByStudent.get(stu.id);
      return plc?.locationId === genLocId && plc.status === 'Aktif';
    });
  }, [students, allowedStudentIds, activePlacementByStudent, genLocId]);

  const matrixShiftChoices = useMemo(() => {
    if (!matrixTarget) return SHIFT_PRESETS;
    const plc =
      (matrixTarget.schedule ? placementById.get(matrixTarget.schedule.placementId) : null) ??
      activePlacementByStudent.get(matrixTarget.student.id);
    const locShifts = plc
      ? resolvedLocationShifts.filter((s) => s.locationId === plc.locationId)
      : [];
    if (locShifts.length > 0) {
      return locShifts.map((s) => ({
        name: s.shiftName,
        start: s.startTime,
        end: s.endTime,
      }));
    }
    return SHIFT_PRESETS;
  }, [matrixTarget, placementById, activePlacementByStudent, resolvedLocationShifts]);

  const flaggedScheduleLogs = useMemo(() => {
    return resolvedLogs
      .filter(
        (l) => l.isFlagged && (l.module === 'Jadwal' || l.module === 'Penempatan')
      )
      .slice(0, 10);
  }, [resolvedLogs]);

  const effectiveMatrixMonth = monthFilter || today.slice(0, 7);

  const matrixDateColumns = useMemo(
    () => getMonthDateColumns(effectiveMatrixMonth),
    [effectiveMatrixMonth]
  );

  const scheduleByStudentAndDate = useMemo(() => {
    const map = new Map<string, PracticeSchedule>();
    for (const sch of schedules) {
      if (!sch.date.startsWith(effectiveMatrixMonth)) continue;
      if (allowedStudentIds && !allowedStudentIds.has(sch.studentId)) continue;
      map.set(`${sch.studentId}::${sch.date}`, sch);
    }
    return map;
  }, [schedules, effectiveMatrixMonth, allowedStudentIds]);

  const matrixLocationGroups = useMemo(() => {
    const targetLocations =
      effectiveLocationFilter === 'all'
        ? resolvedLocations
        : resolvedLocations.filter((l) => l.id === effectiveLocationFilter);

    return targetLocations
      .map((loc) => {
        const locStudents = students
          .filter((stu) => {
            if (allowedStudentIds && !allowedStudentIds.has(stu.id)) return false;
            if (studentFilter !== 'all' && stu.id !== studentFilter) return false;
            const plc = activePlacementByStudent.get(stu.id);
            if (!matchesRoleFilters(stu, plc)) return false;
            const hasActivePlcHere = plc?.locationId === loc.id;
            const hasScheduleHere = schedules.some((s) => {
              if (s.studentId !== stu.id || !s.date.startsWith(effectiveMatrixMonth)) return false;
              const sPlc = placementById.get(s.placementId) ?? plc;
              return sPlc?.locationId === loc.id;
            });
            return hasActivePlcHere || hasScheduleHere;
          })
          .sort((a, b) => a.name.localeCompare(b.name));

        const counts: Record<ShiftVisualCategory, number> = {
          pagi: 0,
          middle: 0,
          sore: 0,
          malam: 0,
          libur: 0,
          lainnya: 0,
        };
        let hadirCount = 0;
        let telatCount = 0;
        let izinSakitCount = 0;
        let alpaCount = 0;
        let pendingValCount = 0;

        for (const stu of locStudents) {
          for (const col of matrixDateColumns) {
            const sch = scheduleByStudentAndDate.get(`${stu.id}::${col.date}`);
            if (sch) {
              const cls = classifyShiftCategory({
                shiftName: sch.shiftName,
                startTime: sch.startTime,
                isHoliday: sch.isHoliday,
              });
              counts[cls.category] += 1;
            }
            const att = attendanceByStudentDate.get(`${stu.id}::${col.date}`);
            if (att) {
              if (att.attendanceStatus === 'Hadir' || att.attendanceStatus === 'Tugas Luar') {
                hadirCount += 1;
              } else if (att.attendanceStatus === 'Terlambat') {
                telatCount += 1;
              } else if (att.attendanceStatus === 'Izin' || att.attendanceStatus === 'Sakit') {
                izinSakitCount += 1;
              } else if (att.attendanceStatus === 'Alpa') {
                alpaCount += 1;
              }
              if (att.validationStatus === 'Menunggu validasi') {
                pendingValCount += 1;
              }
            }
          }
        }

        return {
          location: loc,
          students: locStudents,
          counts,
          attSummary: {
            hadirCount,
            telatCount,
            izinSakitCount,
            alpaCount,
            pendingValCount,
          },
        };
      })
      .filter((g) => g.students.length > 0 || effectiveLocationFilter !== 'all');
  }, [
    effectiveLocationFilter,
    resolvedLocations,
    students,
    allowedStudentIds,
    studentFilter,
    activePlacementByStudent,
    schedules,
    effectiveMatrixMonth,
    placementById,
    matrixDateColumns,
    scheduleByStudentAndDate,
    attendanceByStudentDate,
    teacherFilter,
    adminFilter,
    selectedAdminObj,
  ]);

  const currentYearMonth = today.slice(0, 7);
  const nextYearMonth = shiftYearMonth(currentYearMonth, 1);
  const twoMonthsAhead = shiftYearMonth(currentYearMonth, 2);

  const handleDownloadTemplate = (requestedMonth?: string) => {
    const targetMonth =
      requestedMonth && /^\d{4}-\d{2}$/.test(requestedMonth)
        ? requestedMonth
        : templateMonth && /^\d{4}-\d{2}$/.test(templateMonth)
        ? templateMonth
        : monthFilter || currentYearMonth;
    const label = formatYearMonthLabelId(targetMonth);
    downloadMonthlyScheduleTemplateExcel({
      yearMonth: targetMonth,
      students: filteredStudentsForSelect.length > 0 ? filteredStudentsForSelect : students,
      placements,
      locations: resolvedLocations,
      locationShifts: resolvedLocationShifts,
      existingSchedules: schedules,
    });
    setTemplateModalOpen(false);
    onFeedback({
      ok: true,
      message: `Template Excel jadwal shift untuk ${label} (${targetMonth}) berhasil diunduh. Judul dan kolom "Bulan (YYYY-MM)" sudah terisi otomatis.`,
    });
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setParsingUpload(true);
    setUploadFileName(file.name);
    try {
      const parsedFile = await parseSpreadsheetFile(file, { preferScheduleSheet: true });
      if (!parsedFile.ok) {
        setParsedRows([]);
        setParseErrors([parsedFile.message]);
        setUploadDetectedMonth(null);
        setUploadMonthSource('');
        onFeedback({ ok: false, message: parsedFile.message });
        return;
      }

      const contentMonth = detectYearMonthFromMatrixRows(parsedFile.rows);
      const sheetMonthMatch = parsedFile.sheetName.match(/(\d{4}-\d{2})/);
      const fileMonthMatch = file.name.match(/(\d{4}-\d{2})/);

      let targetMonth = monthFilter || currentYearMonth;
      let monthSource = 'pilihan bulan aktif';
      if (contentMonth) {
        targetMonth = contentMonth;
        monthSource = 'isi kolom/judul Excel';
      } else if (sheetMonthMatch?.[1]) {
        targetMonth = sheetMonthMatch[1];
        monthSource = 'nama sheet';
      } else if (fileMonthMatch?.[1]) {
        targetMonth = fileMonthMatch[1];
        monthSource = 'nama file';
      }

      const useMatrix = isMatrixScheduleRows(parsedFile.rows);
      const result = useMatrix
        ? parseMatrixMonthlyScheduleRows({
            rows: parsedFile.rows,
            yearMonth: targetMonth,
            students,
            placements,
            locationShifts: resolvedLocationShifts,
            allowedStudentIds,
          })
        : parseMonthlyScheduleCsv(
            parsedFile.csvText,
            students,
            placements,
            allowedStudentIds
          );

      const resolvedMonth =
        useMatrix && result.validRows[0]?.date
          ? result.validRows[0].date.slice(0, 7)
          : targetMonth;

      if (useMatrix && resolvedMonth !== monthFilter) {
        setMonthFilter(resolvedMonth);
      }

      setUploadDetectedMonth(useMatrix ? resolvedMonth : null);
      setUploadMonthSource(useMatrix ? monthSource : '');
      setParsedRows(result.validRows);
      setParseErrors(result.errors);
      if (result.validRows.length === 0 && result.errors.length > 0) {
        onFeedback({ ok: false, message: result.errors[0] });
      } else {
        const label = formatYearMonthLabelId(resolvedMonth);
        onFeedback({
          ok: true,
          message: useMatrix
            ? `File matriks ${file.name} untuk ${label} (${resolvedMonth}, terdeteksi dari ${monthSource}) dibaca: ${result.validRows.length} jadwal harian valid siap diterapkan.`
            : `File ${file.name} dibaca: ${result.validRows.length} baris jadwal valid siap diterapkan.`,
        });
      }
    } finally {
      setParsingUpload(false);
    }
  };

  const handleApplyUpload = async () => {
    if (applyingUpload || parsedRows.length === 0) return;
    setApplyingUpload(true);
    try {
      const res = await importMonthlySchedules(parsedRows, uploadFileName);
      onFeedback({ ok: res.ok, message: res.message });
      if (res.ok) {
        setParsedRows([]);
        setParseErrors([]);
        setUploadFileName('');
        setUploadDetectedMonth(null);
        setUploadMonthSource('');
      }
    } finally {
      setApplyingUpload(false);
    }
  };

  const handleAddLocationShift = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!shiftLocId || !newShiftName.trim()) {
      onFeedback({ ok: false, message: 'Pilih tempat praktik dan isi nama shift.' });
      return;
    }
    const res = await saveLocationShift({
      locationId: shiftLocId,
      shiftName: newShiftName.trim(),
      startTime: newShiftStart,
      endTime: newShiftEnd,
      description: newShiftDesc.trim() || undefined,
    });
    onFeedback({ ok: res.ok, message: res.message });
    if (res.ok) {
      setNewShiftName('');
      setNewShiftDesc('');
    }
  };

  const handleGenerateMonthly = async (e: React.FormEvent) => {
    e.preventDefault();
    const chosenShift =
      genLocationShifts.find((s) => s.id === genShiftId) ?? genLocationShifts[0];
    if (!chosenShift) {
      onFeedback({
        ok: false,
        message: 'Belum ada shift terdaftar di lokasi ini. Tambahkan shift lokasi terlebih dahulu.',
      });
      return;
    }
    const targets =
      genStudentId === 'all_in_location'
        ? genLocationStudents
        : genLocationStudents.filter((s) => s.id === genStudentId);

    if (targets.length === 0) {
      onFeedback({
        ok: false,
        message: 'Tidak ada siswa aktif di tempat praktik yang dipilih.',
      });
      return;
    }

    const allRows: ParsedMonthlyScheduleRow[] = [];
    for (const stu of targets) {
      const plc = activePlacementByStudent.get(stu.id);
      if (!plc) continue;
      const rows = generateMonthlyLocationScheduleRows({
        studentId: stu.id,
        studentName: stu.name,
        placementId: plc.id,
        yearMonth: genMonth,
        shiftName: chosenShift.shiftName,
        startTime: chosenShift.startTime,
        endTime: chosenShift.endTime,
        taskRole: genTaskRole,
        holidayWeekdays: genOffDays,
      });
      allRows.push(...rows);
    }

    const locName = resolvedLocations.find((l) => l.id === genLocId)?.name ?? genLocId;
    const res = await importMonthlySchedules(
      allRows,
      `generator-${locName.toLowerCase().replace(/\s+/g, '-')}-${genMonth}`
    );
    onFeedback({ ok: res.ok, message: res.message });
    if (res.ok) setGenOpen(false);
  };

  const openMatrixCell = (
    studentId: string,
    date: string,
    initialTab: 'attendance' | 'shift' = 'attendance'
  ) => {
    const stu = students.find((s) => s.id === studentId);
    if (!stu) return;
    const sch = scheduleByStudentAndDate.get(`${studentId}::${date}`) ?? schedules.find((s) => s.studentId === studentId && s.date === date) ?? null;
    const att = attendanceByStudentDate.get(`${studentId}::${date}`) ?? null;
    const val = att ? validationByAttendanceId.get(att.id) ?? null : null;
    const lv = findApprovedLeave(studentId, date);
    const plc = (sch ? placementById.get(sch.placementId) : null) ?? activePlacementByStudent.get(studentId) ?? null;
    const loc = plc ? resolvedLocations.find((l) => l.id === plc.locationId) : null;
    const tName = teacherNameById.get(plc?.teacherId || stu.teacherId);
    const aName = plc ? adminNameById.get(plc.practiceAdminId) : undefined;

    setMatrixTarget({
      student: stu,
      date,
      schedule: sch,
      attendance: att,
      validation: val,
      leaveRequest: lv,
      locationName: loc?.name,
      teacherName: tName,
      adminName: aName,
      initialTab,
    });
  };

  const openSwapModal = (preselectId?: string) => {
    const first = preselectId || scopedSchedules[0]?.id || swappableList[0]?.id || '';
    const second =
      swappableList.find((s) => s.id !== first)?.id || swappableList[1]?.id || '';
    setSwapIdA(first);
    setSwapIdB(second);
    setSwapReason('');
    setSwapModalOpen(true);
  };

  const handleConfirmSwap = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await swapDailyShifts(swapIdA, swapIdB, swapReason);
    onFeedback({ ok: res.ok, message: res.message });
    if (res.ok) setSwapModalOpen(false);
  };

  return (
    <div className="space-y-5">
      {/* Header & Actions */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">{title}</h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Peta jadwal siswa per tempat praktik terdaftar beserta pedoman shift 1 bulan
              (hari praktik &amp; libur) sebagai acuan absensi masuk dan keluar.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setShiftPanelOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-800 border border-slate-300 bg-white hover:bg-slate-50 rounded-lg min-h-[40px]"
            >
              <Clock className="w-3.5 h-3.5" aria-hidden="true" />
              Daftar Shift Lokasi ({resolvedLocationShifts.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setGenLocId(
                  lockedLocationId ||
                    (effectiveLocationFilter !== 'all'
                      ? effectiveLocationFilter
                      : resolvedLocations[0]?.id || '')
                );
                setGenShiftId('');
                setGenOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg min-h-[40px]"
            >
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              Susun Jadwal 1 Bulan
            </button>
            <button
              type="button"
              onClick={() => {
                setTemplateMonth(monthFilter || currentYearMonth);
                setTemplateModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-blue-800 border border-blue-200 bg-blue-50 hover:bg-blue-100 rounded-lg min-h-[40px] cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              Template Excel
            </button>
            <label
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg min-h-[40px] ${
                parsingUpload ? 'opacity-60 cursor-wait' : 'cursor-pointer'
              }`}
            >
              {parsingUpload ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Upload className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              {parsingUpload ? 'Membaca File...' : 'Upload Excel / CSV'}
              <input
                type="file"
                accept=".xlsx,.xls,.csv,.txt"
                disabled={parsingUpload}
                onChange={(e) => void handleFileChange(e)}
                className="sr-only"
              />
            </label>
            <button
              type="button"
              onClick={() => openSwapModal()}
              disabled={swappableList.length < 2}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-amber-900 border border-amber-300 bg-amber-50 hover:bg-amber-100 rounded-lg min-h-[40px] disabled:opacity-50"
            >
              <ArrowLeftRight className="w-3.5 h-3.5" aria-hidden="true" />
              Tukar Shift
            </button>
            <button
              type="button"
              onClick={() => {
                setBulkDeleteMode('month');
                setBulkDeleteMonth(monthFilter || today.slice(0, 7));
                setBulkDeleteStart(today);
                setBulkDeleteEnd(today);
                setBulkDeleteStudentId(studentFilter !== 'all' ? studentFilter : 'all');
                setBulkDeleteLocId(lockedLocationId ?? locationFilter ?? 'all');
                setBulkDeleteReason('');
                setBulkDeleteOpen(true);
              }}
              disabled={isReadOnlyArchive || schedules.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-rose-700 border border-rose-300 bg-rose-50 hover:bg-rose-100 rounded-lg min-h-[40px] disabled:opacity-50 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              Hapus Jadwal
            </button>
          </div>
        </div>

        {/* Legenda Kode Shift Excel Matriks */}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-3.5 py-2 rounded-lg bg-blue-50/70 border border-blue-200 text-[11px] text-slate-700">
          <span className="font-semibold text-blue-950">
            Format Excel Matriks (Vertikal: Siswa × Horizontal: Tanggal):
          </span>
          {MATRIX_SHIFT_CODES.map((spec) => (
            <span
              key={spec.code}
              className="inline-flex items-center gap-1 font-mono font-semibold text-slate-800"
            >
              <span className="px-1.5 py-0.5 rounded bg-white border border-blue-200 text-blue-800">
                {spec.code}
              </span>
              <span className="font-sans font-medium">{spec.label}</span>
            </span>
          ))}
          <span className="text-slate-600">
            · Kolom <strong>Bulan (YYYY-MM)</strong> &amp; judul sheet menampilkan bulan jadwal dengan jelas sehingga jadwal bulan berikutnya bisa disusun kapan saja. Jam shift otomatis mengikuti <strong>Daftar Shift Lokasi</strong>.
          </span>
        </div>

        {/* Sebaran Siswa per Tempat Praktik */}
        {locationSummaryCards.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {locationSummaryCards.map(({ location: loc, students: locStus, shiftCount }) => {
              const isSelected = effectiveLocationFilter === loc.id;
              return (
                <button
                  key={loc.id}
                  type="button"
                  disabled={Boolean(lockedLocationId)}
                  onClick={() => {
                    if (lockedLocationId) return;
                    setLocationFilter((prev) => (prev === loc.id ? 'all' : loc.id));
                    setStudentFilter('all');
                  }}
                  className={`text-left p-3.5 rounded-xl border transition-colors ${
                    isSelected
                      ? 'border-blue-600 bg-blue-50/70'
                      : 'border-slate-200 bg-slate-50/60 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                      <Building2 className="w-3.5 h-3.5 text-blue-700 shrink-0" aria-hidden="true" />
                      <span>{loc.name}</span>
                    </div>
                    <span className="font-mono text-[11px] font-semibold text-blue-700 whitespace-nowrap">
                      {locStus.length} siswa · {shiftCount} shift
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 mt-1 line-clamp-2">
                    {locStus.length > 0
                      ? locStus.map((s) => s.name).join(', ')
                      : 'Belum ada siswa aktif'}
                  </p>
                </button>
              );
            })}
          </div>
        )}

        {/* Daftar Shift per Tempat Praktik Panel */}
        {shiftPanelOpen && (
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Daftar Shift Terdaftar per Tempat Praktik
                </h3>
                <p className="text-xs text-slate-600">
                  Jam shift ini menjadi pedoman validasi absen masuk dan absen keluar siswa.
                </p>
              </div>
              {!lockedLocationId && (
                <select
                  aria-label="Pilih tempat praktik untuk pengaturan shift"
                  value={shiftLocId}
                  onChange={(e) => setShiftLocId(e.target.value)}
                  className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                >
                  {resolvedLocations.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.name}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
              {activeLocationShifts.map((sh) => (
                <div
                  key={sh.id}
                  className="bg-white border border-slate-200 rounded-lg p-3 flex items-start justify-between gap-2"
                >
                  <div>
                    <div className="text-xs font-semibold text-slate-900">{sh.shiftName}</div>
                    <div className="text-xs font-mono font-semibold text-blue-700 mt-0.5 tabular-nums">
                      {sh.startTime} – {sh.endTime}
                    </div>
                    {sh.description && (
                      <div className="text-[11px] text-slate-500 mt-0.5">{sh.description}</div>
                    )}
                  </div>
                  <button
                    type="button"
                    aria-label={`Hapus shift ${sh.shiftName}`}
                    onClick={() => setPendingDeleteShift(sh)}
                    className="p-1.5 text-red-600 hover:text-red-800 hover:bg-red-50 rounded"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>

            <form
              onSubmit={handleAddLocationShift}
              className="grid grid-cols-1 sm:grid-cols-12 gap-2 pt-2 border-t border-slate-200"
            >
              <input
                type="text"
                placeholder="Nama shift (mis. Shift Banquet)"
                aria-label="Nama shift lokasi baru"
                value={newShiftName}
                onChange={(e) => setNewShiftName(e.target.value)}
                className="sm:col-span-4 px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
              />
              <input
                type="time"
                aria-label="Jam masuk shift lokasi"
                value={newShiftStart}
                onChange={(e) => setNewShiftStart(e.target.value)}
                className="sm:col-span-2 px-2.5 py-2 text-xs font-mono border border-slate-300 rounded-lg bg-white"
              />
              <input
                type="time"
                aria-label="Jam pulang shift lokasi"
                value={newShiftEnd}
                onChange={(e) => setNewShiftEnd(e.target.value)}
                className="sm:col-span-2 px-2.5 py-2 text-xs font-mono border border-slate-300 rounded-lg bg-white"
              />
              <input
                type="text"
                placeholder="Keterangan singkat..."
                aria-label="Keterangan shift lokasi"
                value={newShiftDesc}
                onChange={(e) => setNewShiftDesc(e.target.value)}
                className="sm:col-span-2 px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
              />
              <button
                type="submit"
                className="sm:col-span-2 inline-flex items-center justify-center gap-1 px-3 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                Tambah Shift
              </button>
            </form>
          </div>
        )}

        {/* CSV Upload Preview Box */}
        {(parsedRows.length > 0 || parseErrors.length > 0) && (
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-800">
                <span>
                  File: <span className="font-mono font-semibold">{uploadFileName}</span>
                </span>
                {uploadDetectedMonth && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-blue-100 border border-blue-200 text-blue-900 font-semibold">
                    Bulan: {formatYearMonthLabelId(uploadDetectedMonth)} ({uploadDetectedMonth})
                    {uploadMonthSource ? ` · dari ${uploadMonthSource}` : ''}
                  </span>
                )}
                <span>·</span>
                <span className="font-semibold text-emerald-700">
                  {parsedRows.length} baris valid
                </span>
                {parseErrors.length > 0 && (
                  <span className="font-semibold text-red-700">
                    · {parseErrors.length} baris bermasalah
                  </span>
                )}
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setParsedRows([]);
                    setParseErrors([]);
                    setUploadFileName('');
                    setUploadDetectedMonth(null);
                    setUploadMonthSource('');
                  }}
                  className="px-3 py-1.5 text-xs font-semibold text-slate-700 border border-slate-300 bg-white rounded-lg"
                >
                  Batal
                </button>
                {parsedRows.length > 0 && (
                  <button
                    type="button"
                    disabled={applyingUpload}
                    onClick={() => void handleApplyUpload()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg disabled:opacity-50 cursor-pointer"
                  >
                    {applyingUpload && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
                    {applyingUpload
                      ? 'Menerapkan Jadwal...'
                      : `Terapkan ${parsedRows.length} Jadwal Upload`}
                  </button>
                )}
              </div>
            </div>

            {parseErrors.length > 0 && (
              <ul className="text-xs text-red-700 space-y-1 list-disc pl-4">
                {parseErrors.slice(0, 5).map((err, idx) => (
                  <li key={idx}>{err}</li>
                ))}
              </ul>
            )}

            {parsedRows.length > 0 && (() => {
              const q = previewQuery.trim().toLowerCase();
              const togglePreviewSort = (key: string) =>
                setPreviewSort((prev) =>
                  prev.key === key
                    ? { key, dir: prev.dir === 'asc' ? 'desc' : 'asc' }
                    : { key, dir: 'asc' }
                );
              const filteredRows = parsedRows
                .filter((r) => {
                  if (!q) return true;
                  return [r.date, r.studentName, r.isHoliday ? 'Libur' : r.shiftName, r.taskRole]
                    .filter(Boolean)
                    .join(' ')
                    .toLowerCase()
                    .includes(q);
                })
                .sort((a, b) => {
                  const getVal = (r: typeof a) => {
                    switch (previewSort.key) {
                      case 'student':
                        return r.studentName;
                      case 'shift':
                        return r.isHoliday ? 'Libur' : r.shiftName;
                      case 'time':
                        return r.isHoliday ? '' : r.startTime;
                      case 'role':
                        return r.isHoliday ? '' : r.taskRole;
                      case 'date':
                      default:
                        return r.date;
                    }
                  };
                  return compareTableValues(getVal(a), getVal(b), previewSort.dir);
                });
              return (
                <div className="border border-slate-200 rounded-lg bg-white overflow-hidden">
                  <TableToolbar
                    compact
                    searchQuery={previewQuery}
                    onSearchChange={setPreviewQuery}
                    sortKey={previewSort.key}
                    sortDir={previewSort.dir}
                    sortOptions={[
                      { key: 'date', label: 'Tanggal' },
                      { key: 'student', label: 'Siswa' },
                      { key: 'shift', label: 'Shift' },
                      { key: 'time', label: 'Jam' },
                      { key: 'role', label: 'Peran Tugas' },
                    ]}
                    onSortKeyChange={(key) => setPreviewSort((p) => ({ ...p, key }))}
                    onToggleSortDir={() =>
                      setPreviewSort((p) => ({
                        ...p,
                        dir: p.dir === 'asc' ? 'desc' : 'asc',
                      }))
                    }
                    filteredCount={filteredRows.length}
                    totalCount={parsedRows.length}
                    placeholder="Cari pratinjau jadwal..."
                    onReset={() => {
                      setPreviewQuery('');
                      setPreviewSort({ key: 'date', dir: 'asc' });
                    }}
                  />
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                          <th className="py-2 px-3 w-10 text-center">No</th>
                          <SortableTh
                            label="Tanggal"
                            sortKey="date"
                            activeSortKey={previewSort.key}
                            sortDir={previewSort.dir}
                            onSort={togglePreviewSort}
                            className="py-2 px-3"
                          />
                          <SortableTh
                            label="Siswa"
                            sortKey="student"
                            activeSortKey={previewSort.key}
                            sortDir={previewSort.dir}
                            onSort={togglePreviewSort}
                            className="py-2 px-3"
                          />
                          <SortableTh
                            label="Shift"
                            sortKey="shift"
                            activeSortKey={previewSort.key}
                            sortDir={previewSort.dir}
                            onSort={togglePreviewSort}
                            className="py-2 px-3"
                          />
                          <SortableTh
                            label="Jam"
                            sortKey="time"
                            activeSortKey={previewSort.key}
                            sortDir={previewSort.dir}
                            onSort={togglePreviewSort}
                            className="py-2 px-3"
                          />
                          <SortableTh
                            label="Peran Tugas"
                            sortKey="role"
                            activeSortKey={previewSort.key}
                            sortDir={previewSort.dir}
                            onSort={togglePreviewSort}
                            className="py-2 px-3"
                          />
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredRows.slice(0, 20).map((r, i) => (
                          <tr key={`${r.studentId}-${r.date}-${i}`}>
                            <td className="py-2 px-3 text-center font-mono tabular-nums text-slate-500">
                              {i + 1}
                            </td>
                            <td className="py-2 px-3 font-mono tabular-nums">{r.date}</td>
                            <td className="py-2 px-3 font-medium text-slate-900">{r.studentName}</td>
                            <td className="py-2 px-3">{r.isHoliday ? 'Libur' : r.shiftName}</td>
                            <td className="py-2 px-3 font-mono tabular-nums">
                              {r.isHoliday ? '—' : `${r.startTime}–${r.endTime}`}
                            </td>
                            <td className="py-2 px-3">{r.isHoliday ? '—' : r.taskRole}</td>
                          </tr>
                        ))}
                        {filteredRows.length === 0 && (
                          <tr>
                            <td colSpan={6} className="py-4 px-3 text-center text-slate-500">
                              Tidak ada baris pratinjau yang sesuai pencarian.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            })()}
          </div>
        )}

        {/* Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 pt-1">
          <div>
            <label htmlFor="sch-loc" className="block text-xs font-semibold text-slate-700 mb-1">
              Tempat Praktik
            </label>
            <select
              id="sch-loc"
              value={effectiveLocationFilter}
              disabled={Boolean(lockedLocationId)}
              onChange={(e) => {
                setLocationFilter(e.target.value);
                setStudentFilter('all');
              }}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white disabled:bg-slate-100"
            >
              {!lockedLocationId && (
                <option value="all">Semua Tempat ({resolvedLocations.length})</option>
              )}
              {resolvedLocations.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="sch-teacher" className="block text-xs font-semibold text-slate-700 mb-1">
              Guru Pembimbing
            </label>
            <select
              id="sch-teacher"
              value={teacherFilter}
              onChange={(e) => {
                setTeacherFilter(e.target.value);
                setStudentFilter('all');
              }}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
            >
              <option value="all">Semua Guru ({resolvedTeachers.length})</option>
              {resolvedTeachers.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="sch-admin" className="block text-xs font-semibold text-slate-700 mb-1">
              Admin Praktik
            </label>
            <select
              id="sch-admin"
              value={adminFilter}
              onChange={(e) => {
                setAdminFilter(e.target.value);
                setStudentFilter('all');
              }}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
            >
              <option value="all">Semua Admin ({resolvedPracticeAdmins.length})</option>
              {resolvedPracticeAdmins.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="sch-student" className="block text-xs font-semibold text-slate-700 mb-1">
              Per Orang (Siswa)
            </label>
            <select
              id="sch-student"
              value={studentFilter}
              onChange={(e) => setStudentFilter(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
            >
              <option value="all">
                Semua Siswa ({filteredStudentsForSelect.length})
              </option>
              {filteredStudentsForSelect.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.nis})
                </option>
              ))}
            </select>
          </div>
          <div>
            <div className="flex items-center justify-between gap-2 mb-1">
              <label htmlFor="sch-month" className="block text-xs font-semibold text-slate-700">
                Bulan ({formatYearMonthLabelId(effectiveMatrixMonth)})
              </label>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setMonthFilter(currentYearMonth)}
                  className={`px-1.5 py-0.5 text-[10px] font-semibold rounded border cursor-pointer ${
                    effectiveMatrixMonth === currentYearMonth
                      ? 'bg-blue-700 text-white border-blue-700'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  Bulan Ini
                </button>
                <button
                  type="button"
                  onClick={() => setMonthFilter(nextYearMonth)}
                  className={`px-1.5 py-0.5 text-[10px] font-semibold rounded border cursor-pointer ${
                    effectiveMatrixMonth === nextYearMonth
                      ? 'bg-blue-700 text-white border-blue-700'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  Bulan Berikutnya
                </button>
              </div>
            </div>
            <input
              id="sch-month"
              type="month"
              value={monthFilter}
              onChange={(e) => setMonthFilter(e.target.value)}
              className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg bg-white"
            />
          </div>
        </div>
      </section>

      {/* Schedule View Header & Toggle */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <Calendar className="w-4 h-4 text-slate-600" aria-hidden="true" />
            <span>
              {viewMode === 'matrix'
                ? `Matriks Shift & Kehadiran per Tempat Praktik — ${formatYearMonthLabelId(effectiveMatrixMonth)} (${effectiveMatrixMonth})`
                : viewMode === 'calendar'
                ? `Histori Absen Bulanan Siswa — ${formatYearMonthLabelId(effectiveMatrixMonth)} (${effectiveMatrixMonth})`
                : `Daftar Shift & Status Absensi (${scopedSchedules.length} entri)`}
            </span>
          </div>
          <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setViewMode('matrix')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                viewMode === 'matrix'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Grid3X3 className="w-3.5 h-3.5" aria-hidden="true" />
              Matriks per Tempat
            </button>
            <button
              type="button"
              onClick={() => setViewMode('calendar')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                viewMode === 'calendar'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <CalendarDays className="w-3.5 h-3.5" aria-hidden="true" />
              Kalender Absen Bulanan
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                viewMode === 'table'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <List className="w-3.5 h-3.5" aria-hidden="true" />
              Daftar Baris ({scopedSchedules.length})
            </button>
          </div>
        </div>

        {viewMode === 'matrix' ? (
          <div className="p-4 sm:p-5 space-y-5">
            {/* Color Legend Bar: Shift + Attendance Status */}
            <div className="space-y-2 px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  <span className="font-semibold text-slate-700 mr-1">Warna Shift:</span>
                  {(['pagi', 'middle', 'sore', 'malam', 'libur'] as ShiftVisualCategory[]).map(
                    (cat) => {
                      const st = SHIFT_CELL_STYLES[cat];
                      return (
                        <span
                          key={cat}
                          className={`shift-matrix-preserve inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border text-[11px] font-semibold ${st.cell}`}
                        >
                          <span className={`shift-matrix-preserve w-2 h-2 rounded-full ${st.dot}`} aria-hidden="true" />
                          {st.legendLabel}
                        </span>
                      );
                    }
                  )}
                </div>
                <span className="text-[11px] text-slate-600">
                  Klik sel mana saja untuk edit absen, validasi, keterangan, atau ubah shift.
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-200 text-[10px]">
                <span className="font-semibold text-slate-700 mr-1">Status Absensi:</span>
                {(['Hadir', 'Terlambat', 'Tugas Luar', 'Izin', 'Sakit', 'Alpa'] as AttendanceStatus[]).map(
                  (status) => {
                    const meta = ATTENDANCE_BADGE_META[status];
                    return (
                      <span
                        key={status}
                        className="inline-flex items-center gap-1 text-slate-700 font-medium mr-1.5"
                      >
                        <span
                          className={`shift-matrix-preserve inline-flex items-center justify-center px-1 py-0.5 rounded text-[9px] font-bold border leading-none ${meta.className}`}
                        >
                          {meta.code}
                        </span>
                        {meta.label}
                      </span>
                    );
                  }
                )}
                <span className="inline-flex items-center gap-1 text-red-800 font-bold mr-1.5">
                  <span className="shift-matrix-preserve inline-flex items-center justify-center px-1.5 py-0.5 rounded text-[9px] font-bold border leading-none bg-red-600 text-white border-red-800">
                    ⚠ A!
                  </span>
                  Alpa / Blm Check-out (Warning)
                </span>
                <span className="inline-flex items-center gap-1 text-orange-800 font-bold mr-1.5">
                  <span className="shift-matrix-preserve inline-flex items-center justify-center px-1.5 py-0.5 rounded text-[9px] font-bold border leading-none bg-orange-500 text-white border-orange-700">
                    ⚠ BA
                  </span>
                  Belum Absen Sesuai Jadwal (Warning)
                </span>
                <span className="inline-flex items-center gap-1 text-violet-900 font-bold mr-1.5">
                  <span className="shift-matrix-preserve inline-flex items-center justify-center px-1.5 py-0.5 rounded text-[9px] font-bold border leading-none bg-violet-600 text-white border-violet-800">
                    ✎ Admin
                  </span>
                  Diubah Admin/Guru/Super Admin
                </span>
                <span className="text-slate-300 mx-1">|</span>
                <span className="text-slate-600 font-medium">
                  Validasi: <strong>✓</strong> Valid · <strong>!</strong> Klarifikasi/Pembinaan · <strong>×</strong> Ditolak · <strong>…</strong> Menunggu
                </span>
              </div>
            </div>

            {matrixLocationGroups.length === 0 ? (
              <div className="py-8 px-4 text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-xl">
                Belum ada siswa atau jadwal praktik pada lokasi/filter yang dipilih. Gunakan tombol
                Susun Jadwal 1 Bulan atau Upload Excel / CSV untuk mengisi matriks.
              </div>
            ) : (
              <div className="space-y-5">
                {matrixLocationGroups.map(({ location: loc, students: locStudents, counts, attSummary }) => (
                  <section
                    key={loc.id}
                    className="border border-slate-200 rounded-xl overflow-hidden bg-white"
                  >
                    <div className="px-4 py-3 bg-slate-50/90 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                          <Building2 className="w-4 h-4 text-blue-700 shrink-0" aria-hidden="true" />
                          <span>{loc.name}</span>
                          <span className="text-xs font-mono font-semibold text-slate-500">
                            ({locStudents.length} siswa)
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-600 mt-0.5">{loc.address}</p>
                        <div className="flex flex-wrap items-center gap-2 mt-1.5 text-[10px] font-semibold">
                          <span className="text-emerald-700">Hadir/TL: {attSummary.hadirCount}</span>
                          <span className="text-orange-700">Telat: {attSummary.telatCount}</span>
                          <span className="text-sky-700">Izin/Sakit: {attSummary.izinSakitCount}</span>
                          <span className="text-red-700">Alpa: {attSummary.alpaCount}</span>
                          {attSummary.pendingValCount > 0 && (
                            <span className="text-amber-700">
                              Menunggu Validasi: {attSummary.pendingValCount}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono tabular-nums">
                        {(['pagi', 'middle', 'sore', 'malam', 'libur'] as ShiftVisualCategory[]).map(
                          (cat) => {
                            const total = counts[cat];
                            if (total === 0 && cat === 'malam') return null;
                            const st = SHIFT_CELL_STYLES[cat];
                            return (
                              <span
                                key={cat}
                                className={`shift-matrix-preserve inline-flex items-center gap-1 px-2 py-0.5 rounded border font-semibold ${st.cell}`}
                              >
                                <span
                                  className={`shift-matrix-preserve w-1.5 h-1.5 rounded-full ${st.dot}`}
                                  aria-hidden="true"
                                />
                                {st.legendLabel}: {total}
                              </span>
                            );
                          }
                        )}
                      </div>
                    </div>

                    {locStudents.length === 0 ? (
                      <div className="p-5 text-xs text-slate-500 text-center">
                        Belum ada siswa yang ditempatkan di {loc.name}.
                      </div>
                    ) : (() => {
                      const q = matrixQuery.trim().toLowerCase();
                      const toggleMatrixSort = (key: string) =>
                        setMatrixSort((prev) =>
                          prev.key === key
                            ? { key, dir: prev.dir === 'asc' ? 'desc' : 'asc' }
                            : { key, dir: 'asc' }
                        );
                      const sortedLocStudents = locStudents
                        .filter((stu) => {
                          if (!q) return true;
                          return [stu.name, stu.nis, stu.className]
                            .filter(Boolean)
                            .join(' ')
                            .toLowerCase()
                            .includes(q);
                        })
                        .sort((a, b) => {
                          const getVal = (stu: typeof a) => {
                            switch (matrixSort.key) {
                              case 'nis':
                                return stu.nis;
                              case 'class':
                                return stu.className;
                              case 'name':
                              default:
                                return stu.name;
                            }
                          };
                          return compareTableValues(getVal(a), getVal(b), matrixSort.dir);
                        });
                      return (
                        <>
                          <TableToolbar
                            compact
                            searchQuery={matrixQuery}
                            onSearchChange={setMatrixQuery}
                            sortKey={matrixSort.key}
                            sortDir={matrixSort.dir}
                            sortOptions={[
                              { key: 'name', label: 'Nama Siswa' },
                              { key: 'nis', label: 'NIS' },
                              { key: 'class', label: 'Kelas' },
                            ]}
                            onSortKeyChange={(key) => setMatrixSort((p) => ({ ...p, key }))}
                            onToggleSortDir={() =>
                              setMatrixSort((p) => ({
                                ...p,
                                dir: p.dir === 'asc' ? 'desc' : 'asc',
                              }))
                            }
                            filteredCount={sortedLocStudents.length}
                            totalCount={locStudents.length}
                            placeholder="Cari nama, NIS, atau kelas di matriks..."
                            onReset={() => {
                              setMatrixQuery('');
                              setMatrixSort({ key: 'name', dir: 'asc' });
                            }}
                          />
                          <div className="overflow-x-auto">
                            <table className="w-full border-collapse text-left">
                              <thead>
                                <tr className="border-b border-slate-200 bg-slate-50 text-[11px]">
                                  <th className="sticky left-0 z-20 bg-slate-50 border-r border-slate-200 py-2.5 px-2 font-bold text-slate-700 w-10 text-center">
                                    No
                                  </th>
                                  <SortableTh
                                    label="Nama Siswa"
                                    sortKey="name"
                                    activeSortKey={matrixSort.key}
                                    sortDir={matrixSort.dir}
                                    onSort={toggleMatrixSort}
                                    className="sticky left-10 z-20 bg-slate-50 border-r border-slate-200 py-2.5 px-3 font-bold text-slate-800 min-w-[175px] sm:min-w-[205px]"
                                  />
                                  {matrixDateColumns.map((col) => {
                                    const isToday = col.date === today;
                                    return (
                                      <th
                                        key={col.date}
                                        className={`py-2 px-1 text-center font-mono border-r border-slate-100 min-w-[56px] ${
                                          isToday
                                            ? 'bg-blue-100 text-blue-950 font-bold'
                                            : col.isWeekend
                                            ? 'bg-rose-50/70 text-rose-800'
                                            : 'text-slate-600'
                                        }`}
                                        title={col.date}
                                      >
                                        <div className="text-[11px] leading-none">{col.dayNum}</div>
                                        <div className="text-[9px] font-sans font-medium mt-0.5 opacity-80">
                                          {col.weekdayShort}
                                        </div>
                                      </th>
                                    );
                                  })}
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-100 text-xs">
                                {sortedLocStudents.length === 0 ? (
                                  <tr>
                                    <td
                                      colSpan={matrixDateColumns.length + 2}
                                      className="py-5 px-4 text-center text-slate-500"
                                    >
                                      Tidak ada siswa yang cocok dengan pencarian di {loc.name}.
                                    </td>
                                  </tr>
                                ) : (
                                  sortedLocStudents.map((stu, stuIdx) => (
                                    <tr key={stu.id} className="hover:bg-slate-50/60">
                                      <td className="sticky left-0 z-10 bg-white border-r border-slate-200 py-2 px-2 text-center font-mono tabular-nums text-slate-500 align-middle">
                                        {stuIdx + 1}
                                      </td>
                                      <td className="sticky left-10 z-10 bg-white border-r border-slate-200 py-2 px-3 align-middle">
                                        <div className="font-semibold text-slate-900 truncate max-w-[160px] sm:max-w-[190px]">
                                          {stu.name}
                                        </div>
                                        <div className="text-[10px] font-mono text-slate-500 truncate">
                                          {stu.nis} · {stu.className}
                                        </div>
                                      </td>
                                      {matrixDateColumns.map((col) => {
                                        const sch = scheduleByStudentAndDate.get(
                                          `${stu.id}::${col.date}`
                                        );
                                        const att = attendanceByStudentDate.get(
                                          `${stu.id}::${col.date}`
                                        ) ?? null;
                                        const val = att ? validationByAttendanceId.get(att.id) ?? null : null;
                                        const lv = findApprovedLeave(stu.id, col.date);
                                        const effectiveStatus: AttendanceStatus | null = att
                                          ? getEffectiveAttendanceStatus(att, today)
                                          : lv
                                          ? lv.kind === 'sakit'
                                            ? 'Sakit'
                                            : 'Izin'
                                          : null;
                                        const badgeMeta = effectiveStatus
                                          ? ATTENDANCE_BADGE_META[effectiveStatus]
                                          : null;
                                        const valInd = getValidationIndicator(att, val);
                                        const isToday = col.date === today;
                                        const isAlpaWarning = effectiveStatus === 'Alpa';
                                        const nowWitaStr = new Date().toLocaleTimeString('en-GB', {
                                          hour: '2-digit',
                                          minute: '2-digit',
                                          hour12: false,
                                          timeZone: 'Asia/Makassar',
                                        });
                                        const nowWitaMins = timeToMinutes(nowWitaStr);
                                        const schStartMins =
                                          sch && !sch.isHoliday ? timeToMinutes(sch.startTime) : null;
                                        const isUncheckedScheduledWarning =
                                          Boolean(sch) &&
                                          !sch?.isHoliday &&
                                          !att &&
                                          !lv &&
                                          (col.date < today ||
                                            (isToday &&
                                              schStartMins !== null &&
                                              nowWitaMins !== null &&
                                              nowWitaMins >= schStartMins));

                                        const tooltipParts = [`${stu.name} · ${col.date}`];
                                        tooltipParts.push(
                                          sch
                                            ? sch.isHoliday
                                              ? 'Shift: Libur / Off Duty'
                                              : `Shift: ${sch.shiftName} (${sch.startTime}–${sch.endTime}) · ${sch.taskRole ?? '-'}`
                                            : 'Shift: Belum dijadwalkan'
                                        );
                                        const attEditLogs = att
                                          ? attendanceEditMap.get(att.id) ?? []
                                          : [];
                                        const isEditedByStaff = attEditLogs.length > 0;
                                        if (att) {
                                          tooltipParts.push(
                                            `Absen: ${att.attendanceStatus} (${att.checkInTime ?? '--:--'}–${att.checkOutTime ?? '--:--'})`
                                          );
                                          tooltipParts.push(`Validasi: ${att.validationStatus}`);
                                          if (val?.teacherVerdict) {
                                            tooltipParts.push(`Validasi Guru: ${val.teacherVerdict}`);
                                          }
                                          if (isEditedByStaff) {
                                            const latest = attEditLogs[0];
                                            tooltipParts.push(
                                              `DIUBAH (${attEditLogs.length}×) oleh ${latest.userName} (${formatEditorRoleLabel(latest.userRole)})`
                                            );
                                            if (latest.beforeData || latest.afterData) {
                                              tooltipParts.push(
                                                `Perubahan: ${latest.beforeData ?? '-'} → ${latest.afterData ?? '-'}`
                                              );
                                            }
                                            if (latest.reason) {
                                              tooltipParts.push(`Alasan: ${latest.reason}`);
                                            }
                                          }
                                        } else if (lv) {
                                          tooltipParts.push(
                                            `Surat ${lv.kind === 'sakit' ? 'Sakit' : 'Izin'} disetujui`
                                          );
                                        }
                                        tooltipParts.push('Klik untuk edit absen / validasi / shift');

                                        if (!sch) {
                                          return (
                                            <td
                                              key={col.date}
                                              className={`p-1 border-r border-slate-100 text-center align-middle ${
                                                isToday
                                                  ? 'bg-blue-50/40'
                                                  : col.isWeekend
                                                  ? 'bg-rose-50/30'
                                                  : ''
                                              }`}
                                            >
                                              <button
                                                type="button"
                                                onClick={() => openMatrixCell(stu.id, col.date, 'attendance')}
                                                title={tooltipParts.join('\n')}
                                                className="w-full min-h-[34px] rounded-md border border-dashed border-transparent hover:border-blue-300 hover:bg-blue-50/70 flex flex-col items-center justify-center gap-0.5 cursor-pointer"
                                              >
                                                {badgeMeta ? (
                                                  <span
                                                    className={`shift-matrix-preserve inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9px] font-bold border leading-none ${badgeMeta.className}`}
                                                  >
                                                    {badgeMeta.code}
                                                    {valInd && (
                                                      <span className={valInd.toneClass}>{valInd.symbol}</span>
                                                    )}
                                                  </span>
                                                ) : (
                                                  <span className="text-[10px] text-slate-300 select-none">
                                                    —
                                                  </span>
                                                )}
                                              </button>
                                            </td>
                                          );
                                        }

                                        const cls = classifyShiftCategory({
                                          shiftName: sch.shiftName,
                                          startTime: sch.startTime,
                                          isHoliday: sch.isHoliday,
                                        });
                                        const st = SHIFT_CELL_STYLES[cls.category];
                                        const warningCellClass = isAlpaWarning
                                          ? 'bg-red-600 text-white border-red-800 ring-1 ring-red-300'
                                          : isUncheckedScheduledWarning
                                          ? col.date < today
                                            ? 'bg-orange-500 text-white border-orange-700 ring-1 ring-orange-300'
                                            : 'bg-amber-500 text-white border-amber-700'
                                          : st.cell;
                                        return (
                                          <td
                                            key={col.date}
                                            className={`p-1 border-r border-slate-100 text-center align-middle ${
                                              isToday ? 'bg-blue-50/60' : ''
                                            }`}
                                          >
                                            <button
                                              type="button"
                                              onClick={() => openMatrixCell(stu.id, col.date, 'attendance')}
                                              title={
                                                isUncheckedScheduledWarning
                                                  ? `${tooltipParts.join('\n')}\nPERINGATAN: Belum mulai absen sesuai jadwal!`
                                                  : isAlpaWarning
                                                  ? `${tooltipParts.join('\n')}\nPERINGATAN: Status Alpa (${att?.validationStatus ?? 'Belum divalidasi'})`
                                                  : tooltipParts.join('\n')
                                              }
                                              className={`shift-matrix-preserve relative w-full px-1 py-1 rounded-md border text-[10px] leading-tight font-semibold transition-colors cursor-pointer flex flex-col items-center gap-0.5 ${warningCellClass} ${
                                                isEditedByStaff
                                                  ? 'ring-2 ring-violet-600 ring-offset-1'
                                                  : ''
                                              }`}
                                            >
                                              {isEditedByStaff && (
                                                <span
                                                  aria-label="Diubah oleh admin/guru"
                                                  className="shift-matrix-preserve absolute -top-1.5 -right-1.5 px-1 py-[1px] rounded-full bg-violet-700 text-white text-[8px] font-bold leading-none shadow-xs border border-white"
                                                >
                                                  ✎
                                                </span>
                                              )}
                                              <span className="block truncate max-w-full">
                                                {isAlpaWarning
                                                  ? '⚠ Alpa'
                                                  : isUncheckedScheduledWarning
                                                  ? '⚠ Belum'
                                                  : cls.shortLabel}
                                              </span>
                                              <span className="block text-[9px] font-mono opacity-90 tabular-nums">
                                                {sch.isHoliday ? 'OFF' : sch.startTime}
                                              </span>
                                              {isAlpaWarning ? (
                                                <span className="shift-matrix-preserve inline-flex items-center gap-0.5 px-1 py-[1px] rounded text-[8px] font-bold border leading-none bg-red-900/80 text-white border-red-200/70">
                                                  A!
                                                  {valInd && (
                                                    <span className={valInd.toneClass}>{valInd.symbol}</span>
                                                  )}
                                                </span>
                                              ) : isUncheckedScheduledWarning ? (
                                                <span className="shift-matrix-preserve inline-flex items-center gap-0.5 px-1 py-[1px] rounded text-[8px] font-bold border leading-none bg-black/20 text-white border-white/50">
                                                  BA
                                                </span>
                                              ) : badgeMeta ? (
                                                <span
                                                  className={`shift-matrix-preserve inline-flex items-center gap-0.5 px-1 py-[1px] rounded text-[8px] font-bold border leading-none ${badgeMeta.className}`}
                                                >
                                                  {badgeMeta.code}
                                                  {valInd && (
                                                    <span className={valInd.toneClass}>{valInd.symbol}</span>
                                                  )}
                                                </span>
                                              ) : null}
                                            </button>
                                          </td>
                                        );
                                      })}
                                    </tr>
                                  ))
                                )}
                              </tbody>
                            </table>
                          </div>
                        </>
                      );
                    })()}
                  </section>
                ))}
              </div>
            )}
          </div>
        ) : viewMode === 'calendar' ? (
          <div className="p-4 sm:p-5 space-y-3">
            <MonthlyAttendanceCalendarPanel
              students={filteredStudentsForSelect}
              attendanceRecords={resolvedAttendance.filter((a) =>
                filteredStudentIdSet.has(a.studentId)
              )}
              schedules={schedules.filter((s) => filteredStudentIdSet.has(s.studentId))}
              leaveRequests={resolvedLeaves.filter((l) =>
                filteredStudentIdSet.has(l.studentId)
              )}
              controlledMonth={effectiveMatrixMonth}
              onMonthChange={(m) => setMonthFilter(m)}
              controlledStudentId={
                studentFilter !== 'all' && filteredStudentIdSet.has(studentFilter)
                  ? studentFilter
                  : undefined
              }
              onStudentChange={(sid) => setStudentFilter(sid)}
              actionLabel="Edit Absen & Validasi"
              onActionDay={(studentId, date) => openMatrixCell(studentId, date, 'attendance')}
              title={`Histori Absen Bulanan Siswa (${effectiveMatrixMonth})`}
            />
          </div>
        ) : (() => {
          const q = listQuery.trim().toLowerCase();
          const toggleListSort = (key: string) =>
            setListSort((prev) =>
              prev.key === key
                ? { key, dir: prev.dir === 'asc' ? 'desc' : 'asc' }
                : { key, dir: 'asc' }
            );
          const rows = scopedSchedules
            .filter((sch) => {
              if (!q) return true;
              const stu = students.find((s) => s.id === sch.studentId);
              const plc =
                placementById.get(sch.placementId) ??
                activePlacementByStudent.get(sch.studentId);
              const loc = resolvedLocations.find((l) => l.id === plc?.locationId);
              const att = attendanceByStudentDate.get(`${sch.studentId}::${sch.date}`) ?? null;
              return [
                sch.date,
                stu?.name,
                stu?.nis,
                loc?.name,
                sch.isHoliday ? 'Libur' : sch.shiftName,
                att?.attendanceStatus,
                att?.validationStatus,
                plc ? teacherNameById.get(plc.teacherId) : '',
              ]
                .filter(Boolean)
                .join(' ')
                .toLowerCase()
                .includes(q);
            })
            .sort((a, b) => {
              const getVal = (sch: typeof a) => {
                const stu = students.find((s) => s.id === sch.studentId);
                const plc =
                  placementById.get(sch.placementId) ??
                  activePlacementByStudent.get(sch.studentId);
                const loc = resolvedLocations.find((l) => l.id === plc?.locationId);
                const att = attendanceByStudentDate.get(`${sch.studentId}::${sch.date}`) ?? null;
                switch (listSort.key) {
                  case 'student':
                    return stu?.name ?? sch.studentId;
                  case 'location':
                    return loc?.name ?? '';
                  case 'shift':
                    return sch.isHoliday ? 'Libur' : sch.shiftName;
                  case 'attendance':
                    return att?.attendanceStatus ?? '';
                  case 'date':
                  default:
                    return sch.date;
                }
              };
              return compareTableValues(getVal(a), getVal(b), listSort.dir);
            });
          return (
            <div>
              <TableToolbar
                searchQuery={listQuery}
                onSearchChange={setListQuery}
                sortKey={listSort.key}
                sortDir={listSort.dir}
                sortOptions={[
                  { key: 'date', label: 'Tanggal' },
                  { key: 'student', label: 'Siswa' },
                  { key: 'location', label: 'Tempat Praktik' },
                  { key: 'shift', label: 'Shift & Jam' },
                  { key: 'attendance', label: 'Absensi' },
                ]}
                onSortKeyChange={(key) => setListSort((p) => ({ ...p, key }))}
                onToggleSortDir={() =>
                  setListSort((p) => ({
                    ...p,
                    dir: p.dir === 'asc' ? 'desc' : 'asc',
                  }))
                }
                filteredCount={rows.length}
                totalCount={scopedSchedules.length}
                placeholder="Cari tanggal, siswa, tempat, shift, status..."
                onReset={() => {
                  setListQuery('');
                  setListSort({ key: 'date', dir: 'asc' });
                }}
              />
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                      <th className="py-3 px-3 w-12 text-center">No</th>
                      <SortableTh
                        label="Tanggal"
                        sortKey="date"
                        activeSortKey={listSort.key}
                        sortDir={listSort.dir}
                        onSort={toggleListSort}
                        className="py-3 px-4"
                      />
                      <SortableTh
                        label="Siswa"
                        sortKey="student"
                        activeSortKey={listSort.key}
                        sortDir={listSort.dir}
                        onSort={toggleListSort}
                        className="py-3 px-4"
                      />
                      <SortableTh
                        label="Tempat Praktik"
                        sortKey="location"
                        activeSortKey={listSort.key}
                        sortDir={listSort.dir}
                        onSort={toggleListSort}
                        className="py-3 px-4"
                      />
                      <SortableTh
                        label="Shift & Jam"
                        sortKey="shift"
                        activeSortKey={listSort.key}
                        sortDir={listSort.dir}
                        onSort={toggleListSort}
                        className="py-3 px-4"
                      />
                      <SortableTh
                        label="Absensi & Validasi"
                        sortKey="attendance"
                        activeSortKey={listSort.key}
                        sortDir={listSort.dir}
                        onSort={toggleListSort}
                        className="py-3 px-4"
                      />
                      <th className="py-3 px-4 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {rows.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-6 px-4 text-center text-xs text-slate-500">
                          {scopedSchedules.length === 0
                            ? 'Tidak ada jadwal pada bulan/tempat/filter ini. Gunakan Susun Jadwal 1 Bulan atau Upload Excel / CSV untuk menambahkan jadwal.'
                            : 'Tidak ada jadwal yang sesuai pencarian.'}
                        </td>
                      </tr>
                    ) : (
                      rows.map((sch, idx) => {
                        const stu = students.find((s) => s.id === sch.studentId);
                        const plc =
                          placementById.get(sch.placementId) ??
                          activePlacementByStudent.get(sch.studentId);
                        const loc = resolvedLocations.find((l) => l.id === plc?.locationId);
                        const att = attendanceByStudentDate.get(`${sch.studentId}::${sch.date}`) ?? null;
                        const val = att ? validationByAttendanceId.get(att.id) ?? null : null;
                        const badgeMeta = att ? ATTENDANCE_BADGE_META[att.attendanceStatus] : null;
                        return (
                          <tr key={sch.id} className="hover:bg-slate-50">
                            <td className="py-3 px-3 text-center font-mono tabular-nums text-xs text-slate-500">
                              {idx + 1}
                            </td>
                            <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-900 whitespace-nowrap">
                              {sch.date}
                              {sch.date === today && (
                                <span className="ml-2 text-blue-700 font-sans font-semibold">
                                  Hari Ini
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap">
                              <div className="font-medium text-slate-900 text-xs">
                                {stu?.name ?? sch.studentId}
                              </div>
                              {plc && (
                                <div className="text-[10px] text-slate-500">
                                  Guru: {teacherNameById.get(plc.teacherId) ?? '—'}
                                </div>
                              )}
                            </td>
                            <td className="py-3 px-4 text-xs text-slate-700 whitespace-nowrap">
                              {loc?.name ?? 'Belum ditempatkan'}
                            </td>
                            <td className="py-3 px-4 text-xs text-slate-700 whitespace-nowrap">
                              {sch.isHoliday ? (
                                <span className="text-slate-500">Jadwal Libur / Off</span>
                              ) : (
                                <>
                                  <span className="font-medium text-slate-900">{sch.shiftName}</span>{' '}
                                  <span className="font-mono tabular-nums text-slate-600">
                                    ({sch.startTime}–{sch.endTime})
                                  </span>
                                </>
                              )}
                            </td>
                            <td className="py-3 px-4 text-xs whitespace-nowrap">
                              {att && badgeMeta ? (
                                <div className="space-y-0.5">
                                  <div className="flex items-center gap-1.5">
                                    <span
                                      className={`shift-matrix-preserve inline-flex px-1.5 py-0.5 rounded text-[10px] font-bold border ${badgeMeta.className}`}
                                    >
                                      {att.attendanceStatus}
                                    </span>
                                    <span className="font-mono text-[11px] text-slate-600">
                                      {att.checkInTime ?? '--:--'}–{att.checkOutTime ?? '--:--'}
                                    </span>
                                  </div>
                                  <div className="text-[10px] text-slate-600">
                                    {att.validationStatus}
                                    {val?.teacherVerdict ? ` · Guru: ${val.teacherVerdict}` : ''}
                                  </div>
                                </div>
                              ) : (
                                <span className="text-[11px] text-slate-400">
                                  {sch.isHoliday ? 'Libur' : 'Belum ada data absen'}
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-4 text-right whitespace-nowrap space-x-1.5">
                              <button
                                type="button"
                                onClick={() => openMatrixCell(sch.studentId, sch.date, 'attendance')}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-emerald-800 border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 rounded-lg cursor-pointer"
                              >
                                <ClipboardCheck className="w-3.5 h-3.5" aria-hidden="true" />
                                Absen / Validasi
                              </button>
                              <button
                                type="button"
                                onClick={() => openMatrixCell(sch.studentId, sch.date, 'shift')}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-amber-800 border border-amber-200 bg-amber-50 hover:bg-amber-100 rounded-lg cursor-pointer"
                              >
                                <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                                Shift
                              </button>
                              <button
                                type="button"
                                onClick={() => openSwapModal(sch.id)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-blue-700 border border-blue-200 hover:bg-blue-50 rounded-lg cursor-pointer"
                              >
                                Tukar
                              </button>
                              <button
                                type="button"
                                disabled={isReadOnlyArchive}
                                onClick={() => {
                                  setPendingDeleteSchedule(sch);
                                  setSingleDeleteReason('');
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-rose-700 border border-rose-200 bg-rose-50 hover:bg-rose-100 rounded-lg disabled:opacity-50 cursor-pointer"
                                title="Hapus jadwal tanggal ini"
                              >
                                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                Hapus
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          );
        })()}
      </div>

      {/* Histori Perubahan Jadwal & Data Praktik Ditandai */}
      {flaggedScheduleLogs.length > 0 && (
        <section className="bg-amber-50/50 border border-amber-200 rounded-xl p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold text-amber-900">
              <Flag className="w-3.5 h-3.5 text-amber-700" aria-hidden="true" />
              Histori Perubahan Data Praktik &amp; Jadwal (Ditandai)
            </div>
            <span className="text-[11px] text-amber-800 font-mono">
              {flaggedScheduleLogs.length} catatan terbaru
            </span>
          </div>
          <div className="divide-y divide-amber-200/70">
            {flaggedScheduleLogs.map((log) => (
              <div
                key={log.id}
                className="py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
              >
                <div>
                  <span className="inline-flex items-center px-2 py-0.5 rounded bg-amber-100 text-amber-900 font-semibold mr-2">
                    {log.flagLabel || 'Perubahan Data Praktik'}
                  </span>
                  <span className="font-semibold text-slate-900">
                    {log.userName} ({log.userRole})
                  </span>
                  <span className="text-slate-700"> · {log.action}</span>
                  {(log.beforeData || log.afterData) && (
                    <span className="block text-[11px] text-slate-600 mt-0.5">
                      {log.beforeData ? `Sebelum: ${log.beforeData} → ` : ''}
                      {log.afterData ? `Sesudah: ${log.afterData}` : ''}
                      {log.reason ? ` (${log.reason})` : ''}
                    </span>
                  )}
                </div>
                <span className="font-mono text-[11px] text-slate-500 whitespace-nowrap">
                  {log.timestamp.replace('T', ' ')}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Modal: Susun Jadwal 1 Bulan */}
      <Modal
        open={genOpen}
        onClose={() => setGenOpen(false)}
        title="Susun Jadwal 1 Bulan Berdasarkan Shift Lokasi"
        subtitle="Menghasilkan jadwal harian 1 bulan penuh (hari praktik & hari libur) yang menjadi pedoman absen masuk dan keluar siswa."
      >
        <form onSubmit={handleGenerateMonthly} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="gen-loc" className="block text-xs font-semibold text-slate-700 mb-1">
                Tempat Praktik
              </label>
              <select
                id="gen-loc"
                value={genLocId}
                disabled={Boolean(lockedLocationId)}
                onChange={(e) => {
                  setGenLocId(e.target.value);
                  setGenStudentId('all_in_location');
                  setGenShiftId('');
                }}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white disabled:bg-slate-100"
              >
                {resolvedLocations.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <div className="flex items-center justify-between gap-2 mb-1">
                <label htmlFor="gen-month" className="block text-xs font-semibold text-slate-700">
                  Bulan Jadwal
                </label>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setGenMonth(currentYearMonth)}
                    className={`px-1.5 py-0.5 text-[10px] font-semibold rounded border cursor-pointer ${
                      genMonth === currentYearMonth
                        ? 'bg-emerald-700 text-white border-emerald-700'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    Bulan Ini
                  </button>
                  <button
                    type="button"
                    onClick={() => setGenMonth(nextYearMonth)}
                    className={`px-1.5 py-0.5 text-[10px] font-semibold rounded border cursor-pointer ${
                      genMonth === nextYearMonth
                        ? 'bg-emerald-700 text-white border-emerald-700'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    Bulan Berikutnya
                  </button>
                </div>
              </div>
              <input
                id="gen-month"
                type="month"
                value={genMonth}
                onChange={(e) => setGenMonth(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
              />
              <p className="mt-1 text-[11px] font-medium text-emerald-800">
                Periode terpilih: {formatYearMonthLabelId(genMonth || currentYearMonth)}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="gen-stu" className="block text-xs font-semibold text-slate-700 mb-1">
                Target Siswa
              </label>
              <select
                id="gen-stu"
                value={genStudentId}
                onChange={(e) => setGenStudentId(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
              >
                <option value="all_in_location">
                  Semua Siswa di Lokasi Ini ({genLocationStudents.length})
                </option>
                {genLocationStudents.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.className})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="gen-shift" className="block text-xs font-semibold text-slate-700 mb-1">
                Shift Terdaftar di Lokasi
              </label>
              <select
                id="gen-shift"
                value={genShiftId || genLocationShifts[0]?.id || ''}
                onChange={(e) => setGenShiftId(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
              >
                {genLocationShifts.length === 0 ? (
                  <option value="">Belum ada shift di lokasi ini</option>
                ) : (
                  genLocationShifts.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.shiftName} ({s.startTime}–{s.endTime})
                    </option>
                  ))
                )}
              </select>
            </div>
          </div>

          <div>
            <span className="block text-xs font-semibold text-slate-700 mb-1.5">
              Hari Libur Mingguan (Off Duty)
            </span>
            <div className="flex flex-wrap gap-2">
              {WEEKDAY_OPTIONS.map((wd) => {
                const checked = genOffDays.includes(wd.iso);
                return (
                  <label
                    key={wd.iso}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs cursor-pointer ${
                      checked
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-700 border-slate-300'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setGenOffDays((prev) =>
                          prev.includes(wd.iso)
                            ? prev.filter((d) => d !== wd.iso)
                            : [...prev, wd.iso]
                        )
                      }
                      className="sr-only"
                    />
                    {wd.label}
                  </label>
                );
              })}
            </div>
          </div>

          <div>
            <label htmlFor="gen-task" className="block text-xs font-semibold text-slate-700 mb-1">
              Peran Tugas Praktik Default
            </label>
            <select
              id="gen-task"
              value={genTaskRole}
              onChange={(e) => setGenTaskRole(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
            >
              {HOSPITALITY_TASK_ROLE_PRESETS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setGenOpen(false)}
              className="px-4 py-2 text-xs font-semibold text-slate-700 border border-slate-300 rounded-lg"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg"
            >
              Terbitkan Jadwal 1 Bulan
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal: Unduh Template Excel Jadwal Shift */}
      <Modal
        open={templateModalOpen}
        onClose={() => setTemplateModalOpen(false)}
        title="Unduh Template Excel Jadwal Shift"
        subtitle="Pilih bulan target sebelum mengunduh agar judul sheet dan kolom Bulan (YYYY-MM) terisi sesuai bulan yang ingin disusun."
      >
        <div className="space-y-4">
          <div>
            <label htmlFor="tpl-month" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Bulan Target Template
            </label>
            <div className="flex flex-wrap gap-1.5 mb-2">
              {[
                { label: `Bulan Ini (${formatYearMonthLabelId(currentYearMonth)})`, value: currentYearMonth },
                { label: `Bulan Berikutnya (${formatYearMonthLabelId(nextYearMonth)})`, value: nextYearMonth },
                { label: `+2 Bulan (${formatYearMonthLabelId(twoMonthsAhead)})`, value: twoMonthsAhead },
              ].map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setTemplateMonth(opt.value)}
                  className={`px-2.5 py-1.5 text-xs font-semibold rounded-lg border cursor-pointer transition-colors ${
                    templateMonth === opt.value
                      ? 'bg-blue-700 text-white border-blue-700'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <input
              id="tpl-month"
              type="month"
              value={templateMonth}
              onChange={(e) => setTemplateMonth(e.target.value)}
              className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg bg-white"
            />
          </div>

          <div className="rounded-lg border border-blue-200 bg-blue-50/70 p-3 text-xs text-slate-700 space-y-1">
            <p className="font-semibold text-blue-950">Isi File yang Akan Diunduh</p>
            <p>
              Periode:{' '}
              <strong className="text-slate-900">
                {formatYearMonthLabelId(templateMonth || currentYearMonth)}
              </strong>{' '}
              ({templateMonth || currentYearMonth})
            </p>
            <p>
              Nama sheet:{' '}
              <span className="font-mono text-slate-900">
                Jadwal {templateMonth || currentYearMonth}
              </span>
            </p>
            <p>
              Nama file:{' '}
              <span className="font-mono text-slate-900">
                template-jadwal-shift-{templateMonth || currentYearMonth}-
                {formatYearMonthLabelId(templateMonth || currentYearMonth)
                  .toLowerCase()
                  .replace(/\s+/g, '-')}
                .xlsx
              </span>
            </p>
            <p>
              Kolom{' '}
              <span className="font-mono font-semibold text-slate-900">Bulan (YYYY-MM)</span>{' '}
              sudah terisi otomatis di setiap baris siswa sehingga Anda dapat langsung menyusun
              jadwal bulan berikutnya tanpa menunggu pergantian bulan.
            </p>
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setTemplateModalOpen(false)}
              className="px-3.5 py-2 text-xs font-semibold text-slate-700 border border-slate-300 bg-white hover:bg-slate-50 rounded-lg cursor-pointer"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={() => handleDownloadTemplate(templateMonth)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              Unduh Template {formatYearMonthLabelId(templateMonth || currentYearMonth)}
            </button>
          </div>
        </div>
      </Modal>

      {/* Unified Modal: Edit Absensi, Validasi Admin/Guru & Edit Shift */}
      <MatrixAttendanceModal
        target={matrixTarget}
        shiftChoices={matrixShiftChoices}
        onClose={() => setMatrixTarget(null)}
        onFeedback={onFeedback}
      />

      {/* Modal: Swap Two Shifts */}
      <Modal
        open={swapModalOpen}
        onClose={() => setSwapModalOpen(false)}
        title="Tukar Shift Praktik Siswa"
        subtitle="Menukar shift, jam praktik, dan peran tugas antar dua jadwal harian. Perubahan tercatat sebagai histori yang ditandai."
      >
        <form onSubmit={handleConfirmSwap} className="space-y-4">
          <div>
            <label htmlFor="sw-a" className="block text-xs font-semibold text-slate-700 mb-1">
              Jadwal Shift Pertama
            </label>
            <select
              id="sw-a"
              value={swapIdA}
              onChange={(e) => setSwapIdA(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
            >
              {swappableList.map((s) => {
                const stu = students.find((st) => st.id === s.studentId);
                return (
                  <option key={s.id} value={s.id}>
                    {s.date} · {stu?.name ?? s.studentId} —{' '}
                    {s.isHoliday ? 'Libur' : `${s.shiftName} (${s.startTime}-${s.endTime})`} [
                    {s.taskRole ?? '-'}]
                  </option>
                );
              })}
            </select>
          </div>

          <div>
            <label htmlFor="sw-b" className="block text-xs font-semibold text-slate-700 mb-1">
              Ditukar Dengan Jadwal Shift Kedua
            </label>
            <select
              id="sw-b"
              value={swapIdB}
              onChange={(e) => setSwapIdB(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
            >
              {swappableList.map((s) => {
                const stu = students.find((st) => st.id === s.studentId);
                return (
                  <option key={s.id} value={s.id}>
                    {s.date} · {stu?.name ?? s.studentId} —{' '}
                    {s.isHoliday ? 'Libur' : `${s.shiftName} (${s.startTime}-${s.endTime})`} [
                    {s.taskRole ?? '-'}]
                  </option>
                );
              })}
            </select>
          </div>

          <div>
            <label htmlFor="sw-rsn" className="block text-xs font-semibold text-slate-700 mb-1">
              Alasan Tukar Shift (Wajib)
            </label>
            <input
              id="sw-rsn"
              type="text"
              required
              value={swapReason}
              onChange={(e) => setSwapReason(e.target.value)}
              placeholder="Contoh: Permintaan tukar shift antara Raka & Nadia atas persetujuan Duty Manager"
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setSwapModalOpen(false)}
              className="px-4 py-2 text-xs font-semibold text-slate-700 border border-slate-300 rounded-lg"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold text-white bg-amber-600 hover:bg-amber-700 rounded-lg"
            >
              Tukar Shift Sekarang
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(pendingDeleteShift)}
        onClose={() => setPendingDeleteShift(null)}
        title="Hapus Shift Lokasi"
        message={
          pendingDeleteShift
            ? `Apakah Anda yakin ingin menghapus master shift "${pendingDeleteShift.shiftName}" (${pendingDeleteShift.startTime}–${pendingDeleteShift.endTime})?`
            : ''
        }
        confirmLabel="Ya, Hapus Shift"
        tone="danger"
        onConfirm={async () => {
          if (!pendingDeleteShift) return;
          const res = await deleteLocationShift(pendingDeleteShift.id);
          onFeedback({ ok: res.ok, message: res.message });
          setPendingDeleteShift(null);
        }}
      />

      {/* Modal Hapus Jadwal Satuan */}
      <Modal
        open={Boolean(pendingDeleteSchedule)}
        onClose={() => {
          setPendingDeleteSchedule(null);
          setSingleDeleteReason('');
        }}
        title="Hapus Jadwal Harian"
        subtitle={
          pendingDeleteSchedule
            ? `${students.find((s) => s.id === pendingDeleteSchedule.studentId)?.name ?? pendingDeleteSchedule.studentId} · ${pendingDeleteSchedule.date}`
            : ''
        }
      >
        {pendingDeleteSchedule && (() => {
          const existingAtt = resolvedAttendance.find(
            (a) =>
              a.studentId === pendingDeleteSchedule.studentId &&
              a.date === pendingDeleteSchedule.date
          );
          return (
            <form
              className="space-y-3.5"
              onSubmit={async (e) => {
                e.preventDefault();
                if (deletingSingle || singleDeleteReason.trim().length < 5) return;
                setDeletingSingle(true);
                try {
                  const res = await deleteDailySchedule(
                    pendingDeleteSchedule.id,
                    singleDeleteReason.trim()
                  );
                  onFeedback({ ok: res.ok, message: res.message });
                  if (res.ok) {
                    setPendingDeleteSchedule(null);
                    setSingleDeleteReason('');
                  }
                } finally {
                  setDeletingSingle(false);
                }
              }}
            >
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700 space-y-1">
                <p>
                  Shift:{' '}
                  <strong>
                    {pendingDeleteSchedule.isHoliday
                      ? 'Libur / Off Duty'
                      : `${pendingDeleteSchedule.shiftName} (${pendingDeleteSchedule.startTime}–${pendingDeleteSchedule.endTime})`}
                  </strong>
                </p>
                {pendingDeleteSchedule.taskRole && (
                  <p>Peran tugas: {pendingDeleteSchedule.taskRole}</p>
                )}
              </div>
              {existingAtt && (
                <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">
                  Data absensi sudah tercatat pada tanggal ini (
                  <strong>{existingAtt.attendanceStatus}</strong>). Absensi tetap
                  tersimpan aman dan hanya jadwal shift yang akan dihapus.
                </div>
              )}
              <div>
                <label
                  htmlFor="del-sch-single-rsn"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Alasan Hapus Jadwal (Wajib min. 5 karakter)
                </label>
                <input
                  id="del-sch-single-rsn"
                  type="text"
                  required
                  value={singleDeleteReason}
                  onChange={(e) => setSingleDeleteReason(e.target.value)}
                  placeholder="Mis. Jadwal salah input / revisi rotasi shift"
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setPendingDeleteSchedule(null);
                    setSingleDeleteReason('');
                  }}
                  className="px-3.5 py-2 text-xs font-semibold text-slate-700 border border-slate-300 rounded-lg cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={deletingSingle || singleDeleteReason.trim().length < 5}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-lg disabled:opacity-50 cursor-pointer"
                >
                  {deletingSingle && (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  )}
                  Hapus Jadwal
                </button>
              </div>
            </form>
          );
        })()}
      </Modal>

      {/* Modal Hapus Jadwal Masal */}
      <Modal
        open={bulkDeleteOpen}
        onClose={() => setBulkDeleteOpen(false)}
        title="Hapus Jadwal Masal"
        subtitle="Hapus jadwal per bulan atau rentang tanggal dengan pencatatan audit."
      >
        {(() => {
          const allowedSet = allowedStudentIds ? new Set(allowedStudentIds) : null;
          const locScope =
            lockedLocationId ??
            (currentUser?.role === 'super_admin' && bulkDeleteLocId !== 'all'
              ? bulkDeleteLocId
              : null);
          const candidateSchedules = schedules.filter((sch) => {
            if (allowedSet && !allowedSet.has(sch.studentId)) return false;
            const schLocId =
              placementById.get(sch.placementId)?.locationId ??
              activePlacementByStudent.get(sch.studentId)?.locationId;
            if (locScope && schLocId !== locScope) return false;
            if (bulkDeleteStudentId !== 'all' && sch.studentId !== bulkDeleteStudentId) {
              return false;
            }
            if (bulkDeleteMode === 'month') {
              return Boolean(bulkDeleteMonth) && sch.date.startsWith(bulkDeleteMonth);
            }
            return (
              Boolean(bulkDeleteStart) &&
              Boolean(bulkDeleteEnd) &&
              sch.date >= bulkDeleteStart &&
              sch.date <= bulkDeleteEnd
            );
          });
          const overlapAttendanceCount = candidateSchedules.filter((sch) =>
            resolvedAttendance.some(
              (a) => a.studentId === sch.studentId && a.date === sch.date
            )
          ).length;

          return (
            <form
              className="space-y-3.5"
              onSubmit={async (e) => {
                e.preventDefault();
                if (
                  deletingBulk ||
                  candidateSchedules.length === 0 ||
                  bulkDeleteReason.trim().length < 5
                ) {
                  return;
                }
                setDeletingBulk(true);
                try {
                  const res = await deleteSchedulesBulk({
                    month: bulkDeleteMode === 'month' ? bulkDeleteMonth : undefined,
                    startDate: bulkDeleteMode === 'range' ? bulkDeleteStart : undefined,
                    endDate: bulkDeleteMode === 'range' ? bulkDeleteEnd : undefined,
                    studentId:
                      bulkDeleteStudentId !== 'all' ? bulkDeleteStudentId : undefined,
                    locationId: locScope ?? undefined,
                    reason: bulkDeleteReason.trim(),
                  });
                  onFeedback({ ok: res.ok, message: res.message });
                  if (res.ok) {
                    setBulkDeleteOpen(false);
                    setBulkDeleteReason('');
                  }
                } finally {
                  setDeletingBulk(false);
                }
              }}
            >
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setBulkDeleteMode('month')}
                  className={`flex-1 px-3 py-2 text-xs font-semibold rounded-lg border cursor-pointer ${
                    bulkDeleteMode === 'month'
                      ? 'bg-rose-50 border-rose-300 text-rose-800'
                      : 'bg-white border-slate-300 text-slate-700'
                  }`}
                >
                  Per Bulan (YYYY-MM)
                </button>
                <button
                  type="button"
                  onClick={() => setBulkDeleteMode('range')}
                  className={`flex-1 px-3 py-2 text-xs font-semibold rounded-lg border cursor-pointer ${
                    bulkDeleteMode === 'range'
                      ? 'bg-rose-50 border-rose-300 text-rose-800'
                      : 'bg-white border-slate-300 text-slate-700'
                  }`}
                >
                  Rentang Tanggal
                </button>
              </div>

              {bulkDeleteMode === 'month' ? (
                <div>
                  <label
                    htmlFor="blk-del-month"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Bulan Jadwal
                  </label>
                  <input
                    id="blk-del-month"
                    type="month"
                    value={bulkDeleteMonth}
                    onChange={(e) => setBulkDeleteMonth(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="blk-del-start"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Dari Tanggal
                    </label>
                    <input
                      id="blk-del-start"
                      type="date"
                      value={bulkDeleteStart}
                      onChange={(e) => setBulkDeleteStart(e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="blk-del-end"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Sampai Tanggal
                    </label>
                    <input
                      id="blk-del-end"
                      type="date"
                      value={bulkDeleteEnd}
                      onChange={(e) => setBulkDeleteEnd(e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                    />
                  </div>
                </div>
              )}

              {currentUser?.role === 'super_admin' && !lockedLocationId && (
                <div>
                  <label
                    htmlFor="blk-del-loc"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Filter Tempat Praktik
                  </label>
                  <select
                    id="blk-del-loc"
                    value={bulkDeleteLocId}
                    onChange={(e) => setBulkDeleteLocId(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="all">Semua Tempat Praktik</option>
                    {resolvedLocations.map((loc) => (
                      <option key={loc.id} value={loc.id}>
                        {loc.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label
                  htmlFor="blk-del-stu"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Filter Siswa
                </label>
                <select
                  id="blk-del-stu"
                  value={bulkDeleteStudentId}
                  onChange={(e) => setBulkDeleteStudentId(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                >
                  <option value="all">Semua Siswa dalam Cakupan</option>
                  {students
                    .filter((s) => !allowedSet || allowedSet.has(s.id))
                    .map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.className})
                      </option>
                    ))}
                </select>
              </div>

              <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-900 space-y-1">
                <p>
                  Pratinjau:{' '}
                  <strong>{candidateSchedules.length} baris jadwal</strong> akan
                  dihapus.
                </p>
                {overlapAttendanceCount > 0 && (
                  <p className="text-[11px] text-rose-800">
                    Sebanyak <strong>{overlapAttendanceCount} hari</strong> sudah
                    memiliki data absensi. Data absensi tersebut{' '}
                    <strong>tetap tersimpan aman</strong> dan tidak ikut terhapus.
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="blk-del-rsn"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Alasan Hapus Jadwal Masal (Wajib min. 5 karakter)
                </label>
                <input
                  id="blk-del-rsn"
                  type="text"
                  required
                  value={bulkDeleteReason}
                  onChange={(e) => setBulkDeleteReason(e.target.value)}
                  placeholder="Mis. Upload ulang jadwal bulan baru karena revisi DUDI"
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setBulkDeleteOpen(false)}
                  className="px-3.5 py-2 text-xs font-semibold text-slate-700 border border-slate-300 rounded-lg cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={
                    deletingBulk ||
                    candidateSchedules.length === 0 ||
                    bulkDeleteReason.trim().length < 5
                  }
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-lg disabled:opacity-50 cursor-pointer"
                >
                  {deletingBulk && (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  )}
                  Hapus {candidateSchedules.length} Jadwal
                </button>
              </div>
            </form>
          );
        })()}
      </Modal>
    </div>
  );
};
