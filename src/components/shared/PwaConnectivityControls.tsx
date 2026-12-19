import React, { useState } from 'react';
import { Download, RefreshCw, Smartphone, WifiOff } from 'lucide-react';
import { useAppStore } from '../../context/AppStore';
import { usePWAInstall } from '../../hooks/usePWAInstall';

export const PWAInstallButton: React.FC<{
  variant?: 'light' | 'dark' | 'compact';
}> = ({ variant = 'light' }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className={`inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
          variant === 'dark'
            ? 'bg-[#C99A3B] text-[#112238] hover:bg-[#E6C77A] w-full min-h-[38px]'
            : variant === 'compact'
            ? 'bg-[#112238] text-[#F5DC93] hover:bg-[#1C3557]'
            : 'bg-[#112238] text-[#F5DC93] hover:bg-[#1C3557]'
        }`}
      >
        <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>Pasang Aplikasi (PWA)</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={`inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
            variant === 'dark'
              ? 'border-[#2B486E] bg-[#182E4B] text-[#F5DC93] hover:bg-[#1F3A5E] w-full min-h-[38px]'
              : 'border-[#D8CEBC] bg-white text-[#112238] hover:bg-[#FAF8F4]'
          }`}
        >
          <Smartphone className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Pasang di iPhone/iPad</span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
            role="dialog"
            aria-modal="true"
            aria-label="Panduan Pasang Aplikasi iOS"
          >
            <div className="w-full max-w-sm rounded-2xl bg-white border border-slate-200 p-6 shadow-2xl space-y-3 text-slate-800">
              <h3 className="text-base font-bold text-[#112238]">
                Pasang SimaPraktik di iPhone / iPad
              </h3>
              <ol className="text-xs text-slate-600 space-y-2 list-decimal pl-4">
                <li>
                  Ketuk ikon <strong>Bagikan (Share)</strong> pada bilah Safari.
                </li>
                <li>
                  Gulir ke bawah dan pilih <strong>Tambahkan ke Layar Utama (Add to Home Screen)</strong>.
                </li>
                <li>
                  Buka kembali dari layar utama untuk akses cepat di area hotel sinyal lemah.
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full py-2 rounded-xl bg-[#112238] text-white text-xs font-semibold hover:bg-[#1C3557]"
              >
                Mengerti
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

export const OfflineConnectivityBanner: React.FC = () => {
  const {
    isOnline,
    isUsingOfflineCache,
    offlineQueue,
    isSyncingOfflineQueue,
    syncOfflineQueueNow,
    dismissOfflineQueueItem,
  } = useAppStore();

  if (isOnline && offlineQueue.length === 0 && !isUsingOfflineCache) {
    return null;
  }

  const failedItems = offlineQueue.filter((item) => Boolean(item.lastError));

  return (
    <div
      data-testid="offline-connectivity-banner"
      className={`mb-4 rounded-xl border px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs ${
        !isOnline
          ? 'bg-amber-50 border-amber-300 text-amber-950'
          : failedItems.length > 0
          ? 'bg-rose-50 border-rose-200 text-rose-950'
          : 'bg-blue-50 border-blue-200 text-blue-950'
      }`}
    >
      <div className="flex items-start sm:items-center gap-2.5">
        {!isOnline ? (
          <WifiOff className="w-4 h-4 text-amber-700 shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
        ) : (
          <RefreshCw
            className={`w-4 h-4 text-blue-700 shrink-0 mt-0.5 sm:mt-0 ${
              isSyncingOfflineQueue ? 'animate-spin' : ''
            }`}
            aria-hidden="true"
          />
        )}
        <div>
          {!isOnline ? (
            <p className="font-semibold">
              Mode Offline Area Sinyal Lemah — Data jadwal &amp; penempatan tersimpan lokal tetap dapat dibuka.
              {offlineQueue.length > 0 &&
                ` (${offlineQueue.length} aksi masuk antrean sinkronisasi lokal)`}
            </p>
          ) : offlineQueue.length > 0 ? (
            <p className="font-semibold">
              Koneksi kembali aktif — {offlineQueue.length} data absen/jurnal offline siap disinkronkan ke server.
            </p>
          ) : (
            <p className="font-semibold">
              Menampilkan salinan data offline terbaru hingga koneksi server stabil.
            </p>
          )}
          {offlineQueue.length > 0 && (
            <div className="mt-1 space-y-1">
              <p className="text-[11px] opacity-85">
                Antrean:{' '}
                {offlineQueue
                  .slice(0, 3)
                  .map((q) => `${q.label} (${q.recordedTime})`)
                  .join(' · ')}
              </p>
              {failedItems.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center gap-2 text-[11px] text-rose-800"
                >
                  <span>
                    {item.label} ({item.recordedTime}): {item.lastError}
                  </span>
                  <button
                    type="button"
                    onClick={() => dismissOfflineQueueItem(item.id)}
                    className="underline font-semibold hover:text-rose-950 cursor-pointer"
                  >
                    Hapus dari antrean
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {isOnline && offlineQueue.length > 0 && (
        <button
          type="button"
          disabled={isSyncingOfflineQueue}
          onClick={() => void syncOfflineQueueNow()}
          className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-700 text-white font-semibold hover:bg-blue-800 disabled:opacity-60 shrink-0 cursor-pointer"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 ${isSyncingOfflineQueue ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          {isSyncingOfflineQueue
            ? 'Menyinkronkan...'
            : `Sinkronkan Antrean (${offlineQueue.length})`}
        </button>
      )}
    </div>
  );
};
