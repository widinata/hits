import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Building2,
  Calendar,
  CheckSquare,
  Compass,
  Download,
  Edit3,
  ExternalLink,
  FileCheck,
  Home,
  Printer,
  QrCode,
  RefreshCw,
} from 'lucide-react';
import { useAppStore } from '../../context/AppStore';
import {
  calculateAttendanceSummary,
  computeCompetencyAverages,
  formatCsvExport,
  sanitizeExternalHttpUrl,
} from '../../domain/rules';
import type {
  AttendanceRecord,
  AttendanceStatus,
  AttendanceValidation,
  StudentPlacement,
} from '../../domain/types';
import { LayoutShell, type NavDestination } from '../LayoutShell';
import { AttendanceJournalChartsPanel } from '../shared/AttendanceJournalChartsPanel';
import { EmptyState } from '../shared/EmptyState';
import { JournalRecapPanel } from '../shared/JournalRecapPanel';
import { Modal } from '../shared/Modal';
import { NotificationAlertPanel } from '../shared/NotificationAlertPanel';
import { PlacementEditModal } from '../shared/PlacementEditModal';
import { RoleTutorialAndMindMapPage } from '../shared/RoleTutorialAndMindMapPage';
import { ScheduleManagerPanel } from '../shared/ScheduleManagerPanel';
import { JournalStarSummaryStrip, StarRatingPicker } from '../shared/StarRatingControl';
import { StatusLabel } from '../shared/StatusLabel';
import { ToastBanner, type FeedbackBanner } from '../shared/ToastBanner';
import { UserAvatar } from '../shared/UserAvatar';

const SCORE_DESC: Record<number, string> = {
  1: '1 — Kurang',
  2: '2 — Perlu bimbingan',
  3: '3 — Cukup',
  4: '4 — Baik',
  5: '5 — Sangat baik',
};

export const IndustryAdminWorkspace: React.FC = () => {
  const {
    db,
    currentUser,
    today,
    validateAttendanceAndEvaluate,
    reviewCorrectionRequest,
    reviewJournal,
    reviewLeaveOrSickRequest,
    refreshLocationQr,
  } = useAppStore();

  const [activeTab, setActiveTab] = useState<string>('dashboard');
  const [feedback, setFeedback] = useState<FeedbackBanner | null>(null);

  const practiceAdmin = useMemo(
    () =>
      db.practiceAdmins.find((a) => a.userId === currentUser?.id) ??
      db.practiceAdmins[0],
    [db.practiceAdmins, currentUser?.id]
  );

  const location = useMemo(
    () =>
      db.practiceLocations.find((l) => l.id === practiceAdmin?.locationId) ??
      db.practiceLocations[0],
    [db.practiceLocations, practiceAdmin?.locationId]
  );

  const localPlacements = useMemo(
    () =>
      db.placements.filter(
        (p) => p.locationId === location?.id && p.status === 'Aktif'
      ),
    [db.placements, location?.id]
  );

  const localStudentIds = useMemo(
    () => new Set(localPlacements.map((p) => p.studentId)),
    [localPlacements]
  );

  const localStudents = useMemo(
    () => db.students.filter((s) => localStudentIds.has(s.id)),
    [db.students, localStudentIds]
  );

  const localAttendance = useMemo(
    () =>
      db.attendanceRecords
        .filter((a) => a.locationId === location?.id)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [db.attendanceRecords, location?.id]
  );

  const pendingValidations = useMemo(
    () =>
      localAttendance.filter(
        (a) => a.validationStatus === 'Menunggu validasi'
      ),
    [localAttendance]
  );

  const localCorrections = useMemo(
    () =>
      db.attendanceCorrections.filter((c) => localStudentIds.has(c.studentId)),
    [db.attendanceCorrections, localStudentIds]
  );

  const localJournals = useMemo(
    () =>
      db.dailyJournals
        .filter((j) => j.locationId === location?.id)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [db.dailyJournals, location?.id]
  );

  const localLeaveRequests = useMemo(
    () =>
      db.leaveRequests
        .filter((r) => localStudentIds.has(r.studentId))
        .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt)),
    [db.leaveRequests, localStudentIds]
  );

  // Validation + 1-5 Evaluation Modal State
  const [valTarget, setValTarget] = useState<AttendanceRecord | null>(null);
  const [checkInVerdict, setCheckInVerdict] =
    useState<AttendanceValidation['checkInVerdict']>('Valid');
  const [checkOutVerdict, setCheckOutVerdict] =
    useState<AttendanceValidation['checkOutVerdict']>('Valid');
  const [finalStatus, setFinalStatus] = useState<AttendanceStatus>('Hadir');
  const [alignment, setAlignment] =
    useState<AttendanceValidation['activityAlignment']>('Sesuai');
  const [scores, setScores] = useState({
    sikap: 4,
    disiplin: 4,
    keterampilan: 4,
    inisiatif: 4,
  });
  const [valNotes, setValNotes] = useState('');
  const [followUpFlag, setFollowUpFlag] =
    useState<AttendanceValidation['followUpFlag']>('Aman');

  const openValidationModal = (att: AttendanceRecord) => {
    const existing = db.attendanceValidations.find(
      (v) => v.attendanceId === att.id
    );
    setValTarget(att);
    setCheckInVerdict(existing?.checkInVerdict ?? 'Valid');
    setCheckOutVerdict(
      existing?.checkOutVerdict ?? (att.checkOutTime ? 'Valid' : 'Belum')
    );
    setFinalStatus(existing?.finalAttendanceStatus ?? att.attendanceStatus);
    setAlignment(existing?.activityAlignment ?? 'Sesuai');
    setScores(
      existing?.scores ?? {
        sikap: 4,
        disiplin: 4,
        keterampilan: 4,
        inisiatif: 4,
      }
    );
    setValNotes(existing?.notes ?? '');
    setFollowUpFlag(existing?.followUpFlag ?? 'Aman');
  };

  const handleSaveValidation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!valTarget) return;
    const res = await validateAttendanceAndEvaluate({
      attendanceId: valTarget.id,
      checkInVerdict,
      checkOutVerdict,
      finalAttendanceStatus: finalStatus,
      activityAlignment: alignment,
      scores,
      notes: valNotes,
      followUpFlag,
    });
    setFeedback({ ok: res.ok, message: res.message });
    if (res.ok) setValTarget(null);
  };

  // Placement edit modal state
  const [editingPlacement, setEditingPlacement] = useState<StudentPlacement | null>(null);

  // Journal review state
  const [journalSubView, setJournalSubView] = useState<'review' | 'recap'>('review');
  const [journalCommentMap, setJournalCommentMap] = useState<Record<string, string>>({});
  const [starMap, setStarMap] = useState<Record<string, number>>({});
  const [starNoteMap, setStarNoteMap] = useState<Record<string, string>>({});

  // Correction review notes
  const [corrNoteMap, setCorrNoteMap] = useState<Record<string, string>>({});

  // Leave review notes
  const [leaveNoteMap, setLeaveNoteMap] = useState<Record<string, string>>({});

  // Filter for attendance table
  const [attFilter, setAttFilter] = useState<'all' | 'pending'>('all');

  const handleExportCsv = () => {
    const headers = ['Siswa', 'NIS', 'Hadir', 'Terlambat', 'Izin', 'Sakit', 'Alpa', '% Kehadiran', 'Rata-rata Skor'];
    const rows = localStudents.map((stu) => {
      const recs = localAttendance.filter((a) => a.studentId === stu.id);
      const sum = calculateAttendanceSummary(recs, {
        countLateAsPresent: db.settings.countLateAsPresent,
        excludeExcusedFromDenominator: db.settings.excludeExcusedFromDenominator,
      });
      const attIds = new Set(recs.map((r) => r.id));
      const avg = computeCompetencyAverages(
        db.attendanceValidations.filter((v) => attIds.has(v.attendanceId))
      );
      return [
        stu.name,
        stu.nis,
        sum.hadir,
        sum.terlambat,
        sum.izin,
        sum.sakit,
        sum.alpa,
        `${sum.attendancePercentage}%`,
        avg.overall > 0 ? `${avg.overall}/5` : '-',
      ];
    });
    const csv = formatCsvExport(headers, rows);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rekap-${location?.id ?? 'industri'}-${today}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    setFeedback({ ok: true, message: 'Rekap absensi & evaluasi berhasil diunduh (CSV).' });
  };

  const destinations: NavDestination[] = [
    { id: 'dashboard', label: 'Dashboard Tempat Praktik', shortLabel: 'Beranda', icon: Home },
    {
      id: 'validasi',
      label: 'Validasi & Evaluasi',
      shortLabel: 'Validasi',
      icon: CheckSquare,
      badgeCount:
        pendingValidations.length +
        localCorrections.filter((c) => c.status === 'Waiting Verification').length,
    },
    { id: 'jadwal', label: 'Jadwal & Shift', shortLabel: 'Jadwal', icon: Calendar },
    {
      id: 'jurnal',
      label: 'Jurnal Siswa',
      shortLabel: 'Jurnal',
      icon: BookOpen,
      badgeCount: localJournals.filter((j) => j.status === 'Submitted').length,
    },
    {
      id: 'izin',
      label: 'Izin & Sakit',
      shortLabel: 'Izin',
      icon: FileCheck,
      badgeCount: localLeaveRequests.filter(
        (r) => r.status === 'Waiting Verification' || r.status === 'Late Submission'
      ).length,
    },
    { id: 'lokasi', label: 'Profil & Rekap Lokasi', shortLabel: 'Lokasi', icon: Building2 },
    { id: 'panduan', label: 'Tutorial & Mind Map Peran', shortLabel: 'Tutorial & Mind Map', icon: Compass },
  ];

  return (
    <LayoutShell
      destinations={destinations}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
    >
      <ToastBanner feedback={feedback} onDismiss={() => setFeedback(null)} />

      {/* 1. DASHBOARD TEMPAT PRAKTIK */}
      {activeTab === 'dashboard' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <p className="text-xs text-slate-600">
                {practiceAdmin?.position} · {location?.industrySector}
              </p>
              <h1 className="text-2xl font-bold text-slate-900 mt-1">
                {location?.name}
              </h1>
            </div>
            <div className="text-xs text-slate-600 tabular-nums">
              Tanggal bertugas: <span className="font-mono font-semibold text-slate-900">{today}</span>
            </div>
          </div>

          {/* 4-column KPI strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <span className="text-xs text-slate-600 block">Siswa Ditempatkan</span>
              <span className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1 block">
                {localStudents.length}
              </span>
              <span className="text-xs text-slate-500 mt-1 block">Penempatan aktif</span>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <span className="text-xs text-slate-600 block">Menunggu Validasi</span>
              <span className="text-2xl font-bold font-mono tabular-nums text-amber-700 mt-1 block">
                {pendingValidations.length}
              </span>
              <span className="text-xs text-slate-500 mt-1 block">Check-in belum dinilai</span>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <span className="text-xs text-slate-600 block">Jurnal Perlu Review</span>
              <span className="text-2xl font-bold font-mono tabular-nums text-blue-700 mt-1 block">
                {localJournals.filter((j) => j.status === 'Submitted').length}
              </span>
              <span className="text-xs text-slate-500 mt-1 block">Jurnal harian terkirim</span>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <span className="text-xs text-slate-600 block">Permintaan Koreksi</span>
              <span className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1 block">
                {localCorrections.filter((c) => c.status === 'Waiting Verification').length}
              </span>
              <span className="text-xs text-slate-500 mt-1 block">Koreksi absensi masuk</span>
            </div>
          </div>

          <AttendanceJournalChartsPanel
            attendance={localAttendance}
            journals={localJournals}
            students={localStudents}
            locations={location ? [location] : db.practiceLocations}
            today={today}
            scopeLabel={location?.name}
            onOpenJournals={() => setActiveTab('jurnal')}
          />

          <NotificationAlertPanel
            onNavigateTab={setActiveTab}
            onFeedback={setFeedback}
          />

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            {/* Today's Assigned Students */}
            <section className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-5">
              <div className="flex items-center justify-between gap-4 mb-4">
                <h2 className="text-base font-semibold text-slate-900">
                  Siswa Bertugas Hari Ini
                </h2>
                <button
                  type="button"
                  onClick={() => setActiveTab('validasi')}
                  className="text-xs font-semibold text-blue-700 hover:underline"
                >
                  Buka Antrean Validasi
                </button>
              </div>
              <div className="divide-y divide-slate-100">
                {localStudents.map((stu) => {
                  const stuUser = db.users.find((u) => u.id === stu.userId);
                  const attToday = localAttendance.find(
                    (a) => a.studentId === stu.id && a.date === today
                  );
                  const plc = localPlacements.find((p) => p.studentId === stu.id);
                  return (
                    <div
                      key={stu.id}
                      className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <UserAvatar
                          name={stu.name}
                          avatarUrl={stuUser?.avatarUrl}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-slate-900 truncate">
                            {stu.name}
                          </div>
                          <div className="text-xs text-slate-600 truncate">
                            {stu.className} · {plc?.shiftName} ({plc?.checkInStart}–{plc?.checkOutEnd})
                          </div>
                          {attToday && (
                            <div className="text-xs text-slate-600 mt-1">
                              <span className="font-semibold text-slate-800">{attToday.taskRole}</span> ·{' '}
                              <span className="font-mono tabular-nums">
                                In: {attToday.checkInTime ?? '—'} · Out: {attToday.checkOutTime ?? '—'} · Jarak{' '}
                                {attToday.distanceMeters ?? '—'}m
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusLabel
                          value={
                            attToday
                              ? attToday.validationStatus
                              : 'Belum Absen'
                          }
                        />
                        {plc && (
                          <button
                            type="button"
                            onClick={() => setEditingPlacement(plc)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-slate-700 border border-slate-300 hover:bg-slate-50 rounded-lg whitespace-nowrap"
                          >
                            <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                            Ubah Shift / Tempat
                          </button>
                        )}
                        {attToday && (
                          <button
                            type="button"
                            onClick={() => openValidationModal(attToday)}
                            className="px-3.5 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg whitespace-nowrap"
                          >
                            Validasi &amp; Nilai
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Dynamic QR Card */}
            <aside className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <QrCode className="w-4 h-4 text-slate-700" aria-hidden="true" />
                  <h2 className="text-base font-semibold text-slate-900">
                    Token QR Lokasi Dinamis
                  </h2>
                </div>
                <p className="text-xs text-slate-600 mt-1">
                  Berikan kode ini kepada siswa di lokasi untuk verifikasi kehadiran fisik
                  selain GPS.
                </p>

                <div className="mt-4 bg-slate-50 rounded-xl p-4 text-center">
                  <span className="text-xs text-slate-500 block">Kode Aktif Lokasi</span>
                  <span className="text-2xl font-bold font-mono tracking-wider text-slate-900 mt-1 block">
                    {location?.dynamicQrCode}
                  </span>
                  <span className="text-xs text-slate-500 mt-2 block font-mono tabular-nums">
                    Diperbarui: {location?.qrUpdatedAt.replace('T', ' · ').slice(0, 18)}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={async () => {
                  if (!location) return;
                  const res = await refreshLocationQr(location.id);
                  setFeedback({ ok: res.ok, message: res.message });
                }}
                className="mt-4 w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-slate-800 border border-slate-300 rounded-lg hover:bg-slate-50"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                Terbitkan QR Baru
              </button>
            </aside>
          </div>
        </div>
      )}

      {/* 2. VALIDASI ABSENSI & EVALUASI */}
      {activeTab === 'validasi' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h1 className="text-xl font-bold text-slate-900">
                Validasi Absensi &amp; Evaluasi Kompetensi
              </h1>
              <p className="text-sm text-slate-600 mt-0.5">
                Periksa ketepatan GPS, validasi check-in/out, dan berikan skor kompetensi skala 1–5.
              </p>
            </div>
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
              <button
                type="button"
                onClick={() => setAttFilter('all')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md ${
                  attFilter === 'all' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                Semua ({localAttendance.length})
              </button>
              <button
                type="button"
                onClick={() => setAttFilter('pending')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md ${
                  attFilter === 'pending' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                Menunggu ({pendingValidations.length})
              </button>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4">Tanggal</th>
                    <th className="py-3 px-4">Siswa</th>
                    <th className="py-3 px-4">Peran Tugas</th>
                    <th className="py-3 px-4">Check-in / Out</th>
                    <th className="py-3 px-4">GPS &amp; QR</th>
                    <th className="py-3 px-4">Kehadiran</th>
                    <th className="py-3 px-4">Validasi</th>
                    <th className="py-3 px-4 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {(attFilter === 'pending' ? pendingValidations : localAttendance).map(
                    (att) => {
                      const stu = localStudents.find((s) => s.id === att.studentId);
                      const existingVal = db.attendanceValidations.find(
                        (v) => v.attendanceId === att.id
                      );
                      return (
                        <tr key={att.id} className="hover:bg-slate-50">
                          <td className="py-3 px-4 font-mono tabular-nums text-slate-900 whitespace-nowrap">
                            {att.date}
                          </td>
                          <td className="py-3 px-4 font-medium text-slate-900 whitespace-nowrap">
                            {stu?.name ?? att.studentId}
                          </td>
                          <td className="py-3 px-4 text-xs text-slate-700">
                            {att.taskRole}
                          </td>
                          <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-700 whitespace-nowrap">
                            {att.checkInTime ?? '—'} / {att.checkOutTime ?? '—'}
                          </td>
                          <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                            {att.distanceMeters !== null
                              ? `${att.distanceMeters}m (±${att.checkInAccuracyMeters}m)`
                              : '—'}{' '}
                            · {att.qrVerified ? 'QR OK' : 'Tanpa QR'}
                          </td>
                          <td className="py-3 px-4">
                            <StatusLabel value={att.attendanceStatus} />
                          </td>
                          <td className="py-3 px-4">
                            <StatusLabel value={att.validationStatus} />
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => openValidationModal(att)}
                              className="px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-50 rounded-lg"
                            >
                              {existingVal ? 'Ubah Validasi' : 'Validasi & Nilai'}
                            </button>
                          </td>
                        </tr>
                      );
                    }
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Pending Correction Requests */}
          <section className="bg-white border border-slate-200 rounded-xl p-5">
            <h2 className="text-base font-semibold text-slate-900 mb-3">
              Permintaan Koreksi Absensi Siswa
            </h2>
            {localCorrections.length === 0 ? (
              <p className="text-sm text-slate-600">Tidak ada permintaan koreksi.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {localCorrections.map((c) => {
                  const stu = localStudents.find((s) => s.id === c.studentId);
                  return (
                    <div key={c.id} className="py-3.5 space-y-2">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <div className="text-sm font-semibold text-slate-900">
                            {stu?.name} · {c.issueType}
                          </div>
                          <div className="text-xs text-slate-600 font-mono tabular-nums">
                            Sebelum: In {c.beforeSnapshot.checkInTime ?? '-'}, Out{' '}
                            {c.beforeSnapshot.checkOutTime ?? '-'} → Usulan: In{' '}
                            {c.proposedChange.checkInTime ?? '-'}, Out{' '}
                            {c.proposedChange.checkOutTime ?? '-'}
                          </div>
                          <p className="text-xs text-slate-700 mt-1">
                            Alasan: {c.reason} {c.evidenceFileName ? `· Bukti: ${c.evidenceFileName}` : ''}
                          </p>
                        </div>
                        <StatusLabel value={c.status} />
                      </div>
                      {c.status === 'Waiting Verification' && (
                        <div className="flex flex-wrap gap-2 pt-1">
                          <input
                            type="text"
                            aria-label={`Catatan koreksi ${stu?.name}`}
                            value={corrNoteMap[c.id] ?? ''}
                            onChange={(e) =>
                              setCorrNoteMap((prev) => ({
                                ...prev,
                                [c.id]: e.target.value,
                              }))
                            }
                            placeholder="Catatan verifikasi..."
                            className="flex-1 min-w-[200px] px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                          />
                          <button
                            type="button"
                            onClick={async () => {
                              const res = await reviewCorrectionRequest(
                                c.id,
                                'Approved',
                                corrNoteMap[c.id] ?? ''
                              );
                              setFeedback({ ok: res.ok, message: res.message });
                            }}
                            className="px-3 py-1.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg"
                          >
                            Setujui Koreksi
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              const res = await reviewCorrectionRequest(
                                c.id,
                                'Rejected',
                                corrNoteMap[c.id] ?? ''
                              );
                              setFeedback({ ok: res.ok, message: res.message });
                            }}
                            className="px-3 py-1.5 text-xs font-semibold text-red-700 border border-red-200 hover:bg-red-50 rounded-lg"
                          >
                            Tolak
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* 2B. JADWAL & SHIFT HARIAN */}
      {activeTab === 'jadwal' && (
        <div className="space-y-5">
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              Pemetaan Jadwal Bulanan &amp; Shift Harian
            </h1>
            <p className="text-sm text-slate-600 mt-0.5">
              Atur daftar shift resmi di {location?.name}, susun jadwal 1 bulan (hari praktik &amp; libur), atau tukar shift harian siswa HITS.
            </p>
          </div>
          <ScheduleManagerPanel
            students={localStudents}
            placements={localPlacements}
            schedules={db.schedules}
            locations={db.practiceLocations}
            locationShifts={db.locationShifts}
            activityLogs={db.activityLogs}
            allowedStudentIds={localStudentIds}
            lockedLocationId={location?.id}
            title={`Jadwal Praktik Harian — ${location?.name ?? 'Lokasi Industri'}`}
            onFeedback={setFeedback}
          />
        </div>
      )}

      {/* 3. JURNAL SISWA */}
      {activeTab === 'jurnal' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 print:hidden">
            <div>
              <h1 className="text-xl font-bold text-slate-900">
                Pemeriksaan Jurnal &amp; Tanda Bintang Siswa
              </h1>
              <p className="text-sm text-slate-600 mt-0.5">
                Periksa tautan foto dokumentasi kegiatan, berikan tanda bintang monitoring (1–5★) beserta keterangannya, dan cetak rekap berkala.
              </p>
            </div>
            <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
              <button
                type="button"
                onClick={() => setJournalSubView('review')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md ${
                  journalSubView === 'review' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                Pemeriksaan &amp; Bintang
              </button>
              <button
                type="button"
                onClick={() => setJournalSubView('recap')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md ${
                  journalSubView === 'recap' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                Rekap &amp; Cetak Jurnal
              </button>
            </div>
          </div>

          {journalSubView === 'recap' ? (
            <JournalRecapPanel
              journals={localJournals}
              reviews={db.journalReviews}
              students={localStudents}
              locations={db.practiceLocations}
              today={today}
              title={`Rekap Jurnal Praktik — ${location?.name ?? 'Lokasi Industri'}`}
              onFeedback={setFeedback}
            />
          ) : localJournals.length === 0 ? (
            <EmptyState
              title="Belum Ada Jurnal Terkirim"
              description="Jurnal kegiatan harian siswa yang ditempatkan di lokasi ini akan muncul di sini."
            />
          ) : (
            localJournals.map((j) => {
              const stu = localStudents.find((s) => s.id === j.studentId);
              const reviews = db.journalReviews.filter((r) => r.journalId === j.id);
              const urlCheck = sanitizeExternalHttpUrl(j.evidenceUrl);
              const currentStar = starMap[j.id] ?? 5;
              const currentStarNote = starNoteMap[j.id] ?? '';
              return (
                <article
                  key={j.id}
                  className="bg-white border border-slate-200 rounded-xl p-5 space-y-3"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                    <div>
                      <h2 className="text-sm font-semibold text-slate-900">
                        {stu?.name} · {j.competency}
                      </h2>
                      <p className="text-xs text-slate-600 font-mono tabular-nums mt-0.5">
                        {j.date} · {j.startTime}–{j.endTime} · {j.shiftName}
                      </p>
                    </div>
                    <StatusLabel value={j.status} />
                  </div>
                  <p className="text-sm text-slate-700">{j.activities}</p>
                  <p className="text-xs text-slate-600">
                    <span className="font-semibold text-slate-800">Hasil:</span> {j.outcomes} ·{' '}
                    <span className="font-semibold text-slate-800">Refleksi:</span> {j.reflection}
                  </p>
                  {urlCheck.valid && urlCheck.normalized && (
                    <div>
                      <a
                        href={urlCheck.normalized}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:underline"
                      >
                        <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                        Buka Bukti Foto (Drive/Sosmed)
                      </a>
                    </div>
                  )}

                  <JournalStarSummaryStrip reviews={reviews} />

                  {reviews.length > 0 && (
                    <div className="pt-2 border-t border-slate-100 space-y-1">
                      {reviews.map((r) => (
                        <p key={r.id} className="text-xs text-slate-700">
                          <span className="font-semibold">{r.reviewerName}:</span> {r.comment}
                        </p>
                      ))}
                    </div>
                  )}

                  <div className="pt-2 border-t border-slate-100 space-y-2.5">
                    <div className="flex flex-col md:flex-row md:items-center gap-3">
                      <StarRatingPicker
                        value={currentStar}
                        onChange={(val) =>
                          setStarMap((prev) => ({ ...prev, [j.id]: val }))
                        }
                        label="Tanda Bintang Mentor"
                      />
                      <input
                        type="text"
                        aria-label={`Keterangan tanda bintang untuk ${stu?.name}`}
                        value={currentStarNote}
                        onChange={(e) =>
                          setStarNoteMap((prev) => ({ ...prev, [j.id]: e.target.value }))
                        }
                        placeholder="Keterangan tanda bintang (mis. Pelayanan sangat cekatan)..."
                        className="flex-1 px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        aria-label={`Komentar mentor untuk jurnal ${stu?.name}`}
                        value={journalCommentMap[j.id] ?? ''}
                        onChange={(e) =>
                          setJournalCommentMap((prev) => ({
                            ...prev,
                            [j.id]: e.target.value,
                          }))
                        }
                        placeholder="Tulis catatan evaluasi kesesuaian kegiatan..."
                        className="flex-1 px-3 py-2 text-xs border border-slate-300 rounded-lg"
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          const res = await reviewJournal({
                            journalId: j.id,
                            comment: journalCommentMap[j.id] ?? '',
                            starRating: currentStar,
                            starNote: currentStarNote.trim() || undefined,
                            verdict: 'Reviewed',
                          });
                          setFeedback({ ok: res.ok, message: res.message });
                          if (res.ok) {
                            setJournalCommentMap((prev) => ({ ...prev, [j.id]: '' }));
                            setStarNoteMap((prev) => ({ ...prev, [j.id]: '' }));
                          }
                        }}
                        className="px-3.5 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg whitespace-nowrap"
                      >
                        Tandai Sesuai &amp; Simpan ★
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          const res = await reviewJournal({
                            journalId: j.id,
                            comment: journalCommentMap[j.id] ?? '',
                            starRating: currentStar,
                            starNote: currentStarNote.trim() || undefined,
                            verdict: 'Revision Required',
                          });
                          setFeedback({ ok: res.ok, message: res.message });
                        }}
                        className="px-3.5 py-2 text-xs font-semibold text-amber-800 border border-amber-300 hover:bg-amber-50 rounded-lg whitespace-nowrap"
                      >
                        Minta Revisi
                      </button>
                    </div>
                  </div>
                </article>
              );
            })
          )}
        </div>
      )}

      {/* 4. IZIN & SAKIT */}
      {activeTab === 'izin' && (
        <div className="space-y-4">
          <h1 className="text-xl font-bold text-slate-900">
            Pengajuan Izin &amp; Sakit Siswa
          </h1>
          {localLeaveRequests.length === 0 ? (
            <EmptyState
              title="Tidak Ada Pengajuan"
              description="Pengajuan izin dan sakit siswa di tempat praktik ini akan tampil di sini."
            />
          ) : (
            <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
              {localLeaveRequests.map((req) => {
                const stu = localStudents.find((s) => s.id === req.studentId);
                return (
                  <div key={req.id} className="p-5 space-y-2.5">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <div className="text-sm font-semibold text-slate-900">
                          {stu?.name} · {req.kind === 'izin' ? 'Izin' : 'Sakit'} ({req.targetDate},{' '}
                          {req.durationDays} hari)
                        </div>
                        <div className="text-xs text-slate-600">
                          {req.letterType} · Lampiran: {req.attachmentName}
                        </div>
                      </div>
                      <StatusLabel value={req.status} />
                    </div>
                    <p className="text-xs text-slate-700">{req.reason}</p>
                    {(req.status === 'Waiting Verification' ||
                      req.status === 'Late Submission') && (
                      <div className="flex flex-wrap gap-2 pt-1">
                        <input
                          type="text"
                          aria-label={`Catatan izin ${stu?.name}`}
                          value={leaveNoteMap[req.id] ?? ''}
                          onChange={(e) =>
                            setLeaveNoteMap((prev) => ({
                              ...prev,
                              [req.id]: e.target.value,
                            }))
                          }
                          placeholder="Catatan verifikasi mentor..."
                          className="flex-1 min-w-[200px] px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                        />
                        <button
                          type="button"
                          onClick={async () => {
                            const res = await reviewLeaveOrSickRequest(
                              req.id,
                              'Approved',
                              leaveNoteMap[req.id] ?? ''
                            );
                            setFeedback({ ok: res.ok, message: res.message });
                          }}
                          className="px-3 py-1.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg"
                        >
                          Setujui
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            const res = await reviewLeaveOrSickRequest(
                              req.id,
                              'Rejected',
                              leaveNoteMap[req.id] ?? ''
                            );
                            setFeedback({ ok: res.ok, message: res.message });
                          }}
                          className="px-3 py-1.5 text-xs font-semibold text-red-700 border border-red-200 hover:bg-red-50 rounded-lg"
                        >
                          Tolak
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 5. PROFIL & REKAP LOKASI */}
      {activeTab === 'lokasi' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h1 className="text-xl font-bold text-slate-900">
                Profil Lokasi &amp; Rekap Siswa
              </h1>
              <p className="text-sm text-slate-600 mt-0.5">
                {location?.address} · Koordinat{' '}
                <span className="font-mono tabular-nums">
                  {location?.latitude}, {location?.longitude}
                </span>{' '}
                (Radius {location?.radiusMeters}m)
              </p>
            </div>
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg self-start"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              Unduh Rekap CSV
            </button>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4">Siswa</th>
                    <th className="py-3 px-4">Kelas</th>
                    <th className="py-3 px-4 text-right">Hadir</th>
                    <th className="py-3 px-4 text-right">Terlambat</th>
                    <th className="py-3 px-4 text-right">Izin/Sakit</th>
                    <th className="py-3 px-4 text-right">Alpa</th>
                    <th className="py-3 px-4 text-right">% Kehadiran</th>
                    <th className="py-3 px-4 text-right">Rata-rata Skor</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {localStudents.map((stu) => {
                    const recs = localAttendance.filter((a) => a.studentId === stu.id);
                    const sum = calculateAttendanceSummary(recs, {
                      countLateAsPresent: db.settings.countLateAsPresent,
                      excludeExcusedFromDenominator:
                        db.settings.excludeExcusedFromDenominator,
                    });
                    const attIds = new Set(recs.map((r) => r.id));
                    const avg = computeCompetencyAverages(
                      db.attendanceValidations.filter((v) =>
                        attIds.has(v.attendanceId)
                      )
                    );
                    return (
                      <tr key={stu.id} className="hover:bg-slate-50">
                        <td className="py-3 px-4 font-semibold text-slate-900">
                          {stu.name}
                        </td>
                        <td className="py-3 px-4 text-slate-600">{stu.className}</td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums">
                          {sum.hadir}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums">
                          {sum.terlambat}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums">
                          {sum.izin + sum.sakit}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums">
                          {sum.alpa}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold">
                          {sum.attendancePercentage}%
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-blue-700">
                          {avg.overall > 0 ? `${avg.overall}/5` : '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'panduan' && (
        <RoleTutorialAndMindMapPage
          defaultRole="admin_industri"
          activeUserRole={currentUser?.role}
          onNavigateTab={setActiveTab}
        />
      )}

      {/* Modal: Form Validasi & Evaluasi Industri */}
      <Modal
        open={Boolean(valTarget)}
        onClose={() => setValTarget(null)}
        title="Validasi Absensi & Evaluasi Kompetensi"
        subtitle={
          valTarget
            ? `${localStudents.find((s) => s.id === valTarget.studentId)?.name} · Tanggal ${
                valTarget.date
              }`
            : undefined
        }
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSaveValidation} className="space-y-4">
          {valTarget && (
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 text-xs text-slate-700 grid grid-cols-2 sm:grid-cols-5 gap-2">
              <div>
                <span className="text-slate-500 block">Peran Tugas</span>
                <span className="font-semibold text-slate-900">
                  {valTarget.taskRole}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">Check-in</span>
                <span className="font-mono font-semibold text-slate-900">
                  {valTarget.checkInTime ?? '—'}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">Check-out</span>
                <span className="font-mono font-semibold text-slate-900">
                  {valTarget.checkOutTime ?? 'Belum'}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">Jarak GPS</span>
                <span className="font-mono font-semibold text-slate-900">
                  {valTarget.distanceMeters ?? '—'} m
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">Akurasi GPS</span>
                <span className="font-mono font-semibold text-slate-900">
                  ±{valTarget.checkInAccuracyMeters ?? '—'} m
                </span>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="v-ci" className="block text-xs font-semibold text-slate-700 mb-1">
                Status Check-in
              </label>
              <select
                id="v-ci"
                value={checkInVerdict}
                onChange={(e) =>
                  setCheckInVerdict(
                    e.target.value as AttendanceValidation['checkInVerdict']
                  )
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="Valid">Valid</option>
                <option value="Perlu Klarifikasi">Perlu Klarifikasi</option>
                <option value="Tidak Valid">Tidak Valid</option>
              </select>
            </div>
            <div>
              <label htmlFor="v-co" className="block text-xs font-semibold text-slate-700 mb-1">
                Status Check-out
              </label>
              <select
                id="v-co"
                value={checkOutVerdict}
                onChange={(e) =>
                  setCheckOutVerdict(
                    e.target.value as AttendanceValidation['checkOutVerdict']
                  )
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="Valid">Valid</option>
                <option value="Belum">Belum</option>
                <option value="Tidak Valid">Tidak Valid</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="v-att" className="block text-xs font-semibold text-slate-700 mb-1">
                Status Kehadiran
              </label>
              <select
                id="v-att"
                value={finalStatus}
                onChange={(e) => setFinalStatus(e.target.value as AttendanceStatus)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="Hadir">Hadir</option>
                <option value="Terlambat">Terlambat</option>
                <option value="Izin">Izin</option>
                <option value="Sakit">Sakit</option>
                <option value="Alpa">Tidak hadir / Alpa</option>
              </select>
            </div>
            <div>
              <label htmlFor="v-align" className="block text-xs font-semibold text-slate-700 mb-1">
                Kesesuaian Kegiatan
              </label>
              <select
                id="v-align"
                value={alignment}
                onChange={(e) =>
                  setAlignment(
                    e.target.value as AttendanceValidation['activityAlignment']
                  )
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="Sesuai">Sesuai</option>
                <option value="Sebagian">Sebagian</option>
                <option value="Tidak sesuai">Tidak sesuai</option>
              </select>
            </div>
            <div>
              <label htmlFor="v-fu" className="block text-xs font-semibold text-slate-700 mb-1">
                Tindak Lanjut
              </label>
              <select
                id="v-fu"
                value={followUpFlag}
                onChange={(e) =>
                  setFollowUpFlag(
                    e.target.value as AttendanceValidation['followUpFlag']
                  )
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="Aman">Aman</option>
                <option value="Perlu perhatian">Perlu perhatian</option>
                <option value="Perlu bimbingan">Perlu bimbingan</option>
              </select>
            </div>
          </div>

          <div className="border-t border-slate-200 pt-3">
            <h3 className="text-xs font-semibold text-slate-900 mb-2.5">
              Evaluasi Kompetensi Industri (Skala 1–5)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {(
                [
                  ['sikap', 'Sikap & Etika'],
                  ['disiplin', 'Disiplin'],
                  ['keterampilan', 'Keterampilan'],
                  ['inisiatif', 'Inisiatif'],
                ] as const
              ).map(([key, label]) => (
                <div key={key}>
                  <label
                    htmlFor={`score-${key}`}
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    {label}
                  </label>
                  <select
                    id={`score-${key}`}
                    value={scores[key]}
                    onChange={(e) =>
                      setScores((prev) => ({
                        ...prev,
                        [key]: Number(e.target.value),
                      }))
                    }
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                  >
                    {[1, 2, 3, 4, 5].map((num) => (
                      <option key={num} value={num}>
                        {SCORE_DESC[num]}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="v-notes" className="block text-xs font-semibold text-slate-700 mb-1">
              Catatan Evaluasi Mentor
            </label>
            <textarea
              id="v-notes"
              rows={3}
              value={valNotes}
              onChange={(e) => setValNotes(e.target.value)}
              placeholder="Berikan catatan perkembangan kompetensi atau masukan untuk guru pembimbing..."
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setValTarget(null)}
              className="px-4 py-2 text-xs font-semibold text-slate-700 border border-slate-300 rounded-lg"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg"
            >
              Simpan Validasi &amp; Evaluasi
            </button>
          </div>
        </form>
      </Modal>

      <PlacementEditModal
        open={Boolean(editingPlacement)}
        onClose={() => setEditingPlacement(null)}
        initialPlacement={editingPlacement}
        onFeedback={setFeedback}
      />
    </LayoutShell>
  );
};
