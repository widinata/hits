import React, { useState } from 'react';
import { Camera, MapPin, X } from 'lucide-react';
import { sanitizeSelfieProofDataUrl } from '../../domain/rules';

export const AttendanceSelfieProofBadge: React.FC<{
  photoProofUrl?: string | null;
  photoProofName?: string | null;
  distanceMeters?: number | null;
  studentName?: string;
  date?: string;
}> = ({ photoProofUrl, photoProofName, distanceMeters, studentName, date }) => {
  const [open, setOpen] = useState(false);
  const check = sanitizeSelfieProofDataUrl(photoProofUrl);
  const safeUrl = check.valid ? check.normalized : null;

  if (!safeUrl && !photoProofName && distanceMeters === null && distanceMeters === undefined) {
    return null;
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-1.5 mt-1">
        {typeof distanceMeters === 'number' && Number.isFinite(distanceMeters) && (
          <span className="inline-flex items-center gap-1 text-[10px] font-mono text-slate-600 bg-slate-100 border border-slate-200 rounded px-1.5 py-0.5">
            <MapPin className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
            {distanceMeters} m dari pusat
          </span>
        )}
        {safeUrl ? (
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="inline-flex items-center gap-1 text-[10px] font-semibold text-indigo-800 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded px-1.5 py-0.5 cursor-pointer"
          >
            <Camera className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
            Lihat Foto Selfie
          </button>
        ) : photoProofName ? (
          <span className="inline-flex items-center gap-1 text-[10px] font-medium text-slate-600 bg-slate-100 border border-slate-200 rounded px-1.5 py-0.5">
            <Camera className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
            {photoProofName}
          </span>
        ) : null}
      </div>

      {open && safeUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Preview Foto Selfie Absensi"
          onClick={() => setOpen(false)}
        >
          <div
            className="bg-white rounded-2xl max-w-md w-full overflow-hidden shadow-2xl border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-slate-200 bg-slate-50">
              <div className="min-w-0">
                <p className="text-xs font-bold text-slate-900 truncate">
                  Bukti Foto Selfie Absensi
                </p>
                <p className="text-[11px] text-slate-600 truncate">
                  {[studentName, date, photoProofName].filter(Boolean).join(' · ') || 'Tugas Luar / Offline'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200 hover:text-slate-900 cursor-pointer"
                aria-label="Tutup preview foto selfie"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <div className="p-4 bg-slate-100 flex flex-col items-center gap-2">
              <img
                src={safeUrl}
                alt={`Foto selfie absensi ${studentName ?? 'siswa'}`}
                className="w-full max-h-[65vh] object-contain rounded-lg border border-slate-300 bg-white"
              />
              {typeof distanceMeters === 'number' && Number.isFinite(distanceMeters) ? (
                <p className="text-xs text-slate-700 font-mono">
                  Jarak tercatat ke titik pusat tempat praktik: <strong>{distanceMeters} m</strong>
                </p>
              ) : (
                <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded px-2.5 py-1">
                  Koordinat GPS tidak tersedia saat absen (alternatif offline / GPS error)
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
