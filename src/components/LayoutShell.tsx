import React, { useState } from 'react';
import { Archive, Camera, Loader2, Lock, LogOut, RotateCcw } from 'lucide-react';
import { useAppStore } from '../context/AppStore';
import { APP_VERSION } from '../domain/rules';
import type { RoleCode } from '../domain/types';
import {
  BalineseBrandLockup,
  BalineseOrnamentDivider,
} from './shared/BalineseBrandLockup';
import { ProfilePhotoModal } from './shared/ProfilePhotoModal';
import {
  OfflineConnectivityBanner,
  PWAInstallButton,
} from './shared/PwaConnectivityControls';
import { ThemeSwitcher } from './shared/ThemeSwitcher';
import { UserAvatar } from './shared/UserAvatar';

export interface NavDestination {
  id: string;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
  badgeCount?: number;
}

const ROLE_DISPLAY: Record<RoleCode, string> = {
  siswa: 'Siswa Praktik',
  admin_industri: 'Admin Tempat Praktik',
  guru: 'Guru Pembimbing',
  super_admin: 'Super Admin',
};

export const LayoutShell: React.FC<{
  destinations: NavDestination[];
  activeTab: string;
  onSelectTab: (id: string) => void;
  children: React.ReactNode;
}> = ({ destinations, activeTab, onSelectTab, children }) => {
  const {
    db,
    currentUser,
    demoDirectory,
    canUseSimulationMode,
    isSimulatingRole,
    isReadOnlyArchive,
    isMutating,
    loginAsUserId,
    exitSimulationMode,
    setActiveArchiveView,
    logout,
  } = useAppStore();
  const [profileModalOpen, setProfileModalOpen] = useState(false);

  if (!currentUser) return null;

  const quickUsers = canUseSimulationMode ? demoDirectory : [];

  // Keep bottom bar to max 5 crisp thumb-zone items on mobile
  const mobileBottomItems = destinations.slice(0, 5);

  return (
    <div className="min-h-screen bg-[#FAF8F4] flex flex-col lg:flex-row">
      {isMutating && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-0 inset-x-0 z-[100] pointer-events-none"
        >
          <div className="h-1 w-full bg-amber-200 overflow-hidden">
            <div className="h-full w-1/2 bg-amber-500 animate-pulse rounded-r-full" />
          </div>
          <div className="fixed top-3 right-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900/95 text-amber-200 border border-amber-400/40 shadow-lg text-xs font-semibold">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-400" aria-hidden="true" />
            Memproses data...
          </div>
        </div>
      )}
      {/* Desktop Sidebar (288px) — Deep Balinese Indigo/Navy with Gold Accents */}
      <aside className="hidden lg:flex lg:flex-col lg:w-72 lg:fixed lg:inset-y-0 bg-[#112238] text-slate-100 border-r border-[#1F3554] z-30 print:hidden">
        <div className="px-4 py-4 border-b border-[#1E3554]">
          <BalineseBrandLockup variant="sidebar" />
        </div>

        {/* Interactive Profile Card with Avatar */}
        <div className="px-4 py-4 border-b border-[#1E3554]">
          <div className="flex items-center gap-3">
            <UserAvatar
              name={currentUser.name}
              avatarUrl={currentUser.avatarUrl}
              size="md"
              variant="dark"
            />
            <div className="min-w-0 flex-1">
              <div className="text-sm font-semibold text-white truncate">
                {currentUser.name}
              </div>
              <div className="text-[11px] text-[#E6C77A] mt-0.5 truncate">
                {ROLE_DISPLAY[currentUser.role]} · {currentUser.identityNumber}
              </div>
            </div>
          </div>
          <button
            type="button"
            disabled={isReadOnlyArchive}
            onClick={() => setProfileModalOpen(true)}
            className="mt-3 w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 bg-[#182E4B] hover:bg-[#1F3A5E] border border-[#2B486E] rounded-lg transition-colors disabled:opacity-50"
          >
            <Camera className="w-3.5 h-3.5 text-[#E6C77A]" aria-hidden="true" />
            Profil &amp; Kata Sandi
          </button>
        </div>

        <nav aria-label="Menu utama" className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {destinations.map((item) => {
            const Icon = item.icon;
            const isActive = item.id === activeTab;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors min-h-[42px] ${
                  isActive
                    ? 'bg-[#1C3557] text-[#F5DC93] font-semibold border border-[#C99A3B]/45'
                    : 'text-slate-300 hover:bg-[#182E4B] hover:text-white border border-transparent'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      isActive ? 'text-[#E6C77A]' : 'text-slate-400'
                    }`}
                    aria-hidden="true"
                  />
                  <span className="truncate">{item.label}</span>
                </span>
                {typeof item.badgeCount === 'number' && item.badgeCount > 0 && (
                  <span className="text-xs font-mono tabular-nums font-semibold text-[#F5DC93] shrink-0">
                    {item.badgeCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#1E3554] space-y-3">
          {canUseSimulationMode && quickUsers.length > 0 && (
            <div>
              <label
                htmlFor="desktop-role-switcher"
                className="block text-[11px] font-medium text-[#E6C77A] mb-1"
              >
                Peran Uji Coba (Khusus Super Admin)
              </label>
              <select
                id="desktop-role-switcher"
                value={quickUsers.some((u) => u.id === currentUser.id) ? currentUser.id : ''}
                onChange={(e) => {
                  if (e.target.value) void loginAsUserId(e.target.value);
                }}
                className="w-full px-2.5 py-2 text-xs font-medium border border-[#2B486E] rounded-lg bg-[#182E4B] text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#C99A3B]"
              >
                {!quickUsers.some((u) => u.id === currentUser.id) && (
                  <option value="">{currentUser.name} (Super Admin Aktif)</option>
                )}
                {quickUsers.map((u) => (
                  <option key={u.id} value={u.id}>
                    {ROLE_DISPLAY[u.role]} — {u.name}
                    {u.department ? ` (${u.department})` : ''}
                  </option>
                ))}
              </select>
            </div>
          )}

          {isSimulatingRole && (
            <button
              type="button"
              onClick={() => void exitSimulationMode()}
              className="w-full flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#112238] bg-[#F2D58B] hover:bg-[#E6C77A] rounded-lg transition-colors min-h-[38px]"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              Kembali ke Super Admin
            </button>
          )}

          <PWAInstallButton variant="dark" />

          <ThemeSwitcher variant="dark" />

          <button
            type="button"
            onClick={() => void logout()}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold text-slate-200 border border-[#2B486E] bg-[#162A44] rounded-lg hover:bg-[#1E3758] transition-colors min-h-[40px]"
          >
            <LogOut className="w-3.5 h-3.5 text-[#E6C77A]" aria-hidden="true" />
            Keluar Akun
          </button>
          <div className="text-center text-[10px] font-mono text-slate-400">
            SimaPraktik HITS · Versi {APP_VERSION}
          </div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 lg:pl-72 flex flex-col min-w-0 print:pl-0">
        {/* Compact Mobile Header */}
        <header className="lg:hidden sticky top-0 z-30 h-[56px] bg-white/95 backdrop-blur-md border-b border-[#E7E0D3] px-3 flex items-center justify-between gap-2 print:hidden">
          <BalineseBrandLockup variant="mobile" />
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              disabled={isReadOnlyArchive}
              onClick={() => setProfileModalOpen(true)}
              aria-label="Ubah foto profil"
              className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-full hover:ring-2 hover:ring-[#C99A3B] shrink-0 disabled:opacity-60"
            >
              <UserAvatar
                name={currentUser.name}
                avatarUrl={currentUser.avatarUrl}
                size="sm"
              />
            </button>
            {canUseSimulationMode && quickUsers.length > 0 && (
              <select
                aria-label="Ganti peran uji coba"
                value={quickUsers.some((u) => u.id === currentUser.id) ? currentUser.id : ''}
                onChange={(e) => {
                  if (e.target.value) void loginAsUserId(e.target.value);
                }}
                className="max-w-[108px] px-2 py-1.5 text-xs font-medium border border-[#D8CEBC] rounded-lg bg-white text-slate-800 truncate"
              >
                {!quickUsers.some((u) => u.id === currentUser.id) && (
                  <option value="">{currentUser.name}</option>
                )}
                {quickUsers.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.role === 'guru' ? `Guru: ${u.name}` : ROLE_DISPLAY[u.role]}
                  </option>
                ))}
              </select>
            )}
            <button
              type="button"
              onClick={() => void logout()}
              aria-label="Keluar dari akun"
              className="min-h-[36px] min-w-[36px] flex items-center justify-center text-slate-600 hover:text-[#112238] rounded-lg shrink-0"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </header>

        {/* Desktop Context Top Bar */}
        <header className="hidden lg:flex h-16 bg-white/90 backdrop-blur-xs border-b border-[#E7E0D3] px-8 items-center justify-between gap-4 print:hidden">
          <div className="text-sm text-slate-600 flex items-center gap-2 min-w-0">
            <span className="font-semibold text-[#112238]">
              {ROLE_DISPLAY[currentUser.role]}
            </span>
            <span className="text-[#C99A3B]" aria-hidden="true">
              /
            </span>
            <span className="truncate text-slate-700">
              {destinations.find((d) => d.id === activeTab)?.label ?? 'Ringkasan'}
            </span>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <PWAInstallButton variant="compact" />
            <ThemeSwitcher variant="light" />
            {isSimulatingRole && (
              <button
                type="button"
                onClick={() => void exitSimulationMode()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#112238] bg-[#FBF5E8] border border-[#C99A3B] hover:bg-[#F3E7CC] rounded-lg transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5 text-[#9A6B16]" aria-hidden="true" />
                Mode Uji Coba · Kembali ke Super Admin
              </button>
            )}
            <button
              type="button"
              disabled={isReadOnlyArchive}
              onClick={() => setProfileModalOpen(true)}
              className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-[#E7E0D3] bg-[#FAF8F4] hover:bg-[#F3ECE0] transition-colors text-xs text-slate-700 disabled:opacity-60"
            >
              <UserAvatar
                name={currentUser.name}
                avatarUrl={currentUser.avatarUrl}
                size="xs"
              />
              <span className="font-medium text-[#112238] hidden xl:inline">
                {currentUser.email}
              </span>
              <span className="text-[11px] font-semibold text-[#9A6B16]">
                Profil &amp; Sandi
              </span>
            </button>
          </div>
        </header>

        {/* Scrollable Content Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 pb-24 lg:pb-10 max-w-7xl w-full mx-auto print:p-0 print:max-w-none">
          <div className="lg:hidden mb-3 flex flex-wrap items-center justify-end gap-2 print:hidden">
            <PWAInstallButton variant="compact" />
            <ThemeSwitcher variant="compact" />
          </div>
          <div className="print:hidden">
            <OfflineConnectivityBanner />
          </div>
          <BalineseOrnamentDivider
            tone="sand"
            className="mb-5 hidden sm:flex print:hidden"
          />

          {isReadOnlyArchive && db.activeArchive && (
            <div className="mb-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 rounded-xl bg-amber-50 border border-amber-300 text-xs print:hidden">
              <div className="flex items-start gap-2.5 text-amber-950">
                <Lock className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <div className="font-semibold flex items-center gap-1.5">
                    <Archive className="w-3.5 h-3.5 text-amber-700" aria-hidden="true" />
                    Mode Pantau Arsip (Read-Only): {db.activeArchive.title} · TA {db.activeArchive.academicYear}
                  </div>
                  <p className="text-amber-800 mt-0.5">
                    Anda sedang meninjau arsip sesi terdahulu. Seluruh perubahan, penambahan, maupun penghapusan data dikunci secara otomatis.
                  </p>
                </div>
              </div>
              {currentUser.role === 'super_admin' && (
                <button
                  type="button"
                  onClick={() => void setActiveArchiveView(null)}
                  className="px-3 py-1.5 text-xs font-semibold text-white bg-[#112238] hover:bg-[#1B3354] rounded-lg shrink-0"
                >
                  Kembali ke Sesi Aktif
                </button>
              )}
            </div>
          )}

          {isSimulatingRole && (
            <div className="lg:hidden mb-3 flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#FBF5E8] border border-[#C99A3B] text-xs print:hidden">
              <span className="font-semibold text-[#112238]">
                Mode Uji Coba: {ROLE_DISPLAY[currentUser.role]}
              </span>
              <button
                type="button"
                onClick={() => void exitSimulationMode()}
                className="font-semibold text-[#8A5D12] underline shrink-0"
              >
                Kembali ke Super Admin
              </button>
            </div>
          )}

          {/* Mobile secondary link only for destinations beyond the 5 bottom tabs */}
          {destinations.length > 5 && (
            <div className="lg:hidden mb-4 flex items-center justify-between gap-2 pb-2 border-b border-[#E7E0D3] overflow-x-auto print:hidden">
              <span className="text-xs font-medium text-slate-600 shrink-0">
                Menu Lainnya:
              </span>
              <div className="flex items-center gap-2">
                {destinations.slice(5).map((item) => {
                  const isActive = item.id === activeTab;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onSelectTab(item.id)}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 min-h-[36px] transition-colors ${
                        isActive
                          ? 'bg-[#112238] text-[#F5DC93]'
                          : 'bg-white border border-[#D8CEBC] text-slate-700'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {children}
        </main>

        {/* Mobile Bottom Tab Bar */}
        <nav
          aria-label="Navigasi bawah"
          className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-14 bg-white/95 backdrop-blur-md border-t border-[#E7E0D3] grid print:hidden"
          style={{
            gridTemplateColumns: `repeat(${mobileBottomItems.length}, minmax(0, 1fr))`,
          }}
        >
          {mobileBottomItems.map((item) => {
            const Icon = item.icon;
            const isActive = item.id === activeTab;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`flex flex-col items-center justify-center min-h-[44px] px-1 transition-colors ${
                  isActive ? 'text-[#112238] font-semibold' : 'text-slate-500'
                }`}
              >
                <Icon
                  className={`w-5 h-5 ${isActive ? 'text-[#B6862C]' : ''}`}
                  aria-hidden="true"
                />
                <span className="text-[11px] leading-tight mt-0.5 truncate max-w-full">
                  {item.shortLabel}
                </span>
              </button>
            );
          })}
        </nav>
      </div>

      <ProfilePhotoModal
        open={profileModalOpen}
        onClose={() => setProfileModalOpen(false)}
      />
    </div>
  );
};
