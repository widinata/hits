import 'dotenv/config';
import express, { type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { eq } from 'drizzle-orm';
import { db } from './src/db/index.ts';
import {
  archiveSessionAndCleanDb,
  assignStudentTeacherDb,
  bulkCreateUsersDb,
  changeUserRoleDb,
  createManualWarningDb,
  createUserBySuperAdminDb,
  deleteAttendanceRecordDb,
  deleteDailyJournalRecordDb,
  deleteJournalReviewDb,
  deleteLocationShiftDb,
  deletePracticeLocationDb,
  deleteUserBySuperAdminDb,
  deleteValidationScoreDb,
  importMonthlySchedulesDb,
  performCheckOutDb,
  performGpsCheckInDb,
  recordAcademicYearBackupDb,
  refreshLocationQrDb,
  resetUserPasswordDb,
  respondToWarningDb,
  restoreSessionBackupDb,
  reviewCorrectionRequestDb,
  reviewJournalDb,
  reviewLeaveOrSickRequestDb,
  runAutoWarningScanDb,
  saveDailyJournalDb,
  saveLocationShiftDb,
  savePlacementDb,
  savePracticeLocationDb,
  sendEmailNotificationDigestDb,
  setActiveArchiveViewDb,
  submitAttendanceCorrectionDb,
  submitLeaveOrSickRequestDb,
  swapDailyShiftsDb,
  updateAttendanceRecordDb,
  updateDailyJournalRecordDb,
  updateDailyScheduleDb,
  updateJournalReviewDb,
  updateSystemSettingsDb,
  updateUserAccountStatusDb,
  updateUserAvatarDb,
  updateUserBySuperAdminDb,
  updateValidationScoreDb,
  updateWarningStatusDb,
  validateAttendanceAndEvaluateDb,
  validatePlacementByAdminDb,
  type MutationResult,
} from './src/db/mutations.ts';
import {
  ensureSeededIfEmpty,
  findUserRecordByEmail,
  findUserRecordById,
  getPublicDemoDirectory,
  getPublicHighlights,
  insertActivityLog,
  insertLoginLog,
  isArchiveReadOnlyActive,
  loadScopedDatabaseState,
  resetAllToSeedData,
} from './src/db/repository.ts';
import { users } from './src/db/schema.ts';
import { validateRegistrationFields } from './src/domain/rules.ts';
import type { RoleCode, User } from './src/domain/types.ts';
import { hashPassword, signSessionToken, verifyPassword } from './src/lib/security.ts';
import { requireAuth, type AuthRequest } from './src/middleware/auth.ts';

function requireRole(
  req: AuthRequest,
  res: Response,
  allowed: RoleCode[]
): User | null {
  const actor = req.authUser;
  if (!actor) {
    res.status(401).json({ ok: false, message: 'Autentikasi diperlukan.' });
    return null;
  }
  if (!allowed.includes(actor.role)) {
    res.status(403).json({
      ok: false,
      message: 'Anda tidak memiliki hak akses untuk tindakan ini.',
    });
    return null;
  }
  return actor;
}

async function sendMutationWithState(
  actor: User,
  res: Response,
  result: MutationResult
) {
  if (!result.ok) {
    return res.status(400).json(result);
  }
  const state = await loadScopedDatabaseState(actor);
  return res.json({ ...result, state, user: actor });
}

export function createApiApp(): express.Express {
  const app = express();
  app.use(express.json({ limit: '15mb' }));
  const allowedOrigins = (process.env.CORS_ORIGIN || '')
    .split(',')
    .map((s) => s.trim().replace(/\/+$/, ''))
    .filter(Boolean);
  const appUrlOrigin = process.env.APP_URL
    ? process.env.APP_URL.trim().replace(/\/+$/, '')
    : '';
  if (appUrlOrigin && !allowedOrigins.includes(appUrlOrigin)) {
    allowedOrigins.push(appUrlOrigin);
  }

  app.use((req, res, next) => {
    const rawOrigin = req.headers.origin;
    const normalizedOrigin = rawOrigin ? rawOrigin.replace(/\/+$/, '') : '';
    const isDevLocal =
      process.env.NODE_ENV !== 'production' ||
      normalizedOrigin.startsWith('http://localhost:') ||
      normalizedOrigin.startsWith('http://127.0.0.1:');

    if (
      normalizedOrigin &&
      (allowedOrigins.includes(normalizedOrigin) || isDevLocal)
    ) {
      res.setHeader('Access-Control-Allow-Origin', rawOrigin!);
      res.setHeader('Vary', 'Origin');
      res.setHeader(
        'Access-Control-Allow-Methods',
        'GET,POST,PATCH,PUT,DELETE,OPTIONS'
      );
      res.setHeader(
        'Access-Control-Allow-Headers',
        'Content-Type, Authorization'
      );
    }
    if (req.method === 'OPTIONS') {
      return res.sendStatus(204);
    }
    next();
  });
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.use('/api/actions', async (req, res, next) => {
    if (
      req.path === '/archives/activate-view' ||
      req.path === '/switch-demo-role'
    ) {
      return next();
    }
    const readOnly = await isArchiveReadOnlyActive();
    if (readOnly) {
      return res.status(403).json({
        ok: false,
        message:
          'Mode Pantau Arsip (Read-Only) sedang aktif. Data arsip tidak dapat diubah, ditambah, atau dihapus.',
      });
    }
    return next();
  });

  app.get('/api/public/highlights', async (_req, res) => {
    try {
      const highlights = await getPublicHighlights();
      return res.json({ ok: true, highlights });
    } catch (error: any) {
      return res.status(500).json({
        ok: false,
        message: error?.message || 'Gagal memuat ringkasan dasbor praktik.',
      });
    }
  });

  app.get('/api/auth/demo-directory', requireAuth, async (req: AuthRequest, res) => {
    const isAllowed =
      req.authUser?.role === 'super_admin' || Boolean(req.simOriginSuperAdminId);
    if (!isAllowed) {
      return res.status(403).json({
        ok: false,
        message: 'Daftar peran uji coba hanya dapat diakses oleh Super Admin.',
      });
    }
    try {
      const directory = await getPublicDemoDirectory();
      return res.json({ ok: true, directory });
    } catch (error: any) {
      return res.status(500).json({
        ok: false,
        message: error?.message || 'Gagal memuat daftar peran uji coba.',
      });
    }
  });

  app.post('/api/auth/login', async (req, res) => {
    try {
      await ensureSeededIfEmpty();
      const email = String(req.body?.email ?? '').trim().toLowerCase();
      const password = String(req.body?.password ?? '');
      const note = String(req.body?.note ?? 'Login kredensial berhasil');
      if (!email || !password) {
        return res.status(400).json({
          ok: false,
          message: 'Email dan kata sandi wajib diisi.',
        });
      }

      const userRow = await findUserRecordByEmail(email);
      const ts = new Date().toISOString().slice(0, 19);

      if (!userRow) {
        await insertLoginLog({
          id: `lin-${Date.now()}`,
          timestamp: ts,
          email,
          userName: 'Tidak Dikenal',
          role: 'unknown',
          status: 'Failed',
          ipAddress: req.ip || 'web-client',
          device: 'Web Browser',
          note: 'Email tidak terdaftar',
        });
        return res
          .status(401)
          .json({ ok: false, message: 'Email tidak terdaftar dalam sistem.' });
      }

      if (userRow.status === 'locked') {
        return res.status(403).json({
          ok: false,
          message:
            'Akun sedang dibekukan oleh Super Admin. Hubungi administrator sekolah.',
        });
      }
      if (userRow.status === 'pending_otp') {
        return res.status(403).json({
          ok: false,
          message: 'Akun belum menyelesaikan verifikasi OTP kontak.',
        });
      }
      if (userRow.status === 'pending_approval') {
        return res.status(403).json({
          ok: false,
          message:
            'Akun menunggu persetujuan Super Admin sebelum dapat digunakan.',
        });
      }

      if (!verifyPassword(password, userRow.passwordHash)) {
        await insertLoginLog({
          id: `lin-${Date.now()}`,
          timestamp: ts,
          email: userRow.email,
          userName: userRow.name,
          role: userRow.role as RoleCode,
          status: 'Failed',
          ipAddress: req.ip || 'web-client',
          device: 'Web Browser',
          note: 'Kata sandi tidak sesuai',
        });
        return res.status(401).json({ ok: false, message: 'Kata sandi salah.' });
      }

      const cleanUser: User = {
        id: userRow.id,
        name: userRow.name,
        email: userRow.email,
        phone: userRow.phone,
        passwordHash: '',
        role: userRow.role as RoleCode,
        status: userRow.status as User['status'],
        identityNumber: userRow.identityNumber,
        otpVerified: userRow.otpVerified,
        avatarUrl: userRow.avatarUrl ?? null,
        createdAt: userRow.createdAt,
      };

      const token = signSessionToken({
        userId: cleanUser.id,
        role: cleanUser.role,
        email: cleanUser.email,
      });

      await insertLoginLog({
        id: `lin-${Date.now()}`,
        timestamp: ts,
        email: cleanUser.email,
        userName: cleanUser.name,
        role: cleanUser.role,
        status: 'Success',
        ipAddress: req.ip || 'web-client',
        device: 'Web Browser',
        note,
      });

      await insertActivityLog({
        id: `log-${Date.now()}`,
        timestamp: ts,
        userId: cleanUser.id,
        userName: cleanUser.name,
        userRole: cleanUser.role,
        action: 'Login Pengguna',
        module: 'Akun',
        recordId: cleanUser.id,
        beforeData: null,
        afterData: `Role: ${cleanUser.role}`,
        reason: 'Autentikasi pengguna ke sistem Cloud SQL',
        ipAddress: req.ip || 'web-client',
        device: 'Web Browser',
        result: 'Berhasil',
      });

      const state = await loadScopedDatabaseState(cleanUser);
      return res.json({
        ok: true,
        message: `Selamat datang, ${cleanUser.name}.`,
        token,
        user: cleanUser,
        state,
      });
    } catch (error: any) {
      console.error('Login error:', error);
      return res.status(500).json({
        ok: false,
        message: error?.message || 'Gagal melakukan autentikasi.',
      });
    }
  });

  app.post('/api/auth/register', async (req, res) => {
    try {
      await ensureSeededIfEmpty();
      const rawRole = String(req.body?.role ?? 'siswa');
      if (rawRole !== 'siswa' && rawRole !== 'guru' && rawRole !== 'admin_industri') {
        return res.status(400).json({
          ok: false,
          message: 'Peran pendaftaran tidak diizinkan.',
        });
      }

      const input = {
        name: String(req.body?.name ?? ''),
        email: String(req.body?.email ?? ''),
        phone: String(req.body?.phone ?? ''),
        password: String(req.body?.password ?? ''),
        identityNumber: String(req.body?.identityNumber ?? ''),
        role: rawRole as RoleCode,
      };

      const validationErr = validateRegistrationFields(input);
      if (validationErr) {
        return res.status(400).json({ ok: false, message: validationErr });
      }

      const existing = await findUserRecordByEmail(input.email);
      if (existing) {
        return res
          .status(400)
          .json({ ok: false, message: 'Email sudah terdaftar di sistem.' });
      }

      const newUserId = `usr-${Date.now()}`;
      const ts = new Date().toISOString().slice(0, 19);
      await db.insert(users).values({
        id: newUserId,
        uid: null,
        name: input.name.trim(),
        email: input.email.trim().toLowerCase(),
        phone: input.phone.trim(),
        passwordHash: hashPassword(input.password),
        role: input.role,
        status: 'pending_otp',
        identityNumber: input.identityNumber.trim(),
        otpVerified: false,
        createdAt: ts,
      });

      await insertActivityLog({
        id: `log-${Date.now()}`,
        timestamp: ts,
        userId: newUserId,
        userName: input.name.trim(),
        userRole: input.role,
        action: 'Registrasi Akun Baru',
        module: 'Akun',
        recordId: newUserId,
        beforeData: null,
        afterData: `Role diminta: ${input.role} · Status: pending_otp`,
        reason: 'Pendaftaran mandiri pengguna',
        ipAddress: req.ip || 'web-client',
        device: 'Web Browser',
        result: 'Berhasil',
      });

      return res.json({
        ok: true,
        message: 'Pendaftaran tercatat. Lanjutkan verifikasi OTP kode 123456.',
        pendingUserId: newUserId,
      });
    } catch (error: any) {
      console.error('Register error:', error);
      return res.status(500).json({
        ok: false,
        message: error?.message || 'Gagal mendaftarkan akun baru.',
      });
    }
  });

  app.post('/api/auth/verify-otp', async (req, res) => {
    try {
      const userId = String(req.body?.userId ?? '');
      const otpCode = String(req.body?.otpCode ?? '');
      if (otpCode.trim() !== '123456') {
        return res.status(400).json({
          ok: false,
          message: 'Kode OTP tidak valid. Gunakan kode uji 123456.',
        });
      }
      const target = await findUserRecordById(userId);
      if (!target) {
        return res.status(404).json({ ok: false, message: 'Akun tidak ditemukan.' });
      }

      await db
        .update(users)
        .set({ otpVerified: true, status: 'pending_approval' })
        .where(eq(users.id, userId));

      await insertActivityLog({
        id: `log-${Date.now()}`,
        timestamp: new Date().toISOString().slice(0, 19),
        userId: target.id,
        userName: target.name,
        userRole: target.role as RoleCode,
        action: 'Verifikasi OTP Kontak',
        module: 'Akun',
        recordId: userId,
        beforeData: 'pending_otp',
        afterData: 'pending_approval (menunggu persetujuan Super Admin)',
        reason: 'Konfirmasi kepemilikan email/HP',
        ipAddress: req.ip || 'web-client',
        device: 'Web Browser',
        result: 'Berhasil',
      });

      return res.json({
        ok: true,
        message:
          'Verifikasi OTP berhasil. Akun kini menunggu persetujuan Super Admin.',
      });
    } catch (error: any) {
      console.error('Verify OTP error:', error);
      return res.status(500).json({
        ok: false,
        message: error?.message || 'Gagal memverifikasi OTP.',
      });
    }
  });

  app.get('/api/state', requireAuth, async (req: AuthRequest, res) => {
    try {
      const actor = req.authUser!;
      const state = await loadScopedDatabaseState(actor);
      res.json({
        ok: true,
        user: actor,
        state,
        simOriginSuperAdminId: req.simOriginSuperAdminId ?? null,
      });
    } catch (error: any) {
      res.status(500).json({
        ok: false,
        message: error?.message || 'Gagal memuat data sistem.',
      });
    }
  });

  app.post('/api/actions/switch-demo-role', requireAuth, async (req: AuthRequest, res) => {
    const actor = req.authUser!;
    const isAllowed =
      actor.role === 'super_admin' || Boolean(req.simOriginSuperAdminId);
    if (!isAllowed) {
      return res.status(403).json({
        ok: false,
        message: 'Peran uji coba hanya dapat diakses oleh Super Admin.',
      });
    }

    try {
      await ensureSeededIfEmpty();
      const targetUserId = String(req.body?.targetUserId ?? '').trim();
      const originAdminId = req.simOriginSuperAdminId ?? actor.id;
      const allowedDemoIds = new Set([
        'usr-sis-1',
        'usr-ind-1',
        'usr-guru-1',
        'usr-guru-2',
        'usr-guru-3',
        'usr-super',
        originAdminId,
      ]);

      if (!targetUserId || !allowedDemoIds.has(targetUserId)) {
        return res.status(400).json({
          ok: false,
          message: 'Akun peran uji coba tidak valid.',
        });
      }

      const targetRow = await findUserRecordById(targetUserId);
      if (!targetRow || targetRow.status !== 'active') {
        return res.status(404).json({
          ok: false,
          message: 'Akun target simulasi tidak aktif atau tidak ditemukan.',
        });
      }

      const cleanTarget: User = {
        id: targetRow.id,
        name: targetRow.name,
        email: targetRow.email,
        phone: targetRow.phone,
        passwordHash: '',
        role: targetRow.role as RoleCode,
        status: targetRow.status as User['status'],
        identityNumber: targetRow.identityNumber,
        otpVerified: targetRow.otpVerified,
        avatarUrl: targetRow.avatarUrl ?? null,
        createdAt: targetRow.createdAt,
      };

      const returningToOrigin = cleanTarget.id === originAdminId;
      const nextToken = signSessionToken({
        userId: cleanTarget.id,
        role: cleanTarget.role,
        email: cleanTarget.email,
        simOriginSuperAdminId: returningToOrigin ? undefined : originAdminId,
      });

      const ts = new Date().toISOString().slice(0, 19);
      await insertActivityLog({
        id: `log-${Date.now()}`,
        timestamp: ts,
        userId: originAdminId,
        userName: actor.name,
        userRole: actor.role,
        action: returningToOrigin
          ? 'Kembali ke Akun Super Admin'
          : `Simulasi Peran Uji Coba (${cleanTarget.role})`,
        module: 'Akun',
        recordId: cleanTarget.id,
        beforeData: `Aktif: ${actor.name} (${actor.role})`,
        afterData: `Tampilan: ${cleanTarget.name} (${cleanTarget.role})`,
        reason: 'Pengujian alur kerja peran oleh Super Admin',
        ipAddress: req.ip || 'web-client',
        device: 'Web Browser',
        result: 'Berhasil',
        isFlagged: !returningToOrigin,
        flagLabel: returningToOrigin ? undefined : 'Simulasi Peran',
      });

      const state = await loadScopedDatabaseState(cleanTarget);
      return res.json({
        ok: true,
        message: returningToOrigin
          ? `Kembali ke akun Super Admin (${cleanTarget.name}).`
          : `Mode uji coba aktif sebagai ${cleanTarget.name} (${cleanTarget.role}).`,
        token: nextToken,
        user: cleanTarget,
        state,
        simOriginSuperAdminId: returningToOrigin ? null : originAdminId,
      });
    } catch (error: any) {
      console.error('Switch demo role error:', error);
      return res.status(500).json({
        ok: false,
        message: error?.message || 'Gagal berpindah peran uji coba.',
      });
    }
  });

  app.post('/api/auth/logout', requireAuth, async (req: AuthRequest, res) => {
    try {
      const actor = req.authUser!;
      await insertActivityLog({
        id: `log-${Date.now()}`,
        timestamp: new Date().toISOString().slice(0, 19),
        userId: actor.id,
        userName: actor.name,
        userRole: actor.role,
        action: 'Logout Pengguna',
        module: 'Akun',
        recordId: actor.id,
        beforeData: 'Sesi aktif',
        afterData: 'Sesi ditutup',
        reason: 'Keluar dari aplikasi',
        ipAddress: req.ip || 'web-client',
        device: 'Web Browser',
        result: 'Berhasil',
      });
      res.json({ ok: true });
    } catch {
      res.json({ ok: true });
    }
  });

  app.post('/api/actions/check-in', requireAuth, async (req: AuthRequest, res) => {
    const actor = requireRole(req, res, ['siswa']);
    if (!actor) return;
    try {
      const result = await performGpsCheckInDb(actor, req.body);
      return await sendMutationWithState(actor, res, result);
    } catch (error: any) {
      return res.status(500).json({ ok: false, message: error.message });
    }
  });

  app.post('/api/actions/check-out', requireAuth, async (req: AuthRequest, res) => {
    const actor = requireRole(req, res, ['siswa']);
    if (!actor) return;
    try {
      const result = await performCheckOutDb(
        actor,
        String(req.body?.attendanceId ?? ''),
        req.body?.customTime
      );
      return await sendMutationWithState(actor, res, result);
    } catch (error: any) {
      return res.status(500).json({ ok: false, message: error.message });
    }
  });

  app.post('/api/actions/corrections', requireAuth, async (req: AuthRequest, res) => {
    const actor = requireRole(req, res, ['siswa']);
    if (!actor) return;
    try {
      const result = await submitAttendanceCorrectionDb(actor, req.body);
      return await sendMutationWithState(actor, res, result);
    } catch (error: any) {
      return res.status(500).json({ ok: false, message: error.message });
    }
  });

  app.post('/api/actions/leave-requests', requireAuth, async (req: AuthRequest, res) => {
    const actor = requireRole(req, res, ['siswa']);
    if (!actor) return;
    try {
      const result = await submitLeaveOrSickRequestDb(actor, req.body);
      return await sendMutationWithState(actor, res, result);
    } catch (error: any) {
      return res.status(500).json({ ok: false, message: error.message });
    }
  });

  app.post(
    '/api/actions/leave-requests/:id/review',
    requireAuth,
    async (req: AuthRequest, res) => {
      const actor = requireRole(req, res, ['admin_industri', 'guru', 'super_admin']);
      if (!actor) return;
      try {
        const result = await reviewLeaveOrSickRequestDb(
          actor,
          String(req.params.id),
          req.body?.decision,
          String(req.body?.note ?? '')
        );
        return await sendMutationWithState(actor, res, result);
      } catch (error: any) {
        return res.status(500).json({ ok: false, message: error.message });
      }
    }
  );

  app.post('/api/actions/journals', requireAuth, async (req: AuthRequest, res) => {
    const actor = requireRole(req, res, ['siswa']);
    if (!actor) return;
    try {
      const result = await saveDailyJournalDb(actor, req.body);
      return await sendMutationWithState(actor, res, result);
    } catch (error: any) {
      return res.status(500).json({ ok: false, message: error.message });
    }
  });

  app.post(
    '/api/actions/journals/:id/review',
    requireAuth,
    async (req: AuthRequest, res) => {
      const actor = requireRole(req, res, ['admin_industri', 'guru', 'super_admin']);
      if (!actor) return;
      try {
        const result = await reviewJournalDb(actor, {
          ...req.body,
          journalId: String(req.params.id),
        });
        return await sendMutationWithState(actor, res, result);
      } catch (error: any) {
        return res.status(500).json({ ok: false, message: error.message });
      }
    }
  );

  app.post('/api/actions/validations', requireAuth, async (req: AuthRequest, res) => {
    const actor = requireRole(req, res, ['admin_industri', 'super_admin']);
    if (!actor) return;
    try {
      const result = await validateAttendanceAndEvaluateDb(actor, req.body);
      return await sendMutationWithState(actor, res, result);
    } catch (error: any) {
      return res.status(500).json({ ok: false, message: error.message });
    }
  });

  app.post(
    '/api/actions/corrections/:id/review',
    requireAuth,
    async (req: AuthRequest, res) => {
      const actor = requireRole(req, res, ['admin_industri', 'guru', 'super_admin']);
      if (!actor) return;
      try {
        const result = await reviewCorrectionRequestDb(
          actor,
          String(req.params.id),
          req.body?.decision,
          String(req.body?.note ?? '')
        );
        return await sendMutationWithState(actor, res, result);
      } catch (error: any) {
        return res.status(500).json({ ok: false, message: error.message });
      }
    }
  );

  app.post(
    '/api/actions/locations/:id/refresh-qr',
    requireAuth,
    async (req: AuthRequest, res) => {
      const actor = requireRole(req, res, ['admin_industri', 'super_admin']);
      if (!actor) return;
      try {
        const result = await refreshLocationQrDb(actor, String(req.params.id));
        return await sendMutationWithState(actor, res, result);
      } catch (error: any) {
        return res.status(500).json({ ok: false, message: error.message });
      }
    }
  );

  app.post(
    '/api/actions/warnings/:id/status',
    requireAuth,
    async (req: AuthRequest, res) => {
      const actor = requireRole(req, res, ['guru', 'admin_industri', 'super_admin']);
      if (!actor) return;
      try {
        const result = await updateWarningStatusDb(actor, {
          warningId: String(req.params.id),
          nextStatus: req.body?.nextStatus,
          followUpNotes: String(req.body?.followUpNotes ?? ''),
        });
        return await sendMutationWithState(actor, res, result);
      } catch (error: any) {
        return res.status(500).json({ ok: false, message: error.message });
      }
    }
  );

  app.post(
    '/api/actions/warnings/:id/respond',
    requireAuth,
    async (req: AuthRequest, res) => {
      const actor = requireRole(req, res, ['siswa']);
      if (!actor) return;
      try {
        const result = await respondToWarningDb(
          actor,
          String(req.params.id),
          String(req.body?.responseText ?? '')
        );
        return await sendMutationWithState(actor, res, result);
      } catch (error: any) {
        return res.status(500).json({ ok: false, message: error.message });
      }
    }
  );

  app.post('/api/actions/warnings/scan', requireAuth, async (req: AuthRequest, res) => {
    const actor = requireRole(req, res, ['guru', 'super_admin']);
    if (!actor) return;
    try {
      const result = await runAutoWarningScanDb(actor);
      return await sendMutationWithState(actor, res, result);
    } catch (error: any) {
      return res.status(500).json({ ok: false, message: error.message });
    }
  });

  app.post('/api/actions/warnings', requireAuth, async (req: AuthRequest, res) => {
    const actor = requireRole(req, res, ['guru', 'admin_industri', 'super_admin']);
    if (!actor) return;
    try {
      const result = await createManualWarningDb(actor, req.body);
      return await sendMutationWithState(actor, res, result);
    } catch (error: any) {
      return res.status(500).json({ ok: false, message: error.message });
    }
  });

  app.post(
    '/api/actions/schedules/import',
    requireAuth,
    async (req: AuthRequest, res) => {
      const actor = requireRole(req, res, ['admin_industri', 'guru', 'super_admin']);
      if (!actor) return;
      try {
        const result = await importMonthlySchedulesDb(
          actor,
          Array.isArray(req.body?.rows) ? req.body.rows : [],
          String(req.body?.sourceFileName ?? 'jadwal.csv')
        );
        return await sendMutationWithState(actor, res, result);
      } catch (error: any) {
        return res.status(500).json({ ok: false, message: error.message });
      }
    }
  );

  app.patch(
    '/api/actions/schedules/:id',
    requireAuth,
    async (req: AuthRequest, res) => {
      const actor = requireRole(req, res, ['admin_industri', 'guru', 'super_admin']);
      if (!actor) return;
      try {
        const result = await updateDailyScheduleDb(actor, {
          ...req.body,
          scheduleId: String(req.params.id),
        });
        return await sendMutationWithState(actor, res, result);
      } catch (error: any) {
        return res.status(500).json({ ok: false, message: error.message });
      }
    }
  );

  app.post('/api/actions/schedules/swap', requireAuth, async (req: AuthRequest, res) => {
    const actor = requireRole(req, res, ['admin_industri', 'guru', 'super_admin']);
    if (!actor) return;
    try {
      const result = await swapDailyShiftsDb(
        actor,
        String(req.body?.scheduleIdA ?? ''),
        String(req.body?.scheduleIdB ?? ''),
        String(req.body?.reason ?? '')
      );
      return await sendMutationWithState(actor, res, result);
    } catch (error: any) {
      return res.status(500).json({ ok: false, message: error.message });
    }
  });

  app.post('/api/actions/location-shifts', requireAuth, async (req: AuthRequest, res) => {
    const actor = requireRole(req, res, ['admin_industri', 'guru', 'super_admin']);
    if (!actor) return;
    try {
      const result = await saveLocationShiftDb(actor, req.body);
      return await sendMutationWithState(actor, res, result);
    } catch (error: any) {
      return res.status(500).json({ ok: false, message: error.message });
    }
  });

  app.delete('/api/actions/location-shifts/:id', requireAuth, async (req: AuthRequest, res) => {
    const actor = requireRole(req, res, ['admin_industri', 'guru', 'super_admin']);
    if (!actor) return;
    try {
      const result = await deleteLocationShiftDb(actor, String(req.params.id));
      return await sendMutationWithState(actor, res, result);
    } catch (error: any) {
      return res.status(500).json({ ok: false, message: error.message });
    }
  });

  app.post('/api/actions/users/bulk', requireAuth, async (req: AuthRequest, res) => {
    const actor = requireRole(req, res, ['super_admin']);
    if (!actor) return;
    try {
      const result = await bulkCreateUsersDb(actor, {
        rawText: String(req.body?.rawText ?? ''),
        defaultPassword: req.body?.defaultPassword ? String(req.body.defaultPassword) : undefined,
      });
      return await sendMutationWithState(actor, res, result);
    } catch (error: any) {
      return res.status(500).json({ ok: false, message: error.message });
    }
  });

  app.post('/api/actions/users', requireAuth, async (req: AuthRequest, res) => {
    const actor = requireRole(req, res, ['super_admin']);
    if (!actor) return;
    try {
      const result = await createUserBySuperAdminDb(actor, req.body);
      return await sendMutationWithState(actor, res, result);
    } catch (error: any) {
      return res.status(500).json({ ok: false, message: error.message });
    }
  });

  app.patch('/api/actions/users/:id/status', requireAuth, async (req: AuthRequest, res) => {
    const actor = requireRole(req, res, ['super_admin']);
    if (!actor) return;
    try {
      const result = await updateUserAccountStatusDb(
        actor,
        String(req.params.id),
        req.body?.nextStatus,
        String(req.body?.reason ?? ''),
        req.body?.bindLocationId
      );
      return await sendMutationWithState(actor, res, result);
    } catch (error: any) {
      return res.status(500).json({ ok: false, message: error.message });
    }
  });

  app.patch('/api/actions/users/:id/role', requireAuth, async (req: AuthRequest, res) => {
    const actor = requireRole(req, res, ['super_admin']);
    if (!actor) return;
    try {
      const result = await changeUserRoleDb(
        actor,
        String(req.params.id),
        req.body?.nextRole,
        String(req.body?.reason ?? '')
      );
      return await sendMutationWithState(actor, res, result);
    } catch (error: any) {
      return res.status(500).json({ ok: false, message: error.message });
    }
  });

  app.post(
    '/api/actions/users/:id/reset-password',
    requireAuth,
    async (req: AuthRequest, res) => {
      const actor = requireRole(req, res, ['super_admin']);
      if (!actor) return;
      try {
        const result = await resetUserPasswordDb(actor, String(req.params.id));
        return await sendMutationWithState(actor, res, result);
      } catch (error: any) {
        return res.status(500).json({ ok: false, message: error.message });
      }
    }
  );

  app.patch('/api/actions/users/:id', requireAuth, async (req: AuthRequest, res) => {
    const actor = requireRole(req, res, ['super_admin']);
    if (!actor) return;
    try {
      const result = await updateUserBySuperAdminDb(actor, String(req.params.id), req.body);
      return await sendMutationWithState(actor, res, result);
    } catch (error: any) {
      return res.status(500).json({ ok: false, message: error.message });
    }
  });

  app.delete('/api/actions/users/:id', requireAuth, async (req: AuthRequest, res) => {
    const actor = requireRole(req, res, ['super_admin']);
    if (!actor) return;
    try {
      const result = await deleteUserBySuperAdminDb(
        actor,
        String(req.params.id),
        String(req.body?.reason ?? '')
      );
      return await sendMutationWithState(actor, res, result);
    } catch (error: any) {
      return res.status(500).json({ ok: false, message: error.message });
    }
  });

  app.post(
    '/api/actions/students/:id/assign-teacher',
    requireAuth,
    async (req: AuthRequest, res) => {
      const actor = requireRole(req, res, ['guru', 'super_admin']);
      if (!actor) return;
      try {
        const result = await assignStudentTeacherDb(actor, {
          studentId: String(req.params.id),
          teacherId: req.body?.teacherId ? String(req.body.teacherId) : undefined,
        });
        return await sendMutationWithState(actor, res, result);
      } catch (error: any) {
        return res.status(500).json({ ok: false, message: error.message });
      }
    }
  );

  app.post('/api/actions/locations', requireAuth, async (req: AuthRequest, res) => {
    const actor = requireRole(req, res, ['admin_industri', 'super_admin']);
    if (!actor) return;
    try {
      const result = await savePracticeLocationDb(actor, req.body);
      return await sendMutationWithState(actor, res, result);
    } catch (error: any) {
      return res.status(500).json({ ok: false, message: error.message });
    }
  });

  app.delete('/api/actions/locations/:id', requireAuth, async (req: AuthRequest, res) => {
    const actor = requireRole(req, res, ['super_admin']);
    if (!actor) return;
    try {
      const result = await deletePracticeLocationDb(actor, String(req.params.id), {
        force: Boolean(req.body?.force),
        reason: req.body?.reason ? String(req.body.reason) : undefined,
      });
      return await sendMutationWithState(actor, res, result);
    } catch (error: any) {
      return res.status(500).json({ ok: false, message: error.message });
    }
  });

  app.post('/api/actions/placements', requireAuth, async (req: AuthRequest, res) => {
    const actor = requireRole(req, res, ['admin_industri', 'guru', 'super_admin']);
    if (!actor) return;
    try {
      const result = await savePlacementDb(actor, req.body);
      return await sendMutationWithState(actor, res, result);
    } catch (error: any) {
      return res.status(500).json({ ok: false, message: error.message });
    }
  });

  app.post(
    '/api/actions/placements/:id/validate',
    requireAuth,
    async (req: AuthRequest, res) => {
      const actor = requireRole(req, res, ['admin_industri', 'super_admin']);
      if (!actor) return;
      try {
        const result = await validatePlacementByAdminDb(actor, {
          placementId: String(req.params.id),
          decision: req.body?.decision === 'Ditolak' ? 'Ditolak' : 'Aktif',
          note: req.body?.note ? String(req.body.note) : undefined,
        });
        return await sendMutationWithState(actor, res, result);
      } catch (error: any) {
        return res.status(500).json({ ok: false, message: error.message });
      }
    }
  );

  app.patch('/api/actions/attendance/:id', requireAuth, async (req: AuthRequest, res) => {
    const actor = requireRole(req, res, ['guru', 'admin_industri', 'super_admin']);
    if (!actor) return;
    try {
      const result = await updateAttendanceRecordDb(actor, {
        ...req.body,
        attendanceId: String(req.params.id),
      });
      return await sendMutationWithState(actor, res, result);
    } catch (error: any) {
      return res.status(500).json({ ok: false, message: error.message });
    }
  });

  app.delete('/api/actions/attendance/:id', requireAuth, async (req: AuthRequest, res) => {
    const actor = requireRole(req, res, ['guru', 'admin_industri', 'super_admin']);
    if (!actor) return;
    try {
      const result = await deleteAttendanceRecordDb(
        actor,
        String(req.params.id),
        String(req.body?.reason ?? '')
      );
      return await sendMutationWithState(actor, res, result);
    } catch (error: any) {
      return res.status(500).json({ ok: false, message: error.message });
    }
  });

  app.patch('/api/actions/journals/:id', requireAuth, async (req: AuthRequest, res) => {
    const actor = requireRole(req, res, ['guru', 'admin_industri', 'super_admin']);
    if (!actor) return;
    try {
      const result = await updateDailyJournalRecordDb(actor, {
        ...req.body,
        journalId: String(req.params.id),
      });
      return await sendMutationWithState(actor, res, result);
    } catch (error: any) {
      return res.status(500).json({ ok: false, message: error.message });
    }
  });

  app.delete('/api/actions/journals/:id', requireAuth, async (req: AuthRequest, res) => {
    const actor = requireRole(req, res, ['guru', 'admin_industri', 'super_admin']);
    if (!actor) return;
    try {
      const result = await deleteDailyJournalRecordDb(
        actor,
        String(req.params.id),
        String(req.body?.reason ?? '')
      );
      return await sendMutationWithState(actor, res, result);
    } catch (error: any) {
      return res.status(500).json({ ok: false, message: error.message });
    }
  });

  app.patch('/api/actions/validations/:id', requireAuth, async (req: AuthRequest, res) => {
    const actor = requireRole(req, res, ['guru', 'admin_industri', 'super_admin']);
    if (!actor) return;
    try {
      const result = await updateValidationScoreDb(actor, {
        ...req.body,
        validationId: String(req.params.id),
      });
      return await sendMutationWithState(actor, res, result);
    } catch (error: any) {
      return res.status(500).json({ ok: false, message: error.message });
    }
  });

  app.delete('/api/actions/validations/:id', requireAuth, async (req: AuthRequest, res) => {
    const actor = requireRole(req, res, ['guru', 'admin_industri', 'super_admin']);
    if (!actor) return;
    try {
      const result = await deleteValidationScoreDb(
        actor,
        String(req.params.id),
        String(req.body?.reason ?? '')
      );
      return await sendMutationWithState(actor, res, result);
    } catch (error: any) {
      return res.status(500).json({ ok: false, message: error.message });
    }
  });

  app.patch('/api/actions/journal-reviews/:id', requireAuth, async (req: AuthRequest, res) => {
    const actor = requireRole(req, res, ['guru', 'admin_industri', 'super_admin']);
    if (!actor) return;
    try {
      const result = await updateJournalReviewDb(actor, {
        ...req.body,
        reviewId: String(req.params.id),
      });
      return await sendMutationWithState(actor, res, result);
    } catch (error: any) {
      return res.status(500).json({ ok: false, message: error.message });
    }
  });

  app.delete('/api/actions/journal-reviews/:id', requireAuth, async (req: AuthRequest, res) => {
    const actor = requireRole(req, res, ['guru', 'admin_industri', 'super_admin']);
    if (!actor) return;
    try {
      const result = await deleteJournalReviewDb(
        actor,
        String(req.params.id),
        String(req.body?.reason ?? '')
      );
      return await sendMutationWithState(actor, res, result);
    } catch (error: any) {
      return res.status(500).json({ ok: false, message: error.message });
    }
  });

  app.post('/api/actions/archives/create-and-clean', requireAuth, async (req: AuthRequest, res) => {
    const actor = requireRole(req, res, ['super_admin']);
    if (!actor) return;
    try {
      const result = await archiveSessionAndCleanDb(actor, {
        title: String(req.body?.title ?? ''),
        academicYear: String(req.body?.academicYear ?? ''),
      });
      return await sendMutationWithState(actor, res, result);
    } catch (error: any) {
      return res.status(500).json({ ok: false, message: error.message });
    }
  });

  app.post('/api/actions/archives/restore', requireAuth, async (req: AuthRequest, res) => {
    const actor = requireRole(req, res, ['super_admin']);
    if (!actor) return;
    try {
      const result = await restoreSessionBackupDb(actor, {
        archiveId: req.body?.archiveId ? String(req.body.archiveId) : undefined,
        snapshotData:
          req.body?.snapshotData && typeof req.body.snapshotData === 'object'
            ? req.body.snapshotData
            : undefined,
      });
      return await sendMutationWithState(actor, res, result);
    } catch (error: any) {
      return res.status(500).json({ ok: false, message: error.message });
    }
  });

  app.post('/api/actions/archives/activate-view', requireAuth, async (req: AuthRequest, res) => {
    const actor = requireRole(req, res, ['super_admin']);
    if (!actor) return;
    try {
      const archiveId = req.body?.archiveId ? String(req.body.archiveId) : null;
      const result = await setActiveArchiveViewDb(actor, archiveId);
      return await sendMutationWithState(actor, res, result);
    } catch (error: any) {
      return res.status(500).json({ ok: false, message: error.message });
    }
  });

  app.put('/api/actions/settings', requireAuth, async (req: AuthRequest, res) => {
    const actor = requireRole(req, res, ['super_admin']);
    if (!actor) return;
    try {
      const result = await updateSystemSettingsDb(
        actor,
        req.body?.next,
        String(req.body?.reason ?? '')
      );
      return await sendMutationWithState(actor, res, result);
    } catch (error: any) {
      return res.status(500).json({ ok: false, message: error.message });
    }
  });

  app.post('/api/actions/backups/academic-year', requireAuth, async (req: AuthRequest, res) => {
    const actor = requireRole(req, res, ['super_admin']);
    if (!actor) return;
    try {
      const result = await recordAcademicYearBackupDb(actor, {
        academicYear: String(req.body?.academicYear ?? ''),
        format: req.body?.format === 'CSV' ? 'CSV' : 'JSON',
        summaryText: String(req.body?.summaryText ?? ''),
      });
      return await sendMutationWithState(actor, res, result);
    } catch (error: any) {
      return res.status(500).json({ ok: false, message: error.message });
    }
  });

  app.post('/api/actions/notifications/send-email', requireAuth, async (req: AuthRequest, res) => {
    const actor = requireRole(req, res, ['siswa', 'admin_industri', 'guru', 'super_admin']);
    if (!actor) return;
    try {
      const result = await sendEmailNotificationDigestDb(actor, {
        targetEmail: req.body?.targetEmail ? String(req.body.targetEmail) : undefined,
        subject: String(req.body?.subject ?? ''),
        summaryLines: Array.isArray(req.body?.summaryLines) ? req.body.summaryLines : [],
      });
      return await sendMutationWithState(actor, res, result);
    } catch (error: any) {
      return res.status(500).json({ ok: false, message: error.message });
    }
  });

  app.patch('/api/actions/profile/avatar', requireAuth, async (req: AuthRequest, res) => {
    const actor = requireRole(req, res, ['siswa', 'admin_industri', 'guru', 'super_admin']);
    if (!actor) return;
    try {
      const rawAvatar =
        typeof req.body?.avatarUrl === 'string' ? req.body.avatarUrl : null;
      const result = await updateUserAvatarDb(actor, rawAvatar);
      if (!result.ok) {
        return res.status(400).json(result);
      }
      const updatedActor: User = { ...actor, avatarUrl: result.avatarUrl ?? null };
      return await sendMutationWithState(updatedActor, res, result);
    } catch (error: any) {
      return res.status(500).json({ ok: false, message: error.message });
    }
  });

  app.post('/api/actions/reset-demo', requireAuth, async (req: AuthRequest, res) => {
    const actor = requireRole(req, res, ['super_admin']);
    if (!actor) return;
    try {
      await resetAllToSeedData();
      const state = await loadScopedDatabaseState(actor);
      return res.json({
        ok: true,
        message: 'Database Cloud SQL direset ke data awal Program HITS.',
        state,
        user: actor,
      });
    } catch (error: any) {
      return res.status(500).json({ ok: false, message: error.message });
    }
  });

  app.use('/api', (_req, res) => {
    res.status(404).json({ ok: false, message: 'Endpoint API tidak ditemukan.' });
  });

  return app;
}

async function startStandaloneServer() {
  const __filename = fileURLToPath(import.meta.url);
  const __dirname = path.dirname(__filename);
  const app = createApiApp();

  const distPath = path.resolve(__dirname, 'dist');
  const distIndexPath = path.join(distPath, 'index.html');
  const hasBuiltClient = fs.existsSync(distIndexPath);
  const isProduction =
    process.env.NODE_ENV === 'production' ||
    (process.env.NODE_ENV !== 'development' && hasBuiltClient);

  if (!isProduction) {
    const vitePromise = import('vite')
      .then(({ createServer: createViteServer }) =>
        createViteServer({
          server: { middlewareMode: true },
          appType: 'spa',
        })
      )
      .catch((err) => {
        console.error('Vite dev middleware initialization failed:', err);
        return null;
      });
    app.use(async (req, res, next) => {
      try {
        const vite = await vitePromise;
        if (!vite) {
          return res.status(503).send('Server frontend sedang disiapkan.');
        }
        vite.middlewares(req, res, next);
      } catch (err) {
        next(err);
      }
    });
  } else if (hasBuiltClient) {
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(distIndexPath);
    });
  } else {
    const publicPath = path.resolve(__dirname, 'public');
    if (fs.existsSync(publicPath)) {
      app.use(express.static(publicPath));
    }
    app.get('*', (_req, res) => {
      const rootHtml = path.resolve(__dirname, 'index.html');
      if (fs.existsSync(rootHtml)) {
        return res.sendFile(rootHtml);
      }
      return res.status(200).json({ ok: true, service: 'SimaPraktik' });
    });
  }

  const portArgIndex = process.argv.indexOf('--port');
  const cliPort =
    portArgIndex !== -1 && process.argv[portArgIndex + 1]
      ? Number(process.argv[portArgIndex + 1])
      : NaN;
  const envPort = Number(process.env.PORT);
  const PORT =
    Number.isFinite(cliPort) && cliPort > 0
      ? cliPort
      : Number.isFinite(envPort) && envPort > 0
      ? envPort
      : 3000;

  const httpServer = app.listen(PORT, '0.0.0.0', () => {
    console.log(`SimaPraktik server listening on http://0.0.0.0:${PORT}`);
  });

  httpServer.on('error', (err) => {
    console.error('HTTP server listen error:', err);
    process.exit(1);
  });

  const shutdown = () => {
    httpServer.close(() => {
      process.exit(0);
    });
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

const isServerlessRuntime = Boolean(
  process.env.VERCEL || process.env.VERCEL_ENV || process.env.AWS_LAMBDA_FUNCTION_NAME
);
const currentFilePath = fileURLToPath(import.meta.url);
const isDirectEntrypoint =
  Boolean(process.argv[1]) && path.resolve(process.argv[1]) === currentFilePath;

if (!isServerlessRuntime && isDirectEntrypoint) {
  startStandaloneServer().catch((err) => {
    console.error('Fatal server startup error:', err);
    process.exit(1);
  });
}
