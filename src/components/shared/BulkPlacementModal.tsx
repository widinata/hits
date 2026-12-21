import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRightLeft, Building2, CheckSquare, Loader2, Users } from 'lucide-react';
import { useAppStore } from '../../context/AppStore';
import { HOSPITALITY_TASK_ROLE_PRESETS } from '../../data/seedData';
import { resolveLocationAdminNames } from '../../domain/rules';
import type { Student } from '../../domain/types';
import { Modal } from './Modal';
import type { FeedbackBanner } from './ToastBanner';

export const BulkPlacementModal: React.FC<{
  open: boolean;
  onClose: () => void;
  selectedStudents: Student[];
  defaultLocationId?: string;
  lockLocation?: boolean;
  onSuccess?: () => void;
  onFeedback: (fb: FeedbackBanner) => void;
}> = ({
  open,
  onClose,
  selectedStudents,
  defaultLocationId,
  lockLocation = false,
  onSuccess,
  onFeedback,
}) => {
  const { db, today, currentUser, isReadOnlyArchive, bulkSavePlacements } = useAppStore();

  const [locationId, setLocationId] = useState(defaultLocationId || db.practiceLocations[0]?.id || '');
  const [adminId, setAdminId] = useState(db.practiceAdmins[0]?.id || '');
  const [teacherId, setTeacherId] = useState(db.teachers[0]?.id || '');
  const [shiftName, setShiftName] = useState('Shift 1 (Morning)');
  const [checkInStart, setCheckInStart] = useState('07:00');
  const [checkOutEnd, setCheckOutEnd] = useState('15:00');
  const [assignedDivision, setAssignedDivision] = useState('');
  const [pullFromPrevious, setPullFromPrevious] = useState(true);
  const [reason, setReason] = useState('Penempatan PKL masal melalui daftar centang siswa');
  const [busy, setBusy] = useState(false);

  const myTeacher = useMemo(
    () => db.teachers.find((t) => t.userId === currentUser?.id) ?? null,
    [db.teachers, currentUser?.id]
  );

  const prevOpenRef = useRef(false);

  useEffect(() => {
    const justOpened = open && !prevOpenRef.current;
    prevOpenRef.current = open;
    if (!justOpened) return;
    const locId = defaultLocationId || db.practiceLocations[0]?.id || '';
    setLocationId(locId);
    const adm = db.practiceAdmins.find((a) => a.locationId === locId) ?? db.practiceAdmins[0];
    setAdminId(adm?.id || '');
    setTeacherId(myTeacher?.id || db.teachers[0]?.id || '');
    const shifts = db.locationShifts.filter((s) => s.locationId === locId);
    setShiftName(shifts[0]?.shiftName || 'Shift 1 (Morning)');
    setCheckInStart(shifts[0]?.startTime || '07:00');
    setCheckOutEnd(shifts[0]?.endTime || '15:00');
    setAssignedDivision('');
    setPullFromPrevious(true);
    setReason('Penempatan PKL masal melalui daftar centang siswa');
    setBusy(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, defaultLocationId]);

  const availableLocationShifts = useMemo(
    () => db.locationShifts.filter((s) => s.locationId === locationId),
    [db.locationShifts, locationId]
  );

  const existingActiveCount = useMemo(() => {
    const selectedIds = new Set(selectedStudents.map((s) => s.id));
    return db.placements.filter(
      (p) =>
        selectedIds.has(p.studentId) &&
        (p.status === 'Aktif' || p.status === 'Menunggu Validasi Admin')
    ).length;
  }, [selectedStudents, db.placements]);

  const handleLocationChange = (nextLocId: string) => {
    setLocationId(nextLocId);
    const matchedAdm = db.practiceAdmins.find((a) => a.locationId === nextLocId);
    if (matchedAdm) setAdminId(matchedAdm.id);
    const locShifts = db.locationShifts.filter((s) => s.locationId === nextLocId);
    if (locShifts.length > 0) {
      setShiftName(locShifts[0].shiftName);
      setCheckInStart(locShifts[0].startTime);
      setCheckOutEnd(locShifts[0].endTime);
    }
  };

  const handleShiftSelect = (selectedName: string) => {
    setShiftName(selectedName);
    const match = availableLocationShifts.find((s) => s.shiftName === selectedName);
    if (match) {
      setCheckInStart(match.startTime);
      setCheckOutEnd(match.endTime);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedStudents.length === 0) {
      onFeedback({ ok: false, message: 'Centang minimal 1 siswa terlebih dahulu.' });
      return;
    }
    if (!locationId) {
      onFeedback({ ok: false, message: 'Pilih tempat praktik tujuan.' });
      return;
    }
    setBusy(true);
    const res = await bulkSavePlacements({
      studentIds: selectedStudents.map((s) => s.id),
      locationId,
      practiceAdminId: adminId,
      teacherId: myTeacher?.id || teacherId,
      startDate: today,
      shiftName,
      checkInStart,
      checkOutEnd,
      assignedDivision: assignedDivision.trim() || undefined,
      reason: reason.trim() || 'Penempatan masal dari daftar tabel siswa',
      pullFromPrevious,
    });
    setBusy(false);
    onFeedback({
      ok: res.ok,
      message: res.message,
      contactReminder: res.contactReminder,
    });
    if (res.ok) {
      onSuccess?.();
      onClose();
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Tempatkan ${selectedStudents.length} Siswa Tercentang ke Tempat Praktik`}
      subtitle={
        currentUser?.role === 'guru'
          ? `Penempatan yang diajukan Guru menunggu konfirmasi Admin: ${resolveLocationAdminNames({
              locationId,
              practiceAdminId: adminId,
              practiceAdmins: db.practiceAdmins,
            })} (atau Super Admin).`
          : 'Tetapkan tempat praktik, shift awal, dan divisi bertugas sekaligus untuk siswa tercentang.'
      }
      maxWidth="max-w-2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="bg-sky-50 border border-sky-200 rounded-xl p-3 space-y-2">
          <div className="flex items-center justify-between gap-2 text-xs font-semibold text-sky-950">
            <span className="inline-flex items-center gap-1.5">
              <CheckSquare className="w-4 h-4 text-sky-700" aria-hidden="true" />
              Daftar Siswa Tercentang ({selectedStudents.length})
            </span>
            {existingActiveCount > 0 && (
              <span className="text-[11px] font-medium text-amber-800 bg-amber-100 px-2 py-0.5 rounded">
                {existingActiveCount} siswa sudah memiliki penempatan aktif/pending
              </span>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
            {selectedStudents.map((s) => (
              <span
                key={s.id}
                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium bg-white border border-sky-200 rounded-md text-slate-800"
              >
                <Users className="w-3 h-3 text-sky-700" aria-hidden="true" />
                {s.name} <span className="text-slate-500">({s.className})</span>
              </span>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="bpm-loc" className="block text-xs font-semibold text-slate-700 mb-1">
              Tempat Praktik Tujuan
            </label>
            <select
              id="bpm-loc"
              value={locationId}
              disabled={lockLocation}
              onChange={(e) => handleLocationChange(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white disabled:bg-slate-100"
            >
              {db.practiceLocations.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name} ({l.industrySector})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="bpm-adm" className="block text-xs font-semibold text-slate-700 mb-1">
              Admin Tempat Praktik / Mentor
            </label>
            <select
              id="bpm-adm"
              value={adminId}
              onChange={(e) => setAdminId(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
            >
              {db.practiceAdmins.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} ({a.position})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <div className="sm:col-span-2">
            <label htmlFor="bpm-shift" className="block text-xs font-semibold text-slate-700 mb-1">
              Shift Praktik Lokasi
            </label>
            {availableLocationShifts.length > 0 ? (
              <select
                id="bpm-shift"
                value={shiftName}
                onChange={(e) => handleShiftSelect(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
              >
                {availableLocationShifts.map((sh) => (
                  <option key={sh.id} value={sh.shiftName}>
                    {sh.shiftName} ({sh.startTime}–{sh.endTime})
                  </option>
                ))}
              </select>
            ) : (
              <input
                id="bpm-shift"
                type="text"
                value={shiftName}
                onChange={(e) => setShiftName(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
            )}
          </div>
          <div>
            <label htmlFor="bpm-in" className="block text-xs font-semibold text-slate-700 mb-1">
              Jam Masuk
            </label>
            <input
              id="bpm-in"
              type="time"
              value={checkInStart}
              onChange={(e) => setCheckInStart(e.target.value)}
              className="w-full px-2.5 py-2 text-xs font-mono border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label htmlFor="bpm-out" className="block text-xs font-semibold text-slate-700 mb-1">
              Jam Pulang
            </label>
            <input
              id="bpm-out"
              type="time"
              value={checkOutEnd}
              onChange={(e) => setCheckOutEnd(e.target.value)}
              className="w-full px-2.5 py-2 text-xs font-mono border border-slate-300 rounded-lg"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="bpm-div" className="block text-xs font-semibold text-slate-700 mb-1">
              Bagian / Divisi Awal (Opsional)
            </label>
            <input
              id="bpm-div"
              type="text"
              list="bpm-div-list"
              value={assignedDivision}
              onChange={(e) => setAssignedDivision(e.target.value)}
              placeholder="Mis. Front Office / Housekeeping / Kitchen"
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
            />
            <datalist id="bpm-div-list">
              {HOSPITALITY_TASK_ROLE_PRESETS.map((p) => (
                <option key={p} value={p} />
              ))}
            </datalist>
          </div>
          <div>
            <label htmlFor="bpm-reason" className="block text-xs font-semibold text-slate-700 mb-1">
              Keterangan Penempatan
            </label>
            <input
              id="bpm-reason"
              type="text"
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
            />
          </div>
        </div>

        {existingActiveCount > 0 && (
          <label className="flex items-start gap-2.5 bg-amber-50 border border-amber-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-800 cursor-pointer">
            <input
              type="checkbox"
              checked={pullFromPrevious}
              onChange={(e) => setPullFromPrevious(e.target.checked)}
              className="mt-0.5 rounded border-amber-400"
            />
            <span>
              <strong className="inline-flex items-center gap-1 text-amber-900">
                <ArrowRightLeft className="w-3.5 h-3.5" aria-hidden="true" />
                Tarik otomatis siswa yang sudah aktif di tempat praktik sebelumnya
              </strong>{' '}
              (menutup penempatan lama menjadi Perubahan Penempatan dan mencegah double tempat/shift).
            </span>
          </label>
        )}

        <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={busy || isReadOnlyArchive || selectedStudents.length === 0}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg disabled:opacity-50 cursor-pointer"
          >
            {busy ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Building2 className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            {busy ? 'Menyimpan...' : `Simpan Penempatan (${selectedStudents.length} Siswa)`}
          </button>
        </div>
      </form>
    </Modal>
  );
};
