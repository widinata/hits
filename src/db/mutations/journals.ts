import { and, eq, inArray } from 'drizzle-orm';
import { addDaysIso, getTodayIsoDate } from '../../data/seedData.ts';
import {
  buildNamedSupervisorReminder,
  canStudentEditJournal,
  evaluateStudentCvCompleteness,
  evaluateStudentJournalAndLockoutState,
  formatSuperAdminInterestNote,
  formatSuperAdminValidatorName,
  hasAdminValidatedJournal,
  sanitizeExternalHttpUrl,
} from '../../domain/rules.ts';
import type {
  AttendanceRecord,
  DailyJournal,
  JournalReview,
  LeaveOrSickRequest,
  User,
} from '../../domain/types.ts';
import { db } from '../index.ts';
import { insertActivityLog } from '../repository.ts';
import {
  attendanceRecords,
  dailyJournals,
  journalReviews,
  leaveRequests,
  placements,
  practiceLocations,
  schedules,
} from '../schema.ts';
import {
  assertCanManageStudentRecord,
  buildAuditEntry,
  nowIso,
  resolveActorStudent,
  resolveStudentSupervisorsForReminder,
  type MutationResult,
} from './shared.ts';

export async function saveDailyJournalDb(
  actor: User,
  input: {
    id?: string;
    studentId: string;
    date: string;
    periodStartDate?: string;
    periodEndDate?: string;
    startTime?: string;
    endTime?: string;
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
    if (!stuCheck) {
      return { ok: false, message: 'Data siswa tidak ditemukan.' };
    }
    if (actor.role === 'siswa') {
      const cvStatus = evaluateStudentCvCompleteness(stuCheck, actor);
      if (!cvStatus.complete) {
        const missingLabels = cvStatus.missingFields.map((f) => f.label).join(', ');
        return {
          ok: false,
          message: `Akses jurnal diblokir hingga Foto Profil dan seluruh identitas wajib dilengkapi (${cvStatus.filledCount}/${cvStatus.totalRequired}). Belum diisi: ${missingLabels}.`,
        };
      }
    }

    const [placement] = await db
      .select()
      .from(placements)
      .where(and(eq(placements.studentId, input.studentId), eq(placements.status, 'Aktif')))
      .limit(1);
    if (!placement) return { ok: false, message: 'Penempatan aktif tidak ditemukan.' };

    const periodStartDate = (input.periodStartDate || input.date || getTodayIsoDate()).trim();
    const periodEndDate = (input.periodEndDate || addDaysIso(periodStartDate, 4)).trim();

    const [matchingAtt] = await db
      .select()
      .from(attendanceRecords)
      .where(
        and(
          eq(attendanceRecords.studentId, input.studentId),
          eq(attendanceRecords.date, periodStartDate)
        )
      )
      .limit(1);

    const attendanceMismatch = matchingAtt
      ? matchingAtt.validationStatus !== 'Valid' || Boolean(matchingAtt.incompleteWarning)
      : false;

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
    let targetPlacementId = existing?.placementId ?? placement.id;
    let targetLocationId = existing?.locationId ?? placement.locationId;
    let targetShiftName = existing?.shiftName ?? placement.shiftName;

    if (!existing && actor.role === 'siswa') {
      // Jurnal dapat diisi setelah 5x praktik / hari ke-5 praktik; jika pindah lokasi, wajib isi jurnal lokasi lama dulu.
      const [stuAttRows, stuJournalRows, stuLeaveRows, allLocRows, stuPlacements, stuScheduleRows] = await Promise.all([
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
        db.select({ id: practiceLocations.id, name: practiceLocations.name }).from(practiceLocations),
        db.select().from(placements).where(eq(placements.studentId, input.studentId)),
        db.select().from(schedules).where(eq(schedules.studentId, input.studentId)),
      ]);
      const stuJournalIds = stuJournalRows.map((j) => j.id);
      const stuReviewRows =
        stuJournalIds.length > 0
          ? await db
              .select()
              .from(journalReviews)
              .where(inArray(journalReviews.journalId, stuJournalIds))
          : [];
      const cycleState = evaluateStudentJournalAndLockoutState({
        studentId: input.studentId,
        today: getTodayIsoDate(),
        attendanceRecords: stuAttRows.map((a) => ({
          ...a,
          attendanceType:
            (a.attendanceType as AttendanceRecord['attendanceType']) ?? 'praktek_ditempat',
          checkOutStatus: (a.checkOutStatus as AttendanceRecord['checkOutStatus']) ?? null,
          attendanceStatus: a.attendanceStatus as AttendanceRecord['attendanceStatus'],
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
        placements: stuPlacements.map((p) => ({
          id: p.id,
          locationId: p.locationId,
        })),
        student: {
          journalUnlockCount: stuCheck.journalUnlockCount ?? 0,
          journalLockBypassDate: stuCheck.journalLockBypassDate ?? null,
          lastJournalUnlockBy: stuCheck.lastJournalUnlockBy ?? null,
        },
        currentLocationId: placement.locationId,
        practiceLocations: allLocRows,
      });
      if (!cycleState.canCreateNewJournal) {
        return {
          ok: false,
          message:
            cycleState.practiceDaysCount === 0
              ? 'Jurnal dapat diisi 5 hari setelah absensi pertama kali (libur tidak dihitung).'
              : `Jurnal diisi setiap 5 hari sejak absensi pertama kali (termasuk izin, sakit, alpa, tugas luar; dikecualikan jadwal libur). Saat ini tercatat ${cycleState.practiceDaysCount} hari — butuh ${cycleState.daysUntilNextCycle} hari lagi.`,
        };
      }
      if (cycleState.previousLocationJournalPending && cycleState.previousLocationId) {
        targetLocationId = cycleState.previousLocationId;
        const prevPlc = stuPlacements.find((p) => p.locationId === cycleState.previousLocationId);
        if (prevPlc) {
          targetPlacementId = prevPlc.id;
          targetShiftName = prevPlc.shiftName;
        }
      }
    }
    const nextStatus = input.submit ? 'Submitted' : 'Draft';

    const payload = {
      id: journalId,
      studentId: input.studentId,
      placementId: targetPlacementId,
      locationId: targetLocationId,
      date: periodStartDate,
      periodStartDate,
      periodEndDate,
      shiftName: targetShiftName,
      startTime: '-',
      endTime: '5 Hari',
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
        action: existing
          ? input.submit
            ? 'Revisi & Kirim Jurnal 5 Hari'
            : 'Perbarui Draft Jurnal 5 Hari'
          : input.submit
          ? 'Kirim Jurnal Periode 5 Hari'
          : 'Simpan Draft Jurnal 5 Hari',
        module: 'Jurnal',
        recordId: journalId,
        beforeData: existing
          ? `${existing.date} · ${existing.competency} (${existing.status})`
          : null,
        afterData: `${periodStartDate} s.d. ${periodEndDate} · ${input.competency.trim()} (${nextStatus})${urlCheck.normalized ? ' · Link Bukti' : ''}`,
        reason: input.revisionNote || 'Dokumentasi kegiatan praktik periode 5 hari',
        result: 'Berhasil',
        isFlagged: Boolean(existing),
        flagLabel: existing ? 'Revisi Jurnal' : undefined,
      })
    );

    if (input.submit) {
      const sup = await resolveStudentSupervisorsForReminder(input.studentId, placement);
      const contactReminder = buildNamedSupervisorReminder({
        actionLabel: `mengirim jurnal periode 5 hari (${periodStartDate} s.d. ${periodEndDate})`,
        studentName: sup.studentName,
        adminName: sup.adminName,
        teacherName: sup.teacherName,
      });
      return {
        ok: true,
        contactReminder,
        message: `Jurnal periode ${periodStartDate} s.d. ${periodEndDate} berhasil dikirim. ${contactReminder.message}`,
      };
    }

    return {
      ok: true,
      message: `Draft jurnal periode ${periodStartDate} s.d. ${periodEndDate} berhasil disimpan.`,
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
    validateAsRole?: 'admin_industri' | 'guru';
    interestNote?: string;
  }
): Promise<MutationResult> {
  try {
    if (!input.comment.trim()) {
      return { ok: false, message: 'Komentar review wajib diisi.' };
    }

    const isSuperAdmin = actor.role === 'super_admin';
    const cleanInterestNote = (input.interestNote ?? '').trim();
    if (isSuperAdmin && cleanInterestNote.length < 5) {
      return {
        ok: false,
        message: 'Catatan kepentingan Super Admin wajib diisi minimal 5 karakter agar tercatat di status cetak/rekap jurnal.',
      };
    }

    const [journal] = await db
      .select()
      .from(dailyJournals)
      .where(eq(dailyJournals.id, input.journalId))
      .limit(1);
    if (!journal) return { ok: false, message: 'Jurnal tidak ditemukan.' };

    const authCheck = await assertCanManageStudentRecord(
      actor,
      journal.studentId,
      journal.locationId
    );
    if (!authCheck.ok) return authCheck;

    const existingReviews = await db
      .select()
      .from(journalReviews)
      .where(eq(journalReviews.journalId, journal.id));

    const effectiveRole: 'admin_industri' | 'guru' = isSuperAdmin
      ? input.validateAsRole === 'admin_industri'
        ? 'admin_industri'
        : 'guru'
      : actor.role === 'guru'
      ? 'guru'
      : 'admin_industri';

    const alreadyAdminValidated = hasAdminValidatedJournal(
      {
        ...journal,
        status: journal.status as DailyJournal['status'],
        studentRevisionNote: journal.studentRevisionNote ?? undefined,
      },
      existingReviews.map((r) => ({
        ...r,
        reviewerRole: r.reviewerRole as JournalReview['reviewerRole'],
        followUpInstruction: r.followUpInstruction ?? undefined,
        starNote: r.starNote ?? undefined,
        verdict: r.verdict as JournalReview['verdict'],
      }))
    );

    if (effectiveRole === 'guru' && !alreadyAdminValidated) {
      return {
        ok: false,
        message: isSuperAdmin
          ? 'Jurnal belum divalidasi Tahap 1 (Admin Tempat Praktik). Pilih peran validasi "Admin Tempat Praktik" terlebih dahulu atau tunggu validasi industri.'
          : 'Jurnal harus divalidasi oleh Admin Tempat Praktik terlebih dahulu sebelum divalidasi oleh Guru Pembimbing.',
      };
    }

    const rawStars = Number(input.starRating ?? 5);
    const starRating = Number.isFinite(rawStars)
      ? Math.min(5, Math.max(1, Math.round(rawStars)))
      : 5;
    const starNote = input.starNote?.trim() || null;

    const isTeacher = effectiveRole === 'guru';
    const nextStatus: DailyJournal['status'] =
      input.verdict === 'Revision Required'
        ? 'Revision Required'
        : input.verdict === 'Completed'
        ? 'Completed'
        : isTeacher
        ? 'Reviewed by Teacher'
        : 'Reviewed by Admin';

    const storedReviewerName = isSuperAdmin
      ? formatSuperAdminValidatorName(actor.name)
      : actor.name;
    const storedComment = isSuperAdmin
      ? formatSuperAdminInterestNote(input.comment.trim(), cleanInterestNote)
      : input.comment.trim();

    await db
      .update(dailyJournals)
      .set({ status: nextStatus, updatedAt: nowIso() })
      .where(eq(dailyJournals.id, journal.id));

    await db.insert(journalReviews).values({
      id: `jrev-${Date.now()}`,
      journalId: journal.id,
      reviewerUserId: actor.id,
      reviewerRole: effectiveRole,
      reviewerName: storedReviewerName,
      comment: storedComment,
      followUpInstruction: input.followUpInstruction?.trim() || null,
      starRating,
      starNote,
      verdict: input.verdict,
      createdAt: nowIso(),
    });

    await insertActivityLog(
      buildAuditEntry(actor, {
        action: isSuperAdmin
          ? `Validasi Jurnal oleh Super Admin a.n. ${isTeacher ? 'Guru' : 'Admin Industri'} (${nextStatus} · ${starRating}★)`
          : `Review Jurnal (${nextStatus} · ${starRating}★)`,
        module: isTeacher ? 'Guru' : 'Jurnal',
        recordId: journal.id,
        beforeData: `Status: ${journal.status}`,
        afterData: `Status: ${nextStatus} · Validator: ${storedReviewerName} · Bintang: ${starRating}/5${starNote ? ` (${starNote})` : ''}${isSuperAdmin ? ` · Kepentingan: ${cleanInterestNote}` : ''}`,
        reason: isSuperAdmin
          ? `Kepentingan: ${cleanInterestNote} | ${input.comment.trim()}`
          : input.comment.trim(),
        result: 'Berhasil',
        isFlagged: isSuperAdmin ? true : undefined,
        flagLabel: isSuperAdmin ? 'Validasi Super Admin' : undefined,
      })
    );

    return {
      ok: true,
      message: isSuperAdmin
        ? `Validasi Super Admin a.n. ${isTeacher ? 'Guru Pembimbing' : 'Admin Industri'} (${starRating}★) beserta catatan kepentingan berhasil disimpan.`
        : `Review & tanda bintang (${starRating}★) tersimpan.`,
    };
  } catch (error) {
    console.error('reviewJournalDb failed:', error);
    throw new Error('Gagal menyimpan review jurnal.', { cause: error });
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

