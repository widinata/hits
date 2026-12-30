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
  const fallback = mapFirebaseAdminVerifyError({ message: 'secret detail xyz' });
  assert.match(fallback, /Verifikasi token login Google gagal/i);
  assert.doesNotMatch(fallback, /secret detail xyz/);
});
