import React from 'react';
import { Palette } from 'lucide-react';
import { THEME_OPTIONS, useTheme } from '../../context/ThemeContext';

export const ThemeSwitcher: React.FC<{
  variant?: 'light' | 'dark' | 'compact';
  className?: string;
}> = ({ variant = 'light', className = '' }) => {
  const { theme, setTheme } = useTheme();

  if (variant === 'compact') {
    return (
      <div
        role="group"
        aria-label="Pilih tema warna"
        className={`inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 border border-slate-200 ${className}`}
      >
        <Palette className="w-3.5 h-3.5 text-[#9A6B16] ml-1 mr-0.5 shrink-0" aria-hidden="true" />
        {THEME_OPTIONS.map((opt) => {
          const active = theme === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => setTheme(opt.id)}
              title={opt.description}
              aria-pressed={active}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors ${
                active
                  ? 'bg-white text-[#112238] shadow-xs border border-[#C99A3B]'
                  : 'text-slate-600 hover:text-[#112238]'
              }`}
            >
              <img
                src={opt.logoSrc}
                alt=""
                aria-hidden="true"
                className="w-3.5 h-3.5 rounded-full object-cover border border-black/15 bg-white shrink-0"
              />
              <span>{opt.label}</span>
            </button>
          );
        })}
      </div>
    );
  }

  if (variant === 'dark') {
    return (
      <div className={`space-y-1.5 ${className}`}>
        <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#E6C77A]">
          <Palette className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Tema Logo</span>
        </div>
        <div
          role="group"
          aria-label="Pilih tema warna"
          className="grid grid-cols-2 gap-1.5"
        >
          {THEME_OPTIONS.map((opt) => {
            const active = theme === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setTheme(opt.id)}
                title={opt.description}
                aria-pressed={active}
                className={`flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-[11px] font-semibold rounded-lg border transition-colors ${
                  active
                    ? 'bg-[#1C3557] text-[#F5DC93] border-[#C99A3B]'
                    : 'bg-[#182E4B] text-slate-200 border-[#2B486E] hover:text-white'
                }`}
              >
                <img
                  src={opt.logoSrc}
                  alt=""
                  aria-hidden="true"
                  className="w-3.5 h-3.5 rounded-full object-cover border border-white/40 bg-white shrink-0"
                />
                <span className="truncate">{opt.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div
      role="group"
      aria-label="Pilih tema warna"
      className={`inline-flex items-center gap-1 px-2 py-1 rounded-xl border border-[#E7E0D3] bg-[#FAF8F4] ${className}`}
    >
      <Palette className="w-3.5 h-3.5 text-[#9A6B16] ml-0.5 shrink-0" aria-hidden="true" />
      <span className="text-[11px] font-semibold text-slate-600 hidden xl:inline mr-0.5">
        Tema:
      </span>
      {THEME_OPTIONS.map((opt) => {
        const active = theme === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            onClick={() => setTheme(opt.id)}
            title={opt.description}
            aria-pressed={active}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-lg transition-colors ${
              active
                ? 'bg-white text-[#112238] shadow-xs border border-[#C99A3B]'
                : 'text-slate-600 hover:text-[#112238]'
            }`}
          >
            <img
              src={opt.logoSrc}
              alt=""
              aria-hidden="true"
              className="w-4 h-4 rounded-full object-cover border border-black/15 bg-white shrink-0"
            />
            <span>{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
};
