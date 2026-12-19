import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Link2,
  Loader2,
  MapPin,
  Sparkles,
  Star,
} from 'lucide-react';
import type { GooglePlacePhoto, GooglePlaceReview } from '../../domain/types';

export interface ResolvedGoogleMapsData {
  googlePlaceId: string | null;
  googleViewUrl: string;
  name: string | null;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  googleRating: number | null;
  googleReviewCount: number | null;
  googleReviewSummary: string | null;
  googlePhotos: GooglePlacePhoto[];
  googleReviews: GooglePlaceReview[];
  googleSyncedAt: string | null;
}

export interface ResolveGoogleMapsResult {
  ok: boolean;
  source?: 'places_api' | 'places_api_basic' | 'url_only';
  quotaExceeded?: boolean;
  warnings?: string[];
  message: string;
  data?: ResolvedGoogleMapsData;
}

interface GoogleMapsLinkImporterProps {
  initialUrl?: string;
  existingPhotos?: GooglePlacePhoto[] | null;
  existingSyncedAt?: string | null;
  onResolveUrl: (url: string) => Promise<ResolveGoogleMapsResult>;
  onApply: (data: ResolvedGoogleMapsData, meta: { source?: string; warnings?: string[]; message: string }) => void;
  disabled?: boolean;
}

export const GoogleMapsLinkImporter: React.FC<GoogleMapsLinkImporterProps> = ({
  initialUrl = '',
  existingPhotos,
  existingSyncedAt,
  onResolveUrl,
  onApply,
  disabled = false,
}) => {
  const [urlInput, setUrlInput] = useState(initialUrl);
  const [loading, setLoading] = useState(false);
  const [resultMsg, setResultMsg] = useState<{
    tone: 'success' | 'warning' | 'error';
    text: string;
    details?: string[];
  } | null>(null);
  const [previewData, setPreviewData] = useState<ResolvedGoogleMapsData | null>(null);

  const handleFetch = async () => {
    const trimmed = urlInput.trim();
    if (!trimmed) {
      setResultMsg({
        tone: 'error',
        text: 'Tempelkan satu link Google Maps tempat praktik terlebih dahulu.',
      });
      return;
    }

    setLoading(true);
    setResultMsg(null);
    try {
      const res = await onResolveUrl(trimmed);
      if (!res.ok || !res.data) {
        setResultMsg({
          tone: 'error',
          text: res.message || 'Gagal membaca data dari link Google Maps.',
        });
        return;
      }

      setPreviewData(res.data);
      onApply(res.data, {
        source: res.source,
        warnings: res.warnings,
        message: res.message,
      });

      const hasWarnings = Array.isArray(res.warnings) && res.warnings.length > 0;
      setResultMsg({
        tone: hasWarnings ? 'warning' : 'success',
        text: res.message,
        details: res.warnings,
      });
    } catch (err: any) {
      setResultMsg({
        tone: 'error',
        text: err?.message || 'Terjadi kendala saat mengambil data Google Maps.',
      });
    } finally {
      setLoading(false);
    }
  };

  const displayPhotos =
    previewData && previewData.googlePhotos.length > 0
      ? previewData.googlePhotos
      : existingPhotos ?? [];

  const syncedLabel = (() => {
    const iso = previewData?.googleSyncedAt ?? existingSyncedAt;
    if (!iso) return null;
    try {
      return new Date(iso).toLocaleString('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return iso;
    }
  })();

  return (
    <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 sm:p-4 space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-0.5">
          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
            <Sparkles className="w-4 h-4 text-amber-600 shrink-0" aria-hidden="true" />
            Isi Otomatis dari 1 Link Google Maps
          </div>
          <p className="text-[11px] text-slate-600 leading-relaxed">
            Cukup tempel satu link Google Maps (pendek <code className="bg-white px-1 rounded border border-amber-200">maps.app.goo.gl</code> atau link penuh). Sistem otomatis menarik nama, alamat, koordinat GPS, foto slide, rating, ulasan, dan ringkasan review.
          </p>
        </div>
        {syncedLabel && (
          <span className="text-[10px] font-medium text-slate-600 bg-white border border-amber-200 rounded-lg px-2 py-1 shrink-0">
            Sinkron: {syncedLabel}
          </span>
        )}
      </div>

      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1 min-w-0">
          <Link2
            className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="url"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                void handleFetch();
              }
            }}
            disabled={disabled || loading}
            placeholder="https://maps.app.goo.gl/... atau https://www.google.com/maps/place/..."
            aria-label="Link Google Maps tempat praktik"
            className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-amber-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-400 text-slate-900 placeholder:text-slate-400"
          />
        </div>
        <button
          type="button"
          onClick={() => void handleFetch()}
          disabled={disabled || loading}
          data-testid="fetch-google-maps-btn"
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors disabled:opacity-50 shrink-0 cursor-pointer"
        >
          {loading ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
              Mengambil Data...
            </>
          ) : (
            <>
              <MapPin className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
              Ambil Data Otomatis
            </>
          )}
        </button>
      </div>

      {resultMsg && (
        <div
          role="status"
          className={`rounded-lg px-3 py-2 text-[11px] flex items-start gap-2 border ${
            resultMsg.tone === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : resultMsg.tone === 'warning'
              ? 'bg-white border-amber-300 text-amber-900'
              : 'bg-rose-50 border-rose-200 text-rose-900'
          }`}
        >
          {resultMsg.tone === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
          ) : (
            <AlertTriangle
              className={`w-4 h-4 shrink-0 mt-0.5 ${
                resultMsg.tone === 'warning' ? 'text-amber-600' : 'text-rose-600'
              }`}
              aria-hidden="true"
            />
          )}
          <div className="space-y-1 min-w-0">
            <p className="font-semibold">{resultMsg.text}</p>
            {resultMsg.details && resultMsg.details.length > 0 && (
              <ul className="list-disc list-inside space-y-0.5 text-[11px] opacity-90">
                {resultMsg.details.map((w, idx) => (
                  <li key={idx}>{w}</li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {(previewData || displayPhotos.length > 0) && (
        <div className="rounded-lg bg-white border border-slate-200 p-3 space-y-2.5">
          {previewData && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-700">
              {previewData.latitude !== null && previewData.longitude !== null && (
                <span className="font-mono font-semibold text-slate-900">
                  GPS: {previewData.latitude.toFixed(6)}, {previewData.longitude.toFixed(6)}
                </span>
              )}
              {previewData.googleRating !== null && (
                <span className="inline-flex items-center gap-1 font-semibold text-amber-700">
                  <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" aria-hidden="true" />
                  {previewData.googleRating.toFixed(1)}
                  {previewData.googleReviewCount !== null && (
                    <span className="text-slate-500 font-normal">
                      ({previewData.googleReviewCount.toLocaleString('id-ID')} ulasan)
                    </span>
                  )}
                </span>
              )}
              {previewData.googleReviews.length > 0 && (
                <span className="text-slate-600">
                  {previewData.googleReviews.length} ulasan terbaru siap disimpan
                </span>
              )}
            </div>
          )}

          {displayPhotos.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-[11px] font-semibold text-slate-700">
                Foto Slide Terambil ({displayPhotos.length} foto)
              </p>
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {displayPhotos.slice(0, 6).map((ph, idx) => (
                  <div
                    key={`${ph.url}-${idx}`}
                    className="w-20 h-14 rounded-lg overflow-hidden border border-slate-200 shrink-0 bg-slate-100 relative"
                    title={ph.authorName ? `Foto oleh ${ph.authorName}` : `Foto ${idx + 1}`}
                  >
                    <img
                      src={ph.url}
                      alt={ph.authorName ? `Foto lokasi oleh ${ph.authorName}` : `Foto lokasi ${idx + 1}`}
                      className="w-full h-full object-cover"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
