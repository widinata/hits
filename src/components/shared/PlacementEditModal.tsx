import React, { useEffect, useMemo, useState } from 'react';
import { useAppStore } from '../../context/AppStore';
import type { PlacementStatus, StudentPlacement } from '../../domain/types';
import { Modal } from './Modal';
import type { FeedbackBanner } from './ToastBanner';

export const PlacementEditModal: React.FC<{
  open: boolean;
  onClose: () => void;
  initialPlacement?: StudentPlacement | null;
  defaultStudentId?: string;
  onFeedback: (fb: FeedbackBanner) => void;
  lockLocation?: boolean;
}> = ({
  open,
  onClose,
  initialPlacement,
  defaultStudentId,
  onFeedback,
  lockLocation = false,
}) => {
  const { db, today, savePlacement } = useAppStore();

  const [studentId, setStudentId] = useState(
    initialPlacement?.studentId || defaultStudentId || db.students[0]?.id || ''
  );
  const [locationId, setLocationId] = useState(
    initialPlacement?.locationId || db.practiceLocations[0]?.id || ''
  );
  const [adminId, setAdminId] = useState(
    initialPlacement?.practiceAdminId || db.practiceAdmins[0]?.id || ''
  );
  const [teacherId, setTeacherId] = useState(
    initialPlacement?.teacherId || db.teachers[0]?.id || ''
  );
  const [shiftName, setShiftName] = useState(
    initialPlacement?.shiftName || 'Shift 1 (Morning)'
  );
  const [checkInStart, setCheckInStart] = useState(
    initialPlacement?.checkInStart || '07:00'
  );
  const [checkOutEnd, setCheckOutEnd] = useState(
    initialPlacement?.checkOutEnd || '15:00'
  );
  const [status, setStatus] = useState<PlacementStatus>(
    initialPlacement?.status || 'Aktif'
  );
  const [reason, setReason] = useState('');

  useEffect(() => {
    if (!open) return;
    const stuId = initialPlacement?.studentId || defaultStudentId || db.students[0]?.id || '';
    const locId = initialPlacement?.locationId || db.practiceLocations[0]?.id || '';
    const matchingAdmin =
      db.practiceAdmins.find((a) => a.locationId === locId)?.id ||
      initialPlacement?.practiceAdminId ||
      db.practiceAdmins[0]?.id ||
      '';
    setStudentId(stuId);
    setLocationId(locId);
    setAdminId(matchingAdmin);
    setTeacherId(
      initialPlacement?.teacherId ||
        db.students.find((s) => s.id === stuId)?.teacherId ||
        db.teachers[0]?.id ||
        ''
    );
    setShiftName(initialPlacement?.shiftName || 'Shift 1 (Morning)');
    setCheckInStart(initialPlacement?.checkInStart || '07:00');
    setCheckOutEnd(initialPlacement?.checkOutEnd || '15:00');
    setStatus(initialPlacement?.status || 'Aktif');
    setReason('');
  }, [open, initialPlacement, defaultStudentId, db.students, db.practiceLocations, db.practiceAdmins, db.teachers]);

  const availableLocationShifts = useMemo(
    () => db.locationShifts.filter((s) => s.locationId === locationId),
    [db.locationShifts, locationId]
  );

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
    if (!reason.trim() || reason.trim().length < 4) {
      onFeedback({
        ok: false,
        message: 'Alasan perubahan data praktik siswa wajib diisi minimal 4 karakter.',
      });
      return;
    }
    const loc = db.practiceLocations.find((l) => l.id === locationId);
    const res = await savePlacement({
      id: initialPlacement?.id,
      studentId,
      locationId,
      practiceAdminId: adminId,
      teacherId,
      startDate: initialPlacement?.startDate || today,
      endDate: initialPlacement?.endDate || '2027-02-28',
      shiftName,
      checkInStart,
      checkOutEnd,
      radiusMeters: loc?.radiusMeters ?? initialPlacement?.radiusMeters ?? 150,
      status,
      reason: reason.trim(),
    });
    onFeedback({ ok: res.ok, message: res.message });
    if (res.ok) onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={initialPlacement ? 'Ubah Data Praktik (Tempat & Shift)' : 'Terbitkan Penempatan Baru'}
      subtitle="Setiap perubahan tempat praktik atau shift siswa dicatat sebagai histori yang ditandai di Audit Trail."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="pm-stu" className="block text-xs font-semibold text-slate-700 mb-1">
              Siswa HITS
            </label>
            <select
              id="pm-stu"
              value={studentId}
              disabled={Boolean(initialPlacement)}
              onChange={(e) => setStudentId(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white disabled:bg-slate-100"
            >
              {db.students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.className})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="pm-loc" className="block text-xs font-semibold text-slate-700 mb-1">
              Tempat Praktik
            </label>
            <select
              id="pm-loc"
              value={locationId}
              disabled={lockLocation}
              onChange={(e) => handleLocationChange(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white disabled:bg-slate-100"
            >
              {db.practiceLocations.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="pm-adm" className="block text-xs font-semibold text-slate-700 mb-1">
              Mentor / Admin Tempat Praktik
            </label>
            <select
              id="pm-adm"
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
          <div>
            <label htmlFor="pm-tch" className="block text-xs font-semibold text-slate-700 mb-1">
              Guru Pembimbing
            </label>
            <select
              id="pm-tch"
              value={teacherId}
              onChange={(e) => setTeacherId(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
            >
              {db.teachers.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <div className="sm:col-span-2">
            <label htmlFor="pm-shift" className="block text-xs font-semibold text-slate-700 mb-1">
              Shift Praktik Lokasi
            </label>
            {availableLocationShifts.length > 0 ? (
              <select
                id="pm-shift"
                value={shiftName}
                onChange={(e) => handleShiftSelect(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
              >
                {availableLocationShifts.map((sh) => (
                  <option key={sh.id} value={sh.shiftName}>
                    {sh.shiftName} ({sh.startTime}–{sh.endTime})
                  </option>
                ))}
                {!availableLocationShifts.some((sh) => sh.shiftName === shiftName) && (
                  <option value={shiftName}>{shiftName}</option>
                )}
              </select>
            ) : (
              <input
                id="pm-shift"
                type="text"
                value={shiftName}
                onChange={(e) => setShiftName(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
            )}
          </div>
          <div>
            <label htmlFor="pm-in" className="block text-xs font-semibold text-slate-700 mb-1">
              Jam Masuk
            </label>
            <input
              id="pm-in"
              type="time"
              value={checkInStart}
              onChange={(e) => setCheckInStart(e.target.value)}
              className="w-full px-2.5 py-2 text-xs font-mono border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label htmlFor="pm-out" className="block text-xs font-semibold text-slate-700 mb-1">
              Jam Pulang
            </label>
            <input
              id="pm-out"
              type="time"
              value={checkOutEnd}
              onChange={(e) => setCheckOutEnd(e.target.value)}
              className="w-full px-2.5 py-2 text-xs font-mono border border-slate-300 rounded-lg"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label htmlFor="pm-status" className="block text-xs font-semibold text-slate-700 mb-1">
              Status Penempatan
            </label>
            <select
              id="pm-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as PlacementStatus)}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
            >
              <option value="Aktif">Aktif</option>
              <option value="Perubahan Penempatan">Perubahan Penempatan</option>
              <option value="Selesai">Selesai</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="pm-reason" className="block text-xs font-semibold text-slate-700 mb-1">
              Alasan Perubahan (Tercatat &amp; Ditandai di Histori)
            </label>
            <input
              id="pm-reason"
              type="text"
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Contoh: Rotasi departemen ke Padma Legian / Tukar ke Shift 2"
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
            />
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-700 border border-slate-300 rounded-lg"
          >
            Batal
          </button>
          <button
            type="submit"
            className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg"
          >
            Simpan &amp; Catat Histori
          </button>
        </div>
      </form>
    </Modal>
  );
};
