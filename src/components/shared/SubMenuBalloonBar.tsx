import React, { useEffect, useState } from 'react';
import { ChevronDown, ChevronRight, Lock, X } from 'lucide-react';

export interface SubMenuBalloonItem {
  id: string;
  label: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  badgeCount?: number;
  locked?: boolean;
}

/**
 * Floating balloon sub-menu sheet anchored above the mobile bottom bar
 * (or centered cleanly on larger screens). Replaces horizontal-scroll tabs
 * with clear, tappable descriptive cards.
 */
export const SubMenuBalloonPickerModal: React.FC<{
  open: boolean;
  title: string;
  subtitle?: string;
  items: SubMenuBalloonItem[];
  activeItemId: string;
  onSelect: (id: string) => void;
  onClose: () => void;
  footerAction?: {
    label: string;
    onClick: () => void;
    icon?: React.ComponentType<{ className?: string }>;
  };
}> = ({
  open,
  title,
  subtitle,
  items,
  activeItemId,
  onSelect,
  onClose,
  footerAction,
}) => {
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  const FooterIcon = footerAction?.icon;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end lg:items-center justify-center p-3 pb-[72px] lg:p-6 print:hidden"
      role="dialog"
      aria-modal="true"
      aria-label={`Pilih submenu ${title}`}
    >
      <button
        type="button"
        aria-label="Tutup pilihan submenu"
        onClick={onClose}
        className="absolute inset-0 bg-[#0A1626]/55 backdrop-blur-[2px] cursor-pointer"
      />
      <div className="relative w-full max-w-md lg:max-w-lg rounded-2xl bg-white border border-[#E7E0D3] shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Grab handle affordance on mobile */}
        <div className="lg:hidden flex justify-center pt-2.5">
          <div className="w-10 h-1 rounded-full bg-slate-300" aria-hidden="true" />
        </div>

        <div className="px-4 pt-3 pb-2.5 flex items-start justify-between gap-3 border-b border-[#EFEAE0]">
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-[#112238] leading-tight">
              {title}
            </h2>
            {subtitle && (
              <p className="text-[11px] text-slate-600 mt-0.5 leading-snug">
                {subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup balon submenu"
            className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-3 grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[60vh] overflow-y-auto">
          {items.map((item) => {
            const Icon = item.icon;
            const isActive = item.id === activeItemId;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelect(item.id);
                  onClose();
                }}
                aria-current={isActive ? 'page' : undefined}
                className={`group w-full text-left flex items-start gap-3 p-3 rounded-xl border min-h-[60px] transition-all active:scale-[0.99] cursor-pointer ${
                  isActive
                    ? 'bg-[#FBF5E8] border-[#C99A3B] text-[#112238] shadow-xs'
                    : 'bg-[#FAF8F4] hover:bg-white border-[#E7E0D3] hover:border-[#C99A3B]/60 text-slate-900'
                }`}
              >
                <span
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                    isActive
                      ? 'bg-[#112238] text-[#F5DC93]'
                      : 'bg-white border border-[#E7E0D3] text-[#112238] group-hover:border-[#C99A3B]/50'
                  }`}
                >
                  <Icon className="w-4 h-4" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center justify-between gap-1.5">
                    <span className="text-xs font-bold leading-snug text-[#112238] truncate">
                      {item.label}
                    </span>
                    {item.locked ? (
                      <Lock
                        className="w-3.5 h-3.5 text-amber-700 shrink-0"
                        aria-label="Terkunci"
                      />
                    ) : typeof item.badgeCount === 'number' && item.badgeCount > 0 ? (
                      <span className="px-1.5 py-0.5 rounded-md bg-amber-100 text-amber-900 text-[10px] font-mono tabular-nums font-bold shrink-0">
                        {item.badgeCount}
                      </span>
                    ) : (
                      <ChevronRight
                        className={`w-3.5 h-3.5 shrink-0 ${
                          isActive ? 'text-[#9A6B16]' : 'text-slate-400'
                        }`}
                        aria-hidden="true"
                      />
                    )}
                  </span>
                  <span className="block text-[11px] text-slate-600 leading-snug mt-0.5">
                    {item.description}
                  </span>
                </span>
              </button>
            );
          })}
        </div>

        {footerAction && (
          <div className="px-3 pb-3 pt-1">
            <button
              type="button"
              onClick={() => {
                footerAction.onClick();
                onClose();
              }}
              className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#E7E0D3] bg-white hover:bg-[#FAF8F4] text-xs font-semibold text-[#112238] inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              {FooterIcon && <FooterIcon className="w-4 h-4 text-[#9A6B16]" aria-hidden="true" />}
              {footerAction.label}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

/**
 * Compact in-page section switcher that shows the current active sub-menu
 * with its short description and opens a non-scrolling balloon card grid
 * on tap — zero horizontal swiping required.
 */
export const SubMenuBalloonHeader: React.FC<{
  groupLabel: string;
  items: SubMenuBalloonItem[];
  activeItemId: string;
  onSelect: (id: string) => void;
  quickLink?: {
    label: string;
    onClick: () => void;
    icon?: React.ComponentType<{ className?: string }>;
  };
}> = ({ groupLabel, items, activeItemId, onSelect, quickLink }) => {
  const [expanded, setExpanded] = useState(false);
  const activeItem = items.find((item) => item.id === activeItemId) ?? items[0];
  const ActiveIcon = activeItem?.icon;
  const QuickIcon = quickLink?.icon;

  return (
    <div className="mb-4 print:hidden space-y-2.5">
      <div className="bg-white border border-[#E7E0D3] rounded-2xl p-3 sm:px-4 sm:py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex items-start gap-3 min-w-0">
          {ActiveIcon && (
            <span className="w-9 h-9 rounded-xl bg-[#112238] text-[#F5DC93] flex items-center justify-center shrink-0 mt-0.5 sm:mt-0">
              <ActiveIcon className="w-4 h-4" aria-hidden="true" />
            </span>
          )}
          <div className="min-w-0">
            <div className="text-[11px] font-medium text-slate-500 leading-none">
              {groupLabel}
            </div>
            <div className="text-sm font-bold text-[#112238] mt-1 leading-tight truncate">
              {activeItem?.label}
            </div>
            {activeItem?.description && (
              <p className="text-[11px] text-slate-600 mt-0.5 leading-snug">
                {activeItem.description}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {quickLink && (
            <button
              type="button"
              onClick={quickLink.onClick}
              className="min-h-[42px] px-3 py-2 rounded-xl border border-[#E7E0D3] bg-[#FAF8F4] hover:bg-white text-xs font-semibold text-[#112238] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
            >
              {QuickIcon && <QuickIcon className="w-3.5 h-3.5 text-[#9A6B16]" aria-hidden="true" />}
              <span className="hidden sm:inline">{quickLink.label}</span>
              <span className="sm:hidden">History</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            aria-expanded={expanded}
            className="flex-1 sm:flex-initial min-h-[42px] px-3.5 py-2 rounded-xl bg-[#112238] hover:bg-[#1C3557] text-[#F5DC93] text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
          >
            <span>{expanded ? 'Tutup Pilihan' : 'Pilih Sub-menu'}</span>
            <ChevronDown
              className={`w-4 h-4 transition-transform duration-150 ${expanded ? 'rotate-180' : ''}`}
              aria-hidden="true"
            />
          </button>
        </div>
      </div>

      {expanded && (
        <div
          role="menu"
          aria-label={`Pilihan submenu ${groupLabel}`}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 p-2.5 bg-[#FAF8F4] border border-[#E7E0D3] rounded-2xl"
        >
          {items.map((item) => {
            const Icon = item.icon;
            const isActive = item.id === activeItemId;
            return (
              <button
                key={item.id}
                type="button"
                role="menuitem"
                onClick={() => {
                  onSelect(item.id);
                  setExpanded(false);
                }}
                aria-current={isActive ? 'page' : undefined}
                className={`text-left flex items-start gap-2.5 p-3 rounded-xl border min-h-[60px] transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-[#FBF5E8] border-[#C99A3B] text-[#112238]'
                    : 'bg-white border-[#E7E0D3] hover:border-[#C99A3B]/70 text-slate-900'
                }`}
              >
                <span
                  className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                    isActive
                      ? 'bg-[#112238] text-[#F5DC93]'
                      : 'bg-[#FAF8F4] border border-[#E7E0D3] text-[#112238]'
                  }`}
                >
                  <Icon className="w-4 h-4" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center justify-between gap-1">
                    <span className="text-xs font-bold leading-snug text-[#112238] truncate">
                      {item.label}
                    </span>
                    {item.locked ? (
                      <Lock className="w-3.5 h-3.5 text-amber-700 shrink-0" aria-label="Terkunci" />
                    ) : typeof item.badgeCount === 'number' && item.badgeCount > 0 ? (
                      <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 text-[10px] font-mono tabular-nums font-bold shrink-0">
                        {item.badgeCount}
                      </span>
                    ) : null}
                  </span>
                  <span className="block text-[11px] text-slate-600 leading-snug mt-0.5">
                    {item.description}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
