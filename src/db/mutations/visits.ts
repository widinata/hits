import { eq } from 'drizzle-orm';
import { getTodayIsoDate } from '../../data/seedData.ts';
import {
  buildTeacherVisitObservationRoster,
  validateVisitAttachmentDataUrl,
} from '../../domain/rules.ts';
import type { TeacherVisitObservation, User } from '../../domain/types.ts';
import { db } from '../index.ts';
import { insertActivityLog } from '../repository.ts';
import {
  attendanceRecords,
  placements,
  practiceLocations,
  students,
  teacherVisits,
  teachers,
} from '../schema.ts';
import { buildAuditEntry, nowIso, type MutationResult } from './shared.ts';

export async function saveTeacherVisitDb(
  actor: User,
  input: {
    id?: string;
    locationId: string;
    visitDate?: string;
    adminContactName: string;
    activityDescription: string;
    obstacles: string;
    specialNotes: string;
    adminInterviewSummary: string;
    attachmentName?: string | null;
    attachmentDataUrl?: string | null;
    observations: Array<{
      studentId: string;
      disciplineScore: number;
      workAttitudeEthicsScore: number;
      initiativeLearningScore: number;
      competencyPerformanceScore: number;
      note?: string | null;
    }>;
  }
): Promise<MutationResult> {
  try {
    if (actor.role !== 'guru' && actor.role !== 'super_admin') {
      return {
        ok: false,
        message: 'Hanya Guru Pembimbing atau Super Admin yang dapat menyimpan jurnal kunjungan.',
      };
    }

    const locationId = String(input.locationId ?? '').trim();
    if (!locationId) {
      return { ok: false, message: 'Tempat praktik tujuan kunjungan wajib dipilih.' };
    }

    const [loc] = await db
      .select()
      .from(practiceLocations)
      .where(eq(practiceLocations.id, locationId))
      .limit(1);
    if (!loc) {
      return { ok: false, message: 'Tempat praktik tidak ditemukan.' };
    }

    const cleanActivity = String(input.activityDescription ?? '').trim();
    const cleanInterview = String(input.adminInterviewSummary ?? '').trim();
    const cleanAdminContact = String(input.adminContactName ?? '').trim();
    const cleanObstacles = String(input.obstacles ?? '').trim() || '-';
    const cleanSpecialNotes = String(input.specialNotes ?? '').trim() || '-';

    if (cleanActivity.length < 5) {
      return {
        ok: false,
        message: 'Deskripsi kegiatan kunjungan wajib diisi minimal 5 karakter.',
      };
    }
    if (cleanInterview.length < 5) {
      return {
        ok: false,
        message: 'Ringkasan wawancara umum dengan pihak admin tempat praktik wajib diisi.',
      };
    }

    const attachmentCheck = validateVisitAttachmentDataUrl(input.attachmentDataUrl);
    if (!attachmentCheck.valid) {
      return {
        ok: false,
        message: attachmentCheck.error || 'Format lampiran foto/dokumen kunjungan tidak valid.',
      };
    }

    const cleanAttachmentName = input.attachmentName?.trim() || null;
    if (!attachmentCheck.normalized && !cleanAttachmentName) {
      return {
        ok: false,
        message: 'Unggah foto atau dokumen bukti kunjungan tempat praktik terlebih dahulu.',
      };
    }

    const [teacherRow] = await db
      .select()
      .from(teachers)
      .where(eq(teachers.userId, actor.id))
      .limit(1);

    const [allStudents, allPlacements, locAttendance] = await Promise.all([
      db.select().from(students),
      db.select().from(placements).where(eq(placements.locationId, locationId)),
      db.select().from(attendanceRecords).where(eq(attendanceRecords.locationId, locationId)),
    ]);

    const baseRoster = buildTeacherVisitObservationRoster({
      locationId,
      students: allStudents,
      placements: allPlacements.map((p) => ({
        ...p,
        status: p.status as 'Aktif' | 'Menunggu Validasi Admin' | 'Ditolak' | 'Perubahan Penempatan' | 'Selesai',
      })),
      attendanceRecords: locAttendance.map((a) => ({
        ...a,
        attendanceType: (a.attendanceType as 'praktek_ditempat' | 'tugas_luar') ?? 'praktek_ditempat',
        checkOutStatus: (a.checkOutStatus as 'Tepat Waktu' | 'Pulang Mendahului' | 'Lembur' | 'Tugas Luar') ?? null,
        attendanceStatus: a.attendanceStatus as 'Hadir',
        validationStatus: a.validationStatus as 'Valid',
      })),
    });

    const inputObsMap = new Map(
      (input.observations ?? []).map((o) => [o.studentId, o])
    );
    const clampScore = (val: unknown) => {
      const n = Number(val);
      return Number.isFinite(n) ? Math.min(5, Math.max(1, Math.round(n))) : 4;
    };

    const finalObservations: TeacherVisitObservation[] = baseRoster.map((item) => {
      const submitted = inputObsMap.get(item.studentId);
      return {
        ...item,
        disciplineScore: clampScore(submitted?.disciplineScore),
        workAttitudeEthicsScore: clampScore(submitted?.workAttitudeEthicsScore),
        initiativeLearningScore: clampScore(submitted?.initiativeLearningScore),
        competencyPerformanceScore: clampScore(submitted?.competencyPerformanceScore),
        note: submitted?.note?.trim() || '',
      };
    });

    const visitId = input.id?.trim() || `vis-${Date.now()}`;
    const [existing] = await db
      .select()
      .from(teacherVisits)
      .where(eq(teacherVisits.id, visitId))
      .limit(1);

    if (
      existing &&
      actor.role === 'guru' &&
      existing.teacherUserId !== actor.id &&
      teacherRow?.id !== existing.teacherId
    ) {
      return {
        ok: false,
        message: 'Tidak diizinkan mengubah jurnal kunjungan milik guru lain.',
      };
    }

    const ts = nowIso();
    const visitDate = input.visitDate?.trim() || getTodayIsoDate();
    const payload = {
      id: visitId,
      teacherId: existing?.teacherId ?? teacherRow?.id ?? actor.id,
      teacherUserId: existing?.teacherUserId ?? actor.id,
      teacherName: existing?.teacherName ?? teacherRow?.name ?? actor.name,
      locationId,
      locationName: loc.name,
      visitDate,
      adminContactName: cleanAdminContact || 'Pihak Admin / HRD Industri',
      activityDescription: cleanActivity,
      obstacles: cleanObstacles,
      specialNotes: cleanSpecialNotes,
      adminInterviewSummary: cleanInterview,
      attachmentName: cleanAttachmentName ?? existing?.attachmentName ?? null,
      attachmentDataUrl:
        attachmentCheck.normalized ?? existing?.attachmentDataUrl ?? null,
      observationsJson: finalObservations,
      createdAt: existing?.createdAt ?? ts,
      updatedAt: ts,
    };

    if (existing) {
      await db
        .update(teacherVisits)
        .set(payload)
        .where(eq(teacherVisits.id, visitId));
    } else {
      await db.insert(teacherVisits).values(payload);
    }

    await insertActivityLog(
      buildAuditEntry(actor, {
        action: existing
          ? `Perbarui Jurnal Kunjungan (${loc.name})`
          : `Simpan Jurnal Kunjungan Industri (${loc.name})`,
        module: 'Guru',
        recordId: visitId,
        beforeData: existing ? `${existing.visitDate} · ${existing.observationsJson.length} siswa` : null,
        afterData: `${loc.name} · ${visitDate} · ${finalObservations.length} siswa diobservasi`,
        reason: cleanActivity.slice(0, 120),
        result: 'Berhasil',
        isFlagged: true,
        flagLabel: 'Kunjungan Industri',
      })
    );

    return {
      ok: true,
      message: `Jurnal kunjungan ke ${loc.name} (${finalObservations.length} siswa dinilai) berhasil disimpan.`,
    };
  } catch (error) {
    console.error('saveTeacherVisitDb failed:', error);
    throw new Error('Gagal menyimpan jurnal kunjungan industri.', { cause: error });
  }
}

export async function deleteTeacherVisitDb(
  actor: User,
  visitId: string,
  reason?: string
): Promise<MutationResult> {
  try {
    if (actor.role !== 'guru' && actor.role !== 'super_admin') {
      return {
        ok: false,
        message: 'Hanya Guru Pembimbing atau Super Admin yang dapat menghapus jurnal kunjungan.',
      };
    }

    const [existing] = await db
      .select()
      .from(teacherVisits)
      .where(eq(teacherVisits.id, visitId))
      .limit(1);
    if (!existing) {
      return { ok: false, message: 'Data jurnal kunjungan tidak ditemukan.' };
    }

    if (actor.role === 'guru') {
      const [teacherRow] = await db
        .select()
        .from(teachers)
        .where(eq(teachers.userId, actor.id))
        .limit(1);
      if (
        existing.teacherUserId !== actor.id &&
        teacherRow?.id !== existing.teacherId
      ) {
        return {
          ok: false,
          message: 'Tidak diizinkan menghapus jurnal kunjungan milik guru lain.',
        };
      }
    }

    await db.delete(teacherVisits).where(eq(teacherVisits.id, visitId));

    await insertActivityLog(
      buildAuditEntry(actor, {
        action: `Hapus Jurnal Kunjungan (${existing.locationName})`,
        module: 'Guru',
        recordId: visitId,
        beforeData: `${existing.locationName} · ${existing.visitDate}`,
        afterData: 'Dihapus',
        reason: reason?.trim() || 'Penghapusan catatan kunjungan guru',
        result: 'Berhasil',
        isFlagged: true,
        flagLabel: 'Hapus Kunjungan',
      })
    );

    return {
      ok: true,
      message: `Jurnal kunjungan ke ${existing.locationName} berhasil dihapus.`,
    };
  } catch (error) {
    console.error('deleteTeacherVisitDb failed:', error);
    throw new Error('Gagal menghapus jurnal kunjungan.', { cause: error });
  }
}
