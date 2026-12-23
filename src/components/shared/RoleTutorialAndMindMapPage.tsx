import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  BookOpenCheck,
  CheckCircle2,
  Compass,
  Lightbulb,
  Network,
  Printer,
  RotateCcw,
  Search,
  Shield,
  UserCheck,
  Users,
  GraduationCap,
} from 'lucide-react';
import { ROLE_GUIDES } from '../../data/roleGuidesData';
import type { RoleCode } from '../../domain/types';
import { BalineseBrandLockup, BalineseOrnamentDivider } from './BalineseBrandLockup';

const ROLE_ICON_MAP: Record<RoleCode, React.ComponentType<{ className?: string }>> = {
  siswa: GraduationCap,
  admin_industri: UserCheck,
  guru: Users,
  super_admin: Shield,
};

export const RoleTutorialAndMindMapPage: React.FC<{
  defaultRole?: RoleCode;
  activeUserRole?: RoleCode;
  onNavigateTab?: (tabId: string) => void;
}> = ({ defaultRole = 'siswa', activeUserRole, onNavigateTab }) => {
  const [selectedRole, setSelectedRole] = useState<RoleCode>(defaultRole);
  const [selectedBranchId, setSelectedBranchId] = useState<string>(
    ROLE_GUIDES[defaultRole].branches[0]?.id ?? ''
  );
  const [tutorialQuery, setTutorialQuery] = useState('');
  const [checkedSteps, setCheckedSteps] = useState<Record<string, boolean>>({});

  const checklistStorageKey = (role: RoleCode) => `simapraktik:onboarding-checklist:v1:${role}`;

  useEffect(() => {
    setSelectedRole(defaultRole);
    setSelectedBranchId(ROLE_GUIDES[defaultRole].branches[0]?.id ?? '');
    setTutorialQuery('');
  }, [defaultRole]);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(checklistStorageKey(selectedRole));
      if (raw) {
        const parsed = JSON.parse(raw) as Record<string, boolean>;
        setCheckedSteps(parsed && typeof parsed === 'object' ? parsed : {});
      } else {
        setCheckedSteps({});
      }
    } catch {
      setCheckedSteps({});
    }
  }, [selectedRole]);

  const toggleStepDone = (stepNumber: number) => {
    setCheckedSteps((prev) => {
      const key = String(stepNumber);
      const next = { ...prev, [key]: !prev[key] };
      try {
        window.localStorage.setItem(checklistStorageKey(selectedRole), JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const resetRoleChecklist = () => {
    setCheckedSteps({});
    try {
      window.localStorage.removeItem(checklistStorageKey(selectedRole));
    } catch {
      // Ignore storage errors
    }
  };

  const guide = ROLE_GUIDES[selectedRole];
  const canNavigateInRole = Boolean(onNavigateTab && activeUserRole === selectedRole);
  const activeBranch =
    guide.branches.find((b) => b.id === selectedBranchId) ?? guide.branches[0];
  const completedCount = guide.tutorials.filter((t) => checkedSteps[String(t.stepNumber)]).length;
  const tq = tutorialQuery.trim().toLowerCase();
  const filteredTutorials = tq
    ? guide.tutorials.filter((step) =>
        `${step.title} ${step.summary} ${step.tip} ${step.details.join(' ')}`
          .toLowerCase()
          .includes(tq)
      )
    : guide.tutorials;

  const handleSelectRole = (role: RoleCode) => {
    setSelectedRole(role);
    setSelectedBranchId(ROLE_GUIDES[role].branches[0]?.id ?? '');
    setTutorialQuery('');
  };

  return (
    <div className="space-y-6">
      {/* Print-only Kop Surat */}
      <div className="hidden print:block mb-4">
        <BalineseBrandLockup variant="print" />
      </div>

      {/* Header + Role Tabs */}
      <section className="bg-white border border-[#E7E0D3] rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-[#9A6B16]">
              <Compass className="w-4 h-4" aria-hidden="true" />
              <span>Pusat Dokumentasi &amp; Alur Kerja · SMK Negeri 1 Kubutambahan</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-[#112238] mt-1">
              Tutorial &amp; Mind Map Setiap Peran
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 mt-1 max-w-2xl">
              Peta alur kerja visual (Mind Map) dan panduan langkah demi langkah penggunaan
              SimaPraktik Program HITS untuk Siswa, Mentor Industri, Guru Pembimbing, dan
              Super Admin.
            </p>
          </div>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#112238] hover:bg-[#1B3352] rounded-lg self-start lg:self-center shrink-0 min-h-[40px] print:hidden"
          >
            <Printer className="w-3.5 h-3.5 text-[#E6C77A]" aria-hidden="true" />
            Cetak Panduan &amp; Mind Map
          </button>
        </div>

        {/* Role Selector Tabs */}
        <div
          role="tablist"
          aria-label="Pilih peran untuk tutorial dan mind map"
          className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 print:hidden"
        >
          {(['siswa', 'admin_industri', 'guru', 'super_admin'] as RoleCode[]).map(
            (roleKey) => {
              const spec = ROLE_GUIDES[roleKey];
              const Icon = ROLE_ICON_MAP[roleKey];
              const isSelected = selectedRole === roleKey;
              return (
                <button
                  key={roleKey}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => handleSelectRole(roleKey)}
                  className={`flex items-center gap-2.5 px-3.5 py-3 rounded-xl text-left border transition-colors min-h-[54px] ${
                    isSelected
                      ? 'bg-[#112238] text-white border-[#112238] shadow-xs'
                      : 'bg-[#FAF8F4] text-[#112238] border-[#E7E0D3] hover:bg-[#F3ECE0]'
                  }`}
                >
                  <div
                    className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                      isSelected ? 'bg-[#1D3656] text-[#F2D58B]' : 'bg-white text-[#9A6B16] border border-[#E7E0D3]'
                    }`}
                  >
                    <Icon className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold truncate">{spec.shortTitle}</div>
                    <div
                      className={`text-[11px] truncate ${
                        isSelected ? 'text-[#E6C77A]' : 'text-slate-500'
                      }`}
                    >
                      {activeUserRole === roleKey ? 'Peran Anda Saat Ini' : 'Lihat Alur Peran'}
                    </div>
                  </div>
                </button>
              );
            }
          )}
        </div>

        {/* Active Role Summary Banner */}
        <div className="rounded-xl bg-[#FAF8F4] border border-[#E7E0D3] p-4 space-y-3">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-[#112238]">{guide.roleTitle}</h2>
              <p className="text-xs text-slate-700 mt-0.5">{guide.primaryGoal}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <span className="text-[11px] font-mono font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-md tabular-nums">
                Progres belajar: {completedCount}/{guide.tutorials.length} langkah
              </span>
              {completedCount > 0 && (
                <button
                  type="button"
                  onClick={resetRoleChecklist}
                  className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-slate-600 border border-[#D8CEBC] bg-white hover:bg-slate-50 rounded-md cursor-pointer print:hidden"
                >
                  <RotateCcw className="w-3 h-3" aria-hidden="true" />
                  Ulangi
                </button>
              )}
              {!canNavigateInRole && activeUserRole && (
                <span className="text-[11px] font-medium text-[#8A5D12] shrink-0">
                  Meninjau peran lain ({guide.shortTitle})
                </span>
              )}
            </div>
          </div>
          <div className="h-1.5 bg-[#E7E0D3] rounded-full overflow-hidden">
            <div
              className="h-full bg-emerald-600 rounded-full transition-all"
              style={{
                width: `${
                  guide.tutorials.length > 0
                    ? Math.round((completedCount / guide.tutorials.length) * 100)
                    : 0
                }%`,
              }}
            />
          </div>
        </div>
      </section>

      {/* SECTION 1: INTERACTIVE VISUAL MIND MAP */}
      <section className="bg-white border border-[#E7E0D3] rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Network className="w-4 h-4 text-[#B6862C]" aria-hidden="true" />
            <h2 className="text-base font-bold text-[#112238]">
              Mind Map Sistem — {guide.shortTitle}
            </h2>
          </div>
          <span className="text-xs text-slate-600">
            Klik cabang untuk menyoroti fokus modul &amp; daftar aktivitas
          </span>
        </div>

        {/* Radial Hub & 4-Branch Mind Map Canvas */}
        <div className="rounded-2xl bg-[#FAF8F4] border border-[#E7E0D3] p-4 sm:p-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
            {/* Left 2 Branches (Branches 0 & 2) */}
            <div className="lg:col-span-4 space-y-4">
              {[guide.branches[0], guide.branches[2]].map((branch) => {
                if (!branch) return null;
                const isActive = activeBranch?.id === branch.id;
                return (
                  <button
                    key={branch.id}
                    type="button"
                    onClick={() => setSelectedBranchId(branch.id)}
                    className={`w-full text-left rounded-xl p-4 border transition-all bg-white ${
                      isActive
                        ? 'border-[#112238] ring-2 ring-[#C99A3B]/45 shadow-sm'
                        : 'border-[#E7E0D3] hover:border-[#C99A3B]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="text-xs font-bold"
                        style={{ color: branch.accentHex }}
                      >
                        {branch.title}
                      </span>
                      <span className="text-[11px] font-mono text-slate-500">
                        {branch.nodes.length} simpul
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 mt-0.5">{branch.subtitle}</p>
                    <ul className="mt-2.5 space-y-1.5">
                      {branch.nodes.map((node) => (
                        <li
                          key={node}
                          className="flex items-start gap-2 text-xs text-slate-800"
                        >
                          <span
                            className="w-1.5 h-1.5 rounded-full mt-1.5 shrink-0"
                            style={{ backgroundColor: branch.accentHex }}
                          />
                          <span>{node}</span>
                        </li>
                      ))}
                    </ul>
                  </button>
                );
              })}
            </div>

            {/* Center Node with SVG Mind Map Connectors */}
            <div className="lg:col-span-4 flex flex-col items-center justify-center py-2">
              <div className="hidden lg:block w-full mb-2" aria-hidden="true">
                <svg viewBox="0 0 320 44" className="w-full h-11 overflow-visible">
                  <path
                    d="M 10 22 C 80 22, 100 36, 160 36 C 220 36, 240 22, 310 22"
                    fill="none"
                    stroke="#C99A3B"
                    strokeWidth="1.5"
                    strokeDasharray="4 3"
                  />
                  <circle cx="10" cy="22" r="4" fill={guide.branches[0]?.accentHex ?? '#15803D'} />
                  <circle cx="310" cy="22" r="4" fill={guide.branches[1]?.accentHex ?? '#B6862C'} />
                  <circle cx="160" cy="36" r="4.5" fill="#112238" />
                </svg>
              </div>

              <div className="w-full max-w-[260px] rounded-2xl bg-[#112238] text-white p-5 text-center border-2 border-[#C99A3B] shadow-md">
                <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#E6C77A]">
                  Pusat Peta Alur
                </p>
                <h3 className="text-lg font-bold mt-1 leading-snug">
                  {guide.mindMapCenterTitle}
                </h3>
                <p className="text-xs text-slate-300 mt-1">
                  {guide.mindMapCenterSubtitle}
                </p>
                <BalineseOrnamentDivider tone="gold" className="my-3" />
                <p className="text-[11px] text-[#F2D58B] leading-relaxed">
                  {guide.tagline}
                </p>
                {canNavigateInRole && activeBranch && (
                  <button
                    type="button"
                    onClick={() => onNavigateTab?.(activeBranch.targetTab)}
                    className="mt-3 w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#112238] bg-[#F2D58B] hover:bg-[#E6C77A] rounded-lg transition-colors"
                  >
                    Buka Cabang Terpilih
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>

              <div className="hidden lg:block w-full mt-2" aria-hidden="true">
                <svg viewBox="0 0 320 44" className="w-full h-11 overflow-visible">
                  <path
                    d="M 10 22 C 80 22, 100 8, 160 8 C 220 8, 240 22, 310 22"
                    fill="none"
                    stroke="#C99A3B"
                    strokeWidth="1.5"
                    strokeDasharray="4 3"
                  />
                  <circle cx="10" cy="22" r="4" fill={guide.branches[2]?.accentHex ?? '#1D4ED8'} />
                  <circle cx="310" cy="22" r="4" fill={guide.branches[3]?.accentHex ?? '#112238'} />
                  <circle cx="160" cy="8" r="4.5" fill="#112238" />
                </svg>
              </div>
            </div>

            {/* Right 2 Branches (Branches 1 & 3) */}
            <div className="lg:col-span-4 space-y-4">
              {[guide.branches[1], guide.branches[3]].map((branch) => {
                if (!branch) return null;
                const isActive = activeBranch?.id === branch.id;
                return (
                  <button
                    key={branch.id}
                    type="button"
                    onClick={() => setSelectedBranchId(branch.id)}
                    className={`w-full text-left rounded-xl p-4 border transition-all bg-white ${
                      isActive
                        ? 'border-[#112238] ring-2 ring-[#C99A3B]/45 shadow-sm'
                        : 'border-[#E7E0D3] hover:border-[#C99A3B]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="text-xs font-bold"
                        style={{ color: branch.accentHex }}
                      >
                        {branch.title}
                      </span>
                      <span className="text-[11px] font-mono text-slate-500">
                        {branch.nodes.length} simpul
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 mt-0.5">{branch.subtitle}</p>
                    <ul className="mt-2.5 space-y-1.5">
                      {branch.nodes.map((node) => (
                        <li
                          key={node}
                          className="flex items-start gap-2 text-xs text-slate-800"
                        >
                          <span
                            className="w-1.5 h-1.5 rounded-full mt-1.5 shrink-0"
                            style={{ backgroundColor: branch.accentHex }}
                          />
                          <span>{node}</span>
                        </li>
                      ))}
                    </ul>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 2: STEP-BY-STEP ROLE TUTORIAL */}
      <section className="bg-white border border-[#E7E0D3] rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <BookOpenCheck className="w-4 h-4 text-[#B6862C]" aria-hidden="true" />
            <h2 className="text-base font-bold text-[#112238]">
              Tutorial Langkah demi Langkah — {guide.shortTitle}
            </h2>
          </div>
          <div className="relative w-full sm:w-64 print:hidden">
            <Search
              className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={tutorialQuery}
              onChange={(e) => setTutorialQuery(e.target.value)}
              placeholder="Cari topik panduan..."
              aria-label="Cari topik panduan"
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-[#FAF8F4] border border-[#D8CEBC] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#C99A3B]"
            />
          </div>
        </div>

        <div className="space-y-4">
          {filteredTutorials.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#D8CEBC] p-6 text-center space-y-2">
              <p className="text-sm font-semibold text-[#112238]">Topik panduan tidak ditemukan.</p>
              <button
                type="button"
                onClick={() => setTutorialQuery('')}
                className="px-3 py-1.5 text-xs font-semibold text-white bg-[#112238] rounded-lg cursor-pointer"
              >
                Tampilkan Semua Langkah
              </button>
            </div>
          ) : (
            filteredTutorials.map((step) => {
              const isDone = Boolean(checkedSteps[String(step.stepNumber)]);
              return (
            <article
              key={step.stepNumber}
              className={`rounded-xl border p-4 sm:p-5 space-y-3 transition-colors ${
                isDone
                  ? 'border-emerald-300 bg-emerald-50/40'
                  : 'border-[#E7E0D3] bg-[#FAF8F4]/70'
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => toggleStepDone(step.stepNumber)}
                    aria-pressed={isDone}
                    title={isDone ? 'Tandai belum dipelajari' : 'Tandai sudah dipahami'}
                    className={`w-8 h-8 rounded-lg font-mono text-xs font-bold flex items-center justify-center shrink-0 tabular-nums cursor-pointer transition-colors ${
                      isDone
                        ? 'bg-emerald-700 text-white'
                        : 'bg-[#112238] text-[#F2D58B] hover:bg-[#1B3352]'
                    }`}
                  >
                    {isDone ? '✓' : String(step.stepNumber).padStart(2, '0')}
                  </button>
                  <div>
                    <h3 className="text-sm sm:text-base font-bold text-[#112238]">
                      {step.title}
                    </h3>
                    <p className="text-xs text-slate-600">{step.summary}</p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 self-start sm:self-center shrink-0 print:hidden">
                  <button
                    type="button"
                    onClick={() => toggleStepDone(step.stepNumber)}
                    className={`px-2.5 py-1.5 text-[11px] font-semibold rounded-lg border cursor-pointer ${
                      isDone
                        ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
                        : 'bg-white text-slate-600 border-[#D8CEBC] hover:bg-slate-50'
                    }`}
                  >
                    {isDone ? 'Sudah Dipahami' : 'Tandai Selesai'}
                  </button>
                {canNavigateInRole && (
                  <button
                    type="button"
                    onClick={() => onNavigateTab?.(step.targetTab)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#112238] bg-white border border-[#D8CEBC] hover:bg-[#F2EDE2] rounded-lg self-start sm:self-center shrink-0 print:hidden"
                  >
                    <span>{step.targetLabel}</span>
                    <ArrowRight className="w-3.5 h-3.5 text-[#9A6B16]" aria-hidden="true" />
                  </button>
                )}
                </div>
              </div>

              <ul className="space-y-1.5 pl-1">
                {step.details.map((line) => (
                  <li
                    key={line}
                    className="flex items-start gap-2 text-xs sm:text-sm text-slate-800 leading-relaxed"
                  >
                    <CheckCircle2
                      className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>

              <div className="flex items-start gap-2 rounded-lg bg-white border border-[#E7E0D3] px-3.5 py-2.5 text-xs text-slate-700">
                <Lightbulb
                  className="w-4 h-4 text-[#B6862C] shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <span>
                  <span className="font-semibold text-[#112238]">Tips:</span> {step.tip}
                </span>
              </div>
            </article>
              );
            })
          )}
        </div>
      </section>

      {/* SECTION 3: TRIANGLE INTEGRATION OVERVIEW */}
      <section className="bg-[#112238] text-slate-100 rounded-2xl p-5 sm:p-6 border border-[#1E3554]">
        <h2 className="text-sm font-bold text-[#F2D58B]">
          Siklus Integrasi Program HITS v1.4 (Triangle System)
        </h2>
        <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div className="rounded-xl bg-[#182E4B] border border-[#274368] p-3.5">
            <div className="font-bold text-white">1. Siswa Praktik</div>
            <p className="text-slate-300 mt-1 leading-relaxed">
              Check-in/out GPS &amp; QR (06:00–24:00, maks. 250 m), jurnal periode 5 hari sejak absen pertama, dan koordinasi pembimbing.
            </p>
          </div>
          <div className="rounded-xl bg-[#182E4B] border border-[#274368] p-3.5">
            <div className="font-bold text-white">2. Admin Tempat Praktik</div>
            <p className="text-slate-300 mt-1 leading-relaxed">
              Kelola profil lokasi &amp; Google View, validasi absensi/jurnal tahap 1, nilai kompetensi 1–5, dan buka kunci absen (maks. 3x).
            </p>
          </div>
          <div className="rounded-xl bg-[#182E4B] border border-[#274368] p-3.5">
            <div className="font-bold text-white">3. Guru Pembimbing</div>
            <p className="text-slate-300 mt-1 leading-relaxed">
              Tempatkan siswa bimbingan, isi jurnal kunjungan &amp; observasi 1–5, validasi pasca-industri, tangani warning, dan buka kunci 3x.
            </p>
          </div>
          <div className="rounded-xl bg-[#182E4B] border border-[#274368] p-3.5">
            <div className="font-bold text-white">4. Super Admin Sekolah</div>
            <p className="text-slate-300 mt-1 leading-relaxed">
              Kelola akun, master lokasi &amp; Google View, audit seluruh perubahan data, simulasi peran uji coba, dan backup tahunan.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
};
