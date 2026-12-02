import React from 'react';
import { CheckCircle2, AlertCircle, X } from 'lucide-react';

export interface FeedbackBanner {
  ok: boolean;
  message: string;
}

export const ToastBanner: React.FC<{
  feedback: FeedbackBanner | null;
  onDismiss: () => void;
}> = ({ feedback, onDismiss }) => {
  if (!feedback) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`mb-5 flex items-start justify-between gap-3 px-4 py-3 rounded-lg border text-sm ${
        feedback.ok
          ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
          : 'bg-red-50 border-red-200 text-red-900'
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
};
