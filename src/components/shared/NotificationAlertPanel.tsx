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
import {
  buildRoleNotificationItems,
  computeProgressCountingSummary,
} from '../../domain/rules';
import { ProgressCountingStrip } from './ProgressCountingStrip';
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

  const progressSummary = useMemo(() => {
    if (!currentUser) return null;
    return computeProgressCountingSummary({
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
      ? 'border border-[#C9A09D] animate-urgent-blink'
      : mediumCount > 0
      ? 'border-[#DFC896] ring-1 ring-[#F4EBD6]'
      : 'border-slate-200';

  const topUrgentItem = items.find((i) => i.severity === 'high') ?? null;

  return (
    <section
      aria-label="Pusat Notifikasi Browser dan Email"
      className={`bg-white border ${panelBorderClass} rounded-xl p-5 space-y-4`}
    >
      {highCount > 0 && topUrgentItem && (
        <div className="rounded-lg bg-[#5E2A30] text-[#FBF6F4] px-4 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 border border-[#7A3B42]">
          <div className="flex items-center gap-2.5 min-w-0 text-xs">
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-[#F2E2BE] text-[#4E2025] font-bold uppercase tracking-wider shrink-0">
              <span
                className="w-2 h-2 rounded-full bg-[#9E3D43] animate-urgent-badge-blink"
                aria-hidden="true"
              />
              Perlu Segera
            </span>
            <span className="font-semibold truncate text-[#FFF9F7]">
              {highCount} hal perlu penanganan segera — {topUrgentItem.title}
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {onOpenUrgentModal && (
              <button
                type="button"
                onClick={onOpenUrgentModal}
                className="px-2.5 py-1 rounded-md text-xs font-semibold bg-white/12 hover:bg-white/20 text-[#F6E8C8] border border-white/20 whitespace-nowrap cursor-pointer transition-colors"
              >
                Lihat Ringkasan
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigateTab(topUrgentItem.targetTab)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold bg-[#F2E2BE] hover:bg-[#E8D2A2] text-[#4E2025] whitespace-nowrap cursor-pointer transition-colors"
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
                  ? 'text-[#8C363C]'
                  : mediumCount > 0
                  ? 'text-[#A07224]'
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
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md font-semibold bg-[#F8ECEA] text-[#7A2F35] border border-[#DFBFBA]">
              <span
                className="w-1.5 h-1.5 rounded-full bg-[#9E3D43] animate-urgent-badge-blink"
                aria-hidden="true"
              />
              <AlertTriangle className="w-3.5 h-3.5 text-[#8C363C]" aria-hidden="true" />
              {highCount} Sangat Urgen
            </span>
          )}
          {mediumCount > 0 && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md font-semibold bg-[#FBF4E4] text-[#7A5416] border border-[#E5D0A1]">
              <AlertTriangle className="w-3.5 h-3.5 text-[#A07224]" aria-hidden="true" />
              {mediumCount} Peringatan Kuning
            </span>
          )}
          {infoCount > 0 && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md font-semibold bg-sky-50 text-sky-900 border border-sky-200">
              <Info className="w-3.5 h-3.5" aria-hidden="true" />
              {infoCount} Informasi
            </span>
          )}
        </div>
      )}

      {progressSummary && (
        <ProgressCountingStrip summary={progressSummary} role={currentUser.role} />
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
              ? 'bg-[#FCF7F6] border border-[#E3C9C5] border-l-4 border-l-[#9B3E44]'
              : isMedium
              ? 'bg-[#FCF8EE] border border-[#E6D4AA] border-l-4 border-l-[#C4963A]'
              : 'bg-sky-50/70 border border-sky-200 border-l-4 border-l-sky-500';

            const badgeClass = isHigh
              ? 'bg-[#7A2F35] text-[#FFF8F6]'
              : isMedium
              ? 'bg-[#F5E6C4] text-[#6E4D14] border border-[#E0C892]'
              : 'bg-sky-100 text-sky-900 border border-sky-200';

            const dueBadgeClass = isHigh
              ? 'bg-white text-[#7A2F35] border-[#DFBFBA]'
              : isMedium
              ? 'bg-white text-[#7A5416] border-[#E0C892]'
              : 'bg-white text-sky-800 border-sky-200';

            const ctaClass = isHigh
              ? 'bg-[#7A2F35] hover:bg-[#622429] text-white transition-colors'
              : isMedium
              ? 'bg-[#F5E6C4] hover:bg-[#EBD5A5] text-[#5E4110] border border-[#DEC48B] transition-colors'
              : 'bg-white hover:bg-sky-100 text-sky-800 border border-sky-300 transition-colors';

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
                      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[11px] font-semibold uppercase tracking-wide ${badgeClass}`}
                    >
                      {isHigh && (
                        <span
                          className="w-1.5 h-1.5 rounded-full bg-[#F2D58B] shrink-0 animate-urgent-badge-blink"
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
                    {item.ratioSummary && (
                      <span
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-mono font-bold bg-[#112238] text-[#F2D58B] tabular-nums"
                        title={`${item.ratioSummary.label}: ${item.ratioSummary.value} (${item.ratioSummary.caption})`}
                      >
                        <span>{item.ratioSummary.label}</span>
                        <span>{item.ratioSummary.value}</span>
                      </span>
                    )}
                  </div>
                  <p
                    className={`text-xs leading-relaxed ${
                      isHigh
                        ? 'text-[#4D2629]'
                        : isMedium
                        ? 'text-[#5C441A]'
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
