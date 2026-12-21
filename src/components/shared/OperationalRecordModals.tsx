import React, { useEffect, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { useAppStore } from '../../context/AppStore';
import type {
  AttendanceRecord,
  AttendanceStatus,
  AttendanceValidation,
  DailyJournal,
  JournalReview,
} from '../../domain/types';
import { Modal } from './Modal';
import type { FeedbackBanner } from './ToastBanner';

export const AttendanceEditModal: React.FC<{
  record: AttendanceRecord | null;
  studentName: string;
  onClose: () => void;
  onFeedback: (fb: FeedbackBanner) => void;
}> = ({ record, studentName, onClose, onFeedback }) => {
  const { updateAttendanceRecord, isReadOnlyArchive } = useAppStore();
  const [date, setDate] = useState('');
  const [shiftName, setShiftName] = useState('');
  const [taskRole, setTaskRole] = useState('');
  const [checkInTime, setCheckInTime] = useState('');
  const [checkOutTime, setCheckOutTime] = useState('');
  const [attendanceStatus, setAttendanceStatus] = useState<AttendanceStatus>('Hadir');
  const [validationStatus, setValidationStatus] =
    useState<AttendanceRecord['validationStatus']>('Valid');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const initKeyRef = useRef<string | null>(null);

  useEffect(() => {
    if (!record) {
      initKeyRef.current = null;
      return;
    }
    if (initKeyRef.current === record.id) return;
    initKeyRef.current = record.id;
    setDate(record.date);
    setShiftName(record.shiftName);
    setTaskRole(record.taskRole);
    setCheckInTime(record.checkInTime ?? '');
    setCheckOutTime(record.checkOutTime ?? '');
    setAttendanceStatus(record.attendanceStatus);
    setValidationStatus(record.validationStatus);
    setReason('');
    setSubmitting(false);
  }, [record]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!record || submitting) return;
    setSubmitting(true);
    try {
      const res = await updateAttendanceRecord({
        attendanceId: record.id,
        date,
        shiftName,
        taskRole,
        checkInTime: checkInTime.trim() || null,
        checkOutTime: checkOutTime.trim() || null,
        attendanceStatus,
        validationStatus,
        reason: reason.trim(),
      });
      onFeedback({ ok: res.ok, message: res.message });
      if (res.ok) onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={Boolean(record)}
      onClose={onClose}
      title={`Edit Data Absensi (${studentName})`}
      subtitle="Perubahan tercatat otomatis ke Audit Trail bertanda."
    >
      <form onSubmit={handleSubmit} className="space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="att-ed-date" className="block text-xs font-semibold text-slate-700 mb-1">
              Tanggal
            </label>
            <input
              id="att-ed-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label htmlFor="att-ed-shift" className="block text-xs font-semibold text-slate-700 mb-1">
              Nama Shift
            </label>
            <input
              id="att-ed-shift"
              type="text"
              value={shiftName}
              onChange={(e) => setShiftName(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
            />
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label htmlFor="att-ed-in" className="block text-xs font-semibold text-slate-700 mb-1">
              Jam Masuk
            </label>
            <input
              id="att-ed-in"
              type="text"
              placeholder="07:00"
              value={checkInTime}
              onChange={(e) => setCheckInTime(e.target.value)}
              className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label htmlFor="att-ed-out" className="block text-xs font-semibold text-slate-700 mb-1">
              Jam Pulang
            </label>
            <input
              id="att-ed-out"
              type="text"
              placeholder="15:00"
              value={checkOutTime}
              onChange={(e) => setCheckOutTime(e.target.value)}
              className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label htmlFor="att-ed-role" className="block text-xs font-semibold text-slate-700 mb-1">
              Peran Tugas
            </label>
            <input
              id="att-ed-role"
              type="text"
              value={taskRole}
              onChange={(e) => setTaskRole(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
            />
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="att-ed-st" className="block text-xs font-semibold text-slate-700 mb-1">
              Status Kehadiran
            </label>
            <select
              id="att-ed-st"
              value={attendanceStatus}
              onChange={(e) => setAttendanceStatus(e.target.value as AttendanceStatus)}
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
            <label htmlFor="att-ed-val" className="block text-xs font-semibold text-slate-700 mb-1">
              Status Validasi
            </label>
            <select
              id="att-ed-val"
              value={validationStatus}
              onChange={(e) =>
                setValidationStatus(e.target.value as AttendanceRecord['validationStatus'])
              }
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
            >
              <option value="Valid">Valid</option>
              <option value="Menunggu validasi">Menunggu validasi</option>
              <option value="Menunggu tindak lanjut guru">Menunggu tindak lanjut guru</option>
              <option value="Absen diperbaiki">Absen diperbaiki</option>
              <option value="Absen dikoreksi oleh admin">Absen dikoreksi oleh admin</option>
              <option value="Ditolak">Ditolak</option>
            </select>
          </div>
        </div>
        <div>
          <label htmlFor="att-ed-reason" className="block text-xs font-semibold text-slate-700 mb-1">
            Alasan Perubahan
          </label>
          <input
            id="att-ed-reason"
            type="text"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Mis. Penyesuaian jam lembur atau koreksi data lapangan"
            className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
          />
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 text-xs font-semibold text-slate-700 border border-slate-300 rounded-lg"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={isReadOnlyArchive || submitting}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg disabled:opacity-50 cursor-pointer"
          >
            {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
            {submitting ? 'Menyimpan...' : 'Simpan Perubahan'}
          </button>
        </div>
      </form>
    </Modal>
  );
};

export const JournalAdminEditModal: React.FC<{
  journal: DailyJournal | null;
  studentName: string;
  onClose: () => void;
  onFeedback: (fb: FeedbackBanner) => void;
}> = ({ journal, studentName, onClose, onFeedback }) => {
  const { updateDailyJournalRecord, isReadOnlyArchive } = useAppStore();
  const [date, setDate] = useState('');
  const [competency, setCompetency] = useState('');
  const [activities, setActivities] = useState('');
  const [outcomes, setOutcomes] = useState('');
  const [evidenceUrl, setEvidenceUrl] = useState('');
  const [status, setStatus] = useState<DailyJournal['status']>('Submitted');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const initKeyRef = useRef<string | null>(null);

  useEffect(() => {
    if (!journal) {
      initKeyRef.current = null;
      return;
    }
    if (initKeyRef.current === journal.id) return;
    initKeyRef.current = journal.id;
    setDate(journal.date);
    setCompetency(journal.competency);
    setActivities(journal.activities);
    setOutcomes(journal.outcomes);
    setEvidenceUrl(journal.evidenceUrl ?? '');
    setStatus(journal.status);
    setReason('');
    setSubmitting(false);
  }, [journal]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!journal || submitting) return;
    setSubmitting(true);
    try {
      const res = await updateDailyJournalRecord({
        journalId: journal.id,
        date,
        competency,
        activities,
        outcomes,
        obstacles: journal.obstacles,
        solutions: journal.solutions,
        reflection: journal.reflection,
        evidenceUrl: evidenceUrl.trim() || null,
        status,
        reason: reason.trim(),
      });
      onFeedback({ ok: res.ok, message: res.message });
      if (res.ok) onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={Boolean(journal)}
      onClose={onClose}
      title={`Edit Jurnal Harian (${studentName})`}
      subtitle="Perubahan isi/status jurnal oleh guru atau admin tercatat di Audit Trail."
    >
      <form onSubmit={handleSubmit} className="space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="jrn-ed-date" className="block text-xs font-semibold text-slate-700 mb-1">
              Tanggal Jurnal
            </label>
            <input
              id="jrn-ed-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label htmlFor="jrn-ed-status" className="block text-xs font-semibold text-slate-700 mb-1">
              Status Jurnal
            </label>
            <select
              id="jrn-ed-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as DailyJournal['status'])}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
            >
              <option value="Draft">Draft</option>
              <option value="Submitted">Submitted</option>
              <option value="Revision Required">Revision Required</option>
              <option value="Reviewed by Admin">Reviewed by Admin</option>
              <option value="Reviewed by Teacher">Reviewed by Teacher</option>
              <option value="Completed">Completed</option>
            </select>
          </div>
        </div>
        <div>
          <label htmlFor="jrn-ed-comp" className="block text-xs font-semibold text-slate-700 mb-1">
            Kompetensi Utama
          </label>
          <input
            id="jrn-ed-comp"
            type="text"
            value={competency}
            onChange={(e) => setCompetency(e.target.value)}
            className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
          />
        </div>
        <div>
          <label htmlFor="jrn-ed-act" className="block text-xs font-semibold text-slate-700 mb-1">
            Deskripsi Kegiatan
          </label>
          <textarea
            id="jrn-ed-act"
            rows={2}
            value={activities}
            onChange={(e) => setActivities(e.target.value)}
            className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
          />
        </div>
        <div>
          <label htmlFor="jrn-ed-out" className="block text-xs font-semibold text-slate-700 mb-1">
            Hasil Pembelajaran
          </label>
          <textarea
            id="jrn-ed-out"
            rows={2}
            value={outcomes}
            onChange={(e) => setOutcomes(e.target.value)}
            className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
          />
        </div>
        <div>
          <label htmlFor="jrn-ed-url" className="block text-xs font-semibold text-slate-700 mb-1">
            Link Bukti Foto
          </label>
          <input
            id="jrn-ed-url"
            type="url"
            value={evidenceUrl}
            onChange={(e) => setEvidenceUrl(e.target.value)}
            placeholder="https://drive.google.com/..."
            className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
          />
        </div>
        <div>
          <label htmlFor="jrn-ed-reason" className="block text-xs font-semibold text-slate-700 mb-1">
            Catatan Alasan Edit
          </label>
          <input
            id="jrn-ed-reason"
            type="text"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Mis. Perbaikan penulisan kompetensi & kelengkapan bukti"
            className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
          />
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 text-xs font-semibold text-slate-700 border border-slate-300 rounded-lg"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={isReadOnlyArchive || submitting}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg disabled:opacity-50 cursor-pointer"
          >
            {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
            {submitting ? 'Menyimpan...' : 'Simpan Perubahan Jurnal'}
          </button>
        </div>
      </form>
    </Modal>
  );
};

export const ValidationScoreEditModal: React.FC<{
  validation: AttendanceValidation | null;
  studentName: string;
  onClose: () => void;
  onFeedback: (fb: FeedbackBanner) => void;
}> = ({ validation, studentName, onClose, onFeedback }) => {
  const { updateValidationScore, isReadOnlyArchive } = useAppStore();
  const [sikap, setSikap] = useState(4);
  const [disiplin, setDisiplin] = useState(4);
  const [keterampilan, setKeterampilan] = useState(4);
  const [inisiatif, setInisiatif] = useState(4);
  const [finalStatus, setFinalStatus] = useState<AttendanceStatus>('Hadir');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const initKeyRef = useRef<string | null>(null);

  useEffect(() => {
    if (!validation) {
      initKeyRef.current = null;
      return;
    }
    if (initKeyRef.current === validation.id) return;
    initKeyRef.current = validation.id;
    setSikap(validation.scores.sikap);
    setDisiplin(validation.scores.disiplin);
    setKeterampilan(validation.scores.keterampilan);
    setInisiatif(validation.scores.inisiatif);
    setFinalStatus(validation.finalAttendanceStatus);
    setNotes(validation.notes);
    setSubmitting(false);
  }, [validation]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validation || submitting) return;
    setSubmitting(true);
    try {
      const res = await updateValidationScore({
        validationId: validation.id,
        checkInVerdict: validation.checkInVerdict,
        checkOutVerdict: validation.checkOutVerdict,
        finalAttendanceStatus: finalStatus,
        activityAlignment: validation.activityAlignment,
        scores: { sikap, disiplin, keterampilan, inisiatif },
        notes,
        followUpFlag: validation.followUpFlag,
        reason: 'Edit nilai kompetensi harian',
      });
      onFeedback({ ok: res.ok, message: res.message });
      if (res.ok) onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={Boolean(validation)}
      onClose={onClose}
      title={`Edit Nilai Kompetensi (${studentName})`}
      subtitle="Skor kompetensi skala 1 sampai 5."
    >
      <form onSubmit={handleSubmit} className="space-y-3">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div>
            <label htmlFor="sc-sikap" className="block text-xs font-semibold text-slate-700 mb-1">
              Sikap
            </label>
            <input
              id="sc-sikap"
              type="number"
              min={1}
              max={5}
              value={sikap}
              onChange={(e) => setSikap(Number(e.target.value))}
              className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label htmlFor="sc-disiplin" className="block text-xs font-semibold text-slate-700 mb-1">
              Disiplin
            </label>
            <input
              id="sc-disiplin"
              type="number"
              min={1}
              max={5}
              value={disiplin}
              onChange={(e) => setDisiplin(Number(e.target.value))}
              className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label htmlFor="sc-ket" className="block text-xs font-semibold text-slate-700 mb-1">
              Keterampilan
            </label>
            <input
              id="sc-ket"
              type="number"
              min={1}
              max={5}
              value={keterampilan}
              onChange={(e) => setKeterampilan(Number(e.target.value))}
              className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label htmlFor="sc-ini" className="block text-xs font-semibold text-slate-700 mb-1">
              Inisiatif
            </label>
            <input
              id="sc-ini"
              type="number"
              min={1}
              max={5}
              value={inisiatif}
              onChange={(e) => setInisiatif(Number(e.target.value))}
              className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
            />
          </div>
        </div>
        <div>
          <label htmlFor="sc-stat" className="block text-xs font-semibold text-slate-700 mb-1">
            Status Kehadiran Final
          </label>
          <select
            id="sc-stat"
            value={finalStatus}
            onChange={(e) => setFinalStatus(e.target.value as AttendanceStatus)}
            className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
          >
            <option value="Hadir">Hadir</option>
            <option value="Terlambat">Terlambat</option>
            <option value="Izin">Izin</option>
            <option value="Sakit">Sakit</option>
            <option value="Alpa">Alpa</option>
          </select>
        </div>
        <div>
          <label htmlFor="sc-notes" className="block text-xs font-semibold text-slate-700 mb-1">
            Catatan Evaluasi
          </label>
          <textarea
            id="sc-notes"
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
          />
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 text-xs font-semibold text-slate-700 border border-slate-300 rounded-lg"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={isReadOnlyArchive || submitting}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg disabled:opacity-50 cursor-pointer"
          >
            {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
            {submitting ? 'Menyimpan...' : 'Simpan Nilai'}
          </button>
        </div>
      </form>
    </Modal>
  );
};

export const JournalReviewEditModal: React.FC<{
  review: JournalReview | null;
  studentName: string;
  onClose: () => void;
  onFeedback: (fb: FeedbackBanner) => void;
}> = ({ review, studentName, onClose, onFeedback }) => {
  const { updateJournalReview, isReadOnlyArchive } = useAppStore();
  const [starRating, setStarRating] = useState(5);
  const [starNote, setStarNote] = useState('');
  const [comment, setComment] = useState('');
  const [verdict, setVerdict] = useState<JournalReview['verdict']>('Reviewed');
  const [submitting, setSubmitting] = useState(false);
  const initKeyRef = useRef<string | null>(null);

  useEffect(() => {
    if (!review) {
      initKeyRef.current = null;
      return;
    }
    if (initKeyRef.current === review.id) return;
    initKeyRef.current = review.id;
    setStarRating(review.starRating ?? 5);
    setStarNote(review.starNote ?? '');
    setComment(review.comment);
    setVerdict(review.verdict);
    setSubmitting(false);
  }, [review]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!review || submitting) return;
    setSubmitting(true);
    try {
      const res = await updateJournalReview({
        reviewId: review.id,
        comment,
        followUpInstruction: review.followUpInstruction,
        starRating,
        starNote,
        verdict,
        reason: 'Edit review & bintang jurnal',
      });
      onFeedback({ ok: res.ok, message: res.message });
      if (res.ok) onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={Boolean(review)}
      onClose={onClose}
      title={`Edit Nilai Bintang Jurnal (${studentName})`}
      subtitle="Sesuaikan jumlah bintang (1–5) dan catatan evaluasi jurnal."
    >
      <form onSubmit={handleSubmit} className="space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="jr-star" className="block text-xs font-semibold text-slate-700 mb-1">
              Jumlah Bintang (1–5)
            </label>
            <select
              id="jr-star"
              value={starRating}
              onChange={(e) => setStarRating(Number(e.target.value))}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
            >
              {[5, 4, 3, 2, 1].map((n) => (
                <option key={n} value={n}>
                  {n} Bintang ({'★'.repeat(n)})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="jr-verdict" className="block text-xs font-semibold text-slate-700 mb-1">
              Keputusan Review
            </label>
            <select
              id="jr-verdict"
              value={verdict}
              onChange={(e) => setVerdict(e.target.value as JournalReview['verdict'])}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
            >
              <option value="Reviewed">Reviewed</option>
              <option value="Completed">Completed</option>
              <option value="Revision Required">Revision Required</option>
            </select>
          </div>
        </div>
        <div>
          <label htmlFor="jr-snote" className="block text-xs font-semibold text-slate-700 mb-1">
            Label Bintang
          </label>
          <input
            id="jr-snote"
            type="text"
            value={starNote}
            onChange={(e) => setStarNote(e.target.value)}
            placeholder="Mis. Sangat rapi dan teliti"
            className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
          />
        </div>
        <div>
          <label htmlFor="jr-comment" className="block text-xs font-semibold text-slate-700 mb-1">
            Komentar Evaluasi
          </label>
          <textarea
            id="jr-comment"
            rows={2}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
          />
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 text-xs font-semibold text-slate-700 border border-slate-300 rounded-lg"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={isReadOnlyArchive || submitting}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg disabled:opacity-50 cursor-pointer"
          >
            {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
            {submitting ? 'Menyimpan...' : 'Simpan Review Bintang'}
          </button>
        </div>
      </form>
    </Modal>
  );
};
