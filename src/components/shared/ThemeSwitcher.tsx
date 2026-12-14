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
        <Palette className="w-3.5 h-3.5 text-slate-500 ml-1 mr-0.5 shrink-0" aria-hidden="true" />
        {THEME_OPTIONS.map((opt) => {
          const active = theme === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => setTheme(opt.id)}
              title={`${opt.label} — ${opt.description}`}
              aria-pressed={active}
              className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold rounded-md transition-colors ${
                active
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <span
                className="w-2.5 h-2.5 rounded-full border border-black/15 shrink-0"
                style={{
                  background: `linear-gradient(135deg, ${opt.swatches[0]} 55%, ${opt.swatches[1]} 55%)`,
                }}
                aria-hidden="true"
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
          <span>Tema Warna</span>
        </div>
        <div
          role="group"
          aria-label="Pilih tema warna"
          className="grid grid-cols-3 gap-1.5"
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
                className={`flex items-center justify-center gap-1.5 px-2 py-1.5 text-[11px] font-semibold rounded-lg border transition-colors ${
                  active
                    ? 'bg-[#1C3557] text-[#F5DC93] border-[#C99A3B]'
                    : 'bg-[#182E4B] text-slate-300 border-[#2B486E] hover:text-white'
                }`}
              >
                <span
                  className="w-2.5 h-2.5 rounded-full border border-white/30 shrink-0"
                  style={{
                    background: `linear-gradient(135deg, ${opt.swatches[0]} 50%, ${opt.swatches[1]} 50%)`,
                  }}
                  aria-hidden="true"
                />
                <span>{opt.label}</span>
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
      className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-xl border border-[#E7E0D3] bg-[#FAF8F4] ${className}`}
    >
      <Palette className="w-3.5 h-3.5 text-[#9A6B16] ml-0.5 shrink-0" aria-hidden="true" />
      <span className="text-[11px] font-semibold text-slate-600 hidden sm:inline mr-0.5">
        Tema:
      </span>
      {THEME_OPTIONS.map((opt) => {
        const active = theme === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            onClick={() => setTheme(opt.id)}
            title={`${opt.label} — ${opt.description}`}
            aria-pressed={active}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-lg transition-colors ${
              active
                ? 'bg-white text-[#112238] shadow-xs border border-[#E7E0D3]'
                : 'text-slate-600 hover:text-[#112238]'
            }`}
          >
            <span
              className="w-3 h-3 rounded-full border border-black/15 shrink-0"
              style={{
                background: `linear-gradient(135deg, ${opt.swatches[0]} 50%, ${opt.swatches[1]} 50%)`,
              }}
              aria-hidden="true"
            />
            <span>{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
};
