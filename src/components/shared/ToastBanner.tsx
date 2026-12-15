import React, { useEffect } from 'react';
import { CheckCircle2, AlertCircle, X } from 'lucide-react';

export interface FeedbackBanner {
  ok: boolean;
  message: string;
}

export const ToastBanner: React.FC<{
  feedback: FeedbackBanner | null;
  onDismiss: () => void;
  variant?: 'floating' | 'inline';
  autoDismissMs?: number;
}> = ({ feedback, onDismiss, variant = 'floating', autoDismissMs = 6000 }) => {
  useEffect(() => {
    if (!feedback || autoDismissMs <= 0) return;
    const timer = window.setTimeout(() => {
      onDismiss();
    }, autoDismissMs);
    return () => window.clearTimeout(timer);
  }, [feedback, autoDismissMs, onDismiss]);

  if (!feedback) return null;

  if (variant === 'inline') {
    return (
      <div
        role="status"
        aria-live="polite"
        className={`mb-5 flex items-start justify-between gap-3 px-4 py-3 rounded-lg border text-sm ${
          feedback.ok
            ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
            : 'bg-red-50 border-red-300 text-red-950'
        }`}
      >
        <div className="flex items-start gap-2.5">
          {feedback.ok ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-700 mt-0.5 shrink-0" aria-hidden="true" />
          ) : (
            <AlertCircle className="w-4 h-4 text-red-700 mt-0.5 shrink-0" aria-hidden="true" />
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
    );
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed top-4 right-4 z-[70] w-[calc(100vw-2rem)] max-w-md flex items-start justify-between gap-3 px-4 py-3.5 rounded-xl border-2 shadow-xl transition-all ${
        feedback.ok
          ? 'bg-emerald-50 border-emerald-400 text-emerald-950'
          : 'bg-red-50 border-red-400 text-red-950'
      }`}
    >
      <div className="flex items-start gap-3">
        <div
          className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
            feedback.ok ? 'bg-emerald-700 text-white' : 'bg-red-700 text-white'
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
  );
};
