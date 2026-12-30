import React, { useEffect, useState } from 'react';
import { AlertTriangle, BookOpen, Clock } from 'lucide-react';
import { Modal } from './Modal';

export interface StudentJournalReminderState {
  previousLocationJournalPending: boolean;
  previousLocationName?: string | null;
  previousLocationUnloggedDays?: number;
  overdueMissingJournal: boolean;
  canCreateNewJournal: boolean;
  attendanceLocked: boolean;
  practiceDaysCount: number;
  submittedJournalCount: number;
  lockReasons: string[];
}

export interface StudentJournalReminderModalProps {
  studentId: string;
  today: string;
  blockedByPasswordChange: boolean;
  lockState: StudentJournalReminderState | null;
  onGoToJournal: () => void;
}

function getReminderReasonKey(lockState: StudentJournalReminderState): string | null {
  if (lockState.previousLocationJournalPending) return 'transfer_pending';
  if (lockState.overdueMissingJournal || lockState.attendanceLocked) return 'overdue_locked';
  if (lockState.canCreateNewJournal) {
    return `cycle_ready_${lockState.submittedJournalCount + 1}`;
  }
  return null;
}

export const StudentJournalReminderModal: React.FC<StudentJournalReminderModalProps> = ({
  studentId,
  today,
  blockedByPasswordChange,
  lockState,
  onGoToJournal,
}) => {
  const reasonKey = lockState ? getReminderReasonKey(lockState) : null;
  const storageKey = reasonKey
    ? `simapraktik_jrn_reminder_dismissed_${studentId}_${today}_${reasonKey}`
    : null;

  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!storageKey || blockedByPasswordChange || !lockState) {
      setOpen(false);
      return;
    }
    try {
      if (window.sessionStorage.getItem(storageKey) === '1') {
        setOpen(false);
        return;
      }
    } catch {
      // sessionStorage may be unavailable in restricted contexts
    }
    setOpen(true);
  }, [storageKey, blockedByPasswordChange, lockState]);

  if (!lockState || !reasonKey || !open || blockedByPasswordChange) {
    return null;
  }

  const isUrgent =
    lockState.previousLocationJournalPending ||
    lockState.overdueMissingJournal ||
    lockState.attendanceLocked;

  const dismissForSession = () => {
    if (storageKey) {
      try {
        window.sessionStorage.setItem(storageKey, '1');
      } catch {
        // ignore storage errors
      }
    }
    setOpen(false);
  };

  const handleOpenJournal = () => {
    dismissForSession();
    onGoToJournal();
  };

  const nextCycleNumber = lockState.submittedJournalCount + 1;
  const title = lockState.previousLocationJournalPending
    ? 'Wajib Isi Jurnal Tempat Praktik Sebelumnya!'
    : isUrgent
    ? 'Peringatan Mendesak: Belum Membuat Jurnal'
    : `Pengingat: Jurnal Siklus ke-${nextCycleNumber} Siap Diisi`;

  return (
    <Modal
      open={open}
      onClose={dismissForSession}
      title={title}
      subtitle={
        isUrgent
          ? 'Absensi Anda dapat/sedang terkunci sampai jurnal wajib diselesaikan'
          : '5 hari setelah absensi pertama telah tercapai (libur tidak dihitung)'
      }
      maxWidth="max-w-lg"
    >
      <div className="space-y-4">
        <div
          className={`rounded-xl border border-l-4 p-4 flex items-start gap-3 ${
            isUrgent
              ? 'bg-[#FCF7F6] border-[#E3C9C5] border-l-[#9B3E44] text-[#4D2629]'
              : 'bg-[#FCF8EE] border-[#E6D4AA] border-l-[#C4963A] text-[#5C441A]'
          }`}
        >
          {isUrgent ? (
            <AlertTriangle
              className="w-6 h-6 text-[#8C363C] shrink-0 mt-0.5"
              aria-hidden="true"
            />
          ) : (
            <Clock
              className="w-6 h-6 text-[#A07224] shrink-0 mt-0.5"
              aria-hidden="true"
            />
          )}
          <div className="space-y-1.5 text-sm leading-relaxed">
            <div className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-bold uppercase tracking-wide bg-white/80 border border-current/20">
              {isUrgent ? 'Sangat Urgen' : 'Peringatan Kuning'}
            </div>
            {lockState.previousLocationJournalPending ? (
              <p>
                Anda tercatat memiliki{' '}
                <span className="font-bold">
                  {lockState.previousLocationUnloggedDays ?? 0} hari praktik
                </span>{' '}
                di{' '}
                <span className="font-bold">
                  {lockState.previousLocationName ?? 'tempat praktik sebelumnya'}
                </span>{' '}
                yang belum dijurnalkan. Wajib isi jurnal penutup lokasi lama terlebih
                dahulu sebelum melakukan absensi di tempat praktik baru.
              </p>
            ) : isUrgent ? (
              <p>
                {lockState.lockReasons.length > 0
                  ? lockState.lockReasons.join(' ')
                  : `Anda telah mencapai ${lockState.practiceDaysCount} hari kegiatan praktik dan belum mengisi jurnal wajib. Segera selesaikan agar absensi tidak terkunci.`}
              </p>
            ) : (
              <p>
                Anda sudah melewati{' '}
                <span className="font-bold">
                  {lockState.practiceDaysCount} hari
                </span>{' '}
                sejak absensi pertama (izin, sakit, alpa &amp; tugas luar dihitung; jadwal libur tidak dihitung). Silakan isi dan ajukan{' '}
                <span className="font-bold">
                  Jurnal Siklus ke-{nextCycleNumber} (periode 5 hari)
                </span>{' '}
                dalam batas waktu 3 hari agar absensi Anda tetap lancar dan tidak terkunci.
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-end gap-2.5 pt-1">
          <button
            type="button"
            onClick={dismissForSession}
            className="px-4 py-2.5 text-xs font-semibold text-slate-700 border border-slate-300 bg-white hover:bg-slate-50 rounded-lg cursor-pointer min-h-[42px]"
          >
            Nanti Saja
          </button>
          <button
            type="button"
            onClick={handleOpenJournal}
            className={`inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-semibold text-white rounded-lg cursor-pointer min-h-[42px] transition-colors ${
              isUrgent
                ? 'bg-[#7A2F35] hover:bg-[#622429]'
                : 'bg-[#A67827] hover:bg-[#8C641F]'
            }`}
          >
            <BookOpen className="w-4 h-4" aria-hidden="true" />
            Buat Jurnal Sekarang
          </button>
        </div>
      </div>
    </Modal>
  );
};
