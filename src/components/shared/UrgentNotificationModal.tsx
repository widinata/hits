import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, BellRing, ChevronRight, X } from 'lucide-react';
import { useAppStore } from '../../context/AppStore';
import {
  buildRoleNotificationItems,
  buildUrgentNotificationSignature,
} from '../../domain/rules';
import { StudentReadinessName } from './StudentReadinessBadge';

export interface UrgentNotificationModalProps {
  /** Whether the parent workspace allows automatic pop-up (e.g., on dashboard tab). */
  autoOpen?: boolean;
  /** Manually re-open the modal regardless of session dismissal. */
  forceOpen?: boolean;
  onCloseForce?: () => void;
  onNavigateTab: (tabId: string) => void;
}

const MAX_VISIBLE_STUDENTS = 6;

export const UrgentNotificationModal: React.FC<UrgentNotificationModalProps> = ({
  autoOpen = true,
  forceOpen = false,
  onCloseForce,
  onNavigateTab,
}) => {
  const { db, currentUser, today } = useAppStore();
  const [dismissedSig, setDismissedSig] = useState<string | null>(null);

  const urgentItems = useMemo(() => {
    if (!currentUser || currentUser.role === 'siswa') return [];
    return buildRoleNotificationItems({
      role: currentUser.role,
      userId: currentUser.id,
      today,
      data: db,
    }).filter((item) => item.severity === 'high');
  }, [currentUser, db, today]);

  const signature = useMemo(
    () => buildUrgentNotificationSignature(urgentItems),
    [urgentItems]
  );

  const storageKey = useMemo(() => {
    if (!currentUser) return null;
    return `simapraktik_urgent_alert_v1:${currentUser.role}:${currentUser.id}:${today}`;
  }, [currentUser, today]);

  useEffect(() => {
    if (!storageKey || typeof window === 'undefined') return;
    try {
      const saved = window.sessionStorage.getItem(storageKey);
      setDismissedSig(saved);
    } catch {
      setDismissedSig(null);
    }
  }, [storageKey]);

  const isAutoVisible =
    autoOpen &&
    urgentItems.length > 0 &&
    signature.length > 0 &&
    dismissedSig !== signature;
  const open = forceOpen ? urgentItems.length > 0 : isAutoVisible;

  const dismiss = () => {
    if (storageKey && signature && typeof window !== 'undefined') {
      try {
        window.sessionStorage.setItem(storageKey, signature);
      } catch {
        // Ignore storage errors in restricted iframes.
      }
    }
    setDismissedSig(signature);
    onCloseForce?.();
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') dismiss();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (!currentUser || !open || urgentItems.length === 0) return null;

  const roleLabel =
    currentUser.role === 'admin_industri'
      ? 'Admin Tempat Praktik'
      : currentUser.role === 'guru'
      ? 'Guru Pembimbing'
      : 'Super Admin';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-xs p-0 sm:p-4"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="urgent-alert-modal-heading"
    >
      <div className="w-full max-w-2xl bg-white border border-[#C9A09D] rounded-t-2xl sm:rounded-2xl shadow-2xl max-h-[90vh] flex flex-col overflow-hidden animate-urgent-blink">
        {/* Refined Urgent Header */}
        <div className="flex items-start justify-between gap-3 px-5 py-4 bg-[#5B272E] text-[#FFF9F7] border-b border-[#7B3E46]">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-white/10 border border-[#F2D58B]/30 flex items-center justify-center shrink-0">
              <BellRing className="w-5 h-5 text-[#F2D58B] animate-urgent-badge-blink" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-[#F2E2BE] text-[#4E2025] text-[10px] font-bold uppercase tracking-wider">
                  <span
                    className="w-1.5 h-1.5 rounded-full bg-[#9E3D43] animate-urgent-badge-blink"
                    aria-hidden="true"
                  />
                  Perlu Segera
                </span>
                <span className="text-[11px] font-medium text-[#EAD4D2]">{roleLabel}</span>
              </div>
              <h2
                id="urgent-alert-modal-heading"
                className="text-base sm:text-lg font-bold leading-snug text-white"
              >
                {urgentItems.length} Hal Membutuhkan Penanganan Segera
              </h2>
              <p className="text-xs text-[#EBD6D4] mt-0.5">
                Mohon segera periksa permintaan koreksi, izin/sakit, dan peringatan mendesak berikut.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={dismiss}
            aria-label="Tutup pop-up peringatan urgen"
            className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-[#EAD4D2] hover:text-white hover:bg-white/12 transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Urgent Items List */}
        <div className="p-5 overflow-y-auto space-y-3 bg-[#FBF7F5]">
          {urgentItems.map((item, idx) => {
            const students = item.highlightedStudents ?? [];
            const visibleStudents = students.slice(0, MAX_VISIBLE_STUDENTS);
            const remainingCount = students.length - visibleStudents.length;

            return (
              <div
                key={item.id}
                className="rounded-xl bg-white border border-[#E4CECA] border-l-4 border-l-[#9B3E44] p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3 shadow-xs"
              >
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#F7EAE8] text-[#7A2F35] border border-[#DFBFBA] text-[10px] font-bold uppercase tracking-wide">
                      <AlertTriangle className="w-3 h-3 text-[#8C363C]" aria-hidden="true" />
                      Urgen #{idx + 1}
                    </span>
                    <span className="font-bold text-slate-900">{item.title}</span>
                    {item.dueBadge && (
                      <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-[#FCF7F6] text-[#7A2F35] border border-[#E2C6C2]">
                        {item.dueBadge}
                      </span>
                    )}
                    {item.ratioSummary && (
                      <span
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-mono font-bold bg-[#112238] text-[#F2D58B] tabular-nums"
                        title={`${item.ratioSummary.label}: ${item.ratioSummary.value} (${item.ratioSummary.caption})`}
                      >
                        <span>{item.ratioSummary.label}</span>
                        <span>{item.ratioSummary.value}</span>
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-700 leading-relaxed">{item.detail}</p>
                  {visibleStudents.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      {visibleStudents.map((stu) => (
                        <StudentReadinessName
                          key={`modal-${item.id}-${stu.studentId}`}
                          name={stu.name}
                          status={stu.status}
                          detail={stu.detail}
                          showStatusLabel={false}
                          compact
                        />
                      ))}
                      {remainingCount > 0 && (
                        <span className="text-[11px] font-semibold text-slate-700 px-1.5 py-0.5">
                          +{remainingCount} siswa lainnya
                        </span>
                      )}
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    dismiss();
                    onNavigateTab(item.targetTab);
                  }}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#7A2F35] hover:bg-[#622429] text-white whitespace-nowrap shrink-0 self-start sm:self-center cursor-pointer min-h-[38px] transition-colors"
                >
                  Tindak Lanjuti
                  <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            );
          })}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 bg-white border-t border-slate-200 flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-2.5">
          <p className="text-[11px] text-slate-600">
            Pop-up akan muncul kembali bila ada pengajuan baru atau pada sesi login berikutnya.
          </p>
          <div className="flex items-center justify-end gap-2 shrink-0">
            <button
              type="button"
              onClick={dismiss}
              className="px-4 py-2 text-xs font-semibold text-slate-700 border border-slate-300 bg-white hover:bg-slate-50 rounded-lg cursor-pointer min-h-[38px]"
            >
              Tutup Sementara
            </button>
            <button
              type="button"
              onClick={() => {
                const first = urgentItems[0];
                dismiss();
                if (first) onNavigateTab(first.targetTab);
              }}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#7A2F35] hover:bg-[#622429] rounded-lg cursor-pointer min-h-[38px] inline-flex items-center gap-1.5 transition-colors"
            >
              Tangani yang Teratas
              <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
