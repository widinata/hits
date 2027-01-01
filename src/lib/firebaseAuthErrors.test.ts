import assert from 'node:assert/strict';
import test from 'node:test';
import {
  mapFirebaseAdminVerifyError,
  mapFirebaseClientAuthError,
} from './firebaseAuthErrors.ts';

test('mapFirebaseClientAuthError explains unauthorized Vercel domains clearly', () => {
  const msg = mapFirebaseClientAuthError(
    { code: 'auth/unauthorized-domain' },
    'simapraktik-hits.vercel.app'
  );
  assert.match(msg, /simapraktik-hits\.vercel\.app/);
  assert.match(msg, /Authorized domains/);
});

test('mapFirebaseClientAuthError handles popup, network, and provider-disabled codes', () => {
  assert.match(
    mapFirebaseClientAuthError({ code: 'auth/popup-blocked' }),
    /diblokir/i
  );
  assert.match(
    mapFirebaseClientAuthError({ code: 'auth/popup-closed-by-user' }),
    /ditutup/i
  );
  assert.match(
    mapFirebaseClientAuthError({ code: 'auth/operation-not-allowed' }),
    /belum diaktifkan/i
  );
  assert.match(
    mapFirebaseClientAuthError({ code: 'auth/network-request-failed' }),
    /koneksi/i
  );
  assert.match(
    mapFirebaseClientAuthError({ code: 'auth/unknown', message: 'internal stack' }),
    /Gagal masuk menggunakan akun Google/i
  );
  assert.doesNotMatch(
    mapFirebaseClientAuthError({ code: 'auth/unknown', message: 'internal stack' }),
    /internal stack/
  );
});

test('mapFirebaseAdminVerifyError returns safe Indonesian guidance without leaking raw errors', () => {
  assert.match(
    mapFirebaseAdminVerifyError({ code: 'auth/id-token-expired' }),
    /kedaluwarsa/i
  );
  assert.match(
    mapFirebaseAdminVerifyError({ message: 'Firebase ID token has incorrect "aud" (audience) claim.' }),
    /tidak cocok/i
  );
  assert.match(
    mapFirebaseAdminVerifyError({ message: 'getaddrinfo ENOTFOUND www.googleapis.com' }),
    /layanan verifikasi sertifikat Google/i
  );
  assert.match(
    mapFirebaseAdminVerifyError({ code: 'auth/unknown-kid' }),
    /Sertifikat kunci/i
  );
  assert.match(
    mapFirebaseAdminVerifyError({ code: 'auth/invalid-id-token' }),
    /Tanda tangan/i
  );
  assert.match(
    mapFirebaseAdminVerifyError({ code: 'auth/token-time-invalid' }),
    /tidak sinkron/i
  );
  const fallback = mapFirebaseAdminVerifyError({ message: 'secret detail xyz' });
  assert.match(fallback, /Verifikasi token login Google gagal/i);
  assert.doesNotMatch(fallback, /secret detail xyz/);
});

test('verifyFirebaseIdTokenWithOptions cryptographically verifies RS256 tokens and handles key rotation', async () => {
  const crypto = await import('node:crypto');
  const { verifyFirebaseIdTokenWithOptions } = await import('./firebase-admin.ts');

  const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  });

  const signJwt = (header: Record<string, unknown>, payload: Record<string, unknown>) => {
    const h = Buffer.from(JSON.stringify(header)).toString('base64url');
    const p = Buffer.from(JSON.stringify(payload)).toString('base64url');
    const s = crypto.createSign('RSA-SHA256').update(`${h}.${p}`).sign(privateKey).toString('base64url');
    return `${h}.${p}.${s}`;
  };

  const now = 1_800_000_000;
  const projectId = 'firm-formula-26gf7';
  const validToken = signJwt(
    { alg: 'RS256', kid: 'kid-rotated', typ: 'JWT' },
    {
      aud: projectId,
      iss: `https://securetoken.google.com/${projectId}`,
      sub: 'uid-google-123',
      iat: now - 30,
      exp: now + 3600,
      auth_time: now - 30,
      email: 'guru@smkn1kubutambahan.sch.id',
      email_verified: true,
      name: 'Guru HITS',
    }
  );

  // First call returns stale certs, forcing key-rotation refresh
  let refreshCalls = 0;
  const getCerts = async (forceRefresh: boolean): Promise<Record<string, string>> => {
    if (forceRefresh) {
      refreshCalls++;
      return { 'kid-rotated': publicKey };
    }
    return { 'kid-old': publicKey };
  };

  const decoded = await verifyFirebaseIdTokenWithOptions(validToken, {
    projectId,
    nowSeconds: now,
    getCerts,
  });
  assert.equal(refreshCalls, 1);
  assert.equal(decoded.uid, 'uid-google-123');
  assert.equal(decoded.email, 'guru@smkn1kubutambahan.sch.id');
  assert.equal(decoded.email_verified, true);

  // Expired token rejected
  const expiredToken = signJwt(
    { alg: 'RS256', kid: 'kid-rotated' },
    {
      aud: projectId,
      iss: `https://securetoken.google.com/${projectId}`,
      sub: 'uid-1',
      iat: now - 4000,
      exp: now - 120,
    }
  );
  await assert.rejects(
    () => verifyFirebaseIdTokenWithOptions(expiredToken, { projectId, nowSeconds: now, getCerts }),
    (err: any) => err?.code === 'auth/id-token-expired'
  );

  // Tampered payload rejected
  const parts = validToken.split('.');
  const tamperedPayload = Buffer.from(
    JSON.stringify({
      aud: projectId,
      iss: `https://securetoken.google.com/${projectId}`,
      sub: 'evil-admin',
      iat: now - 30,
      exp: now + 3600,
      email: 'attacker@gmail.com',
      email_verified: true,
    })
  ).toString('base64url');
  await assert.rejects(
    () =>
      verifyFirebaseIdTokenWithOptions(`${parts[0]}.${tamperedPayload}.${parts[2]}`, {
        projectId,
        nowSeconds: now,
        getCerts,
      }),
    (err: any) => err?.code === 'auth/invalid-id-token'
  );

  // Wrong audience rejected
  const wrongAudToken = signJwt(
    { alg: 'RS256', kid: 'kid-rotated' },
    {
      aud: 'other-project',
      iss: 'https://securetoken.google.com/other-project',
      sub: 'uid-1',
      iat: now - 30,
      exp: now + 3600,
    }
  );
  await assert.rejects(
    () => verifyFirebaseIdTokenWithOptions(wrongAudToken, { projectId, nowSeconds: now, getCerts }),
    (err: any) => err?.code === 'auth/argument-error'
  );

  // Future iat beyond clock skew rejected
  const futureToken = signJwt(
    { alg: 'RS256', kid: 'kid-rotated' },
    {
      aud: projectId,
      iss: `https://securetoken.google.com/${projectId}`,
      sub: 'uid-1',
      iat: now + 900,
      exp: now + 3600,
    }
  );
  await assert.rejects(
    () => verifyFirebaseIdTokenWithOptions(futureToken, { projectId, nowSeconds: now, getCerts }),
    (err: any) => err?.code === 'auth/token-time-invalid'
  );
});
