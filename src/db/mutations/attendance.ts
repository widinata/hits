import { and, eq, inArray } from 'drizzle-orm';
import { getTodayIsoDate } from '../../data/seedData.ts';
import {
  addDaysIso,
  canTransitionWarningStatus,
  detectAutomaticWarnings,
  evaluateGpsCheckIn,
  evaluateGpsCheckOut,
  evaluateStudentJournalAndLockoutState,
  formatAttendanceInterestNote,
  formatSuperAdminValidatorName,
  MAX_ATTENDANCE_RADIUS_METERS,
  MAX_JOURNAL_UNLOCK_COUNT,
  normalizeEditableTaskRole,
  normalizeHHmmInput,
  sanitizeSelfieProofDataUrl,
} from '../../domain/rules.ts';
import type {
  AttendanceCorrection,
  AttendanceRecord,
  AttendanceStatus,
  AttendanceType,
  AttendanceValidation,
  DailyJournal,
  JournalReview,
  LeaveOrSickRequest,
  User,
  WarningItem,
  WarningPriority,
  WarningStatus,
} from '../../domain/types.ts';
import { db } from '../index.ts';
import {
  ensureSeededIfEmpty,
  insertActivityLog,
  loadScopedDatabaseState,
} from '../repository.ts';
import {
  attendanceCorrections,
  attendanceRecords,
  attendanceValidations,
  dailyJournals,
  journalReviews,
  leaveRequests,
  placements,
  practiceAdmins,
  practiceLocations,
  schedules,
  students,
  systemSettings,
  teachers,
  warnings,
} from '../schema.ts';
import {
  assertCanManageStudentRecord,
  buildAuditEntry,
  nowHHmm,
  nowIso,
  resolveActorStudent,
  type MutationResult,
} from './shared.ts';

export async function performGpsCheckInDb(
  actor: User,
  input: {
    studentId: string;
    lat?: number | null;
    lng?: number | null;
    accuracyMeters?: number | null;
    taskRole: string;
    qrCode?: string;
    attendanceType?: AttendanceType;
    externalTaskDetail?: string | null;
    photoProofName?: string | null;
    photoProofUrl?: string | null;
    isOfflineFallback?: boolean;
    gpsErrorFallback?: boolean;
    customTime?: string;
    isOfflineSync?: boolean;
    offlineRecordedDate?: string;
    offlineRecordedTime?: string;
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

    const attendanceType: AttendanceType =
      input.attendanceType === 'tugas_luar' ? 'tugas_luar' : 'praktek_ditempat';
    const cleanExternalDetail = (input.externalTaskDetail ?? '').trim();

    const stuCheck = await resolveActorStudent(actor, input.studentId);
    if (stuCheck === 'FORBIDDEN') {
      return { ok: false, message: 'Tidak diizinkan melakukan absensi untuk siswa lain.' };
    }
    if (!stuCheck) {
      return { ok: false, message: 'Data siswa tidak ditemukan.' };
    }

    const serverToday = getTodayIsoDate();
    const minOfflineDate = addDaysIso(serverToday, -3);
    const requestedOfflineDate = (input.offlineRecordedDate ?? '').trim();
    const useOfflineDate =
      Boolean(input.isOfflineSync) &&
      /^\d{4}-\d{2}-\d{2}$/.test(requestedOfflineDate) &&
      requestedOfflineDate >= minOfflineDate &&
      requestedOfflineDate <= serverToday;
    const today = useOfflineDate ? requestedOfflineDate : serverToday;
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

    // Check 5-day journal completion + mandatory closing journal on location transfer + max 3x unlock bypass
    const [stuAttRows, stuJournalRows, stuLeaveRows, allLocRows, stuScheduleRows, stuPlacementRows] = await Promise.all([
      db
        .select()
        .from(attendanceRecords)
        .where(eq(attendanceRecords.studentId, input.studentId)),
      db
        .select()
        .from(dailyJournals)
        .where(eq(dailyJournals.studentId, input.studentId)),
      db
        .select()
        .from(leaveRequests)
        .where(eq(leaveRequests.studentId, input.studentId)),
      db
        .select({ id: practiceLocations.id, name: practiceLocations.name })
        .from(practiceLocations),
      db
        .select()
        .from(schedules)
        .where(eq(schedules.studentId, input.studentId)),
      db
        .select({ id: placements.id, locationId: placements.locationId })
        .from(placements)
        .where(eq(placements.studentId, input.studentId)),
    ]);
    const stuJournalIds = stuJournalRows.map((j) => j.id);
    const stuReviewRows =
      stuJournalIds.length > 0
        ? await db
            .select()
            .from(journalReviews)
            .where(inArray(journalReviews.journalId, stuJournalIds))
        : [];
    const lockoutState = evaluateStudentJournalAndLockoutState({
      studentId: input.studentId,
      today,
      attendanceRecords: stuAttRows.map((a) => ({
        ...a,
        attendanceType: (a.attendanceType as AttendanceType) ?? 'praktek_ditempat',
        checkOutStatus: (a.checkOutStatus as AttendanceRecord['checkOutStatus']) ?? null,
        attendanceStatus: a.attendanceStatus as AttendanceStatus,
        validationStatus: a.validationStatus as AttendanceRecord['validationStatus'],
      })),
      dailyJournals: stuJournalRows.map((j) => ({
        ...j,
        periodStartDate: j.periodStartDate ?? j.date,
        periodEndDate: j.periodEndDate ?? undefined,
        status: j.status as DailyJournal['status'],
        studentRevisionNote: j.studentRevisionNote ?? undefined,
      })),
      journalReviews: stuReviewRows.map((r) => ({
        ...r,
        reviewerRole: r.reviewerRole as JournalReview['reviewerRole'],
        followUpInstruction: r.followUpInstruction ?? undefined,
        starNote: r.starNote ?? undefined,
        verdict: r.verdict as JournalReview['verdict'],
      })),
      leaveRequests: stuLeaveRows.map((l) => ({
        ...l,
        kind: l.kind as LeaveOrSickRequest['kind'],
        letterType: l.letterType as LeaveOrSickRequest['letterType'],
        status: l.status as LeaveOrSickRequest['status'],
      })),
      practiceSchedules: stuScheduleRows.map((s) => ({
        studentId: s.studentId,
        date: s.date,
        isHoliday: s.isHoliday,
        placementId: s.placementId,
      })),
      placements: stuPlacementRows,
      student: {
        journalUnlockCount: stuCheck.journalUnlockCount ?? 0,
        journalLockBypassDate: stuCheck.journalLockBypassDate ?? null,
        lastJournalUnlockBy: stuCheck.lastJournalUnlockBy ?? null,
      },
      currentLocationId: placement.locationId,
      practiceLocations: allLocRows,
    });
    if (lockoutState.attendanceLocked) {
      return {
        ok: false,
        message: `Akun absensi terkunci sementara (hanya pengisian jurnal yang dibuka): ${lockoutState.lockReasons.join(' ')}`,
      };
    }

    const [settingsRow] = await db
      .select()
      .from(systemSettings)
      .where(eq(systemSettings.id, 'default'))
      .limit(1);

    const adminRadiusMeters = Math.min(
      MAX_ATTENDANCE_RADIUS_METERS,
      Math.max(10, location.radiusMeters)
    );
    const requestedOfflineTime = (input.offlineRecordedTime ?? '').trim();
    const hasValidOfflineTime =
      Boolean(input.isOfflineSync) && /^\d{2}:\d{2}$/.test(requestedOfflineTime);
    const nowTime = hasValidOfflineTime
      ? requestedOfflineTime
      : input.customTime || nowHHmm();
    const hasShiftToday = Boolean(schedule ? !schedule.isHoliday : placement);
    const scheduledStart = schedule?.startTime ?? placement.checkInStart;
    const hasCoords =
      typeof input.lat === 'number' &&
      Number.isFinite(input.lat) &&
      typeof input.lng === 'number' &&
      Number.isFinite(input.lng);
    const selfieCheck = sanitizeSelfieProofDataUrl(input.photoProofUrl);
    if (!selfieCheck.valid) {
      return {
        ok: false,
        message: selfieCheck.error || 'Format foto selfie tidak valid.',
      };
    }
    const cleanPhotoProofName = (input.photoProofName ?? '').trim() || (selfieCheck.normalized ? `selfie-${today}.jpg` : null);
    const isOfflineMode = Boolean(input.isOfflineFallback) || Boolean(input.isOfflineSync);

    const evalRes = evaluateGpsCheckIn({
      studentLat: hasCoords ? input.lat : null,
      studentLng: hasCoords ? input.lng : null,
      locationLat: location.latitude,
      locationLng: location.longitude,
      radiusMeters: adminRadiusMeters,
      gpsAccuracyMeters: input.accuracyMeters ?? 10,
      maxGpsAccuracyMeters: settingsRow?.maxGpsAccuracyMeters ?? 80,
      scheduledStartTime: scheduledStart,
      checkInTime: nowTime,
      lateGraceMinutes: settingsRow?.lateGraceMinutes ?? 10,
      hasActiveSchedule: hasShiftToday,
      requireDynamicQr:
        attendanceType === 'praktek_ditempat' && (settingsRow?.requireDynamicQr ?? true),
      providedQrCode: input.qrCode,
      expectedQrCode: location.dynamicQrCode,
      attendanceType,
      externalTaskDetail: cleanExternalDetail,
      photoProofName: cleanPhotoProofName,
      photoProofUrl: selfieCheck.normalized,
      isOfflineFallback: isOfflineMode,
      gpsErrorFallback: Boolean(input.gpsErrorFallback),
    });

    if (!evalRes.allowed) {
      return {
        ok: false,
        message: evalRes.rejectionReason || 'Check-in ditolak oleh aturan sistem.',
      };
    }

    const recordId = `att-${Date.now()}`;
    const isQrMatched =
      attendanceType === 'praktek_ditempat' &&
      Boolean(input.qrCode) &&
      input.qrCode?.trim().toUpperCase() === location.dynamicQrCode.toUpperCase();

    await db.insert(attendanceRecords).values({
      id: recordId,
      studentId: input.studentId,
      placementId: placement.id,
      locationId: location.id,
      date: today,
      shiftName:
        attendanceType === 'tugas_luar'
          ? 'Tugas Luar (Tanpa Shift)'
          : schedule?.shiftName ?? placement.shiftName,
      taskRole: cleanTaskRole,
      attendanceType,
      externalTaskDetail:
        attendanceType === 'tugas_luar' ? cleanExternalDetail : null,
      checkInTime: nowTime,
      checkOutTime: null,
      checkOutStatus: null,
      overtimeConfirmed: false,
      overtimeMinutes: null,
      overtimeNote: null,
      checkInLat: hasCoords ? input.lat : null,
      checkInLng: hasCoords ? input.lng : null,
      checkInAccuracyMeters: hasCoords ? (input.accuracyMeters ?? 10) : null,
      distanceMeters: evalRes.distanceMeasured ? evalRes.distanceMeters : null,
      deviceInfo: isOfflineMode ? 'Web / Mobile Browser (Offline)' : 'Web / Mobile Browser',
      qrVerified: isQrMatched,
      photoProofName: cleanPhotoProofName,
      photoProofUrl: selfieCheck.normalized,
      attendanceStatus: evalRes.attendanceStatus,
      validationStatus: 'Menunggu validasi',
      incompleteWarning: false,
    });

    const distanceSummary = evalRes.distanceMeasured
      ? `${evalRes.distanceMeters}m dari titik pusat tempat praktik`
      : 'GPS tidak tersedia (alternatif offline/GPS error)';
    const selfieSummary = cleanPhotoProofName ? ` · Selfie: ${cleanPhotoProofName}` : '';

    await insertActivityLog(
      buildAuditEntry(actor, {
        action: attendanceType === 'tugas_luar' ? 'Check-in Tugas Luar' : 'Check-in GPS',
        module: 'Absensi',
        recordId,
        beforeData: null,
        afterData:
          attendanceType === 'tugas_luar'
            ? `Status: Tugas Luar · Peran: ${cleanTaskRole} · Jam: ${nowTime} · Jarak: ${distanceSummary} · Kegiatan: ${cleanExternalDetail}${selfieSummary}`
            : `Status: ${evalRes.attendanceStatus} · Peran Tugas: ${cleanTaskRole} · Jam: ${nowTime} · Jarak: ${evalRes.distanceMeters}m (batas ${adminRadiusMeters}m)`,
        reason:
          (attendanceType === 'tugas_luar'
            ? isOfflineMode || !evalRes.distanceMeasured
              ? 'Absensi Tugas Luar (alternatif GPS error/offline dengan foto selfie)'
              : 'Absensi Tugas Luar tanpa shift'
            : 'Absensi masuk sesuai jadwal praktik HITS') +
          (hasValidOfflineTime
            ? ` (Disinkronkan dari antrean offline, waktu perangkat ${nowTime})`
            : ''),
        result: 'Berhasil',
      })
    );

    return {
      ok: true,
      message:
        attendanceType === 'tugas_luar'
          ? `Absen Tugas Luar berhasil tercatat pukul ${nowTime} (${cleanTaskRole} · ${distanceSummary}${selfieSummary}). Menunggu validasi admin tempat praktik.`
          : `Absen masuk berhasil tercatat pukul ${nowTime} (${evalRes.attendanceStatus} · Tugas: ${cleanTaskRole}, jarak ${evalRes.distanceMeters}m/${adminRadiusMeters}m). Menunggu validasi admin tempat praktik.`,
    };
  } catch (error) {
    console.error('performGpsCheckInDb failed:', error);
    throw new Error('Gagal menyimpan check-in ke database.', { cause: error });
  }
}

export async function performCheckOutDb(
  actor: User,
  attendanceId: string,
  customTime?: string,
  options?: {
    confirmOvertime?: boolean;
    overtimeNote?: string;
    isOfflineSync?: boolean;
    offlineRecordedTime?: string;
  }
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
    const reqOfflineOut = (options?.offlineRecordedTime ?? '').trim();
    const usedOfflineOut =
      Boolean(options?.isOfflineSync) && /^\d{2}:\d{2}$/.test(reqOfflineOut);
    const outTime = usedOfflineOut ? reqOfflineOut : customTime || nowHHmm();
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
    const recType: AttendanceType =
      rec.attendanceType === 'tugas_luar' || rec.attendanceStatus === 'Tugas Luar'
        ? 'tugas_luar'
        : 'praktek_ditempat';

    const outEval = evaluateGpsCheckOut({
      checkOutTime: outTime,
      scheduledStartTime: schStart,
      scheduledEndTime: schEnd,
      attendanceType: recType,
      confirmOvertime: Boolean(options?.confirmOvertime),
    });

    if (!outEval.allowed) {
      return {
        ok: false,
        message: outEval.rejectionReason || outEval.note,
        requiresOvertimeConfirmation: outEval.requiresOvertimeConfirmation,
        overtimeMinutes: outEval.overtimeMinutes,
      };
    }

    const cleanOvertimeNote = options?.overtimeNote?.trim() || null;
    await db
      .update(attendanceRecords)
      .set({
        checkOutTime: outTime,
        checkOutStatus: outEval.checkOutStatus,
        overtimeConfirmed: Boolean(options?.confirmOvertime),
        overtimeMinutes: outEval.overtimeMinutes > 0 ? outEval.overtimeMinutes : null,
        overtimeNote: cleanOvertimeNote,
        incompleteWarning: false,
      })
      .where(eq(attendanceRecords.id, attendanceId));

    await insertActivityLog(
      buildAuditEntry(actor, {
        action: `Check-out Praktik (${outEval.verdict})`,
        module: 'Absensi',
        recordId: attendanceId,
        beforeData: `Check-in: ${rec.checkInTime} · Check-out: -`,
        afterData: `Check-in: ${rec.checkInTime} · Check-out: ${outTime} (${outEval.verdict}${
          cleanOvertimeNote ? ` · Catatan lembur: ${cleanOvertimeNote}` : ''
        })`,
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
    correctedTaskRole?: string;
    syncDivisionToPlacement?: boolean;
    interestNote?: string;
  }
): Promise<MutationResult> {
  if (actor.role !== 'admin_industri' && actor.role !== 'super_admin') {
    return {
      ok: false,
      message: 'Hanya Admin Tempat Praktik atau Super Admin yang dapat memvalidasi absensi.',
    };
  }
  try {
    const [att] = await db
      .select()
      .from(attendanceRecords)
      .where(eq(attendanceRecords.id, input.attendanceId))
      .limit(1);
    if (!att) return { ok: false, message: 'Data absensi tidak ditemukan.' };

    const effectiveTaskRole = normalizeEditableTaskRole(
      input.correctedTaskRole,
      att.taskRole
    );
    const taskRoleEdited = effectiveTaskRole !== att.taskRole;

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
        taskRole: effectiveTaskRole,
      })
      .where(eq(attendanceRecords.id, att.id));

    let syncedDivision = false;
    if (input.syncDivisionToPlacement && att.placementId) {
      await db
        .update(placements)
        .set({ assignedDivision: effectiveTaskRole })
        .where(eq(placements.id, att.placementId));
      syncedDivision = true;
    }

    const isSuperAdmin = actor.role === 'super_admin';
    const cleanInterestNote = (input.interestNote ?? '').trim();
    const storedNotes = isSuperAdmin && cleanInterestNote
      ? formatAttendanceInterestNote(input.notes.trim(), cleanInterestNote)
      : input.notes.trim();

    const valPayload = {
      id: valId,
      attendanceId: att.id,
      validatorId: padm?.id ?? (isSuperAdmin ? formatSuperAdminValidatorName(actor.name) : actor.id),
      checkInVerdict: input.checkInVerdict,
      checkOutVerdict: input.checkOutVerdict,
      finalAttendanceStatus: input.finalAttendanceStatus,
      activityAlignment: input.activityAlignment,
      scores: input.scores,
      notes: storedNotes,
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
        action: isSuperAdmin
          ? 'Validasi & Penilaian Industri oleh Super Admin'
          : taskRoleEdited
          ? 'Validasi & Koreksi Peran Tugas Industri'
          : 'Validasi & Penilaian Industri',
        module: 'Validasi',
        recordId: att.id,
        beforeData: `Status: ${att.attendanceStatus} (${att.validationStatus}) · Peran: ${att.taskRole}`,
        afterData: `Status: ${input.finalAttendanceStatus} (${nextValidationStatus}) · Peran: ${effectiveTaskRole}${
          syncedDivision ? ' (Divisi penempatan diperbarui)' : ''
        }${isSuperAdmin ? ` · Validator: ${formatSuperAdminValidatorName(actor.name)}` : ''}${
          cleanInterestNote ? ` · Kepentingan: ${cleanInterestNote}` : ''
        } · Skor rata-rata ${
          Math.round(
            ((input.scores.sikap +
              input.scores.disiplin +
              input.scores.keterampilan +
              input.scores.inisiatif) /
              4) *
              10
          ) / 10
        }/5`,
        reason: storedNotes || 'Validasi harian mentor tempat praktik',
        result: 'Berhasil',
        approvalId: valId,
        isFlagged: isSuperAdmin ? true : undefined,
        flagLabel: isSuperAdmin ? 'Validasi Super Admin' : undefined,
      })
    );

    const feedbackParts = ['Validasi absensi dan evaluasi berhasil disimpan'];
    if (taskRoleEdited) feedbackParts.push(`peran bertugas dikoreksi ke "${effectiveTaskRole}"`);
    if (syncedDivision) feedbackParts.push('divisi penempatan siswa ikut diperbarui');
    return { ok: true, message: `${feedbackParts.join(' · ')}.` };
  } catch (error) {
    console.error('validateAttendanceAndEvaluateDb failed:', error);
    throw new Error('Gagal menyimpan validasi absensi.', { cause: error });
  }
}

export async function validateAttendanceByTeacherDb(
  actor: User,
  input: {
    validationId: string;
    verdict: 'Valid' | 'Perlu Pembinaan' | 'Ditolak';
    notes?: string;
    interestNote?: string;
  }
): Promise<MutationResult> {
  if (actor.role !== 'guru' && actor.role !== 'super_admin') {
    return {
      ok: false,
      message: 'Hanya Guru Pembimbing atau Super Admin yang dapat melakukan validasi absensi tahap guru.',
    };
  }
  try {
    const [existingVal] = await db
      .select()
      .from(attendanceValidations)
      .where(eq(attendanceValidations.id, input.validationId))
      .limit(1);
    if (!existingVal) {
      return {
        ok: false,
        message:
          'Absensi harus divalidasi oleh Admin Tempat Praktik terlebih dahulu sebelum divalidasi oleh Guru Pembimbing.',
      };
    }

    const [att] = await db
      .select()
      .from(attendanceRecords)
      .where(eq(attendanceRecords.id, existingVal.attendanceId))
      .limit(1);
    if (!att) {
      return { ok: false, message: 'Data absensi induk tidak ditemukan.' };
    }

    const authCheck = await assertCanManageStudentRecord(actor, att.studentId, att.locationId);
    if (!authCheck.ok) return authCheck;

    const [tch] = await db
      .select()
      .from(teachers)
      .where(eq(teachers.userId, actor.id))
      .limit(1);

    const isSuperAdmin = actor.role === 'super_admin';
    const cleanNotes = (input.notes ?? '').trim();
    const cleanInterestNote = (input.interestNote ?? '').trim();
    const storedTeacherNotes = isSuperAdmin && cleanInterestNote
      ? formatAttendanceInterestNote(cleanNotes, cleanInterestNote)
      : cleanNotes;
    const storedTeacherValidatorName = isSuperAdmin
      ? formatSuperAdminValidatorName(tch?.name ?? actor.name)
      : tch?.name ?? actor.name;

    const verdict =
      input.verdict === 'Ditolak'
        ? 'Ditolak'
        : input.verdict === 'Perlu Pembinaan'
        ? 'Perlu Pembinaan'
        : 'Valid';

    await db
      .update(attendanceValidations)
      .set({
        teacherValidatorId: tch?.id ?? actor.id,
        teacherValidatorName: storedTeacherValidatorName,
        teacherVerdict: verdict,
        teacherNotes: storedTeacherNotes || null,
        teacherValidatedAt: nowIso(),
      })
      .where(eq(attendanceValidations.id, existingVal.id));

    const nextAttValStatus =
      verdict === 'Ditolak'
        ? 'Ditolak'
        : verdict === 'Perlu Pembinaan'
        ? 'Menunggu tindak lanjut guru'
        : att.validationStatus === 'Menunggu tindak lanjut guru'
        ? 'Valid'
        : att.validationStatus;

    if (nextAttValStatus !== att.validationStatus) {
      await db
        .update(attendanceRecords)
        .set({ validationStatus: nextAttValStatus })
        .where(eq(attendanceRecords.id, att.id));
    }

    await insertActivityLog(
      buildAuditEntry(actor, {
        action: isSuperAdmin
          ? `Validasi Absensi oleh Super Admin a.n. Guru (${verdict})`
          : `Validasi Absensi Guru (${verdict})`,
        module: 'Guru',
        recordId: att.id,
        beforeData: `Validasi Industri: ${existingVal.checkInVerdict} · Guru: ${existingVal.teacherVerdict ?? 'Belum'}`,
        afterData: `Validasi Guru: ${verdict} · Validator: ${storedTeacherValidatorName}${storedTeacherNotes ? ` · ${storedTeacherNotes}` : ''}`,
        reason: storedTeacherNotes || 'Pengesahan absensi oleh Guru Pembimbing pasca validasi industri',
        result: 'Berhasil',
        approvalId: existingVal.id,
        isFlagged: true,
        flagLabel: isSuperAdmin ? 'Validasi Super Admin' : 'Validasi Guru',
      })
    );

    return {
      ok: true,
      message: `Validasi Guru (${verdict}) berhasil disimpan untuk absensi tanggal ${att.date}.`,
    };
  } catch (error) {
    console.error('validateAttendanceByTeacherDb failed:', error);
    throw new Error('Gagal menyimpan validasi absensi oleh Guru.', { cause: error });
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

export async function unlockStudentJournalAttendanceDb(
  actor: User,
  input: { studentId: string; reason?: string }
): Promise<MutationResult> {
  if (!['admin_industri', 'guru', 'super_admin'].includes(actor.role)) {
    return {
      ok: false,
      message:
        'Hanya Admin Tempat Praktik, Guru Pembimbing, atau Super Admin yang dapat membuka kunci absensi siswa.',
    };
  }
  try {
    const authCheck = await assertCanManageStudentRecord(actor, input.studentId);
    if (!authCheck.ok) return authCheck;

    const [stu] = await db
      .select()
      .from(students)
      .where(eq(students.id, input.studentId))
      .limit(1);
    if (!stu) {
      return { ok: false, message: 'Data siswa tidak ditemukan.' };
    }

    const usedCount = Math.max(0, Math.round(Number(stu.journalUnlockCount ?? 0)));
    if (usedCount >= MAX_JOURNAL_UNLOCK_COUNT) {
      return {
        ok: false,
        message: `Batas pembukaan kunci absensi untuk ${stu.name} sudah habis (maksimal ${MAX_JOURNAL_UNLOCK_COUNT}x terpakai). Siswa wajib melengkapi dan memvalidasi jurnal terlebih dahulu.`,
      };
    }

    const today = getTodayIsoDate();
    if (stu.journalLockBypassDate && stu.journalLockBypassDate >= today && usedCount > 0) {
      return {
        ok: false,
        message: `Akses absensi ${stu.name} hari ini (${today}) sudah dibuka (${usedCount}/${MAX_JOURNAL_UNLOCK_COUNT}x).`,
      };
    }

    const nextCount = usedCount + 1;
    const roleLabel =
      actor.role === 'guru'
        ? 'Guru Pembimbing'
        : actor.role === 'admin_industri'
        ? 'Admin Tempat Praktik'
        : 'Super Admin';
    const unlockedByLabel = `${actor.name} (${roleLabel})`;

    await db
      .update(students)
      .set({
        journalUnlockCount: nextCount,
        journalLockBypassDate: today,
        lastJournalUnlockBy: unlockedByLabel,
      })
      .where(eq(students.id, stu.id));

    await insertActivityLog(
      buildAuditEntry(actor, {
        action: `Buka Kunci Absensi Jurnal (${nextCount}/${MAX_JOURNAL_UNLOCK_COUNT}x)`,
        module: 'Absensi',
        recordId: stu.id,
        beforeData: `Kuota terpakai: ${usedCount}/${MAX_JOURNAL_UNLOCK_COUNT} · Bypass tanggal: ${stu.journalLockBypassDate ?? '-'}`,
        afterData: `Kuota terpakai: ${nextCount}/${MAX_JOURNAL_UNLOCK_COUNT} · Dibuka untuk tanggal ${today} oleh ${unlockedByLabel}`,
        reason:
          input.reason?.trim() ||
          'Pembukaan sementara kunci absensi akibat keterlambatan jurnal/validasi',
        result: 'Berhasil',
        isFlagged: true,
        flagLabel: `Buka Kunci Absen (${nextCount}/${MAX_JOURNAL_UNLOCK_COUNT})`,
      })
    );

    const remaining = MAX_JOURNAL_UNLOCK_COUNT - nextCount;
    return {
      ok: true,
      count: remaining,
      message: `Kunci absensi ${stu.name} dibuka untuk hari ini (${today}). Pemakaian ke-${nextCount} dari maksimal ${MAX_JOURNAL_UNLOCK_COUNT}x (sisa ${remaining}x).`,
    };
  } catch (error) {
    console.error('unlockStudentJournalAttendanceDb failed:', error);
    throw new Error('Gagal membuka kunci absensi siswa.', { cause: error });
  }
}

export async function runAutoWarningScanDb(actor: User): Promise<MutationResult> {
  try {
    const fullState = await loadScopedDatabaseState({
      ...actor,
      role: 'super_admin',
    });
    const today = getTodayIsoDate();

    const approvedCorrectionAttIds = new Set(
      fullState.attendanceCorrections
        .filter((c) => c.status === 'Approved')
        .map((c) => c.attendanceId)
    );
    const missingCheckoutRows = fullState.attendanceRecords.filter(
      (a) =>
        a.date < today &&
        Boolean(a.checkInTime) &&
        !a.checkOutTime &&
        !approvedCorrectionAttIds.has(a.id) &&
        (a.attendanceStatus === 'Hadir' ||
          a.attendanceStatus === 'Terlambat' ||
          a.attendanceStatus === 'Tugas Luar')
    );

    if (missingCheckoutRows.length > 0) {
      const targetIds = missingCheckoutRows.map((a) => a.id);
      await db
        .update(attendanceRecords)
        .set({
          attendanceStatus: 'Alpa',
          incompleteWarning: true,
        })
        .where(inArray(attendanceRecords.id, targetIds));

      await insertActivityLog(
        buildAuditEntry(null, {
          action: `Otomatis Set Alpa Tanpa Absen Pulang (${targetIds.length} entri)`,
          module: 'Absensi',
          recordId: targetIds.slice(0, 5).join(','),
          beforeData: missingCheckoutRows
            .slice(0, 5)
            .map((a) => `${a.date} (${a.attendanceStatus})`)
            .join('; '),
          afterData: `${targetIds.length} entri diubah menjadi Alpa`,
          reason: 'Siswa tidak melakukan absen pulang hingga melewati batas hari (24:00)',
          result: 'Berhasil',
          isFlagged: true,
          flagLabel: 'Alpa Tidak Check-Out',
        })
      );
    }

    const updatedAttendance = fullState.attendanceRecords.map((a) =>
      missingCheckoutRows.some((m) => m.id === a.id)
        ? { ...a, attendanceStatus: 'Alpa' as AttendanceStatus, incompleteWarning: true }
        : a
    );

    const detected = detectAutomaticWarnings({
      students: fullState.students,
      placements: fullState.placements,
      schedules: fullState.schedules,
      attendance: updatedAttendance,
      journals: fullState.dailyJournals,
      validations: fullState.attendanceValidations,
      existingWarnings: fullState.warnings,
      settings: fullState.settings,
      referenceDate: today,
    });
    if (detected.length === 0 && missingCheckoutRows.length === 0) {
      return { ok: true, count: 0, message: 'Tidak ada peringatan baru yang terdeteksi.' };
    }

    const nowTs = nowIso();
    const created: WarningItem[] = detected.map((d, idx) => ({
      ...d,
      id: `wrn-auto-${Date.now()}-${idx}`,
      createdAt: nowTs,
      updatedAt: nowTs,
    }));

    if (created.length > 0) {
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
    }

    return {
      ok: true,
      count: created.length,
      message: `${created.length} peringatan otomatis baru ditambahkan${
        missingCheckoutRows.length > 0
          ? ` dan ${missingCheckoutRows.length} absen tanpa check-out ditetapkan sebagai Alpa`
          : ''
      }.`,
    };
  } catch (error) {
    console.error('runAutoWarningScanDb failed:', error);
    throw new Error('Gagal menjalankan pemindaian warning otomatis.', { cause: error });
  }
}

export async function executeDailyCronSweepDb(
  triggerSource: 'vercel-cron' | 'node-scheduler' | 'manual'
): Promise<MutationResult & { ranAtIso: string; triggerSource: string }> {
  await ensureSeededIfEmpty();
  const systemActor: User = {
    id: 'usr-super',
    name: `Penjadwalan Otomatis (${triggerSource})`,
    email: 'cron@smkhits.sch.id',
    phone: '-',
    passwordHash: '',
    role: 'super_admin',
    status: 'active',
    identityNumber: 'CRON-SYSTEM',
    otpVerified: true,
    createdAt: getTodayIsoDate(),
  };
  const res = await runAutoWarningScanDb(systemActor);
  const ranAtIso = nowIso();
  return {
    ...res,
    ranAtIso,
    triggerSource,
  };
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

export async function manageAttendanceAndValidationDb(
  actor: User,
  input: {
    attendanceId?: string | null;
    studentId: string;
    date: string;
    shiftName?: string;
    taskRole?: string;
    checkInTime?: string | null;
    checkOutTime?: string | null;
    attendanceStatus: AttendanceStatus;
    validationStatus?: AttendanceRecord['validationStatus'];
    notes?: string;
    adminVerdict?: 'Valid' | 'Perlu Klarifikasi' | 'Tidak Valid';
    adminCheckOutVerdict?: 'Valid' | 'Tidak Valid' | 'Belum';
    adminNotes?: string;
    teacherVerdict?: 'Valid' | 'Perlu Pembinaan' | 'Ditolak';
    teacherNotes?: string;
    scores?: AttendanceValidation['scores'];
    applyAdminValidation?: boolean;
    applyTeacherValidation?: boolean;
  }
): Promise<MutationResult> {
  try {
    if (!['admin_industri', 'guru', 'super_admin'].includes(actor.role)) {
      return {
        ok: false,
        message: 'Hanya Admin Tempat Praktik, Guru Pembimbing, atau Super Admin yang dapat mengelola absensi.',
      };
    }

    const cleanDate = String(input.date ?? '').trim();
    if (!input.studentId || !/^\d{4}-\d{2}-\d{2}$/.test(cleanDate)) {
      return { ok: false, message: 'Siswa dan tanggal absensi (YYYY-MM-DD) wajib valid.' };
    }

    const [stu] = await db
      .select()
      .from(students)
      .where(eq(students.id, input.studentId))
      .limit(1);
    if (!stu) return { ok: false, message: 'Data siswa tidak ditemukan.' };

    const stuPlacements = await db
      .select()
      .from(placements)
      .where(eq(placements.studentId, input.studentId));
    const activePlacement =
      stuPlacements.find((p) => p.status === 'Aktif') ??
      stuPlacements.find((p) => p.status === 'Menunggu Validasi Admin') ??
      stuPlacements[0];

    let existingAtt: typeof attendanceRecords.$inferSelect | undefined;
    if (input.attendanceId) {
      const rows = await db
        .select()
        .from(attendanceRecords)
        .where(eq(attendanceRecords.id, input.attendanceId))
        .limit(1);
      existingAtt = rows[0];
    }
    if (!existingAtt) {
      const rows = await db
        .select()
        .from(attendanceRecords)
        .where(
          and(
            eq(attendanceRecords.studentId, input.studentId),
            eq(attendanceRecords.date, cleanDate)
          )
        )
        .limit(1);
      existingAtt = rows[0];
    }

    const targetLocationId = existingAtt?.locationId ?? activePlacement?.locationId;
    const authCheck = await assertCanManageStudentRecord(actor, input.studentId, targetLocationId);
    if (!authCheck.ok) return authCheck;

    if (!existingAtt && !activePlacement) {
      return {
        ok: false,
        message: 'Siswa belum memiliki penempatan praktik untuk membuat catatan absensi baru.',
      };
    }

    const [schedule] = await db
      .select()
      .from(schedules)
      .where(and(eq(schedules.studentId, input.studentId), eq(schedules.date, cleanDate)))
      .limit(1);

    const normTime = (raw: string | null | undefined): string | null => {
      if (raw === null || raw === undefined) return null;
      const trimmed = String(raw).trim();
      if (!trimmed) return null;
      const normalized = normalizeHHmmInput(trimmed);
      return /^\d{2}:\d{2}$/.test(normalized) ? normalized : null;
    };

    const nextCheckIn =
      input.checkInTime !== undefined
        ? normTime(input.checkInTime)
        : existingAtt?.checkInTime ?? null;
    const nextCheckOut =
      input.checkOutTime !== undefined
        ? normTime(input.checkOutTime)
        : existingAtt?.checkOutTime ?? null;

    if (
      input.checkInTime &&
      String(input.checkInTime).trim() !== '' &&
      nextCheckIn === null
    ) {
      return { ok: false, message: 'Format jam masuk tidak valid (gunakan HH:mm).' };
    }
    if (
      input.checkOutTime &&
      String(input.checkOutTime).trim() !== '' &&
      nextCheckOut === null
    ) {
      return { ok: false, message: 'Format jam pulang tidak valid (gunakan HH:mm).' };
    }

    const nextShiftName =
      String(input.shiftName ?? '').trim() ||
      existingAtt?.shiftName ||
      schedule?.shiftName ||
      activePlacement?.shiftName ||
      'Shift Praktik';
    const nextTaskRole =
      String(input.taskRole ?? '').trim() ||
      existingAtt?.taskRole ||
      schedule?.taskRole ||
      activePlacement?.assignedDivision ||
      'Operasional Hospitality';
    const nextNotes = String(input.notes ?? '').trim();
    const nextAttendanceStatus = input.attendanceStatus;

    let nextValidationStatus: AttendanceRecord['validationStatus'] =
      input.validationStatus ??
      (existingAtt?.validationStatus as AttendanceRecord['validationStatus'] | undefined) ??
      'Menunggu validasi';

    const canAdminValidate =
      Boolean(input.applyAdminValidation) &&
      (actor.role === 'admin_industri' || actor.role === 'super_admin');
    const canTeacherValidate =
      Boolean(input.applyTeacherValidation) &&
      (actor.role === 'guru' || actor.role === 'super_admin');

    if (canAdminValidate && input.adminVerdict) {
      nextValidationStatus =
        input.adminVerdict === 'Tidak Valid'
          ? 'Ditolak'
          : input.adminVerdict === 'Perlu Klarifikasi'
          ? 'Menunggu tindak lanjut guru'
          : 'Valid';
    }
    if (canTeacherValidate && input.teacherVerdict) {
      if (input.teacherVerdict === 'Ditolak') {
        nextValidationStatus = 'Ditolak';
      } else if (input.teacherVerdict === 'Perlu Pembinaan') {
        nextValidationStatus = 'Menunggu tindak lanjut guru';
      } else if (
        nextValidationStatus === 'Menunggu validasi' ||
        nextValidationStatus === 'Menunggu tindak lanjut guru'
      ) {
        nextValidationStatus = 'Valid';
      }
    }

    const attId = existingAtt?.id ?? `att-${input.studentId}-${cleanDate}-${Math.floor(Math.random() * 1000)}`;
    const isExternalTask = nextAttendanceStatus === 'Tugas Luar';

    if (existingAtt) {
      await db
        .update(attendanceRecords)
        .set({
          shiftName: nextShiftName,
          taskRole: nextTaskRole,
          checkInTime: nextCheckIn,
          checkOutTime: nextCheckOut,
          attendanceStatus: nextAttendanceStatus,
          validationStatus: nextValidationStatus,
          overtimeNote: nextNotes || existingAtt.overtimeNote,
        })
        .where(eq(attendanceRecords.id, existingAtt.id));
    } else {
      await db.insert(attendanceRecords).values({
        id: attId,
        studentId: input.studentId,
        placementId: activePlacement!.id,
        locationId: activePlacement!.locationId,
        date: cleanDate,
        shiftName: nextShiftName,
        taskRole: nextTaskRole,
        attendanceType: isExternalTask ? 'tugas_luar' : 'praktek_ditempat',
        externalTaskDetail: isExternalTask && nextNotes ? nextNotes : null,
        checkInTime: nextCheckIn,
        checkOutTime: nextCheckOut,
        checkOutStatus: nextCheckOut
          ? isExternalTask
            ? 'Tugas Luar'
            : 'Tepat Waktu'
          : null,
        overtimeConfirmed: false,
        overtimeMinutes: null,
        overtimeNote: nextNotes || null,
        checkInLat: null,
        checkInLng: null,
        checkInAccuracyMeters: null,
        distanceMeters: null,
        deviceInfo: `Input Manual (${actor.role})`,
        qrVerified: false,
        photoProofName: null,
        attendanceStatus: nextAttendanceStatus,
        validationStatus: nextValidationStatus,
        incompleteWarning: false,
      });
    }

    if (canAdminValidate || canTeacherValidate) {
      const [existingVal] = await db
        .select()
        .from(attendanceValidations)
        .where(eq(attendanceValidations.attendanceId, attId))
        .limit(1);

      const [padm] =
        actor.role === 'admin_industri'
          ? await db
              .select()
              .from(practiceAdmins)
              .where(eq(practiceAdmins.userId, actor.id))
              .limit(1)
          : [];
      const [tch] =
        actor.role === 'guru'
          ? await db
              .select()
              .from(teachers)
              .where(eq(teachers.userId, actor.id))
              .limit(1)
          : [];

      const safeScores = input.scores ?? existingVal?.scores ?? {
        sikap: 4,
        disiplin: 4,
        keterampilan: 4,
        inisiatif: 4,
      };
      const cleanAdminNotes = (input.adminNotes ?? nextNotes ?? existingVal?.notes ?? '').trim();
      const cleanTeacherNotes = (
        input.teacherNotes ??
        nextNotes ??
        existingVal?.teacherNotes ??
        ''
      ).trim();

      const nextValPayload: typeof attendanceValidations.$inferInsert = {
        id: existingVal?.id ?? `val-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        attendanceId: attId,
        validatorId: canAdminValidate
          ? padm?.id ?? actor.id
          : existingVal?.validatorId ?? 'pending-admin',
        checkInVerdict: canAdminValidate
          ? input.adminVerdict ?? (existingVal?.checkInVerdict as 'Valid') ?? 'Valid'
          : (existingVal?.checkInVerdict as 'Valid') ?? 'Valid',
        checkOutVerdict: canAdminValidate
          ? input.adminCheckOutVerdict ?? (nextCheckOut ? 'Valid' : 'Belum')
          : existingVal?.checkOutVerdict ?? (nextCheckOut ? 'Valid' : 'Belum'),
        finalAttendanceStatus: nextAttendanceStatus,
        activityAlignment: existingVal?.activityAlignment ?? 'Sesuai',
        scores: safeScores,
        notes: canAdminValidate ? cleanAdminNotes : existingVal?.notes ?? cleanAdminNotes,
        followUpFlag:
          input.adminVerdict === 'Tidak Valid' || input.teacherVerdict === 'Ditolak'
            ? 'Perlu perhatian'
            : input.adminVerdict === 'Perlu Klarifikasi' ||
              input.teacherVerdict === 'Perlu Pembinaan'
            ? 'Perlu bimbingan'
            : 'Aman',
        validatedAt: canAdminValidate ? nowIso() : existingVal?.validatedAt ?? nowIso(),
        teacherValidatorId: canTeacherValidate
          ? tch?.id ?? actor.id
          : existingVal?.teacherValidatorId ?? null,
        teacherValidatorName: canTeacherValidate
          ? tch?.name ?? actor.name
          : existingVal?.teacherValidatorName ?? null,
        teacherVerdict: canTeacherValidate
          ? input.teacherVerdict ?? (existingVal?.teacherVerdict as 'Valid') ?? 'Valid'
          : existingVal?.teacherVerdict ?? null,
        teacherNotes: canTeacherValidate
          ? cleanTeacherNotes || null
          : existingVal?.teacherNotes ?? null,
        teacherValidatedAt: canTeacherValidate
          ? nowIso()
          : existingVal?.teacherValidatedAt ?? null,
      };

      if (existingVal) {
        await db
          .update(attendanceValidations)
          .set(nextValPayload)
          .where(eq(attendanceValidations.id, existingVal.id));
      } else {
        await db.insert(attendanceValidations).values(nextValPayload);
      }
    }

    await insertActivityLog(
      buildAuditEntry(actor, {
        action: existingAtt
          ? `Edit & Validasi Absensi (${stu.name})`
          : `Input & Validasi Absensi (${stu.name})`,
        module: 'Absensi',
        recordId: attId,
        beforeData: existingAtt
          ? `${existingAtt.date} · ${existingAtt.checkInTime ?? '-'}–${existingAtt.checkOutTime ?? '-'} · ${existingAtt.attendanceStatus} (${existingAtt.validationStatus})`
          : `Belum ada catatan absen pada ${cleanDate}`,
        afterData: `${cleanDate} · ${nextCheckIn ?? '-'}–${nextCheckOut ?? '-'} · ${nextAttendanceStatus} (${nextValidationStatus})${
          canAdminValidate ? ` · Admin:${input.adminVerdict ?? 'Valid'}` : ''
        }${canTeacherValidate ? ` · Guru:${input.teacherVerdict ?? 'Valid'}` : ''}`,
        reason: nextNotes || input.adminNotes || input.teacherNotes || 'Pengelolaan absensi dari Matriks Shift & Kehadiran',
        result: 'Berhasil',
        isFlagged: true,
        flagLabel: 'Edit & Validasi Matriks',
      })
    );

    return {
      ok: true,
      message: `Data absensi ${stu.name} tanggal ${cleanDate} (${nextAttendanceStatus} · ${nextValidationStatus}) berhasil disimpan.`,
    };
  } catch (error) {
    console.error('manageAttendanceAndValidationDb failed:', error);
    throw new Error('Gagal menyimpan data absensi & validasi.', { cause: error });
  }
}


