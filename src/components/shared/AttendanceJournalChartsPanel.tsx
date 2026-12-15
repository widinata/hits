import React, { useMemo, useState } from 'react';
import { BarChart3, BookOpen, Calendar, ChevronRight } from 'lucide-react';
import { addDaysIso } from '../../data/seedData';
import type {
  AttendanceRecord,
  DailyJournal,
  PracticeLocation,
  Student,
} from '../../domain/types';

interface AttendanceJournalChartsPanelProps {
  attendance: AttendanceRecord[];
  journals: DailyJournal[];
  students: Student[];
  locations: PracticeLocation[];
  today: string;
  scopeLabel?: string;
  onOpenJournals?: () => void;
}

type DayRange = 7 | 14 | 30;

interface DailyBucket {
  date: string;
  shortLabel: string;
  hadir: number;
  terlambat: number;
  izinSakit: number;
  alpa: number;
  total: number;
  presentRate: number;
}

function formatShortDate(iso: string): string {
  const [, m, d] = iso.split('-');
  return `${d}/${m}`;
}

export const AttendanceJournalChartsPanel: React.FC<AttendanceJournalChartsPanelProps> = ({
  attendance,
  journals,
  students,
  locations,
  today,
  scopeLabel,
  onOpenJournals,
}) => {
  const [rangeDays, setRangeDays] = useState<DayRange>(7);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  const dailyBuckets = useMemo<DailyBucket[]>(() => {
    const startOffset = -(rangeDays - 1);
    const dates: string[] = [];
    for (let i = startOffset; i <= 0; i += 1) {
      dates.push(addDaysIso(today, i));
    }

    const byDate = new Map<string, AttendanceRecord[]>();
    for (const rec of attendance) {
      const list = byDate.get(rec.date) ?? [];
      list.push(rec);
      byDate.set(rec.date, list);
    }

    return dates.map((date) => {
      const recs = byDate.get(date) ?? [];
      let hadir = 0;
      let terlambat = 0;
      let izinSakit = 0;
      let alpa = 0;

      for (const r of recs) {
        if (r.attendanceStatus === 'Hadir') hadir += 1;
        else if (r.attendanceStatus === 'Terlambat') terlambat += 1;
        else if (r.attendanceStatus === 'Izin' || r.attendanceStatus === 'Sakit') izinSakit += 1;
        else if (r.attendanceStatus === 'Alpa') alpa += 1;
      }

      const total = hadir + terlambat + izinSakit + alpa;
      const presentRate =
        total > 0 ? Math.round(((hadir + terlambat) / total) * 100) : 0;

      return {
        date,
        shortLabel: formatShortDate(date),
        hadir,
        terlambat,
        izinSakit,
        alpa,
        total,
        presentRate,
      };
    });
  }, [attendance, rangeDays, today]);

  const activeBucket = useMemo(() => {
    if (selectedDate) {
      const found = dailyBuckets.find((b) => b.date === selectedDate);
      if (found) return found;
    }
    const lastWithData = [...dailyBuckets].reverse().find((b) => b.total > 0);
    return lastWithData ?? dailyBuckets[dailyBuckets.length - 1];
  }, [dailyBuckets, selectedDate]);

  const maxDailyTotal = useMemo(() => {
    const m = Math.max(...dailyBuckets.map((b) => b.total), 1);
    return m;
  }, [dailyBuckets]);

  const journalStats = useMemo(() => {
    let submitted = 0;
    let reviewedByAdmin = 0;
    let revisionRequired = 0;
    let completed = 0;
    let draft = 0;

    for (const j of journals) {
      if (j.status === 'Submitted') submitted += 1;
      else if (j.status === 'Reviewed by Admin') reviewedByAdmin += 1;
      else if (j.status === 'Revision Required') revisionRequired += 1;
      else if (j.status === 'Completed' || j.status === 'Reviewed by Teacher') completed += 1;
      else draft += 1;
    }

    const totalPending = submitted + reviewedByAdmin + revisionRequired;
    const totalAll = journals.length;

    const pendingQueue = journals.filter(
      (j) =>
        j.status === 'Submitted' ||
        j.status === 'Reviewed by Admin' ||
        j.status === 'Revision Required'
    );

    const byLocationMap = new Map<
      string,
      { locationId: string; locationName: string; adminQueue: number; teacherQueue: number; revisionQueue: number }
    >();

    for (const j of pendingQueue) {
      const loc = locations.find((l) => l.id === j.locationId);
      const key = loc?.id ?? j.locationId;
      const current = byLocationMap.get(key) ?? {
        locationId: key,
        locationName: loc?.name ?? 'Lokasi Praktik',
        adminQueue: 0,
        teacherQueue: 0,
        revisionQueue: 0,
      };
      if (j.status === 'Submitted') current.adminQueue += 1;
      else if (j.status === 'Reviewed by Admin') current.teacherQueue += 1;
      else if (j.status === 'Revision Required') current.revisionQueue += 1;
      byLocationMap.set(key, current);
    }

    const byLocation = Array.from(byLocationMap.values())
      .map((item) => ({
        ...item,
        total: item.adminQueue + item.teacherQueue + item.revisionQueue,
      }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 5);

    const maxLocPending = Math.max(...byLocation.map((l) => l.total), 1);

    const recentPendingStudents = pendingQueue.slice(0, 4).map((j) => {
      const stu = students.find((s) => s.id === j.studentId);
      return {
        id: j.id,
        studentName: stu?.name ?? j.studentId,
        date: j.date,
        status: j.status,
      };
    });

    return {
      submitted,
      reviewedByAdmin,
      revisionRequired,
      completed,
      draft,
      totalPending,
      totalAll,
      byLocation,
      maxLocPending,
      recentPendingStudents,
    };
  }, [journals, locations, students]);

  // SVG chart coordinate math for Daily Attendance Trends
  const svgW = 620;
  const svgH = 220;
  const padL = 34;
  const padR = 16;
  const padT = 18;
  const padB = 34;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;
  const slotW = plotW / Math.max(dailyBuckets.length, 1);
  const barW = Math.max(8, Math.min(28, slotW * 0.58));

  const yTicks = useMemo(() => {
    const step = Math.max(1, Math.ceil(maxDailyTotal / 3));
    const vals: number[] = [];
    for (let v = 0; v <= maxDailyTotal; v += step) {
      vals.push(v);
    }
    if (vals[vals.length - 1] < maxDailyTotal) vals.push(maxDailyTotal);
    return vals;
  }, [maxDailyTotal]);

  const yMax = yTicks[yTicks.length - 1] || 1;

  const trendPath = useMemo(() => {
    const pts = dailyBuckets
      .map((b, idx) => {
        if (b.total === 0) return null;
        const cx = padL + idx * slotW + slotW / 2;
        const cy = padT + plotH - (b.presentRate / 100) * plotH;
        return { cx, cy };
      })
      .filter((p): p is { cx: number; cy: number } => p !== null);

    if (pts.length < 2) return '';
    return pts
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.cx.toFixed(1)} ${p.cy.toFixed(1)}`)
      .join(' ');
  }, [dailyBuckets, padL, padT, plotH, slotW]);

  const labelStep = rangeDays === 7 ? 1 : rangeDays === 14 ? 2 : 5;

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
      {/* LEFT: Daily Attendance Trends */}
      <section
        aria-label="Visualisasi Tren Absensi Harian"
        className="xl:col-span-7 bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-blue-700" aria-hidden="true" />
              <h2 className="text-base font-semibold text-slate-900">
                Tren Absensi Harian
              </h2>
            </div>
            <p className="text-xs text-slate-600 mt-0.5">
              Distribusi kehadiran, keterlambatan, izin/sakit, dan alpa per hari
              {scopeLabel ? ` · ${scopeLabel}` : ''}
            </p>
          </div>

          <div
            role="group"
            aria-label="Rentang hari tren absensi"
            className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start shrink-0"
          >
            {([7, 14, 30] as DayRange[]).map((days) => (
              <button
                key={days}
                type="button"
                onClick={() => {
                  setRangeDays(days);
                  setSelectedDate(null);
                }}
                className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  rangeDays === days
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {days} Hari
              </button>
            ))}
          </div>
        </div>

        {/* SVG Stacked Bar + Present Rate Line */}
        <div className="w-full overflow-x-auto">
          <svg
            viewBox={`0 0 ${svgW} ${svgH}`}
            className="w-full min-w-[440px] h-56 select-none"
            role="img"
            aria-label={`Grafik tren absensi ${rangeDays} hari terakhir`}
          >
            {/* Horizontal grid lines */}
            {yTicks.map((val) => {
              const y = padT + plotH - (val / yMax) * plotH;
              return (
                <g key={val}>
                  <line
                    x1={padL}
                    x2={svgW - padR}
                    y1={y}
                    y2={y}
                    stroke="#e2e8f0"
                    strokeDasharray={val === 0 ? undefined : '3 3'}
                    strokeWidth={1}
                  />
                  <text
                    x={padL - 8}
                    y={y + 4}
                    textAnchor="end"
                    className="fill-slate-500 text-[10px] font-mono tabular-nums"
                  >
                    {val}
                  </text>
                </g>
              );
            })}

            {/* Stacked Daily Bars */}
            {dailyBuckets.map((b, idx) => {
              const x = padL + idx * slotW + (slotW - barW) / 2;
              const isSelected = activeBucket?.date === b.date;

              const hHadir = (b.hadir / yMax) * plotH;
              const hTelat = (b.terlambat / yMax) * plotH;
              const hIzin = (b.izinSakit / yMax) * plotH;
              const hAlpa = (b.alpa / yMax) * plotH;

              const yHadir = padT + plotH - hHadir;
              const yTelat = yHadir - hTelat;
              const yIzin = yTelat - hIzin;
              const yAlpa = yIzin - hAlpa;

              return (
                <g
                  key={b.date}
                  onMouseEnter={() => setSelectedDate(b.date)}
                  onClick={() => setSelectedDate(b.date)}
                  className="cursor-pointer"
                >
                  {/* Hover/Selection highlight column */}
                  <rect
                    x={padL + idx * slotW + 2}
                    y={padT}
                    width={Math.max(slotW - 4, 4)}
                    height={plotH}
                    rx={4}
                    fill={isSelected ? 'var(--th-surface-muted, #f1f5f9)' : 'transparent'}
                  />

                  {b.total === 0 ? (
                    <rect
                      x={x}
                      y={padT + plotH - 2}
                      width={barW}
                      height={2}
                      rx={1}
                      fill="#cbd5e1"
                    />
                  ) : (
                    <>
                      {b.hadir > 0 && (
                        <rect
                          x={x}
                          y={yHadir}
                          width={barW}
                          height={hHadir}
                          rx={b.terlambat + b.izinSakit + b.alpa === 0 ? 3 : 0}
                          fill="#16a34a"
                        />
                      )}
                      {b.terlambat > 0 && (
                        <rect
                          x={x}
                          y={yTelat}
                          width={barW}
                          height={hTelat}
                          rx={b.izinSakit + b.alpa === 0 ? 3 : 0}
                          fill="var(--th-accent, #d97706)"
                        />
                      )}
                      {b.izinSakit > 0 && (
                        <rect
                          x={x}
                          y={yIzin}
                          width={barW}
                          height={hIzin}
                          rx={b.alpa === 0 ? 3 : 0}
                          fill="var(--th-primary, #2563eb)"
                        />
                      )}
                      {b.alpa > 0 && (
                        <rect
                          x={x}
                          y={yAlpa}
                          width={barW}
                          height={hAlpa}
                          rx={3}
                          fill="var(--th-danger, #dc2626)"
                        />
                      )}
                    </>
                  )}

                  {(idx % labelStep === 0 || idx === dailyBuckets.length - 1) && (
                    <text
                      x={padL + idx * slotW + slotW / 2}
                      y={svgH - 10}
                      textAnchor="middle"
                      className={`text-[10px] font-mono tabular-nums ${
                        isSelected ? 'fill-slate-900 font-semibold' : 'fill-slate-500'
                      }`}
                    >
                      {b.shortLabel}
                    </text>
                  )}
                </g>
              );
            })}

            {/* Present-rate overlay polyline */}
            {trendPath && (
              <path
                d={trendPath}
                fill="none"
                stroke="var(--th-primary, #1E3A8A)"
                strokeWidth={1.75}
                strokeLinejoin="round"
                strokeLinecap="round"
                pointerEvents="none"
              />
            )}
            {dailyBuckets.map((b, idx) => {
              if (b.total === 0) return null;
              const cx = padL + idx * slotW + slotW / 2;
              const cy = padT + plotH - (b.presentRate / 100) * plotH;
              const isSelected = activeBucket?.date === b.date;
              return (
                <circle
                  key={`pt-${b.date}`}
                  cx={cx}
                  cy={cy}
                  r={isSelected ? 4.2 : 2.6}
                  fill={isSelected ? 'var(--th-accent, #F59E0B)' : 'var(--th-primary, #1E3A8A)'}
                  stroke="#ffffff"
                  strokeWidth={1.2}
                  pointerEvents="none"
                />
              );
            })}
          </svg>
        </div>

        {/* Legend + Inspected Day Detail */}
        <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-emerald-600 inline-block" aria-hidden="true" />
              Hadir
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-amber-600 inline-block" aria-hidden="true" />
              Terlambat
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-blue-600 inline-block" aria-hidden="true" />
              Izin/Sakit
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-red-600 inline-block" aria-hidden="true" />
              Alpa
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-0.5 bg-slate-900 inline-block" aria-hidden="true" />
              % Hadir
            </span>
          </div>

          {activeBucket && (
            <div className="flex flex-wrap items-center gap-2 font-mono tabular-nums text-slate-700 bg-slate-50 px-3 py-1.5 rounded-lg">
              <Calendar className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
              <span className="font-semibold text-slate-900">{activeBucket.date}</span>
              <span>·</span>
              <span>H:{activeBucket.hadir}</span>
              <span>T:{activeBucket.terlambat}</span>
              <span>I/S:{activeBucket.izinSakit}</span>
              <span>A:{activeBucket.alpa}</span>
              <span>·</span>
              <span className="font-semibold text-blue-700">
                {activeBucket.total > 0 ? `${activeBucket.presentRate}%` : 'Nihil'}
              </span>
            </div>
          )}
        </div>
      </section>

      {/* RIGHT: Pending Journal Approvals Chart */}
      <section
        aria-label="Visualisasi Antrean Persetujuan Jurnal"
        className="xl:col-span-5 bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between space-y-4"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-amber-600" aria-hidden="true" />
              <h2 className="text-base font-semibold text-slate-900">
                Antrean Persetujuan Jurnal
              </h2>
            </div>
            <p className="text-xs text-slate-600 mt-0.5">
              Status review admin industri, evaluasi guru, dan revisi siswa
            </p>
          </div>
          <div className="text-right shrink-0">
            <span className="text-2xl font-bold font-mono tabular-nums text-amber-700 block leading-none">
              {journalStats.totalPending}
            </span>
            <span className="text-[11px] text-slate-500 mt-1 block">
              dari {journalStats.totalAll} jurnal
            </span>
          </div>
        </div>

        {journalStats.totalAll === 0 ? (
          <div className="py-8 text-center text-xs text-slate-600 bg-slate-50 rounded-lg">
            Belum ada jurnal harian yang dikirimkan siswa pada cakupan ini.
          </div>
        ) : (
          <div className="space-y-4">
            {/* Proportional Stacked Workflow SVG Bar */}
            <div>
              <div className="flex items-center justify-between text-xs text-slate-600 mb-1.5">
                <span>Proporsi Status Alur Jurnal</span>
                <span className="font-mono tabular-nums font-semibold text-slate-900">
                  {journalStats.totalAll > 0
                    ? `${Math.round((journalStats.completed / journalStats.totalAll) * 100)}% selesai`
                    : '0%'}
                </span>
              </div>
              <svg
                viewBox="0 0 400 18"
                className="w-full h-4 rounded-md overflow-hidden bg-slate-100"
                role="img"
                aria-label="Distribusi status persetujuan jurnal"
              >
                {(() => {
                  const total = Math.max(journalStats.totalAll, 1);
                  const segments = [
                    { count: journalStats.submitted, fill: 'var(--th-accent, #d97706)' },
                    { count: journalStats.reviewedByAdmin, fill: 'var(--th-primary, #2563eb)' },
                    { count: journalStats.revisionRequired, fill: 'var(--th-danger, #dc2626)' },
                    { count: journalStats.completed, fill: '#16a34a' },
                    { count: journalStats.draft, fill: '#94a3b8' },
                  ];
                  let cursorX = 0;
                  return segments.map((seg, i) => {
                    if (seg.count <= 0) return null;
                    const w = (seg.count / total) * 400;
                    const x = cursorX;
                    cursorX += w;
                    return (
                      <rect
                        key={i}
                        x={x}
                        y={0}
                        width={w}
                        height={18}
                        fill={seg.fill}
                      />
                    );
                  });
                })()}
              </svg>
            </div>

            {/* Stage Horizontal Bar Breakdown */}
            <div className="space-y-2.5">
              {[
                {
                  label: 'Menunggu Review Admin Industri',
                  count: journalStats.submitted,
                  color: 'bg-amber-600',
                  textColor: 'text-amber-700',
                },
                {
                  label: 'Menunggu Evaluasi Guru',
                  count: journalStats.reviewedByAdmin,
                  color: 'bg-blue-600',
                  textColor: 'text-blue-700',
                },
                {
                  label: 'Perlu Revisi Siswa',
                  count: journalStats.revisionRequired,
                  color: 'bg-red-600',
                  textColor: 'text-red-700',
                },
                {
                  label: 'Selesai / Tervalidasi',
                  count: journalStats.completed,
                  color: 'bg-emerald-600',
                  textColor: 'text-emerald-700',
                },
              ].map((row) => {
                const pct =
                  journalStats.totalAll > 0
                    ? Math.round((row.count / journalStats.totalAll) * 100)
                    : 0;
                return (
                  <div key={row.label} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-700 truncate pr-2">{row.label}</span>
                      <span className={`font-mono tabular-nums font-semibold shrink-0 ${row.textColor}`}>
                        {row.count} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full ${row.color} rounded-full`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Pending Breakdown by Location (if multiple or > 0) */}
            {journalStats.byLocation.length > 0 && (
              <div className="pt-3 border-t border-slate-100 space-y-2">
                <span className="text-xs font-semibold text-slate-900 block">
                  Jurnal Tertunda per Tempat Praktik
                </span>
                <div className="space-y-2">
                  {journalStats.byLocation.map((loc) => (
                    <div key={loc.locationId} className="space-y-1">
                      <div className="flex items-center justify-between text-xs gap-2">
                        <span className="text-slate-700 truncate">{loc.locationName}</span>
                        <span className="font-mono tabular-nums text-slate-900 font-semibold shrink-0">
                          {loc.total} tertunda
                        </span>
                      </div>
                      <div className="h-2 bg-slate-100 rounded-full overflow-hidden flex">
                        {loc.adminQueue > 0 && (
                          <div
                            className="h-full bg-amber-600"
                            style={{
                              width: `${(loc.adminQueue / journalStats.maxLocPending) * 100}%`,
                            }}
                            title={`Review Admin: ${loc.adminQueue}`}
                          />
                        )}
                        {loc.teacherQueue > 0 && (
                          <div
                            className="h-full bg-blue-600"
                            style={{
                              width: `${(loc.teacherQueue / journalStats.maxLocPending) * 100}%`,
                            }}
                            title={`Evaluasi Guru: ${loc.teacherQueue}`}
                          />
                        )}
                        {loc.revisionQueue > 0 && (
                          <div
                            className="h-full bg-red-600"
                            style={{
                              width: `${(loc.revisionQueue / journalStats.maxLocPending) * 100}%`,
                            }}
                            title={`Revisi Siswa: ${loc.revisionQueue}`}
                          />
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2 text-xs">
          <span className="text-slate-600">
            {journalStats.totalPending > 0
              ? `${journalStats.submitted + journalStats.reviewedByAdmin} menunggu tindakan review`
              : 'Semua jurnal terkirim sudah selesai ditinjau'}
          </span>
          {onOpenJournals && (
            <button
              type="button"
              onClick={onOpenJournals}
              className="inline-flex items-center gap-1 font-semibold text-blue-700 hover:underline whitespace-nowrap shrink-0"
            >
              Buka Antrean Jurnal
              <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </section>
    </div>
  );
};
