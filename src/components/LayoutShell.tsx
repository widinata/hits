import React, { useEffect, useMemo, useState } from 'react';
import {
  Archive,
  ArrowUp,
  Camera,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Loader2,
  Lock,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  RotateCcw,
  X,
} from 'lucide-react';
import { useAppStore } from '../context/AppStore';
import {
  APP_LAST_UPDATED_LABEL,
  APP_VERSION,
  resolveDeveloperTeamProfiles,
} from '../domain/appInfo';
import type { RoleCode } from '../domain/types';
import { AboutAppModal } from './shared/AboutAppPanel';
import {
  BalineseBrandLockup,
  BalineseOrnamentDivider,
} from './shared/BalineseBrandLockup';
import { ProfilePhotoModal, type ProfileModalTab } from './shared/ProfilePhotoModal';
import {
  OfflineConnectivityBanner,
  PWAInstallButton,
} from './shared/PwaConnectivityControls';
import { ThemeSwitcher } from './shared/ThemeSwitcher';
import {
  SubMenuBalloonPickerModal,
  type SubMenuBalloonItem,
} from './shared/SubMenuBalloonBar';
import { UserAvatar } from './shared/UserAvatar';

export interface NavDestination {
  id: string;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
  badgeCount?: number;
  locked?: boolean;
  group?: string;
  /** Additional tab IDs that should highlight this item as active in nav */
  matchTabIds?: string[];
  /** Optional short 1-line description shown inside balloon menus */
  description?: string;
  /** Optional sub-menu items shown inside the destination or balloon picker */
  subItems?: SubMenuBalloonItem[];
  /** When true, tapping this item on the mobile bottom bar opens a floating popup picker instead of navigating directly. */
  openSubMenuAsPopup?: boolean;
  /** Optional custom handler when a sub-item is picked (defaults to onSelectTab) */
  onSubItemSelect?: (subId: string) => void;
  /** Active sub-item id for highlighting inside the balloon picker */
  activeSubItemId?: string;
}

export interface DrawerExtraItem {
  id: string;
  label: string;
  description?: string;
  icon: React.ComponentType<{ className?: string }>;
  badgeCount?: number;
  active?: boolean;
  onClick: () => void;
}

const ROLE_DISPLAY: Record<RoleCode, string> = {
  siswa: 'Siswa Praktik',
  admin_industri: 'Admin Tempat Praktik',
  guru: 'Guru Pembimbing',
  super_admin: 'Super Admin',
};

const SIDEBAR_COLLAPSE_STORAGE_KEY = 'simapraktik_sidebar_collapsed';

const readInitialSidebarCollapsed = (): boolean => {
  try {
    return window.localStorage.getItem(SIDEBAR_COLLAPSE_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
};

export const LayoutShell: React.FC<{
  destinations: NavDestination[];
  activeTab: string;
  onSelectTab: (id: string) => void;
  /** Optional custom list of items for the mobile bottom tab bar (defaults to first 5 destinations). */
  mobileBottomItems?: NavDestination[];
  /** Hide global avatar reminder banner (e.g., on focused attendance-first student Beranda). */
  hideGlobalAvatarReminder?: boolean;
  /** Optional utility/extra menu items displayed cleanly in the mobile side drawer. */
  mobileDrawerExtras?: DrawerExtraItem[];
  /** When true, mobile drawer focuses strictly on profile + extra/utility menus without duplicating the 5 bottom bar destinations. */
  mobileDrawerFocusedMode?: boolean;
  /** Optional flag to hide the redundant top PWA button row on mobile (still available inside the drawer). */
  hideMobileTopPwaBanner?: boolean;
  children: React.ReactNode;
}> = ({
  destinations,
  activeTab,
  onSelectTab,
  mobileBottomItems: customMobileBottomItems,
  hideGlobalAvatarReminder = false,
  mobileDrawerExtras,
  mobileDrawerFocusedMode = false,
  hideMobileTopPwaBanner = false,
  children,
}) => {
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
  const [profileModalTab, setProfileModalTab] = useState<ProfileModalTab>('avatar');
  const [aboutModalOpen, setAboutModalOpen] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [openBalloonItemId, setOpenBalloonItemId] = useState<string | null>(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(readInitialSidebarCollapsed);
  const [showBackToTop, setShowBackToTop] = useState(false);
  const [railTooltip, setRailTooltip] = useState<{
    label: string;
    badgeCount?: number;
    top: number;
  } | null>(null);

  const developerProfiles = useMemo(
    () =>
      resolveDeveloperTeamProfiles(db.teachers, db.users, {
        includePhone: currentUser?.role === 'super_admin',
      }),
    [db.teachers, db.users, currentUser?.role]
  );

  useEffect(() => {
    const onScroll = () => {
      setShowBackToTop(window.scrollY > 420);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const toggleSidebarCollapsed = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SIDEBAR_COLLAPSE_STORAGE_KEY, next ? '1' : '0');
      } catch {
        // Ignore storage errors (private mode / blocked storage)
      }
      setRailTooltip(null);
      return next;
    });
  };

  // Close mobile drawer on Escape and prevent background scrolling while open
  useEffect(() => {
    if (!mobileDrawerOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileDrawerOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [mobileDrawerOpen]);

  // Close drawer if viewport expands to desktop
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)');
    const onChange = (e: MediaQueryListEvent) => {
      if (e.matches) setMobileDrawerOpen(false);
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  if (!currentUser) return null;

  const quickUsers = canUseSimulationMode ? demoDirectory : [];

  // Keep bottom bar to max 5 crisp thumb-zone items on mobile (supports custom 4-tab layout)
  const mobileBottomItems = customMobileBottomItems ?? destinations.slice(0, 5);
  const mobileBottomIdSet = new Set(mobileBottomItems.map((item) => item.id));
  const hasOverflowBadge = destinations
    .filter((item) => !mobileBottomIdSet.has(item.id))
    .some((item) => typeof item.badgeCount === 'number' && item.badgeCount > 0);
  const totalBadgeCount = destinations.reduce(
    (sum, item) => sum + (typeof item.badgeCount === 'number' ? item.badgeCount : 0),
    0
  );

  const extraBadgeTotal = (mobileDrawerExtras ?? []).reduce(
    (sum, item) => sum + (typeof item.badgeCount === 'number' ? item.badgeCount : 0),
    0
  );
  const openBalloonItem =
    openBalloonItemId
      ? mobileBottomItems.find((item) => item.id === openBalloonItemId) ??
        destinations.find((item) => item.id === openBalloonItemId) ??
        null
      : null;

  const handleSelectFromNav = (id: string) => {
    onSelectTab(id);
    setMobileDrawerOpen(false);
  };

  const renderDrawerContent = () => (
    <>
      <div className="px-4 py-3 border-b border-[#1E3554] flex items-center justify-between gap-2 shrink-0">
        <BalineseBrandLockup variant="sidebar" />
        <button
          type="button"
          onClick={() => setMobileDrawerOpen(false)}
          aria-label="Tutup menu navigasi"
          className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-slate-300 hover:text-white hover:bg-[#1C3557] transition-colors shrink-0 cursor-pointer"
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>
      </div>

      {/* Compact Profile Card */}
      <div className="px-4 py-3 border-b border-[#1E3554] shrink-0">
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
          onClick={() => {
            setMobileDrawerOpen(false);
            setProfileModalOpen(true);
          }}
          className="mt-2.5 w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-200 bg-[#182E4B] hover:bg-[#1F3A5E] border border-[#2B486E] rounded-xl transition-colors disabled:opacity-50 min-h-[38px] cursor-pointer"
        >
          <Camera className="w-3.5 h-3.5 text-[#E6C77A]" aria-hidden="true" />
          Foto Profil, Medsos &amp; Kata Sandi
        </button>
      </div>

      {/* Navigation / Extra Menu List */}
      <nav
        aria-label={mobileDrawerFocusedMode ? 'Menu tambahan' : 'Menu navigasi mobile'}
        className="flex-1 overflow-y-auto px-3 py-2.5 space-y-1.5"
      >
        {mobileDrawerFocusedMode ? (
          <>
            <div className="px-1.5 pt-0.5 pb-1 text-[10px] font-bold uppercase tracking-[0.14em] text-[#E6C77A]/85">
              Menu Tambahan
            </div>
            {(mobileDrawerExtras ?? []).map((extra) => {
              const Icon = extra.icon;
              return (
                <button
                  key={extra.id}
                  type="button"
                  onClick={() => {
                    setMobileDrawerOpen(false);
                    extra.onClick();
                  }}
                  aria-current={extra.active ? 'page' : undefined}
                  className={`w-full text-left flex items-start gap-3 p-2.5 rounded-xl border transition-colors min-h-[52px] cursor-pointer ${
                    extra.active
                      ? 'bg-[#1C3557] border-[#C99A3B]/60 text-[#F5DC93]'
                      : 'bg-[#162A44]/85 hover:bg-[#1C3557] border-[#243E63] text-slate-100'
                  }`}
                >
                  <span className="w-8 h-8 rounded-lg bg-[#112238] border border-[#2B486E] flex items-center justify-center shrink-0 mt-0.5">
                    <Icon
                      className={`w-4 h-4 ${extra.active ? 'text-[#E6C77A]' : 'text-[#E6C77A]/85'}`}
                      aria-hidden="true"
                    />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold leading-tight truncate">
                        {extra.label}
                      </span>
                      {typeof extra.badgeCount === 'number' && extra.badgeCount > 0 && (
                        <span className="px-1.5 py-0.5 rounded-md bg-[#C99A3B]/25 border border-[#C99A3B]/45 text-[10px] font-mono tabular-nums font-bold text-[#F5DC93] shrink-0">
                          {extra.badgeCount}
                        </span>
                      )}
                    </span>
                    {extra.description && (
                      <span className="block text-[11px] text-slate-300/90 leading-snug mt-0.5">
                        {extra.description}
                      </span>
                    )}
                  </span>
                </button>
              );
            })}
            <p className="px-1.5 pt-2 text-[11px] text-slate-400 leading-snug">
              5 menu utama (Beranda, Jadwal, Jurnal, Laporan, History) selalu aktif di bilah navigasi bawah.
            </p>
          </>
        ) : (
          destinations.map((item, idx) => {
            const Icon = item.icon;
            const isActive =
              item.id === activeTab || Boolean(item.matchTabIds?.includes(activeTab));
            const prevGroup = idx > 0 ? destinations[idx - 1].group : undefined;
            const showGroupHeader = Boolean(item.group && item.group !== prevGroup);
            return (
              <React.Fragment key={item.id}>
                {showGroupHeader && (
                  <div
                    className={`px-3 pb-1 text-[10px] font-bold uppercase tracking-[0.14em] text-[#E6C77A]/80 ${
                      idx > 0 ? 'pt-3 mt-1.5 border-t border-[#1E3554]' : 'pt-0.5'
                    }`}
                  >
                    {item.group}
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => handleSelectFromNav(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`relative w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl text-sm font-medium transition-colors min-h-[42px] cursor-pointer ${
                    isActive
                      ? 'bg-[#1C3557] text-[#F5DC93] font-semibold border border-[#C99A3B]/45 shadow-xs'
                      : 'text-slate-300 hover:bg-[#182E4B] hover:text-white border border-transparent'
                  }`}
                >
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-[#E6C77A]"
                    />
                  )}
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        isActive ? 'text-[#E6C77A]' : 'text-slate-400'
                      }`}
                      aria-hidden="true"
                    />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.locked ? (
                    <Lock className="w-3.5 h-3.5 text-[#E6C77A] shrink-0" aria-label="Terkunci" />
                  ) : typeof item.badgeCount === 'number' && item.badgeCount > 0 ? (
                    <span className="px-1.5 py-0.5 rounded-md bg-[#C99A3B]/20 border border-[#C99A3B]/40 text-[11px] font-mono tabular-nums font-semibold text-[#F5DC93] shrink-0">
                      {item.badgeCount}
                    </span>
                  ) : null}
                </button>
              </React.Fragment>
            );
          })
        )}
      </nav>

      {/* Compact Drawer Footer */}
      <div className="p-3 border-t border-[#1E3554] space-y-2 shrink-0">
        {canUseSimulationMode && quickUsers.length > 0 && (
          <div>
            <label
              htmlFor="mobile-drawer-role-switcher"
              className="block text-[11px] font-medium text-[#E6C77A] mb-1"
            >
              Peran Uji Coba (Khusus Super Admin)
            </label>
            <select
              id="mobile-drawer-role-switcher"
              value={quickUsers.some((u) => u.id === currentUser.id) ? currentUser.id : ''}
              onChange={(e) => {
                if (e.target.value) {
                  setMobileDrawerOpen(false);
                  void loginAsUserId(e.target.value);
                }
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
            onClick={() => {
              setMobileDrawerOpen(false);
              void exitSimulationMode();
            }}
            className="w-full flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#112238] bg-[#F2D58B] hover:bg-[#E6C77A] rounded-lg transition-colors min-h-[40px] cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            Kembali ke Super Admin
          </button>
        )}

        <PWAInstallButton variant="dark" />
        <ThemeSwitcher variant="dark" />

        <button
          type="button"
          onClick={() => {
            setMobileDrawerOpen(false);
            void logout();
          }}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold text-slate-200 border border-[#2B486E] bg-[#162A44] rounded-lg hover:bg-[#1E3758] transition-colors min-h-[42px] cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5 text-[#E6C77A]" aria-hidden="true" />
          Keluar Akun
        </button>
        <button
          type="button"
          onClick={() => {
            setMobileDrawerOpen(false);
            setAboutModalOpen(true);
          }}
          className="w-full text-center text-[10px] font-mono text-slate-300 hover:text-[#F2D58B] transition-colors cursor-pointer py-1"
          title="Lihat Tentang Aplikasi, Tim Pengembang & Riwayat Update"
        >
          SimaPraktik HITS · v{APP_VERSION} · Tentang Aplikasi
        </button>
      </div>
    </>
  );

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

      {/* Mobile Navigation Drawer Backdrop + Panel */}
      <div
        className={`lg:hidden fixed inset-0 z-50 transition-opacity duration-300 print:hidden ${
          mobileDrawerOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
        aria-hidden={!mobileDrawerOpen}
      >
        <button
          type="button"
          tabIndex={mobileDrawerOpen ? 0 : -1}
          aria-label="Tutup latar menu"
          onClick={() => setMobileDrawerOpen(false)}
          className="absolute inset-0 w-full h-full bg-[#0A1626]/65 backdrop-blur-[2px] cursor-pointer"
        />
        <aside
          id="mobile-nav-drawer"
          role="dialog"
          aria-modal="true"
          aria-label="Menu Navigasi Utama"
          className={`absolute inset-y-0 left-0 w-[min(86vw,320px)] bg-[#112238] text-slate-100 border-r border-[#243E63] shadow-2xl flex flex-col transition-transform duration-300 ease-out ${
            mobileDrawerOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          {renderDrawerContent()}
        </aside>
      </div>

      {/* Desktop Collapsible Sidebar (288px expanded / 78px collapsed) */}
      <aside
        aria-label="Sidebar navigasi desktop"
        className={`hidden lg:flex lg:flex-col lg:fixed lg:inset-y-0 bg-[#112238] text-slate-100 border-r border-[#1F3554] z-30 transition-[width] duration-300 ease-in-out print:hidden ${
          sidebarCollapsed ? 'lg:w-[78px]' : 'lg:w-72'
        }`}
      >
        {/* Subtle Edge Collapse/Expand Pill */}
        <button
          type="button"
          onClick={toggleSidebarCollapsed}
          aria-label={sidebarCollapsed ? 'Perluas sidebar' : 'Ciutkan sidebar'}
          aria-expanded={!sidebarCollapsed}
          title={sidebarCollapsed ? 'Perluas sidebar' : 'Ciutkan sidebar'}
          className="absolute -right-3.5 top-16 z-40 w-7 h-7 rounded-full bg-[#112238] text-[#E6C77A] border border-[#C99A3B]/60 shadow-md hover:bg-[#1C3557] hover:text-[#F5DC93] flex items-center justify-center transition-colors cursor-pointer"
        >
          {sidebarCollapsed ? (
            <ChevronRight className="w-4 h-4" aria-hidden="true" />
          ) : (
            <ChevronLeft className="w-4 h-4" aria-hidden="true" />
          )}
        </button>

        {/* Brand Header */}
        <div
          className={`border-b border-[#1E3554] transition-all duration-300 ${
            sidebarCollapsed ? 'px-2 py-4' : 'px-4 py-4'
          }`}
        >
          <BalineseBrandLockup variant={sidebarCollapsed ? 'sidebar-collapsed' : 'sidebar'} />
        </div>

        {/* Interactive Profile Card */}
        <div
          className={`border-b border-[#1E3554] transition-all duration-300 ${
            sidebarCollapsed ? 'px-2 py-3.5 flex justify-center' : 'px-4 py-4'
          }`}
        >
          {sidebarCollapsed ? (
            <button
              type="button"
              disabled={isReadOnlyArchive}
              onClick={() => setProfileModalOpen(true)}
              onMouseEnter={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                setRailTooltip({
                  label: `${currentUser.name} · Profil & Sandi`,
                  top: rect.top + rect.height / 2,
                });
              }}
              onMouseLeave={() => setRailTooltip(null)}
              aria-label={`Profil ${currentUser.name}`}
              className="rounded-full hover:ring-2 hover:ring-[#E6C77A] transition-all disabled:opacity-50 cursor-pointer"
            >
              <UserAvatar
                name={currentUser.name}
                avatarUrl={currentUser.avatarUrl}
                size="md"
                variant="dark"
              />
            </button>
          ) : (
            <>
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
                className="mt-3 w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 bg-[#182E4B] hover:bg-[#1F3A5E] border border-[#2B486E] rounded-lg transition-colors disabled:opacity-50 cursor-pointer"
              >
                <Camera className="w-3.5 h-3.5 text-[#E6C77A]" aria-hidden="true" />
                Profil &amp; Kata Sandi
              </button>
            </>
          )}
        </div>

        {/* Navigation Links */}
        <nav
          aria-label="Menu utama"
          onScroll={() => setRailTooltip(null)}
          className={`flex-1 overflow-y-auto py-3 space-y-1 ${
            sidebarCollapsed ? 'px-2.5' : 'px-3'
          }`}
        >
          {destinations.map((item, idx) => {
            const Icon = item.icon;
            const isActive =
              item.id === activeTab || Boolean(item.matchTabIds?.includes(activeTab));
            const hasBadge = typeof item.badgeCount === 'number' && item.badgeCount > 0;
            const prevGroup = idx > 0 ? destinations[idx - 1].group : undefined;
            const showGroupBreak = Boolean(item.group && item.group !== prevGroup);
            return (
              <React.Fragment key={item.id}>
                {showGroupBreak &&
                  (sidebarCollapsed ? (
                    idx > 0 && (
                      <div
                        aria-hidden="true"
                        className="my-2 mx-2 border-t border-[#1E3554]"
                      />
                    )
                  ) : (
                    <div
                      className={`px-3 pb-1 text-[10px] font-bold uppercase tracking-[0.14em] text-[#E6C77A]/80 ${
                        idx > 0 ? 'pt-3.5 mt-2 border-t border-[#1E3554]' : 'pt-1'
                      }`}
                    >
                      {item.group}
                    </div>
                  ))}
                <button
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  onMouseEnter={(e) => {
                    if (!sidebarCollapsed) return;
                    const rect = e.currentTarget.getBoundingClientRect();
                    setRailTooltip({
                      label: item.label,
                      badgeCount: hasBadge ? item.badgeCount : undefined,
                      top: rect.top + rect.height / 2,
                    });
                  }}
                  onMouseLeave={() => setRailTooltip(null)}
                  onFocus={(e) => {
                    if (!sidebarCollapsed) return;
                    const rect = e.currentTarget.getBoundingClientRect();
                    setRailTooltip({
                      label: item.label,
                      badgeCount: hasBadge ? item.badgeCount : undefined,
                      top: rect.top + rect.height / 2,
                    });
                  }}
                  onBlur={() => setRailTooltip(null)}
                  aria-label={sidebarCollapsed ? item.label : undefined}
                  aria-current={isActive ? 'page' : undefined}
                  title={sidebarCollapsed ? item.label : undefined}
                  className={`relative transition-colors cursor-pointer ${
                    sidebarCollapsed
                      ? `w-11 h-11 mx-auto flex items-center justify-center rounded-xl ${
                          isActive
                            ? 'bg-[#1C3557] text-[#F5DC93] border border-[#C99A3B]/55 shadow-xs'
                            : 'text-slate-300 hover:bg-[#182E4B] hover:text-white border border-transparent'
                        }`
                      : `w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-lg text-sm font-medium min-h-[40px] ${
                          isActive
                            ? 'bg-[#1C3557] text-[#F5DC93] font-semibold border border-[#C99A3B]/45'
                            : 'text-slate-300 hover:bg-[#182E4B] hover:text-white border border-transparent'
                        }`
                  }`}
                >
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className={`absolute left-0 rounded-r-full bg-[#E6C77A] ${
                        sidebarCollapsed ? 'top-2.5 bottom-2.5 w-1 -left-2.5' : 'top-2 bottom-2 w-1'
                      }`}
                    />
                  )}
                  {sidebarCollapsed ? (
                    <>
                      <Icon
                        className={`w-5 h-5 shrink-0 ${
                          isActive ? 'text-[#E6C77A]' : 'text-slate-300'
                        }`}
                        aria-hidden="true"
                      />
                      {hasBadge && (
                        <span
                          aria-hidden="true"
                          className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#E6C77A] ring-2 ring-[#112238]"
                        />
                      )}
                    </>
                  ) : (
                    <>
                      <span className="flex items-center gap-2.5 min-w-0">
                        <Icon
                          className={`w-4 h-4 shrink-0 ${
                            isActive ? 'text-[#E6C77A]' : 'text-slate-400'
                          }`}
                          aria-hidden="true"
                        />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {item.locked ? (
                        <Lock className="w-3.5 h-3.5 text-[#E6C77A] shrink-0" aria-label="Terkunci" />
                      ) : hasBadge ? (
                        <span className="px-1.5 py-0.5 rounded-md bg-[#C99A3B]/20 border border-[#C99A3B]/40 text-[11px] font-mono tabular-nums font-semibold text-[#F5DC93] shrink-0">
                          {item.badgeCount}
                        </span>
                      ) : null}
                    </>
                  )}
                </button>
              </React.Fragment>
            );
          })}
        </nav>

        {/* Sidebar Footer */}
        <div
          className={`border-t border-[#1E3554] transition-all duration-300 ${
            sidebarCollapsed ? 'p-2.5 space-y-2' : 'p-4 space-y-3'
          }`}
        >
          {!sidebarCollapsed ? (
            <>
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
                  className="w-full flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#112238] bg-[#F2D58B] hover:bg-[#E6C77A] rounded-lg transition-colors min-h-[38px] cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  Kembali ke Super Admin
                </button>
              )}

              <PWAInstallButton variant="dark" />

              <button
                type="button"
                onClick={() => void logout()}
                className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold text-slate-200 border border-[#2B486E] bg-[#162A44] rounded-lg hover:bg-[#1E3758] transition-colors min-h-[40px] cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5 text-[#E6C77A]" aria-hidden="true" />
                Keluar Akun
              </button>
              <button
                type="button"
                onClick={() => setAboutModalOpen(true)}
                className="w-full text-center text-[10px] font-mono text-slate-300 hover:text-[#F2D58B] transition-colors cursor-pointer py-0.5"
                title={`Update ${APP_LAST_UPDATED_LABEL} — Klik untuk Tentang Aplikasi & Tim Pengembang`}
              >
                SimaPraktik HITS · v{APP_VERSION} · Tentang Aplikasi
              </button>
            </>
          ) : (
            <div className="flex flex-col items-center gap-2">
              {isSimulatingRole && (
                <button
                  type="button"
                  onClick={() => void exitSimulationMode()}
                  onMouseEnter={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    setRailTooltip({
                      label: 'Kembali ke Super Admin',
                      top: rect.top + rect.height / 2,
                    });
                  }}
                  onMouseLeave={() => setRailTooltip(null)}
                  aria-label="Kembali ke Super Admin"
                  className="w-11 h-11 flex items-center justify-center rounded-xl text-[#112238] bg-[#F2D58B] hover:bg-[#E6C77A] transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" aria-hidden="true" />
                </button>
              )}
              <PWAInstallButton variant="icon" />
              <button
                type="button"
                onClick={toggleSidebarCollapsed}
                onMouseEnter={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  setRailTooltip({
                    label: 'Perluas Menu & Tema',
                    top: rect.top + rect.height / 2,
                  });
                }}
                onMouseLeave={() => setRailTooltip(null)}
                aria-label="Perluas sidebar"
                className="w-11 h-11 flex items-center justify-center rounded-xl text-[#E6C77A] bg-[#182E4B] hover:bg-[#1F3A5E] border border-[#2B486E] transition-colors cursor-pointer"
              >
                <PanelLeftOpen className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => void logout()}
                onMouseEnter={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  setRailTooltip({
                    label: 'Keluar Akun',
                    top: rect.top + rect.height / 2,
                  });
                }}
                onMouseLeave={() => setRailTooltip(null)}
                aria-label="Keluar Akun"
                className="w-11 h-11 flex items-center justify-center rounded-xl text-slate-200 bg-[#162A44] hover:bg-[#1E3758] border border-[#2B486E] transition-colors cursor-pointer"
              >
                <LogOut className="w-4 h-4 text-[#E6C77A]" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setAboutModalOpen(true)}
                onMouseEnter={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  setRailTooltip({
                    label: `Tentang Aplikasi · v${APP_VERSION} (${APP_LAST_UPDATED_LABEL})`,
                    top: rect.top + rect.height / 2,
                  });
                }}
                onMouseLeave={() => setRailTooltip(null)}
                aria-label="Tentang Aplikasi"
                className="text-[9px] font-mono text-slate-300 hover:text-[#F2D58B] transition-colors cursor-pointer px-1 py-0.5 rounded"
              >
                v{APP_VERSION}
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* Non-clipped Floating Tooltip for Collapsed Desktop Sidebar */}
      {sidebarCollapsed && railTooltip && (
        <div
          role="tooltip"
          style={{ top: railTooltip.top }}
          className="hidden lg:flex fixed left-[88px] -translate-y-1/2 z-[60] pointer-events-none items-center gap-2 px-3 py-1.5 rounded-lg bg-[#0F1E33] text-white border border-[#C99A3B]/50 shadow-xl text-xs font-medium whitespace-nowrap"
        >
          <span>{railTooltip.label}</span>
          {typeof railTooltip.badgeCount === 'number' && railTooltip.badgeCount > 0 && (
            <span className="px-1.5 py-0.5 rounded bg-[#C99A3B]/25 text-[#F5DC93] font-mono text-[10px] font-bold">
              {railTooltip.badgeCount}
            </span>
          )}
        </div>
      )}

      {/* Main Column */}
      <div
        className={`flex-1 flex flex-col min-w-0 transition-[padding] duration-300 ease-in-out print:pl-0 ${
          sidebarCollapsed ? 'lg:pl-[78px]' : 'lg:pl-72'
        }`}
      >
        {/* Compact Mobile Header with Hamburger Menu Button (54px) */}
        <header className="lg:hidden sticky top-0 z-30 h-[54px] bg-white/95 backdrop-blur-md border-b border-[#E7E0D3] px-2.5 flex items-center justify-between gap-2 print:hidden">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              aria-label="Buka menu tambahan"
              aria-expanded={mobileDrawerOpen}
              aria-controls="mobile-nav-drawer"
              className="relative min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl bg-[#112238] text-[#F5DC93] hover:bg-[#1B3352] shadow-xs shrink-0 transition-colors cursor-pointer"
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
              {(hasOverflowBadge || totalBadgeCount > 0 || extraBadgeTotal > 0) && (
                <span
                  aria-hidden="true"
                  className="absolute top-1.5 right-1.5 w-2.5 h-2.5 rounded-full bg-amber-400 ring-2 ring-[#112238]"
                />
              )}
            </button>
            <BalineseBrandLockup variant="mobile" />
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              disabled={isReadOnlyArchive}
              onClick={() => setProfileModalOpen(true)}
              aria-label="Ubah foto profil"
              className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-full hover:ring-2 hover:ring-[#C99A3B] shrink-0 disabled:opacity-60 cursor-pointer"
            >
              <UserAvatar
                name={currentUser.name}
                avatarUrl={currentUser.avatarUrl}
                size="sm"
              />
            </button>
            <button
              type="button"
              onClick={() => void logout()}
              aria-label="Keluar dari akun"
              className="min-h-[36px] min-w-[36px] flex items-center justify-center text-slate-600 hover:text-[#112238] rounded-lg shrink-0 cursor-pointer"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </header>

        {/* Desktop Context Top Bar with Sidebar Collapse Button */}
        <header className="hidden lg:flex sticky top-0 z-20 h-16 bg-white/90 backdrop-blur-xs border-b border-[#E7E0D3] px-6 xl:px-8 items-center justify-between gap-4 print:hidden">
          <div className="text-sm text-slate-600 flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={toggleSidebarCollapsed}
              aria-label={sidebarCollapsed ? 'Perluas sidebar' : 'Ciutkan sidebar'}
              aria-expanded={!sidebarCollapsed}
              title={sidebarCollapsed ? 'Perluas sidebar' : 'Ciutkan sidebar'}
              className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-[#E7E0D3] bg-[#FAF8F4] hover:bg-[#F3ECE0] text-[#112238] transition-colors shrink-0 cursor-pointer"
            >
              {sidebarCollapsed ? (
                <PanelLeftOpen className="w-4 h-4 text-[#9A6B16]" aria-hidden="true" />
              ) : (
                <PanelLeftClose className="w-4 h-4 text-[#112238]" aria-hidden="true" />
              )}
            </button>
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-semibold text-[#112238]">
                {ROLE_DISPLAY[currentUser.role]}
              </span>
              <span className="text-[#C99A3B]" aria-hidden="true">
                /
              </span>
              <span className="truncate text-slate-700">
                {destinations.find(
                  (d) => d.id === activeTab || Boolean(d.matchTabIds?.includes(activeTab))
                )?.label ?? 'Ringkasan'}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <PWAInstallButton variant="compact" />
            <ThemeSwitcher variant="light" />
            {isSimulatingRole && (
              <button
                type="button"
                onClick={() => void exitSimulationMode()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#112238] bg-[#FBF5E8] border border-[#C99A3B] hover:bg-[#F3E7CC] rounded-lg transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5 text-[#9A6B16]" aria-hidden="true" />
                Mode Uji Coba · Kembali ke Super Admin
              </button>
            )}
            <button
              type="button"
              disabled={isReadOnlyArchive}
              onClick={() => setProfileModalOpen(true)}
              className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-[#E7E0D3] bg-[#FAF8F4] hover:bg-[#F3ECE0] transition-colors text-xs text-slate-700 disabled:opacity-60 cursor-pointer"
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
          {!hideMobileTopPwaBanner && (
            <div className="lg:hidden mb-3 flex flex-wrap items-center justify-end gap-2 print:hidden">
              <PWAInstallButton variant="compact" />
            </div>
          )}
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
                  className="px-3 py-1.5 text-xs font-semibold text-white bg-[#112238] hover:bg-[#1B3354] rounded-lg shrink-0 cursor-pointer"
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
                className="font-semibold text-[#8A5D12] underline shrink-0 cursor-pointer"
              >
                Kembali ke Super Admin
              </button>
            </div>
          )}

          {!hideGlobalAvatarReminder && !isReadOnlyArchive && !currentUser.avatarUrl?.trim() && (
            <div className="mb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 rounded-xl bg-amber-50 border border-amber-300 border-l-4 border-l-amber-600 text-xs print:hidden">
              <div className="flex items-start gap-2.5 text-amber-950">
                <Camera className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <span className="font-bold">Pengingat Profil: Foto profil Anda belum diisi.</span>{' '}
                  {currentUser.role === 'siswa' ? (
                    <span className="text-amber-900">
                      Lengkapi foto profil dan seluruh identitas wajib agar akses{' '}
                      <strong>Lihat Jurnal</strong> dan <strong>CV</strong> terbuka.
                    </span>
                  ) : (
                    <span className="text-amber-900">
                      Segera unggah foto profil dan disarankan melengkapi link media sosial (IG, TikTok, LinkedIn, lainnya).
                    </span>
                  )}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setProfileModalTab('avatar');
                    setProfileModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#112238] hover:bg-[#1B3352] rounded-lg cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5 text-[#F2D58B]" aria-hidden="true" />
                  Unggah Foto
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setProfileModalTab('social');
                    setProfileModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#112238] bg-white border border-amber-300 hover:bg-amber-100/60 rounded-lg cursor-pointer"
                >
                  Isi Media Sosial
                </button>
              </div>
            </div>
          )}

          {children}
        </main>

        {/* Mobile Bottom Tab Bar (max 5 items, opens balloon sub-menu when item has subItems) */}
        <nav
          aria-label="Navigasi bawah"
          className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-[58px] bg-white/95 backdrop-blur-md border-t border-[#E7E0D3] grid print:hidden"
          style={{
            gridTemplateColumns: `repeat(${mobileBottomItems.length}, minmax(0, 1fr))`,
          }}
        >
          {mobileBottomItems.map((item) => {
            const Icon = item.icon;
            const isActive =
              item.id === activeTab || Boolean(item.matchTabIds?.includes(activeTab));
            const hasSubMenuPopup = Boolean(
              item.openSubMenuAsPopup && item.subItems && item.subItems.length > 0
            );
            const isBalloonOpen = openBalloonItemId === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (hasSubMenuPopup) {
                    setOpenBalloonItemId((prev) => (prev === item.id ? null : item.id));
                  } else {
                    setOpenBalloonItemId(null);
                    onSelectTab(item.id);
                  }
                }}
                aria-current={isActive ? 'page' : undefined}
                aria-expanded={hasSubMenuPopup ? isBalloonOpen : undefined}
                className={`relative flex flex-col items-center justify-center min-h-[44px] px-1 transition-colors cursor-pointer ${
                  isActive || isBalloonOpen
                    ? 'text-[#112238] font-bold'
                    : 'text-slate-500 font-medium'
                }`}
              >
                {(isActive || isBalloonOpen) && (
                  <span
                    aria-hidden="true"
                    className="absolute top-0 inset-x-3 h-[2.5px] rounded-b-full bg-[#C99A3B]"
                  />
                )}
                <span className="relative flex items-center justify-center">
                  <Icon
                    className={`w-5 h-5 ${
                      isActive || isBalloonOpen ? 'text-[#B6862C]' : ''
                    }`}
                    aria-hidden="true"
                  />
                  {item.locked ? (
                    <Lock
                      className="w-3 h-3 text-amber-700 absolute -top-1 -right-2"
                      aria-label="Terkunci"
                    />
                  ) : hasSubMenuPopup ? (
                    <ChevronUp
                      className={`w-2.5 h-2.5 absolute -top-0.5 -right-2.5 transition-transform ${
                        isBalloonOpen
                          ? 'text-[#112238] rotate-180'
                          : isActive
                          ? 'text-[#B6862C]'
                          : 'text-slate-400'
                      }`}
                      aria-hidden="true"
                    />
                  ) : null}
                </span>
                <span className="text-[11px] leading-tight mt-0.5 truncate max-w-full">
                  {item.shortLabel}
                </span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Floating Balloon Sub-menu Picker triggered from Mobile Bottom Bar */}
      <SubMenuBalloonPickerModal
        open={Boolean(openBalloonItem && openBalloonItem.subItems?.length)}
        title={openBalloonItem?.label ?? ''}
        subtitle={
          openBalloonItem?.description ??
          'Pilih salah satu balon menu di bawah untuk membuka detail.'
        }
        items={openBalloonItem?.subItems ?? []}
        activeItemId={openBalloonItem?.activeSubItemId ?? activeTab}
        onSelect={(subId) => {
          if (openBalloonItem?.onSubItemSelect) {
            openBalloonItem.onSubItemSelect(subId);
          } else {
            onSelectTab(subId);
          }
        }}
        onClose={() => setOpenBalloonItemId(null)}
      />

      {showBackToTop && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          aria-label="Kembali ke bagian atas halaman"
          className="fixed left-4 bottom-20 lg:bottom-5 z-40 print:hidden inline-flex items-center gap-1.5 px-3 py-2 rounded-full bg-[#112238]/95 hover:bg-[#1B3352] text-white border border-[#C99A3B]/60 shadow-lg text-xs font-semibold cursor-pointer transition-opacity"
        >
          <ArrowUp className="w-3.5 h-3.5 text-[#F2D58B]" aria-hidden="true" />
          <span className="hidden sm:inline">Ke Atas</span>
        </button>
      )}

      <ProfilePhotoModal
        open={profileModalOpen}
        initialTab={profileModalTab}
        onClose={() => {
          setProfileModalOpen(false);
          setProfileModalTab('avatar');
        }}
      />
      <AboutAppModal
        open={aboutModalOpen}
        onClose={() => setAboutModalOpen(false)}
        showChangelog={currentUser.role === 'super_admin'}
        developers={developerProfiles}
      />
    </div>
  );
};
