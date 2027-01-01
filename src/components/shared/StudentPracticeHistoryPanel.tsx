import React, { useMemo } from 'react';
import { Building2, CalendarDays, Eye, Star } from 'lucide-react';
import {
  calculateAttendanceSummary,
  computeCompetencyAverages,
  computeJournalStarSummary,
} from '../../domain/rules';
import type {
  AttendanceRecord,
  AttendanceValidation,
  DailyJournal,
  JournalReview,
  PracticeAdmin,
  PracticeLocation,
  StudentPlacement,
  SystemSettings,
  Teacher,
} from '../../domain/types';
import { EmptyState } from './EmptyState';
import { StatusLabel } from './StatusLabel';

interface StudentPracticeHistoryPanelProps {
  placements: StudentPlacement[];
  locations: PracticeLocation[];
  teachers: Teacher[];
  practiceAdmins: PracticeAdmin[];
  attendanceRecords: AttendanceRecord[];
  attendanceValidations: AttendanceValidation[];
  dailyJournals: DailyJournal[];
  journalReviews: JournalReview[];
  settings: SystemSettings;
  today: string;
  onInspectLocation?: (locationId: string) => void;
}

const formatPeriodDate = (isoDate: string): string => {
  const dt = new Date(`${isoDate}T12:00:00Z`);
  if (Number.isNaN(dt.getTime())) return isoDate;
  return dt.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Makassar',
  });
};

export const StudentPracticeHistoryPanel: React.FC<StudentPracticeHistoryPanelProps> = ({
  placements,
  locations,
  teachers,
  practiceAdmins,
  attendanceRecords,
  attendanceValidations,
  dailyJournals,
  journalReviews,
  settings,
  today,
  onInspectLocation,
}) => {
  const historyRows = useMemo(() => {
    const sorted = [...placements].sort((a, b) => {
      if (a.status === 'Aktif' && b.status !== 'Aktif') return -1;
      if (b.status === 'Aktif' && a.status !== 'Aktif') return 1;
      return b.startDate.localeCompare(a.startDate);
    });

    return sorted.map((plc) => {
      const location = locations.find((l) => l.id === plc.locationId) ?? null;
      const teacher = teachers.find((t) => t.id === plc.teacherId) ?? null;
      const admin =
        practiceAdmins.find((a) => a.id === plc.practiceAdminId) ??
        practiceAdmins.find((a) => a.locationId === plc.locationId) ??
        null;

      const attRows = attendanceRecords.filter(
        (a) => a.placementId === plc.id || (!a.placementId && a.locationId === plc.locationId)
      );
      const attSummary = calculateAttendanceSummary(attRows, {
        countLateAsPresent: settings.countLateAsPresent,
        excludeExcusedFromDenominator: settings.excludeExcusedFromDenominator,
        referenceDate: today,
      });

      const attIdSet = new Set(attRows.map((a) => a.id));
      const valRows = attendanceValidations.filter((v) => attIdSet.has(v.attendanceId));
      const compAvg = computeCompetencyAverages(valRows);

      const jrnRows = dailyJournals.filter(
        (j) => j.placementId === plc.id || (!j.placementId && j.locationId === plc.locationId)
      );
      const submittedJrns = jrnRows.filter((j) => j.status !== 'Draft');
      const starValues: number[] = [];
      for (const jrn of jrnRows) {
        const jRevs = journalReviews.filter((r) => r.journalId === jrn.id);
        const s = computeJournalStarSummary(jRevs);
        if (s.avgStar !== null) starValues.push(s.avgStar);
      }
      const avgJournalStar =
        starValues.length > 0
          ? Number((starValues.reduce((sum, v) => sum + v, 0) / starValues.length).toFixed(1))
          : null;

      return {
        placement: plc,
        location,
        teacher,
        admin,
        attSummary,
        compAvg,
        journalCount: submittedJrns.length,
        avgJournalStar,
      };
    });
  }, [
    placements,
    locations,
    teachers,
    practiceAdmins,
    attendanceRecords,
    attendanceValidations,
    dailyJournals,
    journalReviews,
    settings.countLateAsPresent,
    settings.excludeExcusedFromDenominator,
    today,
  ]);

  const overallSummary = useMemo(() => {
    const overallAtt = calculateAttendanceSummary(attendanceRecords, {
      countLateAsPresent: settings.countLateAsPresent,
      excludeExcusedFromDenominator: settings.excludeExcusedFromDenominator,
      referenceDate: today,
    });
    const attIdSet = new Set(attendanceRecords.map((a) => a.id));
    const overallComp = computeCompetencyAverages(
      attendanceValidations.filter((v) => attIdSet.has(v.attendanceId))
    );
    const activeCount = placements.filter((p) => p.status === 'Aktif').length;
    return {
      totalLocations: new Set(placements.map((p) => p.locationId)).size,
      activeCount,
      totalDays: attendanceRecords.length,
      attendancePct: overallAtt.attendancePercentage,
      overallScore: overallComp.overall,
      evaluationCount: overallComp.count,
    };
  }, [
    placements,
    attendanceRecords,
    attendanceValidations,
    settings.countLateAsPresent,
    settings.excludeExcusedFromDenominator,
    today,
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900">History Praktik</h1>
        <p className="text-sm text-slate-600 mt-1">
          Jejak perjalanan praktik Anda dari setiap tempat industri beserta periode, persentase kehadiran, dan nilai evaluasi.
        </p>
      </div>

      {/* Ringkasan Perjalanan Praktik */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <span className="text-xs text-slate-600 block">Total Tempat Praktik</span>
          <span className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1 block">
            {overallSummary.totalLocations}
          </span>
          <span className="text-xs text-slate-500 mt-1 block">
            {overallSummary.activeCount > 0 ? `${overallSummary.activeCount} lokasi aktif` : 'Belum ada lokasi aktif'}
          </span>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <span className="text-xs text-slate-600 block">Total Hari Tercatat</span>
          <span className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1 block">
            {overallSummary.totalDays}
          </span>
          <span className="text-xs text-slate-500 mt-1 block">Seluruh riwayat presensi</span>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <span className="text-xs text-slate-600 block">Kehadiran Keseluruhan</span>
          <span className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1 block">
            {overallSummary.attendancePct}%
          </span>
          <span className="text-xs text-slate-500 mt-1 block">Gabungan semua lokasi</span>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <span className="text-xs text-slate-600 block">Rata-rata Nilai Praktik</span>
          <span className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1 block">
            {overallSummary.overallScore > 0 ? `${overallSummary.overallScore}/5` : '—'}
          </span>
          <span className="text-xs text-slate-500 mt-1 block">
            {overallSummary.evaluationCount > 0
              ? `Dari ${overallSummary.evaluationCount} penilaian mentor`
              : 'Belum ada penilaian'}
          </span>
        </div>
      </div>

      {/* Daftar Histori per Tempat Praktik */}
      {historyRows.length === 0 ? (
        <EmptyState
          title="Belum Ada History Praktik"
          description="Riwayat tempat praktik akan muncul otomatis setelah Anda ditempatkan oleh Guru Pembimbing atau Super Admin."
        />
      ) : (
        <div className="space-y-4">
          {historyRows.map((row, idx) => {
            const { placement: plc, location, teacher, admin, attSummary, compAvg } = row;
            const totalRecorded =
              attSummary.hadir +
              attSummary.terlambat +
              attSummary.izin +
              attSummary.sakit +
              attSummary.alpa;
            const isCurrent = plc.status === 'Aktif';

            return (
              <article
                key={plc.id}
                className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-mono tabular-nums">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{location?.industrySector ?? 'Industri Mitra'}</span>
                      {plc.assignedDivision && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{plc.assignedDivision}</span>
                        </>
                      )}
                    </div>
                    <h2 className="text-base sm:text-lg font-semibold text-slate-900 flex items-center gap-2">
                      <Building2 className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
                      <span className="truncate">{location?.name ?? plc.locationId}</span>
                    </h2>
                    {location?.address && (
                      <p className="text-xs text-slate-600">{location.address}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <StatusLabel value={plc.status} />
                    {location && onInspectLocation && (
                      <button
                        type="button"
                        onClick={() => onInspectLocation(location.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 border border-slate-300 hover:bg-slate-50 rounded-lg min-h-[36px] whitespace-nowrap cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                        Detail Lokasi
                      </button>
                    )}
                  </div>
                </div>

                {/* Periode & Pendamping */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-slate-100 text-xs">
                  <div>
                    <span className="text-slate-500 block">Periode Praktik</span>
                    <span className="font-mono tabular-nums font-semibold text-slate-900 mt-0.5 inline-flex items-center gap-1.5">
                      <CalendarDays className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                      {formatPeriodDate(plc.startDate)} – {formatPeriodDate(plc.endDate)}
                    </span>
                    <span className="block text-slate-500 mt-0.5">
                      {isCurrent ? 'Sedang berlangsung' : `Shift: ${plc.shiftName}`}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Admin / Mentor Industri</span>
                    <span className="font-semibold text-slate-900 mt-0.5 block">
                      {admin?.name ?? 'Belum ditetapkan'}
                    </span>
                    {admin?.position && (
                      <span className="text-slate-500 block">{admin.position}</span>
                    )}
                  </div>
                  <div>
                    <span className="text-slate-500 block">Guru Pembimbing</span>
                    <span className="font-semibold text-slate-900 mt-0.5 block">
                      {teacher?.name ?? 'Belum ditetapkan'}
                    </span>
                    {teacher?.department && (
                      <span className="text-slate-500 block">{teacher.department}</span>
                    )}
                  </div>
                </div>

                {/* Statistik Kehadiran, Jurnal & Nilai per Lokasi */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-3 border-t border-slate-100">
                  <div className="space-y-2">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-xs font-medium text-slate-600">
                        Persentase Kehadiran
                      </span>
                      <span className="text-base font-bold font-mono tabular-nums text-slate-900">
                        {totalRecorded > 0 ? `${attSummary.attendancePercentage}%` : '—'}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-emerald-600 transition-all"
                        style={{
                          width: `${
                            totalRecorded > 0
                              ? Math.min(100, Math.max(0, attSummary.attendancePercentage))
                              : 0
                          }%`,
                        }}
                      />
                    </div>
                    <p className="text-[11px] text-slate-600 tabular-nums">
                      {attSummary.hadir} hadir · {attSummary.terlambat} terlambat · {attSummary.izin} izin · {attSummary.sakit} sakit · {attSummary.alpa} alpa
                    </p>
                  </div>

                  <div className="space-y-1">
                    <span className="text-xs font-medium text-slate-600 block">
                      Nilai Kompetensi Tempat Ini
                    </span>
                    <div className="text-base font-bold font-mono tabular-nums text-slate-900">
                      {compAvg.overall > 0 ? `${compAvg.overall} / 5.0` : 'Belum dinilai'}
                    </div>
                    {compAvg.count > 0 ? (
                      <p className="text-[11px] text-slate-600 tabular-nums">
                        Sikap {compAvg.sikap} · Disiplin {compAvg.disiplin} · Keterampilan {compAvg.keterampilan} · Inisiatif {compAvg.inisiatif}
                      </p>
                    ) : (
                      <p className="text-[11px] text-slate-500">
                        Menunggu evaluasi dari mentor industri ({plc.locationId}).
                      </p>
                    )}
                  </div>

                  <div className="space-y-1">
                    <span className="text-xs font-medium text-slate-600 block">
                      Jurnal &amp; Bintang Pembimbing
                    </span>
                    <div className="flex items-center gap-2 text-base font-bold font-mono tabular-nums text-slate-900">
                      <span>{row.journalCount} jurnal</span>
                      {row.avgJournalStar !== null && (
                        <>
                          <span className="text-slate-300 font-normal" aria-hidden="true">
                            ·
                          </span>
                          <span className="inline-flex items-center gap-1 text-amber-700 text-sm">
                            <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" aria-hidden="true" />
                            {row.avgJournalStar}/5
                          </span>
                        </>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500">
                      {row.journalCount > 0
                        ? 'Tercatat pada riwayat jurnal periode 5 hari'
                        : 'Belum ada jurnal terkirim untuk lokasi ini'}
                    </p>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
