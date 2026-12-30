import React, { useEffect } from 'react';
import { BellRing, CheckCircle2, AlertCircle, X } from 'lucide-react';
import type { NamedSupervisorReminder } from '../../domain/rules';

export interface FeedbackBanner {
  ok: boolean;
  message: string;
  contactReminder?: NamedSupervisorReminder;
}

export const ToastBanner: React.FC<{
  feedback: FeedbackBanner | null;
  onDismiss: () => void;
  variant?: 'floating' | 'inline';
  autoDismissMs?: number;
}> = ({ feedback, onDismiss, variant = 'floating', autoDismissMs = 6000 }) => {
  const effectiveDismissMs =
    feedback?.contactReminder && autoDismissMs > 0
      ? Math.max(autoDismissMs, 14000)
      : autoDismissMs;

  useEffect(() => {
    if (!feedback || effectiveDismissMs <= 0) return;
    const timer = window.setTimeout(() => {
      onDismiss();
    }, effectiveDismissMs);
    return () => window.clearTimeout(timer);
  }, [feedback, effectiveDismissMs, onDismiss]);

  if (!feedback) return null;

  const reminder = feedback.contactReminder;

  if (variant === 'inline') {
    return (
      <div
        role="status"
        aria-live="polite"
        data-testid="toast-banner-inline"
        className={`mb-5 flex flex-col gap-2.5 px-4 py-3 rounded-lg border border-l-4 text-sm ${
          feedback.ok
            ? 'bg-emerald-50 border-emerald-200 border-l-emerald-600 text-emerald-950'
            : 'bg-[#FCF7F6] border-[#E3C9C5] border-l-[#9B3E44] text-[#4D2629]'
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            {feedback.ok ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-700 mt-0.5 shrink-0" aria-hidden="true" />
            ) : (
              <AlertCircle className="w-4 h-4 text-[#8C363C] mt-0.5 shrink-0" aria-hidden="true" />
            )}
            <span>{feedback.message}</span>
          </div>
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Tutup pemberitahuan"
            className="text-slate-500 hover:text-slate-800 p-1 rounded"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {reminder && (
          <div
            data-testid="named-supervisor-reminder"
            className="rounded-lg bg-amber-50 border border-amber-300 px-3 py-2 text-xs text-amber-950 flex items-start gap-2"
          >
            <BellRing className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-0.5">
              <p className="font-bold">Pemberitahuan Kontak Pembimbing</p>
              <p>{reminder.message}</p>
              <p className="text-[11px] font-semibold text-amber-900">
                Admin Tempat Praktik: {reminder.adminName} · Guru Pembimbing: {reminder.teacherName}
              </p>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="toast-banner-floating"
      className={`fixed top-4 right-4 z-[70] w-[calc(100vw-2rem)] max-w-md flex flex-col gap-2.5 px-4 py-3.5 rounded-xl border border-l-4 shadow-xl transition-all ${
        feedback.ok
          ? 'bg-emerald-50 border-emerald-200 border-l-emerald-600 text-emerald-950'
          : 'bg-[#FCF7F6] border-[#E3C9C5] border-l-[#9B3E44] text-[#4D2629]'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div
            className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
              feedback.ok ? 'bg-emerald-700 text-white' : 'bg-[#7A2F35] text-white'
            }`}
          >
            {feedback.ok ? (
              <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
            ) : (
              <AlertCircle className="w-4 h-4" aria-hidden="true" />
            )}
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-wider">
              {feedback.ok ? 'Konfirmasi Berhasil' : 'Proses Perlu Perhatian'}
            </p>
            <p className="text-xs sm:text-sm mt-0.5 leading-snug">{feedback.message}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Tutup pemberitahuan"
          className="text-slate-500 hover:text-slate-900 p-1 rounded shrink-0"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      {reminder && (
        <div
          data-testid="named-supervisor-reminder"
          className="rounded-lg bg-amber-50 border border-amber-300 px-3 py-2.5 text-xs text-amber-950 flex items-start gap-2"
        >
          <BellRing className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
          <div className="space-y-0.5">
            <p className="font-bold">Segera Hubungi Pembimbing Terkait</p>
            <p className="leading-snug">{reminder.message}</p>
            <p className="text-[11px] font-semibold text-amber-900">
              Admin: {reminder.adminName} · Guru: {reminder.teacherName}
            </p>
          </div>
        </div>
      )}
    </div>
  );
};

