import React from 'react';
import { Palette } from 'lucide-react';
import { THEME_OPTIONS, useTheme, type ThemeId } from '../../context/ThemeContext';

export const ThemeSwitcher: React.FC<{
  variant?: 'light' | 'dark' | 'compact';
  className?: string;
}> = ({ variant = 'light', className = '' }) => {
  const { theme, setTheme } = useTheme();
  const activeOption = THEME_OPTIONS.find((opt) => opt.id === theme) ?? THEME_OPTIONS[0];

  if (variant === 'dark') {
    return (
      <div className={`space-y-1 ${className}`}>
        <label
          htmlFor="sidebar-theme-select"
          className="flex items-center gap-1.5 text-[11px] font-medium text-[#E6C77A]"
        >
          <Palette className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Tema Warna</span>
        </label>
        <div className="relative flex items-center">
          <span
            className="pointer-events-none absolute left-2.5 w-2.5 h-2.5 rounded-full border border-white/40 shrink-0"
            style={{
              background: `linear-gradient(135deg, ${activeOption.swatches[0]} 50%, ${activeOption.swatches[1]} 50%)`,
            }}
            aria-hidden="true"
          />
          <select
            id="sidebar-theme-select"
            aria-label="Pilih tema warna"
            value={theme}
            onChange={(e) => setTheme(e.target.value as ThemeId)}
            className="w-full pl-7 pr-2.5 py-2 text-xs font-semibold border border-[#2B486E] rounded-lg bg-[#182E4B] text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#C99A3B] cursor-pointer"
          >
            {THEME_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id} className="bg-slate-900 text-slate-100">
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>
    );
  }

  const isCompact = variant === 'compact';

  return (
    <div
      className={`inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 ${
        isCompact ? 'px-2 py-1' : 'px-2.5 py-1.5'
      } ${className}`}
    >
      <Palette className="w-3.5 h-3.5 text-[#9A6B16] shrink-0" aria-hidden="true" />
      <label
        htmlFor={`theme-select-${variant}`}
        className="text-[11px] font-semibold text-slate-600 whitespace-nowrap"
      >
        Tema:
      </label>
      <span
        className="w-2.5 h-2.5 rounded-full border border-black/20 shrink-0"
        style={{
          background: `linear-gradient(135deg, ${activeOption.swatches[0]} 50%, ${activeOption.swatches[2]} 50%)`,
        }}
        aria-hidden="true"
      />
      <select
        id={`theme-select-${variant}`}
        aria-label="Pilih tema warna"
        value={theme}
        onChange={(e) => setTheme(e.target.value as ThemeId)}
        className={`bg-white text-slate-900 border border-slate-300 rounded-md font-semibold focus:outline-none focus:ring-2 focus:ring-[#B6862C] cursor-pointer ${
          isCompact ? 'px-2 py-1 text-[11px]' : 'px-2.5 py-1 text-xs'
        }`}
      >
        {THEME_OPTIONS.map((opt) => (
          <option key={opt.id} value={opt.id}>
            {opt.label}
          </option>
        ))}
      </select>
    </div>
  );
};
