import React, { useEffect, useRef, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Loader2,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { HOSPITALITY_TASK_ROLE_PRESETS } from '../../data/seedData';
import { useAppStore } from '../../context/AppStore';
import type {
  AttendanceRecord,
  AttendanceStatus,
  AttendanceValidation,
  LeaveOrSickRequest,
  PracticeSchedule,
  Student,
} from '../../domain/types';
import { Modal } from './Modal';
import { ATTENDANCE_QUICK_NOTES, QuickNoteChips } from './QuickNoteChips';
import type { FeedbackBanner } from './ToastBanner';

export interface MatrixCellTarget {
  student: Student;
  date: string;
  schedule: PracticeSchedule | null;
  attendance: AttendanceRecord | null;
  validation: AttendanceValidation | null;
  leaveRequest: LeaveOrSickRequest | null;
  locationName?: string;
  teacherName?: string;
  adminName?: string;
  initialTab?: 'attendance' | 'shift';
}

export interface MatrixAttendanceModalProps {
  target: MatrixCellTarget | null;
  shiftChoices: Array<{ name: string; start: string; end: string }>;
  onClose: () => void;
  onFeedback: (fb: FeedbackBanner) => void;
}

export const MatrixAttendanceModal: React.FC<MatrixAttendanceModalProps> = ({
  target,
  shiftChoices,
  onClose,
  onFeedback,
}) => {
  const {
    currentUser,
    isReadOnlyArchive,
    manageAttendanceAndValidation,
    updateDailySchedule,
    deleteDailySchedule,
  } = useAppStore();

  const role = currentUser?.role ?? 'siswa';
  const canAdminValidate = role === 'admin_industri' || role === 'super_admin';
  const canTeacherValidate = role === 'guru' || role === 'super_admin';

  const [tab, setTab] = useState<'attendance' | 'shift'>('attendance');

  // Attendance state
  const [attStatus, setAttStatus] = useState<AttendanceStatus>('Hadir');
  const [checkInTime, setCheckInTime] = useState('');
  const [checkOutTime, setCheckOutTime] = useState('');
  const [attShiftName, setAttShiftName] = useState('');
  const [attTaskRole, setAttTaskRole] = useState('');
  const [attNotes, setAttNotes] = useState('');
  const [valStatus, setValStatus] =
    useState<AttendanceRecord['validationStatus']>('Menunggu validasi');

  // Admin validation state
  const [doAdminVal, setDoAdminVal] = useState(false);
  const [adminVerdict, setAdminVerdict] = useState<
    'Valid' | 'Perlu Klarifikasi' | 'Tidak Valid'
  >('Valid');
  const [adminOutVerdict, setAdminOutVerdict] = useState<
    'Valid' | 'Tidak Valid' | 'Belum'
  >('Valid');
  const [adminNotes, setAdminNotes] = useState('');

  // Teacher validation state
  const [doTeacherVal, setDoTeacherVal] = useState(false);
  const [teacherVerdict, setTeacherVerdict] = useState<
    'Valid' | 'Perlu Pembinaan' | 'Ditolak'
  >('Valid');
  const [teacherNotes, setTeacherNotes] = useState('');

  // Shift edit state
  const [shName, setShName] = useState('');
  const [shStart, setShStart] = useState('07:00');
  const [shEnd, setShEnd] = useState('15:00');
  const [shTaskRole, setShTaskRole] = useState<string>(HOSPITALITY_TASK_ROLE_PRESETS[0]);
  const [shHoliday, setShHoliday] = useState(false);
  const [shReason, setShReason] = useState('');
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleteReason, setDeleteReason] = useState('');

  const [saving, setSaving] = useState(false);
  const initKeyRef = useRef<string | null>(null);

  useEffect(() => {
    if (!target) {
      initKeyRef.current = null;
      return;
    }
    const key = `${target.student.id}::${target.date}::${target.attendance?.id ?? 'none'}::${target.schedule?.id ?? 'nosch'}`;
    if (initKeyRef.current === key) return;
    initKeyRef.current = key;

    setTab(target.initialTab ?? 'attendance');
    setSaving(false);

    const att = target.attendance;
    const val = target.validation;
    const sch = target.schedule;

    setAttStatus(
      att?.attendanceStatus ??
        (target.leaveRequest
          ? target.leaveRequest.kind === 'sakit'
            ? 'Sakit'
            : 'Izin'
          : 'Hadir')
    );
    setCheckInTime(att?.checkInTime ?? '');
    setCheckOutTime(att?.checkOutTime ?? '');
    setAttShiftName(att?.shiftName ?? sch?.shiftName ?? 'Shift Praktik');
    setAttTaskRole(att?.taskRole ?? sch?.taskRole ?? HOSPITALITY_TASK_ROLE_PRESETS[0]);
    setAttNotes(att?.overtimeNote ?? att?.externalTaskDetail ?? target.leaveRequest?.reason ?? '');
    setValStatus(att?.validationStatus ?? 'Menunggu validasi');

    setDoAdminVal(canAdminValidate && Boolean(val || role === 'admin_industri'));
    setAdminVerdict(
      (val?.checkInVerdict as 'Valid' | 'Perlu Klarifikasi' | 'Tidak Valid') ?? 'Valid'
    );
    setAdminOutVerdict(
      (val?.checkOutVerdict as 'Valid' | 'Tidak Valid' | 'Belum') ??
        (att?.checkOutTime ? 'Valid' : 'Belum')
    );
    setAdminNotes(val?.notes ?? '');

    setDoTeacherVal(canTeacherValidate && Boolean(val?.teacherVerdict || role === 'guru'));
    setTeacherVerdict(
      (val?.teacherVerdict as 'Valid' | 'Perlu Pembinaan' | 'Ditolak') ?? 'Valid'
    );
    setTeacherNotes(val?.teacherNotes ?? '');

    setShName(sch?.shiftName ?? shiftChoices[0]?.name ?? 'Shift 1 (Morning)');
    setShStart(sch?.startTime && sch.startTime !== '00:00' ? sch.startTime : '07:00');
    setShEnd(sch?.endTime && sch.endTime !== '00:00' ? sch.endTime : '15:00');
    setShTaskRole(sch?.taskRole ?? HOSPITALITY_TASK_ROLE_PRESETS[0]);
    setShHoliday(Boolean(sch?.isHoliday));
    setShReason('');
    setConfirmDeleteOpen(false);
    setDeleteReason('');
  }, [target, canAdminValidate, canTeacherValidate, role, shiftChoices]);

  if (!target) return null;

  const handleSaveAttendance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving || isReadOnlyArchive) return;
    setSaving(true);
    try {
      const res = await manageAttendanceAndValidation({
        attendanceId: target.attendance?.id ?? null,
        studentId: target.student.id,
        date: target.date,
        shiftName: attShiftName,
        taskRole: attTaskRole,
        checkInTime: checkInTime.trim() || null,
        checkOutTime: checkOutTime.trim() || null,
        attendanceStatus: attStatus,
        validationStatus: valStatus,
        notes: attNotes.trim(),
        applyAdminValidation: canAdminValidate && doAdminVal,
        adminVerdict,
        adminCheckOutVerdict: adminOutVerdict,
        adminNotes: adminNotes.trim(),
        applyTeacherValidation: canTeacherValidate && doTeacherVal,
        teacherVerdict,
        teacherNotes: teacherNotes.trim(),
      });
      onFeedback({ ok: res.ok, message: res.message });
      if (res.ok) onClose();
    } finally {
      setSaving(false);
    }
  };

  const handleSaveShift = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!target.schedule || saving || isReadOnlyArchive) return;
    setSaving(true);
    try {
      const res = await updateDailySchedule({
        scheduleId: target.schedule.id,
        shiftName: shName,
        startTime: shStart,
        endTime: shEnd,
        taskRole: shTaskRole,
        isHoliday: shHoliday,
        reason: shReason.trim(),
      });
      onFeedback({ ok: res.ok, message: res.message });
      if (res.ok) onClose();
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteShift = async () => {
    if (!target.schedule || saving || isReadOnlyArchive) return;
    const cleanReason = deleteReason.trim();
    if (cleanReason.length < 5) {
      onFeedback({
        ok: false,
        message: 'Alasan hapus jadwal wajib diisi minimal 5 karakter.',
      });
      return;
    }
    setSaving(true);
    try {
      const res = await deleteDailySchedule(target.schedule.id, cleanReason);
      onFeedback({ ok: res.ok, message: res.message });
      if (res.ok) onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={Boolean(target)}
      onClose={onClose}
      title={`${target.student.name} · ${target.date}`}
      subtitle={[
        target.student.className,
        target.locationName,
        target.teacherName ? `Guru: ${target.teacherName}` : null,
        target.adminName ? `Admin: ${target.adminName}` : null,
      ]
        .filter(Boolean)
        .join(' · ')}
    >
      <div className="space-y-4">
        {/* Summary strip */}
        <div className="flex flex-wrap items-center gap-2 p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs">
          <span className="inline-flex items-center gap-1 font-semibold text-slate-800">
            <Clock className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
            Shift:{' '}
            {target.schedule
              ? target.schedule.isHoliday
                ? 'Libur / Off'
                : `${target.schedule.shiftName} (${target.schedule.startTime}–${target.schedule.endTime})`
              : 'Belum dijadwalkan'}
          </span>
          <span className="text-slate-300">|</span>
          <span className="font-semibold text-slate-700">
            Absen:{' '}
            {target.attendance
              ? `${target.attendance.attendanceStatus} (${target.attendance.validationStatus})`
              : target.leaveRequest
              ? `${target.leaveRequest.kind} (Surat ${target.leaveRequest.status})`
              : 'Belum ada data absen'}
          </span>
          {target.validation?.teacherVerdict && (
            <>
              <span className="text-slate-300">|</span>
              <span className="font-semibold text-emerald-700">
                Validasi Guru: {target.validation.teacherVerdict}
              </span>
            </>
          )}
        </div>

        {/* Tab switch */}
        <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
          <button
            type="button"
            onClick={() => setTab('attendance')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
              tab === 'attendance'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ClipboardCheck className="w-3.5 h-3.5" aria-hidden="true" />
            Absensi, Validasi &amp; Keterangan
          </button>
          {target.schedule && (
            <button
              type="button"
              onClick={() => setTab('shift')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                tab === 'shift'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
              Edit Jadwal Shift
            </button>
          )}
        </div>

        {tab === 'attendance' ? (
          <form onSubmit={handleSaveAttendance} className="space-y-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="mx-att-status" className="block text-xs font-semibold text-slate-700 mb-1">
                  Status Absensi
                </label>
                <select
                  id="mx-att-status"
                  value={attStatus}
                  onChange={(e) => setAttStatus(e.target.value as AttendanceStatus)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                >
                  <option value="Hadir">Hadir</option>
                  <option value="Terlambat">Terlambat</option>
                  <option value="Tugas Luar">Tugas Luar</option>
                  <option value="Izin">Izin</option>
                  <option value="Sakit">Sakit</option>
                  <option value="Alpa">Alpa</option>
                </select>
              </div>
              <div>
                <label htmlFor="mx-val-status" className="block text-xs font-semibold text-slate-700 mb-1">
                  Status Validasi Umum
                </label>
                <select
                  id="mx-val-status"
                  value={valStatus}
                  onChange={(e) =>
                    setValStatus(e.target.value as AttendanceRecord['validationStatus'])
                  }
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                >
                  <option value="Menunggu validasi">Menunggu validasi</option>
                  <option value="Valid">Valid</option>
                  <option value="Absen diperbaiki">Absen diperbaiki</option>
                  <option value="Absen dikoreksi oleh admin">Absen dikoreksi oleh admin</option>
                  <option value="Menunggu tindak lanjut guru">Menunggu tindak lanjut guru</option>
                  <option value="Ditolak">Ditolak</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label htmlFor="mx-in" className="block text-xs font-semibold text-slate-700 mb-1">
                  Jam Masuk
                </label>
                <input
                  id="mx-in"
                  type="time"
                  value={checkInTime}
                  onChange={(e) => setCheckInTime(e.target.value)}
                  className="w-full px-2.5 py-2 text-xs font-mono border border-slate-300 rounded-lg bg-white"
                />
              </div>
              <div>
                <label htmlFor="mx-out" className="block text-xs font-semibold text-slate-700 mb-1">
                  Jam Pulang
                </label>
                <input
                  id="mx-out"
                  type="time"
                  value={checkOutTime}
                  onChange={(e) => setCheckOutTime(e.target.value)}
                  className="w-full px-2.5 py-2 text-xs font-mono border border-slate-300 rounded-lg bg-white"
                />
              </div>
              <div className="col-span-2">
                <label htmlFor="mx-role" className="block text-xs font-semibold text-slate-700 mb-1">
                  Peran / Divisi Bertugas
                </label>
                <input
                  id="mx-role"
                  type="text"
                  value={attTaskRole}
                  onChange={(e) => setAttTaskRole(e.target.value)}
                  placeholder="Front Office / Housekeeping"
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                />
              </div>
            </div>

            <div>
              <label htmlFor="mx-notes" className="block text-xs font-semibold text-slate-700 mb-1">
                Keterangan / Catatan Koreksi
              </label>
              <textarea
                id="mx-notes"
                rows={2}
                value={attNotes}
                onChange={(e) => setAttNotes(e.target.value)}
                placeholder="Tambahkan keterangan (alasan koreksi, lembur, izin/sakit, atau tindak lanjut)..."
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
              />
              <div className="mt-1.5">
                <QuickNoteChips
                  presets={ATTENDANCE_QUICK_NOTES}
                  onPick={(note) =>
                    setAttNotes((prev) => (prev.trim() ? `${prev.trim()} ${note}` : note))
                  }
                />
              </div>
            </div>

            {/* Admin Industri Validation Block */}
            {canAdminValidate && (
              <div className="p-3 rounded-xl border border-blue-200 bg-blue-50/50 space-y-2.5">
                <label className="flex items-center gap-2 text-xs font-bold text-blue-950 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={doAdminVal}
                    onChange={(e) => setDoAdminVal(e.target.checked)}
                    className="w-4 h-4 accent-blue-700"
                  />
                  <CheckCircle2 className="w-3.5 h-3.5 text-blue-700" aria-hidden="true" />
                  Simpan Validasi Admin Tempat Praktik
                  {role === 'super_admin' && (
                    <span className="text-[10px] font-medium text-blue-700">
                      (ditangani Super Admin)
                    </span>
                  )}
                </label>
                {doAdminVal && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <select
                      aria-label="Keputusan validasi datang admin"
                      value={adminVerdict}
                      onChange={(e) =>
                        setAdminVerdict(
                          e.target.value as 'Valid' | 'Perlu Klarifikasi' | 'Tidak Valid'
                        )
                      }
                      className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                    >
                      <option value="Valid">Datang: Valid</option>
                      <option value="Perlu Klarifikasi">Datang: Perlu Klarifikasi</option>
                      <option value="Tidak Valid">Datang: Tidak Valid</option>
                    </select>
                    <select
                      aria-label="Keputusan validasi pulang admin"
                      value={adminOutVerdict}
                      onChange={(e) =>
                        setAdminOutVerdict(
                          e.target.value as 'Valid' | 'Tidak Valid' | 'Belum'
                        )
                      }
                      className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                    >
                      <option value="Valid">Pulang: Valid</option>
                      <option value="Belum">Pulang: Belum Pulang</option>
                      <option value="Tidak Valid">Pulang: Tidak Valid</option>
                    </select>
                    <input
                      type="text"
                      value={adminNotes}
                      onChange={(e) => setAdminNotes(e.target.value)}
                      placeholder="Catatan validasi Admin Praktik..."
                      className="sm:col-span-2 px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                    />
                  </div>
                )}
              </div>
            )}

            {/* Teacher Validation Block */}
            {canTeacherValidate && (
              <div className="p-3 rounded-xl border border-emerald-200 bg-emerald-50/50 space-y-2.5">
                <label className="flex items-center gap-2 text-xs font-bold text-emerald-950 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={doTeacherVal}
                    onChange={(e) => setDoTeacherVal(e.target.checked)}
                    className="w-4 h-4 accent-emerald-700"
                  />
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                  Simpan Validasi Guru Pembimbing
                  {role === 'super_admin' && (
                    <span className="text-[10px] font-medium text-emerald-700">
                      (ditangani Super Admin)
                    </span>
                  )}
                </label>
                {doTeacherVal && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <select
                      aria-label="Keputusan validasi guru"
                      value={teacherVerdict}
                      onChange={(e) =>
                        setTeacherVerdict(
                          e.target.value as 'Valid' | 'Perlu Pembinaan' | 'Ditolak'
                        )
                      }
                      className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                    >
                      <option value="Valid">Valid (Disahkan Guru)</option>
                      <option value="Perlu Pembinaan">Perlu Pembinaan</option>
                      <option value="Ditolak">Ditolak</option>
                    </select>
                    <input
                      type="text"
                      value={teacherNotes}
                      onChange={(e) => setTeacherNotes(e.target.value)}
                      placeholder="Catatan validasi / keterangan guru..."
                      className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                    />
                  </div>
                )}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-2 text-xs font-semibold text-slate-700 border border-slate-300 rounded-lg cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={saving || isReadOnlyArchive}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg disabled:opacity-50 cursor-pointer"
              >
                {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
                {saving ? 'Menyimpan...' : 'Simpan Absen & Validasi'}
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleSaveShift} className="space-y-3.5">
            <label className="flex items-center gap-2 text-xs font-semibold text-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={shHoliday}
                onChange={(e) => setShHoliday(e.target.checked)}
                className="w-4 h-4 accent-blue-700"
              />
              Tandai sebagai Hari Libur / Off Duty
            </label>

            {!shHoliday && (
              <>
                <div>
                  <label htmlFor="mx-sh-name" className="block text-xs font-semibold text-slate-700 mb-1">
                    Nama Shift Lokasi
                  </label>
                  <select
                    id="mx-sh-name"
                    value={shName}
                    onChange={(e) => {
                      const name = e.target.value;
                      setShName(name);
                      const preset = shiftChoices.find((p) => p.name === name);
                      if (preset) {
                        setShStart(preset.start);
                        setShEnd(preset.end);
                      }
                    }}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                  >
                    {shiftChoices.map((p) => (
                      <option key={p.name} value={p.name}>
                        {p.name} ({p.start}–{p.end})
                      </option>
                    ))}
                    {!shiftChoices.some((p) => p.name === shName) && (
                      <option value={shName}>{shName}</option>
                    )}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="mx-sh-start" className="block text-xs font-semibold text-slate-700 mb-1">
                      Jam Masuk Shift
                    </label>
                    <input
                      id="mx-sh-start"
                      type="time"
                      value={shStart}
                      onChange={(e) => setShStart(e.target.value)}
                      className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label htmlFor="mx-sh-end" className="block text-xs font-semibold text-slate-700 mb-1">
                      Jam Pulang Shift
                    </label>
                    <input
                      id="mx-sh-end"
                      type="time"
                      value={shEnd}
                      onChange={(e) => setShEnd(e.target.value)}
                      className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="mx-sh-task" className="block text-xs font-semibold text-slate-700 mb-1">
                    Peran Tugas Terjadwal
                  </label>
                  <select
                    id="mx-sh-task"
                    value={shTaskRole}
                    onChange={(e) => setShTaskRole(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                  >
                    {HOSPITALITY_TASK_ROLE_PRESETS.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>
              </>
            )}

            <div>
              <label htmlFor="mx-sh-rsn" className="block text-xs font-semibold text-slate-700 mb-1">
                Alasan Perubahan Jadwal
              </label>
              <input
                id="mx-sh-rsn"
                type="text"
                value={shReason}
                onChange={(e) => setShReason(e.target.value)}
                placeholder="Mis. Rotasi divisi / penyesuaian event"
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
            </div>

            {confirmDeleteOpen && target.schedule && (
              <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 space-y-2.5">
                <p className="text-xs font-semibold text-rose-900">
                  Hapus jadwal tanggal {target.date} untuk {target.student.name}?
                </p>
                {target.attendance && (
                  <p className="text-[11px] text-rose-800">
                    Catatan: Data absensi yang sudah tersimpan pada tanggal ini (
                    <strong>{target.attendance.attendanceStatus}</strong>) tetap dipertahankan dan tidak ikut terhapus.
                  </p>
                )}
                <input
                  type="text"
                  value={deleteReason}
                  onChange={(e) => setDeleteReason(e.target.value)}
                  placeholder="Alasan hapus jadwal (wajib min. 5 karakter)..."
                  className="w-full px-3 py-2 text-xs border border-rose-300 rounded-lg bg-white"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmDeleteOpen(false);
                      setDeleteReason('');
                    }}
                    className="px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    disabled={saving || deleteReason.trim().length < 5}
                    onClick={() => void handleDeleteShift()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-lg disabled:opacity-50 cursor-pointer"
                  >
                    {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
                    Ya, Hapus Jadwal
                  </button>
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
              {target.schedule ? (
                <button
                  type="button"
                  disabled={saving || isReadOnlyArchive}
                  onClick={() => {
                    setConfirmDeleteOpen(true);
                    if (!deleteReason && shReason.trim()) {
                      setDeleteReason(shReason.trim());
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-rose-700 border border-rose-200 bg-rose-50 hover:bg-rose-100 rounded-lg disabled:opacity-50 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  Hapus Jadwal
                </button>
              ) : (
                <span />
              )}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-3.5 py-2 text-xs font-semibold text-slate-700 border border-slate-300 rounded-lg cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving || isReadOnlyArchive}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg disabled:opacity-50 cursor-pointer"
                >
                  {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
                  {saving ? 'Menyimpan...' : 'Simpan Perubahan Shift'}
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </Modal>
  );
};
