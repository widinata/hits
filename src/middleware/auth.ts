import type { NextFunction, Request, Response } from 'express';
import {
  findUserRecordById,
  getOrCreateFirebaseUser,
} from '../db/repository.ts';
import type { RoleCode, User } from '../domain/types.ts';
import { verifyFirebaseIdToken } from '../lib/firebase-admin.ts';
import { verifySessionToken } from '../lib/security.ts';

export interface AuthRequest extends Request {
  authUser?: User;
  simOriginSuperAdminId?: string;
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Unauthorized: Missing token' });
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    return res.status(401).json({ error: 'Unauthorized: Empty token' });
  }

  // 1. Try verifying as a Firebase ID Token first
  let decodedToken: Awaited<ReturnType<typeof verifyFirebaseIdToken>> | null = null;
  try {
    decodedToken = await verifyFirebaseIdToken(token);
  } catch {
    // Not a Firebase ID token; fall through to server session token verification
  }

  if (decodedToken) {
    if (!decodedToken.email) {
      return res.status(401).json({ error: 'Unauthorized: Email required in token' });
    }
    if (decodedToken.email_verified === false) {
      return res.status(401).json({ error: 'Unauthorized: Email Google belum terverifikasi' });
    }
    try {
      const dbUser = await getOrCreateFirebaseUser({
        uid: decodedToken.uid,
        email: decodedToken.email,
        name: decodedToken.name,
      });
      if (dbUser.status !== 'active') {
        return res.status(403).json({
          error:
            dbUser.status === 'pending_approval'
              ? 'Akun Google Anda tercatat dan menunggu persetujuan Super Admin.'
              : 'Akun tidak aktif atau sedang dibekukan.',
        });
      }
      req.authUser = {
        id: dbUser.id,
        name: dbUser.name,
        email: dbUser.email,
        phone: dbUser.phone,
        passwordHash: '',
        role: dbUser.role as RoleCode,
        status: dbUser.status as User['status'],
        identityNumber: dbUser.identityNumber,
        otpVerified: dbUser.otpVerified,
        mustChangePassword: Boolean(dbUser.mustChangePassword),
        avatarUrl: dbUser.avatarUrl ?? null,
        instagramUrl: dbUser.instagramUrl ?? null,
        tiktokUrl: dbUser.tiktokUrl ?? null,
        linkedinUrl: dbUser.linkedinUrl ?? null,
        otherSocialUrl: dbUser.otherSocialUrl ?? null,
        createdAt: dbUser.createdAt,
      };
      return next();
    } catch (error: any) {
      console.error('Firebase user database sync failed:', error);
      return res.status(500).json({
        ok: false,
        error: error?.message || 'Gagal menyinkronkan akun Google dengan database.',
      });
    }
  }

  // 2. Verify server-signed HMAC session token
  const session = verifySessionToken(token);
  if (!session) {
    return res.status(401).json({ error: 'Unauthorized: Invalid or expired token' });
  }

  try {
    const dbUser = await findUserRecordById(session.userId);
    if (!dbUser || dbUser.status !== 'active') {
      return res.status(401).json({ error: 'Unauthorized: Account unavailable' });
    }

    if (session.simOriginSuperAdminId) {
      const originAdmin = await findUserRecordById(session.simOriginSuperAdminId);
      if (
        !originAdmin ||
        originAdmin.status !== 'active' ||
        originAdmin.role !== 'super_admin'
      ) {
        return res.status(403).json({
          error: 'Sesi simulasi tidak valid: hanya Super Admin aktif yang diizinkan.',
        });
      }
      req.simOriginSuperAdminId = originAdmin.id;
    }

    req.authUser = {
      id: dbUser.id,
      name: dbUser.name,
      email: dbUser.email,
      phone: dbUser.phone,
      passwordHash: '',
      role: dbUser.role as RoleCode,
      status: dbUser.status as User['status'],
      identityNumber: dbUser.identityNumber,
      otpVerified: dbUser.otpVerified,
      mustChangePassword: Boolean(dbUser.mustChangePassword),
      avatarUrl: dbUser.avatarUrl ?? null,
      instagramUrl: dbUser.instagramUrl ?? null,
      tiktokUrl: dbUser.tiktokUrl ?? null,
      linkedinUrl: dbUser.linkedinUrl ?? null,
      otherSocialUrl: dbUser.otherSocialUrl ?? null,
      createdAt: dbUser.createdAt,
    };
    return next();
  } catch (error) {
    console.error('Error resolving authenticated user:', error);
    return res.status(500).json({ error: 'Authentication verification failed.' });
  }
};
