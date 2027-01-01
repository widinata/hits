import express, { type Response } from 'express';
import { eq } from 'drizzle-orm';
import { checkDatabaseHealth, db } from './db/index.ts';
import {
  archiveSessionAndCleanDb,
  assignStudentTeacherDb,
  bulkAssignStudentTeacherDb,
  bulkCreateUsersDb,
  bulkSavePlacementsDb,
  bulkUpdatePlacementDivisionsDb,
  changeOwnPasswordDb,
  changeUserRoleDb,
  createManualWarningDb,
  createUserBySuperAdminDb,
  deleteAttendanceRecordDb,
  deleteDailyJournalRecordDb,
  deleteDailyScheduleDb,
  deleteJournalReviewDb,
  deleteLocationShiftDb,
  deletePracticeLocationDb,
  deleteSchedulesBulkDb,
  deleteTeacherVisitDb,
  deleteUserBySuperAdminDb,
  deleteValidationScoreDb,
  executeDailyCronSweepDb,
  importMonthlySchedulesDb,
  manageAttendanceAndValidationDb,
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
  saveTeacherVisitDb,
  sendEmailNotificationDigestDb,
  setActiveArchiveViewDb,
  submitAttendanceCorrectionDb,
  submitLeaveOrSickRequestDb,
  swapDailyShiftsDb,
  unlockStudentJournalAttendanceDb,
  updateAttendanceRecordDb,
  updateDailyJournalRecordDb,
  updateDailyScheduleDb,
  updateJournalReviewDb,
  updateStudentCvProfileDb,
  updateSystemSettingsDb,
  updateUserAccountStatusDb,
  updateUserAvatarDb,
  updateUserBySuperAdminDb,
  updateUserSocialLinksDb,
  updateValidationScoreDb,
  updateWarningStatusDb,
  validateAttendanceAndEvaluateDb,
  validateAttendanceByTeacherDb,
  validatePlacementByAdminDb,
  type MutationResult,
} from './db/mutations.ts';
import {
  countRecentFailedLogins,
  ensureSeededIfEmpty,
  exportUsersCsvForSuperAdmin,
  findUserRecordByEmail,
  findUserRecordByEmailOrNis,
  findUserRecordById,
  getOrCreateFirebaseUser,
  getPublicDemoDirectory,
  getPublicDeveloperTeam,
  getPublicHighlights,
  insertActivityLog,
  insertLoginLog,
  isArchiveReadOnlyActive,
  loadScopedDatabaseState,
  markUserMustChangePassword,
  resetAllToSeedData,
} from './db/repository.ts';
import { students, users } from './db/schema.ts';
import {
  APP_VERSION,
  DEFAULT_TEMP_PASSWORD,
  formatStudentClassAndMajor,
  getNextAdminKeyCode,
  normalizeIdentityKey,
  STUDENT_CLASS_LEVELS,
  STUDENT_MAJOR_GROUPS,
  validateRegistrationFields,
  type StudentClassLevel,
  type StudentMajorGroup,
} from './domain/rules.ts';
import type { RoleCode, User } from './domain/types.ts';
import { verifyCronRequestAuthorization } from './lib/cronScheduler.ts';
import {
  extractClientIp,
  formatRetryWaitIndonesian,
  SlidingWindowRateLimiter,
} from './lib/rateLimit.ts';
import {
  buildProxyPhotoUrl,
  formatPlaceReviewsSummary,
  isValidPlacesPhotoName,
  parseGoogleMapsUrlMetadata,
  validateGoogleMapsUrl,
} from './lib/googleMapsUrl.ts';
import { verifyFirebaseIdToken } from './lib/firebase-admin.ts';
import { mapFirebaseAdminVerifyError } from './lib/firebaseAuthErrors.ts';
import {
  hashPassword,
  signSessionToken,
  verifyPassword,
  verifySessionToken,
} from './lib/security.ts';
import { requireAuth, type AuthRequest } from './middleware/auth.ts';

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
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '15mb' }));

  const loginIpBurstLimiter = new SlidingWindowRateLimiter({
    maxAttempts: 20,
    windowMs: 10 * 60 * 1000,
  });
  const loginFailedAccountLimiter = new SlidingWindowRateLimiter({
    maxAttempts: 6,
    windowMs: 15 * 60 * 1000,
  });
  const registerIpLimiter = new SlidingWindowRateLimiter({
    maxAttempts: 5,
    windowMs: 15 * 60 * 1000,
  });
  const passwordChangeLimiter = new SlidingWindowRateLimiter({
    maxAttempts: 8,
    windowMs: 15 * 60 * 1000,
  });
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
  app.get('/api/health', async (_req, res) => {
    const dbHealth = await checkDatabaseHealth();
    res.json({ ok: true, version: APP_VERSION, db: dbHealth });
  });

  const handleDailyCronSweep = async (req: AuthRequest, res: Response) => {
    try {
      let isAuthenticatedSuperAdmin = false;
      const authHeader = req.headers.authorization;
      if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
        const token = authHeader.slice('Bearer '.length).trim();
        const session = token ? verifySessionToken(token) : null;
        if (session) {
          const userRow = await findUserRecordById(session.userId);
          if (userRow && userRow.status === 'active' && userRow.role === 'super_admin') {
            isAuthenticatedSuperAdmin = true;
          }
        }
      }

      const authRes = verifyCronRequestAuthorization({
        authorizationHeader: req.headers.authorization,
        cronSecret: process.env.CRON_SECRET,
        isAuthenticatedSuperAdmin,
        isDevMode:
          process.env.NODE_ENV !== 'production' && !process.env.VERCEL,
      });
      if (!authRes.authorized) {
        return res.status(401).json({
          ok: false,
          message: authRes.reason || 'Akses cron endpoint ditolak.',
        });
      }

      const triggerSource =
        req.headers['x-vercel-cron'] || !isAuthenticatedSuperAdmin
          ? 'vercel-cron'
          : 'manual';
      const result = await executeDailyCronSweepDb(triggerSource);
      return res.json(result);
    } catch (error: any) {
      console.error('Cron daily sweep failed:', error);
      return res.status(500).json({
        ok: false,
        message: error?.message || 'Gagal menjalankan pemindaian cron harian.',
      });
    }
  };

  app.get('/api/cron/daily-sweep', handleDailyCronSweep);
  app.post('/api/cron/daily-sweep', handleDailyCronSweep);

  app.use('/api/actions', async (req, res, next) => {
    if (
      req.path === '/archives/activate-view' ||
      req.path === '/switch-demo-role' ||
      (req.method === 'GET' && req.path === '/users/export')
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

  app.get('/api/public/developer-team', async (_req, res) => {
    try {
      const developers = await getPublicDeveloperTeam();
      return res.json({ ok: true, developers });
    } catch (error: any) {
      return res.status(500).json({
        ok: false,
        message: error?.message || 'Gagal memuat profil tim pengembang.',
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
      const clientIp = extractClientIp(req);
      const ipBurst = loginIpBurstLimiter.consume(`ip:${clientIp}`);
      if (!ipBurst.allowed) {
        res.setHeader('Retry-After', String(ipBurst.retryAfterSeconds));
        return res.status(429).json({
          ok: false,
          message: `Terlalu banyak percobaan login dari jaringan ini. Silakan tunggu ${formatRetryWaitIndonesian(
            ipBurst.retryAfterSeconds
          )} sebelum mencoba lagi.`,
        });
      }

      await ensureSeededIfEmpty();
      const rawIdentifier = String(req.body?.identifier ?? req.body?.email ?? '').trim();
      const normalizedIdentifier = rawIdentifier.toLowerCase();
      const password = String(req.body?.password ?? '');
      const note = String(req.body?.note ?? 'Login kredensial berhasil');
      if (!rawIdentifier || !password) {
        return res.status(400).json({
          ok: false,
          message: 'Email/NIS dan kata sandi wajib diisi.',
        });
      }

      const accountKey = `acct:${clientIp}:${normalizedIdentifier}`;
      const memStatus = loginFailedAccountLimiter.peek(accountKey);
      if (!memStatus.allowed) {
        res.setHeader('Retry-After', String(memStatus.retryAfterSeconds));
        return res.status(429).json({
          ok: false,
          message: `Akun dibatasi sementara karena beberapa kali gagal login. Coba lagi dalam ${formatRetryWaitIndonesian(
            memStatus.retryAfterSeconds
          )}.`,
        });
      }

      // Serverless-safe check against persistent login_logs failures in the last 15 minutes
      const sinceIso = new Date(Date.now() - 15 * 60 * 1000).toISOString().slice(0, 19);
      const userRow = await findUserRecordByEmailOrNis(rawIdentifier);
      const rateLimitEmail = userRow?.email ?? normalizedIdentifier;
      const recentFails = await countRecentFailedLogins({
        email: rateLimitEmail,
        ipAddress: clientIp,
        sinceIso,
      });
      if (recentFails.byEmail >= 8 || recentFails.byIp >= 20) {
        res.setHeader('Retry-After', '900');
        return res.status(429).json({
          ok: false,
          message:
            'Terlalu banyak percobaan kata sandi yang salah dalam 15 menit terakhir. Silakan tunggu 15 menit.',
        });
      }

      const ts = new Date().toISOString().slice(0, 19);

      if (!userRow) {
        loginFailedAccountLimiter.consume(accountKey);
        await insertLoginLog({
          id: `lin-${Date.now()}`,
          timestamp: ts,
          email: normalizedIdentifier,
          userName: 'Tidak Dikenal',
          role: 'unknown',
          status: 'Failed',
          ipAddress: clientIp,
          device: 'Web Browser',
          note: rawIdentifier.includes('@') ? 'Email tidak terdaftar' : 'NIS siswa tidak terdaftar',
        });
        return res.status(401).json({
          ok: false,
          message: rawIdentifier.includes('@')
            ? 'Email tidak terdaftar dalam sistem.'
            : 'NIS siswa tidak terdaftar dalam sistem.',
        });
      }

      if (!verifyPassword(password, userRow.passwordHash)) {
        const failRes = loginFailedAccountLimiter.consume(accountKey);
        await insertLoginLog({
          id: `lin-${Date.now()}`,
          timestamp: ts,
          email: userRow.email,
          userName: userRow.name,
          role: userRow.role as RoleCode,
          status: 'Failed',
          ipAddress: clientIp,
          device: 'Web Browser',
          note: 'Kata sandi tidak sesuai',
        });
        if (!failRes.allowed) {
          res.setHeader('Retry-After', String(failRes.retryAfterSeconds));
          return res.status(429).json({
            ok: false,
            message: `Terlalu banyak percobaan kata sandi salah. Silakan tunggu ${formatRetryWaitIndonesian(
              failRes.retryAfterSeconds
            )}.`,
          });
        }
        return res.status(401).json({ ok: false, message: 'Kata sandi salah.' });
      }

      loginFailedAccountLimiter.reset(accountKey);

      if (userRow.status === 'locked') {
        return res.status(403).json({
          ok: false,
          message:
            'Akun sedang dibekukan oleh Super Admin. Hubungi administrator sekolah.',
        });
      }
      if (userRow.status === 'pending_approval' || userRow.status === 'pending_otp') {
        return res.status(403).json({
          ok: false,
          message:
            'Akun menunggu persetujuan Super Admin sebelum dapat digunakan.',
        });
      }

      // Detect if a student is still using the default temporary password
      const isDefaultPasswordUsed =
        userRow.role === 'siswa' && password === DEFAULT_TEMP_PASSWORD;
      const mustChangePassword =
        userRow.role === 'siswa' &&
        (Boolean(userRow.mustChangePassword) || isDefaultPasswordUsed);

      if (mustChangePassword && !userRow.mustChangePassword) {
        await markUserMustChangePassword(userRow.id, true);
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
        mustChangePassword,
        avatarUrl: userRow.avatarUrl ?? null,
        instagramUrl: userRow.instagramUrl ?? null,
        tiktokUrl: userRow.tiktokUrl ?? null,
        linkedinUrl: userRow.linkedinUrl ?? null,
        otherSocialUrl: userRow.otherSocialUrl ?? null,
        createdAt: userRow.createdAt,
      };

      const token = signSessionToken({
        userId: cleanUser.id,
        role: cleanUser.role,
        email: cleanUser.email,
      });

      const loginViaLabel = rawIdentifier.includes('@') ? 'Email' : 'NIS';
      await insertLoginLog({
        id: `lin-${Date.now()}`,
        timestamp: ts,
        email: cleanUser.email,
        userName: cleanUser.name,
        role: cleanUser.role,
        status: 'Success',
        ipAddress: req.ip || 'web-client',
        device: 'Web Browser',
        note: `${note} (via ${loginViaLabel})${mustChangePassword ? ' · Wajib ganti password default' : ''}`,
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
        afterData: `Role: ${cleanUser.role} (${loginViaLabel})`,
        reason: 'Autentikasi pengguna ke sistem database',
        ipAddress: req.ip || 'web-client',
        device: 'Web Browser',
        result: 'Berhasil',
      });

      const state = await loadScopedDatabaseState(cleanUser);
      return res.json({
        ok: true,
        message: mustChangePassword
          ? `Selamat datang, ${cleanUser.name}. Demi keamanan, segera ganti kata sandi default Anda.`
          : `Selamat datang, ${cleanUser.name}.`,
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

  app.post('/api/auth/firebase', async (req, res) => {
    try {
      const clientIp = extractClientIp(req);
      const ipBurst = loginIpBurstLimiter.consume(`ip:${clientIp}`);
      if (!ipBurst.allowed) {
        res.setHeader('Retry-After', String(ipBurst.retryAfterSeconds));
        return res.status(429).json({
          ok: false,
          message: `Terlalu banyak percobaan login dari jaringan ini. Silakan tunggu ${formatRetryWaitIndonesian(
            ipBurst.retryAfterSeconds
          )} sebelum mencoba lagi.`,
        });
      }

      const authHeader = req.headers.authorization;
      const bearerToken =
        typeof authHeader === 'string' && authHeader.startsWith('Bearer ')
          ? authHeader.slice('Bearer '.length).trim()
          : '';
      const rawIdToken = String(req.body?.idToken ?? bearerToken ?? '').trim();
      if (!rawIdToken) {
        return res.status(400).json({
          ok: false,
          message: 'Token login Google tidak ditemukan. Silakan ulangi proses Masuk dengan Google.',
        });
      }

      let decodedToken: Awaited<ReturnType<typeof verifyFirebaseIdToken>>;
      try {
        decodedToken = await verifyFirebaseIdToken(rawIdToken);
      } catch (verifyErr) {
        console.error('Firebase ID token verification failed:', verifyErr);
        return res.status(401).json({
          ok: false,
          message: mapFirebaseAdminVerifyError(verifyErr),
        });
      }

      if (!decodedToken.email) {
        return res.status(401).json({
          ok: false,
          message: 'Akun Google tidak menyertakan alamat email yang valid.',
        });
      }
      if (decodedToken.email_verified === false) {
        return res.status(401).json({
          ok: false,
          message: 'Email akun Google belum terverifikasi. Gunakan akun Google terverifikasi.',
        });
      }

      await ensureSeededIfEmpty();
      const userRow = await getOrCreateFirebaseUser({
        uid: decodedToken.uid,
        email: decodedToken.email,
        name: decodedToken.name,
      });

      const ts = new Date().toISOString().slice(0, 19);
      if (userRow.status === 'locked') {
        await insertLoginLog({
          id: `lin-${Date.now()}`,
          timestamp: ts,
          email: userRow.email,
          userName: userRow.name,
          role: userRow.role as RoleCode,
          status: 'Failed',
          ipAddress: clientIp,
          device: 'Web Browser',
          note: 'Login Google ditolak: akun dibekukan',
        });
        return res.status(403).json({
          ok: false,
          message:
            'Akun sedang dibekukan oleh Super Admin. Hubungi administrator sekolah.',
        });
      }
      if (userRow.status === 'pending_approval' || userRow.status === 'pending_otp') {
        await insertLoginLog({
          id: `lin-${Date.now()}`,
          timestamp: ts,
          email: userRow.email,
          userName: userRow.name,
          role: userRow.role as RoleCode,
          status: 'Failed',
          ipAddress: clientIp,
          device: 'Web Browser',
          note: 'Login Google tercatat: menunggu persetujuan Super Admin',
        });
        return res.status(403).json({
          ok: false,
          message:
            'Akun Google Anda sudah tercatat dan menunggu persetujuan Super Admin sebelum dapat digunakan.',
        });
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
        mustChangePassword: Boolean(userRow.mustChangePassword),
        avatarUrl: userRow.avatarUrl ?? null,
        instagramUrl: userRow.instagramUrl ?? null,
        tiktokUrl: userRow.tiktokUrl ?? null,
        linkedinUrl: userRow.linkedinUrl ?? null,
        otherSocialUrl: userRow.otherSocialUrl ?? null,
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
        ipAddress: clientIp,
        device: 'Web Browser',
        note: 'Login Google berhasil (via Firebase)',
      });

      await insertActivityLog({
        id: `log-${Date.now()}`,
        timestamp: ts,
        userId: cleanUser.id,
        userName: cleanUser.name,
        userRole: cleanUser.role,
        action: 'Login Pengguna (Google)',
        module: 'Akun',
        recordId: cleanUser.id,
        beforeData: null,
        afterData: `Role: ${cleanUser.role} (Google)`,
        reason: 'Autentikasi akun Google terverifikasi ke database',
        ipAddress: clientIp,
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
      console.error('Firebase Google login error:', error);
      return res.status(500).json({
        ok: false,
        message: error?.message || 'Gagal menyelesaikan login Google di server.',
      });
    }
  });

  app.post('/api/auth/register', async (req, res) => {
    try {
      const clientIp = extractClientIp(req);
      const regLimit = registerIpLimiter.consume(`reg:${clientIp}`);
      if (!regLimit.allowed) {
        res.setHeader('Retry-After', String(regLimit.retryAfterSeconds));
        return res.status(429).json({
          ok: false,
          message: `Terlalu banyak percobaan pendaftaran akun dari jaringan ini. Silakan tunggu ${formatRetryWaitIndonesian(
            regLimit.retryAfterSeconds
          )}.`,
        });
      }

      await ensureSeededIfEmpty();
      const rawRole = String(req.body?.role ?? 'siswa');
      if (rawRole !== 'siswa' && rawRole !== 'guru' && rawRole !== 'admin_industri') {
        return res.status(400).json({
          ok: false,
          message: 'Peran pendaftaran tidak diizinkan.',
        });
      }

      const rawClassName = String(req.body?.className ?? '').trim().toUpperCase();
      const rawMajor = String(req.body?.major ?? '').trim().toUpperCase();
      const input = {
        name: String(req.body?.name ?? ''),
        email: String(req.body?.email ?? ''),
        phone: String(req.body?.phone ?? ''),
        password: String(req.body?.password ?? ''),
        identityNumber: String(req.body?.identityNumber ?? ''),
        className: rawRole === 'siswa' ? rawClassName : undefined,
        major: rawRole === 'siswa' ? rawMajor : undefined,
        role: rawRole as RoleCode,
      };

      const validationErr = validateRegistrationFields(input);
      if (validationErr) {
        return res.status(400).json({ ok: false, message: validationErr });
      }

      const cleanEmail = input.email.trim().toLowerCase();
      const [existing, allUsers, allStudents] = await Promise.all([
        findUserRecordByEmail(cleanEmail),
        input.role === 'siswa' || input.role === 'admin_industri'
          ? db.select().from(users)
          : Promise.resolve([]),
        input.role === 'siswa' ? db.select().from(students) : Promise.resolve([]),
      ]);
      if (existing) {
        return res
          .status(400)
          .json({ ok: false, message: 'Email sudah terdaftar di sistem.' });
      }

      let resolvedIdentityNumber = input.identityNumber.trim();
      let registeredClass: string | null = null;
      let registeredMajor: string | null = null;

      if (input.role === 'siswa') {
        const nisKey = normalizeIdentityKey(resolvedIdentityNumber);
        const dupStuNis = allStudents.find((s) => normalizeIdentityKey(s.nis) === nisKey);
        const dupUserNis = allUsers.find(
          (u) => u.role === 'siswa' && normalizeIdentityKey(u.identityNumber) === nisKey
        );
        if (dupStuNis || dupUserNis) {
          return res.status(409).json({
            ok: false,
            message: `NIS siswa "${resolvedIdentityNumber}" sudah terdaftar di sistem. Satu siswa tidak boleh memiliki akun ganda.`,
          });
        }
        registeredClass = STUDENT_CLASS_LEVELS.includes(rawClassName as StudentClassLevel)
          ? rawClassName
          : null;
        registeredMajor = STUDENT_MAJOR_GROUPS.includes(rawMajor as StudentMajorGroup)
          ? rawMajor
          : null;
      } else if (input.role === 'admin_industri') {
        const adminCodes = allUsers
          .filter((u) => u.role === 'admin_industri')
          .map((u) => u.identityNumber);
        resolvedIdentityNumber = getNextAdminKeyCode(adminCodes);
      }

      const ts = new Date().toISOString().slice(0, 19);
      const targetUserId = `usr-${Date.now()}`;

      await db.insert(users).values({
        id: targetUserId,
        uid: null,
        name: input.name.trim(),
        email: cleanEmail,
        phone: input.phone.trim(),
        passwordHash: hashPassword(input.password),
        role: input.role,
        status: 'pending_approval',
        identityNumber: resolvedIdentityNumber,
        nik: null,
        registeredClass,
        registeredMajor,
        otpVerified: true,
        createdAt: ts,
      });

      const detailSummary =
        input.role === 'siswa'
          ? `Role: siswa · NIS: ${resolvedIdentityNumber} · Kelas: ${formatStudentClassAndMajor(registeredClass, registeredMajor)}`
          : input.role === 'admin_industri'
          ? `Role: admin_industri · Kode Admin: ${resolvedIdentityNumber}`
          : `Role: guru · NIP: ${resolvedIdentityNumber}`;

      await insertActivityLog({
        id: `log-${Date.now()}`,
        timestamp: ts,
        userId: targetUserId,
        userName: input.name.trim(),
        userRole: input.role,
        action: 'Registrasi Akun Baru',
        module: 'Akun',
        recordId: targetUserId,
        beforeData: null,
        afterData: `${detailSummary} · Status: pending_approval`,
        reason: 'Pendaftaran mandiri pengguna menunggu persetujuan Super Admin',
        ipAddress: req.ip || 'web-client',
        device: 'Web Browser',
        result: 'Berhasil',
      });

      return res.json({
        ok: true,
        message:
          input.role === 'admin_industri'
            ? `Pendaftaran berhasil! Kode unik admin Anda adalah ${resolvedIdentityNumber}. Akun menunggu persetujuan Super Admin.`
            : 'Pendaftaran akun berhasil dikirim! Akun Anda kini berstatus Menunggu Persetujuan Super Admin.',
      });
    } catch (error: any) {
      console.error('Register error:', error);
      return res.status(500).json({
        ok: false,
        message: error?.message || 'Gagal mendaftarkan akun baru.',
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
        instagramUrl: targetRow.instagramUrl ?? null,
        tiktokUrl: targetRow.tiktokUrl ?? null,
        linkedinUrl: targetRow.linkedinUrl ?? null,
        otherSocialUrl: targetRow.otherSocialUrl ?? null,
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
        req.body?.customTime,
        {
          confirmOvertime: Boolean(req.body?.confirmOvertime),
          overtimeNote:
            typeof req.body?.overtimeNote === 'string'
              ? req.body.overtimeNote
              : undefined,
        }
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
    '/api/actions/validations/:id/teacher-validate',
    requireAuth,
    async (req: AuthRequest, res) => {
      const actor = requireRole(req, res, ['guru', 'super_admin']);
      if (!actor) return;
      try {
        const result = await validateAttendanceByTeacherDb(actor, {
          validationId: String(req.params.id),
          verdict:
            req.body?.verdict === 'Ditolak'
              ? 'Ditolak'
              : req.body?.verdict === 'Perlu Pembinaan'
              ? 'Perlu Pembinaan'
              : 'Valid',
          notes: req.body?.notes ? String(req.body.notes) : undefined,
          interestNote: req.body?.interestNote ? String(req.body.interestNote) : undefined,
        });
        return await sendMutationWithState(actor, res, result);
      } catch (error: any) {
        return res.status(500).json({ ok: false, message: error.message });
      }
    }
  );

  app.post('/api/actions/teacher-visits', requireAuth, async (req: AuthRequest, res) => {
    const actor = requireRole(req, res, ['guru', 'super_admin']);
    if (!actor) return;
    try {
      const result = await saveTeacherVisitDb(actor, req.body);
      return await sendMutationWithState(actor, res, result);
    } catch (error: any) {
      return res.status(500).json({ ok: false, message: error.message });
    }
  });

  app.delete('/api/actions/teacher-visits/:id', requireAuth, async (req: AuthRequest, res) => {
    const actor = requireRole(req, res, ['guru', 'super_admin']);
    if (!actor) return;
    try {
      const result = await deleteTeacherVisitDb(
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

  app.delete(
    '/api/actions/schedules/:id',
    requireAuth,
    async (req: AuthRequest, res) => {
      const actor = requireRole(req, res, ['admin_industri', 'guru', 'super_admin']);
      if (!actor) return;
      try {
        const result = await deleteDailyScheduleDb(
          actor,
          String(req.params.id),
          String(req.body?.reason ?? '')
        );
        return await sendMutationWithState(actor, res, result);
      } catch (error: any) {
        return res.status(500).json({ ok: false, message: error.message });
      }
    }
  );

  app.post(
    '/api/actions/schedules/delete-bulk',
    requireAuth,
    async (req: AuthRequest, res) => {
      const actor = requireRole(req, res, ['admin_industri', 'guru', 'super_admin']);
      if (!actor) return;
      try {
        const result = await deleteSchedulesBulkDb(actor, {
          month: req.body?.month ? String(req.body.month) : undefined,
          studentId: req.body?.studentId ? String(req.body.studentId) : undefined,
          locationId: req.body?.locationId ? String(req.body.locationId) : undefined,
          startDate: req.body?.startDate ? String(req.body.startDate) : undefined,
          endDate: req.body?.endDate ? String(req.body.endDate) : undefined,
          reason: String(req.body?.reason ?? ''),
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

  app.get('/api/actions/users/export', requireAuth, async (req: AuthRequest, res) => {
    const actor = requireRole(req, res, ['super_admin']);
    if (!actor) return;
    try {
      const format = req.query.format === 'credentials' ? 'credentials' : 'full';
      const rawRole = typeof req.query.role === 'string' ? req.query.role.trim() : 'all';
      const allowedRoles = new Set(['all', 'siswa', 'guru', 'admin_industri', 'super_admin']);
      const roleFilter = allowedRoles.has(rawRole) ? rawRole : 'all';

      const exported = await exportUsersCsvForSuperAdmin({ format, roleFilter });
      try {
        await insertActivityLog({
          id: `log-${Date.now()}`,
          timestamp: new Date().toISOString().slice(0, 19),
          userId: actor.id,
          userName: actor.name,
          userRole: actor.role,
          action:
            format === 'credentials'
              ? 'Download Data Pengguna (Username & Password)'
              : 'Download Data Pengguna (Versi Lengkap)',
          module: 'Akun',
          recordId: `export-${format}`,
          beforeData: null,
          afterData: `${exported.count} akun · filter role: ${roleFilter}`,
          reason: 'Ekspor direktori akun pengguna oleh Super Admin',
          ipAddress: req.ip || 'web-client',
          device: 'Web Browser',
          result: 'Berhasil',
        });
      } catch {
        // Non-blocking audit write for read-only export
      }

      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${exported.fileName}"`);
      res.setHeader('X-Export-Count', String(exported.count));
      return res.send(exported.csv);
    } catch (error: any) {
      return res.status(500).json({
        ok: false,
        message: error?.message || 'Gagal mengekspor data pengguna.',
      });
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
    '/api/actions/students/bulk-assign-teacher',
    requireAuth,
    async (req: AuthRequest, res) => {
      const actor = requireRole(req, res, ['guru', 'super_admin']);
      if (!actor) return;
      try {
        const result = await bulkAssignStudentTeacherDb(actor, {
          studentIds: Array.isArray(req.body?.studentIds) ? req.body.studentIds : [],
          teacherId: req.body?.teacherId ? String(req.body.teacherId) : undefined,
        });
        return await sendMutationWithState(actor, res, result);
      } catch (error: any) {
        return res.status(500).json({ ok: false, message: error.message });
      }
    }
  );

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

  app.post(
    '/api/actions/students/:id/unlock-journal-lock',
    requireAuth,
    async (req: AuthRequest, res) => {
      const actor = requireRole(req, res, ['admin_industri', 'guru', 'super_admin']);
      if (!actor) return;
      try {
        const result = await unlockStudentJournalAttendanceDb(actor, {
          studentId: String(req.params.id),
          reason: req.body?.reason ? String(req.body.reason) : undefined,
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

  app.post(
    '/api/locations/resolve-google-maps',
    requireAuth,
    async (req: AuthRequest, res) => {
      const actor = requireRole(req, res, ['admin_industri', 'super_admin']);
      if (!actor) return;

      const rawInputUrl = String(req.body?.url ?? '').trim();
      const validation = validateGoogleMapsUrl(rawInputUrl);
      if (!validation.ok) {
        return res.status(400).json({ ok: false, message: validation.error });
      }

      const warnings: string[] = [];
      let currentUrl = validation.url.toString();

      // Safely resolve short Google Maps redirects while strictly re-validating every hop (SSRF defense).
      const MAX_HOPS = 5;
      for (let hop = 0; hop < MAX_HOPS; hop++) {
        let host = '';
        try {
          host = new URL(currentUrl).hostname.toLowerCase();
        } catch {
          break;
        }
        const isShortLink =
          host === 'maps.app.goo.gl' || host === 'goo.gl';
        if (!isShortLink && /!3d-?\d|@-?\d/.test(currentUrl)) {
          break;
        }
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 8000);
        try {
          const hopResp = await fetch(currentUrl, {
            method: 'GET',
            redirect: 'manual',
            signal: controller.signal,
            headers: {
              'User-Agent': 'SimaPraktik-HITS/1.4 (LocationResolver)',
              Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.1',
            },
          });
          clearTimeout(timeout);

          if (hopResp.status >= 300 && hopResp.status < 400) {
            const locHeader = hopResp.headers.get('location');
            if (!locHeader) break;
            const nextCandidate = new URL(locHeader, currentUrl).toString();
            const nextCheck = validateGoogleMapsUrl(nextCandidate);
            if (!nextCheck.ok) {
              return res.status(400).json({
                ok: false,
                message: 'Tujuan redirect tautan bukan domain resmi Google Maps.',
              });
            }
            currentUrl = nextCheck.url.toString();
            continue;
          }
          break;
        } catch {
          clearTimeout(timeout);
          warnings.push(
            'Tautan pendek tidak dapat diurai penuh oleh server saat ini; menggunakan metadata URL yang tersedia.'
          );
          break;
        }
      }

      const parsedMeta = parseGoogleMapsUrlMetadata(currentUrl);
      const mapsApiKey = (
        process.env.VITE_GOOGLE_MAPS_API_KEY ||
        process.env.GOOGLE_MAPS_API_KEY ||
        ''
      ).trim();

      const buildFallbackPayload = () => ({
        googlePlaceId: parsedMeta.placeId,
        googleViewUrl: currentUrl,
        name: parsedMeta.placeName,
        address: null as string | null,
        latitude: parsedMeta.latitude,
        longitude: parsedMeta.longitude,
        googleRating: null as number | null,
        googleReviewCount: null as number | null,
        googleReviewSummary: null as string | null,
        googlePhotos: [] as Array<{
          url: string;
          authorName?: string | null;
          authorUri?: string | null;
        }>,
        googleReviews: [] as Array<{
          authorName: string;
          authorUri?: string | null;
          rating: number;
          relativeTime?: string | null;
          text: string;
        }>,
        googleSyncedAt: new Date().toISOString(),
      });

      if (!mapsApiKey) {
        if (parsedMeta.latitude === null || parsedMeta.longitude === null) {
          return res.status(400).json({
            ok: false,
            source: 'url_only',
            message:
              'Koordinat tidak ditemukan dari tautan tersebut. Pastikan menyalin link penuh tempat dari Google Maps (atau aktifkan API Key Google Maps di server).',
          });
        }
        warnings.push(
          'Koordinat dan nama tempat berhasil diambil langsung dari link Google Maps. Untuk menarik foto, rating, ulasan, dan ringkasan review otomatis, pastikan secret Google Maps API Key sudah aktif di server.'
        );
        return res.json({
          ok: true,
          source: 'url_only',
          warnings,
          message:
            'Data koordinat berhasil diambil dari tautan Google Maps. Foto & ulasan akan otomatis tertarik setelah Google Maps Places API aktif.',
          data: buildFallbackPayload(),
        });
      }

      const FULL_FIELD_MASK =
        'id,displayName,formattedAddress,location,rating,userRatingCount,reviews,reviewSummary,photos,googleMapsUri';
      const BASIC_FIELD_MASK =
        'id,displayName,formattedAddress,location,rating,userRatingCount,googleMapsUri';

      const isQuotaError = (status: number, bodyText: string) =>
        status === 429 ||
        bodyText.includes('RESOURCE_EXHAUSTED') ||
        bodyText.includes('OVER_QUERY_LIMIT') ||
        bodyText.toLowerCase().includes('quota exceeded');

      const fetchPlace = async (fieldMask: string) => {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 9000);
        try {
          // Prefer exact Place Details when a ChIJ placeId is extracted.
          if (parsedMeta.placeId && parsedMeta.placeId.startsWith('ChIJ')) {
            const url = `https://places.googleapis.com/v1/places/${encodeURIComponent(
              parsedMeta.placeId
            )}?languageCode=id`;
            const resp = await fetch(url, {
              method: 'GET',
              headers: {
                'X-Goog-Api-Key': mapsApiKey,
                'X-Goog-FieldMask': fieldMask,
              },
              signal: controller.signal,
            });
            const text = await resp.text();
            return { resp, text, isSearch: false };
          }

          const queryText =
            parsedMeta.placeName ||
            (parsedMeta.latitude !== null && parsedMeta.longitude !== null
              ? `${parsedMeta.latitude},${parsedMeta.longitude}`
              : '');
          if (!queryText) {
            return null;
          }

          const body: Record<string, unknown> = {
            textQuery: queryText,
            languageCode: 'id',
            pageSize: 1,
          };
          if (parsedMeta.latitude !== null && parsedMeta.longitude !== null) {
            body.locationBias = {
              circle: {
                center: {
                  latitude: parsedMeta.latitude,
                  longitude: parsedMeta.longitude,
                },
                radius: 250.0,
              },
            };
          }

          const searchMask = fieldMask
            .split(',')
            .map((f) => `places.${f}`)
            .join(',');

          const resp = await fetch(
            'https://places.googleapis.com/v1/places:searchText',
            {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'X-Goog-Api-Key': mapsApiKey,
                'X-Goog-FieldMask': searchMask,
              },
              body: JSON.stringify(body),
              signal: controller.signal,
            }
          );
          const text = await resp.text();
          return { resp, text, isSearch: true };
        } finally {
          clearTimeout(timeout);
        }
      };

      try {
        let source: 'places_api' | 'places_api_basic' = 'places_api';
        let attempt = await fetchPlace(FULL_FIELD_MASK);

        if (!attempt) {
          if (parsedMeta.latitude !== null && parsedMeta.longitude !== null) {
            warnings.push(
              'Nama tempat tidak terbaca dari link; koordinat tetap diambil langsung dari tautan.'
            );
            return res.json({
              ok: true,
              source: 'url_only',
              warnings,
              message: 'Koordinat berhasil diambil dari tautan Google Maps.',
              data: buildFallbackPayload(),
            });
          }
          return res.status(400).json({
            ok: false,
            message: 'Tautan Google Maps tidak memuat nama tempat atau koordinat yang cukup.',
          });
        }

        if (isQuotaError(attempt.resp.status, attempt.text)) {
          return res.status(429).json({
            ok: false,
            quotaExceeded: true,
            message:
              'Kuota Google Maps API sedang mencapai batas sementara. Coba lagi nanti atau periksa pengaturan penagihan Google Cloud.',
          });
        }

        // Demo key excludes photos/reviews/reviewSummary on HTTP 400/403; retry once with basic supported mask.
        if (
          !attempt.resp.ok &&
          (attempt.resp.status === 400 || attempt.resp.status === 403)
        ) {
          const basicAttempt = await fetchPlace(BASIC_FIELD_MASK);
          if (basicAttempt && isQuotaError(basicAttempt.resp.status, basicAttempt.text)) {
            return res.status(429).json({
              ok: false,
              quotaExceeded: true,
              message:
                'Kuota Google Maps API sedang mencapai batas sementara. Coba lagi nanti atau periksa pengaturan penagihan Google Cloud.',
            });
          }
          if (basicAttempt && basicAttempt.resp.ok) {
            attempt = basicAttempt;
            source = 'places_api_basic';
            warnings.push(
              'Key Google Maps aktif saat ini mendukung nama, alamat, koordinat, dan rating dasar. Foto & ulasan individual memerlukan Google Places API (New) penuh.'
            );
          }
        }

        if (!attempt.resp.ok) {
          if (parsedMeta.latitude !== null && parsedMeta.longitude !== null) {
            warnings.push(
              'Detail penuh Google Places tidak tersedia saat ini; koordinat dan nama tempat tetap diambil dari link Google Maps.'
            );
            return res.json({
              ok: true,
              source: 'url_only',
              warnings,
              message:
                'Koordinat berhasil diambil dari tautan Google Maps (data Places tambahan tidak tersedia).',
              data: buildFallbackPayload(),
            });
          }
          return res.status(502).json({
            ok: false,
            message:
              'Gagal membaca detail tempat dari Google Maps API. Pastikan tautan mengarah ke lokasi bisnis yang valid.',
          });
        }

        const rawJson = JSON.parse(attempt.text) as Record<string, any>;
        const place: Record<string, any> | null = attempt.isSearch
          ? Array.isArray(rawJson?.places) && rawJson.places.length > 0
            ? rawJson.places[0]
            : null
          : rawJson;

        if (!place) {
          if (parsedMeta.latitude !== null && parsedMeta.longitude !== null) {
            warnings.push(
              'Tempat belum cocok di indeks Places; koordinat tetap diambil langsung dari tautan.'
            );
            return res.json({
              ok: true,
              source: 'url_only',
              warnings,
              message: 'Koordinat berhasil diambil dari tautan Google Maps.',
              data: buildFallbackPayload(),
            });
          }
          return res.status(404).json({
            ok: false,
            message: 'Lokasi tidak ditemukan di Google Maps Places.',
          });
        }

        const photos = Array.isArray(place.photos)
          ? place.photos
              .slice(0, 8)
              .map((ph: any) => {
                const name = String(ph?.name ?? '');
                if (!isValidPlacesPhotoName(name)) return null;
                const firstAttr = Array.isArray(ph?.authorAttributions)
                  ? ph.authorAttributions[0]
                  : null;
                return {
                  url: buildProxyPhotoUrl(name, 1200),
                  authorName: firstAttr?.displayName
                    ? String(firstAttr.displayName).trim().slice(0, 120)
                    : null,
                  authorUri: firstAttr?.uri
                    ? String(firstAttr.uri).trim().slice(0, 500)
                    : null,
                };
              })
              .filter(Boolean)
          : [];

        const reviews = Array.isArray(place.reviews)
          ? place.reviews
              .slice(0, 5)
              .map((rv: any) => {
                const attr = rv?.authorAttribution ?? {};
                const text = String(rv?.text?.text ?? rv?.originalText?.text ?? '').trim();
                const rating = Number(rv?.rating);
                return {
                  authorName: attr?.displayName
                    ? String(attr.displayName).trim().slice(0, 120)
                    : 'Pengguna Google',
                  authorUri: attr?.uri
                    ? String(attr.uri).trim().slice(0, 500)
                    : null,
                  rating: Number.isFinite(rating) ? Math.min(5, Math.max(1, rating)) : 5,
                  relativeTime: rv?.relativePublishTimeDescription
                    ? String(rv.relativePublishTimeDescription).trim().slice(0, 80)
                    : null,
                  text: text.slice(0, 800),
                };
              })
          : [];

        const rating =
          typeof place.rating === 'number' && Number.isFinite(place.rating)
            ? Math.round(place.rating * 10) / 10
            : null;
        const reviewCount =
          typeof place.userRatingCount === 'number' && Number.isFinite(place.userRatingCount)
            ? Math.round(place.userRatingCount)
            : null;
        const directSummary =
          place?.reviewSummary?.text?.text ||
          place?.editorialSummary?.text ||
          null;
        const summaryText = formatPlaceReviewsSummary({
          editorialOrAiSummary: directSummary,
          rating,
          reviewCount,
          reviewsCountReturned: reviews.length,
        });

        const lat =
          typeof place?.location?.latitude === 'number'
            ? Math.round(place.location.latitude * 1_000_000) / 1_000_000
            : parsedMeta.latitude;
        const lng =
          typeof place?.location?.longitude === 'number'
            ? Math.round(place.location.longitude * 1_000_000) / 1_000_000
            : parsedMeta.longitude;

        return res.json({
          ok: true,
          source,
          warnings,
          message:
            source === 'places_api'
              ? `Data lengkap berhasil diambil dari Google Maps (${photos.length} foto, ${reviews.length} ulasan).`
              : 'Data dasar tempat berhasil diambil dari Google Maps.',
          data: {
            googlePlaceId: place.id ? String(place.id) : parsedMeta.placeId,
            googleViewUrl: place.googleMapsUri
              ? String(place.googleMapsUri)
              : currentUrl,
            name: place?.displayName?.text
              ? String(place.displayName.text)
              : parsedMeta.placeName,
            address: place.formattedAddress ? String(place.formattedAddress) : null,
            latitude: lat,
            longitude: lng,
            googleRating: rating,
            googleReviewCount: reviewCount,
            googleReviewSummary: summaryText,
            googlePhotos: photos,
            googleReviews: reviews,
            googleSyncedAt: new Date().toISOString(),
          },
        });
      } catch (err: any) {
        console.error('resolve-google-maps failed:', err);
        if (parsedMeta.latitude !== null && parsedMeta.longitude !== null) {
          warnings.push(
            'Terjadi kendala saat menghubungi Places API; koordinat tetap diambil dari tautan Google Maps.'
          );
          return res.json({
            ok: true,
            source: 'url_only',
            warnings,
            message: 'Koordinat berhasil diambil dari tautan Google Maps.',
            data: buildFallbackPayload(),
          });
        }
        return res.status(500).json({
          ok: false,
          message: err?.message || 'Gagal memproses tautan Google Maps.',
        });
      }
    }
  );

  app.get('/api/locations/google-photo', async (req, res) => {
    const rawName = String(req.query.name ?? '').trim();
    if (!isValidPlacesPhotoName(rawName)) {
      return res.status(400).json({ ok: false, message: 'Referensi foto tidak valid.' });
    }
    const maxWidthPx = Math.min(
      1600,
      Math.max(200, Math.round(Number(req.query.maxWidthPx) || 1200))
    );
    const mapsApiKey = (
      process.env.VITE_GOOGLE_MAPS_API_KEY ||
      process.env.GOOGLE_MAPS_API_KEY ||
      ''
    ).trim();
    if (!mapsApiKey) {
      return res.status(503).json({
        ok: false,
        message: 'Google Maps API Key belum tersedia di server untuk memuat foto Places.',
      });
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 9000);
    try {
      const upstreamUrl = `https://places.googleapis.com/v1/${rawName}/media?maxWidthPx=${maxWidthPx}`;
      const upstream = await fetch(upstreamUrl, {
        method: 'GET',
        headers: { 'X-Goog-Api-Key': mapsApiKey },
        signal: controller.signal,
      });
      clearTimeout(timeout);

      if (upstream.status === 429) {
        return res.status(429).json({
          ok: false,
          quotaExceeded: true,
          message: 'Kuota Google Maps API tercapai.',
        });
      }
      if (!upstream.ok) {
        return res.status(upstream.status).end();
      }
      const contentType = upstream.headers.get('content-type') || 'image/jpeg';
      if (!contentType.toLowerCase().startsWith('image/')) {
        return res.status(502).end();
      }
      const buf = Buffer.from(await upstream.arrayBuffer());
      res.setHeader('Content-Type', contentType);
      res.setHeader('Cache-Control', 'public, max-age=86400');
      return res.status(200).send(buf);
    } catch {
      clearTimeout(timeout);
      return res.status(502).end();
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

  app.post('/api/actions/placements/bulk', requireAuth, async (req: AuthRequest, res) => {
    const actor = requireRole(req, res, ['admin_industri', 'guru', 'super_admin']);
    if (!actor) return;
    try {
      const result = await bulkSavePlacementsDb(actor, {
        studentIds: Array.isArray(req.body?.studentIds) ? req.body.studentIds : [],
        locationId: String(req.body?.locationId ?? ''),
        practiceAdminId: req.body?.practiceAdminId ? String(req.body.practiceAdminId) : undefined,
        teacherId: req.body?.teacherId ? String(req.body.teacherId) : undefined,
        startDate: req.body?.startDate ? String(req.body.startDate) : undefined,
        endDate: req.body?.endDate ? String(req.body.endDate) : undefined,
        shiftName: String(req.body?.shiftName ?? 'Shift 1 (Morning)'),
        checkInStart: String(req.body?.checkInStart ?? '07:00'),
        checkOutEnd: String(req.body?.checkOutEnd ?? '15:00'),
        assignedDivision:
          req.body?.assignedDivision !== undefined
            ? req.body.assignedDivision
              ? String(req.body.assignedDivision)
              : null
            : undefined,
        reason: req.body?.reason ? String(req.body.reason) : undefined,
        pullFromPrevious: Boolean(req.body?.pullFromPrevious),
      });
      return await sendMutationWithState(actor, res, result);
    } catch (error: any) {
      return res.status(500).json({ ok: false, message: error.message });
    }
  });

  app.post('/api/actions/placements/bulk-division', requireAuth, async (req: AuthRequest, res) => {
    const actor = requireRole(req, res, ['admin_industri', 'guru', 'super_admin']);
    if (!actor) return;
    try {
      const result = await bulkUpdatePlacementDivisionsDb(actor, {
        assignments: Array.isArray(req.body?.assignments) ? req.body.assignments : [],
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

  app.post('/api/actions/attendance/manage', requireAuth, async (req: AuthRequest, res) => {
    const actor = requireRole(req, res, ['guru', 'admin_industri', 'super_admin']);
    if (!actor) return;
    try {
      const result = await manageAttendanceAndValidationDb(actor, req.body);
      return await sendMutationWithState(actor, res, result);
    } catch (error: any) {
      return res.status(500).json({ ok: false, message: error.message });
    }
  });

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

  app.patch('/api/actions/profile/social-links', requireAuth, async (req: AuthRequest, res) => {
    const actor = requireRole(req, res, ['siswa', 'admin_industri', 'guru', 'super_admin']);
    if (!actor) return;
    try {
      const result = await updateUserSocialLinksDb(actor, {
        instagramUrl: typeof req.body?.instagramUrl === 'string' ? req.body.instagramUrl : null,
        tiktokUrl: typeof req.body?.tiktokUrl === 'string' ? req.body.tiktokUrl : null,
        linkedinUrl: typeof req.body?.linkedinUrl === 'string' ? req.body.linkedinUrl : null,
        otherSocialUrl: typeof req.body?.otherSocialUrl === 'string' ? req.body.otherSocialUrl : null,
      });
      if (!result.ok) {
        return res.status(400).json(result);
      }
      const updatedActor: User = {
        ...actor,
        instagramUrl: result.socialLinks?.instagramUrl ?? null,
        tiktokUrl: result.socialLinks?.tiktokUrl ?? null,
        linkedinUrl: result.socialLinks?.linkedinUrl ?? null,
        otherSocialUrl: result.socialLinks?.otherSocialUrl ?? null,
      };
      return await sendMutationWithState(updatedActor, res, result);
    } catch (error: any) {
      return res.status(500).json({ ok: false, message: error.message });
    }
  });

  app.patch('/api/actions/profile/password', requireAuth, async (req: AuthRequest, res) => {
    const actor = requireRole(req, res, ['siswa', 'admin_industri', 'guru', 'super_admin']);
    if (!actor) return;
    if (req.simOriginSuperAdminId) {
      return res.status(403).json({
        ok: false,
        message: 'Tidak dapat mengubah kata sandi akun saat mode uji coba peran aktif.',
      });
    }
    const pwLimit = passwordChangeLimiter.consume(`pw:${actor.id}`);
    if (!pwLimit.allowed) {
      res.setHeader('Retry-After', String(pwLimit.retryAfterSeconds));
      return res.status(429).json({
        ok: false,
        message: `Terlalu banyak percobaan ubah kata sandi. Silakan tunggu ${formatRetryWaitIndonesian(
          pwLimit.retryAfterSeconds
        )}.`,
      });
    }
    try {
      const result = await changeOwnPasswordDb(actor, {
        currentPassword: String(req.body?.currentPassword ?? ''),
        newPassword: String(req.body?.newPassword ?? ''),
        confirmPassword: String(req.body?.confirmPassword ?? ''),
      });
      if (!result.ok) {
        return res.status(400).json(result);
      }
      const updatedActor: User = { ...actor, mustChangePassword: false };
      return await sendMutationWithState(updatedActor, res, result);
    } catch (error: any) {
      return res.status(500).json({ ok: false, message: error.message });
    }
  });

  app.patch('/api/actions/student/cv-profile', requireAuth, async (req: AuthRequest, res) => {
    const actor = requireRole(req, res, ['siswa']);
    if (!actor) return;
    if (req.simOriginSuperAdminId) {
      return res.status(403).json({
        ok: false,
        message: 'Tidak dapat mengubah identitas CV siswa saat mode uji coba peran aktif.',
      });
    }
    try {
      const result = await updateStudentCvProfileDb(actor, {
        phone: String(req.body?.phone ?? ''),
        birthPlace: String(req.body?.birthPlace ?? ''),
        birthDate: String(req.body?.birthDate ?? ''),
        gender: String(req.body?.gender ?? ''),
        religion: String(req.body?.religion ?? ''),
        address: String(req.body?.address ?? ''),
        parentName: String(req.body?.parentName ?? ''),
        parentPhone: String(req.body?.parentPhone ?? ''),
        personalSummary: String(req.body?.personalSummary ?? ''),
        languages: String(req.body?.languages ?? ''),
        skills: String(req.body?.skills ?? ''),
        certifications: typeof req.body?.certifications === 'string' ? req.body.certifications : null,
        organizations: typeof req.body?.organizations === 'string' ? req.body.organizations : null,
        hobbies: typeof req.body?.hobbies === 'string' ? req.body.hobbies : null,
        heightCm: req.body?.heightCm ?? null,
        weightKg: req.body?.weightKg ?? null,
        instagramUrl: typeof req.body?.instagramUrl === 'string' ? req.body.instagramUrl : null,
        tiktokUrl: typeof req.body?.tiktokUrl === 'string' ? req.body.tiktokUrl : null,
        linkedinUrl: typeof req.body?.linkedinUrl === 'string' ? req.body.linkedinUrl : null,
        otherSocialUrl: typeof req.body?.otherSocialUrl === 'string' ? req.body.otherSocialUrl : null,
      });
      if (!result.ok) {
        return res.status(400).json(result);
      }
      const updatedActor: User = {
        ...actor,
        phone: String(req.body?.phone ?? actor.phone).trim(),
        instagramUrl: typeof req.body?.instagramUrl === 'string' ? (req.body.instagramUrl.trim() || null) : actor.instagramUrl ?? null,
        tiktokUrl: typeof req.body?.tiktokUrl === 'string' ? (req.body.tiktokUrl.trim() || null) : actor.tiktokUrl ?? null,
        linkedinUrl: typeof req.body?.linkedinUrl === 'string' ? (req.body.linkedinUrl.trim() || null) : actor.linkedinUrl ?? null,
        otherSocialUrl: typeof req.body?.otherSocialUrl === 'string' ? (req.body.otherSocialUrl.trim() || null) : actor.otherSocialUrl ?? null,
      };
      return await sendMutationWithState(updatedActor, res, result);
    } catch (error: any) {
      return res.status(500).json({ ok: false, message: error.message });
    }
  });

  app.post('/api/actions/reset-demo', requireAuth, async (req: AuthRequest, res) => {
    const actor = requireRole(req, res, ['super_admin']);
    if (!actor) return;
    const confirmationText = String(req.body?.confirmationText ?? '').trim();
    if (confirmationText !== 'RESET') {
      return res.status(400).json({
        ok: false,
        message: 'Konfirmasi wajib: ketik tepat kata "RESET" untuk menjalankan reset data demo.',
      });
    }
    try {
      const backup = await resetAllToSeedData({
        id: actor.id,
        name: actor.name,
        role: actor.role,
      });
      const state = await loadScopedDatabaseState(actor);
      return res.json({
        ok: true,
        message: `Auto-backup otomatis tersimpan sebagai "${backup.archiveTitle}". Database telah direset ke data awal Program HITS dan dapat dipulihkan kapan saja dari menu Arsip Sesi.`,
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
