import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, HelpCircle, Loader2, Trash2 } from 'lucide-react';
import { Modal } from './Modal';

export type ConfirmTone = 'danger' | 'warning' | 'success' | 'primary';

export interface ConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: ConfirmTone;
  withReason?: boolean;
  reasonRequired?: boolean;
  reasonLabel?: string;
  reasonPlaceholder?: string;
  defaultReason?: string;
  onConfirm: (reason?: string) => Promise<void> | void;
}

const CONFIRM_BTN_STYLE: Record<ConfirmTone, string> = {
  danger: 'bg-red-700 hover:bg-red-800 text-white',
  warning: 'bg-amber-600 hover:bg-amber-700 text-white',
  success: 'bg-emerald-700 hover:bg-emerald-800 text-white',
  primary: 'bg-blue-700 hover:bg-blue-800 text-white',
};

const ICON_BG_STYLE: Record<ConfirmTone, string> = {
  danger: 'bg-red-100 text-red-700 border-red-200',
  warning: 'bg-amber-100 text-amber-700 border-amber-200',
  success: 'bg-emerald-100 text-emerald-700 border-emerald-200',
  primary: 'bg-blue-100 text-blue-700 border-blue-200',
};

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  open,
  onClose,
  title,
  message,
  confirmLabel = 'Ya, Lanjutkan',
  cancelLabel = 'Batal',
  tone = 'danger',
  withReason = false,
  reasonRequired = false,
  reasonLabel = 'Alasan / Keterangan',
  reasonPlaceholder = 'Tulis alasan singkat tindakan ini...',
  defaultReason = '',
  onConfirm,
}) => {
  const [reason, setReason] = useState(defaultReason);
  const [busy, setBusy] = useState(false);
  const prevOpenRef = useRef(false);

  useEffect(() => {
    const justOpened = open && !prevOpenRef.current;
    prevOpenRef.current = open;
    if (justOpened) {
      setReason(defaultReason);
      setBusy(false);
    }
  }, [open, defaultReason]);

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (withReason && reasonRequired && !reason.trim()) return;
    setBusy(true);
    try {
      await onConfirm(withReason ? reason.trim() : undefined);
      onClose();
    } finally {
      setBusy(false);
    }
  };

  const Icon =
    tone === 'danger' ? Trash2 : tone === 'warning' ? AlertTriangle : tone === 'success' ? CheckCircle2 : HelpCircle;

  return (
    <Modal open={open} onClose={onClose} title={title} maxWidth="max-w-md">
      <form onSubmit={handleConfirm} className="space-y-4">
        <div className="flex items-start gap-3">
          <div
            className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${ICON_BG_STYLE[tone]}`}
          >
            <Icon className="w-5 h-5" aria-hidden="true" />
          </div>
          <p className="text-xs sm:text-sm text-slate-700 leading-relaxed pt-0.5">{message}</p>
        </div>

        {withReason && (
          <div>
            <label htmlFor="confirm-reason-input" className="block text-xs font-semibold text-slate-700 mb-1">
              {reasonLabel} {reasonRequired && <span className="text-red-600">*</span>}
            </label>
            <input
              id="confirm-reason-input"
              type="text"
              required={reasonRequired}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={reasonPlaceholder}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
            />
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg disabled:opacity-50"
          >
            {cancelLabel}
          </button>
          <button
            type="submit"
            disabled={busy || (withReason && reasonRequired && !reason.trim())}
            className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg disabled:opacity-50 cursor-pointer ${CONFIRM_BTN_STYLE[tone]}`}
          >
            {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
            {busy ? 'Memproses...' : confirmLabel}
          </button>
        </div>
      </form>
    </Modal>
  );
};
