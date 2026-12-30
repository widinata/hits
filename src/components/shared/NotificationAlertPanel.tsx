import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  ChevronRight,
  Info,
  Mail,
} from 'lucide-react';
import { useAppStore } from '../../context/AppStore';
import { buildRoleNotificationItems } from '../../domain/rules';
import { StudentReadinessName } from './StudentReadinessBadge';
import type { FeedbackBanner } from './ToastBanner';

interface NotificationAlertPanelProps {
  onNavigateTab: (tabId: string) => void;
  onFeedback: (fb: FeedbackBanner) => void;
  onOpenUrgentModal?: () => void;
}

const MAX_VISIBLE_STUDENTS = 8;

export const NotificationAlertPanel: React.FC<NotificationAlertPanelProps> = ({
  onNavigateTab,
  onFeedback,
  onOpenUrgentModal,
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

  const highCount = items.filter((i) => i.severity === 'high').length;
  const mediumCount = items.filter((i) => i.severity === 'medium').length;
  const infoCount = items.filter((i) => i.severity === 'info').length;

  const subject = `Ringkasan Notifikasi SimaPraktik HITS — ${today}`;
  const summaryLines = items.map(
    (item) => `[${item.severity.toUpperCase()}] ${item.title}: ${item.detail}`
  );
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
          ? items
              .slice(0, 2)
              .map((i) => `• ${i.title}`)
              .join('\n')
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

  const panelBorderClass =
    highCount > 0
      ? 'border-2 border-red-500 animate-urgent-blink'
      : mediumCount > 0
      ? 'border-amber-300 ring-1 ring-amber-100'
      : 'border-slate-200';

  const topUrgentItem = items.find((i) => i.severity === 'high') ?? null;

  return (
    <section
      aria-label="Pusat Notifikasi Browser dan Email"
      className={`bg-white border ${panelBorderClass} rounded-xl p-5 space-y-4`}
    >
      {highCount > 0 && topUrgentItem && (
        <div className="rounded-lg bg-red-700 text-white px-4 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 border border-red-800">
          <div className="flex items-center gap-2.5 min-w-0 text-xs">
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-amber-300 text-red-950 font-extrabold uppercase tracking-wider shrink-0 animate-urgent-badge-blink">
              <span className="w-2 h-2 rounded-full bg-red-700" aria-hidden="true" />
              Perlu Segera
            </span>
            <span className="font-bold truncate">
              {highCount} hal sangat urgen — {topUrgentItem.title}
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {onOpenUrgentModal && (
              <button
                type="button"
                onClick={onOpenUrgentModal}
                className="px-2.5 py-1 rounded-md text-xs font-bold bg-amber-300 hover:bg-amber-200 text-red-950 whitespace-nowrap cursor-pointer"
              >
                Buka Pop-Up Urgen
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigateTab(topUrgentItem.targetTab)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-bold bg-white hover:bg-red-50 text-red-800 whitespace-nowrap cursor-pointer"
            >
              Tangani
              <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Bell
              className={`w-4 h-4 ${
                highCount > 0
                  ? 'text-red-600'
                  : mediumCount > 0
                  ? 'text-amber-600'
                  : 'text-blue-700'
              }`}
              aria-hidden="true"
            />
            <h2 className="text-base font-semibold text-slate-900">
              Pusat Notifikasi &amp; Peringatan
            </h2>
          </div>
          <p className="text-xs text-slate-600 mt-0.5">
            Pengingat jurnal, validasi, penilaian, dan kesiapan siswa via browser &amp; email (
            <span className="font-mono">{currentUser.email}</span>).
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

      {items.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {highCount > 0 && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md font-bold bg-red-700 text-white animate-urgent-badge-blink">
              <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
              {highCount} Sangat Urgen
            </span>
          )}
          {mediumCount > 0 && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md font-bold bg-amber-400 text-amber-950 border border-amber-500">
              <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
              {mediumCount} Peringatan Kuning
            </span>
          )}
          {infoCount > 0 && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md font-semibold bg-sky-100 text-sky-900 border border-sky-200">
              <Info className="w-3.5 h-3.5" aria-hidden="true" />
              {infoCount} Informasi
            </span>
          )}
        </div>
      )}

      {items.length === 0 ? (
        <div className="flex items-center gap-2 text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3.5 py-2.5">
          <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Tidak ada pengingat mendesak hari ini. Semua tugas terpantau rapi.</span>
        </div>
      ) : (
        <div className="space-y-2.5">
          {items.map((item) => {
            const isHigh = item.severity === 'high';
            const isMedium = item.severity === 'medium';

            const cardClass = isHigh
              ? 'bg-red-50 border-2 border-red-400 border-l-4 border-l-red-600 animate-urgent-blink'
              : isMedium
              ? 'bg-amber-50 border border-amber-400 border-l-4 border-l-amber-500'
              : 'bg-sky-50/70 border border-sky-200 border-l-4 border-l-sky-500';

            const badgeClass = isHigh
              ? 'bg-red-700 text-white animate-urgent-badge-blink'
              : isMedium
              ? 'bg-amber-400 text-amber-950'
              : 'bg-sky-100 text-sky-900 border border-sky-200';

            const dueBadgeClass = isHigh
              ? 'bg-white text-red-800 border-red-300'
              : isMedium
              ? 'bg-white text-amber-950 border-amber-400'
              : 'bg-white text-sky-800 border-sky-200';

            const ctaClass = isHigh
              ? 'bg-red-700 hover:bg-red-800 text-white'
              : isMedium
              ? 'bg-amber-500 hover:bg-amber-600 text-amber-950'
              : 'bg-white hover:bg-sky-100 text-sky-800 border border-sky-300';

            const students = item.highlightedStudents ?? [];
            const visibleStudents = students.slice(0, MAX_VISIBLE_STUDENTS);
            const remainingCount = students.length - visibleStudents.length;

            return (
              <div
                key={item.id}
                className={`rounded-lg px-4 py-3 flex flex-col sm:flex-row sm:items-start justify-between gap-3 ${cardClass}`}
              >
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold uppercase tracking-wide ${badgeClass}`}
                    >
                      {isHigh && (
                        <span
                          className="w-1.5 h-1.5 rounded-full bg-amber-300 shrink-0"
                          aria-hidden="true"
                        />
                      )}
                      {isHigh
                        ? 'Sangat Urgen'
                        : isMedium
                        ? 'Peringatan Kuning'
                        : 'Info'}
                    </span>
                    <span className="font-bold text-slate-900">{item.title}</span>
                    {item.dueBadge && (
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold border ${dueBadgeClass}`}
                      >
                        {item.dueBadge}
                      </span>
                    )}
                  </div>
                  <p
                    className={`text-xs leading-relaxed ${
                      isHigh
                        ? 'text-red-950'
                        : isMedium
                        ? 'text-amber-950'
                        : 'text-slate-700'
                    }`}
                  >
                    {item.detail}
                  </p>
                  {visibleStudents.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      {visibleStudents.map((stu) => (
                        <StudentReadinessName
                          key={`${item.id}-${stu.studentId}`}
                          name={stu.name}
                          status={stu.status}
                          detail={stu.detail}
                          showStatusLabel={false}
                          compact
                        />
                      ))}
                      {remainingCount > 0 && (
                        <span className="text-[11px] font-semibold text-slate-700 px-1.5 py-0.5">
                          +{remainingCount} siswa lainnya
                        </span>
                      )}
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => onNavigateTab(item.targetTab)}
                  className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 self-start sm:self-center cursor-pointer ${ctaClass}`}
                >
                  Tindak Lanjuti
                  <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
