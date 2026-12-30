import React from 'react';
import {
  Briefcase,
  CalendarClock,
  CheckCircle2,
  Code2,
  History,
  IdCard,
  Info,
  Mail,
  Phone,
  School,
  Tag,
  Users,
} from 'lucide-react';
import {
  APP_CHANGELOG,
  APP_INSTITUTION,
  APP_LAST_UPDATED_LABEL,
  APP_NAME,
  APP_PROGRAM,
  APP_VERSION,
  resolveDeveloperTeamProfiles,
  type ResolvedDeveloperProfile,
} from '../../domain/appInfo';
import { Modal } from './Modal';
import { UserAvatar } from './UserAvatar';

const AboutAppBody: React.FC<{
  compact?: boolean;
  showChangelog?: boolean;
  developers?: ResolvedDeveloperProfile[];
}> = ({ compact = false, showChangelog = false, developers }) => {
  const developerList =
    developers && developers.length > 0
      ? developers
      : resolveDeveloperTeamProfiles([], [], { includePhone: false });
  return (
    <div className="space-y-5">
      {/* Summary Strip */}
      <div className="rounded-xl bg-[#112238] text-slate-100 border border-[#1E3554] p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#F2D58B]">
              <Info className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Tentang Aplikasi</span>
            </div>
            <h3 className="text-lg sm:text-xl font-bold text-white tracking-tight">
              {APP_NAME}
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed max-w-2xl">
              Sistem informasi monitoring Praktik Kerja Industri terintegrasi untuk siswa,
              admin tempat praktik, guru pembimbing, dan sekolah pada {APP_PROGRAM}{' '}
              {APP_INSTITUTION}.
            </p>
          </div>
          <div className="inline-flex items-center gap-2 self-start sm:self-center px-3 py-1.5 rounded-lg bg-[#182E4B] border border-[#C99A3B]/60 shrink-0">
            <Tag className="w-3.5 h-3.5 text-[#F2D58B]" aria-hidden="true" />
            <span className="font-mono text-sm font-bold text-[#F2D58B]">
              v{APP_VERSION}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
          <div className="rounded-lg bg-[#182E4B] border border-[#274368] px-3.5 py-2.5">
            <div className="flex items-center gap-1.5 text-slate-300">
              <Tag className="w-3.5 h-3.5 text-[#F2D58B]" aria-hidden="true" />
              <span>Versi Aplikasi</span>
            </div>
            <div className="mt-1 font-mono font-bold text-sm text-white">
              Versi {APP_VERSION}
            </div>
          </div>
          <div className="rounded-lg bg-[#182E4B] border border-[#274368] px-3.5 py-2.5">
            <div className="flex items-center gap-1.5 text-slate-300">
              <CalendarClock className="w-3.5 h-3.5 text-[#F2D58B]" aria-hidden="true" />
              <span>Tanggal Update Terakhir</span>
            </div>
            <div className="mt-1 font-semibold text-sm text-white">
              {APP_LAST_UPDATED_LABEL}
            </div>
          </div>
          <div className="rounded-lg bg-[#182E4B] border border-[#274368] px-3.5 py-2.5">
            <div className="flex items-center gap-1.5 text-slate-300">
              <School className="w-3.5 h-3.5 text-[#F2D58B]" aria-hidden="true" />
              <span>Institusi Pengelola</span>
            </div>
            <div className="mt-1 font-semibold text-sm text-white truncate">
              {APP_INSTITUTION}
            </div>
          </div>
        </div>
      </div>

      {/* Developer Team Profile */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-[#9A6B16]" aria-hidden="true" />
            <h4 className="text-sm font-bold text-[#112238]">
              Profil Tim Pengembang
            </h4>
          </div>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-mono font-semibold bg-[#FBF5E8] text-[#7A5416] border border-[#E5D0A1]">
            <Code2 className="w-3.5 h-3.5" aria-hidden="true" />
            Update Terakhir: v{APP_VERSION} · {APP_LAST_UPDATED_LABEL}
          </span>
        </div>

        <div
          className={`grid grid-cols-1 ${
            compact ? 'md:grid-cols-1' : 'md:grid-cols-3'
          } gap-3`}
        >
          {developerList.map((member) => (
            <div
              key={member.id}
              className="rounded-xl bg-[#FAF8F4] border border-[#E7E0D3] p-4 flex flex-col justify-between gap-3"
            >
              <div className="space-y-2.5">
                <div className="flex items-start gap-3">
                  <UserAvatar
                    name={member.name}
                    avatarUrl={member.avatarUrl}
                    size="lg"
                    className="ring-[#C99A3B]/60"
                  />
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="text-sm font-bold text-[#112238] leading-snug">
                      {member.name}
                    </div>
                    <div className="text-[11px] font-semibold text-[#9A6B16]">
                      {member.role}
                    </div>
                    {member.department && (
                      <div className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-700 pt-0.5">
                        <Briefcase className="w-3 h-3 text-[#9A6B16] shrink-0" aria-hidden="true" />
                        <span className="truncate">{member.department}</span>
                      </div>
                    )}
                  </div>
                </div>

                {(member.nip || member.phone) && (
                  <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-slate-600 bg-white border border-[#E7E0D3] rounded-lg px-2.5 py-1.5">
                    {member.nip && (
                      <span className="inline-flex items-center gap-1 font-mono">
                        <IdCard className="w-3 h-3 text-[#9A6B16] shrink-0" aria-hidden="true" />
                        NIP {member.nip}
                      </span>
                    )}
                    {member.phone && (
                      <span className="inline-flex items-center gap-1 font-mono">
                        <Phone className="w-3 h-3 text-[#9A6B16] shrink-0" aria-hidden="true" />
                        {member.phone}
                      </span>
                    )}
                  </div>
                )}

                <div className="text-[11px] font-medium text-slate-600">
                  {member.organization}
                </div>
                <p className="text-xs text-slate-700 leading-relaxed">
                  {member.responsibility}
                </p>
              </div>

              <div className="pt-2.5 border-t border-[#E7E0D3] flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <span className="font-mono font-semibold text-slate-600">
                  v{APP_VERSION} · {APP_LAST_UPDATED_LABEL}
                </span>
                {member.email && (
                  <a
                    href={`mailto:${member.email}`}
                    className="inline-flex items-center gap-1 font-semibold text-[#112238] hover:text-[#9A6B16] transition-colors min-w-0"
                  >
                    <Mail className="w-3 h-3 shrink-0" aria-hidden="true" />
                    <span className="truncate">{member.email}</span>
                  </a>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Versioned Update History — Super Admin only */}
      {showChangelog && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <History className="w-4 h-4 text-[#9A6B16]" aria-hidden="true" />
              <h4 className="text-sm font-bold text-[#112238]">
                Riwayat Pembaruan (Versi &amp; Tanggal Rilis)
              </h4>
            </div>
            <span className="text-[11px] text-slate-600">
              Khusus Super Admin · Dicatat setiap kali aplikasi diperbarui
            </span>
          </div>

          <div className="space-y-2.5">
            {APP_CHANGELOG.map((entry, idx) => {
              const isLatest = idx === 0;
              return (
                <article
                  key={entry.version}
                  className={`rounded-xl border p-4 space-y-2 ${
                    isLatest
                      ? 'bg-white border-[#C99A3B] border-l-4 border-l-[#112238] shadow-xs'
                      : 'bg-[#FAF8F4] border-[#E7E0D3]'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded font-mono text-xs font-bold ${
                          isLatest
                            ? 'bg-[#112238] text-[#F2D58B]'
                            : 'bg-slate-200 text-slate-800'
                        }`}
                      >
                        v{entry.version}
                      </span>
                      {isLatest && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wide bg-emerald-50 text-emerald-800 border border-emerald-200">
                          <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                          Terbaru
                        </span>
                      )}
                      <span className="text-sm font-bold text-[#112238]">
                        {entry.title}
                      </span>
                    </div>
                    <span className="inline-flex items-center gap-1 text-[11px] font-mono font-semibold text-slate-600">
                      <CalendarClock className="w-3.5 h-3.5 text-[#9A6B16]" aria-hidden="true" />
                      {entry.dateLabel}
                    </span>
                  </div>
                  <p className="text-xs text-slate-700 leading-relaxed">
                    {entry.summary}
                  </p>
                  <ul className="space-y-1 pt-1 text-xs text-slate-700">
                    {entry.highlights.map((item, itemIdx) => (
                      <li
                        key={`${entry.version}-${itemIdx}`}
                        className="flex items-start gap-2 leading-relaxed"
                      >
                        <span
                          className={`mt-1.5 w-1.5 h-1.5 rounded-full shrink-0 ${
                            isLatest ? 'bg-[#B6862C]' : 'bg-slate-400'
                          }`}
                          aria-hidden="true"
                        />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </article>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

export const AboutAppPanel: React.FC<{
  id?: string;
  showChangelog?: boolean;
  developers?: ResolvedDeveloperProfile[];
}> = ({ id = 'tentang-aplikasi', showChangelog = false, developers }) => (
  <section
    id={id}
    aria-label="Tentang Aplikasi dan Profil Tim Pengembang"
    className="bg-white border border-[#E7E0D3] rounded-2xl p-5 sm:p-6 space-y-5 scroll-mt-20"
  >
    <div className="border-b border-[#E7E0D3] pb-3.5">
      <div className="flex items-center gap-2 text-xs font-semibold text-[#9A6B16]">
        <Info className="w-4 h-4" aria-hidden="true" />
        <span>
          {showChangelog
            ? 'Informasi Rilis & Kredit Pengembangan'
            : 'Informasi Aplikasi & Profil Tim Pengembang'}
        </span>
      </div>
      <h2 className="text-lg sm:text-xl font-bold text-[#112238] mt-1">
        {showChangelog
          ? 'Tentang Aplikasi, Tim Pengembang & Riwayat Pembaruan'
          : 'Tentang Aplikasi & Tim Pengembang'}
      </h2>
      <p className="text-xs text-slate-600 mt-0.5">
        {showChangelog
          ? 'Setiap pembaruan aplikasi mencantumkan nomor versi dan tanggal rilis secara resmi pada profil pengembang. Foto dan detail tim pengembang disinkronkan langsung dari data guru. Riwayat pembaruan lengkap hanya ditampilkan untuk Super Admin.'
          : 'Menampilkan versi aplikasi terkini, tanggal pembaruan terakhir, serta profil tim pengembang yang disinkronkan langsung dari data guru. Riwayat pembaruan lengkap hanya dapat diakses oleh Super Admin.'}
      </p>
    </div>

    <AboutAppBody showChangelog={showChangelog} developers={developers} />
  </section>
);

export const AboutAppModal: React.FC<{
  open: boolean;
  onClose: () => void;
  showChangelog?: boolean;
  developers?: ResolvedDeveloperProfile[];
}> = ({ open, onClose, showChangelog = false, developers }) => (
  <Modal
    open={open}
    onClose={onClose}
    title={`Tentang ${APP_NAME}`}
    subtitle={`Versi ${APP_VERSION} · Diperbarui ${APP_LAST_UPDATED_LABEL} · ${APP_INSTITUTION}`}
    maxWidth="max-w-3xl"
  >
    <AboutAppBody compact showChangelog={showChangelog} developers={developers} />
  </Modal>
);
