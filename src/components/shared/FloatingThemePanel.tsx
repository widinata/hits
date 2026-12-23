import React, { useState } from 'react';
import { Check, Copy, Palette, Type, X } from 'lucide-react';
import {
  RADIUS_OPTIONS,
  THEME_OPTIONS,
  useTheme,
  type BorderRadiusMode,
} from '../../context/ThemeContext';

const RADIUS_PREVIEW_CLASS: Record<BorderRadiusMode, string> = {
  sharp: 'rounded-none',
  medium: 'rounded-md',
  round: 'rounded-full',
};

export const FloatingThemePanel: React.FC<{ hasBottomNav?: boolean }> = ({
  hasBottomNav = false,
}) => {
  const { theme, activeTheme, setTheme, radius, setRadius } = useTheme();
  const [open, setOpen] = useState(false);
  const [copiedHex, setCopiedHex] = useState<string | null>(null);

  const handleCopyHex = async (hex: string) => {
    try {
      await navigator.clipboard.writeText(hex);
      setCopiedHex(hex);
      window.setTimeout(() => {
        setCopiedHex((prev) => (prev === hex ? null : prev));
      }, 1500);
    } catch {
      // Ignore clipboard failures in restricted frames
    }
  };

  const hexEntries = [
    { label: 'Primary', value: activeTheme.hex.primary },
    { label: 'Secondary', value: activeTheme.hex.secondary },
    { label: 'Accent', value: activeTheme.hex.accent },
    { label: 'Background', value: activeTheme.hex.background },
  ];

  return (
    <div
      className={`fixed right-4 z-[85] print:hidden flex flex-col items-end gap-2.5 ${
        hasBottomNav ? 'bottom-20 lg:bottom-5' : 'bottom-4 lg:bottom-5'
      }`}
    >
      {open && (
        <aside
          aria-label="Panel pengaturan tema warna dan sudut"
          className="w-[310px] sm:w-[340px] max-h-[calc(100dvh-5.5rem)] overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl p-3.5 space-y-3 text-slate-900"
        >
          <div className="flex items-start justify-between gap-2 pb-2 border-b border-slate-200">
            <div>
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <Palette className="w-4 h-4 text-[#9A6B16]" aria-hidden="true" />
                Tema &amp; Tampilan
              </h2>
              <p className="text-[11px] text-slate-500 mt-0.5">
                6 tema aktif langsung dengan font &amp; radius sudut dinamis.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Tutup panel tema"
              className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-100 cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          {/* 6 Live-Switchable Themes */}
          <div className="space-y-1.5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Pilih Tema (6)
            </div>
            <div className="grid grid-cols-1 gap-1.5">
              {THEME_OPTIONS.map((opt) => {
                const isActive = opt.id === theme;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setTheme(opt.id)}
                    aria-pressed={isActive}
                    className={`w-full text-left px-2.5 py-2 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-2 ${
                      isActive
                        ? 'border-blue-600 bg-blue-50 ring-1 ring-blue-600/30'
                        : 'border-slate-200 bg-slate-50 hover:bg-slate-100'
                    }`}
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-bold text-slate-900 truncate">
                          {opt.label}
                        </span>
                        <span className="text-[10px] text-slate-500 shrink-0">
                          · {opt.description}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="flex items-center -space-x-1">
                          {opt.swatches.map((hex, i) => (
                            <span
                              key={`${opt.id}-${hex}-${i}`}
                              className="w-4 h-4 rounded-full border border-black/20 shrink-0"
                              style={{ backgroundColor: hex }}
                              title={hex}
                            />
                          ))}
                        </div>
                        <span className="text-[10px] text-slate-500 truncate">
                          {opt.displayFont}
                          {opt.bodyFont !== opt.displayFont ? ` + ${opt.bodyFont}` : ''}
                        </span>
                      </div>
                    </div>
                    {isActive && (
                      <span
                        className="w-5 h-5 rounded-full flex items-center justify-center shrink-0 text-white"
                        style={{
                          backgroundColor: opt.isDark ? opt.hex.accent : opt.hex.primary,
                        }}
                      >
                        <Check className="w-3 h-3" aria-hidden="true" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Border Radius Toggle */}
          <div className="space-y-1.5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Sudut Elemen (Border Radius)
            </div>
            <div className="grid grid-cols-3 gap-1.5 p-1 rounded-lg bg-slate-100 border border-slate-200">
              {RADIUS_OPTIONS.map((opt) => {
                const isActive = radius === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setRadius(opt.id)}
                    aria-pressed={isActive}
                    className={`flex items-center justify-center gap-1.5 py-2 px-2 text-xs font-semibold rounded-md cursor-pointer transition-colors ${
                      isActive
                        ? 'bg-white text-slate-900 shadow-xs border border-slate-200'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <span
                      className={`w-3 h-3 border-2 border-current inline-block ${RADIUS_PREVIEW_CLASS[opt.id]}`}
                      aria-hidden="true"
                    />
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Active Hex Codes */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Kode Warna Aktif
              </span>
              <span className="text-[10px] text-slate-500 inline-flex items-center gap-1">
                <Type className="w-3 h-3" aria-hidden="true" />
                {activeTheme.displayFont}
                {activeTheme.bodyFont !== activeTheme.displayFont
                  ? ` + ${activeTheme.bodyFont}`
                  : ''}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {hexEntries.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => void handleCopyHex(item.value)}
                  title={`Salin ${item.value}`}
                  className="flex items-center gap-2 p-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-left cursor-pointer"
                >
                  <span
                    className="w-6 h-6 rounded-md border border-black/15 shrink-0"
                    style={{ backgroundColor: item.value }}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-[10px] text-slate-500 leading-tight">{item.label}</div>
                    <div className="text-[11px] font-mono font-semibold text-slate-900 leading-tight flex items-center gap-1">
                      <span>{copiedHex === item.value ? 'Tersalin' : item.value}</span>
                      {copiedHex === item.value ? (
                        <Check className="w-2.5 h-2.5 text-emerald-600 shrink-0" aria-hidden="true" />
                      ) : (
                        <Copy className="w-2.5 h-2.5 text-slate-400 shrink-0" aria-hidden="true" />
                      )}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </aside>
      )}

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={open ? 'Tutup panel tema' : 'Buka panel tema dan sudut'}
        className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-full border shadow-lg text-xs font-semibold cursor-pointer transition-transform active:scale-95"
        style={{
          backgroundColor: activeTheme.isDark ? activeTheme.hex.accent : activeTheme.hex.primary,
          borderColor: activeTheme.isDark ? '#FFFFFF33' : activeTheme.hex.accent,
          color: '#FFFFFF',
        }}
      >
        <Palette className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>Tema</span>
        <span className="flex items-center -space-x-1" aria-hidden="true">
          {activeTheme.swatches.slice(0, 3).map((hex, i) => (
            <span
              key={`pill-${hex}-${i}`}
              className="w-2.5 h-2.5 rounded-full border border-white/70"
              style={{ backgroundColor: hex }}
            />
          ))}
        </span>
      </button>
    </div>
  );
};
