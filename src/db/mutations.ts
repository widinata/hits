import { and, eq, inArray } from 'drizzle-orm';
import { addDaysIso, getTodayIsoDate } from '../data/seedData.ts';
import {
  canStudentEditJournal,
  canTransitionWarningStatus,
  DEFAULT_TEMP_PASSWORD,
  detectAutomaticWarnings,
  detectPlacementAndShiftConflict,
  evaluateGpsCheckIn,
  evaluateGpsCheckOut,
  evaluateLeaveOrSickRequest,
  normalizeBulkDivisionAssignments,
  normalizeUniqueIdSelection,
  parseBulkUsersCsv,
  sanitizeExternalHttpUrl,
  swapScheduleShifts,
  validateAvatarImageUrl,
  validateStrongPassword,
  type ParsedMonthlyScheduleRow,
} from '../domain/rules.ts';
import type {
  AccountStatus,
  ActivityLog,
  AttendanceCorrection,
  AttendanceRecord,
  AttendanceStatus,
  AttendanceValidation,
  DailyJournal,
  JournalReview,
  LeaveOrSickRequest,
  LoginLog,
  PlacementStatus,
  PracticeLocation,
  PracticeSchedule,
  RoleCode,
  StudentPlacement,
  SystemSettings,
  User,
  WarningItem,
  WarningPriority,
  WarningStatus,
} from '../domain/types.ts';
import { hashPassword, verifyPassword } from '../lib/security.ts';
import { db } from './index.ts';
import {
  captureFullDatabaseSnapshot,
  insertActivityLog,
  loadScopedDatabaseState,
  type ArchiveSnapshotPayload,
} from './repository.ts';
import {
  activityLogs,
  attendanceCorrections,
  attendanceRecords,
  attendanceValidations,
  dailyJournals,
  journalReviews,
  leaveRequests,
  locationShifts,
  loginLogs,
  placements,
  practiceAdmins,
  practiceLocations,
  schedules,
  sessionArchives,
  students,
  systemSettings,
  teachers,
  users,
  warnings,
} from './schema.ts';

export interface MutationResult {
  ok: boolean;
  message: string;
  count?: number;
}

function nowHHmm(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(
    2,
    '0'
  )}`;
}

function nowIso(): string {
  return new Date().toISOString().slice(0, 19);
}

function buildAuditEntry(
  actor: User | null,
  entry: Omit<
    ActivityLog,
    'id' | 'timestamp' | 'userId' | 'userName' | 'userRole' | 'ipAddress' | 'device'
  >
): ActivityLog {
  return {
    id: `log-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    timestamp: nowIso(),
    userId: actor?.id ?? 'system',
    userName: actor?.name ?? 'Sistem',
    userRole: actor?.role ?? 'sistem',
    ipAddress: 'server-api',
    device: 'Cloud SQL Backend',
    ...entry,
  };
}

async function resolveActorStudent(actor: User, requestedStudentId: string) {
  const [stu] = await db
    .select()
    .from(students)
    .where(eq(students.id, requestedStudentId))
    .limit(1);
  if (!stu) return null;
  if (actor.role === 'siswa' && stu.userId !== actor.id) {
    return 'FORBIDDEN' as const;
  }
  return stu;
}

export async function performGpsCheckInDb(
  actor: User,
  input: {
    studentId: string;
    lat: number;
    lng: number;
    accuracyMeters: number;
    taskRole: string;
    qrCode?: string;
    photoProofName?: string | null;
    customTime?: string;
  }
): Promise<MutationResult> {
  try {
    const cleanTaskRole = input.taskRole.trim();
    if (!cleanTaskRole) {
      return {
        ok: false,
        message: 'Peran tugas praktik wajib dipilih atau diisi saat absen.',
      };
    }

    const stuCheck = await resolveActorStudent(actor, input.studentId);
    if (stuCheck === 'FORBIDDEN') {
      return { ok: false, message: 'Tidak diizinkan melakukan absensi untuk siswa lain.' };
    }
    if (!stuCheck) {
      return { ok: false, message: 'Data siswa tidak ditemukan.' };
    }

    const today = getTodayIsoDate();
    const [placement] = await db
      .select()
      .from(placements)
      .where(and(eq(placements.studentId, input.studentId), eq(placements.status, 'Aktif')))
      .limit(1);
    if (!placement) {
      return { ok: false, message: 'Siswa belum memiliki penempatan praktik aktif.' };
    }

    const [location] = await db
      .select()
      .from(practiceLocations)
      .where(eq(practiceLocations.id, placement.locationId))
      .limit(1);
    if (!location) {
      return { ok: false, message: 'Lokasi praktik tidak ditemukan.' };
    }

    const [schedule] = await db
      .select()
      .from(schedules)
      .where(and(eq(schedules.studentId, input.studentId), eq(schedules.date, today)))
      .limit(1);

    const [existingToday] = await db
      .select()
      .from(attendanceRecords)
      .where(
        and(
          eq(attendanceRecords.studentId, input.studentId),
          eq(attendanceRecords.date, today)
        )
      )
      .limit(1);

    if (existingToday && existingToday.checkInTime) {
      return { ok: false, message: 'Check-in hari ini sudah tercatat.' };
    }

    const [settingsRow] = await db
      .select()
      .from(systemSettings)
      .where(eq(systemSettings.id, 'default'))
      .limit(1);

    const nowTime = input.customTime || nowHHmm();
    const evalRes = evaluateGpsCheckIn({
      studentLat: input.lat,
      studentLng: input.lng,
      locationLat: location.latitude,
      locationLng: location.longitude,
      radiusMeters: placement.radiusMeters,
      gpsAccuracyMeters: input.accuracyMeters,
      maxGpsAccuracyMeters: settingsRow?.maxGpsAccuracyMeters ?? 80,
      scheduledStartTime: schedule?.startTime ?? placement.checkInStart,
      checkInTime: nowTime,
      lateGraceMinutes: settingsRow?.lateGraceMinutes ?? 10,
      hasActiveSchedule: Boolean(schedule && !schedule.isHoliday),
      requireDynamicQr: settingsRow?.requireDynamicQr ?? true,
      providedQrCode: input.qrCode,
      expectedQrCode: location.dynamicQrCode,
    });

    if (!evalRes.allowed) {
      return {
        ok: false,
        message: evalRes.rejectionReason || 'Check-in ditolak oleh aturan sistem.',
      };
    }

    const recordId = `att-${Date.now()}`;
    await db.insert(attendanceRecords).values({
      id: recordId,
      studentId: input.studentId,
      placementId: placement.id,
      locationId: location.id,
      date: today,
      shiftName: schedule?.shiftName ?? placement.shiftName,
      taskRole: cleanTaskRole,
      checkInTime: nowTime,
      checkOutTime: null,
      checkInLat: input.lat,
      checkInLng: input.lng,
      checkInAccuracyMeters: input.accuracyMeters,
      distanceMeters: evalRes.distanceMeters,
      deviceInfo: 'Web / Mobile Browser',
      qrVerified:
        Boolean(input.qrCode) &&
        input.qrCode?.trim().toUpperCase() === location.dynamicQrCode.toUpperCase(),
      photoProofName: input.photoProofName ?? null,
      attendanceStatus: evalRes.attendanceStatus,
      validationStatus: 'Menunggu validasi',
      incompleteWarning: false,
    });

    await insertActivityLog(
      buildAuditEntry(actor, {
        action: 'Check-in GPS',
        module: 'Absensi',
        recordId,
        beforeData: null,
        afterData: `Status: ${evalRes.attendanceStatus} · Peran Tugas: ${cleanTaskRole} · Jam: ${nowTime} · Jarak: ${evalRes.distanceMeters}m`,
        reason: 'Absensi masuk sesuai jadwal praktik HITS',
        result: 'Berhasil',
      })
    );

    const warnNote =
      evalRes.warnings.length > 0 ? ` Catatan: ${evalRes.warnings[0]}` : '';
    return {
      ok: true,
      message: `Check-in berhasil (${evalRes.attendanceStatus} · Tugas: ${cleanTaskRole}, jarak ${evalRes.distanceMeters}m). Menunggu validasi admin tempat praktik.${warnNote}`,
    };
  } catch (error) {
    console.error('performGpsCheckInDb failed:', error);
    throw new Error('Gagal menyimpan check-in ke database.', { cause: error });
  }
}

export async function performCheckOutDb(
  actor: User,
  attendanceId: string,
  customTime?: string
): Promise<MutationResult> {
  try {
    const [rec] = await db
      .select()
      .from(attendanceRecords)
      .where(eq(attendanceRecords.id, attendanceId))
      .limit(1);
    if (!rec) return { ok: false, message: 'Data absensi tidak ditemukan.' };

    const stuCheck = await resolveActorStudent(actor, rec.studentId);
    if (stuCheck === 'FORBIDDEN') {
      return { ok: false, message: 'Tidak diizinkan check-out untuk siswa lain.' };
    }

    if (rec.checkOutTime) {
      return { ok: false, message: 'Check-out sudah tercatat sebelumnya.' };
    }
    const outTime = customTime || nowHHmm();
    const [schedule] = await db
      .select()
      .from(schedules)
      .where(and(eq(schedules.studentId, rec.studentId), eq(schedules.date, rec.date)))
      .limit(1);
    const [placement] = await db
      .select()
      .from(placements)
      .where(eq(placements.id, rec.placementId))
      .limit(1);

    const schStart = schedule?.startTime ?? placement?.checkInStart ?? '07:00';
    const schEnd = schedule?.endTime ?? placement?.checkOutEnd ?? '15:00';
    const outEval = evaluateGpsCheckOut({
      checkOutTime: outTime,
      scheduledStartTime: schStart,
      scheduledEndTime: schEnd,
    });

    await db
      .update(attendanceRecords)
      .set({ checkOutTime: outTime, incompleteWarning: false })
      .where(eq(attendanceRecords.id, attendanceId));

    await insertActivityLog(
      buildAuditEntry(actor, {
        action: `Check-out Praktik (${outEval.verdict})`,
        module: 'Absensi',
        recordId: attendanceId,
        beforeData: `Check-in: ${rec.checkInTime} · Check-out: -`,
        afterData: `Check-in: ${rec.checkInTime} · Check-out: ${outTime} (Shift ${schStart}-${schEnd})`,
        reason: outEval.note,
        result: 'Berhasil',
      })
    );

    return { ok: true, message: outEval.note };
  } catch (error) {
    console.error('performCheckOutDb failed:', error);
    throw new Error('Gagal menyimpan check-out ke database.', { cause: error });
  }
}

export async function submitAttendanceCorrectionDb(
  actor: User,
  input: {
    attendanceId: string;
    studentId: string;
    issueType: AttendanceCorrection['issueType'];
    proposedCheckIn: string | null;
    proposedCheckOut: string | null;
    proposedStatus: AttendanceStatus;
    reason: string;
    evidenceFileName: string | null;
  }
): Promise<MutationResult> {
  try {
    if (!input.reason.trim() || input.reason.trim().length < 5) {
      return { ok: false, message: 'Alasan koreksi wajib diisi minimal 5 karakter.' };
    }
    const stuCheck = await resolveActorStudent(actor, input.studentId);
    if (stuCheck === 'FORBIDDEN') {
      return { ok: false, message: 'Tidak diizinkan mengajukan koreksi untuk siswa lain.' };
    }

    const [rec] = await db
      .select()
      .from(attendanceRecords)
      .where(eq(attendanceRecords.id, input.attendanceId))
      .limit(1);
    if (!rec) return { ok: false, message: 'Data absensi tidak ditemukan.' };

    const corrId = `cor-${Date.now()}`;
    await db.insert(attendanceCorrections).values({
      id: corrId,
      attendanceId: rec.id,
      studentId: input.studentId,
      requestedByUserId: actor.id,
      issueType: input.issueType,
      beforeSnapshot: {
        checkInTime: rec.checkInTime,
        checkOutTime: rec.checkOutTime,
        attendanceStatus: rec.attendanceStatus,
      },
      proposedChange: {
        checkInTime: input.proposedCheckIn,
        checkOutTime: input.proposedCheckOut,
        attendanceStatus: input.proposedStatus,
      },
      reason: input.reason.trim(),
      evidenceFileName: input.evidenceFileName,
      status: 'Waiting Verification',
      reviewedByUserId: null,
      reviewedAt: null,
      reviewNote: null,
      createdAt: nowIso(),
    });

    await insertActivityLog(
      buildAuditEntry(actor, {
        action: 'Ajukan Koreksi Absensi',
        module: 'Absensi',
        recordId: corrId,
        beforeData: `In: ${rec.checkInTime ?? '-'}, Out: ${rec.checkOutTime ?? '-'}`,
        afterData: `Usulan In: ${input.proposedCheckIn ?? '-'}, Out: ${input.proposedCheckOut ?? '-'}`,
        reason: input.reason.trim(),
        result: 'Berhasil',
      })
    );

    return { ok: true, message: 'Permintaan koreksi dikirim ke validator.' };
  } catch (error) {
    console.error('submitAttendanceCorrectionDb failed:', error);
    throw new Error('Gagal menyimpan permintaan koreksi.', { cause: error });
  }
}

export async function submitLeaveOrSickRequestDb(
  actor: User,
  input: {
    kind: 'izin' | 'sakit';
    studentId: string;
    targetDate: string;
    durationDays: number;
    reason: string;
    letterType: LeaveOrSickRequest['letterType'];
    attachmentName: string;
  }
): Promise<MutationResult> {
  try {
    const stuCheck = await resolveActorStudent(actor, input.studentId);
    if (stuCheck === 'FORBIDDEN') {
      return { ok: false, message: 'Tidak diizinkan mengajukan izin untuk siswa lain.' };
    }

    const [placement] = await db
      .select()
      .from(placements)
      .where(and(eq(placements.studentId, input.studentId), eq(placements.status, 'Aktif')))
      .limit(1);
    if (!placement) {
      return { ok: false, message: 'Penempatan aktif tidak ditemukan.' };
    }

    const today = getTodayIsoDate();
    const evalRes = evaluateLeaveOrSickRequest({
      kind: input.kind,
      targetDate: input.targetDate,
      submittedDate: today,
      attachmentName: input.attachmentName,
      reason: input.reason,
    });
    if (!evalRes.valid) {
      return { ok: false, message: evalRes.error || 'Pengajuan belum lengkap.' };
    }

    const reqId = `req-${Date.now()}`;
    await db.insert(leaveRequests).values({
      id: reqId,
      kind: input.kind,
      studentId: input.studentId,
      placementId: placement.id,
      targetDate: input.targetDate,
      durationDays: Math.max(1, input.durationDays),
      reason: input.reason.trim(),
      letterType: input.letterType,
      attachmentName: input.attachmentName.trim(),
      isLateRequest: evalRes.isLateRequest,
      status: evalRes.initialStatus,
      submittedAt: nowIso(),
      reviewedByUserId: null,
      reviewNote: null,
    });

    await insertActivityLog(
      buildAuditEntry(actor, {
        action: input.kind === 'izin' ? 'Pengajuan Izin' : 'Pengajuan Sakit',
        module: input.kind === 'izin' ? 'Izin' : 'Sakit',
        recordId: reqId,
        beforeData: null,
        afterData: `Tanggal: ${input.targetDate} · Status: ${evalRes.initialStatus}`,
        reason: input.reason.trim(),
        result: 'Berhasil',
      })
    );

    return {
      ok: true,
      message: evalRes.isLateRequest
        ? 'Pengajuan terkirim sebagai Late Submission (< H-1) dan memerlukan persetujuan khusus.'
        : 'Pengajuan berhasil dikirim untuk verifikasi.',
    };
  } catch (error) {
    console.error('submitLeaveOrSickRequestDb failed:', error);
    throw new Error('Gagal menyimpan pengajuan izin/sakit.', { cause: error });
  }
}

export async function reviewLeaveOrSickRequestDb(
  actor: User,
  requestId: string,
  decision: 'Approved' | 'Rejected' | 'Revision Required',
  note: string
): Promise<MutationResult> {
  try {
    const [req] = await db
      .select()
      .from(leaveRequests)
      .where(eq(leaveRequests.id, requestId))
      .limit(1);
    if (!req) return { ok: false, message: 'Pengajuan tidak ditemukan.' };

    const [placement] = await db
      .select()
      .from(placements)
      .where(eq(placements.id, req.placementId))
      .limit(1);

    await db
      .update(leaveRequests)
      .set({
        status: decision,
        reviewedByUserId: actor.id,
        reviewNote: note.trim() || null,
      })
      .where(eq(leaveRequests.id, requestId));

    if (decision === 'Approved' && placement) {
      const newStatus: AttendanceStatus = req.kind === 'izin' ? 'Izin' : 'Sakit';
      for (let i = 0; i < req.durationDays; i++) {
        const targetDay = addDaysIso(req.targetDate, i);
        const [existing] = await db
          .select()
          .from(attendanceRecords)
          .where(
            and(
              eq(attendanceRecords.studentId, req.studentId),
              eq(attendanceRecords.date, targetDay)
            )
          )
          .limit(1);
        if (existing) {
          await db
            .update(attendanceRecords)
            .set({ attendanceStatus: newStatus, validationStatus: 'Valid' })
            .where(eq(attendanceRecords.id, existing.id));
        } else {
          const [sch] = await db
            .select()
            .from(schedules)
            .where(
              and(eq(schedules.studentId, req.studentId), eq(schedules.date, targetDay))
            )
            .limit(1);
          await db.insert(attendanceRecords).values({
            id: `att-${Date.now()}-${i}`,
            studentId: req.studentId,
            placementId: placement.id,
            locationId: placement.locationId,
            date: targetDay,
            shiftName: placement.shiftName,
            taskRole: sch?.taskRole ?? 'Tugas Terjadwal',
            checkInTime: null,
            checkOutTime: null,
            checkInLat: null,
            checkInLng: null,
            checkInAccuracyMeters: null,
            distanceMeters: null,
            deviceInfo: '-',
            qrVerified: false,
            photoProofName: req.attachmentName,
            attendanceStatus: newStatus,
            validationStatus: 'Valid',
            incompleteWarning: false,
          });
        }
      }
    }

    await insertActivityLog(
      buildAuditEntry(actor, {
        action: `Verifikasi ${req.kind === 'izin' ? 'Izin' : 'Sakit'} (${decision})`,
        module: req.kind === 'izin' ? 'Izin' : 'Sakit',
        recordId: requestId,
        beforeData: `Status: ${req.status}`,
        afterData: `Status: ${decision}`,
        reason: note.trim() || 'Pemeriksaan dokumen pengajuan',
        result: 'Berhasil',
      })
    );

    return { ok: true, message: `Status pengajuan diperbarui menjadi ${decision}.` };
  } catch (error) {
    console.error('reviewLeaveOrSickRequestDb failed:', error);
    throw new Error('Gagal memverifikasi pengajuan izin/sakit.', { cause: error });
  }
}

export async function saveDailyJournalDb(
  actor: User,
  input: {
    id?: string;
    studentId: string;
    date: string;
    startTime: string;
    endTime: string;
    competency: string;
    activities: string;
    outcomes: string;
    obstacles: string;
    solutions: string;
    reflection: string;
    documentationName: string | null;
    evidenceUrl?: string | null;
    submit: boolean;
    revisionNote?: string;
  }
): Promise<MutationResult> {
  try {
    if (!input.competency.trim() || !input.activities.trim() || !input.outcomes.trim()) {
      return {
        ok: false,
        message: 'Kompetensi, deskripsi kegiatan, dan hasil pembelajaran wajib diisi.',
      };
    }

    const urlCheck = sanitizeExternalHttpUrl(input.evidenceUrl);
    if (!urlCheck.valid) {
      return {
        ok: false,
        message: urlCheck.error || 'Link bukti foto Drive / media sosial tidak valid.',
      };
    }

    const stuCheck = await resolveActorStudent(actor, input.studentId);
    if (stuCheck === 'FORBIDDEN') {
      return { ok: false, message: 'Tidak diizinkan mengubah jurnal siswa lain.' };
    }

    const [placement] = await db
      .select()
      .from(placements)
      .where(and(eq(placements.studentId, input.studentId), eq(placements.status, 'Aktif')))
      .limit(1);
    if (!placement) return { ok: false, message: 'Penempatan aktif tidak ditemukan.' };

    const [matchingAtt] = await db
      .select()
      .from(attendanceRecords)
      .where(
        and(
          eq(attendanceRecords.studentId, input.studentId),
          eq(attendanceRecords.date, input.date)
        )
      )
      .limit(1);

    const attendanceMismatch =
      !matchingAtt ||
      matchingAtt.validationStatus !== 'Valid' ||
      matchingAtt.incompleteWarning;

    const journalId = input.id || `jrn-${Date.now()}`;
    const [existing] = await db
      .select()
      .from(dailyJournals)
      .where(eq(dailyJournals.id, journalId))
      .limit(1);
    if (existing) {
      if (existing.studentId !== input.studentId) {
        return { ok: false, message: 'Data jurnal tidak sesuai dengan akun siswa.' };
      }
      if (
        actor.role === 'siswa' &&
        !canStudentEditJournal(existing.status as DailyJournal['status'])
      ) {
        return {
          ok: false,
          message:
            'Jurnal sudah divalidasi atau diberi penilaian oleh pembimbing sehingga tidak dapat diubah lagi oleh siswa.',
        };
      }
    }
    const nextStatus = input.submit ? 'Submitted' : 'Draft';

    const payload = {
      id: journalId,
      studentId: input.studentId,
      placementId: placement.id,
      locationId: placement.locationId,
      date: input.date,
      shiftName: placement.shiftName,
      startTime: input.startTime,
      endTime: input.endTime,
      competency: input.competency.trim(),
      activities: input.activities.trim(),
      outcomes: input.outcomes.trim(),
      obstacles: input.obstacles.trim() || '-',
      solutions: input.solutions.trim() || '-',
      reflection: input.reflection.trim() || '-',
      documentationName: input.documentationName,
      evidenceUrl: urlCheck.normalized,
      status: nextStatus,
      attendanceMismatch,
      studentRevisionNote: input.revisionNote ?? null,
      updatedAt: nowIso(),
    };

    if (existing) {
      await db
        .update(dailyJournals)
        .set(payload)
        .where(eq(dailyJournals.id, journalId));
    } else {
      await db.insert(dailyJournals).values(payload);
    }

    await insertActivityLog(
      buildAuditEntry(actor, {
        action: input.submit ? 'Kirim Jurnal Harian' : 'Simpan Draft Jurnal',
        module: 'Jurnal',
        recordId: journalId,
        beforeData: existing ? `Status: ${existing.status}` : null,
        afterData: `Tanggal: ${input.date} · Status: ${nextStatus}${urlCheck.normalized ? ' · Link Bukti Terlampir' : ''}`,
        reason: input.revisionNote || 'Dokumentasi kegiatan praktik harian',
        result: 'Berhasil',
      })
    );

    return {
      ok: true,
      message: input.submit
        ? 'Jurnal harian berhasil dikirim ke mentor industri & guru.'
        : 'Draft jurnal berhasil disimpan.',
    };
  } catch (error) {
    console.error('saveDailyJournalDb failed:', error);
    throw new Error('Gagal menyimpan jurnal harian.', { cause: error });
  }
}

export async function reviewJournalDb(
  actor: User,
  input: {
    journalId: string;
    comment: string;
    followUpInstruction?: string;
    starRating?: number;
    starNote?: string;
    verdict: 'Reviewed' | 'Revision Required' | 'Completed';
  }
): Promise<MutationResult> {
  try {
    if (!input.comment.trim()) {
      return { ok: false, message: 'Komentar review wajib diisi.' };
    }
    const [journal] = await db
      .select()
      .from(dailyJournals)
      .where(eq(dailyJournals.id, input.journalId))
      .limit(1);
    if (!journal) return { ok: false, message: 'Jurnal tidak ditemukan.' };

    const rawStars = Number(input.starRating ?? 5);
    const starRating = Number.isFinite(rawStars)
      ? Math.min(5, Math.max(1, Math.round(rawStars)))
      : 5;
    const starNote = input.starNote?.trim() || null;

    const isTeacher = actor.role === 'guru' || actor.role === 'super_admin';
    const nextStatus: DailyJournal['status'] =
      input.verdict === 'Revision Required'
        ? 'Revision Required'
        : input.verdict === 'Completed'
        ? 'Completed'
        : isTeacher
        ? 'Reviewed by Teacher'
        : 'Reviewed by Admin';

    await db
      .update(dailyJournals)
      .set({ status: nextStatus, updatedAt: nowIso() })
      .where(eq(dailyJournals.id, journal.id));

    await db.insert(journalReviews).values({
      id: `jrev-${Date.now()}`,
      journalId: journal.id,
      reviewerUserId: actor.id,
      reviewerRole: isTeacher ? 'guru' : 'admin_industri',
      reviewerName: actor.name,
      comment: input.comment.trim(),
      followUpInstruction: input.followUpInstruction?.trim() || null,
      starRating,
      starNote,
      verdict: input.verdict,
      createdAt: nowIso(),
    });

    await insertActivityLog(
      buildAuditEntry(actor, {
        action: `Review Jurnal (${nextStatus} · ${starRating}★)`,
        module: isTeacher ? 'Guru' : 'Jurnal',
        recordId: journal.id,
        beforeData: `Status: ${journal.status}`,
        afterData: `Status: ${nextStatus} · Bintang: ${starRating}/5${starNote ? ` (${starNote})` : ''}`,
        reason: input.comment.trim(),
        result: 'Berhasil',
      })
    );

    return { ok: true, message: `Review & tanda bintang (${starRating}★) tersimpan.` };
  } catch (error) {
    console.error('reviewJournalDb failed:', error);
    throw new Error('Gagal menyimpan review jurnal.', { cause: error });
  }
}

export async function validateAttendanceAndEvaluateDb(
  actor: User,
  input: {
    attendanceId: string;
    checkInVerdict: AttendanceValidation['checkInVerdict'];
    checkOutVerdict: AttendanceValidation['checkOutVerdict'];
    finalAttendanceStatus: AttendanceStatus;
    activityAlignment: AttendanceValidation['activityAlignment'];
    scores: AttendanceValidation['scores'];
    notes: string;
    followUpFlag: AttendanceValidation['followUpFlag'];
  }
): Promise<MutationResult> {
  try {
    const [att] = await db
      .select()
      .from(attendanceRecords)
      .where(eq(attendanceRecords.id, input.attendanceId))
      .limit(1);
    if (!att) return { ok: false, message: 'Data absensi tidak ditemukan.' };

    const [padm] = await db
      .select()
      .from(practiceAdmins)
      .where(eq(practiceAdmins.userId, actor.id))
      .limit(1);

    const [existingVal] = await db
      .select()
      .from(attendanceValidations)
      .where(eq(attendanceValidations.attendanceId, att.id))
      .limit(1);

    const valId = existingVal?.id ?? `val-${Date.now()}`;
    const nextValidationStatus =
      input.checkInVerdict === 'Tidak Valid'
        ? 'Ditolak'
        : input.checkInVerdict === 'Perlu Klarifikasi'
        ? 'Menunggu tindak lanjut guru'
        : 'Valid';

    await db
      .update(attendanceRecords)
      .set({
        attendanceStatus: input.finalAttendanceStatus,
        validationStatus: nextValidationStatus,
      })
      .where(eq(attendanceRecords.id, att.id));

    const valPayload = {
      id: valId,
      attendanceId: att.id,
      validatorId: padm?.id ?? actor.id,
      checkInVerdict: input.checkInVerdict,
      checkOutVerdict: input.checkOutVerdict,
      finalAttendanceStatus: input.finalAttendanceStatus,
      activityAlignment: input.activityAlignment,
      scores: input.scores,
      notes: input.notes.trim(),
      followUpFlag: input.followUpFlag,
      validatedAt: nowIso(),
    };

    if (existingVal) {
      await db
        .update(attendanceValidations)
        .set(valPayload)
        .where(eq(attendanceValidations.id, valId));
    } else {
      await db.insert(attendanceValidations).values(valPayload);
    }

    await insertActivityLog(
      buildAuditEntry(actor, {
        action: 'Validasi & Penilaian Industri',
        module: 'Validasi',
        recordId: att.id,
        beforeData: `Status: ${att.attendanceStatus} (${att.validationStatus})`,
        afterData: `Status: ${input.finalAttendanceStatus} (${nextValidationStatus}) · Skor rata-rata ${
          Math.round(
            ((input.scores.sikap +
              input.scores.disiplin +
              input.scores.keterampilan +
              input.scores.inisiatif) /
              4) *
              10
          ) / 10
        }/5`,
        reason: input.notes.trim() || 'Validasi harian mentor tempat praktik',
        result: 'Berhasil',
        approvalId: valId,
      })
    );

    return { ok: true, message: 'Validasi absensi dan evaluasi berhasil disimpan.' };
  } catch (error) {
    console.error('validateAttendanceAndEvaluateDb failed:', error);
    throw new Error('Gagal menyimpan validasi absensi.', { cause: error });
  }
}

export async function reviewCorrectionRequestDb(
  actor: User,
  correctionId: string,
  decision: 'Approved' | 'Rejected',
  note: string
): Promise<MutationResult> {
  try {
    const [corr] = await db
      .select()
      .from(attendanceCorrections)
      .where(eq(attendanceCorrections.id, correctionId))
      .limit(1);
    if (!corr) return { ok: false, message: 'Permintaan koreksi tidak ditemukan.' };

    const [rec] = await db
      .select()
      .from(attendanceRecords)
      .where(eq(attendanceRecords.id, corr.attendanceId))
      .limit(1);
    if (!rec) return { ok: false, message: 'Record absensi terkait tidak ditemukan.' };

    await db
      .update(attendanceCorrections)
      .set({
        status: decision,
        reviewedByUserId: actor.id,
        reviewedAt: nowIso(),
        reviewNote: note.trim() || null,
      })
      .where(eq(attendanceCorrections.id, correctionId));

    if (decision === 'Approved') {
      await db
        .update(attendanceRecords)
        .set({
          checkInTime: corr.proposedChange.checkInTime,
          checkOutTime: corr.proposedChange.checkOutTime,
          attendanceStatus: corr.proposedChange.attendanceStatus,
          validationStatus:
            actor.role === 'super_admin' || actor.role === 'guru'
              ? 'Absen dikoreksi oleh admin'
              : 'Absen diperbaiki',
          incompleteWarning: false,
        })
        .where(eq(attendanceRecords.id, rec.id));
    }

    await insertActivityLog(
      buildAuditEntry(actor, {
        action: `${decision === 'Approved' ? 'Setujui' : 'Tolak'} Koreksi Absensi`,
        module: 'Absensi',
        recordId: rec.id,
        beforeData: `In: ${rec.checkInTime ?? '-'}, Out: ${rec.checkOutTime ?? '-'}, Status: ${rec.attendanceStatus}`,
        afterData:
          decision === 'Approved'
            ? `In: ${corr.proposedChange.checkInTime ?? '-'}, Out: ${corr.proposedChange.checkOutTime ?? '-'}, Status: ${corr.proposedChange.attendanceStatus}`
            : 'Ditolak (data tetap seperti semula)',
        reason: note.trim() || corr.reason,
        result: 'Berhasil',
        approvalId: correctionId,
      })
    );

    return {
      ok: true,
      message:
        decision === 'Approved'
          ? 'Koreksi absensi disetujui dan riwayat audit tercatat.'
          : 'Permintaan koreksi ditolak.',
    };
  } catch (error) {
    console.error('reviewCorrectionRequestDb failed:', error);
    throw new Error('Gagal memverifikasi koreksi absensi.', { cause: error });
  }
}

export async function refreshLocationQrDb(
  actor: User,
  locationId: string
): Promise<MutationResult> {
  try {
    const [loc] = await db
      .select()
      .from(practiceLocations)
      .where(eq(practiceLocations.id, locationId))
      .limit(1);
    if (!loc) return { ok: false, message: 'Lokasi tidak ditemukan.' };

    const prefix = loc.dynamicQrCode.split('-').slice(0, 2).join('-') || 'PRK';
    const nextCode = `${prefix}-${Math.floor(1000 + Math.random() * 9000)}`;

    await db
      .update(practiceLocations)
      .set({ dynamicQrCode: nextCode, qrUpdatedAt: nowIso() })
      .where(eq(practiceLocations.id, locationId));

    await insertActivityLog(
      buildAuditEntry(actor, {
        action: 'Perbarui QR Dinamis Lokasi',
        module: 'Penempatan',
        recordId: locationId,
        beforeData: loc.dynamicQrCode,
        afterData: nextCode,
        reason: 'Rotasi token QR absensi lokasi',
        result: 'Berhasil',
      })
    );

    return { ok: true, message: `Kode QR baru diterbitkan: ${nextCode}` };
  } catch (error) {
    console.error('refreshLocationQrDb failed:', error);
    throw new Error('Gagal memperbarui QR lokasi.', { cause: error });
  }
}

export async function updateWarningStatusDb(
  actor: User,
  input: {
    warningId: string;
    nextStatus: WarningStatus;
    followUpNotes: string;
  }
): Promise<MutationResult> {
  try {
    const [wrn] = await db
      .select()
      .from(warnings)
      .where(eq(warnings.id, input.warningId))
      .limit(1);
    if (!wrn) return { ok: false, message: 'Warning tidak ditemukan.' };
    if (!canTransitionWarningStatus(wrn.status as WarningStatus, input.nextStatus)) {
      return {
        ok: false,
        message: `Transisi status dari ${wrn.status} ke ${input.nextStatus} tidak diizinkan oleh alur.`,
      };
    }

    await db
      .update(warnings)
      .set({
        status: input.nextStatus,
        followUpNotes: input.followUpNotes.trim() || wrn.followUpNotes,
        updatedAt: nowIso(),
      })
      .where(eq(warnings.id, input.warningId));

    await insertActivityLog(
      buildAuditEntry(actor, {
        action: `Update Warning (${input.nextStatus})`,
        module: 'Warning',
        recordId: wrn.id,
        beforeData: `Status: ${wrn.status}`,
        afterData: `Status: ${input.nextStatus}`,
        reason: input.followUpNotes.trim() || 'Tindak lanjut guru/admin',
        result: 'Berhasil',
      })
    );

    return { ok: true, message: `Status warning diperbarui menjadi ${input.nextStatus}.` };
  } catch (error) {
    console.error('updateWarningStatusDb failed:', error);
    throw new Error('Gagal memperbarui status warning.', { cause: error });
  }
}

export async function respondToWarningDb(
  actor: User,
  warningId: string,
  responseText: string
): Promise<MutationResult> {
  try {
    if (!responseText.trim()) {
      return { ok: false, message: 'Tanggapan siswa wajib diisi.' };
    }
    const [wrn] = await db
      .select()
      .from(warnings)
      .where(eq(warnings.id, warningId))
      .limit(1);
    if (!wrn) return { ok: false, message: 'Warning tidak ditemukan.' };

    const stuCheck = await resolveActorStudent(actor, wrn.studentId);
    if (stuCheck === 'FORBIDDEN') {
      return { ok: false, message: 'Tidak diizinkan menanggapi warning siswa lain.' };
    }

    await db
      .update(warnings)
      .set({
        studentResponse: responseText.trim(),
        status: wrn.status === 'Waiting Response' ? 'In Progress' : wrn.status,
        updatedAt: nowIso(),
      })
      .where(eq(warnings.id, warningId));

    await insertActivityLog(
      buildAuditEntry(actor, {
        action: 'Respons Siswa terhadap Warning',
        module: 'Warning',
        recordId: warningId,
        beforeData: wrn.studentResponse,
        afterData: responseText.trim(),
        reason: 'Klarifikasi & komitmen perbaikan siswa',
        result: 'Berhasil',
      })
    );

    return { ok: true, message: 'Tanggapan berhasil dikirim ke guru pembimbing.' };
  } catch (error) {
    console.error('respondToWarningDb failed:', error);
    throw new Error('Gagal mengirim tanggapan warning.', { cause: error });
  }
}

export async function createManualWarningDb(
  actor: User,
  input: {
    studentId: string;
    priority: WarningPriority;
    category: string;
    title: string;
    description: string;
  }
): Promise<MutationResult> {
  try {
    if (!input.title.trim() || !input.description.trim()) {
      return { ok: false, message: 'Judul dan deskripsi masalah wajib diisi.' };
    }
    const [student] = await db
      .select()
      .from(students)
      .where(eq(students.id, input.studentId))
      .limit(1);
    const [placement] = await db
      .select()
      .from(placements)
      .where(and(eq(placements.studentId, input.studentId), eq(placements.status, 'Aktif')))
      .limit(1);

    if (!student || !placement) {
      return { ok: false, message: 'Data siswa atau penempatan aktif tidak ditemukan.' };
    }

    const wrnId = `wrn-${Date.now()}`;
    const ts = nowIso();
    await db.insert(warnings).values({
      id: wrnId,
      studentId: student.id,
      locationId: placement.locationId,
      teacherId: student.teacherId,
      priority: input.priority,
      category: input.category,
      title: input.title.trim(),
      description: input.description.trim(),
      source: 'Manual',
      status: 'New',
      followUpNotes: '',
      studentResponse: null,
      createdAt: ts,
      updatedAt: ts,
    });

    await insertActivityLog(
      buildAuditEntry(actor, {
        action: 'Buat Warning Manual',
        module: 'Warning',
        recordId: wrnId,
        beforeData: null,
        afterData: `[${input.priority}] ${input.title.trim()}`,
        reason: input.description.trim(),
        result: 'Berhasil',
      })
    );

    return { ok: true, message: 'Warning baru berhasil dibuat.' };
  } catch (error) {
    console.error('createManualWarningDb failed:', error);
    throw new Error('Gagal membuat warning manual.', { cause: error });
  }
}

export async function runAutoWarningScanDb(actor: User): Promise<MutationResult> {
  try {
    const fullState = await loadScopedDatabaseState({
      ...actor,
      role: 'super_admin',
    });
    const today = getTodayIsoDate();
    const detected = detectAutomaticWarnings({
      students: fullState.students,
      placements: fullState.placements,
      schedules: fullState.schedules,
      attendance: fullState.attendanceRecords,
      journals: fullState.dailyJournals,
      validations: fullState.attendanceValidations,
      existingWarnings: fullState.warnings,
      settings: fullState.settings,
      referenceDate: today,
    });
    if (detected.length === 0) {
      return { ok: true, count: 0, message: 'Tidak ada peringatan baru yang terdeteksi.' };
    }

    const nowTs = nowIso();
    const created: WarningItem[] = detected.map((d, idx) => ({
      ...d,
      id: `wrn-auto-${Date.now()}-${idx}`,
      createdAt: nowTs,
      updatedAt: nowTs,
    }));

    await db.insert(warnings).values(created);
    await insertActivityLog(
      buildAuditEntry(null, {
        action: 'Pemindaian Warning Otomatis',
        module: 'Warning',
        recordId: created.map((c) => c.id).join(','),
        beforeData: null,
        afterData: `${created.length} peringatan baru terdeteksi`,
        reason: 'Evaluasi aturan kedisiplinan & kelengkapan absensi',
        result: 'Berhasil',
      })
    );

    return {
      ok: true,
      count: created.length,
      message: `${created.length} peringatan otomatis baru ditambahkan.`,
    };
  } catch (error) {
    console.error('runAutoWarningScanDb failed:', error);
    throw new Error('Gagal menjalankan pemindaian warning otomatis.', { cause: error });
  }
}

export async function updateUserAccountStatusDb(
  actor: User,
  userId: string,
  nextStatus: AccountStatus,
  reason: string,
  bindLocationId?: string
): Promise<MutationResult> {
  try {
    const [target] = await db
      .select()
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);
    if (!target) return { ok: false, message: 'Pengguna tidak ditemukan.' };

    await db.update(users).set({ status: nextStatus }).where(eq(users.id, userId));

    if (nextStatus === 'active') {
      if (target.role === 'siswa') {
        const existingStu = await db
          .select()
          .from(students)
          .where(eq(students.userId, target.id))
          .limit(1);
        if (existingStu.length === 0) {
          const [firstTeacher] = await db.select().from(teachers).limit(1);
          await db.insert(students).values({
            id: `stu-${Date.now()}`,
            userId: target.id,
            nis: target.identityNumber,
            name: target.name,
            className: 'XII Perhotelan HITS 1',
            major: 'Perhotelan (Program HITS)',
            teacherId: firstTeacher?.id ?? 'tch-1',
          });
        }
      } else if (target.role === 'guru') {
        const existingTch = await db
          .select()
          .from(teachers)
          .where(eq(teachers.userId, target.id))
          .limit(1);
        if (existingTch.length === 0) {
          await db.insert(teachers).values({
            id: `tch-${Date.now()}`,
            userId: target.id,
            nip: target.identityNumber,
            name: target.name,
            department: 'Guru Perhotelan (Program HITS)',
          });
        }
      } else if (target.role === 'admin_industri') {
        const existingAdm = await db
          .select()
          .from(practiceAdmins)
          .where(eq(practiceAdmins.userId, target.id))
          .limit(1);
        if (existingAdm.length === 0) {
          const [firstLoc] = await db.select().from(practiceLocations).limit(1);
          await db.insert(practiceAdmins).values({
            id: `padm-${Date.now()}`,
            userId: target.id,
            locationId: bindLocationId || firstLoc?.id || 'loc-1',
            name: target.name,
            position: 'Mentor Industri',
          });
        }
      }
    }

    await insertActivityLog(
      buildAuditEntry(actor, {
        action: `Ubah Status Akun (${nextStatus})`,
        module: 'Pengguna',
        recordId: userId,
        beforeData: `Status: ${target.status}`,
        afterData: `Status: ${nextStatus}${bindLocationId ? ` · Lokasi: ${bindLocationId}` : ''}`,
        reason: reason.trim() || 'Keputusan administrasi Super Admin',
        result: 'Berhasil',
      })
    );

    return { ok: true, message: `Status akun ${target.name} diubah menjadi ${nextStatus}.` };
  } catch (error) {
    console.error('updateUserAccountStatusDb failed:', error);
    throw new Error('Gagal mengubah status akun.', { cause: error });
  }
}

export async function changeUserRoleDb(
  actor: User,
  userId: string,
  nextRole: RoleCode,
  reason: string
): Promise<MutationResult> {
  try {
    const [target] = await db
      .select()
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);
    if (!target) return { ok: false, message: 'Pengguna tidak ditemukan.' };
    if (target.id === actor.id && nextRole !== 'super_admin') {
      return { ok: false, message: 'Tidak dapat menurunkan role Super Admin Anda sendiri.' };
    }

    await db.update(users).set({ role: nextRole }).where(eq(users.id, userId));

    await insertActivityLog(
      buildAuditEntry(actor, {
        action: 'Perubahan Role Pengguna',
        module: 'Role',
        recordId: userId,
        beforeData: `Role: ${target.role}`,
        afterData: `Role: ${nextRole}`,
        reason: reason.trim() || 'Penyesuaian hak akses',
        result: 'Berhasil',
      })
    );

    return { ok: true, message: `Role ${target.name} diubah menjadi ${nextRole}.` };
  } catch (error) {
    console.error('changeUserRoleDb failed:', error);
    throw new Error('Gagal mengubah role pengguna.', { cause: error });
  }
}

export async function resetUserPasswordDb(
  actor: User,
  userId: string
): Promise<MutationResult> {
  try {
    const [target] = await db
      .select()
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);
    if (!target) return { ok: false, message: 'Pengguna tidak ditemukan.' };

    await db
      .update(users)
      .set({ passwordHash: hashPassword(DEFAULT_TEMP_PASSWORD) })
      .where(eq(users.id, userId));

    await insertActivityLog(
      buildAuditEntry(actor, {
        action: 'Reset Kata Sandi Pengguna',
        module: 'Pengguna',
        recordId: userId,
        beforeData: '***',
        afterData: `Reset ke kata sandi standar sementara (${DEFAULT_TEMP_PASSWORD})`,
        reason: 'Permintaan pemulihan akses akun',
        result: 'Berhasil',
      })
    );

    return {
      ok: true,
      message: `Kata sandi ${target.name} direset ke sandi sementara (${DEFAULT_TEMP_PASSWORD}).`,
    };
  } catch (error) {
    console.error('resetUserPasswordDb failed:', error);
    throw new Error('Gagal mereset kata sandi.', { cause: error });
  }
}

export async function createUserBySuperAdminDb(
  actor: User,
  input: {
    name: string;
    email: string;
    phone: string;
    identityNumber: string;
    role: 'siswa' | 'guru' | 'admin_industri';
    defaultPassword?: string;
    className?: string;
    major?: string;
    teacherId?: string;
    department?: string;
    locationId?: string;
    position?: string;
  }
): Promise<MutationResult> {
  try {
    if (actor.role !== 'super_admin') {
      return { ok: false, message: 'Hanya Super Admin yang dapat menambah akun langsung.' };
    }
    const cleanName = input.name.trim();
    const cleanEmail = input.email.trim().toLowerCase();
    const cleanPhone = input.phone.trim() || '081200000000';
    const cleanId = input.identityNumber.trim();
    const defaultPass = (input.defaultPassword ?? '').trim() || DEFAULT_TEMP_PASSWORD;

    if (cleanName.length < 3) {
      return { ok: false, message: 'Nama lengkap minimal 3 karakter.' };
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return { ok: false, message: 'Format alamat email tidak valid.' };
    }
    if (cleanId.length < 4) {
      return { ok: false, message: 'NIS / NIP / ID Mentor minimal 4 karakter.' };
    }
    if (defaultPass !== DEFAULT_TEMP_PASSWORD) {
      const passErr = validateStrongPassword(defaultPass, 'Kata sandi');
      if (passErr) {
        return { ok: false, message: passErr };
      }
    }

    const [existing] = await db
      .select()
      .from(users)
      .where(eq(users.email, cleanEmail))
      .limit(1);
    if (existing) {
      return { ok: false, message: `Email ${cleanEmail} sudah terdaftar di sistem.` };
    }

    const userId = `usr-${Date.now()}`;
    const ts = nowIso();
    await db.insert(users).values({
      id: userId,
      uid: null,
      name: cleanName,
      email: cleanEmail,
      phone: cleanPhone,
      passwordHash: hashPassword(defaultPass),
      role: input.role,
      status: 'active',
      identityNumber: cleanId,
      otpVerified: true,
      createdAt: ts,
    });

    if (input.role === 'siswa') {
      const [firstTeacher] = await db.select().from(teachers).limit(1);
      await db.insert(students).values({
        id: `stu-${Date.now()}`,
        userId,
        nis: cleanId,
        name: cleanName,
        className: input.className?.trim() || 'XII Perhotelan HITS 1',
        major: input.major?.trim() || 'Perhotelan (Program HITS)',
        teacherId: input.teacherId || firstTeacher?.id || 'tch-1',
      });
    } else if (input.role === 'guru') {
      await db.insert(teachers).values({
        id: `tch-${Date.now()}`,
        userId,
        nip: cleanId,
        name: cleanName,
        department: input.department?.trim() || 'Guru Perhotelan (Program HITS)',
      });
    } else if (input.role === 'admin_industri') {
      const [firstLoc] = await db.select().from(practiceLocations).limit(1);
      await db.insert(practiceAdmins).values({
        id: `padm-${Date.now()}`,
        userId,
        locationId: input.locationId || firstLoc?.id || 'loc-1',
        name: cleanName,
        position: input.position?.trim() || 'Supervisor / Mentor Industri',
      });
    }

    await insertActivityLog(
      buildAuditEntry(actor, {
        action: `Input ${input.role === 'siswa' ? 'Siswa' : input.role === 'guru' ? 'Guru' : 'Admin Tempat Praktik'} Baru`,
        module: 'Pengguna',
        recordId: userId,
        beforeData: null,
        afterData: `${cleanName} (${cleanEmail}) · Role: ${input.role} · Login default aktif`,
        reason: 'Penambahan data pengguna langsung oleh Super Admin dari tabel direktori',
        result: 'Berhasil',
      })
    );

    return {
      ok: true,
      message: `Akun ${cleanName} (${input.role}) berhasil ditambahkan dan aktif dengan sandi default "${defaultPass}".`,
    };
  } catch (error) {
    console.error('createUserBySuperAdminDb failed:', error);
    throw new Error('Gagal menambahkan pengguna baru.', { cause: error });
  }
}

export async function saveLocationShiftDb(
  actor: User,
  input: {
    id?: string;
    locationId: string;
    shiftName: string;
    startTime: string;
    endTime: string;
    description?: string;
  }
): Promise<MutationResult> {
  try {
    if (!['super_admin', 'admin_industri', 'guru'].includes(actor.role)) {
      return { ok: false, message: 'Tidak memiliki izin mengelola shift tempat praktik.' };
    }
    if (!input.locationId || !input.shiftName.trim()) {
      return { ok: false, message: 'Tempat praktik dan nama shift wajib diisi.' };
    }
    if (!/^\d{2}:\d{2}$/.test(input.startTime) || !/^\d{2}:\d{2}$/.test(input.endTime)) {
      return { ok: false, message: 'Format jam masuk dan pulang harus HH:mm.' };
    }

    if (actor.role === 'admin_industri') {
      const [padm] = await db
        .select()
        .from(practiceAdmins)
        .where(eq(practiceAdmins.userId, actor.id))
        .limit(1);
      if (padm && padm.locationId !== input.locationId) {
        return {
          ok: false,
          message: 'Admin Tempat Praktik hanya dapat mengatur shift untuk lokasi tugasnya.',
        };
      }
    }

    const [loc] = await db
      .select()
      .from(practiceLocations)
      .where(eq(practiceLocations.id, input.locationId))
      .limit(1);
    if (!loc) return { ok: false, message: 'Tempat praktik tidak ditemukan.' };

    const shiftId = input.id || `lsh-${Date.now()}`;
    const [existing] = await db
      .select()
      .from(locationShifts)
      .where(eq(locationShifts.id, shiftId))
      .limit(1);

    const payload = {
      id: shiftId,
      locationId: input.locationId,
      shiftName: input.shiftName.trim(),
      startTime: input.startTime,
      endTime: input.endTime,
      description: input.description?.trim() || '',
    };

    if (existing) {
      await db.update(locationShifts).set(payload).where(eq(locationShifts.id, shiftId));
    } else {
      await db.insert(locationShifts).values(payload);
    }

    await insertActivityLog(
      buildAuditEntry(actor, {
        action: existing ? 'Ubah Shift Tempat Praktik' : 'Tambah Shift Tempat Praktik',
        module: 'Jadwal',
        recordId: shiftId,
        beforeData: existing
          ? `${loc.name}: ${existing.shiftName} (${existing.startTime}-${existing.endTime})`
          : null,
        afterData: `${loc.name}: ${payload.shiftName} (${payload.startTime}-${payload.endTime})`,
        reason: 'Pengaturan pedoman jam shift tempat praktik',
        result: 'Berhasil',
        isFlagged: true,
        flagLabel: 'Perubahan Pedoman Shift Lokasi',
      })
    );

    return {
      ok: true,
      message: `Shift ${payload.shiftName} (${payload.startTime}–${payload.endTime}) untuk ${loc.name} tersimpan.`,
    };
  } catch (error) {
    console.error('saveLocationShiftDb failed:', error);
    throw new Error('Gagal menyimpan shift tempat praktik.', { cause: error });
  }
}

export async function deleteLocationShiftDb(
  actor: User,
  shiftId: string
): Promise<MutationResult> {
  try {
    if (!['super_admin', 'admin_industri', 'guru'].includes(actor.role)) {
      return { ok: false, message: 'Tidak memiliki izin menghapus shift.' };
    }
    const [existing] = await db
      .select()
      .from(locationShifts)
      .where(eq(locationShifts.id, shiftId))
      .limit(1);
    if (!existing) return { ok: false, message: 'Shift tidak ditemukan.' };

    if (actor.role === 'admin_industri') {
      const [padm] = await db
        .select()
        .from(practiceAdmins)
        .where(eq(practiceAdmins.userId, actor.id))
        .limit(1);
      if (padm && padm.locationId !== existing.locationId) {
        return {
          ok: false,
          message: 'Tidak diizinkan menghapus shift milik lokasi lain.',
        };
      }
    }

    await db.delete(locationShifts).where(eq(locationShifts.id, shiftId));
    await insertActivityLog(
      buildAuditEntry(actor, {
        action: 'Hapus Shift Tempat Praktik',
        module: 'Jadwal',
        recordId: shiftId,
        beforeData: `${existing.shiftName} (${existing.startTime}-${existing.endTime})`,
        afterData: 'Dihapus',
        reason: 'Penghapusan daftar shift tempat praktik',
        result: 'Berhasil',
        isFlagged: true,
        flagLabel: 'Perubahan Pedoman Shift Lokasi',
      })
    );

    return { ok: true, message: `Shift ${existing.shiftName} berhasil dihapus.` };
  } catch (error) {
    console.error('deleteLocationShiftDb failed:', error);
    throw new Error('Gagal menghapus shift tempat praktik.', { cause: error });
  }
}

export async function savePracticeLocationDb(
  actor: User,
  input: Omit<PracticeLocation, 'id' | 'dynamicQrCode' | 'qrUpdatedAt'> & { id?: string }
): Promise<MutationResult> {
  try {
    if (actor.role !== 'super_admin' && actor.role !== 'admin_industri') {
      return {
        ok: false,
        message: 'Hanya Admin Tempat Praktik atau Super Admin yang dapat mengelola lokasi praktik.',
      };
    }
    if (!input.name.trim() || !input.address.trim()) {
      return { ok: false, message: 'Nama dan alamat tempat praktik wajib diisi.' };
    }
    const lat = Number(input.latitude);
    const lng = Number(input.longitude);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      return { ok: false, message: 'Koordinat Latitude/Longitude tidak valid.' };
    }

    const locId = input.id || `loc-${Date.now()}`;
    const [existing] = await db
      .select()
      .from(practiceLocations)
      .where(eq(practiceLocations.id, locId))
      .limit(1);

    let actorAdminRow: typeof practiceAdmins.$inferSelect | undefined;
    if (actor.role === 'admin_industri') {
      const rows = await db
        .select()
        .from(practiceAdmins)
        .where(eq(practiceAdmins.userId, actor.id))
        .limit(1);
      actorAdminRow = rows[0];
      if (existing && actorAdminRow && actorAdminRow.locationId !== existing.id) {
        return {
          ok: false,
          message: 'Admin Tempat Praktik hanya dapat mengubah identitas lokasi yang menjadi tugasnya.',
        };
      }
    }

    const payload = {
      id: locId,
      name: input.name.trim(),
      industrySector: input.industrySector.trim() || 'Industri Mitra',
      address: input.address.trim(),
      latitude: lat,
      longitude: lng,
      radiusMeters: Math.max(30, Number(input.radiusMeters) || 120),
      dynamicQrCode:
        existing?.dynamicQrCode ?? `PRK-${Math.floor(1000 + Math.random() * 9000)}`,
      qrUpdatedAt: existing?.qrUpdatedAt ?? nowIso(),
    };

    if (existing) {
      await db
        .update(practiceLocations)
        .set(payload)
        .where(eq(practiceLocations.id, locId));
    } else {
      await db.insert(practiceLocations).values(payload);
      await db.insert(locationShifts).values({
        id: `lsh-${locId}-1`,
        locationId: locId,
        shiftName: 'Shift Pagi',
        startTime: '08:00',
        endTime: '16:00',
        description: 'Shift operasional standar tempat praktik',
      });
    }

    if (actor.role === 'admin_industri') {
      if (actorAdminRow) {
        if (actorAdminRow.locationId !== locId) {
          await db
            .update(practiceAdmins)
            .set({ locationId: locId })
            .where(eq(practiceAdmins.id, actorAdminRow.id));
        }
      } else {
        await db.insert(practiceAdmins).values({
          id: `padm-${Date.now()}`,
          userId: actor.id,
          locationId: locId,
          name: actor.name,
          position: 'Supervisor / Admin Tempat Praktik',
        });
      }
    }

    await insertActivityLog(
      buildAuditEntry(actor, {
        action: existing ? 'Perbarui Lokasi Praktik' : 'Tambah Lokasi Praktik',
        module: 'Penempatan',
        recordId: locId,
        beforeData: existing ? `${existing.name} (${existing.radiusMeters}m)` : null,
        afterData: `${payload.name} (${payload.radiusMeters}m) · GPS: ${lat.toFixed(5)}, ${lng.toFixed(5)}`,
        reason:
          actor.role === 'admin_industri'
            ? 'Penentuan identitas & titik lokasi GPS oleh Admin Tempat Praktik'
            : 'Pengelolaan data mitra tempat praktik oleh Super Admin',
        result: 'Berhasil',
      })
    );

    return { ok: true, message: `Identitas & lokasi ${payload.name} berhasil disimpan.` };
  } catch (error) {
    console.error('savePracticeLocationDb failed:', error);
    throw new Error('Gagal menyimpan lokasi praktik.', { cause: error });
  }
}

export async function deletePracticeLocationDb(
  actor: User,
  locationId: string,
  options?: { force?: boolean; reason?: string }
): Promise<MutationResult> {
  try {
    if (actor.role !== 'super_admin') {
      return {
        ok: false,
        message: 'Hanya Super Admin yang dapat menghapus data tempat praktik.',
      };
    }

    const [loc] = await db
      .select()
      .from(practiceLocations)
      .where(eq(practiceLocations.id, locationId))
      .limit(1);
    if (!loc) {
      return { ok: false, message: 'Data tempat praktik tidak ditemukan.' };
    }

    const relatedPlacements = await db
      .select()
      .from(placements)
      .where(eq(placements.locationId, locationId));
    const activeCount = relatedPlacements.filter(
      (p) => p.status === 'Aktif' || p.status === 'Menunggu Validasi Admin'
    ).length;

    if (activeCount > 0 && !options?.force) {
      return {
        ok: false,
        message: `Lokasi ${loc.name} masih memiliki ${activeCount} siswa aktif/menunggu validasi. Pindahkan siswa atau centang konfirmasi hapus paksa terlebih dahulu.`,
      };
    }

    await db.delete(practiceLocations).where(eq(practiceLocations.id, locationId));

    await insertActivityLog(
      buildAuditEntry(actor, {
        action: `Hapus Tempat Praktik (${loc.name})`,
        module: 'Penempatan',
        recordId: locationId,
        beforeData: `${loc.name} · ${loc.address} (${relatedPlacements.length} riwayat penempatan)`,
        afterData: 'Dihapus permanen oleh Super Admin',
        reason: options?.reason?.trim() || 'Penghapusan data mitra tempat praktik',
        result: 'Berhasil',
        isFlagged: true,
        flagLabel: 'Hapus Lokasi Praktik',
      })
    );

    return {
      ok: true,
      message: `Tempat praktik ${loc.name} beserta shift terkait berhasil dihapus.`,
    };
  } catch (error) {
    console.error('deletePracticeLocationDb failed:', error);
    throw new Error('Gagal menghapus tempat praktik.', { cause: error });
  }
}

export async function savePlacementDb(
  actor: User,
  input: {
    id?: string;
    studentId: string;
    locationId: string;
    practiceAdminId: string;
    teacherId: string;
    startDate: string;
    endDate: string;
    shiftName: string;
    checkInStart: string;
    checkOutEnd: string;
    radiusMeters?: number;
    assignedDivision?: string | null;
    status?: PlacementStatus;
    reason?: string;
    pullFromPrevious?: boolean;
  }
): Promise<MutationResult> {
  try {
    if (!['super_admin', 'admin_industri', 'guru'].includes(actor.role)) {
      return { ok: false, message: 'Tidak memiliki izin mengubah data praktik siswa.' };
    }

    const [stu] = await db
      .select()
      .from(students)
      .where(eq(students.id, input.studentId))
      .limit(1);
    if (!stu) {
      return { ok: false, message: 'Data siswa tidak ditemukan.' };
    }

    if (actor.role === 'guru') {
      const [tch] = await db
        .select()
        .from(teachers)
        .where(eq(teachers.userId, actor.id))
        .limit(1);
      if (!tch) {
        return { ok: false, message: 'Profil guru pembimbing tidak ditemukan.' };
      }
      if (stu.teacherId !== tch.id) {
        return {
          ok: false,
          message:
            'Siswa ini belum menjadi siswa bimbingan Anda. Pilih sebagai siswa bimbingan terlebih dahulu.',
        };
      }
    }

    const studentPlacements = await db
      .select()
      .from(placements)
      .where(eq(placements.studentId, input.studentId));
    const studentSchedules = await db
      .select()
      .from(schedules)
      .where(eq(schedules.studentId, input.studentId));
    const allLocs = await db.select().from(practiceLocations);
    const allAdmins = await db.select().from(practiceAdmins);

    const existing = input.id
      ? studentPlacements.find((r) => r.id === input.id)
      : undefined;

    if (actor.role === 'admin_industri') {
      const [padm] = await db
        .select()
        .from(practiceAdmins)
        .where(eq(practiceAdmins.userId, actor.id))
        .limit(1);
      if (padm && existing && existing.locationId !== padm.locationId) {
        return {
          ok: false,
          message: 'Admin Tempat Praktik hanya dapat mengubah data siswa di lokasinya saat ini.',
        };
      }
      if (padm && !existing && input.locationId !== padm.locationId) {
        return {
          ok: false,
          message: 'Admin Tempat Praktik tidak dapat menerbitkan penempatan baru di lokasi lain.',
        };
      }
    }

    const uniqueSuffix = Math.random().toString(36).slice(2, 6);
    const plcId = input.id || `plc-${Date.now()}-${uniqueSuffix}`;
    const today = getTodayIsoDate();
    const requestedStatus: PlacementStatus =
      input.status ??
      (existing?.status as PlacementStatus | undefined) ??
      (actor.role === 'guru' ? 'Menunggu Validasi Admin' : 'Aktif');

    const targetIsActiveOrPending =
      requestedStatus === 'Aktif' || requestedStatus === 'Menunggu Validasi Admin';

    let pulledLocationsSummary: string[] = [];

    if (targetIsActiveOrPending) {
      const conflict = detectPlacementAndShiftConflict({
        studentId: input.studentId,
        targetPlacementId: plcId,
        targetLocationId: input.locationId,
        targetDate: today,
        checkInStart: input.checkInStart,
        checkOutEnd: input.checkOutEnd,
        placements: studentPlacements.map((p) => ({
          ...p,
          status: p.status as PlacementStatus,
        })),
        schedules: studentSchedules.map((s) => ({
          ...s,
          taskRole: s.taskRole ?? undefined,
        })),
        locations: allLocs,
      });

      if (conflict.hasConflict) {
        if (!input.pullFromPrevious) {
          return {
            ok: false,
            message:
              conflict.message ||
              'Terdeteksi potensi double tempat atau double shift untuk siswa ini.',
          };
        }

        if (
          actor.role === 'admin_industri' &&
          conflict.conflictingPlacement &&
          conflict.conflictingPlacement.locationId !== input.locationId
        ) {
          return {
            ok: false,
            message:
              'Admin Tempat Praktik tidak dapat menarik siswa dari lokasi industri lain. Pemindahan siswa antar tempat praktik dilakukan oleh Guru Pembimbing atau Super Admin.',
          };
        }

        const activeToClose = studentPlacements.filter(
          (p) =>
            p.id !== plcId &&
            (p.status === 'Aktif' || p.status === 'Menunggu Validasi Admin')
        );
        for (const oldPlc of activeToClose) {
          const oldLocName =
            allLocs.find((l) => l.id === oldPlc.locationId)?.name ?? oldPlc.locationId;
          pulledLocationsSummary.push(`${oldLocName} (${oldPlc.shiftName})`);

          await db
            .update(placements)
            .set({ status: 'Perubahan Penempatan' })
            .where(eq(placements.id, oldPlc.id));

          // Remove future schedules tied to old placement so student never has double shift
          const oldSchedules = studentSchedules.filter(
            (s) => s.placementId === oldPlc.id && s.date >= today
          );
          for (const oldSch of oldSchedules) {
            await db.delete(schedules).where(eq(schedules.id, oldSch.id));
          }
        }
      }
    }

    const prevLocName =
      allLocs.find((l) => l.id === existing?.locationId)?.name ?? existing?.locationId;
    const nextLoc = allLocs.find((l) => l.id === input.locationId);
    const nextLocName = nextLoc?.name ?? input.locationId;

    const matchedAdmin = allAdmins.find(
      (a) => a.id === input.practiceAdminId && a.locationId === input.locationId
    );
    const resolvedAdminId =
      matchedAdmin?.id ??
      allAdmins.find((a) => a.locationId === input.locationId)?.id ??
      input.practiceAdminId;

    const locationChanged = Boolean(existing && existing.locationId !== input.locationId);
    const effectiveStatus: PlacementStatus =
      actor.role === 'guru'
        ? !existing || locationChanged
          ? 'Menunggu Validasi Admin'
          : requestedStatus === 'Aktif' && existing.status !== 'Aktif'
          ? 'Menunggu Validasi Admin'
          : requestedStatus
        : requestedStatus;

    const resolvedDivision =
      input.assignedDivision !== undefined
        ? input.assignedDivision?.trim() || null
        : existing?.assignedDivision ?? null;

    const payload = {
      id: plcId,
      studentId: input.studentId,
      locationId: input.locationId,
      practiceAdminId: resolvedAdminId,
      teacherId: input.teacherId || stu.teacherId || 'tch-1',
      startDate: input.startDate || existing?.startDate || today,
      endDate: input.endDate || existing?.endDate || addDaysIso(today, 60),
      practiceDays: [1, 2, 3, 4, 5, 6, 7],
      shiftName: input.shiftName,
      checkInStart: input.checkInStart,
      checkOutEnd: input.checkOutEnd,
      radiusMeters: nextLoc?.radiusMeters ?? input.radiusMeters ?? 150,
      assignedDivision: resolvedDivision,
      status: effectiveStatus,
    };

    if (existing) {
      await db.update(placements).set(payload).where(eq(placements.id, plcId));
    } else {
      await db.insert(placements).values(payload);
    }

    if (effectiveStatus === 'Aktif') {
      const [todaySch] = await db
        .select()
        .from(schedules)
        .where(and(eq(schedules.studentId, input.studentId), eq(schedules.date, today)))
        .limit(1);

      if (todaySch) {
        await db
          .update(schedules)
          .set({
            placementId: plcId,
            shiftName: input.shiftName,
            startTime: input.checkInStart,
            endTime: input.checkOutEnd,
            ...(resolvedDivision ? { taskRole: resolvedDivision } : {}),
          })
          .where(eq(schedules.id, todaySch.id));
      } else {
        await db.insert(schedules).values({
          id: `sch-${input.studentId}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          placementId: plcId,
          studentId: input.studentId,
          date: today,
          shiftName: input.shiftName,
          startTime: input.checkInStart,
          endTime: input.checkOutEnd,
          taskRole: resolvedDivision,
          isHoliday: false,
        });
      }
    }

    const shiftChanged = Boolean(
      existing &&
        (existing.shiftName !== input.shiftName ||
          existing.checkInStart !== input.checkInStart ||
          existing.checkOutEnd !== input.checkOutEnd)
    );
    const flagLabel =
      pulledLocationsSummary.length > 0
        ? 'Penarikan & Pemindahan Siswa'
        : locationChanged && shiftChanged
        ? 'Perubahan Tempat Praktik & Shift'
        : locationChanged
        ? 'Perubahan Tempat Praktik'
        : shiftChanged
        ? 'Perubahan Shift Praktik'
        : 'Penempatan Praktik Baru';

    await insertActivityLog(
      buildAuditEntry(actor, {
        action:
          pulledLocationsSummary.length > 0
            ? `Tarik & Pindahkan Siswa (${stu.name})`
            : existing
            ? `Ubah Data Praktik Siswa (${stu.name})`
            : `Ajukan Penempatan Siswa (${stu.name})`,
        module: 'Penempatan',
        recordId: plcId,
        beforeData:
          pulledLocationsSummary.length > 0
            ? `Ditarik dari: ${pulledLocationsSummary.join('; ')}`
            : existing
            ? `${stu.name} · Lokasi: ${prevLocName} · Status: ${existing.status}`
            : null,
        afterData: `${stu.name} · Lokasi: ${nextLocName} · Status: ${effectiveStatus} · Shift: ${input.shiftName} (${input.checkInStart}–${input.checkOutEnd})`,
        reason: (input.reason ?? '').trim() || 'Pengaturan penempatan & shift praktik siswa HITS',
        result: 'Berhasil',
        isFlagged: true,
        flagLabel,
      })
    );

    const pullNotice =
      pulledLocationsSummary.length > 0
        ? ` Siswa berhasil ditarik dari ${pulledLocationsSummary.join(', ')}.`
        : '';

    return {
      ok: true,
      message:
        effectiveStatus === 'Menunggu Validasi Admin'
          ? `Penempatan ${stu.name} di ${nextLocName} tersimpan dan menunggu validasi Admin Tempat Praktik.${pullNotice}`
          : `Data praktik ${stu.name} berhasil diperbarui (${effectiveStatus}).${pullNotice}`,
    };
  } catch (error) {
    console.error('savePlacementDb failed:', error);
    throw new Error('Gagal menyimpan penempatan siswa.', { cause: error });
  }
}

export async function importMonthlySchedulesDb(
  actor: User,
  rows: ParsedMonthlyScheduleRow[],
  sourceFileName: string
): Promise<MutationResult> {
  try {
    if (!['admin_industri', 'guru', 'super_admin'].includes(actor.role)) {
      return {
        ok: false,
        message: 'Hanya Admin Tempat Praktik, Guru, atau Super Admin yang dapat memetakan jadwal bulanan.',
      };
    }
    if (rows.length === 0) {
      return { ok: false, message: 'Tidak ada baris jadwal valid yang dapat diimpor.' };
    }

    const allPlacements = await db.select().from(placements);
    const activePlacementByStudent = new Map(
      allPlacements
        .filter((p) => p.status === 'Aktif' || p.status === 'Menunggu Validasi Admin')
        .map((p) => [p.studentId, p])
    );

    for (const row of rows) {
      const activePlc = activePlacementByStudent.get(row.studentId);
      if (activePlc && activePlc.id !== row.placementId) {
        return {
          ok: false,
          message: `Pencegahan double shift: ${row.studentName} saat ini aktif pada penempatan lain. Periksa kembali tempat aktif siswa sebelum memetakan jadwal.`,
        };
      }
    }

    if (actor.role === 'admin_industri') {
      const [padm] = await db
        .select()
        .from(practiceAdmins)
        .where(eq(practiceAdmins.userId, actor.id))
        .limit(1);
      if (padm) {
        const ownPlacements = allPlacements.filter(
          (p) => p.locationId === padm.locationId
        );
        const allowedStu = new Set(ownPlacements.map((p) => p.studentId));
        const invalidRow = rows.find((r) => !allowedStu.has(r.studentId));
        if (invalidRow) {
          return {
            ok: false,
            message: `Siswa ${invalidRow.studentName} tidak terdaftar di lokasi praktik Anda.`,
          };
        }
      }
    }

    const existingAll = await db.select().from(schedules);
    let updatedCount = 0;
    let createdCount = 0;

    for (const row of rows) {
      const existing = existingAll.find(
        (s) => s.studentId === row.studentId && s.date === row.date
      );
      if (existing) {
        await db
          .update(schedules)
          .set({
            placementId: row.placementId,
            shiftName: row.shiftName,
            startTime: row.startTime,
            endTime: row.endTime,
            taskRole: row.taskRole,
            isHoliday: row.isHoliday,
          })
          .where(eq(schedules.id, existing.id));
        updatedCount++;
      } else {
        await db.insert(schedules).values({
          id: `sch-${row.studentId}-${row.date}-${Math.floor(Math.random() * 1000)}`,
          placementId: row.placementId,
          studentId: row.studentId,
          date: row.date,
          shiftName: row.shiftName,
          startTime: row.startTime,
          endTime: row.endTime,
          taskRole: row.taskRole,
          isHoliday: row.isHoliday,
        });
        createdCount++;
      }
    }

    const studentNames = Array.from(new Set(rows.map((r) => r.studentName))).slice(0, 3).join(', ');
    await insertActivityLog(
      buildAuditEntry(actor, {
        action: 'Pemetaan Jadwal Bulanan Siswa',
        module: 'Jadwal',
        recordId: sourceFileName || 'pemetaan_jadwal',
        beforeData: `${existingAll.length} total entri jadwal`,
        afterData: `${rows.length} hari dipetakan (${createdCount} baru, ${updatedCount} diperbarui) · Siswa: ${studentNames}`,
        reason: `Pemetaan jadwal 1 bulan (${sourceFileName}) sebagai pedoman absen masuk & keluar`,
        result: 'Berhasil',
        isFlagged: true,
        flagLabel: 'Pemetaan Jadwal Bulanan',
      })
    );

    return {
      ok: true,
      message: `Berhasil memetakan ${rows.length} jadwal harian (${createdCount} baru, ${updatedCount} diperbarui).`,
    };
  } catch (error) {
    console.error('importMonthlySchedulesDb failed:', error);
    throw new Error('Gagal mengimpor jadwal bulanan.', { cause: error });
  }
}

export async function updateDailyScheduleDb(
  actor: User,
  input: {
    scheduleId: string;
    shiftName: string;
    startTime: string;
    endTime: string;
    taskRole: string;
    isHoliday: boolean;
    reason: string;
  }
): Promise<MutationResult> {
  try {
    if (!['admin_industri', 'guru', 'super_admin'].includes(actor.role)) {
      return {
        ok: false,
        message: 'Hanya Admin Tempat Praktik, Guru, atau Super Admin yang dapat mengubah jadwal shift.',
      };
    }

    const [target] = await db
      .select()
      .from(schedules)
      .where(eq(schedules.id, input.scheduleId))
      .limit(1);
    if (!target) {
      return { ok: false, message: 'Jadwal harian tidak ditemukan.' };
    }
    if (!input.isHoliday && (!input.startTime || !input.endTime)) {
      return { ok: false, message: 'Jam masuk dan jam pulang shift wajib diisi.' };
    }

    const [stu] = await db
      .select()
      .from(students)
      .where(eq(students.id, target.studentId))
      .limit(1);

    await db
      .update(schedules)
      .set({
        shiftName: input.shiftName.trim() || target.shiftName,
        startTime: input.isHoliday ? '00:00' : input.startTime,
        endTime: input.isHoliday ? '00:00' : input.endTime,
        taskRole: input.taskRole.trim() || target.taskRole,
        isHoliday: input.isHoliday,
      })
      .where(eq(schedules.id, input.scheduleId));

    await insertActivityLog(
      buildAuditEntry(actor, {
        action: `Edit Shift Harian (${stu?.name ?? target.studentId})`,
        module: 'Jadwal',
        recordId: target.id,
        beforeData: `${stu?.name ?? target.studentId} (${target.date}): ${target.isHoliday ? 'Libur' : `${target.shiftName} ${target.startTime}-${target.endTime} [${target.taskRole ?? '-'}]`}`,
        afterData: `${stu?.name ?? target.studentId} (${target.date}): ${input.isHoliday ? 'Libur' : `${input.shiftName} ${input.startTime}-${input.endTime} [${input.taskRole}]`}`,
        reason: input.reason.trim() || 'Penyesuaian jadwal shift harian',
        result: 'Berhasil',
        isFlagged: true,
        flagLabel: 'Perubahan Shift Harian',
      })
    );

    return {
      ok: true,
      message: `Jadwal ${stu?.name ?? 'siswa'} tanggal ${target.date} berhasil diperbarui dan ditandai pada histori.`,
    };
  } catch (error) {
    console.error('updateDailyScheduleDb failed:', error);
    throw new Error('Gagal memperbarui jadwal harian.', { cause: error });
  }
}

export async function swapDailyShiftsDb(
  actor: User,
  scheduleIdA: string,
  scheduleIdB: string,
  reason: string
): Promise<MutationResult> {
  try {
    if (!['admin_industri', 'guru', 'super_admin'].includes(actor.role)) {
      return {
        ok: false,
        message: 'Hanya Admin Tempat Praktik, Guru, atau Super Admin yang dapat menukar shift.',
      };
    }
    if (!reason.trim() || reason.trim().length < 4) {
      return {
        ok: false,
        message: 'Alasan tukar shift wajib diisi minimal 4 karakter.',
      };
    }

    const allSchedulesRows = await db.select().from(schedules);
    const domainSchedules: PracticeSchedule[] = allSchedulesRows.map((s) => ({
      id: s.id,
      placementId: s.placementId,
      studentId: s.studentId,
      date: s.date,
      shiftName: s.shiftName,
      startTime: s.startTime,
      endTime: s.endTime,
      taskRole: s.taskRole ?? undefined,
      isHoliday: s.isHoliday,
    }));

    const a = domainSchedules.find((s) => s.id === scheduleIdA);
    const b = domainSchedules.find((s) => s.id === scheduleIdB);
    const swapped = swapScheduleShifts(domainSchedules, scheduleIdA, scheduleIdB);
    if (!a || !b || !swapped) {
      return {
        ok: false,
        message: 'Pilih dua jadwal shift yang berbeda untuk ditukar.',
      };
    }

    const nextA = swapped.find((s) => s.id === scheduleIdA)!;
    const nextB = swapped.find((s) => s.id === scheduleIdB)!;

    await db
      .update(schedules)
      .set({
        shiftName: nextA.shiftName,
        startTime: nextA.startTime,
        endTime: nextA.endTime,
        taskRole: nextA.taskRole ?? null,
        isHoliday: Boolean(nextA.isHoliday),
      })
      .where(eq(schedules.id, scheduleIdA));

    await db
      .update(schedules)
      .set({
        shiftName: nextB.shiftName,
        startTime: nextB.startTime,
        endTime: nextB.endTime,
        taskRole: nextB.taskRole ?? null,
        isHoliday: Boolean(nextB.isHoliday),
      })
      .where(eq(schedules.id, scheduleIdB));

    const [stuA] = await db
      .select()
      .from(students)
      .where(eq(students.id, a.studentId))
      .limit(1);
    const [stuB] = await db
      .select()
      .from(students)
      .where(eq(students.id, b.studentId))
      .limit(1);

    await insertActivityLog(
      buildAuditEntry(actor, {
        action: 'Tukar Shift Praktik',
        module: 'Jadwal',
        recordId: `${a.id}<->${b.id}`,
        beforeData: `${stuA?.name ?? a.studentId} (${a.date}: ${a.shiftName}) <-> ${stuB?.name ?? b.studentId} (${b.date}: ${b.shiftName})`,
        afterData: `${stuA?.name ?? a.studentId} (${a.date}: ${b.shiftName}) <-> ${stuB?.name ?? b.studentId} (${b.date}: ${a.shiftName})`,
        reason: reason.trim(),
        result: 'Berhasil',
        isFlagged: true,
        flagLabel: 'Tukar Shift Praktik',
      })
    );

    return {
      ok: true,
      message: `Shift berhasil ditukar antara ${stuA?.name ?? a.studentId} (${a.date}) dan ${stuB?.name ?? b.studentId} (${b.date}).`,
    };
  } catch (error) {
    console.error('swapDailyShiftsDb failed:', error);
    throw new Error('Gagal menukar shift praktik.', { cause: error });
  }
}

export async function updateSystemSettingsDb(
  actor: User,
  next: SystemSettings,
  reason: string
): Promise<MutationResult> {
  try {
    const [prev] = await db
      .select()
      .from(systemSettings)
      .where(eq(systemSettings.id, 'default'))
      .limit(1);

    await db
      .insert(systemSettings)
      .values({ id: 'default', ...next })
      .onConflictDoUpdate({
        target: systemSettings.id,
        set: next,
      });

    await insertActivityLog(
      buildAuditEntry(actor, {
        action: 'Perbarui Konfigurasi Sistem',
        module: 'Sistem',
        recordId: 'system_settings',
        beforeData: prev
          ? `Grace: ${prev.lateGraceMinutes}m, QR: ${prev.requireDynamicQr}`
          : null,
        afterData: `Grace: ${next.lateGraceMinutes}m, QR: ${next.requireDynamicQr}`,
        reason: reason.trim() || 'Penyesuaian kebijakan aturan sekolah',
        result: 'Berhasil',
      })
    );

    return { ok: true, message: 'Pengaturan sistem diperbarui.' };
  } catch (error) {
    console.error('updateSystemSettingsDb failed:', error);
    throw new Error('Gagal menyimpan konfigurasi sistem.', { cause: error });
  }
}

export async function recordAcademicYearBackupDb(
  actor: User,
  input: {
    academicYear: string;
    format: 'JSON' | 'CSV';
    summaryText: string;
  }
): Promise<MutationResult> {
  try {
    if (actor.role !== 'super_admin') {
      return {
        ok: false,
        message: 'Hanya Super Admin yang dapat melakukan arsip backup tahun ajaran.',
      };
    }
    const cleanYear = String(input.academicYear ?? '').trim() || 'Semua Tahun Ajaran';
    const cleanFormat = input.format === 'CSV' ? 'CSV' : 'JSON';

    await insertActivityLog(
      buildAuditEntry(actor, {
        action: `Backup Data Tahun Ajaran (${cleanFormat})`,
        module: 'Sistem',
        recordId: `backup-${cleanYear.replace(/\//g, '-')}`,
        beforeData: null,
        afterData: `Tahun Ajaran: ${cleanYear} · ${input.summaryText.slice(0, 180)}`,
        reason: `Arsip kontrol data per tahun ajaran (${cleanYear})`,
        result: 'Berhasil',
      })
    );

    return {
      ok: true,
      message: `Backup ${cleanFormat} Tahun Ajaran ${cleanYear} berhasil diunduh dan dicatat di Audit Trail.`,
    };
  } catch (error) {
    console.error('recordAcademicYearBackupDb failed:', error);
    throw new Error('Gagal mencatat backup tahun ajaran.', { cause: error });
  }
}

export async function sendEmailNotificationDigestDb(
  actor: User,
  input: {
    targetEmail?: string;
    subject: string;
    summaryLines: string[];
  }
): Promise<MutationResult & { deliveredViaApi?: boolean }> {
  try {
    const requestedEmail = String(input.targetEmail ?? '').trim().toLowerCase();
    const recipient =
      actor.role === 'super_admin' && requestedEmail ? requestedEmail : actor.email.toLowerCase();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient)) {
      return { ok: false, message: 'Alamat email tujuan notifikasi tidak valid.' };
    }

    const cleanSubject = String(input.subject ?? '').trim().slice(0, 140) || 'Ringkasan Notifikasi SimaPraktik HITS';
    const lines = Array.isArray(input.summaryLines)
      ? input.summaryLines.map((l) => String(l).trim()).filter(Boolean).slice(0, 20)
      : [];

    if (lines.length === 0) {
      return { ok: false, message: 'Tidak ada item notifikasi yang perlu dikirim ke email.' };
    }

    let deliveredViaApi = false;
    const resendKey = process.env.RESEND_API_KEY?.trim();
    if (resendKey) {
      try {
        const fromAddress = process.env.EMAIL_FROM?.trim() || 'SimaPraktik HITS <onboarding@resend.dev>';
        const resp = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${resendKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from: fromAddress,
            to: [recipient],
            subject: cleanSubject,
            text: `Halo ${actor.name},\n\nBerikut ringkasan notifikasi SimaPraktik HITS:\n\n${lines.map((l, i) => `${i + 1}. ${l}`).join('\n')}\n\nSalam,\nSimaPraktik Program HITS`,
          }),
        });
        deliveredViaApi = resp.ok;
      } catch (err) {
        console.warn('Optional RESEND_API_KEY email delivery fallback:', err);
      }
    }

    await insertActivityLog(
      buildAuditEntry(actor, {
        action: 'Kirim Ringkasan Notifikasi Email',
        module: 'Sistem',
        recordId: `notif-${actor.id}`,
        beforeData: null,
        afterData: `Tujuan: ${recipient} · ${lines.length} notifikasi · Mode: ${deliveredViaApi ? 'Email API' : 'Draft Email & Browser'}`,
        reason: cleanSubject,
        result: 'Berhasil',
      })
    );

    return {
      ok: true,
      deliveredViaApi,
      message: deliveredViaApi
        ? `Ringkasan ${lines.length} notifikasi berhasil dikirim ke ${recipient}.`
        : `Ringkasan ${lines.length} notifikasi untuk ${recipient} dicatat. Membuka draf email jika tersedia di perangkat.`,
    };
  } catch (error) {
    console.error('sendEmailNotificationDigestDb failed:', error);
    throw new Error('Gagal memproses notifikasi email.', { cause: error });
  }
}

export async function updateUserAvatarDb(
  actor: User,
  avatarUrl: string | null
): Promise<MutationResult & { avatarUrl?: string | null }> {
  try {
    const check = validateAvatarImageUrl(avatarUrl);
    if (!check.valid) {
      return {
        ok: false,
        message: check.error || 'Format foto profil tidak valid.',
      };
    }

    await db
      .update(users)
      .set({ avatarUrl: check.normalized })
      .where(eq(users.id, actor.id));

    await insertActivityLog(
      buildAuditEntry(actor, {
        action: check.normalized ? 'Perbarui Foto Profil' : 'Hapus Foto Profil',
        module: 'Akun',
        recordId: actor.id,
        beforeData: actor.avatarUrl ? 'Foto profil terpasang' : 'Belum ada foto',
        afterData: check.normalized ? 'Foto profil baru tersimpan' : 'Foto profil dihapus',
        reason: 'Pembaruan foto profil pengguna',
        result: 'Berhasil',
      })
    );

    return {
      ok: true,
      avatarUrl: check.normalized,
      message: check.normalized
        ? 'Foto profil berhasil diperbarui.'
        : 'Foto profil berhasil dihapus.',
    };
  } catch (error) {
    console.error('updateUserAvatarDb failed:', error);
    throw new Error('Gagal menyimpan foto profil ke Cloud SQL.', { cause: error });
  }
}

export async function changeOwnPasswordDb(
  actor: User,
  input: {
    currentPassword: string;
    newPassword: string;
    confirmPassword: string;
  }
): Promise<MutationResult> {
  try {
    const currentPassword = String(input.currentPassword ?? '');
    const newPassword = String(input.newPassword ?? '');
    const confirmPassword = String(input.confirmPassword ?? '');

    if (!currentPassword) {
      return { ok: false, message: 'Kata sandi saat ini wajib diisi.' };
    }
    const strengthErr = validateStrongPassword(newPassword, 'Kata sandi baru');
    if (strengthErr) {
      return { ok: false, message: strengthErr };
    }
    if (newPassword !== confirmPassword) {
      return { ok: false, message: 'Konfirmasi kata sandi baru tidak cocok.' };
    }
    if (newPassword === currentPassword) {
      return {
        ok: false,
        message: 'Kata sandi baru tidak boleh sama dengan kata sandi saat ini.',
      };
    }

    const [target] = await db
      .select()
      .from(users)
      .where(eq(users.id, actor.id))
      .limit(1);
    if (!target) {
      return { ok: false, message: 'Akun pengguna tidak ditemukan.' };
    }

    if (!verifyPassword(currentPassword, target.passwordHash)) {
      return { ok: false, message: 'Kata sandi saat ini salah.' };
    }

    await db
      .update(users)
      .set({ passwordHash: hashPassword(newPassword) })
      .where(eq(users.id, actor.id));

    await insertActivityLog(
      buildAuditEntry(actor, {
        action: 'Ubah Kata Sandi Akun',
        module: 'Akun',
        recordId: actor.id,
        beforeData: '***',
        afterData: 'Kata sandi diperbarui oleh pemilik akun',
        reason: 'Pembaruan keamanan kata sandi pribadi',
        result: 'Berhasil',
      })
    );

    return {
      ok: true,
      message: 'Kata sandi akun Anda berhasil diperbarui.',
    };
  } catch (error) {
    console.error('changeOwnPasswordDb failed:', error);
    throw new Error('Gagal memperbarui kata sandi akun.', { cause: error });
  }
}

export async function assignStudentTeacherDb(
  actor: User,
  input: { studentId: string; teacherId?: string }
): Promise<MutationResult> {
  try {
    if (actor.role !== 'guru' && actor.role !== 'super_admin') {
      return { ok: false, message: 'Hanya Guru atau Super Admin yang dapat memetakan siswa bimbingan.' };
    }
    const [stu] = await db
      .select()
      .from(students)
      .where(eq(students.id, input.studentId))
      .limit(1);
    if (!stu) {
      return { ok: false, message: 'Data siswa tidak ditemukan.' };
    }

    let resolvedTeacherId = input.teacherId?.trim() || '';
    if (actor.role === 'guru') {
      const [myTeacher] = await db
        .select()
        .from(teachers)
        .where(eq(teachers.userId, actor.id))
        .limit(1);
      if (!myTeacher) {
        return { ok: false, message: 'Profil guru tidak ditemukan untuk akun Anda.' };
      }
      resolvedTeacherId = myTeacher.id;
    }

    const [tch] = await db
      .select()
      .from(teachers)
      .where(eq(teachers.id, resolvedTeacherId))
      .limit(1);
    if (!tch) {
      return { ok: false, message: 'Guru pembimbing tujuan tidak ditemukan.' };
    }

    const prevTeacherId = stu.teacherId;
    await db
      .update(students)
      .set({ teacherId: tch.id })
      .where(eq(students.id, stu.id));

    await db
      .update(placements)
      .set({ teacherId: tch.id })
      .where(eq(placements.studentId, stu.id));

    await insertActivityLog(
      buildAuditEntry(actor, {
        action: `Pemetaan Guru Pembimbing (${stu.name})`,
        module: 'Guru',
        recordId: stu.id,
        beforeData: `Teacher ID: ${prevTeacherId}`,
        afterData: `Guru Pembimbing: ${tch.name} (${tch.id})`,
        reason:
          actor.role === 'guru'
            ? 'Guru memilih siswa ke daftar bimbingan'
            : 'Pemetaan pembimbing oleh Super Admin',
        result: 'Berhasil',
      })
    );

    return {
      ok: true,
      message: `${stu.name} kini dipetakan ke guru pembimbing ${tch.name}.`,
    };
  } catch (error) {
    console.error('assignStudentTeacherDb failed:', error);
    throw new Error('Gagal memetakan guru pembimbing.', { cause: error });
  }
}

export async function bulkAssignStudentTeacherDb(
  actor: User,
  input: { studentIds: string[]; teacherId?: string }
): Promise<MutationResult> {
  try {
    if (actor.role !== 'guru' && actor.role !== 'super_admin') {
      return {
        ok: false,
        message: 'Hanya Guru Pembimbing atau Super Admin yang dapat memilih siswa bimbingan.',
      };
    }

    const cleanIds = normalizeUniqueIdSelection(input.studentIds ?? []);
    if (cleanIds.length === 0) {
      return {
        ok: false,
        message: 'Centang minimal 1 siswa pada daftar tabel terlebih dahulu.',
      };
    }

    let resolvedTeacherId = (input.teacherId ?? '').trim();
    if (actor.role === 'guru') {
      const [myTeacher] = await db
        .select()
        .from(teachers)
        .where(eq(teachers.userId, actor.id))
        .limit(1);
      if (!myTeacher) {
        return { ok: false, message: 'Profil guru tidak ditemukan untuk akun Anda.' };
      }
      resolvedTeacherId = myTeacher.id;
    }

    const [tch] = await db
      .select()
      .from(teachers)
      .where(eq(teachers.id, resolvedTeacherId))
      .limit(1);
    if (!tch) {
      return { ok: false, message: 'Guru pembimbing tujuan tidak ditemukan.' };
    }

    const targetStudents = await db
      .select()
      .from(students)
      .where(inArray(students.id, cleanIds));

    if (targetStudents.length === 0) {
      return { ok: false, message: 'Siswa yang dicentang tidak ditemukan.' };
    }

    const targetIds = targetStudents.map((s) => s.id);
    await db
      .update(students)
      .set({ teacherId: tch.id })
      .where(inArray(students.id, targetIds));

    await db
      .update(placements)
      .set({ teacherId: tch.id })
      .where(inArray(placements.studentId, targetIds));

    const namesSummary = targetStudents.map((s) => s.name).slice(0, 6).join(', ');
    await insertActivityLog(
      buildAuditEntry(actor, {
        action: `Pemetaan Siswa Bimbingan Masal (${targetStudents.length} siswa)`,
        module: 'Guru',
        recordId: `bulk-tch-${tch.id}`,
        beforeData: null,
        afterData: `Guru Pembimbing: ${tch.name} · Siswa: ${namesSummary}${targetStudents.length > 6 ? ', ...' : ''}`,
        reason:
          actor.role === 'guru'
            ? 'Guru memilih beberapa siswa ke daftar bimbingan melalui centang tabel'
            : 'Pemetaan pembimbing masal oleh Super Admin',
        result: 'Berhasil',
      })
    );

    return {
      ok: true,
      count: targetStudents.length,
      message: `${targetStudents.length} siswa berhasil ditetapkan ke guru pembimbing ${tch.name}.`,
    };
  } catch (error) {
    console.error('bulkAssignStudentTeacherDb failed:', error);
    throw new Error('Gagal menetapkan siswa bimbingan secara masal.', { cause: error });
  }
}

export async function bulkSavePlacementsDb(
  actor: User,
  input: {
    studentIds: string[];
    locationId: string;
    practiceAdminId?: string;
    teacherId?: string;
    startDate?: string;
    endDate?: string;
    shiftName: string;
    checkInStart: string;
    checkOutEnd: string;
    assignedDivision?: string | null;
    reason?: string;
    pullFromPrevious?: boolean;
  }
): Promise<MutationResult> {
  try {
    if (!['super_admin', 'admin_industri', 'guru'].includes(actor.role)) {
      return { ok: false, message: 'Tidak memiliki izin menempatkan siswa.' };
    }

    const cleanIds = normalizeUniqueIdSelection(input.studentIds ?? []);
    if (cleanIds.length === 0) {
      return {
        ok: false,
        message: 'Centang minimal 1 siswa pada daftar tabel terlebih dahulu.',
      };
    }

    if (!input.locationId) {
      return { ok: false, message: 'Pilih Tempat Praktik tujuan terlebih dahulu.' };
    }

    const today = getTodayIsoDate();
    const allStudents = await db.select().from(students).where(inArray(students.id, cleanIds));
    const studentMap = new Map(allStudents.map((s) => [s.id, s]));

    let resolvedActorTeacherId = input.teacherId?.trim() || '';
    if (actor.role === 'guru') {
      const [myTeacher] = await db
        .select()
        .from(teachers)
        .where(eq(teachers.userId, actor.id))
        .limit(1);
      if (myTeacher) resolvedActorTeacherId = myTeacher.id;
    }

    let successCount = 0;
    const failures: string[] = [];

    for (const stuId of cleanIds) {
      const stu = studentMap.get(stuId);
      if (!stu) {
        failures.push(`${stuId}: data siswa tidak ditemukan`);
        continue;
      }
      const result = await savePlacementDb(actor, {
        studentId: stu.id,
        locationId: input.locationId,
        practiceAdminId: input.practiceAdminId ?? '',
        teacherId: resolvedActorTeacherId || stu.teacherId,
        startDate: input.startDate || today,
        endDate: input.endDate || addDaysIso(today, 60),
        shiftName: input.shiftName,
        checkInStart: input.checkInStart,
        checkOutEnd: input.checkOutEnd,
        assignedDivision: input.assignedDivision,
        reason: input.reason || 'Penempatan masal dari daftar tabel siswa',
        pullFromPrevious: Boolean(input.pullFromPrevious),
      });
      if (result.ok) {
        successCount += 1;
      } else {
        failures.push(`${stu.name}: ${result.message}`);
      }
    }

    if (successCount === 0) {
      return {
        ok: false,
        count: 0,
        message: failures[0] || 'Tidak ada penempatan siswa yang berhasil disimpan.',
      };
    }

    const failNote =
      failures.length > 0 ? ` (${failures.length} dilewati: ${failures[0]})` : '';
    return {
      ok: true,
      count: successCount,
      message:
        actor.role === 'guru'
          ? `${successCount} siswa berhasil diajukan penempatannya (Menunggu Validasi Admin Tempat Praktik).${failNote}`
          : `${successCount} siswa berhasil ditempatkan ke lokasi praktik.${failNote}`,
    };
  } catch (error) {
    console.error('bulkSavePlacementsDb failed:', error);
    throw new Error('Gagal menyimpan penempatan siswa secara masal.', { cause: error });
  }
}

export async function bulkUpdatePlacementDivisionsDb(
  actor: User,
  input: { assignments: Array<{ placementId: string; assignedDivision: string }> }
): Promise<MutationResult> {
  try {
    if (!['admin_industri', 'super_admin', 'guru'].includes(actor.role)) {
      return {
        ok: false,
        message: 'Tidak memiliki hak akses untuk menetapkan bagian / divisi siswa.',
      };
    }

    const normalized = normalizeBulkDivisionAssignments(input.assignments ?? []);
    if (normalized.error || normalized.valid.length === 0) {
      return {
        ok: false,
        message: normalized.error || 'Data bagian / divisi siswa tidak valid.',
      };
    }

    const targetPlacementIds = normalized.valid.map((v) => v.placementId);
    const placementRows = await db
      .select()
      .from(placements)
      .where(inArray(placements.id, targetPlacementIds));
    const plcMap = new Map(placementRows.map((p) => [p.id, p]));

    let allowedLocationId: string | null = null;
    if (actor.role === 'admin_industri') {
      const [padm] = await db
        .select()
        .from(practiceAdmins)
        .where(eq(practiceAdmins.userId, actor.id))
        .limit(1);
      if (!padm) {
        return { ok: false, message: 'Profil Admin Tempat Praktik tidak ditemukan.' };
      }
      allowedLocationId = padm.locationId;
    }

    let allowedTeacherId: string | null = null;
    if (actor.role === 'guru') {
      const [tch] = await db
        .select()
        .from(teachers)
        .where(eq(teachers.userId, actor.id))
        .limit(1);
      if (!tch) {
        return { ok: false, message: 'Profil Guru Pembimbing tidak ditemukan.' };
      }
      allowedTeacherId = tch.id;
    }

    const studentRows = await db.select().from(students);
    const stuMap = new Map(studentRows.map((s) => [s.id, s]));
    const today = getTodayIsoDate();

    let updatedCount = 0;
    const summaryParts: string[] = [];

    for (const item of normalized.valid) {
      const plc = plcMap.get(item.placementId);
      if (!plc) continue;
      if (allowedLocationId && plc.locationId !== allowedLocationId) {
        return {
          ok: false,
          message: 'Anda hanya dapat mengatur bagian/divisi untuk siswa di tempat praktik Anda.',
        };
      }
      const stu = stuMap.get(plc.studentId);
      if (allowedTeacherId && stu?.teacherId !== allowedTeacherId) {
        return {
          ok: false,
          message: 'Guru hanya dapat mengatur bagian/divisi untuk siswa bimbingannya.',
        };
      }

      await db
        .update(placements)
        .set({ assignedDivision: item.assignedDivision })
        .where(eq(placements.id, plc.id));

      // Sinkronkan juga ke jadwal harian mulai hari ini (yang bukan hari libur)
      const futureSchedules = await db
        .select()
        .from(schedules)
        .where(eq(schedules.placementId, plc.id));

      for (const sch of futureSchedules) {
        if (sch.date >= today && !sch.isHoliday) {
          await db
            .update(schedules)
            .set({ taskRole: item.assignedDivision })
            .where(eq(schedules.id, sch.id));
        }
      }

      updatedCount += 1;
      if (summaryParts.length < 5) {
        summaryParts.push(
          `${stu?.name ?? plc.studentId}: ${item.assignedDivision || '(Dikosongkan)'}`
        );
      }
    }

    if (updatedCount === 0) {
      return {
        ok: false,
        message: 'Tidak ada data penempatan aktif yang diperbarui.',
      };
    }

    await insertActivityLog(
      buildAuditEntry(actor, {
        action: `Simpan Penempatan Bagian / Divisi (${updatedCount} siswa)`,
        module: 'Penempatan',
        recordId:
          updatedCount === 1
            ? normalized.valid[0].placementId
            : `bulk-div-${Date.now()}`,
        beforeData: null,
        afterData: `${summaryParts.join('; ')}${updatedCount > 5 ? ', ...' : ''}`,
        reason: 'Penetapan tempat bertugas / divisi / bagian siswa di tempat praktik',
        result: 'Berhasil',
      })
    );

    return {
      ok: true,
      count: updatedCount,
      message:
        updatedCount === 1
          ? `Bagian / divisi bertugas (${summaryParts[0]}) berhasil disimpan.`
          : `Bagian / divisi bertugas untuk ${updatedCount} siswa berhasil disimpan dan disinkronkan ke jadwal.`,
    };
  } catch (error) {
    console.error('bulkUpdatePlacementDivisionsDb failed:', error);
    throw new Error('Gagal menyimpan bagian / divisi siswa.', { cause: error });
  }
}

export async function validatePlacementByAdminDb(
  actor: User,
  input: { placementId: string; decision: 'Aktif' | 'Ditolak'; note?: string }
): Promise<MutationResult> {
  try {
    if (actor.role !== 'admin_industri' && actor.role !== 'super_admin') {
      return { ok: false, message: 'Hanya Admin Tempat Praktik atau Super Admin yang dapat memvalidasi penempatan.' };
    }
    const [plc] = await db
      .select()
      .from(placements)
      .where(eq(placements.id, input.placementId))
      .limit(1);
    if (!plc) {
      return { ok: false, message: 'Data penempatan tidak ditemukan.' };
    }

    let boundAdminId = plc.practiceAdminId;
    if (actor.role === 'admin_industri') {
      const [padm] = await db
        .select()
        .from(practiceAdmins)
        .where(eq(practiceAdmins.userId, actor.id))
        .limit(1);
      if (!padm || padm.locationId !== plc.locationId) {
        return {
          ok: false,
          message: 'Admin Tempat Praktik hanya dapat memvalidasi siswa yang ditempatkan di lokasinya.',
        };
      }
      boundAdminId = padm.id;
    }

    const nextStatus: PlacementStatus =
      input.decision === 'Ditolak' ? 'Ditolak' : 'Aktif';

    await db
      .update(placements)
      .set({
        status: nextStatus,
        practiceAdminId: boundAdminId,
      })
      .where(eq(placements.id, plc.id));

    if (nextStatus === 'Aktif') {
      const today = getTodayIsoDate();
      const [todaySch] = await db
        .select()
        .from(schedules)
        .where(and(eq(schedules.studentId, plc.studentId), eq(schedules.date, today)))
        .limit(1);
      if (!todaySch) {
        await db.insert(schedules).values({
          id: `sch-${plc.studentId}-${Date.now()}`,
          placementId: plc.id,
          studentId: plc.studentId,
          date: today,
          shiftName: plc.shiftName,
          startTime: plc.checkInStart,
          endTime: plc.checkOutEnd,
          taskRole: null,
          isHoliday: false,
        });
      }
    }

    const [stu] = await db
      .select()
      .from(students)
      .where(eq(students.id, plc.studentId))
      .limit(1);

    await insertActivityLog(
      buildAuditEntry(actor, {
        action: `Validasi Penempatan Siswa (${nextStatus})`,
        module: 'Penempatan',
        recordId: plc.id,
        beforeData: `Status: ${plc.status}`,
        afterData: `${stu?.name ?? plc.studentId} · Status: ${nextStatus}`,
        reason: input.note?.trim() || 'Validasi penempatan siswa oleh Admin Tempat Praktik',
        result: 'Berhasil',
        isFlagged: true,
        flagLabel: `Penempatan ${nextStatus}`,
      })
    );

    return {
      ok: true,
      message:
        nextStatus === 'Aktif'
          ? `Penempatan ${stu?.name ?? 'siswa'} disetujui dan berstatus Aktif.`
          : `Penempatan ${stu?.name ?? 'siswa'} ditandai Ditolak.`,
    };
  } catch (error) {
    console.error('validatePlacementByAdminDb failed:', error);
    throw new Error('Gagal memvalidasi penempatan siswa.', { cause: error });
  }
}

async function assertCanManageStudentRecord(
  actor: User,
  studentId: string,
  locationIdHint?: string
): Promise<MutationResult> {
  if (actor.role === 'super_admin') {
    return { ok: true, message: 'OK' };
  }
  if (actor.role === 'guru') {
    const [tch] = await db
      .select()
      .from(teachers)
      .where(eq(teachers.userId, actor.id))
      .limit(1);
    const [stu] = await db
      .select()
      .from(students)
      .where(eq(students.id, studentId))
      .limit(1);
    if (!tch || !stu || stu.teacherId !== tch.id) {
      return {
        ok: false,
        message: 'Guru hanya dapat mengubah/menghapus data milik siswa bimbingannya.',
      };
    }
    return { ok: true, message: 'OK' };
  }
  if (actor.role === 'admin_industri') {
    const [padm] = await db
      .select()
      .from(practiceAdmins)
      .where(eq(practiceAdmins.userId, actor.id))
      .limit(1);
    if (!padm) {
      return { ok: false, message: 'Profil Admin Tempat Praktik tidak ditemukan.' };
    }
    if (locationIdHint && locationIdHint !== padm.locationId) {
      return {
        ok: false,
        message: 'Admin Tempat Praktik hanya dapat mengubah/menghapus data di lokasi tugasnya.',
      };
    }
    const stuPlacements = await db
      .select()
      .from(placements)
      .where(eq(placements.studentId, studentId));
    if (!stuPlacements.some((p) => p.locationId === padm.locationId)) {
      return {
        ok: false,
        message: 'Siswa tersebut tidak terdaftar di tempat praktik Anda.',
      };
    }
    return { ok: true, message: 'OK' };
  }
  return { ok: false, message: 'Hak akses tidak mencukupi untuk mengubah data ini.' };
}

export async function updateAttendanceRecordDb(
  actor: User,
  input: {
    attendanceId: string;
    date: string;
    shiftName: string;
    taskRole: string;
    checkInTime: string | null;
    checkOutTime: string | null;
    attendanceStatus: AttendanceStatus;
    validationStatus: AttendanceRecord['validationStatus'];
    reason?: string;
  }
): Promise<MutationResult> {
  try {
    const [rec] = await db
      .select()
      .from(attendanceRecords)
      .where(eq(attendanceRecords.id, input.attendanceId))
      .limit(1);
    if (!rec) return { ok: false, message: 'Data absensi tidak ditemukan.' };

    const authCheck = await assertCanManageStudentRecord(actor, rec.studentId, rec.locationId);
    if (!authCheck.ok) return authCheck;

    const cleanDate = input.date?.trim() || rec.date;
    const cleanShift = input.shiftName?.trim() || rec.shiftName;
    const cleanTask = input.taskRole?.trim() || rec.taskRole;
    const cleanIn =
      input.checkInTime !== undefined ? input.checkInTime?.trim() || null : rec.checkInTime;
    const cleanOut =
      input.checkOutTime !== undefined ? input.checkOutTime?.trim() || null : rec.checkOutTime;
    const nextAttendanceStatus = input.attendanceStatus ?? rec.attendanceStatus;
    const nextValidationStatus = input.validationStatus ?? rec.validationStatus;

    await db
      .update(attendanceRecords)
      .set({
        date: cleanDate,
        shiftName: cleanShift,
        taskRole: cleanTask,
        checkInTime: cleanIn,
        checkOutTime: cleanOut,
        attendanceStatus: nextAttendanceStatus,
        validationStatus: nextValidationStatus,
      })
      .where(eq(attendanceRecords.id, rec.id));

    await insertActivityLog(
      buildAuditEntry(actor, {
        action: 'Edit Data Absensi',
        module: 'Absensi',
        recordId: rec.id,
        beforeData: `${rec.date} · In: ${rec.checkInTime ?? '-'} · Out: ${rec.checkOutTime ?? '-'} · ${rec.attendanceStatus} (${rec.validationStatus})`,
        afterData: `${cleanDate} · In: ${cleanIn || '-'} · Out: ${cleanOut || '-'} · ${nextAttendanceStatus} (${nextValidationStatus})`,
        reason: input.reason?.trim() || 'Koreksi administratif data absensi',
        result: 'Berhasil',
        isFlagged: true,
        flagLabel: 'Edit Absensi',
      })
    );

    return { ok: true, message: 'Data absensi berhasil diperbarui.' };
  } catch (error) {
    console.error('updateAttendanceRecordDb failed:', error);
    throw new Error('Gagal memperbarui data absensi.', { cause: error });
  }
}

export async function deleteAttendanceRecordDb(
  actor: User,
  attendanceId: string,
  reason?: string
): Promise<MutationResult> {
  try {
    const [rec] = await db
      .select()
      .from(attendanceRecords)
      .where(eq(attendanceRecords.id, attendanceId))
      .limit(1);
    if (!rec) return { ok: false, message: 'Data absensi tidak ditemukan.' };

    const authCheck = await assertCanManageStudentRecord(actor, rec.studentId, rec.locationId);
    if (!authCheck.ok) return authCheck;

    await db.delete(attendanceRecords).where(eq(attendanceRecords.id, rec.id));

    await insertActivityLog(
      buildAuditEntry(actor, {
        action: 'Hapus Data Absensi',
        module: 'Absensi',
        recordId: rec.id,
        beforeData: `${rec.date} · In: ${rec.checkInTime ?? '-'} · Status: ${rec.attendanceStatus}`,
        afterData: 'Dihapus permanen',
        reason: reason?.trim() || 'Penghapusan entri absensi oleh pembimbing/admin',
        result: 'Berhasil',
        isFlagged: true,
        flagLabel: 'Hapus Absensi',
      })
    );

    return { ok: true, message: 'Data absensi berhasil dihapus.' };
  } catch (error) {
    console.error('deleteAttendanceRecordDb failed:', error);
    throw new Error('Gagal menghapus data absensi.', { cause: error });
  }
}

export async function updateDailyJournalRecordDb(
  actor: User,
  input: {
    journalId: string;
    date: string;
    competency: string;
    activities: string;
    outcomes: string;
    obstacles: string;
    solutions: string;
    reflection: string;
    evidenceUrl?: string | null;
    status: DailyJournal['status'];
    reason?: string;
  }
): Promise<MutationResult> {
  try {
    const [jrn] = await db
      .select()
      .from(dailyJournals)
      .where(eq(dailyJournals.id, input.journalId))
      .limit(1);
    if (!jrn) return { ok: false, message: 'Data jurnal tidak ditemukan.' };

    const authCheck = await assertCanManageStudentRecord(actor, jrn.studentId, jrn.locationId);
    if (!authCheck.ok) return authCheck;

    const urlCheck = sanitizeExternalHttpUrl(input.evidenceUrl);
    if (!urlCheck.valid) {
      return { ok: false, message: urlCheck.error || 'Link bukti foto tidak valid.' };
    }

    const nextDate = input.date?.trim() || jrn.date;
    const nextComp = input.competency?.trim() || jrn.competency;
    const nextAct = input.activities?.trim() || jrn.activities;
    const nextOut = input.outcomes?.trim() || jrn.outcomes;
    const nextStatus = input.status ?? jrn.status;

    await db
      .update(dailyJournals)
      .set({
        date: nextDate,
        competency: nextComp,
        activities: nextAct,
        outcomes: nextOut,
        obstacles: input.obstacles?.trim() || jrn.obstacles || '-',
        solutions: input.solutions?.trim() || jrn.solutions || '-',
        reflection: input.reflection?.trim() || jrn.reflection || '-',
        evidenceUrl:
          input.evidenceUrl !== undefined ? urlCheck.normalized : jrn.evidenceUrl,
        status: nextStatus,
        updatedAt: nowIso(),
      })
      .where(eq(dailyJournals.id, jrn.id));

    await insertActivityLog(
      buildAuditEntry(actor, {
        action: 'Edit Jurnal Harian',
        module: 'Jurnal',
        recordId: jrn.id,
        beforeData: `${jrn.date} · ${jrn.competency} (${jrn.status})`,
        afterData: `${nextDate} · ${nextComp} (${nextStatus})`,
        reason: input.reason?.trim() || 'Pembaruan jurnal oleh guru/admin',
        result: 'Berhasil',
        isFlagged: true,
        flagLabel: 'Edit Jurnal',
      })
    );

    return { ok: true, message: 'Data jurnal berhasil diperbarui.' };
  } catch (error) {
    console.error('updateDailyJournalRecordDb failed:', error);
    throw new Error('Gagal memperbarui data jurnal.', { cause: error });
  }
}

export async function deleteDailyJournalRecordDb(
  actor: User,
  journalId: string,
  reason?: string
): Promise<MutationResult> {
  try {
    const [jrn] = await db
      .select()
      .from(dailyJournals)
      .where(eq(dailyJournals.id, journalId))
      .limit(1);
    if (!jrn) return { ok: false, message: 'Data jurnal tidak ditemukan.' };

    const authCheck = await assertCanManageStudentRecord(actor, jrn.studentId, jrn.locationId);
    if (!authCheck.ok) return authCheck;

    await db.delete(dailyJournals).where(eq(dailyJournals.id, jrn.id));

    await insertActivityLog(
      buildAuditEntry(actor, {
        action: 'Hapus Jurnal Harian',
        module: 'Jurnal',
        recordId: jrn.id,
        beforeData: `${jrn.date} · ${jrn.competency}`,
        afterData: 'Dihapus permanen',
        reason: reason?.trim() || 'Penghapusan entri jurnal oleh pembimbing/admin',
        result: 'Berhasil',
        isFlagged: true,
        flagLabel: 'Hapus Jurnal',
      })
    );

    return { ok: true, message: 'Jurnal dan review terkait berhasil dihapus.' };
  } catch (error) {
    console.error('deleteDailyJournalRecordDb failed:', error);
    throw new Error('Gagal menghapus data jurnal.', { cause: error });
  }
}

export async function updateValidationScoreDb(
  actor: User,
  input: {
    validationId: string;
    checkInVerdict: AttendanceValidation['checkInVerdict'];
    checkOutVerdict: AttendanceValidation['checkOutVerdict'];
    finalAttendanceStatus: AttendanceStatus;
    activityAlignment: AttendanceValidation['activityAlignment'];
    scores: AttendanceValidation['scores'];
    notes: string;
    followUpFlag: AttendanceValidation['followUpFlag'];
    reason?: string;
  }
): Promise<MutationResult> {
  try {
    const [val] = await db
      .select()
      .from(attendanceValidations)
      .where(eq(attendanceValidations.id, input.validationId))
      .limit(1);
    if (!val) return { ok: false, message: 'Data nilai/validasi absensi tidak ditemukan.' };

    const [att] = await db
      .select()
      .from(attendanceRecords)
      .where(eq(attendanceRecords.id, val.attendanceId))
      .limit(1);
    if (att) {
      const authCheck = await assertCanManageStudentRecord(actor, att.studentId, att.locationId);
      if (!authCheck.ok) return authCheck;
    } else if (actor.role !== 'super_admin') {
      return { ok: false, message: 'Data absensi induk tidak ditemukan.' };
    }

    const clampScore = (n: number | undefined, fallback: number) =>
      Math.min(5, Math.max(1, Math.round(Number(n ?? fallback) || fallback)));
    const nextScores = {
      sikap: clampScore(input.scores?.sikap, val.scores.sikap),
      disiplin: clampScore(input.scores?.disiplin, val.scores.disiplin),
      keterampilan: clampScore(input.scores?.keterampilan, val.scores.keterampilan),
      inisiatif: clampScore(input.scores?.inisiatif, val.scores.inisiatif),
    };
    const nextInVerdict = input.checkInVerdict ?? val.checkInVerdict;
    const nextOutVerdict = input.checkOutVerdict ?? val.checkOutVerdict;
    const nextFinalAtt = input.finalAttendanceStatus ?? val.finalAttendanceStatus;
    const nextAlign = input.activityAlignment ?? val.activityAlignment;
    const nextFollowUp = input.followUpFlag ?? val.followUpFlag;
    const nextNotes = input.notes !== undefined ? input.notes.trim() : val.notes;

    await db
      .update(attendanceValidations)
      .set({
        checkInVerdict: nextInVerdict,
        checkOutVerdict: nextOutVerdict,
        finalAttendanceStatus: nextFinalAtt,
        activityAlignment: nextAlign,
        scores: nextScores,
        notes: nextNotes,
        followUpFlag: nextFollowUp,
        validatedAt: nowIso(),
      })
      .where(eq(attendanceValidations.id, val.id));

    if (att) {
      const nextValidationStatus =
        nextInVerdict === 'Tidak Valid'
          ? 'Ditolak'
          : nextInVerdict === 'Perlu Klarifikasi'
          ? 'Menunggu tindak lanjut guru'
          : 'Valid';
      await db
        .update(attendanceRecords)
        .set({
          attendanceStatus: nextFinalAtt,
          validationStatus: nextValidationStatus,
        })
        .where(eq(attendanceRecords.id, att.id));
    }

    await insertActivityLog(
      buildAuditEntry(actor, {
        action: 'Edit Penilaian Kompetensi',
        module: 'Validasi',
        recordId: val.id,
        beforeData: `Sikap:${val.scores.sikap} Disiplin:${val.scores.disiplin} Keterampilan:${val.scores.keterampilan} Inisiatif:${val.scores.inisiatif}`,
        afterData: `Sikap:${nextScores.sikap} Disiplin:${nextScores.disiplin} Keterampilan:${nextScores.keterampilan} Inisiatif:${nextScores.inisiatif}`,
        reason: input.reason?.trim() || 'Perubahan nilai kompetensi oleh pembimbing/admin',
        result: 'Berhasil',
        isFlagged: true,
        flagLabel: 'Edit Nilai',
      })
    );

    return { ok: true, message: 'Data penilaian kompetensi berhasil diperbarui.' };
  } catch (error) {
    console.error('updateValidationScoreDb failed:', error);
    throw new Error('Gagal memperbarui data penilaian.', { cause: error });
  }
}

export async function deleteValidationScoreDb(
  actor: User,
  validationId: string,
  reason?: string
): Promise<MutationResult> {
  try {
    const [val] = await db
      .select()
      .from(attendanceValidations)
      .where(eq(attendanceValidations.id, validationId))
      .limit(1);
    if (!val) return { ok: false, message: 'Data penilaian tidak ditemukan.' };

    const [att] = await db
      .select()
      .from(attendanceRecords)
      .where(eq(attendanceRecords.id, val.attendanceId))
      .limit(1);
    if (att) {
      const authCheck = await assertCanManageStudentRecord(actor, att.studentId, att.locationId);
      if (!authCheck.ok) return authCheck;
    } else if (actor.role !== 'super_admin') {
      return { ok: false, message: 'Data absensi induk tidak ditemukan.' };
    }

    await db.delete(attendanceValidations).where(eq(attendanceValidations.id, val.id));
    if (att) {
      await db
        .update(attendanceRecords)
        .set({ validationStatus: 'Menunggu validasi' })
        .where(eq(attendanceRecords.id, att.id));
    }

    await insertActivityLog(
      buildAuditEntry(actor, {
        action: 'Hapus Penilaian Kompetensi',
        module: 'Validasi',
        recordId: val.id,
        beforeData: `Attendance: ${val.attendanceId} · Sikap:${val.scores.sikap}`,
        afterData: 'Dihapus (status absen kembali Menunggu validasi)',
        reason: reason?.trim() || 'Penghapusan penilaian kompetensi',
        result: 'Berhasil',
        isFlagged: true,
        flagLabel: 'Hapus Nilai',
      })
    );

    return { ok: true, message: 'Data penilaian berhasil dihapus.' };
  } catch (error) {
    console.error('deleteValidationScoreDb failed:', error);
    throw new Error('Gagal menghapus data penilaian.', { cause: error });
  }
}

export async function updateJournalReviewDb(
  actor: User,
  input: {
    reviewId: string;
    comment: string;
    followUpInstruction?: string;
    starRating: number;
    starNote?: string;
    verdict: JournalReview['verdict'];
    reason?: string;
  }
): Promise<MutationResult> {
  try {
    const [rev] = await db
      .select()
      .from(journalReviews)
      .where(eq(journalReviews.id, input.reviewId))
      .limit(1);
    if (!rev) return { ok: false, message: 'Data review & bintang jurnal tidak ditemukan.' };

    const [jrn] = await db
      .select()
      .from(dailyJournals)
      .where(eq(dailyJournals.id, rev.journalId))
      .limit(1);
    if (jrn) {
      const authCheck = await assertCanManageStudentRecord(actor, jrn.studentId, jrn.locationId);
      if (!authCheck.ok) return authCheck;
    } else if (actor.role !== 'super_admin') {
      return { ok: false, message: 'Jurnal induk tidak ditemukan.' };
    }

    const starRating = Math.min(5, Math.max(1, Math.round(Number(input.starRating ?? rev.starRating) || 5)));
    const nextVerdict = input.verdict ?? rev.verdict;
    await db
      .update(journalReviews)
      .set({
        comment: input.comment?.trim() || rev.comment,
        followUpInstruction:
          input.followUpInstruction !== undefined
            ? input.followUpInstruction?.trim() || null
            : rev.followUpInstruction,
        starRating,
        starNote:
          input.starNote !== undefined ? input.starNote?.trim() || null : rev.starNote,
        verdict: nextVerdict,
      })
      .where(eq(journalReviews.id, rev.id));

    if (jrn) {
      const nextStatus: DailyJournal['status'] =
        nextVerdict === 'Revision Required'
          ? 'Revision Required'
          : nextVerdict === 'Completed'
          ? 'Completed'
          : rev.reviewerRole === 'guru'
          ? 'Reviewed by Teacher'
          : 'Reviewed by Admin';
      await db
        .update(dailyJournals)
        .set({ status: nextStatus, updatedAt: nowIso() })
        .where(eq(dailyJournals.id, jrn.id));
    }

    await insertActivityLog(
      buildAuditEntry(actor, {
        action: 'Edit Nilai Bintang Jurnal',
        module: 'Jurnal',
        recordId: rev.id,
        beforeData: `Bintang: ${rev.starRating}/5 · Verdict: ${rev.verdict}`,
        afterData: `Bintang: ${starRating}/5 · Verdict: ${nextVerdict}`,
        reason: input.reason?.trim() || 'Pembaruan penilaian bintang jurnal',
        result: 'Berhasil',
        isFlagged: true,
        flagLabel: 'Edit Nilai Bintang',
      })
    );

    return { ok: true, message: 'Nilai bintang & review jurnal diperbarui.' };
  } catch (error) {
    console.error('updateJournalReviewDb failed:', error);
    throw new Error('Gagal memperbarui nilai bintang jurnal.', { cause: error });
  }
}

export async function deleteJournalReviewDb(
  actor: User,
  reviewId: string,
  reason?: string
): Promise<MutationResult> {
  try {
    const [rev] = await db
      .select()
      .from(journalReviews)
      .where(eq(journalReviews.id, reviewId))
      .limit(1);
    if (!rev) return { ok: false, message: 'Data review jurnal tidak ditemukan.' };

    const [jrn] = await db
      .select()
      .from(dailyJournals)
      .where(eq(dailyJournals.id, rev.journalId))
      .limit(1);
    if (jrn) {
      const authCheck = await assertCanManageStudentRecord(actor, jrn.studentId, jrn.locationId);
      if (!authCheck.ok) return authCheck;
    } else if (actor.role !== 'super_admin') {
      return { ok: false, message: 'Jurnal induk tidak ditemukan.' };
    }

    await db.delete(journalReviews).where(eq(journalReviews.id, rev.id));
    if (jrn) {
      const remaining = await db
        .select()
        .from(journalReviews)
        .where(eq(journalReviews.journalId, jrn.id));
      if (remaining.length === 0) {
        await db
          .update(dailyJournals)
          .set({ status: 'Submitted', updatedAt: nowIso() })
          .where(eq(dailyJournals.id, jrn.id));
      }
    }

    await insertActivityLog(
      buildAuditEntry(actor, {
        action: 'Hapus Nilai Bintang Jurnal',
        module: 'Jurnal',
        recordId: rev.id,
        beforeData: `Jurnal: ${rev.journalId} · ${rev.starRating}★`,
        afterData: 'Dihapus',
        reason: reason?.trim() || 'Penghapusan penilaian bintang jurnal',
        result: 'Berhasil',
        isFlagged: true,
        flagLabel: 'Hapus Nilai Bintang',
      })
    );

    return { ok: true, message: 'Penilaian bintang jurnal berhasil dihapus.' };
  } catch (error) {
    console.error('deleteJournalReviewDb failed:', error);
    throw new Error('Gagal menghapus review jurnal.', { cause: error });
  }
}

export async function bulkCreateUsersDb(
  actor: User,
  input: { rawText: string; defaultPassword?: string }
): Promise<MutationResult & { errors?: string[] }> {
  try {
    if (actor.role !== 'super_admin') {
      return { ok: false, message: 'Hanya Super Admin yang dapat melakukan registrasi masal.' };
    }
    const existingUsers = await db.select().from(users);
    const existingEmailSet = new Set(existingUsers.map((u) => u.email.toLowerCase()));
    const parsed = parseBulkUsersCsv(
      input.rawText,
      (input.defaultPassword ?? '').trim() || DEFAULT_TEMP_PASSWORD
    );
    const allErrors = [...parsed.errors];
    const rowsToInsert = parsed.validRows.filter((row) => {
      if (existingEmailSet.has(row.email.toLowerCase())) {
        allErrors.push(`Email "${row.email}" sudah terdaftar di sistem.`);
        return false;
      }
      existingEmailSet.add(row.email.toLowerCase());
      return true;
    });

    if (rowsToInsert.length === 0) {
      return {
        ok: false,
        errors: allErrors,
        message: allErrors[0] || 'Tidak ada baris valid untuk diimpor.',
      };
    }

    const [allTeachers, allLocs] = await Promise.all([
      db.select().from(teachers),
      db.select().from(practiceLocations),
    ]);
    const defaultTeacherId = allTeachers[0]?.id || 'tch-1';
    const defaultLocId = allLocs[0]?.id || 'loc-1';
    const ts = nowIso();
    let createdCount = 0;

    for (let i = 0; i < rowsToInsert.length; i++) {
      const row = rowsToInsert[i];
      const uidSuffix = `${Date.now()}-${i}`;
      const newUserId = `usr-bulk-${uidSuffix}`;
      await db.insert(users).values({
        id: newUserId,
        uid: null,
        name: row.name,
        email: row.email,
        phone: row.phone,
        passwordHash: hashPassword(row.defaultPassword),
        role: row.role,
        status: 'active',
        identityNumber: row.identityNumber,
        otpVerified: true,
        createdAt: ts,
      });

      if (row.role === 'siswa') {
        const matchedTch = row.extraInfo
          ? allTeachers.find(
              (t) =>
                t.id === row.extraInfo ||
                t.name.toLowerCase().includes(row.extraInfo.toLowerCase())
            )
          : undefined;
        await db.insert(students).values({
          id: `stu-bulk-${uidSuffix}`,
          userId: newUserId,
          nis: row.identityNumber,
          name: row.name,
          className: row.extraInfo || 'XII Perhotelan HITS 1',
          major: 'Perhotelan (Program HITS)',
          teacherId: matchedTch?.id || defaultTeacherId,
        });
      } else if (row.role === 'guru') {
        await db.insert(teachers).values({
          id: `tch-bulk-${uidSuffix}`,
          userId: newUserId,
          nip: row.identityNumber,
          name: row.name,
          department: row.extraInfo || 'Guru Perhotelan (Program HITS)',
        });
      } else if (row.role === 'admin_industri') {
        const matchedLoc = row.extraInfo
          ? allLocs.find(
              (l) =>
                l.id === row.extraInfo ||
                l.name.toLowerCase().includes(row.extraInfo.toLowerCase())
            )
          : undefined;
        await db.insert(practiceAdmins).values({
          id: `padm-bulk-${uidSuffix}`,
          userId: newUserId,
          locationId: matchedLoc?.id || defaultLocId,
          name: row.name,
          position: row.extraInfo || 'Supervisor / Mentor Industri',
        });
      }
      createdCount++;
    }

    await insertActivityLog(
      buildAuditEntry(actor, {
        action: `Registrasi Masal (${createdCount} Akun)`,
        module: 'Pengguna',
        recordId: `bulk-${Date.now()}`,
        beforeData: null,
        afterData: `${createdCount} akun ditambahkan · ${allErrors.length} baris dilewati`,
        reason: 'Impor pengguna masal oleh Super Admin',
        result: 'Berhasil',
      })
    );

    return {
      ok: true,
      count: createdCount,
      errors: allErrors,
      message:
        allErrors.length > 0
          ? `${createdCount} akun berhasil ditambahkan (${allErrors.length} baris dilewati: ${allErrors[0]}).`
          : `${createdCount} akun baru berhasil ditambahkan secara masal dan aktif.`,
    };
  } catch (error) {
    console.error('bulkCreateUsersDb failed:', error);
    throw new Error('Gagal melakukan registrasi masal pengguna.', { cause: error });
  }
}

export async function updateUserBySuperAdminDb(
  actor: User,
  userId: string,
  input: {
    name: string;
    email: string;
    phone: string;
    identityNumber: string;
    newPassword?: string;
    className?: string;
    major?: string;
    teacherId?: string;
    department?: string;
    locationId?: string;
    position?: string;
  }
): Promise<MutationResult> {
  try {
    if (actor.role !== 'super_admin') {
      return { ok: false, message: 'Hanya Super Admin yang dapat mengedit akun.' };
    }
    const [target] = await db
      .select()
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);
    if (!target) return { ok: false, message: 'Pengguna tidak ditemukan.' };

    const cleanName = input.name.trim();
    const cleanEmail = input.email.trim().toLowerCase();
    const cleanPhone = input.phone.trim() || target.phone;
    const cleanId = input.identityNumber.trim() || target.identityNumber;
    const cleanNewPassword = (input.newPassword ?? '').trim();
    if (cleanName.length < 3 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return { ok: false, message: 'Nama lengkap atau email tidak valid.' };
    }
    if (cleanNewPassword.length > 0) {
      const passErr = validateStrongPassword(cleanNewPassword, 'Kata sandi baru');
      if (passErr) {
        return { ok: false, message: passErr };
      }
    }

    const [dupEmail] = await db
      .select()
      .from(users)
      .where(eq(users.email, cleanEmail))
      .limit(1);
    if (dupEmail && dupEmail.id !== target.id) {
      return { ok: false, message: `Email ${cleanEmail} sudah dipakai oleh akun lain.` };
    }

    await db
      .update(users)
      .set({
        name: cleanName,
        email: cleanEmail,
        phone: cleanPhone,
        identityNumber: cleanId,
        ...(cleanNewPassword ? { passwordHash: hashPassword(cleanNewPassword) } : {}),
      })
      .where(eq(users.id, target.id));

    if (target.role === 'siswa') {
      const [stu] = await db
        .select()
        .from(students)
        .where(eq(students.userId, target.id))
        .limit(1);
      if (stu) {
        await db
          .update(students)
          .set({
            name: cleanName,
            nis: cleanId,
            className: input.className?.trim() || stu.className,
            major: input.major?.trim() || stu.major,
            teacherId: input.teacherId?.trim() || stu.teacherId,
          })
          .where(eq(students.id, stu.id));
      }
    } else if (target.role === 'guru') {
      const [tch] = await db
        .select()
        .from(teachers)
        .where(eq(teachers.userId, target.id))
        .limit(1);
      if (tch) {
        await db
          .update(teachers)
          .set({
            name: cleanName,
            nip: cleanId,
            department: input.department?.trim() || tch.department,
          })
          .where(eq(teachers.id, tch.id));
      }
    } else if (target.role === 'admin_industri') {
      const [padm] = await db
        .select()
        .from(practiceAdmins)
        .where(eq(practiceAdmins.userId, target.id))
        .limit(1);
      if (padm) {
        await db
          .update(practiceAdmins)
          .set({
            name: cleanName,
            locationId: input.locationId?.trim() || padm.locationId,
            position: input.position?.trim() || padm.position,
          })
          .where(eq(practiceAdmins.id, padm.id));
      }
    }

    await insertActivityLog(
      buildAuditEntry(actor, {
        action: `Edit Profil Akun (${cleanName})`,
        module: 'Pengguna',
        recordId: target.id,
        beforeData: `${target.name} (${target.email})`,
        afterData: `${cleanName} (${cleanEmail}) · ID: ${cleanId}${cleanNewPassword ? ' · Sandi diperbarui' : ''}`,
        reason: 'Pembaruan data akun oleh Super Admin',
        result: 'Berhasil',
      })
    );

    return {
      ok: true,
      message: cleanNewPassword
        ? `Data akun & kata sandi ${cleanName} berhasil diperbarui.`
        : `Data akun ${cleanName} berhasil diperbarui.`,
    };
  } catch (error) {
    console.error('updateUserBySuperAdminDb failed:', error);
    throw new Error('Gagal memperbarui data akun.', { cause: error });
  }
}

export async function deleteUserBySuperAdminDb(
  actor: User,
  userId: string,
  reason?: string
): Promise<MutationResult> {
  try {
    if (actor.role !== 'super_admin') {
      return { ok: false, message: 'Hanya Super Admin yang dapat menghapus akun.' };
    }
    if (userId === actor.id) {
      return { ok: false, message: 'Tidak dapat menghapus akun Super Admin yang sedang login.' };
    }
    const [target] = await db
      .select()
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);
    if (!target) return { ok: false, message: 'Akun tidak ditemukan.' };

    if (target.role === 'super_admin') {
      const superAdmins = await db
        .select()
        .from(users)
        .where(eq(users.role, 'super_admin'));
      if (superAdmins.length <= 1) {
        return { ok: false, message: 'Minimal harus tersisa satu akun Super Admin aktif.' };
      }
    }

    await db.delete(users).where(eq(users.id, target.id));

    await insertActivityLog(
      buildAuditEntry(actor, {
        action: `Hapus Akun (${target.name})`,
        module: 'Pengguna',
        recordId: target.id,
        beforeData: `${target.name} (${target.email}) · Role: ${target.role}`,
        afterData: 'Dihapus permanen dari sistem',
        reason: reason?.trim() || 'Penghapusan akun oleh Super Admin',
        result: 'Berhasil',
        isFlagged: true,
        flagLabel: 'Hapus Akun',
      })
    );

    return { ok: true, message: `Akun ${target.name} berhasil dihapus dari sistem.` };
  } catch (error) {
    console.error('deleteUserBySuperAdminDb failed:', error);
    throw new Error('Gagal menghapus akun pengguna.', { cause: error });
  }
}

export async function archiveSessionAndCleanDb(
  actor: User,
  input: { title: string; academicYear: string }
): Promise<MutationResult> {
  try {
    if (actor.role !== 'super_admin') {
      return {
        ok: false,
        message: 'Hanya Super Admin yang dapat mengarsipkan sesi dan membersihkan data.',
      };
    }

    const cleanTitle = input.title.trim() || `Arsip Sesi ${input.academicYear || 'Aktif'}`;
    const cleanYear = input.academicYear.trim() || '2025/2026';

    const { snapshot, summary } = await captureFullDatabaseSnapshot();
    const archiveId = `arc-${Date.now()}`;

    await db.insert(sessionArchives).values({
      id: archiveId,
      title: cleanTitle,
      academicYear: cleanYear,
      createdAt: nowIso(),
      createdByUserId: actor.id,
      createdByName: actor.name,
      summaryJson: summary,
      snapshotJson: snapshot as unknown as Record<string, unknown>,
    });

    // Clean operational session tables so new academic session starts fresh
    // while keeping users, students, teachers, locations, shifts, practiceAdmins, and systemSettings intact.
    await db.delete(journalReviews);
    await db.delete(dailyJournals);
    await db.delete(attendanceCorrections);
    await db.delete(attendanceValidations);
    await db.delete(attendanceRecords);
    await db.delete(leaveRequests);
    await db.delete(schedules);
    await db.delete(placements);
    await db.delete(warnings);

    await db
      .update(systemSettings)
      .set({ activeArchiveId: null })
      .where(eq(systemSettings.id, 'default'));

    await insertActivityLog(
      buildAuditEntry(actor, {
        action: `Arsipkan Sesi & Bersihkan Data (${cleanYear})`,
        module: 'Sistem',
        recordId: archiveId,
        beforeData: `Absen:${summary.totalAttendance}, Jurnal:${summary.totalJournals}, Penempatan:${summary.totalPlacements}`,
        afterData: `Tersimpan di arsip "${cleanTitle}" · Sesi operasional baru dibersihkan`,
        reason: 'Pergantian tahun ajaran / sesi praktik baru',
        result: 'Berhasil',
        isFlagged: true,
        flagLabel: 'Arsip & Reset Sesi',
      })
    );

    return {
      ok: true,
      message: `Sesi "${cleanTitle}" (${cleanYear}) berhasil diarsipkan dan data operasional dibersihkan untuk sesi baru.`,
    };
  } catch (error) {
    console.error('archiveSessionAndCleanDb failed:', error);
    throw new Error('Gagal mengarsipkan dan membersihkan sesi pelajaran.', { cause: error });
  }
}

function normalizeUploadedBackupPayload(
  raw: Record<string, unknown>
): ArchiveSnapshotPayload | null {
  if (Array.isArray(raw.users) && Array.isArray(raw.students)) {
    return raw as unknown as ArchiveSnapshotPayload;
  }
  const master = raw.masterData as Record<string, unknown> | undefined;
  const records = raw.academicYearRecords as Record<string, unknown> | undefined;
  if (master && records && Array.isArray(master.users)) {
    return {
      users: (master.users as Array<typeof users.$inferSelect>) ?? [],
      students: (master.students as ArchiveSnapshotPayload['students']) ?? [],
      teachers: (master.teachers as ArchiveSnapshotPayload['teachers']) ?? [],
      practiceLocations: (master.practiceLocations as PracticeLocation[]) ?? [],
      locationShifts: (master.locationShifts as ArchiveSnapshotPayload['locationShifts']) ?? [],
      practiceAdmins: (master.practiceAdmins as ArchiveSnapshotPayload['practiceAdmins']) ?? [],
      placements: (records.placements as StudentPlacement[]) ?? [],
      schedules: (records.schedules as PracticeSchedule[]) ?? [],
      attendanceRecords: (records.attendanceRecords as AttendanceRecord[]) ?? [],
      attendanceValidations: (records.attendanceValidations as AttendanceValidation[]) ?? [],
      attendanceCorrections: (records.attendanceCorrections as AttendanceCorrection[]) ?? [],
      leaveRequests: (records.leaveRequests as LeaveOrSickRequest[]) ?? [],
      dailyJournals: (records.dailyJournals as DailyJournal[]) ?? [],
      journalReviews: (records.journalReviews as JournalReview[]) ?? [],
      warnings: (records.warnings as WarningItem[]) ?? [],
      activityLogs: (records.activityLogs as ActivityLog[]) ?? [],
      loginLogs: (records.loginLogs as LoginLog[]) ?? [],
      settings: (master.settings as SystemSettings) ?? ({} as SystemSettings),
    };
  }
  return null;
}

export async function restoreSessionBackupDb(
  actor: User,
  input: { archiveId?: string; snapshotData?: Record<string, unknown> }
): Promise<MutationResult> {
  try {
    if (actor.role !== 'super_admin') {
      return { ok: false, message: 'Hanya Super Admin yang dapat memulihkan backup data.' };
    }

    let snap: ArchiveSnapshotPayload | null = null;
    let sourceLabel = 'File Backup JSON';

    if (input.archiveId) {
      const [arc] = await db
        .select()
        .from(sessionArchives)
        .where(eq(sessionArchives.id, input.archiveId))
        .limit(1);
      if (!arc) return { ok: false, message: 'Arsip sesi yang dipilih tidak ditemukan.' };
      snap = normalizeUploadedBackupPayload(arc.snapshotJson);
      sourceLabel = `${arc.title} (${arc.academicYear})`;
    } else if (input.snapshotData && typeof input.snapshotData === 'object') {
      snap = normalizeUploadedBackupPayload(input.snapshotData);
    }

    if (!snap || !Array.isArray(snap.users) || snap.users.length === 0) {
      return {
        ok: false,
        message: 'Format data backup tidak valid atau tidak memuat data pengguna.',
      };
    }

    // Preserve existing passwordHash if restoring from JSON export where passwordHash was stripped
    const currentUserRows = await db.select().from(users);
    const hashById = new Map(currentUserRows.map((u) => [u.id, u.passwordHash]));
    const hashByEmail = new Map(currentUserRows.map((u) => [u.email.toLowerCase(), u.passwordHash]));
    const fallbackHash = hashPassword(DEFAULT_TEMP_PASSWORD);

    const restoredUsers = snap.users.map((u) => {
      const existingHash =
        (u.passwordHash && u.passwordHash.trim().length > 10 ? u.passwordHash : '') ||
        hashById.get(u.id) ||
        hashByEmail.get(u.email.toLowerCase()) ||
        fallbackHash;
      return {
        id: u.id,
        uid: u.uid ?? null,
        name: u.name,
        email: u.email.toLowerCase(),
        phone: u.phone ?? '-',
        passwordHash: existingHash,
        role: u.role,
        status: u.status,
        identityNumber: u.identityNumber,
        otpVerified: Boolean(u.otpVerified),
        avatarUrl: u.avatarUrl ?? null,
        createdAt: u.createdAt || nowIso(),
      };
    });

    // Keep current super_admin actor so they are never locked out after restore
    if (!restoredUsers.some((u) => u.id === actor.id || u.email === actor.email.toLowerCase())) {
      const actorRow = currentUserRows.find((u) => u.id === actor.id);
      if (actorRow) restoredUsers.push(actorRow);
    }

    // Overwrite active data cleanly (child tables -> parent tables)
    await db.delete(journalReviews);
    await db.delete(dailyJournals);
    await db.delete(attendanceCorrections);
    await db.delete(attendanceValidations);
    await db.delete(attendanceRecords);
    await db.delete(leaveRequests);
    await db.delete(schedules);
    await db.delete(placements);
    await db.delete(warnings);
    await db.delete(practiceAdmins);
    await db.delete(locationShifts);
    await db.delete(students);
    await db.delete(teachers);
    await db.delete(practiceLocations);
    await db.delete(activityLogs);
    await db.delete(loginLogs);
    await db.delete(users);

    // Re-insert parent -> child
    await db.insert(users).values(restoredUsers).onConflictDoNothing();
    if (snap.teachers.length > 0) await db.insert(teachers).values(snap.teachers).onConflictDoNothing();
    if (snap.students.length > 0) await db.insert(students).values(snap.students).onConflictDoNothing();
    if (snap.practiceLocations.length > 0) {
      await db.insert(practiceLocations).values(snap.practiceLocations).onConflictDoNothing();
    }
    if (snap.locationShifts.length > 0) {
      await db.insert(locationShifts).values(snap.locationShifts).onConflictDoNothing();
    }
    if (snap.practiceAdmins.length > 0) {
      await db.insert(practiceAdmins).values(snap.practiceAdmins).onConflictDoNothing();
    }
    if (snap.placements.length > 0) {
      await db
        .insert(placements)
        .values(
          snap.placements.map((p) => ({
            ...p,
            assignedDivision: p.assignedDivision ?? null,
          }))
        )
        .onConflictDoNothing();
    }
    if (snap.schedules.length > 0) {
      await db
        .insert(schedules)
        .values(
          snap.schedules.map((s) => ({
            id: s.id,
            placementId: s.placementId,
            studentId: s.studentId,
            date: s.date,
            shiftName: s.shiftName,
            startTime: s.startTime,
            endTime: s.endTime,
            taskRole: s.taskRole ?? null,
            isHoliday: Boolean(s.isHoliday),
          }))
        )
        .onConflictDoNothing();
    }
    if (snap.attendanceRecords.length > 0) {
      await db.insert(attendanceRecords).values(snap.attendanceRecords).onConflictDoNothing();
    }
    if (snap.attendanceValidations.length > 0) {
      await db.insert(attendanceValidations).values(snap.attendanceValidations).onConflictDoNothing();
    }
    if (snap.attendanceCorrections.length > 0) {
      await db.insert(attendanceCorrections).values(snap.attendanceCorrections).onConflictDoNothing();
    }
    if (snap.leaveRequests.length > 0) {
      await db.insert(leaveRequests).values(snap.leaveRequests).onConflictDoNothing();
    }
    if (snap.dailyJournals.length > 0) {
      await db.insert(dailyJournals).values(snap.dailyJournals).onConflictDoNothing();
    }
    if (snap.journalReviews.length > 0) {
      await db.insert(journalReviews).values(snap.journalReviews).onConflictDoNothing();
    }
    if (snap.warnings.length > 0) {
      await db.insert(warnings).values(snap.warnings).onConflictDoNothing();
    }
    if (snap.activityLogs.length > 0) {
      await db.insert(activityLogs).values(snap.activityLogs.slice(0, 500)).onConflictDoNothing();
    }
    if (snap.loginLogs.length > 0) {
      await db.insert(loginLogs).values(snap.loginLogs.slice(0, 200)).onConflictDoNothing();
    }

    if (snap.settings && typeof snap.settings.lateGraceMinutes === 'number') {
      await db
        .update(systemSettings)
        .set({ ...snap.settings, activeArchiveId: null })
        .where(eq(systemSettings.id, 'default'));
    } else {
      await db
        .update(systemSettings)
        .set({ activeArchiveId: null })
        .where(eq(systemSettings.id, 'default'));
    }

    await insertActivityLog(
      buildAuditEntry(actor, {
        action: `Pulihkan & Timpa Data Backup (${sourceLabel})`,
        module: 'Sistem',
        recordId: input.archiveId || 'json-restore',
        beforeData: 'Database aktif sebelumnya',
        afterData: `Dipulihkan: ${restoredUsers.length} user, ${snap.placements.length} penempatan, ${snap.attendanceRecords.length} absensi, ${snap.dailyJournals.length} jurnal`,
        reason: 'Aktivasi ulang data backup oleh Super Admin (menimpa data aktif)',
        result: 'Berhasil',
        isFlagged: true,
        flagLabel: 'Restore Backup',
      })
    );

    return {
      ok: true,
      message: `Data backup "${sourceLabel}" berhasil dipulihkan dan menimpa data aktif.`,
    };
  } catch (error) {
    console.error('restoreSessionBackupDb failed:', error);
    throw new Error('Gagal memulihkan backup data.', { cause: error });
  }
}

export async function setActiveArchiveViewDb(
  actor: User,
  archiveId: string | null
): Promise<MutationResult> {
  try {
    if (actor.role !== 'super_admin') {
      return {
        ok: false,
        message: 'Hanya Super Admin yang dapat mengaktifkan atau menutup Mode Pantau Arsip.',
      };
    }

    let archiveTitle = 'Sesi Aktif Live';
    if (archiveId) {
      const [arc] = await db
        .select()
        .from(sessionArchives)
        .where(eq(sessionArchives.id, archiveId))
        .limit(1);
      if (!arc) {
        return { ok: false, message: 'Arsip sesi yang dipilih tidak ditemukan.' };
      }
      archiveTitle = `${arc.title} (${arc.academicYear})`;
    }

    await db
      .update(systemSettings)
      .set({ activeArchiveId: archiveId || null })
      .where(eq(systemSettings.id, 'default'));

    await insertActivityLog(
      buildAuditEntry(actor, {
        action: archiveId
          ? `Aktifkan Mode Pantau Arsip (${archiveTitle})`
          : 'Kembali ke Sesi Aktif Live',
        module: 'Sistem',
        recordId: archiveId || 'live-session',
        beforeData: null,
        afterData: archiveId
          ? `Mode Pantau Read-Only: ${archiveTitle}`
          : 'Mode Operasi Aktif Normal',
        reason: 'Kontrol pemantauan arsip sesi oleh Super Admin',
        result: 'Berhasil',
      })
    );

    return {
      ok: true,
      message: archiveId
        ? `Mode Pantau Arsip (Read-Only) aktif untuk "${archiveTitle}". Semua pengubahan data dikunci sementara.`
        : 'Berhasil kembali ke sesi data aktif normal (Mode Edit aktif).',
    };
  } catch (error) {
    console.error('setActiveArchiveViewDb failed:', error);
    throw new Error('Gagal mengubah mode pantau arsip.', { cause: error });
  }
}
