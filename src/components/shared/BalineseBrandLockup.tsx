import React from 'react';
import { APP_VERSION } from '../../domain/rules';

export const SKENSABA_LOGO_SRC = '/assets/aistudio/logo_skensa1_f771e6f2.png';
export const HITS_LOGO_SRC = '/assets/aistudio/eANRf_56812b56.jpg';

export const BalineseOrnamentDivider: React.FC<{
  className?: string;
  tone?: 'gold' | 'sand';
}> = ({ className = '', tone = 'gold' }) => {
  const strokeColor =
    tone === 'gold'
      ? 'var(--th-accent, #F59E0B)'
      : 'var(--th-border-strong, #CBD5E1)';
  return (
    <div className={`flex items-center gap-3 ${className}`} aria-hidden="true">
      <div
        className="h-px flex-1"
        style={{
          background: `linear-gradient(to right, transparent, ${strokeColor})`,
        }}
      />
      <svg
        width="36"
        height="14"
        viewBox="0 0 36 14"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0"
      >
        <path
          d="M2 7C6 7 8 3 11.5 3C14 3 15.5 5 18 7C20.5 5 22 3 24.5 3C28 3 30 7 34 7C30 7 28 11 24.5 11C22 11 20.5 9 18 7C15.5 9 14 11 11.5 11C8 11 6 7 2 7Z"
          stroke={strokeColor}
          strokeWidth="1.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="18" cy="7" r="2" fill={strokeColor} />
      </svg>
      <div
        className="h-px flex-1"
        style={{
          background: `linear-gradient(to left, transparent, ${strokeColor})`,
        }}
      />
    </div>
  );
};

export const BalineseBrandLockup: React.FC<{
  variant: 'auth' | 'sidebar' | 'sidebar-collapsed' | 'mobile' | 'print';
}> = ({ variant }) => {
  if (variant === 'sidebar-collapsed') {
    return (
      <div className="flex items-center justify-center" title={`SimaPraktik HITS · v${APP_VERSION}`}>
        <div className="w-10 h-10 rounded-full overflow-hidden ring-2 ring-[#D4AF37]/80 bg-[#0B1726] shadow-xs shrink-0">
          <img
            src={HITS_LOGO_SRC}
            alt="Logo Program HITS"
            className="w-full h-full object-cover"
          />
        </div>
      </div>
    );
  }

  if (variant === 'print') {
    return (
      <div className="flex items-center justify-between gap-4 pb-3 border-b-2 border-[#112238]">
        <div className="w-14 h-14 shrink-0 bg-white rounded-lg p-1 border border-[#E7E0D3] flex items-center justify-center">
          <img
            src={SKENSABA_LOGO_SRC}
            alt="Logo SMK Negeri 1 Kubutambahan"
            className="w-full h-full object-contain"
          />
        </div>
        <div className="text-center flex-1 min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#9A6B16]">
            Pemerintah Provinsi Bali · Dinas Pendidikan
          </p>
          <p className="text-base font-bold text-[#112238] leading-tight mt-0.5">
            SMK Negeri 1 Kubutambahan
          </p>
          <p className="text-xs text-slate-600 mt-0.5">
            Program HITS (Hospitality Integrated Triangle System) · Jurusan Perhotelan
          </p>
        </div>
        <div className="w-14 h-14 shrink-0 rounded-full overflow-hidden ring-1 ring-[#C99A3B] bg-[#112238]">
          <img
            src={HITS_LOGO_SRC}
            alt="Logo Program HITS"
            className="w-full h-full object-cover"
          />
        </div>
      </div>
    );
  }

  if (variant === 'mobile') {
    return (
      <div className="flex items-center gap-2 min-w-0 flex-1">
        <div className="flex items-center gap-1 shrink-0">
          <div className="w-7 h-7 rounded-lg bg-white border border-[#E7E0D3] p-0.5 flex items-center justify-center">
            <img
              src={SKENSABA_LOGO_SRC}
              alt="Logo SMKN 1 Kubutambahan"
              className="w-full h-full object-contain"
            />
          </div>
          <div className="w-7 h-7 rounded-full overflow-hidden ring-1 ring-[#C99A3B]/80 bg-[#112238]">
            <img
              src={HITS_LOGO_SRC}
              alt="Logo HITS"
              className="w-full h-full object-cover"
            />
          </div>
        </div>
        <div className="min-w-0 leading-tight">
          <span className="block text-sm font-bold tracking-tight text-[#112238] truncate">
            SimaPraktik <span className="font-mono text-[11px] font-semibold text-[#9A6B16]">v{APP_VERSION}</span>
          </span>
          <span className="hidden sm:block text-[10px] font-medium text-[#9A6B16] truncate">
            SMKN 1 Kubutambahan · HITS
          </span>
        </div>
      </div>
    );
  }

  if (variant === 'sidebar') {
    return (
      <div className="flex items-center gap-3 min-w-0">
        <div className="flex items-center gap-1.5 shrink-0">
          <div className="w-9 h-9 rounded-lg bg-white p-0.5 shadow-xs flex items-center justify-center">
            <img
              src={SKENSABA_LOGO_SRC}
              alt="Logo SMKN 1 Kubutambahan"
              className="w-full h-full object-contain"
            />
          </div>
          <div className="w-9 h-9 rounded-full overflow-hidden ring-1 ring-[#D4AF37]/80 bg-[#0B1726]">
            <img
              src={HITS_LOGO_SRC}
              alt="Logo Program HITS"
              className="w-full h-full object-cover"
            />
          </div>
        </div>
        <div className="min-w-0 leading-tight">
          <span className="block text-base font-bold tracking-tight text-white truncate">
            SimaPraktik
          </span>
          <span className="block text-[11px] font-medium text-[#E6C77A] truncate">
            SMKN 1 Kubutambahan · HITS · v{APP_VERSION}
          </span>
        </div>
      </div>
    );
  }

  // 'auth'
  return (
    <div className="flex flex-wrap items-center gap-3.5">
      <div className="flex items-center gap-2.5 shrink-0">
        <div className="w-14 h-14 rounded-xl bg-white p-1.5 shadow-sm border border-[#E7E0D3] flex items-center justify-center">
          <img
            src={SKENSABA_LOGO_SRC}
            alt="Logo SMK Negeri 1 Kubutambahan"
            className="w-full h-full object-contain"
          />
        </div>
        <div className="w-14 h-14 rounded-full overflow-hidden ring-2 ring-[#D4AF37]/80 bg-[#0B1726] shadow-sm">
          <img
            src={HITS_LOGO_SRC}
            alt="Logo Program HITS"
            className="w-full h-full object-cover"
          />
        </div>
      </div>
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#E6C77A]">
          SMK Negeri 1 Kubutambahan · Bali · v{APP_VERSION}
        </p>
        <p className="text-sm font-medium text-slate-200 mt-0.5">
          Hospitality Integrated Triangle System (HITS)
        </p>
      </div>
    </div>
  );
};
