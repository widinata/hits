import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Lock,
  Search,
  ShieldAlert,
  Unlock,
} from 'lucide-react';
import {
  evaluateStudentJournalAndLockoutState,
  MAX_JOURNAL_UNLOCK_COUNT,
  type StudentJournalCycleAndLockoutState,
} from '../../domain/rules';
import type {
  AttendanceRecord,
  DailyJournal,
  JournalReview,
  LeaveOrSickRequest,
  PracticeLocation,
  PracticeSchedule,
  Student,
  StudentPlacement,
  Teacher,
} from '../../domain/types';
import type { FeedbackBanner } from './ToastBanner';

type FilterMode = 'all' | 'locked' | 'delayed' | 'unlocked';

interface BlockedRow {
  student: Student;
  placement: StudentPlacement | null;
  location: PracticeLocation | null;
  teacher: Teacher | null;
  lockState: StudentJournalCycleAndLockoutState;
  category: 'locked' | 'delayed' | 'unlocked';
}

export interface BlockedAttendancePanelProps {
  students: Student[];
  placements: StudentPlacement[];
  practiceLocations: PracticeLocation[];
  teachers: Teacher[];
  attendanceRecords: AttendanceRecord[];
  dailyJournals: DailyJournal[];
  journalReviews: JournalReview[];
  leaveRequests: LeaveOrSickRequest[];
  schedules: PracticeSchedule[];
  today: string;
  isReadOnlyArchive?: boolean;
  roleLabel: string;
  onUnlock: (studentId: string, reason?: string) => Promise<{ ok: boolean; message: string }>;
  onNavigateToJournal: () => void;
  onFeedback: (fb: FeedbackBanner) => void;
}

export function countBlockedAndDelayedStudents(params: {
  students: Student[];
  placements: StudentPlacement[];
  practiceLocations: PracticeLocation[];
  attendanceRecords: AttendanceRecord[];
  dailyJournals: DailyJournal[];
  journalReviews: JournalReview[];
  leaveRequests: LeaveOrSickRequest[];
  schedules: PracticeSchedule[];
  today: string;
}): number {
  const {
    students,
    placements,
    practiceLocations,
    attendanceRecords,
    dailyJournals,
    journalReviews,
    leaveRequests,
    schedules,
    today,
  } = params;
  let count = 0;
  for (const student of students) {
    const placement =
      placements.find((p) => p.studentId === student.id && p.status === 'Aktif') ??
      placements.find((p) => p.studentId === student.id) ??
      null;
    const lockState = evaluateStudentJournalAndLockoutState({
      studentId: student.id,
      today,
      attendanceRecords,
      dailyJournals,
      journalReviews,
      leaveRequests,
      practiceSchedules: schedules,
      placements,
      student,
      currentLocationId: placement?.locationId ?? null,
      practiceLocations,
    });
    if (
      lockState.attendanceLocked ||
      lockState.overdueUnvalidatedByAdmin ||
      lockState.exceededTeacherValidationDelay
    ) {
      count += 1;
    }
  }
  return count;
}

export const BlockedAttendancePanel: React.FC<BlockedAttendancePanelProps> = ({
  students,
  placements,
  practiceLocations,
  teachers,
  attendanceRecords,
  dailyJournals,
  journalReviews,
  leaveRequests,
  schedules,
  today,
  isReadOnlyArchive = false,
  roleLabel,
  onUnlock,
  onNavigateToJournal,
  onFeedback,
}) => {
  const [filterMode, setFilterMode] = useState<FilterMode>('all');
  const [query, setQuery] = useState('');
  const [unlockReasons, setUnlockReasons] = useState<Record<string, string>>({});
  const [busyStudentId, setBusyStudentId] = useState<string | null>(null);

  const locMap = useMemo(
    () => new Map(practiceLocations.map((l) => [l.id, l])),
    [practiceLocations]
  );
  const teacherMap = useMemo(
    () => new Map(teachers.map((t) => [t.id, t])),
    [teachers]
  );

  const allRows = useMemo<BlockedRow[]>(() => {
    const list: BlockedRow[] = [];
    for (const student of students) {
      const placement =
        placements.find((p) => p.studentId === student.id && p.status === 'Aktif') ??
        placements.find((p) => p.studentId === student.id) ??
        null;
      const location = placement ? locMap.get(placement.locationId) ?? null : null;
      const teacher =
        (placement?.teacherId ? teacherMap.get(placement.teacherId) : undefined) ??
        (student.teacherId ? teacherMap.get(student.teacherId) : undefined) ??
        null;
      const lockState = evaluateStudentJournalAndLockoutState({
        studentId: student.id,
        today,
        attendanceRecords,
        dailyJournals,
        journalReviews,
        leaveRequests,
        practiceSchedules: schedules,
        placements,
        student,
        currentLocationId: placement?.locationId ?? null,
        practiceLocations,
      });

      const hasDelay =
        lockState.overdueUnvalidatedByAdmin || lockState.exceededTeacherValidationDelay;
      if (lockState.attendanceLocked) {
        list.push({ student, placement, location, teacher, lockState, category: 'locked' });
      } else if (lockState.rawAttendanceLocked && lockState.isUnlockedToday) {
        list.push({ student, placement, location, teacher, lockState, category: 'unlocked' });
      } else if (hasDelay) {
        list.push({ student, placement, location, teacher, lockState, category: 'delayed' });
      }
    }
    return list.sort((a, b) => {
      const rank = { locked: 0, delayed: 1, unlocked: 2 };
      if (rank[a.category] !== rank[b.category]) return rank[a.category] - rank[b.category];
      return a.student.name.localeCompare(b.student.name);
    });
  }, [
    attendanceRecords,
    dailyJournals,
    journalReviews,
    leaveRequests,
    locMap,
    placements,
    practiceLocations,
    schedules,
    students,
    teacherMap,
    today,
  ]);

  const lockedCount = allRows.filter((r) => r.category === 'locked').length;
  const delayedCount = allRows.filter(
    (r) =>
      r.lockState.overdueUnvalidatedByAdmin || r.lockState.exceededTeacherValidationDelay
  ).length;
  const unlockedCount = allRows.filter((r) => r.category === 'unlocked').length;

  const filteredRows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allRows.filter((row) => {
      if (filterMode === 'locked' && row.category !== 'locked') return false;
      if (
        filterMode === 'delayed' &&
        !row.lockState.overdueUnvalidatedByAdmin &&
        !row.lockState.exceededTeacherValidationDelay
      ) {
        return false;
      }
      if (filterMode === 'unlocked' && row.category !== 'unlocked') return false;
      if (!q) return true;
      const hay = [
        row.student.name,
        row.student.nis,
        row.student.className,
        row.location?.name ?? '',
        row.teacher?.name ?? '',
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [allRows, filterMode, query]);

  const handleUnlockClick = async (row: BlockedRow) => {
    setBusyStudentId(row.student.id);
    const customReason = unlockReasons[row.student.id]?.trim();
    const res = await onUnlock(row.student.id, customReason || undefined);
    setBusyStudentId(null);
    onFeedback({ ok: res.ok, message: res.message });
    if (res.ok) {
      setUnlockReasons((prev) => ({ ...prev, [row.student.id]: '' }));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-xs text-slate-600">{roleLabel} · Pengawasan Blokir &amp; Validasi</p>
          <h1 className="text-2xl font-bold text-slate-900 mt-1">
            Absen Terblokir &amp; Tunda Jurnal
          </h1>
          <p className="text-xs text-slate-600 mt-1 max-w-3xl">
            Memantau siswa yang absensinya terkunci otomatis (belum membuat jurnal lebih dari 3 hari
            atau pindah lokasi belum mengisi jurnal penutup) serta jurnal yang tertunda validasi
            pembimbing lebih dari 3 hari / melebihi 3× jurnal.
          </p>
        </div>
        <button
          type="button"
          onClick={onNavigateToJournal}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#112238] hover:bg-[#1C3557] rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
        >
          <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
          Buka Menu Jurnal
        </button>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-xl bg-[#FCF7F6] border border-[#E3C9C5] border-l-4 border-l-[#9B3E44] p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-[#7A2F35]">
            <span>Absensi Terblokir</span>
            <Lock className="w-4 h-4 text-[#8C363C]" aria-hidden="true" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-[#5B272E]">
            {lockedCount}
          </div>
          <p className="text-[11px] text-[#6B3B40] mt-1">
            Belum buat jurnal &gt; 3 hari atau pindah lokasi belum dijurnalkan
          </p>
        </div>

        <div className="rounded-xl bg-[#FCF8EE] border border-[#E6D4AA] border-l-4 border-l-[#C4963A] p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-[#7A5416]">
            <span>Validasi Tertunda &gt; 3 Hari / &gt; 3×</span>
            <AlertTriangle className="w-4 h-4 text-[#A07224]" aria-hidden="true" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-[#5E4110]">
            {delayedCount}
          </div>
          <p className="text-[11px] text-[#6E4D14] mt-1">
            Peringatan pembimbing (tidak mengunci siswa yang sudah mengirim jurnal)
          </p>
        </div>

        <div className="rounded-xl bg-sky-50/80 border border-sky-200 border-l-4 border-l-sky-600 p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-sky-900">
            <span>Dibuka Sementara (Bypass)</span>
            <Unlock className="w-4 h-4 text-sky-700" aria-hidden="true" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-sky-950">
            {unlockedCount}
          </div>
          <p className="text-[11px] text-sky-800 mt-1">
            Absensi dibuka darurat hari ini (kuota maksimal {MAX_JOURNAL_UNLOCK_COUNT}× per siswa)
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'all', label: `Semua (${allRows.length})` },
              { id: 'locked', label: `Terblokir (${lockedCount})` },
              { id: 'delayed', label: `Validasi > 3× / 3 Hari (${delayedCount})` },
              { id: 'unlocked', label: `Dibuka Sementara (${unlockedCount})` },
            ] as Array<{ id: FilterMode; label: string }>
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilterMode(f.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                filterMode === f.id
                  ? 'bg-[#112238] text-[#F5DC93]'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-72">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari nama, NIS, kelas, lokasi..."
            className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#C99A3B]"
          />
        </div>
      </div>

      {/* List */}
      {filteredRows.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-2">
          <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto" aria-hidden="true" />
          <p className="text-sm font-semibold text-slate-900">
            Tidak ada siswa terblokir atau jurnal tertunda pada filter ini
          </p>
          <p className="text-xs text-slate-500">
            Seluruh siswa pada cakupan ini dalam kondisi aman untuk melakukan absensi harian.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredRows.map((row) => {
            const { student, location, teacher, lockState, category } = row;
            const isLocked = category === 'locked';
            const isUnlocked = category === 'unlocked';
            const cardStyle = isLocked
              ? 'bg-[#FCF7F6] border-[#E3C9C5] border-l-4 border-l-[#9B3E44]'
              : isUnlocked
              ? 'bg-sky-50/70 border-sky-200 border-l-4 border-l-sky-600'
              : 'bg-[#FCF8EE] border-[#E6D4AA] border-l-4 border-l-[#C4963A]';
            const canUnlock =
              isLocked && !isReadOnlyArchive && lockState.remainingUnlockChances > 0;

            return (
              <div
                key={student.id}
                className={`rounded-xl border p-4 sm:p-5 flex flex-col lg:flex-row lg:items-start justify-between gap-4 ${cardStyle}`}
              >
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold uppercase tracking-wide ${
                        isLocked
                          ? 'bg-[#7A2F35] text-white'
                          : isUnlocked
                          ? 'bg-sky-700 text-white'
                          : 'bg-[#F5E6C4] text-[#6E4D14] border border-[#E0C892]'
                      }`}
                    >
                      {isLocked ? (
                        <ShieldAlert className="w-3 h-3" aria-hidden="true" />
                      ) : isUnlocked ? (
                        <Unlock className="w-3 h-3" aria-hidden="true" />
                      ) : (
                        <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                      )}
                      {isLocked
                        ? 'Absen Terblokir'
                        : isUnlocked
                        ? 'Dibuka Sementara'
                        : 'Validasi Tertunda'}
                    </span>
                    <h3 className="text-sm font-bold text-slate-900">{student.name}</h3>
                    <span className="text-xs font-mono text-slate-600">
                      NIS {student.nis} · {student.className}
                    </span>
                  </div>

                  <div className="text-xs text-slate-700 flex flex-wrap gap-x-4 gap-y-1">
                    <span>
                      <strong>Lokasi:</strong> {location?.name ?? 'Belum ditempatkan'}
                    </span>
                    <span>
                      <strong>Guru Pembimbing:</strong> {teacher?.name ?? '-'}
                    </span>
                    <span>
                      <strong>Kuota Buka Kunci:</strong>{' '}
                      <span className="font-mono font-semibold">
                        {lockState.journalUnlockCount}/{MAX_JOURNAL_UNLOCK_COUNT}×
                      </span>{' '}
                      (sisa {lockState.remainingUnlockChances}×)
                    </span>
                  </div>

                  {lockState.lockReasons.length > 0 && (
                    <ul className="text-xs text-[#5B272E] space-y-1 bg-white/80 border border-[#E3C9C5] rounded-lg px-3 py-2">
                      {lockState.lockReasons.map((reason, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <Lock className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#8C363C]" aria-hidden="true" />
                          <span>{reason}</span>
                        </li>
                      ))}
                    </ul>
                  )}

                  {lockState.supervisorDelayWarnings.length > 0 && (
                    <ul className="text-xs text-[#5E4110] space-y-1 bg-white/80 border border-[#E6D4AA] rounded-lg px-3 py-2">
                      {lockState.supervisorDelayWarnings.map((warn, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#A07224]" aria-hidden="true" />
                          <span>{warn}</span>
                        </li>
                      ))}
                    </ul>
                  )}

                  {isUnlocked && lockState.lastJournalUnlockBy && (
                    <p className="text-[11px] text-sky-900">
                      Terakhir dibuka sementara oleh <strong>{lockState.lastJournalUnlockBy}</strong>.
                    </p>
                  )}
                </div>

                {/* Action Column */}
                <div className="lg:w-72 shrink-0 space-y-2">
                  {isLocked && (
                    <>
                      <input
                        type="text"
                        disabled={!canUnlock || busyStudentId === student.id}
                        value={unlockReasons[student.id] ?? ''}
                        onChange={(e) =>
                          setUnlockReasons((prev) => ({
                            ...prev,
                            [student.id]: e.target.value,
                          }))
                        }
                        placeholder="Alasan buka kunci (opsional)"
                        className="w-full px-3 py-1.5 text-xs border border-slate-300 bg-white rounded-lg focus:outline-none focus:ring-2 focus:ring-[#C99A3B] disabled:opacity-60"
                      />
                      <button
                        type="button"
                        disabled={!canUnlock || busyStudentId === student.id}
                        onClick={() => void handleUnlockClick(row)}
                        className="w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#7A2F35] hover:bg-[#622429] text-white disabled:opacity-50 cursor-pointer"
                      >
                        <Unlock className="w-3.5 h-3.5" aria-hidden="true" />
                        {busyStudentId === student.id
                          ? 'Memproses...'
                          : lockState.remainingUnlockChances <= 0
                          ? 'Kuota Buka Kunci Habis (3/3)'
                          : `Buka Kunci Absensi (${lockState.remainingUnlockChances}/3 sisa)`}
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={onNavigateToJournal}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-white border border-slate-300 text-slate-800 hover:bg-slate-50 cursor-pointer"
                  >
                    <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                    Tinjau &amp; Validasi Jurnal
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
