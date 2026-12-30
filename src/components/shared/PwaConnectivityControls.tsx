import React, { useState } from 'react';
import { Download, RefreshCw, Smartphone, WifiOff } from 'lucide-react';
import { useAppStore } from '../../context/AppStore';
import { usePWAInstall } from '../../hooks/usePWAInstall';

export const PWAInstallButton: React.FC<{
  variant?: 'light' | 'dark' | 'compact' | 'icon';
}> = ({ variant = 'light' }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = () => {
    if (isInstallable) {
      void install();
      return;
    }
    setShowGuide(true);
  };

  const buttonLabel = isIOS ? 'Pasang di iPhone/iPad' : 'Pasang Aplikasi (PWA)';
  const buttonClass =
    variant === 'icon'
      ? 'w-10 h-10 mx-auto rounded-xl flex items-center justify-center border border-[#C99A3B]/60 bg-[#182E4B] hover:bg-[#1F3A5E] text-[#F5DC93] transition-colors cursor-pointer'
      : variant === 'dark'
      ? 'w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold bg-[#C99A3B] text-[#112238] hover:bg-[#E6C77A] transition-colors min-h-[38px] cursor-pointer shadow-xs'
      : variant === 'compact'
      ? 'inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#112238] text-[#F5DC93] hover:bg-[#1C3557] border border-[#C99A3B]/40 transition-colors cursor-pointer whitespace-nowrap shadow-xs'
      : 'inline-flex items-center justify-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#112238] text-[#F5DC93] hover:bg-[#1C3557] transition-colors cursor-pointer whitespace-nowrap';

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        title={buttonLabel}
        aria-label={buttonLabel}
        className={buttonClass}
      >
        <img
          src="/pwa-192x192.png"
          alt=""
          aria-hidden="true"
          className={
            variant === 'icon'
              ? 'w-6 h-6 rounded-md object-cover'
              : 'w-4 h-4 rounded object-cover shrink-0 ring-1 ring-white/25'
          }
        />
        {variant !== 'icon' && (
          <>
            {isIOS ? (
              <Smartphone className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            )}
            <span>{buttonLabel}</span>
          </>
        )}
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Panduan Pasang Aplikasi SimaPraktik HITS"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowGuide(false);
          }}
        >
          <div className="w-full max-w-md rounded-2xl bg-white border border-[#E7E0D3] p-6 shadow-2xl space-y-4 text-slate-800">
            <div className="flex items-center gap-3.5 pb-3 border-b border-[#E7E0D3]">
              <img
                src="/pwa-192x192.png"
                alt="Ikon Aplikasi SimaPraktik HITS"
                className="w-14 h-14 rounded-2xl object-cover shadow-md border border-[#C99A3B]/40 shrink-0"
              />
              <div className="min-w-0">
                <h3 className="text-base font-bold text-[#112238] leading-tight">
                  Pasang Aplikasi SimaPraktik HITS
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  Akses lebih cepat dari layar utama HP/laptop &amp; mendukung mode offline area sinyal lemah.
                </p>
              </div>
            </div>

            {isIOS ? (
              <div className="rounded-xl bg-[#FAF8F4] border border-[#E7E0D3] p-3.5 space-y-2">
                <p className="text-xs font-bold text-[#112238]">
                  Cara Pasang di iPhone / iPad (Safari):
                </p>
                <ol className="text-xs text-slate-700 space-y-1.5 list-decimal pl-4 leading-relaxed">
                  <li>
                    Ketuk ikon <strong>Bagikan (Share)</strong> pada bilah Safari.
                  </li>
                  <li>
                    Gulir ke bawah lalu pilih{' '}
                    <strong>Tambahkan ke Layar Utama (Add to Home Screen)</strong>.
                  </li>
                  <li>
                    Ketuk <strong>Tambah</strong>. Ikon <strong>HITS</strong> akan muncul di layar utama Anda.
                  </li>
                </ol>
              </div>
            ) : (
              <div className="space-y-2.5 text-xs text-slate-700">
                <div className="rounded-xl bg-[#FAF8F4] border border-[#E7E0D3] p-3 space-y-1">
                  <p className="font-bold text-[#112238]">Android (Google Chrome / Edge)</p>
                  <p className="leading-relaxed">
                    Ketuk menu <strong>⋮</strong> di pojok kanan atas browser, lalu pilih{' '}
                    <strong>Pasang aplikasi</strong> atau <strong>Tambahkan ke layar utama</strong>.
                  </p>
                </div>
                <div className="rounded-xl bg-[#FAF8F4] border border-[#E7E0D3] p-3 space-y-1">
                  <p className="font-bold text-[#112238]">Laptop / PC (Chrome / Edge)</p>
                  <p className="leading-relaxed">
                    Klik ikon <strong>Instal (⊕ / komputer dengan panah)</strong> di sisi kanan bilah
                    alamat browser, atau buka menu <strong>⋮ → Cast, save, and share → Install app</strong>.
                  </p>
                </div>
                <div className="rounded-xl bg-[#FAF8F4] border border-[#E7E0D3] p-3 space-y-1">
                  <p className="font-bold text-[#112238]">iPhone / iPad (Safari)</p>
                  <p className="leading-relaxed">
                    Ketuk ikon <strong>Bagikan (Share)</strong> lalu pilih{' '}
                    <strong>Tambahkan ke Layar Utama</strong>.
                  </p>
                </div>
              </div>
            )}

            <p className="text-[11px] text-slate-500 leading-relaxed">
              Catatan: Tombol instal otomatis satu klik akan muncul jika aplikasi dibuka langsung
              melalui alamat resmi (bukan di dalam jendela pratinjau/iframe) pada browser yang
              mendukung PWA.
            </p>

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full py-2.5 rounded-xl bg-[#112238] text-[#F5DC93] text-xs font-semibold hover:bg-[#1C3557] transition-colors cursor-pointer"
            >
              Mengerti
            </button>
          </div>
        </div>
      )}
    </>
  );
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
