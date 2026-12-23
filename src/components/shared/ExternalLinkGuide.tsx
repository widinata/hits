import React from 'react';
import { CheckCircle2, ExternalLink, Info, AlertCircle } from 'lucide-react';
import { sanitizeExternalHttpUrl } from '../../domain/rules';

export const ExternalLinkGuide: React.FC<{
  url: string;
  helperText?: string;
}> = ({
  url,
  helperText = 'Pastikan izin berbagi Google Drive diset ke "Siapa saja yang memiliki tautan" (Pelihat) agar Admin & Guru dapat membuka bukti.',
}) => {
  const trimmed = url.trim();
  const check = trimmed ? sanitizeExternalHttpUrl(trimmed) : null;
  const isGoogleDrive = /^https?:\/\/(drive|docs)\.google\.com\//i.test(trimmed);

  return (
    <div className="mt-1.5 space-y-1.5">
      <p className="flex items-start gap-1.5 text-[11px] text-slate-600 leading-snug">
        <Info className="w-3.5 h-3.5 text-blue-600 shrink-0 mt-0.5" aria-hidden="true" />
        <span>{helperText}</span>
      </p>
      {check && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
          {check.valid && check.normalized ? (
            <>
              <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                {isGoogleDrive ? 'Format tautan Google Drive valid' : 'Format tautan valid (https)'}
              </span>
              <a
                href={check.normalized}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-2.5 py-1 font-semibold text-blue-800 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-md transition-colors"
              >
                <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                Tes Buka Link
              </a>
            </>
          ) : (
            <span className="inline-flex items-center gap-1 text-red-700 font-medium">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              {check.error || 'Tautan harus diawali https:// atau http://'}
            </span>
          )}
        </div>
      )}
    </div>
  );
};
