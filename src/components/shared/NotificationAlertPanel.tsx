import React, { useMemo, useState } from 'react';
import { Bell, CheckCircle2, ChevronRight, Mail } from 'lucide-react';
import { useAppStore } from '../../context/AppStore';
import { buildRoleNotificationItems } from '../../domain/rules';
import type { FeedbackBanner } from './ToastBanner';

interface NotificationAlertPanelProps {
  onNavigateTab: (tabId: string) => void;
  onFeedback: (fb: FeedbackBanner) => void;
}

export const NotificationAlertPanel: React.FC<NotificationAlertPanelProps> = ({
  onNavigateTab,
  onFeedback,
}) => {
  const { db, currentUser, today, sendEmailNotificationDigest } = useAppStore();

  const [browserPerm, setBrowserPerm] = useState<string>(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      return window.Notification.permission;
    }
    return 'unsupported';
  });
  const [sendingEmail, setSendingEmail] = useState(false);

  const items = useMemo(() => {
    if (!currentUser) return [];
    return buildRoleNotificationItems({
      role: currentUser.role,
      userId: currentUser.id,
      today,
      data: db,
    });
  }, [currentUser, db, today]);

  if (!currentUser) return null;

  const subject = `Ringkasan Notifikasi SimaPraktik HITS — ${today}`;
  const summaryLines = items.map((item) => `[${item.severity.toUpperCase()}] ${item.title}: ${item.detail}`);
  const mailtoHref = `mailto:${encodeURIComponent(currentUser.email)}?subject=${encodeURIComponent(
    subject
  )}&body=${encodeURIComponent(
    `Halo ${currentUser.name},\n\nRingkasan notifikasi SimaPraktik HITS (${today}):\n\n${summaryLines
      .map((l, idx) => `${idx + 1}. ${l}`)
      .join('\n')}\n`
  )}`;

  const handleBrowserNotify = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      onFeedback({
        ok: false,
        message: 'Browser pada perangkat ini tidak mendukung Web Notification API.',
      });
      return;
    }

    try {
      const perm =
        window.Notification.permission === 'granted'
          ? 'granted'
          : await window.Notification.requestPermission();
      setBrowserPerm(perm);

      if (perm !== 'granted') {
        onFeedback({
          ok: false,
          message: 'Izin notifikasi browser belum diberikan atau diblokir oleh browser.',
        });
        return;
      }

      const headline =
        items.length > 0
          ? `${items.length} Pengingat SimaPraktik HITS`
          : 'SimaPraktik HITS — Tidak ada antrean tertunda';
      const bodyText =
        items.length > 0
          ? items.slice(0, 2).map((i) => `• ${i.title}`).join('\n')
          : 'Seluruh absensi dan jurnal hari ini sudah terpantau aman.';

      new window.Notification(headline, {
        body: bodyText,
      });

      onFeedback({
        ok: true,
        message: 'Notifikasi browser aktif dan pratinjau pengingat berhasil dikirim ke browser.',
      });
    } catch {
      onFeedback({
        ok: false,
        message: 'Gagal memicu notifikasi browser pada lingkungan pratinjau ini.',
      });
    }
  };

  const handleSendEmailDigest = async () => {
    if (items.length === 0) {
      onFeedback({
        ok: true,
        message: 'Tidak ada item tertunda untuk dikirimkan melalui email.',
      });
      return;
    }
    setSendingEmail(true);
    const res = await sendEmailNotificationDigest({
      targetEmail: currentUser.email,
      subject,
      summaryLines,
    });
    setSendingEmail(false);
    onFeedback({ ok: res.ok, message: res.message });
  };

  return (
    <section
      aria-label="Pusat Notifikasi Browser dan Email"
      className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
    >
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-blue-700" aria-hidden="true" />
            <h2 className="text-base font-semibold text-slate-900">
              Pusat Notifikasi (Browser &amp; Email)
            </h2>
          </div>
          <p className="text-xs text-slate-600 mt-0.5">
            Pengingat otomatis khusus via browser dan email resmi (<span className="font-mono">{currentUser.email}</span>) tanpa WhatsApp pihak ketiga.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void handleBrowserNotify()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-800 border border-slate-300 bg-white hover:bg-slate-50 rounded-lg whitespace-nowrap"
          >
            <Bell className="w-3.5 h-3.5" aria-hidden="true" />
            {browserPerm === 'granted' ? 'Kirim Notif Browser' : 'Aktifkan Notif Browser'}
          </button>

          <button
            type="button"
            disabled={sendingEmail || items.length === 0}
            onClick={() => void handleSendEmailDigest()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg disabled:opacity-50 whitespace-nowrap"
          >
            <Mail className="w-3.5 h-3.5" aria-hidden="true" />
            {sendingEmail ? 'Memproses...' : 'Kirim Ringkasan ke Email'}
          </button>

          {items.length > 0 && (
            <a
              href={mailtoHref}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-blue-700 border border-blue-200 hover:bg-blue-50 rounded-lg whitespace-nowrap"
            >
              Buka Draft Email
            </a>
          )}
        </div>
      </div>

      {items.length === 0 ? (
        <div className="flex items-center gap-2 text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3.5 py-2.5">
          <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Tidak ada pengingat mendesak hari ini. Semua tugas terpantau rapi.</span>
        </div>
      ) : (
        <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden">
          {items.map((item) => (
            <div
              key={item.id}
              className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-white hover:bg-slate-50"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span
                    className={`font-semibold ${
                      item.severity === 'high'
                        ? 'text-red-700'
                        : item.severity === 'medium'
                        ? 'text-amber-700'
                        : 'text-blue-700'
                    }`}
                  >
                    {item.severity === 'high'
                      ? 'Prioritas Tinggi'
                      : item.severity === 'medium'
                      ? 'Perlu Tindakan'
                      : 'Informasi'}
                  </span>
                  <span aria-hidden="true" className="text-slate-400">
                    ·
                  </span>
                  <span className="font-semibold text-slate-900">{item.title}</span>
                  {item.dueBadge && (
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                        item.severity === 'high'
                          ? 'bg-red-50 text-red-700 border-red-200'
                          : item.severity === 'medium'
                          ? 'bg-amber-50 text-amber-800 border-amber-200'
                          : 'bg-blue-50 text-blue-700 border-blue-200'
                      }`}
                    >
                      {item.dueBadge}
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-600 mt-0.5">{item.detail}</p>
              </div>
              <button
                type="button"
                onClick={() => onNavigateTab(item.targetTab)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline whitespace-nowrap shrink-0 self-start sm:self-center"
              >
                Tindak Lanjuti
                <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
};
