import React, { useMemo, useState } from 'react';
import {
  Building2,
  ChevronDown,
  ChevronUp,
  GraduationCap,
  Search,
  UserCheck,
  Users,
} from 'lucide-react';
import {
  formatRatioCounter,
  getRatioGapBreakdown,
  type ProgressBreakdownRow,
  type ProgressCountingSummary,
  type RatioCounter,
} from '../../domain/rules';
import type { RoleCode } from '../../domain/types';

type BreakdownTab = 'student' | 'teacher' | 'admin' | 'location';

function RatioMiniBar({ counter }: { counter: RatioCounter }) {
  const denom = Math.max(counter.expected, counter.created, 1);
  const createdPct = Math.min(100, (counter.created / denom) * 100);
  const adminPct = Math.min(100, (counter.adminValidated / denom) * 100);
  const teacherPct = Math.min(100, (counter.teacherValidated / denom) * 100);

  return (
    <div
      className="relative h-2 w-full rounded-full bg-slate-200 overflow-hidden"
      title={`Dibuat: ${counter.created} · Val. Admin: ${counter.adminValidated} · Val. Guru: ${counter.teacherValidated} · Seharusnya: ${counter.expected}`}
    >
      <div
        className="absolute inset-y-0 left-0 bg-amber-400/90 transition-all"
        style={{ width: `${createdPct}%` }}
      />
      <div
        className="absolute inset-y-0 left-0 bg-sky-500 transition-all"
        style={{ width: `${adminPct}%` }}
      />
      <div
        className="absolute inset-y-0 left-0 bg-emerald-600 transition-all"
        style={{ width: `${teacherPct}%` }}
      />
    </div>
  );
}

function RatioCell({
  counter,
  label,
}: {
  counter: RatioCounter;
  label: 'Jurnal' | 'Absen';
}) {
  const gap = getRatioGapBreakdown(counter);
  const toneClass =
    gap.missingCreate > 0
      ? 'text-[#7A2F35] bg-[#FCF7F6] border-[#E3C9C5]'
      : gap.pendingAdmin > 0 || gap.pendingTeacher > 0
      ? 'text-[#6E4D14] bg-[#FCF8EE] border-[#E6D4AA]'
      : 'text-emerald-800 bg-emerald-50 border-emerald-200';

  const gapParts: string[] = [];
  if (gap.missingCreate > 0) gapParts.push(`${gap.missingCreate} blm buat`);
  if (gap.pendingAdmin > 0) gapParts.push(`${gap.pendingAdmin} blm val. admin`);
  if (gap.pendingTeacher > 0) gapParts.push(`${gap.pendingTeacher} blm val. guru`);

  return (
    <div className="space-y-1 min-w-[148px]">
      <div className="flex items-center gap-1.5">
        <span
          className={`inline-flex items-center px-2 py-0.5 rounded border font-mono text-xs font-bold tabular-nums ${toneClass}`}
          title={`${label} ${formatRatioCounter(counter)} (dibuat/val.admin/val.guru/seharusnya)`}
        >
          {formatRatioCounter(counter)}
        </span>
      </div>
      <RatioMiniBar counter={counter} />
      <p className="text-[10px] text-slate-600 leading-tight">
        {gapParts.length > 0 ? gapParts.join(' · ') : 'Lengkap & sah'}
      </p>
    </div>
  );
}

export const ProgressCountingStrip: React.FC<{
  summary: ProgressCountingSummary;
  role: RoleCode;
}> = ({ summary, role }) => {
  const isStudent = role === 'siswa';
  const [expanded, setExpanded] = useState(false);
  const [activeTab, setActiveTab] = useState<BreakdownTab>('student');
  const [search, setSearch] = useState('');

  const jrnGap = getRatioGapBreakdown(summary.totals.journal);
  const attGap = getRatioGapBreakdown(summary.totals.attendance);

  const tabs: Array<{
    id: BreakdownTab;
    label: string;
    count: number;
    icon: React.FC<{ className?: string }>;
    rows: ProgressBreakdownRow[];
  }> = [
    {
      id: 'student',
      label: 'Per Siswa',
      count: summary.byStudent.length,
      icon: GraduationCap,
      rows: summary.byStudent,
    },
    {
      id: 'teacher',
      label: 'Per Guru',
      count: summary.byTeacher.length,
      icon: Users,
      rows: summary.byTeacher,
    },
    {
      id: 'admin',
      label: 'Per Admin',
      count: summary.byAdmin.length,
      icon: UserCheck,
      rows: summary.byAdmin,
    },
    {
      id: 'location',
      label: 'Per Tempat Praktik',
      count: summary.byLocation.length,
      icon: Building2,
      rows: summary.byLocation,
    },
  ];

  const currentTabObj = tabs.find((t) => t.id === activeTab) ?? tabs[0];
  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return currentTabObj.rows;
    return currentTabObj.rows.filter(
      (r) =>
        r.label.toLowerCase().includes(q) ||
        (r.subLabel ?? '').toLowerCase().includes(q)
    );
  }, [currentTabObj.rows, search]);

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 space-y-3">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 flex-1">
          {/* Journal Total Ratio Card */}
          <div className="rounded-lg bg-white border border-slate-200 px-3 py-2.5 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wide text-slate-600">
                Counting Jurnal
              </span>
              <span className="font-mono text-sm font-bold text-[#112238] tabular-nums">
                {formatRatioCounter(summary.totals.journal)}
              </span>
            </div>
            <RatioMiniBar counter={summary.totals.journal} />
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[10px] text-slate-600">
              <span>
                <strong className="text-slate-800">{summary.totals.journal.created}</strong> dibuat
              </span>
              <span>
                <strong className="text-sky-700">{summary.totals.journal.adminValidated}</strong> val. admin
              </span>
              <span>
                <strong className="text-emerald-700">{summary.totals.journal.teacherValidated}</strong> val. guru
              </span>
              <span>
                / <strong className="text-slate-900">{summary.totals.journal.expected}</strong> seharusnya
              </span>
              {jrnGap.missingCreate > 0 && (
                <span className="text-[#7A2F35] font-semibold">
                  ({jrnGap.missingCreate} belum dibuat)
                </span>
              )}
            </div>
          </div>

          {/* Attendance Total Ratio Card */}
          <div className="rounded-lg bg-white border border-slate-200 px-3 py-2.5 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wide text-slate-600">
                Counting Absen
              </span>
              <span className="font-mono text-sm font-bold text-[#112238] tabular-nums">
                {formatRatioCounter(summary.totals.attendance)}
              </span>
            </div>
            <RatioMiniBar counter={summary.totals.attendance} />
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[10px] text-slate-600">
              <span>
                <strong className="text-slate-800">{summary.totals.attendance.created}</strong> tercatat
              </span>
              <span>
                <strong className="text-sky-700">{summary.totals.attendance.adminValidated}</strong> val. admin
              </span>
              <span>
                <strong className="text-emerald-700">{summary.totals.attendance.teacherValidated}</strong> val. guru
              </span>
              <span>
                / <strong className="text-slate-900">{summary.totals.attendance.expected}</strong> seharusnya
              </span>
              {attGap.missingCreate > 0 && (
                <span className="text-[#7A2F35] font-semibold">
                  ({attGap.missingCreate} belum absen)
                </span>
              )}
            </div>
          </div>
        </div>

        {!isStudent && (
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold text-[#112238] bg-white border border-slate-300 hover:bg-slate-100 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            aria-expanded={expanded}
          >
            <span>{expanded ? 'Tutup Rincian' : 'Rincian Per Siswa / Guru / Admin / Lokasi'}</span>
            {expanded ? (
              <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
            )}
          </button>
        )}
      </div>

      {/* Notation Legend */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-600 px-0.5">
        <span>
          Format rasio: <strong className="font-mono text-slate-800">4/3/2/6</strong> ={' '}
          <strong>4</strong> dibuat/tercatat · <strong>3</strong> validasi admin ·{' '}
          <strong>2</strong> validasi guru · dari <strong>6</strong> seharusnya.
        </span>
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-amber-400" aria-hidden="true" />
            Dibuat
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-sky-500" aria-hidden="true" />
            Val. Admin
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-emerald-600" aria-hidden="true" />
            Val. Guru
          </span>
        </div>
      </div>

      {/* Expanded Breakdown Panel */}
      {!isStudent && expanded && (
        <div className="rounded-lg bg-white border border-slate-200 overflow-hidden">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-3 py-2.5 border-b border-slate-200 bg-slate-50">
            <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Kategori rincian counting">
              {tabs.map((tab) => {
                const Icon = tab.icon;
                const active = tab.id === activeTab;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => {
                      setActiveTab(tab.id);
                      setSearch('');
                    }}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#112238] text-white'
                        : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{tab.label}</span>
                    <span
                      className={`px-1.5 rounded text-[10px] font-mono tabular-nums ${
                        active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>

            {currentTabObj.rows.length > 5 && (
              <div className="relative w-full sm:w-52">
                <Search
                  className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={`Cari ${currentTabObj.label.toLowerCase()}...`}
                  className="w-full pl-8 pr-2.5 py-1 text-xs rounded-md border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>
            )}
          </div>

          <div className="overflow-x-auto max-h-72 overflow-y-auto">
            {filteredRows.length === 0 ? (
              <p className="text-xs text-slate-500 px-4 py-5 text-center">
                Tidak ada data {currentTabObj.label.toLowerCase()} yang cocok.
              </p>
            ) : (
              <table className="w-full text-left text-xs border-collapse">
                <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600 z-10">
                  <tr>
                    <th className="px-3 py-2">
                      {activeTab === 'student'
                        ? 'Siswa'
                        : activeTab === 'teacher'
                        ? 'Guru Pembimbing'
                        : activeTab === 'admin'
                        ? 'Admin Tempat Praktik'
                        : 'Tempat Praktik'}
                    </th>
                    {activeTab !== 'student' && (
                      <th className="px-2.5 py-2 text-center whitespace-nowrap">Siswa</th>
                    )}
                    <th className="px-3 py-2 whitespace-nowrap">
                      Jurnal <span className="font-mono font-normal text-slate-500">(B/A/G/S)</span>
                    </th>
                    <th className="px-3 py-2 whitespace-nowrap">
                      Absen <span className="font-mono font-normal text-slate-500">(T/A/G/S)</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredRows.map((row) => (
                    <tr key={row.key} className="hover:bg-slate-50/70">
                      <td className="px-3 py-2 align-top min-w-[160px]">
                        <div className="font-semibold text-slate-900 leading-snug">
                          {row.label}
                        </div>
                        {row.subLabel && (
                          <div className="text-[11px] text-slate-500 leading-snug">
                            {row.subLabel}
                          </div>
                        )}
                      </td>
                      {activeTab !== 'student' && (
                        <td className="px-2.5 py-2 align-top text-center font-mono font-semibold text-slate-700 tabular-nums">
                          {row.studentCount}
                        </td>
                      )}
                      <td className="px-3 py-2 align-top">
                        <RatioCell counter={row.journal} label="Jurnal" />
                      </td>
                      <td className="px-3 py-2 align-top">
                        <RatioCell counter={row.attendance} label="Absen" />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
