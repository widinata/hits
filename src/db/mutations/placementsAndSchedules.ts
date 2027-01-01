import { and, eq, inArray } from 'drizzle-orm';
import { addDaysIso, getTodayIsoDate } from '../../data/seedData.ts';
import {
  buildNamedSupervisorReminder,
  detectPlacementAndShiftConflict,
  generateDefaultPlacementSchedules,
  MAX_ATTENDANCE_RADIUS_METERS,
  normalizeBulkDivisionAssignments,
  normalizeUniqueIdSelection,
  sanitizeExternalHttpUrl,
  swapScheduleShifts,
  validatePracticeRadiusMeters,
  type ParsedMonthlyScheduleRow,
} from '../../domain/rules.ts';
import { sanitizeStoredPhotoUrl } from '../../lib/googleMapsUrl.ts';
import type {
  GooglePlacePhoto,
  GooglePlaceReview,
  PlacementStatus,
  PracticeLocation,
  PracticeSchedule,
  StudentPlacement,
  User,
} from '../../domain/types.ts';
import { db } from '../index.ts';
import { insertActivityLog } from '../repository.ts';
import {
  attendanceRecords,
  locationShifts,
  placements,
  practiceAdmins,
  practiceLocations,
  schedules,
  students,
  teachers,
} from '../schema.ts';
import {
  assertCanManageStudentRecord,
  buildAuditEntry,
  nowIso,
  resolveStudentSupervisorsForReminder,
  type MutationResult,
} from './shared.ts';

async function syncDefaultSchedulesForPlacement(
  plc: {
    id: string;
    studentId: string;
    locationId: string;
    startDate: string;
    endDate: string;
    shiftName: string;
    checkInStart: string;
    checkOutEnd: string;
    assignedDivision?: string | null;
  },
  options: { replaceFuture: boolean }
): Promise<{ created: number; updated: number; shiftName: string; startTime: string; endTime: string }> {
  const today = getTodayIsoDate();
  const locShiftRows = await db
    .select()
    .from(locationShifts)
    .where(eq(locationShifts.locationId, plc.locationId));

  const matchedShift = locShiftRows.find(
    (s) => s.shiftName.trim().toLowerCase() === (plc.shiftName ?? '').trim().toLowerCase()
  );
  const fallbackShift = matchedShift ?? locShiftRows[0] ?? null;

  const shiftName =
    matchedShift?.shiftName ||
    plc.shiftName?.trim() ||
    fallbackShift?.shiftName ||
    'Pagi (08:00 - 16:00)';
  const startTime =
    matchedShift?.startTime ||
    plc.checkInStart?.trim() ||
    fallbackShift?.startTime ||
    '08:00';
  const endTime =
    matchedShift?.endTime ||
    plc.checkOutEnd?.trim() ||
    fallbackShift?.endTime ||
    '16:00';

  const rangeStart = plc.startDate && plc.startDate > today ? plc.startDate : today;
  const rangeEnd =
    plc.endDate && plc.endDate >= rangeStart ? plc.endDate : addDaysIso(rangeStart, 60);

  const drafts = generateDefaultPlacementSchedules({
    startDate: rangeStart,
    endDate: rangeEnd,
    shiftName,
    startTime,
    endTime,
    maxDays: 180,
  });
  if (drafts.length === 0) {
    return { created: 0, updated: 0, shiftName, startTime, endTime };
  }

  const existingRows = await db
    .select()
    .from(schedules)
    .where(eq(schedules.studentId, plc.studentId));
  const existingByDate = new Map(existingRows.map((row) => [row.date, row]));

  const toInsert: typeof schedules.$inferInsert[] = [];
  let updated = 0;

  for (const draft of drafts) {
    const existing = existingByDate.get(draft.date);
    if (existing) {
      if (options.replaceFuture) {
        await db
          .update(schedules)
          .set({
            placementId: plc.id,
            shiftName: draft.shiftName,
            startTime: draft.startTime,
            endTime: draft.endTime,
            taskRole: draft.isHoliday ? null : plc.assignedDivision ?? existing.taskRole ?? null,
            isHoliday: draft.isHoliday,
          })
          .where(eq(schedules.id, existing.id));
        updated++;
      }
    } else {
      toInsert.push({
        id: `sch-${plc.studentId}-${draft.date}-${Math.random().toString(36).slice(2, 6)}`,
        placementId: plc.id,
        studentId: plc.studentId,
        date: draft.date,
        shiftName: draft.shiftName,
        startTime: draft.startTime,
        endTime: draft.endTime,
        taskRole: draft.isHoliday ? null : plc.assignedDivision ?? null,
        isHoliday: draft.isHoliday,
      });
    }
  }

  if (toInsert.length > 0) {
    const chunkSize = 100;
    for (let i = 0; i < toInsert.length; i += chunkSize) {
      await db.insert(schedules).values(toInsert.slice(i, i + chunkSize));
    }
  }

  return { created: toInsert.length, updated, shiftName, startTime, endTime };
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

    const radCheck = validatePracticeRadiusMeters(input.radiusMeters);
    if (!radCheck.valid) {
      return {
        ok: false,
        message: radCheck.error || `Radius maksimal ${MAX_ATTENDANCE_RADIUS_METERS} meter.`,
      };
    }

    const viewUrlCheck = sanitizeExternalHttpUrl(input.googleViewUrl ?? null);
    if (!viewUrlCheck.valid) {
      return {
        ok: false,
        message: viewUrlCheck.error || 'Link Google View tempat praktik tidak valid.',
      };
    }
    const rawPhotoUrl = (input.googlePhotoUrl ?? '').trim();
    let normalizedPhotoUrl: string | null = existing?.googlePhotoUrl ?? null;
    if (input.googlePhotoUrl !== undefined) {
      if (!rawPhotoUrl) {
        normalizedPhotoUrl = null;
      } else {
        const storedPhoto = sanitizeStoredPhotoUrl(rawPhotoUrl);
        if (!storedPhoto) {
          return {
            ok: false,
            message: 'Link foto Google View tempat praktik tidak valid.',
          };
        }
        normalizedPhotoUrl = storedPhoto;
      }
    }

    const sanitizedPhotos: GooglePlacePhoto[] | null =
      input.googlePhotos !== undefined
        ? Array.isArray(input.googlePhotos)
          ? input.googlePhotos
              .slice(0, 8)
              .map((p) => {
                const safeUrl = sanitizeStoredPhotoUrl(String(p?.url ?? ''));
                if (!safeUrl) return null;
                const safeAuthorUri = sanitizeExternalHttpUrl(p?.authorUri ?? null);
                return {
                  url: safeUrl,
                  authorName: p?.authorName ? String(p.authorName).trim().slice(0, 120) : null,
                  authorUri: safeAuthorUri.valid ? safeAuthorUri.normalized : null,
                };
              })
              .filter((item): item is NonNullable<typeof item> => item !== null)
          : null
        : existing?.googlePhotosJson ?? null;

    const sanitizedReviews: GooglePlaceReview[] | null =
      input.googleReviews !== undefined
        ? Array.isArray(input.googleReviews)
          ? input.googleReviews
              .slice(0, 5)
              .map((r) => {
                const text = String(r?.text ?? '').trim().slice(0, 800);
                const authorName = String(r?.authorName ?? 'Pengguna Google').trim().slice(0, 120);
                if (!text && !authorName) return null;
                const safeAuthorUri = sanitizeExternalHttpUrl(r?.authorUri ?? null);
                const ratingNum = Number(r?.rating);
                return {
                  authorName,
                  authorUri: safeAuthorUri.valid ? safeAuthorUri.normalized : null,
                  rating: Number.isFinite(ratingNum)
                    ? Math.round(Math.min(5, Math.max(1, ratingNum)) * 10) / 10
                    : 5,
                  relativeTime: r?.relativeTime ? String(r.relativeTime).trim().slice(0, 80) : null,
                  text,
                };
              })
              .filter((item): item is NonNullable<typeof item> => item !== null)
          : null
        : existing?.googleReviewsJson ?? null;

    const rawRating =
      input.googleRating !== null &&
      input.googleRating !== undefined &&
      String(input.googleRating).trim() !== ''
        ? Number(input.googleRating)
        : null;
    const normalizedRating =
      rawRating !== null && Number.isFinite(rawRating)
        ? Math.round(Math.min(5, Math.max(1, rawRating)) * 10) / 10
        : existing?.googleRating ?? null;

    const rawReviewCount =
      input.googleReviewCount !== null &&
      input.googleReviewCount !== undefined &&
      String(input.googleReviewCount).trim() !== ''
        ? Number(input.googleReviewCount)
        : null;
    const normalizedReviewCount =
      rawReviewCount !== null && Number.isFinite(rawReviewCount)
        ? Math.max(0, Math.round(rawReviewCount))
        : existing?.googleReviewCount ?? null;

    const normalizedReviewSummary =
      input.googleReviewSummary !== undefined
        ? (input.googleReviewSummary ?? '').trim().slice(0, 600) || null
        : existing?.googleReviewSummary ?? null;

    const normalizedPlaceId =
      input.googlePlaceId !== undefined
        ? String(input.googlePlaceId ?? '').trim().slice(0, 200) || null
        : existing?.googlePlaceId ?? null;

    const normalizedSyncedAt =
      input.googleSyncedAt !== undefined
        ? String(input.googleSyncedAt ?? '').trim().slice(0, 80) || null
        : existing?.googleSyncedAt ?? null;

    const payload = {
      id: locId,
      name: input.name.trim(),
      industrySector: input.industrySector.trim() || 'Industri Mitra',
      address: input.address.trim(),
      latitude: lat,
      longitude: lng,
      radiusMeters: radCheck.normalized,
      dynamicQrCode:
        existing?.dynamicQrCode ?? `PRK-${Math.floor(1000 + Math.random() * 9000)}`,
      qrUpdatedAt: existing?.qrUpdatedAt ?? nowIso(),
      googleViewUrl:
        input.googleViewUrl !== undefined
          ? viewUrlCheck.normalized
          : existing?.googleViewUrl ?? null,
      googlePhotoUrl: normalizedPhotoUrl,
      googleRating: normalizedRating,
      googleReviewCount: normalizedReviewCount,
      googleReviewSummary: normalizedReviewSummary,
      googlePlaceId: normalizedPlaceId,
      googlePhotosJson: sanitizedPhotos && sanitizedPhotos.length > 0 ? sanitizedPhotos : null,
      googleReviewsJson: sanitizedReviews && sanitizedReviews.length > 0 ? sanitizedReviews : null,
      googleSyncedAt: normalizedSyncedAt,
    };

    if (existing) {
      await db
        .update(practiceLocations)
        .set(payload)
        .where(eq(practiceLocations.id, locId));
      await db
        .update(placements)
        .set({ radiusMeters: payload.radiusMeters })
        .where(eq(placements.locationId, locId));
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
      if (!padm) {
        return { ok: false, message: 'Profil Admin Tempat Praktik tidak ditemukan.' };
      }
      if (!existing) {
        return {
          ok: false,
          message:
            'Admin Tempat Praktik tidak dapat menambahkan penempatan siswa baru. Penempatan siswa didaftarkan oleh Guru Pembimbing.',
        };
      }
      const elsewhereActive = studentPlacements.find(
        (p) =>
          p.locationId !== padm.locationId &&
          (p.status === 'Aktif' || p.status === 'Menunggu Validasi Admin')
      );
      if (elsewhereActive) {
        return {
          ok: false,
          message:
            'Siswa ini sudah memiliki tempat praktik aktif/terdaftar di lokasi lain dan tidak dapat dikelola oleh Admin Tempat Praktik lokasi ini.',
        };
      }
      if (existing.locationId !== padm.locationId || input.locationId !== padm.locationId) {
        return {
          ok: false,
          message:
            'Admin Tempat Praktik hanya dapat mengubah divisi atau shift siswa di tempat praktiknya sendiri.',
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
      radiusMeters: Math.min(
        MAX_ATTENDANCE_RADIUS_METERS,
        Math.max(10, nextLoc?.radiusMeters ?? input.radiusMeters ?? 150)
      ),
      assignedDivision: resolvedDivision,
      status: effectiveStatus,
    };

    if (existing) {
      await db.update(placements).set(payload).where(eq(placements.id, plcId));
    } else {
      await db.insert(placements).values(payload);
    }

    const shiftChanged = Boolean(
      existing &&
        (existing.shiftName !== input.shiftName ||
          existing.checkInStart !== input.checkInStart ||
          existing.checkOutEnd !== input.checkOutEnd)
    );
    if (effectiveStatus === 'Aktif') {
      const shouldReplace = Boolean(
        !existing || existing.status !== 'Aktif' || locationChanged || shiftChanged
      );
      await syncDefaultSchedulesForPlacement(payload, { replaceFuture: shouldReplace });
    }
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

    const sup = await resolveStudentSupervisorsForReminder(input.studentId, {
      locationId: input.locationId,
      practiceAdminId: resolvedAdminId,
      teacherId: payload.teacherId,
    });
    const contactReminder = buildNamedSupervisorReminder({
      actionLabel: locationChanged
        ? `pindah tempat praktik ke ${nextLocName}`
        : existing
        ? `memperbarui data praktik di ${nextLocName}`
        : `pendaftaran praktik di ${nextLocName}`,
      studentName: sup.studentName,
      adminName: sup.adminName,
      teacherName: sup.teacherName,
    });

    return {
      ok: true,
      contactReminder,
      message:
        (effectiveStatus === 'Menunggu Validasi Admin'
          ? `Penempatan ${stu.name} di ${nextLocName} tersimpan dan menunggu konfirmasi Admin: ${sup.adminName}.${pullNotice}`
          : `Data praktik ${stu.name} berhasil diperbarui (${effectiveStatus}).${pullNotice}`) +
        ` ${contactReminder.message}`,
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

    // Deduplicate incoming rows by (studentId, date) — last occurrence wins
    const dedupMap = new Map<string, ParsedMonthlyScheduleRow>();
    for (const row of rows) {
      if (!row?.studentId || !row?.date || !/^\d{4}-\d{2}-\d{2}$/.test(row.date)) continue;
      dedupMap.set(`${row.studentId}::${row.date}`, {
        ...row,
        shiftName: String(row.shiftName ?? '').trim() || (row.isHoliday ? 'Libur' : 'Shift Praktik'),
        startTime: row.isHoliday ? '00:00' : String(row.startTime ?? '07:00').trim(),
        endTime: row.isHoliday ? '00:00' : String(row.endTime ?? '15:00').trim(),
        taskRole: row.isHoliday ? 'Off Duty' : String(row.taskRole ?? '').trim() || 'Operasional Hospitality',
        isHoliday: Boolean(row.isHoliday),
      });
    }
    const cleanRows = Array.from(dedupMap.values());
    if (cleanRows.length === 0) {
      return { ok: false, message: 'Tidak ada baris jadwal dengan tanggal valid yang dapat diimpor.' };
    }

    const allPlacements = await db.select().from(placements);
    // Prioritize 'Aktif' placements over 'Menunggu Validasi Admin' deterministically
    const activePlacementByStudent = new Map<string, typeof allPlacements[number]>();
    for (const p of allPlacements) {
      if (p.status === 'Aktif') {
        activePlacementByStudent.set(p.studentId, p);
      } else if (
        p.status === 'Menunggu Validasi Admin' &&
        !activePlacementByStudent.has(p.studentId)
      ) {
        activePlacementByStudent.set(p.studentId, p);
      }
    }

    const normalizedRows: ParsedMonthlyScheduleRow[] = [];
    for (const row of cleanRows) {
      const activePlc = activePlacementByStudent.get(row.studentId);
      if (activePlc && activePlc.id !== row.placementId) {
        // Check if incoming placementId is a stale/closed placement while student has a valid active one
        const incomingPlc = allPlacements.find((p) => p.id === row.placementId);
        if (incomingPlc && incomingPlc.locationId !== activePlc.locationId) {
          return {
            ok: false,
            message: `Pencegahan double shift: ${row.studentName} saat ini aktif pada penempatan lain. Periksa kembali tempat aktif siswa sebelum memetakan jadwal.`,
          };
        }
        normalizedRows.push({ ...row, placementId: activePlc.id });
      } else {
        normalizedRows.push(row);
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
        const invalidRow = normalizedRows.find((r) => !allowedStu.has(r.studentId));
        if (invalidRow) {
          return {
            ok: false,
            message: `Siswa ${invalidRow.studentName} tidak terdaftar di lokasi praktik Anda.`,
          };
        }
      }
    }

    const existingAll = await db.select().from(schedules);
    const existingByKey = new Map<string, Array<typeof existingAll[number]>>();
    for (const s of existingAll) {
      const key = `${s.studentId}::${s.date}`;
      const list = existingByKey.get(key) ?? [];
      list.push(s);
      existingByKey.set(key, list);
    }

    let updatedCount = 0;
    let createdCount = 0;
    let dedupedDbCount = 0;

    const toUpdate: Array<{ id: string; row: ParsedMonthlyScheduleRow }> = [];
    const toDeleteIds: string[] = [];
    const toInsert: Array<typeof schedules.$inferInsert> = [];

    for (const row of normalizedRows) {
      const key = `${row.studentId}::${row.date}`;
      const matches = existingByKey.get(key);
      if (matches && matches.length > 0) {
        const primary = matches[0];
        toUpdate.push({ id: primary.id, row });
        updatedCount++;
        // Clean up any pre-existing duplicate rows for the same (studentId, date)
        for (let i = 1; i < matches.length; i++) {
          toDeleteIds.push(matches[i].id);
          dedupedDbCount++;
        }
      } else {
        const deterministicId = `sch-${row.studentId}-${row.date}`;
        toInsert.push({
          id: deterministicId,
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

    await db.transaction(async (tx) => {
      if (toDeleteIds.length > 0) {
        for (let i = 0; i < toDeleteIds.length; i += 100) {
          const chunk = toDeleteIds.slice(i, i + 100);
          await tx.delete(schedules).where(inArray(schedules.id, chunk));
        }
      }

      if (toInsert.length > 0) {
        for (let i = 0; i < toInsert.length; i += 100) {
          const chunk = toInsert.slice(i, i + 100);
          await tx.insert(schedules).values(chunk).onConflictDoNothing();
        }
      }

      // Parallelize updates in safe chunks inside the transaction to prevent timeouts
      for (let i = 0; i < toUpdate.length; i += 25) {
        const chunk = toUpdate.slice(i, i + 25);
        await Promise.all(
          chunk.map(({ id, row }) =>
            tx
              .update(schedules)
              .set({
                placementId: row.placementId,
                shiftName: row.shiftName,
                startTime: row.startTime,
                endTime: row.endTime,
                taskRole: row.taskRole,
                isHoliday: row.isHoliday,
              })
              .where(eq(schedules.id, id))
          )
        );
      }
    });

    const studentNames = Array.from(new Set(normalizedRows.map((r) => r.studentName)))
      .slice(0, 3)
      .join(', ');
    await insertActivityLog(
      buildAuditEntry(actor, {
        action: 'Pemetaan Jadwal Bulanan Siswa',
        module: 'Jadwal',
        recordId: sourceFileName || 'pemetaan_jadwal',
        beforeData: `${existingAll.length} total entri jadwal`,
        afterData: `${normalizedRows.length} hari dipetakan (${createdCount} baru, ${updatedCount} diperbarui${
          dedupedDbCount > 0 ? `, ${dedupedDbCount} duplikat dirapikan` : ''
        }) · Siswa: ${studentNames}`,
        reason: `Pemetaan jadwal 1 bulan (${sourceFileName}) sebagai pedoman absen masuk & keluar`,
        result: 'Berhasil',
        isFlagged: true,
        flagLabel: 'Pemetaan Jadwal Bulanan',
      })
    );

    return {
      ok: true,
      count: normalizedRows.length,
      message: `Berhasil memetakan ${normalizedRows.length} jadwal harian (${createdCount} baru, ${updatedCount} diperbarui${
        dedupedDbCount > 0 ? `, ${dedupedDbCount} duplikat dirapikan` : ''
      }).`,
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

export async function deleteDailyScheduleDb(
  actor: User,
  scheduleId: string,
  reason: string
): Promise<MutationResult> {
  try {
    if (!['admin_industri', 'guru', 'super_admin'].includes(actor.role)) {
      return {
        ok: false,
        message: 'Hanya Admin Tempat Praktik, Guru, atau Super Admin yang dapat menghapus jadwal shift.',
      };
    }

    const cleanReason = reason.trim();
    if (cleanReason.length < 5) {
      return {
        ok: false,
        message: 'Alasan penghapusan jadwal wajib diisi minimal 5 karakter.',
      };
    }

    const [target] = await db
      .select()
      .from(schedules)
      .where(eq(schedules.id, scheduleId))
      .limit(1);
    if (!target) {
      return { ok: false, message: 'Jadwal harian tidak ditemukan.' };
    }

    const [plc] = await db
      .select()
      .from(placements)
      .where(eq(placements.id, target.placementId))
      .limit(1);

    const authCheck = await assertCanManageStudentRecord(
      actor,
      target.studentId,
      plc?.locationId
    );
    if (!authCheck.ok) return authCheck;

    const [stu] = await db
      .select()
      .from(students)
      .where(eq(students.id, target.studentId))
      .limit(1);

    const [existingAtt] = await db
      .select({ id: attendanceRecords.id })
      .from(attendanceRecords)
      .where(
        and(
          eq(attendanceRecords.studentId, target.studentId),
          eq(attendanceRecords.date, target.date)
        )
      )
      .limit(1);

    await db.delete(schedules).where(eq(schedules.id, target.id));

    await insertActivityLog(
      buildAuditEntry(actor, {
        action: `Hapus Jadwal Harian (${stu?.name ?? target.studentId})`,
        module: 'Jadwal',
        recordId: target.id,
        beforeData: `${stu?.name ?? target.studentId} (${target.date}): ${target.isHoliday ? 'Libur' : `${target.shiftName} ${target.startTime}-${target.endTime}`}`,
        afterData: existingAtt ? 'Jadwal dihapus (data absensi tetap tersimpan)' : 'Jadwal dihapus permanen',
        reason: cleanReason,
        result: 'Berhasil',
        isFlagged: true,
        flagLabel: 'Hapus Jadwal',
      })
    );

    return {
      ok: true,
      message: existingAtt
        ? `Jadwal ${stu?.name ?? 'siswa'} tanggal ${target.date} berhasil dihapus. Catatan absensi yang sudah ada tetap aman tersimpan.`
        : `Jadwal ${stu?.name ?? 'siswa'} tanggal ${target.date} berhasil dihapus.`,
    };
  } catch (error) {
    console.error('deleteDailyScheduleDb failed:', error);
    throw new Error('Gagal menghapus jadwal harian.', { cause: error });
  }
}

export async function deleteSchedulesBulkDb(
  actor: User,
  input: {
    month?: string;
    studentId?: string;
    locationId?: string;
    startDate?: string;
    endDate?: string;
    reason: string;
  }
): Promise<MutationResult> {
  try {
    if (!['admin_industri', 'guru', 'super_admin'].includes(actor.role)) {
      return {
        ok: false,
        message: 'Hanya Admin Tempat Praktik, Guru, atau Super Admin yang dapat menghapus jadwal.',
      };
    }

    const cleanReason = (input.reason ?? '').trim();
    if (cleanReason.length < 5) {
      return {
        ok: false,
        message: 'Alasan penghapusan jadwal wajib diisi minimal 5 karakter.',
      };
    }

    const cleanMonth = (input.month ?? '').trim();
    const cleanStart = (input.startDate ?? '').trim();
    const cleanEnd = (input.endDate ?? '').trim();
    const hasMonth = /^\d{4}-\d{2}$/.test(cleanMonth);
    const hasRange = /^\d{4}-\d{2}-\d{2}$/.test(cleanStart) && /^\d{4}-\d{2}-\d{2}$/.test(cleanEnd);

    if (!hasMonth && !hasRange) {
      return {
        ok: false,
        message: 'Pilih bulan (YYYY-MM) atau rentang tanggal yang valid untuk menghapus jadwal.',
      };
    }
    if (hasRange && cleanStart > cleanEnd) {
      return {
        ok: false,
        message: 'Tanggal mulai tidak boleh melebihi tanggal akhir.',
      };
    }

    const [allSchedules, allStudents, allPlacements] = await Promise.all([
      db.select().from(schedules),
      db.select().from(students),
      db.select().from(placements),
    ]);

    const plcById = new Map(allPlacements.map((p) => [p.id, p]));
    const stuById = new Map(allStudents.map((s) => [s.id, s]));

    let allowedLocationId: string | null = null;
    let allowedTeacherId: string | null = null;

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
    } else if (actor.role === 'guru') {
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

    const cleanStudentId = input.studentId && input.studentId !== 'all' ? input.studentId.trim() : '';
    const cleanLocationId =
      input.locationId && input.locationId !== 'all' ? input.locationId.trim() : '';

    const targets = allSchedules.filter((sch) => {
      if (hasRange) {
        if (sch.date < cleanStart || sch.date > cleanEnd) return false;
      } else if (!sch.date.startsWith(`${cleanMonth}-`)) {
        return false;
      }
      if (cleanStudentId && sch.studentId !== cleanStudentId) return false;
      const plc = plcById.get(sch.placementId);
      const stu = stuById.get(sch.studentId);
      if (cleanLocationId && plc?.locationId !== cleanLocationId) return false;
      if (allowedLocationId && plc?.locationId !== allowedLocationId) return false;
      if (
        allowedTeacherId &&
        stu?.teacherId !== allowedTeacherId &&
        plc?.teacherId !== allowedTeacherId
      ) {
        return false;
      }
      return true;
    });

    if (targets.length === 0) {
      return {
        ok: false,
        message: 'Tidak ada jadwal yang cocok dengan filter dan cakupan akses Anda.',
      };
    }

    const targetIds = targets.map((t) => t.id);
    await db.transaction(async (tx) => {
      for (let i = 0; i < targetIds.length; i += 100) {
        await tx.delete(schedules).where(inArray(schedules.id, targetIds.slice(i, i + 100)));
      }
    });

    const studentIds = Array.from(new Set(targets.map((t) => t.studentId)));
    const allAtt = await db
      .select({ studentId: attendanceRecords.studentId, date: attendanceRecords.date })
      .from(attendanceRecords)
      .where(inArray(attendanceRecords.studentId, studentIds));
    const attKeys = new Set(allAtt.map((a) => `${a.studentId}::${a.date}`));
    const withAttendanceCount = targets.filter((t) => attKeys.has(`${t.studentId}::${t.date}`)).length;

    const periodDesc = hasRange ? `${cleanStart} s.d. ${cleanEnd}` : `Bulan ${cleanMonth}`;
    const targetStuLabel = cleanStudentId
      ? stuById.get(cleanStudentId)?.name ?? cleanStudentId
      : `${studentIds.length} siswa`;

    await insertActivityLog(
      buildAuditEntry(actor, {
        action: `Hapus Jadwal Masal (${targets.length} entri)`,
        module: 'Jadwal',
        recordId: hasRange ? `${cleanStart}_${cleanEnd}` : cleanMonth,
        beforeData: `${targets.length} jadwal (${periodDesc} · ${targetStuLabel})`,
        afterData: withAttendanceCount > 0
          ? `Dihapus (${withAttendanceCount} hari tetap menyimpan catatan absensi)`
          : 'Dihapus permanen',
        reason: cleanReason,
        result: 'Berhasil',
        isFlagged: true,
        flagLabel: 'Hapus Jadwal Masal',
      })
    );

    return {
      ok: true,
      count: targets.length,
      message: `Berhasil menghapus ${targets.length} jadwal (${periodDesc} · ${targetStuLabel}).${
        withAttendanceCount > 0
          ? ` ${withAttendanceCount} catatan absensi yang sudah ada tetap aman tersimpan.`
          : ''
      }`,
    };
  } catch (error) {
    console.error('deleteSchedulesBulkDb failed:', error);
    throw new Error('Gagal menghapus jadwal secara masal.', { cause: error });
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
    if (!['super_admin', 'guru'].includes(actor.role)) {
      return {
        ok: false,
        message:
          actor.role === 'admin_industri'
            ? 'Admin Tempat Praktik tidak dapat menambahkan penempatan siswa baru. Penempatan siswa dilakukan oleh Guru Pembimbing.'
            : 'Tidak memiliki izin menempatkan siswa.',
      };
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

    if (successCount > 1) {
      await insertActivityLog(
        buildAuditEntry(actor, {
          action: `Penempatan Masal Siswa (${successCount} siswa)`,
          module: 'Penempatan',
          recordId: `bulk-plc-${Date.now()}`,
          beforeData: null,
          afterData: `Lokasi: ${input.locationId} · Shift: ${input.shiftName}${input.assignedDivision ? ` · Divisi: ${input.assignedDivision}` : ''}`,
          reason: input.reason || 'Penempatan masal dari daftar tabel siswa',
          result: 'Berhasil',
          isFlagged: true,
          flagLabel: 'Penempatan Masal',
        })
      );
    }

    const failNote =
      failures.length > 0 ? ` (${failures.length} dilewati: ${failures[0]})` : '';
    const firstStuId = cleanIds[0];
    const sup = await resolveStudentSupervisorsForReminder(firstStuId, {
      locationId: input.locationId,
      practiceAdminId: input.practiceAdminId,
      teacherId: resolvedActorTeacherId,
    });
    const contactReminder = buildNamedSupervisorReminder({
      actionLabel: `penempatan / pindah praktik (${successCount} siswa)`,
      studentName: successCount === 1 ? sup.studentName : `${successCount} siswa terpilih`,
      adminName: sup.adminName,
      teacherName: sup.teacherName,
    });
    return {
      ok: true,
      count: successCount,
      contactReminder,
      message:
        (actor.role === 'guru'
          ? `${successCount} siswa berhasil diajukan penempatannya (Menunggu konfirmasi Admin: ${sup.adminName}).${failNote}`
          : `${successCount} siswa berhasil ditempatkan ke lokasi praktik.${failNote}`) +
        ` ${contactReminder.message}`,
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
    const beforeParts: string[] = [];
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

      const prevDivision = plc.assignedDivision || '(Belum diatur)';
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
      if (beforeParts.length < 5) {
        beforeParts.push(`${stu?.name ?? plc.studentId}: ${prevDivision}`);
      }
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
        beforeData: `${beforeParts.join('; ')}${updatedCount > 5 ? ', ...' : ''}`,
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

    let scheduleSyncSummary = '';
    if (nextStatus === 'Aktif') {
      const syncResult = await syncDefaultSchedulesForPlacement(
        {
          id: plc.id,
          studentId: plc.studentId,
          locationId: plc.locationId,
          startDate: plc.startDate,
          endDate: plc.endDate,
          shiftName: plc.shiftName,
          checkInStart: plc.checkInStart,
          checkOutEnd: plc.checkOutEnd,
          assignedDivision: plc.assignedDivision,
        },
        { replaceFuture: true }
      );
      scheduleSyncSummary = ` · Jadwal default otomatis: ${syncResult.shiftName} (${syncResult.startTime}–${syncResult.endTime}, Minggu Libur, ${syncResult.created} dibuat / ${syncResult.updated} diperbarui)`;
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
        afterData: `${stu?.name ?? plc.studentId} · Status: ${nextStatus}${scheduleSyncSummary}`,
        reason:
          input.note?.trim() ||
          (actor.role === 'super_admin'
            ? 'Konfirmasi penempatan siswa oleh Super Admin'
            : `Validasi penempatan siswa oleh Admin Tempat Praktik (${actor.name})`),
        result: 'Berhasil',
        isFlagged: true,
        flagLabel: `Penempatan ${nextStatus}`,
      })
    );

    const confirmerLabel =
      actor.role === 'super_admin'
        ? `Super Admin (${actor.name})`
        : `Admin Tempat Praktik (${actor.name})`;

    return {
      ok: true,
      message:
        nextStatus === 'Aktif'
          ? `Penempatan ${stu?.name ?? 'siswa'} dikonfirmasi oleh ${confirmerLabel} dan berstatus Aktif. Jadwal default sesuai shift tempat praktik (hari Minggu Libur) telah dibuat otomatis.`
          : `Penempatan ${stu?.name ?? 'siswa'} ditandai Ditolak oleh ${confirmerLabel}.`,
    };
  } catch (error) {
    console.error('validatePlacementByAdminDb failed:', error);
    throw new Error('Gagal memvalidasi penempatan siswa.', { cause: error });
  }
}

