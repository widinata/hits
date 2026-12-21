import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, ArrowRightLeft, Loader2 } from 'lucide-react';
import { useAppStore } from '../../context/AppStore';
import { HOSPITALITY_TASK_ROLE_PRESETS } from '../../data/seedData';
import {
  detectPlacementAndShiftConflict,
  resolveLocationAdminNames,
} from '../../domain/rules';
import type { PlacementStatus, Student, StudentPlacement } from '../../domain/types';
import { Modal } from './Modal';
import type { FeedbackBanner } from './ToastBanner';

export const PlacementEditModal: React.FC<{
  open: boolean;
  onClose: () => void;
  initialPlacement?: StudentPlacement | null;
  defaultStudentId?: string;
  studentsList?: Student[];
  defaultStatus?: PlacementStatus;
  onFeedback: (fb: FeedbackBanner) => void;
  lockLocation?: boolean;
}> = ({
  open,
  onClose,
  initialPlacement,
  defaultStudentId,
  studentsList,
  defaultStatus,
  onFeedback,
  lockLocation = false,
}) => {
  const { db, today, currentUser, isReadOnlyArchive, savePlacement } = useAppStore();

  const selectableStudents = useMemo(
    () => (studentsList && studentsList.length > 0 ? studentsList : db.students),
    [studentsList, db.students]
  );

  const [studentId, setStudentId] = useState(
    initialPlacement?.studentId || defaultStudentId || selectableStudents[0]?.id || ''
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
    initialPlacement?.status || defaultStatus || 'Aktif'
  );
  const [assignedDivision, setAssignedDivision] = useState<string>(
    initialPlacement?.assignedDivision || ''
  );
  const [pullFromPrevious, setPullFromPrevious] = useState(false);
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const initKeyRef = useRef<string | null>(null);

  useEffect(() => {
    if (!open) {
      initKeyRef.current = null;
      return;
    }
    const key = `${initialPlacement?.id ?? 'new'}|${defaultStudentId ?? ''}|${defaultStatus ?? ''}`;
    if (initKeyRef.current === key) return;
    initKeyRef.current = key;
    const stuId =
      initialPlacement?.studentId || defaultStudentId || selectableStudents[0]?.id || '';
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
    const locShifts = db.locationShifts.filter((s) => s.locationId === locId);
    setShiftName(initialPlacement?.shiftName || locShifts[0]?.shiftName || 'Shift 1 (Morning)');
    setCheckInStart(initialPlacement?.checkInStart || locShifts[0]?.startTime || '07:00');
    setCheckOutEnd(initialPlacement?.checkOutEnd || locShifts[0]?.endTime || '15:00');
    setAssignedDivision(initialPlacement?.assignedDivision || '');
    setStatus(
      initialPlacement?.status ||
        defaultStatus ||
        (currentUser?.role === 'guru' ? 'Menunggu Validasi Admin' : 'Aktif')
    );
    setPullFromPrevious(false);
    setReason('');
    setSubmitting(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialPlacement?.id, defaultStudentId, defaultStatus]);

  const availableLocationShifts = useMemo(
    () => db.locationShifts.filter((s) => s.locationId === locationId),
    [db.locationShifts, locationId]
  );

  // Detect double-location or double-shift conflict for the chosen student
  const conflict = useMemo(() => {
    if (!studentId) return null;
    const isActiveOrPending =
      status === 'Aktif' || status === 'Menunggu Validasi Admin';
    if (!isActiveOrPending) return null;
    const res = detectPlacementAndShiftConflict({
      studentId,
      targetPlacementId: initialPlacement?.id,
      targetLocationId: locationId,
      targetDate: today,
      checkInStart,
      checkOutEnd,
      placements: db.placements,
      schedules: db.schedules,
      locations: db.practiceLocations,
    });
    return res.hasConflict ? res : null;
  }, [
    studentId,
    status,
    initialPlacement?.id,
    locationId,
    today,
    checkInStart,
    checkOutEnd,
    db.placements,
    db.schedules,
    db.practiceLocations,
  ]);

  const adminIndustriCrossLocationBlocked = Boolean(
    currentUser?.role === 'admin_industri' &&
      conflict?.conflictingPlacement &&
      conflict.conflictingPlacement.locationId !== locationId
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
    if (currentUser?.role === 'guru') {
      setStatus('Menunggu Validasi Admin');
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
    if (!studentId) {
      onFeedback({ ok: false, message: 'Pilih siswa terlebih dahulu.' });
      return;
    }
    if (conflict && !pullFromPrevious) {
      onFeedback({
        ok: false,
        message:
          conflict.message ||
          'Centang opsi Tarik & Pindahkan Siswa dari tempat sebelumnya untuk mencegah double tempat atau double shift.',
      });
      return;
    }
    if (!reason.trim() || reason.trim().length < 4) {
      onFeedback({
        ok: false,
        message: 'Alasan perubahan data praktik siswa wajib diisi minimal 4 karakter.',
      });
      return;
    }
    if (submitting) return;
    const loc = db.practiceLocations.find((l) => l.id === locationId);
    setSubmitting(true);
    try {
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
        assignedDivision: assignedDivision.trim() || null,
        status,
        reason: reason.trim(),
        pullFromPrevious,
      });
      onFeedback({
        ok: res.ok,
        message: res.message,
        contactReminder: res.contactReminder,
      });
      if (res.ok) onClose();
    } finally {
      setSubmitting(false);
    }
  };

  const isIndustryAdmin = currentUser?.role === 'admin_industri';
  const selectedAdminNames = useMemo(
    () =>
      resolveLocationAdminNames({
        locationId,
        practiceAdminId: adminId,
        practiceAdmins: db.practiceAdmins,
      }),
    [locationId, adminId, db.practiceAdmins]
  );

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={
        isIndustryAdmin
          ? 'Edit Bagian / Divisi & Shift Praktik Siswa'
          : initialPlacement
          ? 'Ubah Data Praktik (Tempat & Shift)'
          : 'Tempatkan / Tarik Siswa ke Tempat Praktik'
      }
      subtitle={
        isIndustryAdmin
          ? 'Admin Tempat Praktik dapat mengubah bagian/divisi dan shift siswa di lokasi praktik Anda.'
          : currentUser?.role === 'guru'
          ? `Sistem memvalidasi agar tidak terjadi double tempat atau double shift. Penempatan dari Guru menunggu konfirmasi Admin: ${selectedAdminNames} (atau Super Admin).`
          : 'Sistem memeriksa penempatan aktif siswa untuk mencegah double tempat dan double shift.'
      }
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
              onChange={(e) => {
                setStudentId(e.target.value);
                setPullFromPrevious(false);
                const foundStu = db.students.find((s) => s.id === e.target.value);
                if (foundStu?.teacherId) setTeacherId(foundStu.teacherId);
              }}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white disabled:bg-slate-100"
            >
              {selectableStudents.length === 0 && (
                <option value="">Belum ada siswa bimbingan</option>
              )}
              {selectableStudents.map((s) => {
                const activePlc = db.placements.find(
                  (p) =>
                    p.studentId === s.id &&
                    (p.status === 'Aktif' || p.status === 'Menunggu Validasi Admin')
                );
                const activeLoc = activePlc
                  ? db.practiceLocations.find((l) => l.id === activePlc.locationId)?.name
                  : null;
                return (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.className}) —{' '}
                    {activePlc
                      ? `${activePlc.status} di ${activeLoc ?? activePlc.locationId}`
                      : 'Belum ditempatkan'}
                  </option>
                );
              })}
            </select>
          </div>
          <div>
            <label htmlFor="pm-loc" className="block text-xs font-semibold text-slate-700 mb-1">
              Tempat Praktik Tujuan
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

        {/* Conflict & Pull From Previous Warning Banner */}
        {conflict && (
          <div className="bg-amber-50 border border-amber-300 rounded-xl p-3.5 space-y-2.5">
            <div className="flex items-start gap-2.5 text-amber-950">
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-1 text-xs">
                <p className="font-bold">Pencegahan Double Tempat &amp; Double Shift</p>
                <p className="leading-relaxed">{conflict.message}</p>
              </div>
            </div>

            {adminIndustriCrossLocationBlocked ? (
              <p className="text-[11px] font-semibold text-red-700 bg-red-50 border border-red-200 rounded-lg px-2.5 py-1.5">
                Admin Tempat Praktik tidak dapat menarik siswa dari lokasi industri lain. Minta Guru Pembimbing atau Super Admin untuk menarik/memindahkan siswa ini terlebih dahulu.
              </p>
            ) : (
              <label className="flex items-start gap-2 bg-white border border-amber-200 rounded-lg px-3 py-2 text-xs text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={pullFromPrevious}
                  onChange={(e) => {
                    setPullFromPrevious(e.target.checked);
                    if (e.target.checked && !reason.trim() && conflict.conflictingPlacement) {
                      const prevLoc =
                        db.practiceLocations.find(
                          (l) => l.id === conflict.conflictingPlacement?.locationId
                        )?.name ?? 'tempat sebelumnya';
                      const nextLoc =
                        db.practiceLocations.find((l) => l.id === locationId)?.name ?? 'lokasi baru';
                      setReason(`Tarik & pindahkan siswa dari ${prevLoc} ke ${nextLoc}`);
                    }
                  }}
                  className="mt-0.5 rounded border-amber-400"
                />
                <span className="flex-1">
                  <strong className="inline-flex items-center gap-1 text-amber-900">
                    <ArrowRightLeft className="w-3.5 h-3.5" aria-hidden="true" />
                    Tarik siswa dari tempat sebelumnya
                  </strong>{' '}
                  (menonaktifkan penempatan lama menjadi <em>Perubahan Penempatan</em> dan membersihkan jadwal mendatang yang bentrok).
                </span>
              </label>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="pm-adm" className="block text-xs font-semibold text-slate-700 mb-1">
              Mentor / Admin Tempat Praktik
            </label>
            <select
              id="pm-adm"
              value={adminId}
              disabled={isIndustryAdmin}
              onChange={(e) => setAdminId(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white disabled:bg-slate-100"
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
              disabled={isIndustryAdmin}
              onChange={(e) => setTeacherId(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white disabled:bg-slate-100"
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

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="pm-div" className="block text-xs font-semibold text-slate-700 mb-1">
              Bagian / Divisi Bertugas (Opsional)
            </label>
            <input
              id="pm-div"
              type="text"
              list="pm-div-list"
              value={assignedDivision}
              onChange={(e) => setAssignedDivision(e.target.value)}
              placeholder="Mis. Front Office / Housekeeping / Kitchen"
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
            />
            <datalist id="pm-div-list">
              {HOSPITALITY_TASK_ROLE_PRESETS.map((p) => (
                <option key={p} value={p} />
              ))}
            </datalist>
          </div>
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
              <option value="Menunggu Validasi Admin">
                Menunggu Validasi Admin ({selectedAdminNames})
              </option>
              <option value="Aktif">Aktif</option>
              {!isIndustryAdmin && (
                <>
                  <option value="Perubahan Penempatan">Perubahan Penempatan</option>
                  <option value="Selesai">Selesai</option>
                </>
              )}
              <option value="Ditolak">Ditolak</option>
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="pm-reason" className="block text-xs font-semibold text-slate-700 mb-1">
            Alasan / Keterangan Penempatan
          </label>
          <input
            id="pm-reason"
            type="text"
            required
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Contoh: Penempatan PKL Gelombang 1 / Tarik ke Padma Legian"
            className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
          />
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-700 border border-slate-300 hover:bg-slate-100 rounded-lg"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={
              submitting ||
              isReadOnlyArchive ||
              selectableStudents.length === 0 ||
              adminIndustriCrossLocationBlocked ||
              Boolean(conflict && !pullFromPrevious)
            }
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg disabled:opacity-50 cursor-pointer"
          >
            {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
            {submitting
              ? 'Menyimpan...'
              : conflict && pullFromPrevious
              ? 'Tarik Siswa & Simpan Penempatan'
              : 'Simpan & Catat Histori'}
          </button>
        </div>
      </form>
    </Modal>
  );
};
