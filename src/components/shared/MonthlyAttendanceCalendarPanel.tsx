import React, { useMemo, useState } from 'react';
import { Calendar as CalendarIcon } from 'lucide-react';
import {
  classifyMonthlyAttendanceDay,
  getMonthDateColumns,
  type MonthlyCalendarCategory,
  type MonthlyCalendarDayCell,
} from '../../domain/rules';
import type {
  AttendanceRecord,
  LeaveOrSickRequest,
  PracticeSchedule,
  Student,
} from '../../domain/types';

export interface MonthlyAttendanceCalendarPanelProps {
  students: Student[];
  attendanceRecords: AttendanceRecord[];
  schedules: PracticeSchedule[];
  leaveRequests: LeaveOrSickRequest[];
  defaultMonth?: string;
  lockStudentId?: string;
  title?: string;
  controlledMonth?: string;
  onMonthChange?: (month: string) => void;
  controlledStudentId?: string;
  onStudentChange?: (studentId: string) => void;
  actionLabel?: string;
  onActionDay?: (studentId: string, date: string) => void;
}

const CATEGORY_STYLE: Record<
  MonthlyCalendarCategory,
  { cell: string; dot: string; badge: string; short: string }
> = {
  hadir_tepat_waktu: {
    cell: 'bg-emerald-50 border-emerald-300 text-emerald-950 hover:bg-emerald-100',
    dot: 'bg-emerald-600',
    badge: 'bg-emerald-100 text-emerald-800 border-emerald-300',
    short: 'Tepat Waktu',
  },
  terlambat: {
    cell: 'bg-orange-50 border-orange-300 text-orange-950 hover:bg-orange-100',
    dot: 'bg-orange-500',
    badge: 'bg-orange-100 text-orange-800 border-orange-300',
    short: 'Terlambat',
  },
  mendahului: {
    cell: 'bg-amber-50 border-amber-300 text-amber-950 hover:bg-amber-100',
    dot: 'bg-amber-500',
    badge: 'bg-amber-100 text-amber-800 border-amber-300',
    short: 'Mendahului',
  },
  lembur: {
    cell: 'bg-purple-50 border-purple-300 text-purple-950 hover:bg-purple-100',
    dot: 'bg-purple-600',
    badge: 'bg-purple-100 text-purple-800 border-purple-300',
    short: 'Lembur',
  },
  izin: {
    cell: 'bg-sky-50 border-sky-300 text-sky-950 hover:bg-sky-100',
    dot: 'bg-sky-500',
    badge: 'bg-sky-100 text-sky-800 border-sky-300',
    short: 'Izin',
  },
  sakit: {
    cell: 'bg-pink-50 border-pink-300 text-pink-950 hover:bg-pink-100',
    dot: 'bg-pink-500',
    badge: 'bg-pink-100 text-pink-800 border-pink-300',
    short: 'Sakit',
  },
  alpa: {
    cell: 'bg-red-50 border-red-300 text-red-950 hover:bg-red-100',
    dot: 'bg-red-600',
    badge: 'bg-red-100 text-red-800 border-red-300',
    short: 'Alpa',
  },
  tugas_luar: {
    cell: 'bg-indigo-50 border-indigo-300 text-indigo-950 hover:bg-indigo-100',
    dot: 'bg-indigo-600',
    badge: 'bg-indigo-100 text-indigo-800 border-indigo-300',
    short: 'Tugas Luar',
  },
  libur: {
    cell: 'bg-slate-50 border-slate-200 text-slate-500 hover:bg-slate-100',
    dot: 'bg-slate-400',
    badge: 'bg-slate-100 text-slate-600 border-slate-200',
    short: 'Libur',
  },
  kosong: {
    cell: 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50',
    dot: 'bg-slate-300',
    badge: 'bg-slate-100 text-slate-600 border-slate-200',
    short: '—',
  },
};

const LEGEND_ITEMS: Array<{ key: MonthlyCalendarCategory; label: string }> = [
  { key: 'hadir_tepat_waktu', label: 'Hadir & Pulang Tepat Waktu' },
  { key: 'terlambat', label: 'Terlambat' },
  { key: 'mendahului', label: 'Pulang Mendahului' },
  { key: 'lembur', label: 'Lembur' },
  { key: 'izin', label: 'Izin' },
  { key: 'sakit', label: 'Sakit' },
  { key: 'alpa', label: 'Alpa' },
  { key: 'tugas_luar', label: 'Tugas Luar' },
];

export const MonthlyAttendanceCalendarPanel: React.FC<
  MonthlyAttendanceCalendarPanelProps
> = ({
  students,
  attendanceRecords,
  schedules,
  leaveRequests,
  defaultMonth,
  lockStudentId,
  title = 'Tampilan Absen Bulanan',
  controlledMonth,
  onMonthChange,
  controlledStudentId,
  onStudentChange,
  actionLabel,
  onActionDay,
}) => {
  const initialMonth =
    defaultMonth ??
    attendanceRecords[0]?.date.slice(0, 7) ??
    new Date().toISOString().slice(0, 7);

  const [internalMonth, setInternalMonth] = useState(initialMonth);
  const [selectedStudentId, setSelectedStudentId] = useState<string>(
    lockStudentId ?? students[0]?.id ?? ''
  );
  const [selectedDay, setSelectedDay] = useState<MonthlyCalendarDayCell | null>(
    null
  );

  const month = controlledMonth ?? internalMonth;
  const setMonth = (next: string) => {
    setInternalMonth(next);
    onMonthChange?.(next);
  };

  const rawSelectedStudent = controlledStudentId ?? selectedStudentId;
  const activeStudentId =
    lockStudentId ||
    (students.some((s) => s.id === rawSelectedStudent) ? rawSelectedStudent : '') ||
    students[0]?.id ||
    '';
  const activeStudent = students.find((s) => s.id === activeStudentId) ?? null;

  const days = useMemo(() => getMonthDateColumns(month), [month]);

  const cells = useMemo(() => {
    const stuAtt = attendanceRecords.filter((a) => a.studentId === activeStudentId);
    const stuSch = schedules.filter((s) => s.studentId === activeStudentId);
    const stuLeave = leaveRequests.filter((l) => l.studentId === activeStudentId);

    return days.map((col) => {
      const att = stuAtt.find((a) => a.date === col.date) ?? null;
      const sch = stuSch.find((s) => s.date === col.date) ?? null;
      const leave =
        stuLeave.find((l) => {
          if (l.status !== 'Approved') return false;
          if (col.date < l.targetDate) return false;
          const startTs = new Date(`${l.targetDate}T00:00:00Z`).getTime();
          const curTs = new Date(`${col.date}T00:00:00Z`).getTime();
          const diff = Math.round((curTs - startTs) / (1000 * 60 * 60 * 24));
          return diff >= 0 && diff < Math.max(1, l.durationDays);
        }) ?? null;

      return {
        col,
        data: classifyMonthlyAttendanceDay({
          date: col.date,
          attendance: att,
          schedule: sch,
          leaveRequest: leave,
        }),
      };
    });
  }, [days, attendanceRecords, schedules, leaveRequests, activeStudentId]);

  const leadingOffset = useMemo(() => {
    if (days.length === 0) return 0;
    const jsDay = new Date(`${days[0].date}T12:00:00Z`).getUTCDay(); // 0=Sun..6=Sat
    return (jsDay + 6) % 7; // Mon=0 .. Sun=6
  }, [days]);

  const counts = useMemo(() => {
    const map: Record<MonthlyCalendarCategory, number> = {
      hadir_tepat_waktu: 0,
      terlambat: 0,
      mendahului: 0,
      lembur: 0,
      izin: 0,
      sakit: 0,
      alpa: 0,
      tugas_luar: 0,
      libur: 0,
      kosong: 0,
    };
    for (const c of cells) {
      map[c.data.category] += 1;
      for (const sec of c.data.secondaryFlags) {
        map[sec] += 1;
      }
    }
    return map;
  }, [cells]);

  return (
    <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <CalendarIcon className="w-4 h-4 text-slate-700" aria-hidden="true" />
            <h2 className="text-base font-bold text-slate-900">{title}</h2>
          </div>
          <p className="text-xs text-slate-600 mt-0.5">
            {activeStudent
              ? `${activeStudent.name} (${activeStudent.className} · NIS ${activeStudent.nis})`
              : 'Rekap warna harian kehadiran siswa per bulan.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!lockStudentId && students.length > 0 && (
            <select
              aria-label="Pilih siswa kalender absensi"
              value={activeStudentId}
              onChange={(e) => {
                setSelectedStudentId(e.target.value);
                onStudentChange?.(e.target.value);
                setSelectedDay(null);
              }}
              className="px-3 py-2 text-xs font-medium border border-slate-300 rounded-lg bg-white"
            >
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.className})
                </option>
              ))}
            </select>
          )}
          <input
            type="month"
            aria-label="Pilih bulan absensi"
            value={month}
            onChange={(e) => {
              setMonth(e.target.value);
              setSelectedDay(null);
            }}
            className="px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg bg-white"
          />
        </div>
      </div>

      {/* Color Legend */}
      <div className="flex flex-wrap gap-2">
        {LEGEND_ITEMS.map((item) => {
          const st = CATEGORY_STYLE[item.key];
          return (
            <span
              key={item.key}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-medium ${st.badge}`}
            >
              <span className={`w-2.5 h-2.5 rounded-full ${st.dot}`} />
              <span>{item.label}</span>
              <span className="font-mono tabular-nums font-bold">
                ({counts[item.key]})
              </span>
            </span>
          );
        })}
      </div>

      {/* Calendar Grid (Mon - Sun) */}
      <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-semibold text-slate-500">
        {['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'].map((wd) => (
          <div key={wd} className="py-1">
            {wd}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1.5">
        {Array.from({ length: leadingOffset }).map((_, idx) => (
          <div
            key={`pad-${idx}`}
            className="min-h-[68px] sm:min-h-[78px] rounded-lg bg-slate-50/40"
          />
        ))}
        {cells.map(({ col, data }) => {
          const st = CATEGORY_STYLE[data.category];
          const isSelected = selectedDay?.date === data.date;
          return (
            <button
              key={col.date}
              type="button"
              onClick={() => setSelectedDay(data)}
              className={`min-h-[68px] sm:min-h-[78px] p-1.5 sm:p-2 rounded-lg border text-left flex flex-col justify-between transition-all ${
                st.cell
              } ${isSelected ? 'ring-2 ring-slate-900' : ''}`}
            >
              <div className="flex items-center justify-between gap-1 w-full">
                <span className="font-mono tabular-nums text-xs font-bold">
                  {col.dayNum}
                </span>
                <div className="flex items-center gap-0.5">
                  <span className={`w-2 h-2 rounded-full ${st.dot}`} />
                  {data.secondaryFlags.map((sec) => (
                    <span
                      key={sec}
                      className={`w-2 h-2 rounded-full ${CATEGORY_STYLE[sec].dot}`}
                      title={CATEGORY_STYLE[sec].short}
                    />
                  ))}
                </div>
              </div>

              <div className="space-y-0.5">
                <span className="block text-[10px] sm:text-[11px] font-semibold leading-tight truncate">
                  {st.short}
                </span>
                {data.checkInTime && (
                  <span className="hidden sm:block font-mono tabular-nums text-[10px] opacity-85 truncate">
                    {data.checkInTime}–{data.checkOutTime ?? '…'}
                  </span>
                )}
              </div>
            </button>
          );
        })}
      </div>

      {/* Selected Day Detail Bar */}
      {selectedDay && (
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono font-bold text-slate-900">
                {selectedDay.date}
              </span>
              <span
                className={`px-2 py-0.5 rounded-md border font-semibold ${
                  CATEGORY_STYLE[selectedDay.category].badge
                }`}
              >
                {selectedDay.label}
              </span>
              {selectedDay.secondaryFlags.map((sec) => (
                <span
                  key={sec}
                  className={`px-2 py-0.5 rounded-md border font-semibold ${CATEGORY_STYLE[sec].badge}`}
                >
                  + {CATEGORY_STYLE[sec].short}
                </span>
              ))}
            </div>
            {selectedDay.taskRole && (
              <p className="text-slate-700">
                Peran Bertugas: <strong>{selectedDay.taskRole}</strong>
              </p>
            )}
            {selectedDay.note && (
              <p className="text-slate-600">Keterangan: {selectedDay.note}</p>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            {(selectedDay.checkInTime || selectedDay.checkOutTime) && (
              <div className="font-mono tabular-nums text-slate-800 whitespace-nowrap">
                Datang: <strong>{selectedDay.checkInTime ?? '—'}</strong> · Pulang:{' '}
                <strong>{selectedDay.checkOutTime ?? '—'}</strong>
              </div>
            )}
            {onActionDay && activeStudentId && (
              <button
                type="button"
                onClick={() => onActionDay(activeStudentId, selectedDay.date)}
                className="px-3 py-1.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg cursor-pointer whitespace-nowrap"
              >
                {actionLabel || 'Edit / Validasi Absen'}
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  );
};
