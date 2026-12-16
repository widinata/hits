import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Compass,
  ExternalLink,
  FileText,
  Home,
  MapPin,
  Navigation,
  Printer,
  TrendingUp,
} from 'lucide-react';
import { useAppStore } from '../../context/AppStore';
import { HOSPITALITY_TASK_ROLE_PRESETS } from '../../data/seedData';
import {
  calculateAttendanceSummary,
  calculateHaversineDistanceMeters,
  canStudentEditJournal,
  computeCompetencyAverages,
  sanitizeExternalHttpUrl,
} from '../../domain/rules';
import type {
  AttendanceCorrection,
  AttendanceRecord,
  AttendanceStatus,
  DailyJournal,
  LeaveOrSickRequest,
} from '../../domain/types';
import { LayoutShell, type NavDestination } from '../LayoutShell';
import { EmptyState } from '../shared/EmptyState';
import { JournalRecapPanel } from '../shared/JournalRecapPanel';
import { Modal } from '../shared/Modal';
import { NotificationAlertPanel } from '../shared/NotificationAlertPanel';
import { RoleTutorialAndMindMapPage } from '../shared/RoleTutorialAndMindMapPage';
import { JournalStarSummaryStrip } from '../shared/StarRatingControl';
import { PriorityLabel, StatusLabel } from '../shared/StatusLabel';
import { StudentPortfolioRecapPanel } from '../shared/StudentPortfolioRecapPanel';
import { ToastBanner, type FeedbackBanner } from '../shared/ToastBanner';

export const StudentWorkspace: React.FC = () => {
  const {
    db,
    currentUser,
    today,
    isReadOnlyArchive,
    performGpsCheckIn,
    performCheckOut,
    submitAttendanceCorrection,
    submitLeaveOrSickRequest,
    saveDailyJournal,
    respondToWarning,
  } = useAppStore();

  const [activeTab, setActiveTab] = useState<string>('dashboard');
  const [feedback, setFeedback] = useState<FeedbackBanner | null>(null);

  const student = useMemo(
    () => db.students.find((s) => s.userId === currentUser?.id) ?? db.students[0],
    [db.students, currentUser?.id]
  );

  const placement = useMemo(
    () =>
      db.placements.find(
        (p) => p.studentId === student?.id && p.status === 'Aktif'
      ) ?? null,
    [db.placements, student?.id]
  );

  const anyPlacement = useMemo(
    () =>
      placement ??
      db.placements.find((p) => p.studentId === student?.id) ??
      null,
    [db.placements, placement, student?.id]
  );

  const location = useMemo(
    () =>
      db.practiceLocations.find((l) => l.id === anyPlacement?.locationId) ?? null,
    [db.practiceLocations, anyPlacement?.locationId]
  );

  const mentor = useMemo(
    () =>
      db.practiceAdmins.find((a) => a.id === anyPlacement?.practiceAdminId) ?? null,
    [db.practiceAdmins, anyPlacement?.practiceAdminId]
  );

  const teacher = useMemo(
    () => db.teachers.find((t) => t.id === student?.teacherId) ?? null,
    [db.teachers, student?.teacherId]
  );

  const studentAttendance = useMemo(
    () =>
      db.attendanceRecords
        .filter((a) => a.studentId === student?.id)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [db.attendanceRecords, student?.id]
  );

  const todayAttendance = useMemo(
    () => studentAttendance.find((a) => a.date === today) ?? null,
    [studentAttendance, today]
  );

  const todaySchedule = useMemo(
    () =>
      db.schedules.find(
        (s) => s.studentId === student?.id && s.date === today
      ) ?? null,
    [db.schedules, student?.id, today]
  );

  const studentJournals = useMemo(
    () =>
      db.dailyJournals
        .filter((j) => j.studentId === student?.id)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [db.dailyJournals, student?.id]
  );

  const studentRequests = useMemo(
    () =>
      db.leaveRequests
        .filter((r) => r.studentId === student?.id)
        .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt)),
    [db.leaveRequests, student?.id]
  );

  const studentWarnings = useMemo(
    () =>
      db.warnings
        .filter((w) => w.studentId === student?.id)
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    [db.warnings, student?.id]
  );

  const openWarningsCount = studentWarnings.filter(
    (w) => w.status !== 'Resolved' && w.status !== 'Closed'
  ).length;

  const summary = useMemo(
    () =>
      calculateAttendanceSummary(studentAttendance, {
        countLateAsPresent: db.settings.countLateAsPresent,
        excludeExcusedFromDenominator: db.settings.excludeExcusedFromDenominator,
      }),
    [studentAttendance, db.settings]
  );

  const studentValidations = useMemo(() => {
    const ids = new Set(studentAttendance.map((a) => a.id));
    return db.attendanceValidations.filter((v) => ids.has(v.attendanceId));
  }, [db.attendanceValidations, studentAttendance]);

  const competencyAvg = useMemo(
    () => computeCompetencyAverages(studentValidations),
    [studentValidations]
  );

  // GPS Check-in state
  const [gpsMode, setGpsMode] = useState<'valid' | 'low_acc' | 'outside' | 'device'>('valid');
  const [deviceLat, setDeviceLat] = useState<number>(location?.latitude ?? -8.69452);
  const [deviceLng, setDeviceLng] = useState<number>(location?.longitude ?? 115.26231);
  const [deviceAcc, setDeviceAcc] = useState<number>(12);
  const [qrInput, setQrInput] = useState<string>('');
  const [photoProof, setPhotoProof] = useState<string>('selfie_lokasi.jpg');
  const [gpsLoading, setGpsLoading] = useState(false);
  const [taskRolePreset, setTaskRolePreset] = useState<string>(
    todaySchedule?.taskRole ?? anyPlacement?.assignedDivision ?? HOSPITALITY_TASK_ROLE_PRESETS[0]
  );
  const [customTaskRole, setCustomTaskRole] = useState<string>('');

  useEffect(() => {
    const preferredRole = todaySchedule?.taskRole ?? anyPlacement?.assignedDivision;
    if (preferredRole) {
      const isPreset = (HOSPITALITY_TASK_ROLE_PRESETS as readonly string[]).includes(
        preferredRole
      );
      if (isPreset) {
        setTaskRolePreset(preferredRole);
      } else {
        setTaskRolePreset('Lainnya');
        setCustomTaskRole(preferredRole);
      }
    }
  }, [todaySchedule?.taskRole, anyPlacement?.assignedDivision, student?.id]);

  const activeCoords = useMemo(() => {
    if (!location) return { lat: deviceLat, lng: deviceLng, acc: deviceAcc };
    if (gpsMode === 'valid') {
      return { lat: location.latitude + 0.00004, lng: location.longitude + 0.00003, acc: 11 };
    }
    if (gpsMode === 'low_acc') {
      return { lat: location.latitude + 0.00005, lng: location.longitude, acc: 92 };
    }
    if (gpsMode === 'outside') {
      return { lat: location.latitude + 0.0045, lng: location.longitude + 0.002, acc: 15 };
    }
    return { lat: deviceLat, lng: deviceLng, acc: deviceAcc };
  }, [gpsMode, location, deviceLat, deviceLng, deviceAcc]);

  const liveDistance = useMemo(() => {
    if (!location) return 0;
    return calculateHaversineDistanceMeters(
      activeCoords.lat,
      activeCoords.lng,
      location.latitude,
      location.longitude
    );
  }, [activeCoords, location]);

  const handleFetchRealGps = () => {
    if (!navigator.geolocation) {
      setFeedback({ ok: false, message: 'Browser tidak mendukung Geolocation API.' });
      return;
    }
    setGpsLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setDeviceLat(Number(pos.coords.latitude.toFixed(6)));
        setDeviceLng(Number(pos.coords.longitude.toFixed(6)));
        setDeviceAcc(Math.round(pos.coords.accuracy));
        setGpsMode('device');
        setGpsLoading(false);
        setFeedback({
          ok: true,
          message: `Koordinat perangkat terbaca (${pos.coords.latitude.toFixed(5)}, ${pos.coords.longitude.toFixed(5)}).`,
        });
      },
      () => {
        setGpsLoading(false);
        setFeedback({
          ok: false,
          message: 'Izin GPS browser ditolak atau tidak tersedia; gunakan mode koordinat terukur.',
        });
      },
      { enableHighAccuracy: true, timeout: 6000 }
    );
  };

  const handleCheckIn = async () => {
    if (!student) return;
    const effectiveTaskRole =
      taskRolePreset === 'Lainnya' ? customTaskRole.trim() : taskRolePreset;
    const res = await performGpsCheckIn({
      studentId: student.id,
      lat: activeCoords.lat,
      lng: activeCoords.lng,
      accuracyMeters: activeCoords.acc,
      taskRole: effectiveTaskRole,
      qrCode: qrInput,
      photoProofName: photoProof || null,
    });
    setFeedback({ ok: res.ok, message: res.message });
  };

  const handleCheckOut = async () => {
    if (!todayAttendance) return;
    const res = await performCheckOut(todayAttendance.id);
    setFeedback({ ok: res.ok, message: res.message });
  };

  // Correction modal state
  const [corrTarget, setCorrTarget] = useState<AttendanceRecord | null>(null);
  const [corrType, setCorrType] = useState<AttendanceCorrection['issueType']>('Lupa check-out');
  const [corrIn, setCorrIn] = useState('08:00');
  const [corrOut, setCorrOut] = useState('16:00');
  const [corrStatus, setCorrStatus] = useState<AttendanceStatus>('Hadir');
  const [corrReason, setCorrReason] = useState('');
  const [corrEvidence, setCorrEvidence] = useState('bukti_kegiatan.jpg');

  const openCorrectionModal = (rec: AttendanceRecord) => {
    setCorrTarget(rec);
    setCorrType(rec.checkInTime && !rec.checkOutTime ? 'Lupa check-out' : 'GPS tidak akurat');
    setCorrIn(rec.checkInTime ?? placement?.checkInStart ?? '08:00');
    setCorrOut(rec.checkOutTime ?? placement?.checkOutEnd ?? '16:00');
    setCorrStatus(rec.attendanceStatus === 'Alpa' ? 'Hadir' : rec.attendanceStatus);
    setCorrReason('');
  };

  const handleSubmitCorrection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!corrTarget || !student) return;
    const res = await submitAttendanceCorrection({
      attendanceId: corrTarget.id,
      studentId: student.id,
      issueType: corrType,
      proposedCheckIn: corrIn || null,
      proposedCheckOut: corrOut || null,
      proposedStatus: corrStatus,
      reason: corrReason,
      evidenceFileName: corrEvidence || null,
    });
    setFeedback({ ok: res.ok, message: res.message });
    if (res.ok) setCorrTarget(null);
  };

  // Journal form state
  const [journalSubView, setJournalSubView] = useState<'form' | 'recap' | 'portfolio'>('form');
  const [editingJournal, setEditingJournal] = useState<DailyJournal | null>(null);
  const [jDate, setJDate] = useState(today);
  const [jStart, setJStart] = useState(placement?.checkInStart ?? '08:00');
  const [jEnd, setJEnd] = useState(placement?.checkOutEnd ?? '16:00');
  const [jComp, setJComp] = useState('');
  const [jAct, setJAct] = useState('');
  const [jOut, setJOut] = useState('');
  const [jObs, setJObs] = useState('');
  const [jSol, setJSol] = useState('');
  const [jRef, setJRef] = useState('');
  const [jDoc, setJDoc] = useState('');
  const [jUrl, setJUrl] = useState('');

  const startEditJournal = (j: DailyJournal) => {
    setEditingJournal(j);
    setJDate(j.date);
    setJStart(j.startTime);
    setJEnd(j.endTime);
    setJComp(j.competency);
    setJAct(j.activities);
    setJOut(j.outcomes);
    setJObs(j.obstacles);
    setJSol(j.solutions);
    setJRef(j.reflection);
    setJDoc(j.documentationName ?? '');
    setJUrl(j.evidenceUrl ?? '');
    setJournalSubView('form');
    setActiveTab('jurnal');
  };

  const handleSaveJournal = async (submit: boolean) => {
    if (!student) return;
    const res = await saveDailyJournal({
      id: editingJournal?.id,
      studentId: student.id,
      date: jDate,
      startTime: jStart,
      endTime: jEnd,
      competency: jComp,
      activities: jAct,
      outcomes: jOut,
      obstacles: jObs,
      solutions: jSol,
      reflection: jRef,
      documentationName: jDoc.trim() || null,
      evidenceUrl: jUrl.trim() || null,
      submit,
      revisionNote: editingJournal ? 'Revisi jurnal oleh siswa' : undefined,
    });
    setFeedback({ ok: res.ok, message: res.message });
    if (res.ok && submit) {
      setEditingJournal(null);
      setJComp('');
      setJAct('');
      setJOut('');
      setJObs('');
      setJSol('');
      setJRef('');
      setJDoc('');
      setJUrl('');
    }
  };

  // Leave / Sick form state
  const [reqKind, setReqKind] = useState<'izin' | 'sakit'>('izin');
  const [reqDate, setReqDate] = useState(today);
  const [reqDays, setReqDays] = useState(1);
  const [reqLetterType, setReqLetterType] = useState<LeaveOrSickRequest['letterType']>(
    'Surat Keterangan Resmi'
  );
  const [reqAttachment, setReqAttachment] = useState('');
  const [reqReason, setReqReason] = useState('');

  const handleLeaveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!student) return;
    const res = await submitLeaveOrSickRequest({
      kind: reqKind,
      studentId: student.id,
      targetDate: reqDate,
      durationDays: reqDays,
      reason: reqReason,
      letterType: reqLetterType,
      attachmentName: reqAttachment,
    });
    setFeedback({ ok: res.ok, message: res.message });
    if (res.ok) {
      setReqReason('');
      setReqAttachment('');
    }
  };

  // Warning response state
  const [warningReplyMap, setWarningReplyMap] = useState<Record<string, string>>({});

  const destinations: NavDestination[] = [
    { id: 'dashboard', label: 'Dashboard Praktik', shortLabel: 'Beranda', icon: Home },
    { id: 'absensi', label: 'Absensi & Koreksi', shortLabel: 'Absensi', icon: ClipboardCheck },
    { id: 'jurnal', label: 'Jurnal Harian', shortLabel: 'Jurnal', icon: BookOpen },
    { id: 'izin', label: 'Izin & Sakit', shortLabel: 'Izin/Sakit', icon: FileText },
    {
      id: 'perkembangan',
      label: 'Progres & Warning',
      shortLabel: 'Progres',
      icon: TrendingUp,
      badgeCount: openWarningsCount,
    },
    { id: 'jadwal', label: 'Jadwal & Lokasi', shortLabel: 'Lokasi', icon: MapPin },
    { id: 'panduan', label: 'Tutorial & Mind Map Peran', shortLabel: 'Tutorial & Mind Map', icon: Compass },
  ];

  if (!student) {
    return (
      <LayoutShell
        destinations={destinations}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
      >
        <EmptyState
          title="Profil Siswa Belum Terhubung"
          description="Akun Anda belum terhubung dengan data induk siswa sekolah. Hubungi Super Admin."
        />
      </LayoutShell>
    );
  }

  return (
    <LayoutShell
      destinations={destinations}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
    >
      <ToastBanner feedback={feedback} onDismiss={() => setFeedback(null)} />

      {/* 1. DASHBOARD */}
      {activeTab === 'dashboard' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <p className="text-xs text-slate-600">
                {student.className} · {student.major} · NIS {student.nis}
              </p>
              <h1 className="text-2xl font-bold text-slate-900 mt-1">
                Selamat Bertugas, {student.name}
              </h1>
            </div>
            <div className="text-xs text-slate-600 tabular-nums">
              Tanggal aktif: <span className="font-mono font-semibold text-slate-900">{today}</span>
            </div>
          </div>

          <NotificationAlertPanel
            onNavigateTab={setActiveTab}
            onFeedback={setFeedback}
          />

          {(!student.teacherId || !placement) && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 text-xs text-amber-900">
              {!student.teacherId ? (
                <span>
                  <strong className="font-semibold">Tahap 1 — Menunggu Pemetaan Guru Pembimbing:</strong>{' '}
                  Akun Anda sudah terdaftar. Guru Pembimbing atau Super Admin akan memetakan pembimbing Anda terlebih dahulu.
                </span>
              ) : anyPlacement?.status === 'Menunggu Validasi Admin' ? (
                <span>
                  <strong className="font-semibold">Tahap 2 — Menunggu Validasi Admin Tempat Praktik:</strong>{' '}
                  Guru Pembimbing telah menempatkan Anda di <strong>{location?.name ?? 'Lokasi Industri'}</strong>. Menunggu persetujuan Admin Tempat Praktik sebelum presensi diaktifkan.
                </span>
              ) : anyPlacement?.status === 'Ditolak' ? (
                <span>
                  <strong className="font-semibold">Penempatan Ditolak Admin Lokasi:</strong>{' '}
                  Pengajuan di <strong>{location?.name ?? 'Lokasi Industri'}</strong> ditolak. Silakan hubungi Guru Pembimbing ({teacher?.name ?? 'Pembimbing'}) untuk penempatan ulang.
                </span>
              ) : (
                <span>
                  <strong className="font-semibold">Menunggu Penempatan Tempat Praktik:</strong>{' '}
                  Guru Pembimbing ({teacher?.name ?? 'Pembimbing'}) akan menempatkan Anda di lokasi praktik mitra industri.
                </span>
              )}
            </div>
          )}

          {/* Primary Action Split: GPS Check-in/Check-out + Today Schedule */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 sm:p-6 flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h2 className="text-base font-semibold text-slate-900">
                      Presensi Lokasi Hari Ini
                    </h2>
                    <p className="text-xs text-slate-600 mt-0.5">
                      {location
                        ? `${location.name} · Radius toleransi ${placement?.radiusMeters ?? 150}m`
                        : 'Belum ada lokasi penempatan aktif'}
                    </p>
                  </div>
                  <StatusLabel
                    value={
                      todayAttendance
                        ? todayAttendance.validationStatus
                        : 'Belum Absen'
                    }
                  />
                </div>

                {todaySchedule && placement && !todaySchedule.isHoliday ? (
                  <div className="mt-4 space-y-2.5">
                    <div className="bg-blue-50/70 border border-blue-200 rounded-lg px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-blue-900">
                        Pedoman Absen Masuk &amp; Keluar ({location?.name ?? 'Lokasi'}):
                      </span>
                      <span className="font-mono tabular-nums font-bold text-blue-900">
                        Masuk {todaySchedule.startTime} · Pulang {todaySchedule.endTime}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-3 border-y border-slate-100 text-xs">
                      <div>
                        <span className="text-slate-500 block">Shift Aktif</span>
                        <span className="font-semibold text-slate-900 mt-0.5 block">
                          {todaySchedule.shiftName}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Jam Praktik</span>
                        <span className="font-mono tabular-nums font-semibold text-slate-900 mt-0.5 block">
                          {todaySchedule.startTime} – {todaySchedule.endTime}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Tugas / Divisi</span>
                        <span className="font-semibold text-slate-900 mt-0.5 block">
                          {todaySchedule.taskRole ?? placement.assignedDivision ?? 'Front Office / Receptionist'}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Jarak GPS Terukur</span>
                        <span
                          className={`font-mono tabular-nums font-semibold mt-0.5 block ${
                            liveDistance <= placement.radiusMeters
                              ? 'text-emerald-700'
                              : 'text-red-700'
                          }`}
                        >
                          {liveDistance} m (±{activeCoords.acc}m)
                        </span>
                      </div>
                    </div>
                  </div>
                ) : (
                  <p className="mt-4 text-sm text-amber-700">
                    {todaySchedule?.isHoliday
                      ? 'Hari ini dijadwalkan Libur / Off Duty (Tidak ada kewajiban check-in/out).'
                      : placement
                      ? `Pedoman shift aktif: ${placement.shiftName} (${placement.checkInStart} – ${placement.checkOutEnd})${placement.assignedDivision ? ` · Bagian: ${placement.assignedDivision}` : ''}.`
                      : 'Tidak ada jadwal praktik aktif hari ini.'}
                  </p>
                )}

                {!todayAttendance?.checkInTime && location && (
                  <div className="mt-4 space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label
                          htmlFor="checkin-task-role"
                          className="block text-xs font-semibold text-slate-700 mb-1"
                        >
                          Peran Tugas Saat Praktik (Wajib)
                        </label>
                        <select
                          id="checkin-task-role"
                          value={taskRolePreset}
                          onChange={(e) => setTaskRolePreset(e.target.value)}
                          className="w-full px-3 py-2 text-xs font-medium border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                        >
                          {HOSPITALITY_TASK_ROLE_PRESETS.map((role) => (
                            <option key={role} value={role}>
                              {role}
                            </option>
                          ))}
                          <option value="Lainnya">Lainnya (Isi manual)...</option>
                        </select>
                      </div>
                      {taskRolePreset === 'Lainnya' && (
                        <div>
                          <label
                            htmlFor="checkin-task-custom"
                            className="block text-xs font-semibold text-slate-700 mb-1"
                          >
                            Tulis Peran Tugas Khusus
                          </label>
                          <input
                            id="checkin-task-custom"
                            type="text"
                            value={customTaskRole}
                            onChange={(e) => setCustomTaskRole(e.target.value)}
                            placeholder="Contoh: Banquet Event Staff"
                            className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                          />
                        </div>
                      )}
                    </div>

                    <div>
                      <span className="block text-xs font-semibold text-slate-700 mb-1.5">
                        Sumber Koordinat GPS
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => setGpsMode('valid')}
                          className={`px-3 py-1.5 text-xs font-medium rounded-lg border min-h-[36px] ${
                            gpsMode === 'valid'
                              ? 'bg-slate-900 text-white border-slate-900'
                              : 'bg-white text-slate-700 border-slate-300'
                          }`}
                        >
                          Dalam Radius (4m)
                        </button>
                        <button
                          type="button"
                          onClick={() => setGpsMode('low_acc')}
                          className={`px-3 py-1.5 text-xs font-medium rounded-lg border min-h-[36px] ${
                            gpsMode === 'low_acc'
                              ? 'bg-slate-900 text-white border-slate-900'
                              : 'bg-white text-slate-700 border-slate-300'
                          }`}
                        >
                          GPS Lemah (±92m)
                        </button>
                        <button
                          type="button"
                          onClick={() => setGpsMode('outside')}
                          className={`px-3 py-1.5 text-xs font-medium rounded-lg border min-h-[36px] ${
                            gpsMode === 'outside'
                              ? 'bg-slate-900 text-white border-slate-900'
                              : 'bg-white text-slate-700 border-slate-300'
                          }`}
                        >
                          Luar Radius (540m)
                        </button>
                        <button
                          type="button"
                          onClick={handleFetchRealGps}
                          disabled={gpsLoading}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-blue-200 text-blue-700 bg-blue-50 hover:bg-blue-100 min-h-[36px]"
                        >
                          <Navigation className="w-3.5 h-3.5" aria-hidden="true" />
                          {gpsLoading ? 'Membaca GPS...' : 'Gunakan GPS Perangkat'}
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label
                          htmlFor="checkin-qr"
                          className="block text-xs font-medium text-slate-700 mb-1"
                        >
                          Kode QR Lokasi {db.settings.requireDynamicQr ? '(Wajib)' : '(Opsional)'}
                        </label>
                        <input
                          id="checkin-qr"
                          type="text"
                          value={qrInput}
                          onChange={(e) => setQrInput(e.target.value)}
                          placeholder={`Contoh: ${location.dynamicQrCode}`}
                          className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="checkin-proof"
                          className="block text-xs font-medium text-slate-700 mb-1"
                        >
                          Bukti Foto Kehadiran (Opsional)
                        </label>
                        <input
                          id="checkin-proof"
                          type="text"
                          value={photoProof}
                          onChange={(e) => setPhotoProof(e.target.value)}
                          placeholder="nama_file_foto.jpg"
                          className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {todayAttendance && (
                  <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-4 bg-slate-50 rounded-lg p-3.5 text-xs">
                    <div>
                      <span className="text-slate-500 block">Peran Tugas</span>
                      <span className="text-sm font-semibold text-slate-900">
                        {todayAttendance.taskRole}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Waktu Check-in</span>
                      <span className="font-mono tabular-nums text-sm font-semibold text-slate-900">
                        {todayAttendance.checkInTime ?? '—'}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Waktu Check-out</span>
                      <span className="font-mono tabular-nums text-sm font-semibold text-slate-900">
                        {todayAttendance.checkOutTime ?? 'Belum tercatat'}
                      </span>
                    </div>
                  </div>
                )}
              </div>

              <div className="mt-5 flex flex-wrap gap-3">
                {!todayAttendance?.checkInTime ? (
                  <button
                    type="button"
                    onClick={handleCheckIn}
                    disabled={!placement || isReadOnlyArchive}
                    className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors disabled:opacity-50"
                  >
                    <MapPin className="w-4 h-4" aria-hidden="true" />
                    Check-in Sekarang
                  </button>
                ) : !todayAttendance.checkOutTime ? (
                  <button
                    type="button"
                    onClick={handleCheckOut}
                    disabled={isReadOnlyArchive}
                    className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-amber-600 hover:bg-amber-700 rounded-lg transition-colors disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                    Check-out Selesai Praktik
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setActiveTab('jurnal')}
                    className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors"
                  >
                    <BookOpen className="w-4 h-4" aria-hidden="true" />
                    Tulis / Cek Jurnal Hari Ini
                  </button>
                )}
              </div>
            </section>

            {/* Right: Mentor, Guru & Quick Action Links */}
            <aside className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 sm:p-6 flex flex-col justify-between">
              <div className="space-y-4">
                <h2 className="text-base font-semibold text-slate-900">
                  Pembimbing &amp; Tindak Lanjut
                </h2>
                <div className="space-y-3 text-sm divide-y divide-slate-100">
                  <div className="pt-1">
                    <span className="text-xs text-slate-500 block">Mentor Tempat Praktik</span>
                    <span className="font-semibold text-slate-900">
                      {mentor?.name ?? 'Belum ditetapkan'}
                    </span>
                    {mentor && (
                      <span className="block text-xs text-slate-600">{mentor.position}</span>
                    )}
                  </div>
                  <div className="pt-3">
                    <span className="text-xs text-slate-500 block">Bagian / Divisi Bertugas</span>
                    <span className="font-semibold text-slate-900">
                      {anyPlacement?.assignedDivision || 'Menunggu penempatan divisi oleh Admin Industri'}
                    </span>
                  </div>
                  <div className="pt-3">
                    <span className="text-xs text-slate-500 block">Guru Pembimbing</span>
                    <span className="font-semibold text-slate-900">
                      {teacher?.name ?? 'Belum ditetapkan'}
                    </span>
                    {teacher && (
                      <span className="block text-xs text-slate-600">
                        NIP {teacher.nip} · {teacher.department}
                      </span>
                    )}
                  </div>
                  <div className="pt-3">
                    <span className="text-xs text-slate-500 block">Periode Penempatan</span>
                    <span className="font-mono tabular-nums text-xs font-medium text-slate-800">
                      {placement ? `${placement.startDate} s.d. ${placement.endDate}` : '—'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-5 pt-4 border-t border-slate-100 grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setActiveTab('jurnal')}
                  className="min-h-[44px] px-3 py-2 text-xs font-semibold text-slate-800 border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
                >
                  Isi Jurnal Harian
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('izin')}
                  className="min-h-[44px] px-3 py-2 text-xs font-semibold text-slate-800 border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
                >
                  Ajukan Izin / Sakit
                </button>
              </div>
            </aside>
          </div>

          {/* 4-column KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <span className="text-xs text-slate-600 block">Persentase Kehadiran</span>
              <span className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1 block">
                {summary.attendancePercentage}%
              </span>
              <span className="text-xs text-slate-500 mt-1 block">
                {summary.hadir} hadir · {summary.terlambat} terlambat
              </span>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <span className="text-xs text-slate-600 block">Jurnal Terkirim</span>
              <span className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1 block">
                {studentJournals.filter((j) => j.status !== 'Draft').length}/{studentJournals.length}
              </span>
              <span className="text-xs text-slate-500 mt-1 block">
                Dokumentasi kegiatan praktik
              </span>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <span className="text-xs text-slate-600 block">Rata-rata Evaluasi</span>
              <span className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1 block">
                {competencyAvg.overall > 0 ? `${competencyAvg.overall}/5` : '—'}
              </span>
              <span className="text-xs text-slate-500 mt-1 block">
                Dari {competencyAvg.count} penilaian mentor
              </span>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <span className="text-xs text-slate-600 block">Peringatan Aktif</span>
              <span
                className={`text-2xl font-bold font-mono tabular-nums mt-1 block ${
                  openWarningsCount > 0 ? 'text-amber-700' : 'text-emerald-700'
                }`}
              >
                {openWarningsCount}
              </span>
              <span className="text-xs text-slate-500 mt-1 block">
                {openWarningsCount > 0 ? 'Perlu tindak lanjut' : 'Semua aman'}
              </span>
            </div>
          </div>

          {/* Open warnings preview if any */}
          {openWarningsCount > 0 && (
            <section className="bg-white border border-amber-300 rounded-xl p-5">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-700" aria-hidden="true" />
                  <h2 className="text-sm font-semibold text-slate-900">
                    Catatan &amp; Peringatan yang Memerlukan Respons
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('perkembangan')}
                  className="text-xs font-semibold text-blue-700 hover:underline whitespace-nowrap"
                >
                  Lihat Semua
                </button>
              </div>
              <div className="mt-3 divide-y divide-slate-100">
                {studentWarnings
                  .filter((w) => w.status !== 'Resolved' && w.status !== 'Closed')
                  .slice(0, 2)
                  .map((w) => (
                    <div key={w.id} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <div className="text-sm font-medium text-slate-900">{w.title}</div>
                        <div className="text-xs text-slate-600">{w.description}</div>
                      </div>
                      <StatusLabel value={w.status} />
                    </div>
                  ))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* 2. ABSENSI & KOREKSI */}
      {activeTab === 'absensi' && (
        <div className="space-y-6">
          <div>
            <h1 className="text-xl font-bold text-slate-900">Riwayat Absensi &amp; Koreksi</h1>
            <p className="text-sm text-slate-600 mt-1">
              Data asli tetap tersimpan dalam jejak audit. Gunakan tombol Ajukan Koreksi jika
              terjadi lupa check-out atau kendala GPS.
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4">Tanggal</th>
                    <th className="py-3 px-4">Shift</th>
                    <th className="py-3 px-4">Peran Tugas</th>
                    <th className="py-3 px-4">Check-in</th>
                    <th className="py-3 px-4">Check-out</th>
                    <th className="py-3 px-4">Jarak GPS</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Validasi</th>
                    <th className="py-3 px-4 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {studentAttendance.map((att) => (
                    <tr key={att.id} className="hover:bg-slate-50">
                      <td className="py-3 px-4 font-mono tabular-nums text-slate-900 whitespace-nowrap">
                        {att.date}
                      </td>
                      <td className="py-3 px-4 text-slate-700 whitespace-nowrap">
                        {att.shiftName}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-700">
                        {att.taskRole}
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-slate-900">
                        {att.checkInTime ?? '—'}
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-slate-900">
                        {att.checkOutTime ?? (
                          <span className="text-amber-700 font-sans text-xs font-medium">
                            Belum check-out
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-600">
                        {att.distanceMeters !== null ? `${att.distanceMeters} m` : '—'}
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
                          onClick={() => openCorrectionModal(att)}
                          className="px-3 py-1.5 text-xs font-semibold text-amber-800 border border-amber-300 bg-amber-50 hover:bg-amber-100 rounded-lg transition-colors"
                        >
                          Ajukan Koreksi
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Correction Requests List */}
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <h2 className="text-base font-semibold text-slate-900 mb-3">
              Riwayat Permintaan Koreksi
            </h2>
            {db.attendanceCorrections.filter((c) => c.studentId === student.id).length === 0 ? (
              <p className="text-sm text-slate-600">Belum ada permintaan koreksi absensi.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {db.attendanceCorrections
                  .filter((c) => c.studentId === student.id)
                  .map((c) => (
                    <div key={c.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <div className="text-sm font-semibold text-slate-900">
                          {c.issueType} · Record {c.attendanceId}
                        </div>
                        <div className="text-xs text-slate-600 mt-0.5">
                          Usulan: In {c.proposedChange.checkInTime ?? '-'} / Out{' '}
                          {c.proposedChange.checkOutTime ?? '-'} ({c.proposedChange.attendanceStatus}) ·{' '}
                          Alasan: {c.reason}
                        </div>
                        {c.reviewNote && (
                          <div className="text-xs text-slate-700 mt-1">
                            Catatan pemeriksa: {c.reviewNote}
                          </div>
                        )}
                      </div>
                      <StatusLabel value={c.status} />
                    </div>
                  ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 3. JURNAL HARIAN */}
      {activeTab === 'jurnal' && (
        <div className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 print:hidden">
            <div>
              <h1 className="text-xl font-bold text-slate-900">Jurnal Harian &amp; Rekap Praktik</h1>
              <p className="text-xs text-slate-600 mt-0.5">
                Sertakan tautan foto kegiatan Google Drive atau media sosial, pantau tanda bintang pembimbing, dan cetak rekap mingguan/bulanan.
              </p>
            </div>
            <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
              <button
                type="button"
                onClick={() => setJournalSubView('form')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md ${
                  journalSubView === 'form' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                Tulis &amp; Daftar Jurnal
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
              <button
                type="button"
                onClick={() => setJournalSubView('portfolio')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md ${
                  journalSubView === 'portfolio' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                Portofolio Saya
              </button>
            </div>
          </div>

          {journalSubView === 'recap' ? (
            <JournalRecapPanel
              journals={studentJournals}
              reviews={db.journalReviews}
              students={[student]}
              locations={db.practiceLocations}
              today={today}
              title={`Rekapitulasi Jurnal — ${student.name}`}
              hideStudentFilter
              defaultStudentId={student.id}
              onFeedback={setFeedback}
            />
          ) : journalSubView === 'portfolio' ? (
            <StudentPortfolioRecapPanel
              students={[student]}
              users={db.users}
              teachers={db.teachers}
              locations={db.practiceLocations}
              practiceAdmins={db.practiceAdmins}
              placements={db.placements.filter((p) => p.studentId === student.id)}
              attendanceRecords={studentAttendance}
              attendanceValidations={db.attendanceValidations}
              dailyJournals={studentJournals}
              journalReviews={db.journalReviews}
              settings={db.settings}
              today={today}
              defaultStudentId={student.id}
              hideStudentSelector
              onFeedback={setFeedback}
            />
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <section className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
                <div className="flex items-center justify-between gap-2 mb-4">
                  <div>
                    <h2 className="text-lg font-bold text-slate-900">
                      {editingJournal ? 'Revisi Jurnal Harian' : 'Tulis Jurnal Harian'}
                    </h2>
                    <p className="text-xs text-slate-600">
                      Dokumentasikan kompetensi, hasil kerja, kendala, solusi, dan link bukti foto kegiatan.
                    </p>
                  </div>
                  {editingJournal && (
                    <button
                      type="button"
                      onClick={() => setEditingJournal(null)}
                      className="text-xs font-semibold text-slate-600 hover:text-slate-900"
                    >
                      Batal Edit
                    </button>
                  )}
                </div>

                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label htmlFor="j-date" className="block text-xs font-semibold text-slate-700 mb-1">
                        Tanggal
                      </label>
                      <input
                        id="j-date"
                        type="date"
                        value={jDate}
                        onChange={(e) => setJDate(e.target.value)}
                        className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label htmlFor="j-start" className="block text-xs font-semibold text-slate-700 mb-1">
                        Jam Mulai
                      </label>
                      <input
                        id="j-start"
                        type="time"
                        value={jStart}
                        onChange={(e) => setJStart(e.target.value)}
                        className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label htmlFor="j-end" className="block text-xs font-semibold text-slate-700 mb-1">
                        Jam Selesai
                      </label>
                      <input
                        id="j-end"
                        type="time"
                        value={jEnd}
                        onChange={(e) => setJEnd(e.target.value)}
                        className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="j-comp" className="block text-xs font-semibold text-slate-700 mb-1">
                      Kompetensi / Target yang Dikerjakan
                    </label>
                    <input
                      id="j-comp"
                      type="text"
                      value={jComp}
                      onChange={(e) => setJComp(e.target.value)}
                      placeholder="Contoh: Prosedur Check-in Tamu VIP & Pengoperasian PMS"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>

                  <div>
                    <label htmlFor="j-act" className="block text-xs font-semibold text-slate-700 mb-1">
                      Deskripsi Pekerjaan / Kegiatan
                    </label>
                    <textarea
                      id="j-act"
                      rows={3}
                      value={jAct}
                      onChange={(e) => setJAct(e.target.value)}
                      placeholder="Jelaskan langkah kerja yang dilakukan selama shift..."
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>

                  <div>
                    <label htmlFor="j-out" className="block text-xs font-semibold text-slate-700 mb-1">
                      Hasil Pekerjaan / Pembelajaran
                    </label>
                    <textarea
                      id="j-out"
                      rows={2}
                      value={jOut}
                      onChange={(e) => setJOut(e.target.value)}
                      placeholder="Output terukur yang berhasil dicapai..."
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="j-obs" className="block text-xs font-semibold text-slate-700 mb-1">
                        Kendala
                      </label>
                      <textarea
                        id="j-obs"
                        rows={2}
                        value={jObs}
                        onChange={(e) => setJObs(e.target.value)}
                        placeholder="Hambatan yang ditemui..."
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label htmlFor="j-sol" className="block text-xs font-semibold text-slate-700 mb-1">
                        Solusi
                      </label>
                      <textarea
                        id="j-sol"
                        rows={2}
                        value={jSol}
                        onChange={(e) => setJSol(e.target.value)}
                        placeholder="Langkah penyelesaian..."
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="j-ref" className="block text-xs font-semibold text-slate-700 mb-1">
                      Refleksi Pembelajaran
                    </label>
                    <textarea
                      id="j-ref"
                      rows={2}
                      value={jRef}
                      onChange={(e) => setJRef(e.target.value)}
                      placeholder="Apa pelajaran utama hari ini?"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="j-url" className="block text-xs font-semibold text-slate-700 mb-1">
                        Link Foto Bukti Google Drive / Sosmed (https://)
                      </label>
                      <input
                        id="j-url"
                        type="url"
                        value={jUrl}
                        onChange={(e) => setJUrl(e.target.value)}
                        placeholder="https://drive.google.com/file/d/..."
                        className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label htmlFor="j-doc" className="block text-xs font-semibold text-slate-700 mb-1">
                        Nama File / Catatan Lampiran (Opsional)
                      </label>
                      <input
                        id="j-doc"
                        type="text"
                        value={jDoc}
                        onChange={(e) => setJDoc(e.target.value)}
                        placeholder="foto_kegiatan_shift.jpg"
                        className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-3 pt-2">
                    <button
                      type="button"
                      disabled={isReadOnlyArchive}
                      onClick={() => handleSaveJournal(false)}
                      className="min-h-[44px] px-4 py-2 text-xs font-semibold text-slate-800 border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-50"
                    >
                      Simpan Draft
                    </button>
                    <button
                      type="button"
                      disabled={isReadOnlyArchive}
                      onClick={() => handleSaveJournal(true)}
                      className="flex-1 min-h-[44px] px-4 py-2 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg disabled:opacity-50"
                    >
                      {editingJournal ? 'Simpan Perbaikan Jurnal' : 'Kirim Jurnal'}
                    </button>
                  </div>
                </div>
              </section>

              <section className="lg:col-span-6 space-y-4">
                <h2 className="text-base font-semibold text-slate-900">
                  Daftar Jurnal &amp; Monitoring Bintang Pembimbing
                </h2>
                {studentJournals.length === 0 ? (
                  <EmptyState
                    title="Belum Ada Jurnal"
                    description="Mulai dokumentasikan kegiatan harian Anda menggunakan formulir di samping."
                  />
                ) : (
                  studentJournals.map((j) => {
                    const reviews = db.journalReviews.filter((r) => r.journalId === j.id);
                    const urlCheck = sanitizeExternalHttpUrl(j.evidenceUrl);
                    return (
                      <article
                        key={j.id}
                        className="bg-white border border-slate-200 rounded-xl p-5 space-y-3"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <h3 className="text-sm font-semibold text-slate-900">
                              {j.competency}
                            </h3>
                            <p className="text-xs text-slate-600 mt-0.5 tabular-nums">
                              {j.date} · {j.startTime}–{j.endTime} · {j.shiftName}
                            </p>
                          </div>
                          <StatusLabel value={j.status} />
                        </div>

                        {j.attendanceMismatch && (
                          <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                            Catatan sistem: absensi pada tanggal {j.date} belum divalidasi atau belum lengkap.
                          </p>
                        )}

                        <p className="text-sm text-slate-700 leading-relaxed">{j.activities}</p>
                        <div className="text-xs text-slate-600 space-y-1">
                          <p>
                            <span className="font-semibold text-slate-800">Hasil:</span> {j.outcomes}
                          </p>
                          <p>
                            <span className="font-semibold text-slate-800">Kendala &amp; Solusi:</span>{' '}
                            {j.obstacles} → {j.solutions}
                          </p>
                          <p>
                            <span className="font-semibold text-slate-800">Refleksi:</span> {j.reflection}
                          </p>
                          {urlCheck.valid && urlCheck.normalized && (
                            <p className="pt-1">
                              <a
                                href={urlCheck.normalized}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 font-semibold text-blue-700 hover:underline"
                              >
                                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                                Buka Bukti Foto (Drive/Sosmed)
                              </a>
                            </p>
                          )}
                        </div>

                        <JournalStarSummaryStrip reviews={reviews} />

                        {reviews.length > 0 && (
                          <div className="pt-3 border-t border-slate-100 space-y-2">
                            {reviews.map((rev) => (
                              <div key={rev.id} className="text-xs text-slate-700">
                                <span className="font-semibold text-slate-900">
                                  {rev.reviewerName} (
                                  {rev.reviewerRole === 'guru' ? 'Guru' : 'Mentor Industri'}):
                                </span>{' '}
                                {rev.comment}
                                {rev.followUpInstruction && (
                                  <span className="block text-blue-800 mt-0.5">
                                    Tindak lanjut: {rev.followUpInstruction}
                                  </span>
                                )}
                              </div>
                            ))}
                          </div>
                        )}

                        <div className="pt-2">
                          {canStudentEditJournal(j.status) ? (
                            <button
                              type="button"
                              disabled={isReadOnlyArchive}
                              onClick={() => startEditJournal(j)}
                              className="text-xs font-semibold text-amber-700 hover:underline disabled:opacity-50"
                            >
                              Perbaiki / Edit Jurnal (Belum Divalidasi)
                            </button>
                          ) : (
                            <span className="text-[11px] font-medium text-slate-500">
                              Terkunci — Jurnal sudah divalidasi pembimbing
                            </span>
                          )}
                        </div>
                      </article>
                    );
                  })
                )}
              </section>
            </div>
          )}
        </div>
      )}

      {/* 4. IZIN & SAKIT */}
      {activeTab === 'izin' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
            <h1 className="text-lg font-bold text-slate-900">Pengajuan Izin &amp; Sakit</h1>
            <p className="text-xs text-slate-600 mt-1">
              Izin terencana wajib diajukan minimal H-1 beserta surat keterangan. Sakit dapat
              diajukan pada hari yang sama.
            </p>

            <form onSubmit={handleLeaveSubmit} className="mt-4 space-y-4">
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                <button
                  type="button"
                  onClick={() => setReqKind('izin')}
                  className={`flex-1 py-2 text-xs font-semibold rounded-md ${
                    reqKind === 'izin' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  Izin Terencana (H-1)
                </button>
                <button
                  type="button"
                  onClick={() => setReqKind('sakit')}
                  className={`flex-1 py-2 text-xs font-semibold rounded-md ${
                    reqKind === 'sakit' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  Sakit
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="req-date" className="block text-xs font-semibold text-slate-700 mb-1">
                    Tanggal Praktik
                  </label>
                  <input
                    id="req-date"
                    type="date"
                    required
                    value={reqDate}
                    onChange={(e) => setReqDate(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label htmlFor="req-days" className="block text-xs font-semibold text-slate-700 mb-1">
                    Durasi (Hari)
                  </label>
                  <input
                    id="req-days"
                    type="number"
                    min={1}
                    max={14}
                    value={reqDays}
                    onChange={(e) => setReqDays(Number(e.target.value))}
                    className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="req-letter" className="block text-xs font-semibold text-slate-700 mb-1">
                  Jenis Surat Keterangan
                </label>
                <select
                  id="req-letter"
                  value={reqLetterType}
                  onChange={(e) =>
                    setReqLetterType(e.target.value as LeaveOrSickRequest['letterType'])
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  <option value="Surat Dokter">Surat Dokter / Fasilitas Kesehatan</option>
                  <option value="Surat Keterangan Resmi">Surat Keterangan Sekolah / Resmi</option>
                  {db.settings.allowParentSickNote && (
                    <option value="Surat Orang Tua">Surat Keterangan Orang Tua</option>
                  )}
                </select>
              </div>

              <div>
                <label htmlFor="req-file" className="block text-xs font-semibold text-slate-700 mb-1">
                  Lampiran Surat (PDF / Foto) — Wajib
                </label>
                <input
                  id="req-file"
                  type="text"
                  value={reqAttachment}
                  onChange={(e) => setReqAttachment(e.target.value)}
                  placeholder="Contoh: surat_izin_orangtua.pdf"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label htmlFor="req-reason" className="block text-xs font-semibold text-slate-700 mb-1">
                  Alasan &amp; Keterangan
                </label>
                <textarea
                  id="req-reason"
                  rows={3}
                  value={reqReason}
                  onChange={(e) => setReqReason(e.target.value)}
                  placeholder="Jelaskan alasan pengajuan izin atau sakit..."
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <button
                type="submit"
                disabled={isReadOnlyArchive}
                className="w-full min-h-[44px] px-4 py-2.5 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg disabled:opacity-50"
              >
                Kirim Pengajuan {reqKind === 'izin' ? 'Izin' : 'Sakit'}
              </button>
            </form>
          </section>

          <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5">
            <h2 className="text-base font-semibold text-slate-900 mb-4">
              Riwayat Pengajuan Saya
            </h2>
            {studentRequests.length === 0 ? (
              <EmptyState
                title="Belum Ada Pengajuan"
                description="Semua pengajuan izin dan sakit Anda akan tercatat di sini beserta status verifikasinya."
              />
            ) : (
              <div className="divide-y divide-slate-100">
                {studentRequests.map((req) => (
                  <div key={req.id} className="py-3.5 space-y-1.5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="text-sm font-semibold text-slate-900">
                          {req.kind === 'izin' ? 'Izin' : 'Sakit'} ·{' '}
                          <span className="font-mono tabular-nums">{req.targetDate}</span> ({req.durationDays} hari)
                        </div>
                        <div className="text-xs text-slate-600 mt-0.5">
                          {req.letterType} · Lampiran: {req.attachmentName}
                        </div>
                      </div>
                      <StatusLabel value={req.status} />
                    </div>
                    <p className="text-xs text-slate-700">{req.reason}</p>
                    {req.reviewNote && (
                      <p className="text-xs text-slate-600">
                        Catatan validator: {req.reviewNote}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* 5. PERKEMBANGAN & WARNING */}
      {activeTab === 'perkembangan' && (
        <div className="space-y-6">
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              Perkembangan Kompetensi &amp; Warning
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Ringkasan capaian kompetensi dari penilaian mentor industri serta tindak lanjut masalah.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <section className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
              <h2 className="text-base font-semibold text-slate-900">
                Profil Skor Kompetensi (Skala 1–5)
              </h2>
              {[
                { label: 'Sikap & Etika Kerja', val: competencyAvg.sikap },
                { label: 'Disiplin & Ketepatan Waktu', val: competencyAvg.disiplin },
                { label: 'Keterampilan Teknis', val: competencyAvg.keterampilan },
                { label: 'Inisiatif & Komunikasi', val: competencyAvg.inisiatif },
              ].map((dim) => (
                <div key={dim.label}>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="font-medium text-slate-700">{dim.label}</span>
                    <span className="font-mono tabular-nums font-semibold text-slate-900">
                      {dim.val} / 5.0
                    </span>
                  </div>
                  <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-blue-700 rounded-full"
                      style={{ width: `${Math.min(100, (dim.val / 5) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </section>

            <section className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
              <h2 className="text-base font-semibold text-slate-900">
                Peringatan &amp; Tindak Lanjut
              </h2>
              {studentWarnings.length === 0 ? (
                <EmptyState
                  title="Tidak Ada Peringatan"
                  description="Kehadiran dan dokumentasi jurnal Anda berjalan sesuai ketentuan."
                />
              ) : (
                <div className="space-y-4">
                  {studentWarnings.map((w) => (
                    <div key={w.id} className="border border-slate-200 rounded-lg p-4 space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <PriorityLabel priority={w.priority} />
                          <h3 className="text-sm font-semibold text-slate-900 mt-0.5">
                            {w.title}
                          </h3>
                        </div>
                        <StatusLabel value={w.status} />
                      </div>
                      <p className="text-xs text-slate-600">{w.description}</p>
                      {w.followUpNotes && (
                        <p className="text-xs text-slate-800 bg-slate-50 p-2.5 rounded">
                          Arahan pembimbing: {w.followUpNotes}
                        </p>
                      )}
                      {w.studentResponse && (
                        <p className="text-xs text-blue-800">
                          Respons Anda: {w.studentResponse}
                        </p>
                      )}
                      {w.status !== 'Resolved' && w.status !== 'Closed' && (
                        <div className="flex gap-2 pt-1">
                          <input
                            type="text"
                            aria-label={`Tanggapan untuk ${w.title}`}
                            value={warningReplyMap[w.id] ?? ''}
                            onChange={(e) =>
                              setWarningReplyMap((prev) => ({
                                ...prev,
                                [w.id]: e.target.value,
                              }))
                            }
                            placeholder="Tulis klarifikasi atau komitmen perbaikan..."
                            className="flex-1 px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                          />
                          <button
                            type="button"
                            disabled={isReadOnlyArchive}
                            onClick={async () => {
                              const res = await respondToWarning(
                                w.id,
                                warningReplyMap[w.id] ?? ''
                              );
                              setFeedback({ ok: res.ok, message: res.message });
                              if (res.ok) {
                                setWarningReplyMap((prev) => ({ ...prev, [w.id]: '' }));
                              }
                            }}
                            className="px-3 py-1.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg whitespace-nowrap disabled:opacity-50"
                          >
                            Kirim Respons
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      )}

      {/* 6. JADWAL & LOKASI */}
      {activeTab === 'jadwal' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <section className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h1 className="text-lg font-bold text-slate-900">
                  {location?.name ?? 'Belum Ada Lokasi'}
                </h1>
                <p className="text-xs text-slate-600 mt-0.5">
                  {location?.industrySector} · {location?.address}
                </p>
              </div>
              {placement && <StatusLabel value={placement.status} />}
            </div>

            {location && placement && (
              <>
                <div className="grid grid-cols-2 gap-3 text-xs border-y border-slate-100 py-3">
                  <div>
                    <span className="text-slate-500 block">Koordinat Titik Praktik</span>
                    <span className="font-mono tabular-nums font-semibold text-slate-900">
                      {location.latitude}, {location.longitude}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Radius Toleransi GPS</span>
                    <span className="font-mono tabular-nums font-semibold text-slate-900">
                      {placement.radiusMeters} meter
                    </span>
                  </div>
                </div>

                {/* Clean Technical Geofence Radar SVG */}
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex flex-col items-center">
                  <svg
                    viewBox="0 0 260 160"
                    className="w-full max-w-[280px] h-40"
                    role="img"
                    aria-label="Visualisasi radius lokasi praktik dan posisi GPS"
                  >
                    <circle cx="130" cy="80" r="62" fill="#EFF6FF" stroke="#93C5FD" strokeDasharray="4 4" />
                    <circle cx="130" cy="80" r="34" fill="#DBEAFE" stroke="#3B82F6" strokeWidth="1" />
                    <circle cx="130" cy="80" r="6" fill="#1D4ED8" />
                    <circle
                      cx={gpsMode === 'outside' ? 215 : 138}
                      cy={gpsMode === 'outside' ? 42 : 76}
                      r="5"
                      fill={liveDistance <= placement.radiusMeters ? '#15803D' : '#B91C1C'}
                    />
                    <text x="130" y="152" textAnchor="middle" fontSize="10" fill="#475569">
                      Titik Lokasi ({placement.radiusMeters}m) · Jarak Anda {liveDistance}m
                    </text>
                  </svg>
                </div>
              </>
            )}
          </section>

          <section className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-5">
            <div className="flex items-center gap-2 mb-4">
              <CalendarClock className="w-4 h-4 text-slate-700" aria-hidden="true" />
              <h2 className="text-base font-semibold text-slate-900">
                Jadwal &amp; Shift Praktik Aktif
              </h2>
            </div>
            <div className="divide-y divide-slate-100">
              {db.schedules
                .filter((s) => s.studentId === student.id)
                .sort((a, b) => a.date.localeCompare(b.date))
                .map((sch) => (
                  <div
                    key={sch.id}
                    className="py-2.5 flex items-center justify-between text-sm"
                  >
                    <div>
                      <span className="font-mono tabular-nums font-semibold text-slate-900">
                        {sch.date}
                      </span>
                      {sch.date === today && (
                        <span className="ml-2 text-xs font-semibold text-blue-700">
                          Hari Ini
                        </span>
                      )}
                      <span className="block text-xs text-slate-600">
                        {sch.isHoliday
                          ? 'Libur / Off Duty'
                          : `${sch.shiftName} · ${sch.taskRole ?? 'Front Office / Receptionist'}`}
                      </span>
                    </div>
                    <span className="font-mono tabular-nums text-xs font-medium text-slate-800">
                      {sch.isHoliday ? 'Libur' : `${sch.startTime} – ${sch.endTime}`}
                    </span>
                  </div>
                ))}
            </div>
          </section>
        </div>
      )}

      {activeTab === 'panduan' && (
        <RoleTutorialAndMindMapPage
          defaultRole="siswa"
          activeUserRole={currentUser?.role}
          onNavigateTab={setActiveTab}
        />
      )}

      {/* Modal: Pengajuan Koreksi Absensi */}
      <Modal
        open={Boolean(corrTarget)}
        onClose={() => setCorrTarget(null)}
        title="Ajukan Koreksi Absensi"
        subtitle={
          corrTarget
            ? `Tanggal ${corrTarget.date} · Data asli akan tetap disimpan dalam audit log`
            : undefined
        }
      >
        <form onSubmit={handleSubmitCorrection} className="space-y-4">
          <div>
            <label htmlFor="corr-type" className="block text-xs font-semibold text-slate-700 mb-1">
              Jenis Kesalahan / Kendala
            </label>
            <select
              id="corr-type"
              value={corrType}
              onChange={(e) =>
                setCorrType(e.target.value as AttendanceCorrection['issueType'])
              }
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              <option value="Lupa check-out">Lupa check-out</option>
              <option value="GPS tidak akurat">GPS tidak akurat</option>
              <option value="Salah jadwal shift">Salah jadwal shift</option>
              <option value="Tidak ada absensi masuk">Tidak ada absensi masuk</option>
            </select>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label htmlFor="corr-in" className="block text-xs font-semibold text-slate-700 mb-1">
                Usulan Check-in
              </label>
              <input
                id="corr-in"
                type="time"
                value={corrIn}
                onChange={(e) => setCorrIn(e.target.value)}
                className="w-full px-2.5 py-2 text-xs font-mono border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label htmlFor="corr-out" className="block text-xs font-semibold text-slate-700 mb-1">
                Usulan Check-out
              </label>
              <input
                id="corr-out"
                type="time"
                value={corrOut}
                onChange={(e) => setCorrOut(e.target.value)}
                className="w-full px-2.5 py-2 text-xs font-mono border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label htmlFor="corr-st" className="block text-xs font-semibold text-slate-700 mb-1">
                Status Usulan
              </label>
              <select
                id="corr-st"
                value={corrStatus}
                onChange={(e) => setCorrStatus(e.target.value as AttendanceStatus)}
                className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white"
              >
                <option value="Hadir">Hadir</option>
                <option value="Terlambat">Terlambat</option>
              </select>
            </div>
          </div>
          <div>
            <label htmlFor="corr-ev" className="block text-xs font-semibold text-slate-700 mb-1">
              Bukti Pendukung (Opsional)
            </label>
            <input
              id="corr-ev"
              type="text"
              value={corrEvidence}
              onChange={(e) => setCorrEvidence(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label htmlFor="corr-reason" className="block text-xs font-semibold text-slate-700 mb-1">
              Alasan Koreksi (Wajib)
            </label>
            <textarea
              id="corr-reason"
              rows={3}
              required
              value={corrReason}
              onChange={(e) => setCorrReason(e.target.value)}
              placeholder="Jelaskan kronologi kendala absensi..."
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCorrTarget(null)}
              className="px-4 py-2 text-xs font-semibold text-slate-700 border border-slate-300 rounded-lg"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isReadOnlyArchive}
              className="px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg disabled:opacity-50"
            >
              Kirim Permintaan Koreksi
            </button>
          </div>
        </form>
      </Modal>
    </LayoutShell>
  );
};
