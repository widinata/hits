import crypto from 'node:crypto';
import firebaseConfig from '../../firebase-applet-config.json' with { type: 'json' };

const GOOGLE_SECURE_TOKEN_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

const MAX_CLOCK_SKEW_SECONDS = 300;
const EXP_CLOCK_SKEW_SECONDS = 60;
const CERT_FETCH_TIMEOUT_MS = 8000;

export interface VerifiedFirebaseToken {
  uid: string;
  sub: string;
  aud: string;
  iss: string;
  iat: number;
  exp: number;
  auth_time?: number;
  email?: string;
  email_verified?: boolean;
  name?: string;
  picture?: string;
  [key: string]: unknown;
}

interface CertCacheEntry {
  certs: Record<string, string>;
  expiresAtMs: number;
}

let certCache: CertCacheEntry | null = null;

function createVerifyError(code: string, message: string): Error & { code: string } {
  const err = new Error(message) as Error & { code: string };
  err.code = code;
  return err;
}

function decodeBase64UrlJson<T>(segment: string, label: string): T {
  try {
    const raw = Buffer.from(segment, 'base64url').toString('utf8');
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('not an object');
    }
    return parsed as T;
  } catch {
    throw createVerifyError(
      'auth/argument-error',
      `Format ${label} token login Google tidak valid.`
    );
  }
}

function parseMaxAgeSeconds(cacheControl: string | null): number {
  if (!cacheControl) return 3600;
  const match = /max-age=(\d+)/i.exec(cacheControl);
  if (!match) return 3600;
  const parsed = Number.parseInt(match[1], 10);
  if (!Number.isFinite(parsed) || parsed <= 0) return 300;
  return Math.min(parsed, 86400);
}

async function fetchGooglePublicCerts(
  forceRefresh = false
): Promise<Record<string, string>> {
  const nowMs = Date.now();
  if (!forceRefresh && certCache && certCache.expiresAtMs > nowMs) {
    return certCache.certs;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), CERT_FETCH_TIMEOUT_MS);
  try {
    const response = await fetch(GOOGLE_SECURE_TOKEN_CERTS_URL, {
      method: 'GET',
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) {
      throw createVerifyError(
        'auth/network-request-failed',
        `Gagal mengambil sertifikat publik Google (HTTP ${response.status}).`
      );
    }
    const json = (await response.json()) as unknown;
    if (!json || typeof json !== 'object' || Array.isArray(json)) {
      throw createVerifyError(
        'auth/network-request-failed',
        'Format sertifikat publik Google tidak valid.'
      );
    }
    const certs: Record<string, string> = {};
    for (const [kid, pem] of Object.entries(json as Record<string, unknown>)) {
      if (typeof pem === 'string' && pem.includes('BEGIN CERTIFICATE')) {
        certs[kid] = pem;
      }
    }
    if (Object.keys(certs).length === 0) {
      throw createVerifyError(
        'auth/network-request-failed',
        'Daftar sertifikat publik Google kosong.'
      );
    }
    const maxAgeSec = parseMaxAgeSeconds(response.headers.get('cache-control'));
    certCache = {
      certs,
      expiresAtMs: nowMs + maxAgeSec * 1000,
    };
    return certs;
  } catch (err: any) {
    if (err?.code === 'auth/network-request-failed') {
      throw err;
    }
    throw createVerifyError(
      'auth/network-request-failed',
      `Tidak dapat menghubungi layanan sertifikat Google: ${err?.message || 'fetch failed'}`
    );
  } finally {
    clearTimeout(timeout);
  }
}

export interface VerifyFirebaseTokenOptions {
  projectId?: string;
  nowSeconds?: number;
  getCerts?: (forceRefresh: boolean) => Promise<Record<string, string>>;
}

/**
 * Verifies a Firebase Auth ID token using Node's built-in `crypto` RS256 verifier
 * against Google's official public X.509 certificates. Works identically in AI Studio,
 * local Node, and Vercel Serverless Functions without requiring IAM credentials or
 * dynamic `firebase-admin` imports that can fail in serverless bundles.
 */
export async function verifyFirebaseIdTokenWithOptions(
  token: string,
  options: VerifyFirebaseTokenOptions = {}
): Promise<VerifiedFirebaseToken> {
  const trimmed = String(token || '').trim();
  const parts = trimmed.split('.');
  if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) {
    throw createVerifyError(
      'auth/argument-error',
      'Decoding Firebase ID token failed: token harus berupa JWT 3 bagian.'
    );
  }

  const [headerB64, payloadB64, sigB64] = parts;
  const header = decodeBase64UrlJson<{ alg?: unknown; kid?: unknown; typ?: unknown }>(
    headerB64,
    'header'
  );
  const payload = decodeBase64UrlJson<Record<string, unknown>>(payloadB64, 'payload');

  if (header.alg !== 'RS256') {
    throw createVerifyError(
      'auth/argument-error',
      `Algoritma token login Google tidak didukung (${String(header.alg)}).`
    );
  }
  const kid = typeof header.kid === 'string' ? header.kid.trim() : '';
  if (!kid) {
    throw createVerifyError(
      'auth/argument-error',
      'Token login Google tidak memiliki claim "kid".'
    );
  }

  const expectedProjectId = (
    options.projectId?.trim() ||
    process.env.FIREBASE_PROJECT_ID?.trim() ||
    firebaseConfig.projectId
  ).trim();
  const expectedIssuer = `https://securetoken.google.com/${expectedProjectId}`;

  if (payload.aud !== expectedProjectId) {
    throw createVerifyError(
      'auth/argument-error',
      `Firebase ID token has incorrect "aud" (audience) claim. Expected "${expectedProjectId}".`
    );
  }
  if (payload.iss !== expectedIssuer) {
    throw createVerifyError(
      'auth/argument-error',
      `Firebase ID token has incorrect "iss" (issuer) claim. Expected "${expectedIssuer}".`
    );
  }

  const sub = typeof payload.sub === 'string' ? payload.sub.trim() : '';
  if (!sub || sub.length > 128) {
    throw createVerifyError(
      'auth/argument-error',
      'Firebase ID token has invalid "sub" (subject) claim.'
    );
  }

  const nowSec =
    typeof options.nowSeconds === 'number'
      ? options.nowSeconds
      : Math.floor(Date.now() / 1000);

  const exp = typeof payload.exp === 'number' ? payload.exp : Number.NaN;
  const iat = typeof payload.iat === 'number' ? payload.iat : Number.NaN;
  if (!Number.isFinite(exp) || exp <= nowSec - EXP_CLOCK_SKEW_SECONDS) {
    throw createVerifyError(
      'auth/id-token-expired',
      'Firebase ID token has expired.'
    );
  }
  if (!Number.isFinite(iat) || iat > nowSec + MAX_CLOCK_SKEW_SECONDS) {
    throw createVerifyError(
      'auth/token-time-invalid',
      'Waktu terbit token login Google (iat) tidak sesuai dengan jam server.'
    );
  }
  if (typeof payload.auth_time === 'number' && payload.auth_time > nowSec + MAX_CLOCK_SKEW_SECONDS) {
    throw createVerifyError(
      'auth/token-time-invalid',
      'Waktu autentikasi token login Google (auth_time) tidak sesuai dengan jam server.'
    );
  }

  const loadCerts = options.getCerts ?? fetchGooglePublicCerts;
  let certs = await loadCerts(false);
  let certPem = certs[kid];
  if (!certPem) {
    // Key rotation safety: force-refresh once if kid is not in cache
    certs = await loadCerts(true);
    certPem = certs[kid];
  }
  if (!certPem) {
    throw createVerifyError(
      'auth/unknown-kid',
      'Firebase ID token has "kid" claim which does not correspond to a known public key.'
    );
  }

  let sigBytes: Buffer;
  try {
    sigBytes = Buffer.from(sigB64, 'base64url');
  } catch {
    throw createVerifyError(
      'auth/invalid-id-token',
      'Format tanda tangan token login Google tidak valid.'
    );
  }

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`, 'utf8');
  verifier.end();
  const isValid = verifier.verify(certPem, sigBytes);
  if (!isValid) {
    throw createVerifyError(
      'auth/invalid-id-token',
      'Tanda tangan kriptografi token login Google tidak valid.'
    );
  }

  return {
    ...payload,
    uid: sub,
    sub,
    aud: expectedProjectId,
    iss: expectedIssuer,
    iat,
    exp,
    auth_time: typeof payload.auth_time === 'number' ? payload.auth_time : undefined,
    email: typeof payload.email === 'string' ? payload.email : undefined,
    email_verified:
      typeof payload.email_verified === 'boolean' ? payload.email_verified : undefined,
    name: typeof payload.name === 'string' ? payload.name : undefined,
    picture: typeof payload.picture === 'string' ? payload.picture : undefined,
  };
}

export async function verifyFirebaseIdToken(
  token: string
): Promise<VerifiedFirebaseToken> {
  return verifyFirebaseIdTokenWithOptions(token);
}
