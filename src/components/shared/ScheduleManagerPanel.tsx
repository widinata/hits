import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Building2,
  Calendar,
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
  generateMonthlyLocationScheduleRows,
  getMonthDateColumns,
  isMatrixScheduleRows,
  MATRIX_SHIFT_CODES,
  parseMatrixMonthlyScheduleRows,
  parseMonthlyScheduleCsv,
  type ParsedMonthlyScheduleRow,
  type ShiftVisualCategory,
} from '../../domain/rules';
import {
  downloadMonthlyScheduleTemplateExcel,
  parseSpreadsheetFile,
} from '../../lib/excelAndPdf';
import type {
  ActivityLog,
  LocationShift,
  PracticeLocation,
  PracticeSchedule,
  Student,
  StudentPlacement,
} from '../../domain/types';
import { ConfirmDialog } from './ConfirmDialog';
import { Modal } from './Modal';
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

export const ScheduleManagerPanel: React.FC<{
  students: Student[];
  placements: StudentPlacement[];
  schedules: PracticeSchedule[];
  locations?: PracticeLocation[];
  locationShifts?: LocationShift[];
  activityLogs?: ActivityLog[];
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
  allowedStudentIds,
  lockedLocationId,
  title = 'Pemetaan Jadwal Bulanan & Shift Harian',
  onFeedback,
}) => {
  const {
    db,
    today,
    importMonthlySchedules,
    updateDailySchedule,
    swapDailyShifts,
    saveLocationShift,
    deleteLocationShift,
  } = useAppStore();

  const resolvedLocations = locations ?? db.practiceLocations;
  const resolvedLocationShifts = locationShifts ?? db.locationShifts;
  const resolvedLogs = activityLogs ?? db.activityLogs;

  const [monthFilter, setMonthFilter] = useState<string>(today.slice(0, 7));
  const [locationFilter, setLocationFilter] = useState<string>(lockedLocationId ?? 'all');
  const [studentFilter, setStudentFilter] = useState<string>('all');
  const [viewMode, setViewMode] = useState<'matrix' | 'table'>('matrix');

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

  // Excel / CSV Upload Preview State
  const [uploadFileName, setUploadFileName] = useState<string>('');
  const [parsedRows, setParsedRows] = useState<ParsedMonthlyScheduleRow[]>([]);
  const [parseErrors, setParseErrors] = useState<string[]>([]);
  const [parsingUpload, setParsingUpload] = useState<boolean>(false);
  const [applyingUpload, setApplyingUpload] = useState<boolean>(false);

  // Edit Shift Modal State
  const [editTarget, setEditTarget] = useState<PracticeSchedule | null>(null);
  const [editShiftName, setEditShiftName] = useState('Shift 1 (Morning)');
  const [editStart, setEditStart] = useState('07:00');
  const [editEnd, setEditEnd] = useState('15:00');
  const [editTaskRole, setEditTaskRole] = useState('Front Office / Receptionist');
  const [editHoliday, setEditHoliday] = useState(false);
  const [editReason, setEditReason] = useState('');

  // Swap Shift Modal State
  const [swapModalOpen, setSwapModalOpen] = useState(false);
  const [swapIdA, setSwapIdA] = useState<string>('');
  const [swapIdB, setSwapIdB] = useState<string>('');
  const [swapReason, setSwapReason] = useState<string>('');
  const [pendingDeleteShift, setPendingDeleteShift] = useState<LocationShift | null>(null);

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

  const locationSummaryCards = useMemo(() => {
    const activeLocs = lockedLocationId
      ? resolvedLocations.filter((l) => l.id === lockedLocationId)
      : resolvedLocations;

    return activeLocs.map((loc) => {
      const assignedStudents = students.filter((stu) => {
        if (allowedStudentIds && !allowedStudentIds.has(stu.id)) return false;
        const plc = activePlacementByStudent.get(stu.id);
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
  ]);

  const effectiveLocationFilter = lockedLocationId ?? locationFilter;

  const filteredStudentsForSelect = useMemo(() => {
    return students.filter((s) => {
      if (allowedStudentIds && !allowedStudentIds.has(s.id)) return false;
      if (effectiveLocationFilter !== 'all') {
        const plc = activePlacementByStudent.get(s.id);
        return plc?.locationId === effectiveLocationFilter;
      }
      return true;
    });
  }, [students, allowedStudentIds, effectiveLocationFilter, activePlacementByStudent]);

  const scopedSchedules = useMemo(() => {
    return schedules
      .filter((s) => {
        if (allowedStudentIds && !allowedStudentIds.has(s.studentId)) return false;
        const plc =
          placementById.get(s.placementId) ?? activePlacementByStudent.get(s.studentId);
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
    placementById,
    activePlacementByStudent,
    effectiveLocationFilter,
    monthFilter,
    studentFilter,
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

  const editShiftChoices = useMemo(() => {
    if (!editTarget) return SHIFT_PRESETS;
    const plc =
      placementById.get(editTarget.placementId) ??
      activePlacementByStudent.get(editTarget.studentId);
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
  }, [editTarget, placementById, activePlacementByStudent, resolvedLocationShifts]);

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

        for (const stu of locStudents) {
          for (const col of matrixDateColumns) {
            const sch = scheduleByStudentAndDate.get(`${stu.id}::${col.date}`);
            if (!sch) continue;
            const cls = classifyShiftCategory({
              shiftName: sch.shiftName,
              startTime: sch.startTime,
              isHoliday: sch.isHoliday,
            });
            counts[cls.category] += 1;
          }
        }

        return {
          location: loc,
          students: locStudents,
          counts,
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
  ]);

  const handleDownloadTemplate = () => {
    downloadMonthlyScheduleTemplateExcel({
      yearMonth: monthFilter || today.slice(0, 7),
      students: filteredStudentsForSelect.length > 0 ? filteredStudentsForSelect : students,
      placements,
      locations: resolvedLocations,
      locationShifts: resolvedLocationShifts,
      existingSchedules: schedules,
    });
    onFeedback({
      ok: true,
      message:
        'Template jadwal matriks bulanan (Excel .xlsx) berhasil diunduh. Isi pertemuan siswa × tanggal dengan kode: 1=Pagi, 2=Middle, 3=Siang, 4=Libur.',
    });
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setParsingUpload(true);
    setUploadFileName(file.name);
    try {
      const parsedFile = await parseSpreadsheetFile(file);
      if (!parsedFile.ok) {
        setParsedRows([]);
        setParseErrors([parsedFile.message]);
        onFeedback({ ok: false, message: parsedFile.message });
        return;
      }

      const sheetMonthMatch = parsedFile.sheetName.match(/(\d{4}-\d{2})/);
      const fileMonthMatch = file.name.match(/(\d{4}-\d{2})/);
      const targetMonth = sheetMonthMatch?.[1] || fileMonthMatch?.[1] || monthFilter || today.slice(0, 7);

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

      if (useMatrix && targetMonth !== monthFilter) {
        setMonthFilter(targetMonth);
      }

      setParsedRows(result.validRows);
      setParseErrors(result.errors);
      if (result.validRows.length === 0 && result.errors.length > 0) {
        onFeedback({ ok: false, message: result.errors[0] });
      } else {
        onFeedback({
          ok: true,
          message: useMatrix
            ? `File matriks ${file.name} (${targetMonth}) dibaca: ${result.validRows.length} jadwal harian valid siap diterapkan (jam mengikuti pengaturan admin).`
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

  const openEditModal = (sch: PracticeSchedule) => {
    setEditTarget(sch);
    setEditShiftName(sch.shiftName);
    setEditStart(sch.startTime === '00:00' ? '07:00' : sch.startTime);
    setEditEnd(sch.endTime === '00:00' ? '15:00' : sch.endTime);
    setEditTaskRole(sch.taskRole ?? HOSPITALITY_TASK_ROLE_PRESETS[0]);
    setEditHoliday(Boolean(sch.isHoliday));
    setEditReason('');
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

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTarget) return;
    const res = await updateDailySchedule({
      scheduleId: editTarget.id,
      shiftName: editShiftName,
      startTime: editStart,
      endTime: editEnd,
      taskRole: editTaskRole,
      isHoliday: editHoliday,
      reason: editReason,
    });
    onFeedback({ ok: res.ok, message: res.message });
    if (res.ok) setEditTarget(null);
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
              onClick={handleDownloadTemplate}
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
            · Jam shift otomatis mengikuti <strong>Daftar Shift Lokasi</strong> yang diatur admin.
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
              <div className="text-xs text-slate-800">
                File: <span className="font-mono font-semibold">{uploadFileName}</span> ·{' '}
                <span className="font-semibold text-emerald-700">
                  {parsedRows.length} baris valid
                </span>
                {parseErrors.length > 0 && (
                  <span className="font-semibold text-red-700 ml-2">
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

            {parsedRows.length > 0 && (
              <div className="overflow-x-auto border border-slate-200 rounded-lg bg-white">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                      <th className="py-2 px-3">Tanggal</th>
                      <th className="py-2 px-3">Siswa</th>
                      <th className="py-2 px-3">Shift</th>
                      <th className="py-2 px-3">Jam</th>
                      <th className="py-2 px-3">Peran Tugas</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {parsedRows.slice(0, 6).map((r, i) => (
                      <tr key={`${r.studentId}-${r.date}-${i}`}>
                        <td className="py-2 px-3 font-mono tabular-nums">{r.date}</td>
                        <td className="py-2 px-3 font-medium text-slate-900">{r.studentName}</td>
                        <td className="py-2 px-3">{r.isHoliday ? 'Libur' : r.shiftName}</td>
                        <td className="py-2 px-3 font-mono tabular-nums">
                          {r.isHoliday ? '—' : `${r.startTime}–${r.endTime}`}
                        </td>
                        <td className="py-2 px-3">{r.isHoliday ? '—' : r.taskRole}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
          <div>
            <label htmlFor="sch-loc" className="block text-xs font-semibold text-slate-700 mb-1">
              Filter Tempat Praktik Terdaftar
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
                <option value="all">Semua Tempat Praktik ({resolvedLocations.length})</option>
              )}
              {resolvedLocations.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="sch-month" className="block text-xs font-semibold text-slate-700 mb-1">
              Filter Bulan Jadwal
            </label>
            <input
              id="sch-month"
              type="month"
              value={monthFilter}
              onChange={(e) => setMonthFilter(e.target.value)}
              className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg bg-white"
            />
          </div>
          <div>
            <label htmlFor="sch-student" className="block text-xs font-semibold text-slate-700 mb-1">
              Filter Siswa HITS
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
        </div>
      </section>

      {/* Schedule View Header & Toggle */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <Calendar className="w-4 h-4 text-slate-600" aria-hidden="true" />
            <span>
              {viewMode === 'matrix'
                ? `Matriks Shift Berwarna per Tempat Praktik (${effectiveMatrixMonth})`
                : `Daftar Shift Praktik Harian (${scopedSchedules.length} entri)`}
            </span>
          </div>
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setViewMode('matrix')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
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
              onClick={() => setViewMode('table')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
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
            {/* Color Legend Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="font-semibold text-slate-700 mr-1">Warna Shift:</span>
                {(['pagi', 'middle', 'sore', 'malam', 'libur'] as ShiftVisualCategory[]).map(
                  (cat) => {
                    const st = SHIFT_CELL_STYLES[cat];
                    return (
                      <span
                        key={cat}
                        className={`shift-matrix-preserve inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-[11px] font-semibold ${st.cell}`}
                      >
                        <span className={`shift-matrix-preserve w-2 h-2 rounded-full ${st.dot}`} aria-hidden="true" />
                        {st.legendLabel}
                      </span>
                    );
                  }
                )}
              </div>
              <span className="text-[11px] text-slate-500">
                Klik sel shift untuk mengubah jadwal atau jam praktik siswa.
              </span>
            </div>

            {matrixLocationGroups.length === 0 ? (
              <div className="py-8 px-4 text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-xl">
                Belum ada siswa atau jadwal praktik pada lokasi/filter yang dipilih. Gunakan tombol
                Susun Jadwal 1 Bulan atau Upload CSV untuk mengisi matriks.
              </div>
            ) : (
              <div className="space-y-5">
                {matrixLocationGroups.map(({ location: loc, students: locStudents, counts }) => (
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
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full border-collapse text-left">
                          <thead>
                            <tr className="border-b border-slate-200 bg-slate-50 text-[11px]">
                              <th className="sticky left-0 z-20 bg-slate-50 border-r border-slate-200 py-2.5 px-3 font-bold text-slate-800 min-w-[175px] sm:min-w-[205px]">
                                Nama Siswa
                              </th>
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
                            {locStudents.map((stu) => (
                              <tr key={stu.id} className="hover:bg-slate-50/60">
                                <td className="sticky left-0 z-10 bg-white border-r border-slate-200 py-2 px-3 align-middle">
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
                                  const isToday = col.date === today;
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
                                        <span className="text-[10px] text-slate-300 select-none">
                                          —
                                        </span>
                                      </td>
                                    );
                                  }

                                  const cls = classifyShiftCategory({
                                    shiftName: sch.shiftName,
                                    startTime: sch.startTime,
                                    isHoliday: sch.isHoliday,
                                  });
                                  const st = SHIFT_CELL_STYLES[cls.category];
                                  return (
                                    <td
                                      key={col.date}
                                      className={`p-1 border-r border-slate-100 text-center align-middle ${
                                        isToday ? 'bg-blue-50/60' : ''
                                      }`}
                                    >
                                      <button
                                        type="button"
                                        onClick={() => openEditModal(sch)}
                                        title={`${stu.name} · ${col.date}\n${
                                          sch.isHoliday
                                            ? 'Libur / Off Duty'
                                            : `${sch.shiftName} (${sch.startTime}–${sch.endTime}) · ${
                                                sch.taskRole ?? '-'
                                              }`
                                        }\nKlik untuk ubah shift`}
                                        className={`shift-matrix-preserve w-full px-1 py-1 rounded-md border text-[10px] leading-tight font-semibold transition-colors cursor-pointer ${st.cell}`}
                                      >
                                        <span className="block truncate">{cls.shortLabel}</span>
                                        <span className="block text-[9px] font-mono opacity-80 tabular-nums">
                                          {sch.isHoliday ? 'OFF' : sch.startTime}
                                        </span>
                                      </button>
                                    </td>
                                  );
                                })}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </section>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Tanggal</th>
                  <th className="py-3 px-4">Siswa</th>
                  <th className="py-3 px-4">Tempat Praktik</th>
                  <th className="py-3 px-4">Shift &amp; Jam (Masuk–Keluar)</th>
                  <th className="py-3 px-4">Peran Tugas</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {scopedSchedules.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-6 px-4 text-center text-xs text-slate-500">
                      Tidak ada jadwal pada bulan/tempat/filter ini. Gunakan Susun Jadwal 1 Bulan
                      atau Upload CSV untuk menambahkan jadwal.
                    </td>
                  </tr>
                ) : (
                  scopedSchedules.map((sch) => {
                    const stu = students.find((s) => s.id === sch.studentId);
                    const plc =
                      placementById.get(sch.placementId) ??
                      activePlacementByStudent.get(sch.studentId);
                    const loc = resolvedLocations.find((l) => l.id === plc?.locationId);
                    return (
                      <tr key={sch.id} className="hover:bg-slate-50">
                        <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-900 whitespace-nowrap">
                          {sch.date}
                          {sch.date === today && (
                            <span className="ml-2 text-blue-700 font-sans font-semibold">
                              Hari Ini
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 font-medium text-slate-900 whitespace-nowrap">
                          {stu?.name ?? sch.studentId}
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-700 whitespace-nowrap">
                          {loc?.name ?? 'Belum ditempatkan'}
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-700 whitespace-nowrap">
                          {sch.isHoliday ? (
                            'Jadwal Libur / Off Duty'
                          ) : (
                            <>
                              <span className="font-medium text-slate-900">{sch.shiftName}</span>{' '}
                              <span className="font-mono tabular-nums text-slate-600">
                                ({sch.startTime}–{sch.endTime})
                              </span>
                            </>
                          )}
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-700">
                          {sch.isHoliday ? '—' : sch.taskRole ?? 'Front Office / Receptionist'}
                        </td>
                        <td className="py-3 px-4 text-xs font-semibold">
                          <span className={sch.isHoliday ? 'text-slate-500' : 'text-emerald-700'}>
                            {sch.isHoliday ? 'Libur' : 'Praktik'}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap space-x-2">
                          <button
                            type="button"
                            onClick={() => openEditModal(sch)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-amber-800 border border-amber-200 bg-amber-50 hover:bg-amber-100 rounded-lg"
                          >
                            <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                            Edit Shift
                          </button>
                          <button
                            type="button"
                            onClick={() => openSwapModal(sch.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-blue-700 border border-blue-200 hover:bg-blue-50 rounded-lg"
                          >
                            Tukar
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}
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
              <label htmlFor="gen-month" className="block text-xs font-semibold text-slate-700 mb-1">
                Bulan Jadwal
              </label>
              <input
                id="gen-month"
                type="month"
                value={genMonth}
                onChange={(e) => setGenMonth(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
              />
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

      {/* Modal: Edit Daily Shift */}
      <Modal
        open={Boolean(editTarget)}
        onClose={() => setEditTarget(null)}
        title="Edit Jadwal Shift Harian"
        subtitle={
          editTarget
            ? `${students.find((s) => s.id === editTarget.studentId)?.name ?? editTarget.studentId} · Tanggal ${editTarget.date}`
            : undefined
        }
      >
        <form onSubmit={handleSaveEdit} className="space-y-4">
          <label className="flex items-center gap-2 text-xs font-semibold text-slate-800 cursor-pointer">
            <input
              type="checkbox"
              checked={editHoliday}
              onChange={(e) => setEditHoliday(e.target.checked)}
              className="w-4 h-4 accent-blue-700"
            />
            Tandai sebagai Hari Libur / Off Duty
          </label>

          {!editHoliday && (
            <>
              <div>
                <label htmlFor="ed-shift" className="block text-xs font-semibold text-slate-700 mb-1">
                  Nama Shift Lokasi
                </label>
                <select
                  id="ed-shift"
                  value={editShiftName}
                  onChange={(e) => {
                    const name = e.target.value;
                    setEditShiftName(name);
                    const preset = editShiftChoices.find((p) => p.name === name);
                    if (preset) {
                      setEditStart(preset.start);
                      setEditEnd(preset.end);
                    }
                  }}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  {editShiftChoices.map((p) => (
                    <option key={p.name} value={p.name}>
                      {p.name} ({p.start}–{p.end})
                    </option>
                  ))}
                  {!editShiftChoices.some((p) => p.name === editShiftName) && (
                    <option value={editShiftName}>{editShiftName}</option>
                  )}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="ed-start" className="block text-xs font-semibold text-slate-700 mb-1">
                    Jam Masuk
                  </label>
                  <input
                    id="ed-start"
                    type="time"
                    value={editStart}
                    onChange={(e) => setEditStart(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label htmlFor="ed-end" className="block text-xs font-semibold text-slate-700 mb-1">
                    Jam Pulang
                  </label>
                  <input
                    id="ed-end"
                    type="time"
                    value={editEnd}
                    onChange={(e) => setEditEnd(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="ed-task" className="block text-xs font-semibold text-slate-700 mb-1">
                  Peran Tugas Terjadwal
                </label>
                <select
                  id="ed-task"
                  value={editTaskRole}
                  onChange={(e) => setEditTaskRole(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  {HOSPITALITY_TASK_ROLE_PRESETS.map((role) => (
                    <option key={role} value={role}>
                      {role}
                    </option>
                  ))}
                </select>
              </div>
            </>
          )}

          <div>
            <label htmlFor="ed-rsn" className="block text-xs font-semibold text-slate-700 mb-1">
              Alasan Perubahan Jadwal
            </label>
            <input
              id="ed-rsn"
              type="text"
              value={editReason}
              onChange={(e) => setEditReason(e.target.value)}
              placeholder="Contoh: Penyesuaian kebutuhan event banquet / rotasi departemen"
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setEditTarget(null)}
              className="px-4 py-2 text-xs font-semibold text-slate-700 border border-slate-300 rounded-lg"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg"
            >
              Simpan Perubahan Shift
            </button>
          </div>
        </form>
      </Modal>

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
    </div>
  );
};
