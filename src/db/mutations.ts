import { and, eq } from 'drizzle-orm';
import { addDaysIso, getTodayIsoDate } from '../data/seedData.ts';
import {
  canTransitionWarningStatus,
  detectAutomaticWarnings,
  evaluateGpsCheckIn,
  evaluateGpsCheckOut,
  evaluateLeaveOrSickRequest,
  sanitizeExternalHttpUrl,
  swapScheduleShifts,
  validateAvatarImageUrl,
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
import { hashPassword } from '../lib/security.ts';
import { db } from './index.ts';
import { insertActivityLog, loadScopedDatabaseState } from './repository.ts';
import {
  attendanceCorrections,
  attendanceRecords,
  attendanceValidations,
  dailyJournals,
  journalReviews,
  leaveRequests,
  locationShifts,
  placements,
  practiceAdmins,
  practiceLocations,
  schedules,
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
      .set({ passwordHash: hashPassword('demo123') })
      .where(eq(users.id, userId));

    await insertActivityLog(
      buildAuditEntry(actor, {
        action: 'Reset Kata Sandi Pengguna',
        module: 'Pengguna',
        recordId: userId,
        beforeData: '***',
        afterData: 'Reset ke kata sandi standar sementara',
        reason: 'Permintaan pemulihan akses akun',
        result: 'Berhasil',
      })
    );

    return {
      ok: true,
      message: `Kata sandi ${target.name} direset ke sandi sementara (demo123).`,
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
    const defaultPass = (input.defaultPassword ?? '').trim() || 'demo123';

    if (cleanName.length < 3) {
      return { ok: false, message: 'Nama lengkap minimal 3 karakter.' };
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return { ok: false, message: 'Format alamat email tidak valid.' };
    }
    if (cleanId.length < 4) {
      return { ok: false, message: 'NIS / NIP / ID Mentor minimal 4 karakter.' };
    }
    if (defaultPass.length < 6) {
      return { ok: false, message: 'Kata sandi default minimal 6 karakter.' };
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
    if (!input.name.trim() || !input.address.trim()) {
      return { ok: false, message: 'Nama dan alamat tempat praktik wajib diisi.' };
    }
    const locId = input.id || `loc-${Date.now()}`;
    const [existing] = await db
      .select()
      .from(practiceLocations)
      .where(eq(practiceLocations.id, locId))
      .limit(1);

    const payload = {
      id: locId,
      name: input.name.trim(),
      industrySector: input.industrySector.trim() || 'Industri Mitra',
      address: input.address.trim(),
      latitude: input.latitude,
      longitude: input.longitude,
      radiusMeters: Math.max(30, input.radiusMeters),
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
    }

    await insertActivityLog(
      buildAuditEntry(actor, {
        action: existing ? 'Perbarui Lokasi Praktik' : 'Tambah Lokasi Praktik',
        module: 'Penempatan',
        recordId: locId,
        beforeData: existing ? `${existing.name} (${existing.radiusMeters}m)` : null,
        afterData: `${payload.name} (${payload.radiusMeters}m)`,
        reason: 'Pengelolaan data mitra tempat praktik',
        result: 'Berhasil',
      })
    );

    return { ok: true, message: `Lokasi ${payload.name} berhasil disimpan.` };
  } catch (error) {
    console.error('savePracticeLocationDb failed:', error);
    throw new Error('Gagal menyimpan lokasi praktik.', { cause: error });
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
    radiusMeters: number;
    status: PlacementStatus;
    reason: string;
  }
): Promise<MutationResult> {
  try {
    if (!['super_admin', 'admin_industri', 'guru'].includes(actor.role)) {
      return { ok: false, message: 'Tidak memiliki izin mengubah data praktik siswa.' };
    }

    let existing: typeof placements.$inferSelect | undefined;
    if (input.id) {
      const rows = await db
        .select()
        .from(placements)
        .where(eq(placements.id, input.id))
        .limit(1);
      existing = rows[0];
    } else {
      const rows = await db
        .select()
        .from(placements)
        .where(and(eq(placements.studentId, input.studentId), eq(placements.status, 'Aktif')))
        .limit(1);
      existing = rows[0];
    }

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

    const plcId = input.id || existing?.id || `plc-${Date.now()}`;

    const [stu] = await db
      .select()
      .from(students)
      .where(eq(students.id, input.studentId))
      .limit(1);
    const allLocs = await db.select().from(practiceLocations);
    const allAdmins = await db.select().from(practiceAdmins);

    const prevLocName =
      allLocs.find((l) => l.id === existing?.locationId)?.name ?? existing?.locationId;
    const nextLoc = allLocs.find((l) => l.id === input.locationId);
    const nextLocName = nextLoc?.name ?? input.locationId;

    // Resolve appropriate admin for target location if admin changed or missing
    const matchedAdmin = allAdmins.find(
      (a) => a.id === input.practiceAdminId && a.locationId === input.locationId
    );
    const resolvedAdminId =
      matchedAdmin?.id ??
      allAdmins.find((a) => a.locationId === input.locationId)?.id ??
      input.practiceAdminId;

    const payload = {
      id: plcId,
      studentId: input.studentId,
      locationId: input.locationId,
      practiceAdminId: resolvedAdminId,
      teacherId: input.teacherId || stu?.teacherId || 'tch-1',
      startDate: input.startDate || existing?.startDate || getTodayIsoDate(),
      endDate: input.endDate || existing?.endDate || addDaysIso(getTodayIsoDate(), 60),
      practiceDays: [1, 2, 3, 4, 5, 6, 7],
      shiftName: input.shiftName,
      checkInStart: input.checkInStart,
      checkOutEnd: input.checkOutEnd,
      radiusMeters: nextLoc?.radiusMeters ?? input.radiusMeters,
      status: input.status,
    };

    if (existing) {
      await db.update(placements).set(payload).where(eq(placements.id, plcId));
    } else {
      await db.insert(placements).values(payload);
    }

    const today = getTodayIsoDate();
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
        })
        .where(eq(schedules.id, todaySch.id));
    } else {
      await db.insert(schedules).values({
        id: `sch-${input.studentId}-${Date.now()}`,
        placementId: plcId,
        studentId: input.studentId,
        date: today,
        shiftName: input.shiftName,
        startTime: input.checkInStart,
        endTime: input.checkOutEnd,
        taskRole: null,
        isHoliday: false,
      });
    }

    const locationChanged = Boolean(existing && existing.locationId !== input.locationId);
    const shiftChanged = Boolean(
      existing &&
        (existing.shiftName !== input.shiftName ||
          existing.checkInStart !== input.checkInStart ||
          existing.checkOutEnd !== input.checkOutEnd)
    );
    const flagLabel = locationChanged && shiftChanged
      ? 'Perubahan Tempat Praktik & Shift'
      : locationChanged
      ? 'Perubahan Tempat Praktik'
      : shiftChanged
      ? 'Perubahan Shift Praktik'
      : 'Penempatan Praktik Baru';

    await insertActivityLog(
      buildAuditEntry(actor, {
        action: existing
          ? `Ubah Data Praktik Siswa (${stu?.name ?? input.studentId})`
          : `Terbitkan Penempatan Baru (${stu?.name ?? input.studentId})`,
        module: 'Penempatan',
        recordId: plcId,
        beforeData: existing
          ? `${stu?.name ?? input.studentId} · Lokasi: ${prevLocName} · Shift: ${existing.shiftName} (${existing.checkInStart}-${existing.checkOutEnd})`
          : null,
        afterData: `${stu?.name ?? input.studentId} · Lokasi: ${nextLocName} · Shift: ${input.shiftName} (${input.checkInStart}-${input.checkOutEnd})`,
        reason: input.reason.trim() || 'Pengaturan penempatan & shift praktik siswa HITS',
        result: 'Berhasil',
        isFlagged: true,
        flagLabel,
      })
    );

    return {
      ok: true,
      message: `Data praktik ${stu?.name ?? 'siswa'} berhasil diperbarui dan dicatat pada histori bertanda.`,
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

    if (actor.role === 'admin_industri') {
      const [padm] = await db
        .select()
        .from(practiceAdmins)
        .where(eq(practiceAdmins.userId, actor.id))
        .limit(1);
      if (padm) {
        const ownPlacements = await db
          .select()
          .from(placements)
          .where(eq(placements.locationId, padm.locationId));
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

