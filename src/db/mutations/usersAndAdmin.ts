import { and, eq } from 'drizzle-orm';
import { addDaysIso, getTodayIsoDate } from '../../data/seedData.ts';
import {
  buildNamedSupervisorReminder,
  DEFAULT_TEMP_PASSWORD,
  evaluateLeaveOrSickRequest,
  formatStudentClassAndMajor,
  getNextAdminKeyCode,
  isCanonicalAdminKeyCode,
  MAX_ATTENDANCE_RADIUS_METERS,
  normalizeIdentityKey,
  parseBulkUsersCsv,
  sanitizeSocialLinksInput,
  sanitizeStudentCvProfileInput,
  validateAvatarImageUrl,
  validateStrongPassword,
  validateStudentNik,
  type StudentCvProfileInput,
  type UserSocialLinksInput,
} from '../../domain/rules.ts';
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
  PracticeLocation,
  PracticeSchedule,
  RoleCode,
  StudentPlacement,
  SystemSettings,
  TeacherVisit,
  User,
  WarningItem,
} from '../../domain/types.ts';
import { hashPassword, verifyPassword } from '../../lib/security.ts';
import { db } from '../index.ts';
import {
  captureFullDatabaseSnapshot,
  insertActivityLog,
  type ArchiveSnapshotPayload,
} from '../repository.ts';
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
  teacherVisits,
  teachers,
  users,
  warnings,
} from '../schema.ts';
import {
  buildAuditEntry,
  nowIso,
  resolveActorStudent,
  resolveStudentSupervisorsForReminder,
  type MutationResult,
} from './shared.ts';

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
    attachmentUrl?: string | null;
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
      attachmentUrl: input.attachmentUrl,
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
      attachmentName: evalRes.resolvedAttachmentName || input.attachmentName.trim(),
      attachmentUrl: evalRes.normalizedUrl,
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

    const sup = await resolveStudentSupervisorsForReminder(input.studentId, placement);
    const contactReminder = buildNamedSupervisorReminder({
      actionLabel:
        input.kind === 'izin'
          ? `mengajukan izin (${input.targetDate})`
          : `mengajukan sakit (${input.targetDate})`,
      studentName: sup.studentName,
      adminName: sup.adminName,
      teacherName: sup.teacherName,
    });

    return {
      ok: true,
      contactReminder,
      message:
        (evalRes.isLateRequest
          ? 'Pengajuan terkirim sebagai Late Submission (< H-1) dan memerlukan persetujuan khusus.'
          : 'Pengajuan berhasil dikirim untuk verifikasi.') + ` ${contactReminder.message}`,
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
          const allStuRows = await db.select().from(students);
          const targetNisKey = normalizeIdentityKey(target.identityNumber);
          const dupNis = allStuRows.find(
            (s) => s.userId !== target.id && normalizeIdentityKey(s.nis) === targetNisKey
          );
          if (dupNis) {
            await db.update(users).set({ status: target.status }).where(eq(users.id, userId));
            return {
              ok: false,
              message: `Aktivasi dibatalkan: NIS ${target.identityNumber} sudah terdaftar atas nama ${dupNis.name}.`,
            };
          }
          if (target.nik) {
            const dupNik = allStuRows.find(
              (s) => s.userId !== target.id && s.nik === target.nik
            );
            if (dupNik) {
              await db.update(users).set({ status: target.status }).where(eq(users.id, userId));
              return {
                ok: false,
                message: `Aktivasi dibatalkan: NIK ${target.nik} sudah terdaftar atas nama ${dupNik.name}.`,
              };
            }
          }
          const [firstTeacher] = await db.select().from(teachers).limit(1);
          const regClass = target.registeredClass?.trim() || 'XII';
          const regMajor = target.registeredMajor?.trim() || 'P1';
          await db.insert(students).values({
            id: `stu-${Date.now()}`,
            userId: target.id,
            nis: target.identityNumber,
            nik: target.nik ?? null,
            name: target.name,
            className: formatStudentClassAndMajor(regClass, regMajor),
            major: regMajor,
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
        if (!isCanonicalAdminKeyCode(target.identityNumber)) {
          const allUserRows = await db.select().from(users);
          const nextAdminCode = getNextAdminKeyCode(
            allUserRows
              .filter((u) => u.role === 'admin_industri' && u.id !== target.id)
              .map((u) => u.identityNumber)
          );
          await db
            .update(users)
            .set({ identityNumber: nextAdminCode })
            .where(eq(users.id, target.id));
        }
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
      .set({
        passwordHash: hashPassword(DEFAULT_TEMP_PASSWORD),
        mustChangePassword: true,
      })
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
    nik?: string;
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
    let cleanId = String(input.identityNumber ?? '').trim();
    const defaultPass = (input.defaultPassword ?? '').trim() || DEFAULT_TEMP_PASSWORD;

    if (cleanName.length < 3) {
      return { ok: false, message: 'Nama lengkap minimal 3 karakter.' };
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return { ok: false, message: 'Format alamat email tidak valid.' };
    }
    if (input.role !== 'admin_industri' && cleanId.length < 4) {
      return {
        ok: false,
        message:
          input.role === 'siswa'
            ? 'NIS siswa (kunci unik) minimal 4 karakter.'
            : 'NIP guru minimal 4 karakter.',
      };
    }
    let normalizedNik: string | null = null;
    if (input.role === 'siswa' && input.nik && input.nik.trim()) {
      const nikCheck = validateStudentNik(input.nik, { required: false });
      if (!nikCheck.valid) {
        return { ok: false, message: nikCheck.error || 'Format NIK siswa tidak valid.' };
      }
      normalizedNik = nikCheck.normalized;
    }
    if (defaultPass !== DEFAULT_TEMP_PASSWORD) {
      const passErr = validateStrongPassword(defaultPass, 'Kata sandi');
      if (passErr) {
        return { ok: false, message: passErr };
      }
    }

    const [allUserRows, allStuRows] = await Promise.all([
      db.select().from(users),
      input.role === 'siswa' ? db.select().from(students) : Promise.resolve([]),
    ]);
    if (allUserRows.some((u) => u.email.toLowerCase() === cleanEmail)) {
      return { ok: false, message: `Email ${cleanEmail} sudah terdaftar di sistem.` };
    }
    if (input.role === 'admin_industri') {
      cleanId = getNextAdminKeyCode(
        allUserRows
          .filter((u) => u.role === 'admin_industri')
          .map((u) => u.identityNumber)
      );
    }
    if (input.role === 'siswa') {
      const nisKey = normalizeIdentityKey(cleanId);
      const dupStuNis = allStuRows.find((s) => normalizeIdentityKey(s.nis) === nisKey);
      const dupUserNis = allUserRows.find(
        (u) => u.role === 'siswa' && normalizeIdentityKey(u.identityNumber) === nisKey
      );
      if (dupStuNis || dupUserNis) {
        return {
          ok: false,
          message: `NIS siswa "${cleanId}" sudah terdaftar atas nama ${dupStuNis?.name ?? dupUserNis?.name}. Data siswa ganda tidak diizinkan.`,
        };
      }
    }

    const userId = `usr-${Date.now()}`;
    const ts = nowIso();
    const resolvedClassLevel = input.role === 'siswa' ? input.className?.trim() || 'XII' : null;
    const resolvedMajorGroup = input.role === 'siswa' ? input.major?.trim() || 'P1' : null;
    await db.insert(users).values({
      id: userId,
      uid: null,
      name: cleanName,
      email: cleanEmail,
      phone: cleanPhone,
      passwordHash: hashPassword(defaultPass),
      mustChangePassword: defaultPass === DEFAULT_TEMP_PASSWORD,
      role: input.role,
      status: 'active',
      identityNumber: cleanId,
      nik: normalizedNik,
      registeredClass: resolvedClassLevel,
      registeredMajor: resolvedMajorGroup,
      otpVerified: true,
      createdAt: ts,
    });

    if (input.role === 'siswa') {
      const [firstTeacher] = await db.select().from(teachers).limit(1);
      const formattedClass =
        resolvedClassLevel &&
        ['X', 'XI', 'XII'].includes(resolvedClassLevel.toUpperCase())
          ? formatStudentClassAndMajor(resolvedClassLevel.toUpperCase(), resolvedMajorGroup?.toUpperCase())
          : resolvedClassLevel || 'XII P1';
      await db.insert(students).values({
        id: `stu-${Date.now()}`,
        userId,
        nis: cleanId,
        nik: normalizedNik,
        name: cleanName,
        className: formattedClass,
        major: resolvedMajorGroup || 'P1',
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
      message:
        input.role === 'admin_industri'
          ? `Akun Admin Tempat Praktik ${cleanName} berhasil ditambahkan dengan kode unik ${cleanId}.`
          : `Akun ${cleanName} (${input.role}) berhasil ditambahkan dan aktif dengan sandi default "${defaultPass}".`,
    };
  } catch (error) {
    console.error('createUserBySuperAdminDb failed:', error);
    throw new Error('Gagal menambahkan pengguna baru.', { cause: error });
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

    const normalizedSettings: SystemSettings = {
      ...next,
      defaultRadiusMeters: Math.min(
        MAX_ATTENDANCE_RADIUS_METERS,
        Math.max(10, Math.round(Number(next.defaultRadiusMeters) || 150))
      ),
    };

    await db
      .insert(systemSettings)
      .values({ id: 'default', ...normalizedSettings })
      .onConflictDoUpdate({
        target: systemSettings.id,
        set: normalizedSettings,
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

export async function updateUserSocialLinksDb(
  actor: User,
  input: UserSocialLinksInput
): Promise<MutationResult & { socialLinks?: { instagramUrl: string | null; tiktokUrl: string | null; linkedinUrl: string | null; otherSocialUrl: string | null } }> {
  try {
    const check = sanitizeSocialLinksInput(input);
    if (!check.ok || !check.data) {
      return {
        ok: false,
        message: check.message || 'Tautan media sosial tidak valid.',
      };
    }

    await db
      .update(users)
      .set({
        instagramUrl: check.data.instagramUrl,
        tiktokUrl: check.data.tiktokUrl,
        linkedinUrl: check.data.linkedinUrl,
        otherSocialUrl: check.data.otherSocialUrl,
      })
      .where(eq(users.id, actor.id));

    await insertActivityLog(
      buildAuditEntry(actor, {
        action: 'Perbarui Link Media Sosial',
        module: 'Akun',
        recordId: actor.id,
        beforeData: [
          actor.instagramUrl ? 'IG' : null,
          actor.tiktokUrl ? 'TikTok' : null,
          actor.linkedinUrl ? 'LinkedIn' : null,
          actor.otherSocialUrl ? 'Lainnya' : null,
        ].filter(Boolean).join(', ') || 'Belum ada tautan',
        afterData: [
          check.data.instagramUrl ? 'IG' : null,
          check.data.tiktokUrl ? 'TikTok' : null,
          check.data.linkedinUrl ? 'LinkedIn' : null,
          check.data.otherSocialUrl ? 'Lainnya' : null,
        ].filter(Boolean).join(', ') || 'Dikosongkan',
        reason: 'Pembaruan tautan media sosial profil pengguna',
        result: 'Berhasil',
      })
    );

    return {
      ok: true,
      socialLinks: check.data,
      message: 'Tautan media sosial profil Anda berhasil disimpan.',
    };
  } catch (error) {
    console.error('updateUserSocialLinksDb failed:', error);
    throw new Error('Gagal menyimpan tautan media sosial ke Cloud SQL.', { cause: error });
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

    if (newPassword === DEFAULT_TEMP_PASSWORD) {
      return {
        ok: false,
        message: 'Kata sandi baru tidak boleh sama dengan kata sandi default sistem. Buat kata sandi pribadi yang unik.',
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
      .set({ passwordHash: hashPassword(newPassword), mustChangePassword: false })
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

    const [allTeachers, allLocs, allStudents] = await Promise.all([
      db.select().from(teachers),
      db.select().from(practiceLocations),
      db.select().from(students),
    ]);
    const existingNisSet = new Set(
      allStudents.map((s) => normalizeIdentityKey(s.nis))
    );
    const existingNikSet = new Set(
      allStudents.map((s) => s.nik).filter((v): v is string => Boolean(v))
    );
    for (const u of existingUsers) {
      if (u.role === 'siswa') {
        existingNisSet.add(normalizeIdentityKey(u.identityNumber));
      }
      if (u.nik) {
        existingNikSet.add(u.nik);
      }
    }

    const finalRowsToInsert = rowsToInsert.filter((row) => {
      if (row.role === 'siswa') {
        const nisKey = normalizeIdentityKey(row.identityNumber);
        if (existingNisSet.has(nisKey)) {
          allErrors.push(`NIS "${row.identityNumber}" (${row.name}) sudah terdaftar.`);
          return false;
        }
        if (row.nik && existingNikSet.has(row.nik)) {
          allErrors.push(`NIK "${row.nik}" (${row.name}) sudah terdaftar.`);
          return false;
        }
        existingNisSet.add(nisKey);
        if (row.nik) existingNikSet.add(row.nik);
      }
      return true;
    });

    if (finalRowsToInsert.length === 0) {
      return {
        ok: false,
        errors: allErrors,
        message: allErrors[0] || 'Tidak ada baris valid untuk diimpor.',
      };
    }

    const defaultTeacherId = allTeachers[0]?.id || 'tch-1';
    const defaultLocId = allLocs[0]?.id || 'loc-1';
    const ts = nowIso();
    let createdCount = 0;

    const assignedAdminCodes = existingUsers
      .filter((u) => u.role === 'admin_industri')
      .map((u) => u.identityNumber);

    for (let i = 0; i < finalRowsToInsert.length; i++) {
      const row = finalRowsToInsert[i];
      const uidSuffix = `${Date.now()}-${i}`;
      const newUserId = `usr-bulk-${uidSuffix}`;
      let resolvedId = row.identityNumber;
      if (row.role === 'admin_industri') {
        resolvedId = getNextAdminKeyCode(assignedAdminCodes);
        assignedAdminCodes.push(resolvedId);
      }
      await db.insert(users).values({
        id: newUserId,
        uid: null,
        name: row.name,
        email: row.email,
        phone: row.phone,
        passwordHash: hashPassword(row.defaultPassword),
        mustChangePassword: row.defaultPassword === DEFAULT_TEMP_PASSWORD,
        role: row.role,
        status: 'active',
        identityNumber: resolvedId,
        nik: row.nik ?? null,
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
          nik: row.nik ?? null,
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
    nik?: string | null;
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
    let cleanId = input.identityNumber.trim() || target.identityNumber;
    const cleanNewPassword = (input.newPassword ?? '').trim();
    if (cleanName.length < 3 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return { ok: false, message: 'Nama lengkap atau email tidak valid.' };
    }
    if (target.role === 'admin_industri' && !isCanonicalAdminKeyCode(cleanId)) {
      const adminRows = await db.select().from(users);
      cleanId = getNextAdminKeyCode(
        adminRows
          .filter((u) => u.role === 'admin_industri' && u.id !== target.id)
          .map((u) => u.identityNumber)
      );
    }
    if (cleanNewPassword.length > 0) {
      const passErr = validateStrongPassword(cleanNewPassword, 'Kata sandi baru');
      if (passErr) {
        return { ok: false, message: passErr };
      }
    }

    let nextNik: string | null | undefined = undefined;
    if (target.role === 'siswa' && input.nik !== undefined) {
      const nikCheck = validateStudentNik(input.nik, { required: false });
      if (!nikCheck.valid) {
        return { ok: false, message: nikCheck.error || 'Format NIK siswa tidak valid.' };
      }
      nextNik = nikCheck.normalized;
    }

    const [allUserRows, allStuRows] = await Promise.all([
      db.select().from(users),
      target.role === 'siswa' ? db.select().from(students) : Promise.resolve([]),
    ]);
    if (allUserRows.some((u) => u.id !== target.id && u.email.toLowerCase() === cleanEmail)) {
      return { ok: false, message: `Email ${cleanEmail} sudah dipakai oleh akun lain.` };
    }

    if (target.role === 'siswa') {
      const nisKey = normalizeIdentityKey(cleanId);
      const dupStuNis = allStuRows.find(
        (s) => s.userId !== target.id && normalizeIdentityKey(s.nis) === nisKey
      );
      const dupUserNis = allUserRows.find(
        (u) =>
          u.id !== target.id &&
          u.role === 'siswa' &&
          normalizeIdentityKey(u.identityNumber) === nisKey
      );
      if (dupStuNis || dupUserNis) {
        return {
          ok: false,
          message: `NIS siswa "${cleanId}" sudah dipakai oleh ${dupStuNis?.name ?? dupUserNis?.name}.`,
        };
      }
      if (nextNik) {
        const dupStuNik = allStuRows.find(
          (s) => s.userId !== target.id && s.nik === nextNik
        );
        const dupUserNik = allUserRows.find(
          (u) => u.id !== target.id && u.nik === nextNik
        );
        if (dupStuNik || dupUserNik) {
          return {
            ok: false,
            message: `NIK siswa "${nextNik}" sudah terdaftar atas nama ${dupStuNik?.name ?? dupUserNik?.name}. Satu NIK hanya boleh digunakan untuk satu siswa.`,
          };
        }
      }
    }

    await db
      .update(users)
      .set({
        name: cleanName,
        email: cleanEmail,
        phone: cleanPhone,
        identityNumber: cleanId,
        ...(nextNik !== undefined ? { nik: nextNik } : {}),
        ...(cleanNewPassword
          ? {
              passwordHash: hashPassword(cleanNewPassword),
              mustChangePassword: cleanNewPassword === DEFAULT_TEMP_PASSWORD,
            }
          : {}),
      })
      .where(eq(users.id, target.id));

    if (target.role === 'siswa') {
      const stu = allStuRows.find((s) => s.userId === target.id);
      if (stu) {
        await db
          .update(students)
          .set({
            name: cleanName,
            nis: cleanId,
            ...(nextNik !== undefined ? { nik: nextNik } : {}),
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
    await db.delete(teacherVisits);
    await db.delete(attendanceCorrections);
    await db.delete(attendanceValidations);
    await db.delete(attendanceRecords);
    await db.delete(leaveRequests);
    await db.delete(schedules);
    await db.delete(placements);
    await db.delete(warnings);
    await db.update(students).set({
      journalUnlockCount: 0,
      journalLockBypassDate: null,
      lastJournalUnlockBy: null,
    });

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
      teacherVisits: (records.teacherVisits as TeacherVisit[]) ?? [],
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
        nik: u.nik ?? null,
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
    await db.delete(teacherVisits);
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
    if (snap.students.length > 0) {
      await db
        .insert(students)
        .values(
          snap.students.map((s) => ({
            ...s,
            nik: s.nik ?? null,
            journalUnlockCount: Number(s.journalUnlockCount ?? 0),
            journalLockBypassDate: s.journalLockBypassDate ?? null,
            lastJournalUnlockBy: s.lastJournalUnlockBy ?? null,
          }))
        )
        .onConflictDoNothing();
    }
    if (snap.practiceLocations.length > 0) {
      await db
        .insert(practiceLocations)
        .values(
          snap.practiceLocations.map((l) => ({
            ...l,
            googleViewUrl: l.googleViewUrl ?? null,
            googlePhotoUrl: l.googlePhotoUrl ?? null,
            googleRating: l.googleRating ?? null,
            googleReviewCount: l.googleReviewCount ?? null,
            googleReviewSummary: l.googleReviewSummary ?? null,
            googlePlaceId: l.googlePlaceId ?? null,
            googlePhotosJson: Array.isArray(l.googlePhotos) ? l.googlePhotos : null,
            googleReviewsJson: Array.isArray(l.googleReviews) ? l.googleReviews : null,
            googleSyncedAt: l.googleSyncedAt ?? null,
          }))
        )
        .onConflictDoNothing();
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
      await db
        .insert(leaveRequests)
        .values(
          snap.leaveRequests.map((l) => ({
            ...l,
            attachmentUrl: l.attachmentUrl ?? null,
          }))
        )
        .onConflictDoNothing();
    }
    if (snap.dailyJournals.length > 0) {
      await db
        .insert(dailyJournals)
        .values(
          snap.dailyJournals.map((j) => ({
            ...j,
            periodStartDate: j.periodStartDate ?? j.date,
            periodEndDate: j.periodEndDate ?? addDaysIso(j.date, 4),
          }))
        )
        .onConflictDoNothing();
    }
    if (snap.journalReviews.length > 0) {
      await db.insert(journalReviews).values(snap.journalReviews).onConflictDoNothing();
    }
    if (Array.isArray(snap.teacherVisits) && snap.teacherVisits.length > 0) {
      await db
        .insert(teacherVisits)
        .values(
          snap.teacherVisits.map((v) => ({
            id: v.id,
            teacherId: v.teacherId,
            teacherUserId: v.teacherUserId,
            teacherName: v.teacherName,
            locationId: v.locationId,
            locationName: v.locationName,
            visitDate: v.visitDate,
            adminContactName: v.adminContactName,
            activityDescription: v.activityDescription,
            obstacles: v.obstacles,
            specialNotes: v.specialNotes,
            adminInterviewSummary: v.adminInterviewSummary,
            attachmentName: v.attachmentName ?? null,
            attachmentDataUrl: v.attachmentDataUrl ?? null,
            observationsJson: v.observations ?? [],
            createdAt: v.createdAt,
            updatedAt: v.updatedAt,
          }))
        )
        .onConflictDoNothing();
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

export async function updateStudentCvProfileDb(
  actor: User,
  input: StudentCvProfileInput
): Promise<MutationResult> {
  try {
    if (actor.role !== 'siswa') {
      return { ok: false, message: 'Hanya siswa yang dapat memperbarui profil identitas & CV siswa sendiri.' };
    }
    const sanitized = sanitizeStudentCvProfileInput(input);
    if (!sanitized.ok || !sanitized.data) {
      return { ok: false, message: sanitized.message || 'Data identitas & CV siswa belum lengkap.' };
    }

    const [studentRow] = await db
      .select()
      .from(students)
      .where(eq(students.userId, actor.id))
      .limit(1);
    if (!studentRow) {
      return { ok: false, message: 'Profil siswa belum terhubung dengan data induk sekolah.' };
    }

    const data = sanitized.data;
    const completedAt = nowIso();
    const beforeSnapshot = [
      `HP: ${actor.phone || '-'}`,
      `TTL: ${studentRow.birthPlace || '-'}, ${studentRow.birthDate || '-'}`,
      `JK: ${studentRow.gender || '-'}`,
      `Alamat: ${studentRow.address ? studentRow.address.slice(0, 60) : '-'}`,
    ].join(' | ');
    const afterSnapshot = [
      `HP: ${data.phone}`,
      `TTL: ${data.birthPlace}, ${data.birthDate}`,
      `JK: ${data.gender}`,
      `Alamat: ${data.address.slice(0, 60)}`,
    ].join(' | ');

    await db
      .update(users)
      .set({
        phone: data.phone,
        instagramUrl: data.instagramUrl,
        tiktokUrl: data.tiktokUrl,
        linkedinUrl: data.linkedinUrl,
        otherSocialUrl: data.otherSocialUrl,
      })
      .where(eq(users.id, actor.id));

    await db
      .update(students)
      .set({
        birthPlace: data.birthPlace,
        birthDate: data.birthDate,
        gender: data.gender,
        religion: data.religion,
        address: data.address,
        parentName: data.parentName,
        parentPhone: data.parentPhone,
        personalSummary: data.personalSummary,
        languages: data.languages,
        skills: data.skills,
        certifications: data.certifications,
        organizations: data.organizations,
        hobbies: data.hobbies,
        heightCm: data.heightCm,
        weightKg: data.weightKg,
        profileCompletedAt: completedAt,
      })
      .where(eq(students.id, studentRow.id));

    await insertActivityLog(
      buildAuditEntry(actor, {
        action: 'Pembaruan Identitas & CV Siswa',
        module: 'Akun',
        recordId: studentRow.id,
        beforeData: beforeSnapshot,
        afterData: afterSnapshot,
        reason: 'Melengkapi data identitas untuk Curriculum Vitae (CV) siswa',
        result: 'Berhasil',
      })
    );

    return {
      ok: true,
      message: 'Identitas lengkap & data Curriculum Vitae (CV) Anda berhasil disimpan.',
    };
  } catch (error) {
    console.error('updateStudentCvProfileDb failed:', error);
    throw new Error('Gagal menyimpan data identitas & CV siswa.', { cause: error });
  }
}


