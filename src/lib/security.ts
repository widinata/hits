import crypto from 'node:crypto';
import firebaseConfig from '../../firebase-applet-config.json' with { type: 'json' };
import type { RoleCode } from '../domain/types.ts';

function getSessionSecret(): string {
  const explicit = process.env.SESSION_SECRET?.trim();
  if (explicit) return explicit;
  const fallbackMaterial =
    process.env.DATABASE_URL?.trim() ||
    process.env.POSTGRES_URL?.trim() ||
    process.env.SQL_PASSWORD?.trim() ||
    `${firebaseConfig.projectId}:${firebaseConfig.appId}`;
  return crypto
    .createHash('sha256')
    .update(`simapraktik-session:${fallbackMaterial}`)
    .digest('hex');
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  if (!storedHash.startsWith('scrypt$')) {
    return false;
  }
  const parts = storedHash.split('$');
  if (parts.length !== 3) return false;
  const [, salt, originalHex] = parts;
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  const originalBuf = Buffer.from(originalHex, 'hex');
  if (derivedBuf.length !== originalBuf.length) return false;
  return crypto.timingSafeEqual(derivedBuf, originalBuf);
}

export interface SessionPayload {
  userId: string;
  role: RoleCode;
  email: string;
  simOriginSuperAdminId?: string;
  exp: number;
}

export function signSessionToken(input: {
  userId: string;
  role: RoleCode;
  email: string;
  simOriginSuperAdminId?: string;
}): string {
  const payload: SessionPayload = {
    ...input,
    exp: Date.now() + 24 * 60 * 60 * 1000,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string): SessionPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, providedSig] = parts;
  if (!encoded || !providedSig) return null;

  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');

  const a = Buffer.from(providedSig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf8')
    ) as SessionPayload;
    if (!parsed.userId || !parsed.exp || Date.now() > parsed.exp) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function generateSixDigitOtp(): string {
  return crypto.randomInt(100000, 1000000).toString();
}

export function hashOtpCode(
  userId: string,
  email: string,
  otpCode: string,
  providedSalt?: string
): { codeSalt: string; codeHash: string } {
  const codeSalt = providedSalt || crypto.randomBytes(16).toString('hex');
  const payload = `${userId}:${email.trim().toLowerCase()}:${otpCode.trim()}`;
  const codeHash = crypto.scryptSync(payload, codeSalt, 32).toString('hex');
  return { codeSalt, codeHash };
}

export function verifyOtpHash(
  userId: string,
  email: string,
  otpCode: string,
  codeSalt: string,
  storedHash: string
): boolean {
  if (!codeSalt || !storedHash) return false;
  try {
    const payload = `${userId}:${email.trim().toLowerCase()}:${otpCode.trim()}`;
    const derivedBuf = crypto.scryptSync(payload, codeSalt, 32);
    const storedBuf = Buffer.from(storedHash, 'hex');
    if (derivedBuf.length !== storedBuf.length) return false;
    return crypto.timingSafeEqual(derivedBuf, storedBuf);
  } catch {
    return false;
  }
}

function getMailEncryptionKey(): Buffer {
  const material =
    process.env.OTP_CONFIG_SECRET?.trim() ||
    process.env.SESSION_SECRET?.trim() ||
    process.env.DATABASE_URL?.trim() ||
    process.env.SQL_PASSWORD?.trim() ||
    `${firebaseConfig.projectId}:${firebaseConfig.appId}`;
  return crypto
    .createHash('sha256')
    .update(`simapraktik-otp-mail:${material}`)
    .digest();
}

export function encryptSecret(plaintext: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getMailEncryptionKey(), iv);
  const encrypted = Buffer.concat([
    cipher.update(plaintext, 'utf8'),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return `aes256gcm$${iv.toString('base64url')}$${tag.toString('base64url')}$${encrypted.toString('base64url')}`;
}

export function decryptSecret(ciphertext: string | null | undefined): string {
  if (!ciphertext || !ciphertext.startsWith('aes256gcm$')) {
    return '';
  }
  const parts = ciphertext.split('$');
  if (parts.length !== 4) return '';
  try {
    const iv = Buffer.from(parts[1], 'base64url');
    const tag = Buffer.from(parts[2], 'base64url');
    const data = Buffer.from(parts[3], 'base64url');
    const decipher = crypto.createDecipheriv(
      'aes-256-gcm',
      getMailEncryptionKey(),
      iv
    );
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
  } catch {
    return '';
  }
}


